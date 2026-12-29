// Generated support code: the shapes of the definitions the terminal UI is drawn from.
#![allow(dead_code)]

pub struct Project {
    pub binary: &'static str,
    pub name: &'static str,
    pub version: &'static str,
    pub alt_screen: bool,
    pub min_size: Option<(u16, u16)>,
    /// "auto", "16", "256", "truecolor" or "none".
    pub color: &'static str,
    /// "auto" or "ascii".
    pub unicode: &'static str,
    pub title: Option<&'static str>,
}

#[derive(Clone, Debug, Default)]
pub struct RoleDef {
    pub color: Option<&'static str>,
    pub bold: bool,
    pub dim: bool,
    pub underline: bool,
    pub inverse: bool,
    /// The theme gave just a color name, so the role's own fallback color applies too.
    pub short: bool,
}

pub struct Theme {
    pub palette: Vec<(&'static str, &'static str)>,
    /// A role the theme does not mention keeps its default.
    pub roles: Vec<(&'static str, RoleDef)>,
    /// "rounded", "single", "double" or "ascii".
    pub border: &'static str,
    pub fallback: Vec<(&'static str, &'static str)>,
}

pub struct Keymap {
    pub scope: &'static str,
    pub actions: Vec<(&'static str, Vec<&'static str>)>,
    pub vim: bool,
}

pub struct Pane {
    /// table, list, form, text or status.
    pub widget: &'static str,
    pub data: Option<&'static str>,
    pub columns: Vec<&'static str>,
    pub bind: Option<&'static str>,
    pub focus: Option<i64>,
    pub keymap: Option<&'static str>,
    /// Seconds between reloads of the data file.
    pub refresh: Option<f64>,
}

pub struct Screen {
    pub name: &'static str,
    pub title: &'static str,
    /// rows, columns, split or stack.
    pub layout: &'static str,
    pub size: Vec<u32>,
    pub panes: Vec<Pane>,
    pub description: Option<&'static str>,
    pub footer_hint: Option<&'static str>,
}
