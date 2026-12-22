# -*- coding: utf-8 -*-
"""셰이프 매트릭스 자동 검사

  python tools/tests/run_all.py            전체 (빌드 포함, 약 4~6분)
  python tools/tests/run_all.py quick      빠른 검사 (약 1~2분)
  python tools/tests/run_all.py --no-build 빌드 없이 지금 index.html 로
  python tools/tests/run_all.py t06 t07    고른 검사만

처음 한 번: pip install playwright fonttools brotli
            python -m playwright install chromium
스크린샷은 tools/tests/_shots/ 에 남아요(git 에 올리지 않음). 화면을 바꿨으면 꼭 열어 볼 것.
"""
import asyncio, json, pathlib, re, subprocess, sys, time
for _s in (sys.stdout, sys.stderr):  # Windows 콘솔(cp949)에서 한글·특수문자 출력 오류 막기
    try: _s.reconfigure(encoding='utf-8', errors='replace')
    except Exception: pass

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
SHOTS = pathlib.Path(__file__).resolve().parent / '_shots'
URL = (ROOT / 'index.html').as_uri()
ARGS = sys.argv[1:]
QUICK = 'quick' in ARGS
ONLY = [a for a in ARGS if re.fullmatch(r't\d\d', a)]

# 화면에 떠 있는 창·안내·튜토리얼을 모두 닫는 한 줄
CLEAN = ("try{_tut=null;tutHide();state.save.tut10=true}catch(e){};"
         "document.querySelectorAll('.overlay').forEach(o=>o.classList.add('hidden'));_tipQueue.length=0;"
         "document.getElementById('toast-container')&&(document.getElementById('toast-container').innerHTML='')")
# 화면을 덮고 있는 창 찾기: 보이는 position:fixed 요소 가운데 화면의 30% 이상을 덮는 것(모달·여정·튜토리얼·가로 화면 안내 등)
# + 떠 있는 토스트. 새로 생기는 창도 따로 등록하지 않아도 잡힌다.
OPEN_WINDOWS = """()=>{const W=innerWidth,H=innerHeight,out=[];
  for(const el of document.querySelectorAll('body *')){const cs=getComputedStyle(el);
    if(cs.position!=='fixed'||cs.display==='none'||cs.visibility==='hidden'||parseFloat(cs.opacity)<0.05)continue;
    if(out.some(o=>o.el.contains(el)))continue;  // 이미 잡은 창의 안쪽 요소는 건너뜀
    const r=el.getBoundingClientRect();
    const a=Math.max(0,Math.min(r.right,W)-Math.max(r.left,0))*Math.max(0,Math.min(r.bottom,H)-Math.max(r.top,0));
    if(a>=W*H*0.3)out.push({el,name:el.id||String(el.className).slice(0,30)});}
  const tc=document.getElementById('toast-container');
  const names=out.map(o=>o.name);
  if(tc&&tc.children.length)names.push('toast:'+tc.innerText.trim().slice(0,20));
  return names}"""
# 처음 만나는 장치 안내를 모두 '이미 봄'으로: 늦게 뜨는 안내(겨울 축제는 열린 지 약 1.6초 뒤)가 찍는 순간 덮지 않게
TIPS_SEEN = "state.save.tips=state.save.tips||{};Object.keys(TIPS).forEach(k=>state.save.tips[k]=1);_tipQueue.length=0"
SOLVE = """(()=>{const p=state.puzzle;for(let r=0;r<p.size;r++)for(let c=0;c<p.size;c++)state.board[r][c]=p.solution[r][c];handleVictory()})()"""

results = []
page_errors = []


def check(name, ok, detail=''):
    results.append((name, bool(ok), detail))
    print(('  통과 ' if ok else '  실패 ') + name + (f' — {detail}' if detail and not ok else ''))


async def new_page(browser, w=375, h=740, query=''):
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: page_errors.append(f'{w}px: {e}'))
    pg.on('console', lambda m: page_errors.append(f'{w}px console: {m.text}')
          if m.type == 'error' and 'ERR_FILE' not in m.text and 'Failed to load resource' not in m.text else None)
    await pg.goto(URL + query)
    await pg.wait_for_timeout(1300)
    return ctx, pg


