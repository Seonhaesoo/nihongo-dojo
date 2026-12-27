// 가나 → 한글 발음. 글자가 아직 낯선 사람이 소리를 짐작하도록 돕는 표기라서 긴소리는 '-'로 적는다.
import { db } from './data.js';
import { kataToHira } from './util.js';

const GROUP = /\{([^{}|]*)\|([^{}|]*)\}/g;
const SMALL = /[ゃゅょぁぃぅぇぉ]/;
let table = null;

function sounds() {
  if (table) return table;
  table = new Map();
  for (const k of db.kana) {
    const key = kataToHira(k.kana);
    if (!table.has(key)) table.set(key, k.ko.replace(/\(.*\)/, ''));
  }
  Object.entries({ 'ゔ': '부', 'ぁ': '아', 'ぃ': '이', 'ぅ': '우', 'ぇ': '에', 'ぉ': '오', 'でゅ': '듀', 'とぅ': '투', 'どぅ': '두' }).forEach(([k, v]) => { if (!table.has(k)) table.set(k, v); });
  return table;
}

const code = ch => ch.charCodeAt(0) - 0xac00;
const isSyl = ch => !!ch && code(ch) >= 0 && code(ch) < 11172;
const vowel = ch => 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'[Math.floor((code(ch) % 588) / 28)];
const onset = ch => 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor(code(ch) / 588)];
const JONG = { ㄱ: 1, ㄴ: 4, ㅁ: 16, ㅂ: 17, ㅅ: 19, ㅇ: 21 };

/** chars: [{ c, b }] — b는 한자 묶음의 경계(긴소리로 잇지 않는다) */
function convert(chars) {
  const t = sounds();
  const out = [];
  const addFinal = f => {
    if (out[out.length - 1] === '-') out.pop();
    const p = out[out.length - 1];
    if (isSyl(p) && code(p) % 28 === 0) out[out.length - 1] = String.fromCharCode(p.charCodeAt(0) + JONG[f]);
    else out.push(f === 'ㄴ' ? '은' : '');
  };
  const at = i => {
    if (i >= chars.length) return null;
    const two = chars[i + 1] && SMALL.test(chars[i + 1].c) ? chars[i].c + chars[i + 1].c : null;
    if (two && t.has(two)) return { s: t.get(two), n: 2 };
    return t.has(chars[i].c) ? { s: t.get(chars[i].c), n: 1 } : null;
  };
  for (let i = 0; i < chars.length;) {
    const { c, b, sp } = chars[i];
    if (sp) out.push(' ');
    if (c === 'ー') { out.push('-'); i++; continue; }
    if (c === 'っ') {
      const o = onset(at(i + 1)?.s || '타');
      addFinal(o === 'ㅋ' || o === 'ㄱ' ? 'ㄱ' : o === 'ㅍ' || o === 'ㅂ' ? 'ㅂ' : 'ㅅ'); i++; continue;
    }
    if (c === 'ん') {
      const o = onset(at(i + 1)?.s || '나');
      addFinal(o === 'ㅋ' || o === 'ㄱ' ? 'ㅇ' : 'ㅍㅂㅁ'.includes(o) ? 'ㅁ' : 'ㄴ'); i++; continue;
    }
    const prev = out[out.length - 1];
    if (!b && 'あいうえお'.includes(c) && isSyl(prev) && code(prev) % 28 === 0) {
      const v = vowel(prev), pc = chars[i - 1]?.c, nx = chars[i + 1]?.c || '';
      const long = (c === 'う' && 'ㅗㅛㅜㅠㅡ'.includes(v) && !'をず'.includes(pc)) || (c === 'お' && v === 'ㅗ' && !'をのもぞ'.includes(pc))
        || (c === 'い' && 'ㅣㅔㅖ'.includes(v) && !('てでに'.includes(pc) && nx && 'まるたなくい'.includes(nx))) || (c === 'え' && v === 'ㅔ' && pc !== 'へ') || (c === 'あ' && 'ㅏㅑ'.includes(v) && !(nx && 'りるっいげなまし'.includes(nx)));
      if (long) { out.push('-'); i++; continue; }
    }
    const hit = at(i);
    if (hit) { out.push(hit.s); i += hit.n; } else { out.push(c); i++; }
  }
  return out.join('').replace(/[。、？！「」（）…]/g, m => ({ '。': '. ', '、': ', ', '？': '? ', '！': '! ' }[m] || ' ')).replace(/\s+/g, ' ').trim();
}

/** 단어 하나 */
export function wordHangul(v) {
  if (v.say) return sentenceHangul(v.say); // 드라마 단계의 낱말은 표시가 든 원문을 갖고 있다
  const s = kataToHira(v.kana);
  const verb = /^동사/.test(v.pos || '') && s.endsWith('う');
  return convert([...s].map((c, i) => ({ c, b: verb && i === s.length - 1 })));
}

/** 후리가나 표시가 든 문장: 조사 は·へ는 '와·에'로 읽고, 한자 앞에서 띄어 준다 */
export function sentenceHangul(markup) {
  if (/[〜～→]/.test(markup)) return '';
  const chars = [];
  let last = 0;
  const plain = s => {
    [...s].forEach((ch, i) => {
      const prev = i ? s[i - 1] : chars.length ? '漢' : '';
      const open = !prev || /[、。？！—「（\s・]/.test(prev);
      let c = kataToHira(ch);
      if (ch === 'は' && !open && prev !== 'を' && !/^は(じめ|ず|よう|やく|っきり|い[、。？！は]|い$)/.test(s.slice(i))) c = 'わ';
      if (ch === 'へ' && !open && s[i + 1] !== 'ん') c = 'え';
      const kata = /[ァ-ヶ]/.test(ch), wasHira = /[ぁ-ん]/.test(prev);
      const after = (prev === 'は' && chars[chars.length - 1].c === 'わ') || (prev === 'へ' && chars[chars.length - 1].c === 'え') || prev === 'を' || (/[こそあど]の$/.test(s.slice(0, i)));
      chars.push({ c, b: i === 0 || c !== kataToHira(ch), sp: (i > 0 && after && /[ぁ-んァ-ヶ]/.test(ch) && ch !== 'も') || kata && wasHira && !/^[おご]$/.test(s.slice(0, i)) });
    });
  };
  const src = String(markup);
  for (const m of src.matchAll(GROUP)) {
    const before = src.slice(last, m.index);
    plain(before);
    if (!before && last && m.index === last) chars.push({ c: ' ', b: true }); // 한자 낱말이 바로 이어지면 띄어 준다
    const sp = !!before && !(m[2] === 'もの' && /^[いべみりえ]$/.test(before)) && /[ぁ-ん]$/.test(before) && !/(^|[、。？！\s])[おご]$/.test(before) && !/[はがをにでとのもへ][おご]$/.test(before);
    if (!sp && /[はがをにでとのもへ][おご]$/.test(before)) chars[chars.length - 1].sp = true;
    [...kataToHira(m[2])].forEach((c, i) => chars.push({ c, b: i === 0, sp: i === 0 && sp }));
    last = m.index + m[0].length;
  }
  plain(src.slice(last));
  return /[A-Za-z]/.test(src) && !chars.some(x => /[ぁ-ん]/.test(x.c)) ? '' : convert(chars);
}
export const kanaHangul = s => convert([...kataToHira(s)].map(c => ({ c })));
