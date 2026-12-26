"use strict";
/* ---------- the cube ----------
   27 little boxes with a real body: weight, spin, eight corners and a floor.
   There are a few spots on the page where it can sit. It drops onto the first
   one, and when the next one comes up it tips off the edge and tumbles down to
   it, a little closer to solved each time. If you scroll back up past it, it's
   gone, and it drops in from the top again on your way down.
   Tap it and it jumps. */
{
  const ride = $("#ride");
  const heading = $("#details h2");
  const perches = $$(".perch", ride);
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
    gone += (dt / 0.32) * (1 + (queue.length - 1) * 0.7);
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
        (-(1 + (v[1] < -9 ? 0.26 : 0)) * v[1]) /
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

  /* ---------- the wiring on it ----------
     Each side is one chip with traces running out of it. They only line up when
     it's solved. In a sticker, a is out from the middle and b is across. */
  const E = 0.435;
  const CHIP = [
    [-0.26, -0.26, 0.26, -0.26, 0.26, 0.26, -0.26, 0.26, -0.26, -0.26],
    ...[-0.16, 0, 0.16].flatMap((b) => [
      [0.26, b, E, b],
      [-0.26, b, -E, b],
      [b, 0.26, b, E],
      [b, -0.26, b, -E],
    ]),
  ];
  const EDGE = [
    [-E, 0, 0.12, 0],
    [-E, -0.16, -0.2, -0.16, 0.02, -0.38, 0.02, -E],
    [-E, 0.16, -0.06, 0.16, 0.16, 0.38, 0.16, E],
  ];
  const CORNER = [
    [-E, 0.16, -0.16, 0.16, 0.1, -0.1],
    [0.16, -E, 0.16, -0.3, 0.3, -0.16, 0.3, 0.12],
    [0.02, -E, 0.02, -0.28, -0.12, -0.14],
  ];
  const VIAS = {
    edge: [[0.12, 0]],
    corner: [
      [0.1, -0.1],
      [0.3, 0.12],
      [-0.12, -0.14],
    ],
  };
  // The traces for the sticker at (i, j) on its side.
  const wires = {};
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++) {
      const lay = (list, to) =>
        list.map((l) => {
          const out = [];
          for (let k = 0; k < l.length; k += 2) out.push(to(l[k], l[k + 1]));
          return out;
        });
      const edge = !i !== !j;
      const to =
        !i && !j
          ? (a, b) => [a, b]
          : edge
            ? i
              ? (a, b) => [a * i, b * i]
              : (a, b) => [-b * j, a * j]
            : (a, b) => [a * i, b * j];
      wires[`${i}${j}`] = {
        lines: lay(!i && !j ? CHIP : edge ? EDGE : CORNER, to),
        vias:
          !i && !j ? [] : (edge ? VIAS.edge : VIAS.corner).map((v) => to(...v)),
      };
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
    const fine = s > 24;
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
            const base = paint.faces[axis * 2 + (side > 0 ? 0 : 1)];
            const pale = base[0] + base[1] + base[2] > 380;
            const ink = tint(base, lit * (pale ? 0.84 : 1.42));
            const { lines, vias } =
              wires[`${b.home[(axis + 1) % 3]}${b.home[(axis + 2) % 3]}`];
            pen.strokeStyle = pen.fillStyle = ink;
            pen.lineWidth = s * 0.042;
            pen.beginPath();
            for (const l of lines)
              l.forEach(([i, j], q) =>
                pen[q ? "lineTo" : "moveTo"](...on(i, j)),
              );
            pen.stroke();
            pen.beginPath();
            for (const [i, j] of vias) {
              const [x, y] = on(i, j);
              pen.moveTo(x + s * 0.06, y);
              pen.arc(x, y, s * 0.06, 0, 7);
            }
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
     `on` is the spot it's sitting on or falling to. Its floor is the bottom of
     that spot, so it scrolls with the page like anything else. */
  const PITCH = 0.36;
  const FLAT = Math.cos(PITCH);
  const DEEP = (HALF * FLAT + 2.05 * Math.sin(PITCH)) * 1.17; // from its middle to the floor, as it looks
  const LEFT = [PLAN.length, 6, 0]; // how far from solved it is on each spot
  const SIZE = [1, 1, 1.3];
  const pop = new Spring(0, 190, 11);
  const grow = new Spring(1, 90, 17);
  let on = -1;
  let tip = null; // going over the edge
  let floor = 0; // from the top of the section
  let s = 20;
  let lastY = scrollY;
  let since = 9;
  let played = 0;
  let read = 0; // how long the whole heading has been there to read
  let first = true;

  const unitOf = (W) => clamp(W * 0.052, 19, 27);
  const seat = (i) => {
    const r = spot(perches[i]);
    return (r.left + r.width / 2) / s;
  };
  const shelf = (i) => spot(perches[i]).bottom - spot(ride).top;
  // Turns it back until it's this far from solved.
  function setTo(left) {
    queue.length = gone = 0;
    partly = null;
    again();
    while (mixed.length > left) {
      const [a, l, w] = mixed.pop();
      apply([a, l, -w]);
    }
  }
  // Already falling: works out how to come down flat at x.
  function aim(x, neat = 0.94) {
    const b = body;
    const up = b.v[1];
    const air = Math.max(
      0.12,
      (up + Math.sqrt(Math.max(0, up * up + 2 * FALL * (b.at[1] - HALF)))) /
        FALL,
    );
    const go = (x - b.at[0]) / air;
    const way = Math.abs(go) > 0.5 ? Math.sign(go) : tip?.way || 1;
    const over = [
      0,
      0,
      (-way * Math.PI * Math.max(1, Math.round(air / 0.26))) / 2,
    ];
    const tidy = level(times(spun(over), b.m));
    b.v = [go, up, -b.at[2] / air];
    b.w = over.map(
      (n, i) =>
        ((n + tidy[i]) / air) * neat + (Math.random() - 0.5) * (1 - neat) * 9,
    );
    b.down = 1;
    b.still = 0;
    b.asleep = false;
  }
  // In from the top of the screen, or from under the last sheet.
  function drop(i) {
    const x = seat(i);
    on = i;
    floor = shelf(i);
    tip = null;
    grow.to = grow.at = SIZE[i];
    setTo(i ? Math.max(LEFT[i], 5) : LEFT[0]);
    const roof = Math.max(0, Sheets.lip(x * s));
    const y = (floor + spot(ride).top - roof) / s / FLAT + 3.6;
    Object.assign(body, {
      at: [clamp(x + 1.6, 2.3, wide - 2.3), Math.max(HALF + 2, y), 0],
      // It has to catch up with the page if you're scrolling.
      v: [0, (-Math.max(0, pace) * innerHeight * 0.8) / s / FLAT, 0],
      m: spun([0.7, 0.5, 0.9]),
    });
    aim(x);
    pop.at = pop.v = 0;
  }
  // Over the edge and down to the next one.
  function leave(i) {
    const x = seat(i) - body.at[0];
    const way = Math.abs(x) > 1.5 ? Math.sign(x) : -1;
    tip = { to: i, way, t: 0, m: body.m, x: body.at[0], z: body.at[2] };
    body.asleep = false;
  }
  const EDGE_AT = 2.1; // how far the corner it tips over is from its middle
  function tipping(dt) {
    tip.t += dt / 0.6;
    const t = Math.min(1, tip.t);
    const a = 1.2 * t ** 2.3;
    const spin = (1.2 * 2.3 * t ** 1.3) / 0.6;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    const { way } = tip;
    body.m = times(spun([0, 0, -way * a]), tip.m);
    body.at = [
      tip.x + way * (EDGE_AT - EDGE_AT * c + HALF * n),
      EDGE_AT * n + HALF * c,
      tip.z,
    ];
    if (t < 1) return;
    // Nothing under it now.
    const i = tip.to;
    body.v = [
      0,
      Math.min(3, (EDGE_AT * c - HALF * n) * spin) -
        (Math.max(0, pace) * innerHeight * 0.5) / s / FLAT,
      0,
    ];
    body.at[1] += (shelf(i) - floor) / s / FLAT;
    on = i;
    floor = shelf(i);
    grow.to = SIZE[i];
    aim(seat(i));
    unmix(Math.ceil((mixed.length - LEFT[i]) * 0.6));
    tip = null;
  }

  function tick(dt, fresh) {
    const W = spot(ride).width;
    const size = unitOf(W);
    if (size !== s) {
      body.at[0] *= s / size;
      s = size;
    }
    wide = W / s;
    const top = spot(ride).top;
    const tall = innerHeight;
    const gap = scrollY - lastY;
    lastY = scrollY;

    /* where it should be */
    const said = spot(heading).bottom;
    const lip = Sheets.lip(W * 0.5);
    read = lip < said - 40 && said <= tall ? read + dt : lip >= said ? 0 : read;
    let best = -1;
    perches.forEach((p, i) => {
      const y = spot(p).bottom;
      if (y < tall * 0.86 && y > tall * 0.14 && y > lip + s * 4) best = i;
    });
    if (best === 0 && read < 0.35) best = -1;
    if (on >= 0) {
      const y = shelf(on);
      if (body.asleep && Math.abs(y - floor) > 0.5)
        ((floor = y), (fresh = true));
      else if (!tip) floor = y;
      if (body.asleep) body.at[0] = seat(on);
      // Once its spot is off the screen, it's gone.
      const at = floor + top;
      if (!tip && (at < -8 || at > tall + s * 5)) on = -1;
    }
    if (on < 0) {
      if (best >= 0 && fresh && first) {
        // You came in partway down the page. It's already there.
        on = best;
        floor = shelf(best);
        grow.at = grow.to = SIZE[best];
        setTo(LEFT[best]);
        rest(seat(best));
      } else if (
        best >= 0 &&
        gap >= 0 &&
        pace < 2.4 &&
        (gap > 0 || first || pace > 0)
      )
        drop(best);
    } else if (best > on && !tip && body.down < 0.05 && Math.abs(body.v[1]) < 3)
      leave(best);
    if (best >= 0) first = false;

    /* what each landing does */
    since += dt;
    const hit = (hard) => {
      if (since < 0.11) return;
      since = 0;
      pop.v += Math.min(1.3, hard * 0.03);
      if (hard > 11 && !played) {
        // It lands like something with some give in it, and mostly stays there.
        body.v[0] *= 0.12;
        body.w = body.w.map((n) => n * 0.42);
      }
      const over = mixed.length - LEFT[on];
      if (played > 0) (played--, mix1());
      else if (over > 0) unmix(over);
    };

    if (on >= 0 && tip) tipping(dt);
    else if (on >= 0 && !body.asleep) {
      const n = Math.max(1, Math.ceil(dt / 0.0035));
      for (let i = 0; i < n; i++) step(dt / n, hit);
      body.m = square(body.m);
      const busy = Math.hypot(...body.v) + Math.hypot(...body.w);
      const off = Math.abs(body.at[0] - seat(on));
      // Once it's down, it leans back toward its spot and never stands on an edge.
      if (since < 2 && body.at[1] < 5) {
        body.v[0] += ((seat(on) - body.at[0]) * 60 - body.v[0] * 5) * dt;
        if (body.down < 0.06) {
          const tidy = level(body.m);
          body.w = body.w.map((n, i) => n + (tidy[i] * 55 - n * 5) * dt);
        }
      }
      body.still = body.down < 0.05 && busy < 1.6 ? body.still + dt : 0;
      if (off > 0.6 && body.still > 0.04) knock(1.2, seat(on), 0.97);
      else if (body.still > 0.02) {
        // Nearly there: it sits down flat.
        const k = 1 - Math.exp(-dt * 9);
        const tidy = level(body.m);
        body.m = times(spun(tidy.map((t) => t * k)), body.m);
        body.at[0] = mix(body.at[0], seat(on), k);
        body.at[1] = mix(body.at[1], HALF, k);
        body.at[2] = mix(body.at[2], 0, k);
        if (body.still > 0.5) {
          body.asleep = true;
          body.v = [0, 0, 0];
          body.w = [0, 0, 0];
        }
      }
    }
    if (on >= 0 && body.asleep && mixed.length > LEFT[on]) {
      played = 0;
      unmix(mixed.length - LEFT[on]);
    }
    if (on >= 0 && body.asleep) grip.dataset.rest = "";
    else delete grip.dataset.rest;
    const busy = [layers(dt), pop.tick(dt), grow.tick(dt)].some(Boolean);
    show(on >= 0 && (!body.asleep || busy || fresh));
    if (on < 0) return read > 0 && read < 0.4;
    return !body.asleep || !!tip || busy;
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
    flyer.style.visibility = on < 0 ? "hidden" : "";
    if (on < 0) return;
    const [X, Y, Z] = body.at;
    const g = s * grow.at;
    const x = X * s;
    const y =
      floor - ((Y - HALF) * FLAT * s + DEEP * g - Z * Math.sin(PITCH) * s);
    const big = Math.ceil(s * 1.3 * 7.4);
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
    grip.style.transform = `${to(s * 4.6)} scale(${grow.at.toFixed(3)})`;
    // The shadow stays on the floor, wider and fainter the higher the cube is.
    const high = clamp((Y - HALF) / 9);
    shade.style.opacity = tip
      ? (1 - tip.t) ** 2
      : ((1 - high) ** 1.8).toFixed(3);
    shade.style.transform = `translate3d(${((tip ? tip.x * s : x) - s * 3.5).toFixed(2)}px, ${(floor - s * 1.1 - g * 0.85).toFixed(2)}px, 0) scale(${(grow.at * mix(0.8, 1.25, high)).toFixed(3)})`;
    if (!moved && paint && drawn === paint) return;
    render(times(spun([PITCH, 0, 0]), body.m), g, Math.max(-0.03, pop.at));
    drawn = moved ? null : paint;
  }

  /* ---------- hands ---------- */
  if (!pen) flyer.remove();
  else {
    if (Hand.still) {
      setTo(0);
      fit(ride, () =>
        requestAnimationFrame(() => {
          s = unitOf(innerWidth);
          on = perches.length - 1;
          floor = shelf(on);
          grow.at = grow.to = SIZE[on];
          rest(seat(on));
          show();
        }),
      );
    } else {
      scene(ride, tick);
      new ResizeObserver(wake).observe(ride); // its spots may have moved
    }
    const nudge = hint(
      grip,
      () => on >= 0 && body.asleep && knock(0.9, body.at[0]),
      1,
    );
    // Up it goes, away from the finger.
    const jump = (way, hard = 1) => {
      nudge.used();
      if (on < 0 || tip || Hand.still) return;
      played = 1;
      knock(
        mix(3.2, 6.4, hard),
        clamp(body.at[0] + way * mix(1.5, 3, hard), 2.6, wide - 2.6),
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
