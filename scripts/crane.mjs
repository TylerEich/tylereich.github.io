// Folds a paper crane in a small physics model and saves the shape as it goes.
// Creases are worked out by folding the square flat, a layer at a time.
import fs from "fs";
const D = Math.PI / 180;
const reflect = (p, d) => {
  const l = Math.hypot(...d);
  const [x, y] = [d[0] / l, d[1] / l];
  const a = x * x - y * y,
    b = 2 * x * y;
  return [a, b, b, -a, p[0] - a * p[0] - b * p[1], p[1] - b * p[0] + a * p[1]];
};
const ap = (m, [x, y]) => [
  m[0] * x + m[1] * y + m[4],
  m[2] * x + m[3] * y + m[5],
];
const mul = (m, n) => {
  const o = ap(m, [n[4], n[5]]);
  return [
    m[0] * n[0] + m[1] * n[2],
    m[0] * n[1] + m[1] * n[3],
    m[2] * n[0] + m[3] * n[2],
    m[2] * n[1] + m[3] * n[3],
    ...o,
  ];
};
const det = (m) => m[0] * m[3] - m[1] * m[2];
const R2 = Math.SQRT2,
  h = R2 - 1;
const O = [0, 0],
  K1 = [0, -R2],
  K2 = [-R2, 0],
  M = [-R2 / 2, -R2 / 2],
  P = [-h, -h],
  H = [0, -h];
const I = [1, 0, 0, 1, 0, 0];
const mA = reflect(O, [1, 1]),
  mW = reflect(H, [1, 0]),
  mS = mul(mW, reflect(K1, [P[0] - K1[0], P[1] - K1[1]]));
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split("=")));
const neck = +(args.neck ?? 52),
  tail = +(args.tail ?? 40),
  low = +(args.low ?? 0.06),
  head = +(args.head ?? 0.72),
  wingY = +(args.wing ?? 0.2);

