// Step 4, chunk C: each world has its own stadium mood (sky, light, grass tint). Only colours change, so it costs no speed.
import * as THREE from 'three';

const LOOKS = {
  1: null,   // ملعب الحارة: the normal bright day
  2: { top: 0xf2a65a, mid: 0xffd9a0, bot: 0xfff0d0, fog: 0xffe2b8, hemi: 0.9, sunC: 0xffe0a8, sun: 2.3, pitch: 0xffffff, crowd: 0xffffff },        // school: warm morning
  3: { top: 0x2f8de0, mid: 0x7fd0ff, bot: 0xe6f6ff, fog: 0xd6f0ff, hemi: 0.95, sunC: 0xffffff, sun: 2.5, pitch: 0xe8fff0, crowd: 0xffffff },        // city league: clear bright blue
  4: { top: 0x6a3d9a, mid: 0xff8f6b, bot: 0xffd0a0, fog: 0xffb98f, hemi: 0.75, sunC: 0xffa860, sun: 2.0, pitch: 0xffe6d0, crowd: 0xffd8c0 },        // national league: sunset
  5: { top: 0x070f2a, mid: 0x1f3a78, bot: 0x4b6bb0, fog: 0x2a4380, hemi: 0.6, sunC: 0xc4d6ff, sun: 1.5, pitch: 0xb4d0b8, crowd: 0xc8c8ee },       // continental: floodlit night
  6: { top: 0x3a1a6e, mid: 0xc86bd0, bot: 0xffd36b, fog: 0xe9a8c8, hemi: 0.8, sunC: 0xffd070, sun: 2.2, pitch: 0xfff0c0, crowd: 0xffe9a8 },        // world cup: golden dusk
};

export function initWorldLook({ skyU, hemi, sun, scene, pitch, crowd }) {
  const base = {
    top: skyU.top.value.clone(), mid: skyU.mid.value.clone(), bot: skyU.bot.value.clone(), fog: scene.fog.color.clone(),
    hemi: hemi.intensity, sunC: sun.color.clone(), sun: sun.intensity, pitch: pitch.material.color.clone(), crowd: crowd.material.color.clone(),
  };
  return function setWorldLook(w) {
    const L = LOOKS[w] || null;
    const c = (key, target) => target.copy(L ? new THREE.Color(L[key]) : base[key]);
    c('top', skyU.top.value); c('mid', skyU.mid.value); c('bot', skyU.bot.value); c('fog', scene.fog.color);
    hemi.intensity = L ? L.hemi : base.hemi;
    c('sunC', sun.color); sun.intensity = L ? L.sun : base.sun;
    c('pitch', pitch.material.color); c('crowd', crowd.material.color);
  };
}
