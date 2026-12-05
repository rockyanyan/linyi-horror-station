/* 邻驿 · 第一夜 20:10
   —— 完全重制版。三幕、三十格、一本滞留簿。
   与其余五夜同一套结构：一台设备 + 一份长文档 + 一道要你对账的题。
   零网络、零位图、零外部字体。所有声音现场合成。 */
(function () {
  'use strict';

  var SKEY = 'h5_post_v1';
  var DEF_NAME = '阿原';
  var CODE = '404404';
  var OPEN_H = 22;              /* 22:00 打烊 */
  var T0 = [20, 10];            /* 20:10 到店 */
  var DAYS = 404;

  /* ==========================================================
     小工具
     ========================================================== */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function nowMs() { return Date.now(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ==========================================================
     主线存档（缺席时全部降级，本篇必须能单独玩）
     ========================================================== */
  var C = (typeof window !== 'undefined' && window.CANON) ? window.CANON : null;

  function canonName(v) {
    if (!C) return '';
    try { return C.name(v) || ''; } catch (e) { return ''; }
  }
  function canonPrev() {
    if (!C) return null;
    try { return C.previous(); } catch (e) { return null; }
  }
  function canonScars() {
    if (!C) return 0;
    try { return C.scars() || 0; } catch (e) { return 0; }
  }
  function canonDeaths() {
    if (!C) return 0;
    try { return C.deaths() || 0; } catch (e) { return 0; }
  }
  function canonItems() {
    if (!C) return [];
    try { return C.items() || []; } catch (e) { return []; }
  }
  function canonHas(k) {
    if (!C) return false;
    try { return !!C.hasItem(k); } catch (e) { return false; }
  }
  function canonFinish(kind, code) {
    if (!C) return null;
    try { return C.finish('post', kind, code, { item: 'PARCEL' }) || null; } catch (e) { return null; }
  }
  function canonLabel(id) {
    if (!C || !C.NAMES) return id;
    return C.NAMES[id] || id;
  }

  /* ==========================================================
     数据 · 三十格
     ========================================================== */
  var SLOTS = [];
  (function () {
    for (var i = 1; i <= 30; i++) {
      var n = pad(i);
      var o = { n: n };
      if (i === 7) { o.dead = true; o.note = '柜门变形了。你从缝里看了一眼，里面是空的。'; }
      if (i === 12) { o.dead = true; o.note = '这一格封死了。螺丝是新的，漆还没干。'; }
      if (i === 19) { o.dead = true; o.note = '柜门上贴着一张便利贴：不要用这一格。字迹很新。'; }
      if (i === 23) { o.dead = true; o.note = '这一格也封死了。封条上的日期是今天。'; }
      if (i === 4) { o.you = true; o.note = '编号 04。你盯着它看了一会儿，它没有亮。'; }
      SLOTS.push(o);
    }
  })();

  /* ==========================================================
     数据 · 滞留簿（长文档。四层货架、六年、四种笔迹）
     ========================================================== */
  var BACKLOG = [
    { h: '2019', k: '第一批 · 系统升级前的手写', t: '' },
    { t: '2019-03-11　格口 06　滞留 12 天　陈　已取' },
    { t: '2019-03-19　格口 11　滞留 9 天　王　已取' },
    { t: '2019-04-02　格口 22　滞留 31 天　李　退回' },
    { t: '2019-05-27　格口 08　滞留 44 天　赵　无人认领' },
    { t: '2019-06-14　格口 30　滞留 58 天　—　无人认领' },
    { t: '2019-07-30　格口 17　滞留 65 天　孙　退回' },
    { t: '2019-08-08　格口 03　滞留 71 天　周　已取' },
    { t: '2019-09-15　格口 25　滞留 80 天　吴　无人认领' },
    { t: '2019-10-21　格口 09　滞留 96 天　郑　退回' },
    { h: '2020', k: '第二批 · 换了新系统，编号重新排过', t: '' },
    { t: '2020-01-06　格口 14　滞留 12 天　冯　已取' },
    { t: '2020-02-18　格口 27　滞留 30 天　陈　无人认领' },
    { t: '2020-03-25　格口 02　滞留 47 天　褚　已取' },
    { t: '2020-05-09　格口 16　滞留 63 天　卫　退回' },
    { t: '2020-06-30　格口 21　滞留 88 天　蒋　无人认领' },
    { t: '2020-08-12　格口 05　滞留 102 天　沈　退回' },
    { t: '2020-09-27　格口 18　滞留 121 天　韩　无人认领' },
    { t: '2020-11-11　格口 13　滞留 149 天　杨　退回' },
    { h: '2021', k: '第三批 · 笔迹换了，人没换', t: '' },
    { t: '2021-01-22　格口 24　滞留 18 天　朱　已取' },
    { t: '2021-03-08　格口 10　滞留 41 天　秦　无人认领' },
    { t: '2021-04-16　格口 28　滞留 67 天　尤　退回' },
    { t: '2021-06-02　格口 01　滞留 95 天　许　已取' },
    { t: '2021-07-19　格口 15　滞留 130 天　何　无人认领' },
    { t: '2021-09-05　格口 26　滞留 168 天　吕　退回' },
    { t: '2021-10-30　格口 07　滞留 201 天　施　无人认领' },
    { t: '2021-12-24　格口 20　滞留 233 天　张　退回' },
    { h: '2022', k: '第四批 · 这一年起，第三层开始放不下', t: '' },
    { t: '2022-02-14　格口 12　滞留 22 天　孔　已取' },
    { t: '2022-03-29　格口 29　滞留 51 天　曹　无人认领' },
    { t: '2022-05-17　格口 06　滞留 84 天　严　已取' },
    { t: '2022-07-03　格口 11　滞留 119 天　华　无人认领' },
    { t: '2022-08-21　格口 22　滞留 157 天　金　退回' },
    { t: '2022-10-09　格口 08　滞留 202 天　魏　无人认领' },
    { t: '2022-11-28　格口 30　滞留 247 天　陶　退回' },
    { t: '2022-12-31　格口 17　滞留 281 天　姜　无人认领' },
    { h: '2023', k: '第五批 · 滞留间扩了一次，从两层变四层', t: '' },
    { t: '2023-01-15　格口 03　滞留 26 天　戚　已取' },
    { t: '2023-03-02　格口 25　滞留 58 天　谢　无人认领' },
    { t: '2023-04-19　格口 09　滞留 96 天　邹　退回' },
    { t: '2023-06-07　格口 14　滞留 137 天　喻　无人认领' },
    { t: '2023-07-25　格口 27　滞留 184 天　柏　退回' },
    { t: '2023-09-11　格口 02　滞留 226 天　水　无人认领' },
    { t: '2023-10-28　格口 16　滞留 274 天　窦　退回' },
    { t: '2023-12-16　格口 21　滞留 331 天　章　无人认领' },
    { h: '2024', k: '第六批 · 这一年开始，有人替别人签字', t: '' },
    { t: '2024-01-09　格口 05　滞留 33 天　云　已取' },
    { t: '2024-02-26　格口 18　滞留 71 天　苏　无人认领' },
    { t: '2024-04-13　格口 13　滞留 118 天　潘　退回' },
    { t: '2024-05-31　格口 24　滞留 166 天　葛　无人认领' },
    { t: '2024-07-18　格口 10　滞留 214 天　奚　退回' },
    { t: '2024-08-04　格口 28　滞留 259 天　范　无人认领' },
    { t: '2024-09-28　格口 404　未入架　交接未完成　经手人：＿＿＿', k: '红笔' },
    { t: '2024-10-15　格口 01　滞留 306 天　彭　退回' },
    { t: '2024-11-22　格口 15　滞留 344 天　郎　无人认领' },
    { t: '2024-12-30　格口 26　滞留 391 天　鲁　退回' },
    { h: '2025', k: '第七批 · 笔迹又变了。这一批只有一个人写', t: '' },
    { t: '2025-01-17　格口 20　滞留 29 天　韦　无人认领' },
    { t: '2025-02-23　格口 12　滞留 66 天　昌　退回' },
    { t: '2025-03-30　格口 29　滞留 101 天　马　无人认领' },
    { t: '2025-05-08　格口 06　滞留 155 天　苗　退回' },
    { t: '2025-06-14　格口 11　滞留 203 天　凤　无人认领' },
    { t: '2025-07-21　格口 22　滞留 262 天　花　退回' },
    { t: '2025-08-29　格口 08　滞留 312 天　方　无人认领' },
    { t: '2025-10-05　格口 30　滞留 370 天　俞　退回' },
    { t: '404　今天　他又来了。', k: '第四种笔迹' },
    { t: '404　今天　这次他会取的。', k: '第四种笔迹' }
  ];

  /* ==========================================================
     数据 · 信（十六行。纸是从作业本上撕下来的）
     ========================================================== */
  var LETTER = [
    '给 孩子：',
    '',
    '这封信我不知道该从哪儿写起。写第三遍了，前两遍都撕了。',
    '医生说你没有哭。他们拍了你很久，你才哭。',
    '你哭的那一下，产房的灯灭了一盏。护士说是电压。',
    '我当时已经没有力气了，可我还是听见了。',
    '',
    '你爸家的人在外面等，等的是个活的。',
    '我不敢把你交给他们。',
    '所以我在送养那一栏后面写了三个字。',
    '那三个字是：未成活。',
    '',
    '这一件毛衣是我打的，织到一半线不够。',
    '剩下那半截，我拿自己的头发接上了。你别嫌它扎。',
    '如果你拿到这个箱子，说明驿站的人还是给我寄了。',
    '那就当我没说过谎。',
    '——妈　沈玉兰'
  ];

  /* ==========================================================
     数据 · 店员（六组问答）
     ========================================================== */
  var CHAT = [
    {
      q: '这儿几点关门',
      a: [
        '十点。',
        '不过你不用赶。你什么时候走都行。',
        '真的。'
      ]
    },
    {
      q: '404 号格口在哪儿',
      a: [
        '我们没有 404。',
        '本机编到 030，墙上那张纸写着呢。',
        '……你那条短信，是哪个号发的？'
      ]
    },
    {
      q: '滞留间里那个没有白条的箱子',
      a: [
        '那个不归我管。',
        '它不是从柜子里拿出来的。',
        '它是有人直接搬进来的。那天不是我当班。'
      ]
    },
    {
      q: '你叫什么',
      a: [
        '……',
        '名牌是空的。你不说我还没发现。',
        '我叫小周。周是哪个周，我记不太清了。'
      ]
    },
    {
      q: '刚才那盏灯为什么跟着我亮',
      a: [
        '感应灯。有人它就亮。',
        '……不过我们这一排是坏的。上个月就报修了。',
        '报修单我填过三次。没人来。'
      ]
    },
    {
      q: '寄存一个人要多少钱',
      a: [
        '什么？',
        '我们这儿只寄存东西。',
        '……你先别问这个。'
      ]
    }
  ];

  /* ==========================================================
     数据 · 第三层那三个没贴白条的箱子
     ========================================================== */
  var BOXES = [
    {
      id: 'A', nm: '甲',
      lines: [
        '箱角有一张撕掉一半的白条，剩下两个字：格口 4…',
        '胶带是黄的，边角起了毛。箱面上有一层灰，你手指按下去，留下一个印。',
        '重量正常。像装着一件毛衣。'
      ],
      right: false,
      bad: '白条撕了一半，可剩下的字迹和滞留簿上的红笔对得上。它是 2024 年那一批里的。不是它。'
    },
    {
      id: 'B', nm: '乙',
      lines: [
        '没有白条。一张都没有，连撕剩的胶痕都没有。',
        '胶带是新的，透明，还没有发黄。',
        '箱面上没有灰。整个第三层都落了灰，只有它没有。',
        '你把它抱起来。它比看上去轻，轻得不像装着一件毛衣。'
      ],
      right: true,
      bad: ''
    },
    {
      id: 'C', nm: '丙',
      lines: [
        '白条是完整的：格口 019　滞留 404 天　无人认领。',
        '字是打印的，笔迹是新的。',
        '箱角有一道压痕，像被人反复搬动过。'
      ],
      right: false,
      bad: '019 是封死的那一格。封条上的日期是今天。这个箱子是今天才贴上白条的——有人想让它看起来像滞留件。'
    }
  ];

  /* ==========================================================
     数据 · 包裹里
     ========================================================== */
  var PARCEL_ITEMS = [
    '一件蓝毛衣。织到一半，线不够了。',
    '毛衣的袖口接了一截头发。颜色比线深，编得很细。',
    '一张 2025-10-28 的寄件存根。背面用圆珠笔写了一行：这次别退了。',
    '一个塑料袋，里面是三颗糖。糖纸粘在一起了。',
    '一张一寸照片，边角发黄。照片上是个婴儿，闭着眼。',
    '照片背面写着：出生第 3 天。',
    '一张病历复印件。入院日期那一栏是空白的，用铅笔轻轻写了一个日期，又被擦掉了。',
    '一本预防接种证。姓名栏写着两个字，被涂黑了。',
    '一张火车票，1998 年。没有目的地，只有出发站。',
    '一封信。'
  ];

  /* ==========================================================
     数据 · 六个结局
     ========================================================== */
  var ENDINGS = {
    checkin: {
      kind: 'd', seal: '已 入 柜', kicker: '第 三 幕 · 故 障 提 示',
      title: '你把自己放进了 404 格',
      lines: [
        '终端说：本机故障，请将物品放入 404 号格口。',
        '你手上没有物品。',
        '于是你把手上有的那件东西放了进去。',
        '柜门合上，声音很轻，像有人替你把门带上。',
        '屏幕上跳出一行绿字：寄存成功。滞留天数：0。',
        '你在柜子里想：明天就取。',
        '——可这一格，编号不存在。没有人会来开它。'
      ]
    },
    afterhours: {
      kind: 'd', seal: '已 打 烊', kicker: '第 三 幕 · 22:00',
      title: '卷帘门是从外面放下来的',
      lines: [
        '你听见卷帘门落下来的声音，一格一格。',
        '你回头看，小周还站在柜台后面，还在擦那块已经很干净的柜台。',
        '他没有抬头。',
        '灯一盏一盏灭。最后一盏是柜子上的。',
        '你在黑暗里站了很久，等到眼睛适应，才发现货架是空的。',
        '十九个纸箱都不见了。',
        '包括你手上这个。',
        '门外有人在敲三下。你没有应。'
      ]
    },
    signed: {
      kind: 'd', seal: '已 签 收', kicker: '第 三 幕 · 签 收 栏',
      title: '你在签收栏写下了她的名字',
      lines: [
        '笔是你自己的。字也是你自己的。',
        '你写：沈玉兰。',
        '写完你才想起来，她已经死了十九年。',
        '小周把单子抽走，看了一眼，点点头。',
        '「代收人已确认。」他说，「这一件结了。」',
        '你松了一口气。',
        '然后你低头，看见签收栏上多了一行小字，是刚写的，墨还没干：',
        '「收件人：已故。」'
      ]
    },
    leave: {
      kind: 's', seal: '未 取', kicker: '第 三 幕 · 放 回 去',
      title: '你把它放回了第三层',
      lines: [
        '你抱着它站了一会儿，然后把它放回原来的位置。',
        '你甚至把它的角摆正了。',
        '小周没有拦你。他只是说：「明天还来吗？」',
        '你说不知道。',
        '他说：「那你路上小心。这一带晚上不太平。」',
        '你走出玻璃门，回头看，柜子上的灯全灭了。',
        '只有在 04 那一格，还亮着一点很淡的蓝。',
        '你摸了摸口袋，里面多了一张纸。你没敢当场看。'
      ]
    },
    hold: {
      kind: 's', seal: '续 存', kicker: '第 三 幕 · 续 存 单',
      title: '你办了一张继续滞留的单子',
      lines: [
        '你在续存单上勾了「再存 404 天」。',
        '小周说这个选项从来没人选过。',
        '他说系统里没有这一项，他是手写上去的。',
        '「手写的算数吗。」你问。',
        '「在我这儿算。」',
        '他把单子撕成两半，一半给你，一半塞进抽屉。',
        '你走出门，天还没亮。你看了眼半边单子，上面写着：',
        '寄存人：你　　寄存物：你自己　　到期日：＿＿＿＿'
      ]
    },
    open: {
      kind: 't', seal: '开 箱', kicker: '第 三 幕 · 真 相',
      title: '箱子里是一件织到一半的毛衣',
      lines: [
        '你拆开胶带。里面没有泡沫，没有气泡膜，什么都没有。',
        '只有一件蓝毛衣，叠得很平。',
        '织到一半，线不够了。剩下那半截，是头发接上去的。',
        '你把它翻过来，看见领口内侧缝着一块布标。',
        '布标上写着两个字，是她给你取的名字。',
        '你从来没有听过这个名字。',
        '',
        '箱子底下压着一封信。你看完了。',
        '信里说她在送养栏后面写了三个字：未成活。',
        '所以这十九年，你在所有人的册子上都是死的。',
        '只有这一件毛衣，是给活人织的。',
        '你抱着它，第一次觉得自己身上那道缝，是有人从外面推开的。',
        '',
        '小周在你身后说：「她每年都寄。前十八件都被退回去了。」',
        '「这一件，没退成。」',
        '「因为今年，你来了。」'
      ]
    }
  };

  /* ==========================================================
     状态
     ========================================================== */
  function fresh() {
    return {
      v: 2,
      name: '',
      lv: 0,
      acts: 0,
      acted: 0,
      lvAt: nowMs(),
      code: '',
      codeOk: false,
      typed: '',
      slots: {},
      readLog: 0,
      sawCam: false,
      chat: [],
      chatN: 0,
      knowParcel: false,
      boxPick: '',
      boxTries: 0,
      boxOk: false,
      holdN: 0,
      ending: '',
      audio: false,
      safe: false,
      entered: false
    };
  }
  var S = fresh();

  function load() {
    try {
      var raw = window.localStorage.getItem(SKEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      var base = fresh();
      Object.keys(base).forEach(function (k) {
        if (o[k] !== undefined) S[k] = o[k];
      });
      if (!Array.isArray(S.chat)) S.chat = [];
      if (!S.slots || typeof S.slots !== 'object') S.slots = {};
      S.lv = clamp(S.lv | 0, 0, 5);
    } catch (e) { /* 隐私模式：就当没存过 */ }
  }
  function save() {
    try { window.localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) { }
  }
  function reset() {
    S = fresh();
    try { window.localStorage.removeItem(SKEY); } catch (e) { }
    S.name = canonName();
    applyLv();
    lastRouted = '';
    go('#/');
    route(true);
  }

  /* ==========================================================
     音效（WebAudio 现场合成，默认关）
     ========================================================== */
  var actx = null;
  function audioOn() { return S.audio && !S.safe; }
  function ac() {
    if (!actx) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      try { actx = new A(); } catch (e) { actx = null; }
    }
    return actx;
  }
  function tone(freq, dur, type, vol) {
    if (!audioOn()) return;
    var a = ac(); if (!a) return;
    try {
      var o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.value = vol == null ? 0.05 : vol;
      o.connect(g); g.connect(a.destination);
      var t = a.currentTime;
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) { }
  }
  function noise(dur, vol) {
    if (!audioOn()) return;
    var a = ac(); if (!a) return;
    try {
      var n = a.sampleRate * dur;
      var buf = a.createBuffer(1, n, a.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = a.createBufferSource(), g = a.createGain();
      src.buffer = buf; g.gain.value = vol == null ? 0.03 : vol;
      src.connect(g); g.connect(a.destination); src.start();
    } catch (e) { }
  }
  function sfx(k) {
    if (!audioOn()) return;
    if (k === 'tap') tone(620, 0.045, 'square', 0.026);
    else if (k === 'ok') { tone(760, 0.08, 'sine', 0.04); setTimeout(function () { tone(1040, 0.11, 'sine', 0.032); }, 78); }
    else if (k === 'no') { tone(180, 0.15, 'sawtooth', 0.045); }
    else if (k === 'door') { tone(84, 0.55, 'sine', 0.075); noise(0.3, 0.02); }
    else if (k === 'tick') tone(1320, 0.018, 'square', 0.012);
    else if (k === 'deep') { tone(48, 1.2, 'sine', 0.085); }
    else if (k === 'slip') { noise(0.42, 0.035); }
    else if (k === 'rise') {
      [196, 233, 277, 330, 392].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.55, 'sine', 0.03); }, i * 160);
      });
    }
  }

  /* ==========================================================
     阶段
     ========================================================== */
  function act(n) {
    var d = (n == null ? 1 : n);
    S.acts += d;
    S.acted += d;
    scheduleRender();
  }
  function sinceLv() { return nowMs() - S.lvAt; }

  function setLv(n) {
    n = clamp(n | 0, 0, 5);
    if (n === S.lv) return;
    var old = S.lv;
    S.lv = n;
    S.acted = 0;
    S.lvAt = nowMs();
    applyLv(true);
    save();
    if (n > old) onEnterLv(n);
  }
  function check() {
    if (S.lv === 0 && (S.acts >= 3 || sinceLv() > 45000)) setLv(1);
    if (S.lv === 1 && S.acts >= 6) setLv(2);
    if (S.lv === 2 && (S.readLog >= 1 && S.sawCam)) setLv(3);
    if (S.lv === 3 && S.chatN >= 3) setLv(4);
    if (S.lv === 4 && S.knowParcel) setLv(5);
  }

  function applyLv() {
    var b = document.body;
    if (!b) return;
    b.className = b.className
      .replace(/\blv[0-5]\b/g, '').replace(/\bsafe\b/g, '').replace(/\s+/g, ' ').trim();
    b.className = (b.className + ' lv' + S.lv).trim();
    if (S.safe) b.className = (b.className + ' safe').trim();
  }

  function onEnterLv(n) {
    if (n === 1) { sfx('rise'); fx('drip'); }
    if (n === 2) { sfx('deep'); }
    if (n === 3) { shake(); }
    if (n === 4) { fx('veil'); }
    if (n === 5) { corruptBrand(); sfx('deep'); }
  }

  /* ---------------- 特效 ---------------- */
  function fx(kind) {
    if (S.safe) return;
    var box = $('#fx'); if (!box) return;
    var el = document.createElement('div');
    el.className = kind;
    box.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, kind === 'veil' ? 1300 : 1700);
  }
  function shake() {
    if (S.safe) return;
    var b = document.body; if (!b) return;
    b.className = (b.className + ' shake').trim();
    setTimeout(function () {
      b.className = b.className.replace(/\bshake\b/g, '').replace(/\s+/g, ' ').trim();
    }, 400);
  }
  function corruptBrand() {
    var el = $('.mark'); if (!el) return;
    var txt = el.textContent;
    el.className = 'mark corrupt';
    el.textContent = txt;
    setTimeout(function () { el.className = 'mark'; }, 1800);
  }

  /* ---------------- 吐司 ---------------- */
  function toast(msg, ms) {
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () {
      if (t.parentNode) t.parentNode.removeChild(t);
    }, ms || 2200);
  }

  /* ---------------- 弹层 ---------------- */
  function openModal(html, opts) {
    opts = opts || {};
    var m = $('#modal'), b = $('#modalBody');
    if (!m || !b) return;
    b.innerHTML = html;
    m.hidden = false;
    if (opts.onMount) opts.onMount(b);
    drawFigs(b);
    var closer = $('[data-close]', b);
    if (closer) closer.addEventListener('click', function () { closeModal(); });
  }
  function closeModal() {
    var m = $('#modal');
    if (m) m.hidden = true;
  }

  /* ---------------- 时钟 ---------------- */
  function clockText() {
    var m = T0[1] + Math.floor(S.acts * 0.9) + S.holdN * 14;
    var h = T0[0] + Math.floor(m / 60);
    return pad(h % 24) + ':' + pad(m % 60);
  }
  function afterClose() {
    var m = T0[1] + Math.floor(S.acts * 0.9) + S.holdN * 14;
    return (T0[0] * 60 + m) >= OPEN_H * 60;
  }

  /* ==========================================================
     路由
     ========================================================== */
  var ROUTES = ['', '/', '/hall', '/pickup', '/backlog', '/cam', '/chat', '/parcel', '/me', '/end', '/safe'];
  var lastRouted = '';

  function parseHash() {
    var h = String(location.hash || '').replace(/^#/, '');
    if (!h) return { key: '/', q: {} };
    var parts = h.split('?');
    var key = parts[0];
    if (key === '') key = '/';
    if (key.charAt(0) !== '/') key = '/' + key;
    var q = {};
    if (parts[1]) {
      parts[1].split('&').forEach(function (kv) {
        var a = kv.split('=');
        if (a[0]) q[decodeURIComponent(a[0])] = decodeURIComponent(a[1] || '');
      });
    }
    return { key: key, q: q };
  }

  function go(hash) {
    location.hash = hash;
    route(true);
  }

  function route(force) {
    var r = parseHash();
    var key = r.key;

    if (key === '/safe') {
      S.safe = true;
      save();
      applyLv();
      closeModal();
      key = '/';
    }
    applyLv();
    renderTop();

    if (!force && lastRouted === key) { renderChrome(key); return; }
    lastRouted = key;

    var v = $('#view');
    if (!v) return;

    if (key === '/hall') v.innerHTML = viewHall();
    else if (key === '/pickup') v.innerHTML = viewPickup();
    else if (key === '/backlog') v.innerHTML = viewBacklog();
    else if (key === '/cam') v.innerHTML = viewCam();
    else if (key === '/chat') v.innerHTML = viewChat();
    else if (key === '/parcel') v.innerHTML = viewParcel();
    else if (key === '/me') v.innerHTML = viewMe();
    else if (key === '/end') v.innerHTML = viewEnding(r.q.k || S.ending);
    else v.innerHTML = viewGate();

    renderChrome(key);
    bindView(key);
    drawFigs(v);
    check();
    save();
  }

  function scheduleRender() {
    if (scheduleRender._t) clearTimeout(scheduleRender._t);
    scheduleRender._t = setTimeout(function () {
      scheduleRender._t = null;
      var r = parseHash();
      lastRouted = '';
      route(true);
      if (r.key === '/cam') Monitor.start();
    }, 16);
  }

  /* ==========================================================
     页面骨架：顶栏 / 柜子 / 终端 / 面单 / 页脚
     ========================================================== */
  function renderTop() {
    var k = $('#clock');
    if (k) k.textContent = clockText();
    var a = $('#audioBtn');
    if (a) {
      a.className = 'ic' + (S.audio ? ' on' : '');
      a.setAttribute('aria-pressed', S.audio ? 'true' : 'false');
    }
    var sf = $('#safeBtn');
    if (sf) {
      sf.className = 'ic' + (S.safe ? ' on' : '');
      sf.setAttribute('aria-pressed', S.safe ? 'true' : 'false');
    }
    var sub = $('.bar-sub');
    if (sub) sub.textContent = S.lv >= 4 ? 'NEIGHBOR POST · 西环路 404 号 · 已打烊' : 'NEIGHBOR POST · 西环路 404 号 · XY-404';
  }

  function renderChrome(key) {
    var ak = $('#actK'), at = $('#actT'), atm = $('#actTime');
    var actName = '第 一 幕', actSub = '门 口';
    if (S.ending) { actName = '结 局'; actSub = '归档'; }
    else if (S.lv >= 4) { actName = '第 三 幕'; actSub = '柜台 · 包裹'; }
    else if (S.lv >= 2) { actName = '第 二 幕'; actSub = '滞 留 间'; }
    if (key === '/hall') actSub = '大 厅 · 自提柜';
    else if (key === '/pickup') actSub = '终 端 · 取 件';
    else if (key === '/backlog') actSub = '滞 留 间 · 货 架';
    else if (key === '/cam') actSub = '监 控 · CH-04';
    else if (key === '/chat') actSub = '柜 台 · 店 员';
    else if (key === '/parcel') actSub = '柜 台 · 面 单';
    else if (key === '/me') actSub = '档 案 · 自 述';
    else if (key === '/end') actSub = '归 档';
    if (ak) ak.textContent = actName;
    if (at) at.textContent = actSub;
    if (atm) atm.textContent = clockText();

    renderLocker();
    renderTerm(key);
    renderSlip(key);
    renderFoot(key);
  }

  function renderLocker() {
    var box = $('#locker');
    if (!box) return;
    var out = [];
    SLOTS.forEach(function (s) {
      var cls = 'slot';
      if (s.dead) cls += ' dead';
      if (s.you) cls += ' you';
      if (S.slots[s.n]) cls += ' open';
      if (S.lv >= 4 && s.n === '04') cls += ' hot';
      out.push('<div class="' + cls + '" data-slot="' + s.n + '">' + s.n + '</div>');
    });
    box.innerHTML = out.join('');
    var led = $('#lockerLed');
    if (led) {
      led.className = S.lv >= 4 ? 'on' : '';
      led.textContent = S.lv >= 4 ? '电源 正常 · 通信 中断' : '电源 正常';
    }
    var note = $('#lockerNote');
    if (note) note.textContent = S.lv >= 3 ? '柜门朝里 · 但里面没有背板' : '柜门朝里';
  }

  /* 终端屏幕：随阶段变化的一台机器 */
  function termLines(key) {
    var L = [];
    if (S.ending) {
      L.push('> 本次服务已结束');
      L.push('> 记录已归档');
      L.push('> 滞留件：1 件');
      L.push('> 取件人：' + (S.name || DEF_NAME));
      L.push('> 状态：已注销');
      return L;
    }
    if (key === '/end') {
      L.push('> 归档中…');
      return L;
    }
    if (S.lv >= 4) {
      L.push('邻驿 · 智慧社区驿站　v3.1');
      L.push('终端号 XY-404　夜间模式');
      L.push('');
      L.push('> 查询：404');
      L.push('<span class="r">> 格口不存在</span>');
      L.push('> 查询：' + (S.name || DEF_NAME));
      L.push('<span class="r">> 查无此人</span>');
      L.push('> 查询：沈玉兰');
      L.push('<span class="a">> 已故　19 年</span>');
      return L;
    }
    if (S.lv >= 2) {
      L.push('邻驿 · 智慧社区驿站　v3.1');
      L.push('终端号 XY-404　夜间模式');
      L.push('');
      L.push('> 本机格口总数：030');
      L.push('> 在线格口：025');
      L.push('> 故障格口：004 / 012 / 019 / 023');
      L.push('> 待办：人工窗口（离线）');
      return L;
    }
    if (S.lv >= 1) {
      L.push('邻驿 · 智慧社区驿站　v3.1');
      L.push('');
      L.push('> 本机格口总数：030');
      L.push('> 在线格口：025');
      L.push('<span class="d">> 请插入取件码</span>');
      return L;
    }
    L.push('邻驿 · 智慧社区驿站');
    L.push('<span class="d">待机中…</span>');
    L.push('');
    L.push('<span class="d">> 本机已连续运行 1,404 天</span>');
    return L;
  }

  function renderTerm(key) {
    var b = $('#termBody');
    if (!b) return;
    var L = termLines(key);
    var html = L.map(function (x) { return x; }).join('\n');
    if (!S.ending) html += '<span class="cur"></span>';
    b.innerHTML = html;
    var meta = $('#termMeta');
    if (meta) meta.textContent = S.ending ? '已结束' : (S.lv >= 4 ? '故障' : (S.lv >= 1 ? '就绪' : '待机'));
    var kp = $('#keypad');
    if (kp && !kp.childNodes.length) {
      var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'];
      kp.innerHTML = keys.map(function (k) {
        var cls = 'key';
        if (k === 'OK') cls += ' ok';
        if (k === 'C') cls += ' del';
        return '<button class="' + cls + '" type="button" data-key="' + k + '">' + k + '</button>';
      }).join('');
      $$('[data-key]', kp).forEach(function (el) {
        el.addEventListener('click', function () { onKey(el.getAttribute('data-key')); });
      });
    }
  }

  /* 面单：每一次操作都会印一行，纸越打越长 */
  function renderSlip(key) {
    var s = $('#slip');
    if (!s) return;
    var out = [];
    out.push('<b>邻驿　自提柜　面单</b>');
    out.push('<hr>');
    if (S.ending) {
      out.push('格口：—');
      out.push('取件人：' + esc(S.name || DEF_NAME));
      out.push('状态：<span class="r">已注销</span>');
      out.push('滞留天数：' + DAYS);
    } else if (S.knowParcel) {
      out.push('格口：<span class="r">404</span>（本机无此格口）');
      out.push('寄件人：沈玉兰');
      out.push('寄件日期：2025-10-28');
      out.push('收件人：' + esc(S.name || DEF_NAME));
      out.push('备注：给孩子');
      out.push('状态：<span class="r">滞留 ' + DAYS + ' 天</span>');
    } else if (S.code) {
      out.push('格口：404');
      out.push('取件码：<span class="big">4 0 4 4 0 4</span>');
      out.push('取件人：' + esc(S.name || DEF_NAME));
      out.push('状态：超期 ' + DAYS + ' 天');
      out.push('<span class="hint">请至人工窗口办理</span>');
    } else if (S.entered) {
      out.push('取件人：' + esc(S.name || DEF_NAME));
      out.push('格口：—');
      out.push('状态：<span class="hint">未取件</span>');
      out.push('<span class="hint">请先输入取件码</span>');
    } else {
      out.push('<span class="hint">（纸是空的。打印机在等第一笔业务。）</span>');
    }
    out.push('<hr>');
    out.push('<span class="hint">XY-404　' + clockText() + '</span>');
    s.innerHTML = out.join('\n');
    var meta = $('#slipMeta');
    if (meta) meta.textContent = S.knowParcel ? '热敏 · 已打印 2 张' : '热敏 · 58mm';
  }

  function renderFoot(key) {
    var f = $('#foot');
    if (!f) return;
    var items = [
      ['/', '门口', '20:10'],
      ['/hall', '大厅', '自提柜'],
      ['/backlog', '滞留间', '货架'],
      ['/chat', '店员', '小周'],
      ['/me', '我', '档案']
    ];
    f.innerHTML = items.map(function (it) {
      var on = (it[0] === key) ? ' class="on"' : '';
      return '<a href="#' + it[0] + '"' + on + '>' + it[1] +
        '<span class="n">' + it[2] + '</span></a>';
    }).join('');
  }

  /* ==========================================================
     第一幕 · 门口（同时是开篇：阴体）
     ========================================================== */
  /* 一张图：canvas 先占位，渲染完再画。
     和其余五夜一样，画面是当场算出来的，没有任何图片文件。 */
  var FIG_SEQ = 0;
  function fig(kind, cap, opt) {
    opt = opt || {};
    FIG_SEQ++;
    var seed = opt.seed || (FIG_SEQ * 17 + 3);
    var cls = 'fig' + (opt.wide ? ' wide' : '') + (opt.tall ? ' tall' : '');
    var out = [];
    out.push('<figure class="' + cls + '">');
    out.push('<div class="figBox">');
    out.push('<canvas class="figCv" data-fig="' + kind + '" data-seed="' + seed + '"></canvas>');
    out.push('</div>');
    if (cap) out.push('<figcaption>' + cap + '</figcaption>');
    out.push('</figure>');
    return out.join('');
  }

  function drawFigs(root) {
    if (!window.ILLUS) return;
    $$('[data-fig]', root).forEach(function (el) {
      var k = el.getAttribute('data-fig');
      var sd = parseInt(el.getAttribute('data-seed'), 10) || 1;
      try {
        window.ILLUS.draw(el, k, { seed: sd, time: clockText() });
      } catch (e) { /* 画不出来也不能影响玩 */ }
    });
  }

  function viewGate() {
    var nm = S.name || canonName() || '';
    var out = [];

    out.push('<div class="hd">');
    out.push('<div class="hd-k">第 一 幕 · 20:10</div>');
    out.push('<div class="hd-t">你到的时候，门口那排柜子<br>是暗的。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<p class="sceneText">');
    out.push('西环路 404 号。玻璃门上贴着一张 A4 纸，被雨泡过又晒干，字鼓起来了。营业时间 08:00 — 22:00。<br>');
    out.push('你推门之前，先在门上敲了三下。这是你的习惯，改不掉。<br>');
    out.push('<span class="q">门里也有人敲了三下。</span><br>');
    out.push('你没有停。你早就习惯了。');
    out.push('</p>');

    out.push(fig('notice', '门玻璃后面贴的那张。纸上的字被雨泡过，又晒干了。'));

    out.push('<div class="card">');
    out.push('<div class="card-t">你从小就知道</div>');
    out.push('<div class="card-p">' +
      '你生下来的时候没有哭。他们拍了很多下，你才哭。你哭的那一下，产房的灯灭了一盏。<br>' +
      '你是子时生的，农历七月十五。接生的护士后来调走了，档案上没写原因。<br>' +
      '你母亲没从产房出来。<br>' +
      '从那以后你身上就有一道缝，没关严。你能看见他们，他们也能看见你。<br>' +
      '他们不恨你。他们只是想借你的门过去。<br>' +
      '你从来不说。说了别人只会觉得你晦气。<br>' +
      '所以你今天来这儿，也不打算说什么。你只是想取个快递。' +
      '</div>');
    out.push('</div>');

    /* 前情：跟主线挂钩 */
    (function () {
      var pre = canonPrev();
      var sc = canonScars();
      var its = canonItems();
      if (!pre && !sc && !its.length) return;
      out.push('<div class="card dim">');
      out.push('<div class="card-t" style="font-size:12.5px">你身上还带着的地方</div>');
      out.push('<div class="card-p" style="font-size:12.5px">');
      if (pre) {
        out.push('你上一回是从<b>' + esc(canonLabel(pre.id) || pre.name) + '</b>出来的。<br>' +
          '那是 ' + esc(pre.at ? '今天夜里' : '刚才') + '。你身上还有那儿的味道，你自己闻不到。<br>');
        out.push('那儿给你留了张单子，上面写着「' + (pre.kind === 'd' ? '已注销' : '已结') + '」。<br>');
      }
      if (sc) {
        out.push('你死过 <b>' + sc + '</b> 次。这个数字你记得，别人不记得。<br>');
        out.push('每死一次，你身上那道缝就松一点。');
      }
      if (its && its.length) {
        out.push('<br>口袋里还有 ' + its.length + ' 件东西，你没敢细看。');
      }
      out.push('</div>');
      out.push('</div>');
    })();

    if (!nm) {
      out.push('<div class="card">');
      out.push('<div class="card-t">取件人要写名字</div>');
      out.push('<div class="card-p">自助终端在门口，屏幕上停着一行字：请输入取件人姓名。</div>');
      out.push('<div class="inputrow"><input id="nmIn" maxlength="12" placeholder="你的名字" value="" autocomplete="off" spellcheck="false"></div>');
      out.push('<div class="btnrow"><button class="btn primary" data-x="setname" type="button">写上去</button></div>');
      out.push('</div>');
    } else {
      out.push('<div class="card tap" data-x="enter">');
      out.push('<div class="card-t">推门进去</div>');
      out.push('<div class="card-p">门是虚掩的。里面有灯，比外面暗。<br>' +
        '<span class="q">你在玻璃上看见自己的影子，影子比你慢了半拍才跟上来。</span></div>');
      out.push('<div class="card-meta"><span>取件人</span><b>' + esc(nm) + '</b><span>光临 1 次</span></div>');
      out.push('</div>');
    }

    out.push('<div class="card dim">');
    out.push('<div class="card-p">你其实不知道自己来取什么。<br>' +
      '你只记得手机里有一条短信，一直没点开。</div>');
    out.push('</div>');

    return out.join('');
  }

  /* ==========================================================
     第一幕 · 大厅
     ========================================================== */
  function viewHall() {
    var out = [];
    out.push('<div class="hd">');
    out.push('<div class="hd-k">大 厅 · ' + clockText() + '</div>');
    out.push('<div class="hd-t">三十格。</div>');
    out.push('<div class="hd-s">墙上贴着一张手写的纸：本机格口编至 030。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<p class="sceneText">' +
      '你走近，第一格亮起来，蓝的。你退开半步，它灭了。<br>' +
      '你又走近，它又亮。你在那儿站了一会儿，看着自己往前一步、往后退一步，那盏灯跟着你一亮一灭。<br>' +
      '你以为它坏了。<br>' +
      '<span class="q">你数了两遍。六排，五列，一共三十格。墙上的纸上写着：本口编至 030。' +
      '三十格，编到 030。没有 404。</span>' +
      '</p>');

    out.push(fig('wall', '你退到门口，把整面墙装进了手机。三十格。编到 030。'));

    if (!S.code) {
      out.push('<div class="card tap" data-x="sms">');
      out.push('<div class="card-t">你手机里有一条短信</div>');
      out.push('<div class="card-p">你一直没点开。你不太想看。</div>');
      out.push('</div>');
    } else {
      out.push('<div class="doc">');
      out.push('<div class="doc-h"><span>短信</span><span>20:09</span></div>');
      out.push('<div class="doc-b">');
      out.push('<div class="log">【邻驿】您的包裹已存放至 <u>404</u> 号格口\n取件码：<em>4 0 4 4 0 4</em>\n存放时间：2025-10-28 19:42\n超期未取将转滞留间，请及时领取。</div>');
      out.push('</div></div>');
      out.push('<div class="card-p" style="font-size:12.5px;color:var(--ink3);margin:10px 0 14px">' +
        '发送时间是 20:09。<br>你到店是 20:10。<br>' +
        '<span style="color:var(--amber)">可是这台柜子，没有 404 号格口。</span></div>');
      out.push('<div class="btnrow"><a class="btn primary" href="#/pickup">去取件</a></div>');
    }

    out.push('<div class="card tap" data-x="terminal">');
    out.push('<div class="card-t">自助终端</div>');
    out.push('<div class="card-p">屏幕有一道竖着的裂痕。裂痕正好从「查询」两个字中间穿过。<br>' +
      '键盘上 4 键和 0 键磨得比别的亮。</div>');
    out.push('<div class="card-meta"><span>可以按六位码</span><span>也可以按别的</span></div>');
    out.push('</div>');

    if (S.lv >= 2) {
      out.push('<div class="card tap" data-x="backlog">');
      out.push('<div class="card-t">后面那扇铁门</div>');
      out.push('<div class="card-p">门上挂着一把挂锁，锁是开的。<br>门缝里透出来的光比大厅冷。</div>');
      out.push('<div class="card-meta"><span>滞留间</span><span>未上锁</span></div>');
      out.push('</div>');
    } else {
      out.push('<div class="card dim">');
      out.push('<div class="card-p">大厅最里面那扇铁门上挂着一把锁。锁是开的，但你看不清门后是什么。</div>');
      out.push('</div>');
    }

    return out.join('');
  }

  /* ==========================================================
     第二幕 · 取件（六位码）
     ========================================================== */
  function viewPickup() {
    var out = [];
    var typed = S.typed || '';
    out.push('<div class="hd">');
    out.push('<div class="hd-k">终 端 · 取 件 · ' + clockText() + '</div>');
    out.push('<div class="hd-t">请输入六位取件码。</div>');
    out.push('<div class="hd-s">屏幕下方有一行小字：本机不支持撤销。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<div class="code">');
    for (var i = 0; i < 6; i++) {
      var ch = typed.charAt(i) || '　';
      out.push('<u class="' + (typed.length > i ? 'on' : '') + '">' + esc(ch) + '</u>');
    }
    out.push('</div>');

    out.push('<div class="inputrow">');
    out.push('<input id="codeIn" inputmode="numeric" maxlength="6" placeholder="六位数字" value="' + esc(typed) + '" autocomplete="off">');
    out.push('</div>');
    out.push('<div class="btnrow">');
    out.push('<button class="btn primary" data-x="submit" type="button">确认</button>');
    if (S.lv >= 2) out.push('<a class="btn ghost" href="#/backlog">超期了？去滞留间</a>');
    out.push('</div>');

    out.push('<div class="card" style="margin-top:14px">');
    out.push('<div class="card-p">你按了六下。每按一下，屏幕就闪一次。<br>' +
      '按完第六下，屏幕上出现一行字：</div>');
    out.push('<div class="log" style="margin-top:10px">该件已超期 <em>' + DAYS + '</em> 天。\n请至人工窗口办理。\n（人工窗口不在此处）</div>');
    out.push('</div>');

    if (S.lv >= 1) {
      out.push('<div class="card danger">');
      out.push('<div class="card-t red">故障提示</div>');
      out.push('<div class="card-p">终端右下角一直在滚一行小字：<br>' +
        '<b>本机故障，请将物品放入 404 号格口。</b><br>' +
        '<span style="color:var(--ink3)">（这一行没有闪烁。别的字都在闪，只有它不闪。）</span></div>');
      out.push('<div class="btnrow"><button class="btn danger" data-x="fault" type="button">照它说的做</button></div>');
      out.push('</div>');
    }

    return out.join('');
  }

  /* ==========================================================
     第二幕 · 滞留间
     ========================================================== */
  function viewBacklog() {
    var out = [];
    out.push('<div class="hd">');
    out.push('<div class="hd-k">第 二 幕 · 滞 留 间 · ' + clockText() + '</div>');
    out.push('<div class="hd-t">铁门后面是货架。<br>货架一共有四层。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<p class="sceneText">' +
      '第一层是三个月到半年的。第二层是半年到一年的。<br>' +
      '第三层是一年以上的。第四层是空的，上面盖着一块布。<br>' +
      '你数了一下第三层，一共十九个纸箱。每个箱子上都贴着一张白条，白条上写着格口号和天数。<br>' +
      '<span class="q">除了一个。</span>' +
      '</p>');

    out.push(fig('register', '第九本登记簿 · 2019 年那一页。红笔圈出来的那一行，格口是 404。', { wide: true }));

    out.push('<div class="doc">');
    out.push('<div class="doc-h"><span>滞留件登记簿</span><span>2019 — 至今</span></div>');
    out.push('<div class="doc-b">');
    out.push('<div class="log scroll" id="logBox">');
    BACKLOG.forEach(function (r) {
      if (r.h) {
        out.push('<b>' + esc(r.h) + '</b>　<i>' + esc(r.k || '') + '</i>');
      } else if (r.t === '') {
        out.push('');
      } else {
        out.push(esc(r.t) + (r.k ? '　<i>[' + esc(r.k) + ']</i>' : ''));
      }
    });
    out.push('</div>');
    out.push('</div></div>');

    out.push('<div class="card-p" style="font-size:12px;color:var(--ink3)">' +
      '你翻到最后一页。最后一页只有两行，笔迹是新的。</div>');

    out.push('<div class="btnrow">');
    out.push('<button class="btn ghost" data-x="readlog" type="button">把登记簿从头看完</button>');
    out.push('<a class="btn ghost" href="#/cam">看看监控</a>');
    out.push('</div>');

    /* 对账：三个没贴白条的箱子 */
    if (S.lv >= 2) {
      out.push('<div class="hd" style="margin-top:22px">');
      out.push('<div class="hd-k">第三层 · 靠左</div>');
      out.push('<div class="hd-t" style="font-size:16px">有三个箱子，白条都看不全。</div>');
      out.push('<div class="hd-line"></div>');
      out.push('</div>');
      out.push('<p class="sceneText" style="font-size:13px">' +
        '你把它们搬到灯下。登记簿上有六年的记录，每一件都有格口号、入库日和天数。<br>' +
        '<span class="q">对不上的那一个，才是有人硬塞进来的。</span>' +
        '</p>');

      out.push('<div class="rack">');
      BOXES.forEach(function (b) {
        var cls = 'box';
        if (S.boxPick === b.id && b.right) cls += ' open';
        if (S.boxPick === b.id && !b.right) cls += ' noLabel';
        out.push('<div class="' + cls + '" data-box="' + b.id + '">' +
          '<div class="bn">箱 ' + b.nm + '</div>' +
          '<div class="bd">' + (b.right && S.boxPick === b.id ? '已确认' : '待核') + '</div></div>');
      });
      out.push('</div>');

      if (S.boxPick) {
        var b = null;
        BOXES.forEach(function (x) { if (x.id === S.boxPick) b = x; });
        if (b && b.right) {
          out.push('<div class="card danger">');
          out.push('<div class="card-t red">确认：箱乙</div>');
          out.push('<div class="card-p">没有白条，没有灰，胶带是新的。<br>' +
            '它不在登记簿里。<br>' +
            '它是有人直接搬进来的——2024-09-28 那一行写着「格口 404　未入架　交接未完成」，经手人那一栏被红笔划掉了。<br>' +
            '<span style="color:var(--amber)">那一晚当班的人，不是小周。</span></div>');
          out.push('<div class="btnrow"><button class="btn primary" data-x="parcel" type="button">搬到柜台上</button></div>');
          out.push('</div>');
        } else if (b) {
          out.push('<div class="card dim">');
          out.push('<div class="card-p" style="color:var(--red)">' + esc(b.bad) + '</div>');
          out.push('<div class="btnrow"><button class="btn ghost" data-x="boxreset" type="button">再核一遍</button></div>');
          out.push('</div>');
        }
      } else {
        out.push('<div class="card-p" style="font-size:12px;color:var(--ink4)">' +
          '（点箱子看它的白条、胶带和灰。）</div>');
      }
    }

    if (S.sawCam) {
      out.push('<div class="card">');
      out.push('<div class="card-t">墙上那台显示器</div>');
      out.push('<div class="card-p">画面是这个房间。<br>' +
        '你在画面里，背对着摄像头。<br>' +
        '<span style="color:var(--red)">你左边半米，还站着一个人。</span></div>');
      out.push('</div>');
    }

    return out.join('');
  }

  /* ==========================================================
     第二幕 · 监控
     ========================================================== */
  function viewCam() {
    var out = [];
    out.push('<div class="hd">');
    out.push('<div class="hd-k">监 控 · CH-04</div>');
    out.push('<div class="hd-t">画面里是你自己。</div>');
    out.push('<div class="hd-s">摄像头装在门框上面，正对着货架。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<figure class="fig cam">');
    out.push('<div class="figBox">');
    out.push('<canvas id="camCv" width="640" height="400" style="width:100%;display:block;background:#05080a"></canvas>');
    out.push('</div>');
    out.push('<figcaption>CH-04 · 门框上方 · 正对货架。画面是当场算出来的，所以它一直在动。</figcaption>');
    out.push('</figure>');
    out.push('<div class="log" style="margin:12px 0">' +
      'CH-04　2025-12-06 ' + clockText() + '　滞留间' +
      '\nREC ●　帧率 12　码率 1.4M　存储：—' +
      '\n检测到 2 个移动目标' +
      '</div>');

    out.push('<div class="card">');
    out.push('<div class="card-t">你看见的</div>');
    out.push('<div class="card-p">' +
      '画中间站着一个人，背对着摄像头，穿深色外套。<br>' +
      '那是你。你认得自己的肩线。<br><br>' +
      '他左边半米，还站着一个人。<br>' +
      '那个人是侧着的，看不清脸。他比你矮一点，<b>比你瘦</b>。<br>' +
      '你数了三遍。' +
      '</div>');
    out.push('<div class="card-meta"><span>画面里的你</span><span>没有影子</span></div>');
    out.push('</div>');

    out.push('<div class="btnrow">');
    out.push('<button class="btn" data-x="sawcam" type="button">关掉显示器</button>');
    out.push('</div>');

    return out.join('');
  }

  /* ==========================================================
     第二幕 · 店员
     ========================================================== */
  function viewChat() {
    var out = [];
    out.push('<div class="hd">');
    out.push('<div class="hd-k">柜 台 · ' + clockText() + '</div>');
    out.push('<div class="hd-t">柜台后面有个人。</div>');
    out.push('<div class="hd-s">他穿着驿站的马甲。胸前的名牌是空白的。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    if (!S.chat.length) {
      out.push('<div class="card">');
      out.push('<div class="card-p">他一直在擦柜台。那块柜台已经很干净了，他还在擦。<br>' +
        '你走过去的时候，他抬起头，笑了一下。<br>' +
        '<span class="q">他笑的时候，眼睛没有跟着动。</span></div>');
      out.push('</div>');
    }

    out.push('<div class="chat" id="chatBox">');
    S.chat.forEach(function (m) {
      if (m.who === 'sys') out.push('<div class="msg sys">' + esc(m.txt) + '</div>');
      else if (m.who === 'me') out.push('<div class="msg me"><span class="who">你</span>' + esc(m.txt) + '</div>');
      else out.push('<div class="msg them"><span class="who">小周</span>' + esc(m.txt) + '</div>');
    });
    out.push('</div>');

    var left = CHAT.filter(function (c, i) { return !S['q' + i]; });
    if (left.length) {
      out.push('<div class="card-p" style="font-size:12px;color:var(--ink4);margin-top:14px">可以问他：</div>');
      out.push('<div class="btnrow">');
      CHAT.forEach(function (c, i) {
        if (S['q' + i]) return;
        out.push('<button class="btn ghost" data-ask="' + i + '" type="button">' + esc(c.q) + '</button>');
      });
      out.push('</div>');
    } else {
      out.push('<div class="card-p" style="margin-top:14px;font-size:12.5px;color:var(--ink4)">' +
        '他没有别的话了。他又开始擦柜台。</div>');
    }

    if (S.chatN > 0 && S.lv >= 3) {
      out.push('<div class="card dim">');
      out.push('<div class="card-t" style="font-size:12.5px">你注意到</div>');
      out.push('<div class="card-p" style="font-size:12.5px">' +
        '从你进店到现在，他没喝过一口水。<br>' +
        '他擦柜台的频率，和外面那盏灯闪的频率是一样的。<br>' +
        '你数了一下：每擦三下，灯亮一次。</div>');
      out.push('</div>');
    }

    return out.join('');
  }

  /* ==========================================================
     第三幕 · 包裹
     ========================================================== */
  function viewParcel() {
    var out = [];
    out.push('<div class="hd">');
    out.push('<div class="hd-k">第 三 幕 · ' + clockText() + '</div>');
    out.push('<div class="hd-t">你把箱子搬到了柜台上。</div>');
    out.push('<div class="hd-s">它比看上去轻。轻得不像装着一件毛衣。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<div class="doc">');
    out.push('<div class="doc-h"><span>面单</span><span>第 ' + DAYS + ' 天</span></div>');
    out.push('<div class="doc-b">');
    out.push('<div class="row"><i>格口</i><span>404</span></div>');
    out.push('<div class="row"><i>寄件人</i><span>沈玉兰</span></div>');
    out.push('<div class="row"><i>寄件日期</i><span>2025-10-28</span></div>');
    out.push('<div class="row"><i>收件人</i><span>' + esc(S.name || DEF_NAME) + '</span></div>');
    out.push('<div class="row hi"><i>备注</i><span>给孩子</span></div>');
    out.push('<div class="row red"><i>状态</i><span>滞留 ' + DAYS + ' 天</span></div>');
    out.push('<div class="row blank"><i>签收人</i><span>＿＿＿＿＿＿</span></div>');
    out.push('</div></div>');

    out.push(fig('label', '面单。你把它揭下来，对着灯看了一遍。'));

    out.push('<p class="sceneText">' +
      '沈玉兰。<br>' +
      '你在心里念了一遍这个名字。<br>' +
      '它是你母亲的名字。<br>' +
      '她死在你出生那天。<br>' +
      '你从来没有见过她，你也从来没有收到过她的任何东西。<br><br>' +
      '<span class="q">你算了一下日子。面单上的日期是 10 月 28 日——三十九天前。' +
      '可这一件在簿子上记的，是四百零四天。</span>' +
      '</p>');

    out.push('<p class="sceneText">' +
      '这一件，是从别的地方清过来的。' +
      '或者说，它一直在路上，只是今天才被算进这间屋子。' +
      '</p>');

    /* 前情 */
    (function () {
      var pre = canonPrev();
      var scars = canonScars();
      if (pre) {
        out.push('<div class="card dim">');
        out.push('<div class="card-t" style="font-size:12.5px">前案登记</div>');
        out.push('<div class="log" style="border:0;background:transparent;padding:0">' +
          '前案：' + esc(canonLabel(pre.id) || pre.name) + '　·　' +
          (pre.kind === 'd' ? '已注销' : '已结') + '　·　记录未撤' +
          '\n经手人：小周（代）' +
          '\n备注：该员未取件，已离场' +
          '</div>');
        out.push('</div>');
      }
      if (scars >= 2) {
        out.push('<div class="card dim">');
        out.push('<div class="card-p" style="font-size:12.5px">' +
          '登记簿最后一页，那两行更淡的字下面，还有一行：<br>' +
          '「他来过 ' + scars + ' 次。每一次都空手走的。」<br>' +
          '<span style="color:var(--red)">这一次，字还没写完。</span></div>');
        out.push('</div>');
      }
    })();

    out.push('<div class="card-p" style="font-size:12.5px;color:var(--ink3);margin:16px 0 4px">' +
      '小周站在你旁边。他没有催你。' +
      '<span class="q">他的影子落在柜台上，比你短。</span></div>');

    out.push('<div class="btnrow">');
    out.push('<button class="btn primary" data-x="open" type="button">拆开它</button>');
    out.push('<button class="btn ghost" data-x="sign" type="button">先在签收栏签字</button>');
    out.push('</div>');
    out.push('<div class="btnrow" style="margin-top:0">');
    out.push('<button class="btn ghost" data-x="leave" type="button">放回去，走</button>');
    out.push('<button class="btn ghost" data-x="hold" type="button">办继续滞留</button>');
    out.push('</div>');

    return out.join('');
  }

  /* ==========================================================
     档案
     ========================================================== */
  function viewMe() {
    var out = [];
    var nm = S.name || DEF_NAME;
    var items = canonItems();
    var NAMES = (C && C.NAMES) ? C.NAMES : {};

    out.push('<div class="hd">');
    out.push('<div class="hd-k">档 案</div>');
    out.push('<div class="hd-t">' + esc(nm) + '</div>');
    out.push('<div class="hd-s">这份档案不是驿站开的。它一直在你身上。</div>');
    out.push('<div class="hd-line"></div>');
    out.push('</div>');

    out.push('<div class="doc">');
    out.push('<div class="doc-h"><span>基本情况</span><span>自述</span></div>');
    out.push('<div class="doc-b">');
    out.push('<div class="row"><i>姓名</i><span>' + esc(nm) + '</span></div>');
    out.push('<div class="row"><i>生辰</i><span>子时　农历七月十五</span></div>');
    out.push('<div class="row"><i>母亲</i><span>沈玉兰（已故 19 年）</span></div>');
    out.push('<div class="row"><i>职业</i><span>夜里打零工</span></div>');
    out.push('<div class="row hi"><i>体质</i><span>阴</span></div>');
    out.push('<div class="row blank"><i>死亡登记</i><span>' + canonDeaths() + ' 次</span></div>');
    out.push('</div></div>');

    out.push('<div class="card">');
    out.push('<div class="card-t">关于这道缝</div>');
    out.push('<div class="card-p">' +
      '你生下来的时候，母亲已经咽气三个小时。<br>' +
      '医生说你没有哭。他们拍了很多下，你才哭。<br>' +
      '你哭的时候，产房里的灯灭了一盏。<br><br>' +
      '所以你有那么一道缝，没关严。<br>' +
      '你能看见他们。他们也能看见你。<br>' +
      '他们不恨你。他们只是想借你的门过去。<br><br>' +
      '你十八岁开始打零工，因为白天你太累。<br>' +
      '你有个改不掉的习惯：进任何门之前先敲三下。<br>' +
      '别人以为你讲规矩。<br>' +
      '那是因为有一回你敲了，门里也有人敲了三下。' +
      '</div>');
    out.push('</div>');

    out.push(fig('cert', '你从小就知道自己有一张出生证明。你从来没有见过它。'));

    out.push('<div class="card">');
    out.push('<div class="card-t">左胸靠下</div>');
    out.push('<div class="card-p" style="font-size:12.5px">一道疤，很浅，像缝合线。<br>' +
      '你没受过伤。至少你记得自己没有。<br>' +
      '<span class="q">今天它有点痒。</span></div>');
    out.push('</div>');

    if (C) {
      out.push('<div class="card">');
      out.push('<div class="card-t">六件东西</div>');
      out.push('<div class="card-p" style="font-size:12.5px">' +
        '已经拿到 ' + items.length + ' 件。你不知道它们有什么用，但你没有扔。</div>');
      out.push('<div class="card-meta">');
      if (items.length) {
        items.forEach(function (id) { out.push('<span>' + esc(NAMES[id] || id) + '</span>'); });
      } else {
        out.push('<span style="opacity:.5">（空）</span>');
      }
      out.push('</div>');
      out.push('</div>');
    }

    out.push('<div class="btnrow">');
    out.push('<button class="btn ghost" data-x="clr" type="button">清空这一夜的记录</button>');
    out.push('</div>');

    return out.join('');
  }

  /* ==========================================================
     结局页
     ========================================================== */
  function viewEnding(k) {
    var e = ENDINGS[k] || ENDINGS.leave;
    var nm = S.name || DEF_NAME;
    var deaths = canonDeaths();
    var items = canonItems();

    var out = [];
    out.push('<div class="ending">');
    out.push('<div class="seal">' + esc(e.seal) + '</div>');
    out.push('<div class="hd-k">' + esc(e.kicker) + '</div>');
    out.push('<h1>' + esc(e.title) + '</h1>');
    e.lines.forEach(function (ln) {
      if (ln === '') { out.push('<p style="height:8px"></p>'); return; }
      out.push('<p>' + esc(ln.replace(/#NAME#/g, nm)) + '</p>');
    });

    out.push('<div class="stat">');
    out.push('<span>结局　<b>' + esc(k) + '</b></span>');
    out.push('<span>类别　<b>' + (e.kind === 'd' ? '死亡' : (e.kind === 's' ? '存活' : '真相')) + '</b></span>');
    out.push('<span>你死过　<b>' + deaths + ' 次</b></span>');
    out.push('<span>信物　<b>' + items.length + ' / 6</b></span>');
    out.push('</div>');

    out.push('<div class="foot-note">');
    out.push('第一夜 / 邻驿 / 20:10<br>');
    out.push('下一夜：末班公交 · 23:47<br>');
    out.push('（第六夜的表是倒着走的。）');
    out.push('</div>');

    out.push('<div class="btnrow" style="margin-top:26px">');
    out.push('<button class="btn" data-x="again" type="button">从头再来一次</button>');
    out.push('<a class="btn ghost" href="../index.html">回到六夜</a>');
    out.push('</div>');
    out.push('</div>');

    return out.join('');
  }

  /* ==========================================================
     结局
     ========================================================== */
  function end(k) {
    var e = ENDINGS[k] || ENDINGS.leave;
    if (S.ending) return;
    S.ending = k;
    S.endedAt = nowMs();
    save();
    if (C) canonFinish(e.kind, k);
    if (e.kind === 'd') { sfx('deep'); shake(); }
    else if (e.kind === 't') { sfx('rise'); fx('veil'); }
    else { sfx('ok'); }
    Monitor.stop();
    closeModal();
    go('#/end?k=' + k);
  }

  /* ==========================================================
     绑定
     ========================================================== */
  function bindView(key) {
    var v = $('#view');
    if (!v) return;

    $$('[data-x]', v).forEach(function (el) {
      el.addEventListener('click', function (ev) {
        if (ev && ev.preventDefault) ev.preventDefault();
        onAction(el.getAttribute('data-x'));
      });
    });

    $$('[data-slot]', $('#locker') || v).forEach(function (el) {
      el.addEventListener('click', function () { tapSlot(el.getAttribute('data-slot')); });
    });

    $$('[data-box]', v).forEach(function (el) {
      el.addEventListener('click', function () { pickBox(el.getAttribute('data-box')); });
    });

    $$('[data-ask]', v).forEach(function (el) {
      el.addEventListener('click', function () { ask(parseInt(el.getAttribute('data-ask'), 10)); });
    });

    var nm = $('#nmIn');
    if (nm) {
      nm.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') setname(); });
    }
    var ci = $('#codeIn');
    if (ci) {
      ci.addEventListener('input', function () {
        S.typed = String(ci.value || '').replace(/[^0-9]/g, '').slice(0, 6);
        ci.value = S.typed;
        var us = $$('.code u', v);
        us.forEach(function (u, i) {
          u.className = (S.typed.length > i ? 'on' : '');
          u.textContent = S.typed.charAt(i) || '　';
        });
      });
      ci.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') submitCode(); });
    }

    if (key === '/cam') Monitor.start();
    else Monitor.stop();
  }

  function onKey(k) {
    if (S.ending) { toast('这次业务已经结束了。'); return; }
    if (k === 'OK') { submitCode(); return; }
    if (k === 'C') {
      S.typed = (S.typed || '').slice(0, -1);
      sfx('tick'); route(true);
      return;
    }
    if (parseHash().key !== '/pickup') {
      act(0.5); save(); go('#/pickup');
    }
    S.typed = (S.typed || '') + k;
    if (S.typed.length > 6) S.typed = S.typed.slice(0, 6);
    sfx('tick');
    save();
    route(true);
  }

  function setname() {
    var el = $('#nmIn');
    var v = el ? String(el.value || '').trim().slice(0, 12) : '';
    if (!v) { toast('总得有个名字。'); sfx('no'); return; }
    S.name = v;
    S.entered = true;
    if (C) canonName(v);
    act(2);
    sfx('ok');
    toast('已登记：' + v);
    save();
    route(true);
  }

  function tapSlot(n) {
    S.slots[n] = 1;
    sfx('tap');
    act(0.5);
    save();
    route(true);
    var notes = {};
    SLOTS.forEach(function (s) { if (s.note) notes[s.n] = s.note; });
    if (notes[n]) toast(notes[n], 2800);
    else if (S.lv >= 3 && Math.random() < 0.4) toast('空。里面比外面冷。', 1500);
    else if (Math.random() < 0.45) toast('空。', 1100);
  }

  function pickBox(id) {
    var b = null;
    BOXES.forEach(function (x) { if (x.id === id) b = x; });
    if (!b) return;
    sfx('tap');
    act(1);
    S.boxPick = id;
    if (b.right) S.boxOk = true;
    if (!b.right) S.boxTries = (S.boxTries || 0) + 1;
    save();
    route(true);
    openModal(
      '<h3>箱 ' + esc(b.nm) + '</h3>' +
      b.lines.map(function (l) { return '<p>' + esc(l) + '</p>'; }).join('') +
      (b.right ? '' : '<p style="color:var(--red);font-size:12px">' + esc(b.bad) + '</p>') +
      '<div class="btnrow"><button class="btn" type="button" data-close="1">放回去</button></div>'
    );
  }

  function submitCode() {
    var v = (S.typed || '').replace(/[^0-9]/g, '');
    if (v.length !== 6) { toast('六位。'); sfx('no'); return; }
    if (v === CODE) {
      sfx('ok');
      S.code = CODE;
      S.codeOk = true;
      S.knowParcel = true;
      act(3);
      setLv(2);
      save();
      toast('这个件已经超期了。');
      setTimeout(function () { if (parseHash().key !== '/end') go('#/backlog'); }, 900);
    } else {
      sfx('no');
      act(0.5);
      save();
      var vw = $('#view');
      if (vw) $$('.code u', vw).forEach(function (u) { u.className = 'bad'; });
      toast('不对。');
    }
  }

  function ask(i) {
    var c = CHAT[i];
    if (!c) return;
    S['q' + i] = 1;
    S.chatN = (S.chatN || 0) + 1;
    S.chat.push({ who: 'me', txt: c.q });
    c.a.forEach(function (t, j) {
      setTimeout(function () {
        S.chat.push({ who: 'them', txt: t });
        save();
        if (parseHash().key === '/chat') route(true);
      }, 420 + j * 640);
    });
    act(1);
    sfx('tap');
    save();
    route(true);
  }

  /* ==========================================================
     动作分派
     ========================================================== */
  function onAction(x) {
    sfx('tap');

    if (x === 'again') {
      /* 结局之后必须真的能重来：只跳 #/ 不清 S.ending 会被 end() 的守卫挡死 */
      S = fresh();
      S.name = canonName();
      try { window.localStorage.removeItem(SKEY); } catch (e) { }
      lastRouted = '';
      applyLv();
      go('#/');
      route(true);
      return;
    }

    if (x === 'enter') {
      S.entered = true;
      act(2); setLv(1); save(); sfx('door'); go('#/hall'); return;
    }
    if (x === 'setname') { setname(); return; }
    if (x === 'terminal') { act(0.5); save(); go('#/pickup'); return; }
    if (x === 'sms') {
      S.code = CODE;
      act(2);
      save();
      sfx('ok');
      toast('你点开了那条短信。');
      route(true);
      return;
    }
    if (x === 'backlog') { act(1); save(); go('#/backlog'); return; }
    if (x === 'submit') { submitCode(); return; }
    if (x === 'fault') { end('checkin'); return; }

    if (x === 'readlog') {
      S.readLog = (S.readLog || 0) + 1;
      act(2);
      save();
      openModal(
        '<h3>登记簿 · 最后一页</h3>' +
        '<p>最后一页只有两行，笔迹是新的：</p>' +
        '<div class="log">404　今天　他又来了。\n404　今天　这次他会取的。</div>' +
        '<p style="margin-top:14px">你翻回去看前面。「他」这个字，在整本册子里出现过三次。<br>' +
        '第一次是 2019 年，第二次是 2022 年，第三次是今天。</p>' +
        '<p>三次的笔迹不一样。<br>但三次都是同一个人写的。</p>' +
        '<p>还有一件事：整本簿子，从 2019 年到 2025 年，<b>写字的只有一个人</b>。<br>' +
        '他写了七年。他没有变老。</p>' +
        '<div class="btnrow"><button class="btn" type="button" data-close="1">合上</button></div>',
        { onMount: function (b) { var c = $('[data-close]', b); if (c) c.addEventListener('click', function () { closeModal(); route(true); }); } }
      );
      setLv(2);
      route(true);
      return;
    }

    if (x === 'sawcam') {
      S.sawCam = true;
      act(1);
      save();
      setLv(3);
      sfx('no');
      go('#/backlog');
      return;
    }

    if (x === 'boxreset') { S.boxPick = ''; save(); route(true); return; }
    if (x === 'parcel') { act(1); setLv(5); save(); go('#/parcel'); return; }

    if (x === 'open') {
      act(2);
      save();
      Monitor.stop();
      openModal(
        '<h3>箱子里的东西</h3>' +
        PARCEL_ITEMS.map(function (l, i) {
          return '<p' + (i === 0 ? ' style="color:#e6f0f4"' : '') + '>' + esc(l) + '</p>';
        }).join('') +
        fig('baby', '压在毛衣底下的那张。背面没有字。', { tall: true }) +
        '<div class="btnrow"><button class="btn primary" type="button" data-read="1">把信看完</button></div>',
        {
          onMount: function (b) {
            var r = $('[data-read]', b);
            if (r) r.addEventListener('click', function () {
              openModal(
                '<h3>信</h3>' +
                '<div class="log" style="max-height:none">' + LETTER.map(function (l) { return esc(l); }).join('\n') + '</div>' +
                '<div class="btnrow"><button class="btn primary" type="button" data-goend="1">放下信</button></div>',
                {
                  onMount: function (b2) {
                    var g = $('[data-goend]', b2);
                    if (g) g.addEventListener('click', function () { closeModal(); end('open'); });
                  }
                }
              );
            });
          }
        }
      );
      return;
    }

    if (x === 'sign') {
      act(2);
      save();
      openModal(
        '<h3>签收单</h3>' +
        '<p>小周把单子推过来，笔压在单子上。<br>' +
        '签收人那一栏是空的，旁边印着一行小字：<b>如非本人领取，请注明与收件人关系。</b></p>' +
        '<p style="color:var(--ink3);font-size:12px">你和他是什么关系？<br>' +
        '你连她长什么样都不知道。</p>' +
        '<div class="btnrow">' +
        '<button class="btn ghost" type="button" data-close="1">先不签</button>' +
        '<button class="btn danger" type="button" data-sign="1">写上她的名字</button>' +
        '</div>',
        {
          onMount: function (b) {
            var s = $('[data-sign]', b);
            if (s) s.addEventListener('click', function () { closeModal(); end('signed'); });
          }
        }
      );
      return;
    }

    if (x === 'leave') { act(1); save(); end('leave'); return; }
    if (x === 'hold') { act(1); S.holdN = (S.holdN || 0) + 1; save(); end('hold'); return; }

    if (x === 'clr') { reset(); return; }
  }

  /* ==========================================================
     隐藏入口：安全模式 / 调试台
     ========================================================== */
  function toggleSafe() {
    S.safe = !S.safe;
    save();
    applyLv();
    renderTop();
    toast(S.safe ? '安全模式：开（关掉所有闪动与音效）' : '安全模式：关');
  }

  /* ==========================================================
     监控画面（Canvas）
     ========================================================== */
  var Monitor = {
    on: false,
    raf: null,
    cv: null,
    frame: 0,
    start: function () {
      var cv = $('#camCv');
      if (!cv) return;
      this.cv = cv;
      if (this.on) return;
      this.on = true;
      this.loop();
    },
    stop: function () {
      this.on = false;
      if (this.raf) {
        try {
          if (window.cancelAnimationFrame) window.cancelAnimationFrame(this.raf);
          else clearTimeout(this.raf);
        } catch (e) { }
        this.raf = null;
      }
    },
    alive: function () { return !!this.on; },
    loop: function () {
      var self = this;
      /* 安全模式下真的停掉：不再申请下一帧 */
      if (!this.on) return;
      if (S.safe) { self.on = false; return; }
      self.draw();
      var next = function () { self.loop(); };
      if (window.requestAnimationFrame) {
        this.raf = window.requestAnimationFrame(next);
      } else {
        this.raf = setTimeout(next, 1000 / 12);
      }
    },
    draw: function () {
      var cv = this.cv;
      if (!cv) return;
      var g = cv.getContext && cv.getContext('2d');
      if (!g) return;
      this.frame++;
      var W = cv.width || 640, H = cv.height || 400;
      var f = this.frame;

      /* 画面全部交给 ILLUS.cctv：和其余五夜同一支笔 */
      if (window.ILLUS && window.ILLUS.cctv) {
        var you = { x: W * 0.555, y: H * 0.715 + Math.sin(f / 22) * 1.6 };
        var him = S.safe ? null : {
          x: W * 0.365 + Math.sin(f / 37) * 1.8,
          y: H * 0.688 + Math.cos(f / 29) * 1.5,
          alpha: 0.22
        };
        try {
          window.ILLUS.cctv(g, W, H, { time: clockText(), you: you, him: him, seed: 1 });
        } catch (e) { /* 画不出来就留黑屏 */ }
        return;
      }

      /* 兜底：极简，只有两个亮块 */
      g.fillStyle = '#05080a';
      g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(200,220,230,.20)';
      g.beginPath(); g.ellipse(W * 0.46, H * 0.70, 26, 54, 0, 0, Math.PI * 2); g.fill();
      if (!S.safe) {
        g.fillStyle = 'rgba(190,200,210,.12)';
        g.beginPath(); g.ellipse(W * 0.55, H * 0.71, 17, 46, 0, 0, Math.PI * 2); g.fill();
      }
      if (g.fillText) {
        g.fillStyle = 'rgba(120,150,170,.5)';
        g.font = '11px monospace';
        g.fillText('CH-04  ' + clockText(), 14, H - 16);
      }
    }
  };

  /* ==========================================================
     调试台
     ========================================================== */
  function dbgHtml() {
    var s = 'lv=' + S.lv + '  acts=' + (Math.round(S.acts * 10) / 10) +
      '  clock=' + clockText() + '\n' +
      'code=' + (S.code || '-') + '  knowParcel=' + !!S.knowParcel + '\n' +
      'readLog=' + S.readLog + '  sawCam=' + !!S.sawCam + '  chatN=' + S.chatN + '\n' +
      'boxPick=' + (S.boxPick || '-') + '  ending=' + (S.ending || '-') + '\n' +
      'name=' + (S.name || '-') + '  safe=' + !!S.safe;
    return '<pre id="dbgS">' + esc(s) + '</pre>';
  }
  var DBG_BTNS = [
    ['lv0', 'a1'], ['lv1', 'a2'], ['lv2', 'a3'], ['lv3', 'a4'], ['lv4', 'a5'],
    ['code', 'c'], ['parcel', 'p'], ['ends', 'e'], ['clr', 'r']
  ];
  function toggleDbg(force) {
    var d = $('#dbg');
    if (!d) return;
    var show = (typeof force === 'boolean') ? force : d.hidden;
    d.hidden = !show;
    if (!show) return;
    d.innerHTML = '<div class="dbgH"><span>调试台 · Ctrl+Shift+D</span>' +
      '<button id="dbgX" type="button">×</button></div>' +
      dbgHtml() +
      '<div class="dbgB">' + DBG_BTNS.map(function (b) {
        return '<button type="button" data-dbg="' + b[1] + '">' + b[0] + '</button>';
      }).join('') + '</div>';
    var x = $('#dbgX'); if (x) x.addEventListener('click', function () { toggleDbg(false); });
    $$('[data-dbg]', d).forEach(function (el) {
      el.addEventListener('click', function () { dbgAct(el.getAttribute('data-dbg')); });
    });
  }
  function dbgAct(k) {
    if (k === 'a1') setLv(1);
    else if (k === 'a2') setLv(2);
    else if (k === 'a3') { S.readLog = 1; S.sawCam = true; setLv(3); }
    else if (k === 'a4') { S.chatN = 3; setLv(4); }
    else if (k === 'a5') { S.code = CODE; S.knowParcel = true; setLv(5); go('#/parcel'); }
    else if (k === 'c') { S.typed = CODE; submitCode(); }
    else if (k === 'p') { S.readLog = 1; S.sawCam = true; S.chatN = 3; S.knowParcel = true; setLv(5); go('#/parcel'); }
    else if (k === 'e') {
      var ks = Object.keys(ENDINGS);
      ENDINGS[ks[(S.boxTries || 0) % ks.length]] = ENDINGS[ks[(S.boxTries || 0) % ks.length]];
      end(ks[0]);
    }
    else if (k === 'r') reset();
    save();
    toggleDbg(true);
    route(true);
  }

  /* ==========================================================
     启动
     ========================================================== */
  function boot() {
    load();
    if (!S.name) {
      var n = canonName();
      if (n) S.name = n;
    }
    applyLv();

    var ab = $('#audioBtn');
    if (ab) ab.addEventListener('click', function () {
      S.audio = !S.audio;
      if (S.audio) sfx('ok');
      save();
      renderTop();
      toast(S.audio ? '音效：开' : '音效：关');
    });
    var sb = $('#safeBtn');
    if (sb) sb.addEventListener('click', toggleSafe);

    var bd = $('#btnDoc');
    if (bd) bd.addEventListener('click', function () {
      go('#/backlog');
    });
    var bh = $('#btnHelp');
    if (bh) bh.addEventListener('click', function () {
      openModal(
        '<h3>夜间取件须知</h3>' +
        '<p>一、本店营业至 22:00。22:00 后请勿在店内逗留。</p>' +
        '<p>二、超期三十日以上的包裹转滞留间，请至人工窗口办理。</p>' +
        '<p>三、人工窗口不在此处。</p>' +
        '<p>四、如遇终端故障提示「请将物品放入 404 号格口」，<em>请勿照做</em>。</p>' +
        '<p>五、本店没有 404 号格口。</p>' +
        '<p>六、如有需要，可向值班人员询问。值班人员每晚相同。</p>' +
        '<div class="btnrow"><button class="btn" type="button" data-close="1">知道了</button></div>'
      );
    });

    window.addEventListener('hashchange', function () { route(true); });
    window.addEventListener('keydown', function (ev) {
      if (ev.ctrlKey && ev.shiftKey && (ev.key === 'D' || ev.key === 'd')) {
        ev.preventDefault();
        toggleDbg();
      }
      if (ev.key === 'Escape') closeModal();
    });

    if (String(location.search || '').indexOf('c=1') >= 0) toggleDbg(true);
    if (location.hash === '#/safe') { S.safe = true; save(); applyLv(); }

    route(true);
    save();
  }

  /* ==========================================================
     导出（自测与套件都靠它）
     ========================================================== */
  window.__POST__ = {
    get S() { return S; },
    ENDINGS: ENDINGS,
    BACKLOG: BACKLOG,
    LETTER: LETTER,
    PARCEL_ITEMS: PARCEL_ITEMS,
    BOXES: BOXES,
    SLOTS: SLOTS,
    CODE: CODE,
    route: route,
    go: go,
    setLv: setLv,
    act: act,
    end: end,
    Monitor: Monitor,
    clockText: clockText,
    afterClose: afterClose,
    submitCode: submitCode,
    setname: setname,
    ask: ask,
    onAction: onAction,
    onKey: onKey,
    pickBox: pickBox,
    tapSlot: tapSlot,
    reset: reset,
    applyLv: applyLv,
    toggleSafe: toggleSafe,
    toggleDbg: toggleDbg,
    canon: {
      name: canonName, prev: canonPrev, scars: canonScars,
      deaths: canonDeaths, items: canonItems, has: canonHas, finish: canonFinish
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
