// Table geometry: flippers, their angles, and the flash timers that double as
// hit cooldowns (a bumper scores once per flash, a sling once per cooldown).
import { BUMPERS, FLIPPER, SLINGS } from './config.js';

export function createTable() {
  return {
    flippers: {
      left: { angle: FLIPPER.restAngle, omega: 0, pressed: false },
      right: { angle: FLIPPER.restAngle, omega: 0, pressed: false },
    },
    // One flash timer per bumper (0.3 s) and per sling (0.2 s).
    bumperFlash: BUMPERS.map(() => 0),
    slingCooldown: SLINGS.map(() => 0),
    inlaneCooldown: [0, 0],
    rampCooldown: 0,
    orbitCooldown: 0,
    dropCooldown: 0,
  };
}

// Move one flipper toward its target angle at the swing speed. Both flippers
// store the same local angle; the right one mirrors via PI - angle in world
// space, so its world angular velocity is the negative of the local one.
export function swingFlipper(flipper, pressed, dt) {
  const target = pressed ? FLIPPER.activeAngle : FLIPPER.restAngle;
  const prev = flipper.angle;
  const step = FLIPPER.swingSpeed * dt;
  if (flipper.angle < target) flipper.angle = Math.min(target, flipper.angle + step);
  else if (flipper.angle > target) flipper.angle = Math.max(target, flipper.angle - step);
  flipper.omega = (flipper.angle - prev) / dt;
  flipper.pressed = pressed;
}

// World-space tip of a flipper. side is 'left' or 'right'.
export function flipperTip(side, angle) {
  const pivot = side === 'left' ? FLIPPER.leftPivot : FLIPPER.rightPivot;
  const worldAngle = side === 'left' ? angle : Math.PI - angle;
  return {
    pivot,
    tip: {
      x: pivot.x + FLIPPER.length * Math.cos(worldAngle),
      y: pivot.y + FLIPPER.length * Math.sin(worldAngle),
    },
    worldAngle,
  };
}

export function flipperAngle(side, table) {
  return flipperTip(side, table.flippers[side].angle);
}

// World angular velocity of a flipper (mirrored for the right one).
export function flipperOmega(side, table) {
  const omega = table.flippers[side].omega;
  return side === 'left' ? omega : -omega;
}

export function decayFlashes(table, dt) {
  for (let i = 0; i < table.bumperFlash.length; i++) {
    if (table.bumperFlash[i] > 0) table.bumperFlash[i] = Math.max(0, table.bumperFlash[i] - dt);
  }
  for (let i = 0; i < table.slingCooldown.length; i++) {
    if (table.slingCooldown[i] > 0) table.slingCooldown[i] = Math.max(0, table.slingCooldown[i] - dt);
  }
  for (let i = 0; i < table.inlaneCooldown.length; i++) {
    if (table.inlaneCooldown[i] > 0) table.inlaneCooldown[i] = Math.max(0, table.inlaneCooldown[i] - dt);
  }
  if (table.rampCooldown > 0) table.rampCooldown = Math.max(0, table.rampCooldown - dt);
  if (table.orbitCooldown > 0) table.orbitCooldown = Math.max(0, table.orbitCooldown - dt);
  if (table.dropCooldown > 0) table.dropCooldown = Math.max(0, table.dropCooldown - dt);
}
