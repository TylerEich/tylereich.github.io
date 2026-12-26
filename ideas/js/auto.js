"use strict";
/* ---------- the cube and the bugs ----------
   A very small game in two colors and one thumb: the cube rolls along, a tap
   makes it hop, and every bug it clears turns one more tile the right way up.
   Everything in it is drawn below. */
{
  const node = $("#game");
  const pen = node.getContext("2d");
  const said = $("#said");
  const quit = $("#quit");
  const PX = 3;
  const art = (text) =>
    text
      .trim()
      .split("\n")
      .map((row) => row.trim());
  // They walk to the left, two pictures each. o is black.
  const BEETLE = [
    art(`#..#..........
         .#.#..#####...
         .....###o###..
         .##.####o##o#.
         #o##.###o#####
         ####.#o#o###o#
         .##.####o#####
         ...#..#...#...
         ..#...#....#..`),
    art(`.#.#..........
         .#.#..#####...
         .....###o###..
         .##.####o##o#.
         #o##.###o#####
         ####.#o#o###o#
         .##.####o#####
         ....#.#..#....
         ....#..#..#...`),
  ];
  const WORM = [
    art(`.#.#..................
         ..#.#.................
         .###......##......##..
         #o###.##.####.##.####.
         #####################.
         .###.####.##.####.##..
         ......##...#..##...#..`),
    art(`.#.#..................
         ..#.#.................
         .###..##......##......
         #o#######.##.####.##..
         #####################.
         .###..##.####.##.####.
         ......#...##..#...##..`),
  ];
  const FLY = [
    art(`.....##..##.
         ....#..##.#.
         ....#..#..#.
         .###.#.#.#..
         #o#########.
         ###########.
         .#########..
         ...#..#.....`),
    art(`............
         ............
         .....#######
         .###..#...#.
         #o#########.
         ###########.
         .#########..
         ....#..#....`),
  ];
  const NUMBERS = [
    "111101101101111",
    "010110010010111",
    "111001111100111",
    "111001111001111",
    "101101111001001",
    "111100111001111",
    "111100111101111",
    "111001010010010",
    "111101111101111",
    "111101111001111",
  ];
  const S = 17; // the cube: three tiles of five and the lines between
  const RISE = 0.72; // seconds in the air
  let W = 0;
  let H = 0;
  let G = 0; // the ground
  let on = false;
  let clock = 0;
  let cube = { up: 0, turn: 0, air: -1, from: 0 };
  let tiles = []; // the side you see: 1 is the right way up
  let shine = -9;
  let bugs = [];
  let bits = [];
  let next = 0; // how far until another bug
  let gone = 0; // how far it has rolled
  let score = 0;
  let sides = 0;
  let best = 0;
  let speed = 0;
  let wish = -9; // a tap just before it lands still counts
  let fell = -9;
  let ended = -9;
  const still = Hand.still;
  const X = () => Math.round(clamp(W * 0.24, 24, 90));
  const high = () => Math.min(40, G - 40);

  const put = (picture, x, y) => {
    x = Math.round(x);
    y = Math.round(y);
    for (const [mark, color] of [
      ["o", "#000"],
      ["#", "#fff"],
    ]) {
      pen.fillStyle = color;
      picture.forEach((row, j) =>
        [...row].forEach(
          (c, i) => c === mark && pen.fillRect(x + i, y + j, 1, 1),
        ),
      );
    }
  };
  const number = (n, x, y, k = 2) =>
    [...String(n)].forEach((c, at) =>
      [...NUMBERS[c]].forEach(
        (b, i) =>
          b === "1" &&
          pen.fillRect(x + (at * 4 + (i % 3)) * k, y + ((i / 3) | 0) * k, k, k),
      ),
    );
  // White or black at one spot on the cube's face, or null outside of it.
  const face = (u, v) => {
    if (u < 0 || v < 0 || u >= S || v >= S) return null;
    const [i, j] = [(u / 6) | 0, (v / 6) | 0];
    const [a, b] = [(u % 6) | 0, (v % 6) | 0];
    if (a > 4 || b > 4) return 0;
    if (tiles[j * 3 + i]) return 1;
    return a === 0 || b === 0 || a === 4 || b === 4 || (a === 2 && b === 2)
      ? 1
      : 0;
  };
  // Turned a little at a time, so it keeps its corners at this size.
  function block(x, y, turn) {
    const step = Math.PI / 12;
    const a = Math.round(turn / step) * step;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (let j = -13; j <= 13; j++)
      for (let i = -13; i <= 13; i++) {
        const f = face(i * c + j * s + S / 2, j * c - i * s + S / 2);
        if (f === null) continue;
        pen.fillStyle = f ? "#fff" : "#000";
        pen.fillRect(Math.round(x) + i, Math.floor(y) + j, 1, 1);
      }
  }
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
  const scraps = (x, y, n, big = 0) => {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.1 + Math.random() * 0.8);
      const v = (big ? 40 : 16) + Math.random() * (big ? 70 : 34);
      bits.push({
        x: x + (big ? ((i % 3) - 1) * 6 : 0),
        y: y + (big ? (((i / 3) | 0) - 1) * 6 : 0),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: big || 1,
        t: big ? 1.5 : 0.25 + Math.random() * 0.3,
      });
    }
  };
  // Single beetles first. The rest show up once you have the hang of it.
  function add(x = W + 4) {
    const pick = Math.random();
    let kind = "beetle";
    if (score > 4 && pick < 0.25) kind = "worm";
    else if (score > 7 && pick < 0.45) kind = "two";
    else if (score > 9 && pick < 0.62) kind = "fly";
    const wide = { beetle: 14, worm: 22, two: 30, fly: 12 }[kind];
    bugs.push({ kind, wide, x, past: false });
    next = wide + speed * (RISE + 0.45 + Math.random() * 0.8);
  }
  function hop() {
    if (cube.air >= 0) {
      wish = clock;
      return;
    }
    cube.air = 0;
    cube.from = cube.turn;
    scraps(X() - 6, G - 1, still ? 0 : 3);
  }
  function start() {
    // Not in the same moment as falling, or you'd never see your score.
    if (on || clock - ended < 0.6) return;
    on = true;
    (score = 9), (sides = 0);
    speed = 66;
    bugs = [];
    bits = [];
    fell = wish = shine = -9;
    cube = { up: 0, turn: 0, air: -1, from: 0 };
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
    said.textContent = "Tap to hop.";
    wake();
  }
  const count = () => {
    const bugs = score === 1 ? "One bug" : `${score} bugs`;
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
      "A puzzle cube. Press the space bar to hop over bugs again.",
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
    if (cube.air >= 0) {
      cube.air += dt;
      const k = cube.air / RISE;
      cube.up = Math.max(0, 4 * k * (1 - k) * high());
      // It always comes down flat.
      const to = (Math.ceil(cube.from / q - 0.01) + 1) * q;
      cube.turn = cube.from + (to - cube.from) * Math.min(1, k);
      if (k >= 1) {
        cube.air = -1;
        cube.turn = to % (4 * q);
        scraps(X() + 4, G - 1, still ? 0 : 4);
        if (clock - wish < 0.13) hop();
      }
    } else cube.turn = (cube.turn + (speed * dt * q) / S) % (4 * q);
    const x = X();
    const middle = G - ride(cube.turn) - cube.up;
    for (const b of bugs) if (b.kind !== 'fly' && !b.hop && b.x + b.wide / 2 - x < speed * 0.37 && cube.air < 0) ((b.hop = 1), hop());
    for (const b of bugs) {
      b.x -= speed * dt;
      const [top, low] = b.kind === "fly" ? [G - 41, G - 34] : [G - 7, G];
      // The middle of each counts. Corners, legs and feelers don't.
      if (
        b.x + 3 < x + 6 &&
        b.x + b.wide - 3 > x - 6 &&
        middle + 7 > top &&
        middle - 7 < low
      ) {
        fell = clock;
        scraps(x, middle, 9, 4);
        return;
      }
      if (!b.past && b.x + b.wide < x - 7) {
        b.past = true;
        score++;
        const wrong = tiles.map((t, i) => (t ? -1 : i)).filter((i) => i >= 0);
        tiles[wrong[(Math.random() * wrong.length) | 0]] = 1;
        if (wrong.length === 1) ((sides += 1), (shine = clock));
      }
    }
    // A solved side shines for a moment, then there's another one.
    if (shine > 0 && clock - shine > 1.1) (mix9(1), (shine = -9));
    bugs = bugs.filter((b) => b.x > -34);
    if ((next -= speed * dt) < 0) add();
  }
  function ground() {
    pen.fillStyle = "#4a4d55";
    const far = (gone * 0.3) % 12;
    for (let x = 6 - far; x < W; x += 12)
      for (let y = 6; y < G - 4; y += 12) pen.fillRect(Math.round(x), y, 1, 1);
    // The ground is a circuit: one long line with a few running off below.
    pen.fillStyle = "#fff";
    pen.fillRect(0, G, W, 1);
    pen.fillStyle = "#8a8e98";
    for (let n = Math.floor(gone / 46); n * 46 - gone < W; n++) {
      const x = Math.round(n * 46 - gone);
      const deep = 6 + ((n * 7) % 3) * 4;
      const long = 14 + ((n * 5) % 4) * 7;
      pen.fillRect(x, G + 1, 1, deep);
      pen.fillRect(x, G + deep, long, 1);
      pen.fillRect(x + long, G + deep - 1, 3, 3);
      pen.fillStyle = "#000";
      pen.fillRect(x + long + 1, G + deep, 1, 1);
      pen.fillStyle = "#8a8e98";
    }
  }
  function crawl(b) {
    const beat = still && !on ? 0 : ((clock * 7) | 0) % 2;
    if (b.kind === "fly")
      put(FLY[((clock * 14) | 0) % 2], b.x, G - 43 + Math.sin(clock * 5));
    else if (b.kind === "worm") put(WORM[((clock * 4) | 0) % 2], b.x, G - 7);
    else {
      put(BEETLE[beat], b.x, G - 9);
      if (b.kind === "two") put(BEETLE[1 - beat], b.x + 16, G - 9);
    }
  }
  // Waiting: a bug walks by, and the cube hops over it to show you how.
  function wait() {
    const t = still ? 0 : (clock * 0.3) % 1;
    const far = Math.round(W / 4);
    const k = clamp((t - 0.36) / 0.28, 0, 1);
    pen.save();
    pen.translate(Math.round(W / 2), G);
    pen.scale(2, 2);
    const x = still ? 15 : mix(far + 6, -far - 22, t);
    put(BEETLE[still ? 0 : ((clock * 6) | 0) % 2], x, -9);
    const up = 4 * k * (1 - k) * Math.min(21, G / 2 - 26);
    const turn = (smooth(k) * Math.PI) / 2;
    block(0, -Math.max(S / 2, up + S / 2), turn);
    pen.restore();
  }

  function tick(dt) {
    if (!W) return false;
    clock += dt;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, W, H);
    if (on) play(dt);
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
      // Blinks as it's solved, and comes apart when it hits something.
      if (fell < 0 && (shine < 0 || ((clock - shine) * 9) % 2 < 1.4))
        block(X(), G - ride(cube.turn) - cube.up, cube.turn);
    }
    pen.fillStyle = "#fff";
    if (on) {
      const wide = `${score}`.length * 8 - 2;
      pen.fillStyle = "#000";
      pen.fillRect(Math.round(W / 2 - wide / 2) - 3, 5, wide + 6, 16);
      pen.fillStyle = "#fff";
      number(score, Math.round(W / 2 - wide / 2), 8);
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
      }
      if (b.t > 0 && (b.t > 0.4 || b.size < 2 || (b.t * 20) % 2 < 1))
        pen.fillRect(b.x | 0, b.y | 0, b.size, b.size);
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
    W = node.width = Math.round(node.clientWidth / PX);
    H = node.height = Math.round(node.clientHeight / PX);
    pen.imageSmoothingEnabled = false;
    G = H - 24;
    if (on) stop(count());
  });
  scene(node, tick);
}