function quarter(isHead) {
  let F = [
    { p: [P, K1, M], m: mS, z: 24, n: "S" },
    { p: [P, M, K2], m: mS, z: 24, n: "S" },
    { p: [P, H, K1], m: mW, z: 23, n: "W" },
    { p: [O, P, H], m: I, z: 22, n: "T" },
    { p: [O, P, K2], m: mA, z: 21, n: "A" },
  ];
  const cut = (poly, f) => {
    const out = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length];
      const da = f(a),
        db = f(b);
      if (da >= -1e-9) out.push(a);
      if ((da > 1e-9 && db < -1e-9) || (da < -1e-9 && db > 1e-9)) {
        const t = da / (da - db);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    return out;
  };
  const fold = (pt, dir, pick, z, extra = {}) => {
    const r = reflect(pt, dir);
    const nrm = [-dir[1], dir[0]];
    const out = [];
    for (const f of F) {
      if (!pick(f)) {
        out.push(f);
        continue;
      }
      const s = (q) => {
        const [x, y] = ap(f.m, q);
        return (x - pt[0]) * nrm[0] + (y - pt[1]) * nrm[1];
      };
      const keep = cut(f.p, (q) => -s(q)),
        move = cut(f.p, s);
      const area = (p) =>
        Math.abs(
          p.reduce(
            (t, a, i) =>
              t +
              a[0] * p[(i + 1) % p.length][1] -
              a[1] * p[(i + 1) % p.length][0],
            0,
          ),
        );
      if (keep.length > 2 && area(keep) > 1e-7) out.push({ ...f, p: keep });
      if (move.length > 2 && area(move) > 1e-7)
        out.push({ ...f, p: move, m: mul(r, f.m), z: z(f.z), ...extra });
    }
    F = out;
  };
  const note = (n) =>
    F.forEach((f) => {
      f.at = [...(f.at ?? []).slice(0, n), [f.z, det(f.m)]];
    });
  note(0);
  // Narrow the leg. The moving side is the outside (left).
  fold(
    [0, -R2],
    [-Math.sin(11.25 * D), Math.cos(11.25 * D)],
    () => true,
    (z) => 50 - z,
    { r: true },
  );
  note(1);
  // Leg up between the layers.
  const phi = (isHead ? neck : tail) * D;
  const d = [-Math.cos(phi), Math.sin(phi)];
  const n = [0 - d[0], -1 - d[1]];
  let dir = [-n[1], n[0]]; // moving side must be down
  if (-dir[1] * 0 + dir[0] * -1 < 0) dir = [-dir[0], -dir[1]];
  const top = [0, -h - low];
  fold(
    top,
    dir,
    (f) => f.n === "S" || f.n === "A",
    (z) => 50 - (z < 25 ? z : z),
    { leg: true },
  );
  // Those landed in 21..29 again: put them inside, 1..9.
  F.forEach((f) => {
    if (f.leg) f.z -= 20;
  });
  note(2);
  if (isHead) {
    // Tip of the neck: K2 now sits at distance L from the crease, along d.
    const L = R2 - h - low;
    const at = [top[0] + d[0] * L * head, top[1] + d[1] * L * head];
    const turn = -118 * D;
    const e = [
      d[0] * Math.cos(-turn) - d[1] * Math.sin(-turn),
      d[0] * Math.sin(-turn) + d[1] * Math.cos(-turn),
    ];
    const nn = [d[0] - e[0], d[1] - e[1]];
    let dd = [-nn[1], nn[0]];
    const side = -dd[1] * d[0] + dd[0] * d[1];
    if (side < 0) dd = [-dd[0], -dd[1]];
    fold(
      at,
      dd,
      (f) => f.leg,
      (z) => (10 - z) / 10,
      { head: true },
    );
  }
  note(3);
  fold(
    [0, -h + wingY],
    [1, 0],
    (f) => (f.n === "S" || f.n === "W") && !f.leg,
    (z) => 90 - z,
    { wing: true },
  );
  return F;
}
const mir = (F, right, back) =>
  F.map((f) => {
    // paper mirror and folded mirror
    const pm = [right ? -1 : 1, 0, 0, back ? -1 : 1, 0, 0],
      fm = [right ? -1 : 1, 0, 0, 1, 0, 0];
    let p = f.p.map((q) => ap(pm, q));
    if (right !== back) p = p.slice().reverse();
    return {
      ...f,
      p,
      m: mul(fm, mul(f.m, pm)),
      z: back ? -f.z : f.z,
      at: f.at.map(([z, d]) => [
        back ? -z : z,
        d *
          (right !== back ? 1 : 1) *
          (right ? -1 : 1) *
          (right !== back ? -1 : 1) *
          (back ? 1 : 1),
      ]),
      id: [right, back],
    };
  });
const L = quarter(true),
  Rr = quarter(false);
let F = [
  ...mir(L, false, false),
  ...mir(Rr, true, false),
  ...mir(L, false, true),
  ...mir(Rr, true, true),
];
// shared points
const V = [];
const vid = (q) => {
  let i = V.findIndex((v) => Math.hypot(v[0] - q[0], v[1] - q[1]) < 1e-5);
  if (i < 0) i = V.push(q) - 1;
  return i;
};
F.forEach((f) => {
  f.v = f.p.map(vid);
});
// points that sit on a neighbour's edge
F.forEach((f) => {
  for (let i = 0; i < f.v.length; i++) {
    const a = V[f.v[i]],
      b = V[f.v[(i + 1) % f.v.length]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let best = -1,
      bt = 1;
    V.forEach((c, k) => {
      if (f.v.includes(k)) return;
      const t =
        ((c[0] - a[0]) * (b[0] - a[0]) + (c[1] - a[1]) * (b[1] - a[1])) / l / l;
      const off =
        Math.abs(
          (c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0]),
        ) / l;
      if (off < 1e-5 && t > 1e-5 && t < bt) {
        bt = t;
        best = k;
      }
    });
    if (best >= 0) {
      f.v.splice(i + 1, 0, best);
    }
  }
});
const area2 = (a, b, c) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
F.forEach((f) => {
  if (
    f.v.reduce(
      (t, a, i) =>
        t +
        V[a][0] * V[f.v[(i + 1) % f.v.length]][1] -
        V[a][1] * V[f.v[(i + 1) % f.v.length]][0],
      0,
    ) < 0
  )
    f.v.reverse();
});
// ear clip, best angles first
const tris = [];
F.forEach((f, fi) => {
  const p = f.v.slice();
  while (p.length > 3) {
    let best = -1,
      bq = -1;
    for (let i = 0; i < p.length; i++) {
      const [a, b, c] = [
        V[p[(i + p.length - 1) % p.length]],
        V[p[i]],
        V[p[(i + 1) % p.length]],
      ];
      const ar = area2(a, b, c);
      if (ar < 1e-7) continue;
      const q =
        ar /
        Math.max(
          Math.hypot(a[0] - b[0], a[1] - b[1]),
          Math.hypot(c[0] - b[0], c[1] - b[1]),
          Math.hypot(a[0] - c[0], a[1] - c[1]),
        ) **
          2;
      if (q > bq) {
        bq = q;
        best = i;
      }
    }
    if (best < 0) break;
    tris.push([
      p[(best + p.length - 1) % p.length],
      p[best],
      p[(best + 1) % p.length],
      fi,
    ]);
    p.splice(best, 1);
  }
  if (area2(...p.map((i) => V[i])) > 1e-7) tris.push([...p, fi]);
});
// edges
const E = new Map();
tris.forEach((t, ti) => {
  for (let i = 0; i < 3; i++) {
    const a = t[i],
      b = t[(i + 1) % 3],
      o = t[(i + 2) % 3];
    const k = Math.min(a, b) + "_" + Math.max(a, b);
    if (!E.has(k)) E.set(k, { a, b, s: [] });
    E.get(k).s.push({ o, t: ti, f: t[3], fwd: true, a, b });
  }
});
const bars = [],
  hinges = [];
