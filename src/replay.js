// Round 55: the goal replay. Records the ball, the keeper (skinned dive pose incl. the fix-2 tilt and arm
// reach, or the cartoon rig) and the hero every rendered frame during the flight into ONE preallocated
// Float32Array (no objects are created inside the loop). About 1.5 s after a goal it plays the flight back
// at 40% speed (max 3 s) from a side camera near the goal, with a small "إعادة" badge and a big skip button.
// High quality only, level mode only, never changes scoring/stars/coins/attempts. Corner goals already have
// the slow-mo, so they are not replayed twice (merged, per the round spec).
import { applyPose } from './players.js';

const STRIDE = 23, MAXF = 320;   // ~5.3 s at 60 fps; a shot is capped at 4.2 s
// per frame: 0 time, 1-3 ball pos, 4-7 ball quat, 8-10 keeper pivot pos, 11 pivot tilt,
// 12 armsUp, 13 reach, 14 reachDir, 15-16 cartoon keeper x,y, 17 cartoon tilt,
// 18-20 hero pos, 21 hero rotY, 22 spare

const css = document.createElement('style');
css.textContent = `
#rp-badge{position:fixed;top:calc(max(10px,env(safe-area-inset-top)) + 10px);left:12px;
  z-index:60;background:linear-gradient(135deg,#ff8a3d,#ff5fa2);color:#fff;font:800 15px 'Cairo',sans-serif;
  padding:3px 12px;border-radius:999px;border:2px solid #23324a;box-shadow:0 3px 0 #23324a;display:none;pointer-events:none}
#rp-skip{position:fixed;bottom:calc(max(16px,env(safe-area-inset-bottom)) + 158px);left:50%;transform:translateX(-50%);
  z-index:60;background:#ffd23f;color:#23324a;font:800 18px 'Cairo',sans-serif;padding:8px 24px;border-radius:999px;
  border:3px solid #23324a;box-shadow:0 4px 0 #23324a;display:none;touch-action:manipulation}
#rp-skip:active{transform:translateX(-50%) translateY(3px);box-shadow:0 3px 0 #23324a}
`;
document.head.appendChild(css);

