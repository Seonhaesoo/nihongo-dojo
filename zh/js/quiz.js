// 문제 만들기와 풀기
import { h, clear, esc, shuffle, sample, confirmDialog } from '../../js/util.js';
import { pinyinHtml, hangul, tones, toneOf, bare, withTone, syllables } from './pinyin.js';
import { settings } from './store.js';
import { speak, auto, canListen } from './tts.js';

export const sayHtml = p => (settings().hangul ? `<span class="say">${esc(hangul(p))}</span>` : '');
export const plainZh = z => z.replace(/ /g, '');
export const zhHtml = z => `<span class="zh" lang="zh-CN">${esc(plainZh(z))}</span>`;
export const full = (x, cls = '') => `<span class="word ${cls}">${pinyinHtml(x.py)}${zhHtml(x.zh)}</span>`;
const answer = x => `<div class="ex">${full(x, 'word--line')}${sayHtml(x.py)}<p class="ex__ko">${esc(x.ko)}</p></div>`;
const EAR = '<span class="quiz__ear">🔊</span>';

function others(pool, me, key, n, near = () => 0) {
  const seen = new Set([key(me)]), out = [];
  for (const p of shuffle(pool).sort((a, b) => near(b) - near(a))) { const k = key(p); if (p.zh === me.zh || p.ko === me.ko || seen.has(k)) continue; seen.add(k); out.push(p); if (out.length === n) break; }
  return out;
}
const mix = (right, wrongs) => shuffle([{ html: right, ok: true }, ...wrongs.map(x => ({ html: x }))]);