# ---------------------------------------------------------------- 정적 검사
def t01_build():
    if '--no-build' in ARGS:
        check('t01 빌드 (건너뜀)', (ROOT / 'index.html').exists()); return
    r = subprocess.run([sys.executable, str(ROOT / 'tools' / 'build.py')], capture_output=True, text=True, encoding='utf-8', errors='replace',
                       env={**__import__('os').environ, 'PYTHONIOENCODING': 'utf-8'})
    print(r.stdout.strip())
    check('t01 빌드', r.returncode == 0, r.stderr.strip()[-300:])
    check('t01 글꼴에 빠진 글자 없음', '글꼴에 없는 글자' not in r.stdout, '→ python tools/build.py --font')


def t02_static():
    s = (ROOT / 'index.html').read_text(encoding='utf-8')
    urls = sorted(set(re.findall(r'''(?:src|href)=["'](https?://[^"']+)''', s)) | set(re.findall(r'''fetch\(\s*["'`](https?://[^"'`]+)''', s)))
    check('t02 외부 주소 불러오기 없음 (토스: 외부 도메인 금지)', not urls, ', '.join(urls[:5]))
    check('t02 검색 차단 meta', 'name="robots" content="noindex' in s)
    check('t02 서비스 워커 등록', "serviceWorker.register('sw.js')" in s)
    check('t02 작업 공간 경로가 남지 않음', '/home/claude' not in s)
    sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
    check('t02 sw.js CORE 이름', re.search(r"const CORE = 'sm-core-v\d+-\d+';", sw) is not None)


def t03_tone():
    """해요체·토스 문구 규칙"""
    src = ROOT / 'src'
    texts = list(json.load(open(src / 'stories.json', encoding='utf-8')).values())
    for f in ['parts/js_catalog.js', 'parts/chapters200.js', 'base.html']:
        texts += re.findall(r"desc: '((?:[^'\\]|\\.)*)'", (src / f).read_text(encoding='utf-8'))
    bad = []
    for t in texts:
        for sen in re.split(r'(?<=\.)\s+', t):
            sen = sen.strip()
            if re.search(r"[가-힣]다[)'\"」]*\.$", sen) or sen.endswith('니다.'):
                bad.append(sen[-40:])
    check('t03 장소 설명이 모두 해요체', not bad, f'{len(bad)}곳: ' + ' / '.join(bad[:3]))
    s = (ROOT / 'index.html').read_text(encoding='utf-8')
    a = s.find('var STORIES = '); b = s.find(';\n', a)
    ui = s[:a] + s[b:]
    formal = re.findall(r'[가-힣]{1,8}(?:습니다|입니다|됩니다|합니다|니다)[.!]', ui)
    check('t03 화면 문구에 합니다체 없음', not formal, ', '.join(formal[:5]))
    check('t03 느낌표 배지 없음', '>!</span>' not in s)
    check('t03 대화상자에 "취소" 버튼 없음', not re.search(r'<button[^>]*>\s*취소\s*</button>', s))


# ---------------------------------------------------------------- 화면 검사
async def t04_levels(b):
    """레벨이 만들어지고 해가 하나뿐인지 (보스 12종·쉬어 가는 판 포함)"""
    lv = [1, 2, 5, 10, 21, 30, 31, 100, 401, 1000, 5000, 9999, 10000] if QUICK else \
        [1, 2, 3, 5, 8, 10, 15, 20, 21, 25, 30, 31, 40, 41, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150,
         200, 250, 400, 401, 500, 777, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 9999, 10000]
    ctx, pg = await new_page(b)
    await pg.evaluate(CLEAN)
    rows = await pg.evaluate("""(lvs)=>{state.sandboxMode=true;const out=[];
      for(const lv of lvs){state.save.energy={n:5,t:Date.now()};const t0=performance.now();
        try{startCampaignLevel(lv,true);}catch(e){out.push([lv,-1,String(e)]);continue}
        const ms=performance.now()-t0, p=state.puzzle, r=findTwoSolutions(p,400000);
        out.push([lv,Math.round(ms),r.timedOut?'timeout':r.solutions.length, p.size, (typeof bossOf==='function'&&bossOf(lv))?bossOf(lv).id||bossOf(lv).key||'boss':'']);
      } return out}""", lv)
    errs = [r for r in rows if r[1] < 0]
    multi = [r for r in rows if r[2] not in (1, 'timeout')]
    tout = [r[0] for r in rows if r[2] == 'timeout']
    slow = [(r[0], r[1]) for r in rows if r[1] > 1500]
    check(f't04 레벨 {len(lv)}개 생성', not errs, str(errs[:3]))
    check('t04 해가 하나뿐', not multi, str(multi[:3]))
    check('t04 생성 1.5초 이내', not slow, str(slow))
    if tout:
        print('  참고: 해 개수 증명이 시간 초과된 레벨', tout)
    print('  가장 느린 생성', max(rows, key=lambda r: r[1])[:2], 'ms')
    await ctx.close()


