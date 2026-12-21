// Generated support code for the command line program in cli.rs.
// This file belongs to your project now: it depends on nothing but clap and the standard library.
#![allow(dead_code)]

use std::error::Error as StdError;
use std::fmt;
use std::io::{self, IsTerminal, Read, Write};
use std::panic::{catch_unwind, AssertUnwindSafe};

use clap::error::{ContextKind, ContextValue, ErrorKind};
use clap::{ArgMatches, Command};

/// What a handler returns: the exit code, or an error that is printed as `error: message` (exit code 1).
pub type Result<T> = std::result::Result<T, Box<dyn StdError>>;

/// A handler is `pub fn handler(ctx: &mut Ctx) -> Result<i32>`.
pub type Handler = fn(&mut Ctx) -> Result<i32>;

// ── values ───────────────────────────────────────────────

/// An argument or flag as the program received it.
#[derive(Clone, Debug, PartialEq)]
pub enum Value {
    /// Not given, and no default.
    None,
    Str(String),
    Int(i64),
    Float(f64),
    Bool(bool),
    /// A variadic argument, a repeatable flag, or a `tags` value.
    List(Vec<Value>),
}

impl Value {
    pub fn is_set(&self) -> bool {
        !matches!(self, Value::None)
    }
    /// The value as text. A list is joined with commas, and nothing is an empty string.
    pub fn str(&self) -> String {
        match self {
            Value::None => String::new(),
            Value::Str(s) => s.clone(),
            Value::Int(i) => i.to_string(),
            Value::Float(f) => f.to_string(),
            Value::Bool(b) => b.to_string(),
            Value::List(items) => items.iter().map(Value::str).collect::<Vec<_>>().join(","),
        }
    }
    pub fn opt_str(&self) -> Option<String> {
        if self.is_set() { Some(self.str()) } else { None }
    }
    pub fn i64(&self) -> i64 {
        match self {
            Value::Int(i) => *i,
            Value::Float(f) => *f as i64,
            Value::Bool(b) => *b as i64,
            Value::Str(s) => s.trim().parse().unwrap_or(0),
            _ => 0,
        }
    }
    pub fn f64(&self) -> f64 {
        match self {
            Value::Float(f) => *f,
            Value::Int(i) => *i as f64,
            Value::Str(s) => s.trim().parse().unwrap_or(0.0),
            _ => 0.0,
        }
    }
    pub fn bool(&self) -> bool {
        match self {
            Value::Bool(b) => *b,
            Value::Int(i) => *i != 0,
            Value::Str(s) => parse_bool(s).map(|v| v == "true").unwrap_or(false),
            Value::List(items) => !items.is_empty(),
            _ => false,
        }
    }
    /// A list as its items. A single value is a list of one, and nothing is an empty list.
    pub fn list(&self) -> Vec<Value> {
        match self {
            Value::None => Vec::new(),
            Value::List(items) => items.clone(),
            other => vec![other.clone()],
        }
    }
    pub fn strs(&self) -> Vec<String> {
        self.list().iter().map(Value::str).collect()
    }
    pub fn i64s(&self) -> Vec<i64> {
        self.list().iter().map(Value::i64).collect()
    }
    pub fn f64s(&self) -> Vec<f64> {
        self.list().iter().map(Value::f64).collect()
    }
}

#[derive(Clone, Copy, Debug)]
pub enum Ty {
    Str,
    Int,
    Float,
    Bool,
    Tags,
}

pub struct ArgSpec {
    pub name: &'static str,
    pub ty: Ty,
    pub variadic: bool,
}

pub struct FlagSpec {
    pub name: &'static str,
    pub ty: Ty,
    pub repeatable: bool,
    /// For a switch that is on unless `--no-<name>` is given: the id of that second switch.
    pub negate: Option<&'static str>,
    /// With `negate`: neither switch given means "not answered" (`Value::None`), so a question can still be asked.
    pub tristate: bool,
}

