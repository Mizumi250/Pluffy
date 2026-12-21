// Generated support code: storage, search, sort and validation for the data blocks of your program.
// It depends on the standard library only (and regex when a field has a validate.regex rule).
#![allow(dead_code)]

use std::cmp::Ordering;
use std::path::PathBuf;

use crate::runtime::*;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum FieldType {
    String,
    Text,
    Int,
    Float,
    Bool,
    Date,
    Choice,
    Tags,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Storage {
    Json,
    Jsonl,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Location {
    Xdg,
    Home,
    Cwd,
}

#[derive(Clone, Debug)]
pub struct Field {
    pub name: &'static str,
    pub ty: FieldType,
    pub required: bool,
    /// `Json::Null` when the field has no default.
    pub default: Json,
    pub choices: &'static [&'static str],
    pub searchable: bool,
    pub sortable: bool,
    pub label: Option<&'static str>,
    pub regex: Option<&'static str>,
    pub min: Option<f64>,
    pub max: Option<f64>,
    pub length: Option<usize>,
}

#[derive(Clone, Debug)]
pub struct DataDef {
    pub name: &'static str,
    pub storage: Storage,
    pub file: &'static str,
    pub location: Location,
    pub fields: Vec<Field>,
    /// "auto" numbers the records itself; a field name makes that field the key.
    pub id: &'static str,
    /// A field name, or -field for descending.
    pub sort: Option<&'static str>,
    pub soft_delete: bool,
    pub seed: Vec<Json>,
}

/// A record is a `Json::Object`.
pub type Record = Json;

fn env_name(binary: &str, suffix: &str) -> String {
    let prefix: String = binary.to_uppercase().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '_' }).collect();
    format!("{}_{}", prefix, suffix)
}

fn home() -> PathBuf {
    std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from).unwrap_or_else(|| PathBuf::from("."))
}

fn absolute(path: PathBuf) -> PathBuf {
    if path.is_absolute() { path } else { std::env::current_dir().unwrap_or_default().join(path) }
}

/// Where the data files live. <BINARY>_DATA_DIR overrides it, which is also how tests stay out of your home folder.
pub fn data_dir(binary: &str, location: Location) -> PathBuf {
    if let Some(dir) = std::env::var_os(env_name(binary, "DATA_DIR")).filter(|d| !d.is_empty()) {
        return absolute(PathBuf::from(dir));
    }
    match location {
        Location::Cwd => std::env::current_dir().unwrap_or_default(),
        Location::Home => home(),
        Location::Xdg if cfg!(windows) => std::env::var_os("APPDATA").map(PathBuf::from).unwrap_or_else(|| home().join("AppData").join("Roaming")).join(binary),
        Location::Xdg => std::env::var_os("XDG_DATA_HOME").map(PathBuf::from).unwrap_or_else(|| home().join(".local").join("share")).join(binary),
    }
}

// ── values ───────────────────────────────────────────────

fn empty(value: &Json) -> bool {
    match value {
        Json::Null => true,
        Json::Str(s) => s.is_empty(),
        Json::Array(items) => items.is_empty(),
        _ => false,
    }
}

fn days_in_month(year: i64, month: i64) -> i64 {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        _ => if (year % 4 == 0 && year % 100 != 0) || year % 400 == 0 { 29 } else { 28 },
    }
}

/// True for a real calendar date written like 2026-01-31.
fn is_date(text: &str) -> bool {
    let b = text.as_bytes();
    if b.len() != 10 || b[4] != b'-' || b[7] != b'-' {
        return false;
    }
    let digits = |range: std::ops::Range<usize>| b[range.clone()].iter().all(|c| c.is_ascii_digit()).then(|| text[range].parse::<i64>().unwrap_or(0));
    match (digits(0..4), digits(5..7), digits(8..10)) {
        (Some(y), Some(m), Some(d)) => (1..=12).contains(&m) && d >= 1 && d <= days_in_month(y, m),
        _ => false,
    }
}

pub fn label(field: &Field) -> &str {
    field.label.unwrap_or(field.name)
}

