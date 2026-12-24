/* 05 Glass. Cold glass, fogged over, with a Mixue shop at night behind it. 97.3% is
   written with a finger; wipe the rest away with yours. The fog comes back. */
Materials.mount("glass", async (gl) => {
  "use strict";
  const { program, target, texture, photo, buffer, random, clamp, COVER, NOISE } = Materials;
  gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  const picture = await photo("mixue-store"), shape = picture.naturalWidth / picture.naturalHeight;
  const shop = texture(gl, 0, { source: picture, mip: true });

  // Two blurs of the shop: what fogged glass passes on.
  const soften = program(gl, COVER, "in vec2 uv; out vec4 color; uniform sampler2D from; uniform vec2 step; uniform float lod; void main(){ vec4 s = vec4(0.); float w = 0.; for (int i = -14; i <= 14; i++) { float g = exp(-float(i * i) / 78.); s += textureLod(from, vec2(uv.x, uv.y) + step * float(i), lod) * g; w += g; } color = s / w; }");
  function blur(unit, wide, spread, from, lod) {
    const tall = Math.round(wide / shape), a = target(gl, 7, wide, tall), b = target(gl, unit, wide, tall), u = soften.use();
    gl.viewport(0, 0, wide, tall); gl.disable(gl.BLEND);
    gl.uniform1i(u.from, 7); gl.uniform1f(u.lod, lod); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, from);
    // COVER flips v, so each pass is read back the right way up by an even number of passes.
    gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.uniform2f(u.step, spread / wide, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform1f(u.lod, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.uniform2f(u.step, 0, spread / tall); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.deleteTexture(a.t); gl.deleteFramebuffer(a.f); return b.t;
  }
  const haze = blur(1, 480, 1.15, shop, 2), glow = blur(2, 240, 2.4, shop, 3);

  const MAX = 28;
  const breathe = program(gl, COVER, `
    in vec2 uv; out vec4 color; uniform sampler2D was, written; uniform vec2 size; uniform float dt, first, time, pen, breath; uniform vec4 line[${MAX}]; uniform float wide[${MAX}]; uniform int lines;
    ${NOISE}
    void main(){
      vec2 p = uv * size; float ink = texture(written, uv).r * pen;
      float full = mix(.97 + .05 * noise(p * .02), .04, smoothstep(.12, .62, ink));
      float f = mix(texture(was, vec2(uv.x, 1. - uv.y)).r, full, first);
      f += (full - f) * (1. - exp(-dt * (.045 + .05 * noise(p * .013 + 9.)) * breath)) + (hash(p + time) - .5) * .0016;
      for (int i = 0; i < lines; i++) {
        vec2 a = line[i].xy, b = line[i].zw - a; float t = clamp(dot(p - a, b) / max(dot(b, b), 1e-4), 0., 1.);
        float d = length(p - a - b * t) / wide[i]; f = min(f, mix(.03, 1.05, smoothstep(.62, 1.06, d + (noise(p * .11) - .5) * .13)));
      }
      color = vec4(clamp(f, 0., 1.1), 0., 0., 1.);
    }`);

  // Each drop is a little lens: the slope of its surface goes into a texture.
  const lens = program(gl, `layout(location=0) in vec4 drop; layout(location=1) in float tail; uniform vec2 size; out vec2 q; out float t, r;
    void main(){ q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; t = tail; r = drop.z; vec2 e = vec2(1.15, 1.15 + tail); vec2 p = drop.xy + vec2(q.x * e.x, q.y * e.y - tail * .72) * drop.z; q *= e; q.y -= tail * .72; gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0., 1.); }`,
    `in vec2 q; in float t, r; out vec4 color; void main(){
      vec2 p = q; if (p.y < 0.) { float s = -p.y / (1. + t * 1.35); p = vec2(p.x / max(1. - s * s * (t > .1 ? .72 : .1), .08), s * -1.); }
      float d = length(p); float a = smoothstep(1., 1. - 1.6 / max(r, 1.6), d); if (a <= 0.) discard;
      vec2 n = p * pow(d, 1.1); color = vec4(n * .5 + .5, sqrt(max(1. - d * d, 0.)), 1.) * a; }`);

  const show = program(gl, COVER, `
    in vec2 uv; out vec4 color; uniform sampler2D shop, haze, glow, fog, drops; uniform vec2 size, crop, shift, lamp; uniform float time, dim;
    ${NOISE}
    vec2 seen(vec2 p){ return (p - .5) * crop + .5 + shift; }
    vec3 lin(vec3 c){ return c * c; }
    float mist(vec2 p){ return texture(fog, vec2(p.x, 1. - p.y)).r; }
    // A skin of tiny beads, three sizes deep.
    vec3 beads(vec2 p, float s, float keep){
      vec2 g = p / s, i = floor(g), f = fract(g) - .5; float a = hash(i + s), b = hash(i * 1.7 + 9. + s);
      if (a > keep) return vec3(0.);
      vec2 o = f - (vec2(b, hash(i + 4.4 * s)) - .5) * .5; float r = .14 + .26 * b, d = length(o) / r;
      return d < 1. ? vec3(o / r * d, smoothstep(1., .7, d)) : vec3(0.);
    }
    void main(){
      vec2 p = uv * size, px = 1. / size; float f = mist(uv);
      vec2 slope = vec2(mist(uv + vec2(3., 0.) * px) - mist(uv - vec2(3., 0.) * px), mist(uv + vec2(0., 3.) * px) - mist(uv - vec2(0., 3.) * px));
      vec3 sharp = lin(textureLod(shop, seen(uv + slope * .012), .0).rgb);
      vec3 soft = lin(texture(haze, seen(uv)).rgb), wide = lin(texture(glow, seen(uv)).rgb);
      // Fog scatters: it lifts the dark, spreads the lights and cools everything.
      vec3 cold = vec3(.42, .54, .70);
      vec3 veil = soft * .50 + wide * .62 + cold * (.052 + .20 * dot(wide, vec3(.3, .5, .2)));
      float grain = noise(p * .9) * .5 + noise(p * .37) * .5; veil *= .93 + .14 * grain;
      vec3 c = mix(sharp * 1.12, veil, smoothstep(.0, 1., f));
      float rim = smoothstep(.02, .30, length(slope)) * f; c += veil * rim * .55;
      vec3 b = beads(p, 7., .55 * f); if (b.z <= 0.) b = beads(p + 3.3, 11., .30 * f + .02); if (b.z <= 0.) b = beads(p + 9.1, 19., .10 * f + .03);
      if (b.z > 0.) { vec3 l = lin(textureLod(shop, seen(uv - b.xy * .06), 3.).rgb); c = mix(c, l * .85 + veil * .4 + smoothstep(.55, 1., -b.x * .5 - b.y * .8) * .30 * cold, b.z * .62); }
      vec4 d = texture(drops, uv * vec2(1., -1.) + vec2(0., 1.));
      if (d.a > .01) {
        vec3 s = d.xyz / d.a; vec2 n = s.xy * 2. - 1.; float e = length(n);
        vec3 l = lin(textureLod(shop, seen(uv - n * vec2(.17, .24)), 1.2).rgb) * 1.18;
        l *= mix(1., .16, smoothstep(.62, 1., e)); l += vec3(.8, .9, 1.) * smoothstep(.42, .0, length(n - vec2(-.38, -.46))) * .55 + vec3(.6, .72, .9) * smoothstep(.5, .95, n.y) * .10;
        c = mix(c, l, d.a);
      }
      c *= 1. - .34 * pow(length((uv - .5) * vec2(1.05, 1.1)), 2.) * 2.;
      c *= mix(1., .55, smoothstep(.62, 1., uv.y) * dim);
      c = c * (1. + c * .12) / (1. + c * .32); c = sqrt(max(c, 0.));
      color = vec4(c + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
    }`);

  const HALF = { internal: gl.R16F, format: gl.RED, type: gl.HALF_FLOAT };
  let fogs = null, drops = null, written = null, first = 1, W = 1, H = 1, unit = 1;
  const rnd = random(973), lines = new Float32Array(MAX * 4), wides = new Float32Array(MAX);
  const still = [], running = [], LIMIT = 900, pack = new Float32Array(LIMIT * 4), tails = new Float32Array(LIMIT);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const packs = buffer(gl, 0, 4, pack, { divisor: 1, usage: gl.DYNAMIC_DRAW }), tailb = buffer(gl, 1, 1, tails, { divisor: 1, usage: gl.DYNAMIC_DRAW }); gl.bindVertexArray(null);

  // 9 7 . 3 % as a finger would write it, one stroke at a time, on a 0..1 square each.
  const NINE = [[[.80, .27], [.62, .10], [.36, .12], [.20, .32], [.28, .54], [.52, .58], [.74, .42], [.81, .24], [.79, .52], [.70, .80], [.56, 1.0]]];
  const SEVEN = [[[.14, .14], [.42, .11], [.82, .10], [.66, .40], [.50, .70], [.42, 1.02]]];
  const THREE = [[[.22, .18], [.42, .06], [.68, .12], [.72, .32], [.56, .46], [.42, .49], [.66, .54], [.80, .74], [.66, .95], [.40, 1.01], [.18, .88]]];
  const CENT = [[[.30, .10], [.14, .20], [.16, .38], [.32, .42], [.42, .28], [.34, .11], [.27, .11]], [[.86, .06], [.60, .48], [.24, 1.02]], [[.78, .62], [.62, .72], [.64, .92], [.80, .97], [.92, .82], [.84, .63], [.75, .63]]];
  const drips = [], hand = []; let turn = 0, tip = 0;
  function write(narrow) {
    const c = document.createElement("canvas"); c.width = Math.round(W / 2); c.height = Math.round(H / 2); const pen = c.getContext("2d"); pen.scale(.5, .5);
    pen.fillRect(0, 0, W, H); pen.lineCap = pen.lineJoin = "round"; pen.strokeStyle = pen.fillStyle = "#fff"; drips.length = hand.length = 0;
    const tall = Math.min(H * (narrow ? .20 : .335), W * (narrow ? .282 : .235)), wide = tall * .70, all = wide * 4.55, y = Math.min(H * (narrow ? .37 : .30), document.querySelector(".work--glass .work-text").offsetTop - tall - 26); let x = (W - all) / 2 - wide * .05;
    const glyph = (strokes, w, lean) => { strokes.forEach((s) => {
      const q = s.map(([a, b]) => [x + a * w + (1 - b) * lean, y + b * tall]); pen.lineWidth = tall * (narrow ? .128 : .102); pen.beginPath(); pen.moveTo(...q[0]);
      for (let i = 1; i < q.length - 1; i++) pen.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); pen.lineTo(...q[q.length - 1]); pen.stroke();
      // the same stroke as a path for the finger that writes it again
      const way = []; let from = q[0]; const bend = (c, to) => { for (let k = 0; k < 8; k++) { const t = k / 8; way.push([(1 - t) ** 2 * from[0] + 2 * t * (1 - t) * c[0] + t * t * to[0], (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * c[1] + t * t * to[1]]); } from = to; }; for (let i = 1; i < q.length - 1; i++) bend(q[i], [(q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2]); way.push(q[q.length - 1]); hand.push({ way, wide: tall * (narrow ? .128 : .102) * .60 });
      const low = q.reduce((a, b) => b[1] > a[1] ? b : a); if (low[1] > y + tall * .8) drips.push([low[0], low[1] + tall * .03]);
    }); x += w; };
    glyph(NINE, wide, tall * .05); glyph(SEVEN, wide, tall * .05); pen.beginPath(); pen.arc(x + wide * .06, y + tall * .98, tall * .075, 0, 7); pen.fill(); hand.push({ way: [[x + wide * .06, y + tall * .98], [x + wide * .062, y + tall * .98]], wide: tall * .088 }); x += wide * .20; glyph(THREE, wide, tall * .05); x += wide * .12; glyph(CENT, wide * 1.2, tall * .03);
    if (written) gl.deleteTexture(written); written = texture(gl, 3, { source: c });
  }
  function resize({ width, height, narrow }) {
    W = width; H = height; unit = Math.min(1.25, Math.max(.7, Math.sqrt(W * H) / 1100));
    if (fogs) fogs.concat(drops).forEach((f) => { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); });
    fogs = [0, 1].map(() => target(gl, 4, Math.round(W / 2), Math.round(H / 2), HALF)); drops = target(gl, 5, Math.round(W), Math.round(H));
    write(narrow); first = 1; still.length = running.length = 0;
    for (let i = 0; i < 330; i++) still.push({ x: rnd() * W, y: rnd() * H, r: (1.6 + 5.2 * rnd() ** 3.2) * unit });
    drips.forEach(([x, y], i) => running.push({ x, y, r: (3.4 + rnd() * 1.6) * unit, v: 0, wait: 1 + i * 1.7 + rnd() * 2, from: y }));
  }
  let next = 3; const path = { x: 0, y: 0, on: false };
  function stroke(n, x0, y0, x1, y1, w) { if (n >= MAX) return n; lines.set([x0, y0, x1, y1], n * 4); wides[n] = w; return n + 1; }
  return {
    resize,
    draw({ width, height, time, pointer, reduce, narrow, ratio }, dt) {
      let n = 0;
      if (!reduce) {
        if (pointer.inside && pointer.idle < 1) { if (path.on) n = stroke(n, path.x, path.y, pointer.x, pointer.y, Math.min(W, H) * (narrow ? .062 : .043)); path.x = pointer.x; path.y = pointer.y; path.on = true; } else path.on = false;
        // Wiping pushes water ahead of the finger; now and then it is heavy enough to run.
        if (path.on && Math.hypot(pointer.vx, pointer.vy) > 260 && rnd() < dt * 5 && running.length < 40) running.push({ x: pointer.x + (rnd() - .5) * 30, y: pointer.y + Math.min(W, H) * .04, r: (3 + 3 * rnd()) * unit, v: 0, wait: .2 + rnd(), from: pointer.y });
        next -= dt; if (next < 0 && running.length < 30) { next = .8 + rnd() * 2.4; running.push({ x: rnd() * W, y: rnd() * H * .6, r: (3.2 + 3.8 * rnd()) * unit, v: 0, wait: .3, from: 0 }); }
        for (let i = running.length - 1; i >= 0; i--) {
          const d = running[i]; if ((d.wait -= dt) > 0) continue;
          const goal = d.stop > 0 ? 6 : (26 + d.r * 24) * (.55 + .45 * Math.sin(time * 2.1 + d.x)); d.stop = (d.stop || 0) - dt; if (rnd() < dt * .35) d.stop = .5 + rnd() * 1.4;
          d.v += (goal - d.v) * (1 - Math.exp(-dt * 4)); const x = d.x, y = d.y; d.y += d.v * dt; d.x += Math.sin(d.y * .035 + d.r * 7) * d.v * dt * .16;
          n = stroke(n, x, y, d.x, d.y, d.r * 1.02);
          if (rnd() < d.v * dt * .035) still.push({ x: d.x + (rnd() - .5) * d.r * .5, y: d.y - d.r * 1.6, r: d.r * (.2 + .28 * rnd()) }), still.length > 620 && still.shift();
          for (let k = still.length - 1; k >= 0; k--) { const s = still[k]; if (Math.abs(s.x - d.x) < d.r + s.r && s.y > d.y && s.y - d.y < d.r + s.r) { d.r = Math.min(9 * unit, Math.cbrt(d.r ** 3 + s.r ** 3 * .7)); still.splice(k, 1); } }
          if (d.y > H + 30) running.splice(i, 1);
        }
        if (path.on) for (let k = still.length - 1; k >= 0; k--) if (Math.hypot(still[k].x - pointer.x, still[k].y - pointer.y) < Math.min(W, H) * .04) still.splice(k, 1);
        while (still.length < 300) still.push({ x: rnd() * W, y: rnd() * H, r: (1.4 + 2.4 * rnd()) * unit });
      }
      // The figure stays a while, the glass is breathed on, and a finger writes it again.
      const LAP = 23, was = turn; turn = reduce ? 0 : (turn + dt) % LAP; const mist = turn > 12.5 && turn < 16.5, writing = turn >= 17 && turn < 22; if (turn < was) tip = 0;
      if (writing) { const total = hand.reduce((sum, s) => sum + s.way.length + 7, 0), to = Math.floor((turn - 17) / 4.6 * total); let from = 0; for (const s of hand) { for (let k = 1; k < s.way.length; k++) { const at = from + k; if (at > tip - 2 && at <= to) n = stroke(n, ...s.way[k - 1], ...s.way[k], s.wide); } from += s.way.length + 7; } tip = to; }
      gl.disable(gl.BLEND);
      const [a, b] = fogs; let u = breathe.use(); gl.uniform1f(u.pen, turn > 12.5 && turn < 22 ? 0 : 1); gl.uniform1f(u.breath, mist ? 16 : 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.width, b.height);
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform1i(u.was, 4); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, written); gl.uniform1i(u.written, 3);
      gl.uniform2f(u.size, W, H); gl.uniform1f(u.dt, dt); gl.uniform1f(u.first, first); gl.uniform1f(u.time, time % 100); gl.uniform4fv(u.line, lines); gl.uniform1fv(u.wide, wides); gl.uniform1i(u.lines, n);
      gl.drawArrays(gl.TRIANGLES, 0, 3); fogs.reverse(); first = 0;

      let m = 0; const put = (d, tail) => { if (m < LIMIT) { pack.set([d.x, d.y, d.r, 0], m * 4); tails[m++] = tail; } };
      still.forEach((d) => put(d, 0)); running.forEach((d) => { if (d.wait <= 0 || d.from) put(d, clamp(d.v / 90, 0, 1.5)); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, drops.f); gl.viewport(0, 0, drops.width, drops.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = lens.use(); gl.uniform2f(u.size, W, H); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, packs); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pack); gl.bindBuffer(gl.ARRAY_BUFFER, tailb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, tails);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, m); gl.bindVertexArray(null); gl.disable(gl.BLEND);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); u = show.use();
      [[0, shop], [1, haze], [2, glow], [4, fogs[0].t], [5, drops.t]].forEach(([i, t]) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.uniform1i(u.shop, 0); gl.uniform1i(u.haze, 1); gl.uniform1i(u.glow, 2); gl.uniform1i(u.fog, 4); gl.uniform1i(u.drops, 5);
      const s = W / H; gl.uniform2f(u.crop, Math.min(1, s / shape), Math.min(1, shape / s)); gl.uniform2f(u.shift, narrow ? .01 : 0, narrow ? 0 : -.03 * Math.min(1, Math.max(0, s / shape - 1) * 4));
      gl.uniform2f(u.size, W, H); gl.uniform1f(u.time, time); gl.uniform1f(u.dim, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}, { most: 3.4e6 });
