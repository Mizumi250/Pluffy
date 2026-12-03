use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::Value;
use std::{collections::BTreeMap, fs, path::Path};

struct FactoryDefinition {
    model: String,
    table: String,
    columns: Vec<(String, String)>,
}

pub fn write_module(module_dir: &Path, payload: &Value) -> Result<bool, String> {
    let name = payload["name"]
        .as_str()
        .ok_or_else(|| "Missing module name while generating Rust handlers".to_owned())?;
    let generated_dir = module_dir.join("generated");
    fs::create_dir_all(&generated_dir)
        .map_err(|error| format!("Could not create generated Rust source directory: {error}"))?;

    let mut handlers = BTreeMap::new();
    for api in payload["apis"].as_array().into_iter().flatten() {
        for (endpoint_name, endpoint) in api["endpoints"].as_object().into_iter().flatten() {
            if let Some(body) = endpoint.get("body").and_then(Value::as_str) {
                if let Some(body) = decode_body(body, &format!("endpoint {endpoint_name}"))? {
                    handlers.insert(format!("endpoint:{endpoint_name}"), body);
                }
            }
        }
    }
    for route in payload["customRoutes"]
        .as_array()
        .into_iter()
        .flatten()
        .flat_map(|group| group["routes"].as_array().into_iter().flatten())
    {
        let Some(handler) = route["handler"].as_str() else {
            continue;
        };
        if let Some(body) = route.get("body").and_then(Value::as_str) {
            if let Some(body) = decode_body(body, &format!("handler {handler}"))? {
                handlers.insert(format!("handler:{handler}"), body);
            }
        }
    }
    handlers.extend(job_handlers(payload)?);
    handlers.extend(console_handlers(payload)?);
    handlers.extend(event_listener_handlers(payload)?);
    let middleware = custom_body_snippets(payload, "middlewareSnippets", "middleware")?;
    let policies = custom_body_snippets(payload, "policySnippets", "policy")?;
    let factories = factory_definitions(payload);

    let prelude = payload["rustPrelude"]
        .as_str()
        .filter(|source| !only_comments_or_whitespace(source));
    let path = generated_dir.join(format!("{name}.rs"));
    if handlers.is_empty() && middleware.is_empty() && policies.is_empty() && factories.is_empty() && prelude.is_none() {
        match fs::remove_file(&path) {
            Ok(()) => return Ok(true),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(false),
            Err(error) => {
                return Err(format!(
                    "Could not remove stale generated Rust source for {name}: {error}"
                ))
            }
        }
    }

    let mut source = String::from(
        "use crate::generated_runtime::{Database, HandlerError, HandlerResponse, RequestContext, ResponseContext, User, ValidationError, utc_now_rfc3339};\n\
         use axum::http::{header, StatusCode};\n\
         use axum::http::header::CONTENT_TYPE;\n\
         use serde_json::{json, Map, Value};\n\n\
         ",
    );
    if let Some(prelude) = prelude {
        source.push_str(prelude);
        source.push_str("\n\n");
    }
    source.push_str(
        "pub fn dispatch(handler: &str, request: RequestContext, database: Database, response: ResponseContext) -> Result<HandlerResponse, HandlerError> {\n\
             match handler {\n",
    );
    for (handler, body) in handlers {
        source.push_str(&format!("        {handler:?} => {{\n{body}\n        }},\n"));
    }
    source.push_str(
        "        _ => Err(HandlerError(format!(\"Generated handler not found: {}\", handler))),\n\
             }\n\
         }\n",
    );
    source.push_str(
        "\npub async fn middleware(name: &str, request: &RequestContext, response: &ResponseContext) -> Option<Result<HandlerResponse, HandlerError>> {\n\
             match name {\n",
    );
    for (name, body) in middleware {
        source.push_str(&format!(
            "        {name:?} => Some(async {{\n\
                 let next = || async {{ response.next() }};\n\
{body}\n\
             }}.await),\n"
        ));
    }
    source.push_str("        _ => None,\n    }\n}\n");
    source.push_str(
        "\npub fn policy(name: &str, user: Option<&User>, item: &Value) -> Option<bool> {\n\
             match name {\n",
    );
    for name in policies.keys() {
        source.push_str(&format!("        {name:?} => Some(policy_{name}(user, item)),\n"));
    }
    source.push_str("        _ => None,\n    }\n}\n");
    for (name, body) in policies {
        source.push_str(&format!(
            "\nfn policy_{name}(user: Option<&User>, item: &Value) -> bool {{\n{body}\n}}\n"
        ));
    }
    if !factories.is_empty() {
        source.push_str(&factory_source(&factories));
    }
    if fs::read_to_string(&path).is_ok_and(|existing| existing == source) {
        return Ok(false);
    }
    fs::write(&path, source)
        .map_err(|error| format!("Could not write generated Rust handlers for {name}: {error}"))?;
    Ok(true)
}

