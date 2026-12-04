import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { COLORS } from './colors.js';

// ---------- basic setup ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(DPR);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcdeeff, 70, 170);
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 400);

// ---------- layout (meters, cartoon scale) ----------
const GOAL_Z = -30;
const GOAL_W = 10;
const GOAL_H = 3.4;
const GOAL_D = 3;
const BALL_R = 0.5;
const BALL_START = new THREE.Vector3(0, BALL_R, -12);
const CAM_POS = new THREE.Vector3(0, 2.6, -4.2);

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
{
  const geo = new THREE.SphereGeometry(300, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(COLORS.skyTop) }, mid: { value: new THREE.Color(COLORS.skyMid) }, bot: { value: new THREE.Color(COLORS.skyBottom) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying float h; void main(){ vec3 c = mix(bot, mid, smoothstep(-0.05, 0.25, h)); c = mix(c, top, smoothstep(0.2, 0.8, h)); gl_FragColor = vec4(c,1.0); }',
  });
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
[[-60, 45, -140, 5], [10, 60, -170, 7], [70, 50, -130, 5], [-110, 65, -60, 6], [105, 58, -70, 5], [-20, 38, -110, 4], [40, 70, -190, 8]].forEach((a) => makeCloud(...a));

// ---------- lights ----------
scene.add(new THREE.HemisphereLight(COLORS.hemiSky, COLORS.hemiGround, 0.8));
const sun = new THREE.DirectionalLight(COLORS.sun, 2.0);
sun.position.set(-18, 30, -2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.target.position.set(0, 0, -18);
scene.add(sun, sun.target);
const rim = new THREE.DirectionalLight(0xffd9a8, 1.0); // rim light so shapes pop
rim.position.set(14, 10, -50);
scene.add(rim);

// ---------- pitch ----------
function pitchTexture() {
  const W = 1024, H = 1408; // 70m x 96m
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const stripes = 16;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 ? COLORS.grassDark : COLORS.grassLight;
    g.fillRect(0, (i * H) / stripes, W, H / stripes + 1);
  }
  // soft grass speckles
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,60,0,0.06)';
    g.fillRect(Math.random() * W, Math.random() * H, 3, 8);
  }
  g.strokeStyle = COLORS.line; g.lineWidth = 7; g.lineCap = 'round';
  const m = W / 70; // px per meter
  const zpx = (z) => (z + 53) * m;  // plane covers z from -53 to +43
  const xpx = (x) => W / 2 + x * m;
  // goal-end lines
  g.strokeRect(xpx(-33), zpx(-30) , 66 * m, 70 * m);
  g.strokeRect(xpx(-14), zpx(-30), 28 * m, 13 * m);      // penalty box
  g.strokeRect(xpx(-7), zpx(-30), 14 * m, 5 * m);        // small box
  g.fillStyle = COLORS.line;
  g.beginPath(); g.arc(xpx(0), zpx(-12), 0.4 * m, 0, Math.PI * 2); g.fill();      // penalty spot where the ball starts
  g.beginPath(); g.arc(xpx(0), zpx(-17), 6 * m, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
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
bar(GOAL_H, 0.12, -GOAL_W / 2, GOAL_H / 2, 0);
bar(GOAL_H, 0.12, GOAL_W / 2, GOAL_H / 2, 0);
bar(GOAL_W + 0.24, 0.12, 0, GOAL_H, 0, Math.PI / 2);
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
const backNet = netPlane(GOAL_W, GOAL_H, 28, 10, (l) => { l.position.set(0, GOAL_H / 2, -GOAL_D); });
netGroup.add(backNet);
netGroup.add(netPlane(GOAL_D, GOAL_H, 8, 10, (l) => { l.rotation.y = Math.PI / 2; l.position.set(-GOAL_W / 2, GOAL_H / 2, -GOAL_D / 2); }));
netGroup.add(netPlane(GOAL_D, GOAL_H, 8, 10, (l) => { l.rotation.y = Math.PI / 2; l.position.set(GOAL_W / 2, GOAL_H / 2, -GOAL_D / 2); }));
netGroup.add(netPlane(GOAL_W, GOAL_D, 28, 8, (l) => { l.rotation.x = Math.PI / 2; l.position.set(0, GOAL_H, -GOAL_D / 2); }));
// target zones (small circles in the corners), just for looks in this step
[-1, 1].forEach((s) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.07, 10, 32), toon(COLORS.orange));
  ring.position.set(s * (GOAL_W / 2 - 1.1), GOAL_H - 0.9, -0.05);
  goal.add(ring);
});

