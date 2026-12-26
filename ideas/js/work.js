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
  /* You look down on the ring a little, so the far side shows over the top. The
     pictures are printed on both sides: past edge-on, you see the other one. */
  const TILT = 0.27;
  function place() {
    const R = (wide / 2 / Math.tan(Math.PI / N)) * 1.06;
    shots.forEach((shot, i) => {
      let off = wrap(i - pos.at);
      if (off > N / 2) off -= N;
      const a = off * STEP;
      const c = Math.cos(a);
      const back = (1 - c) * R;
      const turned = c < 0 ? a - Math.PI * Math.sign(a) : a;
      shot.style.zIndex = Math.round(c * 50) + 50;
      shot.style.transform = `translate3d(${(Math.sin(a) * R).toFixed(1)}px, ${(-back * TILT).toFixed(1)}px, ${(-back).toFixed(1)}px) rotateY(${((turned * 180) / Math.PI).toFixed(2)}deg)`;
      shot.style.setProperty("--dim", ((1 - c) * 0.33).toFixed(3));
    });
    face(wrap(Math.round(pos.at)));
  }
  const go = (to) => {
    pos.to = to;
    wake();
  };

  if (!Hand.still) {
    ring.classList.add("round");
    // It spins in the first time.
    pos.at = -3.4;
    fit(ring, () => {
      wide = shots[0].offsetWidth;
      ring.style.perspective = `${wide * 3.5}px`;
      place();
    });
    scene(ring, (dt) => {
      if (hold) return false;
      const moving = pos.tick(dt);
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
      if (!hold || event.pointerId !== hold.id) return;
      const dx = event.clientX - hold.x;
      if (!slid && Math.abs(dx) < 7) return;
      if (!slid) {
        slid = true;
        nudge.used();
        ring.setPointerCapture(event.pointerId);
      }
      hold.moves.push([event.timeStamp, event.clientX]);
      hold.moves = hold.moves.slice(-5);
      pos.at = hold.from - dx / (wide * 0.92);
      place();
    });
    const let_go = () => {
      if (!hold) return;
      const [a, b] = [hold.moves[0], hold.moves.at(-1)];
      // A flick keeps going, by how fast you let go.
      const v = slid
        ? -((b[1] - a[1]) / Math.max(12, b[0] - a[0]) / (wide * 0.92)) * 1000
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
      pos.v += 2.4;
      wake();
    },
    2,
  );
  ring.dataset.rest = "";
  shots.forEach((shot, i) => {
    shot.addEventListener("click", (event) => {
      if (slid && event.detail) return void (slid = false);
      nudge.used();
      if (Hand.still || i === front) return look(i);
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
