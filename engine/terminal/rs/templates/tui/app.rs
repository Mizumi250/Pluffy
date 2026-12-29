// Generated support code: the terminal program. It is driven entirely by the definitions in defs.rs.
//
// Everything that changes lives in a few plain values (the screen, the focused pane, the mode, one view per pane)
// and the whole picture is drawn again after each key. `handle` takes a key name and the text it types, so the
// behavior can be tested without a terminal.
#![allow(dead_code)]

use std::collections::HashMap;
use std::time::{Duration, Instant};

use crossterm::event::KeyEvent;
use ratatui::layout::{Constraint, Direction, Layout, Rect};
use ratatui::style::{Modifier, Style};
use ratatui::text::{Line, Span};
use ratatui::widgets::{Block, Borders, Paragraph, Wrap};
use ratatui::Frame;

use crate::data::*;
use crate::runtime::*;

use super::keys::{action_of, bindings, key_for, key_name};
use super::panes::{fit, form_body, list_rows, table_rows, text_body, Edit, Ui};
use super::theme::{border_type, role_color, ThemeOptions, ASCII_BORDER};
use super::types::{Keymap, Pane, Project, Screen, Theme};

pub enum Mode {
    Browse,
    Help,
    Confirm { pane: usize, record: Record },
    Search { pane: usize },
    Form { form_pane: usize, data_pane: usize, record_id: Option<Json>, edit: Edit },
}

#[derive(Clone, Default)]
pub struct View {
    pub cursor: usize,
    pub filter: String,
    pub sort: usize,
}

fn is_data_pane(pane: &Pane) -> bool {
    (pane.widget == "table" || pane.widget == "list") && pane.data.is_some()
}

pub fn sort_spec(def: &DataDef, index: usize) -> Option<String> {
    if index == 0 {
        return None;
    }
    let names: Vec<&str> = def.fields.iter().filter(|f| f.sortable).map(|f| f.name).collect();
    if names.is_empty() {
        return None;
    }
    let name = names[((index - 1) / 2) % names.len()];
    Some(if index % 2 == 1 { name.to_string() } else { format!("-{}", name) })
}

pub fn sort_count(def: &DataDef) -> usize {
    def.fields.iter().filter(|f| f.sortable).count() * 2 + 1
}

fn fields_of<'a>(def: &'a DataDef, columns: &[&str]) -> Vec<&'a Field> {
    if columns.is_empty() {
        return def.fields.iter().collect();
    }
    columns.iter().filter_map(|c| def.fields.iter().find(|f| f.name == *c)).collect()
}

fn key_of(def: &DataDef) -> &str {
    if def.id == "auto" { "id" } else { def.id }
}

fn make_edit(def: &DataDef, record: Option<&Record>) -> Edit {
    let source = match record {
        Some(r) => r.clone(),
        None => blank(def),
    };
    let values = def
        .fields
        .iter()
        .map(|f| {
            let value = source.get(f.name);
            if f.ty == FieldType::Bool {
                (if matches!(value, Some(Json::Bool(true))) { "yes" } else { "no" }).to_string()
            } else {
                value.map(|v| show(f, v)).unwrap_or_default()
            }
        })
        .collect();
    Edit { fields: def.fields.clone(), values, active: 0, errors: Vec::new(), is_new: record.is_none() }
}

struct Derived {
    order: Vec<usize>,
    /// The pane the keys act on, or None when the screen has no list or table.
    target: Option<usize>,
    binds: Vec<(String, String)>,
}

pub struct App {
    pub project: Project,
    pub theme: Theme,
    pub keymaps: Vec<Keymap>,
    pub screens: Vec<Screen>,
    pub stores: Vec<Store>,
    pub ui: Ui,
    pub options: ThemeOptions,
    pub screen_index: usize,
    pub focus_pane: usize,
    pub mode: Mode,
    pub views: HashMap<(usize, usize), View>,
    pub message: Option<(String, bool)>,
    /// Width and height of the terminal, as of the last draw.
    pub size: (u16, u16),
    pub quit: bool,
    reloaded: Instant,
}

impl App {
    pub fn new(project: Project, theme: Theme, keymaps: Vec<Keymap>, screens: Vec<Screen>, stores: Vec<Store>, size: (u16, u16)) -> App {
        let options = ThemeOptions::from_env(project.color);
        let ui = Ui::new(&theme, &options, project.unicode == "ascii");
        App { project, theme, keymaps, screens, stores, ui, options, screen_index: 0, focus_pane: 0, mode: Mode::Browse, views: HashMap::new(), message: None, size, quit: false, reloaded: Instant::now() }
    }

