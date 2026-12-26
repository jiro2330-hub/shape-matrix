#!/usr/bin/env python3
"""만든 문제 파일(<종류>_*.txt)을 모아 src/boards.json 으로 묶음: python3 join.py <폴더> [모자란 것 채울 폴더]"""
import json, pathlib, sys
R = pathlib.Path(__file__).resolve().parents[3]; out = {}
for k in 'slide cut flip slab ten path rot val mag'.split():
    for d in sys.argv[1:]:
        L = [x for f in sorted(pathlib.Path(d).glob(k + '_*.txt')) for x in f.read_text().split('\n') if x]
        if L: out[k] = '\n'.join(L); print(k, len(L)); break
(R / 'src/boards.json').write_text(json.dumps(out, separators=(',', ':')))
