# -*- coding: utf-8 -*-
"""셰이프 매트릭스 빌드

  python tools/build.py                 index.html 만들기 (GitHub Pages·앱용)
  python tools/build.py --font          글꼴 서브셋(assets/fonts/Pretendard-subset.woff2)도 다시 만들기
  python tools/build.py --bump          sw.js 의 CORE 캐시 숫자 +1
  python tools/build.py --release 11    상위 폴더에 셰이프매트릭스_v11.html 도 남기기 (시험판 보관용)

순서: src/build_core.py → _build/pre.html → Tailwind(3.4.17) → _build/game.html
      → index.html(검색 차단 meta + 서비스 워커 등록 추가)
처음 한 번은 tools/tailwind 에서 npm install 이 자동으로 돌아요(Node.js 필요).
"""
import argparse, hashlib, os, pathlib, re, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TW = ROOT / 'tools' / 'tailwind'
OUT = ROOT / '_build'
FONT = ROOT / 'assets' / 'fonts' / 'Pretendard-subset.woff2'
# Pretendard 에 없는 기호(시스템 글꼴로 보여도 되는 것)
FONT_OK_MISSING = set('井✕∨👑❄✦∧')

NOINDEX = '<meta name="robots" content="noindex, nofollow">\n'
SW_SCRIPT = '''<script>
  // 오프라인 실행: 웹 주소(https)로 열었을 때만 서비스 워커 등록
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
</script>
</body>'''


def run(cmd, cwd=None, shell=False):
    r = subprocess.run(cmd, cwd=cwd, shell=shell, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode != 0:
        sys.exit(f'실패: {cmd}\n{r.stdout[-2000:]}\n{r.stderr[-2000:]}')
    return r.stdout


def npx():
    return 'npx.cmd' if os.name == 'nt' else 'npx'


def ensure_node_modules():
    if (TW / 'node_modules' / 'tailwindcss').exists():
        return
    print('· tools/tailwind 에서 npm install (처음 한 번)')
    run('npm install --no-audit --no-fund', cwd=TW, shell=True)


def font_chars(html):
    chars = set(c for c in html if ord(c) >= 0x20)
    chars |= set(chr(c) for c in range(0x20, 0x7f))
    chars |= set('·…→←↑↓↙↘✕×★☆○●◆◇■□▲△※「」『』〈〉‘’“”–—~%')
    return chars


def make_font(html):
    src = TW / 'node_modules' / 'pretendard' / 'dist' / 'web' / 'variable' / 'woff2' / 'PretendardVariable.woff2'
    if not src.exists():
        sys.exit('Pretendard 원본이 없어요: tools/tailwind 에서 npm install 을 먼저 하세요.')
    txt = OUT / 'font_chars.txt'
    txt.write_text(''.join(sorted(font_chars(html))), encoding='utf-8')
    run([sys.executable, '-m', 'fontTools.subset', str(src), f'--text-file={txt}', '--flavor=woff2',
         '--layout-features=*', f'--output-file={FONT}'])
    print('· 글꼴 서브셋 다시 만듦', FONT.stat().st_size, 'bytes')


def check_font(html):
    try:
        from fontTools.ttLib import TTFont
        cmap = TTFont(str(FONT)).getBestCmap()
    except Exception as e:   # fontTools·brotli 가 없으면 검사만 건너뜀
        print(f'! 글꼴 검사를 건너뜀 ({type(e).__name__}: {e}) → pip install fonttools brotli')
        return []
    return sorted(c for c in set(html) if ord(c) > 127 and ord(c) not in cmap and c not in FONT_OK_MISSING)


def bump_sw():
    sw = ROOT / 'sw.js'
    s = sw.read_text(encoding='utf-8')
    m = re.search(r"const CORE = 'sm-core-v(\d+)-(\d+)';", s)
    if not m:
        sys.exit('sw.js 에서 CORE 이름을 못 찾았어요.')
    new = f"const CORE = 'sm-core-v{m.group(1)}-{int(m.group(2)) + 1}';"
    sw.write_text(s.replace(m.group(0), new, 1), encoding='utf-8')
    print('· sw.js', m.group(0), '→', new)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--font', action='store_true')
    ap.add_argument('--bump', action='store_true')
    ap.add_argument('--release', type=int)
    a = ap.parse_args()

    OUT.mkdir(exist_ok=True)
    out = run([sys.executable, str(ROOT / 'src' / 'build_core.py')])
    print('·', out.strip())
    pre = (OUT / 'pre.html').read_text(encoding='utf-8')

    ensure_node_modules()
    env_cfg = TW / 'tailwind.config.js'
    # npx 대신 node로 직접 실행: node_modules/.bin 에 Windows용 .cmd가 없어도 돌아가게
    cli = TW / 'node_modules' / 'tailwindcss' / 'lib' / 'cli.js'
    run(['node', str(cli), '-c', str(env_cfg), '-i', str(TW / 'in.css'), '-o', str(OUT / 'tw.css'), '--minify'], cwd=TW)
    tw = (OUT / 'tw.css').read_text(encoding='utf-8')
    if '/*__TAILWIND__*/' not in pre:
        sys.exit('pre.html 에 /*__TAILWIND__*/ 자리가 없어요.')
    game = pre.replace('/*__TAILWIND__*/', tw, 1)
    (OUT / 'game.html').write_text(game, encoding='utf-8')

    if a.font:
        make_font(game)
    miss = check_font(game)
    if miss:
        print('! 글꼴에 없는 글자', len(miss), '자:', ''.join(miss[:60]), '→ python tools/build.py --font')

    assert game.count('<head>\n') == 1 and game.count('</body>') == 1
    index = game.replace('<head>\n', '<head>\n' + NOINDEX, 1).replace('</body>', SW_SCRIPT, 1)
    (ROOT / 'index.html').write_text(index, encoding='utf-8')
    print('· index.html', len(index.encode('utf-8')), 'bytes, md5', hashlib.md5(index.encode('utf-8')).hexdigest()[:12])

    if a.release:
        dst = ROOT.parent / f'셰이프매트릭스_v{a.release}.html'
        dst.write_text(game, encoding='utf-8')
        print('· 시험판 보관', dst)
    if a.bump:
        bump_sw()
    print('완료')


if __name__ == '__main__':
    main()
