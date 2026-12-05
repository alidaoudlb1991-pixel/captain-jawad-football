// Step 2: the goalkeeper, the defensive wall, cones and corner targets, plus a small settings panel.
// Everything is built from simple shapes in code (no external files, no real players or clubs).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { COLORS } from './colors.js';

const KEEPER_Z = -29.3;
const WALL_Z = -21.5;
const WALL_X = -1.5;   // the wall covers the left side, like a real free kick, so the keeper stays visible
const LEVELS = [
  // 0 = no keeper. Slow to fast: how long he waits, how fast he dives, how wrong his guess can be.
  { name: 'إيقاف' },
  { name: 'بطيء', sway: 0.6, amp: 1.5, delay: 0.55, speed: 4.2, err: 2.4 },
  { name: 'عادي', sway: 0.95, amp: 2.2, delay: 0.35, speed: 6.5, err: 1.3 },
  { name: 'سريع', sway: 1.5, amp: 2.8, delay: 0.18, speed: 10, err: 0.55 },
];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function initStep2(ctx) {
  const { scene, world, ball, state, toon, withOutline, matBall, goal, GOAL_W, GOAL_H, endShot } = ctx;
  const settings = Object.assign({ keeper: 1, wall: 3, cones: true }, JSON.parse(localStorage.getItem('cj_settings') || '{}'));
  const save = () => localStorage.setItem('cj_settings', JSON.stringify(settings));

  const add = (parent, geo, color, x = 0, y = 0, z = 0, outline = 0.03) => {
    const m = new THREE.Mesh(geo, toon(color));
    m.position.set(x, y, z); m.castShadow = true;
    if (outline) withOutline(m, outline);
    parent.add(m);
    return m;
  };
  const blob = (x, z, r) => {
    const b = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.1, depthWrite: false }));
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
  keeper.position.set(0, 1.05, KEEPER_Z);
  scene.add(keeper);
  const keeperBlob = blob(0, KEEPER_Z, 0.9);
  const kBody = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, material: matKeeper });
  kBody.addShape(new CANNON.Box(new CANNON.Vec3(0.6, 1.05, 0.4)));
  kBody.addShape(new CANNON.Sphere(0.42), new CANNON.Vec3(0, 1.0, 0));
  kBody.addShape(new CANNON.Sphere(0.34), new CANNON.Vec3(1.0, 0.55, 0));
  kBody.addShape(new CANNON.Sphere(0.34), new CANNON.Vec3(-1.0, 0.55, 0));
  kBody.position.set(0, 1.05, KEEPER_Z);
  let keeperIn = false;

  // keeper brain
  const k = { x: 0, y: 1.05, tilt: 0, t: 0, dive: null, joy: 0, arms: 0.5 };
  ball.addEventListener('collide', (e) => {
    if (e.body === kBody && state.phase === 'flying' && !state.saved) {
      state.saved = true; state.savedAt = state.shotTime; k.joy = 1;
      ctx.showMessage('الحارس صدّها!', true);
    }
  });

  // ---------- wall, cones, targets ----------
  const obstacles = new THREE.Group(); scene.add(obstacles);
  const obsBodies = [];
  const addObs = (body) => { world.addBody(body); obsBodies.push(body); };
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
    return g;
  }
  function buildObstacles() {
    clearObstacles();
    const n = settings.wall;
    const jerseys = [COLORS.sky, COLORS.green, COLORS.sky, COLORS.green, COLORS.sky];
    for (let i = 0; i < n; i++) {
      const x = WALL_X + (i - (n - 1) / 2) * 0.76;
      const p = makePlayer(jerseys[i % 5]);
      p.position.set(x, 0, WALL_Z); obstacles.add(p);
      blobs.push(blob(x, WALL_Z, 0.5));
      const b = new CANNON.Body({ mass: 0, material: matObs });
      b.addShape(new CANNON.Box(new CANNON.Vec3(0.34, 0.95, 0.28)));
      b.position.set(x, 0.95, WALL_Z);
      addObs(b);
    }
    if (settings.cones) {
      for (const [x, z] of [[-1.7, -14.5], [1.7, -14.5], [-3.2, -18], [3.2, -18]]) {
        const c = makeCone(); c.position.set(x, 0, z); obstacles.add(c);
        const b = new CANNON.Body({ mass: 0, material: matObs });
        b.addShape(new CANNON.Box(new CANNON.Vec3(0.3, 0.35, 0.3)));
        b.position.set(x, 0.35, z); addObs(b);
      }
    }
  }

  // corner targets: the two orange rings already hanging in the top corners, plus two low ones
  const TARGETS = [[-(GOAL_W / 2 - 1.1), GOAL_H - 0.9], [GOAL_W / 2 - 1.1, GOAL_H - 0.9], [-(GOAL_W / 2 - 1.1), 0.75], [GOAL_W / 2 - 1.1, 0.75]];
  const lowRings = [];
  for (const [x, y] of TARGETS.slice(2)) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 10, 32), toon(COLORS.orange));
    r.position.set(x, y, -0.05); goal.add(r); lowRings.push(r);
  }
  const bonus = (cross) => !!cross && TARGETS.some(([x, y]) => Math.hypot(cross.x - x, cross.y - y) < 0.8);

  // ---------- settings panel ----------
  const stars = document.getElementById('stars');
  function apply() {
    if (settings.keeper > 0 && !keeperIn) { world.addBody(kBody); keeperIn = true; }
    if (settings.keeper === 0 && keeperIn) { world.removeBody(kBody); keeperIn = false; }
    keeper.visible = keeperBlob.visible = settings.keeper > 0;
    buildObstacles();
    document.querySelectorAll('[data-keeper]').forEach((b) => b.classList.toggle('on', +b.dataset.keeper === settings.keeper));
    document.getElementById('wallN').textContent = settings.wall;
    document.getElementById('conesBtn').textContent = settings.cones ? 'شغّال' : 'مطفي';
    document.getElementById('conesBtn').classList.toggle('on', settings.cones);
    save();
  }
  const press = (el, fn) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
  const panel = document.getElementById('panel');
  press(document.getElementById('cfg'), () => panel.classList.toggle('open'));
  document.querySelectorAll('[data-keeper]').forEach((b) => press(b, () => { settings.keeper = +b.dataset.keeper; apply(); }));
  press(document.getElementById('wallMinus'), () => { settings.wall = Math.max(0, settings.wall - 1); apply(); });
  press(document.getElementById('wallPlus'), () => { settings.wall = Math.min(5, settings.wall + 1); apply(); });
  press(document.getElementById('conesBtn'), () => { settings.cones = !settings.cones; apply(); });
  if (!document.getElementById('qBtn')) { /* quality button lives in index.html */ }
  press(document.getElementById('demoBtn'), () => { settings.keeper = 1; settings.wall = 3; settings.cones = true; apply(); });
  apply();

  // ---------- per-step behavior ----------
  function fixed(dt) {
    k.t += dt;
    const L = LEVELS[settings.keeper];
    if (!L || !L.sway) return;
    if (state.phase === 'ready') {
      const tx = Math.sin(k.t * L.sway) * L.amp;
      k.x += (tx - k.x) * Math.min(1, dt * 4);
      k.y += (1.05 - k.y) * Math.min(1, dt * 8);
      k.tilt += (0 - k.tilt) * Math.min(1, dt * 8);
      k.dive = null;
    } else if (k.dive) {
      const d = k.dive;
      d.t += dt;
      if (d.t > L.delay) {
        const dx = d.toX - k.x;
        k.x += Math.sign(dx) * Math.min(Math.abs(dx), L.speed * dt);
        const prog = clamp(Math.abs(k.x - d.x0) / Math.max(0.3, Math.abs(d.toX - d.x0)), 0, 1);
        k.tilt = -Math.sign(d.toX - d.x0) * Math.min(1.15, Math.abs(d.toX - d.x0) * 0.35) * Math.min(1, prog * 1.5);
        k.y = 1.05 + (d.jump ? 0.9 : 0.25) * Math.sin(Math.PI * Math.min(1, prog));
      }
    }
    // a saved ball: end the shot a moment later
    if (state.saved && state.phase === 'flying' && state.shotTime - state.savedAt > 0.9) endShot(false);
    // body follows the animation (kinematic, with speed so the ball gets a proper push)
    const px = kBody.position.x, py = kBody.position.y;
    kBody.velocity.set((k.x - px) / dt, (k.y - py) / dt, 0);
    kBody.position.set(k.x, k.y, KEEPER_Z);
    kBody.quaternion.setFromEuler(0, 0, k.tilt);
  }
  function onKick(sh) {
    state.saved = false;
    const L = LEVELS[settings.keeper];
    if (!L || !L.sway) return;
    const guess = clamp(sh.target + (Math.random() * 2 - 1) * L.err, -4.3, 4.3);
    k.dive = { t: 0, x0: k.x, toX: guess, jump: sh.loft > 0.14 };
  }
  function update(dt) {
    keeper.position.set(k.x, k.y, KEEPER_Z);
    keeper.rotation.z = k.tilt;
    const diving = !!k.dive && k.dive.t > (LEVELS[settings.keeper].delay || 0);
    const armTarget = diving ? 1.35 : 0.55 + Math.sin(k.t * 3) * 0.12;
    k.arms += (armTarget - k.arms) * Math.min(1, dt * 12);
    K.armL.rotation.z = k.arms; K.armR.rotation.z = k.arms;
    k.joy = Math.max(0, k.joy - dt * 1.5);
    K.head.position.y = 0.98 + Math.sin(k.joy * Math.PI) * 0.15;
    keeperBlob.position.x = k.x; keeperBlob.scale.setScalar(clamp(1 - (k.y - 1.05) * 0.4, 0.5, 1));
    lowRings.forEach((r, i) => r.scale.setScalar(1 + Math.sin(k.t * 3 + i) * 0.04));
  }
  function onReset() { state.saved = false; k.dive = null; }
  function addStar() { state.stars = (state.stars || 0) + 1; if (stars) stars.textContent = state.stars; }
  return { fixed, update, onKick, onReset, bonus, addStar };
}
