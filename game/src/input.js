// Ring Runner: Coastal Flight — keyboard and mouse input.
//
// The pilot flies with the keyboard (arrows or WASD for pitch and roll,
// Shift/Control or R/F for throttle) and can steer gently with the mouse
// by holding the pointer off-centre. Input is sampled into one state
// object each frame; the flight model never reads the DOM itself.

export function createInput(canvas) {
  const keys = new Set();
  const state = {
    pitch: 0, // -1 nose down .. +1 nose up
    roll: 0, // -1 bank left .. +1 bank right
    throttleDelta: 0, // lever movement this frame, -1..+1
    brake: false,
    cameraPressed: false,
    pausePressed: false,
    restartPressed: false,
    anyKey: false,
    mouseX: 0, // -1..+1 from screen centre while pointer is held
    mouseY: 0,
    mouseHeld: false,
  };

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    state.anyKey = true;
    if (code === 'KeyC') state.cameraPressed = true;
    if (code === 'KeyP' || code === 'Escape') state.pausePressed = true;
    if (code === 'KeyR' && event.shiftKey) state.restartPressed = true;
    if (code === 'Enter') state.restartPressed = true;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    state.mouseHeld = true;
    state.anyKey = true;
    updateMouse(event);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (state.mouseHeld) updateMouse(event);
  });
  canvas.addEventListener('pointerup', () => {
    state.mouseHeld = false;
    state.mouseX = 0;
    state.mouseY = 0;
  });

  function updateMouse(event) {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    state.mouseY = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  }

  // Called once per frame: folds held keys and the pointer into axes.
  function sample() {
    let pitch = 0;
    let roll = 0;
    let throttleDelta = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyR')) throttleDelta += 1;
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyF')) throttleDelta -= 1;
    if (state.mouseHeld) {
      roll += state.mouseX * 0.9;
      pitch += -state.mouseY * 0.9;
    }
    state.pitch = Math.max(-1, Math.min(1, pitch));
    state.roll = Math.max(-1, Math.min(1, roll));
    state.throttleDelta = throttleDelta;
    state.brake = keys.has('KeyB') || keys.has('Space');
  }

  function consumePresses() {
    const out = {
      camera: state.cameraPressed,
      pause: state.pausePressed,
      restart: state.restartPressed,
      anyKey: state.anyKey,
    };
    state.cameraPressed = false;
    state.pausePressed = false;
    state.restartPressed = false;
    state.anyKey = false;
    return out;
  }

  return { state, sample, consumePresses };
}
