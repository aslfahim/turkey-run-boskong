// Keyboard and mouse input. The turkey moves with WASD or the arrow keys,
// or by holding the mouse button: it steers toward the pointer. Space or a
// click confirms on menus; P pauses; M mutes. Every action is edge-triggered
// through takeActions() so a held key never double-fires a menu choice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let queuedActions = 0;
  let pointerDown = false;
  let pointerX = 0;
  let pointerY = 0;
  let pointerSeen = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVE_KEYS[event.code] || event.code === 'Space') event.preventDefault();
    held.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') queuedActions |= ACTION_CONFIRM;
    else if (event.code === 'KeyP' || event.code === 'Escape') queuedActions |= ACTION_PAUSE;
    else if (event.code === 'KeyM') queuedActions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pointerDown = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    pointerDown = true;
    pointerSeen = true;
    pointerX = point.x;
    pointerY = point.y;
    queuedActions |= ACTION_CONFIRM;
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointerDown) return;
    const point = canvasPoint(event);
    pointerX = point.x;
    pointerY = point.y;
  });
  window.addEventListener('pointerup', () => {
    pointerDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** The movement vector for this frame, normalized, from keys or mouse. */
    direction(turkeyX, turkeyY) {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const vector = MOVE_KEYS[code];
        if (vector) {
          x += vector[0];
          y += vector[1];
        }
      }
      if (x !== 0 || y !== 0) {
        const length = Math.hypot(x, y);
        return { x: x / length, y: y / length };
      }
      if (pointerDown && pointerSeen) {
        const dx = pointerX - turkeyX;
        const dy = pointerY - turkeyY;
        const distance = Math.hypot(dx, dy);
        if (distance > 14) return { x: dx / distance, y: dy / distance };
      }
      return { x: 0, y: 0 };
    },
    /** True while the mouse button is held down on the canvas. */
    get pointerHeld() {
      return pointerDown;
    },
    /** Take and clear the queued edge-triggered actions. */
    takeActions() {
      const actions = queuedActions;
      queuedActions = 0;
      return actions;
    },
  };
}
