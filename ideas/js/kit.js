"use strict";
/* Shared bits: the pen's tools, a few helpers, springs, and one loop that only
   runs while something on screen is moving. */
const { el, letters, line, poly, curve, box, ring, shade, tick, arrow, draw } = Hand;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const part = (t, a, b) => clamp((t - a) / (b - a));
const sizeOf = (node) => parseFloat(getComputedStyle(node).fontSize);
const make = (tag, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });
const canvas = (parent, w, h) => {
  parent.replaceChildren();
  return el("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true" }, parent);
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
  document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => Hand.seen(node, share, then))));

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
    const moving = Math.abs(this.to - this.at) > 0.0004 || Math.abs(this.v) > 0.002;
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
function go(now) {
  const dt = clamp((now - last) / 1000, 0.001, 0.05);
  last = now;
  pace = mix(pace, (scrollY - was) / innerHeight / dt, 0.25);
  was = scrollY;
  let moving = Math.abs(pace) > 0.01;
  for (const one of scenes) if (one.seen && one.tick(dt)) moving = true;
  if (moving) requestAnimationFrame(go);
  else {
    looping = false;
    pace = 0;
  }
}
addEventListener("scroll", wake, { passive: true });
addEventListener("resize", wake);

// How far a tall section has been scrolled through, 0 to 1.
const through = (node) => {
  const r = node.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height - innerHeight));
};

/* ---------- paper corners ----------
   Hold a corner at (x, y) and the sheet folds along the line halfway between
   there and where the corner used to be. */
const cut = (points, side) =>
  points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const [da, db] = [side(a), side(b)];
    const out = da >= 0 ? [a] : [];
    if (da >= 0 !== db >= 0) out.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
    return out;
  });
const clip = (points) =>
  points.length > 2 ? `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})` : "polygon(0 0,0 0,0 0)";

function peeler(sheet, flap, shadow) {
  const roll = make("i", "curl");
  const under = make("i", "gloom");
  flap.append(roll);
  shadow.append(under);
  flap.hidden = shadow.hidden = true;
  return (W, H, x, y) => {
    const [dx, dy] = [W - x, H - y];
    const length = Math.hypot(dx, dy);
    flap.hidden = shadow.hidden = length < 2;
    if (length < 2) return void (sheet.style.clipPath = "none");
    const [ux, uy] = [dx / length, dy / length];
    const mid = [(W + x) / 2, (H + y) / 2];
    const side = ([px, py]) => (mid[0] - px) * ux + (mid[1] - py) * uy;
    const page = [[0, 0], [W, 0], [W, H], [0, H]];
    sheet.style.clipPath = clip(cut(page, side));
    const gone = cut(page, (p) => -side(p));
    shadow.style.clipPath = clip(gone);
    flap.style.clipPath = clip(
      gone.map((p) => {
        const d = 2 * side(p);
        return [p[0] + ux * d, p[1] + uy * d];
      }),
    );
    // Both shades run along the fold.
    const turn = `translate(${mid[0]}px, ${mid[1]}px) rotate(${Math.atan2(uy, ux)}rad)`;
    const deep = clamp(length / 260, 0.25, 1);
    roll.style.transform = `${turn} scaleX(${deep})`;
    under.style.transform = `${turn} scaleX(${deep})`;
  };
}

/* ---------- hints ----------
   Whatever is nearest the middle of the screen stirs once in a while. One thing
   at a time, three times at most, and never again once it's been touched. */
const hints = [];
function hint(node, stir) {
  const one = { node, stir, left: 3, seen: false };
  hints.push(one);
  new IntersectionObserver(([e]) => (one.seen = e.isIntersecting), { threshold: 0.5 }).observe(node);
  return { used: () => (one.left = 0) };
}
if (!Hand.still)
  setInterval(() => {
    if (document.hidden) return;
    const off = ({ node }) => {
      const r = node.getBoundingClientRect();
      return Math.abs(r.top + r.height / 2 - innerHeight / 2);
    };
    const [next] = hints.filter((h) => h.seen && h.left > 0 && h.node.dataset.rest !== undefined).sort((a, b) => off(a) - off(b));
    if (!next) return;
    next.left--;
    next.stir();
    wake();
  }, 3800);
