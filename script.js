(function () {
  'use strict';

  const dialog = document.getElementById('lightbox');
  const frame = dialog && dialog.querySelector('.lightbox-frame');
  let lastTrigger = null;

  function openLightbox(trigger) {
    const source = trigger.querySelector('img');
    if (!dialog || !frame || !source) return;
    lastTrigger = trigger;
    frame.replaceChildren();
    const view = document.createElement('img');
    view.src = trigger.getAttribute('data-full') || source.currentSrc || source.src;
    view.alt = source.alt;
    view.width = source.naturalWidth || Number(source.getAttribute('width')) || 2000;
    view.height = source.naturalHeight || Number(source.getAttribute('height')) || 1300;
    frame.append(view);
    if (source.alt) dialog.setAttribute('aria-label', source.alt);
    dialog.showModal();
    const close = dialog.querySelector('[data-close]');
    if (close) close.focus();
  }

  document.querySelectorAll('[data-lightbox]').forEach(function (trigger) {
    trigger.addEventListener('click', function () {
      openLightbox(trigger);
    });
  });

  if (dialog) {
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
    });
    dialog.addEventListener('close', function () {
      if (lastTrigger) lastTrigger.focus();
    });
  }

  document.querySelectorAll('[data-load-map]').forEach(function (button) {
    button.addEventListener('click', function () {
      var holder = button.closest('[data-map-placeholder]');
      if (!holder || holder.querySelector('iframe')) return;
      var frame = document.createElement('iframe');
      frame.title = 'Map To 1822 Kitchen & Bar At 14008 Memorial Drive, Suite F, Houston, TX 77079';
      frame.src = 'https://www.google.com/maps?q=1822+Kitchen+%26+Bar,+14008+Memorial+Dr+Suite+F,+Houston,+TX+77079&output=embed';
      frame.width = '600';
      frame.height = '450';
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer-when-downgrade';
      frame.setAttribute('allowfullscreen', '');
      holder.replaceChildren(frame);
      frame.setAttribute('tabindex', '0');
      frame.focus();
    });
  });

  const menuRoot = document.querySelector('[data-menu-root]');
  if (!menuRoot) return;

  const tabs = Array.prototype.slice.call(menuRoot.querySelectorAll('[role="tab"]'));
  const groups = Array.prototype.slice.call(menuRoot.querySelectorAll('.menu-group'));

  function applyFilter(filter) {
    groups.forEach(function (group) {
      group.hidden = filter !== 'all' && group.getAttribute('data-category') !== filter;
    });
    tabs.forEach(function (tab) {
      const selected = tab.getAttribute('data-filter') === filter;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
    });
  }

  function revealMenuTarget(id) {
    const target = id && document.getElementById(id);
    if (!target || !menuRoot.contains(target)) return null;
    if (target.hidden) applyFilter('all');
    return target;
  }

  document.querySelectorAll('.menu-category-jumps a').forEach(function (link) {
    link.addEventListener('click', function () {
      const id = (link.getAttribute('href') || '').replace('#', '');
      revealMenuTarget(id);
    });
  });

  if (location.hash) revealMenuTarget(location.hash.slice(1));
  window.addEventListener('hashchange', function () {
    const target = revealMenuTarget(location.hash.slice(1));
    if (target) target.scrollIntoView();
  });

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      applyFilter(tab.getAttribute('data-filter'));
    });
    tab.addEventListener('keydown', function (event) {
      let next = null;
      if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
      if (event.key === 'ArrowLeft') next = tabs[(index - 1 + tabs.length) % tabs.length];
      if (event.key === 'Home') next = tabs[0];
      if (event.key === 'End') next = tabs[tabs.length - 1];
      if (!next) return;
      event.preventDefault();
      next.focus();
      applyFilter(next.getAttribute('data-filter'));
    });
  });
})();
