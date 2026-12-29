// Generated support code: starts the terminal program, or prints the data when there is no terminal.
use std::io::{self, IsTerminal, Write};
use std::time::Duration;

use crossterm::event::{self, Event, KeyEventKind};
use crossterm::execute;
use crossterm::terminal::{disable_raw_mode, enable_raw_mode, EnterAlternateScreen, LeaveAlternateScreen};
use ratatui::backend::CrosstermBackend;
use ratatui::Terminal;

use crate::data::*;
use crate::runtime::*;

use super::app::App;
use super::defs;

fn open_stores() -> std::result::Result<Vec<Store>, String> {
    let project = defs::project();
    defs::datas().into_iter().map(|def| {
        let dir = data_dir(project.binary, def.location);
        Store::open(def, dir).map_err(|e| e.to_string())
    }).collect()
}

/// With no terminal there is nothing to draw on, so print what the first screen would list.
fn print_plain(stores: &[Store]) -> i32 {
    let screens = defs::screens();
    let mut printed = false;
    let mut out = String::new();
    for pane in &screens[0].panes {
        let Some(name) = pane.data else { continue };
        if pane.widget != "table" && pane.widget != "list" {
            continue;
        }
        let Some(store) = stores.iter().find(|s| s.def.name == name) else { continue };
        let fields: Vec<&Field> = if pane.columns.is_empty() { store.def.fields.iter().collect() } else { pane.columns.iter().filter_map(|c| store.def.fields.iter().find(|f| f.name == *c)).collect() };
        let rows: Vec<Json> = store
            .find("", None)
            .iter()
            .map(|r| Json::Object(fields.iter().map(|f| (label(f).to_string(), Json::Str(r.get(f.name).map(|v| show(f, v)).unwrap_or_default()))).collect()))
            .collect();
        let labels: Vec<&str> = fields.iter().map(|f| label(f)).collect();
        let table = format_table(&rows, Some(&labels));
        out.push_str(if table.is_empty() { "(no records)\n" } else { &table });
        printed = true;
    }
    if !printed {
        eprintln!("{} needs a terminal to show its screens", defs::project().binary);
        return 1;
    }
    let _ = io::stdout().write_all(out.as_bytes());
    0
}

fn restore(alt_screen: bool) {
    let _ = disable_raw_mode();
    let mut out = io::stdout();
    if alt_screen {
        let _ = execute!(out, LeaveAlternateScreen);
    }
    let _ = execute!(out, crossterm::cursor::Show);
}

fn event_loop(app: &mut App, terminal: &mut Terminal<CrosstermBackend<io::Stdout>>) -> io::Result<()> {
    loop {
        terminal.draw(|f| app.draw(f))?;
        if app.quit {
            return Ok(());
        }
        let wait = app.next_tick().unwrap_or(Duration::from_secs(3600));
        if !event::poll(wait)? {
            app.tick();
            continue;
        }
        // take every key that is already waiting before drawing, so pasted text costs one picture
        loop {
            match event::read()? {
                Event::Key(key) if key.kind != KeyEventKind::Release => app.on_key(&key),
                _ => {}
            }
            if app.quit || !event::poll(Duration::ZERO)? {
                break;
            }
        }
    }
}

fn run_terminal(stores: Vec<Store>) -> io::Result<()> {
    let project = defs::project();
    let alt = project.alt_screen;
    let size = crossterm::terminal::size().unwrap_or((80, 24));
    let mut app = App::new(project, defs::theme(), defs::keymaps(), defs::screens(), stores, size);

    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        restore(alt);
        previous(info);
    }));

    enable_raw_mode()?;
    let mut stdout = io::stdout();
    if alt {
        execute!(stdout, EnterAlternateScreen)?;
    }
    if !alt {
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
    let result = event_loop(&mut app, &mut terminal);
    if !alt {
        let bottom = terminal.get_frame().size().bottom().saturating_sub(1);
        let _ = terminal.set_cursor(0, bottom);
    }
    restore(alt);
    if !alt {
        println!();
    }
    result
}

/// Opens the terminal UI.
pub fn run_tui() -> i32 {
    let stores = match open_stores() {
        Ok(s) => s,
        Err(e) => {
            eprintln!("error: {}", e);
            return 1;
        }
    };
    if !(io::stdout().is_terminal() && io::stdin().is_terminal()) {
        return print_plain(&stores);
    }
    match run_terminal(stores) {
        Ok(()) => 0,
        Err(e) => {
            eprintln!("error: {}", e);
            1
        }
    }
}
