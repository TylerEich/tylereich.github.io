/* 5. Draw a line from one thing to the next, and the work starts moving. */
const THINGS = {
  order: { name: "an order", x: 0, y: 0, icon: () => [box(4, 8, 60, 40, 4), curve([[6, 11], [34, 32], [62, 11]])] },
  sheet: { name: "the sheet", x: 1, y: 0.12, icon: () => [box(4, 4, 60, 50, 3), line(4, 18, 64, 18), line(4, 30, 64, 30), line(4, 42, 64, 42), line(26, 4, 26, 54)] },
  calendar: { name: "the calendar", x: 0.06, y: 0.86, icon: () => [box(4, 8, 60, 46, 4), line(4, 20, 64, 20), line(18, 3, 18, 12), line(50, 3, 50, 12), ...[0, 1, 2, 3, 4, 5].map((n) => box(12 + (n % 3) * 17, 26 + Math.floor(n / 3) * 13, 8, 7, 1))] },
  text: { name: "a text to them", x: 0.96, y: 1, icon: () => [box(4, 6, 60, 34, 12), stroke3([[18, 40], [16, 52], [30, 40]]), line(16, 18, 50, 18), line(16, 28, 38, 28)] },
};
const stroke3 = (p) => curve(p);
const DONE = {
  sheet: () => letters("boots", { x: 29, y: 28.5, size: 12, loose: 0.5 }),
  calendar: () => [ring(33, 42.5, 8)],
  text: () => [tick(44, 32, 13)],
};

