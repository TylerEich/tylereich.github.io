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

/* ---------- The two demos ---------- */

// Play a list of [milliseconds to wait, what to do]. Playing again starts over.
function player(root, reset, steps) {
  const button = root.querySelector(".again");
  let timer = 0;
  const play = () => {
    clearTimeout(timer);
    reset();
    let i = 0;
    const next = () => {
      const step = steps[i++];
      if (!step) return;
      timer = setTimeout(() => {
        step[1]();
        next();
      }, step[0]);
    };
    next();
  };
  button.hidden = false;
  button.addEventListener("click", play);
  if (!auto) return;
  reset();
  whenSeen(root.querySelector(".bench, ol"), 0.6, play);
}

const crew = document.getElementById("crew");
const block = (n) => crew.querySelector(`[data-n=${n}]`);
const lines = [...crew.querySelectorAll(".log li")];
const tags = [...crew.querySelectorAll(".tag")];
const homes = tags.map((t) => [
  t.style.getPropertyValue("--tx"),
  t.style.getPropertyValue("--ty"),
]);
const send = (who, x, y) => {
  const tag = crew.querySelector(`[data-h="${who}"]`);
  tag.style.setProperty("--tx", x);
  tag.style.setProperty("--ty", y);
};
// Send a helper to a block, a little right of its middle.
const toward = (who, n) => {
  const at = (k) => +block(n).style.getPropertyValue(k);
  send(who, at("--x") + at("--w") * 0.8, at("--y") + at("--h") * 0.6);
};
const home = (who) => {
  const i = tags.findIndex((t) => t.dataset.h === who);
  send(who, ...homes[i]);
};
const say = (n) => lines.forEach((l, i) => l.classList.toggle("at", i === n));
const build = (...names) => names.forEach((n) => block(n).classList.add("on"));

player(crew, () => {
  crew.classList.add("run");
  for (const b of crew.querySelectorAll(".bk"))
    b.classList.remove("on", "small", "flag");
  tags.forEach((t) => home(t.dataset.h));
  say(-1);
}, [
  [700, () => say(0)],
  [900, () => toward("1", "bar")],
  [350, () => toward("2", "in")],
  [350, () => toward("3", "out")],
  [400, () => (build("bar"), toward("1", "name"))],
  [700, () => (build("name"), say(1))],
  [500, () => (build("in"), home("2"), say(2))],
  [700, () => (build("out"), home("3"), say(3))],
  [200, () => toward("1", "lunch")],
  [
    900,
    () => {
      block("lunch").classList.add("small");
      build("lunch");
      say(4);
    },
  ],
  [700, () => (home("1"), toward("me", "lunch"))],
  [900, () => (block("lunch").classList.add("flag"), say(5))],
  [1700, () => (home("me"), toward("1", "lunch"))],
  [900, () => (block("lunch").classList.remove("small", "flag"), say(6))],
  [900, () => home("1")],
  [700, () => (say(7), crew.classList.remove("run"))],
]);

const gate = document.getElementById("gate");
const gateSteps = [];
for (const part of gate.querySelectorAll("li")) {
  gateSteps.push([300, () => part.classList.add("on")]);
  for (const check of part.querySelectorAll(".ck"))
    gateSteps.push([550, () => check.classList.add("on")]);
}
player(
  gate,
  () => {
    gate.classList.add("run");
    for (const el of gate.querySelectorAll(".on")) el.classList.remove("on");
  },
  gateSteps,
);
