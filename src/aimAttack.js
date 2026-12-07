// Round 16: turns a finger swipe into a PASS in the attack camera. Pure math, no 3D library,
// so it can be tested alone (like aim.js, which it never modifies).
// Round 18 (B): the swipe's pitch direction is returned AS IS - the pass follows the finger
// (Ali: the ball used to snap to the chosen teammate instead of flying along the drag line).
// The swipe's touch points are projected onto the pitch (raycast to the ground plane); the
// caller decides whether the drag means a foot pass (a mate really sits on the drag line,
// small tolerance), a space pass (nobody on the line: play it along the drag for a runner),
// or a shot at the goal.
import { BOOST } from './aim.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let CURVE_GAIN = 1;
export function setCurveGain(g) { CURVE_GAIN = g; }   // same setting as the shot (main.js calls both)

// camera basis for the attack camera, from plain numbers: pos, look, fovDeg, zoom, W, H
export function camBasis(cam) {
  const { pos, look, fovDeg, zoom, W, H } = cam;
  const asp = W / H, t = Math.tan(fovDeg * Math.PI / 360) / zoom;
  const c = pos, f = [look[0] - c[0], look[1] - c[1], look[2] - c[2]];
  const n = Math.hypot(f[0], f[1], f[2]); f[0] /= n; f[1] /= n; f[2] /= n;
  const rn = Math.hypot(f[2], f[0]) || 1e-6;
  const r = [-f[2] / rn, 0, f[0] / rn];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  return { c, f, r, u, t, asp, W, H };
}
// pixel -> pitch point (ground plane y=0). Returns {x, z} or null when the ray leaves upward.
export function screenToPitch(b, x, y) {
  const nx = (x / b.W) * 2 - 1, ny = 1 - (y / b.H) * 2;
  const d = [
    b.f[0] + b.r[0] * nx * b.t * b.asp + b.u[0] * ny * b.t,
    b.f[1] + b.r[1] * nx * b.t * b.asp + b.u[1] * ny * b.t,
    b.f[2] + b.r[2] * nx * b.t * b.asp + b.u[2] * ny * b.t,
  ];
  if (d[1] > -1e-4) return null;   // looking at the sky
  const k = -b.c[1] / d[1];
  return { x: b.c[0] + d[0] * k, z: b.c[2] + d[2] * k };
}

// p = [{x, y, t}] screen pixels (y grows downward). carrier = {x,z}. mates = [{x,z}].
// Any drag direction counts (a drag back is a back pass).
// Returns { ok, mate, mateDeg, dirX, dirZ, pitchLen, speed, loft, spinY, curve, power } or { ok:false, reason }.
//   dirX/dirZ = the drag's direction on the pitch (unchanged - this is where the ball flies)
//   mate/mateDeg = the mate with the smallest angle to the drag, and that angle in degrees
export function computePass(p, W, H, basis, carrier, mates) {
  const S = Math.min(W, H);
  const n = p.length;
  if (n < 2) return { ok: false, reason: 'short' };
  const a = p[0], b = p[n - 1];
  const at = (f) => p[clamp(Math.round(f * (n - 1)), 0, n - 1)];
  const ang = (q, r) => Math.atan2(r.x - q.x, q.y - r.y);   // same as aim.js: 0 = up, positive = right
  const dx = (b.x - a.x) / S, dy = (a.y - b.y) / S;
  const chordLen = Math.hypot(dx, dy);
  if (chordLen < 0.07) return { ok: false, reason: 'short' };   // any direction counts - a drag back is a back pass
  // curve: the same system as the shot (early vs late direction, small dead zone, same gain)
  const early = n >= 5 ? ang(a, at(0.45)) : ang(a, b);
  const late = n >= 5 ? ang(at(0.55), b) : ang(a, b);
  const curveRaw = late - early;
  const dead = 0.07;
  const c = Math.abs(curveRaw) < dead ? 0 : curveRaw - Math.sign(curveRaw) * dead;
  const curve = clamp(c / 0.8 * 1.8 * CURVE_GAIN * BOOST.curve, -1, 1);
  // the swipe on the pitch (raycast both ends, direction from the pitch, not the screen)
  const A = screenToPitch(basis, a.x, a.y);
  let B = screenToPitch(basis, b.x, b.y);
  if (A && !B) {
    // the finger ended above the horizon (a long drag toward the far goal): walk the drag back to
    // the farthest point still on the pitch - the direction stays true (Round 18 B: long drags must work)
    let lo = 0, hi = 1;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      const q = screenToPitch(basis, a.x + (b.x - a.x) * mid, a.y + (b.y - a.y) * mid);
      if (q) { lo = mid; B = q; } else hi = mid;
    }
  }
  if (!A || !B) return { ok: false, reason: 'sky' };
  let dX = B.x - A.x, dZ = B.z - A.z;
  const pitchLen = Math.hypot(dX, dZ);
  if (pitchLen < 1.2) return { ok: false, reason: 'short' };
  dX /= pitchLen; dZ /= pitchLen;
  // Round 18 (B): no forward cone and no snap here - report the mate nearest the drag line
  // (any direction, even a back pass) with his exact angle; attack.js decides pass/space/shot.
  let best = -1, bestDeg = 181;
  for (let i = 0; i < mates.length; i++) {
    const mx = mates[i].x - carrier.x, mz = mates[i].z - carrier.z;
    const ml = Math.hypot(mx, mz);
    if (ml < 0.5) continue;
    const deg = Math.acos(clamp((dX * mx + dZ * mz) / ml, -1, 1)) * 180 / Math.PI;
    if (deg < bestDeg) { bestDeg = deg; best = i; }
  }
  const power = clamp(pitchLen / 8, 0.3, 1);   // long swipe = strong pass
  const speed = 7 + power * 8;
  const loft = 0.04 + power * 0.08;   // mostly a ground pass, a small hop on a long one
  const spinY = -curve * 70;
  return { ok: true, mate: best, mateDeg: bestDeg, dirX: dX, dirZ: dZ, pitchLen, speed, loft, spinY, curve, power };
}
