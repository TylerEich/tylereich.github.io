/* 1. One line. First it's a knot, then the same line is a drawing. */
demo("thread", (root, w) => {
  const tall = w < 640;
  const h = tall ? 500 : 420;
  const stage = $(".stage", root);
  const svg = canvas(stage, w, h);
  const step = 3;

  // The drawing the line ends up as: a window, three rows and a tick, in one go.
  const W = Math.min(300, w - 84);
  const H = W * 0.66;
  const ox = tall ? (w - W) / 2 : w * 0.72 - W / 2;
  const oy = tall ? h - H - 34 : (h - H) / 2 + 24;
  const base = oy + H;
  const at = (x, y) => [ox + x * W, oy + y * H];
  const knot = tall ? { x: w / 2, y: 142, r: 92 } : { x: w * 0.27, y: h / 2 - 8, r: 118 };
  const from = tall ? [18, base] : [knot.x + 30, base];
  const corners = [
    from, at(0, 1), at(0, 0), at(1, 0), at(1, 0.2), at(0.08, 0.2), at(0.08, 0.42), at(0.6, 0.42),
    at(0.6, 0.6), at(0.08, 0.6), at(0.08, 0.78), at(0.56, 0.78), at(0.66, 0.6), at(0.73, 0.74), at(0.9, 0.36), at(1, 0.34),
    at(1, 1), [w + 20, base], [w + 4200, base],
  ];
  const samples = [];
  const push = (x, y) => samples.push([x, y]);
  const go = (a, b) => {
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let i = 1; i <= n; i++) push(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n);
  };

  // The knot: loops on loops, evenly stepped.
  let a = 0.6;
  const spot = (t) => {
    const pull = 0.72 + 0.28 * Math.sin(t * 0.37 + 1);
    return [
      knot.x + knot.r * pull * (0.68 * Math.sin(t) + 0.42 * Math.sin(t * 1.73 + 2) + 0.16 * Math.sin(t * 4.1)),
      knot.y + knot.r * 0.86 * pull * (0.7 * Math.cos(t * 1.13) + 0.38 * Math.sin(t * 2.21 + 0.5) + 0.14 * Math.cos(t * 3.7)),
    ];
  };
  push(...spot(a));
  const loose = tall ? 2700 : 3300;
  while (samples.length * step < loose) {
    const last = samples.at(-1);
    let next = spot((a += 0.004));
    while (Math.hypot(next[0] - last[0], next[1] - last[1]) < step) next = spot((a += 0.004));
    push(...next);
  }
  // Out of the knot and down to where the drawing starts.
  const [p, q] = samples.slice(-2);
  const dir = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const c1 = [q[0] + Math.cos(dir) * 60, q[1] + Math.sin(dir) * 60];
  const c2 = tall ? [from[0] - 4, from[1] - 90] : [from[0] - 70, from[1]];
  for (let i = 1; i <= 80; i++) {
    const t = i / 80;
    const u = 1 - t;
    push(...[0, 1].map((k) => u ** 3 * q[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t ** 3 * from[k]));
  }
  // Straight runs, with the corners taken off.
  let pen = corners[0];
  corners.slice(1).forEach((corner, i) => {
    const next = corners[i + 2];
    if (!next) return go(pen, corner);
    const cut = (to) => {
      const d = Math.hypot(to[0] - corner[0], to[1] - corner[1]);
      const r = Math.min(11, d / 2);
      return [corner[0] + ((to[0] - corner[0]) * r) / d, corner[1] + ((to[1] - corner[1]) * r) / d];
    };
    const into = cut(pen);
    const out = cut(next);
    go(pen, into);
    for (let k = 1; k <= 6; k++) {
      const t = k / 6;
      push(...[0, 1].map((m) => (1 - t) ** 2 * into[m] + 2 * t * (1 - t) * corner[m] + t * t * out[m]));
    }
    pen = out;
  });

  const lengths = [0];
  for (let i = 1; i < samples.length; i++)
    lengths.push(lengths[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
  const total = lengths.at(-1);
  const startOfDrawing = lengths[samples.length - 1 - countFrom()] ?? 0;
  function countFrom() {
    let best = 0;
    let near = Infinity;
    for (let i = samples.length - 1; i > 0; i--) {
      const d = Math.hypot(samples[i][0] - from[0], samples[i][1] - from[1]);
      if (d < near) [near, best] = [d, i];
    }
    return samples.length - 1 - best;
  }
  const poke = tall ? 40 : 56;
  const size = startOfDrawing + poke;
  const travel = Math.min(total - size, startOfDrawing);

  const d = `M${samples.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
  const cord = el("path", { d, class: "cord", "stroke-dasharray": `${size} ${total + size}` }, svg);
  const grip = el("g", { class: "grip" }, svg);
  el("circle", { r: 22, class: "halo" }, grip);
  el("circle", { r: 7 }, grip);

  const words = $$(".mutter", root);
  const places = tall ? [[5, 2], [33, 47], [44, 54], [36, 61]] : [[4, 5], [36, 16], [5, 86], [30, 90]];
  words.forEach((word, i) => Object.assign(word.style, { left: `${places[i][0]}%`, top: `${(places[i][1] * h) / 100}px` }));
  const clear = $(".clear", root);
  const button = $(".act", root);
  clear.style.cssText = tall ? `left:20px;right:20px;top:${oy - 96}px;text-align:center` : `left:${Math.max(24, knot.x - 170)}px;width:${Math.min(360, ox - 60)}px;top:${h / 2 - 60}px`;
  let share = root.share ?? (Hand.still ? 1 : 0);
  function set(to) {
    root.share = share = clamp(to);
    const s = share * travel;
    cord.setAttribute("stroke-dashoffset", (-s).toFixed(1));
    let i = lengths.findIndex((n) => n >= s + size);
    if (i < 0) i = samples.length - 1;
    grip.setAttribute("transform", `translate(${samples[i][0].toFixed(1)} ${samples[i][1].toFixed(1)})`);
    words.forEach((word, n) => {
      const out = clamp(share * 3 - n * 0.4);
      word.style.opacity = 1 - out;
      word.style.translate = `0 ${out * -10}px`;
    });
    clear.style.clipPath = `inset(-20px ${100 - clamp((share - 0.72) / 0.28) * 104}% -20px 0)`;
    button.textContent = share > 0.5 ? "Tangle it again" : "Pull it for me";
    if (share > 0.98) story.tell("thread");
  }
  const ease = (to, ms = 2600) => {
    const start = share;
    tween("thread", ms * Math.max(0.25, Math.abs(to - start)), (t) => set(start + (to - start) * t));
  };
  button.onclick = () => ease(share > 0.5 ? 0 : 1);

  // Sideways only, so a thumb can still scroll the page.
  svg.onpointerdown = (event) => {
    stopTween("thread");
    svg.setPointerCapture(event.pointerId);
    const x = event.clientX;
    const was = share;
    svg.classList.add("held");
    svg.onpointermove = (move) => set(was + (move.clientX - x) / (w * 0.8));
    svg.onpointerup = svg.onpointercancel = () => {
      svg.onpointermove = svg.onpointerup = svg.onpointercancel = null;
      svg.classList.remove("held");
      if (share !== was) ease(share > (was > 0.5 ? 0.85 : 0.18) ? 1 : 0, 1800);
    };
  };
  set(share);
  if (!root.hinted && !Hand.still)
    seen(stage, 0.6, () => {
      root.hinted = true;
      // A small tug, to show that it gives.
      if (share === 0) tween("thread", 900, (t) => set(Math.sin(t * Math.PI) * 0.03));
    });
});
