// Generated support code for interactive questions.
// It depends on the standard library and ctrlc (and regex when a question needs it; Windows also uses rpassword to hide a password).
#![allow(dead_code)]

use std::io::{self, BufRead, IsTerminal, Write};
//#hidden
use std::sync::atomic::{AtomicBool, Ordering};
//#end

use crate::runtime::*;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Kind {
    Text,
    Path,
    Password,
    Number,
    Confirm,
    Select,
    Multiselect,
    Autocomplete,
    Editor,
}

pub struct Step {
    pub id: &'static str,
    pub kind: Kind,
    pub message: &'static str,
    pub default: Value,
    pub choices: &'static [&'static str],
    pub required: bool,
    pub min: Option<f64>,
    pub max: Option<f64>,
    pub length: Option<usize>,
    pub regex: Option<&'static str>,
    /// Ask only when every listed earlier answer matches (a list answer matches when it contains the value).
    pub when: Vec<(&'static str, Value)>,
}

/// How an answer can be given without a terminal: a flag (without the dashes), an environment variable.
pub struct Fallback {
    pub id: &'static str,
    pub flag: Option<&'static str>,
    pub env: Option<&'static str>,
}

pub struct PromptDef {
    pub steps: Vec<Step>,
    pub fallback: Vec<Fallback>,
}

// ── checking values ──────────────────────────────────────

fn empty(value: &Value) -> bool {
    match value {
        Value::None => true,
        Value::Str(s) => s.is_empty(),
        Value::List(items) => items.is_empty(),
        _ => false,
    }
}

fn number(n: f64) -> Value {
    if n.fract() == 0.0 && n.abs() < 9e15 { Value::Int(n as i64) } else { Value::Float(n) }
}

/// None when the value is acceptable, or the reason it is not.
pub fn check_value(step: &Step, value: &Value) -> Option<String> {
    let id = step.id;
    if empty(value) {
        return if step.required { Some(format!("\"{}\" is required", id)) } else { None };
    }
    let size = match value {
        Value::Str(s) => Some((s.chars().count(), "character(s)")),
        Value::List(items) => Some((items.len(), "item(s)")),
        _ => None,
    };
    if let Some((size, unit)) = size {
        if let Some(n) = step.length {
            if size != n {
                return Some(format!("\"{}\" must have length {}", id, n));
            }
        }
        if let Some(min) = step.min {
            if (size as f64) < min {
                return Some(format!("\"{}\" must have at least {} {}", id, min, unit));
            }
        }
        if let Some(max) = step.max {
            if (size as f64) > max {
                return Some(format!("\"{}\" must have at most {} {}", id, max, unit));
            }
        }
    }
    if let Value::Int(_) | Value::Float(_) = value {
        let n = value.f64();
        if let Some(min) = step.min {
            if n < min {
                return Some(format!("\"{}\" must be at least {}", id, min));
            }
        }
        if let Some(max) = step.max {
            if n > max {
                return Some(format!("\"{}\" must be at most {}", id, max));
            }
        }
    }
    //#regex
    if let (Some(pattern), Value::Str(text)) = (step.regex, value) {
        if !regex::Regex::new(pattern).map(|r| r.is_match(text)).unwrap_or(false) {
            return Some(format!("\"{}\" does not match {}", id, pattern));
        }
    }
    //#end
    if !step.choices.is_empty() && matches!(step.kind, Kind::Select | Kind::Multiselect) {
        for item in value.list() {
            if !step.choices.contains(&item.str().as_str()) {
                return Some(format!("\"{}\" must be one of: {}", id, step.choices.join(", ")));
            }
        }
    }
    None
}

