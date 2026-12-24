/* One page is one trading day.
   LiNomicsDay    how far the day has gone on this page: 0 in the morning, 1 when the light goes.
   LiNomicsVisit  the reader's own walk through the site, kept as a price: reading on is a gain,
                  turning back a loss. It stays in this browser tab and is never sent anywhere.
   Going from an essay on the home page to its article, the picture carries over. */
(() => {
  "use strict";
  const clamp = (v) => Math.max(0, Math.min(1, v)), file = (window.location.pathname.split("/").pop() || "index.html"), closing = document.querySelector(".close"), night = document.querySelector(".night");
  let day = 0;
  const measure = () => { const y = window.scrollY, h = window.innerHeight, from = night ? night.getBoundingClientRect().bottom + y - h * .2 : 0, to = closing ? closing.getBoundingClientRect().top + y - h : document.documentElement.scrollHeight - h; day = to - from < h * .5 ? 0 : clamp((y - from) / (to - from)); };
  window.LiNomicsDay = () => day;
  window.addEventListener("scroll", measure, { passive: true }); window.addEventListener("resize", measure, { passive: true }); document.addEventListener("linomics-language-change", measure); window.addEventListener("load", measure); measure();

  /* ---- The visit ---- */
  const KEY = "linomics-visit", BEAT = 250; let v = null, y = window.scrollY, quiet = 0, held = false;
  try { v = JSON.parse(window.sessionStorage.getItem(KEY)); } catch { /* starts anew */ }
  if (v?.kind !== 1) v = { kind: 1, t: 0, p: 0, s: [], read: [] }; // s: [seconds, price, place]
  if (document.querySelector(".article-body") && !v.read.includes(file)) v.read.push(file);
  const parts = night ? [[".author-intro-motion, .author-section", ".author-title-base"], ...[...document.querySelectorAll(".work")].map((w) => [w, w.querySelector(".work-title a")]), [".about-section", "#journal-heading"]] : [];
  const place = () => { const mid = window.innerHeight / 2; if (!parts.length) return file; let at = 0; parts.forEach(([zone], i) => { for (const z of typeof zone === "string" ? document.querySelectorAll(zone) : [zone]) if (z.getBoundingClientRect().top < mid) at = i + 1; }); return `#${at}`; };
  const keep = () => { try { window.sessionStorage.setItem(KEY, JSON.stringify(v)); } catch { /* optional */ } };
  function beat() {
    if (document.hidden || held) { y = window.scrollY; return; }
    const step = (window.scrollY - y) / window.innerHeight; y = window.scrollY; quiet = step ? 0 : quiet + BEAT / 1000; if (quiet > 40) return; // gone for a coffee
    v.t += BEAT / 1000; v.p += Math.max(-6, Math.min(6, step)); const here = place(), n = v.s.length, a = v.s[n - 1], b = v.s[n - 2], now = [+v.t.toFixed(2), +v.p.toFixed(3), here];
    if (n > 1 && a[1] === now[1] && b[1] === now[1] && a[2] === here) v.s[n - 1] = now; else v.s.push(now);
    if (v.s.length > 1600) v.s = v.s.filter((_, i) => i % 2 || i > 1500);
  }
  window.setInterval(beat, BEAT); window.setInterval(() => { if (!document.hidden) keep(); }, 5000); window.addEventListener("pagehide", keep);
  const name = (key) => { const text = (el) => (el?.textContent || "").replace(/\u200b/g, "").trim(); if (key === "#0") return text(document.querySelector(".night-name")); if (key[0] === "#") { const what = parts[key.slice(1) - 1]?.[1]; return text(typeof what === "string" ? document.querySelector(what) : what); } if (key === "blogs.html") return text(document.querySelector(".primary-nav a:last-child")); return text(document.querySelector(`.work-title a[href*="${key}"]`)); };
  window.LiNomicsVisit = {
    // the walk so far in at most n equal stretches of time
    candles(n) {
      const s = v.s; if (s.length < 2) return []; const count = Math.max(6, Math.min(n, Math.floor(v.t / .5))), out = []; let i = 0, price = 0;
      for (let k = 0; k < count; k++) { const end = v.t * (k + 1) / count, c = { open: price, high: price, low: price, at: v.t * k / count, where: s[Math.min(i, s.length - 1)][2] }, seen = {};
        while (i < s.length && s[i][0] <= end + .001) { price = s[i][1]; c.high = Math.max(c.high, price); c.low = Math.min(c.low, price); seen[s[i][2]] = (seen[s[i][2]] || 0) + 1; i++; }
        // a stretch without a mark of its own lies between two marks
        c.close = price; const most = Object.entries(seen).sort((a, b) => b[1] - a[1])[0]; if (most) c.where = most[0]; c.name = name(c.where); out.push(c); }
      return out;
    },
    facts() { return { seconds: Math.round(v.t), read: v.read.length }; },
    go(key) { if (key === "#0") { window.scrollTo({ top: 0, behavior: "smooth" }); return; } if (key[0] === "#") { const z = parts[key.slice(1) - 1]?.[0]; (typeof z === "string" ? document.querySelector(z) : z)?.scrollIntoView({ behavior: "smooth", block: "start" }); return; } const link = document.querySelector(`.work-title a[href*="${key}"]`) || (key === "blogs.html" && document.querySelector(".primary-nav a:last-child")); if (link) link.click(); },
    hold(on) { if (held !== on) { held = on; y = window.scrollY; } },
  };
  // without the moving picture there is no sunrise to promise, only the way back up
  closing?.querySelector(".close-top")?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }));
  const facts = closing?.querySelector(".close-facts");
  if (facts) {
    const say = () => { const zh = document.documentElement.lang.startsWith("zh"), { seconds, read } = window.LiNomicsVisit.facts(), m = Math.floor(seconds / 60), s = seconds % 60;
      facts.replaceChildren(...[zh ? `${m ? `${m} 分 ` : ""}${s} 秒` : `${m ? `${m} min ` : ""}${s} s`, zh ? (read ? `点开了 ${read} 篇文章` : "六篇文章还没点开") : read ? `${read} ${read > 1 ? "essays" : "essay"} opened` : "None of the six essays opened yet"].map((t) => Object.assign(document.createElement("span"), { textContent: t }))); };
    say(); document.addEventListener("linomics-language-change", say); new IntersectionObserver(say, { threshold: [0, .2, .4] }).observe(closing);
  }

  /* ---- From the home page into an article and back ---- */
  const COVER = { "nvidia-ai-economics.html": "nvidia", "pop-mart.html": "popmart", "circle-stablecoin.html": "circle", "prada-versace.html": "prada", "mixue-ipo.html": "mixue", "daves-hot-chicken.html": "daves" };
  const cover = (href) => COVER[new URL(href, document.baseURI).pathname.split("/").pop()];
  const picture = (work) => work.querySelector(".work-canvas") || work.querySelector(".work-still"), clear = () => document.querySelectorAll(".work-canvas, .work-still").forEach((e) => { e.style.viewTransitionName = ""; });
  // a morph the browser gives up on is no error
  for (const k of ["pageswap", "pagereveal"]) window.addEventListener(k, (e) => { const v = e.viewTransition; if (v) for (const p of [v.ready, v.finished, v.updateCallbackDone]) p?.catch?.(() => {}); });
  if (night && "onpageswap" in window) {
    document.addEventListener("click", (e) => { const link = e.target.closest?.(".work a[href]"); if (!link) return; clear(); const key = cover(link.href); if (key) picture(link.closest(".work")).style.viewTransitionName = `cover-${key}`; }, true);
    window.addEventListener("pagereveal", (e) => { clear(); const from = window.navigation?.activation?.from?.url, key = e.viewTransition && from && cover(from); if (!key) return; const work = [...document.querySelectorAll(".work")].find((w) => cover(w.querySelector(".work-title a").href) === key), b = work?.getBoundingClientRect(); if (b && b.top < window.innerHeight && b.bottom > 0) { picture(work).style.viewTransitionName = `cover-${key}`; e.viewTransition.finished.catch(() => {}).finally(clear); } });
  }
})();
