(function () {
  'use strict';
  const config = window.siteConfig || { mode: 'draft' };
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const production = location.hostname === '1822kitchenandbar.com';
  const live = config.mode === 'live' && production;
  window.is1822Live = live;
  if (!live) {
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) robots.content = 'noindex, nofollow';
    const banner = document.createElement('div');
    banner.className = 'draft-banner';
    banner.textContent = 'DRAFT FOR REVIEW · Not published · Test information only';
    document.body.prepend(banner);
  }
  // Measurement tags load from consent.js only after an explicit Accept.
  document.documentElement.dataset.localPreview = String(local);
})();
