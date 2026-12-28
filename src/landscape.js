import * as T from "three";
import { Water } from "three/examples/jsm/objects/Water.js";
import { stirred, stirGLSL } from "./stir.js";
import { Tree, TreePreset } from "@dgreenheck/ez-tree";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  roads,
  plaza,
  blocks,
  cabins,
  stables,
  footpath,
  spur,
  stream,
  bounds,
  inland,
  shore,
  allotment,
  pitch,
  local,
} from "./town.js";
import { height, streamLevel, fbm, slope, smooth, sheet } from "./terrain.js";
import { mouth } from "./gorge.js";
import { cutGLSL, well } from "./caverns.js";
import { trees, shrubs, boulders, woods, forest, random } from "./nature.js";
import { growPalm, makeShrubs } from "./tropics.js";
import { color, normal, paint, matte } from "./assets.js";
import { parting } from "./gap.js";
import { air, weathered } from "./weather.js";
import { mirror, onlyInSight } from "./mirror.js";

const area = { x: -160, z: -380, w: 320, h: 512 };
const tall = Math.round((2048 * area.h) / area.w);
export const wind = { value: 0 };
// Where feet are right now, so the grass can bend around them.
export const feet = {
  value: Array.from({ length: 6 }, () => new T.Vector2(1e5, 0)),
};
const project = (x, z) => [
  ((x - area.x) / area.w) * 2048,
  ((z - area.z) / area.h) * tall,
];

// Red: stone paving. Green: gravel and bare earth. Blue: leaf litter and shade.
function groundMask() {
  return paint(
    2048,
    tall,
    (g) => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, 2048, tall);
      g.lineCap = g.lineJoin = "round";
      g.globalCompositeOperation = "lighter";
      const k = 2048 / area.w;
      for (const [kind, x, z, s] of trees) {
        const [u, v] = project(x, z),
          r = (kind === "pine" || kind === "spruce" ? 3.4 : 2.6) * s * k,
          q = g.createRadialGradient(u, v, 0, u, v, r);
        q.addColorStop(0, "rgba(0,0,190,1)");
        q.addColorStop(1, "rgba(0,0,0,1)");
        g.fillStyle = q;
        g.fillRect(u - r, v - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = "source-over";
      const trace = (line) => {
        g.beginPath();
        line.forEach((p) => g.lineTo(...project(...p)));
        g.stroke();
      };
      const quad = (b, m, style, blur) => {
        g.save();
        g.filter = blur ? `blur(${blur}px)` : "none";
        g.fillStyle = style;
        g.beginPath();
        for (const [i, j] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ])
          g.lineTo(
            ...project(
              ...local(
                [b.x, b.z, b.a || 0],
                i * (b.w / 2 + m),
                j * (b.d / 2 + m),
              ),
            ),
          );
        g.fill();
        g.restore();
      };
      for (const b of [...blocks, ...cabins, stables])
        quad(b, 0.7, "#00c800", 3);
      quad(allotment, 0.4, "#00ff00", 2);
      // Front walks from each gate to the door.
      for (const b of blocks) {
        g.strokeStyle = "#00e600";
        g.lineWidth = 1.7 * k;
        trace([
          local([b.x, b.z, b.a], 0, b.d / 2),
          local([b.x, b.z, b.a], 0, b.d / 2 + (b.garden ? 6 : 3)),
        ]);
      }
      g.strokeStyle = "#00e000";
      g.lineWidth = 1.5 * k;
      trace(footpath);
      trace(spur);
      const order = Object.values(roads).sort((a, b) => a.width - b.width);
      g.filter = "blur(2px)";
      for (const r of order) {
        g.strokeStyle = "#00d000";
        g.lineWidth = (r.width + 1.7) * k;
        trace(r.line);
      }
      g.filter = "blur(1px)";
      for (const r of order) {
        g.strokeStyle = ["cobble", "paved"].includes(r.kind)
          ? "#ff0000"
          : "#00ff00";
        // Streets are cast a little wider than people keep to.
        g.lineWidth =
          (r.width + (["cobble", "paved"].includes(r.kind) ? 0.7 : 0)) * k;
        trace(r.line);
      }
      quad(plaza, 0, "#ff0000", 2);
      g.filter = "none";
    },
    { data: true },
  );
}
function heightTexture() {
  const n = 640,
    m = (n * area.h) / area.w,
    data = new Uint16Array(n * m);
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++)
      data[j * n + i] = T.DataUtils.toHalfFloat(
        height(
          area.x + ((i + 0.5) / n) * area.w,
          area.z + ((j + 0.5) / m) * area.h,
        ),
      );
  const t = new T.DataTexture(data, n, m, T.RedFormat, T.HalfFloatType);
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const noiseGLSL = `
float hash2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 p){return vnoise(p)*.55+vnoise(p*2.3+7.)*.3+vnoise(p*5.1-3.)*.15;}`;

