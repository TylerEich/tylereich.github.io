"use strict";
/* ---------- handwriting, headings, and the game's front door ---------- */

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
  const text = node.dataset.text;
  const size = sizeOf(node);
  const lh = parseFloat(getComputedStyle(node).lineHeight);
  const room = node.clientWidth;
  const lines = [""];
  for (const word of text.split(" ")) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (lines.at(-1) && Hand.measure(longer, size) > room) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  const holder = document.createElement("span");
  const svg = canvas(holder, room, lines.length * lh);
  node.replaceChildren(make("span", "sr", text), svg);
  node.classList.add("ready");
  const base = lh / 2 + 0.36 * size;
  const write = (loose) =>
    lines.flatMap((words, i) =>
      letters(words, { size, y: base + i * lh, loose }),
    );
  if (Hand.still || node.dataset.inked) return void draw(svg, write(1));
  draw(svg, write(1.6), { tool: "pencil faint" });
  const ink = () => {
    if (!svg.isConnected) return;
    node.dataset.inked = "1";
    draw(svg, write(0.8), { speed: size * 34, pause: 18 });
  };
  // On a sheet that's still rolled up, the pen waits for the roll to pass.
  const sheet = node.closest(".sheet");
  if (!sheet) Hand.seen(node, 0.9, ink);
  else if (sheet.dataset.open !== undefined) ink();
  else sheet.addEventListener("open", ink, { once: true });
}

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
  const strokes = letters(text, {
    size,
    x: -size * 0.06,
    y: size * 0.88,
    loose: 0.8,
  });
  if (Hand.still || node.dataset.inked) return void draw(svg, strokes);
  Hand.seen(node, 0.9, () => {
    node.dataset.inked = "1";
    draw(svg, strokes, { at: 250, speed: size * 15, pause: 50 });
  });
}

// The game only loads for people who get all the way down.
new IntersectionObserver(
  ([e], watch) => {
    if (!e.isIntersecting) return;
    watch.disconnect();
    const script = make("script");
    script.src = $("#last").dataset.game;
    document.body.append(script);
  },
  { rootMargin: "600px 0px" },
).observe($("#last"));

// Nothing jumps for people who asked for less motion, so don't tell them to tap.
if (Hand.still) $(".kid").textContent = "I was a Rubik’s Cube kid.";

document.fonts.ready.then(() => {
  writeText();
  yours();
  let width = 0;
  const lay = () => {
    if (innerWidth === width) return;
    const first = !width;
    width = innerWidth;
    $$("h2.pen").forEach(heading);
    if (!first) yours();
  };
  lay();
  addEventListener("resize", lay);
  wake();
});
