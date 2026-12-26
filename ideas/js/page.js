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

// Splits words into letters that can each do their own thing.
function split(node) {
  const text = node.textContent.trim().replace(/\s+/g, " ");
  const out = [];
  const pull = (parent) => {
    for (const child of [...parent.childNodes]) {
      if (child.nodeType !== 3) {
        pull(child);
        continue;
      }
      const bits = child.data.split(/(\s+)/).map((word) => {
        if (!word.trim()) return word && " ";
        const whole = make("span", "word");
        for (const c of word) {
          const l = make("span", "l", c);
          l.style.setProperty("--i", out.length);
          out.push(l);
          whole.append(l);
        }
        return whole;
      });
      child.replaceWith(...bits);
    }
  };
  pull(node);
  const drawn = make("span");
  drawn.setAttribute("aria-hidden", "true");
  drawn.append(...node.childNodes);
  node.append(make("span", "sr", text), drawn);
  return out;
}

/* The big line leans into your finger. Thin letters get heavier near it, and
   heavy ones get lighter. */
function press(title) {
  const near = new Spring(0, 70, 15);
  const x = new Spring(0, 220, 28);
  const y = new Spring(0, 220, 28);
  const all = split(title).map((node) => ({
    node,
    own: node.closest(".thick") ? 780 : 250,
    now: 0,
  }));
  let width = 0;
  const lay = (box) => {
    width = innerWidth;
    for (const l of all) {
      const r = l.node.getBoundingClientRect();
      l.at = [r.left + r.width / 2 - box.left, r.top + r.height / 2 - box.top];
    }
  };
  scene(title, (dt) => {
    const box = spot(title);
    if (width !== innerWidth && near.at < 0.001) lay(box);
    const size = box.height / 3;
    const [fx, fy] = [finger.x - box.left, finger.y - box.top];
    const over = finger.down && fy > -size && fy < box.height + size ? 1 : 0;
    near.to = over;
    if (over) ((x.to = fx), (y.to = fy));
    if (near.at < 0.02) ((x.at = x.to), (y.at = y.to));
    const moving = [near, x, y].map((s) => s.tick(dt)).some(Boolean);
    for (const l of all) {
      if (!l.at) continue;
      const d = Math.hypot(l.at[0] - x.at, l.at[1] - y.at) / (size * 1.35);
      const k = near.at * Math.exp(-d * d);
      const now = Math.round((l.own < 500 ? 470 : -430) * k * 0.2) * 5;
      if (now === l.now) continue;
      l.now = now;
      l.node.style.fontWeight = now ? l.own + now : "";
    }
    return moving;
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
  $$(".typed").forEach(split);
  if (!Hand.still) press($("#open"));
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
