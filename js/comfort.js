'use strict';
// ===== 舒適度：手機輕輕震一下、系統設了「減少動態效果」就少一點晃動 =====
const CALM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const HAP = { at: -1e9, ok: !!navigator.vibrate, ms: { collect: 12, buy: 18, coin: 10, serve: 8, error: [20, 50, 20], levelUp: [15, 40, 15, 40, 30] } };
addEventListener('pointerup', () => { HAP.at = performance.now(); }, true);
// 只有玩家自己點的那一下才震（店員自動做的事不震）；升級例外
Object.keys(HAP.ms).forEach(k => { const f = SFX[k]; if (f) SFX[k] = (...a) => { if (HAP.ok && S && S.hap !== false && (k === 'levelUp' || performance.now() - HAP.at < 200)) { try { navigator.vibrate(HAP.ms[k]); } catch (e) { /* 不支援就算了 */ } } return f(...a); }; });
