// '자막 없이 보기까지' 계획 화면과 귀 훈련의 첫·끝 화면. 일본어·중국어 도장이 같이 쓴다.
import { h, clear } from './util.js';
export const GOALS = [[2, '2개'], [3, '3개'], [5, '5개'], [6, '6개'], [8, '8개']];
const md = d => `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`;
export const endDate = (left, goal) => { const d = new Date(); d.setDate(d.getDate() + Math.max(0, Math.ceil(left / goal) - 1)); return d; };

/** o: { lang, sub(그 나라 말 자막 이름), pick(처음 볼 것), left, goal, setGoal, next } */
export function moviePlan(o) {
  const root = h('div', { class: 'page' });
  function draw() {
    const goal = o.goal(), opts = GOALS.some(g => g[0] === goal) ? GOALS : [[goal, `${goal}개`], ...GOALS], days = Math.ceil(o.left / goal), months = Math.ceil(o.left / 90);
    const fast = days <= 100;
    const step = (when, title, ...items) => h('li', { class: 'mv__step' }, h('b', { class: 'mv__when' }, when), h('div', null, h('h2', { class: 'h2' }, title), h('ul', null, items.filter(Boolean).map(x => h('li', null, x)))));
    clear(root).append(
      h('header', { class: 'page-head' }, h('div', { class: 'page-head__main' }, h('p', { class: 'kicker' }, '6개월'), h('h1', { class: 'h1' }, '자막 없이 보기까지'),
        h('p', { class: 'lead' }, `6개월 뒤에는 한 번 본 쉬운 작품을 자막 없이 따라가는 걸 목표로 해요. 처음 보는 영화를 다 알아듣기까지는 더 오래 걸려요.`))),
      h('section', { class: 'card' }, h('div', { class: 'card__head' }, h('h2', { class: 'h2' }, '하루에 할 수업')),
        h('div', { class: 'seg', style: { flexWrap: 'wrap' } }, opts.map(([v, t]) => h('button', { class: `seg__btn${v === goal ? ' is-active' : ''}`, 'aria-pressed': String(v === goal), onclick: () => { o.setGoal(v); draw(); } }, t))),
        o.left ? h('p', { class: 'card__foot' }, `남은 수업 ${o.left}개. 이대로면 `, h('b', null, md(endDate(o.left, goal))), '에 기초가 끝나요.', fast ? '' : ` 석 달 안에 끝내려면 하루 ${months}개예요.`) : h('p', { class: 'card__foot' }, '기초 수업을 모두 마쳤어요.')),
      h('ol', { class: 'mv' },
        step('1~3달', '기초를 끝내요', '날마다 수업과 복습을 해요. 빠뜨리지 않는 게 가장 중요해요.', '귀 훈련을 하루 한 번, 10문제씩 해요.'),
        step('4달', '짧은 걸로 귀를 열어요', o.drama ? `드라마 말투와 긴 대화 수업 ${o.drama.total}개를 해요.${o.drama.left && !o.left ? ` ${o.drama.left}개 남았어요.` : ''}` : null, `${o.pick}처럼 말이 쉽고 짧은 것을 골라요.`, `한국어 자막으로 한 번, ${o.sub} 자막으로 한 번 봐요.`),
        step('5달', '같은 편을 되풀이해요', '한 편을 정해 세 번 넘게 봐요. 마지막에는 자막을 꺼요.', '들리지 않은 말은 하루 열 개만 적어 외워요.'),
        step('6달', '자막을 끄고 봐요', '줄거리를 아는 작품부터 자막 없이 봐요.', '반쯤 들리면 잘하고 있는 거예요.')),
      o.ear?.length > 1 ? h('section', { class: 'card' }, h('h2', { class: 'h2' }, '내 귀는 얼마나 열렸나요'), earChart(o.ear)) : '',
      h('p', { class: 'notice' }, '일본어와 중국어를 같이 하면 시간이 배로 들어요. 한국 사람은 어순이 같은 일본어가 더 빨라요. 하나를 먼저 끝내는 걸 권해요.'),
      h('div', { class: 'btnrow' }, o.next ? h('a', { class: 'btn btn--primary btn--lg', href: o.next }, '이어서 공부하기') : null, h('a', { class: 'btn btn--ghost btn--lg', href: '#/ear' }, '🔊 귀 훈련'), o.drama ? h('a', { class: 'btn btn--ghost btn--lg', href: '#/scenes' }, '틀어 놓고 듣기') : null, h('a', { class: 'btn btn--ghost btn--lg', href: '#/phrases' }, '자주 듣는 말')));
  }
  draw();
  return root;
}

/** 자주 듣는 말 목록. row: 한 줄을 그리는 함수 */
export function phrasePage(groups, row) {
  return h('div', { class: 'page' }, h('header', { class: 'page-head' }, h('div', { class: 'page-head__main' }, h('p', { class: 'kicker' }, `${groups.reduce((n, g) => n + g.list.length, 0)}개`), h('h1', { class: 'h1' }, '영화에서 자주 듣는 말'), h('p', { class: 'lead' }, '짧아서 바로 귀에 들어와요. 듣고 따라 말해 보세요.'))),
    h('a', { class: 'btn btn--primary btn--lg btn--block', href: '#/ear' }, '🔊 소리만 듣고 맞히기'),
    groups.map(g => h('section', { class: 'card' }, h('h2', { class: 'h2', style: { marginBottom: '12px' } }, g.title), h('div', { class: 'examples' }, g.list.map(row)))));
}

