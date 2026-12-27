// data.txt 를 읽어 단계 → 단원 → 수업으로 나눈다
import { chunk } from '../../js/util.js';
import * as store from './store.js';
export const words = new Map(), sentences = new Map();
export const stages = [], lessons = [], byId = new Map();

export async function loadCourse() {
  const res = await fetch('data.txt');
  if (!res.ok) throw new Error('수업 자료를 받지 못했어요. 인터넷을 확인해 주세요.');
  let stage, unit, point;
  for (const line of (await res.text()).split(/\r?\n/)) {
    const m = /^(##|#|w|p|s|d) (.*)$/.exec(line);
    if (!m) continue;
    const a = m[2].split('|');
    if (m[1] === '#') { stage = { no: stages.length + 1, title: a[0], goal: a[1], icon: a[2], units: [], lessons: [] }; stages.push(stage); }
    else if (m[1] === '##') { unit = { title: a[0], blocks: [], words: [], points: [], talk: [] }; stage.units.push(unit); point = null; }
    else if (m[1] === 'w') { const w = { id: a[0], zh: a[0], py: a[1], ko: a[2], tip: a[3], stage: stage.no }; if (!words.has(w.id)) words.set(w.id, w); unit.words.push(w); if (unit.blocks.at(-1) !== 'w') unit.blocks.push('w'); }
    else if (m[1] === 'p') { point = { pattern: a[0], mean: a[1], text: a[2], ex: [] }; unit.points.push(point); if (unit.blocks.at(-1) !== 'p') unit.blocks.push('p'); }
    else if (m[1] === 'd') unit.talk.push({ id: `d:${a[1]}`, who: a[0], zh: a[1], py: a[2], ko: a[3], stage: stage.no });
    else { const s = { id: `s:${a[0]}`, zh: a[0], py: a[1], ko: a[2], stage: stage.no }; sentences.set(s.id, s); point.ex.push(s); }
  }
  for (const s of stages) {
    s.units.forEach((u, ui) => {
      const base = `${s.no}-${ui + 1}`, add = (k, x) => { const l = { id: `${base}-${k}`, stage: s, unit: u, ...x }; s.lessons.push(l); (u.lessons ||= []).push(l); };
      for (const b of u.blocks) {
        if (b === 'w') {
          const n = Math.ceil(u.words.length / 5), size = Math.ceil(u.words.length / n);
          chunk(u.words, size).forEach((ws, i) => add(`w${i + 1}`, { kind: 'words', words: ws, title: n > 1 ? `${u.title} ${i + 1}` : u.title, sub: ws.map(w => w.zh).join(' · ') }));
        } else if (s.no === 1) add('p', { kind: 'points', points: u.points, title: `${u.title} 알기`, sub: '듣고 따라 하기' });
        else u.points.forEach((p, i) => add(`p${i + 1}`, { kind: 'points', points: [p], title: p.pattern, sub: p.mean }));
      }
      if (u.talk.length) add('d', { kind: 'talk', title: '짧은 대화', sub: u.talk[0].ko });
      add('e', { kind: 'end', title: s.no === 1 ? '소리 확인' : '말해 보기', sub: s.no === 1 ? '듣고 고르기' : '배운 말로 문장 만들기' });
    });
    const u = { title: `${s.no}단계 확인`, words: [], points: [], lessons: [] };
    const l = { id: `${s.no}-end`, kind: 'stage', stage: s, unit: u, title: `${s.no}단계 확인`, sub: '이 단계에서 배운 것 20문제' };
    u.lessons.push(l); s.units.push(u); s.lessons.push(l);
    s.words = s.units.flatMap(x => x.words); s.sents = s.units.flatMap(x => x.points).flatMap(p => p.ex);
    lessons.push(...s.lessons);
  }
  lessons.forEach(l => byId.set(l.id, l));
}
export const nextLesson = () => lessons.find(l => !store.isDone(l.id));
export const doneCount = ls => ls.filter(l => store.isDone(l.id)).length;
export const minutes = l => ({ words: 6, points: 5, talk: 4, end: 5, stage: 8 }[l.kind]);
/** 이 수업을 마치면 복습에 들어갈 것 */
export const cardsOf = l => (l.kind === 'words' ? l.words.map(w => w.id) : l.kind === 'points' && l.stage.no > 1 ? l.points.flatMap(p => p.ex.slice(0, 2)).map(s => s.id) : []);
/** 이 수업까지 나온 단어 */
export function knownWords(l) { const out = new Map(); for (const x of lessons) { if (x.kind === 'words') x.words.forEach(w => out.set(w.id, w)); if (x === l) break; } return [...out.values()]; }
export function knownSentences(l) { const out = []; for (const x of lessons) { if (x.kind === 'points') out.push(...x.points.flatMap(p => p.ex)); if (x === l) break; } return out; }
