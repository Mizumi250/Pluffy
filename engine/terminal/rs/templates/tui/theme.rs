// Generated support code: colors and borders from the theme block.
#![allow(dead_code)]

use ratatui::style::{Color, Modifier, Style};
use ratatui::symbols::border;
use ratatui::widgets::BorderType;

use super::types::{RoleDef, Theme};

pub const ROLES: &[&str] = &["primary", "secondary", "muted", "success", "warning", "error", "border", "focus", "selection"];

fn default_role(role: &str) -> RoleDef {
    let mut def = RoleDef::default();
    match role {
        "primary" => {
            def.color = Some("cyan");
            def.bold = true;
        }
        "secondary" => def.color = Some("blue"),
        "muted" | "border" => def.dim = true,
        "success" => def.color = Some("green"),
        "warning" => def.color = Some("yellow"),
        "error" => def.color = Some("red"),
        "focus" => def.color = Some("cyan"),
        "selection" => def.inverse = true,
        _ => {}
    }
    def
}

/// How the output can show color, read from the environment once.
pub struct ThemeOptions {
    /// "auto", "16", "256", "truecolor" or "none".
    pub color: String,
    pub no_color: bool,
    /// Color depth of the output in bits: 1, 4, 8 or 24.
    pub depth: u8,
}

impl ThemeOptions {
    pub fn from_env(color: &str) -> ThemeOptions {
        let no_color = std::env::var("NO_COLOR").map(|v| !v.is_empty()).unwrap_or(false);
        let term = std::env::var("TERM").unwrap_or_default();
        let truecolor = std::env::var("COLORTERM").map(|v| v == "truecolor" || v == "24bit").unwrap_or(false);
        let depth = if term == "dumb" || term.is_empty() && cfg!(not(windows)) {
            1
        } else if truecolor {
            24
        } else if term.contains("256") {
            8
        } else {
            4
        };
        ThemeOptions { color: color.to_string(), no_color, depth }
    }

    pub fn enabled(&self) -> bool {
        self.color != "none" && !self.no_color && self.depth > 1
    }
}

fn named_color(name: &str) -> Option<Color> {
    let name = name.to_lowercase();
    if let Some(rest) = name.strip_prefix("bright-").or_else(|| name.strip_prefix("bright_")) {
        return Some(match rest {
            "black" => Color::DarkGray,
            "red" => Color::LightRed,
            "green" => Color::LightGreen,
            "yellow" => Color::LightYellow,
            "blue" => Color::LightBlue,
            "magenta" => Color::LightMagenta,
            "cyan" => Color::LightCyan,
            "white" => Color::White,
            _ => return None,
        });
    }
    Some(match name.as_str() {
        "black" => Color::Black,
        "red" => Color::Red,
        "green" => Color::Green,
        "yellow" => Color::Yellow,
        "blue" => Color::Blue,
        "magenta" => Color::Magenta,
        "cyan" => Color::Cyan,
        "white" => Color::Gray,
        "grey" | "gray" => Color::DarkGray,
        _ => {
            if let Some(hex) = name.strip_prefix('#') {
                if hex.len() == 6 {
                    let v = u32::from_str_radix(hex, 16).ok()?;
                    return Some(Color::Rgb((v >> 16) as u8, (v >> 8) as u8, v as u8));
                }
                return None;
            }
            if !name.is_empty() && name.len() <= 3 && name.chars().all(|c| c.is_ascii_digit()) {
                return name.parse::<u16>().ok().filter(|n| *n < 256).map(|n| Color::Indexed(n as u8));
            }
            return None;
        }
    })
}

