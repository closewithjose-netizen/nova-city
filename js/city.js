// Trazado urbano y exteriores de los 10 edificios.
import { THREE, scene, Builder, mat, col, V, G, addCol, sign, every, rng, canvasTex, mesh, std, tex, lerp, clamp } from './core.js';
import { facade, facadeUniforms } from './facade.js';
import { env } from './sky.js';

export const BLD = {}; export const doors = []; export const lampGlow = []; export const cityTrees = []; export const nightLights = [];
const W = col(0xffffff);
// ---------- edificios: centro, tamaño, giro ----------
export const LOT = {
  obsidiana: { n: 'Torre Obsidiana', x: 37, z: 0, w: 34, d: 34, r: 3, h: 9, H: 168, d1: 'Lobby, penthouse, piscina y helipuerto' },
  banco: { n: 'Banco Cascada', x: -34, z: -77, w: 38, d: 34, r: 1, h: 8, H: 54, d1: 'Bóveda, cajeros y bono de residente' },
  vita: { n: 'Centro Médico Vita', x: -68, z: -58, w: 30, d: 24, r: 0, h: 5, H: 33, d1: 'Escáner, farmacia y terapia de luz' },
  hotel: { n: 'Hotel Nube', x: 33, z: -77, w: 32, d: 28, r: 3, h: 6.4, H: 100, d1: 'Bar, suites con vista' },
  arsenal: { n: 'Arsenal Futuro', x: 68, z: -60, w: 28, d: 28, r: 0, h: 5.4, H: 19, d1: 'Armas de energía y campo de tiro' },
  prisma: { n: 'Galería Prisma', x: -33, z: 77, w: 50, d: 32, r: 1, h: 6.4, H: 25, d1: 'Moda, tecnología y cine' },
  mercado: { n: 'Mercado Auto', x: -69, z: 60, w: 30, d: 28, r: 2, h: 5.6, H: 9.5, d1: 'Supermercado sin cajas' },
  lumen: { n: 'Residencias Lumen', x: 31, z: 77, w: 30, d: 26, r: 3, h: 5.6, H: 66, d1: 'Gimnasio y apartamentos' },
  aurum: { n: 'Aurum Joyería', x: 72, z: 14, w: 20, d: 26, r: 0, h: 5.2, H: 16, d1: 'Relojes, oro y diamantes' },
  forno: { n: 'Forno 01 Pizzería', x: 68, z: 59, w: 24, d: 22, r: 2, h: 5, H: 8.8, d1: 'Haz tu pizza con el robot' },
};
export const GY = .15; // altura de acera

export function autoDoor(B, x, z, w, h) { // hojas corredizas
  const g = new THREE.Group(), fm = std(0x1b1d1f, .3, .9), gm = mat('glass'); const leaves = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Group(), hw = w / 2; const p = mesh(new THREE.BoxGeometry(hw - .06, h - .08, .02), gm); p.castShadow = p.receiveShadow = false; l.add(p);
    l.add(mesh(new THREE.BoxGeometry(.05, h, .06), fm, hw / 2 - .03), mesh(new THREE.BoxGeometry(.05, h, .06), fm, -hw / 2 + .03), mesh(new THREE.BoxGeometry(hw, .08, .06), fm, 0, h / 2 - .04), mesh(new THREE.BoxGeometry(hw, .1, .06), fm, 0, -h / 2 + .05));
    l.position.set(s * hw / 2, h / 2, 0); l.userData.s = s; g.add(l); leaves.push(l);
  }
  B.add(g, x, 0, z); const wp = B.P(x, 0, z); doors.push({ p: wp, leaves, w, o: 0 });
}
export function updateDoors(p) { for (const d of doors) { const t = (Math.abs(p.y - d.p.y) < 3 && Math.hypot(p.x - d.p.x, p.z - d.p.z) < 5.2) ? 1 : 0; if (d.o === t) continue; d.o = Math.abs(d.o - t) < .01 ? t : d.o + (t - d.o) * Math.min(1, G.dt * 7); for (const l of d.leaves) l.position.x = l.userData.s * (d.w / 4 + d.o * d.w * .47); } }

