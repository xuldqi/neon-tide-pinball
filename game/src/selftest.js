// In-page self-test: 12 checks that play the real rules (serve, launch, arch,
// bumpers, flippers, slings, lanes, targets, ramp, drain, game over, and a
// full autopilot game with ball-bounds checks). Returns
// {passed, failed, total, checks: [{name, pass, detail}]}.
import { BALLS_PER_GAME, PLUNGER, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetGame, stepWorld } from './world.js';
import { autopilotInput } from './shots.js';

function freshWorld() {
  return createWorld(createRandom(1));
}

function placeBall(world, x, y, vx, vy) {
  const s = world.state;
  s.phase = 'play';
  s.ball.x = x;
  s.ball.y = y;
  s.ball.vx = vx;
  s.ball.vy = vy;
  s.prevX = x;
  s.prevY = y;
}

function step(world, seconds, input = { left: false, right: false, launchHeld: false }) {
  const n = Math.round(seconds / STEP);
  let events = 0;
  for (let i = 0; i < n; i++) events |= stepWorld(world, STEP, input);
  return events;
}

function check(name, fn) {
  try {
    const detail = fn();
    return { name, pass: true, detail: detail ?? 'ok' };
  } catch (err) {
    return { name, pass: false, detail: String(err.message || err) };
  }
}

function expect(cond, message) {
  if (!cond) throw new Error(message);
}