    // ── state helpers ──────────────────────────────────────

    fn store(&self, name: &str) -> &Store {
        self.stores.iter().find(|s| s.def.name == name).expect("a data block this screen names")
    }

    fn store_mut(&mut self, name: &str) -> &mut Store {
        self.stores.iter_mut().find(|s| s.def.name == name).expect("a data block this screen names")
    }

    fn pane(&self, pane: usize) -> &Pane {
        &self.screens[self.screen_index].panes[pane]
    }

    fn derive(&self) -> Derived {
        let screen = &self.screens[self.screen_index];
        let panes = &screen.panes;
        let mut order: Vec<usize> = (0..panes.len()).collect();
        order.sort_by_key(|i| panes[*i].focus.unwrap_or(1000 + *i as i64));
        let target = if self.focus_pane < panes.len() && is_data_pane(&panes[self.focus_pane]) { Some(self.focus_pane) } else { panes.iter().position(is_data_pane) };
        let mut scopes: Vec<&str> = Vec::new();
        if let Some(k) = panes.get(self.focus_pane).and_then(|p| p.keymap) {
            scopes.push(k);
        }
        scopes.push(screen.name);
        scopes.push("global");
        Derived { order, target, binds: bindings(&self.keymaps, &scopes) }
    }

    fn view(&self, pane: usize) -> View {
        self.views.get(&(self.screen_index, pane)).cloned().unwrap_or_default()
    }

    fn view_mut(&mut self, pane: usize) -> &mut View {
        self.views.entry((self.screen_index, pane)).or_default()
    }

    fn records_of(&self, pane: usize) -> Vec<Record> {
        let Some(data) = self.pane(pane).data else { return Vec::new() };
        let v = self.view(pane);
        let store = self.store(data);
        store.find(&v.filter, sort_spec(&store.def, v.sort).as_deref())
    }

    fn say(&mut self, text: &str, error: bool) {
        self.message = Some((text.to_string(), error));
    }

    pub fn too_small(&self) -> bool {
        matches!(self.project.min_size, Some((w, h)) if self.size.0 < w || self.size.1 < h)
    }

    // ── refresh ────────────────────────────────────────────

    /// How long until a pane on this screen wants its data read again.
    pub fn next_tick(&self) -> Option<Duration> {
        let wait = self.screens[self.screen_index].panes.iter().filter(|p| p.data.is_some()).filter_map(|p| p.refresh).fold(None, |a: Option<f64>, r| Some(a.map_or(r, |x| x.min(r))))?;
        Some(Duration::from_secs_f64(wait.max(0.05)).saturating_sub(self.reloaded.elapsed()))
    }

    /// Reads again the data of the panes that ask for it. Returns true when something was read.
    pub fn tick(&mut self) -> bool {
        let Some(wait) = self.screens[self.screen_index].panes.iter().filter(|p| p.data.is_some()).filter_map(|p| p.refresh).fold(None, |a: Option<f64>, r| Some(a.map_or(r, |x| x.min(r)))) else { return false };
        if self.reloaded.elapsed() < Duration::from_secs_f64(wait.max(0.05)) {
            return false;
        }
        self.reloaded = Instant::now();
        let names: Vec<&str> = self.screens[self.screen_index].panes.iter().filter(|p| p.refresh.is_some()).filter_map(|p| p.data).collect();
        for name in names {
            let _ = self.store_mut(name).load();
        }
        true
    }

    // ── actions ────────────────────────────────────────────

    fn move_cursor(&mut self, delta: isize, to: Option<&str>) {
        let Some(target) = self.derive().target else { return };
        let n = self.records_of(target).len() as isize;
        let cur = self.view(target).cursor as isize;
        let next = match to {
            Some("top") => 0,
            Some(_) => n - 1,
            None => cur + delta,
        };
        self.view_mut(target).cursor = next.min(n - 1).max(0) as usize;
    }

    fn open_form(&mut self, record: Option<Record>) {
        let d = self.derive();
        let Some(target) = d.target else { return };
        let data_name = self.pane(target).data.unwrap_or("");
        let panes = &self.screens[self.screen_index].panes;
        let Some(form_pane) = panes.iter().position(|p| p.widget == "form" && p.data == Some(data_name)) else {
            self.say(&format!("this screen has no form for {}", data_name), true);
            return;
        };
        let def = self.store(data_name).def.clone();
        let record_id = record.as_ref().map(|r| r.get(key_of(&def)).cloned().unwrap_or(Json::Null));
        let edit = make_edit(&def, record.as_ref());
        self.mode = Mode::Form { form_pane, data_pane: target, record_id, edit };
        self.focus_pane = form_pane;
    }

