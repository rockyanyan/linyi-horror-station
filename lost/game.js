/* =============================================================
   寻人启事 · lost
   城西街道第四公告栏
   -------------------------------------------------------------
   纯静态。零外部请求。file:// 直接可开。
   人像全部由 Canvas 现场绘制，并做复印机劣化处理。
   ============================================================= */
(function () {
'use strict';
/* 0. 常量 */
var STORE_KEY   = 'h5_lost_v1';
var STATE_VER   = 1;
var TAIL_KEY    = '417';          // 主线索编号后三位
var TAIL_DECOY  = '216';          // 干扰组：两次登记的同一个人
var TOTAL_BOARD = 22;
/* 1. 小工具 */
function $(id) {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  return document.getElementById(id);
}
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}
/* 确定性随机：同一 seed 永远画出同一张脸 */
function mulberry32(a) {
  a = a >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/* 日期 */
function todayParts() {
  var d = new Date();
  return {
    y: d.getFullYear(),
    m: d.getMonth() + 1,
    d: d.getDate(),
    w: d.getDay(),
    iso: d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
  };
}
var WEEK = ['日', '一', '二', '三', '四', '五', '六'];
function cnDate(iso) {
  if (!iso) return '—';
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(iso));
  if (!m) return String(iso);
  return m[1] + '年' + parseInt(m[2], 10) + '月' + parseInt(m[3], 10) + '日';
}
function shortDate(iso) {
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(iso || ''));
  if (!m) return String(iso || '—');
  return m[1] + '.' + pad2(parseInt(m[2], 10)) + '.' + pad2(parseInt(m[3], 10));
}
function yearOf(iso) {
  var m = /^(\d{4})/.exec(String(iso || ''));
  return m ? m[1] : '';
}
function toNum(iso) {
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(iso || ''));
  if (!m) return 0;
  return parseInt(m[1], 10) * 10000 + parseInt(m[2], 10) * 100 + parseInt(m[3], 10);
}
function tailOf(no) {
  return String(no || '').replace(/[^\d]/g, '').slice(-3);
}
/* 2. 人像参数 */
var HAIRS  = ['crop', 'short', 'bob', 'long', 'bun', 'wave', 'bald'];
var COLLARS = ['suit', 'shirt', 'round', 'coat', 'none'];
/*
  face 对象全部由 seed 决定。
  ageShift 只影响绘制时的"老去/回春"，不改 seed，
  所以同一个人可以反复重绘而不变成另一个人。
*/
function makeFace(seed) {
  var r = mulberry32(seed);
  var f = {};
  f.seed = seed;
  f.w = 0.86 + r() * 0.17;          // 脸宽
  f.h = 0.93 + r() * 0.13;          // 脸长
  f.chin = 0.12 + r() * 0.42;       // 下巴收窄
  f.hair = pick(r, HAIRS);
  f.hairline = 0.16 + r() * 0.10;
  f.beard = r() < 0.30 ? (r() < 0.55 ? 1 : 2) : 0;
  f.glasses = r() < 0.34 ? (r() < 0.6 ? 'rect' : 'round') : '';
  f.collar = pick(r, COLLARS);
  f.browTilt = -0.5 + r();          // -0.5 八字 / +0.5 倒八
  f.browWeight = 0.7 + r() * 0.7;
  f.eyeGap = 0.92 + r() * 0.20;
  f.eyeSize = 0.78 + r() * 0.46;
  f.noseLen = 0.90 + r() * 0.24;
  f.mouthW = 0.84 + r() * 0.30;
  f.mouthDrop = -0.10 + r() * 0.20;
  f.tilt = -0.035 + r() * 0.07;
  f.ear = 0.7 + r() * 0.5;
  f.shade = 0.78 + r() * 0.34;
  f.gray = r() < 0.30 ? 1 : 0;
  return f;
}
/* 3. 人像绘制（复印机劣化）
   -------------------------------------------------------------
   流程：
     a) 在离屏画布上画一张几何化的人像（灰阶）
     b) 读出像素，做半调网点化
     c) 叠噪点 / 横向条纹 / 脏污 / 边角压暗
     d) 整体提亮压灰，降低对比 */
