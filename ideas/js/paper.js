"use strict";
/* ---------- paper in three dimensions ----------
   A very small renderer: flat sheets, two sides and one light.
   It fills in the pixels itself, so it looks the same everywhere. If a device
   is slow it draws a little coarser and keeps up. */
function Paper(face) {
  const flat = face.getContext?.("2d");
  if (!flat) return null;
  const light = [-0.412, 0.726, 0.55];
  let [w, h, ratio] = [0, 0, 2];
  let [W, H] = [0, 0];
  let frame, ink, deep;
  let used = [0, 0, 0, 0]; // the part that was painted last time
  let slow = 0;
  let skin = new Uint8ClampedArray(4);
  let S = 1;
  const rgb = (color) =>
    (color.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);

  function fresh() {
    face.width = W = Math.round(w * ratio);
    face.height = H = Math.round(h * ratio);
    frame = flat.createImageData(W, H);
    ink = new Uint32Array(frame.data.buffer);
    deep = new Float32Array(W * H);
    used = [0, 0, 0, 0];
  }
  function wipe() {
    const [x0, y0, x1, y1] = used;
    for (let y = y0; y < y1; y++) {
      ink.fill(0, y * W + x0, y * W + x1);
      deep.fill(0, y * W + x0, y * W + x1);
    }
  }
  return {
    // The drawing on the white side, a square canvas.
    skin(picture) {
      S = picture.width;
      skin = picture.getContext("2d").getImageData(0, 0, S, S).data;
    },
    size(width, height) {
      if (w === width && h === height) return;
      [w, h] = [width, height];
      fresh();
    },
    detail: () => ratio,
    clear() {
      if (W) flat.clearRect(0, 0, W, H);
    },
    // list: 8 numbers a corner (place, normal, u v), in pixels from the middle.
    draw(list, { outside, distance = 1400, tone = [0.62, 1.06] } = {}) {
      if (!W || !H) return;
      const began = performance.now();
      const before = used;
      wipe();
      let [X0, Y0, X1, Y1] = [W, H, 0, 0];
      const color = rgb(outside);
      for (let i = 0; i < list.length; i += 24) {
        // Which side faces us, and how much light lands on it.
        const [nx, ny, nz] = [list[i + 3], list[i + 4], list[i + 5]];
        const facing =
          -nx * list[i] - ny * list[i + 1] + nz * (distance - list[i + 2]);
        const way = facing > 0 ? 1 : -1;
        const lit = (nx * light[0] + ny * light[1] + nz * light[2]) * way;
        // Thin paper lets a little light through from behind.
        const bright =
          lit > 0
            ? mix(tone[0] + 0.16, tone[1], lit)
            : tone[0] + 0.16 + lit * 0.16;
        const solid = facing > 0;
        const p = [0, 8, 16].map((o) => {
          const m = distance / (distance - list[i + o + 2]);
          return [
            (list[i + o] * m + w / 2) * ratio,
            (h / 2 - list[i + o + 1] * m) * ratio,
            m,
            list[i + o + 6] * S,
            list[i + o + 7] * S,
          ];
        });
        const [a, b, c] = p;
        const area =
          (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
        if (Math.abs(area) < 0.01) continue;
        const top = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5));
        const end = Math.min(H, Math.ceil(Math.max(a[1], b[1], c[1]) - 0.5));
        // Depth and place on the sheet change evenly across a flat piece.
        const across = (k) =>
          ((b[k] - a[k]) * (c[1] - a[1]) - (c[k] - a[k]) * (b[1] - a[1])) /
          area;
        const downward = (k) =>
          ((c[k] - a[k]) * (b[0] - a[0]) - (b[k] - a[k]) * (c[0] - a[0])) /
          area;
        const [mx, my, ux, uy, vx, vy] = [
          across(2),
          downward(2),
          across(3),
          downward(3),
          across(4),
          downward(4),
        ];
        const [r0, g0, b0] = color.map((n) => n * bright);
        const plain =
          (255 << 24) |
          (Math.min(255, b0) << 16) |
          (Math.min(255, g0) << 8) |
          Math.min(255, r0);
        for (let y = top; y < end; y++) {
          const yy = y + 0.5;
          let lo = 1e9;
          let hi = -1e9;
          for (let k = 0; k < 3; k++) {
            const [q, r] = [p[k], p[(k + 1) % 3]];
            if (q[1] <= yy === r[1] <= yy) continue;
            const x = q[0] + ((yy - q[1]) / (r[1] - q[1])) * (r[0] - q[0]);
            if (x < lo) lo = x;
            if (x > hi) hi = x;
          }
          const from = Math.max(0, Math.ceil(lo - 0.5));
          const to = Math.min(W, Math.ceil(hi - 0.5));
          if (from >= to) continue;
          if (from < X0) X0 = from;
          if (to > X1) X1 = to;
          if (y < Y0) Y0 = y;
          if (y >= Y1) Y1 = y + 1;
          const [dx, dy] = [from + 0.5 - a[0], yy - a[1]];
          let m = a[2] + mx * dx + my * dy;
          let u = a[3] + ux * dx + uy * dy;
          let v = a[4] + vx * dx + vy * dy;
          let o = y * W + from;
          for (let x = from; x < to; x++, o++, m += mx, u += ux, v += vx) {
            if (m <= deep[o]) continue;
            deep[o] = m;
            if (solid) {
              ink[o] = plain;
              continue;
            }
            const at =
              ((v < 0 ? 0 : v >= S ? S - 1 : v | 0) * S +
                (u < 0 ? 0 : u >= S ? S - 1 : u | 0)) *
              4;
            const R = skin[at] * bright;
            const G = skin[at + 1] * bright;
            const B = skin[at + 2] * bright;
            ink[o] =
              (255 << 24) |
              ((B > 255 ? 255 : B) << 16) |
              ((G > 255 ? 255 : G) << 8) |
              (R > 255 ? 255 : R);
          }
        }
      }
      used = X1 > X0 ? [X0, Y0, X1, Y1] : [0, 0, 0, 0];
      // Only what changed goes to the screen.
      const [x0, y0] = [
        Math.min(before[2] ? before[0] : W, X0),
        Math.min(before[3] ? before[1] : H, Y0),
      ];
      const [x1, y1] = [Math.max(before[2], X1), Math.max(before[3], Y1)];
      if (x1 > x0 && y1 > y0)
        flat.putImageData(frame, 0, 0, x0, y0, x1 - x0, y1 - y0);
      slow = mix(slow, performance.now() - began, 0.1);
      if (slow > 11 && ratio > 1) {
        ratio = Math.max(1, ratio * 0.75);
        slow = 0;
        fresh();
      }
    },
  };
}
// Turns three corners into the numbers draw() wants.
function corner3(out, i, a, b, c, ua, ub, uc) {
  const [ex, ey, ez] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [fx, fy, fz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let n = [ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx];
  const l = Math.hypot(...n) || 1;
  n = n.map((v) => v / l);
  out.set([...a, ...n, ...ua, ...b, ...n, ...ub, ...c, ...n, ...uc], i);
}
