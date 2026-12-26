'use strict';
// ===== 音樂與音效：背景音樂是音檔〈早晨的爵士〉，音效用 Web Audio 即時合成 =====

let AC = null, MUSIC_GAIN = null, SFX_GAIN = null, NOISE = null;

// 瀏覽器規定要在使用者第一次點擊後才能發聲
function initAudio() {
  if (!AC) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    AC = new Ctx();
    MUSIC_GAIN = AC.createGain(); MUSIC_GAIN.connect(AC.destination);
    SFX_GAIN = AC.createGain(); SFX_GAIN.gain.value = 0.5; SFX_GAIN.connect(AC.destination);
    NOISE = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = NOISE.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    startBgm();
  }
  syncAudio();
}
// 依設定與暫停狀態開關聲音
function syncAudio() {
  if (!AC) return;
  const mini = (typeof BB !== 'undefined' && BB.active) || (typeof MINI !== 'undefined' && !!MINI.web); // 小遊戲（早餐方塊、網頁小遊戲）裡不放主遊戲的音樂
  MUSIC_GAIN.gain.setTargetAtTime(S.music && !mini ? (typeof FSN !== 'undefined' && FSN.duck ? 0.07 : 0.3) : 0, AC.currentTime, mini ? 0.15 : typeof FSN !== 'undefined' && AC.currentTime > 2 ? 0.4 : 0.05);
  const run = (!S.pausedAt || mini || S.panelPause) && !document.hidden; // 開面板的自動暫停不關音樂
  if (run && AC.state === 'suspended') AC.resume();
  if (!run && AC.state === 'running') AC.suspend();
}

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

// 單音：type 波形、freq 頻率（可給 [起, 迄] 做滑音）、dur 秒、vol 音量
function tone(out, t, type, freq, dur, vol, attack = 0.005) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type;
  if (Array.isArray(freq)) { o.frequency.setValueAtTime(freq[0], t); o.frequency.exponentialRampToValueAtTime(freq[1], t + dur); }
  else o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(out, t, dur, vol, filterType, freq) {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NOISE;
  f.type = filterType; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
}

// ---------- 背景音樂：〈早晨的爵士〉，所有場景共用、無縫循環 ----------
const BGM_URL = 'assets/bgm-morning-jazz.mp3';
let bgmStarted = false;
async function startBgm() {
  if (bgmStarted) return;
  bgmStarted = true;
  try {
    const buf = await AC.decodeAudioData(await (await fetch(BGM_URL)).arrayBuffer());
    // MP3 解碼後頭尾會多出編碼器留的空白，直接循環會「喀」一下停頓：找出第一個與最後一個有聲音的取樣，只循環中間
    const d = buf.getChannelData(0), TH = 1e-4;
    let a = 0, b = d.length - 1;
    while (a < b && Math.abs(d[a]) < TH) a++;
    while (b > a && Math.abs(d[b]) < TH) b--;
    const src = AC.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = a / buf.sampleRate;
    src.loopEnd = (b + 1) / buf.sampleRate;
    src.connect(MUSIC_GAIN);
    src.start(0, src.loopStart);
  } catch (e) {
    bgmStarted = false;   // 載入失敗（例如離線）就下次點擊再試
  }
}

// ---------- 風鈴 ----------
// 金屬管的泛音不是整數倍（約 1、2.76、5.4、8.93 倍）；每個音用兩個差一點點的頻率疊起來，會有風鈴特有的「嗡嗡」微微晃動；
// 尾音長（約 3 秒），再加一點回音
let CHIME = null;
function chimeBus() {
  if (CHIME && CHIME.context === AC) return CHIME;
  const dry = AC.createGain(), d = AC.createDelay(1), fb = AC.createGain(), lp = AC.createBiquadFilter(), wet = AC.createGain();
  d.delayTime.value = 0.23; fb.gain.value = 0.3; lp.type = 'lowpass'; lp.frequency.value = 4500; wet.gain.value = 0.3;
  dry.connect(SFX_GAIN); dry.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(SFX_GAIN);
  return (CHIME = dry);
}
function chimeNote(t, midi, vol) {
  const f = mtof(midi), out = chimeBus();
  [[1, 1, 3.2], [2.76, 0.3, 1.2], [5.4, 0.12, 0.5], [8.93, 0.05, 0.25]].forEach(([r, a, dur], i) => {
    if (f * r > 15000) return;
    const beat = i === 0 ? 1.3 : 2.5; // 兩個差幾赫茲的音疊起來 → 微微晃動
    tone(out, t, 'sine', f * r, dur, vol * a * 0.6, 0.003);
    tone(out, t, 'sine', f * r + beat, dur * 0.9, vol * a * 0.4, 0.003);
  });
}
const CHIME_SCALE = [79, 81, 84, 86, 88, 91, 93, 96, 98, 100]; // 五聲音階（G5 起），隨便怎麼響都和諧

