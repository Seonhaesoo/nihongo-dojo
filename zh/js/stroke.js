// 한자 쓰는 순서. 자료: hanzi-writer-data (Make Me a Hanzi, Arphic Public License)
import { h, clear } from '../../js/util.js';
const NS = 'http://www.w3.org/2000/svg', cache = new Map();
let uid = 0;
const el = (t, a, ...kids) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); e.append(...kids); return e; };
async function load(ch) {
  if (!cache.has(ch)) {
    const r = await fetch(`https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/${encodeURIComponent(ch)}.json`);
    if (!r.ok) throw new Error(r.status);
    cache.set(ch, await r.json());
  }
  return cache.get(ch);
}
function draw(d) {
  const id = `hz${++uid}`, defs = el('defs', {}), g = el('g', { transform: 'translate(0 900) scale(1 -1)' });
  d.strokes.forEach(p => g.append(el('path', { d: p, class: 'hz__ghost' })));
  const lines = d.strokes.map((p, i) => {
    defs.append(el('clipPath', { id: `${id}-${i}` }, el('path', { d: p })));
    const m = d.medians[i], len = m.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - m[k][0], q[1] - m[k][1]), 0) + 160;
    const l = el('path', { d: `M${m.map(q => q.join(' ')).join('L')}`, class: 'hz__ink', 'clip-path': `url(#${id}-${i})`, 'stroke-dasharray': `${len} ${len + 400}` });
    g.append(l); return { l, len };
  });
  const svg = el('svg', { viewBox: '0 0 1024 1024', class: 'hz__svg' }, defs, g);
  const play = () => { let t = 0; for (const { l, len } of lines) { const ms = 220 + len * .6; l.getAnimations().forEach(a => a.cancel()); l.animate([{ strokeDashoffset: len + 200 }, { strokeDashoffset: 0 }], { duration: ms, delay: t, fill: 'both', easing: 'ease-in-out' }); t += ms + 120; } };
  return { svg, play, n: d.strokes.length };
}
export async function drawWord(box, zh) {
  clear(box).append(h('p', null, '불러오는 중…'));
  try {
    const all = await Promise.all([...zh].map(load));
    const cells = all.map(draw);
    clear(box).append(...cells.map(c => h('button', { class: 'hz__cell', 'aria-label': '다시 보기', onclick: c.play }, c.svg, h('small', null, `${c.n}획 · 누르면 다시`))));
    cells.forEach(c => c.play());
  } catch { clear(box).append(h('p', null, '그림을 받지 못했어요. 인터넷이 될 때 다시 펼쳐 주세요.')); }
}
