const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const { el, letters, line, poly, curve, box, ring, shade, tick, arrow, draw } = Hand;
const canvas = (parent, w, h) => {
  parent.replaceChildren();
  return el("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true" }, parent);
};
const sizeOf = (node) => parseFloat(getComputedStyle(node).fontSize);

/* ---------- words ---------- */

// Body text is simply there.
function writeText() {
  for (const node of $$(".hand")) {
    Hand.rewrite(node);
    node.classList.add("ready");
  }
}

// A heading is there in pencil first. When you reach it, the pen goes over it.
function heading(node) {
  const text = node.textContent.trim().replace(/\s+/g, " ");
  const size = sizeOf(node);
  const lh = parseFloat(getComputedStyle(node).lineHeight);
  const room = node.clientWidth;
  const lines = [""];
  for (const word of text.split(" ")) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (lines.at(-1) && Hand.measure(next, size) > room) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  const real = document.createElement("span");
  real.className = "sr";
  real.textContent = text;
  const holder = document.createElement("span");
  const svg = canvas(holder, room, lines.length * lh);
  node.replaceChildren(real, svg);
  node.classList.add("ready");
  const base = lh / 2 + 0.36 * size;
  const write = (loose) =>
    lines.flatMap((words, i) => letters(words, { size, y: base + i * lh, loose }));
  if (Hand.still) return void draw(svg, write(1));
  draw(svg, write(1.6), { tool: "pencil faint" });
  Hand.seen(node, 0.9, () => draw(svg, write(0.8), { speed: size * 34, pause: 18 }));
}

// The headline does what it says: the first half fast and loose, the second slowly.
function opening() {
  const h1 = $("#open");
  const size = sizeOf(h1);
  const lh = parseFloat(getComputedStyle(h1).lineHeight);
  const base = lh / 2 + 0.36 * size;
  const [quick, careful] = [...h1.children].map((span) => {
    const text = span.textContent.trim();
    const w = Hand.measure(text, size);
    const holder = document.createElement("span");
    const svg = canvas(holder, w, lh);
    span.replaceChildren(Object.assign(document.createElement("span"), { className: "sr", textContent: text }), svg);
    return { svg, text, w };
  });
  h1.classList.add("ready");
  const go = Hand.still ? 0 : size;
  const fast = { tool: "pencil", speed: go * 62, pause: 6 };
  const one = draw(quick.svg, letters(quick.text, { size, x: -size * 0.07, y: base, loose: 1.5 }), { ...fast, at: 250 });
  draw(quick.svg, letters(quick.text, { size, x: -size * 0.07, y: base, loose: 1.9 }), { ...fast, at: 420 }).g.style.opacity = 0.6;
  draw(careful.svg, letters(careful.text, { size, x: -size * 0.07, y: base, loose: 1.7 }), { ...fast, at: 500 }).g.style.opacity = 0.5;
  const pen = draw(careful.svg, letters(careful.text, { size, x: -size * 0.07, y: base, loose: 0.7 }), {
    at: one.end + 350,
    speed: go * 17,
    pause: 55,
  });
  const under = base + size * 0.24;
  draw(careful.svg, [curve([[2, under], [careful.w * 0.3, under - 3], [careful.w * 0.65, under + 1], [careful.w * 0.98, under - 5]])], {
    at: pen.end + 200,
    speed: go * 14,
  });
}

/* ---------- the time clock ----------
   One state. The sketch and the finished screen are both drawn from it, so
   using either one moves the other. */

const CODE = "1234";
const kiosk = $("#kiosk");
const marcus = { state: "out", since: 0 };
let view = "pad";
let typed = "";
let home;

const clock = (ms) =>
  new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const words = {
  in: { is: "Clocked in", note: "Have a good shift." },
  lunch: { is: "On lunch", note: "Enjoy your lunch." },
  out: { is: "Clocked out", note: "See you next time." },
};
const choices = () =>
  marcus.state === "in"
    ? [["out", "Clock out"], ["lunch", "Start lunch"]]
    : [["in", "Clock in"]];

