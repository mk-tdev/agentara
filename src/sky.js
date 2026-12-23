import * as T from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { smooth } from "./terrain.js";
// Minutes since midnight: [fog color, ambient sky, ambient ground, ambient strength]
const keys = [
  [0, 0x101b2e, 0x5a76a8, 0x1d2230, 0.55],
  [300, 0x131f33, 0x5a76a8, 0x1d2230, 0.55],
  [375, 0x9a8c98, 0x93a4c8, 0x4a4038, 0.7],
  [430, 0xd9c3ae, 0xc3d2ea, 0x6a5b48, 0.85],
  [560, 0xb9cddd, 0xcfe2f6, 0x77705a, 0.95],
  [960, 0xb6ccdf, 0xcfe2f6, 0x77705a, 0.95],
  [1080, 0xdcbf9f, 0xc9cfe2, 0x7a6248, 0.85],
  [1150, 0xb98a7c, 0x9b9cc4, 0x5a463c, 0.7],
  [1215, 0x34405c, 0x6b80b0, 0x272a36, 0.58],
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
  const dusk = { value: 0 };
  sky.material.onBeforeCompile = (s) => {
    s.uniforms.dusk = dusk;
    s.fragmentShader = s.fragmentShader
      .replace("void main()", "uniform float dusk;\nvoid main()")
      .replace(
        "gl_FragColor = vec4( texColor, 1.0 );",
        "float hz=pow(1.-clamp(direction.y,0.,1.),3.);gl_FragColor=vec4(texColor+dusk*mix(vec3(.006,.012,.034),vec3(.03,.046,.085),hz),1.);",
      );
  };
  sky.layers.enable(1);
  scene.add(sky);
  const stars = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      size: 1.7,
      sizeAttenuation: false,
      transparent: true,
      fog: false,
      depthWrite: false,
      color: 0xdfe8ff,
    }),
  );
  const pos = [];
  for (let i = 0; i < 1500; i++) {
    const a = i * 2.39996,
      y = 0.05 + 0.95 * ((i * 0.618034) % 1),
      r = Math.sqrt(1 - y * y);
    pos.push(1800 * r * Math.cos(a), 1800 * y, 1800 * r * Math.sin(a));
  }
  stars.geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  scene.add(stars);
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
  envScene.add(envSky);
  let env = null,
    baked = -999;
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
          high * 0.92 + (day < 0 || day > 1 ? -0.05 : 0),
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
      stars.material.opacity = state.night ** 2;
      stars.visible = state.night > 0.02;
      const j = keys.findIndex((k) => k[0] > m),
        p = keys[j - 1],
        q = keys[j],
        t = (m - p[0]) / (q[0] - p[0]);
      blend(scene.fog.color, p[1], q[1], t);
      blend(fill.color, p[2], q[2], t);
      blend(fill.groundColor, p[3], q[3], t);
      fill.intensity = (p[4] + (q[4] - p[4]) * t) * (0.4 + 0.7 * state.night);
      // After dark the same light becomes the moon.
      if (up > 0.02) {
        light.copy(dir);
        blend(sun.color, 0xff9a55, 0xfff1de, smooth(0.02, 0.42, up));
        sun.intensity = 4.6 * smooth(0.02, 0.22, up);
      } else {
        light.set(-0.45, 0.8, 0.5).normalize();
        sun.color.set(0x9db8ee);
        sun.intensity = 1.15 * smooth(0.02, -0.12, up);
      }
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
      if (Math.abs(m - baked) > 12) {
        baked = m;
        const old = env;
        env = pmrem.fromScene(envScene, 0, 0.1, 2000);
        old?.dispose();
        state.env = env.texture;
        scene.environment = env.texture;
        scene.environmentIntensity = 0.3;
      }
    },
  };
}
