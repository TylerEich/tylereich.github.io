"use strict";
/* ---------- the eraser and the marker ----------
   One lies next to the sketch and one next to the prototype. Drag it and it
   works where you drag it. Or tap it to pick it up, then use it anywhere on
   the drawing, and tap it again, or anywhere else, to put it down. Until you do,
   nothing here gets in the way of scrolling or of the buttons. */
function tool(hold, at, art, { angle, start, move, end }) {
  const root = $("#sheets");
  const pad = make("div", "pad"); // only there while you're holding it
  const box = make("div", "desk");
  const node = make("div", "tool");
  node.append(art);
  box.append(node);
  box.setAttribute("aria-hidden", "true");
  hold.append(pad, box);
  const x = new Spring(0, 210, 25);
  const y = new Spring(0, 210, 25);
  const up = new Spring(0, 190, 21); // 1 in the hand, 0 on the paper
  let held = false;
  let busy = null; // the finger that's using it
  let show = null; // moves by itself: says where to be, or null when it's done
  const home = () => ((x.to = y.to = 0), (up.to = 0));
  const rest = () => [node.offsetLeft, node.offsetTop];
  const put = (p, now) => {
    const [a, b] = rest();
    [x.to, y.to] = [p[0] - a, p[1] - b];
    if (now) ((x.at = x.to), (y.at = y.to), (x.v = y.v = 0));
    wake();
  };
  // From the screen to the drawing, which lies a little crooked.
  const place = (event) => {
    const r = hold.getBoundingClientRect();
    const k = hold.offsetWidth / 300;
    const [dx, dy] = [
      event.clientX - r.left - r.width / 2,
      event.clientY - r.top - r.height / 2,
    ];
    const [c, n] = [Math.cos(TILT), Math.sin(TILT)];
    return [(dx * c - dy * n) / k + 150, (dx * n + dy * c) / k + 220];
  };
  const pick = (yes) => {
    held = yes;
    hold.classList.toggle("holding", yes);
    if (yes) up.to = 1;
    else home();
    wake();
  };
  const over = ([a, b]) => a > -12 && a < 312 && b > -12 && b < 452;
  let on = false; // touching the drawing
  const use = (p) => {
    if (over(p)) (on ? move : start)(p);
    else if (on) end();
    on = over(p);
    put(p, true);
  };
  const lift = () => {
    if (on) end();
    on = false;
    busy = null;
    if (!held) home();
    wake();
  };
  const all = (event) => {
    const list = event.getCoalescedEvents?.() ?? [];
    return list.length ? list : [event];
  };

  node.onpointerdown = (event) => {
    if (event.button || !event.isPrimary) return;
    event.preventDefault();
    node.setPointerCapture(event.pointerId);
    nudge.used();
    show = null;
    const [a, b] = place(event);
    const [p, q] = rest();
    busy = {
      id: event.pointerId,
      from: [a, b],
      grab: [p + x.at - a, q + y.at - b],
    };
    up.to = 1;
    wake();
  };
  node.onpointermove = (event) => {
    if (!busy || event.pointerId !== busy.id) return;
    for (const e of all(event)) {
      const [a, b] = place(e);
      if (!busy.moved && Math.hypot(a - busy.from[0], b - busy.from[1]) < 5)
        continue;
      busy.moved = true;
      use([a + busy.grab[0], b + busy.grab[1]]);
    }
  };
  node.onpointerup = () => {
    if (!busy) return;
    const tapped = !busy.moved;
    lift();
    if (tapped) pick(!held);
  };
  node.onpointercancel = lift;

  pad.onpointerdown = (event) => {
    if (event.button || !event.isPrimary) return;
    pad.setPointerCapture(event.pointerId);
    busy = { id: event.pointerId };
    use(place(event));
  };
  pad.onpointermove = (event) => {
    if (busy?.id === event.pointerId) for (const e of all(event)) use(place(e));
    else if (event.pointerType === "mouse") put(place(event));
  };
  pad.onpointerup = pad.onpointercancel = lift;
  addEventListener("pointerdown", ({ target }) => {
    if (held && target !== pad && !node.contains(target)) pick(false);
  });
  addEventListener("keydown", ({ key }) => {
    if (held && key === "Escape") pick(false);
  });

  const nudge = hint(
    hold,
    () =>
      art.animate(
        [0, -9, 6, -4, 0].map((a) => ({ transform: `rotate(${a}deg)` })),
        { duration: 800, easing: "ease-in-out" },
      ),
    2,
  );
  scene(hold, (dt) => {
    const mine = root.dataset.at === at;
    if (held && !mine) pick(false);
    hold.toggleAttribute("data-rest", mine && !held && !show);
    if (show) {
      const p = show();
      if (p) {
        up.to = 1;
        put(p, p[2]);
      } else {
        show = null;
        home();
      }
    }
    const moving = [x, y, up].map((s) => s.tick(dt)).some(Boolean);
    node.style.transform = `translate(${x.at.toFixed(2)}px, ${y.at.toFixed(2)}px) rotate(${mix(...angle, up.at).toFixed(2)}deg) scale(${(1 + up.at * 0.08).toFixed(3)})`;
    return moving || !!show;
  });
  return {
    using: () => held || !!busy,
    play(where) {
      if (busy || held) return;
      show = where;
      wake();
    },
  };
}
const TILT = (3 * Math.PI) / 180;

