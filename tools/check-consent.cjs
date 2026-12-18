'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'consent.js'), 'utf8');

function makeStorage(initial) {
  const map = new Map(Object.entries(initial || {}));
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(String(key), String(value)); },
    removeItem(key) { map.delete(key); },
    key(index) { return Array.from(map.keys())[index] || null; },
    get length() { return map.size; },
    clear() { map.clear(); }
  };
}

function boot(options) {
  const cookies = Object.assign({}, options.cookies || {});
  const elements = [];

  function makeEl(tag) {
    const el = {
      tag: tag,
      id: '',
      className: '',
      textContent: '',
      src: '',
      async: false,
      type: '',
      href: '',
      parentNode: null,
      children: [],
      attrs: {},
      style: {},
      _listeners: {},
      offsetHeight: 140,
      setAttribute(name, value) { this.attrs[name] = String(value); },
      getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name) ? this.attrs[name] : null; },
      hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attrs, name); },
      removeAttribute(name) { delete this.attrs[name]; },
      appendChild(child) {
        this.children.push(child);
        child.parentNode = this;
        return child;
      },
      insertBefore(node, ref) {
        const index = ref ? this.children.indexOf(ref) : this.children.length;
        this.children.splice(index < 0 ? this.children.length : index, 0, node);
        node.parentNode = this;
        return node;
      },
      insertAdjacentElement(position, node) {
        if (position !== 'afterend' || !this.parentNode) throw new Error('insert ' + position);
        const index = this.parentNode.children.indexOf(this);
        this.parentNode.children.splice(index + 1, 0, node);
        node.parentNode = this.parentNode;
        return node;
      },
      remove() {
        if (!this.parentNode) return;
        const index = this.parentNode.children.indexOf(this);
        if (index >= 0) this.parentNode.children.splice(index, 1);
        this.parentNode = null;
      },
      addEventListener(type, fn) {
        this._listeners[type] = this._listeners[type] || [];
        this._listeners[type].push(fn);
      },
      focus() { document.activeElement = this; },
      closest(selector) {
        let node = this;
        while (node) {
          if (selector === '[data-cookie-settings]' && node.attrs && Object.prototype.hasOwnProperty.call(node.attrs, 'data-cookie-settings')) return node;
          node = node.parentNode;
        }
        return null;
      },
      querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
      querySelectorAll(selector) {
        const found = [];
        walk(this, function (node) {
          if (node === el) return;
          if (matches(node, selector)) found.push(node);
        });
        return found;
      }
    };
    elements.push(el);
    return el;
  }

  function walk(node, visit) {
    (node.children || []).forEach(function (child) {
      visit(child);
      walk(child, visit);
    });
  }

  function matches(node, selector) {
    if (selector === 'a.skip') return node.tag === 'a' && node.className === 'skip';
    if (selector === 'script[data-consent-script]') return node.tag === 'script' && node.getAttribute('data-consent-script');
    if (selector === 'button, a[href]') return node.tag === 'button' || (node.tag === 'a' && node.href);
    return false;
  }

  const head = makeEl('head');
  const body = makeEl('body');
  const skip = makeEl('a');
  skip.className = 'skip';
  skip.href = '#main';
  body.appendChild(skip);
  const main = makeEl('main');
  main.id = 'main';
  body.appendChild(main);

  const document = {
    head: head,
    body: body,
    documentElement: { style: {} },
    activeElement: null,
    _listeners: {},
    createElement: makeEl,
    addEventListener(type, fn) {
      this._listeners[type] = this._listeners[type] || [];
      this._listeners[type].push(fn);
    },
    getElementById(id) {
      let found = null;
      [head, body].forEach(function (root) {
        walk(root, function (node) {
          if (node.id === id) found = node;
        });
      });
      return found;
    },
    querySelector(selector) {
      let found = null;
      [head, body].forEach(function (root) {
        walk(root, function (node) {
          if (!found && matches(node, selector)) found = node;
        });
      });
      return found;
    }
  };
  head.parentNode = document;
  body.parentNode = document;

  Object.defineProperty(document, 'cookie', {
    get() {
      return Object.keys(cookies).map(function (key) { return key + '=' + cookies[key]; }).join('; ');
    },
    set(value) {
      const pair = String(value).split(';')[0];
      const index = pair.indexOf('=');
      const name = pair.slice(0, index).trim();
      if (/Max-Age=0/i.test(value) || /1970/.test(value)) delete cookies[name];
      else cookies[name] = pair.slice(index + 1).trim();
    }
  });

  const location = {
    hostname: options.hostname || '1822kitchenandbar.com',
    pathname: options.pathname || '/',
    origin: 'https://' + (options.hostname || '1822kitchenandbar.com'),
    reloaded: false,
    reload() { this.reloaded = true; }
  };
  const navigator = { globalPrivacyControl: options.gpc === true };
  const context = {
    document: document,
    location: location,
    navigator: navigator,
    localStorage: makeStorage(options.storage),
    sessionStorage: makeStorage(options.session),
    Date: Date,
    JSON: JSON,
    Object: Object,
    Array: Array,
    RegExp: RegExp,
    Math: Math,
    Error: Error,
    console: console
  };
  context.window = context;
  context.siteConfig = options.config || { mode: 'live', analyticsId: 'G-J75HW6R0W7' };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'consent.js' });
  context._cookies = cookies;
  context._scripts = function () {
    return head.children.filter(function (node) { return node.tag === 'script'; }).map(function (node) { return node.src; });
  };
  return context;
}

