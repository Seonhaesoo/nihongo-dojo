// 차근차근 과정의 수업 한 개: 보기 → 바로 풀기 → 다음 수업. 짧은 복습(#/quick)도 여기 있다.
import { h, clear, ruby, rich, esc, stripMarkup, shuffle, sample, confirmDialog } from '../util.js';
import { db, item, sentenceOf, isSoundLesson } from '../data.js';
import * as store from '../store.js';
import { course, plain, finishLesson, nextLesson, lessonsToday, isDone, doneCount } from '../course.js';
import { exampleBlock, speakBtn, stamp } from '../ui.js';
import { detailFor, speechOf } from '../cards.js';
import { autoSpeak, canListen, speak, stop } from '../tts.js';
import { runQuiz, kanaQuestion, vocabQuestion, kanjiQuestion, grammarQuestion, questionFor, conjQuestion, sentenceQuestion, readWordQuestion } from '../quiz.js';
import { wordHangul, kanaHangul } from '../hangul.js';
import { EASY } from '../easy.js';
import { moviePlan, earTraining, phrasePage, compare } from '../movie.js';
import { PAIRS, pairsOf } from '../pairs.js';
import { PHRASES } from '../phrases.js';
import { listenScreen, textScreen, aboutQuestions, lineQuestions, lineQuestion } from './scene.js';
import { GRADE } from '../srs.js';
import { conjugate, VERB_FORMS, ADJ_FORMS } from '../conjugate.js';

