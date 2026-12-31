// Fachadas con "interior mapping": cada ventana muestra un cuarto con paralaje real.
import { THREE, canvasTex } from './core.js';
export const facadeUniforms = { uNight: { value: 0 }, uTime: { value: 0 } };
export const facadeMats = [];
export function facade({ bay = 3, floor = 3.6, depth = 5, frame = .09, sill = .0, slab = .35, glass = 0x5a7078, metal = .55, frameC = 0x8a8d90, frameR = .4, frameM = .8, dark = 0, wall = null, wallTex = null, lit = .35 }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: .1, metalness: metal, envMapIntensity: 1.15 });
  if (wallTex) { m.normalMap = null; }
  m.userData.s = 1; m.userData.facade = true;
  const c = v => { const k = new THREE.Color(v); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
  m.defines = { USE_UV: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, facadeUniforms); if (wallTex) s.uniforms.wt = { value: wallTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec2 vFu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz; vWN=normal; vFu=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWP; varying vec3 vWN; varying vec2 vFu; uniform float uNight,uTime; ${wallTex ? 'uniform sampler2D wt;' : ''}
      float hh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13+p.y); }
      float gGlass; vec3 gRoom;`)
      .replace('#include <map_fragment>', `
      vec2 cell=floor(vFu), f=fract(vFu); vec2 sz=vec2(${bay.toFixed(2)},${floor.toFixed(2)}); vec2 pm=f*sz; vec3 N0=normalize(vWN);
      vec2 aa=fwidth(vFu)*sz; float fr=${frame.toFixed(3)};
      float ex=min(pm.x,sz.x-pm.x), eb=pm.y, et=sz.y-pm.y; float a1=max(aa.x,.004), a2=max(aa.y,.004);
      float gx=smoothstep(fr-a1,fr+a1,ex); float gy=smoothstep(${(slab + sill).toFixed(3)}-a2,${(slab + sill).toFixed(3)}+a2,eb)*smoothstep(fr-a2,fr+a2,et);
      gGlass=abs(N0.y)>.5?0.:gx*gy; float far=clamp(max(aa.x/sz.x,aa.y/sz.y)*1.6,0.,1.); 
      gGlass=mix(gGlass,abs(N0.y)>.5?0.:.72,far*far);
      vec3 T=normalize(cross(vec3(0.,1.,0.),N0)); vec3 vd=normalize(vWP-cameraPosition); vec3 rd=vec3(dot(vd,T),vd.y,-dot(vd,N0)); rd.z=max(rd.z,.02);
      vec2 sd=cell+floor(vWP.xz*.0)+floor(N0.xz*7.+3.)*19.; float r1=hh(sd+1.7), r2=hh(sd*1.3+5.1), r3=hh(sd*.7+9.4);
      vec3 ro=vec3(pm,0.); float D=${depth.toFixed(1)}*(.7+.5*r2);
      vec3 tt=(vec3(rd.x>0.?sz.x:0.,rd.y>0.?sz.y:0.,D)-ro)/(rd+1e-5); tt.x=rd.x==0.?1e3:tt.x; tt.y=rd.y==0.?1e3:tt.y; float th=min(tt.x,min(tt.y,tt.z)); vec3 h=ro+rd*th;
      vec3 wc=mix(vec3(.62,.58,.52),mix(vec3(.45,.5,.55),vec3(.68,.6,.48),r1),r3); vec3 room;
      if(th==tt.z){ room=wc*.85; float q=step(.25,h.x/sz.x)*step(h.x/sz.x,.7)*step(.35*sz.y,h.y)*step(h.y,.62*sz.y); room=mix(room,mix(vec3(.2,.25,.3),vec3(.5,.35,.25),r2),q*.8); }
      else if(th==tt.y){ if(rd.y>0.){ room=vec3(.8); float l=step(abs(h.x/sz.x-.5),.12)*step(abs(fract(h.z*.5)-.5),.32); room+=l*vec3(5.,4.6,3.9); } else room=mix(vec3(.2,.16,.12),vec3(.28,.28,.3),r1); }
      else room=wc*.62;
      float fz=D*(.35+.3*r3); float tf=fz/rd.z; vec3 hf=ro+rd*tf; if(tf<th){ float w=.35+.3*r1; float k=step(abs(hf.x/sz.x-(.35+.3*r2)),w*.5)*step(hf.y,${(slab + .75).toFixed(2)}+.5*r3); room=mix(room,mix(vec3(.12,.1,.09),vec3(.4,.38,.36),r2),k); }
      room*=mix(1.,.45,clamp(h.z/D,0.,1.));
      float on=step(1.-mix(${lit.toFixed(2)},.62,uNight),r1); vec3 warm=mix(vec3(1.,.82,.6),vec3(.85,.93,1.),step(.72,r3)); float lum=mix(.16,.5,on)*(1.-uNight*.9)+on*uNight*.75;
      float bl=step(.55,r2)*(.25+.6*r3); float isB=step(1.-bl,f.y)*step(.001,bl); room=mix(room,vec3(.72,.7,.66)*(.82+.18*step(.5,fract(pm.y*9.))),isB*.9);
      gRoom=room*mix(vec3(1.),warm,.75)*lum; gRoom=mix(gRoom,vec3(.3,.28,.24)*warm*(.25*(1.-uNight*.9)+uNight*.55*.5),far*far);
      vec3 fc=${wall ? c(wall) : c(frameC)}; ${wallTex ? 'fc*=texture2D(wt,vWP.y>-1.?vec2(dot(vWP,T),vWP.y)*.2:vec2(0.)).rgb*1.5;' : ''}
      ${wall && !wallTex ? 'fc*=.93+.07*hh(floor(vWP.xy*40.)+floor(vWP.zz*40.));' : ''}
      fc*=mix(1.,.82,step(eb,${(slab + sill).toFixed(3)})*step(${(slab + sill - .06).toFixed(3)},eb));
      diffuseColor.rgb=mix(fc,${c(glass)},gGlass);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(${frameR.toFixed(2)},.055,gGlass);`)
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=mix(${(wall ? 0 : frameM).toFixed(2)},${metal.toFixed(2)},gGlass);`)
      .replace('#include <emissivemap_fragment>', `float fres=1.-pow(1.-clamp(dot(N0,-vd),0.,1.),3.)*.0; float nv=clamp(dot(N0,-vd),0.,1.); totalEmissiveRadiance+=gRoom*gGlass*${(1 - dark).toFixed(2)}*(.25+.75*nv);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 j=vec2(hh(cell+3.3),hh(cell+8.1))-.5; vec3 wn=normalize(N0+(T*j.x+vec3(0.,1.,0.)*j.y)*.012); normal=mix(normal,normalize((viewMatrix*vec4(wn,0.)).xyz),gGlass); }`);
  };
  m.customProgramCacheKey = () => JSON.stringify([bay, floor, depth, frame, sill, slab, glass, metal, frameC, frameR, frameM, dark, wall, !!wallTex, lit]);
  facadeMats.push(m); return m;
}
