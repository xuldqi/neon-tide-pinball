// Circle physics against segments, circles and flippers. Everything is plain
// numbers: no library, no allocations in the hot path beyond small objects.

// Closest point on segment AB to point P, as {x, y, d2} (d2 is squared distance).
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + t * dx;
  const y = ay + t * dy;
  const ex = px - x;
  const ey = py - y;
  return { x, y, d2: ex * ex + ey * ey };
}

// Push the ball out of a wall segment and bounce it. Returns true on contact.
export function collideSegment(ball, ax, ay, bx, by, restitution) {
  const c = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  const r = ball.r;
  if (c.d2 >= r * r) return false;
  let d = Math.sqrt(c.d2);
  let nx;
  let ny;
  if (d < 1e-6) {
    // Dead centre on the segment: push along the segment normal.
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    nx = -dy / len;
    ny = dx / len;
    d = 0;
  } else {
    nx = (ball.x - c.x) / d;
    ny = (ball.y - c.y) / d;
  }
  ball.x += nx * (r - d);
  ball.y += ny * (r - d);
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
  }
  return true;
}

// Push the ball out of a fixed circle and bounce it. Returns true on contact.
// extraSpeed is added along the outward normal after the bounce (pop bumpers).
export function collideCircle(ball, cx, cy, cr, restitution, extraSpeed = 0) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const minD = ball.r + cr;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minD * minD || d2 < 1e-9) return false;
  const d = Math.sqrt(d2);
  const nx = dx / d;
  const ny = dy / d;
  ball.x = cx + nx * minD;
  ball.y = cy + ny * minD;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + restitution) * vn * nx;
    ball.vy -= (1 + restitution) * vn * ny;
    if (extraSpeed !== 0) {
      ball.vx += extraSpeed * nx;
      ball.vy += extraSpeed * ny;
    }
  }
  return true;
}

// Flipper collision. The flipper is a capsule from its pivot to its tip; the
// contact point's surface velocity (angular velocity x radius) is what throws
// the ball, so a snapping flipper launches it instead of just blocking it.
// pivot {x,y}, tip {x,y}, omega is the flipper's world angular velocity (rad/s).
export function collideFlipper(ball, pivot, tip, omega, radius, restitution) {
  const c = closestOnSegment(ball.x, ball.y, pivot.x, pivot.y, tip.x, tip.y);
  const minD = ball.r + radius;
  if (c.d2 >= minD * minD) return false;
  const d = Math.sqrt(c.d2) || 1e-6;
  const nx = (ball.x - c.x) / d;
  const ny = (ball.y - c.y) / d;
  ball.x += nx * (minD - d);
  ball.y += ny * (minD - d);
  // Surface velocity at the contact point: v = omega x r, r = contact - pivot.
  const rx = c.x - pivot.x;
  const ry = c.y - pivot.y;
  const svx = -omega * ry;
  const svy = omega * rx;
  const rvx = ball.vx - svx;
  const rvy = ball.vy - svy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    ball.vx = svx + rvx - (1 + restitution) * vn * nx;
    ball.vy = svy + rvy - (1 + restitution) * vn * ny;
  }
  return true;
}

export function clampSpeed(ball, maxSpeed) {
  const s2 = ball.vx * ball.vx + ball.vy * ball.vy;
  if (s2 > maxSpeed * maxSpeed) {
    const s = Math.sqrt(s2);
    ball.vx = (ball.vx / s) * maxSpeed;
    ball.vy = (ball.vy / s) * maxSpeed;
  }
}
