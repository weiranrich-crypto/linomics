(async () => {
if (window.LiNomicsArtworkReady) await window.LiNomicsArtworkReady;
window.LiNomicsArtwork?.apply();

const languageToggle = document.getElementById("language-toggle");
const languageStorageKey = "linomics-language";
const translatedText = [...document.querySelectorAll("[data-zh]")].map((element) => ({
  element,
  english: [...element.childNodes].map((node) => node.cloneNode(true)),
  chinese: element.dataset.zh,
}));
const translatedAttributes = [
  ["data-zh-label", "aria-label"],
  ["data-zh-alt", "alt"],
  ["data-zh-content", "content"],
].flatMap(([source, target]) => [...document.querySelectorAll(`[${source}]`)].map((element) => ({
  element,
  target,
  english: element.getAttribute(target),
  chinese: element.getAttribute(source),
})));

function getSavedLanguage() {
  const requested = new URLSearchParams(window.location.search).get("lang");
  if (requested === "zh" || requested === "en") return requested;
  try {
    return window.localStorage.getItem(languageStorageKey) === "zh" ? "zh" : "en";
  } catch {
    return "en";
  }
}

let language = getSavedLanguage();

function setLanguage(nextLanguage) {
  language = nextLanguage === "zh" ? "zh" : "en";
  const isChinese = language === "zh";
  document.documentElement.lang = isChinese ? "zh-CN" : "en";

  translatedText.forEach(({ element, english, chinese }) => {
    if (isChinese) {
      element.textContent = chinese;
    } else {
      element.replaceChildren(...english.map((node) => node.cloneNode(true)));
    }
  });
  translatedAttributes.forEach(({ element, target, english, chinese }) => {
    element.setAttribute(target, isChinese ? chinese : english);
  });

  if (languageToggle) {
    languageToggle.textContent = isChinese ? "EN" : "中文";
    languageToggle.lang = isChinese ? "en" : "zh-CN";
    languageToggle.setAttribute("aria-pressed", String(isChinese));
    languageToggle.setAttribute("aria-label", isChinese ? "Switch to English" : "Switch to Chinese");
  }

  // A query parameter also preserves the selection between local file pages.
  document.querySelectorAll("a[href]").forEach((link) => {
    const href = link.getAttribute("href");
    if (!/\.html(?:[?#]|$)/i.test(href)) return;
    const url = new URL(href, document.baseURI);
    if (url.protocol !== window.location.protocol || url.host !== window.location.host) return;
    url.searchParams.set("lang", language);
    const edition = document.body.dataset.edition;
    if (["folio", "gallery", "ledger"].includes(edition)) url.searchParams.set("edition", edition);
    const motion = document.body.dataset.motion;
    if (["light", "silk", "flow"].includes(motion)) url.searchParams.set("motion", motion);
    const art = document.body.dataset.art;
    if (["mechanism", "reality", "engraving", "capital", "trade", "industry", "retail", "resources", "landforms", "waterways"].includes(art)) {
      url.searchParams.set("art", art);
      url.searchParams.set("motion", "light");
      url.searchParams.delete("edition");
    }
    link.href = url.href;
  });

  try {
    window.localStorage.setItem(languageStorageKey, language);
  } catch {
    // Translation remains available when browser storage is disabled.
  }
  document.dispatchEvent(new Event("linomics-language-change"));
}

languageToggle?.addEventListener("click", () => {
  setLanguage(language === "en" ? "zh" : "en");
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("lang", language);
    window.history.replaceState(null, "", url);
  } catch {
    // Some local-file browsers restrict history updates.
  }
});

setLanguage(language);

const openMenu = document.getElementById("open-menu");
const closeMenu = document.getElementById("close-menu");
const mobileNav = document.getElementById("mobile-nav");

function setMenu(open) {
  mobileNav.dataset.open = String(open);
  mobileNav.inert = !open;
  openMenu.setAttribute("aria-expanded", String(open));
}

setMenu(false);
openMenu.addEventListener("click", () => setMenu(true));
closeMenu.addEventListener("click", () => setMenu(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mobileNav.dataset.open === "true") {
    setMenu(false);
    openMenu.focus();
  }
});

mobileNav.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => setMenu(false));
});

