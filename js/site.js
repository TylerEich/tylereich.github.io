// The devices in the work section start as drawings and turn into the real
// apps as you scroll. style.css holds the finished look, so without this script
// or with reduced motion they are simply finished.

document.getElementById("year").textContent = new Date().getFullYear();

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

const clamp = (n) => Math.min(1, Math.max(0, n));
const smooth = (n) => n * n * (3 - 2 * n);
const wide = matchMedia("(min-width:960px)");
const topOf = (el) => el.getBoundingClientRect().top;

// Where each picture should be, 0 = drawing, 1 = finished, from the scroll position.
const goals = {
  1: (track, vh) =>
    wide.matches
      ? scrollY /
        Math.max(
          1,
          topOf(document.getElementById("work")) + scrollY - vh * 0.12,
        )
      : narrow(track, vh),
  2: (track, vh) =>
    wide.matches ? (vh * 0.82 - topOf(track)) / (vh * 0.74) : narrow(track, vh),
};
// On a phone the picture is pinned for a moment, and finishes just before it lets go.
function narrow(track, vh) {
  const start = Math.min(vh * 0.62, topOf(track) + scrollY),
    room = track.offsetHeight - track.firstElementChild.offsetHeight,
    end = 76 - room * 0.85;
  return (start - topOf(track)) / (start - end);
}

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

if (document.documentElement.classList.contains("draw")) {
  const scenes = [1, 2].map((n) => {
    const track = document.getElementById("track" + n);
    return {
      track,
      stage: track.querySelector(".stage"),
      goal: goals[n],
      now: 0,
      seen: n === 1,
    };
  });
  let frame = 0;
  const tick = () => {
    frame = 0;
    for (const s of scenes) {
      if (!s.seen) continue;
      const goal = clamp(s.goal(s.track, innerHeight));
      const gap = goal - s.now;
      s.now = Math.abs(gap) < 0.001 ? goal : s.now + gap * 0.16;
      paint(s.stage, s.now);
      if (s.now !== goal) ask();
    }
  };
  const ask = () => {
    frame ||= requestAnimationFrame(tick);
  };
  const watch = new IntersectionObserver(
    (list) => {
      for (const e of list)
        scenes.find((s) => s.track === e.target).seen = e.isIntersecting;
      ask();
    },
    { rootMargin: "60% 0px" },
  );
  for (const s of scenes) {
    paint(s.stage, 0);
    watch.observe(s.track);
  }
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  ask();
}
