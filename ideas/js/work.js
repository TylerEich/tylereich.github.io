"use strict";
/* ---------- the old work ----------
   A ring of pictures. Swipe to spin it, tap one to look closer. */
{
  const ring = $(".ring");
  const shots = $$(".shot", ring);
  const label = $("#which");
  const N = shots.length;
  const STEP = (Math.PI * 2) / N;
  const pos = new Spring(0, 74, 15.5); // which picture is in front, and in between
  const wrap = (n) => ((n % N) + N) % N;
  const nameOf = (shot) => $("img", shot).alt;
  let front = -1;
  let wide = 0;
  let hold = null;
  let slid = false;

  function face(i) {
    if (i === front) return;
    front = i;
    shots.forEach((s, k) => (s.tabIndex = k === i ? 0 : -1));
    label.textContent = nameOf(shots[i]);
  }
  /* You look down on the ring a little, so the far side shows over the top. The
     pictures are printed on both sides: past edge-on, you see the other one. */
  const TILT = 0.27;
  function plain() {
    const R = (wide / 2 / Math.tan(Math.PI / N)) * 1.06;
    shots.forEach((shot, i) => {
      let off = wrap(i - pos.at);
      if (off > N / 2) off -= N;
      const a = off * STEP;
      const c = Math.cos(a);
      const back = (1 - c) * R;
      const turned = c < 0 ? a - Math.PI * Math.sign(a) : a;
      shot.style.zIndex = Math.round(c * 50) + 50;
      shot.style.transform = `translate3d(${(Math.sin(a) * R).toFixed(1)}px, ${(-back * TILT).toFixed(1)}px, ${(-back).toFixed(1)}px) rotateY(${((turned * 180) / Math.PI).toFixed(2)}deg)`;
      shot.style.setProperty("--dim", ((1 - c) * 0.33).toFixed(3));
    });
  }
  /* ---------- the same pictures, on paper ----------
     One canvas. Paper is drawn as small pieces, each laid flat where it falls. */
  const sheet = make("canvas", "onpaper");
  const pen = sheet.getContext("2d");
  const flow = new Spring(0, 40, 11); // how much the moving air lifts the sheets
  const OVER = 0.16; // the canvas is a bit taller than its box, for corners
  let area = [0, 0];
  let sharp = 1;
  let mid = [0, 0]; // where the front of it sits
  let far = 1; // how far away you're standing
  const prints = {};
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const PAPER = () => (dark.matches ? "#e9e6de" : "#fdfcf8");
  const BACK = () => (dark.matches ? "#d8d4ca" : "#f1eee6");

  // A picture on its piece of paper, at two sizes so the far ones stay calm.
  function print(kind, i) {
    const key = kind + i;
    if (prints[key]) return prints[key];
    const img = $("img", shots[i]);
    if (!img.complete || !img.naturalWidth) {
      img.loading = "eager";
      img.addEventListener("load", () => place(), { once: true });
      return null;
    }
    const { w, h, x, y } = PRINT[kind];
    const make_one = (wide_px) => {
      const c = make("canvas");
      const k = wide_px / w;
      c.width = Math.round(wide_px);
      c.height = Math.round(h * k);
      const p = c.getContext("2d");
      p.imageSmoothingQuality = "high";
      p.scale(c.width / w, c.height / h);
      p.fillStyle = PAPER();
      p.fillRect(0, 0, w, h);
      p.drawImage(img, x, y, 1, 0.625);
      p.strokeStyle = "#00000014";
      p.lineWidth = 0.003;
      p.strokeRect(x, y, 1, 0.625);
      PRINT[kind].more?.(p, w, h);
      return c;
    };
    const size = Math.min(1300, Math.max(560, wide * w * sharp));
    return (prints[key] = [1, 2, 4].map((k) => {
      const c = make_one(size / k);
      return { w: c.width, h: c.height, ink: pen.createPattern(c, "repeat") };
    }));
  }
  const holes = (p, w, h) => {
    p.fillStyle = dark.matches ? token("--desk") : "#dfdbd0";
    const each = w / 14;
    for (let k = 0; k < 14; k++)
      for (const y of [0.032, h - 0.032 - 0.03]) {
        p.beginPath();
        p.roundRect?.((k + 0.5) * each - 0.018, y, 0.036, 0.03, 0.008);
        p.fill();
      }
  };
  // In picture widths: the paper's size, and where the picture is on it.
  const PRINT = {
    Curl: { w: 1.06, h: 0.685, x: 0.03, y: 0.03 },
    Reel: { w: 1.06, h: 0.825, x: 0.03, y: 0.1, more: holes },
    Strip: { w: 1.05, h: 0.705, x: 0.025, y: 0.04 },
  };

  const see = ([x, y, z]) => {
    const k = far / (far - z);
    return [mid[0] + x * k, mid[1] + y * k, z];
  };
  const turns = (a, b, c) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

  const shape = (points) => {
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.beginPath();
    points.forEach((p, k) => (k ? pen.lineTo(p[0], p[1]) : pen.moveTo(p[0], p[1])));
    pen.closePath();
  };
  const INK = (n) => `rgb(38 34 26 / ${clamp(n, 0, 0.85).toFixed(3)})`;
  const dusk = (shade) => {
    if (shade < 0.012) return;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.fillStyle = INK(shade);
    pen.fill();
  };
  /* Fills a shape with part of a print. o is where the print's corner lands, a
     and b are how far its full width and height reach from there. */
  function patch(points, sizes, o, a, b) {
    const across = Math.hypot(a[0], a[1]) * sharp;
    const { w, h, ink } = sizes[across < sizes[2].w * 1.2 ? 2 : across < sizes[1].w * 1.2 ? 1 : 0];
    shape(points);
    print_frame(o, a, b, w, h);
    pen.fillStyle = ink;
    pen.fill();
  }
  const print_frame = (o, a, b, w, h) =>
    pen.setTransform((a[0] * sharp) / w, (a[1] * sharp) / w, (b[0] * sharp) / h, (b[1] * sharp) / h, o[0] * sharp, o[1] * sharp);
  // One slice of a strip, from edge a to edge b, cut across where it twists.
  const between = (p, q, t) => see([mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)]);
  function slice(sizes, u0, u1, a, b, shade) {
    const n = 1 / (u1 - u0);
    const m = (u0 + u1) / 2;
    const skew = Math.hypot(b.t[0] - a.t[0] - b.b[0] + a.b[0], b.t[1] - a.t[1] - b.b[1] + a.b[1]);
    const rows = clamp(Math.ceil(skew / 1.6), 1, 7);
    // A hair bigger than it is, so no light comes through between pieces.
    const grow = (p, q, r) => {
      const [x, y] = [q, r].map((o) => [p[0] - o[0], p[1] - o[1], Math.hypot(p[0] - o[0], p[1] - o[1]) || 1]);
      const down = rows > 1 ? 0.5 : 0;
      return [p[0] + (x[0] / x[2]) * 0.5 + (y[0] / y[2]) * down, p[1] + (x[1] / x[2]) * 0.5 + (y[1] / y[2]) * down];
    };
    for (let k = 0; k < rows; k++) {
      const [v0, v1] = [k / rows, (k + 1) / rows];
      const [p, q, c, d] = [between(a.top, a.low, v0), between(b.top, b.low, v0), between(a.top, a.low, v1), between(b.top, b.low, v1)];
      const along = [0, 1].map((x) => ((q[x] - p[x] + d[x] - c[x]) / 2) * n);
      const down = [0, 1].map((x) => ((c[x] - p[x] + d[x] - q[x]) / 2) * rows);
      if (Math.abs(along[0] * down[1] - along[1] * down[0]) < 1) continue;
      const o = [0, 1].map((x) => (p[x] + q[x] + c[x] + d[x]) / 4 - along[x] * m - (down[x] * (v0 + v1)) / 2);
      patch([grow(p, q, c), grow(q, p, d), grow(d, c, q), grow(c, d, p)], sizes, o, along, down);
      dusk(shade);
    }
  }
  const ground = (x, y, rx, ry, strong) => {
    pen.setTransform(sharp * rx, 0, 0, sharp * ry, x * sharp, y * sharp);
    const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    const ink = (a) => `rgb(0 0 0 / ${a * (dark.matches ? 3 : 1)})`;
    g.addColorStop(0, ink(strong));
    g.addColorStop(0.55, ink(strong * 0.42));
    g.addColorStop(1, ink(0));
    pen.fillStyle = g;
    pen.fillRect(-1, -1, 2, 2);
  };
  // The real button stays under the drawing, for taps and the keyboard.
  const under = (i, x, y, k, z, on = true) => {
    const s = shots[i].style;
    s.visibility = on ? "" : "hidden";
    s.zIndex = Math.round(z);
    s.transform = `translate(${(x - area[0] / 2).toFixed(1)}px, ${(y - area[1] * (0.5 + OVER)).toFixed(1)}px) scale(${Math.max(0.05, k).toFixed(3)})`;
  };
  // Where the front of it may come down to, clear of the name.
  const floor = (h) => h * (1 + OVER) - Math.min(30, h * 0.06);
  const near = (i) => {
    const off = wrap(i - pos.at);
    return off > N / 2 ? off - N : off;
  };
  // A little different for each sheet, and always the same.
  const odd = (i, k) => {
    const n = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
    return n - Math.floor(n);
  };

  /* Separate sheets in a ring, each with a corner that won't lie flat. */
  function curl() {
    const [w, h] = area;
    const R = (wide / 2 / Math.tan(Math.PI / N)) * 1.1;
    far = wide * 3.5;
    const P = PRINT.Curl;
    const [W, H] = [P.w * wide, P.h * wide];
    const deep = w < 700 ? 0.27 : 0.19;
    mid = [w / 2, Math.min(h * (0.5 + OVER) + R * deep, floor(h) - H / 2)];
    ground(w / 2, mid[1] + H * 0.55, wide * 0.8, wide * 0.055, 0.17);
    const order = shots.map((_, i) => [i, near(i)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    for (const [i, off] of order) {
      const a = off * STEP;
      const cos = Math.cos(a);
      const back = (1 - cos) * R;
      const t = cos < 0 ? a - Math.PI * Math.sign(a) : a;
      const [ct, st] = [Math.cos(t), Math.sin(t)];
      const at = (x, y, z) => see([Math.sin(a) * R + x * ct + z * st, y - back * deep, -back - x * st + z * ct]);
      const [mx, my] = at(0, 0, 0);
      under(i, mx, my, far / (far + back), cos * 50 + 50);
      const sizes = print("Curl", i);
      if (!sizes || Math.abs(ct) < 0.03) continue;
      const lean = 0.62 + odd(i, 1) * 0.36; // which way the corner rolls
      const [dx, dy] = [Math.cos(lean), Math.sin(lean)];
      const open = smooth(clamp(Math.abs(ct) * 1.6));
      const lift = (0.24 + odd(i, 2) * 0.1 + flow.at * 0.16) * wide * open;
      const tight = wide * (0.1 + odd(i, 3) * 0.035);
      const most = (W / 2) * dx + (H / 2) * dy;
      // Flat up to the fold, then round a roll. Each band of it is flat enough.
      const bend = (x, y) => {
        const d = x * dx + y * dy - (most - lift);
        if (d <= 0) return at(x, y, 0);
        const q = d / tight;
        const back_to = tight * Math.sin(q) - d;
        return at(x + dx * back_to, y + dy * back_to, tight * (1 - Math.cos(q)));
      };
      const page = [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]];
      const depth = (p) => p[0] * dx + p[1] * dy - (most - lift);
      // Where three points of the print land says where all of a piece does.
      const frame = (some) => {
        const [x, y] = [0, 1].map((k) => some.reduce((n, p) => n + p[k], 0) / some.length);
        const [m, r0, d0] = [bend(x, y), bend(x + dx, y + dy), bend(x - dy, y + dx)];
        const ex = [0, 1].map((k) => (r0[k] - m[k]) * dx - (d0[k] - m[k]) * dy);
        const ey = [0, 1].map((k) => (r0[k] - m[k]) * dy + (d0[k] - m[k]) * dx);
        return { o: [0, 1].map((k) => m[k] - ex[k] * x - ey[k] * y), ex, ey };
      };
      const draw_part = (some, f, turned_over) => {
        const pts = some.map(([x, y]) => bend(x, y));
        if (turned_over) {
          shape(pts);
          pen.fillStyle = BACK();
          return pen.fill();
        }
        const o = [0, 1].map((k) => f.o[k] - (f.ex[k] * W) / 2 - (f.ey[k] * H) / 2);
        patch(pts, sizes, o, [f.ex[0] * W, f.ex[1] * W], [f.ey[0] * H, f.ey[1] * H]);
      };
      // Shade from one depth to the next, over whatever was just drawn.
      const shade_part = (f, from, to, a, b) => {
        print_frame(f.o, f.ex, f.ey, 1, 1);
        const base = most - lift;
        const g = pen.createLinearGradient(dx * (base + from), dy * (base + from), dx * (base + to), dy * (base + to));
        g.addColorStop(0, INK(a));
        g.addColorStop(1, INK(b));
        pen.fillStyle = g;
        pen.fill();
      };
      const flat_part = cut(page, (p) => -depth(p));
      const parts = Math.abs(st) < 0.03 ? 1 : 7;
      for (let k = 0; k < parts; k++) {
        const [l, q] = [(k / parts - 0.5) * W - (k ? 0.8 : 0), ((k + 1) / parts - 0.5) * W];
        const some = cut(cut(flat_part, (p) => p[0] - l), (p) => q - p[0]);
        if (some.length > 2) draw_part(some, frame(some), false);
      }
      // The roll keeps the light off the paper just in front of it.
      const shy = wide * 0.17;
      const shy_part = cut(flat_part, (p) => depth(p) + shy);
      if (shy_part.length > 2) {
        shape(shy_part.map(([x, y]) => bend(x, y)));
        shade_part(frame(shy_part), -shy, 0, 0, 0.17 * open);
      }
      const bands = cos > 0.3 ? 16 : 8;
      const light = (d) => {
        const q = d / tight;
        return Math.cos(q) < 0.02 ? 0.3 - 0.27 * clamp((q - 1.5) * 1.3) : 0.23 * Math.sin(q) ** 2 * open;
      };
      for (let k = 0; k < bands; k++) {
        const [from, to] = [(k / bands) * lift, ((k + 1) / bands) * lift];
        const some = cut(cut(page, (p) => depth(p) - from + (k ? 1 : 0.8)), (p) => to - depth(p));
        if (some.length < 3) continue;
        const f = frame(some);
        draw_part(some, f, Math.cos((from + to) / 2 / tight) < 0.02);
        shade_part(f, from, to, light(from), light(to));
      }
      // Further round, it fades into the page.
      const fade = (1 - cos) * 0.27;
      if (fade > 0.01) {
        const rim = [];
        page.forEach((p, k) => {
          const q = page[(k + 1) % 4];
          for (let n = 0; n < 6; n++) rim.push([mix(p[0], q[0], n / 6), mix(p[1], q[1], n / 6)]);
        });
        shape(rim.map(([x, y]) => bend(x, y)));
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.globalAlpha = fade;
        pen.fillStyle = token("--desk");
        pen.fill();
        pen.globalAlpha = 1;
      }
    }
  }

  /* One long strip. way(u) gives the middle of the paper at u pictures from the
     front, and which way its top edge points. */
  function strip(kind, path, slices, reach, tone) {
    const P = PRINT[kind];
    const half = (P.h * wide) / 2;
    const todo = [];
    for (let i = 0; i < N; i++) {
      const off = near(i);
      if (Math.abs(off) > reach + 0.5) {
        under(i, 0, 0, 1, 0, false);
        continue;
      }
      const m = path(off);
      const [mx, my, mz] = see(m.at);
      const flat = Math.abs(see([m.at[0] + m.along[0], m.at[1] + m.along[1], m.at[2] + m.along[2]])[0] - mx);
      const facing = m.along[0] * -m.up[1] + m.along[1] * m.up[0] > 0.2;
      under(i, mx, my, (far / (far - mz)) * clamp(flat, 0.2, 1), mz / 10 + 200, facing);
      const sizes = print(kind, i);
      if (!sizes) continue;
      let one = null;
      for (let j = 0; j <= slices; j++) {
        const u = off - 0.5 + j / slices;
        const { at, up, out } = path(u);
        const [top, low] = [1, -1].map((k) => at.map((n, x) => n + up[x] * half * k));
        const edge = {
          top,
          low,
          t: see(top),
          b: see(low),
          z: at[2],
          out,
          u,
        };
        if (one && Math.abs(u) <= reach) todo.push([one.z + edge.z, sizes, j, one, edge]);
        one = edge;
      }
    }
    todo.sort((a, b) => a[0] - b[0]);
    for (const [z, sizes, j, a, b] of todo) {
      const light = tone(z / 2, a.out, (a.u + b.u) / 2);
      if (turns(a.t, b.t, a.b) + turns(b.t, b.b, a.b) <= 0) continue;
      slice(sizes, (j - 1) / slices, j / slices, a, b, clamp(light));
    }
  }

  /* A strip of film paper, fed from one roll to the other. */
  function reel() {
    const [w, h] = area;
    const P = PRINT.Reel;
    const each = P.w * wide;
    const r = Math.min(w * 0.125, 112);
    const flat = Math.min(w / 2 - r * 1.12, 560);
    const pitch = 0.2; // you look down on it a little
    const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
    const tip = ([x, y, z]) => [x, y * cp + z * sp, z * cp - y * sp];
    far = wide * 4;
    mid = [w / 2, h * (0.5 + OVER) - h * 0.02];
    const half = (P.h * wide) / 2;
    ground(w / 2, mid[1] + half * 1.08, flat + r * 1.5, r * 0.4, 0.17);
    // The rolls' tops: paper wound round a core, turning as it feeds.
    const end = (side) => {
      const x = side * flat;
      const ringAt = (q, s = -half) =>
        Array.from({ length: 41 }, (_, k) => {
          const a = (k / 40) * Math.PI * 2;
          return see(tip([x + Math.cos(a) * q, s, -r + Math.sin(a) * q]));
        });
      const trace = (points) => {
        pen.setTransform(sharp, 0, 0, sharp, 0, 0);
        pen.beginPath();
        points.forEach((p, k) => (k ? pen.lineTo(p[0], p[1]) : pen.moveTo(p[0], p[1])));
      };
      trace(ringAt(r));
      pen.fillStyle = BACK();
      pen.fill();
      pen.lineWidth = 0.8;
      pen.strokeStyle = "#8b826f66";
      // A true spiral, so it can be seen to turn.
      const spin = (pos.at * each) / r;
      const line = [];
      for (let k = 0; k <= 7 * 36; k++) {
        const t = k / 36;
        const a = t * Math.PI * 2 * side + spin;
        const q = r * (0.36 + (0.64 * t) / 7);
        line.push(see(tip([x + Math.sin(a) * q, -half, -r + Math.cos(a) * q])));
      }
      trace(line);
      pen.stroke();
      trace(ringAt(r * 0.34));
      pen.fillStyle = token("--desk");
      pen.fill();
      pen.strokeStyle = "#8b826f88";
      pen.stroke();
    };
    strip(
      "Reel",
      (u) => {
        const x = u * each;
        const past = Math.abs(x) - flat;
        const side = Math.sign(x);
        if (past <= 0) return { at: tip([x, 0, 0]), up: tip([0, -1, 0]), out: 0, along: [1, 0, 0] };
        const a = past / r;
        return {
          at: tip([side * (flat + Math.sin(a) * r), 0, -r + Math.cos(a) * r]),
          up: tip([0, -1, 0]),
          out: a * side,
          along: tip([Math.cos(a), 0, -Math.sin(a) * side]),
        };
      },
      22,
      (flat + r * 1.9) / each,
      (z, a) => (a ? 0.5 * (1 - Math.cos(Math.min(1.57, Math.abs(a)))) + 0.05 * Math.abs(a) : 0),
    );
    end(-1);
    end(1);
  }

  /* One loop with a half twist in it, so it only has one side. Go round once and
     you're on the back of where you started; go round twice to be home. */
  let loop = null;
  const LOOP = 720;
  function twist() {
    const [w, h] = area;
    const P = PRINT.Strip;
    const each = P.w * wide;
    // A flattened circle, measured along the paper so nothing stretches.
    if (!loop || loop.wide !== wide) {
      const flat = w < 700 ? 1 : 1.42;
      const run = [0];
      for (let k = 1; k <= LOOP; k++) {
        const a = ((k - 0.5) / LOOP) * Math.PI * 2;
        run.push(run[k - 1] + Math.hypot(Math.cos(a) * flat, Math.sin(a)) * ((Math.PI * 2) / LOOP));
      }
      loop = { wide, run, size: (each * N) / 2 / run[LOOP], flat };
    }
    const { run, size, flat } = loop;
    const total = run[LOOP];
    const angle = (part_of) => {
      let [lo, hi] = [0, LOOP];
      const want = part_of * total;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        if (run[m] <= want) lo = m;
        else hi = m;
      }
      return ((lo + (want - run[lo]) / (run[hi] - run[lo])) / LOOP) * Math.PI * 2;
    };
    far = wide * 3.6;
    const rise = wide * (w < 700 ? 0.86 : 0.6);
    mid = [w / 2, Math.min(h * (0.5 + OVER) + rise * 0.24, floor(h) - (P.h * wide) / 2)];
    ground(w / 2, mid[1] + P.h * wide * 0.56, wide * 0.85, wide * 0.055, 0.17);
    strip(
      "Strip",
      (u) => {
        const t = u / (N / 2);
        const times = Math.floor(t);
        const f = t - times;
        const a = angle(f);
        const [s, c] = [Math.sin(a), Math.cos(a)];
        const tw = Math.PI * (times + f * f * f * (f * (f * 6 - 15) + 10));
        const len = Math.hypot(s / flat, c);
        const [ox, oz] = [s / flat / len, c / len]; // straight out from the loop
        const [ct, st] = [Math.cos(tw), Math.sin(tw)];
        const drop = Math.hypot(c * flat, s);
        return {
          at: [s * flat * size, (-rise * (1 - c)) / 2, (c - 1) * size],
          up: [ox * st, -ct, oz * st],
          along: [(c * flat) / drop, 0, -s / drop],
          out: tw,
        };
      },
      26,
      N / 2,
      (z, tw) => clamp(-z / (2 * size)) * 0.12 + 0.2 * Math.sin(tw) ** 2,
    );
  }
  const DRAW = { Möbius: twist, Reel: reel, Curl: curl };
  function draw_paper() {
    const [w, h] = area;
    const tall = h * (1 + OVER * 2);
    const px = Math.min(2, devicePixelRatio || 1);
    const [cw, ch] = [Math.round(w * px), Math.round(tall * px)];
    if (sheet.width !== cw || sheet.height !== ch) {
      Object.assign(sheet, { width: cw, height: ch });
      sheet.style.cssText = `width:${w}px;height:${tall}px;top:${-h * OVER}px`;
    }
    sharp = px;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, cw, ch);
    pen.imageSmoothingQuality = "medium";
    DRAW[way]();
  }

  let way = "Möbius";
  const EACH = { Curl: 0.98, Reel: 1.06, Möbius: 1.05, Ring: 0.92 }; // how far a swipe is
  const FROM = { Curl: 3.4, Reel: 1.6, Möbius: 3.4, Ring: 3.4 };
  function place() {
    area = [ring.clientWidth, ring.clientHeight];
    if (way === "Ring") plain();
    else draw_paper();
    face(wrap(Math.round(pos.at)));
  }
  const show_way = (name) => {
    way = name;
    ring.dataset.way = name;
    shots.forEach((s) => (s.style.cssText = ""));
    pos.at = pos.to - FROM[name];
    pos.v = 0;
    for (const b of $$(".ways button")) b.setAttribute("aria-pressed", b.textContent === name);
    place();
    wake();
  };
  dark.addEventListener?.("change", () => {
    for (const key in prints) delete prints[key];
    place();
  });
  {
    const bar = make("div", "ways");
    bar.append(make("span", "", "Compare:"));
    for (const name of [...Object.keys(DRAW), "Ring"]) {
      const b = make("button", "", name);
      b.type = "button";
      b.onclick = () => show_way(name);
      bar.append(b);
    }
    $("#work .page").append(bar);
  }
  const go = (to) => {
    pos.to = to;
    wake();
  };

  if (!Hand.still) {
    ring.classList.add("round");
    // It spins in the first time.
    ring.append(sheet);
    fit(ring, () => {
      wide = shots[0].offsetWidth;
      ring.style.perspective = `${wide * 3.5}px`;
      for (const key in prints) delete prints[key];
      show_way(way);
    });
    scene(ring, (dt) => {
      flow.to = way === "Curl" ? clamp(Math.abs(pos.v) / 9) : 0;
      const airy = flow.tick(dt);
      if (hold) return false;
      const moving = pos.tick(dt) || airy;
      if (moving) place();
      return moving;
    });
    ring.addEventListener("pointerdown", (event) => {
      if (event.button || !event.isPrimary) return;
      hold = {
        id: event.pointerId,
        x: event.clientX,
        from: pos.at,
        moves: [[event.timeStamp, event.clientX]],
      };
      slid = false;
    });
    ring.addEventListener("pointermove", (event) => {
      if (!hold || event.pointerId !== hold.id) return;
      const dx = event.clientX - hold.x;
      if (!slid && Math.abs(dx) < 7) return;
      if (!slid) {
        slid = true;
        nudge.used();
        ring.setPointerCapture(event.pointerId);
      }
      hold.moves.push([event.timeStamp, event.clientX]);
      hold.moves = hold.moves.slice(-5);
      pos.at = hold.from - dx / (wide * EACH[way]);
      place();
    });
    const let_go = () => {
      if (!hold) return;
      const [a, b] = [hold.moves[0], hold.moves.at(-1)];
      // A flick keeps going, by how fast you let go.
      const v = slid
        ? -((b[1] - a[1]) / Math.max(12, b[0] - a[0]) / (wide * EACH[way])) * 1000
        : 0;
      hold = null;
      if (!slid) return;
      pos.v = clamp(v, -14, 14);
      go(Math.round(pos.at + clamp(v * 0.24, -4, 4)));
    };
    ring.addEventListener("pointerup", let_go);
    ring.addEventListener("pointercancel", let_go);
  }
  const nudge = hint(
    ring,
    () => {
      pos.v += 2.4;
      wake();
    },
    2,
  );
  ring.dataset.rest = "";
  shots.forEach((shot, i) => {
    shot.addEventListener("click", (event) => {
      if (slid && event.detail) return void (slid = false);
      nudge.used();
      if (Hand.still || i === front) return look(i);
      let off = wrap(i - pos.at);
      if (off > N / 2) off -= N;
      go(Math.round(pos.at + off));
    });
  });
  ring.addEventListener("keydown", (event) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by || Hand.still) return;
    event.preventDefault();
    go(Math.round(pos.to) + by);
    shots[wrap(Math.round(pos.to))].focus({ preventScroll: true });
  });

  /* ---------- up close ----------
     Pinch, double-tap or scroll to zoom. Slide sideways for the next one, and
     down to put it back. */
  const box = $("#look");
  const big = $("img", box);
  const said = $("p", box);
  let which = 0;
  let view = { x: 0, y: 0, z: 1 };
  let quick = 0;
  const fingers = new Map();
  const show = (ease = false) => {
    big.style.transition = ease
      ? "transform .28s cubic-bezier(.2,.8,.2,1)"
      : "";
    big.style.transform = `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.z})`;
  };
  // Never lets the picture drift off the screen.
  const keep = () => {
    const [x, y] = [
      Math.max(0, (big.offsetWidth * view.z - innerWidth) / 2),
      Math.max(0, (big.offsetHeight * view.z - innerHeight) / 2),
    ];
    view.x = clamp(view.x, -x, x);
    view.y = clamp(view.y, -y, y);
  };
  const zoom = (z, cx, cy) => {
    z = clamp(z, 1, 5);
    const [ox, oy] = [cx - innerWidth / 2, cy - innerHeight / 2];
    const k = z / view.z;
    view = { x: ox - (ox - view.x) * k, y: oy - (oy - view.y) * k, z };
  };
  function fill(i) {
    which = wrap(i);
    const small = $("img", shots[which]);
    big.src = small.dataset.big;
    big.alt = small.alt;
    big.width = small.dataset.wide;
    big.height = small.dataset.wide * 0.625;
    said.replaceChildren(make("b", "", small.alt));
    const links = small.dataset.links ? JSON.parse(small.dataset.links) : [];
    for (const [text, href] of links)
      said.append(Object.assign(make("a", "", text), { href }));
    view = { x: 0, y: 0, z: 1 };
    show();
  }
  function look(i) {
    fill(i);
    const from = $("img", shots[i]).getBoundingClientRect();
    box.showModal();
    if (Hand.still || !big.animate) return;
    const to = big.getBoundingClientRect();
    big.animate(
      [
        {
          transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})`,
        },
        { transform: "none" },
      ],
      { duration: 420, easing: "cubic-bezier(.2,.85,.25,1)" },
    );
  }
  const next = (by) => {
    fill(which + by);
    if (!Hand.still) {
      go(Math.round(pos.to) + by);
      big.animate?.(
        [
          { transform: `translateX(${by * 70}px)`, opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 260, easing: "ease-out" },
      );
    }
  };
  $("button", box).onclick = () => box.close();
  box.addEventListener("click", (event) => event.target === box && box.close());
  box.onkeydown = ({ key }) => {
    if (key === "ArrowLeft") next(-1);
    if (key === "ArrowRight") next(1);
  };
  box.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      zoom(
        view.z * Math.exp(-event.deltaY * 0.004),
        event.clientX,
        event.clientY,
      );
      keep();
      show();
    },
    { passive: false },
  );
  big.onpointerdown = (event) => {
    if (event.button) return;
    big.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    big.start = { x: event.clientX, y: event.clientY, moved: false };
  };
  big.onpointermove = (event) => {
    const old = fingers.get(event.pointerId);
    if (!old) return;
    const now = [event.clientX, event.clientY];
    if (fingers.size === 2) {
      const other = [...fingers].find(([id]) => id !== event.pointerId)[1];
      const far = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
      zoom(
        (view.z * far(now)) / far(old),
        (now[0] + other[0]) / 2,
        (now[1] + other[1]) / 2,
      );
      big.start.moved = "pinch";
    }
    view.x += (now[0] - old[0]) / fingers.size;
    view.y += (now[1] - old[1]) / fingers.size;
    if (Math.hypot(now[0] - big.start.x, now[1] - big.start.y) > 8)
      big.start.moved ||= true;
    fingers.set(event.pointerId, now);
    show();
  };
  big.onpointerup = big.onpointercancel = (event) => {
    if (!fingers.delete(event.pointerId) || fingers.size) return;
    const { x, y, moved } = big.start;
    const [dx, dy] = [event.clientX - x, event.clientY - y];
    if (!moved) {
      const twice = event.timeStamp - quick < 320;
      quick = twice ? 0 : event.timeStamp;
      if (twice) {
        if (view.z > 1.05) view = { x: 0, y: 0, z: 1 };
        else zoom(2.7, event.clientX, event.clientY);
      }
    } else if (view.z <= 1.05 && moved !== "pinch") {
      if (Math.abs(dy) > 90 && Math.abs(dy) > Math.abs(dx)) return box.close();
      if (Math.abs(dx) > 50) return next(dx < 0 ? 1 : -1);
    }
    keep();
    show(true);
  };
  big.draggable = false;
}