demo("join", (root, w) => {
  const h = w < 560 ? 380 : 360;
  const stage = $(".stage", root);
  const status = $(".status", root);
  const run = $(".act", root);
  const again = $(".again", root);
  const size = { w: Math.min(150, w * 0.36), h: 112 };
  const svg = canvas($(".wires", root), w, h);
  stage.style.height = `${h}px`;
  const wires = (root.wires ??= []);
  const board = $(".things", root);
  const things = {};
  const middle = (key) => {
    const { node } = things[key];
    return [node.offsetLeft + size.w / 2, node.offsetTop + 38];
  };
  let armed = null;

  // From edge to edge, with a little sag like a real cable.
  function route(a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const cut = (from, to, n) => [from[0] + ((to[0] - from[0]) / d) * n, from[1] + ((to[1] - from[1]) / d) * n];
    // Clear of the drawing at both ends, and of the name under it.
    const clear = (from, to) => {
      const [ux, uy] = [Math.abs(to[0] - from[0]) / d, (to[1] - from[1]) / d];
      return Math.min(ux ? 58 / ux : 999, uy > 0.01 ? 74 / uy : uy < -0.01 ? -42 / uy : 999, d * 0.45);
    };
    const p = cut(a, b, clear(a, b));
    const q = cut(b, a, clear(b, a));
    const sag = Math.min(26, d * 0.1);
    return [p, [p[0] * 0.7 + q[0] * 0.3, p[1] * 0.7 + q[1] * 0.3 + sag], [p[0] * 0.3 + q[0] * 0.7, p[1] * 0.3 + q[1] * 0.7 + sag], q];
  }
  const joined = (a, b) => wires.some((one) => (one.from === a && one.to === b) || (one.from === b && one.to === a));
  function add(from, to, fresh = true) {
    const strokes = arrow(route(middle(from), middle(to)), 11);
    const { g } = draw(svg, strokes, { speed: fresh ? 700 : 0, pause: 20 });
    return { from, to, path: el("path", { d: strokes[0].d, opacity: 0 }, g) };
  }
  function connect(from, to) {
    if (!to || from === to || joined(from, to)) return;
    wires.push(add(from, to));
    const left = 3 - reach().size + 1;
    say(status, left > 0 ? "Keep going, or send an order through." : "That’s a workflow. Send an order through it.");
    refresh();
  }
  const reach = () => {
    const found = new Set(["order"]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const { from, to } of wires) if (found.has(from) && !found.has(to)) grew = !!found.add(to);
    }
    return found;
  };
  function refresh() {
    run.disabled = !wires.some(({ from }) => from === "order");
    again.hidden = !wires.length;
  }
  const arm = (key) => {
    armed = key;
    for (const name in things) things[name].node.classList.toggle("armed", name === key);
  };

  board.replaceChildren();
  for (const key in THINGS) {
    const { name, x, y, icon } = THINGS[key];
    const node = make("button", "thing");
    node.type = "button";
    node.dataset.key = key;
    node.style.cssText = `left:${16 + x * (w - size.w - 32)}px;top:${14 + y * (h - size.h - 28)}px;width:${size.w}px`;
    const holder = make("span", "icon");
    const art = canvas(holder, 68, 58);
    draw(art, icon());
    const label = make("span", "hand small");
    node.append(holder, label);
    board.append(node);
    say(label, name);
    things[key] = { node, art };

    node.onpointerdown = (event) => {
      if (event.button) return;
      const start = [event.clientX, event.clientY];
      node.setPointerCapture(event.pointerId);
      let trail;
      node.onpointermove = (move) => {
        if (!trail && Math.hypot(move.clientX - start[0], move.clientY - start[1]) < 8) return;
        trail ??= el("g", { class: "pencil thick" }, svg);
        const r = svg.getBoundingClientRect();
        const p = route(middle(key), [move.clientX - r.left, move.clientY - r.top]);
        p[3] = [move.clientX - r.left, move.clientY - r.top];
        trail.replaceChildren();
        el("path", { d: curve(p).d }, trail);
        const over = document.elementFromPoint(move.clientX, move.clientY)?.closest(".thing");
        for (const n in things) things[n].node.classList.toggle("over", over === things[n].node && n !== key);
      };
      node.onpointerup = node.onpointercancel = (up) => {
        node.onpointermove = node.onpointerup = node.onpointercancel = null;
        for (const n in things) things[n].node.classList.remove("over");
        if (!trail) return;
        trail.remove();
        node.dragged = true;
        setTimeout(() => (node.dragged = false));
        connect(key, document.elementFromPoint(up.clientX, up.clientY)?.closest(".thing")?.dataset.key);
      };
    };
    // Tapping one and then another joins them too.
    node.onclick = () => {
      if (node.dragged) return;
      if (!armed) {
        arm(key);
        return void say(status, `From ${name} to where? Tap the next one.`);
      }
      const from = armed;
      arm(null);
      connect(from, key);
    };
  }
  wires.forEach((one, i) => (wires[i] = add(one.from, one.to, false)));

  function send() {
    run.disabled = true;
    $$(".result", svg).forEach((n) => n.remove());
    for (const n in things) $(".done", things[n].art)?.remove();
    const visited = new Set(["order"]);
    let open = 0;
    const visit = (key) => {
      things[key].node.classList.remove("ping");
      void things[key].node.offsetWidth;
      things[key].node.classList.add("ping");
      if (DONE[key]) draw(things[key].art, DONE[key](), { tool: "good done", speed: 220, pause: 8 });
      for (const wire of wires.filter(({ from, to }) => from === key && !visited.has(to))) {
        visited.add(wire.to);
        open++;
        const token = el("circle", { r: 6, class: "token" }, svg);
        const length = wire.path.getTotalLength();
        tween(`token-${wire.from}-${wire.to}`, 700, (t) => {
          const { x, y } = wire.path.getPointAtLength(length * t);
          token.setAttribute("cx", x);
          token.setAttribute("cy", y);
        }, () => {
          token.remove();
          visit(wire.to);
          open--;
          if (!open) finish();
        });
      }
    };
    const finish = () => {
      run.disabled = false;
      const missed = Object.keys(THINGS).filter((key) => !visited.has(key));
      say(status, missed.length ? `It never got to ${THINGS[missed[0]].name}. Draw a line to it.` : "Done, and nobody typed it twice.");
      if (!missed.length) story.tell("workflow");
    };
    visit("order");
  }
  run.onclick = send;
  again.onclick = () => {
    wires.length = 0;
    svg.replaceChildren();
    for (const n in things) $(".done", things[n].art)?.remove();
    say(status, "Start at the order.");
    refresh();
  };
  if (!wires.length) {
    draw(svg, [curve(route(middle("order"), middle("sheet")))], { tool: "pencil faint dashed" });
    say(status, "Drag from the order to the sheet.");
  }
  refresh();
});
