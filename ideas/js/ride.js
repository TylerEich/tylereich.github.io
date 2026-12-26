"use strict";
/* ---------- the cube ----------
   27 little paper boxes. It's mixed up with real turns, and scrolling takes
   them back one at a time. Then it hops down the page from line to line.
   Swipe it and it gets mixed up again. Tap it and it pops apart. */
{
  const ride = $("#ride");
  const details = $("#details");
  const desk = $(".desk", details);
  const seat = $(".seat", desk);
  const perches = $$(".perch", ride);
  const flyer = $(".flyer", desk);
  const node = $("canvas", flyer);
  const grip = $("#cube");
  const cares = $$(".care li");
  const pen = node.getContext?.("2d");

  /* ---------- the puzzle ---------- */
  const PLAN = [[0, 1, 1], [1, 1, -1], [2, 1, 1], [0, -1, -1], [1, -1, 1], [2, -1, -1], [1, 1, 1], [0, 1, -1], [2, 1, 1], [1, -1, -1], [0, -1, 1], [2, 1, -1], [1, 1, 1], [0, 1, 1], [2, -1, 1]];
  const PLANE = [[1, 2], [2, 0], [0, 1]];
  const turn = (p, axis, a) => {
    const [i, j] = PLANE[axis];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out = [p[0], p[1], p[2]];
    out[i] = p[i] * c - p[j] * s;
    out[j] = p[i] * s + p[j] * c;
    return out;
  };
  const boxes = [];
  for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) boxes.push({ at: [x, y, z], home: [x, y, z], up: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
  function apply([axis, layer, way]) {
    for (const b of boxes) {
      if (b.at[axis] !== layer) continue;
      b.at = turn(b.at, axis, (way * Math.PI) / 2).map(Math.round);
      b.up = b.up.map((u) => turn(u, axis, (way * Math.PI) / 2).map(Math.round));
    }
  }
  const done = []; // every turn it is away from solved
  let left = PLAN.length; // how much of the plan is still to be undone
  let extra = []; // turns somebody added by hand
  let more = 0; // how many of those are in
  let moreTo = 0;
  let partly = null; // the turn that's under way, and how far
  function settle() {
    const e = Math.floor(more + 1e-6);
    const k = Math.floor(left + 1e-6);
    const want = extra.length ? [...PLAN.slice(0, Math.round(left)), ...extra.slice(0, e)] : PLAN.slice(0, k);
    let same = 0;
    while (same < done.length && same < want.length && done[same] === want[same]) same++;
    while (done.length > same) {
      const [a, l, w] = done.pop();
      apply([a, l, -w]);
    }
    while (done.length < want.length) {
      const next = want[done.length];
      done.push(next);
      apply(next);
    }
    const [move, t] = extra.length ? [extra[e], more - e] : [PLAN[k], left - k];
    partly = move && t > 0.001 ? { axis: move[0], layer: move[1], angle: (move[2] * Math.PI * smooth(clamp(t))) / 2 } : null;
  }
  function mixUp() {
    if (extra.length - more > 3 || extra.length > 23) return;
    const last = extra.at(-1) || PLAN[Math.round(left) - 1] || [];
    let axis = Math.floor(Math.random() * 3);
    const layer = Math.random() < 0.5 ? 1 : -1;
    if (axis === last[0]) axis = (axis + 1) % 3;
    extra.push([axis, layer, Math.random() < 0.5 ? 1 : -1]);
    moreTo = extra.length;
    wake();
  }

  /* ---------- turning in space ---------- */
  const times = (a, b) => [0, 1, 2].map((r) => [0, 1, 2].map((c) => a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c]));
  const put = (m, p) => [m[0][0] * p[0] + m[0][1] * p[1] + m[0][2] * p[2], m[1][0] * p[0] + m[1][1] * p[1] + m[1][2] * p[2], m[2][0] * p[0] + m[2][1] * p[1] + m[2][2] * p[2]];
  const about = (x, y, z, a) => {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const t = 1 - c;
    return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
  };
  // What a hand has done to it, as a quaternion. It eases back to nothing.
  let held = [1, 0, 0, 0];
  const twist = (x, y, z) => {
    const a = Math.hypot(x, y, z);
    if (a < 1e-6) return;
    const s = Math.sin(a / 2) / a;
    const [w1, x1, y1, z1] = [Math.cos(a / 2), x * s, y * s, z * s];
    const [w2, x2, y2, z2] = held;
    held = [w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2, w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2];
  };
  function ease(by) {
    if (held[0] < 0) held = held.map((n) => -n);
    const a = Math.acos(clamp(held[0], -1, 1));
    if (a < 0.002) return void (held = [1, 0, 0, 0]);
    const s = Math.sin(a * by) / Math.sin(a);
    held = [Math.cos(a * by), held[1] * s, held[2] * s, held[3] * s];
  }
  const handled = () => {
    const a = 2 * Math.acos(clamp(held[0], -1, 1));
    const l = Math.hypot(held[1], held[2], held[3]);
    return l < 1e-6 ? about(0, 1, 0, 0) : about(held[1] / l, held[2] / l, held[3] / l, a);
  };
  // Each hop is half a turn, so it always lands flat.
  const HOPS = [[1, 0, 0], [0, 0, -1], [1, 0, 0], [0, 0, -1]];
  function tumble(h) {
    let m = about(0, 1, 0, 0);
    for (let i = 0; i < perches.length && h > i; i++) {
      const f = clamp(h - i);
      m = times(about(...HOPS[i % 4], Math.PI * mix(f, smooth(f), 0.5)), m);
    }
    return m;
  }

  /* ---------- drawing it ---------- */
  const EYE = 13;
  const LIGHT = [-0.36, 0.78, 0.51];
  const FACES = ["--c-right", "--c-left", "--c-top", "--c-bottom", "--c-front", "--c-back"];
  const rgb = (color) => color.match(/[\d.]+/g).slice(0, 3).map(Number);
  const tint = ([r, g, b], k) => `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`;
  let paint = null;
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => ((paint = null), wake()));
  let K = 2;
  let room = 0;
  let before = 0;
  function render(m, s, pop, ground) {
    paint ??= { faces: FACES.map((n) => rgb(token(n))), edge: rgb(token("--c-edge")), dot: rgb(token("--c-dot")) };
    const reach = Math.min(room / 2, s * (4 + 4.5 * Math.max(0, pop)) + 40);
    pen.setTransform(K, 0, 0, K, (room / 2) * K, (room / 2) * K);
    const wide = Math.max(reach, before);
    pen.clearRect(-wide, -wide, wide * 2, wide * 2);
    before = reach;
    if (ground) {
      // The shadow under it, darker the closer it is.
      const { y, near, w } = ground;
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(0,0,0,${0.34 * near})`);
      g.addColorStop(0.55, `rgba(0,0,0,${0.2 * near})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      pen.save();
      pen.translate(0, y);
      pen.scale(w, w * 0.22);
      pen.fillStyle = g;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    }
    // Where we're looking from, in the cube's own terms, to know what covers what.
    const eye = [m[2][0] * EYE, m[2][1] * EYE, m[2][2] * EYE];
    const far = (b) => {
      const q = b.at.map((v) => v * (1 + pop));
      return Math.hypot(q[0] - eye[0], q[1] - eye[1], q[2] - eye[2]);
    };
    const slab = (b) => {
      if (!partly) return 0;
      const mine = b.at[partly.axis] === partly.layer;
      const front = eye[partly.axis] * partly.layer > 0.5;
      return mine === front ? 1 : 0;
    };
    const order = boxes.map((b) => [slab(b), far(b), b]).sort((p, q) => p[0] - q[0] || q[1] - p[1]);
    const view = (p) => {
      const q = put(m, p);
      const k = (EYE / (EYE - q[2])) * s;
      return [q[0] * k, -q[1] * k];
    };
    const fine = s > 26;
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
          const on = (i, j) => view(spin(mid.map((c, d) => c + n[d] * 0.49 + u[d] * i + v[d] * j)));
          const lit = 0.7 + 0.36 * Math.max(0, N[0] * LIGHT[0] + N[1] * LIGHT[1] + N[2] * LIGHT[2]) + 0.05 * N[2];
          const shape = (h, r) => {
            pen.beginPath();
            const c = [[h, h], [-h, h], [-h, -h], [h, -h]];
            c.forEach(([i, j], q) => {
              const [pi, pj] = c[(q + 3) % 4];
              const [ni, nj] = c[(q + 1) % 4];
              const a = on(i + Math.sign(pi - i) * r, j + Math.sign(pj - j) * r);
              const z = on(i + Math.sign(ni - i) * r, j + Math.sign(nj - j) * r);
              pen[q ? "lineTo" : "moveTo"](a[0], a[1]);
              pen.quadraticCurveTo(...on(i, j), z[0], z[1]);
            });
            pen.closePath();
          };
          const outside = b.home[axis] === side;
          pen.fillStyle = heart ? tint(paint.faces[2], lit) : tint(paint.edge, outside ? lit : lit * 0.93);
          shape(0.49, 0.07);
          pen.fill();
          if (outside && !heart) {
            pen.fillStyle = tint(paint.faces[axis * 2 + (side > 0 ? 0 : 1)], lit);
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

  /* ---------- where it is ---------- */
  const hop = new Spring(0, 150, 24);
  const pop = new Spring(0, 150, 8.5);
  const rock = new Spring(0, 260, 11);
  const drift = new Spring(0, 60, 9);
  let grabbed = false;
  let spin = [0, 0]; // how fast it was let go
  let turned = 0;
  let idle = 9;
  let lastY = scrollY;
  let landed = 0;
  const pitchFar = 0.44;
  const pitchNear = 0.34;
  const TILT = [0.42, 0.86, 0.29];

  function tick(dt) {
    const D = desk.getBoundingClientRect();
    const A = details.getBoundingClientRect();
    const vh = innerHeight;
    const lost = Math.abs(scrollY - lastY);
    lastY = scrollY;
    idle = lost > 0.5 ? 0 : idle + dt;

    /* how far along */
    const p = clamp(-A.top / Math.max(1, A.height - D.height));
    const solving = part(p, 0.2, 0.93);
    const start = -A.top - (A.height - D.height); // since the desk let go
    let to = 0;
    const R = perches.map((n) => n.getBoundingClientRect());
    R.forEach((r, i) => {
      to += i ? part(vh - r.bottom, vh * 0.05, vh * 0.34) : part(start, 0, r.bottom - D.top - vh * 0.66);
    });
    hop.to = to;
    let moving = hop.tick(dt);
    const h = clamp(hop.at, 0, perches.length);

    /* the puzzle */
    if (extra.length) {
      // Scrolling on takes these back first. It has to be solved when it lands.
      if (lost > 0.5 && !grabbed) moreTo = Math.max(0, moreTo - lost / 34);
      if (h > perches.length - 0.75 && lost > 0.5) moreTo = 0;
      const goal = idle > 0.16 ? Math.round(moreTo) : moreTo;
      more += clamp(goal - more, -13 * dt, 8.5 * dt);
      if (moreTo < extra.length) extra.length = Math.max(Math.ceil(more), Math.ceil(moreTo));
      if (!extra.length) more = moreTo = 0;
      moving = moving || Math.abs(goal - more) > 1e-4;
    } else {
      const want = PLAN.length * (1 - solving);
      const goal = idle > 0.16 ? Math.round(want) : want;
      left += clamp((goal - left) * (1 - Math.exp(-dt * 13)), -15 * dt, 15 * dt);
      if (Math.abs(goal - left) < 0.004) left = goal;
      else moving = true;
    }
    if (idle < 0.2) moving = true;
    settle();
    cares.forEach((li, i) => li.classList.toggle("on", solving >= (i + 0.9) / cares.length));

    /* a hand on it */
    if (!grabbed) {
      const speed = Math.hypot(...spin);
      if (speed > 0.05) {
        twist(spin[1] * dt, spin[0] * dt, 0);
        turned += speed * dt;
        if (speed > 5 && turned > 1.1) (turned = 0), mixUp();
        spin = spin.map((n) => n * Math.exp(-1.9 * dt));
        moving = true;
      } else {
        spin = [0, 0];
        if (held[0] < 0.99999 && (idle < 0.5 || quiet > 1.6)) {
          ease(Math.exp(-dt * 3.4));
          moving = true;
        }
      }
      quiet += dt;
      if (held[0] < 0.99999) moving = true;
    }
    moving = [pop.tick(dt), rock.tick(dt)].some(Boolean) || moving;
    drift.to = clamp(pace * -16, -34, 34);
    moving = drift.tick(dt) || moving;

    /* the place */
    const S = seat.getBoundingClientRect();
    const spots = [{ x: S.left + S.width / 2 - D.left, y: S.top + S.height / 2 - D.top, s: Math.min(S.width * 0.96, S.height) / 5.1, float: 1 }];
    R.forEach((r) => {
      const s = r.width / 4.3;
      spots.push({ x: r.left + r.width / 2 - D.left, y: r.bottom - D.top - s * (1.5 * Math.cos(pitchNear) + 2.05 * Math.sin(pitchNear)) * 1.1 + 5, s, float: 0 });
    });
    const i = Math.min(Math.floor(h), spots.length - 2);
    const f = h - i;
    const [a, b] = [spots[i], spots[i + 1]];
    const s = mix(a.s, b.s, smooth(clamp(f * (i ? 1.2 : 2))));
    const float = mix(a.float, b.float, smooth(f));
    const up = (i ? b.s * 3.4 : 0) * 4 * f * (1 - f);
    const x = mix(a.x, b.x, smooth(clamp(f * (i ? 1 : 2)))); // out of the way of the words first
    const y = mix(a.y, b.y, mix(f, f * f, i ? 0.6 : 0.4)) - up + drift.at * float;

    const now = Math.round(h * 1000) / 1000;
    if (now >= 0.985 * Math.ceil(landed + 0.02) && Math.floor(now + 0.015) > landed) {
      landed = Math.floor(now + 0.015);
      rock.v += 2.6;
      if (landed === perches.length) ride.dispatchEvent(new Event("landed"));
    } else if (now < landed - 0.3) landed = Math.floor(now);

    const seen = D.top + y > -s * 6 && D.top + y < vh + s * 6;
    flyer.style.visibility = seen ? "" : "hidden";
    if (!seen) return moving;
    const big = Math.ceil(spots[0].s * 4.4 * 1.72);
    if (big !== room) {
      room = big;
      K = Math.min(devicePixelRatio || 1, 2);
      node.width = node.height = Math.round(room * K);
      flyer.style.width = flyer.style.height = `${room}px`;
      before = room;
    }
    flyer.style.transform = `translate3d(${(x - room / 2).toFixed(2)}px, ${(y - room / 2).toFixed(2)}px, 0)`;
    grip.style.width = grip.style.height = `${(s * 4.4).toFixed(1)}px`;
    const yaw = -0.62;
    const pitch = mix(pitchFar, pitchNear, smooth(clamp(h)));
    let m = times(about(1, 0, 0, pitch), about(0, 1, 0, yaw));
    m = times(m, tumble(h));
    // While it's being solved it slowly goes once around.
    m = times(m, about(...TILT, Math.PI * 2 * smooth(part(p, 0.12, 0.97))));
    m = times(handled(), times(about(0, 0, 1, rock.at * 0.09), m));
    // The shadow lies on whichever line it's closer to.
    const under = i && f < 0.5 ? a : b;
    const high = clamp(Math.abs(under.y - y) / (b.s * 4));
    render(m, s, Math.max(-0.05, pop.at), float > 0.5 ? { y: s * 2.75 - drift.at * 0.6, near: 0.36 * smooth(clamp(float * 2 - 1)), w: s * 2 } : { y: under.y - y + under.s * 1.85, near: 1 - high, w: s * mix(2.3, 3, high) });
    grip.dataset.rest = "";
    return moving;
  }

  /* ---------- hands ---------- */
  let quiet = 9;
  if (!pen) flyer.remove();
  else {
    if (Hand.still) {
      left = 0;
      const once = () => tick(0.016);
      fit(ride, () => requestAnimationFrame(once));
      cares.forEach((li) => li.classList.add("on"));
    } else scene(ride, tick);
    const nudge = hint(grip, () => (pop.v += 2.2));
    const burst = () => {
      nudge.used();
      pop.v += 9.5;
      wake();
    };
    // Sideways swipes turn it. Up and down still scrolls the page.
    grip.onpointerdown = (event) => {
      if (event.button || Hand.still) return;
      grip.setPointerCapture(event.pointerId);
      grabbed = true;
      spin = [0, 0];
      let [x, y, time] = [event.clientX, event.clientY, event.timeStamp];
      const from = [x, y];
      let far = 0;
      let shaken = 0;
      let way = 0;
      let v = [0, 0];
      grip.onpointermove = (e) => {
        const [dx, dy] = [e.clientX - x, e.clientY - y];
        const dt = Math.max(1, e.timeStamp - time);
        far = Math.max(far, Math.hypot(e.clientX - from[0], e.clientY - from[1]));
        if (far < 6) return;
        [x, y, time] = [e.clientX, e.clientY, e.timeStamp];
        nudge.used();
        twist(dy * 0.0105, dx * 0.0105, 0);
        v = [mix(v[0], (dx / dt) * 10.5, 0.4), mix(v[1], (dy / dt) * 10.5, 0.4)];
        // Going back and forth, or going fast, mixes it up.
        const fast = Math.hypot(dx, dy) / dt;
        if (fast > 0.45) shaken += Math.hypot(dx, dy);
        const now = Math.sign(dx);
        if (now && Math.abs(dx) > 2) {
          if (way && now !== way && shaken > 24) (shaken = 0), mixUp();
          way = now;
        }
        if (shaken > 105) (shaken = 0), mixUp();
        wake();
      };
      grip.onpointerup = grip.onpointercancel = (e) => {
        grip.onpointermove = grip.onpointerup = grip.onpointercancel = null;
        grabbed = false;
        quiet = 0;
        if (e.type === "pointerup" && far < 6) burst();
        else if (e.type === "pointerup" && e.timeStamp - time < 80) spin = v.map((n) => clamp(n, -22, 22));
        wake();
      };
    };
    grip.onclick = (event) => event.detail === 0 && !Hand.still && burst();
    grip.onkeydown = ({ key }) => {
      const way = { ArrowLeft: -1, ArrowRight: 1 }[key];
      if (!way || Hand.still) return;
      nudge.used();
      spin = [way * 9, 0];
      quiet = 0;
      mixUp();
    };
  }
}