/// Turns what a person typed into the value the field stores: `Ok(None)` for nothing typed, or the reason it is wrong.
pub fn parse_input(field: &Field, text: &str) -> std::result::Result<Option<Json>, String> {
    let t = text.trim();
    let name = label(field);
    match field.ty {
        FieldType::Int => {
            if t.is_empty() {
                return Ok(None);
            }
            let digits = t.strip_prefix(|c| c == '+' || c == '-').unwrap_or(t);
            if !digits.is_empty() && digits.chars().all(|c| c.is_ascii_digit()) {
                if let Ok(n) = t.parse::<i64>() {
                    return Ok(Some(Json::Int(n)));
                }
            }
            Err(format!("{} must be a whole number", name))
        }
        FieldType::Float => {
            if t.is_empty() {
                return Ok(None);
            }
            match t.parse::<f64>() {
                Ok(n) if n.is_finite() => Ok(Some(Json::Float(n))),
                _ => Err(format!("{} must be a number", name)),
            }
        }
        FieldType::Bool => match t.to_lowercase().as_str() {
            "true" | "yes" | "y" | "1" => Ok(Some(Json::Bool(true))),
            "false" | "no" | "n" | "0" => Ok(Some(Json::Bool(false))),
            _ => Err(format!("{} must be yes or no", name)),
        },
        FieldType::Tags => Ok(Some(Json::Array(t.split(',').map(str::trim).filter(|s| !s.is_empty()).map(Json::from).collect()))),
        _ => Ok(if t.is_empty() { None } else { Some(Json::Str(text.to_string())) }),
    }
}

fn show_as(ty: FieldType, value: &Json) -> String {
    match (ty, value) {
        (_, Json::Null) => String::new(),
        (FieldType::Bool, v) => if v.bool() { "yes" } else { "no" }.to_string(),
        (_, v) => v.str(),
    }
}

/// How a value is shown in a table or a form.
pub fn show(field: &Field, value: &Json) -> String {
    show_as(field.ty, value)
}

/// A new record: every field that has a default, plus false for a bool and an empty list for tags.
pub fn blank(def: &DataDef) -> Record {
    let mut record = Json::Object(Vec::new());
    for f in &def.fields {
        if !f.default.is_null() {
            record.set(f.name, f.default.clone());
        } else if f.ty == FieldType::Bool {
            record.set(f.name, false);
        } else if f.ty == FieldType::Tags {
            record.set(f.name, Json::Array(Vec::new()));
        }
    }
    record
}

fn merge(base: &Json, over: &Json) -> Json {
    let mut out = base.clone();
    for (k, v) in over.entries() {
        out.set(k.clone(), v.clone());
    }
    out
}

/// Returns a list of problems, empty when the record is acceptable.
pub fn validate(def: &DataDef, record: &Record) -> Vec<String> {
    let mut problems = Vec::new();
    for f in &def.fields {
        let value = record.get(f.name).unwrap_or(&Json::Null);
        if empty(value) {
            if f.required {
                problems.push(format!("{} is required", label(f)));
            }
            continue;
        }
        let name = label(f);
        let is_number = matches!(value, Json::Int(_) | Json::Float(_));
        match f.ty {
            FieldType::Int => {
                let whole = match value {
                    Json::Int(_) => true,
                    Json::Float(x) => x.is_finite() && x.fract() == 0.0,
                    _ => false,
                };
                if !whole {
                    problems.push(format!("{} must be a whole number", name));
                }
            }
            FieldType::Float => {
                if !(is_number && value.f64().is_finite()) {
                    problems.push(format!("{} must be a number", name));
                }
            }
            FieldType::Bool => {
                if !matches!(value, Json::Bool(_)) {
                    problems.push(format!("{} must be yes or no", name));
                }
            }
            FieldType::Date => {
                if !value.as_str().map(is_date).unwrap_or(false) {
                    problems.push(format!("{} must be a date like 2026-01-31", name));
                }
            }
            FieldType::Tags => {
                if !matches!(value, Json::Array(items) if items.iter().all(|i| matches!(i, Json::Str(_)))) {
                    problems.push(format!("{} must be a list of words", name));
                }
            }
            FieldType::Choice => {
                if !f.choices.contains(&value.str().as_str()) {
                    problems.push(format!("{} must be one of: {}", name, f.choices.join(", ")));
                }
            }
            _ => {}
        }
        let size = match value {
            Json::Str(s) => Some(s.chars().count()),
            Json::Array(items) => Some(items.len()),
            _ => None,
        };
        //#regex
        if let (Some(pattern), Json::Str(text)) = (f.regex, value) {
            if !regex::Regex::new(pattern).map(|r| r.is_match(text)).unwrap_or(false) {
                problems.push(format!("{} does not match {}", name, pattern));
            }
        }
        //#end
        if is_number {
            let n = value.f64();
            if let Some(min) = f.min {
                if n < min {
                    problems.push(format!("{} must be at least {}", name, min));
                }
            }
            if let Some(max) = f.max {
                if n > max {
                    problems.push(format!("{} must be at most {}", name, max));
                }
            }
        } else if let Some(size) = size {
            if let Some(min) = f.min {
                if (size as f64) < min {
                    problems.push(format!("{} must have at least {} characters", name, min));
                }
            }
            if let Some(max) = f.max {
                if (size as f64) > max {
                    problems.push(format!("{} must have at most {} characters", name, max));
                }
            }
        }
        if let (Some(size), Some(length)) = (size, f.length) {
            if size != length {
                problems.push(format!("{} must have length {}", name, length));
            }
        }
    }
    problems
}

