/* 3. Draw a screen badly. It gets read, tidied up and made real. */
const NAMES = { words: "words", button: "a button", picture: "a picture", face: "a photo", slider: "a slider", check: "a checkbox", play: "a video" };

// What is this scribble meant to be?
function read(p) {
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const w = Math.max(...xs) - x;
  const h = Math.max(...ys) - y;
  let length = 0;
  let turns = 0;
  let way = 0;
  for (let i = 1; i < p.length; i++) {
    length += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    const dy = p[i][1] - p[i - 1][1];
    if (Math.abs(dy) > 1.5 && Math.sign(dy) !== way) [way, turns] = [Math.sign(dy), turns + 1];
  }
  if (length < 14) return null;
  const gap = Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]);
  let area = 0;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    area += a[0] * b[1] - b[0] * a[1];
  });
  const fill = Math.abs(area) / 2 / Math.max(1, w * h);
  const closed = gap < Math.max(26, (w + h) * 0.2) && fill > 0.35 && h > 12;
  let kind;
  if (closed) {
    const square = w / h;
    if (w < 40 && h < 40) kind = "check";
    else if (fill < 0.62 && w < 130) kind = "play";
    else if (fill < 0.86 && square > 0.6 && square < 1.6) kind = "face";
    else kind = square > 1.7 && h < 74 ? "button" : "picture";
  } else kind = h < 16 && turns < 5 && w > 50 ? "slider" : "words";
  return { kind, x, y, w, h };
}

// Things that nearly line up were meant to.
function tidy(parts, width) {
  const snap = (n) => Math.round(n / 8) * 8;
  const lefts = [];
  for (const part of parts) {
    let left = lefts.find((n) => Math.abs(n - part.x) < 26);
    if (left === undefined) lefts.push((left = Math.max(16, snap(part.x))));
    part.x = left;
    part.y = snap(part.y);
    part.w = Math.min(snap(part.w) || 8, width - 16 - left);
    part.h = snap(part.h) || 8;
  }
  return parts;
}

const COPY = ["Good morning", "We open at eight. Walk in, or book a time and skip the line.", "Closed Sundays.", "Ask for a price", "Two doors past the bank."];
const LABELS = ["Book a time", "Call us", "See prices", "Directions"];
function real(part, counts) {
  const n = (counts[part.kind] = (counts[part.kind] ?? -1) + 1);
  const { kind, x, y, w, h } = part;
  const put = (node, more = {}) => {
    Object.assign(node.style, { left: `${x}px`, top: `${y}px`, ...more });
    return node;
  };
  if (kind === "button") {
    const node = make("button", `r-button${n ? " second" : ""}`, LABELS[n % 4]);
    node.type = "button";
    node.onclick = () => {
      const was = node.textContent;
      node.textContent = "It works!";
      setTimeout(() => (node.textContent = was), 1100);
    };
    return put(node, { width: `${Math.max(w, 104)}px`, height: `${Math.max(h, 44)}px` });
  }
  if (kind === "words") {
    const node = make("p", n ? "r-text" : "r-title", COPY[n % COPY.length]);
    if (!n) node.style.fontSize = `${clamp(w / 6.4, 20, 40)}px`;
    return put(node, { width: `${Math.max(w, n ? 150 : 190)}px`, top: `${y + h / 2 - (n ? 10 : 20)}px` });
  }
  if (kind === "slider") {
    const node = make("input", "r-slider");
    node.type = "range";
    node.setAttribute("aria-label", "A slider");
    return put(node, { width: `${Math.max(w, 80)}px`, top: `${y + h / 2 - 22}px` });
  }
  if (kind === "check") {
    const node = make("input", "r-check");
    node.type = "checkbox";
    node.setAttribute("aria-label", "A checkbox");
    return put(node);
  }
  const node = make(kind === "play" ? "button" : "div", `r-${kind}`);
  if (kind === "play") {
    node.type = "button";
    node.setAttribute("aria-label", "Play");
    node.onclick = () => node.classList.toggle("on");
    const s = Math.max(48, Math.min(w, h));
    return put(node, { width: `${s}px`, height: `${s}px` });
  }
  if (kind === "face") return put(node, { width: `${Math.max(w, h)}px`, height: `${Math.max(w, h)}px` });
  return put(node, { width: `${w}px`, height: `${h}px` });
}

