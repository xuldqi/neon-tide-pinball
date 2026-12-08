// Keyboard + mouse input. The held state (flippers, plunger) is read once per
// frame as a plain snapshot; edge actions (confirm, pause, mute) are taken once
// per frame through takeActions().
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let clickSide = null;

  function onKeyDown(e) {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space') {
      actions |= ACTION_CONFIRM;
      e.preventDefault();
    } else if (e.code === 'KeyP') {
      actions |= ACTION_PAUSE;
    } else if (e.code === 'KeyM') {
      actions |= ACTION_MUTE;
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onPointerDown(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    clickSide = x < 640 ? 'left' : 'right';
    keys.add(clickSide === 'left' ? 'PointerLeft' : 'PointerRight');
    actions |= ACTION_CONFIRM;
  }

  function onPointerUp(e) {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 1280;
    keys.delete(x < 640 ? 'PointerLeft' : 'PointerRight');
    clickSide = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);

  return {
    // Plain snapshot for world.step: flippers held, plunger held.
    held() {
      return {
        left: keys.has('KeyZ') || keys.has('ArrowLeft') || keys.has('PointerLeft'),
        right: keys.has('Slash') || keys.has('ArrowRight') || keys.has('PointerRight'),
        launchHeld: keys.has('Space'),
      };
    },
    // Edge actions, taken once per frame.
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
