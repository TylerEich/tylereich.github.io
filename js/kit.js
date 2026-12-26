"use strict";
/* Shared bits: the pen's tools, a few helpers, springs, and one loop that only
   runs while something on screen is moving. */
const { el, letters, line, poly, curve, box, ring, shade, tick, arrow, draw } =
  Hand;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const part = (t, a, b) => clamp((t - a) / (b - a));
const sizeOf = (node) => parseFloat(getComputedStyle(node).fontSize);
const make = (tag, className = "", text = "") =>
  Object.assign(document.createElement(tag), { className, textContent: text });
const canvas = (parent, w, h) => {
  parent.replaceChildren();
  return el(
    "svg",
    { width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true" },
    parent,
  );
};
// A color from the stylesheet, worked out for light or dark.
const known = {};
const token = (name) => {
  if (known[name]) return known[name];
  const probe = make("i");
  probe.style.color = `var(${name})`;
  document.body.append(probe);
  known[name] = getComputedStyle(probe).color;
  probe.remove();
  return known[name];
};
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
  for (const name in known) delete known[name];
});

// Handwriting that can change.
function say(node, text) {
  if (node.dataset.said === text) return;
  node.dataset.said = text;
  node.textContent = text;
  Hand.rewrite(node);
  node.classList.add("ready");
}

// Builds a piece to fit its box, and again when the box changes width.
function fit(root, build) {
  let width = 0;
  document.fonts.ready.then(() =>
    new ResizeObserver(() => {
      const now = root.clientWidth;
      if (!now || now === width) return;
      width = now;
      build(now);
      wake();
    }).observe(root),
  );
}
// When it comes into view, once it's been built.
const arrive = (node, share, then) =>
  document.fonts.ready.then(() =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => Hand.seen(node, share, then)),
    ),
  );

/* ---------- movement ---------- */
// Something with a bit of weight, pulled toward `to`.
class Spring {
  constructor(at = 0, stiff = 120, drag = 20) {
    Object.assign(this, { at, to: at, v: 0, stiff, drag });
  }
  tick(dt) {
    if (Hand.still) {
      this.at = this.to;
      this.v = 0;
      return false;
    }
    for (let left = dt; left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      this.v += ((this.to - this.at) * this.stiff - this.v * this.drag) * h;
      this.at += this.v * h;
    }
    const moving =
      Math.abs(this.to - this.at) > 0.0004 || Math.abs(this.v) > 0.002;
    if (!moving) {
      this.at = this.to;
      this.v = 0;
    }
    return moving;
  }
}

// A scene moves only while it's on screen. tick(seconds) says if it's still going.
const scenes = [];
let looping = false;
let last = 0;
let pace = 0; // how fast the page is scrolling, in screens a second
let was = scrollY;
function scene(node, tick) {
  const one = { tick, seen: false };
  scenes.push(one);
  new IntersectionObserver(
    ([e]) => {
      one.seen = e.isIntersecting;
      one.fresh = true;
      if (one.seen) wake();
    },
    { rootMargin: "20% 0px" },
  ).observe(node);
}
function wake() {
  if (looping) return;
  looping = true;
  last = performance.now();
  requestAnimationFrame(go);
}
/* Asking where something is right after moving something else makes the browser
   work it all out again. So every place is read once, before anything moves. */
const places = new Map();
const spot = (node) => {
  if (!looping || !places.has(node))
    places.set(node, node.getBoundingClientRect());
  return places.get(node);
};
function go(now) {
  const dt = clamp((now - last) / 1000, 0.001, 0.05);
  last = now;
  pace = mix(pace, (scrollY - was) / innerHeight / dt, 1 - Math.exp(-dt * 17));
  was = scrollY;
  for (const node of places.keys())
    places.set(node, node.getBoundingClientRect());
  let moving = Math.abs(pace) > 0.01;
  if (finger.side.tick(dt)) moving = true;
  if (finger.known.tick(dt)) moving = true;
  for (const one of scenes) {
    if (!one.seen) continue;
    if (one.tick(dt, one.fresh)) moving = true;
    one.fresh = false;
  }
  if (moving) requestAnimationFrame(go);
  else {
    looping = false;
    pace = 0;
  }
}
/* Where the finger is, side to side: -1 is the left edge and 1 is the right.
   The paper lifts from there. Listening never holds up the scrolling. */
const finger = {
  x: 0,
  y: 0,
  down: false,
  side: new Spring(0, 90, 17),
  known: new Spring(0, 60, 15), // 0 until there has been a finger at all
};
function feel(x, y) {
  Object.assign(finger, { x, y, down: true });
  finger.side.to = clamp((x / innerWidth - 0.5) * 2.3, -1, 1);
  finger.known.to = 1;
  wake();
}
if (!Hand.still) {
  const touch = ({ touches: [t] }) => t && feel(t.clientX, t.clientY);
  const lift = () => ((finger.down = false), wake());
  for (const name of ["touchstart", "touchmove"])
    addEventListener(name, touch, { passive: true });
  for (const name of ["touchend", "touchcancel"])
    addEventListener(name, lift, { passive: true });
  addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") feel(event.clientX, event.clientY);
  });
  document.documentElement.addEventListener("mouseleave", lift);
}
addEventListener("scroll", wake, { passive: true });
addEventListener("resize", wake);

// How far a tall section has been scrolled through, 0 to 1.
const through = (node, screen = innerHeight) => {
  const r = spot(node);
  return clamp(-r.top / Math.max(1, r.height - screen));
};

/* ---------- shapes that get cut ---------- */
const cut = (points, side) =>
  points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const [da, db] = [side(a), side(b)];
    const out = da >= 0 ? [a] : [];
    if (da >= 0 !== db >= 0)
      out.push([
        a[0] + ((b[0] - a[0]) * da) / (da - db),
        a[1] + ((b[1] - a[1]) * da) / (da - db),
      ]);
    return out;
  });
const clip = (points) =>
  points.length > 2
    ? `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`
    : "polygon(0 0,0 0,0 0)";

/* ---------- hints ----------
   Whatever is nearest the middle of the screen stirs once in a while. One thing
   at a time, three times at most, and never again once it's been touched. */
const hints = [];
function hint(node, stir, left = 3) {
  const one = { node, stir, left, seen: false };
  hints.push(one);
  new IntersectionObserver(([e]) => (one.seen = e.isIntersecting), {
    threshold: 0.5,
  }).observe(node);
  return { used: () => (one.left = 0) };
}
if (!Hand.still)
  setInterval(() => {
    if (document.hidden) return;
    const off = ({ node }) => {
      const r = node.getBoundingClientRect();
      return Math.abs(r.top + r.height / 2 - innerHeight / 2);
    };
    const [next] = hints
      .filter((h) => h.seen && h.left > 0 && h.node.dataset.rest !== undefined)
      .sort((a, b) => off(a) - off(b));
    if (!next) return;
    next.left--;
    next.stir();
    wake();
  }, 3800);
