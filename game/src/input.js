// Ember Circuit — one clear job: keyboard and mouse input. Arrows or WASD drive,
// Space brakes (and confirms), R restarts instantly, P pauses, and a click or
// tap does whatever the button under it says. The game loop pulls actions out
// once a frame; holding a key keeps steering.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'brake',
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let mouse = { x: 0, y: 0, clicked: false };

  function onKeyDown(event) {
    const name = KEYMAP[event.code];
    if (name) {
      held.add(name);
      // Space is both the brake and the confirm key: the game loop only acts
      // on confirm while a menu screen is showing, and drains it on every
      // screen change, so braking through the finish line cannot restart.
      if (event.code === 'Space') actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyR') {
      actions |= ACTION_RESTART;
    }
  }

  function onKeyUp(event) {
    const name = KEYMAP[event.code];
    if (name) held.delete(name);
  }

  function onPointer(event) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      clicked: true,
    };
    actions |= ACTION_CONFIRM;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointer);

  return {
    // { throttle, brake, steer, handbrake } for this frame.
    drive() {
      const up = held.has('up');
      const down = held.has('down');
      const left = held.has('left');
      const right = held.has('right');
      return {
        throttle: up ? 1 : 0,
        brake: down || held.has('brake') ? 1 : 0,
        steer: (left ? -1 : 0) + (right ? 1 : 0),
        handbrake: held.has('brake') && up,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeMouse() {
      const taken = mouse;
      mouse = { x: 0, y: 0, clicked: false };
      return taken;
    },
  };
}
