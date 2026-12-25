/* ---------- Tracing ----------
   Draws a finished screen by hand. Every line of text, button and row is
   measured where it sits, so the drawing lands exactly on the real thing. */

// Shapes a pencil would draw, by what they are on the page.
const SHAPES = [
  [".tablet, .screen, .window, .keys button, .go", (x, y, w, h, r) => [[box(x, y, w, h, r)]]],
  [
    ".state, .note",
    (x, y, w, h, r) => [[box(x, y, w, h, r)], [shade(x + 4, y + 4, w - 8, h - 8, 11), "pencil faint"]],
  ],
  [
    ".dots i",
    (x, y, w, h, r, node) => [
      [ring(x + w / 2, y + h / 2, w / 2)],
      ...(node.classList.contains("on") ? [[shade(x + 2, y + 2, w - 4, h - 4, Math.max(2.6, w / 5)), "ink"]] : []),
    ],
  ],
  [".bar", (x, y, w, h) => [[line(x, y + h, x + w, y + h)]]],
  ["tbody tr", (x, y, w) => [[line(x + 2, y, x + w - 2, y)]]],
  [
    ".mark svg",
    (x, y, w) => [[ring(x + w / 2, y + w / 2, w * 0.42)], [poly([[x + w / 2, y + w * 0.26], [x + w / 2, y + w * 0.52], [x + w * 0.7, y + w * 0.62]])]],
  ],
  [".keys svg", (x, y, w, h) => arrow([[x + w, y + h / 2], [x, y + h / 2]], w * 0.4).map((s) => [s])],
];
const DRAWN = "svg, img, input";

const shown = (node) => {
  const { display, visibility } = getComputedStyle(node);
  return display !== "none" && visibility !== "hidden" && node.getClientRects().length > 0;
};

// Everything under root, drawn onto svg.
function trace(root, svg) {
  const origin = root.getBoundingClientRect();
  const items = [];
  const add = (strokes, tool, nib) => items.push({ strokes: [strokes].flat(), tool, nib });
  const place = (r) => [r.left - origin.left, r.top - origin.top, r.width, r.height];

  const text = (node) => {
    const style = getComputedStyle(node.parentElement);
    const size = parseFloat(style.fontSize);
    const range = document.createRange();
    const lines = [];
    for (const { 0: word, index } of node.data.matchAll(/\S+/g)) {
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      const [x, y, w, h] = place(range.getBoundingClientRect());
      const last = lines.at(-1);
      if (last && Math.abs(last.y - y) < 4) {
        last.words += ` ${word}`;
        last.w = x + w - last.x;
      } else lines.push({ words: word, x, y, w, h });
    }
    const lean = { center: 0.5, right: 1, end: 1 }[style.textAlign] ?? 0;
    for (const { words, x, y, w, h } of lines) {
      const said = words.replace(/^(\d+:\d\d):\d\d$/, "$1");
      const s = Math.min(size * 1.3, Math.max(size * 0.8, w / Hand.measure(said, 1)));
      add(
        letters(said, { size: s, x: x + w * lean, y: y + h * 0.797, align: lean, loose: 0.9 }),
        "ink",
        Math.max(1.2, s * 0.055),
      );
    }
  };

  (function walk(node) {
    if (node.nodeType === Node.TEXT_NODE) return void (node.data.trim() && text(node));
    if (node.nodeType !== Node.ELEMENT_NODE || !shown(node)) return;
    const [x, y, w, h] = place(node.getBoundingClientRect());
    const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius);
    for (const [selector, make] of SHAPES)
      if (node.matches(selector))
        for (const [strokes, tool = "ink", nib] of make(x, y, w, h, radius, node)) add(strokes, tool, nib);
    if (!node.matches(DRAWN)) node.childNodes.forEach(walk);
  })(root);
  for (const { strokes, tool, nib } of items) {
    const { g } = draw(svg, strokes, { tool });
    if (nib) g.style.strokeWidth = `${nib}px`;
  }
}
