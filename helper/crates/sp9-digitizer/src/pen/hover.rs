// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Joonhoe Kim
//! Hover-only position smoothing. Coordinates are millimeters, time is the sensor clock.

use super::lock::LockStage;
use crate::config::LockConfig;
use std::f64::consts::TAU;

const MAX_INTERVAL_US: u32 = 20_000;
const MIN_CUTOFF_HZ: f64 = 4.0;
const VELOCITY_CUTOFF_HZ: f64 = 1.0;
const SPEED_GAIN: f64 = 0.5;

#[derive(Clone, Debug)]
pub struct HoverStage {
    past: Option<(u32, f64, f64)>,
    velocity: (f64, f64),
    position: (f64, f64),
    lock: LockStage,
}

impl Default for HoverStage {
    fn default() -> Self {
        Self::new()
    }
}

impl HoverStage {
    pub fn new() -> Self {
        Self { past: None, velocity: (0.0, 0.0), position: (0.0, 0.0), lock: LockStage::new(&LockConfig::default()) }
    }

    pub fn apply(&mut self, time_us: u32, x: f64, y: f64) -> (f64, f64) {
        let previous = self.past;
        self.past = Some((time_us, x, y));
        let interval = previous.and_then(|(t, px, py)| {
            let elapsed = time_us.wrapping_sub(t);
            (elapsed > 0 && elapsed <= MAX_INTERVAL_US).then_some((f64::from(elapsed) / 1e6, px, py))
        });
        let Some((dt, px, py)) = interval else {
            self.velocity = (0.0, 0.0);
            self.position = (x, y);
            self.lock.reset();
            return self.lock.apply(x, y, true);
        };

        let gain = alpha(dt, VELOCITY_CUTOFF_HZ);
        self.velocity.0 += gain * ((x - px) / dt - self.velocity.0);
        self.velocity.1 += gain * ((y - py) / dt - self.velocity.1);
        let cutoff = MIN_CUTOFF_HZ + SPEED_GAIN * self.velocity.0.hypot(self.velocity.1);
        let gain = alpha(dt, cutoff);
        self.position.0 += gain * (x - self.position.0);
        self.position.1 += gain * (y - self.position.1);
        self.lock.apply(self.position.0, self.position.1, true)
    }

    pub fn reset(&mut self) {
        self.past = None;
        self.lock.reset();
    }
}

fn alpha(dt: f64, cutoff: f64) -> f64 {
    let scaled = TAU * cutoff * dt;
    scaled / (1.0 + scaled)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn holds_a_fixed_pen_with_measurement_noise() {
        let mut h = HoverStage::new();
        let mut positions = Vec::new();
        for i in 0..200 {
            let noise = if i % 2 == 0 { 0.1 } else { -0.1 };
            positions.push(h.apply(i * 7500, 20.0 + noise, 30.0 - noise));
        }
        assert!(positions[100..].iter().all(|p| *p == positions[100]));
        assert!((positions[100].0 - 20.0).abs() < 0.05);
    }

    #[test]
    fn follows_deliberate_motion_without_staying_locked() {
        let mut h = HoverStage::new();
        let mut last = (0.0, 0.0);
        for i in 0..100 {
            let x = f64::from(i) * 0.75;
            last = h.apply(i * 7500, x, 30.0);
            if i > 10 {
                assert!((0.0..1.0).contains(&(x - last.0)), "{i}: {x} {last:?}");
            }
        }
        assert!(last.0 > 73.0);
    }

    #[test]
    fn gaps_resets_and_clock_wrap_do_not_drag_old_positions() {
        let mut h = HoverStage::new();
        assert_eq!(h.apply(u32::MAX - 10_000, 10.0, 20.0), (10.0, 20.0));
        assert_eq!(h.apply(u32::MAX - 2500, 10.0, 20.0), (10.0, 20.0));
        assert_eq!(h.apply(4999, 10.0, 20.0), (10.0, 20.0));
        assert_eq!(h.apply(35_000, 50.0, 60.0), (50.0, 60.0));
        assert_eq!(h.apply(35_000, 70.0, 80.0), (70.0, 80.0));
        h.reset();
        assert_eq!(h.apply(42_500, 20.0, 30.0), (20.0, 30.0));
    }
}
