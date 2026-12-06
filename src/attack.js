// Round 16: attack mode (وضع الهجمة). Team play on the usual pitch: a high wide camera sees the
// ball carrier, his mates (the friends, names overhead), the defenders and the goal. Only pass
// swipes count here (aimAttack.js). The receiver of the last pass runs to the usual shooting
// spot (0, -12), the camera drops to the normal shot camera, and the child shoots exactly as
// always (aim.js untouched). A lost attack (intercepted pass or a defender reaching the carrier)
// only shows the coach's kind message and restarts the attack - no punishment, no lost stars.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createPlayer, applyPose } from './players.js';
import { computePass, setCurveGain, camBasis } from './aimAttack.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

// where the attack starts and where mates stand (pitch meters, goal at z=-30)
const CARRIER_HOME = { x: 0, z: -13.5 };
const MATE_SPOTS = {
  1: [{ x: 3.0, z: -19.5 }],
  2: [{ x: -2.4, z: -18.5 }, { x: 2.4, z: -23 }],
  3: [{ x: -3.6, z: -17.2 }, { x: 0, z: -20.5 }, { x: 3.6, z: -23.8 }],
};   // every hop of the chain must sit inside the 50-degree forward cone from the previous carrier
const PRESS_SPOTS = [{ x: -2.4, z: -17 }, { x: 2.6, z: -16 }, { x: -1.2, z: -20 }];
const FRIEND_KIT = { shirt: 0x2fa8ff, shirtTrim: 0xffffff, shorts: 0x14233f, shortsTrim: 0xffffff, socks: 0x2fa8ff, socksTrim: 0xffffff, boots: 0x111111, light: true };
const FRIEND_HAIRS = [[0, 0x1a1008], [1, 0x6b4423], [0, 0x3a2412], [1, 0x111111], [1, 0x222222], [0, 0x0c0806], [1, 0x4a2c12]];
const DEF_KITS = [
  { shirt: 0xe84a5f, shirtTrim: 0xffffff, shorts: 0x5c1f2a, shortsTrim: 0xffffff, socks: 0xe84a5f, socksTrim: 0xffffff, boots: 0x111111, hair: 0, hairColor: 0x1a1008 },
  { shirt: 0xe84a5f, shirtTrim: 0xffd23f, shorts: 0x5c1f2a, shortsTrim: 0xffd23f, socks: 0xe84a5f, socksTrim: 0xffd23f, boots: 0x111111, hair: 1, hairColor: 0x2a1a0e, light: true },
  { shirt: 0xe84a5f, shirtTrim: 0xffffff, shorts: 0x14233f, shortsTrim: 0xffffff, socks: 0xe84a5f, socksTrim: 0xffffff, boots: 0x111111, hair: 1, hairColor: 0x111111 },
];
const PRESS_SPEED = { 7: 0.85, 8: 1.25 };   // defenders press a little faster in world 8 (estimate)
const RECEIVE_DIST = 0.95, TACKLE_DIST = 0.95;
const MARK_DIST = { 7: 2.0, 8: 1.15 };   // world 7 marks looser: a pass beside the marker is fine; world 8 marks tight (estimates, Ali to judge)
const INTERCEPT_R = { 7: 0.42, 8: 0.55 };   // world 7 cuts only passes that really go through the defender

