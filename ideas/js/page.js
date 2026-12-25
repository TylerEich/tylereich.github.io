/* ---------- the headings, the light switch and the last row ---------- */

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
  if (Hand.still) return void draw(svg, strokes);
  Hand.seen(node, 0.9, () => draw(svg, strokes, { at: 250, speed: size * 15, pause: 50 }));
}

// Flip it.
function lights() {
  const lamp = $("#switch");
  const root = document.documentElement;
  const dark = () => (root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  const paint = () => {
    const on = !dark();
    const svg = canvas(lamp, 26, 40);
    draw(svg, [
      box(1, 1, 23, 37, 4),
      ...(on ? [box(8, 11, 9, 8, 1.5), line(8, 19, 8, 26), line(17, 19, 17, 26), line(8, 26, 17, 26)] : [box(8, 18, 9, 8, 1.5), line(8, 18, 8, 12), line(17, 18, 17, 12), line(8, 12, 17, 12)]),
    ]);
    lamp.setAttribute("aria-pressed", on);
  };
  lamp.onclick = () => {
    root.dataset.theme = dark() ? "light" : "dark";
    paint();
    wink.used();
  };
  const wink = hint(lamp, () => lamp.animate([{ rotate: "0deg" }, { rotate: "-9deg" }, { rotate: "7deg" }, { rotate: "0deg" }], { duration: 600 }));
  lamp.dataset.rest = "";
  paint();
}

// Everything on the page once more, small, along one line.
const ROW = [
  ["#listen", "The radio", () => [box(4, 14, 42, 26, 6), ring(16, 27, 7), ring(37, 32, 4), line(26, 21, 42, 21), line(34, 14, 42, 4)]],
  ["#how", "The agents", () => [ring(8, 25, 4), curve([[13, 24], [22, 20], [28, 9], [38, 9]]), line(13, 25, 38, 25), curve([[13, 26], [22, 30], [28, 41], [38, 41]]), ring(42, 9, 3.4), ring(42, 25, 3.4), ring(42, 41, 3.4)]],
  ["#work", "The time clock", () => [box(10, 3, 30, 42, 5), ...[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => ring(18 + c * 7, 20 + r * 8, 1.6))), line(16, 11, 34, 11)]],
  ["#under", "The layers", () => [0, 1, 2].map((i) => poly([[4, 37 - i * 10], [25, 46 - i * 10], [46, 35 - i * 10], [25, 26 - i * 10], [4, 37 - i * 10]]))],
  ["#trails", "The magnifying glass", () => [ring(21, 20, 14), line(31, 31, 45, 45), curve([[12, 22], [19, 17], [24, 23], [31, 18]])]],
  ["#small", "The flip pad", () => [poly([[8, 5], [42, 5], [42, 31], [30, 44], [8, 44], [8, 5]]), curve([[42, 31], [33, 33], [30, 44]]), line(8, 11, 42, 11)]],
  ["#post", "The paper plane", () => [poly([[2, 26], [47, 6], [30, 43], [23, 31], [2, 26]]), line(23, 31, 47, 6)]],
];
function row() {
  const icons = $("#row .icons");
  const w = icons.clientWidth;
  const each = Math.min(120, w / ROW.length);
  const size = Math.min(50, each - 8);
  icons.replaceChildren();
  const svg = el("svg", { width: w, height: 58, "aria-hidden": "true" }, icons);
  const links = ROW.map(([href, name], i) => {
    const a = make("a");
    a.href = href;
    a.setAttribute("aria-label", name);
    Object.assign(a.style, { left: `${i * each}px`, width: `${each}px` });
    icons.append(a);
    return a;
  });
  const go = Hand.still ? 0 : 260;
  const ink = () => {
    let at = 0;
    ROW.forEach(([, , shape], i) => {
      const g = el("g", { transform: `translate(${i * each} 4) scale(${size / 50})` }, svg);
      at = draw(g, shape(), { at, speed: go, pause: 20 }).end;
      if (i < ROW.length - 1 && each - size > 14) at = draw(svg, [curve([[i * each + size + 1, 30], [i * each + (size + each) / 2, 32], [(i + 1) * each - 3, 30]])], { tool: "pencil", at, speed: go, pause: 0 }).end;
    });
  };
  links.length && (Hand.still ? ink() : Hand.seen(icons, 0.9, ink));
}

/* ---------- put it all down ---------- */

document.fonts.ready.then(() => {
  writeText();
  $$(".steps li").forEach((li, i) => {
    const svg = el("svg", { width: 24, height: 32, "aria-hidden": "true" }, li);
    draw(svg, [ring(10, 17, 11), ...letters(String(i + 1), { size: 18, x: 10, y: 24, align: 0.5 })]);
  });
  opening();
  $$("h2.pen").forEach(heading);
  yours();
  lights();
  row();

  // A turned phone or a resized window gets the big words redrawn to fit, at once.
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
      row();
      Hand.still = was;
    }, 200);
  });
});
