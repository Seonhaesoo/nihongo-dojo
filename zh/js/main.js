// 화면 나누기: 오늘 · 과정 · 복습 · 단어장 · 설정
import { h, clear, modal, confirmDialog, toast, dayNum, weekdayKo, pct } from '../../js/util.js';
import * as store from './store.js';
import { loadCourse, stages, lessons, words, nextLesson, doneCount, minutes } from './course.js';
import { lessonView, reviewView, movieView, earView, phrasesView, exRow, REVIEW } from './lesson.js';
import { scenesView, playlist } from './scene.js';
import { speak, stop, hasVoice } from './tts.js';
import { byId } from './course.js';

const stampEl = (t, size, ghost) => h('span', { class: `stamp stamp--${size}${ghost ? ' stamp--ghost' : ''}` }, t);
const row = (l, state) => h('li', null, h('a', { class: `path__row${state === 'done' ? ' is-done' : ''}${state === 'now' ? ' is-now' : ''}`, href: `#/lesson/${l.id}` }, h('span', { class: 'path__mark', 'aria-label': state === 'done' ? '마침' : undefined }, state === 'done' ? '✓' : ''), h('span', { class: 'path__text' }, h('b', { class: 'zh' }, l.title), h('small', { class: 'zh' }, l.sub)), state === 'now' ? h('span', { class: 'chip chip--accent' }, '지금') : null));

