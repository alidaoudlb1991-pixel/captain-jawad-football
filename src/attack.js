// Round 16: attack mode (وضع الهجمة). Team play on the usual pitch: a high wide camera sees the
// ball carrier, his mates (the friends, names overhead), the defenders and the goal.
// Round 18 (B): any carrier shoots ANYTIME - there is no forced pass ladder and no lineup phase.
// The drag itself decides: a mate really on the drag line (small tolerance) gets a foot pass,
// a drag toward the goal is a shot (aim.js untouched, the usual kick), any other drag is a space
// pass along the drag line that the nearest free attacker runs onto. The pass follows the finger,
// never a snap to the mate (Ali). A lost attack (intercepted pass or a defender reaching the
// carrier) only shows the coach's kind message and restarts the attack - no punishment.
// Round 18 (C): mates patrol short paths ahead and wave for the ball, defenders keep moving
// (the presser only walks in after a short grace), the keeper slides on his line and steps out
// (attack mode only, levels 1-30 untouched), the carrier jogs lightly in place.
// Round 21: the shot arrow - the same drag arrow bends a little with the drag's curve on a goal drag
// (stronger when the drag is angled) and snaps onto the golden star, which glows. Nothing else moved.
// Round 22 (Ali's aiming report, his phone tests 1-4): an attack shot now lands where the ARROW HEAD
// points on the goal line (targetOverride into computeShotFrom) - before, the shot solved an absolute
// goal-line x from the finger angle alone and a shot from a wide mate drifted to the far side. When the
// arrow is snapped to the golden star, the override is the star's x, so the ball goes exactly there.
// Classic levels 1-30 use the untouched computeShot branch.
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { createPlayer, applyPose } from './players.js';
import { computePass, setCurveGain, camBasis } from './aimAttack.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

