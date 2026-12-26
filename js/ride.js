"use strict";
/* ---------- the cube ----------
   27 little paper boxes with a real body: weight, spin, eight corners and a
   floor. It drops out from under the last sheet onto the bottom of the screen.
   Scrolling keeps knocking it along a hidden track, and every bounce turns a
   layer. By the time the contact line comes up under it, it's solved.
   Tap it and it jumps. */
{
  const ride = $("#ride");
  const sheets = $("#sheets");
  const heading = $("#details h2");
  const perch = $(".perch", ride);
  const flyer = $(".flyer", ride);
  const shade = $(".shade", flyer);
  const node = $("canvas", flyer);
  const grip = $("#cube");
  const pen = node.getContext?.("2d");

  /* ---------- the puzzle ---------- */
  const PLAN = [
    [0, 1, 1],
    [1, 1, -1],
    [2, 1, 1],
    [0, -1, -1],
    [1, -1, 1],
    [2, -1, -1],
    [1, 1, 1],
    [0, 1, -1],
    [2, 1, 1],
    [1, -1, -1],
    [0, -1, 1],
    [2, 1, -1],
    [1, 1, 1],
    [0, 1, 1],
  ];
  const PLANE = [
    [1, 2],
    [2, 0],
    [0, 1],
  ];
  const turn = (p, axis, a) => {
    const [i, j] = PLANE[axis];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out = [p[0], p[1], p[2]];
    out[i] = p[i] * c - p[j] * s;
    out[j] = p[i] * s + p[j] * c;
    return out;
  };
  const boxes = [];
  for (let x = -1; x < 2; x++)
    for (let y = -1; y < 2; y++)
      for (let z = -1; z < 2; z++)
        boxes.push({
          at: [x, y, z],
          home: [x, y, z],
          up: [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1],
          ],
        });
  function apply([axis, layer, way]) {
    for (const b of boxes) {
      if (b.at[axis] !== layer) continue;
      b.at = turn(b.at, axis, (way * Math.PI) / 2).map(Math.round);
      b.up = b.up.map((u) =>
        turn(u, axis, (way * Math.PI) / 2).map(Math.round),
      );
    }
  }
  const mixed = [...PLAN]; // every turn it is away from solved
  PLAN.forEach(apply);
  const queue = []; // turns still to be shown
  let partly = null; // the one that's under way
  let gone = 0;
  function unmix(n = 1) {
    while (n-- > 0 && mixed.length) {
      const [a, l, w] = mixed.pop();
      queue.push([a, l, -w]);
    }
  }
  function mix1() {
    const last = mixed.at(-1) || [];
    let axis = Math.floor(Math.random() * 3);
    if (axis === last[0]) axis = (axis + 1) % 3;
    const move = [
      axis,
      Math.random() < 0.5 ? 1 : -1,
      Math.random() < 0.5 ? 1 : -1,
    ];
    mixed.push(move);
    queue.push(move);
  }
  function layers(dt) {
    if (!queue.length) return false;
    gone += (dt / 0.2) * (1 + (queue.length - 1) * 0.7);
    while (gone >= 1 && queue.length) {
      apply(queue.shift());
      gone = queue.length ? gone - 1 : 0;
    }
    partly = queue.length
      ? {
          axis: queue[0][0],
          layer: queue[0][1],
          angle: (queue[0][2] * Math.PI * smooth(gone)) / 2,
        }
      : null;
    return true;
  }

  /* ---------- turning in space ---------- */
  const times = (a, b) =>
    [0, 1, 2].map((r) =>
      [0, 1, 2].map(
        (c) => a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c],
      ),
    );
  const put = (m, p) => [
    m[0][0] * p[0] + m[0][1] * p[1] + m[0][2] * p[2],
    m[1][0] * p[0] + m[1][1] * p[1] + m[1][2] * p[2],
    m[2][0] * p[0] + m[2][1] * p[1] + m[2][2] * p[2],
  ];
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  // Turning by a vector: which way it points is the axis, how long it is the angle.
  const spun = ([x, y, z]) => {
    const a = Math.hypot(x, y, z);
    if (a < 1e-9)
      return [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const t = 1 - c;
    [x, y, z] = [x / a, y / a, z / a];
    return [
      [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
      [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
      [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
    ];
  };
  const column = (m, c) => [m[0][c], m[1][c], m[2][c]];
  const unit = (v) => {
    const l = Math.hypot(...v) || 1;
    return v.map((n) => n / l);
  };
  // Keeps it square after a lot of small turns.
  const square = (m) => {
    const x = unit(column(m, 0));
    const z = unit(cross(x, column(m, 1)));
    const y = cross(z, x);
    return [0, 1, 2].map((r) => [x[r], y[r], z[r]]);
  };
  // The turn that sets it flat with a corner toward you, from wherever it is.
  const FACING = -0.66;
  function level(m) {
    const c = [0, 1, 2].reduce(
      (best, i) => (Math.abs(m[1][i]) > Math.abs(m[1][best]) ? i : best),
      0,
    );
    const up = column(m, c).map((n) => n * Math.sign(m[1][c]));
    const lean = cross(up, [0, 1, 0]);
    const l = Math.hypot(...lean);
    const tip = lean.map((n) => (l > 1e-6 ? (n / l) * Math.asin(clamp(l)) : 0));
    const side = put(spun(tip), column(m, (c + 1) % 3));
    let off = FACING - Math.atan2(-side[2], side[0]);
    off -= Math.round(off / (Math.PI / 2)) * (Math.PI / 2);
    return [tip[0], tip[1] + off, tip[2]];
  }

  /* ---------- the body ----------
     One little box is one unit. The floor is at zero, up is up. */
  const FALL = 88;
  const HALF = 1.5;
  const INERTIA = 1.5; // for a cube this size it's the same whichever way it spins
  const CORNERS = [];
  for (const x of [-HALF, HALF])
    for (const y of [-HALF, HALF])
      for (const z of [-HALF, HALF]) CORNERS.push([x, y, z]);
  const body = {
    at: [0, HALF, 0],
    v: [0, 0, 0],
    w: [0, 0, 0],
    m: spun([0, FACING, 0]),
    down: 9,
    still: 0,
    asleep: true,
  };
  let wide = 16;
  function step(h, hit) {
    const b = body;
    b.v[1] = Math.max(-80, b.v[1] - FALL * h);
    for (let i = 0; i < 3; i++) b.at[i] += b.v[i] * h;
    b.m = times(spun(b.w.map((n) => n * h)), b.m);
    b.down += h;
    let deep = 0;
    for (const c of CORNERS) {
      const r = put(b.m, c);
      const y = b.at[1] + r[1];
      if (y > 0) continue;
      deep = Math.min(deep, y);
      const v = cross(b.w, r).map((n, i) => n + b.v[i]);
      if (v[1] >= 0) continue;
      b.down = 0;
      if (v[1] < -7) hit(-v[1]);
      // Push it up, then let the floor drag on it.
      const push =
        (-(1 + (v[1] < -4 ? 0.34 : 0)) * v[1]) /
        (1 + (r[0] * r[0] + r[2] * r[2]) / INERTIA);
      const slide = Math.hypot(v[0], v[2]);
      const j = [0, push, 0];
      if (slide > 1e-4) {
        const t = [v[0] / slide, 0, v[2] / slide];
        const k = cross(r, t);
        const drag = Math.min(
          slide / (1 + (k[0] * k[0] + k[1] * k[1] + k[2] * k[2]) / INERTIA),
          push * 0.62,
        );
        j[0] = -t[0] * drag;
        j[2] = -t[2] * drag;
      }
      const twist = cross(r, j);
      for (let i = 0; i < 3; i++) {
        b.v[i] += j[i];
        b.w[i] += twist[i] / INERTIA;
      }
    }
    if (deep < 0) b.at[1] -= deep * 0.5;
    const slow = Math.exp(-(b.down < 0.03 ? 2.4 : 0.15) * h);
    b.w = b.w.map((n) => n * slow);
    if (b.down < 0.03) ((b.v[0] *= slow), (b.v[2] *= slow));
    // The sides of the screen.
    for (const [edge, way] of [
      [2.3, 1],
      [wide - 2.3, -1],
    ])
      if ((b.at[0] - edge) * way < 0) {
        b.at[0] = edge;
        if (b.v[0] * way < 0) b.v[0] *= -0.5;
      }
  }
  // Knocks it into the air so that it comes down at x, one or two sides over.
  function knock(high, x, neat = 0.84) {
    const b = body;
    const up = Math.sqrt(2 * FALL * high);
    const air = (2 * up) / FALL;
    const go = clamp((x - b.at[0]) / air, -20, 20);
    const way =
      Math.abs(go) > 0.4 ? Math.sign(go) : Math.random() < 0.5 ? -1 : 1;
    const over = [0, 0, (-way * Math.PI * (high > 3 ? 2 : 1)) / 2];
    const tidy = level(times(spun(over), b.m));
    b.v = [go, up, -b.at[2] / air];
    // Never quite the same way twice.
    b.w = over.map(
      (n, i) =>
        ((n + tidy[i]) / air) * neat + (Math.random() - 0.5) * (1 - neat) * 9,
    );
    b.asleep = false;
    b.still = 0;
    b.down = 1;
  }
  function rest(x) {
    Object.assign(body, {
      at: [x, HALF, 0],
      v: [0, 0, 0],
      w: [0, 0, 0],
      m: spun([0, FACING, 0]),
      down: 0,
      still: 1,
      asleep: true,
    });
  }

  /* ---------- drawing it ---------- */
  const EYE = 13;
  const LIGHT = [-0.36, 0.78, 0.51];
  const FACES = [
    "--c-right",
    "--c-left",
    "--c-top",
    "--c-bottom",
    "--c-front",
    "--c-back",
  ];
  const rgb = (color) =>
    color
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map(Number);
  const tint = ([r, g, b], k) =>
    `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`;
  let paint = null;
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.(
    "change",
    () => ((paint = null), wake()),
  );
  let K = 2;
  function render(m, s, pop) {
    paint ??= {
      faces: FACES.map((n) => rgb(token(n))),
      edge: rgb(token("--c-edge")),
      dot: rgb(token("--c-dot")),
    };
    pen.setTransform(K, 0, 0, K, (room / 2) * K, (room / 2) * K);
    pen.clearRect(-room, -room, room * 2, room * 2);
    // Where we're looking from, in the cube's own terms, to know what covers what.
    const eye = [m[2][0] * EYE, m[2][1] * EYE, m[2][2] * EYE];
    const far = (b) => {
      let q = b.at.map((v) => v * (1 + pop));
      if (partly && b.at[partly.axis] === partly.layer)
        q = turn(q, partly.axis, partly.angle);
      return Math.hypot(q[0] - eye[0], q[1] - eye[1], q[2] - eye[2]);
    };
    const slab = (b) => {
      if (!partly) return 0;
      const mine = b.at[partly.axis] === partly.layer;
      const front = eye[partly.axis] * partly.layer > 0.5;
      return mine === front ? 1 : 0;
    };
    const order = boxes
      .map((b) => [slab(b), far(b), b])
      .sort((p, q) => p[0] - q[0] || q[1] - p[1]);
    const view = (p) => {
      const q = put(m, p);
      const k = (EYE / (EYE - q[2])) * s;
      return [q[0] * k, -q[1] * k];
    };
    const fine = s > 26;
    const shut = !partly && Math.abs(pop) < 0.004;
    for (const [, , b] of order) {
      const moving = partly && b.at[partly.axis] === partly.layer;
      const spin = (p) => (moving ? turn(p, partly.axis, partly.angle) : p);
      const mid = b.at.map((v) => v * (1 + pop));
      const heart = !b.home[0] && !b.home[1] && !b.home[2];
      for (let axis = 0; axis < 3; axis++) {
        for (const side of [1, -1]) {
          const n = b.up[axis].map((v) => v * side);
          const N = put(m, spin(n));
          const C = put(m, spin(mid.map((v, d) => v + n[d] * 0.49)));
          if (N[0] * -C[0] + N[1] * -C[1] + N[2] * (EYE - C[2]) <= 0) continue;
          const [u, v] = [b.up[(axis + 1) % 3], b.up[(axis + 2) % 3]];
          const on = (i, j) =>
            view(
              spin(mid.map((c, d) => c + n[d] * 0.49 + u[d] * i + v[d] * j)),
            );
          const lit =
            0.7 +
            0.36 *
              Math.max(0, N[0] * LIGHT[0] + N[1] * LIGHT[1] + N[2] * LIGHT[2]) +
            0.05 * N[2];
          // Closed up, nobody can see the sides between the little boxes.
          const outside = b.home[axis] === side;
          if (shut && !outside) continue;
          const shape = (h, r) => {
            pen.beginPath();
            const c = [
              [h, h],
              [-h, h],
              [-h, -h],
              [h, -h],
            ];
            c.forEach(([i, j], q) => {
              const [pi, pj] = c[(q + 3) % 4];
              const [ni, nj] = c[(q + 1) % 4];
              const a = on(
                i + Math.sign(pi - i) * r,
                j + Math.sign(pj - j) * r,
              );
              const z = on(
                i + Math.sign(ni - i) * r,
                j + Math.sign(nj - j) * r,
              );
              pen[q ? "lineTo" : "moveTo"](a[0], a[1]);
              pen.quadraticCurveTo(...on(i, j), z[0], z[1]);
            });
            pen.closePath();
          };
          pen.fillStyle = heart
            ? tint(paint.faces[2], lit)
            : tint(paint.edge, outside ? lit : lit * 0.93);
          shape(shut ? 0.503 : 0.49, 0.07);
          pen.fill();
          if (outside && !heart) {
            pen.fillStyle = tint(
              paint.faces[axis * 2 + (side > 0 ? 0 : 1)],
              lit,
            );
            shape(0.435, 0.07);
            pen.fill();
          } else if (!heart && fine && (pop > 0.02 || partly)) {
            pen.fillStyle = tint(paint.dot, lit);
            for (const i of [-0.25, 0, 0.25])
              for (const j of [-0.25, 0, 0.25]) {
                const [x, y] = on(i, j);
                pen.fillRect(x - 1, y - 1, 2, 2);
              }
          }
        }
      }
    }
  }

  /* ---------- where it is ----------
     hid: up under the last sheet. road: the floor is the bottom of the screen.
     home: the floor is the line at the top of the contact section. */
  const PITCH = 0.36;
  const DEEP = (HALF * Math.cos(PITCH) + 2.05 * Math.sin(PITCH)) * 1.17; // from its middle to the floor, as it looks
  const pop = new Spring(0, 190, 11);
  let state = "hid";
  let base = 0; // where the bottom of the screen is
  let floor = 0;
  let s = 24;
  let lastY = scrollY;
  let carry = 0;
  let since = 9;
  let told = false;
  let placed = false;
  let played = 0;
  let read = 0; // how long the whole heading has been there to read

  function tick(dt, fresh) {
    const W = spot(ride).width;
    if (state !== "home") base = spot(flyer).bottom;
    const edge = spot(sheets).bottom;
    const P = spot(perch);
    const size = clamp(W * 0.058, 22, 36);
    if (size !== s) {
      body.at[0] *= s / size;
      s = size;
    }
    wide = W / s;
    const lost = Math.abs(scrollY - lastY);
    lastY = scrollY;
    const seat = (P.left + P.width / 2) / s;

    /* how far along */
    // It waits until the whole heading has been on the screen for a moment.
    const said = spot(heading).bottom;
    const below = said - edge;
    read = edge > base * 0.96 ? 0 : said <= base ? read + dt : read;
    const out = Math.max(base * 0.2, base * 0.84 - below);
    const far = P.bottom - edge + out - base;
    const p = clamp(1 - (P.bottom - base) / Math.max(1, far));
    // On a phone it keeps to the right, away from most of the words.
    const slim = W <= 720;
    const swing = Math.min(W * (slim ? 0.09 : 0.2), 230) / s;
    const middle = wide * (slim ? 0.76 : 0.66);
    const track = mix(
      middle + swing * Math.cos(p * 8.6),
      seat,
      smooth(part(p, 0.74, 1)),
    );

    /* which floor it's on */
    const was = state;
    if (edge > base * 0.96) state = "hid";
    else if (P.bottom <= base) state = "home";
    else if (state !== "hid" || (edge < out && read > 0.4)) state = "road";
    const jumped = was === "hid" && fresh && edge < 0; // somebody jumped down the page
    if (state === "hid" || (!placed && !jumped)) {
      const x = middle + swing; // under the corner that lifts
      const y = (base - Sheets.lip(x * s)) / s / Math.cos(PITCH) + 3.4;
      Object.assign(body, {
        at: [x, clamp(y, HALF, base / s + 4), 0],
        v: [2, 0, 0],
        w: [1.6, 0.6, -5],
        down: 1,
        still: 0,
        asleep: false,
      });
      queue.length = gone = 0;
      partly = null;
      if (was !== "hid" || mixed.length !== PLAN.length) again();
    } else if (jumped) {
      rest(state === "home" ? seat : track);
      again();
      while (
        mixed.length > (state === "home" ? 0 : Math.ceil(PLAN.length * (1 - p)))
      ) {
        const [a, l, w] = mixed.pop();
        apply([a, l, -w]);
      }
    }
    placed = true;
    if ((state === "home") !== (was === "home")) {
      flyer.classList.toggle("home", state === "home");
      flyer.style.top = "";
      // The line comes up under it and carries it along.
      if (!body.asleep || state === "home") {
        const d = ((base - P.bottom) / s) * (state === "home" ? -1 : 1);
        if (!body.asleep) body.at[1] = Math.max(HALF, body.at[1] + d);
      }
      told = false;
      carry = 1e4;
    }
    floor = state === "home" ? P.bottom : base;
    if (state === "home") {
      // Checked every time, because the line moves if the words above it do.
      const top = `${(P.bottom - spot(ride).top).toFixed(1)}px`;
      if (flyer.style.top !== top) flyer.style.top = top;
    }

    /* what each bounce does */
    const want =
      state === "home" ? 0 : Math.max(1, Math.round(PLAN.length * (1 - p)));
    since += dt;
    const hit = (hard) => {
      if (since < 0.11) return;
      since = 0;
      pop.v += Math.min(1.3, hard * 0.03);
      const over = mixed.length - want;
      if (state === "home") {
        if (played > 0) (played--, mix1());
        else unmix(mixed.length);
      } else if (over > 0) unmix(1 + Math.floor(over / 3));
      else mix1();
    };

    /* scrolling knocks it along */
    if (state !== "hid") {
      carry += lost;
      const ready = body.down < 0.05 && Math.abs(body.v[1]) < 5;
      const off = Math.abs(body.at[0] - seat);
      if (state === "road" && ready && carry > base * 0.1) {
        carry = 0;
        knock(clamp(1.5 + Math.abs(pace) * 1.5, 1.5, 4.6), track);
      } else if (
        state === "home" &&
        ready &&
        (carry > 9e3 || (off > 0.5 && body.still > 0.05))
      ) {
        carry = 0;
        knock(off > 4 ? 3.4 : 2.2, seat, 0.97);
      }
      if (state === "home" && P.bottom < base * 0.3 && !body.asleep && !told)
        rest(seat);
      if (!body.asleep) {
        const n = Math.max(1, Math.ceil(dt / 0.0035));
        for (let i = 0; i < n; i++) step(dt / n, hit);
        body.m = square(body.m);
        const busy = Math.hypot(...body.v) + Math.hypot(...body.w);
        body.still = body.down < 0.05 && busy < 1.6 ? body.still + dt : 0;
        if (body.still > 0.02) {
          // Nearly there: it sits down flat.
          const k = 1 - Math.exp(-dt * 9);
          const tidy = level(body.m);
          body.m = times(spun(tidy.map((t) => t * k)), body.m);
          body.at[1] = mix(body.at[1], HALF, k);
          body.at[2] = mix(body.at[2], 0, k);
          if (state === "home" && off < 1)
            body.at[0] = mix(body.at[0], seat, k);
          if (body.still > 0.5) {
            body.asleep = true;
            body.v = [0, 0, 0];
            body.w = [0, 0, 0];
          }
        }
      }
      if (state === "home") {
        if (body.asleep && mixed.length) (unmix(mixed.length), (played = 0));
        if (!told && body.down < 0.05 && off < 0.9) {
          told = true;
        }
      }
    }
    if (body.asleep) grip.dataset.rest = "";
    else delete grip.dataset.rest;
    const busy = [layers(dt), pop.tick(dt)].some(Boolean);
    show(!body.asleep || busy || fresh);
    if (state === "hid") return read > 0 && read <= 0.4;
    return !body.asleep || busy;
  }
  // Back to the start, all mixed up.
  function again() {
    while (mixed.length) {
      const [a, l, w] = mixed.pop();
      apply([a, l, -w]);
    }
    for (const move of PLAN) {
      mixed.push(move);
      apply(move);
    }
  }

  let room = 0;
  let drawn = null; // the colors it was last drawn in, if it hasn't moved since
  function show(moved = true) {
    const [X, Y, Z] = body.at;
    const x = X * s;
    const y = -((Y - HALF) * Math.cos(PITCH) + DEEP - Z * Math.sin(PITCH)) * s;
    const seen =
      floor + y > -s * 5 &&
      floor + y < innerHeight + s * 5 &&
      (state !== "hid" || spot(sheets).bottom < innerHeight);
    flyer.style.visibility = seen ? "" : "hidden";
    if (!seen) return;
    const big = Math.ceil(s * 7.4);
    if (big !== room) {
      room = big;
      drawn = null;
      K = Math.min(devicePixelRatio || 1, 2);
      node.width = node.height = Math.round(room * K);
      node.style.width = node.style.height = `${room}px`;
      grip.style.width = grip.style.height = `${(s * 4.6).toFixed(1)}px`;
      shade.style.width = `${s * 7}px`;
      shade.style.height = `${s * 2.2}px`;
    }
    const to = (w, h = w) =>
      `translate3d(${(x - w / 2).toFixed(2)}px, ${(y - h / 2).toFixed(2)}px, 0)`;
    node.style.transform = to(room);
    grip.style.transform = to(s * 4.6);
    // The shadow stays on the floor, wider and fainter the higher the cube is.
    const high = clamp((Y - HALF) / 11);
    shade.style.opacity = state === "hid" ? 0 : ((1 - high) ** 1.6).toFixed(3);
    shade.style.transform = `translate3d(${(x - s * 3.5).toFixed(2)}px, ${(-s * 1.95).toFixed(2)}px, 0) scale(${mix(0.8, 1.25, high).toFixed(3)})`;
    if (!moved && paint && drawn === paint) return;
    render(times(spun([PITCH, 0, 0]), body.m), s, Math.max(-0.03, pop.at));
    drawn = moved ? null : paint;
  }

  /* ---------- hands ---------- */
  if (!pen) flyer.remove();
  else {
    if (Hand.still) {
      again();
      while (mixed.length) {
        const [a, l, w] = mixed.pop();
        apply([a, l, -w]);
      }
      fit(ride, () =>
        requestAnimationFrame(() => {
          const P = spot(perch);
          state = "home";
          s = clamp(innerWidth * 0.058, 22, 36);
          floor = 0;
          flyer.classList.add("home");
          flyer.style.top = `${P.bottom - spot(ride).top}px`;
          rest((P.left + P.width / 2) / s);
          show();
        }),
      );
    } else {
      scene(ride, tick);
      new ResizeObserver(wake).observe(ride); // its line may have moved
    }
    const nudge = hint(grip, () => body.asleep && knock(0.9, body.at[0]));
    // Up it goes, away from the finger.
    const jump = (way, hard = 1) => {
      nudge.used();
      if (state === "hid" || Hand.still) return;
      if (state === "home") played = 1;
      const x = clamp(body.at[0] + way * mix(3, 9, hard), 3, wide - 3);
      knock(
        mix(3.2, 6.4, hard),
        state === "home" ? clamp(x, body.at[0] - 3, body.at[0] + 3) : x,
        0.8,
      );
      since = 0;
      wake();
    };
    // Up and down still scrolls the page.
    grip.onpointerdown = (event) => {
      if (event.button || Hand.still) return;
      grip.setPointerCapture(event.pointerId);
      const [x, y, time] = [event.clientX, event.clientY, event.timeStamp];
      const r = grip.getBoundingClientRect();
      const side = (r.left + r.width / 2 - x) / (r.width / 2);
      grip.onpointerup = grip.onpointercancel = (e) => {
        grip.onpointerup = grip.onpointercancel = null;
        if (e.type === "pointercancel") return;
        const dx = e.clientX - x;
        // A swipe throws it that way. A tap sends it away from where you hit it.
        if (Math.abs(dx) > 14)
          jump(
            Math.sign(dx),
            clamp((Math.abs(dx) / Math.max(30, e.timeStamp - time)) * 0.9),
          );
        else if (Math.abs(e.clientY - y) < 14)
          jump(
            Math.abs(side) < 0.12
              ? Math.random() < 0.5
                ? -1
                : 1
              : Math.sign(side),
            mix(0.45, 0.8, Math.abs(clamp(side, -1, 1))),
          );
      };
    };
    grip.onclick = (event) =>
      event.detail === 0 && jump(Math.random() < 0.5 ? -1 : 1, 0.6);
    grip.onkeydown = ({ key }) => {
      const way = { ArrowLeft: -1, ArrowRight: 1 }[key];
      if (way) jump(way, 0.7);
    };
  }
}
