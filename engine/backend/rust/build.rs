use std::{env, fs, path::PathBuf};

fn main() {
    let manifest_dir =
        PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").expect("Cargo sets CARGO_MANIFEST_DIR"));
    let module_dir = env::var_os("ARKZEN_MODULE_DIR")
        .map(PathBuf::from)
        .map(|path| {
            if path.is_absolute() {
                path
            } else {
                manifest_dir.join(path)
            }
        })
        .unwrap_or_else(|| manifest_dir.join("storage").join("arkzen-modules"));
    let generated_dir = module_dir.join("generated");
    println!("cargo:rerun-if-env-changed=ARKZEN_MODULE_DIR");
    println!("cargo:rerun-if-changed={}", generated_dir.display());

    let output = PathBuf::from(env::var_os("OUT_DIR").expect("Cargo sets OUT_DIR"))
        .join("generated_registry.rs");
    let mut registry = String::new();
    let mut modules = Vec::new();
    if let Ok(entries) = fs::read_dir(&generated_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|extension| extension.to_str()) != Some("rs") {
                continue;
            }
            let Some(name) = path
                .file_stem()
                .and_then(|stem| stem.to_str())
                .map(str::to_owned)
            else {
                continue;
            };
            if !name.chars().all(|character| {
                character.is_ascii_lowercase() || character.is_ascii_digit() || character == '-'
            }) {
                continue;
            }
            let identifier = format!("generated_{}", name.replace('-', "_"));
            registry.push_str(&format!(
                "#[path = {:?}]\nmod {identifier};\n",
                path.canonicalize()
                    .unwrap_or_else(|_| path.clone())
                    .to_string_lossy()
                    .as_ref()
            ));
            let source = fs::read_to_string(&path)
                .expect("read generated Rust module while building registry");
            let has_middleware = source.contains("pub async fn middleware(");
            let has_policy = source.contains("pub fn policy(");
            let has_factory = source.contains("pub fn make_factory(");
            modules.push((name, identifier, has_middleware, has_policy, has_factory));
            println!("cargo:rerun-if-changed={}", path.display());
        }
    }
    registry.push_str(
        "\npub fn dispatch(slug: &str, handler: &str, request: crate::generated_runtime::RequestContext, database: crate::generated_runtime::Database, response: crate::generated_runtime::ResponseContext) -> Option<Result<crate::generated_runtime::HandlerResponse, crate::generated_runtime::HandlerError>> {\n\
             match slug {\n",
    );
    for (name, identifier, _, _, _) in &modules {
        registry.push_str(&format!(
            "        {name:?} => Some({identifier}::dispatch(handler, request, database, response)),\n"
        ));
    }
    registry.push_str("        _ => None,\n    }\n}\n");
    registry.push_str(
        "\npub async fn middleware(slug: &str, name: &str, request: &crate::generated_runtime::RequestContext, response: &crate::generated_runtime::ResponseContext) -> Option<Result<crate::generated_runtime::HandlerResponse, crate::generated_runtime::HandlerError>> {\n\
             match slug {\n",
    );
    for (module, identifier, has_middleware, _, _) in &modules {
        let call = if *has_middleware {
            format!("{identifier}::middleware(name, request, response).await")
        } else {
            "None".to_owned()
        };
        registry.push_str(&format!(
            "        {module:?} => {call},\n"
        ));
    }
    registry.push_str("        _ => None,\n    }\n}\n");
    registry.push_str(
        "\npub fn policy(slug: &str, name: &str, user: Option<&crate::generated_runtime::User>, item: &serde_json::Value) -> Option<bool> {\n\
             match slug {\n",
    );
    for (module, identifier, _, has_policy, _) in &modules {
        let call = if *has_policy {
            format!("{identifier}::policy(name, user, item)")
        } else {
            "None".to_owned()
        };
        registry.push_str(&format!(
            "        {module:?} => {call},\n"
        ));
    }
    registry.push_str("        _ => None,\n    }\n}\n");
    registry.push_str(
        "\npub fn make_factory(slug: &str, model: &str, index: usize, state: &serde_json::Value, overrides: &serde_json::Value) -> Option<serde_json::Value> {\n\
             match slug {\n",
    );
    for (module, identifier, _, _, has_factory) in &modules {
        if *has_factory {
            registry.push_str(&format!(
                "        {module:?} => {identifier}::make_factory(model, index, state, overrides),\n"
            ));
        }
    }
    registry.push_str("        _ => None,\n    }\n}\n");
    registry.push_str(
        "\npub fn make_many_factory(slug: &str, model: &str, count: usize, state: &serde_json::Value, overrides: &serde_json::Value) -> Option<Vec<serde_json::Value>> {\n\
             match slug {\n",
    );
    for (module, identifier, _, _, has_factory) in &modules {
        if *has_factory {
            registry.push_str(&format!(
                "        {module:?} => {identifier}::make_many_factory(model, count, state, overrides),\n"
            ));
        }
    }
    registry.push_str("        _ => None,\n    }\n}\n");
    registry.push_str(
        "\npub fn create_factory(slug: &str, database: &crate::generated_runtime::Database, model: &str, index: usize, state: &serde_json::Value, overrides: &serde_json::Value) -> Option<Result<Option<serde_json::Value>, crate::generated_runtime::HandlerError>> {\n\
             match slug {\n",
    );
    for (module, identifier, _, _, has_factory) in &modules {
        if *has_factory {
            registry.push_str(&format!(
                "        {module:?} => Some({identifier}::create_factory(database, model, index, state, overrides)),\n"
            ));
        }
    }
    registry.push_str("        _ => None,\n    }\n}\n");
    registry.push_str(
        "\npub fn create_many_factory(slug: &str, database: &crate::generated_runtime::Database, model: &str, count: usize, state: &serde_json::Value, overrides: &serde_json::Value) -> Option<Result<Option<Vec<serde_json::Value>>, crate::generated_runtime::HandlerError>> {\n\
             match slug {\n",
    );
    for (module, identifier, _, _, has_factory) in &modules {
        if *has_factory {
            registry.push_str(&format!(
                "        {module:?} => Some({identifier}::create_many_factory(database, model, count, state, overrides)),\n"
            ));
        }
    }
    registry.push_str("        _ => None,\n    }\n}\n");
    fs::write(output, registry).expect("write generated Rust module registry");
}