pub struct CommandSpec {
    pub name: &'static str,
    pub args: &'static [ArgSpec],
    pub flags: &'static [FlagSpec],
    pub output: Option<&'static str>,
    /// `Some("")` is deprecated without a reason.
    pub deprecated: Option<&'static str>,
    pub handler: Option<Handler>,
}

fn convert(ty: Ty, text: &str) -> Value {
    match ty {
        Ty::Int => text.trim().parse().map(Value::Int).unwrap_or(Value::None),
        Ty::Float => text.trim().parse().map(Value::Float).unwrap_or(Value::None),
        Ty::Bool => parse_bool(text).map(|v| Value::Bool(v == "true")).unwrap_or(Value::None),
        _ => Value::Str(text.to_string()),
    }
}

// ── value parsers (clap calls these; the messages match the other runtimes) ──

pub fn parse_int(value: &str) -> std::result::Result<String, String> {
    let v = value.trim();
    let digits = v.strip_prefix(|c| c == '+' || c == '-').unwrap_or(v);
    if !digits.is_empty() && digits.chars().all(|c| c.is_ascii_digit()) && v.parse::<i64>().is_ok() {
        Ok(v.to_string())
    } else {
        Err("Expected a whole number.".to_string())
    }
}

pub fn parse_float(value: &str) -> std::result::Result<String, String> {
    match value.trim().parse::<f64>() {
        Ok(n) if n.is_finite() => Ok(value.trim().to_string()),
        _ => Err("Expected a number.".to_string()),
    }
}

pub fn parse_bool(value: &str) -> std::result::Result<String, String> {
    match value.trim().to_lowercase().as_str() {
        "true" | "yes" | "1" | "on" => Ok("true".to_string()),
        "false" | "no" | "0" | "off" => Ok("false".to_string()),
        _ => Err("Expected true or false.".to_string()),
    }
}

/// The answers to a command's questions, in the order they were asked.
#[derive(Clone, Debug, Default)]
pub struct Answers(Vec<(String, Value)>);

impl Answers {
    pub fn push(&mut self, id: &str, value: Value) {
        match self.0.iter_mut().find(|(k, _)| k == id) {
            Some(slot) => slot.1 = value,
            None => self.0.push((id.to_string(), value)),
        }
    }
    /// An answer by step id. A question that was not asked (or not answered) is `Value::None`.
    pub fn get(&self, id: &str) -> &Value {
        self.0.iter().find(|(k, _)| k == id).map(|(_, v)| v).unwrap_or(&NONE)
    }
    pub fn iter(&self) -> impl Iterator<Item = (&String, &Value)> {
        self.0.iter().map(|(k, v)| (k, v))
    }
    pub fn to_json(&self) -> Json {
        Json::Object(self.0.iter().map(|(k, v)| (k.clone(), Json::from(v))).collect())
    }
}

// ── JSON ─────────────────────────────────────────────────

/// A value for `ctx.out.json`, `ctx.out.data` and `ctx.out.table`.
#[derive(Clone, Debug, PartialEq)]
pub enum Json {
    Null,
    Bool(bool),
    Int(i64),
    Float(f64),
    Str(String),
    Array(Vec<Json>),
    Object(Vec<(String, Json)>),
}