fn factory_definitions(payload: &Value) -> Vec<FactoryDefinition> {
    let mut definitions = Vec::new();
    for api in payload["apis"].as_array().into_iter().flatten() {
        if api["factory"].as_bool() != Some(true) {
            continue;
        }
        let Some(model) = api["model"].as_str() else {
            continue;
        };
        if definitions.iter().any(|definition: &FactoryDefinition| definition.model == model) {
            continue;
        }
        let Some(table) = crate::database::table_for_model(payload, api) else {
            continue;
        };
        let Some(database) = payload["databases"]
            .as_array()
            .into_iter()
            .flatten()
            .find(|database| database["table"].as_str() == Some(table))
        else {
            continue;
        };
        let columns = database["columns"]
            .as_object()
            .into_iter()
            .flatten()
            .filter_map(|(name, config)| {
                if config["primary"].as_bool() == Some(true)
                    || matches!(name.as_str(), "created_at" | "updated_at" | "deleted_at")
                {
                    return None;
                }
                Some((
                    name.clone(),
                    config["type"].as_str().unwrap_or("string").to_owned(),
                ))
            })
            .collect();
        definitions.push(FactoryDefinition {
            model: model.to_owned(),
            table: table.to_owned(),
            columns,
        });
    }
    definitions
}

fn factory_source(factories: &[FactoryDefinition]) -> String {
    let mut source = String::from(
        "\npub fn make_factory(model: &str, index: usize, state: &Value, overrides: &Value) -> Option<Value> {\n\
             let mut values = match model {\n",
    );
    for factory in factories {
        source.push_str(&format!("        {:?} => {{\n            let mut values = Map::new();\n", factory.model));
        for (column, kind) in &factory.columns {
            source.push_str(&format!(
                "            values.insert({column:?}.to_owned(), {});\n",
                rust_factory_value(column, kind)
            ));
        }
        source.push_str("            values\n        },\n");
    }
    source.push_str("        _ => return None,\n    };\n");
    source.push_str(
        "    if let Some(state) = state.as_object() { values.extend(state.clone()); }\n\
         if let Some(overrides) = overrides.as_object() { values.extend(overrides.clone()); }\n\
         Some(Value::Object(values))\n}\n",
    );
    source.push_str(
        "\npub fn make_many_factory(model: &str, count: usize, state: &Value, overrides: &Value) -> Option<Vec<Value>> {\n\
             (0..count).map(|index| make_factory(model, index, state, overrides)).collect()\n}\n",
    );
    source.push_str(
        "\npub fn create_factory(database: &Database, model: &str, index: usize, state: &Value, overrides: &Value) -> Result<Option<Value>, HandlerError> {\n\
             let Some(values) = make_factory(model, index, state, overrides) else { return Ok(None); };\n\
             let table = match model {\n",
    );
    for factory in factories {
        source.push_str(&format!("        {:?} => {:?},\n", factory.model, factory.table));
    }
    source.push_str("        _ => return Ok(None),\n    };\n    database.insert(table, values).map(Some)\n}\n");
    source.push_str(
        "\npub fn create_many_factory(database: &Database, model: &str, count: usize, state: &Value, overrides: &Value) -> Result<Option<Vec<Value>>, HandlerError> {\n\
             if make_factory(model, 0, state, overrides).is_none() { return Ok(None); }\n\
             let mut rows = Vec::with_capacity(count);\n\
             for index in 0..count { if let Some(row) = create_factory(database, model, index, state, overrides)? { rows.push(row); } }\n\
             Ok(Some(rows))\n}\n",
    );
    source
}

