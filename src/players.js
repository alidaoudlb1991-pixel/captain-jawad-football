// Realistic-stylized players: free CC0 Quaternius base character + animation library, dressed in code.
// Kit = extra skinned shells built from the body mesh (so shirt/shorts/socks/boots are real 3D layers).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SU from 'three/examples/jsm/utils/SkeletonUtils.js';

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
  const m = new THREE.SkinnedMesh(ng, new THREE.MeshBasicMaterial()); m.bind(body.skeleton, body.bindMatrix); m.userData.kind = kind; m.frustumCulled = false; m.castShadow = true;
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
  return m;
}

export async function loadPlayerAssets(base = './models/') {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const get = (u) => new Promise((res, rej) => L.load(base + u, res, undefined, rej));
  const [body, anims, h1, h2] = await Promise.all([get('14-body.glb'), get('15-anims.glb'), get('12-Hair_Buzzed.glb'), get('13-Hair_SimpleParted.glb')]);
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
  const skinTex = new THREE.TextureLoader().load(base + '11-skin_light.jpg'); skinTex.flipY = false; skinTex.colorSpace = THREE.SRGBColorSpace; skinTex.anisotropy = 4;
  const headIdx = bodyMesh.skeleton.bones.findIndex((b) => b.name === 'Head');
  const hairs = [h1, h2].map((h) => { let mesh; h.scene.traverse((o) => { if (o.isMesh) mesh = o; }); return mesh; });
  return { scene, bodyMesh, anims: anims.animations, skinTex, darkTex: bodyMesh.material.map, headInv: bodyMesh.skeleton.boneInverses[headIdx].clone(), hairs };
}

const cache = new Map();
const kitMat = (key, main, trim, rough) => { const k = key + main + trim; if (!cache.has(k)) cache.set(k, kitMaterial(main, trim, rough)); return cache.get(k); };

// kit: {shirt, shirtTrim, shorts, shortsTrim, socks, socksTrim, boots, gloves?, hair: 0|1, hairColor, light: bool}
export function createPlayer(A, kit) {
  const root = SU.clone(A.scene);
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return; const k = o.userData.kind; o.castShadow = true;
    if (k === 'shirt') o.material = kitMat('s', kit.shirt, kit.shirtTrim ?? kit.shirt);
    else if (k === 'shorts') o.material = kitMat('h', kit.shorts, kit.shortsTrim ?? kit.shorts);
    else if (k === 'socks') o.material = kitMat('k', kit.socks, kit.socksTrim ?? kit.socks);
    else if (k === 'boots') o.material = kitMat('b', kit.boots, kit.boots, 0.5);
    else if (k === 'gloves') { if (kit.gloves) o.material = kitMat('g', kit.gloves, kit.gloves, 0.6); else o.visible = false; }
    else if (o.geometry.attributes.position.count > 5000) { o.material = o.material.clone(); o.material.emissive = new THREE.Color(0x3a2016); o.material.map = kit.light ? A.skinTex : A.darkTex; o.material.needsUpdate = true; }
  });
  let head; root.traverse((o) => { if (o.isBone && o.name === 'Head') head = o; });
  if (kit.hair != null && kit.hair >= 0) {
    const h = A.hairs[kit.hair].clone(); h.material = h.material.clone(); h.material.color.set(kit.hairColor ?? 0x222222); h.castShadow = true;
    h.matrixAutoUpdate = false; h.matrix.copy(A.headInv); head.add(h);
  }
  const mixer = new THREE.AnimationMixer(root); const actions = {};
  A.anims.forEach((c) => { actions[c.name] = mixer.clipAction(c); });
  const bone = (n) => { let b; root.traverse((o) => { if (o.isBone && o.name === n) b = o; }); return b; };
  const bones = { uL: bone('upperarm_l'), uR: bone('upperarm_r'), lL: bone('lowerarm_l'), lR: bone('lowerarm_r'), spine: bone('spine_02'), tR: bone('thigh_r'), cR: bone('calf_r'), tL: bone('thigh_l'), cL: bone('calf_l') };
  return { root, mixer, actions, bones, kit };
}

const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _w = new THREE.Quaternion(), _a = new THREE.Vector3(), _r = new THREE.Quaternion();
function rotWorld(root, b, axisLocal, ang) { // rotate bone around an axis given in the player's root space
  b.updateWorldMatrix(true, false); b.getWorldQuaternion(_w); root.getWorldQuaternion(_r); _a.copy(axisLocal).applyQuaternion(_r);
  _q.setFromAxisAngle(_a, ang); _w.premultiply(_q); b.parent.getWorldQuaternion(_p); b.quaternion.copy(_p.invert().multiply(_w));
}
const Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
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
  if (pose.guard > 0.01) { rotWorld(root, bones.uL, X, pose.guard * -0.9); rotWorld(root, bones.uR, X, pose.guard * -0.9); }
}
