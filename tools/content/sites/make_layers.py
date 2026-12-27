# -*- coding: utf-8 -*-
"""유적 짓기 배경 두 장(<key>_s 밑그림, <key>_p 옅은 풍경)을 장소 그림에서 만들기
   python tools/content/sites/make_layers.py [key ...]   (key 를 안 쓰면 sites.json 의 모든 장소)"""
import json, pathlib, sys
import numpy as np, cv2
R = pathlib.Path(__file__).resolve().parents[3]
keys = sys.argv[1:] or [s['k'] for s in json.loads((R / 'src/sites.json').read_text(encoding='utf-8'))]
out = R / 'assets/sites'; out.mkdir(exist_ok=True)
P, L = np.array((178, 216, 234), np.float32), np.array((36, 66, 98), np.float32)   # 종이, 선 (BGR)
def put(name, a, q):
    ok, b = cv2.imencode('.webp', np.clip(a, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q]); (out / name).write_bytes(b.tobytes()); return len(b) // 1024
for k in keys:
    raw = np.frombuffer((R / f'assets/wonders2/{k}_poster.webp').read_bytes(), np.uint8)
    im = cv2.resize(cv2.imdecode(raw, 1), (720, 900), interpolation=cv2.INTER_AREA)
    g = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (0, 0), .7).astype(np.float32)
    d = np.clip((cv2.GaussianBlur(g, (0, 0), 9) - g - 9) / 50, 0, 1)[..., None] * .85
    gy, gx = np.mgrid[0:900, 0:720]; grid = ((gx % 60 == 0) | (gy % 60 == 0))[..., None] * .10
    sk = P * (1 - d) + L * d; sk = sk * (1 - grid) + L * grid
    pale = np.array([222, 230, 235], np.float32) * (.45 + .6 * g[..., None] / 255) * .78 + im * .24
    print(k, put(f'{k}_s.webp', sk, 42), 'KB', put(f'{k}_p.webp', pale, 50), 'KB')