var PW = 160, PH = 200;     // 逻辑尺寸
var BACK = 2;               // 背板倍率
function canvasOf(w, h) {
  var c = null;
  try { c = document.createElement('canvas'); } catch (e) { c = null; }
  if (!c) return null;
  c.width = w; c.height = h;
  return c;
}
function ctxOf(c) {
  if (!c || !c.getContext) return null;
  try { return c.getContext('2d'); } catch (e) { return null; }
}
/* ---- 灰阶源图 ---- */
function paintFace(ctx, W, H, f, ageShift) {
  var r = mulberry32(f.seed * 7 + 13);
  var cx = W * 0.5;
  var cy = H * 0.435;
  var rx = W * 0.208 * f.w;
  var ry = H * 0.250 * f.h;
  /* 背景：不均匀的浅灰 */
  var bg = ctx.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, '#e8e3d6');
  bg.addColorStop(0.55, '#dcd6c7');
  bg.addColorStop(1, '#c9c3b3');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  /* 拍摄背景上的旧布纹 */
  ctx.strokeStyle = 'rgba(120,116,104,0.10)';
  ctx.lineWidth = 1;
  for (var i = 0; i < 14; i++) {
    var yy = (i * 17 + 5) % H;
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(W, yy);
    ctx.stroke();
  }
  /* 肩膀 */
  var shTop = cy + ry * 1.26;
  ctx.fillStyle = '#8b877b';
  ctx.beginPath();
  ctx.moveTo(-W * 0.06, H * 1.02);
  ctx.quadraticCurveTo(cx - W * 0.30, shTop + H * 0.02, cx - W * 0.135, shTop - H * 0.005);
  ctx.lineTo(cx + W * 0.135, shTop - H * 0.005);
  ctx.quadraticCurveTo(cx + W * 0.30, shTop + H * 0.02, W * 1.06, H * 1.02);
  ctx.closePath();
  ctx.fill();
  /* 衣领 */
  drawCollar(ctx, W, H, f, cx, shTop);
  /* 脖子 */
  ctx.fillStyle = '#b9b4a6';
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.42, cy + ry * 0.80);
  ctx.lineTo(cx - rx * 0.48, shTop + 2);
  ctx.lineTo(cx + rx * 0.48, shTop + 2);
  ctx.lineTo(cx + rx * 0.42, cy + ry * 0.80);
  ctx.closePath();
  ctx.fill();
  /* 脖子阴影 */
  ctx.fillStyle = 'rgba(90,86,78,0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.86, rx * 0.52, ry * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  /* 耳朵 */
  ctx.fillStyle = '#c8c2b3';
  [-1, 1].forEach(function (s) {
    ctx.beginPath();
    ctx.ellipse(cx + s * rx * 0.97, cy + ry * 0.10, rx * 0.13 * f.ear, ry * 0.20 * f.ear, 0, 0, Math.PI * 2);
    ctx.fill();
  });
  /* 脸 */
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.tilt);
  ctx.translate(-cx, -cy);
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy - ry * 0.30);
  ctx.bezierCurveTo(cx - rx * 1.02, cy + ry * 0.42, cx - rx * (0.52 + f.chin * 0.24), cy + ry * 0.99, cx, cy + ry);
  ctx.bezierCurveTo(cx + rx * (0.52 + f.chin * 0.24), cy + ry * 0.99, cx + rx * 1.02, cy + ry * 0.42, cx + rx, cy - ry * 0.30);
  ctx.bezierCurveTo(cx + rx * 0.98, cy - ry * 0.96, cx - rx * 0.98, cy - ry * 0.96, cx - rx, cy - ry * 0.30);
  ctx.closePath();
  var fg = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  fg.addColorStop(0, '#dcd6c6');
  fg.addColorStop(0.5, '#cfc8b8');
  fg.addColorStop(1, '#bdb6a5');
  ctx.fillStyle = fg;
  ctx.fill();
  /* 脸的暗侧 */
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(96,90,80,0.20)';
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.68, cy + ry * 0.10, rx * 0.55, ry * 0.85, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  /* 头发 */
  drawHair(ctx, W, H, f, cx, cy, rx, ry, ageShift);
  /* 眉 */
  var by = cy - ry * 0.20;
  ctx.strokeStyle = '#4a4740';
  ctx.lineWidth = Math.max(1.6, W * 0.011 * f.browWeight);
  ctx.lineCap = 'round';
  [-1, 1].forEach(function (s) {
    var bx = cx + s * rx * 0.40 * f.eyeGap;
    ctx.beginPath();
    ctx.moveTo(bx - s * rx * 0.19, by + s * f.browTilt * ry * 0.05 + ry * 0.02);
    ctx.quadraticCurveTo(bx, by - ry * 0.045, bx + s * rx * 0.20, by + ry * 0.012 - s * f.browTilt * ry * 0.05);
    ctx.stroke();
  });
  /* 眼 */
  var ey = cy - ry * 0.015;
  [-1, 1].forEach(function (s) {
    var ex = cx + s * rx * 0.40 * f.eyeGap;
    var ew = rx * 0.20 * f.eyeSize;
    var eh = ry * 0.075 * f.eyeSize;
    ctx.fillStyle = '#e6e2d6';
    ctx.beginPath();
    ctx.ellipse(ex, ey, ew, eh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2c2a26';
    ctx.beginPath();
    ctx.ellipse(ex + s * ew * 0.05, ey, ew * 0.44, eh * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    /* 上眼睑 */
    ctx.strokeStyle = '#39362f';
    ctx.lineWidth = Math.max(1.4, W * 0.010);
    ctx.beginPath();
    ctx.moveTo(ex - ew, ey - eh * 0.10);
    ctx.quadraticCurveTo(ex, ey - eh * 1.55, ex + ew, ey - eh * 0.10);
    ctx.stroke();
    /* 眼下阴影 */
    ctx.strokeStyle = 'rgba(96,90,80,0.34)';
    ctx.lineWidth = Math.max(1, W * 0.007);
    ctx.beginPath();
    ctx.moveTo(ex - ew * 0.85, ey + eh * 1.35);
    ctx.quadraticCurveTo(ex, ey + eh * 1.70, ex + ew * 0.85, ey + eh * 1.35);
    ctx.stroke();
  });
  /* 鼻 */
  var ny = cy + ry * 0.24 * f.noseLen;
  ctx.strokeStyle = 'rgba(104,98,86,0.62)';
  ctx.lineWidth = Math.max(1.2, W * 0.009);
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.05, cy + ry * 0.02);
  ctx.quadraticCurveTo(cx - rx * 0.09, ny - ry * 0.10, cx - rx * 0.18, ny);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.04, cy + ry * 0.10);
  ctx.quadraticCurveTo(cx + rx * 0.11, ny - ry * 0.06, cx + rx * 0.17, ny);
  ctx.stroke();
  /* 鼻底阴影 */
  ctx.fillStyle = 'rgba(96,90,80,0.26)';
  ctx.beginPath();
  ctx.ellipse(cx, ny + ry * 0.015, rx * 0.17, ry * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  /* 嘴 */
  var my = cy + ry * 0.58 + f.mouthDrop * ry * 0.06;
  ctx.strokeStyle = '#554f45';
  ctx.lineWidth = Math.max(1.6, W * 0.011);
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.26 * f.mouthW, my);
  ctx.quadraticCurveTo(cx, my + ry * f.mouthDrop * 0.20, cx + rx * 0.26 * f.mouthW, my);
  ctx.stroke();
  /* 下唇阴影 */
  ctx.strokeStyle = 'rgba(110,102,90,0.30)';
  ctx.lineWidth = Math.max(1, W * 0.007);
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.16 * f.mouthW, my + ry * 0.075);
  ctx.quadraticCurveTo(cx, my + ry * 0.10, cx + rx * 0.16 * f.mouthW, my + ry * 0.075);
  ctx.stroke();
  /* 胡子 */
  if (f.beard) drawBeard(ctx, cx, cy, rx, ry, f);
  /* 眼镜 */
  if (f.glasses) drawGlasses(ctx, cx, ey, rx, ry, f, W);
  /* 年龄：皱纹 / 腮线 */
  if (ageShift) drawAge(ctx, cx, cy, rx, ry, ageShift, W, f);
  ctx.restore(); /* tilt */
}
function drawCollar(ctx, W, H, f, cx, shTop) {
  var t = f.collar;
  ctx.save();
  if (t === 'suit') {
    ctx.fillStyle = '#6f6b60';
    ctx.beginPath();
    ctx.moveTo(cx, shTop + H * 0.22);
    ctx.lineTo(cx - W * 0.16, shTop - 4);
    ctx.lineTo(cx - W * 0.02, shTop - 4);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, shTop + H * 0.22);
    ctx.lineTo(cx + W * 0.16, shTop - 4);
    ctx.lineTo(cx + W * 0.02, shTop - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b9b4a6';
    ctx.beginPath();
    ctx.moveTo(cx, shTop - 2);
    ctx.lineTo(cx - W * 0.045, shTop + H * 0.16);
    ctx.lineTo(cx + W * 0.045, shTop + H * 0.16);
    ctx.closePath(); ctx.fill();
  } else if (t === 'shirt') {
    ctx.fillStyle = '#c4bfb0';
    ctx.beginPath();
    ctx.moveTo(cx - W * 0.15, shTop);
    ctx.lineTo(cx, shTop + H * 0.13);
    ctx.lineTo(cx + W * 0.15, shTop);
    ctx.lineTo(cx + W * 0.07, shTop - H * 0.01);
    ctx.lineTo(cx, shTop + H * 0.05);
    ctx.lineTo(cx - W * 0.07, shTop - H * 0.01);
    ctx.closePath(); ctx.fill();
  } else if (t === 'round') {
    ctx.strokeStyle = '#7d786c';
    ctx.lineWidth = W * 0.022;
    ctx.beginPath();
    ctx.arc(cx, shTop + H * 0.05, W * 0.085, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  } else if (t === 'coat') {
    ctx.fillStyle = '#5f5b51';
    ctx.beginPath();
    ctx.moveTo(cx - W * 0.22, shTop + H * 0.10);
    ctx.lineTo(cx - W * 0.04, shTop - 6);
    ctx.lineTo(cx + W * 0.04, shTop - 6);
    ctx.lineTo(cx + W * 0.22, shTop + H * 0.10);
    ctx.lineTo(cx + W * 0.10, H);
    ctx.lineTo(cx - W * 0.10, H);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(230,226,214,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, shTop);
    ctx.lineTo(cx, H);
    ctx.stroke();
  }
  ctx.restore();
}
function drawHair(ctx, W, H, f, cx, cy, rx, ry, ageShift) {
  var tone = f.gray || (ageShift > 0 && f.gray) ? '#6a675f' : '#3a3833';
  var tone2 = f.gray ? '#7d7a70' : '#2b2925';
  ctx.save();
  if (f.hair === 'bald') {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.92, cy - ry * 0.02, rx * 0.16, ry * 0.26, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.92, cy - ry * 0.02, rx * 0.16, ry * 0.26, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(210,206,194,0.28)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.20, cy - ry * 0.72, rx * 0.42, ry * 0.20, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.hair === 'crop') {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.04, cy - ry * 0.16);
    ctx.bezierCurveTo(cx - rx * 1.02, cy - ry * 1.10, cx + rx * 1.02, cy - ry * 1.10, cx + rx * 1.04, cy - ry * 0.16);
    ctx.bezierCurveTo(cx + rx * 0.92, cy - ry * 0.52, cx - rx * 0.92, cy - ry * 0.52, cx - rx * 1.04, cy - ry * 0.16);
    ctx.closePath(); ctx.fill();
  } else if (f.hair === 'short') {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.06, cy - ry * 0.10);
    ctx.bezierCurveTo(cx - rx * 1.12, cy - ry * 1.16, cx + rx * 1.12, cy - ry * 1.16, cx + rx * 1.06, cy - ry * 0.10);
    ctx.bezierCurveTo(cx + rx * 1.06, cy - ry * 0.42, cx + rx * 0.80, cy - ry * 0.62, cx + rx * 0.54, cy - ry * 0.60);
    ctx.bezierCurveTo(cx + rx * 0.20, cy - ry * 0.66, cx - rx * 0.20, cy - ry * 0.66, cx - rx * 0.54, cy - ry * 0.60);
    ctx.bezierCurveTo(cx - rx * 0.80, cy - ry * 0.62, cx - rx * 1.06, cy - ry * 0.42, cx - rx * 1.06, cy - ry * 0.10);
    ctx.closePath(); ctx.fill();
  } else if (f.hair === 'bob') {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.10, cy + ry * 0.30);
    ctx.bezierCurveTo(cx - rx * 1.30, cy - ry * 0.70, cx - rx * 1.00, cy - ry * 1.20, cx, cy - ry * 1.18);
    ctx.bezierCurveTo(cx + rx * 1.00, cy - ry * 1.20, cx + rx * 1.30, cy - ry * 0.70, cx + rx * 1.10, cy + ry * 0.30);
    ctx.bezierCurveTo(cx + rx * 1.00, cy + ry * 0.10, cx + rx * 1.04, cy - ry * 0.50, cx + rx * 0.86, cy - ry * 0.62);
    ctx.bezierCurveTo(cx + rx * 0.30, cy - ry * 0.86, cx - rx * 0.30, cy - ry * 0.86, cx - rx * 0.86, cy - ry * 0.62);
    ctx.bezierCurveTo(cx - rx * 1.04, cy - ry * 0.50, cx - rx * 1.00, cy + ry * 0.10, cx - rx * 1.10, cy + ry * 0.30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.72, cy + ry * 0.06, rx * 0.20, ry * 0.34, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.hair === 'long') {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.16, cy + ry * 1.30);
    ctx.bezierCurveTo(cx - rx * 1.42, cy + ry * 0.10, cx - rx * 1.20, cy - ry * 1.20, cx, cy - ry * 1.18);
    ctx.bezierCurveTo(cx + rx * 1.20, cy - ry * 1.20, cx + rx * 1.42, cy + ry * 0.10, cx + rx * 1.16, cy + ry * 1.30);
    ctx.lineTo(cx + rx * 0.96, cy + ry * 1.30);
    ctx.bezierCurveTo(cx + rx * 1.06, cy + ry * 0.10, cx + rx * 0.98, cy - ry * 0.60, cx + rx * 0.84, cy - ry * 0.66);
    ctx.bezierCurveTo(cx + rx * 0.30, cy - ry * 0.90, cx - rx * 0.30, cy - ry * 0.90, cx - rx * 0.84, cy - ry * 0.66);
    ctx.bezierCurveTo(cx - rx * 0.98, cy - ry * 0.60, cx - rx * 1.06, cy + ry * 0.10, cx - rx * 0.96, cy + ry * 1.30);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(20,19,17,0.22)';
    ctx.lineWidth = 1;
    for (var i = -2; i <= 2; i++) {
      if (i === 0) continue;
      ctx.beginPath();
      ctx.moveTo(cx + i * rx * 0.30, cy + ry * 0.20);
      ctx.quadraticCurveTo(cx + i * rx * 0.34, cy + ry * 0.85, cx + i * rx * 0.26, cy + ry * 1.26);
      ctx.stroke();
    }
  } else if (f.hair === 'bun') {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.ellipse(cx, cy - ry * 1.05, rx * 0.42, ry * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.04, cy - ry * 0.14);
    ctx.bezierCurveTo(cx - rx * 1.06, cy - ry * 1.02, cx + rx * 1.06, cy - ry * 1.02, cx + rx * 1.04, cy - ry * 0.14);
    ctx.bezierCurveTo(cx + rx * 0.96, cy - ry * 0.52, cx - rx * 0.96, cy - ry * 0.52, cx - rx * 1.04, cy - ry * 0.14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(230,226,214,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.5, cy - ry * 0.78);
    ctx.quadraticCurveTo(cx, cy - ry * 0.90, cx + rx * 0.5, cy - ry * 0.78);
    ctx.stroke();
  } else { /* wave */
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 1.12, cy + ry * 0.62);
    ctx.bezierCurveTo(cx - rx * 1.24, cy - ry * 1.18, cx + rx * 1.24, cy - ry * 1.18, cx + rx * 1.12, cy + ry * 0.62);
    ctx.bezierCurveTo(cx + rx * 1.00, cy + ry * 0.30, cx + rx * 1.02, cy - ry * 0.44, cx + rx * 0.84, cy - ry * 0.60);
    ctx.bezierCurveTo(cx + rx * 0.28, cy - ry * 0.86, cx - rx * 0.28, cy - ry * 0.86, cx - rx * 0.84, cy - ry * 0.60);
    ctx.bezierCurveTo(cx - rx * 1.02, cy - ry * 0.44, cx - rx * 1.00, cy + ry * 0.30, cx - rx * 1.12, cy + ry * 0.62);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(18,17,15,0.24)';
    ctx.lineWidth = 1.6;
    for (var k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(cx - rx * (0.9 - k * 0.12), cy - ry * (0.60 + k * 0.14));
      ctx.bezierCurveTo(cx - rx * 0.4, cy - ry * (0.70 + k * 0.12), cx + rx * 0.4, cy - ry * (0.70 + k * 0.12), cx + rx * (0.9 - k * 0.12), cy - ry * (0.60 + k * 0.14));
      ctx.stroke();
    }
  }
  /* 发际线阴影 */
  ctx.fillStyle = 'rgba(60,56,48,0.24)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * (0.98 - f.hairline * 0.3), rx * 0.86, ry * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();
  /* 鬓角 */
  ctx.fillStyle = tone2;
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.98, cy - ry * 0.08, rx * 0.09, ry * 0.24, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.98, cy - ry * 0.08, rx * 0.09, ry * 0.24, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
function drawBeard(ctx, cx, cy, rx, ry, f) {
  ctx.save();
  ctx.fillStyle = 'rgba(64,60,52,0.44)';
  if (f.beard === 1) {
    /* 唇上胡 */
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.42, rx * 0.26, ry * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    /* 络腮 */
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.86, cy + ry * 0.16);
    ctx.quadraticCurveTo(cx - rx * 0.66, cy + ry * 0.94, cx, cy + ry * 0.98);
    ctx.quadraticCurveTo(cx + rx * 0.66, cy + ry * 0.94, cx + rx * 0.86, cy + ry * 0.16);
    ctx.quadraticCurveTo(cx + rx * 0.50, cy + ry * 0.44, cx, cy + ry * 0.40);
    ctx.quadraticCurveTo(cx - rx * 0.50, cy + ry * 0.44, cx - rx * 0.86, cy + ry * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(48,46,40,0.40)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + ry * 0.42, rx * 0.24, ry * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawGlasses(ctx, cx, ey, rx, ry, f, W) {
  ctx.save();
  ctx.strokeStyle = 'rgba(44,42,38,0.86)';
  ctx.lineWidth = Math.max(1.6, W * 0.010);
  var gx = rx * 0.44;
  var gw = rx * 0.30;
  var gh = ry * 0.135;
  if (f.glasses === 'rect') {
    ctx.strokeRect(cx - gx - gw, ey - gh, gw * 2, gh * 2);
    ctx.strokeRect(cx + gx - gw, ey - gh, gw * 2, gh * 2);
  } else {
    ctx.beginPath(); ctx.ellipse(cx - gx, ey, gw, gh, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + gx, ey, gw, gh, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - gx + gw, ey - gh * 0.2);
  ctx.lineTo(cx + gx - gw, ey - gh * 0.2);
  ctx.stroke();
  /* 镜腿 */
  ctx.lineWidth = Math.max(1.2, W * 0.008);
  ctx.beginPath();
  ctx.moveTo(cx - gx - gw, ey - gh * 0.1);
  ctx.lineTo(cx - rx * 1.02, ey - ry * 0.06);
  ctx.moveTo(cx + gx + gw, ey - gh * 0.1);
  ctx.lineTo(cx + rx * 1.02, ey - ry * 0.06);
  ctx.stroke();
  /* 镜片反光 */
  ctx.fillStyle = 'rgba(232,228,216,0.20)';
  ctx.beginPath();
  ctx.moveTo(cx - gx - gw * 0.7, ey - gh * 0.1);
  ctx.lineTo(cx - gx + gw * 0.1, ey - gh * 0.9);
  ctx.lineTo(cx - gx + gw * 0.5, ey - gh * 0.9);
  ctx.lineTo(cx - gx - gw * 0.3, ey - gh * 0.1);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawAge(ctx, cx, cy, rx, ry, shift, W, f) {
  ctx.save();
  var lw = Math.max(1, W * 0.0075);
  var alpha = clamp(0.10 + shift * 0.10, 0.10, 0.46);
  ctx.strokeStyle = 'rgba(78,72,62,' + alpha.toFixed(3) + ')';
  ctx.lineWidth = lw;
  for (var i = 0; i < clamp(shift, 0, 5); i++) {
    /* 额头横纹 */
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.52, cy - ry * (0.52 - i * 0.075));
    ctx.quadraticCurveTo(cx, cy - ry * (0.575 - i * 0.075), cx + rx * 0.52, cy - ry * (0.52 - i * 0.075));
    ctx.stroke();
    /* 法令纹 */
    [-1, 1].forEach(function (s) {
      ctx.beginPath();
      ctx.moveTo(cx + s * rx * 0.20, cy + ry * 0.24);
      ctx.quadraticCurveTo(cx + s * rx * 0.34, cy + ry * 0.46, cx + s * rx * 0.30, cy + ry * 0.66);
      ctx.stroke();
    });
  }
  /* 眼袋 */
  if (shift >= 2) {
    ctx.strokeStyle = 'rgba(78,72,62,' + clamp(alpha + 0.06, 0, 0.5) + ')';
    [-1, 1].forEach(function (s) {
      ctx.beginPath();
      ctx.moveTo(cx + s * rx * 0.40 * f.eyeGap - rx * 0.14, cy + ry * 0.10);
      ctx.quadraticCurveTo(cx + s * rx * 0.40 * f.eyeGap, cy + ry * 0.18, cx + s * rx * 0.40 * f.eyeGap + rx * 0.14, cy + ry * 0.10);
      ctx.stroke();
    });
  }
  ctx.restore();
}
/* ---- 半调网点化 ---- */
function halftone(srcCtx, dstCtx, W, H, cell, opt) {
  var data = null;
  try {
    var img = srcCtx.getImageData(0, 0, W, H);
    data = img && img.data ? img.data : null;
  } catch (e) { data = null; }
  var paper = (opt && opt.paper) || '#efe9dd';
  if (!data || !data.length) {
    /* 没有像素可读：至少铺一层纸色与灰块，不要留白 */
    dstCtx.fillStyle = paper;
    dstCtx.fillRect(0, 0, W, H);
    dstCtx.fillStyle = 'rgba(120,112,96,0.30)';
    dstCtx.fillRect(W * 0.22, H * 0.22, W * 0.56, H * 0.56);
    return;
  }
  dstCtx.fillStyle = paper;
  dstCtx.fillRect(0, 0, W, H);
  var cx0 = W * 0.5, cy0 = H * 0.44;
  for (var y = 0; y < H; y += cell) {
    for (var x = 0; x < W; x += cell) {
      var sum = 0, n = 0;
      var step = cell / 2.4;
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
      var lum = n ? sum / n : 240;
      var d = 1 - lum / 255;
      if (d <= 0.045) continue;
      var rad = (cell * 0.52) * Math.sqrt(d) * 0.98;
      if (rad < 0.22) continue;
      /* 边缘压掉一点，像复印件漏墨 */
      var ex = (x + cell * 0.5 - cx0) / (W * 0.62);
      var ey = (y + cell * 0.5 - cy0) / (H * 0.58);
      var e = Math.sqrt(ex * ex + ey * ey);
      var edge = e > 1 ? clamp(1.22 - e * 0.5, 0.55, 1) : 1;
      var g = Math.round(clamp(74 + lum * 0.42, 40, 150));
      dstCtx.fillStyle = 'rgba(' + (g - 6) + ',' + (g - 4) + ',' + g + ',' + (0.90 * edge).toFixed(3) + ')';
      dstCtx.beginPath();
      dstCtx.arc(x + cell * 0.5, y + cell * 0.5, rad, 0, Math.PI * 2);
      dstCtx.fill();
    }
  }
}
/* ---- 复印劣化：噪点 / 条纹 / 脏污 / 压灰 ---- */
function degrade(ctx, W, H, seed) {
  var r = mulberry32(seed * 31 + 7);
  /* 噪点 */
  var specks = Math.floor(W * H * 0.006);
  for (var i = 0; i < specks; i++) {
    var x = r() * W, y = r() * H;
    var a = 0.03 + r() * 0.13;
    var d = r() < 0.5 ? 0 : 255;
    ctx.fillStyle = 'rgba(' + d + ',' + d + ',' + d + ',' + a.toFixed(3) + ')';
    ctx.fillRect(x, y, 1, 1);
  }
  /* 横向条纹（滚筒扫描的拖影） */
  for (var s = 0; s < 9; s++) {
    var yy = r() * H;
    var hh = 0.6 + r() * 1.8;
    ctx.fillStyle = 'rgba(88,84,74,' + (0.03 + r() * 0.055).toFixed(3) + ')';
    ctx.fillRect(0, yy, W, hh);
  }
  /* 叠影：整体偏移半透明再画一层（复印重影） */
  ctx.globalAlpha = 0.10;
  ctx.drawImage(ctx.canvas, 1.6, 0.9);
  ctx.globalAlpha = 1;
  /* 一块脏污 */
  var bx = W * (0.10 + r() * 0.7);
  var by = H * (0.10 + r() * 0.7);
  var br = W * (0.06 + r() * 0.10);
  var bg2 = ctx.createRadialGradient(bx, by, 0, bx, by, br);
  bg2.addColorStop(0, 'rgba(96,88,70,0.16)');
  bg2.addColorStop(0.6, 'rgba(96,88,70,0.07)');
  bg2.addColorStop(1, 'rgba(96,88,70,0)');
  ctx.fillStyle = bg2;
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, Math.PI * 2);
  ctx.fill();
  /* 边角压暗 */
  var vg = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.26, W * 0.5, H * 0.45, Math.max(W, H) * 0.78);
  vg.addColorStop(0, 'rgba(90,82,64,0)');
  vg.addColorStop(1, 'rgba(90,82,64,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  /* 降低对比：盖一层纸色 */
  ctx.fillStyle = 'rgba(239,233,221,0.13)';
  ctx.fillRect(0, 0, W, H);
}
/* ---- 画到目标 canvas ---- */
var portraitCache = {};
function drawPortrait(canvas, face, opt) {
  if (!canvas || !face) return;
  opt = opt || {};
  var W = PW, H = PH;
  var dpr = opt.dpr || 1;
  var ageShift = opt.ageShift || 0;
  canvas.width = Math.round(W * BACK);
  canvas.height = Math.round(H * BACK);
  if (canvas.style) {
    canvas.style.width = '100%';
    canvas.style.height = '100%';
  }
  var ctx = ctxOf(canvas);
  if (!ctx) return;
  var src = canvasOf(W * BACK, H * BACK);
  var sctx = ctxOf(src);
  if (!sctx) {
    /* 没有离屏：直接画个灰块，保证有东西 */
    ctx.fillStyle = '#d9d3c5';
    ctx.fillRect(0, 0, W * BACK, H * BACK);
    return;
  }
  sctx.save();
  sctx.scale(BACK, BACK);
  paintFace(sctx, W, H, face, ageShift);
  sctx.restore();
  ctx.save();
  halftone(sctx, ctx, src.width, src.height, 6 * BACK / 2, { paper: '#efe9dd' });
  ctx.restore();
  /* degrade 在逻辑坐标下做，先缩放 */
  ctx.save();
  ctx.scale(1, 1);
  degrade(ctx, canvas.width, canvas.height, face.seed + ageShift * 13);
  ctx.restore();
}
/* 简版：给结局里的小卡片用，尺寸更小 */
function drawPortraitSmall(canvas, face, opt) {
  drawPortrait(canvas, face, opt);
}
/* 4. 音效（WebAudio 合成，默认关闭） */
var AUDIO = {
  ctx: null,
  master: null,
  noiseBuf: null,
  on: false,
  ensure: function () {
    if (this.ctx) return true;
    var AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.ctx.destination);
      /* 预生成一段白噪声 */
      var sr = this.ctx.sampleRate || 44100;
      var len = Math.floor(sr * 0.35);
      var buf = this.ctx.createBuffer(1, len, sr);
      var ch = buf.getChannelData(0);
      for (var i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
      this.noiseBuf = buf;
      return true;
    } catch (e) {
      this.ctx = null;
      return false;
    }
  },
  resume: function () {
    if (!this.ctx) return;
    try { if (this.ctx.state === 'suspended') this.ctx.resume(); } catch (e) {}
  },
  /* 翻纸 */
  rustle: function () {
    if (!this.on || !this.ensure()) return;
    this.resume();
    try {
      var c = this.ctx, t = c.currentTime;
      var s = c.createBufferSource();
      s.buffer = this.noiseBuf;
      var bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1900 + Math.random() * 1400;
      bp.Q.value = 0.9;
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.10, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      s.connect(bp); bp.connect(g); g.connect(this.master);
      s.start(t); s.stop(t + 0.2);
    } catch (e) {}
  },
  /* 盖章 */
  thud: function () {
    if (!this.on || !this.ensure()) return;
    this.resume();
    try {
      var c = this.ctx, t = c.currentTime;
      var o = c.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(148, t);
      o.frequency.exponentialRampToValueAtTime(72, t + 0.13);
      var g = c.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 0.26);
    } catch (e) {}
  },
  /* 成组：两声很轻的金属 */
  chime: function () {
    if (!this.on || !this.ensure()) return;
    this.resume();
    try {
      var c = this.ctx, t = c.currentTime;
      [523.25, 783.99].forEach(function (f, i) {
        var o = c.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f;
        var g = c.createGain();
        var t0 = t + i * 0.11;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.055, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
        o.connect(g); g.connect(c ? AUDIO.master : AUDIO.master);
        o.start(t0); o.stop(t0 + 0.45);
      });
    } catch (e) {}
  },
  /* 错：一记很低的闷响 */
  dull: function () {
    if (!this.on || !this.ensure()) return;
    this.resume();
    try {
      var c = this.ctx, t = c.currentTime;
      var o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = 61;
      var g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.20, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 1.0);
    } catch (e) {}
  },
  /* 极轻的一声 "嗯"：两个失谐正弦，模拟人声底噪 */
  breath: function () {
    if (!this.on || !this.ensure()) return;
    this.resume();
    try {
      var c = this.ctx, t = c.currentTime;
      [124, 186].forEach(function (f) {
        var o = c.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.03, t + 0.3);
        g.gain.linearRampToValueAtTime(0.0001, t + 1.4);
        o.connect(g); g.connect(AUDIO.master);
        o.start(t); o.stop(t + 1.5);
      });
    } catch (e) {}
  }
};
/* 5. 安全 / 动效偏好 */
var reduceMotion = false;
try {
  if (typeof window !== 'undefined' && window.matchMedia) {
    var mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reduceMotion = !!(mq && mq.matches);
  }
} catch (e) { reduceMotion = false; }
function safeOn() { return !!(state && state.safe) || reduceMotion; }
/* 供 selftest 使用的挂载点 */
var LOST_API = {};

