// Keyboard + mouse controls. Buttons are canvas regions registered by screens.
export function makeInput(canvas, onAction) {
  const keys = new Set();
  const state = {
    keys, mouseX: 0, mouseY: 0, mouseDown: false, dragSteer: false,
    buttons: [], // {id,x,y,w,h,label} in canvas pixels, rebuilt each frame
  };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!keys.has(k)) onAction('key', k);
    keys.add(k);
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    state.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    state.mouseDown = true;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * (canvas.width / r.width);
    const y = (e.clientY - r.top) * (canvas.height / r.height);
    const hit = [...state.buttons].reverse().find(
      (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (hit) onAction('button', hit.id);
    else state.dragSteer = true;
  });
  window.addEventListener('mouseup', () => { state.mouseDown = false; state.dragSteer = false; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    onAction('wheel', e.deltaY < 0 ? 1 : -1);
  }, { passive: false });
  return state;
}

// Fold held keys (and optional mouse-drag steering) into flight axes.
export function flightAxes(input, canvas) {
  const k = input.keys;
  let pitch = 0, roll = 0, throttle = 0;
  if (k.has('w') || k.has('arrowup')) pitch += 1;
  if (k.has('s') || k.has('arrowdown')) pitch -= 1;
  if (k.has('a') || k.has('arrowleft')) roll -= 1;
  if (k.has('d') || k.has('arrowright')) roll += 1;
  if (k.has('shift') || k.has('e') || k.has('+') || k.has('=')) throttle += 1;
  if (k.has('control') || k.has('q') || k.has('-')) throttle -= 1;
  if (input.dragSteer && input.mouseDown) {
    roll += Math.max(-1, Math.min(1, (input.mouseX - canvas.width / 2) / (canvas.width * 0.28)));
    pitch += Math.max(-1, Math.min(1, (canvas.height / 2 - input.mouseY) / (canvas.height * 0.28)));
  }
  return { pitch, roll, throttle };
}
