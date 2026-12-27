// 첫 화면: 오늘 할 것 하나만 크게. 아래에 오늘 순서, 어디쯤 왔는지, 출석.
import { h, dayNum, weekdayKo, modal } from '../util.js';
import * as store from '../store.js';
import { stamp } from '../ui.js';
import { speak, jaVoices } from '../tts.js';
import { course, nextLesson, lessonsToday, doneCount, isDone, minutes } from '../course.js';
import { REVIEW_SIZE } from './lesson.js';
import { playlist } from './scene.js';

function welcome() {
  const note = h('p', { class: 'welcome__voice' });
  const first = nextLesson();
  const m = modal(h('div', { class: 'welcome' },
    h('h2', { class: 'h1' }, '처음이어도 괜찮아요'),
    h('ol', { class: 'steps-guide' },
      h('li', null, h('b', null, '빨간 버튼만 누르세요.'), ' 배울 것이 순서대로 나와요.'),
      h('li', null, h('b', null, '수업 하나는 5~10분.'), ' 하루에 세 개면 충분해요.'),
      h('li', null, h('b', null, '읽는 소리는 한글로'), ' 적어 두었어요. 글자를 몰라도 시작할 수 있어요.')),
    h('div', { class: 'welcome__sound' },
      h('button', { class: 'btn btn--ghost', onclick: () => { speak('こんにちは。'); note.textContent = jaVoices().length ? '“곤니치와”가 들리면 준비 끝이에요.' : '이 기기에는 일본어 음성이 없어요. 설정에서 넣는 방법을 볼 수 있어요.'; } }, '🔊 소리 확인'), note),
    h('button', { class: 'btn btn--primary btn--lg btn--block', onclick: () => { m.close(); if (first) location.hash = `#/lesson/${first.id}`; } }, '첫 수업 시작'),
    h('button', { class: 'btn btn--ghost btn--block', onclick: () => { m.close(); location.hash = '#/course'; } }, '글자는 읽을 줄 알아요')),
    { onClose: () => store.setSetting('welcomed', true) });
}