/* 5.5 主线存档层（canon.js）。没有它也要能完整玩一遍。 */
var C = null;
try {
  if (typeof window !== 'undefined' && window.CANON) C = window.CANON;
} catch (e) { C = null; }

/* 读 CANON 一律走这几个壳子：拿不到就返回空值，绝不抛错 */
function canonName() {
  try { return (C && C.name) ? String(C.name() || '') : ''; } catch (e) { return ''; }
}
function canonSaveName(v) {
  try { if (C && C.name) C.name(String(v || '')); } catch (e) {}
}
function canonPrev() {
  try { return (C && C.previous) ? C.previous() : null; } catch (e) { return null; }
}
function canonScars() {
  try { return (C && C.scars) ? (C.scars() || 0) : 0; } catch (e) { return 0; }
}
function canonHas(k) {
  try { return !!(C && C.hasItem && C.hasItem(k)); } catch (e) { return false; }
}
function canonDeaths() {
  try { return (C && C.deaths) ? (C.deaths() || 0) : 0; } catch (e) { return 0; }
}
function canonItems() {
  try { return (C && C.items) ? (C.items() || []) : []; } catch (e) { return []; }
}
function canonFinish(kind, code) {
  try {
    if (!C || !C.finish) return null;
    return C.finish('lost', kind, code, { item: 'NOTICE' });
  } catch (e) { return null; }
}
/* 前情：写成一条冷冰冰的档案条目，跟登记簿一个字体一个语气 */
function canonPrevLine() {
  var pre = canonPrev();
  if (!pre) return '';
  var h = '<p class="canon-rec">前案：' + esc(pre.name) + ' 　' +
    esc(String(pre.end || '?')) + ' 　' +
    (pre.kind === 'd' ? '未结' : '已结') + '　报案人未到。</p>';
  if (pre.kind === 'd') {
    h += '<p class="canon-rec canon-dead">该案已于前案内标注当事人死亡。</p>';
  }
  return h;
}
/* 伤痕：死过两次以上，公告栏上多一张没人解释的启事 */
function canonScarLine() {
  var s = canonScars();
  if (s < 2) return '';
  return '<p class="canon-rec canon-scar">公告栏最上面多了一张。日期是今天。' +
    '照片是你。姓名栏空白。</p>';
}
/* 信物：口袋里那盘磁带 */
function canonTapeLine() {
  if (!canonHas('TAPE')) return '';
  return '<p class="canon-rec canon-tape">你把口袋里那盘磁带拿出来，放在窗口的台面上。' +
    '他看了一眼，说：这个我们不收。</p>';
}

/* 查询须知旁边那块「前案」小牌。没 CANON 时整块留空，
   但第 4 条须知仍然成立，页面不缺东西。 */
function renderRuleRecords() {
  var box = $('ruleRecords');
  if (!box) return;
  var out = '<h3>前 案</h3>';
  var pre = canonPrev();
  if (pre) {
    out += '<p class="canon-rec">前案：' + esc(pre.name) + ' 　' +
      esc(String(pre.end || '?')) + ' 　' +
      (pre.kind === 'd' ? '未结' : '已结') + '　报案人未到。</p>';
    if (pre.kind === 'd') {
      out += '<p class="canon-rec canon-dead">该案已于前案内标注当事人死亡。</p>';
    }
  } else {
    out += '<p class="canon-rec canon-none">本栏无前案记载。</p>';
  }
  var sc = canonScars();
  if (sc >= 2) {
    out += '<p class="canon-rec canon-scar">补记：本栏最上一张，日期今天，' +
      '照片为报案人本人，姓名栏空白。来源不明。</p>';
  }
  if (canonHas('TAPE')) {
    out += '<p class="canon-rec canon-tape">随身物：一盘磁带。' +
      '本所不收录音带。</p>';
  }
  box.innerHTML = out;
  var mb = canonName();
  if (mb && UI.nameInput && !String(UI.nameInput.value || '').trim()) {
    UI.nameInput.value = mb;
  }
}


/* 6. 启事数据
   -------------------------------------------------------------
   编号规则：<登记年份>-<四位流水>。
   同一人重复报失时，四位流水的后三位保持不变，
   前一位随登记顺序变化 —— 所以"后三位相同即同一人"。 */
