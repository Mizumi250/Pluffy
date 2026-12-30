// Generated support code: the grid of characters a game draws on.
#![allow(dead_code)]

/// How a cell is drawn. `color` is a theme role (`"success"`), a palette name, an ANSI name (`"red"`, `"bright-blue"`) or a hex value (`"#ff8800"`).
/// `Style::NONE.color("success").bold()`
#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub struct Style {
    pub color: Option<&'static str>,
    pub bold: bool,
    pub dim: bool,
    pub inverse: bool,
    pub underline: bool,
}

impl Style {
    pub const NONE: Style = Style { color: None, bold: false, dim: false, inverse: false, underline: false };

    pub const fn color(self, name: &'static str) -> Style {
        Style { color: Some(name), ..self }
    }
    pub const fn bold(self) -> Style {
        Style { bold: true, ..self }
    }
    pub const fn dim(self) -> Style {
        Style { dim: true, ..self }
    }
    pub const fn inverse(self) -> Style {
        Style { inverse: true, ..self }
    }
    pub const fn underline(self) -> Style {
        Style { underline: true, ..self }
    }
}

#[derive(Clone)]
pub struct Frame {
    /// The playfield, in cells.
    pub width: i32,
    pub height: i32,
    /// Whether `draw_box` uses plain + - | characters.
    pub ascii: bool,
    cells: Vec<(char, Style)>,
}

impl Frame {
    pub fn new(width: i32, height: i32, ascii: bool) -> Frame {
        let (width, height) = (width.max(0), height.max(0));
        Frame { width, height, ascii, cells: vec![(' ', Style::NONE); (width * height) as usize] }
    }

    /// Empties the grid.
    pub fn clear(&mut self) {
        for c in self.cells.iter_mut() {
            *c = (' ', Style::NONE);
        }
    }

    /// Puts one character. Anything outside the grid is ignored.
    pub fn put(&mut self, x: i32, y: i32, ch: char, style: Style) {
        if x < 0 || y < 0 || x >= self.width || y >= self.height {
            return;
        }
        self.cells[(y * self.width + x) as usize] = (ch, style);
    }

    /// Writes text from a position to the right. What does not fit is cut off.
    pub fn text(&mut self, x: i32, y: i32, text: &str, style: Style) {
        for (i, ch) in text.chars().enumerate() {
            self.put(x + i as i32, y, ch, style);
        }
    }

    /// Writes text centered on a row.
    pub fn center(&mut self, y: i32, text: &str, style: Style) {
        let len = text.chars().count() as i32;
        self.text((self.width - len) / 2, y, text, style);
    }

    pub fn fill(&mut self, x: i32, y: i32, w: i32, h: i32, ch: char, style: Style) {
        for j in 0..h {
            for i in 0..w {
                self.put(x + i, y + j, ch, style);
            }
        }
    }

    /// A rectangle outline.
    pub fn draw_box(&mut self, x: i32, y: i32, w: i32, h: i32, style: Style) {
        if w < 2 || h < 2 {
            return;
        }
        let (tl, tr, bl, br, hz, vt) = if self.ascii { ('+', '+', '+', '+', '-', '|') } else { ('┌', '┐', '└', '┘', '─', '│') };
        self.put(x, y, tl, style);
        self.put(x + w - 1, y, tr, style);
        self.put(x, y + h - 1, bl, style);
        self.put(x + w - 1, y + h - 1, br, style);
        for i in 1..w - 1 {
            self.put(x + i, y, hz, style);
            self.put(x + i, y + h - 1, hz, style);
        }
        for j in 1..h - 1 {
            self.put(x, y + j, vt, style);
            self.put(x + w - 1, y + j, vt, style);
        }
    }

    /// What is at a position, for tests and for games that read the screen back.
    pub fn at(&self, x: i32, y: i32) -> Option<(char, Style)> {
        if x < 0 || y < 0 || x >= self.width || y >= self.height {
            return None;
        }
        Some(self.cells[(y * self.width + x) as usize])
    }

    /// The grid as plain text, one string per row.
    pub fn lines(&self) -> Vec<String> {
        (0..self.height).map(|y| (0..self.width).map(|x| self.cells[(y * self.width + x) as usize].0).collect()).collect()
    }

    /// Each row as runs of cells that share a style, which is how it is drawn.
    pub fn runs(&self) -> Vec<Vec<(String, Style)>> {
        (0..self.height)
            .map(|y| {
                let mut runs: Vec<(String, Style)> = Vec::new();
                for x in 0..self.width {
                    let (ch, style) = self.cells[(y * self.width + x) as usize];
                    match runs.last_mut() {
                        Some((text, s)) if *s == style => text.push(ch),
                        _ => runs.push((ch.to_string(), style)),
                    }
                }
                runs
            })
            .collect()
    }
}
