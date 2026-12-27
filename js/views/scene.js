// 긴 대화 듣기: 글자 없이 듣기 → 무슨 이야기인지 풀기 → 글자 보며 다시 듣기 → 한 줄씩 듣고 맞히기
import { h, clear, ruby, esc, shuffle, sample } from '../util.js';
import { speak, stop, canListen } from '../tts.js';
import { sayLine } from '../ui.js';
import { sentenceHangul } from '../hangul.js';
import { sentenceQuestion } from '../quiz.js';
import { course, isDone } from '../course.js';
import { db, isSoundLesson } from '../data.js';

const VOICE = { A: { voice: 0, pitch: 1.1 }, B: { voice: 1, pitch: .85 } };
const RATES = [[.8, '천천히'], [1, '보통'], [1.2, '영화처럼']];
let rate = .8; // 읽는 빠르기
let echo = false; // 한 줄마다 따라 말할 틈을 둘지

/** 장면 듣기 상자. text 가 거짓이면 글자를 숨긴다 */
export function player(scene, { text = false, onEnd } = {}) {
  let run = 0;
  const rows = scene.lines.map(x => h('li', { class: `talk talk--${x.who}` }, h('button', { class: 'talk__b', type: 'button', onclick: () => { halt(); say(x); } },
    text ? [h('span', { class: 'jp talk__jp', html: ruby(x.jp) }), sayLine(sentenceHangul(x.jp)), h('span', { class: 'talk__ko' }, x.ko)] : h('span', { class: 'talk__dots', 'aria-label': '대사 다시 듣기' }, '● ● ●'))));
  const say = x => speak(x.jp, { ...VOICE[x.who], rate });
  const btn = h('button', { class: 'btn btn--primary btn--lg btn--block', type: 'button', onclick: () => (run && btn.dataset.on ? halt() : play()) }, '🔊 처음부터 듣기');
  function halt() { run++; delete btn.dataset.on; btn.textContent = '🔊 처음부터 듣기'; rows.forEach(r => r.classList.remove('is-on')); stop(); }
  async function play() {
    halt();
    const me = run;
    btn.dataset.on = '1'; btn.textContent = '멈추기';
    for (let i = 0; i < rows.length; i++) {
      rows[i].classList.add('is-on');
      if (text) rows[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const from = Date.now();
      await say(scene.lines[i]);
      if (me !== run) return;
      if (!el.isConnected) { stop(); return; }
      if (echo) { // 방금 들은 말만큼 쉬어 준다
        btn.textContent = '지금 따라 말하세요'; rows[i].classList.add('is-me');
        await new Promise(r => setTimeout(r, Math.max(1500, Math.min(9000, (Date.now() - from) * 1.3))));
        rows[i].classList.remove('is-me');
        if (me !== run) return;
        if (!el.isConnected) return;
        btn.textContent = '멈추기';
      }
      rows[i].classList.remove('is-on');
    }
    halt(); onEnd?.();
  }
  const seg = h('div', { class: 'seg' }, RATES.map(([v, t]) => h('button', { class: `seg__btn${v === rate ? ' is-active' : ''}`, type: 'button', onclick: e => { rate = v; [...seg.children].forEach(b => b.classList.toggle('is-active', b === e.currentTarget)); } }, t)));
  const el = h('div', { class: `scene${text ? '' : ' scene--ear'}` }, h('div', { class: 'scene__bar' }, canListen() ? btn : h('p', { class: 'notice' }, '이 기기에는 일본어 음성이 없어요. 글자로 읽어 보세요.'), seg, canListen() ? h('label', { class: 'scene__opt' }, h('input', { type: 'checkbox', checked: echo || undefined, onchange: e => { echo = e.target.checked; } }), ' 한 줄씩 따라 말하기') : null), h('ul', { class: 'talks' }, rows));
  el.halt = halt; el.play = play;
  return el;
}

const head = (l, title, lead) => [h('p', { class: 'kicker' }, `${l.stage.no}단계 · ${l.unit.title}`), h('h1', { class: 'h1' }, title), h('p', { class: 'lead' }, lead)];
export const listenScreen = l => h('article', { class: 'peek' }, head(l, '글자 없이 들어요', `${l.scene.about}. 다 못 알아들어도 괜찮아요. 무슨 이야기인지만 짐작해 보세요.`), player(l.scene));
export const textScreen = l => h('article', { class: 'peek' }, head(l, '글자를 보며 다시 들어요', '한 줄을 누르면 그 줄만 들려요. 따라 말해 보세요.'), player(l.scene, { text: true }));

export const aboutQuestions = scene => scene.quiz.map(({ q, a }) => ({ kind: 'choice', label: '어떤 이야기였나요?', promptHtml: `<span class="quiz__sentence ko">${esc(q)}</span>`, choices: shuffle(a.map((t, i) => ({ html: esc(t), correct: i === 0 }))) }));
/** 대사 하나를 듣고 뜻 고르기. 소리가 없으면 글자로 */
export function lineQuestion(x, pool, r) {
  const q = sentenceQuestion(x, pool);
  return q && canListen() ? { ...q, label: '듣고 뜻을 고르세요', revealHtml: q.promptHtml, promptHtml: '<span class="quiz__ear">🔊</span>', speakOnShow: x.jp, replay: x.jp, rate: r } : q;
}
export const lineQuestions = (scene, n = 6) => sample(scene.lines.filter(x => x.jp.length > 5), n).map(x => lineQuestion(x, scene.lines, rate)).filter(Boolean);

/** 틀어 놓고 들을 것: 마친 장면, 그다음 기초 단원에서 배운 문장(문장이 없는 단원은 낱말) */
export function playlist() {
  const word = v => ({ jp: /[㐀-鿿々]/.test(v.jp) ? `{${v.jp}|${v.kana}}` : /[0-9]/.test(v.jp) ? v.kana : v.jp, ko: v.ko }); // 숫자는 가나로 적어야 적힌 대로 읽는다
  const scenes = [], basics = [];
  for (const s of course().stages) for (const u of s.units) {
    const done = u.lessons.filter(isDone);
    if (s.drama) { done.filter(l => l.kind === 'scene').forEach(l => scenes.push({ title: l.scene.title, lines: l.scene.lines })); continue; }
    let lines = done.filter(l => l.kind === 'points').flatMap(l => { const g = db.items.get(l.g); return isSoundLesson(g) ? [] : l.points.flatMap(i => g.points[i].examples); }).filter(e => !e.jp.includes('→'));
    if (!lines.length && s.no === 2) lines = done.filter(l => l.type === 'vocab').flatMap(l => l.ids.map(id => word(db.items.get(id))));
    if (lines.length) basics.push({ title: u.title, lines: lines.map(e => ({ who: 'A', jp: e.jp, ko: e.ko })) });
  }
  return { list: [...scenes, ...basics], scenes: scenes.length };
}

/** 마친 장면을 이어서 틀어 놓고 듣는 화면 (#/scenes) */
export function scenesView() {
  const { list, scenes } = playlist();
  const head = h('header', { class: 'page-head' }, h('div', { class: 'page-head__main' }, h('p', { class: 'kicker' }, '귀 훈련'), h('h1', { class: 'h1' }, '틀어 놓고 듣기'), h('p', { class: 'lead' }, list.length ? '배운 말이 이어서 나와요. 밥 먹거나 쉴 때 틀어 놓으세요. 화면을 끄면 소리도 멈춰요.' : '2단계 인사말부터 배운 말이 여기에 모여요.')));
  if (!list.length) return h('div', { class: 'page' }, head, h('a', { class: 'btn btn--primary btn--lg btn--block', href: '#/course' }, '배우는 순서 보기'));
  let at = 0, text = false, lock = null;
  const box = h('div'), root = h('div', { class: 'page' }, head, box);
  const items = list.map((l, i) => h('button', { class: 'seg__btn', type: 'button', onclick: () => go(i, true) }, l.title));
  function go(i, start) {
    box._p?.halt(); at = i;
    const p = player(list[i], { text, onEnd: () => go((i + 1) % list.length, true) });
    box._p = p;
    items.forEach((b, j) => b.classList.toggle('is-active', j === i));
    clear(box).append(h('h2', { class: 'h2' }, list[i].title), h('label', { class: 'scene__opt' }, h('input', { type: 'checkbox', checked: text || undefined, onchange: e => { text = e.target.checked; go(at); } }), ' 글자 보기'), p);
    if (start) { p.play(); navigator.wakeLock?.request('screen').then(w => { lock?.release(); lock = w; if (!root.isConnected) w.release(); }).catch(() => {}); }
  }
  go(scenes ? 0 : list.length - 1); // 기초만 했으면 가장 최근에 배운 것부터
  root.append(...[['장면', 0, scenes], ['기초에서 배운 말', scenes, list.length]].filter(([, a, b]) => b > a).map(([t, a, b], k) => h('details', { class: 'card', open: !k || undefined }, h('summary', { class: 'h2' }, `${t} ${b - a}개`), h('div', { class: 'scene__list', style: { marginTop: '12px' } }, items.slice(a, b)))));
  root._cleanup = () => { box._p?.halt(); lock?.release(); };
  return root;
}
