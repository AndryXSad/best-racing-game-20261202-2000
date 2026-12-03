// Ember Coast Grand Prix — game loop and race state machine.
// Phases: title -> countdown -> racing -> finished. The loop runs at the
// display refresh rate with a fixed physics step, and the camera chases the
// player car. ?shot=start|play|end (with &seed=1) stages a screenshot scene
// instead of running the loop, paints it twice and sets window.__shotReady.

import { CARS, TOTAL_LAPS, COUNTDOWN_SECONDS, VIEW } from './config.js';
import { buildCentreline, gridSlot } from './track.js';
import { createInput, ACTION_START, ACTION_RESTART, ACTION_MUTE, ACTION_PAUSE } from './input.js';
import { makeCar, stepCar, updateLap, aiDrive, resolveCollisions } from './physics.js';
import { createAudio } from './audio.js';
import { createRenderer, drawHud, drawTitle, drawCountdown, drawResults, formatTime } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const line = buildCentreline();
const renderer = createRenderer(line);
const input = createInput(canvas);
const audio = createAudio();

let state = null;
let particles = [];
let camera = { x: 1300, y: 850, zoom: VIEW.overviewZoom };
let paused = false;

function newRace() {
  const cars = CARS.map((def, i) => {
    const slot = gridSlot(line, i);
    const car = makeCar(def, slot.x, slot.y, slot.angle, slot.index);
    // The grid sits near the end of the lap in s: seed progress from the
    // grid slot so the halfway checkpoint cannot trip on the first frame.
    car.progress = line.points[slot.index].s;
    car.totalProgress = car.progress;
    return car;
  });
  return {
    cars, line,
    phase: 'title',
    raceTime: 0,
    countdown: COUNTDOWN_SECONDS,
    countdownTimer: 0,
    position: 4,
    lastLapFlash: 0,
    startButton: null,
    cameraMode: 'chase',
  };
}

function startCountdown() {
  state.phase = 'countdown';
  state.countdown = COUNTDOWN_SECONDS;
  state.countdownTimer = 0;
  state.raceTime = 0;
  for (const car of state.cars) {
    car.lapStart = 0;
    car.speed = 0;
  }
  audio.unlock();
  audio.countdown(false);
}

function spawnParticles(car, kind) {
  for (let i = 0; i < 3; i++) {
    particles.push({
      x: car.x - Math.cos(car.angle) * 18 + (Math.random() - 0.5) * 14,
      y: car.y - Math.sin(car.angle) * 18 + (Math.random() - 0.5) * 14,
      size: kind === 'smoke' ? 7 : 3,
      color: kind === 'smoke' ? '#cfc8bd' : kind === 'sand' ? '#e8d29a' : '#ffd94d',
      life: 0.6,
      maxLife: 0.6,
      vx: (Math.random() - 0.5) * 30,
      vy: (Math.random() - 0.5) * 30,
    });
  }
}

