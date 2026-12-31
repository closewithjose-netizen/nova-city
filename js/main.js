// Arranque, ciclo principal, posprocesado, minimapa y entrada a VR.
import { THREE, scene, camera, rig, renderer, G, V, load, params, isMobile, clamp, lerp, mat } from './core.js';
import { sky, sun, setupShadow, setHour, env, updateSky, buildInteriorEnv, captureCity } from './sky.js';
import { facadeMats } from './facade.js';
import { buildCity, updateDoors, updateNight, LOT, GY, BLOCKS } from './city.js';
import { buildNature, loadTrees, makeImpostors, updateTrees, updateGrass, TRAIL, LAKE, HOUSES } from './nature.js';
import { P, initInput, initVR, updatePlayer, teleport } from './player.js';
import { S, save, hud, openMenu, toast, done, inXR } from './ui.js';
import { loadAnims, setPlayerAvatar, spawnPeople, updatePeople, spawnAnimals, beasts, updateBots, spawnCars, updateCars, carPush, spawnAir, npcs, cars } from './people.js';
import { buildInteriors, updateInteriors, renderCine } from './interiors.js';
import { buildOutdoor, initHeli, heli, refresh } from './play.js';
import { startAudio, updateAudio } from './audio.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const $ = id => document.getElementById(id); const cv = renderer.domElement; cv.id = 'c'; cv.tabIndex = 0; $('c').replaceWith(cv);
const AV = ['Male_Adult_07', 'Male_Adult_03', 'Male_Adult_12', 'Male_Adult_08', 'Male_Adult_10', 'Female_Adult_01', 'Female_Adult_08', 'Female_Adult_13', 'Female_Adult_17', 'Sports_Female_01']; G.avatars = AV;
const lt = t => { $('lt').textContent = t; return new Promise(r => setTimeout(r, 16)); };
load.cb = f => { $('bari').style.width = Math.round(f * 100) + '%'; };
if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch');

// ---------- posprocesado (solo pantalla) ----------
let comp = null, ao = null, bloom = null, pr = 1;
function initPost() {
  if (G.quality === 'low') return; const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); const rt = new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(sz.x, sz.y, THREE.UnsignedIntType) });
  comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, camera)); ao = new GTAOPass(scene, camera, sz.x, sz.y, { depthTexture: comp.renderTarget2.depthTexture }); ao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false }); ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 }); ao.blendIntensity = .85; comp.addPass(ao);
  bloom = new UnrealBloomPass(new THREE.Vector2(sz.x / 2, sz.y / 2), .22, .5, 1.15); comp.addPass(bloom); comp.addPass(new OutputPass());
}
function resize() { const w = innerWidth, h = innerHeight; if (inXR()) return; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(pr); renderer.setSize(w, h); if (comp) { comp.setPixelRatio(pr); comp.setSize(w, h); ao.setGBuffer(comp.renderTarget2.depthTexture); } }
// ---------- minimapa ----------
const mp = $('map').getContext('2d'); let mT = 0; function drawMap() {
  const s = P.pos, out = Math.abs(s.x) > 110 || Math.abs(s.z) > 134, k = out ? .62 : 1.25; mp.setTransform(1, 0, 0, 1, 0, 0); mp.fillStyle = '#4b5f3c'; mp.fillRect(0, 0, 336, 336); mp.translate(168, 168); mp.rotate(P.yaw); mp.scale(k, k); mp.translate(-s.x, -s.z); mp.fillStyle = '#3f7f94'; mp.beginPath(); mp.arc(LAKE.x, LAKE.z, 92, 0, 7); mp.fill(); mp.fillStyle = '#30363b'; mp.fillRect(-104, -128, 208, 256); mp.fillRect(-300, -41, 200, 8); mp.fillRect(100, 33, 46, 8); mp.fillRect(-4, -172, 8, 344); mp.fillStyle = '#8b8f8d'; for (const [a, b, c, d] of BLOCKS) mp.fillRect(a, c, b - a, d - c); mp.fillStyle = '#6b8a55'; mp.fillRect(-84, -28, 66, 56); mp.strokeStyle = '#c9b48c'; mp.lineWidth = 3; mp.beginPath(); TRAIL.forEach((t, i) => i ? mp.lineTo(...t) : mp.moveTo(...t)); mp.closePath(); mp.stroke();
  for (const q in LOT) { const L = LOT[q], w = L.r % 2 ? L.d : L.w, d = L.r % 2 ? L.w : L.d; mp.fillStyle = q === 'obsidiana' ? '#0c0d0e' : '#e9ebea'; mp.fillRect(L.x - w / 2, L.z - d / 2, w, d); } mp.fillStyle = '#e9ebea'; for (const [x, z] of HOUSES) mp.fillRect(x - 6, z - 5, 12, 10); const dot = (x, z, c, r) => { mp.fillStyle = c; mp.beginPath(); mp.arc(x, z, r / k, 0, 7); mp.fill(); }; for (const c of cars) dot(c.o.x, c.o.z, '#7fd4ff', 2.6); for (const n of npcs) dot(n.p.x, n.p.z, '#ffd27a', 3.4); if (heli.g) dot(heli.g.position.x, heli.g.position.z, '#e8502e', 5);
  mp.setTransform(1, 0, 0, 1, 168, 168); mp.rotate(P.yaw - P.face); mp.fillStyle = '#fff'; mp.beginPath(); mp.moveTo(0, -13); mp.lineTo(9, 10); mp.lineTo(0, 5); mp.lineTo(-9, 10); mp.fill();
}
// ---------- captura de ciudad ----------
const capture = () => { sky.scale.setScalar(1000); captureCity(V(0, 24, 0), t => facadeMats.forEach(m => { m.envMap = t; m.envMapIntensity = 1; m.needsUpdate = true; }), []); }; refresh.city = capture;

