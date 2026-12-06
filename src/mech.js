// Step 4, chunk B: the special level mechanics (wind, rain, small goals, jumping wall, moving defenders, giant keeper).
// Each one is switched on by the "mech" word in levels.json and switched off again when a level ends.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';

export function initMech({ scene, ball, state, s2, GOAL_Z, say }) {
  let mode = null, t = 0, wind = 0;
  const note = document.createElement('div');
  note.style.cssText = "position:fixed;z-index:8;left:0;right:0;text-align:center;pointer-events:none;display:none;font:800 clamp(14px,3.6vw,19px) 'Cairo',sans-serif;color:#fff;top:calc(max(8px,env(safe-area-inset-top)) + 160px)";
  document.body.appendChild(note);
  const rain = document.createElement('div');
  rain.style.cssText = 'position:fixed;inset:0;z-index:3;pointer-events:none;display:none;opacity:.55;background:repeating-linear-gradient(105deg,rgba(255,255,255,0) 0 14px,rgba(220,240,255,.75) 14px 15px);background-size:60px 60px;animation:cjrain .35s linear infinite';
  const kf = document.createElement('style'); kf.textContent = '@keyframes cjrain{to{background-position:-24px 60px}}'; document.head.appendChild(kf);
  document.body.appendChild(rain);

  // Round 15: real 3D rain with ground splashes and puddles (medium and up; low keeps the flat CSS overlay)
  const rain3d = new THREE.Group(); rain3d.visible = false; scene.add(rain3d);
  const RAIN_N = 900;
  const rainPos = new Float32Array(RAIN_N * 3);
  for (let i = 0; i < RAIN_N; i++) rainPos.set([Math.random() * 44 - 22, Math.random() * 24, Math.random() * 55 - 48], i * 3);
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainPts = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xa9c8e8, size: 0.13, transparent: true, opacity: 0.65, depthWrite: false }));
  rain3d.add(rainPts);
  const splashes = [];
  {
    const sgeo = new THREE.RingGeometry(0.05, 0.09, 10);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(sgeo, new THREE.MeshBasicMaterial({ color: 0xcfe4f8, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.visible = false;
      rain3d.add(m); splashes.push({ m, t: 1 });
    }
  }
  const puddles = new THREE.Group(); rain3d.add(puddles);
  {
    const pgeo = new THREE.CircleGeometry(1, 20);
    [[-6, -20, 1.6, 0.9], [4.5, -14, 1.2, 0.7], [9, -26, 1.9, 1.0], [-11, -30, 1.4, 0.8], [1, -34, 1.1, 0.6], [-3, -8, 0.9, 0.5], [13, -12, 1.3, 0.7], [-14, -16, 1.0, 0.6]].forEach(([x, z, sx, sz], i) => {
      const p = new THREE.Mesh(pgeo, new THREE.MeshBasicMaterial({ color: 0x2e4a66, transparent: true, opacity: 0.32, depthWrite: false }));
      p.rotation.x = -Math.PI / 2; p.position.set(x, 0.015 + i * 0.001, z); p.scale.set(sx, sz, 1);
      puddles.add(p);
    });
  }
  let splashT = 0;

  // small goals: bright frames in front of the real goal. A goal only counts when the ball crosses inside one.
  const frames = new THREE.Group(); frames.visible = false; scene.add(frames);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff4fa0, depthTest: false, transparent: true, opacity: 0.95 });
  const fill = new THREE.MeshBasicMaterial({ color: 0xff4fa0, depthTest: false, transparent: true, opacity: 0.18, side: THREE.DoubleSide });
  function makeFrame(w, h) {
    const g = new THREE.Group(); const th = 0.09;
    const fm = mat.clone(), ff = fill.clone();   // per-frame materials, so a goal can flash only the frame that was hit
    const bar = (bw, bh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.05), fm); m.position.set(x, y, 0); m.renderOrder = 22; g.add(m); };
    bar(w, th, 0, h); bar(w, th, 0, 0.02); bar(th, h, -w / 2, h / 2); bar(th, h, w / 2, h / 2);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ff); f.position.y = h / 2; f.renderOrder = 21; g.add(f);
    g.userData.mats = [fm, ff];
    g.position.z = GOAL_Z + 0.4; frames.add(g); return g;
  }
  const WIN_H = 1.5, BALL_R = 0.14, FRAME_Z = GOAL_Z + 0.4;
  let prevZ = null, prevX = 0, prevY = 0, flashT = 0, flashG = null;
  let wins = [];   // { g, w, cx() }
  function setWins(list) {
    while (frames.children.length) frames.remove(frames.children[0]);
    wins = list.map((o) => ({ g: makeFrame(o.w, WIN_H), w: o.w, cx: o.cx }));
    frames.visible = wins.length > 0;
  }

  // level 19: a teammate on the right. First swipe (toward him) = a pass; he gives it back; second swipe shoots.
  const mate = new THREE.Group(); mate.visible = false; scene.add(mate);
  {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.7, 6, 12), new THREE.MeshBasicMaterial({ color: 0x2fa8ff }));
    body.position.y = 1.0; mate.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), new THREE.MeshBasicMaterial({ color: 0xe8b890 }));
    head.position.y = 1.8; mate.add(head);
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.55, 12), new THREE.MeshBasicMaterial({ color: 0x1b5fa8 }));
    legs.position.y = 0.3; mate.add(legs);
    mate.position.set(3.6, 0, -16);
  }
  let passed = false, pass = null;
  const START = { x: 0, y: 0.25, z: -12 };
  function setNote() {
    if (mode !== 'pass') return;
    note.textContent = passed ? 'الخطوة 2: الآن سدّد!' : 'الخطوة 1: مرّر لزميلك (اسحب نحو اليمين)';
    note.style.display = 'block';
  }
  function set(m) {
    mode = m || null; t = 0; wind = 0;
    ball.linearDamping = 0.06;
    s2.keeperSize(1); s2.wallMove(0, 0);
    setWins([]); rain.style.display = 'none'; rain3d.visible = false; note.style.display = 'none';
    if (mode === 'giant') s2.keeperSize(1.5);
    if (mode === 'smallgoal') setWins([{ w: 2.2, cx: () => Math.sin(t * 0.9) * 2.4 }]);
    if (mode === 'twogoals') setWins([{ w: 1.7, cx: () => -2.3 }, { w: 1.7, cx: () => 2.3 }]);
    if (mode === 'rain') {
      const lv = window.__gfxLevel || 'high';
      const threeD = lv !== 'low';
      rain.style.display = threeD ? 'none' : 'block';   // low keeps the old flat overlay
      rain3d.visible = threeD;
      if (threeD) {
        rainGeo.setDrawRange(0, lv === 'medium' ? 350 : RAIN_N);   // medium gets the lighter half
        puddles.children.forEach((p, i) => { p.visible = lv === 'medium' ? i < 4 : true; });
      }
      ball.linearDamping = 0.02;
    }
    const realMate = s2.setMate ? s2.setMate(mode === 'pass') : false;
    mate.visible = mode === 'pass' && !realMate; passed = false; pass = null;
    if (mode === 'longshot') { note.textContent = 'اضرب الكرة بقوة!'; note.style.display = 'block'; }
    newShot(); setNote();
  }
  function newShot() {
    passed = false; setNote();
    state.winHit = undefined; prevZ = null;
    if (mode === 'wind') wind = (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.4);
    else if (mode === 'rain') wind = (Math.random() < 0.5 ? -1 : 1) * 0.35;
    else wind = 0;
    if (mode === 'wind') { note.textContent = wind > 0 ? 'الهوا يدفع الكرة لليمين ▶' : '◀ الهوا يدفع الكرة لليسار'; note.style.display = 'block'; }
  }
  let lastPhase = 'ready';
  function fixed(dt) {
    if (!mode) return;
    t += dt;
    if (rain3d.visible) {   // falling drops + ring splashes, no allocations per frame
      const arr = rainGeo.attributes.position.array;
      const n = rainGeo.drawRange.count;
      const vy = 16 * dt, wx = wind * 2.5 * dt;
      for (let i = 0; i < n; i++) {
        let y = arr[i * 3 + 1] - vy;
        arr[i * 3] += wx;
        if (y < 0) { y = 22 + Math.random() * 3; arr[i * 3] = Math.random() * 44 - 22; }
        if (arr[i * 3] > 23) arr[i * 3] = -23; else if (arr[i * 3] < -23) arr[i * 3] = 23;
        arr[i * 3 + 1] = y;
      }
      rainGeo.attributes.position.needsUpdate = true;
      splashT -= dt;
      if (splashT <= 0) {
        splashT = 0.06;
        const s = splashes.find((q) => q.t >= 1);
        if (s) { s.t = 0; s.m.visible = true; s.m.position.set(Math.random() * 36 - 18, 0.02, Math.random() * 40 - 44); }
      }
      for (const s of splashes) {
        if (s.t >= 1) { s.m.visible = false; continue; }
        s.t = Math.min(1, s.t + dt * 2.8);
        s.m.scale.setScalar(0.4 + s.t * 1.8);
        s.m.material.opacity = 0.8 * (1 - s.t);
      }
    }
    if (pass) {
      pass.t += dt;
      const T = pass.t, a = T < 0.7 ? T / 0.7 : T < 1.0 ? 1 : T < 1.7 ? 1 - (T - 1.0) / 0.7 : 0;
      const e = a * a * (3 - 2 * a);
      ball.position.set(START.x + (3.3 - START.x) * e, START.y + Math.sin(Math.PI * e) * 0.5, START.z + (-15.6 - START.z) * e);
      ball.velocity.setZero(); ball.angularVelocity.set(0, 0, 0);
      if (T >= 1.7) { pass = null; passed = true; state.phase = 'ready'; lastPhase = 'ready'; setNote(); }
      return;
    }
    if (state.phase === 'ready' && lastPhase !== 'ready') newShot();
    lastPhase = state.phase;
    if (wind && state.phase === 'flying') ball.applyForce(new CANNON.Vec3(wind, 0, 0));
    if (mode === 'jumpwall') s2.wallMove(0, 0.8 * Math.pow(Math.max(0, Math.sin(t * 2.2)), 2));
    if (mode === 'movers') s2.wallMove(Math.sin(t * 1.1) * 1.7, 0);
    if (wins.length) for (const w of wins) w.g.position.x = w.cx();
    // fix round 2: the goal-inside-the-small-frame decision is made exactly when the ball crosses the frame plane
    // (z = GOAL_Z + 0.4), with a linear interpolation between the two physics steps around the crossing, and it is
    // ready BEFORE endShot can run. Generous kid tolerance: the ball's own radius plus 10 cm counts as in.
    if (wins.length && state.phase === 'flying' && state.winHit === undefined) {
      const bx = ball.position.x, by = ball.position.y, bz = ball.position.z;
      if (prevZ !== null && prevZ > FRAME_Z && bz <= FRAME_Z) {
        const tt = (FRAME_Z - prevZ) / (bz - prevZ);
        const cx = prevX + (bx - prevX) * tt, cy = prevY + (by - prevY) * tt;
        const hitW = wins.find((w) => Math.abs(cx - w.cx()) < w.w / 2 + BALL_R + 0.1 && cy < WIN_H + BALL_R + 0.1);
        state.winHit = !!hitW;
        if (hitW) { flashT = 0.9; flashG = hitW.g; flashG.userData.mats.forEach((m) => m.color.setHex(0x39d353)); say('هدف في المرمى الصغير!'); }
      }
      prevZ = bz; prevX = bx; prevY = by;
    }
    if (flashT > 0) {   // green flash on the hit frame, then back to pink
      flashT -= dt;
      if (flashT <= 0 && flashG) { flashG.userData.mats.forEach((m) => m.color.setHex(0xff4fa0)); flashG = null; }
    }
  }
  return {
    set, fixed,
    // called by main.js at the start of every swipe. true = this swipe was only the pass.
    onSwipe(sh) {
      if (mode !== 'pass' || passed || pass) return false;
      if (sh.target > 1.0) { pass = { t: 0 }; state.phase = 'passing'; note.textContent = 'ممتاز! زميلك يرجّعها لك...'; return true; }
      say('مرّر لزميلك على اليمين!', true); return true;
    },
    // can this goal count? (called at the end of a shot)
    allows(scored, shot) {
      if (!mode || !scored) return true;
      if (wins.length && !state.winHit) { say('خارج المرمى الصغير!', true); return false; }
      if (mode === 'longshot' && (!shot || shot.power < 0.7)) { say('ضعيفة! اضرب بقوة', true); return false; }
      return true;
    },
  };
}
