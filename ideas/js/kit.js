/* Shared bits: the pen, small helpers, and what the visitor has done so far. */
const { el, letters, line, poly, curve, box, ring, shade, tick, arrow, draw, seen } = Hand;
const $ = (q, root = document) => root.querySelector(q);
const $$ = (q, root = document) => [...root.querySelectorAll(q)];
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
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
}

// Builds a demo to fit its panel, and again when the panel's width changes.
function demo(id, build) {
  const root = document.getElementById(id);
  let width = 0;
  new ResizeObserver(() => {
    const now = root.clientWidth;
    if (!now || now === width) return;
    width = now;
    build(root, now);
  }).observe(root);
}

// One tween at a time per name.
const running = {};
function tween(name, ms, step, done) {
  cancelAnimationFrame(running[name]);
  const start = performance.now();
  (function go(now) {
    const t = Hand.still ? 1 : clamp((now - start) / ms);
    step(t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
    if (t < 1) running[name] = requestAnimationFrame(go);
    else done?.();
  })(start);
}
const stopTween = (name) => cancelAnimationFrame(running[name]);

// What the visitor did, for the ending.
const story = { did: {}, listeners: [], tell(key, value = true) {
  if (this.did[key] === value) return;
  this.did[key] = value;
  this.listeners.forEach((f) => f());
} };
