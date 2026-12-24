/* The sign of the blog. The candles over the city come down, stand for a moment as a small chart,
   and lock, bar by bar, into the words that say what this place is. Then the words go back to
   trading and close as the next ones, in the same place, so that nothing has to be stacked.
   Every phrase is cut out of the page's own type as upright bars. */
window.LiNomicsSign = (section, link) => {
  const clamp = (v) => Math.max(0, Math.min(1, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2, snap = (t) => 1 + 2.3 * (t - 1) ** 3 + 1.3 * (t - 1) ** 2;
  const word = link.querySelector(".sign-word"), canvas = document.createElement("canvas"), pen = canvas.getContext("2d"), STEPS = 16, INK = [255, 246, 232];
  const tints = [[255, 205, 138], [160, 200, 255]].map((from) => Array.from({ length: STEPS + 1 }, (_, i) => `rgb(${from.map((v, k) => Math.round(mix(v, INK[k], i / STEPS * .80))).join()})`));
  canvas.className = "sign-canvas"; canvas.setAttribute("aria-hidden", "true"); section.append(canvas);
  const PHRASES = { zh: ["金融博客", "涨跌人人看", "我写为什么"], en: ["Finance Blog", "Price moves.", "I write why."] }, STAY = [10, 2.6, 3.4];
  const FLY = 1.15, LOCK = 2.0, SHUT = 1.12, OPEN = .67, TRADE = .8, round = STAY.map((s) => SHUT + s + OPEN + TRADE), whole = round.reduce((a, b) => a + b); let plate = null, chart = null, began = null, wait = 0, wide = false, scale = 1;
  const noise = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

  function cut(dpr) {
    const box = canvas.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(word); const b = range.getBoundingClientRect(), style = getComputedStyle(word), size = parseFloat(style.fontSize), key = [word.textContent, box.width, box.height, b.left - box.left, b.top - box.top, size].map((v) => typeof v === "number" ? v.toFixed(1) : v).join(); if (plate?.key === key) return;
    scale = Math.min(2, dpr); canvas.width = Math.round(box.width * scale); canvas.height = Math.round(box.height * scale);
    const phrases = PHRASES[document.documentElement.lang.startsWith("zh") ? "zh" : "en"], right = b.left + b.width / 2 > box.width / 2, room = right ? b.width * 1.6 : box.right - b.left - 16, pitch = Math.max(1.5, size / 36), x0 = b.left - box.left;
    const signs = phrases.map((text) => {
      const k = 4, c = document.createElement("canvas"), p = c.getContext("2d", { willReadFrequently: true }), font = (z) => `${style.fontWeight} ${z}px ${style.fontFamily}`; p.font = font(size); const wide = p.measureText(text).width, fit = Math.min(1, room / wide), width = wide * fit, m = p.measureText(text).fontBoundingBoxAscent;
      const w = c.width = Math.ceil(width * k), h = c.height = Math.ceil(b.height * k); p.scale(k, k); p.font = font(size * fit); p.fillText(text, 0, m);
      const d = p.getImageData(0, 0, w, h).data, count = Math.ceil(width / pitch), bars = [];
      for (let i = 0; i < count; i++) {
        const from_ = Math.floor(i * pitch * k), to_ = Math.min(w, Math.ceil((i + .9) * pitch * k)), runs = []; let from = -1;
        for (let y = 0; y <= h; y++) { let sum = 0; if (y < h) for (let x = from_; x < to_; x++) sum += d[(y * w + x) * 4 + 3]; const on = y < h && sum > 95 * (to_ - from_); if (on && from < 0) from = y; if (!on && from >= 0) { if (runs.length && from - runs[runs.length - 1][1] < k * .8) runs[runs.length - 1][1] = y; else runs.push([from, y]); from = -1; } }
        bars.push(runs.filter(([a, z]) => z - a > k * .7).map(([a, z]) => [a / k, z / k]));
      }
      return { bars, x: right ? x0 + b.width - width : x0, width };
    });
    const ink = signs[0].bars.flat(); plate = { key, signs, x: x0, y: b.top - box.top, w: b.width, pitch, high: Math.min(...ink.map((r) => r[0])), low: Math.max(...ink.map((r) => r[1])), groups: Math.floor(b.width / pitch / 4), left: Math.min(...signs.map((q) => q.x)), right: Math.max(...signs.map((q) => q.x + q.width)) };
  }
  // the candles now over the city, as many as the word has room for
  function take(candles) {
    const all = candles(), box = canvas.getBoundingClientRect(); if (all.length < 6) return false; const n = plate.groups, top = Math.max(...all.map((s) => s.c.high)), foot = Math.min(...all.map((s) => s.c.low)), y = (v) => mix(plate.low, plate.high, (v - foot) / (top - foot));
    chart = Array.from({ length: n }, (_, g) => { const s = all[Math.round(g / Math.max(1, n - 1) * (all.length - 1))], c = s.c, at = (v) => [mix(s.a[0], s.b[0], v / c.high) - box.left, mix(s.a[1], s.b[1], v / c.high) - box.top]; return { tint: c.dir > 0 ? 0 : 1, body: [y(c.top), y(c.foot)], wick: [y(c.high), y(c.low)], sky: [at(c.top), at(c.foot)], skyWick: [at(c.high), at(c.low)], half: s.half, late: (1 - g / n) * .42 + noise(g) * .16 }; }); return true;
  }
  // which phrase is up, and how far into its turn
  function turn(clock) { let t = clock - began - LOCK; if (t < 0) return { k: 0, t }; t %= whole; let k = 0; while (t >= round[k]) t -= round[k++]; return { k, t }; }
  function paint(clock) {
    const T = clock - began, { x: X, y: Y, pitch, signs, groups, high, low } = plate, flying = T < FLY + .7, { k, t } = turn(clock), { bars, x: own } = signs[k], count = bars.length, shutAt = SHUT + STAY[k];
    pen.setTransform(scale, 0, 0, scale, 0, 0); if (flying || wide) pen.clearRect(0, 0, canvas.width, canvas.height); else pen.clearRect(plate.left - 14, Y + high - 34, plate.right - plate.left + 28, low - high + 68); wide = flying;
    const sweep = ((clock * .30) % 1.7 - .3) * count; let last = -1;
    for (let i = 0; i < count; i++) {
      const u = Math.min(groups - .001, i / count * groups), g = Math.floor(u), part = u - g, spare = part >= .75, lead = g !== last, s = chart[g], late = i / count * .5; last = g;
      const L = t < 0 ? 0 : t < shutAt ? snap(clamp((t - late) / .62)) : 1 - ease(clamp((t - shutAt - late * .5) / .42)), near = clamp(L), F = flying ? ease(clamp((T - s.late) / FLY)) : 1, shown = flying ? clamp((T - s.late) / .16) : 1; if (!shown) continue;
      const jump = (1 - near) * F * (low - high) * .055 * (Math.sin(clock * 7 + g * 1.9) + .6 * Math.sin(clock * 12.3 + g * 4.1)), glint = Math.max(0, 1 - Math.abs(i - sweep) / 9), tick = noise(i * 3.1 + Math.floor(clock * 5 + noise(i) * 5)), lit = near * (.88 + .12 * tick);
      pen.fillStyle = tints[s.tint][Math.round(clamp(near * (1 - glint * .75) * (tick > .93 ? .35 : 1)) * STEPS)];
      const bar = (seat, to, sky, thick, runTop, runFoot, alpha) => {
        let x = mix(X + seat * pitch, own + i * pitch, L), w = mix(pitch * thick, pitch * .74, near), y0 = mix(to[0] + jump, runTop, L) + Y, y1 = mix(to[1] + jump, runFoot, L) + Y;
        if (F < 1) { const f = F * F * .4 + F * .6, bend = Math.sin(F * Math.PI) * (noise(g + 9) - .3) * 46; x = mix(sky[0][0] + (part * 4 - 1.5) * s.half * .5, x, F) + bend; w = mix(Math.max(1, s.half * .5 * thick), w, F); y0 = mix(sky[0][1], y0, f); y1 = mix(sky[1][1], y1, f); }
        const h = Math.max(.9, y1 - y0); if (near < .98) { pen.globalAlpha = alpha * shown * .13 * (1 - near); pen.fillRect(x - 2, y0 - 2, w + 4, h + 4); } pen.globalAlpha = alpha * shown * (near > .5 ? lit + (1 - near) : .95); pen.fillRect(x, y0, w, h);
      };
      const runs = bars[i], n = runs.length, seat = g * 4 + (spare ? 1.5 : part * 4), mid = (s.body[0] + s.body[1]) / 2;
      // while trading, the last bars of each four rest behind the wick, so the candles stand apart
      if (n) runs.forEach(([a, z], r) => bar(seat, [mix(s.body[0], s.body[1], r / n), mix(s.body[0], s.body[1], (r + 1) / n)], [[s.sky[0][0], mix(s.sky[0][1], s.sky[1][1], r / n)], [s.sky[1][0], mix(s.sky[0][1], s.sky[1][1], (r + 1) / n)]], 1.04, a, z, spare ? near : 1));
      else if (!spare && near < 1) bar(seat, s.body, s.sky, 1.04, mid, mid, 1 - near);
      if (lead && near < 1) bar(g * 4 + 1.3, s.wick, s.skyWick, .42, mid, mid, (1 - near) * .9);
    }
    pen.globalAlpha = 1;
  }
  const wipe = () => { pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, canvas.width, canvas.height); };
  // pointing at it turns it to the next phrase
  let poked = false; link.addEventListener("pointerenter", () => { poked = true; });
  return {
    frame({ clock, on, quiet, away, dpr, candles }) {
      link.classList.toggle("is-on", on || quiet); canvas.classList.toggle("is-on", on); if (quiet) return;
      if (!on) { if (began !== null) wipe(); began = null; wait = clock + (away ? 1.9 : .5); return; }
      if (began === null) { if (clock < wait) return; cut(dpr); if (!plate.signs[0].bars.flat().length || !take(candles)) { wait = clock + .5; return; } began = clock; }
      let { k, t } = turn(clock); if (poked) { const shut = SHUT + STAY[k]; if (t > SHUT + .3 && t < shut) { began -= shut - t; ({ k, t } = turn(clock)); } poked = false; }
      // a fresh piece of the market each time, taken while the bars are still letters
      if (t > SHUT + STAY[k] - .1 && t < SHUT + STAY[k]) take(candles);
      paint(clock);
    },
    reset() { wipe(); plate = null; began = null; },
  };
};