function welcome() {
  const note = h('p', { class: 'welcome__voice' });
  const m = modal(h('div', { class: 'welcome' }, h('h2', { class: 'h1' }, '처음이어도 괜찮아요'),
    h('ol', { class: 'steps-guide' }, h('li', null, h('b', null, '빨간 버튼만 누르세요.'), ' 배울 것이 순서대로 나와요.'), h('li', null, h('b', null, '처음엔 소리부터.'), ' 한자를 몰라도 시작할 수 있어요.'), h('li', null, h('b', null, '한글 발음은 대강이에요.'), ' 꼭 소리를 듣고 따라 하세요.')),
    h('div', { class: 'welcome__sound' }, h('button', { class: 'btn btn--ghost', onclick: () => { speak('你好'); note.textContent = hasVoice() ? '“니하오”가 들리면 준비 끝이에요.' : '이 기기에는 중국어 음성이 없을 수 있어요. 안 들리면 설정을 봐 주세요.'; } }, '🔊 소리 확인'), note),
    h('button', { class: 'btn btn--primary btn--lg btn--block', onclick: () => { m.close(); location.hash = `#/lesson/${nextLesson().id}`; } }, '첫 수업 시작'),
    h('button', { class: 'btn btn--ghost btn--block', onclick: () => { m.close(); location.hash = '#/course'; } }, '병음은 읽을 줄 알아요')), { onClose: () => store.set('welcomed', true) });
}
function homeView() {
  const nx = nextLesson(), goal = store.settings().goal, today = dayNum(), log = store.logFor(today), due = store.due().length;
  const did = (log?.lessons || []).map(id => byId.get(id)).filter(Boolean), need = due > 0 && (log?.reviews || 0) < REVIEW;
  const rest = lessons.filter(l => !store.isDone(l.id)).slice(0, Math.max(0, goal - did.length)), all = !need && !rest.length;
  const main = need ? { href: '#/review', k: '먼저 할 것', t: `배운 것 ${Math.min(due, REVIEW)}개 복습`, s: '고르는 문제예요. 5분이면 끝나요.', c: '복습 시작' }
    : nx ? { href: `#/lesson/${nx.id}`, k: `${nx.stage.no}단계 · ${nx.unit.title}`, t: nx.title, s: nx.sub, c: all ? '하나 더 하기' : did.length ? '다음 수업 시작' : '오늘 수업 시작', a: `약 ${minutes(nx)}분` }
      : { href: '#/words', k: '모두 마쳤어요', t: `수업 ${lessons.length}개를 다 했어요`, s: '복습은 계속 나와요.', c: '단어장 보기' };
  const ear = store.earLog().filter(x => x.d === today).length; // 하루 한 번 권하는 귀 훈련
  const cur = nx?.stage, dow = (new Date(Date.now() - 4 * 3600000).getDay() + 6) % 7;
  if (store.isNew() && !store.settings().welcomed) setTimeout(() => { if ((location.hash || '#/') === '#/') welcome(); }, 300);
  return h('div', { class: 'page page--home' }, h('p', { class: 'brand brand--row' }, '중국어 도장', h('a', { href: '../' }, '일본어로 →')),
    h('section', { class: 'now card card--ink' }, h('p', { class: 'kicker kicker--light' }, main.k), h('h1', { class: 'now__title zh' }, main.t), h('p', { class: 'now__sub zh' }, main.s), h('a', { class: 'btn btn--primary btn--lg btn--block', href: main.href }, main.c), main.a ? h('p', { class: 'now__aside' }, main.a) : null),
    h('section', { class: 'card' }, h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, all && did.length ? '오늘 할 일을 다 했어요' : '오늘 할 것'), h('a', { class: 'card__aside', href: '#/settings' }, `하루 ${goal}개`)),
      h('ol', { class: 'path__list' }, did.map(l => row(l, 'done')), rest.map((l, i) => row(l, !need && !i ? 'now' : '')), ear || !store.isNew() ? h('li', null, h('a', { class: `path__row${ear ? ' is-done' : ''}`, href: '#/ear' }, h('span', { class: 'path__mark' }, ear ? '✓' : ''), h('span', { class: 'path__text' }, h('b', null, '귀 훈련 10문제'), h('small', null, ear ? `오늘 ${ear}번 했어요` : '소리만 듣고 맞혀요')))) : null)),
    h('section', { class: 'card' }, h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, '어디쯤 왔나요'), h('a', { class: 'card__aside', href: '#/course' }, '전체 순서 →')),
      h('div', { class: 'track', role: 'img', 'aria-label': `${stages.length}단계 중 ${cur?.no || stages.length}단계` }, stages.map(s => h('span', { class: `track__seg${s === cur ? ' is-now' : ''}` }, h('i', { style: { width: `${doneCount(s.lessons) / s.lessons.length * 100}%` } })))),
      cur ? h('p', { class: 'card__foot' }, h('b', null, `${cur.no}단계 ${cur.title}`), ` · ${doneCount(cur.lessons)} / ${cur.lessons.length}`) : null),
    h('section', { class: 'card' }, h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, '자막 없이 보기까지')), h('div', { class: 'btnrow' }, h('a', { class: 'btn btn--ghost', href: '#/movie' }, '6개월 계획'), h('a', { class: 'btn btn--ghost', href: '#/ear' }, '🔊 귀 훈련'), playlist().list.length ? h('a', { class: 'btn btn--ghost', href: '#/scenes' }, '틀어 놓고 듣기') : null)),
    h('section', { class: 'card' }, h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, '이번 주 출석'), h('span', { class: 'card__aside' }, `${store.streak()}일 이어서`)),
      h('div', { class: 'week' }, Array.from({ length: 7 }, (_, i) => { const n = today - dow + i, on = store.active(n); return h('div', { class: `week__cell${n === today ? ' is-today' : ''}${n > today ? ' is-future' : ''}` }, h('span', { class: 'week__dow' }, weekdayKo(n)), stampEl(on ? '好' : '', 'sm', !on)); }))));
}
const head = (k, t, lead) => h('header', { class: 'page-head' }, h('div', { class: 'page-head__main' }, h('p', { class: 'kicker' }, k), h('h1', { class: 'h1' }, t), lead ? h('p', { class: 'lead' }, lead) : null));
function courseView() {
  const nx = nextLesson(), done = doneCount(lessons);
  const jump = async s => {
    if (!(await confirmDialog(`앞 단계는 아는 것으로 넘기고 ${s.no}단계부터 시작할까요? 언제든 되돌릴 수 있어요.`, { okText: `${s.no}단계부터` }))) return;
    store.skip(lessons.slice(0, lessons.indexOf(s.lessons[0])).map(l => l.id)); location.hash = `#/lesson/${nextLesson().id}`;
  };
  return h('div', { class: 'page' }, head(`${stages.length}단계 · 수업 ${lessons.length}개`, '배우는 순서', `위에서부터 하나씩 하면 돼요. 지금까지 ${done}개를 마쳤어요 (${pct(done, lessons.length)}%).`),
    nx ? h('a', { class: 'btn btn--primary btn--lg btn--block', href: `#/lesson/${nx.id}` }, `이어서 하기: ${nx.title}`) : null,
    h('section', { class: 'stages' }, stages.map(s => { const n = doneCount(s.lessons), now = nx?.stage === s; return h('details', { class: `stage${n === s.lessons.length ? ' is-done' : ''}${now ? ' is-now' : ''}`, open: now || undefined },
      h('summary', null, h('span', { class: 'stage__icon zh', 'aria-hidden': 'true' }, s.icon), h('span', { class: 'stage__text' }, h('b', null, `${s.no}단계 ${s.title}`), h('small', null, s.goal)), n === s.lessons.length ? stampEl('好', 'sm') : h('span', { class: 'stage__count' }, `${n}/${s.lessons.length}`)),
      h('div', { class: 'stage__body' }, nx && s.no > nx.stage.no ? h('button', { class: 'btn btn--ghost btn--sm', onclick: () => jump(s) }, '앞은 다 알아요. 여기부터 할래요') : null,
        s.units.map(u => h('section', { class: 'path' }, h('h3', null, u.title), h('ol', null, u.lessons.map(l => row(l, store.isDone(l.id) ? 'done' : l === nx ? 'now' : ''))))))); })),
    store.hasSkip() ? h('button', { class: 'btn btn--ghost', onclick: () => { store.undoSkip(); route(); toast('넘긴 수업을 되돌렸어요'); } }, '넘긴 수업 되돌리기') : null);
}
function wordsView() {
  const list = h('div', { class: 'stages' });
  const draw = q => { const f = [...words.values()].filter(w => !q || w.zh.includes(q) || w.ko.includes(q)); clear(list).append(...(f.length ? stages.map(s => { const ws = f.filter(w => w.stage === s.no); return ws.length ? h('details', { class: 'stage', open: !!q || s === (nextLesson()?.stage || stages[0]) || undefined }, h('summary', null, h('span', { class: 'stage__icon zh' }, s.icon), h('span', { class: 'stage__text' }, h('b', null, s.title), h('small', null, `${ws.length}개`))), h('div', { class: 'stage__body examples' }, ws.map(exRow))) : ''; }) : [h('p', null, '찾는 단어가 없어요.')])); };
  draw('');
  return h('div', { class: 'page' }, head(`${words.size}개`, '단어장', '뜻이나 한자로 찾을 수 있어요.'), h('input', { class: 'zsearch', type: 'search', placeholder: '예: 물, 水', 'aria-label': '단어 찾기', oninput: e => draw(e.target.value.trim()) }), list);
}
function settingsView() {
  const s = store.settings();
  const pick = (label, key, opts) => { const wrap = h('div', { class: 'seg' }); const draw = () => clear(wrap).append(...opts.map(([v, t]) => h('button', { class: `seg__btn${store.settings()[key] === v ? ' is-active' : ''}`, 'aria-pressed': String(store.settings()[key] === v), onclick: () => { store.set(key, v); theme(); draw(); } }, t))); draw(); return h('section', { class: 'card' }, h('h2', { class: 'h2 zset' }, label), wrap); };
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async e => { const f = e.target.files[0]; if (!f) return; if (!(await confirmDialog('지금 기록을 이 파일의 기록으로 바꿀까요?', { okText: '바꾸기' }))) return; try { store.importData(await f.text()); theme(); route(); toast('기록을 옮겼어요'); } catch (err) { toast(err.message); } } });
  return h('div', { class: 'page' }, head('', '설정'), pick('하루에 할 수업', 'goal', [[1, '1개'], [2, '2개'], [3, '3개'], [5, '5개'], [6, '6개'], [8, '8개']]), pick('한글 발음', 'hangul', [[true, '보이기'], [false, '숨기기']]), pick('소리 자동으로 듣기', 'autoSpeak', [[true, '켜기'], [false, '끄기']]), pick('말하는 빠르기', 'rate', [[.65, '느리게'], [.85, '보통'], [1, '빠르게']]), pick('화면 색', 'theme', [['auto', '기기대로'], ['light', '밝게'], ['dark', '어둡게']]),
    h('section', { class: 'card' }, h('h2', { class: 'h2 zset' }, '소리가 안 나와요'), h('p', { class: 'card__text' }, hasVoice() ? '이 기기에는 중국어 음성이 있어요. 소리 크기를 확인해 주세요.' : '이 기기에 중국어 음성이 없을 수 있어요. 컴퓨터는 엣지로 열면 바로 들리고, 휴대폰은 설정의 “글자 읽어 주기(TTS)”에서 중국어를 받으면 돼요.'), h('button', { class: 'btn btn--ghost', onclick: () => speak('你好，很高兴认识你') }, '🔊 들어 보기')),
    h('p', { class: 'more-link' }, '한자 쓰는 순서 자료: Make Me a Hanzi / hanzi-writer-data (Arphic Public License)'),
    h('section', { class: 'card' }, h('h2', { class: 'h2 zset' }, '다른 기기로 옮기기'), h('p', { class: 'card__text' }, '기록은 이 기기에만 저장돼요. 파일로 내려받아 다른 기기에서 불러오세요.'), h('div', { class: 'btnrow' }, h('button', { class: 'btn btn--ghost', onclick: () => { const u = URL.createObjectURL(new Blob([store.exportData()], { type: 'application/json' })); h('a', { href: u, download: '중국어도장-기록.json' }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } }, '내려받기'), h('button', { class: 'btn btn--ghost', onclick: () => file.click() }, '불러오기'), file)));
}