const waveText = document.getElementById("hero-wave-text");
const hero = document.querySelector(".home-hero");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const aboutIntro = document.querySelector(".author-intro-motion");
let cueAboutEntrance = () => aboutIntro?.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "center" });
if (aboutIntro && "IntersectionObserver" in window && !reducedMotion.matches) {
  function prepareAboutTitle() {
    const title = aboutIntro.querySelector(".author-title-base");
    // Keep native kerning for the simple heading; no miniature is mounted.
    if (document.body.dataset.aboutTitle === "plain") {
      aboutIntro.classList.add("is-motion-ready");
      return;
    }
    const text = title.textContent;
    const glyphs = [...text].map((character, index) => {
      const glyph = document.createElement("span");
      glyph.className = "author-glyph";
      glyph.style.setProperty("--glyph-index", String(index));
      glyph.textContent = character === " " ? "\u00a0" : character;
      return glyph;
    });
    title.replaceChildren(...glyphs);
    aboutIntro.classList.add("is-motion-ready");
  }

  function revealAbout() {
    if (aboutIntro.classList.contains("is-entered")) return;
    aboutIntro.classList.add("is-entered");
  }

  prepareAboutTitle();
  document.addEventListener("linomics-language-change", prepareAboutTitle);
  const aboutObserver = new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    revealAbout();
    observer.unobserve(aboutIntro);
  }, { threshold: .3, rootMargin: "0px 0px -10% 0px" });
  aboutObserver.observe(aboutIntro);

  let replayObserver = null;
  let replayGeneration = 0;
  cueAboutEntrance = () => {
    const generation = ++replayGeneration;
    aboutObserver.disconnect();
    replayObserver?.disconnect();
    aboutIntro.classList.remove("is-entered");
    replayObserver = new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        if (generation === replayGeneration) revealAbout();
      }));
      observer.disconnect();
    }, { threshold: .5 });
    replayObserver.observe(aboutIntro);
    aboutIntro.scrollIntoView({ behavior: "smooth", block: "center" });
  };
}

// Only the owning comparison frame can cue its local demonstration.
const previewHomepage = () => document.body.dataset.art ? `art-${document.body.dataset.art}.html` : document.body.dataset.motion ? `motion-${document.body.dataset.motion}.html` : `preview-${document.body.dataset.edition}.html`;
window.addEventListener("message", (event) => {
  if (event.source !== window.parent || event.data?.type !== "linomics-preview" || !document.body.dataset.edition) return;
  if (event.data.action === "top") {
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "auto" : "smooth" });
  } else if (event.data.action === "about") {
    if (aboutIntro) cueAboutEntrance();
    else window.location.href = new URL(`${previewHomepage()}?lang=${language}#author`, document.baseURI).href;
  } else if (event.data.action === "journal") {
    const journal = document.getElementById("journal");
    if (journal) journal.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "start" });
    else window.location.href = new URL(`${previewHomepage()}?lang=${language}#journal`, document.baseURI).href;
  } else if (["blogs", "article"].includes(event.data.action)) {
    const page = event.data.action === "blogs" ? "blogs.html" : "mixue-ipo.html";
    const variant = document.body.dataset.art ? `art=${document.body.dataset.art}&motion=light` : document.body.dataset.motion ? `motion=${document.body.dataset.motion}` : `edition=${document.body.dataset.edition}`;
    window.location.href = new URL(`${page}?lang=${language}&${variant}`, document.baseURI).href;
  }
});