export default function home() {
  const { stages, lessons } = course();
  const nx = nextLesson();
  const goal = store.settings().dailyGoal;
  const today = dayNum(), log = store.logFor(today);
  const due = store.dueCards().length, reviewed = log?.reviews || 0;
  const did = lessonsToday();
  const needReview = due > 0 && reviewed < REVIEW_SIZE;

  // 오늘 순서: 복습 → 마친 수업 → 남은 수업
  const rest = nx ? lessons.slice(lessons.indexOf(nx)).filter(l => !isDone(l)).slice(0, Math.max(0, goal - did.length)) : [];
  const allDone = !needReview && !rest.length;
  const main = needReview ? { href: '#/quick', kicker: '먼저 할 것', title: `어제까지 배운 것 ${Math.min(due, REVIEW_SIZE)}개 복습`, sub: '고르는 문제예요. 5분이면 끝나요.', cta: '복습 시작' }
    : nx ? { href: `#/lesson/${nx.id}`, kicker: `${nx.stage.no}단계 · ${nx.unit.title}`, title: nx.title, sub: nx.sub, cta: allDone ? '하나 더 하기' : did.length ? '다음 수업 시작' : '오늘 수업 시작', aside: `약 ${minutes(nx)}분` }
      : { href: '#/day/82', kicker: '모두 마쳤어요', title: `수업 ${lessons.length}개를 다 했어요`, sub: '이제 JLPT N5 모의고사를 풀어 보세요.', cta: '모의고사 풀기' };

  const hero = h('section', { class: 'now card card--ink' },
    h('p', { class: 'kicker kicker--light' }, main.kicker),
    h('h1', { class: 'now__title jp' }, main.title),
    h('p', { class: 'now__sub jp' }, main.sub),
    h('a', { class: 'btn btn--primary btn--lg btn--block', href: main.href }, main.cta),
    main.aside ? h('p', { class: 'now__aside' }, main.aside) : null);

  const row = (state, title, sub, href) => h('li', null, h(href ? 'a' : 'div', { class: `path__row${state === 'done' ? ' is-done' : ''}${state === 'now' ? ' is-now' : ''}`, href },
    h('span', { class: 'path__mark' }, state === 'done' ? '✓' : ''), h('span', { class: 'path__text' }, h('b', null, title), sub ? h('small', { class: 'jp' }, sub) : null)));
  const rows = [];
  if (needReview) rows.push(row('now', `복습 ${Math.min(due, REVIEW_SIZE)}개`, null, '#/quick'));
  else if (reviewed) rows.push(row('done', '복습', `${reviewed}번 풀었어요`));
  did.forEach(l => rows.push(row('done', l.title, l.sub, `#/lesson/${l.id}`)));
  rest.forEach((l, i) => rows.push(row(!needReview && i === 0 ? 'now' : '', l.title, l.sub, `#/lesson/${l.id}`)));
  // 수업을 하나라도 해 본 뒤부터 귀 훈련을 하루 한 번 권한다
  const ear = store.earLog().filter(x => x.d === today).length;
  if (ear || lessons.some(isDone)) rows.push(row(ear ? 'done' : '', '귀 훈련 10문제', ear ? `오늘 ${ear}번 했어요` : '소리만 듣고 맞혀요', '#/ear'));
  const list = h('section', { class: 'card' },
    h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, allDone && did.length ? '오늘 할 일을 다 했어요' : '오늘 할 것'), h('a', { class: 'card__aside', href: '#/settings' }, `하루 ${goal}개`)),
    h('ol', { class: 'path__list' }, rows));

  const cur = nx?.stage;
  const where = h('section', { class: 'card' },
    h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, '어디쯤 왔나요'), h('a', { class: 'card__aside', href: '#/course' }, '전체 순서 →')),
    h('div', { class: 'track', role: 'img', 'aria-label': `${stages.length}단계 중 ${cur ? cur.no : stages.length}단계` }, stages.map(s => {
      const p = doneCount(s.lessons) / s.lessons.length;
      return h('span', { class: `track__seg${s === cur ? ' is-now' : ''}` }, h('i', { style: { width: `${p * 100}%` } }));
    })),
    cur ? h('p', { class: 'card__foot' }, h('b', null, `${cur.no}단계 ${cur.title}`), ` · ${doneCount(cur.lessons)} / ${cur.lessons.length}`) : null);

  const movie = h('section', { class: 'card' }, h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, '자막 없이 보기까지')), h('div', { class: 'btnrow' }, h('a', { class: 'btn btn--ghost', href: '#/movie' }, '6개월 계획'), h('a', { class: 'btn btn--ghost', href: '#/ear' }, '🔊 귀 훈련'), playlist().list.length ? h('a', { class: 'btn btn--ghost', href: '#/scenes' }, '틀어 놓고 듣기') : null));

  const dow = (new Date(Date.now() - 4 * 3600000).getDay() + 6) % 7;
  const week = h('section', { class: 'card' },
    h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, '이번 주 출석'), h('a', { class: 'card__aside', href: '#/stats' }, `${store.streak()}일 이어서 →`)),
    h('div', { class: 'week' }, Array.from({ length: 7 }, (_, i) => {
      const n = today - dow + i, l = store.logFor(n);
      const on = !!l && (l.reviews > 0 || l.newCards > 0 || l.quiz > 0 || l.lessons > 0 || l.days.length > 0);
      return h('div', { class: `week__cell${n === today ? ' is-today' : ''}${n > today ? ' is-future' : ''}` }, h('span', { class: 'week__dow' }, weekdayKo(n)), stamp(on ? '済' : '', { size: 'sm', ghost: !on }));
    })));

  if (store.getState().startDay === null && !store.settings().welcomed) setTimeout(() => { if ((location.hash || '#/') === '#/') welcome(); }, 300);
  return h('div', { class: 'page page--home' }, h('p', { class: 'brand', style: { display: 'flex', justifyContent: 'space-between' } }, '일본어 도장', h('a', { href: 'zh/', style: { font: '600 13px/1.6 var(--font-ui)', color: 'var(--ink-3)' } }, '중국어로 →')), hero, list, where, movie, week);
}
