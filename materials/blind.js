/* 01 Paper dollars, digital dollars. A hundred-dollar note is cut into a hundred strips and hung in
   a doorway. Walk in and the paper parts, and behind it the same face goes on, made of 70,100 dots:
   Circle's $701m quarter at $10,000 a dot. Then 41,200 of them leave for distribution, transaction
   and other costs and settle again as that figure. No dot is added or lost, so what is left is what is left.
   Every strip is paper on a rail, a small chain of points with weight, wind and the reader's hand on it. */
Materials.mount("blind", async (gl) => {
  "use strict";
  const { program, texture, buffer, photo, clamp, smooth, mix, random, chinese, NOISE } = Materials;
  const N = 100, K = 12, ROWS = 40, PAID = 59, SUB = 2, picture = await photo("circle-a"), shape = picture.naturalWidth / picture.naturalHeight;
  const { aspect, count, data: dots } = window.MaterialNote, LEAVE = 41200, raw = Uint8Array.from(atob(dots), (c) => c.charCodeAt(0)), CROP = [345 / 1920, 40 / 1281, 900 / 1920, 1200 / 1281]; // the part of the photograph the dots were taken from
  const rnd = random(701), own = Array.from({ length: N }, () => ({ a: rnd(), b: rnd(), c: rnd(), long: .915 + .035 * rnd() }));
  const PLACE = `uniform sampler2D nodes; uniform vec2 size; uniform float far, cam, half_;
    vec4 knot(int j, int i){ return texelFetch(nodes, ivec2(clamp(j, 0, ${K - 1}), i), 0); }
    vec4 along(float f, int i, out vec4 slope){ int j = int(min(floor(f), ${K - 2}.)); float t = f - float(j); vec4 a = knot(j - 1, i), b = knot(j, i), c = knot(j + 1, i), d = knot(j + 2, i);
      slope = .5 * ((c - a) + 2. * (2. * a - 5. * b + 4. * c - d) * t + 3. * (3. * b - a - 3. * c + d) * t * t); return .5 * (2. * b + (c - a) * t + (2. * a - 5. * b + 4. * c - d) * t * t + (3. * b - a - 3. * c + d) * t * t * t); }
    vec4 place(vec3 p){ float w = 1. - (cam + p.z) / far; vec2 c = (p.xy - size * .5) / size * 2.; return vec4(c.x, -c.y, (.5 - p.z / far) * w * .8, w); }`;
  const strip = program(gl, `${PLACE} out vec3 n, at; out vec2 cut; flat out float tight, tone; uniform float cover;
    void main(){ int i = gl_InstanceID, r = gl_VertexID >> 1; float s = (gl_VertexID & 1) == 0 ? -1. : 1., y = float(r) / ${ROWS}.; vec4 k, q = along(y * ${K - 1}., i, k), top = knot(0, i), end = knot(${K - 1}, i); float len = size.y * end.w, c = cos(q.z), z = sin(q.z);
      at = vec3(q.x + s * half_ * c, (y * 1.05 - .05) * len, q.y + s * half_ * z); vec2 lean = k.xy * ${K - 1}. / len; n = vec3(-z, z * lean.x - c * lean.y, c) + vec3(c, 0., z) * s * .30; cut = vec2((float(i) + .5 + s * .5) / ${N}., (y * 1.05 - .05) * end.w); tight = top.w; tone = fract(float(i) * .618); gl_Position = place(at); }`,
  `in vec3 n, at; in vec2 cut; flat in float tight, tone; out vec4 color; uniform sampler2D note; uniform vec4 fit; uniform vec2 size; uniform float far, cam;
    void main(){ vec3 m = normalize(n), see = normalize(vec3(size * .5, far - cam) - at); float face = dot(m, see); vec2 q = fit.xy + cut * fit.zw; float s = abs(fract(cut.x * ${N}.) * 2. - 1.); vec3 c = texture(note, q).rgb; c = pow(c, vec3(1.15)) * 1.16;
      // the other side is printed in green, as it is on the note
      if (face < 0.) { m = -m; float ink = 1. - dot(texture(note, vec2(1. - q.x, q.y * .8 + .1)).rgb, vec3(.3, .6, .1)); float guard = .5 + .5 * sin(cut.y * 420. + 3. * sin(cut.y * 60. + cut.x * 90.)); c = mix(vec3(.84, .87, .76), vec3(.13, .37, .275), smoothstep(.30, .90, ink) * .80 + .15 * guard); }
      const vec3 L = vec3(.46, -.36, .81); float lit = max(dot(m, L), 0.), through = max(dot(m, vec3(-.55, .15, .82)), 0.); c *= .40 + .70 * lit + .16 * through * vec3(1.15, 1., .75);
      c *= mix(.86, 1., smoothstep(.12, .95, tight)) * mix(1., .72 + .42 * tone, 1. - smoothstep(.2, .9, tight)); c *= mix(.86, 1., smoothstep(.0, .12, cut.y)); c = mix(c, vec3(.93, .90, .82) * (.45 + .6 * lit), smoothstep(.90, 1., s) * .42);
      color = vec4(c, 1.); }`);
  // what the strips keep off the page behind them
  const shade = program(gl, `${PLACE} out float off; flat out float wide, dark; uniform vec3 fall; uniform float blur;
    void main(){ int i = gl_InstanceID, r = gl_VertexID >> 1; float s = (gl_VertexID & 1) == 0 ? -1. : 1., y = float(r) / ${ROWS}. * 1.03; vec4 k, q = along(min(y, 1.) * ${K - 1}., i, k), top = knot(0, i), end = knot(${K - 1}, i); wide = half_ * (abs(cos(q.z)) * .9 + .12); off = s * (wide + blur); dark = top.w;
      gl_Position = place(vec3(q.x + off + fall.x, (y * 1.12 - .12) * size.y * end.w + fall.y, -fall.z)); gl_Position.z = 0.; }`,
  `in float off; flat in float wide, dark; out vec4 color; uniform float blur; void main(){ float a = clamp((wide + blur - abs(off)) / (2. * blur), 0., min(1., wide / blur)); a *= 1. - pow(.60, clamp(dark, .05, 1.)); color = vec4(vec3(.085, .085, .13) * a, a); }`);
  const ink = program(gl, `
    layout(location=0) in vec2 home; layout(location=1) in vec2 dest;
    uniform vec2 size; uniform vec4 note; uniform vec4 hand; uniform float go, time, grain, appear, breath; out vec4 ink;
    ${NOISE}
    void main(){
      float id = float(gl_VertexID), a = hash(vec2(id * .137, 3.1)), b = hash(vec2(7.7, id * .211)), c = hash(vec2(id * .071, id * .013));
      bool leaves = gl_VertexID < ${LEAVE};
      vec2 from = note.xy + home * note.zw;
      // The draught catches the nearest edge first and works back across the sheet.
      float gust = noise(home * vec2(2.6, 3.4) + 4.);
      float start = .02 + .40 * (1. - home.x) + .16 * gust + .10 * a;
      float t = leaves ? clamp((go - start) / .32, 0., 1.) : 0.;
      float e = t * t * t * (t * (t * 6. - 15.) + 10.), fly = sin(3.14159 * t);
      vec2 at = mix(from, dest, e);
      vec2 k = at / (note.w * .30);
      vec2 curl = vec2(noise(k + time * .21) - noise(k + vec2(.0, .6) + time * .21), noise(k + vec2(.6, .0) - time * .17) - noise(k - time * .17));
      at += fly * note.w * (curl * (.85 + .5 * b) + vec2(.03, -.20 * b + .07) + (vec2(c, b) - .5) * .07);
      // ink never quite lies still
      vec2 swell = home * vec2(3.2, 2.1); at += (vec2(noise(swell + time * .34), noise(swell + 7. - time * .29)) - .5) * note.w * .030 * breath;
      vec2 d = at - hand.xy; float q = exp(-dot(d, d) / (hand.w * hand.w));
      at += (normalize(d + .001) * .62 + vec2(-d.y, d.x) / hand.w * .5) * q * hand.w * hand.z;
      gl_Position = vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0., 1.);
      gl_PointSize = grain * (1. + fly * .7 * c);
      float turned = smoothstep(.02, .5, t);
      ink = vec4(mix(vec3(.085, .105, .15), vec3(.63, .255, .085), turned), mix(.92, .86, turned) * appear);
    }`, `in vec4 ink; out vec4 color; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = ink.a * smoothstep(1., .55, r); color = vec4(ink.rgb * a, a); }`);
  const inked = gl.createVertexArray(); gl.bindVertexArray(inked); buffer(gl, 0, 2, new Uint16Array(raw.buffer), { type: gl.UNSIGNED_SHORT, normalized: true });
  const dest = new Float32Array(count * 2), dests = buffer(gl, 1, 2, dest, { usage: gl.DYNAMIC_DRAW }), again = Materials.encore({ rest: 4.5, back: 6, wait: 1.6, out: 7 }); let go = 0, hold = 0, whole = [0, 0, 1, 1], placed = [0, 0, 1, 1];
  const note = texture(gl, 0, { source: picture, mip: true }), data = new Float32Array(N * K * 4), nodes = texture(gl, 1, { width: K, height: N, internal: gl.RGBA32F, type: gl.FLOAT, filter: gl.NEAREST }), vao = gl.createVertexArray();
  const x = new Float32Array(N * K), z = new Float32Array(N * K), vx = new Float32Array(N * K), vz = new Float32Array(N * K), turn = new Float32Array(N), spin = new Float32Array(N), rail = new Float32Array(N), was = new Float32Array(N), tight = new Float32Array(N);
  let W = 1, H = 1, far = 1, gap = 1, shown = "", open = 0, speed = 0, fresh = true, cam = 0, fit = [0, 0, 1, 1];

  // Where the tops hang. The two leading strips are drawn aside and take the others with them as they reach them.
  const tie = [0, 0];
  function hang() {
    cam = far * .13 * open; const grow = far / (far - cam), back = (s) => W / 2 + (s - W / 2) / grow, narrow = W < 741, aside = Math.max(0, W - 1450) / 2, L = back(narrow ? W * .06 : aside * .7 + W * .078), R = back(narrow ? W * .95 : W * .938 - aside * .7), l0 = back(-W * .05), r0 = back(W * 1.05);
    const packL = (L - l0) / (PAID - 1), packR = (r0 - R) / (N - PAID - 1), leadL = mix((PAID - .5) * gap, L, open), leadR = mix((PAID + .5) * gap, R, open); tie[0] = leadL + gap; tie[1] = leadR - gap;
    for (let i = 0; i < N; i++) { const home = (i + .5) * gap, a = i < PAID ? leadL - (PAID - 1 - i) * packL : leadR + (i - PAID) * packR, soft = gap * 5, d = (i < PAID ? home - a : a - home) / soft, push = d > 3 ? d : Math.log(1 + Math.exp(Math.min(20, d * 3))) / 3; rail[i] = i < PAID ? home - push * soft * smooth(0, .04, open) : home + push * soft * smooth(0, .04, open); }
    for (let i = 0; i < N; i++) { const a = i === 0 || i === PAID ? rail[i + 1] - rail[i] : rail[i] - rail[i - 1]; tight[i] = clamp(Math.abs(a) / gap, .05, 1); }
  }
  function settle() { hang(); for (let i = 0; i < N; i++) { was[i] = rail[i]; for (let j = 0; j < K; j++) { x[i * K + j] = rail[i]; z[i * K + j] = 0; vx[i * K + j] = vz[i * K + j] = 0; } turn[i] = spin[i] = 0; } }

  // drawn together they overlap like shingles, and about one in three shows its green side
  const pose = (i, side) => side * (.45 + .30 * own[i].a) + (own[i].b > .66 ? Math.PI * smooth(.75, .35, tight[i]) * (own[i].c > .5 ? 1 : -1) - side * 1.1 : 0);
  function step(dt, time, hand) {
    const G = 4.4 * (K - 1), damp = Math.exp(-dt * (.95 + 2.2 * open * open)), reach = Math.max(58, W * .055), light = clamp(W / 1440, .3, 1), held = 260 * smooth(.55, .95, open);
    for (let i = 0; i < N; i++) {
      const o = i * K, me = own[i], moved = (rail[i] - was[i]) / Math.max(dt, .001); was[i] = rail[i]; x[o] = rail[i]; z[o] = (me.a - .5) * gap * 1.5 * (1 - tight[i]);
      // a breeze, and every few seconds a gust that crosses the doorway
      const gust = Math.max(0, Math.sin(time * .62 - i * .045)) ** 8, breeze = Math.sin(time * .9 + i * .11) + .6 * Math.sin(time * 1.7 - i * .23 + me.b * 2);
      let touch = 0;
      for (let j = 1; j < K; j++) {
        const n = o + j, low = j / (K - 1), T0 = K - 1 - j + .5, T1 = j < K - 1 ? K - 1 - j - .5 : 0; let ax = -G * T0 * (x[n] - x[n - 1]), az = -G * T0 * (z[n] - z[n - 1]); if (T1) { ax += G * T1 * (x[n + 1] - x[n]); az += G * T1 * (z[n + 1] - z[n]); }
        // neighbours brush against each other
        const p = i > 0 && i !== PAID ? n - K : n, q = i < N - 1 && i !== PAID - 1 ? n + K : n; ax += 10 * ((x[p] - rail[p / K | 0]) + (x[q] - rail[q / K | 0]) - 2 * (x[n] - rail[i])); az += 14 * (z[p] + z[q] - 2 * z[n]);
        ax += low * light * (breeze * 14 + gust * 260 * (i < PAID ? 1 : -1) * (.35 - open)); az += low * light * (breeze * 26 + gust * 520 * (me.c - .2));
        // once drawn, the paper is tied back: it may swing outward, not across the words
        const over = i < PAID ? Math.max(0, x[n] - tie[0]) : Math.min(0, x[n] - tie[1]); ax -= held * over;
        if (hand.on > .01) { const dx = x[n] - hand.x, dy = low * H * me.long - hand.y, f = Math.exp(-(dx * dx + dy * dy) / (reach * reach)) * hand.on; if (f > .01) { ax += f * (Math.sign(dx || 1) * 1500 + hand.vx * 5); az -= f * 2600; touch += f * (hand.vx * .012 + Math.sign(dx || 1) * 3); } }
        vx[n] = (vx[n] + ax * dt) * damp; vz[n] = (vz[n] + az * dt) * damp;
      }
      for (let j = 1; j < K; j++) { const n = o + j; x[n] += vx[n] * dt; z[n] += vz[n] * dt; }
      // drawn together the strips stand edge on; every pull and every gust turns them a little further
      const side = Math.acos(clamp(tight[i] * 1.05, 0, 1)), rest = pose(i, side) + (1 - tight[i]) * .30 * Math.sin(time * .5 + me.a * 6.3); spin[i] += ((rest - turn[i]) * 26 - spin[i] * 3.1 + clamp(moved / gap, -60, 60) * .55 + gust * 26 * (me.b - .15) + touch * 6) * dt; turn[i] += spin[i] * dt;
    }
  }
  // the figure the departing dots settle into, and where the note comes to rest beside it
  function write(stage, width, height) {
    const narrow = W < 741, side = Math.max((W - 1450) / 2, 0) + W * (narrow ? .085 : .1);
    // Where the departing dots come to rest: the sum itself, set in the page's own type.
    const words = chinese() ? ["4.12", "亿美元"] : ["$412m"], left = narrow ? side : width * .51, room = width - side - left;
    const c = document.createElement("canvas"); c.width = Math.ceil(room); c.height = Math.ceil(height);
    const pen = c.getContext("2d", { willReadFrequently: true });
    const face = getComputedStyle(document.documentElement).getPropertyValue("--display") || "Georgia, serif";
    const measure = (s) => { let w = 0; words.forEach((word, i) => { pen.font = `${s * (i ? .42 : 1)}px ${face}`; w += pen.measureText(word).width + (i ? s * .08 : 0); }); return w; };
    let s = 100; s = Math.min(s * room * .985 / measure(s), height * (narrow ? .16 : .34));
    // Upright, note and sum share whatever the words below leave them.
    const words0 = narrow ? stage.querySelector(".work-text").offsetTop : 0;
    const h = narrow ? Math.min(height * .43, (width - side * 2) / aspect, words0 - s * .82 - height * .05 - 34) : Math.min(height * .8, (width * .485 - side) / aspect);
    placed = [narrow ? (width - h * aspect) / 2 : side, narrow ? height * .05 : (height - h) / 2, h * aspect, h];
    pen.textBaseline = "alphabetic"; let x = 0; const line = narrow ? words0 - 12 - s * .12 : height * .44;
    words.forEach((word, i) => { pen.font = `${s * (i ? .42 : 1)}px ${face}`; if (i) x += s * .08; pen.fillText(word, x, line); x += pen.measureText(word).width; });
    const bits = pen.getImageData(0, 0, c.width, c.height).data, spots = [];
    for (let i = 3, n = 0; i < bits.length; i += 4, n++) if (bits[i] > 110) spots.push(n);
    const rnd = random(412), order = spots.map((n) => [rnd(), n]).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < LEAVE; i++) { const n = order.length ? order[i % order.length][1] : 0; dest[i * 2] = left + n % c.width + rnd(); dest[i * 2 + 1] = Math.floor(n / c.width) + rnd(); }
    gl.bindBuffer(gl.ARRAY_BUFFER, dests); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dest);
  }
  const hand = { x: -1e4, y: 0, vx: 0, on: 0 };
  return {
    resize({ width, height, stage }) {
      W = width; H = height; far = Math.max(W, H) * 1.15; gap = W / N; const w = W, h = H * .95, s = Math.max(w / shape, h); fit = [.5 - w / (s * shape) / 2, .5 - h / s / 2, w / (s * shape), H / s]; settle();
      // the dots lie exactly where the photograph has them
      whole = [(CROP[0] - fit[0]) / fit[2] * W, (CROP[1] - fit[1]) / fit[3] * H, CROP[2] / fit[2] * W, CROP[3] / fit[3] * H];
      write(stage, width, height);
    },
    draw({ time, pointer, progress, reduce, ratio, stage }, dt) {
      const want = reduce ? 1 : smooth(.03, .40, progress), late = clamp((progress - .44) / .54), near_ = reduce ? 1 : smooth(.34, .56, progress), off = reduce ? 1 : smooth(0, .9, late) * .55 + clamp(late / .9) * .45, alone = reduce ? null : again(dt, progress > .90 && go > .94, progress < .80);
      go += ((alone ?? off) - go) * (reduce ? 1 : 1 - Math.exp(-dt * 5)); hold += ((pointer.inside && pointer.idle < 4 ? 1 : 0) - hold) * (1 - Math.exp(-dt * 6)); const told = smooth(.62, .96, near_).toFixed(3); if (told !== shown) stage.style.setProperty("--told", shown = told); if (reduce || fresh) { open = want; fresh = false; settle(); } else { speed += ((want - open) * 22 - speed * 8.6) * dt; open = clamp(open + speed * dt, 0, 1); hang(); }
      hand.on += ((pointer.inside && pointer.idle < 2.5 ? 1 : 0) - hand.on) * (1 - Math.exp(-dt * 8)); const grow = far / (far - cam); hand.x = W / 2 + (pointer.x - W / 2) / grow; hand.y = H / 2 + (pointer.y - H / 2) / grow; hand.vx += (pointer.vx - hand.vx) * (1 - Math.exp(-dt * 14));
      if (reduce) for (let i = 0; i < N; i++) turn[i] = pose(i, Math.acos(clamp(tight[i] * 1.05, 0, 1))); else for (let k = 0; k < SUB; k++) step(dt / SUB, time, hand);
      for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const n = i * K + j, d = n * 4; data[d] = x[n]; data[d + 1] = z[n]; data[d + 2] = turn[i] + (1 - tight[i] * .8) * .42 * Math.sin(j * .42 + own[i].c * 6.3 + time * .7) * (j / (K - 1)); data[d + 3] = j === K - 1 ? own[i].long : tight[i]; }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, nodes); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, K, N, gl.RGBA, gl.FLOAT, data); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, note);
      gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(vao);
      const common = (u) => { gl.uniform1i(u.nodes, 1); gl.uniform2f(u.size, W, H); gl.uniform1f(u.far, far); gl.uniform1f(u.cam, cam); gl.uniform1f(u.half_, gap * .488); };
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      // behind the paper, the same note in dots
      const at = whole.map((v, k) => mix(v, placed[k], near_)); let u = ink.use(); gl.bindVertexArray(inked); gl.uniform2f(u.size, W, H); gl.uniform4f(u.note, ...at); gl.uniform4f(u.hand, pointer.x, pointer.y, reduce ? 0 : hold * open, at[3] * .13); gl.uniform1f(u.go, go); gl.uniform1f(u.time, time); gl.uniform1f(u.breath, reduce ? 0 : open); gl.uniform1f(u.appear, 1); gl.uniform1f(u.grain, Math.max(1.6, at[3] * .00285 * ratio)); gl.drawArrays(gl.POINTS, 0, count); gl.bindVertexArray(vao);
      u = shade.use(); common(u); gl.uniform3f(u.fall, -Math.min(70, W * .05), 26, Math.min(130, W * .1)); gl.uniform1f(u.blur, Math.min(15, W * .012) + 2); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ROWS * 2 + 2, N);
      gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); u = strip.use(); common(u); gl.uniform1i(u.note, 0); gl.uniform4f(u.fit, ...fit); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ROWS * 2 + 2, N);
    },
  };
}, { antialias: true, most: 4.6e6 });
