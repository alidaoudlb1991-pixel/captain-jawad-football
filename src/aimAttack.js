// Round 16: turns a finger swipe into a PASS in the attack camera. Pure math, no 3D library,
// so it can be tested alone (like aim.js, which it never modifies).
// The swipe's touch points are projected onto the pitch (raycast to the ground plane),
// the direction must sit inside a 100-degree forward cone, and the ball goes to the mate
// nearest the swipe direction (aim assist - a child does not need precision).
import { BOOST } from './aim.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const CONE_HALF = 50 * Math.PI / 180;   // 100-degree cone, forward only - no back passes
const COS_CONE = Math.cos(CONE_HALF);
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
// Returns { ok, mate, dirX, dirZ, speed, loft, spinY, curve, power } or { ok:false, reason }.
export function computePass(p, W, H, basis, carrier, mates) {
  const S = Math.min(W, H);
  const n = p.length;
  if (n < 2) return { ok: false, reason: 'short' };
  const a = p[0], b = p[n - 1];
  const at = (f) => p[clamp(Math.round(f * (n - 1)), 0, n - 1)];
  const ang = (q, r) => Math.atan2(r.x - q.x, q.y - r.y);   // same as aim.js: 0 = up, positive = right
  const dx = (b.x - a.x) / S, dy = (a.y - b.y) / S;
  const chordLen = Math.hypot(dx, dy);
  if (chordLen < 0.07 || dy < 0.02) return { ok: false, reason: 'short' };
  // curve: the same system as the shot (early vs late direction, small dead zone, same gain)
  const early = n >= 5 ? ang(a, at(0.45)) : ang(a, b);
  const late = n >= 5 ? ang(at(0.55), b) : ang(a, b);
  const curveRaw = late - early;
  const dead = 0.07;
  const c = Math.abs(curveRaw) < dead ? 0 : curveRaw - Math.sign(curveRaw) * dead;
  const curve = clamp(c / 0.8 * 1.8 * CURVE_GAIN * BOOST.curve, -1, 1);
  // the swipe on the pitch (raycast both ends, direction from the pitch, not the screen)
  const A = screenToPitch(basis, a.x, a.y), B = screenToPitch(basis, b.x, b.y);
  if (!A || !B) return { ok: false, reason: 'sky' };
  let dX = B.x - A.x, dZ = B.z - A.z;
  const pitchLen = Math.hypot(dX, dZ);
  if (pitchLen < 1.2) return { ok: false, reason: 'short' };
  dX /= pitchLen; dZ /= pitchLen;
  // forward cone: toward the goal is -z
  const fwd = -dZ;   // dot with (0,-1)
  if (fwd < COS_CONE) return { ok: false, reason: 'cone' };
  // aim assist: the mate nearest the swipe direction, inside the cone
  let best = -1, bestScore = COS_CONE;
  for (let i = 0; i < mates.length; i++) {
    const mx = mates[i].x - carrier.x, mz = mates[i].z - carrier.z;
    const ml = Math.hypot(mx, mz);
    if (ml < 0.5) continue;
    const score = (dX * mx + dZ * mz) / ml;
    if (score > bestScore) { bestScore = score; best = i; }
  }
  if (best < 0) return { ok: false, reason: 'cone' };
  const power = clamp(pitchLen / 8, 0.3, 1);   // long swipe = strong pass
  const speed = 7 + power * 8;
  const loft = 0.04 + power * 0.08;   // mostly a ground pass, a small hop on a long one
  const spinY = -curve * 70;
  return { ok: true, mate: best, dirX: dX, dirZ: dZ, speed, loft, spinY, curve, power };
}
