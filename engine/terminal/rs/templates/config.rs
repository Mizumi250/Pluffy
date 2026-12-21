// Generated support code: reads the settings of your program from its config file and environment.
// It depends on the standard library only (and serde_yaml or toml for those formats).
#![allow(dead_code)]

use std::path::PathBuf;

use crate::runtime::*;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum ConfigFormat {
    Json,
    Yaml,
    Toml,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum ConfigLocation {
    Xdg,
    Home,
    Cwd,
}

#[derive(Clone, Debug)]
pub struct ConfigDef {
    pub file: &'static str,
    pub format: ConfigFormat,
    pub location: ConfigLocation,
    pub env_prefix: Option<&'static str>,
    pub defaults: Json,
    /// The type of a setting (int, float, bool, tags, ...), used to read it from an environment variable.
    pub schema: Vec<(&'static str, &'static str)>,
    pub flags_override: bool,
}

fn home() -> PathBuf {
    std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from).unwrap_or_else(|| PathBuf::from("."))
}

/// Where the config file lives. <BINARY>_CONFIG_DIR overrides it.
pub fn config_dir(binary: &str, location: ConfigLocation) -> PathBuf {
    let name: String = binary.to_uppercase().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '_' }).collect();
    if let Some(dir) = std::env::var_os(format!("{}_CONFIG_DIR", name)).filter(|d| !d.is_empty()) {
        let dir = PathBuf::from(dir);
        return if dir.is_absolute() { dir } else { std::env::current_dir().unwrap_or_default().join(dir) };
    }
    match location {
        ConfigLocation::Cwd => std::env::current_dir().unwrap_or_default(),
        ConfigLocation::Home => home(),
        ConfigLocation::Xdg if cfg!(windows) => std::env::var_os("APPDATA").map(PathBuf::from).unwrap_or_else(|| home().join("AppData").join("Roaming")).join(binary),
        ConfigLocation::Xdg => std::env::var_os("XDG_CONFIG_HOME").map(PathBuf::from).unwrap_or_else(|| home().join(".config")).join(binary),
    }
}

//#yaml
fn from_yaml(value: serde_yaml::Value) -> Json {
    use serde_yaml::Value as Y;
    match value {
        Y::Null => Json::Null,
        Y::Bool(b) => Json::Bool(b),
        Y::Number(n) => match n.as_i64() {
            Some(i) => Json::Int(i),
            None => Json::Float(n.as_f64().unwrap_or(0.0)),
        },
        Y::String(s) => Json::Str(s),
        Y::Sequence(items) => Json::Array(items.into_iter().map(from_yaml).collect()),
        Y::Mapping(map) => Json::Object(
            map.into_iter()
                .map(|(key, value)| {
                    let name = match key {
                        Y::String(s) => s,
                        Y::Bool(b) => b.to_string(),
                        Y::Number(n) => n.to_string(),
                        _ => String::new(),
                    };
                    (name, from_yaml(value))
                })
                .collect(),
        ),
        Y::Tagged(tagged) => from_yaml(tagged.value),
    }
}
//#end

//#toml
fn from_toml(value: toml::Value) -> Json {
    use toml::Value as T;
    match value {
        T::String(s) => Json::Str(s),
        T::Integer(i) => Json::Int(i),
        T::Float(f) => Json::Float(f),
        T::Boolean(b) => Json::Bool(b),
        T::Datetime(d) => Json::Str(d.to_string()),
        T::Array(items) => Json::Array(items.into_iter().map(from_toml).collect()),
        T::Table(table) => Json::Object(table.into_iter().map(|(k, v)| (k, from_toml(v))).collect()),
    }
}
//#end

fn read_text(format: ConfigFormat, text: &str) -> std::result::Result<Json, String> {
    match format {
        //#yaml
        ConfigFormat::Yaml => serde_yaml::from_str::<serde_yaml::Value>(text).map(from_yaml).map_err(|e| e.to_string()),
        //#end
        //#toml
        ConfigFormat::Toml => toml::from_str::<toml::Value>(text).map(from_toml).map_err(|e| e.to_string()),
        //#end
        _ => Json::parse(text),
    }
}

fn parse_file(def: &ConfigDef, text: &str) -> std::result::Result<Json, String> {
    if text.trim().is_empty() {
        return Ok(Json::Object(Vec::new()));
    }
    match read_text(def.format, text)? {
        settings @ Json::Object(_) => Ok(settings),
        _ => Err("expected a set of settings".to_string()),
    }
}