var PLACES = [
  '城西 老砖厂 后门', '城西 第三小学 门口', '城西 长乐路 报刊亭',
  '城西 菜场 北口', '城西 邮局 台阶', '城南 汽车站', '城西 桥下',
  '城西 纺织厂 宿舍', '城西 火车站 候车室', '城西 电影院',
  '城西 河边 石阶', '城西 修车铺', '城西 澡堂', '城西 公园 长椅',
  '城西 工地', '城西 幼儿园', '城西 桥头', '城西 第四公告栏'
];
var NOTICES = [
  {
    id: 'c01', no: '1998-0417', tail: '417', name: '沈砚秋', sex: '女',
    age: 11, miss: '1998-03-11', place: '城西 老砖厂 后门',
    contact: '沈国栋（父）', phone: '8834 7109',
    height: '约 1.32 米', build: '偏瘦', clothes: '蓝色棉袄，白色围巾',
    features: '右眉内有一小痣；左手腕内侧有烫伤疤，指甲盖大小。',
    seed: 4171, rot: -2.4, old: true,
    extra: {
      kind: '背面', hand: true,
      text: '背面用蓝色圆珠笔写着：她说去后门看那只猫。猫一直在。她没回来。',
      sign: '—— 沈国栋，1998 年 3 月 21 日'
    }
  },
  {
    id: 'c02', no: '2007-0417', tail: '417', name: '沈砚秋', sex: '女',
    age: 10, miss: '2007-11-02', place: '城西 第三小学 门口',
    contact: '沈国栋（父）', phone: '8834 7109',
    height: '约 1.28 米', build: '偏瘦', clothes: '藏青校服，红色书包',
    features: '右眉内有一小痣。不讲话。看见纸会停下来读。',
    seed: 4171, rot: 1.7, old: true,
    extra: {
      kind: '附言',
      text: '附言：这是第二次报失。第一次是十年前。派出所让我们按新表重填，说旧的过期了。'
    }
  },
  {
    id: 'c03', no: '2019-0417', tail: '417', name: '沈砚秋', sex: '女',
    age: 9, miss: '2019-06-18', place: '城西 长乐路 报刊亭',
    contact: '沈国栋（父）', phone: '8834 7109',
    height: '约 1.24 米', build: '偏瘦', clothes: '灰色外套，深色裤子',
    features: '右眉内有一小痣。会认字，会念启事上的编号。',
    seed: 4171, rot: -0.8,
    extra: {
      kind: '认领', red: true,
      text: '认领记录：2019 年 7 月 2 日，一男子到场，称系其父，出示户口本。照片与人对不上，未予办理。记录人签名栏空白。'
    }
  },
  {
    id: 'c04', no: '#TODAY#-0417', tail: '417', name: '#SELF#', sex: '女',
    age: 8, ageText: '未满', miss: '#TODAY#', place: '城西 第四公告栏',
    contact: '本人', phone: '——',
    height: '约 1.20 米', build: '偏瘦', clothes: '照片上穿的那件',
    features: '右眉内有一小痣。',
    seed: 4171, rot: 2.2, selfCard: true, hidName: true,
    extra: {
      kind: '补充', red: true,
      text: '本栏由本人填写。填写时间：今天。填写地点：这张纸贴的地方。联系电话一栏，你还没有想好填什么。'
    }
  },
  {
    id: 'c05', no: '2016-0512', tail: '512', name: '陈守义', sex: '男',
    age: 62, miss: '2016-04-09', place: '城西 菜场 北口',
    contact: '陈丽（女）', phone: '8703 2216',
    height: '约 1.71 米', build: '中等', clothes: '深灰夹克，黑布鞋',
    features: '左耳背，说话大声。右手拇指缺半节。',
    seed: 5120, rot: 1.1,
    extra: {
      kind: '补充',
      text: '补充：他每天早上六点去买豆腐。那天豆腐摊没开。摊主说那天他也没来。'
    }
  },
  {
    id: 'c06', no: '2013-0623', tail: '623', name: '李桂芳', sex: '女',
    age: 71, miss: '2013-08-23', place: '城西 邮局 台阶',
    contact: '李伟（子）', phone: '8697 553',
    height: '约 1.55 米', build: '偏瘦', clothes: '碎花衬衫，蓝色布袋',
    features: '头发全白，挽髻。走路慢。听力不好。',
    seed: 6231, rot: -1.9, old: true,
    extra: {
      kind: '附言',
      text: '附言：布袋里有一沓信，都是寄给同一个地址的，都没贴邮票。她不让看。'
    }
  },
  {
    id: 'c07', no: '2011-0734', tail: '734', name: '王小满', sex: '女',
    age: 6, miss: '2011-05-30', place: '城南 汽车站',
    contact: '王建（父）', phone: '8722 3018',
    height: '约 1.08 米', build: '偏瘦', clothes: '黄色雨衣',
    features: '不会说话。会画圈，一个圈套一个圈。',
    seed: 7342, rot: 2.6, vacant: true, old: true,
    extra: {
      kind: '补充',
      text: '补充：家属未能提供照片。原话是"家里的照片全都不见了，一张都找不到，连底片也没有"。本栏照片位留空。'
    }
  },
  {
    id: 'c08', no: '2009-0845', tail: '845', name: '赵德海', sex: '男',
    age: 47, miss: '2009-02-14', place: '城西 桥下',
    contact: '赵敏（女）', phone: '8641 9077',
    height: '约 1.75 米', build: '壮', clothes: '军绿大衣',
    features: '左腿不便，拄木拐。抽烟，用火柴。',
    seed: 8453, rot: -0.6, old: true,
    extra: {
      kind: '背面', hand: true,
      text: '背面用铅笔写着，字很轻：桥下没有监控。问过三次了，都说没有。',
      sign: '—— 赵敏'
    }
  },
  {
    id: 'c09', no: '2004-0956', tail: '956', name: '孙玉兰', sex: '女',
    age: 55, miss: '2004-10-07', place: '城西 纺织厂 宿舍',
    contact: '孙浩（子）', phone: '8518 6642',
    height: '约 1.58 米', build: '中等', clothes: '厂服，左胸有工号',
    features: '工号 0371。左手食指有旧伤。',
    seed: 9564, rot: 1.5, old: true
  },
  {
    id: 'c10', no: '2001-1675', tail: '675', name: '何启明', sex: '男',
    age: 33, miss: '2001-07-19', place: '城西 火车站 候车室',
    contact: '何秀英（母）', phone: '8402 7731',
    height: '约 1.70 米', build: '偏瘦', clothes: '白衬衫，深色西裤',
    features: '戴金属框眼镜。左手拎一只黑色公文包。',
    seed: 1675, rot: -2.8, old: true,
    extra: {
      kind: '补充',
      text: '补充：买了一张到终点站的票，没有上车。票根在家里桌上，日期是他失踪的第二天。'
    }
  },
  {
    id: 'c11', no: '1999-2786', tail: '786', name: '周文彬', sex: '男',
    age: 28, miss: '1999-12-01', place: '城西 电影院',
    contact: '周长顺（父）', phone: '8391 4408',
    height: '约 1.74 米', build: '中等', clothes: '黑色皮夹克',
    features: '左耳戴一只银环。说话带南方口音。',
    seed: 2786, rot: 2.0, old: true,
    extra: {
      kind: '附言',
      text: '附言：散场时人很多。检票员说没见他出来。放映厅里一共七个座位没人收，我们数了三遍。'
    }
  },
  {
    id: 'c12', no: '1997-3897', tail: '897', name: '吴小梅', sex: '女',
    age: 9, miss: '1997-09-15', place: '城西 河边 石阶',
    contact: '吴金宝（父）', phone: '8266 1150',
    height: '约 1.22 米', build: '偏瘦', clothes: '红色毛衣，白球鞋',
    features: '扎两条辫子。左膝有疤。',
    seed: 3897, rot: -1.4, old: true,
    extra: {
      kind: '认领', red: true,
      text: '认领记录：1997 年 10 月 3 日，有人来认，说是他女儿。核对身高不符，未准。家属后来撤案。撤案理由一栏写着"已找回"。'
    }
  },
  {
    id: 'c13', no: '1997-0216', tail: '216', name: '郑长庚', sex: '男',
    age: 44, miss: '1997-04-21', place: '城西 修车铺',
    contact: '郑小勇（子）', phone: '8255 0609',
    height: '约 1.68 米', build: '中等', clothes: '蓝色工装，袖口有油',
    features: '右手小指弯曲，伸不直。',
    seed: 2161, rot: 1.3, old: true,
    extra: {
      kind: '补充',
      text: '补充：走的时候说去买烟。烟摊在街对面。'
    }
  },
  {
    id: 'c14', no: '2011-0216', tail: '216', name: '郑长庚', sex: '男',
    age: 44, miss: '2011-08-03', place: '城西 修车铺',
    contact: '郑小勇（子）', phone: '8255 0609',
    height: '约 1.68 米', build: '中等', clothes: '蓝色工装，袖口有油',
    features: '右手小指弯曲，伸不直。',
    seed: 2161, rot: -2.1,
    extra: {
      kind: '附言',
      text: '附言：同一张表，重抄了一遍。年龄一栏抄错了没改。两次报失，隔了十四年。'
    }
  },
  {
    id: 'c15', no: '1996-0305', tail: '305', name: '马秀云', sex: '女',
    age: 30, miss: '1996-05-12', place: '城西 纺织厂 宿舍',
    contact: '马红旗（兄）', phone: '8177 3320',
    height: '约 1.62 米', build: '中等', clothes: '灰色外套',
    features: '左眉有一道旧疤。说话很快。',
    seed: 3051, rot: -0.9, old: true,
    extra: {
      kind: '附言',
      text: '附言：她在厂里做质检。失踪前一天，她把工牌放在了门卫室。'
    }
  },
  {
    id: 'c16', no: '2003-0305', tail: '305', name: '马秀云', sex: '女',
    age: 30, miss: '2003-01-27', place: '城西 纺织厂 宿舍',
    contact: '马红旗（兄）', phone: '8177 3320',
    height: '约 1.62 米', build: '中等', clothes: '灰色外套',
    features: '左眉有一道旧疤。',
    seed: 3051, rot: 2.4, old: true
  },
  {
    id: 'c17', no: '2014-0305', tail: '305', name: '马秀云', sex: '女',
    age: 30, miss: '2014-09-09', place: '城西 纺织厂 宿舍',
    contact: '马红旗（兄）', phone: '8177 3320',
    height: '约 1.62 米', build: '中等', clothes: '灰色外套',
    features: '左眉有一道旧疤。',
    seed: 3051, rot: -1.6,
    extra: {
      kind: '背面', hand: true,
      text: '背面用钢笔写：这是第三张了。厂子早就拆了，宿舍那栋还在。表上的地址是对的，人不对。',
      sign: '—— 马红旗'
    }
  },
  {
    id: 'c18', no: '2018-4871', tail: '871', name: '刘振华', sex: '男',
    age: 58, miss: '2018-03-02', place: '城西 澡堂',
    contact: '刘洋（子）', phone: '8850 1294',
    height: '约 1.69 米', build: '偏胖', clothes: '浴场拖鞋，未穿外套',
    features: '后背有大片烫伤疤。',
    seed: 4871, rot: 0.7,
    extra: {
      kind: '补充',
      text: '补充：更衣柜 37 号，钥匙还在锁上。衣服在里面，叠得很整齐。'
    }
  },
  {
    id: 'c19', no: '2020-5982', tail: '982', name: '徐爱珍', sex: '女',
    age: 66, miss: '2020-11-11', place: '城西 公园 长椅',
    contact: '徐宁（女）', phone: '8811 6673',
    height: '约 1.57 米', build: '偏瘦', clothes: '暗红开衫',
    features: '灰白短发。随身带一个铁皮饼干盒。',
    seed: 5982, rot: -2.5,
    extra: {
      kind: '附言',
      text: '附言：他走了三年了。她每天下午四点去那张椅子上坐一会儿，坐到五点。那天没回来。'
    }
  },
  {
    id: 'c20', no: '2021-6093', tail: '093', name: '高建军', sex: '男',
    age: 39, miss: '2021-06-06', place: '城西 工地',
    contact: '高平（弟）', phone: '8876 4402',
    height: '约 1.76 米', build: '壮', clothes: '橙色反光背心',
    features: '左上臂纹一个"安"字。安全帽内侧写了名字。',
    seed: 6093, rot: 1.8
  },
  {
    id: 'c21', no: '2022-7104', tail: '104', name: '林小满', sex: '女',
    age: 4, miss: '2022-02-28', place: '城西 幼儿园',
    contact: '林海（父）', phone: '8833 9907',
    height: '约 1.00 米', build: '偏瘦', clothes: '粉色外套，小红帽',
    features: '左耳后有一小块胎记。怕生，不哭。',
    seed: 7104, rot: -1.2,
    extra: {
      kind: '认领', red: true,
      text: '认领记录：2022 年 3 月 5 日，一位老人到场，说孩子跟他回家。问姓名答不上来。监控显示当天没有人进过幼儿园大门。'
    }
  },
  {
    id: 'c22', no: '2023-8215', tail: '215', name: '邓春生', sex: '男',
    age: 51, miss: '2023-12-19', place: '城西 桥头',
    contact: '邓明（子）', phone: '8802 3316',
    height: '约 1.70 米', build: '中等', clothes: '灰色羽绒服，深色帽子',
    features: '下巴有一撮山羊胡。左手戴一只老式手表，表带断了，用绳子系着。',
    seed: 8215, rot: 2.5,
    extra: {
      kind: '补充',
      text: '补充：手表是他父亲的。他从来不离身。'
    }
  },
  {
    id: 'c23', no: '1994-0538', tail: '538', name: '范德全', sex: '男',
    age: 37, miss: '1994-02-26', place: '城西 锅炉房 后墙',
    contact: '范玉兰（妹）', phone: '8172 0033',
    height: '约 1.72 米', build: '偏壮', clothes: '军绿棉大衣，棉帽压到眉毛',
    features: '左眉上有一道旧疤。走路时右肩略低。',
    seed: 5384, rot: -2.6, old: true,
    extra: {
      kind: '附言',
      text: '附言：这张贴了快半年。纸角被人撕下来一角又贴回去，撕的人没留字。'
    }
  }
];
/* 主线索组：编号后三位 417 */
var MAIN_TAIL = '417';
var MAIN_IDS  = ['c01', 'c02', 'c03', 'c04'];
/* 7. 登记簿长文档（≥30 行） */
var LEDGER_LINES = [
  '第 4 册 · 城西派出所 · 失踪人口受理 · 摘录',
  '（摘录范围为 1993 年 1 月至 2023 年 12 月，共 112—147 页）',
  '',
  '1993-04-11  受理  编号 1993-0102  姓名 朱某  男  34  自行离所  无后续',
  '1993-09-02  受理  编号 1993-0118  姓名 顾某  女  27  自行离所  无后续',
  '1994-01-30  受理  编号 1994-0141  姓名 谭某  男  9   家属撤回  原因：已找回',
  '1994-06-17  转办  编号 1994-0152  线索移交市局  未见回执',
  '1995-02-08  受理  编号 1995-0188  姓名 韩某  女  52  无后续',
  '1995-11-23  补录  编号 1995-0204  原件缺失  以复印件入册',
  '1996-05-12  受理  编号 1996-0305  姓名 马秀云  女  30  查无下落',
  '1996-05-19  查询  编号 1996-0305  查询人 马红旗  答复：正在找',
  '1997-04-21  受理  编号 1997-0216  姓名 郑长庚  男  44  查无下落',
  '1997-09-15  受理  编号 1997-0389  姓名 吴小梅  女  9   家属撤回  原因：已找回',
  '1997-10-03  到场认领  编号 1997-0389  认领人与照片不符  未准',
  '1997-10-28  撤案    编号 1997-0389  撤案理由："已找回"（原件如此，无佐证）',
  '1998-03-11  受理  编号 1998-0417  姓名 沈砚秋  女  11  查无下落',
  '1998-03-21  查询  编号 1998-0417  查询人 沈国栋  答复：正在找',
  '1999-12-01  受理  编号 1999-0278  姓名 周文彬  男  28  查无下落',
  '2001-07-19  受理  编号 2001-0167  姓名 何启明  男  33  查无下落',
  '2001-08-02  补录  编号 2001-0167  附车票存根一张  未乘车',
  '2003-01-27  受理  编号 2003-0305  姓名 马秀云  女  30  重复报失',
  '        └ 备注：与 1996-0305 为同一人。经办人按新表重填，年龄栏照抄。',
  '2004-10-07  受理  编号 2004-0956  姓名 孙玉兰  女  55  查无下落',
  '2007-11-02  受理  编号 2007-0417  姓名 沈砚秋  女  10  重复报失',
  '        └ 备注：与 1998-0417 为同一人。家属称"又丢了一次"。',
  '2009-02-14  受理  编号 2009-0845  姓名 赵德海  男  47  查无下落',
  '2011-05-30  受理  编号 2011-0734  姓名 王小满  女  6   无照片  已注明',
  '2011-08-03  受理  编号 2011-0216  姓名 郑长庚  男  44  重复报失',
  '        └ 备注：与 1997-0216 为同一人。年龄栏与实际不符，未改。',
  '2013-08-23  受理  编号 2013-0623  姓名 李桂芳  女  71  查无下落',
  '2014-09-09  受理  编号 2014-0305  姓名 马秀云  女  30  重复报失（第三次）',
  '        └ 备注：与前两次为同一人。三次登记，年龄均为 30。',
  '2016-04-09  受理  编号 2016-0512  姓名 陈守义  男  62  查无下落',
  '2018-03-02  受理  编号 2018-4871  姓名 刘振华  男  58  查无下落',
  '2019-06-18  受理  编号 2019-0417  姓名 沈砚秋  女  9   重复报失（第三次）',
  '        └ 备注：与 1998、2007 两次为同一人。年龄栏逐年递减，未纠正。',
  '2019-07-02  到场认领  编号 2019-0417  认领人自称系其父  户口本与照片不符  未准',
  '2019-07-02  备注    认领人当日未留联系方式。签字栏空白。',
  '2020-11-11  受理  编号 2020-5982  姓名 徐爱珍  女  66  查无下落',
  '2021-06-06  受理  编号 2021-6093  姓名 高建军  男  39  查无下落',
  '2022-02-28  受理  编号 2022-7104  姓名 林小满  女  4   查无下落',
  '2022-03-05  到场认领  编号 2022-7104  认领人无法说明姓名  未准',
  '2023-12-19  受理  编号 2023-8215  姓名 邓春生  男  51  查无下落',
  '',
  '统计：本册受理 41 起，撤回 2 起，认领不予办理 3 起，移交 1 起。',
  '未结 35 起。',
  '',
  '页边批注（铅笔，非本所笔迹）：',
  '  "0417 一共来了四次。第一次是 1998 年。' +
  '  后面三次，来的人一年比一年小。"',
  '  "问过家属。家属说，她没有长大，她只是又丢了一次。"',
  '  "不要再往 0417 上贴新表了。"'
];
/* 8. 文案：线索 / 排序 / 结局 */
var CLUE_TEXT =
  '四条登记的编号后三位都是 417。登记年份分别是 1998、2007、2019，' +
  '和今天。照片是同一张。可年龄一栏，是 11、10、9、未满 —— 前三条一年比一年小一岁，' +
  '最后一条连岁数都没写。';
var SORT_PROMPT =
  '四张都在这里了。按登记年份排好，从早到晚。' +
  '排好之后，告诉我哪一张是第一次。';
