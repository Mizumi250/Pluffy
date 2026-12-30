// Generated support code: runs a game's init, update and draw. No terminal in here.
#![allow(dead_code)]

use std::path::PathBuf;

use crate::runtime::Json;

use super::frame::Frame;
use super::keys::{action_of, bindings, normalize_key};
use super::rng::{pick_seed, Rng};
use super::types::Keymap;

/// The loop block of the tatemono.
pub struct LoopDef {
    pub name: &'static str,
    pub tick_rate: f64,
    /// "full" or "diff".
    pub render: &'static str,
    pub size: Option<(u16, u16)>,
    /// With `input: poll` only the latest key is passed to `update`.
    pub poll: bool,
    pub seed: Option<u32>,
    pub pause_key: Option<&'static str>,
    pub save_file: Option<&'static str>,
    pub fixed_timestep: bool,
}

/// The keys pressed since the last update.
pub struct Input {
    /// Key names such as "up", "space", "a", in the order they were pressed.
    pub keys: Vec<String>,
    /// The keymap actions those keys are bound to (up, down, restart...). quit and pause are handled for you.
    pub actions: Vec<String>,
}

impl Input {
    pub fn has(&self, action: &str) -> bool {
        self.actions.iter().any(|a| a == action)
    }
    pub fn pressed(&self, key: &str) -> bool {
        self.keys.iter().any(|k| k == key)
    }
}

/// What a game can use: the playfield size, random numbers from the loop's seed, saving, and a way to quit.
pub struct Api {
    /// The playfield, in cells.
    pub width: i32,
    pub height: i32,
    /// How many updates have run.
    pub ticks: u64,
    rng: Rng,
    quit_code: Option<i32>,
    save_path: Option<PathBuf>,
    name: &'static str,
}

impl Api {
    /// An api of its own, for testing a game's functions without a session. `save` is the file `save` and `load` use, if any.
    pub fn new(width: i32, height: i32, seed: u32, save: Option<PathBuf>) -> Api {
        Api { width, height, ticks: 0, rng: Rng::new(seed), quit_code: None, save_path: save, name: "test" }
    }
    /// A number in [0, 1), from the loop's seed.
    pub fn random(&mut self) -> f64 {
        self.rng.next()
    }
    /// Ends the game with an exit code.
    pub fn quit(&mut self, code: i32) {
        self.quit_code = Some(code);
    }
    /// Keeps a value in the loop's save_file. Panics when the loop has none.
    pub fn save(&mut self, value: &Json) {
        let Some(path) = &self.save_path else { panic!("the loop \"{}\" has no save_file, so there is nowhere to save", self.name) };
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = std::fs::write(path, value.compact());
    }
    /// Reads the saved value back: None before the first save. Panics when the loop has no save_file.
    pub fn load(&self) -> Option<Json> {
        let Some(path) = &self.save_path else { panic!("the loop \"{}\" has no save_file, so there is nothing to load", self.name) };
        let text = std::fs::read_to_string(path).ok()?;
        Json::parse(&text).ok()
    }
}

/// Where the saved state lives: <BINARY>_DATA_DIR, or the same data folder the data files use.
pub fn save_path(binary: &str, file: &str) -> PathBuf {
    let prefix: String = binary.to_uppercase().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { '_' }).collect();
    let home = || std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from).unwrap_or_else(|| PathBuf::from("."));
    let dir = if let Some(d) = std::env::var_os(format!("{}_DATA_DIR", prefix)).filter(|d| !d.is_empty()) {
        let d = PathBuf::from(d);
        if d.is_absolute() { d } else { std::env::current_dir().unwrap_or_default().join(d) }
    } else if cfg!(windows) {
        std::env::var_os("APPDATA").map(PathBuf::from).unwrap_or_else(|| home().join("AppData").join("Roaming")).join(binary)
    } else {
        std::env::var_os("XDG_DATA_HOME").map(PathBuf::from).unwrap_or_else(|| home().join(".local").join("share")).join(binary)
    };
    dir.join(file)
}

pub struct GameSession<S> {
    pub def: &'static LoopDef,
    pub state: S,
    pub api: Api,
    pub width: i32,
    pub height: i32,
    pub ascii: bool,
    pub paused: bool,
    update: fn(&mut S, &Input, f64, &mut Api),
    draw_fn: fn(&S, &mut Frame),
    binds: Vec<(String, String)>,
    pause_key: Option<String>,
    queued: Vec<(String, Option<String>)>,
}

impl<S> GameSession<S> {
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        def: &'static LoopDef,
        binary: &str,
        keymaps: &[Keymap],
        width: i32,
        height: i32,
        ascii: bool,
        init: fn(&mut Api) -> S,
        update: fn(&mut S, &Input, f64, &mut Api),
        draw_fn: fn(&S, &mut Frame),
    ) -> GameSession<S> {
        let (width, height) = (width.max(1), height.max(1));
        let mut api = Api {
            width,
            height,
            ticks: 0,
            rng: Rng::new(pick_seed(def.seed)),
            quit_code: None,
            save_path: def.save_file.map(|f| save_path(binary, f)),
            name: def.name,
        };
        let state = init(&mut api);
        GameSession {
            def,
            state,
            api,
            width,
            height,
            ascii,
            paused: false,
            update,
            draw_fn,
            binds: bindings(keymaps, &[def.name, "global"]),
            pause_key: def.pause_key.map(normalize_key),
            queued: Vec::new(),
        }
    }

    /// None while the game is running.
    pub fn quit_code(&self) -> Option<i32> {
        self.api.quit_code
    }

    pub fn binds(&self) -> &[(String, String)] {
        &self.binds
    }

    /// A key was pressed. quit and pause act at once, everything else waits for the next update.
    pub fn press(&mut self, key: &str) {
        if self.api.quit_code.is_some() {
            return;
        }
        let action = action_of(&self.binds, key).map(|a| a.to_string());
        if action.as_deref() == Some("quit") {
            self.api.quit_code = Some(0);
            return;
        }
        if action.as_deref() == Some("pause") || self.pause_key.as_deref() == Some(key) {
            self.paused = !self.paused;
            return;
        }
        if !self.paused {
            self.queued.push((key.to_string(), action));
        }
    }

    /// One update. dt is in seconds. Nothing happens while paused or after quit.
    pub fn tick(&mut self, dt: f64) {
        if self.paused || self.api.quit_code.is_some() {
            return;
        }
        let mut taken = std::mem::take(&mut self.queued);
        if self.def.poll && taken.len() > 1 {
            taken = taken.split_off(taken.len() - 1);
        }
        let input = Input { keys: taken.iter().map(|(k, _)| k.clone()).collect(), actions: taken.iter().filter_map(|(_, a)| a.clone()).collect() };
        self.api.ticks += 1;
        (self.update)(&mut self.state, &input, dt, &mut self.api);
    }

    /// The time to hand to update: fixed, or the real elapsed time with a ceiling so a stall does not skip ahead.
    pub fn step(&self, elapsed_seconds: f64) -> f64 {
        if self.def.fixed_timestep {
            return 1.0 / self.def.tick_rate;
        }
        elapsed_seconds.clamp(0.0, 0.25)
    }

    /// The current picture. While paused it says so.
    pub fn draw(&self) -> Frame {
        let mut frame = Frame::new(self.width, self.height, self.ascii);
        (self.draw_fn)(&self.state, &mut frame);
        if self.paused {
            frame.center(self.height / 2, " PAUSED ", super::frame::Style::NONE.inverse());
        }
        frame
    }
}
