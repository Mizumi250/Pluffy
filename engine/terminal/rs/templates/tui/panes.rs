// Generated support code: draws the panes of a screen as lines of text.
#![allow(dead_code)]

use ratatui::style::{Modifier, Style};
use ratatui::text::{Line, Span};

use crate::data::*;
use crate::runtime::*;

use super::theme::{resolve_role, ThemeOptions, ROLES};
use super::types::Theme;

/// A line cut or padded to exactly `width` characters.
pub fn fit(text: &str, width: usize) -> String {
    if width == 0 {
        return String::new();
    }
    let count = text.chars().count();
    if count > width {
        return if width == 1 { "…".to_string() } else { format!("{}…", text.chars().take(width - 1).collect::<String>()) };
    }
    format!("{}{}", text, " ".repeat(width - count))
}

/// How panes are drawn: the style of each role and the characters in front of the selected row.
pub struct Ui {
    styles: Vec<(&'static str, Style)>,
    pub marker: &'static str,
    pub ascii: bool,
}

impl Ui {
    pub fn new(theme: &Theme, options: &ThemeOptions, ascii: bool) -> Ui {
        Ui { styles: ROLES.iter().map(|r| (*r, resolve_role(theme, r, options))).collect(), marker: if ascii { "> " } else { "▸ " }, ascii }
    }

