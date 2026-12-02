// SUNSET COAST RUSH — HUD and screens.
// Canvas-drawn: top bar, position tower, minimap, speed, callouts, countdown
// lights, title screen and finish card. Bottom hint text always sits at
// least 38px above the bottom edge so 720-tall captures never clip it.
// Arrow keys are written as W/UP, S/DOWN, A/D — canvas text has no arrow
// glyphs in headless Chromium.

import { WIDTH, HEIGHT, RACE, kmh, formatTime, formatClock } from './config.js';
import { minimapOutline } from './track.js';
import { racePosition } from './rivals.js';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(10, 14, 24, ${alpha ?? 0.62})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function label(ctx, text, x, y, size, color, align) {
  ctx.fillStyle = color || '#ffffff';
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function drawTopBar(ctx, state) {
  const { player, track } = state;
  panel(ctx, 16, 12, 470, 64, 0.62);
  label(ctx, `LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 30, 40, 26);
  label(ctx, track.def.name, 150, 40, 20, '#ffd97a');
  label(ctx, `TIME ${formatTime(player.raceTime)}`, 30, 66, 16, '#c9d1d9');
  label(ctx, `LAP ${formatTime(player.lapTime)}`, 190, 66, 16, '#c9d1d9');
  label(ctx, `BEST ${formatTime(player.bestLap)}`, 330, 66, 16, '#7ee787');
  panel(ctx, WIDTH - 296, 12, 280, 64, 0.62);
  const position = racePosition(state.field, player, track.trackLength);
  label(ctx, `P${position}`, WIDTH - 282, 44, 30, '#ffd97a');
  label(ctx, `SCORE ${player.score}`, WIDTH - 216, 40, 22);
  label(ctx, `CREDITS ${player.credits}   DMG ${player.damage}%`, WIDTH - 216, 66, 15, '#c9d1d9');
  const clockColor = player.lapTimeLeft < 15 ? '#ff6b6b' : '#ffffff';
  panel(ctx, WIDTH / 2 - 90, 12, 180, 40, 0.62);
  label(ctx, `CLOCK ${formatClock(player.lapTimeLeft)}`, WIDTH / 2, 40, 22, clockColor, 'center');
}

function drawPositionTower(ctx, state) {
  const { player, field, track } = state;
  const entries = field.rivals.map((rival) => ({ name: rival.name, color: rival.color, totalZ: rival.totalZ }));
  entries.push({ name: 'YOU', color: player.car.color, totalZ: player.totalZ });
  entries.sort((a, b) => b.totalZ - a.totalZ);
  const leaderZ = entries[0].totalZ;
  panel(ctx, WIDTH - 216, 92, 200, 30 + entries.length * 24, 0.55);
  label(ctx, 'FIELD', WIDTH - 200, 116, 14, '#c9d1d9');
  entries.forEach((entry, i) => {
    const y = 140 + i * 24;
    const gap = i === 0 ? '' : ` +${((leaderZ - entry.totalZ) / 900).toFixed(1)}s`;
    const color = entry.name === 'YOU' ? '#ffd97a' : '#ffffff';
    label(ctx, `P${i + 1}`, WIDTH - 200, y, 15, color);
    ctx.fillStyle = entry.color;
    ctx.fillRect(WIDTH - 168, y - 11, 12, 12);
    label(ctx, entry.name, WIDTH - 150, y, 15, color);
    label(ctx, gap, WIDTH - 40, y, 13, '#c9d1d9', 'right');
  });
}

function drawMinimap(ctx, state) {
  const { track, player, field } = state;
  const boxX = WIDTH - 216;
  const boxY = HEIGHT - 150;
  const boxW = 200;
  const boxH = 118;
  panel(ctx, boxX, boxY, boxW, boxH, 0.55);
  label(ctx, 'TRACK', boxX + 12, boxY + 18, 13, '#c9d1d9');
  if (!track._outline) track._outline = minimapOutline(track);
  const outline = track._outline;
  const pad = 14;
  const scaleX = (boxW - pad * 2);
  const scaleY = (boxH - 30 - pad);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  outline.forEach(([ox, oy], i) => {
    const x = boxX + pad + ox * scaleX;
    const y = boxY + 22 + oy * scaleY;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  const dotAt = (totalZ, color, radius) => {
    const frac = (((totalZ % track.trackLength) + track.trackLength) % track.trackLength) / track.trackLength;
    const index = Math.floor(frac * outline.length) % outline.length;
    const [ox, oy] = outline[index];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(boxX + pad + ox * scaleX, boxY + 22 + oy * scaleY, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const cruiser of field.cruisers) dotAt(cruiser.totalZ, '#9aa5b1', 2.5);
  for (const rival of field.rivals) dotAt(rival.totalZ, rival.color, 3.5);
  dotAt(player.totalZ, '#ffffff', 5);
  ctx.strokeStyle = '#ffd97a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(boxX + pad + outline[0][0] * scaleX, boxY + 22 + outline[0][1] * scaleY, 7, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSpeed(ctx, state) {
  const { player } = state;
  const speed = kmh(player.speed);
  const ratio = Math.min(1, player.speed / (player.car.topSpeed * 2100));
  panel(ctx, 16, HEIGHT - 96, 380, 58, 0.62);
  label(ctx, `${speed}`, 36, HEIGHT - 52, 40);
  label(ctx, 'km/h', 114, HEIGHT - 52, 16, '#c9d1d9');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(166, HEIGHT - 78, 210, 14, 7);
  ctx.fill();
  const grad = ctx.createLinearGradient(166, 0, 376, 0);
  grad.addColorStop(0, '#3fa7ff');
  grad.addColorStop(0.7, '#ffc93c');
  grad.addColorStop(1, '#e5484d');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(166, HEIGHT - 78, 210 * ratio, 14, 7);
  ctx.fill();
  if (player.boost) label(ctx, 'BOOST', 384, HEIGHT - 52, 18, '#2fd67a', 'right');
  else label(ctx, 'BOOST', 384, HEIGHT - 52, 18, 'rgba(255,255,255,0.35)', 'right');
}

function drawCallouts(ctx, state) {
  const { player } = state;
  if (player.callout && player.calloutTime > 0) {
    const big = player.callout.includes('TURBO') || player.callout.includes('DRIFT');
    ctx.save();
    ctx.globalAlpha = Math.min(1, player.calloutTime * 2);
    ctx.font = `bold ${big ? 54 : 40}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(player.callout, WIDTH / 2, 210);
    ctx.fillStyle = player.callout.includes('TURBO') ? '#2fd67a' : player.callout.includes('DRIFT') ? '#ffd23f' : '#ffffff';
    ctx.fillText(player.callout, WIDTH / 2, 210);
    ctx.restore();
  }
}

function drawCountdown(ctx, state) {
  if (state.phase !== 'countdown') return;
  const step = state.countdownStep;
  const cx = WIDTH / 2;
  const cy = 300;
  ctx.fillStyle = 'rgba(10,14,24,0.7)';
  ctx.beginPath();
  ctx.roundRect(cx - 150, cy - 46, 300, 92, 12);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const lit = step === 0 || step >= 3 - i;
    ctx.fillStyle = step === 0 ? '#2fd67a' : lit ? '#ff2d2d' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx - 90 + i * 90, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (step === 0) {
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText('GO!', cx, cy + 130);
    ctx.fillStyle = '#2fd67a';
    ctx.fillText('GO!', cx, cy + 130);
  } else {
    label(ctx, `${step}`, cx, cy + 130, 64, '#ffffff', 'center');
  }
}

/** In-race HUD: top bar, tower, minimap, speed, callouts, hints. */
export function drawHUD(ctx, state) {
  drawTopBar(ctx, state);
  drawPositionTower(ctx, state);
  drawMinimap(ctx, state);
  drawSpeed(ctx, state);
  drawCallouts(ctx, state);
  drawCountdown(ctx, state);
  label(ctx, 'W/UP accelerate   S/DOWN brake   A/D steer   P pause   M mute', WIDTH / 2, 104, 15, 'rgba(255,255,255,0.75)', 'center');
}

/** Title screen: big logo, track/car cards, start prompt, demo behind. */
export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8, 10, 24, 0.45)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText('SUNSET COAST', WIDTH / 2, 150);
  ctx.fillStyle = '#ffd97a';
  ctx.fillText('SUNSET COAST', WIDTH / 2, 150);
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.strokeText('RUSH', WIDTH / 2, 240);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('RUSH', WIDTH / 2, 240);
  label(ctx, 'A pseudo-3D grand prix — 3 laps, 7 rivals, traffic, boost, drift', WIDTH / 2, 282, 20, '#ffffff', 'center');

  const tracks = state.tracks;
  tracks.forEach((track, i) => {
    const x = WIDTH / 2 - 330 + i * 350;
    const selected = state.selectedTrack === i;
    ctx.fillStyle = selected ? 'rgba(255, 201, 60, 0.92)' : 'rgba(10,14,24,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, 310, 310, 92, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    label(ctx, track.name, x + 16, 344, 22, selected ? '#1a1200' : '#ffffff');
    label(ctx, track.tagline, x + 16, 372, 14, selected ? '#4a3400' : '#c9d1d9');
    label(ctx, i === 0 ? 'TRACK 1 — press W/UP or S/DOWN' : 'TRACK 2', x + 16, 392, 13, selected ? '#4a3400' : '#8a94a6');
  });
  const cars = state.cars;
  cars.forEach((car, i) => {
    const x = WIDTH / 2 - 460 + i * 320;
    const selected = state.selectedCar === i;
    ctx.fillStyle = selected ? 'rgba(255,255,255,0.94)' : 'rgba(10,14,24,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, 424, 300, 96, 12);
    ctx.fill();
    ctx.strokeStyle = selected ? car.color : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 4 : 1;
    ctx.stroke();
    ctx.fillStyle = car.color;
    ctx.fillRect(x + 16, 448, 26, 26);
    label(ctx, car.name, x + 54, 470, 22, selected ? '#10141c' : '#ffffff');
    label(ctx, car.blurb, x + 16, 496, 13, selected ? '#3a4356' : '#c9d1d9');
  });
  const blink = Math.floor((state.raceTime || 0) * 2) % 2 === 0;
  if (blink) {
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText('Press ENTER to START RACE', WIDTH / 2, 570);
    label(ctx, 'Press ENTER to START RACE', WIDTH / 2, 570, 30, '#ffd97a', 'center');
  }
  label(ctx, 'A/D or LEFT/RIGHT: change car    W/UP or S/DOWN: change track', WIDTH / 2, 612, 16, 'rgba(255,255,255,0.85)', 'center');
  label(ctx, `Best time on ${tracks[state.selectedTrack].name}: ${formatTime(state.bestTimes[tracks[state.selectedTrack].id])}`, WIDTH / 2, 648, 16, '#7ee787', 'center');
}