const creases = [];
for (const e of E.values()) {
  bars.push([
    e.a,
    e.b,
    Math.hypot(V[e.a][0] - V[e.b][0], V[e.a][1] - V[e.b][1]),
  ]);
  if (e.s.length !== 2) continue;
  const [s, r] = e.s;
  const f = F[s.f],
    g = F[r.f];
  let target = 0,
    kind = "flat";
  if (s.f !== r.f && det(f.m) * det(g.m) < 0) {
    const [u, w] = det(f.m) > 0 ? [f, g] : [g, f];
    target = w.z > u.z ? Math.PI : -Math.PI;
    kind = "fold";
    if (!!f.wing !== !!g.wing) {
      kind = "wing";
    }
    creases.push([e.a, e.b, target > 0 ? 1 : -1]);
  }
  let stage = "base";
  if (kind !== "flat") {
    if (!!f.wing !== !!g.wing) stage = "wing";
    else if (!!f.head !== !!g.head) stage = "head";
    else if (!!f.leg !== !!g.leg) stage = "leg";
    else if (!!f.r !== !!g.r) stage = "narrow";
    else if (f.z * g.z < 0 && f.leg) stage = f.head ? "ridge2" : "ridge";
  }
  hinges.push({ a: s.a, b: s.b, c: s.o, d: r.o, target, kind, stage });
}
console.log(
  "points",
  V.length,
  "tris",
  tris.length,
  "folds",
  hinges.filter((x) => x.kind !== "flat").length,
  "wing",
  hinges.filter((x) => x.kind === "wing").length,
  "border",
  [...E.values()].filter((e) => e.s.length === 1).length,
  "bad",
  [...E.values()].filter((e) => e.s.length > 2).length,
);
// Maekawa check at inside points
const deg = {};
hinges.forEach((x) => {
  if (x.kind !== "flat")
    for (const v of [x.a, x.b]) {
      deg[v] ??= [0, 0];
      deg[v][x.target > 0 ? 0 : 1]++;
    }
});
const inside = V.map((v, i) => i).filter(
  (i) => Math.abs(V[i][0]) + Math.abs(V[i][1]) < R2 - 1e-6,
);
console.log(
  "maekawa fails",
  inside
    .filter((i) => deg[i] && Math.abs(deg[i][0] - deg[i][1]) !== 2)
    .map((i) => [V[i].map((n) => +n.toFixed(3)), deg[i]]),
);

/* the paper: stiff along its surface, springy at its folds */
const N = V.length;
const X = new Float64Array(N * 3),
  U = new Float64Array(N * 3),
  G = new Float64Array(N * 3);
V.forEach((v, i) => {
  X[i * 3] = v[0];
  X[i * 3 + 1] = v[1];
  X[i * 3 + 2] = 0;
});
const EA = +(args.ea ?? 60),
  KF = +(args.kf ?? 0.9),
  KC = +(args.kc ?? 0.45);
