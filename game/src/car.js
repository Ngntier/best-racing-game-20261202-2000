// Ember Circuit — one clear job: one car's physics. A car has a position, a
// heading and a speed along that heading, plus a lateral drift that bleeds away
// with grip. Steering at speed slides the tail out (drift); grass is slow and
// the track edge scrapes speed off. The same step drives the player and the AI.
import { CAR, TRACK } from './config.js';

export function createCar(driver, x, y, angle) {
  return {
    driver,
    x,
    y,
    angle,
    speed: 0,
    drift: 0,
    // Racing-line offset the AI holds, in world pixels from the centreline.
    line: 0,
    // Continuous race progress: lap * track.count + nearest sample index.
    progress: 0,
    prevIndex: 0,
    lap: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishMs: null,
    offTrack: false,
    scraping: false,
    drifting: false,
    wrongWay: false,
    spin: 0,
  };
}

// `drive` is { throttle: 0..1, brake: 0..1, steer: -1..1, handbrake: bool }.
export function stepCar(car, drive, dt, track) {
  const onGrass = car.offTrack;
  const maxSpeed = onGrass ? CAR.offTrackMax : CAR.maxSpeed;
  if (drive.throttle > 0 && car.speed < maxSpeed) {
    car.speed += CAR.accel * drive.throttle * dt * (onGrass ? 0.55 : 1);
  }
  if (drive.brake > 0) {
    car.speed -= CAR.brake * drive.brake * dt;
    if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;
  } else if (drive.throttle <= 0) {
    // Coast: gentle drag, stronger off the asphalt.
    car.speed -= car.speed * (onGrass ? 0.9 : 0.22) * dt;
    if (Math.abs(car.speed) < 4) car.speed = 0;
  }
  if (car.speed > maxSpeed) car.speed -= (car.speed - maxSpeed) * 2.4 * dt;

  // Steering bites harder at low speed and washes out at the top end.
  const spd = Math.abs(car.speed);
  const steerAuthority = 1 / (1 + spd / 260);
  const steer = drive.steer * CAR.steerRate * steerAuthority;
  car.angle += steer * dt * Math.sign(car.speed || 1) * Math.min(1, spd / 60 + 0.15);

  // Drift: hard steering at speed throws the tail out; the handbrake throws it
  // out harder. Drift is lateral velocity that grip then bleeds away.
  const hardTurn = Math.abs(drive.steer) > 0.55 && spd > 330;
  car.drifting = hardTurn || (drive.handbrake && spd > 200);
  if (car.drifting) {
    car.drift += drive.steer * (drive.handbrake ? 300 : 170) * dt;
  }
  const grip = car.drifting ? CAR.driftGrip : onGrass ? CAR.offTrackGrip : CAR.grip;
  car.drift -= car.drift * grip * dt;
  car.drift = Math.max(-260, Math.min(260, car.drift));

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  // Lateral direction (right of the nose).
  const lx = -fy;
  const ly = fx;
  car.x += (fx * car.speed + lx * car.drift) * dt;
  car.y += (fy * car.speed + ly * car.drift) * dt;

  // Track edge: the car may not leave the ribbon by more than its own half.
  const near = track.nearest(car.x, car.y, car.prevIndex);
  const limit = TRACK.halfWidth - 8;
  car.offTrack = near.dist > TRACK.halfWidth;
  car.scraping = false;
  if (near.dist > limit) {
    const excess = near.dist - limit;
    const t = track.tangent[near.index];
    // Push back toward the centreline: the car sits at side * left-normal, so
    // the way home is the opposite of that direction.
    const nx = t[1] * Math.sign(near.side);
    const ny = -t[0] * Math.sign(near.side);
    car.x += nx * excess;
    car.y += ny * excess;
    car.speed *= 1 - Math.min(0.5, 1.6 * dt);
    car.drift *= 0.6;
    car.scraping = true;
  }
  // Wrong way: the car is travelling against the centreline direction.
  const dot = fx * track.tangent[near.index][0] + fy * track.tangent[near.index][1];
  car.wrongWay = car.speed > 60 && dot < -0.25;
  car.prevIndex = near.index;
  return near;
}
