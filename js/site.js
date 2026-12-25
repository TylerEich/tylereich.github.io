// Pictures start as drawings and play by themselves when they come into view.
// style.css holds the finished look, so without this script or with reduced
// motion everything is simply finished. The buttons play it for anyone.

document.getElementById("year").textContent = new Date().getFullYear();

const auto = document.documentElement.classList.contains("draw");
const clamp = (n) => Math.min(1, Math.max(0, n));
const smooth = (n) => n * n * (3 - 2 * n);

// Run fn once, when enough of el is on screen.
function whenSeen(el, share, fn) {
  const watch = new IntersectionObserver(
    (list) => {
      if (!list.some((e) => e.intersectionRatio >= share)) return;
      watch.disconnect();
      fn();
    },
    { threshold: share },
  );
  watch.observe(el);
}

/* ---------- The devices ---------- */

// Give each device its thickness and the dashed lines between layers.
for (const dev of document.querySelectorAll(".dev")) {
  const face = dev.querySelector(".face"),
    mid = dev.querySelector(".mid");
  for (let i = 0; i < 8; i++) {
    const slab = document.createElement("div");
    slab.className = "slab";
    slab.style.setProperty("--i", i);
    dev.insertBefore(slab, face);
  }
  const inset = "calc(var(--r)*.3)",
    far = "calc(100% - var(--r)*.3)";
  for (const [l, t] of [
    [inset, inset],
    [far, inset],
    [inset, far],
    [far, far],
  ]) {
    const post = document.createElement("div");
    post.className = "post";
    post.style.setProperty("--pl", l);
    post.style.setProperty("--pt", t);
    dev.insertBefore(post, mid);
  }
}

// p: 0 = drawing in layers, 1 = finished device.
function paint(stage, p) {
  const turn = smooth(clamp((p - 0.04) / 0.56)),
    close = smooth(clamp((p - 0.08) / 0.42));
  const solid = smooth(clamp((p - 0.42) / 0.2)),
    wipe = clamp((p - 0.62) / 0.34);
  const set = (k, v) => stage.style.setProperty(k, v);
  set("--q", (1 - turn).toFixed(4));
  set("--e", (1 - close).toFixed(4));
  set("--solid", solid.toFixed(3));
  set("--wipe", (wipe * 100).toFixed(2) + "%");
  set("--wn", wipe.toFixed(4));
  set("--ev", wipe > 0 && wipe < 1 ? "visible" : "hidden");
  set("--wv", wipe < 1 ? "visible" : "hidden");
}

for (const scene of document.querySelectorAll(".scene")) {
  const stage = scene.querySelector(".stage"),
    button = scene.querySelector(".again");
  let p = auto ? 0 : 1,
    goal = p,
    frame = 0,
    last = 0;
  const step = (now) => {
    const time = goal ? 3000 : 1500;
    const move = Math.min(now - last, 50) / time;
    last = now;
    p = goal ? Math.min(1, p + move) : Math.max(0, p - move);
    paint(stage, p);
    frame = p === goal ? 0 : requestAnimationFrame(step);
  };
  const go = (to) => {
    goal = to;
    button.textContent = to ? "Take it apart" : "Put it together";
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  };
  button.textContent = p ? "Take it apart" : "Put it together";
  button.hidden = false;
  button.addEventListener("click", () => go(goal ? 0 : 1));
  if (!auto) continue;
  paint(stage, 0);
  // A moment to see the drawing first.
  whenSeen(stage, 0.6, () => setTimeout(() => go(1), 500));
}

// Finished devices turn a little as the page scrolls past them.
if (auto) {
  const stages = [...document.querySelectorAll(".stage")];
  let queued = 0;
  const turn = () => {
    queued = 0;
    for (const stage of stages) {
      const { top, height } = stage.getBoundingClientRect();
      const off = (top + height / 2 - innerHeight / 2) / innerHeight;
      if (Math.abs(off) < 1.2)
        stage.style.setProperty(
          "--turn",
          Math.max(-1, Math.min(1, off * 1.4)).toFixed(3),
        );
    }
  };
  addEventListener("scroll", () => (queued ||= requestAnimationFrame(turn)), {
    passive: true,
  });
  turn();
}