// ───────── 문제 만들기 ─────────
/** 이 수업까지 배운 항목 */
function learnedBefore(l, type) {
  const ids = new Set();
  for (const x of course().lessons) { if (x.kind === 'items' && x.type === type) x.ids.forEach(id => ids.add(id)); if (x === l) break; }
  return [...ids].map(id => db.items.get(id));
}
function itemQuestions(l) {
  const items = l.ids.map(id => db.items.get(id));
  const upTo = learnedBefore(l, l.type);
  if (l.type === 'kana') {
    const same = upTo.filter(k => k.script === items[0].script);
    const pool = same.length >= 4 ? same : db.kana;
    const old = sample(same.filter(k => !l.ids.includes(k.id)), Math.min(3, Math.max(0, same.length - items.length)));
    return [...shuffle(items).map(k => kanaQuestion(k, 'k2r', pool)), ...shuffle([...items, ...old]).map(k => kanaQuestion(k, canListen() && Math.random() < .5 ? 'listen' : 'r2k', pool))];
  }
  if (l.type === 'kanji') return [...items.map(k => kanjiQuestion(k, 'k2m', upTo.length >= 8 ? upTo : db.kanji)), ...shuffle(items).map(k => kanjiQuestion(k, 'word', upTo.length >= 8 ? upTo : db.kanji))];
  const pool = upTo.length >= 8 ? upTo : db.vocab.filter(v => v.day === l.day);
  return [...shuffle(items).map(v => vocabQuestion(v, 'j2k', pool)), ...shuffle(items).map(v => vocabQuestion(v, 'k2j', pool))];
}
const lessonExamples = g => g.points.flatMap(p => p.examples).filter(e => !e.jp.includes('→'));
/** '書く → 書いて' 같은 예문은 모양 바꾸기 문제로 낸다 */
function changeQuestion(e, pool) {
  const pair = x => { const p = x.jp.split('→').map(s => s.trim()); return p.length === 2 ? p : null; };
  const me = pair(e);
  if (!me) return null;
  const [from, to] = me.map(stripMarkup);
  const v = db.vocab.find(x => x.jp === from);
  const form = v && [...VERB_FORMS, ...ADJ_FORMS].find(f => conjugate(v, f.key)?.jp === to);
  const q = form && conjQuestion(v, form);
  if (q) return q;
  const others = sample([...new Set(pool.map(pair).filter(Boolean).map(p => p[1]))].filter(t => t !== me[1]), 3);
  if (others.length < 2) return null;
  return { kind: 'choice', label: '어떻게 바뀔까요?', promptHtml: `<span class="quiz__sentence jp">${ruby(me[0])}</span><span class="quiz__sub">${esc(e.ko)}</span>`, speak: me[1],
    choices: shuffle([{ html: `<span class="jp">${ruby(me[1])}</span>`, correct: true }, ...others.map(t => ({ html: `<span class="jp">${ruby(t)}</span>`, correct: false }))]) };
}
function pointQuestions(l) {
  const g = db.items.get(l.g);
  const mine = l.points.flatMap(i => g.points[i].examples).filter(e => !e.jp.includes('→'));
  const pool = lessonExamples(g);
  const picked = sample(mine, 6);
  const arrows = l.points.flatMap(i => g.points[i].examples).filter(e => e.jp.includes('→'));
  const everyArrow = g.points.flatMap(p => p.examples).filter(e => e.jp.includes('→'));
  return [...picked.map(e => sentenceQuestion(e, pool)), ...sample(arrows, 6).map(e => changeQuestion(e, everyArrow)), ...sample(mine, 3).map(e => sentenceQuestion(e, pool, { reverse: true }))].filter(Boolean);
}
function mixQuestions(l) {
  const kana = learnedBefore(l, 'kana').filter(k => k.script === l.script);
  const known = new Set(learnedBefore(l, 'kana').flatMap(k => [...k.kana]));
  const own = new Set(kana.flatMap(k => [...k.kana]));
  const recent = new Set(kana.slice(-Math.min(20, kana.length)).flatMap(k => [...k.kana]));
  const seen = new Set();
  const all = [...db.kana.filter(k => k.word).map(k => k.word), ...db.vocab.map(v => ({ kana: v.kana, ko: v.ko, pos: v.pos }))].filter(w => w.kana.length > 1 && w.kana.length <= 7 && !/[〜\s]/.test(w.kana));
  const words = all
    .filter(w => !seen.has(w.kana) && seen.add(w.kana) && w.kana.length > 1 && w.kana.length <= 7 && [...w.kana].every(c => known.has(c) || c === 'ー' || (l.day >= 5 && (c === 'っ' || c === 'ッ'))) && [...w.kana].some(c => own.has(c) && !/[ー]/.test(c)));
  const fresh = words.filter(w => [...w.kana].some(c => recent.has(c)));
  const pick = sample(fresh.length >= 8 ? fresh : words, 8);
  return [...sample(kana, Math.max(6, 14 - pick.length)).map(k => kanaQuestion(k, 'k2r', kana)), ...pick.map(w => readWordQuestion(w, words.length >= 12 ? words : all))];
}
const unitWords = l => l.unit.lessons.filter(x => x.kind === 'items').flatMap(x => x.ids).map(id => db.items.get(id));
function endQuestions(l) {
  if (l.stage.drama) { const ex = unitWords(l).map(v => v.ex); return shuffle([...ex.map(e => lineQuestion(e, ex, 1)), ...sample(unitWords(l), 4).map(v => vocabQuestion(v, 'k2j', unitWords(l)))].filter(Boolean)); }
  const u = l.unit.lessons.filter(x => x.kind === 'items').flatMap(x => x.ids).map(id => db.items.get(id));
  const g = l.unit.lessons.find(x => x.kind === 'gquiz');
  const qs = sample(u, 10).map(x => questionFor(x, { vocab: ['j2k', 'k2j', 'listen'] }));
  if (g) { const ex = lessonExamples(db.items.get(g.g)); qs.push(...sample(ex, 3).map(e => sentenceQuestion(e, ex))); }
  return shuffle(qs.filter(Boolean));
}

