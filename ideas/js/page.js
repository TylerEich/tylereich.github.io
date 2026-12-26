"use strict";
/* ---------- headings, margins and the opening ---------- */

// Pencil notes and body handwriting are simply there.
function writeText() {
  for (const node of $$(".hand")) {
    if (!node.textContent.trim()) continue;
    Hand.rewrite(node);
    node.classList.add("ready");
  }
}

// A heading is there in pencil first. When you reach it, the pen goes over it.
function heading(node) {
  node.dataset.text ??= node.textContent.trim().replace(/\s+/g, " ");
  const text = node.dataset.text.replace(/ ?\/ ?/g, " ");
  const size = sizeOf(node);
  const lh = parseFloat(getComputedStyle(node).lineHeight);
  const room = node.clientWidth;
  // Whole phrases stay together where they fit. A slash marks where they end.
  const lines = [""];
  const fits = (more) => Hand.measure(`${lines.at(-1)} ${more}`.trim(), size) <= room;
  const add = (more) => (lines[lines.length - 1] = `${lines.at(-1)} ${more}`.trim());
  for (const phrase of node.dataset.text.split(" / ")) {
    if (lines.at(-1) && !fits(phrase)) lines.push("");
    if (fits(phrase)) add(phrase);
    else for (const word of phrase.split(" ")) lines.at(-1) && !fits(word) ? lines.push(word) : add(word);
  }
  const holder = document.createElement("span");
  const svg = canvas(holder, room, lines.length * lh);
  node.replaceChildren(make("span", "sr", text), svg);
  node.classList.add("ready");
  const base = lh / 2 + 0.36 * size;
  const write = (loose) => lines.flatMap((words, i) => letters(words, { size, y: base + i * lh, loose }));
  if (Hand.still || node.dataset.inked) return void draw(svg, write(1));
  draw(svg, write(1.6), { tool: "pencil faint" });
  Hand.seen(node, 0.9, () => {
    node.dataset.inked = "1";
    draw(svg, write(0.8), { speed: size * 34, pause: 18 });
  });
}

