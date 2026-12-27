"use strict";
/* ---------- the sketch ----------
   300 by 440 like the cards that cover it. When you get to it, one idea is
   rubbed out and a better one is drawn in its place. */
function sketchCard(parent, sheet) {
  const [SW, SH, GAP] = [300, 440, 30];
  const all = [];
  const paths = (strokes) =>
    strokes.map((s) => ({ path: new Path2D(s.d), long: s.length * 1.06 }));
  const go = (strokes, alpha = 1, width = 1.35, dash = []) =>
    all.push({
      path: strokes.map((s) => new Path2D(s.d)),
      alpha,
      width,
      dash,
    });
  const word = (text, x, y, size = 21) =>
    letters(text, { x, y, size, loose: 1.9 });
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
  go(word("heat / cool", 201, 42, 17));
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

  // The first idea, and what goes there instead.
  const first = paths([
    ...word("prices??", 26, 142, 23),
    line(24, 153, 146, 151),
    line(24, 170, 124, 171),
  ]);
  const better = paths([
    ...word("our van", 62, 170, 19),
    ...arrow(
      [
        [92, 176],
        [98, 186],
        [104, 197],
      ],
      8,
    ),
  ]);
  // Back and forth across it, and once more the other way.
  const zigzag = (from, to) =>
    Array.from({ length: 12 }, (_, i) => [
      mix(from, to, i / 11) + Hand.around(2.5),
      (i % 2 ? 173 : 126) + Hand.around(3.5),
    ]);
  const passes = [zigzag(20, 152), zigzag(148, 22)];
  const [RUB, RUBBED, WRITE] = [0.75, 2.35, 2.6]; // in seconds
  const [LEFT, TOP, WIDE, TALL] = [6, 110, 162, 78]; // where the first idea is
  const page = make("canvas"); // everything else
  const patch = make("canvas"); // the first idea, as far as it's still there
  let K = 0;
  let t = Hand.still ? 99 : 0;
  let going = false;
  let crumbs = [];
  function lay() {
    K = (parent.clientWidth / SW) * Math.min(devicePixelRatio || 1, 2);
    for (const c of [node, page]) {
      c.width = Math.round((SW + GAP * 2) * K);
      c.height = Math.round((SH + GAP * 2) * K);
    }
    patch.width = Math.round(WIDE * K);
    patch.height = Math.round(TALL * K);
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
  // Where the hand is, `k` of the way through a pass.
  const along = (points, k) => {
    const at = k * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(at));
    const f = smooth(at - i);
    return [0, 1].map((n) => mix(points[i][n], points[i + 1][n], f));
  };
  const pass = (n) => clamp(part(t, RUB, RUBBED) * 2 - n);
  function paint() {
    const c = patch.getContext("2d");
    c.setTransform(K, 0, 0, K, -LEFT * K, -TOP * K);
    c.globalCompositeOperation = "source-over";
    c.clearRect(LEFT, TOP, WIDE, TALL);
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = token("--pencil");
    c.globalAlpha = 1;
    c.lineWidth = 1.4;
    for (const { path } of first) c.stroke(path);
    // It never quite comes off, like real pencil.
    c.globalCompositeOperation = "destination-out";
    passes.forEach((points, n) => {
      const k = pass(n);
      if (!k) return;
      c.beginPath();
      points
        .slice(0, Math.floor(k * (points.length - 1)) + 1)
        .concat([along(points, k)])
        .forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x, y));
      for (const [width, much] of [
        [25, 0.16],
        [18, 0.5],
      ]) {
        c.globalAlpha = much;
        c.lineWidth = width;
        c.stroke();
      }
    });

    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.globalAlpha = 1;
    pen.clearRect(0, 0, node.width, node.height);
    pen.drawImage(page, 0, 0);
    pen.drawImage(patch, (LEFT + GAP) * K, (TOP + GAP) * K);
    pen.setTransform(K, 0, 0, K, GAP * K, GAP * K);
    pen.lineCap = pen.lineJoin = "round";
    pen.strokeStyle = token("--pencil");
    pen.lineWidth = 1.35;
    let left = (t - WRITE) * 230; // how much pencil line there's been time for
    for (const { path, long } of better) {
      if (left <= 0) break;
      pen.setLineDash(left < long ? [left, 999] : []);
      pen.stroke(path);
      left -= long + 5;
    }
    pen.setLineDash([]);
    pen.lineWidth = 1.7;
    for (const c of crumbs) {
      pen.globalAlpha = clamp(c.t * 2.4) * 0.8;
      pen.beginPath();
      pen.moveTo(c.x, c.y);
      pen.lineTo(c.x + Math.cos(c.a) * 4, c.y + Math.sin(c.a) * 4);
      pen.stroke();
    }
    pen.globalAlpha = 1;
  }
  fit(parent, lay);
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", lay);
  if (Hand.still) return;
  sheet.addEventListener("open", () => ((going = true), wake()), {
    once: true,
  });
  scene(parent, (dt) => {
    if (!going || !K) return false;
    t += dt;
    const n = pass(1) ? 1 : 0;
    if (t > RUB && t < RUBBED && Math.random() < dt * 26) {
      const [x, y] = along(passes[n], pass(n));
      crumbs.push({
        x: x + Hand.around(9),
        y: y + 6,
        a: Math.random() * 3,
        v: 8 + Math.random() * 26,
        t: 0.5 + Math.random() * 0.45,
      });
    }
    crumbs = crumbs.filter((c) => {
      c.t -= dt;
      c.v += 230 * dt;
      c.y += c.v * dt;
      return c.t > 0;
    });
    paint();
    going = t < WRITE + 3;
    return going;
  });
}