/* ---------- The three demos ---------- */

const wide = matchMedia("(min-width: 1000px)");

// Play a list of [when in milliseconds, what to do]. Playing again starts over.
function player(root, scene, share, reset, plan) {
  const button = root.querySelector(".again");
  let timers = [];
  const play = () => {
    timers.forEach(clearTimeout);
    reset();
    timers = plan().map(([at, fn]) => setTimeout(fn, at));
  };
  button.hidden = false;
  button.addEventListener("click", play);
  if (!auto) return;
  reset();
  whenSeen(scene, share, play);
}

// The steps under a demo show one at a time. The button opens the whole list.
function steps(root) {
  const lines = [...root.querySelectorAll(".log li")];
  const more = root.querySelector(".more");
  more.hidden = false;
  more.addEventListener("click", () => {
    const all = root.querySelector(".log").classList.toggle("all");
    more.setAttribute("aria-expanded", all);
    more.textContent = all ? "Show one at a time" : "Read every step";
  });
  return (n) => lines.forEach((l, i) => l.classList.toggle("now", i === n));
}

/* Helpers build the parts of a form side by side, then I check it. */
{
  const crew = document.getElementById("crew"),
    bench = crew.querySelector(".bench"),
    parts = [...bench.querySelectorAll(".bk")],
    pins = [...bench.querySelectorAll(".pin")];
  const say = steps(crew);
  const part = (n) => parts.find((p) => p.dataset.n === n);
  const pin = (who) => pins.find((p) => p.dataset.h === who);
  // Outlines: where a part is built, and where it goes.
  for (const p of parts)
    for (const kind of ["seat", "slot"]) {
      const mark = document.createElement("div");
      mark.className = kind;
      mark.dataset.n = p.dataset.n;
      mark.style.cssText = p.style.cssText;
      p.parentNode.insertBefore(mark, parts[0]);
    }
  const num = (el, k) => +getComputedStyle(el).getPropertyValue(k);
  const go = (who, x, y, z = 0) => {
    const { style } = pin(who);
    style.setProperty("--px", x);
    style.setProperty("--py", y);
    style.setProperty("--pz", z);
  };
  // Stand on a part, where it is built (f) or where it goes.
  const stand = (who, n, f, z) => {
    const p = part(n);
    go(
      who,
      num(p, f ? "--fx" : "--x") + num(p, "--w") * 0.72,
      num(p, f ? "--fy" : "--y") + num(p, "--h") * 0.5,
      z,
    );
  };
  const home = (who) => {
    const x = wide.matches
      ? { 1: -60, 2: -26, 3: 8, me: 126 }
      : { 1: -30, 2: 18, 3: 66, me: 120 };
    go(who, x[who], who === "me" ? 84 : 126);
  };
  // One helper, one part: walk over, build it, carry it in, set it down.
  const job = (who, n, at, line) => [
    [at, () => stand(who, n, true)],
    [
      at + 700,
      () => (pin(who).classList.add("busy"), part(n).classList.add("made")),
    ],
    [
      at + 1950,
      () => {
        pin(who).classList.remove("busy");
        part(n).classList.add("up");
        stand(who, n, true, 18);
      },
    ],
    [at + 2350, () => (part(n).classList.add("on"), stand(who, n, false, 18))],
    [
      at + 3000,
      () => (
        part(n).classList.remove("up"),
        stand(who, n, false, 0),
        say(line)
      ),
    ],
  ];

  player(
    crew,
    bench,
    0.7,
    () => {
      bench.classList.add("run");
      parts.forEach((p) =>
        p.classList.remove("on", "made", "up", "small", "flag"),
      );
      part("send").classList.add("small");
      pins.forEach((p) => (p.classList.remove("busy"), home(p.dataset.h)));
      say(0);
    },
    () => [
      ...job("1", "title", 900, 1),
      ...job("2", "dates", 1250, 2),
      ...job("3", "part", 1600, 3),
      ...job("1", "pay", 4400, 4),
      ...job("2", "send", 4850, 5),
      ...job("3", "note", 5300, 6),
      [7900, () => home("1")],
      [8350, () => home("2")],
      [8800, () => home("3")],
      [9000, () => stand("me", "send", false)],
      [9700, () => (part("send").classList.add("flag"), say(7))],
      [11400, () => (home("me"), stand("2", "send", false))],
      [12100, () => pin("2").classList.add("busy")],
      [
        12500,
        () => {
          part("send").classList.remove("flag", "small");
          say(8);
        },
      ],
      [13400, () => (pin("2").classList.remove("busy"), home("2"))],
      [13900, () => stand("me", "send", false)],
      [14800, () => say(9)],
      [15400, () => bench.classList.remove("run")],
    ],
  );
}

