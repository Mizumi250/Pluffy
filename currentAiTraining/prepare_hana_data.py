#!/usr/bin/env python3
"""Refresh and merge validated Pluff block data for Hana training."""

import collections
import glob
import json
import os
import re
import shutil
import subprocess
from pathlib import Path


SCAN_OUTPUTS = (
    "blocks.jsonl",
    "descriptions.json",
    "dataset.jsonl",
    "block-dataset.jsonl",
    "scan-report.txt",
)
SYSTEM = (
    "You generate one valid Pluff @arkzen DSL block. Output only the requested block, "
    "including its opening and closing markers where required."
)
NO_TABLES = {
    "console", "database", "events", "jobs", "listeners", "mail", "meta",
    "middleware", "notifications", "policy", "realtime", "routes",
}
WITH_ENDPOINTS = {
    "endpoint", "handler", "web:components", "web:page", "web:error", "web:layout",
    "native:components", "native:page", "native:error", "native:layout",
}
WITH_COMPS = {
    "web:page", "web:error", "web:layout",
    "native:page", "native:error", "native:layout",
}
SKIP_COLS = {"id", "created_at", "updated_at"}


def read_jsonl(path):
    rows = []
    with open(path, encoding="utf-8") as source:
        for line_number, line in enumerate(source, 1):
            if not line.strip():
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError as error:
                raise ValueError(f"{path}:{line_number}: invalid JSON: {error}") from error
    return rows


def latest_file(directory, kind):
    files = glob.glob(os.path.join(directory, f"*block-{kind}.jsonl"))

    def version(path):
        match = re.search(r"v(\d+)", os.path.basename(path), re.I)
        return int(match.group(1)) if match else 0

    return max(files, key=version) if files else None


def family(tag):
    parts = tag.split(":")
    return parts[0] + (":" + parts[1] if tag.startswith(("web:", "native:")) else "")


def tables_of(blocks):
    result = []
    for block in blocks:
        if block["tag"] == "database" or block["tag"].startswith("database:"):
            content = block["content"]
            table = re.search(r"^table:\s*(\S+)", content, re.M)
            name = table.group(1) if table else block["tag"].split(":", 1)[-1]
            columns = re.search(r"^columns:\s*\n((?:[ \t]+.*(?:\n|$))*)", content, re.M)
            names = (
                [name for name in re.findall(r"^  (\w+):\s*$", columns.group(1), re.M)
                 if name not in SKIP_COLS]
                if columns else []
            )
            result.append(f"{name}({', '.join(names[:12])})")
    return result


def endpoints_of(blocks):
    result = []
    for block in blocks:
        if block["tag"] == "api" or block["tag"].startswith("api:"):
            content = block["content"]
            prefix = re.search(r"^prefix:\s*(\S+)", content, re.M)
            prefix = prefix.group(1) if prefix else ""
            body = content.split("\nendpoints:", 1)[1] if "\nendpoints:" in content else ""
            endpoints = []
            for match in re.finditer(r"^  (\w+):\s*\n((?:(?:    .*|)\n?)*)", body, re.M):
                method = re.search(r"^\s+method:\s*(\w+)", match.group(2), re.M)
                route = re.search(r"^\s+route:\s*(\S+)", match.group(2), re.M)
                if method and route:
                    endpoints.append(f"{match.group(1)} {method.group(1)} {route.group(1)}")
            result.append(f"{prefix}: {'; '.join(endpoints)}")
    return result


def components_of(blocks, native, lynx):
    names = []
    for block in blocks:
        tag = block["tag"]
        matches = (
            tag.startswith("native:components:") and ((":lynx" in tag) == lynx)
            if native else tag.startswith("web:components:")
        )
        if not matches:
            continue
        for name in re.findall(
            r"^(?:export\s+)?(?:const|function|class)\s+([A-Za-z_]\w*)",
            block["content"],
            re.M,
        ):
            if name not in names and (name[0].isupper() or name.startswith("use")):
                names.append(name)
    return names


def context_for(app_blocks, tag):
    block_family = family(tag)
    lines = []
    tables = tables_of(app_blocks)
    if tables and block_family not in NO_TABLES:
        lines.append("- tables: " + "; ".join(tables))
    endpoints = endpoints_of(app_blocks)
    if endpoints and block_family in WITH_ENDPOINTS:
        lines.append("- endpoints: " + " | ".join(endpoints))
    if block_family in WITH_COMPS:
        components = components_of(
            app_blocks, tag.startswith("native"), ":lynx" in tag
        )
        if components:
            lines.append("- shared components and hooks: " + ", ".join(components))
    return lines


def user_prompt(tag, description, context):
    prompt = f"Write the @arkzen:{tag} block for this application: {description}"
    return prompt + ("\n\nAlready written:\n" + "\n".join(context) if context else "")


