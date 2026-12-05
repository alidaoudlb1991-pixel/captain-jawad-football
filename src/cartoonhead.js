// A cartoon head built in code (no photo, no image). Coordinates are in the body mesh space, face looks toward +z.
import * as THREE from 'three';

const C = { x: 0, y: 1.722, z: 0.012 };           // head centre
const R = { x: 0.083, y: 0.089, z: 0.094 };       // head radii

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// face surface z for a given x, y (front of the round head)
function surfZ(x, y) {
  const dy = (y - C.y) / R.y; let sx = R.x;
  if (dy < 0) sx = R.x * (1 - 0.2 * dy * dy);
  const k = 1 - (x / sx) ** 2 - dy * dy;
  return C.z + R.z * Math.sqrt(Math.max(0.05, k)) * (dy < 0 ? 1 - 0.1 * dy * dy : 1);
}

export function buildCartoonHead(opts = {}) {
  const skin = opts.skin ?? 0xdcae86, hairC = opts.hair ?? 0x0b0705;
  const g = new THREE.Group(); g.name = 'cartoonHead';
  const std = (color, rough = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, emissive: extra.emissive ?? 0x000000, side: extra.side ?? THREE.FrontSide });
  const skinMat = std(skin, 0.8, { emissive: 0x5a3822 });
  const add = (geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = false; m.receiveShadow = false; g.add(m); return m; };

  // face: a round head, narrower toward the chin
  const fg = new THREE.SphereGeometry(1, 40, 28), p = fg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < 0) { const t = -y; const k = 1 - 0.2 * t * t; x *= k; z *= (1 - 0.1 * t * t); }
    p.setXYZ(i, C.x + x * R.x, C.y + y * R.y, C.z + z * R.z);
  }
  fg.computeVertexNormals(); add(fg, skinMat, 0, 0, 0);
  // neck stub so there is no gap under the chin
  add(new THREE.CylinderGeometry(0.046, 0.05, 0.1, 20), opts.skin ? skinMat : std(0xcfa27a, 0.85, { emissive: 0x4a2e1c }), 0, 1.6, 0.0);

  // ears
  for (const s of [-1, 1]) {
    const e = add(new THREE.SphereGeometry(1, 14, 12), skinMat, s * 0.0835, 1.716, -0.004, 0.0075, 0.02, 0.0135); e.rotation.y = s * 0.45;
    add(new THREE.SphereGeometry(1, 10, 8), std(0xd9a07c, 0.9), s * 0.0825, 1.716, 0.0, 0.0035, 0.011, 0.007).rotation.y = s * 0.45;
  }

  // eyes: white, brown iris, dark pupil, tiny highlight
  const white = std(0xf6f3ee, 0.5), iris = std(0x4a2c16, 0.4), pupil = std(0x050303, 0.3), spark = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const E = opts.eyeScale ?? 1, ex = s * (opts.eyeX ?? 0.0345), ey = opts.eyeY ?? 1.7195, z0 = surfZ(ex, ey);
    add(new THREE.SphereGeometry(1, 20, 14), white, ex, ey, z0 - 0.0015, 0.0152 * E, 0.0112 * E, 0.0075);
    add(new THREE.CircleGeometry(0.0108 * E, 24), iris, ex + s * 0.0008, ey, z0 + 0.0062);
    add(new THREE.CircleGeometry(0.0056 * E, 20), pupil, ex + s * 0.0008, ey, z0 + 0.0066);
    add(new THREE.CircleGeometry(0.0020 * E, 12), spark, ex + s * 0.0008 + 0.0028 * E, ey + 0.0032 * E, z0 + 0.0070);
    // soft upper lid line
    const lid = add(new THREE.TorusGeometry(0.0148 * E, 0.0014, 6, 20, Math.PI * 0.95), std(0x20120c, 0.8), ex, ey + 0.0008 * E, z0 + 0.0060); lid.rotation.z = Math.PI * 0.025;
    // brows: thin, dark, straight with a slight rise to the outside
    const by = 1.742 + (E - 1) * 0.004, bz = surfZ(s * 0.036, by);
    const brow = add(new THREE.BoxGeometry(0.031, 0.0042, 0.004), std(0x0c0705, 0.9), s * 0.038, by + 0.0005, bz + 0.0015); brow.rotation.z = s * -0.07; brow.rotation.y = s * -0.35;
  }
  // nose, mouth
  const nose = add(new THREE.SphereGeometry(1, 16, 12), std(0xdfae88, 0.85, { emissive: 0x2a1810 }), 0, 1.6985, surfZ(0, 1.6985) + 0.0025, 0.0092, 0.0102, 0.0095);
  add(new THREE.SphereGeometry(1, 10, 8), std(0xb8826a, 0.9), -0.0058, 1.693, surfZ(0, 1.693) + 0.0035, 0.0028, 0.0025, 0.0025);
  add(new THREE.SphereGeometry(1, 10, 8), std(0xb8826a, 0.9), 0.0058, 1.693, surfZ(0, 1.693) + 0.0035, 0.0028, 0.0025, 0.0025);
  const my = 1.6665, mz = surfZ(0, my);
  add(new THREE.SphereGeometry(1, 16, 8), std(0xd98f84, 0.7), 0, my - 0.0025, mz + 0.0012, 0.0105, 0.0042, 0.0045);   // lower lip
  const mouth = add(new THREE.TorusGeometry(0.0125 * (opts.smile ?? 1), 0.0014, 6, 18, Math.PI * (opts.smile ? 0.8 : 0.62)), std(0x9c4a44, 0.7), 0, my + (opts.smile ? 0.0105 : 0.0085), mz + 0.0022);
  mouth.rotation.z = -Math.PI / 2 - Math.PI * (opts.smile ? 0.4 : 0.31);
  // cheeks: very soft blush
  for (const s of [-1, 1]) add(new THREE.CircleGeometry(0.011, 16), new THREE.MeshBasicMaterial({ color: 0xe58f7c, transparent: true, opacity: 0.22, depthWrite: false }), s * 0.052, 1.683, surfZ(s * 0.052, 1.683) + 0.0016).rotation.y = s * 0.45;

  // hair: a round bowl with a straight fringe
  const hg = new THREE.SphereGeometry(1, 44, 30), hp = hg.attributes.position;
  const hc = { x: 0, y: 1.727, z: 0.006 }, hr = { x: 0.0885, y: 0.1, z: 0.1 };
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i);
    const phi = Math.abs(Math.atan2(x, z));                      // 0 at the front, PI at the back
    const edge = 1.690 - 0 + 0.078 * (1 - smooth(0.9, 1.9, phi)) + 0.045 * (1 - smooth(1.9, 3.0, phi)) * smooth(1.2, 1.9, phi);
    let wy = hc.y + y * hr.y;
    const sweep = opts.sweep ? (opts.sweep * (x / (Math.abs(x) + 0.35)) * (1 - smooth(0.9, 1.9, phi))) : 0;
    const edge2 = edge - sweep; if (wy < edge2) { wy = edge2 - 0.012; x *= 0.55; z *= 0.55; }
    hp.setXYZ(i, hc.x + x * hr.x, wy, hc.z + z * hr.z);
  }
  hg.computeVertexNormals();
  add(hg, std(hairC, 0.85, { side: THREE.DoubleSide }), 0, 0, 0);
  if (opts.lock) {   // a swept lock of hair across the forehead, falling toward one side
    const hm = std(hairC, 0.85, { side: THREE.DoubleSide });
    const l1 = add(new THREE.SphereGeometry(1, 20, 14), hm, 0.018, 1.7745, surfZ(0.018, 1.7745) + 0.003, 0.058, 0.0165, 0.02); l1.rotation.z = -0.32;
    const l2 = add(new THREE.SphereGeometry(1, 16, 12), hm, 0.05, 1.766, surfZ(0.05, 1.766) + 0.001, 0.024, 0.014, 0.018); l2.rotation.z = -0.75; l2.rotation.y = 0.4;
  }
  g.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; } });
  return g;
}

// remove the original head triangles from a skinned body geometry (hero only): returns a new geometry
export function geometryWithoutHead(geo, headIdx) {
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, n = geo.attributes.position.count, hw = new Float32Array(n);
  for (let i = 0; i < n; i++) { let w = 0; const a = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)], b = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)]; for (let k = 0; k < 4; k++) if (a[k] === headIdx) w += b[k]; hw[i] = w; }
  const idx = geo.index.array, out = [];
  for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; if ((hw[a] + hw[b] + hw[c]) / 3 > 0.5) continue; out.push(a, b, c); }
  const g2 = geo.clone(); g2.setIndex(out); return g2;
}