function makeTerrain(mask) {
  const { xs, zs, tops } = sheet(),
    n = xs.length,
    pos = new Float32Array(tops.length * 3),
    index = [];
  for (let j = 0; j < zs.length; j++)
    for (let i = 0; i < n; i++) {
      const a = j * n + i;
      pos.set([xs[i], tops[a], zs[j]], a * 3);
      if (i < n - 1 && j < zs.length - 1)
        index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  const maps = {
    tGrass: color("leafy_grass"),
    tGrassN: normal("leafy_grass"),
    tForest: color("forrest_ground_01"),
    tRock: color("rock_face_03"),
    tRockN: normal("rock_face_03"),
    tSnow: color("snow_02"),
    tStone: color("cobblestone_floor_04"),
    tStoneN: normal("cobblestone_floor_04"),
    tTrail: color("rocky_trail"),
    tPebble: color("ganges_river_pebbles"),
    tMask: mask,
  };
  mat.onBeforeCompile = (s) => {
    matte(s);
    for (const k in maps) s.uniforms[k] = { value: maps[k] };
    for (const k of ["wetK", "snowK", "autumnK", "springK", "diveK", "diveT"])
      s.uniforms[k] = air[k];
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vW;varying vec3 vWN;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvW=position;vWN=normal;",
      );
    s.uniforms.tMirror = mirror.map;
    s.uniforms.mMirror = mirror.matrix;
    s.uniforms.mirrorK = mirror.much;
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <opaque_fragment>",
        `if(st>.05&&mirrorK>0.){
 vec4 mc=mMirror*vec4(vW,1.);vec2 mu=mc.xy/mc.w+bump.xz*vec2(.05,.1);
 float slant=1.-max(dot(normalize(cameraPosition-vW),vec3(0.,1.,0.)),0.);
 float fresnel=.05+.95*pow(slant,4.);
 vec3 clear=min(texture2D(tMirror,mu).rgb,vec3(4.));
 // Damp concrete smears the picture downward.
 vec3 smear=(textureLod(tMirror,mu,3.2).rgb+textureLod(tMirror,mu+vec2(0.,.03),4.2).rgb+textureLod(tMirror,mu-vec2(0.,.03),4.2).rgb)/3.;
 float dry=1.-white;
 outgoingLight=mix(outgoingLight,min(smear,vec3(1.6)),st*damp*fresnel*.16*(1.-.5*far)*dry);
 outgoingLight=mix(outgoingLight,clear,puddle*(.03+.5*fresnel)*dry);
}
#include <opaque_fragment>`,
      )
      .replace(
        "#include <common>",
        `#include <common>
uniform sampler2D tMirror;uniform mat4 mMirror;uniform float mirrorK;
varying vec3 vW;varying vec3 vWN;
uniform float wetK,snowK,autumnK,springK,diveK,diveT;
uniform sampler2D ${Object.keys(maps).join(",")};
${noiseGLSL}
vec3 bump;float wet;
float ridge(vec2 q){return 1.-abs(vnoise(q)*2.-1.);}
float crag(vec3 q){vec2 a=vec2(q.x+q.z*.6,q.y*.55+q.z*.5-q.x*.2);
 return ridge(a*.028)*.5+ridge(a*.075+9.)*.3+ridge(a*.19+4.)*.2;}`,
      )
      .replace(
        "#include <map_fragment>",
        `
${cutGLSL}
vec2 p=vW.xz;vec3 wn=normalize(vWN);float up=wn.y;
float far=smoothstep(60.,420.,length(vViewPosition));
float near=1.-far;float n1=cloud(p*.021),n2=cloud(p*.11+31.),n3=vnoise(p*1.7);
vec2 muv=(p-vec2(${area.x}.,${area.z}.))/vec2(${area.w}.,${area.h}.);
vec3 m=(muv.x>0.&&muv.x<1.&&muv.y>0.&&muv.y<1.)?texture2D(tMask,muv).rgb:vec3(0.,0.,smoothstep(.38,.66,n1*.6+n2*.4)*.75*smoothstep(1.5,5.,vW.y));
// Meadow: two scales of the same photo, tinted by drier and lusher patches.
vec3 g=mix(texture2D(tGrass,p/2.6).rgb,texture2D(tGrass,p.yx/11.3).rgb,.35+.35*far);
g=mix(vec3(dot(g,vec3(.3,.6,.1))),g,.8)*mix(vec3(.62,.94,.34),vec3(1.16,1.12,.50),n1*.75+n2*.35)*.92;
g*=mix(vec3(1.),vec3(1.3,1.02,.62),autumnK*(.55+.45*n1));g*=mix(vec3(1.),vec3(.96,1.08,.88),springK);
vec3 f=texture2D(tForest,p/3.4).rgb*vec3(.62,.6,.46);
float shade=clamp(m.b*1.25+smoothstep(26.,46.,vW.y+n1*18.)*.85*(1.-smoothstep(120.,175.,vW.y+n1*50.)),0.,1.);
vec3 c=mix(g,f,shade*.8);
// Distant woods read as a dark green pelt between the drawn trees.
float pelt=smoothstep(12.,34.,vW.y+n1*14.)*max(far*smoothstep(.34,.5,n1+.12),smoothstep(110.,190.,vW.y+n1*40.));
c=mix(c,vec3(.062,.105,.030)*(.55+1.1*n2)*(.8+.4*n3),pelt*.92);
vec2 side=abs(wn.x)>abs(wn.z)?vW.zy:vW.xy;
vec3 rk=mix(texture2D(tRock,side/7.).rgb,texture2D(tRock,side/31.).rgb,.5);
rk=mix(vec3(dot(rk,vec3(.33))),rk,.28)*vec3(1.26,1.29,1.34);
// Green climbs all the way up, except on real cliffs and beside the falls.
float gorge=smoothstep(34.,20.,abs(p.x-60.))*smoothstep(-196.,-212.,p.y)*smoothstep(-330.,-312.,p.y);
float rocky=smoothstep(mix(.60,.86,gorge),mix(.42,.70,gorge),up+(n2-.5)*.22)*smoothstep(4.,16.,vW.y);
c=mix(c,rk,rocky);
// Spray keeps the rock beside the falls dark, and mossy where it is not bare.
if(p.y<-216.&&p.y>-304.&&vW.y>80.){
 float off=abs(p.x-(65.9+(-218.7-p.y)*.156))+(n3-.5)*1.6+(n2-.5)*5.;
 float damp=smoothstep(8.5,3.2,off)*smoothstep(-216.,-222.,p.y);
 c*=mix(vec3(1.),vec3(.40,.43,.45),damp);
 c=mix(c,vec3(.062,.082,.036)*(.6+.9*n3),damp*smoothstep(.46,.72,n2*.55+vnoise(p*.9+vW.y*.35)*.5)*.75);}
float snow=0.;
c=mix(c,vec3(.86,.9,.96)*(.82+.25*texture2D(tSnow,p/14.).r),snow);
// Shoreline shingle, then sand and silt below the surface.
float beach=smoothstep(1.55,.75,vW.y+(n2-.5)*.7)*smoothstep(330.,300.,abs(p.x));
vec3 sand=vec3(.60,.49,.33)*(.86+.2*n3+.12*vnoise(p*13.));
sand=mix(sand,texture2D(tPebble,p/2.2).rgb,.12+.3*smoothstep(.6,.75,n2));
c=mix(c,sand,beach);
c*=mix(1.,.62,smoothstep(.28,-.05,vW.y));
c=mix(c,vec3(.10,.17,.16),smoothstep(-.4,-7.,vW.y)*.9*(1.-diveK));
// From below you see the bed itself: shingle, giving way to silt, under a
// moving net of light.
if(diveK>.5&&vW.y<0.){
 vec3 silt=mix(vec3(.30,.27,.19),vec3(.17,.17,.12),n2)*(.75+.5*n3);
 c=mix(c,silt,smoothstep(.3,.75,smoothstep(-1.5,-9.,vW.y)+(n2-.5)*.9));
 vec2 q=p*.9+vec2(vnoise(p*.8+diveT*.22),vnoise(p.yx*.8-diveT*.19))*1.5;
 float net=pow(ridge(q+diveT*.12)*ridge(q.yx*1.27-diveT*.1+7.),5.);
 c*=.8+3.2*net*exp(vW.y*.16);}
float edge=(n3-.5)*.42;
float gv=smoothstep(.42,.62,m.g+edge),st=smoothstep(.45,.55,m.r);
c=mix(c,texture2D(tTrail,p/2.7).rgb*(.95+.3*n2),gv*(1.-beach*.5));
// Streets of cast concrete: stained, patched and cracked.
float grain=vnoise(p*23.)*.5+vnoise(p*61.)*.5,stain=cloud(p*.31+12.);
vec3 paving=vec3(.34,.315,.27)*(.72+.42*stain+.2*n2)*(.88+.24*grain);
float ck=abs(cloud(p*.17+vnoise(p*1.3)*.09)-.5);
float crack=smoothstep(.0045,.0012,ck)*smoothstep(.42,.55,n1+.1*n3);
// The square is laid with big tiles, cream and clay.
vec2 sq=p-vec2(${plaza.x}.,${plaza.z}.);
float inn=step(abs(sq.x),${plaza.w / 2})*step(abs(sq.y),${plaza.d / 2});
vec2 ti=floor(sq/.9),tf=abs(fract(sq/.9)-.5);
vec3 tiled=mix(vec3(.46,.41,.33),vec3(.34,.20,.15),mod(ti.x+ti.y,2.)*.72)*(.82+.3*hash2(ti+3.))*(.8+.35*stain);
tiled*=1.-.5*smoothstep(.482,.492,max(tf.x,tf.y))*near;
paving=mix(paving,tiled,inn);crack*=1.-inn;
paving*=1.-.42*crack;
c=mix(c,paving,st);
diffuseColor.rgb=c;
vec3 gn=texture2D(tGrassN,p/2.6).xyz*2.-1.,sn=texture2D(tStoneN,p/2.4).xyz*2.-1.,rn=texture2D(tRockN,side/7.).xyz*2.-1.;
vec3 tn=mix(mix(gn*vec3(.8,.8,1.),rn*vec3(1.5,1.5,1.),rocky),mix(vec3(0.,0.,1.),sn,.06),st);
tn=mix(tn,vec3(0,0,1),snow*.8);
// Winter: everything level turns white, worn thinner where people walk.
float white=snowK*smoothstep(.5,.74,up+(n2-.5)*.16)*(1.-.5*max(st,gv)*(.35+.65*n3))*smoothstep(.08,.5,vW.y);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.93)*(.86+.2*texture2D(tSnow,p/3.1).r),white);
tn=mix(tn,vec3(0,0,1),white*.75);
bump=normalize(vec3(wn.x+tn.x*(1.-far*.6),wn.y,wn.z-tn.y*(1.-far*.6)));
// Crags: fine relief the terrain mesh is too coarse to carry.
if(rocky>.02){vec3 q=vW;float e=1.6,k=crag(q);
 vec3 gr=vec3(crag(q+vec3(e,0,0)),crag(q+vec3(0,e,0)),crag(q+vec3(0,0,e)))-k;
 bump=normalize(bump-gr*(3.4*rocky*smoothstep(8.,60.,vW.y))*(1.-snow*.55));
 diffuseColor.rgb*=mix(1.,.62+.62*k,rocky*(1.-snow*.6));
 diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.74,.72,.70),vec3(1.12,1.08,1.),smoothstep(.3,.7,cloud(vec2(vW.x*.013+vW.y*.004,vW.y*.035)))),rocky*(1.-snow));}
wet=max(st*.18,smoothstep(.4,0.,vW.y)*.55);
// Rain stands in the low spots of the paving and shines.
float pool=wetK*(st*(.22+.2*smoothstep(.45,.62,n2))+gv*.35*smoothstep(.5,.65,n2));
diffuseColor.rgb*=1.-wetK*(.22+.14*max(st,gv))*(1.-white);
// Dry in the sun. After rain it darkens, and water stands in the hollows.
float lie=cloud(p*.23+41.)*.7+cloud(p*.07+5.)*.3;
float damp=wetK*smoothstep(.30,.60,lie+.08*grain+wetK*.2);
float puddle=st*smoothstep(.04,.2,wetK)*smoothstep(.685,.715,lie+(grain-.5)*.03+wetK*.045-.02*inn);
diffuseColor.rgb*=1.-st*(.34*damp+.3*puddle)*(1.-white);
wet=max(wet*(1.-white),max(max(pool,wetK*.2),st*max(damp*.45,puddle*.94)*(1.-white)));
bump=normalize(mix(bump,wn,max(pool*.85,puddle)));`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=1.-wet;",
      )
      .replace(
        "#include <normal_fragment_maps>",
        "normal=normalize((viewMatrix*vec4(bump,0.)).xyz);",
      );
  };
  const mesh = new T.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
