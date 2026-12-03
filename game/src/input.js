// Ember Coast Grand Prix — keyboard and mouse input.
// Held keys steer and accelerate; one-shot presses (start, restart, mute,
// pause) are consumed once by the game loop.

export const ACTION_START = 1;
export const ACTION_RESTART = 2;
export const ACTION_MUTE = 4;
export const ACTION_PAUSE = 8;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'boost', ShiftRight: 'boost',
};

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, boost: false };
  let pressed = 0;
  let pointer = { x: 0, y: 0, clicked: false };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (action) {
      held[action] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') { pressed |= ACTION_START; event.preventDefault(); }
    if (event.code === 'KeyR') pressed |= ACTION_RESTART;
    if (event.code === 'KeyM') pressed |= ACTION_MUTE;
    if (event.code === 'KeyP' || event.code === 'Escape') pressed |= ACTION_PAUSE;
  }

  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held[action] = false;
  }

  function onPointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top, clicked: true };
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    held,
    // One-shot presses since the last call, as ACTION_* flags.
    takePressed() {
      const value = pressed;
      pressed = 0;
      return value;
    },
    takeClick() {
      const value = pointer.clicked ? { x: pointer.x, y: pointer.y } : null;
      pointer.clicked = false;
      return value;
    },
  };
}
