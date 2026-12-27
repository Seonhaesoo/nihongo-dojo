// 수업 한 개(보기 → 문제 → 다음 수업)와 복습
import { h, clear, rich, shuffle, sample, confirmDialog } from '../../js/util.js';
import { moviePlan, earTraining, phrasePage, compare } from '../../js/movie.js';
import { pairsOf } from '../../js/pairs.js';
import { PAIRS } from './pairs.js';
import { PHRASES } from './phrases.js';
import { stages, lessons, byId, words, sentences, nextLesson, doneCount, cardsOf, knownWords, knownSentences } from './course.js';
import * as store from './store.js';
import { meaningQ, zhQ, toneQ, pinyinQ, orderQ, replyQ, runQuiz, full, sayHtml, plainZh, contour, MOVE } from './quiz.js';
import { syllables, toneOf, tones, syllableHangul } from './pinyin.js';
import { speak, speakEnd, auto, stop, canListen } from './tts.js';
import { listenScreen, textScreen, aboutQuestions, lineQuestions } from './scene.js';
import { drawWord } from './stroke.js';
import { dayNum } from '../../js/util.js';

const btnSpeak = (t, small) => h('button', { class: `speak${small ? ' speak--sm' : ''}`, 'aria-label': '듣기', onclick: () => speak(t) }, h('span', { 'aria-hidden': 'true' }, '🔊'));
export const exRow = s => h('div', { class: 'ex' }, h('div', { class: 'ex__row' }, h('div', { html: full(s, 'word--line') }), btnSpeak(s.zh, true)), h('div', { html: sayHtml(s.py) }), h('p', { class: 'ex__ko' }, s.ko));

function questions(l) {
  const listen = canListen(), first = l.stage.no === 1;
  if (l.kind === 'words') {
    const pool = knownWords(l).length >= 8 ? knownWords(l) : l.stage.words;
    if (first) return [...shuffle(l.words).map(w => toneQ(w)), ...shuffle(l.words).map(w => pinyinQ(w, pool)), ...shuffle(l.words).map(w => meaningQ(w, pool))];
    return [...shuffle(l.words).map(w => meaningQ(w, pool)), ...shuffle(l.words).map((w, i) => (listen && i % 2 ? meaningQ(w, pool, 'listen') : zhQ(w, pool)))];
  }
  if (l.kind === 'points') {
    const ex = l.points.flatMap(p => p.ex), known = knownSentences(l), pool = known.length >= 6 ? known : l.stage.sents;
    if (first) return shuffle([...ex.filter(e => !/^\d성/.test(e.ko)).map(e => meaningQ(e, pool)), ...ex.map(toneQ)]);
    return [...shuffle(ex).map(e => meaningQ(e, pool)), ...shuffle(ex).map(e => orderQ(e) || zhQ(e, pool))];
  }
  if (l.kind === 'scene') return lineQuestions(l);
  if (l.kind === 'talk') {
    const t = l.unit.talk, far = l.stage.units.flatMap(u => (u === l.unit ? [] : u.talk));
    return [...t.map(x => meaningQ(x, [...t, ...far], listen ? 'listen' : 'see')), ...t.slice(0, -1).map((x, i) => replyQ(x, t[i + 1], far)), ...sample(t.map(orderQ).filter(Boolean), 2)];
  }
  const ws = l.kind === 'end' ? l.unit.words : l.stage.words, ss = l.kind === 'end' ? l.unit.points.flatMap(p => p.ex) : l.stage.sents;
  const pool = knownWords(l), spool = knownSentences(l);
  if (first) return shuffle([...sample(ws, l.kind === 'end' ? 4 : 7), ...(ws.length ? [] : ss)].map(toneQ).concat(sample(ws, l.kind === 'end' ? 4 : 7).map(w => pinyinQ(w, l.stage.words)), sample(ws, l.kind === 'end' ? 3 : 6).map(w => meaningQ(w, pool.length > 8 ? pool : l.stage.words, listen ? 'listen' : 'see'))));
  const n = l.kind === 'end' ? 6 : 10;
  const orders = shuffle(ss).map(orderQ).filter(Boolean).slice(0, l.kind === 'end' ? 5 : 7);
  return shuffle([...orders, ...sample(ss, 3).map(s => meaningQ(s, spool, listen ? 'listen' : 'see')), ...sample(ws, n).map((w, i) => (i % 3 === 0 ? meaningQ(w, pool, 'bare') : i % 3 === 1 ? zhQ(w, pool) : meaningQ(w, pool, listen ? 'listen' : 'see')))]);
}