export function runSelfTest() {
  const checks = [];

  checks.push(check('serve-ball-in-lane', () => {
    const w = freshWorld();
    const s = w.state;
    expect(s.phase === 'serve', `phase is ${s.phase}, expected serve`);
    expect(Math.abs(s.ball.x - PLUNGER.restX) < 2 && Math.abs(s.ball.y - PLUNGER.restY) < 2,
      `ball at (${s.ball.x}, ${s.ball.y}), expected (${PLUNGER.restX}, ${PLUNGER.restY})`);
    return `ball rests at (${s.ball.x}, ${s.ball.y}) in the plunger lane`;
  }));

  checks.push(check('launch', () => {
    const w = freshWorld();
    step(w, 1.3, { left: false, right: false, launchHeld: true });
    expect(w.state.plungerCharge >= 0.99, `charge is ${w.state.plungerCharge.toFixed(2)}, expected ~1`);
    step(w, 0.1, { left: false, right: false, launchHeld: false });
    const s = w.state;
    expect(s.phase === 'play', `phase is ${s.phase}, expected play`);
    expect(s.ball.vy < -500, `launch velocity ${s.ball.vy.toFixed(0)} px/s, expected < -500`);
    return `launched at ${s.ball.vy.toFixed(0)} px/s`;
  }));

  checks.push(check('ball-rounds-the-arch', () => {
    const w = freshWorld();
    step(w, 1.3, { left: false, right: false, launchHeld: true });
    step(w, 0.1, { left: false, right: false, launchHeld: false });
    let rounded = false;
    let minY = 720;
    for (let i = 0; i < Math.round(3 / STEP); i++) {
      stepWorld(w, STEP, { left: false, right: false, launchHeld: false });
      minY = Math.min(minY, w.state.ball.y);
      if (w.state.ball.y < 120 && w.state.ball.x < 400) rounded = true;
      if (w.state.phase !== 'play') break;
    }
    expect(rounded, `ball never crossed the top moving left (min y ${minY.toFixed(0)})`);
    return `ball reached y ${minY.toFixed(0)} and rounded the arch`;
  }));

  checks.push(check('bumper-scores', () => {
    const w = freshWorld();
    placeBall(w, 250, 310, 0, -300);
    const before = w.state.score;
    step(w, 1);
    expect(w.state.score >= before + 100, `score ${w.state.score}, expected at least ${before + 100}`);
    expect(w.state.counters.bumpers >= 1, 'bumper counter did not move');
    return `bumper A hit, score ${before} -> ${w.state.score}`;
  }));

  checks.push(check('flipper-throws-ball', () => {
    const w = freshWorld();
    // Rest the ball on the left flipper (in contact with it) and flip at
    // once: the flipper's surface velocity at the contact point throws it.
    placeBall(w, 330, 643, 0, 0);
    let minVy = 0;
    for (let i = 0; i < Math.round(1 / STEP); i++) {
      stepWorld(w, STEP, { left: true, right: false, launchHeld: false });
      minVy = Math.min(minVy, w.state.ball.vy);
      if (w.state.ball.y < 480 && w.state.ball.vy < 0) break;
    }
    expect(minVy < -600, `fastest upward velocity ${minVy.toFixed(0)} px/s, expected < -600`);
    return `flipper threw the ball at ${minVy.toFixed(0)} px/s`;
  }));

  checks.push(check('slingshot-kicks', () => {
    const w = freshWorld();
    placeBall(w, 250, 540, 0, 200);
    const before = w.state.score;
    let kicked = false;
    for (let i = 0; i < Math.round(1 / STEP); i++) {
      stepWorld(w, STEP, { left: false, right: false, launchHeld: false });
      if (w.state.ball.vy < -100) kicked = true;
      if (w.state.score > before) break;
    }
    expect(w.state.score >= before + 50, `score ${w.state.score}, expected at least ${before + 50}`);
    expect(kicked, 'ball was not kicked upward by the sling');
    return `sling kicked, score ${before} -> ${w.state.score}`;
  }));

  checks.push(check('rollover-lights-letter', () => {
    const w = freshWorld();
    placeBall(w, 250, 90, 0, 160);
    const before = w.state.score;
    step(w, 0.6);
    expect(w.state.tideLetters[0], 'T lane did not light');
    expect(w.state.score >= before + 100, `score ${w.state.score}, expected at least ${before + 100}`);
    return 'T lane lit, +100';
  }));

  checks.push(check('drop-target-drops', () => {
    const w = freshWorld();
    placeBall(w, 575, 385, 260, 0);
    const before = w.state.score;
    step(w, 0.5);
    expect(!w.state.dropTargets[1], 'middle drop target is still up');
    expect(w.state.score >= before + 150, `score ${w.state.score}, expected at least ${before + 150}`);
    return 'middle drop target down, +150';
  }));

  checks.push(check('ramp-gate-scores', () => {
    const w = freshWorld();
    // Enter the ramp mouth from below, in the mouth between the outer arc's
    // lower end and the inner arc's lower end, fast enough to still be moving
    // up faster than 100 px/s at the gate (y=500).
    placeBall(w, 190, 520, 0, -400);
    const before = w.state.score;
    step(w, 0.5);
    expect(w.state.counters.ramps >= 1, 'ramp counter did not move');
    expect(w.state.score >= before + 250, `score ${w.state.score}, expected at least ${before + 250}`);
    return 'ramp gate crossed, +250';
  }));

  checks.push(check('drain-serves-next-ball', () => {
    const w = freshWorld();
    step(w, 1.3, { left: false, right: false, launchHeld: true });
    step(w, 0.1, { left: false, right: false, launchHeld: false });
    const ballsBefore = w.state.ballsLeft;
    placeBall(w, 385, 680, 0, 200);
    step(w, 0.5);
    expect(w.state.ballsLeft === ballsBefore - 1, `balls ${w.state.ballsLeft}, expected ${ballsBefore - 1}`);
    expect(w.state.phase === 'serve', `phase is ${w.state.phase}, expected serve`);
    expect(Math.abs(w.state.ball.x - PLUNGER.restX) < 2, 'next ball was not served into the lane');
    return `drained, ${w.state.ballsLeft} balls left, next ball served`;
  }));

  checks.push(check('last-drain-ends-game', () => {
    const w = freshWorld();
    for (let ball = 0; ball < BALLS_PER_GAME; ball++) {
      placeBall(w, 385, 680, 0, 200);
      step(w, 0.5);
    }
    expect(w.state.phase === 'over', `phase is ${w.state.phase}, expected over`);
    expect(w.state.ballsLeft === 0, `balls left ${w.state.ballsLeft}, expected 0`);
    return 'third drain ended the game';
  }));

  checks.push(check('full-autopilot-game', () => {
    const w = freshWorld();
    let minX = 9999;
    let maxX = -9999;
    let maxY = -9999;
    let steps = 0;
    const cap = Math.round(400 / STEP);
    for (; steps < cap; steps++) {
      stepWorld(w, STEP, autopilotInput(w));
      const b = w.state.ball;
      minX = Math.min(minX, b.x);
      maxX = Math.max(maxX, b.x);
      maxY = Math.max(maxY, b.y);
      if (w.state.phase === 'over') break;
    }
    expect(w.state.phase === 'over', `game did not end within 400 s (phase ${w.state.phase})`);
    expect(minX >= 20 && maxX <= 740, `ball x range ${minX.toFixed(0)}..${maxX.toFixed(0)} left the table`);
    expect(maxY <= 730, `ball y reached ${maxY.toFixed(0)}, past the safety net`);
    expect(w.state.score > 0, 'autopilot scored 0');
    return `game over in ${(steps * STEP).toFixed(0)} s, score ${w.state.score}, ` +
      `ball x ${minX.toFixed(0)}..${maxX.toFixed(0)}, max y ${maxY.toFixed(0)}`;
  }));

  const passed = checks.filter((c) => c.pass).length;
  return { passed, failed: checks.length - passed, total: checks.length, checks };
}
