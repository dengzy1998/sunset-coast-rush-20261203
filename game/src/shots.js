// SUNSET COAST RUSH — autopilot + deterministic staged frames (?shot=).
// The autopilot thinks in lanes, not in dodge targets: it holds a persistent
// lane, switches only to a lane clear for a long way ahead, and brakes only
// where the bend demands it. Its target speed comes from the bend itself —
// centrifugal push grows with speed squared, so the holdable speed is solved
// from the curve, not read off a table.

import { MAX_SPEED, RACE, STEP, PLAYER_CARS, TRACKS } from './config.js';
import { createRandom } from './random.js';
import { buildTrack, findSegment, maxCurveAhead } from './track.js';
import { CENTRIFUGAL_K, STEER_RATE, createPlayer, playerTopSpeed, updatePlayer, EVENT_FINISH, EVENT_TIMEOUT } from './physics.js';
import { createField, placeFieldOnGrid, racePosition, updateField } from './rivals.js';
import { LANES } from './cars.js';
import { createParticles, spawnPopup, spawnConfetti } from './particles.js';

const LOOKAHEAD = 3200;
const LANE_CLEAR_FAR = 1200;
const LANE_CLEAR_NEAR = 2600;
const BLOCK_BRAKE = 300;

/**
 * Holdable speed ratio for a bend of |curve|: solve
 *   curve*K/grip * r^2 = steerAuthority(r) * margin
 * with steerAuthority(r) = STEER_RATE * (0.35 + 0.65 r). The quadratic gives
 * the fastest speed that still leaves steering authority to spare.
 */
export function holdableRatio(curve, grip) {
  const a = (Math.abs(curve) * CENTRIFUGAL_K) / grip;
  if (a <= 0.01) return 1;
  const margin = 0.92;
  const b = STEER_RATE * 0.65 * margin;
  const c = STEER_RATE * 0.35 * margin;
  const r = (b + Math.sqrt(b * b + 4 * a * c)) / (2 * a);
  return Math.max(0.3, Math.min(1, r));
}

function nearestInLane(field, player, laneOffset) {
  let best = null;
  let bestDz = Infinity;
  for (const car of [...field.rivals, ...field.cruisers]) {
    const dz = car.totalZ - player.totalZ;
    if (dz < 80 || dz > LANE_CLEAR_FAR) continue;
    if (Math.abs(car.offset - laneOffset) > 0.42) continue;
    if (dz < bestDz) {
      bestDz = dz;
      best = car;
    }
  }
  return { car: best, dz: bestDz };
}

/**
 * Drive the player. `pilot` is a persistent { lane } (0, 1 or 2) the caller
 * keeps between steps. Returns { accelerate(), brake(), steer() }.
 */
export function autopilotInput(player, track, field, pilot) {
  const top = playerTopSpeed(player);
  const curve = maxCurveAhead(track, player.z, LOOKAHEAD);
  const ratio = holdableRatio(curve, player.car.grip);
  let targetSpeed = top * ratio;

  const currentLane = LANES[pilot.lane];
  const ahead = nearestInLane(field, player, currentLane.offset);
  let followSpeed = null;
  let blockedNear = false;
  if (ahead.car && ahead.dz < LANE_CLEAR_NEAR) {
    let switched = false;
    for (let l = 0; l < LANES.length; l += 1) {
      if (l === pilot.lane) continue;
      const check = nearestInLane(field, player, LANES[l].offset);
      if (!check.car || check.dz > LANE_CLEAR_FAR) {
        pilot.lane = l;
        switched = true;
        break;
      }
    }
    if (!switched) {
      // No clear lane: match the car ahead's speed (never close on it).
      // Only hard-brake when it is right on the nose.
      if (ahead.dz < BLOCK_BRAKE) blockedNear = true;
      else followSpeed = ahead.car.speed;
    }
  }
  if (blockedNear) targetSpeed = Math.min(targetSpeed, top * 0.3);
  else if (followSpeed !== null) targetSpeed = Math.min(targetSpeed, followSpeed);

  const seg = findSegment(track.segments, track.trackLength, player.z);
  // Aim for the inside of the bend, but only a little: the lane geometry
  // itself is the clearance — a big inside offset eats the whole safety
  // margin to the car in the next lane.
  const inside = -Math.max(-0.12, Math.min(0.12, seg.curve * 0.03));
  const laneOffset = Math.max(-0.85, Math.min(0.85, LANES[pilot.lane].offset + inside));
  const steer = Math.max(-1, Math.min(1, (laneOffset - player.x) * 1.8));
  const wantBrake = blockedNear || player.speed > targetSpeed * 1.03;
  const wantAccel = !blockedNear && player.speed < targetSpeed;
  return {
    accelerate: () => wantAccel,
    brake: () => wantBrake,
    steer: () => steer,
  };
}

