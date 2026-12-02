// Ember Circuit — boot and the one loop: input is read every frame, the race
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and race over.
//
// ?seed=N fixes the race. ?shot=start|race|drift|finish (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { LAPS, RACE, STEP } from './config.js';
import { createRandom } from './random.js';
import { createTrack } from './track.js';
import { createWorld, EVENT_FINISH, EVENT_LAP, formatMs, positionOf, resetWorld, stepWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = createTrack();
const world = createWorld(track, createRandom(seed));
const renderer = createRenderer(canvas);
renderer.buildDecor(track);

function readBest() {
  try {
    const stored = window.localStorage.getItem(RACE.bestKey) ?? '0';
    return Number.parseInt(stored, 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(RACE.bestKey, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let buttons = {};

  // Screen readers (and anyone watching the page's text) hear the screen changes and each lap.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    input.takeActions();
    announce('Racing. 3 laps, 6 cars. Lights out!');
  }

  function endRace() {
    screen = SCREEN_OVER;
    input.takeActions();
    const ms = world.player.finishMs;
    if (ms !== null && (best === 0 || ms < best)) {
      best = ms;
      saveBest(best);
    }
    announce(`Race over. You finished P${positionOf(world, world.player)} in ${formatMs(ms)}. Best ${formatMs(best)}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const mouse = input.takeMouse();
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER)) {
      startRace();
      return;
    }
    if (screen === SCREEN_TITLE) {
      const b = buttons.startButton;
      const clickedStart = mouse.clicked && b && mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
      if (actions & ACTION_CONFIRM || clickedStart) startRace();
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM || mouse.clicked) startRace();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const events = stepWorld(world, input.drive(), STEP);
    if (events & EVENT_FINISH) endRace();
    else if (events & EVENT_LAP) {
      announce(`Lap ${Math.min(LAPS, world.player.lap + 1)} of ${LAPS}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    buttons = renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running race rather than letting rivals pull away unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Circuit. Press Space or click to start the race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
