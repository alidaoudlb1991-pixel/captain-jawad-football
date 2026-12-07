// Realistic-stylized players: free CC0 Quaternius base character + animation library, dressed in code.
// Kit = extra skinned shells built from the body mesh (so shirt/shorts/socks/boots are real 3D layers).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildCartoonHead, geometryWithoutHead } from './cartoonhead.js';
import * as SU from 'three/examples/jsm/utils/SkeletonUtils.js';
import { COLORS } from './colors.js';

// Round 15: soft rim light and a thin cartoon outline for the players. Light and shadow only:
// faces, bodies and shirt colours are untouched, exactly as Ali ruled.
const RIM_K = { value: 0 };   // strength, set by the quality level (0 keeps the old look)
const RIM_C = { value: new THREE.Color(1.0, 0.96, 0.85) };
function rimify(m, key) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    if (prev) prev(sh);
    sh.uniforms.uRimK = RIM_K; sh.uniforms.uRimC = RIM_C;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRimK; uniform vec3 uRimC;')
      .replace('#include <opaque_fragment>', '{ float rimF = pow(1.0 - saturate(dot(normalize(vNormal), normalize(vViewPosition))), 2.5); outgoingLight += uRimC * (rimF * uRimK); }\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => key;
  return m;
}
// inverted-hull outline for skinned meshes: same skeleton, pushed along the normal, ink coloured like the ball and goal lines
const OUT_MAT = new THREE.ShaderMaterial({
  uniforms: { uThick: { value: 0.012 }, uColor: { value: new THREE.Color(COLORS.ink) } },
  vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nuniform float uThick;\nvoid main(){\n#include <skinbase_vertex>\n#include <beginnormal_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\ntransformed += normalize(objectNormal) * uThick;\n#include <project_vertex>\n}',
  fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }',
  side: THREE.BackSide,
});
function addOutline(sm) {
  const o = new THREE.SkinnedMesh(sm.geometry, OUT_MAT);
  o.bind(sm.skeleton, sm.bindMatrix);
  o.frustumCulled = false; o.castShadow = false; o.userData.outline = true;
  sm.parent.add(o);
}
export function setPlayerLook(o) {   // the quality switch calls this: rim strength + outline on/off
  RIM_K.value = o.rim;
  OUT_MAT.visible = o.outline;
}

const SHIRT = ['spine_01', 'spine_02', 'spine_03', 'clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r'];
const SHORTS = ['pelvis', 'thigh_l', 'thigh_r'];
const SOCKS = ['calf_l', 'calf_r'];
const BOOTS = ['foot_l', 'foot_r', 'ball_l', 'ball_r'];
const HANDS = ['hand_l', 'hand_r', 'index_01_l', 'index_02_l', 'index_03_l', 'middle_01_l', 'middle_02_l', 'middle_03_l', 'ring_01_l', 'ring_02_l', 'ring_03_l', 'pinky_01_l', 'pinky_02_l', 'pinky_03_l', 'thumb_01_l', 'thumb_02_l', 'thumb_03_l',
  'index_01_r', 'index_02_r', 'index_03_r', 'middle_01_r', 'middle_02_r', 'middle_03_r', 'ring_01_r', 'ring_02_r', 'ring_03_r', 'pinky_01_r', 'pinky_02_r', 'pinky_03_r', 'thumb_01_r', 'thumb_02_r', 'thumb_03_r'];
const FLARE = { spine_03: 0.012, spine_02: 0.02, spine_01: 0.03, pelvis: 0.012, thigh_l: 0.022, thigh_r: 0.022 };

