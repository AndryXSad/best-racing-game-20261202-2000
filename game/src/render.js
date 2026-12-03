// Ember Coast Grand Prix — all canvas drawing: the coastal world, the cars,
// the particles, and the HUD (lap counter, speed readout, position, minimap).
// Nothing is loaded from disk: every visual is drawn from shapes and gradients.

import { TRACK_HALF_WIDTH, TOTAL_LAPS, WORLD_WIDTH, WORLD_HEIGHT } from './config.js';

// Deterministic decoration: palm trees, rocks and crowd dots placed once from a
// seeded shuffle so every run paints the same coast.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildDecor(line) {
  const rand = mulberry32(20261202);
  const trees = [];
  const rocks = [];
  for (let i = 0; i < 260; i++) {
    const x = 60 + rand() * (WORLD_WIDTH - 120);
    const y = 60 + rand() * (WORLD_HEIGHT - 120);
    let near = Infinity;
    for (let k = 0; k < line.points.length; k += 7) {
      const dx = line.points[k].x - x;
      const dy = line.points[k].y - y;
      const d = dx * dx + dy * dy;
      if (d < near) near = d;
    }
    if (near < (TRACK_HALF_WIDTH + 46) * (TRACK_HALF_WIDTH + 46)) continue;
    if (x > 1950 && y < 420) { rocks.push({ x, y, r: 6 + rand() * 14 }); continue; }
    trees.push({ x, y, s: 0.8 + rand() * 0.7, hue: rand() });
  }
  return { trees, rocks };
}

