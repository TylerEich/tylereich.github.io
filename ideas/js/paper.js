"use strict";
/* ---------- paper in three dimensions ----------
   A very small renderer: flat sheets, two sides, one light, and a soft shadow.
   Everything it draws is a list of triangles worked out each frame. */
function Paper(face, ground) {
  const gl = face.getContext?.("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `
    attribute vec3 at; attribute vec3 normal; attribute vec3 skin;
    uniform vec4 view; // half width, half height, distance, reach
    varying vec3 n; varying vec3 p; varying vec3 s;
    void main() {
      n = normal; p = at; s = skin;
      float d = view.z - at.z;
      gl_Position = vec4(at.x * view.z / view.x, at.y * view.z / view.y, (d - view.z) / view.w * d, d);
    }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    varying vec3 n; varying vec3 p; varying vec3 s;
    uniform vec4 view; uniform vec3 outside; uniform vec2 tone; uniform sampler2D sheet;
    float speck(vec2 q) { return fract(sin(dot(floor(q), vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 to = normalize(vec3(0.0, 0.0, view.z) - p);
      float facing = dot(n, to);
      vec3 up = facing > 0.0 ? n : -n;
      vec3 light = normalize(vec3(-0.42, 0.74, 0.56));
      float lit = dot(up, light);
      vec3 paper = texture2D(sheet, s.xy).rgb;
      vec3 color = mix(paper, outside, facing > 0.0 ? 1.0 : s.z);
      // Thin paper lets a little light through from behind.
      float bright = lit > 0.0 ? mix(tone.x + 0.16, tone.y, lit) : tone.x + 0.16 + lit * 0.16;
      bright += (speck(s.xy * 420.0) - 0.5) * 0.022;
      gl_FragColor = vec4(color * bright, 1.0);
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const at = (name) => gl.getAttribLocation(program, name);
  const use = Object.fromEntries(["view", "outside", "tone", "sheet"].map((k) => [k, gl.getUniformLocation(program, k)]));
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  [["at", 0], ["normal", 12], ["skin", 24]].forEach(([name, offset]) => {
    gl.enableVertexAttribArray(at(name));
    gl.vertexAttribPointer(at(name), 3, gl.FLOAT, false, 36, offset);
  });
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.enable(gl.DEPTH_TEST);
  const soft = ground?.getContext("2d");
  let [w, h] = [0, 0];

  const rgb = (color) => (color.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map((n) => n / 255);
  return {
    // The drawing on the white side. A square canvas, a power of two across.
    skin(picture) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    size(width, height, most = 2) {
      const ratio = Math.min(devicePixelRatio || 1, most);
      if (w === width && h === height) return;
      [w, h] = [width, height];
      face.width = Math.round(w * ratio);
      face.height = Math.round(h * ratio);
      if (soft) {
        ground.width = Math.round(w / 3);
        ground.height = Math.round(h / 3);
      }
      gl.viewport(0, 0, face.width, face.height);
    },
    clear() {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      soft?.clearRect(0, 0, ground.width, ground.height);
    },
    /* list: 9 numbers a corner (place, normal, u v and how colored the white
       side is), in pixels from the middle. floor: how far down the ground is. */
    draw(list, { outside, distance = 1400, tone = [0.62, 1.06], floor } = {}) {
      this.clear();
      gl.uniform4f(use.view, w / 2, h / 2, distance, 3000);
      gl.uniform3f(use.outside, ...rgb(outside));
      gl.uniform2f(use.tone, ...tone);
      gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, list.length / 9);
      if (!soft || floor === undefined) return;
      soft.setTransform(1 / 3, 0, 0, 1 / 3, ground.width / 2, ground.height / 2);
      soft.beginPath();
      for (let i = 0; i < list.length; i += 27) {
        for (let k = 0; k < 3; k++) {
          const [x, y, z] = [list[i + k * 9], list[i + k * 9 + 1], list[i + k * 9 + 2]];
          const high = y - floor.y;
          // The ground leans away from us, the way the camera looks at it.
          const gx = x + high * 0.32;
          const gy = floor.y + (z - high * 0.1) * -floor.lean;
          const m = distance / (distance - z);
          soft[k ? "lineTo" : "moveTo"](gx * m, -gy * m);
        }
        soft.closePath();
      }
      soft.fillStyle = "#000";
      soft.fill("nonzero");
    },
  };
}
// Turns three corners into the numbers draw() wants, pushed along by `off`.
function corner3(out, i, a, b, c, ua, ub, uc, colored, off = 0) {
  const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2];
  const fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2];
  let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
  const l = Math.hypot(nx, ny, nz) || 1;
  nx /= l; ny /= l; nz /= l;
  [[a, ua], [b, ub], [c, uc]].forEach(([p, u], k) => {
    out.set([p[0] + nx * off, p[1] + ny * off, p[2] + nz * off, nx, ny, nz, u[0], u[1], colored], i + k * 9);
  });
}