const GET = [(a, v) => a.getX(v), (a, v) => a.getY(v), (a, v) => a.getZ(v), (a, v) => a.getW(v)];
function makeShell(body, names, opts, kind) {
  const g = body.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const bones = body.skeleton.bones, inv = body.skeleton.boneInverses, idx = g.index.array;
  const nameOf = (v) => { let bi = -1, bw = 0; for (let k = 0; k < 4; k++) { const w = GET[k](sw, v); if (w > bw) { bw = w; bi = GET[k](si, v); } } return bones[bi] ? bones[bi].name : ''; };
  const set = new Set(names);
  const tmp = new THREE.Vector3(), loc = new THREE.Vector3();
  const along = (v, b) => { // 0 at the bone start, 1 at its child
    const bone = bones.find((x) => x.name === b), child = bone.children.find((c) => c.isBone);
    const i = bones.indexOf(bone); tmp.fromBufferAttribute(pos, v).applyMatrix4(inv[i]);
    if (!child) return 0; loc.copy(child.position); const L = loc.length() || 1; return tmp.dot(loc.normalize()) / L;
  };
  const ok = new Uint8Array(pos.count), mask = new Float32Array(pos.count), off = new Float32Array(pos.count * 3);
  for (let v = 0; v < pos.count; v++) {
    const b = nameOf(v); if (!set.has(b)) continue; let t = 0;
    if (opts.cut) { t = along(v, b); if (!opts.cut(b, t)) continue; }
    ok[v] = 1; mask[v] = opts.mask ? opts.mask(b, t, nor.getX(v), nor.getY(v), nor.getZ(v)) : 0;
    const nx = nor.getX(v), ny = nor.getY(v), nz = nor.getZ(v), hl = Math.hypot(nx, nz) || 1, fl = (opts.flare && FLARE[b]) || 0;
    off[v * 3] = nx * opts.push + (nx / hl) * fl; off[v * 3 + 1] = ny * opts.push; off[v * 3 + 2] = nz * opts.push + (nz / hl) * fl;
  }
  const out = []; for (let i = 0; i < idx.length; i += 3) if (ok[idx[i]] && ok[idx[i + 1]] && ok[idx[i + 2]]) out.push(idx[i], idx[i + 1], idx[i + 2]);
  const ng = new THREE.BufferGeometry();
  const P = new Float32Array(pos.count * 3); for (let v = 0; v < pos.count; v++) { P[v * 3] = pos.getX(v) + off[v * 3]; P[v * 3 + 1] = pos.getY(v) + off[v * 3 + 1]; P[v * 3 + 2] = pos.getZ(v) + off[v * 3 + 2]; }
  ng.setAttribute('position', new THREE.BufferAttribute(P, 3)); ng.setAttribute('normal', nor.clone());
  ng.setAttribute('skinIndex', si.clone()); ng.setAttribute('skinWeight', sw.clone());
  const C = new Float32Array(pos.count * 3); for (let v = 0; v < pos.count; v++) { C[v * 3] = mask[v]; }
  ng.setAttribute('color', new THREE.BufferAttribute(C, 3)); ng.setIndex(out);
  const m = new THREE.SkinnedMesh(ng, new THREE.MeshBasicMaterial()); m.bind(body.skeleton, body.bindMatrix); m.userData.kind = kind; m.frustumCulled = false; m.castShadow = false;   // the body casts the shadow; extra shells would only cost speed
  return m;
}

function kitMaterial(main, trim, rough = 0.85) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: 0 });
  const uMain = { value: new THREE.Color(main) }, uTrim = { value: new THREE.Color(trim) };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uMain = uMain; sh.uniforms.uTrim = uTrim;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uMain; uniform vec3 uTrim;').replace('#include <color_fragment>', 'diffuseColor.rgb = mix(uMain, uTrim, vColor.r);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.38;');
  };
  m.customProgramCacheKey = () => 'kitmat';
  return rimify(m, 'kitmat');
}