const sketch = (() => {
  const W = 336;
  const H = 464;
  const place = $("#sketch");
  const svg = canvas(place, W, H);
  svg.style.maxWidth = "100%";
  svg.style.height = "auto";
  const frame = el("g", {}, svg);
  const time = el("g", {}, svg);
  let body = el("g", {}, svg);
  let marks = [];
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];
  const keyAt = (i) => [32 + (i % 3) * 96, 168 + Math.floor(i / 3) * 68, 80, 52];
  const spot = (i) => [168 + (i - 1.5) * 28, 138];

  const press = (x, y, w, h, label, then) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", label);
    Object.assign(button.style, {
      left: `${(x / W) * 100}%`,
      top: `${(y / H) * 100}%`,
      width: `${(w / W) * 100}%`,
      height: `${(h / H) * 100}%`,
    });
    button.addEventListener("click", () => {
      const s = draw(body, [shade(x + 5, y + 5, w - 10, h - 10, 9)], { tool: "pencil faint", speed: 5200 });
      s.g.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: 260, delay: 200, fill: "forwards" }).finished.then(() => s.g.remove());
      then();
    });
    place.append(button);
  };

  const now = (at = 0) => {
    time.replaceChildren();
    draw(time, letters(clock(Date.now()), { size: 21, x: 308, y: 46, align: 1 }), { tool: "pencil", at, speed: 1400, pause: 10 });
  };

  function outline(speed) {
    const a = draw(frame, [box(0, 8, 336, 448, 30)], { tool: "pencil", speed: speed && 2600 });
    draw(frame, [box(1, 9, 335, 446, 29)], { tool: "pencil faint", at: speed && 120, speed: speed && 2400 });
    const b = draw(frame, [box(16, 24, 304, 416, 16), line(16, 60, 320, 60)], { tool: "pencil", at: a.end, speed: speed && 2600 });
    draw(frame, [ring(38, 41, 8), poly([[38, 36], [38, 42], [42, 44]]), ...letters("Time clock", { size: 21, x: 54, y: 48 })], { tool: "pencil", at: b.end, speed: speed && 1500, pause: 12 });
    return speed ? b.end : 0;
  }

  function show(at = 0) {
    const old = body;
    old.style.pointerEvents = "none";
    if (Hand.still) old.remove();
    else old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).finished.then(() => old.remove());
    body = el("g", {}, svg);
    marks = [];
    const kept = place.contains(document.activeElement);
    $$("button", place).forEach((b) => b.remove());
    const quick = { tool: "pencil", at: at || 120, speed: 2600, pause: 14 };
    const pen = { at: at || 120, speed: 1500, pause: 22 };

    if (view === "pad") {
      draw(body, letters("Enter your code", { size: 32, x: 168, y: 108, align: 0.5 }), quick);
      draw(body, [0, 1, 2, 3].map((i) => ring(...spot(i), 8)), quick);
      keys.forEach((key, i) => {
        const [x, y, w, h] = keyAt(i);
        const face =
          key === "back"
            ? arrow([[x + 54, y + 27], [x + 26, y + 27]], 10)
            : letters(key, { size: key === "clear" ? 23 : 33, x: x + w / 2, y: y + (key === "clear" ? 33 : 38), align: 0.5 });
        draw(body, [box(x, y, w, h, 12), ...face], { ...quick, at: quick.at + 90 + i * 28 });
        press(x, y, w, h, key === "back" ? "Delete" : key === "clear" ? "Clear" : key, () => type(key));
      });
      fill();
    } else if (view === "person") {
      const p = marcus.since && marcus.state !== "out" ? `since ${clock(marcus.since)}` : "";
      draw(body, letters("Marcus Bell", { size: 38, x: 168, y: 116, align: 0.5 }), pen);
      draw(body, letters(words[marcus.state].is.toLowerCase(), { size: 30, x: 168, y: p ? 156 : 166, align: 0.5 }), { ...quick, at: pen.at + 200 });
      if (p) draw(body, letters(p, { size: 22, x: 168, y: 184, align: 0.5 }), { ...quick, at: pen.at + 300 });
      choices().forEach(([to, label], i) => {
        const y = 216 + i * 88;
        draw(body, [box(48, y, 240, 64, 14), ...letters(label, { size: 32, x: 168, y: y + 43, align: 0.5 })], { ...pen, at: pen.at + 260 + i * 240 });
        press(48, y, 240, 64, label, () => punch(to));
      });
      draw(body, letters("not you? cancel", { size: 20, x: 168, y: 420, align: 0.5 }), { ...quick, at: pen.at + 500 });
      press(92, 396, 152, 36, "Not you? Cancel", () => punch("cancel"));
    } else {
      draw(body, letters("Marcus, you’re", { size: 28, x: 168, y: 160, align: 0.5 }), quick);
      const big = draw(body, letters(words[marcus.state].is.toLowerCase(), { size: 52, x: 168, y: 220, align: 0.5 }), { ...pen, at: pen.at + 160 });
      big.g.style.strokeWidth = "3px";
      draw(body, letters(clock(marcus.since), { size: 40, x: 168, y: 280, align: 0.5 }), { ...pen, at: big.end });
      draw(body, [tick(146, 352, 40)], { at: big.end + 420, speed: 700 }).g.style.strokeWidth = "4px";
      press(28, 72, 280, 356, "Done", goHome);
    }
    if (kept) $("button", place)?.focus({ preventScroll: true });
  }

  function fill() {
    while (marks.length > typed.length) marks.pop().remove();
    while (marks.length < typed.length) {
      const [x, y] = spot(marks.length);
      marks.push(draw(body, [shade(x - 6, y - 6, 12, 12, 3.4)], { speed: 900 }).g);
    }
  }
  // Cross the wrong code out.
  function wrong() {
    const { g } = draw(body, [curve([[108, 140], [150, 136], [190, 140], [230, 135]])], { speed: 900 });
    g.style.strokeWidth = "3px";
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: 900, fill: "forwards" }).finished.then(() => g.remove());
  }
  return { outline, show, fill, wrong, now };
})();

