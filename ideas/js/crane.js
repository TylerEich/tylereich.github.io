"use strict";
/* ---------- one square of paper ----------
   The folds are penciled in first. Then the sheet folds along them. How it moves
   was worked out ahead of time by a small physics model, so the paper never
   stretches and never cheats. Scrolling plays it, forward or back. */
{
  const root = $("#fold");
  const box = $(".table", root);
  const face = $("canvas.face3", box);
  const paper = Paper(face, $("canvas.soft", box));
  const steps = $$(".steps li", root);
  const D = window.CRANE;
  if (!paper || !D) root.classList.add("flat");
  else {
    const N = D.points.length;
    const raw = Uint8Array.from(atob(D.frames), (c) => c.charCodeAt(0));
    const all = new Int16Array(raw.buffer);
    const last = all.length / N / 3 - 1;
    const count = D.tris.length / 3;
    const list = new Float32Array(count * 27);
    const uv = D.points.map(([x, y]) => [(x / Math.SQRT2 + y / Math.SQRT2 + 1) / 2, (y / Math.SQRT2 - x / Math.SQRT2 + 1) / 2]);
    const spots = Array.from({ length: N }, () => [0, 0, 0]);

    /* the white side: dots, and the plan in pencil */
    const picture = document.createElement("canvas");
    const pen = picture.getContext("2d", { willReadFrequently: true });
    let S = 0;
    const folds = D.folds
      .map(([a, b, way]) => ({ a: uv[a], b: uv[b], way, far: Math.hypot((uv[a][0] + uv[b][0]) / 2 - 0.5, (uv[a][1] + uv[b][1]) / 2 - 0.5) }))
      .sort((p, q) => p.far - q.far);
    let drawn = -1;
    function plan(t, size) {
      // About one dot of the drawing for each one on the screen.
      const want = Math.round(clamp(size * 2 * paper.detail(), 200, 1100));
      const now = Math.round(t * 60);
      if (now === drawn && want === S) return;
      drawn = now;
      if (want !== S) picture.width = picture.height = S = want;
      pen.fillStyle = token("--sheet-paper");
      pen.fillRect(0, 0, S, S);
      pen.fillStyle = token("--sheet-dot");
      const gap = S / 20;
      for (let x = gap / 2; x < S; x += gap) for (let y = gap / 2; y < S; y += gap) (pen.beginPath(), pen.arc(x, y, S * 0.0032, 0, 7), pen.fill());
      pen.strokeStyle = token("--sheet-pencil");
      pen.lineWidth = S * 0.0036;
      pen.lineCap = "round";
      folds.forEach(({ a, b, way }, i) => {
        const k = clamp(t * (folds.length + 14) - i, 0, 14) / 14;
        if (!k) return;
        // Dashes go one way and dots and dashes the other, like in the books.
        pen.setLineDash((way > 0 ? [17, 11] : [20, 9, 2, 9]).map((n) => (n * S) / 1024));
        pen.beginPath();
        pen.moveTo(a[0] * S, a[1] * S);
        pen.lineTo(mix(a[0], b[0], k) * S, mix(a[1], b[1], k) * S);
        pen.stroke();
      });
      paper.skin(picture);
    }

    const g = (q, name) => smooth(part(q, ...D.times[name]));
    const spin = new Spring(0, 34, 7);
    const nod = new Spring(0, 60, 10);
    const flap = new Spring(0, 260, 9);
    const at = new Spring(0, 70, 17);
    let flapping = 0;
    const roll3 = (p, sx, cx) => [p[0], p[1] * cx - p[2] * sx, p[1] * sx + p[2] * cx];
    const yaw3 = (p, sy, cy) => [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy];

    function tick(dt) {
      const w = box.clientWidth;
      const h = box.clientHeight;
      paper.size(w, h);
      const p = Hand.still ? 1 : through(root);
      at.to = p;
      let moving = at.tick(dt);
      const u = at.at;
      const q = part(u, 0.2, 0.86);
      moving = [spin.tick(dt), nod.tick(dt), flap.tick(dt)].some(Boolean) || moving;
      if (flapping > 0) {
        flapping -= dt;
        flap.to = Math.sin(flapping * 15) > 0 ? 1 : -0.35;
        if (flapping <= 0) flap.to = 0;
        moving = true;
      }
      const f = clamp(q * D.count + (q > 0.985 ? flap.at * 7 : 0), 0, last);
      const i = Math.min(last - 1, Math.floor(f));
      const k = f - i;
      const ease = smooth(part(q, 0, 0.5));
      const roll = Math.PI * (1 - ease);
      const yaw = mix(45, -30, smooth(part(q, 0.02, 0.95))) * (Math.PI / 180) + spin.at;
      const pitch = mix(90, 15, smooth(part(q, 0, 0.55))) * (Math.PI / 180) + nod.at;
      const size = Math.min(w, h * 0.92) * (mix(0.33, 0.42, smooth(part(q, 0.3, 0.6))) + 0.2 * smooth(part(q, 0.66, 0.96)));
      if (q < 1 || !S) plan(part(u, 0.02, 0.2), Math.min(w, h * 0.92) * 0.33);
      const [sr, cr, sy, cy, sp, cp] = [Math.sin(roll), Math.cos(roll), Math.sin(yaw), Math.cos(yaw), Math.sin(pitch), Math.cos(pitch)];
      const down = mix(0, -0.12, smooth(part(q, 0.5, 1)));
      let low = 1e9;
      for (let n = 0; n < N; n++) {
        const o = (i * N + n) * 3;
        const o2 = o + N * 3;
        let v = [0, 1, 2].map((c) => mix(all[o + c], all[o2 + c], k) / 10000);
        v = yaw3(roll3(v, sr, cr), sy, cy);
        v = roll3([v[0], v[1] + down, v[2]], sp, cp);
        spots[n][0] = v[0] * size;
        spots[n][1] = v[1] * size;
        spots[n][2] = v[2] * size;
        low = Math.min(low, spots[n][1]);
      }
      // Which layer lies on which changes with every stage of folding.
      const [b, nar, leg, head] = [g(q, "base") ** 5, g(q, "narrow"), g(q, "leg"), g(q, "head")];
      const share = [b * (1 - nar), nar * (1 - leg), leg * (1 - head), head];
      for (let t = 0; t < count; t++) {
        const [A, B, C] = [D.tris[t * 3], D.tris[t * 3 + 1], D.tris[t * 3 + 2]];
        const o = D.order[t];
        const off = (share[0] * o[0] + share[1] * o[1] + share[2] * o[2] + share[3] * o[3]) * size * 0.005;
        corner3(list, t * 27, spots[A], spots[B], spots[C], uv[A], uv[B], uv[C], [0, nar, head][D.white[t]], off);
      }
      const lean = Math.sin(pitch);
      paper.draw(list, {
        outside: token("--accent-paper"),
        distance: 1500,
        tone: [0.58, 1.17],
        floor: { y: low - size * 0.05 * (1 - ease), lean },
      });
      steps.forEach((li, n) => li.classList.toggle("on", u > [0, 0.05, 0.8][n]));
      if (q >= 1) root.dataset.rest = "";
      else delete root.dataset.rest;
      return moving;
    }
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => ((drawn = -1), (S = 0), wake()));
    scene(root, tick);

    const flutter = hint(box, () => (flapping = 0.45));
    // Turn it with a finger, tap it to flap.
    box.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      const from = [event.clientX, event.clientY];
      const start = [spin.at, nod.at];
      let far = 0;
      const id = event.pointerId;
      const move = (e) => {
        if (e.pointerId !== id) return;
        far = Math.max(far, Math.hypot(e.clientX - from[0], e.clientY - from[1]));
        if (far < 4) return;
        flutter.used();
        spin.to = start[0] + (e.clientX - from[0]) * 0.011;
        if (e.pointerType === "mouse") nod.to = clamp(start[1] + (e.clientY - from[1]) * 0.005, -0.5, 0.9);
        wake();
      };
      const end = (e) => {
        if (e.pointerId !== id) return;
        ["pointermove", "pointerup", "pointercancel"].forEach((n) => removeEventListener(n, n === "pointermove" ? move : end));
        if (far < 4 && e.type === "pointerup") {
          flutter.used();
          flapping = 0.9;
          wake();
        }
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", end);
      addEventListener("pointercancel", end);
    });
    box.addEventListener("keydown", ({ key }) => {
      const way = { ArrowLeft: -0.5, ArrowRight: 0.5 }[key];
      if (way) spin.to += way;
      else if (key === "Enter" || key === " ") flapping = 0.9;
      else return;
      wake();
    });
  }
}