// Tileable ripples built from whole-number waves.
function ripples() {
  const n = 256,
    data = new Uint8Array(n * n * 4),
    r = random(3),
    waves = Array.from({ length: 46 }, () => {
      const k = 1 + Math.floor(r() ** 1.6 * 17),
        a = r() * 6.28;
      return [
        Math.round(k * Math.cos(a)),
        Math.round(k * Math.sin(a)),
        r() * 6.28,
        1 / (k + 1.5),
      ];
    });
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let dx = 0,
        dy = 0;
      for (const [u, v, p, a] of waves) {
        const c = Math.cos(((u * i + v * j) / n) * Math.PI * 2 + p) * a;
        dx += c * u;
        dy += c * v;
      }
      const l = Math.hypot(dx * 0.16, dy * 0.16, 1),
        k = (j * n + i) * 4;
      data[k] = 127.5 + (127.5 * dx * 0.16) / l;
      data[k + 1] = 127.5 + (127.5 * dy * 0.16) / l;
      data[k + 2] = 127.5 + 127.5 / l;
      data[k + 3] = 255;
    }
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
function makeLake(ground, waves) {
  const lake = new Water(new T.PlaneGeometry(1500, 1100), {
    textureWidth: 768,
    textureHeight: 768,
    waterNormals: waves,
    waterColor: 0x1b5c68,
    distortionScale: 1,
    fog: true,
    clipBias: 0.002,
  });
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(0, 0, 480);
  const m = lake.material;
  m.transparent = true;
  m.uniforms.tGround = { value: ground };
  m.uniforms.glow = { value: new T.Color() };
  m.uniforms.rainK = air.rainK;
  m.uniforms.iceK = air.iceK;
  Object.assign(m.uniforms, stirred);
  m.fragmentShader = m.fragmentShader
    .replace(
      "uniform vec3 waterColor;",
      "uniform vec3 waterColor;uniform vec3 glow;uniform sampler2D tGround;uniform float rainK,iceK;" +
        `
vec2 rh(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// Rings from single raindrops, each cell on its own clock.
vec2 drops(vec2 p,float t,float much){
 vec2 sum=vec2(0.);
 for(int i=0;i<3;i++){
  vec2 q=p*(1.6+float(i)*.45)+float(i)*17.3,c=floor(q),r=rh(c);
  float n=t*(.8+.5*r.x)+r.y*9.,k=fract(n);vec2 r2=rh(c+floor(n)*7.);
  vec2 o=fract(q)-(.32+.36*r2);float d=length(o),w=k*.34;
  float ring=sin((d-w)*62.)*smoothstep(.075,0.,abs(d-w))*(1.-k)*(1.-k)*step(r2.x,much);
  sum+=o/max(d,.01)*ring;
 }
 return sum;}` +
        stirGLSL,
    )
    .replace(
      /void main\(\) \{[\s\S]*$/,
      `void main(){
 #include <logdepthbuf_fragment>
 vec2 q=worldPosition.xz;
 vec3 toEye=eye-worldPosition.xyz;float dist=length(toEye);vec3 e=toEye/dist;
 vec2 a=texture2D(normalSampler,q/9.+vec2(time*.021,time*.014)).xy+texture2D(normalSampler,q.yx/13.-vec2(time*.017,time*.01)).xy-1.;
 vec2 b=texture2D(normalSampler,q/47.+time*.006).xy+texture2D(normalSampler,q.yx/71.-time*.004).xy-1.;
 // Wind patches: glassy in places, ruffled in others.
 float ruffle=smoothstep(-.12,.2,texture2D(normalSampler,q/420.+time*.0006).x+texture2D(normalSampler,q.yx/610.).y-1.);
 vec2 s=(a*.5+b*.8)*mix(.05,.17,ruffle)/(1.+dist*.0025);
  vec3 stir=stirring(q);s+=stir.xy*.85;
 if(rainK>.01)s+=drops(q,time,.25+rainK*.9)*.34*(1.-smoothstep(16.,48.,dist));
 vec3 n=normalize(vec3(s.x,1.,s.y));
 vec2 uv=mirrorCoord.xy/mirrorCoord.w+s*vec2(.42,.7)*(.25+8./(dist+9.));
  // The sun has its own glint below, so keep its glare out of the mirror.
 vec3 mirror=min(texture2D(mirrorSampler,uv).rgb,vec3(3.));
 float f=.025+.975*pow(1.-max(dot(e,n),0.),4.2);
 vec2 g=(q-vec2(${area.x}.,${area.z}.))/vec2(${area.w}.,${area.h}.);
 float depth=g.x>0.&&g.x<1.&&g.y<1.?-texture2D(tGround,g).r:12.;
 float deep=1.-exp(-max(depth,0.)*.42);
 vec3 body=mix(vec3(.22,.44,.38),waterColor,deep)*glow;
 // Sunlight breaks into sparkles on the smallest ripples.
 vec2 tiny=texture2D(normalSampler,q/1.9+vec2(time*.05,time*.03)).xy+texture2D(normalSampler,q.yx/2.7-time*.04).xy-1.;
 vec3 facet=normalize(vec3(s.x+tiny.x*.3,1.,s.y+tiny.y*.3));
 float glint=pow(max(dot(reflect(-sunDirection,facet),e),0.),2400.)*5.;
 vec3 c=mix(body,mirror,clamp(f,0.,1.))+sunColor*glint;
 float lap=smoothstep(.16,.0,depth+.05*sin(time*1.1+q.x*.7)+.04*texture2D(normalSampler,q/3.).x);
 c=mix(c,glow*vec3(1.4),lap*.35);
  // Foam breaks into lace as it thins.
 float lace=texture2D(normalSampler,q/1.7+stir.xy*.3).x+texture2D(normalSampler,q.yx/.83+time*.01).y-.5;
 float white=smoothstep(.16,.75,stir.z*(.35+1.15*lace));
 c=mix(c,glow*vec3(1.5),white*.72);
  // A shelf of ice along the shore in winter, cracked at its edge.
 float rim=texture2D(normalSampler,q/19.).x+texture2D(normalSampler,q.yx/7.).y*.4;
 float ice=iceK*smoothstep(.06,.0,depth-1.5*rim*iceK);
 float crack=smoothstep(.035,.0,abs(texture2D(normalSampler,q/5.3).y-.5));
 c=mix(c,glow*(vec3(.92,1.,1.06)*(.72+.3*texture2D(normalSampler,q/3.1).x)-crack*.12)+sunColor*.03,ice*.86);
 float alpha=clamp(ice*.9+mix(deep*1.12,1.,f)+lap*.2+white*.6,0.,1.)*smoothstep(-.02,.1,depth);
 gl_FragColor=vec4(c,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`,
    );
  m.needsUpdate = true;
  return lake;
}
function makeStream(waves) {
  const pos = [],
    uv = [],
    tint = [],
    index = [];
  const last = stream.findIndex((p) => inland(...p) < 0.2);
  // Above the plunge pool the falls have water of their own.
  const top = stream.findIndex((p) => p[1] > mouth - 0.3);
  const line = stream.slice(top, last + 2),
    levels = streamLevel.slice(top, last + 2);
  let run = 0;
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(line.length - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    run += l / 2;
    for (const s of [-1, 1]) {
      pos.push(
        p[0] - ((b[1] - a[1]) / l) * s * 2.5,
        levels[i] + 0.06,
        p[1] + ((b[0] - a[0]) / l) * s * 2.5,
      );
      uv.push(s * 0.55, run / 4.5);
      const f = smooth(
        0.25,
        1.1,
        Math.abs(
          levels[Math.max(0, i - 1)] - levels[Math.min(line.length - 1, i + 1)],
        ) / l,
      );
      const g = f;
      tint.push(0.09 + g * 0.6, 0.19 + g * 0.54, 0.19 + g * 0.56);
    }
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const map = waves.clone();
  map.needsUpdate = true;
  const mesh = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.1,
      normalMap: map,
      normalScale: new T.Vector2(0.4, 0.4),
      vertexColors: true,
      transparent: true,
      opacity: 0.74,
      envMapIntensity: 1.7,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  mesh.receiveShadow = true;
  mesh.userData.flow = map;
  return mesh;
}

// ---------------------------------------------------------------- trees
// The plan calls trees by the names they were first planted under. What stands
// there now is palms, rain trees and mangoes, with jungle up the hills.
const species = {
  pine: { preset: "Oak Medium", size: 11, tint: 0x7fa04c, seed: 11, lush: 1.5 },
  spruce: {
    preset: "Ash Medium",
    size: 14,
    tint: 0x90a855,
    seed: 48,
    lush: 1.5,
  },
  oak: { preset: "Oak Medium", size: 9.5, tint: 0x9dbb58, seed: 5 },
  birch: { palm: true },
  palm: { palm: true },
  apple: { preset: "Ash Small", size: 5.2, tint: 0x87a84c, seed: 9 },
};
function growTree({ palm, preset, size, tint, seed, slim = 1, lush = 1 }) {
  if (palm) return growPalm();
  const tree = new Tree(),
    o = structuredClone(TreePreset[preset]);
  o.seed = seed;
  o.leaves.tint = 0xffffff;
  if (o.type === "evergreen") {
    o.branch.children[0] = 64;
    o.leaves.count = 16;
    o.leaves.size *= 1.75;
    o.branch.sections[1] = 4;
    o.branch.segments[1] = 3;
    o.branch.segments[0] = 7;
  } else {
    o.branch.sections = { 0: 7, 1: 5, 2: 3, 3: 2 };
    o.branch.segments = { 0: 7, 1: 5, 2: 3, 3: 3 };
    o.leaves.size *= 1.3;
    o.leaves.count = Math.max(4, Math.round(o.leaves.count * 0.8));
  }
  o.leaves.size *= lush;
  tree.loadFromJson(o);
  const wood = tree.branchesMesh.geometry,
    leaf = tree.leavesMesh.geometry;
  wood.computeBoundingBox();
  leaf.computeBoundingBox();
  const h = Math.max(wood.boundingBox.max.y, leaf.boundingBox.max.y),
    k = size / h;
  for (const g of [wood, leaf]) g.scale(k * slim, k, k * slim);
  // Shade leaves as one soft canopy instead of thousands of separate cards.
  const p = leaf.attributes.position,
    nn = leaf.attributes.normal,
    v = new T.Vector3(),
    mid = size * (o.type === "evergreen" ? 0.35 : 0.6);
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), (p.getY(i) - mid) * 0.7 + 1.4, p.getZ(i)).normalize();
    nn.setXYZ(i, v.x, v.y, v.z);
  }
  const bark = tree.branchesMesh.material,
    leaves = tree.leavesMesh.material;
  return {
    wood,
    leaf,
    size,
    tint: new T.Color(tint)
      .lerp(new T.Color(0xb0a890), 0.3)
      .multiplyScalar(o.type === "evergreen" ? 1.75 : 1.35),
    bark: Object.assign(
      new T.MeshStandardMaterial({
        map: bark.map,
        normalMap: bark.normalMap,
        roughness: 1,
      }),
      { onBeforeCompile: parting },
    ),
    leaves: leaves.map,
    cut: 0.35,
  };
}
// Leaves glow when the sun is behind them.
const lit = `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(.78,1.,.36)*(.05+.22*pow(max(dot(normalize(-vViewPosition),directionalLights[0].direction),0.),3.));
#endif`;
const leafy = (mat) => {
  mat.onBeforeCompile = (s) => {
    matte(s);
    parting(s);
    s.uniforms.wind = wind;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float wind;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
float ph=dot(instanceMatrix[3].xz,vec2(.13,.17));
transformed.x+=sin(wind*1.6+ph+position.y*1.3)*.022*position.y;
transformed.z+=cos(wind*2.3+ph+position.x*2.)*.018*position.y;`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <lights_fragment_end>",
      lit,
    );
  };
  return mat;
};
const bare = { value: 0 },
  plain = { value: new T.Vector4(1, 1, 1, 0) },
  // Leaves keep their light and shade but take on another color.
  dyed =
    "{float dl=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,dye.rgb*(dl*2.9+.015),dye.a);}";
const sway = (s) => {
  matte(s);
  // Thin leaves would dissolve as their texture shrinks, so firm them up.
  s.fragmentShader = s.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nuniform float snowK;uniform vec4 dye;varying float vLeafUp;",
    )
    .replace(
      "#include <map_fragment>",
      `#include <map_fragment>
{vec2 px=vMapUv*vec2(textureSize(map,0));float mip=.5*log2(max(dot(dFdx(px),dFdx(px)),dot(dFdy(px),dFdy(px))));
diffuseColor.a*=1.+max(0.,mip)*.42;${dyed}

diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.92),snowK*smoothstep(-.1,.6,vLeafUp)*.72);}`,
    )
    .replace("#include <lights_fragment_end>", lit);
  s.uniforms.wind = wind;
  s.uniforms.snowK = air.snowK;
  s.uniforms.thin = s.thin || bare;
  s.uniforms.dye = s.dye || plain;
  s.vertexShader = s.vertexShader
    .replace(
      "#include <common>",
      "#include <common>\nuniform float wind,thin;varying float vLeafUp;",
    )
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
float ph=dot(instanceMatrix[3].xz,vec2(.13,.17));
vLeafUp=normal.y;
if(fract(sin(float(gl_VertexID/4)*12.9898)*43758.5453)<thin)transformed*=0.;
transformed.x+=sin(wind*1.3+ph+position.y*.35)*.012*position.y+sin(wind*3.7+position.x*3.)*.022;
transformed.z+=cos(wind*1.1+ph)*.009*position.y+cos(wind*4.1+position.z*3.)*.018;`,
    );
};
// Hardly anything turns this far south. Autumn color, spring color, and how far
// spring goes toward it.
const foliage = {
  apple: [0xc9a040, 0xf2e6b0, 0.35],
};
const leafColor = new T.Color();
const elevations = [2, 28, 58];
// Photograph each tree from three heights, to stand in for it at a distance.
function photograph(renderer, tree) {
  const px = 256,
    target = new T.WebGLRenderTarget(px * 3, px, {
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      samples: 4,
    }),
    scene = new T.Scene(),
    R = tree.radius,
    cam = new T.OrthographicCamera(-R, R, R, -R, 0.1, R * 6),
    leaf = new T.MeshBasicMaterial({
      map: tree.leaves,
      alphaTest: tree.cut,
      side: T.DoubleSide,
      color: tree.shade || tree.tint,
    });
  scene.add(
    new T.Mesh(
      tree.wood,
      new T.MeshBasicMaterial({ map: tree.bark.map, color: 0x8d8478 }),
    ),
    new T.Mesh(tree.leaf, leaf),
  );
  // Darken toward the trunk for depth that flat color would lose.
  leaf.onBeforeCompile = (s) => {
    s.uniforms.thin = tree.thin || bare;
    s.uniforms.dye = tree.dye || plain;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vP;uniform float thin;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvP=position;if(fract(sin(float(gl_VertexID/4)*12.9898)*43758.5453)<thin)transformed*=0.;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vP;uniform vec4 dye;",
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>\n${dyed}diffuseColor.rgb*=mix(.45,1.12,clamp(length(vP.xz)/${(R * 0.42).toFixed(2)}+.12,0.,1.));`,
      );
  };
  const old = renderer.getRenderTarget(),
    tone = renderer.toneMapping,
    clear = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha();
  renderer.toneMapping = T.NoToneMapping;
  renderer.setClearColor(0x53633a, 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  const auto = renderer.autoClear;
  renderer.autoClear = false;
  elevations.forEach((e, i) => {
    const a = (e * Math.PI) / 180;
    cam.position.set(
      0,
      tree.size / 2 + Math.sin(a) * R * 3,
      Math.cos(a) * R * 3,
    );
    cam.lookAt(0, tree.size / 2, 0);
    target.viewport.set(i * px, 0, px, px);
    target.scissor.set(i * px, 0, px, px);
    renderer.setRenderTarget(target);
    renderer.render(scene, cam);
  });
  target.viewport.set(0, 0, px * 3, px);
  target.scissor.set(0, 0, px * 3, px);
  renderer.autoClear = auto;
  renderer.setRenderTarget(old);
  renderer.toneMapping = tone;
  renderer.setClearColor(clear, alpha);
  target.texture.renderTarget = target;
  return target.texture;
}
const billboard = (R, mid) => (s) => {
  s.vertexShader = s.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vCard;")
    .replace(
      "#include <beginnormal_vertex>",
      `vec3 toCam=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
vec3 objectNormal=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])*position.x*1.5+toCam*.55+vec3(0.,.55+position.y,0.));`,
    )
    .replace(
      "#include <begin_vertex>",
      `vec3 ri=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
