// Step 2: the goalkeeper, the defensive wall, cones and corner targets, plus a small settings panel.
// Everything is built from simple shapes in code (no external files, no real players or clubs).
import { BOOST, landingPoint, landingPointFrom } from './aim.js';
import { shop } from './shop.js';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { COLORS } from './colors.js';
import { loadPlayerAssets, createPlayer, applyPose, setPlayerLook } from './players.js';

const KEEPER_Z = -29.3;
const WALL_Z = -21.5;
const WALL_X = -1.2;   // the wall covers the left side, like a real free kick, so the keeper stays visible
const LEVELS = [
  // 0 = no keeper. Slow to fast: how long he waits, how fast he dives, how wrong his guess can be.
  { name: 'إيقاف' },
  { name: 'بطيء', sway: 0.6, amp: 1.1, delay: 0.55, speed: 3.1, err: 1.75 },
  { name: 'عادي', sway: 0.95, amp: 1.6, delay: 0.35, speed: 4.8, err: 0.95 },
  { name: 'سريع', sway: 1.4, amp: 2.0, delay: 0.27, speed: 6.2, err: 0.65 },
];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function initStep2(ctx) {
  const { scene, world, ball, state, toon, withOutline, matBall, goal, GOAL_W, GOAL_H, endShot } = ctx;
  const settings = Object.assign({ keeper: 1, wall: 3, cones: false, stats: false }, JSON.parse(localStorage.getItem('cj_settings') || '{}'));
  if (settings.v !== 3) { settings.v = 3; settings.cones = false; }   // cones are off by default now (training only)
  const save = () => localStorage.setItem('cj_settings', JSON.stringify(settings));

  const add = (parent, geo, color, x = 0, y = 0, z = 0, outline = 0.03) => {
    const m = new THREE.Mesh(geo, toon(color));
    m.position.set(x, y, z); m.castShadow = true;
    if (outline) withOutline(m, outline);
    parent.add(m);
    return m;
  };
  // Round 15: soft contact shadows - a radial fade instead of a hard circle edge
  const blobTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.65, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const blob = (x, z, r) => {
    const b = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    b.rotation.x = -Math.PI / 2; b.position.set(x, 0.035, z);
    scene.add(b);
    return b;
  };

  // ---------- physics materials ----------
  const matKeeper = new CANNON.Material('keeper');
  const matObs = new CANNON.Material('obstacle');
  world.addContactMaterial(new CANNON.ContactMaterial(matBall, matKeeper, { restitution: 0.4, friction: 0.2 }));
  world.addContactMaterial(new CANNON.ContactMaterial(matBall, matObs, { restitution: 0.45, friction: 0.3 }));

  // ---------- the funny keeper ----------
  const keeper = new THREE.Group();
  const K = { torso: null, armL: null, armR: null, head: null };
  {
    const skin = COLORS.skin;
    add(keeper, new THREE.CylinderGeometry(0.17, 0.17, 0.6, 14), skin, -0.2, -0.75, 0);
    add(keeper, new THREE.CylinderGeometry(0.17, 0.17, 0.6, 14), skin, 0.2, -0.75, 0);
    add(keeper, new THREE.SphereGeometry(0.24, 14, 10), COLORS.ink, -0.2, -0.92, 0.1);
    add(keeper, new THREE.SphereGeometry(0.24, 14, 10), COLORS.ink, 0.2, -0.92, 0.1);
    K.torso = add(keeper, new THREE.CapsuleGeometry(0.44, 0.45, 6, 16), COLORS.pink, 0, 0.05, 0, 0.04);
    add(keeper, new THREE.CylinderGeometry(0.34, 0.3, 0.3, 16), COLORS.standDark, 0, -0.45, 0);
    K.head = new THREE.Group(); K.head.position.set(0, 0.98, 0); keeper.add(K.head);
    add(K.head, new THREE.SphereGeometry(0.42, 20, 16), skin, 0, 0, 0, 0.035);
    add(K.head, new THREE.SphereGeometry(0.46, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), COLORS.yellow, 0, 0.04, 0, 0.03);  // cap
    add(K.head, new THREE.CylinderGeometry(0.4, 0.4, 0.05, 16), COLORS.yellow, 0, 0.0, 0.3, 0).scale.set(1, 1, 0.6);
    for (const s of [-1, 1]) {
      add(K.head, new THREE.SphereGeometry(0.17, 14, 12), 0xffffff, s * 0.16, -0.02, 0.34, 0.02);
      add(K.head, new THREE.SphereGeometry(0.08, 10, 8), COLORS.ink, s * 0.16, -0.02, 0.5, 0);
      const brow = add(K.head, new THREE.BoxGeometry(0.22, 0.05, 0.05), COLORS.ink, s * 0.16, 0.2, 0.36, 0);
      brow.rotation.z = s * -0.25;
    }
    const mouth = add(K.head, new THREE.SphereGeometry(0.13, 12, 10), COLORS.ink, 0, -0.24, 0.36, 0);
    mouth.scale.set(1.5, 0.8, 0.5);
    const mk = (side) => {
      const g = new THREE.Group(); g.position.set(side * 0.45, 0.38, 0); keeper.add(g);
      add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.6, 12), COLORS.pink, 0.3, 0, 0).rotation.z = Math.PI / 2;
      add(g, new THREE.SphereGeometry(0.3, 14, 12), COLORS.yellow, 0.68, 0, 0, 0.035);
      g.scale.x = side;
      return g;
    };
    K.armL = mk(-1); K.armR = mk(1);
  }
  keeper.position.set(0, 1.05, KEEPER_Z); keeper.scale.setScalar(0.85);
  scene.add(keeper);
  const keeperBlob = blob(0, KEEPER_Z, 0.9);
  const heroBlob = blob(-1.5, -9.7, 0.7); heroBlob.visible = false;   // follows the hero once he exists
  const mateBlob = blob(3.6, -16, 0.6); mateBlob.visible = false;
  const kBody = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: matKeeper });
  // sized for a 1.75 m keeper: feet are 1.05 below the body centre, head top 0.7 above
  kBody.addShape(new CANNON.Box(new CANNON.Vec3(0.42, 0.88, 0.3)), new CANNON.Vec3(0, -0.17, 0));
  kBody.addShape(new CANNON.Sphere(0.3), new CANNON.Vec3(0, 0.5, 0));
  kBody.addShape(new CANNON.Sphere(0.3), new CANNON.Vec3(0.8, 0.2, 0));
  kBody.addShape(new CANNON.Sphere(0.3), new CANNON.Vec3(-0.8, 0.2, 0));
  kBody.position.set(0, 1.05, KEEPER_Z);
  let keeperIn = false, kExtra = 0;
  // chunk B helpers (used by mech.js): a giant keeper, and a wall that jumps or walks sideways
  function keeperSize(g) {
    kExtra = (g - 1) * 1.05;
    keeper.scale.setScalar(0.85 * g); kPivot.scale.setScalar(g);
    kBody.shapes.length = 0; kBody.shapeOffsets.length = 0; kBody.shapeOrientations.length = 0;
    kBody.addShape(new CANNON.Box(new CANNON.Vec3(0.42 * g, 0.88 * g, 0.3)), new CANNON.Vec3(0, -0.17 * g, 0));
    kBody.addShape(new CANNON.Sphere(0.3 * g), new CANNON.Vec3(0, 0.5 * g, 0));
    kBody.addShape(new CANNON.Sphere(0.3 * g), new CANNON.Vec3(0.8 * g, 0.2 * g, 0));
    kBody.addShape(new CANNON.Sphere(0.3 * g), new CANNON.Vec3(-0.8 * g, 0.2 * g, 0));
    kBody.updateBoundingRadius();
  }
  function wallMove(dx, dy) {
    obstacles.position.set(dx, dy, 0);
    obsBodies.forEach((b) => b.position.set(b._base.x + dx, b._base.y + dy, b._base.z));
  }

  // keeper brain
  const k = { x: 0, y: 1.05, tilt: 0, t: 0, dive: null, joy: 0, arms: 0.5, reachF: 0, out: 0 };
  // Round 18 (C): attack mode only - the keeper guards his line (slides with the ball, steps out when
  // the carrier closes in). attack.js flips this flag; levels 1-30 never turn it on, so their keeper
  // behaves exactly as before.
  let atkMove = false;
  const setAttackMove = (on) => { atkMove = !!on; };
  ball.addEventListener('collide', (e) => {
    if (e.body === kBody && state.phase === 'flying' && !state.saved) {
      state.saved = true; state.savedAt = state.shotTime; k.joy = 1;
      ctx.showMessage('الحارس صدّها!', true);
    }
  });

  // ---------- realistic players (loaded later; the simple cartoon ones stay as the fallback) ----------
  // Round 15: player rim light and outlines follow the quality level (look.js broadcasts cjquality)
  function applyPlayerLook() {
    const lv = window.__gfxLevel || 'high';
    setPlayerLook({ rim: lv === 'high' || lv === 'ultra' ? 0.32 : 0, outline: lv !== 'low' });   // rim strength is an estimate
  }
  window.addEventListener('cjquality', applyPlayerLook);
  applyPlayerLook();
  const real = { A: null, on: false, wall: [], keeper: null, hop: 0, mate: null };
  const MATE_KIT = { shirt: 0x2fa8ff, shirtTrim: 0xffffff, shorts: 0x14233f, shortsTrim: 0xffffff, socks: 0x2fa8ff, socksTrim: 0xffffff, boots: 0x111111, hair: 1, hairColor: 0x2a1a0e, light: true };
  // level 19: the teammate is a real player model. Returns true when it is used (the simple figure in mech.js is the fallback).
  function setMate(on) {
    if (!real.A || !real.on) { if (real.mate) real.mate.root.visible = false; mateBlob.visible = false; return false; }
    if (!real.mate) { real.mate = createPlayer(real.A, MATE_KIT); real.mate.pose = { armsUp: 0 }; real.mate.root.position.set(3.6, 0, -16); real.mate.root.rotation.y = Math.atan2(-3.6, 4); scene.add(real.mate.root); startPlayer(real.mate, 'Idle_Loop'); }
    real.mate.root.visible = !!on; mateBlob.visible = !!on; return !!on;
  }
  const kPivot = new THREE.Group(); kPivot.position.set(0, 1.05, KEEPER_Z); kPivot.visible = false; scene.add(kPivot);
  const KEEPER_KIT = { shirt: 0xff5fa2, shirtTrim: 0xffd23f, shorts: 0x2a2a2a, shortsTrim: 0xffd23f, socks: 0xff5fa2, socksTrim: 0xffd23f, boots: 0xffd23f, gloves: 0xffd23f, light: true, hair: 0, hairColor: 0x3a2412 };
  const WALL_KITS = [
    { shirt: 0x2f9be8, shirtTrim: 0xffffff, shorts: 0x14233f, shortsTrim: 0xffffff, socks: 0x2f9be8, socksTrim: 0xffffff, boots: 0x111111, hair: 0, hairColor: 0x1a1008 },
    { shirt: 0x2f9be8, shirtTrim: 0xffffff, shorts: 0x14233f, shortsTrim: 0xffffff, socks: 0x2f9be8, socksTrim: 0xffffff, boots: 0x111111, hair: 1, hairColor: 0x6b4423, light: true },
    { shirt: 0x2f9be8, shirtTrim: 0xffffff, shorts: 0x14233f, shortsTrim: 0xffffff, socks: 0x2f9be8, socksTrim: 0xffffff, boots: 0x111111, hair: 1, hairColor: 0x111111 },
    { shirt: 0x2f9be8, shirtTrim: 0xffffff, shorts: 0x14233f, shortsTrim: 0xffffff, socks: 0x2f9be8, socksTrim: 0xffffff, boots: 0x111111, hair: 0, hairColor: 0x3a2412, light: true },
    { shirt: 0x2f9be8, shirtTrim: 0xffffff, shorts: 0x14233f, shortsTrim: 0xffffff, socks: 0x2f9be8, socksTrim: 0xffffff, boots: 0x111111, hair: 1, hairColor: 0x222222 },
  ];
  const HERO_KIT_TRIAL = { shirt: 0xffc21a, shirtTrim: 0xff7a1a, shorts: 0xff7a1a, shortsTrim: 0xffc21a, socks: 0xffc21a, socksTrim: 0xff7a1a, boots: 0x111111, light: true, boy: true, headScale: 1.5, child: { s: 0.76, legs: 0.8, arms: 0.82, slimX: 0.7, slimZ: 0.78, legXZ: 0.86, nameY: 1.5 }, cartoonHead: { drop: 0.085, skin: 0xeabd98, eyeScale: 1.45, eyeX: 0.0365, eyeY: 1.7165, smile: 1, sweep: 0.03, lock: true }, armband: { r: 0.06, at: 0.4 }, fringe: false, hair: -1, hairColor: 0x0c0806, number: 10, numberColor: '#14233f', numberOutline: '#ffffff', name: 'كابتن جواد' };   // نجوم الشمس: sun yellow and orange   // cartoon-reference trial look, unused (Ali did not approve it). To bring it back: HERO_KIT = HERO_KIT_TRIAL
  const HERO_KIT = { shirt: 0xffc21a, shirtTrim: 0xff7a1a, shorts: 0xff7a1a, shortsTrim: 0xffc21a, socks: 0xffc21a, socksTrim: 0xff7a1a, boots: 0x111111, light: true, match: true, hair: 1, hairColor: 0x1a0f08, number: 10, numberColor: '#14233f', numberOutline: '#ffffff', name: 'كابتن جواد' };   // نجوم الشمس: sun yellow and orange
  const HERO_START = [-1.5, -9.7], HERO_PLANT = [-0.42, -11.55];   // where he waits, and where his planted foot lands beside the ball
  const hero = { p: null, t: -1 };
  const HERO_CONTACT = 0.42, HERO_END = 1.5;
  let celebN = 0;
  // goal: one of three happy moves (spin jump, arms crossed, bow). miss: a short sad slump, then back to normal
  function heroReact(scored) {
    if (!hero.p || !real.on) return;
    hero.cel = { t: 0, scored, type: scored ? (celebN++) % 4 : -1, z0: hero.p ? hero.p.root.position.z : 0 };   // Round 55: a 4th celebration (knee slide)
  }
  // Round 55: reactions to a goal or a save — the wall holds its head, the keeper slumps (conceded) or cheers
  // (saved), and two friends sprint to Jawad and jump beside him. Poses and short root moves only: light work.
  let reactT = -1, reactScored = false, cheerMates = null;
  const CHEER_KITS = [
    { shirt: 0x2fa8ff, shirtTrim: 0xffffff, shorts: 0x14233f, shortsTrim: 0xffffff, socks: 0x2fa8ff, socksTrim: 0xffffff, boots: 0x111111, hair: 1, hairColor: 0x2a1a0e, light: true },
    { shirt: 0xffd23f, shirtTrim: 0x14233f, shorts: 0x14233f, shortsTrim: 0xffd23f, socks: 0xffd23f, socksTrim: 0x14233f, boots: 0x111111, hair: 1, hairColor: 0x111111, light: true },
  ];
  function react(scored) {
    reactT = 0; reactScored = scored;
    if (!scored) { k.joy = 1; return; }   // a save: the keeper's existing happy hop
    if (real.A && real.on && !cheerMates) {
      cheerMates = CHEER_KITS.map((kit) => { const p = createPlayer(real.A, kit); p.pose = {}; p.root.visible = false; scene.add(p.root); startPlayer(p, 'Idle_Loop'); return p; });
    }
    if (cheerMates && hero.p) {
      const hx = hero.p.root.position.x, hz = hero.p.root.position.z;
      cheerMates.forEach((p, i) => {
        const side = i === 0 ? -1 : 1;
        p.root.visible = true;
        p.root.position.set(hx + side * 7, 0, hz + 1.5);
        p.cheerSide = side;
        p.actions.Idle_Loop.stop(); p.actions.Jog_Fwd_Loop.reset().play();
      });
    }
  }
  function reactUpdate(dt) {
    if (reactT < 0) return;
    reactT += dt;
    const env = Math.min(1, reactT / 0.45) * Math.min(1, Math.max(0, (2.7 - reactT) / 0.7));   // Round 18 fix: slower, smoother slump
    k.sad = reactScored ? env : 0;
    if (real.on) {
      for (const w of real.wall) w.pose.headHands = reactScored ? env : 0;
      if (real.keeper) { real.keeper.pose.slump = reactScored ? env * 0.4 : 0; real.keeper.pose.bow = reactScored ? env * 0.15 : 0; }   // Round 19: a gentle disappointed look, not a deep bend (Ali: robotic)
    }
    if (cheerMates && reactScored && hero.p) {
      const hx = hero.p.root.position.x, hz = hero.p.root.position.z;
      cheerMates.forEach((p) => {
        if (!p.root.visible) return;
        const side = p.cheerSide, tx = hx + side * 0.95, tz = hz;
        const dx = tx - p.root.position.x, dz = tz - p.root.position.z, d = Math.hypot(dx, dz);
        if (reactT < 1.4 && d > 0.15) { const f = Math.min(1, dt * 7); p.root.position.x += dx * f; p.root.position.z += dz * f; p.root.rotation.y = Math.atan2(dx, dz); }
        else {
          if (p.actions.Jog_Fwd_Loop.isRunning()) { p.actions.Jog_Fwd_Loop.stop(); p.actions.Idle_Loop.reset().play(); }
          const jt = Math.max(0, reactT - 1.2);
          p.root.position.y = Math.abs(Math.sin(jt * 5.5)) * 0.35 * env;
          p.pose.armsUp = env * 0.9;
          p.root.rotation.y = Math.PI;   // face the camera like the celebrating hero
        }
        p.mixer.update(dt); applyPose(p, p.pose);
      });
    }
    if (reactT > 3.0) {
      reactT = -1; k.sad = 0;
      if (real.on) { for (const w of real.wall) w.pose.headHands = 0; if (real.keeper) { real.keeper.pose.slump = 0; real.keeper.pose.bow = 0; } }
      if (cheerMates) cheerMates.forEach((p) => { p.root.visible = false; p.root.position.y = 0; p.pose.armsUp = 0; });
    }
  }
  function heroReset() {
    if (!hero.p) return; hero.t = -1; hero.cel = null; hero.p.pose = { kick: null };
    hero.p.root.position.set(HERO_START[0], 0, HERO_START[1]); hero.p.root.rotation.y = Math.PI - 0.15;
    hero.p.actions.Jog_Fwd_Loop.stop(); hero.p.actions.Idle_Loop.play(); hero.p.pose = { kick: null };
  }
  function heroKick() {
    if (!real.on || !hero.p || !hero.p.root.visible) return 0;
    hero.t = 0; hero.p.actions.Idle_Loop.stop(); hero.p.actions.Jog_Fwd_Loop.reset().play();
    return HERO_CONTACT;
  }
  function heroUpdate(dt) {
    const h = hero.p; if (!h) { heroBlob.visible = false; return; }
    h.root.visible = real.on;
    heroBlob.visible = real.on;
    heroBlob.position.x = h.root.position.x; heroBlob.position.z = h.root.position.z;
    if (hero.t >= 0) {
      hero.t += dt; const t = hero.t;
      const f = Math.min(1, t / (HERO_CONTACT - 0.06)), e = f * f * (3 - 2 * f);
      h.root.position.x = HERO_START[0] + (HERO_PLANT[0] - HERO_START[0]) * e;
      h.root.position.z = HERO_START[1] + (HERO_PLANT[1] - HERO_START[1]) * e;
      h.root.rotation.y = Math.PI - 0.15 * (1 - e);
      // leg: runs, swings back just before contact, then through the ball
      let k = null;
      if (t > HERO_CONTACT - 0.2) k = t < HERO_CONTACT - 0.06 ? -((t - (HERO_CONTACT - 0.2)) / 0.14) : t < HERO_CONTACT + 0.12 ? -1 + 2 * ((t - (HERO_CONTACT - 0.06)) / 0.18) : Math.max(0, 1 - (t - HERO_CONTACT - 0.12) / 0.5);
      h.pose.kick = k;
      if (t > HERO_CONTACT + 0.15 && h.actions.Jog_Fwd_Loop.isRunning()) { h.actions.Jog_Fwd_Loop.stop(); h.actions.Idle_Loop.play(); }
      if (t > HERO_END) h.pose.kick = null;
    }
    if (hero.cel) {
      const c = hero.cel; c.t += dt; const t = c.t;
      if (c.scored) {
        const dur = 2.2, f = Math.min(1, t / dur), env = Math.min(1, t / 0.2) * Math.min(1, (dur - t) / 0.3);
        h.pose.kick = null; h.pose.armsUp = 0; h.pose.cross = 0; h.pose.bow = 0;
        if (c.type === 0) { const u = Math.min(1, t / 0.9); h.root.position.y = Math.sin(Math.PI * u) * 0.55; h.root.rotation.y = Math.PI - 0.15 + u * Math.PI * 2; h.pose.armsUp = Math.max(0, Math.sin(Math.PI * Math.min(1, t / 1.3))) * 0.8; }
        else {   // types 1 and 2 turn to face the camera first, so the pose can be seen
          const turn = Math.min(1, t / 0.35), te = turn * turn * (3 - 2 * turn), back = Math.min(1, Math.max(0, (t - (dur - 0.35)) / 0.35));
          h.root.rotation.y = Math.PI * (1 - te + back);
          if (c.type === 1) { h.pose.cross = Math.max(0, env); h.root.position.y = Math.abs(Math.sin(t * 5)) * 0.06 * env; }
          else if (c.type === 3) {   // Round 55: knee slide — drop to the knees and slide toward the goal leaning back
            const u = Math.min(1, t / 0.55), e = u * u * (3 - 2 * u), settle = Math.min(1, Math.max(0, (t - 1.6) / 0.5));
            h.root.position.z = c.z0 - 1.5 * e * (1 - settle);
            h.root.position.y = -0.3 * e * (1 - settle);
            h.pose.kneel = e * (1 - settle); h.pose.armsUp = 0.9 * env; h.pose.bow = -0.35 * e * (1 - settle);
          }
          else { h.pose.bow = Math.max(0, Math.min(1, (t - 0.3) / 0.4) * Math.min(1, (dur - 0.35 - t) / 0.4)); }
        }
        if (t > dur) { h.root.position.y = 0; h.root.rotation.y = Math.PI; h.pose.armsUp = 0; h.pose.cross = 0; h.pose.bow = 0; h.pose.kneel = 0; hero.cel = null; }
      } else {
        const dur = 1.5; h.pose.slump = Math.min(1, t / 0.35) * Math.min(1, (dur - t) / 0.35);
        if (t > dur) { h.pose.slump = 0; hero.cel = null; }
      }
    }
    h.mixer.update(dt); applyPose(h, h.pose);
  }
  const wantReal = () => !!real.A && !/[?&]cartoon=1/.test(location.search);   // the hero and keeper stay real at every quality level; low quality only cuts shadows, smoothing and sharpness
  function startPlayer(p, anim) { const a = p.actions[anim]; a.play(); a.time = Math.random() * a.getClip().duration; }
  // the shirt he bought in the shop: colours only, the rest of the look stays the same
  function heroKit() {
    const sh = shop.equipped('shirts');
    if (!sh || sh.id === 's_sun') return HERO_KIT;
    const hex = (c) => parseInt(c.slice(1), 16);
    const lum = (c) => { const n = hex(c); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
    const dark = lum(sh.color) < 150;
    return Object.assign({}, HERO_KIT, { shirt: hex(sh.color), shirtTrim: hex(sh.trim), shorts: hex(sh.trim), shortsTrim: hex(sh.color), socks: hex(sh.color), socksTrim: hex(sh.trim), numberColor: dark ? '#ffffff' : '#14233f', numberOutline: dark ? '#14233f' : '#ffffff' });
  }
  function refreshHero() { if (!real.A || !hero.p) return; scene.remove(hero.p.root); hero.p = null; refreshReal(); }
  shop.listeners.push(refreshHero);
  function refreshReal() {
    const on = wantReal();
    if (on && !real.keeper) { real.keeper = createPlayer(real.A, KEEPER_KIT); real.keeper.root.position.y = -1.05; real.keeper.pose = { armsUp: 0 }; kPivot.add(real.keeper.root); startPlayer(real.keeper, 'Idle_Loop'); }
    if (on && !hero.p) { hero.p = createPlayer(real.A, heroKit()); hero.p.pose = { kick: null }; scene.add(hero.p.root); startPlayer(hero.p, 'Idle_Loop'); heroReset(); }
    real.on = on; apply();
  }
  // the loading screen (in index.html) stays until the real players are ready, so the cartoon ones never flash first
  const hideLoading = () => { if (window.__perf && window.__perf.loadMs == null) window.__perf.loadMs = performance.now(); const el = document.getElementById('loading'); if (el) { el.classList.add('gone'); setTimeout(() => el.remove(), 600); } };
  let loadingReal = false;
  function ensureReal() {
    if (real.A) { refreshReal(); return hideLoading(); }
    if (loadingReal) return;
    if (/[?&]cartoon=1/.test(location.search)) return hideLoading();
    loadingReal = true;
    const guard = setTimeout(hideLoading, 15000);   // slow network: show the cartoon players instead of waiting forever
    loadPlayerAssets(import.meta.env.BASE_URL + 'models/').then((A) => { real.A = A; refreshReal(); clearTimeout(guard); hideLoading(); }).catch((e) => { loadingReal = false; clearTimeout(guard); console.warn('players not loaded, using simple ones', e); hideLoading(); });
  }
  window.addEventListener('cjquality', ensureReal);
  ensureReal();

  // ---------- wall, cones, targets ----------
  const obstacles = new THREE.Group(); scene.add(obstacles);
  const obsBodies = [];
  const addObs = (body) => { body._base = body.position.clone(); world.addBody(body); obsBodies.push(body); };
  function clearObstacles() {
    while (obstacles.children.length) obstacles.remove(obstacles.children[0]);
    obsBodies.splice(0).forEach((b) => world.removeBody(b));
    blobs.splice(0).forEach((b) => scene.remove(b));
  }
  const blobs = [];
  function makePlayer(jersey) {
    const g = new THREE.Group();
    add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.7, 12), COLORS.skin, -0.17, 0.35, 0);
    add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.7, 12), COLORS.skin, 0.17, 0.35, 0);
    add(g, new THREE.CapsuleGeometry(0.34, 0.5, 6, 14), jersey, 0, 1.0, 0, 0.035);
    add(g, new THREE.SphereGeometry(0.31, 16, 12), COLORS.skin, 0, 1.68, 0, 0.03);
    add(g, new THREE.SphereGeometry(0.33, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), COLORS.trunk, 0, 1.72, -0.02, 0.025);
    for (const s of [-1, 1]) {
      add(g, new THREE.SphereGeometry(0.11, 10, 8), 0xffffff, s * 0.12, 1.7, 0.25, 0.015);
      add(g, new THREE.SphereGeometry(0.05, 8, 6), COLORS.ink, s * 0.12, 1.7, 0.34, 0);
      add(g, new THREE.SphereGeometry(0.13, 10, 8), COLORS.skin, s * 0.14, 0.95, 0.33, 0.02);  // hands guarding in front
    }
    return g;
  }
  function makeCone() {
    const g = new THREE.Group();
    add(g, new THREE.ConeGeometry(0.3, 0.7, 18), COLORS.orange, 0, 0.35, 0, 0.03);
    add(g, new THREE.CylinderGeometry(0.2, 0.22, 0.12, 18), 0xffffff, 0, 0.3, 0, 0).scale.set(1, 1, 1);
    add(g, new THREE.BoxGeometry(0.62, 0.05, 0.62), COLORS.orange, 0, 0.025, 0, 0.02);
    g.scale.setScalar(0.8);   // a training cone, a bit larger so it is easy to see
    return g;
  }
  function buildObstacles() {
    clearObstacles();
    real.wall = [];
    const n = settings.wall;
    const jerseys = [COLORS.sky, COLORS.green, COLORS.sky, COLORS.green, COLORS.sky];
    for (let i = 0; i < n; i++) {
      const x = WALL_X + (i - (n - 1) / 2) * 0.62;
      if (real.on) {
        const rp = createPlayer(real.A, WALL_KITS[i % 5]); rp.root.position.set(x, 0, WALL_Z); rp.pose = { armsUp: 0 }; startPlayer(rp, 'Idle_Loop');
        obstacles.add(rp.root); real.wall.push(rp);
      } else {
        const p = makePlayer(jerseys[i % 5]); p.scale.setScalar(0.9);
        p.position.set(x, 0, WALL_Z); obstacles.add(p);
      }
      blobs.push(blob(x, WALL_Z, 0.5));
      const b = new CANNON.Body({ mass: 0, material: matObs });
      b.addShape(new CANNON.Box(new CANNON.Vec3(0.28, 0.9, 0.22)));
      b.position.set(x, 0.9, WALL_Z);
      addObs(b);
    }
    if (settings.cones) {
      for (const [x, z] of [[-1.7, -14.5], [1.7, -14.5], [-3.2, -18], [3.2, -18]]) {
        const c = makeCone(); c.position.set(x, 0, z); obstacles.add(c);
        const b = new CANNON.Body({ mass: 0, material: matObs });
        b.addShape(new CANNON.Box(new CANNON.Vec3(0.24, 0.28, 0.24)));
        b.position.set(x, 0.28, z); addObs(b);
      }
    }
  }

  // corner targets: the two orange rings already hanging in the top corners, plus two low ones
  const TARGETS = [[-(GOAL_W / 2 - 0.8), GOAL_H - 0.65], [GOAL_W / 2 - 0.8, GOAL_H - 0.65], [-(GOAL_W / 2 - 0.8), 0.55], [GOAL_W / 2 - 0.8, 0.55]];
  const lowRings = [];
  for (const [x, y] of TARGETS.slice(2)) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 10, 32), toon(COLORS.orange));
    r.name = 'cornerRing';
    r.material.depthTest = false; r.renderOrder = 20;   // always drawn on top, so the wall never hides it
    r.position.set(x, y, -0.05); goal.add(r); lowRings.push(r);
  }
  // Round 16 (attack mode): the golden star, shown inside the goal on attack levels. While it is up,
  // it is the ONLY bonus target (the corner rings rest). Built from the same ring idea, star-shaped.
  const STAR_AT = [0, 1.25];   // centre of the goal, a bit high - a real but fair target for a kid
  const starTarget = new THREE.Group();
  {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.26 : 0.6, a = Math.PI / 2 + i * Math.PI / 5; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    sh.closePath();
    const sm = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, depthTest: false }));
    sm.renderOrder = 21;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffd23f, depthTest: false, transparent: true, opacity: 0.9 }));
    ring.renderOrder = 20;
    starTarget.add(sm, ring);
    starTarget.position.set(STAR_AT[0], STAR_AT[1], -0.05);
    starTarget.visible = false; goal.add(starTarget);
  }
  let starX = STAR_AT[0];   // Round 18 fix: attack mode moves the star into a corner (the keeper standing mid-goal no longer covers it); classic levels keep the centre
  const setStarTarget = (on, cornerX) => { starX = typeof cornerX === 'number' ? cornerX : STAR_AT[0]; starTarget.position.set(starX, STAR_AT[1], -0.05); starTarget.visible = !!on; goal.traverse((o) => { if (o.name === 'cornerRing') o.visible = !on; }); };   // star up = corner rings rest visually too, so the star is the only target in sight
  const bonus = (cross) => !!cross && (starTarget.visible
    ? Math.hypot(cross.x - starX, cross.y - STAR_AT[1]) < 0.75 + BOOST.ring
    : TARGETS.some(([x, y]) => Math.hypot(cross.x - x, cross.y - y) < 0.6 + BOOST.ring));

  // ---------- settings panel ----------
  const stars = document.getElementById('stars');
  let transient = false;
  function apply() {
    if (settings.keeper > 0 && !keeperIn) { world.addBody(kBody); keeperIn = true; }
    if (settings.keeper === 0 && keeperIn) { world.removeBody(kBody); keeperIn = false; }
    keeper.visible = settings.keeper > 0 && !real.on; kPivot.visible = settings.keeper > 0 && real.on; keeperBlob.visible = settings.keeper > 0;
    buildObstacles();
    document.querySelectorAll('[data-keeper]').forEach((b) => b.classList.toggle('on', +b.dataset.keeper === settings.keeper));
    document.getElementById('wallN').textContent = settings.wall;
    document.getElementById('conesBtn').textContent = settings.cones ? 'شغّال' : 'مطفي';
    document.getElementById('conesBtn').classList.toggle('on', settings.cones);
    document.getElementById('stats').classList.toggle('open', !!settings.stats);
    document.getElementById('statsBtn').textContent = settings.stats ? 'شغّال' : 'مطفي';
    document.getElementById('statsBtn').classList.toggle('on', !!settings.stats);
    if (!transient) save();
  }
  const press = (el, fn) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
  const panel = document.getElementById('panel');
  press(document.getElementById('cfg'), () => panel.classList.toggle('open'));
  document.querySelectorAll('[data-keeper]').forEach((b) => press(b, () => { settings.keeper = +b.dataset.keeper; apply(); }));
  press(document.getElementById('wallMinus'), () => { settings.wall = Math.max(0, settings.wall - 1); apply(); });
  press(document.getElementById('wallPlus'), () => { settings.wall = Math.min(5, settings.wall + 1); apply(); });
  press(document.getElementById('conesBtn'), () => { settings.cones = !settings.cones; apply(); });
  if (!document.getElementById('qBtn')) { /* quality button lives in index.html */ }
  press(document.getElementById('demoBtn'), () => { settings.keeper = 1; settings.wall = 3; settings.cones = true; settings.stats = true; apply(); });
  press(document.getElementById('statsBtn'), () => { settings.stats = !settings.stats; apply(); });
  apply();

  // ---------- per-step behavior ----------
  function fixed(dt) {
    k.t += dt;
    const L = LEVELS[settings.keeper];
    if (!L || !L.sway) return;
    if (state.phase === 'ready' || state.phase === 'done' || state.phase === 'atkidle') {
      // Round 18 fix: after the play ends the keeper rises and glides home smoothly (Ali: the old frozen
      // dive + snapped poses looked robotic). In 'ready' he sways as before.
      const rec = state.phase === 'ready' ? 8 : 2.2;
      if (state.phase === 'ready') { const tx = Math.sin(k.t * L.sway) * L.amp; k.x += (tx - k.x) * Math.min(1, dt * 4); }
      else if (atkMove && state.phase === 'atkidle') {
        // Round 18 (C): slide along the goal line with the ball (limited speed, slower on easy),
        // step out a little when the ball gets close (speeds/extents are estimates, Ali to judge)
        const kspeed = 0.9 + L.speed * 0.18;
        const txk = clamp(ball.position.x * 0.5, -2.4, 2.4);
        const dxk = txk - k.x; k.x += Math.sign(dxk) * Math.min(Math.abs(dxk), kspeed * dt);
        const dGoal = ball.position.z + 30;   // the goal line sits at z = -30
        const outT = clamp((12 - dGoal) / 12, 0, 1) * 1.8;
        k.out += (outT - k.out) * Math.min(1, dt * 3);
      }
      else k.x += (0 - k.x) * Math.min(1, dt * 2.2);
      if (!atkMove || state.phase !== 'atkidle') k.out += (0 - k.out) * Math.min(1, dt * 3);   // back on the line outside attack play
      k.y += (1.05 - k.y) * Math.min(1, dt * rec);
      k.tilt += (0 - k.tilt) * Math.min(1, dt * rec);
      k.dive = null;
    } else if (k.dive) {
      const d = k.dive;
      d.t += dt;
      if (d.t > L.delay) {
        const dir = Math.sign(d.toX - d.x0) || 1;
        if (d.hold === null) {
          const dx = d.toX - k.x;
          k.x += Math.sign(dx) * Math.min(Math.abs(dx), L.speed * dt);
          const prog = clamp(Math.abs(k.x - d.x0) / Math.max(0.3, Math.abs(d.toX - d.x0)), 0, 1);
          const reach = Math.min(1, prog * 1.5);
          if (d.type === 'high') {          // high ball: up jump, arms overhead
            k.tilt = -dir * 0.12 * reach;
            k.y = 1.05 + clamp(d.toY - 1.35, 0.25, 1.0) * Math.sin(Math.PI * Math.min(1, prog));
          } else if (d.type === 'mid') {    // mid ball: side dive at about 45 degrees, hands to the predicted height
            const cy = clamp(d.toY - 0.78, 0.45, 1.05);
            k.tilt = -dir * 0.78 * reach;
            k.y = 1.05 + (cy - 1.05) * reach + 0.18 * Math.sin(Math.PI * Math.min(1, prog));
          } else {                          // low ball: ground dive, lean 75-85 degrees, center near the ground
            k.tilt = -dir * 1.4 * reach;
            k.y = 1.05 + (0.58 - 1.05) * reach;
          }
          if (prog >= 1) d.hold = 0;
        } else {   // natural landing: the ground dive slides a little and stops, the high jump lands back on his feet
          d.hold += dt;
          if (d.type === 'low') {
            k.x += dir * Math.max(0, 1.1 - d.hold * 3) * dt;
            k.tilt += (-dir * 1.5 - k.tilt) * Math.min(1, dt * 6);
          } else if (d.type === 'high') {
            k.y += (1.05 - k.y) * Math.min(1, dt * 5);
            k.tilt += (0 - k.tilt) * Math.min(1, dt * 5);
          } else {
            k.y += (0.62 - k.y) * Math.min(1, dt * 4);
            k.tilt += (-dir * 1.25 - k.tilt) * Math.min(1, dt * 4);
          }
        }
      }
    }
    // a saved ball: end the shot a moment later
    if (state.saved && state.phase === 'flying' && state.shotTime - state.savedAt > 0.9) endShot(false);
    // body follows the animation (kinematic, with speed so the ball gets a proper push)
    const px = kBody.position.x, py = kBody.position.y, pz = kBody.position.z;
    kBody.velocity.set((k.x - px) / dt, (k.y + kExtra - py) / dt, (KEEPER_Z + k.out - pz) / dt);
    kBody.position.set(k.x, k.y + kExtra, KEEPER_Z + k.out);
    kBody.quaternion.setFromEuler(0, 0, k.tilt);
  }
  function onKick(sh) {
    state.saved = false;
    const L = LEVELS[settings.keeper];
    if (!L || !L.sway) return;
    // fix round 2: predict where the ball will actually arrive (spot AND height), then guess with an error
    // on the side (the existing one) and a similar new error on the height. The height picks the dive type.
    const pt = (sh.ox != null) ? landingPointFrom(sh.ox, sh.oz, sh.yaw, sh.spd, sh.loft, sh.spinY) : landingPoint(sh.yaw, sh.spd, sh.loft, sh.spinY);   // Round 18: the keeper reads the real shooting point
    const guess = clamp(pt.x + (Math.random() * 2 - 1) * L.err, -3.1, 3.1);
    const guessY = Math.max(0.1, pt.y + (Math.random() * 2 - 1) * L.err * 0.5);
    const type = guessY > 1.5 ? 'high' : guessY < 0.7 ? 'low' : 'mid';
    k.dive = { t: 0, x0: k.x, toX: guess, toY: guessY, type, hold: null };
    real.hop = 0.0001;
  }
  function update(dt) {
    keeper.position.set(k.x, k.y + kExtra * 0.85, KEEPER_Z + k.out);
    keeper.rotation.z = k.tilt;
    const diving = !!k.dive && k.dive.t > (LEVELS[settings.keeper].delay || 0);
    const dType = diving ? k.dive.type : null;   // cartoon keeper: arms follow the dive (up for a jump, along the lean for dives)
    const armTarget = !diving ? 0.55 + Math.sin(k.t * 3) * 0.12 : dType === 'high' ? 1.5 : dType === 'mid' ? 0.35 : 0.15;
    k.arms += (armTarget - k.arms) * Math.min(1, dt * 12);
    K.armL.rotation.z = k.arms; K.armR.rotation.z = k.arms;
    k.joy = Math.max(0, k.joy - dt * 1.5);
    K.head.position.y = 0.98 + Math.sin(k.joy * Math.PI) * 0.15 - (k.sad || 0) * 0.16;   // Round 55: head drops a touch when he concedes
    keeper.rotation.x = (k.sad || 0) * 0.12;                                            // and he bows forward a little, funny not sad
    keeperBlob.position.x = k.x; keeperBlob.position.z = KEEPER_Z + k.out; keeperBlob.scale.setScalar(clamp(1 - (k.y - 1.05) * 0.4, 0.5, 1));
    if (real.on) {
      kPivot.position.set(k.x, k.y + kExtra, KEEPER_Z + k.out); kPivot.rotation.z = k.tilt;
      const up = clamp((k.arms - 0.55) / 0.8, 0, 1), joy = Math.sin(k.joy * Math.PI);
      const dv = k.dive && k.dive.t > (LEVELS[settings.keeper].delay || 0) ? k.dive : null;
      const conceding = reactScored && reactT >= 0;   // Round 18 fix: a clean, natural concede pose (Ali: robotic after goals)
      // Round 19: the high-dive arms rise smoothly as the dive gets going and top out at 0.85 -
      // snapping straight to 1 made him stand bolt-upright with both arms up (Ali: strange pose)
      const highRamp = dv && dv.type === 'high' ? 0.25 + 0.6 * Math.min(1, (dv.t - (LEVELS[settings.keeper].delay || 0)) * 2.2) : 0;
      real.keeper.pose.armsUp = conceding ? 0.08 : Math.max(dv && dv.type === 'high' ? highRamp : up, joy, 0.12 + Math.sin(k.t * 3) * 0.05);
      const reachTarget = dv && dv.type !== 'high' && !conceding ? 1 : 0;
      k.reachF += (reachTarget - k.reachF) * Math.min(1, dt * 5);   // arms ease out of the dive instead of snapping
      real.keeper.pose.reach = k.reachF;   // additive reach pose: arms stretch toward the dive
      real.keeper.pose.reachDir = dv ? Math.sign(dv.toX - dv.x0) || 1 : 1;
      real.keeper.mixer.update(dt); applyPose(real.keeper, real.keeper.pose);
      if (real.hop > 0) { real.hop += dt; if (real.hop > 0.9) real.hop = 0; }
      const hp = real.hop > 0 ? Math.sin(Math.PI * Math.min(1, (real.hop - 0.15) / 0.6)) : 0;
      for (const w of real.wall) { w.root.position.y = Math.max(0, hp) * 0.45; w.pose.armsUp = Math.max(0, hp) * 0.75; w.mixer.update(dt); applyPose(w, w.pose); }
    }
    if (real.on && real.mate && real.mate.root.visible) { real.mate.mixer.update(dt); applyPose(real.mate, real.mate.pose); }
    reactUpdate(dt);
    heroUpdate(dt);
    lowRings.forEach((r, i) => r.scale.setScalar(1 + Math.sin(k.t * 3 + i) * 0.04));
    if (starTarget.visible) { starTarget.rotation.z = Math.sin(k.t * 1.6) * 0.1; starTarget.scale.setScalar(1 + Math.sin(k.t * 3) * 0.05); }
  }
  function onReset() { state.saved = false; k.dive = null; k.sad = 0; reactT = -1; if (cheerMates) cheerMates.forEach((p) => { p.root.visible = false; p.root.position.y = 0; p.pose.armsUp = 0; }); heroReset(); }
  function addStar() { state.stars = (state.stars || 0) + 1; if (stars) stars.textContent = state.stars; }
  const configure = (c) => { transient = !!c; setStarTarget(false); if (c) Object.assign(settings, c); else Object.assign(settings, JSON.parse(localStorage.getItem('cj_settings') || '{}')); apply(); transient = false; };
  // Round 55: the replay recorder needs the keeper rig (pivot + skinned or cartoon keeper) to record and replay the dive
  const keeperRig = () => ({ pivot: kPivot, realK: real.on ? real.keeper : null, cartoon: keeper, KEEPER_Z });
  return { keeperSize, wallMove, configure, fixed, update, onKick, onReset, bonus, addStar, heroKick, heroReact, react, hero, setMate, setStarTarget, playerAssets: () => real.A, keeperRig, setAttackMove };
  // (playerAssets lets attack mode clone the same free Quaternius models)
}
