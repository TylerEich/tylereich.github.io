"use strict";
/* ---------- rough idea, prototype, finished ----------
   Three sheets the size of the screen. Each new one unrolls over the last, with
   everything in the same place, so you watch the same thing get better. Then
   the corner comes up, because the first two are still under there. */
{
  const root = $("#sheets");
  const stage = $(".stage", root);
  const [one, two, three] = $$(".sheet", stage);
  sketchCard($(".hold", one));
  $(".hold", two).append(orderCard(false));
  $(".hold", three).append(orderCard(true));

  const rolls = [two, three].map(() => {
    const r = make("div", "roll");
    r.setAttribute("aria-hidden", "true");
    r.hidden = true;
    stage.append(r);
    return r;
  });
  const corners = [two, three].map((sheet, i) => {
    const flap = make("div", `flap f${i}`);
    const shadow = make("div", `under u${i}`);
    flap.setAttribute("aria-hidden", "true");
    shadow.setAttribute("aria-hidden", "true");
    stage.append(shadow, flap);
    return peeler(sheet, flap, shadow);
  });
  const handle = make("button", "handle");
  handle.type = "button";
  handle.setAttribute("aria-label", "Pull back the corner to see how it got here");
  handle.setAttribute("aria-pressed", "false");
  stage.append(handle);

  let W = 0;
  let H = 0;
  const place = [new Spring(0, 260, 32), new Spring(0, 260, 32)];
  const lift = new Spring(0, 90, 13); // how far the corner is pulled, 0 to 1
  const second = new Spring(0, 60, 11); // the sheet under it follows a little later
  let held = null; // where a finger has it
  let kept = false; // left open by a tap
  const hand = { x: new Spring(0, 300, 30), y: new Spring(0, 300, 30) };

  // u is how much of the sheet has been laid down.
  function lay(sheet, roll, u) {
    const open = u >= 0.999;
    roll.hidden = u <= 0.001 || open;
    sheet.style.visibility = u <= 0.001 ? "hidden" : "visible";
    if (roll.hidden) return void (sheet.style.clipPath = open ? "none" : "inset(100% 0 0 0)");
    const big = clamp(W * 0.07, 30, 62);
    const r = 8 + big * Math.sqrt(1 - u); // less left on the roll, so it gets thinner
    const lean = (1 - u) * 0.045 * Math.sin(u * 5) - clamp(pace, -2, 2) * 0.006;
    const rise = (Math.tan(lean) * W) / 2;
    const y = mix(H + r * 1.4 + Math.abs(rise), -r * 1.6 - Math.abs(rise), u);
    sheet.style.clipPath = clip([[0, y - rise], [W, y + rise], [W, H], [0, H]]);
    roll.style.transform = `translate3d(-10%, ${(y - r).toFixed(1)}px, 0) rotate(${lean}rad) scaleY(${(r / 50).toFixed(4)})`;
  }
  const tipOf = (e) => [W * (1 - 1.32 * e), H * (1 - 1.12 * e)];

  let stirring = 0;
  function tick(dt) {
    W = stage.clientWidth;
    H = stage.clientHeight;
    const p = through(root);
    place[0].to = part(p, 0.1, 0.36);
    place[1].to = part(p, 0.46, 0.72);
    let moving = place.map((s) => s.tick(dt)).some(Boolean);
    const [a, b] = place.map((s) => clamp(s.at));
    lay(two, rolls[0], a);
    lay(three, rolls[1], b);
    root.dataset.at = b > 0.5 ? 3 : a > 0.5 ? 2 : 1;
    two.inert = b > 0.5; // no tabbing into buttons nobody can see
    const ready = b >= 0.999;
    // By itself it opens far enough to show all three, then settles to a dog-ear.
    const alone = smooth(part(p, 0.78, 0.92)) * (W > 720 ? 0.33 : 0.48);
    const rest = ready ? Math.max(alone, 0.035 + stirring * 0.05) : 0;
    lift.to = kept ? 0.86 : rest;
    if (ready) {
      let [x, y] = [0, 0];
      moving = lift.tick(dt) || moving;
      if (held) {
        [hand.x.to, hand.y.to] = held;
        moving = [hand.x.tick(dt), hand.y.tick(dt)].some(Boolean) || moving;
        [x, y] = [hand.x.at, hand.y.at];
        lift.at = clamp((1 - x / W) / 1.32, 0, 1);
        lift.v = 0;
      } else [x, y] = tipOf(Math.max(0, lift.at));
      corners[1](W, H, x, y);
      const pulled = Math.hypot(W - x, H - y) / Math.hypot(W, H);
      second.to = clamp((pulled - 0.1) * (W > 720 ? 0.42 : 0.6), 0, 0.9);
      moving = second.tick(dt) || moving;
      corners[0](W, H, ...tipOf(Math.max(0, second.at)));
      handle.hidden = false;
      const [hx, hy] = held ? [x, y] : tipOf(Math.max(0, lift.at));
      handle.style.transform = `translate(${clamp(hx - 60, 4, W - 104)}px, ${clamp(hy - 60, 4, H - 104)}px)`;
      root.dataset.rest = "";
    } else {
      if (!handle.hidden) {
        corners[1](W, H, W, H);
        corners[0](W, H, W, H);
        lift.at = lift.v = second.at = second.v = 0;
        lay(two, rolls[0], a);
        lay(three, rolls[1], b);
      }
      handle.hidden = true;
      kept = false;
      delete root.dataset.rest;
    }
    return moving;
  }
  if (!Hand.still) scene(root, tick);

  const nudge = hint(stage, () => {
    if (through(root) > 0.77) return;
    stirring = 1;
    setTimeout(() => ((stirring = 0), wake()), 420);
  });
  const toggle = () => {
    kept = !kept;
    handle.setAttribute("aria-pressed", kept);
    wake();
  };
  handle.onpointerdown = (event) => {
    if (event.button) return;
    handle.setPointerCapture(event.pointerId);
    nudge.used();
    const r = stage.getBoundingClientRect();
    const [tx, ty] = tipOf(lift.at);
    const from = [event.clientX, event.clientY];
    let far = 0;
    hand.x.at = hand.x.to = tx;
    hand.y.at = hand.y.to = ty;
    hand.x.v = hand.y.v = 0;
    handle.onpointermove = (e) => {
      far = Math.max(far, Math.hypot(e.clientX - from[0], e.clientY - from[1]));
      if (far < 5) return;
      held = [Math.min(W - 6, tx + e.clientX - from[0]), Math.min(H - 6, ty + e.clientY - from[1])];
      // The far corner stays put, so the paper only reaches so far.
      const reach = Math.hypot(held[0], held[1] - H);
      if (reach > W * 1.1) held = [(held[0] * W * 1.1) / reach, H + ((held[1] - H) * W * 1.1) / reach];
      wake();
    };
    handle.onpointerup = handle.onpointercancel = (e) => {
      handle.onpointermove = handle.onpointerup = handle.onpointercancel = null;
      held = null;
      if (far < 5 && e.type === "pointerup") toggle();
      else kept = lift.at > 0.6;
      wake();
    };
    void r;
  };
  handle.onclick = (event) => event.detail === 0 && toggle();
}
