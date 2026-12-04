// Keyboard and mouse input. Keys are the source of truth for thrust;
// mouse clicks select planets on the canvas. All handlers are plain DOM listeners.
export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    brake: false,
    pressed: new Set(), // edge-triggered keys, consumed by the loop
  };
}

const KEY_MAP = {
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

export function bindInput(input, canvas, callbacks) {
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const mapped = KEY_MAP[event.code];
    if (mapped) {
      input[mapped] = true;
      event.preventDefault();
    }
    input.pressed.add(event.code);
    if (event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEY_MAP[event.code];
    if (mapped) input[mapped] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.brake = false;
  });

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    callbacks.onCanvasClick(x, y);
  });
}

export function consumePress(input, code) {
  if (!input.pressed.has(code)) return false;
  input.pressed.delete(code);
  return true;
}

export function clearPresses(input) {
  input.pressed.clear();
}