impl Json {
    /// `Json::object(vec![("name", "Ada".into()), ("age", 36.into())])`
    pub fn object<K: Into<String>>(pairs: Vec<(K, Json)>) -> Json {
        Json::Object(pairs.into_iter().map(|(k, v)| (k.into(), v)).collect())
    }
    pub fn get(&self, key: &str) -> Option<&Json> {
        match self {
            Json::Object(pairs) => pairs.iter().find(|(k, _)| k == key).map(|(_, v)| v),
            _ => None,
        }
    }
    /// Two-space indented, like JSON.stringify(value, null, 2).
    pub fn pretty(&self) -> String {
        let mut out = String::new();
        self.write(&mut out, Some(0));
        out
    }
    pub fn compact(&self) -> String {
        let mut out = String::new();
        self.write(&mut out, None);
        out
    }
    fn write(&self, out: &mut String, indent: Option<usize>) {
        match self {
            Json::Null => out.push_str("null"),
            Json::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
            Json::Int(i) => out.push_str(&i.to_string()),
            Json::Float(f) => out.push_str(&if f.is_finite() { f.to_string() } else { "null".to_string() }),
            Json::Str(s) => quote(s, out),
            Json::Array(items) => {
                if items.is_empty() {
                    return out.push_str("[]");
                }
                out.push('[');
                for (i, item) in items.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    newline(out, indent.map(|n| n + 1));
                    item.write(out, indent.map(|n| n + 1));
                }
                newline(out, indent);
                out.push(']');
            }
            Json::Object(pairs) => {
                if pairs.is_empty() {
                    return out.push_str("{}");
                }
                out.push('{');
                for (i, (key, value)) in pairs.iter().enumerate() {
                    if i > 0 {
                        out.push(',');
                    }
                    newline(out, indent.map(|n| n + 1));
                    quote(key, out);
                    out.push(':');
                    if indent.is_some() {
                        out.push(' ');
                    }
                    value.write(out, indent.map(|n| n + 1));
                }
                newline(out, indent);
                out.push('}');
            }
        }
    }
}

impl Json {
    pub fn is_null(&self) -> bool {
        matches!(self, Json::Null)
    }
    /// The text of a string. Anything else is `None`.
    pub fn as_str(&self) -> Option<&str> {
        match self {
            Json::Str(s) => Some(s),
            _ => None,
        }
    }
    /// The value the way a table cell shows it: text as it is, numbers and booleans written out, a list joined with commas.
    pub fn str(&self) -> String {
        match self {
            Json::Null => String::new(),
            Json::Str(s) => s.clone(),
            Json::Int(i) => i.to_string(),
            Json::Float(f) => f.to_string(),
            Json::Bool(b) => b.to_string(),
            Json::Array(items) => items.iter().map(Json::str).collect::<Vec<_>>().join(", "),
            other => other.compact(),
        }
    }
    pub fn i64(&self) -> i64 {
        match self {
            Json::Int(i) => *i,
            Json::Float(f) => *f as i64,
            Json::Bool(b) => *b as i64,
            Json::Str(s) => s.trim().parse().unwrap_or(0),
            _ => 0,
        }
    }
    pub fn f64(&self) -> f64 {
        match self {
            Json::Int(i) => *i as f64,
            Json::Float(f) => *f,
            Json::Str(s) => s.trim().parse().unwrap_or(0.0),
            _ => 0.0,
        }
    }
    pub fn bool(&self) -> bool {
        match self {
            Json::Bool(b) => *b,
            Json::Int(i) => *i != 0,
            _ => false,
        }
    }
    /// The items of a list. Anything else is an empty slice.
    pub fn items(&self) -> &[Json] {
        match self {
            Json::Array(items) => items,
            _ => &[],
        }
    }
    /// The keys and values of an object, in order. Anything else is an empty slice.
    pub fn entries(&self) -> &[(String, Json)] {
        match self {
            Json::Object(pairs) => pairs,
            _ => &[],
        }
    }
    /// Sets a key of an object (adds it at the end when it is new). Does nothing to anything but an object.
    pub fn set<K: Into<String>, V: Into<Json>>(&mut self, key: K, value: V) {
        if let Json::Object(pairs) = self {
            let key = key.into();
            let value = value.into();
            match pairs.iter_mut().find(|(k, _)| *k == key) {
                Some(slot) => slot.1 = value,
                None => pairs.push((key, value)),
            }
        }
    }
    pub fn remove(&mut self, key: &str) -> Option<Json> {
        if let Json::Object(pairs) = self {
            let at = pairs.iter().position(|(k, _)| k == key)?;
            return Some(pairs.remove(at).1);
        }
        None
    }