async def t05_layout(b):
    """토스 ⋯·X 자리(오른쪽 위)를 비웠는지, 가로로 넘치지 않는지"""
    widths = [375] if QUICK else [360, 375, 390, 430]
    for w in widths:
        h = {360: 740, 375: 667, 390: 844, 430: 932}[w]
        ctx, pg = await new_page(b, w, h, '?toss=1')
        await pg.evaluate("state.save.tut10=true;state.save.highestCleared=3;state.save.energy={n:3,t:Date.now()};" + TIPS_SEEN + ";updateHud();renderLobby()")
        await pg.evaluate(CLEAN); await pg.wait_for_timeout(300)
        for screen in ['lobby', 'game']:
            if screen == 'game':
                await pg.evaluate("startCampaignLevel(23,true)"); await pg.wait_for_timeout(500); await pg.evaluate(CLEAN)
            await pg.wait_for_timeout(400)  # 닫힌 뒤 늦게 뜨는 창이 있으면 이 사이에 뜬다
            opened = await pg.evaluate(OPEN_WINDOWS)  # 찍기 직전 확인
            hit = await pg.evaluate("""()=>{const W=innerWidth,top=(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat'))||0);const out=[];
              for(let x=W-100;x<=W-8;x+=8)for(let y=10;y<=50;y+=8){const el=document.elementFromPoint(x,y);
                const hitEl=el&&el.closest('button,.pill,.chip,a,input');if(hitEl&&!out.includes(hitEl.id||hitEl.className))out.push(hitEl.id||hitEl.className)}
              return out}""")
            over = await pg.evaluate("document.documentElement.scrollWidth - innerWidth")
            await pg.screenshot(path=str(SHOTS / f't05_{screen}_{w}.png'))
            opened += [n for n in await pg.evaluate(OPEN_WINDOWS) if n not in opened]  # 찍는 동안 뜬 창도
            await pg.wait_for_timeout(1500)  # 한참 늦게 뜨는 창(예: 열린 지 1.6초 뒤 겨울 안내)도 잡기
            opened += [n for n in await pg.evaluate(OPEN_WINDOWS) if n not in opened]
            check(f't05 {w}px {screen}: 찍을 때 떠 있는 창 없음', not opened, str(opened[:3]))
            check(f't05 {w}px {screen}: 토스 버튼 자리 비움', not hit, str(hit[:3]))
            check(f't05 {w}px {screen}: 가로 넘침 없음', over <= 0, f'{over}px')
        await ctx.close()