/// Turns a flag or environment value into the type the step asks for.
pub fn coerce(step: &Step, raw: Value) -> std::result::Result<Value, String> {
    match raw {
        Value::Str(text) => match step.kind {
            Kind::Number => match text.trim().parse::<f64>() {
                Ok(n) if n.is_finite() && !text.trim().is_empty() => Ok(number(n)),
                _ => Err(format!("\"{}\" must be a number (got \"{}\")", step.id, text)),
            },
            Kind::Confirm => parse_bool(&text)
                .map(|v| Value::Bool(v == "true"))
                .map_err(|_| format!("\"{}\" must be true or false (got \"{}\")", step.id, text)),
            Kind::Multiselect => Ok(Value::List(
                text.split(',').map(str::trim).filter(|s| !s.is_empty()).map(|s| Value::Str(s.to_string())).collect(),
            )),
            _ => Ok(Value::Str(text)),
        },
        Value::Float(f) if step.kind == Kind::Number => Ok(number(f)),
        other => Ok(other),
    }
}

/// True when the step should be asked, given the answers so far.
pub fn applies(step: &Step, answers: &Answers) -> bool {
    step.when.iter().all(|(id, expected)| match answers.get(id) {
        Value::List(items) => items.contains(expected),
        actual => actual == expected,
    })
}

// ── finding a value without asking ───────────────────────

fn preset(def: &PromptDef, step: &Step, ctx: &Ctx) -> Value {
    let from_args = ctx.arg(step.id);
    if !empty(from_args) {
        return from_args.clone();
    }
    let spec = def.fallback.iter().find(|f| f.id == step.id);
    let from_flag = ctx.flag(spec.and_then(|s| s.flag).unwrap_or(step.id));
    if !empty(from_flag) {
        return from_flag.clone();
    }
    if let Some(name) = spec.and_then(|s| s.env) {
        if let Ok(text) = std::env::var(name) {
            if !text.is_empty() {
                return Value::Str(text);
            }
        }
    }
    Value::None
}

fn hint(def: &PromptDef, step: &Step) -> String {
    let spec = def.fallback.iter().find(|f| f.id == step.id);
    let mut ways = Vec::new();
    if let Some(flag) = spec.and_then(|s| s.flag) {
        ways.push(format!("--{}", flag));
    }
    if let Some(env) = spec.and_then(|s| s.env) {
        ways.push(format!("set {}", env));
    }
    if ways.is_empty() {
        "no flag or environment variable is declared for it".to_string()
    } else {
        format!("pass {}", ways.join(" or "))
    }
}

// ── asking ───────────────────────────────────────────────

//#hidden
static HIDDEN: AtomicBool = AtomicBool::new(false);

// Echo is switched off before the label is shown, so nothing typed straight away can appear. Without stty
// (Windows, or no terminal) rpassword reads the answer instead.
#[cfg(unix)]
fn set_echo(on: bool) -> bool {
    std::process::Command::new("stty")
        .arg(if on { "echo" } else { "-echo" })
        .stderr(std::process::Stdio::null())
        .status()
        .map(|status| status.success())
        .unwrap_or(false)
}

#[cfg(not(unix))]
fn set_echo(_on: bool) -> bool {
    false
}

// Where stty cannot do it: Windows reads the answer with rpassword. Anywhere else the answer has to be typed in
// the open, and the person is told so.
#[cfg(windows)]
fn read_hidden_without_stty() -> String {
    rpassword::read_password().unwrap_or_else(|_| abort())
}

#[cfg(not(windows))]
fn read_hidden_without_stty() -> String {
    eprintln!("warning: this terminal cannot hide typing, so the answer is visible");
    stdin_line()
}

// Ctrl+C while an answer is hidden would leave the terminal without echo, so put it back first.
fn restore_echo() {
    set_echo(true);
}
//#end

/// Ctrl+C and a closed input stop the program with exit code 130.
fn abort() -> ! {
    let _ = io::stdout().flush();
    println!();
    std::process::exit(130)
}

fn install_interrupt() {
    static ONCE: std::sync::Once = std::sync::Once::new();
    ONCE.call_once(|| {
        let _ = ctrlc::set_handler(|| {
            //#hidden
            if HIDDEN.load(Ordering::SeqCst) {
                restore_echo();
            }
            //#end
            abort()
        });
    });
}

fn show(label: &str) {
    let mut out = io::stdout().lock();
    let _ = write!(out, "{}", label);
    let _ = out.flush();
}

