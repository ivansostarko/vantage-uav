/**
 * VANTAGE UAV · audio engine
 * ──────────────────────────
 * Pure WebAudio synthesis — no samples. Every airframe gets its own
 * voice profile (waveform, base pitch, detune, filter, LFO character)
 * so a Titan X8 sounds nothing like a Viper R5 or a Scout helicopter.
 */
import { S, G } from './state.js';

let ctx = null, engine = null;

/** Voice profile per drone id. */
const VOICES = {
  colibri:    { wave: 'sawtooth', base: 105, detune: 8,  filter: 900,  lfo: 0,   gain: 0.05 },
  viper:      { wave: 'square',   base: 210, detune: 22, filter: 2600, lfo: 0,   gain: 0.055 },
  phantomfpv: { wave: 'square',   base: 175, detune: 16, filter: 2100, lfo: 0,   gain: 0.05 },
  atlas:      { wave: 'sawtooth', base: 78,  detune: 6,  filter: 640,  lfo: 0,   gain: 0.06 },
  titan:      { wave: 'sawtooth', base: 58,  detune: 5,  filter: 480,  lfo: 0,   gain: 0.07 },
  scout:      { wave: 'sawtooth', base: 66,  detune: 3,  filter: 700,  lfo: 11,  gain: 0.065 },  // rotor thump
  medevac:    { wave: 'sawtooth', base: 74,  detune: 3,  filter: 760,  lfo: 13,  gain: 0.06 },
  albatros:   { wave: 'triangle', base: 130, detune: 4,  filter: 1200, lfo: 0,   gain: 0.045 },  // smooth cruise
  pegasus:    { wave: 'sawtooth', base: 92,  detune: 10, filter: 1000, lfo: 5,   gain: 0.055 },
  ghost:      { wave: 'sine',     base: 95,  detune: 6,  filter: 700,  lfo: 0,   gain: 0.035 },  // quiet ISR
  condor:     { wave: 'sawtooth', base: 88,  detune: 4,  filter: 900,  lfo: 2,   gain: 0.06 },
  talon:      { wave: 'sawtooth', base: 120, detune: 14, filter: 1500, lfo: 0,   gain: 0.06 },
};

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function startEngine(droneId) {
  stopEngine();
  if (!S.sound) return;
  const a = ac();
  const v = VOICES[droneId] || VOICES.colibri;

  const o1 = a.createOscillator(), o2 = a.createOscillator();
  o1.type = v.wave; o2.type = v.wave;
  o1.frequency.value = v.base; o2.frequency.value = v.base * 1.01;
  o2.detune.value = v.detune * 4;

  const filt = a.createBiquadFilter();
  filt.type = 'lowpass'; filt.frequency.value = v.filter; filt.Q.value = 1.2;

  const gain = a.createGain(); gain.gain.value = 0;

  let lfo = null, lfoGain = null;
  if (v.lfo) {  // helicopter blade-slap amplitude modulation
    lfo = a.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = v.lfo;
    lfoGain = a.createGain(); lfoGain.gain.value = 0.45;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    lfo.start();
  }

  o1.connect(filt); o2.connect(filt); filt.connect(gain); gain.connect(a.destination);
  o1.start(); o2.start();
  engine = { o1, o2, filt, gain, lfo, v };
}

export function tickEngine(throttle01, speed01) {
  if (!engine || !S.sound) return;
  const { o1, o2, filt, gain, v } = engine;
  const t = Math.max(0.06, throttle01);
  const f = v.base * (0.9 + t * 0.9 + speed01 * 0.35);
  o1.frequency.setTargetAtTime(f, ctx.currentTime, 0.08);
  o2.frequency.setTargetAtTime(f * 1.012, ctx.currentTime, 0.08);
  filt.frequency.setTargetAtTime(v.filter * (0.6 + t), ctx.currentTime, 0.1);
  gain.gain.setTargetAtTime(v.gain * (0.35 + t * 0.75), ctx.currentTime, 0.12);
}

export function stopEngine() {
  if (!engine) return;
  try {
    engine.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    const e = engine;
    setTimeout(() => { try { e.o1.stop(); e.o2.stop(); if (e.lfo) e.lfo.stop(); } catch { /* done */ } }, 220);
  } catch { /* already gone */ }
  engine = null;
}

/* ── one-shots ────────────────────────────────────────────────── */
function blip(freq, dur, type = 'sine', vol = 0.12, sweep = 0) {
  if (!S.sound) return;
  const a = ac();
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.value = freq;
  if (sweep) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + sweep), a.currentTime + dur);
  g.gain.value = vol; g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g); g.connect(a.destination);
  o.start(); o.stop(a.currentTime + dur);
}

function noiseBurst(dur, vol = 0.2, cutoff = 1800) {
  if (!S.sound) return;
  const a = ac();
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
  const g = a.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(a.destination); src.start();
}

export const sfx = {
  gun:      () => noiseBurst(0.08, 0.14, 3200),
  hit:      () => blip(220, 0.15, 'square', 0.1, -120),
  kill:     () => { blip(440, 0.12, 'square', 0.1); setTimeout(() => blip(660, 0.15, 'square', 0.1), 90); },
  gate:     () => { blip(740, 0.1, 'sine', 0.12); setTimeout(() => blip(1050, 0.12, 'sine', 0.1), 70); },
  lap:      () => { blip(520, 0.1); setTimeout(() => blip(780, 0.1), 80); setTimeout(() => blip(1040, 0.16), 160); },
  waypoint: () => blip(880, 0.18, 'sine', 0.12),
  crash:    () => noiseBurst(0.6, 0.3, 900),
  thunder:  () => noiseBurst(1.2, 0.22, 400),
  ui:       () => blip(600, 0.05, 'sine', 0.06),
  damage:   () => blip(140, 0.2, 'sawtooth', 0.12, -60),
};