    /// Reads JSON text. The error says what is wrong and where.
    pub fn parse(text: &str) -> std::result::Result<Json, String> {
        let mut parser = JsonParser { chars: text.chars().collect(), at: 0 };
        parser.skip();
        let value = parser.value()?;
        parser.skip();
        if parser.at < parser.chars.len() {
            return Err(parser.fail("unexpected text after the value"));
        }
        Ok(value)
    }
}

struct JsonParser {
    chars: Vec<char>,
    at: usize,
}

impl JsonParser {
    fn fail(&self, what: &str) -> String {
        let line = self.chars[..self.at.min(self.chars.len())].iter().filter(|c| **c == '\n').count() + 1;
        format!("{} (line {})", what, line)
    }
    fn skip(&mut self) {
        while self.at < self.chars.len() && self.chars[self.at].is_whitespace() {
            self.at += 1;
        }
    }
    fn peek(&self) -> Option<char> {
        self.chars.get(self.at).copied()
    }
    fn eat(&mut self, expected: char) -> std::result::Result<(), String> {
        if self.peek() == Some(expected) {
            self.at += 1;
            Ok(())
        } else {
            Err(self.fail(&format!("expected '{}'", expected)))
        }
    }
    fn word(&mut self, word: &str, value: Json) -> std::result::Result<Json, String> {
        if self.chars[self.at..].iter().take(word.len()).collect::<String>() == word {
            self.at += word.len();
            Ok(value)
        } else {
            Err(self.fail("unexpected text"))
        }
    }
    fn value(&mut self) -> std::result::Result<Json, String> {
        match self.peek() {
            None => Err(self.fail("unexpected end of the text")),
            Some('{') => {
                self.at += 1;
                let mut pairs: Vec<(String, Json)> = Vec::new();
                self.skip();
                if self.peek() == Some('}') {
                    self.at += 1;
                    return Ok(Json::Object(pairs));
                }
                loop {
                    self.skip();
                    let key = self.string()?;
                    self.skip();
                    self.eat(':')?;
                    self.skip();
                    let value = self.value()?;
                    match pairs.iter_mut().find(|(k, _)| *k == key) {
                        Some(slot) => slot.1 = value,
                        None => pairs.push((key, value)),
                    }
                    self.skip();
                    match self.peek() {
                        Some(',') => self.at += 1,
                        Some('}') => {
                            self.at += 1;
                            return Ok(Json::Object(pairs));
                        }
                        _ => return Err(self.fail("expected ',' or '}'")),
                    }
                }
            }
            Some('[') => {
                self.at += 1;
                let mut items = Vec::new();
                self.skip();
                if self.peek() == Some(']') {
                    self.at += 1;
                    return Ok(Json::Array(items));
                }
                loop {
                    self.skip();
                    items.push(self.value()?);
                    self.skip();
                    match self.peek() {
                        Some(',') => self.at += 1,
                        Some(']') => {
                            self.at += 1;
                            return Ok(Json::Array(items));
                        }
                        _ => return Err(self.fail("expected ',' or ']'")),
                    }
                }
            }
            Some('"') => Ok(Json::Str(self.string()?)),
            Some('t') => self.word("true", Json::Bool(true)),
            Some('f') => self.word("false", Json::Bool(false)),
            Some('n') => self.word("null", Json::Null),
            Some(c) if c == '-' || c.is_ascii_digit() => {
                let start = self.at;
                while self.at < self.chars.len() && matches!(self.chars[self.at], '0'..='9' | '-' | '+' | '.' | 'e' | 'E') {
                    self.at += 1;
                }
                let text: String = self.chars[start..self.at].iter().collect();
                if !text.contains(|c| c == '.' || c == 'e' || c == 'E') {
                    if let Ok(i) = text.parse::<i64>() {
                        return Ok(Json::Int(i));
                    }
                }
                text.parse::<f64>().map(Json::Float).map_err(|_| self.fail("not a number"))
            }
            Some(_) => Err(self.fail("unexpected character")),
        }
    }
    fn string(&mut self) -> std::result::Result<String, String> {
        self.eat('"')?;
        let mut out = String::new();
        loop {
            let c = self.peek().ok_or_else(|| self.fail("the text ends inside a string"))?;
            self.at += 1;
            match c {
                '"' => return Ok(out),
                '\\' => {
                    let e = self.peek().ok_or_else(|| self.fail("the text ends inside a string"))?;
                    self.at += 1;
                    match e {
                        'n' => out.push('\n'),
                        't' => out.push('\t'),
                        'r' => out.push('\r'),
                        'b' => out.push('\u{8}'),
                        'f' => out.push('\u{c}'),
                        '/' => out.push('/'),
                        '\\' => out.push('\\'),
                        '"' => out.push('"'),
                        'u' => {
                            let mut unit = self.hex4()?;
                            if (0xD800..0xDC00).contains(&unit) && self.peek() == Some('\\') && self.chars.get(self.at + 1) == Some(&'u') {
                                self.at += 2;
                                let low = self.hex4()?;
                                unit = 0x10000 + ((unit - 0xD800) << 10) + (low.wrapping_sub(0xDC00) & 0x3FF);
                            }
                            out.push(char::from_u32(unit).unwrap_or('\u{fffd}'));
                        }
                        _ => return Err(self.fail("bad escape in a string")),
                    }
                }
                c => out.push(c),
            }
        }
    }
    fn hex4(&mut self) -> std::result::Result<u32, String> {
        let digits: String = self.chars.iter().skip(self.at).take(4).collect();
        self.at += 4;
        u32::from_str_radix(&digits, 16).map_err(|_| self.fail("bad \\u escape"))
    }
}

