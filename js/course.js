// 차근차근 과정: 84일치 내용을 5~10분짜리 수업으로 잘게 나눠 한 줄로 잇는다.
// 단계(stage) > 단원(unit) > 수업(lesson). 내용은 모두 data/의 자료를 그대로 쓴다.
import { db, dayItems, dayMeta, daySteps, weekDays, isSoundLesson, sentenceCardIds } from './data.js';
import { chunk, dayNum } from './util.js';
import * as store from './store.js';
import { drama } from './drama.js';

const NUM = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];
const PARTS = [
  { title: '첫 문장 말하기', goal: '“저는 학생입니다”, “이것은 무엇입니까?”, “지금 몇 시입니까?”', days: [12, 13, 15, 16] },
  { title: '움직임 말하기', goal: '가다, 먹다, 보다. 오늘 한 일을 말해요.', days: [17, 18, 19, 20, 22] },
  { title: '꾸미고 비교하기', goal: '크다, 맛있다, 좋아하다, 있다. 느낌과 위치를 말해요.', days: [23, 24, 25, 26, 27, 29, 30] },
  { title: '부탁하고 이어 말하기', goal: '“~해 주세요”, “~하고 있어요”. 가장 많이 쓰는 て형을 익혀요.', days: [31, 32, 33, 34, 36, 37, 38] },
  { title: '동사 모양 바꾸기', goal: '“안 해요”, “해야 해요”, “한 적이 있어요”, 친구끼리 쓰는 반말.', days: [39, 40, 41, 43, 44, 45, 46] },
  { title: '생각과 조건 말하기', goal: '“~라고 생각해요”, “~하면”, “~해 줘요”.', days: [47, 48, 50, 51, 52, 53, 54, 55, 57] },
  { title: '자연스럽게 말하기', goal: '이유, 부사, 이어 주는 말로 문장을 길게 만들어요.', days: [58, 59, 60, 61, 62, 64, 65, 66, 67, 68, 69] },
  { title: '읽고 듣기', goal: '짧은 글을 읽고 대화를 알아들어요. JLPT N5 수준이에요.', days: [71, 72, 73, 74, 75, 76, 78, 79, 80, 81] }
];

const UNIT = {
  12: '저는 ○○입니다', 13: '이것은 무엇입니까?', 15: '화장실은 어디입니까?', 16: '지금 몇 시입니까?',
  17: '먹습니다, 안 먹습니다, 먹었습니다', 18: '어디에 갑니까?', 19: '무엇을 합니까?', 20: '같이 갈래요?', 22: '주고받기',
  23: '크다, 비싸다, 맛있다', 24: '예쁘다, 조용하다, 유명하다', 25: '재미있었어요', 26: '좋아해요, 왜냐하면', 27: '책상 위에 있어요', 29: '하나, 두 명, 세 장', 30: '이쪽이 더 좋아요',
  31: '갖고 싶어요, 하고 싶어요', 32: '사전에 나오는 동사 모양', 33: 'て형 만들기', 34: '~해 주세요, ~하고 있어요', 36: '~해도 돼요, ~하면 안 돼요', 37: '결혼했어요, 알고 있어요', 38: '~하고, ~해서',
  39: '~하지 마세요', 40: '~해야 해요, 안 해도 돼요', 41: '~할 수 있어요, ~하기 전에', 43: '~한 적이 있어요', 44: '~하거나 ~해요, ~해졌어요', 45: '친구끼리 쓰는 말 ① 동사', 46: '친구끼리 쓰는 말 ② 형용사와 명사',
  47: '~라고 생각해요, ~라고 했어요', 48: '~하겠지요, ~일지도 몰라요', 50: '어제 산 책', 51: '~할 때', 52: '~하면 (길 안내)', 53: '줬어요, 받았어요', 54: '~해 줬어요, ~해 받았어요', 55: '~하면, ~했더니', 57: '~해도',
  58: '~니까, ~지만', 59: '실은 ~거든요', 60: 'は와 が 구별하기', 61: '조사 모아 보기', 62: '묻는 말 모아 보기', 64: '자주 쓰는 부사', 65: '문장을 이어 주는 말', 66: '너무 ~해요, ~하기 쉬워요', 67: '~하려고 해요, ~할 예정이에요', 68: '~하는 편이 좋아요', 69: '~하면서, ~하고 ~하고',
  71: '~할 수 있어요 (짧은 모양)', 72: '~할 것 같아요, ~래요', 73: '글 읽기 ①', 74: '글 읽기 ②', 75: '대화 듣기 ①', 76: '높임말 첫걸음', 78: '역과 여행', 79: '동물과 자연', 80: '회사에서', 81: '수량과 정도'
};

