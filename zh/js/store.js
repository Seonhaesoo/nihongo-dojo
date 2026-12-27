// 중국어 학습 기록 (localStorage). 일본어 도장의 기록과는 따로다.
import { dayNum, dateKey } from '../../js/util.js';
import { introduce, grade as srsGrade, isDue } from '../../js/srs.js';
const KEY = 'zhongwen-dojo.v1';
const DEF = { theme: 'auto', hangul: true, autoSpeak: true, rate: 0.85, goal: 3, welcomed: false };
const fresh = () => ({ version: 1, settings: { ...DEF }, cards: {}, done: {}, log: {}, ear: [], missed: [] });
let state = fresh(), timer = null;
export function load() {
  try { const p = JSON.parse(localStorage.getItem(KEY) || 'null'); if (p) state = { ...fresh(), ...p, settings: { ...DEF, ...p.settings } }; } catch (e) { console.warn('기록을 읽지 못했어요', e); }
}
export function flush() { clearTimeout(timer); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error(e); } }
function save() { clearTimeout(timer); timer = setTimeout(flush, 120); }
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
export const settings = () => state.settings;
export function set(k, v) { state.settings[k] = v; save(); }
const log = () => (state.log[dateKey()] ||= { lessons: [], reviews: 0 });
export const logFor = n => state.log[dateKey(n)];
export const isDone = id => id in state.done;
export function finish(id, cardIds) {
  const today = dayNum(); let n = 0;
  for (const c of cardIds) if (!state.cards[c]) { state.cards[c] = introduce(today); n++; }
  state.done[id] = today;
  if (!log().lessons.includes(id)) log().lessons.push(id);
  save(); return n;
}
/** 앞 수업을 아는 것으로 넘긴다. 복습 카드는 만들지 않는다. */
export function skip(ids) { for (const id of ids) if (!(id in state.done)) state.done[id] = 'skip'; save(); }
export const hasSkip = () => Object.values(state.done).includes('skip');
export function undoSkip() { for (const k in state.done) if (state.done[k] === 'skip') delete state.done[k]; save(); }
export function due() { const t = dayNum(); return Object.keys(state.cards).filter(k => isDue(state.cards[k], t)).sort((a, b) => state.cards[a].due - state.cards[b].due); }
export function gradeCard(id, g) { const c = state.cards[id]; if (!c) return; srsGrade(c, g, dayNum()); log().reviews++; save(); }
/** 귀 훈련 점수 (최근 200번) */
export const earLog = () => state.ear;
export function addEar(x) { state.ear = [...state.ear, { d: dayNum(), ...x }].slice(-200); save(); }
/** 귀 훈련에서 놓친 문장 (최근 30개). 다시 듣고 맞히면 빠진다 */
export const missed = () => state.missed;
export function setMissed(x, on) { state.missed = state.missed.filter(m => m.zh !== x.zh); if (on) state.missed = [...state.missed, x].slice(-30); save(); }
export const cardCount = () => Object.keys(state.cards).length;
export const active = n => { const l = logFor(n); return !!l && (l.lessons.length > 0 || l.reviews > 0); };
export function streak() { let n = dayNum(), c = 0; if (!active(n)) n--; while (active(n)) { c++; n--; } return c; }
export const isNew = () => !Object.keys(state.done).length;
export const exportData = () => JSON.stringify({ app: 'zhongwen-dojo', state }, null, 1);
export function importData(t) { const o = JSON.parse(t); if (o.app !== 'zhongwen-dojo' || !o.state?.cards) throw new Error('중국어 백업 파일이 아니에요.'); state = { ...fresh(), ...o.state, settings: { ...DEF, ...o.state.settings } }; flush(); }
