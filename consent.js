/* Shared consent gate for every 1822 Kitchen & Bar page.
   Google Analytics 4 and Metricool stay unloaded until an explicit Accept.
   Global Privacy Control is stored as Decline. Choice lasts 180 days. */
(function () {
  'use strict';

  if (window.siteConsent) return;

  var STORAGE_KEY = '1822-consent';
  var MAX_AGE_MS = 180 * 24 * 60 * 60 * 1000;
  var METRICOOL_HASH = '2213203f465213e544535423ce13dca7';
  var memoryChoice = null;
  var trackersStarted = false;
  var lastTrigger = null;

  function configuredId() {
    var id = window.siteConfig && window.siteConfig.analyticsId;
    return /^G-[A-Z0-9]+$/.test(id || '') ? id : 'G-J75HW6R0W7';
  }

  function gpcEnabled() {
    return navigator.globalPrivacyControl === true;
  }

  function fresh(record) {
    if (!record || (record.choice !== 'accepted' && record.choice !== 'declined')) return null;
    if (!record.expires || Date.now() > record.expires) return null;
    return record;
  }

  function readChoice() {
    var raw = null;
    var storageFailed = false;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      storageFailed = true;
    }
    if (storageFailed) raw = memoryChoice ? JSON.stringify(memoryChoice) : null;
    if (!raw) return null;
    try {
      var record = fresh(JSON.parse(raw));
      if (!record) {
        try { localStorage.removeItem(STORAGE_KEY); } catch (error) {}
        memoryChoice = null;
        return null;
      }
      memoryChoice = record;
      return record;
    } catch (error) {
      try { localStorage.removeItem(STORAGE_KEY); } catch (ignore) {}
      memoryChoice = null;
      return null;
    }
  }

  function writeChoice(choice, source, extra) {
    var record = {
      choice: choice,
      analytics: choice === 'accepted',
      source: source,
      acknowledged: !(extra && extra.acknowledged === false),
      overrideGpc: !!(extra && extra.overrideGpc),
      savedAt: new Date().toISOString(),
      expires: Date.now() + MAX_AGE_MS
    };
    memoryChoice = record;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(record)); } catch (error) {}
    return record;
  }

  function analyticsAllowed() {
    var choice = readChoice();
    if (!choice || choice.choice !== 'accepted') return false;
    if (gpcEnabled() && choice.overrideGpc !== true) return false;
    return true;
  }

  function expireCookie(name) {
    var host = location.hostname;
    var domains = ['', host, host ? '.' + host : ''];
    var parts = host.split('.');
    if (parts.length >= 2) domains.push('.' + parts.slice(-2).join('.'));
    domains.forEach(function (domain) {
      var cookie = name + '=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
      if (domain) cookie += '; domain=' + domain;
      document.cookie = cookie;
      document.cookie = cookie + '; Secure';
    });
  }

  function clearNonEssential() {
    var names = [];
    (document.cookie || '').split(';').forEach(function (part) {
      var name = part.split('=')[0].trim();
      if (name) names.push(name);
    });
    ['_ga', '_gid', '_gat', '_ga_' + configuredId().slice(2)].forEach(function (name) {
      if (names.indexOf(name) === -1) names.push(name);
    });
    names.forEach(expireCookie);
    [localStorage, sessionStorage].forEach(function (storage) {
      var found = [];
      try {
        for (var i = 0; i < storage.length; i++) found.push(storage.key(i));
      } catch (error) {
        return;
      }
      found.forEach(function (key) {
        if (!key || key === STORAGE_KEY) return;
        if (/ga|gid|gat|metricool|metri|betracker|mtc|_ga/i.test(key)) storage.removeItem(key);
      });
    });
  }

  function loadGa(id) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    // Query strings and form values are deliberately excluded from analytics.
    window.gtag('config', id, { page_location: location.origin + location.pathname });
    var script = document.createElement('script');
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    script.async = true;
    script.setAttribute('data-consent-script', 'ga4');
    document.head.appendChild(script);
  }

  function loadMetricool() {
    if (window.__rivaMetricoolLoaded) return;
    window.__rivaMetricoolLoaded = true;
    var script = document.createElement('script');
    script.src = 'https://tracker.metricool.com/resources/be.js';
    script.async = true;
    script.setAttribute('data-consent-script', 'metricool');
    script.onload = function () {
      if (window.beTracker && window.beTracker.t) window.beTracker.t({ hash: METRICOOL_HASH });
    };
    document.head.appendChild(script);
  }

  function loadTrackers() {
    if (trackersStarted || !analyticsAllowed()) return;
    var id = (window.siteConfig && window.siteConfig.analyticsId) || '';
    var host = location.hostname;
    var apex = host === '1822kitchenandbar.com';
    var live = !!(window.siteConfig && window.siteConfig.mode === 'live' && apex);
    var ga = live && /^G-[A-Z0-9]+$/.test(id);
    var metricool = apex || host === 'www.1822kitchenandbar.com';
    if (!ga && !metricool) return;
    trackersStarted = true;
    delete window['ga-disable-' + configuredId()];
    if (ga) loadGa(id);
    if (metricool) loadMetricool();
  }

  function ensureStyles() {
    if (document.getElementById('consent-styles')) return;
    var style = document.createElement('style');
    style.id = 'consent-styles';
    style.textContent = [
      '.consent-banner{position:fixed;left:0;right:0;bottom:0;z-index:70;max-height:85vh;overflow:auto;padding:1rem clamp(1rem,3vw,2rem) calc(1rem + env(safe-area-inset-bottom));background:#f3efe6;color:#241c17;border-top:1px solid rgba(36,28,23,.16);box-shadow:0 -8px 24px rgba(36,28,23,.12)}',
      '.consent-banner,.consent-banner *{box-sizing:border-box}',
      '.consent-inner{width:min(70rem,100%);margin:0 auto}',
      '.consent-title{margin:0 0 .35rem;font-family:"Source Serif 4",Georgia,serif;font-size:1.35rem;font-weight:500;line-height:1.2}',
      '.consent-banner p{margin:0;max-width:68ch;line-height:1.5}',
      '.consent-actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:.9rem}',
      '.consent-actions button{flex:1 1 12rem;min-height:48px;padding:.7rem 1.15rem;border:1px solid #2a211c;background:#2a211c;color:#f3efe6;font:inherit;font-weight:500;line-height:1.2;cursor:pointer}',
      '.consent-actions button:hover{background:#0d1b3d;border-color:#0d1b3d}',
      '.consent-policy{display:inline-flex;align-items:center;min-height:44px;margin-top:.35rem;color:#241c17;font-weight:500}',
      '.consent-banner a:focus-visible{outline:3px solid #241c17;outline-offset:3px}',
      '.consent-banner button:focus-visible{outline:3px solid #f3efe6;outline-offset:3px;box-shadow:0 0 0 2px #241c17}',
      '.visually-hidden{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}'
    ].join('');
    document.head.appendChild(style);
  }

  function statusNode() {
    var node = document.getElementById('consent-status');
    if (node) return node;
    node = document.createElement('div');
    node.id = 'consent-status';
    node.className = 'visually-hidden';
    node.setAttribute('role', 'status');
    node.setAttribute('aria-live', 'polite');
    document.body.appendChild(node);
    return node;
  }

  function announce(message) {
    var node = statusNode();
    node.textContent = '';
    node.textContent = message;
  }

  function removeBanner() {
    var existing = document.getElementById('consent-banner');
    if (existing) existing.remove();
    document.body.style.paddingBottom = '';
  }

  function focusMain() {
    var main = document.getElementById('main');
    if (!main || !main.focus) return;
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus();
  }

  function showBanner(mode) {
    ensureStyles();
    removeBanner();
    var choice = readChoice();
    var banner = document.createElement('div');
    banner.id = 'consent-banner';
    banner.className = 'consent-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-modal', mode === 'settings' ? 'true' : 'false');
    banner.setAttribute('aria-labelledby', 'consent-title');
    banner.setAttribute('aria-describedby', 'consent-desc');
    banner.setAttribute('data-mode', mode);
    banner.setAttribute('tabindex', '-1');

    var inner = document.createElement('div');
    inner.className = 'consent-inner';
    var title = document.createElement('p');
    title.id = 'consent-title';
    title.className = 'consent-title';
    title.textContent = 'Your Cookie Choices';
    var desc = document.createElement('p');
    desc.id = 'consent-desc';
    var sentences = [
      'We use optional analytics to understand visits to this website. Google Analytics 4 and Metricool do not load unless you choose Accept. Decline leaves them off. You can change this choice at any time from Cookie Settings in the footer.'
    ];
    if (choice && choice.choice) {
      sentences.push(choice.choice === 'accepted' ? 'Current Choice: Accept.' : 'Current Choice: Decline.');
    }
    if (gpcEnabled()) {
      sentences.push('Your browser sent Global Privacy Control. We treat that signal as Decline unless you explicitly choose Accept here.');
    }
    desc.textContent = sentences.join(' ');

    var actions = document.createElement('div');
    actions.className = 'consent-actions';
    var accept = document.createElement('button');
    accept.type = 'button';
    accept.className = 'consent-choice';
    accept.textContent = 'Accept';
    var decline = document.createElement('button');
    decline.type = 'button';
    decline.className = 'consent-choice';
    decline.textContent = 'Decline';
    accept.addEventListener('click', function () { applyChoice('accepted', mode); });
    decline.addEventListener('click', function () { applyChoice('declined', mode); });
    actions.appendChild(accept);
    actions.appendChild(decline);

    var policy = document.createElement('a');
    policy.className = 'consent-policy';
    policy.href = '/privacy-policy/';
    policy.textContent = 'Privacy Policy';

    inner.appendChild(title);
    inner.appendChild(desc);
    inner.appendChild(actions);
    inner.appendChild(policy);
    banner.appendChild(inner);

    var skip = document.querySelector('a.skip');
    if (skip && skip.parentNode) skip.insertAdjacentElement('afterend', banner);
    else document.body.insertBefore(banner, document.body.firstChild);
    document.body.style.paddingBottom = (banner.offsetHeight || 0) + 'px';

    if (mode === 'settings') {
      banner.focus();
    } else {
      announce('Your Cookie Choices are available. Analytics stay off until you choose Accept.');
    }
  }

  function applyChoice(choice, mode) {
    var hadScripts = !!document.querySelector('script[data-consent-script]');
    writeChoice(choice, 'explicit', {
      acknowledged: true,
      overrideGpc: choice === 'accepted' && gpcEnabled()
    });
    if (choice === 'declined') {
      window['ga-disable-' + configuredId()] = true;
      clearNonEssential();
      announce('Declined. Analytics stay off.');
      if (hadScripts) {
        location.reload();
        return;
      }
    } else {
      announce('Accepted. Analytics can load on the public website.');
      loadTrackers();
    }
    var trigger = lastTrigger;
    removeBanner();
    if (mode === 'settings' && trigger && trigger.focus) trigger.focus();
    else focusMain();
  }

  function openSettings(trigger) {
    lastTrigger = trigger || null;
    showBanner('settings');
  }

  function trapTab(event, banner) {
    var items = banner.querySelectorAll('button, a[href]');
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];
    var active = document.activeElement;
    if (event.shiftKey && (active === first || active === banner)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function reconcile() {
    var choice = readChoice();
    var gpc = gpcEnabled();
    if (gpc && !(choice && choice.choice === 'accepted' && choice.overrideGpc === true)) {
      clearNonEssential();
      if (!choice) choice = writeChoice('declined', 'gpc', { acknowledged: false, overrideGpc: false });
      else if (choice.choice === 'accepted') choice = writeChoice('declined', 'gpc', { acknowledged: false, overrideGpc: false });
      return choice.acknowledged === false;
    }
    if (choice && choice.choice === 'accepted') loadTrackers();
    if (!choice || choice.acknowledged === false) return true;
    return false;
  }

  window['ga-disable-' + configuredId()] = true;
  ensureStyles();
  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var button = target.closest('[data-cookie-settings]');
    if (!button) return;
    event.preventDefault();
    openSettings(button);
  });
  document.addEventListener('keydown', function (event) {
    var banner = document.getElementById('consent-banner');
    if (!banner) return;
    if (event.key === 'Escape' && banner.getAttribute('data-mode') === 'settings') {
      event.preventDefault();
      var trigger = lastTrigger;
      removeBanner();
      if (trigger && trigger.focus) trigger.focus();
      return;
    }
    if (event.key === 'Tab' && banner.getAttribute('aria-modal') === 'true') trapTab(event, banner);
  });

  if (reconcile()) showBanner('first');

  window.siteConsent = {
    analyticsAllowed: analyticsAllowed,
    openSettings: openSettings
  };
})();
