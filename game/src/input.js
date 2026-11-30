// input.js — keyboard and mouse state, in world coordinates.
export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    // One-shot key presses, consumed by the game loop each frame.
    pressed: new Set(),
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function bindInput(input, canvas, onMouseDown, onMouseMove) {
  window.addEventListener('keydown', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
    }
    if (!e.repeat) input.pressed.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
    if (onMouseMove) onMouseMove(input.mouseX, input.mouseY);
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.mouseDown = true;
    if (onMouseDown) onMouseDown(input.mouseX, input.mouseY, e.button);
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
