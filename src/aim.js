// Turns a finger swipe into a shot. Pure math, no 3D library, so it can be tested alone.
// p = [{x, y, t}] in screen pixels (y grows downward), t in milliseconds.
// Rule: the ball ends up where the finger ENDED (seen from the ball). If the swipe bends,
// the ball starts on the bend side and curves back to that same spot.
import * as CANNON from 'cannon-es';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const START_Z = -12, GOAL_Z = -30, BALL_R = 0.14;

// A small copy of the game physics (ground, gravity, drag, spin push). It tells us where a kick
// will cross the goal line, so the ball can be sent exactly where the finger pointed.
let simWorld = null, simBall = null;
function makeSim() {
  simWorld = new CANNON.World({ gravity: new CANNON.Vec3(0, -14, 0) });
  const mB = new CANNON.Material(), mG = new CANNON.Material();
  simWorld.addContactMaterial(new CANNON.ContactMaterial(mB, mG, { restitution: 0.55, friction: 0.35 }));
  const g = new CANNON.Body({ mass: 0, material: mG, shape: new CANNON.Plane() });
  g.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  simWorld.addBody(g);
  simBall = new CANNON.Body({ mass: 0.45, material: mB, shape: new CANNON.Sphere(BALL_R), linearDamping: 0.06, angularDamping: 0.05 });
  simWorld.addBody(simBall);
}
export function landingX(yaw, spd, loft, spinY) {
  if (!simWorld) makeSim();
  const b = simBall;
  b.position.set(0, BALL_R, START_Z); b.quaternion.set(0, 0, 0, 1);
  const dx = Math.sin(yaw), dz = -Math.cos(yaw);
  b.velocity.set(dx * spd * Math.cos(loft), spd * Math.sin(loft) * 1.15 + 1.5, dz * spd * Math.cos(loft));
  b.angularVelocity.set(-spd * 0.9, spinY, 0);
  const dt = 1 / 60, k = 0.03;
  for (let i = 0; i < 300; i++) {
    const w = b.angularVelocity, v = b.velocity;
    w.y *= 1 - 1.5 * dt;
    b.applyForce(new CANNON.Vec3(k * (w.y * v.z - w.z * v.y), 0, k * (w.x * v.y - w.y * v.x)));
    simWorld.step(1 / 240, dt, 8);
    if (b.position.z < GOAL_Z) return b.position.x;
  }
  return b.velocity.x * 100;   // never got there: treat as very far to the side it was heading
}

// Fix round 2: the same simulation as landingX (untouched above), but it returns the arrival POINT -
// where and how high the ball crosses the goal line. The keeper reads this to choose his dive.
export function landingPoint(yaw, spd, loft, spinY) {
  if (!simWorld) makeSim();
  const b = simBall;
  b.position.set(0, BALL_R, START_Z); b.quaternion.set(0, 0, 0, 1);
  const dx = Math.sin(yaw), dz = -Math.cos(yaw);
  b.velocity.set(dx * spd * Math.cos(loft), spd * Math.sin(loft) * 1.15 + 1.5, dz * spd * Math.cos(loft));
  b.angularVelocity.set(-spd * 0.9, spinY, 0);
  const dt = 1 / 60, k = 0.03;
  for (let i = 0; i < 300; i++) {
    const w = b.angularVelocity, v = b.velocity;
    w.y *= 1 - 1.5 * dt;
    b.applyForce(new CANNON.Vec3(k * (w.y * v.z - w.z * v.y), 0, k * (w.x * v.y - w.y * v.x)));
    simWorld.step(1 / 240, dt, 8);
    if (b.position.z < GOAL_Z) return { x: b.position.x, y: Math.max(0, b.position.y) };
  }
  return { x: b.velocity.x * 100, y: 1.2 };   // never got there: very far to its side, mid height
}


