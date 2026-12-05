/* ==========================================================
   六夜 · 入口
   六个夜里发生的事，不是六件事，是同一件。
   ========================================================== */
(function () {
  'use strict';

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var C = (typeof window !== 'undefined' && window.CANON) ? window.CANON : null;

  /* 六夜：时间、地点、一句话、那份不对劲 */
  var NIGHT = [
    {
      id: 'post', n: '01', time: '20:10', place: '邻驿',
      dir: 'post/index.html',
      sub: '西环路 404 号店',
      line: '你有一个包裹。它在这儿放了四百零四天。',
      odd: '短信说格口 404。柜子上只有三十格，编到 030。',
      tags: ['三十格', '滞留簿', '三个箱子']
    },
    {
      id: 'bus', n: '02', time: '23:47', place: '末班公交',
      dir: 'bus/index.html',
      sub: '环线 · 末班 7 路',
      line: '这是今晚最后一班。车上除了你，还有六个人。',
      odd: '每一站都有人上来。没有人下去。',
      tags: ['报站', '座位', '车票']
    },
    {
      id: 'ward', n: '03', time: '02:00', place: '夜班病房',
      dir: 'ward/index.html',
      sub: '住院部 · 三楼东',
      line: '你替人守一夜。这一层今晚只有三张床有人。',
      odd: '三号床的心率是零。护士说这是正常的。',
      tags: ['病历', '巡房', '呼叫铃']
    },
    {
      id: 'radio', n: '04', time: '03:30', place: '午夜电台',
      dir: 'radio/index.html',
      sub: '调频 99.7',
      line: '你在值夜班。热线一共六条线，全亮着。',
      odd: '主持人的声音，和你在录音里听见的自己一模一样。',
      tags: ['热线', '带子', '点歌']
    },
    {
      id: 'lost', n: '05', time: '05:40', place: '寻人启事',
      dir: 'lost/index.html',
      sub: '城南派出所 · 便民栏',
      line: '你去看一张启事。上面的人是你。',
      odd: '启事编号 0417，贴在栏上十九年，没有换过纸。',
      tags: ['照片', '编号', '辨认']
    },
    {
      id: 'lift', n: '06', time: '04:44', place: '电梯日志',
      dir: 'lift/index.html',
      sub: '19 层 · 故障码 E404',
      line: '你按了十九。电梯往上走，走过了十九。',
      odd: '04:44 比 05:40 早。这一夜的时间是倒着走的。',
      tags: ['楼层', '小票', '检修']
    }
  ];

  function read() {
    if (!C) return { name: '', seen: {}, items: {}, deaths: 0 };
    try {
      var d = C.read ? C.read() : null;
      return d || { name: '', seen: {}, items: {}, deaths: 0 };
    } catch (e) { return { name: '', seen: {}, items: {}, deaths: 0 }; }
  }
  function seenOf(id) {
    var d = read();
    return (d.seen && d.seen[id]) || null;
  }
  function itemsCount() {
    if (!C) return 0;
    try { return (C.items() || []).length; } catch (e) { return 0; }
  }
  function nameNow() {
    if (!C) return '';
    try { return C.name() || ''; } catch (e) { return ''; }
  }
  function deathsNow() {
    if (!C) return 0;
    try { return C.deaths() || 0; } catch (e) { return 0; }
  }

  /* ---------- 音效（现场合成，默认关） ---------- */
  var actx = null, soundOn = false;
  function tone(f, dur, type, vol) {
    if (!soundOn) return;
    if (!actx) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      try { actx = new A(); } catch (e) { return; }
    }
    try {
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine';
      o.frequency.value = f;
      g.gain.value = vol == null ? 0.04 : vol;
      o.connect(g); g.connect(actx.destination);
      var t = actx.currentTime;
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { }
  }

  /* ==========================================================
     渲染
     ========================================================== */
  function render() {
    var v = $('#view');
    if (!v) return;
    var nm = nameNow();
    var items = itemsCount();
    var deaths = deathsNow();
    var done = 0;
    NIGHT.forEach(function (n) { if (seenOf(n.id)) done++; });
    var out = [];

    /* ---------- 抬头 ---------- */
    out.push('<section class="hero">');
    out.push('<div class="hero-k">你 · 天生阴体 · 子时生</div>');
    out.push('<h1>六 夜</h1>');
    out.push('<div class="hero-l"></div>');
    out.push('<p class="hero-p">');
    out.push('你生下来的时候没有哭。<br>');
    out.push('医生拍了很多下，你才哭。你哭的时候，产房里的灯灭了一盏。<br>');
    out.push('从那以后你身上就有一道缝，没关严。');
    out.push('</p>');
    out.push('<p class="hero-p dim">');
    out.push('你能看见他们。他们也能看见你。<br>');
    out.push('他们不恨你。他们只是想借你的门过去。<br>');
    out.push('所以到了晚上，你总有事。<br>');
    out.push('——这六个夜里的事，不是六件事，是同一件。');
    out.push('</p>');
    out.push('</section>');

    /* ---------- 名字 ---------- */
    if (!nm) {
      out.push('<section class="card need">');
      out.push('<div class="card-t">先说你叫什么</div>');
      out.push('<div class="card-p">六篇共用这一个名字。你写过一次，后面就都记住了。<br>' +
        '——反正你也不确定那是不是你的名字。</div>');
      out.push('<div class="inputrow"><input id="nmIn" maxlength="12" placeholder="你的名字"></div>');
      out.push('<div class="btnrow"><button class="btn" id="nmGo" type="button">写上去</button></div>');
      out.push('</section>');
    } else {
      out.push('<section class="me">');
      out.push('<span class="me-k">登记名</span><span class="me-v">' + esc(nm) + '</span>');
      out.push('<span class="me-k">走过</span><span class="me-v">' + done + ' / 6</span>');
      out.push('<span class="me-k">信物</span><span class="me-v">' + items + ' / 6</span>');
      out.push('<span class="me-k">死过</span><span class="me-v">' + deaths + ' 次</span>');
      out.push('</section>');
    }

    /* ---------- 时间轴 ---------- */
    out.push('<section class="timeline">');
    out.push('<div class="tl-h"><span>夜</span><span>时间</span><span>地方</span><span>状态</span></div>');

    NIGHT.forEach(function (n, i) {
      var s = seenOf(n.id);
      var cls = 'tl-row' + (s ? ' done' : '') + (s && s.kind === 'd' ? ' dead' : '');
      if (!C) cls += ' noCanon';
      out.push('<a class="' + cls + '" href="' + n.dir + '">');
      out.push('<span class="tl-n">' + n.n + '</span>');
      out.push('<span class="tl-t">' + esc(n.time) + '</span>');
      out.push('<span class="tl-p">' + esc(n.place) + '<i>' + esc(n.sub) + '</i></span>');
      out.push('<span class="tl-s">' + (s ? (s.kind === 'd' ? '已注销' : (s.kind === 't' ? '看懂了' : '已结')) : '未进入') + '</span>');
      out.push('</a>');

      out.push('<div class="tl-d">');
      out.push('<div class="tl-line">' + esc(n.line) + '</div>');
      out.push('<div class="tl-odd">' + esc(n.odd) + '</div>');
      out.push('<div class="tl-tags">');
      n.tags.forEach(function (t) { out.push('<span>' + esc(t) + '</span>'); });
      out.push('</div>');
      out.push('</div>');
    });
    out.push('</section>');

    /* ---------- 主线解释 ---------- */
    out.push('<section class="card">');
    out.push('<div class="card-t">这六夜是这么排的</div>');
    out.push('<div class="card-p">' +
      '第一夜你在一家驿站取一个滞留了四百零四天的包裹。<br>' +
      '第二夜你在末班车上，车上的人都刚从别的地方出来。<br>' +
      '第三夜你替人守病房，三号床的病历写着你的生日。<br>' +
      '第四夜你在电台值夜班，带子里录着你的声音。<br>' +
      '第五夜你去派出所看一张寻人启事，照片上是你。<br>' +
      '第六夜你坐上电梯，按了十九。<br><br>' +
      '你以为是六件不相干的事。<br>' +
      '直到第六夜你才发现，按时间排，第六夜比第五夜还早。<br>' +
      '因为第六夜不是在往前走。' +
      '</div>');
    out.push('</section>');

    /* ---------- 信物 ---------- */
    out.push('<section class="card">');
    out.push('<div class="card-t">六件东西</div>');
    if (C) {
      var list = [];
      try { list = C.items() || []; } catch (e) { list = []; }
      out.push('<div class="items">');
      (C.ORDER || []).forEach(function (id) {
        var name = (C.NAMES && C.NAMES[id]) || id;
        var has = list.indexOf(id) >= 0;
        var key = { post: 'PARCEL', bus: 'TICKET', ward: 'CHART', radio: 'TAPE', lost: 'NOTICE', lift: 'RECEIPT' }[id];
        out.push('<div class="item' + (has ? ' has' : '') + '">');
        out.push('<b>' + esc(name) + '</b>');
        out.push('<span>' + esc(has ? ((C.ITEMS && C.ITEMS[key]) || '已得') : '尚 未') + '</span>');
        out.push('</div>');
      });
      out.push('</div>');
      out.push('<div class="card-p" style="font-size:12.5px;margin-top:12px">' +
        '这六件东西你都是在不同的夜里捡的。你把它们放在同一个抽屉里。<br>' +
        '你没想过它们能拼起来。</div>');
    } else {
      out.push('<div class="card-p">读不到存档，六夜之间不会互相记得。<br>' +
        '每一篇仍然可以单独玩完。</div>');
    }
    out.push('</section>');

    /* ---------- 终章 ---------- */
    var unlocked = done >= 6 || items >= 6;
    out.push('<section class="final' + (unlocked ? ' open' : '') + '">');
    out.push('<div class="fin-k">第 七 夜</div>');
    if (unlocked) {
      out.push('<h2>出生证明</h2>');
      out.push('<div class="card-p">' +
        '六件东西摊在桌上，能拼出一张纸。<br>' +
        '纸上有两栏是空的：出生时间空着，死亡时间已经填好了。<br>' +
        '笔在你手里。' +
        '</div>');
      out.push('<div class="btnrow"><a class="btn big" href="final/index.html">进去</a></div>');
    } else {
      out.push('<h2>还差 ' + (6 - done) + ' 夜</h2>');
      out.push('<div class="card-p">' +
        '你把六件东西摊在桌上，它们什么也不是。<br>' +
        '要凑齐六件，这张纸才肯显出字来。' +
        '</div>');
    }
    out.push('</section>');

    /* ---------- 说明 ---------- */
    out.push('<section class="note">');
    out.push('<p>每一夜都能单独玩。死了不算失败，死了也是走过了一夜——' +
      '只是第二天你会带着昨晚的东西继续过。</p>');
    out.push('<p>六篇共用一个存档。你在这里写下的名字，六篇里都叫这个。</p>');
    out.push('<p class="tiny">按 Ctrl+Shift+D 调出调试台 · 地址后加 ?c=1 效果相同 · ' +
      '任意页面加 #safe 进安全模式（关掉所有动效与音效）</p>');
    if (unlocked) {
      out.push('<div class="btnrow"><button class="btn ghost" id="clr" type="button">擦掉这六夜</button></div>');
    }
    out.push('</section>');

    v.innerHTML = out.join('');
    bind();
  }

  /* ==========================================================
     交互
     ========================================================== */
  function bind() {
    var nb = $('#nmGo');
    var ni = $('#nmIn');
    if (nb && ni) {
      var go = function () {
        var v = String(ni.value || '').trim().slice(0, 12);
        if (!v) { ni.focus(); return; }
        if (C) { try { C.name(v); } catch (e) { } }
        tone(880, 0.09, 'sine', 0.04);
        render();
      };
      nb.addEventListener('click', go);
      ni.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') go();
      });
    }

    var sb = $('#soundBtn');
    if (sb) {
      sb.className = 'ic' + (soundOn ? ' on' : '');
      sb.addEventListener('click', function () {
        soundOn = !soundOn;
        sb.className = 'ic' + (soundOn ? ' on' : '');
        if (soundOn) tone(660, 0.08, 'sine', 0.04);
      });
    }

    var cl = $('#clr');
    if (cl) {
      cl.addEventListener('click', function () {
        if (C) { try { C.reset(); } catch (e) { } }
        render();
      });
    }

    $$('.tl-row').forEach(function (a) {
      a.addEventListener('click', function () { tone(520, 0.05, 'square', 0.03); });
    });
  }

  /* ==========================================================
     调试台
     ========================================================== */
  var dbgOn = false;
  function toggleDbg() {
    dbgOn = !dbgOn;
    var d = document.getElementById('dbg');
    if (!d) {
      d = document.createElement('div');
      d.id = 'dbg';
      document.body.appendChild(d);
    }
    d.className = dbgOn ? 'on' : '';
    if (!dbgOn) return;
    var rows = [
      ['canon', C ? 'on' : 'off'],
      ['name', nameNow() || '—'],
      ['items', itemsCount() + '/6'],
      ['deaths', deathsNow()],
      ['done', (function () { var n = 0; NIGHT.forEach(function (x) { if (seenOf(x.id)) n++; }); return n; })() + '/6'],
      ['storage', C ? (C.KEY || '—') : '—']
    ];
    var h = rows.map(function (r) {
      return '<div class="dr"><span>' + r[0] + '</span><b>' + String(r[1]) + '</b></div>';
    }).join('');
    h += '<div class="dbtns">';
    h += '<button data-d="all">全给信物</button>';
    h += '<button data-d="pass">全标走过</button>';
    h += '<button data-d="clr">清档</button>';
    h += '</div>';
    d.innerHTML = h;
    $$('[data-d]', d).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-d');
        if (!C) return;
        if (k === 'all') {
          Object.keys(C.ITEMS || {}).forEach(function (k2) { try { C.addItem(k2); } catch (e) { } });
        } else if (k === 'pass') {
          (C.ORDER || []).forEach(function (id) {
            try { C.finish(id, 's', 'stub', {}); } catch (e) { }
          });
        } else if (k === 'clr') {
          try { C.reset(); } catch (e) { }
        }
        toggleDbg(); toggleDbg(); render();
      });
    });
  }

  /* ==========================================================
     启动
     ========================================================== */
  function boot() {
    render();
    var q = new URLSearchParams(location.search);
    if (q.get('c') === '1') toggleDbg();
    document.addEventListener('keydown', function (ev) {
      if (ev.ctrlKey && ev.shiftKey && (ev.key === 'D' || ev.key === 'd')) {
        ev.preventDefault && ev.preventDefault();
        toggleDbg();
      }
    });
    /* 从任何一篇回来都刷新一次 */
    window.addEventListener('hashchange', render);
    window.addEventListener('focus', render);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) render();
    });
  }

  window.__HUB__ = {
    NIGHT: NIGHT,
    render: render,
    toggleDbg: toggleDbg,
    read: read,
    itemsCount: itemsCount,
    nameNow: nameNow,
    deathsNow: deathsNow,
    seenOf: seenOf
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