/// A color the terminal cannot show is replaced by the nearest one it can.
fn downgrade(color: Color, depth: u8) -> Color {
    let Color::Rgb(r, g, b) = color else { return color };
    if depth >= 24 {
        return color;
    }
    if depth >= 8 {
        let level = |v: u8| -> u8 { if v < 48 { 0 } else if v < 115 { 1 } else { (v - 35) / 40 } };
        return Color::Indexed(16 + 36 * level(r) + 6 * level(g) + level(b));
    }
    let bright = r.max(g).max(b) > 170;
    let on = |v: u8| v > 100;
    match (on(r), on(g), on(b), bright) {
        (false, false, false, _) => Color::Black,
        (true, false, false, false) => Color::Red,
        (true, false, false, true) => Color::LightRed,
        (false, true, false, false) => Color::Green,
        (false, true, false, true) => Color::LightGreen,
        (true, true, false, false) => Color::Yellow,
        (true, true, false, true) => Color::LightYellow,
        (false, false, true, false) => Color::Blue,
        (false, false, true, true) => Color::LightBlue,
        (true, false, true, false) => Color::Magenta,
        (true, false, true, true) => Color::LightMagenta,
        (false, true, true, false) => Color::Cyan,
        (false, true, true, true) => Color::LightCyan,
        (true, true, true, _) => Color::White,
    }
}

fn lookup<'a>(pairs: &'a [(&'static str, &'static str)], key: &str) -> Option<&'a str> {
    pairs.iter().find(|(k, _)| *k == key).map(|(_, v)| *v)
}

pub fn resolve_color(theme: &Theme, name: &str, options: &ThemeOptions, also_try: Option<&str>) -> Option<Color> {
    if !options.enabled() {
        return None;
    }
    let use_fallback = options.color == "16" || (options.color == "auto" && options.depth < 24);
    let fallback = lookup(&theme.fallback, name).or_else(|| also_try.and_then(|r| lookup(&theme.fallback, r)));
    let chosen = if use_fallback { fallback.unwrap_or_else(|| lookup(&theme.palette, name).unwrap_or(name)) } else { lookup(&theme.palette, name).unwrap_or(name) };
    named_color(chosen).map(|c| downgrade(c, options.depth))
}

fn modifiers(def: &RoleDef, inverse: bool) -> Modifier {
    let mut m = Modifier::empty();
    if def.bold {
        m |= Modifier::BOLD;
    }
    if def.dim {
        m |= Modifier::DIM;
    }
    if def.underline {
        m |= Modifier::UNDERLINED;
    }
    if inverse {
        m |= Modifier::REVERSED;
    }
    m
}

fn role_def(theme: &Theme, role: &str) -> (RoleDef, bool) {
    match theme.roles.iter().find(|(r, _)| *r == role) {
        Some((_, def)) => (def.clone(), true),
        None => (default_role(role), false),
    }
}

pub fn resolve_role(theme: &Theme, role: &str, options: &ThemeOptions) -> Style {
    let (def, declared) = role_def(theme, role);
    let mut style = Style::default();
    if let Some(name) = def.color {
        // a role written as just a color name may also have a fallback of its own
        let color = resolve_color(theme, name, options, if def.short || !declared { Some(role) } else { None });
        if let Some(c) = color {
            style = style.fg(c);
        }
    }
    let inverse = def.inverse || (!options.enabled() && role == "selection");
    style.add_modifier(modifiers(&def, inverse))
}

pub fn border_type(theme: &Theme, unicode: &str) -> Option<BorderType> {
    if unicode == "ascii" || theme.border == "ascii" {
        return None;
    }
    Some(match theme.border {
        "single" => BorderType::Plain,
        "double" => BorderType::Double,
        _ => BorderType::Rounded,
    })
}

pub const ASCII_BORDER: border::Set = border::Set {
    top_left: "+",
    top_right: "+",
    bottom_left: "+",
    bottom_right: "+",
    vertical_left: "|",
    vertical_right: "|",
    horizontal_top: "-",
    horizontal_bottom: "-",
};

/// The color of a border or a title: the role's color, or the terminal's own when colors are off.
pub fn role_color(theme: &Theme, role: &str, options: &ThemeOptions) -> Option<Color> {
    if !options.enabled() {
        return None;
    }
    resolve_role(theme, role, options).fg
}
