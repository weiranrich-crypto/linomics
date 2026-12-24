/* 06 Fire. Dave's says it has sold rights for more than 1,500 locations. Rights are paper,
   so the page itself burns, and the restaurant is what it was covering. 1,500 embers
   are in the air at once: one for each permission, none of them a restaurant yet. */
Materials.mount("fire", async (gl) => {
  "use strict";
  const { program, target, texture, photo, buffer, random, clamp, smooth, COVER, NOISE } = Materials;
  gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  const EMBERS = 1500, picture = await photo("daves-hot-chicken"), shape = picture.naturalWidth / picture.naturalHeight;
  const night = texture(gl, 0, { source: picture, mip: true });
  const HALF = { internal: gl.R16F, format: gl.RED, type: gl.HALF_FLOAT };

  // When each point of the sheet catches: 0 first, past 1 never.
  const plan = program(gl, COVER, `
    in vec2 uv; out vec4 color; uniform vec2 size; uniform float tall, squeeze;
    ${NOISE}
    void main(){
      vec2 p = uv * size / min(size.x, size.y); float along = tall > .5 ? (1.03 - uv.y) / .56 : (1.03 - uv.x) / .62;
      float across = tall > .5 ? uv.x : uv.y;
      float n = fbm(p * 2.3 + 1.7) - .5, m = fbm(p * 7.5 + 9.2) - .5, f = fbm(p * 26.) - .5;
      float t = along * .80 + .13 + n * .62 + m * .20 + f * .045 + .10 * (1. - across) * (1. - tall);
      t += 1.1 * smoothstep(.93, 1.13, along + n * .16 + m * .10);
      color = vec4(t * squeeze, 0., 0., 1.);
    }`);
  const warm = program(gl, COVER, "in vec2 uv; out vec4 color; uniform sampler2D was; uniform vec2 size; uniform vec4 hand; uniform float dt; void main(){ vec2 e = 1. / vec2(textureSize(was, 0)); vec2 q = vec2(uv.x, 1. - uv.y); float h = texture(was, q).r; float s = (texture(was, q + vec2(e.x, 0.)).r + texture(was, q - vec2(e.x, 0.)).r + texture(was, q + vec2(0., e.y)).r + texture(was, q - vec2(0., e.y)).r) * .25; h = mix(h, s, .10) * exp(-dt * .55); vec2 d = uv * size - hand.xy; h += hand.z * dt * exp(-dot(d, d) / (hand.w * hand.w)); color = vec4(min(h, .5), 0., 0., 1.); }");

  const show = program(gl, COVER, `
    in vec2 uv; out vec4 color; uniform sampler2D night, sheet, heat; uniform vec2 size, crop, drift; uniform float front, time, blaze;
    ${NOISE}
    float burn(vec2 q){ vec2 r = vec2(q.x, 1. - q.y); return front + texture(heat, r).r - texture(sheet, r).r; }
    void main(){
      float d = burn(uv), unit = min(size.x, size.y); vec2 p = uv * size / unit;
      float flick = .62 + .38 * noise(vec2(time * 5.2, 1.)) + .25 * (noise(p * 6. + vec2(0., time * 2.2)) - .5);

      // the restaurant, in the shadow of the sheet, lit by the edge
      vec2 wave = (vec2(noise(p * 9. + vec2(0., time * 1.9)), noise(p * 9. + vec2(4., time * 1.6))) - .5) * .010 * exp(-max(d, 0.) * 7.) * blaze;
      vec3 c = texture(night, (uv + wave - .5) * crop + .5 + drift).rgb; c = c * c * 1.12;
      c *= mix(.16, 1., smoothstep(-.01, .15, d)); c += vec3(1., .33, .07) * exp(-max(d, 0.) * 13.) * .42 * flick * (.35 + blaze) * (.3 + c * 3.);
      float hole = smoothstep(-.0015, .0035, d);

      // scorched paper: straw, umber, then char with a grey crust
      float brown = smoothstep(-.125, -.012, d), char_ = smoothstep(-.036, -.005, d);
      vec3 paper = mix(mix(vec3(.50, .33, .16), vec3(.15, .066, .024), brown), vec3(.0075, .006, .006), char_);
      paper += vec3(.10, .095, .09) * smoothstep(.62, .84, noise(p * 90.)) * char_;
      float cover = pow(brown, 1.35) * .97;
      vec4 s = mix(vec4(paper * cover, cover), vec4(c, 1.), hole);

      // the line of fire itself
      float vein = noise(p * 34. + vec2(time * .32, -time * .55)), crawl = smoothstep(.30, .85, vein);
      float edge = exp(-abs(d + .001) / .0058) * (.45 + 1.5 * crawl) + exp(-abs(d + .012) / .010) * smoothstep(.70, .93, vein) * .9;
      s.rgb += vec3(3.4, .98, .17) * edge * flick * (.50 + .7 * blaze); s.a = min(1., s.a + edge * .9);

      // flames: look down for burning edge, and let it lick upward
      float f = 0.; vec2 q = uv; float lift = unit * .0105 / size.y;
      for (int i = 0; i < 20; i++) {
        float k = float(i) / 20.; q.y += lift * (.55 + k);
        float sway = (noise(vec2(p.x * 7. + time * .5, p.y * 5. + time * 2.7 + k)) - .5) * .034 * k * unit / size.x;
        float e = burn(q + vec2(sway, 0.)); f += exp(-abs(e) / .013) * pow(1. - k, 1.5);
      }
      f *= blaze * .30 * smoothstep(.20, .78, noise(vec2(p.x * 15., p.y * 8. + time * 3.6)) * .62 + noise(vec2(p.x * 34., p.y * 19. + time * 6.1)) * .46);
      vec3 flame = mix(vec3(.95, .13, .012), vec3(1., .47, .06), smoothstep(.05, .5, f)); flame = mix(flame, vec3(1., .88, .52), smoothstep(.42, 1.15, f)) * 1.75;
      float fa = clamp(f * 1.7, 0., 1.); s = vec4(mix(s.rgb, flame, fa * .85), max(s.a, fa * .92));

      vec3 o = s.rgb / max(s.a, .001); o = 1. - exp(-o * 1.35); o = sqrt(o);
      color = vec4(o + (hash(gl_FragCoord.xy) - .5) / 200., 1.) * s.a;
    }`);
  const spark = program(gl, `layout(location=0) in vec4 ember; layout(location=1) in float life; uniform vec2 size; uniform float ratio; out float l;
    void main(){ l = life; gl_Position = vec4(ember.x / size.x * 2. - 1., 1. - ember.y / size.y * 2., 0., 1.); gl_PointSize = life > 0. ? max(ember.z * 3.4 * ratio, 2.) : 0.; }`,
    `in float l; out vec4 color; void main(){ float r = length(gl_PointCoord - .5) * 2.; float core = smoothstep(.42, .16, r), halo = pow(max(1. - r, 0.), 2.4) * .36; vec3 hot = mix(vec3(.80, .13, .015), vec3(1., .62, .20), smoothstep(.15, .8, l)); hot = mix(hot, vec3(1., .93, .74), smoothstep(.72, 1., l) * core); float a = (core + halo) * smoothstep(0., .18, l); color = vec4(hot * a, a * .92); }`);

  let sheet = null, heats = null, W = 1, H = 1, tall = false, low = null, front = -.2, was = -.2, blaze = 0, crowd = 0;
  const LW = 128, LH = 80, rnd = random(1500), ember = new Float32Array(EMBERS * 4), life = new Float32Array(EMBERS), vel = new Float32Array(EMBERS * 2), rate = new Float32Array(EMBERS);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); const eb = buffer(gl, 0, 4, ember, { usage: gl.DYNAMIC_DRAW }), lb = buffer(gl, 1, 1, life, { usage: gl.DYNAMIC_DRAW }); gl.bindVertexArray(null);

  function lay(f, squeeze) { const u = plan.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.viewport(0, 0, f.width, f.height); gl.disable(gl.BLEND); gl.uniform2f(u.size, W, H); gl.uniform1f(u.tall, tall ? 1 : 0); gl.uniform1f(u.squeeze, squeeze); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  function resize({ width, height, narrow }) {
    W = width; H = height; tall = narrow || W < H * .95;
    if (sheet) [sheet, ...heats].forEach((f) => { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); });
    sheet = target(gl, 1, Math.round(W * 1.0), Math.round(H * 1.0), HALF); lay(sheet, 1);
    heats = [0, 1].map(() => target(gl, 2, 256, Math.max(32, Math.round(256 * H / W)), HALF));
    // A small copy the processor can read, so embers start where the edge is.
    const small = target(gl, 3, LW, LH); lay(small, .5); const bytes = new Uint8Array(LW * LH * 4); gl.readPixels(0, 0, LW, LH, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    low = new Float32Array(LW * LH); for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) low[y * LW + x] = bytes[((LH - 1 - y) * LW + x) * 4] / 127.5;
    gl.deleteTexture(small.t); gl.deleteFramebuffer(small.f);
  }
  function fly(dt, time) {
    const lit = []; for (let i = 0; i < low.length; i++) if (Math.abs(low[i] - front) < .035) lit.push(i);
    const born = Math.min(1, lit.length / 90); let up = 0;
    for (let i = 0; i < EMBERS; i++) {
      const a = i * 4;
      if (life[i] <= 0) {
        if (!lit.length || rnd() > dt * born * (6 + 40 * blaze)) continue;
        const c = lit[Math.floor(rnd() * lit.length)]; ember[a] = (c % LW + rnd()) / LW * W; ember[a + 1] = (Math.floor(c / LW) + rnd()) / LH * H;
        ember[a + 2] = 1.1 + 2.3 * rnd() ** 2.2; life[i] = 1; rate[i] = (.11 + .20 * rnd()) * (tall ? 1.8 : 1); vel[i * 2] = (rnd() - .5) * 60; vel[i * 2 + 1] = -30 - 110 * rnd();
      }
      const x = ember[a], y = ember[a + 1], w = i * 2;
      vel[w] += (Math.sin(y * .013 + time * 1.3 + i) * 70 + Math.sin(x * .021 - time * 2.1) * 60 - 16 - vel[w] * .9) * dt; vel[w + 1] += (-150 - 60 * Math.sin(x * .017 + time) - vel[w + 1] * .95) * dt;
      ember[a] = x + vel[w] * dt; ember[a + 1] = y + vel[w + 1] * dt; life[i] -= rate[i] * dt; if (life[i] > 0) up++;
    }
    crowd = up;
  }
  const again = Materials.encore({ rest: 3.5, back: 8, wait: 1, out: 11 });
  return {
    resize,
    draw({ width, height, ratio, time, pointer, progress, reduce, canvas, section }, dt) {
      const want = reduce ? 1.02 : -.13 + 1.15 * clamp((progress - .04) / .80);
      const alone = reduce ? null : again(dt, progress > .82 && front > .97, progress < .70);
      front += ((alone === null ? want : -.06 + 1.08 * alone) - front) * (reduce ? 1 : 1 - Math.exp(-dt * 3.4));
      const pace = dt > 0 ? Math.abs(front - was) / dt : 0; was = front;
      const burning = front > -.02 && !reduce ? 1 : 0; blaze += ((burning * (.42 + clamp(pace * 3.2, 0, .85))) - blaze) * (1 - Math.exp(-dt * 2.4));
      canvas.dataset.embers = crowd; section.dataset.dark = String(front > .62);
      gl.disable(gl.BLEND);
      const [a, b] = heats; let u = warm.use(); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.width, b.height);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform1i(u.was, 2); gl.uniform2f(u.size, W, H); gl.uniform1f(u.dt, dt);
      gl.uniform4f(u.hand, pointer.x, pointer.y, pointer.inside && pointer.idle < 2 && burning ? .85 : 0, Math.min(W, H) * .075); gl.drawArrays(gl.TRIANGLES, 0, 3); heats.reverse();

      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); u = show.use();
      [[0, night], [1, sheet.t], [2, heats[0].t]].forEach(([i, t]) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.uniform1i(u.night, 0); gl.uniform1i(u.sheet, 1); gl.uniform1i(u.heat, 2); const s = W / H;
      // Upright, the picture is fitted to the lower part of the sheet, where the fire opens it.
      if (tall) { const z = 1.36; gl.uniform2f(u.crop, z * s / shape, z); gl.uniform2f(u.drift, 0, -.18); }
      else { gl.uniform2f(u.crop, Math.min(1, s / shape) * .94, Math.min(1, shape / s) * .94); gl.uniform2f(u.drift, -.03, 0); }
      gl.uniform2f(u.size, W, H); gl.uniform1f(u.front, front); gl.uniform1f(u.time, time); gl.uniform1f(u.blaze, blaze); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (reduce) return;
      if (dt > 0) fly(dt, time);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = spark.use(); gl.uniform2f(u.size, W, H); gl.uniform1f(u.ratio, ratio); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, eb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ember); gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, life); gl.drawArrays(gl.POINTS, 0, EMBERS); gl.bindVertexArray(null);
    },
  };
}, { most: 3.4e6 });
