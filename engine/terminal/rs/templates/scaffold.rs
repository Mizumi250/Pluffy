// Generated support code: writes project files from templates, using the answers to a prompt.
// It depends on the standard library only.
#![allow(dead_code)]

use std::path::{Path, PathBuf};

use crate::assets::read_asset;
use crate::runtime::*;

pub struct Template {
    /// A file in the assets folder.
    pub source: &'static str,
    /// Where to write it, relative to the current folder. {{name}} is replaced by the answer called name.
    pub target: &'static str,
    /// The only placeholders that are replaced. Anything else in the file is left alone.
    pub variables: &'static [&'static str],
}

fn text(value: &Value) -> String {
    match value {
        Value::None => String::new(),
        Value::List(items) => items.iter().map(Value::str).collect::<Vec<_>>().join(", "),
        other => other.str(),
    }
}

/// Replaces `{{name}}` (spaces inside the braces are allowed) with the value.
fn replace_placeholder(source: &str, name: &str, value: &str) -> String {
    let mut out = String::with_capacity(source.len());
    let mut rest = source;
    while let Some(start) = rest.find("{{") {
        let after = &rest[start + 2..];
        match after.find("}}") {
            Some(end) if after[..end].trim() == name => {
                out.push_str(&rest[..start]);
                out.push_str(value);
                rest = &after[end + 2..];
            }
            _ => {
                out.push_str(&rest[..start + 2]);
                rest = after;
            }
        }
    }
    out.push_str(rest);
    out
}

/// Replaces `{{name}}` for each listed variable. Anything else in the file is left alone.
pub fn render(template: &str, variables: &[&str], answers: &Answers) -> String {
    let mut out = template.to_string();
    for name in variables {
        out = replace_placeholder(&out, name, &text(answers.get(name)));
    }
    out
}

/// The path under `root` that `rel` names, written with forward slashes, or None when it would leave `root`
/// (or is `root` itself). A path is checked by its text, not by what is on disk.
fn inside(root: &Path, rel: &str) -> Option<(PathBuf, String)> {
    let bytes = rel.as_bytes();
    if rel.starts_with('/') || rel.starts_with('\\') || (bytes.len() > 1 && bytes[1] == b':' && bytes[0].is_ascii_alphabetic()) {
        return None;
    }
    let mut parts: Vec<&str> = Vec::new();
    for part in rel.split(|c| c == '/' || c == '\\') {
        match part {
            "" | "." => {}
            ".." => {
                parts.pop()?;
            }
            other => parts.push(other),
        }
    }
    if parts.is_empty() {
        return None;
    }
    let posix = parts.join("/");
    Some((root.join(&posix), posix))
}

/// Writes every template under `root`. Nothing is written when any target would be outside `root`, or already
/// exists and `force` is off. `say` is told about each file as it is created.
pub fn scaffold_into(
    root: &Path,
    templates: &[Template],
    answers: &Answers,
    force: bool,
    read: &dyn Fn(&str) -> Result<Vec<u8>>,
    say: &mut dyn FnMut(&str),
) -> Result<()> {
    let mut planned = Vec::new();
    for template in templates {
        let rel = render(template.target, template.variables, answers);
        match inside(root, &rel) {
            Some((target, posix)) => planned.push((template, target, posix)),
            None => return Err(format!("refusing to write \"{}\": it is outside the current folder", rel).into()),
        }
    }
    if !force {
        let existing: Vec<&str> = planned.iter().filter(|(_, target, _)| target.exists()).map(|(_, _, posix)| posix.as_str()).collect();
        if !existing.is_empty() {
            return Err(format!("already exists: {} (use --force to overwrite)", existing.join(", ")).into());
        }
    }
    for (template, target, posix) in planned {
        let data = read(template.source)?;
        if let Some(parent) = target.parent() {
            std::fs::create_dir_all(parent)?;
        }
        match String::from_utf8(data) {
            Ok(content) if !content.contains('\0') => std::fs::write(&target, render(&content, template.variables, answers))?,
            Ok(content) => std::fs::write(&target, content.into_bytes())?,
            Err(raw) => std::fs::write(&target, raw.into_bytes())?,
        }
        say(&format!("created {}", posix));
    }
    Ok(())
}