fn rust_factory_value(column: &str, kind: &str) -> String {
    let name = column.to_ascii_lowercase();
    if name.contains("email") {
        return "json!(format!(\"user{}@example.test\", index + 1))".to_owned();
    }
    if name.contains("phone") {
        return "json!(format!(\"+1000000{:04}\", index + 1))".to_owned();
    }
    if name.contains("address") {
        return "json!(format!(\"{} Example Street\", index + 1))".to_owned();
    }
    if name.contains("slug") {
        return "json!(format!(\"example-{}\", index + 1))".to_owned();
    }
    if name.contains("url") || name.contains("image") {
        return "json!(format!(\"https://example.test/{}\", index + 1))".to_owned();
    }
    if name.contains("name") || name.contains("title") || name.contains("description") || name.contains("content") {
        return "json!(format!(\"Example {}\", index + 1))".to_owned();
    }
    if name.contains("status") {
        return "json!(\"active\")".to_owned();
    }
    if name.contains("role") {
        return "json!(\"user\")".to_owned();
    }
    match kind.to_ascii_lowercase().as_str() {
        "integer" | "biginteger" | "foreignid" => "json!(index as i64 + 1)".to_owned(),
        "float" | "decimal" => "json!(index as f64 + 1.25)".to_owned(),
        "boolean" => "json!(index % 2 == 0)".to_owned(),
        "json" => "json!([])".to_owned(),
        "date" => "json!(format!(\"2020-01-{:02}\", (index % 28) + 1))".to_owned(),
        "datetime" | "timestamp" => "json!(format!(\"2020-01-{:02}T12:00:00\", (index % 28) + 1))".to_owned(),
        _ => format!("json!(format!({:?}, index + 1))", format!("{column} {{}}")),
    }
}

pub fn validate_payload_sources(payload: &Value) -> Result<(), String> {
    custom_body_snippets(payload, "middlewareSnippets", "middleware")?;
    custom_body_snippets(payload, "policySnippets", "policy")?;
    if let Some(source) = payload["rustPrelude"].as_str() {
        if source.trim().is_empty() {
            return Err("Rust module source block must not be empty".to_owned());
        }
    }
    for api in payload["apis"].as_array().into_iter().flatten() {
        for (endpoint_name, endpoint) in api["endpoints"].as_object().into_iter().flatten() {
            if let Some(body) = endpoint.get("body").and_then(Value::as_str) {
                decode_body(body, &format!("endpoint {endpoint_name}"))?;
            }
        }
    }
    for route in payload["customRoutes"]
        .as_array()
        .into_iter()
        .flatten()
        .flat_map(|group| group["routes"].as_array().into_iter().flatten())
    {
        if let (Some(handler), Some(body)) = (
            route["handler"].as_str(),
            route.get("body").and_then(Value::as_str),
        ) {
            decode_body(body, &format!("handler {handler}"))?;
        }
    }
    job_handlers(payload)?;
    console_handlers(payload)?;
    event_listener_handlers(payload)?;
    Ok(())
}

fn custom_body_snippets(
    payload: &Value,
    field: &str,
    label: &str,
) -> Result<BTreeMap<String, String>, String> {
    let mut snippets = BTreeMap::new();
    for (name, encoded) in payload
        .get(field)
        .and_then(Value::as_object)
        .into_iter()
        .flatten()
    {
        if label == "policy" && !matches!(name.as_str(), "update" | "delete") {
            return Err(format!("Rust policy body {name} is unsupported; use update or delete"));
        }
        let encoded = encoded
            .as_str()
            .ok_or_else(|| format!("Rust {label} body for {name} must be a base64 string"))?;
        if let Some(body) = decode_body(encoded, &format!("{label} {name}"))? {
            snippets.insert(name.clone(), body);
        }
    }
    Ok(snippets)
}