/** Run the autopilot until `stop` returns true; returns steps run. */
function runAutopilot(player, track, field, stop, maxSteps) {
  const pilot = { lane: 1 };
  const others = [...field.rivals, ...field.cruisers];
  let steps = 0;
  for (; steps < maxSteps; steps += 1) {
    const input = autopilotInput(player, track, field, pilot);
    const events = updatePlayer(player, STEP, input, track, others);
    updateField(field, STEP, player, track, playerTopSpeed(player));
    if (events & EVENT_TIMEOUT) player.lapTimeLeft = RACE.lapTimeLimit;
    if (stop(player, events, steps)) break;
  }
  return steps;
}

function baseState(track, player, field, phase) {
  return {
    phase,
    track,
    tracks: TRACKS,
    cars: PLAYER_CARS,
    selectedTrack: 0,
    selectedCar: 0,
    player,
    field,
    particles: createParticles(),
    raceTime: 0,
    countdownStep: 3,
    steer: 0,
    braking: false,
    bestTimes: {},
    isNewBest: false,
    demo: false,
  };
}

function freshRace(seed) {
  const track = buildTrack(TRACKS[0], createRandom(seed));
  const player = createPlayer(PLAYER_CARS[0]);
  const field = createField(track, createRandom(seed + 7), playerTopSpeed(player));
  placeFieldOnGrid(field, track.trackLength);
  return { track, player, field };
}

/**
 * Build a deterministic staged frame for ?shot=<kind>&seed=<n>.
 * kinds: start (title + demo race), grid (GO! on the grid), play (lap 2 on
 * a boost strip, TURBO! + DRIFT! showing), finish (real autopilot result).
 */
export function buildShotState(kind, seed) {
  const { track, player, field } = freshRace(seed);
  if (kind === 'grid') {
    const state = baseState(track, player, field, 'countdown');
    state.countdownStep = 0;
    state.raceTime = 0;
    return state;
  }
  if (kind === 'start') {
    runAutopilot(player, track, field, (_p, _e, steps) => steps >= 8 * 60, 8 * 60 + 10);
    const state = baseState(track, player, field, 'title');
    state.demo = true;
    state.raceTime = player.raceTime;
    return state;
  }
  if (kind === 'play') {
    runAutopilot(
      player,
      track,
      field,
      (p) => {
        const seg = findSegment(track.segments, track.trackLength, p.z);
        return p.lap === 2 && seg.boost && p.speed > playerTopSpeed(p) * 0.85;
      },
      60 * 300,
    );
    const state = baseState(track, player, field, 'race');
    state.raceTime = player.raceTime;
    state.steer = 0.8;
    player.callout = 'TURBO!';
    player.calloutTime = 5;
    const popup = spawnPopup(state.particles, 640, 268, 'DRIFT! +180', '#ffd23f');
    void popup;
    const driftPopup = state.particles.list[state.particles.list.length - 1];
    if (driftPopup) driftPopup.life = 5;
    return state;
  }
  // finish (and the default): a full autopilot race, honest result.
  runAutopilot(
    player,
    track,
    field,
    (_p, events) => (events & EVENT_FINISH) !== 0,
    60 * 400,
  );
  const position = racePosition(field, player, track.trackLength);
  player.finishPosition = position;
  player.won = position === 1;
  if (player.won) player.score += RACE.scoreWin;
  const state = baseState(track, player, field, 'finish');
  state.raceTime = player.raceTime;
  state.isNewBest = true;
  spawnConfetti(state.particles, 1280);
  return state;
}