fn stdin_line() -> String {
    let mut line = String::new();
    match io::stdin().lock().read_line(&mut line) {
        Ok(0) | Err(_) => abort(),
        Ok(_) => {}
    }
    line.trim_end_matches(|c| c == '\r' || c == '\n').to_string()
}

/// Shows the label and reads one line. A hidden answer is not echoed.
fn read_line(label: &str, hidden: bool) -> String {
    let _ = hidden;
    //#hidden
    if hidden {
        let quiet = set_echo(false);
        HIDDEN.store(quiet, Ordering::SeqCst);
        show(label);
        let typed = if quiet { stdin_line() } else { read_hidden_without_stty() };
        if quiet {
            HIDDEN.store(false, Ordering::SeqCst);
            set_echo(true);
        }
        println!();
        return typed;
    }
    //#end
    show(label);
    stdin_line()
}

/// Asks for a line of text. Enter alone gives the default.
fn prompt(text: &str, default: Option<&str>, show_default: bool, hidden: bool) -> String {
    let suffix = match default {
        Some(d) if !d.is_empty() && show_default && !hidden => format!(" [{}]", d),
        _ => String::new(),
    };
    let value = read_line(&format!("{}{}: ", text, suffix), hidden);
    match default {
        Some(d) if value.is_empty() => d.to_string(),
        _ => value,
    }
}

fn confirm(text: &str, default: bool) -> bool {
    let hint = if default { "Y/n" } else { "y/N" };
    loop {
        let answer = prompt(&format!("{} [{}]", text, hint), Some(""), false, false).trim().to_lowercase();
        match answer.as_str() {
            "" => return default,
            "y" | "yes" => return true,
            "n" | "no" => return false,
            _ => eprintln!("  ! please answer yes or no"),
        }
    }
}

fn numbered(choices: &[&str]) {
    for (i, choice) in choices.iter().enumerate() {
        println!("  {}) {}", i + 1, choice);
    }
}

/// A choice named by its number, its exact name, or the one choice it is the start of.
fn pick(text: &str, choices: &[&str]) -> Option<String> {
    let t = text.trim();
    if !t.is_empty() && t.chars().all(|c| c.is_ascii_digit()) {
        if let Ok(n) = t.parse::<usize>() {
            if n >= 1 && n <= choices.len() {
                return Some(choices[n - 1].to_string());
            }
        }
    }
    if choices.contains(&t) {
        return Some(t.to_string());
    }
    if t.is_empty() {
        return None;
    }
    let starts: Vec<&&str> = choices.iter().filter(|c| c.to_lowercase().starts_with(&t.to_lowercase())).collect();
    if starts.len() == 1 { Some(starts[0].to_string()) } else { None }
}

fn ask_select(step: &Step) -> Value {
    let choices = step.choices;
    println!("? {}", step.message);
    numbered(choices);
    let default = match &step.default {
        Value::Str(d) if choices.contains(&d.as_str()) => d.clone(),
        _ => choices.first().map(|c| c.to_string()).unwrap_or_default(),
    };
    let number = choices.iter().position(|c| *c == default).map(|i| (i + 1).to_string()).unwrap_or_default();
    loop {
        let answer = prompt("  Choose", Some(&number), true, false);
        if let Some(picked) = pick(&answer, choices) {
            return Value::Str(picked);
        }
        eprintln!("  ! pick a number from 1 to {}, or a name", choices.len());
    }
}

fn ask_multiselect(step: &Step) -> Value {
    let choices = step.choices;
    println!("? {}", step.message);
    numbered(choices);
    let shown = step
        .default
        .strs()
        .iter()
        .filter_map(|c| choices.iter().position(|x| x == c).map(|i| (i + 1).to_string()))
        .collect::<Vec<_>>()
        .join(",");
    loop {
        let answer = prompt("  Choose (numbers or names, separated by commas)", Some(&shown), !shown.is_empty(), false);
        let mut picks: Vec<String> = Vec::new();
        let mut ok = true;
        for part in answer.split(',').filter(|p| !p.trim().is_empty()) {
            match pick(part, choices) {
                Some(p) => {
                    if !picks.contains(&p) {
                        picks.push(p);
                    }
                }
                None => {
                    ok = false;
                    break;
                }
            }
        }
        if ok {
            return Value::List(picks.into_iter().map(Value::Str).collect());
        }
        eprintln!("  ! use numbers from the list, or names");
    }
}