// ---------- surroundings: ad boards, stands, crowd, trees, flags ----------
function boardTexture(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, 0, 512, 14);
  g.fillStyle = fg; g.font = '800 70px Cairo, Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
  g.fillText(text, 256, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const boardDefs = [['عصير البرق', '#ff8a3d', '#fff'], ['حلويات الشمس', '#4fc3f7', '#fff'], ['مطعم الحارة', '#ffd23f', '#1d2740'], ['بقالة النجوم', '#5bd16b', '#fff'], ['ألوان الفرح', '#ff9ecb', '#1d2740']];
const boardsRoot = new THREE.Group(); scene.add(boardsRoot);
function placeBoards(count, spanX, z, rotY, x0 = 0) {
  const w = spanX / count;
  for (let i = 0; i < count; i++) {
    const d = boardDefs[(i + Math.floor(Math.abs(x0) / 7)) % boardDefs.length];
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, 0.25), [toon(0xffffff), toon(0xffffff), toon(0xffffff), toon(0xffffff), new THREE.MeshToonMaterial({ map: boardTexture(...d), gradientMap }), toon(0x99a)]);
    const local = -spanX / 2 + w * (i + 0.5);
    m.position.set(x0 + Math.cos(rotY) * local, 0.6, z - Math.sin(rotY) * local);
    m.rotation.y = rotY; m.castShadow = true;
    boardsRoot.add(m);
  }
}
placeBoards(7, 56, GOAL_Z - 10, 0);
placeBoards(8, 56, 3.5 - 52 + 55, Math.PI);   // behind camera (not visible much)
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

// ---------- ball ----------
function ballTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = COLORS.ballPatch;
  const pts = [[64, 64], [192, 192], [320, 64], [448, 192], [256, 128], [0, 192], [512, 64], [128, 20], [384, 230]];
  pts.forEach(([x, y]) => { g.beginPath(); for (let k = 0; k < 5; k++) { const a = (k * 2 * Math.PI) / 5 - Math.PI / 2; g.lineTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); } g.closePath(); g.fill(); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 32, 24), toon(0xffffff, { map: ballTexture() }));
ballMesh.castShadow = true;
withOutline(ballMesh, 0.035);
const ballHolder = new THREE.Group();
ballHolder.add(ballMesh);
scene.add(ballHolder);
const trail = [];
for (let i = 0; i < 16; i++) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? COLORS.yellow : COLORS.orange, transparent: true, opacity: 0 }));
  m.visible = false;
  scene.add(m); trail.push(m);
}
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
const PR = 0.12;
staticBox(PR, GOAL_H / 2, PR, -GOAL_W / 2, GOAL_H / 2, GOAL_Z, matPost);
staticBox(PR, GOAL_H / 2, PR, GOAL_W / 2, GOAL_H / 2, GOAL_Z, matPost);
staticBox(GOAL_W / 2 + PR, PR, PR, 0, GOAL_H, GOAL_Z, matPost);
staticBox(GOAL_W / 2, GOAL_H / 2 + 1, 0.2, 0, GOAL_H / 2, GOAL_Z - GOAL_D, matNet);                // back net
staticBox(0.2, GOAL_H / 2 + 1, GOAL_D / 2, -GOAL_W / 2, GOAL_H / 2, GOAL_Z - GOAL_D / 2, matNet);  // left net
staticBox(0.2, GOAL_H / 2 + 1, GOAL_D / 2, GOAL_W / 2, GOAL_H / 2, GOAL_Z - GOAL_D / 2, matNet);   // right net
staticBox(GOAL_W / 2, 0.2, GOAL_D / 2, 0, GOAL_H + 0.1, GOAL_Z - GOAL_D / 2, matNet);              // roof net
const ball = new CANNON.Body({ mass: 0.45, material: matBall, shape: new CANNON.Sphere(BALL_R), linearDamping: 0.06, angularDamping: 0.3 });
world.addBody(ball);

