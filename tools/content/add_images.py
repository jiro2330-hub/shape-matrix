# -*- coding: utf-8 -*-
"""제미나이로 만든 랜드마크 그림(PNG)을 게임용 webp 두 장으로 바꾼다.

  python tools/content/add_images.py <PNG 폴더> [--dry-run]

- PNG 파일 이름이 장소 key 여야 해요 (예: alhambra.png). key 목록은 tools/content/lm200.json.
- 만드는 파일 (기존 그림과 같은 방식):
    assets/wonders2/<key>.webp       가로 960px, 비율 유지 (설명판·그림 맞추기용)
    assets/wonders2/<key>_hero.webp  가운데를 2:1로 잘라 920×460 (로비 카드용)
- 주의: 제미나이 결과물은 10장 묶음 안에서 파일 이름이 뒤섞여 오는 일이 자주 있었어요.
  변환 전에 그림을 직접 보고 이름이 맞는지 확인할 것 (landmark-curator 담당).
- 그림만 넣으면 게임에 안 나와요. src/stories.json 에 그 장소 이야기가 있어야
  tools/content/gen_chapters.py 가 art: true 로 표시해요.
"""
import json, pathlib, sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
OUT = ROOT / 'assets' / 'wonders2'
KEYS = {x['key'] for x in json.load(open(pathlib.Path(__file__).with_name('lm200.json'), encoding='utf-8'))}


def convert(png, key, dry):
    im = Image.open(png).convert('RGB')
    w, h = im.size
    full = im.resize((960, round(h * 960 / w)), Image.LANCZOS)
    ch = full.width // 2
    y = max(0, (full.height - ch) // 2)
    hero = full.crop((0, y, full.width, y + ch)).resize((920, 460), Image.LANCZOS)
    if not dry:
        full.save(OUT / f'{key}.webp', 'WEBP', quality=82, method=6)
        hero.save(OUT / f'{key}_hero.webp', 'WEBP', quality=82, method=6)
    return full.size


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = pathlib.Path(sys.argv[1]); dry = '--dry-run' in sys.argv
    OUT.mkdir(parents=True, exist_ok=True)
    stories = json.load(open(ROOT / 'src' / 'stories.json', encoding='utf-8'))
    bad = []
    for png in sorted(src.glob('*.png')):
        key = png.stem
        if key not in KEYS:
            bad.append(png.name); continue
        size = convert(png, key, dry)
        note = '' if key in stories else '  ← stories.json 에 이야기 없음'
        print(('[확인만] ' if dry else '') + f'{key}: {size[0]}×{size[1]}{note}')
    if bad:
        print('장소 key 와 맞지 않는 파일:', ', '.join(bad))


if __name__ == '__main__':
    main()
