(() => {
  "use strict";
  const mode = document.body.dataset.motion;
  const source = window.LiNomicsShaders?.[mode];
  if (!source || document.querySelector(".motion-canvas")) return;
  const canvas = document.createElement("canvas");
  canvas.className = "motion-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("role", "presentation");
  document.body.prepend(canvas);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const cycles = { light: 36, silk: 42, flow: 48 };
  const cycleSeconds = cycles[mode];
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  let program = null, buffer = null, uniforms = null;
  let frame = 0, stillFrame = 0, running = false, contextLost = false, disposed = false;
  let accumulated = 0, lastTime = null, lastDraw = -Infinity;
  let needsRectUpdate = true;
  // The light carries on from wherever the previous page left it.
  try {
    const saved = Number.parseFloat(window.sessionStorage.getItem("linomics-light"));
    if (Number.isFinite(saved)) { accumulated = saved % cycleSeconds; document.body.dataset.continued = "true"; }
  } catch { /* Storage may be unavailable from disk. */ }
  let day = -1;
  let slowFrames = 0, frameSamples = 0, quality = 1;
  const rects = new Float32Array(8 * 4);
  let readingTargets = [];
  const postState = (state) => {
    document.body.dataset.renderer = state;
    if (window.parent !== window) window.parent.postMessage({ type: "linomics-renderer", motion: mode, state, cycleSeconds }, "*");
  };

  const vertexSource = `attribute vec2 a_position; varying vec2 v_uv;
    void main(){ v_uv=a_position*0.5+0.5; gl_Position=vec4(a_position,0.0,1.0); }`;
  const fragmentSource = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 v_uv;
    uniform vec2 u_resolution;
    uniform float u_phase;
    uniform vec4 u_reading[8];
    uniform float u_day;
    ${source}
    void main(){
      vec3 paper=vec3(224.0,224.0,219.0)/255.0;
      vec3 color=renderFinish(v_uv,u_resolution,u_phase);
      float quiet=0.0;
      for(int i=0;i<8;i++){
        vec4 r=u_reading[i];
        if(r.z>r.x){
          vec2 center=(r.xy+r.zw)*0.5;
          vec2 halfSize=(r.zw-r.xy)*0.5;
          vec2 outside=max(abs(v_uv-center)-halfSize,vec2(0.0));
          float distance=length(outside*vec2(u_resolution.x/u_resolution.y,1.0));
          quiet=max(quiet,1.0-smoothstep(0.0,0.085,distance));
        }
      }
      color=mix(color,paper,quiet*0.66);
      // The sun comes up on the right, stands over the page at noon and goes down on the left.
      vec2 sun=vec2(mix(1.05,-0.05,u_day),0.30+0.85*sin(u_day*3.1416));
      float away=length((v_uv-sun)*vec2(u_resolution.x/u_resolution.y,1.0));
      vec3 tint=mix(vec3(1.0),vec3(1.028,1.022,1.004),smoothstep(0.10,0.42,u_day));
      tint=mix(tint,vec3(1.040,0.972,0.862),smoothstep(0.46,0.80,u_day));
      tint=mix(tint,vec3(1.000,0.845,0.735),smoothstep(0.80,1.0,u_day));
      color*=tint;
      color+=vec3(0.085,0.045,-0.010)*exp(-away*away*1.5)*smoothstep(0.12,0.62,u_day);
      color*=1.0-0.11*smoothstep(0.52,1.0,u_day)*smoothstep(0.35,1.9,away);
      gl_FragColor=vec4(color,1.0);
    }`;

  function compile(type, text) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Shader allocation failed");
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message || "Shader compilation failed");
    }
    return shader;
  }

  function setup() {
    const vertex = compile(gl.VERTEX_SHADER, vertexSource);
    let fragment;
    try { fragment = compile(gl.FRAGMENT_SHADER, fragmentSource); }
    catch (error) { gl.deleteShader(vertex); throw error; }
    program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "Shader linking failed");
    gl.useProgram(program);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    const location = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    uniforms = { resolution: gl.getUniformLocation(program, "u_resolution"), phase: gl.getUniformLocation(program, "u_phase"), reading: gl.getUniformLocation(program, "u_reading[0]"), day: gl.getUniformLocation(program, "u_day") };
    resize();
  }

  function resize() {
    const mobile = window.innerWidth <= 740;
    const budget = (mobile ? 440000 : 920000) * quality;
    let ratio = Math.min(window.devicePixelRatio || 1, mobile ? 1.15 : 1.35);
    ratio = Math.min(ratio, Math.sqrt(budget / Math.max(1, window.innerWidth * window.innerHeight)));
    canvas.width = Math.max(1, Math.round(window.innerWidth * ratio));
    canvas.height = Math.max(1, Math.round(window.innerHeight * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    needsRectUpdate = true;
  }

  function updateReadingRects() {
    rects.fill(-2);
    let count = 0;
    for (const element of readingTargets) {
      const box = element.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0 || box.bottom < 0 || box.top > window.innerHeight || count >= 8) continue;
      rects.set([box.left / window.innerWidth, 1 - box.bottom / window.innerHeight, box.right / window.innerWidth, 1 - box.top / window.innerHeight], count++ * 4);
    }
    needsRectUpdate = false;
  }

  function draw() {
    if (!program || contextLost || disposed) return;
    if (needsRectUpdate) updateReadingRects();
    gl.useProgram(program);
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.phase, accumulated / cycleSeconds * Math.PI * 2);
    gl.uniform4fv(uniforms.reading, rects);
    const goal = window.LiNomicsDay?.() ?? 0; day = day < 0 || !running ? goal : day + (goal - day) * .12;
    gl.uniform1f(uniforms.day, day);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(timestamp) {
    if (!running || disposed) return;
    const elapsed = lastTime === null ? 0 : Math.min(100, timestamp - lastTime);
    lastTime = timestamp;
    accumulated = (accumulated + elapsed / 1000) % cycleSeconds;
    const interval = 1000 / (window.innerWidth <= 740 ? 24 : 30);
    if (timestamp - lastDraw >= interval - 1 && document.documentElement.dataset.covered !== "true") { // nothing to draw while the opening lies over it
      draw();
      lastDraw = timestamp;
    }
    if (elapsed > 48) slowFrames++;
    if (++frameSamples === 120) {
      if (slowFrames > 26 && quality > .55) { quality *= .76; resize(); draw(); }
      slowFrames = 0; frameSamples = 0;
    }
    frame = window.requestAnimationFrame(tick);
  }

  function pause() {
    running = false;
    window.cancelAnimationFrame(frame);
    window.cancelAnimationFrame(stillFrame);
    stillFrame = 0;
    frame = 0; lastTime = null;
  }

  function syncPlayback() {
    pause();
    if (disposed || contextLost || !program || document.hidden) return;
    if (reduce.matches) { draw(); postState("still"); return; }
    draw();
    postState("webgl");
    if (document.body.dataset.motionPaused === "true") return;
    running = true;
    frame = window.requestAnimationFrame(tick);
  }

  function fail(error) {
    pause();
    if (program) gl.deleteProgram(program);
    if (buffer) gl.deleteBuffer(buffer);
    program = null; buffer = null;
    postState("fallback");
    console.warn("LiNomics background uses its fallback:", error?.message || error);
  }

  if (!gl) { postState("fallback"); return; }
  try { setup(); } catch (error) { fail(error); return; }
  readingTargets = [...document.querySelectorAll(".brand, .header-tools, .hero-action, .works-head, .work--silicon .work-text, .author-title-stage, .author-panel, .about-content, .section-marquee, .archive-head, .archive-entry, .article-header, .article-body, .site-footer")];
  document.addEventListener("visibilitychange", syncPlayback);
  reduce.addEventListener?.("change", syncPlayback);
  window.addEventListener("scroll", () => {
    needsRectUpdate = true;
    if (!running && !stillFrame && !document.hidden) stillFrame = window.requestAnimationFrame(() => { stillFrame = 0; draw(); });
  }, { passive: true });
  window.addEventListener("resize", () => { resize(); draw(); }, { passive: true });
  document.addEventListener("linomics-language-change", () => { needsRectUpdate = true; if (!running) draw(); });
  document.fonts?.ready.then(() => { needsRectUpdate = true; if (!running) draw(); });
  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || event.data?.type !== "linomics-motion-control") return;
    if (event.data.action === "pause") { document.body.dataset.motionPaused = "true"; pause(); }
    else if (event.data.action === "play") { document.body.dataset.motionPaused = "false"; syncPlayback(); }
  });
  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); contextLost = true; pause(); postState("fallback"); });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    try { setup(); syncPlayback(); } catch (error) { fail(error); }
  });
  window.addEventListener("pagehide", (event) => {
    try { window.sessionStorage.setItem("linomics-light", String(accumulated)); } catch { /* Optional. */ }
    pause();
    if (!event.persisted) {
      disposed = true;
      gl.deleteBuffer(buffer); gl.deleteProgram(program);
    }
  });
  window.addEventListener("pageshow", (event) => { if (event.persisted) syncPlayback(); });
  syncPlayback();
})();
