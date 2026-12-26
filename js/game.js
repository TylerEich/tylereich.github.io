"use strict";
/* ---------- one more fold ----------
   A very small game in two colors. A paper crane, a row of pencils, and one
   thumb: every tap is a flap. Everything in it is drawn below. */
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
  // Wings up, level and down. o is a fold: it's black, so it shows on white.
  const CRANE = [
    art(`..........##.....
         .........###.....
         ........####.....
         .......##o#.....#
         ......##o##....##
         .#...##o###...##.
         ###..#o####..##..
         ..##.o#####.##...
         ...##o#######....
         ....########.....
         ......####.......`),
    art(`.................
         .................
         .................
         ................#
         ...............##
         .#............##.
         ###.#######..##..
         ..###oooooo###...
         ...##########....
         ....########.....
         ......####.......`),
    art(`.................
         .................
         .................
         ................#
         ...............##
         .#............##.
         ###..........##..
         ..##.######.##...
         ...##o#######....
         ....##oo####.....
         ......##o##......
         ......####.......
         ........##.......`),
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
  let W = 0;
  let H = 0;
  let on = false; // flying
  let clock = 0;
  let bird = { y: 0, v: 0, flap: 9 };
  let pencils = [];
  let bits = [];
  let dots = 0; // how far the paper behind has slid
  let score = 0;
  let best = 0;
  let speed = 0;
  let fell = -9; // when it hit something
  let ended = -9;
  const still = Hand.still;
  const X = () => Math.round(Math.min(W * 0.3, W / 2 - 40));

  const put = (picture, x, y) => {
    x = Math.round(x - 8);
    y = Math.round(y - 6);
    for (const [mark, color] of [
      ["#", "#fff"],
      ["o", "#000"],
    ]) {
      pen.fillStyle = color;
      picture.forEach((row, j) =>
        [...row].forEach(
          (c, i) => c === mark && pen.fillRect(x + i, y + j, 1, 1),
        ),
      );
    }
    pen.fillStyle = "#fff";
  };
  const number = (n, x, y, k = 2) =>
    [...String(n)].forEach((c, at) =>
      [...NUMBERS[c]].forEach(
        (b, i) =>
          b === "1" &&
          pen.fillRect(x + (at * 4 + (i % 3)) * k, y + ((i / 3) | 0) * k, k, k),
      ),
    );
  // A pencil with its point at `tip`, coming in from the top or the bottom.
  const WIDE = 13;
  function pencil(x, tip, way) {
    x = Math.round(x);
    tip = Math.round(tip);
    const end = way > 0 ? H : 0;
    const row = (d, a, b, color) => {
      pen.fillStyle = color;
      pen.fillRect(x + a, tip + d * way - (way < 0 ? 1 : 0), b - a, 1);
    };
    for (let d = 0; d < 13; d++) {
      const half = Math.min(6.5, 0.5 + d / 2);
      const [a, b] = [Math.round(6.5 - half), Math.round(6.5 + half)];
      row(d, a, b, "#fff");
      // the wood, between the lead and the paint
      if (d > 4 && b - a > 2) row(d, a + 1, b - 1, "#000");
    }
    const from = tip + 13 * way;
    const [y, tall] = [Math.min(from, end), Math.abs(end - from)];
    pen.fillStyle = "#fff";
    pen.fillRect(x, y, WIDE, tall);
    pen.fillStyle = "#000";
    pen.fillRect(x + 3, y, 1, tall);
    pen.fillRect(x + 9, y, 1, tall);
    pen.fillStyle = "#fff";
  }
  const scraps = (x, y, n) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3;
      const v = 14 + Math.random() * 44;
      bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 18,
        t: 0.5 + Math.random() * 0.6,
      });
    }
  };
  // The gap gets a little tighter, and never moves further than you can fly.
  function add(x) {
    const room = Math.max(42, 64 - score * 0.8);
    const last = pencils.at(-1)?.mid ?? H / 2;
    const [low, high] = [room / 2 + 15, H - room / 2 - 15];
    const mid = clamp(last + (Math.random() * 2 - 1) * H * 0.36, low, high);
    pencils.push({ x, mid, room, past: false });
  }
  function flap() {
    bird.v = -86;
    bird.flap = 0;
  }
  function start() {
    // Not in the same moment as falling, or you'd never see your score.
    if (on || clock - ended < 0.6) return;
    on = true;
    score = 0;
    speed = 46;
    pencils = [];
    bits = [];
    fell = -9;
    bird.y = H * 0.42;
    add(W + 30);
    flap();
    node.classList.add("on");
    node.setAttribute(
      "aria-label",
      "Flying. Space bar flaps. Escape stops it.",
    );
    quit.hidden = false;
    said.textContent = "Tap to flap.";
    wake();
  }
  const count = () => (score === 1 ? "One pencil." : `${score} pencils.`);
  function stop(words) {
    if (!on) return;
    on = false;
    ended = clock;
    node.classList.remove("on");
    node.setAttribute(
      "aria-label",
      "A paper crane. Press the space bar to fly again.",
    );
    quit.hidden = true;
    best = Math.max(best, score);
    said.textContent = words;
    wake();
  }
  function play(dt) {
    if (fell > 0) {
      // It comes down like paper does.
      const t = clock - fell;
      bird.v = Math.min(60, bird.v + 220 * dt);
      bird.y += bird.v * dt;
      if (t > 0.75 || bird.y > H + 8)
        stop(
          score > best && best > 0
            ? `${count()} That’s your best.`
            : `${count()} Tap to go again.`,
        );
      return;
    }
    bird.flap += dt;
    bird.v = Math.min(120, bird.v + 265 * dt);
    bird.y += bird.v * dt;
    speed = Math.min(74, 46 + score * 1.1);
    dots = (dots + speed * dt * 0.35) % 12;
    const x = X();
    for (const p of pencils) {
      p.x -= speed * dt;
      if (!p.past && p.x + WIDE < x - 5) {
        p.past = true;
        score++;
      }
      const near = p.x < x + 6 && p.x + WIDE > x - 5;
      // Its body counts. The tips of its wings and tail don't.
      const off = Math.abs(bird.y - p.mid) + 3.5;
      if (near && off > p.room / 2) {
        fell = clock;
        bird.v = -30;
        scraps(x, bird.y, 22);
      }
    }
    pencils = pencils.filter((p) => p.x > -WIDE - 2);
    const apart = clamp(W * 0.42, 62, 84);
    if (pencils.at(-1).x < W + 14 - apart) add(W + 14);
    if (bird.y > H - 4) ((fell = clock), scraps(x, H - 5, 22));
    if (bird.y < 5) ((bird.y = 5), (bird.v = Math.max(0, bird.v)));
  }

  function tick(dt) {
    if (!W) return false;
    clock += dt;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, W, H);
    // dot grid paper, sliding by
    pen.fillStyle = "#4a4d55";
    for (let x = 6 - dots; x < W; x += 12)
      for (let y = 6; y < H; y += 12) pen.fillRect(Math.round(x), y, 1, 1);
    pen.fillStyle = "#fff";
    if (on) play(dt);
    for (const p of pencils) {
      pencil(p.x, p.mid - p.room / 2, -1);
      pencil(p.x, p.mid + p.room / 2, 1);
    }
    if (on) {
      const wing =
        fell > 0 ? 0 : bird.flap < 0.09 ? 2 : bird.flap < 0.2 ? 1 : 0;
      put(CRANE[wing], X(), bird.y);
      const wide = `${score}`.length * 8 - 2;
      pen.fillStyle = "#000";
      pen.fillRect(Math.round(W / 2 - wide / 2) - 3, 5, wide + 6, 16);
      pen.fillStyle = "#fff";
      number(score, Math.round(W / 2 - wide / 2), 8);
    } else if (clock - ended > 0.6 || ended < 0) {
      // Waiting. It hangs there and beats its wings now and then.
      if (pencils.length && clock - ended > 2.4) pencils = [];
      const beat = still ? 9 : (clock * 1.1) % 1;
      const y = H * 0.46 + (still ? 0 : Math.sin(clock * 2.1) * 3);
      if (!pencils.length) {
        pen.save();
        pen.translate(Math.round(W / 2), Math.round(y));
        pen.scale(2, 2);
        put(CRANE[beat < 0.14 ? 2 : beat < 0.28 ? 1 : 0], 0, 0);
        pen.restore();
      }
    }
    for (const b of bits) {
      b.t -= dt;
      b.vy += 70 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.t > 0) pen.fillRect(b.x | 0, b.y | 0, 1, 1);
    }
    bits = bits.filter((b) => b.t > 0);
    return on || bits.length > 0 || !still;
  }

  /* While you're flying, any touch is a flap, right when it lands. Before that
     it takes a real tap, so scrolling past doesn't start it. */
  let down = null;
  node.onpointerdown = (event) => {
    if (event.button) return;
    down = [event.clientX, event.clientY];
    if (on && fell < 0) flap();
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
    else if (go && !event.repeat) on ? fell < 0 && flap() : start();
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
    bird.y = H / 2;
    if (on) stop(count());
  });
  scene(node, tick);
}