demo("pad", (root, w) => {
  const h = w < 560 ? 380 : 400;
  const paper = $(".stage", root);
  const live = $(".live", root);
  const wipe = $(".line", root);
  const go = $(".act", root);
  const again = $(".again", root);
  const demoButton = $(".example", root);
  const hint = $(".hint", root);
  const svg = canvas(paper, w, h);
  live.replaceChildren();
  let parts = [];
  let done = false;
  let holding = root.classList.contains("holding");

  const show = (share) => {
    live.style.clipPath = `inset(0 ${100 - share * 100}% 0 0)`;
    wipe.style.translate = `${share * w}px`;
    wipe.style.opacity = share > 0 && share < 1 ? 1 : 0;
  };
  const refresh = () => {
    go.disabled = !parts.length;
    go.textContent = done ? "Back to the pencil" : "Make it real";
    again.hidden = !parts.length;
    hint.hidden = parts.length > 0;
    root.classList.toggle("finished", done);
  };
  function add(p, speed = 0) {
    const part = read(p);
    if (!part) return;
    // A squiggle on a button is its label, and a cross in a box is a picture.
    const inside = parts.find((o) => o !== part && part.x > o.x - 6 && part.y > o.y - 6 && part.x + part.w < o.x + o.w + 6 && part.y + part.h < o.y + o.h + 6);
    const shape = curve(p.filter((_, i) => i % 2 === 0 || i === p.length - 1));
    const { g, end } = draw(svg, [shape], { tool: "pencil thick", speed });
    if (inside && !["button", "check"].includes(part.kind)) return void (part.kind === "words" && inside.kind === "picture" && part.h > inside.h * 0.6 ? null : g);
    parts.push(part);
    const name = NAMES[part.kind];
    const lx = clamp(part.x + part.w / 2, 40, w - 40);
    const ly = part.y + part.h + 20 > h - 4 ? part.y - 8 : part.y + part.h + 20;
    draw(svg, letters(`${name}?`, { x: lx, y: ly, size: 17, align: 0.5 }), { tool: "guess", at: end + 150, speed: 900, pause: 5 });
    refresh();
    return end;
  }
  function finish() {
    if (done) {
      done = false;
      refresh();
      tween("pad", 700, (t) => show(1 - t), () => live.replaceChildren());
      return;
    }
    const counts = {};
    const copies = parts.map((part) => ({ ...part })).sort((a, b) => a.y - b.y);
    live.replaceChildren(...tidy(copies, w).map((part) => real(part, counts)));
    done = true;
    refresh();
    story.tell("pad", parts.length);
    tween("pad", 1300, show);
  }

  let p = null;
  let trail;
  const spot = ({ clientX, clientY }) => {
    const r = svg.getBoundingClientRect();
    return [clientX - r.left, clientY - r.top];
  };
  const hold = (on) => {
    holding = on;
    root.classList.toggle("holding", on);
    $(".pick", root).textContent = on ? "Put the pencil down" : "Pick up the pencil";
  };
  $(".pick", root).onclick = () => hold(!holding);
  svg.onpointerdown = (event) => {
    // A thumb scrolls the page until it picks up the pencil.
    if (done || (event.pointerType === "touch" && !holding)) return;
    svg.setPointerCapture(event.pointerId);
    p = [spot(event)];
    trail = el("path", { class: "pencil thick" }, svg);
  };
  svg.onpointermove = (event) => {
    if (!p) return;
    for (const one of event.getCoalescedEvents?.() ?? [event]) {
      const q = spot(one);
      if (Math.hypot(q[0] - p.at(-1)[0], q[1] - p.at(-1)[1]) > 2) p.push([clamp(q[0], 4, w - 4), clamp(q[1], 4, h - 4)]);
    }
    trail.setAttribute("d", `M${p.map((q) => q.map((n) => n.toFixed(1)).join(" ")).join("L")}`);
  };
  svg.onpointerup = svg.onpointercancel = ({ type }) => {
    if (!p) return;
    trail.remove();
    if (type === "pointerup") add(p);
    p = null;
  };
  svg.onclick = () => {
    if (!holding && matchMedia("(pointer: coarse)").matches) hold(true);
  };

  go.onclick = finish;
  const clear = () => {
    parts = [];
    done = false;
    svg.replaceChildren();
    live.replaceChildren();
    show(0);
    refresh();
  };
  again.onclick = clear;
  // One of mine, for anybody who'd rather watch.
  demoButton.onclick = () => {
    clear();
    const k = Math.min(1, (w - 40) / 440);
    const x0 = Math.max(20, (w - 440) / 2);
    const X = (n) => x0 + n * k;
    const squiggle = (x, y, len) => Array.from({ length: 60 }, (_, i) => [X(x) + (len * k * i) / 59, y + Math.sin(i * 1.05) * (7 + 2 * Math.sin(i))]);
    const loop = (x, y, a, b) => box(X(x), y, a * k, b, 8).p;
    const jobs = [
      squiggle(0, 48, 230),
      Hand.ring(X(396), 56, 36 * Math.max(k, 0.8)).p,
      loop(0, 118, 440, 118),
      squiggle(4, 280, 200),
      loop(0, 316, 150, 46),
      line(X(250), 340, X(430), 340).p,
    ];
    let wait = 0;
    jobs.forEach((job, i) => {
      setTimeout(() => add(job, 900), Hand.still ? 0 : wait);
      wait += 520;
      if (i === jobs.length - 1) setTimeout(() => !done && finish(), Hand.still ? 0 : wait + 900);
    });
  };
  show(0);
  refresh();
});
