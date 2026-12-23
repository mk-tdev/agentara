// Places to stop: the hot spring, a tent and its lantern, an easel, a book.
import * as T from "three";
import { Kit } from "./kit.js";
import { paint } from "./assets.js";
import { pool, snag } from "./town.js";
import { height, warmLevel } from "./terrain.js";
import { random } from "./nature.js";
import { painting } from "./wonders.js";
import { watercolor } from "./watercolor.js";
import { books } from "./library.js";
import { cue } from "./sound.js";
const PI = Math.PI,
  damp = T.MathUtils.damp;
const puff = () =>
  paint(128, 128, (g) => {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = 30 * Math.sqrt(i / 26),
        x = 64 + Math.cos(a) * r,
        y = 64 + Math.sin(a) * r,
        s = 18 + (i % 5) * 4,
        q = g.createRadialGradient(x, y, 0, x, y, s);
      q.addColorStop(0, "rgba(255,255,255,.13)");
      q.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = q;
      g.fillRect(0, 0, 128, 128);
    }
  });
export function makeRetreats(scene, materials) {
  const rand = random(451),
    mats = {
      ...materials,
      rock: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
      canvas: new T.MeshStandardMaterial({
        color: 0xc8a05a,
        roughness: 0.95,
        side: T.DoubleSide,
        emissive: 0xffa040,
        emissiveIntensity: 0,
      }),
    };
  // ------------------------------------------------------------ hot spring
  const kit = new Kit(),
    y0 = height(pool.x + pool.r + 1.6, pool.z);
  const boulder = (x, z, s, up = 0.2) => {
    const g = new T.SphereGeometry(1, 22, 15),
      p = g.attributes.position,
      k = rand() * 40;
    for (let i = 0; i < p.count; i++) {
      const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)],
        n =
          1 +
          0.16 * Math.sin(a * 2.3 + k) * Math.cos(c * 2.9 + k) +
          0.1 * Math.sin(b * 5 + a * 3 + k * 2) +
          0.05 * Math.sin(c * 9 + b * 7 + k);
      p.setXYZ(i, a * n * s * 1.15, b * n * s * 0.62, c * n * s);
    }
    g.computeVertexNormals();
    const v = 0.2 + rand() * 0.1;
    kit.add(
      "rock",
      g,
      x,
      y0 + s * up - 0.12,
      z,
      0,
      rand() * 6,
      0,
      new T.Color(v, v * 0.93, v * 0.82),
    );
  };
  kit.place(0, 0, 0);
  const gate = Math.atan2(28.7 - pool.x, -177.4 - pool.z);
  for (let i = 0; i < 27; i++) {
    const a = (i / 27) * 2 * PI + rand() * 0.08,
      off = Math.abs(Math.atan2(Math.sin(a - gate), Math.cos(a - gate)));
    // Two flat stones to step in over, on the side of the path.
    boulder(
      pool.x + Math.sin(a) * (pool.r + 0.12),
      pool.z + Math.cos(a) * (pool.r + 0.12),
      off < 0.3 ? 0.33 : 0.42 + rand() * 0.26,
      off < 0.3 ? 0 : 0.22,
    );
  }
  for (let i = 0; i < 9; i++) {
    const a = 0.6 + rand() * 2.6;
    boulder(
      pool.x + Math.sin(a) * (4.2 + rand() * 1.4),
      pool.z + Math.cos(a) * (4.2 + rand() * 1.4),
      0.25 + rand() * 0.5,
    );
  }
  // A lantern on a post, and a rail with towels.
  const [lx, lz] = [pool.x - 2.2, pool.z - 3.5],
    ly = height(lx, lz);
  kit.pole("beam", 0.06, 2, lx, ly + 0.9, lz, 0x6b4a30);
  kit.box("beam", 0.4, 0.05, 0.05, lx + 0.17, ly + 1.86, lz, 0x6b4a30);
  kit.box("lamp", 0.13, 0.19, 0.13, lx + 0.32, ly + 1.67, lz, 0xffd9a0);
  kit.box("metal", 0.17, 0.03, 0.17, lx + 0.32, ly + 1.78, lz, 0x33302c);
  const [tx, tz] = [pool.x - 4.6, pool.z - 2.3],
    ty = height(tx, tz);
  kit.place(tx, ty, tz, 1.1);
  for (const s of [-0.6, 0.6])
    kit.pole("beam", 0.045, 1.1, s, 0.5, 0, 0x7b5c40);
  kit.pole("beam", 0.035, 1.4, 0, 1.0, 0, 0x8a6a48, 0, PI / 2);
  for (const [u, c] of [
    [-0.3, 0xe8e0cc],
    [0.25, 0x9fb7b4],
  ])
    kit.box("cloth", 0.4, 0.62, 0.05, u, 0.74, 0, c);
  // The owl's tree: broken off long ago, silver with weather.
  const sy = height(snag.x, snag.z);
  kit.place(0, 0, 0);
  const limb = (points, r0, r1) => {
    const curve = new T.CatmullRomCurve3(
        points.map((p) => new T.Vector3(...p)),
      ),
      g = new T.TubeGeometry(curve, 22, 1, 10),
      p = g.attributes.position,
      c = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      const k = Math.floor(i / 11) / 22,
        r =
          (r0 + (r1 - r0) * k) * (1 + 0.14 * Math.sin((i % 11) * 1.9 + k * 9));
      curve.getPointAt(k, c);
      p.setXYZ(
        i,
        c.x + (p.getX(i) - c.x) * r,
        c.y + (p.getY(i) - c.y) * r,
        c.z + (p.getZ(i) - c.z) * r,
      );
    }
    g.computeVertexNormals();
    kit.add("beam", g, snag.x, sy, snag.z, 0, 0, 0, 0xa39c90);
  };
  limb(
    [
      [0, -0.3, 0],
      [0.05, 1.6, 0.04],
      [-0.06, 3.2, -0.05],
      [0.06, 4.7, 0.02],
    ],
    0.27,
    0.07,
  );
  limb(
    [
      [0, 2.3, 0],
      [0.45, 2.75, 0.13],
      [0.85, 3.02, 0.26],
      [1.5, 3.1, 0.42],
    ],
    0.085,
    0.03,
  );
  limb(
    [
      [0, 3.2, 0],
      [-0.5, 3.7, -0.2],
      [-0.8, 4.3, -0.25],
    ],
    0.07,
    0.015,
  );
  limb(
    [
      [0, 1.5, 0],
      [-0.3, 1.8, 0.35],
      [-0.42, 2.1, 0.5],
    ],
    0.06,
    0.018,
  );
  const built = kit.build(mats);
  scene.add(built);
  const wet = {
    time: { value: 0 },
    who: { value: new T.Vector4(0, 0, 0, 0) },
    sky: { value: new T.Color() },
    deep: { value: new T.Color() },
    sun: { value: new T.Vector3(0, 1, 0) },
    shine: { value: 0 },
  };
  const water = new T.Mesh(
    new T.CircleGeometry(pool.r + 0.35, 64).rotateX(-PI / 2),
    new T.ShaderMaterial({
      uniforms: wet,
      transparent: true,
      vertexShader:
        "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}",
      fragmentShader: `varying vec3 w;uniform float time,shine;uniform vec4 who;uniform vec3 sky,deep,sun;
float wave(vec2 p){float r=length(p-who.xy);
 // The spring wells up on one side; whoever is in it makes rings of their own.
 float s=length(p-vec2(${(pool.x + 0.9).toFixed(1)},${(pool.z + 1.1).toFixed(1)}));
 return .5*sin(p.x*5.+time*.9)*sin(p.y*4.3-time*.8)+.8*sin(s*10.-time*4.2)*exp(-s*.95)+who.z*1.5*sin(r*13.-time*6.)*exp(-r*1.15);}
void main(){vec2 e=vec2(.03,0.);
 vec3 n=normalize(vec3(-(wave(w.xz+e)-wave(w.xz-e))*.42,1.,-(wave(w.xz+e.yx)-wave(w.xz-e.yx))*.42));
 vec3 v=normalize(cameraPosition-w);float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);
 float d=length(w.xz-vec2(${pool.x.toFixed(1)},${pool.z.toFixed(1)}))/${pool.r.toFixed(1)};
 vec3 c=mix(deep,sky*vec3(1.02,1.05,1.05),f);
 c+=shine*vec3(1.,.93,.8)*pow(max(dot(reflect(-sun,n),v),0.),240.)*2.;
 gl_FragColor=vec4(c,mix(mix(.72,.42,smoothstep(.55,1.05,d)),.96,f));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
    }),
  );
  water.position.set(pool.x, warmLevel, pool.z);
  water.renderOrder = 2;
  scene.add(water);
  const S = 44,
    steam = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        uniforms: {
          map: { value: puff() },
          much: { value: 0.4 },
          tint: { value: new T.Color() },
          time: wet.time,
        },
        transparent: true,
        depthWrite: false,
        vertexShader: `uniform float time;varying vec2 q;varying float a;
void main(){q=uv;float k=float(gl_InstanceID),id=fract(k*.618),life=fract(time*(.075+id*.04)+id*7.3);
 float an=k*2.4,r=${(pool.r - 0.3).toFixed(1)}*sqrt(fract(k*.377));
 vec3 c=vec3(cos(an)*r+life*life*1.7*sin(k),.1+life*(2.1+id),sin(an)*r-life*.9);
 a=smoothstep(0.,.2,life)*pow(1.-life,1.4);
 float s=(.75+id*.7)*(1.+life*1.9),t=time*.12*(id-.5)+k;
 vec2 p=mat2(cos(t),sin(t),-sin(t),cos(t))*position.xy*s;
 vec4 m=viewMatrix*modelMatrix*vec4(c,1.);m.xy+=p;
 // Step aside for a face pushed right into it.
 a*=smoothstep(.4,2.4,-m.z);gl_Position=projectionMatrix*m;}`,
        fragmentShader:
          "uniform sampler2D map;uniform float much;uniform vec3 tint;varying vec2 q;varying float a;void main(){gl_FragColor=vec4(tint,texture2D(map,q).a*a*much);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
      }),
      S,
    );
  steam.position.copy(water.position);
  steam.frustumCulled = false;
  steam.renderOrder = 6;
  scene.add(steam);
  // ------------------------------------------------------------ the tent
  const tent = new T.Group(),
    L = 2.3,
    half = 0.86,
    ridge = 1.24;
  {
    const k = new Kit();
    k.place(0, 0, 0);
    // Two sloping sheets that sag a little between the pegs.
    for (const s of [-1, 1]) {
      const g = new T.PlaneGeometry(1, 1, 12, 14),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) * L,
          v = p.getY(i) + 0.5,
          sag = Math.sin(v * PI) * (0.045 + 0.03 * Math.cos((u / L) * 2 * PI)),
          dip = 0.05 * Math.sin((p.getX(i) + 0.5) * PI) * v;
        p.setXYZ(
          i,
          s * (half * (1 - v) - sag * 0.8),
          ridge * v - sag * 0.6 - dip,
          u,
        );
      }
      g.computeVertexNormals();
      k.add("canvas", g);
      for (const z of [-L / 2, L / 2]) {
        const line = new T.LineCurve3(
          new T.Vector3(0, ridge, z),
          new T.Vector3(0, 0.02, z + Math.sign(z) * 1.0),
        );
        k.add(
          "cloth",
          new T.TubeGeometry(line, 1, 0.006, 4),
          0,
          0,
          0,
          0,
          0,
          0,
          0xd9cdb0,
        );
        k.pole("beam", 0.022, ridge + 0.08, 0, ridge / 2, z, 0xb98a5e);
        k.pole(
          "beam",
          0.018,
          0.2,
          s * (half + 0.05),
          0.04,
          z * 0.94,
          0x8a6a48,
          0,
          s * 0.5,
        );
      }
      // The door, tied back.
      const flap = new T.BufferGeometry();
      flap.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            0,
            ridge,
            L / 2,
            s * half,
            0,
            L / 2,
            s * half * 0.62,
            0.02,
            L / 2 + 0.16,
          ],
          3,
        ),
      );
      flap.setAttribute(
        "uv",
        new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2),
      );
      flap.computeVertexNormals();
      k.add("canvas", flap);
    }
    const back = new T.BufferGeometry();
    back.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [0, ridge, -L / 2, -half, 0, -L / 2, half, 0, -L / 2],
        3,
      ),
    );
    back.setAttribute(
      "uv",
      new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2),
    );
    back.computeVertexNormals();
    k.add("canvas", back);
    k.box("cloth", half * 1.8, 0.03, L * 0.98, 0, 0.03, 0, 0x56604a);
    k.box("cloth", 0.72, 0.06, 1.9, 0, 0.07, -0.05, 0x3f5f78);
    k.box("cloth", 0.5, 0.09, 0.3, 0, 0.12, -0.85, 0xd8cfb8);
    // The lantern stands outside the door, on a flat stone.
    k.ball("rock", 0.15, 0.95, 0.0, 1.5, 0x8d8a82, 2);
    k.pole("metal", 0.062, 0.05, 0.95, 0.16, 1.5, 0x34302a, 0, 0, 0.062, 14);
    k.pole("metal", 0.05, 0.035, 0.95, 0.345, 1.5, 0x34302a, 0, 0, 0.03, 14);
    tent.add(k.build(mats));
  }
  const wick = new T.Mesh(
    new T.CylinderGeometry(0.045, 0.045, 0.14, 14),
    new T.MeshBasicMaterial({ color: 0xffb35c }),
  );
  wick.position.set(0.95, 0.255, 1.5);
  tent.add(wick);
  tent.visible = false;
  scene.add(tent);
  // One light for whichever lantern is nearest, or for a torch under water.
  const lamp = new T.PointLight(0xffa552, 0, 9, 1.6);
  scene.add(lamp);
  let pitched = null,
    rise = 1;
  // ------------------------------------------------------------ the easel
  const easel = new T.Group(),
    board = new T.Mesh(
      new T.PlaneGeometry(0.7, 0.49),
      new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }),
    ),
    brush = new T.Group();
  {
    const k = new Kit();
    k.place(0, 0, 0);
    const leg = (a, b) =>
      k.add(
        "timber",
        new T.TubeGeometry(
          new T.LineCurve3(new T.Vector3(...a), new T.Vector3(...b)),
          1,
          0.016,
          7,
        ),
        0,
        0,
        0,
        0,
        0,
        0,
        0xc59a6f,
      );
    leg([0, 1.78, -0.12], [-0.42, 0, 0.12]);
    leg([0, 1.78, -0.12], [0.42, 0, 0.12]);
    leg([0, 1.7, -0.13], [0, 0, -0.62]);
    k.box("timber", 0.76, 0.03, 0.09, 0, 0.985, 0.035, 0xc59a6f, -0.12);
    k.box("timber", 0.74, 0.53, 0.018, 0, 1.262, -0.03, 0xa97f56, -0.12);
    // A box of colors on the ledge.
    k.box("timber", 0.24, 0.03, 0.1, 0.18, 1.01, 0.1, 0x6b4a30);
    [0x8b2f22, 0xd9a52c, 0x2f5f8f, 0x4f7a45, 0x6b4630, 0x23314a].forEach(
      (c, i) =>
        k.box("trim", 0.028, 0.008, 0.06, 0.09 + i * 0.036, 1.028, 0.1, c),
    );
    easel.add(k.build(mats));
    const b = new Kit();
    b.place(0, 0, 0);
    b.pole("timber", 0.0045, 0.2, 0, 0, 0.1, 0x7a3a24, PI / 2);
    b.pole("cloth", 0.007, 0.03, 0, 0, -0.014, 0x3a2a1c, -PI / 2, 0, 0.001, 8);
    brush.add(b.build(mats));
  }
  board.position.set(0, 1.265, -0.017);
  board.rotation.x = -0.12;
  easel.add(board);
  easel.visible = brush.visible = false;
  scene.add(easel, brush);
  let work = null,
    touch = null;
  const tip = new T.Vector3(),
    hands = [null, new T.Vector3()],
    elbow = new T.Vector3();
  // --------------------------------------------------------------- a book
  const book = new T.Group(),
    jacket = new T.MeshStandardMaterial({
      color: 0x31596b,
      roughness: 0.75,
      side: T.DoubleSide,
    }),
    leafed = new T.MeshStandardMaterial({
      roughness: 0.95,
      side: T.DoubleSide,
      map: paint(128, 180, (g) => {
        g.fillStyle = "#f3ecd8";
        g.fillRect(0, 0, 128, 180);
        g.fillStyle = "rgba(60,50,40,.55)";
        for (let i = 0; i < 17; i++)
          g.fillRect(16, 20 + i * 8.6, i % 6 === 5 ? 50 : 96, 2);
      }),
    }),
    sheets = [];
  for (const s of [-1, 1]) {
    const cover = new T.Mesh(
        new T.PlaneGeometry(0.135, 0.195)
          .rotateX(-PI / 2)
          .translate(s * 0.0675, 0, 0),
        jacket,
      ),
      g = new T.PlaneGeometry(0.127, 0.185, 8, 1).rotateX(-PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) + 0.0635) / 0.127;
      p.setXYZ(
        i,
        s * (s > 0 ? u : 1 - u) * 0.127,
        0.006 + 0.017 * Math.sin((s > 0 ? u : 1 - u) * PI) ** 0.7,
        p.getZ(i),
      );
    }
    g.computeVertexNormals();
    const page = new T.Mesh(g, leafed),
      side = new T.Group();
    side.rotation.z = s * 0.2;
    side.add(cover, page);
    book.add(side);
    cover.castShadow = true;
  }
  const flying = new T.Mesh(
    new T.PlaneGeometry(0.127, 0.185, 6, 1)
      .rotateX(-PI / 2)
      .translate(0.0635, 0.012, 0),
    leafed,
  );
  book.add(flying);
  sheets.push(flying);
  book.visible = false;
  scene.add(book);
  let turning = 0,
    open = 0;
  const grips = [new T.Vector3(), new T.Vector3()],
    v = new T.Vector3();
  let wells = 2;
  return {
    lamp,
    tent,
    get canvasDone() {
      return work?.url;
    },
    // Taken when the easel goes up, from the painter's own eyes.
    begin(id, view) {
      work = { id, art: watercolor(view), url: null, saved: false };
      const map = new T.CanvasTexture(work.art.canvas);
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      board.material.map?.dispose();
      board.material.map = map;
      board.material.needsUpdate = true;
    },
    get id() {
      return work?.id;
    },
    // The painter's hand, following the brush around the paper.
    draw(q, s, t) {
      if (!work || !easel.visible) return null;
      const k = Math.min(1, s.easel.t / (painting - 1.5)),
        at = touch || { x: 0.5, y: 0.2 },
        dab = k < 1 ? Math.sin(t * 7) * 0.012 : 0.24;
      easel.updateMatrixWorld(true);
      board.localToWorld(
        tip.set(
          (at.x - 0.5) * 0.7 + Math.sin(t * 5) * 0.02,
          (0.5 - at.y) * 0.49,
          0.012 + Math.max(0, dab),
        ),
      );
      brush.position.copy(tip);
      brush.rotation.set(-0.45, easel.rotation.y - 0.35, 0, "YXZ");
      brush.visible = k < 1;
      brush.updateMatrixWorld(true);
      brush.localToWorld(hands[1].set(0, 0, 0.13));
      const a = q.root.rotation.y;
      elbow.set(-Math.cos(a) * 0.6, -1, Math.sin(a) * 0.6);
      return { hands, elbows: elbow };
    },
    turn: () => (turning = 1),
    // Held in both hands, at reading distance.
    read(q, s) {
      open = 1;
      jacket.color.set(books[s.book]?.color ?? 0x31596b);
      const lying = s.people[50].pose === "sleep";
      q.bones.Head.getWorldPosition(v);
      const a = q.root.rotation.y,
        fx = Math.sin(a),
        fz = Math.cos(a);
      if (lying) {
        // Above the chest. Heads and feet swap which way is forward.
        q.bones.Spine1.getWorldPosition(tip);
        const ux = tip.x - v.x,
          uz = tip.z - v.z,
          l = Math.hypot(ux, uz) || 1;
        book.position.set(
          v.x + (ux / l) * 0.3,
          v.y + 0.34,
          v.z + (uz / l) * 0.3,
        );
        book.rotation.set(PI * 0.78, Math.atan2(-ux, -uz) + PI, 0, "YXZ");
      } else {
        book.position.set(v.x + fx * 0.33, v.y - 0.3, v.z + fz * 0.33);
        book.rotation.set(-0.75, a + PI, 0, "YXZ");
        book.rotation.set(0.75, a + PI, 0, "YXZ");
      }
      book.updateMatrixWorld(true);
      for (const i of [0, 1])
        book.localToWorld(grips[i].set(i ? 0.12 : -0.12, -0.005, 0.03));
      // Whichever hand is on that side takes it.
      q.bones.L_UpperArm.getWorldPosition(tip);
      const swap = tip.distanceTo(grips[0]) > tip.distanceTo(grips[1]);
      elbow.set(0, -1, 0);
      return { hands: swap ? [grips[1], grips[0]] : grips, elbows: elbow };
    },
    paged: () => cue("page", book.position.x, book.position.z),
    update(
      t,
      dt,
      {
        s,
        camera,
        night,
        sun,
        light,
        fog,
        winter,
        me,
        speed,
        diving,
        torch,
        soak,
      },
    ) {
      wet.time.value = t;
      const near = camera.position.distanceTo(water.position);
      water.visible = steam.visible = near < 230;
      wet.sky.value
        .copy(fog)
        .lerp(new T.Color(0.32, 0.5, 0.78), 0.35 * (1 - night));
      wet.deep.value.setRGB(0.05, 0.25, 0.26).multiplyScalar(1 - night * 0.86);
      wet.sun.value.copy(sun);
      wet.shine.value = light.intensity * 0.35;
      const stir = soak ? 0.12 + Math.min(0.6, speed) : 0;
      wet.who.value.set(me.x, me.z, damp(wet.who.value.z, stir, 2, dt), 0);
      // Cold air makes more of it.
      steam.material.uniforms.much.value = 0.34 + 0.22 * night + 0.34 * winter;
      steam.material.uniforms.tint.value
        .copy(fog)
        .multiplyScalar(1.15)
        .addScalar(0.05 + 0.12 * night);
      if (near < 24 && (wells -= dt) < 0) {
        wells = 0.8 + Math.random() * 2.6;
        cue("simmer", pool.x + 0.9, pool.z + 1.1);
      }
      // The tent goes up in a couple of seconds, poles first.
      const c = s.tent;
      if (c) {
        const fresh = !pitched || pitched.x !== c.x || pitched.z !== c.z;
        if (fresh) {
          tent.position.set(c.x, height(c.x, c.z) + 0.01, c.z);
          tent.rotation.y = c.a;
          rise = pitched === undefined ? 1 : 0;
          if (!rise) cue("pitch", c.x, c.z);
        }
        rise = Math.min(1, rise + dt / 1.6);
        const e = 1 - (1 - rise) ** 3;
        tent.scale.set(0.35 + 0.65 * e, Math.max(0.03, e), 0.6 + 0.4 * e);
      } else if (pitched) cue("pitch", pitched.x, pitched.z, 0.7);
      pitched = c || null;
      tent.visible = !!c;
      const lit = c ? night : 0,
        flick = 0.93 + 0.07 * Math.sin(t * 9) * Math.sin(t * 5.3);
      wick.material.color
        .setRGB(1.6 * lit + 0.35, 0.95 * lit + 0.3, 0.42 * lit + 0.2)
        .multiplyScalar(flick);
      mats.canvas.emissiveIntensity = lit * 0.16 * flick;
      // Whichever flame is close enough to matter.
      if (diving) {
        lamp.color.set(0xe8f4ff);
        lamp.position.copy(torch);
        lamp.distance = 13;
        lamp.intensity = 13 * T.MathUtils.smoothstep(night, 0.25, 0.7);
      } else {
        const nearTent = c && camera.position.distanceTo(tent.position) < 60;
        lamp.color.set(0xffa552);
        lamp.distance = 9;
        if (nearTent) tent.localToWorld(lamp.position.set(0.95, 0.42, 1.6));
        else lamp.position.set(pool.x - 1.86, y0 + 1.6, pool.z - 3.4);
        lamp.intensity = night * flick * (nearTent ? 7 : near < 60 ? 8 : 0);
      }
      const e = s.easel;
      easel.visible = !!e;
      if (e) {
        easel.position.set(e.x, height(e.x, e.z), e.z);
        easel.rotation.y = e.a;
        if (work?.id === e.id) {
          const p = work.art.to(Math.min(1, e.t / (painting - 1.5)));
          touch = p;
          if (p.fresh) {
            board.material.map.needsUpdate = true;
            if ((work.quiet = (work.quiet || 0) - dt) < 0) {
              work.quiet = 0.55 + Math.random() * 0.7;
              cue("brush", e.x, e.z);
            }
          }
          if (e.t >= painting && !work.url) work.url = work.art.finish();
        }
      } else {
        brush.visible = false;
        if (work && !work.url) work = null;
      }
      book.visible = open > 0;
      open = 0;
      turning = Math.max(0, turning - dt * 1.9);
      flying.visible = turning > 0;
      flying.rotation.z = (1 - turning) * PI;
    },
  };
}