    fn act(&mut self, action: &str) {
        let d = self.derive();
        let current = d.target.and_then(|t| {
            let records = self.records_of(t);
            records.get(self.view(t).cursor).cloned()
        });
        let height = self.size.1 as isize;
        match action {
            "quit" => self.quit = true,
            "help" => self.mode = Mode::Help,
            "up" => self.move_cursor(-1, None),
            "down" => self.move_cursor(1, None),
            "pageup" => self.move_cursor(-(height - 8).max(1), None),
            "pagedown" => self.move_cursor((height - 8).max(1), None),
            "top" => self.move_cursor(0, Some("top")),
            "bottom" => self.move_cursor(0, Some("bottom")),
            "next_pane" => {
                let at = d.order.iter().position(|i| *i == self.focus_pane).unwrap_or(0);
                self.focus_pane = d.order[(at + 1) % d.order.len()];
            }
            "prev_pane" => {
                let at = d.order.iter().position(|i| *i == self.focus_pane).unwrap_or(0);
                self.focus_pane = d.order[(at + d.order.len() - 1) % d.order.len()];
            }
            "next_screen" => {
                self.screen_index = (self.screen_index + 1) % self.screens.len();
                self.focus_pane = 0;
            }
            "prev_screen" => {
                self.screen_index = (self.screen_index + self.screens.len() - 1) % self.screens.len();
                self.focus_pane = 0;
            }
            "new" => self.open_form(None),
            "select" | "edit" => match current {
                Some(record) => self.open_form(Some(record)),
                None => self.say("nothing is selected", true),
            },
            "delete" => match (current, d.target) {
                (Some(record), Some(pane)) => self.mode = Mode::Confirm { pane, record },
                _ => self.say("nothing is selected", true),
            },
            "search" => {
                if let Some(pane) = d.target {
                    self.mode = Mode::Search { pane };
                }
            }
            "sort" => {
                let Some(target) = d.target else { return };
                let def = self.store(self.pane(target).data.unwrap_or("")).def.clone();
                let count = sort_count(&def);
                let v = self.view_mut(target);
                v.sort = (v.sort + 1) % count;
                v.cursor = 0;
                let sort = v.sort;
                match sort_spec(&def, sort) {
                    Some(spec) => {
                        let (name, desc) = match spec.strip_prefix('-') {
                            Some(n) => (n.to_string(), true),
                            None => (spec.clone(), false),
                        };
                        self.say(&format!("sorted by {} {}", name, if desc { "descending" } else { "ascending" }), false)
                    }
                    None => self.say("sorted the default way", false),
                }
            }
            _ => {}
        }
    }

    /// Saves the form. Returns true when the record was stored; otherwise the reasons are in the form.
    fn save(&mut self, data_pane: usize, record_id: &Option<Json>, edit: &mut Edit) -> bool {
        let data_name = self.pane(data_pane).data.unwrap_or("");
        let def = self.store(data_name).def.clone();
        let mut record = Json::Object(Vec::new());
        let mut errors: Vec<String> = Vec::new();
        for (i, f) in def.fields.iter().enumerate() {
            match parse_input(f, &edit.values[i]) {
                Err(e) => errors.push(e),
                Ok(Some(v)) => record.set(f.name, v),
                Ok(None) => {}
            }
        }
        let result = if !errors.is_empty() {
            Err(errors)
        } else {
            match record_id {
                None => self.store_mut(data_name).add(record),
                Some(id) => self.store_mut(data_name).update(id.clone(), record),
            }
        };
        match result {
            Err(problems) => {
                edit.errors = problems;
                false
            }
            Ok(saved) => {
                let key = key_of(&def).to_string();
                let v = self.view(data_pane);
                let found = self.store(data_name).find(&v.filter, sort_spec(&def, v.sort).as_deref());
                let index = found.iter().position(|r| r.get(&key) == saved.get(&key)).unwrap_or(0);
                self.view_mut(data_pane).cursor = index;
                self.focus_pane = data_pane;
                self.say(if record_id.is_none() { "added" } else { "saved" }, false);
                true
            }
        }
    }

    // ── keys ───────────────────────────────────────────────