/** 두 소리를 번갈아 듣는 단추. 문제의 풀이 자리에 넣는다 */
export const compare = (tip, items) => `<p class="cmp__tip">${tip}</p><div class="cmp">${items.map(([say, html]) => `<button type="button" class="cmp__btn" data-say="${say}">🔊 ${html}</button>`).join('')}</div>`;

/** 귀 훈련 점수가 어떻게 바뀌었는지. list: [{ d: 날짜 번호, r: 맞힌 수, t: 문제 수 }] */
export function earChart(list) {
  if (!list?.length) return null;
  const rate = xs => Math.round(xs.reduce((n, x) => n + x.r, 0) / xs.reduce((n, x) => n + x.t, 0) * 100), last = list.slice(-14);
  return h('div', { class: 'earlog' }, h('p', { class: 'earlog__head' }, list.length >= 6 ? ['처음 ', h('b', null, `${rate(list.slice(0, 3))}%`), ' → 요즘 ', h('b', null, `${rate(list.slice(-3))}%`)] : `귀 훈련 ${list.length}번 했어요`),
    h('div', { class: 'earlog__bars', role: 'img', 'aria-label': `최근 점수: ${last.map(x => `${rate([x])}%`).join(', ')}` }, last.map(x => h('span', { class: 'earlog__bar' }, h('i', { style: { height: `${Math.max(4, rate([x]))}%` } })))));
}

/** o: { log(처음부터의 기록), add({r,t}), count, listen, speak, start(root, rate, done, set) } — set 이 'movie' 면 자주 듣는 말에서 낸다. done({right,total}) 를 부르면 끝 화면이 나온다 */
export function earTraining(o) {
  const root = h('div', { class: 'session', onclick: e => { const t = e.target.closest?.('[data-say]'); if (t) o.speak(t.dataset.say); } });
  const home = () => h('a', { class: 'btn btn--ghost btn--lg btn--block', href: '#/' }, '첫 화면으로');
  const page = (title, lead, ...btns) => { root._cleanup?.(); root._cleanup = null; clear(root).append(h('div', { class: 'result' }, h('div', { class: 'quiz__ear', 'aria-hidden': 'true' }, '🔊'), h('h1', { class: 'h1' }, title), h('p', { class: 'result__detail' }, lead), earChart(o.log()), h('div', { class: 'result__actions result__actions--stack' }, btns, home()))); window.scrollTo(0, 0); };
  const go = (rate, set) => o.start(root, rate, ({ right, total }) => { if (total) o.add({ r: right, t: total }); page(`${total}개 중 ${right}개를 알아들었어요`, set === 'miss' ? (o.missed().length ? `맞힌 문장은 빠졌어요. ${o.missed().length}개 남았어요.` : '놓친 문장을 다 알아들었어요.') : set === 'pair' ? '틀린 짝은 두 소리를 번갈아 눌러 들어 보세요. 며칠 하면 갈라져 들려요.' : right >= total * .8 ? '귀가 열리고 있어요. 더 빠르게도 해 보세요.' : '틀린 문장은 소리 내어 따라 말하면 다음에 들려요.', ...choose()); }, set);
  const choose = () => [o.missed().length ? h('button', { class: 'btn btn--ghost btn--lg btn--block', onclick: () => go(.9, 'miss') }, `놓친 문장 다시 듣기 ${o.missed().length}개`) : null, h('button', { class: 'btn btn--primary btn--lg btn--block', onclick: () => go(1, 'movie') }, '영화에서 자주 듣는 말'), h('button', { class: 'btn btn--ghost btn--lg btn--block', onclick: () => go(.9, 'pair') }, '헷갈리는 소리 가려듣기'), o.count >= 6 ? h('button', { class: 'btn btn--ghost btn--lg btn--block', onclick: () => go(.9, 'gap') }, '듣고 빈칸 채우기') : null, o.count >= 6 ? h('button', { class: 'btn btn--ghost btn--lg btn--block', onclick: () => go(1) }, '배운 문장, 보통 빠르기') : null, o.count >= 6 ? h('button', { class: 'btn btn--ghost btn--lg btn--block', onclick: () => go(1.25) }, '배운 문장, 영화처럼 빠르게') : null];
  if (!o.listen) page('소리가 나지 않는 기기예요', '설정에서 음성 넣는 방법을 봐 주세요.');
  else page('귀 훈련', `글자 없이 소리만 듣고 뜻을 골라요. 한 번에 10문제예요.${o.count < 6 ? ' 문장 수업을 두세 개 마치면 배운 문장으로도 할 수 있어요.' : ''}`, ...choose());
  return root;
}