export function initReplay(ctx) {
  const { camera, ball, state, s2, levels, gfxLevel, GOAL_Z } = ctx;
  const buf = new Float32Array(MAXF * STRIDE);
  let n = 0;                 // recorded frames this shot
  let active = false;        // replay is on screen
  let pendingT = -1;         // countdown from the goal to the replay start
  let playT = 0, playDur = 0, firstT = 0, startAt = 0, cursor = 0;

  const badge = document.createElement('div'); badge.id = 'rp-badge'; badge.textContent = '↺ إعادة'; document.body.appendChild(badge);
  const skipBtn = document.createElement('button'); skipBtn.id = 'rp-skip'; skipBtn.textContent = 'تخطي ✕'; document.body.appendChild(skipBtn);
  skipBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); finish(); });
  window.addEventListener('pointerdown', () => { if (active) finish(); });   // any tap skips the replay

  function arm() { n = 0; pendingT = -1; }   // called when the ball leaves the foot

  function record() {   // every rendered frame while the ball flies (main.js calls this)
    if (n >= MAXF) return;
    const rig = s2.keeperRig(), h = s2.hero && s2.hero.p;
    const o = n * STRIDE, q = ball.quaternion;
    buf[o] = state.t;
    buf[o + 1] = ball.position.x; buf[o + 2] = ball.position.y; buf[o + 3] = ball.position.z;
    buf[o + 4] = q.x; buf[o + 5] = q.y; buf[o + 6] = q.z; buf[o + 7] = q.w;
    buf[o + 8] = rig.pivot.position.x; buf[o + 9] = rig.pivot.position.y; buf[o + 10] = rig.pivot.position.z;
    buf[o + 11] = rig.pivot.rotation.z;
    if (rig.realK) { buf[o + 12] = rig.realK.pose.armsUp || 0; buf[o + 13] = rig.realK.pose.reach || 0; buf[o + 14] = rig.realK.pose.reachDir || 1; }
    else { buf[o + 15] = rig.cartoon.position.x; buf[o + 16] = rig.cartoon.position.y; buf[o + 17] = rig.cartoon.rotation.z; }
    if (h) { buf[o + 18] = h.root.position.x; buf[o + 19] = h.root.position.y; buf[o + 20] = h.root.position.z; buf[o + 21] = h.root.rotation.y; }
    n++;
  }

  // called by endShot. star goals keep their own slow-mo, so they are not replayed twice.
  function maybe(scored, star) {
    if (!scored || star || n < 8) return 0;
    const lv = gfxLevel();
    if (lv !== 'high' && lv !== 'ultra') return 0;
    if (window.__gfxExtras === false) return 0;   // the auto-degrade switch turns the replay off too
    if (!levels.active()) return 0;               // levels only, not free play
    const D = buf[(n - 1) * STRIDE] - buf[0];
    if (D <= 0.05) return 0;
    firstT = buf[0];
    playDur = Math.min(3, D / 0.4);
    startAt = Math.max(firstT, buf[(n - 1) * STRIDE] - playDur * 0.4);   // when capped, keep the goal moment in
    pendingT = 1.5;
    return 1500 + playDur * 1000 + 400;   // how long main should wait before resetting the ball
  }

  function sample(t, out) {   // linear interpolation between the two recorded frames around time t
    while (cursor < n - 2 && buf[(cursor + 1) * STRIDE] < t) cursor++;
    while (cursor > 0 && buf[cursor * STRIDE] > t) cursor--;
    const a = cursor * STRIDE, b = (cursor + 1) * STRIDE;
    const ta = buf[a], tb = buf[b], f = tb > ta ? Math.min(1, Math.max(0, (t - ta) / (tb - ta))) : 0;
    out.f = f; out.a = a; out.b = b;
    return out;
  }

  function applyFrame() {
    const rig = s2.keeperRig(), h = s2.hero && s2.hero.p;
    const t = startAt + playT * 0.4, s = sample(t, _smp), a = s.a, b = s.b, f = s.f;
    const L = (i) => buf[a + i] + (buf[b + i] - buf[a + i]) * f;
    ball.position.set(L(1), L(2), L(3));
    ball.velocity.setZero(); ball.angularVelocity.setZero();
    // nlerp the ball spin (good enough for a replay)
    let qx = L(4), qy = L(5), qz = L(6), qw = L(7);
    const ql = Math.hypot(qx, qy, qz, qw) || 1;
    ball.quaternion.set(qx / ql, qy / ql, qz / ql, qw / ql);
    rig.pivot.position.set(L(8), L(9), L(10));
    rig.pivot.rotation.z = L(11);
    if (rig.realK) {   // the fix-2 dive pose comes back exactly: tilt above, arm reach here
      rig.realK.pose.armsUp = L(12); rig.realK.pose.reach = L(13); rig.realK.pose.reachDir = L(14) >= 0 ? 1 : -1;
      const sl = rig.realK.pose.slump || 0, bw = rig.realK.pose.bow || 0;   // keep the after-goal slump/bow OUT of the replay - the bent-over keeper looked broken up close
      rig.realK.pose.slump = 0; rig.realK.pose.bow = 0;
      applyPose(rig.realK, rig.realK.pose);
      rig.realK.pose.slump = sl; rig.realK.pose.bow = bw;
    } else {
      rig.cartoon.position.set(L(15), L(16), rig.KEEPER_Z);
      rig.cartoon.rotation.z = L(17);
    }
    if (h) { h.root.position.set(L(18), L(19), L(20)); h.root.rotation.y = L(21); }
  }

  function begin() {
    active = true; playT = 0; cursor = 0;
    state.phase = 'replay';
    badge.style.display = 'block'; skipBtn.style.display = 'block';
  }

  function finish() {
    if (!active && pendingT < 0) return;
    active = false; pendingT = -1;
    badge.style.display = 'none'; skipBtn.style.display = 'none';
    if (state.phase === 'replay') state.phase = 'done';
  }

  function update(dt) {
    if (pendingT > 0) { pendingT -= dt; if (pendingT <= 0 && n >= 8) begin(); else if (pendingT <= 0) pendingT = -1; return; }
    if (!active) return;
    playT += dt;
    if (playT >= playDur) { finish(); return; }
    applyFrame();
  }

  // side camera near the goal, eased in
  const _sidePos = { x: 7.4, y: 1.9, z: -24.6 };
  let camK = 0;
  function cam(dt) {
    camK = Math.min(1, camK + dt * 2.4);
    if (!active) camK = 0;
    camera.position.set(
      camera.position.x + (_sidePos.x - camera.position.x) * camK,
      camera.position.y + (_sidePos.y - camera.position.y) * camK,
      camera.position.z + (_sidePos.z - camera.position.z) * camK
    );
    camera.lookAt(0, 1.15, GOAL_Z + 0.5);
  }

  const _smp = { a: 0, b: 0, f: 0 };
  return {
    arm, record, maybe, update, cam, finish,
    active: () => active,
    busy: () => active || pendingT > 0,
  };
}
