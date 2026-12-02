// SUNSET COAST RUSH — screen-space particles: dust, sparks, confetti,
// speed lines and floating score popups. Purely cosmetic; the simulation
// never reads particle state, so they cannot affect determinism.

export function createParticles() {
  return { list: [] };
}

function push(particles, item) {
  if (particles.list.length < 240) particles.list.push(item);
}

export function spawnDust(particles, x, y, color) {
  push(particles, {
    kind: 'dust',
    x,
    y,
    vx: 0,
    vy: -12,
    life: 0.7,
    maxLife: 0.7,
    size: 14,
    color,
  });
}

export function spawnSparks(particles, x, y) {
  for (let i = 0; i < 10; i += 1) {
    push(particles, {
      kind: 'spark',
      x,
      y,
      vx: (i - 5) * 22,
      vy: -40 - i * 6,
      life: 0.5,
      maxLife: 0.5,
      size: 3,
      color: '#ffd23f',
    });
  }
}

export function spawnConfetti(particles, width) {
  const colors = ['#ffc93c', '#e5484d', '#3fa7ff', '#7ee787', '#f778ba'];
  for (let i = 0; i < 90; i += 1) {
    push(particles, {
      kind: 'confetti',
      x: (i * 37) % width,
      y: -20 - (i % 9) * 14,
      vx: (i % 5) - 2,
      vy: 90 + (i % 7) * 14,
      life: 3.2,
      maxLife: 3.2,
      size: 5 + (i % 4),
      color: colors[i % colors.length],
    });
  }
}

export function spawnPopup(particles, x, y, text, color) {
  push(particles, { kind: 'popup', x, y, vx: 0, vy: -46, life: 1.1, maxLife: 1.1, size: 22, color, text });
}

export function updateParticles(particles, dt) {
  const list = particles.list;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    if (p.kind === 'dust') p.size += 26 * dt;
  }
}

export function drawParticles(ctx, particles) {
  for (const p of particles.list) {
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.globalAlpha = alpha;
    if (p.kind === 'popup') {
      ctx.fillStyle = p.color || '#ffffff';
      ctx.font = `bold ${p.size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    } else if (p.kind === 'spark') {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else if (p.kind === 'confetti') {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.6);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