const TONE = { 0: '경성', 1: '1성', 2: '2성', 3: '3성', 4: '4성' };
function wordScreen(w) {
  return h('article', { class: 'wcard' }, h('div', { html: full(w, 'word--hero') }), h('div', { class: 'wcard__say', html: sayHtml(w.py) }),
    h('p', { class: 'wcard__ko' }, w.ko), h('div', { class: 'btnrow btnrow--mid' }, h('button', { class: 'btn btn--ghost', onclick: () => speak(w.zh) }, '🔊 듣기'), h('button', { class: 'btn btn--ghost', onclick: () => speak(w.zh, .5) }, '천천히')),
    h('ul', { class: 'tones' }, syllables(w.py).map(s => h('li', { html: `${contour(toneOf(s)) || '<span class="contour contour--dot">·</span>'}<small>${TONE[toneOf(s)]}</small>` }))),
    w.tip ? h('p', { class: 'notice' }, w.tip) : null, strokes(w));
}
/** 소리 단계의 보기: 글자마다 소리가 움직이는 모양을 그린다. 원래와 다르게 소리 나면 두 줄로 견준다 */
function toneRow(s) {
  const t = tones(s), sy = syllables(s.py), diff = t.some(x => x.base !== x.said);
  const line = (name, key) => h('div', { class: `tline${key === 'said' && diff ? ' tline--now' : ''}` }, name ? h('b', { class: 'tline__name' }, name) : null,
    t.map((x, i) => h('span', { class: `tline__cell${key === 'said' && x.base !== x.said ? ' is-new' : ''}`, html: `<i>${syllableHangul(sy[i])}</i>${contour(x[key]) || '<span class="contour contour--dot">·</span>'}<small>${MOVE[x[key]]}</small>` })));
  return h('div', { class: 'ex' }, h('div', { class: 'ex__row' }, h('div', { html: full(s, 'word--line') }), h('div', { class: 'btnrow' }, btnSpeak(s.zh, true), h('button', { class: 'btn btn--ghost btn--sm', onclick: () => speak(s.zh, .5) }, '천천히'))),
    h('p', { class: 'ex__ko' }, s.ko), diff ? [line('원래', 'base'), line('말할 때', 'said')] : line('', 'said'));
}
const pointScreen = (p, sound) => h('article', { class: 'lesson-point' }, h('div', { class: 'lesson-point__head' }, h('p', { class: 'pattern zh' }, p.pattern), h('p', { class: 'lesson-point__mean' }, p.mean)),
  h('p', { class: 'point__explain', html: rich(p.text) }), h('div', { class: 'examples' }, p.ex.map(sound ? toneRow : exRow)));