function stageQuestions(l) {
  const ls = l.stage.lessons;
  const items = ls.filter(x => x.kind === 'items').flatMap(x => x.ids).map(id => db.items.get(id));
  const gs = [...new Set(ls.filter(x => x.g).map(x => x.g))].map(id => db.items.get(id)).filter(g => !isSoundLesson(g));
  const scenes = ls.filter(x => x.kind === 'scene').flatMap(x => x.scene.lines).filter(x => x.jp.length > 8);
  const pool = gs.flatMap(lessonExamples);
  const ex = [...sample(pool, scenes.length ? 5 : 6).map(e => sentenceQuestion(e, pool)), ...sample(scenes, pool.length ? 5 : 10).map(e => lineQuestion(e, scenes, 1))];
  return shuffle([...sample(items, 20 - ex.length).map(x => questionFor(x, { vocab: ['j2k', 'k2j', 'listen'] })), ...ex].filter(Boolean));
}

// ───────── 보여 주는 화면 ─────────
/** 긴 설명은 앞의 두 문장만 보이고 나머지는 접는다 */
function shortExplain(text) {
  const parts = String(text).split(/(?<=[다요]\.\*{0,2})\s+/);
  let cut = 0, len = 0;
  while (cut < parts.length && (cut === 0 || (cut < 2 && len + parts[cut].length < 130))) { len += parts[cut].length; cut++; }
  while (cut < parts.length && (parts.slice(0, cut).join(' ').match(/\*\*/g) || []).length % 2) cut++;
  return [parts.slice(0, cut).join(' '), parts.slice(cut).join(' ')];
}
function pointScreen(g, i) {
  const pt = g.points[i];
  const easy = EASY[`${g.id}#${i}`];
  const [first, rest] = g.drama ? [pt.explain] : easy ? [easy, plain(pt.explain)] : shortExplain(plain(pt.explain));
  return h('article', { class: 'lesson-point' },
    h('div', { class: 'lesson-point__head' }, h('p', { class: 'pattern jp', html: ruby(plain(pt.pattern)) }), h('p', { class: 'lesson-point__mean' }, plain(pt.meaning))),
    h('p', { class: 'point__explain', html: rich(first) }),
    h('div', { class: 'examples' }, pt.examples.map(ex => exampleBlock(ex))),
    rest ? h('details', { class: 'fold' }, h('summary', null, '더 알아보기'), h('p', { class: 'point__explain', html: rich(rest) })) : null);
}
function overview(l) {
  const items = l.ids.map(id => db.items.get(id));
  const cell = it => it.type === 'kana'
    ? h('li', { class: 'peek__glyph' }, h('span', { class: 'glyph' }, it.kana), h('b', null, it.ko.replace(/\(.*\)/, '')))
    : it.type === 'kanji' ? h('li', { class: 'peek__glyph' }, h('span', { class: 'glyph' }, it.kanji), h('b', null, it.hun))
      : h('li', { class: 'peek__word' }, h('span', { class: 'jp' }, it.kana), store.settings().hangul ? h('span', { class: 'say' }, wordHangul(it)) : null, h('b', null, it.ko), speakBtn(it.kana, { small: true }));
  return h('article', { class: 'peek' },
    h('p', { class: 'kicker' }, `${l.stage.no}단계 · ${l.unit.title}`),
    h('h1', { class: 'h1' }, l.title),
    h('p', { class: 'lead' }, l.type === 'kana' ? '오늘 배울 글자예요. 한 번 훑어보고, 하나씩 볼게요.' : l.type === 'kanji' ? '오늘 배울 한자예요. 하나씩 볼게요.' : '오늘 배울 단어예요. 소리를 듣고 따라 말해 보세요.'),
    h('ul', { class: `peek__list${items[0].type === 'vocab' ? ' peek__list--word' : ''}` }, items.map(cell)));
}

