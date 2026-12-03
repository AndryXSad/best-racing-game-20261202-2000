// Ember Coast Grand Prix — car physics and the AI drivers.
// One step function drives every car: the player from input, the rivals from a
// racing-line follower that brakes for corners and eases off when it is ahead.

import { PHYSICS } from './config.js';
import { nearestSample, curvatureAhead, isOnTrack } from './track.js';

export function makeCar(def, x, y, angle, sampleIndex) {
  return {
    def,
    x, y, angle,
    speed: 0,
    sampleIndex,
    lap: 1,
    progress: 0,       // distance along the track this lap
    totalProgress: 0,  // laps completed * track length + progress
    crossedMid: false, // passed the halfway checkpoint this lap
    boost: 100,
    offTrack: false,
    drifting: false,
    finished: false,
    finishTime: null,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    wobble: 0,         // per-driver AI wobble phase
  };
}

// Advance one car by dt seconds. `drive` is {steer, throttle, brake, boost}.
export function stepCar(car, drive, dt, line) {
  const on = isOnTrack(line, car.x, car.y, car.sampleIndex);
  car.sampleIndex = on.near.index;
  car.offTrack = !on.onTrack;

  const accel = car.offTrack ? PHYSICS.offTrackAccel : PHYSICS.accel;
  const top = car.offTrack
    ? PHYSICS.offTrackMax
    : car.def.topSpeed * (drive.boost && car.boost > 0 ? 1.0 : 1.0);
  const turn = car.offTrack ? PHYSICS.offTrackTurn : PHYSICS.turnRate;

  if (drive.throttle) {
    car.speed += accel * dt;
    if (drive.boost && car.boost > 0 && !car.offTrack) {
      car.speed += PHYSICS.boostAccel * dt;
      car.boost = Math.max(0, car.boost - PHYSICS.boostDrain * dt);
    }
  }
  if (drive.brake) {
    if (car.speed > 0) car.speed -= PHYSICS.brake * dt;
    else car.speed -= PHYSICS.reverseAccel * dt;
  }
  if (!drive.boost || car.offTrack) {
    car.boost = Math.min(100, car.boost + PHYSICS.boostRegen * dt);
  }

  // Drag and speed caps.
  car.speed -= car.speed * PHYSICS.drag * dt;
  car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), PHYSICS.rollingDrag * dt);
  if (car.speed > top) car.speed = top;
  if (car.speed < -PHYSICS.maxReverse) car.speed = -PHYSICS.maxReverse;

  // Steering bites harder the faster the car goes, up to a point; at a standstill
  // the car barely turns, which is what makes slow hairpins feel heavy.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  const steerSign = car.speed >= 0 ? 1 : -1;
  car.angle += drive.steer * turn * speedFactor * steerSign * dt;

  car.drifting = Math.abs(drive.steer) > 0.6 && Math.abs(car.speed) > 300 && !car.offTrack;
  if (car.drifting) car.speed -= 14 * dt;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
}

// Update lap bookkeeping from the car's track position. Returns 'lap' when a
// lap is completed, 'finish' when the race distance is done, else null.
export function updateLap(car, line, raceTime, totalLaps) {
  const count = line.points.length;
  const s = line.points[car.sampleIndex].s;
  const prev = car.progress;
  car.progress = s;
  // Halfway checkpoint: only counts when the car actually drives through the
  // middle of the circuit this lap (a transition, not a starting position —
  // the grid sits behind the start line, past the halfway mark in s).
  if (prev < line.length * 0.55 && s >= line.length * 0.55) car.crossedMid = true;
  // Wrap: progress jumped from near the end back to near the start.
  if (prev > line.length * 0.85 && s < line.length * 0.15 && car.crossedMid) {
    car.crossedMid = false;
    const lapTime = raceTime - car.lapStart;
    car.lapTimes.push(lapTime);
    if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lapStart = raceTime;
    car.lap += 1;
    car.totalProgress = (car.lap - 1) * line.length + s;
    if (car.lap > totalLaps) {
      car.finished = true;
      car.finishTime = raceTime;
      return 'finish';
    }
    return 'lap';
  }
  car.totalProgress = (car.lap - 1) * line.length + s;
  return null;
}

// AI driver: follow the racing line, brake early for corners, lift off when the
// car ahead is close. Returns a drive object like the player's input.
export function aiDrive(car, line, raceTime, carsAhead) {
  const pts = line.points;
  const count = pts.length;
  const ahead = pts[(car.sampleIndex + 26) % count];
  const far = pts[(car.sampleIndex + 70) % count];
  const targetAngle = Math.atan2(ahead.y - car.y, ahead.x - car.x);
  let diff = targetAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Corner speed: the sharper the bend ahead, the slower the target.
  const bend = Math.abs(curvatureAhead(line, car.sampleIndex, 70));
  const bendFar = Math.abs(curvatureAhead(line, car.sampleIndex, 140));
  const cornerSpeed = 560 - Math.min(330, (bend + bendFar * 0.6) * 620);
  let target = Math.min(car.def.topSpeed, cornerSpeed) * car.def.skill;

  // Gentle rubber-banding: a rival far behind pushes a little harder.
  const gap = carsAhead;
  if (gap > 500) target *= 1.06;
  if (gap < -500) target *= 0.96;

  // A little human wobble so rivals do not drive on rails.
  const wobble = Math.sin(raceTime * 1.7 + car.wobble) * 0.12;
  const drive = {
    steer: Math.max(-1, Math.min(1, steer + wobble)),
    throttle: car.speed < target,
    brake: car.speed > target + 40,
    boost: false,
  };
  // Brake hard when the corner is sharp and the car is still fast.
  if (bend > 0.55 && car.speed > 300) drive.brake = true;
  return drive;
}

// Soft bumper-car collision: push two overlapping cars apart and swap a little speed.
export function resolveCollisions(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 30;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed = avg * 0.92;
        b.speed = avg * 0.92;
      }
    }
  }
}
