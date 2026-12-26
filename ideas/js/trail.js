"use strict";
/* ---------- the trail map ----------
   One small app, shown three ways: a pencil sketch you can rub out, a plain
   prototype you can write on, and the real thing. Pick a trail in one and it's
   picked in the others. */
const trip = { trail: 1, by: "Walk", at: 0, going: false };
const TRAILS = [
  {
    name: "Lake loop",
    miles: 1.2,
    up: 40,
    hills: [20, 28, 34, 30, 38, 46, 36, 30, 24, 20],
    way: [
      [150, 150],
      [176, 122],
      [166, 84],
      [180, 46],
      [220, 28],
      [262, 42],
      [274, 78],
      [250, 108],
      [208, 116],
      [176, 134],
    ],
  },
  {
    name: "Creek loop",
    miles: 2.8,
    up: 90,
    hills: [20, 16, 12, 24, 48, 78, 92, 60, 30, 20],
    way: [
      [150, 150],
      [120, 162],
      [92, 152],
      [64, 164],
      [34, 146],
      [24, 116],
      [46, 94],
      [78, 104],
      [100, 126],
      [126, 134],
    ],
  },
  {
    name: "Ridge loop",
    miles: 4.6,
    up: 310,
    hills: [20, 60, 120, 190, 260, 320, 280, 230, 250, 160, 80, 20],
    way: [
      [150, 150],
      [134, 118],
      [114, 92],
      [82, 70],
      [48, 58],
      [36, 30],
      [70, 14],
      [108, 28],
      [138, 14],
      [160, 34],
      [148, 68],
      [156, 108],
    ],
  },
];
const SPEED = { Walk: 3, Bike: 9 };
const minutes = () => (TRAILS[trip.trail].miles / SPEED[trip.by]) * 60;
const clockTime = (m) =>
  m < 60 ? `${Math.round(m)} min` : `${(m / 60) | 0} hr ${Math.round(m % 60)}`;

// A smooth loop through the points, as places along it and as a path.
for (const trail of TRAILS) {
  const w = trail.way;
  const n = w.length;
  trail.line = [];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => w[(i + k + n) % n]);
    for (let k = 0; k < 12; k++) {
      const t = k / 12;
      trail.line.push(
        [0, 1].map(
          (q) =>
            0.5 *
            (2 * b[q] +
              (c[q] - a[q]) * t +
              (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
              (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t),
        ),
      );
    }
  }
  trail.line.push([...w[0]]);
  let far = 0;
  trail.far = trail.line.map((p, i) => {
    if (i)
      far += Math.hypot(
        p[0] - trail.line[i - 1][0],
        p[1] - trail.line[i - 1][1],
      );
    return far;
  });
  trail.far = trail.far.map((d) => d / far);
  trail.d = `M${trail.line.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}`;
}
function along(trail, t) {
  const i = Math.max(
    1,
    trail.far.findIndex((d) => d >= t),
  );
  const [a, b] = [trail.far[i - 1], trail.far[i]];
  const k = clamp((t - a) / (b - a || 1));
  return [0, 1].map((q) => mix(trail.line[i - 1][q], trail.line[i][q], k));
}
function height(trail, t) {
  const x = clamp(t) * (trail.hills.length - 1);
  const i = Math.min(trail.hills.length - 2, x | 0);
  return mix(trail.hills[i], trail.hills[i + 1], smooth(x - i));
}
// The hills from the side, w wide and h tall.
const level = (trail, t, h) =>
  h -
  (height(trail, t) / Math.max(150, ...trail.hills.map((n) => n * 1.06))) * h;
const profile = (trail, w, h) =>
  Array.from({ length: 41 }, (_, i) => [(i / 40) * w, level(trail, i / 40, h)]);

const watchers = [];
const watch = (then) => (watchers.push(then), then());
function change(next) {
  Object.assign(trip, next);
  watchers.forEach((then) => then());
}

