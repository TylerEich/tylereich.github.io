"use strict";
/* ---------- rough idea, prototype, finished ----------
   Sheets the size of the screen. Each new one unrolls over the last, with
   everything in the same place, so you watch the same thing get better. The
   last one stays flat until the page moves on. Then its edge curls up. */
{
  const root = $("#sheets");
  const stage = $(".stage", root);
  const all = $$(".sheet", stage);
  const [, one, two, three] = all;
  sketchCard($(".hold", one));
  $(".hold", two).append(orderCard(false));
  $(".hold", three).append(orderCard(true));
  all.forEach((sheet, i) => (sheet.style.zIndex = i * 2 + 1));
  const rolls = [one, two, three].map((_, i) => {
    const r = make("div", "roll");
    r.setAttribute("aria-hidden", "true");
    r.style.zIndex = i * 2 + 4;
    r.hidden = true;
    stage.append(r);
    return r;
  });

  let W = 0;
  let H = 0;
  // Where in the scroll each sheet comes down.
  const TIMES = [[0.04, 0.24], [0.36, 0.55], [0.67, 0.86]];
  const place = TIMES.map(() => new Spring(0, 260, 32));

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

  /* ---------- the curl ----------
     The sheet wraps around a cylinder lying across it at a slant. Paper past
     the cylinder comes back over the top, and we see the back of it. */
  const art = $(".curl", stage);
  const pen = art.getContext?.("2d");
  const curl = new Spring(0, 240, 32);
  let clean = true;
  let first = true;
  function wipe() {
    if (clean) return;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, art.width, art.height);
    clean = true;
  }
  function bend(q) {
    wipe();
    if (q <= 0.0005) return void (three.style.clipPath = "none");
    const k = Math.min(devicePixelRatio || 1, 2);
    if (art.width !== Math.round(W * k) || art.height !== Math.round(H * k)) {
      art.width = Math.round(W * k);
      art.height = Math.round(H * k);
    }
    pen.setTransform(k, 0, 0, k, 0, 0);
    clean = false;
    // It starts at the corner and straightens out as more of it comes up.
    const slant = mix(0.62, 0.13, smooth(part(q, 0, 0.75))) * clamp(H / W + 0.25, 0.45, 1);
    const [ux, uy] = [Math.sin(slant), Math.cos(slant)];
    const far = W * ux + H * uy;
    const up = q * far * 0.94;
    const r = clamp(W * 0.075, 34, 84) * mix(0.55, 1, smooth(part(q, 0, 0.3)));
    const line = far - up;
    const at = (d) => (d < Math.PI * r ? r * Math.sin(d / r) : Math.PI * r - d);
    const front = line + (up > (Math.PI * r) / 2 ? r : r * Math.sin(up / r));
    // The two ends of the strip of paper that lies `d` past the line.
    const strip = (d) => {
      let [lo, hi] = [-1e5, 1e5];
      const [x, y] = [ux * (line + d), uy * (line + d)];
      const keep = (base, step, max) => {
        const [a, b] = [(0 - base) / step, (max - base) / step];
        lo = Math.max(lo, Math.min(a, b));
        hi = Math.min(hi, Math.max(a, b));
      };
      keep(x, uy, W);
      keep(y, -ux, H);
      return [lo, hi];
    };
    const point = (a, t) => [ux * a + uy * t, uy * a - ux * t];
    const page = [[0, 0], [W, 0], [W, H], [0, H]];
    three.style.clipPath = clip(cut(page, ([x, y]) => front - x * ux - y * uy));
    const across = (from, to, stops) => {
      const g = pen.createLinearGradient(...point(from, 0), ...point(to, 0));
      stops.forEach(([o, c]) => g.addColorStop(o, c));
      return g;
    };
    const trace = (points) => {
      pen.beginPath();
      points.forEach(([x, y], i) => pen[i ? "lineTo" : "moveTo"](x, y));
      pen.closePath();
    };
    // Its shadow on what's underneath.
    trace(cut(page, ([x, y]) => x * ux + y * uy - front));
    pen.fillStyle = across(front - 2, front + r * 2.6, [[0, "#0000006b"], [0.22, "#0000003d"], [0.6, "#00000014"], [1, "#0000"]]);
    pen.fill();
    // It fades out before the edge of the screen, so it never ends in a line.
    pen.globalCompositeOperation = "destination-out";
    const fade = pen.createLinearGradient(0, H - H * 0.22, 0, H);
    fade.addColorStop(0, "#0000");
    fade.addColorStop(1, "#000");
    pen.fillStyle = fade;
    pen.fillRect(0, H * 0.78, W, H * 0.22);
    pen.globalCompositeOperation = "source-over";
    // The front gets darker as it bends away from the light.
    const lit = cut(cut(page, ([x, y]) => front - x * ux - y * uy), ([x, y]) => x * ux + y * uy - line + r * 0.9);
    if (lit.length > 2) {
      trace(lit);
      pen.fillStyle = across(line - r * 0.9, line + r, [[0, "#fff0"], [0.3, "#ffffff2e"], [0.52, "#fff0"], [0.75, "#0000002e"], [1, "#00000080"]]);
      pen.fill();
    }
    const half = (Math.PI * r) / 2;
    if (up <= half) return;
    const [left, right] = [[], []];
    const n = 46;
    for (let i = 0; i <= n; i++) {
      // Closer together where it's round.
      const d = i < 18 ? mix(half, Math.min(up, half * 2), i / 18) : mix(Math.min(up, half * 2), up, (i - 18) / (n - 18));
      const [lo, hi] = strip(Math.min(d, up - 0.01));
      if (hi < lo) continue;
      left.push(point(line + at(d), lo));
      right.push(point(line + at(d), hi));
    }
    trace([...left, ...right.reverse()]);
    const flat = Math.max(0, up - Math.PI * r);
    const back = [token("--back-1"), token("--back-2"), token("--back-3"), token("--back-4")];
    const from = line - Math.max(flat, r);
    const o = (a) => clamp((a - from) / (line + r - from));
    pen.shadowColor = "#00000059";
    pen.shadowBlur = 26 * k;
    pen.shadowOffsetY = -5 * k;
    pen.fillStyle = back[1];
    pen.save();
    // The shadow stays on the sheet and off the page below.
    const under = new Path2D();
    cut(page, ([x, y]) => front - x * ux - y * uy).forEach(([x, y], i) => under[i ? "lineTo" : "moveTo"](x, y));
    pen.clip(under);
    pen.fill();
    pen.restore();
    pen.shadowColor = "#0000";
    pen.fillStyle = across(from, line + r, [[0, back[1]], [o(line - r * 0.5), back[1]], [o(line + r * 0.12), back[0]], [o(line + r * 0.62), back[2]], [1, back[3]]]);
    pen.fill();
  }

  function tick(dt) {
    W = stage.clientWidth;
    H = stage.clientHeight;
    const p = through(root, H);
    place.forEach((s, i) => (s.to = part(p, ...TIMES[i])));
    const gone = clamp((H - root.getBoundingClientRect().bottom) / H);
    if (first) {
      // Coming in from further down the page: it's all in place already.
      first = false;
      place.forEach((s) => (s.at = s.to));
      curl.at = gone;
    }
    let moving = place.map((s) => s.tick(dt)).some(Boolean);
    const [a, b, c] = place.map((s) => clamp(s.at));
    lay(one, rolls[0], a);
    lay(two, rolls[1], b);
    lay(three, rolls[2], c);
    const now = c > 0.5 ? 3 : b > 0.5 ? 2 : a > 0.5 ? 1 : 0;
    root.dataset.at = now;
    all.forEach((sheet, i) => {
      sheet.inert = i !== now; // no tabbing into buttons nobody can see
      // Whatever is completely covered is gone, so nothing shows through the curl.
      if (i < 3) sheet.classList.toggle("under", place[i].at >= 0.999);
    });
    curl.to = c >= 0.999 ? smooth(part(p, 0.93, 1)) * 0.075 + gone * 0.925 : 0;
    moving = curl.tick(dt) || moving;
    if (c >= 0.999) bend(clamp(curl.at));
    else wipe();
    return moving;
  }
  if (!Hand.still && pen) scene(root, tick);
}
