/* 8. A word search. Some of the words are on the list. */
const GRID = ["SEVALSILOY", "BYHARNESSA", "WCAPROYAWG", "LOODPUABEE", "OLRNVNOMBN", "OAAKTIAAST", "PPRUFECAIK", "NBYNDLXETN", "NBCFIXOTEA", "UOAPPTCWOM"];
const LISTED = { WEBSITE: "I build those.", APP: "Those too, for iPhone, Android and the web.", WORKFLOW: "Work that moves along by itself.", ADVICE: "Sometimes that’s all you need.", FIX: "Broken things are welcome." };
const EXTRA = { AGENT: "It does the rough drafts.", CONTEXT: "What an agent knows before it starts.", HARNESS: "The tools around the model.", LOOP: "Try it, check it, try again.", EVALS: "Tests, for agents." };

demo("words", (root, w) => {
  const grid = $(".grid", root);
  const status = $(".status", root);
  const list = $(".list", root);
  const found = (root.found ??= {});
  const n = GRID.length;
  const side = Math.min($(".letters", root).clientWidth, 460);
  const cell = Math.floor(side / n);
  const svg = canvas($(".loops", root), cell * n, cell * n);
  const middle = ([x, y]) => [(x + 0.5) * cell, (y + 0.5) * cell];
  let start = null;
  let trail;

  if (!list.children.length)
    list.append(...Object.keys(LISTED).map((word) => {
      const item = make("li", "hand");
      item.dataset.word = word;
      return item;
    }));
  $$("li", list).forEach((item) => say(item, item.dataset.word.toLowerCase()));
  function loop(a, b, tool, speed) {
    const [p, q] = [middle(a), middle(b)];
    const t = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const r = cell * 0.42;
    const cap = (c, from) => Array.from({ length: 7 }, (_, i) => [c[0] + Math.cos(from + (i / 6) * Math.PI) * r, c[1] + Math.sin(from + (i / 6) * Math.PI) * r]);
    const round = [...cap(q, t - Math.PI / 2), ...cap(p, t + Math.PI / 2)];
    return draw(svg, [curve([...round, round[0], round[1]])], { tool, speed }).g;
  }
  // The straight run nearest to where you let go.
  function aim(a, b) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const far = Math.max(Math.abs(dx), Math.abs(dy));
    if (!far) return a;
    const way = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    const [sx, sy] = [Math.round(Math.cos(way)), Math.round(Math.sin(way))];
    let m = far;
    while (m && (a[0] + sx * m < 0 || a[0] + sx * m >= n || a[1] + sy * m < 0 || a[1] + sy * m >= n)) m--;
    return [a[0] + sx * m, a[1] + sy * m];
  }
  function check(a, b) {
    const m = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    let word = "";
    for (let i = 0; i <= m; i++) word += GRID[a[1] + Math.round(((b[1] - a[1]) * i) / m || 0)][a[0] + Math.round(((b[0] - a[0]) * i) / m || 0)];
    for (const name of [word, [...word].reverse().join("")]) {
      const means = LISTED[name] ?? EXTRA[name];
      if (!means || found[name]) continue;
      found[name] = [a, b];
      loop(a, b, name in EXTRA ? "blue" : "ink", 900);
      const extras = Object.keys(EXTRA).filter((e) => found[e]).length;
      say(status, name in EXTRA ? `${name.toLowerCase()}. ${means} That one wasn’t on the list, and there ${extras === 5 ? "are no more" : `${5 - extras === 1 ? "is one more" : `are ${5 - extras} more`}`}.` : `${name.toLowerCase()}. ${means}`);
      story.tell("words", Object.keys(found).length);
      story.tell("lingo", extras);
      marks();
      return true;
    }
  }
  const marks = () => $$("li", list).forEach((item) => item.classList.toggle("got", item.dataset.word in found));

  const cells = GRID.flatMap((row, y) => [...row].map((letter, x) => {
    const button = make("button");
    button.type = "button";
    button.tabIndex = x || y ? -1 : 0;
    button.setAttribute("aria-label", letter);
    button.style.cssText = `width:${cell}px;height:${cell}px`;
    const art = canvas(button, cell, cell);
    draw(art, letters(letter, { x: cell / 2, y: cell * 0.72, size: cell * 0.68, align: 0.5 }));
    button.at = [x, y];
    return button;
  }));
  grid.style.gridTemplateColumns = `repeat(${n}, ${cell}px)`;
  grid.replaceChildren(...cells);
  const under = ({ clientX, clientY }) => document.elementFromPoint(clientX, clientY)?.closest(".grid button")?.at;
  const paint = (a, b) => {
    trail?.remove();
    trail = a && loop(a, b, "pencil thick", 0);
  };
  const end = (b) => {
    const a = start;
    start = null;
    paint(null);
    if (a && b) check(a, aim(a, b));
  };
  grid.onpointerdown = (event) => {
    const a = under(event);
    if (!a) return;
    let last = a;
    const from = start;
    start ??= a;
    paint(start, aim(start, a));
    const move = (e) => {
      const now = under(e);
      if (!now) return;
      if (from) return;
      last = now;
      paint(start, aim(start, now));
    };
    const stop = (e) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", stop);
      removeEventListener("pointercancel", stop);
      if (e.type === "pointercancel") return start = null, paint(null);
      // One tap marks the first letter, and the next tap the last.
      if (from) end(a);
      else if (last !== a) end(last);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", stop);
    addEventListener("pointercancel", stop);
  };
  grid.onkeydown = (event) => {
    const here = document.activeElement.at;
    if (!here) return;
    const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    if (step) {
      const [x, y] = [clamp(here[0] + step[0], 0, n - 1), clamp(here[1] + step[1], 0, n - 1)];
      cells.forEach((c) => (c.tabIndex = -1));
      cells[y * n + x].tabIndex = 0;
      cells[y * n + x].focus();
      if (start) paint(start, aim(start, [x, y]));
    } else if (event.key === "Enter" || event.key === " ") {
      if (start) end(here);
      else paint((start = here), here);
    } else return;
    event.preventDefault();
  };
  for (const name in found) loop(...found[name], name in EXTRA ? "blue" : "ink", 0);
  marks();
  if (!status.dataset.said) say(status, "Drag across a word, or tap its first and last letters.");
});