// ───────── 수업 진행 ─────────
export function lessonView([id]) {
  const l = course().byId.get(id);
  if (!l) { location.hash = '#/course'; return h('div'); }
  if (l.kind === 'link') { location.replace(`${l.href}?lesson=${l.id}`); return h('div'); }
  const root = h('div', { class: 'session' });
  const g = l.g && db.items.get(l.g);

  let screens = [], questions;
  if (l.kind === 'items') { screens = [() => overview(l), ...l.ids.map(x => () => detailFor(db.items.get(x)))]; questions = () => itemQuestions(l); }
  else if (l.kind === 'points') { screens = l.points.map(i => () => pointScreen(g, i)); questions = () => pointQuestions(l); }
  else if (l.kind === 'gquiz') questions = () => shuffle(g.quiz.map(q => ({ ...grammarQuestion(q, g), tag: null })));
  else if (l.kind === 'mix') questions = () => mixQuestions(l);
  else if (l.kind === 'stage') questions = () => stageQuestions(l);
  else if (l.kind === 'scene') { screens = [() => listenScreen(l), () => textScreen(l)]; questions = () => lineQuestions(l.scene); }
  else questions = () => endQuestions(l);

  let about = null; // 장면 수업에서 줄거리 문제를 푼 결과
  function show(i) {
    root._cleanup?.(); stop();
    if (l.kind === 'scene' && i === 1 && !about) { runQuiz(root, aboutQuestions(l.scene), { onExit: () => { location.hash = '#/'; }, onDone: r => { about = r; show(1); } }); window.scrollTo(0, 0); return; }
    const go = n => (n < screens.length ? show(n) : practice());
    const onKey = e => {
      if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.target.closest?.('button, a, summary'))) { e.preventDefault(); go(i + 1); }
      if (e.key === 'ArrowLeft' && i > 0) show(i - 1);
    };
    document.addEventListener('keydown', onKey);
    root._cleanup = () => document.removeEventListener('keydown', onKey);
    const exit = h('button', { class: 'quiz__exit', 'aria-label': '그만두기', onclick: async () => { if (await confirmDialog('여기서 그만둘까요? 이 수업은 다음에 처음부터 해요.', { okText: '그만두기', cancelText: '계속하기' })) location.hash = '#/'; } }, '×');
    clear(root).append(h('div', { class: 'quiz' },
      h('header', { class: 'quiz__bar' }, exit, h('div', { class: 'progress' }, h('div', { class: 'progress__fill', style: { width: `${(i / (screens.length + 1)) * 100}%` } })), h('span', { class: 'quiz__count' }, `보기 ${i + 1} / ${screens.length}`)),
      h('div', { class: 'quiz__body is-in' }, screens[i]()),
      h('footer', { class: 'quiz__foot quiz__foot--split' },
        h('button', { class: 'btn btn--ghost btn--lg', disabled: i === 0 || undefined, onclick: () => show(i - 1) }, '이전'),
        h('button', { class: 'btn btn--primary btn--lg', onclick: () => go(i + 1) }, i + 1 < screens.length && l.kind !== 'scene' ? '다음' : '문제 풀기'))));
    if (l.kind === 'items' && i > 0) autoSpeak(speechOf(db.items.get(l.ids[i - 1])));
    if (l.kind === 'points') { const ex = g.points[l.points[i]].examples[0]; if (ex && !isSoundLesson(g)) autoSpeak(ex.jp); }
    window.scrollTo(0, 0);
  }
  function practice() {
    root._cleanup?.(); root._cleanup = null; stop();
    window.scrollTo(0, 0);
    runQuiz(root, questions(), { requeue: true, onExit: () => { location.hash = '#/'; }, onDone: done });
  }
  function done({ right, total }) {
    if (about) { right += about.right; total += about.total; }
    const wasDone = isDone(l);
    const before = doneCount(l.stage.lessons);
    const added = finishLesson(l);
    const nx = nextLesson();
    const today = lessonsToday().length, goal = store.settings().dailyGoal;
    const stageDone = !wasDone && before + 1 >= l.stage.lessons.length;
    clear(root).append(h('div', { class: 'result' },
      stamp('済', { size: 'xl', animate: true }),
      h('h1', { class: 'h1' }, stageDone ? `${l.stage.no}단계를 마쳤어요!` : '수업 하나를 마쳤어요'),
      h('p', { class: 'result__detail' }, total ? `${total}문제 중 ${right}개를 한 번에 맞혔어요.` : '', added ? ` 배운 것 ${added}개는 내일 복습에 나와요.` : ''),
      h('p', { class: 'goal' }, Array.from({ length: Math.max(goal, today) }, (_, i) => h('span', { class: `goal__dot${i < today ? ' is-on' : ''}` })), h('span', null, today >= goal ? '오늘 할 일을 다 했어요' : `오늘 ${today} / ${goal}`)),
      h('div', { class: 'result__actions result__actions--stack' },
        nx ? h('a', { class: `btn ${today >= goal ? 'btn--ghost' : 'btn--primary'} btn--lg btn--block`, href: `#/lesson/${nx.id}` }, `다음 수업: ${nx.title}`) : null,
        h('a', { class: `btn ${today >= goal || !nx ? 'btn--primary' : 'btn--ghost'} btn--lg btn--block`, href: '#/' }, today >= goal || !nx ? '오늘은 여기까지' : '잠깐 쉬기'))));
    window.scrollTo(0, 0);
  }
  if (screens.length) show(0); else practice();
  return root;
}

