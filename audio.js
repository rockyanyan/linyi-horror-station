/* 邻驿 · 智慧社区驿站 —— 全合成音效（WebAudio，无任何音频文件） */
(function (global) {
  'use strict';

  var ctx = null, master = null, noiseBuf = null, enabled = false;
  var activeNodes = [];

  function ensure() {
    if (ctx) return ctx;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    return ctx;
  }

  function noise() {
    if (noiseBuf) return noiseBuf;
    var len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function track(node, until) {
    activeNodes.push({ node: node, until: until });
    if (activeNodes.length > 64) activeNodes.shift();
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  /* ---------------- 提示音：驿站广播「叮咚」 ---------------- */
  function chime() {
    if (!enabled || !ensure()) return;
    var t = now();
    [880, 1174.7].forEach(function (f, i) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.16);
      g.gain.linearRampToValueAtTime(0.16, t + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.16 + 1.5);
      o.connect(g); g.connect(master);
      o.start(t + i * 0.16); o.stop(t + i * 0.16 + 1.6);
      track(o, t + i * 0.16 + 1.6);
    });
  }

  /* ---------------- 扫码「嘀」 ---------------- */
  function beep(freq, dur, vol) {
    if (!enabled || !ensure()) return;
    freq = freq || 1240; dur = dur || 0.09; vol = vol == null ? 0.12 : vol;
    var t = now();
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
    track(o, t + dur + 0.02);
  }

  /* ---------------- 柜门弹开的机械声 ---------------- */
  function latch() {
    if (!enabled || !ensure()) return;
    var t = now();
    // 低频「咔」
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.14);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.2);
    track(o, t + 0.2);
    // 金属摩擦
    var s = ctx.createBufferSource(); s.buffer = noise();
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200, t);
    bp.frequency.exponentialRampToValueAtTime(900, t + 0.3);
    bp.Q.value = 6;
    var g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.001, t);
    g2.gain.linearRampToValueAtTime(0.10, t + 0.03);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    s.connect(bp); bp.connect(g2); g2.connect(master);
    s.start(t); s.stop(t + 0.4);
    track(s, t + 0.4);
  }

  /* ---------------- 心跳 ---------------- */
  function heartbeat(times) {
    if (!enabled || !ensure()) return;
    times = times || 1;
    var t0 = now();
    for (var k = 0; k < times; k++) {
      var t = t0 + k * 1.05;
      [0, 0.28].forEach(function (off, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(i ? 46 : 58, t + off);
        o.frequency.exponentialRampToValueAtTime(i ? 32 : 40, t + off + 0.2);
        g.gain.setValueAtTime(0, t + off);
        g.gain.linearRampToValueAtTime(i ? 0.16 : 0.26, t + off + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.26);
        o.connect(g); g.connect(master);
        o.start(t + off); o.stop(t + off + 0.3);
        track(o, t + off + 0.3);
      });
    }
  }

  /* ---------------- 低语（噪声 + 共振峰，非人声） ---------------- */
  function whisper(dur) {
    if (!enabled || !ensure()) return;
    dur = dur || 2.2;
    var t = now();
    var s = ctx.createBufferSource(); s.buffer = noise(); s.loop = true;
    var f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 640; f1.Q.value = 9;
    var f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1180; f2.Q.value = 12;
    var g = ctx.createGain(); g.gain.value = 0;
    // 音量做成人说话那样的起伏
    var steps = 26;
    for (var i = 0; i <= steps; i++) {
      var tt = t + (dur * i / steps);
      var v = 0.02 + Math.random() * 0.055 * (0.4 + 0.6 * Math.sin(i * 1.7));
      g.gain.linearRampToValueAtTime(v, tt);
      f1.frequency.linearRampToValueAtTime(520 + Math.random() * 320, tt);
      f2.frequency.linearRampToValueAtTime(980 + Math.random() * 500, tt);
    }
    g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(f1); f1.connect(g);
    s.connect(f2); f2.connect(g);
    g.connect(master);
    s.start(t); s.stop(t + dur + 0.1);
    track(s, t + dur + 0.1);
  }

  /* ---------------- 尖啸（跳脸用） ---------------- */
  function scream(dur) {
    if (!enabled || !ensure()) return;
    dur = dur || 0.9;
    var t = now();
    // 噪声层
    var s = ctx.createBufferSource(); s.buffer = noise(); s.loop = true;
    var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    var gs = ctx.createGain();
    gs.gain.setValueAtTime(0.001, t);
    gs.gain.linearRampToValueAtTime(0.30, t + 0.02);
    gs.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(hp); hp.connect(gs); gs.connect(master);
    s.start(t); s.stop(t + dur + 0.05);
    track(s, t + dur + 0.05);

    // 失谐振荡器层
    var shaper = ctx.createWaveShaper();
    var curve = new Float32Array(1024);
    for (var i = 0; i < 1024; i++) {
      var x = i / 512 - 1;
      curve[i] = Math.tanh(x * 4.5);
    }
    shaper.curve = curve;
    var g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.001, t);
    g2.gain.linearRampToValueAtTime(0.20, t + 0.03);
    g2.gain.exponentialRampToValueAtTime(0.001, t + dur);
    shaper.connect(g2); g2.connect(master);
    [1860, 1965, 2075, 2420].forEach(function (f) {
      var o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + dur);
      og.gain.value = 0.25;
      o.connect(og); og.connect(shaper);
      o.start(t); o.stop(t + dur + 0.05);
      track(o, t + dur + 0.05);
    });
  }

  /* ---------------- 静电（切换监控 / 闪屏） ---------------- */
  function static_(dur, vol) {
    if (!enabled || !ensure()) return;
    dur = dur || 0.25; vol = vol == null ? 0.07 : vol;
    var t = now();
    var s = ctx.createBufferSource(); s.buffer = noise(); s.loop = true;
    var bp = ctx.createBiquadFilter(); bp.type = 'highpass'; bp.frequency.value = 1400;
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(bp); bp.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
    track(s, t + dur + 0.02);
  }

  /* ---------------- 持续底噪（环境） ---------------- */
  var droneNode = null;
  function drone(on) {
    if (!ensure()) return;
    if (on) {
      if (droneNode) return;
      var t = now();
      var s = ctx.createBufferSource(); s.buffer = noise(); s.loop = true;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
      var g = ctx.createGain(); g.gain.value = 0;
      g.gain.linearRampToValueAtTime(0.035, t + 3);
      s.connect(lp); lp.connect(g); g.connect(master);
      s.start(t);
      // 一个很低的嗡鸣
      var o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine'; o.frequency.value = 52; og.gain.value = 0.02;
      o.connect(og); og.connect(master); o.start(t);
      droneNode = { src: s, osc: o, gain: g, og: og };
    } else if (droneNode) {
      var d = droneNode; droneNode = null;
      var tt = now();
      try {
        d.gain.gain.cancelScheduledValues(tt);
        d.gain.gain.setValueAtTime(d.gain.gain.value, tt);
        d.gain.gain.linearRampToValueAtTime(0, tt + 1.2);
        d.og.gain.linearRampToValueAtTime(0, tt + 1.2);
        d.src.stop(tt + 1.3); d.osc.stop(tt + 1.3);
      } catch (e) { }
    }
  }

  /* ---------------- 语音（系统 TTS，可关） ---------------- */
  function speak(text, opts) {
    if (!enabled) return;
    if (!global.speechSynthesis || !global.SpeechSynthesisUtterance) return;
    try {
      global.speechSynthesis.cancel();
      var u = new global.SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN';
      u.rate = (opts && opts.rate) || 0.62;
      u.pitch = (opts && opts.pitch) || 0.1;
      u.volume = (opts && opts.volume) || 0.85;
      global.speechSynthesis.speak(u);
    } catch (e) { }
  }

  function stopAll() {
    try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (e) { }
    activeNodes.forEach(function (rec) {
      try { rec.node.stop(); } catch (e) { }
    });
    activeNodes = [];
    drone(false);
  }

  function setEnabled(v) {
    enabled = !!v;
    if (enabled) { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); }
    else stopAll();
  }

  global.Audio_ = {
    setEnabled: setEnabled,
    isEnabled: function () { return enabled; },
    chime: chime,
    beep: beep,
    latch: latch,
    heartbeat: heartbeat,
    whisper: whisper,
    scream: scream,
    static: static_,
    drone: drone,
    speak: speak,
    stopAll: stopAll
  };
})(window);
