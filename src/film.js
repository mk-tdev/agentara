// "The Lamplighter's Boat", 1926, silent. Drawn a frame at a time.
import * as T from "three";
const W = 640,
  H = 360,
  scenes = [
    ["card", "THE LAMPLIGHTER'S BOAT", 6],
    ["harbor", null, 16],
    ["card", "Every night he lit the lamp.\nNobody asked him why.", 7],
    ["lamp", null, 15],
    ["card", "Then came the storm.", 5],
    ["storm", null, 18],
    ["card", "“Steer for the light!”", 5],
    ["storm", null, 12],
    ["dawn", null, 18],
    ["card", "THE END", 7],
  ],
  total = scenes.reduce((n, s) => n + s[2], 0);
export function makeFilm() {
  const c = document.createElement("canvas"),
    g = c.getContext("2d");
  c.width = W;
  c.height = H;
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  let last = -1;
  const grey = (v, a = 1) => `rgba(${v},${v * 0.97},${v * 0.9},${a})`;
  function hills(y, s, v) {
    g.fillStyle = grey(v);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8)
      g.lineTo(
        x,
        y - 40 * Math.sin(x * 0.008 + s) - 16 * Math.sin(x * 0.027 + s * 3),
      );
    g.lineTo(W, H);
    g.fill();
  }
  function sea(y, t, rough, v) {
    for (let j = 0; j < 9; j++) {
      const q = y + j * 17;
      g.fillStyle = grey(v - j * 4);
      g.beginPath();
      g.moveTo(0, H);
      for (let x = 0; x <= W; x += 8)
        g.lineTo(
          x,
          q +
            rough *
              (3 + j) *
              Math.sin(x * (0.022 - j * 0.0012) + t * (1.2 + j * 0.13) + j * 2),
        );
      g.lineTo(W, H);
      g.fill();
    }
  }
  function boat(x, y, a, s, light) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(s, s);
    if (light) {
      const q = g.createRadialGradient(22, -22, 0, 22, -22, 70);
      q.addColorStop(0, grey(250, 0.85));
      q.addColorStop(1, grey(250, 0));
      g.fillStyle = q;
      g.fillRect(-60, -100, 170, 170);
    }
    g.fillStyle = grey(22);
    g.beginPath();
    g.moveTo(-42, -6);
    g.quadraticCurveTo(0, 26, 44, -10);
    g.lineTo(-42, -6);
    g.fill();
    // A man at the oars, in a cap.
    g.beginPath();
    g.ellipse(-4, -18, 7, 13, 0.15, 0, 7);
    g.fill();
    g.beginPath();
    g.arc(-2, -36, 6, 0, 7);
    g.fill();
    g.fillRect(-10, -43, 14, 4);
    g.lineWidth = 2;
    g.strokeStyle = grey(22);
    g.beginPath();
    g.moveTo(2, -20);
    g.lineTo(-30 + 9 * Math.sin(a * 40 + x * 0.2), 14);
    g.stroke();
    g.fillRect(20, -30, 2, 24);
    g.restore();
  }
  function tower(x, y, t, on) {
    if (on) {
      const a = Math.sin(t * 0.8) * 0.9;
      g.save();
      g.translate(x, y - 118);
      g.rotate(a);
      const q = g.createLinearGradient(0, 0, -460, 0);
      q.addColorStop(0, grey(255, 0.65));
      q.addColorStop(1, grey(255, 0));
      g.fillStyle = q;
      g.beginPath();
      g.moveTo(0, -3);
      g.lineTo(-460, -62);
      g.lineTo(-460, 62);
      g.lineTo(0, 3);
      g.fill();
      g.restore();
    }
    g.fillStyle = grey(38);
    g.beginPath();
    g.moveTo(x - 19, y);
    g.lineTo(x - 11, y - 106);
    g.lineTo(x + 11, y - 106);
    g.lineTo(x + 19, y);
    g.fill();
    g.fillStyle = grey(on ? 252 : 80);
    g.fillRect(x - 8, y - 126, 16, 19);
    g.fillStyle = grey(30);
    g.beginPath();
    g.moveTo(x - 14, y - 126);
    g.lineTo(x, y - 142);
    g.lineTo(x + 14, y - 126);
    g.fill();
  }
  const shots = {
    card(k, t, text) {
      g.fillStyle = grey(16);
      g.fillRect(0, 0, W, H);
      g.strokeStyle = grey(210);
      g.lineWidth = 2;
      g.strokeRect(38, 34, W - 76, H - 68);
      g.lineWidth = 1;
      g.strokeRect(46, 42, W - 92, H - 84);
      g.fillStyle = grey(235);
      g.textAlign = "center";
      g.font = `italic ${text.length > 24 ? 28 : 38}px Georgia, serif`;
      const lines = text.split("\n");
      lines.forEach((l, i) =>
        g.fillText(l, W / 2, H / 2 + 10 + (i - (lines.length - 1) / 2) * 42),
      );
    },
    harbor(k, t) {
      g.fillStyle = grey(196);
      g.fillRect(0, 0, W, H);
      g.fillStyle = grey(236);
      g.beginPath();
      g.arc(470, 96 + k * 50, 28, 0, 7);
      g.fill();
      hills(220, 1.2, 128);
      hills(248, 3.1, 92);
      sea(238, t, 0.5, 120);
      tower(560, 262, t, false);
      boat(
        120 + k * 300,
        272 + Math.sin(t * 1.4) * 3,
        Math.sin(t * 1.1) * 0.05,
        1,
        false,
      );
    },
    lamp(k, t) {
      g.fillStyle = grey(40);
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = grey(200, 0.3 + 0.5 * Math.abs(Math.sin(t + i)));
        g.fillRect((i * 97) % W, (i * 53) % 190, 1.6, 1.6);
      }
      hills(240, 3.1, 26);
      sea(250, t, 0.5, 52);
      tower(320, 280, t, k > 0.3);
    },
    storm(k, t) {
      const flash = Math.sin(t * 1.9) > 0.988 ? 70 : 0;
      g.fillStyle = grey(52 + flash);
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = grey(34 + i * 5 + flash, 0.8);
        g.beginPath();
        g.ellipse(
          ((i * 130 + t * 24) % (W + 260)) - 130,
          40 + (i % 3) * 22,
          130,
          34,
          0,
          0,
          7,
        );
        g.fill();
      }
      tower(585, 272, t, true);
      sea(226, t * 1.7, 2.6, 74);
      const y = 262 + 22 * Math.sin(t * 1.7);
      boat(150 + k * 260, y, 0.34 * Math.cos(t * 1.7), 1.1, true);
      g.strokeStyle = grey(210, 0.35);
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = (i * 71 + t * 330) % (W + 60),
          q = (i * 43 + t * 560) % H;
        g.moveTo(x, q);
        g.lineTo(x + 7, q + 17);
      }
      g.stroke();
    },
    dawn(k, t) {
      const s = g.createLinearGradient(0, 0, 0, 240);
      s.addColorStop(0, grey(150 + k * 40));
      s.addColorStop(1, grey(236));
      g.fillStyle = s;
      g.fillRect(0, 0, W, H);
      g.fillStyle = grey(255);
      g.beginPath();
      g.arc(250, 236 - k * 80, 34, 0, 7);
      g.fill();
      hills(232, 5, 150);
      sea(240, t, 0.4, 158);
      tower(560, 268, t, false);
      boat(
        330 + k * 130,
        276 + 2 * Math.sin(t),
        0.03 * Math.sin(t),
        1.1,
        false,
      );
      g.strokeStyle = grey(60);
      g.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const x = 130 + i * 44 + k * 60,
          y = 90 + (i % 2) * 22,
          f = 6 * Math.sin(t * 5 + i);
        g.beginPath();
        g.moveTo(x - 10, y - f);
        g.lineTo(x, y);
        g.lineTo(x + 10, y - f);
        g.stroke();
      }
    },
  };
  return {
    map,
    // How bright the picture is, for the light it throws on the audience.
    update(t) {
      const n = Math.floor(t * 12);
      if (n === last) return;
      last = n;
      let at = t % total,
        i = 0;
      while (at > scenes[i][2]) at -= scenes[i++][2];
      const [kind, text, long] = scenes[i];
      g.save();
      // It never quite sits still in the gate.
      g.translate(Math.sin(n * 7.1) * 0.8, Math.sin(n * 3.3) * 1.1);
      shots[kind](at / long, t, text);
      g.restore();
      const cut = Math.min(1, at / 0.5, (long - at) / 0.5);
      if (cut < 1) {
        g.fillStyle = `rgba(6,6,5,${1 - Math.max(0, cut)})`;
        g.fillRect(0, 0, W, H);
      }
      const edge = g.createRadialGradient(W / 2, H / 2, 130, W / 2, H / 2, 390);
      edge.addColorStop(0, "rgba(0,0,0,0)");
      edge.addColorStop(1, "rgba(0,0,0,.72)");
      g.fillStyle = edge;
      g.fillRect(0, 0, W, H);
      for (let j = 0; j < 9; j++) {
        g.fillStyle =
          Math.random() < 0.5 ? "rgba(255,255,240,.5)" : "rgba(0,0,0,.5)";
        g.fillRect(
          Math.random() * W,
          Math.random() * H,
          1 + Math.random() * 2,
          1 + Math.random() * 3,
        );
      }
      if (n % 9 < 6) {
        g.fillStyle = "rgba(255,255,240,.13)";
        g.fillRect((Math.floor(n / 40) * 137) % W, 0, 1, H);
      }
      map.needsUpdate = true;
    },
  };
}
