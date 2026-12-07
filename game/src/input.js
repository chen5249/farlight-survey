// Keyboard and mouse state, kept apart from the game rules: the world asks
// this module what the player is doing, and never touches the DOM events itself.
const keys = new Set();
let mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

const THRUST_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);

export function attachInput(canvas, handlers) {
  window.addEventListener('keydown', (event) => {
    if (THRUST_KEYS.has(event.code) || event.code === 'Space') event.preventDefault();
    if (!event.repeat) keys.add(event.code);
    if (handlers.onKey) handlers.onKey(event.code);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
    if (handlers.onClick) handlers.onClick(mouse.x, mouse.y);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });
}

/** The thrust direction the player is holding, as a unit-ish vector (0,0 when idle). */
export function thrustVector() {
  let x = 0;
  let y = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
  if (x !== 0 && y !== 0) {
    const len = Math.hypot(x, y);
    x /= len;
    y /= len;
  }
  return { x, y };
}

export function scanPressed() {
  return keys.has('Space');
}

export function mousePosition() {
  return { x: mouse.x, y: mouse.y };
}

/** True once after a click, until read. */
export function takeClick() {
  if (!mouse.clicked) return null;
  mouse.clicked = false;
  return { x: mouse.clickX, y: mouse.clickY };
}
