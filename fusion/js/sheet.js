/* ---------- From sketch to finished ----------
   Each finished section has a sheet of paper lying over it. The sheet is traced
   from the real page: every line of text, button and row is measured where it
   sits and drawn there by hand. Then the paper is slid away. */

// Shapes a pencil would draw, by what they are on the page.
const SHAPES = [
  [".tablet, .screen, .window, .keys button, .go", (x, y, w, h, r) => [[box(x, y, w, h, r)]]],
  [
    ".state, .note",
    (x, y, w, h, r) => [[box(x, y, w, h, r)], [shade(x + 4, y + 4, w - 8, h - 8, 11), "pencil faint"]],
  ],
  [
    ".dots i",
    (x, y, w, h, r, node) => [
      [ring(x + w / 2, y + h / 2, w / 2)],
      ...(node.classList.contains("on") ? [[shade(x + 2, y + 2, w - 4, h - 4, Math.max(2.6, w / 5)), "ink"]] : []),
    ],
  ],
  [".bar", (x, y, w, h) => [[line(x, y + h, x + w, y + h)]]],
  ["tbody tr", (x, y, w) => [[line(x + 2, y, x + w - 2, y)]]],
  [
    ".mark svg",
    (x, y, w) => [[ring(x + w / 2, y + w / 2, w * 0.42)], [poly([[x + w / 2, y + w * 0.26], [x + w / 2, y + w * 0.52], [x + w * 0.7, y + w * 0.62]])]],
  ],
  [".keys svg", (x, y, w, h) => arrow([[x + w, y + h / 2], [x, y + h / 2]], w * 0.4).map((s) => [s])],
  ["input", (x, y, w, h) => [[line(x, y + h / 2, x + w, y + h / 2), "ink"]]],
  [".rows > div", (x, y, w) => [[line(x, y, x + w, y)]]],
  [".phone", map],
];
const DRAWN = "svg, img, input";

// The same map as the app, as somebody would first sketch it.
function map(x, y, w, h) {
  const k = (w - 18) / 720;
  const at = (points) =>
    curve(
      points
        .filter(([, py]) => py * k < h - 12)
        .map(([px, py]) => [x + 9 + Math.min(716, Math.max(4, px)) * k, y + 9 + py * k]),
    );
  const r = w * 0.115;
  const shell = [[0, h], [0, r], [r * 0.3, r * 0.3], [r, 0], [w - r, 0], [w - r * 0.3, r * 0.3], [w, r], [w, h]];
  const roads = [
    [[0, 236], [300, 234], [590, 236]],
    [[85, 236], [100, 271], [280, 336], [360, 446], [460, 481]],
    [[345, 178], [342, 276], [340, 366]],
    [[582, 178], [582, 326], [582, 476]],
    [[460, 491], [460, 646], [460, 906]],
    [[720, 386], [640, 506], [580, 646], [555, 786], [520, 856], [400, 981], [330, 1046]],
    [[0, 724], [240, 722], [470, 721], [720, 716]],
    [[675, 726], [674, 846], [675, 956]],
  ];
  const trails = [
    [[0, 474], [210, 477], [425, 481]],
    [[425, 481], [460, 492], [600, 483], [720, 481]],
    [[680, 321], [650, 366], [650, 466], [625, 478]],
    [[0, 963], [240, 960], [455, 958], [675, 961]],
  ];
  const name = "Fort Wayne Trails";
  const px = (n) => x + 9 + n * k;
  const py = (n) => y + 9 + n * k;
  return [
    [curve(shell.flatMap((p, i) => (i ? [[(shell[i - 1][0] + p[0]) / 2, (shell[i - 1][1] + p[1]) / 2], p] : [p])).map(([a, b]) => [x + a, y + b]))],
    [line(px(4), py(178), px(716), py(178))],
    [poly([[34, 34], [140, 34], [140, 104], [88, 140], [34, 104], [34, 34]].map(([a, b]) => [px(a), py(b)]))],
    [letters(name, { size: (430 * k) / Hand.measure(name, 1), x: px(172), y: py(105) })],
    ...roads.map((road) => [at(road)]),
    ...trails.map((trail) => [at(trail), "ink", Math.max(2.4, w * 0.012)]),
  ];
}

