// SUNSET COAST RUSH — pseudo-3D road renderer.
// Classic segment projection: the road is a loop of segments, each projected
// with a pinhole camera behind the player car; near segments are drawn last
// so hills clip correctly. All scenery is drawn vector art — no images.

import { WIDTH, HEIGHT, DRAW_DISTANCE, CAMERA_HEIGHT, CAMERA_DEPTH, PLAYER_Z, SEGMENT_LENGTH } from './config.js';
import { segmentIndex } from './track.js';

const ROAD_WIDTH = 2100;

/** Project a world point into screen space. Returns {x, y, w} or null. */
function project(worldX, worldY, worldZ, cameraX, cameraY, cameraZ) {
  const z = worldZ - cameraZ;
  if (z <= 1) return null;
  const scale = CAMERA_DEPTH / z;
  return {
    x: WIDTH / 2 + scale * (worldX - cameraX) * (WIDTH / 2),
    y: HEIGHT / 2 - scale * (worldY - cameraY) * (HEIGHT / 2),
    w: scale * ROAD_WIDTH * (WIDTH / 2),
    scale,
  };
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function drawPalm(ctx, x, y, s) {
  ctx.strokeStyle = '#5e3a26';
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + s * 0.08, y - s * 0.55, x + s * 0.16, y - s * 0.95);
  ctx.stroke();
  ctx.strokeStyle = '#2f8f4e';
  ctx.lineWidth = Math.max(2, s * 0.06);
  const topX = x + s * 0.16;
  const topY = y - s * 0.95;
  for (let i = 0; i < 6; i += 1) {
    const a = (-Math.PI / 6) + (i * Math.PI) / 5 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(a) * s * 0.35,
      topY + Math.sin(a) * s * 0.3 - s * 0.12,
      topX + Math.cos(a) * s * 0.62,
      topY + Math.sin(a) * s * 0.5 + s * 0.08,
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#7a4a21';
  ctx.beginPath();
  ctx.arc(topX - s * 0.05, topY + s * 0.04, s * 0.07, 0, Math.PI * 2);
  ctx.arc(topX + s * 0.07, topY + s * 0.02, s * 0.06, 0, Math.PI * 2);
  ctx.fill();
}

function drawCactus(ctx, x, y, s) {
  ctx.fillStyle = '#3f8f4a';
  const w = s * 0.16;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - s, w, s, w / 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x - s * 0.34, y - s * 0.62, w * 0.8, s * 0.3, w * 0.4);
  ctx.fill();
  ctx.fillRect(x - s * 0.34, y - s * 0.62, w * 0.8, s * 0.12);
  ctx.beginPath();
  ctx.roundRect(x + s * 0.18, y - s * 0.72, w * 0.8, s * 0.34, w * 0.4);
  ctx.fill();
  ctx.fillRect(x + s * 0.18, y - s * 0.72, w * 0.8, s * 0.12);
  ctx.strokeStyle = '#2c6b34';
  ctx.lineWidth = Math.max(1, s * 0.015);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.2, y - s * 0.9);
  ctx.lineTo(x - w * 0.2, y - s * 0.1);
  ctx.moveTo(x + w * 0.2, y - s * 0.9);
  ctx.lineTo(x + w * 0.2, y - s * 0.1);
  ctx.stroke();
}

function drawRock(ctx, x, y, s, color) {
  ctx.fillStyle = color || '#8a7a68';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y);
  ctx.lineTo(x - s * 0.3, y - s * 0.55);
  ctx.lineTo(x + s * 0.15, y - s * 0.7);
  ctx.lineTo(x + s * 0.5, y - s * 0.25);
  ctx.lineTo(x + s * 0.42, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y - s * 0.55);
  ctx.lineTo(x + s * 0.15, y - s * 0.7);
  ctx.lineTo(x + s * 0.05, y - s * 0.2);
  ctx.closePath();
  ctx.fill();
}

