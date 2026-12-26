"use strict";
/* ---------- one more bug ----------
   A very small game in two colors. Little one-eyed things weave across the sky
   and dive at a paper plane. Everything in it is drawn below. */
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
  const EYE = [
    art(`..#####..
         .#######.
         ##.....##
         #...#...#
         ##.....##
         .#######.
         .#.#.#.#.
         #..#.#..#`),
    art(`..#####..
         .#######.
         ##.....##
         #..#....#
         ##.....##
         .#######.
         .#.#.#.#.
         .#.#.#.#.`),
  ];
  const MOTH = [
    art(`#.....#
         ##.#.##
         #.###.#
         ..#.#..
         .#...#.`),
    art(`.......
         .#.#.#.
         #######
         #.#.#.#
         ..#.#..`),
  ];
  const PLANE = art(`....#....
                     ....#....
                     ...#.#...
                     ...#.#...
                     ..#.#.#..
                     .#..#..#.
                     #########`);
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
  let F = 0; // how wide the part you play in is, in the middle
  let on = false; // playing
  let clock = 0;
  let ship = { x: 0, to: 0 };
  let bugs = [];
  let shots = [];
  let bits = [];
  let sky = [];
  let score = 0;
  let lives = 3;
  let wave = 0;
  let safe = 0;
  let load = 0;
  let hold = 0;
  let ended = -9;
  let keys = 0;
  const still = Hand.still;

  const put = (picture, x, y) => {
    x = Math.round(x - picture[0].length / 2);
    y = Math.round(y - picture.length / 2);
    picture.forEach((row, j) =>
      [...row].forEach((c, i) => c === "#" && pen.fillRect(x + i, y + j, 1, 1)),
    );
  };
  const number = (n, x, y) =>
    [...String(n)].forEach((c, k) =>
      [...NUMBERS[c]].forEach(
        (b, i) =>
          b === "1" &&
          pen.fillRect(x + k * 4 + (i % 3), y + ((i / 3) | 0), 1, 1),
      ),
    );
  const burst = (x, y, n = 14) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3;
      const v = 12 + Math.random() * 38;
      bits.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 14,
        t: 0.4 + Math.random() * 0.5,
      });
    }
  };
  function flock() {
    wave++;
    const n = Math.min(16, 4 + wave * 2);
    bugs = Array.from({ length: n }, (_, i) => ({
      i,
      t: -i * 0.24,
      kind: wave > 1 && i % 3 === 1 ? MOTH : EYE,
      dive: 0,
      x: W / 2,
      y: -10,
    }));
  }
  function start() {
    // Not in the same moment as losing, or you'd never see your score.
    if (on || clock - ended < 0.7) return;
    on = true;
    score = 0;
    lives = 3;
    wave = 0;
    safe = 1;
    hold = 0;
    shots = [];
    ship.to = W / 2;
    burst(W / 2, H * 0.4, 20);
    flock();
    node.classList.add("on");
    node.setAttribute(
      "aria-label",
      "A space game. Arrow keys move the plane. Escape stops it.",
    );
    quit.hidden = false;
    said.textContent = "Slide to move. The plane fires by itself.";
    wake();
  }
  function stop(words) {
    if (!on) return;
    on = false;
    keys = 0;
    down = null;
    ended = clock;
    node.classList.remove("on");
    node.setAttribute(
      "aria-label",
      "A small alien. Press Enter to play again.",
    );
    quit.hidden = true;
    bugs = [];
    shots = [];
    said.textContent = words;
    wake();
  }
  const count = () => (score === 1 ? "One bug fixed." : `${score} bugs fixed.`);

  const inside = (x) => clamp(x, (W - F) / 2 + 6, (W + F) / 2 - 6);
  function play(dt) {
    // Everything stops for a blink when you're hit.
    if ((hold -= dt) > 0) return;
    ship.to = inside(ship.to + keys * 105 * dt);
    ship.x += (ship.to - ship.x) * (1 - Math.exp(-dt * 16));
    const base = H - 12;
    load -= dt;
    if (load <= 0) {
      load = 0.27;
      shots.push({ x: ship.x, y: base - 5 });
    }
    shots.forEach((s) => (s.y -= 150 * dt));
    safe -= dt;
    const speed = 0.8 + wave * 0.09;
    for (const b of bugs) {
      b.t += dt * speed;
      if (b.dive) {
        // Down at the plane in a curve, then back in from the top.
        b.y += (42 + wave * 4) * dt;
        b.x +=
          (Math.sin(b.t * 5) * 26 + clamp((ship.x - b.x) * 2, -32, 32)) * dt;
        if (b.y > H + 8) ((b.dive = 0), (b.t = 0));
      } else {
        const t = Math.max(0, b.t);
        const a = Math.min(1, t / 1.4);
        // In from the two sides in turn, and across.
        const side = b.i % 2 ? 1 : -1;
        const x =
          W / 2 + side * Math.cos(t * 0.9) * (F / 2 - 12) * Math.cos(t * 0.13);
        const y = H * 0.27 + Math.sin(t * 1.8) * H * 0.15;
        b.x = mix(W / 2 + side * (F / 2 - 24), x, a);
        b.y = b.t < 0 ? -10 : mix(-10, y, a);
        if (t > 2 && Math.random() < dt * (0.1 + wave * 0.03)) b.dive = 1;
      }
      for (const s of shots) {
        if (
          s.gone ||
          b.gone ||
          Math.abs(s.x - b.x) > 5 ||
          Math.abs(s.y - b.y) > 5
        )
          continue;
        s.gone = b.gone = true;
        score++;
        burst(b.x, b.y);
      }
      if (
        !b.gone &&
        safe <= 0 &&
        Math.abs(b.x - ship.x) < 7 &&
        Math.abs(b.y - base) < 6
      ) {
        b.gone = true;
        lives--;
        safe = 1.6;
        hold = 0.13;
        burst(ship.x, base, 34);
      }
    }
    shots = shots.filter((s) => !s.gone && s.y > -4);
    bugs = bugs.filter((b) => !b.gone);
    if (lives <= 0) return stop(`${count()} There’s always one more.`);
    if (!bugs.length) flock();
  }

  function tick(dt) {
    if (!W) return false;
    clock += dt;
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, W, H);
    pen.fillStyle = "#fff";
    for (const s of sky) {
      if (on) s.y = (s.y + s.v * dt) % H;
      pen.globalAlpha = s.v / 26;
      pen.fillRect(s.x | 0, s.y | 0, 1, 1);
    }
    pen.globalAlpha = 1;
    const step = still && !on ? 0 : ((clock * 2.4) | 0) % 2;
    if (on) play(dt);
    if (on) {
      bugs.forEach((b) =>
        put(b.kind[(((clock + b.i * 0.1) * 5) | 0) % 2], b.x, b.y),
      );
      shots.forEach((s) =>
        pen.fillRect(Math.round(s.x), Math.round(s.y), 1, 3),
      );
      if (safe <= 0 || ((clock * 12) | 0) % 2) put(PLANE, ship.x, H - 12);
      const [left, right] = [Math.round((W - F) / 2), Math.round((W + F) / 2)];
      // The score sits beside the field when there's room.
      const roomy = W - F > 60;
      number(score, roomy ? left - 3 - 4 * `${score}`.length : left + 5, 5);
      // The life you just lost blinks before it goes.
      const lost = safe > 0.4 && lives < 3 && ((clock * 9) | 0) % 2 ? 1 : 0;
      for (let i = 0; i < lives + lost; i++)
        pen.fillRect(roomy ? right + 5 + i * 5 : right - 7 - i * 5, 5, 3, 5);
      if (F < W)
        for (let y = 3; y < H; y += 7)
          (pen.fillRect(left, y, 1, 1), pen.fillRect(right, y, 1, 1));
    } else {
      // Waiting. He bobs, and now and then he looks around.
      const y = H * 0.44 + (still ? 0 : Math.sin(clock * 2.2) * 3);
      pen.save();
      pen.translate(Math.round(W / 2), Math.round(y));
      pen.scale(2, 2);
      put(EYE[step && clock % 5 > 3.6 ? 1 : 0], 0.5, 0);
      pen.restore();
    }
    for (const b of bits) {
      b.t -= dt;
      b.vy += 60 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.t > 0) pen.fillRect(b.x | 0, b.y | 0, 1, 1);
    }
    bits = bits.filter((b) => b.t > 0);
    return on || bits.length > 0 || !still;
  }

  const along = (event) =>
    ((event.clientX - node.getBoundingClientRect().left) / node.clientWidth) *
    W;
  let down = null;
  node.onpointerdown = (event) => {
    if (event.button) return;
    down = [event.clientX, event.clientY];
    if (!on) return;
    ship.to = inside(along(event));
  };
  node.onpointermove = (event) => {
    if (on && (event.pointerType === "mouse" || event.buttons))
      ship.to = inside(along(event));
  };
  node.onpointerup = (event) => {
    if (
      on ||
      !down ||
      Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 10
    )
      return;
    start();
    ship.to = inside(along(event));
  };
  node.onkeydown = (event) => {
    const { key } = event;
    if (!on && (key === "Enter" || key === " ")) start();
    else if (on && key === "Escape") stop(count());
    else if (on && key === "ArrowLeft") keys = -1;
    else if (on && key === "ArrowRight") keys = 1;
    else return;
    event.preventDefault();
  };
  node.onkeyup = ({ key }) => {
    if (key === "ArrowLeft" || key === "ArrowRight") keys = 0;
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
    F = Math.min(W, 160);
    ship.x = ship.to = W / 2;
    sky = Array.from({ length: Math.round((W * H) / 900) }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      v: 5 + Math.random() * 13,
    }));
  });
  scene(node, tick);
}