const shown = (node) => {
  const { display, visibility } = getComputedStyle(node);
  return display !== "none" && visibility !== "hidden" && node.getClientRects().length > 0;
};

// Everything under root as things to draw: [{ strokes, tool, nib, y }]
function trace(root, origin, skip) {
  const items = [];
  const add = (strokes, tool, nib, y) => items.push({ strokes: [strokes].flat(), tool, nib, y });
  const place = (r) => [r.left - origin.left, r.top - origin.top, r.width, r.height];

  const text = (node) => {
    const style = getComputedStyle(node.parentElement);
    const size = parseFloat(style.fontSize);
    const range = document.createRange();
    const lines = [];
    for (const { 0: word, index } of node.data.matchAll(/\S+/g)) {
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const [x, y, w, h] = place(range.getBoundingClientRect());
      const last = lines.at(-1);
      if (last && Math.abs(last.y - y) < 4) {
        last.words += ` ${word}`;
        last.w = x + w - last.x;
      } else lines.push({ words: word, x, y, w, h });
    }
    const lean = { center: 0.5, right: 1, end: 1 }[style.textAlign] ?? 0;
    const ui = node.parentElement.closest(".tablet, .window");
    for (const { words, x, y, w, h } of lines) {
      const said = words.replace(/^(\d+:\d\d):\d\d$/, "$1");
      const s = Math.min(size * 1.3, Math.max(size * 0.8, w / Hand.measure(said, 1)));
      add(
        letters(said, { size: s, x: x + w * lean, y: y + h * 0.797, align: lean, loose: 0.9 }),
        ui ? "pencil" : "ink",
        Math.max(ui ? 1.2 : 1.4, s * 0.058),
        y,
      );
    }
  };

  (function walk(node) {
    if (node.nodeType === Node.TEXT_NODE) return void (node.data.trim() && text(node));
    if (node.nodeType !== Node.ELEMENT_NODE || (node !== root && skip.has(node)) || !shown(node)) return;
    const [x, y, w, h] = place(node.getBoundingClientRect());
    const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius);
    for (const [selector, make] of SHAPES)
      if (node.matches(selector))
        for (const [strokes, tool = "pencil", nib] of make(x, y, w, h, radius, node)) add(strokes, tool, nib, y);
    if (node.matches("a"))
      for (const r of node.getClientRects()) {
        const [ax, ay, aw, ah] = place(r);
        add(line(ax, ay + ah * 0.95, ax + aw, ay + ah * 0.95), "ink", 1.3, ay);
      }
    if (!node.matches(DRAWN)) node.childNodes.forEach(walk);
  })(root);
  return items;
}