// "Got a solid plan?" gets rubbed out. You don't need one.
function opening(first) {
  const h1 = $("#open");
  const size = sizeOf(h1);
  const lh = parseFloat(getComputedStyle(h1).lineHeight);
  const w = h1.clientWidth;
  const holder = $(".drawn", h1);
  const svg = canvas(holder, w, lh * 2);
  h1.classList.add("ready");
  const y = lh / 2 + 0.36 * size;
  const x = -size * 0.07;
  const from = x + Hand.measure("Got a ", size);
  const old = letters("solid plan?", { size, x: from, y, loose: 1.3 });
  const wide = Hand.measure("solid plan?", size);
  const start = () => letters("Got a", { size, x, y, loose: 0.8 });
  const fresh = () => letters("rough idea?", { size, x: from, y, loose: 0.8 });
  const plenty = () => letters("That’s plenty.", { size, x, y: y + lh, loose: 0.8 });
  const smudge = (parent) => {
    const g = el("g", { class: "smudge" }, parent);
    el("ellipse", { cx: from + wide * 0.45, cy: y - size * 0.28, rx: wide * 0.56, ry: size * 0.42 }, g);
    return g;
  };
  if (Hand.still || !first) {
    smudge(svg);
    draw(el("g", { opacity: 0.16 }, svg), old, { tool: "pencil" });
    draw(svg, [...start(), ...fresh(), ...plenty()]);
    return;
  }
  const id = "rub";
  const mask = el("mask", { id, maskUnits: "userSpaceOnUse", x: 0, y: -lh, width: w + 200, height: lh * 4 }, svg);
  el("rect", { x: -50, y: -lh, width: w + 300, height: lh * 4, fill: "#fff" }, mask);
  const zig = [];
  const rows = 11;
  for (let i = 0; i <= rows; i++) zig.push([from - 6 + (wide * i) / rows + (i % 2 ? 14 : -4), y + (i % 2 ? -size * 0.86 : size * 0.4)]);
  const rub = stroke2(zig);
  const track = el("path", { d: rub, stroke: "#242424", "stroke-width": size * 0.7, fill: "none", pathLength: 1, "stroke-dasharray": "1 2", "stroke-dashoffset": 1 }, mask);
  const smear = smudge(svg);
  smear.style.opacity = 0;
  const a = draw(svg, start(), { at: 300, speed: size * 30, pause: 26 });
  const gone = el("g", { mask: `url(#${id})` }, svg);
  const b = draw(gone, old, { tool: "pencil", at: a.end + 40, speed: size * 34, pause: 20 });
  const crumbs = el("g", { class: "crumbs" }, svg);
  const block = el("g", { class: "eraser", opacity: 0 }, svg);
  el("rect", { x: -size * 0.2, y: -size * 0.62, width: size * 0.44, height: size * 0.8, rx: size * 0.09 }, block);
  el("path", { d: `M${-size * 0.2} ${-size * 0.3}h${size * 0.44}` }, block);
  const length = track.getTotalLength();
  const wait = b.end + 520;
  setTimeout(() => {
    const began = performance.now();
    const time = 1050;
    smear.animate([{ opacity: 0 }, { opacity: 1 }], { duration: time, fill: "forwards" });
    let dropped = 0;
    (function rubOut(now) {
      const t = clamp((now - began) / time);
      const s = smooth(t);
      track.setAttribute("stroke-dashoffset", 1 - s);
      const p = track.getPointAtLength(length * s);
      block.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${24 + Math.sin(t * 40) * 4})`);
      block.setAttribute("opacity", t < 1 ? 1 : 0);
      if (t * 16 > dropped) {
        dropped++;
        const c = el("path", { d: `M0 0q2 -1.6 ${3 + (dropped % 3)} .6`, transform: `translate(${p.x} ${p.y})` }, crumbs);
        const fall = lh * 0.35 + (dropped % 5) * 5;
        c.animate(
          [
            { transform: `translate(${p.x}px, ${p.y}px) rotate(0deg)` },
            { transform: `translate(${p.x + Hand.around(26)}px, ${y + fall}px) rotate(${Hand.around(200)}deg)` },
          ],
          { duration: 520, easing: "cubic-bezier(.4,0,1,.6)", fill: "forwards" },
        );
      }
      if (t < 1) return void requestAnimationFrame(rubOut);
      const c = draw(svg, fresh(), { at: 160, speed: size * 24, pause: 36 });
      draw(svg, plenty(), { at: c.end + 260, speed: size * 24, pause: 36 });
    })(began);
  }, wait);
}
const stroke2 = (p) => `M${p.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join("L")}`;

// The last line starts in type and ends in his own hand.
function yours() {
  const node = $("#yours");
  const size = sizeOf(node);
  const text = "I’m your guy.";
  const w = Hand.measure(text, size);
  const holder = document.createElement("span");
  const svg = canvas(holder, w, size * 1.3);
  node.replaceChildren(make("span", "sr", text), holder);
  node.classList.add("ready");
  const strokes = letters(text, { size, x: -size * 0.06, y: size * 0.88, loose: 0.8 });
  if (Hand.still || node.dataset.inked) return void draw(svg, strokes);
  Hand.seen(node, 0.9, () => {
    node.dataset.inked = "1";
    draw(svg, strokes, { at: 250, speed: size * 15, pause: 50 });
  });
}

/* things drawn in the margins, some of them rubbed out again */
const DOODLES = {
  window: () => [box(4, 6, 230, 170, 10), line(4, 36, 234, 35), ring(18, 21, 4), ring(32, 21, 4), box(20, 52, 92, 60, 5), line(128, 58, 214, 57), line(128, 74, 200, 75), line(128, 90, 208, 89), shade(20, 128, 70, 24, 8), box(20, 128, 70, 24, 6), ...letters("too busy", { x: 120, y: 150, size: 26, loose: 2 })],
  arrow: () => arrow([[6, 8], [26, 26], [52, 34], [88, 32]], 10),
  under: () => [curve([[2, 8], [60, 4], [130, 9], [210, 3]]), curve([[20, 15], [90, 11], [180, 13]])],
  crane: () => [poly([[4, 60], [46, 84], [92, 82], [106, 18], [122, 34]], 1), poly([[46, 84], [62, 44], [18, 6], [92, 82]], 1), poly([[62, 44], [104, 4], [92, 82]], 1)],
};
function doodles() {
  for (const node of $$("[data-doodle]")) {
    const [w, h] = node.dataset.size.split(" ");
    draw(canvas(node, w, h), DOODLES[node.dataset.doodle](), { tool: "pencil" });
  }
  $$(".care li").forEach((li) => {
    const svg = el("svg", { width: 26, height: 32, "aria-hidden": "true", class: "mark" });
    li.prepend(svg);
    const put = (at) => draw(svg, [tick(2, 24, 19)], at === undefined ? {} : { at, speed: 170 });
    if (Hand.still) put();
    else Hand.seen(li, 0.9, () => put(100));
  });
}

/* slips of paper, taped at the top, that lift a little as the page goes by */
$$(".slip").forEach((slip, i) => {
  const sway = new Spring(0, 90 - i * 12, 6 + i * 0.6);
  const paper = $(".leaf", slip);
  scene(slip, (dt) => {
    sway.to = clamp(pace * -13, -26, 26);
    const moving = sway.tick(dt);
    paper.style.transform = `rotateX(${clamp(sway.at, -30, 30).toFixed(2)}deg)`;
    paper.style.setProperty("--lift", Math.min(1, Math.abs(sway.at) / 20).toFixed(3));
    return moving;
  });
});

document.fonts.ready.then(() => {
  writeText();
  doodles();
  yours();
  let width = 0;
  const lay = () => {
    if (innerWidth === width) return;
    const first = !width;
    width = innerWidth;
    opening(first);
    $$("h2.pen, h3.pen").forEach(heading);
    if (!first) yours();
  };
  lay();
  addEventListener("resize", lay);
  wake();
});