function shell(B, L, o = {}) {
  const { w, d, h } = L, dw = o.door || 3.6, dh = 3, out = o.out || 'concrete', oc = o.oc || W, t = .35, fz = d / 2;
  const mc = o.mull || col(0x17191b);
  // piso, techo e interiores
  B.room(0, .012, 0, w - .7, h - .1, d - .5, { wall: (o.wall || 'plaster') + '#i', floor: (o.floor || 'marble') + '#i', ceil: 'plaster#i', cw: o.cw || W, cf: o.cf || W, cc: o.cc || col(0xf2efe9), skip: 'f' });
  B.box(out, -w / 2 + t / 2, 0, 0, t, h, d, { c: oc, col: true, skip: 'b' }); B.box(out, w / 2 - t / 2, 0, 0, t, h, d, { c: oc, col: true, skip: 'b' });
  B.box(out, 0, 0, -d / 2 + .125, w - t * 2, h, .25, { c: oc, col: true, skip: 'btlrf' });
  B.box(out, 0, h - .1, 0, w, .5, d, { c: oc, skip: 't' }); B.col(0, h - .1, 0, w, .5, d);
  // vitrina frontal
  const side = (w - t * 2 - dw) / 2, nP = Math.max(2, Math.round(side / 2.4));
  for (const s of [-1, 1]) {
    const cx = s * (dw / 2 + side / 2); B.box('glass', cx, 0, fz - .1, side, h - .1, .02, { skip: 'tblrk' }); B.col(cx, 0, fz - .1, side, h, .2);
    for (let i = 0; i <= nP; i++) B.box('metal', cx - side / 2 + side * i / nP, 0, fz - .1, .07, h - .1, .14, { c: mc, skip: 'tb' });
    B.box('metal', cx, 0, fz - .1, side, .12, .16, { c: mc }); if (h > 4.6) B.box('metal', cx, 3.02, fz - .1, side, .07, .12, { c: mc });
  }
  B.box('glass', 0, dh, fz - .1, dw, h - dh - .1, .02, { skip: 'tblrk' }); B.box('metal', 0, dh, fz - .1, dw, .14, .24, { c: mc });
  autoDoor(B, 0, fz - .1, dw, dh);
  // luces empotradas del techo
  if (!o.noLights) { const nx = Math.round(w / 5), nz = Math.round(d / 5); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const lx = -w / 2 + w * (i + .5) / nx, lz = -d / 2 + d * (j + .5) / nz; B.box('glow', lx, h - .12, lz, 1.5, .02, .16, { c: col(o.lc || 0xfff0dc, 3.2), skip: 't' }); } }
  // tapete de entrada
  B.box('fabric', 0, 0, fz + .9, dw, .02, 1.5, { c: col(0x26282a) });
}
const upper = (B, m, x, y, z, w, h, d, bay, floor, o = {}) => { B.box(m, x, y, z, w, h, d, { bay: [bay, floor], skip: 'b', ...o }); if (o.col !== false) B.col(x, y, z, w, h, d); };
function roofStuff(B, y, w, d, seed) {
  const r = rng(seed); B.box('concrete', 0, y, d / 2 - .15, w, 1, .3, { c: col(0xc8c8c4) }).box('concrete', 0, y, -d / 2 + .15, w, 1, .3, { c: col(0xc8c8c4) }).box('concrete', w / 2 - .15, y, 0, .3, 1, d - .6, { c: col(0xc8c8c4) }).box('concrete', -w / 2 + .15, y, 0, .3, 1, d - .6, { c: col(0xc8c8c4) });
  for (let i = 0; i < 4; i++) { const x = (r() - .5) * w * .6, z = -d * .1 - r() * d * .25; B.box('satin', x, y, z, 2 + r() * 1.5, 1.4 + r(), 1.6, { c: col(0xb4b8ba) }); B.cyl('metal', x, y + 2, z, .5, .5, { c: col(0x6d7173), n: 14 }); }
  const n = Math.floor(w / 2.4) - 2; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) B.geo('gloss', PANEL, -w / 2 + 3 + i * 2.4, y + .55, d * .12 + j * 2.6, { c: col(0x0b1a33), rx: .42 });
}
const PANEL = new THREE.BoxGeometry(2, .05, 1.8);

// agua que cae: textura desplazándose
export const waterU = { t: { value: 0 } };
export const fallMat = (() => {
  const m = new THREE.MeshStandardMaterial({ color: 0xdbe9ee, roughness: .12, metalness: 0, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false });
  m.onBeforeCompile = s => {
    s.uniforms.t = waterU.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 wp; uniform float t; float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);} float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `float a=wp.x+wp.z; float n=nn(vec2(a*9.,wp.y*.9+t*4.5))*.6+nn(vec2(a*23.,wp.y*2.2+t*7.))*.4; diffuseColor.rgb=mix(vec3(.45,.6,.66),vec3(1.),smoothstep(.35,.8,n)); diffuseColor.a=.28+.6*smoothstep(.3,.85,n);`);
  }; m.userData.s = 1; return m;
})();
export const poolMat = (() => {
  const m = new THREE.MeshStandardMaterial({ color: 0x3fa9bd, roughness: .04, metalness: 0, transparent: true, opacity: .62, normalMap: tex('water_n.jpg'), envMapIntensity: 1.4, depthWrite: false }); m.normalScale.setScalar(.35); m.userData.s = 4;
  every(() => { m.normalMap.offset.set(G.time * .012, G.time * .017); }); return m;
})();

