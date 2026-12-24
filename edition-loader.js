/* Production edition: the selected waterway photographs + original 36s light.
   Experimental query-driven art/edition/motion choices are not published. */
(() => {
  'use strict';
  document.body.dataset.edition = 'motion';
  document.body.dataset.motion = 'light';
  window.LiNomicsArtworkReady = Promise.resolve();
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.data?.type !== 'linomics-motion-control') return;
    if (['play', 'pause'].includes(event.data.action)) document.body.dataset.motionPaused = String(event.data.action === 'pause');
  });
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = 'motion.css';
  const stylesReady = new Promise((resolve, reject) => {
    stylesheet.onload = resolve;
    stylesheet.onerror = reject;
  });
  stylesReady.catch(() => {});
  document.head.append(stylesheet);
  const load = file => new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = file;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  const boot = () => stylesReady.then(() => load('shader-light.js')).then(() => load('background.js?v=3')).catch(() => {
    document.body.dataset.renderer = 'fallback';
    window.parent.postMessage?.({ type: 'linomics-renderer', motion: 'light', state: 'fallback' }, '*');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