export async function loadPlayerAssets(base = './models/') {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const get = (u) => new Promise((res, rej) => L.load(base + u, res, undefined, rej));
  const [body, anims, h1, h2] = await Promise.all([get('4-14-body.glb'), get('5-15-anims.glb'), get('2-12-Hair_Buzzed.glb'), get('3-13-Hair_SimpleParted.glb')]);
  anims.animations.forEach((a) => { a.tracks = a.tracks.filter((t) => !t.name.endsWith('.scale')); });   // so bone scale (child proportions) is not reset by the clips
  const scene = body.scene; let bodyMesh = null;
  scene.traverse((o) => { if (o.isSkinnedMesh && o.geometry.attributes.position.count > 5000) bodyMesh = o; if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  scene.updateMatrixWorld(true);
  const parent = bodyMesh.parent;
  const shirt = makeShell(bodyMesh, SHIRT, { push: 0.012, flare: true, cut: (b, t) => !/upperarm/.test(b) || t < 0.62, mask: (b, t) => (/upperarm/.test(b) && t > 0.42 ? 1 : 0) }, 'shirt');
  const shorts = makeShell(bodyMesh, SHORTS, { push: 0.011, flare: true, cut: (b, t) => b === 'pelvis' || t < 0.78, mask: (b, t) => (b !== 'pelvis' && t > 0.66 ? 1 : 0) }, 'shorts');
  const socks = makeShell(bodyMesh, SOCKS, { push: 0.008, cut: (b, t) => t > 0.12, mask: (b, t) => (t < 0.3 ? 1 : 0) }, 'socks');
  const boots = makeShell(bodyMesh, BOOTS, { push: 0.014, mask: () => 0 }, 'boots');
  const gloves = makeShell(bodyMesh, HANDS, { push: 0.011, mask: () => 0 }, 'gloves');
  [shirt, shorts, socks, boots, gloves].forEach((m) => parent.add(m));
  const skinImg = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = base + '1-11-skin_light.jpg'; });
  const skinTex = new THREE.TextureLoader().load(base + '1-11-skin_light.jpg'); skinTex.flipY = false; skinTex.colorSpace = THREE.SRGBColorSpace; skinTex.anisotropy = 4;
  // where the shirt number goes: the upper back, found from the real body shape (model faces +Z, so the back is -Z)
  let numberSpot = null;
  {
    const bs = bodyMesh.skeleton.bones, b2 = bs.find((b) => b.name === 'spine_02'), b3 = bs.find((b) => b.name === 'spine_03');
    const w2 = new THREE.Vector3().setFromMatrixPosition(b2.matrixWorld), w3 = new THREE.Vector3().setFromMatrixPosition(b3.matrixWorld);
    const pos = bodyMesh.geometry.attributes.position, v = new THREE.Vector3();
    const yC = w2.y + (w3.y - w2.y) * 0.55; let zMin = 1e9;
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(bodyMesh.matrixWorld); if (Math.abs(v.x) < 0.12 && Math.abs(v.y - yC) < 0.06 && v.z < zMin) zMin = v.z; }
    const inv = b3.matrixWorld.clone().invert(), q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3();
    b3.matrixWorld.decompose(t, q, s);
    const posL = new THREE.Vector3(0, yC, zMin - 0.04).applyMatrix4(inv);
    const quatL = q.clone().invert().multiply(new THREE.Quaternion(0, 1, 0, 0));   // turned half a turn so it reads from behind
    numberSpot = { pos: posL, quat: quatL, scale: 1 / (s.x || 1) };
  }
  const headIdx = bodyMesh.skeleton.bones.findIndex((b) => b.name === 'Head');
  const noHeadGeo = geometryWithoutHead(bodyMesh.geometry, headIdx);
  const hairs = [h1, h2].map((h) => { let mesh; h.scene.traverse((o) => { if (o.isMesh) mesh = o; }); return mesh; });
  // a lighter, smoother skin for the hero (made once from the same free texture): paler olive tone, softer face (no stubble shading)
  // same light skin, but the face area is shifted so its average colour matches the body (no head/body mismatch)
  const matchTex = (() => {
    const S = skinImg.width, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    g.drawImage(skinImg, 0, 0, S, S); const im = g.getImageData(0, 0, S, S), d = im.data, f = S / 1024;
    const fa = [0, 0, 0], ba = [0, 0, 0]; let fn = 0, bn = 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, face = x < 400 * f && y < 400 * f;
      if (face && x > 60 * f && x < 340 * f && y > 60 * f && y < 340 * f) { fa[0] += d[i]; fa[1] += d[i + 1]; fa[2] += d[i + 2]; fn++; }
      else if (!face && d[i] > 60) { ba[0] += d[i]; ba[1] += d[i + 1]; ba[2] += d[i + 2]; bn++; }
    }
    const tgt = [0, 1, 2].map((k) => ba[k] / bn);
    for (let y = 0; y < 400 * f; y++) for (let x = 0; x < 400 * f; x++) {
      const i = (y * S + x) * 4; const diff = Math.abs(0.3 * (d[i] - tgt[0]) + 0.59 * (d[i + 1] - tgt[1]) + 0.11 * (d[i + 2] - tgt[2]));
      const w = Math.max(0.15, Math.min(0.7, 0.7 - (diff - 45) * 0.011));
      for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * (1 - w) + tgt[k] * w;
    }
    g.putImageData(im, 0, 0); 
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const boyTex = (() => {
    const S = skinImg.width, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    g.drawImage(skinImg, 0, 0, S, S); const im = g.getImageData(0, 0, S, S), d = im.data, f = S / 1024;
    const tone = [238, 192, 154]; let sum = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { sum += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; n++; }
    const avg = sum / n;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4; let l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      const face = x < 400 * f && y < 400 * f;
      if (face) l = avg + (l - avg) * 0.5;
      const k = Math.pow(Math.max(l, 1) / avg, 0.85);
      d[i] = Math.min(255, tone[0] * k); d[i + 1] = Math.min(255, tone[1] * k); d[i + 2] = Math.min(255, tone[2] * k);
    }
    g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  // a blunt straight fringe across the forehead, sized from the hair and eyebrow shapes
  let fringeGeo = null;
  {
    const hb = new THREE.Box3(); hairs.forEach((h) => { h.geometry.computeBoundingBox(); hb.union(h.geometry.boundingBox); });
    let eb = null; scene.traverse((o) => { if (o.name === 'Eyebrows') { o.geometry.computeBoundingBox(); eb = o.geometry.boundingBox; } });
    if (eb) {
      const cx = (hb.min.x + hb.max.x) / 2, cz = (hb.min.z + hb.max.z) / 2, rx = (hb.max.x - hb.min.x) / 2 * 0.96, rz = (hb.max.z - hb.min.z) / 2 * 0.96;
      const browY = (eb.min.y + eb.max.y) / 2, H = 0.065;
      fringeGeo = new THREE.CylinderGeometry(1, 1, H, 24, 1, true, -1.15, 2.3);
      fringeGeo.scale(rx, 1, rz); fringeGeo.translate(cx, browY + 0.03 + H / 2, cz);
    }
  }
  return { noHeadGeo, matchTex, boyTex, fringeGeo, scene, bodyMesh, anims: anims.animations, skinTex, darkTex: bodyMesh.material.map, headInv: bodyMesh.skeleton.boneInverses[headIdx].clone(), hairs, numberSpot };
}

const cache = new Map();
const kitMat = (key, main, trim, rough) => { const k = key + main + trim; if (!cache.has(k)) cache.set(k, kitMaterial(main, trim, rough)); return cache.get(k); };

// Round 55: canvas texts (shirt numbers, name tags) are drawn before the webfont finishes loading on some phones,
// so they come out in a fallback font. Register every drawn text and draw it again once document.fonts is ready.
const fontRedraws = [];
if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { fontRedraws.forEach((f) => f()); });
  if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { fontRedraws.forEach((f) => f()); });
}

