// Generated support code: a seeded random number generator, so a game can be replayed.
//
// It is the same generator the TypeScript and Python programs use (mulberry32), so one seed gives one sequence in all three.
#![allow(dead_code)]

pub struct Rng {
    state: u32,
}

impl Rng {
    pub fn new(seed: u32) -> Rng {
        Rng { state: seed }
    }

    /// A number in [0, 1). The same seed always gives the same numbers.
    pub fn next(&mut self) -> f64 {
        self.state = self.state.wrapping_add(0x6D2B_79F5);
        let mut t = self.state;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        f64::from(t ^ (t >> 14)) / 4_294_967_296.0
    }
}

/// The seed of a loop block: a number is used as it is, and no number ("random") picks one from the clock and the process.
pub fn pick_seed(seed: Option<u32>) -> u32 {
    if let Some(n) = seed {
        return n;
    }
    let nanos = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    (nanos as u32) ^ ((nanos >> 32) as u32) ^ std::process::id().wrapping_mul(2_654_435_761)
}