// ---------- exteriores ----------
function buildings() {
  const mk = k => { const L = LOT[k]; const B = new Builder({ x: L.x, y: GY, z: L.z, r: L.r }); BLD[k] = { ...L, k, B }; return [B, L]; };
  let B, L;
  // Torre Obsidiana: negro y cristal, la más alta
  [B, L] = mk('obsidiana'); {
    const blk = facade({ bay: 1.7, floor: 3.9, glass: 0x15191c, metal: .82, frameC: 0x0b0c0d, frameR: .28, frame: .05, slab: .5, dark: .25, lit: .22, depth: 6 });
    shell(B, L, { out: 'marbleb', floor: 'marbleb', wall: 'marbleb', mull: col(0x070809), cc: col(0x2a2826), lc: 0xffe2b8, door: 5 });
    const top = 156, y0 = 9.4; upper(B, blk, 0, y0, 0, 34, top - y0, 34, 1.7, 3.9, { skip: 'bt' });
    // esquinas y aletas de metal negro
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) B.box('metal', sx * 17, 0, sz * 17, 1.1, top + 1.2, 1.1, { c: col(0x0c0d0e) });
    for (let i = -4; i <= 4; i++) { if (i === 0) continue; for (const s of [-1, 1]) { B.box('metal', i * 3.4, y0, s * 17.3, .16, top - y0, .7, { c: col(0x101113), skip: 'tb' }); B.box('metal', s * 17.3, y0, i * 3.4, .7, top - y0, .16, { c: col(0x101113), skip: 'tb' }); } }
    for (const y of [y0, 58, 107, top - .4]) for (const s of [-1, 1]) { B.box('glow', 0, y, s * 17.75, 35.6, .09, .06, { c: col(0xffdba8, 2.6) }); B.box('glow', s * 17.75, y, 0, .06, .09, 35.6, { c: col(0xffdba8, 2.6) }); }
    B.box('metal', 0, 4.4, 19.4, 13, .35, 5, { c: col(0x0c0d0e) }); B.box('glow', 0, 4.36, 19.4, 12, .03, 4, { c: col(0xffe0b0, 2.4), skip: 't' }); B.col(0, 4.4, 19.4, 13, .35, 5);
    for (const s of [-1, 1]) B.cyl('metal', s * 6, 0, 21.4, .2, 4.4, { c: col(0x0c0d0e), col: true });
    const s = sign('OBSIDIANA', { w: 8, h: 1.1, color: '#ffe6c4', font: '300 100px Manrope, Arial', glow: 2.4 }); B.add(s, 0, 5.4, 21.95);
  }
  // Banco Cascada: concreto puro escalonado con agua
  [B, L] = mk('banco'); {
    const cT = mat('concrete').map; const f = facade({ bay: 2.6, floor: 4, wall: 0xb4b1a9, wallTex: cT, frame: .55, sill: .75, slab: .35, glass: 0x222a2e, metal: .5, depth: 6, frameR: .85 });
    shell(B, L, { out: 'concrete', floor: 'stone', wall: 'concrete', cc: col(0xb8b5ae), door: 4.4 });
    const T = [[8.4, 18, 28], [18, 30, 21.5], [30, 42, 15], [42, 54, 9]]; let prev = 34;
    for (const [a, b, dep] of T) {
      const z = -17 + dep / 2, fz = -17 + dep; upper(B, f, -12.5, a, z, 13, b - a, dep, 2.6, 4, { col: false }); upper(B, f, 12.5, a, z, 13, b - a, dep, 2.6, 4, { col: false });
      B.box('concrete', 0, a, z - .8, 12, b - a, dep - 1.6, { skip: 'blr' }); B.col(0, a, z, 38, b - a, dep);
      B.box(fallMat, 0, a, fz - 1.5, 9, b - a, .04, { skip: 'tblrk' });
      // terraza: borde, estanque y jardineras
      const pz = -17 + prev; B.box('concrete', 0, a - .02, (fz + pz) / 2, 38, .06, pz - fz, { skip: 'b' }); B.box('concrete', 0, a, pz - .2, 38.4, .9, .4); B.box('concrete', -4.9, a, (fz + pz) / 2 - .9, .4, .6, pz - fz - .3).box('concrete', 4.9, a, (fz + pz) / 2 - .9, .4, .6, pz - fz - .3);
      B.box(poolMat, 0, a + .1, (fz + pz) / 2 - .9, 9.4, .35, pz - fz, { skip: 'bfklr' });
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.sph('grass', s * (7.5 + i * 3), a + .5, pz - 1.2, .75, { c: col(0x9cc078), sy: .8, n: 10 });
      prev = dep;
    }
    B.box(fallMat, 0, 4.2, 17.6, 9, 4.6, .04, { skip: 'tblrk' }); B.box('concrete', 0, 8.3, 17.5, 11, .5, 1.6);
    for (const s of [-1, 1]) { B.box('concrete', s * 5.6, 0, 18.2, 1.2, 9.4, 2.6, { col: true }); for (const q of [9.4, 13.8, 18.2]) B.box('concrete', s * q, 0, 17.8, .7, 8.4, 1.6, { col: true }); }
    B.box('concrete', 0, 54, -12.5, 38.4, .8, 9.4); const s = sign('BANCO CASCADA', { w: 9, h: .9, color: '#2b2a28', font: '700 100px Manrope, Arial', glow: 1 }); B.add(s, 0, 8.9, 18.36);
    // la entrada rodea la cortina de agua: marquesina
    B.box('concrete', 0, 3.9, 18.6, 10, .4, 3.4); B.box('glow', 0, 3.88, 18.6, 8, .02, .1, { c: col(0xfff0dc, 3) });
  }
  // Centro Médico Vita
  [B, L] = mk('vita'); {
    const f = facade({ bay: 3, floor: 4, glass: 0x5f9aa0, metal: .55, wall: 0xeef0ee, frame: .06, sill: .9, slab: .5, frameR: .5 });
    shell(B, L, { out: 'plaster', floor: 'tile', cw: col(0xf4f8f7), mull: col(0xd8dcdc) }); upper(B, f, 0, 5.4, 0, 30, 20, 24, 3, 4); upper(B, f, 4, 25.4, -2, 18, 8, 16, 3, 4);
    for (let i = 0; i <= 5; i++) B.box('matte', 0, 5.3 + i * 4, .2, 31, .32, 25.2, { c: col(0xf6f7f6) });
    B.box('matte', 0, 3.6, 13.6, 12, .3, 4, { c: col(0xf6f7f6) }); for (const s of [-1, 1]) B.cyl('matte', s * 5.4, 0, 15, .16, 3.6, { c: col(0xf0f0f0), col: true });
    const g = col(0x2fd49a, 2.2); B.box('glow', -11, 14.4, 12.75, 1, 3.4, .12, { c: g }).box('glow', -11, 15.6, 12.75, 3.4, 1, .12, { c: g });
    B.add(sign('VITA', { w: 5, h: 1.2, color: '#0e7f78', glow: 1.1, font: '800 100px Manrope, Arial' }), 0, 4.6, 15.65); roofStuff(B, 33.4, 18, 14, 3);
  }
  // Hotel Nube: balcones blancos ondulados
  [B, L] = mk('hotel'); {
    const f = facade({ bay: 3.6, floor: 3.6, glass: 0x4b6a78, metal: .5, frameC: 0xf0f0ec, frameM: .1, frame: .07, slab: .2, lit: .4, depth: 7 });
    shell(B, L, { out: 'stone', floor: 'stone', wall: 'wood', cw: col(0xd6b48c), lc: 0xffe0b8, door: 4.6 }); upper(B, f, 0, 6.8, 0, 27, 93.6, 23, 3.6, 3.6, { col: false });
    const sh = (w, d, r) => { const s = new THREE.Shape(), a = w / 2, b = d / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return s; };
    const vs = [0, 1, 2, 3].map(i => new THREE.ExtrudeGeometry(sh(31.4 - Math.abs(i - 1.5) * 1.1, 27.4 - Math.abs(i - 1.5) * .9, 6), { depth: .3, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2));
    const rails = [0, 1, 2, 3].map(i => { const p = sh(31.2 - Math.abs(i - 1.5) * 1.1, 27.2 - Math.abs(i - 1.5) * .9, 6).getPoints(5); const g = new THREE.BufferGeometry(), a = [], n = [], u = [], ix = []; p.forEach((q, k) => { for (const y of [0, 1]) { a.push(q.x, y, q.y); const l = Math.hypot(q.x, q.y); n.push(q.x / l, 0, q.y / l); u.push(k, y); } if (k) { const b = k * 2; ix.push(b - 2, b, b + 1, b - 2, b + 1, b - 1); } }); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; });
    for (let i = 0; i < 26; i++) { const y = 6.6 + i * 3.6, k = i % 6 < 4 ? i % 6 : 6 - i % 6; B.geo('matte', vs[k], 0, y, 0, { c: col(0xf4f3ef) }); if (i < 25) B.geo('glass', rails[k], 0, y + .3, 0); }
    B.box('matte', 0, 4.2, 16, 14, .35, 6, { c: col(0xf4f3ef) }); B.box('glow', 0, 4.17, 16, 12, .02, 4.4, { c: col(0xffe6c0, 2.2), skip: 't' }); for (const s of [-1, 1]) B.cyl('matte', s * 6, 0, 18.4, .22, 4.2, { c: col(0xf4f3ef), col: true });
    B.add(sign('HOTEL NUBE', { w: 8, h: 1.1, color: '#ffffff', glow: 2 }), 0, 5.2, 19.1); roofStuff(B, 100.5, 24, 20, 5);
  }
  // Arsenal Futuro: titanio facetado
  [B, L] = mk('arsenal'); {
    shell(B, L, { out: 'satin', oc: col(0x3a3d41), floor: 'concrete', cf: col(0x6a6d70), wall: 'matte', cw: col(0x24272b), cc: col(0x1c1e21), lc: 0xcfe6ff });
    B.col(0, 5.4, 0, 28, 14, 28); for (let i = 0; i < 7; i++) { const y = 5.6 + i * 1.95, o = (i % 2) * .5; B.box('satin', 0, y, 0, 28.2 + o, 1.8, 28.2 + o, { c: col(i % 3 ? 0x3c4045 : 0x54595f) }); }
    B.box('satin', 0, 19.3, 0, 26, .6, 26, { c: col(0x2a2d30) }); const c = col(0x4fe0ff, 2.6);
    for (const x of [-9, 9]) { B.box('glow', x, 5.6, 14.42, .14, 13.6, .08, { c }); B.box('glow', x, 19.2, 0, .14, .06, 28, { c }); } B.box('glow', 0, 5.4, 14.42, 28, .1, .08, { c });
    B.add(sign('ARSENAL FUTURO', { w: 13, h: 1.6, color: '#dff8ff', glow: 2.2, font: '800 100px Manrope, Arial' }), 0, 10, 14.7);
  }
  // Galería Prisma: vidrio con diagrid y pantalla LED
  [B, L] = mk('prisma'); {
    const f = facade({ bay: 2.5, floor: 4.6, glass: 0x6d8fa6, metal: .6, frameC: 0xc4c8ca, frame: .05, slab: .4, lit: .8, depth: 9 });
    shell(B, L, { out: 'plaster', floor: 'stone', cc: col(0xe8e6e2), door: 5.4, mull: col(0xb0b4b6) }); upper(B, f, 0, 6.8, 0, 50, 18.4, 32, 2.5, 4.6);
    const len = Math.hypot(6.25, 9.2), an = Math.atan2(6.25, 9.2), bar = new THREE.BoxGeometry(.24, len, .24);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) for (const s of [-1, 1]) B.geo('satin', bar, -21.875 + i * 6.25, 6.8 + 4.6 + j * 9.2, 16.25, { c: W, rz: s * an });
    B.box('matte', 0, 25.1, 0, 51, .5, 33, { c: W }); B.box('matte', 0, 6.4, 1.4, 51, .5, 35, { c: W }); roofStuff(B, 25.6, 46, 28, 8);
    const c = document.createElement('canvas'); c.width = 768; c.height = 384; const g = c.getContext('2d'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const ads = [['Bienvenido a Nova', 'La ciudad que te atiende sola', '#0b5cff', '#29d3ff'], ['Forno 01', 'Tu pizza, tu robot, 40 segundos', '#c8321e', '#ffb347'], ['Aurum', 'Oro que se imprime a tu medida', '#3a2a10', '#e8c06a'], ['Hotel Nube', 'Duerme a 80 metros de altura', '#5a7dbb', '#f3d9c8'], ['Lago Espejo', 'Pesca, corre y nada gratis', '#0c6b5c', '#9be8c0']]; let last = -1;
    every(() => { const k = Math.floor(G.time / 7) % ads.length; if (k === last) return; last = k; const [a, b, p, q] = ads[k]; const gr = g.createLinearGradient(0, 0, 768, 384); gr.addColorStop(0, p); gr.addColorStop(1, q); g.fillStyle = gr; g.fillRect(0, 0, 768, 384); g.globalAlpha = .16; g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(610, 200, 40 + i * 44, 0, 7); g.fill(); } g.globalAlpha = 1; g.font = '800 74px Manrope, Arial'; g.fillText(a, 44, 180); g.font = '500 33px Manrope, Arial'; g.fillText(b, 46, 240); t.needsUpdate = true; });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.25, 1.25, 1.25) })); B.add(scr, 13, 15.8, 16.6); B.box('metal', 13, 11.1, 16.4, 18.6, 9.4, .3, { c: col(0x111214) });
    B.add(sign('GALERÍA PRISMA', { w: 13, h: 1.5, color: '#ffffff', glow: 2 }), -12, 8.1, 16.8);
  }
  // Mercado Auto
  [B, L] = mk('mercado'); {
    shell(B, L, { out: 'wood', oc: col(0xb98d62), floor: 'tile', cw: col(0xf2f0ea) }); B.box('wood', 0, 5.6, 0, 30, 2.6, 28, { c: col(0xb08458), skip: 'b' }); B.col(0, 5.6, 0, 30, 2.6, 28);
    B.box('matte', 0, 8.2, 1, 33, .5, 33, { c: col(0xf0efe9) }); B.box('grass', 0, 8.7, -1, 28, .25, 26, { c: col(0xc8dcb0) }); for (const i of [0, 1, 3, 4]) B.cyl('wood', -12 + i * 6, 0, 16.4, .2, 8.2, { c: col(0xc9a070), col: true });
    for (let i = 0; i < 15; i++) B.box('wood', -14.5 + i * 2.07, 7.9, 15.4, .14, .3, 4, { c: col(0xc9a070) }); B.add(sign('MERCADO AUTO', { w: 10, h: 1.4, color: '#ffffff', glow: 2 }), 0, 6.9, 14.06);
  }
  // Residencias Lumen: volúmenes apilados con terrazas verdes
  [B, L] = mk('lumen'); {
    const f1 = facade({ bay: 3, floor: 3.5, glass: 0x58707a, metal: .45, wall: 0xe9e4da, frame: .28, slab: .5, sill: .2, frameR: .8, lit: .45 }), f2 = facade({ bay: 3, floor: 3.5, glass: 0x58707a, metal: .45, wall: 0x9a6a44, wallTex: mat('wood').map, frame: .3, slab: .5, sill: .2, frameR: .6, lit: .45 });
    shell(B, L, { out: 'stone', floor: 'wood', cw: col(0xf0ebe2) }); let y = 6, i = 0;
    for (const n of [3, 4, 3, 4, 3]) { const o = [[0, 0], [1.6, -.6], [-1.4, .4], [1.2, .2], [-.8, -.6]][i]; upper(B, i % 2 ? f2 : f1, o[0], y, o[1], 27, n * 3.5, 23, 3, 3.5, { col: i !== 1 }); y += n * 3.5; B.box('matte', o[0], y, o[1], 28, .3, 24, { c: col(0xf0ece4) }); for (let k = 0; k < 8; k++) B.sph('grass', o[0] - 12 + k * 3.4, y + .5, 11.3 + o[1] * .5, .8, { c: col(0x9cc078), sy: .85, n: 9 }); y += .3; i++; }
    B.box('matte', 0, 3.8, 14.6, 9, .3, 4, { c: col(0xf0ece4) }); B.add(sign('LUMEN', { w: 5, h: 1.1, color: '#fff6e6', glow: 2 }), 0, 4.75, 16.4); roofStuff(B, y, 24, 20, 11);
  }
  // Aurum: bronce y mármol
  [B, L] = mk('aurum'); {
    const f = facade({ bay: 2.5, floor: 5, glass: 0x4a3c28, metal: .8, frameC: 0xb08848, frameR: .25, frameM: 1, frame: .16, slab: .4, lit: .9 });
    shell(B, L, { out: 'marble', floor: 'marble', wall: 'fabric', cw: col(0x2d3b38), cc: col(0x3a3630), lc: 0xffe6c0, mull: col(0xb08848), door: 3 }); upper(B, f, 0, 5.6, 0, 20, 10, 26, 2.5, 5);
    for (let i = 0; i <= 8; i++) B.box('metal', -10 + i * 2.5, 5.5, 13.2, .2, 10.6, .7, { c: col(0xc09850) }); B.box('metal', 0, 16, 0, 20.8, .4, 27.4, { c: col(0xc09850) }); B.box('metal', 0, 5.2, .6, 20.8, .4, 27.6, { c: col(0xc09850) });
    B.add(sign('AURUM', { w: 6, h: 1.3, color: '#ffe3a8', glow: 2.4, font: '400 100px Georgia, serif' }), 0, 4.3, 13.2);
  }
  // Forno 01
  [B, L] = mk('forno'); {
    shell(B, L, { out: 'brick', floor: 'tile', cf: col(0xb8b2a6), wall: 'brick', cc: col(0x4a4642), lc: 0xffd6a0 }); B.box('brick', 0, 5.4, 0, 24, 3.4, 22, { skip: 'b' }); B.col(0, 5.4, 0, 24, 3.4, 22);
    B.box('metal', 0, 8.8, 0, 24.6, .3, 22.6, { c: col(0x1c1d1e) }); B.cyl('metal', 7, 9, -6, .5, 3.4, { c: col(0x8c8f91) }); B.cyl('metal', 7, 12.4, -6, .7, .2, { c: col(0x8c8f91) });
    B.box('metal', 0, 3.7, 12.4, 24, .16, 2.8, { c: col(0x1c1d1e) }); const s = sign('FORNO 01', { w: 9, h: 1.9, color: '#ff6a4a', glow: 3, font: '800 100px Manrope, Arial' }); B.add(s, 0, 6.8, 11.05);
    // terraza exterior
    for (const x of [-9, -5.6, 5.6, 9]) { B.cyl('metal', x, 0, 13.8, .04, .74, { c: col(0x222222) }); B.cyl('marble', x, .74, 13.8, .45, .04, { col: true }); for (const s of [-1, 1]) stool(B, x + s * .8, 13.8); }
  }
  for (const k in BLD) BLD[k].ext = BLD[k].B.done();
}
export function stool(B, x, z, c = 0x9a6a44) { B.cyl('metal', x, 0, z, .2, .03, { c: col(0x222222) }); B.cyl('metal', x, 0, z, .025, .5, { c: col(0x222222) }); B.cyl('wood', x, .48, z, .19, .05, { c: col(c) }); }

