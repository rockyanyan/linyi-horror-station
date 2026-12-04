// 极简冒烟测试：只验证各路由渲染不抛错、不泄漏 undefined/NaN
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const ROOT = __dirname;

function El(tag) {
  this.tagName = (tag || 'div').toUpperCase();
  this.children = [];
  this.parentNode = null;
  this.style = {};
  this.attrs = {};
  this._html = '';
  this._text = '';
  this.classList = {
    _s: new Set(),
    add: function () { for (var i = 0; i < arguments.length; i++) this._s.add(arguments[i]); },
    remove: function () { for (var i = 0; i < arguments.length; i++) this._s.delete(arguments[i]); },
    contains: function (c) { return this._s.has(c); },
    toggle: function (c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); }
  };
}
Object.defineProperty(El.prototype, 'innerHTML', {
  get: function () { return this._html; },
  set: function (v) { this._html = String(v); this.children = []; }
});
Object.defineProperty(El.prototype, 'textContent', {
  get: function () { return this._text; },
  set: function (v) { this._text = String(v); this._html = String(v).replace(/[<>&]/g, ''); }
});
El.prototype.appendChild = function (c) { c.parentNode = this; this.children.push(c); return c; };
El.prototype.removeChild = function (c) { this.children = this.children.filter(x => x !== c); };
El.prototype.setAttribute = function (k, v) { this.attrs[k] = v; };
El.prototype.getAttribute = function (k) { return this.attrs[k] === undefined ? null : this.attrs[k]; };
El.prototype.addEventListener = function () { };
El.prototype.removeEventListener = function () { };
El.prototype.querySelector = function () { return null; };
El.prototype.querySelectorAll = function () { return []; };
El.prototype.closest = function () { return null; };
El.prototype.focus = function () { };

const store = {};
const localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};

const nodes = {};
['#app', '#top', '#view', '#tabbar', '#mask', '#sheet', '#fx', '#dbg'].forEach(s => {
  nodes[s] = new El('div');
});

const document = {
  readyState: 'complete',
  body: new El('body'),
  documentElement: new El('html'),
  createElement: t => new El(t),
  createTextNode: t => { const e = new El('#text'); e.textContent = t; return e; },
  querySelector: s => nodes[s] || null,
  querySelectorAll: () => [],
  addEventListener: () => { },
  getElementById: id => nodes['#' + id] || null
};

let hashVal = '#/';
const location = {
  get hash() { return hashVal; },
  set hash(v) { hashVal = v.charAt(0) === '#' ? v : '#' + v; },
  href: 'http://127.0.0.1:5801/',
  search: '',
  pathname: '/'
};

const timers = [];
const listeners = {};
const window = {
  location,
  document,
  localStorage,
  sessionStorage: localStorage,
  addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
  matchMedia: () => ({ matches: false, addEventListener: () => { } }),
  setTimeout: (fn, ms) => { timers.push(fn); return timers.length; },
  clearTimeout: () => { },
  setInterval: () => 0,
  clearInterval: () => { },
  requestAnimationFrame: fn => { timers.push(fn); return 0; },
  devicePixelRatio: 1,
  navigator: { userAgent: 'node', vibrate: () => { } },
  innerWidth: 390,
  innerHeight: 844,
  scrollTo: function () { },
  scrollY: 0,
  pageYOffset: 0,
  AudioContext: function () { throw new Error('no audio in test'); },
  speechSynthesis: { speak: () => { }, cancel: () => { } },
  SpeechSynthesisUtterance: function () { }
};
window.window = window;
window.self = window;
window.globalThis = window;

const ctx = vm.createContext(window);
ctx.console = console;
ctx.Math = Math;
ctx.JSON = JSON;
ctx.Date = Date;
ctx.TextEncoder = TextEncoder;
ctx.URLSearchParams = URLSearchParams;
ctx.URL = URL;
ctx.btoa = s => Buffer.from(s, 'binary').toString('base64');
ctx.atob = s => Buffer.from(s, 'base64').toString('binary');
ctx.encodeURIComponent = encodeURIComponent;
ctx.decodeURIComponent = decodeURIComponent;

vm.runInContext(fs.readFileSync(path.join(ROOT, 'audio.js'), 'utf8'), ctx, { filename: 'audio.js' });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8'), ctx, { filename: 'app.js' });

const routes = ['#/', '#/pickup', '#/pkg/p1', '#/pkg/h404', '#/cams', '#/me', '#/ending', '#/bogus'];
let failures = 0;

function render(hash) {
  location.hash = hash;
  try {
    (listeners['hashchange'] || []).forEach(fn => fn({ type: 'hashchange' }));
  } catch (e) {
    console.log('  THROW on ' + hash + ': ' + e.message);
    failures++;
    return '';
  }
  return nodes['#view'].innerHTML + nodes['#top'].innerHTML + nodes['#tabbar'].innerHTML;
}

for (const r of routes) {
  const html = render(r);
  const bad = [];
  if (/undefined/.test(html)) bad.push('undefined');
  if (/NaN/.test(html)) bad.push('NaN');
  if (/\[object Object\]/.test(html)) bad.push('[object Object]');
  console.log(
    (bad.length ? 'FAIL ' : 'ok   ') + r.padEnd(14) +
    ' len=' + String(html.length).padStart(5) +
    (bad.length ? '  <- ' + bad.join(',') : '')
  );
  if (bad.length) failures++;
}

// banner 是否出现在首页
const home = render('#/');
if (!/class="banner"/.test(home)) { console.log('FAIL banner missing on home'); failures++; }
else console.log('ok   banner rendered');
if (!/station_day\.jpg/.test(home)) { console.log('FAIL station_day not used on home'); failures++; }
else console.log('ok   station_day used on home');

console.log(failures === 0 ? '\nALL PASS' : '\n' + failures + ' FAILURE(S)');
process.exit(failures === 0 ? 0 : 1);