function drawKiosk() {
  const { state, since } = marcus;
  const typing = kiosk.contains(document.activeElement);
  kiosk.dataset.view = view;
  kiosk.dataset.state = state;
  $(".state b").textContent = words[state].is;
  $(".state span").textContent = since && state !== "out" ? `since ${clock(since)}` : "";
  $(".note b").textContent = words[state].is;
  $(".note span:last-child").textContent = `at ${clock(since)}. ${words[state].note}`;
  if (typing) kiosk.focus({ preventScroll: true });
}
function go(to) {
  view = to;
  drawKiosk();
  sketch.show();
}
function type(key) {
  if (view !== "pad" || typed.length === CODE.length) return;
  if (key === "clear") typed = "";
  else if (key === "back") typed = typed.slice(0, -1);
  else typed += key;
  const dots = $(".dots");
  const show = () => {
    $$("i", dots).forEach((dot, i) => dot.classList.toggle("on", i < typed.length));
    sketch.fill();
  };
  dots.classList.remove("no");
  show();
  if (typed.length < CODE.length) return;
  const right = typed === CODE;
  setTimeout(() => {
    typed = "";
    show();
    if (right) go("person");
    else {
      dots.classList.add("no");
      sketch.wrong();
    }
  }, 260);
}
function punch(to) {
  if (to === "cancel") return goHome();
  marcus.state = to;
  marcus.since = Date.now();
  go("done");
  home = setTimeout(goHome, 4200);
}
function goHome() {
  clearTimeout(home);
  go("pad");
}
$(".keys").addEventListener("click", ({ target }) => {
  const key = target.closest("button");
  if (key) type(key.dataset.key ?? key.textContent.trim());
});
$(".person").addEventListener("click", ({ target }) => {
  const button = target.closest("button");
  if (button) punch(button.dataset.to);
});
$(".done").addEventListener("click", goHome);
$(".clock").addEventListener("keydown", ({ key }) => {
  if (/^\d$/.test(key)) type(key);
  else if (key === "Backspace") type("back");
});
let minute;
let begun = Hand.still;
const tellTime = () => {
  if (minute === clock(Date.now())) return;
  minute = clock(Date.now());
  $("[data-now]").textContent = new Date().toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  if (begun) sketch.now();
};

/* ---------- arrows from a sketch to the finished thing ---------- */

