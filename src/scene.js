import { interior } from "./interiors.js";
import { doors, line, outsideAngle } from "./rooms.js";
import { spots, distance } from "./map.js";
import * as T from "three";
import { makeTown } from "./art.js";
import { person } from "./people.js";
import { districts, coast } from "./town.js";
import { profiles, visitorId } from "./map.js";
const clamp = T.MathUtils.clamp;
export function start(world) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.25, 650);
  scene.background = new T.Color(0xffecd3);
  scene.fog = new T.FogExp2(0xffedda, 0.001);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  const canvas = renderer.domElement;
  document.getElementById("world").append(canvas);
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const sky = new T.HemisphereLight(0xfff7ef, 0xffdbbd, 1.58);
  const sun = new T.DirectionalLight(0xffecd3, 2.37);
  sun.position.set(-71, 102, 38);
  sun.target.position.set(-12, 0, -12);
  scene.add(sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -86,
    right: 86,
    top: 86,
    bottom: -86,
    near: 0.1,
    far: 240,
  });
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.normalBias = 0.027;
  sun.shadow.bias = -0.0002;
  sun.shadow.radius = 2.4;
  scene.add(sun, sky);

  const models = Array.from({ length: visitorId + 1 }, (_, i) => person(i));
  // Render matching portraits using the same rigs and lighting.
  renderer.setSize(180, 180);
  const portraitCamera = new T.PerspectiveCamera(29, 1, 0.1, 12);
  world.avatars = models.map(({ root }, i) => {
    scene.add(root);
    scene.background = new T.Color(
      [0xf3ba71, 0xa6d4e9, 0xffbca4, 0x7adebb][i % 4],
    );
    portraitCamera.position.set(0.86, 1.7, 2.72);
    portraitCamera.lookAt(0, i === 1 ? 1.45 : 1.36, 0);
    renderer.render(scene, portraitCamera);
    scene.remove(root);
    return canvas.toDataURL();
  });
  scene.background = new T.Color(0xfce7ca);
  const animate = makeTown(scene);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.needsUpdate = true;
  world.anchors = models.map(() => new T.Vector3());
  const marks = models.map(({ root }, i) => {
    scene.add(root);
    const circle = new T.Mesh(
      new T.RingGeometry(0.515, 0.58, 52),
      new T.MeshBasicMaterial({
        color: i === visitorId ? 0xffffff : 0x55ffbf,
        side: T.DoubleSide,
      }),
    );
    circle.rotation.x = -Math.PI / 2;
    circle.position.y = 0.04;
    root.add(circle);
    const el = document.createElement(i < visitorId ? "button" : "span");
    el.className = "name";
    el.textContent = profiles[i]?.name || "You";
    el.onclick = () => {
      if (i < visitorId) world.pick(i);
    };
    document.getElementById("world").append(el);
    return { circle, el, screen: new T.Vector3() };
  });
  const ray = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function point(e) {
    ray.setFromCamera(
      {
        x: (e.clientX / innerWidth) * 2 - 1,
        y: 1 - (e.clientY / innerHeight) * 2,
      },
      camera,
    );
    return ray.ray.intersectPlane(floor, new T.Vector3());
  }
  const areaLabels = districts.map(([name, k, x, z]) => {
    const el = document.createElement("button");
    el.className = "area";
    el.hidden = true;
    el.textContent = name;
    el.onclick = () => world.district(k);
    document.getElementById("world").append(el);
    return { el, anchor: new T.Vector3(x, 3, z) };
  });
  const skyDome = new T.Mesh(
    new T.SphereGeometry(490, 40, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 v;void main(){
    float y=normalize(v).y;
    gl_FragColor=vec4(mix(vec3(1.,.9,.74),vec3(.14,.58,.94),smoothstep(-.06,.62,y)),1.);
    #include <colorspace_fragment>
    }`,
    }),
  );
  scene.add(skyDome);
  const portals = doors.map((k) => {
    const el = document.createElement("button");
    el.hidden = true;
    el.className = "doorPin";
    el.onclick = () => world.visitDoor(k);
    document.getElementById("world").append(el);
    const [x, z] = spots[k];
    return { k, el, anchor: new T.Vector3(x, 2.49, z) };
  });
  camera.near = 0.055;
  const center = new T.Vector3(),
    target = new T.Vector3();
  const pi = Math.PI,
    turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const keys = new Set();
  const previousEye = new T.Vector3(),
    nextEye = new T.Vector3();
  let eyeSample = 0,
    eyeDuration = 100;
  let range = 0,
    dist = 0,
    yaw = 0,
    pitch = 0.77,
    walkPitch = -0.1,
    heading = 0,
    fov = 70,
    last = 0,
    t = 0,
    hover = -1,
    drag = null,
    room = null,
    preview = null,
    firstFrame = true,
    clock = 0,
    lookTime = 0,
    oldChat = null,
    stride = 0,
    panRoom = null;
  const pointers = new Map();
  const overview = () =>
    camera.aspect < 0.9
      ? Math.min(580, 221 / camera.aspect)
      : Math.max(176, 285 / camera.aspect);
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    renderer.setPixelRatio(
      Math.min(
        2,
        devicePixelRatio,
        Math.sqrt(2600000 / (innerWidth * innerHeight)),
      ),
    );
    renderer.setSize(innerWidth, innerHeight);
    if (range === 0) resetMap();
    else if (room && !world.eye) range = roomRange();
  }
  function resetMap() {
    preview = null;
    world.eye = false;
    world.follow = null;
    range = 0;
    target.set(camera.aspect < 0.9 ? -26 : -16, 1, -7);
    yaw = camera.aspect < 0.9 ? -0.54 : 0.49;
    pitch = camera.aspect < 0.9 ? 1.2 : 0.77;
  }
  world.home = resetMap;
  world.focus = (i) => {
    preview = null;
    world.follow = i;
    if (i !== visitorId) world.eye = false;
    range = i === visitorId ? 13 : 16;
    pitch = 0.68;
  };
  world.first = () => {
    world.focus(visitorId);
    world.eye = true;
    fov = 70;
    walkPitch = -0.105;
    lookTime = 0;
    const p = world.state.people[visitorId];
    heading = p.room ? 0 : Math.atan2(p.pos[0] + 1, p.pos[1] - 0.3);
  };
  world.toggleEye = () => {
    if (world.eye) {
      world.eye = false;
      yaw = heading;
      world.focus(visitorId);
    } else world.first();
  };
  world.goto = ([x, z]) => {
    preview = null;
    world.follow = null;
    world.eye = false;
    target.set(clamp(x, -69, 49), 1, clamp(z, -62, 46));
    range = 31;
    yaw = 0;
    pitch = 0.64;
  };
  function roomRange() {
    return Math.max(23, 26 / camera.aspect);
  }
  world.roomCenter = ([x, z]) => {
    if (room) {
      untrack();
      target.set(x, 1, z);
      range = 10;
    }
  };
  world.peek = (k) => {
    preview = k;
    world.eye = false;
    world.follow = null;
    target.set(0, 1, 0);
    range = roomRange();
    yaw = 0;
    pitch = 0.89;
  };
  world.relative = ([x, z]) => {
    const a = world.eye ? heading : yaw;
    return [
      Math.cos(a) * x + Math.sin(a) * z,
      -Math.sin(a) * x + Math.cos(a) * z,
    ];
  };
  world.zoom = (factor, mouse) => {
    if (world.eye) {
      fov = clamp(fov / factor, 39, 90);
      return;
    }
    const old = range || overview();
    range = clamp(
      old / factor,
      room ? 4.6 : 3.5,
      room ? roomRange() * 1.5 : overview(),
    );
    if (!room && mouse && world.follow == null) {
      const hit = point(mouse);
      if (hit && hit.distanceTo(camera.position) < dist * 2) {
        const k = 1 - range / old;
        target.x = clamp(target.x + (hit.x - target.x) * k, -69, 49);
        target.z = clamp(target.z + (hit.z - target.z) * k, -62, 46);
      }
    }
  };
  function rotate(dx, dy) {
    if (world.eye) {
      heading -= dx;
      walkPitch = clamp(walkPitch - dy, -1.36, 1.31);
      lookTime = performance.now();
    } else {
      yaw -= dx;
      pitch = clamp(pitch + dy, 0.11, 1.535);
      if (!range) range = overview();
    }
  }
  world.rotate = rotate;
  world.heading = () => (world.eye ? heading : yaw);
  const untrack = () => {
    panRoom = room?.key || null;
    preview = panRoom;
    world.follow = null;
    world.unfollow?.();
  };
  function pan(dx, dy) {
    if (world.eye) return;
    if (world.follow != null) untrack();
    const [u, v] = world.relative([dx, dy / Math.max(0.32, Math.sin(pitch))]);
    const scale = (0.61 * dist) / innerHeight;
    target.x = clamp(target.x - u * scale, room ? -5 : -69, room ? 5 : 48);
    target.z = clamp(target.z - v * scale, room ? -4 : -62, room ? 4 : 46);
  }
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("keydown", (e) => {
    if (e.target.matches("input,textarea") || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (
      [
        "q",
        "r",
        "arrowleft",
        "arrowright",
        "arrowup",
        "arrowdown",
        "+",
        "=",
        "-",
        "w",
        "s",
        "a",
        "d",
      ].includes(k)
    ) {
      keys.add(k);
      e.preventDefault();
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    e.preventDefault();
    if (e.shiftKey) rotate((e.deltaX || e.deltaY) * 0.003, 0);
    else
      world.zoom(
        Math.exp(-clamp(e.deltaY, -220, 220) * (e.ctrlKey ? 0.012 : 0.0027)),
        e,
      );
  };
  function hit(e) {
    let selected = -1,
      best = Infinity;
    marks.slice(0, visitorId).forEach(({ screen }, i) => {
      const v = Math.hypot((screen.x - e.clientX) * 1.68, screen.y - e.clientY);
      if (v < screen.z && v < best) {
        best = v;
        selected = i;
      }
    });
    return selected;
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    drag = {
      x: e.clientX,
      y: e.clientY,
      moved: pointers.size > 1,
      rotate: e.shiftKey || e.button === 2 || world.eye,
    };
  };
  canvas.onpointermove = (e) => {
    if (!drag) {
      hover = hit(e);
      canvas.style.cursor =
        hover >= 0 ? "pointer" : world.eye ? "crosshair" : "grab";
      return;
    }
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    pointers.set(e.pointerId, e);
    if (pointers.size >= 2) {
      const other = [...pointers.values()].find(
        (p) => p.pointerId !== e.pointerId,
      );
      const a = prev.clientX - other.clientX,
        b = prev.clientY - other.clientY,
        c = e.clientX - other.clientX,
        d = e.clientY - other.clientY;
      world.zoom(Math.hypot(c, d) / Math.max(1, Math.hypot(a, b)));
      rotate(
        turn(Math.atan2(b, a), Math.atan2(d, c)),
        (e.clientY - prev.clientY) * 0.003,
      );
      drag.moved = true;
      return;
    }
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4)
      return;
    drag.moved = true;
    hover = -1;
    const dx = e.clientX - prev.clientX,
      dy = e.clientY - prev.clientY;
    if (drag.rotate) rotate(dx * 0.005, dy * 0.004);
    else pan(dx, dy);
  };
  canvas.onpointercancel = () => {
    pointers.clear();
    drag = null;
  };
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size) return;
    const click = drag && !drag.moved && e.button === 0;
    drag = null;
    if (!click) return;
    const i = hit(e);
    if (i >= 0) return world.pick(i);
    const p = point(e);
    if (!p || p.distanceTo(camera.position) > dist * 4 + 50) return;
    const pos = [p.x, p.z];
    const v = world.state.people[visitorId];
    if (world.eye && !line(v.room, v.pos, pos)) return;
    if (!room && world.overview && !world.state.inside) {
      world.goto(pos);
      world.unfollow();
      return;
    }
    world.ground(pos, !room);
  };
  const vec = new T.Vector3();
  function place(el, anchor) {
    vec.copy(anchor).project(camera);
    el.hidden =
      vec.z > 1 || vec.z < -1 || Math.abs(vec.x) > 1 || Math.abs(vec.y) > 1;
    if (!el.hidden)
      el.style.transform =
        "translate(" +
        ((vec.x + 1) * innerWidth) / 2 +
        "px," +
        ((1 - vec.y) * innerHeight) / 2 +
        "px) translate(-50%,-100%)";
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const s = world.state;
    if (!s) return;
    const dt = Math.min((now - last) / 1000, 0.09);
    last = now;
    clock += dt;
    t += dt * s.speed;
    const v = s.people[visitorId];
    const tracking = world.follow != null ? s.people[world.follow] : null;
    const key = world.eye ? v.room : tracking ? tracking.room : preview;
    const changed = (room?.key || null) !== (key || null);
    if (changed) {
      room?.dispose();
      room = key ? { ...interior(key), key } : null;
      for (const { root } of models) (room?.scene || scene).add(root);
      renderer.shadowMap.needsUpdate = true;
      if (world.eye) {
        heading = key ? 0 : outsideAngle(world.displayRoom) + pi;
        walkPitch = -0.13;
        lookTime = 0;
      }
      if (room) {
        yaw = 0;
        pitch = 0.89;
        range = roomRange();
        target.set(0, 1, 0);
      } else if (tracking) range = 15;
    }
    world.displayRoom = key || null;
    const down = (k) => Number(keys.has(k));
    if (!document.activeElement?.matches("input,textarea")) {
      const horizontal =
        down("r") - down("q") + down("arrowright") - down("arrowleft");
      const vertical = down("arrowdown") - down("arrowup");
      if (horizontal || vertical)
        rotate(horizontal * dt * 1.88, vertical * dt * 1.3);
      const zoom = down("+") + down("=") - down("-");
      if (zoom) world.zoom(Math.exp(dt * 1.8 * zoom));
      if (!s.inside && ["a", "s", "w", "d"].some((k) => keys.has(k)))
        pan(
          (down("a") - down("d")) * dt * 520,
          (down("w") - down("s")) * dt * 520,
        );
    }
    const blend = firstFrame || changed ? 1 : 1 - Math.exp(-dt * 8);
    firstFrame = false;
    if (tracking) {
      const [x, z] = tracking.pos;
      if (room && !world.eye && range >= 16) target.set(0, 1, 0);
      else target.set(x, 1, z);
    }
    if (world.eye) {
      if (s.chat != null && oldChat !== s.chat) {
        const q = s.people[s.chat];
        const pos = world.anchors[s.chat];
        heading = Math.atan2(v.pos[0] - pos.x, v.pos[1] - pos.z);
        walkPitch =
          q.pose === "sleep"
            ? -0.36
            : !q.pose || ["run", "serve", "lift"].includes(q.pose)
              ? -0.08
              : -0.19;
      } else if (v.trip && v.moving && now - lookTime > 1500) {
        heading += turn(heading, v.angle + pi) * (1 - Math.exp(-dt * 6));
      }
      stride += ((v.moving ? 1 : 0) - stride) * blend;
      const bounce = matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : Math.sin(clock * 11) * stride * 0.026;
      // Interpolate the server's discrete position samples for a smooth eye-level walk.
      if (changed || dist > 0 || center.distanceTo(target) > 1) {
        previousEye.copy(target);
        nextEye.copy(target);
        eyeSample = now;
      } else if (!target.equals(nextEye)) {
        previousEye.copy(center);
        nextEye.copy(target);
        eyeDuration = clamp(now - eyeSample, 45, 105);
        eyeSample = now;
      }
      center.lerpVectors(
        previousEye,
        nextEye,
        Math.min(1, (now - eyeSample) / eyeDuration),
      );
      camera.position.set(center.x, 1.61 + bounce, center.z);
      camera.rotation.set(walkPitch, heading, 0, "YXZ");
      camera.fov = fov;
      dist = 0;
    } else {
      dist += ((range || overview()) - dist) * blend;
      if (dist < 3.4) dist = range || overview();
      center.lerp(target, blend);
      camera.position.set(
        center.x + dist * Math.cos(pitch) * Math.sin(yaw),
        center.y + dist * Math.sin(pitch),
        center.z + dist * Math.cos(pitch) * Math.cos(yaw),
      );
      camera.lookAt(center);
      camera.fov = 34;
    }
    oldChat = s.chat;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    scene.fog.density = world.eye ? 0.006 : 0.13 / Math.max(14, dist);
    world.overview = !world.eye && !room && dist > 78;
    world.camera = [center.x, center.z];
    document.body.classList.toggle("overlooking", world.overview);
    document.body.classList.toggle("eyes", world.eye);
    for (const { el, anchor } of areaLabels) {
      el.hidden = !world.overview || s.chat != null;
      if (!el.hidden) place(el, anchor);
    }
    for (const { el, anchor, k } of portals) {
      const delta = distance(world.camera, spots[k]);
      el.hidden =
        !!room ||
        s.chat != null ||
        dist > 58 ||
        delta > (world.eye ? 8 : dist * 0.53) ||
        (world.eye && (!line(null, v.pos, spots[k]) || delta < 1.4));
      if (!el.hidden) {
        const count = s.people
          .slice(0, visitorId)
          .filter((p) => p.room === k).length;
        const text = spots[k][2] + (count ? " · " + count : "");
        if (el.textContent !== text) el.textContent = text;
        place(el, anchor);
      }
    }
    const focus = world.follow ?? world.selected;
    if (focus != null && !room && !world.eye && dist < 60) {
      const [x, z] = s.people[focus].pos;
      scene.userData.cutaway
        .set(x, 1, z)
        .applyMatrix4(camera.matrixWorldInverse)
        .multiplyScalar(-1);
    } else scene.userData.cutaway.set(0, 0, -900);
    const labels = [];
    models.forEach(({ root, body, animate }, i) => {
      const p = s.people[i],
        mark = marks[i];
      mark.el.hidden = true;
      mark.screen.z = 0;
      root.visible =
        (i !== visitorId || (s.inside && !world.eye)) &&
        p.room === world.displayRoom;
      if (!root.visible) {
        mark.skip = true;
        return;
      }
      vec.set(p.pos[0], 0, p.pos[1]);
      root.position.lerp(
        vec,
        mark.skip || root.position.distanceTo(vec) > 1
          ? 1
          : 1 - Math.exp(-dt * 19),
      );
      if (mark.skip || p.pose) root.rotation.y = p.angle;
      mark.skip = false;
      root.rotation.y +=
        turn(root.rotation.y, p.angle) * (1 - Math.exp(-dt * 12));
      animate(
        dt * (i === visitorId ? 1 : s.speed),
        p.moving,
        t,
        s.chat === i && world.speaking,
        p.pose,
        p.room,
        s.chat === i ? v.pos : null,
      );
      const show =
        world.selected === i ||
        hover === i ||
        i === visitorId ||
        world.labels ||
        s.chat === i ||
        (room && i !== visitorId);
      mark.circle.visible = show && !world.eye && !p.pose;
      body.localToWorld(vec.set(0, 1, 0));
      world.anchors[i].copy(vec);
      vec.project(camera);
      if (
        vec.z > 1 ||
        vec.z < -1 ||
        Math.abs(vec.x) > 1.1 ||
        Math.abs(vec.y) > 1.2
      )
        return;
      if (world.eye && !room && !line(p.room, v.pos, p.pos)) return;
      const size =
        innerHeight /
        (Math.max(0.6, root.position.distanceTo(camera.position)) *
          2 *
          Math.tan((camera.fov * pi) / 360));
      mark.screen.set(
        (vec.x + 1) * innerWidth * 0.5,
        (1 - vec.y) * innerHeight * 0.5,
        Math.max(14, size),
      );
      if (show) {
        vec.copy(world.anchors[i]);
        vec.y += p.pose === "sleep" ? 1.14 : 1.22;
        vec.project(camera);
        const x = ((vec.x + 1) * innerWidth) / 2;
        let y = ((1 - vec.y) * innerHeight) / 2;
        const height = innerWidth < 580 ? 26 : 32;
        while (
          labels.some(
            ([u, w]) =>
              Math.abs(x - u) < (innerWidth < 580 ? 70 : 104) &&
              Math.abs(y - w) < height,
          )
        )
          y -= height;
        labels.push([x, y]);
        mark.el.hidden = false;
        mark.el.style.transform =
          "translate(" + x + "px," + y + "px) translate(-50%,-100%)";
      }
    });
    if (room) room.update(world.eye, camera, t);
    else animate(t);
    renderer.render(room?.scene || scene, camera);
  }
  requestAnimationFrame(frame);
}
