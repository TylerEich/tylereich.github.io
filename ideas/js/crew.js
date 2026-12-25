/* ---------- How it gets done ----------
   One plan, three agents at once. The first time through it runs by itself:
   one piece gets sent back, then it's merged. After that it's the visitor's. */
{
const JOBS = {
  website: { plan: "a website for the shop", parts: [["front", ["big", "line", "short", "button"]], ["prices", ["row", "row", "row", "line"]], ["find us", ["pic", "line", "short", "button"]]], outs: ["tests pass", "it’s live"] },
  app: { plan: "an app for the crew", parts: [["today", ["row", "row", "row", "button"]], ["one job", ["pic", "big", "line", "button"]], ["photos", ["pic", "pic", "button"]]], outs: ["tests", "App Store", "Google Play"] },
  workflow: { plan: "orders that file themselves", parts: [["email", ["line", "line", "short", "row"]], ["sheet", ["cells", "cells", "cells"]], ["text", ["bubble", "reply", "bubble"]]], outs: ["tests pass", "running"] },
};
const TALL = { big: 1.1, line: 0.55, short: 0.55, button: 1.1, row: 1.35, pic: 3, cells: 1.5, bubble: 1.4, reply: 1 };

// Lays the blocks of one part down a card. A redo tries them in another order.
function blocks(list, version) {
  const order = list.map((_, i) => list[(i + version) % list.length]);
  const full = order.reduce((sum, kind) => sum + TALL[kind], 0);
  const gap = Math.min(1.1, (9.4 - 1.8 - full) / (order.length - 1));
  let y = 0.9;
  return order.map((kind) => {
    const block = { kind, y, h: TALL[kind] };
    y += TALL[kind] + gap;
    return block;
  });
}
// The same blocks, twice: once in pencil and once finished.
function sketched({ kind, y, h }, X, Y, q) {
  const b = (x, w, r = 0.2) => box(X + x * q, Y + y * q, w * q, h * q, r * q);
  const l = (x, x2, dy = 0.25) => line(X + x * q, Y + (y + dy) * q, X + x2 * q, Y + (y + dy) * q);
  return {
    big: () => [l(0.7, 5, 0.3), l(0.7, 3.8, 0.8)], line: () => [l(0.7, 5.3)], short: () => [l(0.7, 3.4)],
    button: () => [b(0.7, 3, 0.3), shade(X + 0.9 * q, Y + (y + 0.2) * q, 2.6 * q, (h - 0.4) * q, q * 0.4)],
    row: () => [b(0.7, 4.6), l(1.2, 3.4, h / 2)],
    pic: () => [b(0.7, 4.6), line(X + 0.8 * q, Y + (y + 0.1) * q, X + 5.2 * q, Y + (y + h - 0.1) * q), line(X + 5.2 * q, Y + (y + 0.1) * q, X + 0.8 * q, Y + (y + h - 0.1) * q)],
    cells: () => [b(0.7, 4.6, 0.05), line(X + 2.2 * q, Y + y * q, X + 2.2 * q, Y + (y + h) * q), line(X + 3.8 * q, Y + y * q, X + 3.8 * q, Y + (y + h) * q)],
    bubble: () => [b(0.7, 3.8, 0.5), l(1.2, 3.8, h / 2)], reply: () => [b(2.5, 2.8, 0.5), l(3, 4.7, h / 2)],
  }[kind]();
}
function finished({ kind, y, h }, X, Y, q, g) {
  const r = (x, w, cls, rx = 0.2, dy = 0, hh = h) => el("rect", { x: X + x * q, y: Y + (y + dy) * q, width: w * q, height: hh * q, rx: rx * q, class: cls }, g);
  ({
    big: () => (r(0.7, 4.4, "f-dark", 0.12, 0.05, 0.42), r(0.7, 3.1, "f-dark", 0.12, 0.62, 0.42)),
    line: () => r(0.7, 4.6, "f-text", 0.1, 0.15, 0.22), short: () => r(0.7, 2.8, "f-text", 0.1, 0.15, 0.22),
    button: () => (r(0.7, 3, "f-blue", 0.3), r(1.4, 1.6, "f-white", 0.1, h / 2 - 0.1, 0.2)),
    row: () => (r(0.7, 4.6, "f-row"), r(1.1, 2.2, "f-dark", 0.1, h / 2 - 0.12, 0.24), r(4.2, 0.7, "f-green", 0.2, h / 2 - 0.2, 0.4)),
    pic: () => {
      r(0.7, 4.6, "f-sky");
      const at = (x, dy) => `${(X + x * q).toFixed(1)} ${(Y + (y + dy) * q).toFixed(1)}`;
      el("path", { d: `M${at(0.7, h * 0.75)}L${at(2.1, h * 0.35)}L${at(3.1, h * 0.68)}L${at(4, h * 0.48)}L${at(5.3, h * 0.8)}L${at(5.3, h)}L${at(0.7, h)}Z`, class: "f-hill" }, g);
    },
    cells: () => (r(0.7, 4.6, "f-row", 0.08), r(1, 0.9, "f-dark", 0.1, h / 2 - 0.12, 0.24), r(2.5, 1, "f-text", 0.1, h / 2 - 0.12, 0.24), r(4.1, 0.8, "f-green", 0.1, h / 2 - 0.12, 0.24)),
    bubble: () => (r(0.7, 3.8, "f-row", 0.5), r(1.2, 2.6, "f-dark", 0.1, h / 2 - 0.12, 0.24)),
    reply: () => (r(2.5, 2.8, "f-blue", 0.5), r(3, 1.7, "f-white", 0.1, h / 2 - 0.12, 0.24)),
  })[kind]();
}

const root = $("#crew");
const run = { job: "", auto: true };
fit(root, (w) => {
  const q = Math.min(w / 22.6, 27);
  const h = 21.6 * q;
  const stage = $(".stage", root);
  const ok = $(".merge", root);
  const status = $(".status", root);
  const taps = $(".taps", root);
  stage.style.height = `${h}px`;
  const X = (n) => (w - 22 * q) / 2 + n * q;
  const slots = [0.6, 8, 15.4];
  const top = 7.2 * q;
  let svg;
  let cards;
  let crew;
  let clock = 0;
  let round = 0;
  const wait = (ms, then) => {
    const mine = round;
    setTimeout(() => mine === round && then(), Hand.still ? 0 : ms);
  };

  // A helper: a dot with a short tail that runs along whatever it's drawing.
  function helper() {
    const g = el("g", { class: "helper", opacity: 0 }, svg);
    const tail = [0.16, 0.2, 0.3].map((r) => el("circle", { r: r * q, opacity: r * 3 }, g));
    return { g, tail, jobs: [], past: [] };
  }
  function follow() {
    cancelAnimationFrame(clock);
    if (Hand.still) return;
    (function step(now) {
      let busy = false;
      for (const one of crew) {
        const job = one.jobs.find((j) => j.to > now);
        if (!job) {
          one.g.setAttribute("opacity", 0);
          continue;
        }
        busy = true;
        if (job.from > now + 260) continue;
        const t = clamp((now - job.from) / (job.to - job.from));
        const { x, y } = job.node.getPointAtLength(job.node.getTotalLength() * (job.to - job.from > 260 ? (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) : t));
        one.past.push([x, y]);
        one.past = one.past.slice(-7);
        one.g.setAttribute("opacity", 1);
        one.tail.forEach((c, i) => {
          const spot = one.past.at(-1 - (2 - i) * 3) ?? one.past[0];
          c.setAttribute("cx", spot[0].toFixed(1));
          c.setAttribute("cy", spot[1].toFixed(1));
        });
      }
      if (busy) clock = requestAnimationFrame(step);
    })(performance.now());
  }
  const give = (one, plan) => {
    const now = performance.now();
    one.jobs.push(...plan.map(({ from, to, node }) => ({ from: now + from, to: now + to, node })));
  };

  function work(i, delay) {
    const card = cards[i];
    card.busy = true;
    card.g.replaceChildren();
    const x = X(slots[i]);
    const strokes = [box(x, top, 6 * q, 9.4 * q, q * 0.6), ...blocks(card.list, card.version).flatMap((b) => sketched(b, x, top, q))];
    const { end, plan } = draw(card.g, strokes, { tool: "pencil", at: delay, speed: q * 26, pause: 45 });
    give(crew[i], plan);
    draw(card.g, letters(card.name, { x: x + 3 * q, y: top + 10.9 * q, size: q * 1.15, align: 0.5 }), { tool: "pencil", at: delay + 200, speed: q * 40, pause: 8 });
    // It checks its own work before you ever see it.
    const mark = draw(card.g, [tick(x + 4.7 * q, top + 0.2 * q, q * 1.3)], { tool: "ink", at: end + 260, speed: q * 16 });
    wait(mark.end, () => {
      card.busy = false;
      settle();
    });
    follow();
  }
  function settle() {
    if (cards.some((card) => card.busy)) return;
    ok.disabled = false;
    if (!run.auto) return say(status, run.sent ? "Better? Then merge it." : "Your turn. Tap a piece to send it back.");
    if (!run.sent) {
      say(status, "They’ve checked it. Now I check it.");
      wait(900, () => back(1));
    } else {
      say(status, "Better.");
      wait(800, merge);
    }
  }
  function back(i) {
    const card = cards[i];
    if (card.busy || run.merged) return;
    card.busy = true;
    ok.disabled = true;
    run.sent++;
      say(status, run.auto ? "Not that one. It goes back." : "Sent back. The others wait.");
    const x = X(slots[i]);
    const { end } = draw(card.g, [ring(x + 3 * q, top + 4.7 * q, 3.7 * q, 5.4 * q), ...letters("not quite", { x: x + 3 * q, y: top - 1.1 * q, size: q * 1.35, align: 0.5 })], { tool: "ink", speed: q * 60, pause: 10 });
    wait(end + 420, () => {
      card.version++;
      work(i, 0);
    });
  }
  function merge() {
    run.merged = true;
    run.auto = false;
    root.classList.remove("live");
    ok.hidden = true;
    say(status, "Merged. Give them another one if you like.");
      const flow = run.job === "workflow";
    // Tests and releases, with nobody holding a pencil.
    const outs = JOBS[run.job].outs;
    const wide = outs.reduce((sum, out) => sum + 2.9 * q + Hand.measure(out, q * 1.15), -1.2 * q);
    let x = (w - wide) / 2;
    outs.forEach((out, i) => {
      const at = 700 + i * 380;
      draw(svg, [box(x, 19.3 * q, 1.1 * q, 1.1 * q, 2), ...letters(out, { x: x + 1.6 * q, y: 20.3 * q, size: q * 1.15 })], { at, speed: q * 60, pause: 6 });
      draw(svg, [tick(x + 0.2 * q, 20.2 * q, q * 1.15)], { at: at + 420, speed: q * 16 }).g.style.strokeWidth = `${q / 8}px`;
      x += 2.9 * q + Hand.measure(out, q * 1.15);
    });
    svg.classList.add("merged");
    cards.forEach((card, i) => {
      const x = X(slots[i]);
      const clean = el("g", { class: "clean-card" }, svg);
      el("rect", { x, y: top, width: 6 * q, height: 9.4 * q, rx: flow ? q * 0.6 : 0, class: "f-card" }, clean);
      blocks(card.list, card.version).forEach((b) => finished(b, x, top, q, clean));
      const shift = flow ? 0 : (1 - i) * 1.4 * q;
      for (const g of [clean, card.g]) {
        g.style.transition = Hand.still ? "none" : "transform .9s cubic-bezier(.6,0,.2,1), opacity .7s";
        requestAnimationFrame(() => requestAnimationFrame(() => {
          g.style.transform = `translateX(${shift}px)`;
          g.style.opacity = g === clean ? 1 : 0;
        }));
      }
    });
    if (flow) {
      const y = top + 4.7 * q;
      draw(svg, [...arrow([[X(6.8), y], [X(7.2), y - 3], [X(7.8), y]], q * 0.5), ...arrow([[X(14.2), y], [X(14.6), y - 3], [X(15.2), y]], q * 0.5)], { at: 600, speed: q * 10 });
    } else {
      const frame = el("g", { class: "clean-card" }, svg);
      const bar = run.job === "website" ? 1.5 : 1.1;
      el("rect", { x: X(2), y: top - bar * q, width: 18 * q, height: (9.4 + bar + (bar < 1.3 ? 1.1 : 0)) * q, rx: q * 0.8, class: "f-frame" }, frame);
      if (bar > 1.3) [0, 1, 2].forEach((n) => el("circle", { cx: X(2.9 + n * 0.8), cy: top - 0.75 * q, r: q * 0.22, class: "f-dot" }, frame));
      svg.insertBefore(frame, svg.firstChild);
      frame.style.transition = Hand.still ? "none" : "opacity .6s .5s";
      requestAnimationFrame(() => requestAnimationFrame(() => (frame.style.opacity = 1)));
    }
  }

  function begin(job) {
    round++;
    run.job = job;
    run.merged = false;
    run.sent = 0;
    $$("[data-job]", root).forEach((b) => b.setAttribute("aria-pressed", b.dataset.job === job));
    ok.hidden = run.auto;
    ok.disabled = true;
    root.classList.toggle("live", !run.auto);
    say(status, "One plan, three agents, all at once.");
    svg = canvas(stage, w, h);
    const { plan, parts } = JOBS[job];
    const PEN = { speed: q * 46, pause: 12 };
    const head = draw(svg, [...letters(plan, { x: X(11), y: 1.9 * q, size: q * 1.35, align: 0.5 }), box(X(2.6), 0.4 * q, 16.8 * q, 2.3 * q, q * 0.6)], PEN);
    const forks = el("g", { class: "forks" }, svg);
    crew = slots.map(helper);
    cards = parts.map(([name, list], i) => ({ name, list, version: 0, g: el("g", { class: "card" }, svg), busy: true, i }));
    slots.forEach((slot, i) => {
      const x = X(slot + 3);
      const from = X(5 + i * 6);
      const fork = draw(forks, [curve([[from, 2.8 * q], [from, 3.8 * q], [(from + x) / 2, 4.6 * q], [x, 5.4 * q], [x, 6.9 * q]])], { at: head.end + i * 110, speed: q * 22 });
      give(crew[i], fork.plan);
      wait(head.end, () => work(i, 500 + i * 110));
    });
    // Tapping works on the cards themselves, with real buttons over them.
    taps.replaceChildren(...slots.map((slot, i) => {
      const button = make("button");
      button.type = "button";
      button.setAttribute("aria-label", `Send back: ${parts[i][0]}`);
      Object.assign(button.style, { left: `${X(slot)}px`, top: `${top}px`, width: `${6 * q}px`, height: `${9.4 * q}px` });
      button.onclick = () => run.auto || back(i);
      return button;
    }));
  }
  $$("[data-job]", root).forEach((b) => (b.onclick = () => {
    run.auto = false;
    begin(b.dataset.job);
  }));
  ok.onclick = merge;
  if (run.job) {
    // A turned phone: whatever was finished gets built again.
    run.auto ||= run.merged;
    begin(run.job);
  }
  else Hand.seen(stage, 0.4, () => run.job || begin("website"));
});
}