function arrows() {
  for (const node of $$(".to")) {
    const { clientWidth: w, clientHeight: h } = node;
    const svg = canvas(node, w, h);
    const across = h > w * 1.4;
    const strokes = across
      ? w > 60
        ? arrow([[14, h / 2 + 6], [w * 0.35, h / 2 - 12], [w * 0.65, h / 2 - 12], [w - 14, h / 2 + 4]], 14)
        : arrow([[5, h / 2 + 2], [16, h / 2 - 3], [27, h / 2]], 8)
      : arrow([[30, 14], [24, 30], [26, 48], [36, 64]], 12);
    const label =
      w > 60
        ? letters(node.dataset.label, across ? { size: w > 100 ? 22 : 18, x: w / 2, y: h / 2 - 28, align: 0.5 } : { size: 22, x: 56, y: 46 })
        : [];
    if (Hand.still) draw(svg, [...strokes, ...label]);
    else Hand.seen(node, 0.6, () => draw(svg, [...strokes, ...label], { at: 900, speed: 420, pause: 20 }));
  }
}

/* ---------- how it gets done ----------
   Three pencils work at the same time. One pen checks them. */

function tools(svg, plan) {
  const make = (kind) => {
    const g = el("g", { class: `tool ${kind}`, opacity: 0 }, svg);
    el("path", { d: "M0 0L3.5-9.5L31-37L37-31L9.5-3.5Z", fill: "var(--paper)" }, g);
    el("path", { d: "M3.5-9.5L9.5-3.5M26-32L32-26" }, g);
    el("path", { d: kind === "ink" ? "M3.5-9.5L31-37L37-31L9.5-3.5Z" : "M0 0L1.4-3.8L3.8-1.4Z", fill: "currentColor", stroke: "none" }, g);
    return g;
  };
  const start = performance.now();
  const all = plan.map(({ kind, jobs }) => ({ tool: make(kind), jobs: jobs.flat() }));
  const last = Math.max(...all.flatMap(({ jobs }) => jobs.map((j) => j.to)));
  let run = true;
  (function follow(t) {
    if (!run) return;
    const at = t - start;
    for (const { tool, jobs } of all) {
      const next = jobs.find((j) => j.to > at);
      const past = jobs.findLast((j) => j.to <= at);
      if (!next || next.from - at > 420) {
        tool.setAttribute("opacity", 0);
        continue;
      }
      const end = next.node.getPointAtLength(at < next.from ? 0 : next.node.getTotalLength() * ease((at - next.from) / (next.to - next.from), next));
      let { x, y } = end;
      if (at < next.from && past) {
        const from = past.node.getPointAtLength(past.node.getTotalLength());
        const p = Math.min(1, Math.max(0, (at - past.to) / Math.max(1, next.from - past.to)));
        x = from.x + (end.x - from.x) * p;
        y = from.y + (end.y - from.y) * p - Math.sin(p * Math.PI) * 5;
      }
      tool.setAttribute("opacity", 1);
      tool.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    }
    if (at < last + 100) requestAnimationFrame(follow);
    else all.forEach(({ tool }) => tool.remove());
  })(start);
  return () => (run = false);
}
const ease = (p, { from, to }) => (to - from > 260 ? (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2) : p);

