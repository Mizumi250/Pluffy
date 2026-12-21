//! Generated: runs the built program the way a user would.
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicUsize, Ordering};

const EXE: &str = env!("__EXE__");
const BINARY: &str = "__BINARY__";
const VERSION: &str = "__VERSION__";
const ENV_PREFIX: &str = "__ENVPREFIX__";

struct Example {
    label: &'static str,
    args: &'static [&'static str],
    expect_exit: i32,
    expect_stdout: Option<&'static str>,
    expect_stderr: Option<&'static str>,
}

const EXAMPLES: &[Example] = &[
__EXAMPLES__
];

static RUNS: AtomicUsize = AtomicUsize::new(0);

fn run(args: &[&str]) -> (i32, String, String) {
    // Every run starts in an empty folder, so a command that writes files leaves nothing behind.
    let cwd = std::env::temp_dir().join(format!("cli-example-{}-{}", std::process::id(), RUNS.fetch_add(1, Ordering::SeqCst)));
    std::fs::create_dir_all(&cwd).unwrap();
    let done = Command::new(EXE)
        .args(args)
        .current_dir(&cwd)
        .env("NO_COLOR", "1")
        // a program that keeps data or settings in files never touches the real ones
        .env(format!("{}_DATA_DIR", ENV_PREFIX), cwd.join(".data"))
        .env(format!("{}_CONFIG_DIR", ENV_PREFIX), cwd.join(".config"))
        .stdin(Stdio::null())
        .output()
        .expect("the program could not be started");
    let _ = std::fs::remove_dir_all(&cwd);
    (
        done.status.code().unwrap_or(-1),
        String::from_utf8_lossy(&done.stdout).to_string(),
        String::from_utf8_lossy(&done.stderr).to_string(),
    )
}

/// An expectation written as /pattern/ is a regular expression, anything else is a substring.
fn matches(text: &str, expectation: &str) -> bool {
    if expectation.len() > 2 && expectation.starts_with('/') && expectation.ends_with('/') {
        return regex::Regex::new(&expectation[1..expectation.len() - 1]).unwrap().is_match(text);
    }
    text.contains(expectation)
}

#[test]
fn help_prints_the_usage() {
    let (code, out, _) = run(&["--help"]);
    assert_eq!(code, 0);
    assert!(out.contains(BINARY), "{}", out);
}

#[test]
fn version_prints_the_version() {
    let (code, out, _) = run(&["--version"]);
    assert_eq!(code, 0);
    assert_eq!(out.trim(), VERSION);
}

#[test]
fn examples() {
    let mut failures: Vec<String> = Vec::new();
    for example in EXAMPLES {
        let (code, out, err) = run(example.args);
        if code != example.expect_exit {
            failures.push(format!("{}: exit code {}, expected {}. stdout: {} stderr: {}", example.label, code, example.expect_exit, out, err));
        }
        if let Some(want) = example.expect_stdout {
            if !matches(&out, want) {
                failures.push(format!("{}: stdout did not match {}: {}", example.label, want, out));
            }
        }
        if let Some(want) = example.expect_stderr {
            if !matches(&err, want) {
                failures.push(format!("{}: stderr did not match {}: {}", example.label, want, err));
            }
        }
    }
    assert!(failures.is_empty(), "{}", failures.join("\n"));
}
