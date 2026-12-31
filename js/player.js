// Jugador: física, cámara en 1ª/3ª persona, teclado, táctil, mando y VR.
import { THREE, scene, camera, rig, renderer, G, V, near, raycast, clamp, lerp, mat, std, mesh, isMobile } from './core.js';
import { ground, LAKE, lakeR } from './nature.js';
import { menu, choose, closeMenu, openMenu, prompt, updateUI, panelRay, inXR, toast, S } from './ui.js';

export const P = { pos: V(-19, .2, 20), vel: V(), yaw: 0, pitch: -.05, face: 0, speed: 0, onGround: true, swim: false, mode: 3, tool: null, frozen: false, avatar: null, seat: null, run: false };
export const swimZones = [];
const key = {}, touch = { mx: 0, my: 0, run: false }; const $ = id => document.getElementById(id); const RAD = .3;
let useReq = false, jumpReq = false; G.toolUse = null; export const input = { fire: false };
export function initInput(dom) {
  addEventListener('keydown', e => { if (e.repeat) return; key[e.code] = 1; if (menu.open) { if (/^Digit[1-9]$/.test(e.code)) choose(+e.code[5] - 1); if (e.code === 'Escape' || e.code === 'KeyQ') { const m = menu.open; closeMenu(); m.onClose?.(); } return; } if (e.code === 'KeyE') useReq = true; if (e.code === 'Space') { jumpReq = true; e.preventDefault(); } if (e.code === 'KeyV') P.mode = P.mode === 3 ? 1 : 3; if (e.code === 'KeyM' || e.code === 'Tab') { e.preventDefault(); G.phone?.(); } if (e.code === 'KeyG') G.toggleGun?.(); });
  addEventListener('keyup', e => key[e.code] = 0); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
  let drag = false; G.relock = () => { if (!isMobile && G.started) dom.requestPointerLock?.()?.catch?.(() => { }); };
  dom.addEventListener('mousedown', e => { if (!G.started || menu.open) return; if (document.pointerLockElement === dom || drag === 'ok') { if (e.button === 0) input.fire = true; } drag = true; G.relock(); });
  addEventListener('mouseup', () => { drag = false; });
  addEventListener('mousemove', e => { if (menu.open || !G.started) return; if (document.pointerLockElement === dom || (drag && e.buttons)) { const s = P.tool ? .0016 : .0023; P.yaw -= clamp(e.movementX, -120, 120) * s; P.pitch = clamp(P.pitch - clamp(e.movementY, -120, 120) * s, -1.35, 1.25); } });
  dom.addEventListener('wheel', e => { P.zoom = clamp((P.zoom || 3.5) + e.deltaY * .003, 1.6, 7); }, { passive: true });
  // táctil
  const st = {}; const stick = $('stick'), nub = $('nub');
  dom.addEventListener('touchstart', e => { for (const t of e.changedTouches) { const L = t.clientX < innerWidth * .42; st[t.identifier] = { L, x: t.clientX, y: t.clientY, lx: t.clientX, ly: t.clientY, t0: performance.now() }; if (L) { stick.style.left = t.clientX - 60 + 'px'; stick.style.top = t.clientY - 60 + 'px'; stick.className = 'on'; } } e.preventDefault(); }, { passive: false });
  dom.addEventListener('touchmove', e => { for (const t of e.changedTouches) { const s = st[t.identifier]; if (!s) continue; if (s.L) { let dx = (t.clientX - s.x) / 50, dy = (t.clientY - s.y) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } touch.mx = dx; touch.my = -dy; touch.run = l > 1.25; nub.style.transform = `translate(${dx * 38}px,${dy * 38}px)`; } else { P.yaw -= (t.clientX - s.lx) * .0052; P.pitch = clamp(P.pitch - (t.clientY - s.ly) * .0045, -1.35, 1.25); s.lx = t.clientX; s.ly = t.clientY; } } e.preventDefault(); }, { passive: false });
  const end = e => { for (const t of e.changedTouches) { const s = st[t.identifier]; if (s?.L) { touch.mx = touch.my = 0; stick.className = ''; nub.style.transform = ''; } delete st[t.identifier]; } }; dom.addEventListener('touchend', end); dom.addEventListener('touchcancel', end);
  $('bact').onclick = () => useReq = true; $('bjump').onclick = () => jumpReq = true; $('bphone').onclick = () => G.phone?.(); $('bfire').onclick = () => input.fire = true; $('bview').onclick = () => P.mode = P.mode === 3 ? 1 : 3;
}
// ---------- VR ----------
const ctr = []; const xr = { turn: 0, prev: {} };
export const aim = { o: V(), d: V(0, 0, -1) };
export function initVR() {
  for (let i = 0; i < 2; i++) {
    const c = renderer.xr.getController(i), g = renderer.xr.getControllerGrip(i); rig.add(c, g); ctr.push(c); const m = new THREE.Group(); const a = mesh(new THREE.CapsuleGeometry(.018, .09, 4, 10), std(0xf2f4f4, .25)); a.rotation.x = 1.1; m.add(a, mesh(new THREE.TorusGeometry(.035, .006, 8, 24), std(0x15181a, .3, .6), 0, .02, -.04)); g.add(m); c.userData.vis = m;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, toneMapped: false })); line.visible = false; c.add(line); c.userData.line = line;
    c.addEventListener('connected', e => { c.userData.h = e.data.handedness; }); c.addEventListener('disconnected', () => c.userData.h = null);
    c.addEventListener('selectstart', () => { if (menu.open) { rayOf(c); panelRay(aim.o, aim.d, true); } else if (P.tool && c.userData.h === 'right') input.fire = true; else useReq = true; }); c.addEventListener('squeezestart', () => { if (!menu.open) useReq = true; });
  }
  renderer.xr.addEventListener('sessionstart', () => { G.vr = true; if (P.avatar) P.avatar.obj.visible = false; rig.rotation.y = P.yaw; camera.position.set(0, 0, 0); G.onXR?.(true); }); renderer.xr.addEventListener('sessionend', () => { G.vr = false; if (P.avatar) P.avatar.obj.visible = true; rig.rotation.set(0, 0, 0); G.onXR?.(false); });
}
export const rightHand = () => ctr.find(c => c.userData.h === 'right') || ctr[0];
function rayOf(c) { c.updateWorldMatrix(true, false); aim.o.setFromMatrixPosition(c.matrixWorld); aim.d.set(0, 0, -1).transformDirection(c.matrixWorld); }
function pollXR() {
  let mx = 0, my = 0; const s = renderer.xr.getSession(); if (!s) return [0, 0];
  for (const src of s.inputSources) { const gp = src.gamepad; if (!gp) continue; const ax = gp.axes.length > 2 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0], gp.axes[1]]; const bt = k => gp.buttons[k]?.pressed, id = src.handedness, pr = xr.prev[id] || (xr.prev[id] = {});
    if (id === 'left') { mx = Math.abs(ax[0]) > .15 ? ax[0] : 0; my = Math.abs(ax[1]) > .15 ? -ax[1] : 0; if (bt(3) && !pr[3]) P.run = !P.run; if (bt(4) && !pr[4]) G.phone?.(); if (bt(5) && !pr[5]) G.phone?.(); }
    else { if (Math.abs(ax[0]) > .7 && !xr.turn) { xr.turn = 1; const a = -Math.sign(ax[0]) * Math.PI / 6, h = V().setFromMatrixPosition(camera.matrixWorld), d = h.clone().sub(rig.position); rig.rotation.y += a; P.yaw += a; d.applyAxisAngle(V(0, 1, 0), a); rig.position.copy(h.sub(d)); } if (Math.abs(ax[0]) < .3) xr.turn = 0; if (bt(4) && !pr[4]) jumpReq = true; if (bt(5) && !pr[5]) G.toggleGun?.(); }
    for (const k of [3, 4, 5]) pr[k] = bt(k); }
  return [mx, my];
}
// ---------- movimiento ----------
function collide(p, ax) { const lo = p.y + .4, hi = p.y + (P.swim ? 1.2 : 1.68); for (const c of near(p.x - RAD, p.z - RAD, p.x + RAD, p.z + RAD)) { if (c.y0 >= hi || c.y1 <= lo || c.x0 >= p.x + RAD || c.x1 <= p.x - RAD || c.z0 >= p.z + RAD || c.z1 <= p.z - RAD) continue; if (ax === 'x') p.x = p.x > (c.x0 + c.x1) / 2 ? c.x1 + RAD : c.x0 - RAD; else p.z = p.z > (c.z0 + c.z1) / 2 ? c.z1 + RAD : c.z0 - RAD; } }
export function floorAt(p) { let g = ground(p.x, p.z); for (const c of near(p.x - .2, p.z - .2, p.x + .2, p.z + .2)) if (c.y1 <= p.y + .42 && c.y1 > g && c.x0 < p.x + .2 && c.x1 > p.x - .2 && c.z0 < p.z + .2 && c.z1 > p.z - .2) g = c.y1; return g; }
export function teleport(p, yaw) { P.pos.copy(p); P.vel.set(0, 0, 0); if (yaw !== undefined) { P.yaw = yaw; P.face = yaw; P.pitch = -.04; if (inXR()) rig.rotation.y = yaw; } camInit = false; G.onMove?.(); }
let camInit = false, camD = 3.4, bob = 0, stepAcc = 0; const cp = V();
export function updatePlayer(dt) {
  if (!G.started) return; const gp = !inXR() && navigator.getGamepads?.()[0]; let mx = 0, my = 0, run = false;
  if (inXR()) { [mx, my] = pollXR(); run = P.run; }
  else { mx = (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0) + touch.mx; my = (key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) + touch.my; run = key.ShiftLeft || key.ShiftRight || touch.run;
    if (gp) { const d = v => Math.abs(v) > .16 ? v : 0; mx += d(gp.axes[0]); my -= d(gp.axes[1]); P.yaw -= d(gp.axes[2] || 0) * dt * 2.6; P.pitch = clamp(P.pitch - d(gp.axes[3] || 0) * dt * 2, -1.35, 1.25); const b = k => gp.buttons[k]?.pressed, pr = P.gp || (P.gp = {}); if (b(2) && !pr[2]) useReq = true; if (b(0) && !pr[0]) menu.open ? choose(0) : jumpReq = true; if (b(7) && !pr[7]) input.fire = true; if (b(3) && !pr[3]) P.mode = P.mode === 3 ? 1 : 3; if (b(9) && !pr[9]) G.phone?.(); run = run || b(6) || b(10); for (const k of [0, 2, 3, 7, 9]) pr[k] = b(k); } }
  if (menu.open || G.busy || P.frozen || P.seat) { mx = my = 0; jumpReq = false; }
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  let hy = P.yaw; if (inXR()) { const d = V(); camera.getWorldDirection(d); hy = Math.atan2(-d.x, -d.z); P.yaw = rig.rotation.y; }
  const p = P.pos; const sp = (P.swim ? 1.7 : run ? 6.2 : 2.1) * Math.min(1, l) * (P.boost || 1); const s = Math.sin(hy), c = Math.cos(hy), vx = (-s * my + c * mx) * (l ? 1 : 0), vz = (-c * my - s * mx) * (l ? 1 : 0), vl = Math.hypot(vx, vz) || 1;
  const k = 1 - Math.exp(-dt * (P.onGround ? 11 : 2.5)); P.vel.x = lerp(P.vel.x, vx / vl * sp, k); P.vel.z = lerp(P.vel.z, vz / vl * sp, k); P.speed = Math.hypot(P.vel.x, P.vel.z);
  if (!P.seat) {
    const n = Math.max(1, Math.ceil(P.speed * dt / .2)); for (let i = 0; i < n; i++) { p.x += P.vel.x * dt / n; collide(p, 'x'); p.z += P.vel.z * dt / n; collide(p, 'z'); }
    const R = Math.hypot(p.x, p.z); if (R > 440) { p.x *= 440 / R; p.z *= 440 / R; if (!P.warn || G.time - P.warn > 8) { P.warn = G.time; toast('Más allá solo hay montañas. Vuelve hacia Nova.'); } }
    const fl = floorAt(p); let wy = null; if (lakeR(p.x, p.z) < 100 && p.y < 2 && fl < LAKE.y) wy = LAKE.y; for (const z of swimZones) if (p.x > z.x0 && p.x < z.x1 && p.z > z.z0 && p.z < z.z1 && p.y > z.y - 2.4 && p.y < z.y + .1) wy = z.y;
    const deep = wy !== null && wy - fl > 1.25; const was = P.swim; P.swim = deep && p.y < wy - 1.05 || (P.swim && deep); if (P.swim && !was) { G.sfx?.('splash'); G.onSwim?.(p); }
    if (P.swim) { P.vel.y = 0; p.y = lerp(p.y, wy - 1.32 + Math.sin(G.time * 1.7) * .03, 1 - Math.exp(-dt * 5)); P.onGround = true; if (jumpReq) { p.y += .9; P.vel.y = 3.5; P.swim = false; } }
    else { if (jumpReq && P.onGround) { P.vel.y = 4.6; P.onGround = false; G.sfx?.('step'); } P.vel.y -= 13 * dt; p.y += P.vel.y * dt; if (p.y <= fl) { p.y = P.vel.y < -1.5 || p.y < fl - .02 ? Math.max(p.y, lerp(p.y, fl, 1 - Math.exp(-dt * 18))) : fl; if (fl - p.y < .03 || P.vel.y < -3) p.y = fl; P.vel.y = 0; P.onGround = true; } else if (p.y - fl < .3 && P.vel.y <= 0 && P.onGround) { p.y = lerp(p.y, fl, 1 - Math.exp(-dt * 16)); P.vel.y = -1; } else P.onGround = p.y - fl < .05; }
    stepAcc += P.speed * dt; S.steps = (S.steps || 0) + P.speed * dt / .75; if (stepAcc > (run ? 1.5 : .78) && P.onGround && P.speed > .5) { stepAcc = 0; G.sfx?.(P.swim ? 'swim' : 'step'); }
  }
  jumpReq = false; if (P.speed > .3 && !P.seat) { const a = Math.atan2(-P.vel.x, -P.vel.z); let d = a - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * (1 - Math.exp(-dt * 10)); }
  // avatar
  const av = P.avatar; if (av) { av.obj.position.copy(p); av.obj.rotation.y = P.face + Math.PI; const m = P.seat ? (P.seat.anim || 'sit') : P.speed > 3.4 ? 'run' : P.speed > .25 ? 'walk' : P.anim || 'idle'; av.play(m, m === 'walk' ? P.speed / 1.45 : m === 'run' ? P.speed / 4.1 : 1); av.obj.visible = !inXR() && (P.mode === 3 && !P.tool || !!P.seat?.show) && !P.hide; av.update(dt); if (P.seat) { av.obj.position.copy(P.seat.p); av.obj.rotation.y = P.seat.yaw; } }
  // cámara
  if (inXR()) { if (P.seat?.cam) rig.position.copy(P.seat.cam).add(V(0, -1.2, 0)); else if (P.seat) rig.position.copy(P.seat.p); else rig.position.set(p.x, p.y, p.z).sub(headOff()); }
  else if (!P.camFree) {
    camera.rotation.order = 'YXZ'; camera.rotation.set(P.pitch, P.yaw, 0); const f = V(0, 0, -1).applyEuler(camera.rotation), r = V(Math.cos(P.yaw), 0, -Math.sin(P.yaw)); bob += P.speed * dt; const eye = P.seat?.cam || V(p.x, p.y + 1.64, p.z);
    if ((P.mode === 1 || P.tool || P.seat?.cam) && !P.seat?.show) { cp.copy(eye); if (!P.seat && !P.swim) cp.y += Math.sin(bob * 4.2) * .018 * Math.min(1, P.speed / 2); camera.position.copy(cp); camInit = false; }
    else { const base = P.seat ? P.seat.p.clone().add(V(0, 1.25, 0)) : V(p.x, p.y + 1.55, p.z); if (!camInit) { cp.copy(base); camInit = true; } cp.x = base.x; cp.z = base.z; cp.y = lerp(cp.y, base.y, 1 - Math.exp(-dt * 14)); const want = P.zoom || 3.5; const o = cp.clone(); const side = .42 * Math.min(1, want / 3); const sd = raycast(o, r, side + .2, big) - .2; o.addScaledVector(r, Math.max(0, Math.min(side, sd))); const b = f.clone().negate(); const D = Math.max(.35, raycast(o, b, want + .25, big) - .25); camD = D < camD ? D : lerp(camD, D, 1 - Math.exp(-dt * 5)); camera.position.copy(o).addScaledVector(b, camD); const gy = ground(camera.position.x, camera.position.z) + .25; if (camera.position.y < gy) camera.position.y = gy; if (av && camD < .75) av.obj.visible = false; }
  }
  const fov = P.scope ? 14 : (P.speed > 5 ? 74 : 68); if (!inXR() && Math.abs(camera.fov - fov) > .05) { camera.fov = lerp(camera.fov, fov, 1 - Math.exp(-dt * 6)); camera.updateProjectionMatrix(); }
  if (inXR()) { const h = rightHand(); for (const q of ctr) { q.userData.line.visible = !!menu.open; q.userData.line.scale.z = 1.4; } rayOf(h); if (menu.open) { const d = panelRay(aim.o, aim.d); h.userData.line.scale.z = d || 1.4; } } else { camera.updateMatrixWorld(); aim.o.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(aim.d); }
  interactStep();
}
const big = c => !c.nocam && (c.y1 - c.y0 > 1.7 || c.x1 - c.x0 > 6 || c.z1 - c.z0 > 6); const _h = V(); const headOff = () => { _h.copy(camera.position).applyAxisAngle(V(0, 1, 0), rig.rotation.y); _h.y = 0; return _h; };
export let focusItem = null;
function interactStep() {
  let best = null, bs = 1e9; if (!menu.open && !G.busy) { if (P.seat) best = P.seat.exit; else { const f = V(); (inXR() ? camera.getWorldDirection(f) : f.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw))); for (const it of G.interact) { const dx = it.p.x - P.pos.x, dy = it.p.y - P.pos.y, dz = it.p.z - P.pos.z; if (Math.abs(dy) > 2.6) continue; const d = Math.hypot(dx, dz); if (d > it.r) continue; if (it.when && !it.when()) continue; const dot = d > .3 ? (dx * f.x + dz * f.z) / d : 1; const s = d - dot * 1.4 - (it.pri || 0); if (dot < -.35 && d > 1) continue; if (s < bs) { bs = s; best = it; } } } }
  focusItem = best; const t = best ? (typeof best.t === 'function' ? best.t() : best.t) : ''; prompt(t); updateUI(t); if (useReq && best) best.fn(best); useReq = false; if (input.fire) { if (P.tool && !menu.open && !G.busy) P.tool.use?.(); input.fire = false; }
}
export const interact = (p, r, t, fn, o = {}) => { const it = { p, r, t, fn, ...o }; G.interact.push(it); return it; };
export function sit(p, yaw, { cam, exitTo, show = true, anim = 'sit', label = 'Levantarte', onExit } = {}) { P.seat = { p, yaw, cam, show: show && !cam, anim, exit: { t: label, fn: () => { P.seat = null; if (exitTo) teleport(exitTo); onExit?.(); } } }; P.vel.set(0, 0, 0); }