// ---------- game state ----------
const state = { phase: 'ready', t: 0, goals: 0, shots: 0, scored: false, shotTime: 0, excite: 0, netWobble: 0, squash: 0 };
const $ = (id) => document.getElementById(id);
const goalEl = $('goal'), hintEl = $('hint');
function resetBall() {
  ball.position.set(BALL_START.x, BALL_START.y, BALL_START.z);
  ball.velocity.setZero(); ball.angularVelocity.setZero();
  ball.quaternion.set(0, 0, 0, 1);
  state.phase = 'ready'; state.scored = false; state.excite = 0;
  hintEl.style.opacity = 1;
  trail.forEach((m) => (m.visible = false));
}
resetBall();
$('reset').addEventListener('click', () => { goalEl.className = ''; resetBall(); });
function showMessage(text, isMiss) {
  goalEl.textContent = text;
  goalEl.className = '';
  void goalEl.offsetWidth;
  goalEl.className = 'show' + (isMiss ? ' miss' : '');
}

// ---------- particles (grass bits on kick, confetti on goal) ----------
const particles = [];
const partGeo = new THREE.PlaneGeometry(0.22, 0.22);
function spawn(pos, vel, color, life, grav = -9) {
  const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true }));
  m.position.copy(pos);
  scene.add(m);
  particles.push({ m, vel, life, max: life, grav, spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8) });
}
function grassBurst() {
  for (let i = 0; i < 14; i++) spawn(new THREE.Vector3(ball.position.x, 0.1, ball.position.z), new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.7) * 4), i % 3 ? COLORS.grassLight : 0x2f8f3a, 0.8);
}
function confetti() {
  for (let i = 0; i < 90; i++) {
    const p = new THREE.Vector3(GOAL_W * (Math.random() - 0.5), GOAL_H + 2 + Math.random() * 3, GOAL_Z + 2 + Math.random() * 4);
    spawn(p, new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.2) * 4), COLORS.confetti[i % COLORS.confetti.length], 2.4, -3);
  }
}

// ---------- shooting input ----------
const trailCanvas = document.createElement('canvas');
Object.assign(trailCanvas.style, { position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: 'none' });
document.body.appendChild(trailCanvas);
const tctx = trailCanvas.getContext('2d');
function sizeTrail() { trailCanvas.width = window.innerWidth * DPR; trailCanvas.height = window.innerHeight * DPR; }
sizeTrail();
let pts = null;
function drawSwipe() {
  tctx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
  if (!pts || pts.length < 2) return;
  tctx.lineCap = 'round'; tctx.lineJoin = 'round';
  for (const [w, col] of [[16, '#1d2740'], [10, '#ffd23f']]) {
    tctx.lineWidth = w * DPR; tctx.strokeStyle = col;
    tctx.beginPath();
    pts.forEach((p, i) => (i ? tctx.lineTo(p.x * DPR, p.y * DPR) : tctx.moveTo(p.x * DPR, p.y * DPR)));
    tctx.stroke();
  }
}
const cv = renderer.domElement;
window.addEventListener('pointerdown', (e) => {
  if (e.target.closest && e.target.closest('.btn')) return;
  if (state.phase !== 'ready') return;
  pts = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
  hintEl.style.opacity = 0;
});
window.addEventListener('pointermove', (e) => {
  if (!pts) return;
  pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
  drawSwipe();
});
window.addEventListener('pointerup', () => {
  if (!pts) return;
  const p = pts; pts = null; drawSwipe();
  tctx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
  if (p.length < 3) { hintEl.style.opacity = 1; return; }
  kick(p);
});
window.addEventListener('pointercancel', () => { pts = null; drawSwipe(); });

