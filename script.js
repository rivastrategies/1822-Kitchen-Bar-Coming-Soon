(function () {
  'use strict';

  const dialog = document.getElementById('lightbox');
  const frame = dialog && dialog.querySelector('.lightbox-frame');
  const caption = document.getElementById('lightbox-caption');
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
    if (caption) caption.textContent = trigger.getAttribute('data-caption') || source.alt;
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

  const menuRoot = document.querySelector('[data-menu-root]');
  if (!menuRoot) return;

  const tabs = Array.prototype.slice.call(menuRoot.querySelectorAll('[role="tab"]'));
  const panels = Array.prototype.slice.call(menuRoot.querySelectorAll('[role="tabpanel"]'));

  function selectTab(panelId) {
    tabs.forEach(function (tab) {
      const selected = tab.getAttribute('aria-controls') === panelId;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
    });
    panels.forEach(function (panel) {
      panel.hidden = panel.id !== panelId;
    });
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () {
      selectTab(tab.getAttribute('aria-controls'));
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
      selectTab(next.getAttribute('aria-controls'));
    });
  });

  function fillPanel(section) {
    const panel = document.getElementById('panel-' + section.id);
    if (!panel) return;
    const list = panel.querySelector('.menu-items');
    const empty = panel.querySelector('.menu-empty');
    const items = Array.isArray(section.items) ? section.items : [];
    list.replaceChildren();
    items.forEach(function (item) {
      if (!item || typeof item.name !== 'string' || !item.name.trim()) return;
      const li = document.createElement('li');
      const row = document.createElement('div');
      row.className = 'menu-row';
      const name = document.createElement('span');
      name.textContent = item.name.trim();
      row.append(name);
      if (typeof item.price === 'string' && item.price.trim()) {
        const price = document.createElement('span');
        price.className = 'menu-price';
        price.textContent = item.price.trim();
        row.append(price);
      }
      li.append(row);
      if (typeof item.description === 'string' && item.description.trim()) {
        const description = document.createElement('p');
        description.textContent = item.description.trim();
        li.append(description);
      }
      list.append(li);
    });
    const hasItems = list.children.length > 0;
    empty.hidden = hasItems;
    list.hidden = !hasItems;
  }

  fetch('data/menus.json', { headers: { Accept: 'application/json' } })
    .then(function (response) {
      if (!response.ok) throw new Error('menus');
      return response.json();
    })
    .then(function (data) {
      (data.sections || []).forEach(fillPanel);
    })
    .catch(function () {
      /* The static launching-next panels stay in place. */
    });
})();