fn newline(out: &mut String, indent: Option<usize>) {
    if let Some(n) = indent {
        out.push('\n');
        for _ in 0..n {
            out.push_str("  ");
        }
    }
}

fn quote(text: &str, out: &mut String) {
    out.push('"');
    for c in text.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
}

impl From<&Value> for Json {
    fn from(v: &Value) -> Json {
        match v {
            Value::None => Json::Null,
            Value::Str(s) => Json::Str(s.clone()),
            Value::Int(i) => Json::Int(*i),
            Value::Float(f) => Json::Float(*f),
            Value::Bool(b) => Json::Bool(*b),
            Value::List(items) => Json::Array(items.iter().map(Json::from).collect()),
        }
    }
}
impl From<&str> for Json {
    fn from(v: &str) -> Json { Json::Str(v.to_string()) }
}
impl From<String> for Json {
    fn from(v: String) -> Json { Json::Str(v) }
}
impl From<bool> for Json {
    fn from(v: bool) -> Json { Json::Bool(v) }
}
impl From<i32> for Json {
    fn from(v: i32) -> Json { Json::Int(v as i64) }
}
impl From<i64> for Json {
    fn from(v: i64) -> Json { Json::Int(v) }
}
impl From<u32> for Json {
    fn from(v: u32) -> Json { Json::Int(v as i64) }
}
impl From<usize> for Json {
    fn from(v: usize) -> Json { Json::Int(v as i64) }
}
impl From<f64> for Json {
    fn from(v: f64) -> Json { Json::Float(v) }
}
impl From<Vec<Json>> for Json {
    fn from(v: Vec<Json>) -> Json { Json::Array(v) }
}
impl<T: Into<Json>> From<Option<T>> for Json {
    fn from(v: Option<T>) -> Json { v.map(Into::into).unwrap_or(Json::Null) }
}
impl fmt::Display for Json {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result { f.write_str(&self.pretty()) }
}

// ── output ───────────────────────────────────────────────

// A reader that closes the pipe early (for example `| head`) is not an error, so write errors are ignored.
fn write_stdout(text: &str) {
    let _ = io::stdout().lock().write_all(text.as_bytes());
}

fn write_stderr(text: &str) {
    let _ = io::stderr().lock().write_all(text.as_bytes());
}