function talkScreen(l) {
  const t = l.unit.talk;
  let run = 0;
  const all = async () => { const me = ++run; for (const x of t) { if (me !== run || !el.isConnected) return; rows.get(x).classList.add('is-on'); await speakEnd(x.zh); rows.get(x).classList.remove('is-on'); } };
  const rows = new Map(t.map(x => [x, h('li', { class: `talk talk--${x.who}` }, h('button', { class: 'talk__b', onclick: () => { run++; speak(x.zh); } }, h('div', { html: full(x, 'word--line') + sayHtml(x.py) }), h('span', { class: 'talk__ko' }, x.ko)))]));
  const el = h('article', { class: 'peek' }, h('p', { class: 'kicker' }, `${l.stage.no}단계 · ${l.unit.title}`), h('h1', { class: 'h1' }, '짧은 대화'), h('p', { class: 'lead' }, '먼저 전체를 듣고, 한 줄씩 눌러 따라 말해 보세요.'),
    h('button', { class: 'btn btn--ghost btn--block', onclick: all }, '🔊 전체 듣기'), h('ul', { class: 'talks' }, [...rows.values()]));
  return el;
}
/** 한자 쓰는 순서: 펼칠 때 그림 자료를 받는다 */
const strokes = w => h('details', { class: 'fold', ontoggle: e => { const box = e.target.querySelector('.hz'); if (e.target.open && !box.childElementCount) drawWord(box, w.zh); } }, h('summary', null, '쓰는 순서 보기'), h('div', { class: 'hz' }));
const overview = l => h('article', { class: 'peek' }, h('p', { class: 'kicker' }, `${l.stage.no}단계 · ${l.unit.title}`), h('h1', { class: 'h1' }, l.title), h('p', { class: 'lead' }, l.stage.no === 1 ? '소리에만 집중하세요. 글자는 안 외워도 돼요.' : '듣고 소리 내어 따라 말해 보세요.'),
  h('ul', { class: 'plist' }, l.words.map(w => h('li', null, h('div', { html: full(w, 'word--line') + sayHtml(w.py) }), h('b', null, w.ko), btnSpeak(w.zh, true)))));

const home = () => { location.hash = '#/'; };
export function lessonView([id]) {
  const l = byId.get(id);
  if (!l) { location.hash = '#/course'; return h('div'); }
  const root = h('div', { class: 'session' });
  const screens = l.kind === 'words' ? [() => overview(l), ...l.words.map(w => () => { auto(w.zh); return wordScreen(w); })] : l.kind === 'talk' ? [() => talkScreen(l)] : l.kind === 'scene' ? [() => listenScreen(l), () => textScreen(l)] : l.kind === 'points' ? l.points.map(p => () => { auto(p.ex[0].zh); return pointScreen(p, l.stage.no === 1); }) : [];
  let about = null; // 장면 수업에서 줄거리 문제를 푼 결과
  function show(i) {
    root._cleanup?.();
    if (l.kind === 'scene') stop();
    if (l.kind === 'scene' && i === 1 && !about) { runQuiz(root, aboutQuestions(l.unit), { onExit: home, onDone: r => { about = r; show(1); } }); return; }
    const go = () => (i + 1 < screens.length ? show(i + 1) : practice());
    const onKey = e => { if (e.key === 'ArrowRight') go(); if (e.key === 'ArrowLeft' && i) show(i - 1); };
    document.addEventListener('keydown', onKey); root._cleanup = () => document.removeEventListener('keydown', onKey);
    clear(root).append(h('div', { class: 'quiz' }, h('header', { class: 'quiz__bar' },
      h('button', { class: 'quiz__exit', 'aria-label': '그만두기', onclick: async () => { if (await confirmDialog('여기서 그만둘까요? 이 수업은 다음에 처음부터 해요.', { okText: '그만두기', cancelText: '계속하기' })) home(); } }, '×'),
      h('div', { class: 'progress' }, h('div', { class: 'progress__fill', style: { width: `${i / (screens.length + 1) * 100}%` } })), h('span', { class: 'quiz__count' }, `보기 ${i + 1} / ${screens.length}`)),
      h('div', { class: 'quiz__body is-in' }, screens[i]()),
      h('footer', { class: 'quiz__foot quiz__foot--split' }, h('button', { class: 'btn btn--ghost btn--lg', disabled: i === 0 || undefined, onclick: () => show(i - 1) }, '이전'), h('button', { class: 'btn btn--primary btn--lg', onclick: go }, i + 1 < screens.length && l.kind !== 'scene' ? '다음' : '문제 풀기'))));
    window.scrollTo(0, 0);
  }
  function practice() { root._cleanup?.(); if (l.kind === 'scene') stop(); runQuiz(root, questions(l), { onExit: home, onDone: end }); }
  function end({ right, total }) {
    if (about) { right += about.right; total += about.total; }
    const was = store.isDone(l.id), stageDone = !was && doneCount(l.stage.lessons) + 1 === l.stage.lessons.length;
    const added = store.finish(l.id, cardsOf(l)), nx = nextLesson(), today = store.logFor(dayNum()).lessons.length, goal = store.settings().goal, ok = today >= goal;
    clear(root).append(h('div', { class: 'result' }, h('span', { class: 'stamp stamp--xl stamp--in' }, '好'), h('h1', { class: 'h1' }, stageDone ? `${l.stage.no}단계를 마쳤어요!` : '수업 하나를 마쳤어요'),
      h('p', { class: 'result__detail' }, `${total}문제 중 ${right}개를 한 번에 맞혔어요.${added ? ` 배운 것 ${added}개는 내일 복습에 나와요.` : ''}`),
      h('p', { class: 'goal' }, Array.from({ length: Math.max(goal, today) }, (_, i) => h('span', { class: `goal__dot${i < today ? ' is-on' : ''}` })), h('span', null, ok ? '오늘 할 일을 다 했어요' : `오늘 ${today} / ${goal}`)),
      h('div', { class: 'result__actions result__actions--stack' }, nx ? h('a', { class: `btn ${ok ? 'btn--ghost' : 'btn--primary'} btn--lg btn--block`, href: `#/lesson/${nx.id}` }, `다음 수업: ${nx.title}`) : null, h('a', { class: `btn ${ok || !nx ? 'btn--primary' : 'btn--ghost'} btn--lg btn--block`, href: '#/' }, ok || !nx ? '오늘은 여기까지' : '잠깐 쉬기'))));
    window.scrollTo(0, 0);
  }
  if (screens.length) show(0); else practice();
  return root;
}

