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

  // small goals: bright frames in front of the real goal. A goal only counts when the ball crosses inside one.
  const frames = new THREE.Group(); frames.visible = false; scene.add(frames);
  const mat = new THREE.MeshBasicMaterial({ color: 0xff4fa0, depthTest: false, transparent: true, opacity: 0.95 });
  const fill = new THREE.MeshBasicMaterial({ color: 0xff4fa0, depthTest: false, transparent: true, opacity: 0.18, side: THREE.DoubleSide });
  function makeFrame(w, h) {
    const g = new THREE.Group(); const th = 0.09;
    const bar = (bw, bh, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.05), mat); m.position.set(x, y, 0); m.renderOrder = 22; g.add(m); };
    bar(w, th, 0, h); bar(w, th, 0, 0.02); bar(th, h, -w / 2, h / 2); bar(th, h, w / 2, h / 2);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fill); f.position.y = h / 2; f.renderOrder = 21; g.add(f);
    g.position.z = GOAL_Z + 0.4; frames.add(g); return g;
  }
  const WIN_H = 1.5;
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
    setWins([]); rain.style.display = 'none'; note.style.display = 'none';
    if (mode === 'giant') s2.keeperSize(1.5);
    if (mode === 'smallgoal') setWins([{ w: 2.2, cx: () => Math.sin(t * 0.9) * 2.4 }]);
    if (mode === 'twogoals') setWins([{ w: 1.7, cx: () => -2.3 }, { w: 1.7, cx: () => 2.3 }]);
    if (mode === 'rain') { rain.style.display = 'block'; ball.linearDamping = 0.02; }
    const realMate = s2.setMate ? s2.setMate(mode === 'pass') : false;
    mate.visible = mode === 'pass' && !realMate; passed = false; pass = null;
    if (mode === 'longshot') { note.textContent = 'اضرب الكرة بقوة!'; note.style.display = 'block'; }
    newShot(); setNote();
  }
  function newShot() {
    passed = false; setNote();
    state.winHit = undefined;
    if (mode === 'wind') wind = (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.4);
    else if (mode === 'rain') wind = (Math.random() < 0.5 ? -1 : 1) * 0.35;
    else wind = 0;
    if (mode === 'wind') { note.textContent = wind > 0 ? 'الهوا يدفع الكرة لليمين ▶' : '◀ الهوا يدفع الكرة لليسار'; note.style.display = 'block'; }
  }
  let lastPhase = 'ready';
  function fixed(dt) {
    if (!mode) return;
    t += dt;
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
    if (wins.length && state.cross && state.winHit === undefined) {
      state.winHit = wins.some((w) => Math.abs(state.cross.x - w.cx()) < w.w / 2 && state.cross.y < WIN_H);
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
