// 기초 다음 단계(드라마 말투, 긴 대화 듣기, 드라마 한 편). 내용은 data/drama/*.txt
// '# 단계 / 목표 / 표시', '## 단원', 'w 낱말 / 뜻 / 품사 (/ 예문 / 뜻)', 'p 말투 / 뜻 / 설명', 'e 예문 / 뜻',
// 's 제목 / 상황'(장면 시작), 'A·B 대사 / 뜻', 'q 물음 / 정답 / 오답 / 오답'
import { db } from './data.js';
import { stripMarkup } from './util.js';

// 파일 번호가 수업 id 가 되므로, 순서는 바꿔도 번호는 바꾸지 않는다
const ORDER = [1, 6, 7, 2, 3, 4, 5, 8];
export const drama = [];
const reading = s => s.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, '$2');

export function parse(texts) {
  const stages = [];
  texts.forEach((text, fi) => {
    let st, un, pt;
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^(##?|[wpesABq]) (.+)$/);
      if (!m) continue;
      const f = m[2].split(' / ').map(x => x.trim());
      if (m[1] === '#') stages.push(st = { title: f[0], goal: f[1], icon: f[2], units: [] });
      else if (m[1] === '##') st.units.push(un = { id: `d${ORDER[fi]}-${st.units.length + 1}`, title: f[0], words: [], points: [], scene: null });
      else if (m[1] === 'w') un.words.push({ id: `${un.id}-w${un.words.length + 1}`, type: 'vocab', jp: stripMarkup(f[0]), say: f[0].includes('{') ? f[0] : undefined, kana: reading(f[0]), ko: f[1], pos: f[2], ex: f[4] ? { jp: f[3], ko: f[4] } : undefined });
      else if (m[1] === 'p') un.points.push(pt = { pattern: f[0], meaning: f.slice(1, -1).join(' / '), explain: f[f.length - 1], examples: [] });
      else if (m[1] === 'e') pt.examples.push({ jp: f[0], ko: f[1] });
      else if (m[1] === 's') un.scene = { id: `${un.id}-s`, title: f[0], about: f[1], lines: [], quiz: [] };
      else if (m[1] === 'q') un.scene.quiz.push({ q: f[0], a: f.slice(1) });
      else un.scene.lines.push({ who: m[1], jp: f[0], ko: f[1] });
    }
  });
  return stages;
}

export async function loadDrama() {
  const texts = await Promise.all(ORDER.map(async n => { try { const r = await fetch(`data/drama/${n}.txt`); return r.ok ? await r.text() : ''; } catch { return ''; } }));
  if (texts.some(t => !t)) return; // 하나라도 못 받으면 기초 과정만 보여 준다
  drama.push(...parse(texts));
  for (const u of drama.flatMap(s => s.units)) {
    u.words.forEach(w => db.items.set(w.id, w));
    if (u.points.length) db.items.set(u.id, { id: u.id, type: 'grammar', titleKo: u.title, drama: true, points: u.points, quiz: [] });
  }
}
