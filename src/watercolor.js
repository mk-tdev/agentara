// Turns a view of the valley into a watercolor, and lays it down a wash at a
// time so that you can watch it come.
import { random } from "./nature.js";
const W = 560,
  H = 392;
const sheet = (w = W, h = H) =>
  Object.assign(document.createElement("canvas"), { width: w, height: h });
// Kuwahara: each point takes the calmest of the four patches around it, which
// flattens detail into pools of color with crisp edges.
function pools(data, w, h, r) {
  const n = (w + 1) * (h + 1),
    sum = [0, 1, 2, 3, 4].map(() => new Float64Array(n));
  for (let y = 0; y < h; y++) {
    const row = [0, 0, 0, 0, 0];
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        [a, b, c] = [data[i], data[i + 1], data[i + 2]],
        l = 0.3 * a + 0.59 * b + 0.11 * c;
      [a, b, c, l, l * l].forEach((v, k) => {
        row[k] += v;
        sum[k][(y + 1) * (w + 1) + x + 1] =
          sum[k][y * (w + 1) + x + 1] + row[k];
      });
    }
  }
  const out = new Uint8ClampedArray(data.length),
    box = (s, x0, y0, x1, y1) =>
      s[y1 * (w + 1) + x1] -
      s[y0 * (w + 1) + x1] -
      s[y1 * (w + 1) + x0] +
      s[y0 * (w + 1) + x0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let best = Infinity,
        pick = null;
      for (const [u, v] of [
        [-r, -r],
        [0, -r],
        [-r, 0],
        [0, 0],
      ]) {
        const x0 = Math.max(0, x + u),
          y0 = Math.max(0, y + v),
          x1 = Math.min(w, x + u + r + 1),
          y1 = Math.min(h, y + v + r + 1),
          c = (x1 - x0) * (y1 - y0);
        if (c <= 0) continue;
        const l = box(sum[3], x0, y0, x1, y1) / c,
          spread = box(sum[4], x0, y0, x1, y1) / c - l * l;
        if (spread < best) {
          best = spread;
          pick = [x0, y0, x1, y1, c];
        }
      }
      const [x0, y0, x1, y1, c] = pick,
        i = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) out[i + k] = box(sum[k], x0, y0, x1, y1) / c;
      out[i + 3] = 255;
    }
  return out;
}
// Smooth noise for paper and for uneven pigment.
function grain(seed, cell) {
  const r = random(seed),
    gw = Math.ceil(W / cell) + 2,
    g = Array.from({ length: gw * (Math.ceil(H / cell) + 2) }, r);
  return (x, y) => {
    const u = x / cell,
      v = y / cell,
      i = Math.floor(u),
      j = Math.floor(v),
      f = u - i,
      e = v - j,
      s = f * f * (3 - 2 * f),
      t = e * e * (3 - 2 * e),
      a = g[j * gw + i],
      b = g[j * gw + i + 1],
      c = g[(j + 1) * gw + i],
      d = g[(j + 1) * gw + i + 1];
    return a + (b - a) * s + (c - a) * t + (a - b - c + d) * s * t;
  };
}
function render(src, r, wash) {
  const c = sheet(),
    g = c.getContext("2d", { willReadFrequently: true });
  g.filter = wash ? "blur(5px)" : "blur(.6px)";
  // Fill the sheet from the middle of the view.
  const k = Math.max(W / src.width, H / src.height),
    w = src.width * k,
    h = src.height * k;
  g.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
  g.filter = "none";
  const img = g.getImageData(0, 0, W, H),
    flat = pools(img.data, W, H, r),
    tooth = grain(5, 2.2),
    bloom = grain(9, 38),
    fine = grain(13, 11),
    lum = (i) => 0.3 * flat[i] + 0.59 * flat[i + 1] + 0.11 * flat[i + 2];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4,
        l = lum(i) / 255;
      // Pigment gathers where one wash meets another.
      const edge =
          x > 1 && y > 1 && x < W - 2 && y < H - 2
            ? Math.abs(lum(i + 8) - lum(i - 8)) +
              Math.abs(lum(i + W * 8) - lum(i - W * 8))
            : 0,
        dark = wash ? 0 : Math.min(0.3, edge / 420),
        wet = 0.83 + 0.24 * bloom(x, y) + 0.1 * fine(x, y),
        paper = 0.94 + 0.09 * tooth(x, y),
        // Thin paint: white of the paper through everything.
        thin = wash ? 0.52 : 0.86;
      for (let q = 0; q < 3; q++) {
        const white = [250, 246, 236][q],
          v = flat[i + q] / 255,
          rich = l + (v - l) * 1.42,
          tone = Math.pow(Math.max(0, rich), 0.72) * 1.03;
        let ink = 1 - (1 - tone) * thin * wet;
        ink *= 1 - dark;
        img.data[i + q] = white * Math.min(1, ink) * paper;
      }
      img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  return c;
}
export function watercolor(src) {
  const wash = render(src, 9, true),
    fine = render(src, 4, false),
    out = sheet(),
    g = out.getContext("2d"),
    r = random(src.width + (Date.now() % 9973)),
    bare = () => {
      g.fillStyle = "#faf6ec";
      g.fillRect(0, 0, W, H);
    };
  bare();
  const pw = g.createPattern(wash, "no-repeat"),
    pf = g.createPattern(fine, "no-repeat"),
    strokes = [];
  // Broad washes from the sky down, then smaller touches, roughly the same way.
  const lay = (n, size, pattern, alpha) => {
    for (let i = 0; i < n; i++) {
      const y = ((i + r() * n * 0.16) / n) * (H + 30) - 10;
      strokes.push({
        x: 14 + r() * (W - 28),
        y,
        l: size * (1.6 + r() * 2.2),
        w: size * (0.55 + r() * 0.5),
        a: (r() - 0.5) * 0.7,
        pattern,
        alpha,
      });
    }
  };
  lay(110, 46, pw, 0.55);
  lay(330, 23, pf, 0.7);
  lay(520, 12, pf, 0.9);
  let done = 0;
  const margin = () => {
    // The ragged white border left by the tape.
    g.globalAlpha = 1;
    g.strokeStyle = "#faf6ec";
    g.lineWidth = 22;
    g.strokeRect(0, 0, W, H);
    g.lineWidth = 3;
    for (let i = 0; i < 150; i++) {
      const s = r() * 4,
        k = r(),
        x = s < 1 ? k * W : s < 2 ? W - 11 : s < 3 ? k * W : 11,
        y = s < 1 ? 11 : s < 2 ? k * H : s < 3 ? H - 11 : k * H;
      g.fillStyle = "#faf6ec";
      g.beginPath();
      g.ellipse(
        x,
        y,
        2 + r() * 5,
        1 + r() * 2.4,
        s < 1 || (s >= 2 && s < 3) ? 0 : PI / 2,
        0,
        7,
      );
      g.fill();
    }
  };
  const PI = Math.PI;
  return {
    canvas: out,
    // Paint up to fraction `k`. Returns where the brush is, 0–1 each way, and
    // whether it has just taken a new stroke.
    to(k) {
      const n = Math.min(strokes.length, Math.floor(k * strokes.length)),
        fresh = n > done;
      for (; done < n; done++) {
        const s = strokes[done];
        g.save();
        g.globalAlpha = s.alpha;
        g.fillStyle = s.pattern;
        g.beginPath();
        // A soft lozenge with a dry, uneven edge.
        const m = 16;
        for (let i = 0; i <= m; i++) {
          const a = (i / m) * 2 * PI,
            q = 0.82 + r() * 0.3,
            u = Math.cos(a) * s.l * 0.5 * q,
            v = Math.sin(a) * s.w * 0.5 * q;
          g.lineTo(
            s.x + u * Math.cos(s.a) - v * Math.sin(s.a),
            s.y + u * Math.sin(s.a) + v * Math.cos(s.a),
          );
        }
        g.fill();
        g.restore();
      }
      if (fresh && done === strokes.length) {
        g.globalAlpha = 0.9;
        g.drawImage(fine, 0, 0);
        margin();
      }
      const at = strokes[Math.max(0, done - 1)];
      return { x: at.x / W, y: at.y / H, fresh };
    },
    finish() {
      this.to(1);
      return out.toDataURL("image/jpeg", 0.9);
    },
  };
}
