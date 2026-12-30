/* @arkzen:meta
name: term-rs-snake
version: 1.0.0
description: Snake in the terminal (Rust)
auth: false
*/

/* @arkzen:term:project
name: rssnake
binary: rssnake
mode: tui
runtimes: [rs]
title: Snake
alt_screen: true
color: 16
*/

/* @arkzen:term:runtime:rs
framework: ratatui
*/

/* @arkzen:term:theme
roles:
  success: green
  error: red
  muted: gray
fallback:
  success: green
  error: red
*/

/* @arkzen:term:keymap
actions:
  up: [up, w]
  down: [down, s]
  left: [left, a]
  right: [right, d]
  pause: [p]
  restart: [r]
  quit: [q, ctrl+c]
*/

/* @arkzen:term:loop:snake
tick_rate: 12
render: diff
size:
  width: 30
  height: 12
input: events
seed: 42
save_file: best.json
fixed_timestep: true
*/

/* @arkzen:term:view:rs:snake
kind: loop
*/
use crate::runtime::Json;
use crate::tui::frame::{Frame, Style};
use crate::tui::game_core::{Api, Input};

pub struct State {
    pub snake: Vec<(i32, i32)>,
    pub dir: &'static str,
    pub food: (i32, i32),
    pub score: i64,
    pub best: i64,
    pub over: bool,
}

fn delta(dir: &str) -> (i32, i32) {
    match dir {
        "up" => (0, -1),
        "down" => (0, 1),
        "left" => (-1, 0),
        _ => (1, 0),
    }
}

fn place(snake: &[(i32, i32)], api: &mut Api) -> (i32, i32) {
    for _ in 0..200 {
        let food = ((api.random() * api.width as f64) as i32, 1 + (api.random() * (api.height - 1) as f64) as i32);
        if !snake.contains(&food) {
            return food;
        }
    }
    (0, 1)
}

pub fn init(api: &mut Api) -> State {
    let (x, y) = (api.width / 2, api.height / 2);
    let snake = vec![(x, y), (x - 1, y), (x - 2, y)];
    let best = api.load().map(|j| j.get("best").map(|b| b.i64()).unwrap_or(0)).unwrap_or(0);
    let food = place(&snake, api);
    State { snake, dir: "right", food, score: 0, best, over: false }
}

pub fn update(state: &mut State, input: &Input, _dt: f64, api: &mut Api) {
    if state.over {
        if input.has("restart") {
            *state = init(api);
        }
        return;
    }
    let mut dir = state.dir;
    for action in &input.actions {
        let next = match action.as_str() {
            "up" => "up",
            "down" => "down",
            "left" => "left",
            "right" => "right",
            _ => continue,
        };
        let (a, b) = (delta(next), delta(dir));
        if !(a.0 == -b.0 && a.1 == -b.1) {
            dir = next;
        }
    }
    let d = delta(dir);
    let head = (state.snake[0].0 + d.0, state.snake[0].1 + d.1);
    let eats = head == state.food;
    let body: Vec<(i32, i32)> = if eats { state.snake.clone() } else { state.snake[..state.snake.len() - 1].to_vec() };
    let hit = head.0 < 0 || head.1 < 1 || head.0 >= api.width || head.1 >= api.height || body.contains(&head);
    state.dir = dir;
    if hit {
        if state.score > state.best {
            api.save(&Json::object(vec![("best", state.score.into())]));
        }
        state.best = state.best.max(state.score);
        state.over = true;
        return;
    }
    let mut snake = vec![head];
    snake.extend(body);
    state.snake = snake;
    if eats {
        state.score += 1;
        state.food = place(&state.snake, api);
    }
}

pub fn draw(state: &State, frame: &mut Frame) {
    frame.text(0, 0, &format!("Score {}  Best {}", state.score, state.best), Style::NONE.color("muted"));
    frame.put(state.food.0, state.food.1, '*', Style::NONE.color("error").bold());
    for (i, s) in state.snake.iter().enumerate() {
        frame.put(s.0, s.1, if i == 0 { '@' } else { 'o' }, Style::NONE.color("success"));
    }
    if state.over {
        frame.center(frame.height / 2 - 1, " GAME OVER ", Style::NONE.inverse());
        frame.center(frame.height / 2 + 1, "press r to restart", Style::NONE.color("muted"));
    }
}
/* @arkzen:term:view:rs:snake:end */

/* @arkzen:term:test:rs:rules */
use rssnake::runtime::Json;
use rssnake::tui::frame::Frame;
use rssnake::tui::game_core::{Api, Input};
use rssnake::views::snake::{draw, init, update};

fn input(keys: &[&str], actions: &[&str]) -> Input {
    Input { keys: keys.iter().map(|k| k.to_string()).collect(), actions: actions.iter().map(|a| a.to_string()).collect() }
}

fn api() -> Api {
    Api::new(30, 12, 42, Some(std::env::temp_dir().join(format!("rssnake-test-{}-{:?}.json", std::process::id(), std::thread::current().id()))))
}

#[test]
fn the_snake_starts_in_the_middle_going_right() {
    let state = init(&mut api());
    assert_eq!(state.snake, vec![(15, 6), (14, 6), (13, 6)]);
    assert_eq!(state.dir, "right");
    assert!(state.score == 0 && !state.over);
}

#[test]
fn eating_grows_the_snake_and_scores() {
    let mut a = api();
    let mut state = init(&mut a);
    state.food = (16, 6);
    update(&mut state, &input(&[], &[]), 0.1, &mut a);
    assert_eq!(state.score, 1);
    assert_eq!(state.snake.len(), 4);
}

#[test]
fn turning_back_on_itself_is_ignored() {
    let mut a = api();
    let mut state = init(&mut a);
    update(&mut state, &input(&["left"], &["left"]), 0.1, &mut a);
    assert_eq!(state.dir, "right");
}

#[test]
fn hitting_a_wall_ends_the_game_and_keeps_the_best_score() {
    let mut a = api();
    let mut state = init(&mut a);
    state.score = 4;
    state.snake[0].0 = 29;
    update(&mut state, &input(&[], &[]), 0.1, &mut a);
    assert!(state.over);
    assert_eq!(state.best, 4);
    assert_eq!(a.load().unwrap().get("best").map(|b| b.i64()), Some(4));
    let _: Json = a.load().unwrap();
}

#[test]
fn the_picture_shows_the_snake_and_the_food() {
    let mut a = api();
    let mut frame = Frame::new(30, 12, false);
    draw(&init(&mut a), &mut frame);
    assert_eq!(frame.at(15, 6).unwrap().0, '@');
    assert_eq!(frame.at(14, 6).unwrap().0, 'o');
    assert!(frame.lines()[0].starts_with("Score 0  Best"));
}

#[test]
fn restart_after_the_game_is_over_starts_again() {
    let mut a = api();
    let mut state = init(&mut a);
    state.over = true;
    state.score = 3;
    update(&mut state, &input(&[], &[]), 0.1, &mut a);
    assert!(state.over, "nothing happens without the key");
    update(&mut state, &input(&["r"], &["restart"]), 0.1, &mut a);
    assert!(!state.over && state.score == 0);
}
/* @arkzen:term:test:rs:rules:end */
