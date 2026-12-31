// Cielo, sol, nubes, hora del día y luz ambiente (IBL).
import { THREE, scene, renderer, G, V, lerp, smooth, setInteriorEnv, canvasTex, mat } from './core.js';

const sunDir = V(0, 1, 0);
export const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; scene.add(sun, sun.target);
const cloudTex = (() => { // ruido fbm teselable -> cobertura de nubes
  const N = 512, d = new Uint8Array(N * N * 4), P = 8, g = []; let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const oct = 6; for (let o = 0; o < oct; o++) { const n = P << o; g.push([n, Float32Array.from({ length: n * n }, r)]); }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, a = .5; for (const [n, q] of g) { const u = x / N * n, w = y / N * n, i = u | 0, j = w | 0; let fx = u - i, fy = w - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const i1 = (i + 1) % n, j1 = (j + 1) % n; v += a * lerp(lerp(q[j * n + i], q[j * n + i1], fx), lerp(q[j1 * n + i], q[j1 * n + i1], fx), fy); a *= .5; }
    const k = (y * N + x) * 4; d[k] = d[k + 1] = d[k + 2] = v * 255; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
const U = { sun: { value: sunDir }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, glow: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, cl: { value: cloudTex }, cloudC: { value: new THREE.Color() }, cloudD: { value: new THREE.Color() }, t: { value: 0 }, night: { value: 0 }, disk: { value: 1 } };
const skyMat = new THREE.ShaderMaterial({
  uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: true,
  vertexShader: `varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
  fragmentShader: `varying vec3 d; uniform vec3 sun,zen,hor,glow,sunC,cloudC,cloudD; uniform sampler2D cl; uniform float t,night,disk;
  float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
  void main(){ vec3 v=normalize(d); float y=max(v.y,0.); float mu=max(dot(v,sun),0.);
    vec3 c=mix(hor,zen,1.-exp(-y*3.6)); c+=glow*(pow(mu,6.)*.35*exp(-y*2.5)+pow(mu,90.)*.55);
    if(night>.05&&v.y>0.){ vec3 q=floor(v*260.); float s=h2(q.xy+q.z*17.); c+=vec3(.9,.95,1.)*step(.9985,s)*night*smoothstep(0.,.3,v.y)*h2(q.yz)*1.2; }
    c+=sunC*disk*smoothstep(.99985,.99995,dot(v,sun));
    if(v.y>.015){ vec2 u=v.xz/(v.y+.09)*.055; float n=texture2D(cl,u+t*.0006).r*.62+texture2D(cl,u*2.7-t*.0009).r*.38;
      float m=smoothstep(.49,.68,n)*smoothstep(.015,.2,v.y); float n2=texture2D(cl,u+sun.xz*.012+t*.0006).r; float l=clamp(.55+(n-n2)*4.+pow(mu,8.)*.5,0.,1.3);
      c=mix(c,mix(cloudD,cloudC,l),m*.86); }
    c=mix(c,hor*.55,smoothstep(0.,-.25,v.y)); if(disk<.5) c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(1.04,1.,.95),.42);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
export const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
scene.fog = new THREE.FogExp2(0xffffff, .00085);

// hora -> parámetros
const K = [ // h, cenit, horizonte, resplandor, color sol, intensidad, nube clara, nube oscura
  [0, 0x050a1c, 0x101a30, 0x0a1020, 0x9fb4e0, .28, 0x1c2438, 0x0a0f1e],
  [5.2, 0x0a1430, 0x2a3048, 0x3a2a30, 0x9fb4e0, .2, 0x2c3248, 0x121828],
  [6.4, 0x2a4a86, 0xe8a880, 0xff9050, 0xffa468, 1.6, 0xffd0b0, 0x7a7088],
  [8.5, 0x2c66b8, 0xb8cfe2, 0xffe0b0, 0xffe2bd, 3.4, 0xffffff, 0x9aa8ba],
  [13, 0x2560b8, 0xb4d0e8, 0xfff0d8, 0xfff3e2, 4.0, 0xffffff, 0xa2b0c2],
  [16.8, 0x2c62b0, 0xc4cfd8, 0xffdca0, 0xffdcae, 3.5, 0xfffaf0, 0x9ca4b4],
  [18.6, 0x2c4a88, 0xf0a878, 0xff8a40, 0xff9a58, 2.0, 0xffc8a0, 0x7c6c86],
  [19.6, 0x101c44, 0x6a5068, 0xb05840, 0xff8050, .3, 0x8a6470, 0x2c2a44],
  [20.6, 0x060c22, 0x141d36, 0x101828, 0x9fb4e0, .28, 0x20283e, 0x0c1122],
  [24, 0x050a1c, 0x101a30, 0x0a1020, 0x9fb4e0, .28, 0x1c2438, 0x0a0f1e]];
const cA = new THREE.Color(), cB = new THREE.Color();
const pm = new THREE.PMREMGenerator(renderer); let envRT = null, cityRT = null;
export const env = { hour: 9.6, night: 0, onChange: [] };
export function setHour(h, capture = true) {
  env.hour = h = ((h % 24) + 24) % 24; let i = 0; while (K[i + 1][0] < h) i++; const a = K[i], b = K[i + 1], f = (h - a[0]) / (b[0] - a[0]);
  const c = (n, o) => o.copy(cA.set(a[n])).lerp(cB.set(b[n]), f);
  c(1, U.zen.value); c(2, U.hor.value); c(3, U.glow.value); c(4, sun.color); c(6, U.cloudC.value); c(7, U.cloudD.value);
  const inten = lerp(a[5], b[5], f); const day = h > 5.8 && h < 19.7; env.night = 1 - smooth(5.4, 7, h) + smooth(18.6, 20, h); U.night.value = env.night;
  U.hor.value.multiplyScalar(1.05); U.zen.value.multiplyScalar(1.0);
  const t = day ? (h - 5.8) / 13.9 : ((h + 24 - 19.7) % 24) / 10.1; const el = Math.sin(t * Math.PI) * (day ? 1.02 : .8), az = lerp(-1.25, 1.35, t);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.max(.06, Math.sin(el)), Math.cos(az) * Math.cos(el) * .72 + .12).normalize();
  sun.intensity = sun.base = inten; U.sunC.value.copy(sun.color).multiplyScalar(day ? 22 : 3); U.disk.value = 1;
  scene.fog.color.copy(U.hor.value).multiplyScalar(.96);
  renderer.toneMappingExposure = lerp(1.12, 1.25, env.night);
  if (capture) captureEnv(); env.onChange.forEach(f => f(env)); renderer.shadowMap.needsUpdate = true;
}
export function captureEnv() {
  const s = new THREE.Scene(), m = sky.clone(); m.scale.setScalar(100); s.add(m); U.disk.value = 0;
  // suelo que rebota luz
  const g = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: U.hor.value.clone().multiplyScalar(.34).add(cA.setRGB(.02, .02, .018)) })); g.rotation.x = -Math.PI / 2; g.position.y = -6; s.add(g);
  const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  const rt = pm.fromScene(s, .01, .1, 200); if (envRT) envRT.dispose(); envRT = rt; scene.environment = rt.texture; scene.environmentIntensity = lerp(1.15, 4.2, env.night);
  renderer.toneMapping = tm; U.disk.value = 1;
}
// captura de la ciudad para los reflejos de las fachadas
export function captureCity(pos, apply, hide) {
  hide.forEach(o => o.visible = false); const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; U.disk.value = 0;
  const rt = pm.fromScene(scene, .004, .5, 3000, { size: 256, position: pos }); if (cityRT) cityRT.dispose(); cityRT = rt; apply(rt.texture);
  renderer.toneMapping = tm; U.disk.value = 1; hide.forEach(o => o.visible = true);
}
export function buildInteriorEnv() { // estudio cálido con paneles de luz
  const s = new THREE.Scene(); const B = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.BackSide });
  s.add(new THREE.Mesh(new THREE.BoxGeometry(14, 6, 14), [B(0xcfc6ba, .62), B(0xcfc6ba, .62), B(0xe8e4dc, .95), B(0x8c8072, .42), B(0xbdd0e0, 1.15), B(0xcfc6ba, .55)]));
  for (const [x, z] of [[-4, -4], [0, -4], [4, -4], [-4, 0], [0, 0], [4, 0], [-4, 4], [0, 4], [4, 4]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, .1, .7), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.4, 7.4) })); p.position.set(x, 2.9, z); s.add(p); }
  const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; setInteriorEnv(pm.fromScene(s, .025).texture); renderer.toneMapping = tm;
}
// sombra que sigue al jugador
let lastSnap = V(1e9, 0, 0), frame = 0;
export function setupShadow() { const hi = G.quality === 'high'; sun.shadow.mapSize.setScalar(hi ? 4096 : 2048); const R = sun.R = hi ? 75 : 48; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 700 }); sun.shadow.bias = -.00025; sun.shadow.normalBias = .045; sun.shadow.radius = 2.2; sun.shadow.camera.updateProjectionMatrix(); }
export function updateSky(focus) {
  { const t = (sun.base ?? 3) * (G.inside ? .3 : 1); sun.intensity += (t - sun.intensity) * .12; }
  U.t.value = G.time; const R = sun.R, tx = 2 * R / sun.shadow.mapSize.x;
  const m = new THREE.Matrix4().lookAt(sunDir, V(0, 0, 0), V(0, 1, 0)), inv = m.clone().invert(); const p = focus.clone().applyMatrix4(inv); p.x = Math.round(p.x / tx) * tx; p.y = Math.round(p.y / tx) * tx; p.applyMatrix4(m);
  sun.position.copy(p).addScaledVector(sunDir, 380); sun.target.position.copy(p); sun.target.updateMatrixWorld();
  const step = G.quality === 'low' ? 4 : 1; if (frame++ % step === 0 || p.distanceTo(lastSnap) > 6) { renderer.shadowMap.needsUpdate = true; lastSnap.copy(p); }
}
export { sunDir };