export function createRenderer(line) {
  const decor = buildDecor(line);
  const pts = line.points;

  function drawTrack(ctx) {
    // Sea along the north-east shore and sand along the south beach.
    const sea = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    sea.addColorStop(0, '#0e5f7d');
    sea.addColorStop(0.5, '#12748f');
    sea.addColorStop(1, '#0a4a66');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Grass infield and outfield.
    ctx.fillStyle = '#3d8b4f';
    ctx.beginPath();
    ctx.roundRect(90, 260, WORLD_WIDTH - 180, WORLD_HEIGHT - 560, 180);
    ctx.fill();
    ctx.fillStyle = '#357d46';
    ctx.beginPath();
    ctx.roundRect(180, 330, WORLD_WIDTH - 360, WORLD_HEIGHT - 700, 140);
    ctx.fill();

    // Beach strip along the bottom.
    ctx.fillStyle = '#e8d29a';
    ctx.fillRect(0, WORLD_HEIGHT - 190, WORLD_WIDTH, 190);
    ctx.fillStyle = '#dcc684';
    for (let x = 0; x < WORLD_WIDTH; x += 90) {
      ctx.beginPath();
      ctx.arc(x + 30, WORLD_HEIGHT - 60, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Asphalt ribbon: wide dark stroke, then the racing surface.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = '#5a1f1a';
    ctx.lineWidth = (TRACK_HALF_WIDTH + 10) * 2;
    ctx.stroke();
    ctx.strokeStyle = '#3a3f46';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2;
    ctx.stroke();
    ctx.strokeStyle = '#454b54';
    ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 14;
    ctx.stroke();

    // Red/white curbs on the outside edge.
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.setLineDash([26, 26]);
    ctx.strokeStyle = '#e8e8e8';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.setLineDash([26, 26]);
    ctx.lineDashOffset = 26;
    ctx.strokeStyle = '#d23b2e';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    // Centre dashed line.
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.setLineDash([18, 30]);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);

    // Start/finish: checkered band across the track at sample 0.
    const s0 = pts[0];
    const nx = Math.cos(s0.angle + Math.PI / 2);
    const ny = Math.sin(s0.angle + Math.PI / 2);
    for (let r = -2; r < 2; r++) {
      for (let c = 0; c < 8; c++) {
        const along = r * 7;
        const across = -TRACK_HALF_WIDTH + c * (TRACK_HALF_WIDTH * 2 / 8);
        const cx = s0.x + Math.cos(s0.angle) * along + nx * across;
        const cy = s0.y + Math.sin(s0.angle) * along + ny * across;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s0.angle);
        ctx.fillRect(-4, -6, 8, 12);
        ctx.restore();
      }
    }

    // Grandstand beside the start straight.
    ctx.save();
    ctx.translate(1120, 1560);
    ctx.fillStyle = '#274b63';
    ctx.fillRect(-150, -70, 300, 70);
    ctx.fillStyle = '#f2b705';
    ctx.fillRect(-150, -78, 300, 10);
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = ['#e8392e', '#1f8fff', '#f2b705', '#22b573', '#ffffff'][i % 5];
      ctx.fillRect(-140 + (i % 12) * 24, -62 + Math.floor(i / 12) * 26, 12, 16);
    }
    ctx.restore();

    // Lighthouse on the north-east rocks.
    ctx.save();
    ctx.translate(2070, 330);
    ctx.fillStyle = '#c94f43';
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5efe0';
    ctx.fillRect(-16, -58, 32, 62);
    ctx.fillStyle = '#c94f43';
    ctx.fillRect(-16, -40, 32, 12);
    ctx.fillRect(-16, -14, 32, 12);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(0, -66, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Palm trees and rocks.
    for (const rock of decor.rocks) {
      ctx.fillStyle = '#8d9aa5';
      ctx.beginPath();
      ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const t of decor.trees) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.scale(t.s, t.s);
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(3, -16);
      ctx.stroke();
      ctx.fillStyle = t.hue > 0.5 ? '#2f9e4f' : '#37b25e';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + 0.4;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 10, -16 + Math.sin(a) * 6, 13, 5, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawCar(ctx, car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.roundRect(-19, -11, 40, 24, 7);
    ctx.fill();
    // Body: a long-nose open-wheeler silhouette, coloured by livery.
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.roundRect(-20, -10, 40, 20, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(20, -7);
    ctx.lineTo(26, 0);
    ctx.lineTo(20, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = car.def.accent;
    ctx.beginPath();
    ctx.roundRect(-6, -8, 16, 16, 4);
    ctx.fill();
    // Cockpit and driver helmet.
    ctx.fillStyle = '#20242b';
    ctx.beginPath();
    ctx.roundRect(-2, -6, 10, 12, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    // Wheels.
    ctx.fillStyle = '#14161a';
    for (const [wx, wy] of [[-13, -12], [11, -12], [-13, 12], [11, 12]]) {
      ctx.beginPath();
      ctx.roundRect(wx - 4, wy - 3, 9, 6, 2);
      ctx.fill();
    }
    // Rear wing.
    ctx.fillStyle = car.def.accent;
    ctx.fillRect(-23, -13, 4, 26);
    ctx.restore();
    // Name tag above the car.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(car.x - 26, car.y - 34, 52, 15, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.def.driver, car.x, car.y - 26);
  }

  function drawParticles(ctx, particles) {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.7;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  return { drawTrack, drawCar, drawParticles };
}

// ---- HUD and screens (screen space, not world space) ----

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(8, 18, 28, ${alpha === undefined ? 0.72 : alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function drawHud(ctx, w, h, state) {
  const player = state.cars[0];
  const kmh = Math.round(Math.abs(player.speed) * 0.62);
  // Top-left: lap counter — big, always readable in a screenshot.
  panel(ctx, 16, 14, 210, 86);
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('LAP', 32, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 30, 82);
  // Top-centre: race position and time.
  panel(ctx, w / 2 - 130, 14, 260, 86);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('POSITION', w / 2, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`${state.position} / ${state.cars.length}`, w / 2, 82);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`TIME ${formatTime(state.raceTime)}`, w / 2, 96);
  // Top-right: speed readout — big numbers, plus boost meter.
  panel(ctx, w - 226, 14, 210, 86);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('SPEED', w - 32, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`${kmh}`, w - 78, 82);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('km/h', w - 32, 82);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(w - 210, 84, 178, 6);
  ctx.fillStyle = player.boost > 25 ? '#22b573' : '#e8392e';
  ctx.fillRect(w - 210, 84, 178 * (player.boost / 100), 6);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BOOST [SHIFT]', w - 210, 99);

  // Best lap, under the lap panel.
  panel(ctx, 16, 108, 210, 34, 0.6);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`BEST LAP  ${formatTime(player.bestLap)}`, 30, 130);

  // Off-track warning.
  if (player.offTrack && state.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('OFF TRACK — SLOW!', w / 2, 150);
  }
  // Last lap flash.
  if (state.lastLapFlash > 0 && state.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('FINAL LAP!', w / 2, 190);
  }

  drawMinimap(ctx, w, h, state);
}

function drawMinimap(ctx, w, h, state) {
  const mw = 190;
  const mh = 124;
  const x0 = w - mw - 16;
  const y0 = h - mh - 16;
  panel(ctx, x0, y0, mw, mh, 0.72);
  const sx = (mw - 24) / WORLD_WIDTH;
  const sy = (mh - 24) / WORLD_HEIGHT;
  const pts = state.line.points;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = x0 + 12 + p.x * sx;
    const py = y0 + 12 + p.y * sy;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER COAST', x0 + 12, y0 + 14);
  for (const car of state.cars) {
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(x0 + 12 + car.x * sx, y0 + 12 + car.y * sy, car.def.player ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export function drawTitle(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(5, 14, 22, 0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('MAKE.FUN  •  TOP-DOWN CIRCUIT RACER', w / 2, h / 2 - 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('EMBER COAST', w / 2, h / 2 - 100);
  ctx.fillStyle = '#e8392e';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('GRAND PRIX', w / 2, h / 2 - 34);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = '20px sans-serif';
  ctx.fillText('3 laps around the lighthouse circuit  •  4 cars  •  beat Marin, Sable and Brine', w / 2, h / 2 + 8);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press ENTER or click START to race', w / 2, h / 2 + 58);
  ctx.fillStyle = '#9fc3d4';
  ctx.font = '16px sans-serif';
  ctx.fillText('Steer ← → or A / D   •   Accelerate ↑ or W   •   Brake ↓ or S   •   Boost SHIFT   •   M mute   •   R restart', w / 2, h / 2 + 92);
  // Start button (mouse).
  const bx = w / 2 - 110;
  const by = h / 2 + 118;
  ctx.fillStyle = '#e8392e';
  ctx.beginPath();
  ctx.roundRect(bx, by, 220, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('▶  START RACE', w / 2, by + 37);
  state.startButton = { x: bx, y: by, w: 220, h: 56 };
}

export function drawCountdown(ctx, w, h, count) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(5, 14, 22, 0.45)';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2 - 40, 74, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = count === 'GO!' ? '#22b573' : '#ffb020';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText(count, w / 2, h / 2 - 14);
}

export function drawResults(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(5, 14, 22, 0.62)';
  ctx.fillRect(0, 0, w, h);
  const ordered = [...state.cars].sort((a, b) => (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity) || b.totalProgress - a.totalProgress);
  const playerPos = ordered.indexOf(state.cars[0]) + 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = playerPos === 1 ? '#ffd94d' : '#ffffff';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(playerPos === 1 ? '🏆 YOU WIN THE GRAND PRIX!' : `FINISH — YOU PLACED ${playerPos}${playerPos === 2 ? 'nd' : playerPos === 3 ? 'rd' : 'th'}`, w / 2, 130);
  ctx.fillStyle = '#cfe3ef';
  ctx.font = '20px sans-serif';
  ctx.fillText(`Ember Coast Circuit  •  ${TOTAL_LAPS} laps  •  your best lap ${formatTime(state.cars[0].bestLap)}`, w / 2, 168);
  const bx = w / 2 - 260;
  panel(ctx, bx, 200, 520, 40 + ordered.length * 46, 0.85);
  ctx.font = 'bold 18px sans-serif';
  ordered.forEach((car, i) => {
    const y = 236 + i * 46;
    ctx.fillStyle = car.def.color;
    ctx.beginPath();
    ctx.arc(bx + 34, y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.def.driver} — ${car.def.name}`, bx + 56, y + 6);
    ctx.textAlign = 'right';
    ctx.fillText(car.finishTime !== null ? formatTime(car.finishTime) : 'racing…', bx + 490, y + 6);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press R or ENTER to race again', w / 2, 200 + 40 + ordered.length * 46 + 44);
}
