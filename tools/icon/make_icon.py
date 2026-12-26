#!/usr/bin/env python3
"""머릿돌 아이콘: 아치 꼭대기에 마지막 돌을 끼우는 모습. python3 tools/icon/make_icon.py (playwright 필요)"""
import math, pathlib
from playwright.sync_api import sync_playwright
H = pathlib.Path(__file__).resolve().parent; R = H.parents[1]
BG, STONE, KEY = '#0f5f4a', '#fff3d9', '#ffb52e'
CX, CY, R0, R1 = 512, 588, 172, 366
def wedge(cy, r0, r1, a, b, c):
    p = lambda r, t: f'{CX + r * math.cos(math.radians(t)):.1f} {cy - r * math.sin(math.radians(t)):.1f}'
    d = f'M{p(r0, a)}L{p(r1, a)}A{r1} {r1} 0 0 0 {p(r1, b)}L{p(r0, b)}A{r0} {r0} 0 0 1 {p(r0, a)}Z'
    return f'<path d="{d}" fill="{c}" stroke="{c}" stroke-width="26" stroke-linejoin="round"/>'
art = ''.join(wedge(CY, R0 + 13, R1 - 13, a + 4.2, b - 4.2, STONE) for a, b in ((0, 34), (34, 68), (112, 146), (146, 180)))
art += ''.join(f'<rect x="{x}" y="{y}" width="{R1 - R0}" height="130" rx="26" fill="{STONE}"/>' for x in (CX - R1, CX + R0) for y in (CY + 14, CY + 160))
art += wedge(CY - 74, R0 + 13, R1 + 18, 72.2, 107.8, KEY)
def svg(k=1): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="{BG}"/><g transform="translate(512 512) scale({k}) translate(-512 -512)">{art}</g></svg>'
(H / '머릿돌_아이콘.svg').write_text(svg(), encoding='utf-8')
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page()
    for path, z, k in ((R / 'assets/icons/icon-180.png', 180, 1), (R / 'assets/icons/icon-192.png', 192, 1), (R / 'assets/icons/icon-512.png', 512, 1), (R / 'assets/icons/icon-maskable-512.png', 512, .74), (H / '머릿돌_아이콘_1024.png', 1024, 1)):
        g.set_viewport_size({'width': z, 'height': z}); g.set_content(f'<style>*{{margin:0}}svg{{display:block;width:{z}px}}</style>{svg(k)}'); g.screenshot(path=str(path))
    b.close()
