// SUNSET COAST RUSH — tuning constants and shared tables.
// The single place that knows the canvas size, the physics scale, the race
// format and the scoring. Track and car data live in track.js / cars.js and
// are re-exported here so the autopilot harness has one import to make.

import { TRACKS, SEGMENT_LENGTH } from './track.js';
import { CARS } from './cars.js';

export const WIDTH = 1280;
export const HEIGHT = 720;
export const STEP = 1 / 60;
export const DRAW_DISTANCE = 150;
export const CAMERA_HEIGHT = 1080;
export const CAMERA_DEPTH = 0.84;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const MAX_SPEED = 2100;
export const DISPLAY_TOP_KMH = 340;
export const ROAD_HALF = 1;
export { SEGMENT_LENGTH, TRACKS };

/** Race format: 3 laps, 8 racers, 6 cruisers per lap, checkpoint clock. */
export const RACE = {
  laps: 3,
  racers: 8,
  rivals: 7,
  cruisersPerLap: 6,
  lapTimeLimit: 75,
  lapBonusTime: 20,
  credits: 3,
  scoreOvertake: 100,
  scoreNearMiss: 25,
  scoreCruiser: 50,
  scoreCleanLap: 250,
  scoreLap: 500,
  scoreWin: 1000,
  scoreBoost: 25,
  maxDamage: 100,
};

export const PLAYER_CARS = [CARS.COMET_GT, CARS.FALCON_S, CARS.TERRIER];

/** World speed -> dashboard km/h. */
export function kmh(speed) {
  return Math.round((speed / MAX_SPEED) * DISPLAY_TOP_KMH);
}

/** Seconds -> "M:SS.cc". */
export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.--';
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const secs = total - minutes * 60;
  const whole = Math.floor(secs);
  const hundredths = Math.floor((secs - whole) * 100);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

/** Seconds -> "SS.s" countdown-style clock. */
export function formatClock(seconds) {
  if (!Number.isFinite(seconds)) return '--.-';
  return `${Math.max(0, seconds).toFixed(1)}s`;
}
