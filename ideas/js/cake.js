"use strict";
/* ---------- the cake ----------
   One order, shown three ways: a pencil sketch, a plain prototype and the real
   thing. Change it in one and it changes in all of them. */
const order = { people: 25, kind: "Vanilla", placed: false };
const SIZES = {
  10: { tiers: 1, price: 38 },
  25: { tiers: 2, price: 74 },
  50: { tiers: 3, price: 128 },
};
const KINDS = {
  Vanilla: {
    cake: ["#fffaf0", "#f1dfc4"],
    ice: ["#f27a5e", "#d9482b"],
    dot: "#cf4526",
  },
  Chocolate: {
    cake: ["#8a5a42", "#5b3527"],
    ice: ["#fff4e6", "#ecd3ba"],
    dot: "#cf4526",
  },
  Lemon: {
    cake: ["#fff0a8", "#f0cd5b"],
    ice: ["#ffffff", "#f0eadb"],
    dot: "#5f9447",
  },
};
const watchers = [];
const watch = (then) => (watchers.push(then), then(order));
function change(next) {
  Object.assign(order, { placed: false }, next);
  watchers.forEach((then) => then(order));
}

const TIERS = [
  [34, 232],
  [60, 180],
  [88, 124],
]; // left edge and width, bottom one first
const TALL = 42;
const FLOOR = 146;

function realCake(svg, { people, kind }) {
  const { tiers } = SIZES[people];
  const { cake, ice, dot } = KINDS[kind];
  svg.replaceChildren();
  const defs = el("defs", {}, svg);
  const across = (id, [a, b]) => {
    const g = el("linearGradient", { id }, defs);
    [
      [0, b],
      [0.24, a],
      [0.55, a],
      [1, b],
    ].forEach(([offset, color]) =>
      el("stop", { offset, "stop-color": color }, g),
    );
  };
  const id = `c${(realCake.n = (realCake.n || 0) + 1)}`;
  across(`${id}a`, cake);
  across(`${id}b`, ice);
  el(
    "ellipse",
    { cx: 150, cy: FLOOR + 7, rx: 136, ry: 9, fill: "#0000001c" },
    svg,
  );
  el(
    "path",
    {
      d: `M22 ${FLOOR}a128 10 0 0 0 256 0v5a128 10 0 0 1-256 0z`,
      fill: "#dcd3ca",
    },
    svg,
  );
  el("ellipse", { cx: 150, cy: FLOOR, rx: 128, ry: 10, fill: "#f6f0ea" }, svg);
  for (let i = 0; i < tiers; i++) {
    const [x, w] = TIERS[i];
    const r = w / 2;
    const ry = r * 0.085;
    const y = FLOOR - 2 - i * TALL;
    const g = el("g", { class: "tier", style: `--i:${i}` }, svg);
    el(
      "path",
      {
        d: `M${x} ${y - TALL}v${TALL}a${r} ${ry} 0 0 0 ${w} 0v${-TALL}z`,
        fill: `url(#${id}a)`,
      },
      g,
    );
    // icing runs down in uneven drips
    const n = Math.round(w / 19);
    const step = w / n;
    let d = `M${x} ${y - TALL}v9`;
    for (let k = 0; k < n; k++) {
      const drop = [9, 16, 7, 13, 18, 8, 12][(k * 3 + i * 2) % 7];
      const sag = Math.sin(((k + 0.5) / n) * Math.PI) * ry;
      d += `q0 ${drop} ${(step / 2).toFixed(1)} ${drop}t${(step / 2).toFixed(1)} ${(-drop + sag * 0.02).toFixed(1)}`;
    }
    d += `V${y - TALL}z`;
    el("path", { d, fill: `url(#${id}b)` }, g);
    el("ellipse", { cx: x + r, cy: y - TALL, rx: r, ry, fill: ice[0] }, g);
    el(
      "ellipse",
      {
        cx: x + r - 6,
        cy: y - TALL - 0.6,
        rx: r * 0.86,
        ry: ry * 0.62,
        fill: "#ffffff3d",
      },
      g,
    );
    // berries on the step, or on top
    const top = i === tiers - 1;
    const spots = top ? [-26, -9, 8, 25] : [-r + 13, r - 13];
    spots.forEach((s, k) => {
      const [bx, by] = [
        x + r + s,
        y - TALL - 5 + (top ? [1, -2, -1, 1][k] : 0),
      ];
      el("circle", { cx: bx, cy: by, r: 7.4, fill: dot }, g);
      el("circle", { cx: bx - 2.4, cy: by - 2.6, r: 2, fill: "#ffffff8c" }, g);
    });
  }
}
function plainCake(svg, { people }) {
  const { tiers } = SIZES[people];
  svg.replaceChildren();
  el("path", { d: `M20 ${FLOOR}h260`, class: "p-line" }, svg);
  for (let i = 0; i < tiers; i++) {
    const [x, w] = TIERS[i];
    const g = el("g", { class: "tier", style: `--i:${i}` }, svg);
    el(
      "rect",
      { x, y: FLOOR - (i + 1) * TALL, width: w, height: TALL, class: "p-box" },
      g,
    );
    el(
      "path",
      {
        d: `M${x} ${FLOOR - (i + 1) * TALL}l${w} ${TALL}m0 ${-TALL}l${-w} ${TALL}`,
        class: "p-cross",
      },
      g,
    );
  }
}

const cakeSvg = () =>
  el("svg", { viewBox: "0 0 300 170", class: "cake", "aria-hidden": "true" });

