/* ---------- What's under it ----------
   The drawing stays on the paper. Everything that makes it work rises off it. */
{
  const root = $("#lift");
  const scene = $(".scene", root);
  const stack = $(".stack", root);
  const range = $("input", root);
  const faces = Object.fromEntries(["paper", "records", "rules", "screen"].map((name) => [name, $(`.s-${name} .face`, root)]));
  const label = (name) => $(`[data-layer="${name}"]`);

  /* the screen: the same clock, once Marcus has put in the code */
  const screen = $("#kiosk").cloneNode(true);
  screen.removeAttribute("id");
  screen.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  $(".pad", screen).remove();
  $(".done", screen).remove();
  $(".quiet", screen).remove();
  screen.dataset.view = "person";
  screen.dataset.state = "out";
  $(".state b", screen).textContent = "Clocked out";
  $(".state span", screen).textContent = "";
  $("time", screen).textContent = "Fri, 7:58 AM";
  faces.screen.append(screen);

  /* the rules, and the records */
  const rule = (when, then) => {
    const node = make("div", "rule");
    node.append(make("i", "", "when"), make("b", "", when), make("i", "", "then"), make("b", "", then));
    return node;
  };
  const rules = {
    in: rule("someone clocks in", "start counting"),
    lunch: rule("they go to lunch", "stop counting"),
    out: rule("they clock out", "add up the week"),
  };
  faces.rules.append(...Object.values(rules));
  const record = (time, what) => {
    const node = make("div", "record");
    node.append(make("span", "", time), make("span", "", "Marcus"), make("b", "", what));
    return node;
  };
  const list = make("div", "records");
  list.append(record("Thu 7:59", "in"), record("Thu 11:32", "lunch"), record("Thu 12:01", "in"), record("Thu 4:30", "out"));
  faces.records.append(make("p", "cap2", "punches"), list);

  const flash = (...nodes) =>
    nodes.forEach((node) => {
      node.classList.remove("hit");
      void node.offsetWidth;
      node.classList.add("hit");
    });
  let minute = 58;
  screen.addEventListener("click", ({ target }) => {
    const to = target.closest("button")?.dataset.to;
    if (!to) return;
    sway.used();
    screen.dataset.state = to;
    $(".state b", screen).textContent = { in: "Clocked in", lunch: "On lunch", out: "Clocked out" }[to];
    const time = `7:${minute}`;
    minute = Math.min(59, minute + 1);
    const later = (ms, f) => setTimeout(f, Hand.still ? 0 : ms);
    flash(label("screen"));
    later(380, () => flash(rules[to], label("rules")));
    later(860, () => {
      const row = record(`Fri ${time}`, to);
      list.append(row);
      while (list.children.length > 5) list.firstChild.remove();
      flash(row, label("records"));
    });
  });

  /* up as you scroll to it, round as you swipe across it */
  let turn = -32;
  let speed = 0;
  const place = () => {
    const r = scene.getBoundingClientRect();
    if (r.top > innerHeight * 1.2 || r.bottom < -200) return;
    const up = Hand.still ? 1 : smooth(clamp((innerHeight * 0.82 - r.top) / (innerHeight * 0.66)));
    stack.style.setProperty("--lift", up.toFixed(3));
    stack.style.setProperty("--turn", `${(turn * up).toFixed(2)}deg`);
    if (up === 1) root.dataset.rest = "";
    range.value = turn;
  };
  const sway = hint(root, () => {
    const from = turn;
    tween("lift", 2200, (t) => {
      turn = from + Math.sin(t * Math.PI * 2) * 7 * (1 - t * 0.5);
      place();
    });
  });
  const coast = () =>
    tween("lift", 900, () => {
      speed *= 0.93;
      turn = clamp(turn + speed, -75, 75);
      place();
    });
  let swiped = false;
  scene.addEventListener("pointerdown", (event) => {
    stop("lift");
    let x = event.clientX;
    let moved = 0;
    speed = 0;
    const move = (e) => {
      const d = e.clientX - x;
      x = e.clientX;
      moved += Math.abs(d);
      if (moved < 7) return;
      swiped = true;
      sway.used();
      scene.classList.add("held");
      speed = d * 0.28;
      turn = clamp(turn + speed, -75, 75);
      place();
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      scene.classList.remove("held");
      setTimeout(() => (swiped = false));
      if (!Hand.still && Math.abs(speed) > 0.1) coast();
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  });
  // A swipe that ends on a button isn't a tap on it.
  scene.addEventListener("click", (event) => swiped && (event.stopPropagation(), event.preventDefault()), true);
  range.oninput = () => {
    stop("lift");
    sway.used();
    turn = +range.value;
    place();
  };
  addEventListener("scroll", place, { passive: true });

  fit(root, (w) => {
    stack.style.setProperty("--k", Math.min(1, w / 520));
    // Lie flat for a moment, so the drawing can be traced from the screen.
    faces.paper.replaceChildren();
    const flat = make("div", "tracer");
    flat.append(screen.cloneNode(true));
    root.append(flat);
    const svg = canvas(faces.paper, flat.offsetWidth, flat.offsetHeight);
    draw(svg, [box(0, 0, flat.offsetWidth, flat.offsetHeight, 12)]);
    trace(flat.firstChild, svg);
    flat.remove();
    place();
  });
}
