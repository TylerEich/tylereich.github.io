"use strict";
/* ---------- one square of paper ----------
   A note you can write on. It settles in as you reach it. Sending it folds it
   into a plane, and then your own email app opens. Nothing here sends anything
   by itself. */
{
  const root = $("#contact");
  const note = $(".note", root);
  const send = $("#send");
  const about = $(".about", root);
  const status = $(".after", root);
  const leaf = $(".leaf", root);
  const sky = $("#sky");
  const base = "mailto:me@tylereich.com?subject=Can%20you%20take%20a%20look%3F";
  const write = $(".write", note);
  const STARTS = {
    "a website": "I’ve got a rough idea for a website.",
    "an app": "I’ve got a rough idea for an app.",
    "something broken": "Something’s broken and I could use a hand.",
    "not sure yet": "I’ve got a problem and I’m not sure what I need.",
  };
  let W = 320; // it's square
  let busy = false;

  /* ---------- the words ----------
     Plain typing in a handwritten font. A hidden copy of it measures how much
     room the words take, and later where each letter is. */
  const mirror = make("div", "mirror");
  mirror.setAttribute("aria-hidden", "true");
  note.append(mirror);
  // Writes smaller once there's more to say. Never under 16, or phones zoom in.
  const SIZES = [
    [13.6, 32],
    [16.6, 24],
    [20, 20],
  ];
  function words() {
    const text = write.value;
    mirror.textContent = `${text}\u200b`;
    for (const [by, row] of SIZES) {
      note.style.setProperty("--s", `${Math.max(16, W / by)}px`);
      note.style.setProperty("--l", `${row}px`);
      if (mirror.scrollHeight <= W) break;
    }
    const said = text.trim();
    send.href = said ? `${base}&body=${encodeURIComponent(said)}` : base;
    for (const [name, chip] of chips)
      chip.setAttribute("aria-pressed", text.includes(STARTS[name]));
  }
  // Picking one swaps the opening line and leaves your own words alone.
  function begin(name) {
    const now = Object.values(STARTS).find((s) => write.value.includes(s));
    const text = write.value;
    if (now) write.value = text.replace(now, STARTS[name]);
    else
      write.value = text.trim()
        ? `${text.trimEnd()}\n\n${STARTS[name]}`
        : `Hi Tyler,\n\n${STARTS[name]}`;
    words();
  }
  // Thin sticky notes: stuck down along the top, and loose from there on.
  const chips = Object.keys(STARTS).map((name) => {
    const b = make("button", "slip");
    b.type = "button";
    const flap = make("span", "flap", name);
    b.append(make("span", "lift"), flap);
    const long = name.length * 8.4;
    draw(canvas(flap.appendChild(make("i")), long, 8), [
      curve([
        [2, 5],
        [long * 0.3, 3.4],
        [long * 0.64, 4.6],
        [long - 2, 2.6],
      ]),
    ]);
    // It stays down from the touch until it's picked, so it never bounces
    // between the two.
    const up = () => b.classList.remove("down");
    b.onpointerdown = () => b.classList.add("down");
    b.onpointercancel = b.onpointerleave = () => setTimeout(up, 60);
    b.onclick = () => {
      begin(name);
      up();
    };
    about.append(b);
    return [name, b];
  });
  write.addEventListener("input", words);
  // The words as a picture, so they fold along with the sheet.
  function picture() {
    const k = Math.min(devicePixelRatio || 1, 3);
    const sheet = make("canvas");
    sheet.width = sheet.height = Math.round(W * k);
    const c = sheet.getContext("2d");
    c.scale(k, k);
    const { fontSize, fontFamily } = getComputedStyle(mirror);
    c.font = `${fontSize} ${fontFamily}`;
    c.textBaseline = "alphabetic";
    // The middle of a row is this far above the line its letters stand on.
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } =
      c.measureText("x");
    const pose = note.style.transform; // measured lying flat
    note.style.transform = "none";
    const box = mirror.getBoundingClientRect();
    const range = document.createRange();
    let at = 0;
    for (const letter of mirror.textContent) {
      range.setStart(mirror.firstChild, at);
      range.setEnd(mirror.firstChild, (at += letter.length));
      if (!letter.trim() || letter === "\u200b") continue;
      const r = range.getBoundingClientRect();
      c.fillText(
        letter,
        r.left - box.left,
        r.top + r.height / 2 - box.top + (up - down) / 2 - write.scrollTop,
      );
    }
    note.style.transform = pose;
    return sheet;
  }

  /* ---------- it floats in ----------
     A sheet that has been let go of just above the page. It rocks a little,
     and by the time it's in the middle of the screen it's lying there. */
  const shade = $(".under", root);
  const drop = new Spring(1, 26, 6.4); // how far up it still is
  const sway = new Spring(0, 15, 2.6);
  function lie() {
    const up = Math.max(-0.06, drop.at);
    if (!up && !sway.at)
      note.style.transform = "none"; // flat, so typing is easy
    else
      note.style.transform = `perspective(900px) translate3d(${(sway.at * 9).toFixed(2)}px, ${(-22 * up).toFixed(2)}px, ${(46 * up).toFixed(2)}px) rotateX(${(7 * up).toFixed(2)}deg) rotateY(${(sway.at * -7).toFixed(2)}deg) rotate(${(sway.at * 1.6 - up * 1.2).toFixed(2)}deg)`;
    shade.style.transform = `translate3d(${(sway.at * 6).toFixed(2)}px, ${(10 + 17 * up).toFixed(2)}px, 0) scale(${(0.93 + 0.05 * up).toFixed(3)})`;
    shade.style.opacity = mix(0.3, 0.13, clamp(up)).toFixed(3);
  }
  const writing = () => document.activeElement === write;
  function float(dt, fresh) {
    if (busy) return false; // it's off being a plane
    const r = spot(leaf);
    const seen = part(
      innerHeight - r.top,
      innerHeight * 0.08,
      innerHeight * 0.52,
    );
    if (fresh && r.top < 0) drop.at = drop.to = sway.at = 0; // came up from below
    const before = drop.to;
    if (!busy) drop.to = writing() ? 0 : 1 - smooth(seen);
    // It rocks away from the finger that's bringing it in.
    const way = Math.sin(seen * 7) >= 0 ? 1 : -1;
    sway.v +=
      (before - drop.to) *
      7 *
      mix(way, finger.side.at > 0 ? -way : way, finger.known.at);
    const moving = [drop.tick(dt), sway.tick(dt)].some(Boolean);
    lie();
    return moving;
  }
  if (!Hand.still) scene(note, float);

  /* ---------- the plane ----------
     One corner and then the other, twice. Then in half, and the wings down. */
  const paper = Hand.still ? null : Paper(sky);
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  const settle = (t) => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2; // a bit too far, and back
  function creases(t) {
    const turn = (a, b, far) => Math.PI * far * ease(part(t, a, b));
    const wings = part(t, 1.74, 2.24);
    return {
      first: [turn(0.2, 0.74, 0.988), turn(0.34, 0.88, 0.988)],
      second: [turn(0.8, 1.28, 0.986), turn(0.92, 1.4, 0.986)],
      keel: turn(1.34, 1.82, 0.475) - Math.PI * 0.05 * smooth(wings),
      wing: [Math.PI * 0.405 * settle(wings), 0.5 * Math.sin(wings * Math.PI)],
    };
  }

  const bezier = (p, t) => {
    const m = 1 - t;
    return [0, 1, 2].map(
      (k) =>
        m ** 3 * p[0][k] +
        3 * m * m * t * p[1][k] +
        3 * m * t * t * p[2][k] +
        t ** 3 * p[3][k],
    );
  };
  const slope = (p, t) => {
    const [a, b] = [
      bezier(p, Math.max(0, t - 0.01)),
      bezier(p, Math.min(1, t + 0.01)),
    ];
    return Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2;
  };
  function run(seconds, step, done) {
    const start = performance.now();
    document.body.classList.add("flying");
    (function next(now) {
      const t = clamp((now - start) / 1000, 0, seconds);
      step(t);
      if (t < seconds) requestAnimationFrame(next);
      else done();
    })(start);
  }
  // The slow part, done as the finger goes down, so the first fold isn't late.
  let set = false;
  function getReady() {
    const rgb = (name) =>
      token(name)
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number);
    paper.ready(Math.ceil(W * 1.6), picture(), {
      sheet: rgb("--sheet-paper"),
      ink: rgb("--sheet-ink"),
      outside: rgb("--accent-paper"),
    });
    // The first drawings are the slowest, so a few go by before anyone looks.
    const pose = { x: 0, y: 0, z: 0, head: 0, tilt: 0, bank: 0, scale: 1 };
    for (const t of [0.5, 1.1, 1.6, 2.3, 0])
      paper.draw(creases(t), pose, { size: W, strength: 0, soft: 9 });
    paper.rested();
    set = true;
  }
  const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const [LET_GO, GONE] = [2.5, 4.05]; // in seconds
  function goOut() {
    if (busy) return;
    write.blur();
    drop.at = drop.to = drop.v = sway.at = sway.v = 0;
    lie();
    if (!set) getReady();
    busy = true;
    set = false;
    let opened = false;
    let frame = 0;
    const trail = $(".trail", root);
    const origin = trail.getBoundingClientRect();
    const top = scrollY;
    const svg = canvas(trail, trail.clientWidth, trail.clientHeight);
    let mark = null;
    run(
      GONE,
      (t) => {
        if (frame++ === 1) note.classList.add("away");
        const r = note.getBoundingClientRect();
        const [w, h] = [innerWidth, innerHeight];
        const home = [
          r.left + r.width / 2 - w / 2,
          h / 2 - r.top - r.height / 2,
        ];
        // It comes up off the page, hangs there while it's folded, dips back
        // and goes.
        const up = smooth(part(t, 0.05, 0.95));
        const back = Math.sin(smooth(part(t, 2.2, LET_GO + 0.2)) * Math.PI);
        const away = part(t, LET_GO, GONE);
        const fly = away * (0.34 + 0.66 * away) * mix(0.4, 1, smooth(away));
        // It veers left first, about as far as there's room above it.
        const room = Math.max(200, h / 2 - home[1]);
        const wide = Math.min(w, room * 1.5);
        const path = [
          [home[0], home[1], 80],
          [home[0] - wide * 0.12, home[1] + room * 0.6, 130],
          [home[0] - wide * 0.5, home[1] + room * 1.44, 210],
          [w * 0.6 + W, h * 0.62 + W * 0.5, 330],
        ];
        const [x, y, z] = bezier(path, fly);
        const on = smooth(part(fly, 0, 0.16));
        const head = near(slope(path, fly));
        // It leans into the turn.
        const lean = near(
          slope(path, Math.min(1, fly + 0.05)) -
            slope(path, Math.max(0, fly - 0.05)),
        );
        paper.draw(
          creases(t),
          {
            x,
            y: y - back * 30,
            z: z * up,
            head: head * on,
            tilt: mix(-0.6 * up, -0.34, on) + back * 0.16,
            bank:
              0.13 * Math.sin(t * 2.4) * up * (1 - on) +
              clamp(-lean * 1.25, -0.95, 0.95) * on,
            scale: mix(1, 0.72, smooth(part(t, 0.1, 2.2))),
          },
          {
            size: W,
            strength: 0.34 * smooth(part(t, 0, 0.12)) * mix(1, 0.45, fly),
            soft: mix(13, 9, up),
          },
        );
        shade.style.opacity = 0.3 * (1 - smooth(part(t, 0, 0.12)));
        // Pencil dashes where it's been.
        if (fly > 0.02 && fly < 0.9) {
          const now = [
            x + w / 2 - origin.left,
            h / 2 - y - origin.top + scrollY - top,
          ];
          const step = mark
            ? Math.hypot(now[0] - mark[0], now[1] - mark[1])
            : 99;
          if (mark && step > 13)
            draw(
              svg,
              [
                line(
                  ...mark,
                  mix(mark[0], now[0], 0.45),
                  mix(mark[1], now[1], 0.45),
                  0.5,
                ),
              ],
              { tool: "pencil" },
            );
          if (step > 13) mark = now;
        }
        if (away > 0.9 && !opened) {
          opened = true;
          location.href = send.href;
        }
      },
      () => {
        document.body.classList.remove("flying");
        paper.clear();
        say(
          status,
          "Your email app should be open now. If it isn’t, just write me at me@tylereich.com.",
        );
        setTimeout(() => {
          // A fresh one, in case the first got away.
          drop.at = 1.5;
          sway.v = 3;
          lie();
          note.classList.remove("away");
          busy = false;
          trail.classList.add("fade");
          wake();
        }, 1400);
      },
    );
  }
  send.addEventListener("pointerdown", () => paper && !busy && getReady());
  send.addEventListener("click", (event) => {
    if (!paper || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    $(".trail", root).classList.remove("fade");
    goOut();
  });

  fit(note, () => {
    W = note.clientWidth;
    words();
    if (Hand.still) shade.style.opacity = 0.3;
  });
}