function update(dt) {
  const pressed = input.takePressed();
  const click = input.takeClick();
  if (pressed & ACTION_MUTE) {
    const muted = audio.toggleMute();
    statusEl.textContent = muted ? 'Sound muted' : 'Sound on';
  }
  if (pressed & ACTION_PAUSE) paused = !paused;
  if (paused) return;

  if (click && state.phase === 'title' && state.startButton) {
    const b = state.startButton;
    if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
      startCountdown();
      return;
    }
  }
  if ((pressed & ACTION_START) && state.phase === 'title') startCountdown();
  if ((pressed & (ACTION_RESTART | ACTION_START)) && state.phase === 'finished') {
    state = newRace();
    startCountdown();
    return;
  }
  if ((pressed & ACTION_RESTART) && (state.phase === 'racing' || state.phase === 'countdown')) {
    state = newRace();
    startCountdown();
    return;
  }

  if (state.phase === 'countdown') {
    state.countdownTimer += dt;
    const n = COUNTDOWN_SECONDS - Math.floor(state.countdownTimer);
    if (n !== state.countdown && n > 0) {
      state.countdown = n;
      audio.countdown(false);
    }
    if (state.countdownTimer >= COUNTDOWN_SECONDS) {
      state.phase = 'racing';
      state.countdown = 'GO!';
      audio.countdown(true);
      statusEl.textContent = 'Race started. Lap 1 of 3.';
    }
    return;
  }

  if (state.phase !== 'racing') return;

  state.raceTime += dt;
  const player = state.cars[0];
  const held = input.held;
  const drive = {
    steer: (held.left ? -1 : 0) + (held.right ? 1 : 0),
    throttle: held.up,
    brake: held.down,
    boost: held.boost,
  };
  stepCar(player, drive, dt, line);
  if (player.drifting) spawnParticles(player, 'smoke');
  if (player.offTrack && Math.abs(player.speed) > 60) spawnParticles(player, 'sand');

  for (const car of state.cars) {
    if (car === player) continue;
    const gap = car.totalProgress - player.totalProgress;
    stepCar(car, aiDrive(car, line, state.raceTime, gap), dt, line);
    if (car.drifting) spawnParticles(car, 'smoke');
  }
  resolveCollisions(state.cars);

  for (const car of state.cars) {
    const event = updateLap(car, line, state.raceTime, TOTAL_LAPS);
    if (event === 'lap' && car === player) {
      audio.lap();
      state.lastLapFlash = 2.5;
      statusEl.textContent = `Lap ${Math.min(car.lap, TOTAL_LAPS)} of ${TOTAL_LAPS}. Best lap ${formatTime(car.bestLap)}.`;
      if (car.lap === TOTAL_LAPS) state.lastLapFlash = 3;
    }
    if (event === 'finish' && car === player) {
      state.phase = 'finished';
      audio.fanfare();
      statusEl.textContent = `Race finished in ${formatTime(car.finishTime)}.`;
    }
  }
  // AI cars keep racing to the line after the player finishes.
  if (state.phase === 'finished') {
    for (const car of state.cars) {
      if (!car.finished) {
        stepCar(car, aiDrive(car, line, state.raceTime, 0), dt, line);
        updateLap(car, line, state.raceTime, TOTAL_LAPS);
      }
    }
  }

  const ordered = [...state.cars].sort((a, b) => b.totalProgress - a.totalProgress);
  state.position = ordered.indexOf(player) + 1;
  state.lastLapFlash = Math.max(0, state.lastLapFlash - dt);
  audio.engine(player.speed, player.drifting, true);

  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  particles = particles.filter((p) => p.life > 0);
}

function draw() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const player = state.cars[0];

  // Camera: chase the player; overview for the title and staged wide shots.
  let targetZoom = VIEW.chaseZoom;
  let tx = player.x + Math.cos(player.angle) * 130;
  let ty = player.y + Math.sin(player.angle) * 130;
  if (state.phase === 'title' || state.cameraMode === 'overview') {
    targetZoom = VIEW.overviewZoom;
    tx = 1300;
    ty = 850;
  }
  if (shot) {
    // Staged screenshots paint only twice: snap the camera, do not lerp.
    camera.zoom = targetZoom;
    camera.x = tx;
    camera.y = ty;
  } else {
    camera.zoom += (targetZoom - camera.zoom) * 0.06;
    camera.x += (tx - camera.x) * 0.08;
    camera.y += (ty - camera.y) * 0.08;
  }

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  renderer.drawTrack(ctx);
  renderer.drawParticles(ctx, particles);
  for (const car of state.cars) renderer.drawCar(ctx, car);
  ctx.restore();

  if (state.phase === 'title') drawTitle(ctx, w, h, state);
  else if (state.phase === 'countdown') {
    drawHud(ctx, w, h, state);
    drawCountdown(ctx, w, h, String(state.countdown));
  } else if (state.phase === 'racing') {
    drawHud(ctx, w, h, state);
  } else if (state.phase === 'finished') {
    drawResults(ctx, w, h, state);
  }
  if (paused) {
    ctx.fillStyle = 'rgba(5, 14, 22, 0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', w / 2, h / 2);
  }
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

window.addEventListener('resize', resize);
resize();

if (shot) {
  // Screenshot staging: paint the scene twice and signal readiness.
  state = stageShot(shot, line);
  particles = [];
  draw();
  draw();
  window.__shotReady = true;
} else {
  state = newRace();
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