def _app_from_prompt(prompt, description_to_app):
    marker = "for this application: "
    if marker not in prompt:
        return None
    description = prompt.split(marker, 1)[1].split("\n\nAlready written:", 1)[0]
    return description_to_app.get(description)


def build_training_rows(repo):
    repo = Path(repo)
    training_dir = repo / "currentAiTraining"
    blocks_path = repo / "blocks.jsonl"
    descriptions_path = repo / "descriptions.json"
    dataset_path = repo / "dataset.jsonl"
    for path in (blocks_path, descriptions_path, dataset_path):
        if not path.is_file():
            raise FileNotFoundError(f"Required scan output not found: {path}")

    descriptions_data = json.loads(descriptions_path.read_text(encoding="utf-8"))
    descriptions = {
        app: item.get("description", "")
        for app, item in descriptions_data.items()
        if isinstance(item, dict) and isinstance(item.get("description"), str)
    }
    description_to_app = {description: app for app, description in descriptions.items()}
    blocks = read_jsonl(blocks_path)
    blocks_by_app = collections.OrderedDict()
    for block in blocks:
        if (
            isinstance(block, dict)
            and isinstance(block.get("tatemono"), str)
            and isinstance(block.get("tag"), str)
            and isinstance(block.get("content"), str)
        ):
            blocks_by_app.setdefault(block["tatemono"], []).append(block)

    valid_apps = set()
    for row in read_jsonl(dataset_path):
        messages = row.get("messages", [])
        if len(messages) > 1 and isinstance(messages[1].get("content"), str):
            app = description_to_app.get(messages[1]["content"])
            if app:
                valid_apps.add(app)
    ai_generated = {
        app for app in valid_apps
        if (repo / "tatemonos" / app / "report.json").is_file()
    }
    valid_apps -= ai_generated
    if not valid_apps:
        raise ValueError("No engine-validated Tatemonos found in dataset.jsonl.")

    validation_files = glob.glob(str(training_dir / "*block-validation.jsonl"))
    validation_apps = set()
    for path in validation_files:
        for row in read_jsonl(path):
            messages = row.get("messages", [])
            if len(messages) > 1 and isinstance(messages[1].get("content"), str):
                app = _app_from_prompt(messages[1]["content"], description_to_app)
                if app:
                    validation_apps.add(app)
    validation_apps &= valid_apps
    if not validation_apps:
        if len(valid_apps) < 2:
            raise ValueError(
                "The scan found fewer than two validated Tatemonos; an app-level "
                "training/validation split cannot be made without leakage."
            )
        validation_apps = {sorted(valid_apps)[-1]}

    existing = {}
    for kind in ("train", "validation"):
        path = latest_file(str(training_dir), kind)
        if not path:
            continue
        for row in read_jsonl(path):
            messages = row.get("messages", [])
            if len(messages) < 3:
                continue
            user = messages[1].get("content", "")
            assistant = messages[2].get("content", "")
            tag_match = re.match(r"Write the @arkzen:(\S+) block", user)
            app = _app_from_prompt(user, description_to_app)
            if tag_match and app and isinstance(assistant, str):
                existing[(app, tag_match.group(1), assistant.strip())] = messages

    train_rows, validation_rows = [], []
    kept, added, skipped = 0, 0, 0
    for app in sorted(valid_apps):
        app_blocks = blocks_by_app.get(app, [])
        for block in app_blocks:
            key = (app, block["tag"], block["content"].strip())
            messages = existing.get(key)
            if messages is None:
                messages = [
                    {"role": "system", "content": SYSTEM},
                    {
                        "role": "user",
                        "content": user_prompt(
                            block["tag"],
                            descriptions[app],
                            context_for(app_blocks, block["tag"]),
                        ),
                    },
                    {"role": "assistant", "content": block["content"].strip()},
                ]
                added += 1
            else:
                kept += 1
            row = {"messages": messages}
            target = validation_rows if app in validation_apps else train_rows
            target.append(row)

    scanned_apps = set(blocks_by_app) & valid_apps
    skipped = sum(1 for app in valid_apps - scanned_apps)
    if len(train_rows) < 1 or len(validation_rows) < 1:
        raise ValueError(
            f"Insufficient scanned blocks for split: {len(train_rows)} train, "
            f"{len(validation_rows)} validation."
        )
    return train_rows, validation_rows, {
        "validated_apps": len(valid_apps),
        "validation_apps": sorted(validation_apps),
        "kept_existing": kept,
        "new_or_edited": added,
        "apps_without_blocks": skipped,
        "excluded_ai_generated": sorted(ai_generated),
    }


def _run(command, cwd=None):
    return subprocess.run(
        command, cwd=cwd, text=True, capture_output=True, check=False
    )