function kick(p) {
  const H = window.innerHeight;
  const a = p[0], b = p[p.length - 1];
  const dx = (b.x - a.x) / H, dy = (a.y - b.y) / H;  // dy > 0 means swipe up
  const len = Math.hypot(dx, dy);
  const dur = Math.max(0.05, (b.t - a.t) / 1000);
  if (len < 0.08 || dy < 0.03) { hintEl.style.opacity = 1; showMessage('اسحب للأعلى!', true); return; }
  const speed = len / dur;                       // screen heights per second
  const power = THREE.MathUtils.clamp(0.45 * (len / 0.45) + 0.55 * (speed / 2.6), 0.3, 1);
  const yaw = THREE.MathUtils.clamp(Math.atan2(dx, dy) * 0.42, -0.5, 0.5);      // aim left / right
  const loft = 0.03 + 0.085 * THREE.MathUtils.clamp(len / 0.5, 0, 1);             // lift
  // curve: how far the swipe bulged away from a straight line
  const cx = dx, cy = dy, cl = Math.hypot(cx, cy) || 1;
  const rx = cy / cl, ry = -cx / cl;
  let dev = 0;
  for (const q of p) {
    const qx = (q.x - a.x) / H, qy = (a.y - q.y) / H;
    const d = qx * rx + qy * ry;
    if (Math.abs(d) > Math.abs(dev)) dev = d;
  }
  const curve = THREE.MathUtils.clamp(dev * 7, -1, 1);
  const spd = 17 + power * 15;
  const dir = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
  ball.velocity.set(dir.x * spd * Math.cos(loft), spd * Math.sin(loft) * 1.15 + 1.5, dir.z * spd * Math.cos(loft));
  ball.angularVelocity.set(-spd * 0.6, -curve * 28, 0);
  state.curveSpin = -curve * 28;
  state.phase = 'flying'; state.shotTime = 0; state.shots++; state.squash = 1;
  $('shots').textContent = state.shots;
  grassBurst();
}

// ---------- main loop ----------
const clock = new THREE.Clock();
const tmpV = new THREE.Vector3();
function endShot(scored) {
  if (state.phase === 'done') return;
  state.phase = 'done';
  if (scored) {
    state.goals++; $('goals').textContent = state.goals;
    showMessage('جوووول!', false); confetti(); state.excite = 1; state.netWobble = 1;
  } else {
    showMessage('حاول مرة ثانية يا بطل!', true);
  }
  setTimeout(() => { goalEl.className = ''; resetBall(); }, scored ? 2600 : 1800);
}
function step(dt) {
  if (state.phase === 'flying' || state.phase === 'done') {
    // Magnus effect: a sideways push from the spin, which makes the curve
    const w = ball.angularVelocity, v = ball.velocity;
    const k = 0.03;
    w.y *= 1 - 1.5 * dt; // the spin fades, so the curve eases out
    ball.applyForce(new CANNON.Vec3(k * (w.y * v.z - w.z * v.y), k * (w.z * v.x - w.x * v.z) * 0.0, k * (w.x * v.y - w.y * v.x)));
  }
  world.step(1 / 120, dt, 4);
  if (state.phase === 'flying') {
    state.shotTime += dt;
    const bp = ball.position;
    if (!state.scored && bp.z < GOAL_Z - 0.2 && Math.abs(bp.x) < GOAL_W / 2 - 0.1 && bp.y < GOAL_H - 0.1) {
      state.scored = true; endShot(true);
    }
    const slow = ball.velocity.length() < 0.6 && bp.y < BALL_R + 0.15;
    if (state.shotTime > 4.2 || slow || bp.z < GOAL_Z - 12 || Math.abs(bp.x) > 40) endShot(state.scored);
    if (bp.z > -2) endShot(false);
  }
}
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  state.t += dt;
  step(dt);
  // sync ball
  ballHolder.position.copy(ball.position);
  ballMesh.quaternion.set(ball.quaternion.x, ball.quaternion.y, ball.quaternion.z, ball.quaternion.w);
  // squash and stretch on the kick
  state.squash = Math.max(0, state.squash - dt * 5);
  const sq = Math.sin(state.squash * Math.PI) * 0.35;
  ballHolder.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
  blob.position.set(ball.position.x, 0.03, ball.position.z);
  const hh = Math.max(0.2, 1 - ball.position.y / 8);
  blob.scale.setScalar(hh); blob.material.opacity = 0.18 + 0.2 * hh;
  // ball trail
  if (state.phase === 'flying') {
    trail.forEach((m, i) => { m.visible = true; });
    for (let i = trail.length - 1; i > 0; i--) trail[i].position.copy(trail[i - 1].position);
    trail[0].position.copy(ball.position);
    trail.forEach((m, i) => { const s = 1 - i / trail.length; m.scale.setScalar(s * 0.9); m.material.opacity = 0.55 * s; });
  } else {
    trail.forEach((m, i) => { m.material.opacity = Math.max(0, m.material.opacity - dt * 2); });
  }
  // particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i];
    q.life -= dt;
    q.vel.y += q.grav * dt;
    q.m.position.addScaledVector(q.vel, dt);
    q.m.rotation.x += q.spin.x * dt; q.m.rotation.y += q.spin.y * dt;
    q.m.material.opacity = Math.min(1, q.life / (q.max * 0.4));
    if (q.life <= 0 || q.m.position.y < 0) { scene.remove(q.m); q.m.material.dispose(); particles.splice(i, 1); }
  }
  // net wobble when a goal goes in
  state.netWobble = Math.max(0, state.netWobble - dt * 1.2);
  backNet.position.z = -GOAL_D - Math.sin(state.t * 22) * state.netWobble * 0.5;
  // crowd and flags
  state.excite = Math.max(0, state.excite - dt * 0.3);
  updateCrowd(state.t, state.excite);
  flags.forEach((f, i) => { f.rotation.y = Math.sin(state.t * 5 + i) * 0.25; });
  clouds.forEach((c, i) => { c.position.x += dt * (0.5 + (i % 3) * 0.3); if (c.position.x > 130) c.position.x = -130; });
  // camera: stays behind the ball, follows a little while it flies
  const target = new THREE.Vector3(0, 1.3, GOAL_Z + 6);
  const follow = state.phase === 'ready' ? 0 : 0.25;
  const camGoal = CAM_POS.clone().add(new THREE.Vector3(ball.position.x * 0.2 * follow * 4, 0, 0));
  camera.position.lerp(camGoal, 0.08);
  tmpV.copy(target).lerp(ball.position, follow);
  camera.lookAt(tmpV);
  composer.render();
  requestAnimationFrame(frame);
}