export function movieView() {
  const nx = nextLesson(), ls = lessons.filter(l => !l.stage.drama), dr = lessons.filter(l => l.stage.drama);
  return moviePlan({ ear: store.earLog(), drama: dr.length ? { total: dr.length, left: dr.length - doneCount(dr) } : null, sub: '중국어', pick: '일상 드라마나 어린이 만화', left: ls.length - doneCount(ls), goal: () => store.settings().goal, setGoal: v => store.set('goal', v), next: nx && `#/lesson/${nx.id}` });
}
const MOVIE = PHRASES.flatMap(g => g.list);
export const phrasesView = () => phrasePage(PHRASES, exRow);
const SMALL = new Set([...'的了吗呢吧啊是不很也都就还在有我你他她这那个一二两几没太']);
export function earView() {
  const pool = lessons.filter(l => l.stage.no > 1 && store.isDone(l.id)).flatMap(l => (l.kind === 'points' ? l.points.flatMap(p => p.ex) : l.kind === 'talk' || l.kind === 'scene' ? l.unit.talk.filter(x => x.zh.length > 4) : []));
  const pairQ = ({ tip, a, b }) => {
    const w = [a, b].map(([zh, py, ko]) => ({ zh, py, ko })), me = sample(w, 1)[0], html = x => `${full(x)} <span class="cmp__ko">${x.ko}</span>`;
    return { label: '어느 쪽으로 들리나요?', prompt: '<span class="quiz__ear">🔊</span>', play: me.zh, rate: .9, reveal: full(me), speak: me.zh, fixed: true, after: compare(tip, w.map(x => [x.zh, html(x)])), choices: w.map(x => ({ html: html(x), ok: x === me })) };
  };
  // 한 낱말을 비우고 들려준다
  const parts = x => { const z = x.zh.split(' ').flatMap(t => t.split(/(?<=[，。？！])/)).map(t => t.replace(/[，。？！]/g, '')).filter(Boolean), p = x.py.split(' '); return z.length === p.length ? z.map((zh, i) => ({ zh, py: p[i], i })) : []; };
  const all = [...new Map(pool.flatMap(parts).filter(w => !SMALL.has(w.zh)).map(w => [w.zh, w])).values()];
  const gapQ = x => {
    const has = parts(x), me = sample(has.filter(w => !SMALL.has(w.zh)), 1)[0];
    if (!me || has.length < 2) return null;
    const others = shuffle(all).filter(w => !has.some(y => y.zh === w.zh || y.py === w.py)).sort((a, b) => Math.abs(a.zh.length - me.zh.length) - Math.abs(b.zh.length - me.zh.length)).slice(0, 2);
    if (others.length < 2) return null;
    let n = -1;
    const line = x.zh.split(/([ ，。？！])/).map(t => (!t || /[ ，。？！]/.test(t) ? t.trim() : ++n === me.i ? '＿＿' : t)).join('');
    return { ex: x, label: '빈칸에 들리는 말을 고르세요', prompt: `<span class="zh gap">${line}</span>`, play: x.zh, rate: .9, noText: true, speak: x.zh, after: `<div class="ex">${full(x, 'word--line')}${sayHtml(x.py)}<p class="ex__ko">${x.ko}</p></div>`, choices: shuffle([me, ...others].map(w => ({ html: full(w), ok: w === me }))) };
  };
  return earTraining({ missed: store.missed, log: store.earLog, add: store.addEar, speak, count: pool.length, listen: canListen(), start: (root, rate, done, set) => runQuiz(root, set === 'pair' ? sample(pairsOf(PAIRS), 10).map(pairQ) : set === 'gap' ? shuffle(pool).map(gapQ).filter(Boolean).slice(0, 10) : (set === 'miss' ? shuffle(store.missed()).slice(0, 10) : sample(set === 'movie' ? MOVIE : pool, 10)).map(x => { const q = meaningQ(x, set === 'movie' ? MOVIE : set === 'miss' ? MOVIE.concat(pool) : pool, 'listen'); return q && { ...q, ex: x, rate }; }), { onExit: home, onDone: done, onAnswer: (q, ok, first) => { if (q.ex && first && (!ok || set === 'miss')) store.setMissed({ zh: q.ex.zh, py: q.ex.py, ko: q.ex.ko }, !ok); } }) });
}

