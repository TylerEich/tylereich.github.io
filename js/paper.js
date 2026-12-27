"use strict";
/* ---------- a sheet that folds into a plane ----------
   One square of paper in a small WebGL scene. The paper bends as it folds, the
   way a real one does, and it throws its own soft shadow on the page. Every
   crease in a dart starts at the nose, so the sheet is made of thin wedges that
   all meet there. */
function Paper(face) {
  const RAD = Math.PI / 180;
  // Where each wedge begins and ends, in degrees from the middle. The corner of
  // the sheet is at 26.565, and 11.25, 22.5 and 45 are the creases.
  const WEDGES = [
    [0, 5.625, 11.25],
    [11.25, 16.875, 22.5],
    [22.5, 24.5, 26.565, 31, 33.75],
    [33.75, 39.4, 45],
    [45, 50.6, 56.25],
    [56.25, 63, 67.5],
    [67.5, 73, 78.75],
    [78.75, 84.4, 90],
  ];
  const RINGS = 14;
  const REACH = 1600; // how far away the eye is
  const points = []; // which side, the angle, how far out, and its wedge
  const order = [];
  for (const side of [1, -1])
    for (const wedge of WEDGES)
      wedge.forEach((deg, i) => {
        const max = Math.min(
          0.5 / Math.sin(deg * RAD),
          1 / Math.cos(deg * RAD),
        );
        for (let k = 0; k <= RINGS; k++) {
          const n = points.length;
          const r = (max * k) / RINGS;
          const mid = (wedge[0] + wedge.at(-1)) / 2;
          points.push({ side, deg, r, mid });
          if (!i || !k) continue;
          const back = RINGS + 1;
          order.push(n - 1, n, n - back, n - back, n - back - 1, n - 1);
        }
      });

  /* Bends whatever lies past the crease at `deg` by an angle. `curl` is how much
     the far end hangs behind while the rest is already on its way. */
  function bend([x, y, z], deg, by, curl, wide) {
    const [s, c] = [Math.sin(deg * RAD), Math.cos(deg * RAD)];
    const along = x * s - y * c;
    const d = x * c + y * s;
    const k = curl / wide;
    const end = by - k * d;
    let [out, up] = [d * Math.cos(by), d * Math.sin(by)];
    if (Math.abs(k * d) > 1e-4) {
      out = (Math.sin(by) - Math.sin(end)) / k;
      up = (Math.cos(end) - Math.cos(by)) / k;
    }
    out -= Math.sin(end) * z;
    up += Math.cos(end) * z;
    return [along * s + out * c, -along * c + out * s, up];
  }
  // `folds` has the two sides apart, because hands do one and then the other.
  function fold(side, mid, x, y, W, { first, second, keel, wing }) {
    const i = side > 0 ? 0 : 1;
    const curl = (a) => Math.sin(clamp(a / Math.PI) * Math.PI) * 0.95;
    let p = [x, y, 0];
    let at = mid;
    if (at > 45) {
      p = bend(p, 45, first[i], curl(first[i]), W * 0.7);
      at = 90 - at;
    }
    if (at > 22.5) {
      p = bend(p, 22.5, second[i], curl(second[i]), W * 0.42);
      at = 45 - at;
    }
    if (at > 11.25) p = bend(p, 11.25, -wing[0], -wing[1], W * 0.3);
    return bend(p, 0, keel, 0, W);
  }

  let gl = null;
  let parts = null;
  const data = new Float32Array(points.length * 8);
  const VERTEX = `#version 300 es
    layout(location = 0) in vec3 at;
    layout(location = 1) in vec3 normal;
    layout(location = 2) in vec2 place;
    uniform vec2 screen;
    uniform vec4 drop;
    uniform float flat_;
    out vec3 spot;
    out vec3 facing;
    out vec2 on;
    void main() {
      spot = at;
      facing = normal;
      on = place;
      if (flat_ > 0.) {
        vec2 p = at.xy + at.z * vec2(.1, -.3) + vec2(0., -9.) + drop.xy * (drop.z + at.z * .11);
        gl_Position = vec4(p / screen, flat_, 1.);
        return;
      }
      float w = (${REACH}. - at.z) / ${REACH}.;
      gl_Position = vec4(at.xy / screen, -at.z / 2400. * w, w);
    }`;
  const FRAGMENT = `#version 300 es
    precision highp float;
    in vec3 spot;
    in vec3 facing;
    in vec2 on;
    uniform vec4 drop;
    uniform float flat_;
    uniform float wide;
    uniform vec3 outside;
    uniform vec4 bends;
    uniform sampler2D page;
    out vec4 color;
    const vec3 SUN = vec3(-.36, .5, .7875);
    void main() {
      if (flat_ > 0.) {
        color = vec4(0., 0., 0., drop.w);
        return;
      }
      vec3 n = normalize(facing);
      bool front = dot(n, vec3(0., 0., ${REACH}.) - spot) > 0.;
      if (!front) n = -n;
      float light = 1. + (dot(n, SUN) - SUN.z) * .74;
      // It gets darker down in a fold, and a crease shows as a thin line.
      vec2 p = vec2(abs(on.x - .5), on.y) * wide;
      float r = length(p);
      float a = atan(p.x, p.y);
      float side = on.x > .5 ? 0. : 1.;
      float one = side < .5 ? bends.x : bends.y;
      float two = side < .5 ? bends.z : bends.w;
      float d1 = r * abs(sin(a - .785398));
      float d2 = r * abs(sin((a > .785398 ? 1.570796 - a : a) - .392699));
      float in1 = smoothstep(.2, .75, one) * (1. - .55 * smoothstep(.9, 1., one));
      float in2 = smoothstep(.2, .75, two) * (1. - .55 * smoothstep(.9, 1., two));
      light *= 1. - .26 * in1 * exp(-d1 / (wide * .075)) - .22 * in2 * exp(-d2 / (wide * .06));
      light += .1 * (smoothstep(.3, .9, one) * exp(-d1 * d1) + smoothstep(.3, .9, two) * exp(-d2 * d2));
      vec3 paper = front ? texture(page, on).rgb : outside;
      color = vec4(paper * clamp(light, .5, 1.13), 1.);
    }`;
  function build() {
    if (gl && !gl.isContextLost()) return true;
    gl = face.getContext("webgl2", {
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!gl) return false;
    const program = gl.createProgram();
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    parts = {};
    for (const name of ["screen", "drop", "flat_", "wide", "outside", "bends"])
      parts[name] = gl.getUniformLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    [3, 3, 2].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, [0, 12, 24][i]);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint16Array(order),
      gl.STATIC_DRAW,
    );
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  // A few faint copies of the shape, spread out, make one soft shadow.
  const SOFT = 28;
  const spread = Array.from({ length: SOFT }, (_, i) => {
    const [r, a] = [Math.sqrt((i + 0.5) / SOFT), i * 2.39996];
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  let [w, h] = [0, 0];
  return {
    // Sets it up: the size of the window and what's written on the sheet.
    // Says no if this browser can't do it.
    ready(picture) {
      if (!build()) return false;
      [w, h] = [innerWidth, innerHeight];
      const k = Math.min(devicePixelRatio || 1, 2);
      face.style.width = `${w}px`;
      face.style.height = `${h}px`;
      face.width = Math.round(w * k);
      face.height = Math.round(h * k);
      gl.viewport(0, 0, face.width, face.height);
      gl.uniform2f(parts.screen, w / 2, h / 2);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        picture,
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      const set = (name, how) => gl.texParameteri(gl.TEXTURE_2D, name, how);
      set(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      set(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      set(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return true;
    },
    // Lets go of the big picture until next time.
    clear() {
      face.width = face.height = 1;
    },
    /* folds: how far each crease is bent. pose: where the middle of it is, in
       pixels from the middle of the window, and how it's turned. */
    draw(folds, pose, { size: W, outside, shadow, soft }) {
      const { x, y, z, head, tilt, bank, scale } = pose;
      const [ch, sh] = [Math.cos(head), Math.sin(head)];
      const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
      const [cb, sb] = [Math.cos(bank), Math.sin(bank)];
      const turn = ([a, b, c]) => {
        [a, c] = [a * cb + c * sb, -a * sb + c * cb];
        [b, c] = [b * ct - c * st, b * st + c * ct];
        return [a * ch - b * sh, a * sh + b * ch, c];
      };
      const e = W * 0.002;
      points.forEach(({ side, deg, r, mid }, i) => {
        const px = Math.sin(deg * RAD) * r * W;
        const py = -Math.cos(deg * RAD) * r * W;
        const p = fold(side, mid, px, py, W, folds);
        const q = fold(side, mid, px + e, py, W, folds);
        const s = fold(side, mid, px, py + e, W, folds);
        const [ax, ay, az] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        const [bx, by, bz] = [s[0] - p[0], s[1] - p[1], s[2] - p[2]];
        const n = turn([
          side * (ay * bz - az * by),
          az * bx - ax * bz,
          ax * by - ay * bx,
        ]);
        const l = Math.hypot(...n) || 1;
        const at = turn([
          side * p[0] * scale,
          (p[1] + W / 2) * scale,
          p[2] * scale,
        ]);
        const o = i * 8;
        data[o] = at[0] + x;
        data[o + 1] = at[1] + y;
        data[o + 2] = at[2] + z;
        data[o + 3] = n[0] / l;
        data[o + 4] = n[1] / l;
        data[o + 5] = n[2] / l;
        data[o + 6] = (side * px) / W + 0.5;
        data[o + 7] = -py / W;
      });
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const go = () =>
        gl.drawElements(gl.TRIANGLES, order.length, gl.UNSIGNED_SHORT, 0);
      // Each copy is a hair closer than the last, so none counts twice.
      if (shadow > 0.004)
        spread.forEach(([a, b], i) => {
          gl.uniform1f(parts.flat_, 0.99 - i * 0.001);
          gl.uniform4f(parts.drop, a, b, soft, shadow / SOFT);
          go();
        });
      gl.uniform1f(parts.flat_, 0);
      gl.uniform1f(parts.wide, W);
      gl.uniform3f(parts.outside, ...outside);
      gl.uniform4f(
        parts.bends,
        ...[...folds.first, ...folds.second].map((n) => n / Math.PI),
      );
      go();
    },
  };
}
