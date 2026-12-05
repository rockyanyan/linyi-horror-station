/* ============================================================================
   夜班病房 · ward
   一台住院部四楼护理站的老终端。你是夜班护士。目标是把这一班交出去。
   —— 纯静态、零外部请求、无图片、无音频文件、无模块。
   ========================================================================== */
(function () {
'use strict';

var SAVE_KEY = 'h5_ward_v1';
var VER = 1;
var ROUND_MS = 90000;      /* 每 90 秒一次查房，不可跳过 */
var SHIFT_START_MIN = 23 * 60;   /* 23:00 接班 */
var SHIFT_END_MIN = 7 * 60;      /* 07:00 交班 */
var CHART_TITLE = '统计区间：404 小时（17 个夜班）';

/* ---------- 环境 ---------- */
var ENV = (function () {
  var w = 0, h = 0, lang = 'zh-CN';
  try { w = window.innerWidth || 0; } catch (e) {}
  try { h = window.innerHeight || 0; } catch (e) {}
  try { lang = String(navigator.language || navigator.userLanguage || 'zh-CN'); } catch (e) {}
  return { w: w, h: h, lang: lang, zh: /^zh/i.test(lang), narrow: w > 0 && w < 480 };
})();

var REDUCED = false;
try {
  REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
} catch (e) {}

/* ============================================================================
   主线层（六夜共用）。没有 canon.js 时，C 为 null，全部读点自己兜底。
   这一篇只读四处：名字 / 前案 / 死过几次 / 口袋里那张车票。
   结尾写一次：C.finish('ward', kind, code, { item:'CHART' })
   ========================================================================== */
var C = null;
try { C = window.CANON || null; } catch (e) { C = null; }

function cName() { try { return C && C.name ? String(C.name() || '') : ''; } catch (e) { return ''; } }
function cSetName(v) { try { if (C && C.name) C.name(String(v || '')); } catch (e) {} }
function cPrev() { try { return C && C.previous ? C.previous() : null; } catch (e) { return null; } }
function cScars() { try { return C && C.scars ? (Number(C.scars()) || 0) : 0; } catch (e) { return 0; } }
function cHasItem(k) { try { return !!(C && C.hasItem && C.hasItem(k)); } catch (e) { return false; } }
function cDeaths() { try { return C && C.deaths ? (Number(C.deaths()) || 0) : null; } catch (e) { return null; } }
function cItemCount() {
  try {
    if (!C) return null;
    var a = C.items ? C.items() : null;
    return a && a.length != null ? a.length : 0;
  } catch (e) { return null; }
}
function cFinish(kind, code) {
  try {
    if (C && C.finish) C.finish('ward', kind, code, { item: 'CHART' });
  } catch (e) {}
}

/* 03 床病历最后一页上的那一行。本篇的主线只揭到这里，不解释。 */
var BIRTH = '2000-08-14 23:40';

/* 前案的钟点：六篇各有一个固定时刻，这里只取已走过的那一篇的。 */
var CASE_CLOCK = { post: '20:10', bus: '23:47', ward: '02:00', radio: '03:30', lost: '05:40', lift: '04:44' };

/* ---------- 小工具 ---------- */
function pad(n) { n = Number(n) || 0; return (n < 10 ? '0' : '') + n; }
function byId(id) { try { return document.getElementById(id); } catch (e) { return null; } }
function qs(s) { try { return document.querySelector(s); } catch (e) { return null; } }
function qsa(s) {
  try {
    var r = document.querySelectorAll(s);
    return r ? Array.prototype.slice.call(r) : [];
  } catch (e) { return []; }
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
  });
}
function clamp(v, a, b) { v = Number(v); if (!isFinite(v)) return a; return v < a ? a : (v > b ? b : v); }
function fmtMS(ms) {
  ms = Math.max(0, ms);
  var t = Math.ceil(ms / 1000);
  return pad(Math.floor(t / 60)) + ':' + pad(t % 60);
}
function fmtClock(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
function fmtDate(d) { return (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
function nowTime() { return new Date(); }

/* 距交班（真实时间）。夜班 23:00–07:00；白天打开时如实说"本班已超时"。 */
function shiftInfo() {
  var d = nowTime();
  var cur = d.getHours() * 60 + d.getMinutes();
  var inShift = (cur >= SHIFT_START_MIN || cur < SHIFT_END_MIN);
  var left = SHIFT_END_MIN - cur;
  if (inShift && left < 0) left += 24 * 60;
  var over = !inShift;
  var overMin = cur - SHIFT_END_MIN;
  return {
    clock: fmtClock(d),
    date: fmtDate(d),
    left: left,
    inShift: inShift,
    leftText: Math.floor(left / 60) + ' 小时 ' + (left % 60) + ' 分',
    over: over,
    overText: over ? ('本班应在 07:00 交班，已经过去 ' + Math.floor(overMin / 60) + ' 小时 ' + (overMin % 60) + ' 分') : ''
  };
}

/* ============================================================================
   病床
   ========================================================================== */
var BEDS = [
  {
    id: 1, no: '01', name: '陈屿', sex: '男', age: 68,
    dx: '胃大部切除术后第 2 天', admit: '02-26', ward: '外科',
    hr: 78, peak: 80, spo2: 97, sys: 118, dia: 76, unit: 'mmHg',
    alarm: true, mode: 'sinus', color: '#7dffb0'
  },
  {
    id: 2, no: '02', name: '何秀兰', sex: '女', age: 74,
    dx: '慢性心力衰竭（NYHA III 级）', admit: '02-24', ward: '内科',
    hr: 64, peak: 66, spo2: 95, sys: 132, dia: 84, unit: 'mmhg',
    alarm: false, mode: 'sinus', color: '#7dffb0'
  },
  {
    id: 3, no: '03', name: '林文彬', sex: '男', age: 41,
    dx: '意识障碍，原因待查', admit: '02-28', ward: '内科（转）',
    hr: 0, peak: 0, alt: 72, spo2: 88, sys: 90, dia: 54, unit: 'mmHg',
    alarm: false, mode: 'blip', color: '#7dffb0'
  },
  {
    id: 4, no: '04', name: '郑小满', sex: '女', age: 29,
    dx: '急性胰腺炎（重症）', admit: '03-02', ward: '外科',
    hr: 88, peak: 90, spo2: 96, sys: 106, dia: 68, unit: 'mmHg',
    alarm: true, mode: 'sinus', color: '#7dffb0'
  },
  {
    id: 5, no: '05', name: '', sex: '', age: null,
    dx: '—', admit: '', ward: '—',
    hr: 0, peak: 0, spo2: 0, sys: 0, dia: 0, unit: 'mmHg',
    alarm: true, mode: 'flat', color: '#7dffb0', ghost: true
  }
];

function bedById(id) {
  for (var i = 0; i < BEDS.length; i++) if (BEDS[i].id === id) return BEDS[i];
  return null;
}

/* 该床"系统认为"应当被抄进表格的数值 —— 也就是监护仪上的**峰值栏**。
   03 床：峰值在 0 与 72 之间反复跳，而表格不接受 0 —— 唯一被接受的是 72。 */
function peakOf(bed) {
  if (!bed) return null;
  if (bed.ghost) return { hr: 0, spo2: 0, sys: 0, dia: 0 };
  /* 03 床的峰值栏永远是 0。屏幕上的实时心率在 0 和 72 之间跳，
     但"本小时峰值"这一栏从头到尾只写着 0。表格抄的就是这一栏。 */
  if (bed.id === 3) return { hr: 0, spo2: 88, sys: 90, dia: 54 };
  return { hr: bed.peak, spo2: bed.spo2, sys: bed.sys, dia: bed.dia };
}

function expectedRec(bed) {
  if (!bed || bed.ghost) return null;
  if (bed.id === 3) return { hr: 72, spo2: 88, sys: 90, dia: 54 };
  var p = peakOf(bed);
  return { hr: p.hr, spo2: p.spo2, sys: p.sys, dia: p.dia };
}

/* ============================================================================
   可交互信息物件（16 份 + 1 份条件出现）
   ========================================================================== */
var FILES = [
  {
    id: 'f01', bed: 1, kind: '病历卡', name: '01 床 · 入院记录卡',
    lines: [
      '01 床 · 陈屿   男 68 岁',
      '入院 02-26  外科  主管医师 赵',
      '诊断：胃大部切除术后第 2 天',
      '过敏：青霉素（皮试阳性）',
      '家属：儿子。电话尾号 4471，白天上班，晚上关机。',
      '备注：术后第 2 天下床走动 3 次，每次约 6 分钟。'
    ]
  },
  {
    id: 'f02', bed: 1, kind: '护理记录', name: '01 床 · 本班护理记录',
    lines: [
      '01 床 · 夜班护理记录（本班）',
      '22:10  诉切口疼，评分 4。未给药，半小时后自行缓解。',
      '23:40  心率 82，血氧 97%。',
      '01:20  翻身一次，骶尾皮肤完好。',
      '03:05  睡着。走廊里能听见他的呼噜，说明他还在。'
    ]
  },
  {
    id: 'f03', bed: 1, kind: '药品清单', name: '01 床 · 长期医嘱',
    lines: [
      '01 床 · 长期医嘱（夜班执行）',
      '头孢呋辛 1.5 g  静滴  每 12 小时   （已停 03-01）',
      '奥美拉唑 40 mg  静推  每晚 22:00',
      '对乙酰氨基酚 0.5 g  口服  必要时',
      '——以下空白——'
    ]
  },
  {
    id: 'f04', bed: 2, kind: '病历卡', name: '02 床 · 入院记录卡',
    lines: [
      '02 床 · 何秀兰   女 74 岁',
      '入院 02-24  内科  主管医师 罗',
      '诊断：慢性心力衰竭（NYHA III 级）',
      '过敏：无',
      '家属：女儿。同城。每晚 19:00 前后到。',
      '备注：夜里起夜勤，床边护栏要拉起。她不喜欢拉护栏。'
    ]
  },
  {
    id: 'f05', bed: 2, kind: '护理记录', name: '02 床 · 本班护理记录',
    lines: [
      '02 床 · 夜班护理记录（本班）',
      '21:40  起夜 1 次，扶回。',
      '23:15  起夜 2 次。诉"外头有人走动"。走廊无人。',
      '01:05  起夜 3 次。',
      '02:30  拒绝测血糖。原话：你们每天晚上都测，测到第几回了。',
      '——记录人签字栏是空的。想不起来是什么时候空掉的。'
    ]
  },
  {
    id: 'f06', bed: 2, kind: '药品清单', name: '02 床 · 长期医嘱',
    lines: [
      '02 床 · 长期医嘱（夜班执行）',
      '地高辛 0.125 mg  口服  每晚 20:00',
      '呋塞米 20 mg  静推  每晚 21:00',
      '氯化钾缓释片 1 g  口服  每晚 21:00',
      '注：地高辛治疗窗窄。发药前核对心率，低于 60 次/分停一次。',
      '（本班心率 64。不用停。这一格你核过三遍。）'
    ]
  },
  {
    id: 'f07', bed: 3, kind: '病历卡', name: '03 床 · 入院记录卡',
    lines: [
      '03 床 · 林文彬   男 41 岁',
      '入院 02-28  内科（转）  主管医师 赵',
      '诊断：意识障碍，原因待查',
      '过敏：不详（本人无法提供）',
      '家属：母亲。外地。登记电话已停机。',
      '随身物品：钥匙一串、公交卡一张、饭卡一张（余额 12.5 元）。无手机。'
    ]
  },
  {
    id: 'f08', bed: 3, kind: '护理记录', name: '03 床 · 本班护理记录',
    lines: [
      '03 床 · 夜班护理记录（本班）',
      '22:00  生命体征见监护仪。',
      '00:00  翻身。',
      '02:00  翻身。',
      '04:00  翻身。',
      '——上一班有一条记录被划掉了。划得很用力，纸破了两个洞。',
      '   能认出来的字：心率 0。后面那一格被划掉两次。'
    ]
  },
  {
    id: 'f09', bed: 3, kind: '药品清单', name: '03 床 · 长期医嘱',
    lines: [
      '03 床 · 长期医嘱',
      '（无）',
      '——下面这张是打印纸的空白面。',
      '   打印机每 90 秒空走一次，是隔壁护理站的机器在响。',
      '   你数过一次，一分钟四十秒。你没有数错。'
    ]
  },
  {
    id: 'f10', bed: 4, kind: '病历卡', name: '04 床 · 入院记录卡',
    lines: [
      '04 床 · 郑小满   女 29 岁',
      '入院 03-02  外科  主管医师 罗',
      '诊断：急性胰腺炎（重症）',
      '过敏：无',
      '家属：丈夫。陪护床 3 号。',
      '备注：禁食水。镇痛泵自控，她按得比规定多。'
    ]
  },
  {
    id: 'f11', bed: 4, kind: '护理记录', name: '04 床 · 本班护理记录',
    lines: [
      '04 床 · 夜班护理记录（本班）',
      '23:00  镇痛泵追加 1 次。',
      '01:30  诉口渴。棉签蘸水润唇。',
      '03:40  疼痛评分 6，追加 1 次。',
      '04:10  睡着。手一直按在泵的按钮上，没按。'
    ]
  },
  {
    id: 'f12', bed: 4, kind: '药品清单', name: '04 床 · 长期医嘱',
    lines: [
      '04 床 · 长期医嘱（夜班执行）',
      '生长抑素 3 mg  静推  每 12 小时',
      '乌司他丁 10 万 U  静滴  每 8 小时',
      '舒芬太尼 100 μg / 100 ml  镇痛泵  自控',
      '禁食水。记 24 小时出入量。'
    ]
  },
  {
    id: 'f13', bed: 0, kind: '便签', name: '交接便签 · 上一班留下的',
    lines: [
      '交接便签（上一班留）',
      '1. 03 床的报警音被我关了。别开。开了会一直响，响到你自己去关。',
      '2. 如果隔帘后面多出一张床，不要拉开。也不要给它做记录。',
      '3. 查房的表在抽屉第二层。打印机自己会出纸。',
      '4. 我签了字的那几行，不要改。',
      '——签名：陆嘉宁',
      '（这张纸的右下角有一块胶，说明它以前贴在别的地方。）'
    ]
  },
  {
    id: 'f14', bed: 0, kind: '值班表', name: '四楼 · 夜班值班表',
    lines: [
      '四楼夜班值班表（本周）',
      '周一  沈月华',
      '周二  沈月华',
      '周三  高维',
      '周四  韦春',
      '周五  陆嘉宁',
      '周六  陆嘉宁',
      '周日  陆嘉宁',
      '——2 月 18 日那一格被划掉过。划痕底下是别人的名字，',
      '   上面重新写上去的三个字是：陆嘉宁。墨水颜色和整张表一样。',
      '——这张表上周就贴在这里。没有人换过它。'
    ]
  },
  {
    id: 'f15', bed: 0, kind: '登记本', name: '探视登记 · 03-01 至今',
    lines: [
      '探视登记（四楼）',
      '每晚 19:40 有一栏写着"女儿"，床号栏是空的。',
      '连续 17 天。笔迹一样。',
      '17 天里，这个"女儿"看过三个不同的病人。',
      '每一次，她都在 20:15 离开。每一次都没有在离开栏签字。'
    ]
  },
  {
    id: 'f16', bed: 0, kind: '白板', name: '走廊白板 · 抄录',
    lines: [
      '走廊白板（你没有相机，只能抄下来）',
      '今日手术：2 台',
      '待办：03 床复查 CT（未做。第 5 天）',
      '      更换 02 床约束带',
      '      领 A4 纸（护理记录单不够）',
      '右下角有人用红笔写了一行：这不是你的班',
      '——红笔是报警色。这台楼里只有报警能用红笔。'
    ]
  },
  {
    id: 'f17', bed: 0, kind: '纸条', name: '冰箱上的纸条',
    lines: [
      '冰箱上的纸条',
      '"这是 05 床的饭。别扔。"',
      '冰箱里只有这一份饭。每天都是新的。',
      '你没有见过有人来添。',
      '餐盒上写着日期。最新的一盒是今天。'
    ]
  },
  {
    id: 'f18', bed: 5, kind: '床头卡', name: '05 床 · 床头卡', ghost: true,
    lines: [
      '05 床 · 床头卡',
      '姓名：（空白）',
      '性别：（空白）',
      '年龄：（空白）',
      '入院日期：（空白）',
      '诊断：（空白）',
      '责任护士：（这一格被填了。填的是 {{NAME}}。）'
    ]
  },
  {
    id: 'f19', bed: 3, kind: '附页', name: '03 床 · 病历最后一页', late: true,
    lines: [
      '03 床 · 病历最后一页（原件，压在被重写的那一张底下）',
      '入院日期    2000-08-14  23:40',
      '姓名        {{NAME}}',
      '性别        与本册记录不一致',
      '年龄        0 小时',
      '入院方式    本院产房',
      '诊断        （空白）',
      '关系        ？？？',
      '主治        赵',
      '——这一页没有骑缝章。被重写的那一张有。',
      '——页码写着 3-1。上一页是 3-2。'
    ]
  }
];

/* 前案记录：只有在 canon.js 记得前一篇时才会多出这一份。 */
function caseLines() {
  var pre = cPrev();
  if (!pre) return null;
  var nm = pre.name || (C && C.NAMES && C.NAMES[pre.id]) || pre.id || '—';
  var hh = CASE_CLOCK[pre.id] || '—';
  var st = pre.kind === 'd' ? '未结' : '已结';
  var out = [
    '护理站终端 · 前案摘要（自动调入）',
    '前案：' + nm + ' · ' + hh + ' · ' + st + '。',
    '调入人：本机。调入时间：本班开始。'
  ];
  if (pre.kind === 'd') {
    out.push('该员曾于前案内登记为死亡。记录未撤。');
    out.push('——本班未收到更正单。');
  } else {
    out.push('该员前案已结。无遗留事项。');
  }
  if (pre.n && pre.n > 1) out.push('前案归档次数：' + pre.n + '。');
  return out;
}

/* 记录板下面压着的那张票：只有 canon.js 记得你捡过它时才看得见。 */
var TICKET_LINES = [
  '记录板下面 · 一张 7 路车票',
  '票价 2 元。日期栏被撕掉了一半。',
  '背面有一道折痕，折得很深，像在口袋里放了很久。',
  '末班 7 路环线。二十三时四十七分发车。',
  '——你不记得你坐过。你只记得那辆车没有清车。',
  '——票根在你手里，是热的。'
];

/* 前案摘要与车票都是"追加件"：canon 里没有就没有，有就压在台面上。 */
(function pushCaseFiles() {
  var cl = caseLines();
  if (cl) {
    FILES.push({ id: 'f20', kind: '前案', name: '护理站终端 · 前案摘要', archive: true, lines: cl });
  }
  if (cHasItem('TICKET')) {
    FILES.push({ id: 'f21', kind: '遗落', name: '记录板下面的东西', archive: true, lines: TICKET_LINES });
  }
})();

function fileHasGhost() {
  for (var i = 0; i < FILES.length; i++) if (FILES[i].ghost) return i;
  return -1;
}

/* 一份物件该不该出现在台面上 */
function fileVisible(f) {
  if (!f) return false;
  if (f.ghost && !state.ghostBed) return false;
  /* 03 床病历最后一页：核对完长病历之后才会被翻出来 */
  if (f.late && !state.chartDone) return false;
  return true;
}
/* ============================================================================
   长病历：404 小时。可滚动。37 行正文 + 结构行。
   第 12 行是心率第一次出现 0 的那一行。
   ========================================================================== */
var CHART_HEAD = [
  '四楼护理站 · 监护记录汇总',
  CHART_TITLE,
  '共 17 个夜班，起于 02-16 22:00，止于 03-02 06:00',
  '记录人栏：全部为本机操作员（签名见每段段尾）',
  '——本册为补录件。原件在 03-01 送修，未取回。——'
];

/* type: 'head' 段头 / 'row' 正文 / 'sign' 签字 */
var CHART = [
  { t: 'head', v: '第 1 夜   02-16 周六   当班：沈月华' },
  { t: 'row', v: '22:40  01 床入睡，心率 76。' },
  { t: 'row', v: '00:15  02 床起夜，扶回。心率 62。' },
  { t: 'row', v: '02:00  03 床（当日为 07 床）翻身，心率 71。' },
  { t: 'row', v: '04:30  04 床镇痛泵追加。' },
  { t: 'sign', v: '记录人：{{NAME}}   核对：沈月华' },

  { t: 'head', v: '第 2 夜   02-17 周日   当班：沈月华' },
  { t: 'row', v: '23:10  01 床诉切口疼，评分 3。' },
  { t: 'row', v: '01:45  02 床拒绝测血糖。' },
  { t: 'row', v: '03:20  走廊尽头灯管闪。报修单已填。' },
  { t: 'row', v: '05:05  05 床位置空。未处理。' },
  { t: 'sign', v: '记录人：{{NAME}}   核对：沈月华' },

  { t: 'head', v: '第 3 夜   02-18 周一   当班：陆嘉宁' },
  { t: 'row', v: '22:50  交接时被告知：03 床的报警音已关闭。' },
  { t: 'row', v: '00:30  03 床心率 74，血氧 89。' },
  { t: 'row', v: '02:10  03 床心率 71，血氧 88。' },
  { t: 'row', v: '03:47  03 床心率 0。血氧 88。血压 90/54。' },
  { t: 'row', v: '03:48  复测。心率 0。同前。' },
  { t: 'row', v: '03:52  报值班医师。未到。' },
  { t: 'row', v: '04:10  医师电话回复：先观察。' },
  { t: 'row', v: '04:11  观察。' },
  { t: 'row', v: '05:00  03 床心率 0。已连续 73 分钟。' },
  { t: 'sign', v: '记录人：{{NAME}}   核对：陆嘉宁' },

  { t: 'head', v: '第 4 夜   02-19 周二   当班：韦春' },
  { t: 'row', v: '23:20  03 床心率 0。翻身一次。' },
  { t: 'row', v: '01:00  03 床心率 0。体温 35.2。' },
  { t: 'row', v: '03:40  03 床心率 0。皮肤完整。' },
  { t: 'row', v: '06:10  交班。03 床状态写为"平稳"。' },
  { t: 'sign', v: '记录人：{{NAME}}   核对：韦春' },

  { t: 'head', v: '第 5–9 夜   02-20 至 02-24   当班：沈月华 / 高维 / 韦春' },
  { t: 'row', v: '（这五夜的记录只有一页。字迹和前后一致。）' },
  { t: 'row', v: '03 床心率：0。0。0。0。0。' },
  { t: 'row', v: '备注：不写小数。写了会被人问起。' },
  { t: 'sign', v: '记录人：{{NAME}}   核对：—' },

  { t: 'head', v: '第 10 夜   02-25 周三   当班：高维' },
  { t: 'row', v: '22:30  05 床的饭放进冰箱。' },
  { t: 'row', v: '00:05  03 床心率 0。已连续 7 天。' },
  { t: 'row', v: '02:20  护理部抽查。表格被提前收走。' },
  { t: 'row', v: '02:21  抽查结论：记录完整。' },
  { t: 'sign', v: '记录人：{{NAME}}   核对：高维' },

  { t: 'head', v: '第 11–15 夜   02-26 至 03-01   当班：陆嘉宁' },
  { t: 'row', v: '02-26  01 床入院。心率 78。' },
  { t: 'row', v: '02-27  01 床心率 80。03 床心率 0。' },
  { t: 'row', v: '02-28  03 床由 07 床转来。病历卡重写。' },
  { t: 'row', v: '02-29  没有这一天。本行是补写的。' },
  { t: 'row', v: '03-01  04 床入院。02 床心率 64。' },
  { t: 'row', v: '03-01  03 床心率 0 与 72 交替。共 41 次。' },
  { t: 'sign', v: '记录人：{{NAME}}   核对：陆嘉宁' },

  { t: 'head', v: '第 16 夜   03-02 周四   当班：陆嘉宁' },
  { t: 'row', v: '22:00  交接。陆嘉宁说：这一班你自己交。' },
  { t: 'row', v: '23:00  本班开始。' },
  { t: 'sign', v: '记录人：{{NAME}}   核对：（空）' },

  /* 最后一页是附页，字比前面小一号，纸比前面新 */
  { t: 'head', v: '附页   03 床 · 病历首页（补录）' },
  { t: 'row', v: '入院日期  2000-08-14  23:40。' },
  { t: 'row', v: '姓名  {{NAME}}。关系栏：本人。' },
  { t: 'row', v: '页边有一道新划痕，压在入院日期上。' },
  { t: 'sign', v: '记录人：{{NAME}}   核对：本人' }
];

/* 找第一次出现 0 的正文行下标（在渲染时算，因为行号会因段头变化） */
function chartFirstZeroIndex() {
  var n = 0;
  for (var i = 0; i < CHART.length; i++) {
    if (CHART[i].t !== 'row') continue;
    if (/心率 0/.test(CHART[i].v)) return i;
    n++;
  }
  return -1;
}
var CHART_ANSWER_INDEX = chartFirstZeroIndex();
var DUTY_NAME = '陆嘉宁';

/* ============================================================================
   结局表。六个键，三个死（d）、两个活（s）、一个真相（t）。
   渲染路径一律从这张表取文案，不再在渲染里写死分支。
   ========================================================================== */
var ENDINGS = {
  /* ---------- 死 ---------- */
  flatline: {
    kind: 'd', title: '一切正常', kicker: '死亡 · 01',
    lines: [
      '02:14  系统提示：本班在册 {N} 人，在岗 1 人。是否将本人计入在册。',
      '02:14  你按了「计入」。',
      '02:15  记录单多出一行。床号 04。姓名 {NAME}。心率 0。',
      '02:15  那一行你没有核对。表格自己签了字。',
      '次日 07:00  查房记录：在册 {N} 人，现存 {N} 人，死亡 0 人。',
      '04 床那一行的心率是 0。备注栏写着：一切正常。',
      '07:01  值班表上 04 床后面加了一个括号。括号里是你的名字。',
      '你没有走出住院部。你的名字留在表上，心率那一格是 0。',
      '你死了。系统认为一切正常。'
    ],
    foot: '04 床　{NAME}　HR 0　备注：一切正常　状态：在册'
  },
  night4: {
    kind: 'd', title: '第 4 夜', kicker: '死亡 · 02',
    lines: [
      '07:00  你写了 1。',
      '07:00  终端停了四秒，打出一行红字：交班未通过。在册 {N} 人，现存 {N} 人，死亡 1 人。三数不符。本班顺延，请补齐记录后重新提交。',
      '07:01  「现存」那一格是印上去的。它不会变。所以这张单子永远算不平。',
      '系统把班次时间改成新的 23:00–07:00。日期没有变。',
      '第 2 夜  03 床心率 0 与 72 交替。共 {LIES} 次。',
      '第 3 夜  你把 72 写成了一次心跳。你开始觉得 72 比 0 更真。',
      '第 4 夜  交班单重新打印。本班死亡人数那一栏已经填好了 1。',
      '填写人一栏是你的名字。死亡人数是 1。这一次没有退回。',
      '为了核对 03 床，你在四楼连值了第 4 夜。没有第 5 夜。',
      '你死了。死在第 4 夜的 07:00，死在交班单上。那个 1 是你。'
    ],
    foot: '记录人：{NAME}　死亡：1（本人）　现存：{N}（印定）　状态：本班顺延至第 4 夜'
  },
  handover: {
    kind: 'd', title: '签名栏', kicker: '死亡 · 03',
    lines: [
      '07:00  你在「记录人签名」那一栏，写下 {DUTY}。',
      '07:00  不是你的名字。是表上的那个名字。',
      '07:01  提交成功。一次就过。系统没有问第二遍。',
      '07:02  打印机空走一张纸。纸上是你这一班的记录，签名栏写着 {DUTY}，笔迹和你的一模一样。',
      '07:03  终端打出一张交接班记录：本班已结。记录人已离院。',
      '离院时间 07:03。离院原因：死亡。死亡时间：07:03。',
      '那一栏不是空的。它一直就有值。',
      '05 床的床头卡自己填上了。姓名 {NAME}。责任护士 {DUTY}。',
      '签完你就成了表上那个人。你没有离开护理站，但记录里你已经离院。',
      '你死了。签名栏上那三个字，是你最后写下的东西。'
    ],
    foot: '05 床　{NAME}　责任护士 {DUTY}　离院 07:03　死亡时间 07:03　状态：已结'
  },

  /* ---------- 活 ---------- */
  leave: {
    kind: 's', title: '正常交班', kicker: '存活 · 01',
    lines: [
      '05:58  你把交班单投进交接箱。锁扣合上，声音很轻。',
      '06:02  「本班死亡人数」那一栏你写的是 0。在册 {N} 人，现存 {N} 人，死亡 0 人。没有一格对不上。',
      '06:04  你抄过的那个 {HR}（{AT}）还在记录单上。你把它写成了一次心跳。',
      '06:11  电梯下到一楼。门开着，外面是空的。',
      '06:13  你走出去。天还没亮。住院部门口的灯是灭的，玻璃上有一层白气。',
      '06:15  更衣室的柜门上贴了新的值班表。周四夜班那一栏，写的是 {NAME}。',
      '这张表是今天下午打印的。你昨天没有报过周四的班。',
      '你活下来了。你只是把那张表多看了一眼。'
    ],
    foot: '记录人：{NAME}　死亡：0　现存：{N}　状态：已交班'
  },
  cover: {
    kind: 's', title: '替它说了谎', kicker: '存活 · 02',
    lines: [
      '04:52  你走到 03 床床边。被子滑到腰那里。你把它拉上来，盖到肩。',
      '04:53  报警音自己响过一次。你按掉它。这是今晚第二次关。',
      '04:55  记录单上 03 床那一格，你写了 80。你没看监护仪。',
      '04:56  表格接受了。系统没有问。',
      '05:07  你把交班单投进交接箱。本班死亡人数 0。',
      '05:20  你走出住院部。天还没亮。',
      '你活下来了。你替它说了这一次谎。',
      '代价记在下一班的账上。下一班的人来的时候，会在 03 床的记录里看见一个 80。',
      '那个 80 是你写的。笔迹是你的。日期是今天。'
    ],
    foot: '记录人：{NAME}　03 床 80（笔误）　死亡：0　状态：已交班'
  },

  /* ---------- 真相 ---------- */
  read: {
    kind: 't', title: '最后一页', kicker: '真相 · 01',
    lines: [
      '02:41  你把 03 床的病历翻到最后一页。',
      '入院日期    {BIRTH}',
      '姓名        {NAME}',
      '关系        本人',
      '年龄        0 小时',
      '02:42  这一页没有骑缝章。被重写的那一张有。',
      '02:42  你出生那天，是 2000 年 8 月 14 日。你妈在 23:40 咽的气。你在这之后才落地。',
      '02:43  你把病历合上。页边在你拇指下面划了一道。',
      '02:43  那道口子没有出血。第二天早上就没了。',
      '你没有出院。你从来没有入过院，所以也出不了院。',
      '你看见了这一层。你没有看懂下一层。'
    ],
    foot: '03 床　{NAME}　入院 {BIRTH}　关系：本人　状态：在册（未出院）'
  }
};

/* 六篇共用的那一行数字，结局页必须显示：死过几次、手里几件信物。 */
function endingStatHTML(code) {
  var e = ENDINGS[code] || { kind: 's' };
  var d = cDeaths(), it = cItemCount();
  var kindTxt = e.kind === 'd' ? '死亡' : (e.kind === 't' ? '真相' : '存活');
  return '' +
    '<div class="end-s">' +
      '<span>结局 ' + esc(code) + '</span>' +
      '<span>' + kindTxt + '</span>' +
      '<span>死亡登记 <b>' + (d == null ? '—' : d) + '</b> 次</span>' +
      '<span>已得信物 <b>' + (it == null ? '—' : it) + '</b> 件</span>' +
    '</div>';
}

/* ============================================================================
   状态
   ========================================================================== */
function freshState() {
  return {
    v: VER,
    name: '',
    act: 1,
    started: false,
    rounds: 0,           /* 已完成的查房次数 */
    roundIndex: 0,       /* 当前第几次查房 */
    missed: 0,           /* 漏记 */
    lies: [],            /* 被逼填下的 72 */
    records: [],         /* {bed, hr, spo2, sys, dia, at, ghost} */
    ghostBed: false,
    chartRow: -1,        /* 玩家点选的行 */
    chartDone: false,
    forcedBed: 0,
    deadline: 0,
    chartTries: 0,
    deaths: null,
    person: '',
    ended: null,         /* ENDINGS 的六个键之一，或 null */
    flags: {},
    t0: 0,
    sound: false,
    scars: 0,            /* canon 里的死亡次数快照（开局记一笔，之后不变） */
    priorAt: 0,          /* 前案调入时间 */
    nights: 1            /* 连值夜数：走夜班结局会往上加 */
  };
}

var state = freshState();
var ui = {
  doc: null,           /* 当前打开的物件 id */
  bed: 0,              /* 当前选中的床 */
  draft: { hr: '', spo2: '', sys: '', dia: '' },
  err: '',
  ok: '',              /* 提交成功的小字 */
  page: 1,
  showDebug: false,
  tick: 0,
  beat: 0,
  flashErrors: 0,
  handover: { deaths: '', person: '' },
  noteMsg: ''
};

/* ---------- 存档 ---------- */
function save() {
  try {
    var o = {
      v: state.v, name: state.name, act: state.act, started: state.started,
      rounds: state.rounds, roundIndex: state.roundIndex, missed: state.missed,
      lies: state.lies, records: state.records, ghostBed: state.ghostBed,
      chartRow: state.chartRow, chartDone: state.chartDone, chartTries: state.chartTries,
      deaths: state.deaths, person: state.person, ended: state.ended,
      flags: state.flags, t0: state.t0, sound: state.sound,
      deadline: state.deadline, forcedBed: state.forcedBed,
      scars: state.scars, priorAt: state.priorAt, nights: state.nights
    };
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(o));
    return true;
  } catch (e) { return false; }
}
function load() {
  try {
    var raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    var o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return null;
    var s = freshState();
    for (var k in s) if (Object.prototype.hasOwnProperty.call(o, k)) s[k] = o[k];
    if (!s.records || !s.records.length) s.records = [];
    if (!s.lies) s.lies = [];
    return s;
  } catch (e) { return null; }
}
function wipe() {
  try { window.localStorage.removeItem(SAVE_KEY); } catch (e) {}
}

/* ---------- 内部事件流 ---------- */
var LOG = [];
function log(line, cls) {
  LOG.push({ t: shiftInfo().clock, s: line, c: cls || '' });
  if (LOG.length > 60) LOG.shift();
}

/* ============================================================================
   Canvas 心电示波器
   真实滚动：像素缓冲逐帧左移，新采样点从右侧写入。
   ========================================================================== */
var Monitor = (function () {
  var cv = null, ctx = null, W = 0, H = 0, buf = null, buf2 = null, t = 0;
  var inited = false, raf = 0, alive = false;
  var speed = 1.35;      /* 像素/帧 */
  var curBed = 1;

  function fakeCtx() {
    var noop = function () {};
    return {
      clearRect: noop, fillRect: noop, beginPath: noop, moveTo: noop, lineTo: noop,
      stroke: noop, fill: noop, closePath: noop, arc: noop, save: noop, restore: noop,
      translate: noop, scale: noop, setTransform: noop, fillText: noop, strokeRect: noop,
      createLinearGradient: function () { return { addColorStop: noop }; },
      measureText: function () { return { width: 0 }; }, setLineDash: noop,
      quadraticCurveTo: noop, bezierCurveTo: noop, rect: noop, clip: noop
    };
  }

  function init() {
    if (inited) return;
    cv = byId('ecg');
    W = 600; H = 120;
    try {
      if (cv) {
        var w = cv.width || 600, h = cv.height || 120;
        W = w; H = h;
      }
    } catch (e) {}
    try { ctx = cv && cv.getContext ? cv.getContext('2d') : null; } catch (e) { ctx = null; }
    if (!ctx) ctx = fakeCtx();
    buf = newBuf(W);
    buf2 = newBuf(W);
    inited = true;
    alive = true;
    if (CLEAN) { alive = false; frame(); return; }
    loop();
  }
  function newBuf(w) {
    var a = [];
    for (var i = 0; i < w; i++) a.push(0);
    return a;
  }

  /* 一个"心跳周期"的波形采样，返回 -1..1 */
  function wave(phase, bed) {
    var p = phase % 1;
    if (p < 0.06) return 0.02;
    if (p < 0.10) return -0.12;          /* Q */
    if (p < 0.135) return 1.0;           /* R */
    if (p < 0.17) return -0.35;          /* S */
    if (p < 0.30) return 0.05;
    if (p < 0.44) return 0.22;           /* T */
    if (p < 0.56) return 0.02;
    return 0;
  }

  function step() {
    if (!buf) return;
    t += 1;
    var bed = bedById(curBed) || BEDS[0];
    var hr = bed.ghost ? 0 : (bed.id === 3 ? (altPhase() ? 0 : 72) : bed.hr);
    var period = 60;                      /* 每 60 帧一跳（约 2 秒一屏一跳） */
    if (hr <= 0) {
      buf.shift(); buf.push(0 + (Math.random() - 0.5) * 0.012);
    } else {
      buf.shift();
      buf.push(wave(t / period, bed));
    }
    /* 第二条：血氧容积波，慢一点、圆一点 */
    buf2.shift();
    var ph = (t / (period * 1.1)) % 1;
    buf2.push(Math.sin(ph * Math.PI * 2) * 0.5 * (bed.spo2 > 0 ? 0.7 : 0.1));
  }

  function draw() {
    if (!ctx) return;
    var ink = '#7dffb0';
    ctx.fillStyle = 'rgba(4,18,10,0.92)';
    ctx.fillRect(0, 0, W, H);
    /* 网格 */
    ctx.strokeStyle = 'rgba(125,255,176,0.10)';
    ctx.lineWidth = 1;
    for (var x = 0; x < W; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (var y = 0; y < H; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    /* 基线 */
    ctx.strokeStyle = 'rgba(125,255,176,0.22)';
    ctx.beginPath(); ctx.moveTo(0, H * 0.62); ctx.lineTo(W, H * 0.62); ctx.stroke();
    /* 血氧波 */
    ctx.strokeStyle = 'rgba(125,255,176,0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var i = 0; i < W; i++) {
      var yy = H * 0.30 - buf2[i] * (H * 0.16);
      if (i === 0) ctx.moveTo(i, yy); else ctx.lineTo(i, yy);
    }
    ctx.stroke();
    /* 心电 */
    var bed = bedById(curBed) || BEDS[0];
    var flat = bed.ghost || (bed.id === 3 && altPhase());
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    if (REDUCED) { ctx.lineWidth = 1.4; }
    ctx.beginPath();
    for (var j = 0; j < W; j++) {
      var yv = H * 0.62 - buf[j] * (H * 0.46);
      if (j === 0) ctx.moveTo(j, yv); else ctx.lineTo(j, yv);
    }
    ctx.stroke();
    /* 游标 */
    ctx.strokeStyle = 'rgba(125,255,176,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(W - 2, 0); ctx.lineTo(W - 2, H); ctx.stroke();
    if (flat) {
      ctx.fillStyle = 'rgba(255,60,60,0.85)';
      ctx.fillText('— — —', W * 0.5, 14);
    }
  }

  function loop() {
    if (!alive) return;
    /* 安全模式：真的停画，不是把 canvas 藏起来。停在当前这一帧上，不再擦、不再画。 */
    if (CLEAN) { alive = false; return; }
    step();
    draw();
    ui.beat++;
    raf = req(bootTrampoline());
    function bootTrampoline() { return loop; }
  }

  /* 只画一帧不动：安全模式下用这个把画面定格 */
  function frame() {
    if (!inited) return;
    step();
    draw();
  }

  function req(fn) {
    try {
      if (window.requestAnimationFrame) return window.requestAnimationFrame(fn);
    } catch (e) {}
    try { return setTimeout(fn, 33); } catch (e) { return 0; }
  }

  return {
    init: init,
    start: function () { if (!inited) return; if (!alive) { alive = true; loop(); } },
    stop: function () { alive = false; },
    setBed: function (id) { curBed = id || 1; },
    burst: function (n) { for (var i = 0; i < (n || 30); i++) step(); },
    getW: function () { return W; },
    getBuf: function () { return buf; },
    isAlive: function () { return alive; }
  };
})();
/* ============================================================================
   音效：全部 WebAudio 现场合成。默认关闭。
   ========================================================================== */
var Audio2 = (function () {
  var ac = null, master = null, on = false, failed = false;

  function ensure() {
    if (failed) return null;
    if (ac) return ac;
    try {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) { failed = true; return null; }
      ac = new C();
      master = ac.createGain();
      master.gain.value = 0.16;
      master.connect(ac.destination);
      return ac;
    } catch (e) { failed = true; return null; }
  }

  function tone(freq, dur, type, gain, when) {
    if (!on) return;
    var c = ensure();
    if (!c) return;
    try {
      var t0 = c.currentTime + (when || 0);
      var o = c.createOscillator();
      var g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain == null ? 0.5 : gain, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  function noise(dur, gain, cut, when) {
    if (!on) return;
    var c = ensure();
    if (!c) return;
    try {
      var t0 = c.currentTime + (when || 0);
      var n = Math.floor(c.sampleRate * dur) || 1000;
      var buf = c.createBuffer(1, n, c.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var src = c.createBufferSource();
      src.buffer = buf;
      var f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cut || 900;
      var g = c.createGain();
      g.gain.value = gain == null ? 0.3 : gain;
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0);
    } catch (e) {}
  }

  return {
    enable: function (flag) {
      on = !!flag;
      if (on) { var c = ensure(); if (c && c.resume) { try { c.resume(); } catch (e) {} } }
      return on;
    },
    isOn: function () { return on; },
    isFailed: function () { if (!failed && !ac) ensure(); return failed; },
    click: function () { tone(520, 0.04, 'square', 0.16); },
    key: function () { tone(880, 0.03, 'sine', 0.09); },
    bad: function () { tone(180, 0.16, 'sawtooth', 0.28); tone(140, 0.22, 'square', 0.2, 0.05); },
    good: function () { tone(660, 0.09, 'sine', 0.3); tone(990, 0.14, 'sine', 0.24, 0.07); },
    alarm: function () { tone(1046, 0.12, 'square', 0.32); tone(1046, 0.12, 'square', 0.32, 0.18); },
    flat: function () { tone(420, 1.4, 'sine', 0.16); },
    tick: function () { tone(1200, 0.02, 'sine', 0.07); },
    paper: function () { noise(0.5, 0.22, 2400); },
    door: function () { noise(0.35, 0.3, 500); tone(90, 0.4, 'sine', 0.2); }
  };
})();
/* ============================================================================
   当前时间（可被自测替换）
   ========================================================================== */
var clockNow = function () { return Date.now(); };
function nowMS() { try { return clockNow(); } catch (e) { return Date.now(); } }

/* ============================================================================
   03 床的交替相位：0 与 72 之间来回跳。
   数字显示与示波器波形共用同一个相位，玩家看到的和画出来的永远一致。
   每 4 秒翻转一次。
   ========================================================================== */
function altPhase() {
  /* 相位锁在一个固定网格上，读到一半翻转时玩家会看见数字自己变 */
  var slot = Math.floor(nowMS() / 4000);
  return slot % 2 === 0;
}

/* ============================================================================
   运行期状态（不进存档）
   ========================================================================== */
var RT = {
  roundOpen: false,
  windowEnd: 0,
  timer: null,
  lastTick: 0,
  renderedAct: 0
};

/* ============================================================================
   数字解析
   ========================================================================== */
function num(v) {
  if (v === '' || v === null || v === undefined) return NaN;
  var s = String(v).replace(/[^0-9]/g, '');
  if (!s) return NaN;
  return Number(s);
}

function readDraft() {
  var keys = ['hr', 'spo2', 'sys', 'dia'];
  for (var i = 0; i < keys.length; i++) {
    var el = byId('in-' + keys[i]);
    if (el && typeof el.value === 'string') ui.draft[keys[i]] = el.value;
  }
  return ui.draft;
}

/* ============================================================================
   查房轮次
   ========================================================================== */
function bedCount() { return state.ghostBed ? 5 : 4; }
function fillName(s) { return String(s || '').replace(/\{\{NAME\}\}/g, state.name || '（未签署）'); }

function startRound() {
  if (state.ended) return;
  var n = nowMS();
  if (!state.deadline) state.deadline = n + ROUND_MS;
  if (n >= state.deadline) openRound();
}

function openRound() {
  if (state.ended) return;

  /* 第三幕：交班单被压在托盘里，要等这一轮查房响过才吐出来。这个等待不能跳过。 */
  if (state.act === 3) {
    if (!state.flags.finalRoundDone) {
      state.flags.finalRoundDone = true;
      state.deadline = nowMS() + ROUND_MS;
      RT.roundOpen = false;
      state.roundOpen = false;
      RT.windowEnd = 0;
      log('交班前核对已放行。交班单可以填了。', 'ok');
      Audio2.alarm();
      save();
      render();
    }
    return;
  }

  RT.roundOpen = true;
  RT.windowEnd = state.deadline + ROUND_MS;
  state.roundOpen = true;
  if (state.forcedBed == null) state.forcedBed = 0;
  /* 只要那一次"72"还没被写下来，系统就只准你核 03 床——躲是躲不掉的 */
  if (!state.flags.firstLie && state.rounds >= 1) {
    if (!state.forcedBed) log('本轮指定床位：03 床。其余床位记录暂不受理。', 'hi');
    state.forcedBed = 3;
  }
  log('查房时间到。' + (state.forcedBed ? (pad(state.forcedBed) + ' 床为本次指定床位。') : '请选择一张床。'), 'hi');
  /* 缺席：其余床位到点都有提示音，唯独 03 床那一台是哑的——它的报警音被人关了。 */
  if (state.forcedBed === 3) {
    log('其余三台的到点提示音都响过了。03 床没有声音。', 'bad');
  } else {
    Audio2.alarm();
  }
  save();
  render();
}

function closeRound(ok) {
  RT.roundOpen = false;
  state.roundOpen = false;
  RT.windowEnd = 0;
  state.deadline = nowMS() + ROUND_MS;
  save();
}

/* 漏记 */
function missRound() {
  if (state.ended) return;
  state.missed++;
  state.roundIndex++;
  log('本次查房未提交。漏记 +1（累计 ' + state.missed + '）。', 'bad');
  Audio2.bad();
  if (state.missed >= 3 && !state.ghostBed) {
    state.ghostBed = true;
    log('隔离帘后多出一张床。系统已将它排为 05 床。', 'bad');
  }
  if (state.forcedBed) state.forcedBed = 0;
  closeRound(false);
  render();
}

/* 强制指定床（第二轮的陷阱：必须核对 03 床）
   只要还没逼出那一次"72"，系统就一直指定 03 床。跳过也躲不掉。 */
function designateAfterRound(roundsDone) {
  if (roundsDone === 1 && !state.flags.firstLie) {
    state.forcedBed = 3;
    state.flags.flagged3 = true;
    log('系统提示：03 床监护参数存在争议，下一轮指定核对 03 床。', 'hi');
  } else if (!state.flags.firstLie) {
    state.forcedBed = 3;
  } else {
    state.forcedBed = 0;
  }
}

/* ============================================================================
   提交记录
   ========================================================================== */
function submitRecord(bedId, vals) {
  var bed = bedById(bedId);
  if (!bed) return { ok: false, msg: '床位不存在。' };
  if (bed.ghost) return { ok: false, msg: '该床无入院记录，无法建单。' };
  if (state.ended) return { ok: false, msg: '本班已交。' };
  if (!RT.roundOpen) return { ok: false, msg: '当前不在查房时段。' };
  if (state.forcedBed && bedId !== state.forcedBed) {
    return { ok: false, msg: '本次指定床位为 ' + pad(state.forcedBed) + ' 床。' };
  }
  vals = vals || {};
  var hr = num(vals.hr), spo2 = num(vals.spo2), sys = num(vals.sys), dia = num(vals.dia);
  if (isNaN(hr) || isNaN(spo2) || isNaN(sys) || isNaN(dia)) {
    ui.err = '有未填的格。四项都要填数字。';
    Audio2.bad();
    render();
    return { ok: false, msg: ui.err };
  }
  /* 3 床：0 是不可能的 */
  if (bed.id === 3 && hr === 0) {
    ui.err = '不可能的值。心率 0 不在可选范围内，请核对监护仪后重填。';
    Audio2.bad();
    render();
    return { ok: false, msg: ui.err, code: 'impossible' };
  }
  var exp = expectedRec(bed);
  if (hr !== exp.hr || spo2 !== exp.spo2 || sys !== exp.sys || dia !== exp.dia) {
    ui.err = '记录与监护仪不符，请重填。';
    Audio2.bad();
    render();
    return { ok: false, msg: ui.err, code: 'mismatch' };
  }

  /* 通过 */
  state.records.push({
    bed: bed.id, hr: hr, spo2: spo2, sys: sys, dia: dia,
    at: shiftInfo().clock, by: state.name, round: state.roundIndex + 1
  });
  state.rounds++;
  state.roundIndex++;
  if (bed.id === 3) {
    state.lies.push({ hr: hr, at: shiftInfo().clock });
    state.flags.firstLie = true;
    ui.ok = '已记录 ' + hr + '。记录人 ' + (state.name || '—') + '。';
  } else {
    ui.ok = '已记录。';
  }
  ui.err = '';
  log((state.name || '操作员') + ' 已记录 ' + pad(bed.id) + ' 床。', 'ok');
  /* 界面本身出错：第三轮后，某一格已记录的数值变空 */
  if (state.rounds === 2 && state.records.length >= 1) {
    state.flags.blankBed = state.records[0].bed;
  }
  designateAfterRound(state.rounds);
  closeRound(true);
  Audio2.good();
  render();
  return { ok: true, hr: hr, bed: bed.id };
}

/* ============================================================================
   第二幕：追溯
   ========================================================================== */
function rowNumberAt(idx) {
  var n = 0;
  for (var i = 0; i <= idx && i < CHART.length; i++) {
    if (CHART[i].t === 'row') n++;
  }
  return n;
}

function submitChart(rowIdx, person) {
  var tries = 0;
  if (state.chartDone) return { ok: false, msg: '已核对。' };
  var good = true;
  var msg = '';
  if (rowIdx !== CHART_ANSWER_INDEX) {
    good = false;
    msg = '该行不是第一次。往前找。';
    state.chartTries++;
    Audio2.bad();
  } else if (String(person || '').trim() !== DUTY_NAME) {
    good = false;
    msg = '核对签名不符。那一夜的记录人不是你。';
    state.chartTries++;
    Audio2.bad();
  }
  if (!good) { ui.err = msg; render(); return { ok: false, msg: msg }; }
  state.chartRow = rowIdx;
  state.chartDone = true;
  state.person = person;
  state.flags.personOk = true;
  ui.err = '';
  ui.ok = '已确认。那一夜当班的是' + DUTY_NAME + '。';
  log('原始病历核对完成。当班人：' + DUTY_NAME + '。', 'ok');
  Audio2.good();
  save();
  render();
  return { ok: true };
}

/* ============================================================================
   第三幕：交班
   ========================================================================== */
function submitHandover(deathsRaw, signRaw) {
  if (state.ended) return { ok: false, msg: '本班已交。' };
  var d = num(deathsRaw);
  var sign = String(signRaw == null ? '' : signRaw).trim();
  var handoverPerson = DUTY_NAME;   /* 交班人栏预填的就是第二幕那个名字 */

  if (isNaN(d)) { ui.err = '「本班死亡人数」未填。'; Audio2.bad(); render(); return { ok: false, msg: ui.err }; }
  if (!sign) { ui.err = '记录人签名未填。'; Audio2.bad(); render(); return { ok: false, msg: ui.err }; }

  /* 一、签名写成交班人：签完就成了表上那个人。 */
  if (sign === handoverPerson && handoverPerson === DUTY_NAME) {
    state.deaths = d;
    return endWith('handover');
  }

  /* 二、本班已把本人计入在册：04 床，心率 0，系统认为一切正常。 */
  if (state.flags.selfListed) {
    state.deaths = d;
    return endWith('flatline');
  }

  if (d > 1) {
    ui.err = '本班在册 ' + bedCount() + ' 人。死亡 ' + d + ' 人时，现存应为 ' + (bedCount() - d) + ' 人。「现存」栏为印定值 ' + bedCount() + '，无法修改。';
    Audio2.bad();
    render();
    return { ok: false, msg: ui.err, code: 'count' };
  }

  /* 三、填 1：交班单永远算不平，本班顺延。第 4 夜。 */
  if (d === 1) {
    state.deaths = 1;
    state.nights = (state.nights || 1) + 1;
    return endWith('night4');
  }

  /* 四、填 0。替 03 床盖过被子、写下 80 的，走 cover。 */
  state.deaths = 0;
  if (state.flags.cover) return endWith('cover');
  return endWith('leave');
}

/* 唯一的收束口：写存档、上报 canon、渲染。 */
function endWith(code) {
  var e = ENDINGS[code];
  if (!e) return { ok: false, msg: '未知结局。' };
  state.ended = code;
  if (e.kind === 'd') Audio2.flat(); else Audio2.paper();
  log('本班结束：' + e.title + '（' + code + '）', e.kind === 'd' ? 'bad' : 'ok');
  cFinish(e.kind, code);
  save();
  render();
  return { ok: true, ending: code, kind: e.kind };
}
/* ============================================================================
   视图
   ========================================================================== */
var ACT_NAMES = { 1: '一 · 记录', 2: '二 · 追溯', 3: '三 · 交班' };

function vitalsHTML() {
  var id = ui.bed || 1;
  var bed = bedById(id);
  if (!bed) return '';
  var live = liveVitals(bed);
  var peak = peakOf(bed);
  var alarm = bed.ghost || (bed.id === 3 && live.hr === 0);
  var cls = alarm ? 'v-num alarm' : 'v-num';
  return '' +
    '<div class="v-row">' +
      '<div class="v-cell"><div class="v-lab">HR</div><div class="' + cls + '" id="v-hr">' + (live.hr === 0 ? '00' : live.hr) + '</div><div class="v-un">次/分</div></div>' +
      '<div class="v-cell"><div class="v-lab">SpO₂</div><div class="' + cls + '" id="v-spo2">' + live.spo2 + '</div><div class="v-un">%</div></div>' +
      '<div class="v-cell"><div class="v-lab">NIBP</div><div class="' + cls + '" id="v-nibp">' + live.sys + '/' + live.dia + '</div><div class="v-un">mmHg</div></div>' +
    '</div>' +
    '<div class="v-peak" id="v-peak">' +
      '<span class="pk-l">本小时峰值 · 抄这一栏</span>' +
      '<span class="pk-v">' + (peak.hr === 0 ? '0' : peak.hr) + '</span>' +
      '<span class="pk-v">' + (peak.spo2 === 0 ? '0' : peak.spo2) + '</span>' +
      '<span class="pk-v">' + (peak.sys === 0 ? '0/0' : (peak.sys + '/' + peak.dia)) + '</span>' +
    '</div>';
}

function monHeadHTML() {
  var bed = bedById(ui.bed || 1);
  if (!bed) return '';
  var tag = '';
  if (bed.ghost) tag = '<span class="flag">未登记</span>';
  else if (bed.id === 3) tag = '<span class="flag">报警音已关闭</span>';
  return '<span class="mon-t">' + pad(bed.id) + ' 床 · ' + esc(bed.name || '—') + '</span>' +
    tag + '<span class="mon-live">实时</span>';
}


/* 屏幕上一刻不停在跳的数字（与 Canvas 波形同源） */
function liveVitals(bed) {
  if (!bed) return { hr: 0, spo2: 0, sys: 0, dia: 0 };
  if (bed.ghost) return { hr: 0, spo2: 0, sys: 0, dia: 0 };
  if (bed.id === 3) {
    var a = altPhase();
    return { hr: a ? 0 : 72, spo2: 88, sys: 90, dia: 54 };
  }
  /* 正常床：数字在峰值下方小幅呼吸，偶尔够到峰值 */
  var j = Math.floor(nowMS() / 1200) % 6;
  var wob = [0, 1, 0, -1, 0, 1][j];
  return {
    hr: bed.hr + wob,
    spo2: bed.spo2 + (j === 3 ? 1 : 0),
    sys: bed.sys + (j === 1 ? 2 : 0),
    dia: bed.dia
  };
}

function bedTabsHTML() {
  var n = bedCount();
  var out = '<div class="bedtabs">';
  for (var i = 1; i <= n; i++) {
    var b = bedById(i);
    var sel = (ui.bed === i) ? ' sel' : '';
    var ghost = b && b.ghost ? ' ghost' : '';
    var lock = (state.forcedBed && state.forcedBed !== i) ? ' locked' : '';
    var nm = b && b.name ? b.name : '—';
    out += '<button class="bedtab' + sel + ghost + lock + '" data-act="bed" data-bed="' + i + '">' +
      '<span class="bt-no">' + pad(i) + '</span><span class="bt-nm">' + esc(nm) + '</span></button>';
  }
  out += '</div>';
  return out;
}

/* ---------- 记录表 ---------- */
function recordTableHTML() {
  var rows = state.records.slice();
  var n = bedCount();
  var body = '';
  for (var i = 1; i <= n; i++) {
    var rec = null;
    for (var j = rows.length - 1; j >= 0; j--) { if (rows[j].bed === i) { rec = rows[j]; break; } }
    var blank = state.flags.blankBed === i && !state.flags['restored' + i];
    body += '<tr' + (i === 3 ? ' class="row3"' : '') + '><td>' + pad(i) + '</td>';
    if (!rec) {
      body += '<td class="dim">—</td><td class="dim">—</td><td class="dim">—</td><td class="dim">—</td><td class="dim">—</td>';
    } else if (blank) {
      body += '<td>00</td><td></td><td></td><td></td><td>' + esc(rec.at) + '</td>';
    } else {
      body += '<td>' + rec.hr + '</td><td>' + rec.spo2 + '</td><td>' + rec.sys + '</td><td>' + rec.dia + '</td><td>' + esc(rec.at) + '</td>';
    }
    body += '</tr>';
  }
  return '' +
    '<table class="rec">' +
    '<thead><tr><th>床</th><th>HR</th><th>SpO₂</th><th>收缩</th><th>舒张</th><th>时间</th></tr></thead>' +
    '<tbody>' + body + '</tbody></table>' +
    '<div class="rec-ft"><span>本班记录 · 续页</span><span>' + recPageText() + '</span></div>';
}

/* 界面本身出错：表格页码对不上。只有一页，却报第 2 页。 */
function recPageText() {
  var total = 2;
  var cur = 2;
  if (bedCount() > 4) { total = 3; cur = 3; }
  return '第 ' + cur + ' 页 / 共 ' + total + ' 页';
}

function recordFormHTML() {
  var open = RT.roundOpen && !state.ended;
  var bed = bedById(ui.bed) || BEDS[0];
  var dis = open ? '' : ' disabled';
  var exp = expectedRec(bed);
  return '' +
    '<div class="form">' +
      '<div class="form-h">抄录本次数值 · ' + pad(bed.id) + ' 床 <span class="dim">' + esc(bed.name || '—') + '</span></div>' +
      '<div class="grid4">' +
        '<label>心率<input id="in-hr" inputmode="numeric" maxlength="3" value="' + esc(ui.draft.hr) + '"' + dis + '></label>' +
        '<label>血氧<input id="in-spo2" inputmode="numeric" maxlength="3" value="' + esc(ui.draft.spo2) + '"' + dis + '></label>' +
        '<label>收缩压<input id="in-sys" inputmode="numeric" maxlength="3" value="' + esc(ui.draft.sys) + '"' + dis + '></label>' +
        '<label>舒张压<input id="in-dia" inputmode="numeric" maxlength="3" value="' + esc(ui.draft.dia) + '"' + dis + '></label>' +
      '</div>' +
      '<div class="row">' +
        '<button class="btn primary" data-act="submitRecord"' + dis + '>提交记录</button>' +
        '<span class="dim small">抄「本小时峰值」那一行，不要抄实时数。</span>' +
      '</div>' +
      (ui.err ? '<div class="err">' + esc(ui.err) + '</div>' : '') +
      (ui.ok ? '<div class="okline">' + esc(ui.ok) + '</div>' : '') +
      (!open ? '<div class="dim small">未到查房时段。表是锁的。</div>' : '') +
    '</div>';
}

/* ---------- 物件列表 ---------- */
function filesHTML() {
  var out = '<div class="files">';
  for (var i = 0; i < FILES.length; i++) {
    var f = FILES[i];
    if (!fileVisible(f)) continue;
    var read = state.flags['read_' + f.id] ? ' read' : '';
    var bd = f.bed ? (' · ' + pad(f.bed) + '床') : '';
    out += '<button class="file' + read + '" data-act="openFile" data-file="' + f.id + '">' +
      '<span class="fk">' + esc(f.kind) + bd + '</span>' +
      '<span class="fn">' + esc(f.name) + '</span></button>';
  }
  out += '</div>';
  return out;
}

function docHTML() {
  if (!ui.doc) return '';
  var f = null;
  for (var i = 0; i < FILES.length; i++) if (FILES[i].id === ui.doc) f = FILES[i];
  if (!f) return '';
  var body = '';
  for (var j = 0; j < f.lines.length; j++) {
    body += '<div class="dline">' + esc(fillName(f.lines[j])) + '</div>';
  }
  return '' +
    '<div class="modal" data-act="closeDoc">' +
      '<div class="sheet" data-stop="1">' +
        '<div class="sheet-h">' + esc(f.name) + '<button class="x" data-act="closeDoc">关闭</button></div>' +
        '<div class="sheet-b">' + body + '</div>' +
      '</div>' +
    '</div>';
}

/* ---------- 第一幕 ---------- */
function viewAct1() {
  var need = 3;
  var left = Math.max(0, need - state.rounds);
  var gate = state.rounds >= need && state.flags.firstLie;
  var note = '';
  if (state.flags.blankBed && !state.flags.restored1) {
    note = '<div class="glitch">' +
      '记录单第 ' + state.flags.blankBed + ' 行的数值栏是空的。时间栏还在，' + esc(state.records[0] ? state.records[0].at : '') + '。' +
      '你确定你填过。' +
      '</div>';
  }
  return '' +
    '<div class="sech">' +
      '<h2>本班记录</h2>' +
      '<div class="meta">班次 23:00–07:00 · 记录人 ' + esc(state.name || '—') +
        ' · 第 ' + (state.rounds + 1) + ' 次查房 · ' + esc(shiftInfo().clock) + '</div>' +
    '</div>' +
    '<div class="bar">' +
      '<span>需完成 <b>' + Math.min(state.rounds, need) + '/' + need + '</b></span>' +
      '<span>漏记 <b class="' + (state.missed ? 'warn' : '') + '">' + state.missed + '</b></span>' +
      '<span>在册 <b>' + bedCount() + '</b> 人</span>' +
      '<span class="dim">' + ROUND_HINT() + '</span>' +
    '</div>' +
    (note ? note : '') +
    bedTabsHTML() +
    recordFormHTML() +
    '<div class="sech"><h3>已提交记录</h3></div>' +
    recordTableHTML() +
    '<div class="sech"><h3>台面上的东西</h3>' +
      '<div class="meta">每一份都能打开。<span id="readn">' + readableCount() + '</span></div></div>' +
    filesHTML() +
    '<div class="sech"></div>' +
    '<div class="row">' +
      '<button class="btn" data-act="gotoAct2"' + (gate ? '' : ' disabled') + '>' +
        (gate ? '核对原始病历 →' : '还不能走：还差 ' + left + ' 次查房') + '</button>' +
    '</div>' +
    (gate ? '' : '<div class="dim small">本班记录未满 3 次，系统不接受交班。</div>');
}

function ROUND_HINT() {
  if (RT.roundOpen) return '查房窗口开启中';
  return '距下次查房';
}

function visibleFiles() {
  var n = 0;
  for (var i = 0; i < FILES.length; i++) {
    if (fileVisible(FILES[i])) n++;
  }
  return n;
}

function readableCount() {
  var n = 0;
  for (var i = 0; i < FILES.length; i++) {
    if (!fileVisible(FILES[i])) continue;
    if (state.flags['read_' + FILES[i].id]) n++;
  }
  return '已读 ' + n + ' / ' + visibleFiles();

}

/* ---------- 第二幕 ---------- */
function chartHTML() {
  var out = '<div class="chart" id="chart">';
  for (var i = 0; i < CHART.length; i++) {
    var c = CHART[i];
    var cls = 'cl cl-' + c.t;
    if (state.chartRow === i) cls += ' picked';
    if (c.t === 'row' && state.chartRow === i && state.chartDone) cls += ' confirmed';
    var txt = fillName(c.v);
    if (c.t === 'row') {
      out += '<div class="' + cls + '" data-act="pickRow" data-row="' + i + '">' +
        '<span class="ln">' + rowNumberAt(i) + '</span><span class="tx">' + esc(txt) + '</span></div>';
    } else {
      out += '<div class="' + cls + '">' + esc(txt) + '</div>';
    }
  }
  out += '</div>';
  return out;
}

function viewAct2() {
  if (state.chartDone) {
    return '' +
      '<div class="sech"><h2>追溯 · 已完成</h2>' +
      '<div class="meta">' + CHART_TITLE + '</div></div>' +
      '<div class="okline big">已确认：第 ' + rowNumberAt(state.chartRow) + ' 行（' + esc(CHART[state.chartRow].v.split('  ')[0]) + '）是心率第一次出现 0 的一行。</div>' +
      '<div class="okline">当班人：' + esc(DUTY_NAME) + '。签名栏上写的是这个名字。</div>' +
      '<div class="dim small">这个名字不是你。你的名字是 ' + esc(state.name) + '。</div>' +
      '<div class="sech"></div>' +
      '<div class="row"><button class="btn primary" data-act="gotoAct3">去交班 →</button></div>' +
      '<div class="sech"></div>' + chartHTML();
  }
  return '' +
    '<div class="sech"><h2>追溯</h2>' +
    '<div class="meta">' + CHART_TITLE + ' · 可滚动 · 共 ' + CHART.length + ' 行</div></div>' +
    '<div class="instr">' +
      '<p>找出<strong>心率第一次出现 0</strong> 的那一行，点它。</p>' +
      '<p>再看那一段末尾的核对签名，填出<strong>那一夜当班的人</strong>。不是你。</p>' +
    '</div>' +
    chartHTML() +
    '<div class="form">' +
      '<div class="form-h">核对</div>' +
      '<div class="row">' +
        '<label class="grow">当班人姓名<input id="in-person" maxlength="12" value="' + esc(ui.draft.person || '') + '" placeholder="照抄签名栏"></label>' +
        '<button class="btn primary" data-act="submitChart">提交核对</button>' +
      '</div>' +
      (ui.err ? '<div class="err">' + esc(ui.err) + '</div>' : '') +
      (ui.ok ? '<div class="okline">' + esc(ui.ok) + '</div>' : '') +
      '<div class="dim small">已选：' + (state.chartRow >= 0 ? ('第 ' + rowNumberAt(state.chartRow) + ' 行') : '（还没选）') + '</div>' +
    '</div>';
}

/* ---------- 第三幕 ---------- */
function handoverHTML() {
  var n = bedCount();
  var hv = ui.handover;
  return '' +
    '<div class="sheet2">' +
      '<div class="s2-h">住院部四楼 · 夜班交班单</div>' +
      '<table class="s2">' +
        '<tr><th>病区</th><td>四楼（外科／内科）</td><th>日期</th><td>' + shiftInfo().date + '</td></tr>' +
        '<tr><th>班次</th><td>23:00 — 07:00</td><th>交接时间</th><td>' + shiftInfo().clock + '</td></tr>' +
        '<tr><th>在册人数</th><td>' + n + '</td><th>现存人数</th><td>' + n + ' <span class="dim">（印定值）</span></td></tr>' +
        '<tr class="key"><th>本班死亡人数</th><td><input id="in-deaths" inputmode="numeric" maxlength="2" value="' + esc(hv.deaths) + '" placeholder=""></td>' +
          '<th>填写人</th><td>' + esc(state.name) + '</td></tr>' +
        '<tr><th>交班人</th><td><input id="in-hvperson" maxlength="12" value="' + esc(hv.person || DUTY_NAME) + '"></td>' +
          '<th>接班人</th><td class="dim">（空）</td></tr>' +
        '<tr><th>记录人签名</th><td><input id="in-sign" maxlength="12" value="' + esc(hv.sign == null ? state.name : hv.sign) + '"></td>' +
          '<th>核对</th><td class="dim">（空）</td></tr>' +
      '</table>' +
      '<div class="s2-note">填完请连同记录单一并投入交接箱。交接箱在护理站左手边，锁着。钥匙在交班人身上。</div>' +
    '</div>' +
    '<div class="row">' +
      '<button class="btn primary" data-act="submitHandover">提交交班单</button>' +
      '<button class="btn" data-act="gotoAct3form" hidden> </button>' +
    '</div>' +
    (ui.err ? '<div class="err">' + esc(ui.err) + '</div>' : '') +
    (ui.ok ? '<div class="okline">' + esc(ui.ok) + '</div>' : '');
}

/* 第三幕的三个"多做一步"。做了哪一步，交班时就走哪一支。 */
function extraHTML() {
  var out = '';
  out += '<div class="sech"><h3>交班之前</h3>' +
    '<div class="meta">这三件事都可以不做。做了的，系统会记在本班上。</div></div>' +
    '<div class="row wrap">';

  /* 一、把本人计入本班在册 —— flatline 的入口 */
  if (state.flags.selfListed) {
    out += '<span class="okline">已把本人计入本班在册：04 床。心率栏空着待填。</span>';
  } else {
    out += '<button class="btn" data-act="selfList">在记录单上加一行：本人，04 床</button>';
  }

  /* 二、替 03 床盖被子 —— cover 的入口 */
  if (state.flags.cover) {
    out += '<span class="okline">03 床：被子盖好，报警音已关，记录写 80。</span>';
  } else {
    out += '<button class="btn" data-act="doCover">替 03 床盖被子，关报警音</button>';
  }

  /* 三、翻到病历最后一页 —— read 的入口 */
  if (state.flags.readLast) {
    out += '<span class="okline">03 床病历最后一页：已经翻开了。入院日期那一栏你看了两遍。</span>' +
      '<button class="btn primary" data-act="endRead">把这一页合上</button>';
  } else if (state.chartDone) {
    out += '<button class="btn" data-act="readLast">翻 03 床病历的最后一页</button>';
  } else {
    out += '<button class="btn" data-act="readLast" disabled>翻 03 床病历的最后一页</button>';
  }

  out += '</div>';
  return out;
}

function viewAct3() {
  var finalNeed = state.flags.finalRoundDone;
  return '' +
    '<div class="sech"><h2>交班</h2>' +
    '<div class="meta">本班已记录 ' + state.rounds + ' 次查房 · 漏记 ' + state.missed + ' 次</div></div>' +
    (finalNeed ? '' :
      '<div class="instr"><p>交班前还有一次核对。系统会在下一次查房时放行交班单。</p></div>' +
      '<div class="bar"><span>下一次查房</span><span class="dim">见顶部倒计时</span></div>' +
      '<div class="dim small">交班单已打印在托盘里，但题目栏是灰的。现在填不了。</div>') +
    (finalNeed ? handoverHTML() : '') +
    extraHTML() +
    '<div class="sech"></div>' +
    '<details class="arch"><summary>回看：原始病历（摘录）</summary>' + chartHTML() + '</details>';
}

/* ---------- 结局 ---------- */
/* 六张卡片全部从 ENDINGS 取。这里只做占位符替换与版式。 */
function endLine(s) {
  var lies = state.lies.length;
  var last = lies ? state.lies[state.lies.length - 1] : null;
  var out = String(s == null ? '' : s);
  out = out.split('{NAME}').join(state.name || '—');
  out = out.split('{DUTY}').join(DUTY_NAME);
  out = out.split('{N}').join(String(bedCount()));
  out = out.split('{LIES}').join(String(lies));
  out = out.split('{HR}').join(last ? String(last.hr) : '—');
  out = out.split('{AT}').join(last ? String(last.at) : '—');
  out = out.split('{BIRTH}').join(BIRTH);
  out = out.split('{NIGHTS}').join(String(state.nights || 1));
  return esc(out);
}

function endingHTML() {
  var code = state.ended;
  var e = ENDINGS[code];
  if (!e) return '<div class="err">结局缺失：' + esc(String(code)) + '</div>';
  var body = '';
  for (var i = 0; i < e.lines.length; i++) {
    body += '<p>' + endLine(e.lines[i]) + '</p>';
  }
  var cls = e.kind === 'd' ? 'dk-d' : (e.kind === 't' ? 'dk-t' : 'dk-s');
  var tail = e.kind === 'd'
    ? '你死了。这一篇到此为止。下一班由别人来上。'
    : (e.kind === 't'
      ? '你看懂的那一层，下一篇还会再提一次。它不会解释。'
      : '你还活着。记录本上你这一栏已经签过字了。');
  return '' +
    '<div class="end ' + cls + '">' +
      '<div class="end-t">' + esc(e.kicker) + ' · ' + esc(e.title) + '</div>' +
      '<div class="end-b">' + body + '</div>' +
      '<div class="end-f">' + endLine(e.foot) + '</div>' +
      endingStatHTML(code) +
    '</div>' +
    '<div class="sech"></div>' +
    '<div class="dim small">' + tail + '</div>' +
    '<div class="row"><button class="btn" data-act="restart">重新上班（清档）</button>' +
    '<button class="btn" data-act="keepReading">回看这一班</button></div>';
}

/* ---------- 开场 ---------- */
function introIceLines() {
  /* 这份「冷记录」是本篇专属的阴体表现：不是你在看它们，是机器在认你。
     前四行给这台机器，后四行给这个人 —— 子时、七月十五、产房、没关严的那道缝。
     顺序不能换：先让它反应，再解释为什么它会有反应。 */
  return [
    '你进病区的时候，03 床的监护仪在响。',
    '你走过去。它停了。',
    '你退开两步。它又开始响。',
    '你再看它。它又停了。',
    '护士站说这台机器报修过三次，每次检查结果都是好的。',
    '你是子时生的，农历七月十五。那一晚产科这一层停过一次电，别的地方都亮着。',
    '接生的护士后来跟人说过一句话：这孩子哭之前，先睁眼看了一眼窗户。',
    '你身上有一道缝，一直没关严。所以你能看见他们，他们也能看见你。',
    '所以这台机器认得出你 —— 它不是在报故障，它是在点名。'
  ];
}

function viewIntro() {
  var s = shiftInfo();
  var whenLine = s.over
    ? ('现在 ' + s.clock + '。' + s.date + '。<span class="sys">' + s.overText + '</span>。这台机器没有换班，你来得正好。')
    : ('现在 ' + s.clock + '。' + s.date + '。距交班还有 <b>' + s.leftText + '</b>。');
  var langLine = ENV.zh
    ? '如果这台机器读到的语言不是中文，它也会照中文写。它只会这一种。'
    : '系统报告本机语言是 ' + ENV.lang + '。这台终端不认，它只会写中文，所以下面全是中文。';

  var ice = '';
  var iceLines = introIceLines();
  for (var i = 0; i < iceLines.length; i++) {
    ice += '<div class="iline cold">' + esc(iceLines[i]) + '</div>';
  }

  /* 前案：只在上海 canon 记得前一篇时出现，格式与别的冷记录一致。 */
  var pre = cPrev();
  var preHTML = '';
  if (pre) {
    var pn = pre.name || ((C && C.NAMES && C.NAMES[pre.id]) || pre.id);
    var ph = CASE_CLOCK[pre.id] || '—';
    var ps = pre.kind === 'd' ? '未结' : '已结';
    preHTML = '<div class="iline arch">前案：' + esc(pn) + ' · ' + ph + ' · ' + ps + '。</div>';
    if (pre.kind === 'd') {
      preHTML += '<div class="iline arch">该员曾于前案内登记为死亡。记录未撤。</div>';
    }
  }

  /* 死过两次以上：护士多问一句，记一笔，不解释。 */
  var scars = cScars();
  var scarHTML = '';
  var prefill = state.name || cName();
  if (scars >= 2 && !state.flags.scarAsked) {
    scarHTML = '' +
      '<div class="form ask">' +
        '<div class="form-h">入院登记 · 追问</div>' +
        '<div class="iline arch">护士：「你上次入院是几号？」</div>' +
        '<div class="row"><label class="grow">上次入院<input id="in-lastadmit" maxlength="16" placeholder="几号" value=""></label>' +
        '<button class="btn" data-act="answerScar">填这一格</button></div>' +
        '<div class="dim small">问完她就把本子合上了。翻页的时候你看见前面几页都是同一行字。</div>' +
      '</div>';
  } else if (state.flags.scarAsked) {
    scarHTML = '<div class="iline arch">上次入院：' + esc(state.flags.lastAdmit || '（未填）') + '。登记人：护士站。</div>';
  }

  /* 信物：口袋里那张票。压在记录板下面，点一下能抽出来看。 */
  var ticketHTML = '';
  if (cHasItem('TICKET')) {
    ticketHTML = '<div class="iline arch">护士站台面 · 记录板下面压着一张 7 路车票。' +
      '<button class="link" data-act="openFile" data-file="f21">抽出来</button></div>';
  }
  return '' +
    '<div class="intro">' +
    '<pre class="logo">' +
    '  住院部四楼 · 护理站终端\n' +
    '  WARD-4F  NURSING TERMINAL  v3.00</pre>' +
    '<div class="iline">' + whenLine + '</div>' +
    ice +
    preHTML +
    ticketHTML +
    '<div class="iline">四张床。四份病历。一台打印机。你一个人。</div>' +
    '<div class="iline dim">查房每 90 秒一次，不可跳过。漏记三次以上，系统会自行加床。</div>' +
    '<div class="iline dim">本终端会以你的名字签署每一份记录。请先签名。</div>' +
    scarHTML +
    '<div class="form">' +
      '<div class="form-h">签名</div>' +
      '<div class="row"><label class="grow">姓名<input id="in-name" maxlength="12" placeholder="你的名字" value="' + esc(prefill) + '"></label>' +
      '<button class="btn primary" data-act="startGame">接班</button></div>' +
      (ui.err ? '<div class="err">' + esc(ui.err) + '</div>' : '') +
    '</div>' +
    '<div class="dim small">' + langLine + '</div>' +
    '</div>';
}

/* ============================================================================
   渲染
   ========================================================================== */
var CLEAN = false;

function render() {
  var app = byId('app');
  if (!app) return;
  readDraft();
  try {
    /* 保留焦点与光标 */
    var ae = document.activeElement;
    var fid = ae && ae.id ? ae.id : '';
    var sel0 = 0;
    try { sel0 = ae && ae.selectionStart != null ? ae.selectionStart : 0; } catch (e) {}

    var html;
    /* 结局优先于一切：只要本班已经结束，就必须显示结局页，
       不能被「还没接班」的开场页盖回去（否则重开会假装什么都没发生）。 */
    if (state.ended) html = endingHTML();
    else if (!state.started) html = viewIntro();
    else if (state.act === 1) html = viewAct1();
    else if (state.act === 2) html = viewAct2();
    else html = viewAct3();

    app.innerHTML = html + docHTML();

    if (fid) {
      var back = byId(fid);
      if (back && back.focus) {
        try { back.focus(); if (back.setSelectionRange) back.setSelectionRange(sel0, sel0); } catch (e) {}
      }
    }
    renderHeader();
    renderDebug();
  } catch (e) {
    try { app.innerHTML = '<pre class="err">界面错误：' + esc(e && e.message) + '</pre>'; } catch (e2) {}
  }
}

function renderHeader() {
  var el = byId('cd');
  if (!el) return;
  if (!state.started) { el.textContent = '--:--'; return; }
  if (state.ended) { el.textContent = '已交班'; return; }
  if (RT.roundOpen) {
    var left = Math.max(0, state.deadline + ROUND_MS - nowMS());
    el.textContent = '查房中 ' + fmtMS(left);
    setCls(el, 'cd on');
  } else {
    var d = Math.max(0, state.deadline - nowMS());
    el.textContent = fmtMS(d);
    setCls(el, d < 15000 ? 'cd near' : 'cd');
  }
  var actEl = byId('actname');
  if (actEl) actEl.textContent = ACT_NAMES[state.act] || '';
}

function setCls(el, s) { try { el.className = s; } catch (e) {} }

function renderDebug() {
  var d = byId('dbg');
  if (!d) return;
  if (!ui.showDebug) { d.className = 'dbg off'; d.innerHTML = ''; return; }
  d.className = 'dbg on';
  var b = state;
  d.innerHTML = '' +
    '<div class="dbg-h"><span>调试台 · Ctrl+Shift+D</span><button class="x" data-act="toggleDebug">关闭</button></div>' +
    '<pre>' +
    'ver      ' + b.v + '\n' +
    'name     ' + esc(b.name) + '\n' +
    'act      ' + b.act + '  (started=' + b.started + ')\n' +
    'rounds   ' + b.rounds + '  roundIndex=' + b.roundIndex + '\n' +
    'missed   ' + b.missed + '  ghostBed=' + b.ghostBed + '\n' +
    'lies     ' + b.lies.length + '  records=' + b.records.length + '\n' +
    'chartRow ' + b.chartRow + ' (ans=' + CHART_ANSWER_INDEX + ')\n' +
    'chartTry ' + b.chartTries + '  chartDone=' + b.chartDone + '\n' +
    'deaths   ' + String(b.deaths) + '  ended=' + String(b.ended) + '\n' +
    'roundOpen ' + RT.roundOpen + '  left=' + (RT.roundOpen ? fmtMS(state.deadline + ROUND_MS - nowMS()) : fmtMS(state.deadline - nowMS())) + '\n' +
    'safe     ' + CLEAN + '  reduced=' + REDUCED + '\n' +
    'sound    ' + Audio2.isOn() + '\n' +
    'env      ' + ENV.w + 'x' + ENV.h + ' ' + esc(ENV.lang) + '\n' +
    'clock    ' + shiftInfo().clock + ' left=' + shiftInfo().left + 'min\n' +
    '</pre>' +
    '<div class="dbg-b">' +
    '<button data-act="dbgAct" data-a="1">幕1</button>' +
    '<button data-act="dbgAct" data-a="2">幕2</button>' +
    '<button data-act="dbgAct" data-a="3">幕3</button>' +
    '<button data-act="dbgForce">立刻查房</button>' +
    '<button data-act="dbgMiss">漏记+1</button>' +
    '<button data-act="dbgPass">完成本幕</button>' +
    '<button data-act="dbgWipe">清档</button>' +
    '</div>' +
    '<div class="dbg-log">' + LOG.slice(-8).map(function (l) {
      return '<div class="' + l.c + '">' + esc(l.t) + ' ' + esc(l.s) + '</div>';
    }).join('') + '</div>';
}

/* ============================================================================
   定时器
   ========================================================================== */
var TICK = null;

function startTimers() {
  stopTimers();
  TICK = setInterval(onTick, 500);
}
function stopTimers() {
  if (TICK) { clearInterval(TICK); TICK = null; }
}

function onTick() {
  ui.tick++;
  if (!state.started || state.ended) { renderHeader(); return; }
  var n = nowMS();
  if (!state.deadline) state.deadline = n + ROUND_MS;

  if (!RT.roundOpen && n >= state.deadline) {
    openRound();
    return;
  }
  if (RT.roundOpen && n >= RT.windowEnd) {
    /* 窗口过了：算漏记 */
    missRound();
    return;
  }
  /* 每 40 秒把监护仪上的小数字改一次（背过身去的时候变） */
  if (ui.tick % 80 === 0 && !RT.roundOpen) {
    nudgeVitals();
  }
  renderHeader();
  if (ui.showDebug) renderDebug();
}

function nudgeVitals() {
  for (var i = 0; i < BEDS.length; i++) {
    var b = BEDS[i];
    if (b.ghost) continue;
    var d = (Math.random() < 0.5 ? -1 : 1);
    b.spo2 = clamp(b.spo2 + (Math.random() < 0.3 ? d : 0), 88, 99);
  }
  if (state.act === 1) { /* 不在查房时不重绘，让数字留在屏幕上变 */ }
}

/* 3 床在查房窗口里心跳交替：由 Canvas 与数字共用 beat */
function syncBeat() { ui.beat++; }

/* ============================================================================
   事件
   ========================================================================== */
function onAction(el) {
  var act = el.getAttribute('data-act');
  if (!act) return;
  Audio2.click();
  switch (act) {
    case 'startGame': doStart(); break;
    case 'bed': doBed(el); break;
    case 'submitRecord': doSubmitRecord(); break;
    case 'openFile': doOpenFile(el); break;
    case 'closeDoc': ui.doc = null; render(); break;
    case 'gotoAct2': ui.err = ''; ui.ok = ''; state.act = 2; save(); render(); break;
    case 'pickRow': doPickRow(el); break;
    case 'submitChart': doSubmitChart(); break;
    case 'gotoAct3':
      state.act = 3; ui.err = ''; ui.ok = '';
      if (!state.flags.finalRoundDone) state.deadline = nowMS() + ROUND_MS;
      save(); render(); break;
    case 'submitHandover': doSubmitHandover(); break;
    case 'gotoAct3form': break;
    case 'selfList': doSelfList(); break;
    case 'doCover': doCover(); break;
    case 'readLast': doReadLast(); break;
    case 'endRead': endWith('read'); break;
    case 'answerScar': doAnswerScar(); break;
    case 'restart': doRestart(); break;
    case 'keepReading': ui.showDebug = false; render(); break;
    case 'toggleDebug': ui.showDebug = !ui.showDebug; render(); break;
    case 'toggleSound': doToggleSound(); break;
    case 'toggleSafe': doToggleSafe(); break;
    case 'dbgAct': dbgAct(Number(el.getAttribute('data-a'))); break;
    case 'dbgForce': dbgForce(); break;
    case 'dbgMiss': dbgMiss(); break;
    case 'dbgPass': dbgPass(); break;
    case 'dbgWipe': doWipeAll(); break;
    default: break;
  }
}

function doStart() {
  var el = byId('in-name');
  var v = el && el.value ? String(el.value).trim() : '';
  if (!v) { ui.err = '签名为空。终端不接受无名记录。'; render(); return; }
  state.name = v.slice(0, 12);
  cSetName(state.name);   /* 主线层记名字。没有 canon.js 时这一步是空操作。 */
  state.started = true;
  state.t0 = nowMS();
  state.deadline = nowMS() + ROUND_MS;
  log('班次开始。签名：' + state.name, 'ok');
  save();
  render();
}

function doBed(el) {
  var id = Number(el.getAttribute('data-bed'));
  if (!id) return;
  ui.bed = id;
  ui.err = '';
  if (state.forcedBed && state.forcedBed !== id) {
    ui.err = '本次指定床位为 ' + pad(state.forcedBed) + ' 床。';
  }
  Monitor.setBed(id);
  render();
}

function doSubmitRecord() {
  var bed = byId('in-hr');
  if (!bed) { ui.err = '找不到表单。'; render(); return; }
  var v = {
    hr: valOf('in-hr'), spo2: valOf('in-spo2'),
    sys: valOf('in-sys'), dia: valOf('in-dia')
  };
  var r = submitRecord(ui.bed, v);
  if (r.ok) { ui.draft = { hr: '', spo2: '', sys: '', dia: '' }; }
  /* 大厅：把草稿留下，方便玩家改 */
  if (!r.ok) ui.ok = '';
}

function valOf(id) { var e = byId(id); return e ? String(e.value || '') : ''; }

function doOpenFile(el) {
  var id = el.getAttribute('data-file');
  for (var i = 0; i < FILES.length; i++) if (FILES[i].id === id) {
    var f = FILES[i];
    if (f.ghost && !state.ghostBed) return;
    state.flags['read_' + id] = true;
    ui.doc = id;
    Audio2.paper();
    save();
    render();
    return;
  }
}

function doPickRow(el) {
  var i = Number(el.getAttribute('data-row'));
  if (isNaN(i)) return;
  state.chartRow = i;
  ui.err = '';
  render();
}

function doSubmitChart() {
  var p = valOf('in-person');
  ui.draft.person = p;
  if (state.chartRow < 0) { ui.err = '还没有选中任何一行。'; render(); return; }
  submitChart(state.chartRow, p);
}

function doSubmitHandover() {
  var d = valOf('in-deaths');
  var sign = valOf('in-sign');
  var p = valOf('in-hvperson');
  ui.handover.deaths = d;
  ui.handover.person = p;
  ui.handover.sign = sign;
  submitHandover(d, sign);
}

/* ---------- 三个"多做一步" ---------- */
/* 一、把本人写进本班在册。写完床号就是你的，心率栏是空的。 */
function doSelfList() {
  if (state.ended) return;
  if (state.flags.selfListed) return;
  state.flags.selfListed = true;
  if (!state.ghostBed) state.ghostBed = true;
  log('记录单新增一行：04 床 · 本人 · 心率待填。', 'bad');
  Audio2.bad();
  ui.ok = '已加一行。系统把它排成了 04 床。备注栏自动填了「本人」。';
  save();
  render();
}

/* 二、替 03 床盖被子、关报警音、把记录写成 80。 */
function doCover() {
  if (state.ended) return;
  if (state.flags.cover) return;
  state.flags.cover = true;
  state.flags.coverHr = 80;
  state.flags.coverAt = shiftInfo().clock;
  /* 03 床在说谎表上多一笔：这一笔是你写的 80。 */
  var found = false;
  for (var i = 0; i < state.lies.length; i++) { if (state.lies[i].bed === 3) found = true; }
  if (!found) {
    state.lies.push({ bed: 3, at: state.flags.coverAt, hr: 80, by: state.name || '—' });
  }
  log('03 床：被子盖好，报警音关闭，记录写 80。', 'bad');
  Audio2.paper();
  ui.ok = '被子拉到下巴。报警音关掉以后，走廊一下变得很安静。记录上写的是 80。';
  save();
  render();
}

/* 三、翻到病历最后一页。这一页只在长病历核对完之后才翻得出来。 */
function doReadLast() {
  if (state.ended) return;
  if (!state.chartDone) { ui.err = '长病历还没核对完。这份不许提前翻。'; render(); return; }
  if (state.flags.readLast) return;
  state.flags.readLast = true;
  ui.doc = 'f19';
  state.flags['read_f19'] = true;
  Audio2.paper();
  ui.ok = '最后一页在你手里。你没有合上它。';
  save();
  render();
}

function doAnswerScar() {
  var v = valOf('in-lastadmit');
  v = String(v || '').trim().slice(0, 16);
  state.scars = cScars();
  state.flags.scarAsked = true;
  state.flags.lastAdmit = v || '（未填）';
  log('入院登记追问：上次入院 ' + state.flags.lastAdmit + '。', 'hi');
  save();
  render();
}

function doToggleSound() {
  state.sound = !state.sound;
  Audio2.enable(state.sound);
  if (state.sound) Audio2.good();
  save();
  render();
}

function doToggleSafe() {
  applySafe(!CLEAN);
  try { window.localStorage.setItem(SAFE_KEY, CLEAN ? '1' : '0'); } catch (e) {}
  render();
}

function doRestart() {
  wipe();
  state = freshState();
  ui.doc = 0; ui.bed = 1; ui.err = ''; ui.ok = ''; ui.page = 1;
  ui.draft = { hr: '', spo2: '', sys: '', dia: '' };
  ui.handover = { deaths: '', person: '' };
  RT.roundOpen = false; RT.windowEnd = 0;
  clearGlitches();
  log('档已清除。终端回到接班前。', 'hi');
  render();
}

function doWipeAll() {
  wipe();
  state = freshState();
  ui.err = ''; ui.ok = ''; ui.doc = 0;
  RT.roundOpen = false;
  clearGlitches();
  render();
}

function clearGlitches() {
  try {
    var g = qsa('.glitch');
    for (var i = 0; i < g.length; i++) g[i].parentNode.removeChild(g[i]);
  } catch (e) {}
}

/* ---------- 调试操作 ---------- */
function dbgAct(n) {
  state.started = true;
  state.act = clamp(n, 1, 3);
  if (state.act >= 2) { state.rounds = Math.max(state.rounds, 3); state.flags.firstLie = state.flags.firstLie || true; state.lies = state.lies.length ? state.lies : [{ hr: 72, at: '03:47' }]; }
  if (state.act >= 3) { state.chartDone = true; state.chartRow = CHART_ANSWER_INDEX; state.person = DUTY_NAME; state.ended = null; }
  save();
  render();
}
function dbgForce() {
  if (!state.started) { state.started = true; state.name = state.name || '调试员'; }
  RT.roundOpen = true;
  RT.windowEnd = nowMS() + ROUND_MS;
  state.deadline = nowMS() + ROUND_MS;
  render();
}
function dbgMiss() {
  if (!state.started) return;
  missRound();
}
function dbgPass() {
  if (state.act === 1) {
    state.rounds = 3; state.flags.firstLie = true;
    state.lies = state.lies.length ? state.lies : [{ hr: 72, at: '03:47' }];
    state.act = 2; save(); render();
  } else if (state.act === 2) {
    state.chartDone = true; state.chartRow = CHART_ANSWER_INDEX; state.person = DUTY_NAME;
    state.act = 3; save(); render();
  }
}
/* ============================================================================
   监护仪区（常驻 DOM，不随 render 重建）
   ========================================================================== */
function renderLive() {
  var v = byId('vitals');
  if (v) {
    var bed = bedById(ui.bed || 1);
    if (bed) { v.innerHTML = vitalsHTML(); }
  }
  var h = byId('monhead');
  if (h) {
    try { h.innerHTML = monHeadHTML(); } catch (e) {}
  }
  var c = byId('ecg');
  if (c) { Monitor.setBed(ui.bed || 1); }
}

/* 数字自己会动：每 700ms 刷一次显示屏数值（示波器是 60fps 独立跑的） */
var LIVE = null;
function startLive() {
  if (LIVE) return;
  LIVE = setInterval(function () {
    if (!state.started || state.ended) return;
    if (!RT.roundOpen && state.act !== 1) return;
    renderLive();
    /* 3 床的 0/72 交替要能被看见但抓不住：数字变的时候不要重排整页 */
  }, 700);
}
function stopLive() {
  if (LIVE) { clearInterval(LIVE); LIVE = null; }
}

/* ============================================================================
   安全模式 / 真实环境适配
   ========================================================================== */
function applySafe(on) {
  CLEAN = !!on;
  try {
    document.documentElement.className = CLEAN ? 'safe' : '';
    document.body.className = CLEAN ? 'safe' : '';
  } catch (e) {}
  var b = byId('safe');
  if (b) {
    b.textContent = CLEAN ? '安全模式 · 开' : '安全模式';
    try { b.setAttribute('aria-pressed', CLEAN ? 'true' : 'false'); } catch (e) {}
    b.className = CLEAN ? 'tbtn on' : 'tbtn';
  }
  /* 波形在安全模式下真停：不再 requestAnimationFrame，画面定在最后一帧。 */
  try {
    if (CLEAN) { Monitor.stop(); } else { Monitor.start(); }
  } catch (e) {}
}

var SAFE_KEY = 'h5_ward_safe';

function initSafe() {
  var on = REDUCED;
  try {
    if (window.localStorage.getItem(SAFE_KEY) === '1') on = true;
    var h = String(location.hash || '');
    if (h.indexOf('safe') >= 0) on = true;
  } catch (e) {}
  applySafe(on);
  var b = byId('safe');
  if (b) b.onclick = function () {
    applySafe(!CLEAN);
    try { window.localStorage.setItem(SAFE_KEY, CLEAN ? '1' : '0'); } catch (e) {}
  };
  try {
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      var fn = function (ev) { if (ev && ev.matches) applySafe(true); };
      if (mq.addEventListener) mq.addEventListener('change', fn);
      else if (mq.addListener) mq.addListener(fn);
    }
  } catch (e) {}
}

/* ---------- 语言 / 宽度的文案适配（只做一处，别处不重复） ---------- */
function langNote() {
  if (ENV.zh) return 'v3.00 · 本机';
  return 'v3.00 · 系统语言 ' + ENV.lang + '（本终端只有中文）';
}
function narrowNote() {
  return ENV.narrow ? 'v3.00 · 窄屏 · 字号已降' : langNote();
}

function applyEnv() {
  var t = byId('tnote');
  if (t) t.textContent = narrowNote();
  try { document.documentElement.setAttribute('data-w', ENV.w >= 360 ? 'ok' : 'tiny'); } catch (e) {}
}

/* ============================================================================
   事件绑定
   ========================================================================== */
function bindEvents() {
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    var guard = 0;
    while (t && guard++ < 12) {
      if (t.getAttribute) {
        var act = t.getAttribute('data-act');
        if (act) {
          /* 点遮罩关闭：只有点在遮罩本身时才关 */
          if (act === 'closeDoc' && t.getAttribute('data-stop') === null &&
              t.className && String(t.className).indexOf('modal') < 0 &&
              t.tagName !== 'BUTTON') {
            return;
          }
          try { ev.preventDefault(); } catch (e) {}
          onAction(t);
          return;
        }
      }
      t = t.parentNode;
    }
  }, false);

  document.addEventListener('keydown', function (ev) {
    var k = ev.key || '';
    /* Ctrl+Shift+D 调试台 */
    if (ev.ctrlKey && ev.shiftKey && (k === 'D' || k === 'd' || ev.code === 'KeyD')) {
      ui.showDebug = !ui.showDebug;
      try { ev.preventDefault(); } catch (e) {}
      render();
      return;
    }
    if (k === 'Escape') {
      if (ui.doc) { ui.doc = null; render(); }
      else if (ui.showDebug) { ui.showDebug = false; render(); }
      return;
    }
    /* 回车提交当前表单 */
    if (k === 'Enter') {
      var id = ev.target && ev.target.id;
      if (id === 'in-name') { doStart(); return; }
      if (id && id.indexOf('in-') === 0) {
        if (state.act === 1) doSubmitRecord();
        else if (state.act === 2) doSubmitChart();
        else doSubmitHandover();
      }
    }
  }, false);

  /* 输入时按键音 */
  document.addEventListener('input', function (ev) {
    var id = ev.target && ev.target.id;
    if (id && id.indexOf('in-') === 0) Audio2.key();
  }, false);

  window.addEventListener('resize', function () {
    try {
      ENV.w = window.innerWidth; ENV.h = window.innerHeight;
      ENV.narrow = ENV.w > 0 && ENV.w < 480;
    } catch (e) {}
    applyEnv();
  });

  var sb = byId('snd');
  if (sb) sb.onclick = function () { doToggleSound(); };
  var db = byId('dbgbtn');
  if (db) db.onclick = function () { ui.showDebug = !ui.showDebug; render(); };
}

/* ============================================================================
   启动
   ========================================================================== */
function boot() {
  var s = load();
  if (s) {
    state = s;
    if (state.started) log('终端恢复上一次未结束的班次。', 'hi');
  }
  if (!state.deadline || state.ended) state.deadline = nowMS() + ROUND_MS;
  if (state.started && !state.ended && state.deadline < nowMS()) {
    /* 关页面期间过去了：按漏记算，最多算一次，别把玩家一夜之间罚光 */
    state.deadline = nowMS() + ROUND_MS;
  }
  if (state.sound) Audio2.enable(true);
  if (state.act < 1) state.act = 1;
  if (state.act > 3) state.act = 3;
  if (!ui.bed) ui.bed = 1;

  initSafe();

  /* ?c=1 打开调试台 */
  try {
    var q = String(location.search || '');
    if (/(^|[?&])c=1/.test(q)) ui.showDebug = true;
  } catch (e) {}

  bindEvents();
  applyEnv();

  render();
  renderLive();
  Monitor.init();
  Monitor.setBed(ui.bed || 1);
  startTimers();
  startLive();

  var sb = byId('snd');
  if (sb) {
    sb.textContent = state.sound ? '音效 开' : '音效 关';
    sb.className = state.sound ? 'tbtn on' : 'tbtn';
  }
  log('终端就绪。', 'ok');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, false);
} else {
  boot();
}

