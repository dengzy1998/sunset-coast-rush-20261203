// SUNSET COAST RUSH — keyboard input.
// Arrow keys and WASD drive; Enter confirms; P pauses; M mutes; R restarts.
// The game reads the adapter shape { accelerate(), brake(), steer() } so the
// live keyboard and the autopilot are interchangeable.

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Enter: 'enter',
  NumpadEnter: 'enter',
  KeyP: 'pause',
  KeyM: 'mute',
  KeyR: 'restart',
  KeyC: 'change',
  Escape: 'pause',
  Space: 'enter',
};

export function createInput() {
  const held = new Set();
  const pressedQueue = [];
  const onKeyDown = (event) => {
    const name = KEYMAP[event.code];
    if (!name) return;
    event.preventDefault();
    if (!held.has(name)) pressedQueue.push(name);
    held.add(name);
  };
  const onKeyUp = (event) => {
    const name = KEYMAP[event.code];
    if (name) held.delete(name);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  return {
    /** True while the key is held. */
    isHeld(name) {
      return held.has(name);
    },
    /** True once per physical press; consumed on read. */
    wasPressed(name) {
      const index = pressedQueue.indexOf(name);
      if (index === -1) return false;
      pressedQueue.splice(index, 1);
      return true;
    },
    /** Drain stale presses (e.g. on a screen change). */
    clearPressed() {
      pressedQueue.length = 0;
    },
    /** -1 left, +1 right, 0 none. */
    steer() {
      return (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    },
    /** Driving adapter: accelerate / brake / steer as functions. */
    adapter() {
      return {
        accelerate: () => held.has('up'),
        brake: () => held.has('down'),
        steer: () => (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0),
      };
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    },
  };
}
