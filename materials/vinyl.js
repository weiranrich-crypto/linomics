/* 02 Vinyl. One toy-lacquer ball per day of Pop Mart's inventory: 123 days in 2025,
   then 78 more on top of them, 201 in the first half of 2026. Real collisions,
   and each ball reflects and shades the eight nearest to it. */
Materials.mount("vinyl", async (gl) => {
  "use strict";
  const { program, texture, buffer, random, clamp } = Materials;
  const COUNT = 201, FIRST = 123, NEAR = 8;
  const rnd = random(20260630);

  // The day each ball stands for, printed on both of its poles.
  const sheet = document.createElement("canvas"); sheet.width = sheet.height = 2048;
  const pen = sheet.getContext("2d"), CELLS = 15, step = 2048 / CELLS;
  pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillStyle = "#fff"; pen.font = `${step * .56}px "Marcellus SC", Georgia, serif`;
  for (let i = 0; i < COUNT; i++) pen.fillText(String(i + 1), (i % CELLS + .5) * step, (Math.floor(i / CELLS) + .53) * step, step * .92);
  const numbers = texture(gl, 0, { source: sheet, mip: true });
  const world = texture(gl, 1, { width: 2 + NEAR, height: COUNT, internal: gl.RGBA32F, format: gl.RGBA, type: gl.FLOAT, filter: gl.NEAREST });
  const data = new Float32Array((2 + NEAR) * COUNT * 4);

  const CAMERA = "uniform vec2 size; uniform vec3 eye; uniform float focal, lift;";
  const balls = program(gl, `${CAMERA}
    uniform sampler2D world; layout(location=0) in float id; out vec3 at; flat out int me;
    void main(){
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; me = int(id);
      vec4 b = texelFetch(world, ivec2(0, me), 0);
      // Toward the sides a sphere is seen at a slant and covers more of the page.
      vec3 to = b.xyz - eye; at = vec3(b.xy + corner * b.w * 1.14 * length(to) / -to.z, b.z);
      vec3 d = at - eye; vec2 s = d.xy / -d.z * focal + vec2(0., lift);
      gl_Position = vec4(s / size * 2., 0., 1.);
    }`, `${CAMERA}
    uniform sampler2D world, numbers; uniform float cells; in vec3 at; flat in int me; out vec4 color;
    vec4 ball(int i){ return texelFetch(world, ivec2(0, i), 0); }
    vec3 coat(int i){ return i < ${FIRST} ? vec3(.74, .715, .655) : vec3(.47, .021, .016); }
    vec3 studio(vec3 d){
      vec3 c = mix(vec3(.30, .31, .34), vec3(.82, .82, .80), smoothstep(-.7, .9, d.y));
      vec3 k = normalize(vec3(-.55, .78, .45)); vec3 x = normalize(cross(k, vec3(0., 1., 0.))), y = cross(x, k);
      vec2 s = vec2(dot(d, x), dot(d, y)) / max(dot(d, k), .001);
      float box = smoothstep(.40, .33, abs(s.x)) * smoothstep(.30, .23, abs(s.y)) * step(0., dot(d, k));
      c += vec3(1., .985, .95) * 4.2 * box;
      c += vec3(.66, .78, 1.) * 1.1 * smoothstep(.22, .0, abs(d.x - .82)) * smoothstep(-.4, .5, d.y);
      return c;
    }
    float hit(vec3 o, vec3 d, vec4 s){ vec3 p = o - s.xyz; float b = dot(p, d), h = b * b - dot(p, p) + s.w * s.w; return h < 0. ? -1. : -b - sqrt(h); }
    vec3 turn(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
    void main(){
      vec4 s = ball(me); vec3 d = normalize(at - eye), o = eye - s.xyz;
      float b = dot(o, d), c = dot(o, o), near = sqrt(max(c - b * b, 0.));
      float aa = fwidth(near), cover = smoothstep(s.w + aa * .3, s.w - aa * .9, near);
      if (cover <= 0.) discard;
      float t = -b - sqrt(max(s.w * s.w - near * near, 0.));
      vec3 p = eye + d * t, n = normalize(p - s.xyz), r = reflect(d, n);
      vec3 key = normalize(vec3(-.55, .78, .45));

      float open = .5 + .5 * n.y; open = mix(open, 1., .42);
      float lit = 1.; vec3 bounce = vec3(0.); float best = 1e6; int seen = -1;
      for (int k = 0; k < ${NEAR}; k++) {
        vec4 e = texelFetch(world, ivec2(2 + k, me), 0); if (e.w <= 0.) break;
        vec3 v = e.xyz - p; float l = length(v), ratio = e.w * e.w / (l * l);
        float facing = max(dot(n, v / l), 0.);
        open *= 1. - 1.0 * facing * ratio;
        vec3 q = p - e.xyz; float bb = dot(q, key), dd = dot(q, q) - bb * bb;
        if (bb < 0.) lit *= mix(.12, 1., smoothstep(.55, 1.5, sqrt(max(dd, 0.)) / e.w));
        float h = hit(p, r, e); if (h > 0. && h < best) { best = h; seen = k; }
      }
      // the floor, and what the pile keeps off it
      float low = (p.y) / s.w; open *= mix(.45, 1., smoothstep(-.1, 1.6, low + max(n.y, 0.)));

      vec3 paint = coat(me);
      vec4 spin = texelFetch(world, ivec2(1, me), 0);
      vec3 m = turn(vec4(-spin.xyz, spin.w), n);
      vec2 face = vec2(m.x * sign(m.z), m.y) / .66;
      vec2 across = dFdx(m).xy * vec2(sign(m.z), -1.) / (1.32 * cells), down = dFdy(m).xy * vec2(sign(m.z), -1.) / (1.32 * cells);
      if (abs(m.z) > .5 && max(abs(face.x), abs(face.y)) < 1.) {
        vec2 a = (vec2(float(me % int(cells)), float(me / int(cells))) + vec2(.5 + face.x * .5, .5 - face.y * .5)) / cells;
        float ink = textureGrad(numbers, a, across, down).a;
        paint = mix(paint, me < ${FIRST} ? vec3(.010, .018, .045) : vec3(.90, .86, .78), ink * .95);
      }
      // the seam where two halves of a mould meet
      paint *= 1. - .26 * smoothstep(.014, .004, abs(m.z));

      float wrap = max((dot(n, key) + .28) / 1.28, 0.);
      vec3 body = paint * (1.32 * wrap * lit * vec3(1., .97, .92) + (.50 + .28 * n.y) * open * vec3(.93, .97, 1.05));
      body += paint * paint * .16 * open;
      vec3 mirror = studio(r) * mix(.35, 1., open);
      if (seen >= 0) {
        vec4 e = texelFetch(world, ivec2(2 + seen, me), 0); vec3 z = p + r * best, zn = normalize(z - e.xyz);
        vec3 other = e.w > s.w ? coat(${FIRST}) : coat(0);
        mirror = other * (.95 * max((dot(zn, key) + .28) / 1.28, 0.) + .38 + .2 * zn.y) * .85;
      }
      float fresnel = .045 + .955 * pow(1. - max(dot(n, -d), 0.), 5.);
      vec3 col = mix(body, mirror, min(fresnel, .85)) + (seen < 0 ? pow(max(dot(r, key), 0.), 420.) * 1.3 : 0.) * lit;
      col = 1. - exp(-col * 1.42); col = pow(col, vec3(1. / 2.2));
      color = vec4(col, 1.) * cover;
    }`);

  const shade = program(gl, `${CAMERA}
    uniform sampler2D world; layout(location=0) in float id; out vec2 q; out float dark;
    void main(){
      q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
      vec4 b = texelFetch(world, ivec2(0, int(id)), 0); float lift = max(b.y - b.w, 0.) / b.w;
      dark = .42 * exp(-lift * 1.5); float wide = b.w * (1.35 + lift * .7);
      vec3 p = vec3(b.x + q.x * wide + b.w * .22 * (1. + lift), 0., b.z + q.y * wide - b.w * .12);
      vec3 d = p - eye; gl_Position = vec4((d.xy / -d.z * focal + vec2(0., lift)) / size * 2., 0., 1.);
    }`, "in vec2 q; in float dark; out vec4 color; void main(){ float a = dark * pow(max(1. - dot(q, q), 0.), 1.6); color = vec4(vec3(.06, .07, .1) * a, a); }");

  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const order = new Float32Array(COUNT).map((_, i) => i);
  const ids = buffer(gl, 0, 1, order, { divisor: 1, usage: gl.DYNAMIC_DRAW });

  /* Position-based collisions. Units are CSS pixels; the floor is y = 0. */
  const px = new Float32Array(COUNT), py = new Float32Array(COUNT), pz = new Float32Array(COUNT);
  const ox = new Float32Array(COUNT), oy = new Float32Array(COUNT), oz = new Float32Array(COUNT);
  const vx = new Float32Array(COUNT), vy = new Float32Array(COUNT), vz = new Float32Array(COUNT);
  const wx = new Float32Array(COUNT), wy = new Float32Array(COUNT), wz = new Float32Array(COUNT);
  const q = new Float32Array(COUNT * 4), out = new Uint8Array(COUNT);
  let r = 0, W = 0, H = 0, deep = 0, released = 0, wait = 0;

  function shape(width, height, narrow) {
    const next = Math.sqrt(width * height * (narrow ? .00150 : .00122)), scale = r ? next / r : 1;
    if (r && Math.abs(scale - 1) < .002 && Math.abs(W - width) < 1) { H = height; return; }
    for (let i = 0; i < COUNT; i++) { px[i] *= W ? width / W : 1; py[i] *= scale; pz[i] *= scale; }
    r = next; W = width; H = height; deep = r * 1.12;
  }
  function release(i) {
    const late = i >= FIRST;
    px[i] = late ? W * (.60 + .3 * rnd()) : W * (.06 + .88 * rnd());
    py[i] = H + r * (1.2 + rnd() * 3); pz[i] = (rnd() * 2 - 1) * deep;
    vx[i] = (rnd() - .5) * 240; vy[i] = -260 - rnd() * 320; vz[i] = 0;
    wx[i] = (rnd() - .5) * 5; wy[i] = (rnd() - .5) * 5; wz[i] = (rnd() - .5) * 6;
    const a = (rnd() - .5) * 1.6, b = (rnd() - .5) * 1.4; // roughly facing the reader
    q[i * 4] = Math.sin(a / 2) * .7; q[i * 4 + 1] = Math.sin(b / 2) * .7; q[i * 4 + 2] = (rnd() - .5) * .5; q[i * 4 + 3] = 1;
    out[i] = 1; released = i + 1;
  }
  const mouse = { x: -9999, y: -9999, on: 0 };
  let tip = 0, roll = 0, swing = 0, surf = null, look = 0;
  const words = document.querySelector(".work--vinyl .work-text"), keep = { right: 0, foot: 1e5 };
  function advance(h) {
    const g = -r * 62, push = r * 1.9;
    for (let i = 0; i < released; i++) {
      ox[i] = px[i]; oy[i] = py[i]; oz[i] = pz[i];
      vy[i] += g * h;
      // Once everything has landed, the tray is tipped slowly from side to side.
      vx[i] += tip * r * 62 * h; vz[i] += roll * r * 62 * h;
      // and every few seconds a wave runs through it from below
      if (surf !== null) { const d = (px[i] - surf) / (r * 3.2); if (d > -1 && d < 1) vy[i] += r * 185 * (1 - d * d) * (1 - .45 * clamp(py[i] / (H * .5))) * h * swing; }
      // Whatever stacks up against a side leans back toward the middle.
      vx[i] += (.54 - px[i] / W) * r * 26 * clamp(py[i] / (H * .42) - .35) * h;
      px[i] += vx[i] * h; py[i] += vy[i] * h; pz[i] += vz[i] * h;
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < released; i++) {
        for (let j = i + 1; j < released; j++) {
          const dx = px[j] - px[i]; if (dx > 2 * r || dx < -2 * r) continue;
          const dy = py[j] - py[i]; if (dy > 2 * r || dy < -2 * r) continue;
          const dz = pz[j] - pz[i], dd = dx * dx + dy * dy + dz * dz;
          if (dd >= 4 * r * r || dd < 1e-6) continue;
          const l = Math.sqrt(dd), k = (2 * r - l) / l * .5;
          px[i] -= dx * k; py[i] -= dy * k; pz[i] -= dz * k; px[j] += dx * k; py[j] += dy * k; pz[j] += dz * k;
        }
        if (mouse.on) { // the hand in the pile
          const dx = px[i] - mouse.x, dy = py[i] - mouse.y, dz = pz[i], dd = dx * dx + dy * dy + dz * dz;
          if (dd < push * push && dd > 1e-6) { const l = Math.sqrt(dd), k = (push - l) / l * .55; px[i] += dx * k; py[i] += dy * k; pz[i] += dz * k; }
        }
        // The title and its link stay clear: the pile leans against them as if they were glass.
        if (swing > 0) { const a = keep.right + r - px[i], b = py[i] + r - keep.foot; if (a > 0 && b > 0) { if (a < b && keep.right < W * .8) px[i] += a * .5 * swing; else py[i] -= b * .5 * swing; } }
        if (px[i] < r) px[i] = r; else if (px[i] > W - r) px[i] = W - r;
        if (pz[i] < -deep) pz[i] = -deep; else if (pz[i] > deep) pz[i] = deep;
        if (py[i] < r) py[i] = r;
      }
    }
    for (let i = 0; i < released; i++) {
      vx[i] = (px[i] - ox[i]) / h; vy[i] = (py[i] - oy[i]) / h; vz[i] = (pz[i] - oz[i]) / h;
      const v = Math.hypot(vx[i], vy[i], vz[i]), cap = r * 60, touching = py[i] < r * 1.02;
      let drag = touching ? .986 : .997;
      if (v < r * .5) drag = .955; else if (v > cap) drag = cap / v;
      vx[i] *= drag; vy[i] *= drag; vz[i] *= drag;
      // Rolling: the surface keeps up with the ground it travels over.
      const hold = touching ? .2 : .02;
      wz[i] += (-vx[i] / r - wz[i]) * hold; wx[i] += (vz[i] / r - wx[i]) * hold; wy[i] *= .985;
      const n = i * 4; let a = q[n], b = q[n + 1], c = q[n + 2], d = q[n + 3];
      if (v < r * 1.2) { // each is weighted, like a tumbler, and comes to rest number first
        const fx = 2 * (a * c + d * b), fy = 2 * (b * c - d * a), fz = 1 - 2 * (a * a + b * b), s = fz < 0 ? -1 : 1;
        const ux = 2 * (a * b - d * c), uy = 1 - 2 * (a * a + c * c);
        wx[i] = wx[i] * .93 + fy * s * .42; wy[i] = wy[i] * .93 - fx * s * .42; wz[i] = wz[i] * .93 + Math.atan2(ux, uy) * .16;
      }
      const X = wx[i] * h * .5, Y = wy[i] * h * .5, Z = wz[i] * h * .5;
      const na = a + X * d + Y * c - Z * b, nb = b + Y * d + Z * a - X * c, nc = c + Z * d + X * b - Y * a, nd = d - X * a - Y * b - Z * c;
      const m = 1 / Math.hypot(na, nb, nc, nd); q[n] = na * m; q[n + 1] = nb * m; q[n + 2] = nc * m; q[n + 3] = nd * m;
    }
  }

  const best = new Float32Array(NEAR), who = new Int16Array(NEAR), STRIDE = (2 + NEAR) * 4;
  function pack(eye) {
    for (let i = 0; i < COUNT; i++) {
      const o = i * STRIDE;
      if (i >= released) { data[o + 1] = -1e5; data[o + 3] = 0; continue; }
      data[o] = px[i]; data[o + 1] = py[i]; data[o + 2] = pz[i]; data[o + 3] = r;
      data.set(q.subarray(i * 4, i * 4 + 4), o + 4);
      best.fill(9 * r * r); who.fill(-1);
      for (let j = 0; j < released; j++) {
        if (j === i) continue;
        const dx = px[j] - px[i], dy = py[j] - py[i]; if (dx > 3 * r || dx < -3 * r || dy > 3 * r || dy < -3 * r) continue;
        // Neighbours in front of the ball matter more than those hidden behind it.
        const dz = pz[j] - pz[i], dd = dx * dx + dy * dy + dz * dz - dz * r * .6;
        if (dd >= best[NEAR - 1]) continue;
        let k = NEAR - 1; while (k > 0 && best[k - 1] > dd) { best[k] = best[k - 1]; who[k] = who[k - 1]; k--; }
        best[k] = dd; who[k] = j;
      }
      for (let k = 0; k < NEAR; k++) {
        const j = who[k], e = o + 8 + k * 4;
        if (j < 0) { data[e + 3] = 0; continue; }
        // A hair of extra radius marks a red neighbour, so reflections take its colour.
        data[e] = px[j]; data[e + 1] = py[j]; data[e + 2] = pz[j]; data[e + 3] = j >= FIRST ? r * 1.0005 : r * .9995;
      }
    }
    order.sort((a, b) => far(b, eye) - far(a, eye));
  }
  const far = (i, eye) => (px[i] - eye[0]) ** 2 + (py[i] - eye[1]) ** 2 + (pz[i] - eye[2]) ** 2;

  let settled = false;
  return {
    // A tap throws the pile up from where it lands.
    press({ pointer }) {
      for (let i = 0; i < released; i++) {
        const dx = px[i] - pointer.x, dy = py[i] - (H - pointer.y - r * .5), l = Math.hypot(dx, dy, pz[i]) || 1;
        if (l < r * 7) { const f = (1 - l / (r * 7)) * r * 46; vx[i] += dx / l * f * .8; vy[i] += Math.abs(dy / l) * f + f * .7; }
      }
    },
    draw({ width, height, time, pointer, enter, narrow, reduce }, dt) {
      shape(width, height, narrow);
      const base = r * .55, eye = [W / 2, H * .62, H * 1.9], focal = eye[2];
      // The ground line sits a little above the foot of the canvas.
      const toWorld = (x, y) => [x, H - y - base];
      if (reduce && !settled) { settled = true; mouse.on = 0; for (let i = 0; i < COUNT; i++) release(i); for (let i = 0; i < COUNT; i++) py[i] = r * (2 + Math.floor(i / 22) * 2.1); for (let s = 0; s < 1400; s++) advance(1 / 240); }
      if (!reduce) {
        const aim = toWorld(pointer.x, pointer.y);
        mouse.on = pointer.inside && pointer.idle < 6 ? 1 : 0;
        if (mouse.on) { mouse.x = aim[0]; mouse.y = aim[1]; }
        wait -= dt;
        const goal = enter < .42 ? 0 : (enter > .97 ? COUNT : FIRST);
        if (released < goal && wait <= 0) {
          const n = released < FIRST ? 3 : 2; for (let k = 0; k < n && released < goal; k++) release(released);
          wait = released === FIRST ? .9 : .03;
        }
        swing = clamp(swing + (released >= FIRST && wait < -1.5 ? dt : -dt) / 4); tip = swing * (.30 * Math.sin(time * .74) + .11 * Math.sin(time * 1.9)); roll = swing * .10 * Math.sin(time * 1.2);
        if (words && time - look > .5) { look = time; const a = words.getBoundingClientRect(), b = words.closest(".work").querySelector(".work-stage").getBoundingClientRect(); keep.right = a.right - b.left; keep.foot = b.bottom - a.bottom - 6; }
        const lap = time % 11; surf = swing > .2 ? (lap < 2.4 ? W * (-.1 + 1.2 * lap / 2.4) : lap > 5.5 && lap < 7.9 ? W * (1.1 - 1.2 * (lap - 5.5) / 2.4) : null) : null;
        const steps = 5; for (let s = 0; s < steps; s++) if (dt > 0) advance(dt / steps);
      }
      pack(eye);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, world);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2 + NEAR, COUNT, gl.RGBA, gl.FLOAT, data);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, numbers);
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, ids); gl.bufferSubData(gl.ARRAY_BUFFER, 0, order);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const pass of [shade, balls]) {
        const u = pass.use();
        // Shift the projection so that y = 0 lands on the ground line.
        gl.uniform2f(u.size, width, height); gl.uniform3f(u.eye, eye[0], eye[1], eye[2]); gl.uniform1f(u.focal, focal);
        gl.uniform1f(u.lift, eye[1] - H / 2 + base); gl.uniform1i(u.world, 1);
        if (u.numbers) gl.uniform1i(u.numbers, 0); if (u.cells) gl.uniform1f(u.cells, CELLS);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, released);
      }
    },
  };
}, { most: 4.6e6 });