let stop = () => {};
function board() {
  stop();
  const node = $("#board");
  const q = node.clientWidth >= 528 ? 24 : node.clientWidth / 22;
  const svg = canvas(node, 22 * q, 21 * q);
  const at = (i) => i * 8 * q;
  const top = 5.5 * q;
  const frame = (i) => box(at(i), top, 6 * q, 10 * q, q * 0.9);
  const b = (i, x, y, w, h, r = 0.25) => box(at(i) + x * q, top + y * q, w * q, h * q, r * q);
  const l = (i, x, y, x2) => line(at(i) + x * q, top + y * q, at(i) + x2 * q, top + y * q);
  const rows = [0, 1, 2, 3, 4];
  const parts = [
    () => [frame(0), l(0, 1, 1.4, 3.8), b(0, 1, 2.2, 4, 1.1), b(0, 1, 4, 4, 1.1), l(0, 1, 5.9, 4.4), l(0, 1, 6.5, 3.2)],
    () => [frame(1), l(1, 1, 1.4, 4.2), ...[0, 1, 2].flatMap((n) => [ring(at(1) + 1.5 * q, top + (3 + n * 2.2) * q, q * 0.5), l(1, 2.4, 2.8 + n * 2.2, 4.8), l(1, 2.4, 3.4 + n * 2.2, 3.8)])],
    () => [frame(2), l(2, 1, 1.4, 3.4), ...rows.flatMap((n) => [b(2, 1, 2.4 + n * 1.4, 0.7, 0.7, 0.1), l(2, 2.4, 2.8 + n * 1.4, n % 2 ? 4.2 : 4.9)])],
  ];
  const names = ["form", "approvals", "tests"];
  const small = () => b(0, 2.3, 8.1, 1.4, 0.6, 0.15);
  const large = () => [b(0, 1, 7.7, 4, 1.3), shade(at(0) + 1.2 * q, top + 7.9 * q, 3.6 * q, 0.9 * q, q * 0.42)];
  const name = (i) => letters(names[i], { size: q * 1.25, x: at(i) + 3 * q, y: top + 11.4 * q, align: 0.5 });
  const plan = () => [
    ...letters("time off, by the hour", { size: q * 1.22, x: 11 * q, y: 1.65 * q, align: 0.5 }),
    box(3.6 * q, 0.2 * q, 14.8 * q, 2.3 * q, q * 0.7),
    curve([[7 * q, 2.6 * q], [6 * q, 3.6 * q], [3.6 * q, 3.9 * q], [3 * q, 5.1 * q]]),
    curve([[11 * q, 2.6 * q], [11.1 * q, 3.8 * q], [11 * q, 5.1 * q]]),
    curve([[15 * q, 2.6 * q], [16 * q, 3.6 * q], [18.4 * q, 3.9 * q], [19 * q, 5.1 * q]]),
  ];
  const outs = ["web", "App Store", "Google Play"];
  const outAt = [0, 4.8, 13.2].map((x) => x * q);
  const outBox = (n) => [box(outAt[n], 18.7 * q, 1.1 * q, 1.1 * q, 2), ...letters(outs[n], { size: q * 1.2, x: outAt[n] + 1.6 * q, y: 19.7 * q })];
  const pass = (n) => tick(at(2) + 1.1 * q, top + (3 + n * 1.4) * q, q * 0.75);
  const sent = (n) => tick(outAt[n] + 0.2 * q, 19.6 * q, q * 1.15);

  if (Hand.still) {
    draw(svg, [...plan(), ...parts.flatMap((p) => p()), ...large(), ...names.flatMap((_, i) => name(i)), ...outs.flatMap((_, n) => outBox(n)), ...rows.map(pass), ...outs.map((_, n) => sent(n))]);
    return;
  }
  const PEN = { speed: q * 34, pause: 26 };
  const LEAD = { tool: "pencil", speed: q * 44, pause: 40 };
  const pen = [];
  const leads = [[], [], []];

  const p0 = draw(svg, plan(), { ...PEN, at: 200, speed: q * 46, pause: 10 });
  pen.push(p0.plan);
  // all three start together
  const drafts = parts.map((part, i) => {
    const d = draw(svg, i ? [...part(), ...name(i)] : [...part(), small(), ...name(0)], { ...LEAD, at: p0.end + 120 + i * 90 });
    leads[i].push(d.plan);
    return d;
  });
  let t = Math.max(...drafts.map((d) => d.end)) + 350;
  // the pen finds one thing wrong
  const mark = draw(svg, [ring(at(0) + 3 * q, top + 8.4 * q, 1.5 * q, 0.85 * q, 1.2), ...letters("bigger", { size: q * 1.35, x: at(0) + 6.3 * q, y: top + 9.2 * q })], { ...PEN, at: t, speed: q * 20 });
  pen.push(mark.plan);
  t = mark.end + 250;
  // rub it out, draw it again
  const wrong = drafts[0].plan[parts[0]().length].node;
  for (const gone of [wrong, mark.g]) {
    gone.setAttribute("opacity", 0);
    gone.animate([{ opacity: 1 }, { opacity: 0 }], { delay: t + (gone === mark.g ? 700 : 0), duration: 260, fill: "backwards" });
  }
  const redo = draw(svg, large(), { ...LEAD, at: t + 260 });
  leads[0].push(redo.plan);
  t = redo.end + 350;
  // then goes over all of it
  parts.forEach((part, i) => {
    const d = draw(svg, [...part(), ...(i ? [] : [b(0, 1, 7.7, 4, 1.3)]), ...name(i)], { ...PEN, at: t, speed: q * 58, pause: 12 });
    pen.push(d.plan);
    t = d.end + 120;
  });
  // the rest happens on its own, so no hand is holding a pen
  outs.forEach((_, n) => draw(svg, outBox(n), { at: t + n * 80, speed: q * 70, pause: 6 }));
  t += 450;
  const ticks = (stroke, when) => (draw(svg, [stroke], { at: when, speed: q * 18 }).g.style.strokeWidth = `${q / 7}px`);
  rows.forEach((n) => ticks(pass(n), t + n * 170));
  outs.forEach((_, n) => ticks(sent(n), t + 1050 + n * 260));

  stop = tools(svg, [...leads.map((jobs) => ({ kind: "pencil", jobs })), { kind: "ink", jobs: pen }]);
}