// ---------- post-processing: ACES tone mapping, soft bloom, SMAA ----------
const composer = new EffectComposer(renderer);
composer.setPixelRatio(DPR);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.28, 0.6, 0.92));
composer.addPass(new OutputPass());
const smaa = new SMAAPass(window.innerWidth * DPR, window.innerHeight * DPR);
composer.addPass(smaa);
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h); composer.setSize(w, h);
  smaa.setSize(w * DPR, h * DPR);
  camera.aspect = w / h;
  // wide on landscape, a bit wider on portrait so the goal always fits
  camera.fov = w / h < 1 ? 75 : 55;
  camera.updateProjectionMatrix();
  sizeTrail();
}
window.addEventListener('resize', onResize);
onResize();
camera.position.copy(CAM_POS);
camera.lookAt(0, 1.3, GOAL_Z + 6);
frame();
window.__game = { state, camera, kick };
// test hook: ?autokick=curve|straight|left|weak shoots by itself (used for automatic checks)
{
  const m = new URLSearchParams(location.search).get('autokick');
  if (m) {
    const H = window.innerHeight, t0 = performance.now();
    const paths = {
      straight: [[0, 0], [0, -0.15], [0, -0.3], [0, -0.45]],
      curve: [[0, 0], [0.07, -0.12], [0.08, -0.25], [0.03, -0.4], [-0.02, -0.5]],
      left: [[0, 0], [-0.08, -0.15], [-0.17, -0.3], [-0.25, -0.45]],
      weak: [[0, 0], [0, -0.03], [0, -0.06], [0, -0.1]],
    };
    setTimeout(() => {
      const base = { x: window.innerWidth / 2, y: H * 0.8 };
      kick((paths[m] || paths.straight).map(([x, y], i) => ({ x: base.x + x * H, y: base.y + y * H, t: t0 + i * 40 })));
    }, 800);
  }
}
