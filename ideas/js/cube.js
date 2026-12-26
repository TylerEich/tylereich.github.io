"use strict";
/* ---------- a pencil cube ----------
   Mixed up when you get here. It solves itself. Tap it and it goes again. */
{
  const root = $("#cube");
  const node = $("canvas", root);
  const pen = node.getContext?.("2d");
  const MIX = [["x", 1, 1], ["y", 1, -1], ["z", 1, 1], ["x", -1, -1], ["y", 0, 1], ["z", 1, -1]];
  const axes = { x: [1, 2], y: [2, 0], z: [0, 1] };
  const turn = (p, axis, a) => {
    const [i, j] = axes[axis];
    const out = p.slice();
    out[i] = p[i] * Math.cos(a) - p[j] * Math.sin(a);
    out[j] = p[i] * Math.sin(a) + p[j] * Math.cos(a);
    return out;
  };
  const cubes = [];
  for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (x || y || z) cubes.push({ at: [x, y, z], home: [x, y, z], up: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] });
  const index = { x: 0, y: 1, z: 2 };
  function finish([axis, layer, way]) {
    for (const c of cubes) {
      if (Math.round(c.at[index[axis]]) !== layer) continue;
      c.at = turn(c.at, axis, (way * Math.PI) / 2).map(Math.round);
      c.up = c.up.map((u) => turn(u, axis, (way * Math.PI) / 2).map(Math.round));
    }
  }
  const undo = ([axis, layer, way]) => [axis, layer, -way];
  const look = { yaw: -0.62, pitch: 0.5 };
  let move = null;
  let t = 0;
  let queue = [];
  function paint() {
    const w = root.clientWidth;
    const k = Math.min(devicePixelRatio || 1, 2);
    if (node.width !== w * k) node.width = node.height = w * k;
    pen.setTransform(k, 0, 0, k, (w * k) / 2, (w * k) / 2);
    pen.clearRect(-w, -w, 2 * w, 2 * w);
    pen.lineJoin = "round";
    pen.lineWidth = 1.3;
    pen.strokeStyle = token("--pencil");
    const [paper, grey, hot] = [token("--paper"), token("--shade"), token("--accent-paper")];
    const size = w * 0.155;
    const view = (p) => {
      let q = turn(p, "y", look.yaw);
      q = turn(q, "x", look.pitch);
      const m = 9 / (9 - q[2]);
      return [q[0] * size * m, -q[1] * size * m, q[2]];
    };
    const sides = [];
    for (const c of cubes) {
      const moving = move && Math.round(c.at[index[move[0]]]) === move[1];
      const spin = (p) => (moving ? turn(p, move[0], (move[2] * Math.PI * smooth(t)) / 2) : p);
      c.up.forEach((u, axis) => {
        for (const s of [1, -1]) {
          const out = c.home[axis] === s; // this side has a sticker on it
          const n = u.map((v) => v * s);
          const [a, b] = [c.up[(axis + 1) % 3], c.up[(axis + 2) % 3]];
          const quad = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => view(spin(c.at.map((v, d) => v + n[d] * 0.5 + a[d] * i * 0.47 + b[d] * j * 0.47))));
          const area = (quad[1][0] - quad[0][0]) * (quad[2][1] - quad[0][1]) - (quad[1][1] - quad[0][1]) * (quad[2][0] - quad[0][0]);
          const flip = s > 0 ? 1 : -1;
          if (area * flip < 0) continue;
          sides.push({ quad, z: quad.reduce((m, q) => m + q[2], 0), fill: out ? (axis === 1 && s > 0 ? hot : axis === 0 ? grey : paper) : grey });
        }
      });
    }
    sides.sort((p, q) => p.z - q.z);
    for (const { quad, fill } of sides) {
      pen.beginPath();
      quad.forEach(([x, y], i) => pen[i ? "lineTo" : "moveTo"](x + Math.sin(x * 0.9 + y) * 0.5, y + Math.cos(y * 0.7 + x) * 0.5));
      pen.closePath();
      pen.fillStyle = fill;
      pen.fill();
      pen.stroke();
    }
  }
  if (pen) {
    const start = () => (queue = MIX.slice().reverse().map(undo));
    if (!Hand.still) MIX.forEach(finish);
    fit(root, paint);
    let wait = 0.7;
    let ready = false;
    scene(root, (dt) => {
      look.yaw = -0.62 + (0.5 - (root.getBoundingClientRect().top + root.clientHeight / 2) / innerHeight) * 0.5;
      if (ready && (move || queue.length)) {
        wait -= dt;
        if (wait <= 0) {
          move ??= queue.shift();
          t += dt / (move.quick ? 0.16 : 0.42);
          if (t >= 1) {
            finish(move);
            move = null;
            t = 0;
          }
        }
      } else if (ready) root.dataset.rest = "";
      paint();
      return ready && Boolean(move || queue.length);
    });
    if (!Hand.still)
      arrive(root, 0.7, () => {
        start();
        ready = true;
        wake();
      });
    root.onclick = () => {
      if (Hand.still || move || queue.length) return;
      queue = [...MIX.map((m) => Object.assign([...m], { quick: true })), ...MIX.slice().reverse().map(undo)];
      wait = 0;
      again.used();
      wake();
    };
    const again = hint(root, () => {
      queue = [["y", 1, 1], ["y", 1, -1]];
      wait = 0;
    });
  }
}