// Local file frames have opaque origins: report only this known page's view,
// and let the review hub validate the sending frame by its Window reference.
if (document.body.dataset.edition && window.parent !== window) {
  const reportPreviewView = () => {
    const filename = window.location.pathname.split("/").pop();
    const view = filename === "blogs.html" ? "blogs" : ["mixue-ipo.html", "daves-hot-chicken.html", "pop-mart.html"].includes(filename) ? "article" : window.location.hash === "#journal" ? "journal" : window.location.hash.startsWith("#author") ? "about" : "home";
    window.parent.postMessage?.({ type: "linomics-preview-state", edition: document.body.dataset.art || document.body.dataset.motion || document.body.dataset.edition, view }, "*");
  };
  window.addEventListener("hashchange", reportPreviewView);
  reportPreviewView();
}

if (waveText && hero) {
  const wavePath = document.getElementById("hero-wave-path");
  let offset = 0;
  let unitLength = 0;
  let lastTime = null;
  let inViewport = true;

  function prepareWave() {
    const unit = (language === "zh" ? waveText.dataset.zhWaveUnit : waveText.dataset.waveUnit).replace(/ $/, "\u00a0");
    waveText.textContent = unit;
    const measured = waveText.getComputedTextLength();
    if (!Number.isFinite(measured) || measured <= 0) {
      waveText.textContent = unit.repeat(6);
      return;
    }
    unitLength = measured;
    offset %= unitLength;
    waveText.textContent = unit.repeat(Math.max(4, Math.ceil(wavePath.getTotalLength() / unitLength) + 3));
    waveText.setAttribute("startOffset", String(-offset));
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inViewport = entry.isIntersecting;
    }).observe(hero);
  }

  prepareWave();
  document.fonts?.ready.then(prepareWave);
  document.addEventListener("linomics-language-change", prepareWave);
  let resizeScheduled = false;
  window.addEventListener("resize", () => {
    if (resizeScheduled) return;
    resizeScheduled = true;
    window.requestAnimationFrame(() => {
      resizeScheduled = false;
      prepareWave();
    });
  }, { passive: true });

  function animateWave(timestamp) {
    if (lastTime === null) lastTime = timestamp;
    const elapsed = Math.min(timestamp - lastTime, 64);
    if (!reducedMotion.matches && inViewport && !document.hidden && unitLength > 0) {
      offset = (offset + elapsed * 0.026) % unitLength;
      waveText.setAttribute("startOffset", String(-offset));
    }
    lastTime = timestamp;
    window.requestAnimationFrame(animateWave);
  }

  window.requestAnimationFrame(animateWave);
}

if ("IntersectionObserver" in window && !reducedMotion.matches) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -20px 0px" });

  document.querySelectorAll(".author-panel, .author-portrait, .about-content, .about-art, .archive-entry").forEach((element) => {
    element.classList.add("will-reveal");
    revealObserver.observe(element);
  });

  if (document.body.dataset.edition) {
    const lineObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-finished");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0 });
    document.querySelectorAll(".section-line").forEach((line) => {
      line.classList.add("finish-line");
      lineObserver.observe(line);
    });
  }
}

const articleBody = document.querySelector(".article-body");
if (articleBody) {
  const progress = document.createElement("div");
  progress.className = "reading-progress";
  progress.setAttribute("aria-hidden", "true");
  document.body.append(progress);
  let scheduled = false;

  function updateReadingProgress() {
    scheduled = false;
    const rect = articleBody.getBoundingClientRect();
    const start = rect.top + window.scrollY;
    const range = Math.max(1, rect.height - window.innerHeight);
    const fraction = Math.max(0, Math.min(1, (window.scrollY - start) / range));
    progress.style.setProperty("--reading-progress", String(fraction));
  }

  function scheduleProgress() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(updateReadingProgress);
  }

  window.addEventListener("scroll", scheduleProgress, { passive: true });
  window.addEventListener("resize", scheduleProgress);
  document.addEventListener("linomics-language-change", scheduleProgress);
  document.fonts?.ready.then(scheduleProgress);
  updateReadingProgress();
}
})();
