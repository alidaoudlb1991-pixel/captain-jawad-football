// Turns a finger swipe into a shot. Pure math, no 3D library, so it can be tested alone.
// p = [{x, y, t}] in screen pixels (y grows downward), t in milliseconds.
// Rule: the ball ends up where the finger ENDED (seen from the ball). If the swipe bends,
// the ball starts on the bend side and curves back to that same spot.
import * as CANNON from 'cannon-es';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const START_Z = -12, GOAL_Z = -30, BALL_R = 0.5;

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
    simWorld.step(1 / 120, dt, 4);
    if (b.position.z < GOAL_Z) return b.position.x;
  }
  return b.velocity.x * 100;   // never got there: treat as very far to the side it was heading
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
  const chord = ang(a, b);
  const early = n >= 5 ? ang(a, at(0.45)) : chord;
  const late = n >= 5 ? ang(at(0.55), b) : chord;
  const curveRaw = late - early;                              // positive = the swipe bends to the right
  const dead = 0.12;                                          // small wobbles of a child's finger do not count
  const c = Math.abs(curveRaw) < dead ? 0 : curveRaw - Math.sign(curveRaw) * dead;
  const curve = clamp(c / 0.8, -1, 1);
  const speed = chordLen / dur;
  const power = clamp(0.65 * clamp(chordLen / 0.6, 0, 1) + 0.35 * clamp(speed / 3, 0, 1), 0.3, 1);
  // height: a long swipe lifts the ball even when slow; a fast swipe adds some more
  const lift = clamp(0.7 * clamp(chordLen / 0.55, 0, 1) + 0.3 * clamp(speed / 3, 0, 1), 0, 1);
  const loft = 0.05 + 0.125 * lift;
  const spd = 19 + power * 14;
  const spinY = -curve * 45;
  // where the ball should land on the goal line: finger direction, a little forgiving (45 deg swipe = just past the post)
  let target = clamp(18 * Math.tan(clamp(chord, -1.2, 1.2) * 0.5), -14, 14);
  // forgiving: a shot aimed at the post or just beside it is pulled inside the goal (wide shots still miss)
  if (Math.abs(target) > 3.9 && Math.abs(target) < 6.5) target = Math.sign(target) * 3.9;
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
