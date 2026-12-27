// 긴 대화 듣기: 글자 없이 듣기 → 줄거리 문제 → 글자 보며 다시 듣기 → 한 줄씩 듣고 맞히기
import { h, clear, esc, shuffle, sample } from '../../js/util.js';
import { speakEnd, speak, stop, canListen } from './tts.js';
import { full, sayHtml, meaningQ, replyQ } from './quiz.js';
import { lessons } from './course.js';
import * as store from './store.js';

const RATES = [[.75, '천천히'], [1, '보통'], [1.2, '영화처럼']];
let rate = .75; // 읽는 빠르기
let echo = false; // 한 줄마다 따라 말할 틈을 둘지
export function player(talk, { text = false, onEnd } = {}) {
  let run = 0;
  const rows = talk.map(x => h('li', { class: `talk talk--${x.who}` }, h('button', { class: 'talk__b', type: 'button', onclick: () => { halt(); speak(x.zh, rate, null, x.who); } },
    text ? [h('div', { html: full(x, 'word--line') + sayHtml(x.py) }), h('span', { class: 'talk__ko' }, x.ko)] : h('span', { class: 'talk__dots', 'aria-label': '대사 다시 듣기' }, '● ● ●'))));
  const btn = h('button', { class: 'btn btn--primary btn--lg btn--block', type: 'button', onclick: () => (btn.dataset.on ? halt() : play()) }, '🔊 처음부터 듣기');
  function halt() { run++; delete btn.dataset.on; btn.textContent = '🔊 처음부터 듣기'; rows.forEach(r => r.classList.remove('is-on')); stop(); }
  async function play() {
    halt();
    const me = run;
    btn.dataset.on = '1'; btn.textContent = '멈추기';
    for (let i = 0; i < rows.length; i++) {
      rows[i].classList.add('is-on');
      if (text) rows[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const from = Date.now();
      await speakEnd(talk[i].zh, rate, talk[i].who);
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
  const el = h('div', { class: `scene${text ? '' : ' scene--ear'}` }, h('div', { class: 'scene__bar' }, canListen() ? btn : h('p', { class: 'notice' }, '이 기기에는 중국어 음성이 없어요. 글자로 읽어 보세요.'), seg, canListen() ? h('label', { class: 'scene__opt' }, h('input', { type: 'checkbox', checked: echo || undefined, onchange: e => { echo = e.target.checked; } }), ' 한 줄씩 따라 말하기') : null), h('ul', { class: 'talks' }, rows));
  el.halt = halt; el.play = play;
  return el;
}
const head = (l, title, lead) => [h('p', { class: 'kicker' }, `${l.stage.no}단계 · ${l.unit.title}`), h('h1', { class: 'h1' }, title), h('p', { class: 'lead' }, lead)];
export const listenScreen = l => h('article', { class: 'peek' }, head(l, '글자 없이 들어요', `${l.unit.about}. 다 못 알아들어도 괜찮아요. 무슨 이야기인지만 짐작해 보세요.`), player(l.unit.talk));
export const textScreen = l => h('article', { class: 'peek' }, head(l, '글자를 보며 다시 들어요', '한 줄을 누르면 그 줄만 들려요. 따라 말해 보세요.'), player(l.unit.talk, { text: true }));
export const aboutQuestions = u => u.quiz.map(([q, ...a]) => ({ label: '어떤 이야기였나요?', prompt: `<span class="quiz__sentence ko">${esc(q)}</span>`, after: '', choices: shuffle(a.map((t, i) => ({ html: esc(t), ok: i === 0 }))) }));
export function lineQuestions(l) {
  const t = l.unit.talk, far = l.stage.units.flatMap(u => (u === l.unit ? [] : u.talk)), listen = canListen();
  return [...sample(t.filter(x => x.zh.length > 5), 6).map(x => { const q = meaningQ(x, t, listen ? 'listen' : 'see'); return q && { ...q, rate }; }), ...sample(t.slice(0, -1).map((x, i) => [x, t[i + 1]]), 2).map(([a, b]) => replyQ(a, b, far))];
}

/** 마친 장면을 이어서 틀어 놓고 듣는 화면 (#/scenes) */
export function scenesView() {
  const list = lessons.filter(l => l.kind === 'scene' && store.isDone(l.id));
  const top = h('header', { class: 'page-head' }, h('div', { class: 'page-head__main' }, h('p', { class: 'kicker' }, list.length ? `장면 ${list.length}개` : '귀 훈련'), h('h1', { class: 'h1' }, '틀어 놓고 듣기'), h('p', { class: 'lead' }, list.length ? '배운 장면이 이어서 나와요. 밥 먹거나 쉴 때 틀어 놓으세요. 화면을 끄면 소리도 멈춰요.' : '11단계부터 나오는 장면 수업을 마치면 여기에 모여요.')));
  if (!list.length) return h('div', { class: 'page' }, top, h('a', { class: 'btn btn--primary btn--lg btn--block', href: '#/course' }, '배우는 순서 보기'));
  let at = 0, text = false, lock = null, now = null;
  const box = h('div'), root = h('div', { class: 'page' }, top, box);
  const items = list.map((l, i) => h('button', { class: 'seg__btn', type: 'button', onclick: () => go(i, true) }, l.sub));
  function go(i, start) {
    now?.halt(); at = i;
    now = player(list[i].unit.talk, { text, onEnd: () => go((i + 1) % list.length, true) });
    items.forEach((b, j) => b.classList.toggle('is-active', j === i));
    clear(box).append(h('h2', { class: 'h2' }, list[i].sub), h('label', { class: 'scene__opt' }, h('input', { type: 'checkbox', checked: text || undefined, onchange: e => { text = e.target.checked; go(at); } }), ' 글자 보기'), now);
    if (start) { now.play(); navigator.wakeLock?.request('screen').then(w => { lock?.release(); lock = w; if (!root.isConnected) w.release(); }).catch(() => {}); }
  }
  go(0);
  root.append(h('section', { class: 'card' }, h('h2', { class: 'h2', style: { marginBottom: '12px' } }, '장면 고르기'), h('div', { class: 'scene__list' }, items)));
  root._cleanup = () => { now?.halt(); lock?.release(); };
  return root;
}