// ───────── 영화 목표: 계획과 귀 훈련 ─────────
export function movieView() {
  const nx = nextLesson(), ls = course().basics, dr = course().lessons.filter(l => l.stage.drama);
  return moviePlan({ ear: store.earLog(), drama: dr.length ? { total: dr.length, left: dr.length - doneCount(dr) } : null, sub: '일본어', pick: '일상 애니메이션', left: ls.length - doneCount(ls), goal: () => store.settings().dailyGoal, setGoal: v => store.setSetting('dailyGoal', v), next: nx && `#/lesson/${nx.id}` });
}
const MOVIE = PHRASES.flatMap(g => g.list);
export const phrasesView = () => phrasePage(PHRASES, e => exampleBlock(e));
export function earView() {
  const heard = course().lessons.filter(l => l.kind === 'scene' && isDone(l)).flatMap(l => l.scene.lines).filter(x => x.jp.length > 8);
  heard.push(...course().lessons.filter(l => l.stage.drama && l.kind === 'end' && isDone(l)).flatMap(unitWords).map(v => v.ex));
  const pool = course().lessons.filter(l => l.kind === 'points' && isDone(l)).map(l => [db.items.get(l.g), l]).filter(([g]) => !isSoundLesson(g))
    .flatMap(([g, l]) => l.points.flatMap(i => g.points[i].examples)).filter(e => !e.jp.includes('→')).concat(heard);
  const pairQ = ({ tip, a, b }) => {
    const [me, other] = Math.random() < .5 ? [a, b] : [b, a], html = ([k, ko]) => `<b class="jp">${k}</b> ${esc(ko)}`;
    return { kind: 'choice', label: '어느 쪽으로 들리나요?', promptHtml: '<span class="quiz__ear">🔊</span>', revealHtml: `<span class="quiz__big jp">${me[0]}</span>`, speakOnShow: me[0], replay: me[0], rate: .9, speak: me[0], afterHtml: compare(tip, [a, b].map(x => [x[0], html(x)])), choices: [a, b].map(x => ({ html: `${html(x)} <small class="say">${kanaHangul(x[0])}</small>`, correct: x === me })) };
  };
  // 한 낱말을 비우고 들려준다
  const parts = e => [...e.jp.matchAll(/\{([^{}|]+)\|([^{}|]+)\}/g)].map(m => ({ raw: m[0], kana: m[2] }));
  const all = [...new Map(pool.flatMap(parts).map(p => [p.kana, p])).values()];
  const gapQ = e => {
    const has = parts(e), me = sample(has.filter(p => p.kana.length > 1), 1)[0] || has[0];
    if (!me) return null;
    const others = shuffle(all).filter(p => !has.some(x => x.kana === p.kana)).sort((a, b) => Math.abs(a.kana.length - me.kana.length) - Math.abs(b.kana.length - me.kana.length)).slice(0, 2);
    if (others.length < 2) return null;
    const q = sentenceQuestion(e, pool), cell = p => `<span class="jp">${ruby(p.raw)}</span> <small class="say">${kanaHangul(p.kana)}</small>`;
    return q && { ...q, ex: e, label: '빈칸에 들리는 말을 고르세요', promptHtml: `<span class="quiz__sentence jp">${ruby(e.jp.replace(me.raw, '＿＿＿'))}</span>`, speakOnShow: e.jp, replay: e.jp, rate: .9, choices: shuffle([me, ...others].map(p => ({ html: cell(p), correct: p === me }))) };
  };
  return earTraining({ missed: store.missed, log: store.earLog, add: store.addEar, speak, count: pool.length, listen: canListen(), start: (root, rate, done, set) => runQuiz(root, set === 'pair' ? sample(pairsOf(PAIRS), 10).map(pairQ) : set === 'gap' ? shuffle(pool).map(gapQ).filter(Boolean).slice(0, 10) : (set === 'miss' ? shuffle(store.missed()).slice(0, 10) : sample(set === 'movie' ? MOVIE : pool, 10)).map(e => {
    const q = sentenceQuestion(e, set === 'movie' ? MOVIE : set === 'miss' ? MOVIE.concat(pool) : pool);
    return q && { ...q, ex: e, label: '듣고 뜻을 고르세요', revealHtml: q.promptHtml, promptHtml: '<span class="quiz__ear">🔊</span>', speakOnShow: e.jp, replay: e.jp, rate };
  }), { requeue: true, onExit: () => { location.hash = '#/'; }, onDone: done, onAnswer: (q, ok, first) => { if (q.ex && first && (!ok || set === 'miss')) store.setMissed({ jp: q.ex.jp, ko: q.ex.ko }, !ok); } }) });
}

