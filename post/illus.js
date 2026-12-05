/* ==========================================================
   邻驿 · 画面
   ----------------------------------------------------------
   和其余五夜同一套做法：
     1) 用 Canvas 程序化画出来（不引任何图片文件）
     2) 复印件：先画在白纸上 → 半调网点化 → 复印劣化
     3) 监控画面：近黑底 → 亮部剪影 → 扫描线 / 噪点 / 压暗
   所有函数都对「读不到像素」的环境有兜底，
   在无 Canvas 的沙箱里也不会抛异常。
   ========================================================== */
(function () {
  'use strict';

  var BACK = 2;               /* 离屏倍率，画细线用 */
  var PAPER = '#e6e2d6';      /* 与 css 的 --paper 同一色 */
  var INK = '#26231d';

  /* ---------- 小工具 ---------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function ctxOf(cv) {
    if (!cv) return null;
    try { return cv.getContext('2d') || null; } catch (e) { return null; }
  }
  function canvasOf(w, h) {
    try {
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      return c;
    } catch (e) { return null; }
  }
  function setFont(ctx, size, family, weight) {
    ctx.font = (weight || '') + ' ' + size + 'px ' + (family || '"Songti SC","SimSun",serif');
  }
  function text(ctx, s, x, y, size, family, weight, align, color) {
    setFont(ctx, size, family, weight);
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color || INK;
    ctx.fillText(s, x, y);
  }

  /* 一行「手写」：用小短横拼出来，任何字体下都像笔迹 */
  function handLine(ctx, x, y, len, r, opt) {
    opt = opt || {};
    var h = opt.h || 2.1;
    var gap = opt.gap || 3.4;
    var cur = 0;
    var alpha = opt.alpha || 0.72;
    ctx.fillStyle = opt.color || 'rgba(38,35,29,' + alpha + ')';
    while (cur < len) {
      var w = 1.6 + r() * (opt.jitter || 3.2);
      var dy = (r() - 0.5) * 1.5;
      ctx.fillRect(x + cur, y + dy, w, h);
      cur += w + gap + r() * 1.4;
      if (r() < 0.055) cur += 5 + r() * 9;      /* 断笔 / 空格 */
    }
  }

  /* ---------- 半调网点 ---------- */
  function halftone(srcCtx, dstCtx, W, H, cell, seed) {
    var data = null;
    try {
      var img = srcCtx.getImageData(0, 0, W, H);
      data = (img && img.data) ? img.data : null;
    } catch (e) { data = null; }

    dstCtx.fillStyle = PAPER;
    dstCtx.fillRect(0, 0, W, H);

    if (!data || !data.length) {           /* 读不到像素：至少铺一层灰 */
      dstCtx.fillStyle = 'rgba(120,112,96,0.26)';
      dstCtx.fillRect(W * 0.12, H * 0.12, W * 0.76, H * 0.76);
      dstCtx.fillStyle = 'rgba(120,112,96,0.16)';
      dstCtx.fillRect(W * 0.2, H * 0.3, W * 0.6, H * 0.34);
      return;
    }

    var r = mulberry32((seed || 1) * 13 + 5);
    for (var y = 0; y < H; y += cell) {
      for (var x = 0; x < W; x += cell) {
        var sum = 0, n = 0;
        var step = cell / 2.6;
        for (var sy = 0; sy < cell; sy += step) {
          for (var sx = 0; sx < cell; sx += step) {
            var px = (x + sx) | 0, py = (y + sy) | 0;
            if (px >= W) px = W - 1;
            if (py >= H) py = H - 1;
            var o = (py * W + px) * 4;
            sum += 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
            n++;
          }
        }
        var lum = n ? sum / n : 245;
        var d = 1 - lum / 255;
        /* 纸是白的：只有真的暗下来才点网点，否则整页会被染灰 */
        if (d <= 0.12) continue;
        var dd = (d - 0.12) / 0.88;
        var rad = cell * 0.56 * Math.sqrt(dd);
        if (rad < 0.25) continue;
        /* 边缘漏墨：越靠边越淡 */
        var ex = (x + cell * 0.5 - W * 0.5) / (W * 0.66);
        var ey = (y + cell * 0.5 - H * 0.5) / (H * 0.66);
        var e = Math.sqrt(ex * ex + ey * ey);
        var edge = e > 1 ? clamp(1.25 - e * 0.55, 0.5, 1) : 1;
        var g = Math.round(clamp(58 + (1 - dd) * 118, 46, 148));
        dstCtx.fillStyle = 'rgba(' + g + ',' + (g - 2) + ',' + (g - 6) + ',' + (0.92 * edge).toFixed(3) + ')';
        dstCtx.beginPath();
        dstCtx.arc(x + cell * 0.5, y + cell * 0.5, rad, 0, Math.PI * 2);
        dstCtx.fill();
      }
    }
  }

  /* ---------- 复印劣化 ---------- */
  function degrade(ctx, W, H, seed) {
    var r = mulberry32((seed || 1) * 41 + 11);
    var i, specks = Math.floor(W * H * 0.005);
    for (i = 0; i < specks; i++) {
      var x = r() * W, y = r() * H;
      var d = r() < 0.5 ? 0 : 255;
      ctx.fillStyle = 'rgba(' + d + ',' + d + ',' + d + ',' + (0.03 + r() * 0.12).toFixed(3) + ')';
      ctx.fillRect(x, y, 1, 1);
    }
    /* 滚筒拖影 */
    for (i = 0; i < 7; i++) {
      var yy = r() * H, hh = 0.5 + r() * 1.7;
      ctx.fillStyle = 'rgba(88,84,74,' + (0.025 + r() * 0.05).toFixed(3) + ')';
      ctx.fillRect(0, yy, W, hh);
    }
    /* 重影 */
    try {
      ctx.globalAlpha = 0.09;
      ctx.drawImage(ctx.canvas, 1.4, 0.8);
      ctx.globalAlpha = 1;
    } catch (e) { ctx.globalAlpha = 1; }
    /* 一块脏 */
    var bx = W * (0.12 + r() * 0.66), by = H * (0.12 + r() * 0.66);
    var br = W * (0.07 + r() * 0.11);
    var bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    bg.addColorStop(0, 'rgba(96,88,70,0.15)');
    bg.addColorStop(0.6, 'rgba(96,88,70,0.06)');
    bg.addColorStop(1, 'rgba(96,88,70,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    /* 四角压暗 + 整体压灰 */
    var vg = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.28, W * 0.5, H * 0.46, Math.max(W, H) * 0.8);
    vg.addColorStop(0, 'rgba(90,82,64,0)');
    vg.addColorStop(1, 'rgba(90,82,64,0.20)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(230,226,214,0.10)';
    ctx.fillRect(0, 0, W, H);
  }

  /* ---------- 监控画面（不做半调，直接画暗场） ---------- */
  function cctv(ctx, W, H, opt) {
    opt = opt || {};
    var t = opt.time || '20:10';
    var you = opt.you || { x: W * 0.46, y: H * 0.66 };
    var him = opt.him || null;

    ctx.fillStyle = '#070a0b';
    ctx.fillRect(0, 0, W, H);

    /* 后墙的一点点亮 */
    var wall = ctx.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, 'rgba(46,58,62,0.55)');
    wall.addColorStop(0.62, 'rgba(20,27,30,0.30)');
    wall.addColorStop(1, 'rgba(6,9,10,0)');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, W, H);

    /* 货架：四层，每层摞着几个纸箱 —— 箱子要有个头，不能是一条 */
    var rnd = mulberry32(opt.seed || 1);
    var i, y0 = H * 0.26, sh = H * 0.205;
    for (i = 0; i < 4; i++) {
      var sy = y0 + i * sh;
      /* 层板 */
      ctx.fillStyle = 'rgba(150,168,174,0.20)';
      ctx.fillRect(W * 0.05, sy, W * 0.90, Math.max(1, H * 0.004));
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(W * 0.05, sy + Math.max(1, H * 0.004), W * 0.90, Math.max(1, H * 0.006));

      var x = W * 0.075;
      while (x < W * 0.925) {
        var bw = W * (0.050 + rnd() * 0.030);
        var bh = H * (0.040 + rnd() * 0.030);
        var al = 0.085 + rnd() * 0.055;
        if (x + bw > W * 0.925) break;
        /* 箱体 */
        ctx.fillStyle = 'rgba(158,174,180,' + al.toFixed(3) + ')';
        ctx.fillRect(x, sy - bh, bw, bh);
        /* 箱子顶面一道更亮的边 */
        ctx.fillStyle = 'rgba(190,206,212,' + (al * 1.5).toFixed(3) + ')';
        ctx.fillRect(x, sy - bh, bw, Math.max(1, H * 0.004));
        /* 箱子侧面压暗 */
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x + bw - Math.max(1, W * 0.004), sy - bh, Math.max(1, W * 0.004), bh);
        /* 箱子之间的暗缝 */
        x += bw + W * (0.004 + rnd() * 0.006);
      }
    }
    /* 四根立柱 */
    ctx.fillStyle = 'rgba(132,150,158,0.16)';
    for (i = 0; i < 4; i++) ctx.fillRect(W * (0.085 + i * 0.245), y0 - H * 0.05, Math.max(1, W * 0.004), sh * 4.1);

    /* 人：只是几块更亮的东西，没有五官 */
    function fig(p, tall, alpha) {
      var hh = H * (tall ? 0.40 : 0.31);   /* 身高 */
      var hr = hh * 0.105;                 /* 头半径 */
      var sw = hh * 0.215;                 /* 半肩宽 */
      var hy = p.y - hh * 0.900;           /* 头心 */
      var hipY = p.y - hh * 0.46;          /* 胯 */
      var g = ctx.createLinearGradient(0, p.y - hh, 0, p.y);
      g.addColorStop(0, 'rgba(214,230,236,' + alpha + ')');
      g.addColorStop(0.5, 'rgba(172,190,198,' + (alpha * 0.80) + ')');
      g.addColorStop(1, 'rgba(96,116,124,' + (alpha * 0.30) + ')');
      ctx.fillStyle = g;

      /* 头 */
      ctx.beginPath();
      ctx.ellipse(p.x, hy, hr * 0.88, hr, 0, 0, Math.PI * 2);
      ctx.fill();

      /* 躯干：肩最宽，收到腰，平底 */
      ctx.beginPath();
      ctx.moveTo(p.x - hr * 0.44, hy + hr * 0.66);
      ctx.lineTo(p.x + hr * 0.44, hy + hr * 0.66);
      ctx.quadraticCurveTo(p.x + sw * 0.60, hy + hr * 1.75, p.x + sw, hy + hr * 3.5);
      ctx.quadraticCurveTo(p.x + sw * 1.02, hipY, p.x + sw * 0.80, hipY);
      ctx.lineTo(p.x - sw * 0.80, hipY);
      ctx.quadraticCurveTo(p.x - sw * 1.02, hipY, p.x - sw, hy + hr * 3.5);
      ctx.quadraticCurveTo(p.x - sw * 0.60, hy + hr * 1.75, p.x - hr * 0.44, hy + hr * 0.66);
      ctx.closePath();
      ctx.fill();

      /* 两条腿：中间留出背景，才看得出是站着的人 */
      var lw = sw * 0.62;
      var lg = ctx.createLinearGradient(0, hipY, 0, p.y);
      lg.addColorStop(0, 'rgba(150,170,180,' + (alpha * 0.86) + ')');
      lg.addColorStop(1, 'rgba(88,106,114,' + (alpha * 0.16) + ')');
      ctx.fillStyle = lg;
      ctx.fillRect(p.x - lw - sw * 0.10, hipY - hh * 0.012, lw, p.y - hipY + hh * 0.012);
      ctx.fillRect(p.x + sw * 0.10, hipY - hh * 0.012, lw, p.y - hipY + hh * 0.012);
    }
    if (him) fig(him, false, him.alpha === undefined ? 0.20 : him.alpha);
    fig(you, true, 0.34);

    /* 地上一道反光 */
    var fl = ctx.createLinearGradient(0, H * 0.70, 0, H);
    fl.addColorStop(0, 'rgba(120,150,160,0.10)');
    fl.addColorStop(1, 'rgba(120,150,160,0)');
    ctx.fillStyle = fl;
    ctx.fillRect(0, H * 0.70, W, H * 0.30);

    /* 扫描线 */
    for (i = 0; i < H; i += 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      ctx.fillRect(0, i, W, 1);
    }
    /* 噪 */
    var r = mulberry32((opt.seed || 1) * 7 + 3);
    var n = Math.floor(W * H * 0.004);
    for (i = 0; i < n; i++) {
      ctx.fillStyle = 'rgba(200,220,226,' + (r() * 0.16).toFixed(3) + ')';
      ctx.fillRect(r() * W, r() * H, 1, 1);
    }
    /* 压暗边角 */
    var vg = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.22, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    /* 角标与时间 */
    setFont(ctx, 9, '"Cascadia Mono","Consolas",monospace');
    ctx.fillStyle = 'rgba(178,206,214,0.62)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CH-04', 10, 9);
    ctx.textAlign = 'right';
    ctx.fillText(t, W - 10, 9);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(210,80,64,0.55)';
    ctx.beginPath();
    ctx.arc(11, H - 12, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(178,206,214,0.40)';
    ctx.fillText('REC', 18, H - 9);
  }

  /* ==========================================================
     画面一：门口那张 A4 纸
     ========================================================== */
  function paintNotice(ctx, W, H) {
    var r = mulberry32(19);
    ctx.fillStyle = '#f2eee4';
    ctx.fillRect(0, 0, W, H);

    /* 纸边压暗 */
    ctx.strokeStyle = 'rgba(90,84,70,0.30)';
    ctx.lineWidth = 1;
    ctx.strokeRect(1, 1, W - 2, H - 2);

    text(ctx, '营 业 时 间', W / 2, H * 0.16, Math.round(W * 0.10), '"Songti SC","SimSun",serif', 'bold', 'center');
    ctx.fillStyle = 'rgba(38,35,29,0.14)';
    ctx.fillRect(W * 0.16, H * 0.185, W * 0.68, 1);

    text(ctx, '08:00 — 22:00', W / 2, H * 0.26, Math.round(W * 0.085), '"Cascadia Mono","Consolas",monospace', '', 'center');
    text(ctx, '（含节假日）', W / 2, H * 0.305, Math.round(W * 0.042), '"Songti SC","SimSun",serif', '', 'center');

    var lines = [
      ['自 助 取 件 · 请 勿 代 领', 0.40],
      ['超 期 未 取 的 件 转 人 工 窗 口', 0.455],
      ['在 柜 内 超 过 三 十 天 的 件', 0.505],
      ['我 们 会 统 一 清 理', 0.555]
    ];
    var i;
    for (i = 0; i < lines.length; i++) {
      handLine(ctx, W * 0.14, H * lines[i][1], W * 0.70 * (i === 0 ? 1 : 0.86), r, { alpha: 0.62, h: 2.4, gap: 4.2 });
    }

    /* 被红笔加的一行 */
    handLine(ctx, W * 0.16, H * 0.645, W * 0.60, r, { color: 'rgba(150,46,36,0.62)', h: 2.6, gap: 4.6 });
    ctx.strokeStyle = 'rgba(150,46,36,0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(W * 0.155, H * 0.655);
    ctx.lineTo(W * 0.78, H * 0.652);
    ctx.stroke();

    /* 电话与落款 */
    text(ctx, '物 业 值 班  4 0 4 — 0 4 0 4', W * 0.5, H * 0.735, Math.round(W * 0.040), '"Cascadia Mono","Consolas",monospace', '', 'center');
    text(ctx, '邻 驿 · 西 环 路 4 0 4 号', W * 0.5, H * 0.795, Math.round(W * 0.045), '"Songti SC","SimSun",serif', '', 'center');

    /* 雨泡过的水渍 */
    for (i = 0; i < 5; i++) {
      var bx = W * (0.10 + r() * 0.80), by = H * (0.10 + r() * 0.80);
      var br = W * (0.05 + r() * 0.15);
      var g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, 'rgba(150,140,110,0.10)');
      g.addColorStop(0.7, 'rgba(150,140,110,0.05)');
      g.addColorStop(1, 'rgba(150,140,110,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    /* 折痕 */
    ctx.fillStyle = 'rgba(120,112,96,0.13)';
    ctx.fillRect(W * 0.505, 0, 1.4, H);
    ctx.fillStyle = 'rgba(120,112,96,0.09)';
    ctx.fillRect(0, H * 0.495, W, 1.2);

    /* 四角胶带 */
    var tape = [[0.02, 0.02, 0.26, 0.045], [0.98, 0.03, 0.24, 0.045], [0.03, 0.96, 0.22, 0.04], [0.97, 0.95, 0.20, 0.04]];
    for (i = 0; i < tape.length; i++) {
      ctx.fillStyle = 'rgba(196,188,160,0.42)';
      ctx.fillRect(W * (tape[i][0] - tape[i][2] / 2), H * (tape[i][1] - tape[i][3] / 2), W * tape[i][2], H * tape[i][3]);
    }
  }

  /* ==========================================================
     画面二：滞留簿 · 2019 年那一页（扫描件）
     ========================================================== */
  function paintRegister(ctx, W, H) {
    var r = mulberry32(43);
    ctx.fillStyle = '#f0ece1';
    ctx.fillRect(0, 0, W, H);

    /* 装订线 */
    ctx.fillStyle = 'rgba(120,112,96,0.18)';
    ctx.fillRect(W * 0.085, 0, 1.4, H);

    text(ctx, '滞留件登记　第 九 本', W * 0.5, H * 0.115, Math.round(W * 0.040), '"Songti SC","SimSun",serif', 'bold', 'center');
    text(ctx, '2 0 1 9', W * 0.83, H * 0.115, Math.round(W * 0.038), '"Cascadia Mono","Consolas",monospace', '', 'center');

    /* 表头 */
    var cols = [0.10, 0.28, 0.52, 0.72, 0.90];
    var head = ['序号', '格口', '寄存日期', '天数', '经手'];
    var i;
    text(ctx, head[0], W * cols[0], H * 0.175, Math.round(W * 0.026), '"Songti SC","SimSun",serif');
    text(ctx, head[1], W * cols[1], H * 0.175, Math.round(W * 0.026), '"Songti SC","SimSun",serif');
    text(ctx, head[2], W * cols[2], H * 0.175, Math.round(W * 0.026), '"Songti SC","SimSun",serif');
    text(ctx, head[3], W * cols[3], H * 0.175, Math.round(W * 0.026), '"Songti SC","SimSun",serif');
    text(ctx, head[4], W * cols[4] - W * 0.03, H * 0.175, Math.round(W * 0.026), '"Songti SC","SimSun",serif');

    /* 格线 + 手写行 */
    var rowY = H * 0.205, rowH = H * 0.062, rows = 11;
    for (i = 0; i <= rows; i++) {
      ctx.fillStyle = 'rgba(90,120,130,' + (i === 0 ? 0.30 : 0.16) + ')';
      ctx.fillRect(W * 0.095, rowY + i * rowH, W * 0.80, 1);
    }
    for (i = 0; i < rows; i++) {
      var y = rowY + i * rowH + rowH * 0.66;
      text(ctx, String(i + 1), W * cols[0] + W * 0.006, y, Math.round(W * 0.024), '"Cascadia Mono","Consolas",monospace', '', 'left', 'rgba(38,35,29,0.66)');
      /* 格口号：两位数，偶尔补成三位 */
      var no = String(1 + Math.floor(r() * 30));
      if (no.length < 2) no = '0' + no;
      var is404 = (i === 5);
      text(ctx, is404 ? '404' : no, W * cols[1] + W * 0.008, y, Math.round(W * 0.026),
        '"Songti SC","SimSun",serif', '', 'left',
        is404 ? 'rgba(150,46,36,0.86)' : 'rgba(38,35,29,0.70)');
      /* 日期 */
      var mm = 1 + Math.floor(r() * 12), dd = 1 + Math.floor(r() * 28);
      text(ctx, '2019-' + (mm < 10 ? '0' : '') + mm + '-' + (dd < 10 ? '0' : '') + dd,
        W * cols[2], y, Math.round(W * 0.022), '"Cascadia Mono","Consolas",monospace', '', 'left', 'rgba(38,35,29,0.62)');
      /* 天数 */
      text(ctx, is404 ? '4 0 4' : String(28 + Math.floor(r() * 240)), W * cols[3] + W * 0.012, y,
        Math.round(W * 0.024), '"Cascadia Mono","Consolas",monospace', '', 'left',
        is404 ? 'rgba(150,46,36,0.80)' : 'rgba(38,35,29,0.65)');
      /* 经手：笔迹 */
      handLine(ctx, W * cols[4] - W * 0.02, y - H * 0.008, W * 0.10, r, { alpha: 0.60, h: 1.9, gap: 3.0 });
    }

    /* 红笔圈住 404 那一行 */
    ctx.strokeStyle = 'rgba(150,46,36,0.62)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(W * 0.215, rowY + 5 * rowH + rowH * 0.48, W * 0.075, rowH * 0.52, -0.02, 0, Math.PI * 2);
    ctx.stroke();
    /* 边上一个红字 */
    text(ctx, '空 柜', W * 0.93, rowY + 5 * rowH + rowH * 0.66, Math.round(W * 0.024),
      '"Songti SC","SimSun",serif', '', 'left', 'rgba(150,46,36,0.70)');

    /* 右下角页码 */
    text(ctx, '第 9 页', W * 0.84, H * 0.955, Math.round(W * 0.024), '"Songti SC","SimSun",serif', '', 'center', 'rgba(38,35,29,0.55)');
  }

  /* ==========================================================
     画面三：面单（热敏打印件）
     ========================================================== */
  function paintLabel(ctx, W, H) {
    var r = mulberry32(77);
    ctx.fillStyle = '#efeade';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(70,66,56,0.42)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(W * 0.045, H * 0.055, W * 0.91, H * 0.89);

    text(ctx, '邻驿　自提柜　面单', W * 0.075, H * 0.135, Math.round(W * 0.040), '"Songti SC","SimSun",serif', 'bold');
    ctx.fillStyle = 'rgba(70,66,56,0.36)';
    ctx.fillRect(W * 0.045, H * 0.165, W * 0.91, 1);

    /* 条码 */
    var bx = W * 0.065, by2 = H * 0.195, bh = H * 0.30;
    var cur = bx;
    while (cur < W * 0.40) {
      var w = r() < 0.34 ? 1 : (1.4 + r() * 2.4);
      if (r() < 0.80) {
        ctx.fillStyle = 'rgba(30,28,24,0.88)';
        ctx.fillRect(cur, by2, w, bh);
      }
      cur += w + 1.2 + r() * 2.2;
    }
    text(ctx, 'X Y - 4 0 4 - 2 0 2 5 1 0 2 8', W * 0.065, H * 0.545, Math.round(W * 0.021),
      '"Cascadia Mono","Consolas",monospace', '', 'left', 'rgba(30,28,24,0.75)');

    /* 右侧：格口 404 */
    text(ctx, '格 口', W * 0.46, H * 0.255, Math.round(W * 0.030), '"Songti SC","SimSun",serif', '', 'left', 'rgba(30,28,24,0.72)');
    text(ctx, '4 0 4', W * 0.455, H * 0.425, Math.round(W * 0.105), '"Cascadia Mono","Consolas",monospace', 'bold', 'left', 'rgba(24,22,18,0.92)');
    text(ctx, '（本机无此格口）', W * 0.47, H * 0.475, Math.round(W * 0.022), '"Songti SC","SimSun",serif', '', 'left', 'rgba(120,40,32,0.75)');

    /* 表格 */
    var rows = [['寄件人', '沈 玉 兰'], ['收件人', '阿 原'], ['备注', '给 孩 子']];
    var i, ry = H * 0.60;
    for (i = 0; i < rows.length; i++) {
      ctx.fillStyle = 'rgba(70,66,56,0.20)';
      ctx.fillRect(W * 0.065, ry + i * H * 0.082, W * 0.87, 1);
      text(ctx, rows[i][0], W * 0.075, ry + i * H * 0.082 + H * 0.050, Math.round(W * 0.028),
        '"Songti SC","SimSun",serif', '', 'left', 'rgba(30,28,24,0.62)');
      text(ctx, rows[i][1], W * 0.28, ry + i * H * 0.082 + H * 0.050, Math.round(W * 0.030),
        '"Songti SC","SimSun",serif', 'bold', 'left', 'rgba(24,22,18,0.86)');
    }
    ctx.fillStyle = 'rgba(70,66,56,0.20)';
    ctx.fillRect(W * 0.065, ry + rows.length * H * 0.082, W * 0.87, 1);

    /* 滞留章 */
    ctx.save();
    ctx.translate(W * 0.735, H * 0.795);
    ctx.rotate(-0.13);
    ctx.strokeStyle = 'rgba(150,46,36,0.60)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, W * 0.098, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(0, 0, W * 0.082, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, '滞留', 0, W * 0.012, Math.round(W * 0.046), '"Songti SC","SimSun",serif', 'bold', 'center', 'rgba(150,46,36,0.72)');
    text(ctx, '4 0 4 天', 0, W * 0.052, Math.round(W * 0.022), '"Cascadia Mono","Consolas",monospace', '', 'center', 'rgba(150,46,36,0.60)');
    ctx.restore();

    /* 热敏纸的纵向走纸痕 */
    for (i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(120,112,96,' + (r() * 0.045).toFixed(3) + ')';
      ctx.fillRect(r() * W, 0, 0.8, H);
    }
  }

  /* ==========================================================
     画面四：包裹里那张照片（一张被复印过的婴儿照）
     ========================================================== */
  function paintBaby(ctx, W, H) {
    var r = mulberry32(113);
    /* 相纸 */
    ctx.fillStyle = '#f0ebdf';
    ctx.fillRect(0, 0, W, H);

    /* 画面区：高调，几乎过曝 —— 只有这样半调化之后才看得出是一张照片 */
    var px = W * 0.085, py = H * 0.065, pw = W * 0.83, ph = H * 0.72;
    var g = ctx.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, '#d9d4c8');
    g.addColorStop(0.55, '#c4bdb0');
    g.addColorStop(1, '#a49d90');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);

    /* 布纹 */
    var i;
    for (i = 0; i < ph; i += 4) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(px, py + i, pw, 1);
    }

    /* 襁褓：一团更亮的布 */
    ctx.fillStyle = 'rgba(246,242,232,0.72)';
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.10, py + ph);
    ctx.quadraticCurveTo(px + pw * 0.16, py + ph * 0.46, px + pw * 0.46, py + ph * 0.42);
    ctx.quadraticCurveTo(px + pw * 0.82, py + ph * 0.42, px + pw * 0.88, py + ph);
    ctx.closePath();
    ctx.fill();

    /* 头 */
    var hx = px + pw * 0.50, hy = py + ph * 0.30, hr = pw * 0.175;
    var hg = ctx.createRadialGradient(hx - hr * 0.3, hy - hr * 0.35, hr * 0.1, hx, hy, hr * 1.28);
    hg.addColorStop(0, 'rgba(252,250,244,0.95)');
    hg.addColorStop(0.72, 'rgba(232,226,214,0.86)');
    hg.addColorStop(1, 'rgba(176,170,158,0.36)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(hx, hy, hr * 1.02, hr * 1.14, 0, 0, Math.PI * 2);
    ctx.fill();

    /* 五官：几乎看不见，只有三块极淡的暗 */
    ctx.fillStyle = 'rgba(120,112,100,0.30)';
    ctx.beginPath();
    ctx.ellipse(hx - hr * 0.40, hy + hr * 0.08, hr * 0.16, hr * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(hx + hr * 0.40, hy + hr * 0.08, hr * 0.16, hr * 0.075, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,112,100,0.26)';
    ctx.beginPath();
    ctx.ellipse(hx, hy + hr * 0.52, hr * 0.20, hr * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();

    /* 一只手：从襁褓里伸出来 */
    ctx.fillStyle = 'rgba(250,246,238,0.80)';
    ctx.beginPath();
    ctx.ellipse(px + pw * 0.68, py + ph * 0.72, pw * 0.052, ph * 0.034, 0.2, 0, Math.PI * 2);
    ctx.fill();

    /* 曝光过度的一块 */
    var bl = ctx.createRadialGradient(px + pw * 0.72, py + ph * 0.16, 0, px + pw * 0.72, py + ph * 0.16, pw * 0.34);
    bl.addColorStop(0, 'rgba(255,255,252,0.62)');
    bl.addColorStop(1, 'rgba(255,255,252,0)');
    ctx.fillStyle = bl;
    ctx.fillRect(px, py, pw, ph);

    /* 相纸边与暗角 */
    ctx.strokeStyle = 'rgba(110,102,88,0.34)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px, py, pw, ph);
    ctx.fillStyle = 'rgba(140,132,116,0.080)';
    ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);

    /* 底下一行铅笔字：被人写过又擦掉 */
    handLine(ctx, W * 0.16, H * 0.845, W * 0.52, r, { alpha: 0.24, h: 1.8, gap: 3.6 });
    /* 撕掉的角 */
    ctx.fillStyle = '#e6e2d6';
    ctx.beginPath();
    ctx.moveTo(W * 0.955, H * 0.80);
    ctx.lineTo(W, H * 0.72);
    ctx.lineTo(W, H);
    ctx.lineTo(W * 0.88, H);
    ctx.closePath();
    ctx.fill();
  }

  /* ==========================================================
     画面五：柜面正视图（三十格的正面照，复印）
     ========================================================== */
  function paintWall(ctx, W, H) {
    var r = mulberry32(97);
    ctx.fillStyle = '#6f6c66';
    ctx.fillRect(0, 0, W, H);

    /* 柜体 */
    var bx = W * 0.07, by = H * 0.10, bw = W * 0.86, bh = H * 0.78;
    ctx.fillStyle = '#c9c5ba';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(40,38,34,0.55)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(bx, by, bw, bh);

    /* 六排五列 */
    var cols = 5, rows = 6;
    var i, j;
    var pw = bw / cols, phh = bh / rows;
    for (i = 0; i < rows; i++) {
      for (j = 0; j < cols; j++) {
        var x = bx + j * pw + pw * 0.10;
        var y = by + i * phh + phh * 0.12;
        var w = pw * 0.80, h = phh * 0.76;
        var n = i * cols + j + 1;
        /* 04 那一格：空的，比别的更亮 */
        var hot = (n === 4);
        ctx.fillStyle = hot ? 'rgba(240,238,230,0.92)' : 'rgba(168,164,154,0.55)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(40,38,34,0.50)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, h);
        /* 门把手 */
        ctx.fillStyle = 'rgba(40,38,34,0.45)';
        ctx.fillRect(x + w * 0.62, y + h * 0.46, w * 0.16, 1.6);
        /* 编号 */
        var s = n < 10 ? '0' + n : String(n);
        text(ctx, s, x + w * 0.12, y + h * 0.78, Math.round(w * 0.24),
          '"Cascadia Mono","Consolas",monospace', '', 'left', 'rgba(40,38,34,0.62)');
        if (hot) {
          /* 那一格门缝里透出来的一点光 */
          var g = ctx.createLinearGradient(x, y + h, x, y);
          g.addColorStop(0, 'rgba(96,150,196,0.30)');
          g.addColorStop(1, 'rgba(96,150,196,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x + 2, y + h * 0.35, w - 4, h * 0.65);
        }
      }
    }

    /* 顶上一块牌子 */
    ctx.fillStyle = 'rgba(232,228,216,0.85)';
    ctx.fillRect(W * 0.22, H * 0.035, W * 0.56, H * 0.045);
    ctx.strokeStyle = 'rgba(40,38,34,0.45)';
    ctx.strokeRect(W * 0.22, H * 0.035, W * 0.56, H * 0.045);
    text(ctx, '本 口 编 至 0 3 0', W * 0.50, H * 0.068, Math.round(W * 0.026),
      '"Songti SC","SimSun",serif', '', 'center', 'rgba(30,28,24,0.72)');

    /* 地面与墙 */
    ctx.fillStyle = 'rgba(52,50,46,0.42)';
    ctx.fillRect(0, by + bh, W, H - (by + bh));
    for (i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(210,206,196,0.06)';
      ctx.fillRect(W * (0.02 + i * 0.17), by + bh, W * 0.13, H - (by + bh));
    }
    /* 光斑：从左上方下来 */
    var lg = ctx.createRadialGradient(W * 0.30, H * 0.06, 0, W * 0.30, H * 0.06, W * 0.70);
    lg.addColorStop(0, 'rgba(255,255,246,0.30)');
    lg.addColorStop(1, 'rgba(255,255,246,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    /* 噪点，让它像监控截图 */
    for (i = 0; i < Math.floor(W * H * 0.0025); i++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (r() * 0.07).toFixed(3) + ')';
      ctx.fillRect(r() * W, r() * H, 1, 1);
    }
  }

  /* ==========================================================
     画面六：出生证明的一角（复印 + 红笔涂改）
     ========================================================== */
  function paintCert(ctx, W, H) {
    var r = mulberry32(151);
    ctx.fillStyle = '#f1ede2';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(70,66,56,0.34)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(W * 0.05, H * 0.07, W * 0.90, H * 0.86);

    text(ctx, '出 生 医 学 证 明', W * 0.5, H * 0.19, Math.round(W * 0.052), '"Songti SC","SimSun",serif', 'bold', 'center');
    ctx.fillStyle = 'rgba(70,66,56,0.30)';
    ctx.fillRect(W * 0.08, H * 0.225, W * 0.84, 1);

    /* 三栏表格 */
    var rows = [
      ['姓　　名', '阿　原'],
      ['出生时间', '　　　　　　　　时　　分'],
      ['出生地点', '县 人 民 医 院　产 科'],
      ['母亲姓名', '沈 玉 兰'],
      ['送养情况', '未 成 活']
    ];
    var i, ry = H * 0.29, rh = H * 0.115;
    for (i = 0; i < rows.length; i++) {
      ctx.fillStyle = 'rgba(70,66,56,0.20)';
      ctx.fillRect(W * 0.08, ry + i * rh, W * 0.84, 1);
      text(ctx, rows[i][0], W * 0.105, ry + i * rh + rh * 0.62, Math.round(W * 0.030),
        '"Songti SC","SimSun",serif', '', 'left', 'rgba(30,28,24,0.60)');
      text(ctx, rows[i][1], W * 0.375, ry + i * rh + rh * 0.62, Math.round(W * 0.032),
        '"Songti SC","SimSun",serif', '', 'left', 'rgba(24,22,18,0.88)');
    }
    ctx.fillStyle = 'rgba(70,66,56,0.20)';
    ctx.fillRect(W * 0.08, ry + rows.length * rh, W * 0.84, 1);

    /* 「未成活」被黑笔涂掉 */
    ctx.fillStyle = 'rgba(26,24,20,0.90)';
    var tx = W * 0.375, ty = ry + 4 * rh + rh * 0.30;
    for (i = 0; i < 13; i++) {
      ctx.save();
      ctx.translate(tx + W * 0.021 * i, ty + rh * 0.22);
      ctx.rotate(-0.22 + r() * 0.44);
      ctx.fillRect(0, 0, W * 0.030, rh * 0.34);
      ctx.restore();
    }
    /* 涂痕边上补写的两个字 */
    handLine(ctx, W * 0.66, ry + 4 * rh + rh * 0.60, W * 0.16, r, { color: 'rgba(150,46,36,0.72)', h: 2.4, gap: 4.0 });

    /* 红笔：出生时间被划了一道 */
    ctx.strokeStyle = 'rgba(150,46,36,0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(W * 0.36, ry + 1 * rh + rh * 0.52);
    ctx.lineTo(W * 0.96, ry + 1 * rh + rh * 0.44);
    ctx.stroke();

    /* 一处印章残角 */
    ctx.strokeStyle = 'rgba(150,46,36,0.34)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(W * 0.86, H * 0.90, W * 0.075, Math.PI * 0.92, Math.PI * 1.55);
    ctx.stroke();

    /* 复印的纵向脏线 */
    for (i = 0; i < 26; i++) {
      ctx.fillStyle = 'rgba(90,84,70,' + (r() * 0.05).toFixed(3) + ')';
      ctx.fillRect(r() * W, 0, 0.9, H);
    }
  }

  /* ==========================================================
     组装：白纸画 → 半调 → 劣化
     ========================================================== */
  var PAINT = {
    notice: paintNotice,
    register: paintRegister,
    label: paintLabel,
    baby: paintBaby,
    wall: paintWall,
    cert: paintCert
  };
  var SIZE = {
    notice: [300, 400],
    register: [480, 320],
    label: [420, 300],
    baby: [240, 300],
    wall: [400, 300],
    cert: [420, 280]
  };

  function photo(cv, kind, opt) {
    opt = opt || {};
    var size = SIZE[kind] || [400, 300];
    var W = size[0], H = size[1];
    var paint = PAINT[kind];
    if (!paint) return;
    cv.width = Math.round(W * BACK);
    cv.height = Math.round(H * BACK);
    if (cv.style) { cv.style.width = '100%'; cv.style.height = 'auto'; }

    var ctx = ctxOf(cv);
    if (!ctx) return;
    var src = canvasOf(W * BACK, H * BACK);
    var sctx = ctxOf(src);

    if (!sctx) {                 /* 没有离屏能力：只铺纸色 */
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, cv.width, cv.height);
      return;
    }
    sctx.save();
    sctx.scale(BACK, BACK);
    try { paint(sctx, W, H); } catch (e) { /* 画坏了也别炸 */ }
    sctx.restore();

    halftone(sctx, ctx, cv.width, cv.height, 5 * BACK / 2, opt.seed || 1);
    degrade(ctx, cv.width, cv.height, opt.seed || 1);
  }

  function draw(cv, kind, opt) {
    if (!cv) return;
    try {
      if (kind === 'cctv' || kind === 'ctv') {
        var W = 560, H = 360;
        cv.width = W; cv.height = H;
        if (cv.style) { cv.style.width = '100%'; cv.style.height = 'auto'; }
        var c = ctxOf(cv);
        if (c) cctv(c, W, H, opt || {});
        return;
      }
      photo(cv, kind, opt || {});
    } catch (e) { /* 静默 */ }
  }

  /* 空的格口：纯线稿，用 SVG 画，和 lost 的空缺人像同一路数 */
  var SLOT_SVG = '<svg viewBox="0 0 100 120" fill="none" stroke="currentColor" ' +
    'stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
    '<rect x="12" y="10" width="76" height="100" rx="3"/>' +
    '<rect x="20" y="18" width="60" height="84" rx="2" stroke-dasharray="4 4" opacity=".55"/>' +
    '<path d="M50 44v22M50 74v2" opacity=".85"/>' +
    '<path d="M30 104h40" opacity=".4"/>' +
    '</svg>';

  window.ILLUS = {
    BACK: BACK,
    draw: draw,
    cctv: cctv,
    photo: photo,
    slotSvg: function () { return SLOT_SVG; },
    kinds: ['notice', 'register', 'label', 'baby', 'wall', 'cert', 'cctv']
  };
})();
