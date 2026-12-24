/* Six essays, six materials. This file is the bench they are made on:
   one clock, one pointer, and a canvas that only runs while it is on screen.
   Every scene is hand-written WebGL2; nothing is loaded from elsewhere. */
window.Materials = (() => {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const live = new Set();
  const pointer = { x: -9999, y: -9999, seen: false, down: false, moved: 0 };
  let frame = 0, last = null;

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  function random(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  window.addEventListener("pointermove", (event) => { pointer.x = event.clientX; pointer.y = event.clientY; pointer.seen = true; pointer.moved = performance.now(); }, { passive: true });
  window.addEventListener("pointerdown", (event) => { pointer.x = event.clientX; pointer.y = event.clientY; pointer.seen = true; pointer.down = true; pointer.moved = performance.now(); live.forEach((s) => s.press?.()); }, { passive: true });
  ["pointerup", "pointercancel"].forEach((type) => window.addEventListener(type, (event) => { pointer.down = false; if (event.pointerType === "touch") pointer.seen = false; }, { passive: true }));
  document.documentElement.addEventListener("pointerleave", () => { pointer.seen = false; });

  /* ---- WebGL helpers ---- */
  function program(gl, vertex, fragment) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2D;\n${source}`);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader); gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const names = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const name = gl.getActiveUniform(p, i).name.replace("[0]", "");
      names[name] = gl.getUniformLocation(p, name);
    }
    return { p, u: names, use() { gl.useProgram(p); return names; } };
  }
  // One triangle that covers the whole canvas; uv runs 0..1 from the top left.
  const COVER = "out vec2 uv; void main(){ vec2 q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = vec2(q.x, 1. - q.y); gl_Position = vec4(q * 2. - 1., 0., 1.); }";
  const NOISE = `
    float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s; }`;

  function texture(gl, unit, { source = null, width = 1, height = 1, internal = gl.RGBA8, format = gl.RGBA, type = gl.UNSIGNED_BYTE, filter = gl.LINEAR, mip = false, data = null } = {}) {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, internal, format, type, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
    if (mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    return t;
  }
  function target(gl, unit, width, height, options = {}) {
    const t = texture(gl, unit, { width, height, ...options });
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, f, width, height };
  }
  function buffer(gl, location, size, data, { type = gl.FLOAT, normalized = false, divisor = 0, usage = gl.STATIC_DRAW } = {}) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, size, type, normalized, 0, 0);
    if (divisor) gl.vertexAttribDivisor(location, divisor);
    return b;
  }

  /* ---- Photographs. Opened from disk, an <img> may not be handed to WebGL,
     so there the same pictures come from an inlined copy. ---- */
  let inlined = null;
  function photo(name) {
    const load = (src) => new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src; });
    if (window.location.protocol !== "file:") return load(`assets/${name}.webp`);
    inlined ||= new Promise((resolve, reject) => { const s = document.createElement("script"); s.src = "materials/photos.js"; s.onload = resolve; s.onerror = reject; document.head.append(s); });
    return inlined.then(() => load(window.MaterialPhotos[name]));
  }

  /* ---- One scene ---- */
  function mount(name, build, { most = 4.2e6, antialias = false } = {}) {
    const section = document.querySelector(`[data-material="${name}"]`);
    if (!section) return;
    const stage = section.querySelector(".work-stage");
    const canvas = document.createElement("canvas");
    canvas.className = "work-canvas"; canvas.setAttribute("aria-hidden", "true");
    let scene = null, gl = null, started = false, near = false, stale = true;
    const view = { width: 1, height: 1, ratio: 1, time: 0, progress: 0, enter: 0, reduce: false, narrow: false, stage, section, canvas,
      pointer: { x: -9999, y: -9999, px: -9999, py: -9999, vx: 0, vy: 0, inside: false, down: false, idle: 99 } };

    function size() {
      const box = canvas.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) return false;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(most / (box.width * box.height)));
      view.width = box.width; view.height = box.height; view.narrow = window.innerWidth <= 740;
      view.ratio = ratio;
      const w = Math.round(box.width * ratio), h = Math.round(box.height * ratio);
      if (canvas.width !== w || canvas.height !== h || stale) {
        canvas.width = w; canvas.height = h; stale = false;
        scene.resize?.(view);
      }
      return true;
    }
    function read(dt) {
      const box = canvas.getBoundingClientRect(), outer = section.getBoundingClientRect(), vh = window.innerHeight;
      const p = view.pointer, x = pointer.x - box.left, y = pointer.y - box.top;
      p.px = p.x; p.py = p.y;
      const fresh = p.x < -9000;
      p.x = x; p.y = y;
      if (fresh) { p.px = x; p.py = y; }
      p.vx = dt > 0 ? clamp((p.x - p.px) / dt, -5000, 5000) : 0; p.vy = dt > 0 ? clamp((p.y - p.py) / dt, -5000, 5000) : 0;
      p.inside = pointer.seen && x > 0 && y > 0 && x < box.width && y < box.height;
      p.down = pointer.down; p.idle = (performance.now() - pointer.moved) / 1000;
      view.enter = clamp((vh - outer.top) / vh);
      view.progress = outer.height - vh > 40 ? clamp(-outer.top / (outer.height - vh)) : clamp((vh - outer.top) / (vh + outer.height));
      view.reduce = reduce.matches;
    }
    const item = {
      step(dt) {
        if (!scene || !size()) return;
        read(dt); view.time += dt;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        scene.draw(view, dt);
      },
      press() { if (scene && view.pointer.inside) scene.press?.(view); },
    };
    async function start() {
      if (started) return;
      started = true;
      try {
        gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias, depth: antialias, stencil: false, powerPreference: "high-performance" });
        if (!gl) throw new Error("WebGL2 is not available");
        stage.prepend(canvas);
        await document.fonts?.ready;
        scene = await build(gl, view);
        section.classList.add("is-material");
        canvas.addEventListener("webglcontextlost", () => { live.delete(item); section.classList.replace("is-material", "is-still"); canvas.remove(); });
        if (near) { live.add(item); run(); }
      } catch (error) {
        canvas.remove(); section.classList.remove("is-material"); section.classList.add("is-still");
        console.warn(`LiNomics ${name} keeps its photograph:`, error?.message || error);
      }
    }
    // Made shortly before it is needed, run only while it can be seen.
    new IntersectionObserver(([entry], observer) => { if (entry.isIntersecting) { observer.disconnect(); start(); } }, { rootMargin: "90% 0px" }).observe(section);
    new IntersectionObserver(([entry]) => { near = entry.isIntersecting; if (near && scene) { live.add(item); run(); } else live.delete(item); }).observe(section);
    document.addEventListener("linomics-language-change", () => { stale = true; run(); });
    window.addEventListener("resize", () => run(), { passive: true });
  }

  function tick(now) {
    frame = 0;
    const dt = last === null ? 0 : Math.min(.034, (now - last) / 1000);
    last = now;
    live.forEach((item) => item.step(dt));
    if (live.size && !document.hidden && !reduce.matches) frame = window.requestAnimationFrame(tick);
    else last = null;
  }
  function run() { if (!frame && !document.hidden) frame = window.requestAnimationFrame(tick); }
  document.addEventListener("visibilitychange", run);
  window.addEventListener("scroll", () => { if (reduce.matches) run(); }, { passive: true });
  reduce.addEventListener?.("change", run);

  /* A scene that the reader has scrolled through once goes on alone: out, back, and out again.
     Returns where the scene should be, 0..1, or null while the scroll is still in charge. */
  function encore({ rest = 5, back = 4.5, wait = 1.2, out = 4.5 } = {}) {
    let t = null;
    return (dt, there, gone) => { if (gone) t = null; else if (t === null && there) t = 0; if (t === null) return null; t += dt; const c = t % (rest + back + wait + out); return c < rest ? 1 : c < rest + back ? 1 - smooth(rest, rest + back, c) : c < rest + back + wait ? 0 : smooth(rest + back + wait, rest + back + wait + out, c); };
  }

  const chinese = () => document.documentElement.lang.startsWith("zh");
  return { mount, encore, program, texture, target, buffer, photo, random, clamp, smooth, mix, chinese, COVER, NOISE };
})();