const numCache = new Map();
function numberMat(n, color = '#14233f', outline = '#ffffff') {
  const k = n + color + outline; if (numCache.has(k)) return numCache.get(k);
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d');
  const drawNum = () => {
    g.clearRect(0, 0, c.width, c.height);
    g.font = '900 140px "Lalezar", Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = outline; g.strokeText(String(n), 64, 84); g.fillStyle = color; g.fillText(String(n), 64, 84);
  };
  drawNum();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  fontRedraws.push(() => { drawNum(); tex.needsUpdate = true; });
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  numCache.set(k, m); return m;
}
function nameSprite(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  const drawName = () => {
    g.clearRect(0, 0, c.width, c.height);
    g.font = '800 78px "Lalezar","Cairo",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
    g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#10203a'; g.strokeText(text, 256, 70); g.fillStyle = '#ffd23f'; g.fillText(text, 256, 70);
  };
  drawName();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  fontRedraws.push(() => { drawName(); tex.needsUpdate = true; });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  s.scale.set(1.2, 0.3, 1); s.renderOrder = 4; return s;
}

// kit: {shirt, shirtTrim, shorts, shortsTrim, socks, socksTrim, boots, gloves?, hair: 0|1, hairColor, light: bool}
export function createPlayer(A, kit) {
  const root = SU.clone(A.scene);
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return; const k = o.userData.kind; o.castShadow = !k;
    if (k === 'shirt') o.material = kitMat('s', kit.shirt, kit.shirtTrim ?? kit.shirt);
    else if (k === 'shorts') o.material = kitMat('h', kit.shorts, kit.shortsTrim ?? kit.shorts);
    else if (k === 'socks') o.material = kitMat('k', kit.socks, kit.socksTrim ?? kit.socks);
    else if (k === 'boots') o.material = kitMat('b', kit.boots, kit.boots, 0.5);
    else if (k === 'gloves') { if (kit.gloves) o.material = kitMat('g', kit.gloves, kit.gloves, 0.6); else o.visible = false; }
    else if (o.geometry.attributes.position.count > 5000) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0x3a2016); if (kit.cartoonHead) o.geometry = A.noHeadGeo; o.material.map = kit.boy ? A.boyTex : kit.match ? A.matchTex : kit.light ? A.skinTex : A.darkTex; if (kit.boy) o.material.emissive.set(0x2a1810); o.material = rimify(o.material, 'rimbody'); o.material.needsUpdate = true; }
  });
  root.traverse((o) => { if (o.isSkinnedMesh && o.userData.kind !== 'gloves' && o.visible) addOutline(o); });
  if (kit.browColor != null) root.traverse((o) => { if (o.name === 'Eyebrows' && o.isMesh) { o.material = o.material.clone(); o.material.color.set(kit.browColor); } });
  let head; root.traverse((o) => { if (o.isBone && o.name === 'Head') head = o; });
  if (kit.fringe && A.fringeGeo) {
    const fm = new THREE.Mesh(A.fringeGeo, new THREE.MeshStandardMaterial({ color: kit.hairColor ?? 0x111111, roughness: 0.8, side: THREE.DoubleSide }));
    fm.matrixAutoUpdate = false; fm.matrix.copy(A.headInv); fm.castShadow = false; head.add(fm);
  }
  if (kit.cartoonHead) {
    root.traverse((o) => { if (/^(Eyes|Eyebrows|Eyelashes)$/.test(o.name)) o.visible = false; });
    const ch = buildCartoonHead(kit.cartoonHead); ch.matrixAutoUpdate = false; ch.matrix.copy(A.headInv).multiply(new THREE.Matrix4().makeTranslation(0, -(kit.cartoonHead.drop ?? 0.045), 0)); head.add(ch);
  }
  if (kit.headScale) { const c = kit.child; if (c) head.scale.set(kit.headScale / c.slimX, kit.headScale, kit.headScale / c.slimZ); else head.scale.setScalar(kit.headScale); }
  if (kit.hair != null && kit.hair >= 0) {
    const h = A.hairs[kit.hair].clone(); h.material = h.material.clone(); h.material.color.set(kit.hairColor ?? 0x222222); h.castShadow = false;
    h.matrixAutoUpdate = false; h.matrix.copy(A.headInv); head.add(h);
  }
  if (kit.armband) {   // captain armband: blue band with a white stripe on the left upper arm (sleeve)
    let ua, la; root.traverse((o) => { if (o.isBone && o.name === 'upperarm_l') ua = o; if (o.isBone && o.name === 'lowerarm_l') la = o; });
    if (ua && la) {
      const v = la.position.clone(), len = v.length(), dir = v.clone().normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const ab = kit.armband, g = new THREE.Group();
      const band = new THREE.Mesh(new THREE.CylinderGeometry(ab.r, ab.r, len * 0.17, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x2457c5, roughness: 0.7, side: THREE.DoubleSide }));
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(ab.r * 1.01, ab.r * 1.01, len * 0.04, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide }));
      g.add(band, stripe); g.quaternion.copy(q); g.position.copy(dir.multiplyScalar(len * (ab.at ?? 0.45))); band.castShadow = false; stripe.castShadow = false; ua.add(g);
    }
  }
  if (kit.number != null && A.numberSpot) {
    const sp = A.numberSpot; let sb; root.traverse((o) => { if (o.isBone && o.name === 'spine_03') sb = o; });
    const d = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.26), numberMat(kit.number, kit.numberColor, kit.numberOutline));
    d.position.copy(sp.pos); d.quaternion.copy(sp.quat); d.scale.setScalar(sp.scale); d.renderOrder = 3; d.castShadow = false; sb.add(d);
  }
  if (kit.child) {   // child proportions: smaller overall, shorter legs and arms (head is made bigger by headScale)
    const c = kit.child; root.scale.setScalar(c.s);
    root.traverse((o) => { if (!o.isBone) return; if (o.name === 'spine_01') o.scale.set(c.slimX, 1, c.slimZ); if (/^(thigh_[lr])$/.test(o.name)) o.scale.set(c.legXZ, c.legs, c.legXZ); if (/^(upperarm_[lr])$/.test(o.name)) o.scale.y = c.arms; });
  }
  if (kit.name) { const sprite = nameSprite(kit.name); const cs = kit.child ? kit.child.s : 1; sprite.position.set(0, kit.child ? kit.child.nameY / cs : 2.02, 0); sprite.scale.multiplyScalar(1 / cs); root.add(sprite); }
  const mixer = new THREE.AnimationMixer(root); const actions = {};
  A.anims.forEach((c) => { actions[c.name] = mixer.clipAction(c); });
  const bone = (n) => { let b; root.traverse((o) => { if (o.isBone && o.name === n) b = o; }); return b; };
  const bones = { uL: bone('upperarm_l'), uR: bone('upperarm_r'), lL: bone('lowerarm_l'), lR: bone('lowerarm_r'), spine: bone('spine_02'), tR: bone('thigh_r'), cR: bone('calf_r'), tL: bone('thigh_l'), cL: bone('calf_l'), head: bone('Head') };
  return { root, mixer, actions, bones, kit };
}

