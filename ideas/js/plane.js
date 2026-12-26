"use strict";
/* ---------- the note, and the plane ----------
   It flies in, unfolds and turns out to be a note. Sending it folds the same
   sheet along the same creases. Then your own email app opens. Nothing here
   sends anything by itself. */
{
  const root = $("#contact");
  const note = $(".note", root);
  const holder = $(".words", note);
  const send = $("#send");
  const about = $(".about", root);
  const status = $(".after", root);
  const sky = $("#sky");
  const base = "mailto:me@tylereich.com?subject=Need%20a%20guy";
  const IDEAS = { "a website": "a website.", "an app": "an app.", "something broken": "fixing something.", "not sure yet": "something. Not sure what yet." };
  let pick = "a website";
  let W = 320;
  let H = 400;
  let strokes = [];

  /* the words, as strokes. The page and the folding sheet share them. */
  function words() {
    const size = W / 13.6;
    const row = 32;
    const x = 30;
    const y = 74;
    const idea = IDEAS[pick];
    const wide = Hand.measure(idea, size);
    const lines = ["Hi Tyler,", "", "I’ve got a rough idea for", idea, "", "Can we talk it through?"];
    strokes = lines.flatMap((text, i) => (text ? letters(text, { x, y: y + i * row, size, loose: 0.9 }) : []));
    strokes.push(line(x, y + 3 * row + 8, Math.min(W - 24, x + wide), y + 3 * row + 6));
    const svg = canvas(holder, W, H);
    draw(svg, strokes);
    $(".sr", note).textContent = lines.filter(Boolean).join(" ");
    send.href = `${base}&body=${encodeURIComponent(`Hi Tyler,\n\nI’ve got a rough idea for ${idea}\n\n`)}`;
  }
  const chips = Object.keys(IDEAS).map((name) => {
    const b = make("button", "", name);
    b.type = "button";
    b.onclick = () => {
      pick = name;
      chips.forEach((c) => c.setAttribute("aria-pressed", c === b));
      words();
    };
    b.setAttribute("aria-pressed", name === pick);
    about.append(b);
    return b;
  });

  /* the folds: every crease in a dart starts at the nose */
  const paper = Hand.still ? null : Paper(sky);
  const D = Math.PI / 180;
  const EDGES = [0, 11.25, 22.5, 33.75, 45, 56.25, 67.5, 78.75, 90];
  let faces = [];
  function shape() {
    faces = [];
    for (const s of [1, -1]) {
      const half = s > 0 ? [[0, 0], [0, -H], [W / 2, -H], [W / 2, 0]] : [[0, 0], [-W / 2, 0], [-W / 2, -H], [0, -H]];
      for (let i = 0; i < 8; i++) {
        const beyond = (deg) => ([x, y]) => s * x * Math.cos(deg * D) + y * Math.sin(deg * D);
        let p = cut(half, beyond(EDGES[i]));
        p = cut(p, (q) => -beyond(EDGES[i + 1])(q));
        for (let k = 1; k < p.length - 1; k++) faces.push({ s, a: (EDGES[i] + EDGES[i + 1]) / 2, p: [p[0], p[k], p[k + 1]] });
      }
    }
  }
  const swing = ([x, y, z], deg, by) => {
    // Turns a point about the crease that leaves the nose at `deg`.
    const [kx, ky] = [Math.sin(deg * D), -Math.cos(deg * D)];
    const [c, s] = [Math.cos(by), Math.sin(by)];
    const d = (kx * x + ky * y) * (1 - c);
    return [x * c + ky * z * s + kx * d, y * c - kx * z * s + ky * d, z * c + (kx * y - ky * x) * s];
  };
  const list = new Float32Array(200 * 27);
  let box = 0;
  function show(fold, { x, y, z = 0, head = 0, tilt = 0, bank = 0, size = 1 }) {
    const f = (a, b) => smooth(part(fold, a, b)) * Math.PI;
    const [one, two, wing, keel] = [-0.975 * f(0, 0.34), -0.985 * f(0.28, 0.6), -0.4 * f(0.66, 1), 0.44 * f(0.56, 0.92)];
    const [ch, sh, ct, st, cb, sb] = [Math.cos(head), Math.sin(head), Math.cos(tilt), Math.sin(tilt), Math.cos(bank), Math.sin(bank)];
    const move = (p) => {
      let [a, b, c] = [p[0], p[1] + H / 2, p[2]].map((n) => n * size);
      [a, c] = [a * cb + c * sb, -a * sb + c * cb];
      [b, c] = [b * ct - c * st, b * st + c * ct];
      return [a * ch - b * sh, a * sh + b * ch, c + z];
    };
    let n = 0;
    for (const face of faces) {
      const { s, a } = face;
      const at = face.p.map(([px, py]) => {
        let p = [s * px, py, 0];
        let now = a;
        if (now > 45) (p = swing(p, 45, one)), (now = 90 - now);
        if (now > 22.5) (p = swing(p, 22.5, two)), (now = 45 - now);
        if (now > 11.25) p = swing(p, 11.25, wing);
        p = swing(p, 0, keel);
        return move([s * p[0], p[1], p[2]]);
      });
      const uv = face.p.map(([px, py]) => [px / W + 0.5, -py / H]);
      corner3(list, n * 27, ...at, ...uv, 0);
      n++;
    }
    // The canvas is a square that goes along with it.
    sky.style.transform = `translate(${innerWidth / 2 + x - box / 2}px, ${innerHeight / 2 - y - box / 2}px)`;
    paper.draw(list.subarray(0, n * 27), { outside: token("--sheet-back"), distance: 1600, tone: [0.72, 1.105] });
  }
  function ink() {
    const S = Math.round(H * paper.detail());
    const picture = document.createElement("canvas");
    picture.width = picture.height = S;
    const c = picture.getContext("2d", { willReadFrequently: true });
    c.fillStyle = token("--sheet-paper");
    c.fillRect(0, 0, S, S);
    c.scale(S / W, S / H);
    c.fillStyle = token("--sheet-dot");
    for (let x = 8; x < W; x += 16) for (let y = 8; y < H; y += 16) (c.beginPath(), c.arc(x, y, 1.1, 0, 7), c.fill());
    c.strokeStyle = token("--sheet-ink");
    c.lineWidth = 1.6;
    c.lineCap = c.lineJoin = "round";
    strokes.forEach((s) => c.stroke(new Path2D(s.d)));
    paper.skin(picture);
  }

  /* flying */
  const spot = () => {
    const r = note.getBoundingClientRect();
    return { x: r.left + r.width / 2 - innerWidth / 2, y: innerHeight / 2 - r.top - r.height / 2 };
  };
  const bezier = (p, t) => {
    const m = 1 - t;
    return [0, 1, 2].map((k) => m ** 3 * p[0][k] + 3 * m * m * t * p[1][k] + 3 * m * t * t * p[2][k] + t ** 3 * p[3][k]);
  };
  const slope = (p, t) => {
    const [a, b] = [bezier(p, Math.max(0, t - 0.01)), bezier(p, Math.min(1, t + 0.01))];
    return Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2;
  };
  function run(ms, step, done) {
    const start = performance.now();
    document.body.classList.add("flying");
    box = Math.ceil(Math.hypot(W, H) * 1.12);
    sky.style.width = sky.style.height = `${box}px`;
    paper.size(box, box);
    (function next(now) {
      const t = clamp((now - start) / ms);
      step(t);
      if (t < 1) requestAnimationFrame(next);
      else done();
    })(start);
  }
  const land = () => {
    document.body.classList.remove("flying");
    paper.clear();
  };
  const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let busy = false;

  function comeIn(done) {
    busy = true;
    ink();
    const small = Math.min(1, innerWidth / 900);
    run(3000, (t) => {
      const home = spot();
      const [w, h] = [innerWidth, innerHeight];
      const path = [[-w * 0.72 - W, h * 0.36, 260], [-w * 0.1, h * 0.66, 200], [w * 0.42 * small + 60, h * 0.1, 160], [home.x, home.y, 30]];
      const fly = 1 - (1 - part(t, 0, 0.56)) ** 1.7;
      const [x, y, z] = bezier(path, fly);
      const settle = smooth(part(t, 0.44, 0.66));
      const open = smooth(part(t, 0.56, 0.97));
      const head = mix(near(slope(path, fly)), 0, settle);
      show(1 - open, { x, y, z: z * (1 - open), head, tilt: mix(-0.7, 0, open), bank: Math.sin(fly * 5) * 0.55 * (1 - settle), size: mix(0.62, 1, smooth(part(t, 0.4, 0.85))) });
    }, () => {
      note.classList.add("here");
      land();
      busy = false;
      done?.();
    });
  }
  function goOut() {
    if (busy) return;
    busy = true;
    ink();
    let opened = false;
    let frame = 0;
    const trail = $(".trail", root);
    const origin = trail.getBoundingClientRect();
    const svg = canvas(trail, trail.clientWidth, trail.clientHeight);
    let mark = null;
    run(3400, (t) => {
      if (frame++ === 1) note.classList.remove("here");
      const home = spot();
      const [w, h] = [innerWidth, innerHeight];
      const fold = part(t, 0.02, 0.6);
      const up = smooth(part(t, 0.1, 0.6));
      const back = Math.sin(part(t, 0.58, 0.72) * Math.PI);
      const fly = part(t, 0.68, 1) ** 1.5;
      const path = [[home.x, home.y, 90], [home.x + w * 0.02, home.y + h * 0.3, 200], [home.x - w * 0.3, home.y + h * 0.55, 260], [w * 0.72 + W, h * 0.72 + H * 0.4, 420]];
      const [x, y, z] = bezier(path, fly);
      const head = fly > 0.01 ? near(slope(path, fly)) * smooth(part(fly, 0, 0.12)) : 0;
      show(fold, { x, y: y - back * 34, z: mix(0, z, up), head, tilt: -0.62 * up, bank: 0.3 * up * Math.sin(t * 9) + fly * 0.7, size: mix(1, 0.62, up) });
      if (fly > 0.02 && fly < 0.9) {
        const now = [x + w / 2 - origin.left, h / 2 - y - origin.top];
        if (mark && Math.hypot(now[0] - mark[0], now[1] - mark[1]) > 13) draw(svg, [line(...mark, mix(mark[0], now[0], 0.45), mix(mark[1], now[1], 0.45), 0.5)], { tool: "pencil" });
        if (!mark || Math.hypot(now[0] - mark[0], now[1] - mark[1]) > 13) mark = now;
      }
      if (t > 0.74 && !opened) {
        opened = true;
        location.href = send.href;
      }
    }, () => {
      land();
      busy = false;
      root.classList.add("sent");
      say(status, "It’s in your email app now. It isn’t sent until you press send there.");
      setTimeout(() => {
        // A fresh one, in case the first got away.
        note.classList.add("here", "again");
        trail.classList.add("fade");
      }, 1400);
    });
  }
  send.addEventListener("click", (event) => {
    if (!paper || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    $(".trail", root).classList.remove("fade");
    note.classList.remove("again");
    goOut();
  });

  let built = false;
  fit(note, () => {
    W = note.clientWidth;
    H = note.clientHeight;
    words();
    shape();
    if (built) return;
    built = true;
    if (!paper) return void note.classList.add("here");
    arrive(note, 0.55, () => comeIn());
  });
}
