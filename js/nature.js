// Terreno, montañas, lago, bosque, árboles con LOD y pasto.
import { THREE, scene, renderer, G, V, rng, tex, mat, col, Builder, addCol, clamp, lerp, smooth, every, canvasTex, json, bin, std } from './core.js';
import { poolMat, cityTrees } from './city.js';

export const LAKE = { x: 235, z: 20, y: -.6, r: 84 };
const R0 = rng(42), PN = 64, pn = Float32Array.from({ length: PN * PN }, R0);
const vn = (x, y) => { let i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = (a, b) => pn[(b & 63) * 64 + (a & 63)]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), g); };
const fbm = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vn(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5; } return s; };
export const lakeR = (x, z) => Math.hypot(x - LAKE.x, z - LAKE.z) + (vn(x * .03 + 3, z * .03) - .5) * 14;
function H0(x, z) {
  const dx = Math.abs(x) - 104, dz = Math.abs(z) - 128, e = Math.max(dx, dz); if (e < -4) return -.9;
  const R = Math.hypot(x, z); let h = (fbm(x * .012 + 5, z * .012 + 5) - .45) * 15 * smooth(10, 150, e) + (fbm(x * .05, z * .05, 3) - .45) * 1.2 * smooth(4, 40, e);
  h += smooth(380, 950, R) * (Math.pow(1 - Math.abs(fbm(x * .0042 + 11, z * .0042 + 3, 5) * 2 - 1), 1.6) * 260 + 30) * (.55 + .45 * vn(x * .002 + 8, z * .002));
  const flat = (cx, cz, a, b, f) => { const d = Math.max(Math.abs(x - cx) - a, Math.abs(z - cz) - b, 0); return 1 - smooth(0, f, d); };
  h *= 1 - flat(-200, -37, 110, 38, 40); h *= 1 - flat(0, -186, 26, 22, 40); h *= 1 - flat(125, 37, 30, 9, 26); h *= 1 - flat(0, 150, 10, 30, 30); h *= 1 - flat(0, -150, 10, 30, 30);
  const lr = lakeR(x, z), k = smooth(150, 104, lr); h = lerp(h, .35 + h * .12, k); if (lr < 96) h = lerp(-6, h, smooth(52, 94, lr));
  return lerp(-.9, h, smooth(-4, 3.5, e));
}
const N = G.quality === 'low' ? 190 : 260, EXT = 1150, PW = 1.75; const HG = new Float32Array((N + 1) * (N + 1));
const w2 = u => Math.sign(u) * Math.pow(Math.abs(u), PW) * EXT, iw = x => Math.sign(x) * Math.pow(Math.abs(x) / EXT, 1 / PW);
const gx = i => w2(i / N * 2 - 1);
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) HG[j * (N + 1) + i] = H0(gx(i), gx(j));
export function ground(x, z) { // altura exacta de la malla
  let i = Math.floor((iw(x) + 1) / 2 * N), j = Math.floor((iw(z) + 1) / 2 * N); i = clamp(i, 0, N - 1); j = clamp(j, 0, N - 1);
  const x0 = gx(i), x1 = gx(i + 1), z0 = gx(j), z1 = gx(j + 1), f = clamp((x - x0) / (x1 - x0), 0, 1), g = clamp((z - z0) / (z1 - z0), 0, 1), k = j * (N + 1) + i, a = HG[k], b = HG[k + 1], c = HG[k + N + 1], d = HG[k + N + 2];
  return f + g < 1 ? a + (b - a) * f + (c - a) * g : d + (c - d) * (1 - f) + (b - d) * (1 - g);
}
function terrain() {
  const P = [], U = [], C = [], I = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = gx(i), z = gx(j), h = HG[j * (N + 1) + i]; P.push(x, h, z); U.push(x / 5, z / 5); const lr = lakeR(x, z), R = Math.hypot(x, z);
    C.push(smooth(100, 90, lr), smooth(.52, .62, fbm(x * .03, z * .03 + 40, 3)) * .5 + (z < -150 && z > -420 && Math.abs(x) < 230 ? .35 : 0), smooth(60, 150, h + vn(x * .02, z * .02) * 40));
    if (i < N && j < N) { const a = j * (N + 1) + i; I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('mask', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const src = n => { const m = mat(n); return m.map; }; const gm = mat('grass'); const m = new THREE.MeshStandardMaterial({ map: gm.map, normalMap: gm.normalMap, roughness: .96 });
  m.onBeforeCompile = s => {
    s.uniforms.tS = { value: src('sand') }; s.uniforms.tD = { value: src('dirt') }; s.uniforms.tR = { value: src('rock') };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mask; varying vec3 vMask; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMask=mask; vW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMask; varying vec3 vW; uniform sampler2D tS,tD,tR;')
      .replace('#include <map_fragment>', `vec2 q=vMapUv; float L=length(vW-cameraPosition); vec3 g1=texture2D(map,q).rgb, g2=texture2D(map,q*.173+.3).rgb, g3=texture2D(map,q*.031).rgb; vec3 gr=mix(g1,g2,.35+.4*smoothstep(20.,120.,L)); gr=mix(gr,gr*(g3.g*4.2),.55); gr=mix(gr,vec3(dot(gr,vec3(.3,.6,.1)))*vec3(.92,1.,.62),.28)*.92;
        vec3 di=texture2D(tD,q*1.4).rgb*1.1, sa=texture2D(tS,q*1.6).rgb*.9, ro=texture2D(tR,q*.21).rgb*.8*vec3(.92,.95,1.); float nn=texture2D(map,q*.09).g; 
        vec3 c=mix(gr,di,clamp((vMask.y+(nn-.3)*1.2)*1.1-.15,0.,.8)); c=mix(c,sa,smoothstep(.3,.7,vMask.x+(nn-.3)*.6)); float st=1.-normalize(cross(dFdx(vW),dFdy(vW))).y; c=mix(c,ro,clamp(vMask.z+smoothstep(.22,.5,st),0.,1.)); c=mix(c,vec3(.9,.93,.97),smoothstep(175.,230.,vW.y+nn*60.)); diffuseColor.rgb*=c;`);
  };
  const t = new THREE.Mesh(g, m); t.receiveShadow = true; t.frustumCulled = false; scene.add(t);
  const wm = new THREE.MeshStandardMaterial({ color: 0x1b4a55, roughness: .06, metalness: .1, transparent: true, opacity: .9, normalMap: tex('water_n.jpg'), envMapIntensity: 1.3 }); wm.normalScale.setScalar(.45); wm.normalMap.repeat.setScalar(26);
  every(() => wm.normalMap.offset.set(G.time * .006, G.time * .009)); const w = new THREE.Mesh(new THREE.CircleGeometry(112, 64).rotateX(-Math.PI / 2), wm); w.position.set(LAKE.x, LAKE.y, LAKE.z); w.renderOrder = 1; scene.add(w);
}
// ---------- sendero del lago ----------
export const TRAIL = Array.from({ length: 72 }, (_, i) => { const a = Math.PI + i / 72 * Math.PI * 2, r = 106 + Math.sin(a * 5) * 3; return [LAKE.x + Math.cos(a) * r, LAKE.z + Math.sin(a) * r]; });
function ribbon(pts, w, closed, m) {
  { const q = pts.map(p => V(p[0], 0, p[1])), c = new THREE.CatmullRomCurve3(q, closed, 'centripetal'), n = Math.round(c.getLength() / 1.3); pts = c.getSpacedPoints(n).map(p => [p.x, p.z]); if (closed) pts.pop(); }
  const P = [], U = [], C = [], I = [], n = pts.length; for (let i = 0; i <= (closed ? n : n - 1); i++) { const a = pts[i % n], b = closed ? pts[(i + 1) % n] : pts[Math.min(i + 1, n - 1)], z = closed ? pts[(i - 1 + n) % n] : pts[Math.max(i - 1, 0)]; let dx = b[0] - z[0], dz = b[1] - z[1]; const l = Math.hypot(dx, dz); dx /= l; dz /= l; for (const s of [-1, -.5, .5, 1]) { const x = a[0] - dz * s * w, y = a[1] + dx * s * w; P.push(x, ground(x, y) + (Math.abs(s) < 1 ? .11 : -.05), y); U.push(s, i * 3); C.push(1, 1, 1); } if (i) for (let k = 0; k < 3; k++) { const q = (i - 1) * 4 + k; I.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const n0 = g.attributes.normal; if (n0.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); }
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; scene.add(o);
}
// ---------- árboles ----------
const LODR = G.quality === 'low' ? 42 : 85; const kinds = {}; const trees = [];
export const wind = { value: 0 };
const windify = (m, k) => { m.onBeforeCompile = s => { s.uniforms.wt = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float wt;').replace('#include <begin_vertex>', `#include <begin_vertex>\n{ float ph=wt*1.3; \n#ifdef USE_INSTANCING\n ph+=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2;\n#endif\n transformed.x+=sin(ph+position.y*.35)*${k}*position.y+sin(wt*3.1+position.x*2.+position.z)*.02; transformed.z+=cos(ph*.8+position.x*.3)*${k}*.7*position.y; }`); }; return m; };
export async function loadTrees() {
  const [J, Bf] = await Promise.all([json('a/trees.json'), bin('a/trees.bin')]); const bark = {}, leaf = {};
  for (const b of ['oak', 'birch', 'pine']) { bark[b] = new THREE.MeshStandardMaterial({ map: tex(`bark_${b}_c.jpg`, true), normalMap: tex(`bark_${b}_n.jpg`), roughness: .95 }); }
  for (const l of ['oak', 'ash', 'aspen', 'pine']) leaf[l] = windify(new THREE.MeshStandardMaterial({ map: tex(`leaf_${l}.webp`, true, false), alphaTest: .42, side: THREE.DoubleSide, roughness: .75, color: { oak: 0xd2dcc0, ash: 0xd8e0c4, aspen: 0xf4dc8c, pine: 0xc8d4c0 }[l], envMapIntensity: .8 }), .004);
  const info = { ash1: ['oak', 'ash'], ash2: ['oak', 'ash'], oak1: ['oak', 'oak'], aspen1: ['birch', 'aspen'], pine1: ['pine', 'pine'], pine2: ['pine', 'pine'], bush1: ['oak', 'ash'] };
  for (const k in J) {
    const mk = (d, leafy) => { const g = new THREE.BufferGeometry(); const P = new Float32Array(Bf, d.p[0], d.p[1]); const n8 = new Int8Array(Bf, d.n[0], d.n[1]); const NN = new Float32Array(n8.length); const cy = J[k].h * .55; for (let i = 0; i < n8.length; i += 3) { let a = n8[i] / 127, b = n8[i + 1] / 127, c = n8[i + 2] / 127; if (leafy) { const l = Math.hypot(P[i], P[i + 1] - cy, P[i + 2]) || 1; a = P[i] / l * .9 + a * .15; b = (P[i + 1] - cy) / l * .7 + .45; c = P[i + 2] / l * .9 + c * .15; const q = Math.hypot(a, b, c); a /= q; b /= q; c /= q; } NN[i] = a; NN[i + 1] = b; NN[i + 2] = c; }
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(NN, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Bf, d.u[0], d.u[1]), 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(Bf, d.i[0], d.i[1]), 1)); return g; };
    const cap = k === 'bush1' ? 60 : 70; const b = new THREE.InstancedMesh(mk(J[k].b), bark[info[k][0]], cap), l = new THREE.InstancedMesh(mk(J[k].l, true), leaf[info[k][1]], cap);
    for (const m of [b, l]) { m.castShadow = m.receiveShadow = true; m.count = 0; m.frustumCulled = false; scene.add(m); } l.setColorAt(0, new THREE.Color(1, 1, 1));
    kinds[k] = { b, l, h: J[k].h, r: J[k].r, cap };
  }
}
export function makeImpostors() { // horneado de cada árbol a textura para verlos de lejos
  const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100), tm = renderer.toneMapping, cc = new THREE.Color(), ca = renderer.getClearAlpha(); renderer.getClearColor(cc); renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x4a5a30, 0);
  for (const k in kinds) {
    const q = kinds[k]; if (k === 'bush1') continue; const R = Math.max(q.r * 1.15, q.h * .32), rt = new THREE.WebGLRenderTarget(256, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace }); s.clear();
    for (const m of [q.b, q.l]) { const bm = new THREE.MeshBasicMaterial({ map: m.material.map, alphaTest: m === q.l ? .4 : 0, side: THREE.DoubleSide, color: m.material.color }); s.add(new THREE.Mesh(m.geometry, bm)); }
    Object.assign(cam, { left: -R, right: R, top: q.h * 1.03, bottom: 0 }); cam.position.set(0, 0, 40); cam.updateProjectionMatrix(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam);
    const g = new THREE.BufferGeometry(), P = [], NN = [], UV = [], I = []; for (const [dx, dz] of [[1, 0], [.5, .866], [-.5, .866]]) { const b = P.length / 3; for (const [a, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(a * R * dx, y * q.h * 1.03, a * R * dz); const n = V(a * dx * .7, .35 + y * .5, a * dz * .7).normalize(); NN.push(n.x, n.y, n.z); UV.push((a + 1) / 2, y); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: .32, side: THREE.DoubleSide, roughness: 1, color: 0xb8b8b0 }); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
    q.far = new THREE.InstancedMesh(g, m, 1400); q.far.count = 0; q.far.frustumCulled = false; q.far.receiveShadow = false; q.far.castShadow = false; q.far.setColorAt(0, cc.setRGB(1, 1, 1)); scene.add(q.far);
  }
  renderer.setRenderTarget(null); renderer.toneMapping = tm; renderer.setClearColor(0, ca);
}
const occupied = (x, z) => (Math.abs(x) < 112 && Math.abs(z) < 136) || (x < -96 && x > -310 && Math.abs(z + 37) < 9) || lakeR(x, z) < 101 || (Math.abs(lakeR(x, z) - 106) < 7) || (Math.abs(x) < 9 && Math.abs(z) < 180) || (Math.abs(x) < 15 && z > -200 && z < -165) || (x > 95 && x < 150 && Math.abs(z - 37) < 11) || HOUSES.some(h => Math.abs(x - h[0]) < 12 && Math.abs(z - h[1]) < 13);
export const HOUSES = [[-130, -58, 0], [-165, -58, 0], [-200, -58, 0], [-235, -58, 0], [-147, -16, 2], [-182, -16, 2], [-217, -16, 2], [-252, -16, 2]];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(), _p = V(), _c = new THREE.Color();
const addTree = (k, x, y, z, s, r, solid) => { trees.push({ k, x, y, z, s, r: r() * 6.28, c: .82 + r() * .3, w: r() * .12 }); if (solid) addCol(x - .28 * s, y - 1, z - .28 * s, x + .28 * s, y + 4, z + .28 * s, { tree: true }); };
export function scatter() {
  const r = rng(77); for (const [k, x, z, s, y = 0] of cityTrees) addTree(k, x, .15 + y, z, s, r, true);
  const T = (k, x, z, s) => { if (!occupied(x, z)) addTree(k, x, ground(x, z) - .12, z, s, r, Math.hypot(x, z) < 480); };
  const nF = G.quality === 'low' ? 520 : 900; for (let i = 0; i < nF; i++) { const x = (r() - .5) * 480, z = -152 - Math.pow(r(), .8) * 300; const d = vn(x * .03, z * .03); if (d < .28) continue; T(r() < .68 ? (r() < .5 ? 'pine1' : 'pine2') : r() < .5 ? 'oak1' : 'aspen1', x, z, .75 + r() * .55); }
  for (let i = 0; i < nF * 1.5; i++) { const a = r() * 6.283, R = 170 + r() * 430, x = Math.cos(a) * R, z = Math.sin(a) * R; if (vn(x * .018 + 30, z * .018) < .52 || (z < -150 && Math.abs(x) < 240)) continue; T(['oak1', 'ash2', 'pine2', 'aspen1', 'pine1'][Math.floor(r() * 5)], x, z, .8 + r() * .5); }
  for (const [x, z] of HOUSES) { T('ash1', x + 14.5, z + (z < -37 ? -6 : 6), .8); T(r() < .5 ? 'aspen1' : 'oak1', x - 13, z + (z < -37 ? 9 : -9), .75); }
  for (let i = 0; i < 260; i++) { const a = r() * 6.283, R = 120 + r() * 260, x = Math.cos(a) * R, z = Math.sin(a) * R; if (!occupied(x, z)) trees.push({ k: 'bush1', x, y: ground(x, z) - .1, z, s: .7 + r() * .8, r: r() * 6, c: .8 + r() * .3, w: 0 }); }
}
let lx = 1e9, lz = 1e9;
export function updateTrees(p, force) {
  wind.value = G.time; if (!force && Math.hypot(p.x - lx, p.z - lz) < 7) return; lx = p.x; lz = p.z; const n = {}, f = {}; for (const k in kinds) n[k] = f[k] = 0;
  for (const t of trees) t.d = Math.hypot(t.x - p.x, t.z - p.z) + Math.max(0, p.y - 25) * 2; 
  for (const t of trees.sort((a, b) => a.d - b.d)) {
    const K = kinds[t.k]; _m.compose(_p.set(t.x, t.y, t.z), _q.setFromEuler(_e.set(0, t.r, 0)), _s.set(t.s * (1 + t.w), t.s, t.s * (1 + t.w)));
    if (t.d < (t.k === 'bush1' ? LODR * .8 : LODR) && n[t.k] < K.cap) { const i = n[t.k]++; K.b.setMatrixAt(i, _m); K.l.setMatrixAt(i, _m); K.l.setColorAt(i, _c.setRGB(t.c, t.c * .98 + .02, t.c * .9)); }
    else if (K.far && f[t.k] < 1400) { const i = f[t.k]++; K.far.setMatrixAt(i, _m); K.far.setColorAt(i, _c.setRGB(t.c, t.c, t.c * .9)); }
  }
  for (const k in kinds) { const K = kinds[k]; for (const [m, c] of [[K.b, n[k]], [K.l, n[k]], [K.far, f[k]]]) if (m) { m.count = c; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
}
// ---------- pasto alto alrededor del jugador ----------
let grassM, gxz = [1e9, 1e9]; const GN = G.quality === 'low' ? 900 : 4200, GR = G.quality === 'low' ? 18 : 32;
function grass() {
  const t = canvasTex(256, 128, (c, w, h) => { const r = rng(3); for (let i = 0; i < 70; i++) { const x = r() * w, b = (r() - .5) * 46, H = h * (.4 + r() * .58), g = c.createLinearGradient(0, h, 0, h - H), hu = 74 + r() * 22; g.addColorStop(0, `hsl(${hu},45%,16%)`); g.addColorStop(1, `hsl(${hu},42%,${36 + r() * 16}%)`); c.fillStyle = g; c.beginPath(); c.moveTo(x - 2.6, h); c.quadraticCurveTo(x + b * .3, h - H * .6, x + b, h - H); c.quadraticCurveTo(x + b * .3 + 3, h - H * .5, x + 2.6, h); c.fill(); } });
  const g = new THREE.BufferGeometry(), P = [], NN = [], U = [], I = []; for (const a of [0, 1.05, 2.1]) { const b = P.length / 3, x = Math.cos(a) * .5, z = Math.sin(a) * .5; P.push(-x, 0, -z, x, 0, z, x, .42, z, -x, .42, -z); for (let i = 0; i < 4; i++) NN.push(0, 1, 0); U.push(0, 0, 1, 0, 1, 1, 0, 1); I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = windify(new THREE.MeshStandardMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide, roughness: .9 }), .08); const ob = m.onBeforeCompile; m.onBeforeCompile = s => { ob(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; m.customProgramCacheKey = () => 'grassblade';
  grassM = new THREE.InstancedMesh(g, m, GN); grassM.receiveShadow = true; grassM.frustumCulled = false; scene.add(grassM);
}
export function updateGrass(p) {
  if (Math.abs(p.x) < 80 && Math.abs(p.z) < 104 || p.y > 30) { grassM.visible = false; gxz[0] = 1e9; return; } grassM.visible = true; if (Math.hypot(p.x - gxz[0], p.z - gxz[1]) < 3) return; gxz = [p.x, p.z]; const n = Math.ceil(Math.sqrt(GN)), st = GR * 2 / n; let i = 0; const x0 = Math.floor((p.x - GR) / st), z0 = Math.floor((p.z - GR) / st);
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const X = x0 + a, Z = z0 + b, h1 = vn(X * 17.31, Z * 9.77), h2 = vn(X * 5.13 + 9, Z * 23.7), x = (X + h1 * 1.6 - .3) * st, z = (Z + h2 * 1.6 - .3) * st, d = Math.hypot(x - p.x, z - p.z) / GR; if (d > 1 || i >= GN) continue;
    if ((Math.abs(x) < 105 && Math.abs(z) < 129) || (x < -99 && x > -301 && Math.abs(z + 37) < 5) || (Math.abs(x) < 5 && Math.abs(z) < 174) || (x > 99 && x < 180 && Math.abs(z - 37) < 5) || HOUSES.some(h => Math.abs(x - h[0]) < 7.4 && Math.abs(z - h[1]) < 7.5) || (Math.abs(x) < 10 && Math.abs(z + 187) < 9)) continue; const lr = lakeR(x, z); if (lr < 97 || Math.abs(Math.hypot(x - LAKE.x, z - LAKE.z) - 106) < 5.4) continue;
    const s = (.55 + h1 * .9) * (1 - d * d * .8) * (vn(x * .08, z * .08) > .3 ? 1 : .45); _m.compose(_p.set(x, ground(x, z) - .02, z), _q.setFromEuler(_e.set(0, h2 * 6.28, 0)), _s.set(1.1, s, 1.1)); grassM.setMatrixAt(i, _m); grassM.setColorAt(i, _c.setRGB(.9 + h2 * .3, 1, .8 + h1 * .2)); i++; }
  grassM.count = i; grassM.instanceMatrix.needsUpdate = true; if (grassM.instanceColor) grassM.instanceColor.needsUpdate = true;
}
// ---------- palmera ----------
let frond; export function palm(B, x, y, z, h = 6, seed = 1) {
  if (!frond) { frond = new THREE.MeshStandardMaterial({ map: canvasTex(128, 512, (c, w, H) => { c.lineCap = 'round'; for (let i = 0; i < 64; i++) { const y = H - 10 - i * 7.6, l = Math.sin(Math.min(1, (i + 6) / 40) * 1.57) * (1 - Math.pow(i / 66, 3)) * 60; for (const s of [-1, 1]) { c.strokeStyle = `hsl(${86 + (i % 5) * 3},42%,${24 + (i % 3) * 6}%)`; c.lineWidth = 4.4; c.beginPath(); c.moveTo(64, y); c.lineTo(64 + s * l, y - 24); c.stroke(); } } c.strokeStyle = '#8a9a50'; c.lineWidth = 5; c.beginPath(); c.moveTo(64, H); c.lineTo(64, 14); c.stroke(); }), alphaTest: .4, side: THREE.DoubleSide, roughness: .6, vertexColors: true }); frond.userData.s = 1; }
  const r = rng(seed); let px = 0; const n = 7; for (let i = 0; i < n; i++) { const a = i / n; B.cyl('wood', x + a * a * h * .07, y + h * a, z, .17 - a * .05, h / n + .05, { r2: .2 - a * .05, n: 9, c: col(0x9a8468) }); }
  const tx = x + h * .07, ty = y + h; const L = h * .42; for (let i = 0; i < 17; i++) { const a = i * 2.4 + r(), up = .9 - (i / 17) * 1.35, ca = Math.cos(a), sa = Math.sin(a); let ox = 0, oy = 0, ang = up; const seg = 5, wd = L * .17; for (let k = 0; k < seg; k++) { const nx = ox + Math.cos(ang) * L / seg, ny = oy + Math.sin(ang) * L / seg; const b = B.buf(frond), bs = b.p.length / 3; for (const [q, v, u, s] of [[ox, oy, k / seg, -1], [ox, oy, k / seg, 1], [nx, ny, (k + 1) / seg, 1], [nx, ny, (k + 1) / seg, -1]]) { const p = B.P(tx + ca * q - sa * s * wd, ty + v, z + sa * q + ca * s * wd); b.p.push(p.x, p.y, p.z); b.n.push(ca * .3, .9, sa * .3); b.u.push((s + 1) / 2, u); b.c.push(1, 1, 1); } b.i.push(bs, bs + 1, bs + 2, bs, bs + 2, bs + 3); ox = nx; oy = ny; ang -= .3 + (1 - up) * .06; } }
  B.col(x, y, z, .4, 3, .4);
}
export function buildNature() {
  const path = mat('dirt').clone(); path.color.setRGB(1.75, 1.5, 1.2); path.polygonOffset = true; path.polygonOffsetFactor = -2; path.polygonOffsetUnits = -2; terrain(); ribbon(TRAIL, 2.1, true, path); ribbon([[143, 37], [141, 33], [135, 27], TRAIL[0]], 1.8, false, path); grass(); scatter();
}
