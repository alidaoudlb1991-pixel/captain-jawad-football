// Step 7: all sounds are made in code with the browser's audio engine (no sound files). Honors the switches in settings.js.
import { audioPrefs } from './settings.js';
let ac = null, master = null, musicTimer = 0, noiseBuf = null, step = 0, nextT = 0;
function ctx() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC(); master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}
function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
function tone(type, f0, f1, t, dur, peak, dest = master) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  env(g, t, 0.01, peak, dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}
function noise(t, dur, peak, type, freq, q = 1, freqEnd = 0) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur); f.Q.value = q;
  const g = ac.createGain(); env(g, t, Math.min(0.05, dur / 3), peak, dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
}
function crowd(t, dur, peak) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.7;
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
}
function chant(t) {   // three rhythmic shouts, like the crowd chanting a name
  [0, 0.42, 0.84].forEach((o, i) => {
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 2.5; f.connect(master);
    tone('sawtooth', 200 + i * 6, 170 + i * 6, t + o, 0.3, 0.07, f);
    tone('sawtooth', 300, 260, t + o + 0.2, 0.25, 0.06, f);
  });
}
const SFX = {
  kick(t) { tone('sine', 170, 45, t, 0.16, 0.7); noise(t, 0.07, 0.35, 'lowpass', 1500); },
  whistle(t) { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = 'sine'; o.frequency.value = 2900; l.frequency.value = 38; lg.gain.value = 90; l.connect(lg); lg.connect(o.frequency); env(g, t, 0.02, 0.22, 0.55); o.connect(g); g.connect(master); o.start(t); l.start(t); o.stop(t + 0.6); l.stop(t + 0.6); },
  post(t) { tone('triangle', 1250, 1200, t, 0.5, 0.35); tone('square', 640, 600, t, 0.25, 0.06); },
  save(t) { tone('sine', 140, 70, t, 0.14, 0.5); noise(t, 0.12, 0.3, 'bandpass', 2200, 1); tone('sawtooth', 330, 220, t + 0.1, 0.4, 0.05); },
  goal(t) { noise(t, 0.35, 0.3, 'highpass', 2500, 0.7, 5000); crowd(t + 0.05, 2.4, 0.5); chant(t + 0.25); [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, t + 0.1 + i * 0.09, 0.3, 0.16)); },
  final(t) { crowd(t, 4.2, 0.55); chant(t + 0.3); chant(t + 1.7); [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, t + 0.15 + i * 0.16, 0.34, 0.15)); },
  // Round 55: the crowd gasps "aaah" when a shot passes just by the post or bar (short, generated, no files)
  ooh(t) {
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(760, t); f.frequency.exponentialRampToValueAtTime(430, t + 0.8); f.Q.value = 1.1; f.connect(master);
    tone('sawtooth', 330, 200, t, 0.8, 0.05, f); tone('sawtooth', 390, 250, t + 0.05, 0.72, 0.04, f);
    noise(t, 0.8, 0.16, 'bandpass', 950, 0.8, 520);
  },
  // Round 55: a soft disappointed "oooh" when the keeper saves
  groan(t) {
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.7); f.Q.value = 1.2; f.connect(master);
    tone('sawtooth', 245, 155, t, 0.7, 0.05, f); tone('sawtooth', 295, 190, t + 0.04, 0.62, 0.04, f);
  },
  // Round 55: a small bright tick as each end-screen star pops in
  starTick(t) { tone('triangle', 990, 1320, t, 0.14, 0.22); tone('sine', 1980, 1980, t + 0.02, 0.09, 0.1); },
};
export function sfx(name) {
  if (!audioPrefs.sound) return;
  try { if (!ctx()) return; if (ac.state === 'suspended') ac.resume(); SFX[name] && SFX[name](ac.currentTime + 0.01); } catch (e) { window.__sfxErr = String(e && e.message); }
}
// a soft, slow loop (C major pentatonic over a simple bass), scheduled a little ahead. Ali found the first version annoying, so: sine waves, about half the volume, slower steps
const NOTES = [523, 587, 659, 784, 880, 784, 659, 587], BASS = [131, 131, 175, 175, 196, 196, 175, 147];
function music() {
  if (!ac || ac.state !== 'running') return;
  if (!audioPrefs.music) { nextT = 0; return; }
  if (!nextT || nextT < ac.currentTime) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.6) {
    const i = step % 8; tone('sine', NOTES[(i * 3 + (step >> 3)) % 8], NOTES[(i * 3 + (step >> 3)) % 8], nextT, 0.42, 0.022);
    if (i % 2 === 0) tone('sine', BASS[(step >> 1) % 8], BASS[(step >> 1) % 8], nextT, 0.7, 0.03);
    nextT += 0.45; step++;
  }
}
function unlock() {
  if (!ctx()) return;
  if (ac.state === 'suspended') ac.resume();
  if (!musicTimer) musicTimer = setInterval(music, 250);
}
['pointerdown', 'touchend', 'keydown'].forEach((e) => addEventListener(e, unlock, { passive: true }));
window.__sfx = { sfx, state: () => (ac ? ac.state : 'none'), time: () => (ac ? ac.currentTime : 0) };