function scriptsOf(context) {
  return context._scripts();
}

function choiceOf(context) {
  const raw = context.localStorage.getItem('1822-consent');
  return raw ? JSON.parse(raw) : null;
}

function banner(context) {
  return context.document.getElementById('consent-banner');
}

function clickButton(context, label) {
  const node = banner(context);
  if (!node) throw new Error('banner missing for ' + label);
  const button = node.querySelectorAll('button, a[href]').find(function (item) { return item.textContent === label; });
  if (!button) throw new Error('button missing ' + label);
  button._listeners.click.forEach(function (fn) { fn({ target: button, preventDefault() {} }); });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const fresh = boot({});
assert(scriptsOf(fresh).length === 0, 'fresh visit loaded a tracker');
assert(banner(fresh), 'fresh visit should show the banner');
assert(!choiceOf(fresh), 'fresh visit should not store a choice before a click');
const actions = banner(fresh).querySelectorAll('button, a[href]').filter(function (item) { return item.tag === 'button'; });
assert(actions.length === 2, 'banner should have two buttons');
assert(actions[0].textContent === 'Accept' && actions[1].textContent === 'Decline', 'button labels');
assert(actions[0].className === 'consent-choice' && actions[1].className === actions[0].className, 'Accept and Decline should share one style');
const policy = banner(fresh).querySelectorAll('button, a[href]').find(function (item) { return item.tag === 'a'; });
assert(policy.href === '/privacy-policy/', 'banner should link to the privacy policy');

clickButton(fresh, 'Decline');
assert(!banner(fresh), 'decline should close the banner');
assert(choiceOf(fresh).choice === 'declined', 'decline should be stored');
assert(choiceOf(fresh).acknowledged === true, 'decline should be acknowledged');
assert(scriptsOf(fresh).length === 0, 'decline should not load trackers');
assert(fresh.location.reloaded === false, 'first decline should not reload');

const declinedReturn = boot({
  storage: { '1822-consent': JSON.stringify(choiceOf(fresh)) }
});
assert(!banner(declinedReturn), 'stored decline should not show the banner again');
assert(scriptsOf(declinedReturn).length === 0, 'stored decline should not load trackers');

const accepted = boot({
  cookies: { _ga: 'GA1.1.1.1', session: 'keep' },
  storage: { metricoolVisitor: '1', unrelated: 'keep' }
});
clickButton(accepted, 'Accept');
assert(choiceOf(accepted).choice === 'accepted', 'accept should be stored');
assert(scriptsOf(accepted).some(function (src) { return src.indexOf('googletagmanager.com/gtag/js?id=G-J75HW6R0W7') !== -1; }), 'accept should load GA4');
assert(scriptsOf(accepted).some(function (src) { return src.indexOf('tracker.metricool.com/resources/be.js') !== -1; }), 'accept should load Metricool');
assert(accepted.localStorage.getItem('unrelated') === 'keep', 'unrelated storage should stay');
assert(accepted.localStorage.getItem('metricoolVisitor') === '1', 'accept should not clear metricool storage');

const www = boot({ hostname: 'www.1822kitchenandbar.com' });
clickButton(www, 'Accept');
assert(scriptsOf(www).every(function (src) { return src.indexOf('googletagmanager.com') === -1; }), 'www should not gain a new GA4 tag');
assert(scriptsOf(www).some(function (src) { return src.indexOf('tracker.metricool.com') !== -1; }), 'www should load Metricool after Accept');

const local = boot({ hostname: 'localhost', config: { mode: 'live', analyticsId: 'G-J75HW6R0W7' } });
clickButton(local, 'Accept');
assert(scriptsOf(local).length === 0, 'localhost Accept should not request trackers');
assert(choiceOf(local).choice === 'accepted', 'localhost should still store Accept');

const gpc = boot({ gpc: true, cookies: { _ga: 'GA1.1.9.9' } });
assert(scriptsOf(gpc).length === 0, 'GPC should not load trackers');
assert(choiceOf(gpc).choice === 'declined', 'GPC should be stored as Decline');
assert(choiceOf(gpc).source === 'gpc', 'GPC source');
assert(banner(gpc), 'GPC should still show the banner until a button is used');
assert(gpc._cookies._ga === undefined, 'GPC should clear an analytics cookie already on the browser');

const gpcOverride = boot({ gpc: true });
clickButton(gpcOverride, 'Accept');
assert(choiceOf(gpcOverride).overrideGpc === true, 'Accept during GPC should record an explicit override');
assert(scriptsOf(gpcOverride).length === 2, 'explicit Accept during GPC should load both tools on the public site');

const priorAccept = {
  choice: 'accepted',
  analytics: true,
  source: 'explicit',
  acknowledged: true,
  overrideGpc: false,
  savedAt: '2026-12-01T00:00:00.000Z',
  expires: Date.now() + 100000000
};
const gpcLater = boot({
  gpc: true,
  cookies: { _ga: 'GA1.1.2.2', _gid: '1' },
  storage: { '1822-consent': JSON.stringify(priorAccept), metricoolVisitor: 'abc', unrelated: 'stay' }
});
assert(scriptsOf(gpcLater).length === 0, 'an older Accept should not win over a new GPC signal');
assert(choiceOf(gpcLater).choice === 'declined', 'GPC should replace the older Accept');
assert(gpcLater._cookies._ga === undefined && gpcLater._cookies._gid === undefined, 'GPC should clear analytics cookies');
assert(gpcLater.localStorage.getItem('metricoolVisitor') === null, 'GPC should clear metricool storage');
assert(gpcLater.localStorage.getItem('unrelated') === 'stay', 'GPC should leave unrelated storage');
assert(banner(gpcLater), 'replacing an older Accept should show the banner again');

const withdraw = boot({
  cookies: { _ga: 'GA1.1.3.3' },
  storage: { metricoolVisitor: 'abc', unrelated: 'stay' }
});
clickButton(withdraw, 'Accept');
assert(scriptsOf(withdraw).length === 2, 'setup accept');
withdraw.siteConsent.openSettings();
clickButton(withdraw, 'Decline');
assert(withdraw.location.reloaded === true, 'withdrawing Accept after scripts load should reload');
assert(choiceOf(withdraw).choice === 'declined', 'withdraw should store Decline');
assert(withdraw._cookies._ga === undefined, 'withdraw should clear the GA cookie');
assert(withdraw.localStorage.getItem('metricoolVisitor') === null, 'withdraw should clear metricool storage');
assert(withdraw.localStorage.getItem('unrelated') === 'stay', 'withdraw should leave unrelated storage');
assert(withdraw['ga-disable-G-J75HW6R0W7'] === true, 'GA disable flag should be on after Decline');

const settings = boot({
  storage: { '1822-consent': JSON.stringify(choiceOf(fresh)) }
});
const button = settings.document.createElement('button');
button.setAttribute('data-cookie-settings', '');
button.focus = function () { settings.document.activeElement = button; settings._returned = true; };
settings.document.body.appendChild(button);
settings.document._listeners.click.forEach(function (fn) {
  fn({ target: button, preventDefault() {} });
});
assert(banner(settings).getAttribute('data-mode') === 'settings', 'Cookie Settings should reopen the dialog');
assert(banner(settings).getAttribute('aria-modal') === 'true', 'settings dialog should be modal');
settings.document._listeners.keydown.forEach(function (fn) {
  fn({ key: 'Escape', preventDefault() {} });
});
assert(!banner(settings), 'Escape should close Cookie Settings');
assert(settings._returned === true, 'Escape should return focus to Cookie Settings');

console.log('PASS: consent gate');