const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _w = new THREE.Quaternion(), _a = new THREE.Vector3(), _r = new THREE.Quaternion();
function rotWorld(root, b, axisLocal, ang) { // rotate bone around an axis given in the player's root space
  b.updateWorldMatrix(true, false); b.getWorldQuaternion(_w); root.getWorldQuaternion(_r); _a.copy(axisLocal).applyQuaternion(_r);
  _q.setFromAxisAngle(_a, ang); _w.premultiply(_q); b.parent.getWorldQuaternion(_p); b.quaternion.copy(_p.invert().multiply(_w));
}
const Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
// pose layer applied after mixer.update: armsUp 0..1 (arms reach overhead), guard 0..1 (hands in front)
export function applyPose(p, pose) {
  const { root, bones } = p; if (!bones.uL) return;
  if (pose.armsUp > 0.01) { rotWorld(root, bones.uL, Z, pose.armsUp * 2.5); rotWorld(root, bones.uR, Z, -pose.armsUp * 2.5); }
  if (pose.kick != null && bones.tR) { // -1 = leg far back, +1 = leg swung through; kick leg and a small counter swing of the other leg and arms
    const k = pose.kick;
    rotWorld(root, bones.tR, X, -k * 1.25);
    rotWorld(root, bones.cR, X, Math.max(0, -k) * 1.5 + Math.max(0, 1 - Math.abs(k)) * 0.25);
    rotWorld(root, bones.tL, X, k * 0.12);
    rotWorld(root, bones.uL, Z, 0.5 + Math.max(0, k) * 0.3); rotWorld(root, bones.uR, Z, -0.5 - Math.max(0, -k) * 0.3);
  }
  if (pose.cross > 0.01) { const c = pose.cross, T = { ux: -0.3, lx: -1.2, ly: -2.4 }; rotWorld(root, bones.uL, X, c * T.ux); rotWorld(root, bones.uR, X, c * T.ux); rotWorld(root, bones.lL, X, c * T.lx); rotWorld(root, bones.lR, X, c * T.lx); rotWorld(root, bones.lL, Y, c * T.ly); rotWorld(root, bones.lR, Y, -c * T.ly); }
  if (Math.abs(pose.bow) > 0.01) { rotWorld(root, bones.spine, X, pose.bow * 0.55); rotWorld(root, bones.uR, X, pose.bow * -1.3); }   // negative bow = lean back (Round 55 knee slide)
  // Round 55: kneel (the knee-slide celebration): both calves folded under, thighs slightly back
  if (pose.kneel > 0.01 && bones.tL) {
    const k = pose.kneel;
    rotWorld(root, bones.tL, X, k * 0.15); rotWorld(root, bones.tR, X, k * 0.15);
    if (bones.cL) { rotWorld(root, bones.cL, X, k * 1.9); rotWorld(root, bones.cR, X, k * 1.9); }
  }
  if (pose.slump > 0.01) { rotWorld(root, bones.spine, X, pose.slump * 0.28); if (bones.head) rotWorld(root, bones.head, X, pose.slump * 0.25); }
  if (pose.guard > 0.01) { rotWorld(root, bones.uL, X, pose.guard * -0.9); rotWorld(root, bones.uR, X, pose.guard * -0.9); }
  // Round 18 (attack mode): one-hand call for the ball - only the left arm rises. Inert unless a
  // pose sets wave; the hero, keeper and wall never set it, so their look is unchanged.
  if (pose.wave > 0.01 && bones.uL) { rotWorld(root, bones.uL, Z, pose.wave * 2.3); if (bones.lL) rotWorld(root, bones.lL, Z, pose.wave * 0.4); }
  // Round 55: hands on the head (the wall's reaction to a goal): arms up and folded in
  if (pose.headHands > 0.01 && bones.uL) {
    const c = pose.headHands;
    rotWorld(root, bones.uL, Z, c * 2.3); rotWorld(root, bones.uR, Z, -c * 2.3);
    if (bones.lL) { rotWorld(root, bones.lL, Z, -c * 1.5); rotWorld(root, bones.lR, Z, c * 1.5); }
  }
  // fix round 2 (additive, on top of the rest): the keeper stretches both arms toward his dive side, elbows almost straight
  if (pose.reach > 0.01 && bones.uL) {
    const r = pose.reach, dir = pose.reachDir || 1;
    const lead = dir > 0 ? bones.uR : bones.uL, trail = dir > 0 ? bones.uL : bones.uR;
    rotWorld(root, lead, Z, -dir * r * 1.45);
    rotWorld(root, trail, Z, -dir * r * 1.0);
    if (bones.lL) { rotWorld(root, bones.lL, Z, -dir * r * 0.3); rotWorld(root, bones.lR, Z, -dir * r * 0.3); }
  }
}