async function boot() {
  try {
    resize(); setupShadow(); setHour(+(params.get('h') || 9.2)); buildInteriorEnv();
    await lt('Trazando calles y edificios…'); buildCity(); await lt('Sembrando árboles…'); const jobs = [loadAnims(), loadTrees()]; buildNature(); const homes = buildInteriors(); await Promise.all(jobs); await lt('Encendiendo robots…');
    if (!AV.includes(S.avatar)) S.avatar = AV[0]; await Promise.all([setPlayerAvatar(S.avatar), homes, spawnPeople(), spawnAnimals(), spawnCars(), buildOutdoor()]); spawnAir(); initHeli(G.pad); makeImpostors(); setHour(env.hour); await lt('Últimos detalles…');
    const t0 = performance.now(); while (load.done < load.total && performance.now() - t0 < 25000) await new Promise(r => setTimeout(r, 60));
    initInput(cv); initVR(); hud(); intro(); updateTrees(P.pos, true); updateGrass(P.pos); updateInteriors(P.pos); updateCars(.01); updateSky(P.pos); initPost(); resize(); await lt('Preparando gráficos…'); updateInteriors(null); if (comp) renderer.setRenderTarget(comp.renderTarget2); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); updateInteriors(P.pos); capture(); addEventListener('resize', resize);
    renderer.setAnimationLoop(frame); setTimeout(() => $('load').classList.add('gone'), 400); G.ready = true; setupVR();
  } catch (e) { console.error(e); $('lt').textContent = 'No se pudo abrir la ciudad en este navegador (' + (e.message || e) + '). Prueba con Chrome, Edge o Safari actualizados.'; }
}
function intro() { P.pos.set(-22, GY, 9); P.face = 1.1; P.yaw = -1.25; P.mode = 3; }
let avBusy = false; const pick = async d => { if (avBusy) return; avBusy = true; const i = (AV.indexOf(S.avatar) + d + AV.length) % AV.length; await setPlayerAvatar(AV[i]); $('wn').textContent = i + 1; avBusy = false; }; $('wn').textContent = Math.max(0, AV.indexOf(S.avatar)) + 1; $('wp').onclick = () => pick(-1); $('wx').onclick = () => pick(1);
function begin() { if (G.started) return; G.started = true; document.body.classList.add('play'); $('start').className = 'gone'; startAudio(); teleport(V(-22, GY, 9), -1.35); P.pitch = .06; cv.focus(); setTimeout(() => toast(inXR() ? 'Palanca izquierda: caminar. Gatillo: usar. Botón X: teléfono.' : isMobile ? 'Izquierda para caminar, derecha para mirar.' : 'La torre negra es tuya. Entra y sube a tu penthouse.', 6), 900); }
$('go').onclick = () => { begin(); G.relock?.(); };
$('cred').onclick = () => openMenu({ title: 'Créditos', text: 'Personas y animales: Microsoft Rocketbox (MIT).\nAuto, reloj, sofás y objetos: Khronos glTF Sample Assets (CC-BY 4.0 y CC0): Darmstadt Graphics Group, Wayfair, Eric Chadwick, Microsoft y otros autores.\nÁrboles: ez-tree, Daniel Greenheck (MIT).\nMotor: three.js (MIT). Tipografía: Manrope (OFL).\nCiudad, edificios, interiores y robots: hechos para Nova.' });
async function setupVR() {
  let ok = false; try { ok = !!navigator.xr && await navigator.xr.isSessionSupported('immersive-vr'); } catch { } G.vrok = ok; const framed = window.top !== window.self;
  if (ok) $('govr').hidden = false; else $('vrn').textContent = !framed ? 'Con gafas VR (Quest, Pico, Vision Pro): abre este mismo enlace en el navegador de las gafas y aparecerá el botón Entrar en VR.' : 'Para VR, abre la ciudad en el navegador de tus gafas desde su propio enlace. Dentro de esta ventana el modo VR está bloqueado.';
  $('govr').onclick = async () => { try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'layers'] }); begin(); await renderer.xr.setSession(s); renderer.xr.setFoveation(1); } catch (e) { $('vrn').textContent = 'El navegador no dejó abrir VR: ' + e.message; } };
}
G.onXR = on => { sun.shadow.mapSize.setScalar(on ? 2048 : G.quality === 'high' ? 4096 : 2048); sun.shadow.map?.dispose(); sun.shadow.map = null; if (!on) resize(); };
// ---------- ciclo ----------
const clock = new THREE.Clock(); let acc = 0, fr = 0, slow = 0, hAcc = 0; G.frame = 0;
function frame() {
  const raw = clock.getDelta(), dt = Math.min(raw, .05); G.dt = dt; G.time += dt; G.frame++; G.night = env.night;
  if (G.started) { updatePlayer(dt); carPush(); } else { const a = P.avatar; if (a) { a.obj.position.copy(P.pos); a.obj.rotation.y = -1.9 + Math.sin(G.time * .3) * .1; a.obj.visible = true; a.play('idle'); a.update(dt); } const m = innerWidth < 760; camera.position.set(-25.4, 1.25 + GY, 9.6 + Math.sin(G.time * .12) * .12); camera.lookAt(m ? -18 : -17, m ? 3.3 : 3, m ? 7.6 : 5.4); camera.fov = m ? 78 : 62; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
  for (const f of [...G.updaters]) f(dt); updatePeople(dt); for (const b of beasts) b.update(dt); updateBots(dt); updateCars(dt); updateDoors(P.pos); updateNight(P.pos, dt); updateInteriors(P.pos, dt); updateTrees(P.pos); updateGrass(P.pos); sky.position.set(0, 0, 0); updateSky(P.pos); updateAudio();
  if (G.started) { hAcc += dt; if (hAcc > 45 && !G.busy) { hAcc = 0; setHour(env.hour + .3); } if ((mT += dt) > .1 && !inXR()) { mT = 0; drawMap(); $('clock').textContent = `${Math.floor(env.hour)}:${String(Math.floor(env.hour % 1 * 60)).padStart(2, '0')}  ·  ${G.place || 'Nova'}`; } }
  renderCine(); if (inXR() || !comp) renderer.render(scene, camera); else { comp.readBuffer = comp.renderTarget2; comp.writeBuffer = comp.renderTarget1; ao.enabled = !G.noAO; comp.render(dt); }
  acc += raw; fr++; if (acc > 2 && !inXR() && !params.get('shot')) { const f = fr / acc; acc = fr = 0; if (document.hidden || !G.ready) return; if (f < 34) { if (++slow >= 2) { slow = 0; if (pr > 1) pr = Math.max(1, pr - .25); else if (comp && !G.noAO) G.noAO = true; else if (pr > .65) pr -= .15; else return; resize(); } } else slow = 0; }
}
pr = Math.min(devicePixelRatio || 1, G.quality === 'low' ? 1.25 : 1.75); if (params.get('pr')) pr = +params.get('pr'); window.__G = { frame, go(k, x, y, z, dx, dz, pitch = -.05, mode = 1) { const L = LOT[k], r = L.r, D = (a, b) => r === 0 ? [a, b] : r === 1 ? [b, -a] : r === 2 ? [-a, -b] : [-b, a], [a, b] = D(x, z), [c, d] = D(dx, dz); teleport(V(L.x + a, GY + y + .02, L.z + b), Math.atan2(-c, -d)); P.pitch = pitch; P.mode = mode; }, G, P, S, scene, camera, renderer, teleport, begin, setHour, capture, THREE, V, setPR: v => { pr = v; resize(); }, menu: () => import('./ui.js') };
boot();
