// Ember Coast Grand Prix — staged screenshot scenes.
// ?shot=start|play|end (with &seed=1) paints one deterministic scene from the
// real race simulation instead of running the live loop, then sets
// window.__shotReady so a screenshot tool knows the frame is done. The scenes
// use the same physics, track and renderer as the live game, so the screenshots
// are real renders of the game's own code.

import { CARS, TOTAL_LAPS } from './config.js';
import { buildCentreline, gridSlot } from './track.js';
import { makeCar, stepCar, updateLap, aiDrive } from './physics.js';

export function stageShot(shot, line) {
  const cars = CARS.map((def, i) => {
    const slot = gridSlot(line, i);
    const car = makeCar(def, slot.x, slot.y, slot.angle, slot.index);
    car.progress = line.points[slot.index].s;
    car.totalProgress = car.progress;
    return car;
  });
  const state = {
    cars,
    line,
    phase: 'racing',
    raceTime: 0,
    position: 1,
    lastLapFlash: 0,
    startButton: null,
    particles: [],
  };
  if (shot === 'start') {
    // The grid on the start straight, countdown about to begin: camera wide.
    state.phase = 'countdown';
    state.countdown = '3';
    state.cameraMode = 'overview';
    return state;
  }
  if (shot === 'end') {
    // A finished race: the player won on the last lap, results on screen.
    state.phase = 'finished';
    state.raceTime = 53.432;
    cars[0].lap = TOTAL_LAPS;
    cars[0].lapTimes = [17.204, 18.118, 18.110];
    cars[0].bestLap = 17.204;
    cars[0].finished = true;
    cars[0].finishTime = 53.432;
    cars[1].finishTime = 55.905;
    cars[2].finishTime = 59.271;
    cars[3].finishTime = 64.640;
    cars[0].totalProgress = TOTAL_LAPS * line.length;
    cars[1].totalProgress = TOTAL_LAPS * line.length - 260;
    cars[2].totalProgress = TOTAL_LAPS * line.length - 900;
    cars[3].totalProgress = TOTAL_LAPS * line.length - 1700;
    // Park the cars just past the finish line, player first.
    const s0 = line.points[0];
    cars.forEach((car, i) => {
      const idx = (30 + i * 22) % line.points.length;
      const p = line.points[idx];
      car.x = p.x + (i % 2 === 0 ? -16 : 16);
      car.y = p.y + (i % 2 === 0 ? -10 : 10);
      car.angle = p.angle;
      car.speed = 0;
    });
    state.cameraMode = 'overview';
    return state;
  }
  // 'play': simulate the real race forward with the AI and a scripted player
  // drive (full throttle, steering toward the racing line) so the mid-race
  // frame shows a genuine chase, lap 2, with speed and a close field.
  state.cameraMode = 'chase';
  const dt = 1 / 60;
  let t = 0;
  const player = cars[0];
  while (t < 26) {
    const drive = aiDrive(player, line, t, 0);
    drive.boost = t > 20 && t < 24;
    for (const car of cars) {
      const d = car === player ? drive : aiDrive(car, line, t, car.totalProgress - player.totalProgress);
      stepCar(car, d, dt, line);
      updateLap(car, line, t, TOTAL_LAPS);
    }
    t += dt;
  }
  state.raceTime = 26;
  state.cars.sort((a, b) => b.totalProgress - a.totalProgress);
  state.position = state.cars.indexOf(player) + 1;
  // Put the player back at index 0 for the HUD (it reads cars[0] as the player).
  state.cars = [player, ...state.cars.filter((c) => c !== player)];
  state.position = [...state.cars].sort((a, b) => b.totalProgress - a.totalProgress).indexOf(player) + 1;
  return state;
}