/** 뜻 고르기. mode: see(보고) · bare(한자만 보고) · listen(듣고) */
export function meaningQ(x, pool, mode = 'see') {
  const ws = others(pool, x, p => p.ko, 3, p => (p.stage === x.stage ? 1 : 0));
  if (!ws.length) return null;
  const listen = mode === 'listen';
  return { label: listen ? '듣고 뜻을 고르세요' : '무슨 뜻일까요?', prompt: listen ? EAR : mode === 'bare' ? zhHtml(x.zh) : full(x) + sayHtml(x.py),
    play: listen ? x.zh : null, reveal: full(x), speak: x.zh, after: answer(x), choices: mix(esc(x.ko), ws.map(p => esc(p.ko))) };
}
/** 중국어 고르기 */
export function zhQ(x, pool) {
  const ws = others(pool, x, p => p.zh, 3, p => (p.stage === x.stage ? 1 : 0) - Math.abs(p.zh.length - x.zh.length) / 5);
  if (!ws.length) return null;
  return { label: '중국어로는?', prompt: `<span class="quiz__big ko">${esc(x.ko)}</span>`, speak: x.zh, after: answer(x), choices: mix(full(x), ws.map(p => full(p))) };
}
/** 높낮이 고르기: 같은 소리를 네 가지 성조로 */
export function toneQ(x) {
  const sy = syllables(x.py), k = sy.findIndex(s => toneOf(s));
  if (k < 0) return null;
  const t = toneOf(sy[k]), listen = canListen(), real = tones(x);
  if (real[k].said !== t) return heardQ(x, real.map(r => r.said));
  const make = n => { const c = sy.slice(); c[k] = withTone(sy[k], n); if (sy[k] !== sy[k].toLowerCase()) c[k] = c[k][0].toUpperCase() + c[k].slice(1); return pinyinHtml(c.join('-')); };
  return { label: sy.length > 1 ? '첫 글자의 높낮이를 고르세요' : listen ? '들리는 높낮이를 고르세요' : '이 글자의 높낮이는?', prompt: listen ? EAR : zhHtml(x.zh) + `<span class="quiz__sub">${esc(x.ko)}</span>`, play: listen ? x.zh : null, reveal: zhHtml(x.zh) + `<span class="quiz__sub">${esc(x.ko)}</span>`, speak: x.zh, after: answer(x), fixed: true, two: true,
    choices: [1, 2, 3, 4].map(n => ({ html: `${make(n)}<small>${n}성 ${contour(n)}</small>`, ok: n === t })) };
}
/** 적힌 것과 다르게 소리 나는 말(你好): 들리는 모양 고르기 */
function heardQ(x, said) {
  const listen = canListen(), html = ts => ts.map(t => `${contour(t)}<small>${MOVE[t]}</small>`).join(' ');
  return { label: listen ? '어떻게 들리나요?' : '말할 때 어떻게 소리 낼까요?', prompt: listen ? EAR : full(x), play: listen ? x.zh : null, reveal: full(x), speak: x.zh, after: answer(x),
    choices: mix(html(said), [1, 4].map(t => html([t, ...said.slice(1)]))) };
}
/** 소리 듣고 병음 고르기 */
export function pinyinQ(x, pool) {
  const ws = others(pool, x, p => bare(p.py), 3, p => (bare(p.py)[0] === bare(x.py)[0] ? 2 : 0) + (bare(p.py).slice(-1) === bare(x.py).slice(-1) ? 1 : 0));
  if (!ws.length) return null;
  const listen = canListen();
  return { label: listen ? '들리는 소리를 고르세요' : '어떻게 읽을까요?', prompt: listen ? EAR : zhHtml(x.zh) + `<span class="quiz__sub">${esc(x.ko)}</span>`, play: listen ? x.zh : null, reveal: zhHtml(x.zh) + `<span class="quiz__sub">${esc(x.ko)}</span>`, speak: x.zh, after: answer(x), two: true,
    choices: mix(pinyinHtml(x.py) + sayHtml(x.py), ws.map(p => pinyinHtml(p.py) + sayHtml(p.py))) };
}
/** 이 말에 어떻게 대답할까요? */
export function replyQ(line, reply, pool) {
  const ws = others(pool.filter(p => p !== line), reply, p => p.zh, 2);
  if (ws.length < 2) return null;
  return { label: '뭐라고 대답할까요?', prompt: full(line) + sayHtml(line.py) + `<span class="quiz__sub">${esc(line.ko)}</span>`, speak: reply.zh, after: answer(reply), choices: mix(full(reply), ws.map(p => full(p))) };
}
/** 낱말을 순서대로 놓기 */
export function orderQ(s) {
  const zh = s.zh.split(' ').flatMap(t => t.split(/(?<=[，。？！])/)).map(t => t.replace(/[，。？！]/g, '')).filter(Boolean), py = s.py.split(' ');
  if (zh.length < 3 || zh.length !== py.length) return null;
  return { order: true, label: '순서대로 눌러 문장을 만드세요', ko: s.ko, tokens: zh.map((z, i) => ({ zh: z, py: py[i] })), speak: s.zh, after: answer(s) };
}
export const CONTOUR = { 1: 'M3 5H25', 2: 'M3 17L25 4', 3: 'M3 9Q12 25 25 6', 4: 'M3 4L25 18' };
export const MOVE = { 0: '가볍게', 1: '높고 길게', 2: '올려요', 3: '낮게', 4: '뚝 떨어져요' };
export const contour = t => (CONTOUR[t] ? `<svg class="contour t${t}" viewBox="0 0 28 22" aria-hidden="true"><path d="${CONTOUR[t]}"/></svg>` : '');

