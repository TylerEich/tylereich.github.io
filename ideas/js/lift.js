/* 7. The drawing stays on the paper. Everything that makes it work rises off it. */
demo("lift", (root, w) => {
  const scene = $(".scene", root);
  const stack = $(".stack", root);
  const status = $(".status", root);
  const range = $(".turn", root);
  const k = Math.min(1, w / 620, 0.94);
  scene.style.height = `${w < 640 ? 500 : 560}px`;
  stack.style.setProperty("--k", k);
  const sketch = $(".l-paper .face", stack);
  listSketch(canvas(sketch, SCREEN.w, SCREEN.h), false);

  const data = $(".l-data .face", stack);
  const rows = ORDERS.map(([what, , ready], i) => {
    const row = make("div", "d-row");
    row.append(make("span", "", String(38 + i)), make("span", "", what.toLowerCase()), make("span", "flag", ready ? "ready" : "fixing"));
    return row;
  });
  data.replaceChildren(make("div", "d-head", "the list it keeps"), ...rows);
  const rules = $(".l-rules .face", stack);
  const rule = make("div", "rule");
  rule.append(make("i", "", "when"), make("b", "", "it’s ready"), make("i", "", "then"), make("b", "", "text them"));
  const night = make("div", "rule quiet");
  night.append(make("i", "", "unless"), make("b", "", "it’s past nine"));
  rules.replaceChildren(rule, night);

  const ping = (node) => {
    node.classList.remove("hit");
    void node.offsetWidth;
    node.classList.add("hit");
  };
  const screen = $(".l-screen .face", stack);
  screen.replaceChildren(readyList((i, on) => {
    const say2 = (ms, text, f) => setTimeout(() => (say(status, text), f?.()), Hand.still ? 0 : ms);
    say2(0, on ? "You tap Ready." : "You take it back.");
    say2(420, on ? "The rule notices." : "The rule stands down.", () => ping(rule));
    say2(1000, on ? "The list remembers, and the text goes out." : "The list goes back to fixing.", () => {
      ping(rows[i]);
      $(".flag", rows[i]).textContent = on ? "ready" : "fixing";
    });
    story.tell("lifted");
  }));

  // Up as you scroll to it, round as you swipe across it.
  let turn = root.turn ?? -34;
  let speed = 0;
  let spin = 0;
  const place = () => {
    const r = scene.getBoundingClientRect();
    const up = Hand.still ? 1 : clamp((innerHeight * 0.92 - r.top) / (innerHeight * 0.62));
    const lift = up * up * (3 - 2 * up);
    root.turn = turn;
    stack.style.setProperty("--lift", lift.toFixed(3));
    stack.style.setProperty("--turn", `${(turn * lift).toFixed(2)}deg`);
    range.value = turn;
  };
  const coast = () => {
    turn += speed;
    speed *= 0.94;
    if (Math.abs(turn) > 75) speed = 0;
    turn = clamp(turn, -75, 75);
    place();
    if (Math.abs(speed) > 0.05) spin = requestAnimationFrame(coast);
  };
  scene.onpointerdown = (event) => {
    cancelAnimationFrame(spin);
    let x = event.clientX;
    let moved = 0;
    speed = 0;
    const move = (e) => {
      const d = e.clientX - x;
      x = e.clientX;
      moved += Math.abs(d);
      if (moved < 7) return;
      root.swiped = true;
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
      setTimeout(() => (root.swiped = false));
      if (!Hand.still) coast();
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  };
  if (!root.listening) {
    // A swipe that ends on a button isn't a tap on it.
    scene.addEventListener("click", (event) => root.swiped && (event.stopPropagation(), event.preventDefault()), true);
    addEventListener("scroll", () => root.place(), { passive: true });
  }
  root.listening = true;
  root.place = place;
  range.oninput = () => {
    turn = +range.value;
    place();
  };
  if (!status.dataset.said) say(status, "Swipe across it to turn it. Then tap Ready.");
  place();
});
