// Render the original Rocketbox bind mesh in a small 2D scanner, without
// allocating a second Three.js renderer alongside the valley.
export async function portrait(canvas, avatar, signal) {
  const name = avatar.replace(/_(b|c|aged)$/, "");
  const b = await (
    await fetch("/assets/people/" + name + ".glb", { signal })
  ).arrayBuffer();
  const length = new DataView(b).getUint32(12, true);
  const g = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, length)));
  function read(id) {
    const a = g.accessors[id],
      v = g.bufferViews[a.bufferView];
    const type = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[
      a.componentType
    ];
    return new type(
      b,
      28 + length + (v.byteOffset || 0) + (a.byteOffset || 0),
      a.count * (a.type === "VEC3" ? 3 : 1),
    );
  }
  const faces = [];
  for (const p of g.meshes[0].primitives) {
    const pos = read(p.attributes.POSITION),
      normal = read(p.attributes.NORMAL),
      idx = read(p.indices);
    const top = g.accessors[p.attributes.POSITION].max[2],
      scale = (230 / top) * 6.8;
    const points = [];
    for (let n = 0; n < pos.length; n += 3) {
      const x = pos[n],
        y = pos[n + 1],
        z = top - pos[n + 2];
      points.push([
        180 + (x * 0.94 - y * 0.342) * scale,
        28 + z * scale,
        x * 0.342 + y * 0.94,
        normal[n + 2] * 0.6 - normal[n + 1] * 0.65 - normal[n] * 0.35,
      ]);
    }
    for (let n = 0; n < idx.length; n += 3) {
      const tri = [points[idx[n]], points[idx[n + 1]], points[idx[n + 2]]];
      if (tri.every((v) => v[1] > 350)) continue;
      faces.push({
        tri,
        d: tri.reduce((a, v) => a + v[2], 0),
        l: tri.reduce((a, v) => a + v[3], 0) / 3,
      });
    }
  }
  const c = canvas.getContext("2d");
  c.clearRect(0, 0, 360, 340);
  c.strokeStyle = "#364954";
  c.lineWidth = 0.5;
  for (const { tri, l } of faces.sort((a, b) => b.d - a.d)) {
    const tone = Math.round(88 + 72 * l);
    c.fillStyle = "rgb(" + tone + "," + (tone + 17) + "," + (tone + 23) + ")";
    c.beginPath();
    for (const [x, y] of tri) c.lineTo(x, y);
    c.closePath();
    c.fill();
    c.stroke();
  }
}
