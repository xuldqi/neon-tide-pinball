// The game world: phases, scoring, plunger, gates, drain. One step is a plain
// snapshot {left, right, launchHeld}; the autopilot uses the same shape, so the
// self-test and the screenshot staging play the real rules.
import {
  BALL, BALLS_PER_GAME, BUMPERS, DRAIN, DROP_TARGETS, EXTRA_BALL_AT,
  FLIPPER, INLANES, MULTIPLIER, ORBIT_GATE, OUTLANE_DIVIDERS, PLUNGER,
  POSTS, RAMP_GATE, RAMP_INNER, RAMP_OUTER, ROLLOVERS, SCORING, SLINGS,
  SUBSTEPS, WALLS,
} from './config.js';
import { clampSpeed, collideCircle, collideFlipper, collideSegment } from './physics.js';
import { createTable, decayFlashes, flipperAngle, flipperOmega, swingFlipper } from './table.js';

export const EVENT_BUMPER = 1;
export const EVENT_SLING = 2;
export const EVENT_ROLLOVER = 4;
export const EVENT_DROP = 8;
export const EVENT_RAMP = 16;
export const EVENT_ORBIT = 32;
export const EVENT_LAUNCH = 64;
export const EVENT_DRAIN = 128;
export const EVENT_EXTRA = 256;
export const EVENT_GAMEOVER = 512;
export const EVENT_LETTER = 1024;
export const EVENT_BANK = 2048;

export function createWorld(rng) {
  const world = { rng, table: createTable(), state: null };
  resetGame(world);
  return world;
}

function freshState() {
  return {
    phase: 'serve',
    ball: { x: PLUNGER.restX, y: PLUNGER.restY, vx: 0, vy: 0, r: BALL.radius },
    prevX: PLUNGER.restX,
    prevY: PLUNGER.restY,
    score: 0,
    ballsLeft: BALLS_PER_GAME,
    multiplier: 1,
    multiplierTime: 0,
    tideLetters: [false, false, false, false],
    dropTargets: [true, true, true],
    counters: { bumpers: 0, ramps: 0, orbits: 0 },
    plungerCharge: 0,
    charging: false,
    extraBallAwarded: false,
    // True once the ball has left the plunger lane into the table: a ball
    // that later comes to rest in the lane is out of play (a drain), while a
    // ball that never left it (a weak launch) is simply served again.
    leftLane: false,
    // How long the ball has been nearly at rest in play: a ball balanced on a
    // wall kink or a flipper pivot gets a nudge before it can sit forever.
    stuckTime: 0,
    flashes: [],
  };
}

export function resetGame(world) {
  world.state = freshState();
  world.table = createTable();
  serveBall(world);
}

export function serveBall(world) {
  const s = world.state;
  s.ball.x = PLUNGER.restX;
  s.ball.y = PLUNGER.restY;
  s.ball.vx = 0;
  s.ball.vy = 0;
  s.prevX = s.ball.x;
  s.prevY = s.ball.y;
  s.plungerCharge = 0;
  s.charging = false;
  s.leftLane = false;
  s.phase = 'serve';
}

export function addScore(world, base) {
  const s = world.state;
  s.score += base * s.multiplier;
  if (!s.extraBallAwarded && s.score >= EXTRA_BALL_AT) {
    s.extraBallAwarded = true;
    s.ballsLeft += 1;
    flashMessage(world, 'EXTRA BALL!');
    return EVENT_EXTRA;
  }
  return 0;
}

export function flashMessage(world, text) {
  world.state.flashes.push({ text, t: 1.4 });
}

function drainBall(world) {
  const s = world.state;
  s.ballsLeft -= 1;
  let events = EVENT_DRAIN;
  if (s.ballsLeft > 0) {
    serveBall(world);
  } else {
    s.phase = 'over';
    events |= EVENT_GAMEOVER;
  }
  return events;
}

function lightLetter(world, index) {
  const s = world.state;
  if (s.tideLetters[index]) return 0;
  s.tideLetters[index] = true;
  let events = EVENT_ROLLOVER | addScore(world, SCORING.rollover);
  if (s.tideLetters.every(Boolean)) {
    s.multiplier = Math.min(MULTIPLIER.max, s.multiplier + 1);
    s.multiplierTime = MULTIPLIER.duration;
    s.tideLetters = [false, false, false, false];
    events |= addScore(world, SCORING.tideBonus) | EVENT_LETTER;
    flashMessage(world, `TIDE! MULTIPLIER x${s.multiplier}`);
  }
  return events;
}

