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
    return (prints[key] = [make_one(size), make_one(size / 3)]);
  }
  const holes = (p, w, h) => {
    p.fillStyle = token("--desk");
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

  // One piece: a, b along the top, c, d along the bottom.
  function piece(sizes, u0, u1, v0, v1, a, b, c, d, shade) {
    const ax = (b[0] - a[0] + d[0] - c[0]) / 2;
    const ay = (b[1] - a[1] + d[1] - c[1]) / 2;
    const bx = (c[0] - a[0] + d[0] - b[0]) / 2;
    const by = (c[1] - a[1] + d[1] - b[1]) / 2;
    const la = Math.hypot(ax, ay);
    const lb = Math.hypot(bx, by);
    if (la < 0.05 || lb < 0.05) return;
    const x = (a[0] + b[0] + c[0] + d[0]) / 4 - ax / 2 - bx / 2;
    const y = (a[1] + b[1] + c[1] + d[1]) / 4 - ay / 2 - by / 2;
    pen.setTransform(ax * sharp, ay * sharp, bx * sharp, by * sharp, x * sharp, y * sharp);
    // A hair wider than it is, so no light comes through between pieces.
    const ga = Math.min(0.5, 0.45 / la);
    const gb = v1 - v0 < 1 ? Math.min(0.5, 0.45 / lb) : 0;
    if (shade > 0.012) {
      pen.fillStyle = dark.matches ? "#0b0b0d" : "#4b463c";
      pen.fillRect(-ga, -gb, 1 + 2 * ga, 1 + 2 * gb);
      pen.globalAlpha = 1 - shade;
    }
    const c0 = sizes[la * sharp < (sizes[1].width * (u1 - u0)) * 1.15 ? 1 : 0];
    pen.drawImage(c0, u0 * c0.width, v0 * c0.height, (u1 - u0) * c0.width, (v1 - v0) * c0.height, -ga, -gb, 1 + 2 * ga, 1 + 2 * gb);
    pen.globalAlpha = 1;
  }
  function blank(a, b, c, d, color, shade) {
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.beginPath();
    pen.moveTo(a[0], a[1]);
    pen.lineTo(b[0], b[1]);
    pen.lineTo(d[0], d[1]);
    pen.lineTo(c[0], c[1]);
    pen.closePath();
    pen.fillStyle = pen.strokeStyle = color;
    pen.lineWidth = 0.7;
    pen.fill();
    pen.stroke();
    if (shade > 0.012) {
      pen.fillStyle = `rgb(40 36 28 / ${shade.toFixed(3)})`;
      pen.fill();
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
    mid = [w / 2, h * (0.5 + OVER) + Math.min(h * 0.15, R * 0.27)];
    const P = PRINT.Curl;
    const [W, H] = [P.w * wide, P.h * wide];
    ground(w / 2, mid[1] + H * 0.62, wide * 0.85, wide * 0.09, 0.16);
    const order = shots.map((_, i) => [i, near(i)]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
    for (const [i, off] of order) {
      const a = off * STEP;
      const cos = Math.cos(a);
      const back = (1 - cos) * R;
      const t = cos < 0 ? a - Math.PI * Math.sign(a) : a;
      const [ct, st] = [Math.cos(t), Math.sin(t)];
      const at = (x, y, z) => see([Math.sin(a) * R + x * ct + z * st, y - back * 0.27, -back - x * st + z * ct]);
      const [mx, my] = at(0, 0, 0);
      under(i, mx, my, far / (far + back), cos * 50 + 50);
      const sizes = print("Curl", i);
      if (!sizes || Math.abs(ct) < 0.03) continue;
      const lean = 0.62 + odd(i, 1) * 0.36; // which way the corner rolls
      const [dx, dy] = [Math.cos(lean), Math.sin(lean)];
      const open = smooth(clamp(Math.abs(ct) * 1.6));
      const lift = (0.2 + odd(i, 2) * 0.09 + flow.at * 0.16) * wide * open;
      const tight = wide * (0.1 + odd(i, 3) * 0.035);
      const most = (W / 2) * dx + (H / 2) * dy;
      const bow = wide * 0.03 * open * (1 + flow.at * 2);
      const bend = (u, v) => {
        let x = (u - 0.5) * W;
        let y = (v - 0.5) * H;
        let z = bow * (2 * u - 1) ** 2;
        const d = x * dx + y * dy - (most - lift);
        if (d > 0) {
          const q = d / tight;
          const back_to = tight * Math.sin(q) - d;
          x += dx * back_to;
          y += dy * back_to;
          z += tight * (1 - Math.cos(q));
        }
        return [x, y, z, d];
      };
      const close = cos > 0.3;
      const [nu, nv] = close ? [14, 9] : [8, 5];
      const grid = [];
      for (let r = 0; r <= nv; r++)
        for (let c = 0; c <= nu; c++) {
          const b = bend(c / nu, r / nv);
          const p = at(b[0], b[1], b[2]);
          p[3] = b[3];
          p[4] = b[2];
          grid.push(p);
        }
      const dim = (1 - cos) * 0.2;
      const cells = [];
      for (let r = 0; r < nv; r++)
        for (let c = 0; c < nu; c++) {
          const k = r * (nu + 1) + c;
          cells.push([grid[k][4] + grid[k + nu + 2][4], r, c, k]);
        }
      cells.sort((p, q) => p[0] - q[0]);
      for (const [, r, c, k] of cells) {
        const [p, q, s, e] = [grid[k], grid[k + 1], grid[k + nu + 1], grid[k + nu + 2]];
        const d = (p[3] + e[3]) / 2;
        const roll = d / tight;
        const shade = d > 0 ? 0.3 * Math.sin(Math.min(roll, 1.57)) ** 2 : 0.13 * clamp(1 + d / (wide * 0.13)) ** 2;
        if (turns(p, q, s) + turns(q, e, s) > 0) piece(sizes, c / nu, (c + 1) / nu, r / nv, (r + 1) / nv, p, q, s, e, clamp(dim + shade * open));
        else blank(p, q, s, e, BACK(), clamp(dim + 0.26 - 0.2 * clamp(roll - 1.57)));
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
        const edge = {
          t: see([at[0] + up[0] * half, at[1] + up[1] * half, at[2] + up[2] * half]),
          b: see([at[0] - up[0] * half, at[1] - up[1] * half, at[2] - up[2] * half]),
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
      piece(sizes, (j - 1) / slices, j / slices, 0, 1, a.t, b.t, a.b, b.b, clamp(light));
    }
  }

  /* A strip of film paper, fed from one roll to the other. */
  function reel() {
    const [w, h] = area;
    const P = PRINT.Reel;
    const each = P.w * wide;
    const r = Math.min(w * 0.115, 105);
    const flat = Math.min(w / 2 - r * 0.92, 560);
    const pitch = 0.2; // you look down on it a little
    const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
    const tip = ([x, y, z]) => [x, y * cp + z * sp, z * cp - y * sp];
    far = wide * 4;
    mid = [w / 2, h * (0.5 + OVER) + r * 0.25];
    const half = (P.h * wide) / 2;
    ground(w / 2, mid[1] + half * 1.12, flat + r * 1.6, r * 0.55, 0.17);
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
      const flat = 1.42;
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
    const rise = wide * 0.62;
    mid = [w / 2, h * (0.5 + OVER) + rise * 0.36];
    ground(w / 2, mid[1] + P.h * wide * 0.66, wide * 0.95, wide * 0.1, 0.16);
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
      20,
      N / 2,
      (z) => clamp(-z / (2 * size)) * 0.3,
    );
  }
  const DRAW = { Curl: curl, Reel: reel, Möbius: twist };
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

  let way = "Curl";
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
      pos.at = hold.from - dx / (wide * 0.92);
      place();
    });
    const let_go = () => {
      if (!hold) return;
      const [a, b] = [hold.moves[0], hold.moves.at(-1)];
      // A flick keeps going, by how fast you let go.
      const v = slid
        ? -((b[1] - a[1]) / Math.max(12, b[0] - a[0]) / (wide * 0.92)) * 1000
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