    pub fn on_key(&mut self, event: &KeyEvent) {
        let (name, text) = key_name(event);
        if name.is_empty() {
            return;
        }
        if self.too_small() {
            if name == "ctrl+c" {
                self.quit = true;
            }
            return;
        }
        self.handle(&name, &text);
    }

    pub fn handle(&mut self, name: &str, text: &str) {
        let d = self.derive();
        self.message = None;
        let mode = std::mem::replace(&mut self.mode, Mode::Browse);
        match mode {
            Mode::Help => {}
            Mode::Confirm { pane, record } => {
                if name == "y" {
                    let data_name = self.pane(pane).data.unwrap_or("");
                    let key = key_of(&self.store(data_name).def).to_string();
                    self.store_mut(data_name).remove(record.get(&key).cloned().unwrap_or(Json::Null));
                    let left = self.records_of(pane).len();
                    let v = self.view_mut(pane);
                    v.cursor = v.cursor.min(left.saturating_sub(1));
                    self.say("deleted", false);
                }
            }
            Mode::Search { pane } => {
                let v = self.view_mut(pane);
                match name {
                    "enter" => {}
                    "esc" => {
                        v.filter.clear();
                        v.cursor = 0;
                    }
                    "backspace" => {
                        v.filter.pop();
                        v.cursor = 0;
                        self.mode = Mode::Search { pane };
                    }
                    _ => {
                        if !text.is_empty() {
                            v.filter.push_str(text);
                            v.cursor = 0;
                        }
                        self.mode = Mode::Search { pane };
                    }
                }
            }
            Mode::Form { form_pane, data_pane, record_id, mut edit } => {
                let keep = self.handle_form(name, text, data_pane, &record_id, &mut edit);
                if keep {
                    self.mode = Mode::Form { form_pane, data_pane, record_id, edit };
                } else {
                    self.focus_pane = data_pane;
                }
            }
            Mode::Browse => {
                if let Some(action) = action_of(&d.binds, name) {
                    let action = action.to_string();
                    self.act(&action);
                }
            }
        }
    }

    /// One key in the form. Returns false when the form is closed.
    fn handle_form(&mut self, name: &str, text: &str, data_pane: usize, record_id: &Option<Json>, edit: &mut Edit) -> bool {
        let count = edit.fields.len();
        let field = edit.fields[edit.active].clone();
        let at = edit.active;
        match name {
            "esc" => return false,
            "ctrl+s" => return !self.save(data_pane, record_id, edit),
            "tab" | "down" => edit.active = (at + 1) % count,
            "shift+tab" | "up" => edit.active = (at + count - 1) % count,
            "enter" => {
                if at == count - 1 {
                    return !self.save(data_pane, record_id, edit);
                }
                edit.active = at + 1;
            }
            _ => {
                let set = |edit: &mut Edit, v: String| {
                    edit.values[at] = v;
                    edit.errors.clear();
                };
                if field.ty == FieldType::Bool {
                    match name {
                        "space" | "left" | "right" => {
                            let flipped = if edit.values[at] == "yes" { "no" } else { "yes" };
                            set(edit, flipped.to_string());
                        }
                        "y" => set(edit, "yes".to_string()),
                        "n" => set(edit, "no".to_string()),
                        _ => {}
                    }
                } else if field.ty == FieldType::Choice {
                    let choices = field.choices;
                    let pos = choices.iter().position(|c| *c == edit.values[at]).map(|p| p as isize).unwrap_or(-1);
                    let n = choices.len() as isize;
                    if n > 0 && (name == "space" || name == "right") {
                        set(edit, choices[((pos + 1).rem_euclid(n)) as usize].to_string());
                    } else if n > 0 && name == "left" {
                        set(edit, choices[((pos - 1).rem_euclid(n)) as usize].to_string());
                    }
                } else if name == "backspace" {
                    let mut v = edit.values[at].clone();
                    v.pop();
                    set(edit, v);
                } else if name == "ctrl+u" {
                    set(edit, String::new());
                } else if !text.is_empty() {
                    let clean: String = text.chars().filter(|c| !c.is_control()).collect();
                    let v = format!("{}{}", edit.values[at], clean);
                    set(edit, v);
                }
            }
        }
        true
    }

    // ── drawing ────────────────────────────────────────────

