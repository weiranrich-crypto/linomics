/* The author's marks on every page.
   W      a double bottom, the chart pattern traders call a W: down, up, down, and out over the top.
   dial   a circular slide rule, the kind engraved round a pilot's watch, with the name at its centre.
          It is a working one. Both scales are logarithmic, so turning one against the other multiplies.
          Money that grows ten per cent a year takes the same step on it every year, which is why the
          years lie along an even spiral: read the scale above a year to see what one has become. */
window.LiNomicsMark = (() => {
  "use strict";
  const path = [96, 60, 14, 38, 62, 34, 8, 56, 118]; // the price as it closes, candle by candle
  const above = [9, 6, 10, 9, 6, 7, 11, 8], below = [7, 9, 5, 7, 8, 6, 6, 5];
  const bars = () => path.slice(1).map((close, i) => { const open = path[i], top = Math.max(open, close), foot = Math.min(open, close); return { x: 8 + i * 17, top, foot, high: top + above[i], low: foot - below[i], up: close > open }; });
  function w({ live = true, line = 4, last: size = 1 } = {}) {
    let out = ""; bars().forEach(({ x, top, foot, high, low, up }, i) => {
      if (i === 7 && size < 1) { top = foot + (top - foot) * size; high = top + 8; }
      const last = live && i === 7;
      out += `<g${last ? ' class="w-live"' : ""}><path d="M${x} ${130 - high}V${130 - top}M${x} ${130 - foot}V${130 - low}" stroke="currentColor" stroke-width="${line * .62}"/><rect x="${x - 5.6 + line / 2}" y="${130 - top + line / 2}" width="${11.2 - line}" height="${Math.max(1, top - foot - line)}" fill="${up ? "currentColor" : "none"}" stroke="currentColor" stroke-width="${line}"/></g>`;
    });
    return `<svg viewBox="0 0 135 134" aria-hidden="true">${out}</svg>`;
  }
  // the same W on a dark tile, bold enough to be read at the size of a tab; icon.svg is this with size 1
  function tile(size = 1, open = true) {
    const out = bars().map(({ x, top, foot, high, low }, i) => { const c = !open ? "#8d93a0" : i === 7 ? "#f2ba5c" : "#eeece4"; if (i === 7) { top = foot + (top - foot) * size; high = top + 8; } return `<path d="M${x} ${130 - high}V${130 - low}" stroke="${c}" stroke-width="4.4"/><path d="M${x} ${130 - top}V${130 - foot}" stroke="${c}" stroke-width="13.2"/>`; }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><rect width="180" height="180" rx="38" fill="#18243a"/><g transform="translate(12.8 14.3) scale(1.16)">${out}</g></svg>`;
  }
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)"), root = document.documentElement;
  const turn = (v) => Math.log10(v) * 360, at = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return `${(500 + r * Math.cos(a)).toFixed(2)} ${(500 + r * Math.sin(a)).toFixed(2)}`; };
  const sheet = (inner) => `<svg viewBox="0 0 1000 1000" aria-hidden="true" fill="none" stroke="currentColor">${inner}</svg>`, circle = (r, w) => `<circle cx="500" cy="500" r="${r}" stroke-width="${w}"/>`;
  const figure = (text, r, deg, size) => `<text x="500" y="${500 - r}" transform="rotate(${deg.toFixed(3)} 500 500)" font-size="${size}" text-anchor="middle" fill="currentColor" stroke="none">${text}</text>`;
  // a scale from 1 to 10 once round; `way` is 1 for marks that point outwards, -1 for inwards
  function scale(r, way, small) {
    const fine = [[], [], []]; let text = "";
    const step = small ? [[1, 10, .5]] : [[1, 2, .01], [2, 5, .02], [5, 10, .05]];
    step.forEach(([from, to, by]) => { for (let i = 0, n = Math.round((to - from) / by); i < n; i++) { const v = from + i * by, k = Math.round(v * 100), rank = small ? (k % 100 ? 1 : 2) : k % 100 === 0 ? 2 : k % (k < 200 ? 10 : 50) === 0 ? 2 : k % (k < 500 ? (k < 200 ? 5 : 10) : 10) === 0 ? 1 : 0; fine[rank].push(`M${at(r, turn(v))}L${at(r + way * (small ? [0, 22, 40] : [9, 15, 23])[rank], turn(v))}`); } });
    if (!small) { for (const v of [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5]) text += figure(v, way > 0 ? r + 29 : r - 41, turn(v), v % 1 ? 13 : 20); for (const [name, v] of [["φ", 1.6180], ["e", 2.7183], ["π", 3.1416]]) { fine[1].push(`M${at(r + way * 26, turn(v))}L${at(r, turn(v))}`); text += figure(name, way > 0 ? r + 31 : r - 43, turn(v) + (name === "φ" ? 1.9 : 0), 15); } }
    return `<path d="${fine[0].join("")}" stroke-width=".9"/><path d="${fine[1].join("")}" stroke-width="${small ? 7 : 1.2}"/><path d="${fine[2].join("")}" stroke-width="${small ? 10 : 1.9}"/>${text}`;
  }
  // the years: ten per cent each, ten times the money every lap
  function years(small) {
    const lap = 24.1589, last = small ? 48 : 72, inner = small ? 262 : 218, width = small ? 66 : 47, r = (n) => inner + n / lap * width, deg = (n) => n / lap * 360; let line = "", dots = "", text = "";
    for (let n = 0; n <= last * 4; n++) line += `${n ? "L" : "M"}${at(r(n / 4), deg(n / 4))}`;
    if (!small) for (let n = 0; n <= last; n++) { const big = n % 5 === 0, [x, y] = at(r(n), deg(n)).split(" "); dots += `<circle cx="${x}" cy="${y}" r="${big ? 4.2 : 1.9}"/>`; if (big && n) text += figure(n, r(n) + 9, deg(n), 13); }
    return `<path d="${line}" stroke-width="${small ? 7 : 1.3}"/><g fill="currentColor" stroke="none">${dots}</g>${text}`;
  }
  /* Three sheets: the outer scale, the inner scale with its years, and what stands still. */
  function dial(box, { small = false, name = null } = {}) {
    const R = small ? 418 : 428, HAIR = 312;
    box.innerHTML = `<div class="dial-turn">${sheet(scale(R, 1, small) + (small ? "" : circle(R + 2, 1)))}</div><div class="dial-turn">${sheet(scale(R - 6, -1, small) + years(small) + (small ? "" : circle(R - 4, 1)))}</div><div class="dial-still">${sheet(small ? circle(470, 9) + circle(218, 7) : circle(492, 2.2) + circle(485, .8) + circle(372, .8) + circle(196, 1.6) + circle(189, .7) + `<path d="M${at(196, HAIR)}L${at(492, HAIR)}" stroke-width="1.6"/><path d="M${at(356, HAIR - 1.9)}L${at(478, HAIR - 1.4)}L${at(478, HAIR + 1.4)}L${at(356, HAIR + 1.9)}Z" stroke-width="1"/>`)}</div>${name ? `<div class="dial-name">${name}</div>` : ""}${small ? "" : '<div class="dial-read"></div>'}`;
    const [a, b] = box.querySelectorAll(".dial-turn"), out = box.querySelector(".dial-read"); let seen = false, frame = 0, last = null, time = 0, y = window.scrollY, slide = 0, told = "";
    const show = () => { const p = -time * 1.5, q = time * 1.1 + slide; a.style.transform = `rotate(${p.toFixed(3)}deg)`; b.style.transform = `rotate(${q.toFixed(3)}deg)`; if (out) { const v = Math.pow(10, ((((q - p) % 360) + 360) % 360) / 360).toFixed(3); if (v !== told) out.textContent = `× ${told = v}`; } };
    const step = (now) => { frame = 0; if (!seen || document.hidden) { last = null; return; } const dt = last === null ? 0 : Math.min(.1, (now - last) / 1000); last = now; if (root.dataset.covered !== "true") { time += dt; const goal = window.scrollY; slide += (goal - y) * .045 * Math.min(1, dt * 5); y += (goal - y) * Math.min(1, dt * 5); show(); } frame = window.requestAnimationFrame(step); };
    const go = () => { if (seen && !document.hidden && !frame && !calm.matches) frame = window.requestAnimationFrame(step); }; time = small ? 40 : 14; show();
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(box); document.addEventListener("visibilitychange", go);
  }

  function press() {
    const water = document.createElement("div"); water.className = "water"; water.setAttribute("aria-hidden", "true"); water.style.color = "var(--navy)";
    water.innerHTML = '<div class="water-seal dial"></div>'; document.body.prepend(water); dial(water.firstChild, { name: "李威然" });
    const edge = document.createElement("a"); edge.className = "edge-mark"; edge.href = "index.html#author"; edge.innerHTML = `${w({ line: 5 })}<span></span>`; document.body.append(edge); const name = edge.querySelector("span");
    const say = () => { const zh = document.documentElement.lang.startsWith("zh"); name.textContent = zh ? "李威然" : "Weiran Li"; edge.setAttribute("aria-label", zh ? "李威然，关于我" : "Weiran Li, about me"); }; say(); document.addEventListener("linomics-language-change", say);
    const foot = document.querySelector(".site-footer > div"); if (foot) { const marks = document.createElement("div"); marks.className = "foot-marks"; marks.setAttribute("aria-hidden", "true"); marks.innerHTML = `${w()}<div class="foot-dial dial"></div>`; foot.append(marks); dial(marks.querySelector(".dial"), { small: true, name: "李威然" }); }
    // light ink while a dark scene lies under it
    const dark = [...document.querySelectorAll(".work--glass, .work--fire, .work--blind")]; let queued = false;
    const shade = () => { queued = false; const y = window.innerHeight / 2, still = root.classList.contains("night-still") && document.querySelector(".night")?.getBoundingClientRect().bottom > y; const last = document.querySelector(".close"), evening = last && (root.classList.contains("night-still") || calm.matches) && last.getBoundingClientRect().top < y; edge.classList.toggle("on-dark", still || evening || dark.some((d) => { const b = d.getBoundingClientRect(); return b.top < y && b.bottom > y && (d.matches(".work--glass, .work--blind.is-material") || d.dataset.dark === "true"); })); };
    const ask = () => { if (!queued) { queued = true; window.requestAnimationFrame(shade); } }; window.addEventListener("scroll", ask, { passive: true }); window.addEventListener("resize", ask, { passive: true }); window.setTimeout(shade, 600); shade();
    /* The tab is open for trading while the page is being looked at: the last candle of the W keeps
       moving. When the reader goes to another tab the market closes, and opens again on the way back. */
    const icon = document.querySelector('link[rel="icon"][type="image/svg+xml"]') || document.head.appendChild(Object.assign(document.createElement("link"), { rel: "icon" })); icon.type = "image/svg+xml"; let beat = 0, name_ = "";
    const paint = (last, open) => { icon.href = `data:image/svg+xml,${encodeURIComponent(tile(last, open))}`; };
    const trade = () => { if (document.hidden) return; paint([1, .72, .9, .6, .84, .66][beat++ % 6]); }; paint(1); if (!calm.matches) window.setInterval(trade, 1400);
    document.addEventListener("visibilitychange", () => { const zh = root.lang.startsWith("zh"); if (document.hidden) { name_ = document.title; document.title = zh ? "休市 · LiNomics" : "Market closed · LiNomics"; paint(.5, false); } else if (name_) { document.title = name_; name_ = ""; paint(1); } });
  }
  if (document.body) press(); else document.addEventListener("DOMContentLoaded", press, { once: true });
  return { w, dial, bars, tile };
})();
