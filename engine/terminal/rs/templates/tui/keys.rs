// Generated support code: turns key presses into names and names into actions.
#![allow(dead_code)]

use crossterm::event::{KeyCode, KeyEvent, KeyModifiers};

use super::types::Keymap;

pub const BASE: &[(&str, &[&str])] = &[
    ("up", &["up"]),
    ("down", &["down"]),
    ("top", &["home"]),
    ("bottom", &["end"]),
    ("pageup", &["pageup"]),
    ("pagedown", &["pagedown"]),
    ("select", &["enter"]),
    ("next_pane", &["tab"]),
    ("prev_pane", &["shift+tab"]),
    ("cancel", &["esc"]),
    ("save", &["ctrl+s"]),
    ("quit", &["ctrl+c"]),
    ("help", &["?"]),
];

pub const VIM: &[(&str, &[&str])] = &[
    ("up", &["k"]),
    ("down", &["j"]),
    ("left", &["h"]),
    ("right", &["l"]),
    ("top", &["g"]),
    ("bottom", &["G"]),
];

fn alias(part: &str) -> &str {
    match part {
        "return" => "enter",
        "escape" => "esc",
        "pgup" => "pageup",
        "pgdn" => "pagedown",
        "del" => "delete",
        " " => "space",
        other => other,
    }
}

/// Writes a key from the definitions the same way `key_name` does, so "Ctrl+C" and "ctrl+c" are one key.
pub fn normalize_key(spec: &str) -> String {
    if spec.chars().count() == 1 {
        return spec.to_string();
    }
    let lower: String = spec.to_lowercase().chars().filter(|c| !c.is_whitespace()).collect();
    lower.split('+').map(alias).collect::<Vec<_>>().join("+")
}

/// A key press as the name the key maps use, and the text it types (empty for keys that type nothing).
pub fn key_name(event: &KeyEvent) -> (String, String) {
    let mods = event.modifiers;
    let prefix = |named: &str| -> String {
        let mut out = String::new();
        if mods.contains(KeyModifiers::CONTROL) {
            out.push_str("ctrl+");
        }
        if mods.contains(KeyModifiers::SHIFT) && !matches!(event.code, KeyCode::BackTab) {
            out.push_str("shift+");
        }
        if mods.contains(KeyModifiers::ALT) {
            out.push_str("alt+");
        }
        out.push_str(named);
        out
    };
    let named = |name: &str| -> (String, String) {
        // shift+tab, and ctrl/alt with the editing keys, keep their modifiers; a bare shift on enter or backspace is the key itself
        let plain = !mods.intersects(KeyModifiers::CONTROL | KeyModifiers::ALT);
        match name {
            "up" | "down" | "left" | "right" => (prefix(name), String::new()),
            "enter" | "esc" | "tab" | "backspace" | "delete" | "pageup" | "pagedown" | "home" | "end" if plain => (name.to_string(), String::new()),
            _ => (prefix(name), String::new()),
        }
    };
    match event.code {
        KeyCode::Enter => named("enter"),
        KeyCode::Esc => named("esc"),
        KeyCode::Tab => named("tab"),
        KeyCode::BackTab => ("shift+tab".to_string(), String::new()),
        KeyCode::Backspace => named("backspace"),
        KeyCode::Delete => named("delete"),
        KeyCode::PageUp => named("pageup"),
        KeyCode::PageDown => named("pagedown"),
        KeyCode::Home => named("home"),
        KeyCode::End => named("end"),
        KeyCode::Up => named("up"),
        KeyCode::Down => named("down"),
        KeyCode::Left => named("left"),
        KeyCode::Right => named("right"),
        KeyCode::Char(c) => {
            if mods.intersects(KeyModifiers::CONTROL | KeyModifiers::ALT) {
                let lower: String = c.to_lowercase().collect();
                (prefix(&lower), String::new())
            } else if c == ' ' {
                ("space".to_string(), " ".to_string())
            } else {
                (c.to_string(), c.to_string())
            }
        }
        _ => (String::new(), String::new()),
    }
}

/// The keys of every action that applies to a screen, most specific keymap first. Each key is listed once.
pub fn bindings(maps: &[Keymap], scopes: &[&str]) -> Vec<(String, String)> {
    let mut by_key: Vec<(String, String)> = Vec::new();
    let mut add = |action: &str, keys: &[&str]| {
        for k in keys {
            let key = normalize_key(k);
            if !by_key.iter().any(|(existing, _)| *existing == key) {
                by_key.push((key, action.to_string()));
            }
        }
    };
    for scope in scopes {
        for m in maps.iter().filter(|m| m.scope == *scope) {
            for (action, keys) in &m.actions {
                add(action, keys);
            }
            if m.vim {
                for (action, keys) in VIM {
                    add(action, keys);
                }
            }
        }
    }
    for (action, keys) in BASE {
        add(action, keys);
    }
    by_key
}

pub fn action_of<'a>(binds: &'a [(String, String)], key: &str) -> Option<&'a str> {
    binds.iter().find(|(k, _)| k == key).map(|(_, a)| a.as_str())
}

/// The first key bound to an action, for hints.
pub fn key_for<'a>(binds: &'a [(String, String)], action: &str) -> Option<&'a str> {
    binds.iter().find(|(_, a)| a == action).map(|(k, _)| k.as_str())
}