function drawSign(ctx, x, y, s, text) {
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(x - s * 0.03, y - s * 0.55, s * 0.06, s * 0.55);
  const w = s * 1.5;
  const h = s * 0.55;
  ctx.fillStyle = '#f5f0e0';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - s * 1.12, w, h, s * 0.06);
  ctx.fill();
  ctx.strokeStyle = '#e5484d';
  ctx.lineWidth = Math.max(2, s * 0.04);
  ctx.stroke();
  ctx.fillStyle = '#22303c';
  ctx.font = `bold ${Math.max(8, s * 0.2)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - s * 0.85);
}

function drawGantry(ctx, x, y, s) {
  ctx.fillStyle = '#2b2f38';
  ctx.fillRect(x - s * 1.9, y - s * 1.5, s * 0.16, s * 1.5);
  ctx.fillRect(x + s * 1.74, y - s * 1.5, s * 0.16, s * 1.5);
  ctx.fillStyle = '#f5f0e0';
  ctx.fillRect(x - s * 1.9, y - s * 1.78, s * 3.8, s * 0.34);
  ctx.fillStyle = '#22303c';
  ctx.font = `bold ${Math.max(10, s * 0.16)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUNSET COAST RUSH', x, y - s * 1.61);
  ctx.fillStyle = '#e5484d';
  for (let i = 0; i < 8; i += 1) {
    ctx.fillRect(x - s * 1.9 + (i * s * 3.8) / 8, y - s * 0.1, s * 0.24, s * 0.1);
  }
}

/**
 * Rear-view car, drawn from a centre-bottom point. `w` is the full width.
 * Narrow on purpose: the player car is 0.18 of the screen wide, not a truck.
 */
export function drawCarRear(ctx, cx, bottomY, w, h, color, dark, glass, braking) {
  const x0 = cx - w / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - h * 0.02, w * 0.52, h * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#14181d';
  const wheelW = w * 0.13;
  const wheelH = h * 0.3;
  ctx.fillRect(x0 - wheelW * 0.2, bottomY - wheelH, wheelW, wheelH);
  ctx.fillRect(cx + w / 2 - wheelW * 0.8, bottomY - wheelH, wheelW, wheelH);
  // Body.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0 + w * 0.06, bottomY - h * 0.42);
  ctx.lineTo(x0 + w * 0.1, bottomY - h * 0.78);
  ctx.lineTo(x0 + w * 0.9, bottomY - h * 0.78);
  ctx.lineTo(x0 + w * 0.94, bottomY - h * 0.42);
  ctx.lineTo(x0 + w * 0.98, bottomY - h * 0.08);
  ctx.lineTo(x0 + w * 0.02, bottomY - h * 0.08);
  ctx.closePath();
  ctx.fill();
  // Cabin / rear glass.
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(x0 + w * 0.16, bottomY - h * 0.76);
  ctx.lineTo(x0 + w * 0.26, bottomY - h * 0.98);
  ctx.lineTo(x0 + w * 0.74, bottomY - h * 0.98);
  ctx.lineTo(x0 + w * 0.84, bottomY - h * 0.76);
  ctx.closePath();
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = dark;
  ctx.fillRect(x0 + w * 0.04, bottomY - h * 0.86, w * 0.92, h * 0.05);
  ctx.fillRect(x0 + w * 0.08, bottomY - h * 0.82, w * 0.04, h * 0.08);
  ctx.fillRect(x0 + w * 0.88, bottomY - h * 0.82, w * 0.04, h * 0.08);
  // Tail lights.
  ctx.fillStyle = braking ? '#ff2d2d' : '#c22020';
  ctx.beginPath();
  ctx.roundRect(x0 + w * 0.08, bottomY - h * 0.34, w * 0.2, h * 0.07, h * 0.02);
  ctx.roundRect(x0 + w * 0.72, bottomY - h * 0.34, w * 0.2, h * 0.07, h * 0.02);
  ctx.fill();
  if (braking) {
    ctx.fillStyle = 'rgba(255,45,45,0.35)';
    ctx.beginPath();
    ctx.arc(x0 + w * 0.18, bottomY - h * 0.3, w * 0.22, 0, Math.PI * 2);
    ctx.arc(x0 + w * 0.82, bottomY - h * 0.3, w * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bumper + plate.
  ctx.fillStyle = dark;
  ctx.fillRect(x0 + w * 0.02, bottomY - h * 0.12, w * 0.96, h * 0.06);
  ctx.fillStyle = '#f5f0e0';
  ctx.fillRect(cx - w * 0.14, bottomY - h * 0.2, w * 0.28, h * 0.08);
}

/** Draw the sky, sun and parallax hills. `curveSum` drifts the hills. */
function drawSky(ctx, def, curveSum, raceTime) {
  const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT * 0.52);
  grad.addColorStop(0, def.skyTop);
  grad.addColorStop(0.55, def.skyMid);
  grad.addColorStop(1, def.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT * 0.52);
  const sunX = WIDTH * 0.68 - curveSum * 8;
  const sunY = HEIGHT * 0.2;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 120);
  sunGrad.addColorStop(0, def.sun);
  sunGrad.addColorStop(0.4, 'rgba(255, 190, 90, 0.55)');
  sunGrad.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  ctx.fillStyle = def.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.hillsFar;
  ctx.beginPath();
  ctx.moveTo(0, HEIGHT * 0.52);
  for (let x = 0; x <= WIDTH; x += 16) {
    ctx.lineTo(x, HEIGHT * 0.52 - 70 - Math.sin((x + curveSum * 40) * 0.004) * 42);
  }
  ctx.lineTo(WIDTH, HEIGHT * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = def.sea;
  ctx.fillRect(0, HEIGHT * 0.47, WIDTH, HEIGHT * 0.05);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 5; i += 1) {
    const waveX = ((i * 260 + raceTime * 30) % (WIDTH + 200)) - 100;
    ctx.fillRect(waveX, HEIGHT * 0.485 + i * 3, 90, 2);
  }
  ctx.fillStyle = def.hillsNear;
  ctx.beginPath();
  ctx.moveTo(0, HEIGHT * 0.52);
  for (let x = 0; x <= WIDTH; x += 16) {
    ctx.lineTo(x, HEIGHT * 0.52 - 34 - Math.sin((x + curveSum * 90) * 0.007 + 2) * 24);
  }
  ctx.lineTo(WIDTH, HEIGHT * 0.52);
  ctx.closePath();
  ctx.fill();
}