// ── search and sort ──────────────────────────────────────

/// Case-insensitive match over the searchable fields (every field that is not a yes/no when none is marked).
pub fn search(def: &DataDef, records: &[Record], text: &str) -> Vec<Record> {
    let needle = text.trim().to_lowercase();
    if needle.is_empty() {
        return records.to_vec();
    }
    let marked: Vec<&Field> = def.fields.iter().filter(|f| f.searchable).collect();
    let fields: Vec<&Field> = if marked.is_empty() { def.fields.iter().filter(|f| f.ty != FieldType::Bool).collect() } else { marked };
    records
        .iter()
        .filter(|r| fields.iter().any(|f| show(f, r.get(f.name).unwrap_or(&Json::Null)).to_lowercase().contains(&needle)))
        .cloned()
        .collect()
}

/// Text in the order a person expects: case does not matter and numbers count by value ("item 2" before "item 10").
fn natural_cmp(a: &str, b: &str) -> Ordering {
    fn chunks(s: &str) -> Vec<(bool, String)> {
        let mut out: Vec<(bool, String)> = Vec::new();
        for c in s.chars() {
            let digit = c.is_ascii_digit();
            match out.last_mut() {
                Some((d, text)) if *d == digit => text.extend(c.to_lowercase()),
                _ => out.push((digit, c.to_lowercase().collect())),
            }
        }
        out
    }
    let (x, y) = (chunks(a), chunks(b));
    for (p, q) in x.iter().zip(y.iter()) {
        let order = if p.0 && q.0 {
            let (m, n) = (p.1.trim_start_matches('0'), q.1.trim_start_matches('0'));
            m.len().cmp(&n.len()).then_with(|| m.cmp(n))
        } else {
            p.1.cmp(&q.1)
        };
        if order != Ordering::Equal {
            return order;
        }
    }
    x.len().cmp(&y.len())
}

/// The records in order of a field (a leading - means descending). With none given, by the key. Empty values go last.
pub fn sort_by(def: &DataDef, records: Vec<Record>, spec: Option<&str>) -> Vec<Record> {
    let key = spec.unwrap_or(if def.id == "auto" { "id" } else { def.id });
    let desc = key.starts_with('-');
    let name = key.trim_start_matches('-');
    let ty = def.fields.iter().find(|f| f.name == name).map(|f| f.ty).unwrap_or(FieldType::String);
    let compare = |a: &Record, b: &Record| -> Ordering {
        let (x, y) = (a.get(name).unwrap_or(&Json::Null), b.get(name).unwrap_or(&Json::Null));
        match (empty(x), empty(y)) {
            (true, true) => return Ordering::Equal,
            (true, false) => return Ordering::Greater,
            (false, true) => return Ordering::Less,
            _ => {}
        }
        match (x, y) {
            (Json::Int(_) | Json::Float(_), Json::Int(_) | Json::Float(_)) => x.f64().partial_cmp(&y.f64()).unwrap_or(Ordering::Equal),
            (Json::Bool(p), Json::Bool(q)) => p.cmp(q),
            _ => natural_cmp(&show_as(ty, x), &show_as(ty, y)),
        }
    };
    let mut sorted = records;
    sorted.sort_by(|a, b| if desc { compare(a, b).reverse() } else { compare(a, b) });
    sorted
}

// ── the store ────────────────────────────────────────────

pub struct Store {
    pub def: DataDef,
    pub dir: PathBuf,
    records: Vec<Record>,
}

impl Store {
    /// Opens the data file. A missing file is created from the seed records (when there are any).
    pub fn open(def: DataDef, dir: PathBuf) -> Result<Store> {
        let mut store = Store { def, dir, records: Vec::new() };
        store.load()?;
        Ok(store)
    }

