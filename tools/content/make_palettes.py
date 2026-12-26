# -*- coding: utf-8 -*-
"""장소 그림에서 대표 색상각(hue)을 뽑아 src/palettes.json 에 저장 (v14)

  python tools/content/make_palettes.py

그림이 거의 다 노란 햇살이라 가장 많은 색을 고르면 모두 비슷해진다. 그래서 '다른 장소보다 이 그림에 유난히 많은 색'을 고르고,
바로 앞 두 장소와 비슷하면 다음 후보를 쓴다. 밝기와 진하기는 게임(js_v14.js)이 정하므로 글자 대비는 장소와 상관없이 같다.
새 그림을 넣거나 바꾸면 다시 돌릴 것. 필요: pip install pillow numpy
"""
import json, pathlib, re
import numpy as np
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]
keys = re.findall(r"key: '([a-z0-9_]+)'", (ROOT / 'src/parts/chapters200.js').read_text(encoding='utf-8'))
N = 36


def hist(p):
    a = np.asarray(Image.open(p).convert('RGB').resize((96, 120)), float) / 255
    a = a[14:]                                     # 하늘 맨 위는 덜 봄
    a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    l = np.cbrt(a @ np.array([.4122214708, .5363325363, .0514459929])); m = np.cbrt(a @ np.array([.2119034982, .6806995451, .1073969566])); s = np.cbrt(a @ np.array([.0883024619, .2817188376, .6299787005]))
    A = 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s; B = .0259040371 * l + .7827717662 * m - .8086757660 * s
    c = np.hypot(A, B); h = np.degrees(np.arctan2(B, A)) % 360
    w = np.where(c > .025, c, 0)
    H = np.histogram(h, bins=N, range=(0, 360), weights=w)[0]
    H = (np.roll(H, 1) + 2 * H + np.roll(H, -1)) / 4
    return H / (H.sum() + 1e-9)


HS = {k: hist(ROOT / f'assets/wonders2/{k}_poster.webp') for k in keys if (ROOT / f'assets/wonders2/{k}_poster.webp').exists()}
mean = np.mean(list(HS.values()), axis=0)
out, prev, prev2 = {}, None, None
gap = lambda a, b: abs((a - b + 180) % 360 - 180)
for i, k in enumerate(keys):
    if k in HS:
        score = HS[k] / (mean + .012) * np.sqrt(HS[k]) * (HS[k] > .018)
        cand = [int(j * 360 / N + 180 / N) for j in np.argsort(-score) if score[j] > 0]
    else:
        cand = [(i * 67 + 40) % 360]
    ok = lambda h, a, b: (prev is None or gap(h, prev) >= a) and (prev2 is None or gap(h, prev2) >= b)
    pick = next((h for a, b in ((40, 20), (30, 15), (25, 0)) for h in cand[:14] if ok(h, a, b)), None)
    if pick is None:
        pick = (prev + 60) % 360
    prev2 = prev
    out[k] = prev = pick
(ROOT / 'src/palettes.json').write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
v = list(out.values())
print(len(out), '곳 · 30도 칸별', np.histogram(v, bins=12, range=(0, 360))[0].tolist())