fn cell(value: Option<&Json>) -> String {
    match value {
        None | Some(Json::Null) => String::new(),
        Some(Json::Str(s)) => s.clone(),
        Some(Json::Int(i)) => i.to_string(),
        Some(Json::Float(f)) => f.to_string(),
        Some(Json::Bool(b)) => b.to_string(),
        Some(other) => other.compact(),
    }
}

/// Rows as a plain text table, the way `ctx.out.table` prints them.
pub fn format_table(rows: &[Json], columns: Option<&[&str]>) -> String {
    let cols: Vec<String> = match columns {
        Some(c) => c.iter().map(|s| s.to_string()).collect(),
        None => {
            let mut seen: Vec<String> = Vec::new();
            for row in rows {
                if let Json::Object(pairs) = row {
                    for (key, _) in pairs {
                        if !seen.contains(key) {
                            seen.push(key.clone());
                        }
                    }
                }
            }
            seen
        }
    };
    if cols.is_empty() {
        return String::new();
    }
    let cells: Vec<Vec<String>> = rows.iter().map(|row| cols.iter().map(|c| cell(row.get(c))).collect()).collect();
    let widths: Vec<usize> = cols
        .iter()
        .enumerate()
        .map(|(i, c)| cells.iter().map(|r| r[i].chars().count()).chain(std::iter::once(c.chars().count())).max().unwrap_or(0))
        .collect();
    let format = |values: &[String]| -> String {
        let padded: Vec<String> = values
            .iter()
            .enumerate()
            .map(|(i, v)| format!("{}{}", v, " ".repeat(widths[i].saturating_sub(v.chars().count()))))
            .collect();
        padded.join("  ").trim_end().to_string()
    };
    let mut lines = vec![format(&cols)];
    lines.extend(cells.iter().map(|r| format(r)));
    lines.join("\n") + "\n"
}

/// Standard output.
pub struct Out {
    kind: Option<&'static str>,
    force_json: bool,
}

impl Out {
    pub fn line<S: AsRef<str>>(&self, text: S) {
        write_stdout(text.as_ref());
        write_stdout("\n");
    }
    pub fn write<S: AsRef<str>>(&self, text: S) {
        write_stdout(text.as_ref());
    }
    pub fn json(&self, value: &Json) {
        write_stdout(&(value.pretty() + "\n"));
    }
    pub fn table(&self, rows: &[Json], columns: Option<&[&str]>) {
        write_stdout(&format_table(rows, columns));
    }
    /// Prints a value the way the command declares its output (json, table, lines or text). `--json` forces JSON.
    pub fn data(&self, value: &Json) {
        if self.force_json || self.kind == Some("json") {
            return self.json(value);
        }
        match (self.kind, value) {
            (Some("table"), Json::Array(rows)) => self.table(rows, None),
            (Some("lines"), Json::Array(items)) => items.iter().for_each(|item| self.line(cell(Some(item)))),
            (_, Json::Str(s)) => self.line(s),
            _ => self.json(value),
        }
    }
}

/// Standard error.
pub struct ErrOut;

impl ErrOut {
    pub fn line<S: AsRef<str>>(&self, text: S) {
        write_stderr(text.as_ref());
        write_stderr("\n");
    }
    pub fn write<S: AsRef<str>>(&self, text: S) {
        write_stderr(text.as_ref());
    }
}

/// Standard input.
pub struct Stdin {
    pub is_tty: bool,
}

impl Stdin {
    /// Everything on standard input. Empty when nothing is attached.
    pub fn read(&self) -> String {
        let mut text = String::new();
        let _ = io::stdin().read_to_string(&mut text);
        text
    }
}

// ── the context a handler receives ───────────────────────

static NONE: Value = Value::None;

