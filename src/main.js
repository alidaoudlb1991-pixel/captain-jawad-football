import './fonts.css';
import './start.js';
import { coachSay } from './coach.js';
import './settings.js';
import { sfx } from './sound.js';
import { initLevels } from './levels.js';
import { initMech } from './mech.js';
import { initWorldLook } from './worldlook.js';
import { shop } from './shop.js';
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { COLORS } from './colors.js';
import { setCurveGain, setZoom, computeShot, computeShotFrom } from './aim.js';
import { setCurveGain as setPassCurveGain } from './aimAttack.js';
import { initReplay } from './replay.js';
import { initAttack } from './attack.js';
import { initStep2 } from './step2.js';
import { initLook } from './look.js';

// ---------- basic setup ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
let DPR = Math.min(window.devicePixelRatio || 1, 1.5);   // 1.5 keeps it sharp but lighter on phones; the quality switch can lower it
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
document.body.prepend(renderer.domElement);

// ---------- quality switch (look.js picks the level, we apply the expensive bits here) ----------
// ultra (فائقة): everything - real MSAA x4 in the composer, adaptive sharpness up to 2x, color grading,
// soft environment reflections. high: almost the same. medium: SMAA instead of MSAA, half the extras.
// low: unchanged, the cheapest. The cartoon look stays in all four. Nothing here touches aiming or physics.
const gfx = { composer: null, smaa: null, bloom: null, grade: null, level: 'high', dprCap: 1.5, degrade: 0, env: null };
let booted = false;
function setQuality(lv) { gfx.level = lv; gfx.degrade = 0; window.__gfxExtras = true; window.__crowdAnim = true; applyGfx(); }
function setDPR(d) {
  d = Math.max(1, Math.min(gfx.dprCap, Math.round(d * 4) / 4));
  if (d === DPR) return;
  DPR = d; renderer.setPixelRatio(d);
  if (gfx.composer) gfx.composer.setPixelRatio(d);
  if (gfx.composer && booted) onResize();   // during startup onResize reads zoom before it exists; the boot sequence calls it right after
}
function applyGfx() {
  const lv = gfx.level;
  window.__ultra = lv === 'ultra';   // later graphics chunks read this to turn on the extra-pretty things
  scene.environment = lv === 'low' ? null : gfx.env;
  if (!gfx.composer) return;   // look.js starts before the composer exists; we sync right after it is built
  applyStadiumLook();
  gfx.dprCap = Math.min(window.devicePixelRatio || 1, lv === 'low' ? 1 : lv === 'medium' ? 1.25 : 2);
  setDPR(lv === 'low' ? 1 : lv === 'medium' ? gfx.dprCap : lv === 'ultra' ? gfx.dprCap : Math.min(1.5, gfx.dprCap));
  setSamples(lv === 'high' || lv === 'ultra' ? 4 : 0);   // real MSAA on high/ultra, SMAA keeps medium smooth
  gfx.smaa.enabled = lv === 'medium';
  gfx.bloom.enabled = lv !== 'low';
  gfx.bloom.strength = lv === 'ultra' ? 0.34 : lv === 'high' ? 0.22 : 0.28;
  gfx.bloom.threshold = lv === 'medium' ? 0.92 : 0.95;   // on high/ultra only really bright things glow: stars, cups, special balls, floodlights
  gfx.grade.enabled = lv !== 'low';
  const wantShadow = (lv === 'high' || lv === 'ultra') && gfx.degrade === 0 ? 2048 : 1024;   // Round 15: sharper soft shadows on high/ultra, the ladder drops them back to 1024
  if (sun.shadow.mapSize.x !== wantShadow) { sun.shadow.mapSize.set(wantShadow, wantShadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  if (gfx.grass) {   // side grass: full on high/ultra, a lighter half on medium, hidden on low or when the ladder says so
    const on = window.__gfxExtras !== false && lv !== 'low';
    gfx.grass.visible = on;
    if (on) gfx.grass.count = lv === 'medium' ? 300 : gfx.grass.userData.total;
  }
}
let ledHue = 0;
function ledTick() {   // once a second: the ad boards slowly cycle a soft LED glow (off on low)
  if (gfx.level === 'low' || window.__gfxExtras === false) return;
  ledHue = (ledHue + 0.06) % 1;
  boardMats.forEach((m, i) => m.emissive.setHSL((ledHue + i * 0.13) % 1, 0.5, 0.16));
}
function setSamples(n) {
  [gfx.composer.renderTarget1, gfx.composer.renderTarget2].forEach((t) => { if (t.samples !== n) { t.samples = n; t.dispose(); } });
  gfx.composer.setSize(window.innerWidth, window.innerHeight);
}
// adaptive sharpness + the auto-degrade ladder (Ali's order): resolution, shadows 1024, trail and side grass, animated crowd.
const adaptSt = { up: 0, down: 0 };
let wcFwT = 3;
function adapt(fps) {
  const lv = gfx.level;
  if (lv === 'low' || lv === 'medium' || !gfx.composer) return;
  if (fps > 50) {
    adaptSt.up++; adaptSt.down = 0;
    if (adaptSt.up >= 3 && DPR < gfx.dprCap) { setDPR(DPR + 0.25); adaptSt.up = 0; }
  } else if (fps < 40) {
    adaptSt.down++; adaptSt.up = 0;
    if (adaptSt.down < 2) return;
    adaptSt.down = 0;
    if (DPR > 1) { setDPR(DPR - 0.25); }
    else if (gfx.degrade === 0) { gfx.degrade = 1; sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    else if (gfx.degrade === 1) { gfx.degrade = 2; window.__gfxExtras = false; if (gfx.grass) gfx.grass.visible = false; }   // ball trail and side grass check this flag
    else if (gfx.degrade === 2) { gfx.degrade = 3; window.__crowdAnim = false; }   // the crowd animation checks this flag
  } else { adaptSt.up = 0; adaptSt.down = 0; }
}

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcdeeff, 70, 170);
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 400);

// ---------- layout (meters, cartoon scale) ----------
const GOAL_Z = -30;
const GOAL_W = 7.32;
const GOAL_H = 2.44;
const GOAL_D = 2;
const BALL_R = 0.14;   // 28 cm across: a little bigger than a real ball (22 cm) so it stays visible on a phone
const BALL_START = new THREE.Vector3(0, BALL_R, -12);
const CAM_POS = new THREE.Vector3(0, 2.7, -0.5);   // pulled back so the shooter shows behind the ball
const CAM_LOOK = new THREE.Vector3(0, 1.1, -24);

// ---------- toon helpers ----------
const gradientMap = (() => {
  const data = new Uint8Array([90, 160, 215, 255]);
  const t = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap, ...extra });
const outlineMat = (t) => new THREE.ShaderMaterial({
  uniforms: { t: { value: t }, c: { value: new THREE.Color(COLORS.ink) } },
  vertexShader: 'uniform float t; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * t, 1.0); }',
  fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }',
  side: THREE.BackSide,
});
function withOutline(mesh, t = 0.05) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat(t));
  mesh.add(o);
  return mesh;
}

// ---------- sky ----------
let skyU = null;
{
  const geo = new THREE.SphereGeometry(300, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(COLORS.skyTop) }, mid: { value: new THREE.Color(COLORS.skyMid) }, bot: { value: new THREE.Color(COLORS.skyBottom) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying float h; void main(){ vec3 c = mix(bot, mid, smoothstep(-0.05, 0.25, h)); c = mix(c, top, smoothstep(0.2, 0.8, h)); gl_FragColor = vec4(c,1.0); }',
  });
  skyU = mat.uniforms;
  scene.add(new THREE.Mesh(geo, mat));
}
const clouds = [];
function makeCloud(x, y, z, s) {
  const g = new THREE.Group();
  const m = new THREE.MeshToonMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.55, gradientMap, fog: false });
  [[0, 0, 0, 1.6], [1.6, -0.2, 0.2, 1.2], [-1.6, -0.25, 0, 1.2], [0.7, 0.5, 0, 1.1], [-0.6, 0.45, 0.2, 1]].forEach(([a, b, c, r]) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m);
    p.position.set(a, b, c);
    g.add(p);
  });
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  scene.add(g);
  clouds.push(g);
}
[[-60, 45, -140, 5], [10, 60, -170, 7], [70, 50, -130, 5], [-110, 65, -60, 6], [105, 58, -70, 5], [-20, 38, -110, 4], [40, 70, -190, 8], [-80, 30, -200, 6], [30, 28, -220, 6], [90, 34, -180, 5], [-30, 52, -160, 5], [60, 44, -100, 3.5], [-70, 40, -90, 4], [0, 80, -120, 6], [-130, 48, -150, 6]].forEach((a) => makeCloud(...a));

// Round 15: a second, higher cloud layer that drifts more slowly (medium and up; low keeps the original layer only)
const clouds2 = [];
function makeCloud2(x, y, z, s) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0xe9eef7, transparent: true, opacity: 0.75, fog: false });
  [[0, 0, 0, 1.6], [1.7, -0.2, 0.2, 1.2], [-1.7, -0.25, 0, 1.2], [0.6, 0.45, 0, 1.05]].forEach(([a, b, c, r]) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m);
    p.position.set(a, b, c);
    g.add(p);
  });
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  scene.add(g);
  clouds2.push(g);
}
[[-40, 78, -210, 9], [55, 85, -240, 11], [-120, 72, -170, 8], [130, 80, -200, 9], [0, 90, -260, 12]].forEach((a) => makeCloud2(...a));

// god rays: three soft light shafts leaning in from the sun side (high/ultra only)
const raysG = new THREE.Group();
{
  const rayMat = new THREE.MeshBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8 + i * 3, 65), rayMat);
    m.position.set(-26 + i * 11, 25, -48 - i * 10);
    m.rotation.z = 0.5; m.rotation.y = 0.25;
    raysG.add(m);
  }
  raysG.visible = false;
  scene.add(raysG);
}

// birds circling the morning sky in worlds 1-3
const birdG = new THREE.Group(); scene.add(birdG);
const birds = [];
{
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.6, 0.14, -0.2, -0.6, 0.14, 0.2], 3));
  wingGeo.computeVertexNormals();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x2b3444, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group();
    const wl = new THREE.Mesh(wingGeo, birdMat);
    const wr = new THREE.Mesh(wingGeo, birdMat); wr.scale.x = -1;
    b.add(wl); b.add(wr);
    b.scale.setScalar(2.4);
    birdG.add(b);
    birds.push({ g: b, wl, wr, r: 10 + i * 3, h: 14 + (i % 3) * 5, ph: i * 1.1, sp: 0.09 + (i % 3) * 0.02, fl: 6 + (i % 3) });
  }
  birdG.visible = false;
}

// night stars for the night world (world 5)
const stars = (() => {
  const n = 300; const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 110;
    pos.set([Math.cos(a) * r, 25 + Math.random() * 75, Math.sin(a) * r - 40], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff8e0, size: 0.55, transparent: true, opacity: 0.9, fog: false, depthWrite: false }));
  p.visible = false; scene.add(p); return p;
})();