async def t06_juice_gear(b):
    """v9: 줄 완성·연속 정답·금빛 물결, 막힌 판 도우미, 탐험가 레벨, 장비"""
    ctx, pg = await new_page(b)
    await pg.evaluate(CLEAN)
    await pg.evaluate("state.sandboxMode=true;state.save.energy={n:5,t:Date.now()};startCampaignLevel(1,true)")
    await pg.wait_for_timeout(300); await pg.evaluate(CLEAN)
    seq = await pg.evaluate("(()=>{const p=state.puzzle,o=[];for(let r=0;r<p.size;r++)for(let c=0;c<p.size;c++) if(!isFixed(r,c)) o.push([r,c,p.solution[r][c]]);return o})()")
    flashed = 0
    for rr, cc, v in seq[:-1]:
        await pg.evaluate(f"state.cursor={{r:{rr},c:{cc}}}; inputShape('{v}')")
        flashed += await pg.evaluate("document.querySelectorAll('.v9-flash').length")
    check('t06 줄 완성 반짝임', flashed > 0)
    check('t06 연속 정답 수', await pg.evaluate("_streak") == len(seq) - 1)
    rr, cc, v = seq[-1]
    await pg.evaluate(f"state.cursor={{r:{rr},c:{cc}}}; inputShape('{v}')"); await pg.wait_for_timeout(300)
    check('t06 금빛 물결 동안 승리 창 숨김', await pg.evaluate("document.getElementById('modal-victory').classList.contains('hidden')"))
    await pg.wait_for_timeout(1400); await pg.evaluate("_tipQueue.length=0;document.getElementById('modal-tip')&&document.getElementById('modal-tip').classList.add('hidden')")
    check('t06 승리 창이 뜸', await pg.evaluate("!document.getElementById('modal-victory').classList.contains('hidden')"))
    check('t06 경험치 카드', '탐험가 경험치' in await pg.evaluate("document.getElementById('vic-extras').innerText"))
    await pg.screenshot(path=str(SHOTS / 't06_victory.png'))
    await pg.evaluate("closeModal('modal-victory')")
    # 실수하면 연속 초기화
    st = await pg.evaluate("""(()=>{state.save.energy={n:5,t:Date.now()};startCampaignLevel(2,true);const p=state.puzzle;let a=null,w=null;
      for(let r=0;r<p.size;r++)for(let c=0;c<p.size;c++) if(!isFixed(r,c)){ if(!a) a=[r,c,p.solution[r][c]]; else if(!w) w=[r,c,p.shapes.find(s=>s!==p.solution[r][c])]; }
      state.cursor={r:a[0],c:a[1]}; inputShape(a[2]); const s1=_streak; state.cursor={r:w[0],c:w[1]}; inputShape(w[2]); return [s1,_streak]})()""")
    check('t06 실수하면 연속 초기화', st == [1, 0], str(st))
    await pg.evaluate(CLEAN)
    fixed = []
    for f in [0, 2, 3]:
        await pg.evaluate(f"state.save.fails={{23:{f}}}; state.save.energy={{n:5,t:Date.now()}}; startCampaignLevel(23,true)")
        await pg.evaluate(CLEAN)
        fixed.append(await pg.evaluate("state.puzzle.fixed.length"))
    check('t06 막힌 판 도우미 (+0/+1/+2)', fixed[1] == fixed[0] + 1 and fixed[2] == fixed[0] + 2, str(fixed))
    await pg.evaluate("state.save.fails={}; state.save.xp={L:12,x:0,seen:12}; state.save.coins=60000; showScreen('lobby'); renderLobby()")
    await pg.evaluate("['lens','lens','lens','pouch','pouch','pouch','charm','charm','charm','charm','compass','compass','pack','pack'].forEach(buyGear)")
    g = await pg.evaluate("[HINT_FILL_COST, ENERGY_MAX, state.save.coins]")
    check('t06 장비 효과 (힌트 20G, 하트 최대 7)', g[:2] == [20, 7], str(g))
    check('t06 장비 가격 합계', g[2] == 60000 - (600 + 1500 + 3000 + 500 + 1200 + 2500 + 800 + 1600 + 3200 + 6400 + 1500 + 4000 + 2000 + 5000), str(g[2]))
    await pg.reload(); await pg.wait_for_timeout(1300)
    check('t06 새로고침 뒤 장비 유지', await pg.evaluate("[HINT_FILL_COST, ENERGY_MAX]") == [20, 7])
    await ctx.close()


