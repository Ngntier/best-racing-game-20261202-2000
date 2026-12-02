// Ember Circuit — one clear job: the race itself. It owns the six cars, the
// countdown, lap counting, positions, collisions between cars, and the
// particles and skid marks the race leaves behind. It does not draw anything.
import { CAR, DRIVERS, LAPS, RACE, TRACK } from './config.js';
import { createCar, stepCar } from './car.js';
import { driveAI } from './ai.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;

export function createWorld(track, rng) {
  const cars = [];
  // The grid: two columns behind the start/finish line, player at the back so
  // the race is a fight forward. Sample 0 is the line; the grid sits behind it.
  const gridSlots = [
    [150, -34], [150, 34], [105, -34], [105, 34], [60, -34], [60, 34],
  ];
  for (let i = 0; i < DRIVERS.length; i += 1) {
    const driver = DRIVERS[i];
    const back = track.pointAt(0, -gridSlots[i][0]);
    const t = track.tangent[back.index];
    const x = back.x + -t[1] * gridSlots[i][1];
    const y = back.y + t[0] * gridSlots[i][1];
    const angle = Math.atan2(t[1], t[0]);
    const car = createCar(driver, x, y, angle);
    car.line = (i % 3 - 1) * 22 + rng.range(-6, 6);
    car.prevIndex = back.index;
    // Progress starts just behind the line, so the first crossing counts lap 1.
    car.progress = -gridSlots[i][0];
    cars.push(car);
  }
  return {
    track,
    rng,
    cars,
    player: cars[0],
    phase: 'countdown',
    countdown: RACE.countdown,
    raceMs: 0,
    elapsed: 0,
    over: false,
    winner: null,
    particles: [],
    skids: [],
    events: 0,
    message: '',
    messageUntil: 0,
    finishedCount: 0,
  };
}

export function resetWorld(world) {
  const fresh = createWorld(world.track, world.rng);
  Object.assign(world, fresh);
}

function collideCars(cars) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 34;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        // A nudge costs both cars a little speed; the faster one keeps more.
        const swap = (a.speed + b.speed) / 2;
        a.speed = a.speed * 0.92 + swap * 0.04;
        b.speed = b.speed * 0.92 + swap * 0.04;
      }
    }
  }
}

function spawnParticles(world, car, near) {
  if (car.drifting && Math.abs(car.speed) > 250) {
    const back = -1;
    const bx = car.x + Math.cos(car.angle) * CAR.length * 0.5 * back;
    const by = car.y + Math.sin(car.angle) * CAR.length * 0.5 * back;
    world.particles.push({
      x: bx, y: by, vx: -Math.cos(car.angle) * 40, vy: -Math.sin(car.angle) * 40,
      life: 0.7, max: 0.7, size: 9, kind: 'smoke',
    });
    // Skid marks: a short dark segment at each rear wheel, fading slowly.
    const lx = -Math.sin(car.angle);
    const ly = Math.cos(car.angle);
    for (const side of [-1, 1]) {
      world.skids.push({
        x1: bx + lx * side * 8, y1: by + ly * side * 8,
        x2: bx + lx * side * 8 - Math.cos(car.angle) * car.speed * 0.016,
        y2: by + ly * side * 8 - Math.sin(car.angle) * car.speed * 0.016,
        life: 5,
      });
    }
  }
  if (car.scraping) {
    world.particles.push({
      x: car.x, y: car.y, vx: world.rng.range(-120, 120), vy: world.rng.range(-120, 120),
      life: 0.35, max: 0.35, size: 3, kind: 'spark',
    });
  }
  if (car.offTrack && Math.abs(car.speed) > 120) {
    world.particles.push({
      x: car.x, y: car.y, vx: world.rng.range(-40, 40), vy: world.rng.range(-40, 40),
      life: 0.5, max: 0.5, size: 7, kind: 'dust',
    });
  }
}

// Advance the race one fixed step. `drive` is the player's input; the AI drives
// the other five. Returns an event bitmask (EVENT_LAP, EVENT_FINISH).
export function stepWorld(world, drive, dt) {
  world.events = 0;
  world.elapsed += dt;
  if (world.phase === 'countdown') {
    world.countdown -= dt;
    if (world.countdown <= 0) {
      world.phase = 'racing';
      world.message = 'GO!';
      world.messageUntil = world.elapsed + 1;
    }
    return 0;
  }
  if (world.phase !== 'racing') return 0;
  world.raceMs += dt * 1000;
  const player = world.player;
  for (const car of world.cars) {
    const input = car === player ? drive : driveAI(car, world.track, player.progress, world.rng);
    // stepCar updates prevIndex itself, so remember where the car was first:
    // the index delta (wrapped to the short way round the loop) is the progress.
    const before = car.prevIndex;
    const near = stepCar(car, input, dt, world.track);
    let delta = near.index - before;
    if (delta > world.track.count / 2) delta -= world.track.count;
    if (delta < -world.track.count / 2) delta += world.track.count;
    car.progress += delta;
    car.prevIndex = near.index;
    // A lap completes each time progress crosses another full loop.
    const lap = Math.floor(car.progress / world.track.count);
    if (lap > car.lap) {
      car.lap = lap;
      const lapMs = world.raceMs - car.lapStart;
      car.lapStart = world.raceMs;
      car.lapTimes.push(lapMs);
      if (car.bestLap === null || lapMs < car.bestLap) car.bestLap = lapMs;
      if (car === player) {
        if (car.lap >= LAPS) {
          finishCar(world, car);
        } else {
          world.events |= EVENT_LAP;
          world.message = car.lap === LAPS - 1 ? 'FINAL LAP' : `LAP ${car.lap + 1}/${LAPS}`;
          world.messageUntil = world.elapsed + 1.6;
        }
      } else if (car.lap >= LAPS) {
        finishCar(world, car);
      }
    }
    spawnParticles(world, car, near);
  }
  collideCars(world.cars);
  // Particles and skid marks age out.
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.skids.length - 1; i >= 0; i -= 1) {
    world.skids[i].life -= dt;
    if (world.skids[i].life <= 0) world.skids.splice(i, 1);
  }
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);
  if (world.skids.length > 500) world.skids.splice(0, world.skids.length - 500);
  return world.events;
}

function finishCar(world, car) {
  if (car.finished) return;
  car.finished = true;
  car.finishMs = world.raceMs;
  world.finishedCount += 1;
  if (car === world.player) {
    world.phase = 'over';
    world.over = true;
    world.events |= EVENT_FINISH;
  }
}

// Position of a car right now: finished cars first by finish time, then by
// how far around the track the rest have got.
export function positionOf(world, car) {
  const sorted = [...world.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  return sorted.indexOf(car) + 1;
}

export function formatMs(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const frac = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(frac).padStart(3, '0')}`;
}
