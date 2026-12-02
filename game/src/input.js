// Input: keyboard (WASD / arrows) plus mouse. The mouse steers by holding
// the left button and dragging left/right, and the on-screen pedals work by
// click-and-hold, so the game is fully playable with keyboard or mouse alone.

export function makeInput() {
  return {
    up: false, down: false, left: false, right: false,
    enter: false, restart: false, pause: false, mute: false,
    mouseSteer: 0, // -1..1 while the mouse button is held
    mouseThrottle: false, mouseBrake: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    carPick: -1, // 0..2 when a car is picked with keys 1/2/3
    anyKey: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Enter: 'enter', Space: 'enter',
  KeyR: 'restart', KeyP: 'pause', KeyM: 'mute',
};

export function bindInput(input, canvas) {
  const down = (e) => {
    if (e.code === 'Digit1') input.carPick = 0;
    if (e.code === 'Digit2') input.carPick = 1;
    if (e.code === 'Digit3') input.carPick = 2;
    const field = KEYMAP[e.code];
    if (field) {
      input[field] = true;
      input.anyKey = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    }
  };
  const up = (e) => {
    const field = KEYMAP[e.code];
    if (field) input[field] = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);

  let dragStartX = 0;
  canvas.addEventListener('mousedown', (e) => {
    input.mouseDown = true;
    dragStartX = e.clientX;
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
  });
  window.addEventListener('mousemove', (e) => {
    input.mouseX = e.clientX;
    input.mouseY = e.clientY;
    if (input.mouseDown) {
      input.mouseSteer = Math.max(-1, Math.min(1, (e.clientX - dragStartX) / 90));
    }
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
    input.mouseSteer = 0;
    input.mouseThrottle = false;
    input.mouseBrake = false;
  });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// Merge keyboard + mouse into one driving command.
export function drivingCommand(input) {
  let steer = 0;
  if (input.left) steer -= 1;
  if (input.right) steer += 1;
  if (input.mouseDown && Math.abs(input.mouseSteer) > 0.05) steer = input.mouseSteer;
  const throttle = (input.up || input.mouseThrottle) ? 1 : 0;
  const brake = (input.down || input.mouseBrake) ? 1 : 0;
  return { steer, throttle, brake };
}