/*
  结局表。kind：
    'd' 死 —— 明确「你死了」，不许含糊
    's' 活 —— 活着走出来
    't' 真相 —— 既不算死也不算活，是你看懂了
  共 6 个：d 三个（blank / claim19 / repost），s 两个（A / B），t 一个（C）。
  stamp 是印章上的字。死亡结局不盖章为「已登记」——
  死人不会被登记，只会被撤下、结案、核销。
*/
var ENDINGS = {
  A: {
    key: 'A', kind: 's', stamp: '已 登 记',
    kicker: '结局 一 · 认领',
    title: '你在认领栏签了字',
    lines: [
      '#NAME#，你在最后一栏写下自己的名字。',
      '窗口里的人抬头看了你一眼，又低下头。' +
      '他说，这张表上少一个东西 —— 认领人关系。',
      '你想了想，填了"本人"。',
      '他把四张并在一起，用订书机从左上角订了一道。' +
      '订完，他把最上面那张推回给你，说：这张你拿回去。',
      '你低头看。是今天那张。姓名栏现在是你的名字，' +
      '墨还很新。',
      '他说：找到就好。',
      '你活着走出去了。手里那张纸是温的，' +
      '和你自己的手一个温度。'
    ]
  },
  B: {
    key: 'B', kind: 's', stamp: '已 登 记',
    kicker: '结局 二 · 不认领',
    title: '你把表推了回去',
    lines: [
      '你说，不是她。',
      '窗口里的人没有抬头，只是在第四栏的空白处，' +
      '画了一道很轻的斜线。',
      '他说：那这张先放着。',
      '他把四张摞好，压进一个牛皮纸袋，' +
      '在袋口写上"0417"，然后放进身后的柜子。',
      '你走出门，回头看了一眼公告栏。' +
      '那里还贴着二十几张。你数了一下，二十二张。',
      '第二天你再经过，发现有一张被换掉了。' +
      '换上去的那张，照片还是那张。',
      '你活着。这是六种走法里最干净的一种 ——' +
      '你没有在任何一栏签字。'
    ]
  },
  blank: {
    key: 'blank', kind: 'd', stamp: '已 撤 下',
    kicker: '结局 三 · 撤栏',
    title: '你在公告栏前站了一夜',
    lines: [
      '你在公告栏前站了一夜。',
      '05:40 到 06:40。路灯灭了两回，你没有走。',
      '六点四十，派出所来换栏。两个人，一辆三轮车，' +
      '一叠还没折过的新纸。',
      '他们从左边开始揭。揭一张，叠一张，压平，' +
      '码进纸箱。揭的时候没有撕破任何一张。',
      '包括你。',
      '轮到你这张的时候，其中一个人伸手抹了一下纸面，' +
      '把折痕按平。他说：这张还挺新。',
      '你被叠在第三十七张下面。纸箱盖上。',
      '换栏单上写：第四栏，撤下 87 张，上新 87 张。' +
      '经办人一名，签名栏空白。',
      '没有编号。第二天栏上多出来的第一百零四张是新的 ——' +
      '编号 1998-0417，姓名沈砚秋，女，11。',
      '你死了。换栏的时候没有人在场，' +
      '所以也没有人记录。'
    ]
  },
  claim19: {
    key: 'claim19', kind: 'd', stamp: '已 结 案',
    kicker: '结局 四 · 结案',
    title: '你去认领了 1998 年那张',
    lines: [
      '窗口早上八点开。你是第一个。',
      '你把 1998-0417 那张推过去，说：这张，我来认领。',
      '窗口里问：认领人关系。你说：本人。',
      '他要你的出生日期。你报了。' +
      '他低头核对，手指在纸上走了一遍，停住。',
      '他把"受理"两个字划掉，在旁边写上"结案"。',
      '回执是打印的。上面写着：当事人已故。',
      '死亡日期一栏有值。是 1998 年 3 月 11 日。',
      '你拿着回执走出去。走廊不长，二十七步。',
      '到对面马路的时候，是红灯。你走过去。' +
      '没有人看见你过马路。',
      '你死了。回执还在你手里，墨是干的。'
    ]
  },
  repost: {
    key: 'repost', kind: 'd', stamp: '已 核 销',
    kicker: '结局 五 · 核销',
    title: '你把自己那张贴了上去',
    lines: [
      '你把自己那张贴了上去。第二天上午十点，' +
      '有人来查证。',
      '他不看人，只看编号。手里一张表，叫"已核销"。',
      '那张表的格式是：编号 · 姓名 · 核销原因 · 经办人。',
      '你的编号在第九行。姓名栏是你自己写的那三个字。',
      '核销原因四个字：查无此人。',
      '经办人签了字，笔迹很轻，像怕按下去。',
      '你站在旁边，他没有问你。' +
      '你伸手在他表上晃了一下，他也没有反应。',
      '你确实还在。系统里没有了。',
      '你死了。查无此人 —— ' +
      '这四个字是别人写在你名下的，你签不了字。'
    ]
  },
  C: {
    key: 'C', kind: 't', stamp: '已 登 记',
    kicker: '结局 六 · 出生那天',
    title: '你给自己写了一张',
    lines: [
      '你从桌上抽了一张空白的表。',
      '姓名：你写了自己的名字。性别：你照着镜子写了。' +
      '年龄：你写了一个数，写完又划掉，重写。',
      '失踪日期：今天。失踪地点：城西，第四公告栏。',
      '联系人：本人。联系电话：你没有填。',
      '你把这张表贴在 0417 那四张旁边。' +
      '按下去的时候，图钉有点钝，用了两次力气。',
      '#TAIL# —— 编号后三位，和你那张一样。',
      '退后两步看，它和别人的启事，格式一模一样。' +
      '只有一处不同：其他人的照片，都拍在失踪之前。',
      '然后你看见了。',
      '最左边，第四排中间，比 0417 那四张还旧的一张。' +
      '纸色发黄，四角卷起来，图钉锈成褐色。',
      '那一张的日期栏写着：你的出生日期。',
      '报案人一栏写着：你母亲的名字。',
      '状态栏四个字：查无下落。',
      '你出生那天，你已经丢了。' +
      '所以他们找了 #YEARS# 年的那个孩子，从来没有走失过 ——' +
      '她只是没有到。'
    ]
  }
};
/* 9. 状态与存档 */
var DEFAULT_STATE = {
  v: STATE_VER,
  name: '',
  act: 1,
  safe: false,
  audio: false,
  sel: [],
  groups: [],          // 已并组的 tail 列表
  clueSeen: false,
  sortOrder: [],       // 玩家点选顺序
  sortDone: false,
  wrongSort: 0,
  selfRevealed: false,
  selfSearched: false,
  ending: '',
  endLogged: '',
  seenModal: [],
  startedAt: 0
};
var state = JSON.parse(JSON.stringify(DEFAULT_STATE));
function hasStorage() {
  try {
    return typeof localStorage !== 'undefined' && localStorage !== null;
  } catch (e) { return false; }
}
function loadState() {
  if (!hasStorage()) return false;
  var raw = null;
  try { raw = localStorage.getItem(STORE_KEY); } catch (e) { raw = null; }
  if (!raw) return false;
  var obj = null;
  try { obj = JSON.parse(raw); } catch (e) { obj = null; }
  if (!obj || typeof obj !== 'object') return false;
  for (var k in DEFAULT_STATE) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_STATE, k)) continue;
    if (obj[k] === undefined) obj[k] = DEFAULT_STATE[k];
  }
  if (!obj.sel || !obj.sel.push) obj.sel = [];
  if (!obj.groups || !obj.groups.push) obj.groups = [];
  if (!obj.sortOrder || !obj.sortOrder.push) obj.sortOrder = [];
  if (!obj.seenModal || !obj.seenModal.push) obj.seenModal = [];
  state = obj;
  return true;
}
function saveState() {
  if (!hasStorage()) return false;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
    return true;
  } catch (e) {
    return false;
  }
}
function wipeState() {
  if (hasStorage()) {
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
  }
  state = JSON.parse(JSON.stringify(DEFAULT_STATE));
  state.startedAt = Date.now();
  if (UI.search) UI.search.value = '';
  if (UI.nameInput) UI.nameInput.value = '';
  if (UI.gate) UI.gate.hidden = false;
  if (UI.gateErr) UI.gateErr.textContent = '';
  if (UI.sceneEnd) UI.sceneEnd.innerHTML = '';
  if (UI.modal) UI.modal.hidden = true;
  if (UI.drawer) UI.drawer.hidden = true;
}
/* 10. 编号与姓名解析 */
function todayISO() {
  var t = todayParts();
  return t.iso;
}
function resolveNo(notice) {
  return String(notice.no || '').replace('#TODAY#', yearOf(todayISO()));
}
function resolveMiss(notice) {
  return String(notice.miss || '').replace('#TODAY#', todayISO());
}
function resolveName(notice) {
  if (notice.selfCard) {
    return state.selfRevealed ? (state.name || '无名') : '（姓名栏被覆盖）';
  }
  return notice.name;
}
function noticeById(id) {
  for (var i = 0; i < NOTICES.length; i++) {
    if (NOTICES[i].id === id) return NOTICES[i];
  }
  return null;
}
function allTails() {
  var map = {};
  NOTICES.forEach(function (n) {
    var t = tailOf(resolveNo(n));
    if (!map[t]) map[t] = [];
    map[t].push(n.id);
  });
  return map;
}
/* 11. 搜索 */
function norm(s) {
  return String(s == null ? '' : s)
    .replace(/\s+/g, '')
    .toLowerCase();
}
/*
  返回匹配到的启事 id 数组。
  q 为空 → 全部。
  可搜：姓名、地点、年份、编号、联系人、特征、附言。
  自卡在被揭示姓名前，任何姓名检索都搜不到它。
*/
function searchNotices(q, opt) {
  opt = opt || {};
  var raw = String(q == null ? '' : q).trim();
  var query = norm(raw);
  var ids = [];
  for (var i = 0; i < NOTICES.length; i++) {
    var n = NOTICES[i];
    if (n.selfCard && !state.selfRevealed && !opt.forceSelf) {
      /* 姓名未被揭示：只有编号、年份、地点可命中 */
      if (!query) { ids.push(n.id); continue; }
      var bare = norm(resolveNo(n) + resolveMiss(n) + n.place + '公告栏' + '今天');
      if (bare.indexOf(query) >= 0) ids.push(n.id);
      continue;
    }
    if (!query) { ids.push(n.id); continue; }
    var hay = norm([
      resolveName(n),
      resolveNo(n),
      resolveMiss(n),
      yearOf(resolveMiss(n)),
      n.place,
      n.contact,
      n.features,
      n.height,
      n.clothes,
      n.extra ? n.extra.text : ''
    ].join(' '));
    if (hay.indexOf(query) >= 0) ids.push(n.id);
  }
  return ids;
}
/* 玩家在第三幕用自己名字检索时，是否命中自卡 */
function isSelfQuery(q) {
  if (!state.name) return false;
  return norm(q) === norm(state.name) && norm(q).length > 0;
}
/* 12. 视图工具 */
var UI = {
  board: null, sceneBoard: null, sceneSort: null, sceneEnd: null,
  threadLayer: null, tray: null, trayChips: null, trayHint: null,
  search: null, toastEl: null, toastTimer: 0, modal: null, modalBody: null,
  drawer: null, drawerBody: null, gate: null, nameInput: null, gateErr: null
};
function grabUI() {
  UI.board        = $('board');
  UI.sceneBoard   = $('sceneBoard');
  UI.sceneSort    = $('sceneSort');
  UI.sceneEnd     = $('sceneEnd');
  UI.threadLayer  = $('threadLayer');
  UI.tray         = $('tray');
  UI.trayChips    = $('trayChips');
  UI.trayHint     = $('trayHint');
  UI.search       = $('search');
  UI.toastEl      = $('toast');
  UI.modal        = $('modal');
  UI.modalBody    = $('modalBody');
  UI.drawer       = $('drawer');
  UI.drawerBody   = $('drawerBody');
  UI.gate         = $('gate');
  UI.nameInput    = $('nameInput');
  UI.gateErr      = $('gateErr');
}
function toast(msg, ms) {
  if (!UI.toastEl) return;
  UI.toastEl.textContent = msg;
  UI.toastEl.hidden = false;
  if (UI.toastTimer) clearTimeout(UI.toastTimer);
  UI.toastTimer = setTimeout(function () {
    if (UI.toastEl) UI.toastEl.hidden = true;
  }, ms || 3200);
}
/* 13. 编号显示 */
/* 缩略图：后三位被折痕挡住 */
function veiledNo(no) {
  var s = String(no == null ? '' : no);
  if (s.length <= 3) return '▮▮▮';
  return s.slice(0, s.length - 3) + '▮▮▮';
}
function clearNo(no) {
  var s = String(no == null ? '' : no);
  if (s.length <= 3) return '<span class="tail">' + esc(s) + '</span>';
  return esc(s.slice(0, s.length - 3)) + '<span class="tail">' + esc(s.slice(-3)) + '</span>';
}
/* 14. 卡片 */
var VACANT_SVG =
  '<svg viewBox="0 0 100 120" fill="none" stroke="#5d574c" stroke-width="2.4">' +
  '<ellipse cx="50" cy="42" rx="21" ry="26" />' +
  '<path d="M8 120c0-24 19-38 42-38s42 14 42 38" />' +
  '</svg>';