// ---------- 音效 ----------
function sfx(fn) {
  if (!AC || !S.sfx || AC.state !== 'running') return;
  fn(AC.currentTime + 0.01);
}
const SFX = {
  tap: () => sfx(t => tone(SFX_GAIN, t, 'square', 660, 0.05, 0.15)),
  pet: dog => sfx(t => dog ? [0, 0.16].forEach(d => tone(SFX_GAIN, t + d, 'sawtooth', [520, 260], 0.09, 0.16)) : (tone(SFX_GAIN, t, 'triangle', [620, 960], 0.14, 0.24), tone(SFX_GAIN, t + 0.13, 'triangle', [960, 540], 0.3, 0.24))),   // 汪汪／喵
  cook: () => sfx(t => { tone(SFX_GAIN, t, 'triangle', [500, 900], 0.1, 0.3); noise(SFX_GAIN, t + 0.05, 0.35, 0.25, 'bandpass', 3500); }),
  collect: () => sfx(t => { tone(SFX_GAIN, t, 'triangle', 880, 0.15, 0.4); tone(SFX_GAIN, t + 0.08, 'triangle', 1320, 0.25, 0.4); }),
  coin: () => sfx(t => { tone(SFX_GAIN, t, 'square', 988, 0.08, 0.2); tone(SFX_GAIN, t + 0.07, 'square', 1319, 0.3, 0.2); }),
  serve: () => sfx(t => tone(SFX_GAIN, t, 'sine', [400, 820], 0.09, 0.25)),
  angry: () => sfx(t => tone(SFX_GAIN, t, 'sawtooth', [220, 110], 0.35, 0.15)),
  error: () => sfx(t => { tone(SFX_GAIN, t, 'square', 196, 0.09, 0.15); tone(SFX_GAIN, t + 0.11, 'square', 185, 0.12, 0.15); }),
  buy: () => sfx(t => [1047, 1319, 1568, 2093].forEach((f, k) => tone(SFX_GAIN, t + k * 0.06, 'triangle', f, 0.25, 0.3))),
  tram: () => sfx(t => { [0, 0.28].forEach(d => { tone(SFX_GAIN, t + d, 'sine', 1568, 0.5, 0.18); tone(SFX_GAIN, t + d, 'sine', 2093, 0.35, 0.08); }); }), // 叮叮
  // 方塊消除：一串風鈴被風吹響，音和時間都隨機錯開；消越多行響越多下，連擊時多幾下、偏高音
  chime: (lines, combo) => sfx(t => {
    const n = 3 + lines * 2 + Math.min(4, Math.max(0, combo - 1)), lo = Math.min(4, Math.max(0, combo - 1));
    let at = 0, last = -1;
    for (let k = 0; k < n; k++) {
      let i; do { i = lo + Math.floor(Math.random() * (CHIME_SCALE.length - lo)); } while (i === last && CHIME_SCALE.length - lo > 1);
      last = i;
      chimeNote(t + at, CHIME_SCALE[i], 0.2 * (0.7 + Math.random() * 0.3));
      at += 0.05 + Math.random() * 0.13;
    }
  }),
  levelUp: () => sfx(t => {
    [72, 76, 79, 84].forEach((m, k) => tone(SFX_GAIN, t + k * 0.11, 'square', mtof(m), 0.18, 0.18));
    [84, 88, 91].forEach(m => tone(SFX_GAIN, t + 0.46, 'triangle', mtof(m), 0.7, 0.25));
  }),
};
