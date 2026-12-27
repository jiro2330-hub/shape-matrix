#!/usr/bin/env python3
"""make_levels.js 가 만든 문제를 모아 src/boards.json 으로 묶음: python3 join.py <폴더>"""
import json, pathlib, sys
R = pathlib.Path(__file__).resolve().parents[3]; rows = {}
for f in pathlib.Path(sys.argv[1]).glob('*.txt'):
    for x in f.read_text().splitlines():
        lv, k, t = x.split(' ', 2); rows[int(lv)] = (k, t)
out = {}
for lv in sorted(rows): out.setdefault(rows[lv][0], []).append(rows[lv][1])
print(len(rows), {k: len(v) for k, v in out.items()})
(R / 'src/boards.json').write_text(json.dumps({k: '\n'.join(v) for k, v in out.items()}, separators=(',', ':')))