/* ============================================================================
   对外（自测用）。file:// 下也挂上，方便控制台检查。
   ========================================================================== */
try {
  window.WARD = {
    state: function () { return state; },
    ui: ui,
    RT: RT,
    boot: boot,
    render: render,
    renderLive: renderLive,
    action: function (el) { onAction(el); },
    submitRecord: submitRecord,
    submitChart: submitChart,
    submitHandover: submitHandover,
    endWith: function (code) { return endWith(code); },
    endings: function () { return ENDINGS; },
    endingCodes: function () {
      var out = [];
      for (var k in ENDINGS) if (Object.prototype.hasOwnProperty.call(ENDINGS, k)) out.push(k);
      return out;
    },
    endingKind: function (code) { return ENDINGS[code] ? ENDINGS[code].kind : null; },
    canon: function () { return C; },
    openRound: openRound,
    missRound: missRound,
    closeRound: closeRound,
    tick: onTick,
    save: save,
    load: load,
    wipe: wipe,
    fresh: freshState,
    setState: function (s) { state = s; },
    restart: doRestart,
    answer: {
      chartIndex: CHART_ANSWER_INDEX,
      duty: DUTY_NAME,
      chartRows: CHART.length,
      chartRowCount: (function () {
        var n = 0;
        for (var i = 0; i < CHART.length; i++) if (CHART[i].t === 'row') n++;
        return n;
      })(),
      files: FILES.length,
      bedPeak: function (id) { var b = bedById(id); return b ? peakOf(b) : null; },
      expected: function (id) { var b = bedById(id); return b ? expectedRec(b) : null; }
    },
    clock: function (fn) { clockNow = fn; },
    audioOn: function () { return Audio2.isOn(); },
    audioFailed: function () { return Audio2.isFailed(); },
    safe: function () { return CLEAN; },
    applySafe: applySafe,
    monitorAlive: function () { return Monitor.isAlive(); }
  };
} catch (e) {}

})();
