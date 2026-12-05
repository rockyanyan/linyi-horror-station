(function () {
  'use strict';

  /* ==========================================================
     六夜 · 正史（canon）
     唯一的作用：让六个独立页面知道彼此发生过什么。
     不做任何画面、不做任何玩法。文件坏了，六篇都还能单独玩。
     ========================================================== */

  var VERSION = 1;
  var KEY = 'six_canon_v1';

  var ORDER = ['post', 'bus', 'ward', 'radio', 'lost', 'lift'];
  var NAMES = {
    post: '邻驿', bus: '末班公交', ward: '夜班病房',
    radio: '午夜电台', lost: '寻人启事', lift: '电梯日志'
  };
  /* 六件信物：拿到几件，决定第七夜能走多远 */
  var ITEMS = {
    PARCEL: '一张滞留四百零四天的取件码',
    TICKET: '一张末班 7 路的车票',
    CHART: '一页写着你的名字的病历',
    TAPE: '一盘录着你的声音的磁带',
    NOTICE: '一张印着你小时候照片的寻人启事',
    RECEIPT: '一张你没坐过的电梯打出来的小票'
  };

  var mem = null;
  var broken = false;

  function blank() {
    return {
      v: VERSION,
      name: '',
      seen: {},      /* id -> { end, kind, at, n } 每篇的最后一次结局 */
      items: {},     /* ITEM -> 1 */
      deaths: 0,
      clears: 0,
      started: 0,
      finished: 0
    };
  }

  function read() {
    if (broken) return mem || (mem = blank());
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return mem || (mem = blank());
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return mem || (mem = blank());
      var d = blank();
      d.name = typeof o.name === 'string' ? o.name : '';
      d.seen = o.seen && typeof o.seen === 'object' ? o.seen : {};
      d.items = o.items && typeof o.items === 'object' ? o.items : {};
      d.deaths = typeof o.deaths === 'number' ? o.deaths : 0;
      d.clears = typeof o.clears === 'number' ? o.clears : 0;
      d.started = typeof o.started === 'number' ? o.started : 0;
      d.finished = typeof o.finished === 'number' ? o.finished : 0;
      mem = d;
      return d;
    } catch (e) {
      /* 隐私模式 / 禁用存储 / 配额满：退成内存，一次会话内仍然连贯 */
      broken = true;
      return mem || (mem = blank());
    }
  }

  function write(d) {
    mem = d;
    if (broken) return d;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(d));
    } catch (e) { broken = true; }
    return d;
  }

  var ITEM_OF = {
    post: 'PARCEL', bus: 'TICKET', ward: 'CHART',
    radio: 'TAPE', lost: 'NOTICE', lift: 'RECEIPT'
  };

  function itemOf(id) {
    return ITEM_OF[id] || '';
  }

  function idOf(item) {
    var k = '';
    ORDER.forEach(function (id) { if (ITEM_OF[id] === item) k = id; });
    return k;
  }

  /* 信物内部有两种写法：'I_<篇>' 与信物键本身。两种都认。 */
  function list(o) {
    var out = [];
    ORDER.forEach(function (id) {
      var k = ITEM_OF[id];
      if (o.items['I_' + id] || (k && o.items[k])) out.push(id);
    });
    return out;
  }

  /* ---------- 对外 ---------- */

  var API = {
    VERSION: VERSION,
    KEY: KEY,
    ORDER: ORDER,
    NAMES: NAMES,
    ITEMS: ITEMS,

    read: read,
    reset: function () {
      broken = false;
      try { window.localStorage.removeItem(KEY); } catch (e) { }
      return write(blank());
    },

    /* 主角的名字。第一次进任何一篇时问一次，六篇共用。 */
    name: function (v) {
      var d = read();
      if (typeof v === 'string' && v) { d.name = v.slice(0, 12); write(d); }
      return d.name || '';
    },

    /* 这一篇是否已经走通过（任何结局都算走过） */
    seen: function (id) { return !!read().seen[id]; },

    /* 这一篇最后一次的结局代号与类别 */
    last: function (id) { return read().seen[id] || null; },

    /* 本篇之前已经走过的篇数 */
    done: function () {
      var d = read(), n = 0;
      ORDER.forEach(function (id) { if (d.seen[id]) n++; });
      return n;
    },

    /* ---------- 信物 ---------- */
    items: function () { return list(read()); },
    /* 两种键都认：'PARCEL' 或 'I_post' */
    hasItem: function (k) {
      if (!k) return false;
      var d = read();
      if (d.items[k]) return true;
      var id = idOf(k);
      return !!(id && d.items['I_' + id]);
    },
    addItem: function (k) {
      if (!k) return false;
      var key = ITEMS[k] ? k : '';
      var id = idOf(k);
      if (!key && !id) return false;
      var d = read();
      if (key && d.items[key]) return false;
      if (id && d.items['I_' + id]) return false;
      if (id) d.items['I_' + id] = 1;
      if (key) d.items[key] = 1;
      write(d);
      return true;
    },
    itemName: function (k) { return ITEMS[k] || ''; },

    /* ---------- 死 ---------- */
    deaths: function () { return read().deaths; },
    clearCount: function () { return read().clears; },

    /* ------------------------------------------------------
       一篇落幕时调用。这是唯一写入点。
       id     'bus' | 'ward' | 'radio' | 'lost' | 'lift' | 'post'
       kind   'd' 死了 | 's' 活着出来 | 't' 真相
       end    结局代号，自取，短横线小写，如 'ride'、'ledger'
       extra  { item:'TICKET' } 可选
       返回 { first:是否第一次走到, deaths, items }
       ------------------------------------------------------ */
    finish: function (id, kind, end, extra) {
      var d = read();
      if (!d.started) d.started = Date.now();
      var first = !d.seen[id];
      d.seen[id] = {
        end: String(end || kind || '?'),
        kind: kind === 'd' || kind === 's' || kind === 't' ? kind : 's',
        at: Date.now(),
        n: (d.seen[id] && d.seen[id].n ? d.seen[id].n : 0) + 1
      };
      if (d.seen[id].kind === 'd') d.deaths++;
      if (d.seen[id].kind !== 'd') d.clears++;
      if (first) {
        var it = (extra && extra.item) || itemOf(id);
        if (it && ITEMS[it]) d.items[it] = 1;
      }
      write(d);
      return { first: first, deaths: d.deaths, items: list(d) };
    },

    /* 六篇都走通了（哪怕死了几次） */
    complete: function () {
      var d = read();
      return ORDER.every(function (id) { return !!d.seen[id]; });
    },

    /* 六件信物齐了 */
    allItems: function () { return list(read()).length >= 6; },

    /* ------------------------------------------------------
       给别的篇读的「你的前科」。
       上一篇死过，下一篇的档案里就该有你。
       返回 null 或 { id, name, time, kind, end, n }
       ------------------------------------------------------ */
    previous: function () {
      var d = read();
      for (var i = ORDER.length - 1; i >= 0; i--) {
        var id = ORDER[i];
        if (d.seen[id]) {
          return {
            id: id, name: NAMES[id], at: d.seen[id].at,
            kind: d.seen[id].kind, end: d.seen[id].end, n: d.seen[id].n
          };
        }
      }
      return null;
    },

    /* 你在前面死了几次（用来让后面的篇越走越不对劲） */
    scars: function () { return read().deaths; }
  };

  window.CANON = API;
  try { window.dispatchEvent(new Event('canon-ready')); } catch (e) { }
})();