    pub fn path(&self) -> PathBuf {
        self.dir.join(self.def.file)
    }

    fn key(&self) -> &str {
        if self.def.id == "auto" { "id" } else { self.def.id }
    }

    /// Reads the file again.
    pub fn load(&mut self) -> Result<()> {
        let path = self.path();
        if !path.exists() {
            self.records = Vec::new();
            for seed in self.def.seed.clone() {
                let record = self.with_key(merge(&blank(&self.def), &seed));
                self.records.push(record);
            }
            if !self.def.seed.is_empty() {
                self.save()?;
            }
            return Ok(());
        }
        let text = std::fs::read_to_string(&path).map_err(|e| format!("cannot read {}: {}", path.display(), e))?;
        let fail = |why: String| -> Box<dyn std::error::Error> { format!("cannot read {}: {}", path.display(), why).into() };
        self.records = match self.def.storage {
            Storage::Jsonl => {
                let mut records = Vec::new();
                for line in text.lines().filter(|l| !l.trim().is_empty()) {
                    records.push(Json::parse(line).map_err(&fail)?);
                }
                records
            }
            Storage::Json if text.trim().is_empty() => Vec::new(),
            Storage::Json => match Json::parse(&text).map_err(&fail)? {
                Json::Array(items) => items,
                _ => return Err(fail("expected a list of records".to_string())),
            },
        };
        Ok(())
    }

    /// Writes the whole file, through a temporary file so an interruption cannot leave half a file.
    pub fn save(&self) -> Result<()> {
        std::fs::create_dir_all(&self.dir)?;
        let body = match self.def.storage {
            Storage::Jsonl => {
                let lines: Vec<String> = self.records.iter().map(Json::compact).collect();
                if lines.is_empty() { String::new() } else { lines.join("\n") + "\n" }
            }
            Storage::Json => Json::Array(self.records.clone()).pretty() + "\n",
        };
        let path = self.path();
        let temp = path.with_extension(format!("{}.{}.tmp", path.extension().and_then(|e| e.to_str()).unwrap_or("data"), std::process::id()));
        std::fs::write(&temp, body)?;
        std::fs::rename(&temp, &path)?;
        Ok(())
    }

    /// Gives a record its id when ids are automatic, and puts its fields in the order they were declared.
    fn with_key(&self, record: Record) -> Record {
        let id = if self.def.id == "auto" {
            Some(match record.get("id") {
                Some(v) if !v.is_null() => v.clone(),
                _ => Json::Int(self.records.iter().filter_map(|r| if let Some(Json::Int(i)) = r.get("id") { Some(*i) } else { None }).max().unwrap_or(0).max(0) + 1),
            })
        } else {
            None
        };
        let mut ordered = Json::Object(Vec::new());
        if let Some(id) = id {
            ordered.set("id", id);
        }
        for f in &self.def.fields {
            if let Some(v) = record.get(f.name) {
                ordered.set(f.name, v.clone());
            }
        }
        for (k, v) in record.entries() {
            if ordered.get(k).is_none() {
                ordered.set(k.clone(), v.clone());
            }
        }
        ordered
    }

    fn deleted(&self, record: &Record) -> bool {
        self.def.soft_delete && record.get("deleted").map(|v| v.bool()).unwrap_or(false)
    }

    /// Every record that is not deleted, in file order.
    pub fn all(&self) -> Vec<Record> {
        self.records.iter().filter(|r| !self.deleted(r)).cloned().collect()
    }

    pub fn get<I: Into<Json>>(&self, id: I) -> Option<Record> {
        let id = id.into();
        self.records.iter().find(|r| !self.deleted(r) && r.get(self.key()) == Some(&id)).cloned()
    }

    fn position(&self, id: &Json) -> Option<usize> {
        self.records.iter().position(|r| r.get(self.key()) == Some(id) && !self.deleted(r))
    }

    /// Adds a record. Returns it, or the problems that stopped it.
    pub fn add(&mut self, given: Record) -> std::result::Result<Record, Vec<String>> {
        let input = merge(&blank(&self.def), &given);
        let mut problems = validate(&self.def, &input);
        if self.def.id != "auto" {
            let key = input.get(self.def.id).unwrap_or(&Json::Null);
            if !empty(key) && self.get(key.clone()).is_some() {
                problems.push(format!("{} \"{}\" is already used", self.def.id, key.str()));
            }
        }
        if !problems.is_empty() {
            return Err(problems);
        }
        let record = self.with_key(input);
        self.records.push(record.clone());
        self.save().map_err(|e| vec![format!("cannot write {}: {}", self.path().display(), e)])?;
        Ok(record)
    }