// ---------- lights ----------
const hemiLight = new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 0.85);
scene.add(hemiLight);
const sun = new THREE.DirectionalLight(COLORS.sun, 2.25);
sun.position.set(-18, 30, -2);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);   // 1024 is enough for players and lighter on phones
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.target.position.set(0, 0, -18);
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight(0xffc88a, 1.1); // rim light so shapes pop
rim.position.set(14, 10, -50);
scene.add(rim);

// ---------- pitch ----------
function pitchTexture() {
  const W = 2048, H = 2816; // 70m x 96m, Round 15: sharper
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const stripes = 16;
  for (let i = 0; i < stripes; i++) {
    const y0 = (i * H) / stripes, h = H / stripes + 1;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h);
    const a = i % 2 ? COLORS.grassDark : COLORS.grassLight, b = i % 2 ? '#3fae43' : '#62d04f';
    gr.addColorStop(0, a); gr.addColorStop(0.35, b); gr.addColorStop(0.65, b); gr.addColorStop(1, a);   // softer mow-line blend
    g.fillStyle = gr; g.fillRect(0, y0, W, h);
  }
  // big soft patches so the grass is not one flat color
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * W, y = Math.random() * H, r = 60 + Math.random() * 160;
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() > 0.5;
    rg.addColorStop(0, dark ? 'rgba(0,70,10,0.10)' : 'rgba(255,255,160,0.08)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // fine blades
  g.lineCap = 'round';
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * W, y = Math.random() * H, l = 6 + Math.random() * 12;
    g.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,200,0.10)' : 'rgba(0,70,10,0.14)';
    g.lineWidth = 1.5 + Math.random() * 1.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 4, y - l); g.stroke();
  }
  // darker edges toward the sides and ends
  const eg = g.createLinearGradient(0, 0, W, 0);
  eg.addColorStop(0, 'rgba(0,50,10,0.28)'); eg.addColorStop(0.12, 'rgba(0,50,10,0)'); eg.addColorStop(0.88, 'rgba(0,50,10,0)'); eg.addColorStop(1, 'rgba(0,50,10,0.28)');
  g.fillStyle = eg; g.fillRect(0, 0, W, H);
  // field lines: a soft edge (wide faint pass, then the crisp pass) so they sit in the grass
  const line = (fn) => { g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 16; fn(); g.strokeStyle = COLORS.line; g.lineWidth = 10; fn(); };
  g.lineCap = 'round';
  const m = W / 70; // px per meter
  const zpx = (z) => (z + 53) * m;  // plane covers z from -53 to +43
  const xpx = (x) => W / 2 + x * m;
  // goal-end lines
  line(() => g.strokeRect(xpx(-33), zpx(-30) , 66 * m, 70 * m));
  line(() => g.strokeRect(xpx(-14), zpx(-30), 28 * m, 13 * m));      // penalty box
  line(() => g.strokeRect(xpx(-7), zpx(-30), 14 * m, 5 * m));        // small box
  g.fillStyle = COLORS.line;
  g.beginPath(); g.arc(xpx(0), zpx(-12), 0.4 * m, 0, Math.PI * 2); g.fill();      // penalty spot where the ball starts
  line(() => { g.beginPath(); g.arc(xpx(0), zpx(-17), 6 * m, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); });
  // Round 15: center circle and corner arcs, clearer
  line(() => { g.beginPath(); g.arc(xpx(0), zpx(10), 9.15 * m, 0, Math.PI * 2); g.stroke(); });
  g.beginPath(); g.arc(xpx(0), zpx(10), 0.35 * m, 0, Math.PI * 2); g.fill();
  [[-33, -30, 0], [33, -30, Math.PI / 2], [-33, 40, -Math.PI / 2], [33, 40, Math.PI]].forEach(([cx, cz, a0]) => {
    line(() => { g.beginPath(); g.arc(xpx(cx), zpx(cz), 1 * m, a0, a0 + Math.PI / 2); g.stroke(); });
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;   // Round 15: keeps the grass detailed at a low camera angle
  return t;
}
const pitch = new THREE.Mesh(new THREE.PlaneGeometry(70, 96), new THREE.MeshToonMaterial({ map: pitchTexture(), gradientMap }));
pitch.rotation.x = -Math.PI / 2;
pitch.position.set(0, 0, -5);
pitch.receiveShadow = true;
scene.add(pitch);
const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), toon(COLORS.grassOuter));
outer.rotation.x = -Math.PI / 2; outer.position.y = -0.02; outer.receiveShadow = true;
scene.add(outer);

// Round 15: tufts of real 3D grass, but only along the edges and behind the goal - never near the camera or the shooting lane
const grass3d = (() => {
  const N = 800;
  const geo = new THREE.ConeGeometry(0.09, 0.5, 5);
  geo.translate(0, 0.25, 0);
  const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap });
  const im = new THREE.InstancedMesh(geo, mat, N);
  const dummy = new THREE.Object3D(), col = new THREE.Color();
  let i = 0;
  const put = (x, z) => {
    if (i >= N) return;
    dummy.position.set(x, 0, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * Math.PI, (Math.random() - 0.5) * 0.25);
    dummy.scale.setScalar(0.7 + Math.random() * 0.6);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
    im.setColorAt(i, col.set(Math.random() > 0.5 ? 0x4cb648 : 0x6ed05e).offsetHSL(0, 0, (Math.random() - 0.5) * 0.06));
    i++;
  };
  for (let k = 0; k < 300; k++) put(-34.5 + Math.random() * 4.5, -52 + Math.random() * 94);   // left edge
  for (let k = 0; k < 300; k++) put(30 + Math.random() * 4.5, -52 + Math.random() * 94);      // right edge
  for (let k = 0; k < 200; k++) put(-20 + Math.random() * 40, -36.5 + Math.random() * 4.5);   // behind the goal
  im.count = i;
  im.userData.total = i;
  im.visible = false;   // the quality switch shows it (high/ultra full, medium half, low off)
  im.instanceMatrix.needsUpdate = true;
  scene.add(im);
  return im;
})();
gfx.grass = grass3d;

// ---------- goal ----------
const goal = new THREE.Group();
goal.position.set(0, 0, GOAL_Z);
scene.add(goal);
const postMat = toon(COLORS.post);
function bar(len, r, x, y, z, rotZ = 0, rotX = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), postMat);
  m.position.set(x, y, z);
  m.rotation.z = rotZ; m.rotation.x = rotX;
  m.castShadow = true;
  withOutline(m, 0.04);
  goal.add(m);
}
bar(GOAL_H, 0.15, -GOAL_W / 2, GOAL_H / 2, 0);
bar(GOAL_H, 0.15, GOAL_W / 2, GOAL_H / 2, 0);
bar(GOAL_W + 0.3, 0.15, 0, GOAL_H, 0, Math.PI / 2);
// back supports
bar(Math.hypot(GOAL_H, GOAL_D), 0.06, -GOAL_W / 2, GOAL_H / 2, -GOAL_D / 2, 0, Math.atan2(GOAL_D, GOAL_H) * -1);
bar(Math.hypot(GOAL_H, GOAL_D), 0.06, GOAL_W / 2, GOAL_H / 2, -GOAL_D / 2, 0, Math.atan2(GOAL_D, GOAL_H) * -1);
// net
const netGroup = new THREE.Group();
goal.add(netGroup);
function netPlane(w, h, nx, ny, setup) {
  const pts = [];
  for (let i = 0; i <= nx; i++) pts.push(-w / 2 + (w * i) / nx, -h / 2, 0, -w / 2 + (w * i) / nx, h / 2, 0);
  for (let j = 0; j <= ny; j++) pts.push(-w / 2, -h / 2 + (h * j) / ny, 0, w / 2, -h / 2 + (h * j) / ny, 0);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: COLORS.net, transparent: true, opacity: 0.75 }));
  setup(l);
  return l;
}
const backNet = netPlane(GOAL_W, GOAL_H, 44, 16, (l) => { l.position.set(0, GOAL_H / 2, -GOAL_D); });
const backNetBase = backNet.geometry.attributes.position.array.slice();   // for the local ripple at the ball's entry point
const netHit = { x: 0, y: 1, t: 0 };
netGroup.add(backNet);
netGroup.add(netPlane(GOAL_D, GOAL_H, 12, 16, (l) => { l.rotation.y = Math.PI / 2; l.position.set(-GOAL_W / 2, GOAL_H / 2, -GOAL_D / 2); }));
netGroup.add(netPlane(GOAL_D, GOAL_H, 12, 16, (l) => { l.rotation.y = Math.PI / 2; l.position.set(GOAL_W / 2, GOAL_H / 2, -GOAL_D / 2); }));
netGroup.add(netPlane(GOAL_W, GOAL_D, 44, 12, (l) => { l.rotation.x = Math.PI / 2; l.position.set(0, GOAL_H, -GOAL_D / 2); }));
// target zones (small circles in the corners), just for looks in this step
[-1, 1].forEach((s) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 10, 32), toon(COLORS.orange));
  ring.name = 'cornerRing';
  ring.position.set(s * (GOAL_W / 2 - 0.8), GOAL_H - 0.65, -0.05);
  goal.add(ring);
});

// ---------- surroundings: ad boards, stands, crowd, trees, flags ----------
function boardTexture(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  const draw = () => {
    g.fillStyle = bg; g.fillRect(0, 0, 1024, 256);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, 1024, 28);
    g.fillStyle = fg; g.font = '800 130px Cairo, Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.fillText(text, 512, 142, 940);
  };
  draw();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  // draw again once the Cairo font is ready, so the writing is never the plain fallback font
  if (document.fonts && document.fonts.load) document.fonts.load('800 130px Cairo', text).then(() => { draw(); t.needsUpdate = true; }).catch(() => {});
  return t;
}
const boardDefs = [['عصير البرق', '#ff8a3d', '#fff'], ['حلويات الشمس', '#4fc3f7', '#fff'], ['مطعم الحارة', '#ffd23f', '#1d2740'], ['بقالة النجوم', '#5bd16b', '#fff'], ['ألوان الفرح', '#ff9ecb', '#1d2740']];
const boardMats = [];   // Round 15: the front faces get a slow LED glow
const boardsRoot = new THREE.Group(); scene.add(boardsRoot);
function placeBoards(count, spanX, z, rotY, x0 = 0) {
  const w = spanX / count;
  for (let i = 0; i < count; i++) {
    const d = boardDefs[(i + Math.floor(Math.abs(x0) / 7)) % boardDefs.length];
    const front = new THREE.MeshToonMaterial({ map: boardTexture(...d), gradientMap });
    boardMats.push(front);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, 0.25), [toon(0xffffff), toon(0xffffff), toon(0xffffff), toon(0xffffff), front, toon(0x9999aa)]);
    // Round 18 fix above: the back face was 0x99a = deep navy (not grey 0x9999aa) - it showed as a navy band from the attack camera
    const local = -spanX / 2 + w * (i + 0.5);
    m.position.set(x0 + Math.cos(rotY) * local, 0.6, z - Math.sin(rotY) * local);
    m.rotation.y = rotY; m.castShadow = true;
    boardsRoot.add(m);
  }
}
placeBoards(7, 56, GOAL_Z - 10, 0);
placeBoards(8, 56, 40, Math.PI);   // Round 19: was z=6.5 ("behind the classic camera") - the attack chase camera sits past it, so its grey backs filled the bottom of the screen as a band. Now at the real pitch end (pitch runs to z=+43).
placeBoards(7, 64, -4, Math.PI / 2, -34);
placeBoards(7, 64, -4, -Math.PI / 2, 34);

