// Mouse and keyboard input, translated into logical 1280x800 canvas coordinates.
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SWEEP = 4;

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: VIEW.width / 2, y: VIEW.height / 2, down: false, pressed: false, released: false };
  let queued = 0;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
  }

  canvas.addEventListener('pointermove', toLogical);
  canvas.addEventListener('pointerdown', (event) => {
    toLogical(event);
    mouse.down = true;
    mouse.pressed = true;
    queued |= ACTION_CONFIRM;
    event.preventDefault();
  });
  window.addEventListener('pointerup', (event) => {
    toLogical(event);
    mouse.down = false;
    mouse.released = true;
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') queued |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') queued |= ACTION_PAUSE;
    if (event.code === 'KeyS') queued |= ACTION_SWEEP;
    if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  return {
    mouse,
    keys,
    takeActions() {
      const actions = queued;
      queued = 0;
      mouse.pressed = false;
      mouse.released = false;
      return actions;
    },
    sweeping() {
      return mouse.down || keys.has('KeyS');
    },
    consumePress() {
      mouse.pressed = false;
    },
  };
}
