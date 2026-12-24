/* The first screen, one shot without a cut: the Earth from space with the sun coming round
   its edge and a ring of candlesticks turning about it, a dive through the clouds, and a night
   flight over the three cities he has lived in: Singapore, Shanghai, Los Angeles. The chart
   never stops. Every candle that closes sends a ring of light through the city below, gold
   when it closed higher and blue when it closed lower. The lights are the six essays, every
   character once; each candle is one of their sentences. Out of the first city's lights comes
   the author's name, and scrolling carries it down into the introduction.
   The last screen is the same shot run backwards: the paper turns to evening, the sun goes down
   over the Pacific at Los Angeles, the lights come on, and the chart along the horizon is the
   reader's own visit. From there the camera climbs back to where the film began.
   Hand-written WebGL2; everything is made here, not loaded. */
let grounded = null; // what to do if this graphics card cannot run it: the still pictures take over
try { (() => {
  "use strict";
  const root = document.documentElement, section = document.querySelector(".night"), texts = window.LiNomicsEssays, earth = window.LiNomicsEarth;
  if (!section || !texts || !earth || !window.Materials) return;
  const { program, texture, target, buffer, clamp, smooth, mix, random, COVER, NOISE } = Materials;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)"), heading = document.querySelector(".author-heading"), title = section.querySelector(".night-name"), words = section.querySelector(".night-words");
  const canvas = document.createElement("canvas"); canvas.className = "night-canvas"; canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
  const still = grounded = (why) => { canvas.remove(); root.classList.remove("night-ready", "night-live"); root.classList.add("night-still"); root.dataset.covered = "false"; if (heading) heading.style.opacity = ""; if (title) title.style.opacity = ""; if (why) console.warn("LiNomics opening keeps its still picture:", why?.message || why); };
  if (!gl) { still(); return; }
  const wideColour = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"), deep = wideColour ? { internal: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT } : {};
  // The film, in seconds: out of the clouds, on to the second city, on to the third, up again, out, and from the start.
  const CUT = 3.6, GO1 = 12.6, AT1 = 16.2, GO2 = 23.4, AT2 = 28.2, UP = 35.4, OUT = 37.0, LAP = 40.2, HITS = [4.5, 15.7, 27.7];

  /* ---- Directions on the globe ---- */
  const RAD = Math.PI / 180, KM = 6371;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const add = (a, s, b, t) => [a[0] * s + b[0] * t, a[1] * s + b[1] * t, a[2] * s + b[2] * t], unit = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const vec = ([x, y]) => [Math.cos(y * RAD) * Math.cos(x * RAD), Math.cos(y * RAD) * Math.sin(x * RAD), Math.sin(y * RAD)];
  const compass = (up, bearing) => { const e = unit([-up[1], up[0], 0]), n = cross(up, e); return add(e, Math.sin(bearing), n, Math.cos(bearing)); };
  const slerp = (a, b, t) => { const w = Math.acos(clamp(dot(a, b), -1, 1)); return w < 1e-6 ? a : add(a, Math.sin((1 - t) * w) / Math.sin(w), b, Math.sin(t * w) / Math.sin(w)); };

  // Three cities, in the order he lived in them. Where the camera hovers at each stop: looking along `az`, `back` km short of the city, `alt` km up.
  const STOPS = [{ region: "singapore", az: -20, back: 215, alt: 112, lift: 6.4 }, { region: "shanghai", az: -80, back: 225, alt: 114, lift: 10.8 }, { region: "angeles", az: 40, back: 225, alt: 112, lift: 8.8 }];
  STOPS.forEach((stop) => { stop.city = vec(earth.regions[stop.region].city); });
  const stand = (stop, further) => unit(add(stop.city, Math.cos(stop.back * further / KM), compass(stop.city, (stop.az + 180) * RAD), Math.sin(stop.back * further / KM)));
  const VIEW = { singapore: -20, south: -20, shanghai: -80, east: -60, west: 40, angeles: 40 };

  /* ---- Land and sea: one map of the whole route and a close one for each stop ---- */
  const BOXES = [[88, -14, 178, 76], [99, -2, 8, 9.5], [116.5, 27.5, 7.5, 6.5], [237, 31, 9, 6]], SIDE = 1024;
  function chart() {
    const c = document.createElement("canvas"); c.width = c.height = SIDE * 2;
    const pen = c.getContext("2d", { willReadFrequently: true }); pen.fillStyle = "#000"; pen.fillRect(0, 0, c.width, c.height);
    BOXES.forEach(([x0, y0, w, h], i) => {
      const ox = (i % 2) * SIDE, oy = (i >> 1) * SIDE;
      pen.save(); pen.beginPath(); pen.rect(ox, oy, SIDE, SIDE); pen.clip();
      for (const [list, ink] of [[earth.land, "#fff"], [earth.water, "#000"]]) { pen.fillStyle = ink; for (const shape of list) { pen.beginPath(); for (const [x, y] of shape) pen.lineTo(ox + (x - x0) / w * SIDE, oy + (1 - (y - y0) / h) * SIDE); pen.fill(); } }
      pen.restore();
    });
    const bits = pen.getImageData(0, 0, c.width, c.height).data;
    const dry = (x, y) => {
      for (let i = 3; i >= 0; i--) { const [x0, y0, w, h] = BOXES[i], u = (x - x0) / w, v = 1 - (y - y0) / h; if (u > .002 && v > .002 && u < .998 && v < .998) return bits[((Math.floor(v * SIDE) + (i >> 1) * SIDE) * SIDE * 2 + Math.floor(u * SIDE) + (i % 2) * SIDE) * 4] > 127; }
      return false;
    };
    return { sheet: c, dry };
  }

  /* ---- Laying the essays out as cities ---- */
  function settle(dry) {
    // the six essays one after another, Chinese then English, cut into sentences
    const parts = texts.zh.flatMap((zh, i) => [{ essay: i, text: zh, cut: /[^。！？]+[。！？]?[”」』）]*/g }, { essay: i, text: texts.en[i], cut: /(?:[^.!?]|[.!?](?=[^\s”’"')]))+[.!?]*[”’"')]*\s*/g }]);
    const all = parts.map((part) => part.text).join(" "), chars = [...new Set(all.replace(/\s/g, ""))], id = new Map(chars.map((k, i) => [k, i]));
    const CELL = 48, sheet = document.createElement("canvas"); sheet.width = sheet.height = Math.max(1024, Math.ceil(Math.sqrt(chars.length)) * CELL);
    const cols = Math.floor(sheet.width / CELL), wide = new Float32Array(chars.length), ink = sheet.getContext("2d"); ink.fillStyle = "#fff"; ink.textAlign = "center"; ink.textBaseline = "alphabetic";
    const HAN = `900 ${CELL * .84}px "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", STSong, SimSun, serif`, LATIN = `700 ${CELL * .84}px Georgia, "Times New Roman", serif`;
    chars.forEach((k, i) => {
      const latin = k.charCodeAt(0) < 0x2e80; ink.font = latin ? LATIN : HAN; const box = ink.measureText(k);
      wide[i] = latin ? box.width / (CELL * .84) : /[，。、：；！？》」』）]/.test(k) ? .4 : /[《「『（]/.test(k) ? .5 : 1;
      ink.fillText(k, (i % cols + .5) * CELL + (!latin && wide[i] < 1 ? (box.actualBoundingBoxLeft - box.actualBoundingBoxRight) / 2 : 0), (Math.floor(i / cols) + (latin ? .78 : .83)) * CELL);
    });

    const sentences = [], codes = [], owner = [], spans = [];
    for (const [part, { essay, text, cut }] of parts.entries()) {
      let from = null, said = ""; const start = codes.length;
      for (const piece of text.match(cut) || [text]) {
        if (from === null) from = owner.length; said += piece;
        for (const k of piece) if (/\s/.test(k)) codes.push(-1); else { codes.push(id.get(k)); owner.push(sentences.length); }
        if (said.trim().length > 14) { sentences.push({ essay, part, text: said.trim(), from, to: owner.length }); from = null; said = ""; }
      }
      if (said.trim()) sentences.push({ essay, part, text: said.trim(), from: from ?? owner.length, to: owner.length });
      spans.push([start, codes.length]); codes.push(-1);
    }
    const total = owner.length, place = new Float32Array(total * 3), form = new Float32Array(total * 4), look = new Float32Array(total * 2), rand = random(20260824);
    const bell = () => (rand() + rand() + rand() + rand() - 2) * 1.0;
    let n = 0, at = 0;
    const put = (g, lon, lat, bearing, em, light) => {
      const p = vec([lon, lat]); place.set(p, n * 3); form.set([Math.sin(bearing), Math.cos(bearing), em / KM, light], n * 4); look[n * 2] = g % cols; look[n * 2 + 1] = Math.floor(g / cols); n++;
    };
    const names = Object.keys(earth.regions);
    names.forEach((name, order) => {
      const region = earth.regions[name], right = (VIEW[name] + 90) * RAD, first = n, quota = order === names.length - 1 ? total : Math.min(total, n + region.share);
      // roads: one line of text from city to city
      for (const { bridge, points } of region.roads) {
        const a = points[0], b = points[points.length - 1], heading = Math.atan2((b[0] - a[0]) * Math.cos(a[1] * RAD), b[1] - a[1]), way = Math.cos(heading - right) < 0 ? [...points].reverse() : points, em = region.size * 1.12;
        let gap = 0; const swing = rand() * 9;
        for (let i = 0; i + 1 < way.length; i++) {
          const [x0, y0] = way[i], [x1, y1] = way[i + 1], kx = 111.2 * Math.cos((y0 + y1) / 2 * RAD), length = Math.hypot((x1 - x0) * kx, (y1 - y0) * 111.2), bearing = Math.atan2((x1 - x0) * kx, (y1 - y0) * 111.2);
          let s = gap;
          while (s < length && n < quota && at < codes.length) {
            const g = codes[at], t = s / length, bow = bridge ? 0 : Math.sin(Math.PI * t) * Math.sin(s * .045 + swing) * Math.min(5, length * .03), lon = mix(x0, x1, t) + Math.cos(bearing) * bow / kx, lat = mix(y0, y1, t) - Math.sin(bearing) * bow / 111.2;
            if (!bridge && !dry(lon, lat)) { s += em; continue; }
            at++; if (g < 0) { s += em * .34; continue; }
            put(g, lon, lat, bearing, em, .52); s += Math.max(.42, wide[g]) * em * 1.06;
          }
          gap = s - length;
        }
      }
      // cities: rows of text, thick in the middle, with a few avenues across
      const places = Object.values(region.places), sum = places.reduce((s, p) => s + p[2], 0), rest = quota - n;
      places.forEach(([lon, lat, light, radius], index) => {
        const stop = index === places.length - 1 ? quota : Math.min(quota, n + Math.round(rest * light / sum)), em = region.size * (.86 + .28 * rand()), tilt = right + (rand() - .5) * .5, lead = em * 1.5, taken = new Map(), ky = 111.2, kx = ky * Math.cos(lat * RAD);
        let reach = radius, miss = 0, guard = 0;
        while (n < stop && at < codes.length && guard++ < 60000) {
          const avenue = rand() < .05, bearing = avenue ? tilt - Math.PI / 2 : tilt, spread = rand() < .2 ? 1.5 : .8;
          let u = bell() * reach * spread * 1.15, v = Math.round(bell() * reach * spread / lead) * lead, count = Math.floor(avenue ? 4 + rand() * 9 : 6 + rand() * 34), placed = 0;
          if (avenue) u = Math.round(u / em) * em;
          while (count-- > 0 && n < stop && at < codes.length) {
            const g = codes[at]; if (g < 0) { if (avenue) v += em * .34; else u += em * .3; at++; continue; }
            const step = (avenue ? Math.max(.5, wide[g]) : wide[g]) * em, cu = avenue ? u : u + step / 2, cv = avenue ? v + step / 2 : v;
            const key = Math.round(cu / em * 1.6) + "," + Math.round(cv / lead), was = taken.get(key); if (was !== undefined && (!avenue || was === 0)) break;
            const east = Math.sin(tilt) * cu + Math.sin(tilt - Math.PI / 2) * cv, north = Math.cos(tilt) * cu + Math.cos(tilt - Math.PI / 2) * cv, x = lon + east / kx, y = lat + north / ky;
            if (!dry(x, y)) break;
            taken.set(key, avenue ? 1 : 0); if (!avenue) taken.set(Math.round((cu + step * .4) / em * 1.6) + "," + Math.round(cv / lead), 0);
            at++; put(g, x, y, bearing, em, clamp(.26 * Math.exp(-(cu * cu + cv * cv) / (radius * radius * 1.7)) + .36 + (rand() < .04 ? .5 : 0), 0, 1.3)); placed++;
            if (avenue) v += step; else u += step;
          }
          if (placed) miss = 0; else if (++miss > 40) { reach *= 1.12; miss = 0; }
        }
      });
      region.range = [first, n];
    });
    return { sheet, cols: sheet.width / CELL, place, form, look, owner, sentences, codes, spans, wide, id, count: n, total };
  }

  /* ---- Light ---- */
  const SPACE = `
    uniform vec3 C, X, Y, Z, S; uniform vec2 size; uniform float tanF, dawn, day, paper, time, tall, brink, calmly, gold; uniform vec3 sheet_;
    ${NOISE}
    float cloud(vec2 ll){ vec2 q = ll * vec2(cos(radians(ll.y)), 1.) * .62 + vec2(time * .003, 0.); return smoothstep(.52, .82, fbm(q * 2.6 + 1.3 * fbm(q * 1.3 + 4.)) * .62 + noise(q * .8 + 9.) * .42); }
    // the corner the words stand in stays dark
    float hush(vec2 n){ return mix(1., tall > .5 ? mix(.05, 1., smoothstep(brink - .10, brink + .20, n.y)) : mix(.06, 1., smoothstep(.34, 1.12, length((n - vec2(-1.02, -.80)) * vec2(.90, .74)))), calmly); }
    vec3 film(vec3 c){ return pow(1. - exp(-c * 1.55), vec3(1. / 2.2)); }`;
  const ground = program(gl, COVER, `
    in vec2 uv; uniform sampler2D chart, glow, world; uniform vec4 box[4]; out vec4 color; ${SPACE}
    float land(vec2 ll){
      vec2 r = ll + (vec2(fbm(ll * 7.), fbm(ll * 7. + 31.)) - .5) * .17 + (vec2(noise(ll * 46.), noise(ll * 46. + 13.)) - .5) * .022; float best = 0.;
      for (int i = 0; i < 4; i++) { vec2 q = (r - box[i].xy) / box[i].zw; q.y = 1. - q.y; vec2 e = smoothstep(vec2(0.), vec2(.04), min(q, 1. - q)); float w = i == 0 ? 1. : e.x * e.y; if (min(q.x, q.y) > 0. && max(q.x, q.y) < 1.) best = mix(best, texture(chart, (clamp(q, .001, .999) + vec2(i % 2, i / 2)) * .5).r, w); }
      return best;
    }
    // the edge of the air, by height above the ground in km
    vec3 rim(float alt, float near, float tight){
      vec3 c = vec3(.022, .082, .25) * exp(-alt / 15.) * 1.1 + vec3(.012, .040, .125) * exp(-alt / 42.) * .55;
      c += vec3(.13, .27, .15) * .030 * exp(-pow((alt - 92.) / 3.5, 2.));
      vec3 b = vec3(1., .20, .03) * exp(-alt / 7.) * 1.5 + vec3(1., .50, .15) * exp(-pow((alt - 9.) / 11., 2.)) * 1.15 + vec3(.80, .62, .46) * exp(-pow((alt - 26.) / 15., 2.)) * .42 + vec3(.13, .36, .66) * exp(-pow((alt - 58.) / 38., 2.)) * .46;
      return c + b * dawn * (near * .62 + tight * 1.1);
    }
    void main(){
      vec2 n = vec2(uv.x * 2. - 1., 1. - uv.y * 2.); float asp = size.x / size.y;
      vec3 d = normalize(Z + X * n.x * tanF * asp + Y * n.y * tanF);
      float b = dot(C, d), rm = sqrt(max(0., dot(C, C) - b * b)), high = (length(C) - 1.) * 6371.;
      float ang = acos(clamp(dot(d, S), -1., 1.)), near = exp(-ang * ang * 2.1), tight = exp(-ang * ang * 22.);
      vec3 lit = texture(glow, vec2(uv.x, 1. - uv.y)).rgb, c; lit *= .60 / (1. + max(lit.r, lit.g) * 3.4);
      if (b < 0. && rm < 1.) {
        vec3 P = C + d * (-b - sqrt(1. - rm * rm)); float mu = -dot(P, d);
        vec2 ll = vec2(degrees(atan(P.y, P.x)), degrees(asin(clamp(P.z, -1., 1.)))); ll.x += ll.x < 0. ? 360. : 0.;
        float far = smoothstep(.0, .35, mu), dry = smoothstep(.25, .75, land(ll)), rough = noise(ll * 7.) * .55 + noise(ll * 17. + 5.) * .3 + .08;
        vec3 edge = rim(0., near, tight), sea = vec3(.0007, .0026, .0072) + rim(24., near, tight) * pow(1. - mu, 6.) * .22, soil = vec3(.0040, .0047, .0060) * (.35 + 1.35 * rough);
        c = mix(sea, soil, dry * .9);
        vec3 r = reflect(d, normalize(P + (vec3(noise(ll * 60.), noise(ll * 60. + 9.), noise(ll * 60. + 21.)) - .5) * .05)); c += vec3(1., .46, .16) * dawn * pow(max(dot(r, S), 0.), 26.) * .5 * (1. - dry);
        c += vec3(.9, .36, .14) * dawn * near * pow(1. - mu, 7.) * .30;
        // by day
        vec3 noon = mix(vec3(.17, .23, .29), mix(vec3(.24, .26, .27), vec3(.20, .24, .26), rough), dry); c = mix(c, noon * (.5 + mu * .7), day * .75);
        float veil = cloud(ll) * far; c = mix(c, vec3(.007, .012, .023) + vec3(.9, .42, .22) * dawn * near * (1. - mu) * .35 + vec3(.75) * day * .8, veil * .5);
        vec2 g = vec2(ll.x / 360. + .5, .5 - ll.y / 180.); float town = textureLod(world, g, 1.).g, wide = textureLod(world, g, 3.).g; vec2 e = ll * vec2(cos(radians(ll.y)), 1.) * 74., i = floor(e), o = vec2(hash(i + 1.7), hash(i + 8.3)) * .6 + .2; float grain = step(hash(i + 4.1), town * .62 * (1. - .55 * gold)) * dry * smoothstep(.28, .04, length(fract(e) - o)) * (.4 + .9 * hash(i + 6.6)), away = smoothstep(.05, .30, mu); c += (vec3(1., .62, .28) * mix(town * town * .05 * dry, grain * .40, away) + vec3(1., .50, .20) * wide * wide * .016) * (1. - day) * smoothstep(.01, .12, mu);
        c += lit * (1. + veil * .8);
        c = mix(c, edge * mix(1., .8, day), exp(-mu * mix(17., 8., day)));
      } else {
        float alt = b < 0. ? (rm - 1.) * 6371. : high + b * 900.; c = rim(alt, near, tight);
        c += lit * .5;
      }
      // the sun
      float disc = smoothstep(.0125, .0105, ang) * step(1., rm + step(0., b)); c += (vec3(1., .86, .62) * disc * 9. + vec3(1., .55, .22) * (exp(-ang * 13.) * 1.3 + exp(-ang * 4.) * .35)) * day;
      c *= mix(hush(n), 1., day); c *= 1. + day * 2.2;
      c = film(c);
      // and the page
      // the lens would draw the sun as an egg near the edge of the picture; here it stays round
      float ahead = dot(S, Z), ball = ahead > .05 ? length(vec2(dot(d, X), dot(d, Y)) / max(dot(d, Z), .05) - vec2(dot(S, X), dot(S, Y)) / ahead) * ahead : 9.;
      if (gold > .001) { float by = exp(-ang * ang * .8); vec3 warm = c * mix(vec3(.80, .74, .98), vec3(1.16, .84, .66), by) + vec3(.16, .055, .0) * exp(-ang * ang * 1.3) * day; if (!(b < 0. && rm < 1.)) { warm += vec3(1., .46, .16) * exp(-ang * 11.) * .55; warm = mix(min(warm, vec3(1., .82, .66)), vec3(1., .93, .80), smoothstep(.0365, .0305, ball)); } c = mix(c, warm, gold * smoothstep(.0, .5, day + dawn * .3)); }
      float w = smoothstep(0., 1., paper * 2.3 - ang * .75); c = mix(c, sheet_, w); if (gold > .5 && !(b < 0. && rm < 1.)) c = mix(c, vec3(1., .95, .87), smoothstep(.0365, .0305, ball) * .9);
      float a = 1. - smoothstep(0., 1., paper * 2.5 - 1.25 - ang * .22); color = vec4(c * a, a);
    }`);
  // Everything soft above is worked out at reduced size; stars and grain are added at full size.
  const finish = program(gl, COVER, `
    in vec2 uv; uniform sampler2D soft; out vec4 color; ${SPACE}
    void main(){
      vec4 c = texture(soft, vec2(uv.x, 1. - uv.y)); vec2 n = vec2(uv.x * 2. - 1., 1. - uv.y * 2.);
      vec3 d = normalize(Z + X * n.x * tanF * size.x / size.y + Y * n.y * tanF); float b = dot(C, d), rm = sqrt(max(0., dot(C, C) - b * b)), alt = b < 0. ? (rm - 1.) * 6371. : 200.;
      if (alt > 20. && day < 1.) {
        vec2 q = vec2(atan(d.y, d.x), asin(d.z)) * 150.; vec2 i = floor(q); vec2 o = vec2(hash(i + 11.), hash(i + 27.)) * .7 + .15; float px = 150. * tanF * 2. / size.y;
        c.rgb += vec3(.80, .88, 1.) * step(.955, hash(i + 3.7)) * pow(hash(i + 51.), 3.) * 1.1 * smoothstep(px * 1.6, 0., length((q - i - o) * vec2(cos(asin(d.z)), 1.))) * smoothstep(20., 90., alt) * (1. - day) * (1. - c.g) * c.a;
      }
      color = vec4(c.rgb + (hash(gl_FragCoord.xy + fract(time)) - .5) / 170. * c.a, c.a);
    }`);

  const TYPE = `
    layout(location=0) in vec3 pos; layout(location=1) in vec4 form; layout(location=2) in vec2 look;
    uniform float focal, boot, least, halo, leave; uniform vec3 from, core, ring; uniform float flash, tick, strong, even; out vec2 cell; flat out vec2 pick; out vec4 tint; out float fine; ${SPACE}
    void main(){
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5; float id = float(gl_InstanceID), r1 = hash(vec2(id * .0137, 4.1)), r2 = hash(vec2(9.7, id * .0211));
      vec3 E = normalize(vec3(-pos.y, pos.x, 0.)), N = cross(pos, E), along = E * form.x + N * form.y, up = normalize(cross(pos, along) + pos * .34), d = pos - C; float z = dot(d, Z);
      float seen = smoothstep(0., .0012, dot(pos, C) - 1.) * step(.0001, z) * (1. - day) * (1. - smoothstep(r1 * .6, r1 * .6 + .4, leave));
      float px = form.z / max(z, .0001) * focal, away = acos(clamp(dot(pos, core), -1., 1.)) * 6371., t0 = time * 1.7 + r2 * 9., spark = step(.9962, hash(vec2(id * .0173, floor(t0)))) * pow(1. - fract(t0), 2.), hi = spark;
      float k = max(1., least / px), em = form.z * k * (1. + hi * .22);
      // the lights come on from the middle of the city outwards
      float on = boot - min(acos(clamp(dot(pos, from), -1., 1.)) * 22., 1.5) - r1 * .5, lit = smoothstep(0., .22, on) * (1. + 1.6 * exp(-max(on, 0.) * 5.) * step(0., on));
      float wave = exp(-pow((away - flash * 130.) / 15., 2.)) * exp(-flash * .75) * 5. + exp(-away / 30.) * exp(-flash * 2.4) * 5., beat = exp(-pow((away - 4. - tick * 105.) / 7., 2.)) * (1. - tick) * smoothstep(0., .06, tick) * 2.1; wave *= strong; beat *= mix(.6, 1., strong);
      float mu = dot(pos, -normalize(d)), air = 1. - .82 * exp(-mu * 13.);
      vec2 ll = vec2(degrees(atan(pos.y, pos.x)), degrees(asin(pos.z))); ll.x += ll.x < 0. ? 360. : 0.;
      float dim = 1. - .72 * cloud(ll) * (1. - hi);
      vec3 warm = mix(vec3(1., .50, .17), vec3(1., .76, .46), smoothstep(.15, .85, r2 * .6 + form.w * .5)); warm = mix(warm, vec3(.74, .86, 1.), step(.90, r2) * .8);
      warm = mix(vec3(1., .42, .14), warm, air); warm = mix(warm, vec3(1., .97, .92), hi); warm = mix(warm, ring, clamp(beat * .55, 0., .85)); warm = mix(warm, vec3(1., .92, .76), clamp(wave * .3, 0., .8));
      float shimmer = 1. + .16 * sin(time * (1.2 + 3. * r1) + r2 * 40.) * (1. - hi);
      vec3 at = d + (along * corner.x + up * corner.y) * em * 1.19; vec4 clip = vec4(dot(at, X) / (tanF * size.x / size.y), dot(at, Y) / tanF, 0., dot(at, Z));
      float quiet = mix(hush(clip.xy / max(clip.w, .0001)), 1., day);
      float power = seen * lit * air * dim * shimmer * quiet * (form.w * 1.05 * even * (1. + wave + beat) + hi * 5.) / pow(k, 1.25);
      if (halo > .5) { float reach = max(px * 6., 11. * least), wide = reach / focal * z; power *= pow(px * 6. / reach, 1.5) * 1.25; vec4 mid = vec4(dot(d, X) / (tanF * size.x / size.y), dot(d, Y) / tanF, 0., z); clip = mid + vec4(corner.x * wide * 2. / (tanF * size.x / size.y), corner.y * wide * 2. / tanF, 0., 0.); }
      gl_Position = power < .0008 ? vec4(0., 0., 2., 1.) : clip; cell = vec2(corner.x + .5, .5 - corner.y); pick = look; fine = smoothstep(2.2, 5., px * k); tint = vec4(warm, power);
    }`;
  const TYPED = `
    uniform sampler2D sheet; uniform float cols, halo; in vec2 cell; flat in vec2 pick; in vec4 tint; in float fine; out vec4 color;
    void main(){
      vec2 q = cell - .5; float r = dot(q, q) * 4.;
      if (halo > .5) { color = vec4(tint.rgb * vec3(1., .82, .62) * tint.a * (exp(-r * 12.) * .020 + exp(-r * 3.) * .006) * smoothstep(1., .7, r), 1.); return; }
      float a = smoothstep(.14, .62, texture(sheet, (pick + mix(vec2(.02), vec2(.98), cell)) / cols).a); a = mix(smoothstep(.9, .1, r), a, fine);
      vec3 c = tint.rgb * tint.a * a * 1.5; color = vec4(pow(1. - exp(-c * 1.55), vec3(1. / 1.9)), 0.);
    }`, type = program(gl, TYPE, TYPED);

  /* ---- The chart. Every candle is one sentence: it opens at the running length of the
     sentences before it and closes at the running length with it. ---- */
  const CUBE = (() => { const q = (a, b, c, d) => [...a, ...b, ...c, ...c, ...b, ...d], x = 1, o = []; o.push(...q([-x, 0, 1], [x, 0, 1], [-x, 1, 1], [x, 1, 1]), ...q([x, 0, -1], [-x, 0, -1], [x, 1, -1], [-x, 1, -1]), ...q([1, 0, 1], [1, 0, -1], [1, 1, 1], [1, 1, -1]), ...q([-1, 0, -1], [-1, 0, 1], [-1, 1, -1], [-1, 1, 1]), ...q([-1, 1, 1], [1, 1, 1], [-1, 1, -1], [1, 1, -1])); return new Float32Array(o); })();
  const GAP = 8.4, TALL = [7, 74], PAPERS = [2, 0, 1, 3, 4, 5]; // the essays in the order they are charted
  const chartType = program(gl, `
    layout(location=0) in vec3 at; layout(location=1) in vec2 bar; layout(location=2) in vec2 look;
    uniform vec3 O, R; uniform float focal, grow, shift, all, slots, right, least, big, halo, chosen; out vec2 cell; flat out vec2 pick; out vec4 tint; out float fine; ${SPACE}
    void main(){
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5; float slot = mod(bar.x - shift, all);
      float g = clamp(grow * 2.4 - slot / slots * 1.4, 0., 1.); g = 1. - pow(1. - g, 3.); g *= smoothstep(slots, slots - 1.2, slot);
      float h = at.y * g + (slot > slots - 3. ? sin(time * 7. + bar.x) * .9 + sin(time * 11.) * .6 : 0.) * g;
      vec3 base = normalize(O + R * ((slot - slots) * ${GAP} + right + at.x) * big / 6371.), P = base * (1. + h * big / 6371.), d = P - C; float z = dot(d, Z);
      float px = at.z * big / 6371. / max(z, .0001) * focal, k = max(1., least / px), em = at.z * big / 6371. * k;
      vec3 q = d + (R * corner.x + base * corner.y) * em * 1.19; vec4 clip = vec4(dot(q, X) / (tanF * size.x / size.y), dot(q, Y) / tanF, 0., dot(q, Z));
      float quiet = hush(clip.xy / max(clip.w, .0001)), power = (slot < slots && z > 0. ? 1. : 0.) * g * quiet * smoothstep(0., 4., slot) * (1. - day) * (1. + 1.5 * smoothstep(slots - 2.2, slots - .6, slot)) * 1.05 * (chosen < 0. ? 1. : abs(bar.x - chosen) < .5 ? 2.2 : .42);
      if (halo > .5) { float reach = max(px * 6., 11. * least), wide = reach / focal * z; power *= pow(px * 6. / reach, 1.5) * 1.1; vec4 mid = vec4(dot(d, X) / (tanF * size.x / size.y), dot(d, Y) / tanF, 0., z); clip = mid + vec4(corner.x * wide * 2. / (tanF * size.x / size.y), corner.y * wide * 2. / tanF, 0., 0.); }
      gl_Position = power < .0008 ? vec4(0., 0., 2., 1.) : clip; cell = vec2(corner.x + .5, .5 - corner.y); pick = look; fine = smoothstep(2.2, 5., px * k);
      tint = vec4(bar.y > 0. ? vec3(1., .74, .40) : vec3(.36, .58, 1.), power);
    }`, TYPED);
  // every candle is built from characters: three abreast for the body, one for the wick
  function raise(list) {
    const at = [], bar = [], look = [];
    list.forEach((candle, i) => {
      if (!candle) return; const { dir, top, foot, high, low, text: words } = candle;
      const text = [...words].map((k) => set.id.get(k)).filter((g) => g !== undefined); if (!text.length) text.push(0); let n = 0;
      const put = (dx, h, em) => { const g = text[n++ % text.length]; at.push(dx, h, em); bar.push(i, dir); look.push(g % set.cols, Math.floor(g / set.cols)); };
      const rows = Math.max(1, Math.round((top - foot) / 1.95)); for (let k = 0; k < rows; k++) for (let c = -1; c <= 1; c++) put(c * 1.9, top - (k + .5) * (top - foot) / rows, 1.95);
      for (let h = top + .7; h < high; h += 1.0) put(0, h, 1.0); for (let h = foot - .7; h > low; h -= 1.0) put(0, h, 1.0);
    });
    const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = [buffer(gl, 0, 3, new Float32Array(at), { divisor: 1 }), buffer(gl, 1, 2, new Float32Array(bar), { divisor: 1 }), buffer(gl, 2, 2, new Float32Array(look), { divisor: 1 })]; gl.bindVertexArray(null);
    return { v, b, count: look.length / 2 };
  }
  function plot(english) {
    const list = PAPERS.flatMap((essay) => set.sentences.filter((s) => s.part === essay * 2 + (english ? 1 : 0))), long = list.map((s) => s.text.replace(/\s/g, "").length), many = list.length;
    const mean = long.map((_, i) => { let sum = 0; for (let k = 0; k < 5; k++) sum += long[(i - k + many) % many]; return sum / 5; }), rank = [...mean].sort((a, b) => a - b), lo = rank[Math.floor(many * .02)], hi = rank[Math.floor(many * .97)], y = (v) => mix(TALL[0], TALL[1], clamp((v - lo) / (hi - lo)));
    const way = list.map((sentence, i) => { const a = mean[(i - 1 + many) % many], b = mean[i], near = [-2, -1, 0, 1].map((d) => mean[(i + d + many) % many]), foot = y(Math.min(a, b)), top = Math.max(y(Math.max(a, b)), foot + 7.6); return { dir: b >= a ? 1 : -1, top, foot, high: clamp(y(Math.max(...near)), top + 2, top + 6), low: clamp(y(Math.min(...near)), foot - 6, foot - 2), sentence, text: sentence.text }; });
    const { v, b, count: marks } = raise(way);
    // the same prices once more, as a ring of towers round the whole Earth
    const count = 96, body = [], shape = []; for (let k = 0; k < count; k++) { const c = way[k % way.length], s = 1 / TALL[1]; body.push(k / count, (c.low - 9) * s, (c.high - c.low + 18) * s, .13); shape.push(c.dir > 0 ? 2 : 3, k); body.push(k / count, c.foot * s, (c.top - c.foot) * s, 1); shape.push(c.dir > 0 ? 0 : 1, k); }
    const r = gl.createVertexArray(); gl.bindVertexArray(r); b.push(buffer(gl, 0, 3, CUBE), buffer(gl, 1, 4, new Float32Array(body), { divisor: 1 }), buffer(gl, 2, 2, new Float32Array(shape), { divisor: 1 })); gl.bindVertexArray(null);
    return { v, r, b, way, count: marks, towers: count * 2 };
  }

  // the reader's own visit, as many candles as fit along the horizon
  const LEAD = 4, room = () => Math.floor(eye.half * (eye.tall ? 1.72 : 1.78) / GAP); let mine = null;
  function recall() {
    if (mine) { mine.b.forEach((x) => gl.deleteBuffer(x)); gl.deleteVertexArray(mine.v); mine = null; }
    const list = window.LiNomicsVisit?.candles(room()) || []; if (!list.length) return;
    const lo = Math.min(...list.map((c) => c.low)), hi = Math.max(lo + .8, ...list.map((c) => c.high)), peak = mix(26, eye.tall ? 54 : 66, clamp(list.length / 22)), y = (v) => mix(10, peak, (v - lo) / (hi - lo));
    const way = list.map((c) => { const foot = y(Math.min(c.open, c.close)), top = Math.max(y(Math.max(c.open, c.close)), foot + 3.8); return { dir: c.close >= c.open ? 1 : -1, foot, top, high: Math.max(y(c.high), top + 2), low: Math.min(y(c.low), foot - 2), text: c.name || "LiNomics", c }; });
    const ahead = Array.from({ length: LEAD }, () => null); mine = { ...raise([...ahead, ...way]), way, at: clock };
  }

  /* ---- From space ---- */
  const weather = program(gl, COVER, `in vec2 uv; out vec4 color; float h3(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); } float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
        float f3(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 7; i++) { s += a * n3(p); p = p.yzx * 2.03 + 11.7; a *= .52; } return s; }
        void main(){ float a = (uv.x - .5) * 6.2831853, b = (.5 - uv.y) * 3.14159265; vec3 p = vec3(sin(a) * cos(b), sin(b), cos(a) * cos(b)); vec3 w = vec3(f3(p * 2.1 + 3.), f3(p * 2.1 + 17.), f3(p * 2.1 + 31.)) - .5; float belt = .06 * cos(b * 6.) ; float d = f3(p * vec3(2.6, 4.2, 2.6) + w * 3.4); float fine = f3(p * 15. + w * 6.); d = smoothstep(.46, .80, d + belt + (fine - .5) * .28);
          color = vec4(d, f3(p * 42.), f3(p * 9. + 5.), 1.); }`);
  // The camera looks along -z at a ball of radius one.
  const globe = program(gl, COVER, `in vec2 uv; out vec4 color; uniform sampler2D map, weather; uniform vec2 tan_, shift, face; uniform float dist, roll, rise, time, size; uniform vec2 toward; ${NOISE}
        vec4 pick(sampler2D t, vec3 n, float lod){ return textureLod(t, vec2(atan(n.x, n.z) / 6.2831853 + .5, .5 - asin(clamp(n.y, -1., 1.)) / 3.14159265), lod); }
        vec3 earth(vec3 n){ float c = cos(roll), s = sin(roll); n = vec3(n.x * c + n.y * s, n.y * c - n.x * s, n.z); c = cos(face.y); s = sin(face.y); n = vec3(n.x, n.y * c + n.z * s, n.z * c - n.y * s); c = cos(face.x); s = sin(face.x); return vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s); }
        void main(){
          vec2 n2 = (vec2(uv.x, 1. - uv.y) * 2. - 1. - shift) * tan_; vec3 d = normalize(vec3(n2, -1.)), eye = vec3(0., 0., dist); float limb = asin(1. / dist), th = limb + rise; vec3 S = vec3(sin(th) * toward, -cos(th)), L = normalize(S + vec3(0., 0., .52));
          float b = dot(eye, d), near = dist * dist - b * b, q = 1. - near; vec3 c = vec3(0.); vec3 side = eye - d * b; side /= max(length(side), 1e-5); float to = dot(side.xy, toward); // how far round towards the sun
          float glow = .035 + .965 * pow(clamp(to * .5 + .5, 0., 1.), 4.2), hot = pow(clamp(to, 0., 1.), 14.), out_ = smoothstep(-.03, .03, rise);
          if (q > 0. && b < 0.) {
            vec3 n = eye + d * (-b - sqrt(q)), e = earth(n); float facing = max(dot(n, -d), 0.), t = -b - sqrt(q), lod = log2(max(t * tan_.y * 2. / size / max(facing, .25) * 4096. / 6.2832, .5));
            vec4 w0 = pick(weather, e, max(lod - 1., 0.)); vec3 bend = normalize(e + (vec3(w0.g, w0.b, w0.g * .6 + w0.b * .4) - .5) * .034); vec4 m = pick(map, bend, max(lod - .3, 0.)); float ground = smoothstep(.35, .65, m.r), cloud = w0.r;
            float g0 = pick(map, e, max(lod - .4, 0.)).g, g2 = pick(map, e, lod + 2.2).g, g4 = pick(map, e, lod + 4.).g;
            float sun = dot(n, L), dayl = smoothstep(-.02, .34, sun), dusk = exp(-pow((sun - .02) / .085, 2.));
            vec3 sea = vec3(.0009, .0034, .0100), soil = vec3(.0058, .0088, .0135) * (.30 + 1.5 * w0.b * w0.g * 1.6); c = mix(sea, soil, ground); c += vec3(.004, .014, .040) * pow(1. - facing, 2.4) * (.35 + glow * 1.6); c = mix(c, vec3(.017, .023, .036) * (.55 + glow * 1.5), cloud * .70);
            float fleck = noise(e.xy * 620. + e.z * 410.); vec3 lamps = vec3(1., .68, .33) * g0 * (.35 + g0) * 3.2 + vec3(1., .54, .19) * g2 * (.18 + 1.25 * fleck * fleck) * 1.1 + vec3(1., .40, .11) * g4 * .34; lamps *= .9 + .2 * noise(e.xy * 900. + time * 1.4); c += lamps * (1. - cloud * .72) * (1. - dayl) * 1.25 * mix(.035, 1., smoothstep(.0, 1.4, dist - 1.));
            vec3 morning = mix(mix(vec3(.018, .070, .16), vec3(.13, .14, .075) * (.6 + .9 * w0.b), ground), vec3(.82, .86, .92), cloud * .92); float spec = pow(max(dot(reflect(d, n), L), 0.), 26.) * (1. - ground) * (1. - cloud);
            c = mix(c, morning * (sun * 2.4 + .05) + vec3(1., .72, .42) * spec * 1.2, dayl * .9); c += vec3(1., .36, .10) * dusk * (.10 + cloud * .55) * glow * .75 * smoothstep(.1, 1.3, dist - 1.);
            float air = pow(1. - facing, 5.); c += (vec3(.09, .34, 1.) * (.03 + 1.25 * glow) + vec3(1., .62, .34) * hot * 2.6) * air * (.30 + .8 * out_ * hot + .55 * glow);
          } else {
            float h = sqrt(max(near, 0.)) - 1.; vec3 thin = vec3(.17, .50, 1.) * exp(-h * 150.) * 1.7 + vec3(.05, .19, .60) * exp(-h * 38.) * .34; c = thin * (.035 + 1.15 * glow) + (vec3(1., .74, .46) * exp(-h * 120.) * 4.4 + vec3(1., .40, .15) * exp(-h * 34.) * .42) * hot * (.35 + out_);
            vec2 g = n2 / tan_.y * 95., i = floor(g); float s = hash(i), tw = .75 + .25 * sin(time * (1. + 3. * s) + s * 60.); vec2 o = vec2(hash(i + 3.1), hash(i + 7.7)) * .6 + .2; float mag = pow(hash(i + 13.7), 5.); c += mix(vec3(.72, .84, 1.), vec3(1., .86, .70), hash(i + 5.5)) * step(.925, s) * smoothstep(.05 + .11 * mag, 0., length(fract(g) - o)) * (.22 + 1.6 * mag) * tw * smoothstep(.0, .05, h);
            vec2 v = n2 / tan_.y; float band = exp(-pow((v.y - v.x * .55 - .35 + .1 * fbm(v * 2.)) / .42, 2.)); c += vec3(.0052, .0062, .0098) * band * (.3 + 1.6 * fbm(v * 5. + 4.)) * smoothstep(0., .08, h);
            float a = acos(clamp(dot(d, S), -1., 1.)); c += vec3(1., .95, .86) * 46. * smoothstep(.0125, .0095, a);
          }
          // the glare is in the lens, so it lies over the ball as well
          vec2 v = n2 - S.xy / -S.z; float r = length(v), an = atan(v.y, v.x), v0 = smoothstep(-.020, .012, rise); float rays = pow(abs(cos(an * 4. + .4)), 60.) + .6 * pow(abs(cos(an * 7. + 1.1)), 90.);
          c += v0 * (vec3(1., .90, .74) * (exp(-r * 70.) * 5.5 + exp(-r * 19.) * .30) + vec3(1., .56, .30) * exp(-r * 7.) * .035 + vec3(1., .84, .64) * rays * exp(-r * 21.) * .62 + vec3(.55, .74, 1.) * exp(-abs(v.y) * 520.) * exp(-abs(v.x) * 7.) * .26);
          color = vec4(clamp(c, 0., 60.), 1.); if (!(c.r + c.g + c.b < 1e4)) color.rgb = vec3(0.); }`);
  const RING = 1.44, hoop = program(gl, `
    layout(location=0) in vec3 cube; layout(location=1) in vec4 at; layout(location=2) in vec2 kind; uniform vec2 tan_, shift; uniform float dist, spin, there; out vec2 w; out vec3 p; out float side; flat out vec4 b;
    void main(){ float a = (at.x + spin) * 6.2831853, half_ = 3.14159 * ${RING} / 96. * .56 * at.w, tall = max(at.z, .03) * .40; vec3 n = normalize(vec3(.20, 1., .40)), e = normalize(cross(n, vec3(0., 0., 1.))), f = cross(e, n), out_ = e * cos(a) + f * sin(a), along = f * cos(a) - e * sin(a);
      p = out_ * (${RING} + cube.z * half_ * .5) - along * cube.x * half_ + n * (at.y * .40 - .20 + cube.y * tall); int face = gl_VertexID / 6; side = face < 2 ? 0. : face == 4 ? 2. : 1.; w = vec2(cube.x * half_, cube.y * tall); b = vec4(kind.x, tall, half_, kind.y);
      vec3 d = p - vec3(0., 0., dist); float z = -d.z; gl_Position = z < .05 ? vec4(2., 2., 2., 1.) : vec4(d.x / tan_.x + shift.x * z, d.y / tan_.y + shift.y * z, 0., z); }`,
    `in vec2 w; in vec3 p; in float side; flat in vec4 b; out vec4 color; uniform float dist, there, time; uniform vec2 px; uniform vec3 keep; ${NOISE}
    void main(){ vec3 eye = vec3(0., 0., dist), d = p - eye; float far = length(d); d /= far; float k = dot(eye, d), q = 1. - (dist * dist - k * k); if (q > 0. && -k - sqrt(q) < far && k < 0.) discard; // behind the Earth
      vec3 tone = mod(b.x, 2.) < .5 ? vec3(1., .66, .27) : vec3(.36, .62, 1.), c; if (b.x > 1.5) c = tone * .8; else { vec2 cell = vec2(b.z / 3.5, b.z / 3.5 * 1.25), g = w / cell + 40.5, i = floor(g), f = fract(g), px = fwidth(g); float blur = clamp(max(px.x, px.y) * 1.2 - .4, 0., 1.), win = step(.14, f.x) * step(f.x, .88) * step(.16, f.y) * step(f.y, .86) * (.45 + .75 * hash(i * 1.3 + b.w)); win *= .8 + .2 * sin(time * 2. + hash(i + b.w) * 40.); c = tone * mix(win, .55, blur) * 1.15 + tone * .06; if (side > .5) c *= .55; }
      c *= mix(.34, 1.15, smoothstep(-1.2, 1.3, p.z)); vec2 q2 = gl_FragCoord.xy * px - keep.xy; float show = there * mix(1., smoothstep(-.04, .10, max(q2.x, q2.y)), keep.z); color = vec4(c * show, show); }`);
  const shrink = program(gl, COVER, `in vec2 uv; out vec4 color; uniform sampler2D scene; uniform vec2 px;
        vec3 tent(float l){ vec2 e = px * exp2(l); vec2 p = vec2(uv.x, 1. - uv.y); vec3 s = textureLod(scene, p, l).rgb * 4.; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708; vec2 d = vec2(cos(a), sin(a)); s += textureLod(scene, p + d * e, l).rgb * 2. + textureLod(scene, p + vec2(d.x - d.y, d.x + d.y) * e, l).rgb; } return s / 16.; }
        void main(){ color = vec4(tent(2.) * .16 + tent(3.) * .18 + tent(4.) * .18 + tent(5.) * .16 + tent(6.) * .14, 1.); }`);
  const show = program(gl, COVER, `in vec2 uv; out vec4 color; uniform sampler2D scene, bloom; uniform vec2 size, aim; uniform float time, dim, rush, tall; ${NOISE}
    void main(){ vec2 at = vec2(uv.x, 1. - uv.y); vec3 c = texture(scene, at).rgb;
      if (rush > .002) { vec3 sum = vec3(0.); float all = 0., j = hash(gl_FragCoord.xy + fract(time) * 31.); for (int i = 0; i < 14; i++) { float k = (float(i) + j) / 14., w = 1. - k * .6; vec2 o = mix(at, aim, k * rush); sum += vec3(textureLod(scene, mix(o, aim, -.012 * rush), 0.).r, textureLod(scene, o, 0.).g, textureLod(scene, mix(o, aim, .012 * rush), 0.).b) * w; all += w; } c = mix(c, sum / all, min(1., rush * 12.)); }
      c += texture(bloom, at).rgb * .85; float corner = tall > .5 ? smoothstep(.42, .70, uv.y) : smoothstep(1.05, .18, length((uv - vec2(.0, .92)) * vec2(1.15, 1.35))); c *= 1. - dim * corner * .86; c *= 1. - mix(.62, .90, tall) * smoothstep(.15 + .03 * tall, .02 + .05 * tall, uv.y); c *= 1. - .35 * pow(length((uv - .5) * vec2(1.1, 1.)), 3.);
      c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c += (hash(gl_FragCoord.xy + fract(time) * 60.) - .5) / 170.; color = vec4(c, 1.); }`);
  // the clouds the camera falls through, lit from below
  const veil = program(gl, COVER, `in vec2 uv; out vec4 color; uniform vec2 size; uniform float much, fall; ${NOISE}
    void main(){ vec2 p = (uv - .5) * vec2(size.x / size.y, 1.); float r = length(p), f1 = fbm(p * 3.2 * fall + 9.), f2 = fbm(p * 7. * fall * fall + f1 * 2.3 + 31.), k = f1 * .6 + f2 * .4, a = smoothstep(1.02 - much * 1.15, 1.30 - much, k + .25 + r * .25 * (1. - much));
      vec3 c = mix(vec3(.012, .020, .040), vec3(.16, .115, .085), smoothstep(.32, .76, k) * exp(-r * 1.3)) + vec3(.014, .028, .058) * k; c = pow((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), vec3(1. / 2.2)); color = vec4(c * a, a); }`);
  // points of light on their way: out of the city into the name, and from there into the introduction
  const dust = program(gl, `layout(location=0) in vec4 from; layout(location=1) in vec4 to; uniform vec4 screen; uniform vec2 a0, b0; uniform float fly, dpr, inked, dot_; out vec4 c;
    void main(){ vec2 a = from.xy + a0, b = to.xy + b0; float t = clamp(fly * 1.55 - to.z * .55, 0., 1.), e = t * t * t * (t * (t * 6. - 15.) + 10.), s = from.z * 6.2832; vec2 p = mix(a, b, e), way = b - a; p += vec2(-way.y, way.x) * (from.z - .5) * .30 * sin(e * 3.1416) + vec2(cos(s), sin(s * 1.7)) * sin(e * 3.1416) * 24.;
      gl_Position = vec4(p.x / screen.x * 2. - 1., 1. - p.y / screen.y * 2., 0., 1.); float land = smoothstep(.93, 1., e); vec3 gold = mix(vec3(1., .74, .38), vec3(1., .94, .82), from.z), cream = vec3(.925, .918, .894);
      gl_PointSize = mix(1.7 + .9 * sin(e * 3.1416), dot_, max(land, inked * smoothstep(.06, .0, e))) * dpr; vec3 tone = inked > .5 ? mix(mix(cream, vec3(.70, .43, .13), smoothstep(.05, .4, e)), vec3(.165, .157, .161), land) : mix(gold, cream, land); c = vec4(tone, inked > .5 ? 1. : smoothstep(0., .08, t)); }`,
    "in vec4 c; out vec4 color; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float a = smoothstep(1., .45, length(q)) * c.a; color = vec4(c.rgb * a, a); }");

  /* ---- Flight ---- */
  let W = 0, H = 0, dpr = 1, set = null, art = null, vao = null, blank = null, glow = null, soft = null, scene = null, small = null, charted = null, trail = null, frame = 0, last = null, clock = 0, film = 0, held = false, hurry = 0, landed = false, named = 0, calmly = 0, beside = 0, eye = null, brink = .6, west = 0, again = 0, waiting = false, arrived = 0, quality = 1, strain = 0, tape = 0, pace = 1, chosen = -1, asked = 0;
  const pointer = { x: 0, y: 0, seen: 0, mx: 0, my: 0 }, note = Object.assign(document.createElement("a"), { className: "night-read" }); note.tabIndex = -1; note.setAttribute("aria-hidden", "true"); section.append(note);
  // essays.js keeps its own order, so an essay is found by its address
  const PAGES = ["nvidia-ai-economics", "pop-mart", "circle-stablecoin", "prada-versace", "mixue-ipo", "daves-hot-chicken"], page = (i) => { const link = document.querySelector(`.work-title a[href*="${PAGES[i]}"]`); return { link }; };
  // where the n-th candle stands on the screen: its foot, its top and how wide one place is
  const stands = (n, c, run, right, slots) => { const at = unit(add(eye.O, 1, eye.R, ((n - run - slots) * GAP + right) * eye.big / KM)), a = project(at), b = project(at.map((v) => v * (1 + c.high * eye.big / KM))); return a && b ? { a, b, half: GAP * eye.big / KM * W / 2 / (Math.hypot(...at.map((v, k) => v - eye.C[k])) * eye.tanF * eye.asp) * .55 } : null; };
  // which candle the pointer is on; `item(n)` gives the n-th one
  function under(run, right, slots, item) {
    if (!pointer.seen) return null;
    for (let slot = slots - 1; slot > 0; slot--) { const n = Math.ceil(run) + slot - 1, c = item(n); if (!c) continue; const s = stands(n, c, run, right, slots); if (s && Math.abs((s.a[0] + s.b[0]) / 2 - pointer.x) < s.half && pointer.y > s.b[1] - 10 && pointer.y < s.a[1] + 6) return { n, c, spot: s.b }; }
    return null;
  }
  const say = (el, home, text, from) => { el.textContent = text; const cite = document.createElement("cite"); cite.textContent = from; el.append(cite); }, put = (el, home, spot) => { const w = el.offsetWidth, box = home.getBoundingClientRect(); el.style.transform = `translate(${(clamp(spot[0] - 14, 16, W - w - 16) - box.left).toFixed(1)}px, ${(spot[1] - box.top - 12).toFixed(1)}px) translateY(-100%)`; };
  const short = (text, limit) => text.length <= limit ? text : (Materials.chinese() ? text.slice(0, limit).replace(/[，、；：\s]+$/, "") : text.slice(0, limit).replace(/\s+\S*$/, "")) + "…";
  function read(run, right, slots, open) {
    const many = charted.way.length, turn = (n) => ((n % many) + many) % many; if (pointer.seen && clock > asked && asked) pointer.seen = asked = 0;
    const found = open ? under(run, right, slots, (n) => charted.way[turn(n)]) : null, hit = found ? turn(found.n) : -1;
    if (hit !== chosen) { chosen = hit; section.style.cursor = hit < 0 ? "" : "pointer"; note.classList.toggle("is-open", hit >= 0); if (hit >= 0) { const s = found.c.sentence, link = page(s.essay).link; note.href = link?.href || "blogs.html"; say(note, section, short(s.text, Materials.chinese() ? 54 : 120), (link?.textContent || "").replace(/\u200b/g, "")); } }
    if (found) put(note, section, found.spot);
  }
  // the sign of the blog is built from the candles that are over the city at that moment (sign.js)
  const signLink = section.querySelector(".night-sign"), sign = signLink && window.LiNomicsSign?.(section, signLink); let space0 = true;
  const overhead = (run, right, slots) => { const many = charted.way.length, out = []; for (let slot = slots - 1; slot > 0; slot--) { const n = Math.ceil(run) + slot - 1, c = charted.way[((n % many) + many) % many], s = stands(n, c, run, right, slots); if (s && s.b[0] > -10 && s.b[0] < W + 10) out.push({ c, ...s }); } return out.sort((a, z) => a.a[0] - z.a[0]); };

  /* The way down. The last character of the name, 然, stands on four dots. They let go one after another,
     fall, and land as four characters: 往下是我, what is below is me. Then they grow back. */
  const downLink = section.querySelector(".night-down"), downMarks = [...(downLink?.querySelectorAll("i") || [])]; let pourAt = 0, pourEnd = 0, poured = [], feet = null; if (!reduce.matches) downLink?.classList.add("is-empty");
  function findFeet() {
    const node = title.firstChild, text = node?.textContent || "", style = getComputedStyle(title), key = text + style.fontSize, at = text.indexOf("然"); if (feet?.key === key) return feet;
    const spot = (i) => { const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + 1); return r.getBoundingClientRect(); }, home = title.getBoundingClientRect(), k = 3; feet = { key, list: [], hide: null };
    if (at >= 0) {
      const b = spot(at), c = document.createElement("canvas"), w = c.width = Math.ceil(b.width * k), h = c.height = Math.ceil(b.height * k), pen = c.getContext("2d", { willReadFrequently: true }); pen.scale(k, k); pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`; pen.fillText("然", 0, pen.measureText("然").fontBoundingBoxAscent);
      const d = pen.getImageData(0, 0, w, h).data, on = (i) => d[i * 4 + 3] > 30, parts = (from) => { const seen = new Uint8Array(w * h), out = []; for (let i = from * w; i < w * h; i++) { if (seen[i] || !on(i)) continue; const all = [i], p = { x0: w, x1: 0, y0: h, y1: 0, all }; seen[i] = 1; for (let q = 0; q < all.length; q++) { const u = all[q], x = u % w, y = u / w | 0; p.x0 = Math.min(p.x0, x); p.x1 = Math.max(p.x1, x); p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y); for (const [e, f] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (e >= 0 && e < w && f >= from && f < h) { const n = f * w + e; if (!seen[n] && on(n)) { seen[n] = 1; all.push(n); } } } out.push(p); } return out; };
      // whatever stands free at the foot shows where the row of dots begins; below that line even a dot that touches the strokes above is its own
      const whole = parts(0), low = Math.max(...whole.map((p) => p.y1)), high = Math.min(...whole.map((p) => p.y0)), free = whole.filter((p) => p.y0 > mix(high, low, .62)), row = free.length ? Math.min(...free.map((p) => p.y0)) : h, dots = row < h ? parts(row).sort((a, z) => z.all.length - a.all.length).slice(0, 4).sort((a, z) => a.x0 - z.x0) : [];
      if (dots.length === 4 && dots.every((p) => p.y1 - p.y0 > (low - high) * .10)) {
        for (const p of dots) { const art = document.createElement("canvas"); art.width = p.x1 - p.x0 + 1; art.height = p.y1 - p.y0 + 1; const q = art.getContext("2d"), m = q.createImageData(art.width, art.height); for (const u of p.all) { const n = ((u / w | 0) - p.y0) * art.width + u % w - p.x0; m.data.set([255, 240, 214, d[u * 4 + 3]], n * 4); } q.putImageData(m, 0, 0); feet.list.push({ x: b.left - home.left + p.x0 / k, y: b.top - home.top + p.y0 / k, w: art.width / k, h: art.height / k, art }); }
        const left = b.left - home.left, top = b.top - home.top + row / k, cuts = [left, ...[0, 1, 2].map((i) => left + (dots[i].x1 + dots[i + 1].x0) / 2 / k), home.width], g = (a) => `linear-gradient(rgb(0 0 0 / ${a}) 0 0)`;
        feet.hide = [`${g(1)} 0 0 / 100% ${top.toFixed(1)}px no-repeat`, `${g(1)} 0 0 / ${left.toFixed(1)}px 100% no-repeat`, ...[0, 1, 2, 3].map((i) => `${g(`var(--dot-${i})`)} ${cuts[i].toFixed(1)}px ${top.toFixed(1)}px / ${(cuts[i + 1] - cuts[i]).toFixed(1)}px 100% no-repeat`)].join(", ");
      }
    }
    if (feet.list.length < 4) { feet.list = []; const letters = [...text].map((c, i) => [c, i]).filter(([c]) => c.trim()); for (let i = 0; i < 4; i++) { const b = spot(letters[Math.round((i + .5) / 4 * letters.length - .5)][1]), s = Math.max(5, b.height * .07), art = document.createElement("canvas"); art.width = art.height = Math.ceil(s * k); const q = art.getContext("2d"); q.fillStyle = "#fff0d6"; q.arc(art.width / 2, art.width / 2, art.width / 2, 0, 7); q.fill(); feet.list.push({ x: b.left - home.left + b.width / 2 - s / 2, y: b.bottom - home.top - b.height * .24, w: s, h: s, art }); } }
    return feet;
  }
  const settleDown = () => { poured.forEach((a) => a.cancel()); poured = []; section.querySelectorAll(".night-drop").forEach((e) => e.remove()); title.style.mask = ""; };
  function pour(on, quiet) {
    if (!downLink) return; downLink.classList.toggle("is-on", on || quiet); if (quiet) return;
    if (!on) { if (poured.length) settleDown(); if (space0) downLink.classList.add("is-empty"); pourAt = clock + (downLink.classList.contains("is-empty") ? 0 : 5); return; }
    if (clock < pourAt) return; settleDown(); pourAt = clock + 19; pourEnd = clock + 3.4;
    const { list, hide } = findFeet(), home = title.getBoundingClientRect(), box = section.getBoundingClientRect(), full = !downLink.classList.contains("is-empty"), lead = full ? 750 : 0, HANG = 260, FALL = 920, STEP = 230, places = downMarks.map((m) => m.getBoundingClientRect()), run = (e, frames, o) => { const a = e.animate(frames, { fill: "both", ...o }); poured.push(a); return a; };
    if (hide) { title.style.mask = hide; title.style.webkitMask = hide; }
    downMarks.forEach((m, i) => {
      const s = list[i], r = places[i], lands = lead + i * STEP + HANG + FALL, x0 = home.left + s.x + s.w / 2, y0 = home.top + s.y + s.h / 2, dx = r.left + r.width / 2 - x0, dy = r.top + r.height / 2 - y0, total = HANG + FALL;
      // the old word leaves through the bottom of the screen, last character first
      if (full) run(m, [{ transform: "none", opacity: 1 }, { opacity: 1, offset: .6 }, { transform: `translateY(${H - r.top}px)`, opacity: 0 }], { duration: 520, delay: (3 - i) * 70, easing: "cubic-bezier(.6,0,.9,.5)" });
      const path = Array.from({ length: 15 }, (_, n) => { const t = n / 14, fast = Math.min(1, t * 1.6), vy = dy * (2.6 * t - .3), lean = Math.atan2(-dx, Math.max(40, vy)) * fast; return { transform: `translate(${(dx * t).toFixed(1)}px, ${(dy * (1.3 * t * t - .3 * t)).toFixed(1)}px) rotate(${lean.toFixed(3)}rad) scale(${(1 - .28 * fast).toFixed(2)}, ${(1 + .75 * fast).toFixed(2)})`, offset: (HANG + FALL * t) / total }; });
      for (let g = 0; g < 5; g++) {
        const e = document.createElement("span"); e.className = "night-drop"; e.style.cssText = `left:${x0 - s.w / 2 - box.left}px;top:${y0 - s.h / 2 - box.top}px;width:${s.w}px;height:${s.h}px`; const c = document.createElement("canvas"); c.width = s.art.width; c.height = s.art.height; c.getContext("2d").drawImage(s.art, 0, 0); e.append(c); section.append(e);
        const seen = [1, .42, .28, .17, .09][g], frames = [{ transform: "none", opacity: g ? 0 : hide ? 1 : 0, offset: 0 }, { transform: "translateY(3px) scale(1.08, 1.22)", opacity: g ? 0 : 1, offset: HANG * .8 / total }, ...path.map((p, n) => ({ ...p, opacity: n ? seen : g ? 0 : 1 }))];
        run(e, frames, { duration: total, delay: lead + i * STEP + g * 26 }).onfinish = () => e.remove();
      }
      if (hide) run(title, [{ [`--dot-${i}`]: 0, offset: 0 }, { [`--dot-${i}`]: 0, offset: .72 }, { [`--dot-${i}`]: 1, offset: 1 }], { duration: total + 1500, delay: lead + i * STEP, fill: "none" });
      run(m, [{ opacity: 0, transform: "translateY(-.5em) scale(.35)", color: "#ffd9a0", textShadow: "0 0 1.6rem #ffbe63" }, { opacity: 1, transform: "translateY(.12em) scale(1.22)", color: "#fff1d2", textShadow: "0 0 1.8rem #ffbe63", offset: .3 }, { opacity: 1, transform: "none", color: "#fff6e8", textShadow: "0 0 .8rem rgba(3,7,15,.9)" }], { duration: 800, delay: lands - 40, easing: "ease-out" });
    });
    downLink.classList.remove("is-empty");
  }
  // touching the name shakes the dots loose; a click, on it or on the word, goes there without haste
  let gliding = 0, guide = 0, met = window.scrollY > 40 || !!location.hash, wheeled = 0, hush = 0, finger = null; const goal = document.querySelector("#author"), stopGlide = () => { cancelAnimationFrame(gliding); gliding = guide = 0; };
  function glide(time = 2300, then) {
    stopGlide(); met = true; const from = window.scrollY, to = goal.getBoundingClientRect().top + from - parseFloat(getComputedStyle(goal).scrollMarginTop || 0), began = performance.now();
    const go = (now) => { const t = clamp((now - began) / time), k = t * t * t * (t * (t * 6 - 15) + 10); window.scrollTo({ top: mix(from, to, k), behavior: "instant" }); if (t < 1) gliding = requestAnimationFrame(go); else { gliding = 0; then?.(); } }; gliding = requestAnimationFrame(go);
  }
  const visit = (e) => { if (!goal || reduce.matches || e.detail === 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); glide(); };
  downLink?.addEventListener("click", visit); title.addEventListener("click", visit); title.addEventListener("pointerenter", () => { if (clock > pourEnd) pourAt = Math.min(pourAt, clock); });
  /* Whoever comes in meets him first. The first movement down, however small or hard, carries the page
     to the introduction and stops there, once. Going back up lets go of it at any time. */
  const first = (e) => !met && goal && !reduce.matches && !e.target.closest?.(".site-header") && window.scrollY < H * .5, begin = () => { glide(2100, () => { guide = 2; hush = performance.now() + 900; }); guide = 1; };
  const free = () => { if (!met || guide) return; window.removeEventListener("wheel", wheel); window.removeEventListener("touchmove", drag); window.addEventListener("wheel", stopGlide, { passive: true }); };
  function wheel(e) {
    if (e.ctrlKey) return; const now = performance.now(), gap = e.timeStamp - wheeled; wheeled = e.timeStamp;
    if (guide === 1) { if (e.deltaY < -6) stopGlide(); else e.preventDefault(); return; }
    if (guide === 2) { if (gap < 180 && now < hush && e.deltaY > 0) { e.preventDefault(); return; } guide = 0; }
    if (e.deltaY > 0 && first(e)) { e.preventDefault(); begin(); return; } stopGlide(); free();
  }
  function drag(e) {
    if (e.touches.length !== 1 || finger === null) return; const up = finger - e.touches[0].clientY;
    if (guide === 1) { if (up < -24) stopGlide(); else if (e.cancelable) e.preventDefault(); return; }
    if (up > 2 && e.cancelable && first(e)) { e.preventDefault(); begin(); }
  }
  window.addEventListener("wheel", wheel, { passive: false }); window.addEventListener("touchmove", drag, { passive: false });
  window.addEventListener("touchstart", (e) => { finger = e.touches[0].clientY; if (guide !== 1) { stopGlide(); free(); } }, { passive: true });
  window.addEventListener("keydown", (e) => { const down = e.key === "ArrowDown" || e.key === "PageDown" || e.key === " " && !e.shiftKey; if (down && guide === 1) { e.preventDefault(); return; } if (down && first(e) && (e.target === document.body || e.target === root)) { e.preventDefault(); begin(); return; } stopGlide(); });
  // the last screen's chart remembers where the reader was
  const finale = document.querySelector(".close"), stage = finale?.querySelector(".close-stage"), memo = Object.assign(document.createElement("p"), { className: "night-read" }); memo.setAttribute("aria-hidden", "true"); stage?.append(memo); let recalled = -1;
  function remember(right, slots, open) {
    if (pointer.seen && clock > asked && asked) pointer.seen = asked = 0; const found = open && mine ? under(0, right, slots, (n) => mine.way[n - LEAD]) : null, hit = found ? found.n - LEAD : -1;
    if (hit !== recalled) { recalled = hit; stage.style.cursor = hit < 0 ? "" : "pointer"; memo.classList.toggle("is-open", hit >= 0); if (hit >= 0) { const zh = Materials.chinese(), t = Math.round(found.c.c.at), m = Math.floor(t / 60), s = t % 60; say(memo, stage, found.c.c.name, zh ? `${m ? `${m} 分 ` : ""}${s} 秒的时候，点一下回去` : `${m ? `${m} min ` : ""}${s} s in. Click to go back.`); } }
    if (found) put(memo, stage, [found.spot[0], found.spot[1] - 16]);
  }
  const ease = (t) => t < .5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2, DAWN = [.05, .30, 1], WEST = -72;
  const place = () => film < GO1 ? 0 : film < AT1 ? ease((film - GO1) / (AT1 - GO1)) : film < GO2 ? 1 : film < AT2 ? 1 + ease((film - GO2) / (AT2 - GO2)) : 2;
  const height = () => reduce.matches ? 0 : film < UP ? (1 - clamp((film - CUT) / 3.2)) ** 3 : clamp((film - UP) / (OUT - UP)) ** 2.2;

  function pose(q) {
    const tall = W < H * .9, tanF = tall ? .62 : .50, asp = W / H, horizon = tall ? .17 : H < 520 ? .33 : W < 1000 ? .22 : .235, i = Math.min(1, Math.floor(q)), t = q - i, a = STOPS[i], b = west > 0 ? { ...STOPS[i + 1], az: mix(STOPS[i + 1].az, WEST, west) } : STOPS[i + 1];
    // on short upright screens the city moves back so that it stays above the words
    const further = tall ? 1 + clamp((.56 - brink) * 3.4, 0, .6) : 1, ga = stand(a, further), gb = stand(b, further), arc = Math.acos(clamp(dot(ga, gb), -1, 1)), up = unit(slerp(ga, gb, t)), rise = Math.sin(Math.PI * t), lift = height(), sea = west * (1 - clamp(lift * 4));
    const alt = mix(a.alt, b.alt, t) + rise * rise * arc * 620 + Math.sin(clock * .23) * 5 + lift * 1500, aim = Math.atan((tall ? 0 : W < 1000 ? .34 : .27) * tanF * asp), big = 1 + (rise * rise * arc * 620 + lift * 1500) / 112;
    const way = mix(a.az, b.az, t) * RAD + lift * .5, bearing = way - aim + (Math.sin(clock * .17) * 2.4 + pointer.mx * 1.6) * RAD, radius = 1 + alt / KM, dip = Math.acos(1 / radius), pitch = dip + Math.atan((1 - 2 * horizon) * tanF) + pointer.my * .7 * RAD;
    const level = compass(up, bearing), Zv = add(level, Math.cos(pitch), up, -Math.sin(pitch)), Xv = cross(level, up), far = mix(a.back, b.back, t) * further * mix(.93, 2.05, sea) * big / KM, ahead = compass(up, way), O = add(up, Math.cos(far), ahead, Math.sin(far)), R = unit(cross(ahead, up));
    return { C: up.map((v) => v * radius), X: Xv, Y: cross(Xv, Zv), Z: Zv, up, dip, tanF, asp, tall, big: big * mix(1, 1.72, sea), O, R, half: tanF * asp * 245 * further, dawn: mix(mix(DAWN[i], DAWN[i + 1], smooth(.2, .95, t)), .34, west) };
  }
  function orbit() {
    const tall = W < H * .9, a = W / H, t0 = Math.tan((tall ? 38 : 34) * Math.PI / 360), back = film > OUT, t = back ? clamp((film - OUT) / (LAP - OUT)) : clamp(film / CUT), fall = back ? (1 - t) ** 2.6 : t ** 3.3, r = .80 * t0 * Math.min(1, a), far = Math.sqrt(1 + 1 / (r * r)), drop = Math.exp(mix(Math.log(far - 1), Math.log(.05), fall));
    const lon = mix(103 + (back ? (t - 1) * 5 : film * 2.2), back ? 118 : 104.2, smooth(0, .55, fall)), lat = mix(17, 1.6, smooth(0, .55, fall)), rise = back ? mix(.05, -.012, smooth(0, .8, t)) : mix(-.012, .062, smooth(-.1, .72, t)), turn = tall ? 1.02 : .50;
    return { tall, tx: t0 * a, ty: t0, dist: 1 + drop, lon: lon * RAD, lat: lat * RAD, roll: (1 - fall) * -.30, rise, toward: [Math.cos(turn), Math.sin(turn)], mid: mix(tall ? .40 : .52, .5, fall), side: tall ? 0 : beside * .36 * (1 - fall), there: smooth(1.5, 2.7, 1 + drop) };
  }
  function project(p) { const d = [p[0] - eye.C[0], p[1] - eye.C[1], p[2] - eye.C[2]], z = dot(d, eye.Z); return z <= 0 || dot(p, eye.C) < 1 ? null : [(dot(d, eye.X) / (z * eye.tanF * eye.asp) * .5 + .5) * W, (.5 - dot(d, eye.Y) / (z * eye.tanF) * .5) * H]; }

  function size() {
    const w = root.clientWidth, h = canvas.clientHeight || window.innerHeight, r = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5.0e6 * quality / (w * h)));
    if (w === W && h === H && r === dpr) return;
    W = w; H = h; dpr = r; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); trail = null;
    for (const old of [glow, soft, scene, small]) if (old) { gl.deleteTexture(old.t); gl.deleteFramebuffer(old.f); }
    const part = Math.min(1, Math.sqrt(.85e6 * quality / (canvas.width * canvas.height)));
    glow = target(gl, 2, Math.ceil(canvas.width / 4), Math.ceil(canvas.height / 4), deep); soft = target(gl, 3, Math.ceil(canvas.width * part), Math.ceil(canvas.height * part), deep);
    scene = target(gl, 6, canvas.width, canvas.height, { ...deep, mip: true }); small = target(gl, 7, Math.ceil(canvas.width / 4), Math.ceil(canvas.height / 4), deep);
  }

  /* ---- The name ---- */
  // where the ink of every letter is, inside the box of its element
  function ink(el) {
    const box = el.getBoundingClientRect(), style = getComputedStyle(el), k = 2, pad = 40, c = document.createElement("canvas"); c.width = Math.max(2, Math.ceil((box.width + pad * 2) * k)); c.height = Math.max(2, Math.ceil((box.height + pad * 2) * k));
    const pen = c.getContext("2d", { willReadFrequently: true }), up = style.textTransform === "uppercase", letters = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(); let node;
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`; pen.textBaseline = "alphabetic"; pen.fillStyle = "#fff";
    while ((node = walk.nextNode())) for (let i = 0; i < node.length; i++) { const ch = up ? node.data[i].toUpperCase() : node.data[i]; if (/\s/.test(ch)) continue; range.setStart(node, i); range.setEnd(node, i + 1); const r = range.getBoundingClientRect(), x = r.left - box.left, y = r.top - box.top + pen.measureText(ch).fontBoundingBoxAscent;
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, c.width, c.height); pen.setTransform(k, 0, 0, k, pad * k, pad * k); pen.fillText(ch, x, y); const data = pen.getImageData(0, 0, c.width, c.height).data, spots = []; for (let j = 3, n = 0; j < data.length; j += 4, n++) if (data[j] > 110) spots.push((n % c.width) / k - pad - x, Math.floor(n / c.width) / k - pad - y); letters.push({ x, y, spots }); }
    return { letters, size: parseFloat(style.fontSize) };
  }
  function carry(kind) { // kind 0: city to name. kind 1: name to introduction.
    const rnd = random(5 + kind), here = ink(title), there = kind ? ink(heading) : null, from = [], to = [], each = Math.round((kind ? 11000 : 8000) / here.letters.length), range = earth.regions[STOPS[0].region].range;
    here.letters.forEach((l, li) => { if (!l.spots.length) return; const m = there?.letters[li], s = there ? there.size / here.size : 1; for (let i = 0; i < each; i++) { const n = Math.floor((i + rnd()) / each * l.spots.length / 2) * 2, dx = l.spots[n] + rnd() * .5, dy = l.spots[n + 1] + rnd() * .5, order = clamp(li / here.letters.length * .7 + rnd() * .3);
      if (kind) { if (!m) return; from.push(l.x + dx, l.y + dy, rnd(), 0); to.push(m.x + dx * s, m.y + dy * s, order, 0); }
      else { let p = null; for (let k = 0; k < 6 && !p; k++) { const g = Math.floor(mix(range[0], range[1], rnd())) * 3; p = project([set.place[g], set.place[g + 1], set.place[g + 2]]); } p ||= [W * rnd(), H * .3]; from.push(p[0], p[1], rnd(), 0); to.push(l.x + dx, l.y + dy, order, 0); } } });
    const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = [buffer(gl, 0, 4, new Float32Array(from)), buffer(gl, 1, 4, new Float32Array(to))]; gl.bindVertexArray(null); if (trail) { trail.b.forEach((x) => gl.deleteBuffer(x)); gl.deleteVertexArray(trail.v); } trail = { kind, v, b, count: from.length / 4 };
  }

  function draw(now) {
    frame = 0; if (!set) return;
    // a machine that keeps missing frames gets a slightly coarser picture instead of a stutter
    const gap = last === null ? 0 : now - last; if (gap > 0 && gap < 250 && clock > 1.5) { strain += ((gap > 21 ? 1 : 0) - strain) * .03; if (strain > .2 && quality > .4) { quality *= .74; strain = 0; } }
    const dt = Math.min(.05, gap / 1000); last = now; clock += dt; size();
    const quiet = reduce.matches; let y = quiet ? 0 : window.scrollY; const box = section.getBoundingClientRect(), head = heading.getBoundingClientRect(), begin = H * .04, finish_ = Math.max(begin + 80, head.top + window.scrollY + head.height / 2 - H * .60), p = quiet ? 0 : clamp((y - begin) / (finish_ - begin)), reach = clamp(p / .80);
    // the end of the page: 0 while it is still paper, 1 at the very bottom
    const foot_ = finale ? finale.getBoundingClientRect() : null, end = quiet || !foot_ || again ? 0 : clamp((H - foot_.top) / foot_.height), dusk = end > 0, k = clamp(end / .66);
    if (again) { if (clock > again && !waiting) { waiting = true; window.scrollTo({ top: 0, behavior: "instant" }); window.LiNomicsVisit?.hold(false); window.LiNomicsVisit?.hold(true); landed = false; root.classList.remove("night-landed"); named = 0; beside = 0; film = UP; } if (waiting) y = 0; if (waiting) west = 1 - smooth(UP - .2, OUT + .4, film); if (waiting && film < CUT + 1) { again = 0; waiting = false; west = 0; } } else west = dusk ? 1 : 0;
    // once the reader scrolls, the film goes to a city and waits there
    if (dusk || again && !waiting) { film = 31; hurry = 0; } else if (quiet) film = 19; else { if (!held) film += dt; const low = film >= CUT + 1.4 && film <= UP; if (y > H * .5 && !low) film = CUT + 4; else if (y > H * .03 && !low) { hurry = Math.min(1, hurry + dt * 5); if (hurry >= 1) film = CUT + 3; } else if (y > H * .03) film = Math.min(film, UP - .1); if (film >= UP && landed) beside = 1; if (film >= LAP) film -= LAP; if (film >= CUT + 1.4 && film < UP) hurry = Math.max(0, hurry - dt * 2.2); }
    const space = !quiet && (film < CUT || film >= OUT); if (!landed && !waiting && (quiet || y > 4 || film > CUT + 1.2)) { landed = true; root.classList.add("night-landed"); if (quiet || y > 4) named = 1; }
    const ending = dusk || again > 0 && !waiting, over = !ending && !waiting && (!quiet && p >= 1 || box.bottom < -H * .4), s = ending ? again ? 0 : 1.0 * (1 - k) ** 1.3 : waiting ? 0 : reach; root.dataset.covered = String(!over && s < .55); root.dataset.dusk = String(!over && (quiet ? box.bottom > H * .5 : s < .52)); root.classList.toggle("night-live", quiet ? box.bottom > H * .3 : s < .56 && !over && !ending); section.style.setProperty("--night", quiet ? 0 : clamp(y / (H * .30)).toFixed(3));
    heading.style.opacity = quiet || p >= 1 || ending ? "" : "0"; { const there = dusk && end > .70; if (finale) finale.classList.toggle("is-night", there); window.LiNomicsVisit?.hold(end > .30 || again > 0); if (there && !arrived) { arrived = clock; eye = null; } else if (!dusk && !again) arrived = 0; } canvas.style.visibility = over ? "hidden" : "visible"; if (over) { last = null; return; }
    const lean = quiet ? 0 : 1 - Math.exp(-dt * 2.5), fresh = pointer.seen ? 1 : 0; pointer.mx += ((pointer.x / W - .5) * fresh - pointer.mx) * lean; pointer.my += ((pointer.y / H - .5) * fresh - pointer.my) * lean; calmly = quiet ? 1 : calmly + ((landed ? 1 : 0) - calmly) * Math.min(1, dt * 1.8);
    brink = ending ? finale.querySelector(".close-words").getBoundingClientRect().top / H : (words.getBoundingClientRect().top + window.scrollY) / H; const q = place(), near = Math.round(q); eye = pose(q); if (arrived && (!mine || mine.at < arrived)) recall();
    pace += ((chosen >= 0 ? 0 : 1) - pace) * Math.min(1, dt * 7); tape += dt * .95 * pace; const run = tape + q * 24, way = charted.way, right = eye.half * (eye.tall ? .98 : .86), slots = Math.ceil(eye.half * (eye.tall ? 2.05 : 2.2) / GAP), flash = quiet ? 99 : film > HITS[near] ? film - HITS[near] : 99, tick = run % 1, newest = way[Math.floor(run + slots - 1) % way.length], tone = newest.dir > 0 ? [1, .74, .36] : [.34, .62, 1];
    const grow = quiet ? 1 : clamp((film - CUT - .7) / 1.9), boot = quiet || waiting ? 9 : ending ? again ? 9 : clamp((end - .36) / .30) * 2.6 : Math.max(0, film - CUT) * 1.4;
    const day = smooth(.34, .80, s), paper = smooth(.40, 1.02, s), dawn = Math.max(eye.dawn, smooth(.05, .5, s) * .95), sunrise = mix(-2.6, 8.5, smooth(.20, .86, s)) * RAD, sun = compass(eye.up, mix(52, WEST - (eye.tall ? 5 : 13), west) * RAD), S = add(sun, Math.cos(sunrise - eye.dip), eye.up, Math.sin(sunrise - eye.dip)), leave = 0;
    // a short visit is a short line, from the left
    const n = mine ? mine.way.length + LEAD + 1 : 0, edge = eye.half * (eye.tall ? .94 : .80) + GAP - (mine ? Math.max(0, room() - mine.way.length) * GAP : 0); if (stage) remember(edge, n, ending && !again && clock - arrived > 2.4);
    { const here = landed && !ending && !waiting && !again && !space; space0 = !here; sign?.frame({ clock, on: here && grow >= 1 && y < H * .16, quiet, away: space0, dpr, candles: () => overhead(run, right, slots) }); pour(here && named >= 1 && y < H * .16, quiet); }
    read(run, right, slots, !ending && !waiting && !space && grow >= 1 && y < H * .03 && eye.big < 1.6);
    const bind = (unit_, t) => { gl.activeTexture(gl.TEXTURE0 + unit_); gl.bindTexture(gl.TEXTURE_2D, t); }, full = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); };
    let u;
    if (space) {
      const o = orbit(), up = 1 - o.mid * 2; bind(6, null); bind(4, art.world); bind(5, art.sky); gl.bindFramebuffer(gl.FRAMEBUFFER, scene.f); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); gl.bindVertexArray(blank);
      u = globe.use(); gl.uniform1i(u.map, 4); gl.uniform1i(u.weather, 5); gl.uniform2f(u.tan_, o.tx, o.ty); gl.uniform2f(u.shift, o.side, up); gl.uniform2f(u.face, o.lon, o.lat); gl.uniform1f(u.dist, o.dist); gl.uniform1f(u.roll, o.roll); gl.uniform1f(u.rise, o.rise); gl.uniform1f(u.time, clock % 1000); gl.uniform1f(u.size, canvas.height); gl.uniform2f(u.toward, ...o.toward); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (o.there > .01) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = hoop.use(); gl.uniform2f(u.tan_, o.tx, o.ty); gl.uniform2f(u.shift, o.side, up); gl.uniform1f(u.dist, o.dist); gl.uniform1f(u.spin, -clock * .017); gl.uniform1f(u.there, o.there); { const a = title.getBoundingClientRect(), b = words.querySelector(".night-line").getBoundingClientRect(); gl.uniform2f(u.px, 1 / canvas.width, 1 / canvas.height); gl.uniform3f(u.keep, Math.max(a.right, b.right) / W, 1 - a.top / H, calmly); } gl.uniform1f(u.time, clock % 1000); gl.enable(gl.CULL_FACE); gl.bindVertexArray(charted.r); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, charted.towers); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.bindVertexArray(blank); }
      bind(6, scene.t); gl.generateMipmap(gl.TEXTURE_2D); bind(7, null); gl.bindFramebuffer(gl.FRAMEBUFFER, small.f); gl.viewport(0, 0, small.width, small.height); u = shrink.use(); gl.uniform1i(u.scene, 6); gl.uniform2f(u.px, 1 / canvas.width, 1 / canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
      full(); bind(7, small.t); u = show.use(); gl.uniform1i(u.scene, 6); gl.uniform1i(u.bloom, 7); gl.uniform2f(u.size, W, H); gl.uniform2f(u.aim, .5 + o.side / 2, 1 - o.mid); gl.uniform1f(u.time, clock % 1000); gl.uniform1f(u.dim, calmly); gl.uniform1f(u.tall, o.tall ? 1 : 0); gl.uniform1f(u.rush, film < CUT ? .34 * smooth(1.9, CUT, film) : .16 * (1 - clamp((film - OUT) / 1.4))); gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      bind(0, art.sheet); bind(1, art.chart);
      const common = (u) => { for (const k of ["C", "X", "Y", "Z"]) gl.uniform3f(u[k] ?? null, ...eye[k]); if (u.S) gl.uniform3f(u.S, ...S); gl.uniform2f(u.size ?? null, canvas.width, canvas.height); gl.uniform1f(u.tanF ?? null, eye.tanF); if (u.dawn) gl.uniform1f(u.dawn, dawn); gl.uniform1f(u.day, day); if (u.paper) gl.uniform1f(u.paper, paper); gl.uniform1f(u.time ?? null, clock % 1000); gl.uniform1f(u.tall ?? null, eye.tall ? 1 : 0); gl.uniform1f(u.brink ?? null, 1 - brink * 2); gl.uniform1f(u.calmly ?? null, ending ? smooth(.45, .75, end) : waiting ? 0 : calmly); if (u.sheet_) gl.uniform3f(u.sheet_, ...(ending ? [.878, .742, .631] : [.878, .878, .859])); if (u.gold) gl.uniform1f(u.gold, west); };
      const print = (halo) => { gl.enable(gl.BLEND); if (halo) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE); };
      const lights = (halo) => {
        const u = type.use(); common(u); gl.bindVertexArray(vao); gl.uniform1i(u.sheet, 0); gl.uniform1f(u.cols, set.cols); gl.uniform1f(u.halo, halo); gl.uniform1f(u.focal, H * dpr / (2 * eye.tanF)); gl.uniform1f(u.least, 1.35 * dpr); gl.uniform1f(u.leave, leave);
        gl.uniform1f(u.boot, boot); gl.uniform3f(u.from, ...STOPS[ending ? 2 : 0].city); gl.uniform3f(u.core, ...STOPS[near].city); gl.uniform3f(u.ring, ...tone); gl.uniform1f(u.flash, flash); gl.uniform1f(u.strong, [1, .85, .8][near]); gl.uniform1f(u.even, mix(1, .42, clamp(q - 1))); gl.uniform1f(u.tick, quiet ? 1 : tick); print(halo); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, set.count); gl.disable(gl.BLEND);
      };
      const bars = (halo) => {
        const own = ending || waiting && film < OUT; if (own ? !mine || !arrived : grow <= 0) return; const u = chartType.use(); common(u); gl.bindVertexArray(own ? mine.v : charted.v); gl.uniform1i(u.sheet, 0); gl.uniform1f(u.cols, set.cols); gl.uniform1f(u.halo, halo); gl.uniform1f(u.focal, H * dpr / (2 * eye.tanF)); gl.uniform1f(u.least, 1.35 * dpr);
        gl.uniform3f(u.O, ...eye.O); gl.uniform3f(u.R, ...eye.R); gl.uniform1f(u.big, eye.big); if (own) { gl.uniform1f(u.grow, smooth(0, 1, (clock - arrived) / 3) * (again ? 1 - smooth(again - .1, again + 1, clock) : 1)); gl.uniform1f(u.shift, 0); gl.uniform1f(u.all, 999); gl.uniform1f(u.slots, n); gl.uniform1f(u.right, edge); gl.uniform1f(u.chosen, recalled < 0 ? -1 : recalled + LEAD); }
        else { gl.uniform1f(u.grow, grow); gl.uniform1f(u.shift, run % way.length); gl.uniform1f(u.all, way.length); gl.uniform1f(u.slots, slots); gl.uniform1f(u.right, right); gl.uniform1f(u.chosen, chosen); } print(halo); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, own ? mine.count : charted.count); gl.disable(gl.BLEND);
      };
      bind(2, null); gl.bindFramebuffer(gl.FRAMEBUFFER, glow.f); gl.viewport(0, 0, glow.width, glow.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (day < 1) { lights(1); bars(1); }
      bind(3, null); gl.bindFramebuffer(gl.FRAMEBUFFER, soft.f); gl.viewport(0, 0, soft.width, soft.height); bind(2, glow.t); u = ground.use(); common(u); gl.bindVertexArray(blank); gl.uniform1i(u.chart, 1); gl.uniform1i(u.glow, 2); bind(4, art.world); gl.uniform1i(u.world, 4); gl.uniform4fv(u.box, BOXES.flat()); gl.drawArrays(gl.TRIANGLES, 0, 3);
      full(); gl.clear(gl.COLOR_BUFFER_BIT); bind(3, soft.t); u = finish.use(); common(u); gl.uniform1i(u.soft, 3); gl.drawArrays(gl.TRIANGLES, 0, 3); if (day < 1) { lights(0); bars(0); }
    }
    const cloud = quiet ? 0 : Math.max(hurry, smooth(.62, 0, Math.abs(film - CUT) * (film > CUT ? .75 : 1)), smooth(.62, 0, Math.abs(film - OUT) * .9)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (cloud > .001) { gl.bindVertexArray(blank); u = veil.use(); gl.uniform2f(u.size, W, H); gl.uniform1f(u.much, cloud); gl.uniform1f(u.fall, film < CUT ? mix(1.6, .75, smooth(CUT - .8, CUT, film)) : film < CUT + 1 ? mix(.75, .35, film - CUT) : film < OUT ? 1 : mix(1, 1.8, clamp((film - OUT) / .8))); gl.drawArrays(gl.TRIANGLES, 0, 3); }

    // the name: gathered from the lights once, then carried down by the reader's scrolling
    if (!space && landed && named < 1 && film > CUT + 1.2) named = Math.min(1, named + dt / 1.3);
    if (ending || waiting) { gl.disable(gl.BLEND); gl.bindVertexArray(null); if (waiting) title.style.opacity = "0"; frame = document.hidden ? 0 : window.requestAnimationFrame(draw); if (!frame) last = null; return; }
    title.style.opacity = named < 1 || p > 0 ? "0" : "";
    const flying = p > 0 && named >= 1 ? 1 : named > 0 && named < 1 && !space ? 0 : -1;
    if (flying >= 0) { if (!trail || trail.kind !== flying) carry(flying); const a = title.getBoundingClientRect(); u = dust.use(); gl.uniform4f(u.screen, W, H, 0, 0); gl.uniform2f(u.a0, flying ? a.left : 0, flying ? a.top : 0); gl.uniform2f(u.b0, flying ? head.left : a.left, flying ? head.top : a.top); gl.uniform1f(u.fly, flying ? p : named); gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.inked, flying); gl.uniform1f(u.dot_, 1.6); gl.bindVertexArray(trail.v); gl.drawArrays(gl.POINTS, 0, trail.count); }
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
    if (!document.hidden && !quiet) frame = window.requestAnimationFrame(draw); else last = null;
  }
  const wake = () => { if (!frame && set && !document.hidden) frame = window.requestAnimationFrame(draw); };

  // the page paints first; the cities are laid out straight after
  const build = () => { try {
    const map = chart(); set = settle(map.dry); blank = gl.createVertexArray();
    art = { sheet: texture(gl, 0, { source: set.sheet, mip: true }), chart: texture(gl, 1, { source: map.sheet }), world: texture(gl, 4, { source: earth.lights(Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), random), mip: true }) }; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    { const t = target(gl, 5, 2048, 1024, { mip: true }); gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, 2048, 1024); weather.use(); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); art.sky = t.t; }
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); buffer(gl, 0, 3, set.place, { divisor: 1 }); buffer(gl, 1, 4, set.form, { divisor: 1 }); buffer(gl, 2, 2, set.look, { divisor: 1 }); gl.bindVertexArray(null);
    charted = plot(!Materials.chinese()); section.prepend(canvas); root.classList.add("night-ready"); draw(performance.now());
  } catch (error) { set = null; still(error); } };
  window.requestAnimationFrame(() => window.setTimeout(build, 0));

  window.addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = 1; }, { passive: true }); root.addEventListener("pointerleave", () => { pointer.seen = 0; });
  window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" && !e.target.closest?.("a, button")) { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = 1; asked = clock + 6; } }, { passive: true });
  section.addEventListener("click", (e) => { if (chosen >= 0 && !asked && !e.target.closest("a, button") && !window.getSelection().toString()) window.location.href = note.href; });
  document.addEventListener("linomics-language-change", () => { if (set) { gl.deleteVertexArray(charted.v); gl.deleteVertexArray(charted.r); charted.b.forEach((b) => gl.deleteBuffer(b)); charted = plot(!Materials.chinese()); trail = null; if (mine) mine.at = -1; sign?.reset(); settleDown(); feet = null; downLink?.classList.toggle("is-empty", !reduce.matches); pourAt = clock + 1.5; } wake(); }); document.fonts?.ready.then(() => { trail = null; wake(); });
  window.addEventListener("scroll", wake, { passive: true }); window.addEventListener("resize", wake, { passive: true }); document.addEventListener("visibilitychange", () => { last = null; wake(); }); reduce.addEventListener?.("change", wake);
  canvas.addEventListener("webglcontextlost", () => { set = null; still("the graphics context was lost"); });
  // the reader's candles lead back to where they were; the button lets the sun come up again
  stage?.addEventListener("click", (e) => { if (recalled >= 0 && !asked && !e.target.closest("a, button") && !window.getSelection().toString()) window.LiNomicsVisit.go(mine.way[recalled].c.where); });
  finale?.querySelector(".close-again")?.addEventListener("click", () => { if (!set || reduce.matches) { window.scrollTo({ top: 0, behavior: reduce.matches ? "auto" : "smooth" }); return; } if (!again) { again = clock + .5; finale.classList.remove("is-night"); wake(); } });
  window.LiNomicsFlight = { at(seconds, hold = false) { film = seconds; held = hold; if (seconds > CUT + 3.7) named = 1; wake(); } };
})(); } catch (error) { if (grounded) grounded(error.message); else throw error; }