// stands with animated crowd (instanced)
const crowdSpots = [];
function stand(x, z, rotY, width) {
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(width, 0.9, 1.4), toon(r % 2 ? COLORS.stand : COLORS.standDark));
    const lx = 0, ly = 0.45 + r * 0.9, lz = -r * 1.4;
    step.position.set(x + Math.sin(rotY) * lz + Math.cos(rotY) * lx, ly, z + Math.cos(rotY) * lz - Math.sin(rotY) * lx);
    step.rotation.y = rotY; step.castShadow = true; step.receiveShadow = true;
    scene.add(step);
    const n = Math.floor(width / 1.1);
    for (let i = 0; i < n; i++) {
      const lxx = -width / 2 + (i + 0.5) * (width / n);
      crowdSpots.push({
        x: x + Math.sin(rotY) * lz + Math.cos(rotY) * lxx,
        y: ly + 0.45,
        z: z + Math.cos(rotY) * lz - Math.sin(rotY) * lxx,
        phase: Math.random() * 6.28, speed: 3 + Math.random() * 3,
        color: COLORS.crowd[Math.floor(Math.random() * COLORS.crowd.length)],
      });
    }
  }
}
stand(0, GOAL_Z - 12, 0, 64);
stand(-37, -6, Math.PI / 2, 52);
stand(37, -6, -Math.PI / 2, 52);
const crowdGeo = new THREE.SphereGeometry(0.42, 10, 8);
const crowd = new THREE.InstancedMesh(crowdGeo, toon(0xffffff), crowdSpots.length);
const tmpObj = new THREE.Object3D();
crowdSpots.forEach((s, i) => crowd.setColorAt(i, new THREE.Color(s.color)));
crowd.castShadow = false;
scene.add(crowd);
function updateCrowd(t, excite) {
  crowdSpots.forEach((s, i) => {
    const bounce = Math.abs(Math.sin(t * s.speed + s.phase)) * (0.08 + excite * 0.55);
    tmpObj.position.set(s.x, s.y + bounce, s.z);
    tmpObj.scale.set(1, 1 + bounce * 0.3, 1);
    tmpObj.updateMatrix();
    crowd.setMatrixAt(i, tmpObj.matrix);
  });
  crowd.instanceMatrix.needsUpdate = true;
}