/* ---------- the two maps ---------- */
function plainMap(svg) {
  el("ellipse", { cx: 222, cy: 72, rx: 34, ry: 26, class: "p-box" }, svg);
  const lake = el("text", { x: 222, y: 76, class: "p-word" }, svg);
  lake.textContent = "lake";
  el("path", { d: "M8 176H292", class: "p-line" }, svg);
  const note = el("text", { x: 12, y: 18, class: "p-word left" }, svg);
  note.textContent = "map";
  const lines = TRAILS.map((t) =>
    el("path", { d: t.d, class: "p-trail" }, svg),
  );
  const dot = el("rect", { width: 12, height: 12, class: "p-dot" }, svg);
  return () => {
    lines.forEach((l, i) => l.classList.toggle("on", i === trip.trail));
    const [x, y] = along(TRAILS[trip.trail], trip.at);
    dot.setAttribute("x", (x - 6).toFixed(1));
    dot.setAttribute("y", (y - 6).toFixed(1));
  };
}
function realMap(svg) {
  const land = (d, fill) => el("path", { d, fill }, svg);
  el("rect", { x: -80, y: -80, width: 460, height: 350, fill: "#e4ecd6" }, svg);
  land("M-80-80H150Q176 0 122 78T-10 122L-80 130Z", "#d5e3c1");
  land("M-80-80H122Q138-4 92 50T-6 88L-80 92Z", "#c7daae");
  land("M-80-80H90Q100 0 62 32T-80 56Z", "#b8cf9c");
  land("M176 196Q232 142 300 152T380 130V270H176Z", "#d5e3c1");
  el(
    "path",
    {
      d: "M-80 190Q10 200 46 178T112 182T196 120T258 96",
      stroke: "#a3cfe0",
      "stroke-width": 7,
    },
    svg,
  );
  el(
    "path",
    {
      d: "M190 74Q186 48 214 44T256 60T248 94T212 98T190 74Z",
      fill: "#a3cfe0",
    },
    svg,
  );
  el(
    "path",
    {
      d: "M202 70q6-5 12 0t12 0M222 84q6-5 12 0t12 0",
      stroke: "#fff",
      "stroke-width": 1.6,
      opacity: 0.75,
    },
    svg,
  );
  el(
    "path",
    {
      d: "M160 270Q158 200 150 172T206 162T380 176",
      stroke: "#fff",
      "stroke-width": 7,
    },
    svg,
  );
  const wood = [
    [18, 30],
    [58, 38],
    [96, 48],
    [122, 60],
    [20, 74],
    [66, 86],
    [104, 74],
    [176, 16],
    [196, 20],
    [286, 56],
    [288, 98],
    [272, 124],
    [60, 132],
    [82, 130],
    [48, 118],
    [232, 132],
    [248, 138],
    [8, 156],
    [100, 8],
    [20, 6],
  ];
  wood.forEach(([x, y], i) => {
    const s = 5 + (i % 3);
    el(
      "path",
      {
        d: `M${x - s} ${y}L${x} ${y - s * 2.1}L${x + s} ${y}Z`,
        fill: i % 2 ? "#7ea56a" : "#90b47a",
      },
      svg,
    );
  });
  const base = TRAILS.map((t) => el("path", { d: t.d, class: "r-trail" }, svg));
  const edge = el("path", { class: "r-edge" }, svg);
  const line = el("path", { class: "r-line", pathLength: 1 }, svg);
  const done = el("path", { class: "r-done", pathLength: 1 }, svg);
  const hits = TRAILS.map((t, i) => {
    const hit = el("path", { d: t.d, class: "r-hit" }, svg);
    hit.onclick = () => change({ trail: i, at: 0, going: false });
    return hit;
  });
  const lot = el("g", {}, svg);
  el(
    "rect",
    {
      x: 158,
      y: 156,
      width: 15,
      height: 15,
      rx: 4,
      fill: "#fff",
      stroke: "#1d5a45",
      "stroke-width": 1.4,
    },
    lot,
  );
  const p = el("text", { x: 165.5, y: 167.4, class: "r-p" }, lot);
  p.textContent = "P";
  const you = el("g", { class: "r-you" }, svg);
  el("circle", { r: 13, fill: "#2f6fe433" }, you);
  el(
    "circle",
    { r: 6.6, fill: "#2f6fe4", stroke: "#fff", "stroke-width": 2.6 },
    you,
  );
  let shown = -1;
  return () => {
    const trail = TRAILS[trip.trail];
    if (shown !== trip.trail) {
      shown = trip.trail;
      base.forEach((b, i) => (b.style.opacity = i === shown ? 0 : 1));
      hits.forEach((h, i) => h.classList.toggle("on", i === shown));
      for (const node of [edge, line, done]) node.setAttribute("d", trail.d);
      if (!Hand.still && line.animate)
        for (const node of [edge, line])
          node.animate(
            [
              { strokeDasharray: "0 2", opacity: 0.4 },
              { strokeDasharray: "1 2" },
            ],
            { duration: 620, easing: "cubic-bezier(.4,0,.2,1)" },
          );
    }
    done.setAttribute("stroke-dasharray", `${trip.at.toFixed(4)} 2`);
    const [x, y] = along(trail, trip.at);
    you.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  };
}