/* ---------- marking up the prototype ----------
   A red pen that presses harder in the turns, and lifts off at the end. */
// A line with a width that changes. Gives back its outline, `k` of the way.
function nib(points, wide) {
  const far = [0];
  for (let i = 1; i < points.length; i++)
    far.push(
      far[i - 1] +
        Math.hypot(
          points[i][0] - points[i - 1][0],
          points[i][1] - points[i - 1][1],
        ),
    );
  const long = far.at(-1);
  const sides = points.map(([x, y], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[i + 1] ?? points[i]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = wide(far[i] / long, far[i], long - far[i]) / 2;
    const [nx, ny] = [(-(b[1] - a[1]) / l) * w, ((b[0] - a[0]) / l) * w];
    return [
      [x + nx, y + ny],
      [x - nx, y - ny],
    ];
  });
  const f = ([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  const outline = (k) => {
    const n = far.findLastIndex((d) => d <= k * long) + 1;
    if (n < 2) return "";
    const [one, two] = [0, 1].map((s) => sides.slice(0, n).map((p) => f(p[s])));
    return `M${one.join("L")}L${two.reverse().join("L")}Z`;
  };
  return { outline, long };
}
// Points in between, so a few make a smooth line.
function through4(p, n = 14) {
  const at = (i) => p[clamp(i, 0, p.length - 1)];
  const out = [];
  for (let i = 0; i < p.length - 1; i++)
    for (let s = 0; s < n; s++) {
      const u = s / n;
      out.push(
        [0, 1].map((k) => {
          const [a, b, c, d] = [-1, 0, 1, 2].map((j) => at(i + j)[k]);
          return (
            b +
            0.5 *
              u *
              (c -
                a +
                u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
          );
        }),
      );
    }
  return [...out, p.at(-1)];
}
function markup(card, sheet) {
  const layer = el("svg", {
    viewBox: "0 0 300 440",
    class: "marks",
    "aria-hidden": "true",
  });
  card.after(layer);
  // Around the button, a bit past where it began, and off the paper.
  const loop = Array.from({ length: 150 }, (_, i) => {
    const t = i / 149;
    const a = -0.72 - t * Math.PI * 2 * 1.16;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out =
      0.965 +
      t * 0.05 +
      0.17 * part(t, 0.84, 1) ** 1.6 +
      0.022 * Math.sin(a * 2 + 0.7) +
      0.013 * Math.sin(a * 3 + 2);
    const [x, y] = [c, s].map((n) => Math.sign(n) * Math.abs(n) ** 0.8);
    const [px, py] = [x * 149 * mix(1, out, 0.4), y * 32 * out];
    return [150 + px + py * 0.05, 400.5 + py - px * 0.022];
  });
  // The note it points at is under it on a phone, and beside it otherwise.
  const small = matchMedia("(max-width: 720px)").matches;
  const way = through4(
    small
      ? [
          [284, 419],
          [291, 438],
          [274, 457],
          [238, 468],
        ]
      : [
          [4, 411],
          [-15, 416],
          [-36, 405],
          [-52, 384],
        ],
  );
  const [tip, before] = [way.at(-1), way.at(-5)];
  const at = Math.atan2(tip[1] - before[1], tip[0] - before[0]);
  const wing = (turn, far) => [
    tip[0] - Math.cos(at + turn) * far,
    tip[1] - Math.sin(at + turn) * far,
  ];
  const head = [
    ...through4([wing(0.62, 13), tip]),
    ...through4([tip, wing(-0.42, 15)]),
  ];
  const taper = (from, to) => (_, d, left) =>
    mix(0.35, 1, clamp(d / from)) * mix(0.25, 1, clamp(left / to));
  const press = taper(10, 46);
  const plain = taper(6, 9);
  let begin = 0.6;
  const marks = [
    [
      loop,
      (k, d, left) => {
        const a = -0.72 - k * Math.PI * 2 * 1.16;
        return (2.3 + 1.7 * Math.abs(Math.cos(a)) ** 3) * press(k, d, left);
      },
      1.15,
    ],
    [way, (...all) => 3 * plain(...all), 0.26],
    [head, (...all) => 2.9 * plain(...all), 0.2],
  ].map(([points, wide, time]) => {
    const node = el("path", { class: "red" }, layer);
    const mark = { node, time, begin, ...nib(points, wide) };
    begin += time + 0.12;
    return mark;
  });
  const show = (t) =>
    marks.forEach(({ node, outline, begin, time }) => {
      const k = part(t, begin, begin + time);
      if (node.k !== k) node.setAttribute("d", outline((node.k = k)));
    });
  if (Hand.still) return show(99);
  let t = 0;
  let going = false;
  sheet.addEventListener("open", () => ((going = true), wake()), {
    once: true,
  });
  scene(card, (dt) => {
    if (!going) return false;
    show((t += dt));
    return (going = t < begin);
  });
}
