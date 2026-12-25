/* 6. One screen that never moves. The page slides past it and each stretch
   shows it in its own language. */
const ORDERS = [["Brown boots", "Jenna O.", true], ["Canvas bag", "Luis R.", false], ["Two belts", "Kevin S.", false], ["Work boots", "Marcus B.", false]];
const SCREEN = { w: 288, h: 372, head: 62, row: 66 };

// The list as a real screen. Ideas 6 and 7 both use it.
function readyList(onReady) {
  const node = make("div", "app");
  const count = make("span", "count");
  const head = make("div", "app-head");
  head.append(make("b", "", "Ready today"), count);
  const recount = () => (count.textContent = `${$$('[aria-pressed="true"]', node).length} of ${ORDERS.length}`);
  node.append(head);
  ORDERS.forEach(([what, who, ready], i) => {
    const row = make("button", "order");
    row.type = "button";
    const words = make("span", "what");
    words.append(make("b", "", what), make("small", "", who));
    const state = make("span", "state");
    const set = (on) => {
      row.setAttribute("aria-pressed", on);
      state.textContent = on ? "Texted" : "Ready";
    };
    set(ready);
    row.append(words, state);
    row.onclick = () => {
      set(row.getAttribute("aria-pressed") !== "true");
      recount();
      onReady?.(i, row.getAttribute("aria-pressed") === "true");
    };
    node.append(row);
  });
  recount();
  return node;
}
// The same list by hand, neat or not.
function listSketch(svg, rough) {
  const { w, h, head, row } = SCREEN;
  const tool = rough ? "pencil thick" : "ink";
  const loose = rough ? 3 : 0.8;
  draw(svg, rough
    ? [ring(w / 2, h / 2, w * 0.56, h * 0.53, 1.6), poly([[4, 12], [w - 8, 2], [w + 4, h - 8], [8, h + 4], [0, 6]], 4)]
    : [box(0, 0, w, h, 18), line(0, head, w, head)], { tool });
  draw(svg, letters(rough ? "whats ready??" : "Ready today", { x: rough ? 40 : 18, y: 40, size: rough ? 30 : 25, loose }), { tool });
  ORDERS.forEach(([what], i) => {
    const y = head + i * row;
    const words = rough ? ["boots (brown)", "that bag", "belts x2", "MORE boots"][i] : what;
    draw(svg, letters(words, { x: rough ? 26 + (i % 2) * 22 : 18, y: y + (rough ? 44 : 30), size: rough ? 26 : 21, loose }), { tool });
    if (rough) {
      if (i === 0) draw(svg, [curve([[20, y + 38], [90, y + 30], [190, y + 40]])], { tool });
      if (i === 2) draw(svg, arrow([[200, y + 34], [240, y + 10], [236, y - 60]], 14), { tool });
      return;
    }
    if (i) draw(svg, [line(0, y, w, y)], { tool: "pencil" });
    draw(svg, letters(ORDERS[i][1], { x: 18, y: y + 51, size: 15, loose }), { tool: "pencil" });
    draw(svg, [box(w - 92, y + 16, 74, 34, 10), ...letters(i ? "ready" : "texted", { x: w - 55, y: y + 39, size: 17, align: 0.5 })], { tool });
  });
}
function greyList() {
  const node = make("div", "grey");
  node.append(make("div", "grey-head", "list: ready today"));
  ORDERS.forEach(([, , ready], i) => {
    const row = make("div", "grey-row");
    const words = make("span");
    words.append(make("b", "", `order ${i + 1}`), make("small", "", "customer"));
    row.append(words, make("span", "grey-state", ready ? "sent" : "send"));
    node.append(row);
  });
  return node;
}

demo("spot", (root) => {
  const layers = $$(".layer", root);
  const cuts = $$(".cut", root);
  layers.forEach((layer, i) => {
    const holder = $(".screen", layer);
    holder.replaceChildren();
    if (i < 2) listSketch(canvas(holder, SCREEN.w, SCREEN.h), i === 0);
    else holder.append(i === 2 ? greyList() : readyList(() => story.tell("used")));
  });
  const update = () => {
    const r = root.getBoundingClientRect();
    const view = $(".pin", root).clientHeight;
    const p = clamp(-r.top / (r.height - view)) * 3.3 - 0.15;
    layers.forEach((layer, i) => {
      if (!i) return;
      const edge = 1 - clamp((p - (i - 1)) / 0.82);
      layer.style.clipPath = `inset(${(edge * 100).toFixed(2)}% 0 0 0)`;
      layer.style.visibility = edge >= 1 ? "hidden" : "visible";
      cuts[i - 1].style.translate = `0 ${(edge * view).toFixed(1)}px`;
      cuts[i - 1].style.opacity = edge > 0 && edge < 1 ? 1 : 0;
    });
  };
  if (!root.listening) addEventListener("scroll", update, { passive: true });
  root.listening = true;
  update();
});