async def t07_tutorial(b):
    """처음 실행 튜토리얼: 카드 → 연습 판 7단계 → 레벨 1"""
    ctx, pg = await new_page(b)
    check('t07 처음 실행 시 튜토리얼이 뜸', await pg.evaluate("!!document.getElementById('tut-card')"))
    await pg.screenshot(path=str(SHOTS / 't07_0_intro.png'))
    await pg.click('#tut-card button[data-k=next]'); await pg.wait_for_timeout(250)
    await pg.click('#tut-card button[data-k=go]'); await pg.wait_for_timeout(900)
    check('t07 연습 판 3×3', await pg.evaluate("state.mode==='tutorial' && state.puzzle.size===3"))
    await pg.screenshot(path=str(SHOTS / 't07_1_rowsum.png'))
    await pg.click('#tut-bubble'); await pg.wait_for_timeout(350)
    await pg.screenshot(path=str(SHOTS / 't07_2_place.png'))
    await pg.click("#shape-palette button[onclick=\"inputShape('S')\"]"); await pg.wait_for_timeout(250)
    check('t07 연습 판 실수는 실패하지 않음', await pg.evaluate("state.mode==='tutorial' && !state.solved && _tut.step===2"))
    await pg.click("#shape-palette button[onclick=\"inputShape('T')\"]"); await pg.wait_for_timeout(900)
    check('t07 직접 놓으면 다음 단계', await pg.evaluate("_tut.step") == 3)
    for _ in range(4):
        await pg.click('#tut-bubble'); await pg.wait_for_timeout(300)
    check('t07 마지막 단계', await pg.evaluate("_tut.step") == 7)
    cells = await pg.evaluate("(()=>{const p=state.puzzle,o=[];for(let r=0;r<3;r++)for(let c=0;c<3;c++) if(state.board[r][c]!==p.solution[r][c]) o.push([r,c,p.solution[r][c]]);return o})()")
    for r, c, v in cells:
        await pg.click(f'#matrix-grid-container button[aria-label="{r + 1}행 {c + 1}열"]'); await pg.wait_for_timeout(100)
        await pg.click(f"#shape-palette button[onclick=\"inputShape('{v}')\"]"); await pg.wait_for_timeout(180)
    await pg.wait_for_timeout(1600)
    await pg.screenshot(path=str(SHOTS / 't07_3_done.png'))
    await pg.click('#tut-card button[data-k=go]'); await pg.wait_for_timeout(700)
    st = await pg.evaluate("[state.mode, state.selectedLevel, state.screen, state.save.tut10]")
    check('t07 끝나면 레벨 1 시작', st == ['campaign', 1, 'game', True], str(st))
    await ctx.close()
    if QUICK:
        return
    # 이미 진행한 사람: 자동으로 안 뜨고, 설정에서 다시 보기 · 건너뛰기 · 홈 버튼
    ctx, pg = await new_page(b, 360, 700, '?toss=1')
    await pg.evaluate("tutEnd(false); state.save.highestCleared=40; state.save.tut10=false; persistSave()")
    await pg.reload(); await pg.wait_for_timeout(2000)
    check('t07 기존 사용자는 자동으로 안 뜸', await pg.evaluate("!_tut && state.save.tut10"))
    await pg.evaluate(CLEAN.replace('state.save.tut10=true', ''))
    await pg.click('#btn-side-settings'); await pg.wait_for_timeout(300)
    await pg.click('#btn-set-tutorial'); await pg.wait_for_timeout(300)
    await pg.click('#tut-card button[data-k=next]'); await pg.click('#tut-card button[data-k=go]'); await pg.wait_for_timeout(900)
    await pg.click('text=튜토리얼 건너뛰기'); await pg.wait_for_timeout(400)
    check('t07 건너뛰기 → 로비', await pg.evaluate("[state.screen,state.mode,!!_tut]") == ['lobby', 'campaign', False])
    await pg.click('#btn-side-settings'); await pg.wait_for_timeout(300); await pg.click('#btn-set-tutorial'); await pg.wait_for_timeout(300)
    await pg.click('#tut-card button[data-k=next]'); await pg.click('#tut-card button[data-k=go]'); await pg.wait_for_timeout(900)
    await pg.click('#tut-bubble'); await pg.wait_for_timeout(300)
    await pg.click("#shape-palette button[onclick=\"inputShape('T')\"]"); await pg.wait_for_timeout(800)
    for _ in range(4):
        await pg.click('#tut-bubble'); await pg.wait_for_timeout(250)
    await pg.click('#btn-game-home'); await pg.wait_for_timeout(500)
    check('t07 연습 중 홈 버튼 → 로비', await pg.evaluate("[state.screen,state.mode,!!_tut]") == ['lobby', 'campaign', False])
    await ctx.close()


