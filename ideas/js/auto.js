"use strict";
/* ---------- the cube and the bugs ----------
   A very small game for one thumb: the cube rolls along, a tap makes it hop,
   and every bug it clears or lands on turns one more tile orange. Everything
   in it is drawn below, in units of three pixels. */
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
  let cube = { up: 0, v: 0, turn: 0, spin: 0, to: 0, air: false };
  let tiles = []; // the side you see: 1 is orange
  let shine = -9; // when a side was solved
  let bugs = [];
  let bits = [];
  let next = 0; // how far until another bug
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
  const oval = (x, y, a, b = a, turn = 0) => {
    pen.beginPath();
    pen.ellipse(x, y, a, b, turn, 0, TAU);
    pen.fill();
  };
  const line = (width, color, ...points) => {
    pen.lineWidth = width;
    pen.strokeStyle = color;
    pen.beginPath();
    points.forEach(([x, y], i) => pen[i ? "lineTo" : "moveTo"](x, y));
    pen.stroke();
  };
  const fade = (x0, y0, x1, y1, ...colors) => {
    const g = pen.createLinearGradient(x0, y0, x1, y1);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  };
  // The same cube as further up: pale plastic, blue and grey, one orange side.
  const PLASTIC = "#e9e7e2";
  const ORANGE = "#e8592f";
  const PLAIN = ["#5b6d95", "#939cad", "#5b6d95", "#c2c8d3", "#5b6d95"];
  const plain = (i) => PLAIN[(i * 2) % 5];
  // Traces on a tile, like a chip's: from -1 to 1, a small ring at the end.
  const TRACES = [
    [
      [-1, 0.3],
      [-0.35, 0.3],
      [0.15, -0.2],
    ],
    [
      [0.35, -1],
      [0.35, -0.45],
      [0.6, -0.2],
      [0.6, 0.35],
    ],
  ];
  function tile(x, y, size, color, way) {
    const r = size / 2;
    pen.save();
    pen.translate(x, y);
    pen.fillStyle = color;
    pen.beginPath();
    pen.roundRect(-r, -r, size, size, size * 0.2);
    pen.fill();
    pen.rotate((way * Math.PI) / 2);
    pen.lineCap = pen.lineJoin = "round";
    pen.globalAlpha *= 0.26;
    for (const t of TRACES) {
      line(size * 0.075, "#0b0f1a", ...t.map(([a, b]) => [a * r, b * r]));
      const [a, b] = t.at(-1);
      pen.fillStyle = "#0b0f1a";
      oval(a * r, b * r, size * 0.09);
    }
    pen.restore();
  }
  // Its middle, how far it's turned, and how much it's pressed flat.
  const BACK = [4.4, -3.1]; // where the far side is, seen from here
  function block(x, y, turn, press = 0) {
    const h = S / 2;
    const [c, n] = [Math.cos(turn), Math.sin(turn)];
    const to = (a, b) => [a * c - b * n, a * n + b * c];
    pen.save();
    pen.translate(x - 1.4, y + h);
    pen.scale(1 + press * 0.7, 1 - press);
    pen.translate(0, -h);
    // The sides you can see, each with its own light.
    const edges = [];
    for (let e = 0; e < 4; e++) {
      const a = (e * Math.PI) / 2;
      const [u, v] = [Math.cos(a), Math.sin(a)];
      const out = to(u, v);
      if (out[0] * BACK[0] + out[1] * BACK[1] <= 0.01) continue;
      edges.push([u, v]);
      const at = (along, deep) => {
        const [i, j] = to(u * h - v * along * h, v * h + u * along * h);
        return [i + BACK[0] * deep, j + BACK[1] * deep];
      };
      const quad = (a0, a1, d0, d1) => {
        pen.beginPath();
        pen.moveTo(...at(a0, d0));
        pen.lineTo(...at(a1, d0));
        pen.lineTo(...at(a1, d1));
        pen.lineTo(...at(a0, d1));
        pen.closePath();
        pen.fill();
      };
      pen.fillStyle = PLASTIC;
      quad(-1, 1, 0, 1);
      for (let i = 0; i < 3; i++)
        for (let d = 0; d < 3; d++) {
          pen.fillStyle = plain(e * 2 + i + d * 2);
          const [l, m] = [-1 + (i * 2) / 3, d / 3];
          quad(l + 0.07, l + 0.6, m + 0.05, m + 0.29);
        }
      // Lit from above, a little from the left.
      const dark = 0.34 + 0.34 * (out[1] * 0.9 + out[0] * 0.42);
      pen.fillStyle = `rgba(8,10,18,${clamp(dark, 0, 0.7)})`;
      quad(-1, 1, 0, 1);
    }
    pen.rotate(turn);
    // Its rounded corners would show black where two sides meet.
    pen.fillStyle = "#9b9994";
    if (edges.length === 2) {
      const [i, j] = [0, 1].map((k) => (edges[0][k] + edges[1][k]) * (h - 0.6));
      pen.fillRect(i - 0.6, j - 0.6, 1.2, 1.2);
    }
    pen.fillStyle = PLASTIC;
    pen.beginPath();
    pen.roundRect(-h, -h, S, S, 1.1);
    pen.fill();
    const lit = shine > 0 && on ? clamp(1 - (clock - shine) / 1.1) : 0;
    tiles.forEach((right, i) => {
      const [a, b] = [((i % 3) - 1) * 5.42, (((i / 3) | 0) - 1) * 5.42];
      tile(a, b, 4.9, right ? ORANGE : plain(i), i % 4);
    });
    // The light stays where it is while the cube turns under it.
    const from = [-h * 0.7 * c - h * n, h * 0.7 * n - h * c];
    const till = [h * 0.6 * c + h * n, -h * 0.6 * n + h * c];
    pen.fillStyle = fade(
      ...from,
      ...till,
      "rgba(255,255,255,0.24)",
      "rgba(255,255,255,0)",
      "rgba(8,10,18,0.26)",
    );
    pen.beginPath();
    pen.roundRect(-h, -h, S, S, 1.1);
    pen.fill();
    if (lit) {
      pen.fillStyle = `rgba(255,255,255,${lit * lit * 0.8})`;
      pen.fill();
      const grow = (1 - lit) * 7;
      pen.lineWidth = 0.9;
      pen.strokeStyle = `rgba(255,150,110,${lit})`;
      pen.beginPath();
      pen.roundRect(-h - grow, -h - grow, S + grow * 2, S + grow * 2, 3 + grow);
      pen.stroke();
    }
    pen.restore();
  }
  const shadow = (x, wide, up) => {
    pen.fillStyle = `rgba(0,0,0,${0.55 * (1 - Math.min(0.75, up / 55))})`;
    oval(x + 1, G + 1.3, wide * (1 - Math.min(0.5, up / 90)), 1.5);
  };

  /* The bugs. They walk to the left, with their feet at zero. */
  const eye = (x, y, r = 0.95) => {
    pen.fillStyle = "#fff";
    oval(x, y, r);
    pen.fillStyle = "#0d1119";
    oval(x - r * 0.3, y, r * 0.55);
  };
  const feelers = (x, y, t) => {
    const sway = Math.sin(t * 5) * 0.35;
    for (const [a, b] of [
      [-2.1, -3],
      [0.5, -3.5],
    ]) {
      pen.lineWidth = 0.45;
      pen.strokeStyle = "#8fa39b";
      pen.beginPath();
      pen.moveTo(x, y);
      pen.quadraticCurveTo(x + a * 0.2, y + b * 0.8, x + a + sway, y + b);
      pen.stroke();
      pen.fillStyle = "#8fa39b";
      oval(x + a + sway, y + b, 0.5);
    }
  };
  function beetle(t) {
    pen.lineCap = pen.lineJoin = "round";
    for (let i = 0; i < 3; i++) {
      const x = 5 + i * 3.2;
      const step = Math.sin(t * 16 + i * 2.1);
      const lift = Math.max(0, Math.cos(t * 16 + i * 2.1)) * 0.8;
      line(
        0.8,
        "#8fa39b",
        [x, -2.4],
        [x - 0.8 + step, -1.3],
        [x - 1 + step * 1.5, -lift - 0.2],
      );
    }
    feelers(2.4, -5, t);
    pen.fillStyle = "#33413f";
    oval(2.7, -3.6, 2.4, 2.3);
    eye(1.7, -4);
    const bob = Math.sin(t * 32) * 0.12;
    pen.fillStyle = fade(4, -9, 12, -1, "#9be3a4", "#3fae74", "#1d7a55");
    pen.beginPath();
    pen.moveTo(3.4, -1.7);
    pen.bezierCurveTo(3.2, -7, 6, -9.2 + bob, 9, -9.2 + bob);
    pen.bezierCurveTo(12.2, -9.2 + bob, 14.6, -6.4, 14.4, -2.2);
    pen.quadraticCurveTo(14.3, -1.3, 13.2, -1.3);
    pen.lineTo(4, -1.3);
    pen.closePath();
    pen.fill();
    // where the wings meet, three spots, and a bit of light
    pen.lineWidth = 0.45;
    pen.strokeStyle = "rgba(10,40,30,0.65)";
    pen.beginPath();
    pen.moveTo(8.2, -9);
    pen.quadraticCurveTo(9.4, -5, 8.8, -1.4);
    pen.stroke();
    pen.fillStyle = "rgba(10,40,30,0.6)";
    oval(6.2, -4.2, 1);
    oval(11.4, -6.4, 0.95);
    oval(12, -3.2, 1);
    pen.fillStyle = "rgba(255,255,255,0.55)";
    oval(6.5, -7.3, 1.3, 0.55, -0.6);
  }
  function worm(t) {
    pen.lineCap = "round";
    for (let i = 4; i >= 0; i--) {
      const up = Math.max(0, Math.sin(t * 7 - i * 1.15)) * 1.5;
      const x = 3 + i * 4;
      const r = i ? 2.6 - i * 0.12 : 2.9;
      const y = -r - 0.7 - (i ? up : up * 0.3);
      line(0.7, "#7f9a55", [x - 0.8, y + r - 0.4], [x - 0.9, y + r + 0.6]);
      line(0.7, "#7f9a55", [x + 0.9, y + r - 0.4], [x + 0.8, y + r + 0.6]);
      pen.fillStyle = fade(x, y - r, x, y + r, "#d7ee8b", "#93c04a", "#5f8d33");
      oval(x, y, r);
      if (i) {
        pen.fillStyle = "rgba(40,70,20,0.35)";
        oval(x, y - r * 0.35, 0.7);
      } else {
        feelers(x - 0.2, y - 2.2, t);
        eye(x - 1, y - 0.4, 1);
      }
    }
  }
  function fly(t) {
    for (const [turn, a] of [
      [-0.5, 0.35],
      [0.25, 0.6],
    ]) {
      const beat = Math.sin(t * 70 + turn) * 0.55;
      pen.save();
      pen.translate(6.4, -5.4);
      pen.rotate(turn + beat);
      pen.fillStyle = `rgba(205,226,255,${a})`;
      oval(2.6, -2.8, 1.7, 3.6, 0.7);
      pen.restore();
    }
    pen.fillStyle = fade(0, -7, 0, -1, "#9cc7d8", "#4f8aa3", "#2d5a70");
    oval(7, -3.6, 4.6, 2.3, 0.08);
    line(0.5, "rgba(10,30,45,0.5)", [7.4, -5.7], [7.2, -1.5]);
    line(0.5, "rgba(10,30,45,0.5)", [9.3, -5.3], [9.2, -1.8]);
    pen.fillStyle = "#33464f";
    oval(2.8, -3.8, 2.2);
    eye(2, -4.1, 1.2);
  }
  // One it landed on: a puddle, two feet in the air and crossed-out eyes.
  function splat(wide, t, colors) {
    const k = clamp(t / 0.09);
    const mid = wide / 2;
    pen.lineCap = "round";
    pen.fillStyle = fade(0, -3, 0, 0, ...colors);
    oval(mid, -0.7, mix(mid, mid + 3.5, k), mix(3.6, 1.15, k));
    oval(mid - 2, -1.1, mix(mid, mid * 0.7, k), mix(3.6, 1.35, k));
    for (const x of [mid - 1.6, mid + 1.4]) {
      line(0.45, "#0b1512", [x - 0.6, -1.7], [x + 0.6, -0.7]);
      line(0.45, "#0b1512", [x + 0.6, -1.7], [x - 0.6, -0.7]);
    }
  }
  const GOO = {
    beetle: ["#8fdc9d", "#2f9566"],
    worm: ["#cfe87f", "#76a63c"],
    fly: ["#9cc7d8", "#3d748c"],
  };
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
        size: 0.5 + Math.random() * 0.6,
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
        color: right ? ORANGE : plain(i),
        t: 1.7,
      });
    });
  }
  // Single beetles first. The rest show up once you have the hang of it.
  function add(x = W + 4) {
    const pick = Math.random();
    let kind = "beetle";
    if (score > 4 && pick < 0.25) kind = "worm";
    else if (score > 7 && pick < 0.45) kind = "two";
    else if (score > 9 && pick < 0.62) kind = "fly";
    const wide = { beetle: 14, worm: 22, two: 30, fly: 12 }[kind];
    if (kind === "two")
      for (const by of [0, 16])
        bugs.push({ kind: "beetle", wide: 14, x: x + by, past: false });
    else bugs.push({ kind, wide, x, past: false });
    next = wide + speed * (RISE + 0.45 + Math.random() * 0.8);
  }
  const pull = () => (8 * high()) / RISE ** 2;
  // Off the ground, turning so that it always comes down flat.
  function leap(v) {
    const q = Math.PI / 2;
    const g = pull();
    const long = (v + Math.sqrt(v * v + 2 * g * cube.up)) / g;
    cube.v = v;
    cube.air = true;
    cube.to = Math.ceil(cube.turn / q - 0.01) * q;
    if (cube.to - cube.turn < 0.8 || !cube.up) cube.to += q;
    cube.spin = (cube.to - cube.turn) / long;
  }
  function hop() {
    if (cube.air) {
      wish = clock;
      return;
    }
    leap((4 * high()) / RISE);
    scraps(X() - 6, G - 1, still ? 0 : 3);
  }
  function solve() {
    score++;
    scored = clock;
    const wrong = tiles.map((t, i) => (t ? -1 : i)).filter((i) => i >= 0);
    tiles[wrong[(Math.random() * wrong.length) | 0]] = 1;
    if (wrong.length === 1) ((sides += 1), (shine = clock));
  }
  function start() {
    // Not in the same moment as falling, or you'd never see your score.
    if (on || clock - ended < 0.6) return;
    on = true;
    sides = flats = 0; score = 11;
    speed = 66;
    bugs = [];
    bits = [];
    fell = wish = shine = scored = -9;
    cube = { up: 0, v: 0, turn: 0, spin: 0, to: 0, air: false };
    mix9(2);
    // On a wide screen some are already out there, so you don't wait for them.
    next = 30;
    for (let x = X() + 140; x < W; x += next) add(x);
    if (bugs.length) next -= W + 4 - bugs.at(-1).x;
    node.classList.add("on");
    node.setAttribute(
      "aria-label",
      "Rolling. Space bar hops. Escape stops it.",
    );
    quit.hidden = false;
    said.textContent = "Hop over or squish them.";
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
    speed = Math.min(116, 66 + score * 1.2);
    gone += speed * dt;
    const q = Math.PI / 2;
    if (cube.air) {
      cube.v -= pull() * dt;
      cube.up += cube.v * dt;
      cube.turn = Math.min(cube.to, cube.turn + cube.spin * dt);
      if (cube.up <= 0) {
        cube.up = 0;
        cube.air = false;
        cube.thud = clock;
        cube.turn = cube.to % (4 * q);
        scraps(X() + 4, G - 1, still ? 0 : 4);
        if (clock - wish < 0.13) hop();
      }
    } else cube.turn = (cube.turn + (speed * dt * q) / S) % (4 * q);
    const x = X();
    const middle = G - ride(cube.turn) - cube.up;
    for (const b of bugs) if (b.kind !== 'fly' && !b.hop && b.x + b.wide / 2 - x < speed * (b.aim ??= Math.random() < 0.5 ? 0.37 : 0.66) && !cube.air) ((b.hop = 1), hop());
    for (const b of bugs) {
      b.x -= speed * dt;
      const [top, low] = b.kind === "fly" ? [G - 41, G - 34] : [G - 7, G];
      // The middle of each counts. Corners, legs and feelers don't.
      if (
        !b.flat &&
        b.x + 3 < x + 6 &&
        b.x + b.wide - 3 > x - 6 &&
        middle + 7 > top &&
        middle - 7 < low
      ) {
        // Coming down on top of one squishes it, and the cube bounces off.
        if (cube.air && cube.v < 0 && middle + 7 < top + 5) {
          b.flat = clock;
          b.past = true;
          flats++;
          solve();
          scraps(
            b.x + b.wide / 2,
            b.kind === "fly" ? top : G - 3,
            12,
            GOO[b.kind][0],
          );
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
    if ((next -= speed * dt) < 0) add();
  }
  function ground() {
    pen.fillStyle = "#30353f";
    const far = (gone * 0.3) % 12;
    for (let x = 6 - far; x < W; x += 12)
      for (let y = 6; y < G - 4; y += 12)
        pen.fillRect(x - 0.3, y - 0.3, 0.6, 0.6);
    // The ground is a circuit board, and it lights up under the cube.
    pen.fillStyle = fade(0, G, 0, H, "#1a1f2a", "#0c0f15", "#000");
    pen.fillRect(0, G, W, H - G);
    pen.lineCap = pen.lineJoin = "round";
    const under = on && fell < 0 ? X() : -99;
    for (let n = Math.floor(gone / 46) - 1; n * 46 - gone < W; n++) {
      const x = n * 46 - gone;
      const deep = 5 + ((((n * 7) % 3) + 3) % 3) * 4;
      const long = 14 + ((((n * 5) % 4) + 4) % 4) * 7;
      const near = clamp(1 - Math.abs(x + 2 - under) / 26);
      for (const [color, alpha] of [
        ["#48536a", 1],
        ["#ff7a4d", near],
      ]) {
        if (!alpha) continue;
        pen.globalAlpha = alpha;
        line(
          0.6,
          color,
          [x, G],
          [x, G + deep - 2],
          [x + 2, G + deep],
          [x + long, G + deep],
        );
        pen.beginPath();
        pen.arc(x + long + 1.1, G + deep, 1.1, 0, TAU);
        pen.stroke();
      }
      pen.globalAlpha = 1;
    }
    line(0.7, "#8b95a9", [0, G], [W, G]);
  }
  function crawl(b) {
    const t = still && !on ? 0 : clock + b.wide;
    pen.save();
    if (b.flat) {
      // A squished fly drops first.
      const t = clock - b.flat;
      const y = b.kind === "fly" ? Math.min(G, G - 34 + 190 * t * t) : G;
      pen.translate(b.x, y);
      splat(b.wide, t, GOO[b.kind]);
    } else if (b.kind === "fly") {
      shadow(b.x + 6, 4, 34);
      pen.translate(b.x, G - 34 + Math.sin(clock * 5));
      fly(t);
    } else {
      shadow(b.x + b.wide / 2, b.wide / 2, 0);
      pen.translate(b.x, G);
      (b.kind === "worm" ? worm : beetle)(t);
    }
    pen.restore();
  }
  // Waiting: a bug walks by. The cube hops over one and onto the next, to show
  // you both.
  function wait() {
    const t = still ? 0 : (clock * 0.3) % 1;
    const onto = !still && ((clock * 0.3) | 0) % 2 === 1;
    const far = W / 4;
    const walk = (t) => mix(far + 6, -far - 22, t);
    const hit = (far + 13) / (2 * far + 28); // when it's right under the cube
    const at = (x) => (far + 6 - x) / (2 * far + 28); // when it gets to x
    const from = onto ? hit - 0.21 : at(14);
    const long = onto ? 0.28 : at(-24) - from;
    const k = clamp((t - from) / long);
    const high = Math.min(21, G / 2 - 26);
    let up = 4 * k * (1 - k) * high;
    pen.save();
    pen.translate(W / 2, G);
    pen.scale(2, 2);
    // It lands a little early on the second one: a bug is in the way.
    const down = onto && t > from + 0.255;
    if (down) {
      const again = clamp((t - from - 0.255) / 0.17, 0, 1);
      pen.save();
      pen.translate(-7, 0);
      splat(14, (t - from - 0.255) * 3, GOO.beetle);
      pen.restore();
      up = Math.max(1.4, 7 * (1 - again) + 4 * again * (1 - again) * 9);
    } else {
      pen.save();
      pen.translate(still ? 15 : walk(t), 0);
      beetle(still ? 0 : clock);
      pen.restore();
    }
    block(0, -up - S / 2, (smooth(k) * Math.PI) / 2);
    pen.restore();
  }

  function tick(dt) {
    if (!W) return false;
    clock += dt;
    pen.setTransform(node.width / W, 0, 0, node.width / W, 0, 0);
    pen.clearRect(0, 0, W, H);
    // In two halves, so a slow screen can't skip past the top of a bug.
    for (let i = 0; i < 2; i++) if (on) play(dt / 2);
    ground();
    const resting = !on && (ended < 0 || clock - ended > 1.8);
    if (resting) {
      if (bugs.length || !tiles.length) {
        bugs = [];
        mix9(5);
      }
      wait();
    } else {
      bugs.forEach(crawl);
      if (fell < 0) {
        const up = cube.up + ride(cube.turn);
        shadow(X(), 10, cube.up);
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
        pen.fillStyle = PLASTIC;
        pen.beginPath();
        pen.roundRect(-2.8, -2.8, 5.6, 5.6, 1.2);
        pen.fill();
        tile(0, 0, 4.7, b.color, b.tile % 4);
        pen.restore();
      } else {
        pen.fillStyle = b.color;
        oval(b.x, b.y, b.size);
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