function cardHTML(n) {
  /* 年龄一栏：第四张写的是「未满」，因为写这张的时候，人还没到能填岁数的时候 */
  var ageShow = (n.ageText != null) ? String(n.ageText) : (String(n.age) + ' 岁');
  var no = resolveNo(n);
  var miss = resolveMiss(n);
  var nm = resolveName(n);
  var cls = 'card' + (n.old ? ' is-old' : '');
  var rot = (typeof n.rot === 'number' ? n.rot : 0);
  if (state.safe || reduceMotion) rot = 0;
  var h = '';
  h += '<article class="' + cls + '" data-id="' + esc(n.id) + '" role="button" tabindex="0"';
  h += ' style="--rot:' + rot.toFixed(2) + 'deg"';
  h += ' aria-label="启事 ' + esc(nm) + '，登记编号 ' + esc(no) + '">';
  h += '<span class="pin ' + (n.rot > 0 ? 'p2' : '') + '"></span>';
  h += '<span class="tape tl"></span><span class="tape tr"></span>';
  if (n.old) h += '<span class="tape bl"></span>';
  h += '<div class="c-head">';
  h += '<h3 class="c-title">寻 人 启 事</h3>';
  h += '<span class="c-no">' + esc(veiledNo(no)) + '</span>';
  h += '</div>';
  h += '<div class="photo' + (n.vacant ? ' vacant' : '') + '">';
  if (n.vacant) {
    h += '<div class="vacant-outline">' + VACANT_SVG + '</div>';
  } else {
    h += '<canvas data-pid="' + esc(n.id) + '"></canvas>';
  }
  h += '<span class="crease c1"></span><span class="crease c2"></span>';
  h += '<span class="blot" style="width:29%;height:23%;left:' + (n.old ? '62%' : '8%') + ';top:' + (n.old ? '6%' : '70%') + '"></span>';
  h += '<div class="no-veil"><span>NO.' + esc(veiledNo(no)) + '</span></div>';
  h += '</div>';
  h += '<h4 class="c-name">' + esc(nm);
  if (n.selfCard && !state.selfRevealed) h += '';
  else h += ' <span class="q">' + esc(n.sex) + '</span>';
  h += '</h4>';
  h += '<div class="c-fields">';
  h += '<div class="fr"><span class="k">年龄</span><span class="v">' + esc(ageShow) + '</span></div>';
  h += '<div class="fr"><span class="k">失踪</span><span class="v">' + esc(cnDate(miss)) + '</span></div>';
  h += '<div class="fr"><span class="k">地点</span><span class="v">' + esc(n.place) + '</span></div>';
  h += '<div class="fr"><span class="k">体貌</span><span class="v">' + esc(n.height) + '，' + esc(n.build) + '</span></div>';
  h += '</div>';
  if (n.extra) {
    var xc = n.extra.red ? ' xr' : '';
    if (n.extra.hand) {
      h += '<div class="c-back"><span class="hand">' + esc(n.extra.text) + '</span>';
      if (n.extra.sign) h += '<span class="who">' + esc(n.extra.sign) + '</span>';
      h += '</div>';
    } else {
      h += '<div class="c-extra"><span class="xlabel' + xc + '">' + esc(n.extra.kind) + '</span>' +
           esc(n.extra.text) + '</div>';
    }
  }
  h += '<button class="pickmark" type="button" data-pick="' + esc(n.id) + '"';
  h += ' aria-label="选择这张启事用于比对">' + (state.sel.indexOf(n.id) >= 0 ? '✓' : '+') + '</button>';
  h += '</article>';
  return h;
}
function isGrouped(id) {
  var n = noticeById(id);
  if (!n) return false;
  return state.groups.indexOf(tailOf(resolveNo(n))) >= 0;
}
function renderBoard() {
  if (!UI.board) return;
  var q = UI.search ? UI.search.value : '';
  var ids = searchNotices(q);
  var html = '';
  /* 自卡在揭示前不进公告栏 */
  ids = ids.filter(function (id) {
    var n = noticeById(id);
    if (!n) return false;
    if (n.selfCard && !state.selfRevealed) return false;
    return true;
  });
  for (var i = 0; i < ids.length; i++) {
    var n = noticeById(ids[i]);
    if (!n) continue;
    html += cardHTML(n);
  }
  UI.board.innerHTML = html;
  /* 标记已选 / 已并组 */
  paintCardStates();
  paintCardCanvases();
  var empty = $('boardEmpty');
  if (empty) empty.hidden = !(ids.length === 0);
  drawThreads();
}
function paintCardStates() {
  if (!UI.board) return;
  var cards = UI.board.querySelectorAll('.card');
  for (var i = 0; i < cards.length; i++) {
    var c = cards[i];
    var id = c.getAttribute('data-id');
    var picked = state.sel.indexOf(id) >= 0;
    if (picked) {
      if (c.className.indexOf('picked') < 0) c.className += ' picked';
    } else {
      c.className = c.className.replace(/\s*picked/g, '');
    }
    var grp = isGrouped(id);
    if (grp) {
      if (c.className.indexOf('in-group') < 0) c.className += ' in-group';
      if (!c.querySelector('.gtag')) {
        var n = noticeById(id);
        var tag = document.createElement('span');
        tag.className = 'gtag';
        tag.textContent = '第 ' + (state.groups.indexOf(tailOf(resolveNo(n))) + 1) + ' 组';
        c.appendChild(tag);
      }
    } else {
      c.className = c.className.replace(/\s*in-group/g, '');
      var old = c.querySelector('.gtag');
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }
    var pm = c.querySelector('.pickmark');
    if (pm) pm.textContent = picked ? '✓' : '+';
  }
}
function paintCardCanvases(root) {
  var scope = root || UI.board;
  if (!scope || !scope.querySelectorAll) return;
  var cvs = scope.querySelectorAll('canvas[data-pid]');
  for (var i = 0; i < cvs.length; i++) {
    var cv = cvs[i];
    var id = cv.getAttribute('data-pid');
    var n = noticeById(id);
    if (!n) continue;
    if (cv.getAttribute('data-painted') === '1' && !n._forceRepaint) continue;
    var f = makeFace(n.seed);
    drawPortrait(cv, f, { ageShift: 0 });
    cv.setAttribute('data-painted', '1');
  }
}
/* 15. 连线（同组用红线连起来） */
function drawThreads() {
  if (!UI.threadLayer || !UI.board) return;
  var groups = state.groups || [];
  if (!groups.length) {
    UI.threadLayer.innerHTML = '';
    return;
  }
  var hostRect = null;
  try { hostRect = UI.threadLayer.getBoundingClientRect(); } catch (e) { hostRect = null; }
  if (!hostRect || !hostRect.width) { UI.threadLayer.innerHTML = ''; return; }
  var svg = '<svg xmlns="http://www.w3.org/2000/svg">';
  var drew = 0;
  for (var g = 0; g < groups.length; g++) {
    var tail = groups[g];
    var members = [];
    var cards = UI.board.querySelectorAll('.card[data-id]');
    for (var i = 0; i < cards.length; i++) {
      var id = cards[i].getAttribute('data-id');
      var n = noticeById(id);
      if (!n) continue;
      if (tailOf(resolveNo(n)) !== tail) continue;
      var r = null;
      try { r = cards[i].getBoundingClientRect(); } catch (e) { r = null; }
      if (!r || !r.width) continue;
      members.push({
        x: r.left - hostRect.left + r.width * 0.5,
        y: r.top - hostRect.top + r.height * 0.34
      });
    }
    if (members.length < 2) continue;
    /* 按 x 排序，相邻连线，避免对角线糊成一团 */
    members.sort(function (a, b) { return a.x - b.x; });
    for (var k = 0; k < members.length - 1; k++) {
      var a = members[k], b = members[k + 1];
      var mx = (a.x + b.x) / 2;
      var my = (a.y + b.y) / 2 - 26;
      svg += '<path d="M' + a.x.toFixed(1) + ' ' + a.y.toFixed(1) +
             ' Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' +
             b.x.toFixed(1) + ' ' + b.y.toFixed(1) + '" ' +
             'fill="none" stroke="#b3352c" stroke-width="1.4" stroke-opacity=".72" ' +
             'stroke-dasharray="7 5" />';
      svg += '<circle cx="' + a.x.toFixed(1) + '" cy="' + a.y.toFixed(1) + '" r="2.4" fill="#b3352c" fill-opacity=".8" />';
      svg += '<circle cx="' + b.x.toFixed(1) + '" cy="' + b.y.toFixed(1) + '" r="2.4" fill="#b3352c" fill-opacity=".8" />';
      drew++;
    }
  }
  if (!drew) { UI.threadLayer.innerHTML = ''; return; }
  svg += '</svg>';
  UI.threadLayer.innerHTML = svg;
}
/* 16. 选择与比对 */
function toggleSelect(id) {
  var i = state.sel.indexOf(id);
  if (i >= 0) state.sel.splice(i, 1);
  else state.sel.push(id);
  saveState();
  paintCardStates();
  renderTray();
  if (AUDIO.on) AUDIO.rustle();
  return state.sel.slice();
}
/* 纯规则：编号后三位相同即同一人 */
function samePerson(idA, idB) {
  var a = noticeById(idA), b = noticeById(idB);
  if (!a || !b) return false;
  return tailOf(resolveNo(a)) === tailOf(resolveNo(b));
}
function compareSelection(ids) {
  var list = (ids || state.sel || []).slice();
  if (list.length < 2) {
    return { ok: false, reason: 'need-more', groups: state.groups.slice() };
  }
  var tails = {};
  for (var i = 0; i < list.length; i++) {
    var n = noticeById(list[i]);
    if (!n) continue;
    var t = tailOf(resolveNo(n));
    if (!tails[t]) tails[t] = [];
    tails[t].push(list[i]);
  }
  var keys = Object.keys(tails);
  var hits = keys.filter(function (k) { return tails[k].length >= 2; });
  if (!hits.length) {
    return { ok: false, reason: 'no-match', tails: tails, groups: state.groups.slice() };
  }
  var added = [];
  for (var h = 0; h < hits.length; h++) {
    var k = hits[h];
    if (state.groups.indexOf(k) < 0) {
      state.groups.push(k);
      added.push(k);
    }
  }
  state.sel = [];
  if (state.act < 2) state.act = 2;
  if (added.indexOf(MAIN_TAIL) >= 0 || state.groups.indexOf(MAIN_TAIL) >= 0) {
    state.clueSeen = true;
  }
  saveState();
  return {
    ok: true,
    reason: 'matched',
    added: added,
    tails: tails,
    groups: state.groups.slice(),
    mainFound: state.groups.indexOf(MAIN_TAIL) >= 0
  };
}
function renderTray() {
  if (!UI.tray) return;
  var showTray = (state.act >= 1) && (state.act < 3);
  UI.tray.hidden = !showTray;
  if (!showTray) return;
  var chips = '';
  if (state.sel.length === 0) {
    chips = '<span class="chip empty">还没选。</span>';
  } else {
    for (var i = 0; i < state.sel.length; i++) {
      var n = noticeById(state.sel[i]);
      if (!n) continue;
      chips += '<span class="chip">' + esc(resolveName(n)) +
               '<span class="cn">' + esc(veiledNo(resolveNo(n))) + '</span>' +
               '<button type="button" data-unpick="' + esc(n.id) + '" aria-label="移除">×</button></span>';
    }
  }
  if (UI.trayChips) UI.trayChips.innerHTML = chips;
  var btn = $('btnCompare');
  if (btn) btn.disabled = state.sel.length < 2;
  var toAct3 = $('btnToAct3');
  if (toAct3) toAct3.hidden = !(state.groups.indexOf(MAIN_TAIL) >= 0 && state.act < 3);
  if (UI.trayHint) {
    if (state.groups.length) {
      UI.trayHint.textContent = '已并 ' + state.groups.length + ' 组。编号后三位相同的，是同一个人。';
    } else {
      UI.trayHint.textContent = '选两张以上，看编号后三位。放大才看得清。';
    }
  }
}
/* 17. 大图 */
function openModal(id) {
  var n = noticeById(id);
  if (!n || !UI.modal || !UI.modalBody) return;
  var no = resolveNo(n);
  var miss = resolveMiss(n);
  var nm = resolveName(n);
  var revealTail = !(n.selfCard && !state.selfRevealed);
  var h = '';
  h += '<div class="m-h">寻 人 启 事</div>';
  h += '<p class="m-sub">城西街道办事处 · 第四公告栏 · 遗失与寻回</p>';
  if (!n.vacant) {
    h += '<div class="m-photo"><canvas id="modalCanvas"></canvas></div>';
  } else {
    h += '<div class="m-photo vacant" style="display:grid;place-items:center">' +
         '<div style="width:62%;opacity:.4">' + VACANT_SVG + '</div></div>';
  }
  if (revealTail) {
    h += '<div class="m-no" data-no="' + esc(no) + '">NO.' + clearNo(no) + '</div>';
  } else {
    h += '<div class="m-no veiled">NO.' + esc(veiledNo(no)) + '</div>';
  }
  h += '<table class="m-tbl">';
  h += '<tr><th>姓名</th><td>' + esc(nm) + '</td></tr>';
  h += '<tr><th>性别</th><td>' + esc(n.sex) + '</td></tr>';
  h += '<tr><th>年龄</th><td>' +
    esc((n.ageText != null) ? String(n.ageText) : (String(n.age) + ' 岁')) + '</td></tr>';
  h += '<tr><th>失踪日期</th><td>' + esc(cnDate(miss)) + '</td></tr>';
  h += '<tr><th>失踪地点</th><td>' + esc(n.place) + '</td></tr>';
  h += '<tr><th>身高体型</th><td>' + esc(n.height) + '，' + esc(n.build) + '</td></tr>';
  h += '<tr><th>衣着</th><td>' + esc(n.clothes) + '</td></tr>';
  h += '<tr><th>特征</th><td>' + esc(n.features) + '</td></tr>';
  h += '<tr><th>联系人</th><td>' + esc(n.contact) + '</td></tr>';
  h += '<tr><th>联系电话</th><td class="mono">' + esc(n.phone) + '</td></tr>';
  h += '</table>';
  if (n.extra) {
    if (n.extra.hand) {
      h += '<div class="m-back">' + esc(n.extra.text);
      if (n.extra.sign) h += '<br /><span style="display:block;text-align:right;font-size:11px;color:#6b7690">' +
        esc(n.extra.sign) + '</span>';
      h += '</div>';
    } else {
      h += '<p class="m-note"><strong>' + esc(n.extra.kind) + '：</strong>' + esc(n.extra.text) + '</p>';
    }
  }
  h += '<div class="m-actions">';
  if (state.act < 3) {
    var picked = state.sel.indexOf(n.id) >= 0;
    h += '<button class="pbtn' + (picked ? '' : ' ghost') + '" type="button" data-mpick="' + esc(n.id) + '">' +
         (picked ? '已选 · 取消' : '加入比对') + '</button>';
  }
  h += '<button class="pbtn ghost" type="button" data-mclose="1">放回去</button>';
  h += '</div>';
  UI.modalBody.innerHTML = h;
  UI.modal.hidden = false;
  if (!n.vacant) {
    var cv = $('modalCanvas');
    if (cv) drawPortrait(cv, makeFace(n.seed), { ageShift: 0 });
  }
  if (state.seenModal.indexOf(id) < 0) {
    state.seenModal.push(id);
    saveState();
  }
  if (AUDIO.on) AUDIO.rustle();
}
function closeModal() {
  if (UI.modal) UI.modal.hidden = true;
  if (UI.modalBody) UI.modalBody.innerHTML = '';
}
/* 18. 登记簿 */
function openDrawer() {
  if (!UI.drawer || !UI.drawerBody) return;
  var out = '';
  for (var i = 0; i < LEDGER_LINES.length; i++) {
    var line = LEDGER_LINES[i];
    var cls = '';
    if (/^第 4 册/.test(line)) cls = 'lg-head';
    else if (/0417/.test(line)) cls = 'lg-flag';
    else if (/^(统计|未结)/.test(line)) cls = 'lg-dim';
    if (line === '') { out += '\n'; continue; }
    if (cls) out += '<span class="' + cls + '">' + esc(line) + '</span>\n';
    else out += esc(line) + '\n';
  }
  UI.drawerBody.innerHTML = out;
  UI.drawer.hidden = false;
  if (AUDIO.on) AUDIO.rustle();
}
function closeDrawer() {
  if (UI.drawer) UI.drawer.hidden = true;
}
/* 19. 第三幕 · 排序与认领 */
function mainGroupIds() {
  var out = [];
  for (var i = 0; i < NOTICES.length; i++) {
    var n = NOTICES[i];
    if (tailOf(resolveNo(n)) === MAIN_TAIL) out.push(n.id);
  }
  return out;
}
/* 按失踪日期从早到晚 */
function chronoMain() {
  var ids = mainGroupIds();
  ids.sort(function (a, b) {
    return toNum(resolveMiss(noticeById(a))) - toNum(resolveMiss(noticeById(b)));
  });
  return ids;
}
function checkSort(order) {
  var expect = chronoMain();
  if (!order || order.length !== expect.length) return false;
  for (var i = 0; i < expect.length; i++) {
    if (order[i] !== expect[i]) return false;
  }
  return true;
}
function checkFirst(id) {
  var expect = chronoMain();
  return expect.length > 0 && id === expect[0];
}
function gotoAct3() {
  if (state.groups.indexOf(MAIN_TAIL) < 0) {
    toast('先把这个人的几张并成一组。');
    return false;
  }
  state.act = 3;
  state.sortOrder = [];
  saveState();
  renderAll();
  return true;
}
function renderAct3() {
  if (!UI.sceneSort) return;
  var ids = mainGroupIds();
  /* 展示顺序：固定但打乱，不让玩家靠"顺手"排对 */
  var display = ['c03', 'c01', 'c04', 'c02'];
  var h = '<div class="sort-wrap">';
  h += '<p class="sort-kicker">第 三 幕 · 认 领</p>';
  h += '<h2 class="sort-h">四张表，一个人。</h2>';
  h += '<p class="sort-p">' + esc(SORT_PROMPT) + '</p>';
  h += '<div class="sort-row" id="sortRow">';
  for (var i = 0; i < display.length; i++) {
    var n = noticeById(display[i]);
    if (!n) continue;
    var ord = state.sortOrder.indexOf(display[i]);
    h += '<div class="sort-slot' + (ord >= 0 ? ' answered' : '') + '" data-sid="' + esc(display[i]) + '" role="button" tabindex="0">';
    if (ord >= 0) h += '<span class="sp-ord">' + (ord + 1) + '</span>';
    h += '<div class="sp-photo"><canvas data-sidc="' + esc(display[i]) + '"></canvas></div>';
    h += '<div class="sp-year">' + esc(yearOf(resolveMiss(n))) + ' 年</div>';
    h += '<div style="font-size:11px;color:#7d766b;margin-top:2px">' + esc(resolveName(n)) + '</div>';
    h += '</div>';
  }
  h += '</div>';
  if (!state.sortDone) {
    h += '<div class="sort-q">';
    h += '<h3>点四张，按你说的顺序。</h3>';
    h += '<p>先点的排在最前。点错了可以再点一次取消。</p>';
    h += '<div class="sort-choices">';
    h += '<button class="pbtn" type="button" id="btnCheckSort"';
    if (state.sortOrder.length !== 4) h += ' disabled';
    h += '>就这个顺序</button>';
    h += '<button class="pbtn ghost" type="button" id="btnResetSort">重排</button>';
    h += '</div>';
    h += '<div class="sort-msg" id="sortMsg">';
    if (state.wrongSort > 0) h += '' + state.wrongSort + ' 次没排对。照片在变。';
    h += '</div>';
    h += '</div>';
  } else {
    h += '<div class="sort-q">';
    h += '<h3>哪一张是第一次？</h3>';
    h += '<p>不是哪一张最早登记。是哪一张，是她第一次不见。</p>';
    h += '<div class="sort-choices">';
    for (var k = 0; k < 4; k++) {
      var m = noticeById(display[k]);
      if (!m) continue;
      h += '<button class="pbtn ghost" type="button" data-first="' + esc(m.id) + '">' +
           esc(yearOf(resolveMiss(m))) + ' 年那张</button>';
    }
    h += '</div>';
    h += '<div class="sort-msg ok" id="sortMsg">顺序对了。四张并在一起，编号后三位都是 ' + esc(MAIN_TAIL) + '。</div>';
    h += '</div>';
  }
  /* 自检索区 */
  h += '<div class="sort-q" id="selfZone">';
  h += '<h3>最后一步</h3>';
  if (!state.selfRevealed) {
    h += '<p>上面那个检索框，现在还可以用。' +
         '把你自己写下的名字打进去，看看公告栏里有没有你。</p>';
  } else {
    h += '<p>你搜到了。今天那张启事，编号后三位是 <b>' + esc(MAIN_TAIL) + '</b>，' +
         '和最早那张一样。年龄一栏写着「未满」。</p>';
    h += '<p>四张表，一个人。你数了一下，从头到尾是 11、10、9、未满。' +
         '前三张一年比一年小一岁，第四张连岁数都没有 —— 因为写这张的时候，' +
         '这个人还没到能填岁数的时候。</p>';
    h += '<p>可是从第一张到今天，中间过了 ' +
         esc(String(yearOf(todayISO()) - 1998)) + ' 年。</p>';
    h += canonScarLine();
    h += canonPrevLine();
  }
  h += '<div class="sort-msg" id="selfMsg">' + (state.selfRevealed ? '检索结果已列出。' : '未检索。') + '</div>';
  h += '</div>';
  if (state.selfRevealed) {
    h += '<div class="sort-q">';
    h += '<h3>你要怎么办</h3>';
    h += '<p>窗口里的人把四张表推到你面前，笔也推了过来。他没催你。</p>';
    h += '<div class="sort-choices">';
    h += '<button class="pbtn" type="button" data-end="A">认领</button>';
    h += '<button class="pbtn ghost" type="button" data-end="B">不认领</button>';
    h += '<button class="pbtn ghost" type="button" data-end="C">把自己的启事贴上去</button>';
    h += '</div>';
    h += '<div class="sort-choices" style="margin-top:8px">';
    h += '<button class="pbtn ghost" type="button" data-end="blank">在这儿站到天亮</button>';
    h += '<button class="pbtn ghost" type="button" data-end="claim19">去认领 1998 年那张</button>';
    h += '<button class="pbtn ghost" type="button" data-end="repost">把自己那张贴上去，等查证</button>';
    h += '</div>';
    h += '<p class="sort-note">六个走法。三种活着，三种不是。</p>';
    h += canonTapeLine();
    h += '</div>';
  }
  h += '<div id="selfResults" class="sort-row" style="margin-top:14px"></div>';
  h += '</div>';
  UI.sceneSort.innerHTML = h;
  var cvs = UI.sceneSort.querySelectorAll('canvas[data-sidc]');
  for (var c = 0; c < cvs.length; c++) {
    var id2 = cvs[c].getAttribute('data-sidc');
    var nn = noticeById(id2);
    if (!nn) continue;
    drawPortrait(cvs[c], makeFace(nn.seed), { ageShift: state.sortDone ? 0 : state.wrongSort });
  }
  if (state.selfRevealed) renderSelfResults();
}
function renderSelfResults() {
  var host = $('selfResults');
  if (!host) return;
  var n = noticeById('c04');
  if (!n) return;
  var h = '';
  h += '<div class="sort-slot" data-sid="c04" style="width:170px;border-color:#b3352c">';
  h += '<div class="sp-photo"><canvas id="selfCanvas"></canvas></div>';
  h += '<div class="sp-year">' + esc(yearOf(todayISO())) + ' 年 · 今天</div>';
  h += '<div style="font-size:11px;color:#b3352c;margin-top:2px">' + esc(state.name) + '</div>';
  h += '</div>';
  h += '<div style="flex:1;min-width:180px;font-size:12.5px;line-height:1.9;color:#4a443c">';
  h += '编号 NO.<b style="font-family:monospace">' + esc(resolveNo(n)) + '</b><br />';
  h += '年龄 未满　失踪日期 ' + esc(cnDate(todayISO())) + '<br />';
  h += '地点 ' + esc(n.place) + '<br />';
  h += '联系人 本人';
  h += '<br /><span style="color:#7d766b">照片和 1998 年那张是同一张。' +
       '但你从来没见过这张照片。</span>';
  h += '</div>';
  host.innerHTML = h;
  var cv = $('selfCanvas');
  if (cv) drawPortrait(cv, makeFace(n.seed), { ageShift: 0 });
}
/* 排错：让四张照片逐张老去 */
function ageThePhotos() {
  var cvs = UI.sceneSort ? UI.sceneSort.querySelectorAll('canvas[data-sidc]') : [];
  for (var i = 0; i < cvs.length; i++) {
    var id = cvs[i].getAttribute('data-sidc');
    var n = noticeById(id);
    if (!n) continue;
    drawPortrait(cvs[i], makeFace(n.seed), { ageShift: state.wrongSort + 1 });
    cvs[i].className = 'age-flick';
  }
  setTimeout(function () {
    for (var j = 0; j < cvs.length; j++) cvs[j].className = '';
  }, 520);
}
/* 20. 结局 */
function finish(which) {
  var e = ENDINGS[which];
  if (!e || !UI.sceneEnd) return false;
  state.ending = which;
  state.act = 4;
  saveState();
  /* 主线存档层：同一个结局只登记一次。
     renderAll 会反复调 finish，不设闸门的话每渲染一遍就多记一次死亡。 */
  if (state.endLogged !== which) {
    canonFinish(e.kind, which);
    state.endLogged = which;
    saveState();
  }
  var nm = state.name || '无名';
  var lines = e.lines.map(function (s) {
    return s.replace(/#NAME#/g, nm)
            .replace(/#TAIL#/g, MAIN_TAIL)
            .replace(/#YEARS#/g, String(yearOf(todayISO()) - 1998));
  });
  var dth = canonDeaths();
  var its = canonItems();
  var kindWord = e.kind === 'd' ? '死亡' : (e.kind === 't' ? '真相' : '存活');
  var pre = canonPrev();
  var h = '<div class="end-wrap">';
  h += '<p class="end-kicker">' + esc(e.kicker) + '　·　' + esc(kindWord) + '</p>';
  h += '<div class="end-stamp">' + esc(e.stamp || '已 登 记') + '</div>';
  h += '<h2 class="end-h">' + esc(e.title) + '</h2>';
  h += '<div class="end-body">';
  for (var i = 0; i < lines.length; i++) {
    h += '<p>' + esc(lines[i]) + '</p>';
  }
  h += '</div>';
  h += '<div class="end-reckon">';
  h += '类别　' + esc(e.kind) + '　' + esc(kindWord) + '　·　代号　' + esc(which) + '<br />';
  h += '本次为第 ' + esc(String(dth)) + ' 次死亡　·　' +
       '已得信物 ' + esc(String(its.length)) + ' / 6<br />';
  h += '前案　' + (pre
    ? esc(pre.name) + '　' + esc(pre.end) + '　' + (pre.kind === 'd' ? '当事人死亡' : '未结')
    : '无');
  h += '</div>';
  h += '<div class="end-sig">';
  h += '登记人：' + esc(nm) + '<br />';
  h += '登记日期：' + esc(cnDate(todayISO())) + '（' + esc(WEEK[new Date().getDay()]) + '）<br />';
  h += '受理编号：' + esc(yearOf(todayISO())) + '-' + esc(MAIN_TAIL) + '<br />';
  h += '本页不联网。这个名字只存在这台电脑里。';
  h += '</div>';
  h += '<div class="end-actions">';
  h += '<button class="pbtn ghost" type="button" data-replay="1">重新翻一遍公告栏</button>';
  h += '</div>';
  h += '</div>';
  UI.sceneEnd.innerHTML = h;
  UI.sceneEnd.hidden = false;
  if (UI.sceneBoard) UI.sceneBoard.hidden = true;
  if (UI.sceneSort) UI.sceneSort.hidden = true;
  if (UI.tray) UI.tray.hidden = true;
  /* 结局页没有 Canvas 要动；本篇没有常驻 rAF，安全模式下也不会起来 */
  if (AUDIO.on) AUDIO.thud();
  saveState();
  return true;
}

/* 21. 路由 / 渲染总入口 */
function renderAll() {
  if (UI.sceneBoard) UI.sceneBoard.hidden = (state.act >= 3);
  if (UI.sceneSort) UI.sceneSort.hidden = (state.act !== 3);
  if (UI.sceneEnd) UI.sceneEnd.hidden = (state.act !== 4);
  if (state.act === 4) {
    if (state.ending) finish(state.ending);
    return;
  }
  if (state.act === 3) {
    if (UI.tray) UI.tray.hidden = true;
    renderAct3();
  } else {
    renderBoard();
    renderTray();
  }
}
/* 22. 搜索处理 */
function doSearch(q) {
  var raw = String(q == null ? '' : q);
  if (UI.search && UI.search.value !== raw) UI.search.value = raw;
  /* 第三幕：用自己的名字检索 → 揭示自卡 */
  if (state.act >= 3 && isSelfQuery(raw)) {
    if (!state.selfRevealed) {
      state.selfRevealed = true;
      state.selfSearched = true;
      saveState();
      renderAct3();
      if (AUDIO.on) AUDIO.breath();
      toast('检索到 1 条。今天登记。', 4200);
    } else {
      renderAct3();
    }
    return { ids: ['c04'], self: true };
  }
  var ids = searchNotices(raw);
  ids = ids.filter(function (id) {
    var n = noticeById(id);
    return !(n && n.selfCard && !state.selfRevealed);
  });
  if (state.act >= 3) {
    var host = $('selfResults');
    if (host) {
      if (!raw) host.innerHTML = '';
      else if (state.selfRevealed) {
        host.innerHTML = '<div style="font-size:12.5px;color:#4a443c">' +
          '「' + esc(raw) + '」没有更多结果。只有那一条。</div>';
      } else {
        host.innerHTML = '<div style="font-size:12.5px;color:#4a443c">' +
          '「' + esc(raw) + '」在公告栏里没有对应的人。</div>';
      }
    }
  } else if (UI.board) {
    renderBoard();
    var empty = $('boardEmpty');
    if (empty) empty.hidden = ids.length > 0;
  }
  var tick = $('tickerText');
  if (tick && raw) {
    tick.textContent = '「' + raw + '」：' + ids.length + ' 条。';
  } else if (tick) {
    tick.textContent = '共 ' + TOTAL_BOARD + ' 张启事。纸张有折痕的地方，编号看不清。';
  }
  return { ids: ids, self: false };
}
/* 23. 事件绑定 */
function bindEvents() {
  /* 开场 */
  var gateGo = $('gateGo');
  if (gateGo) gateGo.addEventListener('click', submitGate);
  if (UI.nameInput) {
    UI.nameInput.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); submitGate(); }
    });
  }
  /* 搜索 */
  if (UI.search) {
    UI.search.addEventListener('input', function () {
      doSearch(UI.search.value);
      var clr = $('searchClear');
      if (clr) clr.hidden = !UI.search.value;
    });
    UI.search.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        UI.search.value = '';
        doSearch('');
        var clr = $('searchClear');
        if (clr) clr.hidden = true;
      }
    });
  }
  var sc = $('searchClear');
  if (sc) sc.addEventListener('click', function () {
    if (UI.search) UI.search.value = '';
    doSearch('');
    sc.hidden = true;
  });
  /* 公告栏委托 */
  if (UI.board) {
    UI.board.addEventListener('click', function (ev) {
      var pick = ev.target.closest ? ev.target.closest('[data-pick]') : null;
      if (pick) {
        ev.preventDefault();
        ev.stopPropagation();
        toggleSelect(pick.getAttribute('data-pick'));
        return;
      }
      var card = ev.target.closest ? ev.target.closest('.card') : null;
      if (!card) return;
      openModal(card.getAttribute('data-id'));
    });
    UI.board.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var card = ev.target.closest ? ev.target.closest('.card') : null;
      if (!card) return;
      ev.preventDefault();
      openModal(card.getAttribute('data-id'));
    });
  }
  /* 比对台 */
  if (UI.trayChips) {
    UI.trayChips.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-unpick]') : null;
      if (!b) return;
      toggleSelect(b.getAttribute('data-unpick'));
    });
  }
  var btnCmp = $('btnCompare');
  if (btnCmp) btnCmp.addEventListener('click', function () {
    var res = compareSelection(state.sel);
    if (!res.ok) {
      if (res.reason === 'need-more') toast('至少选两张。');
      else {
        toast('这几张编号后三位都不一样。再放大看看。', 4000);
        if (AUDIO.on) AUDIO.dull();
      }
      return;
    }
    paintCardStates();
    renderTray();
    drawThreads();
    if (AUDIO.on) AUDIO.chime();
    if (res.mainFound) {
      toast('编号后三位都是 ' + MAIN_TAIL + '。四张，一个人。', 4600);
      var to3 = $('btnToAct3');
      if (to3) to3.hidden = false;
    } else {
      toast('并成一组。编号后三位都是 ' + res.added.join('、') + '。', 4000);
    }
    if (state.clueSeen && res.mainFound) {
      var tick = $('tickerText');
      if (tick) tick.textContent = '已并组 ' + state.groups.length + ' 组。' + CLUE_TEXT;
    }
  });
  var btnClr = $('btnClearSel');
  if (btnClr) btnClr.addEventListener('click', function () {
    state.sel = [];
    saveState();
    paintCardStates();
    renderTray();
  });
  var btnTo3 = $('btnToAct3');
  if (btnTo3) btnTo3.addEventListener('click', gotoAct3);
  /* 大图 */
  var mc = $('modalClose');
  if (mc) mc.addEventListener('click', closeModal);
  if (UI.modal) {
    UI.modal.addEventListener('click', function (ev) {
      if (ev.target.getAttribute && ev.target.getAttribute('data-close')) { closeModal(); return; }
      if (ev.target.getAttribute && ev.target.getAttribute('data-mclose')) { closeModal(); return; }
      var mp = ev.target.closest ? ev.target.closest('[data-mpick]') : null;
      if (mp) {
        var id = mp.getAttribute('data-mpick');
        toggleSelect(id);
        openModal(id);
        return;
      }
    });
  }
  /* 登记簿 */
  var bf = $('btnFile');
  if (bf) bf.addEventListener('click', openDrawer);
  var dc = $('drawerClose');
  if (dc) dc.addEventListener('click', closeDrawer);
  if (UI.drawer) {
    UI.drawer.addEventListener('click', function (ev) {
      if (ev.target.getAttribute && ev.target.getAttribute('data-close')) closeDrawer();
    });
  }
  /* 第三幕委托 */
  if (UI.sceneSort) {
    UI.sceneSort.addEventListener('click', function (ev) {
      var slot = ev.target.closest ? ev.target.closest('[data-sid]') : null;
      if (slot && !state.sortDone) {
        var id = slot.getAttribute('data-sid');
        var i = state.sortOrder.indexOf(id);
        if (i >= 0) state.sortOrder.splice(i, 1);
        else if (state.sortOrder.length < 4) state.sortOrder.push(id);
        saveState();
        renderAct3();
        if (AUDIO.on) AUDIO.rustle();
        return;
      }
      var chk = ev.target.closest ? ev.target.closest('#btnCheckSort') : null;
      if (chk) { doCheckSort(); return; }
      var rst = ev.target.closest ? ev.target.closest('#btnResetSort') : null;
      if (rst) { state.sortOrder = []; saveState(); renderAct3(); return; }
      var first = ev.target.closest ? ev.target.closest('[data-first]') : null;
      if (first) { doAnswerFirst(first.getAttribute('data-first')); return; }
      var end = ev.target.closest ? ev.target.closest('[data-end]') : null;
      if (end) { finish(end.getAttribute('data-end')); return; }
    });
  }
  if (UI.sceneEnd) {
    UI.sceneEnd.addEventListener('click', function (ev) {
      var r = ev.target.closest ? ev.target.closest('[data-replay]') : null;
      if (r) {
        state.act = 1;
        state.sortOrder = [];
        state.sortDone = false;
        state.wrongSort = 0;
        state.selfRevealed = false;
        state.ending = '';
        saveState();
        renderAll();
        window.scrollTo(0, 0);
      }
    });
  }
  /* 音效 / 安全 */
  var ba = $('btnAudio');
  if (ba) ba.addEventListener('click', function () {
    state.audio = !state.audio;
    AUDIO.on = state.audio;
    if (state.audio) { AUDIO.ensure(); AUDIO.resume(); AUDIO.rustle(); }
    ba.textContent = '音效 · ' + (state.audio ? '开' : '关');
    ba.setAttribute('aria-pressed', state.audio ? 'true' : 'false');
    saveState();
  });
  var bs = $('btnSafe');
  if (bs) bs.addEventListener('click', function () {
    state.safe = !state.safe;
    document.body.classList.toggle('safe', state.safe);
    bs.textContent = state.safe ? '安全模式 · 开' : '安全模式';
    bs.setAttribute('aria-pressed', state.safe ? 'true' : 'false');
    saveState();
    renderAll();
  });
  /* 调试台 */
  var cc = $('conClose');
  if (cc) cc.addEventListener('click', function () {
    var c = $('console');
    if (c) c.hidden = true;
  });
  var con = $('console');
  if (con) {
    con.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!b) return;
      debugAct(b.getAttribute('data-act'));
    });
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', function (ev) {
      if (ev.ctrlKey && ev.shiftKey && (ev.key === 'D' || ev.key === 'd')) {
        ev.preventDefault();
        toggleConsole();
        return;
      }
      if (ev.key === 'Escape') {
        closeModal();
        closeDrawer();
      }
    });
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('resize', function () {
      if (UI.board) drawThreads();
    });
  }
}
function submitGate() {
  var v = UI.nameInput ? String(UI.nameInput.value || '').trim() : '';
  v = v.replace(/\s+/g, '');
  if (!v) {
    if (UI.gateErr) UI.gateErr.hidden = false;
    return;
  }
  if (v.length > 12) v = v.slice(0, 12);
  state.name = v;
  state.startedAt = Date.now();
  if (UI.gateErr) UI.gateErr.hidden = true;
  saveState();
  if (UI.gate) UI.gate.hidden = true;
  if (AUDIO.on) AUDIO.rustle();
  renderAll();
  updateTickerDate();
}
function doCheckSort() {
  if (checkSort(state.sortOrder)) {
    state.sortDone = true;
    saveState();
    renderAct3();
    if (AUDIO.on) AUDIO.chime();
    return;
  }
  state.wrongSort += 1;
  saveState();
  ageThePhotos();
  if (AUDIO.on) AUDIO.dull();
  var msg = $('sortMsg');
  if (msg) {
    msg.className = 'sort-msg bad';
    msg.textContent = state.wrongSort >= 3
      ? '还是不对。照片比刚才又老了一点。你确定自己记得顺序吗。'
      : '顺序不对。四张照片同时动了一下 —— 像是被重新拍过。';
  }
  setTimeout(function () { renderAct3(); }, 560);
}
function doAnswerFirst(id) {
  if (checkFirst(id)) {
    state.sortDone = true;
    saveState();
    renderAct3();
    if (AUDIO.on) AUDIO.chime();
    toast('1998 年那张是第一次。也是唯一一次有人真的报过案。', 5000);
    return;
  }
  state.wrongSort += 1;
  saveState();
  ageThePhotos();
  if (AUDIO.on) AUDIO.dull();
  var msg = $('sortMsg');
  if (msg) {
    msg.className = 'sort-msg bad';
    msg.textContent = '不是这张。你再看看年龄那一栏。';
  }
  setTimeout(function () { renderAct3(); }, 560);
}
/* 24. 调试台 */
function toggleConsole() {
  var c = $('console');
  if (!c) return;
  c.hidden = !c.hidden;
  if (!c.hidden) dumpConsole();
}
function dumpConsole() {
  var body = $('conBody');
  if (!body) return;
  var t = todayParts();
  var lines = [
    'act        = ' + state.act,
    'name       = ' + (state.name || '(未登记)'),
    'today      = ' + t.iso + ' 周' + WEEK[t.w],
    'sel        = [' + state.sel.join(', ') + ']',
    'groups     = [' + state.groups.join(', ') + ']',
    'mainFound  = ' + (state.groups.indexOf(MAIN_TAIL) >= 0),
    'clueSeen   = ' + state.clueSeen,
    'sortOrder  = [' + state.sortOrder.join(', ') + ']',
    'sortDone   = ' + state.sortDone,
    'wrongSort  = ' + state.wrongSort,
    'selfReveal = ' + state.selfRevealed,
    'ending     = ' + (state.ending || '-'),
    'safe       = ' + state.safe,
    'audio      = ' + state.audio,
    'reducedMot = ' + reduceMotion,
    'notices    = ' + NOTICES.length,
    'storage    = ' + (hasStorage() ? 'yes' : 'no')
  ];
  body.textContent = lines.join('\n');
}
function debugAct(a) {
  if (a === 'goto1') {
    state.act = 1; saveState(); renderAll(); dumpConsole();
  } else if (a === 'goto2') {
    state.act = 2; saveState(); renderAll(); dumpConsole();
  } else if (a === 'goto3') {
    if (state.groups.indexOf(MAIN_TAIL) < 0) state.groups.push(MAIN_TAIL);
    state.act = 3; saveState(); renderAll(); dumpConsole();
  } else if (a === 'reveal') {
    toast('编号后三位：' + mainGroupIds().length + ' 张 ' + MAIN_TAIL);
    var cards = UI.board ? UI.board.querySelectorAll('.no-veil span') : [];
    for (var i = 0; i < cards.length; i++) {
      var cv = cards[i];
      var card = cv.closest ? cv.closest('.card') : null;
      if (!card) continue;
      var n = noticeById(card.getAttribute('data-id'));
      if (!n) continue;
      cv.textContent = 'NO.' + resolveNo(n);
      cv.style.filter = 'none';
    }
    dumpConsole();
  } else if (a === 'group') {
    state.groups = [MAIN_TAIL];
    if (state.act < 2) state.act = 2;
    saveState(); renderAll(); dumpConsole();
  } else if (a === 'endA') { finish('A'); }
  else if (a === 'endB') { finish('B'); }
  else if (a === 'endC') { finish('C'); }
  else if (a === 'endBlank') { finish('blank'); }
  else if (a === 'endClaim19') { finish('claim19'); }
  else if (a === 'endRepost') { finish('repost'); }
  else if (a === 'wipe') {
    wipeState();
    state.startedAt = Date.now();
    if (UI.gate) UI.gate.hidden = false;
    if (UI.nameInput) UI.nameInput.value = '';
    document.body.classList.remove('safe');
    renderAll();
    dumpConsole();
  }
}
/* 25. 环境 */
function updateTickerDate() {
  var t = todayParts();
  var right = $('tickerRight');
  if (right) {
    right.textContent = '今天 ' + t.y + ' 年 ' + t.m + ' 月 ' + t.d + ' 日 · 星期' + WEEK[t.w];
  }
}
function applyFlags() {
  var href = '';
  try { href = String((typeof location !== 'undefined' && location.href) || ''); } catch (e) { href = ''; }
  if (/[?&]c=1/.test(href)) {
    var c = $('console');
    if (c) { c.hidden = false; dumpConsole(); }
  }
  if (/#safe/.test(href)) {
    state.safe = true;
    try { document.body.classList.add('safe'); } catch (e) {}
    var bs = $('btnSafe');
    if (bs) { bs.textContent = '安全模式 · 开'; bs.setAttribute('aria-pressed', 'true'); }
  }
  if (reduceMotion) {
    try { document.body.classList.add('safe'); } catch (e) {}
  }
}
/* 26. 启动 */
function boot() {
  grabUI();
  var had = loadState();
  if (!state.name) state.name = '';
  /* 版本不符：直接清掉，别让旧档把人卡住 */
  if (state.v !== STATE_VER) {
    wipeState();
    had = false;
  }
  applyFlags();
  if (state.safe) {
    try { document.body.classList.add('safe'); } catch (e) {}
    var bs = $('btnSafe');
    if (bs) { bs.textContent = '安全模式 · 开'; bs.setAttribute('aria-pressed', 'true'); }
  }
  AUDIO.on = !!state.audio;
  var ba = $('btnAudio');
  if (ba) {
    ba.textContent = '音效 · ' + (AUDIO.on ? '开' : '关');
    ba.setAttribute('aria-pressed', AUDIO.on ? 'true' : 'false');
  }
  updateTickerDate();
  renderRuleRecords();
  /* 主线存档层里已经有名字，就预填到登记表上 */
  if (!state.name) {
    var pn = canonName();
    if (pn && UI.nameInput) {
      try { UI.nameInput.value = pn; } catch (e) {}
    }
  }
  /* 开场 */
  if (UI.gate) {
    if (state.name) {
      UI.gate.hidden = true;
    } else {
      UI.gate.hidden = false;
      if (UI.nameInput) {
        try { UI.nameInput.focus(); } catch (e) {}
      }
    }
  }
  bindEvents();
  renderAll();
  if (state.act === 3 && state.sortDone) {
    /* 回来的位置 */
  }
  var tick = $('tickerText');
  if (tick && !state.groups.length) {
    tick.textContent = '共 ' + TOTAL_BOARD + ' 张启事。纸张有折痕的地方，编号看不清。';
  }
  if (had && state.name) {
    toast('欢迎回来，' + state.name + '。上次看到 ' + (state.act >= 4 ? '最后' : '第 ' + Math.min(state.act, 3) + ' 幕') + '。', 3600);
  }
}
/* 27. 自测接口 */
LOST_API.getState   = function () { return state; };
LOST_API.setAct     = function (n) { state.act = n; saveState(); renderAll(); };
LOST_API.notices    = function () { return NOTICES; };
LOST_API.count      = function () { return NOTICES.length; };
LOST_API.renderAll  = renderAll;
LOST_API.search     = doSearch;
LOST_API.searchPure = searchNotices;
LOST_API.samePerson = samePerson;
LOST_API.compare    = function (ids) {
  var r = compareSelection(ids);
  paintCardStates();
  renderTray();
  drawThreads();
  return r;
};
LOST_API.checkSort  = checkSort;
LOST_API.checkFirst = checkFirst;
LOST_API.chronoMain = chronoMain;
LOST_API.mainGroup  = mainGroupIds;
LOST_API.mainTail   = function () { return MAIN_TAIL; };
LOST_API.finish     = finish;
LOST_API.save       = saveState;
LOST_API.load       = loadState;
LOST_API.wipe       = wipeState;
LOST_API.key        = function () { return STORE_KEY; };
LOST_API.setName    = function (v) { state.name = v; saveState(); };
LOST_API.gotoAct3   = gotoAct3;
LOST_API.resolveNo  = resolveNo;
LOST_API.todayISO   = todayISO;
LOST_API.veiledNo   = veiledNo;
LOST_API.makeFace   = makeFace;
LOST_API.drawPortrait = drawPortrait;
LOST_API.openModal  = openModal;
LOST_API.closeModal = closeModal;
LOST_API.openDrawer = openDrawer;
LOST_API.debugAct   = debugAct;
LOST_API.toast      = toast;
LOST_API.doCheckSort = doCheckSort;
LOST_API.answerFirst = doAnswerFirst;
LOST_API.boot       = boot;
LOST_API.toggleSelect = toggleSelect;
LOST_API.ledgerLines = function () { return LEDGER_LINES; };
LOST_API.endings    = ENDINGS;

if (typeof window !== 'undefined') {
  window.LOST = LOST_API;
}
/* 28. 自动启动 */
function ready() {
  try { boot(); } catch (e) {
    if (typeof console !== 'undefined' && console.error) console.error('[lost] boot failed', e);
  }
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ready);
  } else {
    ready();
  }
}
})();