/* The prototype and the finished one have the same parts, in the same places. */
function trailCard(finished) {
  const card = make("div", finished ? "card real" : "card proto");
  const picks = (label, names, pick, is, className) => {
    const group = make("div", className);
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    const all = names.map((name, i) => {
      const b = make("button", "", name);
      b.type = "button";
      b.onclick = () => pick(i);
      group.append(b);
      return b;
    });
    watch(() => all.forEach((b, i) => b.setAttribute("aria-pressed", is(i))));
    return group;
  };
  const top = make("div", "c-top");
  const ways = Object.keys(SPEED);
  top.append(
    make("b", "", finished ? "Trail map" : "logo here"),
    picks(
      "How are you going?",
      ways,
      (i) => change({ by: ways[i] }),
      (i) => trip.by === ways[i],
      "c-by",
    ),
  );
  const map = make("div", "c-map");
  const svg = el("svg", { viewBox: "0 0 300 190", "aria-hidden": "true" }, map);
  const paint = (finished ? realMap : plainMap)(svg);
  const far = picks(
    "How far?",
    TRAILS.map((t) => `${t.miles} mi`),
    (i) => change({ trail: i, at: 0, going: false }),
    (i) => trip.trail === i,
    "c-row",
  );
  const facts = make("p", "c-facts");
  const [name, rest] = [make("b"), make("span")];
  facts.append(name, rest);

  // The hills. Slide along them and the dot goes with you.
  const hills = make("div", "c-hills");
  hills.tabIndex = 0;
  hills.setAttribute("role", "slider");
  hills.setAttribute("aria-label", "Where you are on the trail");
  hills.setAttribute("aria-valuemin", 0);
  hills.setAttribute("aria-valuemax", 100);
  const side = el(
    "svg",
    { viewBox: "0 0 264 46", "aria-hidden": "true" },
    hills,
  );
  const land = el("path", { class: "h-land" }, side);
  const past = el("path", { class: "h-past" }, side);
  const pin = el("g", { class: "h-pin" }, side);
  el("path", { d: "M0 0V46" }, pin);
  const bead = el("circle", { r: 4.4 }, pin);
  const slide = (event) => {
    const r = hills.getBoundingClientRect();
    change({ at: clamp((event.clientX - r.left) / r.width), going: false });
    wake();
  };
  hills.onpointerdown = (event) => {
    if (event.button) return;
    hills.setPointerCapture(event.pointerId);
    hills.onpointermove = slide;
    slide(event);
  };
  hills.onpointerup = hills.onpointercancel = () =>
    (hills.onpointermove = null);
  hills.onkeydown = (event) => {
    const by = { ArrowLeft: -0.05, ArrowRight: 0.05 }[event.key];
    if (!by) return;
    event.preventDefault();
    change({ at: clamp(trip.at + by), going: false });
  };

  const go = make("button", "c-go");
  go.type = "button";
  go.onclick = () => {
    if (Hand.still) return change({ at: trip.at < 1 ? 1 : 0 });
    change({ at: trip.at >= 1 ? 0 : trip.at, going: !trip.going });
    wake();
  };
  card.append(top, map, far, facts, hills, go);

  watch(() => {
    const trail = TRAILS[trip.trail];
    paint();
    name.textContent = finished ? trail.name : "about";
    rest.textContent = finished
      ? `${clockTime(minutes())}, ${trail.up} ft up`
      : clockTime(minutes());
    const points = profile(trail, 264, 46);
    const cut = trip.at * 264;
    const y = level(trail, trip.at, 46);
    const path = (list) =>
      `M0 46L${list.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}`;
    land.setAttribute("d", `${path(points)}V46Z`);
    past.setAttribute(
      "d",
      `${path([...points.filter(([x]) => x < cut), [cut, y]])}V46Z`,
    );
    pin.setAttribute("transform", `translate(${cut.toFixed(1)} 0)`);
    bead.setAttribute("cy", y.toFixed(1));
    hills.setAttribute("aria-valuenow", Math.round(trip.at * 100));
    hills.setAttribute(
      "aria-valuetext",
      `${(trail.miles * trip.at).toFixed(1)} of ${trail.miles} miles`,
    );
    go.textContent = trip.going
      ? `${(trail.miles * trip.at).toFixed(1)} of ${trail.miles} mi`
      : trip.at >= 1
        ? finished
          ? "You made it!"
          : "ok, it works"
        : trip.at > 0
          ? "Keep going"
          : "Go";
    go.classList.toggle("on", trip.at >= 1);
  });

  if (finished) {
    // While you're moving, the map leans back and follows you.
    const near = new Spring(0, 34, 11);
    const [px, py] = [new Spring(150, 40, 12), new Spring(95, 40, 12)];
    let was = "";
    scene(card, (dt) => {
      if (trip.going) {
        const at = Math.min(1, trip.at + dt / (3.4 + trip.trail * 1.5));
        change({ at, going: at < 1 });
      }
      near.to = trip.going ? 1 : 0;
      const [x, y] = along(TRAILS[trip.trail], trip.at);
      px.to = trip.going ? x : 150;
      py.to = trip.going ? y : 95;
      const moving = [near, px, py].map((s) => s.tick(dt)).some(Boolean);
      const k = near.at;
      const zoom = 1 + k * 0.85;
      const now =
        k < 0.001
          ? ""
          : `perspective(420px) rotateX(${(k * 34).toFixed(2)}deg) scale(${zoom.toFixed(3)}) translate(${((150 - px.at) * k).toFixed(2)}px, ${((104 - py.at) * k).toFixed(2)}px)`;
      if (now !== was) svg.style.transform = was = now;
      return moving || trip.going;
    });
    const nudge = hint(go, () => go.classList.add("wag"), 2);
    go.addEventListener("animationend", () => go.classList.remove("wag"));
    go.dataset.rest = "";
    card.addEventListener("pointerdown", () => nudge.used());
  }
  return card;
}