vec3 uu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
vec3 tc=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
float el=degrees(asin(clamp(tc.y,-1.,1.)));
float fr=el<15.?0.:el<43.?1.:2.;
float flip=fract(instanceMatrix[3].x*.37)>.5?1.:-1.;
vCard=vec2((clamp(position.x*flip+.5,.004,.996)+fr)/3.,position.y+.5);
vec3 transformed=(ri*position.x+uu*position.y)*${(R * 2).toFixed(2)}+vec3(0.,${mid.toFixed(2)},0.);`,
    )
    // Instances only scale and move, so the card can stay aligned to the view.
    .replace(
      "#include <project_vertex>",
      `float sc=length(instanceMatrix[1].xyz);
vec4 mvPosition=viewMatrix*modelMatrix*vec4(transformed*sc+instanceMatrix[3].xyz,1.);
gl_Position=projectionMatrix*mvPosition;`,
    )
    .replace(
      "#include <worldpos_vertex>",
      `#if defined( USE_ENVMAP ) || defined( USE_SHADOWMAP ) || NUM_SPOT_LIGHT_COORDS > 0
vec4 worldPosition=modelMatrix*vec4(transformed*sc+instanceMatrix[3].xyz,1.);
#endif`,
    )
    .replace(
      "#include <defaultnormal_vertex>",
      "vec3 transformedNormal=normalize((viewMatrix*vec4(objectNormal,0.)).xyz);",
    );
  s.fragmentShader = s.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nvarying vec2 vCard;uniform sampler2D card;uniform float snowK;",
    )
    .replace(
      "#include <map_fragment>",
      "vec4 tx=texture2D(card,vCard);if(tx.a<.42)discard;diffuseColor.rgb*=tx.rgb/max(tx.a,.42);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.92),snowK*(.22+.38*vCard.y)*smoothstep(.42,.9,tx.a));",
    );
  if (!s.fragmentShader.includes("tx.a"))
    s.fragmentShader = s.fragmentShader.replace(
      "#include <alphatest_fragment>",
      "if(texture2D(card,vCard).a<.42)discard;",
    );
};
function makeTrees(renderer, scene) {
  const all = trees.map(([k, x, z, s, r]) => ({
    k,
    x,
    z,
    s,
    r,
    y: height(x, z) - 0.12,
  }));
  for (const [k, x, z, s, r] of woods())
    all.push({ k, x, z, s, r, y: height(x, z) - 0.4 });
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    c = new T.Color(),
    sets = [];
  for (const [kind, spec] of Object.entries(species)) {
    const list = all.filter((t) => t.k === kind);
    if (!list.length) continue;
    const tree = growTree(spec);
    tree.leaf.computeBoundingBox();
    const b = tree.leaf.boundingBox;
    tree.radius =
      Math.max(tree.size / 2, b.max.x, -b.min.x, b.max.z, -b.min.z) * 1.03;
    const near = Math.min(120, list.length),
      leafMat = new T.MeshStandardMaterial({
        map: tree.leaves,
        alphaTest: tree.cut,
        side: T.DoubleSide,
        color: tree.tint,
        roughness: 0.95,
        envMapIntensity: 0.6,
      });
    // Broad leaves turn and fall. Needles stay.
    const thin = { value: 0 },
      dye = { value: new T.Vector4(1, 1, 1, 0) };
    leafMat.onBeforeCompile = (s) => {
      s.thin = thin;
      s.dye = dye;
      sway(s);
      parting(s);
    };
    const wood = new T.InstancedMesh(tree.wood, tree.bark, near),
      leaf = new T.InstancedMesh(tree.leaf, leafMat, near);
    const card = { value: null };
    const flat = new T.MeshStandardMaterial({
        roughness: 1,
        envMapIntensity: 0.6,
        color: 0xffffff,
      }),
      depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }),
      shape = billboard(tree.radius, tree.size / 2);
    for (const mat of [flat, depth])
      mat.onBeforeCompile = (s) => {
        s.uniforms.card = card;
        s.uniforms.snowK = air.snowK;
        matte(s);
        shape(s);
        s.fragmentShader = s.fragmentShader.replace(
          "#include <lights_fragment_end>",
          lit,
        );
      };
    depth.alphaTest = 0.01;
    const far = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      flat,
      list.length,
    );
    far.customDepthMaterial = depth;
    depth.side = flat.side = T.DoubleSide;
    for (const x of [wood, leaf, far]) {
      x.frustumCulled = false;
      x.castShadow = true;
      x.receiveShadow = x !== far;
      scene.add(x);
    }
    wood.layers.set(1);
    leaf.layers.set(1);
    list.forEach((t) => {
      t.m = m
        .compose(
          new T.Vector3(t.x, t.y, t.z),
          q.setFromAxisAngle(up, t.r),
          new T.Vector3(t.s, t.s, t.s),
        )
        .clone();
      const v = (Math.sin(t.x * 12.9 + t.z * 78.2) * 43758.5) % 1;
      t.c = c.setHSL(0.22 + v * 0.035, 0.18, 0.86 + v * 0.1).clone();
    });
    sets.push({
      kind,
      tree,
      list,
      wood,
      leaf,
      far,
      near,
      card,
      thin,
      dye,
      leafMat,
    });
  }
  const last = new T.Vector3(1e9, 0, 0);
  return {
    sets,
    // Broad-leaved trees are photographed again as they change color.
    photograph(year = air.season) {
      for (const s of sets) {
        const turn = foliage[s.kind],
          c = s.leafMat.color.copy(s.tree.tint),
          d = s.dye.value;
        if (turn) {
          const late = year.autumn + year.winter,
            k = Math.max(late * 0.95, year.spring * turn[2]);
          leafColor.set(late > year.spring ? turn[0] : turn[1]);
          d.set(leafColor.r, leafColor.g, leafColor.b, k);
          s.thin.value = year.winter * 1.01 + year.autumn * 0.2;
        } else if (s.card.value) continue;
        s.tree.shade = c;
        s.tree.thin = s.thin;
        s.tree.dye = s.dye;
        const old = s.card.value;
        s.card.value = photograph(renderer, s.tree);
        old?.renderTarget?.dispose();
      }
    },
    // Real geometry nearby, photographs beyond.
    update(eye) {
      if (last.distanceTo(eye) < 3) return;
      last.copy(eye);
      for (const { list, wood, leaf, far, near } of sets) {
        let a = 0,
          b = 0;
        for (const t of list) {
          const d = Math.hypot(t.x - eye.x, t.z - eye.z, (t.y - eye.y) * 0.8);
          if (d < 46 && a < near) {
            wood.setMatrixAt(a, t.m);
            leaf.setMatrixAt(a, t.m);
            leaf.setColorAt(a++, t.c);
          } else {
            far.setMatrixAt(b, t.m);
            far.setColorAt(b++, t.c);
          }
        }
        wood.count = leaf.count = a;
        far.count = b;
        for (const x of [wood, leaf, far]) {
          x.instanceMatrix.needsUpdate = true;
          if (x.instanceColor) x.instanceColor.needsUpdate = true;
        }
      }
    },
  };
}
// `list` holds [x, y, z, size, turn].
export function makeBoulders(list) {
  const g = new T.IcosahedronGeometry(1, 3),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(p, i),
      k = 0.72 + 0.5 * fbm(v.x * 1.3 + 5, v.y * 1.3 + v.z * 1.7, 3);
    p.setXYZ(i, v.x * k * 1.15, v.y * k * 0.78, v.z * k);
    g.attributes.uv.setXY(i, v.x * 0.5 + v.z * 0.2, v.y * 0.5 + v.z * 0.3);
  }
  g.computeVertexNormals();
  const mesh = new T.InstancedMesh(
      g,
      new T.MeshStandardMaterial({
        map: color("rock_face_03"),
        normalMap: normal("rock_face_03"),
        roughness: 0.95,
        color: 0xb9c2c9,
      }),
      list.length,
    ),
    m = new T.Matrix4();
  list.forEach(([x, y, z, s, r], i) =>
    mesh.setMatrixAt(
      i,
      m.compose(
        new T.Vector3(x, y, z),
        new T.Quaternion().setFromEuler(new T.Euler(r * 0.1, r, 0)),
        new T.Vector3(s, s, s),
      ),
    ),
  );
  weathered(mesh.material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
// A moving patch of real grass blades around wherever the viewer is.
function makeGrass(mask, ground) {
  const blades = [],
    r = random(12);
  for (let i = 0; i < 7; i++) {
    const a = r() * 6.28,
      x = (r() - 0.5) * 0.34,
      z = (r() - 0.5) * 0.34,
      h = 0.13 + r() * 0.17,
      w = 0.011 + r() * 0.006,
      lean = 0.03 + r() * 0.1,
      c = Math.cos(a),
      s = Math.sin(a);
    const at = (t, k) => [
      x + c * k * w + s * lean * t * t,
      h * t,
      z - s * k * w + c * lean * t * t,
    ];
    for (const tri of [
      [at(0, -1), at(0, 1), at(0.55, -0.8)],
      [at(0, 1), at(0.55, 0.8), at(0.55, -0.8)],
      [at(0.55, -0.8), at(0.55, 0.8), at(1, 0)],
    ])
      blades.push(...tri.flat());
  }
  const g = new T.InstancedBufferGeometry(),
    span = 58,
    count = 46000,
    spot = new Float32Array(count * 3);
  g.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
  g.setAttribute(
    "normal",
    new T.Float32BufferAttribute(
      blades.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  for (let i = 0; i < count; i++) {
    spot[i * 3] = r() * span;
    spot[i * 3 + 1] = r() * span;
    spot[i * 3 + 2] = r();
  }
  g.setAttribute("spot", new T.InstancedBufferAttribute(spot, 3));
  g.instanceCount = count;
  // Beyond the town's own maps, a small one of the ground underfoot goes along
  // with whoever is looking.
  const eye = { value: new T.Vector2() },
    n = 84,
    home = new T.Vector4(area.x, area.z, area.w, area.h),
    patch = { value: home.clone() },
    under = { value: ground },
    cover = { value: mask },
    heights = new Uint16Array(n * n),
    nearby = new T.DataTexture(heights, n, n, T.RedFormat, T.HalfFloatType),
    bare = new T.DataTexture(new Uint8Array([0, 0, 90, 255]), 1, 1);
  nearby.magFilter = nearby.minFilter = T.LinearFilter;
  bare.needsUpdate = true;
  const at = new T.Vector2(1e9, 0);
  const follow = (x, z) => {
    eye.value.set(x, z);
    if (Math.abs(x) < 150 && z > area.z + 20 && z < area.z + area.h) {
      patch.value.copy(home);
      under.value = ground;
      cover.value = mask;
      at.x = 1e9;
      return;
    }
    if (Math.hypot(x - at.x, z - at.y) > 8) {
      at.set(Math.round(x), Math.round(z));
      const u = at.x - n / 2,
        v = at.y - n / 2;
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++)
          heights[j * n + i] = T.DataUtils.toHalfFloat(
            height(u + i + 0.5, v + j + 0.5),
          );
      nearby.needsUpdate = true;
      patch.value.set(u, v, n, n);
    }
    under.value = nearby;
    cover.value = bare;
  };
  const mat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.9,
    envMapIntensity: 0.5,
  });
  mat.onBeforeCompile = (s) => {
    matte(s);
    Object.assign(s.uniforms, {
      wind,
      eye,
      feet,
      snowK: air.snowK,
      autumnK: air.autumnK,
      plot: patch,
      tMask: cover,
      tGround: under,
    });
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec3 spot;uniform vec4 plot;uniform float wind;uniform vec2 eye;uniform vec2 feet[6];uniform float snowK,autumnK;uniform sampler2D tMask,tGround;varying vec3 vBlade;
${noiseGLSL}`,
      )
      .replace(
        "#include <begin_vertex>",
        `vec2 b=spot.xy+floor((eye-spot.xy)/${span}.+.5)*${span}.;
vec2 uv0=(b-plot.xy)/plot.zw;
vec3 mk=texture2D(tMask,uv0).rgb;float gy=texture2D(tGround,uv0).r;
float patchy=cloud(b*.11+31.),big=cloud(b*.021);
vec2 du=vec2(1.5/plot.z,0.),dv=vec2(0.,1.5/plot.w);
float steep=length(vec2(texture2D(tGround,uv0+du).r-texture2D(tGround,uv0-du).r,texture2D(tGround,uv0+dv).r-texture2D(tGround,uv0-dv).r))/3.;
float keep=step(max(mk.r,mk.g),.22)*step(.95,gy)*step(steep,.72)*step(gy+patchy*50.,190.)*step(mk.b*.8,spot.z)*step(uv0.x,1.)*step(0.,uv0.x);
float fade=1.-smoothstep(${(span * 0.32).toFixed(1)},${(span * 0.49).toFixed(1)},distance(b,eye));
float town=1.-smoothstep(30.,55.,length((b-vec2(0.,2.))*vec2(.8,1.)));
if(b.y<-218.5&&b.y>-305.)keep*=step(4.2,abs(b.x-(65.9+(-218.7-b.y)*.156)));
float grow=keep*step(${(well.r + 0.35).toFixed(2)},distance(b,vec2(${well.x.toFixed(2)},${well.z.toFixed(2)})))*fade*(.5+.75*patchy)*(.75+.5*spot.z)*(1.-.62*town)*(1.-.62*snowK);
float an=spot.z*43.;mat2 rot=mat2(cos(an),-sin(an),sin(an),cos(an));
vec3 transformed=position*grow;transformed.xz=rot*transformed.xz*1.25;
float gust=sin(wind*1.7+b.x*.35+b.y*.2)*.5+sin(wind*4.3+b.x*1.3)*.2;
transformed.xz+=vec2(.8,.45)*gust*position.y*position.y*1.4;
for(int i=0;i<6;i++){vec2 off=b-feet[i];float l=length(off),k=1.-smoothstep(.12,.62,l);transformed.xz+=off/max(l,.02)*k*position.y*1.1;transformed.y*=1.-.62*k;}
transformed+=vec3(b.x,gy-.02,b.y);
float bloom=step(.972+.03*max(snowK,autumnK*.6),spot.z)*step(.5,patchy)*(1.-town);
vBlade=mix(vec3(.075,.125,.022),mix(vec3(.20,.31,.055),vec3(.40,.42,.11),big*.7+spot.z*.4),clamp(position.y*4.2,0.,1.));
vec3 petal=fract(spot.z*917.)>.6?vec3(.75,.72,.62):fract(spot.z*531.)>.5?vec3(.75,.52,.06):vec3(.36,.2,.6);
vBlade=mix(vBlade,vBlade.g*vec3(1.15,.86,.32),autumnK*(.35+.5*big));
vBlade=mix(vBlade,vec3(.62,.64,.62),snowK*.7);
vBlade=mix(vBlade,petal,bloom*step(.17,position.y));`,
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBlade;")
      .replace("#include <map_fragment>", "diffuseColor.rgb=vBlade;")
      .replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);",
      );
  };
  const mesh = new T.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.layers.set(1);
  mesh.userData.follow = follow;
  return mesh;
}
export function makeLandscape(scene, renderer) {
  const mask = groundMask(),
    ground = heightTexture(),
    waves = ripples();
  makeShrubs(scene, shrubs, height, leafy);
  const terrain = makeTerrain(mask),
    lake = makeLake(ground, waves),
    brook = makeStream(waves),
    grass = makeGrass(mask, ground),
    grove = makeTrees(renderer, scene);
  scene.add(
    terrain,
    lake,
    brook,
    grass,
    makeBoulders(
      boulders.map(([x, z, s, r]) => [x, height(x, z) + s * 0.12, z, s, r]),
    ),
  );
  onlyInSight(lake);
  // The hills as the puddles see them: plain green, and only from afar.
  const standin = new T.Mesh(
    terrain.geometry,
    new T.MeshBasicMaterial({ color: 0x55683a }),
  );
  standin.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vFar;")
      .replace("void main() {", "void main() {\nif(vFar<75.)discard;");
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vFar;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nvFar=length(mvPosition.xyz);",
      );
  };
  standin.visible = false;
  standin.matrixAutoUpdate = false;
  scene.add(standin);
  const glow = new T.Color();
  let shot = null;
  return {
    ground,
    area,
    woods: grove,
    waves,
    lake,
    // Left out of the picture in the puddles.
    unmirrored: [terrain, lake, brook, grass],
    standin,
    update(t, camera, focus, sky, close) {
      wind.value = t;
      const y = air.season,
        look = [y.spring, y.autumn, y.winter]
          .map((v) => Math.round(v * 6))
          .join();
      if (look !== shot) {
        shot = look;
        grove.photograph(y);
      }

      const u = lake.material.uniforms;
      u.time.value = t;
      u.sunDirection.value.copy(sky.state.light);
      u.sunColor.value
        .copy(sky.sun.color)
        .multiplyScalar(sky.sun.intensity * 0.5);
      u.glow.value
        .copy(glow.copy(scene.fog.color))
        .multiplyScalar(1.25 - sky.state.night * 0.4);
      brook.userData.flow.offset.set(0, -t * 0.32);
      grove.update(close ? camera.position : focus);
      grass.visible = close;
      if (close) grass.userData.follow(focus.x, focus.z);
    },
  };
}
