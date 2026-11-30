// ドリル飯店(旧 餃子とドリル): 画面・さわり心地・音・ふるえ・進行。遊びの式は game.js。
// 絵は 生成写真(v3 = 正面打ち: 素手で持った餃子 3 種・真正面のネジの頭・自分の腕ごしのドリル・明るい机 + 皿・カセットコンロの鍋。皿と鍋の小さい餃子は v1 の真上からの絵)。前の版(v2 = 右上から斜めに打つ)は git の tag v2 と pakyun.net/gyoza/v2/。
// コードで描いているのは くぼみの影・粉・飛ぶ具・泡・湯気・回転の筋・腕の延長だけ。
(function () {
  'use strict';
  var G = window.GZGame, K = G.K, Q = new URLSearchParams(location.search);
  // ---- 設定(端末に保存。アプリに包んでも WebView の localStorage で そのまま残る)----
  // mode = 打ち方(front = 正面 / side = 右上から斜め = 前の v2)、bgm・sfx・vib = 入/切、lang = auto / ja / en
  var SET_KEY = 'gyoza.settings.v1', SET = { mode: 'front', bgm: true, sfx: true, vib: true, lang: 'auto' };
  try { var sv = JSON.parse(localStorage.getItem(SET_KEY) || '{}'); for (var sk in SET) if (sv && typeof sv[sk] === typeof SET[sk]) SET[sk] = sv[sk]; } catch (e) {}
  function saveSet() { try { localStorage.setItem(SET_KEY, JSON.stringify(SET)); } catch (e) {} }
  if (Q.get('mode') === 'side' || Q.get('mode') === 'front') SET.mode = Q.get('mode');      // ?mode= は その回だけ(保存しない)。/gyoza/v2/ は ?mode=side へ送る
  var LANG = Q.get('lang') || (SET.lang !== 'auto' ? SET.lang : navigator.language || 'ja');
  var JA = LANG.toLowerCase().indexOf('ja') === 0;
  function T(ja, en) { return JA ? ja : en; }
  document.documentElement.lang = JA ? 'ja' : 'en';
  document.title = T('ドリル飯店', 'Drill Diner');

  // ---- 舞台(幅 1080 の座標。高さは画面の縦横比で決まる)----
  var W = 1080, H = 1920, U = 1, DPR = 1;
  var PXU = 130;                                 // ネジの長さ 1.0 = 130 px
    var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage'), cBg = $('bg'), cFx = $('fx');
  var bg = cBg.getContext('2d'), fx = cFx.getContext('2d');
  var img = {}, ready = false;
  var INK = '#231a14', PAPER = '#fbf7ef', RED = '#c8241b', GOLD = '#d6a84a';
  // 字(11-27 作り直し。ユウキさん「フォントに AI っぽさ。タイトルは 町中華の看板風に。色は白と赤」):
  // 壁の短冊だけ = Yuji Syuku(筆。数字は抜いてある)/ 画面の字・数字 = Zen Kaku Gothic New / ぴたっ等の飛び出す字と 看板 = Potta One(手描き看板の丸い筆)
  var FONT = '"YujiSyuku","ZenKaku",serif';
  var FONT_UI = '"ZenKaku","Hiragino Sans","Hiragino Kaku Gothic ProN",sans-serif';
  var FONT_POP = '"Potta","ZenKaku",sans-serif';

  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var cw = Math.min(vw, vh * 0.5), chh = vh;             // 横長の画面では 縦の柱にする(スマホと同じ縦横比。低いと 題字とドリルが重なる)
    H = Math.max(2000, Math.min(2500, Math.round(W * chh / cw)));
    U = cw / W; DPR = Math.min(window.devicePixelRatio || 1, 3);
    stage.style.width = cw + 'px'; stage.style.height = chh + 'px';
    stage.style.setProperty('--u', U + 'px');
    [cBg, cFx].forEach(function (c) { c.width = Math.round(cw * DPR); c.height = Math.round(chh * DPR); });
    if (ready) drawBg();
  }
  function sx(c) { c.setTransform(cFx.width / W, 0, 0, cFx.height / H, 0, 0); }

  // ---- 小さな道具 ----
  function Spring(k, c, v) { this.k = k; this.c = c; this.x = v || 0; this.v = 0; this.t = v || 0; }
  Spring.prototype.step = function (dt) { var n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n; for (var i = 0; i < n; i++) { this.v += (-this.k * (this.x - this.t) - this.c * this.v) * h; this.x += this.v * h; } return this.x; };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }
  var fake = null;                                // 検査用: 数字を入れると その時刻で動く
  function now() { return fake != null ? fake : performance.now(); }

  // ---- ふるえ(Android Chrome は navigator.vibrate。iPhone の Safari には無い = 何も起きない)----
  // ネイティブに包むときは window.GZNative.haptic(kind) を用意すれば そちらが呼ばれる
  // trigger = 引き金 / spin・load = 回している間(皮に入ると強く)/ perfect = ぴたっ と座った / tear = やぶれ / clear・bad = 結果 / ui = 設定の札
  var HAPT = { trigger: 8, spin: 14, load: 34, perfect: [12, 30, 22], ok: 14, loose: 6, tear: [70, 30, 130], gear: [10, 40, 10], plate: 10, plop: 8, open: [20, 30, 40], clear: [20, 60, 20, 60, 40], bad: 120, ui: 6,
    staple: [18, 24, 10], air: 8, cut: [6, 20, 16], promo: [16, 70, 16, 70, 50],
    squeeze: 6, bead: [10, 30, 18], scrape: 5, shave: [8, 16, 24], crank: 5, snap: [60, 30, 90], smash: [30, 20, 14], saw: 7 };   // 二品目 = 金づち / 七品目 = のこぎりの 引き(続く)   // 四品目 = 絞る(続く)/ 絞り終わり、五品目 = かんなの 削り(続く)/ 削り終わり、六品目 = 歯車の かち / 麺が切れる   // 2 面 = タッカーの ばちん / 空打ち、3 面 = 切り終わりの コッ、昇格
  var hapticLog = [];
  // アプリ(WebView)に いまの画面を知らせる(題名・結果だけ 下にバナーを出すため)。Web 版では何もしない
  function nativeScreen(n) { try { if (window.GZNative && window.GZNative.screen) window.GZNative.screen(n); } catch (e) {} }
  function haptic(kind) {
    if (!SET.vib) return;
    hapticLog.push(kind); if (hapticLog.length > 600) hapticLog.shift();
    try { if (window.GZNative && window.GZNative.haptic) return window.GZNative.haptic(kind); if (navigator.vibrate) { var hv = HAPT[kind]; if (SHOP && SHOP.motor && (kind === 'spin' || kind === 'load') && typeof hv === 'number') hv = Math.round(hv * (1 + 0.3 * SHOP.motor)); navigator.vibrate(hv); } } catch (e) {}
  }

  // ---- 音(全部 コードで作る)----
  // 道すじ: 効果音(sfx)と BGM(bgm)を 別々の音量で master へ。設定の 入/切 は それぞれの音量を 0 にするだけ
  var AC = null, master = null, sfx = null, bgmBus = null, noiseBuf = null, soundLog = [], analyser = null, DR = null;
  // 11-27 15 回目: iOS アプリ(GZNative.audio がある時)は WebAudio を 作らず、音を 全部 ネイティブ(AVAudioEngine)に 頼む。
  // WKWebView の WebAudio は 48 kHz・1024 フレームで 鳴り、画面収録(44.1 kHz)に 継ぎ目の ビリビリが 入るため。Web 版は 下の WebAudio のまま
  var NA = (window.GZNative && window.GZNative.audio) ? window.GZNative : null, NAon = false, naLast = {}, naSent = {};
  function na(m) { try { NA.audio(m); } catch (e) {} }
  // 続く音(ドリル・削り・焼ける音…)は 毎コマ 呼ばれるので 30 Hz に 間引く。0 になった / 0 から 出た 時は すぐ送る
  function naCont(id, m, on) {
    var t = performance.now(), L = naLast[id];
    if (!on && L === false) return;
    if (L === on && t - (naSent[id] || 0) < 33) return;
    naLast[id] = on; naSent[id] = t; na(m);
  }
  var naBgmKey = '';
  function naBgm() {
    if (!NA) return;
    var m = { type: 'bgm', song: BGM.song, layer: BGM.layer, fever: BGM.fever, duck: BGM.duck, on: !!(NAon && SET.bgm && st !== 'LOAD') }, k = JSON.stringify(m);
    if (k !== naBgmKey) { naBgmKey = k; na(m); }
  }
  function audioOn() {
    if (NA) { if (!NAon) { NAon = true; na({ type: 'volume', sfx: SET.sfx ? 1 : 0 }); } bgmSync(); return; }
    if (AC) { if (AC.state !== 'running' && AC.state !== 'closed') AC.resume(); bgmSync(); return; }   // 'interrupted'(電話・画面収録の 切り替え)からも 戻す
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    // 11-27 12 回目(iPhone の 画面収録で ビリビリ): 大きめの 緩衝(balanced)・端末の 音の速さに 合わせる(アプリが 教えてくれる時)・
    // 最後は 決めた値の リミッタ(既定の 圧縮器は 自動で +13 dB ほど 持ち上げて 0 dB 近くまで 張り付く)
    try { AC = new C({ latencyHint: 'balanced' }); } catch (e) { AC = new C(); }   // (アプリの中では ここに来ない = 上の NA)
    master = AC.createGain(); master.gain.value = 0.6; setTimeout(voiceLoad, 0);
    var comp = AC.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.003; comp.release.value = 0.15;
    var post = AC.createGain(); post.gain.value = 0.8; master.connect(comp); comp.connect(post); post.connect(AC.destination);
    analyser = AC.createAnalyser(); analyser.fftSize = 2048; master.connect(analyser);
    sfx = AC.createGain(); sfx.gain.value = SET.sfx ? 1 : 0; sfx.connect(master);
    bgmBus = AC.createGain(); bgmBus.gain.value = 0; bgmBus.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // ドリル: モーターのうなり(のこぎり波)+ ギアの高い鳴き(矩形波 → 帯域)+ ブラシのシャー(雑音)。重くなると 音程が下がって ごろごろ言う
    var m = AC.createOscillator(), mg = AC.createGain(), mf = AC.createBiquadFilter(), w = AC.createOscillator(), wf = AC.createBiquadFilter(), wg = AC.createGain(),
      n = AC.createBufferSource(), nf = AC.createBiquadFilter(), ng = AC.createGain(), out = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
    m.type = 'sawtooth'; mf.type = 'lowpass'; mf.frequency.value = 1400; m.connect(mf); mf.connect(mg); mg.connect(out);
    w.type = 'square'; wf.type = 'bandpass'; wf.Q.value = 5; w.connect(wf); wf.connect(wg); wg.connect(out);
    n.buffer = noiseBuf; n.loop = true; nf.type = 'highpass'; nf.frequency.value = 3200; n.connect(nf); nf.connect(ng); ng.connect(out);
    lfo.frequency.value = 31; lg.gain.value = 0; lfo.connect(lg); lg.connect(out.gain);
    out.gain.value = 1; mg.gain.value = 0; wg.gain.value = 0; ng.gain.value = 0; out.connect(sfx);
    m.start(); w.start(); n.start(); lfo.start();
    DR = { m: m, mg: mg, mf: mf, w: w, wf: wf, wg: wg, ng: ng, lg: lg, lfo: lfo };
    bgmSync();
  }
  // 音の道を 作り直す(アプリから: 画面収録の 始め / 終わり・出力の 切り替え。ページから: 'interrupted' のあと)。次に 触った時に 鳴りはじめる
  function audioReset() {
    if (NA || !AC) return; var old = AC; AC = null; master = sfx = bgmBus = noiseBuf = analyser = DR = null; SQS = PLS = SWS = CUTS = SZS = null; VOICE = {}; voiceLoading = false; voiceSrc = null; BGM.on = false;
    try { old.close(); } catch (e) {}
    soundLog.push('reset'); audioOn();
  }
  window.GZAudioReset = audioReset;
  function soundSync() { if (NA) { na({ type: 'volume', sfx: SET.sfx ? 1 : 0 }); bgmSync(); return; } if (sfx) sfx.gain.setTargetAtTime(SET.sfx ? 1 : 0, AC.currentTime, 0.02); bgmSync(); }
  // 画面が裏に回ったら 音を止める(スマホで 鳴りっぱなしにしない)
  document.addEventListener('visibilitychange', function () { if (!AC) return; if (document.hidden) AC.suspend(); else if (AC.state === 'suspended') AC.resume(); });
  var drillSnd = { rpm: 0, load: 0, hz: 0 };
  function drillSound(rpm, load, gear) {            // 毎コマ: 回転(0〜1)・重さ(0〜1)・ギア
    var hz = (70 + 150 * rpm * (gear > 1 ? 1.32 : 1)) * (1 - 0.3 * load);
    drillSnd.rpm = rpm; drillSnd.load = load; drillSnd.hz = hz;
    if (NA) return naCont('drill', { type: 'drill', hz: hz, rpm: rpm, load: load, motor: SHOP.motor || 0 }, rpm > 0.001);
    if (!AC || AC.state !== 'running' || !DR) return;
    var t = AC.currentTime, k = 0.018;
    DR.m.frequency.setTargetAtTime(hz, t, k); DR.w.frequency.setTargetAtTime(hz * 7.02, t, k); DR.wf.frequency.setTargetAtTime(hz * 7.02, t, k);
    var mk2 = 1 + 0.22 * SHOP.motor; DR.mf.frequency.setTargetAtTime(1400 - 260 * SHOP.motor, t, 0.05);   // 店の モーター: 太く・低く
    DR.mg.gain.setTargetAtTime(0.2 * mk2 * Math.pow(rpm, 0.7) * (1 + 0.5 * load), t, k);
    DR.wg.gain.setTargetAtTime(0.11 * Math.pow(rpm, 1.4) * (1 - 0.4 * load), t, k);
    DR.ng.gain.setTargetAtTime(0.05 * rpm, t, k);
    DR.lg.gain.setTargetAtTime(0.45 * (1 + 0.25 * SHOP.motor) * load * rpm, t, k); DR.lfo.frequency.setTargetAtTime(24 + 10 * rpm, t, k);
  }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(type, f0, f1, t, a, d, peak) {
    var o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    env(g, t, a, peak, d); o.connect(g); g.connect(sfx); o.start(t); o.stop(t + a + d + 0.05);
  }
  function noise(ftype, f0, f1, q, t, a, d, peak) {
    var s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; s.loop = true;
    f.type = ftype; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
    env(g, t, a, peak, d); s.connect(f); f.connect(g); g.connect(sfx); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
  }
  // 銅鑼(小さめ)。倍音を ずらした sine を重ねて 長く減衰。out = 送り先(効果音 / BGM)
  function gong(t, f, peak, dur, out) {
    [[1, 1], [1.47, 0.6], [2.09, 0.45], [2.76, 0.3], [3.9, 0.18]].forEach(function (h) {
      var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * h[0] * 1.02, t); o.frequency.exponentialRampToValueAtTime(f * h[0], t + 0.4);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * h[1], t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / h[0] + 0.2);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.3);
    });
    var s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g2 = AC.createGain(); s.buffer = noiseBuf; fl.type = 'bandpass'; fl.frequency.value = f * 6; fl.Q.value = 1.5;
    env(g2, t, 0.004, peak * 0.4, 0.25); s.connect(fl); fl.connect(g2); g2.connect(out); s.start(t, Math.random()); s.stop(t + 0.3);
  }

  // ---- BGM(中華風。全部コード。旋律は この遊びのために書いたもの)----
  // 五音(D の 宮商角徵羽 = レ ミ ファ# ラ シ)。古箏っぽい はじき = Karplus-Strong を先に焼いておく / 拍木(木魚)/ 小さな銅鑼 / 二胡っぽい のばし(15 秒から)/ 鈸(30 秒の HI から、テンポも上がる)
  var BGM = { on: false, next: 0, step: 0, timer: null, tempo: 1, layer: 0, duck: 1, pluck: {}, log: [], song: 'drill', fever: 0 };
  // 音名 → Hz(A4 = 440)。'#' と 'b' を 読む
  var NOTE = {};
  function hzOf(n) { if (NOTE[n]) return NOTE[n]; var m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) return 0; var pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); return (NOTE[n] = 440 * Math.pow(2, (pc + 12 * (+m[3] + 1) - 69) / 12)); }
  function down8(n) { return n.replace(/\d/, function (o) { return +o - 1; }); }
  // 11-27 12 回目(ユウキさん「音楽もステージごとに変えてほしい」): 面ごとの 曲。どれも この遊びのために 書いた 旋律(五音の 旋法 = 宮・商・角・徴・羽)。
  // 8 分音符で 1 小節 8 つ・8 小節で 1 巡。'.' = 休み、'-' = のばす。lead = 主旋律の 楽器(zheng = 古箏 / dizi = 笛子 / pipa = 琵琶の 輪指 / erhu = 二胡)、pad = 15 秒からの のばし、perc = 打ち物
  function M(a) { return a.map(function (b) { return b.split(' '); }); }
  var SONGS = {
    drill: { bpm: 100, lead: 'zheng', pad: 'erhu', perc: 'wood', gong: 64,              // 一品目(ユウキさんが 気に入った 元の曲)= D の 宮
      mel: M(['A4 . B4 A4 F#4 . E4 .', 'D4 . E4 F#4 A4 . - .', 'B4 . D5 B4 A4 . F#4 A4', 'E4 . F#4 E4 D4 . - .', 'F#5 . E5 D5 B4 . A4 .', 'B4 D5 B4 A4 F#4 . E4 .', 'D4 E4 F#4 A4 B4 . A4 F#4', 'E4 . - D4 D4 . - .']),
      bass: [['D2', 'A2'], ['D2', 'A2'], ['B2', 'F#2'], ['A2', 'E2'], ['D2', 'A2'], ['B2', 'F#2'], ['D2', 'B2'], ['A2', 'D2']], padN: ['A4', 'F#4', 'B4', 'E4', 'D5', 'B4', 'A4', 'D4'] },
    smash: { bpm: 112, lead: 'zheng', pad: 'dizi', perc: 'drum', gong: 64, stac: true,   // 叩ききゅうり = G の 徴(ト・イ・ハ・ニ・ホ)。弾む 跳ね
      mel: M(['G4 . G4 A4 C5 . A4 .', 'D5 . C5 A4 G4 . . .', 'E4 G4 . A4 G4 E4 D4 .', 'E4 . G4 . A4 . . .', 'C5 . D5 E5 D5 C5 A4 .', 'G4 A4 C5 . A4 G4 E4 .', 'D4 E4 G4 A4 G4 E4 D4 E4', 'G4 . . . G3 . . .']),
      bass: [['G2', 'D3'], ['G2', 'D3'], ['C3', 'G2'], ['E2', 'A2'], ['C3', 'G2'], ['A2', 'E2'], ['D3', 'A2'], ['G2', 'D3']], padN: ['D5', 'G4', 'E5', 'A4', 'G5', 'C5', 'A4', 'G4'] },
    staple: { bpm: 104, lead: 'dizi', pad: 'erhu', perc: 'wood', gong: 64,              // 三つ留め春巻 = A の 羽(イ・ハ・ニ・ホ・ト)。笛子の 主旋律
      mel: M(['E5 . D5 C5 A4 . - .', 'C5 D5 E5 . G5 . E5 .', 'D5 . C5 A4 G4 . A4 .', 'C5 . - . A4 . . .', 'A5 . G5 E5 D5 . E5 .', 'G5 E5 D5 C5 A4 . - .', 'C5 D5 E5 G5 E5 D5 C5 D5', 'A4 . - . . . . .']),
      bass: [['A2', 'E3'], ['C3', 'G2'], ['D3', 'A2'], ['A2', 'E2'], ['A2', 'E3'], ['C3', 'G2'], ['D3', 'G2'], ['A2', 'E2']], padN: ['A4', 'E4', 'G4', 'A4', 'C5', 'A4', 'G4', 'E4'] },
    cut: { bpm: 92, lead: 'zheng', pad: 'dizi', perc: 'tick', gong: 64,                 // 干し豆腐の細切り = E の 角(ホ・ト・イ・ハ・ニ)。静かに 刻む
      mel: M(['E4 . G4 . A4 . . .', 'C5 . A4 G4 E4 . . .', 'D4 E4 G4 . A4 . G4 .', 'E4 . . . D4 . . .', 'G4 . A4 . C5 . D5 .', 'E5 . D5 C5 A4 . G4 .', 'A4 G4 E4 D4 E4 . G4 .', 'E4 . . . . . . .']),
      bass: [['E2', 'B2'], ['A2', 'E2'], ['D2', 'A2'], ['E2', 'B2'], ['C3', 'G2'], ['A2', 'E2'], ['D2', 'A2'], ['E2', 'B2']], padN: ['B4', 'C5', 'A4', 'G4', 'D5', 'E5', 'C5', 'B4'] },
    caulk: { bpm: 88, lead: 'zheng', pad: 'erhu', perc: 'soft', gong: 32,               // 花焼売(せいろ・飲茶)= F の 宮(ヘ・ト・イ・ハ・ニ)。お茶の時間の ゆったり
      mel: M(['C5 . A4 . G4 . F4 .', 'G4 A4 C5 . D5 . . .', 'F5 . D5 C5 A4 . G4 .', 'A4 . . . G4 . . .', 'F4 G4 A4 . C5 . A4 .', 'D5 . C5 . A4 G4 F4 .', 'G4 . A4 C5 A4 . G4 .', 'F4 . . . . . . .']),
      bass: [['F2', 'C3'], ['G2', 'D3'], ['D2', 'A2'], ['F2', 'C3'], ['F2', 'C3'], ['D2', 'A2'], ['C3', 'G2'], ['F2', 'C3']], padN: ['A4', 'D5', 'C5', 'G4', 'A4', 'F4', 'C5', 'A4'] },
    kanna: { bpm: 108, lead: 'pipa', pad: 'dizi', perc: 'wood', gong: 64,               // 白髪ねぎ = D の 商(ニ・ホ・ト・イ・ハ)。琵琶の 輪指で しゃっしゃっ
      mel: M(['D5 . C5 A4 G4 . A4 .', 'C5 . D5 . E5 . D5 .', 'A4 G4 E4 . G4 . A4 .', 'D4 . . . E4 . . .', 'G4 A4 C5 . D5 C5 A4 .', 'E5 . D5 C5 D5 . . .', 'C5 A4 G4 E4 G4 A4 C5 .', 'D5 . . . D4 . . .']),
      bass: [['D2', 'A2'], ['A2', 'E2'], ['C3', 'G2'], ['D2', 'A2'], ['G2', 'D3'], ['A2', 'E2'], ['C3', 'G2'], ['D2', 'A2']], padN: ['A5', 'E5', 'G5', 'D5', 'C6', 'A5', 'G5', 'D5'] },
    saw: { bpm: 120, lead: 'dizi', pad: 'erhu', perc: 'fest', gong: 32,                 // 骨付きスペアリブ(揚げ場・宴会)= Bb の 宮。にぎやかに 太鼓と 鈸
      mel: M(['F5 . F5 G5 F5 D5 C5 .', 'D5 . F5 . G5 . . .', 'Bb5 . G5 F5 D5 . C5 .', 'D5 C5 Bb4 . C5 . . .', 'F5 G5 Bb5 . G5 F5 D5 .', 'C5 . D5 F5 D5 C5 Bb4 .', 'G4 Bb4 C5 D5 F5 . D5 C5', 'Bb4 . . . Bb4 . . .']),
      bass: [['Bb2', 'F2'], ['G2', 'D3'], ['Eb3', 'Bb2'], ['F2', 'C3'], ['Bb2', 'F2'], ['G2', 'D3'], ['C3', 'F2'], ['Bb2', 'F2']], padN: ['D5', 'Bb4', 'G5', 'F5', 'D5', 'C5', 'Eb5', 'D5'] },
    crank: { bpm: 126, lead: 'erhu', pad: 'dizi', perc: 'drama', gong: 16,              // 葱そば(大将の 一杯 = 料理長の 試験)= A の 羽。二胡が 引っぱる 山場
      mel: M(['A4 . . C5 E5 . D5 .', 'C5 . A4 . G4 . . .', 'A4 . C5 . D5 E5 G5 .', 'E5 . . . D5 . . .', 'A5 . G5 E5 D5 . E5 .', 'G5 . E5 D5 C5 . A4 .', 'C5 D5 E5 G5 A5 . G5 E5', 'A5 . . . A4 . . .']),
      bass: [['A2', 'E2'], ['F2', 'C3'], ['D2', 'A2'], ['E2', 'B2'], ['A2', 'E2'], ['C3', 'G2'], ['D2', 'E2'], ['A2', 'E2']], padN: ['E5', 'C5', 'D5', 'E5', 'A5', 'G5', 'E5', 'A5'] }
  };
  function bgmSong(k) { k = SONGS[k] ? k : 'drill'; if (BGM.song === k) return; BGM.song = k; BGM.step = 0; BGM.pluck = {}; BGM.next = 0; naBgm(); }   // 曲を 替えると 頭から(弦の 焼き置きも 捨てる = 持ち歩く 量を 増やさない)
  function ksBuf(f) {                                  // はじいた弦(Karplus-Strong)。1.6 秒
    var sr = AC.sampleRate, n = Math.floor(sr * 1.6), N = Math.max(2, Math.round(sr / f)), b = AC.createBuffer(1, n, sr), d = b.getChannelData(0), i, damp = f > 400 ? 0.994 : 0.997;
    for (i = 0; i < N; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(Math.PI * i / N));
    for (i = N; i < n; i++) d[i] = damp * (0.62 * d[i - N] + 0.38 * d[i - N + 1]);
    return b;
  }
  function pluck(name, t, peak, bend, len) {             // 1 音 = 3 ノード(焼いた弦 + 帯 + 音量)
    var b = BGM.pluck[name] || (BGM.pluck[name] = ksBuf(hzOf(name))), s = AC.createBufferSource(), g = AC.createGain(), f = AC.createBiquadFilter(), L = len || 1.6;
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = 3800; g.gain.setValueAtTime(peak, t);
    if (len) g.gain.setTargetAtTime(0.0001, t + len * 0.6, len * 0.25);
    if (bend) { s.playbackRate.setValueAtTime(1, t + 0.18); s.playbackRate.linearRampToValueAtTime(1.06, t + 0.34); s.playbackRate.linearRampToValueAtTime(1, t + 0.6); }   // 古箏の 押し(音を ゆらす)
    s.connect(f); f.connect(g); g.connect(bgmBus); s.start(t); s.stop(t + L);
  }
  function pipa(name, t, dur, peak) {                    // 琵琶の 輪指 = 三角波の 音量を 速く 揺らす(1 音 = 4 ノード)
    var o = AC.createOscillator(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain(), f = hzOf(name);
    o.type = 'triangle'; o.frequency.value = f; l.type = 'square'; l.frequency.value = 13; lg.gain.value = peak * 0.45;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak * 0.55, t + 0.01); g.gain.setTargetAtTime(0.0001, t + dur * 0.8, dur * 0.15);
    l.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(bgmBus); o.start(t); l.start(t); o.stop(t + dur + 0.2); l.stop(t + dur + 0.2);
  }
  function dizi(name, t, dur, peak) {                    // 笛子 = 正弦 + 少しの 三角 + ビブラート(1 音 = 5 ノード)
    var o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), v = AC.createOscillator(), vg = AC.createGain(), f = hzOf(name);
    o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2; v.frequency.value = 5.8; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.01, t + dur * 0.6);
    v.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.05); g.gain.setValueAtTime(peak, t + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var g2 = AC.createGain(); g2.gain.value = 0.18; o2.connect(g2); g2.connect(g); o.connect(g); g.connect(bgmBus); o.start(t); o2.start(t); v.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05); v.stop(t + dur + 0.05);
  }
  function drum(t, peak, lo) {                           // 小さな 太鼓(堂鼓)= 正弦の 音程 落とし
    var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(lo ? 110 : 170, t); o.frequency.exponentialRampToValueAtTime(lo ? 55 : 90, t + 0.12);
    env(g, t, 0.003, peak, 0.16); o.connect(g); g.connect(bgmBus); o.start(t); o.stop(t + 0.22);
  }
  function woodblock(t, peak, hi) {
    var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(hi ? 1250 : 880, t); o.frequency.exponentialRampToValueAtTime(hi ? 1100 : 760, t + 0.06);
    env(g, t, 0.002, peak, 0.07); o.connect(g); g.connect(bgmBus); o.start(t); o.stop(t + 0.12);
  }
  function cymbal(t, peak) {
    var s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 5200;
    env(g, t, 0.003, peak, 0.22); s.connect(f); f.connect(g); g.connect(bgmBus); s.start(t, Math.random()); s.stop(t + 0.3);
  }
  function erhu(t, from, to, dur, peak) {                // のこぎり波を 帯域で絞って ビブラート、前の音から すべって入る
    var o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), v = AC.createOscillator(), vg = AC.createGain(), ft = hzOf(to);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(hzOf(from) || ft, t); o.frequency.exponentialRampToValueAtTime(ft, t + 0.14);
    v.frequency.value = 5.4; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(ft * 0.012, t + dur * 0.5); v.connect(vg); vg.connect(o.frequency);
    f.type = 'bandpass'; f.frequency.value = ft * 2.2; f.Q.value = 1.1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.18); g.gain.setValueAtTime(peak, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(bgmBus); o.start(t); v.start(t); o.stop(t + dur + 0.05); v.stop(t + dur + 0.05);
  }
  function noteLen(mel, bar, k) { var n = 1; for (var j = k + 1; j < 8 && mel[bar][j] === '-'; j++) n++; return n; }   // '-' の 数だけ のばす
  // 1 拍(8 分音符)ぶんを 鳴らす。P = どの 層を 鳴らすか(base = 旋律・低音・打ち物・銅鑼 / pad = 15 秒からの のばし / hi = 30 秒からの 拍木・鈸 / f1〜f3 = 熱の 打ち物)。
  // アプリ用の 書き出し(tools/render_audio.mjs)も 同じ関数で 層ごとに 焼く
  function bgmStepAt(S, s, t, e8, P) {
    var bar = Math.floor(s / 8), k = s % 8, n = S.mel[bar][k], prev = S.mel[bar][k - 1] || S.mel[(bar + 7) % 8][7];
    if (P.base && n !== '.' && n !== '-') {
      var L = noteLen(S.mel, bar, k) * e8;
      if (S.lead === 'zheng') { pluck(n, t, 0.5, k === 0 && bar % 2 === 1, S.stac ? e8 * 1.6 : 0); if (k % 2 === 0) pluck(down8(n), t + 0.012, 0.16, false, S.stac ? e8 * 1.6 : 0); }
      else if (S.lead === 'dizi') dizi(n, t, Math.max(L, e8 * 0.9), 0.16);
      else if (S.lead === 'pipa') pipa(n, t, Math.max(L, e8 * 0.9), 0.22);
      else if (S.lead === 'erhu') erhu(t, prev && prev.length > 1 ? prev : n, n, Math.max(L, e8 * 1.1), 0.12);
    }
    if (P.base) { if (k === 0) pluck(S.bass[bar][0], t, 0.42); if (k === 4) pluck(S.bass[bar][1], t, 0.34); }
    var PC = P.base ? S.perc : '';
    if (PC === 'wood' && (k === 2 || k === 6)) woodblock(t, 0.1, false);
    if (PC === 'tick' && k % 4 === 2) woodblock(t, 0.06, true);
    if (PC === 'soft' && k === 4) woodblock(t, 0.06, false);
    if (PC === 'drum') { if (k === 0 || k === 4) drum(t, 0.3, true); if (k === 6) drum(t, 0.18, false); if (k === 2) woodblock(t, 0.08, false); }
    if (PC === 'fest') { if (k % 2 === 0) drum(t, k % 4 === 0 ? 0.3 : 0.18, k % 4 === 0); if (k === 4) cymbal(t, 0.04); if (k % 2 === 1) woodblock(t, 0.05, true); }
    if (PC === 'drama') { if (k === 0 || k === 3 || k === 6) drum(t, 0.32, true); if (k === 4) drum(t, 0.2, false); if (k % 2 === 1) woodblock(t, 0.04, true); }
    if (P.hi && k % 2 === 1 && S.perc !== 'fest' && S.perc !== 'drama') woodblock(t, 0.05, true);
    if (P.hi && (k === 0 || k === 4)) cymbal(t, 0.035);
    if (P.f1 && k % 2 === 1) woodblock(t, 0.045, true);        // 熱: 拍木が 細かく / 熱々: 鈸 / 神ドリル: 太鼓
    if (P.f2 && k === 2) cymbal(t, 0.03);
    if (P.f3 && k % 4 === 0) drum(t, 0.2, true);
    if (P.pad && k === 0) { var pn = S.padN[bar], pp = S.padN[(bar + 7) % 8]; if (S.pad === 'erhu') erhu(t, pp, pn, e8 * 7.6, 0.05); else dizi(pn, t, e8 * 7.6, 0.06); }
    if (P.base && s % S.gong === 0) gong(t, 196, 0.05, 2.4, bgmBus);
  }
  function bgmTick() {
    if (!AC || AC.state !== 'running' || !BGM.on) return;
    var S = SONGS[BGM.song] || SONGS.drill, e8 = 60 / (S.bpm * BGM.tempo) / 2;   // 8 分音符(HI で 1.2 倍)
    if (BGM.next < AC.currentTime) BGM.next = AC.currentTime + 0.05;
    while (BGM.next < AC.currentTime + 0.15) {
      var t = BGM.next, s = BGM.step % 64;
      bgmStepAt(S, s, t, e8, { base: true, pad: BGM.layer >= 1, hi: BGM.layer >= 2, f1: BGM.fever >= 1, f2: BGM.fever >= 2, f3: BGM.fever >= 3 });
      BGM.log.push(s); if (BGM.log.length > 200) BGM.log.shift();
      BGM.step++; BGM.next += e8;
    }
  }
  // BGM の 入/切 と 音量(引き金を引いている間は 下げて ドリルを聞かせる)
  function bgmSync() {
    if (NA) { BGM.on = !!(NAon && SET.bgm && st !== 'LOAD'); naBgm(); return; }
    if (!AC) return;
    var want = SET.bgm && st !== 'LOAD';
    if (want && !BGM.on) { BGM.on = true; BGM.next = 0; if (!BGM.timer) BGM.timer = setInterval(bgmTick, 30); bgmTick(); }
    if (!want && BGM.on) { BGM.on = false; }
    bgmBus.gain.setTargetAtTime(want ? 0.2 * BGM.duck : 0, AC.currentTime, want ? 0.08 : 0.04);
  }
  function bgmDuck(k) { if (BGM.duck === k) return; BGM.duck = k; bgmSync(); }
  function bgmLayer(n) { BGM.layer = n; BGM.tempo = n >= 2 ? 1.2 : 1; naBgm(); }
  var SND = {
    click: function (t) { noise('highpass', 2400, 1800, 0.7, t, 0.002, 0.02, 0.2); tone('square', 180, 120, t, 0.002, 0.02, 0.08); },          // 引き金
    perfect: function (t) { noise('bandpass', 620, 220, 2.4, t, 0.005, 0.07, 0.3); tone('sine', 1568, 1568, t + 0.03, 0.003, 0.5, 0.11); tone('sine', 3136, 3136, t + 0.03, 0.003, 0.22, 0.03); },   // ぷにっ + 卓上ベルのチン
    ok: function (t) { noise('bandpass', 560, 200, 2.2, t, 0.005, 0.07, 0.26); tone('sine', 196, 130, t, 0.004, 0.07, 0.14); },             // ぷにっ
    loose: function (t) { tone('triangle', 420, 300, t, 0.003, 0.05, 0.1); noise('highpass', 3000, 2500, 0.7, t, 0.002, 0.03, 0.05); },      // かちゃ(浮いたまま)
    tear: function (t) { noise('lowpass', 1500, 260, 0.9, t, 0.006, 0.22, 0.6); tone('sine', 150, 52, t, 0.004, 0.2, 0.4); noise('bandpass', 2600, 900, 3, t + 0.03, 0.01, 0.16, 0.2); },   // ぶちゅ
    slide: function (t) { noise('bandpass', 900, 1500, 0.8, t, 0.06, 0.16, 0.06); },
    plate: function (t) { tone('sine', 2100, 1900, t, 0.002, 0.07, 0.04); noise('highpass', 4200, 3000, 0.7, t, 0.002, 0.03, 0.05); },      // バットに置く
    gear: function (t) { noise('highpass', 1800, 1200, 0.8, t, 0.002, 0.03, 0.3); tone('square', 240, 160, t + 0.05, 0.002, 0.03, 0.12); },   // ギアを かちっ
    boss: function (t) { tone('sawtooth', 132, 96, t, 0.02, 0.16, 0.12); tone('sawtooth', 150, 104, t + 0.2, 0.02, 0.22, 0.12); },          // 店長の「おい」
    whistle: function (t) { noise('bandpass', 2300, 2300, 9, t, 0.02, 0.5, 0.2); tone('sine', 2300, 2250, t, 0.02, 0.5, 0.05); },             // そこまで
    plop: function (t) { tone('sine', 360, 120, t, 0.004, 0.09, 0.2); noise('lowpass', 2200, 600, 0.8, t + 0.02, 0.01, 0.12, 0.12); },        // ぽちゃ
    open: function (t) { tone('sine', 260, 700, t, 0.004, 0.06, 0.22); noise('bandpass', 1200, 500, 1.2, t, 0.004, 0.1, 0.2); },             // ぱかっ
    stay: function (t) { tone('sine', 1320, 1320, t, 0.003, 0.12, 0.06); },
    bubble: function (t) { tone('sine', 180 + Math.random() * 240, 520 + Math.random() * 300, t, 0.004, 0.05, 0.035); },
    over: function (t) { tone('square', 392, 392, t, 0.004, 0.12, 0.05); tone('square', 311, 311, t + 0.16, 0.004, 0.12, 0.05); tone('square', 262, 262, t + 0.32, 0.004, 0.26, 0.05); },
    gong: function (t) { gong(t, 150, 0.2, 2.6, sfx); },                                                                                 // 大将の 銅鑼(のれん・結果)
    clear: function (t) { [1047, 1319, 1568, 2093].forEach(function (f, i) { tone('sine', f, f, t + i * 0.09, 0.004, i === 3 ? 0.6 : 0.16, 0.09); }); },
    // 2 面: タッカー。ばちん = 鉄の口が鳴る(高い雑音 + 矩形)+ 皮を押さえる 鈍い 2 発目 / 空打ち = 乾いた 1 発だけ
    staple: function (t) { noise('highpass', 5200, 3600, 0.8, t, 0.001, 0.025, 0.45); tone('square', 1900, 900, t, 0.001, 0.02, 0.07); tone('sine', 120, 60, t + 0.012, 0.003, 0.09, 0.42); noise('lowpass', 900, 300, 0.9, t + 0.012, 0.004, 0.07, 0.25); },
    air: function (t) { noise('highpass', 4200, 3000, 0.9, t, 0.001, 0.02, 0.3); tone('square', 1300, 700, t, 0.001, 0.015, 0.05); },
    spoil: function (t) { noise('lowpass', 1100, 300, 0.9, t, 0.006, 0.18, 0.4); tone('sine', 140, 60, t, 0.004, 0.16, 0.22); },          // 具が はみ出る(むにゅ)
    roll: function (t) { noise('bandpass', 500, 900, 0.9, t, 0.05, 0.3, 0.07); },                                                    // 春巻が 台を すべってくる
    // 3 面: 切り終わりの 木の コッ(まな板)/ ちぎれ = びりっ / 斜めに それた = ぐしゃ
    cutEnd: function (t) { tone('sine', 1180, 980, t, 0.002, 0.06, 0.2); tone('sine', 520, 460, t, 0.002, 0.05, 0.08); },
    rip: function (t) { noise('bandpass', 2400, 700, 1.4, t, 0.004, 0.16, 0.35); },
    crook: function (t) { noise('lowpass', 1600, 400, 0.8, t, 0.01, 0.2, 0.3); tone('triangle', 300, 180, t, 0.004, 0.12, 0.08); },
    // 昇格: 銅鑼 + 札が返る かたっ + 上がる 3 音
    promo: function (t) { gong(t, 150, 0.16, 2.4, sfx); woodblock2(t + 0.25); [784, 1047, 1568].forEach(function (f, i) { tone('sine', f, f, t + 0.45 + i * 0.11, 0.004, i === 2 ? 0.7 : 0.18, 0.08); }); },
    bead: function (t) { tone('sine', 520, 380, t, 0.004, 0.09, 0.14); noise('lowpass', 900, 400, 0.9, t, 0.01, 0.12, 0.12); tone('sine', 1568, 1568, t + 0.05, 0.003, 0.3, 0.06); },   // 絞り終わり = むにっ + 小さいチン
    shave: function (t) { noise('highpass', 6000, 3000, 0.8, t, 0.004, 0.14, 0.22); tone('sine', 900, 700, t + 0.1, 0.002, 0.05, 0.08); },        // かんなの しゃっ(削り終わり)
    jam: function (t) { noise('lowpass', 700, 200, 1.2, t, 0.003, 0.12, 0.45); tone('square', 110, 70, t, 0.003, 0.1, 0.12); },                 // 片手で 食い込む がっ
    ratchet: function (t) { tone('square', 1800, 1400, t, 0.001, 0.012, 0.035); noise('highpass', 5000, 4000, 1, t, 0.001, 0.012, 0.05); }, // 手回しドリルの 歯車
    slurp: function (t) { noise('bandpass', 700, 1600, 1.2, t, 0.03, 0.22, 0.18); tone('sine', 300, 600, t, 0.02, 0.2, 0.06); },              // 一丁あがり(ずずっ)
    smash: function (t) { tone('sine', 160, 60, t, 0.002, 0.08, 0.5); noise('lowpass', 2400, 500, 0.8, t, 0.002, 0.07, 0.4); noise('bandpass', 3500, 2000, 2, t + 0.01, 0.002, 0.06, 0.25); },   // 金づちで きゅうりが ぱきっ
    sawStroke: function (t) { noise('bandpass', 2600, 1800, 1.5, t, 0.01, 0.09, 0.16); },                                                        // のこぎりの 引き返し
    snap: function (t) { noise('bandpass', 3200, 1200, 2, t, 0.002, 0.08, 0.4); tone('sine', 900, 200, t, 0.002, 0.09, 0.12); },             // 麺が ぷつっ
    peg: function (t) { tone('sine', 2600, 2400, t, 0.001, 0.05, 0.06); tone('sine', 380, 300, t, 0.002, 0.08, 0.12); },             // 工具が 釘に掛かる
    // 11-27(16 回目)事件(ギャグ)の音: ゴン(壁に ぶつかる)/ カーン(額に ネジ)/ プロペラの うなり / 餡の噴水 / パクパク / ネジが 抜ける ポン
    bonk: function (t) { tone('sine', 210, 80, t, 0.002, 0.18, 0.55); noise('lowpass', 1100, 260, 0.9, t, 0.002, 0.12, 0.35); tone('triangle', 620, 380, t, 0.001, 0.05, 0.1); },
    kaan: function (t) { tone('sine', 1870, 1862, t, 0.001, 1.1, 0.2); tone('sine', 2843, 2830, t, 0.001, 0.7, 0.11); tone('sine', 4410, 4390, t, 0.001, 0.35, 0.05); noise('highpass', 5200, 4000, 0.8, t, 0.001, 0.03, 0.25); tone('sine', 160, 90, t, 0.002, 0.08, 0.25); },
    prop: function (t) { tone('sawtooth', 70, 420, t, 0.06, 1.1, 0.11); tone('square', 35, 210, t, 0.06, 1.1, 0.04); noise('bandpass', 300, 2400, 1.4, t, 0.06, 1.1, 0.12); },
    squirt: function (t) { noise('bandpass', 380, 1700, 1.1, t, 0.008, 0.55, 0.5); tone('sine', 320, 70, t, 0.004, 0.3, 0.35); noise('lowpass', 2400, 500, 0.8, t + 0.05, 0.01, 0.4, 0.25); },
    paku: function (t) { tone('sine', 280, 560, t, 0.003, 0.06, 0.26); noise('lowpass', 1600, 500, 0.9, t, 0.003, 0.05, 0.14); },
    pon: function (t) { tone('sine', 480, 1400, t, 0.002, 0.07, 0.3); noise('highpass', 3000, 2400, 0.7, t, 0.001, 0.02, 0.08); },
    splat: function (t) { noise('lowpass', 900, 200, 0.9, t, 0.004, 0.16, 0.45); tone('sine', 140, 60, t, 0.003, 0.12, 0.3); }
  };
  function woodblock2(t) { tone('sine', 900, 760, t, 0.002, 0.07, 0.18); }
  // 3 面: カッターが 紙のような 干し豆腐を 引く音(指が動いている間だけ。速さで 大きさと 高さが変わる)
  // 四品目の 絞る音・五品目の かんなの 削り音(指が動いている間だけ。速さで 大きさが変わる)
  var SQS = null, PLS = null, SZS = null;
  function contNoise(o, type, f0, q) { if (!AC || AC.state !== 'running') return null; if (!o) { var src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); src.buffer = noiseBuf; src.loop = true; f.type = type; f.Q.value = q; f.frequency.value = f0; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(sfx); src.start(); o = { f: f, g: g }; } return o; }
  function nCont(id, ft, q, g, f, tg, tf) { naCont(id, { type: 'cont', id: id, ft: ft, q: q, g: g, f: f, tg: tg, tf: tf }, g > 0); }   // アプリ: 続く雑音を ネイティブで
  var SWS = null; function sawSound(k) { if (NA) return nCont('saw', 'bandpass', 2.2, k > 0 ? 0.06 + 0.3 * k : 0, 1400 + 2400 * k, 0.02, 0.03); SWS = contNoise(SWS, 'bandpass', 2000, 2.2); if (!SWS) return; var t = AC.currentTime; SWS.g.gain.setTargetAtTime(k > 0 ? 0.06 + 0.3 * k : 0, t, 0.02); SWS.f.frequency.setTargetAtTime(1400 + 2400 * k, t, 0.03); }   // のこぎりの ぎこぎこ
  function squeezeSound(k) { if (NA) return nCont('squeeze', 'lowpass', 0.9, k > 0 ? 0.08 + 0.18 * k : 0, 350 + 500 * k, 0.03, 0.04); SQS = contNoise(SQS, 'lowpass', 500, 0.9); if (!SQS) return; var t = AC.currentTime; SQS.g.gain.setTargetAtTime(k > 0 ? 0.08 + 0.18 * k : 0, t, 0.03); SQS.f.frequency.setTargetAtTime(350 + 500 * k, t, 0.04); }
  function planeSound(k) { if (NA) return nCont('plane', 'bandpass', 1.4, k > 0 ? 0.06 + 0.34 * k : 0, 2200 + 3200 * k, 0.02, 0.03); PLS = contNoise(PLS, 'bandpass', 3000, 1.4); if (!PLS) return; var t = AC.currentTime; PLS.g.gain.setTargetAtTime(k > 0 ? 0.06 + 0.34 * k : 0, t, 0.02); PLS.f.frequency.setTargetAtTime(2200 + 3200 * k, t, 0.03); }
  var CUTS = null;
  function cutSound(v) {                               // v = 指の速さ(px/s)。0 で止める
    if (NA) { var kk = clamp(v / 1400, 0, 1); return nCont('cut', 'bandpass', 1.6, v > 0 ? 0.05 + 0.3 * kk : 0, 1400 + 2600 * kk, 0.025, 0.03); }
    if (!AC || AC.state !== 'running') return;
    if (!CUTS) { var src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); src.buffer = noiseBuf; src.loop = true; f.type = 'bandpass'; f.Q.value = 1.6; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(sfx); src.start(); CUTS = { f: f, g: g }; }
    var k = clamp(v / 1400, 0, 1), t = AC.currentTime;
    CUTS.g.gain.setTargetAtTime(v > 0 ? 0.05 + 0.3 * k : 0, t, 0.025); CUTS.f.frequency.setTargetAtTime(1400 + 2600 * k, t, 0.03);
  }
  // 大将の声(2026-11-26。中国語。OpenAI の読み上げで作った mp3 = out/voice/v3。字幕は端末の言語のまま)。効果音と同じ入/切
  var VOICE = {}, voiceSrc = null, voiceLoading = false;
  var VOICE_KEYS = ['open', 'stage1', 'stage2', 'tear', 'fired_say', 'wait', 'rank1', 'rank2', 'rank3', 'rank4', 'soup', 'slow', 'fired', 'idle'];
  function voiceLoad() {
    if (!AC || voiceLoading) return; voiceLoading = true;
    VOICE_KEYS.forEach(function (k) {
      fetch('assets/voice/' + k + '.mp3').then(function (r) { return r.arrayBuffer(); })
        .then(function (b) { return new Promise(function (ok, ng) { AC.decodeAudioData(b, ok, ng); }); })
        .then(function (buf) { VOICE[k] = buf; }).catch(function () {});
    });
  }
  function voice(k) {
    soundLog.push('voice:' + k); if (soundLog.length > 800) soundLog.shift();
    if (NA) { if (NAon) na({ type: 'voice', key: k }); return; }
    if (!AC || AC.state !== 'running' || !VOICE[k]) return;
    try { if (voiceSrc) voiceSrc.stop(); } catch (e) {}
    try { var s = AC.createBufferSource(), g = AC.createGain(); g.gain.value = 1.1; s.buffer = VOICE[k]; s.connect(g); g.connect(sfx); s.start(AC.currentTime + 0.02); voiceSrc = s; } catch (e) {}
  }
  // アプリ用に 音を 焼く(tools/render_audio.mjs から。ページの 音は 鳴らさない)。AC / sfx / bgmBus を 一時的に OfflineAudioContext へ 差し替えて、
  // いつもの SND / bgmStepAt を そのまま 呼ぶ = 音の 作り方は ここ 1 か所のまま
  function renderWith(sr, frames, busGain, fn) {
    var ctx = new OfflineAudioContext(1, frames, sr), g = ctx.createGain(), save = [AC, sfx, bgmBus, noiseBuf, BGM.pluck];
    g.gain.value = busGain; g.connect(ctx.destination);
    var nb = ctx.createBuffer(1, sr, sr), d = nb.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    AC = ctx; sfx = g; bgmBus = g; noiseBuf = nb; BGM.pluck = {};
    try { fn(ctx); } finally { AC = save[0]; sfx = save[1]; bgmBus = save[2]; noiseBuf = save[3]; BGM.pluck = save[4]; }
    return ctx.startRendering().then(function (b) { return b.getChannelData(0); });
  }
  var RENDER = {
    sfxNames: Object.keys(SND), songs: Object.keys(SONGS),
    sfx: function (name, sr, sec) { return renderWith(sr, Math.round(sr * (sec || 4)), 1, function () { SND[name](0.002); }); },
    // 1 巡(loop 拍)を 2 回 鳴らして 2 回目を 取る = 1 回目の 余韻が 頭に 入って 継ぎ目なく 回る。拍の 長さは フレームに 丸める
    bgm: function (song, tempo, parts, loop, sr) {
      var S = SONGS[song], sf = Math.round(60 / (S.bpm * tempo) / 2 * sr), e8 = sf / sr;
      return renderWith(sr, sf * loop * 2 + sr * 3, 0.2, function () { for (var s = 0; s < loop * 2; s++) bgmStepAt(S, s % 64, s * e8 + 1e-4, e8, parts); })
        .then(function (d) { return { stepFrames: sf, data: d.slice(sf * loop, sf * loop * 2) }; });
    }
  };
  function play(name) {
    soundLog.push(name); if (soundLog.length > 800) soundLog.shift();
    if (NA) { if (NAon) na({ type: 'sfx', name: name }); return; }
    if (!AC || AC.state !== 'running') return;
    try { SND[name](AC.currentTime + 0.005); } catch (e) {}
  }

  // ---- 絵を読む ----
  function load(name, src) { return new Promise(function (ok, ng) { var i = new Image(); i.onload = function () { img[name] = i; ok(); }; i.onerror = ng; i.src = src; }); }

  // ================= 絵(写真。tools/make_assets.py が out/gen の生成写真から作る)=================
  // v3: 画面 = 自分の目。左手で餃子を持ち(とじ目の帯がこちらを向く)、右手のドリルを 手前から奥へ まっすぐ突き出して、帯のネジを正面から打つ。
  // 位置は 絵の中の座標(build/meta.json と 目で測った値)
  var HS = 0.8, HND = { w: 1500, h: 1150, x0: -180 };                          // 餃子を持つ手(絵の下の辺 = 画面の下)。とじ目の帯の真ん中 = y = 50 + 0.00083 (x − 950)²
  var HR = 35;                                                                 // ネジの頭の半径(皮に付いた時)
  // 打ち方 2 つ(設定で選ぶ)。front = 正面(v3: 自分の腕ごしのドリル + 真正面のネジの頭)/ side = 斜め(v2: 右上から来る素手のドリル + 横から見た座金つきネジ)
  var DRL_F = { ds: 0.85, w: 760, h: 1318, tipx: 163, tipy: 1, ax: 0, ay: -1, chuck: [104, 198, 60] };    // ドリル + 右腕(一人称)。ビットの先、チャックの上下と半幅
  var DRL_S = { ds: 0.7, w: 1200, h: 1074, tipx: 1, tipy: 976, ax: 0.554, ay: -0.8325 };                  // ドリル + 右手(斜め)。ビットの先と 向き
  var SC = 0.29, SCR = { w: 220, h: 661, headH: 101 };                                                     // 斜めのネジ(座金つき頭)
  var TH = Math.atan2(DRL_S.ax, -DRL_S.ay);                                                                // 斜めのネジ・ドリルの傾き(まっすぐ上から 右へ 33.6 度)
  var FRONT = true, DS = 0.85, DRL = DRL_F;
  var SET_MODE_STAGE = null;   // 面ごとの 角度(焼き餃子 = 斜め)。null = 設定の まま(一皿目)
  function setMode() { FRONT = (SET_MODE_STAGE || SET.mode) !== 'side'; DRL = FRONT ? DRL_F : DRL_S; DS = DRL.ds; }
  setMode();
  var BGI = { w: 1188, h: 2112, cx: 600 };                                    // 店の写真(shop / shop_pot は同じ構図)。cx = 画面の真ん中に来る x
  var POTW = { cx: 600, cy: 1140, rx: 470, ry: 225 };   // 11-27(8 回目): wok_boil(= cn_wok_boil。厨房の奥の 中華鍋に 寄った写真)の 湯の面。前 = 火の上の大鍋 608, 960 / 台の上の鍋 600, 1300
  // 茹でる前に 厨房の写真のまま 奥の中華鍋へ ズーム → 寄りの写真へ 重ねて 切り替える(写真の座標: 奥の鍋の まん中 = WOK0)
  var WOK0 = { x: 960, y: 520 }, ZOOM_MS = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 0 : 1400, ZOOM_K = 4.6;
  var _unused_pot = { cx: 608, cy: 960, rx: 430, ry: 178 };                           // 11-27: kitchen_pot(= cn_stove_pot。火の上の大鍋)の 湯の面(前は 台の上の鍋 600, 1300 / 客席の shop_pot 607, 1313)
  var PLATE = { cx: 600, cy: 1310, rx: 300, ry: 226 };                         // 11-27: 一品目も 厨房へ = kitchen の 大皿(前は 客席 shop の 618, 1367, 361, 234)
  function rnd(seed) { return G.rng(seed); }
  function rebakeDrill() { spr.drill = bake(img[['drill', 'drill_red', 'drill_black', 'drill_gold'][SHOP.color] || 'drill'] || img.drill, DRL_F.ds, 30, 34); }   // 店で 買った ドリルの 色
  function bake(im, sc, blur, oy) {                 // 影つきで 先に焼いておく(毎コマ影を計算しない)
    var pad = 60, cv = mk(im.width * sc + pad * 2, im.height * sc + pad * 2), c = cv.getContext('2d');
    c.shadowColor = 'rgba(60,36,10,.42)'; c.shadowBlur = blur; c.shadowOffsetY = oy; c.shadowOffsetX = -oy * 0.4; c.drawImage(im, pad, pad, im.width * sc, im.height * sc); cv.pad = pad; return cv;
  }
  // ネジ 1 本を 正面から。(0, 0) = 皮に入る点、hgt = 頭の下の面が皮から浮いている高さ(マイナス = 沈んでいる)、rot = 回った角度、loose = ゆるいまま残った
  // 浮いている = 頭が手前にあるぶん 大きく・左上へずれ、影が右下へ離れ、軸が見える。触れる = 影が頭の下に入る。沈む = 頭が少し小さくなり、まわりの皮が くぼんで 縁が埋まる
  var HEADT = {};
  function headImg(kind) {                            // 金ネジ / 錆びネジ = ネジの頭の 写真に 色を かける(1 回だけ)
    if (kind !== 'G' && kind !== 'R') return img.head; if (HEADT[kind]) return HEADT[kind];
    var im = img.head, cv = mk(im.width, im.height), cc = cv.getContext('2d'); cc.drawImage(im, 0, 0); cc.globalCompositeOperation = 'multiply'; cc.fillStyle = kind === 'G' ? '#ffcf3a' : '#a0582a'; cc.fillRect(0, 0, cv.width, cv.height);
    cc.globalCompositeOperation = 'destination-in'; cc.drawImage(im, 0, 0); if (kind === 'G') { cc.globalCompositeOperation = 'lighter'; cc.globalAlpha = 0.25; cc.drawImage(im, 0, 0); }
    return (HEADT[kind] = cv);
  }
  function drawHead(c, hgt, rot, spin, loose, kind) {
    var up = Math.max(0, hgt), sink = Math.max(0, -hgt), hx = -0.25 * up, hy = -0.8 * up + sink * 0.12, sc = 1 + up * 0.003 - sink * 0.004, r = HR * sc, g;
    if (up > 0) {                                     // 影(皮の上。高いほど 離れて ぼける)
      var sx0 = 0.34 * up + 5, sy0 = 0.26 * up + 6, sr = HR * (1.05 + up * 0.004);
      g = c.createRadialGradient(sx0, sy0, sr * 0.3, sx0, sy0, sr * 1.25); g.addColorStop(0, 'rgba(60,42,20,' + (0.66 - up * 0.002) + ')'); g.addColorStop(0.6, 'rgba(60,42,20,' + (0.4 - up * 0.0015) + ')'); g.addColorStop(1, 'rgba(60,42,20,0)'); c.fillStyle = g; c.beginPath(); c.arc(sx0, sy0, sr * 1.25, 0, 7); c.fill();
      c.fillStyle = 'rgba(64,46,24,.5)'; c.beginPath(); c.ellipse(0, 1, 10, 7, 0, 0, 7); c.fill();                     // 入り口
      g = c.createLinearGradient(-8, 0, 8, 0); g.addColorStop(0, '#6e7378'); g.addColorStop(0.4, '#e9ecef'); g.addColorStop(1, '#7c8186');     // 軸(手前へ のびて 頭につながる)
      c.save(); c.rotate(Math.atan2(hx, -hy)); c.fillStyle = g; var len = Math.hypot(hx, hy); c.fillRect(-8, -len, 16, len);
      c.strokeStyle = 'rgba(50,54,58,.5)'; c.lineWidth = 2; for (var y = -len + ((rot * 3) % 7 + 7) % 7; y < 0; y += 7) { c.beginPath(); c.moveTo(-7, y + 3); c.lineTo(7, y); c.stroke(); } c.restore();
    } else {                                          // くぼみ(頭のまわりの皮が沈む)
      var kk = clamp(sink / 10, 0, 1), dr = r + 14 + sink * 1.8;
      g = c.createRadialGradient(0, hy + 2, r * 0.8, 0, hy + 2, dr); g.addColorStop(0, 'rgba(70,50,26,' + (0.4 + 0.5 * kk) + ')'); g.addColorStop(0.5, 'rgba(84,62,34,' + (0.2 + 0.3 * kk) + ')'); g.addColorStop(1, 'rgba(84,62,34,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, hy + 2, dr, 0, 7); c.fill();
    }
    c.save(); c.translate(hx, hy); if (loose) { c.rotate(loose); c.scale(1, 0.86); }
    c.save(); c.rotate(rot); c.drawImage(headImg(kind), -r, -r, r * 2, r * 2); c.restore();
    if (spin > 0.05) { c.fillStyle = 'rgba(200,205,210,' + 0.3 * spin + ')'; c.beginPath(); c.arc(0, 0, r * 0.5, 0, 7); c.fill(); }      // 回っている十字の ぶれ
    g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();   // 光の向きは 回っても変わらない
    if (sink > 0) { c.strokeStyle = 'rgba(236,224,200,' + clamp(sink / 16, 0, 0.75) + ')'; c.lineWidth = 2 + sink * 0.3; c.beginPath(); c.arc(0, 0, r - 0.5, 0, 7); c.stroke(); }   // 縁が皮に埋まる
    c.restore();
  }
  // 斜めのネジ 1 本(v2。軸は まっすぐ上向きで描く。呼ぶ側が TH だけ回す)。(0, 0) = 皮に入る点、hgt = 頭の下の面が皮から浮いている高さ
  function drawScrew(c, hgt, rot, spin) {
    var S = img.screw, hw = SCR.w * SC, hh = SCR.headH * SC, sink = Math.max(0, -hgt), yh = -hgt;
    if (sink > 0) {                                   // くぼみ(頭のまわりの皮が沈む)
      var kk = clamp(sink / 12, 0, 1), rx = 40 + sink * 2, cy = sink * 0.4;
      var g = c.createRadialGradient(0, cy, 10, 0, cy, rx); g.addColorStop(0, 'rgba(96,74,44,' + 0.7 * kk + ')'); g.addColorStop(0.6, 'rgba(120,96,60,' + 0.3 * kk + ')'); g.addColorStop(1, 'rgba(120,96,60,0)');
      c.save(); c.translate(0, cy); c.scale(1, 0.55); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 7); c.fill(); c.restore();
    } else { c.fillStyle = 'rgba(80,58,30,.4)'; c.beginPath(); c.ellipse(0, 1, 16, 7, 0, 0, 7); c.fill(); }
    if (hgt > 1) {                                    // 軸(下は皮の中 = 絵の上から 要る長さだけ使う)
      c.drawImage(S, 0, SCR.headH, SCR.w, hgt / SC, -hw / 2, yh, hw, hgt + 1);
      if (spin > 0.05) { c.save(); c.beginPath(); c.rect(-12, yh, 24, hgt); c.clip(); for (var k = 0; k < 2; k++) { var bx = Math.sin(rot * 0.8 + k * 3.14) * 11; c.fillStyle = 'rgba(255,255,255,' + 0.32 * spin + ')'; c.fillRect(bx - 2.5, yh, 5, hgt); } c.restore(); }
    }
    var show = clamp(1 - sink / (hh * 2.2), 0.6, 1);  // 沈むと 頭の下がわが 皮に隠れる
    c.drawImage(S, 0, 0, SCR.w, SCR.headH * show, -hw / 2, yh - hh, hw, hh * show);
    if (spin > 0.05) {                                // 回っている間は 十字が ぶれて見えない
      var ty = yh - hh + 9; c.fillStyle = 'rgba(206,210,214,' + 0.75 * spin + ')'; c.beginPath(); c.ellipse(0, ty, 16, 6, 0, 0, 7); c.fill();
      c.save(); c.translate(0, ty); c.scale(1, 0.36); c.rotate(rot); c.strokeStyle = 'rgba(255,255,255,' + 0.6 * spin + ')'; c.lineWidth = 4; c.beginPath(); c.moveTo(-15, 0); c.lineTo(15, 0); c.stroke(); c.restore();
    }
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // ネジを打つ点(手の絵の左上からの位置。とじ目の帯の真ん中に 左から並ぶ)
  function screwPos(d, i) { var n = d.screws.length, ix = n === 1 ? 950 : lerp(690, 1300, i / (n - 1)); return { x: ix * HS, y: (50 + 0.00083 * (ix - 950) * (ix - 950) + 6) * HS }; }
  function hgtOf(s) { return -s.x * PXU; }           // x(単位)→ 頭の高さ(px)
  // 皿・鍋に置く 小さい餃子(真上から撮った v1 の絵 + ネジの頭)。ゆるいネジは 少し浮かせる
  function snapshot(d) {
    var cv = mk(300, 200), c = cv.getContext('2d'), n = d.screws.length, i; c.translate(150, 185);
    var dh = 260 * img.dumpling.height / img.dumpling.width; c.drawImage(img.dumpling, -130, -dh, 260, dh);   // 手に持つのと同じ形(帯のとじ目)の餃子
    for (i = 0; i < n; i++) { var a = Math.PI * (n === 1 ? 0.5 : lerp(0.8, 0.2, i / (n - 1))), x = 116 * Math.cos(a), y = -128 * Math.sin(a) + 9, up = d.screws[i].grade === 'loose' ? 6 : 0;
      c.fillStyle = 'rgba(70,50,26,.45)'; c.beginPath(); c.arc(x + up * 0.9 + 1, y + up + 2, 10, 0, 7); c.fill();
      c.drawImage(img.head, x - 10 - up * 0.3, y - 10 - up, 20, 20); }
    return cv;
  }

  // ================= 状態 =================
  var st = 'LOAD';                 // TITLE → PLAY → OUT(クビ・放置)/ BOIL(茹でる)→ RESULT
  var game = null, T0 = 0, endKind = null, endT = 0, runs = 0, seed = 1;
  var vis = {};                    // 餃子 id → 見た目の付けたし { rot/tilt のネジごと, inT, sq }
  var drill = { x: new Spring(1500, 70, 900), y: new Spring(1700, 76, 0), rpm: 0, rot: 0, lift: new Spring(300, 26, 0), near: new Spring(420, 34, 1), gearK: new Spring(500, 30, 0), away: 0 };
  var sq = new Spring(520, 13, 1), shakeT = -1e9, handA = new Spring(230, 27, 0), goT = 0, spr = {};
  var parts = [], pops = [], leaving = [], stains = [], tray = [], boil = null;
  var hintEl = $('hint'), titleEl = $('title'), resEl = $('result'), bossEl = $('boss'), startEl = $('start');
  var bossT = 0, hapT = 0, lastT = 0, contactSeen = false, pressedAt = -1e9;

  // ---- 背景 = 開店前の町中華の客席(生成写真 shop / 茹でる所は 同じ構図の shop_pot)。壁の短冊は 無地で撮って、字は ここで書く ----
  // 短冊 13 枚の 上の辺の両端と 下の辺の両端(写真の座標。目で測った値)。最後の黄色 = 「ネジ水餃子」。開店前は白紙、合格した時だけ 書き足す
  var STRIPS = [[122, 180, 157, 160, 210, 505], [215, 265, 162, 245, 292, 505], [297, 345, 168, 320, 365, 505], [383, 430, 177, 400, 442, 507], [478, 522, 185, 490, 530, 507],
    [552, 592, 190, 557, 597, 510], [624, 664, 195, 626, 665, 512], [695, 738, 200, 692, 733, 513], [765, 805, 203, 758, 800, 515], [835, 874, 208, 823, 862, 515],
    [903, 942, 212, 887, 927, 517], [965, 1005, 218, 948, 985, 517], [1032, 1068, 222, 1005, 1040, 520]];
  var MENU = [['餃子', '四五〇'], ['炒飯', '六〇〇'], ['拉麺', '六五〇'], ['天津飯', '七〇〇'], ['酢豚', '八五〇'], ['麻婆豆腐', '七五〇'], ['回鍋肉', '八〇〇'],
    ['中華丼', '七五〇'], ['青椒肉絲', '八〇〇'], ['八宝菜', '八五〇'], ['焼売', '四〇〇'], ['春巻', '三五〇'], ['ネジ水餃子', '時価']];
  var menuHung = false;                                                        // 合格すると 右端の黄色い短冊に「ネジ水餃子 時価」が載る
  function bgS() { return H / BGI.h; }
  function bgX() { return 540 - BGI.cx * bgS(); }
  function plateC() { var s = bgS(); return { x: bgX() + PLATE.cx * s, y: PLATE.cy * s, rx: PLATE.rx * s, ry: PLATE.ry * s }; }
  function drawMenu(c) {                              // 短冊に 墨で書く(紙に染みるよう multiply)。品名は上から、値段は朱で下に揃える
    var s = bgS(), ox = bgX(), i, k;
    c.save(); c.globalCompositeOperation = 'multiply'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (i = 0; i < STRIPS.length; i++) {
      if (i === STRIPS.length - 1 && !menuHung && !PROG.clear[0]) continue;   // 一品目に 一度合格したら ずっと掛かっている
      var q = STRIPS[i], tx = ox + (q[0] + q[1]) / 2 * s, ty = q[2] * s, bx = ox + (q[3] + q[4]) / 2 * s, by = q[5] * s, wdt = (q[1] - q[0]) * s;
      var len = Math.hypot(bx - tx, by - ty), nm = MENU[i][0], pr = MENU[i][1], fs = Math.min(wdt * 0.86, (len * 0.62) / nm.length), ps = Math.min(wdt * 0.62, fs * 0.72);
      c.save(); c.translate(tx, ty); c.rotate(-Math.atan2(bx - tx, by - ty)); c.translate((i % 3 - 1) * 0.6, 0);
      c.fillStyle = 'rgba(48,37,29,.94)'; c.font = fs + 'px ' + FONT;
      for (k = 0; k < nm.length; k++) c.fillText(nm[k], 0, len * 0.07 + fs * (k + 0.5));
      c.fillStyle = 'rgba(163,55,40,.92)'; c.font = ps + 'px ' + FONT;
      for (k = 0; k < pr.length; k++) c.fillText(pr[k], 0, len * 0.95 - ps * (pr.length - k - 0.5));
      c.restore();
    }
    c.restore();
  }
  function drawBg() {
    sx(bg); var boilBg = (st === 'BOIL' || (st === 'RESULT' && boil)) && boil && boil.shown, s = bgS(), b = st === 'TITLE' || (st === 'CARD' && cardEnd) ? 'shop' : PREP && mini && STG[S].kind === 'prep' ? (mini.kind === 'crank' ? 'pork' : 'kitchen') : (task && task.bg) || STG[S].bg, kit = b !== 'shop';
    bg.fillStyle = '#2c160e'; bg.fillRect(0, 0, W, H);
    bg.drawImage(boilBg ? img.wok_boil : ({ shop: [img.shop, img.shop_noren, img.shop_lantern][SHOP.look] || img.shop, kitchen: img.kitchen, plate: img.bg_plate, stool: img.bg_stool, front: img.bg_front, shumai: img.bg_shumai, noodle: img.bg_noodle, pork: img.bg_pork })[b] || img[b], bgX(), 0, BGI.w * s, H);   // 二品目から = 奥の厨房(同じ大きさ・構図の写真。四品目 = せいろ・六品目 = 麺の鉢)
    if (!kit) drawMenu(bg);
  }
  function traySlot(i) {                             // 大皿の上。奥の列から 並べる(手前は 手に隠れる)。20 コを超えたら 少しずらして重ねる
    var P = plateC(), rows = [[-0.6, 3], [-0.28, 4], [0.04, 5], [0.36, 5]], k = i % 17, r = 0;
    while (k >= rows[r][1]) { k -= rows[r][1]; r++; }
    var dy = rows[r][0], n = rows[r][1], hw = P.rx * 0.74 * Math.sqrt(Math.max(0.05, 1 - dy * dy)), lap = Math.floor(i / 17);
    return { x: P.x + (n === 1 ? 0 : lerp(-hw + 70, hw - 70, k / (n - 1))) + lap * 22, y: P.y + dy * P.ry * 0.86 - lap * 10, rot: Math.sin(i * 7.3) * 0.22 };
  }


  // 話す人の札。'大将「…」' / 'Chef: "…"' を 話す人(赤・小さく)と 台詞に分けて出す
  function splitSay(text) { var m = /^(.+?)「([\s\S]*)」$/.exec(text) || /^([A-Za-z][\w .'-]*): "([\s\S]*)"$/.exec(text); return m ? [m[1], m[2]] : ['', text]; }
  function say(text, ms) { var w = splitSay(text); bossEl.querySelector('b').textContent = w[0]; bossEl.querySelector('i').textContent = w[1]; bossEl.classList.add('on'); bossEl.classList.remove('low'); bossT = now() + (ms || 2200); }
  function pop(text, x, y, col) { pops.push({ text: text, x: x, y: y, t0: now(), col: col || INK }); }
  // 判定の 札(11-27 9 回目。ユウキさん「中国語の 可とか良とかの漢字か、英語で クール・グッド・エクセレント みたいな、音ハメゲームの表示みたいに」)
  // 段 = 優(いちばん)/ 良 / 可(ゆるい・それた = 使えるが 甘い)/ 不可(破れ・空振り = 駄目)。漢字 1〜2 字を 判で押すように 出し、下に 英語の 一語。優・良が 続くと 連の数
  var GR = { H: ['高速', 'HIGH SPEED', RED, '#f3c64b'], S: ['優', 'EXCELLENT', RED, '#f3c64b'], A: ['良', 'GOOD', '#c8611a', PAPER], B: ['可', 'SO-SO', '#857b72', PAPER], F: ['不可', 'MISS', '#4f4943', PAPER] }, combo = 0;
  // 11-27(14 回目)コンボの 意味(ユウキさん「コンボしたとて 数だけ」)= 熱。5 連 = 火花 + BGM 1 段 / 10 連 = 熱々(チップ 2 倍・大将の一言)/ 20 連 = 神ドリル(チップ 3 倍・金ネジが 出やすい)。可・不可で 冷める。判定の 幅は 変えない
  var SHOP_KEY = 'gyoza.shop.v1', SHOP = { chips: 0, color: 0, motor: 0, look: 0, goldNext: 0, colorOwn: 0, motorOwn: 0, lookOwn: 0 };
  try { var sv0 = JSON.parse(localStorage.getItem(SHOP_KEY) || 'null'); if (sv0) for (var sk0 in SHOP) if (sv0[sk0] != null) SHOP[sk0] = +sv0[sk0] || 0; } catch (e) {}
  ['color', 'motor', 'look'].forEach(function (k) { SHOP[k + 'Own'] = Math.max(SHOP[k + 'Own'] || 0, SHOP[k] || 0); });   // 買った段(Own)と 使っている段(color など)を 分けた = 元に 戻せる
  function saveShop() { try { localStorage.setItem(SHOP_KEY, JSON.stringify(SHOP)); } catch (e) {} }
  var run = { chips: 0, heat: 0, maxCombo: 0, gold: 0, usedGold: false }, heatT = -1e9, coolT = -1e9, sparks = [];
  var HEATM = [1, 1.5, 2, 3];
  function heatOf(n) { return n >= 20 ? 3 : n >= 10 ? 2 : n >= 5 ? 1 : 0; }
  function grade(g, x, y, why) {      // 16 回目: 熱・チップ・連の数は 出さない(札と 音と ふるえ だけ)
    pops = pops.filter(function (q) { return !q.g; }); pops.push({ g: g, why: why || '', combo: 0, x: x, y: y, t0: now() });
  }
  function puff(x, y, n, sp) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, v = sp * (0.3 + Math.random()); parts.push({ k: 'flour', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5 - 20, r: 8 + Math.random() * 16, t0: now(), life: 420 + Math.random() * 300 }); } }
  function burst(x, y) {
    for (var i = 0; i < 26; i++) { var a = Math.random() * 6.283, v = 250 + Math.random() * 700, c = Math.random(); parts.push({ k: 'bit', x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 260, r: 5 + Math.random() * 10, col: c < 0.5 ? '#b98f78' : c < 0.72 ? '#7f9c4e' : '#e3d3bf', t0: now(), life: 500 + Math.random() * 400, fy: y + 30 + Math.random() * 260 }); }
  }

  // ---- 遊びの出来事 → 絵・音・ふるえ ----
  function driftX() {                                 // 回転台: 餃子が 右から 左へ 流れていく(打ち終える前に 出ていく)。大将の 投げ餃子: 上から 飛んでくる
    var D = STG[S]; if (!game || !D || D.kind !== 'drill' || !(st === 'PLAY' || st === 'WAIT')) return 0;
    if (D.id === 'kaiten' && game.cur && game.cur.limitT != null && !game.cur.result) { var gt = now() - T0, p = clamp(1 - (game.cur.limitT - gt) / game.cfg.limit, 0, 1); return lerp(220, -380, p); }
    return 0;
  }
  function tossY() { if (STG[S] && STG[S].id === 'finale' && st === 'PLAY') { var a = clamp((now() - tossT) / 700, 0, 1); return -(1 - ease(a)) * 900 + Math.sin(a * Math.PI) * -60; } return 0; }
  var tossT = -1e9;
  function handAt() { var a = handA.x, push = (1 - sq.x) * 150; return { x: HND.x0 - a * 560 - push * DRL.ax + driftX(), y: H - HND.h * HS + a * 980 - push * DRL.ay + tossY() }; }
  function handle(evs) {
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i], d = game.cur, p;
      if (e.type === 'start') { play('click'); haptic('trigger'); contactSeen = false; hintEl.classList.remove('on'); if (game.pulls === 1) titleEl.classList.add('off'); }
      else if (e.type === 'judge') {
        var dd = e.grade === 'tear' || !d || d.id !== e.d ? findD(e.d) : d, tgv = task && task.view === 'tg'; p = scrXY(dd, e.screw); var wx = p.x, wy = p.y;
        var v = (vis[dd.id] = vis[dd.id] || {}); v[e.screw] = { rot: drill.rot, tilt: (Math.random() - 0.5) * 0.22 };
        if (tgv && (e.grade === 'perfect' || e.grade === 'ok')) { J.y.v += 420; J.x.v -= 260; J.r.v += (e.screw % 2 ? 1 : -1) * 0.5; }       // v3: 締め終わると 相手ごと 少し 動く
        if (e.grade === 'perfect') { play('perfect'); haptic('perfect'); grade('S', wx, wy - 90); sq.v -= 1.6; puff(wx, wy, 5, 120); }
        else if (e.grade === 'ok') { play('ok'); haptic('ok'); grade('A', wx, wy - 90); sq.v -= 0.9; }
        else if (e.grade === 'loose') { play('loose'); haptic('loose'); grade('B', wx, wy - 90 - hgtOf(dd.screws[e.screw]), T('ゆるい', 'Loose')); dd.looseN = (dd.looseN || 0) + 1; }
        else { play('tear'); haptic('tear'); grade('F', tgv ? wx : 560, wy - 150, T('締めすぎ', 'Too tight')); burst(tgv ? wx : 560, wy + 60); shakeT = now(); sq.v -= 2; }
        drill.lift.x = e.grade === 'tear' ? 90 : 40;
      } else if (e.type === 'dumpling') {
        goT = now() + (e.result === 'torn' ? 480 : 40);            // 手が 皿のほうへ下がる(破れたら 少し見せてから)
        if (e.result === 'burnt' || e.result === 'gone') { var hb = handAt(); play('spoil'); haptic('loose'); grade('F', 540, hb.y + 40, e.result === 'burnt' ? T('焦げた', 'Burnt') : T('行っちゃった', 'Gone')); }
        else if (e.bonus) { play('promo'); grade('S', 540, handAt().y - 40, T('金ネジ +' + e.bonus, 'Gold screw +' + e.bonus)); }
        if (task && task.view === 'tg') { pcs.push({ d: e.d, t: now() }); if (e.result === 'closed') { J.x.v += 760; J.y.v -= 300; J.r.v -= 0.9; play('plate'); if (task.weak) task.fixT = now(); if (task.pt === 'roof' && task.spin) say(T('大将「……電気代が」', 'Chef: "...There goes my electricity saving."'), 2200); } }
        if ((e.result === 'torn' || e.result === 'loose') && !(task && (task.noGag || (task.noLoose && e.result === 'loose')))) queueGag(e.result === 'torn' ? 'tight' : 'loose', e.d);   // 失敗 = 事件(其の六の ゆるい・其の七の 4 か所は 場面の 側で 起こす)
        if ((e.result === 'closed' || e.result === 'loose') && task && task.tray) { tray.push({ cv: snapshot(e.d), shown: false, d: e.d }); leaving.push({ kind: 'tray', t0: now() + 260, dur: 1, i: tray.length - 1 }); play('slide'); }
      } else if (e.type === 'spawn') { vis[e.d.id] = { inT: now() }; sq.t = 1; contactSeen = false; if (task && task.gum && e.d.id === game.cfg.pieces - 1) e.d.slots = 3; }
      else if (e.type === 'stage') {
        play('boss');
        var LN = STG[S].lines;
        if (e.stage === 1) { say(LN ? T(LN[0][0], LN[0][1]) : T('大将「湯が沸いてきた！ ネジは 4 本」', 'Chef: "Water\'s nearly boiling! Four screws each!"')); voice('stage1'); bgmLayer(1); }
        else {      // 30 秒: 店が開く = ドリルを 高速へ(11-27「のれん出すで！ ハイにせえ」が 伝わらなかったので 言い直し + 右上の札が 高速に変わる)
          say(LN ? T(LN[1][0], LN[1][1]) : T('大将「開店や！ 次のネジから ドリルは高速だ」', 'Chef: "We\'re open! High speed from the next screw!"'), 2800); voice('stage2'); play('gear'); play('gong'); haptic('gear'); if (game.gear() > 1) { drill.gearK.t = 1; hiFlash = now(); } bgmLayer(2);
        }
      } else if (e.type === 'timeup') { play('whistle'); }
      else if (e.type === 'end') finish(e.kind);
    }
  }
  function findD(id) { if (game.cur && game.cur.id === id) return game.cur; for (var i = 0; i < game.done.length; i++) if (game.done[i].id === id) return game.done[i]; return game.cur; }

  // ================= 修業(面・肩書き・餃子帳)=================
  // 11-27(14 回目)餃子だけ(設計 = docs/2026-11-27_gyoza_only_design.md の v2。ユウキさん「ドリル餃子が いちばん面白い」→ 料理は 餃子だけ)
  // 話: ネジで閉じた水餃子が 常連に うけた 見習いは、餡を 仕込み、蒸し場と 焼き場を 任され、最後に 大将の 巨大餃子を 閉じて 二代目料理長になる。
  var LV = [['ネジ見習い', 'Screw Apprentice'], ['仕込み係', 'Prep Cook'], ['一口番', 'Bite-Size Cook'], ['工場番', 'Line Cook'], ['蒸し方', 'Steamer'], ['焼き方', 'Griddle Cook'], ['点心頭', 'Dim Sum Lead'], ['餃子名人', 'Gyoza Master'], ['二代目料理長', 'Head Chef II']];
  // 12-01(17 回目)= v3(docs/2026-11-28_design_v3.md + 末尾の v3.1)。ユウキさん「ドリルその脚本で作成し直して」
  // 話: つぶれかけの町中華。何を頼まれても「ネジで留めとけ」の 大将のもとで、見習いが ドリル 1 本で「何かを 何かに 留めて」いき、最後は それまでに 留めた物で 立ち退きを 迫られた 店を 守る。
  // 場面 = 手順(steps)の 並び: beat(つながりの 事件・前ふり)/ choice(画面の 相手を タップ)/ task(長押しの ドリル 1 回ぶん)。
  // task の 見え方 2 つ: hand = 手に持った 餃子(相手 = 餃子そのもの。其の一・三)/ tg = 相手の 写真の 上に 餃子を 置き、ネジが 餃子を 抜けて 相手に 刺さる(TG)
  function SCF(n, lens, pieces, gear, thin, easy) { return { time: 600000, quota: 1, tears: 99, pieces: pieces, noIdle: true, easyFirst: easy || 0, phases: [{ from: 0, screws: n, lens: lens, gear: gear || 1, thin: thin || 0 }] }; }
  // 素材 = 音の 下がり方(皮・布 = すぐ / 皿 = なかなか / 木 = 途中で 一度 止まる / 店 = 長い)
  var MAT = {
    skin: { lens: 'S', how: ['餃子の皮は すぐ 音が 下がる', 'Gyoza skin: the pitch drops fast.'] },
    cloth: { lens: 'S', how: ['布は すぐ 音が 下がる', 'Cloth: the pitch drops fast.'] },
    plate: { lens: 'L', how: ['皿は なかなか 音が 下がらない', 'Plates take a while before the pitch drops.'] },
    wood: { lens: 'M', feint: { at: 0.45, ms: 300, k: 0.15 }, how: ['木は 途中で 一度 止まる。まだ 離すな', 'Wood stalls once midway. Don\'t let go yet.'] },
    shop: { lens: 'X', how: ['店は 長い。音が 下がるまで 待て', 'The shop takes long. Wait for the drop.'] }
  };
  function TCF(n, pieces, mat, gear) { var c = SCF([n], MAT[mat].lens, pieces, gear); if (MAT[mat].feint) c.phases[0].feint = MAT[mat].feint; return c; }
  function TGT(Tn, mat, cfg, o) { var t = { k: 'task', view: 'tg', T: Tn, mat: mat, cfg: cfg }; for (var k in o || {}) t[k] = o[k]; return t; }
  function rl(R, i) { return !!(R.res[i] && R.res[i].l); }
  function rt(R, i) { return !!(R.res[i] && R.res[i].t); }
  function failN(R) { var n = 0; for (var i = 0; i < Math.min(6, R.res.length); i++) if (R.res[i] && (R.res[i].l || R.res[i].t)) n++; return n; }
  function mosaicOn(R) { return R.ch[1] === 'A' && rt(R, 1); }
  var PTN = { pillar: ['柱', 'Pillar'], window: ['窓', 'Window'], prop: ['つっかえ棒', 'Prop'], roof: ['屋根', 'Roof'] };
  function pointTask(pt, n) {
    return function (R) {
      var weak = { pillar: rl(R, 0), window: rl(R, 1) || mosaicOn(R), prop: rl(R, 3), roof: rl(R, 5) }[pt], sy;
      if (pt === 'pillar') sy = weak ? ['大将「……其の一の 餃子や。ゆるんどる」', 'Chef: "...The gyoza from Part 1. They\'re loose."'] : ['大将「まず 柱や」', 'Chef: "Pillar first."'];
      else if (pt === 'window') sy = R.ch[1] === 'C' ? ['客「……また来た」', 'Customer: "...I\'m back."'] : mosaicOn(R) ? ['大将「……割れた 皿や。留め直せ」', 'Chef: "...The cracked plate. Fasten it again."'] : weak ? ['大将「……其の二や。ゆるんどる」', 'Chef: "...That\'s from Part 2. It\'s loose."'] : ['大将「次は 窓や」', 'Chef: "Window next."'];
      else if (pt === 'prop') sy = weak ? ['大将「……其の四の 椅子や。もう一回 継げ」', 'Chef: "...The stool from Part 4. Fix it again."'] : ['大将「つっかえ棒や」', 'Chef: "Now the prop."'];
      else sy = weak ? ['大将「……まだ 回っとる」', 'Chef: "...It\'s still spinning."'] : ['大将「最後は 屋根や」', 'Chef: "Roof last."'];
      return TGT('p_' + pt, 'shop', TCF(weak ? 3 : 2, 1, 'shop', 1.5), { pt: pt, n: n, tilt: 0.045, weak: weak, noGag: true, spin: pt === 'roof' && weak ? 5 : 0, say: sy,
        after: function (R2, o) { if (o.l || o.t) { R2.fell.push(pt); return [{ k: 'beat', id: 'collapse' }]; } } });
    };
  }
  var HOLD = ['長押しで ネジを締める。音が低くなったら 離す', 'Hold to drive the screw. Let go when the pitch drops.'], TAKE = ['ドリルを持つ', 'Grab the drill'], W_CHEF = ['大将', 'Chef'], W_CUST = ['客', 'Customer'];
  var STG = [
    { id: 'gyoza', kind: 'drill', bg: 'kitchen', song: 'drill', no: ['其の一', 'Part 1'], dish: ['餃子', 'Gyoza'], who: W_CHEF, line: ['茹でたら 開く。ネジで 閉めとけ', 'They pop open in the pot. Screw them shut.'], voice: 'open', how: HOLD,
      steps: function () { return [{ k: 'task', view: 'hand', bg: 'kitchen', tray: true, mat: 'skin', how: HOLD, cfg: SCF([3], 'S', 3, 1, 0, 1) }]; },
      rev: function (R, o) { return { pic: 'tray', made: ['ネジ餃子', 'Screw Gyoza'], lines: [[W_CHEF, '……よし。出せ', '...Good. Serve it.']] }; } },
    { id: 'plate', kind: 'drill', bg: 't2', song: 'staple', no: ['其の二', 'Part 2'], dish: ['皿', 'The Plate'], who: W_CHEF, line: ['客が 皿ごと ひっくり返すんや。留めとけ', 'Customers flip the whole plate. Fasten it.'], voice: 'stage1',
      choice: { img: 't2', ask: ['どこに 留める？ 画面の 物を タップ', 'Fasten it to what? Tap it.'], opts: {
        A: { name: ['皿', 'Plate'], T: 'plate', zone: [626, 960, 300, 215] }, B: { name: ['テーブル', 'Table'], T: 'table', zone: [320, 1640, 290, 250] }, C: { name: ['客の袖', 'His sleeve'], T: 'sleeve', zone: [1030, 1850, 180, 250] } } },
      steps: function (R) { return [{ k: 'beat', id: rl(R, 0) ? 'an' : 'tilt' }, { k: 'choice' }, function (R2) { var c = R2.ch[1]; return c === 'B' ? TGT('table', 'wood', TCF(2, 3, 'wood')) : c === 'C' ? TGT('sleeve', 'cloth', TCF(2, 3, 'cloth')) : TGT('plate', 'plate', TCF(2, 3, 'plate')); }]; },
      rev: function (R) { var c = R.ch[1]; return c === 'B' ? { pic: 'r2b', made: ['さかさの客', 'The Upside-Down Customer'], lines: [[W_CUST, '……これで ええわ', '...This works.'], [W_CHEF, '客が 合わせた', 'The customer adapted.']] }
        : c === 'C' ? { pic: 'r2c', made: ['袖の皿', 'The Sleeve Plate'], lines: [[W_CUST, '……帰られへん', '...I can\'t go home.'], [W_CHEF, '常連の 誕生や', 'A regular is born.']] }
        : { pic: 'flip', made: ['落ちない皿', 'The Plate That Won\'t Drop'], lines: [[W_CUST, '……落ちへん', '...They don\'t fall.']] }; } },
    { id: 'hundred', kind: 'drill', bg: 'kitchen', song: 'smash', no: ['其の三', 'Part 3'], dish: ['ネジ 100 本', 'A Hundred Screws'], who: ['常連', 'Regular'], line: ['ネジ 100 本で', 'A hundred screws in it, please.'],
      steps: function (R) { return (R.ch[1] === 'C' ? [{ k: 'beat', id: 'platego' }] : []).concat([{ k: 'task', view: 'hand', bg: 'kitchen', mat: 'skin', cfg: SCF([8], 'S', 1) }]); },
      rev: function () { return { pic: 'hedgehog', made: ['ハリネズミ餃子', 'Hedgehog Gyoza'], lines: [[W_CHEF, '残り 92 本は 気持ちや', 'The other 92 are implied.']] }; } },
    { id: 'stool', kind: 'drill', bg: 't4', song: 'kanna', no: ['其の四', 'Part 4'], dish: ['椅子', 'The Stool'], who: W_CHEF, line: ['椅子の脚が 折れた。継げ', 'The stool leg snapped. Mend it.'], voice: 'stage2',
      choice: { img: 't4', ask: ['どこに 継ぐ？ 画面の 物を タップ', 'Fix it to what? Tap it.'], opts: {
        A: { name: ['折れた脚', 'Broken leg'], T: 'leg', zone: [330, 1760, 250, 210] }, B: { name: ['天井', 'Ceiling'], T: 'ceil', zone: [600, 150, 420, 140], zv: { cx: 600, cy: 180, z: 1.7 } }, C: { name: ['大将の前掛け', 'Chef\'s apron'], T: 'apron', zone: [822, 1220, 185, 300] } } },
      steps: function () { return [{ k: 'choice' }, function (R2) { var c = R2.ch[3]; return c === 'B' ? TGT('ceil', 'wood', TCF(2, 3, 'wood')) : c === 'C' ? TGT('apron', 'cloth', TCF(2, 3, 'cloth')) : TGT('leg', 'wood', TCF(2, 3, 'wood')); }]; },
      rev: function (R) { var c = R.ch[3]; return c === 'B' ? { pic: 'r4b', made: ['吊り椅子', 'The Hanging Stool'], lines: [[W_CUST, 'ぶらんこや', 'It\'s a swing.']] }
        : c === 'C' ? { pic: 'r4c', made: ['立てない大将', 'The Chef Who Can\'t Stand'], lines: [[W_CHEF, '……動かれへん', '...I can\'t move.']] }
        : { pic: 'stool', made: ['餃子の椅子', 'Gyoza Stool'], lines: [[W_CHEF, '……ええ 座り心地や', '...Comfy.']] }; } },
    { id: 'only', kind: 'drill', bg: 't2', song: 'cut', no: ['其の五', 'Part 5'], dish: ['ネジだけ', 'Just the Screws'], who: W_CUST, line: ['ネジだけ ください', 'Just the screws, please.'],
      steps: function (R) { return (R.ch[3] === 'B' ? [{ k: 'beat', id: 'swing' }] : []).concat([TGT('plate5', 'plate', TCF(3, 2, 'plate'), { how: ['皿に 打って 餃子だけ どける', 'Drive them into the plate, then the gyoza comes off.'] })], mosaicOn(R) ? [{ k: 'beat', id: 'mosaic' }] : []); },
      rev: function (R) { return { pic: 'screws', mosaic: mosaicOn(R), made: ['ネジ定食', 'Screw Set Meal'], lines: [[W_CUST, '……カリッ', '...Crunch.']] }; } },
    { id: 'sign', kind: 'drill', bg: 'p_roof', song: 'saw', no: ['其の六', 'Part 6'], dish: ['看板', 'The Sign'], who: W_CHEF, line: ['看板が 落ちた。打ちつけろ', 'The sign fell down. Nail it up.'], voice: 'wait',
      steps: function (R) { return (rl(R, 3) ? [{ k: 'beat', id: 'chair' }] : []).concat([TGT('sign', 'wood', TCF(2, 4, 'wood'), { noLoose: true, after: function (R2, o) { if (o.l) return [{ k: 'beat', id: 'signspin' }]; } })]); },
      rev: function (R, o) { return { pic: 'sign', spin: o.l, made: ['餃子留めの看板', 'Gyoza-Mounted Sign'], lines: [[W_CHEF, '……立派や', '...Magnificent.']] }; } },
    { id: 'shop', kind: 'drill', bg: 'bg_front', song: 'crank', no: ['其の七', 'Part 7'], dish: ['店ごと', 'The Whole Shop'], who: W_CHEF, line: ['立ち退きの 紙が 来た。……店ごと 留めとけ', 'An eviction notice came. ...Fasten the whole shop.'], voice: 'fired_say',
      how: ['高速。4 か所を 順に 締め直す', 'High speed. Re-tighten four spots in order.'],
      choice: { img: 't7', tilt: 0.045, ask: ['最後は 何に 留める？ タップ', 'One last thing: fasten it to what? Tap it.'], opts: {
        A: { name: ['地面', 'The ground'], T: 'ground', zone: [300, 1950, 290, 140] }, B: { name: ['巨大餃子', 'Giant gyoza'], T: 'giant', zone: [800, 1790, 290, 170] }, C: { name: ['壁の紙', 'The notice'], T: 'paper', zone: [304, 1330, 120, 160] } } },
      steps: function (R) { R.fell = []; return [{ k: 'beat', id: 'notice' }, pointTask('pillar', 1), pointTask('window', 2), pointTask('prop', 3), pointTask('roof', 4), { k: 'choice' },
        function (R2) { var c = R2.ch[6], gum = failN(R2) + (sceneRes.l || sceneRes.t ? 1 : 0) >= 3, mat = c === 'B' ? 'skin' : 'shop', cfg = TCF(3, 2, mat, 1.5); if (gum) cfg.lastShort = true;
          return TGT(c === 'B' ? 'giant' : c === 'C' ? 'paper' : 'ground', mat, cfg, { tilt: 0.045, gum: gum, after: function () { if (gum) return [{ k: 'beat', id: 'gum' }]; } }); }]; },
      rev: function (R) { var c = R.ch[6]; return c === 'B' ? { pic: 'r7b', end: 'B', made: ['餃子に 包まれた店', 'The Shop Inside a Gyoza'], lines: [[W_CHEF, '……具に なった', '...We\'re the filling now.']] }
        : c === 'C' ? { pic: 'r7c', end: 'C', made: ['読めない 立ち退きの紙', 'The Unreadable Notice'], lines: [[W_CHEF, '読まれへんかった ことに する', 'Let\'s say we couldn\'t read it.']] }
        : { pic: 'r7a', end: 'A', made: ['地面に 留めた店', 'The Shop Bolted Down'], lines: [[W_CHEF, '明日も 開店や', 'We open tomorrow, too.']] }; } }
  ];
  STG.forEach(function (D) { D.cfg = SCF([3], 'S', 3); });        // 題名・伝票の 後ろに 置く 仮の 1 コ(前の 版の コードが 見る)
  var FUTURE = [];
  var BOOK = STG.map(function (D) { return D.book; });
  // 進み = 面の id ごと(v3)。v2(前の 8 品)からは: 水餃子 = drill、工場 = staple、肩書きは 合格した 数だけ 前から 埋める(同じ 段に なる)
  var GOLDC = [];       // 金の札(面ごと。その面で ぴたっ 9 割以上を 一度でも)
  var PROG_KEY = 'gyoza.progress.v3', PROG = { clear: [], best: [], open: [] };
  STG.forEach(function () { PROG.clear.push(false); PROG.best.push(0); PROG.open.push(false); });
  try {
    var pv = JSON.parse(localStorage.getItem(PROG_KEY) || 'null'), by = {};
    if (pv && pv.ids) by = pv.ids;
    else {
      var p2 = JSON.parse(localStorage.getItem('gyoza.progress.v2') || 'null'), old = p2 && p2.kinds ? p2.kinds : null;
      if (!old) { var v1 = JSON.parse(localStorage.getItem('gyoza.progress.v1') || 'null'); if (v1 && v1.clear) { old = {}; ['drill', 'staple', 'cut', 'caulk', 'kanna', 'crank'].forEach(function (k, j) { old[k] = { c: !!v1.clear[j], b: +(v1.best && v1.best[j]) || 0 }; }); } }
      if (old) { var n2 = 0; for (var ok2 in old) if (old[ok2] && old[ok2].c) n2++; for (var j2 = 0; j2 < Math.min(n2, 8); j2++) by[STG[j2].id] = { c: true, b: 0 };
        if (old.drill) by.mizu = { c: !!old.drill.c || !!(by.mizu && by.mizu.c), b: +old.drill.b || 0 }; if (old.staple && old.staple.c) by.factory = { c: true, b: +old.staple.b || 0 }; }
    }
    STG.forEach(function (D, j) { if (by[D.id]) { PROG.clear[j] = !!by[D.id].c; PROG.best[j] = +by[D.id].b || 0; PROG.open[j] = !!by[D.id].o; GOLDC[j] = !!by[D.id].g; } });
  } catch (e) {}
  function saveProg() { var k = {}; STG.forEach(function (D, j) { k[D.id] = { c: PROG.clear[j], b: PROG.best[j], o: PROG.open[j], g: !!GOLDC[j] }; }); try { localStorage.setItem(PROG_KEY, JSON.stringify({ ids: k })); } catch (e) {} }
  function lvNow() { var n = 0; for (var i = 0; i < 8; i++) if (PROG.clear[i]) n++; return Math.min(n, LV.length - 1); }
  function unlocked(i) { return i === 0 || PROG.clear[i - 1] || PROG.clear[i] || PROG.open[i]; }   // 一度 合格した面・店で 先に開けた面は 遊べる
  function nextStage() { for (var i = 0; i < STG.length; i++) if (!PROG.clear[i]) return i; return -1; }      // -1 = 全部合格
  var S = 0;                                                    // いまの面
  function stageQuota(D) { return D.cfg ? D.cfg.quota : D.quota; }
  function stageCfg(D) { var c = JSON.parse(JSON.stringify(D.cfg)); if (SHOP.goldNext > 0 && c.goldP) { c.goldK = 2; } return c; }
  var mini = null, hiFlash = -1e9;                              // mini = 2・3 面の 遊びと 見た目

  // ================= 17 回目: v3(題名・注文・3 択・相手に 留める 絵・事件 15・結末・事件図鑑)=================
  // 進み(localStorage gyoza.story.v2)= どの場面まで 来たか(at)・事件を 何回 見たか(gags)・この周の 記録 run = { res[場面] = { l: ゆるい, t: 締めすぎ }, ch[場面] = 'A'|'B'|'C', fell = 其の七で 崩れた所 }・見た 結末(ends)
  var STORY_KEY = 'gyoza.story.v2';
  function newRun() { return { res: [], ch: {}, fell: [] }; }
  var STORY = { at: 0, gags: {}, made: [], fin: false, run: newRun(), ends: {}, hid: false };
  try {
    var sv1 = JSON.parse(localStorage.getItem(STORY_KEY) || 'null');
    if (sv1) { STORY.at = clamp(+sv1.at || 0, 0, STG.length - 1); STORY.gags = sv1.gags || {}; STORY.made = sv1.made || []; STORY.fin = !!sv1.fin; STORY.ends = sv1.ends || {}; STORY.hid = !!sv1.hid;
      if (sv1.run) { STORY.run.res = sv1.run.res || []; STORY.run.ch = sv1.run.ch || {}; STORY.run.fell = sv1.run.fell || []; } }
    else { var sv1o = JSON.parse(localStorage.getItem('gyoza.story.v1') || 'null'); if (sv1o && sv1o.gags) ['prop', 'fountain', 'spin', 'kaan', 'paku', 'soup'].forEach(function (k) { if (sv1o.gags[k]) STORY.gags[k] = sv1o.gags[k]; }); }   // 前の版(16 回目)からは 見た 事件だけ 引き継ぐ
  } catch (e) {}
  function saveStory() { try { localStorage.setItem(STORY_KEY, JSON.stringify(STORY)); } catch (e) {} }
  if (+Q.get('stage') >= 1 && +Q.get('stage') <= STG.length) S = +Q.get('stage') - 1; else S = STORY.at;
  // 検査用: ?res=1L,2T,4LT,3K(場面の 記録を 決め打ち。L = ゆるい / T = 締めすぎ / K = ちょうど)・?pick=2B,4C,7A(3 択を 決め打ち。選ぶ 画面は 出る)・?gag=prop(山札の 1 枚目)
  var PICK = {};
  (Q.get('res') || '').split(',').forEach(function (w) { var m = /^(\d)([LTK]+)$/.exec(w); if (m) STORY.run.res[+m[1] - 1] = { l: m[2].indexOf('L') >= 0, t: m[2].indexOf('T') >= 0 }; });
  (Q.get('pick') || '').split(',').forEach(function (w) { var m = /^(\d)([ABC])$/.exec(w); if (m) { PICK[+m[1] - 1] = m[2]; STORY.run.ch[+m[1] - 1] = m[2]; } });
  // 事件 15 = 締めすぎ 5(その場)+ ゆるい 3(その場)+ 看板が回る(其の六が ゆるい)+ つながり 6(あとで 起きる。cause = 原因の 場面)。beat = 図鑑に 載らない 前ふり
  var GAGS = {
    prop: { k: 'tight', dur: 2500, name: ['プロペラ餃子', 'Propeller Gyoza'], desc: ['締めすぎて 回りだし、厨房を 飛んで 大将の 頭に 着地', 'Over-tightened, it spun up, flew around and landed on the chef'] },
    fountain: { k: 'tight', dur: 2500, name: ['餡の噴水', 'Filling Fountain'], desc: ['締めすぎて 餡が 噴き上がり、客の顔に 降った', 'Over-tightened: the filling erupted onto a customer'] },
    spin: { k: 'tight', dur: 1900, name: ['自分が回る', 'You Spun'], desc: ['ドリルが 止まらず 自分が 回った', 'The drill wouldn\'t stop, so you spun instead'] },
    ceiling: { k: 'tight', dur: 2900, name: ['天井まで貫通', 'Through the Ceiling'], desc: ['締めすぎて ネジが 天井を 抜けた。上から 返ってきた', 'Over-tightened: the screw went through the ceiling. Upstairs sent it back'] },
    kekkai: { k: 'tight', dur: 2700, name: ['結界', 'The Barrier'], desc: ['締めすぎて 餃子どうしが くっつき、店中に 張りめぐった', 'Over-tightened: gyoza stuck to gyoza until they roped off the whole room'] },
    kaan: { k: 'loose', dur: 2300, name: ['額にカーン', 'Forehead Ping'], desc: ['ゆるいネジが 飛んで 大将の 額に 当たった', 'A loose screw shot out and pinged off the chef\'s forehead'] },
    paku: { k: 'loose', dur: 2000, name: ['しゃべる餃子', 'Talking Gyoza'], desc: ['ゆるくて 開いた 口が しゃべりだした', 'Too loose: it opened up and started talking'] },
    soup: { k: 'loose', dur: 2700, name: ['ネジ出汁', 'Screw Broth'], desc: ['ゆるいネジが 客の スープに 落ちた', 'A loose screw dropped into a customer\'s soup'] },
    signspin: { k: 'six', dur: 2700, name: ['看板が回る', 'The Spinning Sign'], desc: ['ゆるい 看板が 風で 回りだした', 'The loose sign started spinning in the wind'], cause: ['其の六が ゆるい', 'Left loose in Part 6'] },
    an: { k: 'link', dur: 3000, name: ['餡だけ落ちる', 'Only the Filling Fell'], desc: ['客が 皿を 傾けたら 餡だけ 落ちた', 'The customer tilted the plate and only the filling fell out'], cause: ['其の一が ゆるい → 其の二', 'Loose in Part 1 → Part 2'] },
    mosaic: { k: 'link', dur: 3000, name: ['皿が割れる', 'The Plate Cracked'], desc: ['締めすぎた 皿が ネジ定食で 割れた', 'The over-tightened plate cracked under the screw set meal'], cause: ['其の二で 皿に 締めすぎ → 其の五', 'Over-tight on the plate in Part 2 → Part 5'] },
    chair: { k: 'link', dur: 2900, name: ['椅子が崩れる', 'The Stool Collapsed'], desc: ['ゆるく 継いだ 椅子が 崩れた', 'The loosely mended stool gave way'], cause: ['其の四が ゆるい → 其の六', 'Loose in Part 4 → Part 6'] },
    swing: { k: 'link', dur: 3700, name: ['吊り椅子に大将', 'Chef on the Swing'], desc: ['客が 帰ったあと 大将が 座っていた', 'After the customer left, the chef was sitting on it'], cause: ['其の四で 天井に 継いだ → 其の五', 'Fixed to the ceiling in Part 4 → Part 5'] },
    platego: { k: 'link', dur: 2700, name: ['皿ごと帰る客', 'He Left With the Plate'], desc: ['袖に 皿を つけたまま 客が 帰った', 'The customer went home with the plate on his sleeve'], cause: ['其の二で 客の袖に 留めた → 其の三', 'Fastened to his sleeve in Part 2 → Part 3'] },
    gum: { k: 'link', dur: 2800, name: ['ネジ不足', 'Out of Screws'], desc: ['最後の 1 本が 足りず ガムで 留めた', 'One screw short at the very end, so: chewing gum'], cause: ['失敗した 場面が 3 つ以上 → 其の七', 'Three or more botched scenes → Part 7'] },
    tilt: { k: 'beat', dur: 2300 }, notice: { k: 'beat', dur: 3000 }, collapse: { k: 'beat', dur: 2000 }
  };
  var GAG_IDS = Object.keys(GAGS).filter(function (id) { return GAGS[id].k !== 'beat'; }), deck = { tight: [], loose: [] }, gagQ = null, gag = null, sceneGags = [], rv = null;
  function seenN() { return GAG_IDS.filter(function (id) { return STORY.gags[id]; }).length; }
  function drawGagFrom(k) {
    if (Q.get('gag') && GAGS[Q.get('gag')] && GAGS[Q.get('gag')].k === k) return Q.get('gag');        // 検査用: ?gag=prop など
    if (!deck[k].length) { var ids = GAG_IDS.filter(function (id) { return GAGS[id].k === k; }), r = Math.random;
      ids.sort(function (a, b) { return ((STORY.gags[a] ? 1 : 0) - (STORY.gags[b] ? 1 : 0)) || (r() - 0.5); }); deck[k] = ids; }
    return deck[k].shift();
  }
  // 場面の 手順・いまの task・この場面の 記録・3 択・相手に 留める 絵の 部品
  var steps = [], si = -1, task = null, sceneRes = { l: false, t: false }, choice = null, pcs = [];
  function pcIndex(d) { for (var i = 0; i < pcs.length; i++) if (pcs[i].d.id === d.id) return i; return pcs.length; }
  function scrXY(d, i) { if (task && task.view === 'tg') { var g = pcGeo(TG[task.T], curV(), pcIndex(d), d); return camPt(g.sc[i].x + J.x.x, g.sc[i].y + J.y.x, task.tilt); } var ho = handAt(), p = screwPos(d, i); return { x: ho.x + p.x, y: ho.y + p.y }; }
  function pcXY(d) { if (task && task.view === 'tg' && d) { var g = pcGeo(TG[task.T], curV(), pcIndex(d), d); return camPt(g.P.x, g.P.y, task.tilt); } var ho = handAt(); return { x: ho.x + 950 * HS, y: ho.y + 120 * HS }; }
  function queueGag(k, d) {
    var P = pcXY(d), id = drawGagFrom(k), loose = 0; if (d && d.screws) d.screws.forEach(function (q) { if (q.grade === 'loose') loose++; });
    gagQ = { id: id, at: now() + (k === 'tight' ? 420 : 300), gx: P.x, gy: P.y, n: Math.max(1, Math.min(3, loose)), pts: d && d.screws ? d.screws.map(function (q, i) { var p = scrXY(d, i); return { x: p.x, y: p.y, loose: q.grade === 'loose' }; }) : [] };
  }
  var stageEl = $('stage');
  function spinCss(a, blur) { [cBg, cFx].forEach(function (c) { c.style.transform = a ? 'rotate(' + a + 'rad)' : ''; c.style.filter = blur > 0.3 ? 'blur(' + blur.toFixed(1) + 'px)' : ''; }); }
  function startGag(tn) { gag = gagQ; gagQ = null; beginGag(tn); }
  function startBeat(s, tn) { gag = { id: s.id, beat: true, gx: 540, gy: H * 0.6, n: 1, pts: [] }; beginGag(tn); }
  function beginGag(tn) {
    gag.t0 = tn; hintEl.classList.remove('on'); bossEl.classList.remove('on'); gag.dur = GAGS[gag.id].dur; gag.fx = []; gag.hit = 0; gag.said = 0; st = 'GAG';
    if (!gag.beat && game && game.down) handle(game.input(tn - T0, false)); ptrId = null; drillSound(0, 0, 1);
    if (GAGS[gag.id].k !== 'beat') { STORY.gags[gag.id] = (STORY.gags[gag.id] || 0) + 1; saveStory(); sceneGags.push(gag.id); }
    if (gag.id === 'prop' || gag.id === 'spin') play('prop'); else if (gag.id === 'fountain') { play('squirt'); haptic('tear'); } else if (gag.id === 'kaan' || gag.id === 'paku' || gag.id === 'soup') play('pon'); else play('boss');
  }
  function endGag(tn) {
    spinCss(0, 0); var el = tn - gag.t0, b = gag.beat; gag = null;
    if (b) { nextStep(tn); return; }
    if (game && game.over) { st = 'STORYEND'; endT = tn; } else { st = 'PLAY'; T0 += el; }   // 事件の 間は 遊びの 時計を 止めておく
  }
  function lowSay(text, ms) { say(text, ms); bossEl.classList.add('low'); }
  function shk(tn, t0, amp, dur) { var a = (tn - t0) / dur; if (a < 0 || a > 1 || RM) return { x: 0, y: 0 }; var k = amp * (1 - a) * (1 - a); return { x: Math.sin(tn / 17) * k, y: Math.cos(tn / 23) * k }; }
  function fullBg(c, name, z, fx0, fy0, dy) { var s = bgS(), x0 = bgX(); c.save(); if (z && z !== 1) { c.translate(fx0, fy0); c.scale(z, z); c.translate(-fx0, -fy0); } c.drawImage(img[name], x0, dy || 0, BGI.w * s, H); c.restore(); }
  function cutAt(c, name, cx, top, w) { var im = img[name], h = im.height * w / im.width; c.drawImage(im, cx - w / 2, top, w, h); return { x: cx - w / 2, y: top, w: w, h: h, k: w / im.width }; }
  function onoma(c, text, x, y, size, rot, t0, tn, col) {               // 擬音(Potta One。黄色に 太い墨の縁。0.12 秒で 判のように 押す)
    var a = (tn - t0) / 900; if (a < 0 || a > 1) return; var k = RM ? 1 : a < 0.12 ? lerp(1.7, 1, ease(a / 0.12)) : 1;
    c.save(); c.globalAlpha = a < 0.75 ? 1 : 1 - (a - 0.75) / 0.25; c.translate(x, y); c.rotate(rot); c.scale(k, k);
    c.font = size + 'px ' + FONT_POP; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = size * 0.2; c.strokeStyle = '#1a0a04'; c.strokeText(text, 0, 0); c.fillStyle = col || '#ffd84a'; c.fillText(text, 0, 0); c.restore();
  }
  function dim(c, a) { c.fillStyle = 'rgba(20,8,3,' + a + ')'; c.fillRect(0, 0, W, H); }
  function spinGyoza(c, x, y, w, ang, blur) {                         // 回る 餃子(写真)+ ぶれ
    var im = img.dumpling, h = im.height * w / im.width, n = blur > 0.05 && !RM ? 5 : 1;
    for (var i = n - 1; i >= 0; i--) { c.save(); c.globalAlpha = i ? 0.22 * blur : 1; c.translate(x, y); c.rotate(ang - i * 0.32 * blur); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); }
  }
  function chefFore(r) { return { x: r.x + 450 * r.k, y: r.y + 205 * r.k, top: r.y + 14 * r.k }; }   // chef.webp の 額 と 頭の てっぺん(絵の座標 450, 205 / 14)
  function drawGag(tn, dt) {
    var c = fx, g = gag, u = tn - g.t0, i, e, r;
    if (GAGX[g.id]) return GAGX[g.id](c, g, u, tn, dt);
    if (g.id === 'spin') {                       // 画面ごと 2 回転(ease-in-out)→ 止まって ぐらっ
      var a2 = clamp(u / 1150, 0, 1), ang = RM ? 0 : (a2 < 0.5 ? 4 * a2 * a2 * a2 : 1 - Math.pow(-2 * a2 + 2, 3) / 2) * Math.PI * 4 + (u > 1150 ? Math.sin((u - 1150) / 70) * 0.08 * Math.max(0, 1 - (u - 1150) / 500) : 0);
      var vel = u < 1150 ? Math.sin(a2 * Math.PI) : 0; spinCss(ang, vel * 6); drill.rpm = Math.max(drill.rpm, 1 - a2 * 0.3); drillSound(u < 1150 ? 1 : 0, 0, 1.5);
      drawPlay(tn, dt); if (u > 1150 && !g.said) { g.said = 1; play('bonk'); haptic('bad'); lowSay(T('大将「ドリルを回せ。お前が回るな」', 'Chef: "Spin the drill, not yourself."'), 2400); }
      return;
    }
    if (g.id === 'prop') {
      drawPlay(tn, dt);
      var WP = [[g.gx, g.gy - 120], [990, H * 0.2], [90, H * 0.42], [760, H * 0.1]], P, rot = u * u / 9000 + u / 60;
      var cr = null; if (u > 1350) { var ca = ease((u - 1350) / 380); cr = cutAt(c, 'chef', 640, lerp(H + 40, H - 1150, ca), 860); }
      if (u < 380) P = { x: g.gx, y: g.gy - 120 * ease(u / 380) };
      else if (u < 1500) { var q = (u - 380) / 1120 * 3, si = Math.min(2, Math.floor(q)), f = q - si, sm = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; P = { x: lerp(WP[si][0], WP[si + 1][0], sm), y: lerp(WP[si][1], WP[si + 1][1], sm) };
        if (si > g.hit && si <= 2) { g.hit = si; play('bonk'); haptic('bad'); g.fx.push({ t: tn, x: WP[si][0], y: WP[si][1] }); } }
      else { var fh = chefFore(cr), la = clamp((u - 1500) / 380, 0, 1); P = { x: lerp(WP[3][0], fh.x + 10, ease(la)), y: lerp(WP[3][1], fh.top - 40, la * la) };
        if (la >= 1 && g.hit < 3) { g.hit = 3; play('plop'); haptic('plop'); } rot = g.hit >= 3 ? 0.18 + Math.sin((u - 1880) / 60) * 0.12 * Math.max(0, 1 - (u - 1880) / 500) : rot; }
      var sh = g.fx.length ? shk(tn, g.fx[g.fx.length - 1].t, 18, 300) : { x: 0, y: 0 };
      c.save(); c.translate(sh.x, sh.y);
      if (g.hit >= 3) { c.save(); c.translate(P.x, P.y); c.scale(1, 0.92); c.rotate(rot); var im0 = img.dumpling, w0 = 300; c.drawImage(im0, -w0 / 2, -im0.height * w0 / im0.width / 2 - 20, w0, im0.height * w0 / im0.width); c.restore(); }
      else spinGyoza(c, P.x, P.y, lerp(300, 380, clamp(u / 380, 0, 1)), rot, clamp(u / 500, 0, 1));
      g.fx.forEach(function (h, j) { onoma(c, T('ゴン!', 'BONK!'), h.x + (j ? 150 : -170), h.y - 60, 120, j ? 0.2 : -0.2, h.t, tn); });
      c.restore();
      if (g.hit >= 3 && !g.said) { g.said = 1; lowSay(T('大将「帽子は 頼んでない」', 'Chef: "I didn\'t order a hat."'), 2400); }
      return;
    }
    if (g.id === 'fountain') {
      if (u < 650) {                              // 手もとから 餡が 噴き上がる
        drawPlay(tn, dt); var s1 = shk(tn, g.t0, 10, 650); c.save(); c.translate(s1.x, s1.y);
        for (i = 0; i < 26; i++) { var ph = ((u / 650) * 1.6 + i / 26) % 1, yy = g.gy - ph * (g.gy + 200), xx = g.gx + Math.sin(i * 2.1 + u / 90) * (20 + ph * 70), rr = 16 + (i % 5) * 7;
          c.fillStyle = ['#a8735a', '#8d5b45', '#c49478', '#7f9c4e'][i % 4]; c.beginPath(); c.ellipse(xx, yy, rr, rr * 0.8, i, 0, 7); c.fill(); }
        c.fillStyle = porkPat(c); c.beginPath(); c.ellipse(g.gx, g.gy - 40, 70, 120 * clamp(u / 200, 0, 1), 0, 0, 7); c.fill(); c.restore();
        onoma(c, T('ブシャー!', 'SPLOOSH!'), 540, H * 0.3, 140, -0.12, g.t0 + 60, tn);
        return;
      }
      fullBg(c, 'shop', 1.25, 540, H * 0.4); dim(c, 0.25);
      r = cutAt(c, 'cust', 540 + Math.sin(Math.max(0, u - 1500) / 55) * (u > 1500 ? 2 : 0), H - 1122 * 1.05 - 40, 900 * 1.05);
      if (!g.blobs) { g.blobs = []; var rs = G.rng(7); for (i = 0; i < 14; i++) g.blobs.push({ x: 300 + rs() * 360, y: 120 + rs() * 420, at: 700 + rs() * 600, r: 22 + rs() * 26 }); }
      g.blobs.forEach(function (b) { var bx = r.x + b.x * r.k, by = r.y + b.y * r.k, fa = clamp((u - b.at) / 260, 0, 1), y0 = lerp(-80, by, fa * fa);
        if (fa >= 1 && !b.hit) { b.hit = 1; play('splat'); } c.fillStyle = fa >= 1 ? porkPat(c) : '#a8735a'; c.beginPath(); c.ellipse(bx, y0, b.r * (fa >= 1 ? 1.25 : 0.8), b.r * (fa >= 1 ? 0.8 : 1.1), b.x, 0, 7); c.fill(); });
      onoma(c, T('ベチャ', 'SPLAT'), 300, H * 0.22, 130, -0.18, g.t0 + 900, tn);
      if (u > 1450 && !g.said) { g.said = 1; lowSay(T('客「……うまい」', 'Customer: "...Delicious."'), 2400); }
      return;
    }
    if (g.id === 'kaan') {
      if (u < 380) {                              // ゆるいネジが ポンと 抜けて 上へ
        drawPlay(tn, dt); var loose = g.pts.filter(function (q) { return q.loose; }); if (!loose.length) loose = [{ x: g.gx, y: g.gy - 80 }];
        loose.slice(0, 3).forEach(function (q, j) { var a3 = clamp((u - j * 60) / 320, 0, 1); c.save(); c.translate(q.x + a3 * (j - 1) * 80, q.y - a3 * a3 * 900); c.rotate(a3 * 8); c.drawImage(img.screw, -27, -80, 55, 165); c.restore(); if (a3 > 0 && !g['p' + j]) { g['p' + j] = 1; play('pon'); } });
        return;
      }
      var hitT = [700, 980, 1260].slice(0, g.n), last = hitT[hitT.length - 1], lh = 0; hitT.forEach(function (t1) { if (u >= t1) lh = t1; });
      var s2 = lh ? shk(tn, g.t0 + lh, 16, 260) : { x: 0, y: 0 };
      c.save(); c.translate(s2.x, s2.y); fullBg(c, 'kitchen', 1.5, 540, H * 0.3); dim(c, 0.2);
      r = cutAt(c, 'chef', 540, H - 1308 * 1.45 + 90, 1300); var fh2 = chefFore(r);
      hitT.forEach(function (t1, j) {
        var a4 = (u - (t1 - 280)) / 280;            // 左下から 飛んできて 額で はね返る
        if (a4 < 0) return;
        var x4, y4, ro = u / 40 + j;
        if (a4 < 1) { x4 = lerp(-60, fh2.x, a4); y4 = lerp(H * 0.8, fh2.y, a4); }
        else { var b4 = (u - t1) / 600; x4 = fh2.x - 380 * b4; y4 = fh2.y - 300 * b4 + 1800 * b4 * b4; }
        c.save(); c.translate(x4, y4); c.rotate(ro); c.drawImage(img.screw, -30, -90, 60, 180); c.restore();
        if (u >= t1 && !g['h' + j]) { g['h' + j] = 1; play('kaan'); haptic('bad'); }
        if (u >= t1 && u < t1 + 140) { c.save(); c.globalCompositeOperation = 'lighter'; var fl = c.createRadialGradient(fh2.x, fh2.y, 0, fh2.x, fh2.y, 120); fl.addColorStop(0, 'rgba(255,250,220,.95)'); fl.addColorStop(1, 'rgba(255,250,220,0)'); c.fillStyle = fl; c.fillRect(fh2.x - 120, fh2.y - 120, 240, 240); c.restore(); }
        onoma(c, T('カーン', 'PING!'), fh2.x + (j % 2 ? -260 : 260), fh2.y - 330 - j * 70, 120, j % 2 ? -0.16 : 0.16, g.t0 + t1, tn);
      });
      c.restore();
      if (u > last + 350 && !g.said) { g.said = 1; lowSay(T('大将「……ゆるい」', 'Chef: "...Loose."'), 2200); }
      return;
    }
    if (g.id === 'paku') {                        // 開いた とじ目が 口みたいに パクパク
      dim(c, 0.45); var open = Math.floor(u / 130) % 2 === 1 && u < 1600, im2 = open ? img.dumpling_open : img.dumpling, w2 = 820, h2 = im2.height * w2 / im2.width;
      if (open !== !!g.o) { g.o = open; if (open) { play('paku'); haptic('plop'); } }
      c.save(); c.translate(540, H * 0.42 + (open ? -14 : 0)); c.scale(1, open ? 1.06 : 0.97); c.drawImage(im2, -w2 / 2, -h2 / 2, w2, h2); c.restore();
      for (i = 0; i < 3; i++) { var a5 = clamp((u - 200 - i * 260) / 700, 0, 1); if (a5 > 0 && a5 < 1) { c.save(); c.translate(540 + (i - 1) * 180 + a5 * (i - 1) * 120, H * 0.38 + a5 * a5 * H * 0.6); c.rotate(a5 * 6 + i); c.drawImage(img.screw, -24, -72, 48, 144); c.restore(); } }
      onoma(c, T('パクパク', 'YAP YAP'), 540, H * 0.2, 130, -0.08, g.t0 + 100, tn, '#fff3d6');
      if (u > 450 && !g.said) { g.said = 1; lowSay(T('餃子「ゆるいで」', 'Gyoza: "You left me loose."'), 2200); }
      return;
    }
    if (g.id === 'soup') {
      if (u < 320) { drawPlay(tn, dt); var a6 = u / 320; c.save(); c.translate(g.gx, g.gy - 80 - a6 * a6 * 900); c.rotate(a6 * 9); c.drawImage(img.screw, -27, -80, 55, 165); c.restore(); return; }
      fullBg(c, 'shop', 1.25, 540, H * 0.4); dim(c, 0.2);
      r = cutAt(c, 'cust', 540, H - 1122 * 1.15 - 300, 900 * 1.15); var bw = { x: r.x + 432 * r.k, y: r.y + 845 * r.k }, a7 = clamp((u - 420) / 380, 0, 1);
      if (a7 < 1) { c.save(); c.translate(bw.x + 20, lerp(-160, bw.y, a7 * a7)); c.rotate(u / 50); c.drawImage(img.screw, -40, -120, 80, 240); c.restore(); }
      else { if (!g.sp) { g.sp = tn; play('plop'); haptic('plop'); } var a8 = (tn - g.sp) / 600; if (a8 < 1) for (i = 0; i < 12; i++) { var an = -Math.PI * (0.1 + 0.8 * i / 11), d8 = 40 + a8 * 160; c.fillStyle = 'rgba(214,196,140,' + (1 - a8) + ')'; c.beginPath(); c.arc(bw.x + Math.cos(an) * d8, bw.y + Math.sin(an) * d8 * 0.8 + a8 * a8 * 200, 12 * (1 - a8 * 0.6), 0, 7); c.fill(); } }
      onoma(c, T('ポチャン', 'PLOP'), bw.x + 250, bw.y - 40, 110, 0.14, g.t0 + 800, tn);
      if (u > 950 && g.said < 1) { g.said = 1; lowSay(T('客「…ネジ 入っとる」', 'Customer: "...There\'s a screw in it."'), 900); }
      if (u > 1850 && g.said < 2) { g.said = 2; lowSay(T('大将「出汁や」', 'Chef: "That\'s the broth."'), 2200); voice('wait'); }
      return;
    }
  }
  // ---- 相手(TG)= 留める先の 写真。座標は 写真(1188 x 2112)の 中。cx, cy, z = 寄る所 / spots = 餃子を 置く点 / g = 餃子の 幅 / reg = 締め終わりに 餃子ごと 動く 範囲(だ円)/ all = 写真ごと 動く / ovs = 写真の 上に 置く 切り抜き ----
  function ovSign(spin) { return { n: 'sign', at: [730, 1200], w: 560, spin: spin, sh: 1 }; }   // 右寄り = ドリルの 腕が 画面を 横切らない
  var TG = {
    plate: { img: 't2', cx: 626, cy: 960, z: 1.42, g: 215, spots: [[515, 905], [745, 925], [625, 1050]], reg: [626, 960, 300, 212] },
    plate5: { img: 't2', cx: 626, cy: 960, z: 1.42, g: 215, spots: [[525, 930], [735, 985]], reg: [626, 960, 300, 212], strip: true },
    table: { img: 't2', cx: 400, cy: 1600, z: 1.25, g: 250, spots: [[260, 1480], [520, 1600], [300, 1760]], all: true },
    sleeve: { img: 't2', cx: 960, cy: 1800, z: 1.4, g: 185, spots: [[925, 1650], [1010, 1800], [1085, 1950]], reg: [1010, 1830, 250, 380] },
    leg: { img: 't4', cx: 400, cy: 1760, z: 1.55, g: 135, spots: [[484, 1772], [306, 1772], [395, 1885]], reg: [380, 1780, 300, 240] },
    ceil: { img: 'ceil', cx: 594, cy: 1056, z: 1, g: 250, spots: [[430, 1050], [700, 1150], [520, 1380]], all: true },
    apron: { img: 't4', cx: 822, cy: 1230, z: 1.5, g: 135, spots: [[770, 1110], [870, 1230], [790, 1370]], reg: [822, 1240, 190, 310] },
    sign: { img: 'p_roof', cx: 594, cy: 1200, z: 1, g: 165, spots: [[484, 1120], [976, 1120], [484, 1282], [976, 1282]], pivot: [730, 1200], ovs: function () { return [ovSign(true)]; } },
    ground: { img: 't7', cx: 360, cy: 1770, z: 1.7, g: 150, spots: [[250, 1745], [470, 1800]], all: true, paper: true },
    giant: { img: 't7', cx: 800, cy: 1790, z: 1.45, g: 120, spots: [[730, 1790], [880, 1750]], reg: [800, 1795, 300, 185], paper: true },
    paper: { img: 't7', cx: 304, cy: 1330, z: 1.9, g: 80, spots: [[272, 1270], [336, 1380]], reg: [304, 1330, 115, 150], paper: true },
    p_pillar: { img: 'p_pillar', cx: 594, cy: 1150, z: 1, g: 260, spots: [[610, 1180]], pivot: [600, 1150], ovs: function () { return [{ n: 'old', at: [585, 700] }, { n: 'old', at: [615, 1640] }]; } },
    p_window: { img: 'p_window', cx: 594, cy: 1000, z: 1, g: 230, spots: [[850, 1215]], pivot: [610, 930], ovs: function (R) { var c = R.ch[1];
      return [c === 'B' ? { n: 't2', src: [70, 1390, 520, 520], at: [610, 930], w: 720, ell: true, sh: 1 } : c === 'C' ? { n: 'r2c', at: [610, 980], w: 700, sh: 1 } : { n: 'rev_flip', src: [293, 20, 324, 324], at: [610, 930], w: 640, ell: true, sh: 1, shard: mosaicOn(R) }]; } },
    p_prop: { img: 'p_prop', cx: 594, cy: 1250, z: 1, g: 220, spots: [[800, 1010]], pivot: [640, 1900], ovs: function (R) { var c = R.ch[3];
      return [c === 'B' ? { n: 'swing', at: [640, 1010], w: 640, sh: 1 } : c === 'C' ? { n: 'r4c', at: [660, 1330], w: 640, sh: 1 } : { n: 'rev_stool', src: [272, 1195, 396, 690], at: [640, 1500], w: 470, sh: 1, poly: [[0.17, 0], [0.8, 0], [0.8, 0.12], [0.97, 0.2], [0.97, 1], [0, 1], [0, 0.2], [0.17, 0.12]] }]; } },
    p_roof: { img: 'p_roof', cx: 594, cy: 1200, z: 1, g: 210, spots: [[730, 1200]], pivot: [730, 1200], ovs: function () { return [ovSign(true)]; } }
  };
  var SCT = 0.34, GAPT = 32, J = { x: new Spring(900, 22, 0), y: new Spring(900, 22, 0), r: new Spring(700, 16, 0) }, GSH = null;
  function tgView(T, k) {                             // k = 0(写真 ぜんぶ)〜 1(相手に 寄った)
    T = T || { cx: BGI.cx, cy: BGI.h / 2, z: 1 }; var s = bgS() * lerp(1, T.z, k), cx = lerp(BGI.cx, T.cx, k), cy = lerp(BGI.h / 2, T.cy, k), ay = lerp(H / 2, H * 0.6, k);
    return { s: s, ox: clamp(540 - cx * s, W - BGI.w * s, 0), oy: clamp(ay - cy * s, H - BGI.h * s, 0) };
  }
  function vx(V, p) { return { x: V.ox + p[0] * V.s, y: V.oy + p[1] * V.s }; }
  function curV() { return tgView(TG[task.T], 1); }
  // 其の七 = 店が 少し 傾いている: 絵を 画面の 真ん中で 回して 少し 大きく(角が 欠けない)
  function camOn(c, a) { if (!a) return; c.translate(540, H / 2); c.rotate(a); c.scale(1.11, 1.11); c.translate(-540, -H / 2); }
  function camPt(x, y, a) { if (!a) return { x: x, y: y }; var dx = (x - 540) * 1.11, dy = (y - H / 2) * 1.11, co = Math.cos(a), sn = Math.sin(a); return { x: 540 + dx * co - dy * sn, y: H / 2 + dx * sn + dy * co }; }
  function camInv(x, y, a) { if (!a) return { x: x, y: y }; var dx = x - 540, dy = y - H / 2, co = Math.cos(-a), sn = Math.sin(-a); return { x: 540 + (dx * co - dy * sn) / 1.11, y: H / 2 + (dx * sn + dy * co) / 1.11 }; }
  // 餃子の 写真の 形(1 回だけ 測る): ネジが 入る点(胴の 下寄り)と、斜めに 進んで 餃子を 抜けるまでの 長さ
  function gyShape() {
    if (GSH) return GSH; var im = img.dumpling, w = im.width, h = im.height, cv = mk(w, h), cc = cv.getContext('2d'); cc.drawImage(im, 0, 0); var d = cc.getImageData(0, 0, w, h).data, memo = {};
    function a(x, y) { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 128; }
    function ex(x, y) { var k = 0; while (a(x - DRL_S.ax * k, y - DRL_S.ay * k) && k < 600) k += 2; return k; }
    return (GSH = { ent: function (f) { if (memo[f]) return memo[f]; var x = f * w, y = h - 1, top = 0; while (!a(x, top) && top < h) top++; for (; y > top + 30; y--) if (a(x, y) && ex(x, y) >= 120) break; return (memo[f] = { x: x - w / 2, y: y - h / 2, ex: ex(x, y) }); } });
  }
  function pcGeo(T, V, k, d) {
    var sp = T.spots[k % T.spots.length], P = vx(V, sp), gw = T.g * V.s, q = gw / img.dumpling.width, n = d.slots || d.screws.length, fr = n === 1 ? [0.5] : n === 2 ? [0.4, 0.68] : [0.3, 0.52, 0.74], S2 = gyShape();
    return { P: P, gw: gw, gh: gw * img.dumpling.height / img.dumpling.width, sc: fr.map(function (f) { var e = S2.ent(f); return { x: P.x + e.x * q, y: P.y + e.y * q, tg: e.ex * q + GAPT }; }) };
  }
  // 横から見た ネジ 1 本を 根元から 先まで(軸は 下向きで 描く。呼ぶ側が TH 回す)。(0, 0) = 餃子に 入る点、hgt = 頭の下が 浮いている 高さ、L = 軸の 長さ、y0〜y1 = 見せる 範囲(餃子の 中は 餃子の 写真が 隠す)
  function screwFull(c, hgt, L, rot, spin, y0, y1) {
    var S0 = img.screw, k = SCT, hw = SCR.w * k, hh = SCR.headH * k, top = -hgt, tip = Math.min(L, 62), end = top + L - tip, y = top;
    c.save(); c.beginPath(); c.rect(-90, y0, 180, y1 - y0); c.clip();
    while (y < end - 0.5) { var seg = Math.min(60, end - y); c.drawImage(S0, 0, 200, SCR.w, seg / k, -hw / 2, y, hw, seg + 0.6); y += seg; }
    c.drawImage(S0, 0, 661 - tip / k, SCR.w, tip / k, -hw / 2, end, hw, tip);
    if (spin > 0.05) for (var j = 0; j < 2; j++) { var bx = Math.sin(rot * 0.8 + j * 3.14) * 12; c.fillStyle = 'rgba(255,255,255,' + 0.3 * spin + ')'; c.fillRect(bx - 3, top, 6, L - 10); }
    if (y0 < top) { c.drawImage(S0, 0, 0, SCR.w, SCR.headH, -hw / 2, top - hh, hw, hh + 0.6);
      if (spin > 0.05) { c.fillStyle = 'rgba(206,210,214,' + 0.7 * spin + ')'; c.beginPath(); c.ellipse(0, top - hh + 10, 19, 7, 0, 0, 7); c.fill(); } }
    c.restore();
  }
  // 餃子 1 コ + その ネジ。順 = 影 → 相手の 穴と ネジの 下(餃子を 抜けて 相手に 刺さる所)→ 餃子 → ネジの 上と 頭
  function drawPc(c, T, V, pc, k, live, x, tn) {
    var d = pc.d, g = pcGeo(T, V, k, d), torn = d.result === 'torn', a = T.strip && d.result && !torn ? clamp((tn - pc.t - 250) / 520, 0, 1) : 0, i, im = torn ? img.dumpling_open : img.dumpling, n = d.screws.length;
    function each(fn) { for (i = 0; i < n; i++) { var s = d.screws[i], on = live && i === d.i && game.phase === 'drill', hg = on ? -x * PXU : hgtOf(s), v = vis[d.id] && vis[d.id][i], L = s.len * PXU + g.sc[i].tg - 20;
      c.save(); c.translate(g.sc[i].x, g.sc[i].y); c.rotate(TH + (s.grade === 'loose' && v ? v.tilt * 1.4 : 0)); fn(s, hg, L, on, v, g.sc[i].tg); c.restore(); } }
    if (a < 1) { var sg = c.createRadialGradient(0, 0, 4, 0, 0, g.gw * 0.56); sg.addColorStop(0, 'rgba(30,18,8,' + 0.62 * (1 - a) + ')'); sg.addColorStop(1, 'rgba(30,18,8,0)'); c.save(); c.translate(g.P.x - 10, g.P.y + g.gh * 0.42); c.scale(1, 0.3); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, g.gw * 0.56, 0, 7); c.fill(); c.restore(); }
    if (!torn) each(function (s, hg, L, on, v, tg) {
      if (on && L - hg > tg && !s.tipIn) { s.tipIn = 1; tipPuff = { x: g.sc[i].x - DRL_S.ax * tg, y: g.sc[i].y - DRL_S.ay * tg }; }
      if (L - hg > tg - 4) { c.save(); c.translate(0, tg); c.rotate(-TH); c.fillStyle = 'rgba(14,8,4,.72)'; c.beginPath(); c.ellipse(0, 0, 17, 8, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 1, 18, 9, 0, 0.2, 2.9); c.stroke(); c.restore(); }
      screwFull(c, hg, L, on ? drill.rot : (v ? v.rot : i * 1.3), on ? drill.rpm : 0, a > 0 ? -9999 : 0, tg); });
    if (a < 1) { c.save(); c.globalAlpha = 1 - a * a; c.translate(g.P.x + a * a * 520, g.P.y - Math.sin(a * 3.14) * 150 + g.gh / 2); if (live && !torn) c.scale(1 + (1 - sq.x) * 0.25, sq.x); c.rotate(a * 1.2); c.drawImage(im, -g.gw / 2, -g.gh, g.gw, g.gh); c.restore(); }
    if (!torn && a === 0) each(function (s, hg, L, on, v, tg) {
      if (hg <= 2) { var dg = c.createRadialGradient(0, 4, 4, 0, 4, 34); dg.addColorStop(0, 'rgba(70,50,26,.55)'); dg.addColorStop(1, 'rgba(84,62,34,0)'); c.fillStyle = dg; c.beginPath(); c.arc(0, 4, 34, 0, 7); c.fill(); }
      screwFull(c, hg, L, on ? drill.rot : (v ? v.rot : i * 1.3), on ? drill.rpm : 0, -9999, Math.max(0, -hg + 1)); });
    if (d.slots && task.gumT) { var gp = g.sc[n], ga = clamp((tn - task.gumT) / 160, 0, 1), gs = 150 * (1.5 - 0.5 * ga); c.drawImage(img.gum, gp.x - gs * 0.5, gp.y - gs * 0.62, gs, gs * img.gum.height / img.gum.width); }
  }
  // 写真の 上に 置く 切り抜き(其の六の 看板・其の七の 4 か所 = それまでに 留めた物)。ゆるんだ物(weak)は 傾いて 揺れ、締め直すと 戻る。崩れる(fall)と 落ちる
  function drawOvs(c, T, V, tn) {
    var os = T.ovs ? T.ovs(STORY.run, task) : [], fa = task.fallT ? clamp((tn - task.fallT) / 900, 0, 1) : 0, wk = task.weak ? (task.fixT ? Math.max(0, 1 - (tn - task.fixT) / 350) : 1) : 0;
    os.forEach(function (o, j) {
      var P = vx(V, o.at), rot = (o.spin ? (task.spinA || 0) : 0) + wk * (0.13 + Math.sin(tn / 420 + j) * 0.035) * (j % 2 ? -1 : 1) + fa * fa * (j % 2 ? -1.1 : 0.9);
      c.save(); c.translate(P.x + fa * fa * 160 * (j % 2 ? -1 : 1), P.y + wk * 26 + fa * fa * H * 0.75); c.rotate(rot);
      if (o.n === 'old') {                               // 其の一の ネジ餃子(柱に 留まっている)
        var gw = 230 * V.s, gh = gw * img.dumpling.height / img.dumpling.width; c.drawImage(img.dumpling, -gw / 2, -gh / 2, gw, gh);
        [-0.22, 0.04, 0.3].forEach(function (f) { c.save(); c.translate(f * gw, gh * 0.12); c.rotate(TH + (wk ? 0.3 * wk : 0)); screwFull(c, wk ? 44 * wk : -2, 80, 0, 0, -9999, 0.5); c.restore(); });
      } else {
        var im = img[o.n], s0 = o.src || [0, 0, im.width, im.height], w = o.w * V.s, h = w * s0[3] / s0[2];
        if (o.sh) { c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 26; c.shadowOffsetY = 12; }
        if (o.shard && !task.fixT) { c.shadowColor = 'transparent'; shards(c, im, s0, 0, -h / 2, w, 0.55, true); }
        else { if (o.poly) { c.beginPath(); o.poly.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](-w / 2 + q[0] * w, -h / 2 + q[1] * h); }); c.closePath(); c.clip(); }
          if (o.ell) { c.beginPath(); c.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); if (o.sh) { c.fillStyle = '#222'; c.fill(); c.shadowColor = 'transparent'; } c.clip(); } c.drawImage(im, s0[0], s0[1], s0[2], s0[3], -w / 2, -h / 2, w, h); }
        if (wk > 0.05) { c.shadowColor = 'transparent'; [[-0.3, -0.3], [0.32, 0.28]].forEach(function (q) { c.save(); c.translate(q[0] * w, q[1] * h); c.rotate(TH + 0.35); screwFull(c, 50 * wk, 110, 0, 0, -9999, 0.5); c.restore(); }); }
      }
      c.restore();
    });
  }
  // 割れた 皿 = 1 枚の 写真を 4 つに 切って ずらす(k = 0 で 元どおり)
  var SHARD = [[[0, 0], [0.55, 0], [0.42, 0.5], [0, 0.4]], [[0.55, 0], [1, 0], [1, 0.45], [0.42, 0.5]], [[0, 0.4], [0.42, 0.5], [0.5, 1], [0, 1]], [[0.42, 0.5], [1, 0.45], [1, 1], [0.5, 1]]];
  function shards(c, im, s0, cx, top, w, k, ell) {
    s0 = s0 || [0, 0, im.width, im.height]; var h = w * s0[3] / s0[2], x0 = cx - w / 2;
    SHARD.forEach(function (P, j) { var mx = 0, my = 0; P.forEach(function (q) { mx += q[0] / 4; my += q[1] / 4; });
      c.save(); c.translate((mx - 0.5) * 90 * k, (my - 0.5) * 80 * k); c.translate(x0 + mx * w, top + my * h); c.rotate((j % 2 ? 1 : -1) * 0.09 * k); c.translate(-(x0 + mx * w), -(top + my * h));
      c.beginPath(); P.forEach(function (q, i) { c[i ? 'lineTo' : 'moveTo'](x0 + q[0] * w, top + q[1] * h); }); c.closePath(); c.clip(); if (ell) { c.beginPath(); c.ellipse(cx, top + h / 2, w / 2, h / 2, 0, 0, 7); c.clip(); }
      c.drawImage(im, s0[0], s0[1], s0[2], s0[3], x0, top, w, h); c.restore(); });
  }
  // 立ち退きの 紙(写真は 白紙。字は ここで 書く)
  function paperText(c, V) {
    var P = vx(V, [304, 1326]), u = V.s; c.save(); c.translate(P.x, P.y); c.rotate(-0.012); c.globalCompositeOperation = 'multiply'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = 'rgba(30,24,20,.9)'; c.font = '900 ' + (JA ? 34 : 24) * u + 'px ' + FONT_UI; c.fillText(T('立ち退き', 'EVICTION'), 0, -70 * u); c.fillText(T('通知', 'NOTICE'), 0, -28 * u);
    c.fillStyle = 'rgba(30,24,20,.55)'; for (var i = 0; i < 4; i++) c.fillRect(-56 * u, (10 + i * 16) * u, (i === 3 ? 70 : 112) * u, 4 * u);
    c.strokeStyle = 'rgba(190,30,24,.85)'; c.lineWidth = 4 * u; c.beginPath(); c.arc(40 * u, 88 * u, 18 * u, 0, 7); c.stroke(); c.restore();
  }
  function drawPhoto(c, T, V, jx, jy) { var m = jx || jy ? 34 : 0; c.drawImage(img[T.img], V.ox - m + (jx || 0), V.oy - m + (jy || 0), BGI.w * V.s + m * 2, BGI.h * V.s + m * 2); }
  function drawParts(c, tn, dt) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i], a = (tn - p.t0) / p.life; if (a >= 1) { if (p.k === 'bit' && stains.length < 60 && !(task && task.view === 'tg')) stains.push({ x: p.x, y: p.y, r: p.r, col: p.col }); parts.splice(i, 1); continue; }
      if (p.k === 'flour') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; var rr2 = p.r * (1 + a * 1.6), g = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr2); g.addColorStop(0, 'rgba(255,253,246,' + 0.5 * (1 - a) + ')'); g.addColorStop(1, 'rgba(255,253,246,0)'); c.fillStyle = g; c.fillRect(p.x - rr2, p.y - rr2, rr2 * 2, rr2 * 2); }
      else { p.vy += 2400 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > p.fy && p.vy > 0) { p.y = p.fy; p.vx *= 0.8; p.vy = 0; } c.fillStyle = p.col; c.beginPath(); c.ellipse(p.x, p.y, p.r, p.r * 0.55, p.r * 1.7, 0, 7); c.fill(); c.fillStyle = 'rgba(60,30,10,.18)'; c.beginPath(); c.ellipse(p.x + 1, p.y + p.r * 0.2, p.r * 0.8, p.r * 0.3, p.r * 1.7, 0, 7); c.fill(); }
    }
  }
  // ---- 相手に 留める 絵(task.view = tg)。drawBench の 代わり ----
  function drawTarget(tn, dt) {
    var c = fx, Tg = TG[task.T], V = curV(), d = game.cur, i, tg = tn - T0 - (fake != null ? 0 : 24);
    var drilling = st === 'PLAY' && game.phase === 'drill', x = drilling ? game.depth(tg) : 0, gear = game.gear(), fe = drilling && game.feinting(tg);
    var loadK = drilling ? (fe ? 0.9 : clamp(x / 0.03, 0, 1)) : 0, rpmT = drilling ? clamp((tg - game.t0) / K.SPIN_MS, 0, 1) : 0;
    drill.rpm = rpmT > drill.rpm ? rpmT : Math.max(rpmT, drill.rpm - dt / 0.16);
    drill.rot += dt * drill.rpm * 46 * (drilling ? game.g0 : gear) * (1 - 0.55 * loadK);
    drillSound(drill.rpm, loadK, drilling ? game.g0 : gear);
    if (drilling) {
      if (x >= 0 && !contactSeen) { contactSeen = true; var p0 = scrXY(d, d.i); puff(p0.x, p0.y, 4, 110); }
      if (fe && !task.feSeen) { task.feSeen = 1; hintEl.firstChild.textContent = T('まだ。木が 止めただけ', 'Not yet. That was just the wood.'); hintEl.classList.add('on'); }
      if (tn - hapT > (x >= 0 || fe ? 60 : 110)) { hapT = tn; haptic(x >= 0 || fe ? 'load' : 'spin'); }
      sq.t = 1 - clamp(x, 0, 0.2) * 0.5;
    } else sq.t = 1;
    sq.step(dt); J.x.step(dt); J.y.step(dt); J.r.step(dt);
    if (task.spin) { task.spinA = (task.spinA || 0) + dt * task.spin; if (task.fixT) task.spin = Math.max(0, task.spin - dt * 9); }
    var jx = J.x.x, jy = J.y.x, pv = Tg.pivot ? vx(V, Tg.pivot) : Tg.reg ? vx(V, Tg.reg) : { x: 540, y: H * 0.6 };
    c.save(); camOn(c, task.tilt);
    if (Tg.all) drawPhoto(c, Tg, V, jx, jy); else drawPhoto(c, Tg, V);
    if (Tg.paper) { c.save(); if (Tg.all) c.translate(jx, jy); paperText(c, V); c.restore(); }
    c.save(); c.translate(jx, jy); c.translate(pv.x, pv.y); c.rotate(J.r.x); c.translate(-pv.x, -pv.y);
    if (Tg.reg) { c.save(); c.beginPath(); c.ellipse(pv.x, pv.y, Tg.reg[2] * V.s, Tg.reg[3] * V.s, 0, 0, 7); c.clip(); drawPhoto(c, Tg, V); if (Tg.paper) paperText(c, V); c.restore(); }
    drawOvs(c, Tg, V, tn);
    var spun = Tg.pivot && task.spinA && task.T === 'sign', fa = task.fallT ? clamp((tn - task.fallT) / 900, 0, 1) : 0;
    c.save(); if (spun) { c.translate(pv.x, pv.y); c.rotate(task.spinA); c.translate(-pv.x, -pv.y); } if (fa) { c.translate(fa * fa * 120, fa * fa * H * 0.75); }
    for (i = 0; i < pcs.length; i++) drawPc(c, Tg, V, pcs[i], i, false, 0, tn);
    var live = d && d.result == null; if (live) drawPc(c, Tg, V, { d: d, t: tn }, pcs.length, true, x, tn);
    c.restore(); c.restore(); c.restore();
    // ドリル(右上から。ビットの先 = ネジの 頭)
    var hx = 800, hy = H * 0.34;
    if (live) { var g = pcGeo(Tg, V, pcs.length, d), cur = Math.min(d.i, d.screws.length - 1), hg = drilling ? -x * PXU : hgtOf(d.screws[cur]), hh2 = hg + SCR.headH * SCT + 3, q = camPt(g.sc[cur].x + jx + DRL_S.ax * hh2, g.sc[cur].y + jy + DRL_S.ay * hh2, task.tilt); hx = q.x; hy = q.y; }
    drill.lift.t = drilling ? 0 : 60; drill.lift.step(dt); drill.x.t = hx; drill.y.t = hy; drill.x.step(dt); drill.y.step(dt); if (drilling) { drill.x.x = hx; drill.y.x = hy; }
    var wx = drill.rpm * (Math.sin(tn / 9) * 1.6 + Math.sin(tn / 3.7) * 0.9) * (1 + loadK), wy = drill.rpm * Math.sin(tn / 5.3) * 1.2 * (1 + loadK * 1.5), lf = Math.max(0, drill.lift.x);
    if (!task.fallT) drawDrillSide(c, drill.x.x + wx + DRL_S.ax * lf, drill.y.x + wy + DRL_S.ay * lf);
    if (tipPuff) { var tq = camPt(tipPuff.x + jx, tipPuff.y + jy, task.tilt); puff(tq.x, tq.y, 5, 130); haptic('ok'); tipPuff = null; }   // ネジの 先が 相手に 入った
    drawParts(c, tn, dt); drawPops(c, tn);
    if (st === 'PLAY') drawHud(c, tn);
  }
  var tipPuff = null;
  function drawPlay(tn, dt) { if (task && task.view === 'tg') drawTarget(tn, dt); else drawBench(tn, dt); }
  // ---- 3 択 = 画面に 並んだ 相手を じかに タップ(選ぶ = 狙う)。選ぶと その相手へ 寄っていく ----
  function startChoice(s, tn) { var D = STG[S].choice; choice = { D: D, t0: tn, pick: null, pt: 0 }; task = null; st = 'CHOICE'; hintEl.firstChild.textContent = T(D.ask[0], D.ask[1]); hintEl.classList.add('on'); bossEl.classList.remove('on'); if (PICK[S]) choose(PICK[S], tn + 350); }
  function choose(k, at) { if (st !== 'CHOICE' || !choice || choice.pick || !choice.D.opts[k]) return; choice.pick = k; choice.pt = at || now(); STORY.run.ch[S] = k; play('click'); haptic('ui'); hintEl.classList.remove('on'); }
  function zoneScr(k) { var z = choice.D.opts[k].zone, V = tgView(null, 0), p = camPt(V.ox + z[0] * V.s, V.oy + z[1] * V.s, choice.D.tilt); return { x: p.x, y: p.y, rx: z[2] * V.s, ry: z[3] * V.s }; }
  function choiceTap(p) {
    if (!choice || choice.pick) return; var best = null, bd = 1.2;
    ['A', 'B', 'C'].forEach(function (k) { var z = zoneScr(k), d = Math.hypot((p.x - z.x) / z.rx, (p.y - z.y) / z.ry); if (d < bd) { bd = d; best = k; } }); if (best) choose(best);
  }
  function drawChoice(tn) {
    var c = fx, D = choice.D, pk = choice.pick, O = pk ? D.opts[pk] : null, k = pk ? clamp((tn - choice.pt) / 650, 0, 1) : 0, e = RM ? (k > 0.5 ? 1 : 0) : k * k * (3 - 2 * k), V = tgView(O ? (O.zv || TG[O.T]) : null, e);
    c.save(); camOn(c, D.tilt); c.drawImage(img[D.img], V.ox, V.oy, BGI.w * V.s, BGI.h * V.s); if (D.img === 't7') paperText(c, V); c.restore();
    if (pk && tn < choice.pt) return;
    ['A', 'B', 'C'].forEach(function (id, j) {
      if (pk && pk !== id) return; var z = zoneScr(id), o = D.opts[id], pu = RM ? 0 : Math.sin(tn / 260 + j * 2.1) * 0.5 + 0.5, al = pk ? 1 - e : 1; if (al <= 0) return;
      c.save(); c.globalAlpha = al; c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,' + (0.55 + 0.4 * pu) + ')'; c.setLineDash([26, 18]); c.lineDashOffset = -tn / 40; c.beginPath(); c.ellipse(z.x, z.y, z.rx + pu * 8, z.ry + pu * 8, 0, 0, 7); c.stroke(); c.setLineDash([]);
      c.font = '900 46px ' + FONT_UI; c.textAlign = 'center'; c.textBaseline = 'middle'; var tx = T(o.name[0], o.name[1]), tw = c.measureText(tx).width + 56, lx = clamp(z.x, tw / 2 + 20, W - tw / 2 - 20), ly = clamp(z.y - z.ry - 52, 150, H - 420);
      c.fillStyle = RED; rr(c, lx - tw / 2, ly - 38, tw, 76, 10); c.fill(); c.fillStyle = '#fff'; c.fillText(tx, lx, ly + 2); c.restore();
    });
  }
  // ---- 場面を 進める ----
  function startScene(tn) { sceneRes = { l: false, t: false }; sceneGags = []; choice = null; task = null; pcs = []; steps = STG[S].steps(STORY.run).slice(); si = -1; nextStep(tn); }
  function nextStep(tn) {
    for (;;) {
      si++; var s = steps[si]; if (!s) return startReveal(tn);
      if (typeof s === 'function') { var r = s(STORY.run); steps.splice.apply(steps, [si, 1].concat(r ? [].concat(r) : [])); si--; continue; }
      if (s.k === 'beat') return startBeat(s, tn);
      if (s.k === 'choice') return startChoice(s, tn);
      return startTask(s, tn);
    }
  }
  function startTask(s, tn) {
    task = s; choice = null; pcs = []; T0 = tn; parts = []; pops = []; leaving = []; stains = []; tray = []; gagQ = null; contactSeen = false;
    SET_MODE_STAGE = s.view === 'tg' ? 'side' : null; setMode();
    game = new G.Game(seed + si * 7, JSON.parse(JSON.stringify(s.cfg))); vis = {}; vis[0] = { inT: tn - 1000 };
    drill.away = 0; drill.gearK.t = 0; drill.gearK.x = 0; drill.rpm = 0; sq.t = 1; sq.x = 1; handA.x = 0; handA.v = 0; J.x.x = J.y.x = J.r.x = 0; J.x.v = J.y.v = J.r.v = 0;
    if (s.view === 'tg') { drill.x.x = 1300; drill.y.x = H * 0.2; }
    st = 'PLAY'; menuHung = false; if (game.gear() > 1) { drill.gearK.t = 1; if (!s.n || s.n === 1) { hiFlash = tn + 300; play('gear'); } }
    var hw = s.how || (s.n > 1 ? null : MAT[s.mat].how); if (hw) { hintEl.firstChild.textContent = T(hw[0], hw[1]); hintEl.classList.add('on'); } else hintEl.classList.remove('on');
    if (s.say) { say(T(s.say[0], s.say[1]), 2400); play('boss'); }
    drawBg(); nativeScreen('play');
  }
  function taskDone(tn) {
    var o = { l: game.opened > 0, t: game.tears > 0 }; sceneRes.l = sceneRes.l || o.l; sceneRes.t = sceneRes.t || o.t;
    if (task.after) { var ins = task.after(STORY.run, o); if (ins) steps.splice.apply(steps, [si + 1, 0].concat(ins)); }
    nextStep(tn);
  }
  // ---- 新しい 事件・前ふり(GAGX)。写真を 組んで 動かす ----
  function pic(c, name, z, fy) { fullBg(c, name, z || 1, 540, fy == null ? H * 0.4 : fy); }
  function tiltPlate(c, a, open, u, tn) {            // 其の二の はじめ: 客が 皿を 傾ける。餃子が すべる(open = 餡だけ 落ちる)
    var V = tgView(null, 0), P = vx(V, [626, 960]), rx = 300 * V.s, ry = 212 * V.s, i;
    c.drawImage(img.t2, V.ox, V.oy, BGI.w * V.s, BGI.h * V.s);
    c.save(); c.beginPath(); c.ellipse(P.x, P.y + 14 * V.s, rx + 16 * V.s, ry + 22 * V.s, 0, 0, 7); c.clip(); c.drawImage(img.t2, 93, 1513, 414, 414, P.x - rx * 1.2, P.y - rx * 1.2, rx * 2.4, rx * 2.4); c.restore();   // 元の 皿の 所 = 机の 赤(写真の 空いた所)
    c.save(); c.translate(P.x, P.y); c.rotate(-0.3 * a); c.scale(1, 1 - 0.3 * a); c.translate(0, -70 * a);
    c.save(); c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.clip(); c.drawImage(img.t2, V.ox - P.x, V.oy - P.y, BGI.w * V.s, BGI.h * V.s); c.restore();
    for (i = 0; i < 3; i++) { var sl = open ? a * 30 : a * a * (330 + i * 40), gw = 190 * V.s, im = open && a > 0.55 ? img.dumpling_open : img.dumpling, gh = gw * im.height / im.width;
      c.save(); c.translate((i - 1) * 150 * V.s - sl, (i === 1 ? 50 : -30) * V.s + sl * 0.2); c.rotate(open ? 0 : -a * (0.5 + i * 0.3)); c.drawImage(im, -gw / 2, -gh / 2, gw, gh);
      if (!open || a < 0.55) [-0.2, 0.05, 0.3].forEach(function (f) { c.drawImage(img.head, f * gw - 14, -gh * 0.42 + Math.abs(f - 0.05) * 60 - 14 - (open ? 12 : 0), 28, 28); });
      c.restore(); }
    c.restore();
    if (open && a > 0.55) for (i = 0; i < 9; i++) { var b = clamp((u - 900 - i * 60) / 500, 0, 1); if (b <= 0) continue; c.fillStyle = porkPat(c); c.beginPath(); c.ellipse(P.x - 200 * V.s - b * 160 + (i % 3) * 70, P.y + 60 * V.s + b * b * 330 * V.s + (i % 2) * 46, 46, 34, i, 0, 7); c.fill(); }
  }
  var GAGX = {
    tilt: function (c, g, u, tn) {
      var a = RM ? 1 : clamp((u - 350) / 700, 0, 1); a = a * a * (3 - 2 * a); tiltPlate(c, a, false, u, tn);
      if (u > 350 && !g.hit) { g.hit = 1; play('slide'); haptic('plate'); } onoma(c, T('ザザー', 'SLIDE'), 300, H * 0.26, 130, -0.12, g.t0 + 600, tn);
      if (u > 1150 && !g.said) { g.said = 1; play('plop'); lowSay(T('客「……落ちた」', 'Customer: "...They fell off."'), 1600); }
    },
    an: function (c, g, u, tn) {
      var a = RM ? 1 : clamp((u - 350) / 700, 0, 1); a = a * a * (3 - 2 * a); tiltPlate(c, a, true, u, tn);
      if (u > 350 && !g.hit) { g.hit = 1; play('slide'); haptic('plate'); } if (u > 950 && g.hit < 2) { g.hit = 2; play('splat'); haptic('plop'); }
      onoma(c, T('ボトッ', 'PLOP'), 300, H * 0.26, 130, -0.12, g.t0 + 950, tn);
      if (u > 1500 && !g.said) { g.said = 1; lowSay(T('客「……皮定食」', 'Customer: "...The skins-only set."'), 2400); }
    },
    platego: function (c, g, u, tn) {
      pic(c, 'shop', 1.1, 0); dim(c, 0.2); var a = clamp((u - 900) / 1300, 0, 1), bob = Math.abs(Math.sin(u / 130)) * (a > 0 ? 26 : 0);
      cutAt(c, 'r2c', 540 + a * a * 1150, H * 0.12 - bob, 980);
      if (a > 0 && Math.floor(u / 260) !== g.stp) { g.stp = Math.floor(u / 260); play('plate'); } onoma(c, T('スタスタ', 'TAP TAP'), 280, H * 0.2, 120, -0.1, g.t0 + 1000, tn);
      if (u > 1500 && !g.said) { g.said = 1; lowSay(T('大将「皿代や」', 'Chef: "That\'s a plate on your bill."'), 2400); }
    },
    swing: function (c, g, u, tn) {
      pic(c, 'bg_stool', 1.1, H * 0.5); dim(c, 0.5); var im = img.swing, w = 700, h = im.height * w / im.width, an = RM ? 0.05 : Math.sin(u / 520) * 0.2;
      if (!RM && Math.floor((u + 810) / 1634) !== g.sw) { g.sw = Math.floor((u + 810) / 1634); play('slide'); }
      c.save(); c.translate(540, -60); c.rotate(an); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 30; c.shadowOffsetY = 20; c.drawImage(im, -w / 2, 0, w, h); c.restore();
      onoma(c, T('キイ…キイ…', 'CREAK…'), 800, H * 0.2, 96, 0.1, g.t0 + 300, tn, '#fff3d6');
      if (u > 500 && g.said < 1) { g.said = 1; lowSay(T('大将「……空いとったから」', 'Chef: "...It was free."'), 1500); }
      if (u > 2100 && g.said < 2) { g.said = 2; lowSay(T('大将「……揺れながら 聞け」', 'Chef: "...Take the order while I swing."'), 2400); }
    },
    chair: function (c, g, u, tn) {
      var ch = STORY.run.ch[3], n = ch === 'B' ? 'r4b' : ch === 'C' ? 'r4c' : 'rev_stool', im = img[n], w = ch === 'B' ? 620 : 700, h = im.height * w / im.width, a = clamp((u - 700) / 420, 0, 1), s1 = a >= 1 ? shk(tn, g.t0 + 1120, 26, 380) : { x: 0, y: 0 }, i;
      c.save(); c.translate(s1.x, s1.y); pic(c, ch === 'B' ? 't4' : 'bg_stool', 1.05, H * 0.5); dim(c, 0.4);
      var top = ch === 'B' ? -60 : H * 0.94 - h, drop = a * a * (ch === 'B' ? H * 0.34 : 150);
      c.save(); c.translate(540, top + h + drop); c.rotate(a * a * (ch === 'B' ? 0.1 : 0.3)); c.drawImage(im, -w / 2, -h, w, h); c.restore();
      if (a >= 1) for (i = 0; i < 7; i++) { var b = (u - 1120) / 700, an = -0.4 - i * 0.39; spinGyoza(c, 540 + Math.cos(an) * b * 520, H * 0.8 + Math.sin(an) * b * 620 + b * b * 700, 150, b * 9 + i, 0.6); }
      c.restore();
      if (a >= 1 && !g.hit) { g.hit = 1; play('bonk'); play('tear'); haptic('bad'); for (i = 0; i < 16; i++) puff(540 + (i - 8) * 50, H * 0.86, 1, 240); }
      drawParts(c, tn, 0.016); onoma(c, T('ガシャーン', 'CRASH!'), 540, H * 0.22, 150, -0.08, g.t0 + 1120, tn);
      if (u > 1600 && !g.said) { g.said = 1; lowSay(T('大将「……其の四の 椅子や」', 'Chef: "...That\'s the stool from Part 4."'), 2400); }
    },
    mosaic: function (c, g, u, tn) {
      var a = clamp((u - 600) / 240, 0, 1), b = clamp((u - 1500) / 500, 0, 1), k = a * (1 - 0.72 * b * b * (3 - 2 * b)), s1 = a > 0 ? shk(tn, g.t0 + 600, 18, 320) : { x: 0, y: 0 }, im = img.rev_screws, w = 900, top = H * 0.36;
      c.save(); c.translate(s1.x, s1.y); pic(c, 'shop', 1.2, H * 0.5); dim(c, 0.3); shards(c, im, null, 540, top, w, k); c.restore();
      if (a > 0 && !g.hit) { g.hit = 1; play('tear'); play('plate'); haptic('tear'); }
      if (b >= 1) [[0.42, 0.5], [0.5, 0.2], [0.2, 0.45], [0.72, 0.47], [0.47, 0.8]].forEach(function (q, j) { var gw = 150, gh = gw * img.dumpling.height / img.dumpling.width, x = 540 - w / 2 + q[0] * w, y = top + q[1] * w * im.height / im.width; c.save(); c.translate(x, y); c.rotate(j * 1.3); c.drawImage(img.dumpling, -gw / 2, -gh / 2, gw, gh); c.drawImage(img.head, -34, -8, 26, 26); c.drawImage(img.head, 10, -8, 26, 26); c.restore(); });
      if (b >= 1 && g.hit < 2) { g.hit = 2; play('perfect'); haptic('perfect'); }
      onoma(c, T('パリーン', 'CRACK!'), 540, H * 0.24, 150, -0.08, g.t0 + 600, tn);
      if (u > 2050 && !g.said) { g.said = 1; lowSay(T('大将「……モザイクや」', 'Chef: "...It\'s a mosaic now."'), 2400); }
    },
    ceiling: function (c, g, u, tn, dt) {
      if (u < 520) { drawPlay(tn, dt); var a = u / 520; c.save(); c.translate(g.gx, g.gy - 60 - a * a * (g.gy + 300)); c.drawImage(img.screw, -34, -100, 68, 204); c.restore(); onoma(c, T('ズドン!', 'BLAM!'), 540, H * 0.3, 140, -0.1, g.t0 + 40, tn); if (!g.hit) { g.hit = 1; play('tear'); haptic('tear'); } return; }
      var s1 = shk(tn, g.t0 + 520, 22, 340), hx = 600, hy = H * 0.4, b = clamp((u - 1750) / 520, 0, 1), i;
      c.save(); c.translate(s1.x, s1.y); pic(c, 'ceil', 1.2, H * 0.4); c.fillStyle = 'rgba(255,214,160,.16)'; c.fillRect(-40, -40, W + 80, H + 80); c.fillStyle = 'rgba(8,5,3,.92)'; c.beginPath(); c.ellipse(hx, hy, 30, 23, 0, 0, 7); c.fill();
      for (i = 0; i < 5; i++) { c.strokeStyle = 'rgba(8,5,3,.8)'; c.lineWidth = 4; c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + Math.cos(i * 1.3 + 0.4) * (60 + i * 14), hy + Math.sin(i * 1.3 + 0.4) * (50 + i * 9)); c.stroke(); }
      c.restore();
      if (g.hit < 2) { g.hit = 2; play('bonk'); for (i = 0; i < 12; i++) puff(hx + (i - 6) * 14, hy + 20, 1, 160); }
      if (u < 1750) { var w = Math.sin(clamp((u - 520) / 220, 0, 1) * Math.PI) * 18; c.save(); c.translate(hx, hy); c.rotate(Math.PI + 0.12); c.drawImage(img.screw, 0, 0, SCR.w, 330, -66, -180 - w, 132, 198); c.restore(); }
      else { var sc = 1 + b * 2.2; c.save(); c.translate(hx - b * 40, hy + b * b * H * 0.7); c.rotate(Math.PI + 0.12 + b * 2.5); c.scale(sc, sc); c.drawImage(img.screw, -44, -260, 88, 264); c.restore(); if (b >= 1 && g.hit < 3) { g.hit = 3; play('kaan'); haptic('bad'); } }
      drawParts(c, tn, dt || 0.016); onoma(c, T('ミシッ', 'CRACK'), 300, H * 0.26, 120, -0.1, g.t0 + 560, tn);
      if (u > 1250 && !g.said) { g.said = 1; lowSay(T('上の階の声「返すで」', 'Voice upstairs: "Here. Yours."'), 2200); }
    },
    kekkai: function (c, g, u, tn, dt) {
      if (u < 480) { drawPlay(tn, dt); var a = u / 480; for (var i = 0; i < 8; i++) { var an = i * 0.785 + a * 2; spinGyoza(c, g.gx + Math.cos(an) * a * 520, g.gy + Math.sin(an) * a * 520, 170, an * 3, 0.5); } if (!g.hit) { g.hit = 1; play('tear'); haptic('tear'); } return; }
      var z = RM ? 1.05 : lerp(1.3, 1.05, ease((u - 480) / 900)), s1 = shk(tn, g.t0 + 480, 16, 300); c.save(); c.translate(s1.x, s1.y); pic(c, 'kekkai', z, H * 0.45); c.restore();
      if (g.hit < 2) { g.hit = 2; play('gong'); }
      onoma(c, T('ビーン', 'TWANG'), 540, H * 0.2, 150, -0.06, g.t0 + 520, tn);
      if (u > 1200 && !g.said) { g.said = 1; lowSay(T('大将「……結界や」', 'Chef: "...A sacred barrier."'), 2400); }
    },
    signspin: function (c, g, u, tn, dt) {
      task.spin = RM ? 0.6 : Math.min(7, u / 180); drawTarget(tn, dt); if (!g.hit) { g.hit = 1; play('prop'); }
      onoma(c, T('クルクル', 'WHIRR'), 540, H * 0.3, 140, -0.08, g.t0 + 300, tn);
      if (u > 1100 && !g.said) { g.said = 1; lowSay(T('大将「……電気代 浮くな」', 'Chef: "...That\'ll save on electricity."'), 2400); }
    },
    gum: function (c, g, u, tn, dt) {
      drawTarget(tn, dt); var a = ease((u - 200) / 380), cr = cutAt(c, 'chef', 250, lerp(H + 40, H - 760, a), 620);
      if (u > 1100 && !task.gumT) { task.gumT = tn; play('splat'); haptic('plop'); J.y.v += 500; }
      onoma(c, T('ペタ', 'SPLAT'), 540, H * 0.3, 150, -0.1, g.t0 + 1100, tn, '#bfe6c2');
      if (u > 500 && g.said < 1) { g.said = 1; lowSay(T('大将「ネジが 足りん。……ガムや」', 'Chef: "We\'re out of screws. ...Gum."'), 1300); }
      if (u > 1750 && g.said < 2) { g.said = 2; lowSay(T('大将「……今回だけや」', 'Chef: "...Just this once."'), 2400); }
    },
    notice: function (c, g, u, tn) {
      var a = clamp((u - 1250) / 700, 0, 1), an = (RM ? a : a * a * (3 - 2 * a)) * 0.045, s1 = u > 1250 && u < 2100 ? { x: Math.sin(tn / 19) * 7, y: Math.cos(tn / 23) * 5 } : { x: 0, y: 0 }, V = tgView(null, 0), pa = clamp((u - 350) / 160, 0, 1);
      c.save(); c.translate(s1.x, s1.y); camOnA(c, an); c.drawImage(img.bg_front, V.ox, V.oy, BGI.w * V.s, BGI.h * V.s);
      if (pa > 0) { var P = vx(V, [304, 1330]), k = lerp(2.2, 1, pa); c.save(); c.translate(P.x, P.y); c.scale(k, k); c.translate(-P.x, -P.y); c.globalAlpha = pa; c.drawImage(img.t7, 190, 1180, 230, 300, V.ox + 190 * V.s, V.oy + 1180 * V.s, 230 * V.s, 300 * V.s); paperText(c, V); c.restore(); }
      c.restore();
      if (pa >= 1 && !g.hit) { g.hit = 1; play('splat'); haptic('plate'); } if (u > 1250 && g.hit < 2) { g.hit = 2; play('gong'); haptic('bad'); }
      onoma(c, T('ペタッ', 'SLAP'), 620, H * 0.52, 120, 0.08, g.t0 + 510, tn, '#fff3d6'); onoma(c, T('ゴゴゴ…', 'RUMBLE…'), 540, H * 0.2, 140, -0.06, g.t0 + 1300, tn);
      if (u > 2000 && !g.said) { g.said = 1; lowSay(T('大将「……傾いた。4 か所 締め直せ」', 'Chef: "...It\'s leaning. Re-tighten four spots."'), 2400); }
    },
    collapse: function (c, g, u, tn, dt) {
      if (!task.fallT) { task.fallT = tn; play('tear'); haptic('bad'); } var s1 = shk(tn, g.t0, 22, 700); c.save(); c.translate(s1.x, s1.y); drawTarget(tn, dt); c.restore();
      if (u > 650 && !g.hit) { g.hit = 1; play('bonk'); haptic('tear'); for (var i = 0; i < 14; i++) puff(200 + i * 50, H * 0.9, 1, 260); }
      onoma(c, T('ガラガラ', 'CRUMBLE'), 540, H * 0.3, 150, -0.08, g.t0 + 200, tn);
      if (u > 900 && !g.said) { g.said = 1; lowSay(T('大将「……' + PTN[task.pt][0] + 'が 落ちた。次や」', 'Chef: "...There goes the ' + PTN[task.pt][1].toLowerCase() + '. Next."'), 1800); }
    }
  };
  function camOnA(c, a) { if (!a) return; c.translate(540, H / 2); c.rotate(a); var k = 1 + 0.11 * a / 0.045; c.scale(k, k); c.translate(-540, -H / 2); }
  // ---- できた物(場面の 終わり)。写真 + 一言 + この場面の 事件 ----
  function startReveal(tn) {
    var R = STORY.run, D = STG[S]; R.res[S] = { l: sceneRes.l, t: sceneRes.t }; R.res.length = S + 1; for (var k in R.ch) if (+k > S) delete R.ch[k];
    st = 'REVEAL'; rv = { t0: tn, shown: false, r: D.rev(R, sceneRes) }; drillSound(0, 0, 1); hintEl.classList.remove('on'); bossEl.classList.remove('on');
    play('gong'); play('clear'); haptic('clear'); STORY.made[S] = true; if (S + 1 > STORY.at) STORY.at = Math.min(S + 1, STG.length - 1);
    if (S === STG.length - 1) { STORY.fin = true; STORY.ends[rv.r.end] = (STORY.ends[rv.r.end] || 0) + 1; } saveStory();
  }
  function revBox(c) { c.fillStyle = '#1a0c07'; c.fillRect(0, 0, W, H); }
  function drawReveal(tn) {
    var c = fx, r = rv.r, u = tn - rv.t0, z = RM ? 1 : lerp(1.07, 1, ease(u / 650)) + u * 0.000008, p = r.pic, im, w, h;
    c.clearRect(0, 0, W, H); revBox(c);
    c.save(); c.translate(540, H * 0.35); c.scale(z, z); c.translate(-540, -H * 0.35);
    if (p === 'tray') {                                 // ゆるい 餃子も 頭を 浮かせたまま 皿に(伏線)
      fullBg(c, 'kitchen', 1, 0, 0, -H * 0.2); var all = tray.filter(function (t) { return t.d; }), P = plateC();
      all.forEach(function (t, j) { var x = P.x + Math.cos(j * 2.3) * (j ? 150 : 0), y = P.y - H * 0.2 + Math.sin(j * 2.3) * (j ? 90 : 0) - 40; c.save(); c.translate(x, y); c.rotate(Math.sin(j * 7.3) * 0.2); c.drawImage(t.cv, -190, -126, 380, 252); c.restore(); });
      cutAt(c, 'chef', 900, H * 0.06, 560);
    } else if (p === 'flip') { fullBg(c, 'shop', 1.1, 540, 0); cutAt(c, 'rev_flip', 540, H * 0.07, 980); }
    else if (p === 'r2b') { fullBg(c, 'shop', 1.1, 540, 0); dim(c, 0.15); cutAt(c, 'r2b', 540, H * 0.005, 800); }
    else if (p === 'r2c') { fullBg(c, 'shop', 1.1, 540, 0); cutAt(c, 'r2c', 540, H * 0.1, 1040); }
    else if (p === 'hedgehog') { fullBg(c, 'kitchen', 1, 0, 0, -H * 0.2); cutAt(c, 'rev_hedgehog', 540, H * 0.3, 980); cutAt(c, 'chef', 960, H * 0.02, 440); }
    else if (p === 'stool' || p === 'r4c') { fullBg(c, 'bg_stool', 1, 0, 0); dim(c, 0.35); var sh2 = c.createRadialGradient(540, H * 0.73, 10, 540, H * 0.73, 330); sh2.addColorStop(0, 'rgba(0,0,0,.55)'); sh2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh2; c.fillRect(200, H * 0.64, 680, 200); cutAt(c, p === 'stool' ? 'rev_stool' : 'r4c', 540, p === 'stool' ? H * 0.03 : H * 0.05, p === 'stool' ? 700 : 760); }
    else if (p === 'r4b') { fullBg(c, 't4', 1, 0, 0); dim(c, 0.3); im = img.r4b; w = 600; h = im.height * w / im.width; c.save(); c.translate(360, -50); c.rotate(RM ? 0.04 : Math.sin(u / 560) * 0.13); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 30; c.shadowOffsetY = 18; c.drawImage(im, -w / 2, 0, w, h); c.restore(); }
    else if (p === 'screws') { fullBg(c, 'shop', 1.1, 540, 0); cutAt(c, 'cust', 640, H * 0.1, 860); if (r.mosaic) shards(c, img.rev_screws, null, 430, H * 0.43, 700, 0.3); else cutAt(c, 'rev_screws', 430, H * 0.43, 700); }
    else if (p === 'sign') {
      var V = tgView(TG.sign, 1), C0 = vx(V, [594, 1200]), sw = 860 * V.s, shh = img.sign.height * sw / img.sign.width; c.save(); c.translate(0, -H * 0.2); drawPhoto(c, TG.sign, V); c.restore();
      c.save(); c.translate(C0.x, C0.y - H * 0.2); c.rotate(r.spin ? (RM ? 0.5 : u / 240) : -0.02); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 24; c.shadowOffsetY = 14; c.drawImage(img.sign, -sw / 2, -shh / 2, sw, shh); c.shadowColor = 'transparent';
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q, j) { var i2 = img.dumpling, w2 = 230, h2 = i2.height * w2 / i2.width; c.save(); c.translate(q[0] * (sw / 2 - 30), q[1] * (shh / 2 - 6)); c.rotate(q[0] * q[1] * 0.5 + j * 0.2); c.drawImage(i2, -w2 / 2, -h2 / 2, w2, h2);
        for (var k2 = -1; k2 <= 1; k2 += 2) c.drawImage(img.head, k2 * 42 - 18, -h2 * 0.1 - 18, 36, 36); c.restore(); });
      c.restore(); cutAt(c, 'chef', 800, H * 0.5, 600);
    } else if (p === 'r7a' || p === 'r7b' || p === 'r7c') { if (p === 'r7a') { c.save(); c.translate(0, -H * 0.2); fullBg(c, p, 1.25, 540, H * 0.9); c.restore(); } else fullBg(c, p, 1, 0, 0); cutAt(c, 'chef', 880, H * 0.5, 380); }
    c.restore();
    var fl = 1 - u / 180; if (fl > 0 && !RM) { c.fillStyle = 'rgba(255,252,240,' + fl + ')'; c.fillRect(0, 0, W, H); }
  }
  function sayLine(L) { return T(L[0][0] + '「' + L[1] + '」', L[0][1] + ': "' + L[2] + '"'); }
  function showReveal() {
    rv.shown = true; st = 'REVEAL'; nativeScreen('result'); bgmLayer(0);
    var D = STG[S], r = rv.r, big = $('r-big');
    $('r-head').textContent = T(D.no[0] + '「' + D.dish[0] + '」', D.no[1] + ': ' + D.dish[1]); $('r-dish').textContent = T(r.made[0], r.made[1]); big.textContent = ''; big.className = ''; $('r-label').textContent = ''; $('r-rank').textContent = ''; $('r-promo').textContent = '';
    $('r-line').textContent = r.lines.map(sayLine).join('\n');
    var cnt = {}; sceneGags.forEach(function (id) { cnt[id] = (cnt[id] || 0) + 1; });
    var res = sceneRes.t && sceneRes.l ? T('締めすぎ + ゆるい', 'Over-tight + loose') : sceneRes.t ? T('締めすぎ', 'Over-tight') : sceneRes.l ? T('ゆるい', 'Loose') : T('ちょうど', 'Just right');
    setStat([T('締め具合: ', 'Tightness: ') + res].concat(Object.keys(cnt).map(function (id) { return T('事件: ' + GAGS[id].name[0], 'Incident: ' + GAGS[id].name[1]) + (cnt[id] > 1 ? ' ×' + cnt[id] : ''); })));
    var last = S >= STG.length - 1, nb = $('b-next'), ab = $('b-again');
    nb.textContent = last ? T('おしまい', 'The end') : T('次の注文', 'Next order'); nb.onclick = function () { if (last) openEnd(); else openCard(S + 1); };
    ab.hidden = false; ab.textContent = T('もう一回', 'Again'); $('b-board2').textContent = T('事件図鑑', 'Incidents'); $('b-shop2').hidden = true; $('b-share').textContent = T('シェア', 'Share');
    shareText = T('ドリル飯店「' + r.made[0] + '」ができた。' + (sceneGags.length ? '事件: ' + Object.keys(cnt).map(function (id) { return GAGS[id].name[0]; }).join('・') : ''), 'Drill Diner: made "' + r.made[1] + '".' + (sceneGags.length ? ' Incidents: ' + Object.keys(cnt).map(function (id) { return GAGS[id].name[1]; }).join(', ') : ''));
    resEl.classList.add('on'); voice(r.lines[0][0] === W_CHEF ? 'rank3' : 'rank2');
  }
  // ---- おしまい: 選んだ 結末・事件図鑑の 埋まり具合・崩れた所への ひと言。図鑑を 全部 埋めると 大将が 初めて 笑う ----
  var ENDN = { A: ['地面に 留めた', 'Bolted to the ground'], B: ['餃子の 具に なった', 'Became the filling'], C: ['読めなかった ことに した', 'Never read the notice'] }, endPic = null;
  function openEnd() {
    audioOn(); haptic('ui'); st = 'CARD'; cardEnd = true; resEl.classList.remove('on'); nativeScreen('title');
    var seen = seenN(), full = seen >= GAG_IDS.length, R = STORY.run, e = R.ch[6] || 'A', f = R.fell || [], ne = ['A', 'B', 'C'].filter(function (k) { return STORY.ends[k]; }).length, line;
    if (full) { STORY.hid = true; saveStory(); }
    line = full ? ['……ゆるんだわ', '...I\'ve loosened up.'] : f.length === 1 ? ['……' + PTN[f[0]][0] + 'は 明日 留める', '...We\'ll fasten the ' + PTN[f[0]][1].toLowerCase() + ' tomorrow.'] : f.length > 1 ? ['……明日も 留めるもんが あるな', '...Plenty left to fasten tomorrow.'] : ['……明日は 何を 留める', '...What do we fasten tomorrow?'];
    endPic = { pic: 'r7' + e.toLowerCase(), smile: full, t0: now() }; drawBg();
    $('c-no').textContent = full ? T('隠し おしまい', 'The Hidden End') : T('おしまい', 'The End'); $('c-dish').textContent = full ? T('大将が 初めて 笑った', 'The chef smiled for the first time') : T('ドリル飯店、明日も 営業', 'Drill Diner opens tomorrow');
    $('c-tool').textContent = ''; $('c-who').textContent = T('大将', 'Chef'); $('c-line').textContent = T(line[0], line[1]);
    $('c-how').textContent = T('結末「' + ENDN[e][0] + '」(' + ne + ' / 3)　事件図鑑 ' + seen + ' / ' + GAG_IDS.length, 'Ending: ' + ENDN[e][1] + ' (' + ne + '/3)  ·  Incidents ' + seen + '/' + GAG_IDS.length);
    $('c-goal').textContent = full ? '' : T('別の 相手を 選ぶ・わざと 失敗する と 図鑑が 埋まる', 'Pick other targets and fail on purpose to fill the book.');
    $('c-go').textContent = T('最初から', 'From the top'); $('c-back').textContent = T('題名へ', 'Title');
    cardEl.classList.add('on'); play('gong'); voice('rank1');
  }
  function drawEnd(tn) {
    var c = fx, u = tn - endPic.t0; fullBg(c, endPic.pic, 1, 0, 0); dim(c, 0.25);
    var n = endPic.smile ? 'chef_smile' : 'chef', a = ease(u / 500); cutAt(c, n, 540, lerp(H * 0.2, H * 0.1, a), 760);
  }
  // ---- 題名・注文(伝票)----
  function fillTitle() {
    var seen = seenN(), D = STG[S];
    $('rank').hidden = true;
    titleEl.querySelector('p').textContent = STORY.at || STORY.fin ? T('次の注文　' + D.no[0] + '「' + D.dish[0] + '」　事件図鑑 ' + seen + ' / ' + GAG_IDS.length, 'Next order: ' + D.dish[1] + '  ·  Incidents ' + seen + '/' + GAG_IDS.length) : T('大将は 何でも「ネジで 留めとけ」と言う', 'The chef says one thing: "Screw it down."');
    $('b-in').textContent = STORY.at ? T('続きから', 'Continue') : T('店を 開ける', 'Open the shop');
    $('b-board').textContent = T('事件図鑑', 'Incidents'); $('b-set').textContent = T('設定', 'Settings'); $('b-shop').textContent = T('最初から', 'From the top'); $('b-shop').hidden = !STORY.at;
  }
  function restart() { STORY.at = 0; STORY.run = newRun(); saveStory(); }
  function toTitle() {
    PREP = null; st = 'TITLE'; nativeScreen('title'); mini = null; task = null; choice = null; endPic = null; game = new G.Game(1); vis = {}; vis[0] = { inT: -1000 }; tray = []; boil = null; endKind = null; S = STORY.at; gag = null; gagQ = null; spinCss(0, 0);
    resEl.classList.remove('on'); cardEl.classList.remove('on'); titleEl.classList.remove('off'); startEl.classList.remove('off'); hintEl.classList.remove('on'); bossEl.classList.remove('on');
    SET_MODE_STAGE = null; setMode(); fillTitle(); drawBg(); bgmLayer(0); bgmSong('drill');
  }
  var cardEl = $('card'), cardEnd = false;
  function openCard(i) {
    audioOn(); haptic('ui'); bookOpen(false); cardEnd = false; endPic = null; S = i; if (i === 0 && STORY.run.res.length) STORY.run = newRun();
    st = 'CARD'; nativeScreen('title'); mini = null; task = null; choice = null; gag = null; gagQ = null; game = new G.Game(1, STG[i].cfg); vis = {}; vis[0] = { inT: -1000 }; drill.away = 0; endKind = null; tray = []; boil = null;
    resEl.classList.remove('on'); titleEl.classList.add('off'); startEl.classList.add('off'); bossEl.classList.remove('on'); hintEl.classList.remove('on'); drawBg();
    var D = STG[i];
    $('c-no').textContent = T(D.no[0], D.no[1]); $('c-dish').textContent = T(D.dish[0], D.dish[1]); $('c-tool').textContent = '';
    $('c-who').textContent = T(D.who[0], D.who[1]); $('c-line').textContent = T(D.line[0], D.line[1]);
    $('c-how').textContent = D.how ? T(D.how[0], D.how[1]) : ''; $('c-goal').textContent = '';
    $('c-go').textContent = T(TAKE[0], TAKE[1]); $('c-back').textContent = T('もどる', 'Back');
    if (D.voice) voice(D.voice); else play('boss');
    cardEl.classList.add('on'); $('c-go').focus({ preventScroll: true });
  }
  // ---- 事件図鑑(前の 店の 札を 使う): 事件 15(見た回数。つながりの 事件は 原因の 場面)+ 結末 3 ----
  function bookOpen(on) {
    if (!on) { shopEl.classList.remove('on'); return; }
    audioOn(); haptic('ui'); var seen = seenN(), ne = ['A', 'B', 'C'].filter(function (k) { return STORY.ends[k]; }).length;
    $('p-title').textContent = T('事件図鑑', 'Incident Book'); $('p-chips').textContent = T('事件 ' + seen + ' / ' + GAG_IDS.length + '　結末 ' + ne + ' / 3', 'Incidents ' + seen + '/' + GAG_IDS.length + '  ·  Endings ' + ne + '/3'); $('p-close').textContent = T('閉じる', 'Close');
    var rows = $('p-rows'); rows.innerHTML = '';
    function row(name, desc, right, cls) { var r2 = document.createElement('div'); r2.className = 'prow' + (cls ? ' ' + cls : ''); var l = document.createElement('div'); l.className = 'pl'; var n = document.createElement('div'); n.className = 'pn'; n.textContent = name; var d = document.createElement('div'); d.className = 'pd'; d.textContent = desc; l.appendChild(n); l.appendChild(d);
      var rt = document.createElement('span'); rt.className = 'pc'; rt.textContent = right; r2.appendChild(l); r2.appendChild(rt); rows.appendChild(r2); }
    GAG_IDS.forEach(function (id) { var G2 = GAGS[id], n = STORY.gags[id] || 0, hint = G2.k === 'tight' ? T('締めすぎると 起きる', 'Happens when you over-tighten') : G2.k === 'loose' ? T('ゆるいと 起きる', 'Happens when a screw is left loose') : G2.k === 'six' ? T('ある 場面が ゆるいと 起きる', 'Happens when one particular scene is left loose') : T('前の 場面の せいで あとで 起きる', 'A consequence of an earlier scene');
      row(n ? T(G2.name[0], G2.name[1]) : '？？？', n ? T(G2.desc[0], G2.desc[1]) + (G2.cause ? T('　原因: ' + G2.cause[0], '  Cause: ' + G2.cause[1]) : '') : hint, n ? '×' + n : '', 'gag'); });
    ['A', 'B', 'C'].forEach(function (k) { row(STORY.ends[k] ? T('結末「' + ENDN[k][0] + '」', 'Ending: ' + ENDN[k][1]) : T('結末 ？？？', 'Ending ???'), T('其の七の 最後に 選ぶ', 'Chosen at the end of Part 7'), STORY.ends[k] ? T('済', '✓') : '', 'end'); });
    if (STORY.hid) row(T('隠し おしまい', 'The Hidden End'), T('大将「……ゆるんだわ」', 'Chef: "...I\'ve loosened up."'), T('済', '✓'), 'end');
    shopEl.classList.add('on'); $('p-close').focus({ preventScroll: true });
  }
  $('c-go').addEventListener('click', function () { if (cardEnd) { cardEl.classList.remove('on'); restart(); openCard(0); } else clockIn(); });
  $('c-back').addEventListener('click', function () { haptic('ui'); toTitle(); });

  function clockIn() {
    audioOn(); if (st !== 'TITLE' && st !== 'RESULT' && st !== 'CARD' && st !== 'REVEAL') return; bookOpen(false);
    boardOpen(false); setOpen(false);
    runs++; seed = +(Q.get('seed') || 0) || (Math.floor(Math.random() * 1e9) + 1);
    T0 = now(); parts = []; pops = []; combo = 0; sparks = []; BGM.fever = 0; heatT = coolT = -1e9; leaving = []; stains = []; tray = []; boil = null; endKind = null; mini = null; hiFlash = -1e9;
    cardEl.classList.remove('on'); resEl.classList.remove('on'); startEl.classList.add('off'); titleEl.classList.add('off'); bossEl.classList.remove('on'); bgmLayer(0);
    var D = STG[S]; PREP = null; bgmSong(D.song || 'drill'); gagQ = null; gag = null; spinCss(0, 0); run = { chips: 0, heat: 0, maxCombo: 0, gold: 0, usedGold: false };
    nativeScreen('play'); startScene(now());
  }
  function finish(kind) {
    endKind = kind; endT = now(); hintEl.classList.remove('on'); drillSound(0, 0, 1);
    if (STG[S].cfg.pieces) { st = 'STORYEND'; return; }          // 16 回目: 事件が 残っていれば 先に 見せて、できた物へ
    if (kind === 'fired') { st = 'OUT'; say(T('大将「ドリル置け。皿洗いや」', 'Chef: "Drop the drill. Go wash dishes."'), 1500); voice('fired_say'); haptic('bad'); }
    else if (kind === 'idle') { st = 'OUT'; }
    else if (kind === 'shot' || STG[S].id === 'finale') { st = 'OUT'; }
    else if (!game.done.length) { st = 'OUT'; }
    else { st = 'WAIT'; say(T('大将「湯が沸いた。入れるで」', 'Chef: "It\'s boiling. In they go."'), 1500); voice('wait'); }
  }
  function startBoil() {
    var n = Math.min(game.done.length, 20), items = [], gap = Math.min(240, 3200 / n), i;
    for (i = 0; i < n; i++) {
      var d = game.done[game.done.length - n + i], rad = Math.sqrt((i + 0.6) / n), th = i * 2.39996 + 0.7;
      items.push({ d: d, cv: tray[game.done.length - n + i].cv, x: Math.cos(th) * rad * 0.74, y: Math.sin(th) * rad * 0.66, drop: 700 + i * gap, open: d.result === 'loose', ph: i * 1.7, landed: false, judged: false });
    }
    boil = { t0: now() + ZOOM_MS, z0: now(), shown: !ZOOM_MS, items: items, shut: 0, opened: 0, extraShut: 0, end: 700 + n * gap + 350 + 700 + 900, bub: 0 };
    // 画面に出しきれない分(21 コ目から)は 数だけ足す
    for (i = 0; i < game.done.length - n; i++) if (game.done[i].result === 'closed') boil.extraShut++;
    st = 'BOIL'; drawBg();
  }
  // 皿の講評(その回の出来。肩書きとは別)。[名前 ja, en] は 面ごと、大将の一言と声は 共通
  var CRIT = { mizu: [['点心の神', 'Dim Sum God'], ['餃子大工', 'Gyoza Carpenter']], prep: [['仕込みの神', 'Prep God'], ['段取り名人', 'Prep Master']], hitokuchi: [['一口の神', 'Bite God'], ['リズム職人', 'Rhythm Hand']],
    factory: [['工場長', 'Plant Boss'], ['留め職人', 'Staple Master']], ebi: [['蒸しの神', 'Steam God'], ['薄皮の名人', 'Thin-Skin Master']], yaki: [['焼きの神', 'Griddle God'], ['羽根の名人', 'Wing Master']],
    kaiten: [['円卓の神', 'Turntable God'], ['回し名人', 'Spin Master']], kyodai: [['巨大の神', 'Giant God'], ['読みの名人', 'Master Reader']], finale: [['神の一発', 'Divine Shot'], ['一発屋', 'One-Shot Wonder']] };
  function crit(k, ri) { return ri < 2 ? CRIT[k][ri] : ri === 2 ? ['合格', 'Passed'] : ['ぎりぎり', 'Just made it']; }
  var LABEL = { mizu: ['茹で上がり', 'Cooked'], prep: ['仕込んだ 工程', 'Prep steps done'], hitokuchi: ['茹で上がった 一口', 'Bites cooked'], factory: ['3 か所 留まった', 'Stapled three times'], ebi: ['蒸し上がり', 'Steamed'],
    yaki: ['焼き上がり', 'Fried'], kaiten: ['回る前に 締めた', 'Closed in time'], kyodai: ['閉じた 巨大餃子', 'Giant gyoza closed'], finale: ['一発', 'One shot'] };
  var CHEF = [['大将「明日から お前が包め」', 'Chef: "You\'re wrapping from tomorrow."'], ['大将「やるやないか」', 'Chef: "Not bad."'], ['大将「まあ 出せる」', 'Chef: "Good enough to serve."'], ['大将「ぎりぎりやな」', 'Chef: "Barely."']];
  var shareText = '', promoFrom = -1;
  // 結果 = 品書きの札(何が いくつ 載ったか・講評・大将の一言・昇格)
  function showResult() {
    st = 'RESULT'; nativeScreen('result'); bgmLayer(0); hintEl.classList.remove('on');
    var D = STG[S], k = endKind, big = $('r-big'), rk = $('r-rank'), u = JA ? '<small>' + D.unit[0] + '</small>' : '', c, stat, L;
    big.className = ''; promoFrom = -1; $('r-promo').textContent = '';
    if (k === 'shot') k = 'clear';                     // 大将の 投げ餃子: 外しても 合格(Codex 案)
    if (D.kind === 'drill') { c = game.closed; stat = [T('分速 ' + game.perMin() + ' コ', game.perMin() + '/min'), T('ぴたっ ' + game.flush() + '%', 'Flush ' + game.flush() + '%'), D.cfg.limit ? T((D.id === 'yaki' ? '焦げた ' : '行った ') + (game.missed || 0) + ' コ', (D.id === 'yaki' ? 'Burnt ' : 'Gone ') + (game.missed || 0)) : T('開いた ' + game.opened + ' コ', 'Burst ' + game.opened)]; if (game.gold) stat.push(T('金ネジ ' + game.gold, 'Gold ' + game.gold)); }
    else if (D.kind === 'staple') { c = mini.g.closed; stat = [T('ぴたっ ' + mini.g.flush() + '%', 'Dead-on ' + mini.g.flush() + '%'), T('はみ出た ' + mini.g.spoiled + ' コ', 'Burst ' + mini.g.spoiled)]; }
    else { c = mini.done || 0; stat = (mini.res || (PREP ? PREP.res : [0, 0, 0])).map(function (r2, j3) { var st2 = D.steps[j3]; return T(st2.count[0] + ' ' + r2 + ' / ' + st2.quota, st2.count[1] + ' ' + r2 + '/' + st2.quota); }); }
    var earned = Math.floor(run.chips) + (k === 'clear' ? 10 + 5 * S : 0); SHOP.chips += earned; saveShop(); stat.push(T('チップ +' + earned, 'Chips +' + earned));
    $('r-head').textContent = T('本日の品書き', "Today's menu");
    if (k === 'clear') {
      var ri = D.id === 'finale' ? (c > 0 ? (Math.abs(game.log[0] ? game.log[0].x - 0.065 : 1) < 0.02 ? 0 : 1) : 3) : D.kind === 'prep' ? (c >= 3 ? (mini.res.reduce(function (a, b) { return a + b; }, 0) >= 14 ? 0 : 1) : 3) : G.rank(c, stageQuota(D), D.kind === 'drill' ? D.cfg.quota * 2 : mini.g.cfg.top), r = crit(D.id, ri); $('r-dish').textContent = T(D.dish[0], D.dish[1]); $('r-label').textContent = D.id === 'finale' && !c ? T('外れ… でも 合格や', 'Missed... but you pass') : T(LABEL[D.id][0], LABEL[D.id][1]); big.innerHTML = c + u;
      rk.textContent = T(r[0], r[1]); $('r-line').textContent = T(CHEF[ri][0], CHEF[ri][1]); voice('rank' + (ri + 1)); setStat(stat); play('clear'); play('gong'); haptic('clear');
      if (S === 0) { menuHung = true; drawBg(); }
      if (D.kind === 'drill' && game.flush() >= 90 && game.driven >= 6) { GOLDC[S] = true; saveProg(); }   // 金の札       // 壁の右端の黄色い短冊に「ネジ水餃子 時価」が 書き足される
      if (c > PROG.best[S]) PROG.best[S] = c;
      if (!PROG.clear[S]) {                             // 初めての合格 = 餃子帳に 書かれ、肩書きが上がる(大将の 試しは 肩書きに 数えない)
        promoFrom = lvNow(); PROG.clear[S] = true; if (lvNow() === promoFrom) promoFrom = -1;
        if (promoFrom >= 0) $('r-promo').textContent = T('昇格 ' + LV[promoFrom][0] + ' → ' + LV[promoFrom + 1][0], 'Promoted: ' + LV[promoFrom][1] + ' → ' + LV[promoFrom + 1][1]);
      }
      saveProg();
      shareText = T('ドリル飯店:「' + D.dish[0] + '」' + c + ' ' + D.unit[0] + '。肩書きは「' + LV[lvNow()][0] + '」', 'Drill Diner: ' + c + ' × ' + D.dish[1] + '. Rank: ' + LV[lvNow()][1]);
    } else {
      // [品書きに載った物, 説明, 大きい字, 大きい字が言葉か, 一言の所, 一言]
      var ko = u;
      L = { soup: [T('具スープ', 'Filling Soup'), T('ほとんど 開いた', 'Most of them opened'), game.opened + ko, false, '', T('大将「これは スープや」', 'Chef: "That\'s soup now."')],
        slow: [T(D.dish[0], D.dish[1]), T('足りなかった(' + stageQuota(D) + ' ' + D.unit[0] + ' で 合格)', 'Not enough (' + stageQuota(D) + ' to pass)'), c + ko, false, T('間に合わず', 'Too slow'), S === 0 ? T('大将「もう 店 開けたで」', 'Chef: "We\'re already open."') : T('大将「数が 足りんぞ」', 'Chef: "Not enough."')],
        fired: [T('品切れ', 'Sold Out'), T((D.cfg ? D.cfg.tears : 3) + ' コ 破いた', 'Tore ' + (D.cfg ? D.cfg.tears : 3) + ' gyoza'), T('没収', 'Confiscated'), true, '', T('大将「具が もったいない」', 'Chef: "Waste of good filling."')],
        idle: [T('品切れ', 'Sold Out'), T(D.tool[0] + 'を持って 立っていた', 'Stood there holding a ' + D.tool[1].toLowerCase()), '…', true, '', T('大将「…何しとんねん」', 'Chef: "...What are you doing?"')] }[k];
      $('r-dish').textContent = L[0]; $('r-label').textContent = L[1]; big.innerHTML = L[2]; if (L[3]) big.className = 'word';
      rk.textContent = L[4]; $('r-line').textContent = L[5]; voice(k); setStat(k === 'idle' ? [] : stat); play('over'); haptic('bad');
      shareText = T('ドリル飯店: 本日の品書き「' + L[0] + '」' + L[1] + '。' + splitSay(L[5])[1], 'Drill Diner: Today\'s menu: ' + L[0] + '. ' + splitSay(L[5])[1]);
    }
    // ボタン: 合格 = 次の注文へ(大きい)+ もう一回 / 不合格 = もう一回(大きい)
    var ok = k === 'clear', nb = $('b-next'), ab = $('b-again');
    nb.textContent = ok ? (S + 1 < STG.length ? T('次の注文へ', 'Next order') : T('大将の 一言', "The chef's word")) : T('もう一回', 'Again');
    ab.hidden = !ok; ab.textContent = T('もう一回', 'Again'); $('b-board2').textContent = T('餃子帳', 'Gyoza book'); $('b-shop2').textContent = T('チップを使う', 'Spend chips'); $('b-share').textContent = T('シェア', 'Share');
    nb.onclick = ok ? function () { openCard(S + 1); } : clockIn;
    resEl.classList.add('on');
    if (promoFrom >= 0) setTimeout(function () { if (st === 'RESULT') boardOpen(true, S); }, 900);       // 昇格の場面(工具が掛かる → 札が返る)
  }
  function setStat(a) { var el = $('r-stat'); el.textContent = ''; a.forEach(function (x) { var sp = document.createElement('span'); sp.textContent = x; el.appendChild(sp); }); }   // 成績は 3 組に分けて 組の間をあける
  function share() {
    var url = location.origin + location.pathname;
    if (navigator.share) { navigator.share({ text: shareText, url: url }).catch(function () {}); return; }
    window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText) + '&url=' + encodeURIComponent(url), '_blank', 'noopener');
  }

  // ---- 店(11-27 14 回目): チップで 買う。どれも 3 段まで(色・モーター・店の見た目)+ 次の面を 先に開ける + 金ネジ 2 倍(次の 1 面)----
  var shopEl = $('shop');
  var SHOPI = [
    { k: 'color', max: 3, price: [100, 250, 500], name: ['ドリルの 色', 'Drill colour'], tier: [['赤', 'Red'], ['黒', 'Black'], ['金', 'Gold']], desc: ['青緑 → 赤 → 黒 → 金', 'Teal → red → black → gold'] },
    { k: 'motor', max: 3, price: [150, 350, 700], name: ['モーター', 'Motor'], tier: [['太い', 'Beefy'], ['うなる', 'Growling'], ['唸る王', 'Roaring']], desc: ['音が 太く 低く・ふるえが 強く', 'Deeper sound, stronger rumble'] },
    { k: 'look', max: 2, price: [200, 500], name: ['店の 見た目', 'Shop look'], tier: [['のれん', 'Noren'], ['提灯', 'Lanterns']], desc: ['題名の 店に のれん → 提灯', 'Noren, then lanterns on the title'] },
    { k: 'open', max: 1, price: [120], name: ['次の注文を 先に', 'Unlock next order'], tier: [['開ける', 'Unlock']], desc: ['合格の 前に 次の面を 試せる', 'Try the next order before passing'] },
    { k: 'gold', max: 99, price: [60], name: ['金ネジ 2 倍', 'Gold screws ×2'], tier: [['次の 1 面', 'Next order']], desc: ['次に 遊ぶ ドリルの面で 金ネジが 2 倍', 'Double gold screws in your next drill order'] }
  ];
  function openTarget() { var nx = nextStage(); return nx < 0 || nx + 1 >= STG.length ? -1 : nx + 1; }   // 次の注文の さらに 次
  function shopLevel(it) { if (it.k === 'open') { var tg = openTarget(); return tg < 0 || PROG.open[tg] || PROG.clear[tg] ? 1 : 0; } if (it.k === 'gold') return 0; return SHOP[it.k + 'Own'] != null ? SHOP[it.k + 'Own'] : SHOP[it.k] || 0; }
  function shopOpen(on) {
    if (!on) { shopEl.classList.remove('on'); if (st === 'TITLE') { fillTitle(); drawBg(); } return; }
    audioOn(); haptic('ui'); shopEl.classList.add('on'); shopText(); $('p-close').focus({ preventScroll: true });
  }
  function shopText() {
    $('p-title').textContent = T('店', 'Shop'); $('p-chips').textContent = T('チップ ' + SHOP.chips + (SHOP.goldNext ? '(金ネジ 2 倍 × ' + SHOP.goldNext + ')' : ''), 'Chips ' + SHOP.chips + (SHOP.goldNext ? ' (gold ×2 × ' + SHOP.goldNext + ')' : '')); $('p-close').textContent = T('閉じる', 'Close');
    var rows = $('p-rows'); rows.innerHTML = '';
    SHOPI.forEach(function (it) {
      var lv = shopLevel(it), done = lv >= it.max, price = done ? 0 : it.price[Math.min(lv, it.price.length - 1)], tier = it.tier[Math.min(lv, it.tier.length - 1)];
      var row = document.createElement('div'); row.className = 'prow';
      var l = document.createElement('div'); l.className = 'pl'; var n = document.createElement('div'); n.className = 'pn'; n.textContent = T(it.name[0], it.name[1]) + (it.max > 1 && it.max < 99 ? '  ' + lv + ' / ' + it.max : ''); var dsc = document.createElement('div'); dsc.className = 'pd'; dsc.textContent = T(it.desc[0], it.desc[1]); l.appendChild(n); l.appendChild(dsc);
      var b = document.createElement('button'); b.type = 'button'; b.textContent = done ? T('済み', 'Owned') : T(tier[0] + ' ' + price, tier[1] + ' ' + price); b.disabled = done || SHOP.chips < price;
      if (it.k === 'open' && openTarget() < 0) { b.disabled = true; b.textContent = T('全部 開いた', 'All open'); }
      if (it.k === 'open' && openTarget() >= 0) dsc.textContent = T('「' + STG[openTarget()].dish[0] + '」を 先に 開ける', 'Unlock "' + STG[openTarget()].dish[1] + '" early');
      b.addEventListener('click', function () { buy(it); });
      row.appendChild(l); row.appendChild(b); rows.appendChild(row);
    });
  }
  function buy(it) {
    var lv = shopLevel(it), price = it.price[Math.min(lv, it.price.length - 1)]; if (lv >= it.max || SHOP.chips < price) return;
    SHOP.chips -= price;
    if (it.k === 'open') { var tg = openTarget(); if (tg >= 0) { PROG.open[tg] = true; saveProg(); } }
    else if (it.k === 'gold') SHOP.goldNext++;
    else { SHOP[it.k + 'Own'] = lv + 1; SHOP[it.k] = lv + 1; }
    saveShop(); buildSettings(); if (it.k === 'color') rebakeDrill(); play('promo'); haptic('promo'); shopText(); if (it.k === 'look') drawBg();
  }
  $('b-shop').addEventListener('click', function () { haptic('ui'); restart(); openCard(0); });     // 16 回目: 店 → 最初から
  $('p-close').addEventListener('click', function () { haptic('ui'); bookOpen(false); });
  shopEl.addEventListener('pointerdown', function (e) { if (e.target === shopEl) bookOpen(false); });

  // ---- 設定の画面(品書きの札。題名と 結果から開く。遊んでいる間は 開けない)----
  var setEl = $('set'), setFrom = null;
  var ROWS = [
    { k: 'mode', lab: ['打ち方', 'Drilling'], opts: [['front', '正面', 'Straight'], ['side', '斜め', 'Angled']],
      cap: { front: ['餃子を 正面から まっすぐ打つ', 'Drive straight in, face-on'], side: ['右上から 斜めに打つ', 'Drive in at an angle from the upper right'] } },
    { k: 'bgm', lab: ['BGM', 'Music'], opts: [[true, '入', 'On'], [false, '切', 'Off']] },
    { k: 'sfx', lab: ['効果音', 'Sound'], opts: [[true, '入', 'On'], [false, '切', 'Off']] },
    { k: 'vib', lab: ['振動', 'Vibration'], opts: [[true, '入', 'On'], [false, '切', 'Off']],
      cap: (navigator.vibrate || (window.GZNative && window.GZNative.haptic)) ? null : { all: ['この端末のブラウザでは ふるえません', "This browser can't vibrate"] } },
    { k: 'lang', lab: ['言語', 'Language'], opts: [['auto', '自動', 'Auto'], ['ja', '日本語', '日本語'], ['en', 'English', 'English']] }
  ];
  function buildSettings() {
    $('s-title').textContent = T('設定', 'Settings'); $('s-close').textContent = T('閉じる', 'Close');
    var box = $('s-rows'); box.innerHTML = '';
    ROWS.forEach(function (R) {
      var row = document.createElement('div'), lab = document.createElement('span'), seg = document.createElement('div');
      row.className = 'row' + (R.cap ? ' wrap' : ''); row.setAttribute('role', 'group'); lab.className = 'lab' + (R.k === 'bgm' && JA ? ' lat' : ''); lab.textContent = T(R.lab[0], R.lab[1]); seg.className = 'seg';   // 筆の書体の 英字は 読みにくいので BGM だけ 明朝
      var cap = null; if (R.cap) { cap = document.createElement('div'); cap.className = 'cap'; }
      R.opts.forEach(function (o) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = T(o[1], o[2]); b.setAttribute('aria-pressed', String(SET[R.k] === o[0]));
        b.addEventListener('click', function () { pick(R, o[0], seg, cap); }); seg.appendChild(b);
      });
      row.appendChild(lab); row.appendChild(seg); if (cap) row.appendChild(cap); box.appendChild(row);
      if (cap) capText(R, cap);
    });
    // 買った物の 切り替え(元にも 戻せる)。買った物が ある行だけ 出す
    OWNR.forEach(function (R) {
      var own = SHOP[R.k + 'Own'] || 0; if (!own) return;
      var row = document.createElement('div'), lab = document.createElement('span'), seg = document.createElement('div');
      row.className = 'row'; row.setAttribute('role', 'group'); lab.className = 'lab'; lab.textContent = T(R.lab[0], R.lab[1]); seg.className = 'seg';
      R.opts.slice(0, own + 1).forEach(function (o, i) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = T(o[0], o[1]); b.setAttribute('aria-pressed', String((SHOP[R.k] || 0) === i));
        b.addEventListener('click', function () {
          audioOn(); haptic('ui'); if ((SHOP[R.k] || 0) === i) return; SHOP[R.k] = i; saveShop();
          [].forEach.call(seg.children, function (c, j) { c.setAttribute('aria-pressed', String(j === i)); });
          if (R.k === 'color') rebakeDrill(); if (R.k === 'look' && st === 'TITLE') drawBg();
        });
        seg.appendChild(b);
      });
      row.appendChild(lab); row.appendChild(seg); box.appendChild(row);
    });
  }
  var OWNR = [
    { k: 'color', lab: ['ドリルの色', 'Drill colour'], opts: [['青緑', 'Teal'], ['赤', 'Red'], ['黒', 'Black'], ['金', 'Gold']] },
    { k: 'motor', lab: ['モーター', 'Motor'], opts: [['ふつう', 'Stock'], ['太い', 'Beefy'], ['うなる', 'Growl'], ['唸る王', 'Roar']] },
    { k: 'look', lab: ['店の見た目', 'Shop look'], opts: [['なし', 'Plain'], ['のれん', 'Noren'], ['提灯', 'Lanterns']] }
  ];
  function capText(R, cap) { var c = R.cap.all || R.cap[SET[R.k]]; cap.textContent = c ? T(c[0], c[1]) : ''; }
  function pick(R, v, seg, cap) {
    audioOn(); haptic('ui');
    if (SET[R.k] === v) return;
    var old = SET[R.k]; SET[R.k] = v; saveSet();
    [].forEach.call(seg.children, function (b, i) { b.setAttribute('aria-pressed', String(R.opts[i][0] === v)); });
    if (cap) capText(R, cap);
    if (R.k === 'mode') { setMode(); drill.x.x = drill.x.t; drill.y.x = drill.y.t; }
    else if (R.k === 'bgm' || R.k === 'sfx') { soundSync(); if (R.k === 'sfx' && v) play('perfect'); }
    else if (R.k === 'vib' && v) haptic('perfect');
    else if (R.k === 'lang' && old !== v) location.reload();       // 字を全部 入れ替えるので 読み直す(設定は 保存済み)
  }
  function setOpen(on, from) {
    if (on && st !== 'TITLE' && st !== 'RESULT') return;
    if (on) { audioOn(); setFrom = from || null; setEl.classList.add('on'); var b = setEl.querySelector('[aria-pressed="true"]'); if (b) b.focus({ preventScroll: true }); }
    else if (setEl.classList.contains('on')) { setEl.classList.remove('on'); if (setFrom) setFrom.focus({ preventScroll: true }); }
  }
  $('s-close').addEventListener('click', function () { haptic('ui'); setOpen(false); });
  setEl.addEventListener('pointerdown', function (e) { if (e.target === setEl) setOpen(false); });

  // ---- 入力(指 1 本: 押す = 引き金を引く / 離す = 止める)----
  var ptrId = null;
  function evT(e) { return fake != null ? fake : (e && e.timeStamp > 0 ? e.timeStamp : performance.now()); }
  function press(t) { if (st !== 'PLAY') return; pressedAt = t; handle(game.input(t - T0, true)); }
  function release(t) { audioOn(); if (st !== 'PLAY') return; handle(game.input(t - T0, false)); }
  var kPtr = {};            // 五品目(かんな)だけ 指 2 本を 見る
  cFx.addEventListener('pointerdown', function (e) { if (st === 'MINI' && mini.kind === 'kanna') { e.preventDefault(); try { cFx.setPointerCapture(e.pointerId); } catch (x) {} kPtr[e.pointerId] = 1; kannaDown(evT(e), e.pointerId, stageXY(e), e.pointerType === 'mouse'); return; }
    if (st === 'CHOICE') { e.preventDefault(); choiceTap(stageXY(e)); return; }
    if (ptrId != null) return; ptrId = e.pointerId; try { cFx.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); if (st === 'MINI') miniDown(evT(e), stageXY(e)); else press(evT(e)); });
  cFx.addEventListener('pointermove', function (e) { if (kPtr[e.pointerId] && st === 'MINI' && mini.kind === 'kanna') { kannaMove(evT(e), e.pointerId, stageXY(e)); return; } if (e.pointerId !== ptrId || st !== 'MINI') return; var es = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; (es.length ? es : [e]).forEach(function (ce) { miniMove(fake != null ? fake : (ce.timeStamp > 0 ? ce.timeStamp : performance.now()), stageXY(ce)); }); });
  function up(e) { if (kPtr[e.pointerId]) { delete kPtr[e.pointerId]; if (st === 'MINI' && mini.kind === 'kanna') kannaUp(evT(e), e.pointerId); return; } if (e.pointerId !== ptrId) return; ptrId = null; if (st === 'MINI') miniUp(evT(e), stageXY(e)); else release(evT(e)); }
  cFx.addEventListener('pointerup', up); cFx.addEventListener('pointercancel', up);
  cFx.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  window.addEventListener('keydown', function (e) { if (setEl.classList.contains('on')) { if (e.code === 'Escape') setOpen(false); return; } if (shopEl.classList.contains('on')) { if (e.code === 'Escape') bookOpen(false); return; } if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (st === 'CARD' && !cardEnd) clockIn(); else if (st === 'MINI' && mini.kind === 'staple') miniDown(evT(e), null); else if (st === 'PLAY') press(evT(e)); } });
  window.addEventListener('keyup', function (e) { if (e.code === 'Space') release(evT(e)); });
  window.addEventListener('blur', function () { if (ptrId != null || (game && game.down)) { ptrId = null; release(now()); } });
  $('b-in').addEventListener('click', function () { openCard(STORY.at); }); $('b-again').addEventListener('click', clockIn); $('b-share').addEventListener('click', share);
  $('b-set').addEventListener('click', function () { setOpen(true, this); });
  $('rank').addEventListener('click', function () { bookOpen(true); }); $('b-board').addEventListener('click', function () { bookOpen(true); }); $('b-board2').addEventListener('click', function () { bookOpen(true); });

  // ================= 1 コマ =================
  function frame(tn) {
    var dt = clamp((tn - lastT) / 1000, 0, 0.05); lastT = tn;
    if (st === 'PLAY') handle(game.advance(tn - T0 - (fake != null ? 0 : 24)));     // 24 ms 遅らせて進める(同じ瞬間に離した指を 先に数えるため)
    if (bossT && tn > bossT) { bossEl.classList.remove('on'); bossT = 0; }
    if (st === 'WAIT' && tn - endT > 1500) startBoil();
    if (st === 'OUT') { drill.away = Math.pow(clamp((tn - endT - (endKind === 'fired' ? 500 : 0)) / 600, 0, 1), 2); if (tn - endT > 1900) showResult(); }
    if (st === 'BOIL' && tn - boil.t0 > boil.end) showResult();
    if (st === 'MINI_END' && tn - endT > 1600) showResult();
    if (gagQ && (st === 'PLAY' || st === 'STORYEND') && tn >= gagQ.at) startGag(tn);
    if (st === 'GAG' && tn - gag.t0 >= gag.dur) endGag(tn);
    if (st === 'STORYEND' && !gagQ && tn - endT > 650) taskDone(tn);
    if (st === 'CHOICE' && choice.pick && tn - choice.pt > 700) nextStep(tn);
    if (st === 'REVEAL' && !rv.shown && tn - rv.t0 > 700) showReveal();
    sx(fx); fx.clearRect(0, 0, W, H);
    if (st === 'CARD' && cardEnd) { if (endPic) drawEnd(tn); }
    else if (st === 'CARD') { /* 伝票: その場面の 写真だけ */ }
    else if (st === 'CHOICE') drawChoice(tn);
    else if (mini && st !== 'TITLE') { if (PREP && st === 'MINI' && STG[S].kind === 'prep' && PREP.nextT && tn >= PREP.nextT) { PREP.nextT = 0; prepNext(); } SCN[mini.kind].frame(tn, dt); }
    else if (st === 'GAG') drawGag(tn, dt);
    else if (st === 'REVEAL') drawReveal(tn);
    else if (st === 'BOIL' || (st === 'RESULT' && boil)) drawBoil(tn, dt); else drawPlay(tn, dt);
    if (st === 'RESULT' || (st === 'REVEAL' && rv.shown)) { var g = fx.createLinearGradient(0, H * 0.35, 0, H); g.addColorStop(0, 'rgba(20,6,2,0)'); g.addColorStop(1, 'rgba(20,6,2,.55)'); fx.fillStyle = g; fx.fillRect(0, H * 0.35, W, H * 0.65); }
    bgmDuck(st === 'PLAY' && game && game.phase === 'drill' ? 0.4 : 1);
    if (NA) naBgm();
  }

  function drawBench(tn, dt) {
    var c = fx, d = game ? game.cur : null, i, tg = game ? tn - T0 - (fake != null ? 0 : 24) : 0;
    var drilling = st === 'PLAY' && game.phase === 'drill', x = drilling ? game.depth(tg) : 0, gear = game ? game.gear() : 1;
    // 回転と重さ
    var skin = d ? K.SKIN[d.skin] : K.SKIN.normal, loadK = drilling ? clamp(x / 0.03, 0, 1) : 0;
    var rpmT = drilling ? clamp((tg - game.t0) / K.SPIN_MS, 0, 1) : 0;
    drill.rpm = rpmT > drill.rpm ? rpmT : Math.max(rpmT, drill.rpm - dt / 0.16);
    drill.rot += dt * drill.rpm * 46 * (drilling ? game.g0 : gear) * (1 - 0.55 * loadK);
    drillSound(drill.rpm, loadK, drilling ? game.g0 : gear);
    var ho = handAt(), showD = d && (st !== 'TITLE' || true), sp, P;
    if (drilling) {
      if (x >= 0 && !contactSeen) { contactSeen = true; var p0 = screwPos(d, d.i); puff(ho.x + p0.x, ho.y + p0.y, 3, 90);
        if (S === 0 && !STORY.at && game.pulls <= 2) { hintEl.firstChild.textContent = T('音が低くなった = 皮に届いた。ここで離す', 'Pitch dropped = it hit the skin. Let go now.'); hintEl.classList.add('on'); } }   // 1 品目の はじめ 2 本だけ: 音が下がる理由を その場で言う
      if (tn - hapT > (x >= 0 ? 60 : 110)) { hapT = tn; haptic(x >= 0 ? 'load' : 'spin'); }
      sq.t = 1 - clamp(x, 0, 0.2) * 0.5;
    } else sq.t = 1;
    sq.step(dt);
    handA.t = (st === 'PLAY' || st === 'WAIT' || st === 'GAG' || st === 'STORYEND') && d && d.result != null && tn >= goT ? 1 : (st === 'OUT' && endKind === 'fired' ? 1 : 0); handA.step(dt); ho = handAt();
    // 皿の上の 打ち終わった餃子(斜めから見ている皿なので 縦をつぶす)
    for (i = 0; i < tray.length; i++) if (tray[i].shown) { var s = traySlot(i); c.save(); c.translate(s.x, s.y); c.scale(0.64, 0.6); c.rotate(s.rot);
      var sg = c.createRadialGradient(0, 0, 60, 0, 0, 132); sg.addColorStop(0, 'rgba(70,56,36,.34)'); sg.addColorStop(1, 'rgba(70,56,36,0)'); c.save(); c.translate(8, 2); c.scale(1, 0.6); c.fillStyle = sg; c.beginPath(); c.arc(0, 0, 132, 0, 7); c.fill(); c.restore();
      c.drawImage(tray[i].cv, -126, -132, 252, 168); c.restore(); }
    for (i = leaving.length - 1; i >= 0; i--) { var lv = leaving[i]; if (tn - lv.t0 >= lv.dur) { tray[lv.i].shown = true; play('plate'); haptic('plate'); leaving.splice(i, 1); } }
    // 机に落ちた具
    for (i = 0; i < stains.length; i++) { c.fillStyle = stains[i].col; c.globalAlpha = 0.85; c.beginPath(); c.ellipse(stains[i].x, stains[i].y, stains[i].r, stains[i].r * 0.6, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
    // 餃子を持つ手
    var hx = 900, hy = H * 0.5;
    if (d) {
      var torn = d.result === 'torn', hc = spr[torn ? 'hand_torn' : d.skin === 'thin' || d.skin === 'ebi' ? 'hand_thin' : 'hand'];
      c.drawImage(hc, ho.x - hc.pad, ho.y - hc.pad);
      var cur = Math.min(d.i, d.screws.length - 1);
      if (!torn) for (i = 0; i < d.screws.length; i++) {
        var scw = d.screws[i], q = screwPos(d, i), v = vis[d.id] && vis[d.id][i], on = drilling && i === d.i;
        c.save(); c.translate(ho.x + q.x, ho.y + q.y);
        if (FRONT) drawHead(c, on ? -x * PXU : hgtOf(scw), on ? drill.rot : (v ? v.rot : i * 1.3), on ? drill.rpm : 0, scw.grade === 'loose' && v ? v.tilt * 1.6 : 0, scw.kind);
        else { c.rotate(TH + (scw.grade === 'loose' && v ? v.tilt : 0)); drawScrew(c, on ? -x * PXU : hgtOf(scw), on ? drill.rot : (v ? v.rot : i * 1.3), on ? drill.rpm : 0); }
        c.restore();
      }
      sp = screwPos(d, cur); var hg = drilling ? -x * PXU : hgtOf(d.screws[cur]), up = Math.max(0, hg);
      if (FRONT) {
        hx = ho.x + sp.x - 0.25 * up; hy = ho.y + sp.y - 0.8 * up + Math.max(0, -hg) * 0.12;       // ビットの先 = 頭の真ん中
        drill.near.t = drilling ? clamp(up / 110, 0, 1) * 0.6 : 1;                                   // 1 = 手前で構える / 0 = いちばん奥まで押しこんだ
        if (torn || d.result != null) { hx = 620; hy = H * 0.66; drill.near.t = 1.4; }
      } else {
        var hh2 = hg + SCR.headH * SC + 5; hx = ho.x + sp.x + DRL.ax * hh2; hy = ho.y + sp.y + DRL.ay * hh2;   // ビットの先 = 頭の十字
        if (torn || d.result != null) { hx = 860; hy = H * 0.5; }
      }
    }
    // ドリル(正面: 手前から奥へ。回していない間は 少し引いて構える。押している間は 奥へ進む = 少し小さくなる / 斜め: 頭から 少し離して構える)
    drill.near.step(dt); drill.gearK.step(dt); drill.lift.t = drilling ? 0 : 50; drill.lift.step(dt);
    drill.x.t = hx; drill.y.t = hy; drill.x.step(dt); drill.y.step(dt);
    if (drilling) { drill.x.x = hx; drill.y.x = hy; }  // 回している間は ネジの頭に ぴったり
    var jx = drill.rpm * (Math.sin(tn / 9) * 1.6 + Math.sin(tn / 3.7) * 0.9) * (1 + loadK), jy = drill.rpm * Math.sin(tn / 5.3) * 1.2 * (1 + loadK * 1.5), nr = Math.max(0, drill.near.x);
    var away = st === 'OUT' ? drill.away : 0, back = (drilling ? 0 : 1) * Math.max(0, nr - 0.6) * 150, lf = Math.max(0, drill.lift.x);
    if (game || st === 'TITLE') {
      if (FRONT) drawDrill(c, drill.x.x + jx + away * 900 + back * 0.25, drill.y.x + jy + back + away * 1600, 0.95 + 0.11 * nr);
      else drawDrillSide(c, drill.x.x + jx + DRL.ax * lf + away * 1500, drill.y.x + jy + DRL.ay * lf - away * 1700);
    }
    drawParts(c, tn, dt);
    drawPops(c, tn);
    if (st === 'PLAY' || st === 'WAIT' || st === 'OUT') drawHud(c, tn);
  }
  function drawDrill(c, x, y, k) {                   // 写真 1 枚(ドリル + 右腕)。ビットの先が (x, y)、k = 大きさ(手前ほど大きい)
    var D = spr.drill, sc = DS * k;
    c.save(); c.translate(x, y); c.scale(k, k);
    // 腕は 絵の下の辺で切れているので、いちばん下の帯を 腕の向き(右下)へ引きのばして 画面の外まで続ける
    c.save(); c.translate(-DRL.tipx * DS, (DRL.h - DRL.tipy - 4) * DS); c.transform(1, 0, 0.5, 1, 0, 0); c.drawImage(img.drill, 364, DRL.h - 8, 396, 5, 364 * DS, 0, 396 * DS, 700); c.restore();
    c.drawImage(D, -DRL.tipx * DS - D.pad, -DRL.tipy * DS - D.pad);
    if (drill.rpm > 0.02) {                          // 回っているチャックの筋(写真の上に うすく)
      var y0 = DRL.chuck[0] * DS, y1 = DRL.chuck[1] * DS, w = DRL.chuck[2] * DS;
      c.beginPath(); c.moveTo(-w * 0.7, y0); c.lineTo(w * 0.7, y0); c.lineTo(w, y1); c.lineTo(-w, y1); c.closePath(); c.clip(); c.globalAlpha = 0.25 + 0.3 * drill.rpm;
      for (var i = 0; i < 5; i++) { var px = Math.cos(drill.rot * 0.9 + i * 1.2566) * w; c.fillStyle = i % 2 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.35)'; c.fillRect(px - 8, y0, 16, y1 - y0); }
    }
    c.restore();
  }
  function drawDrillSide(c, x, y) {                  // 斜め(v2): 写真 1 枚(ドリル + 右手)。ビットの先が (x, y)
    var D = spr.drill_side, ox = x - DRL_S.tipx * DS, oy = y - DRL_S.tipy * DS;
    // 腕は 絵の上の辺で切れているので、いちばん上の帯を 腕の向きへ引きのばして 画面の外まで続ける
    c.save(); c.translate(ox, oy + 3); c.transform(1, 0, -0.45, 1, 0, 0); c.drawImage(img.drill_side, 836, 3, 362, 5, 836 * DS, -2400, 362 * DS, 2401); c.restore();
    c.drawImage(D, ox - D.pad, oy - D.pad);
    if (drill.rpm > 0.02) {                          // 回っているチャックの筋(写真の上に うすく)。ビットの軸に沿った枠の中
      c.save(); c.translate(x, y); c.rotate(TH); var y0 = -470 * DS, y1 = -200 * DS, w = 78 * DS;
      c.beginPath(); c.moveTo(-w, y0); c.lineTo(w, y0); c.lineTo(w * 0.72, y1); c.lineTo(-w * 0.72, y1); c.closePath(); c.clip(); c.globalAlpha = 0.25 + 0.3 * drill.rpm;
      for (var k = 0; k < 5; k++) { var px = Math.cos(drill.rot * 0.9 + k * 1.2566) * w; c.fillStyle = k % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.4)'; c.fillRect(px - 9, y0, 18, y1 - y0); }
      c.restore();
    }
  }
  function drawPops(c, tn) {
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    for (var i = pops.length - 1; i >= 0; i--) { var p = pops[i], a = (tn - p.t0) / (p.g ? 950 : 800); if (a >= 1) { pops.splice(i, 1); continue; }
      if (p.g) { drawGrade(c, p, tn - p.t0, a); continue; }
      var e = ease(a * 2.2), yy = p.y - 46 * e; c.globalAlpha = a < 0.7 ? 1 : 1 - (a - 0.7) / 0.3; c.font = (JA ? '80px ' : '70px ') + FONT_POP; c.lineWidth = 14; c.strokeStyle = PAPER; c.strokeText(p.text, clamp(p.x, 150, W - 150), yy); c.fillStyle = p.col; c.fillText(p.text, clamp(p.x, 150, W - 150), yy); }
    c.globalAlpha = 1;
  }
  // 11-27 11 回目(ユウキさん「もっと光った感じ。音ゲーみたいに 立体的に。ちょっと普通っぽい」): 筆の字の形はそのまま、
  // 金属の色(優 = 金 → 朱 / 良 = 金 / 可 = 銀 / 不可 = くすんだ鉄 + ひび)+ 面取り(左上に光・右下に影)+ 太い黒の縁 + 色の光。焼くのは 1 回だけ、動きは 光の帯・火花・揺れ だけ
  var GLY = {}, GWORD = {}, GSCR = null, RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var GSTY = {
    H: { fill: [[0, '#fffbe0'], [0.26, '#ffdc4e'], [0.52, '#ff9420'], [0.78, '#e2261a'], [1, '#8a0b08']], glow: 'rgba(255,120,30,1)', line: '#2a0804', wfill: [[0, '#fffbe0'], [0.45, '#ffd84a'], [1, '#e2561a']] },   // 「高速」の 判(優と 同じ 金 → 朱)
    S: { fill: [[0, '#fffbe0'], [0.26, '#ffdc4e'], [0.52, '#ff9420'], [0.78, '#e2261a'], [1, '#8a0b08']], glow: 'rgba(255,160,30,1)', line: '#2a0804', wfill: [[0, '#fffbe0'], [0.45, '#ffd84a'], [1, '#e2561a']] },
    A: { fill: [[0, '#fffdf2'], [0.32, '#ffe58a'], [0.68, '#f2ab24'], [1, '#93560a']], glow: 'rgba(255,196,70,.85)', line: '#2a1604', wfill: [[0, '#fffdf2'], [0.5, '#ffe27a'], [1, '#e8a021']] },
    B: { fill: [[0, '#ffffff'], [0.4, '#e3e8ee'], [0.74, '#9ea8b4'], [1, '#56606a']], glow: 'rgba(170,205,240,.6)', line: '#161c22', wfill: [[0, '#ffffff'], [0.55, '#dfe5ec'], [1, '#93a0ad']] },
    F: { fill: [[0, '#9c968e'], [0.55, '#6a645e'], [1, '#3a3632']], glow: 'rgba(0,0,0,0)', line: '#0e0c0b', wfill: [[0, '#b8b2aa'], [1, '#6a645e']] } };
  function gstops(c, y0, y1, st) { var gr = c.createLinearGradient(0, y0, 0, y1); st.forEach(function (q) { gr.addColorStop(q[0], q[1]); }); return gr; }
  function gtint(im, col, w, h) { var t = mk(w || im.width, h || im.height), tc = t.getContext('2d'); tc.drawImage(im, 0, 0); tc.globalCompositeOperation = 'source-in'; tc.fillStyle = col; tc.fillRect(0, 0, t.width, t.height); return t; }
  function grim(im, sx, sy, col) {                     // 面取りの 片側: 字から 少しずつ ずらした字を 抜くと 縁だけ残る
    var t = mk(im.width, im.height), tc = t.getContext('2d'); tc.drawImage(im, 0, 0); tc.globalCompositeOperation = 'destination-out';
    for (var d = 1; d <= 6; d++) tc.drawImage(im, sx * d * 1.3, sy * d * 1.3);
    tc.globalCompositeOperation = 'source-in'; tc.fillStyle = col; tc.fillRect(0, 0, t.width, t.height); return t;
  }
  var WGL = {};
  function whiteGlyph(n) { return WGL[n] || (WGL[n] = gtint(img[n], '#fff')); }   // 札の中の 白い 筆の字
  function gradeGlyph(g) {
    if (GLY[g]) return GLY[g];
    var im = img['grade_' + g], S = GSTY[g], pad = 48, w = im.width, h = im.height, i, a;
    var f = mk(w, h), fc = f.getContext('2d'); fc.drawImage(im, 0, 0); fc.globalCompositeOperation = 'source-in'; fc.fillStyle = gstops(fc, 0, h, S.fill); fc.fillRect(0, 0, w, h);
    fc.globalCompositeOperation = 'source-atop';
    fc.drawImage(grim(im, 1, 1, g === 'F' ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.9)'), 0, 0);      // 左上の 光
    fc.drawImage(grim(im, -1, -1, 'rgba(40,8,0,.6)'), 0, 0);                                                   // 右下の 影
    var gl = fc.createLinearGradient(0, 0, 0, h * 0.5); gl.addColorStop(0, 'rgba(255,255,255,' + (g === 'F' ? 0.12 : 0.4) + ')'); gl.addColorStop(1, 'rgba(255,255,255,0)'); fc.fillStyle = gl; fc.fillRect(0, 0, w, h * 0.5);   // 上半分の つや
    if (g === 'F') { var rn = G.rng(77); fc.strokeStyle = 'rgba(15,12,10,.85)'; fc.lineWidth = 4; for (i = 0; i < 7; i++) { var x0 = rn() * w, y0 = rn() * h; fc.beginPath(); fc.moveTo(x0, y0); for (var k = 0; k < 4; k++) { x0 += (rn() - 0.5) * 70; y0 += 20 + rn() * 40; fc.lineTo(x0, y0); } fc.stroke(); } }   // ひび
    var cv = mk(w + pad * 2, h + pad * 2), c = cv.getContext('2d'), o = mk(w + pad * 2, h + pad * 2), oc = o.getContext('2d'), line = gtint(im, S.line);
    for (i = 0; i < 28; i++) { a = i / 28 * 6.283; oc.drawImage(line, pad + Math.cos(a) * 13, pad + Math.sin(a) * 13); }   // 太い 黒の縁
    c.shadowColor = S.glow; c.shadowBlur = 36; c.drawImage(o, 0, 0); if (g === 'S') c.drawImage(o, 0, 0); c.shadowColor = 'transparent';   // 色の光
    c.drawImage(f, pad, pad); cv.h0 = h; cv.pad = pad; return (GLY[g] = cv);
  }
  function gradeWord(g) {                              // 英語の 一語も 同じ 金属の色 + 縁 + 光
    if (GWORD[g]) return GWORD[g];
    var S = GSTY[g], txt = GR[g][1], t = mk(10, 10).getContext('2d'); t.font = '900 46px ' + FONT_UI; var tw = t.measureText(txt).width + txt.length * 5, cv = mk(Math.ceil(tw) + 70, 110), c = cv.getContext('2d');
    c.font = '900 46px ' + FONT_UI; if (c.letterSpacing !== undefined) c.letterSpacing = '5px'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    var x = cv.width / 2 + 2, y = 56; c.shadowColor = S.glow; c.shadowBlur = 18; c.lineWidth = 13; c.strokeStyle = S.line; c.strokeText(txt, x, y); c.shadowColor = 'transparent';
    c.fillStyle = gstops(c, y - 20, y + 20, S.wfill); c.fillText(txt, x, y);
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(0, y - 22, cv.width, 12); c.fillStyle = 'rgba(60,10,0,.3)'; c.fillRect(0, y + 10, cv.width, 12);
    return (GWORD[g] = cv);
  }
  function drawGrade(c, p, ms, a) {                  // 着地 = 1.4 → 0.95 → 1.0(0.2 秒)→ 光の帯が 横切る(優は 光の筋と 火花)→ 終わりの 3 割で 消える。不可は 揺れる
    var GG = GR[p.g], gl = gradeGlyph(p.g), gh = GG[0].length > 1 ? 112 : 150, sc = gh / gl.h0, gw = gl.width * sc, gH = gl.height * sc, top = 6 - gh - gl.pad * sc;
    var k = RM ? 1 : ms < 110 ? 1.4 - 0.45 * ease(ms / 110) : ms < 210 ? 0.95 + 0.05 * ease((ms - 110) / 100) : 1;
    var sx = (!RM && p.g === 'F' && ms < 340) ? Math.sin(ms / 15) * 13 * (1 - ms / 340) : 0, tilt = p.g === 'F' ? 0.06 : -0.05;
    var x = clamp(p.x, 200, W - 200) + sx, y = p.y - 18 * ease(clamp(a * 1.5, 0, 1)), al = (a < 0.7 ? 1 : 1 - (a - 0.7) / 0.3) * clamp(ms / 50, 0, 1);
    c.save(); c.globalAlpha = al; c.translate(x, y); c.rotate(tilt);
    if (p.g === 'S' && !RM && ms < 650) {             // 後ろの 光の筋(回りながら 伸びて 消える)
      var r = ms / 650, L = 150 + 230 * ease(Math.min(1, r * 2)); c.save(); c.translate(0, -gh * 0.45); c.rotate(r * 0.6); c.globalCompositeOperation = 'lighter'; c.globalAlpha = al * (1 - r) * 0.85;
      for (var i = 0; i < 12; i++) { c.rotate(Math.PI / 6); var gr = c.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, 'rgba(255,220,120,.9)'); gr.addColorStop(1, 'rgba(255,140,30,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(0, -6); c.lineTo(L, -(i % 2 ? 2 : 14)); c.lineTo(L, (i % 2 ? 2 : 14)); c.lineTo(0, 6); c.fill(); }
      c.restore(); }
    c.save(); c.scale(k, k);
    c.drawImage(gl, -gw / 2, top, gw, gH);
    if (ms < 260) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = al * (1 - ms / 260) * (p.g === 'F' ? 0.15 : 0.55); c.drawImage(gl, -gw / 2, top, gw, gH); c.globalCompositeOperation = 'source-over'; c.globalAlpha = al; }   // 着地の 一瞬の 光
    if (!RM && p.g !== 'F' && ms > 130 && ms < 620) {  // 光の帯(字の形の中だけ)
      var im = img['grade_' + p.g]; if (!GSCR) GSCR = mk(8, 8); if (GSCR.width !== gl.width || GSCR.height !== gl.height) { GSCR.width = gl.width; GSCR.height = gl.height; }
      var s2 = GSCR.getContext('2d'), t2 = (ms - 130) / 490, bx = -160 + t2 * (gl.width + 320); s2.globalCompositeOperation = 'source-over'; s2.clearRect(0, 0, gl.width, gl.height); s2.drawImage(im, gl.pad, gl.pad);
      s2.globalCompositeOperation = 'source-in'; var bg = s2.createLinearGradient(bx - 110, 0, bx + 110, gl.height * 0.35); bg.addColorStop(0, 'rgba(255,255,255,0)'); bg.addColorStop(0.5, 'rgba(255,255,250,.95)'); bg.addColorStop(1, 'rgba(255,255,255,0)'); s2.fillStyle = bg; s2.fillRect(0, 0, gl.width, gl.height);
      c.globalCompositeOperation = 'lighter'; c.drawImage(GSCR, -gw / 2, top, gw, gH); c.globalCompositeOperation = 'source-over'; }
    var wd = gradeWord(p.g), ws = 0.82; c.drawImage(wd, -wd.width * ws / 2, 46 - 56 * ws, wd.width * ws, wd.height * ws);
    c.restore();
    if (p.g === 'S' && !RM && ms < 700) {             // 火花(4 つ角の 星が 外へ)
      var rs = G.rng(Math.floor(p.t0) % 9973 + 1), u = ms / 700; c.globalCompositeOperation = 'lighter';
      for (var j = 0; j < 12; j++) { var an = rs() * 6.283, dist = (90 + rs() * 120) * ease(Math.min(1, u * 1.6)), sz = (10 + rs() * 12) * (1 - u), px = Math.cos(an) * dist, py = -gh * 0.45 + Math.sin(an) * dist * 0.8;
        c.fillStyle = 'rgba(255,240,170,' + (0.95 * (1 - u)) + ')'; c.beginPath(); c.moveTo(px, py - sz); c.lineTo(px + sz * 0.22, py - sz * 0.22); c.lineTo(px + sz, py); c.lineTo(px + sz * 0.22, py + sz * 0.22); c.lineTo(px, py + sz); c.lineTo(px - sz * 0.22, py + sz * 0.22); c.lineTo(px - sz, py); c.lineTo(px - sz * 0.22, py - sz * 0.22); c.fill(); }
      c.globalCompositeOperation = 'source-over'; }
    var sub = p.combo >= 2 ? T(p.combo + ' 連', p.combo + ' COMBO') : p.why;
    if (sub) { var cb = p.combo >= 2, fs = cb ? 32 + Math.min(p.combo, 20) * 1.4 : 32; c.font = '900 ' + fs + 'px ' + FONT_UI; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
      if (cb) { c.shadowColor = 'rgba(255,180,50,.95)'; c.shadowBlur = 10 + Math.min(p.combo, 20) * 1.3; }
      c.lineWidth = 9; c.strokeStyle = 'rgba(28,12,6,.85)'; c.strokeText(sub, 0, 96 + fs * 0.3); c.shadowColor = 'transparent'; c.fillStyle = cb ? gstops(c, 96 + fs * 0.3 - fs, 96 + fs * 0.3, GSTY.A.wfill) : '#f1e6d6'; c.fillText(sub, 0, 96 + fs * 0.3); }
    c.restore();
  }
  // 上の帯: 残り時間 / 左 = いくつ できたか(合格の数まで)/ 右 = ドリルの速さの札・破いた数
  function pill(c, x, y, w, h) { c.fillStyle = 'rgba(28,12,6,.74)'; rr(c, x, y, w, h, h / 2); c.fill(); }
  // 熱と チップ(左の 2 段目)+ 火花。熱が 上がると 札が 光り、冷めると 灰色で「冷めた」
  function drawHeat(c, tn, y) {
    var h = run.heat, chips = Math.floor(run.chips), y2 = y + 112, lbl = [T('チップ', 'Chips'), T('熱 ×1.5', 'Heat ×1.5'), T('熱々 ×2', 'Red hot ×2'), T('神ドリル ×3', 'Divine ×3')];
    c.font = '900 34px ' + FONT_UI; c.textBaseline = 'middle'; c.textAlign = 'left';
    var txt = (h ? lbl[h] + '  ' : '') + T('チップ ', 'Chips ') + chips, tw = c.measureText(txt).width, pulse = clamp(1 - (tn - heatT) / 500, 0, 1);
    c.save(); if (h) { c.shadowColor = h >= 3 ? 'rgba(255,200,60,.95)' : 'rgba(255,150,40,.8)'; c.shadowBlur = 14 + 18 * pulse + 6 * h; }
    var gr = c.createLinearGradient(0, y2, 0, y2 + 54); if (h) { gr.addColorStop(0, h >= 3 ? '#fff1a8' : '#ffd25a'); gr.addColorStop(1, h >= 2 ? '#e2561a' : '#c8861a'); } else { gr.addColorStop(0, 'rgba(28,12,6,.74)'); gr.addColorStop(1, 'rgba(28,12,6,.74)'); }
    c.fillStyle = gr; rr(c, 54, y2, tw + 44, 54, 27); c.fill(); c.restore();
    c.fillStyle = h ? '#2a0a04' : '#ffe9a8'; c.fillText(txt, 76, y2 + 28);
    var ca = (tn - coolT) / 1000; if (ca >= 0 && ca < 1) { c.globalAlpha = 1 - ca; c.font = '900 32px ' + FONT_UI; c.fillStyle = '#cfd6de'; c.fillText(T('熱が 冷めた', 'Cooled down'), 76, y2 + 84); c.globalAlpha = 1; }
    if (h && (st === 'PLAY' || st === 'MINI') && !RM && sparks.length < 18 + 8 * h && Math.random() < 0.25 * h) sparks.push({ x: 60 + Math.random() * 960, y: H + 10, vy: -(260 + Math.random() * 300), vx: (Math.random() - 0.5) * 60, t0: tn, life: 1400 + Math.random() * 800, r: 6 + Math.random() * 8 });
    c.save(); c.globalCompositeOperation = 'lighter';
    for (var i = sparks.length - 1; i >= 0; i--) { var p = sparks[i], a = (tn - p.t0) / p.life; if (a >= 1) { sparks.splice(i, 1); continue; } var px = p.x + p.vx * a * p.life / 1000, py = p.y + p.vy * a * p.life / 1000, sz = p.r * (1 - a);
      c.fillStyle = 'rgba(255,' + (200 + 40 * (1 - a) | 0) + ',110,' + (0.8 * (1 - a)) + ')'; c.beginPath(); c.moveTo(px, py - sz); c.lineTo(px + sz * 0.25, py - sz * 0.25); c.lineTo(px + sz, py); c.lineTo(px + sz * 0.25, py + sz * 0.25); c.lineTo(px, py + sz); c.lineTo(px - sz * 0.25, py + sz * 0.25); c.lineTo(px - sz, py); c.lineTo(px - sz * 0.25, py - sz * 0.25); c.fill(); }
    c.restore();
  }
  function drawHud(c, tn) {
    var D = STG[S], y = Math.round(H * 0.045) + 16, i;
    if (D.cfg && D.cfg.pieces) {            // 16 回目: 数字・時間の帯は 出さない。左 = 何の場面か / 右 = 残りの 餃子(白 = まだ・赤 = 済み)
      c.font = '900 40px ' + FONT_UI; c.textBaseline = 'middle'; c.textAlign = 'left';
      var pn = task && task.pt ? '　' + task.n + '/4 ' + T(PTN[task.pt][0], PTN[task.pt][1]) : '', txt = T(D.no[0] + '　' + D.dish[0], D.dish[1]) + pn, tw = c.measureText(txt).width; pill(c, 54, y, tw + 52, 64); c.fillStyle = '#fff'; c.fillText(txt, 80, y + 33);
      var n = game.cfg.pieces, got = game.done.length + game.tears;
      for (i = 0; i < n; i++) { var px = 1000 - (n - 1 - i) * 62, py = y + 32; c.fillStyle = i < got ? RED : 'rgba(28,12,6,.6)'; c.beginPath(); c.ellipse(px, py, 24, 18, 0, 0, 7); c.fill(); c.strokeStyle = i < got ? '#ffd8c8' : 'rgba(255,255,255,.75)'; c.lineWidth = 4; c.stroke(); }
      var ha0 = (tn - hiFlash) / 1400;
      if (ha0 >= 0 && ha0 < 1) { var sc0 = ha0 < 0.15 ? lerp(1.6, 1, ease(ha0 / 0.15)) : 1; c.save(); c.globalAlpha = ha0 < 0.75 ? 1 : 1 - (ha0 - 0.75) / 0.25; c.translate(540, H * 0.36); c.scale(sc0, sc0); c.rotate(-0.06);
        var hg0 = gradeGlyph('H'), hs0 = 170 / hg0.h0, wd0 = gradeWord('H'); c.drawImage(hg0, -hg0.width * hs0 / 2, -110 - hg0.pad * hs0, hg0.width * hs0, hg0.height * hs0); c.drawImage(wd0, -wd0.width * 0.4, 70 - 56 * 0.8, wd0.width * 0.8, wd0.height * 0.8); c.restore(); }
      return;
    }
    var t = tn - T0 - (fake != null ? 0 : 24), left, tot, got, lab;
    var Q2 = stageQuota(D);
    if (D.kind === 'drill') { left = game.left(t); tot = game.TIME; got = game.closed; lab = T(D.count[0], D.count[1]); }
    else if (D.kind === 'prep' && PREP) { var stp = D.steps[PREP.i]; left = mini.g.left(t); tot = mini.g.cfg.time; got = prepCount(); lab = T((PREP.i + 1) + '/3 ' + stp.count[0], (PREP.i + 1) + '/3 ' + stp.count[1]); Q2 = stp.quota; }
    else { left = mini.g.left(t); tot = mini.g.cfg.time; got = mini.g.closed; lab = T(D.count[0], D.count[1]); }
    var k = left / tot;
    c.fillStyle = 'rgba(28,12,6,.74)'; rr(c, 54, y - 6, 972, 30, 15); c.fill();
    if (k > 0.004) { c.fillStyle = k < 0.2 ? RED : PAPER; rr(c, 60, y, Math.max(18, 960 * k), 18, 9); c.fill(); }
    // できた数(合格の数に届くと 赤い地に)
    var ok = got >= Q2, txt = lab + ' ' + got + ' / ' + Q2;
    c.font = '900 40px ' + FONT_UI; var tw = c.measureText(txt).width;
    c.fillStyle = ok ? RED : 'rgba(28,12,6,.74)'; rr(c, 54, y + 36, tw + 48, 60, 30); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(txt, 78, y + 68);
    drawHeat(c, tn, y);
    if (D.kind !== 'drill') return;
    if (D.cfg.limit && game.cur && game.cur.limitT != null && !game.cur.result && st === 'PLAY') {     // 焼き時計 / 回転台: 1 コごとの 残り
      var lp = clamp((game.cur.limitT - t) / game.cfg.limit, 0, 1), by2 = y + 200, bw2 = 520, bx2 = 540 - bw2 / 2;
      c.fillStyle = 'rgba(28,12,6,.74)'; rr(c, bx2 - 8, by2 - 8, bw2 + 16, 40, 20); c.fill();
      var bc = D.id === 'yaki' ? (lp > 0.5 ? '#f2c14e' : lp > 0.2 ? '#d9822b' : '#7a3b12') : (lp > 0.3 ? '#f6e7c8' : RED); c.fillStyle = bc; rr(c, bx2, by2, Math.max(16, bw2 * lp), 24, 12); c.fill();
      c.font = '900 30px ' + FONT_UI; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(D.id === 'yaki' ? T('焼き色', 'Browning') : T('回転台', 'Turntable'), 540, by2 + 62);
    }
    if (D.id === 'yaki' && NA) nCont('sizzle', 'highpass', 0.7, st === 'PLAY' ? 0.035 : 0, 2600, 0.1, 0.1);
    else if (D.id === 'yaki') { SZS = contNoise(SZS, 'highpass', 2600, 0.7); if (SZS) SZS.g.gain.setTargetAtTime(st === 'PLAY' ? 0.035 : 0, AC.currentTime, 0.1); }   // じゅう(焼ける音)
    // ドリルの速さの札: 低速 / 高速 ×1.5(30 秒で 店が開くと 変わる。回している途中なら「次から高速」)
    var hiNow = game.gear() > 1, curHi = game.phase === 'drill' ? game.g0 > 1 : hiNow, pend = hiNow && !curHi;
    // 11-27 12 回目(ユウキさん「高速っていう文字が合ってない」): 日本語は 「低」「高」「速」を 看板の 筆の字(白)で、「×1.5」「次から」は 画面の ゴシック
    var gl = JA ? (curHi ? ['g_kou', 'g_soku'] : pend ? ['g_kou', 'g_soku'] : ['g_tei', 'g_soku']) : null, pre = JA && pend ? '次から' : '', post = curHi ? ' ×1.5' : '';
    var lt = curHi ? 'HIGH ×1.5' : pend ? 'HIGH next' : 'LOW', GH = 42;
    c.font = '900 38px ' + FONT_UI; var gw2 = gl ? gl.reduce(function (a, n) { return a + img[n].width * GH / img[n].height + 4; }, 0) : 0;
    var lw = (gl ? c.measureText(pre + post).width + gw2 : c.measureText(lt).width) + 56, lx = 1026 - lw;
    c.fillStyle = curHi ? RED : pend ? (Math.floor(tn / 180) % 2 ? RED : 'rgba(28,12,6,.74)') : 'rgba(28,12,6,.74)'; rr(c, lx, y + 36, lw, 60, 30); c.fill();
    c.fillStyle = '#fff';
    if (gl) { var cx2 = lx + 28; c.textAlign = 'left'; if (pre) { c.fillText(pre, cx2, y + 68); cx2 += c.measureText(pre).width; } gl.forEach(function (n) { var wg = whiteGlyph(n), ww = wg.width * GH / wg.height; c.drawImage(wg, cx2, y + 66 - GH / 2, ww, GH); cx2 += ww + 4; }); if (post) c.fillText(post, cx2, y + 68); }
    else { c.textAlign = 'center'; c.fillText(lt, lx + lw / 2, y + 68); }
    // 破いた数(3 つで 没収)
    for (i = 0; i < game.TEARS; i++) { var px = lx - 40 - i * 40, py = y + 66; c.fillStyle = i < game.tears ? RED : 'rgba(28,12,6,.5)'; c.beginPath(); c.arc(px, py, 14, 0, 7); c.fill(); if (i < game.tears) { c.strokeStyle = PAPER; c.lineWidth = 4; c.beginPath(); c.moveTo(px - 7, py - 7); c.lineTo(px + 7, py + 7); c.moveTo(px + 7, py - 7); c.lineTo(px - 7, py + 7); c.stroke(); } }
    // 店が開いた瞬間: 真ん中に「高速」の判(1.4 秒)
    var ha = (tn - hiFlash) / 1400;
    if (ha >= 0 && ha < 1) {
      var sc = ha < 0.15 ? lerp(1.6, 1, ease(ha / 0.15)) : 1, al = ha < 0.75 ? 1 : 1 - (ha - 0.75) / 0.25;
      c.save(); c.globalAlpha = al; c.translate(540, H * 0.36); c.scale(sc, sc); c.rotate(-0.06);
      var hg = gradeGlyph('H'), hs = 170 / hg.h0, wd = gradeWord('H');   // 判定の札と 同じ 看板の 筆 + 金 → 朱(日本語・英語 とも 字は 高速、下に HIGH SPEED)
      c.drawImage(hg, -hg.width * hs / 2, -110 - hg.pad * hs, hg.width * hs, hg.height * hs); c.drawImage(wd, -wd.width * 0.8 / 2, 70 - 56 * 0.8, wd.width * 0.8, wd.height * 0.8);
      c.restore();
    }
  }
  // ---- 茹でる ----
  function drawZoom(c, tn) {                         // 厨房の写真のまま 奥の中華鍋へ 寄る(ease-in-out)→ 終わりの 3 割で 寄りの写真を 重ねる
    var b = boil, a = clamp((tn - b.z0) / ZOOM_MS, 0, 1), e = a < 0.5 ? 4 * a * a * a : 1 - Math.pow(-2 * a + 2, 3) / 2, s = bgS(), x0 = bgX();
    var P = { x: x0 + WOK0.x * s, y: WOK0.y * s }, Q = { x: x0 + POTW.cx * s, y: POTW.cy * s }, z = lerp(1, ZOOM_K, e);
    c.save(); c.translate(lerp(P.x, Q.x, e), lerp(P.y, Q.y, e)); c.scale(z, z); c.translate(-P.x, -P.y); c.drawImage(img.kitchen, x0, 0, BGI.w * s, H); c.restore();
    var f = clamp((a - 0.7) / 0.3, 0, 1); if (f > 0) { c.globalAlpha = f; c.drawImage(img.wok_boil, x0, 0, BGI.w * s, H); c.globalAlpha = 1; }
    if (a >= 1 && !b.shown) { b.shown = true; drawBg(); }
  }
  function drawBoil(tn, dt) {
    if (!boil.shown) { drawZoom(fx, tn); return; }
    var c = fx, b = boil, t = tn - b.t0, s = bgS(), i, g, py = Math.round(H * 0.3);
    var wx = bgX() + POTW.cx * s, wy = POTW.cy * s, rx = POTW.rx * s, ry = POTW.ry * s;
    c.save(); c.beginPath(); c.ellipse(wx, wy, rx, ry, 0, 0, 7); c.clip();   // 泡(写真の湯の上に足す)
    for (i = 0; i < 40; i++) { var ph = (tn / (500 + (i * 37) % 400) + i * 0.37) % 1, bx = wx + Math.cos(i * 2.4) * rx * (0.15 + ((i * 53) % 80) / 100), by = wy + Math.sin(i * 2.4) * ry * (0.15 + ((i * 53) % 80) / 100), br = 4 + ph * (7 + (i % 5) * 3);
      c.strokeStyle = 'rgba(255,255,255,' + 0.7 * (1 - ph) + ')'; c.lineWidth = 2.5; c.beginPath(); c.arc(bx, by, br, 0, 7); c.stroke(); c.fillStyle = 'rgba(255,255,255,' + 0.16 * (1 - ph) + ')'; c.fill(); }
    c.restore();
    if (t - b.bub > 130 && st === 'BOIL') { b.bub = t; play('bubble'); }
    // 餃子
    var order = b.items.slice().sort(function (a, z) { return a.y - z.y; }), sc = b.items.length > 12 ? 0.74 : 0.9;
    for (i = 0; i < order.length; i++) {
      var it = order[i], k = (t - it.drop) / 330; if (k < 0) continue;
      var ix = wx + it.x * rx, iy = wy + it.y * ry, bob = Math.sin(tn / 300 + it.ph) * 4, fall = k < 1 ? (1 - k * k) * -(iy + 200) : 0;
      if (k >= 1 && !it.landed) { it.landed = true; play('plop'); haptic('plop'); it.landT = t; }
      var opened = it.open && it.landed && t - it.landT > 620;
      if (it.landed && !it.judged && t - it.landT > 620) { it.judged = true; if (it.open) { b.opened++; play('open'); haptic('open'); grade('F', ix, iy - 60, T('開いた', 'Burst')); } else { b.shut++; play('stay'); } }
      if (it.landed) { var rk = clamp((t - it.landT) / 500, 0, 1); c.strokeStyle = 'rgba(255,255,255,' + 0.7 * (1 - rk) + ')'; c.lineWidth = 4; c.beginPath(); c.ellipse(ix, iy + 10, 60 + rk * 70, (60 + rk * 70) * 0.5, 0, 0, 7); c.stroke(); }
      if (it.landed) { c.fillStyle = 'rgba(20,30,34,.2)'; c.beginPath(); c.ellipse(ix + 6, iy + 14, 92 * sc, 44 * sc, 0, 0, 7); c.fill(); }
      c.save(); c.translate(ix, iy + bob + fall); c.scale(sc, sc);
      if (opened) { var ok2 = ease((t - it.landT - 620) / 220), os = lerp(0.9, 1, ok2); c.scale(os, os); c.rotate(it.ph); var oh = 240 * img.dumpling_open.height / img.dumpling_open.width; c.drawImage(img.dumpling_open, -120, -oh / 2, 240, oh); }
      else { c.rotate(Math.sin(it.ph * 3) * 0.5); c.drawImage(it.cv, -105, -110, 210, 140); }
      c.restore();
    }
    // 湯気
    for (i = 0; i < 7; i++) { var sp = ((tn / 2600 + i / 7) % 1), sxp = wx + Math.sin(i * 1.9 + tn / 1700) * rx * 0.6, syp = wy - 40 - sp * 560, sr = 110 + sp * 150;
      g = c.createRadialGradient(sxp, syp, 0, sxp, syp, sr); g.addColorStop(0, 'rgba(255,255,255,' + 0.2 * Math.sin(sp * Math.PI) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(sxp - sr, syp - sr, sr * 2, sr * 2); }
    drawPops(c, tn);
    if (st === 'BOIL') {                              // 数え上げ
      // 数え上げの札(11-27: 「開かなかった」が 分かりにくい → 茹で上がり ◯コ + 小さく 開いた ◯コ)
      var yy = Math.round(H * 0.2), num = String(b.shut + (t > 600 ? b.extraShut : 0));
      c.save(); c.shadowColor = 'rgba(20,4,0,.45)'; c.shadowBlur = 24; c.shadowOffsetY = 10; c.fillStyle = PAPER; rr(c, 310, yy - 250, 460, 350, 6); c.fill(); c.restore();
      c.fillStyle = RED; c.fillRect(310, yy - 250, 460, 14);
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = '700 46px ' + FONT_UI; c.fillStyle = INK; c.fillText(({ ebi: T('蒸し上がり', 'Steamed'), yaki: T('焼き上がり', 'Fried') })[STG[S].id] || T('茹で上がり', 'Cooked'), 540, yy - 172);
      c.font = '900 168px ' + FONT_UI; var nw = c.measureText(num).width; c.fillStyle = RED; c.fillText(num, 540 - (JA ? 22 : 0), yy + 2);
      if (JA) { c.font = '700 54px ' + FONT_UI; c.fillStyle = INK; c.textAlign = 'left'; c.fillText('コ', 540 - 22 + nw / 2 + 6, yy + 2); c.textAlign = 'center'; }
      c.font = '700 38px ' + FONT_UI; c.fillStyle = 'rgba(35,26,20,.7)'; c.fillText(T('開いた ' + b.opened + ' コ', 'Burst ' + b.opened), 540, yy + 70);
    }
  }

  // ================= 工具の絵(コードで描く。工具掛けと 2・3 面で 同じ形を使う)=================
  // どれも (0, 0) を中心に 幅 300 ほど。mode = 'real'(色・光)/ 'line'(工具掛けに 白で描いた 輪郭 = まだ持っていない)
  function lg(c, x0, y0, x1, y1, stops) { var g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function rrP(x, y, w, h, r) { var p = new Path2D(); p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r); p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath(); return p; }
  function polyP(pts) { var p = new Path2D(); p.moveTo(pts[0], pts[1]); for (var i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]); p.closePath(); return p; }
  var STEEL = [[0, '#f4f6f8'], [0.45, '#c3c9ce'], [0.55, '#9aa1a8'], [1, '#e1e5e8']], BLACK = [[0, '#4a4a4c'], [0.5, '#1d1d1f'], [1, '#0c0c0d']], TEAL = [[0, '#3cc2bd'], [0.45, '#14918d'], [1, '#0a5f5c']];
  // 部品 = [Path2D, 色の作り方(c) → style]
  // 工具の写真(11-27: 工具は ぜんぶ 写真。工具掛けにも 写真を 掛ける)。mode 0 = 本物 / 1 = 黒い影(まだ)/ 2 = 薄い影(前の注文のあと)
  var TOOLIMG = { drill: 'drill', smash: 'hand_hammer', staple: 'hand_stapler', cut: 'hand_cutter', caulk: 'hand_caulk', kanna: 'hand_kanna', saw: 'hand_saw', crank: 'crank_full' }, SIL = {};
  function toolImg(k) { var n = TOOLIMG[k]; if (n === 'crank_full') { if (!SIL.crank_full) { var a = img.crank_body, cv = mk(a.width, a.height), cc = cv.getContext('2d'); cc.drawImage(img.crank_body, 0, 0); cc.drawImage(img.crank_wheel, 0, 0); cc.drawImage(img.crank_hand, 0, 0); SIL.crank_full = cv; } return SIL.crank_full; }
    if (n === 'hand_cutter') { if (!SIL.cutter_top) { var cv4 = mk(700, 578); cv4.getContext('2d').drawImage(img.hand_cutter, 0, 0); SIL.cutter_top = cv4; } return SIL.cutter_top; }
    if (n === 'hand_stapler') { if (!SIL.stapler_top) { var cv3 = mk(760, 1186); cv3.getContext('2d').drawImage(img.hand_stapler, 0, 0); SIL.stapler_top = cv3; } return SIL.stapler_top; }   // 工具掛けには 前と同じ 枠(腕の 描き足しは 切る)
    if (n === 'hand_kanna') { if (!SIL.kanna_top) { var cv2 = mk(1000, 520); cv2.getContext('2d').drawImage(img.hand_kanna, -100, 0); SIL.kanna_top = cv2; } return SIL.kanna_top; }   // 工具掛けには 手首まで(腕の長い写真は 切る)
    return img[n]; }
  function drawBookPhoto(c, n, cx, cy, bw, bh, mode) {
    var im = n === 'hand_stapler' ? toolImg('staple') : img[n]; if (!im) return; var sc = Math.min(bw / im.width, bh / im.height), w = im.width * sc, h = im.height * sc;
    c.save(); if (mode) { c.globalAlpha = mode === 1 ? 0.55 : 0.28; if (!SIL['b_' + n]) { var cv = mk(im.width, im.height), cc = cv.getContext('2d'); cc.drawImage(im, 0, 0); cc.globalCompositeOperation = 'source-in'; cc.fillStyle = '#2a1a0e'; cc.fillRect(0, 0, cv.width, cv.height); SIL['b_' + n] = cv; } c.drawImage(SIL['b_' + n], cx - w / 2, cy - h / 2, w, h); }
    else { c.shadowColor = 'rgba(30,14,4,.5)'; c.shadowBlur = 14; c.shadowOffsetX = 5; c.shadowOffsetY = 9; c.drawImage(im, cx - w / 2, cy - h / 2, w, h); }
    c.restore();
  }
  function silhouette(k) { if (SIL['s_' + k]) return SIL['s_' + k]; var im = toolImg(k), cv = mk(im.width, im.height), cc = cv.getContext('2d'); cc.drawImage(im, 0, 0); cc.globalCompositeOperation = 'source-in'; cc.fillStyle = '#2a1a0e'; cc.fillRect(0, 0, cv.width, cv.height); return (SIL['s_' + k] = cv); }
  function drawToolPhoto(c, k, cx, cy, bw, bh, mode) {
    var im = toolImg(k), sc = Math.min(bw / im.width, bh / im.height), w = im.width * sc, h = im.height * sc;
    c.save(); if (mode) { c.globalAlpha = mode === 1 ? 0.55 : 0.28; c.drawImage(silhouette(k), cx - w / 2, cy - h / 2, w, h); }
    else { c.shadowColor = 'rgba(30,14,4,.5)'; c.shadowBlur = 14; c.shadowOffsetX = 5; c.shadowOffsetY = 9; c.drawImage(im, cx - w / 2, cy - h / 2, w, h); }
    c.restore();
  }
  // 切れた腕を 画面の外まで のばす(絵の下の辺の 1 行を 斜めに 引きのばす)。sh = 斜めの量(右下 +)
  function armDown(c, im, ox, oy, w, h, sh, x0, x1) { x0 = x0 || 0; x1 = x1 || im.width; c.save(); c.translate(ox + x0 * w / im.width, oy + h - 2); c.transform(1, 0, sh, 1, 0, 0); c.drawImage(im, x0, im.height - 3, x1 - x0, 3, 0, 0, (x1 - x0) * w / im.width, 1200); c.restore(); }
  function armRight(c, im, ox, oy, w, h, sh) { c.save(); c.translate(ox + w - 2, oy); c.transform(1, sh, 0, 1, 0, 0); c.drawImage(im, im.width - 3, 0, 3, im.height, 0, 0, 1200, h); c.restore(); }
  // ================= 工具掛け(肩書き・工具・各皿の最高)=================
  var boardEl = $('board'), pegc = $('pegc'), pg = pegc.getContext('2d'), boardSel = 0, promo = null, boardRAF = 0;
  var SLOTS = [];    // 6 枠(上 3 = 今ある注文、下 3 = この先)
  function boardOpen(on, promoStage) {
    if (!on) { if (boardEl.classList.contains('on')) { boardEl.classList.remove('on'); promo = null; } return; }
    audioOn(); boardEl.classList.add('on');
    boardSel = promoStage != null ? promoStage : (st === 'RESULT' ? S : Math.max(0, nextStage()));
    promo = promoStage != null ? { s: promoStage, t0: now(), from: promoFrom, flipped: false } : null;
    if (promo) { play('peg'); }
    $('b-close').textContent = promo ? T('つづける', 'Continue') : T('閉じる', 'Close');
    boardText(); if (!boardRAF) boardRAF = requestAnimationFrame(boardLoop);
    $('b-close').focus({ preventScroll: true });
  }
  function boardText() {
    var n = promo && !promo.flipped ? promo.from : lvNow();
    $('b-title').querySelector('b').textContent = T('餃子帳', 'Gyoza book'); $('b-title').querySelector('span').textContent = 'Lv.' + (n + 1) + ' ' + T(LV[n][0], LV[n][1]);
    var ld = $('ladder'); ld.innerHTML = ''; LV.forEach(function (l, i) { var sp = document.createElement('span'); sp.textContent = T(l[0], l[1]); if (i <= n) sp.className = 'got'; if (i === n) sp.className = 'got now'; ld.appendChild(sp); });
    var i = boardSel, note = $('b-note'), bp = $('b-play');
    if (promo) { note.textContent = T(STG[promo.s].dish[0] + 'を 餃子帳に 書いた', 'Added ' + STG[promo.s].dish[1] + ' to the gyoza book'); bp.hidden = true; return; }
    bp.hidden = false;
    if (i < STG.length) {
      var D = STG[i]; note.textContent = T(D.tool[0] + '　' + D.dish[0] + (PROG.best[i] ? '  最高 ' + PROG.best[i] + ' ' + D.unit[0] : ''), D.tool[1] + ' — ' + D.dish[1] + (PROG.best[i] ? '  Best ' + PROG.best[i] : ''));
      bp.disabled = !unlocked(i); bp.textContent = unlocked(i) ? T('この注文をやる', 'Take this order') : T('前の注文に 合格すると 出る', 'Pass the order before');
      bp.style.opacity = unlocked(i) ? '' : '.45';
    } else { var F = FUTURE[i - STG.length]; note.textContent = T('準備中　' + F.dish[0] + '(' + F.tool[0] + ')', 'Coming soon — ' + F.dish[1] + ' (' + F.tool[1].toLowerCase() + ')'); bp.disabled = true; bp.style.opacity = '.45'; bp.textContent = T('宴会の日に', 'On banquet day'); }
  }
  function boardLoop() {
    boardRAF = 0; if (!boardEl.classList.contains('on')) return;
    var r = pegc.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (w < 10) { boardRAF = requestAnimationFrame(boardLoop); return; }
    if (pegc.width !== w || pegc.height !== h) { pegc.width = w; pegc.height = h; }
    var c = pg, BW = 900, BH = 900, k = w / BW, tn = now(); c.setTransform(k, 0, 0, h / BH, 0, 0);
    // 有孔ボード(茶色の板に 穴の列)
    c.drawImage(img.pegboard, 0, 0, BW, BH);                      // 有孔ボード(写真)
    if (promo && !promo.flipped && tn - promo.t0 > 950) { promo.flipped = true; play('promo'); haptic('promo'); boardText(); var sp = $('b-title').querySelector('span'); sp.classList.remove('flip'); void sp.offsetWidth; sp.classList.add('flip'); }
    for (var i = 0; i < STG.length; i++) {            // 餃子帳 = 9 枠(3 × 3)。餃子の 写真(まだ = 黒い影)。金の札 = その面で 優 9 割以上
      var col = i % 3, row = Math.floor(i / 3), cx = 150 + col * 300, cy = 118 + row * 296, has = PROG.clear[i];
      if (i === boardSel && !promo) { c.strokeStyle = '#fff'; c.lineWidth = 6; rr(c, cx - 140, cy - 108, 280, 286, 10); c.stroke(); }
      var drop = 0;
      if (promo && promo.s === i) { var a = (tn - promo.t0) / 700; drop = a < 1 ? -200 * Math.pow(1 - a, 2) * Math.cos(a * 9) : 0; }
      drawBookPhoto(c, BOOK[i], cx, cy + 20 + drop, 230, 150, has || (promo && promo.s === i) ? 0 : unlocked(i) ? 1 : 2);
      c.save(); c.translate(cx, cy + 136); c.rotate((i % 2 ? 1 : -1) * 0.02);
      c.shadowColor = 'rgba(30,14,4,.4)'; c.shadowBlur = 10; c.shadowOffsetY = 5; c.fillStyle = GOLDC[i] ? '#f6d77a' : PAPER; c.fillRect(-130, -36, 260, 80); c.shadowColor = 'transparent';
      c.fillStyle = RED; c.fillRect(-130, -36, 260, 7);
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = INK;
      var nm = T(STG[i].dish[0], STG[i].dish[1]);
      c.font = '900 ' + (JA ? (nm.length > 7 ? 21 : 25) : 18) + 'px ' + FONT_UI; c.fillText(nm, 0, -2, 248);
      c.font = '700 22px ' + FONT_UI; c.fillStyle = has ? RED : 'rgba(35,26,20,.5)';
      c.fillText(has ? T('最高 ' + PROG.best[i] + ' ' + STG[i].unit[0], 'Best ' + PROG.best[i]) : unlocked(i) ? T('まだ', 'Not yet') : T('前の注文のあと', 'Locked'), 0, 30, 248);
      c.restore();
    }
    boardRAF = requestAnimationFrame(boardLoop);
  }
  pegc.addEventListener('pointerdown', function (e) {
    if (promo) { promo.t0 = -1e9; return; }                  // 昇格の場面は 押すと 先送り
    var r = pegc.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 900, y = (e.clientY - r.top) / r.height * 900, i = Math.min(2, Math.floor(x / 300)) + 3 * Math.min(2, Math.floor(y / 300));
    boardSel = i; haptic('ui'); boardText();
  });
  $('b-close').addEventListener('click', function () { haptic('ui'); if (promo) { promo.t0 = -1e9; if (!promo.flipped) return; } boardOpen(false); if (st === 'TITLE') fillTitle(); });
  $('b-play').addEventListener('click', function () { if (boardSel < STG.length && unlocked(boardSel)) openCard(boardSel); });
  boardEl.addEventListener('pointerdown', function (e) { if (e.target === boardEl) { if (promo) promo.t0 = -1e9; else boardOpen(false); } });

  // ================= 2 面: ホッチキスで 春巻を 3 か所 留める(奥の厨房)=================
  var GT = window.GZTools, RV = 0.32;
  // 餃子工場(三皿目): ベルトが だんだん 速く(1 コの 間隔が 縮む)。印 3 つは とじ目の 上に 近く 並ぶ
  var FACTORY = { time: 36000, quota: 6, top: 12, win: 150, good: 60, phases: [{ from: 0, period: 2700, marks: [1300, 1580, 1860], thick: 0 }, { from: 12000, period: 2250, marks: [1200, 1450, 1700], thick: 0 }, { from: 24000, period: 1850, marks: [1100, 1320, 1540], thick: 0 }] };                  // 春巻が流れる速さ(px/ms)
  function kitchenPlate() { var s = bgS(); return { x: bgX() + 600 * s, y: 1310 * s, rx: 300 * s, ry: 226 * s }; }   // 厨房の写真の 大皿(目で測った値)
  function stapleStart(sd, D) { return { kind: 'staple', g: new GT.Staple(sd, D && D.id === 'factory' ? FACTORY : undefined), arm: new Spring(900, 30, 0), staples: {}, fly: [], plate: [], off: [], endAt: 0 }; }
  function stapleY() { return Math.round(H * 0.83); }
  var MX = 330;                                        // ホッチキスの口の x
  function markX(m, t) { return MX + (t - m.at) * RV; }
  function rollSpan(r, t) { var xs = r.marks.map(function (m) { return markX(m, t); }); return { a: Math.min.apply(null, xs) - 118, b: Math.max.apply(null, xs) + 118 }; }
  function porkPat(c) { return c.createPattern(img.pork, 'repeat'); }   // 餡 = 挽き肉の 写真を 敷きつめる
  function drawRoll(c, r, a, b, y, R, t, st0) {        // 春巻 1 本(写真 roll。横に のばして 長さを合わせる)。a・b = 左右の端、y = 中心
    var len = b - a, h = R * 2.2, fac = STG[S] && STG[S].id === 'factory', sy = y - R * 0.5;   // 針を 打つ 高さ(とじ目の すぐ下)
    if (fac) { var dim = img.dumpling, dw = len + 30, dh = dw * dim.height / dim.width; c.save(); c.shadowColor = 'rgba(30,20,10,.4)'; c.shadowBlur = 18; c.shadowOffsetY = 10; c.drawImage(dim, a - 15, y - dh * 0.55, dw, dh); c.restore(); sy = y - dh * 0.55 + dh * 0.18; }   // 餃子工場: 流れてくる 餃子(とじ目 = 上の縁)
    else { c.save(); c.shadowColor = 'rgba(30,20,10,.4)'; c.shadowBlur = 18; c.shadowOffsetY = 10; c.drawImage(img.roll, a - 6, y - h / 2, len + 12, h); c.restore(); }
    for (var k = 0; k < r.marks.length; k++) {
      var m = r.marks[k], mx = a + (len / 2) + (st0 ? st0[k] : markX(m, t) - (a + b) / 2);
      if (m.hit === 'hit' || m.hit === 'perfect') { c.save(); c.shadowColor = 'rgba(40,24,8,.45)'; c.shadowBlur = 4; c.shadowOffsetY = 3; c.drawImage(img.staple, mx - 30, sy - 7, 60, 14); c.restore(); }   // 針(写真)
      else {                                           // 朱の印(打つ所の 目印 = UI)
        c.strokeStyle = m.hit === 'miss' ? 'rgba(120,90,60,.6)' : RED; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(mx, sy - 24); c.lineTo(mx, sy + 20); c.stroke(); c.lineCap = 'butt';
      }
    }
    if (r.result === 'spoiled') {                      // はみ出た具(挽き肉の 写真)
      c.save(); c.fillStyle = porkPat(c); [[b + 6, y + 6, 28, 18, 0.3], [a - 4, y + 10, 22, 14, 0.5]].forEach(function (q) { c.beginPath(); c.ellipse(q[0], q[1], q[2], q[3], q[4], 0, 7); c.fill(); }); c.restore();
    }
  }
  // 大きいホッチキスを 自分の右手で 押さえている写真(hand_stapler。760 幅。腕は 奥へ、口は 手前)。口の下の辺 = 絵の (160, 800)
  var HSP = { k: 0.95, ox: 160, oy: 800, w0: 760 };       // cut = これより右は 手首・腕(春巻の 上に重ねる)
  function staplerAt(y, R, down) { return { x: MX - HSP.ox * HSP.k, y: y - R - HSP.oy * HSP.k + 6 + down * 16 }; }
  function drawStaplerBase(c, y, R, down) {            // 先に 全部を描く(台の前の辺は このあと 春巻に隠れる)
    var p = staplerAt(y, R, down), im = img.hand_stapler, w = im.width * HSP.k, h = im.height * HSP.k;
    c.save(); c.shadowColor = 'rgba(20,8,2,.45)'; c.shadowBlur = 30; c.shadowOffsetY = 18; c.drawImage(im, p.x, p.y, w, h); c.restore();   // 腕は 写真(11-27 12 回目に 描き足した)
  }
  function drawStapler(c, y, R, down) {               // 春巻の上に もう一度: 口より上 と 手首から右(腕は 春巻より 上にある)
    var p = staplerAt(y, R, down), im = img.hand_stapler, k = HSP.k, w = im.width * k, h = im.height * k;
    // 11-27 12 回目(ユウキさん「手前側は上に被さってるのに、下は中に入っちゃってる」): 台(口より下)は ぜんぶ 春巻の下、口より上の 本体と 手・腕(写真の 肌の層 stapler_hand)は ぜんぶ 春巻の上
    var jy = p.y + HSP.oy * k;
    c.save(); var sg = c.createRadialGradient(MX + 8, jy + 10, 4, MX + 8, jy + 10, 70); sg.addColorStop(0, 'rgba(20,10,4,.42)'); sg.addColorStop(1, 'rgba(20,10,4,0)'); c.fillStyle = sg; c.beginPath(); c.ellipse(MX + 8, jy + 10, 80, 22, 0, 0, 7); c.fill(); c.restore();   // 口が 春巻に 落とす 影
    c.save(); c.beginPath(); c.rect(p.x - 10, p.y - 10, HSP.w0 * k + 20, HSP.oy * k + 10); c.clip(); c.drawImage(im, p.x, p.y, w, h); c.restore();
    c.drawImage(img.stapler_hand, p.x, p.y, w, h);
  }
  function stapleFrame(tn, dt) {
    var M = mini, g = M.g, t = tn - T0 - (fake != null ? 0 : 24), y = stapleY(), c = fx, i;
    if (st === 'MINI') handleMini(g.advance(t));
    var down = M.arm.step(dt);
    // 皿(写真の大皿)の上の 留まった春巻
    for (i = 0; i < M.plate.length; i++) { var p = M.plate[i]; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(0.5, 0.5); drawRoll(c, p.r, -p.len / 2, p.len / 2, 0, p.R, 0, p.st); c.restore(); }
    // 台の上を 流れる春巻
    drawStaplerBase(c, y, 78, clamp(down, 0, 1.3));
    for (i = 0; i < g.rolls.length; i++) {
      var r = g.rolls[i], R = r.thick ? 92 : 78; if (r.gone && r.result === 'closed') continue;
      var sp = rollSpan(r, t); if (sp.a > W + 40) continue; drawRoll(c, r, sp.a, sp.b, y, R, t);
    }
    // 皿へ 飛んでいく春巻
    for (i = M.fly.length - 1; i >= 0; i--) { var f = M.fly[i], a = clamp((tn - f.t0) / 520, 0, 1), e = ease(a), fxp = lerp(f.x0, f.x1, e), fyp = lerp(f.y0, f.y1, e) - Math.sin(a * Math.PI) * 220, s = lerp(1, 0.5, e);
      c.save(); c.translate(fxp, fyp); c.rotate(f.rot * e); c.scale(s, s); drawRoll(c, f.r, -f.len / 2, f.len / 2, 0, f.R, 0, f.st); c.restore();
      if (a >= 1) { M.plate.push({ r: f.r, x: f.x1, y: f.y1, rot: f.rot, len: f.len, R: f.R, st: f.st }); M.fly.splice(i, 1); play('plate'); haptic('plate'); } }
    drawStapler(c, y, 78, clamp(down, 0, 1.3));
    drawPops(c, tn); if (st === 'MINI' || st === 'MINI_END') drawHud(c, tn);
  }
  function handleMini(evs) {
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i];
      if (PREP && STG[S].kind === 'prep' && mini) {
        if (e.type === 'end' && e.kind !== 'idle') { PREP.nextT = now() + 600; continue; }            // 工程の 時間切れ → 次の工程へ
        SCN[mini.kind].ev(e);
        if (!PREP.nextT && prepCount() >= PREP.D.steps[PREP.i].quota) PREP.nextT = now() + 900;      // 数が そろったら 早めに 次へ
        continue;
      }
      SCN[mini.kind].ev(e);
    }
  }
  function stapleEv(e) {
    var M = mini, y = stapleY();
    if (e.type === 'spawn') play('roll');
    else if (e.type === 'judge') {
      if (e.grade === 'perfect' || e.grade === 'hit') { play('staple'); haptic('staple'); M.arm.x = 1.15; M.arm.v = 0; grade(e.grade === 'perfect' ? 'S' : 'A', MX + 230, y - 250); puff(MX, y - 30, 3, 80); hintEl.classList.remove('on'); }
      else if (e.grade === 'air') { play('air'); haptic('air'); M.arm.x = 1.15; M.arm.v = 0; grade('F', MX + 230, y - 250, T('空打ち', 'Empty')); hintEl.classList.remove('on'); }
      else grade('F', MX + 230, y - 250, T('おそい', 'Too late'));
    } else if (e.type === 'roll') { if (e.result === 'spoiled') { play('spoil'); haptic('loose'); var sp = rollSpan(e.roll, e.t); grade('F', clamp((sp.a + sp.b) / 2, 200, 880), y + 170, T('具がはみ出た', 'Burst')); } }
    else if (e.type === 'leave' && e.roll.result === 'closed') {
      var r = e.roll, s = rollSpan(r, e.t), n = M.plate.length + M.fly.length, P = kitchenPlate(), col = n % 3, row = Math.floor(n / 3) % 3, R = r.thick ? 92 : 78;
      var st0 = r.marks.map(function (m) { return markX(m, e.t) - (s.a + s.b) / 2; });
      M.fly.push({ r: r, t0: now(), x0: (s.a + s.b) / 2, y0: y, x1: P.x + P.rx * (0.05 + col * 0.24) + row * 14, y1: P.y - P.ry * (0.62 - row * 0.2), rot: -0.5 + col * 0.06, len: s.b - s.a, R: R, st: st0 }); play('slide');
    } else if (e.type === 'stage') { play('boss'); if (STG[S].id === 'factory') say(e.stage >= 2 ? T('大将「最高速や！」', 'Chef: "Top speed!"') : T('大将「ベルトを 速くするで」', 'Chef: "Speeding up the belt!"'), 2000); else say(T('常連「端まで 具を 入れて！ 太巻きで」', 'Regular: "Fill them to the ends! Fat ones!"'), 2400); bgmLayer(e.stage); }
    else if (e.type === 'timeup') play('whistle');
    else if (e.type === 'end') finishMini(e.kind);
  }

  // ================= 3 面: 金尺に カッターを当てて 干し豆腐を 細切り(奥の厨房)=================
  function cutY() { return Math.round(H * 0.77); }
  function cutStart(sd) { return { kind: 'cut', g: new GT.Cut(sd), sheetAt: 0, strips: [], plate: [], fly: [], cuts: [], last: null, spd: 0, tex: null, sheetIn: -1e9 }; }
  function drawRuler(c, a, b, side) {                  // 金尺(写真 ruler。目盛りの縁 = 切る線。尺は 線の 片側に寝る)
    var ang = Math.atan2(b.y - a.y, b.x - a.x), L = Math.hypot(b.x - a.x, b.y - a.y), im = img.ruler, hh = 66, sw = Math.min(im.width, (L + 80) * im.height / hh);
    c.save(); c.translate(a.x, a.y); c.rotate(ang); c.scale(1, -side); c.shadowColor = 'rgba(30,20,10,.4)'; c.shadowBlur = 10; c.shadowOffsetY = -side * 6;
    c.drawImage(im, 0, 0, sw, im.height, -40, 0, L + 80, hh); c.restore();
  }
  // カッターを ペンのように持つ 自分の右手(hand_cutter。700 幅。刃先 = 絵の (1, 20))。向きは 変えず、刃先を 指の所へ
  var CUTOFF = { x: -115, y: -80 };                    // 刃先 = 指 + CUTOFF(手の写真の 親指の あたりを 指で 持つ)
  function lerpP(a, b, u) { return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
  function cutEnds(L) {                                 // 刃の 通り道の 両端(板の外)と そこへ 刃先を 置くための 指の 位置(画面の中に 収める)
    var dx = (L.b.x - L.a.x), dy = (L.b.y - L.a.y), n = Math.hypot(dx, dy); dx /= n; dy /= n;
    var ta = { x: L.a.x - dx * 150, y: L.a.y - dy * 150 }, tb = { x: L.b.x + dx * 80, y: L.b.y + dy * 80 };
    function fing(p) { return { x: clamp(p.x - CUTOFF.x, 50, W - 50), y: clamp(p.y - CUTOFF.y, 80, H - 60) }; }
    return { ta: ta, tb: tb, fa: fing(ta), fb: fing(tb) };
  }
  function stripImg(c, len, w, n) { var im = img.tofu, sy = 40 + (n * 97) % (im.height - 120); c.save(); c.shadowColor = 'rgba(30,20,10,.35)'; c.shadowBlur = 6; c.shadowOffsetY = 3; c.drawImage(im, 30, sy, im.width - 60, Math.max(6, w * 0.6), -len / 2, -w / 2, len, w); c.restore(); }   // 細切り = 干し豆腐の 写真の 細い帯
  function drawCutHand(c, x, y) {
    var im = img.hand_cutter, k = 1.05, w = im.width * k, h = im.height * k, ox = x - 1 * k, oy = y - 20 * k;
    c.save(); c.shadowColor = 'rgba(20,8,2,.4)'; c.shadowBlur = 24; c.shadowOffsetX = 10; c.shadowOffsetY = 22; c.drawImage(im, ox, oy, w, h); c.restore();
  }
  function drawCutter(c, x, y, ang, k) {               // カッター(黄色の柄 + 折れる刃)。(x, y) = 刃先
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(k, k);
    c.fillStyle = 'rgba(30,20,10,.3)'; c.beginPath(); c.ellipse(-150, 26, 130, 16, 0, 0, 7); c.fill();
    c.fillStyle = lg(c, 0, -6, 0, 8, STEEL); c.fill(polyP([0, 0, -64, -10, -64, 14, -6, 6]));
    c.fillStyle = lg(c, 0, -20, 0, 22, [[0, '#ffd84a'], [0.5, '#f0b81a'], [1, '#a87808']]); c.fill(rrP(-260, -20, 200, 40, 12));
    c.fillStyle = '#262626'; c.fillRect(-150, -24, 36, 10);
    c.restore();
  }
  function cutFrame(tn, dt) {
    var M = mini, g = M.g, t = tn - T0 - (fake != null ? 0 : 24), cy = cutY(), c = fx, i, L;
    if (st === 'MINI') handleMini(g.advance(t));
    if (!M.tex) M.tex = img.tofu;
    // 皿の上の 細切り(山になっていく)
    var P = kitchenPlate();
    for (i = 0; i < M.plate.length; i++) { var q = M.plate[i], qx0 = P.x + q.x0 * P.rx, qy0 = P.y + q.y0 * P.ry, qx1 = P.x + q.x1 * P.rx, qy1 = P.y + q.y1 * P.ry; c.save(); c.translate((qx0 + qx1) / 2, (qy0 + qy1) / 2); c.rotate(Math.atan2(qy1 - qy0, qx1 - qx0)); stripImg(c, Math.hypot(qx1 - qx0, qy1 - qy0), 12, i); c.restore(); }
    // 板(区間が変わると 新しい板が 右から すべってくる)
    var ph = g.phase(), ang = ph.dir === 'h' ? 0 : ph.dir === 'v' ? Math.PI / 2 : Math.PI / 4, sIn = clamp((tn - M.sheetIn) / 420, 0, 1), sx0 = (1 - ease(sIn)) * 900;
    c.save(); c.translate(540 + sx0, cy); c.rotate(ang);
    var S0 = 300; c.save(); c.shadowColor = 'rgba(30,20,10,.4)'; c.shadowBlur = 18; c.shadowOffsetY = 10; c.drawImage(M.tex, -S0, -S0, S0 * 2, S0 * 2); c.restore();
    c.strokeStyle = 'rgba(110,80,40,.7)'; c.lineWidth = 2.5; for (i = 0; i < M.cuts.length; i++) { c.beginPath(); c.moveTo(-S0, M.cuts[i]); c.lineTo(S0, M.cuts[i]); c.stroke(); }
    c.restore();
    // 金尺(次に切る所)。11-27 12 回目: 線 = 板の 端から端。刃の 通り道(点線)は 板の外まで、指を置く 印(輪)も 板の外。刃先は 指から CUTOFF だけ 左上(指で 切る所が 隠れない)
    L = g.line(cy); var ready = g.ready(t) && st === 'MINI', s = g.stroke, ex = cutEnds(L);
    if (sIn >= 1) {
      drawRuler(c, L.a, L.b, -1);
      c.save(); c.setLineDash([14, 12]); c.lineDashOffset = -tn / 30; c.strokeStyle = 'rgba(200,36,27,.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(ex.ta.x, ex.ta.y); c.lineTo(ex.tb.x, ex.tb.y); c.stroke(); c.restore();   // 刃の 通り道
      if (g.cov) { var P0 = lerpP(L.a, L.b, g.cov.lo), P1 = lerpP(L.a, L.b, g.cov.hi); c.strokeStyle = 'rgba(70,46,18,.9)'; c.lineWidth = 4; c.beginPath(); c.moveTo(P0.x, P0.y); c.lineTo(P1.x, P1.y); c.stroke(); c.strokeStyle = 'rgba(255,250,235,.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(P0.x, P0.y - 2); c.lineTo(P1.x, P1.y - 2); c.stroke(); }   // ここまで 切れた(のびていく)
    }
    if (ready && !s && sIn >= 1) {                       // 指を 置く 印(両端。板の外)
      var pu = 0.5 + 0.5 * Math.sin(tn / 160);
      [ex.fa, ex.fb].forEach(function (p) { c.fillStyle = 'rgba(200,36,27,' + (0.18 + 0.12 * pu) + ')'; c.beginPath(); c.arc(p.x, p.y, 38 + pu * 6, 0, 7); c.fill(); c.strokeStyle = 'rgba(200,36,27,' + (0.6 + 0.4 * pu) + ')'; c.lineWidth = 6; c.beginPath(); c.arc(p.x, p.y, 38 + pu * 6, 0, 7); c.stroke(); });
    }
    // 引いている間: 刃先が 指に ついてくる + 音 / ふるえ。まだ 1 本も 切っていない時は 手が 通り道を なぞって 見せる
    if (s && M.last) {
      drawCutHand(c, M.last.x, M.last.y);
      M.spd = M.spd * 0.7 + 0.3 * (M.lastV || 0); cutSound(M.spd); if (M.spd > 80 && tn - (M.hapT || 0) > 80) { M.hapT = tn; haptic('scrape'); }
    } else {
      cutSound(0);
      if (sIn >= 1) {
        if (ready && g.cuts === 0 && !g.cov) { var hp = ((tn / 1700) % 1), he = hp < 0.8 ? ease(hp / 0.8) : 1, hq = lerpP(ex.ta, ex.tb, he); c.save(); c.globalAlpha = 0.6 + 0.3 * Math.sin(hp * Math.PI); drawCutHand(c, hq.x, hq.y); c.restore(); }
        else if (g.cov) { var hc = lerpP(L.a, L.b, g.cov.hi); drawCutHand(c, hc.x, hc.y); }
        else drawCutHand(c, ex.ta.x, ex.ta.y);
      }
    }
    // 皿へ飛ぶ 細切り / 捨てる 切れ端
    for (i = M.fly.length - 1; i >= 0; i--) { var f = M.fly[i], a = clamp((tn - f.t0) / 560, 0, 1), e = ease(a);
      var x = lerp(f.x0, f.x1, e), y = lerp(f.y0, f.y1, e) - Math.sin(a * Math.PI) * 180;
      c.save(); c.translate(x, y); c.rotate(f.ang + f.spin * e);
      if (f.bad) { c.beginPath(); c.moveTo(-f.len / 2, -8); c.lineTo(-f.len / 6, 10); c.lineTo(f.len / 6, -14); c.lineTo(f.len / 2, 6); c.lineTo(f.len / 2, 18); c.lineTo(-f.len / 2, 10); c.closePath(); c.clip(); stripImg(c, f.len, 40, 7); } else stripImg(c, f.len * (1 - 0.4 * e), 16, 3); c.restore();
      if (a >= 1) { if (!f.bad) { var rn = Math.random; M.plate.push({ x0: -0.55 + rn() * 0.3, y0: -0.4 + rn() * 0.6, cx: -0.1 + rn() * 0.2, cy: -0.5 + rn() * 0.7, x1: 0.25 + rn() * 0.3, y1: -0.3 + rn() * 0.6, col: ['#ecdcb0', '#e4d09c', '#f0e2bc'][M.plate.length % 3] }); play('plate'); } M.fly.splice(i, 1); } }
    drawPops(c, tn); if (st === 'MINI' || st === 'MINI_END') drawHud(c, tn);
  }
  function cutEv(e) {
    var M = mini, g = M.g, cy = cutY();
    if (e.type === 'start') { hintEl.classList.remove('on'); haptic('trigger'); }
    else if (e.type === 'judge') {
      var mxp = (e.from ? (e.from.x + e.to.x) / 2 : 540), myp = (e.from ? (e.from.y + e.to.y) / 2 : cy), ang = e.from ? Math.atan2(e.to.y - e.from.y, e.to.x - e.from.x) : 0, len = e.from ? Math.hypot(e.to.x - e.from.x, e.to.y - e.from.y) : 400;
      var P = kitchenPlate();
      var gG = e.grade === 'perfect' ? 'S' : e.grade === 'good' ? 'A' : 'B';      // 11-27 12 回目: 曲がっても 1 本(可)。皿へ
      play('cutEnd'); if (gG === 'B') play('crook'); haptic(gG === 'B' ? 'loose' : 'cut'); grade(gG, clamp(mxp, 200, 880), myp - 120, gG === 'B' ? T('曲がった', 'Crooked') : '');
      M.fly.push({ t0: now(), x0: mxp, y0: myp, x1: P.x + (Math.random() - 0.5) * P.rx * 0.6, y1: P.y + (Math.random() - 0.5) * P.ry * 0.5, ang: ang, spin: (Math.random() - 0.5) * 0.8, len: len, bad: false });
      var an = M.g.stage === 0 ? 0 : M.g.stage === 1 ? Math.PI / 2 : Math.PI / 4; M.cuts.push(-(mxp - 540) * Math.sin(an) + (myp - cy) * Math.cos(an));   // 切った所に 線が残る(板の向きで)
      cutSound(0);
    } else if (e.type === 'lift') { cutSound(0); /* 途中で 離した: 失敗ではない。続きから */ }
    else if (e.type === 'miss_start') { /* 線から 遠い所を 押した: 何もしない */ }
    else if (e.type === 'stage') { play('boss'); M.sheetIn = now(); M.cuts = []; if (e.stage === 1) { say(T('幹事「取り分けやすい 長さで！」 → 縦に切る', 'Host: "Shorter, easier to share!" → cut down'), 2400); bgmLayer(1); } else { say(T('大将「最後は 斜め切りや」', 'Chef: "Finish with a bias cut."'), 2400); bgmLayer(2); hiFlash = now(); } }
    else if (e.type === 'timeup') { play('whistle'); cutSound(0); }
    else if (e.type === 'end') { cutSound(0); finishMini(e.kind); }
  }
  function finishMini(kind) { endKind = kind; endT = now(); st = 'MINI_END'; hintEl.classList.remove('on'); if (kind === 'idle') { play('over'); } }
  // 2・3 面の 指(画面の座標 → 舞台の座標)
  function stageXY(e) { var r = cFx.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
  function miniDown(t, p) { audioOn(); if (st !== 'MINI') return; if (mini.kind === 'staple') handleMini(mini.g.tap(t - T0)); else if (SCN[mini.kind].down) SCN[mini.kind].down(t, p); else { var tp = { x: p.x + CUTOFF.x, y: p.y + CUTOFF.y }; handleMini(mini.g.down(t - T0, tp.x, tp.y, cutY())); mini.last = tp; mini.lastT = t; mini.lastV = 0; } }
  function miniMove(t, p) { if (st === 'MINI' && SCN[mini.kind].move) return SCN[mini.kind].move(t, p); if (st !== 'MINI' || mini.kind !== 'cut' || !mini.g.stroke) return; var tp = { x: p.x + CUTOFF.x, y: p.y + CUTOFF.y }; handleMini(mini.g.move(t - T0, tp.x, tp.y)); var dtm = Math.max(1, t - (mini.lastT || t)); if (mini.last) mini.lastV = Math.hypot(tp.x - mini.last.x, tp.y - mini.last.y) / dtm * 1000; mini.last = tp; mini.lastT = t; }
  function miniUp(t, p) { if (st === 'MINI' && SCN[mini.kind].up) return SCN[mini.kind].up(t, p); if (st !== 'MINI' || mini.kind !== 'cut') return; handleMini(mini.g.up(t - T0, p.x + CUTOFF.x, p.y + CUTOFF.y)); mini.last = null; }

  // ================= 四品目: コーキングガンで 花焼売(せいろの写真)=================
  // せいろの 皮 9 つの 真ん中(写真の座標。目で測った値)。餡を絞り終えた 焼売は ここへ 入る
  var CUPS = [[465, 1200], [578, 1160], [705, 1170], [800, 1225], [442, 1310], [622, 1280], [790, 1340], [520, 1390], [672, 1400]];
  function caulkC() { return { x: 540, y: Math.round(H * 0.79) }; }
  function stepCfg(base, D) { var st2 = PREP && D && D.kind === 'prep' ? D.steps[PREP.i] : null; if (!st2) return base; var c = JSON.parse(JSON.stringify(base)); c.time = st2.time; c.quota = st2.quota; if (st2.k === 'caulk') { c.petal = 0; c.R = 150; } return c; }
  function caulkStart(sd, D) { return { kind: 'caulk', g: new GT.Caulk(sd, stepCfg(GT.CAULK, D)), fly: [], filled: [], last: null, sq: 0, hapT: 0, gone: null }; }
  function wrapperPath(c, R, k) { var p = new Path2D(), n = 22; for (var i = 0; i <= 96; i++) { var a = i / 96 * Math.PI * 2, rr = R * (1 + 0.045 * Math.cos(n * a)); if (i) p.lineTo(c.x + rr * Math.cos(a), c.y + rr * Math.sin(a) * k); else p.moveTo(c.x + rr * Math.cos(a), c.y + rr * Math.sin(a) * k); } p.closePath(); return p; }
  function drawWrapper(c, x, y, R, sc) {             // 焼売の皮(写真 wrapper。真上から・波の縁)
    var r = R * sc; c.save(); c.shadowColor = 'rgba(30,20,8,.35)'; c.shadowBlur = 24; c.shadowOffsetY = 12; c.drawImage(PREP ? img.gwrap : img.wrapper, x - r, y - r, r * 2, r * 2); c.restore();
  }
  function drawBead(c, pts, w) {                      // 餡の すじ(挽き肉の 写真を 太い線に 敷く)
    if (pts.length < 2) return;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    var path = new Path2D(); path.moveTo(pts[0].x, pts[0].y); for (var i = 1; i < pts.length; i++) path.lineTo(pts[i].x, pts[i].y);
    c.shadowColor = 'rgba(70,30,20,.45)'; c.shadowBlur = w * 0.25; c.shadowOffsetY = w * 0.12; c.strokeStyle = porkPat(c); c.lineWidth = w; c.stroke(path);
    c.restore();
  }
  function drawCaulkGun(c, x, y) {                    // コーキングガンを持つ 右手の写真(ノズルの先 = 絵の (1, 2) = 指の所)
    var im = img.hand_caulk, k = 0.95, w = im.width * k, h = im.height * k, ox = x - 1 * k, oy = y - 2 * k;
    c.save(); c.shadowColor = 'rgba(20,8,2,.4)'; c.shadowBlur = 24; c.shadowOffsetX = 10; c.shadowOffsetY = 20; c.drawImage(im, ox, oy, w, h); c.restore();
  }
  function caulkFrame(tn, dt) {
    var M = mini, g = M.g, t = tn - T0 - (fake != null ? 0 : 24), c = fx, C = caulkC(), s = bgS(), i;
    if (st === 'MINI') handleMini(g.advance(t));
    // せいろに 入った 焼売(ピンクの餡が 花の形に のる)
    if (PREP) { var KP2 = kitchenPlate(); for (i = 0; i < M.filled.length; i++) { var ang2 = i * 2.1, dw = 210, dh = dw * img.dumpling.height / img.dumpling.width; c.save(); c.shadowColor = 'rgba(30,20,8,.4)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.drawImage(img.dumpling, KP2.x + Math.cos(ang2) * KP2.rx * 0.45 - dw / 2, KP2.y + Math.sin(ang2) * KP2.ry * 0.4 - dh / 2, dw, dh); c.restore(); } }   // 仕込み: 包んだ 餃子が 皿に 並ぶ
    else for (i = 0; i < M.filled.length; i++) { var f = M.filled[i], q = CUPS[i % CUPS.length], px = bgX() + q[0] * s + (i >= CUPS.length ? 8 : 0), py = q[1] * s - (i >= CUPS.length ? 10 : 0);
      var sw2 = 104 * f.size; c.save(); c.shadowColor = 'rgba(30,20,8,.4)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.drawImage(img.shumai_top, px - sw2 / 2, py - sw2 * 0.45, sw2, sw2 * 0.9); c.restore(); }   // 仕上がった 花焼売(写真)
    // 手前の 大きい皮 + 花の点線
    var k = g.size(), R = g.cfg.R * k, rd = g.ready(t) || st !== 'MINI';
    if (!M.gone && rd) {
      drawWrapper(c, C.x, C.y, R * 1.42, 1);
      if (!g.stroke) { c.save(); c.setLineDash([16, 14]); c.lineDashOffset = -tn / 40; c.strokeStyle = 'rgba(200,36,27,.85)'; c.lineWidth = 5; c.stroke(flowerPath(C, R)); c.restore();
        var pu = 0.5 + 0.5 * Math.sin(tn / 170), sp = { x: C.x + g.radius(0), y: C.y }; c.strokeStyle = 'rgba(200,36,27,' + (0.5 + 0.5 * pu) + ')'; c.lineWidth = 6; c.beginPath(); c.arc(sp.x, sp.y, 30 + pu * 8, 0, 7); c.stroke(); }
      else { c.save(); c.setLineDash([16, 14]); c.strokeStyle = 'rgba(200,36,27,.4)'; c.lineWidth = 4; c.stroke(flowerPath(C, R)); c.restore(); drawBead(c, g.stroke.pts, 30 * Math.max(0.75, k)); }
    }
    // 絞り終えた皮(せいろへ 飛ぶ / 失敗は 横へ 捨てる)
    if (M.gone) { var a = clamp((tn - M.gone.t0) / 520, 0, 1), e = ease(a), tx = M.gone.ok ? bgX() + CUPS[M.filled.length % CUPS.length][0] * s : W + 300, ty = M.gone.ok ? CUPS[M.filled.length % CUPS.length][1] * s : C.y + 200;
      c.save(); c.translate(lerp(C.x, tx, e), lerp(C.y, ty, e) - Math.sin(a * Math.PI) * 200); c.scale(lerp(1, M.gone.ok ? 0.22 : 0.8, e), lerp(1, M.gone.ok ? 0.22 : 0.8, e)); c.rotate(M.gone.ok ? 0 : e * 2);
      drawWrapper(c, 0, 0, M.gone.R * 1.42, 1); drawBead(c, M.gone.pts.map(function (p) { return { x: p.x - C.x, y: p.y - C.y }; }), 30 * Math.max(0.75, M.gone.size)); c.restore();
      if (a >= 1) { if (M.gone.ok) { M.filled.push({ size: M.gone.size }); play('plate'); haptic('plate'); } M.gone = null; } }
    if (g.stroke && M.last) { drawCaulkGun(c, M.last.x, M.last.y); if (tn - M.hapT > 90) { M.hapT = tn; haptic('squeeze'); } }
    else if (rd && !M.gone) drawCaulkGun(c, C.x + g.radius(0) + 6, C.y + 4);
    squeezeSound(g.stroke ? Math.min(1, (M.v || 0) / 900) : 0);
    drawPops(c, tn); if (st === 'MINI' || st === 'MINI_END') drawHud(c, tn);
  }
  function flowerPts(C, R) { var a = []; for (var i = 0; i <= 72; i++) { var t = i / 72 * Math.PI * 2, r = GT.flowerR(R, t, mini && mini.g && mini.g.cfg.petal); a.push({ x: C.x + r * Math.cos(t), y: C.y + r * Math.sin(t) }); } return a; }
  function flowerPath(C, R) { var p = new Path2D(), a = flowerPts(C, R); p.moveTo(a[0].x, a[0].y); for (var i = 1; i < a.length; i++) p.lineTo(a[i].x, a[i].y); p.closePath(); return p; }
  function caulkEv(e) {
    var M = mini, C = caulkC();
    if (e.type === 'start') { hintEl.classList.remove('on'); haptic('trigger'); play('click'); }
    else if (e.type === 'judge') {
      squeezeSound(0);
      var ok = e.grade === 'perfect' || e.grade === 'good';
      M.gone = { t0: now(), ok: ok, pts: e.pts, size: e.size, R: mini.g.cfg.R * e.size };
      if (ok) { play('bead'); haptic('bead'); grade(e.grade === 'perfect' ? 'S' : 'A', C.x, C.y - 300); }
      else { play('spoil'); haptic('loose'); grade('B', C.x, C.y - 300, ({ short: T('足りない', 'Not enough'), messy: T('はみ出た', 'Messy'), thin: T('細すぎ', 'Too thin'), blob: T('ぼてっ', 'Blobby') })[e.grade]); }
    } else if (e.type === 'stage') { play('boss'); say(T('幹事「子ども席は 小さめで！」', 'Host: "Smaller ones for the kids!"'), 2400); bgmLayer(1); }
    else if (e.type === 'timeup') { play('whistle'); squeezeSound(0); }
    else if (e.type === 'end') { squeezeSound(0); finishMini(e.kind); }
  }
  function caulkDown(t, p) { var M = mini; handleMini(M.g.down(t - T0, p.x, p.y, caulkC())); M.last = p; M.lastT = t; M.v = 0; }
  function caulkMove(t, p) { var M = mini; if (!M.g.stroke) return; var d = Math.max(1, t - (M.lastT || t)); M.v = M.v * 0.6 + 0.4 * Math.hypot(p.x - M.last.x, p.y - M.last.y) / d * 1000; M.last = p; M.lastT = t; handleMini(M.g.move(t - T0, p.x, p.y)); }
  function caulkUp(t, p) { handleMini(mini.g.up(t - T0, p.x, p.y)); mini.last = null; }

  // ================= 五品目: かんなで 白髪ねぎ(厨房)=================
  // 両手で 持つ(指 2 本 = 左右の取っ手)。PC の マウスは 1 本で 両手の扱い。かんなは 手前(画面の下)へ 引く
  function kannaTop() { return { x: 540, y: Math.round(H * 0.5) }; }
  function kannaStart(sd, D) { var g = new GT.Kanna(sd, stepCfg(GT.KANNA, D)), p = kannaTop(); g.setTop(p.x, p.y); return { kind: 'kanna', g: g, curls: [], pile: [], jamT: -1e9, hapT: 0, lastY: 0, v: 0, chunk: [] }; }
  // まな板 + 長ねぎ(写真 board。ねぎの 根元 = 絵の (390, 1395)、葉の先 = y 60)。根元を ねぎの 下の端(y0 + len + 80)に 合わせる。太い ねぎ = 少し 大きく
  function drawBoardNegi(c, x, y0, len, thick) { var cab = !!PREP, im = cab ? img.board_cab : img.board, s = thick ? 0.86 : 0.75, w = im.width * s, h = im.height * s, bx = x - (cab ? 410 : 390) * s, by = y0 + len + 80 - (cab ? 1350 : 1395) * s;   // 仕込み = キャベツ(根元 = 絵の (410, 1350))
    c.save(); c.shadowColor = 'rgba(20,10,4,.45)'; c.shadowBlur = 26; c.shadowOffsetY = 14; c.drawImage(im, bx, by, w, h); c.restore(); }
  var KX0 = 150.1;                                    // 11-27 9 回目: 腕を 左右と下へ 描き足した ぶん 絵が 左へ 広がった(取っ手の 位置は 前の絵 + KX0)
  // かんなを 両手で持つ 写真(hand_kanna。左右の手の 指先 = 絵の (252, 85) と (675, 85)。その まん中 (463, 85) を かんなの位置に)
  function drawKannaPhoto(c, x, y, tilt, glowL, glowR, tn) {
    var im = img.hand_kanna, k = (GT.KANNA.gripDX * 2) / 423, w = im.width * k, h = im.height * k;
    c.save(); c.translate(x, y); c.rotate(tilt); c.translate(-(463 + KX0) * k, -85 * k);
    c.save(); c.shadowColor = 'rgba(20,8,2,.45)'; c.shadowBlur = 26; c.shadowOffsetY = 20; c.drawImage(im, 0, 0, w, h); c.restore();
    [[252, glowL], [675, glowR]].forEach(function (q) { if (!q[1]) return; var pu = 0.5 + 0.5 * Math.sin(tn / 140); c.strokeStyle = q[1] === 2 ? 'rgba(200,36,27,' + (0.6 + 0.4 * pu) + ')' : 'rgba(255,250,240,' + (0.45 + 0.35 * pu) + ')'; c.lineWidth = 8; c.beginPath(); c.ellipse((q[0] + KX0) * k, 85 * k + 20, 92 + pu * 8, 74 + pu * 6, 0, 0, 7); c.stroke(); });
    c.restore();
  }
  function kannaFrame(tn, dt) {
    var M = mini, g = M.g, t = tn - T0 - (fake != null ? 0 : 24), c = fx, P = kannaTop(), i, len = g.cfg.len, thick = g.cfg.phases[g.stage].thick;
    g.setTop(P.x, P.y); if (st === 'MINI') handleMini(g.advance(t));
    // 皿の上の 白髪ねぎ(ふわっと 山になる)
    var KP = { x: 800, y: P.y + len * 0.45, rx: 120, ry: len * 0.42 };   // 削った ねぎは まな板の 右に 積む(厨房の大皿は まな板の下になる)
    drawBoardNegi(c, P.x, P.y, len, thick);
    if (M.pile.length) { var pw = Math.min(300, 110 + M.pile.length * 16), ph = pw * (PREP ? img.cabshreds : img.negipile).height / (PREP ? img.cabshreds : img.negipile).width; c.save(); c.shadowColor = 'rgba(20,10,4,.3)'; c.shadowBlur = 10; c.shadowOffsetY = 6; c.drawImage(PREP ? img.cabshreds : img.negipile, KP.x - pw / 2, KP.y + KP.ry * 0.3 - ph, pw, ph); c.restore(); }   // 削った 白髪ねぎの 山(写真。数で 大きくなる)
    var sk = g.stroke, h = g.hands(), y = sk ? sk.y : P.y - 40, tilt = sk && sk.dL != null ? Math.atan2(sk.dR - sk.dL, GT.KANNA.gripDX * 2) : (h.L && !h.R ? 0.08 : !h.L && h.R ? -0.08 : 0);
    if (tn - M.jamT < 380) tilt += Math.sin((tn - M.jamT) / 30) * 0.06;
    var rd = g.ready(t) || st !== 'MINI', one = (h.L && !h.R) || (!h.L && h.R);
    // 削った跡(ねぎの上に 細い すじ)
    drawKannaPhoto(c, P.x, y, tilt, rd && !h.L ? (one ? 2 : 1) : 0, rd && !h.R ? (one ? 2 : 1) : 0, tn);
    // 削り くず(長い 白い くるくる)が 舞って 皿へ
    for (i = M.curls.length - 1; i >= 0; i--) { var u = M.curls[i], a = clamp((tn - u.t0) / 700, 0, 1), e = ease(a), cx = lerp(u.x, u.tx, e), cy = lerp(u.y, u.ty, e) - Math.sin(a * Math.PI) * 260;
      var cw2 = u.bad ? 150 : 120; c.save(); c.translate(cx, cy); c.rotate(a * 5 + u.r); if (u.bad) c.globalAlpha = 0.85; c.drawImage(PREP ? img.cabshreds : img.negipile, -cw2 / 2, -cw2 * 0.6, cw2, cw2 * 1.2); c.restore();   // 削り くず(白髪ねぎの 写真)
      if (a >= 1) { if (!u.bad) M.pile.push(1); play('plate'); M.curls.splice(i, 1); } }
    // 引いている間の 削り音・ふるえ
    if (sk) { M.v = M.v * 0.7 + 0.3 * Math.max(0, (y - M.lastY)) / Math.max(0.001, dt); if (tn - M.hapT > 70) { M.hapT = tn; haptic('scrape'); } } else M.v *= 0.6;
    M.lastY = y; planeSound(sk ? Math.min(1, M.v / 1400) : 0);
    drawPops(c, tn); if (st === 'MINI' || st === 'MINI_END') drawHud(c, tn);
  }
  function kannaEv(e) {
    var M = mini, P = kannaTop(), KP = { x: 800, y: P.y + mini.g.cfg.len * 0.45, rx: 120, ry: mini.g.cfg.len * 0.42 };
    if (e.type === 'grip') { haptic('ui'); play('click'); var h = e.hands; if (h.L && h.R) hintEl.classList.remove('on'); else { hintEl.firstChild.textContent = T('もう片方の手も 取っ手に(指 2 本で 持つ)', 'Put your other hand on the other grip (two fingers).'); hintEl.classList.add('on'); } }
    else if (e.type === 'judge') {
      planeSound(0); hintEl.classList.remove('on');
      var ok = e.grade === 'perfect' || e.grade === 'good';
      if (ok) { play('shave'); haptic('shave'); M.curls.push({ t0: now(), x: P.x, y: P.y + mini.g.cfg.len, tx: KP.x + (Math.random() - 0.5) * KP.rx * 0.5, ty: KP.y - KP.ry * 0.2, r: Math.random() * 6, bad: false }); grade(e.grade === 'perfect' ? 'S' : 'A', P.x + 250, P.y + 200); }
      else if (e.grade === 'jam') { M.jamT = now(); play('jam'); haptic('bad'); grade('B', P.x, P.y + 100, T('片手は 食い込む', 'Use both hands')); hintEl.firstChild.textContent = T('かんなは 両手で。指 2 本で 左右の取っ手を', 'Both hands on the plane: two fingers on the two grips.'); hintEl.classList.add('on'); }
      else { play(e.grade === 'fast' ? 'rip' : 'crook'); haptic('loose'); if (e.grade === 'tilt') M.curls.push({ t0: now(), x: P.x, y: P.y + 300, tx: W + 200, ty: P.y + 500, r: 0, bad: true });
        grade(e.grade === 'fast' ? 'F' : 'B', P.x + 200, P.y + 200, ({ short: T('引ききって', 'Pull all the way'), tilt: T('傾いた', 'Tilted'), drift: T('それた', 'Off line'), fast: T('ちぎれた', 'Torn'), slow: T('ぼろぼろ', 'Ragged') })[e.grade]); }
    } else if (e.type === 'stage') { play('boss'); say(T('大将「太いのが 来たぞ。まっすぐ 引け」', 'Chef: "Thick ones now. Pull it straight."'), 2400); bgmLayer(1); }
    else if (e.type === 'timeup') { play('whistle'); planeSound(0); }
    else if (e.type === 'end') { planeSound(0); finishMini(e.kind); }
  }
  function kannaDown(t, id, p, mouse) { audioOn(); if (st !== 'MINI') return; handleMini(mini.g.down(t - T0, id, p.x, p.y, mouse)); }
  function kannaMove(t, id, p) { if (st !== 'MINI') return; mini.g.move(t - T0, id, p.x, p.y); }
  function kannaUp(t, id) { if (st !== 'MINI') return; handleMini(mini.g.up(t - T0, id)); }

  // ================= 六品目: 手回しドリルで ねじり葱そば(麺の鉢の写真)=================
  var BOWL = { cx: 605, cy: 1320 };                    // bg_noodle の 鉢の真ん中(写真の座標)
  // 手回しドリルの 写真 3 枚(crank_body = 軸とチャック / crank_wheel = 歯車 / crank_hand = 取っ手を握る手)。歯車の軸 = 絵の (259.7, 327.3)、ドリルの先 = (257.7, 627.3)、取っ手 = (426.7, 409)
  var CK = 1.25, CHUB = [259.7, 327.3], CTIP = [257.7, 627.3], CKNOB = [426.7, 409], CA0 = Math.atan2(CKNOB[1] - CHUB[1], CKNOB[0] - CHUB[0]), CKR = Math.hypot(CKNOB[0] - CHUB[0], CKNOB[1] - CHUB[1]);
  function crankC() { var s = bgS(); return { x: bgX() + BOWL.cx * s, y: Math.round(BOWL.cy * s - 20 - (CTIP[1] - CHUB[1]) * CK) }; }   // 軸 = ドリルの先が 麺の鉢の まん中に来る所
  function crankStart(sd, D) { return { kind: 'crank', g: new GT.Crank(sd, stepCfg(GT.CRANK, D)), a: CA0, clickA: 0, fly: [], snapT: -1e9, served: 0 }; }
  function crankFrame(tn, dt) {
    var M = mini, g = M.g, t = tn - T0 - (fake != null ? 0 : 24), c = fx, C = crankC(), s = bgS(), bx = bgX() + BOWL.cx * s, by = BOWL.cy * s, i;
    if (st === 'MINI') handleMini(g.advance(t));
    if (g.f) M.a = g.f.a;
    // ドリル(写真): 軸とチャック → 歯車(回る)→ 麺(ドリルの先に 巻きつく)→ 取っ手を握る手(歯車の縁を 回る)
    var ox = C.x - CHUB[0] * CK, oy = C.y - CHUB[1] * CK, cw = img.crank_body.width * CK, chh = img.crank_body.height * CK;
    c.save(); c.shadowColor = 'rgba(20,8,2,.4)'; c.shadowBlur = 22; c.shadowOffsetY = 16; c.drawImage(img.crank_body, ox, oy, cw, chh); c.restore();
    c.save(); c.translate(C.x, C.y); c.rotate(M.a - CA0); c.translate(-C.x, -C.y); c.shadowColor = 'rgba(20,8,2,.4)'; c.shadowBlur = 22; c.shadowOffsetY = 16; c.drawImage(img.crank_wheel, ox, oy, cw, chh); c.restore();
    var wd = g.wound, need = g.ph().need, k = clamp(wd / need, 0, 1);
    c.save(); c.translate(bx, by - 30 - k * 30);
    var nw = 70 + k * 190; c.rotate(M.a * 0.6); c.shadowColor = 'rgba(20,8,2,.35)'; c.shadowBlur = 12; c.shadowOffsetY = 8; var nim = PREP ? img.fball : img.noodle; c.drawImage(nim, -nw / 2, -nw * 0.5, nw, nw * nim.height / nim.width);   // 巻きついた 麺(写真。巻くほど 大きく)
    c.restore();
    var dxh = (Math.cos(M.a) - Math.cos(CA0)) * CKR * CK, dyh = (Math.sin(M.a) - Math.sin(CA0)) * CKR * CK;
    c.save(); c.shadowColor = 'rgba(20,8,2,.45)'; c.shadowBlur = 22; c.shadowOffsetY = 16; var hw = img.crank_hand.width * CK, hh = img.crank_hand.height * CK; c.drawImage(img.crank_hand, ox + dxh, oy + dyh, hw, hh); c.restore();   // 手 + 前腕(写真。腕は 生成で 右下へ 描き足した)
    armDown(c, img.crank_hand, ox + dxh, oy + dyh, hw, hh, 0.25, img.crank_hand.width * 0.55, img.crank_hand.width);   // 手が いちばん上に来た時だけ 下の辺の 残り(百 px ほど)
    // 回す速さの 目盛り(弧): 緑 = 巻ける / 赤 = 切れる
    var p = g.ph(), R = CKR * CK + 70, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2, wmax = 3.4, ang = function (w) { return a0 + (a1 - a0) * clamp(w / wmax, 0, 1); };
    c.lineCap = 'butt'; c.lineWidth = 20;
    c.strokeStyle = 'rgba(28,12,6,.55)'; c.beginPath(); c.arc(C.x, C.y, R, a0, a1); c.stroke();
    c.strokeStyle = 'rgba(80,170,90,.9)'; c.beginPath(); c.arc(C.x, C.y, R, ang(p.lo), ang(p.hi)); c.stroke();
    c.strokeStyle = 'rgba(200,36,27,.9)'; c.beginPath(); c.arc(C.x, C.y, R, ang(p.snap), a1); c.stroke();
    var na = ang(g.omega); c.strokeStyle = '#fff'; c.lineWidth = 8; c.beginPath(); c.moveTo(C.x + Math.cos(na) * (R - 24), C.y + Math.sin(na) * (R - 24)); c.lineTo(C.x + Math.cos(na) * (R + 24), C.y + Math.sin(na) * (R + 24)); c.stroke();
    var hx = C.x + Math.cos(M.a) * CKR * CK, hy = C.y + Math.sin(M.a) * CKR * CK;
    if (!g.f && st === 'MINI') { var pu = 0.5 + 0.5 * Math.sin(tn / 160); c.strokeStyle = 'rgba(255,250,240,' + (0.4 + 0.5 * pu) + ')'; c.lineWidth = 6; c.beginPath(); c.arc(hx, hy, 64 + pu * 8, 0, 7); c.stroke(); }
    // 歯車の かちかち(1/8 回転ごと)・ふるえ
    if (g.f) { var steps = Math.floor(M.a / (Math.PI / 4)); if (steps !== M.clickA) { M.clickA = steps; play('ratchet'); haptic('crank'); } }
    // 出来上がった ひと口(上へ 飛んでいく)
    for (i = M.fly.length - 1; i >= 0; i--) { var f = M.fly[i], a = clamp((tn - f.t0) / 600, 0, 1), e = ease(a); c.save(); c.translate(lerp(bx, f.tx, e), lerp(by - 60, -100, e)); c.rotate(e * 3);
      if (PREP) c.drawImage(img.fball, -70, -70, 140, 140); else c.drawImage(img.noodle, -70, -77, 140, 155); c.restore(); if (a >= 1) M.fly.splice(i, 1); }
    drawPops(c, tn); if (st === 'MINI' || st === 'MINI_END') drawHud(c, tn);
  }
  function crankEv(e) {
    var M = mini, C = crankC();
    if (e.type === 'start') { hintEl.classList.remove('on'); haptic('trigger'); }
    else if (e.type === 'served') { play('slurp'); haptic('bead'); M.fly.push({ t0: now(), tx: e.chef ? 540 : (M.served++ % 2 ? 1000 : 80) }); grade(e.chef ? 'S' : 'A', C.x, C.y - 330, e.chef ? T('大将の分', "Chef's bite") : ''); }
    else if (e.type === 'snap') { M.snapT = now(); play('snap'); haptic('snap'); grade('F', C.x, C.y - 330, T('切れた', 'Snapped')); burst(bgX() + BOWL.cx * bgS(), BOWL.cy * bgS() - 40); }
    else if (e.type === 'stage') { play('boss'); say(T('大将「最後は わしの分や。ゆっくり ていねいに」', 'Chef: "Last one is mine. Slow and careful."'), 2800); bgmLayer(2); }
    else if (e.type === 'timeup') play('whistle');
    else if (e.type === 'end') finishMini(e.kind);
  }
  function crankDown(t, p) { handleMini(mini.g.down(t - T0, p.x, p.y, crankC())); }
  function crankMove(t, p) { handleMini(mini.g.move(t - T0, p.x, p.y)); }
  function crankUp(t) { handleMini(mini.g.up(t - T0)); }

  // ================= 二品目: 金づちで 叩ききゅうり(厨房)=================
  // きゅうり = 写真(cucumber)。叩いた節に ひび・同じ節を 二回で つぶれ。金づち = 右手の写真(hand_hammer。叩く面 = 絵の (162, 38)、握り = (303, 437))
  function smashC() { return { x: 540, y: Math.round(H * 0.76) }; }
  function smashStart(sd) { return { kind: 'smash', g: new GT.Smash(sd), swing: new Spring(700, 26, 0), at: null, plate: [], fly: null, bursts: [], last: null };
  }
  function drawCucumber(c, d, x, y, sc, segs, len) {  // きゅうり 1 本(写真)+ ひび・つぶれ
    var im = img.cucumber, w = len * 1.06 * sc, h = im.height * w / im.width;
    c.save(); c.shadowColor = 'rgba(20,10,4,.4)'; c.shadowBlur = 18 * sc; c.shadowOffsetY = 12 * sc; c.drawImage(im, x - w / 2, y - h / 2, w, h); c.restore();
    for (var i = 0; i < segs.length; i++) {
      var sg = segs[i], px = x + (sg.u - 0.5) * len * sc;
      if (!sg.hit && !sg.mush) continue;
      var sm = img.cucumber_smash, bw = len * sc * (sg.mush ? 0.2 : 0.13), sx = (px - bw / 2 - (x - w / 2)) / w * sm.width, sW = bw / w * sm.width;   // 叩いた節 = 同じ所の「叩いた きゅうり」の写真を 重ねる
      if (sg.mush) { c.save(); c.translate(px, y); c.scale(1.35, 0.82); c.drawImage(sm, sx, 0, sW, sm.height, -bw / 2, -h / 2, bw, h); c.restore(); }   // つぶれ = 割れた所を 平たく 広げる
      else c.drawImage(sm, sx, 0, sW, sm.height, px - bw / 2, y - h / 2, bw, h);
    }
  }
  function drawChunk(c, k, x, y, r, sc) { var im = img['chunk' + k]; if (!im) return; var w = im.width * 0.9 * sc, h = im.height * 0.9 * sc; c.save(); c.translate(x, y); c.rotate(r || 0); c.shadowColor = 'rgba(20,10,4,.4)'; c.shadowBlur = 10 * sc; c.shadowOffsetY = 7 * sc; c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); }   // 叩ききゅうりの かけら(写真)
  function drawHammer(c, x, y, up) {                  // 叩く面 = (x, y)。up = 0(当たった)〜 1(振りかぶった)
    var im = img.hand_hammer, k = 0.95, w = im.width * k, h = im.height * k, px = x + (303 - 162) * k, py = y + (437 - 38) * k;
    c.save(); c.translate(px, py); c.rotate(-0.55 * up); c.translate(-303 * k, -437 * k - 30 * up);
    c.shadowColor = 'rgba(20,8,2,.4)'; c.shadowBlur = 22; c.shadowOffsetX = 10; c.shadowOffsetY = 26 + 40 * up; c.drawImage(im, 0, 0, w, h); c.shadowColor = 'transparent';
    armDown(c, im, 0, 0, w, h, 0.35, im.width * 0.62, im.width); c.restore();
  }
  function smashFrame(tn, dt) {
    var M = mini, g = M.g, t = tn - T0 - (fake != null ? 0 : 24), c = fx, C = smashC(), i, len = g.cfg.len;
    if (st === 'MINI') handleMini(g.advance(t));
    var P = kitchenPlate();
    for (i = 0; i < M.plate.length; i++) { var q = M.plate[i]; if (q.pcs) { q.pcs.forEach(function (pc) { drawChunk(c, pc.k, P.x + (q.x + pc.tx) * P.rx, P.y + (q.y + pc.ty) * P.ry, pc.r1, 0.42); }); continue; } c.save(); c.translate(P.x + q.x * P.rx, P.y + q.y * P.ry); c.rotate(q.r); drawCucumber(c, q.d, 0, 0, 0.38, q.segs, len); c.restore(); }
    for (var bi = M.bursts.length - 1; bi >= 0; bi--) {   // 割れて 転がる(0.4 秒)→ 皿へ 飛ぶ(0.45 秒)
      var B = M.bursts[bi], bt = tn - B.t0, a1 = clamp(bt / 400, 0, 1), a2 = clamp((bt - 400) / 450, 0, 1), e1 = 1 - Math.pow(1 - a1, 3), e2 = ease(a2);
      B.pcs.forEach(function (pc) { var x1 = pc.x0 + pc.vx * e1, y1 = pc.y0 + pc.vy * e1 + 30 * Math.sin(a1 * Math.PI) * -1, r1 = pc.r0 + pc.vr * e1, tx = P.x + (B.px + pc.tx) * P.rx, ty = P.y + (B.py + pc.ty) * P.ry; pc.r1 = r1;
        drawChunk(c, pc.k, lerp(x1, tx, e2), lerp(y1, ty, e2) - Math.sin(a2 * Math.PI) * 160, r1, lerp(1, 0.42, e2)); });
      if (a2 >= 1) { M.plate.push({ pcs: B.pcs, x: B.px, y: B.py }); M.bursts.splice(bi, 1); play('plate'); }
    }
    if (M.fly) { var a = clamp((tn - M.fly.t0) / 480, 0, 1), e = ease(a), ok = M.fly.ok, tx = ok ? P.x + M.fly.px * P.rx : W + 400, ty = ok ? P.y + M.fly.py * P.ry : C.y + 300;
      c.save(); c.translate(lerp(C.x, tx, e), lerp(C.y, ty, e) - Math.sin(a * Math.PI) * 200); c.rotate(ok ? M.fly.r * e : e * 2); drawCucumber(c, M.fly.d, 0, 0, lerp(1, ok ? 0.38 : 0.7, e), M.fly.segs, len); c.restore();
      if (a >= 1) { if (ok) { M.plate.push({ d: M.fly.d, segs: M.fly.segs, x: M.fly.px, y: M.fly.py, r: M.fly.r }); play('plate'); } M.fly = null; } }
    var rd = (g.ready(t) || st !== 'MINI') && !(M.bursts.length && tn - M.bursts[M.bursts.length - 1].t0 < 430);   // 割れた かけらが 散るまで 次の きゅうりを 出さない
    if (rd) {
      var segs = g.cur.segs.map(function (s) { return { u: s.u, hit: s.hit }; });
      drawCucumber(c, g.cur.id, C.x, C.y, 1, segs, len);
      if (st === 'MINI' || st === 'CARD') for (i = 0; i < segs.length; i++) if (!segs[i].hit) { var sp = g.spot(C, i), pu = 0.5 + 0.5 * Math.sin(tn / 170 + i); c.strokeStyle = 'rgba(200,36,27,' + (0.55 + 0.4 * pu) + ')'; c.lineWidth = 6; c.beginPath(); c.arc(sp.x, sp.y, 28 + pu * 6, 0, 7); c.stroke(); c.fillStyle = 'rgba(200,36,27,.9)'; c.beginPath(); c.arc(sp.x, sp.y, 7, 0, 7); c.fill(); }
    }
    var up = clamp(1 - M.swing.step(dt), 0, 1.2), hp = M.at || { x: C.x + 160, y: C.y - 40 };
    drawHammer(c, hp.x, hp.y, up);
    drawPops(c, tn); if (st === 'MINI' || st === 'MINI_END') drawHud(c, tn);
  }
  function smashEv(e) {
    var M = mini, C = smashC();
    if (e.type === 'judge') {
      hintEl.classList.remove('on'); M.swing.x = 1; M.swing.v = 0; M.swing.t = 0;
      if (e.grade === 'perfect' || e.grade === 'hit') { play('smash'); haptic('smash'); grade(e.grade === 'perfect' ? 'S' : 'A', M.at.x, C.y - 170); puff(M.at.x, C.y, 4, 160); }
      else if (e.grade === 'mush') { play('spoil'); haptic('bad'); grade('F', M.at.x, C.y - 170, T('つぶれた', 'Mushed')); burst(M.at.x, C.y); }
      else { play('air'); haptic('air'); grade('F', M.at.x, C.y - 170, T('空振り', 'Missed')); }
    } else if (e.type === 'cucumber') {
      var segs = e.d.segs.map(function (s, i) { return { u: s.u, hit: s.hit, mush: e.result === 'ruined' && i === e.d.segs.findIndex(function () { return true; }) && false }; });
      if (e.result === 'ruined') segs.forEach(function (s) { if (s.hit) s.mush = true; });
      var n = M.plate.length + M.bursts.length, px = -0.45 + (n % 3) * 0.42, py = -0.4 + Math.floor(n / 3) % 3 * 0.32;
      if (e.result === 'done') {                       // 11-27 12 回目(ユウキさん「叩き終わった後はバラバラに」): 写真の かけら 8 つに 割れて 転がり、皿へ
        var C0 = smashC(), Lc = M.g.cfg.len, rs = G.rng(e.d.id * 31 + 7), pcs = [];
        for (var j = 0; j < 8; j++) { var fx0 = (j + 0.5) / 8 - 0.5; pcs.push({ k: j, x0: C0.x + fx0 * Lc * 0.92, y0: C0.y + (rs() - 0.5) * 24, vx: fx0 * 260 + (rs() - 0.5) * 80, vy: (rs() - 0.5) * 140, r0: (rs() - 0.5) * 0.6, vr: (rs() - 0.5) * 2.2, tx: (rs() - 0.5) * 0.26, ty: (rs() - 0.5) * 0.18 }); }
        M.bursts.push({ t0: now(), px: px, py: py, pcs: pcs }); M.fly = null;
      } else M.fly = { t0: now(), ok: false, d: e.d.id, segs: segs, px: px, py: py, r: (n % 2 ? 0.2 : -0.15) };
      if (e.result === 'done') { play('bead'); haptic('bead'); }
    } else if (e.type === 'stage') { play('boss'); say(T('大将「細かく 叩け。節は 6 つや」', 'Chef: "Finer! Six spots now."'), 2400); bgmLayer(1); }
    else if (e.type === 'timeup') play('whistle');
    else if (e.type === 'end') finishMini(e.kind);
  }
  function smashDown(t, p) { var M = mini; M.at = { x: p.x, y: smashC().y }; handleMini(M.g.tap(t - T0, p.x, p.y, smashC())); }

  // ================= 七品目: のこぎりで 骨付きスペアリブ(厨房)=================
  // 肉 = 写真(ribs)。鉛筆の線は 骨の間に 4 本(1 枚で 4 回 切る → 次の 肉)。のこぎり = 右手の写真(hand_saw)を 刃が 縦になるよう 回して 使う
  var SAWU = [0.2, 0.4, 0.6, 0.8];
  function sawRack() { var w = 900, h = img.ribs.height * w / img.ribs.width; return { x: 540, y: Math.round(H * 0.74), w: w, h: h }; }
  function sawLine(M) { var R = sawRack(), u = SAWU[M.g.n % 4]; return { x: R.x - R.w / 2 + u * R.w, y0: R.y - R.h * 0.42, y1: R.y + R.h * 0.42 }; }
  function sawStart(sd) { return { kind: 'saw', g: new GT.Saw(sd), last: null, pieces: [], plate: [], hapT: 0, v: 0, lastT: 0 }; }
  function drawSawHand(c, x, y) {                     // 刃の先 = 絵の (13, 11)、刃の付け根 = (302, 324)。刃が 縦(上向き)になるよう 回す
    var im = img.hand_saw, k = 1.0, w = im.width * k, h = im.height * k, ang = Math.atan2(324 - 11, 302 - 13), rot = Math.PI / 2 - ang;
    c.save(); c.translate(x, y); c.rotate(rot); c.translate(-(13 + 0.45 * (302 - 13)) * k, -(11 + 0.45 * (324 - 11)) * k);   // 刃の まん中あたりを 指の所に
    c.shadowColor = 'rgba(20,8,2,.4)'; c.shadowBlur = 22; c.shadowOffsetX = 10; c.shadowOffsetY = 22; c.drawImage(im, 0, 0, w, h); c.shadowColor = 'transparent';
    armDown(c, im, 0, 0, w, h, 0.3, im.width * 0.7, im.width); c.restore();
  }
  function sawFrame(tn, dt) {
    var M = mini, g = M.g, t = tn - T0 - (fake != null ? 0 : 24), c = fx, R = sawRack(), i;
    if (st === 'MINI') handleMini(g.advance(t));
    var P = kitchenPlate();
    for (i = 0; i < M.plate.length; i++) { var q = M.plate[i]; c.save(); c.translate(P.x + q.x * P.rx, P.y + q.y * P.ry); c.rotate(q.r); c.drawImage(img.ribs, q.sx, 0, q.sw, img.ribs.height, -q.sw * 0.25, -img.ribs.height * 0.25, q.sw * 0.5, img.ribs.height * 0.5); c.restore(); }
    // 肉(写真。厨房の ステンレスの台に じかに置く。切った所までは 皿へ 行って もう無い)
    var cutN = g.n % 4, sx0 = cutN === 0 ? 0 : SAWU[cutN - 1] * img.ribs.width, x0 = R.x - R.w / 2 + sx0 * R.w / img.ribs.width;
    var L = sawLine(M), pr = g.progress(), ri = img.ribs, kx = ri.width / R.w, ky = ri.height / R.h, lsx = (L.x - (R.x - R.w / 2)) * kx, cY = (L.y0 - (R.y - R.h / 2)) + (L.y1 - L.y0) * pr, gap = pr > 0 ? 9 : 0;
    c.save(); c.shadowColor = 'rgba(20,10,4,.35)'; c.shadowBlur = 16; c.shadowOffsetY = 10;          // 肉(写真)。切った深さまでは 線の右を 少し ずらして 本当の すき間に する
    c.drawImage(ri, sx0, 0, lsx - sx0, ri.height, x0, R.y - R.h / 2, L.x - x0, R.h);
    c.drawImage(ri, lsx, cY * ky, ri.width - lsx, ri.height - cY * ky, L.x, R.y - R.h / 2 + cY, R.x + R.w / 2 - L.x, R.h - cY);
    if (cY > 0) c.drawImage(ri, lsx, 0, ri.width - lsx, cY * ky, L.x + gap, R.y - R.h / 2, R.x + R.w / 2 - L.x, cY);
    c.restore();
    c.save(); c.setLineDash([14, 10]); c.strokeStyle = 'rgba(40,40,46,.85)'; c.lineWidth = 5; c.beginPath(); c.moveTo(L.x, L.y0); c.lineTo(L.x, L.y1); c.stroke(); c.restore();   // 鉛筆の線
    // 飛んでいく 切り身
    for (i = M.pieces.length - 1; i >= 0; i--) { var f = M.pieces[i], a = clamp((tn - f.t0) / 520, 0, 1), e = ease(a), tx = f.ok ? P.x + f.px * P.rx : -300, ty = f.ok ? P.y + f.py * P.ry : R.y + 300;
      c.save(); c.translate(lerp(f.x, tx, e), lerp(R.y, ty, e) - Math.sin(a * Math.PI) * 220); c.rotate(e * (f.ok ? f.r : -2)); var s2 = lerp(1, f.ok ? 0.5 : 0.8, e); c.drawImage(img.ribs, f.sx, 0, f.sw, img.ribs.height, -f.sw * s2 / 2 * R.w / img.ribs.width, -R.h * s2 / 2, f.sw * s2 * R.w / img.ribs.width, R.h * s2); c.restore();
      if (a >= 1) { if (f.ok) { M.plate.push({ sx: f.sx, sw: f.sw, x: f.px, y: f.py, r: f.r }); play('plate'); } M.pieces.splice(i, 1); } }
    var hp = M.last && g.f ? M.last : { x: L.x + 4, y: (L.y0 + L.y1) / 2 };
    if (st === 'MINI' && !g.f && g.ready(t)) { var pu = 0.5 + 0.5 * Math.sin(tn / 170); c.strokeStyle = 'rgba(200,36,27,' + (0.5 + 0.4 * pu) + ')'; c.lineWidth = 6; c.beginPath(); c.arc(L.x, (L.y0 + L.y1) / 2, 40 + pu * 8, 0, 7); c.stroke(); }
    drawSawHand(c, hp.x, hp.y);
    if (g.f) { M.v *= 0.8; sawSound(Math.min(1, M.v / 1500)); if (tn - M.hapT > 80 && M.v > 200) { M.hapT = tn; haptic('saw'); } } else sawSound(0);
    drawPops(c, tn); if (st === 'MINI' || st === 'MINI_END') drawHud(c, tn);
  }
  function sawEv(e) {
    var M = mini, R = sawRack();
    if (e.type === 'start') { hintEl.classList.remove('on'); }
    else if (e.type === 'stroke') play('sawStroke');
    else if (e.type === 'judge') {
      sawSound(0); var cutN = (M.g.n - 1) % 4, ok = e.grade !== 'ragged', sx0 = cutN === 0 ? 0 : SAWU[cutN - 1] * img.ribs.width, sx1 = SAWU[cutN] * img.ribs.width, n = M.plate.length;
      M.pieces.push({ t0: now(), ok: ok, sx: sx0, sw: sx1 - sx0, x: R.x - R.w / 2 + (sx0 + sx1) / 2 * R.w / img.ribs.width, px: -0.45 + (n % 4) * 0.3, py: -0.35 + Math.floor(n / 4) % 3 * 0.3, r: (n % 2 ? 0.3 : -0.2) });
      if (cutN === 3) M.pieces.push({ t0: now() + 60, ok: ok, sx: sx1, sw: img.ribs.width - sx1, x: R.x + R.w / 2 - (img.ribs.width - sx1) / 2 * R.w / img.ribs.width, px: -0.3 + (n % 4) * 0.3, py: 0.1, r: 0.1 });
      if (ok) { play('cutEnd'); haptic('shave'); grade(e.grade === 'perfect' ? 'S' : 'A', R.x, R.y - R.h / 2 - 90); }
      else { play('crook'); haptic('loose'); grade('B', R.x, R.y - R.h / 2 - 90, T('がたがた', 'Ragged')); }
    } else if (e.type === 'stage') { play('boss'); say(T('幹事「骨の太いのが 来たで」', 'Host: "Here come the thick bones!"'), 2400); bgmLayer(1); }
    else if (e.type === 'timeup') { play('whistle'); sawSound(0); }
    else if (e.type === 'end') { sawSound(0); finishMini(e.kind); }
  }
  function sawDown(t, p) { var M = mini; handleMini(M.g.down(t - T0, p.x, p.y, sawLine(M))); M.last = p; M.lastT = t; }
  function sawMove(t, p) { var M = mini; if (!M.g.f) return; var d = Math.max(1, t - (M.lastT || t)); M.v = Math.max(M.v, Math.abs(p.y - M.last.y) / d * 1000); M.last = p; M.lastT = t; handleMini(M.g.move(t - T0, p.x, p.y)); }
  function sawUp(t) { handleMini(mini.g.up(t - T0)); }

  // 面の 種類ごとの 動き(main の 1 コマ・入力から ここを呼ぶ)
  var SCN = {
    staple: { start: stapleStart, frame: stapleFrame, ev: stapleEv },
    cut: { start: cutStart, frame: cutFrame, ev: cutEv },
    caulk: { start: caulkStart, frame: caulkFrame, ev: caulkEv, down: caulkDown, move: caulkMove, up: caulkUp },
    kanna: { start: kannaStart, frame: kannaFrame, ev: kannaEv },
    crank: { start: crankStart, frame: crankFrame, ev: crankEv, down: crankDown, move: crankMove, up: crankUp },
    smash: { start: smashStart, frame: smashFrame, ev: smashEv, down: smashDown, move: function () {}, up: function () {} },
    saw: { start: sawStart, frame: sawFrame, ev: sawEv, down: sawDown, move: sawMove, up: sawUp },
    prep: { start: prepStart }
  };
  // 仕込み = 3 工程を 続けて 1 面(かんなで キャベツ → 手回しドリルで 餡 → コーキングガンで 皮に 絞る)。mini は いまの工程の 遊びそのもの、PREP が 通しの 記録
  var PREP = null;
  function prepStart(sd, D) { PREP = { D: D, i: 0, res: [0, 0, 0], ok: [false, false, false], sd: sd, nextT: 0 }; return SCN[D.steps[0].k].start(sd, D); }
  function prepCount() { var g = mini.g; return mini.kind === 'kanna' ? g.good : mini.kind === 'crank' ? g.done : g.good; }
  function prepNext() {
    var D = PREP.D; PREP.res[PREP.i] = prepCount(); PREP.ok[PREP.i] = PREP.res[PREP.i] >= D.steps[PREP.i].quota;
    if (PREP.i >= D.steps.length - 1) { var n = PREP.ok.filter(Boolean).length; mini.done = n; mini.res = PREP.res.slice(); finishMini(n >= D.quota ? 'clear' : 'slow'); return; }
    PREP.i++; var sd = PREP.sd + PREP.i * 101; T0 = now(); mini = SCN[D.steps[PREP.i].k].start(sd, D); mini.prep = true;
    hintEl.firstChild.textContent = T(D.steps[PREP.i].how[0], D.steps[PREP.i].how[1]); hintEl.classList.add('on'); play('gong'); drawBg();
  }

  // ---- 起動 ----
  function loop() { frame(now()); requestAnimationFrame(loop); }
  window.addEventListener('resize', layout);
  Promise.all(['shop', 'kitchen', 'dumpling', 'dumpling_open', 'hand', 'hand_thin', 'hand_torn', 'head', 'drill', 'screw', 'drill_side', 'hand_stapler', 'hand_cutter', 'bg_shumai', 'bg_noodle', 'wok_boil', 'hand_kanna', 'hand_caulk', 'hand_hammer', 'hand_saw', 'cucumber', 'ribs', 'crank_wheel', 'crank_body', 'crank_hand', 'roll', 'staple', 'tofu', 'ruler', 'wrapper', 'shumai_top', 'pork', 'board', 'negipile', 'noodle', 'cucumber_smash', 'pegboard', 'grade_S', 'grade_A', 'grade_B', 'grade_F', 'stapler_hand', 'grade_H', 'g_kou', 'g_soku', 'g_tei', 'board_cab', 'cabshreds', 'gwrap', 'fball', 'yaki', 'ebi', 'bg_pork', 'shop_noren', 'shop_lantern', 'drill_red', 'drill_black', 'drill_gold', 'chunk0', 'chunk1', 'chunk2', 'chunk3', 'chunk4', 'chunk5', 'chunk6', 'chunk7', 'chef', 'cust', 'rev_flip', 'rev_stool', 'rev_hedgehog', 'rev_screws', 'bg_plate', 'bg_stool', 'bg_front', 'rev_shop', 'sign', 't2', 't4', 't7', 'p_pillar', 'p_window', 'p_prop', 'p_roof', 'r2b', 'r2c', 'r4b', 'r4c', 'swing', 'chef_smile', 'gum', 'r7a', 'r7b', 'r7c', 'ceil', 'kekkai'].map(function (n) { return load(n, 'assets/' + n + '.webp'); }).concat(document.fonts ? [
      document.fonts.load('40px "Potta"', 'ドリル飯店ぴたっDrillDiner').catch(function () {}), document.fonts.load('40px "YujiSyuku"', '餃子麻婆豆腐').catch(function () {}),
      Promise.all(['500', '700', '900'].map(function (w) { return document.fonts.load(w + ' 40px "ZenKaku"', '餃子0123Aa'); })).catch(function () {})] : [])).then(function () {
    ['hand', 'hand_thin', 'hand_torn'].forEach(function (n) { spr[n] = bake(img[n], HS, 34, 30); }); rebakeDrill(); spr.drill_side = bake(img.drill_side, DRL_S.ds, 30, 34);
    ready = true; layout(); lastT = now();
    titleEl.querySelector('h1 img').alt = T('ドリル飯店', 'Drill Diner');   // 題字 = 看板の絵(香港の金漆招牌。英語でも 看板は日本語のまま、下に 英語の名前)
    if (!JA) titleEl.classList.add('en');
    buildSettings(); toTitle(); requestAnimationFrame(loop);
    if (Q.get('stage')) S = +Q.get('stage') - 1;          // 検査用: ?stage=N で その面の伝票から
  });

  // 検査用の のぞき窓
  window.__gz = {
    get state() { return st; }, get game() { return game; }, get T0() { return T0; }, get endKind() { return endKind; }, get boil() { return boil; },
    get audio() { return NA ? { state: NAon ? 'native' : 'native-idle', rate: 0 } : AC ? { state: AC.state, rate: AC.sampleRate } : null; }, get drillSnd() { return drillSnd; },
    get settings() { return SET; }, get S() { return S; }, set S(v) { S = v; }, get mini() { return mini; }, cutY: function () { return cutY(); }, smashC: function () { return smashC(); }, sawLine: function () { return sawLine(mini); }, get prog() { return PROG; }, openCard: openCard, boardOpen: boardOpen, toTitle: toTitle,
    tap: function (x, y) { miniDown(now(), { x: x, y: y }); }, kDown: function (id, x, y, mouse) { kannaDown(now(), id, { x: x, y: y }, !!mouse); }, kMove: function (id, x, y) { kannaMove(now(), id, { x: x, y: y }); }, kUp: function (id) { kannaUp(now(), id); }, crankC: function () { return crankC(); }, caulkC: function () { return caulkC(); }, move: function (x, y) { miniMove(now(), { x: x, y: y }); }, lift: function (x, y) { miniUp(now(), { x: x, y: y }); }, get bgm() { return { song: BGM.song, step: BGM.step, on: BGM.on, step: BGM.step, layer: BGM.layer, tempo: BGM.tempo, gain: bgmBus ? bgmBus.gain.value : null, sfxGain: sfx ? sfx.gain.value : null }; }, setOpen: setOpen,
    grade: function (g, x, y, why) { grade(g, x, y, why); }, get shop() { return SHOP; }, get run() { return run; }, shopOpen: function (on) { shopOpen(on); }, buy: function (i) { buy(SHOPI[i]); }, get PREP() { return PREP; }, prepNext: function () { prepNext(); }, get STG() { return STG; }, cutOff: CUTOFF, cutEnds: function (L) { return cutEnds(L); },   // 判定の札だけ 出す(見た目の検査用)
    get story() { return STORY; }, get jolt() { return { x: J.x.x, y: J.y.x, r: J.r.x }; }, get task() { return task; }, get steps() { return steps; }, get si() { return si; }, get choice() { return choice; }, choose: function (k) { choose(k); }, zone: function (k) { return zoneScr(k); }, get sceneRes() { return sceneRes; }, get pcs() { return pcs; }, openEnd: function () { openEnd(); }, GAG_IDS: GAG_IDS, get TG() { return TG; }, get gag() { return gag; }, get gagQ() { return gagQ; }, startReveal: function () { startReveal(now()); }, openCard: openCard, bookOpen: bookOpen, get rv() { return rv; },
    render: RENDER, soundLog: soundLog, hapticLog: hapticLog, clockIn: clockIn, press: function () { press(now()); }, release: function () { release(now()); },
    setFake: function (t) { fake = t; lastT = t == null ? performance.now() : t; }, get fake() { return fake; },
    step: function (ms, each) { each = each || 16; for (var e = 0; e < ms - 1e-6; e += each) { fake += Math.min(each, ms - e); frame(fake); } },
    peak: function () { if (!analyser) return 0; var d = new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(d); var m = 0; for (var i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); return m; },
    loud: function () { if (!analyser) return null; var d = new Uint8Array(analyser.frequencyBinCount); analyser.getByteFrequencyData(d); var bi = 0; for (var i = 1; i < d.length; i++) if (d[i] > d[bi]) bi = i; return { hz: Math.round(bi * AC.sampleRate / analyser.fftSize), level: d[bi] }; }
  };
})();
