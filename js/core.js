// Núcleo: renderer, texturas, materiales, constructor de geometría y colisiones.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE, mergeGeometries, RoundedBoxGeometry };

export const params = new URLSearchParams(location.search);
export const isMobile = /Android|iPhone|iPad|Mobile|Quest/i.test(navigator.userAgent);
export const G = { // estado global compartido
  time: 0, dt: 0, updaters: [], interact: [], quality: params.get('q') || (isMobile ? 'low' : 'high'),
};
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(68, 1, 0.08, 3200);
export const rig = new THREE.Group(); rig.add(camera); scene.add(rig);

export const renderer = new THREE.WebGLRenderer({ antialias: isMobile || G.quality === 'low', powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFramebufferScaleFactor(1.0);

// ---------- carga con progreso ----------
export const load = { total: 0, done: 0, cb: null };
const tick = () => { load.done++; load.cb && load.cb(load.done / load.total); };
const track = p => { load.total++; return p.finally(tick); };
const texLoader = new THREE.TextureLoader();
const aniso = renderer.capabilities.getMaxAnisotropy();
export function tex(name, srgb, rep = true) {
  const t = texLoader.load('assets/t/' + name, tick, undefined, tick); load.total++;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, aniso); return t;
}
const gltf = new GLTFLoader();
export const glb = path => track(gltf.loadAsync('assets/' + path)).catch(e => { console.warn('no cargó', path, e); return null; });
export const bin = path => track(fetch('assets/' + path).then(r => r.arrayBuffer()));
export const json = path => track(fetch('assets/' + path).then(r => r.json()));

// ---------- utilidades ----------
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const canvasTex = (w, h, draw, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, aniso); return t;
};

// ---------- materiales ----------
// s = metros que cubre una repetición de la textura
const DEF = {
  concrete: { t: 'concrete', s: 5 }, paver: { t: 'paver', s: 2.4 }, stone: { t: 'stone', s: 2.4 },
  marble: { t: 'marble', s: 3, r: 1.0, n: .3 }, marbleb: { t: 'marbleb', s: 3, n: .3 },
  plaster: { t: 'plaster', s: 3, n: .5 }, fabric: { t: 'fabric', s: .5, n: .9 }, tile: { t: 'tile', s: 1.6, n: .5 },
  wood: { t: 'wood', s: 2.4, n: .5 }, grass: { t: 'grass', s: 5 }, dirt: { t: 'dirt', s: 3 }, sand: { t: 'sand', s: 3 }, rock: { t: 'rock', s: 2.5 },
  asphalt: { t: 'asphalt', s: 5, n: .7 }, brick: { t: 'brick', s: 2.4 }, siding: { t: 'siding', s: 2 }, shingle: { t: 'shingle', s: 2.4 },
  metal: { p: { roughness: .32, metalness: .95 } }, matte: { p: { roughness: .55 } }, gloss: { p: { roughness: .12 } }, rubber: { p: { roughness: .85 } },
  chrome: { p: { roughness: .06, metalness: 1 } }, satin: { p: { roughness: .38, metalness: .25 } },
};
const mats = {};
export const interiorEnv = { value: null };
const intMats = [];
export function mat(name) {
  if (mats[name]) return mats[name];
  const [base, isInt] = name.split('#'); let m;
  if (base === 'glow') { m = new THREE.MeshBasicMaterial({ vertexColors: true }); }
  else if (base === 'glass') {
    m = new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: .04, metalness: .1, transparent: true, opacity: .16, envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide });
  } else if (base === 'glassd') {
    m = new THREE.MeshStandardMaterial({ color: 0x0c1114, roughness: .04, metalness: .3, transparent: true, opacity: .5, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide });
  } else {
    const d = DEF[base]; if (!d) throw Error('material ' + name);
    if (d.t) {
      const c = mats['_' + d.t] || (mats['_' + d.t] = [tex(d.t + '_c.jpg', true), tex(d.t + '_n.jpg'), tex(d.t + '_r.jpg')]);
      m = new THREE.MeshStandardMaterial({ map: c[0], normalMap: c[1], roughnessMap: c[2], vertexColors: true, roughness: 1, metalness: 0 });
      m.normalScale.setScalar(d.n ?? 1);
    } else m = new THREE.MeshStandardMaterial({ vertexColors: true, ...d.p });
    m.userData.s = d.s || 1;
  }
  m.userData.name = name;
  if (isInt !== undefined) { m.userData.int = true; intMats.push(m); m.envMap = interiorEnv.value; m.envMapIntensity = .8; }
  return mats[name] = m;
}
export function setInteriorEnv(t) { interiorEnv.value = t; for (const m of intMats) { m.envMap = t; m.needsUpdate = true; } }
export const asInterior = m => { m.userData.int = true; m.envMapIntensity = .8; m.envMap = interiorEnv.value; intMats.push(m); return m; };

