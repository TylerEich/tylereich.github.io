"use strict";
/* ---------- a sheet that folds into a plane ----------
   A very small renderer: one square of paper, two sides and one light. It fills
   in the pixels itself, so it looks the same everywhere. The paper bends as it
   folds, the way a real one does, and it throws a soft shadow on the page.
   Every crease in a dart starts at the nose, so the sheet is made of thin wedges
   that all meet there. */
function Paper(face) {
  const RAD = Math.PI / 180;
  // Where each wedge begins and ends, in degrees from the middle. The corner of
  // the sheet is at 26.565, and 11.25, 22.5 and 45 are the creases.
  const WEDGES = [
    [0, 3, 7, 11.25],
    [11.25, 15, 19, 22.5],
    [22.5, 24.5, 26.565, 30, 33.75],
    [33.75, 38, 42, 45],
    [45, 48, 52, 56.25],
    [56.25, 60, 64, 67.5],
    [67.5, 71, 75, 78.75],
    [78.75, 82.5, 86, 90],
  ];
  const CREASES = [0, 11.25, 22.5, 45, 90];
  const RINGS = 9;
  const REACH = 1600; // how far away the eye is
  const SUN = [-0.36, 0.5, 0.7875];
  const points = []; // which side, the angle, how far out, and its wedge
  const faces = []; // three points each, and which way round they go
  const rims = []; // edges that can end up on the outline, and a point inside
  for (const side of [1, -1])
    for (const wedge of WEDGES)
      wedge.forEach((deg, i) => {
        const max = Math.min(
          0.5 / Math.sin(deg * RAD),
          1 / Math.cos(deg * RAD),
        );
        const back = RINGS + 1;
        for (let k = 0; k <= RINGS; k++) {
          const n = points.length;
          const mid = (wedge[0] + wedge.at(-1)) / 2;
          points.push({ side, deg, r: (max * k) / RINGS, mid });
          if (!k) continue;
          if (i) {
            faces.push(
              [n - 1, n, n - back, side],
              [n - back, n - back - 1, n - 1, side],
            );
            if (CREASES.includes(deg)) rims.push([n - 1, n, n - back, side]);
          }
          if (CREASES.includes(deg) && i < wedge.length - 1)
            rims.push([n - 1, n, n + back, -side]);
          if (i && k === RINGS) rims.push([n, n - back, n - 1, side]);
        }
      });

  /* Bends whatever lies past the crease at `deg` by an angle. `curl` is how much
     the far end hangs behind while the rest is already on its way. */
  function bend([x, y, z], deg, by, curl, wide) {
    const [s, c] = [Math.sin(deg * RAD), Math.cos(deg * RAD)];
    const along = x * s - y * c;
    const d = x * c + y * s;
    const k = curl / wide;
    const end = by - k * d;
    let [out, up] = [d * Math.cos(by), d * Math.sin(by)];
    if (Math.abs(k * d) > 1e-4) {
      out = (Math.sin(by) - Math.sin(end)) / k;
      up = (Math.cos(end) - Math.cos(by)) / k;
    }
    out -= Math.sin(end) * z;
    up += Math.cos(end) * z;
    return [along * s + out * c, -along * c + out * s, up];
  }
  // `folds` has the two sides apart, because hands do one and then the other.
  function fold(side, mid, x, y, W, { first, second, keel, wing }) {
    const i = side > 0 ? 0 : 1;
    const curl = (a) => Math.sin(clamp(a / Math.PI) * Math.PI) * 0.95;
    const thick = W * 0.006; // folded paper lies on top, not in the same place
    let p = [x, y, 0];
    let at = mid;
    if (at > 45) {
      p = bend(p, 45, first[i], curl(first[i]), W * 0.7);
      p[2] += thick * smooth(part(first[i], 2.4, 3));
      at = 90 - at;
    }
    if (at > 22.5) {
      p = bend(p, 22.5, second[i], curl(second[i]), W * 0.42);
      p[2] += thick * smooth(part(second[i], 2.4, 3));
      at = 45 - at;
    }
    if (at > 11.25) p = bend(p, 11.25, -wing[0], -wing[1], W * 0.3);
    return bend(p, 0, keel, 0, W);
  }

  const flat = face.getContext?.("2d");
  if (!flat) return null;
  const cast = make("canvas", "cast"); // the shadow, very small and scaled up
  const dark = cast.getContext("2d");
  face.before(cast);

  let [size, ratio, N] = [0, 2, 0]; // a square, N pixels wide
  let frame, ink, deep;
  let used = [0, 0, 0, 0]; // the part that was painted last time
  let slow = 0;
  let [S, words, near, written] = [1, null, null, []]; // the writing, and where
  function fresh() {
    face.width = face.height = N = Math.round(size * ratio);
    frame = flat.createImageData(N, N);
    ink = new Uint32Array(frame.data.buffer);
    deep = new Float32Array(N * N);
    used = [0, 0, 0, 0];
  }

  /* ---------- the sheet ----------
     Every point has 7 numbers: x, y, how close, light in front, light behind,
     and its place on the sheet. */
  const at = points.map(() => new Float32Array(7));
  let color = null; // sheet, words, outside
  const cross = (a, b, c) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
  const slope = (a, b, c, k, area) => [
    ((b[k] - a[k]) * (c[1] - a[1]) - (c[k] - a[k]) * (b[1] - a[1])) / area,
    ((c[k] - a[k]) * (b[0] - a[0]) - (b[k] - a[k]) * (c[0] - a[0])) / area,
  ];
  const pack = (r, g, b, a) =>
    (a << 24) |
    ((b > 255 ? 255 : b) << 16) |
    ((g > 255 ? 255 : g) << 8) |
    (r > 255 ? 255 : r);
  function shadeOf(front, light, u, v) {
    const c = front ? color.sheet : color.outside;
    let [r, g, b] = c;
    if (front) {
      // Smooth the writing, but only look where there is some.
      const [x, y] = [
        u < 0 ? 0 : u > S - 2 ? S - 2 : u,
        v < 0 ? 0 : v > S - 2 ? S - 2 : v,
      ];
      const o = (y | 0) * S + (x | 0);
      if (near[o]) {
        const [fx, fy] = [x - (x | 0), y - (y | 0)];
        const k =
          ((words[o] * (1 - fx) + words[o + 1] * fx) * (1 - fy) +
            (words[o + S] * (1 - fx) + words[o + S + 1] * fx) * fy) /
          255;
        r += (color.ink[0] - r) * k;
        g += (color.ink[1] - g) * k;
        b += (color.ink[2] - b) * k;
      }
    }
    return [r * light, g * light, b * light];
  }
  // The inside of a triangle, a row at a time. Plain numbers all the way,
  // because this runs for every pixel.
  function fill(a, b, c, way, inky, box) {
    const [ax, ay, bx, by, cx, cy] = [a[0], a[1], b[0], b[1], c[0], c[1]];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 0.01) return;
    const front = area * way > 0;
    const [D, P, wide] = [deep, ink, N]; // closer to hand
    const lamp = front ? 3 : 4;
    const [mx, my] = slope(a, b, c, 2, area);
    const [lx, ly] = slope(a, b, c, lamp, area);
    const [ux, uy] = slope(a, b, c, 5, area);
    const [vx, vy] = slope(a, b, c, 6, area);
    const [r0, g0, b0] = front ? color.sheet : color.outside;
    const top = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5));
    const end = Math.min(wide, Math.ceil(Math.max(ay, by, cy) - 0.5));
    const [kab, kbc, kca] = [
      (bx - ax) / (by - ay),
      (cx - bx) / (cy - by),
      (ax - cx) / (ay - cy),
    ];
    let [x0, x1] = [box[0], box[2]];
    for (let y = top; y < end; y++) {
      const yy = y + 0.5;
      let lo = 1e9;
      let hi = -1e9;
      let x = 0;
      if (ay <= yy !== by <= yy) lo = hi = ax + (yy - ay) * kab;
      if (by <= yy !== cy <= yy) {
        x = bx + (yy - by) * kbc;
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
      if (cy <= yy !== ay <= yy) {
        x = cx + (yy - cy) * kca;
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
      const from = Math.max(0, Math.ceil(lo - 0.5));
      const to = Math.min(wide, Math.ceil(hi - 0.5));
      if (from >= to) continue;
      if (from < x0) x0 = from;
      if (to > x1) x1 = to;
      const dx = from + 0.5 - ax;
      const dy = yy - ay;
      let m = a[2] + mx * dx + my * dy;
      let l = a[lamp] + lx * dx + ly * dy;
      let o = y * wide + from;
      const stop = y * wide + to;
      if (front && inky) {
        let u = a[5] + ux * dx + uy * dy;
        let v = a[6] + vx * dx + vy * dy;
        for (; o < stop; o++, m += mx, l += lx, u += ux, v += vx) {
          if (m <= D[o]) continue;
          D[o] = m;
          if (u > 0 && v > 0 && near[(v | 0) * S + (u | 0)])
            P[o] = pack(...shadeOf(true, l, u, v), 255);
          else P[o] = pack(r0 * l, g0 * l, b0 * l, 255);
        }
      } else
        for (; o < stop; o++, m += mx, l += lx) {
          if (m <= D[o]) continue;
          D[o] = m;
          const r = (r0 * l) | 0;
          const g = (g0 * l) | 0;
          const b1 = (b0 * l) | 0;
          P[o] =
            -16777216 |
            ((b1 > 255 ? 255 : b1) << 16) |
            ((g > 255 ? 255 : g) << 8) |
            (r > 255 ? 255 : r);
        }
    }
    box[0] = x0;
    box[2] = x1;
    if (top < end) {
      box[1] = Math.min(box[1], top);
      box[3] = Math.max(box[3], end);
    }
  }
  // Softens an edge: the pixel just past it gets some of its color.
  function soften(a, b, c, way, box) {
    const area = cross(a, b, c);
    if (Math.abs(area) < 0.01) return;
    const front = area * way > 0;
    const lamp = front ? 3 : 4;
    const wide = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);
    const [i, j] = wide ? [0, 1] : [1, 0]; // along it, and across it
    if (a[i] > b[i]) [a, b] = [b, a];
    if (b[i] - a[i] < 1e-3) return;
    const lean = (b[j] - a[j]) / (b[i] - a[i]);
    const out = c[j] > a[j] + lean * (c[i] - a[i]) ? -1 : 1;
    const full = cross(a, b, c);
    const [mx, my] = slope(a, b, c, 2, full);
    const [lx, ly] = slope(a, b, c, lamp, full);
    const [ux, uy] = slope(a, b, c, 5, full);
    const [vx, vy] = slope(a, b, c, 6, full);
    const end = Math.min(N, Math.ceil(b[i] - 0.5));
    for (let n = Math.max(0, Math.ceil(a[i] - 0.5)); n < end; n++) {
      const edge = a[j] + lean * (n + 0.5 - a[i]);
      const m = out > 0 ? Math.ceil(edge - 0.5) : Math.ceil(edge - 0.5) - 1;
      if (m < 0 || m >= N) continue;
      const cover = 1 - Math.abs(m + 0.5 - edge);
      const [x, y] = wide ? [n, m] : [m, n];
      const [dx, dy] = [x + 0.5 - a[0], y + 0.5 - a[1]];
      const o = y * N + x;
      const close = a[2] + mx * dx + my * dy;
      // Only for what you can see: not for a layer that's under another one.
      const inside = o - out * (wide ? N : 1);
      if (deep[inside] > close - out * (wide ? my : mx) + 6e-4) continue;
      // Nothing to do behind something, or where the same sheet goes on.
      if (cover <= 0 || (deep[o] && close < deep[o] + 2e-4)) continue;
      const [r, g, b2] = shadeOf(
        front,
        a[lamp] + lx * dx + ly * dy,
        a[5] + ux * dx + uy * dy,
        a[6] + vx * dx + vy * dy,
      );
      const was = ink[o];
      const alpha = was >>> 24;
      if (x < box[0]) box[0] = x;
      if (x >= box[2]) box[2] = x + 1;
      if (y < box[1]) box[1] = y;
      if (y >= box[3]) box[3] = y + 1;
      if (!deep[o]) {
        if (cover * 255 > alpha) ink[o] = pack(r, g, b2, cover * 255);
        continue;
      }
      ink[o] = pack(
        mix(was & 255, Math.min(255, r), cover),
        mix((was >> 8) & 255, Math.min(255, g), cover),
        mix((was >> 16) & 255, Math.min(255, b2), cover),
        255,
      );
    }
  }
  /* ---------- its shadow ----------
     The same shape lying on the page, on a coarse grid, blurred. */
  const CELL = 5;
  let [C, grid, spare, bits] = [0, null, null, null];
  function blur(from, to, r, step, skip) {
    // A running average along every row, or every column.
    const k = 1 / (2 * r + 1);
    for (let row = 0; row < C; row++) {
      const o = row * skip;
      let sum = 0;
      for (let i = -r; i < C; i++) {
        if (i + r < C) sum += from[o + (i + r) * step];
        if (i - r - 1 >= 0) sum -= from[o + (i - r - 1) * step];
        if (i >= 0) to[o + i * step] = sum * k;
      }
    }
  }
  function shadow(low, strength, soft) {
    grid.fill(0);
    for (const [i, j, k] of faces) {
      const p = [low[i], low[j], low[k]];
      const top = Math.max(
        0,
        Math.ceil(Math.min(p[0][1], p[1][1], p[2][1]) - 0.5),
      );
      const end = Math.min(
        C,
        Math.ceil(Math.max(p[0][1], p[1][1], p[2][1]) - 0.5),
      );
      for (let y = top; y < end; y++) {
        let [lo, hi] = [1e9, -1e9];
        for (let e = 0; e < 3; e++) {
          const [q, r] = [p[e], p[(e + 1) % 3]];
          if (q[1] <= y + 0.5 === r[1] <= y + 0.5) continue;
          const x = q[0] + ((y + 0.5 - q[1]) / (r[1] - q[1])) * (r[0] - q[0]);
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
        }
        const from = Math.max(0, Math.ceil(lo - 0.5));
        const to = Math.min(C, Math.ceil(hi - 0.5));
        if (to > from) grid.fill(1, y * C + from, y * C + to);
      }
    }
    const r = Math.max(1, Math.round(soft / CELL));
    for (let n = 0; n < 2; n++) {
      blur(grid, spare, r, 1, C);
      blur(spare, grid, r, C, 1);
    }
    for (let i = 0; i < grid.length; i++)
      bits.data[i * 4 + 3] = grid[i] * strength * 255;
    dark.putImageData(bits, 0, 0);
  }

  return {
    // The square it all happens in, the writing on the sheet, and the colors.
    ready(wide, picture, colors) {
      color = colors;
      if (size !== wide) {
        size = wide;
        ratio = Math.min(devicePixelRatio || 1, 3);
        face.style.width = face.style.height = `${size}px`;
        C = Math.ceil(size / CELL);
        cast.width = cast.height = C;
        cast.style.width = cast.style.height = `${C * CELL}px`;
        [grid, spare] = [new Float32Array(C * C), new Float32Array(C * C)];
        bits = dark.createImageData(C, C);
      }
      fresh();
      S = picture.width;
      const { data } = picture.getContext("2d").getImageData(0, 0, S, S);
      words = new Uint8Array(S * S);
      near = new Uint8Array(S * S);
      for (let i = 0; i < words.length; i++) {
        if (!(words[i] = data[i * 4 + 3])) continue;
        near[i] = 1;
        if (i > S) near[i - 1] = near[i - S] = near[i - S - 1] = 1;
      }
      // Most pieces have no writing on them, and those are quicker.
      written = faces.map((face) => {
        const p = face.slice(0, 3).map((n) => {
          const { side, deg, r } = points[n];
          return [
            (side * Math.sin(deg * RAD) * r + 0.5) * S,
            Math.cos(deg * RAD) * r * S,
          ];
        });
        const [x0, x1, y0, y1] = [0, 0, 1, 1].map((k, i) =>
          clamp(
            Math[i % 2 ? "max" : "min"](...p.map((q) => q[k])) | 0,
            0,
            S - 1,
          ),
        );
        for (let y = y0; y <= y1; y++)
          if (near.subarray(y * S + x0, y * S + x1 + 1).includes(1))
            return true;
        return false;
      });
    },
    // Lets go of the big picture until next time.
    clear() {
      face.width = face.height = 1;
      dark.clearRect(0, 0, C, C);
      frame = ink = deep = null;
    },
    /* folds: how far each crease is bent. pose: where the middle of it is, in
       pixels from the middle of the window, and how it's turned. */
    draw(folds, pose, { size: W, strength, soft }) {
      const began = performance.now();
      const { x, y, z, head, tilt, bank, scale } = pose;
      const [ch, sh] = [Math.cos(head), Math.sin(head)];
      const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
      const [cb, sb] = [Math.cos(bank), Math.sin(bank)];
      const turn = ([a, b, c]) => {
        [a, c] = [a * cb + c * sb, -a * sb + c * cb];
        [b, c] = [b * ct - c * st, b * st + c * ct];
        return [a * ch - b * sh, a * sh + b * ch, c];
      };
      // How dark it gets down in a fold.
      const depth = (by) => {
        const k = by / Math.PI;
        return smooth(part(k, 0.2, 0.75)) * (1 - 0.6 * smooth(part(k, 0.9, 1)));
      };
      const [in1, in2] = [folds.first.map(depth), folds.second.map(depth)];
      const e = W * 0.002;
      const half = size / 2;
      const low = points.map(({ side, deg, r, mid }, i) => {
        const px = Math.sin(deg * RAD) * r * W;
        const py = -Math.cos(deg * RAD) * r * W;
        const p = fold(side, mid, px, py, W, folds);
        const q = fold(side, mid, px + e, py, W, folds);
        const s = fold(side, mid, px, py + e, W, folds);
        const [ax, ay, az] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const [bx, by, bz] = [s[0] - p[0], s[1] - p[1], s[2] - p[2]];
        const n = turn([
          side * (ay * bz - az * by),
          az * bx - ax * bz,
          ax * by - ay * bx,
        ]);
        const l = Math.hypot(...n) || 1;
        const sun = (n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) / l;
        const j = side > 0 ? 0 : 1;
        const d1 = r * Math.abs(Math.sin((deg - 45) * RAD));
        const d2 =
          r * Math.abs(Math.sin(((deg > 45 ? 90 - deg : deg) - 22.5) * RAD));
        const fold1 = 0.24 * in1[j] * Math.exp(-d1 / 0.075);
        const fold2 = 0.2 * in2[j] * Math.exp(-d2 / 0.06);
        const lit = (k) =>
          clamp((1 + (k - SUN[2]) * 0.62) * (1 - fold1 - fold2), 0.62, 1.12);
        const [a, b, c] = turn([
          side * p[0] * scale,
          (p[1] + W / 2) * scale,
          p[2] * scale,
        ]);
        const m = REACH / (REACH - c - z);
        const v = at[i];
        // The box is centered on the plane, so it only leans away from there.
        v[0] = (a * m + half) * ratio;
        v[1] = (half - b * m) * ratio;
        v[2] = m;
        v[3] = lit(sun);
        v[4] = lit(-sun);
        v[5] = ((side * px) / W + 0.5) * S - 0.5;
        v[6] = (-py / W) * S - 0.5;
        const up = c + z;
        return [
          (a + up * 0.05 + half) / CELL,
          (half - b + up * 0.16 + 9) / CELL,
        ];
      });
      const before = used;
      for (let row = before[1]; row < before[3]; row++) {
        ink.fill(0, row * N + before[0], row * N + before[2]);
        deep.fill(0, row * N + before[0], row * N + before[2]);
      }
      const box = [N, N, 0, 0];
      faces.forEach(([i, j, k, way], n) =>
        fill(at[i], at[j], at[k], way, written[n], box),
      );
      for (const [i, j, k, way] of rims) soften(at[i], at[j], at[k], way, box);
      used = box[2] > box[0] ? box : [0, 0, 0, 0];
      // Only what changed goes to the screen.
      const x0 = Math.min(before[2] ? before[0] : N, box[0]);
      const y0 = Math.min(before[3] ? before[1] : N, box[1]);
      const x1 = Math.max(before[2], box[2]);
      const y1 = Math.max(before[3], box[3]);
      if (x1 > x0 && y1 > y0)
        flat.putImageData(frame, 0, 0, x0, y0, x1 - x0, y1 - y0);
      const eye = REACH / (REACH - z);
      const go = (left, top) =>
        `translate(${innerWidth / 2 + left - half}px, ${innerHeight / 2 - top - half}px)`;
      face.style.transform = go(x * eye, y * eye);
      cast.style.transform = go(x, y);
      shadow(low, strength, soft + z * 0.05);
      slow = mix(slow, performance.now() - began, 0.12);
      if (slow > 9 && ratio > 1) {
        // A slow device gets it a little coarser, and keeps up.
        ratio = Math.max(1, ratio * 0.72);
        slow = 0;
        fresh();
      }
    },
    rested: () => (slow = 0),
  };
}
