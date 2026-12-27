"""zh/data.txt 검사: 칸 수, 글자 수와 병음 수, 낱말 수와 병음 낱말 수가 맞는지."""
import re, pathlib
bad = n = 0
for i, ln in enumerate('\n'.join((pathlib.Path(__file__).parent.parent / f).read_text(encoding='utf8') for f in ('zh/data.txt', 'zh/drama.txt')).split('\n'), 1):
    if ln[:2] not in ('w ', 's ', 'd '): continue
    a = ln[2:].split('|'); n += 1
    if ln[0] == 'd': a = a[1:]
    ts = [t for t in re.split(r'[，。？！…\s]+', a[0]) if t]
    if len(a) != (4 if ln[0] == 'w' else 3) or len(''.join(ts)) != len(re.split(r'[ -]', a[1])) or len(ts) != len(a[1].split(' ')):
        bad += 1; print(i, ln)
print(f'{n}줄, 이상 {bad}')