// One fixed step. input is {left, right, launchHeld}. Returns an EVENT_* bitmask.
export function stepWorld(world, dt, input) {
  const s = world.state;
  const table = world.table;
  if (s.phase === 'over') return 0;
  let events = 0;

  // Per-step timers (not per substep).
  decayFlashes(table, dt);
  if (s.multiplierTime > 0) {
    s.multiplierTime -= dt;
    if (s.multiplierTime <= 0) {
      s.multiplierTime = 0;
      s.multiplier = 1;
    }
  }
  for (let i = s.flashes.length - 1; i >= 0; i--) {
    s.flashes[i].t -= dt;
    if (s.flashes[i].t <= 0) s.flashes.splice(i, 1);
  }

  const sub = dt / SUBSTEPS;
  for (let k = 0; k < SUBSTEPS; k++) {
    swingFlipper(table.flippers.left, !!input.left, sub);
    swingFlipper(table.flippers.right, !!input.right, sub);

    if (s.phase === 'serve') {
      if (input.launchHeld) {
        s.charging = true;
        s.plungerCharge = Math.min(1, s.plungerCharge + sub / PLUNGER.chargeTime);
      } else if (s.charging && s.plungerCharge > 0) {
        const power = PLUNGER.minPower + s.plungerCharge * (PLUNGER.maxPower - PLUNGER.minPower);
        s.ball.vy = -power;
        s.ball.vx = 0;
        s.plungerCharge = 0;
        s.charging = false;
        s.phase = 'play';
        events |= EVENT_LAUNCH;
      }
      continue;
    }

    // --- play phase: integrate ---
    s.prevX = s.ball.x;
    s.prevY = s.ball.y;
    s.ball.vy += BALL.gravity * sub;
    s.ball.x += s.ball.vx * sub;
    s.ball.y += s.ball.vy * sub;
    clampSpeed(s.ball, BALL.maxSpeed);

    // Walls: outer wall, drain funnel, plunger divider, ramp channel, dividers.
    for (const line of WALLS) {
      for (let i = 0; i < line.length - 1; i++) {
        collideSegment(s.ball, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1], BALL.restitution);
      }
    }
    for (const line of [RAMP_OUTER, RAMP_INNER]) {
      for (let i = 0; i < line.length - 1; i++) {
        collideSegment(s.ball, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1], BALL.restitution);
      }
    }
    for (const line of OUTLANE_DIVIDERS) {
      collideSegment(s.ball, line[0][0], line[0][1], line[1][0], line[1][1], BALL.restitution);
    }

    // Posts.
    for (const p of POSTS) collideCircle(s.ball, p.x, p.y, p.r, BALL.restitution);

    // Pop bumpers: the flash timer is the hit cooldown, so one contact scores once.
    for (let i = 0; i < BUMPERS.length; i++) {
      const b = BUMPERS[i];
      if (collideCircle(s.ball, b.x, b.y, b.r, 1.15, 260)) {
        if (table.bumperFlash[i] <= 0) {
          table.bumperFlash[i] = 0.3;
          s.counters.bumpers += 1;
          events |= EVENT_BUMPER | addScore(world, SCORING.bumper);
        }
      }
    }

    // Slingshots: bounce, then a kick along the face's upward normal.
    for (let i = 0; i < SLINGS.length; i++) {
      const sl = SLINGS[i];
      if (collideSegment(s.ball, sl.a.x, sl.a.y, sl.b.x, sl.b.y, BALL.restitution)) {
        if (table.slingCooldown[i] <= 0) {
          table.slingCooldown[i] = 0.2;
          const dx = sl.b.x - sl.a.x;
          const dy = sl.b.y - sl.a.y;
          const len = Math.hypot(dx, dy) || 1;
          let nx = -dy / len;
          let ny = dx / len;
          if (ny > 0) { nx = -nx; ny = -ny; }
          s.ball.vx += sl.kick * nx;
          s.ball.vy += sl.kick * ny;
          events |= EVENT_SLING | addScore(world, SCORING.sling);
        }
      }
    }

    // Drop targets: solid while up; a hit drops one, all three down banks +1000.
    for (let i = 0; i < DROP_TARGETS.length; i++) {
      if (!s.dropTargets[i]) continue;
      const t = DROP_TARGETS[i];
      if (collideCircle(s.ball, t.x, t.y, t.r, BALL.restitution)) {
        if (table.dropCooldown <= 0) {
          table.dropCooldown = 0.15;
          s.dropTargets[i] = false;
          events |= EVENT_DROP | addScore(world, SCORING.dropTarget);
          if (s.dropTargets.every((up) => !up)) {
            s.dropTargets = [true, true, true];
            events |= EVENT_BANK | addScore(world, SCORING.bank);
            flashMessage(world, 'BANK +1000!');
          }
        }
      }
    }

    // Flippers: surface velocity throws the ball.
    for (const side of ['left', 'right']) {
      const f = flipperAngle(side, table);
      collideFlipper(s.ball, f.pivot, f.tip, flipperOmega(side, table), FLIPPER.radius, 0.2);
    }

    // TIDE rollover lanes.
    for (let i = 0; i < ROLLOVERS.length; i++) {
      const lane = ROLLOVERS[i];
      const dx = s.ball.x - lane.x;
      const dy = s.ball.y - lane.y;
      if (dx * dx + dy * dy < (lane.r + s.ball.r) * (lane.r + s.ball.r)) {
        events |= lightLetter(world, i);
      }
    }

    // Inlane rollovers.
    for (let i = 0; i < INLANES.length; i++) {
      const lane = INLANES[i];
      const dx = s.ball.x - lane.x;
      const dy = s.ball.y - lane.y;
      if (dx * dx + dy * dy < (lane.r + s.ball.r) * (lane.r + s.ball.r)) {
        if (table.inlaneCooldown[i] <= 0) {
          table.inlaneCooldown[i] = 0.5;
          events |= EVENT_ROLLOVER | addScore(world, SCORING.inlane);
        }
      }
    }

    // Ramp gate: crossed upward through y=500 inside the channel mouth, fast.
    if (s.prevY >= RAMP_GATE.y && s.ball.y < RAMP_GATE.y
      && s.ball.x > RAMP_GATE.xMin && s.ball.x < RAMP_GATE.xMax
      && s.ball.vy < -RAMP_GATE.minSpeed && table.rampCooldown <= 0) {
      table.rampCooldown = 1;
      s.counters.ramps += 1;
      events |= EVENT_RAMP | addScore(world, SCORING.ramp);
      flashMessage(world, 'RAMP +250!');
    }

    // Orbit gate: crossed left through x=360 near the top of the arch, fast.
    if (s.prevX > ORBIT_GATE.x && s.ball.x <= ORBIT_GATE.x
      && s.ball.y > ORBIT_GATE.yMin && s.ball.y < ORBIT_GATE.yMax
      && s.ball.vx < -ORBIT_GATE.minSpeed && table.orbitCooldown <= 0) {
      table.orbitCooldown = 1;
      s.counters.orbits += 1;
      events |= EVENT_ORBIT | addScore(world, SCORING.orbit);
      flashMessage(world, 'ORBIT +200!');
    }

    // The ball has left the lane into the table.
    if (s.ball.x < PLUNGER.laneLeft) s.leftLane = true;

    // Stuck-ball nudge: a ball nearly at rest in play for 1.5 s is balanced
    // on a kink, a pivot or between the flipper tips, not rolling, so pop it
    // up and sideways off the balance point (straight up would land it back
    // on the same spot).
    if (s.ball.x < PLUNGER.laneLeft) {
      if (Math.hypot(s.ball.vx, s.ball.vy) < 25) {
        s.stuckTime += sub;
        if (s.stuckTime > 1.5) {
          s.stuckTime = 0;
          s.ball.vx += s.ball.x < 385 ? -160 : 160;
          s.ball.vy -= 120;
        }
      } else {
        s.stuckTime = 0;
      }
    } else {
      s.stuckTime = 0;
    }

    // Plunger lane one-way gate: a ball falling back down the lane is pushed
    // left out of it at y<300. A ball that never clears the lane (a weak
    // launch) falls to the floor and is re-served by the stuck-ball rule below.
    if (s.ball.x > PLUNGER.laneLeft && s.ball.vy > 0 && s.ball.y < PLUNGER.gateY) {
      s.ball.x = PLUNGER.outX;
      s.ball.vx = PLUNGER.outVx;
    }
    // Ball save: a ball that played and rolled into the lane mouth from the
    // table is thrown back up-left into play, clear of the wall that would
    // roll it straight back in. (A weak launch, which never left the lane,
    // is not saved this way: it falls to the floor and is re-served below.)
    if (s.ball.x > PLUNGER.laneLeft && s.ball.vy > 0 && s.ball.y > 560 && s.leftLane) {
      s.ball.x = 630;
      s.ball.y = Math.max(300, s.ball.y - 40);
      s.ball.vx = -350;
      s.ball.vy = -250;
    }
    // A ball at rest in the lane: served again if it never left the lane
    // (a weak launch), lost if it played and came back (out of play).
    if (s.ball.x > PLUNGER.laneLeft && s.ball.y > 660
      && Math.hypot(s.ball.vx, s.ball.vy) < 80) {
      if (s.leftLane) {
        events |= drainBall(world);
        if (s.phase !== 'play') break;
      } else {
        serveBall(world);
      }
      continue;
    }

    // Drain: between the flippers, plus a safety net for a ball that somehow
    // leaves the table.
    if ((s.ball.y > DRAIN.y && s.ball.x > DRAIN.xMin && s.ball.x < DRAIN.xMax)
      || s.ball.y > 730 || s.ball.x < 20 || s.ball.x > 740) {
      events |= drainBall(world);
      if (s.phase !== 'play') break;
    }
  }

  return events;
}
