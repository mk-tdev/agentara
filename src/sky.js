import * as T from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { smooth } from "./terrain.js";
import { air, packFog } from "./weather.js";
import { moonAt, moonPhase } from "./night.js";
// Minutes since midnight: [fog color, ambient sky, ambient ground, ambient strength]
const keys = [
  [0, 0x101b2e, 0x5a76a8, 0x1d2230, 0.55],
  [300, 0x131f33, 0x5a76a8, 0x1d2230, 0.55],
  [375, 0xb39a96, 0x93a4c8, 0x4a4038, 0.7],
  [430, 0xe9d2b6, 0xc9d2e2, 0x7a6648, 0.95],
  [560, 0xd9dfe2, 0xcfdcea, 0x8a7a58, 1.1],
  [900, 0xdadcda, 0xd2dae6, 0x8f7a54, 1.1],
  [1080, 0xe3c7a8, 0xcfcbd8, 0x8a6a46, 0.95],
  [1150, 0xc58a70, 0x9b9cc4, 0x5a463c, 0.75],
  [1215, 0x3c4058, 0x6b80b0, 0x272a36, 0.58],
  [1290, 0x101b2e, 0x5a76a8, 0x1d2230, 0.55],
  [1440, 0x101b2e, 0x5a76a8, 0x1d2230, 0.55],
];
export function makeSky(scene, renderer) {
  const sky = new Sky();
  sky.scale.setScalar(4000);
  const u = sky.material.uniforms;
  u.cloudCoverage.value = 0.46;
  u.cloudDensity.value = 0.62;
  u.cloudElevation.value = 0.55;
  u.cloudScale.value = 0.00016;
  // The shader has no light of its own after sunset, so add a deep blue dusk.
  const dusk = { value: 0 },
    lid = {
      gloom: { value: 0 },
      murk: { value: new T.Color() },
      haze: { value: 0 },
      flash: { value: 0 },
      bow: { value: 0 },
      strike: { value: new T.Vector3(0, 0, 1) },
      drift: { value: 0 },
      heap: { value: 0.5 },
    };
  sky.material.onBeforeCompile = (s) => {
    s.uniforms.dusk = dusk;
    Object.assign(s.uniforms, lid);
    s.fragmentShader = s.fragmentShader
      .replace(
        "void main()",
        `uniform float dusk,gloom,haze,flash,bow,drift,heap;uniform vec3 murk,strike;
float lh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ln(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(lh(i),lh(i+vec2(1,0)),f.x),mix(lh(i+vec2(0,1)),lh(i+vec2(1,1)),f.x),f.y);}
float heaped(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ln(p);p=mat2(1.62,1.18,-1.18,1.62)*p+3.7;a*=.5;}return s;}
void main()`,
      )
      .replace(
        "#include <colorspace_fragment>",
        `#include <colorspace_fragment>
{
 // Rain clouds: a low grey lid, lit from inside when lightning runs through it.
 vec2 cu=direction.xz/(max(direction.y,0.)+.13);
 float cn=ln(cu*.8+drift)*.5+ln(cu*1.9-drift*.7)*.3+ln(cu*4.3+drift*1.4)*.2;
 vec3 low=murk*mix(1.,.8+.55*cn,smoothstep(.12,.55,direction.y));
 gl_FragColor.rgb=mix(gl_FragColor.rgb,low,gloom*.97);
 // Sea air: the far end of everything fades into the same warm light.
 gl_FragColor.rgb=mix(gl_FragColor.rgb,murk,max(haze*exp(-max(direction.y,0.)*13.),.88*exp(-max(direction.y,0.)*9.)));
 gl_FragColor.rgb+=flash*vec3(.5,.54,.72)*(.18+.9*cn*exp(-3.*distance(normalize(direction.xz),strike.xz)));
 // Forty-two degrees from the point opposite the sun, red outermost.
 float ring=degrees(acos(clamp(dot(direction,-vSunDirection),-1.,1.)));
 vec3 band=vec3(1.-abs(ring-42.3)/1.,1.-abs(ring-41.4)/1.,1.-abs(ring-40.5)/1.);
 gl_FragColor.rgb+=clamp(band,0.,1.)*bow*vec3(.2,.17,.2)*smoothstep(0.,.05,direction.y);
}`,
      )
      .replace(
        "gl_FragColor = vec4( texColor, 1.0 );",
        `// Big fair-weather clouds, bright toward the sun and blue-grey beneath.
if(direction.y>.005){
 vec2 cp=direction.xz/(direction.y+.2)*1.15+drift*.12;
 vec3 sd=normalize(vSunDirection);
 float c1=heaped(cp),c2=heaped(cp+normalize(sd.xz+.001)*.22);
 float cover=smoothstep(.56-.24*heap,.70-.18*heap,c1)*smoothstep(.0,.1,direction.y);
 float near=pow(max(dot(direction,sd),0.),6.);
 vec3 puff=mix(vec3(.36,.41,.50),vec3(1.02,.94,.82),clamp((c1-c2)*3.4+.5,0.,1.))*(1.+near*.7);
 float low=smoothstep(.3,.02,sd.y);
 puff*=mix(vec3(1.),vec3(1.05,.72,.52),low);
 texColor=mix(texColor,puff*(1.-dusk*.97),cover*.9);
}
float hz=pow(1.-clamp(direction.y,0.,1.),3.);gl_FragColor=vec4(texColor+dusk*mix(vec3(.006,.012,.034),vec3(.03,.046,.085),hz),1.);`,
      );
  };
  sky.layers.enable(1);
  scene.add(sky);
  const sun = new T.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.045;
  const fill = new T.HemisphereLight(0xffffff, 0x777777, 1);
  scene.add(sun, sun.target, fill);
  scene.fog = new T.FogExp2(0xb9cddd, 0.0009);
  const pmrem = new T.PMREMGenerator(renderer),
    envScene = new T.Scene(),
    envSky = new Sky();
  envSky.scale.setScalar(1000);
  envSky.material.uniforms.showSunDisc.value = 0;
  envSky.material.uniforms.cloudCoverage.value = 0;
  // Under rain clouds the light comes from an even grey dome instead.
  const dome = new T.Mesh(
    new T.SphereGeometry(500, 24, 12),
    new T.MeshBasicMaterial({
      side: T.BackSide,
      transparent: true,
      depthTest: false,
      fog: false,
    }),
  );
  dome.renderOrder = 9;
  envScene.add(envSky, dome);
  let env = null,
    baked = -999,
    overcast = 0;
  const dir = new T.Vector3(),
    light = new T.Vector3(),
    c = [new T.Color(), new T.Color()];
  const state = { night: 0, sun: dir, light };
  const snapped = new T.Vector3(),
    basis = new T.Matrix4();
  function blend(target, a, b, t) {
    target.copy(c[0].set(a)).lerp(c[1].set(b), t);
  }
  return {
    lid,
    state,
    sun,
    update(time, clock, focus, reach) {
      const m = time % 1440;
      // Sun crosses the lake side of the valley, so the town front is lit.
      const day = (m - 370) / (1175 - 370),
        a = day * Math.PI,
        high = Math.sin(a);
      dir
        .set(
          -Math.cos(a) * -1,
          high * 0.6 + (day < 0 || day > 1 ? -0.05 : 0),
          0.62,
        )
        .normalize();
      dir.x = Math.cos(a) * 0.95;
      dir.normalize();
      const up = dir.y;
      state.night = 1 - smooth(-0.06, 0.12, up);
      for (const v of [sky, envSky]) {
        const w = v.material.uniforms;
        w.sunPosition.value.copy(dir);
        w.turbidity.value = T.MathUtils.lerp(5.5, 2.2, smooth(0, 0.5, up));
        w.rayleigh.value = T.MathUtils.lerp(2.2, 1.05, smooth(0, 0.45, up));
        w.mieCoefficient.value = 0.004;
        w.mieDirectionalG.value = 0.82;
      }
      u.time.value = clock * 0.5;
      dusk.value = state.night;
      const j = keys.findIndex((k) => k[0] > m),
        p = keys[j - 1],
        q = keys[j],
        t = (m - p[0]) / (q[0] - p[0]);
      blend(scene.fog.color, p[1], q[1], t);
      blend(fill.color, p[2], q[2], t);
      blend(fill.groundColor, p[3], q[3], t);
      // Between moonlight and sunlight the whole sky glows.
      const glow = Math.exp(-(((up - 0.07) / 0.11) ** 2));
      const w = air.now,
        gloom = smooth(0.5, 1, w.cloud),
        fog = scene.fog.color,
        gray = 0.3 * fog.r + 0.55 * fog.g + 0.15 * fog.b,
        dull = 1 - 0.2 * w.rain - 0.22 * w.storm;
      state.gloom = gloom;
      fog.lerp(
        c[0].setRGB(gray * 0.9 * dull, gray * 0.98 * dull, gray * 1.06 * dull),
        Math.max(gloom * 0.92, w.mist * 0.55),
      );
      scene.fog.density = packFog(
        0.0014 + 0.0007 * gloom + w.rain * (0.0009 + 0.0045 * w.snowing),
        Math.min(1, w.mist + w.wet * 0.16),
      );
      Object.assign(lid.gloom, { value: gloom });
      lid.murk.value.copy(fog);
      lid.haze.value = Math.min(1, w.mist * 0.9 + w.rain * 0.5);
      lid.flash.value = air.flash * (0.35 + 0.65 * state.night);
      lid.bow.value = air.bow;
      lid.drift.value = clock * 0.012;
      // The clouds are our own now, and thicken with the weather.
      u.cloudCoverage.value = 0;
      lid.heap.value = 0.35 + 0.65 * w.cloud;
      fill.intensity =
        (p[4] + (q[4] - p[4]) * t) *
          (0.62 + 0.48 * state.night) *
          (1 + 1.5 * gloom * (1 - state.night)) *
          (1 + 1.5 * glow) +
        air.flash * 1.1;
      // After dark the same light becomes the moon.
      if (up > 0.02) {
        light.copy(dir);
        blend(sun.color, 0xff9450, 0xffe6bf, smooth(0.02, 0.5, up));
        sun.intensity = 4.6 * smooth(0.02, 0.22, up);
      } else {
        // Moonlight comes from the moon, and there is more of it when it is full.
        moonAt(time, light);
        const full = 0.5 - 0.5 * Math.cos(moonPhase(time) * 6.283),
          high = smooth(-0.05, 0.2, light.y);
        if (light.y < 0.05) light.set(-0.45, 0.8, 0.5).normalize();
        sun.color.set(0x9db8ee);
        sun.intensity = (0.55 + 0.8 * full * high) * smooth(0.02, -0.12, up);
      }
      sun.intensity *= 1 - 0.9 * gloom;
      light.y = Math.max(light.y, 0.13);
      light.normalize();
      // Shadows cover what the camera is looking at, snapped to stop shimmer.
      const s = sun.shadow.camera,
        r = Math.min(175, Math.max(24, reach));
      const size = Math.pow(2, Math.ceil(Math.log2(r) * 3) / 3);
      if (Math.abs(s.right - size) > 0.01) {
        Object.assign(s, {
          left: -size,
          right: size,
          top: size,
          bottom: -size,
          near: 1,
          far: 720,
        });
        s.updateProjectionMatrix();
      }
      const texel = (size * 2) / 4096;
      basis.lookAt(light, new T.Vector3(), sun.up);
      snapped.copy(focus).applyMatrix4(basis.clone().invert());
      snapped.x = Math.round(snapped.x / texel) * texel;
      snapped.y = Math.round(snapped.y / texel) * texel;
      snapped.applyMatrix4(basis);
      sun.target.position.copy(snapped);
      sun.position.copy(snapped).addScaledVector(light, 360);
      if (Math.abs(m - baked) > 12 || Math.abs(gloom - overcast) > 0.12) {
        baked = m;
        overcast = gloom;
        dome.visible = gloom > 0.02;
        dome.material.opacity = gloom * 0.95;
        dome.material.color.copy(scene.fog.color).multiplyScalar(3.6);
        const old = env;
        env = pmrem.fromScene(envScene, 0, 0.1, 2000);
        old?.dispose();
        state.env = env.texture;
        scene.environment = env.texture;
      }
      scene.environmentIntensity = 0.3 * (1 - 0.3 * gloom) * (1 + 1.3 * glow);
    },
  };
}