export function initAttack(ctx) {
  const { scene, camera, world, ball, state, s2, levels, say, sfx, CAM_POS, CAM_LOOK, BALL_START, GOAL_Z, matBall } = ctx;
  const HERO_NAME = 'جواد';

  // ---------- visuals that belong to attack mode ----------
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const matDef = new CANNON.Material('defender');
  world.addContactMaterial(new CANNON.ContactMaterial(matBall, matDef, { restitution: 0.35, friction: 0.3 }));

  const S = { active: false, phase: 'idle', level: null, carrier: 'hero', mates: [], defs: [], receiver: -1, passes: 0, cutT: 0, didCurve: false, camT: 1, shotReady: false, swipe: null, best: -1, kickT: -1, waitRetry: 0 };

  // blob shadows (same radial texture idea as step2)
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.65, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const mkBlob = (r) => {
    const b = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    b.rotation.x = -Math.PI / 2; b.position.y = 0.035; group.add(b); return b;
  };

  function makeFriend(name, i) {
    const A = s2.playerAssets(); if (!A) return null;
    const [hair, hairColor] = FRIEND_HAIRS[i % FRIEND_HAIRS.length];
    const kit = Object.assign({}, FRIEND_KIT, { hair, hairColor, name, number: 7 + i, numberColor: '#ffffff', numberOutline: '#14233f' });
    const p = createPlayer(A, kit); p.pose = {};
    p.actions.Idle_Loop.play(); p.actions.Idle_Loop.time = Math.random() * 2;
    group.add(p.root);
    return p;
  }
  function makeDef(i) {
    const A = s2.playerAssets(); if (!A) return null;
    const p = createPlayer(A, DEF_KITS[i % DEF_KITS.length]); p.pose = { guard: 0.25 };
    p.actions.Idle_Loop.play(); p.actions.Idle_Loop.time = Math.random() * 2;
    group.add(p.root);
    return p;
  }

  // ---------- setup / teardown ----------
  function clearUnits() {
    S.mates.forEach((m) => { if (m.p && !m.hero) group.remove(m.p.root); if (m.blob) group.remove(m.blob); });   // the hero's model belongs to step2, never removed here
    S.defs.forEach((d) => { if (d.p) group.remove(d.p.root); if (d.blob) group.remove(d.blob); if (d.body) world.removeBody(d.body); });
    S.mates = []; S.defs = []; S.receiver = -1;
  }
  function build() {
    clearUnits();
    const at = S.level.attack;
    const spots = MATE_SPOTS[Math.min(3, at.mates.length)];
    at.mates.forEach((name, i) => {
      const spot = spots[i];
      const isHero = name === HERO_NAME;   // a mate called جواد IS the hero himself (level 38's give-and-go), never a second clone
      const blob = mkBlob(0.6); if (isHero) blob.visible = false;   // the hero already casts his own shadow
      S.mates.push({ name, home: { x: spot.x, z: spot.z }, p: isHero ? s2.hero.p : makeFriend(name, i), blob, speed: 0, hero: isHero });
    });
    const low = (window.__gfxLevel || 'high') === 'low';
    const defKinds = at.def.slice(0, low ? 2 : 3);   // low quality: two defenders at most
    let pressN = 0, markN = 0;
    defKinds.forEach((kind, i) => {
      let home;
      if (kind === 'press') home = PRESS_SPOTS[pressN++ % PRESS_SPOTS.length];
      else if (kind === 'block') { const m = S.mates[0]; home = { x: m.home.x * 0.55, z: CARRIER_HOME.z + (m.home.z - CARRIER_HOME.z) * 0.55 }; }
      else { const m = S.mates[markN++ % S.mates.length]; home = { x: m.home.x * 0.88, z: m.home.z + 1.3 }; }
      const body = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: matDef });
      body.addShape(new CANNON.Box(new CANNON.Vec3(0.3, 0.9, 0.24)));
      body.position.set(home.x, 0.9, home.z);
      world.addBody(body);
      S.defs.push({ kind, home, p: makeDef(i), blob: mkBlob(0.55), body, markIdx: kind === 'mark' ? (markN - 1) % S.mates.length : -1, sway: Math.random() * 6 });
    });
  }
  function place(p, x, z, face) { if (!p) return; p.root.position.set(x, 0, z); p.root.rotation.y = face == null ? Math.atan2(-x, GOAL_Z - z) : face; }

  // player models load async: if the kid enters the level before the assets arrive, build() made no
  // models. Retry here until every mate and defender has his body on the pitch (logic already runs).
  function ensureModels() {
    if (!s2.playerAssets()) return;
    if (S.needHeroPlace && s2.hero.p) { S.needHeroPlace = false; if (S.carrier === 'hero') { place(s2.hero.p, CARRIER_HOME.x, CARRIER_HOME.z, Math.PI); } }
    S.mates.forEach((m, i) => { if (!m.p) { m.p = m.hero ? s2.hero.p : makeFriend(m.name, i); if (m.p && !m.hero) place(m.p, m.home.x, m.home.z); } });
    S.defs.forEach((d, i) => { if (!d.p) { d.p = makeDef(i); if (d.p) place(d.p, d.body.position.x, d.body.position.z); } });
  }

  function beginAttempt() {
    const hero = s2.hero.p;
    S.carrier = 'hero'; S.receiver = -1; S.passes = 0; S.cutT = 0; S.didCurve = false; S.kickT = -1; S.shotReady = false; S.swipe = null; S.best = -1;
    if (hero) { place(hero, CARRIER_HOME.x, CARRIER_HOME.z, Math.PI); hero.pose = { kick: null }; }
    else S.needHeroPlace = true;   // assets still loading: place him the moment his model arrives (fixed() checks)
    S.mates.forEach((m) => { if (!m.hero) place(m.p, m.home.x, m.home.z); if (m.p) { m.p.actions.Jog_Fwd_Loop.stop(); m.p.actions.Idle_Loop.reset().play(); } m.speed = 0; });   // the hero starts at the carrier spot even when he is also listed as a mate
    S.defs.forEach((d) => { place(d.p, d.home.x, d.home.z); d.body.position.set(d.home.x, 0.9, d.home.z); d.body.velocity.setZero(); });
    ball.position.set(CARRIER_HOME.x, 0.14, CARRIER_HOME.z + 0.42);
    ball.velocity.setZero(); ball.angularVelocity.setZero(); ball.quaternion.set(0, 0, 0, 1);
    state.phase = 'atkidle'; state.pending = null; state.scored = false;
    S.phase = 'await'; S.camT = 0;
  }

  function start(level) {
    S.level = level; S.active = true; group.visible = true;
    s2.configure({ keeper: level.keeper || 1, wall: 0, cones: false });
    s2.setStarTarget(true);
    build();
    sfx('whistle'); state.goals = 0; state.shots = 0;
    const g = document.getElementById('goals'), s = document.getElementById('shots');
    if (g) g.textContent = 0; if (s) s.textContent = 0;
    beginAttempt();
  }
  function stop() {
    if (!S.active) return;
    S.active = false; S.phase = 'idle'; S.level = null;
    clearUnits(); group.visible = false;
    s2.setStarTarget(false);
    if (state.phase === 'atkidle' || state.phase === 'atkpass') state.phase = 'ready';
  }

  // ---------- a lost attack: kind message, counted attempt, restart. No punishment. ----------
  function cut(why) {
    if (S.phase === 'cutdown') return;
    S.phase = 'cutdown'; S.cutT = 1.1;
    ball.velocity.setZero(); ball.angularVelocity.setZero();
    say(why === 'tackle' ? 'المدافع لمس حامل الكرة! حاول مرة ثانية يا بطل!' : 'قطعها المدافع! حاول مرة ثانية يا بطل!', true);
    sfx('save');
    levels.countAttempt();
  }

  // ---------- pass launch (called from main's kick() via handleSwipe) ----------
  function basisNow() {
    const fovDeg = camera.fov;
    return camBasis({ pos: [camera.position.x, camera.position.y, camera.position.z], look: [S.lookX || 0, 0, S.lookZ || -22], fovDeg, zoom: 1, W: window.innerWidth, H: window.innerHeight });
  }
  function carrierPos(out) {
    if (S.carrier === 'hero') { const h = s2.hero.p; out.x = h ? h.root.position.x : CARRIER_HOME.x; out.z = h ? h.root.position.z : CARRIER_HOME.z; }
    else { const m = S.mates[S.carrier]; out.x = m.p ? m.p.root.position.x : m.home.x; out.z = m.p ? m.p.root.position.z : m.home.z; }
    return out;
  }
  const _cp = { x: 0, z: 0 };
  function handleSwipe(pts) {
    if (!S.active || S.phase !== 'await') return false;
    carrierPos(_cp);
    const mpos = S.mates.map((m, i) => (i === S.carrier ? null : ({ x: m.p ? m.p.root.position.x : m.home.x, z: m.p ? m.p.root.position.z : m.home.z })));
    const list = mpos.filter(Boolean);
    const res = computePass(pts, window.innerWidth, window.innerHeight, basisNow(), _cp, list);
    if (!res.ok) {
      say(res.reason === 'cone' ? 'مرّر للأمام داخل المخروط الأصفر!' : 'اسحب أطول نحو زميلك!', true);
      return true;
    }
    // map back to the real mate index (the carrier was filtered out)
    let idx = -1; for (let i = 0, j = 0; i < S.mates.length; i++) { if (i === S.carrier) continue; if (j === res.mate) { idx = i; break; } j++; }
    S.receiver = idx; S.passes++; S.passT = 0;
    if (Math.abs(res.curve) > 0.35) S.didCurve = true;
    const cp = carrierPos(_cp);
    const rm0 = S.mates[idx], rp0 = rm0.p ? rm0.p.root.position : rm0.home;
    const dist0 = Math.hypot(rp0.x - cp.x, rp0.z - cp.z);
    const spd = Math.min(res.speed, dist0 * 1.5 + 3.5);   // never blast it past a close mate
    ball.position.set(cp.x, 0.14, cp.z);
    ball.velocity.set(res.dirX * spd * Math.cos(res.loft), spd * Math.sin(res.loft), res.dirZ * spd * Math.cos(res.loft));
    ball.angularVelocity.set(0, res.spinY, 0);
    S.phase = 'atkpass'; state.phase = 'atkpass'; state.squash = 0.7;
    sfx('kick');
    // the receiver runs to meet the ball
    const rm = S.mates[idx];
    if (rm.p) { rm.p.actions.Idle_Loop.stop(); rm.p.actions.Jog_Fwd_Loop.reset().play(); }
    return true;
  }

  // ---------- interception: the ball touches a defender's body (same body system as the wall) ----------
  ball.addEventListener('collide', (e) => {
    if (!S.active || S.phase !== 'await' && S.phase !== 'atkpass') return;
    if (S.defs.some((d) => d.body === e.body)) cut('intercept');
  });

  // ---------- fixed-step simulation ----------
  function fixed(dt) {
    ensureModels();
    if (!S.active) return;
    if (S.phase === 'cutdown') {
      S.cutT -= dt;
      if (S.cutT <= 0) beginAttempt();
      return;
    }
    const hero = s2.hero.p;
    // the ball stays glued to the carrier's feet while waiting for the swipe
    if (S.phase === 'await') {
      carrierPos(_cp);
      ball.position.set(_cp.x, 0.14, _cp.z + 0.42);
      ball.velocity.setZero(); ball.angularVelocity.setZero();
    }
    // defenders
    const pressSpd = PRESS_SPEED[S.level.world] || 1;
    S.defs.forEach((d) => {
      const px = d.body.position.x, pz = d.body.position.z;
      let tx = d.home.x, tz = d.home.z;
      if (d.kind === 'press' && (S.phase === 'await' || S.phase === 'atkpass')) { carrierPos(_cp); tx = _cp.x; tz = _cp.z; }
      if (d.kind === 'mark' && d.markIdx >= 0) { const m = S.mates[d.markIdx]; const mp = m.p ? m.p.root.position : m.home; tx = mp.x * 0.92; tz = mp.z + (MARK_DIST[S.level.world] || 1.6); }
      if (d.kind === 'block') { tx = d.home.x + Math.sin(state.t * 0.8 + d.sway) * 0.4; tz = d.home.z; }
      const dx = tx - px, dz = tz - pz, dl = Math.hypot(dx, dz);
      const spd = d.kind === 'press' ? pressSpd : 1.6;
      let vx = 0, vz = 0;
      if (dl > 0.25) { vx = dx / dl * Math.min(spd, dl * 3); vz = dz / dl * Math.min(spd, dl * 3); }
      d.body.velocity.set(vx, 0, vz);
      d.body.position.x += vx * dt; d.body.position.z += vz * dt;
      if (d.p) {
        d.p.root.position.x = d.body.position.x; d.p.root.position.z = d.body.position.z;
        if (Math.abs(vx) + Math.abs(vz) > 0.1) d.p.root.rotation.y = Math.atan2(vx, vz);
        d.blob.position.x = d.body.position.x; d.blob.position.z = d.body.position.z;
      }
      // tackle: a pressing defender reaches the carrier
      if (d.kind === 'press' && S.phase === 'await') {
        carrierPos(_cp);
        if (Math.hypot(d.body.position.x - _cp.x, d.body.position.z - _cp.z) < TACKLE_DIST) cut('tackle');
      }
      // interception by proximity (the collide listener covers direct hits; this catches near misses)
      if (S.phase === 'atkpass' && Math.hypot(ball.position.x - d.body.position.x, ball.position.z - d.body.position.z) < (INTERCEPT_R[S.level.world] || 0.5) && ball.position.y < 1.4) cut('intercept');
    });
    // the give-and-go run: when جواد is listed as a mate and someone else has the ball,
    // the hero jogs forward to his spot so the return pass is a real forward option
    const hm = S.mates.find((m) => m.hero);
    if (hm && hm.p && S.carrier !== 'hero' && (S.phase === 'await' || S.phase === 'atkpass')) {
      const rp = hm.p.root.position;
      const dx = hm.home.x - rp.x, dz = hm.home.z - rp.z, dl = Math.hypot(dx, dz);
      if (dl > 0.3) {
        const sp = Math.min(4.2, dl * 3 + 0.8);
        rp.x += dx / dl * sp * dt; rp.z += dz / dl * sp * dt; hm.p.root.rotation.y = Math.atan2(dx, dz);
        if (!hm.p.actions.Jog_Fwd_Loop.isRunning()) { hm.p.actions.Idle_Loop.stop(); hm.p.actions.Jog_Fwd_Loop.reset().play(); }
      } else if (hm.p.actions.Jog_Fwd_Loop.isRunning()) { hm.p.actions.Jog_Fwd_Loop.stop(); hm.p.actions.Idle_Loop.reset().play(); }
    }
    // receiver runs to meet the pass
    if (S.phase === 'atkpass') { S.passT = (S.passT || 0) + dt; if (S.passT > 4) { cut('lost'); return; } }
    if (S.phase === 'atkpass' && S.receiver >= 0) {
      const m = S.mates[S.receiver];
      if (m.p) {
        const rp = m.p.root.position;
        const dx = ball.position.x - rp.x, dz = ball.position.z - rp.z, dl = Math.hypot(dx, dz);
        if (dl > 0.2) { const sp = Math.min(5.0, dl * 4 + 1); rp.x += dx / dl * sp * dt; rp.z += dz / dl * sp * dt; m.p.root.rotation.y = Math.atan2(dx, dz); m.speed = sp; }
        m.blob.position.x = rp.x; m.blob.position.z = rp.z;
        const v = ball.velocity, vl = Math.hypot(v.x, v.z);
        if (dl < 1.6 && vl < 12) { v.x *= 1 - 6 * dt; v.z *= 1 - 6 * dt; }   // control assist: the pass settles at his feet
        if (dl < RECEIVE_DIST && vl < 12) {
          // controlled! the receiver is the new carrier and his name shows
          m.p.actions.Jog_Fwd_Loop.stop(); m.p.actions.Idle_Loop.reset().play();
          S.carrier = m.hero ? 'hero' : S.receiver; S.receiver = -1;   // a pass to جواد puts the hero himself back on the ball
          state.phase = 'atkidle';
          ball.velocity.setZero(); ball.angularVelocity.setZero();
          sfx('kick');
          if (S.passes >= S.level.attack.passes) { S.phase = 'togoal'; S.camT = 0; }
          else { S.phase = 'await'; }
        }
      }
      // a pass nobody got: slow ball, out of the pitch, or into the goal area - the attack restarts
      const v = ball.velocity, vl = Math.hypot(v.x, v.z);
      if ((vl < 0.9 && S.phase === 'atkpass') || ball.position.z < GOAL_Z - 4 || Math.abs(ball.position.x) > 20 || ball.position.z > -6) cut('lost');
    }
    // the last receiver runs to the usual shooting spot with the ball
    if (S.phase === 'togoal') {
      const m = S.mates[S.carrier];
      const target = S.carrier === 'hero' ? null : (m && m.p ? m.p.root.position : null);
      if (S.carrier !== 'hero' && target) {
        const dx = BALL_START.x - target.x, dz = BALL_START.z - target.z, dl = Math.hypot(dx, dz);
        if (dl > 0.3) { const sp = Math.min(4.6, dl * 4 + 1); target.x += dx / dl * sp * dt; target.z += dz / dl * sp * dt; m.p.root.rotation.y = Math.atan2(dx, dz); m.blob.position.x = target.x; m.blob.position.z = target.z; }
        ball.position.set(target.x, 0.14, target.z + 0.42); ball.velocity.setZero();
        S.camT = Math.min(1, S.camT + dt * 0.9);
        if (dl <= 0.35) arriveShooter(m);
      } else if (S.carrier === 'hero' && hero) {
        const rp = hero.root.position;
        const dx = BALL_START.x - rp.x, dz = BALL_START.z - rp.z, dl = Math.hypot(dx, dz);
        if (dl > 0.3) { const sp = Math.min(4.6, dl * 4 + 1); rp.x += dx / dl * sp * dt; rp.z += dz / dl * sp * dt; hero.root.rotation.y = Math.atan2(dx, dz); }
        ball.position.set(rp.x, 0.14, rp.z + 0.42); ball.velocity.setZero();
        S.camT = Math.min(1, S.camT + dt * 0.9);
        if (dl <= 0.35) arriveShooter(null);
      }
    }
  }
  function arriveShooter(m) {
    // the shooter stands where the hero usually waits, the ball on the usual spot: the shot is 100% the usual one
    const shooter = S.carrier === 'hero' ? s2.hero.p : (m && m.p);
    if (S.carrier !== 'hero' && s2.hero.p) { s2.hero.p.root.position.set(-4.5, 0, -10.5); s2.hero.p.root.rotation.y = Math.PI * 0.9; }   // جواد steps aside and watches his friend
    if (shooter) { shooter.root.position.set(-1.5, 0, -9.7); shooter.root.rotation.y = Math.PI - 0.15; shooter.pose = { kick: null }; shooter.actions.Jog_Fwd_Loop.stop(); shooter.actions.Idle_Loop.reset().play(); }
    ball.position.set(BALL_START.x, BALL_START.y, BALL_START.z); ball.velocity.setZero(); ball.angularVelocity.setZero();
    S.phase = 'shoot'; S.shotReady = true;
    state.phase = 'ready';
  }

  // ---------- the shooter's run-up for the final shot (main's kick() asks for the wait time) ----------
  function kickRunup() {
    if (!S.active || S.phase !== 'shoot') return null;
    const shooter = S.carrier === 'hero' ? s2.hero.p : S.mates[S.carrier] && S.mates[S.carrier].p;
    if (!shooter) return 0;
    shooter.actions.Idle_Loop.stop(); shooter.actions.Jog_Fwd_Loop.reset().play();
    S.kickT = 0;
    return 0.42;   // same contact time as the hero's usual run-up
  }
  function update(dt) {
    if (!S.active) return;
    // shooter kick animation (same timing as the hero's)
    if (S.kickT >= 0) {
      const shooter = S.carrier === 'hero' ? s2.hero.p : S.mates[S.carrier] && S.mates[S.carrier].p;
      if (shooter) {
        S.kickT += dt; const t = S.kickT, CONTACT = 0.42;
        let k = null;
        if (t > CONTACT - 0.2) k = t < CONTACT - 0.06 ? -((t - (CONTACT - 0.2)) / 0.14) : t < CONTACT + 0.12 ? -1 + 2 * ((t - (CONTACT - 0.06)) / 0.18) : Math.max(0, 1 - (t - CONTACT - 0.12) / 0.5);
        shooter.pose.kick = k;
        if (t > CONTACT + 0.15 && shooter.actions.Jog_Fwd_Loop.isRunning()) { shooter.actions.Jog_Fwd_Loop.stop(); shooter.actions.Idle_Loop.reset().play(); }
        if (t > 1.5) { shooter.pose.kick = null; S.kickT = -1; }
      } else S.kickT = -1;
    }
    S.mates.forEach((m) => { if (m.p) { m.p.mixer.update(dt); applyPose(m.p, m.p.pose); } });
    S.defs.forEach((d) => { if (d.p) { d.p.mixer.update(dt); applyPose(d.p, d.p.pose); } });
  }

  // ---------- camera: high and wide over the attack, then down to the usual shot camera ----------
  function cameraOverride() { return S.active && S.phase !== 'shoot' && state.finalT <= 0; }
  function cam(dt) {
    S.camT = Math.min(1, S.camT + dt * 1.6);
    const portrait = window.innerWidth < window.innerHeight;
    carrierPos(_cp);
    // see carrier, mates, defenders and the goal: high above, behind the carrier
    const cx = _cp.x * 0.35, midZ = (_cp.z + GOAL_Z) / 2;
    const H = portrait ? 16.5 : 11.5, D = portrait ? 13.5 : 11;
    _v.set(cx, H, _cp.z + D);           // attack camera spot
    _v2.set(cx * 0.7, 0, midZ - 2);     // look between carrier and goal
    if (S.phase === 'togoal') {         // slide down to the shot camera as the shooter runs
      const e = S.camT * S.camT * (3 - 2 * S.camT);
      _v.lerpVectors(_v, CAM_POS, e); _v2.lerpVectors(_v2, CAM_LOOK, e);
    }
    const k = Math.min(1, dt * 4);
    camera.position.lerp(_v, k);
    S.lookX = _v2.x; S.lookZ = _v2.z;
    camera.lookAt(_v2);
  }

  // ---------- overlay: the two soft yellow V lines and the circle under the best mate ----------
  function project(out, x, y, z) {
    _v3.set(x, y, z).project(camera);
    out.x = (_v3.x * 0.5 + 0.5) * window.innerWidth;
    out.y = (-_v3.y * 0.5 + 0.5) * window.innerHeight;
    return out;
  }
  const _pa = { x: 0, y: 0 }, _pb = { x: 0, y: 0 }, _pc = { x: 0, y: 0 };
  function overlay(g, dpr, swipePts) {
    if (!S.active || (S.phase !== 'await' && S.phase !== 'atkpass')) return;
    carrierPos(_cp);
    g.save(); g.scale(dpr, dpr);
    if (S.phase === 'await') {
      // the V: two soft yellow lines, 50 degrees each side of forward
      g.strokeStyle = 'rgba(255,210,63,0.75)'; g.lineWidth = 3; g.setLineDash([9, 9]); g.lineCap = 'round';
      for (const a of [-50 * Math.PI / 180, 50 * Math.PI / 180]) {
        const dx = Math.sin(a), dz = -Math.cos(a);
        project(_pa, _cp.x, 0.6, _cp.z);
        project(_pb, _cp.x + dx * 11, 0.6, _cp.z + dz * 11);
        g.beginPath(); g.moveTo(_pa.x, _pa.y); g.lineTo(_pb.x, _pb.y); g.stroke();
      }
      g.setLineDash([]);
      // the circle under the mate nearest the current swipe direction
      if (swipePts && swipePts.length > 1) {
        const res = computePass(swipePts, window.innerWidth, window.innerHeight, basisNow(), _cp, S.mates.map((m) => ({ x: m.p ? m.p.root.position.x : m.home.x, z: m.p ? m.p.root.position.z : m.home.z })));
        S.best = res.ok ? res.mate : -1;
      } else S.best = -1;
      if (S.best >= 0) {
        const m = S.mates[S.best], mp = m.p ? m.p.root.position : m.home;
        project(_pa, mp.x, 0.05, mp.z);
        project(_pb, mp.x + 0.8, 0.05, mp.z);
        const r = Math.max(10, Math.hypot(_pb.x - _pa.x, _pb.y - _pa.y));
        g.strokeStyle = '#7dff8a'; g.lineWidth = 4; g.beginPath(); g.arc(_pa.x, _pa.y, r, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(20,35,63,0.8)'; g.lineWidth = 1.5; g.beginPath(); g.arc(_pa.x, _pa.y, r + 3, 0, Math.PI * 2); g.stroke();
      }
    }
    g.restore();
  }

  return {
    start, stop, fixed, update, cam, cameraOverride, overlay, handleSwipe, kickRunup, setCurveGain,
    active: () => S.active,
    awaiting: () => S.active && S.phase === 'await',
    shooting: () => S.active && S.phase === 'shoot',
    allows: (scored) => {   // a level that asks for a curved pass wants at least one before the goal
      if (!S.active || !scored) return true;
      if (S.level.attack.curvePass && !S.didCurve) { say('لازم تمريرة ملفوفة حول المدافع أولاً!', true); return false; }
      return true;
    },
    onReset() {   // main's resetBall: re-arm the attack while the level is still running
      if (!S.active) return;
      if (S.phase === 'shoot' || S.phase === 'cutdown') beginAttempt();
    },
    _state: S,   // for the test drivers
  };
}
