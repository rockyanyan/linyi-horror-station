/* 邻驿 · 智慧社区驿站
   一个纯静态的互动恐怖短篇。
   全部状态在 localStorage，全部音效在 WebAudio 实时合成，全部图片本地。 */
(function () {
  'use strict';

  /* ==================== 常量 ==================== */

  var SKEY = 'linyi_v1';
  /* 分享载荷的循环密钥（不是加密，只是别让人一眼看穿结局） */
  var SHARE_KEY = [0x4c, 0x59, 0x34, 0x30, 0x34]; // L Y 4 0 4
  var SHARE_MAX = { f: 10, s: 40, t: 10 };
  var DEF_NAME = '邻居';

  var CAMS = [
    { id: 'gate', nm: 'CAM-01  门口', img: 'img/cam_gate.jpg' },
    { id: 'locker', nm: 'CAM-02  柜前', img: 'img/cam_locker.jpg' },
    { id: 'hall', nm: 'CAM-03  楼道', img: 'img/cam_hall.jpg' },
    { id: 'self', nm: 'CAM-04  取件区', img: 'img/cam_self.jpg' }
  ];

  var PKGS = [
    { id: 'p1', nm: '社区团购 · 赣南脐橙 5 斤', code: 'A-102', time: '今天 14:02', tag: '已到柜', cls: 'green', img: 'img/locker.jpg' },
    { id: 'p2', nm: '日用品 · 抽纸 24 包', code: 'B-206', time: '今天 11:38', tag: '已到柜', cls: 'green', img: 'img/locker.jpg' },
    { id: 'p3', nm: '顺丰标快 · 文件', code: 'A-305', time: '昨天 19:20', tag: '已签收', cls: '', img: 'img/parcel.jpg' }
  ];

  var B404 = {
    id: 'h404', nm: 'B-404 · 滞留件', code: 'B-404',
    who: '周素云', time: '2025-10-25 23:41', img: 'img/b404.jpg'
  };

  /* ==================== 工具 ==================== */

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function h(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function nowMs() { return Date.now(); }

  function fmtDur(ms) {
    var s = Math.floor(ms / 1000);
    if (s < 60) return s + ' 秒';
    var m = Math.floor(s / 60);
    return m + ' 分 ' + (s % 60) + ' 秒';
  }

  /* ==================== 分享载荷 ==================== */
  /* JSON → UTF-8 → 逐字节 XOR(循环密钥) → latin1 → base64 → base64url */

  function cleanShare(v, max) {
    if (v == null) return '';
    var s = String(v).replace(/[<>"'&]/g, '').trim();
    return s.slice(0, max);
  }

  function encodeShare(obj) {
    var o = {};
    if (obj.f) o.f = cleanShare(obj.f, SHARE_MAX.f);
    if (obj.s) o.s = cleanShare(obj.s, SHARE_MAX.s);
    if (obj.t) o.t = cleanShare(obj.t, SHARE_MAX.t);
    if (!o.f && !o.s && !o.t) return '';

    var json = JSON.stringify(o);
    var bytes = new TextEncoder().encode(json);
    var out = '';
    for (var i = 0; i < bytes.length; i++) {
      out += String.fromCharCode(bytes[i] ^ SHARE_KEY[i % SHARE_KEY.length]);
    }
    return btoa(out).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeShare(str) {
    if (!str) return null;
    try {
      var b = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      var raw = atob(b);
      var bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) {
        bytes[i] = raw.charCodeAt(i) ^ SHARE_KEY[i % SHARE_KEY.length];
      }
      var json = new TextDecoder().decode(bytes);
      var o = JSON.parse(json);
      if (!o || typeof o !== 'object') return null;
      return {
        f: cleanShare(o.f, SHARE_MAX.f),
        s: cleanShare(o.s, SHARE_MAX.s),
        t: cleanShare(o.t, SHARE_MAX.t)
      };
    } catch (e) {
      return null;
    }
  }

  /* ==================== 状态 ==================== */

  function fresh() {
    return {
      lv: 0,
      acts: 0,
      actsAt: 0,
      start: nowMs(),
      lvAt: nowMs(),
      clues: [],
      chat: [],
      name: '',
      ref: null,          // 分享载荷 {f,s,t}
      forced: false,      // lv1 的强制推荐是否已弹过
      dialogs: 0,         // 假系统弹窗次数
      sawCams: false,
      camCur: 'gate',
      vrDone: false,
      ended: false,
      safe: false
    };
  }

  var S = fresh();

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(SKEY); } catch (e) { }
    if (raw) {
      try {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          Object.assign(S, o);
          if (!Array.isArray(S.clues)) S.clues = [];
          if (!Array.isArray(S.chat)) S.chat = [];
        }
      } catch (e) { }
    }
    /* 载荷优先级最高：如果 URL 里的载荷和存档里的不一样，整档重置 */
    var url = new URLSearchParams(location.search);
    var payload = url.get('ref');
    if (payload) {
      var dec = decodeShare(payload);
      if (dec) {
        var sig = JSON.stringify(dec);
        if (!S.ref || JSON.stringify(S.ref) !== sig) {
          var keep = S.name;
          S = fresh();
          S.name = keep;
          S.ref = dec;
        }
      }
    }
  }

  function save() {
    try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { }
  }

  function reset() {
    S = fresh();
    try { localStorage.removeItem(SKEY); } catch (e) { }
    location.hash = '#/';
    location.reload();
  }

  /* ==================== 音效门禁 ==================== */

  var audioOn = false;

  function setAudio(v) {
    audioOn = !!v;
    if (window.Audio_) {
      window.Audio_.setEnabled(audioOn);
      if (audioOn) window.Audio_.drone(true);
    }
    try { localStorage.setItem(SKEY + '_audio', audioOn ? '1' : '0'); } catch (e) { }
  }

  function sfx(fn) {
    if (!audioOn || !window.Audio_) return;
    try { window.Audio_[fn].apply(null, Array.prototype.slice.call(arguments, 1)); } catch (e) { }
  }

  /* ==================== 计分 ==================== */

  function act(n) {
    if (S.ended) return;
    S.acts += (n == null ? 1 : n);
    save();
    check();
  }

  function sinceLv() { return nowMs() - S.lvAt; }

  function setLv(n) {
    if (n <= S.lv) return;
    S.lv = n;
    S.lvAt = nowMs();
    save();
    applyLv(true);
    onEnterLv(n);
  }

  function check() {
    if (S.ended) return;
    if (S.lv === 0 && (S.acts >= 3 || sinceLv() > 25000)) setLv(1);
    if (S.lv === 1 && !S.forced && (S.acts >= 6 || sinceLv() > 40000)) {
      S.forced = true; save();
      recommend();
    }
    if (S.lv === 2 && (S.clues.length >= 3 || sinceLv() > 80000)) setLv(3);
  }

  /* ==================== 视觉阶段 ==================== */

  /* 重绘是延后的：setLv 可能由 act() 触发，而 act() 又可能由 route() 触发，
     直接同步重绘会递归。统一丢到下一帧。 */
  var renderTimer = null;
  function scheduleRender() {
    if (renderTimer) return;
    renderTimer = setTimeout(function () {
      renderTimer = null;
      route(true);
    }, 0);
  }

  function applyLv(fireEvents) {
    var b = document.body;
    for (var i = 1; i <= 5; i++) b.classList.remove('lv' + i);
    if (S.lv > 0) b.classList.add('lv' + S.lv);
    b.classList.toggle('clue1', S.clues.length >= 1);
    b.classList.toggle('safe', !!S.safe);
    if (S.lv >= 3) b.classList.add('pulse');
    else b.classList.remove('pulse');
    if (fireEvents) scheduleRender();
  }

  function onEnterLv(n) {
    if (n === 1) {
      setTimeout(function () {
        toast('检测到 1 件超期滞留快件');
      }, 1200);
      setTimeout(function () { route(true); }, 400);
    }
    if (n === 2) {
      /* Logo 闪一下「安息」 */
      setTimeout(function () {
        var el = $('.topbar .logo');
        if (!el) return;
        var old = el.innerHTML;
        el.innerHTML = '<span class="ghosttext">安 息</span>';
        setTimeout(function () { el.innerHTML = old; }, 760);
      }, 7000);
      setTimeout(function () { openChat(); }, 16000);
    }
    if (n === 3) {
      setTimeout(function () { clerkReveal(); }, 3000);
      setTimeout(function () { route(true); }, 500);
      sfx('heartbeat', 4);
    }
    if (n === 4) {
      route(true);
    }
  }

  /* ==================== 弹窗 ==================== */

  function sheet(html, opts) {
    opts = opts || {};
    var mask = $('#mask'), s = $('#sheet');
    s.innerHTML = html;
    mask.classList.add('on');
    mask.dataset.lock = opts.lock ? '1' : '';
    if (opts.onMount) opts.onMount(s);
  }

  function closeSheet() {
    $('#mask').classList.remove('on');
    $('#mask').dataset.lock = '';
  }

  function toast(msg, ms) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;left:50%;bottom:110px;transform:translateX(-50%);' +
      'background:rgba(20,22,21,.92);color:#fff;font-size:13px;padding:9px 16px;' +
      'border-radius:20px;z-index:400;pointer-events:none;opacity:0;transition:opacity .3s;' +
      'max-width:80vw;text-align:center;';
    document.body.appendChild(t);
    requestAnimationFrame(function () { t.style.opacity = '1'; });
    setTimeout(function () {
      t.style.opacity = '0';
      setTimeout(function () { t.remove(); }, 400);
    }, ms || 2200);
  }

  /* ==================== 特效 ==================== */

  function fx(kind, arg) {
    var box = $('#fx');
    box.classList.add('on');
    var el = document.createElement('div');
    if (kind === 'flash') el.className = 'fx-flash';
    else if (kind === 'red') el.className = 'fx-red';
    else if (kind === 'static') el.className = 'fx-static';
    else if (kind === 'face') {
      el.className = 'fx-face';
      el.style.backgroundImage = 'url(' + (arg || 'img/face.jpg') + ')';
    }
    box.appendChild(el);
    setTimeout(function () {
      el.remove();
      if (!box.children.length) box.classList.remove('on');
    }, kind === 'face' ? 700 : 720);
  }

  function shake() {
    if (S.safe) return;
    var app = $('#app');
    app.classList.add('shake');
    setTimeout(function () { app.classList.remove('shake'); }, 460);
  }

  function corruptText() {
    if (S.safe) return;
    var els = $$('.pkg .meta h3, .detail-hd h1, .card-hd');
    if (!els.length) return;
    var el = els[Math.floor(Math.random() * els.length)];
    el.classList.add('corrupt');
    setTimeout(function () { el.classList.remove('corrupt'); }, 480);
  }

  /* ==================== 路由 ==================== */

  var routes = {};

  function parseHash() {
    var hh = location.hash.replace(/^#/, '') || '/';
    var q = hh.indexOf('?');
    if (q >= 0) hh = hh.slice(0, q);
    var parts = hh.split('/').filter(Boolean);
    return { path: '/' + parts.join('/'), parts: parts };
  }

  function route(force) {
    var r = parseHash();
    var key = r.parts[0] || '';
    var view = $('#view');
    var html;

    if (key === '') html = viewHome();
    else if (key === 'pickup') html = viewPickup();
    else if (key === 'pkg') html = viewPkg(r.parts[1]);
    else if (key === 'cams') html = viewCams();
    else if (key === 'me') html = viewMe();
    else if (key === 'ending') html = viewEnding();
    else html = viewHome();

    view.innerHTML = html;
    renderTop();
    renderTabs(key);
    bindView();

    /* 进入 404 详情的副作用只在「真的换了页」时触发一次，
       重绘（force）不应重复计分，否则 acts 会被重绘本身推高。 */
    var here = location.hash;
    if (here !== lastRouted) {
      lastRouted = here;
      if (key === 'pkg' && r.parts[1] === 'h404') onB404();
      if (key === 'cams') { S.sawCams = true; save(); }
    }
    window.scrollTo(0, 0);
  }

  var lastRouted = null;

  function go(path) {
    if (location.hash === '#' + path) route(true);
    else location.hash = path;
  }

  /* ==================== 顶栏 ==================== */

  function renderTop() {
    var top = $('#top');
    var night = S.lv >= 4;
    top.innerHTML =
      '<div class="topbar">' +
      '<div class="logo">邻 驿<small>LINYI STATION</small></div>' +
      '<div class="spacer"></div>' +
      '<div class="addr">' + (night ? '幸福里 7 号楼<br>24h 自助' : '幸福里社区 7 号楼底商<br>06:30 — 23:00') + '</div>' +
      '</div>';
  }

  function renderTabs(key) {
    var tabs = [
      { k: '', ico: '🏠', nm: '首页' },
      { k: 'pickup', ico: '📦', nm: '取件' },
      { k: 'cams', ico: '📹', nm: '监控' },
      { k: 'me', ico: '👤', nm: '我的' }
    ];
    $('#tabbar').innerHTML = tabs.map(function (t) {
      return '<div class="tab' + (key === t.k ? ' on' : '') + '" data-act="tab" data-k="' + t.k + '">' +
        '<span class="ico">' + t.ico + '</span>' + t.nm + '</div>';
    }).join('');
  }

  /* ==================== 首页 ==================== */

  function viewHome() {
    var list = PKGS.slice();
    var show404 = S.lv >= 1;

    var rows = list.map(function (p) {
      return '<div class="pkg" data-act="pkg" data-id="' + p.id + '">' +
        '<div class="thumb"><img src="' + p.img + '" alt=""></div>' +
        '<div class="meta"><h3>' + h(p.nm) + '</h3>' +
        '<div class="sub">' + h(p.code) + ' · ' + h(p.time) + '</div>' +
        '<div class="tags"><span class="tag ' + p.cls + '">' + h(p.tag) + '</span></div></div>' +
        '<div class="price">格口<b>' + h(p.code) + '</b></div>' +
        '</div>';
    }).join('');

    if (show404) {
      rows += '<div class="pkg" data-act="pkg" data-id="h404" style="background:#fffafa">' +
        '<div class="thumb"><img src="img/b404.jpg" alt=""></div>' +
        '<div class="meta"><h3>B-404 · 滞留件</h3>' +
        '<div class="sub">入库 2025-10-25 23:41</div>' +
        '<div class="tags"><span class="tag red">滞留 404 天</span>' +
        '<span class="tag amber">待处理</span></div></div>' +
        '<div class="price">格口<b>B-404</b></div>' +
        '</div>';
    }

    var banner = S.lv >= 3 ? 'img/station_night.jpg' : 'img/station_day.jpg';

    return '' +
      '<div class="banner">' +
      '<img src="' + banner + '" alt="">' +
      '<div class="banner-txt">' +
      '<h1>幸福里 · 邻驿驿站</h1>' +
      '<p>' + (S.lv >= 3 ? '24 小时自助 · 无人值守' : '社区底商 7 号楼 · 06:30 至 23:00') + '</p>' +
      '</div></div>' +
      '<div class="searchbox">' +
      '<h2>输入取件码，一秒开柜</h2>' +
      '<div class="code-row">' +
      '<input id="codeIn" placeholder="请输入 6 位取件码" maxlength="8" inputmode="numeric">' +
      '<button class="btn ghost" data-act="query">查 询</button>' +
      '</div></div>' +
      '<div class="wrap">' +
      '<div class="card">' +
      '<div class="card-hd">今日到件<span class="more">共 ' + (list.length + (show404 ? 1 : 0)) + ' 件</span></div>' +
      rows +
      '</div>' +
      '<div class="card">' +
      '<div class="card-hd">社区公告</div>' +
      '<div class="card-bd">' +
      '<div class="note">' +
      '· 本站已接入社区智能安防系统，全程录像。<br>' +
      '· 超期 7 天未取的快件将退回。<br>' +
      '· 夜间取件请走 7 号楼东侧通道。' +
      '</div></div></div>' +
      '</div>';
  }

  /* ==================== 取件页 ==================== */

  function viewPickup() {
    return '' +
      '<div class="wrap">' +
      '<div class="card">' +
      '<div class="card-hd">扫码 / 取件码</div>' +
      '<div class="card-bd">' +
      '<div class="code-row" style="margin-bottom:12px">' +
      '<input id="codeIn2" placeholder="取件码" maxlength="8" inputmode="numeric">' +
      '<button class="btn" data-act="query">开 柜</button>' +
      '</div>' +
      '<div class="note">取件码由快递员发送至您的手机。若未收到，请联系站长陈国栋（分机 0404）。</div>' +
      '</div></div>' +
      '<div class="card">' +
      '<div class="card-hd">自助取件流程</div>' +
      '<div class="card-bd">' +
      '<div class="rowlist">' +
      '<div class="row"><span class="k">第一步</span><span class="v">在柜机屏幕输入取件码</span></div>' +
      '<div class="row"><span class="k">第二步</span><span class="v">对应格口自动弹开</span></div>' +
      '<div class="row"><span class="k">第三步</span><span class="v">取走快件，关好柜门</span></div>' +
      '<div class="row"><span class="k">提示</span><span class="v">格口内有灯，请勿把手伸进黑暗处</span></div>' +
      '</div></div></div>' +
      '</div>';
  }

  /* ==================== 快件详情 ==================== */

  function viewPkg(id) {
    if (id === 'h404') return viewB404();
    var p = PKGS.filter(function (x) { return x.id === id; })[0];
    if (!p) return '<div class="wrap"><div class="card"><div class="card-bd">快件不存在。</div></div></div>';

    return '' +
      '<div class="hero"><img src="' + p.img + '" alt="">' +
      '<span class="badge">' + h(p.tag) + '</span></div>' +
      '<div class="detail-hd">' +
      '<h1>' + h(p.nm) + '</h1>' +
      '<div class="loc">幸福里社区 7 号楼 · 邻驿智慧柜 ' + h(p.code) + '</div>' +
      '<div class="kv"><div>入库时间<b>' + h(p.time) + '</b></div>' +
      '<div>格口<b>' + h(p.code) + '</b></div></div>' +
      '</div>' +
      '<div class="wrap">' +
      '<div class="card"><div class="rowlist">' +
      '<div class="row"><span class="k">运单号</span><span class="v">LY' + h(p.code.replace(/\D/g, '')) + '8821</span></div>' +
      '<div class="row"><span class="k">收件人</span><span class="v">本机尾号 8821</span></div>' +
      '<div class="row"><span class="k">状态</span><span class="v">' + h(p.tag) + '</span></div>' +
      '</div></div>' +
      '<button class="btn block" data-act="openLocker" data-code="' + h(p.code) + '">去开柜取件</button>' +
      '</div>';
  }

  function viewB404() {
    var lv = S.lv;
    var notes = lv >= 3
      ? '件主已注销。此格口自 2025-10-25 起未再开启。<br>系统记录显示：格口内温度 4℃，持续供电，无异常告警。'
      : '请勿联系收件人。件主已注销。<br>如遇异常情况，请立即通知站长，切勿自行开柜。';

    return '' +
      '<div class="hero"><img id="heroImg" src="img/b404.jpg" alt="">' +
      '<span class="badge">滞留件</span>' +
      '<span class="idx">B-404</span></div>' +
      '<div class="detail-hd">' +
      '<h1>B-404 · 滞留件</h1>' +
      '<div class="loc">幸福里社区 7 号楼 · 邻驿智慧柜 B 区 4 排 4 号</div>' +
      '<div class="kv">' +
      '<div>滞留<b>404 天</b></div>' +
      '<div>入库<b>2025-10-25</b></div>' +
      '<div>重量<b>— —</b></div>' +
      '</div></div>' +
      '<div class="wrap">' +
      '<div class="card"><div class="rowlist">' +
      '<div class="row"><span class="k">收件人</span><span class="v">周素云</span></div>' +
      '<div class="row"><span class="k">联系电话</span><span class="v">138****0404</span></div>' +
      '<div class="row"><span class="k">收件地址</span><span class="v">幸福里社区 7 号楼 404 室</span></div>' +
      '<div class="row"><span class="k">运单号</span><span class="v">LY 4040 4040 4040</span></div>' +
      '<div class="row"><span class="k">备注</span><span class="v">' + notes + '</span></div>' +
      '</div></div>' +
      '<div class="card"><div class="card-hd">面单影像</div>' +
      '<div class="card-bd"><img src="img/parcel.jpg" alt="" style="width:100%;border-radius:8px;cursor:pointer" data-act="clue" data-tag="parcel"></div>' +
      '</div>' +
      (lv >= 3
        ? '<button class="btn block" data-act="toVR">去取件</button>'
        : '<button class="btn block line" data-act="tryOpen">申请开柜</button>') +
      '</div>';
  }

  function onB404() {
    if (S.lv < 2) setLv(2);
    act(1);
    /* 深链直达 404 时，补一次「你是不是在找这个」的暗示 */
    if (S.lv === 2 && !S.forced) {
      S.forced = true;
      save();
    }
  }

  /* ==================== 监控页 ==================== */

  function viewCams() {
    var lv = S.lv;
    var cur = S.camCur || 'gate';

    var items = CAMS.map(function (c) {
      var locked = (lv >= 3 && c.id !== 'self');
      return '<div class="cam-item' + (cur === c.id ? ' on' : '') + (locked ? ' locked' : '') +
        '" data-act="cam" data-id="' + c.id + '">' +
        '<img src="' + c.img + '" alt="">' +
        '<div class="nm">' + h(c.nm) + '</div>' +
        '</div>';
    }).join('');

    var c = CAMS.filter(function (x) { return x.id === cur; })[0] || CAMS[0];
    var locked = (lv >= 3 && c.id !== 'self');

    var view;
    if (locked) {
      view = '<div class="cam-view" style="display:flex;align-items:center;justify-content:center">' +
        '<div style="color:#d0342c;font-family:ui-monospace,monospace;font-size:13px;letter-spacing:.2em">' +
        'SIGNAL LOST</div></div>';
    } else {
      view = '<div class="cam-view">' +
        '<img id="camImg" src="' + c.img + '" alt="">' +
        '<div class="scan"></div><div class="noise"></div>' +
        '</div>';
    }

    var hint = '';
    if (lv >= 3) hint = '<div class="note" style="margin:10px">只有 CAM-04 还有信号。画面里那个人，一直没动。</div>';
    else if (lv >= 2) hint = '<div class="note" style="margin:10px">监控画面来自社区安防系统，仅保留最近 24 小时。</div>';

    return '<div class="cam-wrap">' + view +
      '<div class="cam-list">' + items + '</div>' +
      hint +
      '</div>' +
      '<div class="wrap">' +
      '<div class="card"><div class="card-hd">回放记录</div><div class="card-bd">' +
      '<div class="note">' +
      '2025-10-25 23:41 · CAM-01 门口 · 有人进入<br>' +
      '2025-10-25 23:44 · CAM-02 柜前 · 停留 7 分 12 秒<br>' +
      '2025-10-25 23:51 · CAM-03 楼道 · 走向 404 室<br>' +
      '2025-10-25 23:52 · 所有通道 · 记录中断' +
      '</div>' +
      '<button class="btn block line" style="margin-top:12px" data-act="clue" data-tag="cams">查看完整回放</button>' +
      '</div></div></div>';
  }

  /* ==================== 我的 ==================== */

  function viewMe() {
    var ref = S.ref;
    var refBlock = '';
    if (ref) {
      refBlock = '<div class="card"><div class="card-hd">朋友转达</div><div class="card-bd">' +
        '<div class="note">' + (ref.f ? '<b>' + h(ref.f) + '</b> 让我转告你：<br>' : '') +
        (ref.s ? '「' + h(ref.s) + '」' : '（无留言）') + '</div></div></div>';
    }

    return '' +
      '<div class="wrap">' +
      '<div class="card">' +
      '<div class="card-hd">我的信息</div>' +
      '<div class="card-bd">' +
      '<div class="rowlist" style="padding:0">' +
      '<div class="row"><span class="k">称呼</span><span class="v" id="nameCell">' +
      (S.name ? h(S.name) : '<span style="color:#8a928e">未填写</span>') + '</span></div>' +
      '<div class="row"><span class="k">绑定手机</span><span class="v">尾号 8821</span></div>' +
      '<div class="row"><span class="k">驿站</span><span class="v">幸福里 7 号楼底商</span></div>' +
      '</div>' +
      '<button class="btn block line sm" style="margin-top:12px" data-act="setName">修改称呼</button>' +
      '</div></div>' +
      refBlock +
      '<div class="card">' +
      '<div class="card-hd">设置</div>' +
      '<div class="card-bd">' +
      '<div class="rowlist" style="padding:0">' +
      '<div class="row"><span class="k">音效</span><span class="v">' +
      '<button class="btn sm ' + (audioOn ? '' : 'line') + '" data-act="audio">' +
      (audioOn ? '已开启' : '已关闭') + '</button></span></div>' +
      '<div class="row"><span class="k">安全模式</span><span class="v">' +
      '<button class="btn sm ' + (S.safe ? '' : 'line') + '" data-act="safe">' +
      (S.safe ? '已开启（无闪烁）' : '关闭') + '</button></span></div>' +
      '</div>' +
      '<div class="note" style="margin-top:12px">本页含突发惊吓画面与音效。' +
      '如感不适，请开启安全模式，或直接关闭页面。</div>' +
      '</div></div>' +
      '<div class="card"><div class="card-bd" style="padding:14px">' +
      '<button class="btn block line sm" data-act="reset">清除本地记录，从头开始</button>' +
      '</div></div>' +
      '</div>';
  }

  /* ==================== 结局 ==================== */

  function viewEnding() {
    var nm = S.name || DEF_NAME;
    return '' +
      '<div class="ending">' +
      '<div class="seal" id="seal">已 签 收</div>' +
      '<h1 id="endTitle"></h1>' +
      '<div class="body" id="endBody"></div>' +
      '<div class="sign">' +
      '邻驿 · 智慧社区驿站<br>' +
      '格口 B-404 · 幸福里社区 7 号楼<br>' +
      '<span id="endTime"></span>' +
      '</div>' +
      '<div class="replay">' +
      '<button class="btn" data-act="share">把这件事告诉别人</button>' +
      '<button class="btn line" data-act="reset">重新开始</button>' +
      '</div>' +
      '</div>';
  }

  function playEnding() {
    S.ended = true;
    setLv(5);
    save();
    go('/ending');
    var nm = S.name || DEF_NAME;

    setTimeout(function () {
      var seal = $('#seal');
      if (seal) seal.classList.add('show');
      sfx('beep', 220, 0.4, 0.1);
    }, 400);

    setTimeout(function () {
      var t = $('#endTitle');
      if (t) t.textContent = '这一件，是你的。';
    }, 1400);

    var lines = [
      '你打开了 B-404。',
      '格口里没有包裹，只有一张面单。',
      '面单上的收件人写着「' + nm + '」。',
      '入库时间是今天，' + new Date().toLocaleString('zh-CN', { hour12: false }) + '。',
      '滞留天数那一栏，印着 404。',
      '你回头，柜门在你身后一格格地打开了。'
    ];

    var body = $('#endBody');
    if (!body) return;
    var i = 0;
    function nextLine() {
      if (i >= lines.length) {
        var et = $('#endTime');
        if (et) et.textContent = '记录结束 · ' + new Date().toLocaleTimeString('zh-CN', { hour12: false });
        return;
      }
      var p = document.createElement('p');
      p.className = 'type';
      body.appendChild(p);
      var txt = lines[i++];
      var j = 0;
      var iv = setInterval(function () {
        p.textContent = txt.slice(0, ++j);
        if (j >= txt.length) {
          clearInterval(iv);
          p.classList.remove('type');
          setTimeout(nextLine, 620);
        }
      }, 62);
    }
    setTimeout(nextLine, 2200);
  }

  /* ==================== 恐怖事件 ==================== */

  function recommend() {
    sheet(
      '<h3>您是不是在找这个？</h3>' +
      '<div class="sub">系统根据您的浏览记录推荐</div>' +
      '<div class="pkg" style="padding:0 0 12px;border:0" data-act="pkg" data-id="h404">' +
      '<div class="thumb"><img src="img/b404.jpg" alt=""></div>' +
      '<div class="meta"><h3>B-404 · 滞留件</h3>' +
      '<div class="sub">幸福里 7 号楼 · 404 室</div>' +
      '<div class="tags"><span class="tag red">滞留 404 天</span></div></div>' +
      '</div>' +
      '<div class="note">这件快件在柜子里放了很久了。我们不敢动它。</div>' +
      '<div class="btns"><button class="btn line" data-act="closeSheet">不用了</button>' +
      '<button class="btn" data-act="pkg" data-id="h404">看看</button></div>'
    );
    sfx('chime');
  }

  function clerkReveal() {
    if (S.ended) return;
    sheet(
      '<h3>站长 陈国栋</h3>' +
      '<div class="sub">幸福里驿站 · 站长</div>' +
      '<div class="portrait"><img src="img/clerk.jpg" alt=""></div>' +
      '<div class="note" style="line-height:1.9">' +
      '「您看到那个件了吧。」<br><br>' +
      '「B-404 我们不敢碰。上一个想开它的人，现在是我们的常客了——' +
      '每天都来，站在柜子前面，也不取件，就那么站着。」<br><br>' +
      '「您要是好奇，去看看监控。看完就明白了。」' +
      '</div>' +
      '<div class="btns"><button class="btn line" data-act="closeSheet">知道了</button>' +
      '<button class="btn" data-act="tab" data-k="cams">去看监控</button></div>'
    );
    sfx('whisper', 2.6);
  }

  function sysDialog() {
    if (S.dialogs >= 4) return;
    S.dialogs++;
    save();
    var pct = [3, 1, 0, 0][Math.min(S.dialogs - 1, 3)];
    var msgs = [
      '电池电量严重不足。请立即连接充电器。',
      '电池电量严重不足。设备将在 30 秒后关机。',
      '检测到设备正在被另一台设备读取。',
      '无法关闭。无法关闭。无法关闭。'
    ];
    sheet(
      '<h3 style="color:#c62f26">系统提示</h3>' +
      '<div class="sub">设备状态</div>' +
      '<div class="note" style="border-left:3px solid #c62f26">' + msgs[S.dialogs - 1] +
      (S.dialogs <= 2 ? '<br><br>剩余电量：' + pct + '%' : '') + '</div>' +
      '<div class="btns"><button class="btn" data-act="closeSheet">好</button></div>',
      { lock: true }
    );
    sfx('beep', 880, 0.12, 0.1);
  }

  function randomEvent() {
    if (S.ended) return;
    var lv = S.lv;
    var r = Math.random();

    if (lv === 1 && r < 0.05) {
      var img = $('.pkg .thumb img');
      if (img) {
        img.src = 'img/locker_ghost.jpg';
        setTimeout(function () { if (img) img.src = 'img/locker.jpg'; }, 220);
      }
      return;
    }

    if (lv === 2) {
      if (r < 0.03) { fx('flash'); }
      else if (r < 0.05) { corruptText(); }
      else if (r < 0.11) {
        var t = $('.card-hd .more');
        if (t) {
          var old = t.textContent;
          t.textContent = '已有 13 人关注 · 1 人正在你身后';
          setTimeout(function () { t.textContent = old; }, 2600);
        }
      }
      return;
    }

    if (lv >= 3) {
      if (r < 0.14) corruptText();
      else if (r < 0.19) { fx('flash'); sfx('static', 0.4, 0.09); }
      else if (r < 0.23) { sfx('heartbeat', 2); }
      else if (r < 0.27) { shake(); }
      else if (r < 0.32 && sinceLv() > 12000) sysDialog();
      else if (r < 0.36) {
        /* 页面自己往下滚一点 */
        window.scrollBy({ top: 120, behavior: 'smooth' });
      }
      else if (r < 0.40) {
        var c = $('.card-hd');
        if (c) {
          var o = c.textContent;
          c.textContent = '她 在 看 你';
          setTimeout(function () { c.textContent = o; }, 620);
        }
      }
    }
  }

  var hbTimer = null;
  function startHeartbeat() {
    if (hbTimer) return;
    hbTimer = setInterval(function () {
      if (document.hidden) return;
      randomEvent();
      check();
    }, 1000);
  }

  /* ==================== 聊天 ==================== */

  var chatReplies = [
    '你好，这里是幸福里驿站。',
    '取件码丢了可以凭手机尾号在柜机上查询。',
    'B-404 那个件……建议您别问了。'
  ];

  function chatScript(n) {
    var scripts = [
      '您好，我是幸福里驿站的陈国栋。',
      '您刚才是不是看了 B-404？',
      '那个件 2025 年 10 月 25 号进来的，一直没人取。',
      '我们打过收件人的电话，关机。上门敲过 404 的门，没人应。',
      '后来物业把 404 室封了。',
      '那间房现在空着，但每天夜里，柜子都会响一声。',
      '就一声。像有人在里面按开门键。',
      '您要是真想知道，去监控室看看回放吧。',
      '看完您就明白了。'
    ];
    if (n < scripts.length) return scripts[n];
    var tail = ['……', '您还在吗？', '别看了。', '您背后有人。'];
    return tail[(n - scripts.length) % tail.length];
  }

  var chatIdx = 0;

  function openChat() {
    if (S.lv < 2) {
      toast('站长暂时不在线');
      return;
    }
    chatIdx = S.chat.length;
    sheet(
      '<h3>站长 陈国栋</h3>' +
      '<div class="sub">在线 · 幸福里驿站</div>' +
      '<div class="chatlog" id="chatlog"></div>' +
      '<div class="chat-in">' +
      '<input id="chatIn" placeholder="说点什么…" maxlength="60">' +
      '<button class="btn sm" data-act="sendChat">发送</button>' +
      '</div>',
      { onMount: function () { renderChat(); } }
    );
  }

  function renderChat() {
    var log = $('#chatlog');
    if (!log) return;
    log.innerHTML = S.chat.map(function (m) {
      return '<div class="msg ' + (m.me ? 'me' : 'them') + '">' + h(m.t) + '</div>';
    }).join('');
    log.scrollTop = log.scrollHeight;
  }

  function pushChat(text, me) {
    S.chat.push({ t: text, me: !!me });
    if (S.chat.length > 40) S.chat.shift();
    save();
    renderChat();
  }

  function sendChat() {
    var inp = $('#chatIn');
    if (!inp) return;
    var v = inp.value.trim();
    if (!v) return;
    inp.value = '';
    pushChat(v, true);
    act(1);
    sfx('beep', 1400, 0.06, 0.06);

    setTimeout(function () {
      var reply;
      if (S.lv >= 3) {
        var dark = ['她在你后面。', '别回头。', '柜子开了。', '你也是滞留件。'];
        reply = dark[Math.floor(Math.random() * dark.length)];
        fx('flash');
        sfx('whisper', 1.8);
      } else {
        reply = chatScript(chatIdx++);
      }
      pushChat(reply, false);
      if (S.chat.filter(function (m) { return m.me; }).length >= 2) clue('chat');
    }, 900 + Math.random() * 900);
  }

  /* ==================== 线索 ==================== */

  var CLUE_NAMES = { parcel: '面单影像', cams: '监控回放', chat: '站长对话', sign: '签收记录' };

  function clue(tag) {
    if (!tag) return;
    if (S.clues.indexOf(tag) >= 0) return;
    S.clues.push(tag);
    save();
    applyLv(false);
    toast('线索已记录：' + (CLUE_NAMES[tag] || tag));
    sfx('chime');

    if (S.clues.length === 1) {
      setTimeout(function () {
        toast('B-404 的格口编号变了');
        var el = $('.topbar .logo');
        if (el) {
          var old = el.innerHTML;
          el.innerHTML = '<span class="ghosttext">安 息</span>';
          setTimeout(function () { el.innerHTML = old; }, 900);
        }
      }, 5500);
    }
    check();
  }

  /* ==================== VR 取件（lv4） ==================== */

  var vrScenes = [
    { img: 'img/station_night.jpg', txt: '你按下了「去取件」。\n驿站的门自己开了。', ms: 3200 },
    { img: 'img/locker.jpg', txt: '柜机屏幕亮着。\n上面只有一行字：B-404。', ms: 3000 },
    { img: 'img/locker_ghost.jpg', txt: 'B 区 4 排的柜门，\n一格格地弹开了。', ms: 3200 },
    { img: 'img/b404.jpg', txt: '只剩下最后一格。\n它在你面前，慢慢地开了。', ms: 3600 },
    { img: 'img/b404_open.jpg', txt: '里面很黑。\n黑得能听见呼吸声。', ms: 3000 }
  ];

  function toVR() {
    if (S.lv < 3) {
      toast('请先查看监控');
      return;
    }
    setLv(4);
    S.camCur = 'self';
    save();
    runVR();
  }

  function runVR() {
    var i = 0;
    $('#fx').classList.add('on');

    function step() {
      if (i >= vrScenes.length) {
        $('#fx').classList.remove('on');
        $('#fx').innerHTML = '';
        /* 跳脸 */
        sfx('scream', 0.9);
        fx('face', 'img/face.jpg');
        shake();
        setTimeout(function () { playEnding(); }, 900);
        return;
      }
      var sc = vrScenes[i++];
      $('#fx').innerHTML =
        '<div class="fx-face" style="background-image:url(' + sc.img + ');animation:none;opacity:1"></div>' +
        '<div style="position:absolute;left:0;right:0;bottom:0;padding:36px 26px 60px;' +
        'background:linear-gradient(transparent,rgba(0,0,0,.9));color:#cfd8d3;' +
        'font-size:15px;line-height:2;white-space:pre-line;text-align:center">' + h(sc.txt) + '</div>';
      sfx('static', 0.3, 0.05);
      setTimeout(step, sc.ms);
    }
    step();
  }

  /* ==================== 开柜 ==================== */

  function tryOpen() {
    if (S.clues.length === 0) {
      sheet(
        '<h3>无法开柜</h3>' +
        '<div class="sub">B-404</div>' +
        '<div class="note">该快件为超期滞留件，需站长授权。<br>' +
        '系统提示：请先核对面单信息、调阅监控回放，并联系站长。</div>' +
        '<div class="btns"><button class="btn" data-act="closeSheet">知道了</button></div>'
      );
      sfx('beep', 420, 0.18, 0.1);
      return;
    }
    if (S.lv < 3) {
      setLv(3);
    }
    toVR();
  }

  function queryCode() {
    var inp = $('#codeIn') || $('#codeIn2');
    var v = (inp && inp.value || '').replace(/\s/g, '');
    if (!v) { toast('请输入取件码'); return; }
    sfx('beep', 1240, 0.09, 0.12);

    if (v === '404404' || v === '404' || v === 'B404') {
      go('/pkg/h404');
      return;
    }
    var hit = PKGS.filter(function (p) {
      return p.code.replace(/-/g, '').toUpperCase() === v.toUpperCase();
    })[0];
    if (hit) {
      go('/pkg/' + hit.id);
      return;
    }
    toast('未查询到该取件码');
    setTimeout(function () { toast('您是不是输错了？'); }, 1400);
  }

  /* ==================== 绑定 ==================== */

  function bindView() {
    var view = $('#view');
    view.onclick = function (e) {
      var t = e.target.closest('[data-act]');
      if (!t) return;
      var a = t.dataset.act;

      if (a === 'pkg') { act(1); go('/pkg/' + t.dataset.id); }
      else if (a === 'tab') { act(1); go('/' + (t.dataset.k || '')); }
      else if (a === 'query') { act(1); queryCode(); }
      else if (a === 'openLocker') { act(1); toast('柜门已打开：' + t.dataset.code); sfx('latch'); }
      else if (a === 'clue') { act(1); clue(t.dataset.tag); }
      else if (a === 'tryOpen') { act(1); tryOpen(); }
      else if (a === 'toVR') { act(1); toVR(); }
      else if (a === 'cam') {
        act(0.5);
        S.camCur = t.dataset.id;
        save();
        sfx('static', 0.22, 0.06);
        route(true);
      }
      else if (a === 'setName') { act(0.5); askName(); }
      else if (a === 'audio') { setAudio(!audioOn); route(true); }
      else if (a === 'safe') { S.safe = !S.safe; save(); applyLv(false); route(true); }
      else if (a === 'reset') { confirmReset(); }
      else if (a === 'sendChat') { sendChat(); }
      else if (a === 'share') { doShare(); }
    };

    view.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.target.id === 'codeIn' || e.target.id === 'codeIn2')) {
        e.preventDefault();
        queryCode();
      }
      if (e.key === 'Enter' && e.target.id === 'chatIn') {
        e.preventDefault();
        sendChat();
      }
    });

    if (location.hash.indexOf('/pkg/h404') >= 0) {
      var hi = $('#heroImg');
      if (hi) hi.onclick = function () {
        act(0.5);
        if (S.lv >= 2 && Math.random() < 0.6) {
          hi.src = 'img/b404_open.jpg';
          hi.classList.add('imgswap');
          sfx('whisper', 1.4);
          setTimeout(function () {
            hi.src = 'img/b404.jpg';
            hi.classList.remove('imgswap');
          }, 700);
        }
      };
    }
  }

  function askName() {
    sheet(
      '<h3>修改称呼</h3>' +
      '<div class="sub">驿站会用这个称呼找你</div>' +
      '<input id="nameIn" maxlength="10" placeholder="怎么称呼您？" ' +
      'style="width:100%;border:1px solid #e3e5e2;border-radius:9px;padding:12px;font-size:15px;outline:none" ' +
      'value="' + h(S.name) + '">' +
      '<div class="btns"><button class="btn line" data-act="closeSheet">取消</button>' +
      '<button class="btn" data-act="saveName">保存</button></div>'
    );
    setTimeout(function () {
      var i = $('#nameIn');
      if (i) i.focus();
    }, 120);
  }

  function confirmReset() {
    sheet(
      '<h3>清除本地记录</h3>' +
      '<div class="sub">此操作不可撤销</div>' +
      '<div class="note">你的进度、线索和称呼都会丢失。<br>B-404 会重新变回一个普通的格口。</div>' +
      '<div class="btns"><button class="btn line" data-act="closeSheet">取消</button>' +
      '<button class="btn" data-act="doReset">清除</button></div>'
    );
  }

  function doShare() {
    var nm = S.name || DEF_NAME;
    var code = encodeShare({
      f: nm,
      s: 'B-404 那个件，别去开。',
      t: nm
    });
    var url = location.origin + location.pathname + '?ref=' + code + '#/pkg/h404';
    var txt = '邻驿 · 幸福里 7 号楼\nB-404 滞留件，去看看吧。\n' + url;

    if (navigator.share) {
      navigator.share({ title: '邻驿 · 智慧社区驿站', text: txt }).catch(function () { });
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(txt).then(function () {
        toast('链接已复制');
      }).catch(function () {
        sheet('<h3>复制下面的链接</h3><div class="note" style="word-break:break-all">' + h(url) + '</div>' +
          '<div class="btns"><button class="btn" data-act="closeSheet">好</button></div>');
      });
    } else {
      sheet('<h3>复制下面的链接</h3><div class="note" style="word-break:break-all">' + h(url) + '</div>' +
        '<div class="btns"><button class="btn" data-act="closeSheet">好</button></div>');
    }
  }

  /* ==================== 全局弹窗绑定 ==================== */

  function bindSheet() {
    var mask = $('#mask');
    mask.onclick = function (e) {
      if (e.target === mask && !mask.dataset.lock) { closeSheet(); return; }
      var t = e.target.closest('[data-act]');
      if (!t) return;
      var a = t.dataset.act;

      if (a === 'closeSheet') closeSheet();
      else if (a === 'pkg') { closeSheet(); act(1); go('/pkg/' + t.dataset.id); }
      else if (a === 'tab') { closeSheet(); act(1); go('/' + (t.dataset.k || '')); }
      else if (a === 'sendChat') sendChat();
      else if (a === 'saveName') {
        var i = $('#nameIn');
        S.name = (i && i.value.trim().slice(0, 10)) || '';
        save();
        closeSheet();
        route(true);
        toast('称呼已保存');
      }
      else if (a === 'doReset') { closeSheet(); reset(); }
    };

    mask.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.id === 'chatIn') {
        e.preventDefault();
        sendChat();
      }
      if (e.key === 'Enter' && e.target.id === 'nameIn') {
        e.preventDefault();
        var i = $('#nameIn');
        S.name = (i && i.value.trim().slice(0, 10)) || '';
        save(); closeSheet(); route(true); toast('称呼已保存');
      }
    });
  }

  /* ==================== 调试台 ==================== */

  var dbgOn = false;

  function toggleDbg() {
    dbgOn = !dbgOn;
    var d = $('#dbg');
    d.classList.toggle('on', dbgOn);
    if (dbgOn) renderDbg();
  }

  function renderDbg() {
    var d = $('#dbg');
    if (!dbgOn) return;
    d.innerHTML =
      '<div><b>lv</b> ' + S.lv + ' · <b>acts</b> ' + S.acts.toFixed(1) +
      ' · <b>sinceLv</b> ' + Math.floor(sinceLv() / 1000) + 's</div>' +
      '<div><b>clues</b> ' + (S.clues.join(',') || '—') + '</div>' +
      '<div><b>chat</b> ' + S.chat.length + ' · <b>dialogs</b> ' + S.dialogs + '</div>' +
      '<div style="margin-top:6px">' +
      [0, 1, 2, 3, 4].map(function (n) { return '<span class="dbtn" data-lv="' + n + '">lv' + n + '</span>'; }).join('') +
      '<span class="dbtn" data-lv="ending">结局</span>' +
      '<span class="dbtn" data-lv="reset">重置</span>' +
      '</div>';
  }

  function bindDbg() {
    $('#dbg').onclick = function (e) {
      var t = e.target.closest('[data-lv]');
      if (!t) return;
      var v = t.dataset.lv;
      if (v === 'reset') { reset(); return; }
      if (v === 'ending') { playEnding(); return; }
      S.lv = Math.max(0, parseInt(v, 10) - 1);
      S.lvAt = nowMs();
      save();
      setLv(parseInt(v, 10));
      renderDbg();
    };
  }

  /* ==================== 启动 ==================== */

  function boot() {
    load();

    /* 音效偏好 */
    try {
      var a = localStorage.getItem(SKEY + '_audio');
      if (a === '1') { audioOn = true; }
    } catch (e) { }

    /* 隐藏入口 */
    var hh = location.hash;
    if (hh === '#safe') {
      S.safe = true; save();
      location.hash = '#/';
    }
    if (hh === '#reset') {
      reset(); return;
    }

    var params = new URLSearchParams(location.search);
    if (params.get('c') === '1' || params.get('creator') === '1') {
      setTimeout(toggleDbg, 300);
    }
    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        toggleDbg();
      }
    });

    /* 首次进入时，必须先有一次用户交互才能开声音 */
    if (audioOn) {
      var once = function () {
        document.removeEventListener('pointerdown', once);
        setAudio(true);
      };
      document.addEventListener('pointerdown', once);
    }

    applyLv(false);
    bindSheet();
    bindDbg();

    window.addEventListener('hashchange', function () {
      act(1);
      route();
    });

    route();
    startHeartbeat();

    /* 首屏欢迎 */
    if (S.lv === 0 && S.acts === 0 && !S.ended) {
      setTimeout(function () {
        sheet(
          '<h3>欢迎来到邻驿</h3>' +
          '<div class="sub">幸福里社区 7 号楼 · 智慧驿站</div>' +
          '<div class="note">本站已接入社区智能安防系统，全程录像。<br>' +
          '输入取件码即可自助开柜，24 小时服务。</div>' +
          '<div class="note" style="margin-top:10px;color:#8a928e">' +
          '提示：本页面含突发惊吓画面与音效。可在「我的 → 安全模式」中关闭。</div>' +
          '<div class="btns"><button class="btn line" data-act="closeSheet">稍后</button>' +
          '<button class="btn" data-act="audioAndGo">开启音效，开始</button></div>'
        );
      }, 700);
    }

    /* 载入时如果已经到 lv3 以上，补一次提示 */
    if (S.lv >= 3 && !S.ended) {
      setTimeout(function () { toast('监控信号异常'); }, 2200);
    }
    if (S.ended && location.hash.indexOf('/ending') < 0) {
      /* 已经通关的，不强制跳转 */
    }

    setInterval(function () {
      if (dbgOn) renderDbg();
    }, 500);
  }

  /* audioAndGo 特殊处理 */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-act="audioAndGo"]');
    if (!t) return;
    setAudio(true);
    closeSheet();
    toast('音效已开启');
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

})();
