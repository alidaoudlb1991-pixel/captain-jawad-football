// Turns a finger swipe into a shot. Pure math, no 3D library, so it can be tested alone.
// p = [{x, y, t}] in screen pixels (y grows downward), t in milliseconds.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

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
  const early = n >= 5 ? ang(a, at(0.45)) : chord;           // where the swipe starts heading
  const late = n >= 5 ? ang(at(0.55), b) : chord;            // where the swipe ends up heading
  const curveRaw = late - early;                              // positive = the swipe bends to the right
  const dead = 0.12;                                          // small wobbles of a child's finger do not count
  const c = Math.abs(curveRaw) < dead ? 0 : curveRaw - Math.sign(curveRaw) * dead;
  const curve = clamp(c / 0.8, -1, 1);
  const startAngle = 0.6 * early + 0.4 * chord;
  const yaw = clamp(startAngle * 0.34, -0.55, 0.55);          // 45 degree swipe = about the goal post
  const speed = chordLen / dur;                               // units per second
  const power = clamp(0.5 * clamp(chordLen / 0.6, 0, 1) + 0.5 * clamp(speed / 3, 0, 1), 0.3, 1);
  const loft = 0.02 + 0.15 * power * power;                        // harder swipe = higher ball
  const spd = 17 + power * 15;
  return { ok: true, yaw, loft, spd, spinY: -curve * 36, power, curve, chord, early, late };
}

// where the finger guide should point: a gentle preview arrow in screen space
export function previewArrow(p, W, H) {
  const s = computeShot(p, W, H);
  if (!s.ok) return null;
  const S = Math.min(W, H);
  const a = p[0];
  const L = (0.25 + 0.5 * s.power) * S;
  const th = 0.6 * s.early + 0.4 * s.chord;
  const th2 = th + s.curve * 0.6;
  const mid = { x: a.x + Math.sin(th) * L * 0.5, y: a.y - Math.cos(th) * L * 0.5 };
  const end = { x: mid.x + Math.sin(th2) * L * 0.5, y: mid.y - Math.cos(th2) * L * 0.5 };
  return { a, mid, end, th2, power: s.power };
}