let built = null;
export function course() {
  if (built) return built;
  const stages = [], lessons = [];
  const stage = (title, goal, icon) => { const s = { no: stages.length + 1, title, goal, icon, units: [], lessons: [] }; stages.push(s); return s; };
  const unit = (s, title) => { const u = { title, lessons: [] }; s.units.push(u); return u; };
  const add = (s, u, l) => { l.no = lessons.length + 1; l.stage = s; l.unit = u; lessons.push(l); s.lessons.push(l); u.lessons.push(l); return l; };
  const byScript = (sc, groups) => db.kana.filter(k => k.script === sc && groups.includes(k.group));
  const kanaName = list => list.map(k => k.kana).join(' ');
  const kanaSay = list => list.map(k => k.ko.replace(/\(.*\)/, '')).join(' ');

  function letters(s, sc, prefix) {
    const ko = sc === 'hiragana' ? '히라가나' : '가타카나';
    const u1 = unit(s, `${ko} 기본 글자`);
    const rows = [];
    for (const k of byScript(sc, ['basic'])) {
      const row = k.row === 'nn' ? 'w' : k.row;
      const last = rows[rows.length - 1];
      if (last && last.row === row) last.items.push(k); else rows.push({ row, items: [k] });
    }
    const mix = (u, i, day, title) => add(s, u, { id: `${prefix}-mix${i}`, kind: 'mix', script: sc, day, title, sub: '배운 글자로 단어 읽기' });
    rows.forEach((r, i) => {
      add(s, u1, { id: `${prefix}-${r.row}`, kind: 'items', type: 'kana', ids: r.items.map(k => k.id), day: r.items[0].day, title: kanaSay(r.items), sub: kanaName(r.items) });
      if (i % 2 === 1) mix(u1, (i + 1) / 2, r.items[0].day, i === rows.length - 1 ? '기본 글자 모두 읽기' : '섞어 읽기');
    });
    const u2 = unit(s, '점과 동그라미가 붙은 글자');
    if (sc === 'hiragana') sound(s, u2, 'k01');
    chunk(byScript(sc, ['dakuten', 'handakuten']), 5).forEach(c => add(s, u2, { id: `${prefix}-d${c[0].row}`, kind: 'items', type: 'kana', ids: c.map(k => k.id), day: c[0].day, title: kanaSay(c), sub: kanaName(c) }));
    mix(u2, 6, byScript(sc, ['dakuten'])[0].day, '섞어 읽기');
    const u3 = unit(s, '작은 글자와 긴소리');
    sound(s, u3, sc === 'hiragana' ? 'k02' : 'k03');
    chunk(byScript(sc, ['yoon']), sc === 'hiragana' ? 6 : 9).forEach((c, i) => add(s, u3, { id: `${prefix}-y${i + 1}`, kind: 'items', type: 'kana', ids: c.map(k => k.id), day: c[0].day, title: `작은 글자 ${NUM[i]}`, sub: kanaName(c) }));
    mix(u3, 7, byScript(sc, ['yoon'])[0].day, `${ko} 마무리 읽기`);
  }
  function sound(s, u, id) {
    const g = db.items.get(id);
    if (g) grammar(s, u, g, '읽는 규칙');
  }
  function grammar(s, u, g, name = '문법') {
    const groups = chunk(g.points.map((_, i) => i), 2);
    if (groups.length > 1 && groups[groups.length - 1].length === 1) { const x = groups.pop(); groups[groups.length - 1].push(...x); }
    groups.forEach((pts, i) => add(s, u, { id: `${g.id}-p${i + 1}`, kind: 'points', g: g.id, points: pts, day: g.day, title: `${name} ${groups.length > 1 ? NUM[i] : ''}`.trim(), sub: pts.map(p => plain(g.points[p].meaning)).join(' · ') }));
    add(s, u, { id: `${g.id}-q`, kind: 'gquiz', g: g.id, day: g.day, title: `${name} 확인`, sub: `${g.quiz.length}문제` });
  }
  function words(s, u, day, pick, title) {
    const list = dayItems(day).vocab.filter(pick);
    if (!list.length) return;
    const size = Math.ceil(list.length / Math.max(1, Math.round(list.length / 6))); // 한두 개만 남는 수업이 없게 고르게 나눈다
    chunk(list, size).forEach((c, i, all) => add(s, u, { id: `w${day}-${title === '단어' ? '' : 's'}${i + 1}`, kind: 'items', type: 'vocab', ids: c.map(v => v.id), day, title: `${title}${all.length > 1 ? ` ${NUM[i]}` : ''}`, sub: c.slice(0, 4).map(v => v.ko.split(/[,(]/)[0].trim()).join(' · ') }));
  }
  const isSet = v => v.id[0] === 's';

  const s1 = stage('히라가나 읽기', '일본어의 기본 글자예요. 한 번에 다섯 글자씩 익혀요.', 'あ');
  letters(s1, 'hiragana', 'h');

  const s2 = stage('인사말과 숫자', '히라가나로 진짜 일본어를 처음 읽어요.', '話');
  const hi = unit(s2, '인사말'); words(s2, hi, 6, () => true, '인사말'); words(s2, hi, 10, () => true, '집과 일상 인사말');
  const nu = unit(s2, '숫자'); words(s2, nu, 7, () => true, '0부터 10까지'); words(s2, nu, 8, () => true, '11부터 99까지'); words(s2, nu, 9, () => true, '백, 천, 만');

  const s3 = stage('가타카나 읽기', '커피, 버스 같은 외래어를 적는 글자예요. 소리는 히라가나와 같아요.', 'ア');
  letters(s3, 'katakana', 'k');
  const lo = unit(s3, '외래어 읽기');
  chunk(byScript('katakana', ['ext']), 6).forEach((c, i) => add(s3, lo, { id: `k-x${i + 1}`, kind: 'items', type: 'kana', ids: c.map(k => k.id), day: c[0].day, title: `외래어 글자 ${NUM[i]}`, sub: kanaName(c) }));
  words(s3, lo, 13, isSet, '외래어 단어');

  const icons = '私行大手形思聴読';
  PARTS.forEach((p, pi) => {
    const s = stage(p.title, p.goal, icons[pi]);
    for (const d of p.days) {
      const it = dayItems(d), m = dayMeta(d) || {};
      const u = unit(s, UNIT[d] || m.title || `${d}일째`);
      if (it.vocab.some(isSet) && d !== 13) words(s, u, d, isSet, it.vocab.find(isSet).set || '낱말');
      words(s, u, d, v => !isSet(v), '단어');
      for (const g of it.grammar.filter(x => !isSoundLesson(x))) grammar(s, u, g);
      if (it.kanji.length) add(s, u, { id: `kj${d}`, kind: 'items', type: 'kanji', ids: it.kanji.map(k => k.id), day: d, title: '한자', sub: it.kanji.map(k => k.kanji).join(' ') });
      for (const r of it.reading) add(s, u, { id: `rd-${r.id}`, kind: 'link', href: `#/reading/${r.id}`, step: `reading:${r.id}`, day: d, title: '글 읽기', sub: r.titleKo });
      for (const l of it.listening) add(s, u, { id: `ls-${l.id}`, kind: 'link', href: `#/listening/${l.id}`, step: `listening:${l.id}`, day: d, title: '대화 듣기', sub: l.title });
      add(s, u, { id: `end${d}`, kind: 'end', day: d, title: '단원 마무리', sub: '배운 것 섞어 풀기' });
    }
  });
  // 기초 다음 단계: 날짜(day)가 없는 수업들
  for (const d of drama) {
    const s = stage(d.title, d.goal, d.icon);
    s.drama = true;
    for (const x of d.units) {
      const u = unit(s, x.title);
      const parts = x.scene ? [x.words] : chunk(x.words, 4);
      parts.forEach((ws, i) => add(s, u, { id: `${x.id}-w${i || ''}`, kind: 'items', type: 'vocab', ids: ws.map(w => w.id), title: !x.scene ? `단어 ${NUM[i]}` : x.points.length ? '단어' : '미리 볼 단어', sub: ws.slice(0, 4).map(w => w.ko.split(/[,(]/)[0].trim()).join(' · ') }));
      if (x.points.length) add(s, u, { id: `${x.id}-p`, kind: 'points', g: x.id, points: x.points.map((_, i) => i), title: '드라마 말투', sub: x.points.map(p => p.meaning).join(' · ') });
      if (!x.scene) add(s, u, { id: `${x.id}-end`, kind: 'end', title: '예문 듣기', sub: '배운 단어가 든 문장을 듣고 뜻 고르기' });
      else add(s, u, { id: x.scene.id, kind: 'scene', scene: x.scene, title: x.points.length ? '장면 듣기' : '글자 없이 듣기', sub: x.scene.title });
    }
  }
  // 단계마다 끝에 확인 문제를 하나씩
  const all = [];
  for (const s of stages) {
    const u = { title: `${s.no}단계 확인`, lessons: [] };
    const l = { id: `stage${s.no}`, kind: 'stage', day: s.lessons[s.lessons.length - 1].day, title: `${s.no}단계 확인`, sub: '이 단계에서 배운 것 20문제', stage: s, unit: u };
    s.units.push(u); u.lessons.push(l); s.lessons.push(l); all.push(...s.lessons);
  }
  lessons.length = 0; lessons.push(...all); lessons.forEach((l, i) => { l.no = i + 1; });
  built = { stages, lessons, basics: lessons.filter(l => !l.stage.drama), byId: new Map(lessons.map(l => [l.id, l])) };
  return built;
}

/** 문법책 기호(N1, V, A)를 처음 보는 사람도 읽을 수 있게 바꾼다 */
export function plain(s) {
  return String(s ?? '')
    .replace(/(?<![A-Za-z])NA(?![A-Za-z])/g, 'な형용사').replace(/(?<![A-Za-z])N1/g, '○○').replace(/(?<![A-Za-z])N2/g, '△△').replace(/(?<![A-Za-z])N3/g, '□□')
    .replace(/(?<![A-Za-z])N(?![A-Za-z0-9])/g, '○○').replace(/(?<![A-Za-z])S1/g, '문장 1').replace(/(?<![A-Za-z])S2/g, '문장 2')
    .replace(/(?<![A-Za-z])A (?=[いくか])/g, '〜').replace(/(?<![A-Za-z])V ?(?=[ぁ-ん])/g, '동사 ').replace(/(?<![A-Za-z])V(?![A-Za-z])/g, '동사');
}

const mine = () => (store.getState().course ||= { done: {} });
export function isDone(l) {
  if (mine().done[l.id] || (l.day && store.isDayDone(l.day))) return true;
  if (l.kind === 'items') return l.ids.every(id => store.hasCard(id)); // 예전 방식으로 이미 배운 것
  if (l.day && (l.kind === 'points' || l.kind === 'gquiz')) return !!store.getState().lessons?.[l.g];
  if (l.kind === 'link') return store.isStepDone(l.day, l.step);
  return false;
}
export const nextLesson = () => course().lessons.find(l => !isDone(l)) || null;
export const lessonsToday = () => course().lessons.filter(l => { const d = mine().done[l.id]; return d && !d.skip && d.at === dayNum(); });
export const doneCount = list => list.filter(isDone).length;

/** 수업 하나를 마쳤을 때: 복습 카드 만들기 + 84일 기록에도 반영 */
export function finishLesson(l) {
  const already = mine().done[l.id];
  let ids = [];
  if (l.kind === 'items') {
    ids = [...l.ids];
    if (l.type === 'vocab' && store.settings().reverseCards) ids.push(...l.ids.map(id => `${id}#r`));
  }
  if (l.kind === 'points') { const ok = sentenceCardIds(db.items.get(l.g)); ids = l.points.map(p => `${l.g}#${p}`).filter(x => ok.includes(x)); }
  const added = store.addCards(ids);
  if (l.kind === 'gquiz') store.markLesson(l.g, 100);
  if (l.kind === 'link') store.markStep(l.day, l.step);
  if (!already || already.skip) mine().done[l.id] = { at: dayNum() };
  store.touchLesson();
  syncDay(l.day);
  return added;
}
function syncDay(day) {
  if (!day || store.isDayDone(day)) return;
  const own = course().lessons.filter(l => l.day === day);
  if (own.some(l => !mine().done[l.id] || mine().done[l.id].skip)) return;
  daySteps(day).forEach(s => { if (!store.isStepDone(day, s.key)) store.markStep(day, s.key); });
  store.completeDay(day);
  // 한 주를 다 마쳤으면 84일 과정의 '주간 정리' 날도 채운다
  for (const d of db.curriculum.days) {
    if (d.kind !== 'review' || store.isDayDone(d.day) || course().lessons.some(l => l.day === d.day)) continue;
    if (weekDays(d.week).every(n => n === d.day || store.isDayDone(n))) { store.markStep(d.day, 'test'); store.completeDay(d.day); }
  }
}
/** 이 수업부터 시작: 앞의 수업은 아는 것으로 친다 (복습 카드는 만들지 않는다) */
export function startFrom(l) {
  for (const x of course().lessons) { if (x === l) break; if (!isDone(x)) mine().done[x.id] = { at: dayNum(), skip: true }; }
  store.save();
}
export function undoSkip() {
  const d = mine().done; let n = 0;
  for (const k of Object.keys(d)) if (d[k].skip) { delete d[k]; n++; }
  store.save(); return n;
}
export const hasSkip = () => Object.values(mine().done).some(d => d.skip);
export const minutes = l => ({ items: l.type === 'kanji' ? 5 : 6, points: 6, gquiz: 4, mix: 4, link: 8, end: 5, stage: 8, scene: 10 }[l.kind] || 5);