function eraser() {
  const svg = el("svg", { viewBox: "0 0 84 40", width: 84, height: 40 });
  const part = (d, fill) => el("path", { d, fill }, svg);
  part("M3 11Q3 6 8 6H30V34H8Q3 34 3 29Z", "#ee8d7f");
  part("M3 26H30V34H8Q3 34 3 29Z", "#d9705f");
  part("M28 5H76Q81 5 81 10V30Q81 35 76 35H28Z", "#33415f");
  part("M28 27H81V30Q81 35 76 35H28Z", "#253049");
  part("M36 5H43V35H36Z", "#fff");
  part("M36 27H43V35H36Z", "#d5d9e2");
  return svg;
}
function marker() {
  const svg = el("svg", { viewBox: "0 0 132 24", width: 132, height: 24 });
  const part = (d, fill) => el("path", { d, fill }, svg);
  part("M0 12.500L9 8V16Z", "#c5331b");
  part("M8 7H20V17H8Z", "#3a3f4a");
  part("M19 3H112Q115 3 115 6V18Q115 21 112 21H19Z", "#fff");
  part("M19 15H115V18Q115 21 112 21H19Z", "#d9dce3");
  part("M34 3H70V21H34Z", "#e0452a");
  part("M34 15H70V21H34Z", "#c13319");
  part("M112 5H126Q129 5 129 8V16Q129 19 126 19H112Z", "#e0452a");
  part("M112 14H129V16Q129 19 126 19H112Z", "#c13319");
  return svg;
}

/* ---------- the sketch, and rubbing it out ----------
   300 by 440 like the cards that cover it. A coarse grid remembers where you
   rubbed. Once the eraser is down again, the pencil comes back. */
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
      line(24, 150, 146, 149),
      line(24, 172, 128, 173),
      ...word("prices??", 30, 142, 20),
    ],
    0.2,
  );
  go([box(3, 4, 292, 430, 14), box(6, 2, 290, 433, 17)]);
  go([
    line(5, 21, 294, 20),
    ring(16, 12, 3.4),
    ring(28, 12, 3.4),
    ring(40, 13, 3.4),
  ]);
  // the top
  go(word("little flue", 38, 42, 19));
  go([
    poly(
      [
        [17, 45],
        [17, 36],
        [25, 29],
        [33, 36],
        [33, 45],
        [17, 45],
      ],
      1.2,
    ),
    line(29, 32, 29, 25),
  ]);
  go(word("heat / cool", 206, 42, 17));
  go(word("cold house?", 18, 76, 29), 1, 1.7);
  go(word("we fix it!", 20, 106, 26), 1, 1.5);
  go([line(20, 113, 112, 110)]);
  // the house
  go([
    curve([
      [6, 198],
      [50, 180],
      [104, 190],
      [168, 184],
    ]),
    line(6, 224, 294, 222),
    curve([
      [262, 188],
      [280, 184],
      [294, 186],
    ]),
  ]);
  go(
    [
      poly(
        [
          [170, 222],
          [170, 166],
        ],
        1.6,
      ),
      poly(
        [
          [158, 173],
          [215, 126],
          [272, 172],
        ],
        1.6,
      ),
      line(260, 166, 260, 221),
      poly([
        [241, 146],
        [241, 122],
        [250, 122],
        [250, 153],
      ]),
      box(177, 180, 21, 21, 2),
      box(233, 180, 21, 21, 2),
      line(187, 180, 187, 200),
      line(243, 181, 243, 200),
      poly([
        [206, 222],
        [206, 189],
        [224, 189],
        [224, 221],
      ]),
    ],
    1,
    1.7,
  );
  go([
    curve([
      [246, 114],
      [240, 104],
      [252, 98],
      [246, 88],
      [258, 80],
      [256, 70],
    ]),
  ]);
  for (const [x, y] of [
    [26, 206],
    [52, 200],
  ])
    go([
      poly(
        [
          [x - 11, y],
          [x, y - 30],
          [x + 11, y],
          [x - 11, y],
        ],
        1.6,
      ),
      line(x, y, x, y + 7),
    ]);
  // the van
  go([
    poly(
      [
        [82, 230],
        [82, 202],
        [122, 201],
        [138, 214],
        [148, 217],
        [148, 230],
        [82, 230],
      ],
      1.2,
    ),
    ring(95, 231, 5.4),
    ring(134, 231, 5.4),
  ]);
  go(word("our van", 62, 170, 19));
  go(
    arrow(
      [
        [92, 176],
        [98, 186],
        [104, 197],
      ],
      8,
    ),
  );
  go([line(4, 246, 296, 245)]);
  // what's under it
  go(
    [
      curve([
        [20, 266],
        [70, 263],
        [120, 267],
        [180, 264],
        [276, 266],
      ]),
      curve([
        [20, 282],
        [80, 280],
        [130, 283],
        [204, 281],
      ]),
    ],
    0.75,
  );
  go([
    box(18, 304, 82, 58, 8),
    box(109, 303, 82, 60, 8),
    box(200, 305, 81, 57, 8),
  ]);
  go([
    ...word("fix", 46, 340, 21),
    ...word("tune up", 118, 340, 20),
    ...word("new", 222, 340, 21),
  ]);
  go([box(18, 379, 264, 42, 10)]);
  go(word("contact", 116, 408, 23), 1, 1.6);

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
  const rubbed = new Float32Array(CW * CH); // more than 1: gone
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
  const mine = tool(parent, "1", eraser(), {
    angle: [14, -24],
    start(p) {
      last = p;
      rub(...p, ...p);
    },
    move(p) {
      rub(...last, ...p);
      last = p;
    },
    end() {},
  });
  scene(parent, (dt) => {
    if (!busy) return false;
    const back = mine.using() ? 0 : dt * 0.62;
    let left = 0;
    for (let i = 0; i < rubbed.length; i++)
      if (rubbed[i] > 0)
        left = Math.max(left, (rubbed[i] = Math.max(0, rubbed[i] - back)));
    crumbs = crumbs.filter((c) => {
      c.t -= dt;
      c.v += 260 * dt;
      c.y += c.v * dt;
      return c.t > 0;
    });
    const still = mine.using() && !crumbs.length; // nothing to do until it moves
    paint();
    busy = left > 0 || crumbs.length > 0;
    return busy && !still;
  });
}