fn ask_autocomplete(step: &Step) -> Value {
    let default = match &step.default {
        Value::Str(d) => Some(d.clone()),
        _ => None,
    };
    let choices = step.choices;
    if choices.is_empty() {
        let d = default.clone().unwrap_or_default();
        return Value::Str(prompt(&format!("? {}", step.message), Some(&d), default.is_some(), false));
    }
    println!("? {} ({})", step.message, choices.join(", "));
    let fallback = match &default {
        Some(d) if choices.contains(&d.as_str()) => d.clone(),
        _ => choices[0].to_string(),
    };
    loop {
        let answer = prompt("  Type to choose", Some(&fallback), true, false).trim().to_string();
        let lower = answer.to_lowercase();
        let exact: Vec<&&str> = choices.iter().filter(|c| c.to_lowercase() == lower).collect();
        let part: Vec<&&str> = choices.iter().filter(|c| c.to_lowercase().contains(&lower)).collect();
        let picked = if let Some(c) = exact.first() {
            Some(c.to_string())
        } else if part.len() == 1 {
            Some(part[0].to_string())
        } else {
            None
        };
        if let Some(p) = picked {
            return Value::Str(p);
        }
        eprintln!("  ! {:?} is not one of: {}", answer, choices.join(", "));
    }
}

fn ask_number(step: &Step) -> Value {
    let default = match &step.default {
        Value::Int(_) | Value::Float(_) => Some(step.default.str()),
        _ => None,
    };
    loop {
        let answer = prompt(&format!("? {}", step.message), Some(default.as_deref().unwrap_or("")), default.is_some(), false);
        if answer.trim().is_empty() {
            return Value::None;
        }
        match coerce(step, Value::Str(answer)) {
            Ok(value) => return value,
            Err(problem) => eprintln!("  ! {}", problem),
        }
    }
}

fn ask_editor(step: &Step) -> Value {
    let initial = match &step.default {
        Value::Str(s) => s.clone(),
        _ => String::new(),
    };
    let editor = ["VISUAL", "EDITOR"]
        .iter()
        .filter_map(|name| std::env::var(name).ok())
        .find(|e| !e.trim().is_empty())
        .unwrap_or_else(|| if cfg!(windows) { "notepad".to_string() } else { "vi".to_string() });
    let path = std::env::temp_dir().join(format!("prompt-{}-{}.txt", std::process::id(), step.id));
    let _ = std::fs::write(&path, initial);
    let mut parts = editor.split_whitespace();
    let status = parts.next().map(|program| std::process::Command::new(program).args(parts).arg(&path).status());
    let text = std::fs::read_to_string(&path).unwrap_or_default();
    let _ = std::fs::remove_file(&path);
    match status {
        Some(Ok(s)) if s.success() => Value::Str(text.trim_end_matches('\n').to_string()),
        _ => Value::Str(String::new()),
    }
}

/// Asks one question and returns the answer.
pub fn ask(step: &Step) -> Value {
    let message = format!("? {}", step.message);
    match step.kind {
        Kind::Password => Value::Str(prompt(&message, Some(""), false, true)),
        Kind::Number => ask_number(step),
        Kind::Confirm => Value::Bool(confirm(&message, !matches!(step.default, Value::Bool(false)))),
        Kind::Select => ask_select(step),
        Kind::Multiselect => ask_multiselect(step),
        Kind::Autocomplete => ask_autocomplete(step),
        Kind::Editor => ask_editor(step),
        Kind::Text | Kind::Path => {
            let default = match &step.default {
                Value::Str(s) => s.clone(),
                _ => String::new(),
            };
            Value::Str(prompt(&message, Some(&default), !default.is_empty(), false))
        }
    }
}

fn interactive(ctx: &Ctx) -> bool {
    !ctx.flag("no-input").bool() && io::stdin().is_terminal() && io::stdout().is_terminal()
}

