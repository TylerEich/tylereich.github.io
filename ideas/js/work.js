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
     takes, and how tight it is. Then how far the sheet bows, and leans. */
  const LOOKS = [
    { folds: [[0.72, 0.31, 0.11]], bow: 0.02, lean: -1.5 },
    {
      folds: [
        [-2.5, 0.25, 0.09],
        [0.66, 0.33, 0.12],
      ],
      bow: 0,
      lean: 2,
    },
    { folds: [[1.5, 0.19, 0.085]], bow: 0.02, lean: -2.5 },
    { folds: [[-0.62, 0.36, 0.12]], bow: -0.03, lean: 1 },
    { folds: [[3.06, 0.24, 0.08]], bow: 0, lean: 2.5 },
    {
      folds: [
        [2.5, 0.29, 0.1],
        [0.8, 0.2, 0.08],
      ],
      bow: 0.02,
      lean: -1,
    },
    { folds: [[-0.85, 0.17, 0.075]], bow: 0.1, lean: 1.5 },
    { folds: [[0.09, 0.29, 0.1]], bow: 0, lean: -3 },
    { folds: [[-1.65, 0.19, 0.08]], bow: -0.02, lean: 2 },
    { folds: [[2.32, 0.4, 0.13]], bow: 0.03, lean: -2 },
    {
      folds: [
        [-0.75, 0.29, 0.1],
        [-2.4, 0.21, 0.08],
      ],
      bow: -0.05,
      lean: 1,
    },
  ];
  // In picture widths: the size of the paper, and the edge around the picture.
  const [EDGE, WIDE, TALL] = [0.03, 1.06, 0.685];
  const OVER = 0.16; // the drawing is a bit taller than its box, for the corners
  const page = make("canvas", "curls");
  const pen = page.getContext("2d");
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const air = new Spring(0, 40, 11); // moving fast lifts the corners
  const prints = [];
  let sharp = 1;
  const ink = (a) => `rgb(38 34 26 / ${a.toFixed(3)})`;

  // A picture printed on matte paper, at three sizes so the far ones stay calm.
  function print(i) {
    if (prints[i]) return prints[i];
    const img = $("img", shots[i]);
    if (!img.complete || !img.naturalWidth) {
      img.loading = "eager";
      img.onload = () => place();
      return null;
    }
    const full = clamp(wide * WIDE * sharp, 560, 1300);
    return (prints[i] = [1, 2, 4].map((k) => {
      const c = make("canvas");
      c.width = Math.round(full / k);
      c.height = Math.round((c.width * TALL) / WIDE);
      const p = c.getContext("2d");
      p.imageSmoothingQuality = "high";
      p.scale(c.width / WIDE, c.height / TALL);
      p.fillStyle = dark.matches ? "#e6e2d9" : "#fbfaf6";
      p.fillRect(0, 0, WIDE, TALL);
      p.drawImage(img, EDGE, EDGE, 1, 0.625);
      // Ink on paper never gets quite black.
      p.globalAlpha = 0.06;
      p.fillRect(0, 0, WIDE, TALL);
      return { w: c.width, h: c.height, ink: pen.createPattern(c, "repeat") };
    }));
  }

  const outline = (points) => {
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    pen.beginPath();
    for (const [x, y] of points) pen.lineTo(x, y);
    pen.closePath();
  };
  const facing = (points) =>
    points.reduce((sum, [x, y], k) => {
      const [nx, ny] = points[(k + 1) % points.length];
      return sum + x * ny - y * nx;
    }, 0) > 0;
  // From here on, one unit across is a and one unit down is b, starting at o.
  const lay = (o, a, b, w = 1, h = 1) =>
    pen.setTransform(
      (a[0] * sharp) / w,
      (a[1] * sharp) / w,
      (b[0] * sharp) / h,
      (b[1] * sharp) / h,
      o[0] * sharp,
      o[1] * sharp,
    );

  /* One sheet. at(x, y, z) says where a spot on it lands on the screen, with z
     coming off the paper toward you. */
  function draw_sheet(i, at, much, fade) {
    const sizes = print(i);
    if (!sizes) return;
    const [W, H] = [WIDE * wide, TALL * wide];
    const { folds, bow } = LOOKS[i % LOOKS.length];
    const rolls = folds.map(([angle, takes, tight]) => {
      const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
      const lift = (takes + air.at * 0.1) * wide * much;
      const start = (Math.abs(dx) * W + Math.abs(dy) * H) / 2 - lift;
      const past = ([x, y]) => x * dx + y * dy - start;
      return { dx, dy, lift, start, past, tight: tight * wide };
    });
    // Flat up to each fold, then around a roll.
    const bend = ([x, y]) => {
      let z = bow * wide * much * ((2 * x) / W) ** 2;
      for (const { dx, dy, past, tight } of rolls) {
        const d = past([x, y]);
        if (d <= 0) continue;
        const back = tight * Math.sin(d / tight) - d;
        x += dx * back;
        y += dy * back;
        z += tight * (1 - Math.cos(d / tight));
      }
      return at(x, y, z);
    };
    // Where three spots land says where all of a small piece does.
    const frame = (piece, dx = 1, dy = 0) => {
      const [x, y] = [0, 1].map(
        (k) => piece.reduce((sum, p) => sum + p[k], 0) / piece.length,
      );
      const m = bend([x, y]);
      const [s, t] = [bend([x + dx, y + dy]), bend([x - dy, y + dx])];
      const a = [0, 1].map((k) => (s[k] - m[k]) * dx - (t[k] - m[k]) * dy);
      const b = [0, 1].map((k) => (s[k] - m[k]) * dy + (t[k] - m[k]) * dx);
      return { o: [0, 1].map((k) => m[k] - a[k] * x - b[k] * y), a, b };
    };
    const fill = (piece, { o, a, b }, front = true) => {
      outline(piece.map(bend));
      if (!front) {
        pen.fillStyle = dark.matches ? "#d5d1c7" : "#f1eee7";
        return pen.fill();
      }
      const across = Math.hypot(...a) * W * sharp;
      const { w, h, ink } =
        sizes.findLast((s) => across < s.w * 1.2) ?? sizes[0];
      const corner = [0, 1].map((k) => o[k] - (a[k] * W) / 2 - (b[k] * H) / 2);
      lay(
        corner,
        a.map((n) => n * W),
        b.map((n) => n * H),
        w,
        h,
      );
      pen.fillStyle = ink;
      pen.fill();
    };
    // Shade over what was just drawn, from one depth into a fold to the next.
    const shade = ({ o, a, b }, { dx, dy, start }, from, to, first, then) => {
      lay(o, a, b);
      const [p, q] = [start + from, start + to];
      const soft = pen.createLinearGradient(dx * p, dy * p, dx * q, dy * q);
      soft.addColorStop(0, ink(first));
      soft.addColorStop(1, ink(then));
      pen.fillStyle = soft;
      pen.fill();
    };
    const between = (piece, side, from, to) =>
      cut(
        cut(piece, (p) => side(p) - from),
        (p) => to - side(p),
      );

    const whole = [
      [-W / 2, -H / 2],
      [W / 2, -H / 2],
      [W / 2, H / 2],
      [-W / 2, H / 2],
    ];
    const flat = rolls.reduce(
      (rest, { past }) => cut(rest, (p) => -past(p)),
      whole,
    );
    /* Far things look smaller, and one straight piece can't show that. So it's
       cut across and down, finer for the sheets you see best. A piece goes a
       hair under the next, so no light comes through. */
    const near = fade < 0.2;
    const [over, down] = much ? (near ? [9, 4] : [5, 2]) : [1, 1];
    const pieces = (some, side, from, long, n) =>
      Array.from({ length: n }, (_, k) =>
        between(
          some,
          side,
          from + (k / n) * long - (k ? 0.8 : 0),
          from + ((k + 1) / n) * long,
        ),
      ).filter((piece) => piece.length > 2);
    for (const column of pieces(flat, (p) => p[0], -W / 2, W, over))
      for (const piece of pieces(column, (p) => p[1], -H / 2, H, down))
        fill(piece, frame(piece));
    for (const roll of rolls) {
      const { dx, dy, lift, past, tight } = roll;
      if (lift < 1) continue;
      // The roll keeps some light off the paper in front of it.
      const shy = 0.2 * wide * much;
      const near_it = cut(flat, (p) => past(p) + shy);
      if (near_it.length > 2) {
        outline(near_it.map(bend));
        shade(frame(near_it), roll, -shy, 0, 0, 0.07);
      }
      // Matte: it only gets a little darker as it turns from the light.
      const dim = (d) => {
        const q = d / tight;
        return q < 1.57
          ? 0.07 + 0.1 * (1 - Math.cos(q))
          : 0.17 - 0.1 * clamp(q - 1.57);
      };
      const bands = Math.ceil(clamp(lift / tight / 0.25, 3, near ? 14 : 6));
      const along = (p) => p[1] * dx - p[0] * dy;
      for (let k = 0; k < bands; k++) {
        const [from, to] = [(k / bands) * lift, ((k + 1) / bands) * lift];
        let band = between(whole, past, from, to);
        if (band.length < 3) continue;
        const front = facing(band.map(bend));
        if (front) band = between(whole, past, from - 0.9, to);
        const ends = band.map(along);
        const [start, end] = [Math.min(...ends), Math.max(...ends)];
        const n = front
          ? Math.ceil((end - start) / (wide * (near ? 0.2 : 0.4)))
          : 1;
        for (const piece of pieces(band, along, start, end - start, n))
          fill(piece, frame(piece, dx, dy), front);
        outline(band.map(bend));
        shade(frame(band, dx, dy), roll, from, to, dim(from), dim(to));
      }
    }
    // Farther around, it fades into the page.
    if (fade < 0.01) return;
    outline(
      whole.flatMap((p, k) => {
        const q = whole[(k + 1) % 4];
        return Array.from({ length: 8 }, (_, n) =>
          bend([mix(p[0], q[0], n / 8), mix(p[1], q[1], n / 8)]),
        );
      }),
    );
    pen.globalAlpha = fade;
    pen.fillStyle = token("--desk");
    pen.fill();
    pen.globalAlpha = 1;
  }

  /* You look down on the ring a little, so the far side shows over the top. The
     sheets are printed on both sides: past edge-on, you see the other one. */
  function place() {
    const [w, h] = [ring.clientWidth, ring.clientHeight];
    const tall = h * (1 + OVER * 2);
    sharp = Math.min(w < 700 ? 2.5 : 2, devicePixelRatio || 1);
    const size = [Math.round(w * sharp), Math.round(tall * sharp)];
    if (page.width !== size[0] || page.height !== size[1]) {
      [page.width, page.height] = size;
      page.style.cssText = `width:${w}px;height:${tall}px;top:${-h * OVER}px`;
    }
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, ...size);

    const R = (wide / 2 / Math.tan(Math.PI / N)) * 1.1;
    const far = wide * 3.5; // how far back you're standing
    const tilt = w < 700 ? 0.27 : 0.19;
    const half = (TALL * wide) / 2;
    const cx = w / 2;
    // In the middle, from the far side's top to the front one's bottom, and
    // always clear of the name under it.
    const small = far / (far + 2 * R);
    const high = (2 * R * tilt + half) * small;
    const floor = h * (1 + OVER) - Math.min(30, h * 0.06);
    const cy = Math.min(h * (0.5 + OVER) + (high - half) / 2, floor - half);

    lay([cx, cy + half * 1.1], [wide * 0.8, 0], [0, wide * 0.055]);
    const shadow = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
    const deep = dark.matches ? 0.5 : 0.16;
    for (const [at, a] of [
      [0, 1],
      [0.55, 0.42],
      [1, 0],
    ])
      shadow.addColorStop(at, `rgb(0 0 0 / ${deep * a})`);
    pen.fillStyle = shadow;
    pen.fillRect(-1, -1, 2, 2);

    shots
      .map((_, i) => {
        const off = wrap(i - pos.at);
        return [i, off > N / 2 ? off - N : off];
      })
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .forEach(([i, off]) => {
        const a = off * STEP;
        const c = Math.cos(a);
        const back = (1 - c) * R;
        const turned = c < 0 ? a - Math.PI * Math.sign(a) : a;
        const [ct, st] = [Math.cos(turned), Math.sin(turned)];
        // It lies flat in front, and curls up again as it leaves.
        const much = smooth(clamp((Math.abs(off) - 0.03) / 0.85));
        const lean = (LOOKS[i % LOOKS.length].lean * much * Math.PI) / 180;
        const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
        const at = (x, y, z) => {
          [x, y] = [x * cl - y * sl, x * sl + y * cl];
          const k = far / (far + back + x * st - z * ct);
          return [
            cx + (Math.sin(a) * R + x * ct + z * st) * k,
            cy + (y - back * tilt) * k,
          ];
        };
        // The real button stays under the drawing, for taps and the keyboard.
        const [x, y] = at(0, 0, 0);
        const k = far / (far + back);
        shots[i].style.zIndex = Math.round(c * 50) + 50;
        shots[i].style.transform =
          `translate(${(x - cx).toFixed(1)}px, ${(y - h * (0.5 + OVER)).toFixed(1)}px) scale(${(k * Math.max(0.1, Math.abs(ct))).toFixed(3)}, ${k.toFixed(3)})`;
        // Edge-on there's nothing to see, so it can swap sides there.
        if (Math.abs(ct) > 0.03)
          draw_sheet(
            i,
            at,
            much * smooth(clamp(Math.abs(ct) * 2)),
            (1 - c) * 0.2,
          );
      });
    face(wrap(Math.round(pos.at)));
  }
  const go = (to) => {
    pos.to = to;
    wake();
  };

  if (!Hand.still) {
    ring.classList.add("round");
    ring.append(page);
    // It spins in the first time.
    pos.at = -3.4;
    const redo = () => {
      wide = shots[0].offsetWidth;
      prints.length = 0;
      place();
    };
    fit(ring, redo);
    addEventListener("resize", () => wide && redo());
    dark.addEventListener?.("change", redo);
    scene(ring, (dt, fresh) => {
      air.to = clamp(Math.abs(pos.v) / 9);
      const settling = air.tick(dt);
      if (hold) return false;
      const moving = pos.tick(dt) || settling;
      if ((moving || fresh) && wide) place();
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
      place();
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