const ROUTES = [[/^\/$/, homeView, 'home'], [/^\/course$/, courseView, 'course'], [/^\/lesson\/([\w-]+)$/, lessonView, 'focus'], [/^\/review$/, reviewView, 'focus'], [/^\/words$/, wordsView, 'words'], [/^\/movie$/, movieView, 'home'], [/^\/phrases$/, phrasesView, 'home'], [/^\/scenes$/, scenesView, 'home'], [/^\/ear$/, earView, 'focus'], [/^\/settings$/, settingsView, 'settings']];
const NAV = [['home', '#/', '今天', '오늘'], ['course', '#/course', '课程', '과정'], ['review', '#/review', '复习', '복습'], ['words', '#/words', '生词', '단어장'], ['settings', '#/settings', '设置', '설정']];
const view = document.getElementById('view'), rail = document.getElementById('rail');
let current;
function theme() { document.documentElement.dataset.theme = store.settings().theme; }
function route() {
  stop(); current?._cleanup?.(); document.querySelectorAll('#modal-root .modal').forEach(m => m.remove());
  const path = location.hash.replace(/^#/, '') || '/';
  const hit = ROUTES.map(([re, v, k]) => ({ m: re.exec(path), v, k })).find(x => x.m);
  if (!hit) { location.hash = '#/'; return; }
  document.body.classList.toggle('is-focus', hit.k === 'focus');
  const due = store.due().length;
  clear(rail).append(h('a', { class: 'rail__brand', href: '#/', 'aria-label': '중국어 도장 홈' }, h('span', { class: 'rail__seal' }, '中')), ...NAV.map(([k, href, zh, ko]) => h('a', { class: `rail__item${k === hit.k ? ' is-active' : ''}`, href }, h('span', { class: 'rail__ko' }, ko), h('span', { class: 'rail__ja', 'aria-hidden': 'true' }, zh), k === 'review' && due ? h('span', { class: 'rail__badge' }, due > 99 ? '99+' : String(due)) : null)));
  const el = hit.v(hit.m.slice(1)); current = el; clear(view).append(el);
  window.scrollTo(0, 0); view.focus({ preventScroll: true });
}
store.load(); theme();
loadCourse().then(() => {
  addEventListener('hashchange', route); route();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('../sw.js').catch(e => console.warn(e));
}).catch(e => clear(view).append(h('div', { class: 'page' }, h('h1', { class: 'h1' }, '열지 못했어요'), h('p', null, e.message), h('button', { class: 'btn btn--primary', onclick: () => location.reload() }, '다시 열기'))));
