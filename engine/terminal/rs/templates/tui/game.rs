// Generated support code: shows a game session in the terminal, with a timer and the keyboard.
#![allow(dead_code)]

use std::io::{self, Write};
use std::time::{Duration, Instant};

use crossterm::event::{self, Event, KeyEventKind};
use crossterm::execute;
use crossterm::terminal::{disable_raw_mode, enable_raw_mode, EnterAlternateScreen, LeaveAlternateScreen};
use ratatui::backend::CrosstermBackend;
use ratatui::layout::Rect;
use ratatui::style::{Modifier, Style as RStyle};
use ratatui::text::{Line, Span};
use ratatui::widgets::{Block, Borders, Paragraph, Wrap};
use ratatui::{Frame as RFrame, Terminal};

use super::frame::Style;
use super::game_core::GameSession;
use super::keys::{key_for, key_name};
use super::theme::{border_type, resolve_color, resolve_role, role_color, ThemeOptions, ASCII_BORDER, ROLES};
use super::types::{Project, Theme};

/// The ratatui style of one game cell. The color is a theme role, a palette name, an ANSI name or a hex value.
pub fn cell_style(theme: &Theme, style: &Style, options: &ThemeOptions) -> RStyle {
    let mut out = RStyle::default();
    if let Some(name) = style.color {
        out = if ROLES.contains(&name) {
            resolve_role(theme, name, options)
        } else {
            match resolve_color(theme, name, options, None) {
                Some(c) => out.fg(c),
                None => out,
            }
        };
    }
    let mut add = Modifier::empty();
    if style.bold {
        add |= Modifier::BOLD;
    }
    if style.dim {
        add |= Modifier::DIM;
    }
    if style.underline {
        add |= Modifier::UNDERLINED;
    }
    if style.inverse {
        add |= Modifier::REVERSED;
    }
    out.add_modifier(add)
}

/// Text cut or padded to a width.
fn fit(text: &str, width: usize) -> String {
    if width == 0 {
        return String::new();
    }
    let count = text.chars().count();
    if count > width {
        return if width == 1 { "…".to_string() } else { format!("{}…", text.chars().take(width - 1).collect::<String>()) };
    }
    format!("{}{}", text, " ".repeat(width - count))
}

fn too_small<S>(session: &GameSession<S>, size: (u16, u16)) -> bool {
    (size.0 as i32) < session.width + 2 || (size.1 as i32) < session.height + 4
}

fn draw<S>(f: &mut RFrame, session: &GameSession<S>, project: &Project, theme: &Theme, options: &ThemeOptions) {
    let area = f.size();
    let (w, h) = (area.width as usize, area.height as usize);
    if too_small(session, (area.width, area.height)) {
        let quit = key_for(session.binds(), "quit").unwrap_or("ctrl+c");
        let text = format!("Terminal too small: {}x{} needed, this is {}x{}. Enlarge it, or press {} to quit.", session.width + 2, session.height + 4, w, h, quit);
        f.render_widget(Paragraph::new(text).wrap(Wrap { trim: false }), area);
        return;
    }
    let left = ((w as i32 - session.width - 2) / 2).max(0) as usize;
    let pad = " ".repeat(left);
    let title = format!("{}{}", pad, project.title.unwrap_or(project.name));
    let primary = if options.enabled() { resolve_role(theme, "primary", options) } else { RStyle::default().add_modifier(Modifier::BOLD) };
    f.render_widget(Paragraph::new(Line::from(Span::styled(fit(&title, w), primary))), Rect::new(0, 0, area.width, 1));

    let frame = session.draw();
    let lines: Vec<Line> = frame.runs().into_iter().map(|row| Line::from(row.into_iter().map(|(text, style)| Span::styled(text, cell_style(theme, &style, options))).collect::<Vec<_>>())).collect();
    let field = Rect::new(left as u16, 1, (session.width + 2) as u16, (session.height + 2) as u16);
    let mut block = Block::default().borders(Borders::ALL);
    block = match border_type(theme, project.unicode) {
        Some(kind) => block.border_type(kind),
        None => block.border_set(ASCII_BORDER),
    };
    if let Some(color) = role_color(theme, "border", options) {
        block = block.border_style(RStyle::default().fg(color));
    }
    f.render_widget(Paragraph::new(lines).block(block), field);

    let hint: Vec<String> = [("pause", "pause"), ("quit", "quit")].iter().filter_map(|(a, t)| key_for(session.binds(), a).map(|k| format!("{} {}", k, t))).collect();
    let hint_rect = Rect::new(0, (session.height + 3) as u16, area.width, 1);
    f.render_widget(Paragraph::new(Line::from(Span::styled(fit(&format!("{}{}", pad, hint.join("  ")), w), RStyle::default().add_modifier(Modifier::DIM)))), hint_rect);
}

