// Ember Circuit — one clear job: the screenshot scenes behind
// ?shot=start|race|drift|finish. Each one plays the real race forward from the
// grid for a fixed number of steps, steered by the same AI brain that drives
// the rivals, so the frame is what a real race looks like and the same seed
// always gives the same frame.
import { STEP } from './config.js';
import { drivePlayerShot } from './ai.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const SAMPLE = STEP;
const START_SECONDS = 2.0;
const RACE_SECONDS = 34;
const DRIFT_SEARCH_SECONDS = 120;
const FINISH_LIMIT_SECONDS = 420;

// Step the world with the autopilot driving the player's car.
function autopilotStep(world) {
  const drive = drivePlayerShot(world.player, world.track, world.rng);
  stepWorld(world, drive, SAMPLE);
}

function runFor(world, seconds) {
  for (let i = 0; i < seconds / SAMPLE; i += 1) autopilotStep(world);
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the grid under the red lights. race: mid-race on the back straight
 * with the pack around. drift: the hairpin, tail out, smoke in the air.
 * finish: the race-over panel with the final time. Any other name is start.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name !== 'race' && name !== 'drift' && name !== 'finish') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) stepWorld(world, { throttle: 0, brake: 0, steer: 0, handbrake: false }, SAMPLE);
    // The grid under the red lights, HUD up: the play screen, not the title.
    return { screen: SCREEN_PLAY };
  }
  if (name === 'finish') {
    for (let i = 0; i < FINISH_LIMIT_SECONDS / SAMPLE; i += 1) {
      autopilotStep(world);
      if (world.over) break;
    }
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'drift') {
    // Hunt for a frame where the player is really drifting: hard steering at
    // speed through the hairpin, smoke trailing. The autopilot gets a
    // handbrake tap whenever it carries speed into a sharp corner, which is
    // what throws the tail out. The search is deterministic for a fixed seed,
    // so the shot never changes between runs.
    for (let i = 0; i < DRIFT_SEARCH_SECONDS / SAMPLE; i += 1) {
      const p = world.player;
      const drive = drivePlayerShot(p, world.track, world.rng);
      const cornering = world.track.maxCurveAhead(p.prevIndex, 30) > 0.05;
      if (cornering && Math.abs(p.speed) > 300) drive.handbrake = true;
      stepWorld(world, drive, SAMPLE);
      if (p.drifting && Math.abs(p.speed) > 330 && world.elapsed > 12) {
        return { screen: SCREEN_PLAY };
      }
      if (world.over) break;
    }
    return { screen: SCREEN_PLAY };
  }
  runFor(world, RACE_SECONDS);
  return { screen: SCREEN_PLAY };
}