// The same work, in a line and side by side.
function race() {
  const node = $("#race");
  const svg = canvas(node, 352, 176);
  const go = Hand.still ? {} : { speed: 520, pause: 30 };
  const after = (ms) => (go.speed ? ms : 0);
  const done = (x, y, at) => draw(svg, letters("done", { size: 23, x, y }), { ...go, at: after(at) });
  const mine = (x, y) => [box(x, y, 60, 20, 6), shade(x + 2, y + 2, 56, 16, 7)];
  const run = () => {
    draw(svg, letters("one at a time", { size: 20, y: 18 }), go);
    draw(svg, [0, 1, 2].map((i) => box(i * 68, 32, 60, 20, 6)), { tool: "pencil", ...go, at: after(300) });
    done(276, 50, draw(svg, mine(204, 32), { ...go, at: after(1450) }).end);
    draw(svg, letters("all at once", { size: 20, y: 98 }), go);
    [0, 1, 2].forEach((i) => draw(svg, [box(0, 110 + i * 24, 60, 18, 6)], { tool: "pencil", ...go, at: after(300) }));
    done(140, 151, draw(svg, mine(68, 133), { ...go, at: after(680) }).end);
  };
  if (Hand.still) run();
  else Hand.seen(node, 0.8, run);
}

/* ---------- the trail map ---------- */

function trail() {
  const node = $("#trail");
  const w = node.clientWidth;
  const h = (w * 500) / 340;
  const svg = canvas(node, w, h);
  const k = w / 720;
  const clip = (points) => points.filter(([, y]) => y - 54 < h / k - 8).map(([x, y]) => [Math.min(w - 5, Math.max(5, x * k)), (y - 54) * k + 6]);
  const roads = [
    [[0, 290], [300, 288], [590, 290]],
    [[85, 290], [100, 325], [280, 390], [360, 500], [460, 535]],
    [[345, 232], [342, 330], [340, 420]],
    [[582, 232], [582, 380], [582, 530]],
    [[460, 545], [460, 700], [460, 960]],
    [[720, 440], [640, 560], [580, 700], [555, 840], [520, 910], [400, 1035], [330, 1100]],
    [[0, 778], [240, 776], [470, 775], [720, 770]],
    [[675, 780], [674, 900], [675, 1010]],
  ].map((r) => curve(clip(r)));
  const trails = [
    [[0, 528], [210, 531], [425, 535]],
    [[425, 535], [460, 546], [600, 537], [720, 535]],
    [[680, 375], [650, 420], [650, 520], [625, 532]],
    [[0, 1017], [240, 1014], [455, 1012], [675, 1015]],
  ].map((r) => curve(clip(r)));
  const r = w * 0.115;
  const shell = [
    curve([[2, h], [2, r], [r * 0.3, r * 0.3], [r, 2], [w - r, 2], [w - r * 0.3, r * 0.3], [w - 2, r], [w - 2, h]].flatMap((p, i, all) => (i && all[i - 1] ? [[(all[i - 1][0] + p[0]) / 2, (all[i - 1][1] + p[1]) / 2], p] : [p]))),
    line(6, 184 * k, w - 6, 184 * k),
  ];
  const name = "Fort Wayne Trails";
  const title = letters(name, { size: (490 * k) / Hand.measure(name, 1), x: 172 * k, y: 106 * k });
  const badge = [poly([[34 * k, 40 * k], [140 * k, 40 * k], [140 * k, 110 * k], [88 * k, 146 * k], [34 * k, 110 * k], [34 * k, 40 * k]])];
  if (Hand.still) {
    draw(svg, [...shell, ...badge, ...title, ...roads], { tool: "pencil" });
    draw(svg, trails).g.style.strokeWidth = `${Math.max(2.4, 9 * k)}px`;
    return;
  }
  Hand.seen(node, 0.35, () => {
    const a = draw(svg, shell, { tool: "pencil", speed: w * 8 });
    draw(svg, [...badge, ...title], { tool: "pencil", at: a.end, speed: w * 6, pause: 14 });
    const b = draw(svg, roads, { tool: "pencil", at: a.end, speed: w * 5, pause: 30 });
    draw(svg, trails, { at: b.end + 200, speed: w * 1.7, pause: 180 }).g.style.strokeWidth = `${Math.max(2.4, 9 * k)}px`;
  });
}