/** Finish card: position, score, times, counts, NEW BEST, next steps. */
export function drawFinish(ctx, state) {
  const { player } = state;
  ctx.fillStyle = 'rgba(8, 10, 24, 0.55)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const cardX = WIDTH / 2 - 330;
  panel(ctx, cardX, 110, 660, 480, 0.88);
  const position = player.finishPosition || racePosition(state.field, player, state.track.trackLength);
  const title = player.won ? 'YOU WIN!' : `FINISHED P${position}`;
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(title, WIDTH / 2, 180);
  ctx.fillStyle = player.won ? '#ffd97a' : '#ffffff';
  ctx.fillText(title, WIDTH / 2, 180);
  if (state.isNewBest) label(ctx, 'NEW BEST!', WIDTH / 2, 220, 28, '#7ee787', 'center');
  const rows = [
    ['SCORE', `${player.score}`],
    ['TOTAL TIME', formatTime(player.finishTime)],
    ['BEST LAP', formatTime(player.bestLap)],
    ['OVERTAKES', `${player.overtakes}`],
    ['NEAR MISSES', `${player.nearMisses}`],
    ['CRUISER PASSES', `${player.cruiserPasses}`],
    ['CLEAN LAPS', `${player.cleanLaps} / ${RACE.laps}`],
    ['DRIFT POINTS', `${player.driftBanked}`],
  ];
  rows.forEach(([name, value], i) => {
    const y = 262 + i * 34;
    label(ctx, name, cardX + 60, y, 20, '#c9d1d9');
    label(ctx, value, cardX + 600, y, 20, '#ffffff', 'right');
  });
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText('ENTER — RACE AGAIN      C — CHANGE CAR / TRACK', WIDTH / 2, 632);
  label(ctx, 'ENTER — RACE AGAIN      C — CHANGE CAR / TRACK', WIDTH / 2, 632, 18, '#ffd97a', 'center');
}

/** Pause overlay. */
export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 24, 0.6)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  label(ctx, 'PAUSED', WIDTH / 2, HEIGHT / 2 - 10, 56, '#ffffff', 'center');
  label(ctx, 'P resume    R restart    ENTER resume', WIDTH / 2, HEIGHT / 2 + 40, 18, '#c9d1d9', 'center');
}
