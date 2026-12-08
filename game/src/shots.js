// Screenshot staging and the autopilot that plays the game for the camera.
// The autopilot reads the same {left, right, launchHeld} snapshot the player
// uses, so the staged shots show the real rules at work.
import { STEP } from './config.js';
import { resetGame, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Launch when served (hold until fully charged, then release); flip when the
// ball is low and falling, on the side the ball is on.
export function autopilotInput(world) {
  const s = world.state;
  if (s.phase === 'serve') {
    return { left: false, right: false, launchHeld: s.plungerCharge < 1 };
  }
  if (s.phase !== 'play') return { left: false, right: false, launchHeld: false };
  // Launch when served (hold until fully charged, then release); flip when
  // the ball is low and falling, on the side the ball is on. A ball falling
  // over the drain (x 330..440) is not flipped: no flipper clearly owns it,
  // so it falls through and drains, which is what lets a game end. A ball
  // that has come to rest on the flippers IS flipped, on the nearer side,
  // to dislodge it.
  const speed = Math.hypot(s.ball.vx, s.ball.vy);
  const fallingFast = s.ball.y > 480 && s.ball.vy > 50;
  const restingOnFlipper = s.ball.y > 640 && speed < 50;
  const flip = fallingFast || restingOnFlipper;
  const side = s.ball.x < 330 ? 'left' : s.ball.x > 440 ? 'right' : null;
  const flipSide = restingOnFlipper
    ? (s.ball.x < 385 ? 'left' : 'right')
    : side;
  return {
    left: flip && flipSide === 'left',
    right: flip && flipSide === 'right',
    launchHeld: false,
  };
}

function runAutopilot(world, seconds, stop) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    stepWorld(world, STEP, autopilotInput(world));
    if (stop && stop(world)) return true;
    if (world.state.phase === 'over') return true;
  }
  return false;
}

// Stage one named shot. Returns {screen} for the renderer.
export function stageShot(name, world) {
  if (name === 'start') {
    resetGame(world);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    resetGame(world);
    runAutopilot(world, 300, (w) => w.state.score > 300 && w.state.ball.y < 320);
    runAutopilot(world, 0.4);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'score') {
    resetGame(world);
    runAutopilot(world, 300, (w) => w.state.counters.ramps > 0 || w.state.score > 1200);
    // Only keep playing when the score is still low; a high score already
    // shows mid-play, and more play risks a drain into the plunger lane.
    if (world.state.score < 1200) runAutopilot(world, 10);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    resetGame(world);
    const over = runAutopilot(world, 400);
    if (!over) {
      // The last ball survived the window: send it down the drain.
      const s = world.state;
      s.ball.x = 385;
      s.ball.y = 680;
      s.ball.vx = 0;
      s.ball.vy = 200;
      runAutopilot(world, 5);
      if (world.state.phase !== 'over') {
        s.ballsLeft = 1;
        s.ball.x = 385;
        s.ball.y = 680;
        s.ball.vx = 0;
        s.ball.vy = 200;
        runAutopilot(world, 5);
      }
    }
    return { screen: SCREEN_OVER };
  }
  resetGame(world);
  return { screen: SCREEN_TITLE };
}
