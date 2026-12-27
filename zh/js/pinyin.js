// 병음 다루기: 성조 번호, 표시, 한글 발음
import { esc } from '../../js/util.js';
const MARK = { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 };
export const syllables = p => p.split(/[ -]/);
export function toneOf(s) { for (const c of s.normalize('NFD')) if (MARK[c]) return MARK[c]; return 0; }
export const bare = s => s.normalize('NFD').replace(/[\u0304\u0301\u030c\u0300]/g, '').normalize('NFC').toLowerCase();
/** 글자마다 원래 높낮이와 말할 때 높낮이. 3성이 이어지면 앞을 올리고, 不·一는 병음에 이미 바뀐 소리로 적혀 있다 */
export function tones(x) {
  const zh = [...x.zh.replace(/[\s，。？！]/g, '')], now = syllables(x.py).map(toneOf);
  return now.map((t, i) => ({ base: zh[i] === '不' ? 4 : zh[i] === '一' ? 1 : t, said: t === 3 && now[i + 1] === 3 ? 2 : t }));
}
/** 음절에 성조를 붙인다: ('hao', 3) → hǎo */
export function withTone(s, t) {
  const b = bare(s);
  if (!t) return b;
  const i = /[ae]/.test(b) ? b.search(/[ae]/) : b.includes('ou') ? b.indexOf('o') : Math.max(...['i', 'o', 'u', 'ü'].map(v => b.lastIndexOf(v)));
  const m = Object.keys(MARK).find(k => MARK[k] === t);
  return (b.slice(0, i + 1) + m + b.slice(i + 1)).normalize('NFC');
}
/** 보여 줄 병음: nǎ-r → nǎr, xī-ān → xī'ān */
export function showPinyin(p) {
  return p.split(' ').map(w => { const s = w.split('-'); return s.map((x, i) => (i && /^[aoe]/.test(bare(x)) ? `'${x}` : x)).join(''); }).join(' ');
}
export function pinyinHtml(p) {
  return `<span class="py">${p.split(' ').map(w => w.split('-').map((x, i) => `<i class="t${toneOf(x)}">${i && /^[aoe]/.test(bare(x)) ? '’' : ''}${esc(x)}</i>`).join('')).join(' ')}</span>`;
}

// ── 한글 발음 ── 첫소리(초성)와 나머지(첫 음절 가운뎃소리·받침, 이어지는 음절)
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const INI = { b: 'ㅂ', p: 'ㅍ', m: 'ㅁ', f: 'ㅍ', d: 'ㄷ', t: 'ㅌ', n: 'ㄴ', l: 'ㄹ', g: 'ㄱ', k: 'ㅋ', h: 'ㅎ', j: 'ㅈ', q: 'ㅊ', x: 'ㅅ', zh: 'ㅈ', ch: 'ㅊ', sh: 'ㅅ', r: 'ㄹ', z: 'ㅉ', c: 'ㅊ', s: 'ㅆ' };
const FIN = { a: '아', o: '오', e: '어', ai: '아이', ei: '에이', ao: '아오', ou: '어우', an: '안', en: '언', ang: '앙', eng: '엉', ong: '옹', i: '이', ia: '이아', ie: '이에', iao: '이아오', iu: '이우', ian: '이엔', in: '인', iang: '이앙', ing: '잉', iong: '이옹', u: '우', ua: '우아', uo: '우어', uai: '우아이', ui: '우이', uan: '우안', un: '운', uang: '우앙', 'ü': '위', 'üe': '위에', 'üan': '위엔', 'ün': '윈' };
const WHOLE = { yi: '이', ya: '야', yao: '야오', ye: '예', you: '요우', yan: '옌', yin: '인', yang: '양', ying: '잉', yong: '용', yu: '위', yue: '위에', yuan: '위엔', yun: '윈', wu: '우', wa: '와', wo: '워', wai: '와이', wei: '웨이', wan: '완', wen: '원', wang: '왕', weng: '웡', er: '얼', a: '아', o: '오', e: '으어', ai: '아이', ei: '에이', ao: '아오', ou: '어우', an: '안', en: '언', ang: '앙', ge: '거', bo: '보어', po: '포어', mo: '모어', fo: '포어' };
function lead(syl, cho) { const c = syl.charCodeAt(0) - 0xac00; return String.fromCharCode(0xac00 + CHO.indexOf(cho) * 588 + (c % 588)) + syl.slice(1); }
export function syllableHangul(raw) {
  const s = bare(raw);
  if (WHOLE[s]) return WHOLE[s];
  const m = /^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])(.+)$/.exec(s);
  if (!m) return '';
  let [, i, f] = m;
  if (f === 'i' && /^(zh|ch|sh|r|z|c|s)$/.test(i)) return lead('으', INI[i]);
  if (/[jqx]/.test(i) && f[0] === 'u') f = `ü${f.slice(1)}`;
  return FIN[f] ? lead(FIN[f], INI[i]) : '';
}
export function hangul(p) {
  return p.split(' ').map(w => w.split('-').reduce((out, x) => {
    if (bare(x) !== 'r') return out + syllableHangul(x);
    const last = out.charCodeAt(out.length - 1), jong = (last - 0xac00) % 28;
    if (/[엔이]$/.test(out)) return out.slice(0, -1) + (out.endsWith('엔') ? '알' : '얼');
    return out.slice(0, -1) + String.fromCharCode(last - jong + 8); // 얼화: ㄹ 받침
  }, '')).join(' ');
}