// ---------- calles, aceras y mobiliario ----------
export const BLOCKS = [[-86, -14, -110, -44], [14, 86, -110, -44], [-86, -14, -30, 30], [14, 86, -30, 30], [-86, -14, 44, 110], [14, 86, 44, 110]];
function streets() {
  const S = new Builder({ shadow: false });
  S.box('asphalt', 0, -.6, 0, 207.9, .6, 255.9, { skip: 'b', c: [1.2, 1.12, 1.02] }); S.col(0, -2, 0, 208, 2, 256);
  // anillo de acera exterior con salidas
  const walk = (x0, z0, x1, z1) => { S.box('paver', (x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, GY, z1 - z0, { skip: 'b' }); S.col((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, GY, z1 - z0); };
  for (const s of [-1, 1]) { walk(-104, Math.min(s * 124, s * 128), -7, Math.max(s * 124, s * 128)); walk(7, Math.min(s * 124, s * 128), 104, Math.max(s * 124, s * 128)); }
  walk(-104, -124, -100, -43); walk(-104, -31, -100, 124); walk(100, -124, 104, 31); walk(100, 43, 104, 124);
  for (const [x0, x1, z0, z1] of BLOCKS) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; S.box('paver', cx, 0, cz, w, GY, d, { skip: 'b' }); S.col(cx, 0, cz, w, GY, d);
    const cc = col(0xd8d6d0); S.box('concrete', cx, 0, z0, w, GY + .01, .3, { c: cc }).box('concrete', cx, 0, z1, w, GY + .01, .3, { c: cc }).box('concrete', x0, 0, cz, .3, GY + .01, d, { c: cc }).box('concrete', x1, 0, cz, .3, GY + .01, d, { c: cc });
  }
  // marcas viales
  const mk = new THREE.MeshStandardMaterial({ color: 0xe4e4de, roughness: .7, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }); mk.userData.s = 1;
  const ln = (x, z, w, d, c = W) => S.quad(mk, V(x - w / 2, .006, z + d / 2), V(w, 0, 0), V(0, 0, -d), { c }); const ye = col(0xe8b93a);
  const crossX = [-93, 0, 93], crossZ = [-117, -37, 37, 117];
  const nearCross = (v, arr, m = 11) => arr.some(a => Math.abs(v - a) < m);
  for (const x of crossX) for (let z = -120; z < 120; z += 6) if (!nearCross(z, crossZ)) { ln(x - .12, z, .1, 6, ye); ln(x + .12, z, .1, 6, ye); if (x === 0) { ln(-6.5, z, .12, 2.6); ln(6.5, z, .12, 2.6); } }
  for (const z of crossZ) for (let x = -96; x < 96; x += 6) if (!nearCross(x, crossX, x > -20 && x < 20 ? 17 : 11)) { ln(x, z - .12, 6, .1, ye); ln(x, z + .12, 6, .1, ye); }
  for (const z of [-37, 37]) for (const s of [-1, 1]) { for (let i = 0; i < 14; i++) ln(-13 + i * 2, z + s * 9.2, .9, 3); for (let i = 0; i < 6; i++) { ln(s * 16, z - 5.4 + i * 2.15, 3, .9); ln(s * 84, z - 5.4 + i * 2.15, 3, .9); } }
  for (let i = 0; i < 14; i++) ln(-13 + i * 2, 0, .9, 4);
  // carreteras hacia las afueras
  const road = (x0, z0, x1, z1) => { S.box('asphalt', (x0 + x1) / 2, -.36, (z0 + z1) / 2, x1 - x0, .39, z1 - z0, { skip: 'b', c: [1.2, 1.12, 1.02] }); S.col((x0 + x1) / 2, -2, (z0 + z1) / 2, x1 - x0, 2.03, z1 - z0); };
  road(-300, -41, -100, -33); road(100, 33, 146, 41); road(-4, -172, 4, -124); road(-4, 124, 4, 172);
  for (let x = -296; x < -104; x += 5) ln(x, -37, 2.4, .12, ye);
  S.done();

  // mobiliario urbano
  const F = new Builder(); const r = rng(5);
  const lamp = (x, z, dx, dz) => {
    F.y = GY; F.cyl('metal', x, 0, z, .09, 7, { r2: .06, c: col(0x2c2e30), n: 10 }); F.box('metal', x + dx * .9, 6.95, z + dz * .9, .16 + Math.abs(dx) * 1.9, .09, .16 + Math.abs(dz) * 1.9, { c: col(0x2c2e30) }); lampGlow.push([x + dx * 1.4, 6.92, z + dz * 1.4]); F.col(x, 0, z, .3, 4, .3); F.cyl('concrete', x, 0, z, .25, .35, { n: 12 });
  };
  for (const z of [-104, -88, -66, -50, -24, -12, 12, 24, 50, 66, 88, 104]) { lamp(-15.2, z, 1, 0); lamp(15.2, z, -1, 0); }
  for (const x of [-78, -56, -34, 34, 56, 78]) for (const z of [-45.2, 45.2]) lamp(x, z, 0, Math.sign(-z)); for (const x of [-78, -56, -34, 56, 78]) for (const z of [-28.8, 28.8]) lamp(x, z, 0, Math.sign(z));
  F.y = GY; const bench = (x, z, ry) => { const c = Math.abs(Math.cos(ry)) > .5; const w = c ? 1.9 : .5, d = c ? .5 : 1.9; F.box('concrete', x, 0, z, c ? .3 : .45, .42, c ? .45 : .3, {}); F.rbox('wood', x, .42, z, w, .08, d, { c: col(0xb07c4c), col: true, r: .03 }); };
  const planter = (x, z, w, d) => { F.box('concrete', x, 0, z, w, .5, d, { col: true, c: col(0xe0ded8) }); F.box('dirt', x, .5, z, w - .2, .02, d - .2); const n = Math.round(w * d * 1.6); for (let i = 0; i < n; i++) F.sph('grass', x + (r() - .5) * (w - .5), .65, z + (r() - .5) * (d - .5), .22 + r() * .2, { c: col([0xa8c884, 0x8cb468, 0xc4a0d0, 0xf0c8c0][Math.floor(r() * 4)]), n: 7, sy: 1.1 }); };
  // árboles alineados en las aceras
  for (const z of [-96, -58, 58, 96, -18, 18]) for (const s of [-1, 1]) { if (Math.abs(z) > 90 || Math.abs(z) < 60) cityTrees.push(['ash' + (1 + (Math.abs(z) % 2)), s * 16, z, .72 + r() * .15]); }
  for (const x of [-80, -45, 45, 88 - 6]) for (const z of [-46.5, 46.5]) if (!(z > 0 && x > 50) && !(z > 0 && x < -50) && !(z < 0 && x < -50)) cityTrees.push(['ash1', x, z, .7]);
  // Plaza Central
  {
    const cx = -50, cz = 0; F.y = GY; F.box('stone', cx, 0, cz, 70, .02, 58, { skip: 'b' });
    for (const [x, z, w, d] of [[-72, -17, 22, 20], [-72, 17, 22, 20], [-29, -17, 22, 20], [-29, 17, 22, 20]]) {
      F.box('concrete', x, 0, z, w + .5, .28, d + .5, { c: col(0xe4e2dc), col: true }); F.box('grass', x, .28, z, w, .03, d, { c: col(0xe8f0d8) });
      cityTrees.push(['oak1', x - 5, z - 4, .85, .3], ['ash2', x + 5.5, z + 4.5, .85, .3], ['aspen1', x + 4, z - 6, .8, .3]); bench(x, z + Math.sign(-z) * (d / 2 + 1), 0); bench(x + Math.sign(-50 - x) * (-w / 2 - 1) * -1, z, Math.PI / 2);
      for (let i = 0; i < 14; i++) F.sph('grass', x - w / 2 + 1 + i * (w - 2) / 13, .55, z + Math.sign(z) * (d / 2 - .7), .5, { c: col(0x98bc74), n: 8 });
    }
    // fuente circular
    F.torus('concrete', cx, .3, cz, 7, .42, { rx: Math.PI / 2, sy: 1, c: col(0xe8e6e0) }); F.cyl('concrete', cx, 0, cz, 7, .12, { n: 48, c: col(0x7fa8b0) }); F.cyl(poolMat, cx, .32, cz, 7, .12, { n: 48 }); F.cyl('concrete', cx, 0, cz, 1.4, 1, { r2: 1.1, n: 32 }); F.cyl('concrete', cx, 1, cz, .8, .3, { r2: 3, n: 40 }); F.cyl(poolMat, cx, 1.24, cz, 2.8, .05, { n: 40 }); F.col(cx, 0, cz, 13.6, .7, 13.6); F.col(cx, 0, cz, 4, 1.6, 4);
    F.cyl(fallMat, cx, .4, cz, 3.1, .92, { r2: 2.95, n: 40, open: true }); F.cyl(fallMat, cx, 1.3, cz, .3, 2.4, { r2: .06, n: 14, open: true }); F.cyl(fallMat, cx, 1.3, cz, 1.1, 1.6, { r2: .15, n: 24, open: true });
    // tótem de bienvenida
    F.box('metal', -20, 0, -7, .3, 4.6, 1.6, { c: col(0x111315), col: true }); F.r = 1; const t = sign('NOVA', { w: 1.5, h: 4.2, color: '#ffffff', glow: 1.6 }); scene.add(t); t.position.set(-20.17, GY + 2.4, -7); t.rotation.y = -Math.PI / 2; F.r = 0;
    const g = canvasTex(256, 716, (c, w, h) => { c.fillStyle = '#0b1218'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '800 66px Manrope, Arial'; c.fillText('Nova', 26, 100); c.font = '500 21px Manrope, Arial'; Object.values(LOT).forEach((l, i) => { c.fillStyle = '#7fd4ff'; c.fillRect(28, 172 + i * 48, 8, 8); c.fillStyle = '#e8eef2'; c.fillText(l.n, 48, 182 + i * 48); }); }); t.material = new THREE.MeshBasicMaterial({ map: g, color: new THREE.Color(1.3, 1.3, 1.3) });
  }
  // jardines y estacionamiento
  planter(60, -20, 14, 5); planter(76, -20, 12, 5); cityTrees.push(['oak1', 60, -20, .7, .5], ['aspen1', 76, -20, .75, .5], ['aspen1', 58, 22, .7]); planter(-84, -90, 3, 26); planter(-60, -92, 14, 10); cityTrees.push(['oak1', -60, -92, .8, .5]); planter(74, -92, 16, 14); cityTrees.push(['oak1', 72, -92, .9, .5], ['ash2', 79, -95, .8, .5]); planter(-70, 92, 24, 18); cityTrees.push(['oak1', -76, 92, .9, .5], ['ash2', -65, 88, .9, .5], ['aspen1', -68, 97, .9, .5]); planter(58, 96, 18, 14); cityTrees.push(['ash1', 53, 96, .9, .5], ['oak1', 62, 94, .9, .5]);
  for (const [x, z] of [[17, -28], [17, 28], [-17, -47], [-17, 47], [17, -47], [17, 47]]) planter(x + Math.sign(x) * 1.5, z, 2.4, 1.6);
  for (let i = 0; i < 3; i++) { const x = 78 + 0, z = 80 + i * 6; F.box('gloss', x + 5, 0, z, .4, 1.5, .5, { c: col(0xf2f4f4), col: true }); F.box('glow', x + 4.79, 1.05, z, .02, .22, .3, { c: col(0x4ff0a8, 2) }); }
  for (const [x, z] of [[-17.5, -36 + 7.5], [17.5, 36 - 7.5], [-17.5, 45.5], [17.5, -45.5]]) { F.cyl('satin', x, 0, z, .24, .9, { c: col(0x34383a), col: true }); F.torus('glow', x, .92, z, .2, .015, { rx: Math.PI / 2, c: col(0x7fd4ff, 2) }); }
  F.done();
  // luminarias: emisivo que se enciende de noche
  const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, .04, .22), new THREE.MeshBasicMaterial({ color: 0xffffff }), lampGlow.length), M = new THREE.Matrix4(); lampGlow.forEach((p, i) => lm.setMatrixAt(i, M.makeTranslation(...p))); scene.add(lm); lm.frustumCulled = false;
  // charcos de luz nocturnos
  const pt = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,160,.62)'); q.addColorStop(.4, 'rgba(255,200,140,.25)'); q.addColorStop(1, 'rgba(255,190,120,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  const pm = new THREE.MeshBasicMaterial({ map: pt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 }); const po = new THREE.InstancedMesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), pm, lampGlow.length); lampGlow.forEach((p, i) => po.setMatrixAt(i, M.makeTranslation(p[0], GY + .035, p[2]))); po.frustumCulled = false; scene.add(po);
  env.onChange.push(e => { lm.material.color.setRGB(1, .82, .6).multiplyScalar(lerp(.7, 7, e.night)); pm.opacity = e.night * .8; po.visible = e.night > .05; facadeUniforms.uNight.value = e.night; });
}
const NL = []; let nlT = 0;
export function updateNight(p, dt) { if ((nlT -= dt) > 0) return; nlT = .25; const on = env.night > .05 && p.y < 30; if (!on) { for (const l of NL) l.intensity = 0; return; } const a = lampGlow.map(q => [Math.hypot(q[0] - p.x, q[2] - p.z), q]).sort((x, y) => x[0] - y[0]); NL.forEach((l, i) => { const q = a[i]; l.position.set(q[1][0], 6.4, q[1][2]); l.intensity = q[0] < 60 ? env.night * 210 : 0; }); }
for (let i = 0; i < (G.quality === 'low' ? 2 : 4); i++) { const l = new THREE.PointLight(0xffc890, 0, 30, 1.7); scene.add(l); NL.push(l); }
export function buildCity() { streets(); buildings(); every(() => { waterU.t.value = G.time; }); }