/* ---------- writing on the prototype ---------- */
function markup(card, sheet) {
  const layer = el("svg", {
    viewBox: "0 0 300 440",
    class: "marks",
    "aria-hidden": "true",
  });
  card.after(layer);
  // The note it points at is under it on a phone, and beside it otherwise.
  const small = matchMedia("(max-width: 720px)").matches;
  const way = small
    ? [
        [286, 416],
        [294, 440],
        [272, 462],
        [236, 470],
      ]
    : [
        [8, 408],
        [-14, 414],
        [-36, 404],
        [-52, 384],
      ];
  let pen = null;
  // What somebody already wrote on it. The marker moves along as it's written.
  const first = () => {
    const { plan, end } = draw(
      layer,
      [ring(150, 401, 141, 27), ...arrow(way, 12)],
      Hand.still
        ? { tool: "red" }
        : { tool: "red", speed: 700, at: 650, pause: 130 },
    );
    if (!plan.length) return;
    const began = performance.now();
    pen?.play(() => {
      const t = performance.now() - began;
      if (t > end) return null;
      const { from, to, node } = plan.find((s) => t < s.to) ?? plan.at(-1);
      const k = clamp((t - from) / (to - from));
      const eased = to - from > 260 ? smooth(k) : k;
      const { x, y } = node.getPointAtLength(eased * node.getTotalLength());
      return [x, y, k > 0];
    });
  };
  if (Hand.still) return void first();
  const shape = (p) => {
    const f = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
    let d = `M${f(p[0])}`;
    for (let i = 1; i < p.length - 1; i++)
      d += `Q${f(p[i])} ${f([(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2])}`;
    return `${d}L${f(p.at(-1))}`;
  };
  const mine = [];
  let now = null;
  pen = tool(sheet.querySelector(".hold"), "2", marker(), {
    angle: [-9, -52],
    start(p) {
      now = [p];
      mine.push(el("path", {}, el("g", { class: "red" }, layer)));
      if (mine.length > 24) mine.shift().parentNode.remove();
    },
    move(p) {
      now.push(p);
      mine.at(-1).setAttribute("d", shape(now));
    },
    end() {},
  });
  if (sheet.dataset.open !== undefined) first();
  else sheet.addEventListener("open", first, { once: true });
}