// ---------- colisiones: cajas AABB en rejilla ----------
const CELL = 8, grid = new Map();
export const colliders = [];
const key = (i, j) => i * 4096 + j;
export function addCol(x0, y0, z0, x1, y1, z1, extra) {
  const c = { x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1), on: true, q: 0, ...extra };
  colliders.push(c);
  for (let i = Math.floor(c.x0 / CELL); i <= Math.floor(c.x1 / CELL); i++) for (let j = Math.floor(c.z0 / CELL); j <= Math.floor(c.z1 / CELL); j++) {
    const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(c);
  }
  return c;
}
let stamp = 0; const out = [];
export function near(x0, z0, x1, z1) {
  out.length = 0; stamp++;
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
    const a = grid.get(key(i, j)); if (a) for (const c of a) if (c.q !== stamp && c.on) { c.q = stamp; out.push(c); }
  }
  return out;
}
// rayo contra cajas; devuelve distancia o max
export function raycast(o, d, max, filter) {
  const ex = o.x + d.x * max, ez = o.z + d.z * max; let best = max;
  for (const c of near(Math.min(o.x, ex), Math.min(o.z, ez), Math.max(o.x, ex), Math.max(o.z, ez))) {
    if (filter && !filter(c)) continue;
    let t0 = 0, t1 = best, hit = true;
    for (const [p, v, a, b] of [[o.x, d.x, c.x0, c.x1], [o.y, d.y, c.y0, c.y1], [o.z, d.z, c.z0, c.z1]]) {
      if (Math.abs(v) < 1e-7) { if (p < a || p > b) { hit = false; break; } continue; }
      let u = (a - p) / v, w = (b - p) / v; if (u > w) [u, w] = [w, u];
      if (u > t0) t0 = u; if (w < t1) t1 = w; if (t0 > t1) { hit = false; break; }
    }
    if (hit && t0 > 0 && t0 < best) best = t0;
  }
  return best;
}

