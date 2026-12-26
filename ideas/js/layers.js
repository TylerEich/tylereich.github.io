"use strict";
/* ---------- what's under it ----------
   The finished page lifts off, corner first, and the parts that make it work
   come up under it. An order goes down through them. */
{
  const root = $("#layers");
  const stack = $(".stack", root);
  const slabs = $$(".slab", stack);
  const names = slabs.map((s) => s.dataset.name); // from the bottom: sketch, orders, rules, page
  const label = (name) => $(`[data-layer="${name}"]`);
  const face = (name) => $(`[data-name="${name}"] .face`, stack);

  sketchCard(face("sketch"));
  face("page").append(orderCard(true));
  const rules = make("div", "rules");
  const lines = {};
  for (const [people, { tiers }] of Object.entries(SIZES)) {
    const row = make("p");
    row.append(make("span", "", `${people} people`), make("b", "", `${tiers} tier${tiers > 1 ? "s" : ""}`));
    rules.append((lines[people] = row));
  }
  [["Sundays", "closed"], ["Too late?", "say so, kindly"]].forEach(([a, b]) => {
    const row = make("p");
    row.append(make("span", "", a), make("b", "", b));
    rules.append(row);
  });
  face("rules").append(make("p", "tab", "the rules"), rules);
  const book = make("div", "book");
  const entry = (day, text, price) => {
    const row = make("p");
    row.append(make("span", "", day), make("span", "", text), make("b", "", `$${price}`));
    return row;
  };
  book.append(entry("Wed", "10, Lemon", 38), entry("Thu", "50, Vanilla", 128), entry("Fri", "10, Chocolate", 38));
  face("orders").append(make("p", "tab", "the order book"), book);

  const top = $('[data-name="page"]', stack);
  const flap = make("div", "flap");
  const under = make("div", "under");
  top.append(flap);
  $('[data-name="rules"]', stack).append(under);
  const peel = peeler($(".face", top), flap, under);

  const flash = (...nodes) =>
    nodes.forEach((node) => {
      node.classList.remove("hit");
      void node.offsetWidth;
      node.classList.add("hit");
    });
  let timers = [];
  let primed = false;
  // Whatever just changed on the page gets checked, then written down.
  function follow(now) {
    const { price } = SIZES[now.people];
    timers.forEach(clearTimeout);
    timers = [];
    const later = (ms, then) => (Hand.still ? then() : timers.push(setTimeout(then, ms)));
    Object.entries(lines).forEach(([people, row]) => row.classList.toggle("on", +people === now.people));
    if (!primed) return;
    flash(label("page"));
    later(360, () => flash(lines[now.people], label("rules")));
    if (now.placed)
      later(820, () => {
        const row = entry("Sat", `${now.people}, ${now.kind}`, price);
        book.append(row);
        while (book.children.length > 6) book.firstChild.remove();
        flash(row, label("orders"));
      });
  }
  watch(follow);

  const open = new Spring(0, 46, 12);
  const turn = new Spring(-34, 70, 12);
  let mine = 0; // how far it's been turned by hand
  let ran = false;
  let gap = 86;
  function tick(dt) {
    const r = stack.getBoundingClientRect();
    const mid = (r.top + r.height / 2) / innerHeight;
    open.to = clamp((1.02 - mid) / 0.42);
    turn.to = clamp(-34 + mine + (0.5 - mid) * 16, -78, 40);
    const moving = [open.tick(dt), turn.tick(dt)].some(Boolean);
    const o = clamp(open.at, 0, 1.1);
    const apart = smooth(part(o, 0.4, 1)) * (o > 1 ? o : 1);
    const lean = smooth(part(o, 0.24, 0.85));
    stack.style.transform = `translate(${lean * -6}px, ${apart * gap * 0.35}px) rotateX(${lean * 58}deg) rotateZ(${lean * turn.at}deg)`;
    slabs.forEach((s, i) => {
      s.style.transform = `translateZ(${(i - 1.5) * gap * apart + i * 0.6}px)`;
    });
    const w = top.clientWidth;
    const h = top.clientHeight;
    const up = Math.sin(part(o, 0.04, 0.62) * Math.PI) * 0.36 + smooth(part(o, 0.5, 1)) * 0.075;
    if (w) peel(w, h, w * (1 - 1.4 * up), h * (1 - 1.1 * up));
    root.classList.toggle("open", o > 0.7);
    if (o > 0.93 && !ran) {
      ran = true;
      primed = true;
      // The first order goes through on its own.
      if (Hand.still) change({ placed: true });
      else setTimeout(() => (change({ placed: true }), setTimeout(() => (root.dataset.rest = ""), 1600)), 500);
    }
    return moving;
  }
  fit($(".lift", root), (w) => {
    gap = clamp(w * 0.21, 74, 100);
  });
  scene($(".lift", root), tick);

  // Turn it.
  const box = $(".lift", root);
  const stir = hint(box, () => {
    turn.v += 70;
  });
  box.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    const from = event.clientX;
    const start = mine;
    const id = event.pointerId;
    const move = (e) => {
      if (e.pointerId !== id) return;
      if (Math.abs(e.clientX - from) > 4) stir.used();
      mine = clamp(start + (e.clientX - from) * 0.3, -50, 74);
      wake();
    };
    const end = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  });
  void names;
}