/// Everything a command handler receives.
pub struct Ctx {
    /// The command that is running, for example "add" or "tag.add".
    pub command: String,
    args: Vec<(&'static str, Value)>,
    flags: Vec<(&'static str, Value)>,
    /// What the command's `prompt` collected. Empty for a command without one.
    pub answers: Answers,
    /// Opened on first use by `ctx.data(name)` and `ctx.config()`.
    pub extras: std::collections::HashMap<String, Box<dyn std::any::Any>>,
    pub out: Out,
    pub err: ErrOut,
    pub stdin: Stdin,
}

#[derive(Debug)]
struct ExitSignal(i32);

impl fmt::Display for ExitSignal {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "exit {}", self.0)
    }
}

impl StdError for ExitSignal {}

impl Ctx {
    /// A positional argument by its declared name. Nothing given is `Value::None`.
    pub fn arg(&self, name: &str) -> &Value {
        self.args.iter().find(|(n, _)| *n == name).map(|(_, v)| v).unwrap_or(&NONE)
    }
    /// A flag by its declared name (`dry-run`, not `dry_run`). A switch that was not given is `false`.
    pub fn flag(&self, name: &str) -> &Value {
        self.flags.iter().find(|(n, _)| *n == name).map(|(_, v)| v).unwrap_or(&NONE)
    }
    pub fn env(&self, name: &str) -> Option<String> {
        std::env::var(name).ok()
    }
    /// Stops the command with an exit code: `return ctx.exit(4);`
    pub fn exit(&self, code: i32) -> Result<i32> {
        Err(Box::new(ExitSignal(code)))
    }
}

fn build_ctx(spec: &CommandSpec, m: &ArgMatches) -> Ctx {
    let mut args = Vec::new();
    for a in spec.args {
        let value = if a.variadic {
            match m.try_get_many::<String>(a.name) {
                Ok(Some(values)) => Value::List(values.map(|s| convert(a.ty, s)).collect()),
                _ => Value::List(Vec::new()),
            }
        } else {
            match m.try_get_one::<String>(a.name) {
                Ok(Some(s)) => convert(a.ty, s),
                _ => Value::None,
            }
        };
        args.push((a.name, value));
    }
    let mut flags = Vec::new();
    for f in spec.flags {
        let value = if matches!(f.ty, Ty::Bool) {
            let given = |id: &str| m.try_get_one::<bool>(id).ok().flatten().copied().unwrap_or(false);
            match (f.negate, f.tristate) {
                (Some(no), true) => {
                    if given(no) {
                        Value::Bool(false)
                    } else if given(f.name) {
                        Value::Bool(true)
                    } else {
                        Value::None
                    }
                }
                (Some(no), false) => Value::Bool(!given(no)),
                (None, _) => Value::Bool(given(f.name)),
            }
        } else if f.repeatable || matches!(f.ty, Ty::Tags) {
            match m.try_get_many::<String>(f.name) {
                Ok(Some(values)) => Value::List(
                    values
                        .flat_map(|s| s.split(',').map(|p| p.trim().to_string()).collect::<Vec<_>>())
                        .filter(|s| !s.is_empty())
                        .map(|s| convert(if matches!(f.ty, Ty::Tags) { Ty::Str } else { f.ty }, &s))
                        .collect(),
                ),
                _ => Value::List(Vec::new()),
            }
        } else {
            match m.try_get_one::<String>(f.name) {
                Ok(Some(s)) => convert(f.ty, s),
                _ => Value::None,
            }
        };
        flags.push((f.name, value));
    }
    let force_json = m.try_get_one::<bool>("json").ok().flatten().copied().unwrap_or(false);
    Ctx {
        command: spec.name.to_string(),
        args,
        flags,
        answers: Answers::default(),
        extras: std::collections::HashMap::new(),
        out: Out { kind: spec.output, force_json },
        err: ErrOut,
        stdin: Stdin { is_tty: io::stdin().is_terminal() },
    }
}

// ── running the program ──────────────────────────────────

pub struct App {
    pub binary: &'static str,
    pub version: &'static str,
    pub build: fn() -> Command,
    pub specs: &'static [CommandSpec],
    /// The command that runs when the program is started with no arguments, like "status" or "db.migrate".
    pub default_command: Option<&'static str>,
}

