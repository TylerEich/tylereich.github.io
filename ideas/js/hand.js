/* A pen. Turns words and simple shapes into strokes, a little different each
   time, and draws them in the order a hand would. */
const Hand = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const around = (n) => (rand() * 2 - 1) * n;

  const el = (name, attrs = {}, parent) => {
    const node = document.createElementNS(NS, name);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.append(node);
    return node;
  };

  // Points in, one path out: round where the pen turned gently, sharp where it didn't.
  function path(p) {
    const f = (n) => +n.toFixed(1);
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 1; i < p.length - 1; i++) {
      const [a, b, c] = [p[i - 1], p[i], p[i + 1]];
      const turn = Math.abs(
        Math.atan2(
          (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]),
          (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]),
        ),
      );
      if (turn > 1.25) d += `L${f(b[0])} ${f(b[1])}`;
      else
        d += `Q${f(b[0])} ${f(b[1])} ${f((b[0] + c[0]) / 2)} ${f((b[1] + c[1]) / 2)}`;
    }
    const end = p[p.length - 1];
    return `${d}L${f(end[0])} ${f(end[1])}`;
  }
  const stroke = (p) => {
    let length = 0;
    for (let i = 1; i < p.length; i++)
      length += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    return { p, d: path(p), length: Math.max(length, 1) };
  };

  /* ---------- letters ---------- */
  function measure(text, size) {
    let w = 0;
    for (const c of text) w += (PEN_FONT[c] || PEN_FONT["?"])[0];
    return (w * size) / 1000;
  }
  // Every letter gets its own tilt, size and drift, so no two are the same.
  function letters(
    text,
    { x = 0, y = 0, size = 24, align = 0, loose = 1 } = {},
  ) {
    const k = size / 1000;
    const out = [];
    x -= measure(text, size) * align;
    for (const c of text) {
      const [advance, ...strokes] = PEN_FONT[c] || PEN_FONT["?"];
      const tilt = around(0.022) * loose;
      const grow = 1 + around(0.035) * loose;
      const lift = around(12) * loose;
      const bend = around(14) * loose;
      const phase = rand() * 6;
      for (const s of strokes) {
        const p = [];
        for (let i = 0; i < s.length; i += 2) {
          const gx = s[i] * grow + Math.sin(s[i + 1] / 190 + phase) * bend;
          const gy =
            s[i + 1] * grow + Math.sin(s[i] / 170 + phase) * bend + lift;
          p.push([x + (gx - gy * tilt) * k, y - (gy + gx * tilt) * k]);
        }
        if (p.length > 1) out.push(stroke(p));
      }
      x += advance * k;
    }
    return out;
  }

  /* ---------- shapes ---------- */
  // A line drawn freehand: nearly straight, with one slow bow in it.
  function run(a, b, wobble = 1) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(3, Math.round(length / 26));
    const bow = around(Math.min(1.6, length / 90)) * wobble;
    const nx = -(b[1] - a[1]) / (length || 1);
    const ny = (b[0] - a[0]) / (length || 1);
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const off = Math.sin(t * Math.PI) * bow + around(0.35) * wobble;
      return [
        a[0] + (b[0] - a[0]) * t + nx * off,
        a[1] + (b[1] - a[1]) * t + ny * off,
      ];
    });
  }
  const line = (x1, y1, x2, y2, wobble) =>
    stroke(run([x1, y1], [x2, y2], wobble));
  const poly = (points, wobble) =>
    stroke(
      points
        .slice(1)
        .flatMap((b, i) => run(points[i], b, wobble).slice(i ? 1 : 0)),
    );
  const curve = (points) =>
    stroke(points.map(([x, y]) => [x + around(0.4), y + around(0.4)]));
  // One stroke all the way round that runs a little past where it began.
  function box(x, y, w, h, r = 8) {
    r = Math.min(r, w / 2, h / 2);
    const corner = (cx, cy, from) =>
      [0, 1, 2, 3, 4].map((i) => {
        const a = ((from + i * 22.5) * Math.PI) / 180;
        return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      });
    const start = [x + r + 6, y + around(0.8)];
    return stroke([
      ...run(start, [x + w - r, y]),
      ...corner(x + w - r, y + r, -90),
      ...run([x + w, y + r], [x + w, y + h - r]).slice(1),
      ...corner(x + w - r, y + h - r, 0),
      ...run([x + w - r, y + h], [x + r, y + h]).slice(1),
      ...corner(x + r, y + h - r, 90),
      ...run([x, y + h - r], [x, y + r]).slice(1),
      ...corner(x + r, y + r, 180),
      [x + r + 14, y + around(1.4)],
    ]);
  }
  function ring(cx, cy, rx, ry = rx, turns = 1.08) {
    const from = -2 + around(0.3);
    const n = Math.max(12, Math.round((rx + ry) / 2));
    return stroke(
      Array.from({ length: n + 1 }, (_, i) => {
        const a = from + (i / n) * Math.PI * 2 * turns;
        const g = 1 + (i / n - 0.5) * 0.07;
        return [cx + Math.cos(a) * rx * g, cy + Math.sin(a) * ry * g];
      }),
    );
  }
  // Back and forth shading.
  function shade(x, y, w, h, gap = 6) {
    const p = [];
    for (let t = gap / 2, up = false; t < w + h; t += gap, up = !up) {
      const a = [x + Math.min(t, w), y + Math.max(0, t - w)];
      const b = [x + Math.max(0, t - h), y + Math.min(t, h)];
      p.push(
        ...(up ? [b, a] : [a, b]).map(([px, py]) => [
          px + around(0.8),
          py + around(0.8),
        ]),
      );
    }
    return stroke(p);
  }
  const tick = (x, y, s = 16) =>
    stroke([
      [x, y - s * 0.4],
      [x + s * 0.18, y - s * 0.2],
      [x + s * 0.36, y],
      [x + s * 0.7, y - s * 0.62],
      [x + s * 1.08, y - s * 1.1],
    ]);
  function arrow(points, head = 11) {
    const [a, b] = points.slice(-2);
    const at = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const wing = (t) => [
      b[0] - Math.cos(at + t) * head,
      b[1] - Math.sin(at + t) * head,
    ];
    return [curve(points), stroke([wing(0.5), b, wing(-0.5)])];
  }

  /* ---------- drawing ----------
     Puts strokes on the page. With a speed (px a second) they are drawn one
     after another from `at` (ms); without one they are simply there.
     Returns when the last one ends, and a plan the tools can follow. */
  function draw(
    parent,
    strokes,
    { tool = "ink", at = 0, speed = 0, pause = 40, least = 30 } = {},
  ) {
    const g = el("g", { class: tool }, parent);
    const plan = [];
    if (!speed || still) {
      el("path", { d: strokes.map((s) => s.d).join("") }, g);
      return { g, end: at, plan };
    }
    for (const s of strokes) {
      const node = el(
        "path",
        { d: s.d, pathLength: 1, "stroke-dasharray": "1 2" },
        g,
      );
      const time = Math.max(least, (s.length / speed) * 1000);
      const stroke = node.animate(
        [
          { strokeDashoffset: 1, opacity: 0 },
          { strokeDashoffset: 0.999, opacity: 1, offset: 0.001 },
          { strokeDashoffset: 0, opacity: 1 },
        ],
        {
          duration: time,
          delay: at,
          fill: "backwards",
          easing: time > 260 ? "ease-in-out" : "linear",
        },
      );
      // Plain lines are cheaper to draw than ones with a gap in them.
      stroke.onfinish = () => node.removeAttribute("stroke-dasharray");
      plan.push({ from: at, to: at + time, node });
      at += time + pause * (0.6 + rand() * 0.8);
    }
    return { g, end: at, plan };
  }

  /* ---------- text on the page ----------
     The words stay in the page for reading, searching and screen readers. Each
     one is drawn as its own small picture, so lines wrap like normal text. */
  function word(text, size) {
    const w = measure(text, size);
    const svg = el("svg", {
      class: "w",
      width: w.toFixed(1),
      height: 1,
      overflow: "visible",
    });
    draw(svg, letters(text, { size }));
    return svg;
  }
  function rewrite(root) {
    const size = parseFloat(getComputedStyle(root).fontSize);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode())
      if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const text = node.data.replace(/\s+/g, " ");
      const real = document.createElement("span");
      real.className = "sr";
      real.textContent = text;
      const drawn = document.createElement("span");
      drawn.setAttribute("aria-hidden", "true");
      for (const part of text.split(/( )/)) {
        if (part === " ") drawn.append(" ");
        else if (part) drawn.append(word(part, size));
      }
      node.replaceWith(real, drawn);
    }
  }

  const seen = (node, share, then) => {
    new IntersectionObserver(
      ([entry], watch) => {
        if (entry.intersectionRatio < share && !entry.isIntersecting) return;
        if (entry.intersectionRatio < share) return;
        watch.disconnect();
        then();
      },
      { threshold: [share] },
    ).observe(node);
  };

  return {
    el,
    still,
    measure,
    letters,
    line,
    poly,
    curve,
    box,
    ring,
    shade,
    tick,
    arrow,
    draw,
    rewrite,
    seen,
    around,
  };
})();
