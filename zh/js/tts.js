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
export const speakEnd = (t, rate, who) => new Promise(r => { speak(t, rate, r, who); if (!synth) r(); setTimeout(r, 2500 + t.length * 450); });
/** who: 대화에서 말하는 사람(A·B). 목소리와 높이를 다르게 읽는다 */
export function speak(t, rate, onend, who) {
  if (!synth || !t) return;
  const busy = synth.speaking || synth.pending;
  stop();
  const u = new SpeechSynthesisUtterance(t.replace(/\s/g, ''));
  u.lang = 'zh-CN'; u.rate = rate ?? settings().rate;
  if (onend) u.onend = onend;
  const v = hasVoice() && voices.slice().sort((a, b) => score(b) - score(a));
  if (v) u.voice = (who === 'B' && v.filter(x => /CN|Hans/i.test(x.lang))[1]) || v[0];
  if (who) u.pitch = who === 'A' ? 1.1 : .85;
  if (busy) wait = setTimeout(() => synth.speak(u), 70); else synth.speak(u);
}
export const auto = t => { if (settings().autoSpeak) speak(t); };
let wait = 0; // 앞 소리를 끊고 잠깐 뒤에 읽으려고 기다리는 것. 멈추면 이것도 없앤다
export const stop = () => { clearTimeout(wait); synth?.cancel(); };
