// Warning boards in the woods and by the water: a yellow diamond with a picture,
// and a plate below that says what to do about it.
import * as T from "three";
import { Kit } from "./kit.js";
import { paint } from "./assets.js";
import { height } from "./terrain.js";
import { warnings } from "./town.js";
const PI = Math.PI,
  size = 256,
  words = {
    bear: ["BEAR COUNTRY", "Keep 50 m away", "Never feed them"],
    deer: ["DEER CROSSING", "Walk quietly", "Dogs on a lead"],
    deep: ["DEEP WATER", "Steep drop-off", "Never dive alone"],
    ice: ["THIN ICE", "Winter only", "Stay on the rink"],
    rocks: ["FALLING ROCKS", "Do not stop", "below the cliff"],
    edge: ["STEEP DROP", "Stay back", "from the edge"],
  };
// Silhouettes on a field 200 wide, centered on zero.
const blob = (g, points) => {
  g.beginPath();
  const n = points.length,
    mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  g.moveTo(...mid(points[n - 1], points[0]));
  points.forEach((p, i) =>
    g.quadraticCurveTo(...p, ...mid(p, points[(i + 1) % n])),
  );
  g.fill();
};
const pictures = {
  bear(g) {
    blob(g, [
      [-78, -8],
      [-70, -36],
      [-30, -44],
      [14, -52],
      [34, -46],
      [52, -50],
      [58, -60],
      [66, -48],
      [84, -32],
      [94, -18],
      [88, -10],
      [66, -10],
      [52, 6],
      [50, 40],
      [58, 50],
      [30, 50],
      [28, 14],
      [0, 14],
      [-24, 12],
      [-34, 26],
      [-28, 50],
      [-56, 50],
      [-58, 24],
      [-74, 14],
    ]);
  },
  deer(g) {
    blob(g, [
      [-64, -6],
      [-58, -24],
      [-20, -26],
      [14, -28],
      [34, -56],
      [42, -66],
      [66, -58],
      [70, -50],
      [50, -46],
      [40, -16],
      [30, 2],
      [-10, 2],
      [-44, 4],
    ]);
    g.lineWidth = 8;
    g.lineCap = g.lineJoin = "round";
    for (const l of [
      [
        [24, -4],
        [44, 16],
        [34, 36],
      ],
      [
        [18, -2],
        [22, 26],
        [44, 40],
      ],
      [
        [-50, -4],
        [-62, 20],
        [-82, 38],
      ],
      [
        [-42, 0],
        [-40, 24],
        [-58, 46],
      ],
    ]) {
      g.beginPath();
      l.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
      g.stroke();
    }
    g.lineWidth = 5;
    for (const l of [
      [
        [44, -62],
        [38, -84],
        [50, -96],
      ],
      [
        [39, -80],
        [24, -90],
      ],
      [
        [50, -62],
        [58, -82],
        [70, -88],
      ],
    ]) {
      g.beginPath();
      l.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
      g.stroke();
    }
  },
  waves(g, y) {
    g.lineWidth = 9;
    g.lineCap = "round";
    for (const v of [y, y + 22]) {
      g.beginPath();
      for (let x = -62; x <= 62; x += 4)
        g.lineTo(x, v + Math.sin((x / 31) * PI) * 6);
      g.stroke();
    }
  },
  deep(g) {
    g.beginPath();
    g.arc(18, -24, 13, 0, 7);
    g.fill();
    g.lineWidth = 13;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-46, 2);
    g.lineTo(-10, -8);
    g.lineTo(-18, -48);
    g.stroke();
    pictures.waves(g, 22);
  },
  ice(g) {
    g.beginPath();
    g.arc(0, -58, 12, 0, 7);
    g.fill();
    g.lineWidth = 13;
    g.lineCap = "round";
    for (const l of [
      [
        [0, -40],
        [0, -4],
      ],
      [
        [0, -36],
        [-30, -56],
      ],
      [
        [0, -36],
        [30, -56],
      ],
    ]) {
      g.beginPath();
      g.moveTo(...l[0]);
      g.lineTo(...l[1]);
      g.stroke();
    }
    g.lineWidth = 8;
    g.beginPath();
    [
      [-78, 4],
      [-34, 4],
      [-22, 20],
      [-10, 6],
      [6, 22],
      [18, 4],
      [78, 4],
    ].forEach((p) => g.lineTo(...p));
    g.stroke();
    pictures.waves(g, 36);
  },
  rocks(g) {
    g.beginPath();
    [
      [-70, -62],
      [-34, -62],
      [-22, -20],
      [-4, 4],
      [2, 50],
      [-70, 50],
    ].forEach((p) => g.lineTo(...p));
    g.fill();
    for (const [x, y, r] of [
      [4, -42, 12],
      [26, -10, 15],
      [48, 34, 17],
      [18, 40, 9],
    ]) {
      g.beginPath();
      for (let i = 0; i < 6; i++)
        g.lineTo(
          x + Math.cos(i * 1.05 + x) * r,
          y + Math.sin(i * 1.05 + x) * r * 0.9,
        );
      g.fill();
    }
  },
  edge(g) {
    g.beginPath();
    [
      [-76, 8],
      [6, 8],
      [16, 26],
      [10, 54],
      [-76, 54],
    ].forEach((p) => g.lineTo(...p));
    g.fill();
    g.beginPath();
    g.arc(30, -52, 12, 0, 7);
    g.fill();
    g.lineWidth = 12;
    g.lineCap = "round";
    for (const l of [
      [
        [22, -36],
        [4, -14],
      ],
      [
        [4, -14],
        [20, 0],
      ],
      [
        [4, -14],
        [-20, -4],
      ],
      [
        [20, -32],
        [48, -22],
      ],
      [
        [20, -32],
        [2, -50],
      ],
    ]) {
      g.beginPath();
      g.moveTo(...l[0]);
      g.lineTo(...l[1]);
      g.stroke();
    }
  },
};
export function makeSigns(scene, materials) {
  const kinds = Object.keys(words),
    map = paint(size * kinds.length, size * 1.5, (g) => {
      kinds.forEach((k, i) => {
        g.save();
        g.translate(i * size, 0);
        g.fillStyle = "#f2bd18";
        g.fillRect(0, 0, size, size * 1.5);
        g.fillStyle = g.strokeStyle = "#16130c";
        g.save();
        g.translate(size / 2, size / 2);
        g.scale(0.8, 0.8);
        // The board hangs by a corner, so its picture is painted askew.
        g.rotate(PI / 4);
        pictures[k](g);
        g.restore();
        g.lineWidth = 9;
        g.strokeRect(13, 13, size - 26, size - 26);
        g.fillStyle = "#f4f1e6";
        g.fillRect(0, size, size, size / 2);
        g.fillStyle = "#16130c";
        g.textAlign = "center";
        const [head, ...rest] = words[k];
        g.font = '800 28px "Overpass Variable", Arial, sans-serif';
        g.fillText(head, size / 2, size + 40, size - 20);
        g.font = '600 24px "Overpass Variable", Arial, sans-serif';
        rest.forEach((l, j) =>
          g.fillText(l, size / 2, size + 74 + j * 30, size - 20),
        );
        g.restore();
      });
    }),
    face = new T.MeshStandardMaterial({
      map,
      roughness: 0.6,
      color: 0xc4c4c4,
      envMapIntensity: 0.5,
    }),
    kit = new Kit();
  for (const [k, x, z, a] of warnings) {
    const i = kinds.indexOf(k),
      y = height(x, z),
      part = (w, h, v0, v1) => {
        const g = new T.PlaneGeometry(w, h),
          uv = g.attributes.uv;
        for (let j = 0; j < 4; j++)
          uv.setXY(
            j,
            (i + uv.getX(j)) / kinds.length,
            v0 + uv.getY(j) * (v1 - v0),
          );
        const m = new T.Mesh(g, face);
        m.receiveShadow = true;
        return m;
      };
    kit.place(x, y, z, a);
    kit.pole("beam", 0.055, 2.75, 0, 1.05, -0.075, 0xa1886c);
    kit.box("trim", 0.6, 0.6, 0.02, 0, 1.98, 0, 0x9a9a94, 0, 0, PI / 4);
    kit.box("trim", 0.62, 0.3, 0.02, 0, 1.33, 0, 0x9a9a94);
    const group = new T.Group(),
      board = part(0.59, 0.59, 1 / 3, 1),
      plate = part(0.61, 0.29, 0, 1 / 3);
    board.position.set(0, 1.98, 0.013);
    board.rotation.z = PI / 4;
    plate.position.set(0, 1.33, 0.013);
    group.add(board, plate);
    group.position.set(x, y, z);
    group.rotation.y = a;
    scene.add(group);
  }
  scene.add(kit.build(materials));
}