/// The handler of a command that only asks questions: renders every template into the current folder.
pub fn run(ctx: &mut Ctx, templates: &[Template]) -> Result<i32> {
    let root = std::env::current_dir()?;
    let force = ctx.flag("force").bool();
    let answers = ctx.answers.clone();
    let out = &ctx.out;
    scaffold_into(&root, templates, &answers, force, &|name| read_asset(name).map(|bytes| bytes.to_vec()), &mut |line| out.line(line))?;
    Ok(0)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn answers(pairs: Vec<(&str, Value)>) -> Answers {
        let mut a = Answers::default();
        for (k, v) in pairs {
            a.push(k, v);
        }
        a
    }

    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("scaffold-test-{}-{}", std::process::id(), name));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn only_listed_variables_are_replaced_and_spaces_are_allowed() {
        let a = answers(vec![("name", Value::Str("demo".into())), ("tags", Value::List(vec![Value::Str("a".into()), Value::Str("b".into())])), ("ok", Value::Bool(true))]);
        assert_eq!(render("{{name}}|{{ name }}|{{\tname\n}}|{{other}}", &["name"], &a), "demo|demo|demo|{{other}}");
        assert_eq!(render("{{tags}} {{ok}} {{missing}}", &["tags", "ok", "missing"], &a), "a, b true ");
        assert_eq!(render("{{ {{name}} }} {{", &["name"], &a), "{{ demo }} {{");
    }

    #[test]
    fn a_path_may_not_leave_the_current_folder() {
        let root = Path::new("/work");
        assert_eq!(inside(root, "a/b.txt").unwrap().1, "a/b.txt");
        assert_eq!(inside(root, "./a//b\\c").unwrap().1, "a/b/c");
        assert_eq!(inside(root, "a/../b").unwrap().1, "b");
        for bad in ["../x", "a/../../x", "/etc/passwd", "\\x", "C:\\x", "", ".", "a/.."] {
            assert!(inside(root, bad).is_none(), "{:?} should be refused", bad);
        }
    }

    fn templates() -> Vec<Template> {
        vec![
            Template { source: "t/index.html", target: "{{name}}/index.html", variables: &["name", "style"] },
            Template { source: "t/logo.bin", target: "{{name}}/img/logo.bin", variables: &["name"] },
        ]
    }

    fn reader(name: &str) -> Result<Vec<u8>> {
        match name {
            "t/index.html" => Ok(b"<h1>{{name}}</h1><p>{{style}}</p>".to_vec()),
            "t/logo.bin" => Ok(vec![0, 1, b'{', b'{', b'n', b'a', b'm', b'e', b'}', b'}', 0xff]),
            _ => Err(format!("no such asset: {}", name).into()),
        }
    }

    #[test]
    fn writes_text_with_the_answers_and_binary_files_untouched() {
        let root = scratch("write");
        let a = answers(vec![("name", Value::Str("demo".into())), ("style", Value::Str("dark".into()))]);
        let mut said = Vec::new();
        scaffold_into(&root, &templates(), &a, false, &reader, &mut |l| said.push(l.to_string())).unwrap();
        assert_eq!(said, vec!["created demo/index.html", "created demo/img/logo.bin"]);
        assert_eq!(std::fs::read_to_string(root.join("demo/index.html")).unwrap(), "<h1>demo</h1><p>dark</p>");
        assert_eq!(std::fs::read(root.join("demo/img/logo.bin")).unwrap(), reader("t/logo.bin").unwrap(), "a binary file is copied as it is");
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn nothing_is_overwritten_without_force_and_nothing_is_half_written() {
        let root = scratch("force");
        let a = answers(vec![("name", Value::Str("demo".into()))]);
        std::fs::create_dir_all(root.join("demo/img")).unwrap();
        std::fs::write(root.join("demo/img/logo.bin"), "mine").unwrap();
        let error = scaffold_into(&root, &templates(), &a, false, &reader, &mut |_| {}).unwrap_err().to_string();
        assert_eq!(error, "already exists: demo/img/logo.bin (use --force to overwrite)");
        assert!(!root.join("demo/index.html").exists(), "the first file was not written either");
        assert_eq!(std::fs::read_to_string(root.join("demo/img/logo.bin")).unwrap(), "mine");
        scaffold_into(&root, &templates(), &a, true, &reader, &mut |_| {}).unwrap();
        assert!(root.join("demo/index.html").exists());
        let _ = std::fs::remove_dir_all(root);
    }

    #[test]
    fn an_answer_that_leaves_the_folder_is_refused_before_anything_is_written() {
        let root = scratch("escape");
        let a = answers(vec![("name", Value::Str("../evil".into()))]);
        let error = scaffold_into(&root, &templates(), &a, false, &reader, &mut |_| {}).unwrap_err().to_string();
        assert_eq!(error, "refusing to write \"../evil/index.html\": it is outside the current folder");
        assert!(std::fs::read_dir(&root).unwrap().next().is_none());
        let _ = std::fs::remove_dir_all(root);
    }
}
