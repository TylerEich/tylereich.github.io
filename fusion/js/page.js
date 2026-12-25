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

// The last line starts in type and ends in his own hand.
function yours() {
  const node = $("#yours");
  const size = sizeOf(node);
  const text = node.textContent.trim();
  const real = Object.assign(document.createElement("span"), { className: "sr", textContent: text });
  const holder = document.createElement("span");
  const w = Hand.measure(text, size);
  const svg = canvas(holder, w, size * 1.3);
  node.replaceChildren(real, holder);
  node.classList.add("ready");
  const strokes = letters(text, { size, x: -size * 0.06, y: size * 0.88, loose: 0.8 });
  const under = curve([[2, size * 1.14], [w * 0.35, size * 1.1], [w * 0.7, size * 1.13], [w * 0.97, size * 1.06]]);
  if (Hand.still) return void draw(svg, [...strokes, under]);
  Hand.seen(node, 0.9, () => {
    const pen = draw(svg, strokes, { at: 250, speed: size * 15, pause: 50 });
    draw(svg, [under], { at: pen.end + 150, speed: size * 14 });
  });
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
  $$("h2.pen").forEach(heading);
  yours();
  race();
  Hand.still ? board() : Hand.seen($("#board"), 0.45, board);
  $("#again").addEventListener("click", board);
  const [work] = $$(".reveal").map((section) =>
    sheet(section, $$("[data-now], .dots, .view, #hint, #sheet tr", section)),
  );
  onClock = work.sync;
  $("#kiosk").addEventListener("click", ({ target }) => work.press(target.closest("button")));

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
      $$("h2.pen").forEach(heading);
      yours();
      board();
      Hand.still = was;
    }, 200);
  });
});