fn console_handlers(payload: &Value) -> Result<BTreeMap<String, String>, String> {
    let mut handlers = BTreeMap::new();
    for (index, section) in payload["consoles"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .enumerate()
    {
        let Some((name, _)) = section.trim().split_once(':') else {
            continue;
        };
        let name = name.trim();
        let Some(encoded_body) = section
            .lines()
            .find_map(|line| line.trim().strip_prefix("body:").map(str::trim))
        else {
            continue;
        };
        let encoded_body = encoded_body.trim_matches(['\'', '"']);
        if let Some(body) =
            decode_body(encoded_body, &format!("console {name} in block {index}"))?
        {
            let key = format!("console:{name}");
            if handlers
                .insert(key, body.clone())
                .is_some_and(|existing| existing != body)
            {
                return Err(format!("Rust console {name} has conflicting source bodies"));
            }
        }
    }
    Ok(handlers)
}

fn job_handlers(payload: &Value) -> Result<BTreeMap<String, String>, String> {
    let mut handlers = BTreeMap::new();
    for (index, section) in payload["jobs"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .enumerate()
    {
        let Some((name, _)) = section.trim().split_once(':') else {
            continue;
        };
        let name = name.trim();
        let Some(encoded_body) = section
            .lines()
            .find_map(|line| line.trim().strip_prefix("body:").map(str::trim))
        else {
            continue;
        };
        let encoded_body = encoded_body.trim_matches(['\'', '"']);
        if let Some(body) = decode_body(encoded_body, &format!("job {name} in block {index}"))? {
            let key = format!("job:{name}");
            if handlers
                .insert(key, body.clone())
                .is_some_and(|existing| existing != body)
            {
                return Err(format!("Rust job {name} has conflicting source bodies"));
            }
        }
    }
    Ok(handlers)
}

fn event_listener_handlers(payload: &Value) -> Result<BTreeMap<String, String>, String> {
    let mut handlers = BTreeMap::new();
    for (index, section) in payload["events"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .enumerate()
    {
        let Some(encoded_bodies) = section
            .lines()
            .find_map(|line| line.trim().strip_prefix("listener_bodies:").map(str::trim))
        else {
            continue;
        };
        let encoded_bodies = encoded_bodies.trim_matches(['\'', '"']);
        let bodies = STANDARD.decode(encoded_bodies).map_err(|error| {
            format!("Invalid listener-body map for Rust event {index}: {error}")
        })?;
        let bodies: serde_json::Map<String, Value> =
            serde_json::from_slice(&bodies).map_err(|error| {
                format!("Invalid listener-body map for Rust event {index}: {error}")
            })?;
        for (listener, encoded_body) in bodies {
            let Some(encoded_body) = encoded_body.as_str() else {
                return Err(format!(
                    "Rust listener body for {listener} must be a base64 string"
                ));
            };
            if let Some(body) = decode_body(encoded_body, &format!("listener {listener}"))? {
                let key = format!("listener:{listener}");
                if handlers
                    .insert(key, body.clone())
                    .is_some_and(|existing| existing != body)
                {
                    return Err(format!(
                        "Rust listener {listener} has conflicting source bodies"
                    ));
                }
            }
        }
    }
    Ok(handlers)
}

fn decode_body(body: &str, label: &str) -> Result<Option<String>, String> {
    let decoded = STANDARD
        .decode(body)
        .map_err(|error| format!("Invalid base64 source for Rust {label}: {error}"))?;
    let source = String::from_utf8(decoded)
        .map_err(|error| format!("Rust source for {label} is not valid UTF-8: {error}"))?;
    if only_comments_or_whitespace(&source) {
        return Ok(None);
    }
    Ok(Some(source))
}

pub fn has_executable_body(body: &str) -> bool {
    STANDARD
        .decode(body)
        .ok()
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .is_some_and(|source| !only_comments_or_whitespace(&source))
}

pub fn is_comment_only_body(body: &str) -> bool {
    STANDARD
        .decode(body)
        .ok()
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .is_some_and(|source| only_comments_or_whitespace(&source))
}

fn only_comments_or_whitespace(source: &str) -> bool {
    let mut in_block_comment = false;
    for line in source.lines() {
        let mut remaining = line.trim();
        loop {
            if remaining.is_empty() {
                break;
            }
            if in_block_comment {
                if let Some((_, rest)) = remaining.split_once("*/") {
                    remaining = rest.trim();
                    in_block_comment = false;
                    continue;
                }
                break;
            }
            if remaining.starts_with("//") {
                break;
            }
            if let Some(rest) = remaining.strip_prefix("/*") {
                in_block_comment = true;
                remaining = rest.trim();
                continue;
            }
            return false;
        }
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use base64::Engine as _;
    use serde_json::json;

    #[test]
    fn generates_schema_backed_factories_when_enabled() {
        let directory = tempfile::tempdir().unwrap();
        let payload = json!({
            "name": "sample",
            "databases": [{
                "table": "users",
                "columns": {
                    "id": {"type": "integer", "primary": true},
                    "name": {"type": "string"},
                    "email": {"type": "string"},
                    "active": {"type": "boolean"},
                    "created_at": {"type": "timestamp"}
                }
            }],
            "apis": [{
                "model": "User",
                "table": "users",
                "factory": true
            }]
        });

        assert!(write_module(directory.path(), &payload).unwrap());
        let source = fs::read_to_string(directory.path().join("generated/sample.rs")).unwrap();
        assert!(source.contains("pub fn make_factory"));
        assert!(source.contains("pub fn create_many_factory"));
        assert!(source.contains("values.insert(\"email\".to_owned(), json!(format!(\"user{}@example.test\", index + 1)))"));
        assert!(!source.contains("values.insert(\"id\""));
        assert!(!source.contains("values.insert(\"created_at\""));
    }

    #[test]
    fn generates_endpoint_and_custom_route_source_from_rs_bodies() {
        let directory = tempfile::tempdir().unwrap();
        let payload = json!({
            "name": "sample",
            "apis": [{
                "endpoints": {
                    "echo": {
                        "body": STANDARD.encode("response.json(StatusCode::OK, json!({\"from_tatemono\": true}))")
                    }
                }
            }],
            "customRoutes": [{
                "routes": [
                    {
                        "handler": "ping",
                        "body": STANDARD.encode("response.json(StatusCode::OK, json!({\"handler\": \"ping\"}))")
                    },
                    {
                        "handler": "empty",
                        "body": STANDARD.encode("// Tatemono placeholder")
                    }
                ]
            }]
        });

        assert!(write_module(directory.path(), &payload).unwrap());
        let source = fs::read_to_string(directory.path().join("generated/sample.rs")).unwrap();
        assert!(source.contains("\"endpoint:echo\""));
        assert!(source.contains("\"handler:ping\""));
        assert!(source.contains("from_tatemono"));
        assert!(!source.contains("\"handler:empty\""));
    }

    #[test]
    fn generates_custom_middleware_and_policy_sources() {
        let directory = tempfile::tempdir().unwrap();
        let payload = json!({
            "name": "sample",
            "middlewareSnippets": {
                "requireJson": STANDARD.encode(
                    "if request.headers().get(CONTENT_TYPE).is_none() { return response.json(StatusCode::UNSUPPORTED_MEDIA_TYPE, json!({\"message\":\"JSON required\"})); }\nnext().await"
                )
            },
            "policySnippets": {
                "update": STANDARD.encode(
                    "return item.get(\"status\").and_then(Value::as_str) != Some(\"archived\");"
                ),
                "delete": STANDARD.encode(
                    "return item.get(\"status\").and_then(Value::as_str) != Some(\"archived\");"
                )
            }
        });

        assert!(write_module(directory.path(), &payload).unwrap());
        let source = fs::read_to_string(directory.path().join("generated/sample.rs")).unwrap();
        assert!(source.contains("pub async fn middleware"));
        assert!(source.contains("requireJson"));
        assert!(source.contains("pub fn policy"));
        assert!(source.contains("fn policy_update"));
        assert!(source.contains("fn policy_delete"));
    }

    #[test]
    fn includes_tatemono_module_source_before_handlers() {
        let directory = tempfile::tempdir().unwrap();
        let payload = json!({
            "name": "sample",
            "rustPrelude": "mod shared { pub fn answer() -> i32 { 42 } }",
            "apis": [{
                "endpoints": {
                    "echo": {
                        "body": STANDARD.encode("response.json(StatusCode::OK, json!({\"value\": shared::answer()}))")
                    }
                }
            }]
        });

        assert!(write_module(directory.path(), &payload).unwrap());
        let source = fs::read_to_string(directory.path().join("generated/sample.rs")).unwrap();
        assert!(source.contains("mod shared { pub fn answer() -> i32 { 42 } }"));
        assert!(source.find("mod shared").unwrap() < source.find("pub fn dispatch").unwrap());
    }

    #[test]
    fn generates_listener_handlers_from_tatemono_event_sources() {
        let directory = tempfile::tempdir().unwrap();
        let listener_source = r#"
database.insert("event_log", json!({"listener_name": "Listener"}))?;
response.json(StatusCode::OK, json!({"message": "Listener completed"}))
"#;
        let listener_bodies = json!({
            "Listener": STANDARD.encode(listener_source)
        });
        let encoded_listener_bodies =
            STANDARD.encode(serde_json::to_vec(&listener_bodies).unwrap());
        let payload = json!({
            "name": "sample",
            "events": [format!(
                "sample-event:\n  listeners: [Listener]\n  listener_bodies: '{}'",
                encoded_listener_bodies
            )]
        });

        assert!(event_listener_handlers(&payload)
            .unwrap()
            .contains_key("listener:Listener"));
        assert!(write_module(directory.path(), &payload).unwrap());
        let source = fs::read_to_string(directory.path().join("generated/sample.rs")).unwrap();
        assert!(source.contains("\"listener:Listener\""), "{source}");
        assert!(source.contains("database.insert(\"event_log\""));
    }

    #[test]
    fn generates_rust_job_handlers_from_tatemono_job_sources() {
        let directory = tempfile::tempdir().unwrap();
        let job_source = r#"
database.insert("job_results", json!({"status": "completed"}))?;
response.json(StatusCode::OK, json!({"message": "Job completed"}))
"#;
        let payload = json!({
            "name": "sample",
            "jobs": [format!(
                "sample-job:\n  queue: default\n  body: '{}'",
                STANDARD.encode(job_source)
            )]
        });

        assert!(job_handlers(&payload).unwrap().contains_key("job:sample-job"));
        assert!(write_module(directory.path(), &payload).unwrap());
        let source = fs::read_to_string(directory.path().join("generated/sample.rs")).unwrap();
        assert!(source.contains("\"job:sample-job\""), "{source}");
        assert!(source.contains("database.insert(\"job_results\""));
    }

    #[test]
    fn generates_rust_console_handlers_from_tatemono_console_sources() {
        let directory = tempfile::tempdir().unwrap();
        let console_source = r#"
let record = database.insert("command_runs", json!({"command_name": "sample"}))?;
response.json(StatusCode::CREATED, json!({"data": record}))
"#;
        let payload = json!({
            "name": "sample",
            "consoles": [format!(
                "sample-command:\n  signature: sample:command\n  body: '{}'",
                STANDARD.encode(console_source)
            )]
        });

        assert!(console_handlers(&payload)
            .unwrap()
            .contains_key("console:sample-command"));
        assert!(write_module(directory.path(), &payload).unwrap());
        let source = fs::read_to_string(directory.path().join("generated/sample.rs")).unwrap();
        assert!(source.contains("\"console:sample-command\""), "{source}");
        assert!(source.contains("database.insert(\"command_runs\""));
    }

    #[test]
    fn rejects_invalid_encoded_rust_bodies() {
        let directory = tempfile::tempdir().unwrap();
        let payload = json!({
            "name": "sample",
            "apis": [{"endpoints": {"echo": {"body": "not-base64!"}}}]
        });

        let error = write_module(directory.path(), &payload).unwrap_err();
        assert!(error.contains("Invalid base64 source for Rust endpoint echo"));
    }
}
