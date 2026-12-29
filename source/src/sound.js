// ============================================================================
// Sound, made on the spot: blocks of concrete in a bare room
// ============================================================================
import { S } from './settings.js';
let ac, out, wet, air, quiet = false;
const R = Math.random, rr = (a, b) => a + (b - a) * R();
const node = (C, o, ...to) => { const n = new C(ac, o); for (const d of to) n.connect(d); return n; };
const buffer = (s, f) => { const n = ac.sampleRate * s | 0, b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: ac.sampleRate }); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = f(i / ac.sampleRate, R() * 2 - 1); } return b; };
export function wake() {
  if (ac) { if (ac.state == 'suspended') ac.resume(); return; }
  try {
    ac = new AudioContext(); out = node(GainNode, { gain: quiet ? 0 : .8 }, node(DynamicsCompressorNode, { threshold: -14, ratio: 8, attack: .002, release: .2 }, ac.destination));
    let y = 0; wet = node(ConvolverNode, { buffer: buffer(2.6, (t, r) => { y += (r - y) * (.12 + .6 * Math.exp(-t * 5)); return y * Math.exp(-t * 2.5) * Math.min(1, t * 200); }) }, node(GainNode, { gain: .55 }, out));
    air = buffer(3, (t, r) => r); const hum = node(AudioBufferSourceNode, { buffer: air, loop: true, playbackRate: .5 }, node(BiquadFilterNode, { type: 'lowpass', frequency: 140 }, node(GainNode, { gain: .02 }, out))); hum.start();
  } catch (e) { ac = 0; console.warn(e); }
}
export const mute = () => { quiet = !quiet; if (ac) out.gain.setTargetAtTime(quiet ? 0 : .8, ac.currentTime, .05); return quiet; };
function burst(type, f, Q, vol, long, to) { const t = ac.currentTime, g = node(GainNode, { gain: 0 }, to), s = node(AudioBufferSourceNode, { buffer: air }, node(BiquadFilterNode, { type, frequency: f, Q }, g)); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(1e-4, t + long); s.start(t, R() * 2.5, long + .02); }
function tone(f, vol, long, to) { const t = ac.currentTime, g = node(GainNode, { gain: 0 }, to), o = node(OscillatorNode, { frequency: f }, g); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(1e-4, t + long); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .8, t + long); o.start(t); o.stop(t + long + .02); }
// speed of the blow, mass, where: side −1…1, how far
export function knock(v, m, side, far) {
  if (!ac) return; const k = Math.min(1, v / 7), size = Math.cbrt(30 / m), near = 1 / (1 + far * .35), p = node(StereoPannerNode, { pan: side * .7 }, out, wet), g = node(GainNode, { gain: near * (.10 + .9 * k ** 1.3) }, p);
  tone(rr(58, 70) * size, 1.1, .13 + .1 * k, g); burst('lowpass', 260 * size, .8, 1.2, .07, g); burst('bandpass', rr(1100, 1700) * size, 1.2, .9 * k + .15, .035, g);
  for (const f of [412, 683, 1130, 1790]) tone(f * size * rr(.94, 1.06), .10 * (.3 + k), rr(.03, .06), g); // the block itself, dull
  if (k > .35) burst('highpass', 3200, .5, .22 * k, .12, g); // grit
}
export const step = () => { if (ac) { const g = node(GainNode, { gain: .10 }, out, wet); burst('lowpass', rr(220, 320), 1, .9, .06, g); burst('bandpass', rr(1400, 2200), .7, .25, .04, g); } };
export const whoosh = (v) => { if (ac) burst('bandpass', 300 + 60 * v, .8, .012 * v, .22, out); };