    fn pane_text(&self, pi: usize, width: usize, height: usize) -> (String, Vec<Line<'static>>) {
        let screen = &self.screens[self.screen_index];
        let panes = &screen.panes;
        let pane = &panes[pi];
        let focused = self.focus_pane == pi;
        let def = pane.data.map(|n| &self.store(n).def);
        if pane.widget == "status" {
            let line = match def {
                Some(d) => format!("{} {}", self.store(d.name).all().len(), d.name),
                None => screen.title.to_string(),
            };
            return ("status".to_string(), text_body(&self.ui, &line, width, height));
        }
        let Some(def) = def else { return (String::new(), Vec::new()) };
        if is_data_pane(pane) {
            let records = self.records_of(pi);
            let v = self.view(pi);
            let spec = sort_spec(def, v.sort);
            let mut title = format!("{} ({})", def.name, records.len());
            if !v.filter.is_empty() {
                title.push_str(&format!(" · filter \"{}\"", v.filter));
            }
            if let Some(spec) = spec {
                match spec.strip_prefix('-') {
                    Some(n) => title.push_str(&format!(" · {} ↓", n)),
                    None => title.push_str(&format!(" · {} ↑", spec)),
                }
            }
            let cursor = v.cursor.min(records.len().saturating_sub(1));
            let fields = fields_of(def, &pane.columns);
            let lines = if pane.widget == "table" { table_rows(&self.ui, &fields, &records, cursor, width, height, focused) } else { list_rows(&self.ui, &fields, &records, cursor, width, height, focused) };
            return (title, lines);
        }
        let selected = panes.iter().position(|q| is_data_pane(q) && q.data == pane.data).and_then(|source| {
            let recs = self.records_of(source);
            let at = self.view(source).cursor.min(recs.len().saturating_sub(1));
            recs.get(at).cloned()
        });
        if pane.widget == "form" {
            let editing = match &self.mode {
                Mode::Form { form_pane, edit, .. } if *form_pane == pi => Some(edit),
                _ => None,
            };
            let binds = self.derive().binds;
            let hint = match editing {
                Some(_) => "tab next · enter next/save · ctrl+s save · esc cancel".to_string(),
                None => [("new", "new"), ("edit", "edit")].iter().filter_map(|(a, t)| key_for(&binds, a).map(|k| format!("{} {}", k, t))).collect::<Vec<_>>().join(" · "),
            };
            let title = match editing {
                Some(e) => format!("{} · {}", def.name, if e.is_new { "new" } else { "edit" }),
                None => format!("{} · details", def.name),
            };
            return (title, form_body(&self.ui, &def.fields, selected.as_ref(), editing, width, height, &hint));
        }
        let field = def.fields.iter().find(|f| Some(f.name) == pane.bind);
        let value = match (&selected, field) {
            (Some(record), Some(f)) => record.get(f.name).map(|v| show(f, v)).unwrap_or_default(),
            _ => String::new(),
        };
        (pane.bind.unwrap_or(def.name).to_string(), text_body(&self.ui, &value, width, height))
    }