    pub fn text(&self, role: &str) -> Style {
        self.styles.iter().find(|(r, _)| *r == role).map(|(_, s)| *s).unwrap_or_default()
    }
}

fn cell(field: &Field, record: &Record) -> String {
    match record.get(field.name) {
        Some(value) => show(field, value),
        None => String::new(),
    }
}

fn column_widths(fields: &[&Field], records: &[Record], room: usize) -> Vec<usize> {
    let mut widths: Vec<usize> = fields
        .iter()
        .map(|f| records.iter().map(|r| cell(f, r).chars().count()).chain(std::iter::once(label(f).chars().count())).max().unwrap_or(0).min(30))
        .collect();
    let mut total: usize = widths.iter().sum::<usize>() + fields.len().saturating_sub(1) * 2;
    while total > room {
        let mut widest = 0;
        for i in 1..widths.len() {
            if widths[i] > widths[widest] {
                widest = i;
            }
        }
        if widths.is_empty() || widths[widest] <= 4 {
            break;
        }
        widths[widest] -= 1;
        total -= 1;
    }
    widths
}

fn window_start(count: usize, cursor: usize, rows: usize) -> usize {
    if count <= rows {
        return 0;
    }
    cursor.saturating_sub(rows / 2).min(count - rows)
}

fn row_style(ui: &Ui, selected: bool, active: bool) -> Style {
    if selected { ui.text(if active { "selection" } else { "muted" }) } else { Style::default() }
}

pub fn table_rows<'a>(ui: &Ui, fields: &[&Field], records: &[Record], cursor: usize, width: usize, height: usize, active: bool) -> Vec<Line<'a>> {
    let room = width.saturating_sub(2).max(1);
    let rows = height.saturating_sub(1);
    let widths = column_widths(fields, records, room);
    let start = window_start(records.len(), cursor, rows);
    let line = |cells: Vec<String>| -> String { cells.iter().enumerate().map(|(i, c)| fit(c, widths[i])).collect::<Vec<_>>().join("  ") };
    let mut out = vec![Line::from(Span::styled(
        fit(&format!("  {}", line(fields.iter().map(|f| label(f).to_string()).collect())), width),
        ui.text("secondary").add_modifier(Modifier::BOLD),
    ))];
    for (i, record) in records.iter().skip(start).take(rows).enumerate() {
        let selected = start + i == cursor;
        let text = fit(&format!("{}{}", if selected { ui.marker } else { "  " }, line(fields.iter().map(|f| cell(f, record)).collect())), width);
        out.push(Line::from(Span::styled(text, row_style(ui, selected, active))));
    }
    if records.is_empty() {
        out.push(Line::from(Span::styled(fit("  nothing here yet", width), ui.text("muted"))));
    }
    out
}

pub fn list_rows<'a>(ui: &Ui, fields: &[&Field], records: &[Record], cursor: usize, width: usize, height: usize, active: bool) -> Vec<Line<'a>> {
    let start = window_start(records.len(), cursor, height);
    let mut out = Vec::new();
    for (i, record) in records.iter().skip(start).take(height).enumerate() {
        let selected = start + i == cursor;
        let cells: Vec<String> = fields.iter().map(|f| cell(f, record)).filter(|c| !c.is_empty()).collect();
        let text = fit(&format!("{}{}", if selected { ui.marker } else { "  " }, cells.join(" · ")), width);
        out.push(Line::from(Span::styled(text, row_style(ui, selected, active))));
    }
    if records.is_empty() {
        out.push(Line::from(Span::styled(fit("  nothing here yet", width), ui.text("muted"))));
    }
    out
}

/// What is being typed into the form: one text per field, in the order of the fields.
pub struct Edit {
    pub fields: Vec<Field>,
    pub values: Vec<String>,
    pub active: usize,
    pub errors: Vec<String>,
    pub is_new: bool,
}

pub fn form_body<'a>(ui: &Ui, fields: &[Field], record: Option<&Record>, edit: Option<&Edit>, width: usize, height: usize, hint: &str) -> Vec<Line<'a>> {
    let label_width = fields.iter().map(|f| label(f).chars().count()).max().unwrap_or(0).min(16);
    let room = width.saturating_sub(2).max(1);
    let mut out: Vec<Line> = Vec::new();
    let Some(edit) = edit else {
        match record {
            Some(record) => {
                for f in fields {
                    out.push(Line::from(vec![
                        Span::styled(format!("{}  ", fit(label(f), label_width)), ui.text("muted")),
                        Span::raw(fit(&cell(f, record), room.saturating_sub(label_width + 2))),
                    ]));
                }
            }
            None => out.push(Line::from(Span::styled(fit("no record selected", room), ui.text("muted")))),
        }
        out.push(Line::from(Span::styled(fit(hint, room), ui.text("muted"))));
        return out;
    };
    out.push(Line::from(Span::styled(fit(if edit.is_new { "New record" } else { "Edit record" }, room), ui.text("primary"))));
    for (i, f) in edit.fields.iter().enumerate() {
        let on = i == edit.active;
        let raw = &edit.values[i];
        let shown = match f.ty {
            FieldType::Choice => format!("‹ {} ›", if raw.is_empty() { "-" } else { raw }),
            FieldType::Bool => (if raw == "yes" { "[x] yes" } else { "[ ] no" }).to_string(),
            _ => format!("{}{}", raw, if on { "▏" } else { "" }),
        };
        let name = format!("{}{}", label(f), if f.required { "*" } else { "" });
        out.push(Line::from(vec![
            Span::styled(format!("{}{}  ", if on { "▸ " } else { "  " }, fit(&name, label_width)), ui.text(if on { "primary" } else { "muted" })),
            Span::styled(fit(&shown, room.saturating_sub(label_width + 4)), if on { Style::default().add_modifier(Modifier::BOLD) } else { Style::default() }),
        ]));
    }
    let space = height.saturating_sub(edit.fields.len() + 4).max(1);
    for error in edit.errors.iter().take(space) {
        out.push(Line::from(Span::styled(fit(&format!("! {}", error), room), ui.text("error"))));
    }
    out.push(Line::from(Span::styled(fit(hint, room), ui.text("muted"))));
    out
}

pub fn text_body<'a>(ui: &Ui, value: &str, width: usize, height: usize) -> Vec<Line<'a>> {
    let room = width.saturating_sub(2).max(1);
    let mut lines: Vec<String> = Vec::new();
    let value_or = if value.is_empty() { "(empty)" } else { value };
    for paragraph in value_or.split('\n') {
        let chars: Vec<char> = paragraph.chars().collect();
        if chars.is_empty() {
            lines.push(String::new());
        }
        for chunk in chars.chunks(room) {
            lines.push(chunk.iter().collect());
        }
    }
    let style = if value.is_empty() { ui.text("muted") } else { Style::default() };
    lines.into_iter().take(height).map(|l| Line::from(Span::styled(l, style))).collect()
}
