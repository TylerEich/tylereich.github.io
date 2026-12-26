"use strict";
/* ---------- one square of paper ----------
   A note that was once folded into a plane and still has the creases. It settles
   in as you reach it. Sending it folds it along them again, and then your own
   email app opens. Nothing here sends anything by itself. */
{
  const root = $("#contact");
  const note = $(".note", root);
  const holder = $(".words", note);
  const send = $("#send");
  const about = $(".about", root);
  const status = $(".after", root);
  const post = $(".post", root);
  const sky = $("#sky");
  const base = "mailto:me@tylereich.com?subject=Can%20you%20take%20a%20look%3F";
  const write = $(".write", note);
  const STARTS = {
    "a website": "I’ve got a rough idea for a website.",
    "an app": "I’ve got a rough idea for an app.",
    "something broken": "Something’s broken and I could use a hand.",
    "not sure yet": "I’ve got a problem and I’m not sure what I need.",
  };
  let W = 320; // it's square
  let marks = []; // each letter: what it is, where it goes and its strokes
  let layer = null;
  let busy = false;

  /* ---------- the words ----------
     You type into a real text box with clear letters. The browser says where
     each one goes, and the pen draws it there. */
  const mirror = make("div", "mirror");
  mirror.setAttribute("aria-hidden", "true");
  note.append(mirror);
  // Writes smaller once there's more to say. Never under 16, or phones zoom in.
  const SIZES = [
    [13.6, 32],
    [16.6, 24],
    [20, 20],
  ];
  let size = 24;
  const setSize = ([by, row]) => {
    size = Math.max(16, W / by);
    note.style.setProperty("--s", `${size}px`);
    note.style.setProperty("--l", `${row}px`);
    note.style.setProperty("--top", `${row === 32 ? 31 : 28}px`);
  };
  const known = (c) => (PEN_FONT[c] ? c : c.normalize("NFD")[0]);
  function letter(c) {
    const pen = known(c);
    return PEN_FONT[pen]
      ? { c, size, strokes: letters(pen, { size, loose: 0.9 }) }
      : { c, size, strokes: null };
  }
  function words(live = false) {
    const text = write.value;
    mirror.textContent = `${text}\u200b`;
    for (const one of SIZES) {
      setSize(one);
      if (mirror.scrollHeight <= W) break;
    }
    // Keep every letter that was already there, so only new ones are drawn.
    const now = [...text];
    let head = 0;
    while (head < marks.length && marks[head].c === now[head]) head++;
    let tail = 0;
    while (
      tail < marks.length - head &&
      tail < now.length - head &&
      marks.at(-1 - tail).c === now.at(-1 - tail)
    )
      tail++;
    const old = marks;
    marks = now.map((c, i) => {
      const kept =
        i < head
          ? old[i]
          : i >= now.length - tail
            ? old[old.length - now.length + i]
            : null;
      return kept?.size === size ? kept : { ...letter(c), fresh: !kept };
    });
    const range = document.createRange();
    const from = mirror.firstChild;
    const pose = note.style.transform; // measured lying flat
    note.style.transform = "none";
    const box = mirror.getBoundingClientRect();
    let at = 0;
    const kept = new Set(marks);
    for (const m of old) if (!kept.has(m)) m.node?.remove();
    let late = 0;
    for (const m of marks) {
      const start = at;
      at += m.c.length;
      if (!m.c.trim()) continue;
      range.setStart(from, start);
      range.setEnd(from, at);
      const r = range.getBoundingClientRect();
      m.x = r.left - box.left;
      m.y = r.top + r.height / 2 - box.top + size * 0.32;
      if (!m.node || m.node.parentNode !== layer) {
        if (m.strokes)
          m.node = draw(
            layer,
            m.strokes,
            live && m.fresh && late < 900
              ? { at: late, speed: size * 38, pause: 6, least: 24 }
              : {},
          ).g;
        else {
          m.node = el("text", { class: "odd", "font-size": size * 0.8 }, layer);
          m.node.textContent = m.c;
        }
        if (m.fresh) late += live ? 26 : 0;
      }
      m.fresh = false;
      m.node.setAttribute(
        "transform",
        `translate(${m.x.toFixed(1)} ${m.y.toFixed(1)})`,
      );
    }
    note.style.transform = pose;
    slide();
    const said = text.trim();
    send.href = said ? `${base}&body=${encodeURIComponent(said)}` : base;
    for (const [name, chip] of chips)
      chip.setAttribute("aria-pressed", text.includes(STARTS[name]));
  }
  // A very long note scrolls, and the writing goes with it.
  const slide = () =>
    layer?.setAttribute("transform", `translate(0 ${-write.scrollTop})`);
  function sheet() {
    const svg = canvas(holder, W, W);
    for (const { p, k } of folds.sides)
      el("path", { d: `M${p.join("L")}Z`, fill: "#000", opacity: k }, svg);
    for (const [from, to, k] of folds.lines) {
      const d = `M${from}L${to}`;
      el("path", { d, stroke: "#000", opacity: 0.17 * k }, svg);
      el(
        "path",
        { d, stroke: "#fff", opacity: 0.8 * k, transform: "translate(1 .6)" },
        svg,
      );
    }
    layer = el("g", {}, svg);
    marks = [];
    words();
  }
  // Picking one swaps the opening line and leaves your own words alone.
  function begin(name) {
    const now = Object.values(STARTS).find((s) => write.value.includes(s));
    const text = write.value;
    if (now) write.value = text.replace(now, STARTS[name]);
    else
      write.value = text.trim()
        ? `${text.trimEnd()}\n\n${STARTS[name]}`
        : `Hi Tyler,\n\n${STARTS[name]}`;
    words(true);
  }
  const chips = Object.keys(STARTS).map((name) => {
    const b = make("button", "", name);
    b.type = "button";
    b.onclick = () => begin(name);
    about.append(b);
    return [name, b];
  });
  write.addEventListener("input", () => words(true));
  write.addEventListener("scroll", slide, { passive: true });
  // The letters can only be placed once the font that places them is here.
  const placed = () =>
    document.fonts
      .load(`20px ${getComputedStyle(write).fontFamily}`)
      .then(() => layer && sheet());
  addEventListener("pen", placed);
  // What's on the white side, as a picture for the folding sheet.
  function ink(paper) {
    const S = Math.round(W * paper.detail());
    const picture = document.createElement("canvas");
    picture.width = picture.height = S;
    const c = picture.getContext("2d", { willReadFrequently: true });
    c.fillStyle = token("--sheet-paper");
    c.fillRect(0, 0, S, S);
    c.scale(S / W, S / W);
    c.fillStyle = token("--sheet-dot");
    for (let x = 8; x < W; x += 16)
      for (let y = 8; y < W; y += 16)
        (c.beginPath(), c.arc(x, y, 1.1, 0, 7), c.fill());
    for (const { p, k } of folds.sides) {
      c.beginPath();
      p.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"](x, y));
      c.fillStyle = `rgba(0,0,0,${k})`;
      c.fill();
    }
    c.lineWidth = 1;
    for (const [from, to, k] of folds.lines) {
      const crease = new Path2D(`M${from}L${to}`);
      c.strokeStyle = `rgba(0,0,0,${0.17 * k})`;
      c.stroke(crease);
    }
    c.strokeStyle = token("--sheet-ink");
    c.fillStyle = token("--sheet-ink");
    c.lineWidth = 1.6;
    c.lineCap = c.lineJoin = "round";
    c.translate(0, -write.scrollTop);
    for (const m of marks) {
      if (!m.node) continue;
      c.save();
      c.translate(m.x, m.y);
      if (m.strokes) m.strokes.forEach((s) => c.stroke(new Path2D(s.d)));
      else ((c.font = `${m.size * 0.8}px sans-serif`), c.fillText(m.c, 0, 0));
      c.restore();
    }
    paper.skin(picture);
  }

  /* ---------- it floats in ----------
     A sheet that has been let go of just above the page. It rocks a little,
     and by the time it's in the middle of the screen it's lying there. */
  const shade = $(".under", root);
  const wedge = $(".wedge", root);
  const drop = new Spring(1, 26, 6.4); // how far up it still is
  const sway = new Spring(0, 15, 2.6);
  function lie() {
    const up = Math.max(-0.06, drop.at);
    if (!up && !sway.at)
      note.style.transform = "none"; // flat, so typing is easy
    else
      note.style.transform = `perspective(900px) translate3d(${(sway.at * 9).toFixed(2)}px, ${(-22 * up).toFixed(2)}px, ${(46 * up).toFixed(2)}px) rotateX(${(7 * up).toFixed(2)}deg) rotateY(${(sway.at * -7).toFixed(2)}deg) rotate(${(sway.at * 1.6 - up * 1.2).toFixed(2)}deg)`;
    shade.style.transform = `translate3d(${(sway.at * 6).toFixed(2)}px, ${(10 + 17 * up).toFixed(2)}px, 0) scale(${(0.93 + 0.05 * up).toFixed(3)})`;
    shade.style.opacity = mix(0.3, 0.13, clamp(up)).toFixed(3);
  }
  const writing = () => document.activeElement === write;
  function float(dt, fresh) {
    if (busy) return false; // it's off being a plane
    const r = spot(post);
    const seen = part(
      innerHeight - r.top,
      innerHeight * 0.08,
      innerHeight * 0.52,
    );
    if (fresh && r.top < 0) drop.at = drop.to = sway.at = 0; // came up from below
    const before = drop.to;
    if (!busy) drop.to = writing() ? 0 : 1 - smooth(seen);
    // It rocks away from the finger that's bringing it in.
    const way = Math.sin(seen * 7) >= 0 ? 1 : -1;
    sway.v +=
      (before - drop.to) *
      7 *
      mix(way, finger.side.at > 0 ? -way : way, finger.known.at);
    const moving = [drop.tick(dt), sway.tick(dt)].some(Boolean);
    lie();
    return moving;
  }
  if (!Hand.still) scene(note, float);

  /* ---------- the plane ----------
     Every crease in a dart starts at the nose. */
  const paper = Hand.still ? null : Paper(sky);
  const RAD = Math.PI / 180;
  const EDGES = [0, 11.25, 22.5, 33.75, 45, 56.25, 67.5, 78.75, 90];
  let faces = [];
  function shape() {
    faces = [];
    for (const s of [1, -1]) {
      const half =
        s > 0
          ? [
              [0, 0],
              [0, -W],
              [W / 2, -W],
              [W / 2, 0],
            ]
          : [
              [0, 0],
              [-W / 2, 0],
              [-W / 2, -W],
              [0, -W],
            ];
      for (let i = 0; i < 8; i++) {
        const beyond =
          (deg) =>
          ([x, y]) =>
            s * x * Math.cos(deg * RAD) + y * Math.sin(deg * RAD);
        let p = cut(half, beyond(EDGES[i]));
        p = cut(p, (q) => -beyond(EDGES[i + 1])(q));
        for (let k = 1; k < p.length - 1; k++)
          faces.push({
            s,
            a: (EDGES[i] + EDGES[i + 1]) / 2,
            p: [p[0], p[k], p[k + 1]],
          });
      }
    }
  }
  const swing = ([x, y, z], deg, by) => {
    // Turns a point about the crease that leaves the nose at `deg`.
    const [kx, ky] = [Math.sin(deg * RAD), -Math.cos(deg * RAD)];
    const [c, s] = [Math.cos(by), Math.sin(by)];
    const d = (kx * x + ky * y) * (1 - c);
    return [
      x * c + ky * z * s + kx * d,
      y * c - kx * z * s + ky * d,
      z * c + (kx * y - ky * x) * s,
    ];
  };
  // The same creases, drawn on the sheet. They all start at the nose.
  let folds = { sides: [], lines: [] };
  function crease() {
    const flat = (p) =>
      p.map(([x, y]) => [+(x + W / 2).toFixed(1), +(-y).toFixed(1)]);
    const lines = [[[W / 2, 0], [W / 2, W], 1]];
    const sides = [];
    for (const s of [1, -1]) {
      EDGES.slice(1, -1).forEach((deg, i) => {
        const [x, y] = [Math.sin(deg * RAD), Math.cos(deg * RAD)];
        const far = Math.min(W / 2 / x, W / y);
        const to = [+(W / 2 + s * x * far).toFixed(1), +(y * far).toFixed(1)];
        lines.push([[W / 2, 0], to, [0.7, 1, 0.2, 1, 0.12, 0.35, 0.12][i]]);
      });
    }
    // Each side of a crease catches the light a little differently.
    for (const { s, a, p } of faces) {
      const k = [0.006, 0.022, 0.004, 0.016, 0.026, 0.02, 0.024, 0.018][
        Math.floor(a / 11.25)
      ];
      sides.push({ p: flat(p), k: s > 0 ? k : 0.028 - k });
    }
    folds = { sides, lines };
  }
  const plane = new Float32Array(200 * 24);
  let box = 0;
  function place(
    fold,
    { x, y, z = 0, head = 0, tilt = 0, bank = 0, size = 1 },
  ) {
    const f = (a, b) => smooth(part(fold, a, b)) * Math.PI;
    const [one, two, wing, keel] = [
      -0.975 * f(0, 0.34),
      -0.985 * f(0.28, 0.6),
      -0.4 * f(0.66, 1),
      0.44 * f(0.56, 0.92),
    ];
    const [ch, sh, ct, st, cb, sb] = [
      Math.cos(head),
      Math.sin(head),
      Math.cos(tilt),
      Math.sin(tilt),
      Math.cos(bank),
      Math.sin(bank),
    ];
    const move = (p) => {
      let [a, b, c] = [p[0], p[1] + W / 2, p[2]].map((n) => n * size);
      [a, c] = [a * cb + c * sb, -a * sb + c * cb];
      [b, c] = [b * ct - c * st, b * st + c * ct];
      return [a * ch - b * sh, a * sh + b * ch, c + z];
    };
    let n = 0;
    for (const { s, a, p: corners } of faces) {
      const at = corners.map(([px, py]) => {
        let p = [s * px, py, 0];
        let now = a;
        if (now > 45) ((p = swing(p, 45, one)), (now = 90 - now));
        if (now > 22.5) ((p = swing(p, 22.5, two)), (now = 45 - now));
        if (now > 11.25) p = swing(p, 11.25, wing);
        p = swing(p, 0, keel);
        return move([s * p[0], p[1], p[2]]);
      });
      // The writing is on the side we see. The color is underneath.
      const uv = corners.map(([px, py]) => [px / W + 0.5, -py / W]);
      corner3(plane, n * 24, at[0], at[2], at[1], uv[0], uv[2], uv[1]);
      n++;
    }
    // The canvas is a square that goes along with it.
    sky.style.transform = `translate(${innerWidth / 2 + x - box / 2}px, ${innerHeight / 2 - y - box / 2}px)`;
    paper.draw(plane.subarray(0, n * 24), {
      outside: token("--accent-paper"),
      distance: 1600,
      tone: [0.72, 1.105],
    });
  }

  const bezier = (p, t) => {
    const m = 1 - t;
    return [0, 1, 2].map(
      (k) =>
        m ** 3 * p[0][k] +
        3 * m * m * t * p[1][k] +
        3 * m * t * t * p[2][k] +
        t ** 3 * p[3][k],
    );
  };
  const slope = (p, t) => {
    const [a, b] = [
      bezier(p, Math.max(0, t - 0.01)),
      bezier(p, Math.min(1, t + 0.01)),
    ];
    return Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2;
  };
  function run(ms, step, done) {
    const start = performance.now();
    document.body.classList.add("flying");
    (function next(now) {
      const t = clamp((now - start) / ms);
      step(t);
      if (t < 1) requestAnimationFrame(next);
      else done();
    })(start);
  }
  // The slow part, done as the finger goes down, so the first fold isn't late.
  let set = false;
  function getReady() {
    box = Math.ceil(W * 1.6);
    sky.style.width = sky.style.height = `${box}px`;
    paper.size(box, box);
    ink(paper);
    set = true;
  }
  const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function goOut() {
    if (busy) return;
    busy = true;
    write.blur();
    drop.at = drop.to = drop.v = sway.at = sway.v = 0;
    lie();
    if (!set) getReady();
    set = false;
    let opened = false;
    let frame = 0;
    const trail = $(".trail", root);
    const origin = trail.getBoundingClientRect();
    const top = scrollY;
    const svg = canvas(trail, trail.clientWidth, trail.clientHeight);
    let mark = null;
    run(
      3000,
      (t) => {
        if (frame++ === 1) note.classList.add("away");
        const r = note.getBoundingClientRect();
        const home = {
          x: r.left + r.width / 2 - innerWidth / 2,
          y: innerHeight / 2 - r.top - r.height / 2,
        };
        const [w, h] = [innerWidth, innerHeight];
        const fold = part(t, 0.02, 0.6);
        const up = smooth(part(t, 0.1, 0.6));
        const back = Math.sin(part(t, 0.58, 0.72) * Math.PI);
        const fly = part(t, 0.68, 1) ** 1.5;
        const path = [
          [home.x, home.y, 90],
          [home.x + w * 0.02, home.y + h * 0.3, 200],
          [home.x - w * 0.3, home.y + h * 0.55, 260],
          [w * 0.72 + W, h * 0.72 + W * 0.5, 420],
        ];
        const [x, y, z] = bezier(path, fly);
        const head =
          fly > 0.01 ? near(slope(path, fly)) * smooth(part(fly, 0, 0.12)) : 0;
        place(fold, {
          x,
          y: y - back * 34,
          z: mix(0, z, up),
          head,
          tilt: -0.62 * up,
          bank: 0.3 * up * Math.sin(t * 9) + fly * 0.7,
          size: mix(1, 0.66, up),
        });
        // The square's shadow turns into the plane's, which stays behind.
        const gone = 1 - part(fly, 0, 0.35);
        shade.style.opacity = 0.3 * (1 - smooth(part(fold, 0.02, 0.2)));
        wedge.style.opacity =
          mix(0.3, 0.2, up) * smooth(part(fold, 0.14, 0.46)) * gone;
        wedge.style.transform = `translate3d(${(x - home.x).toFixed(1)}px, ${(home.y - y + 10 + 26 * up).toFixed(1)}px, 0) scale(${mix(0.86, 0.36, part(fold, 0.5, 1)).toFixed(3)}, ${mix(0.94, 0.6, up).toFixed(3)})`;
        if (fly > 0.02 && fly < 0.9) {
          const now = [
            x + w / 2 - origin.left,
            h / 2 - y - origin.top + scrollY - top,
          ];
          const step = mark
            ? Math.hypot(now[0] - mark[0], now[1] - mark[1])
            : 99;
          if (mark && step > 13)
            draw(
              svg,
              [
                line(
                  ...mark,
                  mix(mark[0], now[0], 0.45),
                  mix(mark[1], now[1], 0.45),
                  0.5,
                ),
              ],
              { tool: "pencil" },
            );
          if (step > 13) mark = now;
        }
        if (t > 0.92 && !opened) {
          opened = true;
          location.href = send.href;
        }
      },
      () => {
        document.body.classList.remove("flying");
        paper.clear();
        $(".small", root).hidden = true;
        say(
          status,
          "Your email app should be open now. If it isn’t, just write me at me@tylereich.com.",
        );
        setTimeout(() => {
          // A fresh one, in case the first got away.
          drop.at = 1.5;
          sway.v = 3;
          lie();
          note.classList.remove("away");
          busy = false;
          trail.classList.add("fade");
          wake();
        }, 1400);
      },
    );
  }
  send.addEventListener("pointerdown", () => paper && !busy && getReady());
  send.addEventListener("click", (event) => {
    if (!paper || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    $(".trail", root).classList.remove("fade");
    goOut();
  });

  fit(note, () => {
    W = note.clientWidth;
    shape();
    crease();
    sheet();
    placed();
    if (Hand.still) shade.style.opacity = 0.3;
  });
}
