// 과정 전체 보기: 11단계를 위에서 아래로. 지금 할 단계만 펼쳐 둔다.
import { h, confirmDialog, toast, pct } from '../util.js';
import { course, isDone, nextLesson, doneCount, startFrom, hasSkip, undoSkip } from '../course.js';
import { pageHead, stamp } from '../ui.js';

export default function courseView() {
  const { stages, lessons } = course();
  const nx = nextLesson();
  const jump = async s => {
    const first = s.lessons.find(l => !isDone(l)) || s.lessons[0];
    if (!(await confirmDialog(`앞 단계는 아는 것으로 넘기고 ${s.no}단계부터 시작할까요? 언제든 되돌릴 수 있어요.`, { okText: `${s.no}단계부터` }))) return;
    startFrom(first); location.hash = `#/lesson/${first.id}`;
  };
  const row = l => {
    const ok = isDone(l), now = l === nx;
    return h('li', null, h('a', { class: `path__row${ok ? ' is-done' : ''}${now ? ' is-now' : ''}`, href: `#/lesson/${l.id}` },
      h('span', { class: 'path__mark', 'aria-label': ok ? '마침' : undefined }, ok ? '✓' : ''),
      h('span', { class: 'path__text' }, h('b', null, l.title), h('small', null, l.sub)),
      now ? h('span', { class: 'chip chip--accent' }, '지금') : null));
  };
  const list = stages.map(s => {
    const n = doneCount(s.lessons), all = n === s.lessons.length, now = nx?.stage === s;
    return h('details', { class: `stage${all ? ' is-done' : ''}${now ? ' is-now' : ''}`, open: now || undefined },
      h('summary', null,
        h('span', { class: 'stage__icon jp', 'aria-hidden': 'true' }, s.icon),
        h('span', { class: 'stage__text' }, h('b', null, `${s.no}단계 ${s.title}`), h('small', null, s.goal)),
        all ? stamp('済', { size: 'sm' }) : h('span', { class: 'stage__count' }, `${n}/${s.lessons.length}`)),
      h('div', { class: 'stage__body' },
        nx && s.no > nx.stage.no ? h('button', { class: 'btn btn--ghost btn--sm', onclick: () => jump(s) }, '앞은 다 알아요. 여기부터 할래요') : null,
        s.units.map(u => h('section', { class: 'path' }, h('h3', null, u.title), h('ol', null, u.lessons.map(row))))));
  });
  const done = doneCount(lessons);
  return h('div', { class: 'page' },
    pageHead({ kicker: `${stages.length}단계 · 수업 ${lessons.length}개`, title: '배우는 순서', lead: `위에서부터 하나씩 하면 돼요. 지금까지 ${done}개를 마쳤어요 (${pct(done, lessons.length)}%).` }),
    nx ? h('a', { class: 'btn btn--primary btn--lg btn--block', href: `#/lesson/${nx.id}` }, `이어서 하기: ${nx.title}`) : null,
    h('section', { class: 'stages' }, list),
    hasSkip() ? h('button', { class: 'btn btn--ghost', onclick: () => { toast(`넘긴 수업 ${undoSkip()}개를 되돌렸어요`); location.reload(); } }, '넘긴 수업 되돌리기') : null,
    h('p', { class: 'more-link' }, '하루 90분 넘게 몰아서 하고 싶다면 ', h('a', { href: '#/plan' }, '84일 집중 과정')));
}
