# 드라마 단계 자료 검사: 칸 수, 한자 읽기 빠짐, 물음 수, 이미 배운 낱말. 읽기는 기존 자료와 견준다.
import re, json, glob, sys
K = r'[㐀-䶿一-鿿々]'
known = {}
for f in glob.glob('data/**/*.json', recursive=True):
    for b, r in re.findall(r'\{([^{}|]*)\|([^{}|]*)\}', open(f, encoding='utf8').read()): known.setdefault(b, set()).add(r)
V = [v for f in glob.glob('data/vocab/*.json') for v in json.load(open(f, encoding='utf8'))]
for v in V: known.setdefault(v['jp'], set()).add(v['kana'])
have = {v['jp'] for v in V}
bad = 0; new = {}; seen = set(); n = {}
NEED = {'#': 3, 'w': 3, 'e': 2, 's': 2, 'A': 2, 'B': 2, 'q': 4}
for f in sorted(glob.glob('data/drama/*.txt')):
    for i, line in enumerate(open(f, encoding='utf8'), 1):
        line = line.rstrip('\n')
        if not line: continue
        t, x = line.split(' ', 1); c = [y.strip() for y in x.split(' / ')]; n[t] = n.get(t, 0) + 1
        def no(m):
            global bad; bad += 1; print(f'{f}:{i} {m}: {line}')
        if t in NEED and len(c) != NEED[t] and not (t == 'w' and len(c) == 5): no(f'칸 {len(c)}개')
        if t == 'w':
            jp = re.sub(r'\{([^|]*)\|[^}]*\}', r'\1', c[0])
            if jp in have or jp in seen: no('이미 나온 낱말')
            seen.add(jp)
        jps = c[:1] if t in 'eAB' else c[0:1] + c[3:4] if t == 'w' else []
        for y in jps:
            if re.search(K, re.sub(r'\{[^}]*\}', '', y)): no('읽기 없는 한자')
            if re.search('[가-힣]', y): no('일본어 칸에 한글')
        if t in 'eAB' and re.search(K + '|[ぁ-んァ-ヶ]', c[1]): no('뜻 칸에 일본어')
        if t == 'q' and len(set(c)) < 4: no('같은 보기')
        for b, r in re.findall(r'\{([^{}|]*)\|([^{}|]*)\}', x):
            if r not in known.get(b, ()): new.setdefault((b, r), sorted(known.get(b, ())))
print('이상', bad, n)
if '-r' in sys.argv: print(' '.join(f"{b}:{r}{'≠' + '/'.join(k) if k else ''}" for (b, r), k in new.items()))
