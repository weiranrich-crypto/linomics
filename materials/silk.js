/* 04 Silk. Shot silk is woven from two colours, here Prada's black one way and
   Versace's gold the other, so it is never quite either. +15% is woven in, not printed:
   the same threads with their faces swapped. Draw the cloth aside for the organic +4%. */
Materials.mount("silk", async (gl) => {
  "use strict";
  const { program, texture, clamp, smooth, NOISE } = Materials;
  const NX = 84, NY = 40, N = NX * NY, FULL = 1.27, PLEATS = 8, FX = NX * 2 - 1, M = FX * NY;
  const pos = new Float32Array(N * 3), old = new Float32Array(N * 3), fine = new Float32Array(M * 3), nor = new Float32Array(M * 3), warp = new Float32Array(M * 3), uv = new Float32Array(M * 2), dent = new Float32Array(M);
  const index = new Uint16Array((FX - 1) * (NY - 1) * 6);
  for (let j = 0, n = 0; j < NY; j++) for (let i = 0; i < FX; i++) {
    const k = j * FX + i; uv[k * 2] = i / (FX - 1); uv[k * 2 + 1] = j / (NY - 1);
    if (i < FX - 1 && j < NY - 1) { index.set([k, k + 1, k + FX, k + 1, k + FX + 1, k + FX], n); n += 6; }
  }
  const PLACE = "uniform vec2 size; uniform float far; vec4 place(vec3 p, float z){ float s = far / (far - p.z); vec2 c = (p.xy - size * .5) * s; return vec4(c.x / size.x * 2., -c.y / size.y * 2., z, 1.); }";
  const p = program(gl, `
    layout(location=0) in vec3 pos; layout(location=1) in vec3 nor; layout(location=2) in vec3 warp; layout(location=3) in vec2 uv; layout(location=4) in float dent;
    ${PLACE} out vec3 at, n, t; out vec2 w; out float hollow;
    void main(){ at = pos; n = nor; t = warp; w = uv; hollow = dent; gl_Position = place(pos, clamp(-pos.z / 900., -.98, .98)); }`, `
    in vec3 at, n, t; in vec2 w; in float hollow; out vec4 color;
    uniform vec2 size; uniform float far, time; uniform vec3 lamp; uniform sampler2D weave;
    ${NOISE}
    // Slack in the cloth: a few long, smooth waves, finer than the mesh. Returned as a slope.
    vec2 slack(vec2 p){
      p.x *= size.x / size.y; vec2 s = vec2(0.);
      s += vec2(5.1, 2.3) * cos(dot(p, vec2(5.1, 2.3)) + 1.3 * sin(p.y * 2.1) + .6) * .050;
      s += vec2(-3.7, 6.1) * cos(dot(p, vec2(-3.7, 6.1)) + 1.1 * sin(p.x * 3.3 + 1.)) * .026;
      s += vec2(11.3, 4.9) * cos(dot(p, vec2(11.3, 4.9)) + 1.6 * sin(p.y * 4.7 + 2.)) * .012;
      return s;
    }
    float strand(vec3 thread, vec3 h, float k){ float c = dot(thread, h); return pow(max(1. - c * c, 0.), k); }
    void main(){
      vec3 N = normalize(n), V = normalize(vec3(size * .5, far) - at); if (dot(N, V) < 0.) N = -N;
      vec2 give = slack(w);
      vec3 T = normalize(t - N * dot(t, N)), W = normalize(cross(N, T));
      N = normalize(N + (W * give.x + T * give.y) * .55); T = normalize(T - N * dot(T, N)); W = cross(N, T);
      vec3 L = normalize(lamp - at), L2 = normalize(vec3(size.x * 1.15, size.y * .25, 520.) - at);
      vec3 H = normalize(L + V), H2 = normalize(L2 + V);
      float nl = max(dot(N, L), 0.), nl2 = max(dot(N, L2), 0.), nv = max(dot(N, V), 0.);
      float figure = texture(weave, w).r;
      // Head on you see the warp; along the side of a fold, the weft. In the figure it is the reverse.
      float side = smoothstep(.02, .66, 1. - nv), gold = mix(.05 + .70 * side, .94 - .50 * side, figure);
      vec3 black = vec3(.0075, .009, .014), amber = vec3(.50, .245, .048);
      vec3 body = mix(black, amber, gold) * (.12 + 1.10 * nl * nl + .34 * nl2);
      float satin = mix(1., 1.35, figure);
      float bloom = .55 + .45 * noise(w * vec2(9., 2.4) + 3.);
      vec3 shine = vec3(.34, .39, .50) * (strand(T, H, 30.) * nl * nl * .10 + strand(T, H2, 24.) * nl2 * nl2 * .05) * bloom * (1. - gold * .8)
                 + vec3(1., .66, .25) * (strand(W, H, 16.) * nl * nl * .62 + strand(W, H2, 12.) * nl2 * .30) * gold * satin * (.7 + .3 * bloom)
                 + vec3(1., .80, .48) * pow(max(dot(N, H), 0.), 26.) * nl * mix(.018, .16, figure) * bloom;
      float dark = mix(.16, 1., smoothstep(-44., 16., hollow));
      vec3 c = (body + shine) * dark;
      c *= .955 + .09 * noise(w * vec2(1900., 620.));
      c = 1. - exp(-c * 1.9); c = pow(c, vec3(1. / 2.2));
      color = vec4(c + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
    }`);
  const cast = program(gl, `layout(location=0) in vec3 pos; ${PLACE} uniform vec3 off; void main(){ gl_Position = place(vec3(pos.xy + off.xy, 0.), off.z); }`, "out vec4 color; void main(){ color = vec4(.02, .025, .04, 1.) * .021; }");

  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const bufs = [[fine, 3], [nor, 3], [warp, 3], [uv, 2], [dent, 1]].map(([a, n], l) => ({ a, b: Materials.buffer(gl, l, n, a, { usage: gl.DYNAMIC_DRAW }) }));
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const cloth = pos, LINE = NX, hung = new Float32Array(NX * 2);
  let weave = null, W = 0, H = 0, rx = 1, ry = 1, open = 0, ready = false;
  const lamp = [0, 0], again = Materials.encore({ rest: 6, back: 5.5, wait: 1.8, out: 5.5 });
  function resize({ width, height, narrow }) {
    const c = document.createElement("canvas"); c.width = 2048; c.height = 1024;
    const pen = c.getContext("2d"); pen.fillRect(0, 0, 2048, 1024); pen.setTransform(2048 / (width * 1.06), 0, 0, 1024 / (height * 1.1), 0, 0);
    pen.fillStyle = "#fff"; pen.textAlign = "center"; pen.textBaseline = "alphabetic";
    const face = getComputedStyle(document.documentElement).getPropertyValue("--display"); let s = 200; pen.font = `${s}px ${face}`;
    s = Math.min(s * width * .86 / pen.measureText("+15%").width, height * .72); pen.font = `${s}px ${face}`;
    pen.fillText("+15%", width * .53, height * (narrow ? .5 : .53) + s * .35);
    if (weave) gl.deleteTexture(weave); weave = texture(gl, 0, { source: c, mip: true });
    if (W !== width || H !== height) { W = width; H = height; rx = FULL * W / (NX - 1); ry = H * 1.1 / (NY - 1); hang(); }
  }
  // The rail: from the full width of the page to a gathered bundle at its right edge.
  function rail(i, k) {
    const s = i / (NX - 1), x0 = W * (-.03 + 1.06 * s), x1 = W * (.875 + .19 * s), x = x0 + (x1 - x0) * k;
    const dx = W * (1.06 + (.19 - 1.06) * k) / (NX - 1), dz = Math.sqrt(Math.max(rx * rx - dx * dx, 0));
    // No two folds alike: their width and depth wander along the rail.
    const wander = Math.sin(s * 7.3 + .4) * 1.5 + Math.sin(s * 17.1) * .7, deep = .78 + .24 * Math.sin(s * 11.7 + 1.1) + .12 * Math.sin(s * 29);
    return [x, dz * (NX / PLEATS / 4) * .74 * deep * Math.sin(s * Math.PI * 2 * PLEATS + wander)];
  }
  function hang() {
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3, [x, z] = rail(i, open); pos[k] = old[k] = x; pos[k + 1] = old[k + 1] = j * ry - H * .02; pos[k + 2] = old[k + 2] = z; }
    ready = false;
  }
  function tie(a, b, rest, stiff) {
    a *= 3; b *= 3;
    const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    const k = (l - rest) / l * stiff, ma = a < NX * 3 ? 0 : b < NX * 3 ? 1 : .5, mb = b < NX * 3 ? 0 : a < NX * 3 ? 1 : .5;
    pos[a] += dx * k * ma; pos[a + 1] += dy * k * ma; pos[a + 2] += dz * k * ma; pos[b] -= dx * k * mb; pos[b + 1] -= dy * k * mb; pos[b + 2] -= dz * k * mb;
  }
  function advance(dt, time, pointer) {
    const g = 1500 * dt * dt, keep = .972, R = Math.min(W, H) * .24, hand = pointer && pointer.inside && pointer.idle < 3;
    for (let i = 0; i < NX; i++) { const [x, z] = rail(i, open); hung[i * 2] = x; hung[i * 2 + 1] = z; }
    for (let k = NX; k < N; k++) {
      const a = k * 3, x = pos[a], y = pos[a + 1], z = pos[a + 2];
      let fx = 0, fz = Math.sin(time * .9 + x * .0042 + y * .0021) * 46 + Math.sin(time * 1.7 - x * .009) * 22;
      if (hand) { const dx = x - pointer.x, dy = y - pointer.y, q = Math.exp(-(dx * dx + dy * dy) / (R * R)); fz -= q * 4600; fx = q * clamp(pointer.vx, -2600, 2600) * 3.2; }
      const c = k % NX * 2, row = Math.floor(k / NX) / NY;
      fx += (hung[c] - x) * (26 - 14 * row); fz += (hung[c + 1] - z) * (30 - 12 * row); // the pleats remember how they were pressed
      const vx = (x - old[a]) * keep, vy = (y - old[a + 1]) * keep, vz = (z - old[a + 2]) * keep;
      old[a] = x; old[a + 1] = y; old[a + 2] = z;
      pos[a] = x + vx + fx * dt * dt; pos[a + 1] = y + vy + g; pos[a + 2] = z + vz + fz * dt * dt;
    }
    for (let i = 0; i < NX; i++) { const x = hung[i * 2], z = hung[i * 2 + 1], a = i * 3; pos[a] = old[a] = x; pos[a + 1] = old[a + 1] = -H * .02; pos[a + 2] = old[a + 2] = z; }
    const diag = Math.hypot(rx, ry);
    for (let pass = 0; pass < 7; pass++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i;
      if (j < NY - 1) tie(k, k + NX, ry, 1); if (i < NX - 1 && j) tie(k, k + 1, rx, .9);
      if (pass % 3 === 0 && i < NX - 1 && j < NY - 1) { tie(k, k + NX + 1, diag, .25); tie(k + 1, k + NX, diag, .25); }
      if (pass % 3 === 1 && i < NX - 2 && j) tie(k, k + 2, rx * 1.86, .06);
    }
  }
  function dress() {
    const pos = fine, NX = FX;
    // The cloth is solved on a coarse grid and drawn on one twice as fine, through a smooth curve.
    for (let j = 0; j < NY; j++) for (let i = 0; i < FX; i++) {
      const row = j * LINE, m = i >> 1, a = (j * FX + i) * 3, p1 = (row + m) * 3;
      if (!(i & 1)) { fine[a] = cloth[p1]; fine[a + 1] = cloth[p1 + 1]; fine[a + 2] = cloth[p1 + 2]; continue; }
      const p0 = (row + Math.max(0, m - 1)) * 3, p2 = (row + m + 1) * 3, p3 = (row + Math.min(LINE - 1, m + 2)) * 3;
      for (let c = 0; c < 3; c++) fine[a + c] = (9 * (cloth[p1 + c] + cloth[p2 + c]) - cloth[p0 + c] - cloth[p3 + c]) / 16;
    }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, l = (i ? k - 1 : k) * 3, r = (i < NX - 1 ? k + 1 : k) * 3, u = (j ? k - NX : k) * 3, d = (j < NY - 1 ? k + NX : k) * 3, a = k * 3;
      const ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2], bx = pos[d] - pos[u], by = pos[d + 1] - pos[u + 1], bz = pos[d + 2] - pos[u + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, m = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), n = 1 / (Math.sqrt(bx * bx + by * by + bz * bz) || 1);
      nor[a] = x * m; nor[a + 1] = y * m; nor[a + 2] = z * m; warp[a] = bx * n; warp[a + 1] = by * n; warp[a + 2] = bz * n;
      const i0 = Math.max(0, i - 11), i1 = Math.min(NX - 1, i + 11); dent[k] = pos[a + 2] - (pos[(j * NX + i0) * 3 + 2] + pos[(j * NX + i1) * 3 + 2]) / 2;
    }
  }
  return {
    resize,
    draw({ width, height, time, pointer, progress, enter, reduce }, dt) {
      const want = reduce ? 1 : smooth(.16, .74, progress);
      const alone = reduce ? null : again(dt, progress > .72 && open > .96, progress < .60);
      open += ((alone === null ? want : .10 + .90 * alone) - open) * (reduce ? 1 : 1 - Math.exp(-dt * 6));
      if (!ready) { ready = true; for (let s = 0; s < (reduce ? 160 : 70); s++) advance(1 / 60, s / 60, null); }
      else if (dt > 0 && enter > .02) { const n = dt > .022 ? 2 : 1; for (let s = 0; s < n; s++) advance(1 / 60, time, pointer); }
      dress();
      const to = pointer.inside && pointer.idle < 5 ? [pointer.x, pointer.y] : [width * (.36 + .2 * Math.sin(time * .35)), height * .16];
      if (!lamp[0]) { lamp[0] = to[0]; lamp[1] = to[1]; }
      lamp[0] += (to[0] - lamp[0]) * (1 - Math.exp(-dt * 3)); lamp[1] += (to[1] - lamp[1]) * (1 - Math.exp(-dt * 3));
      gl.bindVertexArray(vao);
      bufs.forEach(({ a, b }, l) => { if (l === 3) return; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); });
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      let u = cast.use(); gl.uniform2f(u.size, width, height); gl.uniform1f(u.far, height * 2.4);
      gl.depthFunc(gl.LESS);
      if (open > .004) for (let i = 0; i < 24; i++) { gl.uniform3f(u.off, -3 - i * 2.7, 4 + i * .9, .999 - i * .0004); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0); }
      u = p.use(); gl.disable(gl.BLEND);
      gl.uniform2f(u.size, width, height); gl.uniform1f(u.far, height * 2.4); gl.uniform1f(u.time, time); gl.uniform3f(u.lamp, lamp[0], lamp[1], height * .62);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, weave); gl.uniform1i(u.weave, 0);
      gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null);
    },
  };
}, { most: 3.6e6, antialias: true });