export function runQuiz(root, questions, { onDone, onExit, onAnswer } = {}) {
  const queue = questions.filter(Boolean).map(q => ({ q, first: true })), total = queue.length;
  let done = 0, right = 0, key = null;
  if (!total) { onDone({ right: 0, total: 0 }); return; }
  const fill = h('div', { class: 'progress__fill' }), count = h('span', { class: 'quiz__count' }), body = h('div', { class: 'quiz__body' }), foot = h('footer', { class: 'quiz__foot' });
  const off = () => { if (key) document.removeEventListener('keydown', key); key = null; };
  root._cleanup = off;
  clear(root).append(h('div', { class: 'quiz' }, h('header', { class: 'quiz__bar' },
    h('button', { class: 'quiz__exit', 'aria-label': '그만두기', onclick: async () => { if (await confirmDialog('여기서 그만둘까요? 이 수업은 다음에 처음부터 해요.', { okText: '그만두기', cancelText: '계속하기' })) { off(); onExit(); } } }, '×'),
    h('div', { class: 'progress' }, fill), count), body, foot));
  function next() {
    off();
    const e = queue.shift();
    if (!e) { onDone({ right, total }); return; }
    fill.style.width = `${done / total * 100}%`; count.textContent = `${Math.min(done + 1, total)} / ${total}`;
    clear(body); clear(foot); body.classList.remove('is-in'); void body.offsetWidth; body.classList.add('is-in');
    window.scrollTo(0, 0);
    (e.q.order ? order : choice)(e);
  }
  function result(e, ok) {
    if (e.first) { done++; if (ok) right++; }
    onAnswer?.(e.q, ok, e.first);
    if (!ok) queue.splice(Math.min(queue.length, 3), 0, { q: e.q.fixed || e.q.order ? e.q : { ...e.q, choices: shuffle(e.q.choices) }, first: false });
    const box = h('div', { class: `quiz__feedback ${ok ? 'is-right' : 'is-wrong'}` }, h('p', { class: 'quiz__verdict' }, ok ? '맞았어요' : e.q.order ? '아쉬워요. 이렇게 말해요' : '아쉬워요. 정답은 초록색이에요'), h('div', { html: e.q.after }));
    body.append(box); auto(e.q.speak);
    const btn = h('button', { class: 'btn btn--primary btn--block btn--lg', onclick: next }, queue.length ? '다음' : '마치기');
    clear(foot).append(btn); btn.focus({ preventScroll: true }); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function choice(e) {
    const q = e.q; let locked = false;
    const prompt = h('div', { class: 'quiz__prompt', html: q.prompt });
    body.append(h('p', { class: 'quiz__label' }, q.label), prompt);
    if (q.play) {
      prompt.append(h('div', { class: 'btnrow' }, h('button', { class: 'btn btn--ghost btn--sm', onclick: () => speak(q.play, q.rate) }, '다시 듣기'), h('button', { class: 'btn btn--ghost btn--sm', onclick: () => speak(q.play, .55) }, '천천히'),
        q.noText ? null : h('button', { class: 'btn btn--ghost btn--sm', onclick: ev => { prompt.querySelector('.quiz__ear')?.replaceWith(h('div', { html: q.reveal })); ev.target.remove(); } }, '글자로 보기')));
      speak(q.play, q.rate);
    }
    const btns = q.choices.map((c, i) => h('button', { class: 'choice', onclick: () => pick(i) }, h('span', { class: 'choice__key' }, String(i + 1)), h('span', { class: 'choice__text', html: c.html })));
    body.append(h('div', { class: `quiz__choices${q.two ? ' quiz__choices--two' : ''}` }, btns));
    function pick(i) {
      if (locked) return; locked = true;
      btns.forEach((b, j) => { b.disabled = true; if (q.choices[j].ok) b.classList.add('is-correct'); });
      if (!q.choices[i].ok) btns[i].classList.add('is-wrong');
      result(e, !!q.choices[i].ok);
    }
    key = ev => { const n = Number(ev.key); if (!locked && n >= 1 && n <= btns.length) { ev.preventDefault(); pick(n - 1); } };
    document.addEventListener('keydown', key);
  }
  function order(e) {
    const q = e.q, picked = []; let locked = false;
    const idx = shuffle(q.tokens.map((_, i) => i)); if (idx.every((v, i) => v === i)) idx.reverse();
    const line = h('div', { class: 'order__line' }), bank = h('div', { class: 'order__bank' });
    const check = h('button', { class: 'btn btn--ink btn--block btn--lg', disabled: true, onclick: () => {
      if (locked) return; locked = true;
      const ok = picked.map(i => q.tokens[i].zh).join('') === q.tokens.map(t => t.zh).join('');
      line.classList.add(ok ? 'is-correct' : 'is-wrong'); result(e, ok);
    } }, '확인');
    const tok = (i, on) => h('button', { class: 'token', html: full(q.tokens[i]), onclick: () => { if (locked) return; if (on) picked.splice(picked.indexOf(i), 1); else picked.push(i); draw(); } });
    function draw() {
      clear(line).append(...(picked.length ? picked.map(i => tok(i, true)) : [h('span', { class: 'order__hint' }, '아래 낱말을 순서대로 누르세요')]));
      clear(bank).append(...idx.filter(i => !picked.includes(i)).map(i => tok(i, false)));
      check.disabled = picked.length !== q.tokens.length;
    }
    body.append(h('p', { class: 'quiz__label' }, q.label), h('div', { class: 'quiz__prompt' }, h('span', { class: 'quiz__big ko' }, q.ko)), line, bank);
    foot.append(check); draw();
  }
  next();
}
export const pick = sample;
