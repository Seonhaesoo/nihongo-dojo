// 중국어 음성
import { settings } from './store.js';
const synth = window.speechSynthesis;
let voices = [];
const refresh = () => { voices = synth ? synth.getVoices().filter(v => /^(zh|cmn)/i.test(v.lang) && !/HK|yue|cantonese/i.test(v.lang + v.name)) : []; };
if (synth) { refresh(); synth.addEventListener?.('voiceschanged', refresh); }
export function hasVoice() { if (!voices.length) refresh(); return voices.length > 0; }
/** 음성 목록이 아직 비어 있는 휴대폰은 소리가 난다고 본다 */
export const canListen = () => !!synth && (synth.getVoices().length === 0 || hasVoice());
const score = v => (/CN|Hans/i.test(v.lang) ? 5 : 0) + (/natural|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 3 : 0) + (/xiaoxiao|yunxi|tingting/i.test(v.name) ? 1 : 0);
/** 다 읽을 때까지 기다린다 */
export const speakEnd = t => new Promise(r => { speak(t, undefined, r); if (!synth) r(); setTimeout(r, 2500 + t.length * 450); });
export function speak(t, rate, onend) {
  if (!synth || !t) return;
  const busy = synth.speaking || synth.pending;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(t.replace(/\s/g, ''));
  u.lang = 'zh-CN'; u.rate = rate ?? settings().rate;
  if (onend) u.onend = onend;
  const v = hasVoice() && voices.slice().sort((a, b) => score(b) - score(a))[0];
  if (v) u.voice = v;
  if (busy) setTimeout(() => synth.speak(u), 70); else synth.speak(u);
}
export const auto = t => { if (settings().autoSpeak) speak(t); };
export const stop = () => synth?.cancel();
