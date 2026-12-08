// Boot and the one loop: input is read once per frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over.
//
// ?seed=N fixes the random seed. ?shot=start|play|score|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot. ?selftest=1 runs the self-test, writes
// its JSON into #selftest-report and sets window.__selftestDone.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, resetGame, stepWorld, EVENT_BUMPER, EVENT_DRAIN, EVENT_DROP, EVENT_EXTRA, EVENT_GAMEOVER, EVENT_LAUNCH, EVENT_LETTER, EVENT_ORBIT, EVENT_RAMP, EVENT_ROLLOVER, EVENT_SLING } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { runSelfTest } from './selftest.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const report = document.getElementById('selftest-report');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function playEvents(events) {
  if (events & EVENT_BUMPER) audio.bumper();
  if (events & EVENT_SLING) audio.sling();
  if (events & EVENT_ROLLOVER) audio.rollover();
  if (events & EVENT_DROP) audio.dropTarget();
  if (events & EVENT_RAMP) audio.ramp();
  if (events & EVENT_ORBIT) audio.orbit();
  if (events & EVENT_LAUNCH) audio.launch();
  if (events & EVENT_DRAIN) audio.drain();
  if (events & EVENT_EXTRA) audio.extraBall();
  if (events & EVENT_LETTER) audio.letter();
  if (events & EVENT_GAMEOVER) audio.gameOver();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let best = readBest();
  best = Math.max(best, world.state.score);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runSelftestMode() {
  const result = runSelfTest();
  if (report) report.textContent = JSON.stringify(result);
  window.__selftestDone = true;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each drain.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    resetGame(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Three balls.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_CONFIRM) audio.unlock();
  }

  function step(held) {
    const events = stepWorld(world, STEP, held);
    playEvents(events);
    if (events & EVENT_DRAIN) announce(`Ball drained. ${world.state.ballsLeft} balls left.`);
    if (world.state.phase === 'over' && screen === SCREEN_PLAY) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      // The input snapshot is taken once per frame and shared by every step.
      const held = input.held();
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(held);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the ball drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Neon Tide Pinball. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (selftest) runSelftestMode();
else if (shot) runShot(shot);
else runGame();
