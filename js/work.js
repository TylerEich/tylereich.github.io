"use strict";
/* ---------- the old work ----------
   A ring of paper, one sheet for each site. Every sheet has curled up its own
   way, and lies flat once it's in front. Swipe to turn the ring, tap a sheet to
   look closer. */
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

  /* How each sheet has curled. A fold is which way it rolls up (an angle, 0 is
     the right edge and a quarter turn is the bottom), how much of the sheet it
     takes, and how tight it is. Then how far the sheet leans, in degrees. */
  const LOOKS = [
    { folds: [[0.72, 0.15, 0.11]], lean: -0.8 },
    { folds: [[-2.45, 0.13, 0.1]], lean: 1 },
    { folds: [[1.52, 0.07, 0.07]], lean: -1.2 },
    { folds: [[-0.66, 0.16, 0.11]], lean: 0.5 },
    { folds: [[3.09, 0.08, 0.075]], lean: 1.1 },
    {
      folds: [
        [2.45, 0.15, 0.1],
        [0.75, 0.09, 0.08],
      ],
      lean: -0.5,
    },
    { folds: [[-0.78, 0.1, 0.08]], lean: 0.8 },
    { folds: [[0.05, 0.09, 0.08]], lean: -1.3 },
    { folds: [[-1.6, 0.06, 0.07]], lean: 1 },
    { folds: [[2.38, 0.17, 0.12]], lean: -1 },
    {
      folds: [
        [-0.72, 0.13, 0.1],
        [-2.42, 0.09, 0.08],
      ],
      lean: 0.6,
    },
  ];
  // In picture widths: the size of the paper, and the edge around the picture.
  const [EDGE, WIDE, TALL] = [0.03, 1.06, 0.685];
  const STAGES = 40; // from flat to curled
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const shadow = make("i", "floor");
  /* Each sheet is its own small drawing, and turning the ring only moves those
     around. One gets drawn again only while it's flattening or curling up. */
  const papers = shots.map(() => {
    const page = make("canvas");
    const fade = make("i");
    return { page, fade, pen: page.getContext("2d"), print: null, stage: -1 };
  });

  // The picture on matte paper, flat.
  function print(i) {
    const { page } = papers[i];
    const img = $("img", shots[i]);
    if (!img.complete || !img.naturalWidth) {
      img.loading = "eager";
      img.onload = () => draw_sheet(i, Math.max(0, papers[i].stage));
      return null;
    }
    const flat = make("canvas");
    flat.width = page.width;
    flat.height = page.height;
    const p = flat.getContext("2d");
    p.imageSmoothingQuality = "high";
    p.scale(flat.width / WIDE, flat.height / TALL);
    p.fillStyle = dark.matches ? "#e6e2d9" : "#fbfaf6";
    p.fillRect(0, 0, WIDE, TALL);
    p.drawImage(img, EDGE, EDGE, 1, 0.625);
    // Ink on paper never gets quite black.
    p.globalAlpha = 0.06;
    p.fillRect(0, 0, WIDE, TALL);
    return flat;
  }

  const trace = (pen, points) => {
    pen.beginPath();
    for (const [x, y] of points) pen.lineTo(x, y);
    pen.closePath();
  };
  const ink = (a) => `rgb(38 34 26 / ${a.toFixed(3)})`;
  function draw_sheet(i, stage) {
    const paper = papers[i];
    const { page, pen } = paper;
    paper.stage = stage;
    paper.print ??= print(i);
    if (!paper.print) return;
    const [W, H] = [page.width, page.height];
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, W, H);
    if (!stage) return pen.drawImage(paper.print, 0, 0);
    paper.ink ??= pen.createPattern(paper.print, "no-repeat");

    const unit = W / WIDE;
    const much = stage / STAGES;
    const whole = [
      [0, 0],
      [W, 0],
      [W, H],
      [0, H],
    ];
    const rolls = LOOKS[i % LOOKS.length].folds.map(([angle, takes, tight]) => {
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      const lift = takes * unit * much;
      const start =
        (W * dx + H * dy + Math.abs(dx) * W + Math.abs(dy) * H) / 2 - lift;
      const past = ([x, y]) => x * dx + y * dy - start;
      return { dx, dy, lift, start, past, tight: tight * unit };
    });
    trace(
      pen,
      rolls.reduce((rest, { past }) => cut(rest, (p) => 0.7 - past(p)), whole),
    );
    pen.fillStyle = paper.ink;
    pen.fill();
    // Past the fold it goes around a roll, in a few straight bands.
    const bands = 7;
    for (const { dx, dy, lift, start, past, tight } of rolls)
      for (let k = 0; k < bands; k++) {
        const [from, to] = [(k / bands) * lift, ((k + 1) / bands) * lift];
        const [a, b] = [from, to].map((d) => tight * Math.sin(d / tight));
        // How much shorter this band looks, and how far it has moved.
        const t = (b - a) / (to - from) - 1;
        const by = a - from - t * (start + from);
        pen.setTransform(
          1 + t * dx * dx,
          t * dx * dy,
          t * dx * dy,
          1 + t * dy * dy,
          by * dx,
          by * dy,
        );
        const under = t > -1 && k ? 0.7 : 0;
        trace(
          pen,
          cut(
            cut(whole, (p) => past(p) - from + under),
            (p) => to - past(p),
          ),
        );
        pen.fillStyle =
          t > -1 ? paper.ink : dark.matches ? "#d5d1c7" : "#f1eee7";
        pen.fill();
        // Matte: it only gets a little darker as it turns from the light.
        const dim = 0.13 * (1 - Math.cos((from + to) / 2 / tight));
        pen.fillStyle = ink(dim);
        pen.fill();
      }
  }

  /* You look down on the ring a little, so the far side shows over the top. The
     sheets are printed on both sides: past edge-on, you see the other one. */
  let size = {};
  function measure() {
    const [w, h] = [ring.clientWidth, ring.clientHeight];
    wide = shots[0].offsetWidth;
    const R = (wide / 2 / Math.tan(Math.PI / N)) * 1.1;
    const far = wide * 3.5; // how far back you're standing
    const tilt = w < 700 ? 0.27 : 0.19;
    const half = (TALL * wide) / 2;
    // In the middle, from the far side's top to the front one's bottom, and
    // always clear of the name under it.
    const high = (2 * R * tilt + half) * (far / (far + 2 * R));
    const y = Math.min(
      (high - half) / 2,
      h / 2 - Math.min(30, h * 0.06) - half,
    );
    size = { w, h, wide, R, tilt, y };
    ring.style.perspective = `${far}px`;
    ring.style.perspectiveOrigin = `50% ${h / 2 + y}px`;
    shadow.style.transform = `translateY(${(y + half * 1.1).toFixed(1)}px)`;
    const sharp = Math.min(2.5, devicePixelRatio || 1);
    const across = Math.round(Math.min(wide * WIDE * sharp, 1200));
    for (const paper of papers) {
      paper.page.width = across;
      paper.page.height = Math.round((across * TALL) / WIDE);
      Object.assign(paper, { print: null, ink: null, stage: -1 });
    }
    place();
  }
  function place() {
    const { R, tilt, y } = size;
    shots.forEach((shot, i) => {
      let off = wrap(i - pos.at);
      if (off > N / 2) off -= N;
      const a = off * STEP;
      const c = Math.cos(a);
      const back = (1 - c) * R;
      const turned = c < 0 ? a - Math.PI * Math.sign(a) : a;
      // It lies flat in front, and curls up again as it leaves.
      const much = smooth(clamp((Math.abs(off) - 0.04) / 0.8));
      const lean = LOOKS[i % LOOKS.length].lean * much;
      shot.style.transform = `translate3d(${(Math.sin(a) * R).toFixed(1)}px, ${(y - back * tilt).toFixed(1)}px, ${(-back).toFixed(1)}px) rotateY(${((turned * 180) / Math.PI).toFixed(2)}deg) rotate(${lean.toFixed(2)}deg)`;
      const paper = papers[i];
      paper.fade.style.opacity = ((1 - c) * 0.2).toFixed(3);
      const layer = Math.round(c * 50) + 50;
      if (paper.layer !== layer) shot.style.zIndex = paper.layer = layer;
      const stage = Math.round(much * STAGES);
      if (paper.stage !== stage) draw_sheet(i, stage);
    });
    face(wrap(Math.round(pos.at)));
  }
  const go = (to) => {
    pos.to = to;
    wake();
  };

  if (!Hand.still) {
    ring.classList.add("round");
    ring.prepend(shadow);
    shots.forEach((shot, i) => shot.append(papers[i].page, papers[i].fade));
    // It spins in the first time.
    pos.at = -3.4;
    // A phone's address bar coming and going changes nothing here.
    const redo = () => {
      const same =
        ring.clientWidth === size.w &&
        ring.clientHeight === size.h &&
        shots[0].offsetWidth === size.wide;
      if (!same) measure();
    };
    fit(ring, redo);
    addEventListener("resize", () => size.w && redo());
    dark.addEventListener?.("change", () => size.w && measure());
    scene(ring, (dt) => {
      if (!size.w) return false;
      if (hold) {
        if (hold.fresh) place();
        return (hold.fresh = false);
      }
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
      pos.at = hold.from - dx / wide;
      hold.fresh = true;
      wake();
    });
    const let_go = () => {
      if (!hold) return;
      const [a, b] = [hold.moves[0], hold.moves.at(-1)];
      // A flick keeps going, by how fast you let go.
      const v = slid
        ? -((b[1] - a[1]) / Math.max(12, b[0] - a[0]) / wide) * 1000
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
