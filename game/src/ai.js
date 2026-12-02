// Ember Circuit — one clear job: the AI driver. Each rival chases a point ahead
// on its own racing line, brakes early for corners (the sharper the turn ahead,
// the slower the target speed), and rubber-bands gently so the field stays
// close for the whole race instead of spreading out and vanishing.
import { CAR, TRACK } from './config.js';

export function driveAI(car, track, playerProgress, rng) {
  const near = track.nearest(car.x, car.y, car.prevIndex);
  const speed = Math.abs(car.speed);
  // Look further ahead the faster the car is going.
  const look = 90 + speed * 0.55;
  const target = track.pointAt(near.index, look);
  // The racing line: each car holds its own offset from the centreline, and
  // cuts toward the inside of the next corner.
  const curveAhead = track.maxCurveAhead(near.index, 60);
  const inside = curveAhead > 0 ? 1 : -1;
  const lineOffset = car.line + inside * Math.min(26, Math.abs(curveAhead) * 500);
  const t = track.tangent[target.index];
  const tx = target.x + -t[1] * lineOffset;
  const ty = target.y + t[0] * lineOffset;
  const dx = tx - car.x;
  const dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Target speed: full pace on the straights, braking early for the corners.
  // Corner sharpness is the biggest turn over the stretch the car can cover
  // while braking (a few hundred pixels); the thresholds are the tangent turn
  // over six spline samples, so ~0.03 is a gentle kink and ~0.16 a hairpin.
  const sharp = track.maxCurveAhead(near.index, Math.round(25 + speed * 0.12));
  let targetSpeed = CAR.maxSpeed * car.driver.skill;
  if (sharp > 0.05) targetSpeed = Math.min(targetSpeed, 470);
  if (sharp > 0.1) targetSpeed = Math.min(targetSpeed, 360);
  if (sharp > 0.16) targetSpeed = Math.min(targetSpeed, 270);
  // Rubber band: a rival far behind the player finds a little extra pace, a
  // rival far ahead eases off, so the pack never strings out.
  const gap = playerProgress - car.progress;
  if (gap > 400) targetSpeed *= 1.07;
  else if (gap < -400) targetSpeed *= 0.94;

  // A little human wobble so no two rivals drive the identical line.
  const wobble = Math.sin(car.progress * 0.01 + car.line) * 0.08;
  return {
    throttle: speed < targetSpeed ? 1 : 0,
    brake: speed > targetSpeed + 25 ? 1 : 0,
    steer: Math.max(-1, Math.min(1, steer + wobble)),
    handbrake: false,
  };
}

// The autopilot used by the screenshot scenes: the same AI brain, driving the
// player's car from the grid so a staged frame is a real race in progress.
export function drivePlayerShot(car, track, rng) {
  return driveAI(car, track, car.progress, rng);
}
