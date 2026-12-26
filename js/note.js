"use strict";
/* ---------- one square of paper ----------
   It stands there as a crane. When the cube lands it opens up, and it turns out
   to be a note. Sending the note folds the same sheet into a plane, and then
   your own email app opens. Nothing here sends anything by itself. */
{
  const root = $("#contact");
  const note = $(".note", root);
  const holder = $(".words", note);
  const send = $("#send");
  const about = $(".about", root);
  const status = $(".after", root);
  const nest = $(".crane", root);
  const sky = $("#sky");
  const base = "mailto:me@tylereich.com?subject=Need%20a%20guy";
  const IDEAS = {
    "a website": "a website.",
    "an app": "an app.",
    "something broken": "fixing something.",
    "not sure yet": "something. Not sure what yet.",
  };
  let pick = "a website";
  let W = 320; // it's square
  let strokes = [];

  /* the words, as strokes. The page and the folding sheet share them. */
  function words() {
    const size = W / 13.6;
    const row = 32;
    const x = 30;
    const y = 58;
    const idea = IDEAS[pick];
    const wide = Hand.measure(idea, size);
    const lines = [
      "Hi Tyler,",
      "",
      "I’ve got a rough idea for",
      idea,
      "",
      "Can we talk it through?",
    ];
    strokes = lines.flatMap((text, i) =>
      text ? letters(text, { x, y: y + i * row, size, loose: 0.9 }) : [],
    );
    strokes.push(
      line(x, y + 3 * row + 8, Math.min(W - 24, x + wide), y + 3 * row + 6),
    );
    draw(canvas(holder, W, W), strokes);
    $(".sr", note).textContent = lines.filter(Boolean).join(" ");
    send.href = `${base}&body=${encodeURIComponent(`Hi Tyler,\n\nI’ve got a rough idea for ${idea}\n\n`)}`;
  }
  const chips = Object.keys(IDEAS).map((name) => {
    const b = make("button", "", name);
    b.type = "button";
    b.onclick = () => {
      pick = name;
      chips.forEach((c) => c.setAttribute("aria-pressed", c === b));
      words();
    };
    b.setAttribute("aria-pressed", name === pick);
    about.append(b);
    return b;
  });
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
    c.strokeStyle = token("--sheet-ink");
    c.lineWidth = 1.6;
    c.lineCap = c.lineJoin = "round";
    strokes.forEach((s) => c.stroke(new Path2D(s.d)));
    paper.skin(picture);
  }

  /* ---------- the crane ----------
     How it folds was worked out ahead of time by a small physics model. */
  const face = $(".face3", nest);
  const bird = Hand.still ? null : Paper(face, $(".soft", nest));
  const D = window.CRANE;
  let open = !bird || !D; // it's a note now
  let ready = false;
  const show = () => {
    open = true;
    note.classList.add("here");
    nest.hidden = true;
  };
  if (!open) {
    const N = D.points.length;
    const all = new Int16Array(
      Uint8Array.from(atob(D.frames), (c) => c.charCodeAt(0)).buffer,
    );
    const last = all.length / N / 3 - 1;
    const count = D.tris.length / 3;
    const list = new Float32Array(count * 27);
    // Turned so the words come out the right way up.
    const uv = D.points.map(([x, y]) => [
      (1 - x / Math.SQRT2 - y / Math.SQRT2) / 2,
      (1 - y / Math.SQRT2 + x / Math.SQRT2) / 2,
    ]);
    const spots = Array.from({ length: N }, () => [0, 0, 0]);
    const g = (q, name) => smooth(part(q, ...D.times[name]));
    const tip = (p, s, c) => [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
    const swivel = (p, s, c) => [
      p[0] * c + p[2] * s,
      p[1],
      -p[0] * s + p[2] * c,
    ];
    const flap = new Spring(0, 260, 9);
    const jump = new Spring(0, 190, 10);
    let flapping = 0;
    let wait = 0;
    let going = -1; // seconds since it began to open
    let bumped = false;
    let inked = false;

    function pose(q) {
      const f = clamp(q * D.count + (q > 0.985 ? flap.at * 7 : 0), 0, last);
      const i = Math.min(last - 1, Math.floor(f));
      const k = f - i;
      const roll = Math.PI * (1 - smooth(part(q, 0, 0.5)));
      const yaw = (mix(45, -30, smooth(part(q, 0.02, 0.95))) * Math.PI) / 180;
      const pitch = (mix(90, 15, smooth(part(q, 0, 0.55))) * Math.PI) / 180;
      const size = (W / 2) * mix(1, 1.18, smooth(part(q, 0.5, 1)));
      const [sr, cr, sy, cy, sp, cp] = [
        Math.sin(roll),
        Math.cos(roll),
        Math.sin(yaw),
        Math.cos(yaw),
        Math.sin(pitch),
        Math.cos(pitch),
      ];
      const down = mix(0, -0.34, smooth(part(q, 0.4, 1)));
      const flat = 1 - smooth(part(q, 0, 0.5)); // the model balances a little off the middle
      let low = 1e9;
      for (let n = 0; n < N; n++) {
        const o = (i * N + n) * 3;
        const o2 = o + N * 3;
        let v = [0, 1, 2].map((c) => mix(all[o + c], all[o2 + c], k) / 10000);
        v = swivel(tip(v, sr, cr), sy, cy);
        v = tip([v[0], v[1] + down, v[2]], sp, cp);
        spots[n][0] = (v[0] + 0.1 * flat) * size;
        spots[n][1] = (v[1] + 0.1 * flat) * size + jump.at * 34;
        spots[n][2] = v[2] * size;
        low = Math.min(low, spots[n][1]);
      }
      // Which layer lies on which changes with every stage of folding.
      const [b, thin, leg, head] = [
        g(q, "base") ** 5,
        g(q, "narrow"),
        g(q, "leg"),
        g(q, "head"),
      ];
      const share = [b * (1 - thin), thin * (1 - leg), leg * (1 - head), head];
      for (let t = 0; t < count; t++) {
        const [A, B, C] = [D.tris[t * 3], D.tris[t * 3 + 1], D.tris[t * 3 + 2]];
        const o = D.order[t];
        const off =
          (share[0] * o[0] +
            share[1] * o[1] +
            share[2] * o[2] +
            share[3] * o[3]) *
          size *
          0.005;
        corner3(
          list,
          t * 27,
          spots[A],
          spots[B],
          spots[C],
          uv[A],
          uv[B],
          uv[C],
          [0, thin, head][D.white[t]],
          off,
        );
      }
      bird.draw(list, {
        outside: token("--accent-paper"),
        distance: 1500,
        tone: [
          mix(0.72, 0.58, smooth(part(q, 0, 0.2))),
          mix(1.105, 1.17, smooth(part(q, 0, 0.2))),
        ],
        floor: { y: low - jump.at * 34, lean: Math.sin(pitch) },
      });
    }
    function tick(dt) {
      if (open || !W) return false;
      bird.size(nest.clientWidth, nest.clientHeight);
      if (!inked && strokes.length) {
        ink(bird);
        inked = true;
      }
      const r = nest.getBoundingClientRect();
      const shown = r.top < innerHeight * 0.62 && r.bottom > 0;
      if (going < 0 && shown) {
        // The cube landing is what startles it. It opens by itself soon after.
        wait += dt;
        if (!bumped && (ready || wait > 1.6)) {
          bumped = true;
          wait = 0;
          jump.v += 9;
          flapping = 0.75;
        }
        if (bumped && wait > 1.05) {
          going = 0;
          ink(bird);
        }
      }
      if (flapping > 0) {
        flapping -= dt;
        flap.to = Math.sin(flapping * 17) > 0 ? 1 : -0.35;
        if (flapping <= 0) flap.to = 0;
      }
      flap.tick(dt);
      jump.tick(dt);
      if (going >= 0) going += dt;
      const t = part(going, 0, 2.5);
      pose(1 - mix(t, smooth(t), 0.7));
      if (t >= 1) return (show(), false);
      return shown;
    }
    scene(nest, tick);
    $("#ride").addEventListener("landed", () => {
      ready = true;
      wake();
    });
  }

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
  const plane = new Float32Array(200 * 27);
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
      corner3(plane, n * 27, at[0], at[2], at[1], uv[0], uv[2], uv[1], 0);
      n++;
    }
    // The canvas is a square that goes along with it.
    sky.style.transform = `translate(${innerWidth / 2 + x - box / 2}px, ${innerHeight / 2 - y - box / 2}px)`;
    paper.draw(plane.subarray(0, n * 27), {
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
    box = Math.ceil(W * 1.6);
    sky.style.width = sky.style.height = `${box}px`;
    paper.size(box, box);
    (function next(now) {
      const t = clamp((now - start) / ms);
      step(t);
      if (t < 1) requestAnimationFrame(next);
      else done();
    })(start);
  }
  const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let busy = false;
  function goOut() {
    if (busy) return;
    busy = true;
    ink(paper);
    let opened = false;
    let frame = 0;
    const trail = $(".trail", root);
    const origin = trail.getBoundingClientRect();
    const top = scrollY;
    const svg = canvas(trail, trail.clientWidth, trail.clientHeight);
    let mark = null;
    run(
      3400,
      (t) => {
        if (frame++ === 1) note.classList.remove("here");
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
        if (t > 0.74 && !opened) {
          opened = true;
          location.href = send.href;
        }
      },
      () => {
        document.body.classList.remove("flying");
        paper.clear();
        busy = false;
        say(
          status,
          "It’s in your email app now. It isn’t sent until you press send there.",
        );
        setTimeout(() => {
          // A fresh one, in case the first got away.
          note.classList.add("here", "again");
          trail.classList.add("fade");
        }, 1400);
      },
    );
  }
  send.addEventListener("click", (event) => {
    if (!paper || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (!open) show();
    $(".trail", root).classList.remove("fade");
    note.classList.remove("again");
    goOut();
  });

  fit(note, () => {
    W = note.clientWidth;
    words();
    shape();
    if (open) show();
  });
}