// where the attack starts by default (Round 18: midfield, not the box) and where mates stand (pitch meters, goal at z=-30)
// levels.json can give each attack level its own `start` {x,z} for the ball carrier (wing, box edge, ...)
const DEFAULT_START = { x: 0, z: 5 };
// Round 18 (Ali): spaces widened - mates stand wider apart and defenders spread out, so there is
// open room for passes and runs (the exact meters are estimates, Ali to judge)
const MATE_SPOTS = {
  1: [{ x: 4.5, z: -18.5 }],
  2: [{ x: -4.6, z: -17 }, { x: 4.6, z: -22 }],
  3: [{ x: -5.4, z: -16.5 }, { x: 0, z: -21 }, { x: 5.4, z: -24 }],
};
const PRESS_SPOTS = [{ x: -4, z: -16 }, { x: 4.2, z: -15 }, { x: -2, z: -20 }];
// Round 18 (B): what a drag means (estimates, Ali to judge)
const PASS_SNAP_DEG = 14;    // a mate within this angle of the drag line gets a foot pass
const SHOT_CONE_DEG = 26;    // a drag this close to the goal direction is a shot
const MAX_PASSES = 6;        // after six passes the only way on is a shot
const SPACE_MIN = 7, SPACE_MAX = 20;   // space pass depth along the drag
const PRESS_GRACE = 3;       // seconds before the presser starts walking at the carrier
const MATE_JOG = 2;          // mates patrol at about 2 m/s
const CHASE_SPEED = 5.2;     // the receiver sprints onto a space pass at about 5 m/s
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

  const S = { active: false, phase: 'idle', level: null, carrier: 'hero', mates: [], defs: [], receiver: -1, passes: 0, cutT: 0, didCurve: false, camT: 1, shotReady: false, swipe: null, best: -1, kickT: -1, waitRetry: 0, awaitT: 0, spaceTarget: null, spacePass: false };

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

  // ---------- Rounds 20+21: the pass & shot arrow. ONE flat strip just above the pitch, its vertices
  // updated per frame while the child drags. Thin and nearly see-through at the feet, wide and solid
  // yellow at the head, with a triangular head. A pass arrow flies straight (Round 20). A drag at the
  // goal is the SHOT arrow (Round 21): it bends a little with the drag's own curve (a touch more when
  // the drag is angled), and when its head comes near the golden star it snaps onto it and the star
  // glows. Snaps onto a teammate on the drag line (small pulse); turns pale orange when the line runs
  // through a defender. Classic levels never see it (it lives in the attack group).
  const ARROW_Y = 0.06, ARROW_YELLOW = 0xffe600, ARROW_WARN = 0xffc07a, ARROW_GUARD = 0.8;   // warn radius = estimate, Ali to judge
  const ARROW_BEND = 0.22, ARROW_BEND_MAX = 3.2, ARROW_BEND_ANGLED = 1.3, ARROW_ANGLED_DEG = 8, STAR_SNAP = 1.4;   // curve strength / bulge cap / angled boost / angled from / star reach = estimates, Ali to judge
  const STAR_G = { x: 2.3, y: 1.25 };   // the golden star sits here in attack mode (see s2.setStarTarget below)
  const arrowTex = (() => {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 128, 0, 0);   // v=0 (tail) -> v=1 (head)
    gr.addColorStop(0, 'rgba(255,255,255,0.10)');
    gr.addColorStop(0.6, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    return new THREE.CanvasTexture(c);
  })();
  // a segmented strip so the shot arrow can bend: 9 shaft rings up to the head base at t=0.72,
  // then the wide head base and the tip. Positions are rewritten per frame in pitch (world) meters.
  const ARROW_T = [0, 0.09, 0.18, 0.27, 0.36, 0.45, 0.54, 0.63, 0.72, 0.72, 1];
  const ARROW_HALF_W = (i) => i === 9 ? 0.39 : i === 10 ? 0 : 0.09 + (0.26 - 0.09) * (ARROW_T[i] / 0.72);   // head base = 1.5x the shaft
  const arrow = (() => {
    const n = ARROW_T.length;
    const pos = new Float32Array(n * 2 * 3);
    const uv = new Float32Array(n * 2 * 2);
    for (let i = 0; i < n; i++) { uv[i * 4] = 0; uv[i * 4 + 1] = ARROW_T[i]; uv[i * 4 + 2] = 1; uv[i * 4 + 3] = ARROW_T[i]; }
    const idx = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ map: arrowTex, color: ARROW_YELLOW, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m);
    mesh.renderOrder = 999; mesh.frustumCulled = false; mesh.visible = false;
    group.add(mesh);
    return mesh;
  })();
  // the star's glow ring (Round 21): shows and breathes only while the shot arrow sits on the star
  const glow = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false }));
  glow.renderOrder = 998; glow.position.set(STAR_G.x, STAR_G.y, GOAL_Z - 0.04); glow.visible = false; group.add(glow);
  function defenderOnLine(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz;
    for (const d of S.defs) {
      const p = d.body ? d.body.position : (d.p ? d.p.root.position : null);
      if (!p) continue;
      let t = L2 ? ((p.x - x0) * dx + (p.z - z0) * dz) / L2 : 0;
      t = clamp(t, 0, 1);
      if (Math.hypot(p.x - (x0 + dx * t), p.z - (z0 + dz * t)) < ARROW_GUARD) return true;
    }
    return false;
  }
  function updateArrow(swipePts) {
    if (!S.active || S.phase !== 'await' || !swipePts || swipePts.length < 2) { S.arrowWhy = 'off:' + S.phase + ':' + (swipePts ? swipePts.length : 'null'); arrow.visible = false; glow.visible = false; return; }
    carrierPos(_cp);
    const res = computePass(swipePts, window.innerWidth, window.innerHeight, basisNow(), _cp, S.mates.map((m) => ({ x: m.p ? m.p.root.position.x : m.home.x, z: m.p ? m.p.root.position.z : m.home.z })));
    if (!res.ok) { S.arrowWhy = 'nok:' + res.reason; arrow.visible = false; glow.visible = false; return; }
    // the head reaches the point the ball will go to (the same rules handleSwipe will apply on release)
    let end, snap = false, shot = false, goalDeg = 181;
    if (res.mate >= 0 && res.mateDeg <= PASS_SNAP_DEG) {
      const m = S.mates[res.mate], mp = m.p ? m.p.root.position : m.home;
      end = { x: mp.x, z: mp.z }; snap = true;
    } else {
      const goalL = Math.hypot(-_cp.x, GOAL_Z - _cp.z) || 1;
      goalDeg = Math.acos(clamp((res.dirX * -_cp.x + res.dirZ * (GOAL_Z - _cp.z)) / goalL, -1, 1)) * 180 / Math.PI;
      if (goalDeg > SHOT_CONE_DEG) {
        const d = clamp(res.pitchLen * 1.15, SPACE_MIN, SPACE_MAX);
        end = { x: clamp(_cp.x + res.dirX * d, -9, 9), z: clamp(_cp.z + res.dirZ * d, GOAL_Z + 3, 6) };
      } else {
        shot = true;
        // a shot is going to the goal, so its arrow reaches the goal mouth (not just the drag length) -
        // that is also what lets the head touch the golden star from midfield (Round 21)
        const d = res.dirZ < -0.05 ? clamp((GOAL_Z - _cp.z) / res.dirZ, 2, 40) : Math.min(res.pitchLen, 26);
        end = { x: _cp.x + res.dirX * d, z: _cp.z + res.dirZ * d };
      }
    }
    // Round 21: a shot whose line passes near the golden star snaps onto it, and the star glows
    let star = false;
    if (shot) {
      const dx0 = end.x - _cp.x, dz0 = end.z - _cp.z, L2 = dx0 * dx0 + dz0 * dz0;
      let t = L2 ? ((STAR_G.x - _cp.x) * dx0 + (GOAL_Z - 0.05 - _cp.z) * dz0) / L2 : 0;
      t = clamp(t, 0, 1);
      if (Math.hypot(STAR_G.x - (_cp.x + dx0 * t), GOAL_Z - 0.05 - (_cp.z + dz0 * t)) < STAR_SNAP) { end = { x: STAR_G.x, z: GOAL_Z - 0.05 }; star = true; }
    }
    const dx = end.x - _cp.x, dz = end.z - _cp.z, len = Math.hypot(dx, dz);
    if (len < 0.8) { S.arrowWhy = 'short'; arrow.visible = false; glow.visible = false; return; }
    S.arrowWhy = star ? 'star' : snap ? 'snap' : 'free';
    // Round 21: the shot arrow bends a little with the drag's own curve, a touch more on angled drags
    let bend = shot ? res.curve * len * ARROW_BEND * (goalDeg > ARROW_ANGLED_DEG ? ARROW_BEND_ANGLED : 1) : 0;
    bend = clamp(bend, -ARROW_BEND_MAX, ARROW_BEND_MAX);   // a slight curve, never a boomerang (Ali)
    const cxm = (_cp.x + end.x) / 2 - (dz / len) * bend, czm = (_cp.z + end.z) / 2 + (dx / len) * bend;   // bezier control, right of travel
    const pulse = (snap || star) ? 1 + 0.09 * Math.sin(state.t * 8) : 1;   // a gentle breathe when snapped to a mate or the star
    const P = arrow.geometry.attributes.position.array;
    for (let i = 0; i < ARROW_T.length; i++) {
      const t = ARROW_T[i], mt = 1 - t, w = ARROW_HALF_W(i) * pulse;
      const px = mt * mt * _cp.x + 2 * mt * t * cxm + t * t * end.x;
      const pz = mt * mt * _cp.z + 2 * mt * t * czm + t * t * end.z;
      let tx = 2 * mt * (cxm - _cp.x) + 2 * t * (end.x - cxm), tz = 2 * mt * (czm - _cp.z) + 2 * t * (end.z - czm);
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      const ox = -tz * w, oz = tx * w;
      P[i * 6] = px - ox; P[i * 6 + 1] = ARROW_Y; P[i * 6 + 2] = pz - oz;
      P[i * 6 + 3] = px + ox; P[i * 6 + 4] = ARROW_Y; P[i * 6 + 5] = pz + oz;
    }
    arrow.geometry.attributes.position.needsUpdate = true;
    arrow.material.color.setHex(defenderOnLine(_cp.x, _cp.z, end.x, end.z) ? ARROW_WARN : ARROW_YELLOW);
    arrow.visible = true;
    glow.visible = star;
    if (star) { const gp = Math.sin(state.t * 7); glow.scale.set(1 + 0.12 * gp, 1 + 0.12 * gp, 1); glow.material.opacity = 0.55 + 0.35 * gp; }
    S.arrowStart = { x: _cp.x, z: _cp.z }; S.arrowEnd = end; S.arrowLen = len; S.arrowPulse = pulse; S.arrowBend = bend; S.arrowStar = star;   // for the test drivers
  }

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
      else if (kind === 'block') { const m = S.mates[0]; home = { x: m.home.x * 0.55, z: S.start.z + (m.home.z - S.start.z) * 0.55 }; }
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
    if (S.needHeroPlace && s2.hero.p) { S.needHeroPlace = false; if (S.carrier === 'hero') { place(s2.hero.p, S.start.x, S.start.z, Math.PI); } }
    S.mates.forEach((m, i) => { if (!m.p) { m.p = m.hero ? s2.hero.p : makeFriend(m.name, i); if (m.p && !m.hero) place(m.p, m.home.x, m.home.z); } });
    S.defs.forEach((d, i) => { if (!d.p) { d.p = makeDef(i); if (d.p) place(d.p, d.body.position.x, d.body.position.z); } });
  }

  function beginAttempt() {
    const hero = s2.hero.p;
    S.carrier = 'hero'; S.receiver = -1; S.passes = 0; S.cutT = 0; S.didCurve = false; S.kickT = -1; S.shotReady = false; S.swipe = null; S.best = -1;
    S.awaitT = 0; S.spaceTarget = null; S.spacePass = false;
    if (hero) { place(hero, S.start.x, S.start.z, Math.PI); hero.pose = { kick: null }; }
    else S.needHeroPlace = true;   // assets still loading: place him the moment his model arrives (fixed() checks)
    S.mates.forEach((m) => { if (!m.hero) place(m.p, m.home.x, m.home.z); if (m.p) { m.p.actions.Jog_Fwd_Loop.stop(); m.p.actions.Idle_Loop.reset().play(); } m.speed = 0; m.wp = 0; m.waveT = 3 + Math.random() * 4; m.wave = 0; m.waveOn = 0; });   // the hero starts at the carrier spot even when he is also listed as a mate
    S.defs.forEach((d) => { place(d.p, d.home.x, d.home.z); d.body.position.set(d.home.x, 0.9, d.home.z); d.body.velocity.setZero(); });
    ball.position.set(S.start.x, 0.14, S.start.z + 0.42);
    ball.velocity.setZero(); ball.angularVelocity.setZero(); ball.quaternion.set(0, 0, 0, 1);
    state.phase = 'atkidle'; state.pending = null; state.scored = false;
    S.phase = 'await'; S.camT = 0;
  }

  function start(level) {
    S.shotTargetX = null;
    S.level = level; S.active = true; group.visible = true;
    S.start = (level.start && typeof level.start.x === 'number' && typeof level.start.z === 'number') ? { x: level.start.x, z: level.start.z } : { x: DEFAULT_START.x, z: DEFAULT_START.z };   // Round 18
    s2.configure({ keeper: level.keeper || 1, wall: 0, cones: false });
    s2.setAttackMove(true);   // Round 18 (C): the keeper slides on his line and steps out - attack mode only
    s2.setStarTarget(true, 2.3);   // star sits in the right corner in attack mode (estimate, Ali to judge) - the keeper no longer stands on it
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
    s2.setAttackMove(false);
    s2.setStarTarget(false);
    if (state.phase === 'atkidle' || state.phase === 'atkpass') state.phase = 'ready';
  }

  // ---------- a lost attack: kind message, counted attempt, restart. No punishment. ----------
  function cut(why) {
    if (S.phase === 'cutdown') return;
    S.phase = 'cutdown'; S.cutT = 1.1;
    ball.velocity.setZero(); ball.angularVelocity.setZero();
    // Round 18 fix: a lost ball says so honestly - no phantom defender when nobody touched it
    say(why === 'tackle' ? 'المدافع لمس حامل الكرة! حاول مرة ثانية يا بطل!' : why === 'intercept' ? 'قطعها المدافع! حاول مرة ثانية يا بطل!' : 'ضاعت الكرة! حاول مرة ثانية يا بطل!', true);
    sfx('save');
    levels.countAttempt();
  }

  // ---------- pass launch (called from main's kick() via handleSwipe) ----------
  function basisNow() {
    const fovDeg = camera.fov;
    return camBasis({ pos: [camera.position.x, camera.position.y, camera.position.z], look: [S.lookX || 0, 0, S.lookZ || -22], fovDeg, zoom: 1, W: window.innerWidth, H: window.innerHeight });
  }
  function carrierPos(out) {
    if (S.carrier === 'hero') { const h = s2.hero.p; out.x = h ? h.root.position.x : S.start.x; out.z = h ? h.root.position.z : S.start.z; }
    else { const m = S.mates[S.carrier]; out.x = m.p ? m.p.root.position.x : m.home.x; out.z = m.p ? m.p.root.position.z : m.home.z; }
    return out;
  }
  const _cp = { x: 0, z: 0 };
  // ---------- the drag decides: foot pass, space pass, or shot (Round 18 B, Ali's rules) ----------
  function handleSwipe(pts) {
    if (!S.active || S.phase !== 'await') return false;
    carrierPos(_cp);
    const mpos = S.mates.map((m, i) => (i === S.carrier ? null : ({ x: m.p ? m.p.root.position.x : m.home.x, z: m.p ? m.p.root.position.z : m.home.z })));
    const list = mpos.filter(Boolean);
    const res = computePass(pts, window.innerWidth, window.innerHeight, basisNow(), _cp, list);
    if (!res.ok) {
      say('اسحب أطول على أرض الملعب!', true);
      return true;
    }
    // 1) a mate really on the drag line (small tolerance) = foot pass; 2) a drag at the goal = shot;
    // 3) anything else = a space pass along the drag that the nearest free attacker runs onto
    const goalL = Math.hypot(-_cp.x, GOAL_Z - _cp.z) || 1;
    const goalDeg = Math.acos(clamp((res.dirX * -_cp.x + res.dirZ * (GOAL_Z - _cp.z)) / goalL, -1, 1)) * 180 / Math.PI;
    const footPass = res.mate >= 0 && res.mateDeg <= PASS_SNAP_DEG;
    const wantShot = !footPass && goalDeg <= SHOT_CONE_DEG;
    if (wantShot) {
      // Round 22: the ball goes where the ARROW HEAD points (updateArrow uses this same geometry): the drag
      // line's x on the goal line, or the golden star's x when the line snaps onto it (STAR_SNAP, same rule).
      let tx = res.dirZ < -1e-4 ? _cp.x + res.dirX * (GOAL_Z - _cp.z) / res.dirZ : 0;
      {
        const dx0 = tx - _cp.x, dz0 = (GOAL_Z - 0.05) - _cp.z, L2 = dx0 * dx0 + dz0 * dz0;
        let t = L2 ? ((STAR_G.x - _cp.x) * dx0 + (GOAL_Z - 0.05 - _cp.z) * dz0) / L2 : 0;
        t = clamp(t, 0, 1);
        if (Math.hypot(STAR_G.x - (_cp.x + dx0 * t), GOAL_Z - 0.05 - (_cp.z + dz0 * t)) < STAR_SNAP) tx = STAR_G.x;
      }
      S.shotTargetX = tx; S.shotTargetStar = tx === STAR_G.x;
      S.phase = 'shoot';   // the shot happens from where the carrier stands - main's kick() takes it from here
      ball.position.set(_cp.x, 0.14, _cp.z - 0.42); ball.velocity.setZero(); ball.angularVelocity.setZero();   // goal-side launch spot (Round 19)
      return false;
    }
    if (S.passes >= MAX_PASSES) { say('ست تمريرات! سدّد الآن يا بطل!', true); return true; }
    let idx = -1;
    if (footPass) {
      for (let i = 0, j = 0; i < S.mates.length; i++) { if (i === S.carrier) continue; if (j === res.mate) { idx = i; break; } j++; }
    } else {
      const d = clamp(res.pitchLen * 1.15, SPACE_MIN, SPACE_MAX);
      S.spaceTarget = { x: clamp(_cp.x + res.dirX * d, -9, 9), z: clamp(_cp.z + res.dirZ * d, GOAL_Z + 3, 6) };
      let bestT = 1e9;
      for (let i = 0; i < S.mates.length; i++) {
        if (i === S.carrier) continue;
        const t = Math.hypot(mpos[i].x - S.spaceTarget.x, mpos[i].z - S.spaceTarget.z) / CHASE_SPEED;
        if (t < bestT) { bestT = t; idx = i; }
      }
      if (idx < 0) { say('ما في زميل بالمساحة! مرّر نحو زميلك!', true); return true; }
    }
    S.receiver = idx; S.passes++; S.passT = 0; S.spacePass = !footPass;
    if (Math.abs(res.curve) > 0.35) S.didCurve = true;
    const rm0 = S.mates[idx], rp0 = rm0.p ? rm0.p.root.position : rm0.home;
    const tgt = footPass ? { x: rp0.x, z: rp0.z } : S.spaceTarget;
    const dist0 = Math.hypot(tgt.x - _cp.x, tgt.z - _cp.z);
    S.passDist = dist0;   // the receive window scales with how far the pass travels
    // the pass flies along the DRAG line itself (Ali) - no snap to the mate, he adjusts his run to meet it
    const spd = footPass ? Math.min(res.speed, dist0 * 1.5 + 3.5) : clamp(dist0 * 1.1 + 2, 7, 12);   // a through ball rolls, it does not rocket (estimate, Ali to judge)
    ball.position.set(_cp.x, 0.14, _cp.z);
    ball.velocity.set(res.dirX * spd * Math.cos(res.loft), spd * Math.sin(res.loft), res.dirZ * spd * Math.cos(res.loft));
    ball.angularVelocity.set(0, res.spinY, 0);
    S.phase = 'atkpass'; state.phase = 'atkpass'; state.squash = 0.7;
    sfx('kick');
    // the receiver runs to meet the ball (foot pass) or sprints onto the open spot (space pass)
    const rm = S.mates[idx];
    if (rm.p) { rm.p.actions.Idle_Loop.stop(); rm.p.actions.Jog_Fwd_Loop.reset().play(); rm.p.actions.Jog_Fwd_Loop.timeScale = 1; }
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
    // a shot swipe that the shot math rejected leaves S.phase='shoot' with no launch - fall back to waiting
    if (S.phase === 'shoot' && state.phase === 'atkidle') {
      S.shotT = (S.shotT || 0) + dt;
      if (S.shotT > 0.6) { S.phase = 'await'; S.shotT = 0; }
    } else S.shotT = 0;
    // the ball stays glued to the carrier's feet while waiting for the swipe
    if (S.phase === 'await') {
      S.awaitT += dt;
      carrierPos(_cp);
      ball.position.set(_cp.x, 0.14, _cp.z + 0.42);
      ball.velocity.setZero(); ball.angularVelocity.setZero();
      // Round 18 (C): the carrier jogs lightly in place with a slight sway - he never leaves the shot spot
      const cp0 = S.carrier === 'hero' ? hero : (S.mates[S.carrier] && S.mates[S.carrier].p);
      if (cp0) {
        if (!cp0.actions.Jog_Fwd_Loop.isRunning()) { cp0.actions.Idle_Loop.stop(); cp0.actions.Jog_Fwd_Loop.reset().play(); cp0.actions.Jog_Fwd_Loop.timeScale = 0.7; }
        cp0.root.rotation.y = Math.atan2(-cp0.root.position.x, GOAL_Z - cp0.root.position.z) + Math.sin(state.t * 1.6) * 0.05;
      }
    }
    // defenders: everyone keeps moving (Round 18 C). The presser waits out a short grace, then walks
    // slowly at the carrier - his touch restarts the attempt. Markers follow their mate, blockers sway.
    const pressSpd = PRESS_SPEED[S.level.world] || 1;
    S.defs.forEach((d) => {
      const px = d.body.position.x, pz = d.body.position.z;
      let tx = d.home.x, tz = d.home.z;
      if (d.kind === 'press' && (S.phase === 'await' || S.phase === 'atkpass')) {
        if (S.awaitT > PRESS_GRACE) { carrierPos(_cp); tx = _cp.x; tz = _cp.z; }
        else { tx = d.home.x + Math.sin(state.t * 0.8 + d.sway) * 0.8; tz = d.home.z + Math.cos(state.t * 0.6 + d.sway) * 0.6; }   // grace: he shifts on his spot
      }
      if (d.kind === 'mark' && d.markIdx >= 0) { const m = S.mates[d.markIdx]; const mp = m.p ? m.p.root.position : m.home; tx = mp.x + (mp.x >= 0 ? 1 : -1) * 1.2; tz = mp.z + (MARK_DIST[S.level.world] || 1.6) * 0.6; }   // mark from the front-SIDE so the straight pass lane to the mate is open (estimate, Ali to judge)
      if (d.kind === 'block') { tx = d.home.x + Math.sin(state.t * 0.8 + d.sway) * 0.4; tz = d.home.z; }
      // Round 19 fix: while the shooter lines up (and during the kick + flight) every defender stops and
      // keeps 2.2 m off the ball. Before this, a marker/presser walking home stood right in the launch lane
      // and the shot bounced off him the wrong way - Ali's "mirrored" shots were deflections, not aim.
      if (S.phase === 'shoot' || state.phase === 'kicking' || state.phase === 'flying') {
        const bx = ball.position.x, bz = ball.position.z;
        const dxb = px - bx, dzb = pz - bz, dlb = Math.hypot(dxb, dzb);
        if (dlb < 2.2) { const f = 2.2 / (dlb || 1); tx = bx + dxb * f; tz = bz + dzb * f; } else { tx = px; tz = pz; }
      }
      const dx = tx - px, dz = tz - pz, dl = Math.hypot(dx, dz);
      const spd = d.kind === 'press' && S.awaitT > PRESS_GRACE ? pressSpd : 1.6;
      let vx = 0, vz = 0;
      if (dl > 0.25) { vx = dx / dl * Math.min(spd, dl * 3); vz = dz / dl * Math.min(spd, dl * 3); }
      d.body.velocity.set(vx, 0, vz);
      d.body.position.x += vx * dt; d.body.position.z += vz * dt;
      if (d.p) {
        d.p.root.position.x = d.body.position.x; d.p.root.position.z = d.body.position.z;
        if (Math.abs(vx) + Math.abs(vz) > 0.1) {
          d.p.root.rotation.y = Math.atan2(vx, vz);
          if (!d.p.actions.Jog_Fwd_Loop.isRunning()) { d.p.actions.Idle_Loop.stop(); d.p.actions.Jog_Fwd_Loop.reset().play(); d.p.actions.Jog_Fwd_Loop.timeScale = 0.8; }
        } else if (d.p.actions.Jog_Fwd_Loop.isRunning()) { d.p.actions.Jog_Fwd_Loop.stop(); d.p.actions.Idle_Loop.reset().play(); }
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
    // Round 18 (C): mates keep moving - short patrol paths ahead of their spots at ~2 m/s, random
    // phase per player, and a one-hand call for the ball (~1 s up, then down) every few seconds
    if (S.phase === 'await' || S.phase === 'atkpass') {
      S.mates.forEach((m, i) => {
        if (!m.p || i === S.carrier || m.hero) return;   // the carrier jogs in place; the hero's give-and-go run is below
        if (S.phase === 'atkpass' && S.receiver === i) return;   // the receiver is sprinting to the ball
        if (m.wp == null) { m.wp = 0; m.waveT = 3 + Math.random() * 4; m.wave = 0; }
        const side = i % 2 ? -1 : 1;
        const wx = m.home.x + (m.wp ? -1 : 1) * side * 1.4;
        const wz = m.home.z - (m.wp ? 3.6 : 1.2);
        const rp = m.p.root.position;
        const dx = wx - rp.x, dz = wz - rp.z, dl = Math.hypot(dx, dz);
        if (dl < 0.35) m.wp = 1 - m.wp;
        else {
          const sp = Math.min(MATE_JOG, dl * 3);
          rp.x += dx / dl * sp * dt; rp.z += dz / dl * sp * dt;
          m.p.root.rotation.y = Math.atan2(dx, dz);
          if (!m.p.actions.Jog_Fwd_Loop.isRunning()) { m.p.actions.Idle_Loop.stop(); m.p.actions.Jog_Fwd_Loop.reset().play(); m.p.actions.Jog_Fwd_Loop.timeScale = 0.75; }
        }
        m.blob.position.x = rp.x; m.blob.position.z = rp.z;
        // call for the ball: one hand up for about a second, then down (pose.wave eases in applyPose)
        m.waveT -= dt;
        if (m.waveT <= 0) { m.waveT = 5 + Math.random() * 4; m.waveOn = 1.0; }
        if (m.waveOn > 0) { m.waveOn -= dt; m.wave = Math.min(1, (m.wave || 0) + dt / 0.15); }
        else m.wave = Math.max(0, (m.wave || 0) - dt / 0.15);
        m.p.pose.wave = m.wave;
      });
    }
    // the give-and-go run: when جواد is listed as a mate and someone else has the ball,
    // the hero jogs forward to his spot so the return pass is a real forward option
    const hm = S.mates.find((m) => m.hero);
    if (hm && hm.p && S.carrier !== 'hero' && (S.phase === 'await' || S.phase === 'atkpass')) {
      const rp = hm.p.root.position;
      const dx = hm.home.x - rp.x, dz = hm.home.z - rp.z, dl = Math.hypot(dx, dz);
      if (dl > 0.3) {
        const sp = Math.min(4.2, dl * 3 + 0.8);
        rp.x += dx / dl * sp * dt; rp.z += dz / dl * sp * dt; hm.p.root.rotation.y = Math.atan2(dx, dz);
        if (!hm.p.actions.Jog_Fwd_Loop.isRunning()) { hm.p.actions.Idle_Loop.stop(); hm.p.actions.Jog_Fwd_Loop.reset().play(); hm.p.actions.Jog_Fwd_Loop.timeScale = 1; }
      } else if (hm.p.actions.Jog_Fwd_Loop.isRunning()) { hm.p.actions.Jog_Fwd_Loop.stop(); hm.p.actions.Idle_Loop.reset().play(); }
    }
    // receiver runs to meet the pass: straight at the ball for a foot pass, onto the open spot for a space pass
    if (S.phase === 'atkpass') { S.passT = (S.passT || 0) + dt; if (S.passT > 4) { cut('lost'); return; } }
    if (S.phase === 'atkpass' && S.receiver >= 0) {
      const m = S.mates[S.receiver];
      if (m.p) {
        const rp = m.p.root.position;
        const v0 = ball.velocity, vl0 = Math.hypot(v0.x, v0.z);
        let tx, tz;
        if (S.spacePass) {
          // space pass: the attacker runs ONTO the rolling ball - he aims where it will be, not where it is
          const bd = Math.hypot(ball.position.x - rp.x, ball.position.z - rp.z);
          const lead = Math.min(1.1, bd / CHASE_SPEED) * 0.85;
          tx = ball.position.x + v0.x * lead; tz = ball.position.z + v0.z * lead;
        } else { tx = ball.position.x; tz = ball.position.z; }   // foot pass: straight at the ball
        const dx = tx - rp.x, dz = tz - rp.z, dl = Math.hypot(dx, dz);
        if (dl > 0.2) { const sp = Math.min(CHASE_SPEED, dl * 4 + 1); rp.x += dx / dl * sp * dt; rp.z += dz / dl * sp * dt; m.p.root.rotation.y = Math.atan2(dx, dz); m.speed = sp; }
        m.blob.position.x = rp.x; m.blob.position.z = rp.z;
        const v = ball.velocity, vl = Math.hypot(v.x, v.z);
        const bdl = Math.hypot(ball.position.x - rp.x, ball.position.z - rp.z);
        // a long midfield pass arrives faster, so the catch window grows with pass distance (estimates)
        const pd = S.passDist || 0, vmax = 12 + pd * 0.3, rdist = RECEIVE_DIST + Math.min(1.3, pd * 0.06);
        if (bdl < 1.6 + pd * 0.08 && vl < vmax) { v.x *= 1 - 6 * dt; v.z *= 1 - 6 * dt; }   // control assist: the pass settles at his feet
        if (bdl < rdist && vl < vmax) {
          // controlled! the receiver is the new carrier and his name shows
          m.p.actions.Jog_Fwd_Loop.stop(); m.p.actions.Idle_Loop.reset().play();
          S.carrier = m.hero ? 'hero' : S.receiver; S.receiver = -1;   // a pass to جواد puts the hero himself back on the ball
          S.spacePass = false; S.spaceTarget = null;
          state.phase = 'atkidle'; S.phase = 'await'; S.awaitT = 0;
          ball.velocity.setZero(); ball.angularVelocity.setZero();
          sfx('kick');
        }
      }
      // a pass nobody got: slow ball, out of the pitch, or into the goal area - the attack restarts
      const v = ball.velocity, vl = Math.hypot(v.x, v.z);
      // space pass roll-out: grass drag brings the through ball to a stop soon after the target spot
      if (S.spacePass && S.spaceTarget && (ball.position.x - S.spaceTarget.x) * v.x + (ball.position.z - S.spaceTarget.z) * v.z > 0) { v.x *= 1 - 2.2 * dt; v.z *= 1 - 2.2 * dt; }
      // Round 18 fix: the back boundary moves with the attack's start point - attacks now begin at midfield,
      // so the old fixed -6 line (written when attacks began near the box) killed every midfield pass at once
      if ((vl < 0.9 && S.phase === 'atkpass' && !S.spacePass) || ball.position.z < GOAL_Z - 4 || Math.abs(ball.position.x) > 20 || ball.position.z > S.start.z + 4) cut('lost');   // a space pass keeps its chase alive until the 4 s cap - the runner needs time to arrive
    }
    // Round 18/19: from the shot decision to the launch the ball stays glued at the shooter's feet, GOAL side -
    // midfield-side glue spot put the ball where defenders press, and launches clipped them (Round 19)
    if (S.phase === 'shoot' && state.phase !== 'flying' && state.phase !== 'kicking' && state.phase !== 'done') {
      carrierPos(_cp);
      ball.position.set(_cp.x, 0.14, _cp.z - 0.42);
      ball.velocity.setZero(); ball.angularVelocity.setZero();
    }
  }
  // ---------- the shooter's kick for the shot (main's kick() asks for the wait time) ----------
  function kickRunup() {
    if (!S.active || S.phase !== 'shoot') return null;
    const shooter = S.carrier === 'hero' ? s2.hero.p : S.mates[S.carrier] && S.mates[S.carrier].p;
    if (!shooter) return 0;
    S.kickT = 0;   // he kicks from where he stands (Round 18: no run-up to the box)
    return 0.42;   // same contact time as the hero's usual kick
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

  // ---------- camera: Round 18 chase camera - 3.5-5 m high behind the ball carrier, looking at the
  // goal, gliding to a new carrier, and following the ball smoothly through the shot. The usual shot
  // camera of levels 1-30 is untouched (main only asks for this camera while attack mode is active).
  function cameraOverride() { return S.active && state.finalT <= 0; }
  function cam(dt) {
    const portrait = window.innerWidth < window.innerHeight;
    const flying = state.phase === 'flying' || state.phase === 'kicking' || state.phase === 'done';
    if (!flying) carrierPos(_cp);
    const fx = flying ? ball.position.x : _cp.x, fz = flying ? ball.position.z : _cp.z;
    const H = portrait ? 5 : 3.8, D = portrait ? 9 : 7.5;   // chase height and distance (estimates, Ali to judge)
    _v.set(fx * 0.6, H, fz + D);
    _v2.set(fx * 0.45, flying ? Math.max(0.6, ball.position.y * 0.5) : 0.7, Math.max(GOAL_Z + 2, fz - 13));
    const k = Math.min(1, dt * (flying ? 5 : 3.2));
    camera.position.lerp(_v, k);
    S.lookX = _v2.x; S.lookZ = _v2.z;
    camera.lookAt(_v2);
  }
  // where the attack shot is taken from, and the camera the child is looking through (for computeShotFrom)
  function shotOrigin() { return { x: ball.position.x, z: ball.position.z }; }   // the ball's real launch spot (glued goal-side of the shooter)
  function shotTargetX() { return typeof S.shotTargetX === 'number' ? S.shotTargetX : null; }   // Round 22: the arrow head's goal-line x for the pending shot (null = fall back to the old angle math)
  function shotCam() { return { pos: [camera.position.x, camera.position.y, camera.position.z], look: [S.lookX || 0, 0.7, S.lookZ || -22], fovDeg: camera.fov }; }

  // ---------- overlay: the two soft yellow V lines and the circle under the best mate ----------
  function project(out, x, y, z) {
    _v3.set(x, y, z).project(camera);
    out.x = (_v3.x * 0.5 + 0.5) * window.innerWidth;
    out.y = (-_v3.y * 0.5 + 0.5) * window.innerHeight;
    return out;
  }
  const _pa = { x: 0, y: 0 }, _pb = { x: 0, y: 0 }, _pc = { x: 0, y: 0 };
  function overlay(g, dpr, swipePts) {
    updateArrow(swipePts);   // the 3D pass arrow lives and dies with the drag (Round 20)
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
      // the circle under the mate only when he really sits on the drag line (foot pass candidate)
      if (swipePts && swipePts.length > 1) {
        const res = computePass(swipePts, window.innerWidth, window.innerHeight, basisNow(), _cp, S.mates.map((m) => ({ x: m.p ? m.p.root.position.x : m.home.x, z: m.p ? m.p.root.position.z : m.home.z })));
        S.best = res.ok && res.mate >= 0 && res.mateDeg <= PASS_SNAP_DEG ? res.mate : -1;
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
    start, stop, fixed, update, cam, cameraOverride, overlay, handleSwipe, kickRunup, setCurveGain, shotOrigin, shotCam, shotTargetX,
    active: () => S.active,
    awaiting: () => S.active && S.phase === 'await',
    shooting: () => S.active && S.phase === 'shoot',
    allows: (scored) => {   // a level that asks for a curved pass wants at least one before the goal
      if (!S.active || !scored) return true;
      if (S.level.attack.curvePass && !S.didCurve) { say('لازم تمريرة ملفوفة حول المدافع أولاً!', true); return false; }
      return true;
    },
    onReset() {   // main's resetBall: re-arm the attack while the level is still running
      // Round 18 fix: a reset mid-attack restarts the attack at its own start point in every phase -
      // before, a reset during 'await' left a half state (classic ball spot, 'ready' phase, hero at the old box spot)
      if (!S.active) return;
      beginAttempt();
    },
    _state: S,   // for the test drivers
    _arrow: arrow, _glow: glow,   // for the test drivers (Rounds 20+21)
  };
}