// The prototype and the finished one have the same parts, in the same places.
function orderCard(finished) {
  const card = make("div", finished ? "card real" : "card proto");
  const top = make("div", "c-top");
  top.append(
    make("b", "", finished ? "Your Bakery" : "logo here"),
    make("span", "", finished ? "Order a cake" : "order page"),
  );
  const picture = make("div", "c-pic");
  const svg = cakeSvg();
  picture.append(svg);
  const ask = (label, options, key, name) => {
    const group = make("div", "c-ask");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    group.append(make("p", "", label));
    const row = make("div", "c-row");
    const buttons = options.map((value) => {
      const b = make("button", "", String(value));
      b.type = "button";
      b.onclick = () => change({ [key]: value });
      row.append(b);
      return b;
    });
    group.append(row);
    card.append(group);
    return (now) =>
      buttons.forEach((b, i) =>
        b.setAttribute("aria-pressed", options[i] === now[key]),
      );
  };
  card.append(top, picture);
  const people = ask("How many people?", [10, 25, 50], "people");
  const kind = ask("What kind?", Object.keys(KINDS), "kind");
  const foot = make("div", "c-foot");
  const price = make("strong");
  const buy = make("button", "c-buy");
  buy.type = "button";
  buy.onclick = () => change({ placed: !order.placed });
  foot.append(price, buy);
  card.append(foot);
  let shown = "";
  watch((now) => {
    people(now);
    kind(now);
    const key = `${now.people}${finished ? now.kind : ""}`;
    if (key !== shown) (finished ? realCake : plainCake)(svg, now);
    shown = key;
    price.textContent = `$${SIZES[now.people].price}`;
    buy.textContent = now.placed
      ? finished
        ? "Ready Saturday"
        : "ok, it works"
      : "Order it";
    buy.classList.toggle("on", now.placed);
  });
  return card;
}

// The sketch, 300 by 440 like the cards that cover it.
function sketchCard(parent, { live = false } = {}) {
  const svg = canvas(parent, 300, 440);
  const P = (strokes, more = {}) =>
    draw(svg, strokes, { tool: "pencil", ...more });
  const run = live && !Hand.still;
  let at = 200;
  const go = (strokes, speed = 900, more = {}) => {
    const { end } = P(strokes, run ? { at, speed, pause: 16, ...more } : more);
    at = end + 40;
  };
  // An earlier go at it, rubbed out.
  const ghost = el("g", { class: "rubbed" }, svg);
  draw(
    ghost,
    [
      box(52, 92, 170, 50, 6),
      box(78, 52, 118, 42, 6),
      ...letters("pies?", { x: 178, y: 44, size: 24, loose: 2 }),
    ],
    { tool: "pencil" },
  );
  go([box(3, 4, 292, 430, 22), box(6, 2, 290, 433, 26)], 2600);
  go(letters("cakes!!", { x: 22, y: 40, size: 27, loose: 2 }), 1300);
  go([line(20, 50, 118, 47)], 900);
  go(
    [
      poly(
        [
          [37, 200],
          [35, 160],
          [264, 157],
          [266, 199],
          [36, 201],
        ],
        2,
      ),
    ],
    1500,
  );
  go(
    [
      poly(
        [
          [64, 158],
          [62, 117],
          [238, 118],
          [237, 158],
        ],
        2,
      ),
    ],
    1500,
  );
  go(
    [
      poly(
        [
          [94, 117],
          [92, 78],
          [211, 76],
          [212, 117],
        ],
        2,
      ),
    ],
    1500,
  );
  go(
    [
      curve([
        [36, 170],
        [52, 180],
        [66, 168],
        [84, 184],
        [102, 169],
        [122, 180],
        [140, 169],
        [160, 185],
        [180, 168],
        [202, 181],
        [222, 168],
        [244, 180],
        [264, 168],
      ]),
    ],
    1600,
  );
  go(
    [
      curve([
        [63, 126],
        [80, 137],
        [96, 125],
        [116, 138],
        [136, 126],
        [156, 137],
        [176, 126],
        [198, 137],
        [216, 126],
        [238, 134],
      ]),
    ],
    1600,
  );
  go(
    [
      line(151, 76, 150, 56),
      curve([
        [150, 56],
        [145, 47],
        [151, 38],
        [156, 48],
        [150, 56],
      ]),
    ],
    900,
  );
  go(
    letters("how many tiers??", { x: 20, y: 240, size: 22, loose: 1.8 }),
    1500,
  );
  go(
    [
      box(20, 254, 44, 36, 7),
      box(76, 253, 44, 38, 7),
      box(132, 255, 44, 35, 7),
    ],
    1700,
  );
  go(
    [
      ...letters("1", { x: 37, y: 280, size: 22 }),
      ...letters("2", { x: 91, y: 280, size: 22 }),
      ...letters("3", { x: 147, y: 281, size: 22 }),
    ],
    1200,
  );
  go(letters("flavor", { x: 20, y: 328, size: 22, loose: 1.8 }), 1500);
  go([line(88, 330, 236, 328)], 1300);
  go(letters("fax it in?", { x: 168, y: 368, size: 21, loose: 2 }), 1500);
  go([line(162, 362, 278, 358), line(164, 366, 274, 362)], 1200);
  go([box(20, 380, 128, 40, 9)], 1600);
  go([shade(24, 384, 120, 32, 9)], 2200);
  return { svg, end: at };
}
