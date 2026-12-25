/* 2. One problem, a few reasons, and what I'd do about each. */
const TREE = [
  { why: "Nobody tells them", fixes: [
    { name: "Text them", size: "Small. You may not need an app at all.", make: texted },
    { name: "A page they can check", size: "Medium. One web page and a way to update it.", make: tracker },
  ] },
  { why: "We forget to call", fixes: [
    { name: "A list for the counter", size: "Bigger. A little app the whole shop uses.", make: counter },
    { name: "A nudge at four", size: "Small. A reminder that runs by itself.", make: nudge },
  ] },
  { why: "They guess the day", fixes: [
    { name: "Give them a day", size: "Small. Change the ticket. I’d try this first.", make: ticket },
    { name: "Let them pick one", size: "Medium. A calendar on your website.", make: calendar },
  ] },
];
const at = (text, x, y, size, align = 0) => letters(text, { x, y, size, align, loose: 0.7 });
function phone(w, h) {
  const x = w / 2 - 74;
  return { x, strokes: [box(x, 8, 148, h + 40, 22), line(x + 56, 22, x + 92, 22)] };
}
function texted(w, h) {
  const { x, strokes } = phone(w, h);
  return [...strokes, box(x + 14, 48, 106, 62, 14), ...at("Your boots", x + 26, 74, 17), ...at("are ready.", x + 26, 96, 17), box(x + 62, 124, 72, 34, 14), ...at("thanks!", x + 72, 146, 16)];
}
function tracker(w) {
  const x = w / 2 - 128;
  return [box(x, 10, 256, 168, 10), line(x, 38, x + 256, 38), ring(x + 14, 24, 4), ring(x + 28, 24, 4), ...at("Your boots", x + 20, 70, 22),
    ...["in", "fixing", "ready"].flatMap((name, i) => [ring(x + 44 + i * 84, 110, 11), ...at(name, x + 44 + i * 84, 146, 17, 0.5), ...(i < 2 ? [line(x + 57 + i * 84, 110, x + 115 + i * 84, 110), tick(x + 38 + i * 84, 115, 14)] : [])])];
}
function counter(w) {
  const x = w / 2 - 128;
  return [box(x, 8, 256, 172, 16), ...at("Ready today", x + 20, 40, 21), ...["boots", "bag", "belt"].flatMap((name, i) => {
    const y = 58 + i * 40;
    return [line(x + 16, y, x + 240, y), box(x + 20, y + 11, 18, 18, 3), ...(i < 2 ? [tick(x + 21, y + 26, 17)] : []), ...at(name, x + 52, y + 27, 19), box(x + 180, y + 8, 56, 24, 8), ...at("text", x + 208, y + 26, 16, 0.5)];
  })];
}
function nudge(w, h) {
  const { x, strokes } = phone(w, h);
  return [...strokes, ...at("4:00", x + 74, 72, 38, 0.5), box(x + 12, 88, 124, 66, 12), ...at("3 people are", x + 24, 114, 16), ...at("waiting to hear", x + 24, 136, 16)];
}
function ticket(w) {
  const x = w / 2 - 96;
  return [poly([[x, 14], [x + 192, 14], [x + 192, 172], [x, 172], [x, 14]]), ring(x + 96, 30, 6), ...at("No. 41", x + 96, 68, 20, 0.5), ...at("ready", x + 96, 100, 18, 0.5), ...at("Thursday", x + 96, 134, 32, 0.5), curve([[x + 44, 144], [x + 96, 141], [x + 150, 145]]), line(x + 20, 158, x + 172, 158)];
}
function calendar(w) {
  const x = w / 2 - 118;
  const days = [...Array(15).keys()];
  return [box(x, 8, 236, 172, 8), line(x, 40, x + 236, 40), ...at("pick a day", x + 118, 31, 20, 0.5),
    ...days.flatMap((d) => at(String(d + 7), x + 30 + (d % 5) * 44, 74 + Math.floor(d / 5) * 40, 18, 0.5)), ring(x + 30 + 3 * 44, 108, 17)];
}

demo("tree", (root, w) => {
  const holder = $(".branches", root);
  const wires = $(".wires", root);
  const reasons = $(".reasons", root);
  const fixes = $(".fixes", root);
  const top = $(".top", root);
  let pick = (root.pick ??= [0, null]);
  const node = (text, onclick) => {
    const button = make("button", "leaf hand");
    button.type = "button";
    button.textContent = text;
    button.onclick = onclick;
    return button;
  };
  const why = TREE.map(({ why }, i) => node(why, () => choose(i, null)));
  reasons.replaceChildren(...why);
  why.forEach((leaf) => say(leaf, leaf.textContent));

  function wire(from, to, tool, fresh) {
    const own = holder.getBoundingClientRect();
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const down = from === top && a.bottom < b.top;
    const p = down
      ? [[a.left + 22, a.bottom], [a.left + 9, a.bottom + 14], [a.left - 2, b.top + b.height / 2 - 14], [b.left, b.top + b.height / 2]]
      : [[a.right, a.top + a.height / 2], [(a.right * 2 + b.left) / 3, a.top + a.height / 2], [(a.right + b.left * 2) / 3, b.top + b.height / 2], [b.left, b.top + b.height / 2]];
    const [p0, p1, p2, p3] = p.map(([x, y]) => [x - own.left, y - own.top]);
    const points = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      const u = 1 - t;
      return [0, 1].map((k) => u ** 3 * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t ** 3 * p3[k]);
    });
    draw(wires.firstChild, [curve(points)], { tool, speed: fresh ? 420 : 0 });
  }
  function frame(target, tool) {
    const own = holder.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    draw(wires.firstChild, [box(r.left - own.left, r.top - own.top, r.width, r.height, 9)], { tool });
  }
  function paint(fresh) {
    canvas(wires, holder.clientWidth, holder.clientHeight);
    frame(top, "ink");
    why.forEach((leaf, i) => {
      const on = i === pick[0];
      leaf.setAttribute("aria-pressed", on);
      frame(leaf, on ? "ink" : "pencil");
      wire(top, leaf, on ? "ink" : "pencil faint", fresh && on);
    });
    [...fixes.children].forEach((leaf, i) => {
      const on = i === pick[1];
      leaf.setAttribute("aria-pressed", on);
      frame(leaf, on ? "ink" : "pencil");
      wire(why[pick[0]], leaf, pick[1] === null || on ? "ink" : "pencil faint", fresh && pick[1] === null);
    });
  }
  function choose(i, k, fresh = true) {
    const branch = pick[0] !== i || !fixes.children.length;
    root.pick = pick = [i, k];
    if (branch) fixes.replaceChildren(...TREE[i].fixes.map(({ name }, n) => node(name, () => choose(i, n))));
    [...fixes.children].forEach((leaf) => say(leaf, leaf.dataset.said ?? leaf.textContent));
    paint(fresh);
    const sheet = $(".result", root);
    const wide = Math.min(sheet.clientWidth, 380);
    const svg = canvas(sheet, wide, 190);
    const fix = TREE[i].fixes[k];
    say($(".verdict", root), fix ? fix.size : "Tap one and I’ll sketch it.");
    if (fix) {
      draw(svg, fix.make(wide, 190), { speed: fresh ? 1500 : 0, pause: 8, least: 14 });
      story.tell("tree", fix.name);
    } else draw(svg, [box(wide / 2 - 90, 24, 180, 130, 12)], { tool: "pencil faint" });
  }
  choose(...pick, false);
});