/* ---------- the sketch, and rubbing it out ----------
   300 by 440 like the cards that cover it. A coarse grid remembers where you
   rubbed and for how long, so scrolling still works while you do it. */
function sketchCard(parent) {
  const [SW, SH, GAP] = [300, 440, 30];
  const all = [];
  const go = (strokes, alpha = 1, width = 1.35, dash = []) =>
    all.push({
      path: strokes.map((s) => new Path2D(s.d)),
      alpha,
      width,
      dash,
    });
  const word = (text, x, y, size = 21) =>
    letters(text, { x, y, size, loose: 1.9 });
  // An earlier go at it, rubbed out.
  go(
    [
      line(30, 74, 190, 73),
      line(30, 98, 214, 98),
      line(30, 122, 168, 121),
      ...word("just a list?", 38, 66, 20),
    ],
    0.2,
  );
  go([box(3, 4, 292, 430, 22), box(6, 2, 290, 433, 26)]);
  go(word("trail map!!", 20, 33, 25));
  go([line(18, 41, 122, 38)]);
  go(word("walk / bike", 184, 32, 18));
  go([line(8, 46, 291, 45), line(9, 235, 291, 236)]);
  const down = ([x, y]) => [x, y + 45];
  // the map
  go([
    curve(
      [
        [192, 74],
        [188, 52],
        [214, 45],
        [254, 58],
        [250, 92],
        [214, 99],
        [193, 80],
        [190, 68],
      ].map(down),
    ),
  ]);
  go(word("lake", 206, 122, 19));
  go([
    curve(
      [
        [10, 184],
        [46, 178],
        [80, 184],
        [112, 180],
        [150, 158],
        [178, 132],
        [198, 104],
      ].map(down),
    ),
  ]);
  TRAILS.forEach((t, i) =>
    go(
      [curve([...t.way, t.way[0]].map(down))],
      i === 1 ? 1 : 0.8,
      i === 1 ? 2.3 : 1.35,
      i === 1 ? [] : [6, 5],
    ),
  );
  for (const [x, y] of [
    [58, 88],
    [84, 98],
    [118, 116],
    [30, 112],
  ])
    go([
      poly(
        [
          [x - 6, y],
          [x, y - 13],
          [x + 6, y],
          [x - 6, y],
        ],
        1.4,
      ),
    ]);
  go([line(143, 189, 157, 201), line(157, 188, 143, 202)], 1, 2);
  go(word("you!", 196, 222, 20));
  go(
    arrow(
      [
        [192, 216],
        [178, 214],
        [164, 203],
      ],
      8,
    ),
  );
  // the parts under it
  go([
    box(18, 246, 82, 32, 8),
    box(109, 245, 82, 34, 8),
    box(200, 247, 81, 31, 8),
  ]);
  go([
    ...word("lake", 40, 269, 20),
    ...word("creek", 126, 269, 20),
    ...word("ridge", 219, 269, 20),
  ]);
  go(word("how hilly??", 20, 308, 21));
  go([
    curve([
      [18, 362],
      [44, 352],
      [70, 358],
      [104, 336],
      [136, 326],
      [162, 344],
      [190, 338],
      [226, 356],
      [282, 361],
    ]),
    line(18, 367, 283, 366),
  ]);
  go(word("paper maps?", 172, 306, 19), 0.8);
  go([line(168, 301, 276, 298), line(170, 304, 272, 301)], 0.8);
  go([box(18, 379, 264, 40, 10), shade(23, 383, 254, 32, 9)]);

  const node = make("canvas", "sketch");
  node.setAttribute("aria-hidden", "true");
  parent.replaceChildren(node);
  const pen = node.getContext?.("2d");
  if (!pen || !window.Path2D) return;
  const page = make("canvas"); // the drawing, whole
  const CELL = 5;
  const [CW, CH] = [
    Math.ceil((SW + GAP * 2) / CELL),
    Math.ceil((SH + GAP * 2) / CELL),
  ];
  const rubbed = new Float32Array(CW * CH); // more than 1: gone. Then it fades back.
  const mask = make("canvas");
  mask.width = CW;
  mask.height = CH;
  const maskPen = mask.getContext("2d");
  const bits = maskPen.createImageData(CW, CH);
  let K = 0;
  let busy = false;
  let crumbs = [];
  function lay() {
    K = (parent.clientWidth / SW) * Math.min(devicePixelRatio || 1, 2);
    for (const c of [node, page]) {
      c.width = Math.round((SW + GAP * 2) * K);
      c.height = Math.round((SH + GAP * 2) * K);
    }
    const ink = page.getContext("2d");
    ink.setTransform(K, 0, 0, K, GAP * K, GAP * K);
    ink.lineCap = ink.lineJoin = "round";
    ink.strokeStyle = token("--pencil");
    for (const { path, alpha, width, dash } of all) {
      ink.setLineDash(dash);
      ink.globalAlpha = alpha;
      ink.lineWidth = width;
      path.forEach((p) => ink.stroke(p));
    }
    paint();
  }
  function paint() {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.globalCompositeOperation = "source-over";
    pen.clearRect(0, 0, node.width, node.height);
    pen.drawImage(page, 0, 0);
    if (!busy) return;
    for (let i = 0; i < rubbed.length; i++)
      bits.data[i * 4 + 3] = smooth(clamp(rubbed[i])) * 246; // a trace is left, like real pencil
    maskPen.putImageData(bits, 0, 0);
    pen.globalCompositeOperation = "destination-out";
    pen.imageSmoothingEnabled = true;
    pen.imageSmoothingQuality = "high";
    pen.drawImage(mask, 0, 0, CW * CELL * K, CH * CELL * K);
    pen.globalCompositeOperation = "source-over";
    pen.setTransform(K, 0, 0, K, GAP * K, GAP * K);
    pen.strokeStyle = token("--pencil");
    pen.lineWidth = 1.6;
    pen.lineCap = "round";
    for (const c of crumbs) {
      pen.globalAlpha = clamp(c.t * 2.4) * 0.8;
      pen.beginPath();
      pen.moveTo(c.x, c.y);
      pen.lineTo(c.x + Math.cos(c.a) * 4, c.y + Math.sin(c.a) * 4);
      pen.stroke();
    }
    pen.globalAlpha = 1;
  }
  const WIDE = 19;
  function rub(x0, y0, x1, y1) {
    const far = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(far / 6));
    for (let s = 1; s <= n; s++) {
      const [x, y] = [mix(x0, x1, s / n), mix(y0, y1, s / n)];
      const [cx, cy] = [(x + GAP) / CELL, (y + GAP) / CELL];
      const r = Math.ceil(WIDE / CELL) + 1;
      for (let j = Math.floor(cy - r); j <= cy + r; j++)
        for (let i = Math.floor(cx - r); i <= cx + r; i++) {
          if (i < 0 || j < 0 || i >= CW || j >= CH) continue;
          const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) * CELL;
          const k = clamp((WIDE - d) / 8 + 0.4) * 2.1;
          rubbed[j * CW + i] = Math.max(rubbed[j * CW + i], k);
        }
      if (crumbs.length < 26 && Math.random() < 0.28)
        crumbs.push({
          x: x + Hand.around(12),
          y: y + 8,
          a: Math.random() * 3,
          v: 12 + Math.random() * 30,
          t: 0.5 + Math.random() * 0.4,
        });
    }
    busy = true;
  }
  fit(parent, lay);
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", lay);
  if (Hand.still) return;
  let last = null;
  let ghost = null; // the hint: a swipe with nobody there
  const root = $("#sheets");
  scene(parent, (dt) => {
    const mine = root.dataset.at === "1";
    const r = spot(parent);
    const k = SW / (r.width || SW);
    let now = null;
    if (mine && finger.down)
      now = [(finger.x - r.left) * k, (finger.y - r.top) * k];
    if (ghost) {
      ghost.t += dt / 0.75;
      const t = smooth(clamp(ghost.t));
      now = [mix(36, 262, t), 150 + Math.sin(t * 9) * 26];
      if (ghost.t >= 1) ghost = null;
    }
    if (now && last) {
      const inside =
        now[0] > -40 && now[0] < SW + 40 && now[1] > -40 && now[1] < SH + 40;
      if (inside && Math.hypot(now[0] - last[0], now[1] - last[1]) > 0.8)
        rub(...last, ...now);
    }
    last = now;
    if (!busy) return !!ghost;
    let left = 0;
    for (let i = 0; i < rubbed.length; i++)
      if (rubbed[i] > 0)
        left = Math.max(left, (rubbed[i] = Math.max(0, rubbed[i] - dt * 0.62)));
    crumbs = crumbs.filter((c) => {
      c.t -= dt;
      c.v += 260 * dt;
      c.y += c.v * dt;
      return c.t > 0;
    });
    busy = left > 0 || crumbs.length > 0;
    paint();
    return busy;
  });
  parent.dataset.rest = "";
  const nudge = hint(
    parent,
    () => {
      if (root.dataset.at === "1") ghost = { t: 0 };
    },
    1,
  );
  addEventListener("touchmove", () => root.dataset.at === "1" && nudge.used(), {
    passive: true,
  });
}

