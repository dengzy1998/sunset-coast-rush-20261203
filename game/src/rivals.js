// SUNSET COAST RUSH — the field: 7 rivals + cruiser traffic.
// Rivals brake for bends (a bend factor on their target speed) and rubber-band
// gently so the field stays close for all 3 laps. Cruisers are spread around
// the lap at build time — (j+1) x trackLength/7 per lap — and never re-seeded,
// so the start line is never a wall of slow cars and two runs stay identical.

import { MAX_SPEED, RACE } from './config.js';
import { RIVALS, CRUISER_COLORS, LANES } from './cars.js';
import { findSegment } from './track.js';

/** Build the field. `rng` is the race RNG; cruisers are spread, not stacked. */
export function createField(track, rng, playerTop) {
  const rivals = RIVALS.map((def, i) => ({
    kind: 'rival',
    id: `rival-${i}`,
    name: def.name,
    color: def.color,
    dark: def.dark,
    skill: def.skill,
    totalZ: 0,
    z: 0,
    offset: rng.pick(LANES).offset,
    laneOffset: rng.pick(LANES).offset,
    speed: 0,
    phase: rng.next() * Math.PI * 2,
  }));
  const cruisers = [];
  const lapLen = track.trackLength;
  for (let lap = 0; lap < RACE.laps; lap += 1) {
    for (let j = 0; j < RACE.cruisersPerLap; j += 1) {
      cruisers.push({
        kind: 'cruiser',
        id: `cruiser-${lap}-${j}`,
        name: 'CRUISER',
        color: CRUISER_COLORS[(lap * RACE.cruisersPerLap + j) % CRUISER_COLORS.length],
        dark: '#3a3f4a',
        totalZ: lap * lapLen + ((j + 1) * lapLen) / (RACE.cruisersPerLap + 1),
        z: 0,
        offset: rng.pick(LANES).offset,
        speed: playerTop * 0.4 * rng.range(0.94, 1.06),
      });
    }
  }
  for (const car of [...rivals, ...cruisers]) {
    car.z = ((car.totalZ % lapLen) + lapLen) % lapLen;
  }
  return { rivals, cruisers, rng };
}

/** Place the rivals on the grid ahead of the player, staggered two abreast. */
export function placeFieldOnGrid(field, trackLength) {
  field.rivals.forEach((rival, i) => {
    rival.totalZ = 500 + i * 350;
    rival.z = rival.totalZ % trackLength;
    rival.offset = i % 2 === 0 ? -0.55 : 0.55;
    rival.laneOffset = rival.offset;
    rival.speed = 0;
  });
}

/** 1-based race position of the player among the rivals. */
export function racePosition(field, player, trackLength) {
  void trackLength;
  let position = 1;
  for (const rival of field.rivals) {
    if (rival.totalZ > player.totalZ) position += 1;
  }
  return position;
}

function bendFactor(track, z) {
  const seg = findSegment(track.segments, track.trackLength, z);
  return 1 - Math.min(0.35, Math.abs(seg.curve) * 0.06);
}

/** One fixed step for the whole field. */
export function updateField(field, dt, player, track, playerTop) {
  for (const rival of field.rivals) {
    const gap = player.totalZ - rival.totalZ;
    const rubber = gap > 1500 ? 1.05 : gap < -1500 ? 0.94 : 1;
    const target = playerTop * rival.skill * bendFactor(track, rival.z) * rubber;
    const rate = MAX_SPEED * 0.5 * dt;
    if (rival.speed < target) rival.speed = Math.min(target, rival.speed + rate);
    else rival.speed = Math.max(target, rival.speed - rate * 1.4);
    rival.totalZ += rival.speed * dt;
    rival.z = ((rival.totalZ % track.trackLength) + track.trackLength) % track.trackLength;
    const wander = Math.sin(rival.totalZ * 0.00035 + rival.phase) * 0.08;
    let want = Math.max(-0.8, Math.min(0.8, rival.laneOffset + wander));
    // Yield: when the player is right behind and lined up, drift aside so
    // the player has a gap to pass through instead of a wall to hit.
    const dzPlayer = rival.totalZ - player.totalZ;
    if (dzPlayer > 0 && dzPlayer < 500 && Math.abs(rival.offset - player.x) < 0.55) {
      const away = rival.offset >= player.x ? 0.3 : -0.3;
      want = Math.max(-0.85, Math.min(0.85, want + away));
    }
    rival.offset += (want - rival.offset) * Math.min(1, dt * 1.0);
  }
  for (const cruiser of field.cruisers) {
    cruiser.totalZ += cruiser.speed * dt;
    cruiser.z = ((cruiser.totalZ % track.trackLength) + track.trackLength) % track.trackLength;
  }
}