fn usage_message(e: &clap::Error) -> String {
    if e.kind() == ErrorKind::MissingRequiredArgument {
        let missing: Vec<String> = match e.get(ContextKind::InvalidArg) {
            Some(ContextValue::Strings(v)) => v.clone(),
            Some(ContextValue::String(s)) => vec![s.clone()],
            _ => Vec::new(),
        };
        if !missing.is_empty() {
            let options = missing.iter().any(|m| m.starts_with('-'));
            let what = if options { "required option not specified" } else { "missing required argument" };
            return format!("{}: {}\n\nFor more information, try '--help'.", what, missing.join(", "));
        }
    }
    let text = e.to_string();
    let text = text.trim_end();
    text.strip_prefix("error: ").unwrap_or(text).to_string()
}

fn find_command<'a>(cmd: &'a mut Command, path: &[String]) -> &'a mut Command {
    match path.split_first() {
        Some((name, rest)) if cmd.find_subcommand(name).is_some() => match cmd.find_subcommand_mut(name) {
            Some(next) => find_command(next, rest),
            None => unreachable!(),
        },
        _ => cmd,
    }
}

fn print_help(app: &App, path: &[String]) -> i32 {
    let mut root = (app.build)();
    root.build();
    let cmd = find_command(&mut root, path);
    write_stdout(&cmd.render_long_help().to_string());
    write_stdout("\n");
    0
}

/// Runs the program and returns its exit code. Nothing a handler does ends in a backtrace unless DEBUG is set.
pub fn run(app: &App) -> i32 {
    let mut argv: Vec<String> = std::env::args().skip(1).collect();
    if argv.is_empty() {
        if let Some(default) = app.default_command {
            argv = default.split('.').map(str::to_string).collect();
        }
    }
    let command = (app.build)();
    let matches = match command.try_get_matches_from(std::iter::once(app.binary.to_string()).chain(argv)) {
        Ok(m) => m,
        Err(e) => {
            return if e.use_stderr() {
                write_stderr(&format!("error: {}\n", usage_message(&e)));
                1
            } else {
                write_stdout(&e.to_string());
                0
            };
        }
    };
    if matches.try_get_one::<bool>("version").ok().flatten().copied().unwrap_or(false) {
        write_stdout(&format!("{}\n", app.version));
        return 0;
    }
    let mut path: Vec<String> = Vec::new();
    let mut leaf = &matches;
    while let Some((name, sub)) = leaf.subcommand() {
        path.push(name.to_string());
        leaf = sub;
    }
    let spec = app.specs.iter().find(|s| s.name == path.join("."));
    let handler = match spec.and_then(|s| s.handler) {
        Some(h) => h,
        None => return print_help(app, &path),
    };
    let spec = spec.unwrap();
    if let Some(reason) = spec.deprecated {
        let note = if reason.is_empty() { String::new() } else { format!(": {}", reason) };
        write_stderr(&format!("warning: the command \"{}\" is deprecated{}\n", spec.name, note));
    }
    if std::env::var_os("DEBUG").is_none() {
        std::panic::set_hook(Box::new(|info| {
            let payload = info.payload();
            let message = payload
                .downcast_ref::<&str>()
                .map(|s| s.to_string())
                .or_else(|| payload.downcast_ref::<String>().cloned())
                .unwrap_or_else(|| "unexpected error".to_string());
            write_stderr(&format!("error: {}\n", message));
        }));
    }
    let mut ctx = build_ctx(spec, leaf);
    let code = match catch_unwind(AssertUnwindSafe(|| handler(&mut ctx))) {
        Ok(Ok(code)) => code,
        Ok(Err(error)) => match error.downcast_ref::<ExitSignal>() {
            Some(signal) => signal.0,
            None => {
                write_stderr(&format!("error: {}\n", error));
                1
            }
        },
        Err(_) => 1,
    };
    let _ = io::stdout().flush();
    code
}
