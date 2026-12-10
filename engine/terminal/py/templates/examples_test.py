"""Generated: runs the built program the way a user would."""
import json
import os
import re
import subprocess
import sys
import tempfile

BINARY = "__BINARY__"
PACKAGE = "__PACKAGE__"
VERSION = "__VERSION__"
EXAMPLES = json.loads(__EXAMPLES__)


def run(args):
    # Every run starts in an empty folder, so a command that writes files leaves nothing behind.
    with tempfile.TemporaryDirectory(prefix="cli-example-") as cwd:
        prefix = re.sub(r"[^A-Z0-9]", "_", BINARY.upper())
        env = {
            **os.environ,
            "NO_COLOR": "1",
            "PYTHONIOENCODING": "utf-8",
            f"{prefix}_DATA_DIR": os.path.join(cwd, ".data"),
            f"{prefix}_CONFIG_DIR": os.path.join(cwd, ".config"),
        }
        done = subprocess.run(
            [sys.executable, "-m", PACKAGE, *args],
            cwd=cwd, env=env, text=True, encoding="utf-8", capture_output=True, stdin=subprocess.DEVNULL,
        )
        return done.returncode, done.stdout, done.stderr


def matches(text, expectation):
    """An expectation written as /pattern/ is a regular expression, anything else is a substring."""
    if len(expectation) > 2 and expectation.startswith("/") and expectation.endswith("/"):
        return re.search(expectation[1:-1], text) is not None
    return expectation in text


def test_help_prints_the_usage():
    code, out, _ = run(["--help"])
    assert code == 0
    assert BINARY in out, out


def test_version_prints_the_version():
    code, out, _ = run(["--version"])
    assert code == 0
    assert out.strip() == VERSION


def test_examples():
    failures = []
    for example in EXAMPLES:
        code, out, err = run(example["args"])
        if code != example["expectExit"]:
            failures.append(f"{example['label']}: exit code {code}, expected {example['expectExit']}. stdout: {out} stderr: {err}")
        if example["expectStdout"] is not None and not matches(out, example["expectStdout"]):
            failures.append(f"{example['label']}: stdout did not match {example['expectStdout']}: {out}")
        if example["expectStderr"] is not None and not matches(err, example["expectStderr"]):
            failures.append(f"{example['label']}: stderr did not match {example['expectStderr']}: {err}")
    assert not failures, "\n".join(failures)