    fn status_line(&self, width: usize) -> Line<'static> {
        let d = self.derive();
        match &self.mode {
            Mode::Search { pane } => return Line::from(fit(&format!("/ {}▏  (enter keeps the filter, esc clears it)", self.view(*pane).filter), width)),
            Mode::Confirm { pane, .. } => {
                let name = self.pane(*pane).data.unwrap_or("");
                return Line::from(Span::styled(fit(&format!("Delete this {} record? y to confirm, any other key cancels", name), width), self.ui.text("warning")));
            }
            _ => {}
        }
        if let Some((text, error)) = &self.message {
            return Line::from(Span::styled(fit(text, width), self.ui.text(if *error { "error" } else { "success" })));
        }
        if matches!(self.mode, Mode::Form { .. }) {
            return Line::from(Span::styled(fit("editing · tab next field · ctrl+s save · esc cancel", width), self.ui.text("muted")));
        }
        let hints: Vec<String> = [("new", "new"), ("edit", "edit"), ("delete", "delete"), ("search", "search"), ("sort", "sort"), ("help", "help"), ("quit", "quit")]
            .iter()
            .filter_map(|(a, t)| key_for(&d.binds, a).map(|k| format!("{} {}", k, t)))
            .collect();
        let text = self.screens[self.screen_index].footer_hint.map(|s| s.to_string()).unwrap_or_else(|| hints.join("  "));
        Line::from(Span::styled(fit(&text, width), self.ui.text("muted")))
    }

    fn help_lines(&self, width: usize, room: usize) -> Vec<Line<'static>> {
        let mut grouped: Vec<(String, Vec<String>)> = Vec::new();
        for (k, a) in self.derive().binds {
            match grouped.iter_mut().find(|(g, _)| *g == a) {
                Some((_, keys)) => keys.push(k),
                None => grouped.push((a, vec![k])),
            }
        }
        let entries: Vec<String> = grouped.iter().map(|(a, ks)| format!("{:<11} {}", a, ks.join(" "))).collect();
        let room = room.saturating_sub(4).max(1);
        let inner = width.saturating_sub(2);
        let cols = ((entries.len() + room - 1) / room).min((inner / 22).max(1)).max(1);
        let per = (entries.len() + cols - 1) / cols;
        let col_width = inner / cols;
        let mut lines = vec![Line::from(Span::styled(fit("Keys", inner), self.ui.text("primary")))];
        for row in 0..per.min(room) {
            let cells: String = (0..cols).map(|c| if c * per + row < entries.len() { fit(&entries[c * per + row], col_width) } else { " ".repeat(col_width) }).collect();
            lines.push(Line::from(cells));
        }
        lines.push(Line::from(Span::styled(fit("press any key to go back", inner), self.ui.text("muted"))));
        lines
    }

    pub fn draw(&mut self, f: &mut Frame) {
        let area = f.size();
        self.size = (area.width, area.height);
        let (w, h) = (area.width as usize, area.height as usize);
        if self.too_small() {
            let (mw, mh) = self.project.min_size.unwrap_or((0, 0));
            let text = format!("Terminal too small: {}x{} needed, this is {}x{}. Enlarge it, or press ctrl+c to quit.", mw, mh, w, h);
            f.render_widget(Paragraph::new(text).wrap(Wrap { trim: false }), area);
            return;
        }
        let screen = &self.screens[self.screen_index];
        let has_description = screen.description.is_some();
        let rows = Layout::default()
            .direction(Direction::Vertical)
            .constraints([Constraint::Length(1), Constraint::Length(if has_description { 1 } else { 0 }), Constraint::Min(0), Constraint::Length(1)])
            .split(area);
        let title = if self.screens.len() > 1 { format!("{}  ({}/{})", screen.title, self.screen_index + 1, self.screens.len()) } else { screen.title.to_string() };
        f.render_widget(Paragraph::new(Line::from(Span::styled(fit(&title, w), self.ui.text("primary")))), rows[0]);
        if let Some(description) = screen.description {
            f.render_widget(Paragraph::new(Line::from(Span::styled(fit(description, w), self.ui.text("muted")))), rows[1]);
        }
        f.render_widget(Paragraph::new(self.status_line(w)), rows[3]);
        let main = rows[2];
        if matches!(self.mode, Mode::Help) {
            f.render_widget(Paragraph::new(self.help_lines(w, main.height as usize)), main);
            return;
        }
        let panes = &screen.panes;
        let rects: Vec<(usize, Rect)> = if screen.layout == "stack" {
            vec![(self.focus_pane.min(panes.len().saturating_sub(1)), main)]
        } else {
            let weights: Vec<u32> = if screen.size.len() == panes.len() { screen.size.clone() } else { vec![1; panes.len()] };
            let total: u32 = weights.iter().sum::<u32>().max(1);
            let direction = if screen.layout == "columns" || screen.layout == "split" { Direction::Horizontal } else { Direction::Vertical };
            let parts = Layout::default().direction(direction).constraints(weights.iter().map(|x| Constraint::Ratio(*x, total)).collect::<Vec<_>>()).split(main);
            parts.iter().cloned().enumerate().collect()
        };
        for (pi, rect) in rects {
            let focused = self.focus_pane == pi;
            let mut block = Block::default().borders(Borders::ALL);
            block = match border_type(&self.theme, self.project.unicode) {
                Some(kind) => block.border_type(kind),
                None => block.border_set(ASCII_BORDER),
            };
            if let Some(c) = role_color(&self.theme, if focused { "focus" } else { "border" }, &self.options) {
                block = block.border_style(Style::default().fg(c));
            }
            let inner = block.inner(rect);
            let (ptitle, body) = self.pane_text(pi, (inner.width as usize).max(1), inner.height as usize);
            let mut title_style = Style::default();
            if let Some(c) = role_color(&self.theme, if focused { "primary" } else { "muted" }, &self.options) {
                title_style = title_style.fg(c);
            }
            if focused {
                title_style = title_style.add_modifier(Modifier::BOLD);
            }
            block = block.title(Span::styled(ptitle, title_style));
            f.render_widget(block, rect);
            if inner.width > 0 && inner.height > 0 {
                f.render_widget(Paragraph::new(body), inner);
            }
        }
    }
}
