// SUNSET COAST RUSH — tracks.
// A track is a named dict of sections; buildTrack expands it into a loop of
// fixed-length segments with eased curves, smooth hills, three boost strips
// and seeded roadside scenery. Segment 0 is the start/finish line.

export const SEGMENT_LENGTH = 200;

/** SUNSET COAST: curvy cliffside run beside the sea, palms and roller hills. */
export const SUNSET_COAST = {
  id: 'sunset-coast',
  name: 'SUNSET COAST',
  tagline: 'Curvy cliffside run beside the sea',
  scenery: 'palms',
  skyTop: '#241a5e',
  skyMid: '#c94f6d',
  skyLow: '#ffb347',
  sun: '#ffd97a',
  sea: '#1e6f8e',
  hillsFar: '#7a4a6d',
  hillsNear: '#4a2f52',
  ground: '#b98a4e',
  road: '#3a3f4a',
  roadAlt: '#333743',
  rumble: '#e8e8e8',
  rumbleAlt: '#e5484d',
  grass: '#3f7d4a',
  grassAlt: '#35703f',
  sections: [
    { curve: 0, segments: 10, hill: 0 },
    { curve: 2, segments: 20, hill: 140 },
    { curve: -1, segments: 10, hill: 60 },
    { curve: 4, segments: 24, hill: 300 },
    { curve: 0, segments: 8, hill: 120 },
    { curve: -4, segments: 26, hill: -60 },
    { curve: 1, segments: 12, hill: 40 },
    { curve: 5, segments: 20, hill: 90 },
    { curve: -2, segments: 16, hill: 0 },
    { curve: 0, segments: 14, hill: 0 },
  ],
};

/** DUNE FLATS: fast desert sweep, two hairpins, dust and cacti. */
export const DUNE_FLATS = {
  id: 'dune-flats',
  name: 'DUNE FLATS',
  tagline: 'Fast desert sweep with two hairpins',
  scenery: 'cacti',
  skyTop: '#3a1c4d',
  skyMid: '#d95d43',
  skyLow: '#ffc46b',
  sun: '#fff3c4',
  sea: '#c98a4b',
  hillsFar: '#8a5a3c',
  hillsNear: '#5e3a26',
  ground: '#d9a860',
  road: '#41454f',
  roadAlt: '#383c46',
  rumble: '#f0e6cc',
  rumbleAlt: '#c9563c',
  grass: '#c99a52',
  grassAlt: '#bd8c46',
  sections: [
    { curve: 0, segments: 20, hill: 0 },
    { curve: 1, segments: 30, hill: 80 },
    { curve: 0, segments: 10, hill: 0 },
    { curve: 6, segments: 24, hill: 40 },
    { curve: 0, segments: 20, hill: 0 },
    { curve: -6, segments: 24, hill: -40 },
    { curve: -1, segments: 30, hill: 60 },
    { curve: 0, segments: 16, hill: 0 },
  ],
};

export const TRACKS = [SUNSET_COAST, DUNE_FLATS];

/** Boost strips sit at these fractions of a lap: three per lap. */
const BOOST_FRACTIONS = [0.16, 0.5, 0.83];
const BOOST_LENGTH = 10;

function easeInOut(t) {
  return t * t * (3 - 2 * t);
}

/**
 * Expand a track dict into a segment loop.
 * Curves ease in and out across each section so no corner starts as a wall,
 * hills drift toward the section target height, and scenery is placed from
 * the passed RNG — never from the global random, so the track is deterministic.
 */
export function buildTrack(def, rng) {
  const segments = [];
  let y = 0;
  let curve = 0;
  for (const section of def.sections) {
    const targetCurve = section.curve;
    const targetY = section.hill || 0;
    const count = section.segments;
    for (let i = 0; i < count; i += 1) {
      const t = count <= 1 ? 1 : i / (count - 1);
      const eased = easeInOut(Math.min(1, t * 1.6));
      const segCurve = curve + (targetCurve - curve) * eased;
      y += (targetY - y) * 0.04;
      const sprites = [];
      if (rng.chance(0.42)) {
        const side = rng.chance(0.5) ? -1 : 1;
        const offset = side * rng.range(1.5, 4.2);
        let kind = 'rock';
        if (def.scenery === 'palms') kind = rng.chance(0.68) ? 'palm' : rng.chance(0.75) ? 'rock' : 'sign';
        else kind = rng.chance(0.6) ? 'cactus' : rng.chance(0.7) ? 'rock' : 'sign';
        sprites.push({ kind, offset });
      }
      segments.push({
        index: segments.length,
        curve: segCurve,
        y,
        boost: false,
        sprites,
        cars: [],
      });
    }
    curve = targetCurve;
  }
  const trackLength = segments.length * SEGMENT_LENGTH;
  for (const fraction of BOOST_FRACTIONS) {
    const start = Math.floor(segments.length * fraction);
    for (let i = 0; i < BOOST_LENGTH; i += 1) {
      segments[(start + i) % segments.length].boost = true;
    }
  }
  segments[0].sprites.push({ kind: 'gantry', offset: 0 });
  return { def, segments, trackLength };
}

/** Segment holding world position z (wraps around the lap). */
export function findSegment(segments, trackLength, z) {
  const wrapped = ((z % trackLength) + trackLength) % trackLength;
  return segments[Math.floor(wrapped / SEGMENT_LENGTH) % segments.length];
}

/** Segment index for world position z. */
export function segmentIndex(trackLength, z) {
  const wrapped = ((z % trackLength) + trackLength) % trackLength;
  return Math.floor(wrapped / SEGMENT_LENGTH);
}

/** Largest |curve| over the next `ahead` world units from z. */
export function maxCurveAhead(track, z, ahead) {
  const { segments, trackLength } = track;
  let worst = 0;
  const steps = Math.max(1, Math.ceil(ahead / SEGMENT_LENGTH));
  const start = segmentIndex(trackLength, z);
  for (let i = 0; i < steps; i += 1) {
    const seg = segments[(start + i) % segments.length];
    if (Math.abs(seg.curve) > worst) worst = Math.abs(seg.curve);
  }
  return worst;
}

/**
 * Minimap outline: walk the segment loop, turning by each segment's curve,
 * and return normalized [x, y] points in [0, 1]. Pure function of the track,
 * so the minimap is identical every run.
 */
export function minimapOutline(track) {
  const points = [];
  let angle = -Math.PI / 2;
  let px = 0;
  let py = 0;
  for (const seg of track.segments) {
    angle += seg.curve * 0.0045;
    px += Math.cos(angle);
    py += Math.sin(angle);
    points.push([px, py]);
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  return points.map(([x, y]) => [(x - minX) / spanX, (y - minY) / spanY]);
}
