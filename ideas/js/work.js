"use strict";
/* ---------- the old work ----------
   A ring of pictures. Swipe to spin it, tap one to look closer. */
{
  const ring = $(".ring");
  const shots = $$(".shot", ring);
  const label = $("#which");
  const N = shots.length;
  const STEP = (Math.PI * 2) / N;
  const pos = new Spring(0, 74, 15.5); // which picture is in front, and in between
  const wrap = (n) => ((n % N) + N) % N;
  const nameOf = (shot) => $("img", shot).alt;
  let front = -1;
  let wide = 0;
  let hold = null;
  let slid = false;

  function face(i) {
    if (i === front) return;
    front = i;
    shots.forEach((s, k) => (s.tabIndex = k === i ? 0 : -1));
    label.textContent = nameOf(shots[i]);
  }
  /* ---------- five ways to show them (only in this preview) ---------- */
  const near = (i) => {
    let off = wrap(i - pos.at);
    return off > N / 2 ? off - N : off;
  };
  // The same bit of disorder every time.
  const odd = (i, n) => (((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1 * 2 - 1;
  const deg = (a) => `${((a * 180) / Math.PI).toFixed(2)}deg`;
  const px = (n) => `${n.toFixed(1)}px`;
  const set = (shot, z, transform, dim) => {
    shot.style.zIndex = z;
    shot.style.transform = transform;
    shot.style.setProperty("--dim", dim.toFixed(3));
  };
  const deal = shots.map(() => new Spring(0, 60, 12.5));
  let area = [0, 0];
  const WAYS = {
    Ring: {
      far: 0.92,
      from: 3.4,
      put(shot, i) {
        const R = (wide / 2 / Math.tan(Math.PI / N)) * 1.06;
        const a = near(i) * STEP;
        const c = Math.cos(a);
        const back = (1 - c) * R;
        const turned = c < 0 ? a - Math.PI * Math.sign(a) : a;
        set(shot, Math.round(c * 50) + 50, `translate3d(${px(Math.sin(a) * R)}, ${px(-back * 0.27)}, ${px(-back)}) rotateY(${deg(turned)})`, (1 - c) * 0.33);
      },
    },
    // On a big wheel, the middle of it far below.
    Fan: {
      far: 0.74,
      from: 3,
      put(shot, i) {
        const off = near(i);
        const a = off * 0.37;
        const R = wide * 2.05;
        const mid = smooth(clamp(1 - Math.abs(off)));
        shot.style.visibility = Math.abs(off) > 4 ? "hidden" : "";
        set(shot, 60 - Math.round(Math.abs(off) * 4), `translate3d(${px(Math.sin(a) * R)}, ${px((1 - Math.cos(a)) * R - mid * wide * 0.03)}, 0) rotate(${deg(a)}) scale(${mix(0.84, 1, mid).toFixed(4)})`, Math.min(0.5, Math.abs(off) * 0.17));
      },
    },
    // Prints in a loose stack. The top one slides out and goes to the bottom.
    Pile: {
      far: 1.7,
      from: 3,
      put(shot, i) {
        const d = wrap(i - pos.at);
        const f = d > N - 1 ? N - d : 0; // on its way out
        const out = Math.sin(f * Math.PI);
        const own = odd(i, 1) * 5.2;
        const x = odd(i, 2) * wide * 0.035 - out * wide * 1.04;
        const y = odd(i, 3) * wide * 0.03 + (f > 0.5 ? 0 : out * -wide * 0.05);
        set(shot, f && f < 0.5 ? 60 : f ? 1 : 50 - Math.ceil(d - 1e-6), `translate3d(${px(x)}, ${px(y)}, 0) rotate(${(own - out * 9).toFixed(2)}deg) scale(${(0.93 + (f && f < 0.5 ? out * 0.03 : 0)).toFixed(4)})`, f ? out * 0.1 : Math.min(0.12, d * 0.03));
      },
    },
    // A sketchbook, with one stuck on every page.
    Book: {
      far: 1.1,
      from: 2,
      put(shot, i) {
        const off = near(i);
        const t = clamp(-off);
        const a = -Math.PI * smooth(t);
        const both = innerWidth > wide * 2.1; // room for the left page too
        const turning = t > 0.001 && t < 0.999;
        shot.style.visibility = Math.abs(off) > 4 ? "hidden" : "";
        set(shot, turning ? 70 + (t < 0.5 ? -i % 2 : 0) : 50 - Math.round(Math.abs(off)), `translate3d(${px(both ? wide / 2 : 0)}, 0, 0) rotateY(${deg(a)})`, Math.sin(-a) * 0.3);
        ring.style.setProperty("--spine", both ? "0px" : px(-wide / 2));
      },
    },
    // All of them at once, laid out on the desk.
    Spread: {
      all: true,
      put(shot, i) {
        const [w, h] = area;
        const cols = w / h > 1.25 ? 4 : 2;
        const rows = Math.ceil(N / cols);
        const [cw, ch] = [Math.min(w * 0.96, 1120) / cols, (h * 0.97) / rows];
        const size = Math.min(cw * 0.94, ch * 1.6 * (cols === 2 ? 1.16 : 1.08));
        const r = Math.floor(i / cols);
        const last = r === rows - 1 ? (cols * rows - N) / 2 : 0; // a short row sits in the middle
        const x = (i % cols + last - (cols - 1) / 2) * cw + odd(i, 5) * cw * 0.045;
        const y = (r - (rows - 1) / 2) * ch + odd(i, 6) * ch * 0.09 + h * 0.03;
        const k = deal[i].at;
        set(shot, 20 + ((i * 7) % N), `translate3d(${px(mix(x * 0.2, x, k))}, ${px(mix(h * 1.1, y, k))}, 0) rotate(${(odd(i, 7) * 3.4 + (1 - k) * 34 * odd(i, 8)).toFixed(2)}deg) scale(${((size / wide) * (1 + (1 - k) * 0.25)).toFixed(4)})`, 0);
      },
    },
  };
  let way = "Ring";
  function place() {
    area = [ring.clientWidth, ring.clientHeight];
    shots.forEach((shot, i) => WAYS[way].put(shot, i));
    face(wrap(Math.round(pos.at)));
    if (WAYS[way].all) shots.forEach((s) => (s.tabIndex = 0));
  }
  const show_way = (name) => {
    way = name;
    ring.dataset.way = name;
    shots.forEach((s) => (s.style.visibility = ""));
    pos.at = pos.to - (WAYS[name].from ?? 0);
    pos.v = 0;
    deal.forEach((s) => ((s.at = s.v = 0), (s.to = 1)));
    since = 0;
    for (const b of $$(".ways button")) b.setAttribute("aria-pressed", b.textContent === name);
    $("#which").classList.toggle("off", !!WAYS[name].all || name === "Book");
    place();
    wake();
  };
  let since = 0;
  shots.forEach((shot) => {
    const back = make("span", "back");
    shot.append(make("span", "name", nameOf(shot)), back);
  });
  ring.append(make("span", "coil"));
  {
    const bar = make("div", "ways");
    bar.append(make("span", "", "Compare:"));
    for (const name of Object.keys(WAYS)) {
      const b = make("button", "", name);
      b.type = "button";
      b.onclick = () => show_way(name);
      bar.append(b);
    }
    $("#work .page").append(bar);
  }
  const go = (to) => {
    pos.to = to;
    wake();
  };

  if (!Hand.still) {
    ring.classList.add("round");
    // It spins in the first time.
    fit(ring, () => {
      wide = shots[0].offsetWidth;
      ring.style.perspective = `${wide * 3.5}px`;
      show_way(way);
    });
    scene(ring, (dt) => {
      if (hold && !WAYS[way].all) return false;
      since += dt;
      const dealt = WAYS[way].all && deal.map((s, i) => since > i * 0.055 ? s.tick(dt) : true).some(Boolean);
      const moving = pos.tick(dt) || dealt;
      if (moving) place();
      return moving;
    });
    ring.addEventListener("pointerdown", (event) => {
      if (event.button || !event.isPrimary) return;
      hold = {
        id: event.pointerId,
        x: event.clientX,
        from: pos.at,
        moves: [[event.timeStamp, event.clientX]],
      };
      slid = false;
    });
    ring.addEventListener("pointermove", (event) => {
      if (!hold || event.pointerId !== hold.id || WAYS[way].all) return;
      const dx = event.clientX - hold.x;
      if (!slid && Math.abs(dx) < 7) return;
      if (!slid) {
        slid = true;
        nudge.used();
        ring.setPointerCapture(event.pointerId);
      }
      hold.moves.push([event.timeStamp, event.clientX]);
      hold.moves = hold.moves.slice(-5);
      pos.at = hold.from - dx / (wide * WAYS[way].far);
      place();
    });
    const let_go = () => {
      if (!hold) return;
      const [a, b] = [hold.moves[0], hold.moves.at(-1)];
      // A flick keeps going, by how fast you let go.
      const v = slid
        ? -((b[1] - a[1]) / Math.max(12, b[0] - a[0]) / (wide * WAYS[way].far)) * 1000
        : 0;
      hold = null;
      if (!slid) return;
      pos.v = clamp(v, -14, 14);
      go(Math.round(pos.at + clamp(v * 0.24, -4, 4)));
    };
    ring.addEventListener("pointerup", let_go);
    ring.addEventListener("pointercancel", let_go);
  }
  const nudge = hint(
    ring,
    () => {
      if (WAYS[way].all) return;
      pos.v += way === "Ring" ? 2.4 : 1.6;
      wake();
    },
    2,
  );
  ring.dataset.rest = "";
  shots.forEach((shot, i) => {
    shot.addEventListener("click", (event) => {
      if (slid && event.detail) return void (slid = false);
      nudge.used();
      if (Hand.still || i === front || WAYS[way].all) return look(i);
      let off = wrap(i - pos.at);
      if (off > N / 2) off -= N;
      go(Math.round(pos.at + off));
    });
  });
  ring.addEventListener("keydown", (event) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by || Hand.still) return;
    event.preventDefault();
    go(Math.round(pos.to) + by);
    shots[wrap(Math.round(pos.to))].focus({ preventScroll: true });
  });

  /* ---------- up close ----------
     Pinch, double-tap or scroll to zoom. Slide sideways for the next one, and
     down to put it back. */
  const box = $("#look");
  const big = $("img", box);
  const said = $("p", box);
  let which = 0;
  let view = { x: 0, y: 0, z: 1 };
  let quick = 0;
  const fingers = new Map();
  const show = (ease = false) => {
    big.style.transition = ease
      ? "transform .28s cubic-bezier(.2,.8,.2,1)"
      : "";
    big.style.transform = `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.z})`;
  };
  // Never lets the picture drift off the screen.
  const keep = () => {
    const [x, y] = [
      Math.max(0, (big.offsetWidth * view.z - innerWidth) / 2),
      Math.max(0, (big.offsetHeight * view.z - innerHeight) / 2),
    ];
    view.x = clamp(view.x, -x, x);
    view.y = clamp(view.y, -y, y);
  };
  const zoom = (z, cx, cy) => {
    z = clamp(z, 1, 5);
    const [ox, oy] = [cx - innerWidth / 2, cy - innerHeight / 2];
    const k = z / view.z;
    view = { x: ox - (ox - view.x) * k, y: oy - (oy - view.y) * k, z };
  };
  function fill(i) {
    which = wrap(i);
    const small = $("img", shots[which]);
    big.src = small.dataset.big;
    big.alt = small.alt;
    big.width = small.dataset.wide;
    big.height = small.dataset.wide * 0.625;
    said.replaceChildren(make("b", "", small.alt));
    const links = small.dataset.links ? JSON.parse(small.dataset.links) : [];
    for (const [text, href] of links)
      said.append(Object.assign(make("a", "", text), { href }));
    view = { x: 0, y: 0, z: 1 };
    show();
  }
  function look(i) {
    fill(i);
    const from = $("img", shots[i]).getBoundingClientRect();
    box.showModal();
    if (Hand.still || !big.animate) return;
    const to = big.getBoundingClientRect();
    big.animate(
      [
        {
          transform: `translate(${from.left + from.width / 2 - to.left - to.width / 2}px, ${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})`,
        },
        { transform: "none" },
      ],
      { duration: 420, easing: "cubic-bezier(.2,.85,.25,1)" },
    );
  }
  const next = (by) => {
    fill(which + by);
    if (!Hand.still) {
      go(Math.round(pos.to) + by);
      big.animate?.(
        [
          { transform: `translateX(${by * 70}px)`, opacity: 0 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 260, easing: "ease-out" },
      );
    }
  };
  $("button", box).onclick = () => box.close();
  box.addEventListener("click", (event) => event.target === box && box.close());
  box.onkeydown = ({ key }) => {
    if (key === "ArrowLeft") next(-1);
    if (key === "ArrowRight") next(1);
  };
  box.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      zoom(
        view.z * Math.exp(-event.deltaY * 0.004),
        event.clientX,
        event.clientY,
      );
      keep();
      show();
    },
    { passive: false },
  );
  big.onpointerdown = (event) => {
    if (event.button) return;
    big.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    big.start = { x: event.clientX, y: event.clientY, moved: false };
  };
  big.onpointermove = (event) => {
    const old = fingers.get(event.pointerId);
    if (!old) return;
    const now = [event.clientX, event.clientY];
    if (fingers.size === 2) {
      const other = [...fingers].find(([id]) => id !== event.pointerId)[1];
      const far = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
      zoom(
        (view.z * far(now)) / far(old),
        (now[0] + other[0]) / 2,
        (now[1] + other[1]) / 2,
      );
      big.start.moved = "pinch";
    }
    view.x += (now[0] - old[0]) / fingers.size;
    view.y += (now[1] - old[1]) / fingers.size;
    if (Math.hypot(now[0] - big.start.x, now[1] - big.start.y) > 8)
      big.start.moved ||= true;
    fingers.set(event.pointerId, now);
    show();
  };
  big.onpointerup = big.onpointercancel = (event) => {
    if (!fingers.delete(event.pointerId) || fingers.size) return;
    const { x, y, moved } = big.start;
    const [dx, dy] = [event.clientX - x, event.clientY - y];
    if (!moved) {
      const twice = event.timeStamp - quick < 320;
      quick = twice ? 0 : event.timeStamp;
      if (twice) {
        if (view.z > 1.05) view = { x: 0, y: 0, z: 1 };
        else zoom(2.7, event.clientX, event.clientY);
      }
    } else if (view.z <= 1.05 && moved !== "pinch") {
      if (Math.abs(dy) > 90 && Math.abs(dy) > Math.abs(dx)) return box.close();
      if (Math.abs(dx) > 50) return next(dx < 0 ? 1 : -1);
    }
    keep();
    show(true);
  };
  big.draggable = false;
}
