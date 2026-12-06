// Graphics extras: sun glow, dust, sparkles, flash, and a 3-level quality switch (auto/high/medium/low).
// Nothing here touches aiming or physics.
import * as THREE from 'three';
import { COLORS } from './colors.js';

const Q_NAMES = { auto: 'تلقائي', ultra: 'فائقة', high: 'عالية', medium: 'متوسطة', low: 'خفيفة' };
const Q_ORDER = ['auto', 'ultra', 'high', 'medium', 'low'];
// Label for the settings screen; reads the saved choice straight from storage.
export function qualityLabel() {
  const s = localStorage.getItem('cj_quality') || 'auto';
  return Q_NAMES[s] || Q_NAMES.auto;
}

export function initLook(ctx) {
  const { scene, sun, spawn, ball, ground, state } = ctx;
  const q = new URLSearchParams(location.search).get('q');   // ?q=high/medium/low forces a level (for tests)
  let saved = localStorage.getItem('cj_quality') || 'auto';
  if (q === 'ultra' || q === 'high' || q === 'medium' || q === 'low') saved = q;
  let level = saved === 'auto' ? 'high' : saved;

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
    if (level === 'low' || e.body !== ground) return;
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
    if (!flashEl || level === 'low') return;
    flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
  }

  // ----- quality: high/medium/low, or auto which steps down only on a really slow phone -----
  function apply() {
    window.__gfxLevel = level;
    sun.castShadow = level !== 'low';
    document.body.classList.toggle('lowfx', level === 'low');
    if (ctx.setQuality) ctx.setQuality(level);
    window.dispatchEvent(new Event('cjquality'));
    const b = document.getElementById('qBtn');
    if (b) b.textContent = saved === 'auto' ? Q_NAMES.auto : Q_NAMES[level];
  }
  const slow = { t: 0, n: 0, sum: 0, done: saved !== 'auto' };
  function cycle() {   // auto -> ultra -> high -> medium -> low -> auto
    saved = Q_ORDER[(Q_ORDER.indexOf(saved) + 1) % Q_ORDER.length];
    try { localStorage.setItem('cj_quality', saved); } catch (e) {}
    level = saved === 'auto' ? 'high' : saved;
    slow.t = 0; slow.n = 0; slow.sum = 0; slow.done = saved !== 'auto';
    apply();
  }
  const qb = document.getElementById('qBtn');
  if (qb) qb.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    cycle();
  });
  window.addEventListener('cjquality-set', cycle);   // the kid settings screen cycles the same way
  function update(dt) {
    if (slow.done) return;
    slow.t += dt;
    if (slow.t < 3) return;                   // let the game warm up
    slow.n++; slow.sum += dt;
    if (slow.n < 90) return;                  // about 1.5 to 3 seconds of frames
    if (slow.sum / slow.n > 0.034) {          // slower than ~30 frames per second
      if (level === 'high') {                 // step down one level and keep watching
        level = 'medium'; slow.n = 0; slow.sum = 0; apply(); return;
      }
      if (level === 'medium') { level = 'low'; apply(); }
    }
    slow.done = true;
  }
  apply();
  return { update, sparkle, flash };
}