export const REVIEW = 20;
export function reviewView() {
  const root = h('div', { class: 'session' }), listen = canListen();
  const qs = shuffle(store.due().slice(0, REVIEW)).map(id => {
    const s = sentences.get(id), w = words.get(id);
    let q = null;
    if (s) q = (Math.random() < .6 && orderQ(s)) || meaningQ(s, [...sentences.values()].filter(x => x.stage === s.stage));
    else if (w) { const pool = [...words.values()].filter(x => Math.abs(x.stage - w.stage) <= 1); const m = sample(w.stage === 1 ? ['tone', 'py', 'see'] : ['bare', 'zh', listen ? 'listen' : 'see'], 1)[0]; q = m === 'tone' ? toneQ(w) : m === 'py' ? pinyinQ(w, pool) : m === 'zh' ? zhQ(w, pool) : meaningQ(w, pool, m); }
    return q && { ...q, card: id };
  }).filter(Boolean);
  const nx = nextLesson();
  const end = ({ right, total }) => { const left = store.due().length; clear(root).append(h('div', { class: 'result' }, h('span', { class: 'stamp stamp--xl stamp--in' }, '好'), h('h1', { class: 'h1' }, total ? '복습을 마쳤어요' : '오늘은 복습할 것이 없어요'), total ? h('p', { class: 'result__detail' }, `${total}문제 중 ${right}개를 한 번에 맞혔어요.${left ? ` 남은 ${left}개는 다음에 또 나와요.` : ''}`) : null,
    h('div', { class: 'result__actions result__actions--stack' }, nx ? h('a', { class: 'btn btn--primary btn--lg btn--block', href: `#/lesson/${nx.id}` }, `오늘 수업: ${nx.title}`) : null, h('a', { class: 'btn btn--ghost btn--lg btn--block', href: '#/' }, '첫 화면으로')))); };
  runQuiz(root, qs, { onExit: home, onDone: end, onAnswer: (q, ok) => store.gradeCard(q.card, ok ? 2 : 0) });
  return root;
}
export { stages };
