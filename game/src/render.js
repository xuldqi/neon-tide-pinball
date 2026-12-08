// Canvas renderer: the neon table on the left, the score panel on the right,
// and the title / pause / game-over screens over the table.
import {
  BUMPERS, DROP_TARGETS, FIELD, FLIPPER, FONT, INLANES, OUTLANE_DIVIDERS,
  PALETTE, PLUNGER, POSTS, RAMP_INNER, RAMP_OUTER, ROLLOVERS, SLINGS, WALLS,
} from './config.js';
import { flipperAngle } from './table.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function fmt(n) {
  return Math.floor(n).toLocaleString('en-US');
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function neonLine(ctx, points, color, width, glow = 10) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
  ctx.restore();
}

function circle(ctx, x, y, r, fill, stroke = null, glow = 0) {
  ctx.save();
  if (glow > 0) {
    ctx.shadowColor = fill;
    ctx.shadowBlur = glow;
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.shadowBlur = 0;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  function drawSling(sl, lit) {
    const isLeft = sl.a.x < 385;
    const tip = isLeft ? { x: sl.a.x, y: sl.a.y + 42 } : { x: sl.b.x, y: sl.b.y + 42 };
    ctx.save();
    ctx.fillStyle = lit ? PALETTE.gold : '#3b1d4d';
    ctx.strokeStyle = PALETTE.pink;
    ctx.lineWidth = 2;
    ctx.shadowColor = PALETTE.pink;
    ctx.shadowBlur = lit ? 16 : 6;
    ctx.beginPath();
    ctx.moveTo(sl.a.x, sl.a.y);
    ctx.lineTo(sl.b.x, sl.b.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawFlipper(world, side) {
    const f = flipperAngle(side, world.table);
    ctx.save();
    ctx.strokeStyle = PALETTE.flipper;
    ctx.lineWidth = FLIPPER.radius * 2;
    ctx.lineCap = 'round';
    ctx.shadowColor = PALETTE.flipper;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(f.pivot.x, f.pivot.y);
    ctx.lineTo(f.tip.x, f.tip.y);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fdf4ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(f.pivot.x, f.pivot.y);
    ctx.lineTo(f.tip.x, f.tip.y);
    ctx.stroke();
    circle(ctx, f.pivot.x, f.pivot.y, 7, '#f5d0fe', PALETTE.flipper);
    ctx.restore();
  }

  function drawTable(world) {
    const s = world.state;
    const table = world.table;

    // Table bed.
    ctx.save();
    rr(ctx, FIELD.tableLeft, 20, FIELD.tableRight - FIELD.tableLeft, 680, 24);
    ctx.fillStyle = PALETTE.table;
    ctx.fill();
    ctx.strokeStyle = PALETTE.tableEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Walls, ramp channel, outlane dividers.
    for (const line of WALLS) neonLine(ctx, line, PALETTE.wall, 3);
    for (const line of [RAMP_OUTER, RAMP_INNER]) neonLine(ctx, line, PALETTE.wallDim, 3, 6);
    for (const line of OUTLANE_DIVIDERS) neonLine(ctx, line, PALETTE.wall, 3);

    // Posts.
    for (const p of POSTS) circle(ctx, p.x, p.y, p.r, '#67e8f9', null, 6);

    // Rollover lanes (TIDE row) and inlanes.
    for (let i = 0; i < ROLLOVERS.length; i++) {
      const lane = ROLLOVERS[i];
      const lit = s.tideLetters[i];
      circle(ctx, lane.x, lane.y, lane.r, lit ? PALETTE.gold : '#12233d', lit ? PALETTE.gold : '#2c4a6e', lit ? 14 : 0);
      ctx.fillStyle = lit ? '#1e293b' : PALETTE.muted;
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lane.letter, lane.x, lane.y + 0.5);
    }
    for (const lane of INLANES) {
      circle(ctx, lane.x, lane.y, lane.r, '#12233d', '#2c4a6e');
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `bold 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+75', lane.x, lane.y);
    }

    // Drop targets on the right wall.
    for (let i = 0; i < DROP_TARGETS.length; i++) {
      const t = DROP_TARGETS[i];
      if (s.dropTargets[i]) {
        circle(ctx, t.x, t.y, t.r, PALETTE.pink, '#fbcfe8', 10);
      } else {
        circle(ctx, t.x, t.y, t.r, '#1a1030', '#4c1d95');
      }
    }

    // Pop bumpers.
    for (let i = 0; i < BUMPERS.length; i++) {
      const b = BUMPERS[i];
      const lit = table.bumperFlash[i] > 0;
      circle(ctx, b.x, b.y, b.r, lit ? PALETTE.bumperLit : '#3b0f2e', PALETTE.bumper, lit ? 24 : 10);
      circle(ctx, b.x, b.y, b.r - 10, lit ? '#fef08a' : '#571a3e');
      ctx.fillStyle = lit ? '#422006' : '#fbcfe8';
      ctx.font = `bold 18px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.id, b.x, b.y);
    }

    // Slingshots.
    for (let i = 0; i < SLINGS.length; i++) drawSling(SLINGS[i], table.slingCooldown[i] > 0);

    // Plunger lane: spring bar shows the charge.
    ctx.save();
    ctx.fillStyle = '#0f1e3d';
    ctx.fillRect(PLUNGER.laneLeft + 2, 600, PLUNGER.laneRight - PLUNGER.laneLeft - 4, 88);
    const chargeH = 8 + s.plungerCharge * 76;
    ctx.fillStyle = s.plungerCharge >= 1 ? PALETTE.gold : PALETTE.accent;
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 10;
    ctx.fillRect(PLUNGER.laneLeft + 5, 688 - chargeH, PLUNGER.laneRight - PLUNGER.laneLeft - 10, chargeH);
    ctx.restore();

    // Flippers and ball.
    drawFlipper(world, 'left');
    drawFlipper(world, 'right');
    if (s.phase !== 'over') {
      circle(ctx, s.ball.x, s.ball.y, s.ball.r, PALETTE.ball, PALETTE.ballGlow, 16);
    }

    // Flash messages over the table.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of s.flashes) {
      const alpha = Math.max(0, Math.min(1, f.t / 0.7));
      ctx.globalAlpha = alpha;
      ctx.font = `bold 34px ${FONT}`;
      ctx.shadowColor = PALETTE.gold;
      ctx.shadowBlur = 18;
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(f.text, 385, 380);
    }
    ctx.restore();
  }

  function drawPanel(world, best) {
    const s = world.state;
    const x0 = FIELD.panelLeft;
    const w = FIELD.panelRight - FIELD.panelLeft;

    ctx.save();
    rr(ctx, x0, 20, w, 680, 16);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    let y = 66;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = PALETTE.accent;
    ctx.shadowColor = PALETTE.accent;
    ctx.shadowBlur = 14;
    ctx.fillText('NEON TIDE', x0 + 24, y);
    ctx.shadowBlur = 0;
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('PINBALL', x0 + 24, y + 20);

    y = 132;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SCORE', x0 + 24, y);
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(fmt(s.score), x0 + 24, y + 36);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST  ${fmt(Math.max(best, s.score))}`, x0 + 24, y + 58);

    y = 246;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('MULTIPLIER', x0 + 24, y);
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = s.multiplier > 1 ? PALETTE.gold : PALETTE.text;
    ctx.fillText(`x${s.multiplier}`, x0 + 24, y + 30);
    if (s.multiplier > 1) {
      const frac = Math.max(0, s.multiplierTime / 20);
      ctx.fillStyle = '#12233d';
      ctx.fillRect(x0 + 120, y + 12, 180, 10);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(x0 + 120, y + 12, 180 * frac, 10);
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(`${Math.ceil(s.multiplierTime)}s`, x0 + 308, y + 22);
    }

    y = 316;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('BALLS', x0 + 24, y);
    for (let i = 0; i < 3; i++) {
      circle(ctx, x0 + 40 + i * 30, y + 22, 9, i < s.ballsLeft ? PALETTE.ball : '#1e293b', PALETTE.ballGlow, i < s.ballsLeft ? 8 : 0);
    }
    if (s.extraBallAwarded) {
      ctx.font = `12px ${FONT}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText('extra ball earned', x0 + 140, y + 26);
    }

    y = 386;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('LIGHT TIDE', x0 + 24, y);
    for (let i = 0; i < 4; i++) {
      const cx = x0 + 150 + i * 44;
      const lit = s.tideLetters[i];
      circle(ctx, cx, y + 20, 15, lit ? PALETTE.gold : '#12233d', lit ? PALETTE.gold : '#2c4a6e', lit ? 12 : 0);
      ctx.fillStyle = lit ? '#1e293b' : PALETTE.muted;
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TIDE'[i], cx, y + 20.5);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    y = 452;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('DROP TARGETS', x0 + 24, y);
    for (let i = 0; i < 3; i++) {
      circle(ctx, x0 + 150 + i * 44, y + 20, 11, s.dropTargets[i] ? PALETTE.pink : '#1a1030', s.dropTargets[i] ? PALETTE.pink : '#4c1d95', s.dropTargets[i] ? 8 : 0);
    }
    ctx.font = `12px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('all 3 down: BANK +1000', x0 + 292, y + 24);

    y = 516;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('COUNTERS', x0 + 24, y);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Bumpers ${s.counters.bumpers}    Ramps ${s.counters.ramps}    Orbits ${s.counters.orbits}`, x0 + 24, y + 24);

    y = 568;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('HOW TO SCORE', x0 + 24, y);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const rules = [
      'Bumper 100 · Sling 50 · Lane 100 · Inlane 75',
      'Drop target 150 · Bank all 3 for +1000',
      'Ramp 250 · Orbit 200 · Light TIDE for x5',
      'Reach 25,000 for an extra ball',
    ];
    rules.forEach((line, i) => ctx.fillText(line, x0 + 24, y + 20 + i * 18));

    y = 656;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('CONTROLS', x0 + 24, y);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Z / ← left flipper · / / → right flipper', x0 + 24, y + 20);
    ctx.fillText('Hold Space to launch · P pause · M mute', x0 + 24, y + 38);
    ctx.restore();
  }

  function overlay(title, lines, accent) {
    ctx.save();
    ctx.fillStyle = 'rgba(3, 7, 18, 0.72)';
    ctx.fillRect(FIELD.tableLeft, 20, FIELD.tableRight - FIELD.tableLeft, 680);
    const cx = (FIELD.tableLeft + FIELD.tableRight) / 2;
    ctx.textAlign = 'center';
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 24;
    ctx.fillText(title, cx, 300);
    ctx.shadowBlur = 0;
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    lines.forEach((line, i) => ctx.fillText(line, cx, 350 + i * 30));
    ctx.restore();
  }

  function draw(world, screen, best) {
    const s = world.state;
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    const bg = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    bg.addColorStop(0, '#070d1f');
    bg.addColorStop(1, PALETTE.bg);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    drawTable(world);
    drawPanel(world, best);

    if (screen === SCREEN_TITLE) {
      overlay('NEON TIDE', ['A pinball game that glows.', 'Hold SPACE to charge the plunger, release to launch.', 'Press SPACE or click to start.'], PALETTE.accent);
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P or SPACE to resume.'], PALETTE.gold);
    } else if (screen === SCREEN_OVER) {
      overlay('GAME OVER', [
        `Final score  ${fmt(s.score)}`,
        `Best  ${fmt(Math.max(best, s.score))}`,
        `Bumpers ${s.counters.bumpers} · Ramps ${s.counters.ramps} · Orbits ${s.counters.orbits}`,
        'Press SPACE or click to play again.',
      ], PALETTE.pink);
    }
  }

  return { draw };
}