fn restore(alt_screen: bool) {
    let _ = disable_raw_mode();
    let mut out = io::stdout();
    if alt_screen {
        let _ = execute!(out, LeaveAlternateScreen);
    }
    let _ = execute!(out, crossterm::cursor::Show);
}

fn event_loop<S>(session: &mut GameSession<S>, terminal: &mut Terminal<CrosstermBackend<io::Stdout>>, project: &Project, theme: &Theme, options: &ThemeOptions) -> io::Result<()> {
    let every = Duration::from_secs_f64(1.0 / session.def.tick_rate.max(0.001));
    let mut next = Instant::now() + every;
    let mut last = Instant::now();
    terminal.draw(|f| draw(f, session, project, theme, options))?;
    loop {
        let wait = next.saturating_duration_since(Instant::now());
        if event::poll(wait)? {
            loop {
                if let Event::Key(key) = event::read()? {
                    if key.kind != KeyEventKind::Release {
                        let name = key_name(&key).0;
                        let size = crossterm::terminal::size().unwrap_or((80, 24));
                        if too_small(session, size) {
                            if name == "ctrl+c" || Some(name.as_str()) == key_for(session.binds(), "quit") {
                                return Ok(());
                            }
                        } else {
                            session.press(&name);
                        }
                    }
                }
                if session.quit_code().is_some() || !event::poll(Duration::ZERO)? {
                    break;
                }
            }
            if session.quit_code().is_some() {
                return Ok(());
            }
            terminal.draw(|f| draw(f, session, project, theme, options))?;
        }
        if Instant::now() >= next {
            let now = Instant::now();
            let elapsed = now.duration_since(last).as_secs_f64();
            last = now;
            next = now + every;
            let size = crossterm::terminal::size().unwrap_or((80, 24));
            if !too_small(session, size) {
                let dt = session.step(elapsed);
                session.tick(dt);
            }
            if session.quit_code().is_some() {
                return Ok(());
            }
            terminal.draw(|f| draw(f, session, project, theme, options))?;
        }
    }
}

/// Plays the game in the terminal. Returns the exit code the game asked for.
pub fn run<S>(session: &mut GameSession<S>, project: &Project, theme: &Theme) -> io::Result<i32> {
    let alt = project.alt_screen;
    let options = ThemeOptions::from_env(project.color);
    let size = crossterm::terminal::size().unwrap_or((80, 24));
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        restore(alt);
        previous(info);
    }));
    enable_raw_mode()?;
    let mut stdout = io::stdout();
    if alt {
        execute!(stdout, EnterAlternateScreen)?;
    } else {
        // without the alternate screen the picture is drawn over the visible screen: push what is there into the scrollback first
        let _ = write!(stdout, "{}", "\r\n".repeat(size.1 as usize));
        let _ = execute!(stdout, crossterm::cursor::MoveTo(0, 0));
    }
    let mut terminal = match Terminal::new(CrosstermBackend::new(io::stdout())) {
        Ok(t) => t,
        Err(e) => {
            restore(alt);
            return Err(e);
        }
    };
    let result = event_loop(session, &mut terminal, project, theme, &options);
    if !alt {
        let bottom = terminal.get_frame().size().bottom().saturating_sub(1);
        let _ = terminal.set_cursor(0, bottom);
    }
    restore(alt);
    if !alt {
        println!();
    }
    result.map(|()| session.quit_code().unwrap_or(0))
}