// Camera calibration: the swipe angle is measured on the screen, but the camera is lower and closer than in Step 2,
// so the same finger angle points at a wider spot on the pitch. This scales the angle back so
// "finger end = landing point" feels exactly like Step 2 on every screen shape.
const CAM_NOW = { pos: [0, 2.7, -0.5], look: [0, 1.1, -24] };
const CAM_STEP2 = { pos: [0, 2.6, -4.2], look: [0, 1.3, -24] };
let ZOOM = 1;
let CURVE_GAIN = 1;
// equipment boosts (set by shop.js): pow = extra shot power, forgive = wider "pull a near-post shot inside", curve = curve multiplier, ring = bigger corner target
export const BOOST = { pow: 0, forgive: 0, curve: 1, ring: 0 };
export function setCurveGain(g) { CURVE_GAIN = g; }   // curve sensitivity from the settings panel (1 = default)
export function setZoom(z) { ZOOM = z; }   // zoom narrows the field of view: tan(fov/2) / zoom
function xPerTan(cam, W, H) {
  const fov = (W / H < 1 ? 75 : 55) * Math.PI / 180, asp = W / H, t = Math.tan(fov / 2) / ZOOM;
  const c = cam.pos, f = [cam.look[0] - c[0], cam.look[1] - c[1], cam.look[2] - c[2]];
  const n = Math.hypot(f[0], f[1], f[2]); f[0] /= n; f[1] /= n; f[2] /= n;
  const rn = Math.hypot(f[2], f[0]), r = [-f[2] / rn, 0, f[0] / rn];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const sc = (p) => { const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; const z = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
    return [(d[0] * r[0] + d[2] * r[2]) / z / (t * asp) * W / 2, (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z / t * H / 2]; };
  const b = sc([0, 0.5, START_Z]), g = sc([4, 1.2, GOAL_Z]);
  return 4 / (Math.abs(g[0] - b[0]) / Math.max(1, g[1] - b[1]));
}

export function computeShot(p, W, H) {
  const S = Math.min(W, H);                       // one "unit" = the short side of the screen
  const n = p.length;
  if (n < 2) return { ok: false };
  const a = p[0], b = p[n - 1];
  const at = (f) => p[clamp(Math.round(f * (n - 1)), 0, n - 1)];
  const ang = (q, r) => Math.atan2(r.x - q.x, q.y - r.y);   // angle from straight up, positive = right
  const dx = (b.x - a.x) / S, dy = (a.y - b.y) / S;
  const chordLen = Math.hypot(dx, dy);
  const dur = Math.max(0.06, (b.t - a.t) / 1000);
  if (chordLen < 0.09 || dy < 0.04) return { ok: false };
  const chordRaw = ang(a, b);
  const chord = chordRaw;
  const early = n >= 5 ? ang(a, at(0.45)) : chord;
  const late = n >= 5 ? ang(at(0.55), b) : chord;
  const curveRaw = late - early;                              // positive = the swipe bends to the right
  const dead = 0.07;                                          // small wobbles of a child's finger do not count
  const c = Math.abs(curveRaw) < dead ? 0 : curveRaw - Math.sign(curveRaw) * dead;
  const curve = clamp(c / 0.8 * 1.8 * CURVE_GAIN * BOOST.curve, -1, 1);   // more responsive than before (was c / 0.8)
  const speed = chordLen / dur;
  const power = clamp(0.65 * clamp(chordLen / 0.6, 0, 1) + 0.35 * clamp(speed / 3, 0, 1) + BOOST.pow, 0.3, 1);
  // height: a long swipe lifts the ball even when slow; a fast swipe adds some more
  const lift = clamp(0.7 * clamp(chordLen / 0.55, 0, 1) + 0.3 * clamp(speed / 3, 0, 1), 0, 1);
  const loft = 0.05 + 0.125 * lift;
  const spd = (19 + power * 14) * (1 + BOOST.pow * 0.6);
  const spinY = -curve * 120;
  // where the ball should land on the goal line: finger direction, a little forgiving (45 deg swipe = just past the post)
  // a finger that ends on a spot of the pitch sends the ball there (a bit forgiving: x1.2)
  let target = clamp(1.2 * xPerTan(CAM_NOW, W, H) * Math.tan(clamp(chord, -1.3, 1.3)), -14, 14);
  // forgiving: a shot aimed at the post or just beside it is pulled inside the goal (wide shots still miss)
  if (Math.abs(target) > 3.4 && Math.abs(target) < 5.3 + BOOST.forgive) target = Math.sign(target) * 3.4;
  // find the start direction that lands the ball on the target (landing moves steadily with yaw)
  let lo = -0.9, hi = 0.9;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    const x = landingX(mid, spd, loft, spinY);
    if (x < target) lo = mid; else hi = mid;
  }
  const yaw = (lo + hi) / 2;
  return { ok: true, yaw, loft, spd, spinY, power, curve, chord, early, late, target };
}
