// Interfaz: HUD en HTML y panel flotante equivalente para VR.
import { THREE, scene, camera, renderer, G, V, canvasTex, clamp } from './core.js';
const $ = id => document.getElementById(id);
const SK = 'nova-city-v1';
export const S = Object.assign({ money: 2500, inv: {}, done: {}, best: null, avatar: 'Male_Adult_07', gun: null, guns: [], day: 1, bonus: 0 }, (() => { try { return JSON.parse(localStorage.getItem(SK)) || {}; } catch { return {}; } })());
export const save = () => { try { localStorage.setItem(SK, JSON.stringify(S)); } catch { } };
export const GOALS = [['pizza', 'Haz una pizza con el robot de Forno 01'], ['casa', 'Sube a tu penthouse en la Torre Obsidiana'], ['piscina', 'Nada en tu piscina a 156 metros'], ['heli', 'Llama al helicóptero y sobrevuela la ciudad'], ['banco', 'Cobra tu bono en el Banco Cascada'], ['joya', 'Compra una pieza en Aurum'], ['tiro', 'Acierta 8 blancos en el Arsenal Futuro'], ['medico', 'Hazte un escáner en Vita'], ['pesca', 'Pesca en el Lago Espejo'], ['carrera', 'Completa la carrera del lago'], ['caza', 'Caza un venado en el bosque'], ['vecinos', 'Saluda a 5 vecinos de las afueras'], ['dormir', 'Duerme en la ciudad']];
export const inXR = () => renderer.xr.isPresenting;
export function hud() {
  $('money').textContent = S.money.toLocaleString('es') + ' cr'; const n = GOALS.filter(g => S.done[g[0]]).length; $('gcount').textContent = `${n} de ${GOALS.length}`; const next = GOALS.filter(g => !S.done[g[0]]).slice(0, 3);
  $('goals').replaceChildren(...next.map(g => { const li = document.createElement('li'); li.textContent = g[1]; return li; })); if (!next.length) { const li = document.createElement('li'); li.textContent = 'Lo hiciste todo. La ciudad es tuya.'; $('goals').append(li); }
}
export function done(k) { if (S.done[k]) return; S.done[k] = 1; const g = GOALS.find(q => q[0] === k); S.money += 250; toast('Meta cumplida: ' + g[1] + ' (+250 cr)', 5); hud(); save(); G.sfx?.('goal'); }
export function pay(n) { if (S.money < n) { toast('No te alcanza. En el Banco Cascada puedes cobrar tu bono.'); G.sfx?.('no'); return false; } S.money -= n; hud(); save(); G.sfx?.('buy'); return true; }
export function give(item, n = 1) { S.inv[item] = (S.inv[item] || 0) + n; save(); }
export const earn = n => { S.money += n; hud(); save(); G.sfx?.('buy'); };
let tt; export function toast(t, s = 3.4) { $('toast').textContent = t; $('toast').className = 'on'; clearTimeout(tt); tt = setTimeout(() => $('toast').className = '', s * 1000); if (inXR()) xrNote(t, s); }

// ---------- menús ----------
export const menu = { open: null };
export function openMenu(m) { // {title, text, opts:[{t, sub, fn, stay}]}
  menu.open = m; m.opts = m.opts || []; if (!m.opts.some(o => o.close)) m.opts.push({ t: m.closeText || 'Cerrar', close: true, fn: m.onClose });
  if (inXR()) { drawPanel(true); return; }
  $('mt').textContent = m.title; $('mx').textContent = m.text || ''; $('mo').replaceChildren(...m.opts.map((o, i) => { const b = document.createElement('button'); if (o.close) b.className = 'close'; const a = document.createElement('span'); a.textContent = o.t; b.append(a); if (o.sub) { const s = document.createElement('small'); s.textContent = o.sub; b.append(s); } b.onclick = () => choose(i); return b; }));
  $('menu').className = 'on'; document.exitPointerLock?.(); $('prompt').className = '';
}
export function choose(i) { const m = menu.open; if (!m) return; const o = m.opts[i]; if (!o) return; G.sfx?.('tap'); if (!o.stay) closeMenu(); o.fn && o.fn(); if (o.stay && menu.open === m) openMenu(m); }
export function closeMenu() { menu.open = null; $('menu').className = ''; panel.visible = false; if (!inXR()) G.relock?.(); }
// ---------- aviso de interacción ----------
let cur = ''; export function prompt(t) { if (t === cur) return; cur = t; $('ptxt').textContent = t; $('prompt').className = t && !inXR() ? 'on' : ''; $('bact').className = t ? 'on' : ''; }
export function center(t) { $('center').textContent = t || ''; if (inXR() && t !== center.l) { xrNote(t, 2); } center.l = t; }
// ---------- transición ----------
const fadeM = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 8), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, fog: false })); fadeM.renderOrder = 999; fadeM.visible = false; camera.add(fadeM);
export const fade = (txt, mid, hold = .5) => new Promise(res => { G.busy = true; $('fade').className = 'on'; $('fadet').textContent = txt || ''; fadeM.visible = inXR(); let t = 0, did = false; const f = () => { t += G.dt; const a = t < .35 ? t / .35 : t < .35 + hold ? 1 : 1 - (t - .35 - hold) / .45; fadeM.material.opacity = clamp(a, 0, 1); if (t > .35 && !did) { did = true; mid && mid(); if (inXR() && txt) xrNote(txt, 1.5); } if (t > .35 + hold && did) $('fade').className = ''; if (t > .8 + hold) { G.updaters.splice(G.updaters.indexOf(f), 1); fadeM.visible = false; G.busy = false; res(); } }; G.updaters.push(f); });