/// Runs every step that applies and returns the answers by step id.
pub fn run_prompt(def: &PromptDef, ctx: &Ctx) -> std::result::Result<Answers, String> {
    let mut answers = Answers::default();
    let asking = interactive(ctx);
    if asking {
        install_interrupt();
    }
    for step in &def.steps {
        if !applies(step, &answers) {
            continue;
        }
        let mut value = coerce(step, preset(def, step, ctx))?;
        if empty(&value) {
            if asking {
                loop {
                    value = ask(step);
                    match check_value(step, &value) {
                        None => break,
                        Some(problem) => eprintln!("  ! {}", problem),
                    }
                }
            } else if step.default.is_set() {
                value = step.default.clone();
            } else if step.required {
                return Err(format!("missing value for \"{}\": {}", step.id, hint(def, step)));
            }
        }
        if let Some(problem) = check_value(step, &value) {
            return Err(problem);
        }
        if value.is_set() {
            answers.push(step.id, value);
        }
    }
    Ok(answers)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn step(kind: Kind) -> Step {
        Step { id: "x", kind, message: "X", default: Value::None, choices: &[], required: false, min: None, max: None, length: None, regex: None, when: vec![] }
    }

    #[test]
    fn required_and_empty() {
        let mut s = step(Kind::Text);
        assert_eq!(check_value(&s, &Value::None), None);
        s.required = true;
        assert_eq!(check_value(&s, &Value::Str(String::new())).as_deref(), Some("\"x\" is required"));
    }

    #[test]
    fn lengths_and_numbers() {
        let mut s = step(Kind::Text);
        s.min = Some(2.0);
        s.max = Some(3.0);
        assert_eq!(check_value(&s, &Value::Str("a".into())).as_deref(), Some("\"x\" must have at least 2 character(s)"));
        assert_eq!(check_value(&s, &Value::Str("abcd".into())).as_deref(), Some("\"x\" must have at most 3 character(s)"));
        assert_eq!(check_value(&s, &Value::Str("abc".into())), None);
        let mut n = step(Kind::Number);
        n.max = Some(120.0);
        assert_eq!(check_value(&n, &Value::Int(200)).as_deref(), Some("\"x\" must be at most 120"));
    }

    #[test]
    fn choices() {
        let mut s = step(Kind::Select);
        s.choices = &["a", "b"];
        assert!(check_value(&s, &Value::Str("c".into())).unwrap().contains("must be one of: a, b"));
        assert_eq!(check_value(&s, &Value::Str("b".into())), None);
    }

    #[test]
    fn coercing_flag_values() {
        assert_eq!(coerce(&step(Kind::Number), Value::Str("36".into())), Ok(Value::Int(36)));
        assert_eq!(coerce(&step(Kind::Number), Value::Str("1.5".into())), Ok(Value::Float(1.5)));
        assert!(coerce(&step(Kind::Number), Value::Str("x".into())).is_err());
        assert_eq!(coerce(&step(Kind::Confirm), Value::Str("yes".into())), Ok(Value::Bool(true)));
        assert_eq!(coerce(&step(Kind::Multiselect), Value::Str("a, b,".into())), Ok(Value::List(vec![Value::Str("a".into()), Value::Str("b".into())])));
    }

    #[test]
    fn when_matches_a_value_or_a_list_member() {
        let mut s = step(Kind::Text);
        s.when = vec![("color", Value::Str("red".into()))];
        let mut answers = Answers::default();
        assert!(!applies(&s, &answers));
        answers.push("color", Value::Str("red".into()));
        assert!(applies(&s, &answers));
        answers.push("color", Value::List(vec![Value::Str("blue".into()), Value::Str("red".into())]));
        assert!(applies(&s, &answers));
    }

    #[test]
    fn picking_by_number_name_or_start() {
        let choices = ["red", "green", "gold"];
        assert_eq!(pick("2", &choices).as_deref(), Some("green"));
        assert_eq!(pick("red", &choices).as_deref(), Some("red"));
        assert_eq!(pick("gr", &choices).as_deref(), Some("green"));
        assert_eq!(pick("g", &choices), None, "two choices start with g");
        assert_eq!(pick("9", &choices), None);
    }
}
