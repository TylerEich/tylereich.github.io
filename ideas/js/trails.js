/* ---------- Fort Wayne Trails ----------
   The first sketch of the map, and a magnifying glass. Whatever's under the
   glass is already the real app. Put it down and the rest catches up. */
{
// The same map as the app, as somebody would first sketch it.
function map(x, y, w, h) {
  const k = (w - 18) / 720;
  const at = (points) =>
    curve(
      points
        .filter(([, py]) => py * k < h - 12)
        .map(([px, py]) => [x + 9 + Math.min(716, Math.max(4, px)) * k, y + 9 + py * k]),
    );
  const roads = [
    [[0, 236], [300, 234], [590, 236]],
    [[85, 236], [100, 271], [280, 336], [360, 446], [460, 481]],
    [[345, 178], [342, 276], [340, 366]],
    [[582, 178], [582, 326], [582, 476]],
    [[460, 491], [460, 646], [460, 906]],
    [[720, 386], [640, 506], [580, 646], [555, 786], [520, 856], [400, 981], [330, 1046]],
    [[0, 724], [240, 722], [470, 721], [720, 716]],
    [[675, 726], [674, 846], [675, 956]],
  ];
  const trails = [
    [[0, 474], [210, 477], [425, 481]],
    [[425, 481], [460, 492], [600, 483], [720, 481]],
    [[680, 321], [650, 366], [650, 466], [625, 478]],
    [[0, 963], [240, 960], [455, 958], [675, 961]],
  ];
  const name = "Fort Wayne Trails";
  const px = (n) => x + 9 + n * k;
  const py = (n) => y + 9 + n * k;
  return [
    // It runs off the bottom of the section, like the real one.
    [box(x, y, w, h + 90, w * 0.118)],
    [line(px(4), py(178), px(716), py(178))],
    [poly([[34, 34], [140, 34], [140, 104], [88, 140], [34, 104], [34, 34]].map(([a, b]) => [px(a), py(b)]))],
    [letters(name, { size: (430 * k) / Hand.measure(name, 1), x: px(172), y: py(105) })],
    ...roads.map((road) => [at(road)]),
    ...trails.map((trail) => [at(trail), "ink", Math.max(2.4, w * 0.012)]),
  ];
}
  const root = $("#look");
  const phone = $(".phone", root);
  const paper = $(".tracing", root);
  const glass = $(".glass", root);
  const SCALE = 1.7;
  const real = make("div", "real");
  const inside = make("div", "inside");
  const copy = phone.cloneNode(true);
  $(".tracing", copy).remove();
  $("img", copy).alt = "";
  inside.append(copy);
  real.append(inside);
  glass.append(real);
  const rim = make("div", "rim");
  glass.append(rim);

  // Where the middle of the glass is, and how far the finished app has spread from it.
  let x = 0;
  let y = 0;
  let open = Hand.still ? 1 : 0;
  let r = 60;
  let far = 900;
  const show = () => {
    glass.style.transform = `translate(${(x - r).toFixed(1)}px, ${(y - r).toFixed(1)}px)`;
    const px = x - phone.offsetLeft;
    const py = y - phone.offsetTop;
    inside.style.transform = `translate(${(r - px * SCALE).toFixed(1)}px, ${(r - py * SCALE).toFixed(1)}px) scale(${SCALE})`;
    paper.style.visibility = open >= 1 ? "hidden" : "visible";
    paper.style.setProperty("--x", `${px.toFixed(1)}px`);
    paper.style.setProperty("--y", `${py.toFixed(1)}px`);
    paper.style.setProperty("--r", `${mix(r - 6, far, open).toFixed(1)}px`);
  };
  const rest = () => [phone.offsetLeft + phone.offsetWidth * 0.5, phone.offsetTop + phone.offsetWidth * 0.665];
  const begin = () => [phone.offsetLeft + phone.offsetWidth * 0.86, phone.offsetTop + phone.offsetWidth * 1.2];
  const spread = (to, ms) => {
    const from = open;
    tween("spread", ms, (t) => {
      open = mix(from, to, to ? t ** 2.2 : 1 - (1 - t) ** 3);
      show();
    }, () => to && (root.dataset.rest = ""));
  };

  fit(root, () => {
    r = Math.min(62, phone.offsetWidth * 0.185);
    far = Math.hypot(phone.offsetWidth, phone.offsetHeight) * 1.1;
    glass.style.setProperty("--size", `${r * 2}px`);
    copy.style.width = `${phone.offsetWidth}px`;
    const w = phone.offsetWidth;
    const h = phone.offsetHeight;
    const svg = canvas(paper, w, h);
    for (const [strokes, tool = "pencil", nib] of map(0, 0, w, h)) {
      const { g } = draw(svg, [strokes].flat(), { tool });
      if (nib) g.style.strokeWidth = `${nib}px`;
    }
    const k = r / 60;
    const lens = canvas(rim, r * 2, r * 2);
    draw(lens, [ring(r, r, r - 3), ring(r, r, r - 7)]);
    draw(lens, [line(r * 1.74, r * 1.7, r * 2.5, r * 2.44), line(r * 1.68, r * 1.77, r * 2.42, r * 2.52), curve([[r * 2.5, r * 2.44], [r * 2.56, r * 2.54], [r * 2.42, r * 2.52]])]);
    draw(lens, [shade(r * 1.98, r * 1.98, r * 0.4, r * 0.4, 5 * k)]);
    if (root.dataset.held === undefined) [x, y] = open ? rest() : begin();
    show();
  });

  const nudge = hint(root, () => {
    const [fx, fy] = [x, y];
    tween("glass", 1500, (t) => {
      const s = Math.sin(t * Math.PI);
      x = fx - s * 26;
      y = fy - s * 14;
      show();
    });
  });
  const hold = () => {
    stop("glass");
    nudge.used();
    root.dataset.held = "";
    glass.classList.add("held");
    spread(0, 260);
  };
  const leave = () => {
    glass.classList.remove("held");
    delete root.dataset.held;
    spread(1, 750);
  };
  const move = (nx, ny) => {
    x = clamp(nx, phone.offsetLeft - 10, phone.offsetLeft + phone.offsetWidth + 10);
    y = clamp(ny, phone.offsetTop + 10, phone.offsetTop + phone.offsetHeight - 10);
    show();
  };
  glass.onpointerdown = (event) => {
    glass.setPointerCapture(event.pointerId);
    event.preventDefault();
    const dx = x - event.clientX;
    const dy = y - event.clientY;
    hold();
    glass.onpointermove = (e) => move(e.clientX + dx, e.clientY + dy);
    glass.onpointerup = glass.onpointercancel = () => {
      glass.onpointermove = glass.onpointerup = glass.onpointercancel = null;
      leave();
    };
  };
  glass.onkeydown = (event) => {
    const by = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    if (!by) return;
    event.preventDefault();
    if (root.dataset.held === undefined) hold();
    move(x + by[0] * 22, y + by[1] * 22);
  };
  glass.onblur = () => root.dataset.held !== undefined && leave();

  if (Hand.still) root.dataset.rest = "";
  else
    arrive(root, 0.45, () => {
      if (root.dataset.held !== undefined || root.dataset.rest !== undefined) return;
      // Along the trail, then down to where it rests, and the rest fills in.
      const w = phone.offsetWidth;
      const [ex, ey] = rest();
      const path = [begin(), [phone.offsetLeft + w * 0.8, phone.offsetTop + w * 0.5], [phone.offsetLeft + w * 0.16, phone.offsetTop + w * 0.66], [ex, ey]];
      tween("glass", 3600, (t) => {
        const at = t * 3;
        const i = Math.min(2, Math.floor(at));
        const s = smooth(at - i);
        x = mix(path[i][0], path[i + 1][0], s);
        y = mix(path[i][1], path[i + 1][1], s);
        show();
      }, () => root.dataset.held === undefined && spread(1, 900));
    });
}