// ---------- panel VR ----------
const PC = document.createElement('canvas'); PC.width = 1024; PC.height = 1024; const pg = PC.getContext('2d'), pt = new THREE.CanvasTexture(PC); pt.colorSpace = THREE.SRGBColorSpace;
export const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: pt, transparent: true, toneMapped: false, fog: false, depthTest: false })); panel.renderOrder = 900; panel.visible = false; scene.add(panel); let hover = -1, rows = [];
const wrap = (g, t, x, y, w, lh) => { for (const par of t.split('\n')) { let l = ''; for (const k of par.split(' ')) { if (g.measureText(l + k).width > w) { g.fillText(l, x, y); y += lh; l = ''; } l += k + ' '; } g.fillText(l, x, y); y += lh; } return y; };
function drawPanel(place) {
  const m = menu.open, g = pg; g.clearRect(0, 0, 1024, 1024); g.fillStyle = 'rgba(12,17,21,.94)'; g.beginPath(); g.roundRect(0, 0, 1024, 1024, 36); g.fill(); g.fillStyle = '#fff'; g.font = '700 58px Manrope, Arial'; g.fillText(m.title, 56, 100); g.font = '400 34px Manrope, Arial'; g.fillStyle = '#c5ced4'; let y = m.text ? wrap(g, m.text, 56, 160, 910, 46) + 6 : 140; rows = []; const h = Math.min(92, (1000 - y) / m.opts.length - 10);
  m.opts.forEach((o, i) => { g.fillStyle = i === hover ? '#e8502e' : o.close ? '#1c252b' : '#26323a'; g.beginPath(); g.roundRect(48, y, 928, h, 18); g.fill(); g.fillStyle = '#fff'; g.font = `600 ${Math.min(38, h * .46)}px Manrope, Arial`; g.fillText(o.t, 76, y + h * .62); if (o.sub) { g.font = `400 ${Math.min(30, h * .38)}px Manrope, Arial`; g.textAlign = 'right'; g.fillText(o.sub, 948, y + h * .62); g.textAlign = 'left'; } rows.push([y, y + h]); y += h + 10; }); pt.needsUpdate = true;
  if (place) { const p = V(), d = V(); camera.getWorldPosition(p); camera.getWorldDirection(d); d.y = 0; d.normalize(); panel.position.copy(p).addScaledVector(d, 1.35).add(V(0, -.08, 0)); panel.lookAt(p); panel.visible = true; }
}
const rc = new THREE.Raycaster(); export function panelRay(o, d, click) { if (!panel.visible || !menu.open) return null; rc.set(o, d); const h = rc.intersectObject(panel)[0]; let k = -1; if (h) { const y = (1 - h.uv.y) * 1024; k = rows.findIndex(r => y >= r[0] && y <= r[1]); } if (k !== hover) { hover = k; drawPanel(); } if (click && k >= 0) choose(k); return h ? h.distance : null; }
// nota flotante en VR
const NC = document.createElement('canvas'); NC.width = 1024; NC.height = 160; const ng = NC.getContext('2d'), nt = new THREE.CanvasTexture(NC); nt.colorSpace = THREE.SRGBColorSpace; const mkNote = () => new THREE.Mesh(new THREE.PlaneGeometry(.8, .125), new THREE.MeshBasicMaterial({ map: nt, transparent: true, depthTest: false, toneMapped: false, fog: false }));
const note = mkNote(); note.position.set(0, -.28, -1.1); note.renderOrder = 901; note.visible = false; camera.add(note); let nT = 0; const text2 = t => { ng.clearRect(0, 0, 1024, 160); ng.fillStyle = 'rgba(12,17,21,.88)'; ng.beginPath(); ng.roundRect(0, 20, 1024, 120, 40); ng.fill(); ng.fillStyle = '#fff'; ng.textAlign = 'center'; let s = 44; ng.font = `600 ${s}px Manrope, Arial`; const w = ng.measureText(t).width; if (w > 960) ng.font = `600 ${s * 960 / w}px Manrope, Arial`; ng.fillText(t, 512, 95); nt.needsUpdate = true; };
function xrNote(t, s) { if (!t) return; text2(t); note.visible = true; nT = G.time + s; }
export function updateUI(t) { if (inXR()) { if (menu.open) note.visible = false; if (nT < G.time) { if (t && !menu.open) { if (note.userData.t !== t) { text2(t + '  ·  gatillo'); note.userData.t = t; } note.visible = true; } else { note.visible = false; note.userData.t = null; } } else note.userData.t = null; } else note.visible = false; }