/**
 * Render one frame. `state` carries track, player (the camera car), field,
 * particles and raceTime. The player car is drawn last, narrow, at the
 * bottom centre.
 */
export function render(ctx, state) {
  const { track, player, field } = state;
  const def = track.def;
  const segments = track.segments;
  const count = segments.length;
  const baseIndex = segmentIndex(track.trackLength, player.z);
  const baseSegment = segments[baseIndex];
  const basePercent = ((player.z % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
  const nextSegment = segments[(baseIndex + 1) % count];
  const playerY = baseSegment.y + (nextSegment.y - baseSegment.y) * basePercent;
  const cameraX = player.x * ROAD_WIDTH;
  const cameraY = playerY + CAMERA_HEIGHT;

  let curveSum = 0;
  for (let n = 0; n < DRAW_DISTANCE; n += 1) curveSum += segments[(baseIndex + n) % count].curve;
  drawSky(ctx, def, curveSum * 0.01, state.raceTime || 0);

  ctx.fillStyle = def.grass;
  ctx.fillRect(0, HEIGHT / 2, WIDTH, HEIGHT / 2);

  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const projected = [];
  for (let n = 0; n < DRAW_DISTANCE; n += 1) {
    const seg = segments[(baseIndex + n) % count];
    const looped = seg.index < baseIndex;
    const z1 = seg.index * SEGMENT_LENGTH + (looped ? track.trackLength : 0);
    const nextIndex = (seg.index + 1) % count;
    const z2 = nextIndex * SEGMENT_LENGTH + (nextIndex <= seg.index ? track.trackLength : 0);
    const p1 = project(x, seg.y, z1, cameraX, cameraY, player.z - PLAYER_Z);
    x += dx;
    dx += seg.curve;
    const p2 = project(x, segments[nextIndex].y, z2, cameraX, cameraY, player.z - PLAYER_Z);
    if (!p1 || !p2) {
      projected.push(null);
      continue;
    }
    projected.push({ seg, p1, p2 });
  }

  for (let n = DRAW_DISTANCE - 1; n >= 0; n -= 1) {
    const item = projected[n];
    if (!item) continue;
    const { seg, p1, p2 } = item;
    const grassColor = Math.floor(seg.index / 3) % 2 === 0 ? def.grass : def.grassAlt;
    if (grassColor !== def.grass) {
      ctx.fillStyle = grassColor;
      ctx.fillRect(0, p2.y, WIDTH, p1.y - p2.y);
    }
    const rumbleW1 = p1.w * 1.22;
    const rumbleW2 = p2.w * 1.22;
    const rumbleColor = Math.floor(seg.index / 3) % 2 === 0 ? def.rumble : def.rumbleAlt;
    if (seg.boost) {
      polygon(ctx, p1.x - rumbleW1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - rumbleW2, p2.y, '#2fd67a');
      polygon(ctx, p1.x + p1.w, p1.y, p1.x + rumbleW1, p1.y, p2.x + rumbleW2, p2.y, p2.x + p2.w, p2.y, '#2fd67a');
    } else {
      polygon(ctx, p1.x - rumbleW1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - rumbleW2, p2.y, rumbleColor);
      polygon(ctx, p1.x + p1.w, p1.y, p1.x + rumbleW1, p1.y, p2.x + rumbleW2, p2.y, p2.x + p2.w, p2.y, rumbleColor);
    }
    const roadColor = Math.floor(seg.index / 3) % 2 === 0 ? def.road : def.roadAlt;
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, roadColor);
    if (seg.boost) {
      ctx.fillStyle = 'rgba(47, 214, 122, 0.55)';
      ctx.fillRect(p1.x - p1.w * 0.94, (p1.y + p2.y) / 2 - 2, p1.w * 1.88, 4);
    }
    if (Math.floor(seg.index / 3) % 2 === 0) {
      const laneW1 = p1.w * 0.02;
      const laneW2 = p2.w * 0.02;
      polygon(ctx, p1.x - p1.w / 3 - laneW1, p1.y, p1.x - p1.w / 3 + laneW1, p1.y, p2.x - p2.w / 3 + laneW2, p2.y, p2.x - p2.w / 3 - laneW2, p2.y, '#e8e8e8');
      polygon(ctx, p1.x + p1.w / 3 - laneW1, p1.y, p1.x + p1.w / 3 + laneW1, p1.y, p2.x + p2.w / 3 + laneW2, p2.y, p2.x + p2.w / 3 - laneW2, p2.y, '#e8e8e8');
    }
    // Sprites in this segment (skip far ones too small to see).
    if (p1.w > 14) {
      for (const sprite of seg.sprites) {
      const sx = p1.x + sprite.offset * p1.w;
      const sy = p1.y;
      const s = Math.max(4, p1.w * 0.55);
      if (sprite.kind === 'palm') drawPalm(ctx, sx, sy, s);
      else if (sprite.kind === 'cactus') drawCactus(ctx, sx, sy, s);
      else if (sprite.kind === 'rock') drawRock(ctx, sx, sy, s);
      else if (sprite.kind === 'sign') drawSign(ctx, sx, sy, s, def.id === 'dune-flats' ? 'DUNE FLATS' : 'SUNSET COAST');
      else if (sprite.kind === 'gantry') drawGantry(ctx, p1.x, p1.y, p1.w * 0.9);
      }
    }
    // Cars in this segment.
    if (field) {
      for (const car of [...field.rivals, ...field.cruisers]) {
        const carSeg = segmentIndex(track.trackLength, car.z);
        if (carSeg !== seg.index) continue;
        const carW = Math.min(640, p1.w * (car.kind === 'cruiser' ? 0.62 : 0.72));
        const carH = carW * 0.52;
        const carX = p1.x + car.offset * p1.w;
        drawCarRear(ctx, carX, p1.y, Math.max(6, carW), Math.max(4, carH), car.color, car.dark, '#1c2733', false);
      }
    }
  }

  // Player car: narrow, bottom centre, leaning slightly with the steering.
  const playerW = WIDTH * 0.18;
  const playerH = playerW * 0.52;
  const lean = (state.steer || 0) * 6;
  ctx.save();
  ctx.translate(WIDTH / 2 + lean, HEIGHT - 8);
  ctx.rotate(((state.steer || 0) * 0.02));
  drawCarRear(ctx, 0, 0, playerW, playerH, player.car.color, player.car.dark, player.car.glass, state.braking || false);
  ctx.restore();
}