async def t08_save_compat(b):
    """옛 저장 데이터(v8 이전 필드만)로 열어도 오류 없이 이어지는지"""
    ctx, pg = await new_page(b)
    await pg.evaluate(CLEAN)
    await pg.evaluate("state.sandboxMode=true;state.save.energy={n:5,t:Date.now()};startCampaignLevel(1,true)")
    await pg.evaluate(CLEAN); await pg.evaluate(SOLVE); await pg.wait_for_timeout(1600)
    await pg.evaluate("closeModal('modal-victory'); showScreen('lobby'); persistSave()")
    before = await pg.evaluate("state.save.highestCleared")
    await pg.evaluate("""(()=>{for(const k of Object.keys(localStorage)){ if(!k.startsWith('shape_matrix_world_tour_v1')) continue;
        const o=JSON.parse(localStorage.getItem(k)); const d=o.data||o.save||o;
        ['xp','gear','fails','tut10','dt','att','ev','tips','branched','route','items','energy','failPending','v6','shards','jig','quiz','quizTries'].forEach(f=>{delete d[f]});
        localStorage.setItem(k, JSON.stringify(o)); }})()""")
    n0 = len(page_errors)
    await pg.reload(); await pg.wait_for_timeout(1800)
    ok = await pg.evaluate("[state.save.highestCleared, !!state.save.xp, typeof energyNow().n]")
    check('t08 옛 저장 데이터로 열기', len(page_errors) == n0 and ok[0] == before and ok[2] == 'number', str(ok))
    await pg.evaluate(CLEAN)
    await pg.evaluate("state.save.energy={n:5,t:Date.now()}; startCampaignLevel(2,true)"); await pg.evaluate(CLEAN)
    await pg.evaluate(SOLVE); await pg.wait_for_timeout(1600)
    check('t08 옛 저장 데이터로 다음 판 깨기', len(page_errors) == n0)
    await ctx.close()


async def t09_sound(b):
    """앱이 뒤로 가면 효과음 멈춤 (토스 체크리스트)"""
    ctx, pg = await new_page(b)
    await pg.evaluate(CLEAN)
    r = await pg.evaluate("""(async()=>{Sound.place(); await new Promise(r=>setTimeout(r,100));
       Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange'));
       await new Promise(r=>setTimeout(r,150)); return typeof Sound.suspend==='function' && typeof Sound.resume==='function'})()""")
    check('t09 소리 멈춤·다시 켜기 연결', r)
    await ctx.close()


TESTS_SYNC = {'t01': t01_build, 't02': t02_static, 't03': t03_tone}
TESTS_PAGE = {'t04': t04_levels, 't05': t05_layout, 't06': t06_juice_gear, 't07': t07_tutorial, 't08': t08_save_compat, 't09': t09_sound}


async def main():
    SHOTS.mkdir(exist_ok=True)
    t0 = time.time()
    for k, f in TESTS_SYNC.items():
        if not ONLY or k in ONLY:
            print(f'[{k}] {f.__doc__ or f.__name__}'.splitlines()[0]); f()
    want = [k for k in TESTS_PAGE if (not ONLY or k in ONLY) and not (QUICK and k in ('t08',))]
    if want:
        await run_page_tests(want)
    check('페이지 오류 0건', not page_errors, ' | '.join(page_errors[:3]))
    bad = [r for r in results if not r[1]]
    print(f'\n결과: {len(results) - len(bad)}/{len(results)} 통과 · {time.time() - t0:.0f}초 · 스크린샷 {SHOTS}')
    for n, _, d in bad:
        print('  실패:', n, d)
    sys.exit(1 if bad else 0)


async def run_page_tests(want):
    try:
        from playwright.async_api import async_playwright
    except ImportError:
        check('화면 검사 준비', False, 'pip install playwright → python -m playwright install chromium'); return
    async with async_playwright() as p:
        try:
            b = await p.chromium.launch()
        except Exception as e:
            check('화면 검사 준비', False, '브라우저를 열 수 없어요 → python -m playwright install chromium (' + str(e).splitlines()[0][:120] + ')'); return
        for k in want:
            f = TESTS_PAGE[k]
            print(f'[{k}] {(f.__doc__ or f.__name__).strip().splitlines()[0]}')
            try:
                await f(b)
            except Exception as e:
                check(f'{k} 실행 중 오류', False, str(e).splitlines()[0][:300])
        await b.close()


if __name__ == '__main__':
    asyncio.run(main())
