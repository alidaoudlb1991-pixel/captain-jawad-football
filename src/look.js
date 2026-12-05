// Graphics extras: grass tufts, sun glow, dust, sparkles, flash, and a simple quality switch.
// Nothing here touches aiming or physics.
import * as THREE from 'three';
import { COLORS } from './colors.js';

export function initLook(ctx) {
  const { scene, sun, spawn, ball, ground, state } = ctx;
  const q = new URLSearchParams(location.search).get('q');   // ?q=high or ?q=low forces a level (for tests)
  let saved = localStorage.getItem('cj_quality') || 'auto';
  if (q === 'high' || q === 'low') saved = q;
  let level = saved === 'low' ? 'low' : 'high';

  // ----- grass tufts near the camera (one draw call) -----
  const N = 1100;
  const blade = new THREE.ConeGeometry(0.035, 0.14, 3, 1); blade.translate(0, 0.07, 0);
  const tufts = new THREE.InstancedMesh(blade, new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: ctx.gradientMap }), N);
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), ax = new THREE.Vector3(0, 1, 0);
  const g1 = new THREE.Color(COLORS.grassLight).multiplyScalar(1.05), g2 = new THREE.Color(0x2f9a3c);
  let n = 0, guard = 0;
  while (n < N && guard++ < 20000) {
    const x = (Math.random() - 0.5) * 26, z = -2 - Math.random() * 13;
    if (Math.hypot(x, z + 12) < 1.4) continue;             // keep the spot under the ball clean
    ps.set(x, 0, z);
    qt.setFromAxisAngle(ax, Math.random() * 6.28);
    const s = 0.6 + Math.random() * 0.7; sc.set(s, s * (0.7 + Math.random() * 0.8), s);
    m4.compose(ps, qt, sc); tufts.setMatrixAt(n, m4);
    tufts.setColorAt(n, Math.random() > 0.5 ? g1 : g2);
    n++;
  }
  tufts.count = n; tufts.instanceMatrix.needsUpdate = true; if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  scene.add(tufts);

  // ----- warm sun glow low on the horizon -----
  {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,240,200,0.95)'); gr.addColorStop(0.25, 'rgba(255,214,140,0.45)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    sp.scale.set(150, 150, 1); sp.position.set(-60, 34, -240);
    scene.add(sp);
  }

  // ----- dust puff when the ball lands -----
  ball.addEventListener('collide', (e) => {
    if (level !== 'high' || e.body !== ground) return;
    const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (v < 3) return;
    const k = Math.min(10, Math.round(v));
    for (let i = 0; i < k; i++) spawn(new THREE.Vector3(ball.position.x, 0.12, ball.position.z), new THREE.Vector3((Math.random() - 0.5) * 2.5, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 2.5), i % 2 ? 0xf5ecd0 : 0xd9e8c0, 0.55, -1.5, 0.7);
  });

  // ----- sparkles on a corner target, and a quick flash on a goal -----
  const flashEl = document.getElementById('flash');
  function sparkle(cross) {
    if (!cross) return;
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * 6.28, sp = 2 + Math.random() * 3;
      spawn(new THREE.Vector3(cross.x, cross.y, ctx.GOAL_Z + 0.2), new THREE.Vector3(Math.cos(a) * sp, Math.sin(a) * sp, 1 + Math.random()), i % 2 ? 0xffd23f : 0xffffff, 0.9, -2, 0.8);
    }
  }
  function flash() {
    if (!flashEl || level !== 'high') return;
    flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
  }

  // ----- quality: shadows and extras off on slow phones -----
  function apply() {
    const hi = level === 'high';
    sun.castShadow = hi;
    tufts.visible = hi;
    document.body.classList.toggle('lowfx', !hi);
    window.dispatchEvent(new Event('cjquality'));
    const b = document.getElementById('qBtn');
    if (b) b.textContent = saved === 'auto' ? 'تلقائي' : hi ? 'عالية' : 'خفيفة';
  }
  const qb = document.getElementById('qBtn');
  if (qb) qb.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    saved = saved === 'auto' ? 'low' : saved === 'low' ? 'high' : 'auto';
    localStorage.setItem('cj_quality', saved);
    level = saved === 'low' ? 'low' : 'high';
    slow.n = 0; slow.sum = 0; slow.done = saved !== 'auto';
    apply();
  });
  const slow = { t: 0, n: 0, sum: 0, done: saved !== 'auto' };
  function update(dt) {
    if (slow.done) return;
    slow.t += dt;
    if (slow.t < 3) return;                   // let the game warm up
    slow.n++; slow.sum += dt;
    if (slow.n >= 90) {                       // about 1.5 to 3 seconds of frames
      if (slow.sum / slow.n > 0.034) { level = 'low'; apply(); }   // slower than ~30 frames per second
      slow.done = true;
    }
  }
  apply();
  return { update, sparkle, flash };
}
