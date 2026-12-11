// input.js — the keyboard. Arrows and WASD walk the four ways, QEZC the
// diagonals; every other key is a verb the run understands.

export const ACTION_CONFIRM = 'confirm';

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  q: [-1, -1], z: [-1, 1], c: [1, 1],
  Q: [-1, -1], Z: [-1, 1], C: [1, 1],
};

export function createInput(onKey) {
  function handler(event) {
    const key = event.key;
    if (key === 'Enter' || key === ' ') {
      onKey({ type: ACTION_CONFIRM });
      event.preventDefault();
      return;
    }
    if (DIRS[key]) {
      onKey({ type: 'move', dx: DIRS[key][0], dy: DIRS[key][1] });
      event.preventDefault();
      return;
    }
    const lower = key.toLowerCase();
    if (lower === 'e') { onKey({ type: 'interact' }); return; }
    if (lower === '.') { onKey({ type: 'wait' }); return; }
    if (lower === 'n') { onKey({ type: 'new' }); return; }
    if (['h', 'a', 'r', 't', 'f'].includes(lower)) { onKey({ type: 'use', key: lower }); return; }
  }
  window.addEventListener('keydown', handler);
  return { detach() { window.removeEventListener('keydown', handler); } };
}
