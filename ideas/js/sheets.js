"use strict";
/* ---------- rough idea, prototype, finished ----------
   Sheets the size of the screen, with the old work underneath. Each new one
   unrolls over the last from a
   corner, with everything in the same place, so you watch the same thing get
   better. The last one stays put and leaves with the page, and its corner
   curls back on the way out. The side your finger is on lifts first, and
   scrolling faster makes a bigger, looser roll. */
// How far down the screen the last sheet reaches at x.
const Sheets = { lip: () => $("#sheets").getBoundingClientRect().bottom };
{
  const root = $("#sheets");
  const stage = $(".stage", root);
  const all = $$(".sheet", stage);
  const [, one, two, three] = all;
  const down = [one, two, three];
  sketchCard($(".hold", one));
  $(".hold", two).append(trailCard(false));
  $(".hold", three).append(trailCard(true));
  markup($(".proto", two), two);
  all.forEach((sheet, i) => (sheet.style.zIndex = i + 1));

  let W = 0;
  let H = 0;
  // Where in the scroll each sheet comes down, and which corner it starts from.
  const TIMES = [
    [0.07, 0.27],
    [0.38, 0.58],
    [0.71, 0.92],
  ];
  const SIDES = [-1, 1, -1];
  // How far it leans, and which way. Without a finger, each keeps its own corner.
  const lean = (own, base) => {
    const f = finger.side.at;
    const led = f * 0.8 + own * 0.3 * (1 - Math.abs(f));
    return mix(own * base, led, finger.known.at);
  };
  const rush = new Spring(0, 70, 15); // 1 when the page is flying by
  const place = TIMES.map(() => new Spring(0, 260, 32));
  const curl = new Spring(0, 120, 21);

  const art = $(".curl", stage);
  const pen = art.getContext?.("2d");
  let clean = true;
  function wipe() {
    if (clean) return;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, art.width, art.height);
    clean = true;
  }
  function ready() {
    if (!clean) return;
    const k = Math.min(devicePixelRatio || 1, 2);
    if (art.width !== Math.round(W * k) || art.height !== Math.round(H * k)) {
      art.width = Math.round(W * k);
      art.height = Math.round(H * k);
    }
    pen.setTransform(k, 0, 0, k, 0, 0);
    clean = false;
  }

  /* ---------- paper around a cylinder ----------
     (ux, uy) points at the end of the sheet that's off the ground. The sheet is
     flat up to `line`, then goes around a cylinder of radius r. If it's rolled
     it keeps going around. If not, it lies back down on itself. Every dot on
     the back is drawn where it really ends up, so you can see it turn. */
  const GRID = 22;
  const TAU = Math.PI * 2;
  const point = (u, a, t) => [u[0] * a + u[1] * t, u[1] * a - u[0] * t];
  const page = () => [
    [0, 0],
    [W, 0],
    [W, H],
    [0, H],
  ];
  const beyond =
    (u, a) =>
    ([x, y]) =>
      x * u[0] + y * u[1] - a;
  const before =
    (u, a) =>
    ([x, y]) =>
      a - x * u[0] - y * u[1];
  // The two ends of the strip of paper that lies at `a`.
  function strip(u, a) {
    let [lo, hi] = [-1e5, 1e5];
    const keep = (base, step, max) => {
      step ||= 1e-9;
      const [p, q] = [-base / step, (max - base) / step];
      lo = Math.max(lo, Math.min(p, q));
      hi = Math.min(hi, Math.max(p, q));
    };
    keep(u[0] * a, u[1], W);
    keep(u[1] * a, -u[0], H);
    return [lo, hi];
  }
  const trace = (points) => {
    pen.beginPath();
    points.forEach(([x, y], i) => pen[i ? "lineTo" : "moveTo"](x, y));
    pen.closePath();
  };
  const across = (u, from, to, stops) => {
    const g = pen.createLinearGradient(
      ...point(u, from, 0),
      ...point(u, to, 0),
    );
    stops.forEach(([o, c]) => g.addColorStop(clamp(o), c));
    return g;
  };
  // One piece of the back, from `d0` to `d1` along the paper.
  function outline(u, line, d0, d1, at) {
    const [left, right] = [[], []];
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const d = mix(d0, d1, i / n);
      const [lo, hi] = strip(u, line + d);
      if (hi < lo) continue;
      left.push(point(u, line + at(d), lo));
      right.push(point(u, line + at(d), hi));
    }
    return left.length > 1 && [...left, ...right.reverse()];
  }
  function piece(u, line, d0, d1, at, fill) {
    const shape = outline(u, line, d0, d1, at);
    if (!shape) return;
    trace(shape);
    pen.fillStyle = fill;
    pen.fill();
    pen.strokeStyle = token("--back-edge");
    pen.lineWidth = 1;
    pen.stroke();
    pen.beginPath();
    for (let x = GRID / 2; x < W; x += GRID)
      for (let y = GRID / 2; y < H; y += GRID) {
        const d = x * u[0] + y * u[1] - line;
        if (d < d0 || d > d1) continue;
        const [px, py] = point(u, line + at(d), x * u[1] - y * u[0]);
        pen.moveTo(px + 1.25, py);
        pen.arc(px, py, 1.25, 0, TAU);
      }
    pen.fillStyle = token("--back-dot");
    pen.fill();
  }
  const tones = () =>
    ["--back-1", "--back-2", "--back-3", "--back-4"].map(token);
  const shadow = (u, from, to, dark) => {
    const [lo, hi] = [-3 * (W + H), 3 * (W + H)];
    trace([
      point(u, from, lo),
      point(u, from, hi),
      point(u, to, hi),
      point(u, to, lo),
    ]);
    pen.fillStyle = across(u, from, to, [
      [0, `rgba(0,0,0,${dark})`],
      [0.3, `rgba(0,0,0,${dark * 0.52})`],
      [0.65, `rgba(0,0,0,${dark * 0.17})`],
      [1, "rgba(0,0,0,0)"],
    ]);
    pen.fill();
  };

  // The shadow that the lifted part leaves on its own sheet, and not on what's
  // below. A few wide, faint outlines, because a real blur is slow on a phone.
  const SOFT = [
    [44, 0.012],
    [32, 0.024],
    [22, 0.036],
    [13, 0.045],
    [6, 0.05],
  ];
  function under(u, front, line, d0, d1, at) {
    const shape = outline(u, line, d0, d1, at);
    if (!shape) return;
    pen.save();
    trace(cut(page(), before(u, front)));
    pen.clip();
    pen.translate(0, -3);
    trace(shape);
    pen.lineJoin = "round";
    for (const [wide, dark] of SOFT) {
      pen.lineWidth = wide;
      pen.strokeStyle = `rgba(0,0,0,${dark})`;
      pen.stroke();
    }
    pen.restore();
  }

  /* ---------- a sheet unrolling ---------- */
  function measure(i, v) {
    const sheet = down[i];
    const open = v >= 0.999;
    sheet.style.visibility = v <= 0.001 ? "hidden" : "visible";
    if (v <= 0.001 || open)
      return void (sheet.style.clipPath = open
        ? "none"
        : "polygon(0 0,0 0,0 0)");
    const slant = lean(-SIDES[i], 0.62 + 0.05 * Math.sin(v * 4));
    const u = [-Math.sin(slant), -Math.cos(slant)];
    const reach = page().map(([x, y]) => x * u[0] + y * u[1]);
    const [near, far] = [Math.min(...reach), Math.max(...reach)];
    // Less left on the roll as it goes, so it gets thinner.
    const r =
      9 + clamp(W * 0.08, 32, 64) * Math.sqrt(1 - v) * (0.9 + 0.45 * rush.at);
    const line = mix(near - r * 1.4, far, v);
    const up = far - line;
    const front = line + (up > (Math.PI * r) / 2 ? r : r * Math.sin(up / r));
    sheet.style.clipPath = clip(cut(page(), before(u, front)));
    return { u, line, r, up, front };
  }
  // The front of a sheet gets darker as it bends away.
  function darken(u, line, front, r) {
    const lit = cut(cut(page(), before(u, front)), beyond(u, line - r * 0.9));
    if (lit.length < 3) return;
    trace(lit);
    pen.fillStyle = across(u, line - r * 0.9, line + r, [
      [0, "#0000"],
      [0.5, "#0000000d"],
      [0.78, "#0000002e"],
      [1, "#00000070"],
    ]);
    pen.fill();
  }
  function lay({ u, line, r, up, front }, later) {
    ready();
    pen.save();
    if (later) {
      // Anything the next sheet has already covered stays covered.
      trace(cut(page(), beyond(later.u, later.front)));
      pen.clip();
    }
    shadow(u, front - 1, line + r * 2.9, 0.27);
    darken(u, line, front, r);
    const [b1, b2, b3, b4] = tones();
    const fill = across(u, line - r, line + r, [
      [0, b3],
      [0.16, b2],
      [0.42, b1],
      [0.62, b2],
      [0.86, b3],
      [1, b4],
    ]);
    const at = (d) => r * Math.sin(d / r);
    if (up > Math.PI * r * 0.5)
      under(
        u,
        front,
        line,
        Math.PI * r * 0.5,
        Math.min(up, Math.PI * r * 1.5),
        at,
      );
    for (let k = Math.ceil(up / (TAU * r)); k >= 0; k--) {
      const d0 = (k + 0.25) * TAU * r;
      const d1 = Math.min(up, (k + 0.75) * TAU * r);
      if (d1 > d0) piece(u, line, d0, d1, at, fill);
    }
    pen.restore();
  }

  /* ---------- the last one's corner ---------- */
  function bend(q) {
    if (q <= 0.0005) {
      three.style.clipPath = "none";
      Sheets.lip = () => spot(stage).bottom;
      return;
    }
    ready();
    const slant = lean(1, mix(0.74, 0.5, smooth(q)));
    const u = [Math.sin(slant), Math.cos(slant)];
    const far = Math.max(0, W * u[0]) + H * u[1];
    const up = q * Math.min(far * 0.42, H * 0.46) * (0.94 + 0.3 * rush.at);
    const r = clamp(W * 0.07, 26, 64) * mix(0.5, 1, smooth(q));
    const line = far - up;
    const front = line + (up > (Math.PI * r) / 2 ? r : r * Math.sin(up / r));
    three.style.clipPath = clip(cut(page(), before(u, front)));
    Sheets.lip = (x) =>
      spot(stage).top + Math.min(H, (front - x * u[0]) / u[1]);
    // Its shadow on what's underneath.
    pen.save();
    trace(cut(page(), beyond(u, front)));
    pen.clip();
    shadow(u, front - 1, front + r * 2.4, 0.42);
    pen.globalCompositeOperation = "destination-out";
    const fade = pen.createLinearGradient(0, H * 0.72, 0, H);
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "#000");
    pen.fillStyle = fade;
    pen.fillRect(0, H * 0.72, W, H * 0.28);
    pen.restore();
    darken(u, line, front, r);
    const half = (Math.PI * r) / 2;
    if (up <= half) return;
    const at = (d) => (d < Math.PI * r ? r * Math.sin(d / r) : Math.PI * r - d);
    const [b1, b2, b3, b4] = tones();
    const from = Math.min(line, line + at(up));
    const o = (a) => (a - from) / (line + r - from);
    const fill = across(u, from, line + r, [
      [0, b2],
      [o(line - r * 0.6), b2],
      [o(line + r * 0.1), b1],
      [o(line + r * 0.66), b3],
      [1, b4],
    ]);
    under(u, front, line, half, up, at);
    piece(u, line, half, up, at, fill);
  }

  function tick(dt, fresh) {
    W = Math.round(spot(stage).width);
    H = Math.round(spot(stage).height);
    const p = through(root, H);
    place.forEach((s, i) => (s.to = part(p, ...TIMES[i])));
    const gone = clamp((H - spot(stage).bottom) / H);
    curl.to = smooth(part(gone, 0.02, 0.5));
    rush.to = clamp(Math.abs(pace) / 2.4);
    if (fresh) {
      // Coming in from further down the page: it's all in place already.
      place.forEach((s) => (s.at = s.to));
      curl.at = curl.to;
    }
    let moving = place.map((s) => s.tick(dt)).some(Boolean);
    moving = [curl.tick(dt), rush.tick(dt)].some(Boolean) || moving;
    // It peels up from flat, however fast you got here.
    if (place[2].at < 0.999) curl.at = curl.v = 0;
    const v = place.map((s) => clamp(s.at));
    wipe();
    const rolls = v.map((t, i) => measure(i, t));
    rolls.forEach(
      (roll, i) => roll && !(v[i + 1] >= 0.999) && lay(roll, rolls[i + 1]),
    );
    if (v[2] >= 0.999) bend(clamp(curl.at));
    const now = v[2] > 0.5 ? 3 : v[1] > 0.5 ? 2 : v[0] > 0.5 ? 1 : 0;
    root.dataset.at = now;
    all.forEach((sheet, i) => {
      if (i && v[i - 1] >= 0.96 && sheet.dataset.open === undefined) {
        sheet.dataset.open = ""; // the roll is out of the way: start writing
        sheet.dispatchEvent(new Event("open"));
      }
      sheet.inert = i !== now; // no tabbing into buttons nobody can see
      // Whatever is completely covered is gone, so nothing shows through the curl.
      if (i < 3) sheet.classList.toggle("under", v[i] >= 0.999);
    });
    return moving;
  }
  if (!Hand.still && pen) scene(root, tick);
}
