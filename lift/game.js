/* ============================================================
   电梯日志 · lift
   一栋 18 层的旧写字楼，深夜，你要坐电梯下楼。
   纯静态 / 零外部请求 / IIFE / file:// 可直接打开
   ============================================================ */
(function () {
  'use strict';

  var win = (typeof window !== 'undefined' && window) ? window : (typeof globalThis !== 'undefined' ? globalThis : {});
  var doc = win.document || (typeof document !== 'undefined' ? document : null);
  if (!doc) { return; }

  var CLOCK = win.__LIFT_CLOCK__ || null;

  /* ---------------- 六夜 · 正史 ----------------
     canon.js 在 game.js 之前加载。它不在的时候（单独拷出去、或者它自己报错），
     C 就是 null，本篇仍然完整可玩——只是少几行前情。 */
  var C = win.CANON || null;

  /* 第六夜的表：04:44。比第五夜（寻人启事 05:40）还早。这是故意的。 */
  var NIGHT_NOW = '04:44';
  var NIGHT = { post: '20:10', bus: '23:47', ward: '02:00', radio: '03:30', lost: '05:40', lift: '04:44' };

  function cName() { try { return C && C.name ? String(C.name() || '') : ''; } catch (e) { return ''; } }
  function cPrev() { try { return C && C.previous ? C.previous() : null; } catch (e) { return null; } }
  /* 前案的时刻用本篇记的六夜表，不 用 玩 家 机 器 上 的 时 间 */
  function cPrevAt(pre) {
    if (!pre) { return '--:--'; }
    if (pre.id && NIGHT[pre.id]) { return NIGHT[pre.id]; }
    return pre.at || '--:--';
  }
  function cScars() { try { return C && C.scars ? (Number(C.scars()) || 0) : 0; } catch (e) { return 0; } }
  function cDeaths() { try { return C && C.deaths ? (Number(C.deaths()) || 0) : 0; } catch (e) { return 0; } }
  function cItems() { try { return (C && C.items) ? (C.items() || []).length : 0; } catch (e) { return 0; } }
  function cHas(k) { try { return !!(C && C.hasItem && C.hasItem(k)); } catch (e) { return false; } }
  function cDone(kind, code) {
    if (!C || !C.finish) { return null; }
    try { return C.finish('lift', kind, code, { item: 'RECEIPT' }); } catch (e) { return null; }
  }

  /* 玩家输入一律过这里再进 innerHTML */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /* ---------------- 时钟 / 定时器 ---------------- */

  function nowMs() {
    return (CLOCK && CLOCK.now) ? CLOCK.now() : Date.now();
  }
  function rawSet(fn, ms) {
    if (CLOCK && CLOCK.setTimeout) { return CLOCK.setTimeout(fn, ms); }
    return win.setTimeout(fn, ms);
  }
  function rawClear(id) {
    if (CLOCK && CLOCK.clearTimeout) { return CLOCK.clearTimeout(id); }
    return win.clearTimeout(id);
  }
  function rawEvery(fn, ms) {
    if (CLOCK && CLOCK.setInterval) { return CLOCK.setInterval(fn, ms); }
    return win.setInterval(fn, ms);
  }
  function rawEveryClear(id) {
    if (CLOCK && CLOCK.clearInterval) { return CLOCK.clearInterval(id); }
    return win.clearInterval(id);
  }

  var Timers = (function () {
    var seq = 0, live = {};
    function set(fn, ms) {
      var key = 't' + (++seq);
      var h = rawSet(function () { delete live[key]; fn(); }, ms || 0);
      live[key] = { k: 't', h: h };
      return key;
    }
    function every(fn, ms) {
      var key = 'e' + (++seq);
      var h = rawEvery(function () { fn(); }, ms);
      live[key] = { k: 'e', h: h };
      return key;
    }
    function clear(key) {
      var r = live[key];
      if (!r) { return; }
      delete live[key];
      try { if (r.k === 'e') { rawEveryClear(r.h); } else { rawClear(r.h); } } catch (e) { }
    }
    function clearAll() {
      for (var k in live) { clear(k); }
      live = {};
    }
    return { set: set, every: every, clear: clear, clearAll: clearAll };
  })();

  /* 世代号：清档 / 重开时作废所有在途链 */
  var gen = 0;
  function later(ms, fn) {
    var g = gen;
    return Timers.set(function () { if (g !== gen) { return; } fn(); }, ms);
  }
  function ticker(ms, fn) {
    var g = gen;
    return Timers.every(function () { if (g !== gen) { return; } fn(); }, ms);
  }

  /* ---------------- 取节点 ---------------- */

  function $(id) { return doc.getElementById(id); }

  var el = {
    app: $('app'),
    btnSound: $('btnSound'),
    btnSafe: $('btnSafe'),
    btnDoc: $('btnDoc'),
    btnHelp: $('btnHelp'),
    cabin: $('cabin'),
    grain: $('grain'),
    dispSvg: $('dispSvg'),
    dispMode: $('dispMode'),
    dispSub: $('dispSub'),
    arrowBox: $('arrowBox'),
    arrowSvg: $('arrowSvg'),
    hud: $('hud'),
    doorFrame: $('doorFrame'),
    doorL: $('doorL'),
    doorR: $('doorR'),
    mirror: $('mirror'),
    mirrorPanel: $('mirrorPanel'),
    mirrorHint: $('mirrorHint'),
    ghost: $('ghost'),
    sceneBox: $('sceneBox'),
    sceneText: $('sceneText'),
    lintel: $('lintelText'),
    panel: $('panel'),
    panelNote: $('panelNote'),
    btnDoor: $('btnDoor'),
    btnDoorLabel: $('btnDoorLabel'),
    printLed: $('printLed'),
    receipt: $('receipt'),
    receiptHead: $('receiptHead'),
    receiptLines: $('receiptLines'),
    lineCount: $('lineCount'),
    gate: $('gate'),
    gateBody: $('gateBody'),
    gateStamp: $('gateStamp'),
    gateFoot: $('gateFoot'),
    nameInput: $('nameInput'),
    btnEnter: $('btnEnter'),
    overlay: $('overlay'),
    ovKicker: $('ovKicker'),
    ovTitle: $('ovTitle'),
    ovBody: $('ovBody'),
    ovClose: $('ovClose'),
    ovNote: $('ovNote'),
    debug: $('debug'),
    dbgState: $('dbgState'),
    dbgBtns: $('dbgBtns'),
    dbgClose: $('dbgClose')
  };

  /* ---------------- 环境事实 ---------------- */

  var ENV = (function () {
    var d = new Date();
    var vw = (win.innerWidth || 1024);
    var lang = (win.navigator && win.navigator.language) || 'zh-CN';
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return {
      hh: p2(d.getHours()) + ':' + p2(d.getMinutes()),
      hhmmss: p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()),
      date: d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()),
      mmdd: p2(d.getMonth() + 1) + '-' + p2(d.getDate()),
      width: vw,
      narrow: vw < 520,
      lang: lang,
      zh: /^zh/i.test(lang)
    };
  })();

  var reduceMotion = false;
  try {
    if (win.matchMedia) {
      reduceMotion = !!win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch (e) { reduceMotion = false; }

  /* ---------------- 楼层档案 ---------------- */

  var FLOOR_ORDER = [18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 'B1'];

  var F = {
    18: {
      name: '十八层 · 设计 部',
      scene: '现在 是 {NOW}。走 廊 里 一 半 的 灯 关 了，剩 下 的 几 盏 把 地 毯 照 成 一 条 一 条。消 防 门 上 挂 着 一 张 A4：「装 修 期 间 请 走 东 侧 楼 梯」，日 期 写 的 是 去 年。你 的 工 位 在 靠 窗 第 三 排，显 示 器 还 亮 着，屏 保 是 一 张 海 景，浪 打 在 石 头 上，没 有 声 音。',
      log: '18F · 门 开 · 走 廊 灯 3/6',
      detail: '走 廊 灯 应 为 6 盏，实 测 3 盏。东 侧 楼 梯 自 二〇 一 九 年 封 闭，未 恢 复。你 的 工 位 显 示 器 上 班 时 是 关 的。'
    },
    17: {
      name: '十七层 · 会 议 区',
      scene: '一 间 会 议 室 的 门 没 关。白 板 上 写 着「下 周 三 复 盘」，下 面 的 日 期 已 经 擦 掉 了，只 剩 一 层 灰。地 毯 上 有 一 个 烟 头，掐 灭 的 痕 迹 是 新 的，滤 嘴 上 有 牙 印。',
      log: '17F · 烟 头 1 · 未 清',
      detail: '本 层 禁 烟。烟 头 距 离 门 口 四 步，正 对 着 会 议 室 里 唯 一 一 把 面 朝 门 的 椅 子。'
    },
    16: {
      name: '十六层 · 茶 水 间',
      scene: '茶 水 间 的 灯 亮 着。饮 水 机 在 加 热，咕 噜 一 声，然 后 停 了 很 久。台 面 上 三 个 杯 子，一 个 还 有 温 度，杯 壁 上 没 有 口 红 印，也 没 有 茶 渍——像 是 刚 洗 过，又 倒 满 了 热 水。',
      log: '16F · 饮水机 加 热 · 杯 3',
      detail: '饮 水 机 的 加 热 灯 是 红 的，但 出 水 口 是 干 的。三 个 杯 子 都 没 有 底 托。'
    },
    15: {
      name: '十五层 · 财 务',
      scene: '财 务 的 门 上 贴 着 封 条。封 条 的 日 期 栏 空 着，印 章 只 盖 了 一 半。门 缝 里 透 出 打 印 机 的 声 音，一 直 在 打，没 有 停，纸 却 没 有 从 门 下 面 出 来。',
      log: '15F · 打印机 运 转 中 · 无 出 纸',
      detail: '封 条 编 号 连 续 缺 了 一 张。打 印 机 的 声 音 是 每 分 钟 十 二 次，和 本 楼 电 梯 的 开 门 次 数 一 致。'
    },
    14: {
      name: '十四层 · 标 注 为 13F',
      scene: '这 一 层 的 楼 层 牌 是 13F。你 记 得 十 四 层 在 十 三 层 上 面，可 是 走 廊 尽 头 的 窗 外 是 对 面 楼 的 十 三 层 高 度。窗 台 上 放 着 一 盆 绿 萝，叶 子 朝 里 长。',
      log: '14F · 楼层 牌 13F · 已 报 修',
      detail: '报 修 单 三 年 前 就 提 了，回 复 是「待 统 一 更 换」。十 四 层 的 门 牌 是 唯 一 一 块 用 螺 丝 固 定 的。'
    },
    13: {
      name: '十三层 · 样 品 间',
      scene: '楼 道 里 堆 着 纸 箱，胶 带 上 印 着「样 品 · 勿 压」。箱 子 上 的 快 递 单 被 撕 走 了，只 剩 一 圈 胶。角 落 里 有 一 只 拖 把，布 条 是 干 的，桶 里 也 没 有 水。',
      log: '13F · 纸箱 4 · 无 单',
      detail: '四 个 纸 箱 的 重 量 不 一 样：三 个 是 空 的，第 四 个 里 面 有 东 西 在 晃，声 音 像 一 叠 纸。'
    },
    12: {
      name: '十二层 · 空 置',
      scene: '整 层 黑 着。应 急 灯 每 隔 十 秒 闪 一 下，照 出 地 上 一 道 水 渍，从 洗 手 间 一 直 到 电 梯 门 口。水 是 新 的，边 缘 还 在 往 外 渗，可 这 一 层 已 经 停 水 两 年 了。',
      log: '12F · 地 面 积 水 · 未 清',
      detail: '水 渍 的 宽 度 是 一 双 鞋 的 宽 度。尽 头 在 电 梯 门 槛 外 一 寸，没 有 进 轿 厢。'
    },
    11: {
      name: '十一层 · 行 政',
      scene: '门 一 开 就 听 见 打 卡 机 在 响：「谢 谢」。屏 幕 上 是 你 的 工 号，下 面 一 行 小 字：「离 场 未 记 录」。你 下 午 六 点 的 时 候 已 经 打 过 一 次 卡。',
      log: '11F · 打卡 记录 +1 · 离 场 未 记 录',
      detail: '打 卡 机 的 时 钟 比 你 的 手 表 快 四 分 钟。记 录 里 这 一 条 的 工 号 是 你 的，姓 名 栏 是 空 的。'
    },
    10: {
      name: '十层 · 会 议 室',
      scene: '会 议 室 里 有 人 在 说 话，隔 着 玻 璃 听 不 清，只 能 看 见 嘴 在 动。你 数 了 一 下 椅 子 上 的 人：四 个。桌 上 摆 着 五 杯 水，其 中 一 杯 冒 着 热 气，坐 的 位 子 空 着。',
      log: '10F · 会议 室 4 人 5 杯',
      detail: '门 上 的 会 议 牌 写 着「复 盘 · 全 员」。五 把 椅 子，五 杯 水，四 个 人。没 有 人 转 头。'
    },
    9: {
      name: '九层 · 仓 库',
      scene: '这 层 是 仓 库，门 开 着 一 半。里 面 的 货 架 上 贴 着 编 号，从 A01 排 到 A18，没 有 A19。最 里 面 的 那 排 货 架 上 放 着 一 只 纸 袋，袋 口 折 了 三 折。',
      log: '9F · 货架 A01–A18',
      detail: '货 架 编 号 跳 过 了 A19。纸 袋 上 的 字 被 涂 掉 了，只 剩 一 个 手 写 的 数 字「4」。'
    },
    8: {
      name: '八层 · 员 工 区',
      scene: '走 廊 尽 头 挂 着 一 面 镜 子，是 给 员 工 整 理 仪 容 用 的。镜 子 里 的 走 廊 比 现 在 亮，灯 是 全 亮 的。你 站 在 门 里，镜 子 里 的 门 口 没 有 人。',
      log: '8F · 镜 面 反 光 异 常',
      detail: '镜 子 的 高 度 是 一 米 六，下 沿 离 地 四 十 公 分。镜 面 上 没 有 灰，周 围 的 墙 上 有。'
    },
    7: {
      name: '七层 · 保 洁 间',
      scene: '保 洁 间 的 门 开 着。里 面 的 灯 是 感 应 的，你 没 动，它 亮 了。水 池 边 放 着 一 双 橡 胶 手 套，手 指 的 部 分 还 是 湿 的，指 尖 朝 上，像 刚 脱 下 来。',
      log: '7F · 保洁 间 灯 亮 · 无 人',
      detail: '感 应 器 的 角 度 朝 着 走 廊，不 朝 门 里。手 套 是 大 号，本 楼 保 洁 员 用 中 号。'
    },
    6: {
      name: '六层 · 装 修',
      scene: '楼 层 牌 被 拆 了，只 剩 四 个 螺 丝 孔。墙 上 有 一 张 手 写 的 纸：「六 层 装 修，请 勿 停 留」，字 迹 是 铅 笔 的，已 经 发 灰。门 里 面 没 有 装 修 的 声 音，也 没 有 灰。',
      log: '6F · 楼层 牌 缺 失 · 告 示 在',
      detail: '螺 丝 孔 里 没 有 锈。告 示 的 四 个 角 都 是 完 好 的，没 有 被 风 掀 过 的 痕 迹。'
    },
    5: {
      name: '五层 · 市 场 部',
      scene: '这 一 层 的 走 廊 只 有 一 盏 灯，在 最 远 的 那 头。灯 下 有 一 把 椅 子，椅 面 上 放 着 一 件 外 套，是 你 们 部 门 去 年 发 的 那 款，左 胸 口 有 一 个 小 标。',
      log: '5F · 椅子 上 有 外 套 · 1 件',
      detail: '外 套 的 尺 码 是 你 的 尺 码。口 袋 里 有 一 张 打 卡 单，日 期 是 今 天，离 场 时 间 空 着。'
    },
    4: {
      name: '四层 · 空 置（门 开 一 半）',
      scene: '四 层 的 门 只 开 了 一 半 就 停 住。走 廊 里 没 有 灯，只 有 安 全 出 口 的 绿 字 亮 着。地 上 有 一 排 脚 印，从 电 梯 门 口 往 里 走，没 有 回 来 的。',
      log: '4F · 门 开 半 扇 · 无 人 按',
      detail: '这 一 层 的 召 唤 按 钮 是 断 的，从 来 没 接 过 线。脚 印 是 单 向 的，深 浅 一 致。'
    },
    3: {
      name: '三层 · 餐 厅',
      scene: '三 层 是 餐 厅，已 经 收 摊。桌 椅 倒 扣 在 桌 面 上，保 鲜 膜 还 没 拆。收 银 台 的 抽 屉 开 着，里 面 有 一 张 手 写 的 便 条：「明 天 不 开 门」。',
      log: '3F · 餐厅 已 收 · 便 条 1 张',
      detail: '便 条 的 字 是 后 厨 的 人 写 的，他 上 个 月 辞 职 了。保 鲜 膜 下 面 的 菜 还 是 热 的。'
    },
    2: {
      name: '二层 · 夹 层',
      scene: '二 层 的 门 开 着，外 面 是 大 堂 的 上 半 层。你 能 看 见 前 台 的 台 灯 亮 着，没 有 人。电 梯 到 站 的 提 示 音 没 有 响——你 是 看 见 门 开 了，才 知 道 到 了。',
      log: '2F · 到站 提示 无 声',
      detail: '到 站 提 示 音 的 线 在 今 年 三 月 换 过，换 的 人 在 验 收 单 上 签 了 字。这 一 次 没 有 响。'
    },
    1: {
      name: '一层 · 大 堂',
      scene: '大 堂。前 台 的 台 灯 亮 着。登 记 簿 摊 在 台 面 上，最 后 一 行 是 你 的 名 字，时 间 是 23:47。玻 璃 大 门 锁 着，钥 匙 挂 在 前 台 里 面。楼 梯 间 的 门 在 左 边，门 上 的「出 口」灯 没 亮。',
      log: '1F · 大堂 · 大门 上锁 · 钥匙 在 前台',
      detail: '大 门 是 从 外 面 锁 的，钥 匙 却 在 里 面。楼 梯 间 的 门 推 得 开。'
    },
    B1: {
      name: '负一层 · 泵 房',
      scene: '负 一 层。门 开 的 时 候 有 风，是 往 里 吸 的。这 里 是 泵 房 和 配 电 间，地 面 是 水 泥 的。墙 上 的 管 道 包 着 旧 保 温 棉，一 处 一 处 用 胶 带 缠 过。尽 头 的 防 火 门 上 写 着「非 工 作 人 员 禁 止 入 内」。',
      log: 'B1 · 泵 房 · 门 开 · 通 风 在 转',
      detail: '这 栋 楼 的 图 纸 上 没 有 负 一 层。配 电 间 的 门 上 有 一 个 手 写 的「19」。'
    }
  };

  /* ---------------- 结局 ---------------- */

  /* 六 个 结 局。
     kind  s 活 着 出 去 / d 死 了 / t 真 相
     死 亡 结 局 的 最 后 一 段 一 定 有 一 句 明 确 的 收 束，不 含 糊。 */
  var ENDINGS = {
    stair: {
      kind: 's',
      title: '走 楼 梯',
      kicker: '结 局 · 存 活 A',
      paras: [
        '楼 梯 间 的 门 后 面 是 水 泥 台 阶，每 半 层 一 盏 声 控 灯。你 拍 了 一 下 手，灯 没 有 亮，可 是 台 阶 是 看 得 见 的。',
        '你 往 上 走。十 八 层 的 楼 梯 间 只 有 一 段，走 完 是 十 七 层，再 走 完 还 是 十 七 层。墙 上 的 楼 层 喷 漆 从 18 变 成 17，再 变 成 17，再 变 成 16。',
        '你 数 着 自 己 走 了 多 少 段，数 到 十 八 的 时 候，前 面 有 一 扇 门，门 上 的 出 口 灯 亮 着。门 外 是 大 堂，前 台 的 台 灯 亮 着。',
        '登 记 簿 上 多 了 一 行，字 是 你 的：'
      ],
      log: '{NAME} 走 楼 梯 · 已 离 场'
    },
    basement: {
      kind: 's',
      title: '等 到 接 班',
      kicker: '结 局 · 存 活 B',
      paras: [
        '防 火 门 后 面 是 泵 房。两 台 水 泵 一 台 在 转，声 音 很 稳。地 面 有 一 圈 排 水 沟，沟 里 的 水 没 有 流 动。',
        '你 回 头 的 时 候，电 梯 的 门 已 经 关 了。按 钮 按 下 去 是 空 的，没 有 那 一 声 咔 哒。墙 上 的 管 道 在 你 头 顶 拐 了 一 个 弯，往 上，一 直 往 上。',
        '泵 房 里 有 一 把 折 叠 椅。你 坐 下 来 等。通 风 在 转。楼 上 有 电 梯 到 站 的 声 音，很 轻，一 次，然 后 又 一 次。',
        '接 班 的 人 来 了。他 穿 着 大 衣，手 里 拎 一 个 保 温 杯。他 看 见 你，说：你 怎 么 在 这 儿。',
        '你 跟 他 上 去 了。门 是 他 开 的。外 面 还 没 有 亮。',
        '打 卡 单 留 在 椅 子 上。姓 名 栏 是 你 的。离 场 时 间 那 一 栏 是 空 白 的，笔 在 旁 边，没 有 人 拿。'
      ],
      log: '{NAME} 泵 房 · 等 到 接 班 · 离 场 未 记'
    },
    nineteen: {
      kind: 't',
      title: '十 九 层',
      kicker: '结 局 · 真 相',
      paras: [
        '那 一 行 的 字 是 你 的。你 指 出 来 的 时 候，门 开 了，开 得 很 慢，像 有 人 在 里 面 拉。',
        '走 廊 很 长。比 十 八 层 的 长。靠 墙 坐 着 一 排 人，都 是 小 孩，都 低 着 头。脚 都 没 有 落 在 地 上。',
        '有 一 个 抬 头 看 你。',
        '你 认 得 他。他 是 你。',
        '你 退 回 电 梯，按 了 一 楼。门 关 得 很 慢。门 关 上 之 前，那 一 排 还 在。',
        '十 九 层 是 还 没 出 生 的 人 排 队 的 地 方。你 从 那 儿 上 来 过。现 在 要 还。',
        '小 票 的 纸 尾 上 打 了 六 个 方 框。前 五 个 里 都 有 东 西 了。第 六 个 空 着，等 这 一 张。'
      ],
      log: '{NAME} 已 在 十 九 层 签 字'
    },
    freefall: {
      kind: 'd',
      title: '不 存 在 的 那 一 格',
      kicker: '结 局 · 死 亡 A',
      dead: true,
      paras: [
        '你 按 了 面 板 上 不 存 在 的 那 一 格。指 尖 陷 下 去 一 点，有 一 声 很 轻 的 咔 哒，像 按 到 了 一 个 本 来 就 在 那 里 的 东 西。',
        '电 梯 开 始 下 降。十 九 个 楼 层 的 数 字 一 路 往 下：18、17、16、15……7、6、5、4、3、2、1、B1。到 了 B1 也 没 有 停。',
        '数 字 掉 得 越 来 越 快，后 面 的 不 再 是 数 字 了。显 示 屏 最 后 停 在「——」。',
        '门 开 了。走 廊 的 灯 亮 着，一 盏 一 盏，全 亮。',
        '你 的 身 体 还 在 十 八 层 的 电 梯 里，只 是 不 再 跟 着 动 了。',
        '门 开 着。你 没 有 出 去。'
      ],
      log: '{NAME} · 按 下 不 存 在 的 楼 层 · 未 离 场'
    },
    shaft: {
      kind: 'd',
      title: '井 道',
      kicker: '结 局 · 死 亡 B',
      dead: true,
      paras: [
        '你 把 两 只 手 塞 进 门 缝，往 两 边 掰。门 让 开 了 一 点，又 让 开 了 一 点。',
        '井 道 里 有 一 根 钢 缆 在 动，很 慢，一 节 一 节 往 上 走。你 伸 手 去 够。',
        '脚 下 踩 空 的 时 候，你 抬 起 头。',
        '十 八 层 的 按 钮 还 亮 着。从 下 面 往 上 看，那 一 点 红 很 小，一 直 亮 着。',
        '这 是 你 最 后 看 见 的 东 西。'
      ],
      log: '{NAME} · 掰 门 · 井 道 · 未 离 场'
    },
    checkin: {
      kind: 'd',
      title: '补 登',
      kicker: '结 局 · 死 亡 C',
      dead: true,
      paras: [
        '你 回 到 前 台 补 登。登 记 簿 摊 在 台 面 上，笔 压 在 上 面，笔 尖 朝 着 门 口。',
        '「离 场 时 间」那 一 栏，你 填 了 现 在。04:44。',
        '填 完 你 才 看 见 上 面 那 一 栏。「入 场 时 间」：十 九 年 前，同 一 个 日 子，同 一 个 时 刻。',
        '值 班 的 人 抬 起 头 说：这 个 不 是 笔 误。',
        '你 在 前 台 的 椅 子 上 坐 下 了。椅 子 是 木 头 的，靠 背 有 一 道 裂。',
        '你 就 一 直 坐 着。'
      ],
      log: '{NAME} 补 登 · 入 场 十 九 年 前 · 已 收 档'
    }
  };

  /* 结局代号 → 类别（自测与结束卡都用这一份，别处不许另写一份） */
  function endingsOfKind(k) {
    var out = [];
    for (var id in ENDINGS) { if (ENDINGS[id].kind === k) { out.push(id); } }
    return out;
  }
  function endingCount() { return Object.keys(ENDINGS).length; }

  /* ---------------- 长文档：检验记录（≥30 行） ---------------- */

  var DOC_ROWS = [
    ['2016-04-11', '安 装 验 收', '合 格', '赵 广 年'],
    ['2016-10-08', '半 年 检', '合 格', '赵 广 年'],
    ['2017-04-19', '限 速 器 试 验', '合 格', '赵 广 年'],
    ['2017-10-23', '半 年 检', '合 格', '孙 德 海'],
    ['2018-04-07', '制 动 器 调 整', '合 格', '孙 德 海'],
    ['2018-11-02', '半 年 检', '合 格', '孙 德 海'],
    ['2019-03-04', '东 侧 楼 梯 封 闭', '已 报 备', '孙 德 海'],
    ['2019-05-16', '半 年 检', '合 格', '孙 德 海'],
    ['2019-11-28', '门 锁 触 点 更 换', '合 格', '孙 德 海'],
    ['2020-06-09', '半 年 检', '合 格', '李 振'],
    ['2020-12-14', '曳 引 钢 丝 探 伤', '合 格', '李 振'],
    ['2021-05-21', '半 年 检', '合 格', '李 振'],
    ['2021-08-30', '4F 召 唤 按 钮 断 线', '未 修 复', '李 振'],
    ['2021-11-11', '半 年 检', '合 格', '李 振'],
    ['2022-04-02', '轿 厢 照 明 更 换', '合 格', '周 明 亮'],
    ['2022-06-18', '半 年 检', '合 格', '周 明 亮'],
    ['2022-09-27', '楼 层 显 示 器 闪 断', '已 调 整', '周 明 亮'],
    ['2022-12-05', '半 年 检', '合 格', '周 明 亮'],
    ['2023-03-19', '到 站 提 示 音 线 路 更 换', '合 格', '周 明 亮'],
    ['2023-05-30', '半 年 检', '合 格', '周 明 亮'],
    ['2023-08-14', '14F 门 牌 错 标 报 修', '待 处 理', '周 明 亮'],
    ['2023-11-27', '半 年 检', '合 格', '陈 立'],
    ['2024-02-06', '平 层 精 度 偏 差 8mm', '已 调 整', '陈 立'],
    ['2024-04-17', '半 年 检', '合 格', '陈 立'],
    ['2024-07-03', '门 机 皮 带 更 换', '合 格', '陈 立'],
    ['2024-10-29', '半 年 检', '合 格', '陈 立'],
    ['2025-01-15', '镜 面 钢 板 更 换（轿 厢 内）', '合 格', '陈 立'],
    ['2025-03-08', '19F 停 靠 记 录 · 未 接 通', '存 疑', '陈 立'],
    ['2025-04-22', '半 年 检', '合 格', '陈 立'],
    ['2025-06-11', '门 刀 间 隙 偏 大', '已 调 整', '陈 立'],
    ['2025-08-26', '半 年 检', '合 格', '陈 立'],
    ['2025-10-30', '轿 厢 内 镜 面 出 现 雾 斑', '未 处 理', '陈 立'],
    ['2025-12-02', '年 检', '合 格', '陈 立']
  ];

  /* ---------------- 状态 ---------------- */

  var KEY = 'h5_lift_v1';
  var S = {
    started: false,
    name: '',
    sound: false,
    safe: false,
    act: 0,             // 0 未开始 / 1 下行 / 2 第四层 / 3 十九层 / 4 结局
    current: 18,
    queue: [],
    pressed: [],
    stops: 0,
    moving: false,
    doorOpen: false,
    awaitChoice: false,
    forced: false,
    markedHand: false,
    firstClose: false,
    ghostPresses: 0,
    panelDead: false,
    displayLocked: false,
    act2: null,
    mirrorOn: false,
    logs: [],
    printed: 0,
    lastTsMs: 0,
    logSeq: 0,
    wrongPicks: 0,
    candCorrect: '',
    ending: null,
    endings: {},
    act2Events: [],
    startHHMM: ENV.hh,
    startedAt: 0
  };

  /* ---------------- 小工具 ---------------- */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function pad3(n) { n = String(n); while (n.length < 3) { n = '0' + n; } return n; }

  function tsOf(ms, anom) {
    var d = new Date(ms);
    var hh = pad2(d.getHours()), mi = pad2(d.getMinutes()), ss = d.getSeconds();
    if (anom) { return hh + ':' + mi + ':' + String(ss % 10); }
    return hh + ':' + mi + ':' + pad2(ss);
  }

  function floorLabel(f) { return String(f) === 'B1' ? 'B1' : (String(f) + 'F'); }

  function hud(t) {
    if (el.hud) {
      el.hud.textContent = t;
      /* 无障碍：这里的每一句都可能是唯一的提示 */
      if (el.hud.setAttribute) { el.hud.setAttribute('aria-live', 'polite'); }
    }
  }

  function mk(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) { n.className = cls; }
    if (text != null) { n.textContent = text; }
    return n;
  }

  /* 名字是玩家自己填的。热敏打印机的字距比正文宽，所以纸面上是一字一顿的
     "陈 默"；登记簿上写的是 "陈默"。这一点在第三幕有用。 */
  function nameOn() { return S.name || '乘 客'; }
  function spaced(s) {
    return String(s == null ? '' : s)
      .replace(/([\u4e00-\u9fa5A-Za-z0-9])(?=[\u4e00-\u9fa5A-Za-z0-9])/g, '$1 ');
  }
  function namePrinted() { return spaced(S.name || '乘 客'); }

  function sceneFor(f) {
    var d = F[f] || F[18];
    return d.scene.replace(/\{NOW\}/g, S.startHHMM);
  }

  /* ---------------- 七段数码管 ---------------- */

  var SEGMAP = {
    '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
    '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
    'B': 'cdefg', '-': 'g', ' ': ''
  };

  function segGeom(w, h, t) {
    var ym = h / 2;
    function H(xl, xr, y) {
      return [[xl, y], [xl + t / 2, y - t / 2], [xr - t / 2, y - t / 2],
        [xr, y], [xr - t / 2, y + t / 2], [xl + t / 2, y + t / 2]];
    }
    function V(x, yt, yb) {
      return [[x, yt], [x + t / 2, yt + t / 2], [x + t / 2, yb - t / 2],
        [x, yb], [x - t / 2, yb - t / 2], [x - t / 2, yt + t / 2]];
    }
    return {
      a: H(t, w - t, t / 2),
      g: H(t, w - t, ym),
      d: H(t, w - t, h - t / 2),
      f: V(t / 2, t, ym),
      b: V(w - t / 2, t, ym),
      e: V(t / 2, ym, h - t),
      c: V(w - t / 2, ym, h - t)
    };
  }

  function segCount(ch) {
    var m = SEGMAP[String(ch).toUpperCase()];
    return m ? m.length : 0;
  }

  function segChar(ch, x, y, w, h, onCls) {
    var up = String(ch).toUpperCase();
    var lit = SEGMAP[up];
    if (lit == null) { lit = ''; }
    var g = segGeom(w, h, Math.max(1.6, h * 0.16));
    var out = ['<g transform="translate(' + x + ',' + y + ')">'];
    var order = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    for (var i = 0; i < order.length; i++) {
      var k = order[i];
      var pts = g[k].map(function (p) { return (Math.round(p[0] * 10) / 10) + ',' + (Math.round(p[1] * 10) / 10); }).join(' ');
      var on = lit.indexOf(k) >= 0;
      out.push('<polygon points="' + pts + '" fill="' + (on ? '#ff3b30' : '#2c1310') + '"' +
        (on ? ' class="' + (onCls || 'seg-on') + '"' : ' opacity="0.55"') + '/>');
    }
    out.push('</g>');
    return out.join('');
  }

  function paintDisplay(main, small) {
    if (!el.dispSvg) { return; }
    var s = String(main == null ? '' : main);
    var sm = small == null ? '' : String(small);
    var parts = [];
    parts.push('<defs><filter id="segGlow" x="-60%" y="-60%" width="220%" height="220%">' +
      '<feGaussianBlur stdDeviation="1.5" result="b"/><feMerge><feMergeNode in="b"/>' +
      '<feMergeNode in="SourceGraphic"/></feMerge></filter></defs>');
    /* 主楼层：两位，靠左 */
    for (var i = 0; i < s.length; i++) {
      parts.push(segChar(s.charAt(i), 4 + i * 33, 3, 27, 56));
    }
    /* 小字：三位，靠右（停留倒计时） */
    if (sm) {
      var off = 120 - (sm.length * 16) - 3;
      for (var j = 0; j < sm.length; j++) {
        parts.push(segChar(sm.charAt(j), off + j * 16, 26, 13, 30));
      }
    }
    parts.push('<rect x="3" y="2" width="114" height="58" fill="none" stroke="rgba(255,59,48,.10)" stroke-width="1"/>');
    el.dispSvg.innerHTML = parts.join('');
  }

  /* ---------------- 操纵盘 ---------------- */

  var panelBtns = [];

  function renderPanel(floors) {
    if (!el.panel) { return; }
    el.panel.innerHTML = '';
    panelBtns = [];
    for (var i = 0; i < floors.length; i++) {
      var f = floors[i];
      var b = mk('button', 'pbtn' + (String(f) === 'B1' ? ' ghost' : ''));
      b.type = 'button';
      b.setAttribute('data-f', String(f));
      b.setAttribute('aria-label', floorLabel(f));
      var num = mk('span', 'pn', String(f) === 'B1' ? 'B1' : String(f));
      var ring = mk('span', 'ring');
      b.appendChild(ring);
      b.appendChild(num);
      (function (fl, node) {
        node.addEventListener('click', function () { onPanelPress(fl); });
      })(f, b);
      el.panel.appendChild(b);
      panelBtns.push({ f: f, node: b, num: num, ring: ring });
    }
  }

  function btnFor(f) {
    for (var i = 0; i < panelBtns.length; i++) {
      if (String(panelBtns[i].f) === String(f)) { return panelBtns[i]; }
    }
    return null;
  }

  function setLit(f, on) {
    var b = btnFor(f);
    if (!b) { return; }
    if (on) { b.node.classList.add('lit'); }
    else { b.node.classList.remove('lit'); }
  }

  function clearLitAll() {
    for (var i = 0; i < panelBtns.length; i++) {
      panelBtns[i].node.classList.remove('lit');
      panelBtns[i].node.classList.remove('arrived');
    }
  }

  function markArrived(f) {
    var b = btnFor(f);
    if (!b) { return; }
    b.node.classList.add('arrived');
    later(1600, function () { b.node.classList.remove('arrived'); });
  }

  function panelDead(on) {
    S.panelDead = !!on;
    for (var i = 0; i < panelBtns.length; i++) {
      var n = panelBtns[i].node;
      if (on) { n.classList.add('dim'); n.disabled = true; }
      else { n.classList.remove('dim'); n.disabled = false; }
    }
    if (el.btnDoor) { el.btnDoor.disabled = !!on; }
  }

  /* ---------------- 仪表 ---------------- */

  function setArrow(dir) {
    if (!el.arrowBox) { return; }
    el.arrowBox.classList.remove('on', 'up', 'down');
    if (dir > 0) { el.arrowBox.classList.add('on', 'up'); }
    else if (dir < 0) { el.arrowBox.classList.add('on', 'down'); }
  }

  function setFloor(f) {
    if (S.displayLocked) { return; }
    S.current = f;
    paintDisplay(String(f) === 'B1' ? 'B1' : String(f), '');
    if (el.dispMode) { el.dispMode.textContent = '楼层'; }
    if (el.dispSub) { el.dispSub.textContent = S.moving ? '运行' : '停止'; }
  }

  /* ---------------- 音效 ---------------- */

  var Sound = (function () {
    var ctx = null, master = null, humA = null, humB = null, humGain = null, filt = null;

    function ensure() {
      if (ctx) { return ctx; }
      var AC = win.AudioContext || win.webkitAudioContext;
      if (!AC) { return null; }
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      } catch (e) {
        ctx = null;
      }
      return ctx;
    }

    function ding() {
      if (!S.sound) { return; }
      var c = ensure();
      if (!c) { return; }
      try {
        var t = c.currentTime;
        var pair = [[880, 0.16], [1320, 0.09]];
        for (var i = 0; i < pair.length; i++) {
          var o = c.createOscillator(), g = c.createGain();
          o.type = 'sine';
          o.frequency.value = pair[i][0];
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(pair[i][1], t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0006, t + 0.85);
          o.connect(g); g.connect(master);
          o.start(t); o.stop(t + 0.95);
        }
      } catch (e) { }
    }

    function relay() {
      if (!S.sound) { return; }
      var c = ensure();
      if (!c) { return; }
      try {
        var n = Math.floor(c.sampleRate * 0.045);
        var buf = c.createBuffer(1, n, c.sampleRate);
        var data = buf.getChannelData(0);
        for (var i = 0; i < n; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 5);
        }
        var src = c.createBufferSource();
        src.buffer = buf;
        var hp = c.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1400;
        var g = c.createGain();
        g.gain.value = 0.22;
        src.connect(hp); hp.connect(g); g.connect(master);
        src.start(c.currentTime);
      } catch (e) { }
    }

    function humOn() {
      if (!S.sound) { return; }
      var c = ensure();
      if (!c || humA) { return; }
      try {
        filt = c.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 320;
        humGain = c.createGain();
        humGain.gain.setValueAtTime(0.0001, c.currentTime);
        humGain.gain.linearRampToValueAtTime(0.07, c.currentTime + 0.35);
        humA = c.createOscillator();
        humA.type = 'sawtooth';
        humA.frequency.value = 52;
        humB = c.createOscillator();
        humB.type = 'sawtooth';
        humB.frequency.value = 78.5;
        humA.connect(filt); humB.connect(filt);
        filt.connect(humGain); humGain.connect(master);
        humA.start(); humB.start();
      } catch (e) { humA = null; }
    }

    function humOff() {
      if (!humA || !ctx) { return; }
      try {
        humGain.gain.cancelScheduledValues(ctx.currentTime);
        humGain.gain.setValueAtTime(humGain.gain.value, ctx.currentTime);
        humGain.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
        humA.stop(ctx.currentTime + 0.3);
        humB.stop(ctx.currentTime + 0.3);
      } catch (e) { }
      humA = null; humB = null; humGain = null; filt = null;
    }

    return { ding: ding, relay: relay, humOn: humOn, humOff: humOff };
  })();

  /* ---------------- 小票打印 ---------------- */

  var pumpId = null;

  function pushLog(msg, opts) {
    opts = opts || {};
    var ms = Math.max(nowMs(), S.lastTsMs + 1);
    S.lastTsMs = ms;
    var L = {
      id: 'L' + (++S.logSeq),
      ms: ms,
      ts: tsOf(ms, !!opts.anom),
      anom: !!opts.anom,
      hand: !!opts.hand,
      tag: opts.tag || '记录',
      msg: msg,
      kind: opts.kind || 'info',
      floor: opts.floor == null ? '' : opts.floor,
      cls: opts.cls || '',
      cand: !!opts.cand,
      crit: opts.crit || null,
      correct: !!opts.correct
    };
    S.logs.push(L);
    schedulePump(40);
    return L;
  }

  function schedulePump(delay) {
    if (pumpId) { return; }
    pumpId = later(delay == null ? 300 : delay, function () {
      pumpId = null;
      doPump();
    });
  }

  function doPump() {
    if (S.printed >= S.logs.length) { stopLed(); return; }
    var L = S.logs[S.printed++];
    renderLine(L);
    ledOn();
    schedulePump(S.act === 2 ? 620 : 300);
  }

  function ledOn() {
    if (el.printLed) { el.printLed.classList.add('on'); }
    var slot = doc.querySelector && doc.querySelector('.slot');
    if (slot) { slot.classList.add('printing'); }
  }

  function stopLed() {
    if (el.printLed) { el.printLed.classList.remove('on'); }
    var slot = doc.querySelector && doc.querySelector('.slot');
    if (slot) { slot.classList.remove('printing'); }
  }

  function renderLine(L) {
    if (!el.receiptLines) { return; }
    var cls = 'logline';
    if (L.hand) { cls += ' hand'; }
    if (L.anom) { cls += ' anomts'; }
    if (L.cand) { cls += ' pick'; }
    if (L.cls) { cls += ' ' + L.cls; }
    var n = mk('div', cls);
    var ts = mk('span', 'ts', '[' + L.ts + ']');
    var tag = mk('span', 'tag', '[' + L.tag + ']');
    var msg = mk('span', 'msg', L.msg);
    n.appendChild(ts);
    n.appendChild(tag);
    n.appendChild(msg);
    n.addEventListener('click', function () { onLineClick(L, n); });
    L.el = n;
    el.receiptLines.appendChild(n);
    scrollReceipt();
    if (el.lineCount) { el.lineCount.textContent = S.logs.length + ' 行'; }
  }

  function scrollReceipt() {
    if (!el.receipt) { return; }
    try {
      if (typeof el.receipt.scrollHeight === 'number' && el.receipt.scrollHeight > 0) {
        el.receipt.scrollTop = el.receipt.scrollHeight;
      }
    } catch (e) { }
  }

  function flushPrinter() {
    if (pumpId) { Timers.clear(pumpId); pumpId = null; }
    while (S.printed < S.logs.length) {
      var L = S.logs[S.printed++];
      renderLine(L);
    }
    stopLed();
  }

  function rebuildReceipt() {
    if (!el.receiptLines) { return; }
    el.receiptLines.innerHTML = '';
    for (var i = 0; i < S.logs.length; i++) {
      S.logs[i].ts = tsOf(S.logs[i].ms, S.logs[i].anom);
      renderLine(S.logs[i]);
    }
    S.printed = S.logs.length;
    if (el.lineCount) { el.lineCount.textContent = S.logs.length + ' 行'; }
  }

  function renderReceiptHead() {
    if (!el.receiptHead) { return; }
    var rows = [
      ['设备', 'LT-18-04'],
      ['楼 宇', '恒 安 大 厦 · B 座'],
      ['日 期', ENV.date],
      ['值 班 员', esc(S.name || '—')],
      ['起 始', S.started ? tsOf(S.startedAt, false) : ENV.hhmmss]
    ];
    /* 前 案：登 记 簿 上 多 出 来 的 那 一 行（来 自 全 局 主 线 存 档） */
    var pre = cPrev();
    if (pre && pre.name) {
      rows.push(['前 案', esc(spaced(pre.name)) + ' · ' + esc(cPrevAt(pre)) + ' · 未 结。来 员 未 登 记。']);
      if (pre.kind === 'd') {
        rows.push(['', '该 员 前 案 已 销 户。登 记 簿 未 撤。']);
      }
    }
    /* 信 物：手 里 有 寻 人 启 事，就 能 塞 进 门 缝 */
    var notch = cHas('NOTICE');
    if (notch) { rows.push(['物 品', '纸 张 一 件']); }
    var h = ['<div class="rh-title">电 梯 日 志</div>'];
    for (var i = 0; i < rows.length; i++) {
      h.push('<div class="rh-line"><span>' + rows[i][0] + '</span><span>' + rows[i][1] + '</span></div>');
    }
    h.push('<div class="rh-rule"></div>');
    h.push('<div class="rh-sub">本 机 自 动 记 录 · 不 可 编 辑</div>');
    el.receiptHead.innerHTML = h.join('');
  }

  /* ---------------- 门 / 场景 ---------------- */

  var choiceBox = null;

  function ensureChoiceBox() {
    if (choiceBox || !el.sceneBox) { return; }
    choiceBox = mk('div', 'sceneChoices');
    el.sceneBox.appendChild(choiceBox);
  }

  function setScene(text) {
    if (el.sceneText) { el.sceneText.innerHTML = text; }
  }

  function setChoices(list) {
    ensureChoiceBox();
    if (!choiceBox) { return; }
    choiceBox.innerHTML = '';
    if (el.sceneBox) {
      if (list && list.length) { el.sceneBox.classList.add('hasChoice'); }
      else { el.sceneBox.classList.remove('hasChoice'); }
    }
    if (!list || !list.length) { return; }
    for (var i = 0; i < list.length; i++) {
      (function (item) {
        var b = mk('button', 'sceneBtn', item.t);
        b.type = 'button';
        b.addEventListener('click', function () {
          Sound.relay();
          item.fn();
        });
        choiceBox.appendChild(b);
      })(list[i]);
    }
  }

  function openDoor() {
    S.doorOpen = true;
    if (el.doorFrame) { el.doorFrame.classList.add('open'); }
    if (el.lintel) { el.lintel.textContent = '轿厢 · 门 · 开'; }
    if (el.btnDoorLabel) { el.btnDoorLabel.textContent = '关门'; }
    if (el.btnDoor) { el.btnDoor.classList.add('on'); }
    if (el.mirror) { el.mirror.classList.add('open'); }
  }

  function closeDoor() {
    S.doorOpen = false;
    if (el.doorFrame) {
      el.doorFrame.classList.remove('open');
      el.doorFrame.classList.remove('half');
    }
    if (el.lintel) { el.lintel.textContent = '轿厢 · 门 · 关'; }
    if (el.btnDoorLabel) { el.btnDoorLabel.textContent = '开门'; }
    if (el.btnDoor) { el.btnDoor.classList.remove('on'); }
    if (el.mirror) { el.mirror.classList.remove('open'); }
    setScene('');
    setChoices(null);
  }

  /* ---------------- 一幕：下行 ---------------- */

  function startRun(name) {
    Timers.clearAll();
    gen++;
    pumpId = null;
    S.started = true;
    S.name = name;
    S.act = 1;
    S.current = 18;
    S.queue = [];
    S.pressed = [];
    S.stops = 0;
    S.moving = false;
    S.doorOpen = false;
    S.awaitChoice = false;
    S.forced = false;
    S.panelDead = false;
    S.displayLocked = false;
    S.act2 = null;
    S.mirrorOn = false;
    S.markedHand = false;
    S.firstClose = false;
    S.ghostPresses = 0;
    S.logs = [];
    S.printed = 0;
    S.logSeq = 0;
    S.wrongPicks = 0;
    S.candCorrect = '';
    S.ending = null;
    S.act2Events = [];
    S.startedAt = nowMs();
    S.lastTsMs = nowMs();
    S.startHHMM = ENV.hh;

    if (el.receiptLines) { el.receiptLines.innerHTML = ''; }
    renderReceiptHead();
    renderPanel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 'B1']);
    if (el.panelNote) { el.panelNote.textContent = '1–18 / B1'; }
    panelDead(false);
    closeDoor();
    setFloor(18);
    if (el.dispSub) { el.dispSub.textContent = '待 机'; }
    setArrow(0);
    S.mirrorOn = false;
    renderMirror(false);

    pushLog('值 班 员 ' + spaced(S.name) + ' 已 登 记 · 终 端 ' + ENV.width + 'px', { tag: '登记' });
    pushLog('轿 厢 停 在 18F · 门 关 · 载 重 0', { tag: '设备', floor: 18 });
    if (S.firstClose === false) {
      S.firstClose = true;
      /* 阴体开篇：门关到一半，又开回去。外面没有人。 */
      pushLog('你 按 了 下 行。', { tag: '记录' });
      pushLog('门 关 到 一 半，停 了 半 秒，又 开 回 去。', { tag: '故障', cls: 'hl' });
      pushLog('外 面 没 有 人。', { tag: '记录' });
      pushLog('你 又 按 了 一 次。这 次 关 上 了。', { tag: '记录' });
      pushLog('到 四 楼，门 自 己 开 了，停 了 四 百 零 四 秒。', { tag: '记录', cls: 'hl' });
    }
    /* 第六夜的时刻：04:44。比第五夜（寻人启事 05:40）还早。不解释。 */
    pushLog('你 看 了 一 眼 右 下 角 的 时 间，' + NIGHT_NOW + '。', { tag: '记录' });
    pushLog('你 记 得 刚 才 在 派 出 所，天 已 经 要 亮 了。', { tag: '记录' });
    pushLog('你 没 觉 得 不 对。', { tag: '记录' });
    pushLog('时 钟 同 步 · ' + NIGHT_NOW + ' · 与 终 端 一 致', { tag: '设备' });
    /* 伤痕：死 过 两 次 以 上，轿 厢 里 就 多 一 个 人。
       站 在 你 后 面。镜 子 里 看 得 见，回 头 看 不 见。不 解 释，不 说 话。 */
    renderGhost();
    hud(ENV.narrow
      ? '按 楼 层 下 行。灯 亮 了 才 算 按 上。'
      : '按 1–18 或 B1。按 下 的 顺 序，就 是 停 靠 的 顺 序。');
    save();
  }

  function onPanelPress(f) {
    if (!S.started) { return; }
    if (S.act === 4) { return; }
    if (S.act === 2) {
      hud('面 板 上 的 灯 全 灭 了。按 下 去 是 空 的。');
      return;
    }
    if (S.act === 3) {
      if (String(f) === 'B1') { ending('basement'); return; }
      if (String(f) === '19') {
        S.ghostPresses = (S.ghostPresses || 0) + 1;
        if (S.ghostPresses >= 2) {
          /* 这 一 格 本 来 就 不 在 面 板 上。按 到 第 二 下，指 尖 陷 进 去 了。 */
          pushLog('19 · 灯 灭 了 · 指 尖 还 在 那 里 · 按 得 下 去', { tag: '故障', cls: 'hl' });
          ending('freefall');
          return;
        }
        pushLog('19 已 按 · 显 示 器 无 响 应', { tag: '故障' });
        hud('19 按 下 去 了。显 示 器 还 是 4。');
        Sound.relay();
        return;
      }
      pushLog(floorLabel(f) + ' 已 按 · 显 示 器 无 响 应', { tag: '故障' });
      hud('这 一 层 的 灯 亮 了，轿 厢 没 有 动。');
      Sound.relay();
      return;
    }
    /* 一幕 */
    if (S.moving && S.doorOpen) { closeDoor(); }
    if (S.awaitChoice) {
      S.awaitChoice = false;
      closeDoor();
      pushLog('门 关 · 继 续 下 行', { tag: '记录' });
      later(1100, function () { departNow(); });
      return;
    }
    if (S.doorOpen) {
      closeDoor();
      Sound.relay();
      pushLog('门 关 · 按 键 已 记 录', { tag: '记录' });
    }
    if (S.queue.indexOf(f) >= 0) { return; }
    if (S.current === f && !S.moving) {
      /* 已经在同一层：开门 */
      hud('你 已 经 在 这 一 层。门 开 了。');
      repeatOpen(f);
      return;
    }
    S.queue.push(f);
    S.pressed.push(f);
    setLit(f, true);
    Sound.relay();
    hud('已 记 录：' + floorLabel(f) + '。排 队 ' + S.queue.length + ' 个。');
    if (!S.moving) { later(420, function () { departNow(); }); }
  }

  function departNow() {
    if (!S.started || S.act >= 2 || S.moving) { return; }
    if (S.awaitChoice) { return; }
    if (S.act === 1 && S.stops >= 3 && !S.forced) {
      /* 三站之后，不管有没有人按——它自己往下走。 */
      S.forced = true;
      hijack();
      return;
    }
    if (!S.queue.length) {
      hud(S.act === 1 ? '门 关 了。还 没 有 按 楼 层。' : '');
      return;
    }
    var t = S.queue.shift();
    travelTo(t);
  }

  function hijack() {
    clearLitAll();
    pushLog('召 唤 记 录 · 11F · 未 按 · 已 取 消', { tag: '召唤', cls: 'hl' });
    pushLog('轿 厢 接 收 到 指 令 · 目 标 4F', { tag: '设备' });
    hud('面 板 上 的 灯 灭 了 一 个。显 示 器 开 始 往 下 走。');
    later(900, function () { travelTo(4); });
  }

  function travelTo(target) {
    if (S.act >= 2 && S.act !== 3) { return; }
    S.moving = true;
    S.awaitChoice = false;
    var from = S.current;
    var seq = floorSeq(from, target);
    setArrow(seq.length > 1 ? (numOf(target) > numOf(from) ? 1 : -1) : 0);
    Sound.humOn();
    if (el.lintel) { el.lintel.textContent = '轿厢 · 运 行'; }
    hud('下 行。' + floorLabel(target) + '。');

    var i = 0;
    (function step() {
      if (i >= seq.length) {
        Sound.humOff();
        arrive(target);
        return;
      }
      var v = seq[i++];
      setFloor(v);
      if (el.dispSub) { el.dispSub.textContent = '运 行'; }
      later(110, step);
    })();
  }

  function numOf(f) { return String(f) === 'B1' ? 0 : Number(f); }

  function floorSeq(from, to) {
    var a = numOf(from), b = numOf(to);
    var out = [];
    if (a === b) { return [to]; }
    var step = b > a ? 1 : -1;
    for (var f = a; ; f += step) {
      out.push(f === 0 ? 'B1' : f);
      if (f === b) { break; }
    }
    return out;
  }

  function arrive(f) {
    S.moving = false;
    S.current = f;
    setFloor(f);
    setArrow(0);
    if (el.dispSub) { el.dispSub.textContent = '停 止'; }

    if (f === 4 && S.act === 1 && (S.stops >= 3 || S.forced)) {
      enterAct2();
      return;
    }
    S.stops++;
    markArrived(f);
    setLit(f, false);
    openStop(f);
  }

  function openStop(f) {
    var d = F[f] || F[18];
    openDoor();
    S.awaitChoice = false;
    if (String(f) === '2') {
      /* 缺席：该响的提示音没响 */
      pushLog('2F · 到 站 · 提 示 音 无 声', { tag: '故障', floor: f, cls: 'hl' });
    } else {
      Sound.ding();
      pushLog((String(f) === 'B1' ? 'B1' : f + 'F') + ' · 到 站 · 提 示 音 正 常', { tag: '到站', floor: f });
    }
    setScene(d.scene.replace(/\{NOW\}/g, S.startHHMM) +
      '<br><span class="sdim">现 在 是 ' + ENV.hh + '。电 梯 门 开 着。停 留 6 秒。</span>');
    pushLog(d.log, { floor: f });
    if (S.name && String(f) === '17') {
      /* 别人的笔迹：这一层的字迹和上一层的字距不一样，而且写的是你昨晚
         在登记簿上写过的同一笔画。玩家此刻不会停下来看。 */
      pushLog('烟 头 旁 边 的 白 板 上，有 人 用 记 号 笔 写 了「' + spaced(S.name) + ' 来 过」。',
        { tag: '记录', hand: true, anom: true, floor: f });
    }
    if (S.stops === 2 && !S.markedHand) {
      /* 长线谜题第一环：一行不是打印机打的字，混在到站记录里。
         时间戳比别的行少一位，字体也不一样——这时候没人会注意。 */
      S.markedHand = true;
      pushLog(spaced(S.name || '乘 客') + ' 已 在 十 九 层 签 字。',
        { tag: '记录', anom: true, hand: true, floor: f });
    }

    if (String(f) === '1') {
      S.awaitChoice = true;
      setChoices([
        { t: '走 楼 梯 间', fn: function () { ending('stair'); } },
        { t: '回 前 台 补 登', fn: function () { ending('checkin'); } },
        { t: '站 在 门 里 不 动', fn: function () {
          hud('你 没 动。门 就 这 样 开 着。过 了 一 会 儿，门 自 己 关 上 了。');
          later(2600, function () {
            if (S.act !== 1) { return; }
            closeDoor();
            S.awaitChoice = false;
            later(1200, departNow);
          });
        } }
      ]);
      hud('大 门 锁 着，钥 匙 在 前 台 里 面。左 边 是 楼 梯 间。');
      save();
      return;
    }
    if (String(f) === 'B1') {
      S.awaitChoice = true;
      setChoices([
        { t: '推 开 防 火 门', fn: function () { ending('basement'); } },
        { t: '按 关 门，回 去', fn: function () {
          hud('门 关 了。面 板 还 亮 着。你 的 手 还 在 抖。');
          S.awaitChoice = false;
          closeDoor();
          later(900, departNow);
        } }
      ]);
      hud('B1。泵 房。风 是 往 里 吸 的。');
      save();
      return;
    }
    later(2600, function () {
      if (S.act !== 1) { return; }
      closeDoor();
      S.awaitChoice = false;
      later(900, departNow);
    });
    save();
  }

  function repeatOpen(f) {
    openDoor();
    var d = F[f] || F[18];
    setScene(d.scene.replace(/\{NOW\}/g, S.startHHMM) +
      '<br><span class="sdim">现 在 是 ' + ENV.hh + '。门 又 开 了 一 次。走 廊 里 的 声 音 少 了 一 种。</span>');
    pushLog(floorLabel(f) + ' · 重 复 开 门 · 提 示 音 正 常', { tag: '到站', floor: f });
    later(2400, function () { if (S.act === 1) { closeDoor(); } });
  }

  /* ---------------- 二幕：第四层 ---------------- */

  var ACT2_EVENTS = [
    { at: 392, key: 'a', lines: [['4F · 门 开 一 半 · 关 门 按 钮 无 反 应', '故障']] },
    { at: 366, key: 'b', lines: [['召 唤 记 录 · 5F · 未 按 · 已 取 消', '召唤']] },
    { at: 340, key: 'c', lines: [['提 示 音：到 站 · 四 层。', '到站']] },
    { at: 312, key: 'd', lines: [['乘 客 在 4 层 走 出 轿 厢。', '记录']], scene: '走 廊 里 有 脚 步 声，往 里 去。你 还 站 在 轿 厢 里，脚 没 有 动。' },
    { at: 286, key: 'e', lines: [['{NAME} 已 在 4 层 走 出 轿 厢。', '记录']], scene: '脚 步 声 停 了。门 外 的 走 廊 里 没 有 人。' },
    { at: 252, key: 'f', lines: [['轿 厢 内 人 数：0', '设备']] },
    { at: 226, key: 'g', lines: [['轿 厢 已 到 达 5F · 门 未 开', '设备']], scene: '显 示 器 还 是 4。' },
    { at: 198, key: 'h', lines: [['提 示 音：到 站 · 四 层 · 请 下 车。', '到站']] },
    { at: 168, key: 'i', lines: [['6F · 停 靠 · 门 开 2 秒 · 无 人 上 下', '记录']] },
    { at: 140, key: 'j', lines: [['终 端 {W}px · {LANG} · 无 人 操 作', '设备']] },
    { at: 112, key: 'k', lines: [['楼 层 显 示 故 障：显 示 4 · 实 际 0', '故障']], scene: '你 按 了 一 下 面 板。指 尖 是 凉 的，灯 没 有 亮。' },
    { at: 84, key: 'l', lines: [['按 键 顺 序：{PRESSED}', '登记']] },
    { at: 56, key: 'm', lines: [['4F · 提 示 音 无 声 · 线 路 正 常', '故障']] },
    { at: 30, key: 'n', lines: [['提 示 音：到 站 · 四 层 · 请 下 车 · 请 关 门。', '到站']] },
    { at: 14, key: 'o', lines: [['门 内 侧 镜 面 校 准 中 · 1 / 1', '设备']] },
    { at: 4, key: 'p', lines: [['4F · 停 留 404 秒 · 即 将 结 束', '记录']] }
  ];

  function act2SceneBase() {
    return '门 卡 在 一 半。走 廊 里 没 有 灯，只 有 安 全 出 口 的 绿 字 亮 着。' +
      '地 上 有 一 排 脚 印，从 电 梯 门 口 往 里 去，没 有 回 头 的。' +
      '你 按 关 门，门 不 动。面 板 上 的 灯 全 灭 了。';
  }

  function enterAct2() {
    S.act = 2;
    S.stops++;
    S.awaitChoice = false;
    S.doorOpen = true;
    if (el.doorFrame) { el.doorFrame.classList.add('open', 'half'); }
    if (el.lintel) { el.lintel.textContent = '轿厢 · 门 · 卡 住'; }
    if (el.btnDoorLabel) { el.btnDoorLabel.textContent = '关门'; }
    if (el.btnDoor) { el.btnDoor.classList.add('on'); }

    var t0 = nowMs();
    S.act2 = { start: t0, end: t0 + 404000, total: 404, fired: {}, done: false };
    S.displayLocked = false;
    paintDisplay('4', pad3(404));
    if (el.dispMode) { el.dispMode.textContent = '楼 层 4 · 停 留'; }
    if (el.dispSub) { el.dispSub.textContent = '停 留 404 秒'; }

    panelDead(true);
    if (el.panelNote) { el.panelNote.textContent = '无 响 应'; }

    setScene(act2SceneBase());
    setChoices([
      { t: '把 手 塞 进 门 缝', fn: function () { ending('shaft'); } }
    ]);
    hud('门 开 着，你 出 不 去。停 留 计 时 404 秒，没 有 跳 过。');
    pushLog('4F · 门 开 一 半 · 停 留 计 时 404 秒', { tag: '记录', floor: 4, cls: 'hl' });
    pushLog('面 板 失 效 · 关 门 按 钮 失 效', { tag: '故障' });
    Sound.relay();

    ticker(400, act2Tick);
    save();
  }

  function act2Left() {
    if (!S.act2) { return 0; }
    return Math.max(0, Math.ceil((S.act2.end - nowMs()) / 1000));
  }

  function act2Tick() {
    if (!S.act2 || S.act2.done || S.act === 4) { return; }
    var left = act2Left();
    paintDisplay('4', pad3(left));
    if (el.dispSub) { el.dispSub.textContent = '停 留 ' + left + ' 秒'; }

    for (var i = 0; i < ACT2_EVENTS.length; i++) {
      var ev = ACT2_EVENTS[i];
      if (left <= ev.at && !S.act2.fired[ev.key]) {
        S.act2.fired[ev.key] = true;
        fireAct2Event(ev);
      }
    }
    if (left <= 0) {
      S.act2.done = true;
      endAct2();
    }
  }

  function fireAct2Event(ev) {
    var pressed = S.pressed.map(function (f) { return String(f); }).join('、');
    for (var i = 0; i < ev.lines.length; i++) {
      var msg = ev.lines[i][0];
      var tag = ev.lines[i][1];
      msg = msg.replace(/\{NAME\}/g, spaced(S.name))
        .replace(/\{W\}/g, String(ENV.width))
        .replace(/\{LANG\}/g, ENV.lang)
        .replace(/\{PRESSED\}/g, (pressed || '—') + '、4');
      if (tag === '到站' && i === 0 && ev.key === 'n') {
        /* 缺席：这一声没有响 */
        pushLog(msg + ' · 音 已 播 放', { tag: '到站' });
      } else {
        pushLog(msg, { tag: tag });
      }
    }
    if (ev.scene) {
      setScene(act2SceneBase() + '<br><br>' + ev.scene);
    }
  }

  function endAct2() {
    if (el.dispSub) { el.dispSub.textContent = '停 留 0 秒'; }
    paintDisplay('4', '000');
    pushLog('4F · 停 留 计 时 结 束 · 门 自 行 关 闭', { tag: '记录', cls: 'hl' });
    closeDoor();
    if (el.dispMode) { el.dispMode.textContent = '楼 层'; }
    hud('计 时 结 束 了。门 自 己 关 上 了。');
    later(1400, function () {
      if (S.act !== 2) { return; }
      S.mirrorOn = true;
      renderMirror(true);
      if (el.mirrorHint) { el.mirrorHint.textContent = '镜 面 · 哈 气 未 干'; }
      pushLog('面 板 熄 灭。门 内 侧 的 反 光 里 还 亮 着 一 块。', { tag: '记录', cls: 'hl' });
      hud('门 内 侧 有 一 块 反 光。反 光 里 的 面 板，比 你 面 前 的 多 一 格。');
      save();
    });
  }

  /* 镜像面板：真实面板 19 格（1–18 + B1），镜里 20 格（1–19 + B1）。
     门一关，镜面就露出来——它一直照着面板，只是照得多一格。 */
  function renderMirror(on) {
    if (!el.mirrorPanel) { return; }
    el.mirrorPanel.innerHTML = '';
    if (!on) {
      el.mirrorPanel.classList.remove('twenty', 'live');
    } else {
      el.mirrorPanel.classList.add('twenty', 'live');
    }
    var cells = on
      ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 'B1']
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 'B1'];
    for (var i = 0; i < cells.length; i++) {
      (function (f) {
        var ghost = String(f) === '19';
        var b = mk('button', 'mirrorBtn' + (ghost ? ' ghost lit' : ''));
        b.type = 'button';
        b.setAttribute('data-f', String(f));
        b.tabIndex = on ? 0 : -1;
        var lab = mk('span', 'ml', String(f) === 'B1' ? 'B1' : String(f));
        b.appendChild(lab);
        b.addEventListener('click', function () { onMirrorPick(f); });
        el.mirrorPanel.appendChild(b);
      })(cells[i]);
    }
  }

  /* 伤痕：死 过 两 次 及 以 上，镜 子 里 多 一 个 人。
     站 在 你 后 面。你 回 头 看 不 见 他。他 不 说 话，也 不 需 要 解 释。 */
  function renderGhost() {
    if (!el.ghost) { return; }
    var on = cScars() >= 2;
    if (on) { el.ghost.classList.add('on'); }
    else { el.ghost.classList.remove('on'); }
    return on;
  }

  function onMirrorPick(f) {
    if (S.act === 4 || !S.mirrorOn) { return; }
    if (String(f) !== '19') {
      hud('你 的 手 指 按 在 反 光 上。凉 的。那 一 格 没 有 亮。');
      Sound.relay();
      pushLog('镜 面 · ' + floorLabel(f) + ' · 无 反 应', { tag: '故障' });
      return;
    }
    Sound.ding();
    pushLog('镜 面 · 19 · 按 下 · 面 板 响 应', { tag: '记录', cls: 'hl' });
    enterAct3();
  }

  /* ---------------- 三幕：十九层 ---------------- */

  function enterAct3(opts) {
    opts = opts || {};
    S.act = 3;
    S.mirrorOn = false;
    renderMirror(false);
    closeDoor();
    S.displayLocked = true;
    S.doorOpen = false;
    renderPanel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 'B1']);
    panelDead(false);
    if (el.panelNote) { el.panelNote.textContent = '1–19 / B1'; }
    if (el.dispMode) { el.dispMode.textContent = '楼 层'; }
    paintDisplay('4', '');
    if (el.dispSub) { el.dispSub.textContent = '锁 定 4'; }
    if (el.lintel) { el.lintel.textContent = '轿厢 · 门 · 关'; }

    if (!opts.restore) {
      pushLog('19F · 门 未 开 · 显 示 器 停 在 4', { tag: '设备', cls: 'hl' });
      pushLog('轿 厢 内 人 数：1', { tag: '设备' });
      pushLog('按 键 顺 序：1–19 / B1', { tag: '登记' });
      pushLog('比 对 页 · 本 页 六 行 · 指 认 其 中 一 行', { tag: '记录' });
      buildCandidates();
    } else {
      for (var i = 0; i < S.logs.length; i++) {
        var L = S.logs[i];
        if (L.cand) {
          if (L.correct) { S.candCorrect = L.id; }
        }
      }
      if (!S.candCorrect) { buildCandidates(); }
    }
    hud('19 层。门 没 开，显 示 器 停 在 4。在 小 票 上 找 出 你 自 己 写 的 那 一 行——字 体、时 间 戳、称 呼。');
    save();
  }

  function buildCandidates() {
    var name = spaced(S.name || '值 班 员');
    var tail = '已 在 十 九 层 签 字。';
    var list = [
      { hand: true, anom: true, name: true, text: name + ' ' + tail, correct: true },
      { hand: false, anom: false, name: false, text: '乘 客 ' + tail },
      { hand: true, anom: false, name: true, text: name + ' ' + tail },
      { hand: false, anom: true, name: true, text: name + ' ' + tail },
      { hand: true, anom: true, name: false, text: '乘 客 ' + tail },
      { hand: false, anom: false, name: true, text: name + '，' + tail }
    ];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var L = pushLog(c.text, {
        tag: '记录',
        anom: c.anom,
        hand: c.hand,
        kind: 'cand',
        cand: true,
        correct: !!c.correct,
        crit: { font: !!c.hand, ts: !!c.anom, name: !!c.name }
      });
      if (c.correct) { S.candCorrect = L.id; }
    }
  }

  function onLineClick(L, node) {
    if (S.act === 3 && L.cand) {
      if (S.act === 4) { return; }
      var c = L.crit || { font: false, ts: false, name: false };
      if (c.font && c.ts && c.name) {
        node.classList.add('sel');
        ending('nineteen');
        return;
      }
      S.wrongPicks++;
      node.classList.add('wrong');
      later(760, function () { node.classList.remove('wrong'); });
      var why = pickWhy(c);
      hud('不 是 这 一 行。' + why);
      pushLog('比 对 · 不 符 · ' + whyShort(c), { tag: '记录' });
      Sound.relay();
      save();
      return;
    }
    openLogDetail(L);
  }

  function pickWhy(c) {
    var out = [];
    if (!c.font) { out.push('字 体 是 印 刷 体，不 是 手 写'); }
    if (!c.ts) { out.push('时 间 戳 是 六 位，没 有 缺 一 位'); }
    if (!c.name) { out.push('这 一 行 称 你 为「乘 客」'); }
    return out.join('；') + '。';
  }

  function whyShort(c) {
    var out = [];
    if (!c.font) { out.push('字 体'); }
    if (!c.ts) { out.push('时 间 戳'); }
    if (!c.name) { out.push('称 呼'); }
    return out.join('、');
  }

  /* ---------------- 结局 ---------------- */

  function ending(kind) {
    if (S.act === 4) { return; }
    var E = ENDINGS[kind];
    if (!E) { return; }
    Timers.clearAll();
    gen++;
    pumpId = null;
    S.act = 4;
    S.ending = kind;
    S.endings[kind] = true;
    Sound.humOff();
    panelDead(true);
    setArrow(0);
    if (S.doorOpen) { closeDoor(); }
    S.displayLocked = true;

    pushLog(E.log.replace(/\{NAME\}/g, spaced(S.name)), { tag: '结局', cls: 'hl' });
    flushPrinter();
    stopLed();
    /* 主 线 存 档：首 次 到 达 记 一 个，死 亡 另 记 一 次 */
    cDone(E.kind, kind);
    showEndingCard(kind, E);
    save();
  }

  var KIND_CN = { d: '死 亡', s: '存 活', t: '真 相' };

  function showEndingCard(kind, E) {
    if (!el.overlay) { return; }
    ovMode = 'ending';
    if (el.ovKicker) { el.ovKicker.textContent = E.kicker + ' · 共 ' + endingCount() + ' 个 结 局'; }
    if (el.ovTitle) { el.ovTitle.textContent = '结 局 · ' + E.title; }
    var h = [];
    /* 类 别 / 死 过 几 次 / 信 物 数 */
    var items = cItems();
    h.push('<p class="stat">类 别：<b>' + (KIND_CN[E.kind] || '—') + '</b> · ' +
      '你 死 过 <b>' + cDeaths() + ' 次</b> · ' +
      '信 物 <b>' + items + ' / 6</b></p>');
    for (var i = 0; i < E.paras.length; i++) {
      h.push('<p>' + E.paras[i] + '</p>');
    }
    h.push('<p class="note">本 次 登 记：' + esc(S.name) + ' · ' + ENV.date + ' · 停 靠 ' + S.stops + ' 次</p>');
    h.push('<p class="stamp">登 记 终 端 · 已 收 档</p>');
    if (el.ovBody) { el.ovBody.innerHTML = h.join(''); }
    if (el.ovClose) { el.ovClose.textContent = '重 新 登 记'; }
    if (el.ovNote) {
      var all = [];
      for (var k in S.endings) { if (S.endings[k]) { all.push(ENDINGS[k].title); } }
      el.ovNote.textContent = '已 见 结 局：' + (all.join(' / ') || '—');
    }
    el.overlay.hidden = false;
    try { if (el.ovClose && el.ovClose.focus) { el.ovClose.focus(); } } catch (e) { }
  }

  /* ---------------- 覆盖层 ---------------- */

  var ovMode = 'doc';

  function showDoc() {
    if (!el.overlay) { return; }
    ovMode = 'doc';
    if (el.ovKicker) { el.ovKicker.textContent = '抄 本 · 不 得 外 传'; }
    if (el.ovTitle) { el.ovTitle.textContent = 'LT-18-04 检 验 记 录'; }
    var h = [];
    h.push('<h3>设 备</h3>');
    h.push('<div class="row"><span class="k">编 号</span><span class="v">LT-18-04 · 曳 引 式 客 梯 · 1000kg / 13 人</span></div>');
    h.push('<div class="row"><span class="k">服 务 楼 层</span><span class="v">B1、1–18（铭 牌 标 注 18 层）</span></div>');
    h.push('<div class="row"><span class="k">投 用</span><span class="v">2016-04-11</span></div>');
    h.push('<div class="row"><span class="k">维 保 单 位</span><span class="v">恒 安 物 业 · 设 备 科</span></div>');
    h.push('<h3>检 验 明 细</h3>');
    h.push('<table><thead><tr><th>日 期</th><th>项 目</th><th>结 果</th><th>检 验 员</th></tr></thead><tbody>');
    for (var i = 0; i < DOC_ROWS.length; i++) {
      var r = DOC_ROWS[i];
      h.push('<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>');
    }
    h.push('</tbody></table>');
    h.push('<h3>备 注</h3>');
    h.push('<p>1. 4F 召 唤 按 钮 于 2021-08-30 断 线，至 今 未 修 复，故 4F 无 法 主 动 召 唤。</p>');
    h.push('<p>2. 14F 门 牌 错 标 为 13F，报 修 三 年，待 统 一 更 换。</p>');
    h.push('<p>3. 2025-03-08 记 录 有 一 次 19F 停 靠，控 制 器 无 对 应 楼 层，判 为 干 扰，未 接 通。</p>');
    h.push('<p>4. 轿 厢 内 镜 面 钢 板 于 2025-01-15 更 换，同 年 十 月 出 现 雾 斑，未 处 理。</p>');
    h.push('<p class="hand">5. 值 班 员 ' + (S.name || '—') + ' 已 核 对 上 述 记 录，无 误。</p>');
    h.push('<p class="note">抄 本 共 三 页，本 页 为 第 一 页。原 件 存 于 一 层 前 台。</p>');
    if (el.ovBody) { el.ovBody.innerHTML = h.join(''); }
    if (el.ovClose) { el.ovClose.textContent = '关 闭'; }
    if (el.ovNote) { el.ovNote.textContent = DOC_ROWS.length + ' 条 · 可 滚 动'; }
    el.overlay.hidden = false;
  }

  function showHelp() {
    if (!el.overlay) { return; }
    ovMode = 'doc';
    if (el.ovKicker) { el.ovKicker.textContent = '须 知'; }
    if (el.ovTitle) { el.ovTitle.textContent = '夜 间 离 场 须 知'; }
    var h = [
      '<p>1. 22:30 以 后 电 梯 只 下 不 上。要 上 楼 请 走 东 侧 楼 梯（已 封 闭）。</p>',
      '<p>2. 按 下 楼 层 后 请 在 轿 厢 内 等 待，门 开 时 不 要 站 在 门 缝 上。</p>',
      '<p>3. 轿 厢 内 的 镜 面 钢 板 只 用 于 整 理 仪 容，请 勿 靠 压。</p>',
      '<p>4. 小 票 为 设 备 自 动 打 印，请 勿 撕 扯、涂 改、带 离 现 场。</p>',
      '<p>5. 如 遇 显 示 器 与 实 际 楼 层 不 符，请 以 显 示 器 为 准，并 在 离 场 后 告 知 前 台。</p>',
      '<p>6. 本 楼 共 18 层。没 有 19 层。</p>',
      '<p class="note">恒 安 物 业 · 夜 间 值 班 室 · 内 线 8</p>'
    ];
    if (el.ovBody) { el.ovBody.innerHTML = h.join(''); }
    if (el.ovClose) { el.ovClose.textContent = '关 闭'; }
    if (el.ovNote) { el.ovNote.textContent = '第 6 条 为 手 写 补 充'; }
    el.overlay.hidden = false;
  }

  function openLogDetail(L) {
    if (!el.overlay) { return; }
    ovMode = 'doc';
    if (el.ovKicker) { el.ovKicker.textContent = '小 票 · 单 行 抄 录'; }
    if (el.ovTitle) { el.ovTitle.textContent = '记 录 ' + L.id; }
    var d = F[L.floor] ? F[L.floor].detail : '';
    var h = [];
    h.push('<div class="row"><span class="k">时 间</span><span class="v">[' + L.ts + ']' + (L.anom ? ' · 格 式 异 常' : '') + '</span></div>');
    h.push('<div class="row"><span class="k">分 类</span><span class="v">' + L.tag + '</span></div>');
    if (L.floor !== '') {
      h.push('<div class="row"><span class="k">楼 层</span><span class="v">' + floorLabel(L.floor) + '</span></div>');
    }
    h.push('<h3>' + L.msg + '</h3>');
    if (d) { h.push('<p class="note">补 注：' + d + '</p>'); }
    if (L.hand) { h.push('<p class="hand">这 一 行 不 是 打 印 机 打 的。</p>'); }
    h.push('<p class="note">日 志 行 号 ' + S.logs.indexOf(L) + ' / ' + S.logs.length + ' · 只 增 不 删</p>');
    if (el.ovBody) { el.ovBody.innerHTML = h.join(''); }
    if (el.ovClose) { el.ovClose.textContent = '关 闭'; }
    if (el.ovNote) { el.ovNote.textContent = '热 敏 纸 · 保 存 期 90 天'; }
    el.overlay.hidden = false;
  }

  function hideOverlay() {
    if (el.overlay) { el.overlay.hidden = true; }
  }

  /* ---------------- 存档 ---------------- */

  function save() {
    if (!S.started) { return; }
    try {
      var logs = S.logs.slice(-220).map(function (L) {
        return {
          m: L.ms, a: L.anom ? 1 : 0, h: L.hand ? 1 : 0, t: L.tag, g: L.msg,
          k: L.kind, c: L.cls, f: L.floor,
          d: L.cand ? 1 : 0, r: L.correct ? 1 : 0,
          cr: L.crit || null
        };
      });
      var snap = {
        v: 1, name: S.name, sound: S.sound, safe: S.safe, act: S.act,
        floor: S.current, stops: S.stops, pressed: S.pressed.slice(-30),
        queue: S.queue.slice(0, 8), logs: logs, lastTs: S.lastTsMs,
        seq: S.logSeq, startedAt: S.startedAt,
        act2End: S.act2 ? S.act2.end : 0,
        wrong: S.wrongPicks, ending: S.ending, endings: S.endings,
        forced: S.forced, mirrorOn: S.mirrorOn, candCorrect: S.candCorrect,
        mh: S.markedHand ? 1 : 0, fc: S.firstClose ? 1 : 0, gp: S.ghostPresses || 0
      };
      if (win.localStorage && win.localStorage.setItem) {
        win.localStorage.setItem(KEY, JSON.stringify(snap));
      }
    } catch (e) { }
  }

  function readSave() {
    try {
      if (!win.localStorage || !win.localStorage.getItem) { return null; }
      var raw = win.localStorage.getItem(KEY);
      if (!raw) { return null; }
      return JSON.parse(raw);
    } catch (e) { return null; }
  }

  function clearSave() {
    try {
      if (win.localStorage && win.localStorage.removeItem) {
        win.localStorage.removeItem(KEY);
      }
    } catch (e) { }
  }

  function restore(snap) {
    S.name = snap.name || '';
    S.sound = !!snap.sound;
    S.safe = !!snap.safe;
    S.act = snap.act || 1;
    S.current = snap.floor || 18;
    S.stops = snap.stops || 0;
    S.pressed = snap.pressed || [];
    S.queue = snap.queue || [];
    S.lastTsMs = snap.lastTs || nowMs();
    S.logSeq = snap.seq || 0;
    S.startedAt = snap.startedAt || nowMs();
    S.wrongPicks = snap.wrong || 0;
    S.ending = snap.ending || null;
    S.endings = snap.endings || {};
    S.forced = !!snap.forced;
    S.markedHand = !!snap.mh;
    S.firstClose = !!snap.fc;
    S.ghostPresses = snap.gp || 0;
    S.candCorrect = snap.candCorrect || '';
    S.started = true;
    S.logs = (snap.logs || []).map(function (o) {
      return {
        id: 'L' + (++S.logSeq), ms: o.m, ts: tsOf(o.m, !!o.a), anom: !!o.a,
        hand: !!o.h, tag: o.t || '记录', msg: o.g, kind: o.k || 'info',
        floor: o.f == null ? '' : o.f, cls: o.c || '', cand: !!o.d,
        correct: !!o.r, crit: o.cr || null
      };
    });
    S.printed = 0;
    renderReceiptHead();
    rebuildReceipt();
    applySafe();
    syncSoundBtn();
    renderPanel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 'B1']);
    closeDoor();
    S.displayLocked = false;
    setFloor(S.current);
    if (el.gate) { el.gate.classList.add('hide'); }
    if (S.act === 2) {
      S.mirrorOn = false;
      renderMirror(false);
      S.act2 = { start: nowMs(), end: snap.act2End || (nowMs() + 404000), total: 404, fired: {}, done: false };
      panelDead(true);
      if (el.btnDoorLabel) { el.btnDoorLabel.textContent = '关门'; }
      if (el.dispMode) { el.dispMode.textContent = '楼 层 4 · 停 留'; }
      S.doorOpen = true;
      if (el.doorFrame) { el.doorFrame.classList.add('open', 'half'); }
      setScene(act2SceneBase());
      hud('恢 复 上 次 的 停 留。计 时 还 在 走。');
      ticker(400, act2Tick);
      act2Tick();
    } else if (S.act === 3) {
      enterAct3({ restore: true });
    } else if (S.act === 4) {
      S.act = 1;
      hud('上 一 次 的 结 局：' + (ENDINGS[S.ending] ? ENDINGS[S.ending].title : '—') + '。这 一 次 重 新 下 行。');
    } else {
      S.act = 1;
      hud('按 1–18 或 B1。按 下 的 顺 序，就 是 停 靠 的 顺 序。');
    }
  }

  /* ---------------- 安全模式 / 音效开关 ---------------- */

  function applySafe() {
    var on = !!S.safe;
    if (doc.body && doc.body.classList) {
      if (on) { doc.body.classList.add('safe'); }
      else { doc.body.classList.remove('safe'); }
    }
    if (el.btnSafe) { el.btnSafe.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    if (el.btnSafe) { el.btnSafe.textContent = '安全模式 ' + (on ? '开' : '关'); }
  }

  function syncSoundBtn() {
    if (el.btnSound) {
      el.btnSound.setAttribute('aria-pressed', S.sound ? 'true' : 'false');
      el.btnSound.textContent = '音效 ' + (S.sound ? '开' : '关');
    }
  }

  function toggleSafe() {
    S.safe = !S.safe;
    applySafe();
    /* 把状态也写进地址栏，刷新后仍然记得——安全模式不该因为一次刷新就消失。 */
    try {
      if (win.location && typeof win.location.hash === 'string') {
        win.location.hash = S.safe ? '#safe' : '';
      }
    } catch (e) { }
    save();
  }

  function toggleSound() {
    S.sound = !S.sound;
    if (!S.sound) { Sound.humOff(); }
    syncSoundBtn();
    save();
  }

  /* ---------------- 调试台 ---------------- */

  function openDebug(force) {
    if (!el.debug) { return; }
    if (force === false) {
      el.debug.hidden = true;
      return;
    }
    el.debug.hidden = false;
    renderDebug();
  }

  function renderDebug() {
    if (!el.dbgState) { return; }
    var lines = [
      'act      ' + S.act,
      'floor    ' + S.current,
      'queue    [' + S.queue.join(',') + ']',
      'stops    ' + S.stops,
      'moving   ' + S.moving,
      'door     ' + (S.doorOpen ? 'open' : 'closed'),
      'await    ' + S.awaitChoice,
      'forced   ' + S.forced,
      'mirror   ' + S.mirrorOn,
      'logs     ' + S.logs.length + ' / printed ' + S.printed,
      'lastTs   ' + S.lastTsMs,
      'act2left ' + act2Left(),
      'wrong    ' + S.wrongPicks,
      'cand     ' + S.candCorrect,
      'ending   ' + (S.ending || '—'),
      'name     ' + S.name
    ];
    el.dbgState.textContent = lines.join('\n');
    if (!el.dbgBtns) { return; }
    el.dbgBtns.innerHTML = '';
    var acts = [
      ['跳 一 幕', function () { debugAct(1); }],
      ['跳 二 幕', function () { debugAct(2); }],
      ['跳 三 幕', function () { debugAct(3); }],
      ['倒 计 时 结 束', function () { if (S.act2) { S.act2.end = nowMs(); act2Tick(); } }],
      ['清 档 重 开', function () { resetAll(); }],
      ['刷 新', function () { renderDebug(); }]
    ];
    for (var i = 0; i < acts.length; i++) {
      (function (it) {
        var b = mk('button', '', it[0]);
        b.type = 'button';
        b.addEventListener('click', function () { it[1](); renderDebug(); });
        el.dbgBtns.appendChild(b);
      })(acts[i]);
    }
  }

  function debugAct(n) {
    gen++;
    Timers.clearAll();
    pumpId = null;
    if (!S.started) { startRun(S.name || '调 试'); }
    clearSave();
    S.logs = []; S.printed = 0; S.logSeq = 0;
    if (el.receiptLines) { el.receiptLines.innerHTML = ''; }
    S.endings = {};
    if (n === 1) {
      S.act = 1; S.current = 18; S.stops = 0; S.forced = false;
      S.doorOpen = true;
      if (el.doorFrame) { el.doorFrame.classList.add('open'); }
      setScene(F[18].scene.replace(/\{NOW\}/g, S.startHHMM));
      hud('调 试：一 幕。');
      panelDead(false);
    } else if (n === 2) {
      S.act = 1; S.stops = 3; S.forced = true; S.current = 16;
      S.displayLocked = false;
      panelDead(false);
      travelTo(4);
      hud('调 试：直 接 进 入 四 层 停 留。');
    } else {
      S.act = 2;
      S.act2 = { start: nowMs(), end: nowMs() - 1, total: 404, fired: {}, done: true };
      S.mirrorOn = true;
      S.displayLocked = false;
      if (el.doorFrame) { el.doorFrame.classList.remove('open', 'half'); }
      renderMirror(true);
      enterAct3();
      hud('调 试：三 幕。');
    }
  }

  /* ---------------- 重置 ---------------- */

  function resetAll() {
    clearSave();
    gen++;
    Timers.clearAll();
    pumpId = null;
    S.started = false;
    S.act = 0;
    S.name = '';
    S.ending = null;
    S.endings = {};
    S.logs = [];
    S.printed = 0;
    S.logSeq = 0;
    S.queue = [];
    S.pressed = [];
    S.stops = 0;
    S.current = 18;
    S.moving = false;
    S.doorOpen = false;
    S.awaitChoice = false;
    S.forced = false;
    S.panelDead = false;
    S.displayLocked = false;
    S.act2 = null;
    S.mirrorOn = false;
    S.wrongPicks = 0;
    S.candCorrect = '';
    S.lastTsMs = 0;
    if (el.receiptLines) { el.receiptLines.innerHTML = ''; }
    if (el.receiptHead) { el.receiptHead.innerHTML = ''; }
    if (el.lineCount) { el.lineCount.textContent = '0 行'; }
    renderMirror(false);
    closeDoor();
    renderPanel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 'B1']);
    panelDead(false);
    S.displayLocked = false;
    paintDisplay('18', '');
    if (el.dispSub) { el.dispSub.textContent = '--'; }
    if (el.panelNote) { el.panelNote.textContent = ''; }
    if (el.mirrorHint) { el.mirrorHint.textContent = '镜 面 · 冷 轧 钢 板'; }
    if (el.nameInput) { el.nameInput.value = ''; }
    if (el.gateFoot) { el.gateFoot.textContent = ''; el.gateFoot.classList.remove('warn'); }
    if (el.overlay) { el.overlay.hidden = true; }
    if (el.gate) { el.gate.classList.remove('hide'); }
    if (el.debug) { el.debug.hidden = true; }
    hud('按 1–18 或 B1。按 下 的 顺 序，就 是 停 靠 的 顺 序。');
  }

  /* ---------------- 入口 ---------------- */

  function enterFromGate() {
    var v = '';
    if (el.nameInput && el.nameInput.value) { v = String(el.nameInput.value).trim(); }
    v = v.replace(/\s+/g, '');
    if (!v) {
      if (el.gateFoot) {
        el.gateFoot.textContent = '请 用 正 楷 写 上 姓 名。登 记 簿 要 对 得 上 人。';
        el.gateFoot.classList.add('warn');
      }
      return;
    }
    if (v.length > 10) { v = v.slice(0, 10); }
    S.name = v;
    S.started = false;

    if (el.gate) { el.gate.classList.add('hide'); }
    if (el.gateFoot) { el.gateFoot.classList.remove('warn'); }
    startRun(v);
  }

  function bootGate() {
    if (el.gateStamp) {
      el.gateStamp.textContent = '登 记 终 端 v3.1 · ' + ENV.date + ' ' + ENV.hhmmss;
    }
    if (el.gateFoot) {
      el.gateFoot.textContent = '终 端 识 别 · 屏 宽 ' + ENV.width + 'px · ' + ENV.lang +
        ' · 现 在 ' + ENV.hh;
    }
    /* 主 线 存 档 里 有 名 字 就 预 填。没 有 CANON 时 S.name 原 样。 */
    if (!S.name) {
      var pn = cName();
      if (pn) { S.name = pn; }
    }
    /* 前 台 的 登 记 簿 上 多 一 行 前 案。来 员 未 登 记。 */
    var pre = cPrev();
    if (pre && pre.name && el.gateBody) {
      var line = mk('p', 'gprev', '前 案：' + spaced(pre.name) + ' · ' + cPrevAt(pre) +
        ' · 未 结。来 员 未 登 记。');
      el.gateBody.appendChild(line);
      if (pre.kind === 'd') {
        el.gateBody.appendChild(mk('p', 'gprev gprev2', '该 员 前 案 已 销 户。登 记 簿 未 撤。'));
      }
    }
    if (el.nameInput) {
      el.nameInput.value = S.name || '';
    }
  }

  /* ---------------- 画一次金属噪点 ---------------- */

  function paintGrain() {
    if (!el.grain || !el.grain.getContext) { return; }
    var ctx = null;
    try { ctx = el.grain.getContext('2d'); } catch (e) { ctx = null; }
    if (!ctx) { return; }
    var w = el.grain.width || 8, h = el.grain.height || 8;
    try {
      if (ctx.createImageData && ctx.putImageData) {
        var img = ctx.createImageData(w, h);
        for (var i = 0; i < img.data.length; i += 4) {
          var v = 90 + Math.floor(Math.random() * 70);
          img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v;
          img.data[i + 3] = 26;
        }
        ctx.putImageData(img, 0, 0);
      } else if (ctx.fillRect) {
        for (var j = 0; j < 60; j++) {
          ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
        }
      }
    } catch (e) { }
  }

  /* ---------------- 事件绑定 ---------------- */

  function bind() {
    if (el.btnSound) { el.btnSound.addEventListener('click', toggleSound); }
    if (el.btnSafe) { el.btnSafe.addEventListener('click', toggleSafe); }
    if (el.btnDoc) { el.btnDoc.addEventListener('click', showDoc); }
    if (el.btnHelp) { el.btnHelp.addEventListener('click', showHelp); }
    if (el.btnEnter) { el.btnEnter.addEventListener('click', enterFromGate); }
    if (el.nameInput) {
      el.nameInput.addEventListener('keydown', function (e) {
        if (e && (e.key === 'Enter' || e.keyCode === 13)) { enterFromGate(); }
      });
    }
    if (el.btnDoor) { el.btnDoor.addEventListener('click', onDoorBtn); }
    if (el.ovClose) { el.ovClose.addEventListener('click', onOverlayClose); }
    if (el.dbgClose) { el.dbgClose.addEventListener('click', function () { openDebug(false); }); }
    if (win.addEventListener) {
      win.addEventListener('keydown', function (e) {
        if (!e) { return; }
        if (e.ctrlKey && e.shiftKey && (e.key === 'D' || e.key === 'd' || e.keyCode === 68)) {
          if (e.preventDefault) { e.preventDefault(); }
          openDebug(el.debug && el.debug.hidden);
          return;
        }
        if (e.key === 'Escape' && el.overlay && !el.overlay.hidden) { hideOverlay(); }
      });
      win.addEventListener('resize', function () {
        ENV.width = win.innerWidth || ENV.width;
        ENV.narrow = ENV.width < 520;
      });
    }
  }

  function onOverlayClose() {
    if (ovMode === 'ending') {
      hideOverlay();
      resetAll();
      if (el.btnSound) { syncSoundBtn(); }
      return;
    }
    hideOverlay();
  }

  function onDoorBtn() {
    if (!S.started || S.act === 4) { return; }
    if (S.act === 2) {
      hud('关 门 按 钮 没 有 反 应。门 已 经 卡 住 了。');
      pushLog('关 门 按 钮 · 无 反 应', { tag: '故障' });
      return;
    }
    if (S.act === 3) {
      hud('门 打 不 开。显 示 器 停 在 4。');
      return;
    }
    if (S.moving) { hud('轿 厢 在 走。等 门 开。'); return; }
    if (S.doorOpen) {
      closeDoor();
      S.awaitChoice = false;
      hud('门 关 了。');
      later(700, departNow);
      return;
    }
    repeatOpen(S.current);
    hud('门 又 开 了。这 一 层 的 灯 还 亮 着。');
  }

  /* ---------------- 公开调试 / 测试接口 ---------------- */

  var api = {
    state: S,
    env: ENV,
    els: el,
    press: function (f) {
      if (!S.started) { startRun('测 试 员'); }
      onPanelPress(f);
    },
    door: onDoorBtn,
    pick: function (id) {
      for (var i = 0; i < S.logs.length; i++) {
        if (S.logs[i].id === id) { onLineClick(S.logs[i], S.logs[i].el || mk('div')); return true; }
      }
      return false;
    },
    pickByIndex: function (i) {
      var L = S.logs[i];
      if (!L) { return false; }
      onLineClick(L, L.el || mk('div'));
      return true;
    },
    mirror: function (f) { onMirrorPick(f); },
    stair: function () { ending('stair'); },
    basement: function () { ending('basement'); },
    freefall: function () { ending('freefall'); },
    shaft: function () { ending('shaft'); },
    checkin: function () { ending('checkin'); },
    ending: function (k) { ending(k); },
    endings: function () {
      var out = [];
      for (var id in ENDINGS) {
        out.push({
          id: id, kind: ENDINGS[id].kind,
          title: ENDINGS[id].title, kicker: ENDINGS[id].kicker
        });
      }
      return out;
    },
    kindCount: function (k) { return endingsOfKind(k).length; },
    ghostOn: function () { return !!(el.ghost && el.ghost.classList.contains('on')); },
    canon: function () { return C; },
    enter: function (name) {
      if (el.nameInput) { el.nameInput.value = name; }
      enterFromGate();
    },
    save: save,
    readSave: readSave,
    clearSave: clearSave,
    reset: resetAll,
    flush: flushPrinter,
    act2Left: act2Left,
    candCorrect: function () { return S.candCorrect; },
    segCount: segCount,
    segHtml: function (ch) { return segChar(ch, 0, 0, 27, 56); },
    mirrorCells: function () {
      if (!el.mirrorPanel) { return []; }
      var out = [];
      for (var i = 0; i < el.mirrorPanel.children.length; i++) {
        out.push(el.mirrorPanel.children[i].getAttribute('data-f'));
      }
      return out;
    },
    panelCells: function () {
      var out = [];
      for (var i = 0; i < panelBtns.length; i++) { out.push(String(panelBtns[i].f)); }
      return out;
    },
    logs: function () { return S.logs; },
    showDoc: showDoc,
    showDebug: openDebug,
    act2Tick: act2Tick
  };

  win.LIFT = api;
  win.__LIFT__ = api;

  /* ---------------- 启动 ---------------- */

  function init() {
    if (win.localStorage) {
      try {
        var raw = win.localStorage.getItem(KEY);
        if (raw) {
          var snap = JSON.parse(raw);
          if (snap) {
            S.name = snap.name || '';
            S.sound = !!snap.sound;
            S.safe = !!snap.safe;
          }
        }
      } catch (e) { }
    }
    var hash = '';
    try { hash = (win.location && win.location.hash) || ''; } catch (e) { hash = ''; }
    if (/safe/.test(hash)) { S.safe = true; }

    bind();
    applySafe();
    syncSoundBtn();
    renderPanel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 'B1']);
    renderMirror(false);
    paintDisplay('18', '');
    if (el.dispSub) { el.dispSub.textContent = '--'; }
    if (el.panelNote) { el.panelNote.textContent = '1–18 / B1'; }
    paintGrain();
    bootGate();

    var snap2 = readSave();
    if (snap2 && snap2.name) {
      restore(snap2);
    }

    var search = '';
    try { search = (win.location && win.location.search) || ''; } catch (e) { search = ''; }
    if (/[?&]c=1/.test(search)) { openDebug(true); }
  }

  init();
})();
