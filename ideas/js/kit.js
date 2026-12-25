/* Shared bits: the pen's tools and a few small helpers. */
const { el, letters, line, poly, curve, box, ring, shade, tick, arrow, draw } = Hand;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const sizeOf = (node) => parseFloat(getComputedStyle(node).fontSize);
const make = (tag, className = "", text = "") =>
  Object.assign(document.createElement(tag), { className, textContent: text });
const canvas = (parent, w, h) => {
  parent.replaceChildren();
  return el("svg", { width: w, height: h, viewBox: `0 0 ${w} ${h}`, "aria-hidden": "true" }, parent);
};

// Handwriting that can change.
function say(node, text) {
  if (node.dataset.said === text) return;
  node.dataset.said = text;
  node.textContent = text;
  Hand.rewrite(node);
  node.classList.add("ready");
}

// Builds a piece to fit its box, and again when the box gets wider or narrower.
function fit(root, build) {
  let width = 0;
  document.fonts.ready.then(() =>
    new ResizeObserver(() => {
      const now = root.clientWidth;
      if (!now || now === width) return;
      width = now;
      build(now);
    }).observe(root),
  );
}

// When it comes into view, once it's been built.
const arrive = (node, share, then) =>
  document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(() => Hand.seen(node, share, then))));

// One tween at a time per name. A new one, or stop(name), ends the last.
const running = {};
const stop = (name) => cancelAnimationFrame(running[name]);
function tween(name, ms, step, done) {
  stop(name);
  const start = performance.now();
  (function go(now) {
    const t = Hand.still ? 1 : clamp((now - start) / ms);
    step(t);
    if (t < 1) running[name] = requestAnimationFrame(go);
    else done?.();
  })(start);
}

/* ---------- hints ----------
   Whatever is nearest the middle of the screen stirs once in a while. One thing
   at a time, three times at most, and never again once it's been touched. */
const hints = [];
function hint(node, stir) {
  const one = { node, stir, left: 3, seen: false };
  hints.push(one);
  new IntersectionObserver(([e]) => (one.seen = e.isIntersecting), { threshold: 0.6 }).observe(node);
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
  }, 4200);