/* ---------- writing on the prototype ----------
   Side to side draws. Up and down still scrolls the page. */
function markup(card, sheet) {
  const layer = el("svg", {
    viewBox: "0 0 300 440",
    class: "marks",
    "aria-hidden": "true",
  });
  card.after(layer);
  // What somebody already wrote on it.
  const first = () =>
    draw(
      layer,
      [
        ring(150, 261, 143, 26),
        ...arrow(
          [
            [287, 280],
            [297, 340],
            [287, 402],
            [252, 446],
          ],
          12,
        ),
      ],
      Hand.still
        ? { tool: "red" }
        : { tool: "red", speed: 820, at: 500, pause: 120 },
    );
  if (Hand.still || sheet.dataset.open !== undefined) first();
  else sheet.addEventListener("open", first, { once: true });
  if (Hand.still) return;
  const mine = [];
  let now = null;
  const at = (event) => {
    const r = card.getBoundingClientRect();
    return [
      ((event.clientX - r.left) / r.width) * 300,
      ((event.clientY - r.top) / r.height) * 440,
    ];
  };
  const shape = (p) => {
    const f = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    let d = `M${f(p[0])}`;
    for (let i = 1; i < p.length - 1; i++)
      d += `Q${f(p[i])} ${f([(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2])}`;
    return `${d}L${f(p.at(-1))}`;
  };
  const drop = () => {
    now?.node?.remove();
    now = null;
  };
  card.addEventListener("pointerdown", (event) => {
    if (event.button || !event.isPrimary) return;
    now = { id: event.pointerId, p: [at(event)], node: null };
  });
  card.addEventListener("pointermove", (event) => {
    if (!now || event.pointerId !== now.id) return;
    const all = event.getCoalescedEvents?.() ?? [];
    for (const e of all.length ? all : [event]) now.p.push(at(e));
    const [a, b] = [now.p[0], now.p.at(-1)];
    if (!now.node) {
      if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 7) return;
      now.node = el("path", {}, el("g", { class: "red" }, layer));
      card.setPointerCapture(event.pointerId);
    }
    now.node.setAttribute("d", shape(now.p));
  });
  card.addEventListener("pointercancel", drop); // the page took it: a scroll
  card.addEventListener("pointerup", () => {
    if (!now?.node) return void (now = null);
    mine.push(now.node.parentNode);
    if (mine.length > 24) mine.shift().remove();
    now = null;
    // That was a line, so it shouldn't also press a button.
    const stop = (e) => (e.stopPropagation(), e.preventDefault());
    card.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => card.removeEventListener("click", stop, true), 60);
  });
}