function sheet(section, changing = []) {
  const clean = $(".clean", section);
  const paper = $(".sheet", section);
  const inner = $("div", paper);
  const edge = $(".edge", section);
  const range = $("input", section);
  const stage = $(".stage", section);
  const svg = el("svg", {}, inner);
  // Drawn apart, so a change on the clock only redraws what changed.
  const parts = [clean, stage, ...changing].map((root) => ({ root, layer: el("g", {}, svg) }));
  const roots = new Set(parts.map(({ root }) => root));
  const thumb = el("g", { class: "thumb" }, svg);
  let share = Hand.still ? 100 : 0;
  let begun = Hand.still;
  let stale = true;
  let moving = 0;
  let track;

  const keyOf = (root) =>
    shown(root)
      ? root.textContent.replace(/(\d+:\d\d):\d\d/g, "$1") + root.querySelectorAll(".on").length + (root.closest("[data-state]")?.dataset.state ?? "")
      : "";

  // Draws one part, from the top down with several pencils at once, or just there.
  function put(part, span) {
    part.key = keyOf(part.root);
    part.layer.replaceChildren();
    const items = trace(part.root, clean.getBoundingClientRect(), roots);
    const top = Math.min(...items.map(({ y }) => y));
    const tall = Math.max(1, ...items.map(({ y }) => y - top));
    let end = 0;
    for (const { strokes, tool, nib, y } of items) {
      const length = strokes.reduce((sum, s) => sum + s.length, 0);
      const { g, end: done } = draw(part.layer, strokes, {
        tool,
        at: span ? ((y - top) / tall) * span : 0,
        speed: span ? Math.max(900, length / 0.5) : 0,
        pause: 3,
        least: 12,
      });
      if (nib) g.style.strokeWidth = `${nib}px`;
      end = Math.max(end, done);
    }
    return end;
  }

  function layout() {
    if (share >= 100) return void (stale = true);
    stale = false;
    for (const part of parts) if (begun || part.root === clean) put(part);
    const own = clean.getBoundingClientRect();
    const r = range.getBoundingClientRect();
    track = [r.left - own.left + 13, r.top - own.top + r.height / 2, r.width - 26];
    thumb.replaceChildren();
    el("circle", { r: 13 }, thumb);
    draw(thumb, [ring(0, 0, 12.5)]).g.style.strokeWidth = "2px";
  }
  function sync() {
    if (share >= 100) return void (stale = true);
    if (!begun) return;
    for (const part of parts.slice(2)) if (part.key !== keyOf(part.root)) put(part, 260);
  }

  function slide(to) {
    share = to;
    if (share < 100 && stale) layout();
    const x = (section.clientWidth * share) / 100;
    paper.style.transform = `translateX(${x}px)`;
    inner.style.transform = `translateX(${-x}px)`;
    edge.style.transform = `translateX(${x}px)`;
    edge.style.visibility = share > 0 && share < 100 ? "visible" : "hidden";
    range.value = share;
    if (track) thumb.setAttribute("transform", `translate(${track[0] + (track[2] * share) / 100} ${track[1]})`);
  }
  function finish(time = 1900) {
    cancelAnimationFrame(moving);
    const from = share;
    const start = performance.now();
    (function step(now) {
      const t = Math.min(1, Math.max(0, now - start) / time);
      slide(from + (100 - from) * (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2));
      if (t < 1) moving = requestAnimationFrame(step);
    })(start);
  }

  let waiting;
  const mine = () => {
    clearTimeout(waiting);
    cancelAnimationFrame(moving);
  };
  range.addEventListener("input", () => {
    mine();
    if (!begun) {
      begun = true;
      stale = true;
    }
    slide(+range.value);
  });
  // The line itself can be dragged, too.
  edge.addEventListener("pointerdown", (event) => {
    mine();
    edge.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  edge.addEventListener("pointermove", ({ pointerId, clientX }) => {
    if (!edge.hasPointerCapture(pointerId)) return;
    const { left, width } = section.getBoundingClientRect();
    slide(Math.min(100, Math.max(0, ((clientX - left) / width) * 100)));
  });
  // Somebody moving through with a keyboard should see where they are.
  clean.addEventListener("focusin", ({ target }) => {
    if (target === range || share >= 100 || !target.matches(":focus-visible")) return;
    mine();
    begun = true;
    finish(500);
  });
  new ResizeObserver(() => {
    if (share < 100 || !stale) layout();
    slide(share);
  }).observe(clean);
  slide(share);

  if (!begun)
    Hand.seen(stage, 0.3, () => {
      if (begun) return;
      begun = true;
      const end = Math.max(...parts.slice(1).map((part) => put(part, 1300)));
      waiting = setTimeout(finish, end + 500);
    });

  return {
    sync,
    // A key pressed under the paper gets a quick scribble on it.
    press(button) {
      if (!button || share >= 100) return;
      const own = clean.getBoundingClientRect();
      const r = button.getBoundingClientRect();
      if (!r.width) return;
      const { g } = draw(svg, [shade(r.left - own.left + 5, r.top - own.top + 5, r.width - 10, r.height - 10, 9)], { tool: "pencil faint", speed: 5200 });
      g.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: 260, delay: 200, fill: "forwards" }).finished.then(() => g.remove());
    },
  };
}