// ---------- constructor ----------
const rb = {}; const tmpM = new THREE.Matrix4(), tmpE = new THREE.Euler(), tmpQ = new THREE.Quaternion(), tmpC = new THREE.Color();
const white = [1, 1, 1];
export const col = (hex, k = 1) => { tmpC.set(hex); return [tmpC.r * k, tmpC.g * k, tmpC.b * k]; };
export class Builder {
  // marco local: +z es el frente; r = cuartos de vuelta alrededor de y
  constructor({ x = 0, y = 0, z = 0, r = 0, int = false, parent = scene, shadow = true } = {}) {
    Object.assign(this, { x, y, z, r: r & 3, int, shadow }); this.b = new Map(); this.group = new THREE.Group(); parent.add(this.group);
  }
  P(x, y, z) { const r = this.r; const [a, b] = r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x]; return V(a + this.x, y + this.y, b + this.z); }
  D(x, z) { const r = this.r; return r === 0 ? [x, z] : r === 1 ? [z, -x] : r === 2 ? [-x, -z] : [-z, x]; }
  get rotY() { return this.r * Math.PI / 2; }
  buf(m) {
    if (this.int && typeof m === 'string' && !m.includes('#') && m !== 'glow' && m !== 'glass' && m !== 'glassd') m += '#i';
    let b = this.b.get(m); if (!b) this.b.set(m, b = { p: [], n: [], u: [], c: [], i: [], m: typeof m === 'string' ? mat(m) : m }); return b;
  }
  quad(m, a, u, v, { c = white, uv, cs } = {}) { // a: esquina, u,v: aristas; normal = u × v
    const b = this.buf(m), s = b.m.userData.s || 1, base = b.p.length / 3;
    const n = V().crossVectors(u, v).normalize(), lu = u.length(), lv = v.length(); const [nx, nz] = this.D(n.x, n.z);
    const pts = [a, a.clone().add(u), a.clone().add(u).add(v), a.clone().add(v)];
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    pts.forEach((p, i) => {
      const w = this.P(p.x, p.y, p.z); b.p.push(w.x, w.y, w.z); b.n.push(nx, n.y, nz);
      if (uv) b.u.push(i === 1 || i === 2 ? uv[0] : 0, i > 1 ? uv[1] : 0);
      else if (ay > ax && ay > az) b.u.push(p.x / s, -p.z / s); else if (ax > az) b.u.push(p.z / s, p.y / s); else b.u.push(p.x / s, p.y / s);
      const k = cs ? cs[i] : 1; b.c.push(c[0] * k, c[1] * k, c[2] * k);
    });
    b.i.push(base, base + 1, base + 2, base, base + 2, base + 3); return this;
  }
  // caja con base en y
  box(m, x, y, z, w, h, d, { c = white, col = false, skip = '', bay } = {}) {
    const X = x - w / 2, Z = z - d / 2, k = { c };
    const uv = (l, H) => bay ? { c, uv: [Math.max(1, Math.round(l / bay[0])), Math.max(1, Math.round(H / bay[1]))] } : k;
    if (!skip.includes('f')) this.quad(m, V(X, y, Z + d), V(w, 0, 0), V(0, h, 0), uv(w, h));
    if (!skip.includes('k')) this.quad(m, V(X + w, y, Z), V(-w, 0, 0), V(0, h, 0), uv(w, h));
    if (!skip.includes('r')) this.quad(m, V(X + w, y, Z + d), V(0, 0, -d), V(0, h, 0), uv(d, h));
    if (!skip.includes('l')) this.quad(m, V(X, y, Z), V(0, 0, d), V(0, h, 0), uv(d, h));
    if (!skip.includes('t')) this.quad(m, V(X, y + h, Z + d), V(w, 0, 0), V(0, 0, -d), k);
    if (!skip.includes('b')) this.quad(m, V(X, y, Z), V(w, 0, 0), V(0, 0, d), k);
    if (col) this.col(x, y, z, w, h, d); return this;
  }
  col(x, y, z, w, h, d, extra) { const a = this.P(x - w / 2, y, z - d / 2), b = this.P(x + w / 2, y + h, z + d / 2); return addCol(a.x, a.y, a.z, b.x, b.y, b.z, extra); }
  geo(m, g, x, y, z, { c = white, rx = 0, ry = 0, rz = 0, s = 1, sx, sy, sz, uvs = 1 } = {}) {
    const b = this.buf(m), base = b.p.length / 3; g = g.index ? g : g;
    tmpM.compose(V(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), V(sx ?? s, sy ?? s, sz ?? s)); const nm = new THREE.Matrix3().getNormalMatrix(tmpM);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, v = V();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(tmpM); const w = this.P(v.x, v.y, v.z); b.p.push(w.x, w.y, w.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); const [nx, nz] = this.D(v.x, v.z); b.n.push(nx, v.y, nz);
      U ? b.u.push(U.getX(i) * uvs, U.getY(i) * uvs) : b.u.push(0, 0); b.c.push(c[0], c[1], c[2]);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) b.i.push(base + g.index.array[i]); else for (let i = 0; i < P.count; i++) b.i.push(base + i);
    return this;
  }
  rbox(m, x, y, z, w, h, d, { r = .03, c = white, col = false, ry = 0, rx = 0, rz = 0, uvs } = {}) { // caja redondeada, base en y
    r = Math.min(r, w / 2.01, h / 2.01, d / 2.01); const k = [w, h, d, r].map(v => v.toFixed(3)).join();
    const g = rb[k] || (rb[k] = new RoundedBoxGeometry(w, h, d, 2, r));
    this.geo(m, g, x, y + h / 2, z, { c, ry, rx, rz, uvs: uvs ?? Math.max(w, d) / (mat(m + (m.includes('#') ? '' : '')).userData.s || 1) }); if (col) this.col(x, y, z, w, h, d); return this;
  }
  cyl(m, x, y, z, r, h, { r2 = r, n = 20, c = white, col = false, rx = 0, rz = 0, ry = 0, open = false } = {}) { // base en y
    const k = 'c' + [r2, r, h, n, open].join(); const g = rb[k] || (rb[k] = new THREE.CylinderGeometry(r2, r, h, n, 1, open));
    this.geo(m, g, x, y + h / 2, z, { c, rx, rz, ry }); if (col) this.col(x, y, z, r * 1.8, h, r * 1.8); return this;
  }
  sph(m, x, y, z, r, { c = white, sx = 1, sy = 1, sz = 1, n = 20 } = {}) {
    const g = rb['s' + n] || (rb['s' + n] = new THREE.SphereGeometry(1, n, Math.ceil(n * .6))); return this.geo(m, g, x, y, z, { c, sx: r * sx, sy: r * sy, sz: r * sz });
  }
  torus(m, x, y, z, R, r, o = {}) { const k = 't' + [R, r].join(); const g = rb[k] || (rb[k] = new THREE.TorusGeometry(R, r, 10, 40)); return this.geo(m, g, x, y, z, o); }
  // superficie con oclusión horneada en los bordes
  ao(m, a, u, v, { c = white, e = .7, k = .62 } = {}) {
    const lu = u.length(), lv = v.length(), us = [0, Math.min(e, lu / 2) / lu, 1 - Math.min(e, lu / 2) / lu, 1], vs = [0, Math.min(e, lv / 2) / lv, 1 - Math.min(e, lv / 2) / lv, 1];
    const f = (i, j) => (i === 0 || i === 3 ? k : 1) * (j === 0 || j === 3 ? k : 1);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const p = a.clone().addScaledVector(u, us[i]).addScaledVector(v, vs[j]);
      if (us[i + 1] - us[i] < 1e-4 || vs[j + 1] - vs[j] < 1e-4) continue;
      this.quad(m, p, u.clone().multiplyScalar(us[i + 1] - us[i]), v.clone().multiplyScalar(vs[j + 1] - vs[j]), { c, cs: [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)] });
    }
    return this;
  }
  // habitación vista desde adentro: caras con AO. faces: f k l r t b
  room(x, y, z, w, h, d, { wall = 'plaster', floor = 'wood', ceil = 'plaster', cw = white, cf = white, cc = white, skip = '' } = {}) {
    const X = x - w / 2, Z = z - d / 2;
    if (!skip.includes('b')) this.ao(floor, V(X, y, Z + d), V(w, 0, 0), V(0, 0, -d), { c: cf });
    if (!skip.includes('t')) this.ao(ceil, V(X, y + h, Z), V(w, 0, 0), V(0, 0, d), { c: cc });
    if (!skip.includes('k')) this.ao(wall, V(X, y, Z), V(w, 0, 0), V(0, h, 0), { c: cw });
    if (!skip.includes('f')) this.ao(wall, V(X + w, y, Z + d), V(-w, 0, 0), V(0, h, 0), { c: cw });
    if (!skip.includes('l')) this.ao(wall, V(X, y, Z + d), V(0, 0, -d), V(0, h, 0), { c: cw });
    if (!skip.includes('r')) this.ao(wall, V(X + w, y, Z), V(0, 0, d), V(0, h, 0), { c: cw });
    return this;
  }
  blob(x, y, z, w, d, k = .5) { // sombra de contacto suave
    this._bl = this._bl || blobMat(); const b = this.buf(this._bl), base = b.p.length / 3;
    [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([i, j]) => { const p = this.P(x + i * w / 2, y + .012, z + j * d / 2); b.p.push(p.x, p.y, p.z); b.n.push(0, 1, 0); b.u.push((i + 1) / 2, (j + 1) / 2); b.c.push(k, k, k); });
    b.i.push(base, base + 1, base + 2, base, base + 2, base + 3); return this;
  }
  add(o, x, y, z, ry = 0) { const p = this.P(x, y, z); o.position.copy(p); o.rotation.y = ry + this.rotY; this.group.add(o); return o; }
  done() {
    for (const [k, b] of this.b) {
      if (!b.p.length) continue; const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i);
      const m = new THREE.Mesh(g, b.m), tr = b.m.transparent || b.m.isMeshBasicMaterial;
      m.castShadow = this.shadow && !tr; m.receiveShadow = !tr; m.renderOrder = b.m.transparent ? 2 : 0; m.matrixAutoUpdate = false; this.group.add(m);
    }
    this.b.clear(); return this.group;
  }
}
let _blob;
function blobMat() {
  if (_blob) return _blob;
  const t = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.9)'); r.addColorStop(.6, 'rgba(0,0,0,.45)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  return _blob = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .55, polygonOffset: true, polygonOffsetFactor: -2 });
}
// letrero luminoso
export function sign(text, { w = 4, h = 1, color = '#fff', bg = null, font = '600 110px Manrope, Arial', glow = 1.6, sub } = {}) {
  const W = 1024, H = Math.max(64, Math.round(1024 * h / w));
  const t = canvasTex(W, H, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
    let fs = Math.min(H * (sub ? .5 : .74), 300); const f = font.replace(/\d+px/, '##'); g.font = f.replace('##', fs + 'px'); const mw = g.measureText(text).width; if (mw > W * .94) { fs *= W * .94 / mw; g.font = f.replace('##', fs + 'px'); }
    g.fillText(text, W / 2, sub ? H * .38 : H * .53); if (sub) { g.font = `500 ${H * .2}px Manrope, Arial`; g.globalAlpha = .8; g.fillText(sub, W / 2, H * .78); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: !bg, color: new THREE.Color(glow, glow, glow), depthWrite: !!bg }));
  return m;
}
export const every = f => { G.updaters.push(f); return f; };
export const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
export const std = (c, r = .5, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
