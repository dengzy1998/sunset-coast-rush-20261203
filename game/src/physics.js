// SUNSET COAST RUSH — player physics.
// Fixed 1/60 steps. Corner speed is set by the bend: centrifugal push grows
// with speed squared, so the only way to hold a hairpin is to arrive slow.
// Off the road the car drags hard; boost strips surge; drift banks points.

import { MAX_SPEED, RACE, ROAD_HALF } from './config.js';
import { findSegment } from './track.js';

/** How hard a bend shoves the car sideways at full speed (per second). */
export const CENTRIFUGAL_K = 0.55;
/** Lateral speed at full throttle, in road half-widths per second. */
export const STEER_RATE = 2.4;
/** Off-road top speed as a fraction of the car's top speed. */
export const OFFROAD_MAX_RATIO = 0.38;

export const EVENT_COLLISION = 1;
export const EVENT_FINISH = 2;
export const EVENT_TIMEOUT = 4;
export const EVENT_LAP = 8;
export const EVENT_OVERTAKE = 16;
export const EVENT_NEARMISS = 32;
export const EVENT_CRUISER = 64;
export const EVENT_BOOST = 128;

const COLLIDE_DZ = 130;
const COLLIDE_DX = 0.38;
const NEARMISS_DZ = 170;
const NEARMISS_DX_MIN = 0.38;
const NEARMISS_DX_MAX = 0.85;

/** A fresh player on the start line of `car`. */
export function createPlayer(car) {
  return {
    car,
    x: 0,
    z: 0,
    totalZ: 0,
    speed: 0,
    lap: 1,
    lapTime: 0,
    raceTime: 0,
    bestLap: null,
    lapTimeLeft: RACE.lapTimeLimit,
    credits: RACE.credits,
    damage: 0,
    score: 0,
    overtakes: 0,
    nearMisses: 0,
    cruiserPasses: 0,
    cleanLaps: 0,
    lapClean: true,
    offRoad: false,
    offRoadTime: 0,
    spin: 0,
    invulnerable: 0,
    driftTime: 0,
    driftBanked: 0,
    boost: false,
    boostTime: 0,
    callout: '',
    calloutTime: 0,
    finished: false,
    finishTime: null,
    finishPosition: 0,
    won: false,
    prevBoost: false,
    prevLap: 1,
    prevDzById: new Map(),
    nearMissedIds: new Set(),
  };
}

export function playerTopSpeed(player) {
  const damageFactor = 1 - (player.damage / RACE.maxDamage) * 0.1;
  return MAX_SPEED * player.car.topSpeed * damageFactor;
}

function setCallout(player, text, seconds) {
  player.callout = text;
  player.calloutTime = seconds;
}

/**
 * One fixed step. `input` answers accelerate()/brake()/steer(); `others`
 * are the cars that can be hit or passed (rivals + cruisers), each with
 * totalZ, offset and id. Returns an event bitmask.
 */