/// A setting from an environment variable, as the type the schema gives it. Text that does not fit stays text.
fn coerce(kind: Option<&str>, raw: &str) -> Json {
    let t = raw.trim();
    match kind {
        Some("int") => {
            let digits = t.strip_prefix(|c| c == '+' || c == '-').unwrap_or(t);
            match t.parse::<i64>() {
                Ok(n) if !digits.is_empty() && digits.chars().all(|c| c.is_ascii_digit()) => Json::Int(n),
                _ => Json::from(raw),
            }
        }
        Some("float") => match t.parse::<f64>() {
            Ok(n) if !t.is_empty() && n.is_finite() => Json::Float(n),
            _ => Json::from(raw),
        },
        Some("bool") => match t.to_lowercase().as_str() {
            "true" | "yes" | "1" | "on" => Json::Bool(true),
            "false" | "no" | "0" | "off" => Json::Bool(false),
            _ => Json::from(raw),
        },
        Some("tags") => Json::Array(raw.split(',').map(str::trim).filter(|s| !s.is_empty()).map(Json::from).collect()),
        _ => Json::from(raw),
    }
}

/// Settings, lowest priority first: the defaults, the config file, environment variables (the prefix plus the
/// setting name in capitals), then flags with the same name when flags_override is on.
/// The file text, the environment and the flags are passed in, so this can be tested without touching any of them.
pub fn resolve(
    def: &ConfigDef,
    file_text: Option<&str>,
    env: &dyn Fn(&str) -> Option<String>,
    flag: &dyn Fn(&str) -> Option<Json>,
) -> std::result::Result<Json, String> {
    let mut config = def.defaults.clone();
    if let Some(text) = file_text {
        for (key, value) in parse_file(def, text)?.entries() {
            config.set(key.clone(), value.clone());
        }
    }
    if let Some(prefix) = def.env_prefix {
        let mut keys: Vec<String> = def.schema.iter().map(|(k, _)| k.to_string()).collect();
        for (k, _) in def.defaults.entries().iter().chain(config.entries()) {
            if !keys.contains(k) {
                keys.push(k.clone());
            }
        }
        for key in keys {
            let name: String = key.to_uppercase().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '_' }).collect();
            if let Some(raw) = env(&format!("{}{}", prefix, name)) {
                let kind = def.schema.iter().find(|(k, _)| *k == key).map(|(_, t)| *t);
                config.set(key, coerce(kind, &raw));
            }
        }
    }
    if def.flags_override {
        let keys: Vec<String> = config.entries().iter().map(|(k, _)| k.clone()).collect();
        for key in keys {
            let kebab = key.replace(|c| c == '_' || c == '.', "-");
            if let Some(value) = flag(&key).or_else(|| flag(&kebab)) {
                config.set(key, value);
            }
        }
    }
    Ok(config)
}

/// Reads the config file and applies the environment and the command's flags.
pub fn load_config(binary: &str, def: &ConfigDef, ctx: &Ctx) -> Result<Json> {
    let file = config_dir(binary, def.location).join(def.file);
    let text = if file.exists() { Some(std::fs::read_to_string(&file).map_err(|e| format!("cannot read {}: {}", file.display(), e))?) } else { None };
    let flags = |name: &str| match ctx.flag(name) {
        Value::None | Value::Bool(false) => None,
        Value::List(items) if items.is_empty() => None,
        other => Some(Json::from(other)),
    };
    resolve(def, text.as_deref(), &|name| std::env::var(name).ok(), &flags).map_err(|e| format!("cannot read {}: {}", file.display(), e).into())
}

/// `ctx.config()` reads the settings the first time it is used.
pub trait CtxConfig {
    fn config(&mut self) -> Result<&Json>;
}