    /// Changes a record. What is checked is the record as it will be, not just the fields that changed.
    pub fn update<I: Into<Json>>(&mut self, id: I, input: Record) -> std::result::Result<Record, Vec<String>> {
        let id = id.into();
        let index = self.position(&id).ok_or_else(|| vec!["that record no longer exists".to_string()])?;
        let mut merged = self.with_key(merge(&self.records[index], &input));
        let mut problems = validate(&self.def, &merged);
        if self.def.id != "auto" {
            let key = merged.get(self.def.id).unwrap_or(&Json::Null);
            if *key != id && self.get(key.clone()).is_some() {
                problems.push(format!("{} \"{}\" is already used", self.def.id, key.str()));
            }
        } else if let Some(original) = self.records[index].get("id") {
            merged.set("id", original.clone());
        }
        if !problems.is_empty() {
            return Err(problems);
        }
        self.records[index] = merged.clone();
        self.save().map_err(|e| vec![format!("cannot write {}: {}", self.path().display(), e)])?;
        Ok(merged)
    }

    /// Deletes a record (marks it deleted when the data block has soft_delete). False when there is no such record.
    pub fn remove<I: Into<Json>>(&mut self, id: I) -> bool {
        let id = id.into();
        let index = match self.position(&id) {
            Some(i) => i,
            None => return false,
        };
        if self.def.soft_delete {
            self.records[index].set("deleted", true);
        } else {
            self.records.remove(index);
        }
        self.save().is_ok()
    }

    /// Records matching the text, in the given order; with none given, the data block's own sort.
    pub fn find(&self, text: &str, sort: Option<&str>) -> Vec<Record> {
        sort_by(&self.def, search(&self.def, &self.all(), text), sort.or(self.def.sort))
    }
}

/// `ctx.data("name")` opens a data block the first time it is used.
pub trait CtxData {
    fn data(&mut self, name: &str) -> Result<&mut Store>;
}

