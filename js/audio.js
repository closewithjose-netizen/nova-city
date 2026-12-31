// Sonido sintetizado con WebAudio: pasos, interfaz, ambiente.
import { G, clamp } from './core.js';
import { P } from './player.js';
import { LAKE, lakeR } from './nature.js';
let ac, out, nb; const amb = {};
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function tone(f, d, v = .12, type = 'sine', to, at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, .008, d, v); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); }
function noise(d, f, q, v, to, type = 'bandpass', at = 0) { const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); b.Q.value = q; env(g, t, .005, d, v); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d + .05); }
const F = {
  step: () => { const grass = P.pos.y < 40 && (Math.abs(P.pos.x) > 106 || Math.abs(P.pos.z) > 130); noise(.09, grass ? 900 : 380 + Math.random() * 120, grass ? .6 : 1.2, grass ? .1 : .16); },
  tap: () => tone(620, .07, .08, 'sine', 820), buy: () => { tone(880, .1, .09); tone(1320, .16, .09, 'sine', 0, .08); }, no: () => { tone(260, .16, .1, 'triangle', 190); }, goal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .3, .09, 'triangle', 0, i * .1)),
  splash: () => { noise(.6, 900, .5, .4, 300); }, swim: () => noise(.35, 600, .7, .13, 300), laser: () => { tone(1500, .16, .13, 'sawtooth', 180); noise(.1, 2600, 1, .12); }, rail: () => { tone(300, .4, .2, 'sawtooth', 50); noise(.35, 900, .6, .3, 200); }, plasma: () => { tone(700, .3, .16, 'square', 90); noise(.25, 1500, .8, .18, 300); },
  hit: () => { tone(1200, .12, .13, 'triangle', 1700); tone(1800, .14, .08, 'sine', 0, .05); }, beep: () => tone(740, .12, .1), go: () => tone(1240, .4, .13), scan: () => tone(320, 1.2, .07, 'sine', 940), servo: () => tone(180 + Math.random() * 60, .3, .035, 'sawtooth', 260), sizzle: () => noise(1.6, 5200, .6, .09, 3800), lift: () => { tone(110, 1.1, .07, 'sine', 190); tone(988, .4, .07, 'sine', 0, 1); }, bark: () => { for (const a of [0, .24]) { tone(420, .11, .16, 'sawtooth', 210, a); noise(.1, 900, 1, .14, 0, 'bandpass', a); } }, reel: () => { for (let i = 0; i < 8; i++) noise(.02, 2400, 3, .12, 0, 'bandpass', i * .07); },
  bird: () => { const f = 2600 + Math.random() * 1600; for (let i = 0; i < 2 + Math.random() * 3; i++) tone(f, .09, .02, 'sine', f * (1.1 + Math.random() * .35), i * .13); },
};
export function startAudio() {
  if (ac) { ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } out = ac.createGain(); out.gain.value = .8; const cp = ac.createDynamicsCompressor(); out.connect(cp).connect(ac.destination); nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (k, f, q, type = 'lowpass') => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); amb[k] = g; return b; }; loop('wind', 260, .4); loop('water', 1500, .4, 'bandpass'); loop('rotor', 120, 1.2);
  G.sfx = n => { if (ac.state === 'running') F[n]?.(); };
}
let nx = 0; export function updateAudio() {
  if (!ac || ac.state !== 'running') return; const p = P.pos, t = ac.currentTime, set = (k, v) => amb[k].gain.setTargetAtTime(v, t, .4); const near = (x, z, r) => clamp(1 - Math.hypot(p.x - x, p.z - z) / r, 0, 1); const inn = G.inside ? .25 : 1;
  set('wind', (.05 + clamp((p.y - 20) / 140, 0, 1) * .1) * inn); set('water', p.y > 20 ? 0 : (near(-50, 0, 26) * .09 + near(-16, -77, 26) * .12 + clamp(1 - Math.abs(lakeR(p.x, p.z) - 92) / 25, 0, 1) * .03) * inn); const h = G.heli; set('rotor', h ? h.sp * clamp(1 - h.g.position.distanceTo(p) / 160, 0, 1) * .5 : 0); if (h && h.sp > .05) amb.rotor.gain.setTargetAtTime(h.sp * clamp(1 - h.g.position.distanceTo(p) / 160, 0, 1) * (.32 + .3 * Math.abs(Math.sin(G.time * 34))), t, .01);
  if (G.time > nx && !G.inside && p.y < 30) { nx = G.time + 2 + Math.random() * 6; if (!(G.night > .5)) G.sfx('bird'); }
}
G.piano = () => { if (!ac) return; const n = [261.6, 329.6, 392, 493.9, 440, 392, 329.6, 293.7, 349.2, 440, 523.3, 493.9, 392, 329.6, 261.6]; n.forEach((f, i) => { tone(f, 1.3, .1, 'triangle', 0, i * .26); if (i % 4 === 0) tone(f / 2, 1.8, .09, 'sine', 0, i * .26); }); };