/* A change goes down the line: it fails once, then passes and goes live. */
{
  const line = document.getElementById("line"),
    scene = line.querySelector(".line3"),
    card = scene.querySelector(".card");
  const say = steps(line);
  const mark = (n, name, on) =>
    scene
      .querySelectorAll(`[data-a="${n}"]`)
      .forEach((el) => el.classList.toggle(name, on));
  // Where the phone is on the line. Each arch adds what has gone through it.
  let y = 345,
    trip = 0;
  const place = (to) => {
    y = to;
    const through = (arch) => clamp((y + 39 - arch) / 78) * 100 + "%";
    card.style.setProperty("--at", y.toFixed(2));
    card.style.setProperty("--body", through(60));
    card.style.setProperty("--shot", through(150));
  };
  const move = (to, ms, even) => {
    const from = y,
      start = performance.now(),
      mine = ++trip;
    const step = (now) => {
      if (mine !== trip) return;
      const t = clamp((now - start) / ms);
      place(from + (to - from) * (even ? t : smooth(t)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const pass = (n, arch, at, line) => [
    [at, () => (mark(n, "scan", true), move(arch + 45, 1500, true))],
    [at + 1500, () => (mark(n, "scan", false), mark(n, "ok", true), say(line))],
  ];

  player(
    line,
    scene,
    0.6,
    () => {
      scene.classList.add("run");
      scene.classList.remove("live");
      card.classList.add("broken");
      for (const n of [1, 2, 3])
        for (const c of ["ok", "scan", "stop"]) mark(n, c, false);
      trip++;
      place(wide.matches ? -110 : -16);
      say(0);
    },
    () => [
      [400, () => move(20, 1500)],
      [1900, () => (mark(1, "stop", true), say(1))],
      [3600, () => (mark(1, "stop", false), move(-8, 700))],
      [4500, () => (card.classList.remove("broken"), say(2))],
      [5600, () => move(15, 400)],
      ...pass(1, 60, 6000, 3),
      ...pass(2, 150, 7900, 4),
      ...pass(3, 240, 10100, 5),
      [12000, () => move(345, 700)],
      [12700, () => (scene.classList.add("live"), say(6))],
      [14200, () => scene.classList.remove("run")],
    ],
  );
}

/* The app comes apart into layers, bottom first. */
{
  const layers = document.getElementById("layers"),
    plates = [...layers.querySelectorAll(".plate")],
    button = layers.querySelector(".again");
  let open = !auto;
  const lift = (to) => {
    open = to;
    layers.style.setProperty("--lift", to ? 1 : 0);
    button.textContent = to ? "Put it together" : "Take it apart";
  };
  button.hidden = false;
  button.addEventListener("click", () => lift(!open));
  lift(open);
  if (auto) {
    layers.classList.add("run");
    plates.forEach((p) => p.classList.remove("real"));
    whenSeen(layers.querySelector("ul"), 0.45, () => {
      setTimeout(() => lift(true), 500);
      plates.forEach((p, i) =>
        setTimeout(() => p.classList.add("real"), 1500 + i * 500),
      );
    });
  }
}

for (const li of document.querySelectorAll(".help li"))
  if (auto) whenSeen(li, 0.8, () => li.classList.add("seen"));