impl CtxData for Ctx {
    fn data(&mut self, name: &str) -> Result<&mut Store> {
        let key = format!("data:{}", name);
        if !self.extras.contains_key(&key) {
            let def = crate::data_defs::def(name).ok_or_else(|| format!("no data block named \"{}\"", name))?;
            let dir = data_dir(crate::cli::BINARY, def.location);
            self.extras.insert(key.clone(), Box::new(Store::open(def, dir)?));
        }
        match self.extras.get_mut(&key).and_then(|store| store.downcast_mut::<Store>()) {
            Some(store) => Ok(store),
            None => Err("data store is unavailable".into()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn field(name: &'static str, ty: FieldType) -> Field {
        Field { name, ty, required: false, default: Json::Null, choices: &[], searchable: false, sortable: false, label: None, regex: None, min: None, max: None, length: None }
    }

    fn def(storage: Storage) -> DataDef {
        let mut title = field("title", FieldType::String);
        title.required = true;
        title.searchable = true;
        let mut done = field("done", FieldType::Bool);
        done.default = Json::Bool(false);
        let mut n = field("n", FieldType::Int);
        n.min = Some(0.0);
        n.max = Some(10.0);
        DataDef { name: "t", storage, file: "t.data", location: Location::Cwd, fields: vec![title, done, n], id: "auto", sort: None, soft_delete: false, seed: vec![] }
    }

    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("data-test-{}-{}", std::process::id(), name));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    fn rec(title: &str) -> Json {
        Json::object(vec![("title", Json::from(title))])
    }

    #[test]
    fn typed_input() {
        let int = field("n", FieldType::Int);
        assert_eq!(parse_input(&int, " 12 "), Ok(Some(Json::Int(12))));
        assert_eq!(parse_input(&int, ""), Ok(None));
        assert_eq!(parse_input(&int, "1.5"), Err("n must be a whole number".to_string()));
        let flag = field("f", FieldType::Bool);
        assert_eq!(parse_input(&flag, "Yes"), Ok(Some(Json::Bool(true))));
        assert_eq!(parse_input(&flag, "maybe"), Err("f must be yes or no".to_string()));
        let tags = field("t", FieldType::Tags);
        assert_eq!(parse_input(&tags, "a, b,,c"), Ok(Some(Json::Array(vec!["a".into(), "b".into(), "c".into()]))));
    }

    #[test]
    fn validation_reports_every_problem() {
        let d = def(Storage::Json);
        assert_eq!(validate(&d, &Json::object(vec![("n", Json::Int(3))])), vec!["title is required".to_string()]);
        let bad = Json::object(vec![("title", "x".into()), ("n", Json::Int(11))]);
        assert_eq!(validate(&d, &bad), vec!["n must be at most 10".to_string()]);
        let text = Json::object(vec![("title", "x".into()), ("n", "3".into())]);
        assert_eq!(validate(&d, &text), vec!["n must be a whole number".to_string()]);
    }

    #[test]
    fn dates_are_real_dates() {
        assert!(is_date("2026-02-28"));
        assert!(is_date("2028-02-29"));
        assert!(!is_date("2026-02-29"));
        assert!(!is_date("2026-13-01"));
        assert!(!is_date("2026-1-01"));
    }

    #[test]
    fn natural_order_ignores_case_and_counts_numbers() {
        assert_eq!(natural_cmp("item 2", "item 10"), Ordering::Less);
        assert_eq!(natural_cmp("Banana", "apple"), Ordering::Greater);
        assert_eq!(natural_cmp("a", "A"), Ordering::Equal);
    }

    #[test]
    fn search_and_sort() {
        let d = def(Storage::Json);
        let rows: Vec<Json> = ["buy milk", "Walk dog", "buy bread"].iter().map(|t| rec(t)).collect();
        assert_eq!(search(&d, &rows, "BUY").len(), 2);
        let sorted = sort_by(&d, rows.clone(), Some("title"));
        assert_eq!(sorted[0].get("title").unwrap().str(), "buy bread");
        let desc = sort_by(&d, rows, Some("-title"));
        assert_eq!(desc[0].get("title").unwrap().str(), "Walk dog");
    }

    #[test]
    fn a_store_numbers_records_keeps_field_order_and_survives_a_reload() {
        for storage in [Storage::Json, Storage::Jsonl] {
            let dir = scratch(&format!("{:?}", storage));
            let mut store = Store::open(def(storage), dir.clone()).unwrap();
            let first = store.add(rec("one")).unwrap();
            assert_eq!(first.compact(), "{\"id\":1,\"title\":\"one\",\"done\":false}");
            assert_eq!(store.add(rec("two")).unwrap().get("id"), Some(&Json::Int(2)));
            assert!(store.update(1, Json::object(vec![("done", true.into())])).is_ok());
            assert_eq!(store.update(9, rec("x")), Err(vec!["that record no longer exists".to_string()]));
            assert_eq!(store.add(Json::Object(vec![])).unwrap_err(), vec!["title is required".to_string()]);
            assert!(store.remove(2));
            assert!(!store.remove(2));
            let again = Store::open(def(storage), dir.clone()).unwrap();
            assert_eq!(again.all().len(), 1);
            assert_eq!(again.get(1).unwrap().get("done"), Some(&Json::Bool(true)));
            assert_eq!(again.add_next_id(), 2, "ids are not reused within a file that still has them");
            let _ = std::fs::remove_dir_all(dir);
        }
    }

    impl Store {
        fn add_next_id(&self) -> i64 {
            self.with_key(Json::Object(Vec::new())).get("id").map(|v| v.i64()).unwrap_or(0)
        }
    }

    #[test]
    fn soft_delete_hides_a_record_and_a_named_key_must_be_unique() {
        let dir = scratch("soft");
        let mut d = def(Storage::Json);
        d.soft_delete = true;
        d.id = "title";
        let mut store = Store::open(d, dir.clone()).unwrap();
        store.add(rec("a")).unwrap();
        assert_eq!(store.add(rec("a")).unwrap_err(), vec!["title \"a\" is already used".to_string()]);
        assert!(store.remove("a"));
        assert!(store.all().is_empty());
        assert!(std::fs::read_to_string(store.path()).unwrap().contains("\"deleted\": true"));
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn a_missing_file_is_made_from_the_seed_and_a_broken_one_is_reported() {
        let dir = scratch("seed");
        let mut d = def(Storage::Json);
        d.seed = vec![rec("seeded")];
        let store = Store::open(d.clone(), dir.clone()).unwrap();
        assert_eq!(store.all()[0].get("id"), Some(&Json::Int(1)));
        std::fs::write(store.path(), "{ not json").unwrap();
        let error = Store::open(d, dir.clone()).err().unwrap().to_string();
        assert!(error.starts_with("cannot read "), "{}", error);
        let _ = std::fs::remove_dir_all(dir);
    }
}