def _restore_outputs(repo, snapshots):
    for name in SCAN_OUTPUTS:
        path = repo / name
        if name in snapshots:
            path.write_bytes(snapshots[name])
        elif path.exists():
            path.unlink()


def run_scan(repo, validation_stack="nextjs"):
    repo = Path(repo)
    snapshots = {
        name: (repo / name).read_bytes()
        for name in SCAN_OUTPUTS
        if (repo / name).is_file()
    }
    scan_file = repo / "scan.js"
    config_file = repo / "arkzen.json"
    if not scan_file.is_file() or not config_file.is_file():
        raise FileNotFoundError(f"Expected scan.js and arkzen.json in {repo}")

    completed = False
    try:
        if not shutil.which("node") or not shutil.which("npm"):
            install = _run(["apt-get", "-qq", "install", "-y", "nodejs", "npm"])
            if install.returncode:
                raise RuntimeError(
                    "Could not install Node.js/npm:\n" + (install.stderr or install.stdout)[-2000:]
                )
        dependencies = Path("/content/validator_deps")
        modules = dependencies / "node_modules"
        if not (modules / "tsx").is_dir():
            dependencies.mkdir(parents=True, exist_ok=True)
            init = _run(["npm", "init", "-y"], cwd=dependencies)
            if init.returncode:
                raise RuntimeError("npm init failed:\n" + (init.stderr or init.stdout)[-2000:])
            install = _run(
                ["npm", "install", "tsx@4.23.15", "js-yaml@5.4.3"],
                cwd=dependencies,
            )
            if install.returncode:
                raise RuntimeError(
                    "Validator dependency installation failed:\n"
                    + (install.stderr or install.stdout)[-2000:]
                )

        stack_dir = repo / "engine" / "frontend" / validation_stack
        if not stack_dir.is_dir():
            raise FileNotFoundError(f"Validation stack not found: {stack_dir}")
        stack_modules = stack_dir / "node_modules"
        if not stack_modules.exists():
            shutil.copytree(modules, stack_modules)

        config = json.loads(config_file.read_text(encoding="utf-8"))
        config["activeStack"] = validation_stack
        config_file.write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")

        source = scan_file.read_text(encoding="utf-8")
        old = "const tsxApiPath = require.resolve('tsx/esm/api')"
        new = (
            "const esmApi = path.join(path.dirname(require.resolve('tsx/package.json')), "
            "'dist', 'esm', 'api', 'index.mjs')\n"
            "    const tsxApiPath = fs.existsSync(esmApi) ? esmApi : "
            "require.resolve('tsx/esm/api')"
        )
        scan_copy = repo / "scan_colab.js"
        scan_copy.write_text(source.replace(old, new), encoding="utf-8")
        try:
            result = _run(["node", str(scan_copy)], cwd=repo)
        finally:
            scan_copy.unlink(missing_ok=True)

        print(result.stdout.strip())
        block_count = re.search(r"Block-level examples:\s+(\d+)", result.stdout)
        successful = (
            result.returncode == 0
            and "Engine validator available:    yes" in result.stdout
            and block_count
            and int(block_count.group(1)) > 0
        )
        if successful:
            completed = True
            return True
        detail = (result.stderr or "")[-2000:]
        _restore_outputs(repo, snapshots)
        print("Fresh scan failed; restored the committed scan outputs.")
        if detail:
            print(detail)
        if not all((repo / name).is_file() for name in ("blocks.jsonl", "descriptions.json", "dataset.jsonl")):
            raise RuntimeError("Scan failed and no complete committed scan outputs are available.")
        completed = True
        return False
    finally:
        if not completed:
            _restore_outputs(repo, snapshots)


def prepare_training_data(repo, output_dir="/content/hana-training-data", run_fresh_scan=True):
    repo = Path(repo)
    scanned = run_scan(repo) if run_fresh_scan else False
    print("Dataset source:", "fresh scan.js run" if scanned else "committed scan outputs")
    train_rows, validation_rows, stats = build_training_rows(repo)
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    train_path = output_dir / "pluff-scan-train.jsonl"
    validation_path = output_dir / "pluff-scan-validation.jsonl"
    for path, rows in ((train_path, train_rows), (validation_path, validation_rows)):
        with path.open("w", encoding="utf-8") as destination:
            for row in rows:
                destination.write(json.dumps(row, ensure_ascii=False) + "\n")
    print(
        f"Gathered {len(train_rows)} train and {len(validation_rows)} validation blocks "
        f"from {stats['validated_apps']} validated Tatemonos. "
        f"Reused {stats['kept_existing']} unchanged examples; added "
        f"{stats['new_or_edited']} new or edited blocks; excluded "
        f"{len(stats['excluded_ai_generated'])} AI-generated Tatemonos."
    )
    print(f"Held-out applications: {', '.join(stats['validation_apps'])}")
    return str(train_path), str(validation_path)
