# -*- coding: utf-8 -*-
"""홈 화면용 세로 포스터 그림 만들기 (v12)

  python tools/content/make_posters.py <원본 PNG 폴더> [key ...]

- 원본: 제미나이 PNG 1376×768. 파일 이름은 <key>.png 또는 wonder_<key>.png
- 결과: assets/wonders2/<key>_poster.webp (세로 830×1037, 건물 가운데로 자름)
- 자르는 가운데 위치는 poster_crop.json (0~1). 없으면 가운데(0.5).
  오른쪽 아래 별 표시가 들어가지 않게 0.654 보다 크게 하지 않는다.
"""
import json, pathlib, sys
from PIL import Image, ImageFilter
ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
OUT = ROOT / 'assets' / 'wonders2'
CROP = json.load(open(pathlib.Path(__file__).with_name('poster_crop.json'), encoding='utf-8'))


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = pathlib.Path(sys.argv[1]); only = set(sys.argv[2:]); n = size = 0
    for png in sorted(src.glob('*.png')):
        key = png.stem.replace('wonder_', '')
        if (only and key not in only) or not (OUT / f'{key}.webp').exists():
            continue
        im = Image.open(png).convert('RGB'); w, h = im.size
        cw = round(h * 0.8); x = round(min(0.654, CROP.get(key, 0.5)) * w - cw / 2)
        x = max(0, min(w - cw, x))
        im = im.crop((x, 0, x + cw, h)).resize((830, 1037), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4, 45, 2))
        f = OUT / f'{key}_poster.webp'
        im.save(f, 'WEBP', quality=74, method=4)
        n += 1; size += f.stat().st_size
    print(f'포스터 {n}장 · 평균 {size // max(1, n) // 1024}KB · 합계 {size / 1e6:.1f}MB')


if __name__ == '__main__':
    main()