const damp = +(args.damp ?? 0.4);
let kmax = 0;
bars.forEach((b) => {
  b.k = EA / b[2];
  kmax = Math.max(kmax, b.k);
});
const dt = 0.6 / Math.sqrt(kmax * 6);
hinges.forEach((x) => {
  const l = Math.hypot(V[x.a][0] - V[x.b][0], V[x.a][1] - V[x.b][1]);
  x.k = l * (x.kind === "flat" ? KF : KC);
  x.last = 0;
});
const end = +(args.end ?? 1),
  wingEnd = +(args.wingend ?? 0.42);
const v3 = (i) => [X[i * 3], X[i * 3 + 1], X[i * 3 + 2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cr = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len = (a) => Math.sqrt(dot(a, a));
const between = (q, a, b) => {
  const x = Math.min(1, Math.max(0, (q - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const T = {
  base: [0, 0.44],
  narrow: [0.4, 0.58],
  leg: [0.54, 0.8],
  head: [0.76, 0.9],
  wing: [0.78, 1],
};
function goalOf(x, q) {
  if (x.kind === "flat") return 0;
  const s = Math.sign(x.target);
  const g = (n) => between(q, ...T[n]);
  if (x.stage === "ridge") return Math.PI * end * (g("base") - 2 * g("leg"));
  if (x.stage === "ridge2")
    return Math.PI * end * (g("base") - 2 * g("leg") + 2 * g("head"));
  if (x.stage === "wing")
    return s * Math.PI * (wingEnd * g("wing") + Math.max(0, q - 1) * 0.9);
  return s * Math.PI * end * g(x.stage);
}
function step(now) {
  G.fill(0);
  for (const b of bars) {
    const i = b[0] * 3,
      j = b[1] * 3;
    const dx = X[j] - X[i],
      dy = X[j + 1] - X[i + 1],
      dz = X[j + 2] - X[i + 2];
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const f = (b.k * (l - b[2])) / l;
    const c = 2 * damp * Math.sqrt(b.k);
    G[i] += f * dx + c * (U[j] - U[i]);
    G[i + 1] += f * dy + c * (U[j + 1] - U[i + 1]);
    G[i + 2] += f * dz + c * (U[j + 2] - U[i + 2]);
    G[j] -= f * dx + c * (U[j] - U[i]);
    G[j + 1] -= f * dy + c * (U[j + 1] - U[i + 1]);
    G[j + 2] -= f * dz + c * (U[j + 2] - U[i + 2]);
  }
  for (const q of hinges) {
    const a = v3(q.a),
      b = v3(q.b),
      c = v3(q.c),
      d = v3(q.d);
    const e = sub(b, a);
    const L = len(e);
    const n1 = cr(e, sub(c, a)),
      n2 = cr(sub(d, a), e);
    const A1 = len(n1),
      A2 = len(n2);
    if (A1 < 1e-9 || A2 < 1e-9) continue;
    const m1 = n1.map((x) => x / A1),
      m2 = n2.map((x) => x / A2);
    const eh = e.map((x) => x / L);
    let th = Math.atan2(dot(cr(m1, m2), eh), dot(m1, m2)); // + when it's a mountain seen from the front
    while (th - q.last > Math.PI) th -= 2 * Math.PI;
    while (th - q.last < -Math.PI) th += 2 * Math.PI;
    q.last = th;
    const goal = -goalOf(q, now);
    const f = q.k * (goal - th);
    const h1 = A1 / L,
      h2 = A2 / L;
    const t1 = dot(sub(c, a), eh) / L,
      t2 = dot(sub(d, a), eh) / L;
    // moving c along m1 opens or closes the fold
    const g1 = m1.map((x) => (-x * f) / h1),
      g2 = m2.map((x) => (-x * f) / h2);
    for (let k = 0; k < 3; k++) {
      G[q.c * 3 + k] += g1[k];
      G[q.d * 3 + k] += g2[k];
      G[q.a * 3 + k] -= g1[k] * (1 - t1) + g2[k] * (1 - t2);
      G[q.b * 3 + k] -= g1[k] * t1 + g2[k] * t2;
    }
  }
  const drag = +(args.drag ?? 0.02);
  for (let i = 0; i < N * 3; i++) {
    U[i] = (U[i] + G[i] * dt) * (1 - drag);
    X[i] += U[i] * dt;
  }
}
const frames = [];
const count = +(args.frames ?? 48),
  per = +(args.per ?? 3000);
const strain = () =>
  Math.max(
    ...bars.map((b) => Math.abs(len(sub(v3(b[0]), v3(b[1]))) / b[2] - 1)),
  );
const angle = () =>
  hinges
    .filter((x) => x.kind === "fold")
    .reduce(
      (s, x) =>
        s +
        Math.abs(x.last / x.target + 0) /
          hinges.filter((y) => y.kind === "fold").length,
      0,
    );
frames.push(Array.from(X));
for (let f = 1; f <= count + 8; f++) {
  for (let s = 0; s < per; s++) {
    const q = (f - 1 + s / per) / count;
    step(q);
  }
  frames.push(Array.from(X));
  if (f % 8 === 0)
    console.log(
      "frame",
      f,
      "strain",
      strain().toFixed(4),
      "mean fold",
      angle().toFixed(3),
      "worst",
      Math.max(
        ...hinges
          .filter((x) => x.kind === "fold")
          .map((x) => Math.abs(-x.last - goalOf(x, f / count))),
      ).toFixed(3),
    );
}
fs.writeFileSync(
  "/tmp/w/out/crane.json",
  JSON.stringify({
    V,
    tris: tris.map((t) => t.slice(0, 3)),
    creases,
    frames,
    count,
    layers: tris.map((t) => F[t[3]].at.map(([z, d]) => [z, Math.sign(d)])),
    T,
    border: [...E.values()]
      .filter((e) => e.s.length === 1)
      .map((e) => [e.a, e.b]),
    O: vid(O),
    K: [vid([0, -R2]), vid([-R2, 0]), vid([0, R2]), vid([R2, 0])],
  }),
);

/* ---------- saved for the page ----------
   Every frame turned the same way round: x from tail to neck, y up, z out along a wing. */
{
  const unit = (a) => a.map((n) => n / len(a));
  const K = [
    [0, -R2],
    [-R2, 0],
    [0, R2],
    [R2, 0],
  ].map(vid);
  const all = new Int16Array(frames.length * N * 3);
  frames.forEach((fr, f) => {
    const at = (i) => fr.slice(i * 3, i * 3 + 3);
    const c = [0, 1, 2].map(
      (k) => fr.reduce((s, n, i) => s + (i % 3 === k ? n : 0), 0) / N,
    );
    const x = unit(sub(at(K[1]), at(K[3])));
    let z = sub(at(K[0]), at(K[2]));
    const along = dot(z, x);
    z = unit(z.map((n, k) => n - x[k] * along)).map((n) => -n);
    const y = cr(z, x);
    for (let i = 0; i < N; i++) {
      const p = sub(at(i), c);
      [x, y, z].forEach((axis, k) => {
        all[(f * N + i) * 3 + k] = Math.round(dot(p, axis) * 10000);
      });
    }
  });
  // Layers count up from the middle, small numbers only.
  const order = tris.map((t) =>
    F[t[3]].at.map(([z, d], n) => {
      let a = Math.abs(z);
      if (n < 2) a -= 20;
      else if (a > 10) a -= 11;
      return +(Math.sign(z) * Math.sign(d) * a).toFixed(1);
    }),
  );
  // 1: colored on both sides once it's narrowed. 2: once the neck and tail are up. 0: a wing.
  const white = tris.map((t) => {
    const f = F[t[3]];
    return f.r && (f.n === "T" || f.n === "W")
      ? 1
      : f.leg || f.r || f.n === "A" || f.n === "T"
        ? 2
        : 0;
  });
  const out = {
    count,
    points: V.map((v) => v.map((n) => +n.toFixed(4))),
    tris: tris.flatMap((t) => t.slice(0, 3)),
    order,
    white,
    folds: creases,
    times: T,
    frames: Buffer.from(all.buffer).toString("base64"),
  };
  fs.writeFileSync(
    new URL("../js/crane-data.js", import.meta.url),
    "// A paper crane folding, saved from a small physics model (scripts/crane.mjs).\nwindow.CRANE = " +
      JSON.stringify(out) +
      ";\n",
  );
}