impl CtxConfig for Ctx {
    fn config(&mut self) -> Result<&Json> {
        if !self.extras.contains_key("config") {
            let loaded = load_config(crate::cli::BINARY, &crate::config_def::def(), self)?;
            self.extras.insert("config".to_string(), Box::new(loaded));
        }
        match self.extras.get("config").and_then(|c| c.downcast_ref::<Json>()) {
            Some(config) => Ok(config),
            None => Err("settings are unavailable".into()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn def(format: ConfigFormat) -> ConfigDef {
        ConfigDef {
            file: "c",
            format,
            location: ConfigLocation::Cwd,
            env_prefix: Some("APP_"),
            defaults: Json::object(vec![("limit", Json::Int(5)), ("greeting", "hello".into())]),
            schema: vec![("limit", "int"), ("loud", "bool"), ("tags", "tags")],
            flags_override: true,
        }
    }

    fn nothing(_: &str) -> Option<String> {
        None
    }
    fn no_flags(_: &str) -> Option<Json> {
        None
    }

    #[test]
    fn defaults_then_file_then_environment_then_flags() {
        let d = def(ConfigFormat::Json);
        assert_eq!(resolve(&d, None, &nothing, &no_flags).unwrap().compact(), "{\"limit\":5,\"greeting\":\"hello\"}");
        let from_file = resolve(&d, Some("{\"limit\": 9, \"extra\": true}"), &nothing, &no_flags).unwrap();
        assert_eq!(from_file.compact(), "{\"limit\":9,\"greeting\":\"hello\",\"extra\":true}");
        let env = |name: &str| match name {
            "APP_LIMIT" => Some("12".to_string()),
            "APP_LOUD" => Some("yes".to_string()),
            "APP_TAGS" => Some("a, b".to_string()),
            "APP_GREETING" => Some("hi".to_string()),
            _ => None,
        };
        let from_env = resolve(&d, Some("{\"limit\": 9}"), &env, &no_flags).unwrap();
        assert_eq!(from_env.get("limit"), Some(&Json::Int(12)));
        assert_eq!(from_env.get("greeting"), Some(&Json::from("hi")));
        assert_eq!(from_env.get("loud"), Some(&Json::Bool(true)), "a setting the schema names can come from the environment alone");
        assert_eq!(from_env.get("tags").unwrap().compact(), "[\"a\",\"b\"]");
        let stray = |name: &str| if name == "APP_UNKNOWN" { Some("1".to_string()) } else { None };
        assert!(resolve(&d, None, &stray, &no_flags).unwrap().get("unknown").is_none(), "a variable for a setting nothing declares is ignored");
        let flags = |name: &str| if name == "limit" { Some(Json::Int(1)) } else { None };
        assert_eq!(resolve(&d, None, &env, &flags).unwrap().get("limit"), Some(&Json::Int(1)));
    }

    #[test]
    fn environment_text_that_does_not_fit_the_type_stays_text() {
        assert_eq!(coerce(Some("int"), "x"), Json::from("x"));
        assert_eq!(coerce(Some("int"), " 7 "), Json::Int(7));
        assert_eq!(coerce(Some("bool"), "off"), Json::Bool(false));
        assert_eq!(coerce(Some("float"), "1.5"), Json::Float(1.5));
        assert_eq!(coerce(None, "1"), Json::from("1"));
    }

    #[test]
    fn a_broken_or_wrong_file_is_an_error() {
        let d = def(ConfigFormat::Json);
        assert!(resolve(&d, Some("{ nope"), &nothing, &no_flags).is_err());
        assert_eq!(resolve(&d, Some("[1, 2]"), &nothing, &no_flags), Err("expected a set of settings".to_string()));
        assert!(resolve(&d, Some("  \n"), &nothing, &no_flags).is_ok(), "an empty file is no settings");
    }

    //#yaml
    #[test]
    fn yaml_files() {
        let d = def(ConfigFormat::Yaml);
        let config = resolve(&d, Some("limit: 7\nnested:\n  on: true\nlist: [1, two]\n"), &nothing, &no_flags).unwrap();
        assert_eq!(config.get("limit"), Some(&Json::Int(7)));
        assert_eq!(config.get("nested").unwrap().get("on"), Some(&Json::Bool(true)));
        assert_eq!(config.get("list").unwrap().compact(), "[1,\"two\"]");
        assert!(resolve(&d, Some("limit: [unclosed"), &nothing, &no_flags).is_err());
    }
    //#end

    //#toml
    #[test]
    fn toml_files_keep_their_order() {
        let d = def(ConfigFormat::Toml);
        let config = resolve(&d, Some("zebra = 1\nlimit = 3\n[table]\nname = \"x\"\n"), &nothing, &no_flags).unwrap();
        let keys: Vec<&str> = config.entries().iter().map(|(k, _)| k.as_str()).collect();
        assert_eq!(keys, vec!["limit", "greeting", "zebra", "table"]);
        assert_eq!(config.get("table").unwrap().get("name"), Some(&Json::from("x")));
        assert!(resolve(&d, Some("limit = "), &nothing, &no_flags).is_err());
    }
    //#end
}
