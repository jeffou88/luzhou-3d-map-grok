'use strict';
// ===== 環境音：雨聲、夜晚蟲鳴、清晨鳥叫（全部即時合成，不用下載；跟著「音效」開關，暫停或切到背景會一起停）=====
const AMB = { rain: null, bad: false, next: 0 };
function ambRainNode() {                                           // 雨聲：一段 3 秒的雜訊循環，濾掉刺耳的高音和悶悶的低音
  const n = AC.sampleRate * 3, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0), fade = Math.floor(AC.sampleRate * 0.2);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  for (let i = 0; i < 260; i++) { const p = fade + Math.floor(Math.random() * (n - fade * 3)), a = 1.2 + Math.random() * 1.6; for (let j = 0; j < 90; j++) d[p + j] += a * Math.exp(-j / 18) * Math.sin(j * 0.55); }   // 零星的雨滴
  const s = AC.createBufferSource(), hp = AC.createBiquadFilter(), lp = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = b; s.loop = true; hp.type = 'highpass'; hp.frequency.value = 450; lp.type = 'lowpass'; lp.frequency.value = 3800; g.gain.value = 0;
  s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(SFX_GAIN); s.start(); return { s, g };
}
// 溪水和瀑布：低沉的水聲，忽大忽小；離白銀之瀑越近越響，進到旅館裡變小聲
function ambWaterNode() {
  const n = AC.sampleRate * 4, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < n; i++) { q = q * 0.86 + (Math.random() * 2 - 1) * 0.3; const u = i / n * 6.2832; d[i] = q * (0.8 + 0.2 * Math.sin(u * 3) * Math.sin(u * 5 + 1)); }
  const s = AC.createBufferSource(), hp = AC.createBiquadFilter(), lp = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; s.loop = true; hp.type = 'highpass'; hp.frequency.value = 160; lp.type = 'lowpass'; lp.frequency.value = 1500; g.gain.value = 0; s.connect(hp); hp.connect(lp); lp.connect(g); g.connect(SFX_GAIN); s.start(); return { s, g, lp };
}
function ambWater(on, t) {
  let v = 0, f = 1500; if (on && POV.active && POV.cam) { const p = POV.cam.position, F = Math.hypot(p.x - GZ.cx, p.z + 127.5, p.y - 2), D = Math.hypot(Math.max(0, Math.abs(p.x - GZ.cx) - GZ.rw), Math.max(0, GZ.y0 - p.z, p.z - GZ.y1), p.y - 1), k = gzIn(p.x, p.z) && p.y < 4 ? 0.35 : 1; v = F < 60 ? k * (0.3 / (1 + F * F / 60) + 0.05 * Math.exp(-D / 4)) : 0; if (v < 0.004) v = 0; f = k < 1 ? 600 : 1100 + 1500 * Math.exp(-F / 9); }
  if (v && !AMB.water) AMB.water = ambWaterNode(); const W = AMB.water; if (!W) return; W.g.gain.setTargetAtTime(v, t, on ? 0.5 : 0.1); W.lp.frequency.setTargetAtTime(f, t, 0.5); AMB.wq = v ? 0 : (AMB.wq || 0) + 1; if (AMB.wq > 12) { W.s.stop(); W.g.disconnect(); AMB.water = null; AMB.wq = 0; }
}
function ambTick() {
  if (AMB.bad || !AC || AC.state !== 'running') return;
  try {
    const mini = (typeof BB !== 'undefined' && BB.active) || (typeof MINI !== 'undefined' && !!MINI.web), on = S.sfx && !mini, walk = POV.active, t = AC.currentTime;
    const w = !on ? 0 : walk && RAIN.u ? RAIN.u.value.x * (RAIN.w > 0.02 ? 1 : 0) * RAIN.w : RAIN.w, want = w * (walk ? 0.17 : 0.09);   // 店裡聽到的雨小聲一點
    if (want > 0.002 && !AMB.rain) AMB.rain = ambRainNode();
    if (AMB.rain) { AMB.rain.g.gain.setTargetAtTime(want, t, on ? 1.2 : 0.1); if (want <= 0.002) { AMB.quiet = (AMB.quiet || 0) + 1; if (AMB.quiet > 12) { AMB.rain.s.stop(); AMB.rain.g.disconnect(); AMB.rain = null; AMB.quiet = 0; } } else AMB.quiet = 0; }
    ambWater(on, t); fundSound(on, t); if (!on || t < AMB.next || RAIN.w > 0.1) return;
    const dk = darkness(), v = walk ? 1 : 0.55;
    if (dk > 0.6 && walk && inSnow(POV.cam.position.x, POV.cam.position.z) > 0.5) return;     // 雪國的冬夜沒有蟲鳴，只剩水聲
    if (dk > 0.6) { ambCricket(t + 0.05, v * 0.045); AMB.next = t + 2.4 + Math.random() * 3.2; }
    else if (S.clock > 300 && S.clock < 600) { ambBird(t + 0.05, v * 0.06); AMB.next = t + 4 + Math.random() * 7; }
  } catch (e) { AMB.bad = true; console.error(e); }                // 出錯就整個關掉，不影響遊戲
}
function ambCricket(t, vol) {                                      // 鈴蟲：「鈴——鈴——」，一個音快速抖動
  const f = 3900 + Math.random() * 500, n = 2 + Math.floor(Math.random() * 2);
  for (let k = 0; k < n; k++) {
    const o = AC.createOscillator(), g = AC.createGain(), l = AC.createOscillator(), lg = AC.createGain(), e = AC.createGain(), a = t + k * 0.62, D = 0.5;
    o.frequency.value = f; l.frequency.value = 26; lg.gain.value = 0.5; g.gain.value = 0.5; l.connect(lg); lg.connect(g.gain);
    e.gain.setValueAtTime(0.0001, a); e.gain.linearRampToValueAtTime(vol, a + 0.18); e.gain.linearRampToValueAtTime(0.0001, a + D);
    o.connect(g); g.connect(e); e.connect(SFX_GAIN); o.start(a); l.start(a); o.stop(a + D + 0.02); l.stop(a + D + 0.02);
  }
}
function ambBird(t, vol) {                                         // 小鳥：兩到四聲短短的啾啾
  const f = 2500 + Math.random() * 900, n = 2 + Math.floor(Math.random() * 3);
  for (let k = 0; k < n; k++) tone(SFX_GAIN, t + k * (0.13 + Math.random() * 0.05), 'sine', k % 2 ? [f * 1.25, f * 0.95] : [f, f * 1.3], 0.1, vol * (0.7 + Math.random() * 0.3), 0.02);
}
setInterval(ambTick, 400);
