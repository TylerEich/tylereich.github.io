"use strict";
/* ---------- the cube and the bugs ----------
   A very small game for one thumb: the cube rolls along, a tap makes it hop,
   a second tap in the air makes it hop again. Every bug it clears or lands on
   turns one more tile orange. Everything in it is drawn below, in flat shapes
   and units of three pixels. */
{
  const node = $("#game");
  const pen = node.getContext("2d");
  const said = $("#said");
  const quit = $("#quit");
  const PX = 3;
  const MONO = getComputedStyle(node).getPropertyValue("--mono");
  const S = 17; // the cube: three tiles of five and the lines between
  const RISE = 0.72; // seconds in the air
  let W = 0;
  let H = 0;
  let G = 0; // the ground
  let on = false;
  let clock = 0;
  const flat = () => ({ up: 0, v: 0, turn: 0, spin: 0, to: 0, hops: 0 });
  let cube = flat(); // `air` while it's off the ground, `slab` while it's on one
  let tiles = []; // the side you see: 1 is orange
  let shine = -9; // when a side was solved
  let bugs = [];
  let slabs = []; // the platforms
  let bits = [];
  let next = 0; // how far until something else comes
  let made = 0; // how many things have come so far
  let plain = 0; // and how many since the last platform
  let gone = 0; // how far it has rolled
  let score = 0;
  let scored = -9;
  let sides = 0;
  let flats = 0; // bugs it landed on
  let best = 0;
  let speed = 0;
  let wish = -9; // a tap just before it lands still counts
  let fell = -9;
  let ended = -9;
  const still = Hand.still;
  const X = () => clamp(W * 0.24, 24, 90);
  const high = () => Math.min(40, G - 40);

  /* ---------- drawing ---------- */
  const TAU = Math.PI * 2;
  const oval = (color, x, y, a, b = a, turn = 0) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.ellipse(x, y, a, b, turn, 0, TAU);
    pen.fill();
  };
  // The top half of an oval, flat side down.
  const dome = (color, x, y, a, b) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.ellipse(x, y, a, b, 0, Math.PI, TAU);
    pen.fill();
  };
  const box = (color, x, y, wide, tall, r = 0) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.roundRect(x, y, wide, tall, r);
    pen.fill();
  };
  const line = (width, color, ...points) => {
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.beginPath();
    points.forEach(([x, y], i) => pen[i ? "lineTo" : "moveTo"](x, y));
    pen.stroke();
  };
  const INK = "#0d1119";
  const PLASTIC = "#efece6";
  // Each color with a darker one for its trace, like a chip's.
  const ORANGE = ["#ea5b30", "#c4431c"];
  const BLUE = ["#5b6d95", "#475779"];
  const GREY = ["#a3abbb", "#868fa1"];
  const dull = (i) => (i % 2 ? GREY : BLUE);
  function tile(x, y, size, [color, trace], way) {
    const r = size / 2;
    box(color, x - r, y - r, size, size, size * 0.18);
    pen.save();
    pen.translate(x, y);
    pen.rotate((way * Math.PI) / 2);
    line(
      size * 0.1,
      trace,
      [-r, r * 0.3],
      [-r * 0.3, r * 0.3],
      [r * 0.22, -r * 0.22],
    );
    oval(trace, r * 0.28, -r * 0.28, size * 0.12);
    pen.restore();
  }
  // Its middle, how far it's turned, and how much it's pressed flat.
  function block(x, y, turn, press = 0) {
    const h = S / 2;
    pen.save();
    pen.translate(x, y + h);
    pen.scale(1 + press * 0.7, 1 - press);
    pen.translate(0, -h);
    pen.rotate(turn);
    box(PLASTIC, -h, -h, S, S, 2.2);
    tiles.forEach((right, i) => {
      const [a, b] = [((i % 3) - 1) * 5.35, (((i / 3) | 0) - 1) * 5.35];
      tile(a, b, 4.75, right ? ORANGE : dull(i), i % 4);
    });
    const lit = shine > 0 && on ? clamp(1 - (clock - shine) / 1.1) : 0;
    if (lit) {
      const grow = 1 + (1 - lit) * 7;
      pen.globalAlpha = lit;
      pen.lineWidth = 1.1;
      pen.strokeStyle = ORANGE[0];
      pen.beginPath();
      pen.roundRect(-h - grow, -h - grow, S + grow * 2, S + grow * 2, 3 + grow);
      pen.stroke();
      pen.globalAlpha = 1;
    }
    pen.restore();
  }

  /* ---------- the bugs ----------
     They walk to the left, with their feet at zero. `wide` and `tall` are what
     you can hit, `from` is how many things come before the first one, `own` is
     how much faster it goes than the ground, and `y` is how high it is. */
  const eye = (x, y, r = 1) => {
    oval("#fff", x, y, r);
    oval(INK, x - r * 0.3, y, r * 0.55);
  };
  const feelers = (color, x, y) => {
    line(0.5, color, [x - 0.4, y], [x - 2, y - 2.6]);
    line(0.5, color, [x + 0.4, y], [x + 0.6, y - 3]);
    oval(color, x - 2, y - 2.8, 0.55);
    oval(color, x + 0.6, y - 3.2, 0.55);
  };
  const legs = (color, xs, top, t, width = 0.8) =>
    xs.forEach((x, i) => {
      const step = still && !on ? 0 : Math.sin(t * 16 + i * 2.1);
      line(width, color, [x, top], [x - 0.7 + step * 1.2, -0.3]);
    });
  const KINDS = {
    beetle: {
      wide: 14,
      tall: 8,
      from: 0,
      color: "#4fb87c",
      draw(t) {
        legs("#7f8c94", [5, 8.4, 11.6], -2, t);
        feelers("#7f8c94", 2.6, -5.2);
        oval("#33413f", 2.9, -3.7, 2.5);
        eye(1.9, -4);
        dome(this.color, 8.8, -1.5, 5.4, 7.3);
        line(0.6, "#2c7d53", [8.8, -8.6], [8.8, -1.6]);
        oval("#2c7d53", 6.2, -4, 1);
        oval("#2c7d53", 11.4, -5.4, 1);
        oval("#2c7d53", 11.6, -2.9, 0.8);
      },
    },
    ant: {
      wide: 13,
      tall: 6,
      from: 2,
      own: 9,
      color: "#d9756b",
      draw(t) {
        legs("#a8534b", [5, 6.4, 7.8], -2.6, t * 1.5, 0.6);
        feelers("#a8534b", 2.2, -4.6);
        oval(this.color, 2.6, -3.6, 2);
        oval(this.color, 6.3, -3.2, 1.7, 1.3);
        oval(this.color, 10.4, -3.8, 3, 2.3, -0.15);
        eye(1.9, -3.9, 0.8);
      },
    },
    worm: {
      wide: 22,
      tall: 6,
      from: 4,
      color: "#a9d155",
      draw(t) {
        for (let i = 4; i >= 0; i--) {
          const up = Math.max(0, Math.sin(t * 7 - i * 1.15)) * (i ? 1.6 : 0.4);
          const r = i ? 2.6 : 2.9;
          const [x, y] = [3 + i * 4, -r - up - 0.3];
          oval(i % 2 ? "#86ad39" : this.color, x, y, r);
          if (i) continue;
          feelers("#86ad39", x - 0.2, y - 2.4);
          eye(x - 1, y - 0.3);
        }
      },
    },
    snail: {
      wide: 16,
      tall: 10,
      from: 6,
      own: -5,
      color: "#b79be0",
      draw(t) {
        const s = Math.sin(t * 3) * 0.6;
        box("#d9cdb8", 2 - s, -2.6, 13.4 + s, 2.6, [1.3, 1.3, 0.4, 0.4]);
        box("#d9cdb8", 1.6 - s, -6, 2.8, 5, 1.4);
        for (const x of [1.4, 3.8]) {
          line(0.6, "#d9cdb8", [x + 0.4 - s, -5], [x - 0.3 - s, -8.4]);
          eye(x - 0.3 - s, -8.7, 0.9);
        }
        oval(this.color, 9.8, -6.3, 4.9);
        oval("#8d70bd", 9.8, -6.3, 3.1);
        oval(this.color, 9.8, -6.3, 1.4);
      },
    },
    fly: {
      wide: 12,
      tall: 7,
      from: 8,
      color: "#66acce",
      y: (t) => 34 + Math.sin(t * 5),
      draw(t) {
        const beat = Math.sin(t * 60) * 0.5;
        oval("#dbe6f2", 7, -7 + beat, 1.6, 3.4, 0.5 + beat);
        oval("#b9cbde", 9.4, -6.4 + beat, 1.5, 3.2, 0.95 + beat);
        oval(this.color, 7.2, -3.4, 4.6, 2.3);
        line(0.8, "#417e9d", [7.6, -5.5], [7.6, -1.3]);
        line(0.8, "#417e9d", [9.8, -5], [9.8, -1.8]);
        oval("#33464f", 2.9, -3.7, 2.2);
        eye(2.2, -4, 1.1);
      },
    },
    roly: {
      wide: 11,
      tall: 9,
      from: 10,
      own: 14,
      color: "#8a93a8",
      draw(t) {
        pen.save();
        pen.translate(5.5, -5);
        pen.rotate(-t * 9);
        oval(this.color, 0, 0, 5);
        for (let i = 0; i < 6; i++) {
          const a = (i * TAU) / 6;
          line(
            0.8,
            "#5f687c",
            [Math.cos(a) * 1.6, Math.sin(a) * 1.6],
            [Math.cos(a + 0.35) * 4.8, Math.sin(a + 0.35) * 4.8],
          );
        }
        eye(-0.2, 0, 1.2);
        pen.restore();
      },
    },
    hopper: {
      wide: 15,
      tall: 7,
      from: 12,
      color: "#7ddb6a",
      y: (t) => Math.abs(Math.sin(t * 3.3)) * high() * 0.32,
      draw(t) {
        const up = this.y(t) / (high() * 0.32);
        const kick = mix(0, 3.4, up);
        line(
          1.2,
          "#4da63d",
          [9, -3],
          [12.4, -7.4 + up * 4],
          [13.4 + kick * 0.4, -0.4 + kick * 0.3],
        );
        line(0.7, "#4da63d", [5, -2], [4 - up, -0.3]);
        line(0.7, "#4da63d", [7.4, -2], [6.8 - up, -0.3]);
        feelers("#4da63d", 2.4, -5);
        box(this.color, 2, -4.8, 12, 3.2, [1.6, 1.6, 0.6, 1.6]);
        oval(this.color, 2.9, -4.1, 2.2);
        eye(2.2, -4.5);
      },
    },
    spider: {
      wide: 11,
      tall: 8,
      from: 14,
      color: "#8f7fd6",
      y: (t) => 31 + Math.sin(t * 1.9) * 4,
      draw(t) {
        line(0.4, "#5a6275", [5.5, -7], [5.5, -200]);
        for (const side of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const a = Math.sin(t * 4 + i) * 0.4;
            line(
              0.6,
              "#6656ad",
              [5.5 + side * 2.6, -4.4 + i * 0.9],
              [5.5 + side * 5.2, -6.4 + i * 1.8 + a],
              [5.5 + side * 6, -3.6 + i * 1.9 + a],
            );
          }
        oval(this.color, 5.5, -4, 3.7);
        eye(4.2, -3.6, 1.2);
        eye(6.8, -3.6, 1.2);
      },
    },
    bee: {
      wide: 13,
      tall: 8,
      from: 17,
      color: "#f3c24b",
      y: (t) => high() * (0.42 + Math.sin(t * 2.6) * 0.15),
      draw(t) {
        const beat = Math.sin(t * 60) * 0.5;
        oval("#dbe6f2", 7.4, -8 + beat, 1.9, 3, 0.4 + beat);
        oval("#b9cbde", 9.8, -7.6 + beat, 1.7, 2.8, 0.85 + beat);
        line(0.9, INK, [11.5, -3.8], [13.6, -3.6]);
        oval(this.color, 7.4, -3.9, 4.8, 3.3);
        box("#3a3324", 6, -7, 1.6, 6.2, 0.5);
        box("#3a3324", 9, -6.7, 1.5, 5.6, 0.5);
        feelers("#8a7c55", 2.8, -5.4);
        oval("#3a3324", 3, -4, 2.3);
        eye(2.2, -4.3, 1.1);
      },
    },
  };
  const rise = (b) => (KINDS[b.kind].y ? KINDS[b.kind].y(clock + b.x0) : 0);
  // One it landed on: a flat puddle with crossed-out eyes.
  function splat(wide, t, color) {
    const k = clamp(t / 0.09);
    const mid = wide / 2;
    dome(color, mid, 0, mix(mid, mid + 3.5, k), mix(5, 1.9, k));
    for (const x of [mid - 1.7, mid + 1.7]) {
      line(0.5, INK, [x - 0.6, -1.4], [x + 0.6, -0.3]);
      line(0.5, INK, [x + 0.6, -1.4], [x - 0.6, -0.3]);
    }
  }
  function crawl(b) {
    const kind = KINDS[b.kind];
    pen.save();
    if (b.flat) {
      // One squished in the air drops first.
      const t = clock - b.flat;
      pen.translate(b.x, G - Math.max(0, b.fall - 190 * t * t));
      splat(b.wide, t, kind.color);
    } else {
      pen.translate(b.x, G - rise(b));
      kind.draw(clock + b.x0);
    }
    pen.restore();
  }
  // A platform is a chip with its pins down. It lights up while you're on it.
  function chip(p) {
    const y = G - p.top;
    for (let x = 4; x < p.long - 4; x += 6)
      box("#8b95a9", p.x + x, y + 4.4, 1.6, 3, 0.4);
    box("#2c3547", p.x, y, p.long, 5.2, 1.4);
    box(
      cube.slab === p ? ORANGE[0] : "#5f6c86",
      p.x,
      y,
      p.long,
      1.5,
      [1.4, 1.4, 0, 0],
    );
    oval("#5f6c86", p.x + 4, y + 3.3, 0.7);
  }
  function ground() {
    const far = (gone * 0.3) % 12;
    for (let x = 6 - far; x < W; x += 12)
      for (let y = 6; y < G - 4; y += 12)
        box("#2b303a", x - 0.3, y - 0.3, 0.6, 0.6);
    // The ground is a circuit board, and it lights up under the cube.
    box("#141821", 0, G, W, H - G);
    const under = on && fell < 0 ? X() : -99;
    for (let n = Math.floor(gone / 46) - 1; n * 46 - gone < W; n++) {
      const x = n * 46 - gone;
      const deep = 5 + ((((n * 7) % 3) + 3) % 3) * 4;
      const long = 14 + ((((n * 5) % 4) + 4) % 4) * 7;
      const lit = Math.abs(x + 2 - under) < 16;
      const color = lit ? ORANGE[0] : "#39435a";
      line(
        0.8,
        color,
        [x, G],
        [x, G + deep - 2],
        [x + 2, G + deep],
        [x + long, G + deep],
      );
      oval(color, x + long + 0.8, G + deep, 1.4);
    }
    line(0.8, "#8b95a9", [0, G], [W, G]);
  }

  /* ---------- playing ---------- */
  // How high the middle rides while it tips over its corner.
  const ride = (turn) => {
    const q = Math.PI / 2;
    const a = ((turn % q) + q) % q;
    return (S / Math.SQRT2) * Math.sin(Math.PI / 4 + a);
  };
  function mix9(right) {
    tiles = Array(9).fill(0);
    while (right-- > 0) tiles[(Math.random() * 9) | 0] = 1;
  }
  // Dust from the ground, drops from a bug, or the cube's own nine tiles.
  function scraps(x, y, n, color = "#7d8698") {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.1 + Math.random() * 0.8);
      const v = 16 + Math.random() * 40;
      bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: 0.6 + Math.random() * 0.7,
        color,
        t: 0.3 + Math.random() * 0.35,
      });
    }
  }
  function burst(x, y) {
    const [c, n] = [Math.cos(cube.turn), Math.sin(cube.turn)];
    tiles.forEach((right, i) => {
      const [a, b] = [((i % 3) - 1) * 5.6, (((i / 3) | 0) - 1) * 5.6];
      const way = Math.PI * (1.1 + Math.random() * 0.8);
      const v = 45 + Math.random() * 70;
      bits.push({
        x: x + a * c - b * n,
        y: y + a * n + b * c,
        vx: Math.cos(way) * v,
        vy: Math.sin(way) * v,
        size: 2.6,
        tile: i,
        turn: cube.turn,
        spin: (Math.random() - 0.5) * 16,
        color: right ? ORANGE : dull(i),
        t: 1.7,
      });
    });
  }
  const put = (kind, x, batch = false) =>
    bugs.push({
      kind,
      x,
      batch,
      wide: KINDS[kind].wide,
      x0: Math.random() * 9,
      past: false,
    });
  const any = (list) => list[(Math.random() * list.length) | 0];
  const known = () => Object.keys(KINDS).filter((k) => KINDS[k].from <= made);
  /* One bug at a time, with room to land and hop again before the next. The
     newest kind comes right when it's due. */
  function add(x = W + 4) {
    if (made > 4 && plain > 3 + Math.random() * 4) return batch(x + 10);
    const kinds = known();
    const fresh = kinds.find((k) => KINDS[k].from === made);
    const kind = fresh ?? any(kinds);
    put(kind, x);
    made++;
    plain++;
    next = KINDS[kind].wide + speed * (RISE + 0.95 + Math.random() * 0.8);
  }
  /* A crowd too long to hop, and platforms over it. The first is low enough
     for one hop. Later there are two or three, with a gap to hop between. */
  function batch(x) {
    const count = made < 12 ? 1 : made < 24 ? 2 : 3;
    let end = x;
    const most = clamp(G - 46, 20, 32); // a low picture has low platforms
    let top = Math.min(23, most);
    for (let i = 0; i < count; i++) {
      const long = speed * (0.85 + Math.random() * 0.35) + (count > 1 ? 0 : 16);
      slabs.push({ x: end, long, top });
      end += long + speed * 0.4;
      top = clamp(top + any([-7, 0, 9]), 20, most);
    }
    end -= speed * 0.4;
    const small = known().filter(
      (k) => !KINDS[k].y && KINDS[k].tall < 11 && k !== "roly",
    );
    for (let at = x + 15; ;) {
      const kind = any(small);
      if (at + KINDS[kind].wide > end - 9) break;
      put(kind, at, true);
      at += KINDS[kind].wide + 1.5;
    }
    made++;
    plain = 0;
    next = end - x + 10 + speed * (RISE + 0.9 + Math.random() * 0.5);
  }
  const pull = () => (8 * high()) / RISE ** 2;
  // Off the ground, turning so that it comes down flat.
  function leap(v) {
    const q = Math.PI / 2;
    const g = pull();
    const long = (v + Math.sqrt(v * v + 2 * g * cube.up)) / g;
    cube.v = v;
    cube.air = true;
    cube.slab = null;
    cube.to = Math.ceil(cube.turn / q - 0.01) * q;
    if (cube.to - cube.turn < 0.8) cube.to += q;
    cube.spin = (cube.to - cube.turn) / long;
  }
  // What's under the cube at this moment: a platform's top, or the ground.
  const under = (from) =>
    slabs.find(
      (p) => p.top <= from + 0.01 && X() > p.x - 5 && X() < p.x + p.long + 5,
    );
  function hop() {
    const v = (4 * high()) / RISE;
    if (!cube.air) {
      cube.hops = 1;
      leap(v);
      scraps(X() - 6, G - cube.up - 1, still ? 0 : 3);
      return;
    }
    const soon = cube.v < 0 && cube.up - (under(cube.up)?.top ?? 0) < 7;
    if (cube.hops > 1 || soon) {
      wish = clock;
      return;
    }
    // The second one, never so high that it leaves the picture.
    cube.hops = 2;
    const room = Math.max(4, G - 26 - cube.up);
    leap(Math.min(v * 0.86, Math.sqrt(2 * pull() * room)));
    scraps(X(), G - cube.up, still ? 0 : 6, "#cfd6e4");
  }
  function solve() {
    score++;
    scored = clock;
    const wrong = tiles.map((t, i) => (t ? -1 : i)).filter((i) => i >= 0);
    if (!wrong.length) return;
    tiles[any(wrong)] = 1;
    if (wrong.length === 1) ((sides += 1), (shine = clock));
  }
  function start() {
    // Not in the same moment as falling, or you'd never see your score.
    if (on || clock - ended < 0.6) return;
    on = true;
    score = sides = flats = made = plain = 0; made = 9;
    speed = 64;
    bugs = [];
    slabs = [];
    bits = [];
    fell = wish = shine = scored = -9;
    cube = flat();
    mix9(2);
    // On a wide screen some are already out there, so you don't wait for them.
    next = 30;
    let last = 0;
    for (let x = X() + 140; x < W; x += next) add((last = x));
    if (last) next -= W + 4 - last;
    node.classList.add("on");
    node.setAttribute(
      "aria-label",
      "Rolling. Space bar hops, and hops again in the air. Escape stops it.",
    );
    quit.hidden = false;
    said.textContent = "Tap twice to go higher.";
    wake();
  }
  const count = () => {
    const bugs = score === 1 ? "One bug" : `${score} bugs`;
    if (flats && flats === score) return `${bugs} squished.`;
    if (flats) return `${bugs}, ${flats} squished.`;
    if (!sides) return `${bugs}.`;
    return `${bugs}, ${sides === 1 ? "one side" : `${sides} sides`} solved.`;
  };
  function stop(words) {
    if (!on) return;
    on = false;
    ended = clock;
    node.classList.remove("on");
    node.setAttribute(
      "aria-label",
      "A puzzle cube. Press the space bar to hop over the bugs again.",
    );
    quit.hidden = true;
    best = Math.max(best, score);
    said.textContent = words;
    wake();
  }
  function move(dt) {
    const q = Math.PI / 2;
    if (!cube.air) {
      cube.turn = (cube.turn + (speed * dt * q) / S) % (4 * q);
      const p = cube.slab;
      // Off the end of a platform. It can still hop once from there.
      if (p && X() > p.x + p.long + 4) {
        cube.hops = 1;
        leap(0);
      }
      return;
    }
    const was = cube.up;
    cube.v -= pull() * dt;
    cube.up += cube.v * dt;
    cube.turn = Math.min(cube.to, cube.turn + cube.spin * dt);
    const p = cube.v < 0 ? under(was) : null;
    const floor = p ? p.top : 0;
    if (cube.up > floor) return;
    cube.up = floor;
    cube.air = false;
    cube.slab = p;
    cube.thud = clock;
    cube.turn %= 4 * q;
    scraps(X() + 4, G - floor - 1, still ? 0 : 4);
    if (clock - wish < 0.13) hop();
  }
  function play(dt) {
    if (fell > 0) {
      if (clock - fell > 0.95)
        stop(
          score > best && best > 0
            ? `${count()} That’s your best.`
            : `${count()} Tap to go again.`,
        );
      return;
    }
    speed = Math.min(112, 64 + made * 1.1);
    gone += speed * dt;
    const x = X();
    for (const p of slabs) p.x -= speed * dt;
    move(dt);
    const middle = G - ride(cube.turn) - cube.up;
    {
      const live = bugs.filter((b) => !b.batch && !b.flat).sort((a, b) => a.x - b.x);
      if (!cube.air) {
        const on = cube.slab;
        const p = slabs.find((p) => p.x > x && p !== on);
        if (on) { if (p && on.x + on.long - x < speed * 0.14) hop(); }
        else if (p && p.x - x < speed * 0.5) hop();
        else if (!p || p.x - x > speed * 1.3) {
          const b = live.find((b) => b.x + b.wide > x && !["fly", "spider"].includes(b.kind));
          if (b && b.x + b.wide / 2 - x < (speed + (KINDS[b.kind].own || 0)) * (b.aim ??= Math.random() < 0.5 ? 0.37 : 0.64)) hop();
        }
      } else if (cube.hops < 2 && cube.v < 0) {
        const b = bugs.find((b) => !b.flat && b.x < x + 9 && b.x + b.wide > x - 9);
        if (b && ["bee", "hopper"].includes(b.kind) && cube.up - rise(b) < 14 && cube.up > rise(b) + 8) hop();
      }
    }
    for (const b of bugs) {
      const { tall, own = 0, color } = KINDS[b.kind];
      // Its own pace only once it's close, so two never bunch up on the way.
      const pace = b.batch || b.flat || b.x > x + 120 ? 0 : own;
      b.x -= (speed + pace) * dt;
      if (b.flat) continue;
      const low = G - rise(b);
      const top = low - tall + 1;
      // The middle of each counts. Corners, legs and feelers don't.
      if (
        b.x + 3 < x + 6 &&
        b.x + b.wide - 3 > x - 6 &&
        middle + 7 > top &&
        middle - 7 < low
      ) {
        // Coming down on top of one squishes it, and the cube bounces off.
        if (cube.air && cube.v < 0 && middle + 7 < top + 5) {
          b.flat = clock;
          b.fall = G - low;
          b.past = true;
          flats++;
          solve();
          scraps(b.x + b.wide / 2, top + 3, 12, color);
          cube.hops = 1;
          leap((2.5 * high()) / RISE);
          continue;
        }
        fell = clock;
        burst(x, middle);
        return;
      }
      if (!b.past && b.x + b.wide < x - 7) {
        b.past = true;
        solve();
      }
    }
    // A solved side shines for a moment, then there's another one.
    if (shine > 0 && clock - shine > 1.1) (mix9(1), (shine = -9));
    bugs = bugs.filter((b) => b.x > -34);
    slabs = slabs.filter((p) => p.x + p.long > -8);
    if ((next -= speed * dt) < 0) add();
  }

  // Waiting: a bug walks by, another kind each time. The cube hops over one and
  // onto the next, to show you both.
  const PARADE = ["beetle", "snail", "worm", "ant"];
  function wait() {
    const round = still ? 0 : (clock * 0.3) | 0;
    const t = still ? 0 : (clock * 0.3) % 1;
    const onto = round % 2 === 1;
    const kind = KINDS[PARADE[round % PARADE.length]];
    const aside = 7 - kind.wide / 2; // so the middle of each walks alike
    const far = W / 4;
    const at = (x) => (far + 6 - x) / (2 * far + 28); // when it gets to x
    const from = onto ? at(-7) - 0.21 : at(16);
    const long = onto ? 0.28 : at(-26) - from;
    const k = clamp((t - from) / long);
    let up = 4 * k * (1 - k) * Math.min(21, G / 2 - 26);
    pen.save();
    pen.translate(W / 2, G);
    pen.scale(2, 2);
    pen.save();
    // It lands a little early on the second one: a bug is in the way.
    const down = t - from - 0.255;
    if (onto && down > 0) {
      const again = clamp(down / 0.17);
      pen.translate(-7 + aside, 0);
      splat(kind.wide, down * 3, kind.color);
      up = Math.max(1.4, 7 * (1 - again) + 4 * again * (1 - again) * 9);
    } else {
      pen.translate((still ? 15 : mix(far + 6, -far - 22, t)) + aside, 0);
      kind.draw(still ? 0 : clock);
    }
    pen.restore();
    block(0, -up - S / 2, (smooth(k) * Math.PI) / 2);
    pen.restore();
  }

  function tick(dt) {
    if (!W) return false;
    clock += dt;
    pen.setTransform(node.width / W, 0, 0, node.width / W, 0, 0);
    pen.clearRect(0, 0, W, H);
    pen.lineCap = pen.lineJoin = "round";
    // In two halves, so a slow screen can't skip past the top of a bug.
    for (let i = 0; i < 2; i++) if (on) play(dt / 2);
    ground();
    const resting = !on && (ended < 0 || clock - ended > 1.8);
    if (resting) {
      if (bugs.length || slabs.length || !tiles.length) {
        bugs = [];
        slabs = [];
        mix9(5);
      }
      wait();
    } else {
      slabs.forEach(chip);
      bugs.forEach(crawl);
      if (fell < 0) {
        const up = cube.up + ride(cube.turn);
        // It gives a little when it lands.
        const t = (clock - (cube.thud ?? -9)) / 0.16;
        const press = cube.air || t > 1 ? 0 : 0.13 * (1 - t);
        block(X(), G - up, cube.turn, press);
      }
    }
    if (on) {
      // The number swells a little each time.
      const swell = 1 + 0.35 * clamp(1 - (clock - scored) / 0.2);
      pen.fillStyle = "#fff";
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.font = `500 ${11 * swell}px ${MONO}`;
      pen.fillText(score, W / 2, 14);
    }
    for (const b of bits) {
      b.t -= dt;
      b.vy += 260 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > G - b.size) {
        b.y = G - b.size;
        b.vy *= -0.45;
        b.vx *= 0.7;
        if (b.tile >= 0) b.spin *= 0.5;
      }
      if (b.t <= 0) continue;
      pen.globalAlpha = clamp(b.t / 0.3);
      if (b.tile >= 0) {
        b.turn += b.spin * dt;
        pen.save();
        pen.translate(b.x, b.y);
        pen.rotate(b.turn);
        box(PLASTIC, -2.8, -2.8, 5.6, 5.6, 1.2);
        tile(0, 0, 4.7, b.color, b.tile % 4);
        pen.restore();
      } else {
        oval(b.color, b.x, b.y, b.size);
      }
      pen.globalAlpha = 1;
    }
    bits = bits.filter((b) => b.t > 0);
    return on || bits.length > 0 || !still || clock - ended < 2;
  }

  /* While it's rolling, any touch is a hop, right when it lands. Before that
     it takes a real tap, so scrolling past doesn't start it. */
  let down = null;
  node.onpointerdown = (event) => {
    if (event.button) return;
    down = [event.clientX, event.clientY];
    if (on && fell < 0) hop();
  };
  node.onpointerup = (event) => {
    if (
      on ||
      !down ||
      Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 10
    )
      return;
    start();
  };
  node.onkeydown = (event) => {
    const { key } = event;
    const go = key === " " || key === "Enter" || key === "ArrowUp";
    if (on && key === "Escape") stop(count());
    else if (go && !event.repeat) on ? fell < 0 && hop() : start();
    else if (!go) return;
    event.preventDefault();
  };
  quit.onclick = () => stop(count());
  // Scrolling away ends it, so it never holds on to the page.
  new IntersectionObserver(
    ([e]) => e.intersectionRatio < 0.35 && on && stop(count()),
    { threshold: [0, 0.35, 0.7] },
  ).observe(node);
  document.addEventListener(
    "visibilitychange",
    () => document.hidden && on && stop(count()),
  );

  fit(node, () => {
    const sharp = Math.min(3, devicePixelRatio || 1);
    W = node.clientWidth / PX;
    H = node.clientHeight / PX;
    node.width = Math.round(node.clientWidth * sharp);
    node.height = Math.round(node.clientHeight * sharp);
    G = H - 24;
    if (on) stop(count());
  });
  scene(node, tick);
}