// ───────── 짧은 복습: 고르는 문제로 최대 20개 ─────────
export const REVIEW_SIZE = 20;
function reviewQuestion(cardId) {
  const s = cardId.includes('#') && !cardId.endsWith('#r') ? sentenceOf(cardId) : null;
  if (s) return sentenceQuestion(s.ex, lessonExamples(s.lesson));
  const it = item(cardId);
  if (!it) return null;
  if (cardId.endsWith('#r')) return vocabQuestion(it, 'k2j');
  return questionFor(it, { kanji: ['k2m', 'word'], vocab: ['j2k', 'k2j', 'listen'] });
}
export function quickReview() {
  const root = h('div', { class: 'session' });
  const due = store.dueCards();
  const cards = store.getState().cards;
  const picked = shuffle(due).sort((a, b) => cards[a].due - cards[b].due).slice(0, REVIEW_SIZE);
  const qs = picked.map(id => { const q = reviewQuestion(id); return q && { ...q, card: id }; }).filter(Boolean);
  const nx = nextLesson();
  const finish = (right, total) => {
    const left = store.dueCards().length;
    clear(root).append(h('div', { class: 'result' },
      stamp('済', { size: 'xl', animate: true }),
      h('h1', { class: 'h1' }, total ? '복습을 마쳤어요' : '오늘은 복습할 것이 없어요'),
      total ? h('p', { class: 'result__detail' }, `${total}문제 중 ${right}개를 한 번에 맞혔어요.${left ? ` 남은 ${left}개는 다음에 또 나와요.` : ''}`) : null,
      h('div', { class: 'result__actions result__actions--stack' },
        nx ? h('a', { class: 'btn btn--primary btn--lg btn--block', href: `#/lesson/${nx.id}` }, `오늘 수업: ${nx.title}`) : null,
        h('a', { class: 'btn btn--ghost btn--lg btn--block', href: '#/' }, '첫 화면으로'))));
  };
  if (!qs.length) { finish(0, 0); return root; }
  runQuiz(root, qs, {
    requeue: true, onExit: () => { location.hash = '#/'; },
    // 틀리면 '다시', 맞히면 '알았음'. 틀린 것도 다시 풀어 맞히면 내일 또 나온다.
    onAnswer: (q, ok) => store.gradeCard(q.card, ok ? GRADE.GOOD : GRADE.AGAIN),
    onDone: ({ right, total }) => finish(right, total)
  });
  return root;
}