/* ---------- small marks in lists ---------- */

function lists() {
  $$(".steps li").forEach((li, i) => {
    const svg = el("svg", { width: 24, height: 32, "aria-hidden": "true" }, li);
    draw(svg, [ring(10, 17, 11), ...letters(String(i + 1), { size: 18, x: 10, y: 24, align: 0.5 })]);
  });
  // Tick a box and it goes in the email.
  const mail = $(".mail a");
  const href = mail.href;
  const ticked = new Set();
  $$(".boxes li").forEach((li, i, all) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("role", "checkbox");
    button.setAttribute("aria-label", li.dataset.ask);
    li.prepend(button);
    const svg = el("svg", { width: 24, height: 32, "aria-hidden": "true" }, button);
    draw(svg, [box(1, 8, 16, 16, 2)]);
    let mark;
    const set = (on) => {
      button.setAttribute("aria-checked", on);
      ticked[on ? "add" : "delete"](i);
      if (on) {
        mark = draw(svg, [tick(3, 21, 17)], { speed: 150 }).g;
        mark.style.strokeWidth = "2.6px";
      } else mark?.remove();
      const list = all.filter((_, n) => ticked.has(n)).map((one) => `- ${one.dataset.ask}`);
      mail.href = list.length
        ? `${href}&body=${encodeURIComponent(`Hi Tyler,\n\nI could use a hand with:\n${list.join("\n")}\n\n`)}`
        : href;
    };
    set(false);
    li.addEventListener("click", ({ target }) => {
      if (!target.closest("a")) set(!ticked.has(i));
    });
  });
}

/* ---------- put it all down ---------- */

document.fonts.ready.then(() => {
  writeText();
  lists();
  opening();
  $$("h2").forEach(heading);
  drawKiosk();
  tellTime();
  setInterval(tellTime, 1000);
  if (Hand.still) {
    sketch.outline();
    sketch.show();
  } else {
    Hand.seen($("#sketch"), 0.3, () => {
      begun = true;
      const ready = sketch.outline(true);
      sketch.now(ready);
      sketch.show(ready + 150);
    });
  }
  arrows();
  race();
  trail();
  Hand.still ? board() : Hand.seen($("#board"), 0.45, board);
  $("#again").addEventListener("click", board);

  // A turned phone or a resized window gets everything redrawn to fit, at once.
  let wide = $(".page").clientWidth;
  let settle;
  addEventListener("resize", () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (wide === $(".page").clientWidth) return;
      wide = $(".page").clientWidth;
      const was = Hand.still;
      Hand.still = true;
      opening();
      $$("h2").forEach(heading);
      arrows();
      trail();
      board();
      Hand.still = was;
    }, 200);
  });
});