export function updatePlayer(player, dt, input, track, others) {
  let events = 0;
  if (player.finished) return events;
  const top = playerTopSpeed(player);
  const seg = findSegment(track.segments, track.trackLength, player.z);
  const speedRatio = player.speed / MAX_SPEED;

  player.raceTime += dt;
  player.lapTime += dt;
  player.lapTimeLeft -= dt;
  if (player.calloutTime > 0) player.calloutTime -= dt;
  if (player.boostTime > 0) player.boostTime -= dt;
  if (player.invulnerable > 0) player.invulnerable -= dt;

  if (player.lapTimeLeft <= 0) {
    if (player.credits > 0) {
      player.credits -= 1;
      player.totalZ = (player.lap - 1) * track.trackLength;
      player.z = player.totalZ % track.trackLength;
      player.x = 0;
      player.speed = 0;
      player.lapTime = 0;
      player.lapTimeLeft = RACE.lapTimeLimit;
      player.lapClean = false;
      player.spin = 0;
      setCallout(player, 'CREDIT USED — BACK TO THE LAP LINE', 2.0);
      return EVENT_TIMEOUT;
    }
    player.finished = true;
    player.finishTime = player.raceTime;
    player.finishPosition = 8;
    setCallout(player, 'OUT OF TIME', 3.0);
    return EVENT_TIMEOUT | EVENT_FINISH;
  }

  const steer = input.steer ? input.steer() : 0;
  if (player.spin > 0) {
    player.spin -= dt;
    player.speed = Math.max(0, player.speed - MAX_SPEED * 0.5 * dt);
  } else {
    if (input.accelerate()) player.speed += MAX_SPEED * 0.62 * player.car.accel * dt;
    if (input.brake()) player.speed -= MAX_SPEED * 1.15 * dt;
    if (!input.accelerate() && !input.brake()) player.speed -= MAX_SPEED * 0.2 * dt;
    const steerAuthority = 0.35 + 0.65 * Math.min(1, speedRatio);
    player.x += steer * STEER_RATE * steerAuthority * dt;
    // Centrifugal push: grows with speed squared, eased by grip.
    player.x += (seg.curve * speedRatio * speedRatio * CENTRIFUGAL_K * dt) / player.car.grip;
  }

  const onBoost = seg.boost;
  player.boost = onBoost && player.speed > MAX_SPEED * 0.45;
  if (player.boost) {
    player.speed += MAX_SPEED * 0.5 * dt;
    if (!player.prevBoost) {
      player.score += RACE.scoreBoost;
      player.boostTime = 1.2;
      setCallout(player, 'TURBO!', 1.2);
      events |= EVENT_BOOST;
    }
  }
  player.prevBoost = onBoost;

  const topCap = player.boost ? top * 1.22 : top;
  if (player.speed > topCap) player.speed = topCap;
  if (player.speed < 0) player.speed = 0;

  player.offRoad = Math.abs(player.x) > ROAD_HALF + 0.05;
  if (player.offRoad) {
    player.offRoadTime += dt;
    player.lapClean = false;
    player.speed -= MAX_SPEED * 0.9 * dt;
    const cap = MAX_SPEED * OFFROAD_MAX_RATIO;
    if (player.speed > cap) player.speed = cap;
  }
  if (player.speed < 0) player.speed = 0;

  const drifting =
    Math.abs(steer) > 0.7 && speedRatio > 0.6 && Math.abs(seg.curve) > 0.5 && !player.offRoad && player.spin <= 0;
  if (drifting) {
    player.driftTime += dt;
    setCallout(player, 'DRIFT!', 0.4);
  } else if (player.driftTime > 0.4) {
    const banked = Math.round(player.driftTime * 120);
    player.score += banked;
    player.driftBanked += banked;
    setCallout(player, `DRIFT! +${banked}`, 1.0);
    player.driftTime = 0;
  } else {
    player.driftTime = 0;
  }

  // --- Move along the lap, then detect the lap line. ---
  player.totalZ += player.speed * dt;
  player.z = ((player.totalZ % track.trackLength) + track.trackLength) % track.trackLength;

  const crossedLap = player.totalZ >= player.lap * track.trackLength;
  if (crossedLap) {
    const lapTime = player.lapTime;
    if (player.bestLap === null || lapTime < player.bestLap) player.bestLap = lapTime;
    player.score += RACE.scoreLap;
    if (player.lapClean) {
      player.score += RACE.scoreCleanLap;
      player.cleanLaps += 1;
    }
    player.lap += 1;
    player.lapTime = 0;
    player.lapTimeLeft += RACE.lapBonusTime;
    player.lapClean = true;
    events |= EVENT_LAP;
    if (player.lap > RACE.laps) {
      player.finished = true;
      player.finishTime = player.raceTime;
      setCallout(player, 'FINISH!', 3.0);
      return events | EVENT_FINISH;
    }
  }

  // --- Traffic: collisions, near misses, overtakes, cruiser passes. ---
  for (const other of others) {
    const dz = other.totalZ - player.totalZ;
    const dx = Math.abs(other.offset - player.x);
    const prevDz = player.prevDzById.get(other.id);
    if (prevDz !== undefined && prevDz > 0 && dz < 0) {
      if (other.kind === 'cruiser') {
        player.score += RACE.scoreCruiser;
        player.cruiserPasses += 1;
        events |= EVENT_CRUISER;
      } else {
        player.score += RACE.scoreOvertake;
        player.overtakes += 1;
        events |= EVENT_OVERTAKE;
        setCallout(player, `OVERTAKE! +${RACE.scoreOvertake}`, 1.0);
      }
    }
    if (Math.abs(dz) < COLLIDE_DZ && dx < COLLIDE_DX && player.spin <= 0 && player.invulnerable <= 0) {
      player.speed *= 0.7;
      player.damage = Math.min(RACE.maxDamage, player.damage + 6);
      player.spin = 0.35;
      player.invulnerable = 1.0;
      player.lapClean = false;
      player.x += player.x < other.offset ? -0.15 : 0.15;
      events |= EVENT_COLLISION;
      setCallout(player, 'HIT!', 0.8);
    } else if (
      Math.abs(dz) < NEARMISS_DZ &&
      dx >= NEARMISS_DX_MIN &&
      dx < NEARMISS_DX_MAX &&
      !player.nearMissedIds.has(other.id)
    ) {
      player.nearMissedIds.add(other.id);
      player.score += RACE.scoreNearMiss;
      player.nearMisses += 1;
      events |= EVENT_NEARMISS;
      setCallout(player, `NEAR MISS! +${RACE.scoreNearMiss}`, 0.9);
    }
    if (Math.abs(dz) > 600) player.nearMissedIds.delete(other.id);
    player.prevDzById.set(other.id, dz);
  }
  return events;
}