// ---------- Round 15 stadium dressing: cartoon crowd, roofs, bunting, big screen, LED glow, floodlights ----------
// Billboard crowd: one GPU draw call, the bounce happens in the vertex shader (medium+; low keeps the old spheres untouched)
function crowdAtlas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  const drawFig = (x, arms, extra) => {
    g.save(); g.translate(x, 0);
    if (arms) {   // raised arms behind the body
      g.strokeStyle = '#ffffff'; g.lineWidth = 15; g.lineCap = 'round';
      g.beginPath(); g.moveTo(30, 104); g.lineTo(12, 42); g.moveTo(98, 104); g.lineTo(116, 42); g.stroke();
    }
    g.fillStyle = '#ffffff';   // white body, tinted per instance in the shader
    g.beginPath(); g.moveTo(20, 128); g.quadraticCurveTo(24, 76, 64, 70); g.quadraticCurveTo(104, 76, 108, 128); g.closePath(); g.fill();
    g.fillStyle = '#e8b88a';   // head stays skin colored
    g.beginPath(); g.arc(64, 48, 23, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3a2a1a';   // hair cap
    g.beginPath(); g.arc(64, 42, 21, Math.PI, 0); g.fill();
    if (extra === 'flag') { g.strokeStyle = '#8a5a2a'; g.lineWidth = 5; g.beginPath(); g.moveTo(116, 42); g.lineTo(116, 6); g.stroke(); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(116, 6); g.lineTo(84, 12); g.lineTo(116, 22); g.closePath(); g.fill(); }
    if (extra === 'scarf') { g.fillStyle = 'rgba(40,40,60,0.85)'; g.fillRect(36, 84, 56, 11); }
    g.restore();
  };
  drawFig(0, false); drawFig(128, true); drawFig(256, true, 'flag'); drawFig(384, false, 'scarf');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const crowdMat2 = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uExcite: { value: 0 }, uAnim: { value: 1 }, uMap: { value: crowdAtlas() }, uWaveX: { value: 0 }, uWaveAmp: { value: 0 } },
  vertexShader: `
    attribute vec3 offset; attribute vec3 icolor; attribute vec2 anim; attribute float vtype;
    uniform float uTime, uExcite, uAnim, uWaveX, uWaveAmp;
    varying vec2 vUv; varying vec3 vColor;
    void main() {
      vUv = vec2((uv.x + vtype) * 0.25, uv.y);
      vColor = icolor;
      vec3 o = offset;
      o.y += abs(sin(uTime * anim.y + anim.x)) * (0.08 + uExcite * 0.55) * uAnim;
      float wdx = o.x - uWaveX;   // Round 55: the goal wave and the near-miss gasp travel through the stand
      o.y += uWaveAmp * exp(-wdx * wdx * 0.06) * uAnim;
      vec4 mv = modelViewMatrix * vec4(o, 1.0);
      mv.xy += position.xy * vec2(1.15, 1.6);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `
    uniform sampler2D uMap;
    varying vec2 vUv; varying vec3 vColor;
    void main() {
      vec4 t = texture2D(uMap, vUv);
      if (t.a < 0.4) discard;
      float w = step(0.95, t.r) * step(0.95, t.g) * step(0.95, t.b);   // tint only the white shirt
      gl_FragColor = vec4(t.rgb * mix(vec3(1.0), vColor, w), 1.0);
    }`,
});
const crowdGeo2 = new THREE.InstancedBufferGeometry();
{
  const plane = new THREE.PlaneGeometry(1, 1);
  crowdGeo2.index = plane.index; crowdGeo2.setAttribute('position', plane.attributes.position); crowdGeo2.setAttribute('uv', plane.attributes.uv);
  const n = crowdSpots.length;
  const offs = new Float32Array(n * 3), cols = new Float32Array(n * 3), anims = new Float32Array(n * 2), types = new Float32Array(n);
  const tmpC = new THREE.Color();
  crowdSpots.forEach((s, i) => {
    offs.set([s.x, s.y + 0.45, s.z], i * 3);
    tmpC.set(s.color); cols.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    anims.set([s.phase, s.speed], i * 2);
    types[i] = [0, 0, 0, 1, 1, 2, 3][i % 7];   // mostly plain fans, some with arms up, a few flags and scarves
  });
  crowdGeo2.setAttribute('offset', new THREE.InstancedBufferAttribute(offs, 3));
  crowdGeo2.setAttribute('icolor', new THREE.InstancedBufferAttribute(cols, 3));
  crowdGeo2.setAttribute('anim', new THREE.InstancedBufferAttribute(anims, 2));
  crowdGeo2.setAttribute('vtype', new THREE.InstancedBufferAttribute(types, 1));
}
const crowd2 = new THREE.Mesh(crowdGeo2, crowdMat2);
crowd2.frustumCulled = false;
scene.add(crowd2);

// stand roofs with posts + a fascia board, each with a string of bunting
const roofG = new THREE.Group(); scene.add(roofG);
const buntPalette = [0xff5fa2, 0xffd23f, 0x4fc3f7, 0x5bd16b, 0xff9ecb];
function roof(x, z, rotY, width) {
  const g = new THREE.Group();
  const top = withOutline(new THREE.Mesh(new THREE.BoxGeometry(width + 2, 0.5, 11), toon(COLORS.standDark)), 0.05);
  top.position.y = 9.4; top.rotation.x = 0.16; top.castShadow = true; g.add(top);
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(width + 2, 1.0, 0.35), toon(COLORS.stand));
  fascia.position.set(0, 8.75, 4.4); g.add(fascia);
  for (const px of [-width / 2 + 2, 0, width / 2 - 2]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 9, 8), toon(COLORS.standDark));
    p.position.set(px, 4.5, 3.6); g.add(p);
  }
  // bunting: one instanced string of little triangles hanging from the fascia
  const n = Math.floor(width / 1.7);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute([-0.35, 0, 0, 0.35, 0, 0, 0, -0.55, 0], 3));
  tg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
  tg.computeVertexNormals();
  const bunt = new THREE.InstancedMesh(tg, new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap, side: THREE.DoubleSide }), n);
  const d = new THREE.Object3D(); const col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const lx = -width / 2 + (i + 0.5) * (width / n);
    d.position.set(lx, 8.25 - Math.sin((i / Math.max(1, n - 1)) * Math.PI) * 0.35, 4.35);
    d.updateMatrix();
    bunt.setMatrixAt(i, d.matrix);
    bunt.setColorAt(i, col.set(buntPalette[i % buntPalette.length]));
  }
  bunt.castShadow = true; g.add(bunt);
  g.position.set(x + Math.sin(rotY) * -6.5, 0, z + Math.cos(rotY) * -6.5);
  g.rotation.y = rotY;
  roofG.add(g);
}
roof(0, GOAL_Z - 12, 0, 64);
roof(-37, -6, Math.PI / 2, 52);
roof(37, -6, -Math.PI / 2, 52);

// big screen on the back stand: shows the game name, shouts on a goal
const screenG = new THREE.Group(); scene.add(screenG);
const bigScreen = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const draw = (txt, bg) => {
    g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 10; g.strokeRect(10, 10, 492, 236);
    g.fillStyle = '#ffffff'; g.font = '900 92px Cairo, Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.fillText(txt, 256, 132, 460);
  };
  draw('كابتن جواد', '#14233f');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(10.2, 5.4, 0.3), toon(COLORS.ink));
  frame.position.set(0, 7.6, GOAL_Z - 16.2); screenG.add(frame);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 4.6), new THREE.MeshBasicMaterial({ map: t }));
  m.position.set(0, 7.6, GOAL_Z - 16.0); screenG.add(m);
  if (document.fonts && document.fonts.load) document.fonts.load('900 92px Cairo').then(() => { draw('كابتن جواد', '#14233f'); t.needsUpdate = true; });
  let timer = 0;
  return {
    goal() { draw('جوووول!', '#d6335f'); t.needsUpdate = true; clearTimeout(timer); timer = setTimeout(() => { draw('كابتن جواد', '#14233f'); t.needsUpdate = true; }, 5000); },
  };
})();

// floodlight pylons: poles, glowing heads and light cones, switched on for the evening and night worlds (4-6)
const floods = (() => {
  const g = new THREE.Group();
  const gc = document.createElement('canvas'); gc.width = gc.height = 64;
  const gg = gc.getContext('2d'); const gr = gg.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,244,200,1)'); gr.addColorStop(1, 'rgba(255,244,200,0)');
  gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(gc);
  for (const [x, z] of [[-26, -34], [26, -34], [-26, 14], [26, 14]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 14, 8), toon(0x3a4660));
    pole.position.set(x, 7, z); pole.castShadow = true; g.add(pole);
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.6), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
    head.position.set(x, 14.2, z); g.add(head);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff2c0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 }));
    glow.scale.set(7, 7, 1); glow.position.set(x, 14.2, z); g.add(glow);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(7.5, 15, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3c8, transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.set(x, 7.1, z); g.add(cone);
  }
  g.visible = false;
  scene.add(g);
  return g;
})();
let curWorld = 1;
// golden glow that floods the goal mouth when a goal goes in (medium and up)
const goalGlow = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,215,90,0.95)'); gr.addColorStop(1, 'rgba(255,180,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: 0xffd75a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  s.position.set(0, GOAL_H / 2, GOAL_Z - 0.5); s.scale.set(14, 10, 1);
  scene.add(s);
  return s;
})();
let goalGlowT = 0;
function setWorldExtras(w) { curWorld = w || 1; applyStadiumLook(); }   // free play (w=0) dresses like the morning world
function applyStadiumLook() {
  const lv = gfx.level, ex = window.__gfxExtras !== false;
  crowd.visible = lv === 'low';   // low stays exactly as it was: simple bouncing spheres
  crowd2.visible = lv !== 'low';
  roofG.visible = lv !== 'low';
  screenG.visible = lv !== 'low';
  floods.visible = curWorld >= 4 && lv !== 'low';
  clouds2.forEach((c) => { c.visible = ex && lv !== 'low'; });
  raysG.visible = ex && (lv === 'high' || lv === 'ultra');
  birdG.visible = ex && lv !== 'low' && curWorld >= 1 && curWorld <= 3;
  birds.forEach((b, i) => { b.g.visible = lv === 'medium' ? i < 3 : true; });
  stars.visible = lv !== 'low' && curWorld === 5;
  if (lv === 'low') boardMats.forEach((m) => m.emissive.set(0x000000));
}

// trees around the pitch
function tree(x, z, s = 1) {
  const g = new THREE.Group();
  const trunk = withOutline(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 10), toon(COLORS.trunk)), 0.05);
  trunk.position.y = 1.1; trunk.castShadow = true;
  const l1 = withOutline(new THREE.Mesh(new THREE.SphereGeometry(1.9, 14, 12), toon(COLORS.leaf)), 0.07);
  l1.position.y = 3.6; l1.castShadow = true;
  const l2 = withOutline(new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 12), toon(COLORS.leaf2)), 0.06);
  l2.position.set(0.9, 4.5, 0.3); l2.castShadow = true;
  g.add(trunk, l1, l2);
  g.position.set(x, 0, z); g.scale.setScalar(s);
  scene.add(g);
}
[[-44, -30, 1.2], [-47, -14, 1], [-45, 2, 1.3], [44, -28, 1.1], [47, -10, 1.3], [45, 6, 1], [-30, -52, 1.4], [28, -53, 1.2], [-12, -56, 1.5], [14, -57, 1.3], [-52, -40, 1.5], [52, -42, 1.4]].forEach(([x, z, s]) => tree(x, z, s));
// little neighborhood houses behind the stand
const houseCols = [0xff9ecb, 0xffd23f, 0x4fc3f7, 0xff8a3d, 0x9be07a];
for (let i = 0; i < 9; i++) {
  const w = 5 + (i % 3), h = 4 + (i % 4);
  const b = withOutline(new THREE.Mesh(new THREE.BoxGeometry(w, h, 5), toon(houseCols[i % houseCols.length])), 0.08);
  b.position.set(-40 + i * 10, h / 2, GOAL_Z - 26 - (i % 2) * 4);
  b.castShadow = true;
  const roof = withOutline(new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 2.2, 4), toon(COLORS.orange)), 0.08);
  roof.position.y = h / 2 + 1.1; roof.rotation.y = Math.PI / 4;
  b.add(roof);
  scene.add(b);
}
// corner flags
const flags = [];
[[-33, GOAL_Z], [33, GOAL_Z]].forEach(([x, z]) => {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 8), toon(0xffffff));
  pole.position.set(x, 0.9, z);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55, 6, 1), new THREE.MeshToonMaterial({ color: COLORS.yellow, gradientMap, side: THREE.DoubleSide }));
  fl.position.set(x + 0.45, 1.5, z);
  scene.add(pole, fl); flags.push(fl);
});

// ---------- ball (classic football: 12 black pentagons, 20 white hexagons) ----------
function classicBallGeometry(r) {
  const geo = new THREE.SphereGeometry(r, 144, 96);
  const phi = (1 + Math.sqrt(5)) / 2;
  const verts = [[0, 1, phi], [0, -1, phi], [0, 1, -phi], [0, -1, -phi], [1, phi, 0], [-1, phi, 0], [1, -phi, 0], [-1, -phi, 0], [phi, 0, 1], [-phi, 0, 1], [phi, 0, -1], [-phi, 0, -1]].map((v) => new THREE.Vector3(...v).normalize());
  const faces = [[0, 1, 8], [0, 8, 4], [0, 4, 5], [0, 5, 9], [0, 9, 1], [1, 6, 8], [8, 6, 10], [8, 10, 4], [4, 10, 2], [4, 2, 5], [5, 2, 11], [5, 11, 9], [9, 11, 7], [9, 7, 1], [1, 7, 6], [3, 6, 7], [3, 7, 11], [3, 11, 2], [3, 2, 10], [3, 10, 6]];
  const centers = verts.map((v) => ({ v, black: true }));
  faces.forEach((f) => centers.push({ v: verts[f[0]].clone().add(verts[f[1]]).add(verts[f[2]]).normalize(), black: false }));
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const n = new THREE.Vector3();
  const dark = new THREE.Color(0x232c4a), white = new THREE.Color(0xffffff), seam = new THREE.Color(0x8d97b3);
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    let d1 = -2, d2 = -2, black = false;
    for (const c of centers) {
      const d = n.dot(c.v) + (c.black ? 0.045 : 0);
      if (d > d1) { d2 = d1; d1 = d; black = c.black; } else if (d > d2) { d2 = d; }
    }
    const edge = d1 - d2;                                 // small near a border
    const col = black ? dark.clone() : white.clone();
    if (!black && edge < 0.016) col.lerp(seam, 1 - edge / 0.016);
    cols.set([col.r, col.g, col.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}
const ballGeo = classicBallGeometry(BALL_R);
const ballMesh = new THREE.Mesh(ballGeo, toon(0xffffff, { vertexColors: true }));
ballMesh.castShadow = true;
withOutline(ballMesh, 0.012);
ballMesh.castShadow = true;
const ballHolder = new THREE.Group();
ballHolder.add(ballMesh);
// a small soft shine on the ball (does not spin with the ball, like a light reflection)
const shine = new THREE.Mesh(new THREE.CircleGeometry(0.031, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, fog: false }));
shine.scale.set(1.3, 0.8, 1);
shine.position.set(-0.05, 0.07, 0.115);
shine.rotation.z = 0.5;
ballHolder.add(shine);
scene.add(ballHolder);
const trail = [];
for (let i = 0; i < 16; i++) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? COLORS.yellow : COLORS.orange, transparent: true, opacity: 0 }));
  m.visible = false;
  scene.add(m); trail.push(m);
}
// special balls from the shop: a colour tint on the ball and its own trail colours
const BALL_LOOK = {
  k_classic: { tint: 0xffffff, glow: 0x000000, t: [COLORS.yellow, COLORS.orange] },
  k_gold: { tint: 0xffd23f, glow: 0x3a2a00, t: [0xffd23f, 0xfff3a0] },
  k_fire: { tint: 0xff7a3a, glow: 0x4a1000, t: [0xff3d00, 0xffa000] },
  k_glow: { tint: 0x9dffc4, glow: 0x1a8a50, t: [0x7dffb0, 0xffffff] },
  k_ice: { tint: 0xa8f0ff, glow: 0x103a50, t: [0x8be9ff, 0xffffff] },
};
function applyBall() {
  const it = shop.equipped('balls'), L = BALL_LOOK[it ? it.id : 'k_classic'] || BALL_LOOK.k_classic;
  ballMesh.material.color.setHex(L.tint);
  if (ballMesh.material.emissive) ballMesh.material.emissive.setHex(L.glow);
  trail.forEach((m, i) => m.material.color.setHex(L.t[i % 2]));
  ribbonColors(L.t[0], L.t[1]);
}

// Round 15: a ribbon trail on high/ultra (medium and low keep the sphere trail)
const RIB_N = 22;
const ribGeo = new THREE.BufferGeometry();
const ribPos = new Float32Array(RIB_N * 2 * 3);
const ribCol = new Float32Array(RIB_N * 2 * 3);
ribGeo.setAttribute('position', new THREE.BufferAttribute(ribPos, 3));
ribGeo.setAttribute('color', new THREE.BufferAttribute(ribCol, 3));
{
  const idx = [];
  for (let i = 0; i < RIB_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  ribGeo.setIndex(idx);
}
const ribbon = new THREE.Mesh(ribGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
ribbon.frustumCulled = false; ribbon.visible = false; scene.add(ribbon);
const ribHist = new Float32Array(RIB_N * 3);
let ribFade = 0;
const ribT1 = new THREE.Vector3(), ribT2 = new THREE.Vector3(), ribT3 = new THREE.Vector3();
function ribbonColors(c1, c2) {   // gradient fading to black; additive blending turns black into invisible
  const a = new THREE.Color(c1), b = new THREE.Color(c2), t = new THREE.Color();
  for (let i = 0; i < RIB_N; i++) {
    const f = 1 - i / (RIB_N - 1);
    t.copy(a).lerp(b, i % 2).multiplyScalar(f * f);
    ribCol.set([t.r, t.g, t.b], i * 6); ribCol.set([t.r, t.g, t.b], i * 6 + 3);
  }
  ribGeo.attributes.color.needsUpdate = true;
}
function ribbonUpdate() {
  ribHist.copyWithin(3, 0, (RIB_N - 1) * 3);
  ribHist[0] = ball.position.x; ribHist[1] = ball.position.y; ribHist[2] = ball.position.z;
  for (let i = 0; i < RIB_N; i++) {
    const x = ribHist[i * 3], y = ribHist[i * 3 + 1], z = ribHist[i * 3 + 2];
    ribT1.set(x - camera.position.x, y - camera.position.y, z - camera.position.z);
    ribT2.set(0, 1, 0);
    ribT3.crossVectors(ribT1, ribT2).normalize().multiplyScalar(0.02 + 0.2 * (1 - i / RIB_N));
    ribPos.set([x - ribT3.x, y - ribT3.y, z - ribT3.z], i * 6);
    ribPos.set([x + ribT3.x, y + ribT3.y, z + ribT3.z], i * 6 + 3);
  }
  ribGeo.attributes.position.needsUpdate = true;
}

// impact ring + dust where the ball lands (medium and up)
const impactRings = [];
{
  const g = new THREE.RingGeometry(0.18, 0.26, 20);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xfff2c8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m);
    impactRings.push({ m, t: 1, s: 1 });
  }
}
let prevVy = 0;
function impactFx(x, z, power) {
  const r = impactRings.find((q) => q.t >= 1);
  if (r) { r.t = 0; r.s = 0.6 + power; r.m.visible = true; r.m.position.set(x, 0.03, z); }
  for (let i = 0; i < 6; i++) spawn(new THREE.Vector3(x, 0.12, z), new THREE.Vector3((Math.random() - 0.5) * 3 * power, 1 + Math.random() * 2 * power, (Math.random() - 0.5) * 3 * power), 0xc8b08a, 0.7, -5, 0.5);
}
shop.listeners.push(applyBall); applyBall();
// a soft blob shadow under the ball (always visible, even high in the air)
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: 0x0b2a12, transparent: true, opacity: 0.35, depthWrite: false }));
blob.rotation.x = -Math.PI / 2; scene.add(blob);

// ---------- physics ----------
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -14, 0) });
const matBall = new CANNON.Material('ball');
const matGround = new CANNON.Material('ground');
const matPost = new CANNON.Material('post');
const matNet = new CANNON.Material('net');
world.addContactMaterial(new CANNON.ContactMaterial(matBall, matGround, { restitution: 0.55, friction: 0.35 }));
world.addContactMaterial(new CANNON.ContactMaterial(matBall, matPost, { restitution: 0.65, friction: 0.1 }));
world.addContactMaterial(new CANNON.ContactMaterial(matBall, matNet, { restitution: 0.08, friction: 0.9 }));
const ground = new CANNON.Body({ mass: 0, material: matGround, shape: new CANNON.Plane() });
ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(ground);
function staticBox(hx, hy, hz, x, y, z, mat, rotZ = 0) {
  const b = new CANNON.Body({ mass: 0, material: mat, shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)) });
  b.position.set(x, y, z);
  if (rotZ) b.quaternion.setFromEuler(0, 0, rotZ);
  world.addBody(b);
}
const PR = 0.1;
staticBox(PR, GOAL_H / 2, PR, -GOAL_W / 2, GOAL_H / 2, GOAL_Z, matPost);
staticBox(PR, GOAL_H / 2, PR, GOAL_W / 2, GOAL_H / 2, GOAL_Z, matPost);
staticBox(GOAL_W / 2 + PR, PR, PR, 0, GOAL_H, GOAL_Z, matPost);
staticBox(GOAL_W / 2, GOAL_H / 2 + 1, 0.2, 0, GOAL_H / 2, GOAL_Z - GOAL_D, matNet);                // back net
staticBox(0.2, GOAL_H / 2 + 1, GOAL_D / 2, -GOAL_W / 2, GOAL_H / 2, GOAL_Z - GOAL_D / 2, matNet);  // left net
staticBox(0.2, GOAL_H / 2 + 1, GOAL_D / 2, GOAL_W / 2, GOAL_H / 2, GOAL_Z - GOAL_D / 2, matNet);   // right net
staticBox(GOAL_W / 2, 0.2, GOAL_D / 2, 0, GOAL_H + 0.1, GOAL_Z - GOAL_D / 2, matNet);              // roof net
const ball = new CANNON.Body({ mass: 0.45, material: matBall, shape: new CANNON.Sphere(BALL_R), linearDamping: 0.06, angularDamping: 0.05 });
ball.addEventListener('collide', (e) => { if (e.body && e.body.material === matPost && state.phase === 'flying') { sfx('post'); camFx.shake = 0.5; oohT = 0; oohX = ball.position.x; } });   // Round 55: the post shivers the camera and the crowd gasps
// Round 55: crowd wave (goal) and gasp (near miss) state for the shader crowd
let waveT = -1, oohT = -1, oohX = 0;
world.addBody(ball);

// ---------- game state ----------
const state = { ballScreen: { x: 0, y: 0 }, phase: 'ready', t: 0, goals: 0, shots: 0, scored: false, shotTime: 0, excite: 0, netWobble: 0, squash: 0, finalT: 0 };
// Round 55: dynamic camera feel (medium/high quality only, and only when the extras switch is on).
// fly: dip-and-follow while the ball is in the air. boost: FOV swell with shot power. goal: a small dolly
// toward the goal when it goes in. shake: a half-second shiver on a post hit. Nothing moves while the child aims.
const camFx = { fly: 0, goal: 0, shake: 0, boost: 0 };
let baseFovDeg = 75;   // refreshed by onResize; per-frame FOV effects multiply onto it
function camFov() { return 2 * Math.atan(Math.tan(baseFovDeg * Math.PI / 360) * (1 + camFx.boost) / zoom) * 180 / Math.PI; }
const _goalLook = new THREE.Vector3(0, 1.3, GOAL_Z);
const $ = (id) => document.getElementById(id);
const goalEl = $('goal'), hintEl = $('hint');
let resetTimer = null;
let s2 = null;
let attack = null;   // created after levels init; hooks only fire on a tap, long after boot
let look = null;
function resetBall() {
  clearTimeout(resetTimer);
  if (s2) s2.onReset();
  if (attack && attack.active()) {   // Round 18 fix: inside an attack level the attack owns the restart -
    // ball, carrier and phase go back to the attack's start point, never to the classic shot spot
    attack.onReset();
    state.pending = null; state.scored = false; state.shotFrom = null;
    hintEl.style.opacity = state.hintDone ? 0 : 1;
    trail.forEach((m) => (m.visible = false));
    return;
  }
  if (attack) attack.onReset();
  ball.position.set(BALL_START.x, BALL_START.y, BALL_START.z);
  ball.velocity.setZero(); ball.angularVelocity.setZero();
  ball.quaternion.set(0, 0, 0, 1);
  state.pending = null;
  state.phase = 'ready'; state.scored = false; state.excite = 0; state.shotFrom = null;
  hintEl.style.opacity = state.hintDone ? 0 : 1;   // the hint only shows until the first real shot
  trail.forEach((m) => (m.visible = false));
}
resetBall();
look = initLook({ scene, sun, spawn, ball, ground, state, gradientMap, GOAL_Z, setQuality });

s2 = initStep2({ scene, world, ball, state, toon, withOutline, matBall, goal, GOAL_W, GOAL_H, endShot, showMessage });
window.__s2 = s2;
const setWorldLook = initWorldLook({ skyU, hemi: hemiLight, sun, scene, pitch, crowd });
const mech = initMech({ scene, ball, state, s2, GOAL_Z, say: showMessage });
const levels = initLevels({
  allows: (sc, sh) => mech.allows(sc, sh) && (!attack || attack.allows(sc)),
  configure: (c, m, w) => { s2.configure(c); mech.set(m); setWorldLook(w || 0); setGrade(w || 0); setWorldExtras(w || 0); },
  restart: () => { sfx('whistle'); state.goals = 0; state.shots = 0; $('goals').textContent = 0; $('shots').textContent = 0; resetBall(); },
  finalWin: () => finalWin(),
  replayBusy: () => replay && replay.busy(),   // Round 55: the level end screen waits until the replay finishes
  attack: {
    start: (cur) => { if (!attack) return; mech.set(null); setWorldLook(cur.world || 0); setGrade(cur.world || 0); setWorldExtras(cur.world || 0); attack.start(cur); },
    stop: () => { if (attack) attack.stop(); },
  },
});
window.__levels = levels;
attack = initAttack({ scene, camera, world, ball, state, s2, levels, say: showMessage, sfx, CAM_POS, CAM_LOOK, BALL_START, GOAL_Z, matBall });
const replay = initReplay({ camera, ball, state, s2, levels, gfxLevel: () => gfx.level, GOAL_Z });
window.__attack = attack;
const doReset = () => { goalEl.className = ''; resetBall(); };
const resetBtn = $('reset');
resetBtn.addEventListener('click', doReset);
// a thumb that slides a little cancels a "click" on Android, so the button also reacts at once on touch-down
window.addEventListener('pointerdown', (e) => {
  const r = resetBtn.getBoundingClientRect(), m = 10;
  if (e.clientX >= r.left - m && e.clientX <= r.right + m && e.clientY >= r.top - m && e.clientY <= r.bottom + m) { e.preventDefault(); doReset(); }
}, true);
function showMessage(text, isMiss) {
  goalEl.textContent = text;
  goalEl.className = '';
  void goalEl.offsetWidth;
  goalEl.className = 'show' + (isMiss ? ' miss' : '');
}

// ---------- particles (grass bits on kick, confetti on goal) ----------
const particles = [];
const partGeo = new THREE.PlaneGeometry(0.22, 0.22);
const partMats = new Map();   // one shared material per colour (was one new material per piece)
function spawn(pos, vel, color, life, grav = -9, size = 1) {
  if (!partMats.has(color)) partMats.set(color, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  const m = new THREE.Mesh(partGeo, partMats.get(color));
  m.position.copy(pos); m.scale.setScalar(size);
  scene.add(m);
  particles.push({ m, vel, life, max: life, size, grav, spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8) });
}
function grassBurst() {
  for (let i = 0; i < 14; i++) spawn(new THREE.Vector3(ball.position.x, 0.1, ball.position.z), new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.7) * 4), i % 3 ? COLORS.grassLight : 0x2f8f3a, 0.8);
}
const starGeo = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.22 : 0.5, a = Math.PI / 2 + i * Math.PI / 5; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); return new THREE.ShapeGeometry(s); })();
const starMat = new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide });
function starBurst(n) {   // gold stars fly up from the goal and fall slowly
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(starGeo, starMat); const size = 1.1 + Math.random() * 0.9;
    m.position.set(GOAL_W * (Math.random() - 0.5), GOAL_H * 0.6, GOAL_Z + 0.5); m.scale.setScalar(size); scene.add(m);
    particles.push({ m, vel: new THREE.Vector3((Math.random() - 0.5) * 6, 4 + Math.random() * 4, 1 + Math.random() * 3), life: 2.2, max: 2.2, size, grav: -4, spin: new THREE.Vector3(0, 3 + Math.random() * 5, 0) });
  }
}
function confetti(big) {
  if (big) starBurst(gfx.level === 'ultra' ? 48 : gfx.level === 'high' ? 36 : 26);   // Round 15: denser gold stars on the higher qualities
  for (let i = 0; i < (big ? 150 : 100); i++) {
    const p = new THREE.Vector3(GOAL_W * (Math.random() - 0.5), GOAL_H + 2 + Math.random() * 3, GOAL_Z + 2 + Math.random() * 4);
    spawn(p, new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.2) * 4), COLORS.confetti[i % COLORS.confetti.length], 2.6, -3, 0.6 + Math.random() * 1.1);
  }
}

// ---------- final celebration: the hero lifts the cup under fireworks ----------
const FW_COLORS = [0xffd23f, 0xff5d8f, 0x5dd6ff, 0x8dff5d, 0xffffff, 0xff8c42];
function firework(x, y, z) {   // a ball of coloured sparks that falls as it fades
  for (let i = 0; i < 42; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), sp = 5 + Math.random() * 4.5;
    spawn(new THREE.Vector3(x, y, z), new THREE.Vector3(Math.sin(b) * Math.cos(a) * sp, Math.cos(b) * sp, Math.sin(b) * Math.sin(a) * sp * 0.6), FW_COLORS[i % FW_COLORS.length], 1.7 + Math.random() * 0.6, -3.2, 0.9 + Math.random() * 0.8);
  }
}
const cup = (() => {   // a little gold trophy, built from simple shapes
  const g = new THREE.Group();
  const gold = toon(0xf5b81d), dark = toon(0x7a5200);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.14, 20), dark); base.position.y = 0.07; g.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.22, 16), gold); stem.position.y = 0.25; g.add(stem);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.16, 0.5, 20), gold); bowl.position.y = 0.61; g.add(bowl);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 10, 24), gold); rim.position.y = 0.86; rim.rotation.x = Math.PI / 2; g.add(rim);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 18, Math.PI), gold); h.position.set(s * 0.47, 0.66, 0); h.rotation.z = s * -Math.PI / 2; g.add(h); }
  g.visible = false; scene.add(g);
  return g;
})();
const finalBan = document.createElement('div');
finalBan.style.cssText = 'position:fixed;top:24%;left:50%;transform:translate(-50%,0) scale(0);z-index:60;width:92%;text-align:center;font:900 clamp(26px,8vw,46px) Cairo,sans-serif;color:#ffd23f;-webkit-text-stroke:2px #23324a;text-shadow:0 4px 0 #23324a;transition:transform .55s cubic-bezier(.2,2,.4,1);pointer-events:none';
finalBan.textContent = 'مبروك يا جواد، أنت بطل العالم! 🏆';
document.body.appendChild(finalBan);
const finalFx = { fwT: 0 };
function finalWin() {   // called by levels.js when the last level is won
  state.finalT = 8.2; finalFx.fwT = 0;
  const hp = s2.hero.p ? s2.hero.p.root.position : null;
  if (hp) { cup.position.set(hp.x, 0.9, hp.z + 0.45); cup.rotation.set(0, 0, 0); cup.scale.setScalar(0.01); cup.visible = true; }
  confetti(true); sfx('final');
  finalBan.style.transform = 'translate(-50%,0) scale(1)';
}

// ---------- shooting input ----------
const trailCanvas = document.createElement('canvas');
Object.assign(trailCanvas.style, { position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 5 });
document.body.appendChild(trailCanvas);
const tctx = trailCanvas.getContext('2d');
function sizeTrail() { trailCanvas.width = window.innerWidth * DPR; trailCanvas.height = window.innerHeight * DPR; }
sizeTrail();
let pts = null, activeId = null;
function clearTrail() { tctx.clearRect(0, 0, trailCanvas.width, trailCanvas.height); }
function strokePath(draw, w, col) {
  tctx.lineWidth = w * DPR; tctx.strokeStyle = col; tctx.lineCap = 'round'; tctx.lineJoin = 'round';
  tctx.beginPath(); draw(); tctx.stroke();
}
function drawSwipe(skipClear) {
  if (!skipClear) clearTrail();
  if (!pts || pts.length < 2) return;
  const S = Math.min(window.innerWidth, window.innerHeight);
  const wid = Math.max(10, S * 0.03);
  const P = (q) => [q.x * DPR, q.y * DPR];
  // the finger trail: thick yellow line with a dark edge, so it is easy to see on a phone
  const line = () => pts.forEach((q, i) => (i ? tctx.lineTo(...P(q)) : tctx.moveTo(...P(q))));
  strokePath(line, wid + 6, '#1d2740');
  strokePath(line, wid, '#ffd23f');
}
const isBtn = (e) => e.target && e.target.closest && e.target.closest('.btn, .ui');
window.addEventListener('pointerdown', (e) => {
  if (isBtn(e) || (state.phase !== 'ready' && !(attack && attack.awaiting())) || pts || fingers.size > 1 || pinch) return;
  activeId = e.pointerId;
  pts = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
  hintEl.style.opacity = 0;
  try { e.target.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
});
window.addEventListener('pointermove', (e) => {
  if (!pts || e.pointerId !== activeId) return;
  const last = pts[pts.length - 1];
  if (Math.hypot(e.clientX - last.x, e.clientY - last.y) < 2) return;
  pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
  state.dbg = pts;
  drawSwipe();
});
function endSwipe(e, cancelled) {
  if (!pts || e.pointerId !== activeId) return;
  if (e.type === 'pointerup' && (e.clientX !== pts[pts.length - 1].x || e.clientY !== pts[pts.length - 1].y)) pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
  const p = pts; pts = null; activeId = null; clearTrail();
  kick(p);
}
window.addEventListener('pointerup', (e) => endSwipe(e));
window.addEventListener('pointercancel', (e) => endSwipe(e, true));   // a phone may cancel a swipe: we still use it
window.addEventListener('contextmenu', (e) => e.preventDefault());

function kick(p) {
  if (attack && attack.handleSwipe(p)) return;   // attack mode: this swipe was a pass
  const atkO = attack && attack.shooting() ? attack.shotOrigin() : null;   // Round 18: attack shots leave from where the carrier stands
  const atkT = atkO && attack.shotTargetX ? attack.shotTargetX() : null;   // Round 22: the arrow head's goal-line x (attack only)
  const sh = atkO ? computeShotFrom(atkO.x, atkO.z, p, window.innerWidth, window.innerHeight, attack.shotCam(), typeof atkT === 'number' ? atkT : undefined) : computeShot(p, window.innerWidth, window.innerHeight);
  if (!sh.ok) { hintEl.style.opacity = 1; showMessage('اسحب للأعلى!', true); return; }
  if (mech.onSwipe(sh)) return;
  const launch = () => {
    state.hintDone = true; hintEl.style.opacity = 0;
    state.shotFrom = atkO ? { x: atkO.x, z: atkO.z } : null;   // Round 18: relative miss rules for attack shots
    const dir = new THREE.Vector3(Math.sin(sh.yaw), 0, -Math.cos(sh.yaw)).normalize();
    ball.velocity.set(dir.x * sh.spd * Math.cos(sh.loft), sh.spd * Math.sin(sh.loft) * 1.15 + 1.5, dir.z * sh.spd * Math.cos(sh.loft));
    ball.angularVelocity.set(-sh.spd * 0.9, sh.spinY, 0);
    s2.onKick(sh);
    sfx('kick');
    state.phase = 'flying'; state.shotTime = 0; state.squash = 1; state.cross = null;
    replay.arm();   // Round 55: start recording the flight for a possible goal replay
    grassBurst();
  };
  state.shots++; state.last = sh;
  camFx.boost = 0.05 + sh.power * 0.13;   // Round 55: a harder shot swells the view for a sense of speed
  $('shots').textContent = state.shots;
  // the shooter runs up first, the ball leaves when his foot arrives (in attack mode the friend shoots)
  const wait = attack && attack.shooting() ? (attack.kickRunup() || 0) : (s2.heroKick ? s2.heroKick() : 0);
  if (wait > 0) { state.phase = 'kicking'; state.pending = { t: wait, fn: launch }; } else launch();
}

// ---------- main loop ----------
const clock = new THREE.Clock();
const spinQ = new THREE.Quaternion(), extraSpin = new THREE.Quaternion(), spinAxis = new THREE.Vector3(1, 0, 0);
const tmpV = new THREE.Vector3();
// the crowd chant: shown as big words for a moment (no sound files in the game)
const chantEl = document.getElementById('chant');
function chant() {
  if (!chantEl) return;
  chantEl.classList.remove('go'); void chantEl.offsetWidth; chantEl.classList.add('go');
}
function endShot(scored) {
  if (state.phase === 'done') return;
  state.phase = 'done';
  // verification-round fix: ask the level mechanics BEFORE celebrating. A ball in the net that the mechanics
  // veto (outside the small goal, too weak, ...) is not a goal: no 'جوووول', no confetti, no goals-counter bump -
  // only the veto reason shows (before, the celebration and the veto message fought and the counter went up anyway).
  let vetoed = false;
  if (scored && !(mech.allows(true, state.last) && (!attack || attack.allows(true)))) { scored = false; vetoed = true; }
  if (scored) {
    state.goals++; $('goals').textContent = state.goals;
    const star = s2.bonus(state.cross); if (star) { s2.addStar(); look.sparkle(state.cross); }
    look.flash();
    showMessage(star ? 'هدف الزاوية!' : 'جوووول!', false); confetti(!!star); state.excite = 1; state.netWobble = 1.6; if (star) state.slowT = 1.9; bigScreen.goal(); if (gfx.level !== 'low') goalGlowT = 1;
    camFx.goal = 1;   // Round 55: a small dolly toward the goal, then back
    waveT = 0;        // Round 55: the crowd wave starts at one end of the stand
    if (s2.react) s2.react(true);   // Round 55: wall holds its head, keeper slumps, two friends run to Jawad
    netHit.x = ball.position.x; netHit.y = Math.min(GOAL_H, Math.max(0.2, ball.position.y)); netHit.t = 1;
    chant(); sfx('goal');
    coachSay(star ? 'corner' : 'goal');
  } else {
    if (!state.saved && !vetoed) showMessage('حاول مرة ثانية يا بطل!', true);   // the veto reason is already on screen
    coachSay(state.saved ? 'save' : 'miss');
    if (state.saved) { sfx('save'); sfx('groan'); if (s2.react) s2.react(false); }   // Round 55: crowd groans, keeper celebrates his save
    else if (state.cross && ((Math.abs(state.cross.x) > 2.7 && Math.abs(state.cross.x) < 5.4) || (state.cross.y > 1.7 && state.cross.y < 3.8))) {   // just past the post or the bar
      sfx('ooh'); oohT = 0; oohX = state.cross.x;
    }
  }
  if (s2.heroReact) s2.heroReact(scored);
  levels.onShot(scored, state.cross, state.last, scored && s2.bonus(state.cross));
  const replayWait = replay.maybe(scored, scored && !!s2.bonus(state.cross));   // Round 55: goal replay (high quality, levels only); corner goals keep their own slow-mo
  const doReset = () => { if (replay.busy()) { resetTimer = setTimeout(doReset, 400); return; } goalEl.className = ''; resetBall(); };   // the ball never resets while a replay is pending or playing
  resetTimer = setTimeout(doReset, replayWait || (scored ? 2600 : 1800));
}
function physicsStep(dt) {
  if (state.phase === 'replay') return;   // Round 55: the replay drives the ball and keeper by hand
  s2.fixed(dt); mech.fixed(dt);
  if (attack) attack.fixed(dt);
  if (attack) attack.update(dt);   // Round 18 fix: this call was missing - the mates' and defenders' mixers never advanced, so they stood in a frozen T-pose
  if (state.phase === 'flying' || state.phase === 'done' || state.phase === 'atkpass') {
    // Magnus effect: a sideways push from the spin, which makes the curve
    const w = ball.angularVelocity, v = ball.velocity;
    const k = 0.03;
    w.y *= 1 - 1.5 * dt; // the spin fades, so the curve eases out
    ball.applyForce(new CANNON.Vec3(k * (w.y * v.z - w.z * v.y), k * (w.z * v.x - w.x * v.z) * 0.0, k * (w.x * v.y - w.y * v.x)));
  }
  world.step(1 / 240, dt, 8);
}
let acc = 0;
function step(dt) {
  // fixed 1/60 s steps, so the ball curves and flies the same on every phone, fast or slow
  acc = Math.min(acc + dt, 0.1);
  while (acc >= 1 / 60) { acc -= 1 / 60; physicsStep(1 / 60); }
  if (state.phase === 'kicking' && state.pending) { state.pending.t -= dt; if (state.pending.t <= 0) { const f = state.pending.fn; state.pending = null; f(); } }
  if (state.phase === 'flying') {
    state.shotTime += dt;
    const bp = ball.position;
    if (!state.cross && bp.z < GOAL_Z) state.cross = { x: +bp.x.toFixed(2), y: +bp.y.toFixed(2) };
    // verification-round fix (Ali's go): a keeper touch no longer kills the goal silently. Only a ball that
    // still ends up inside the net counts; a real save never reaches the line, so his saves are unchanged.
    if (!state.scored && bp.z < GOAL_Z - 0.2 && Math.abs(bp.x) < GOAL_W / 2 - 0.1 && bp.y < GOAL_H - 0.1) {
      state.scored = true; endShot(true);
    }
    const slow = ball.velocity.length() < 0.6 && bp.y < BALL_R + 0.15;
    if (state.shotFrom) {   // Round 18: attack shots end relative to the shooting point; levels 1-30 keep the old values
      if (state.shotTime > 6 || slow || bp.z < GOAL_Z - 12 || Math.abs(bp.x) > 40 || bp.z > state.shotFrom.z + 3) endShot(state.scored);
    } else {
      if (state.shotTime > 4.2 || slow || bp.z < GOAL_Z - 12 || Math.abs(bp.x) > 40) endShot(state.scored);
      if (bp.z > -2) endShot(false);
    }
  }
}
const perf = (window.__perf = { fps: 0, min: 0, loadMs: null, acc: 0, n: 0, lo: 999, last: 0 });
function frame() {
  if (hiddenPause) { requestAnimationFrame(frame); return; }   // Round 55: frozen while the app is in the background
  const rawDt = clock.getDelta();
  // slow motion for a corner goal: the world runs at 30 percent speed for about 2 seconds, then eases back
  state.slowT = Math.max(0, (state.slowT || 0) - rawDt);
  state.slow = state.slow == null ? 1 : state.slow; state.slow += ((state.slowT > 0 ? 0.3 : 1) - state.slow) * Math.min(1, rawDt * 8);
  const dt = Math.min(rawDt, 0.05) * state.slow;
  if (rawDt > 0) { perf.acc += rawDt; perf.n++; if (1 / rawDt < perf.lo) perf.lo = 1 / rawDt;
    if (perf.acc >= 1) { perf.fps = perf.n / perf.acc; perf.min = perf.lo; perf.acc = 0; perf.n = 0; perf.lo = 999; const el = document.getElementById('stats');
      if (el && el.classList.contains('open')) el.textContent = 'FPS ' + Math.round(perf.fps) + ' (أقل ' + Math.round(perf.min) + ')  |  تحميل ' + (perf.loadMs == null ? '...' : (perf.loadMs / 1000).toFixed(1) + ' ث');
      adapt(perf.fps); ledTick(); } }
  state.t += dt;
  step(dt);
  if (!replay.active()) s2.update(dt);   // the replay poses the keeper and hero from its recording instead
  look.update(dt);
  if (state.phase === 'flying') replay.record();
  replay.update(dt);
  if (state.phase === 'replay') extraSpin.identity();   // the recorded ball quaternion is the truth during a replay
  // sync ball
  ballHolder.position.copy(ball.position);
  ballMesh.quaternion.set(ball.quaternion.x, ball.quaternion.y, ball.quaternion.z, ball.quaternion.w);
  if (state.phase === 'flying') { spinQ.setFromAxisAngle(spinAxis, -dt * 9); extraSpin.premultiply(spinQ); }
  ballMesh.quaternion.premultiply(extraSpin);
  // squash and stretch on the kick
  state.squash = Math.max(0, state.squash - dt * 5);
  const sq = Math.sin(state.squash * Math.PI) * 0.35;
  ballHolder.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
  blob.position.set(ball.position.x, 0.03, ball.position.z);
  const hh = Math.max(0.2, 1 - ball.position.y / 8);
  blob.scale.setScalar(hh); blob.material.opacity = 0.18 + 0.2 * hh;
  { const v = ball.position; const q = new THREE.Vector3(v.x, v.y, v.z).project(camera); state.ballScreen.x = (q.x * 0.5 + 0.5) * window.innerWidth; state.ballScreen.y = (-q.y * 0.5 + 0.5) * window.innerHeight; }
  // ball trail: ribbon on high/ultra, the classic spheres on medium/low
  const useRibbon = (gfx.level === 'high' || gfx.level === 'ultra') && window.__gfxExtras !== false;
  if (useRibbon) {
    trail.forEach((m) => { m.visible = false; });
    if (state.phase === 'flying') {
      if (!ribbon.visible) { for (let i = 0; i < RIB_N; i++) ribHist.set([ball.position.x, ball.position.y, ball.position.z], i * 3); ribFade = 1; }
      ribbon.visible = true; ribbon.material.opacity = 0.65;
      ribbonUpdate();
    } else if (ribbon.visible) {
      ribFade = Math.max(0, ribFade - dt * 2);
      ribbon.material.opacity = 0.65 * ribFade;
      if (ribFade === 0) ribbon.visible = false;
    }
  } else {
    ribbon.visible = false;
    if (state.phase === 'flying') {
      trail.forEach((m, i) => { m.visible = true; });
      for (let i = trail.length - 1; i > 0; i--) trail[i].position.copy(trail[i - 1].position);
      trail[0].position.copy(ball.position);
      trail.forEach((m, i) => { const s = 1 - i / trail.length; m.scale.setScalar(s * 0.9); m.material.opacity = 0.55 * s; });
    } else {
      trail.forEach((m, i) => { m.material.opacity = Math.max(0, m.material.opacity - dt * 2); });
    }
  }
  // impact ring + dust when the flying ball touches down (medium and up)
  if (state.phase === 'flying') {
    if (gfx.level !== 'low' && prevVy < -2.5 && ball.position.y <= BALL_R + 0.12 && ball.velocity.y > prevVy + 1) impactFx(ball.position.x, ball.position.z, Math.min(1, -prevVy / 12));
    prevVy = ball.velocity.y;
  } else prevVy = 0;
  for (const r of impactRings) {
    if (r.t >= 1) { if (r.m.visible) r.m.visible = false; continue; }
    r.t = Math.min(1, r.t + dt * 2.2);
    r.m.scale.setScalar(0.4 + r.t * 2.6 * r.s);
    r.m.material.opacity = 0.75 * (1 - r.t);
  }
  // particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i];
    q.life -= dt;
    q.vel.y += q.grav * dt;
    q.m.position.addScaledVector(q.vel, dt);
    q.m.rotation.x += q.spin.x * dt; q.m.rotation.y += q.spin.y * dt;
    q.m.scale.setScalar(q.size * Math.max(0.01, Math.min(1, q.life / (q.max * 0.4))));   // shrink instead of fade, so no transparency
    if (q.life <= 0 || q.m.position.y < 0) { scene.remove(q.m); particles.splice(i, 1); }
  }
  // net wobble when a goal goes in
  state.netWobble = Math.max(0, state.netWobble - dt * 1.2);
  backNet.position.z = -GOAL_D - Math.sin(state.t * 22) * state.netWobble * 0.45;
  if (netHit.t > 0) {   // local ripple around the entry point (high/ultra; the whole-net wobble above stays for everyone)
    netHit.t = Math.max(0, netHit.t - dt * 1.1);
    const ripple = (gfx.level === 'high' || gfx.level === 'ultra') && window.__gfxExtras !== false;
    const arr = backNet.geometry.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      const dx = arr[i] - netHit.x, dy = (arr[i + 1] + GOAL_H / 2) - netHit.y;
      const d2 = dx * dx + dy * dy;
      arr[i + 2] = backNetBase[i + 2] + (ripple ? Math.exp(-d2 * 1.4) * Math.sin(netHit.t * 26 - Math.sqrt(d2) * 5) * 0.35 * netHit.t : 0);
    }
    backNet.geometry.attributes.position.needsUpdate = true;
  }
  if (goalGlowT > 0) {   // golden goal glow + the floodlights join the celebration
    goalGlowT = Math.max(0, goalGlowT - dt * 0.7);
    goalGlow.material.opacity = goalGlowT * 0.85;
    const pulse = 0.9 * (1 + goalGlowT * 1.2);
    for (let i = 0; i < floods.children.length; i++) { const ch = floods.children[i]; if (ch.isSprite) ch.material.opacity = pulse; }
  }
  // crowd and flags
  state.excite = Math.max(0, state.excite - dt * 0.3);
  if (gfx.level === 'low') { if (window.__crowdAnim !== false) updateCrowd(state.t, state.excite); }
  else {
    crowdMat2.uniforms.uTime.value = state.t; crowdMat2.uniforms.uExcite.value = state.excite; crowdMat2.uniforms.uAnim.value = window.__crowdAnim === false ? 0 : 1;
    if (waveT >= 0) { waveT += dt / 1.8; if (waveT >= 1) { waveT = -1; crowdMat2.uniforms.uWaveAmp.value = 0; } else { crowdMat2.uniforms.uWaveX.value = -40 + waveT * 80; crowdMat2.uniforms.uWaveAmp.value = Math.sin(waveT * Math.PI) * 0.85; } }
    if (oohT >= 0) { oohT += dt / 0.9; if (oohT >= 1) { oohT = -1; if (waveT < 0) crowdMat2.uniforms.uWaveAmp.value = 0; } else if (waveT < 0) { crowdMat2.uniforms.uWaveX.value = oohX; crowdMat2.uniforms.uWaveAmp.value = Math.sin(oohT * Math.PI) * 0.5; } }
  }
  flags.forEach((f, i) => { f.rotation.y = Math.sin(state.t * 5 + i) * 0.25; });
  clouds.forEach((c, i) => { c.position.x += dt * (0.5 + (i % 3) * 0.3); if (c.position.x > 130) c.position.x = -130; });
  if (gfx.level !== 'low') clouds2.forEach((c, i) => { c.position.x += dt * (0.22 + (i % 2) * 0.14); if (c.position.x > 180) c.position.x = -180; });
  if (birdG.visible) for (let i = 0; i < birds.length; i++) {
    const b = birds[i];
    if (!b.g.visible) continue;
    const a = state.t * b.sp + b.ph;
    b.g.position.set(Math.cos(a) * b.r, b.h + Math.sin(state.t * 0.7 + b.ph) * 1.5, -35 + Math.sin(a) * b.r * 0.55);
    b.g.rotation.y = -a;
    const f = Math.sin(state.t * b.fl + b.ph) * 0.55;
    b.wl.rotation.z = f; b.wr.rotation.z = -f;
  }
  if (curWorld === 6 && gfx.level !== 'low' && window.__gfxExtras !== false) {   // World Cup night: quiet fireworks behind the stands
    wcFwT -= dt;
    if (wcFwT <= 0) { wcFwT = gfx.level === 'medium' ? 5 : 2.5; firework(-18 + Math.random() * 36, 10 + Math.random() * 8, GOAL_Z - 14 - Math.random() * 8); }
  }
  if (state.finalT > 0) {
    // the final: the hero turns to the camera and lifts the cup, fireworks behind the goal
    state.finalT -= rawDt;
    const hp = s2.hero.p ? s2.hero.p.root.position : null;
    const el = 8.2 - state.finalT, lift = Math.min(1, el / 1.6);
    if (hp) {
      s2.hero.p.root.rotation.y = -0.15;   // face the camera
      s2.hero.p.pose.armsUp = lift;
      cup.scale.setScalar(0.01 + lift * 1.15);
      cup.position.set(hp.x, 0.9 + lift * 1.55 + Math.sin(state.t * 3) * 0.07 * lift, hp.z + 0.45);
      cup.rotation.y += dt * 1.4;
      camera.position.lerp(tmpV.set(hp.x * 0.55, 2.1, hp.z + 6.2), 0.05);
      camera.lookAt(hp.x, 1.8, hp.z);
    }
    finalFx.fwT -= rawDt;
    if (finalFx.fwT <= 0) { finalFx.fwT = 0.4 + Math.random() * 0.35; firework(-13 + Math.random() * 26, 6.5 + Math.random() * 6, GOAL_Z - 2 - Math.random() * 6); }
    if (state.finalT <= 0) { cup.visible = false; finalBan.style.transform = 'translate(-50%,0) scale(0)'; if (s2.hero.p) { s2.hero.p.pose.armsUp = 0; s2.hero.p.root.rotation.y = Math.PI - 0.15; } }
  } else if (replay.active()) {
    replay.cam(dt);   // Round 55: side camera near the goal during the replay
  } else if (attack && attack.cameraOverride()) {
  attack.cam(dt);   // attack mode: the high wide attack camera (slides down for the shot)
  } else {
  // camera: stays behind the ball, follows a little while it flies
  const dyn = gfx.level !== 'low' && window.__gfxExtras !== false;   // Round 55 effects: medium/high only
  camFx.fly += (((state.phase === 'flying' && dyn) ? 1 : 0) - camFx.fly) * Math.min(1, dt * 3.2);
  camFx.goal = Math.max(0, camFx.goal - dt * 0.8);
  camFx.shake = Math.max(0, camFx.shake - dt * 2);
  camFx.boost = Math.max(0, camFx.boost - dt * (state.phase === 'flying' ? 0.09 : 0.45));
  const target = CAM_LOOK;
  const follow = state.phase === 'ready' ? 0 : 0.25 + camFx.fly * 0.5;
  const camGoal = CAM_POS.clone().add(new THREE.Vector3(ball.position.x * 0.2 * follow * 4, 0, 0));
  if (dyn) {
    camGoal.y -= camFx.fly * 1.15;                                                            // dip down as the ball flies
    camGoal.z += camFx.fly * Math.max(-7, Math.min(0, (ball.position.z + 10) * 0.28));        // and chase it a little
    camGoal.z -= camFx.goal * 2.4; camGoal.y -= camFx.goal * 0.35;                            // goal: dolly in, then ease back
  }
  camera.position.lerp(camGoal, 0.08);
  // the look point follows the ball only inside a small box, so a wild shot never swings the camera away from the goal
  tmpV.set(Math.max(-7, Math.min(7, ball.position.x)), Math.max(0, Math.min(4, ball.position.y)), Math.max(-30, Math.min(-8, ball.position.z)));
  tmpV.copy(target).lerp(tmpV, follow);
  if (dyn && camFx.goal > 0) tmpV.lerp(_goalLook, camFx.goal * 0.55);                         // glance at the goal mouth as it goes in
  camera.lookAt(tmpV);
  if (dyn && camFx.shake > 0) { const s = camFx.shake * 0.02; camera.rotation.x += Math.sin(state.t * 61) * s; camera.rotation.y += Math.cos(state.t * 53) * s; }
  if (dyn) { const fovNow = camFov(); if (Math.abs(fovNow - camera.fov) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix(); } }
  }
  // attack overlay: the V pass cone and the circle under the best mate (redrawn every frame)
  if (attack && attack.active()) { clearTrail(); attack.overlay(tctx, DPR, pts); if (pts) drawSwipe(true); }
  composer.render();
  requestAnimationFrame(frame);
}

// ---------- post-processing: ACES tone mapping, soft bloom, MSAA or SMAA, gentle color grade ----------
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(window.innerWidth * DPR, window.innerHeight * DPR, { type: THREE.HalfFloatType, samples: 4 }));
composer.setPixelRatio(DPR);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.28, 0.6, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());
// Round 15: gentle color grade - a little more saturation, soft contrast, warm highlights, tuned per world.
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.06 }, con: { value: 1.03 }, warm: { value: 0.02 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float sat; uniform float con; uniform float warm; varying vec2 vUv;\n' +
    'void main(){ vec4 c = texture2D(tDiffuse, vUv);\n' +
    '  float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));\n' +
    '  c.rgb = mix(vec3(l), c.rgb, sat);\n' +
    '  c.rgb = (c.rgb - 0.5) * con + 0.5;\n' +
    '  c.rgb += warm * vec3(0.9, 0.45, -0.6) * smoothstep(0.35, 1.0, l);\n' +
    '  gl_FragColor = c; }',
});
composer.addPass(grade);
const GRADES = { 0: [1.06, 1.03, 0.020], 1: [1.06, 1.03, 0.020], 2: [1.07, 1.03, 0.035], 3: [1.09, 1.04, 0.005], 4: [1.07, 1.04, 0.045], 5: [1.03, 1.07, -0.010], 6: [1.08, 1.04, 0.040] };   // estimates, tuned by eye
function setGrade(w) { const g = GRADES[w] || GRADES[0]; grade.uniforms.sat.value = g[0]; grade.uniforms.con.value = g[1]; grade.uniforms.warm.value = g[2]; }
const smaa = new SMAAPass(window.innerWidth * DPR, window.innerHeight * DPR);
composer.addPass(smaa);
gfx.composer = composer; gfx.smaa = smaa; gfx.bloom = bloom; gfx.grade = grade;
// soft environment reflections for the players (RoomEnvironment is built into three.js, free)
{ const pm = new THREE.PMREMGenerator(renderer); gfx.env = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; }
applyGfx();
// ---------- zoom (pinch, mouse wheel, + / - in settings). It only changes the field of view; aim.js reads the same zoom ----------
const ZOOM_MIN = 0.7, ZOOM_MAX = 1.8;
let zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, parseFloat(localStorage.getItem('cj_zoom')) || 1));
function setZoomLevel(z, keep) {
  zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)); setZoom(zoom); state.zoom = zoom;
  if (!keep) localStorage.setItem('cj_zoom', String(zoom));
  onResize();
}
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h); composer.setSize(w, h);
  smaa.setSize(w * DPR, h * DPR);
  camera.aspect = w / h;
  // wide on landscape, a bit wider on portrait so the goal always fits
  baseFovDeg = w / h < 1 ? 75 : 55;
  camera.fov = camFov();   // zoom = narrower view, camFx.boost widens it a touch (Round 55)
  camera.updateProjectionMatrix();
  sizeTrail();
}
window.addEventListener('resize', onResize);
// Round 18 fix: in-app browsers (Telegram) change the visible height late and skip the normal resize event -
// listen to the visual viewport and orientation too, so the canvas always fills the area and touches map right
window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
// Round 55: pause when the app goes to the background, so the physics clock never jumps on return
let hiddenPause = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenPause = true; }
  else { clock.getDelta(); hiddenPause = false; }   // discard the time spent in the background
});
setZoom(zoom); state.zoom = zoom;
onResize();
booted = true;
// curve sensitivity (settings): 0.5 .. 2, default 1
let curveGain = Math.min(2, Math.max(0.5, parseFloat(localStorage.getItem('cj_curve')) || 1));
setCurveGain(curveGain); setPassCurveGain(curveGain);   // the pass uses the same curve feel
{
  const out = document.getElementById('curveN'), show = () => { if (out) out.textContent = curveGain.toFixed(2).replace(/0$/, ''); };
  show();
  const bump = (d) => { curveGain = Math.min(2, Math.max(0.5, Math.round((curveGain + d) * 4) / 4)); setCurveGain(curveGain); setPassCurveGain(curveGain); localStorage.setItem('cj_curve', String(curveGain)); show(); };
  [['curveMinus', -0.25], ['curvePlus', 0.25]].forEach(([id, d]) => { const el = document.getElementById(id); if (el) el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); bump(d); }); });
}
// pinch with two fingers; the swipe is cancelled so a pinch never kicks the ball
const fingers = new Map(); let pinch = null;
const fdist = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
window.addEventListener('pointerdown', (e) => {
  if (isBtn(e) || e.pointerType === 'mouse') return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size === 2) { pinch = { d0: Math.max(30, fdist()), z0: zoom }; pts = null; activeId = null; clearTrail(); }
}, true);
window.addEventListener('pointermove', (e) => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && fingers.size === 2) setZoomLevel(pinch.z0 * fdist() / pinch.d0, true);
}, true);
const fingerUp = (e) => { if (!fingers.has(e.pointerId)) return; fingers.delete(e.pointerId); if (fingers.size < 2 && pinch) { pinch = null; localStorage.setItem('cj_zoom', String(zoom)); } };
window.addEventListener('pointerup', fingerUp, true);
window.addEventListener('pointercancel', fingerUp, true);
window.addEventListener('wheel', (e) => { if (isBtn(e)) return; setZoomLevel(zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: true });
[['zoomIn', 1.15], ['zoomOut', 1 / 1.15]].forEach(([id, f]) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); setZoomLevel(zoom * f); });
});

camera.position.copy(CAM_POS);
camera.lookAt(CAM_LOOK);
frame();
window.__game = { state, camera, kick, ball, renderer, endShot, finalWin, scene, attack, s2 };

// Step 8: register the offline service worker (only on the live https site, not in dev).
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {}); });
}
