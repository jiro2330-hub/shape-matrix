# -*- coding: utf-8 -*-
"""머릿돌 자동 검사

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


async def new_page(browser, w=375, h=740, query='', v16=False):
    # v16=False: 예전 10,000판 구성으로 공용 코드(합계 퍼즐·카드·관문·그림 맞추기…)를 검사. 새 열 가지 퍼즐은 t17~t19
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True)
    if not v16: await ctx.add_init_script('window.__LEGACY__=1')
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
    rows = await pg.evaluate("""(lvs)=>{state.sandboxMode=true;state.save.cardOff=true;const out=[];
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
        await pg.evaluate("state.save.tut10=true;state.save.cardOff=true;state.save.highestCleared=3;state.save.energy={n:3,t:Date.now()};" + TIPS_SEEN + ";updateHud();renderLobby()")
        await pg.evaluate(CLEAN); await pg.wait_for_timeout(300)
        for screen in ['lobby', 'map', 'play', 'museum', 'me', 'game']:
            if screen == 'game':
                await pg.evaluate("startCampaignLevel(23,true)"); await pg.wait_for_timeout(500); await pg.evaluate(CLEAN)
            if screen in ('map', 'play', 'museum', 'me'):
                await pg.evaluate(f"setTab('{screen}')"); await pg.wait_for_timeout(500)
                check(f't05 {w}px {screen}: 그 탭이 맞음', await pg.evaluate(f"state.screen==='lobby'&&curTab()==='{screen}'"))
            else:
                check(f't05 {w}px {screen}: 그 화면이 맞음', await pg.evaluate("state.screen") == screen)
            check(f't05 {w}px {screen}: 하단 탭은 퍼즐에서만 숨김', await pg.evaluate("document.getElementById('tabbar').offsetParent===null&&getComputedStyle(document.getElementById('tabbar')).display==='none'") == (screen == 'game'))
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
        await pg.evaluate(f"state.save.cardOff=true; state.save.fails={{23:{f}}}; state.save.energy={{n:5,t:Date.now()}}; startCampaignLevel(23,true)")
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
    await pg.click('#tabbar [data-go=me]'); await pg.click('#btn-side-settings'); await pg.wait_for_timeout(300)
    await pg.click('#btn-set-tutorial'); await pg.wait_for_timeout(300)
    await pg.click('#tut-card button[data-k=next]'); await pg.click('#tut-card button[data-k=go]'); await pg.wait_for_timeout(900)
    await pg.click('text=튜토리얼 건너뛰기'); await pg.wait_for_timeout(400)
    check('t07 건너뛰기 → 로비', await pg.evaluate("[state.screen,state.mode,!!_tut]") == ['lobby', 'campaign', False])
    await pg.click('#tabbar [data-go=me]'); await pg.click('#btn-side-settings'); await pg.wait_for_timeout(300); await pg.click('#btn-set-tutorial'); await pg.wait_for_timeout(300)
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


async def t10_logic(b):
    """v11: 찍지 않고 풀리는지, 힌트 설명이 늘 맞는지, 새 규칙 순서"""
    lv = list(range(1, 51)) + [57, 82, 111, 212, 293, 399, 573, 827, 1000, 1873, 2922] if QUICK else \
        list(range(1, 121)) + list(range(121, 1001, 17)) + list(range(1001, 10001, 190)) + [10000]
    ctx, pg = await new_page(b)
    rows = await pg.evaluate("""(ls)=>ls.map(l=>{const p=generateUniquePuzzle({...getLevelConfig(l),level:l},hashSeed(`SHAPE_MATRIX_WORLDTOUR_LV_${l}`));
        if(l%3===0&&l>10){p.rules.fog=true;makeLogical(p,l)}  // 안개 카드도 섞어서
        const seen=p.rules.fog?fogStart(p):null;
        const bd=p.solution.map((r,i)=>r.map((x,j)=>p.fixed.some(f=>f[0]===i&&f[1]===j)?x:null));let stuck=0,wrong=0,blind=0;
        while(!bd.every(r=>r.every(Boolean))){const h=explainNext(p,bd,seen);if(!h){stuck=1;break}const [r,c]=h.cell;if(seen&&!seen[r][c])blind=1;if(seen)fogOpen(seen,r,c);if(bd[r][c]||h.shape!==p.solution[r][c]){wrong=1;break}bd[r][c]=h.shape}
        return [l,p.rules.fog?(fogRun(p,l>LG_SIMPLE_MAX)?1:0):logicLeft(p,l>LG_SIMPLE_MAX),stuck,wrong,blind]})""", lv)
    check(f't10 레벨 {len(lv)}개 논리로 끝까지 풀림', not [r for r in rows if r[1]], str([r[0] for r in rows if r[1]][:5]))
    check('t10 힌트 설명만으로 끝까지 풀림', not [r for r in rows if r[2]], str([r[0] for r in rows if r[2]][:5]))
    check('t10 틀린 설명 없음', not [r for r in rows if r[3]], str([r[0] for r in rows if r[3]][:5]))
    check('t10 안개 판: 가려진 칸을 답으로 말하지 않음', not [r for r in rows if r[4]], str([r[0] for r in rows if r[4]][:5]))
    first = await pg.evaluate("""()=>{const f={};for(let l=1;l<=50;l++){const c=getLevelConfig(l);Object.keys(c.rules).forEach(k=>{if(c.rules[k]&&!f[k])f[k]=l});if(c.shapes.includes('P')&&!f.P)f.P=l}return f}""")
    want = {'inequalities': 7, 'noTouch': 14, 'cages': 21, 'diagonals': 27, 'links': 34, 'P': 41, 'blindParity': 46}
    check('t10 새 규칙이 나오는 레벨', all(first.get(k) == v for k, v in want.items()), str(first))
    await ctx.close()


async def t11_hint(b):
    """v11: 힌트 힌트 1번 = 위치 → 이유 → 채우기"""
    ctx, pg = await new_page(b)
    await pg.evaluate(CLEAN)
    await pg.evaluate("state.save.energy={n:5,t:Date.now()};state.save.coins=1000;" + TIPS_SEEN + ";startCampaignLevel(57,true)")
    if await pg.evaluate("!document.getElementById('modal-card').classList.contains('hidden')"):
        await pg.click('#btn-card-none')
    await pg.wait_for_timeout(300); await pg.evaluate(CLEAN)
    await pg.click('#btn-tool-hint'); await pg.wait_for_timeout(150)
    a = await pg.evaluate("[state.hintsUsed, document.getElementById('hint-fill-label').textContent, document.getElementById('game-hint-text').textContent]")
    check('t11 위치를 보면 힌트 1번 씀', a[0] == 1 and '무료' in a[1] and '그래서' not in a[2], str(a))
    await pg.screenshot(path=str(SHOTS / 't11_1_spot.png'))
    await pg.click('#btn-game-hint-fill'); await pg.wait_for_timeout(150)
    a = await pg.evaluate("[state.hintsUsed, state.save.coins, document.getElementById('game-hint-text').textContent, document.querySelectorAll('.v11-why').length]")
    check('t11 이유 보기는 더 쓰지 않고 이유를 말함', a[0] == 1 and a[1] == 1000 and '그래서' in a[2] and a[3] > 0, str(a))
    await pg.screenshot(path=str(SHOTS / 't11_2_why.png'))
    await pg.evaluate('clearHintBanner()'); await pg.click('#btn-tool-hint')
    check('t11 같은 칸을 다시 봐도 더 쓰지 않음', await pg.evaluate("[state.hintsUsed,state.hintOpen]") == [1, True])
    n = await pg.evaluate("state.board.flat().filter(Boolean).length")
    await pg.click('#btn-game-hint-fill'); await pg.wait_for_timeout(150)
    a = await pg.evaluate("[state.hintsUsed, state.board.flat().filter(Boolean).length]")
    check('t11 채우기는 더 쓰지 않음', a == [1, n + 1], str(a))
    for _ in range(2):
        await pg.click('#btn-tool-hint'); await pg.click('#btn-game-hint-fill'); await pg.click('#btn-game-hint-fill')
    a = await pg.evaluate("[state.hintsUsed, state.save.coins]")
    await pg.click('#btn-tool-hint'); await pg.wait_for_timeout(100)
    check('t11 두 번째부터 50G, 3번 뒤에는 막힘', a == [3, 900] and await pg.evaluate("!state.activeHintCell"), str(a))
    await ctx.close()


async def t12_cards(b):
    """v11: 모험 카드 고르기·조건·보상"""
    ctx, pg = await new_page(b, 360, 700)
    await pg.evaluate(CLEAN)
    await pg.evaluate(TIPS_SEEN + ";state.save.highestCleared=62;state.selectedLevel=63;state.save.energy={n:3,t:Date.now()};showScreen('lobby');renderLobby()")
    await pg.click('#btn-lobby-play'); await pg.wait_for_timeout(300)
    check('t12 로비에서 시작하면 카드 3장', await pg.evaluate("document.querySelectorAll('#modal-card:not(.hidden) [data-card]').length") == 3)
    await pg.screenshot(path=str(SHOTS / 't12_1_pick.png'))
    await pg.click('#modal-card [data-card]'); await pg.wait_for_timeout(500)
    check('t12 고르면 그 레벨이 시작됨', await pg.evaluate("[state.screen,state.selectedLevel,!!curCard()]") == ['game', 63, True])
    await pg.screenshot(path=str(SHOTS / 't12_2_game.png'))
    await pg.reload(); await pg.wait_for_timeout(1500); await pg.evaluate(CLEAN)
    await pg.click('#btn-lobby-play'); await pg.wait_for_timeout(400)
    check('t12 이어서 하면 카드가 유지되고 다시 묻지 않음', await pg.evaluate("[state.screen,!!curCard(),document.getElementById('modal-card').classList.contains('hidden')]") == ['game', True, True])
    go = """(k)=>{_tipQueue.length=0;document.querySelectorAll('.overlay').forEach(o=>o.classList.add('hidden'));state.save.items={};state.save.fails={};state.save.energy={n:3,t:Date.now()};
        _cardPick={lv:63,card:k};startCampaignLevel(63,true);}"""
    win = "(()=>{const x0=state.save.xp.L*1e5+state.save.xp.x;" + SOLVE + ";const t=document.getElementById('vic-extras').innerText;return {t,hg:(state.save.items||{}).hourglass||0,hearts:energyNow().n,stars:state.lastClear.stars}})()"
    got = {}
    for k in ['glass', 'silent', 'swift', 'veil', 'scout', 'guard', 'wise', 'flow', 'clean']:
        base = await pg.evaluate("(()=>{const p=generateUniquePuzzle({...getLevelConfig(63),level:63},hashSeed('SHAPE_MATRIX_WORLDTOUR_LV_63'));return p.fixed.length})()")
        await pg.evaluate(go, k)
        got[k] = await pg.evaluate("[missMax(),hintMax(),attackLimit()>0,state.puzzle.rules.fog,state.puzzle.fixed.length]") + [base]
        if k == 'guard':
            wrong = "(()=>{const p=state.puzzle;for(let r=0;r<p.size;r++)for(let c=0;c<p.size;c++)if(!state.board[r][c]){state.cursor={r,c};inputShape(p.shapes.find(s=>s!==p.solution[r][c]));return state.mistakes}})()"
            check('t12 수호 부적은 첫 실수만 막음', [await pg.evaluate(wrong), await pg.evaluate(wrong)] == [0, 1])
        if k == 'flow':
            await pg.evaluate("(()=>{const p=state.puzzle;let n=flowGoal(p);for(let r=0;r<p.size&&n;r++)for(let c=0;c<p.size&&n;c++)if(!state.board[r][c]){state.cursor={r,c};inputShape(p.solution[r][c]);n--}})()")
        got[k + '_win'] = await pg.evaluate(win)
        await pg.wait_for_timeout(1700)
        if k == 'silent':
            await pg.evaluate("_tipQueue.length=0;document.getElementById('modal-tip').classList.add('hidden')"); await pg.screenshot(path=str(SHOTS / 't12_3_win.png'))
    check('t12 외줄 타기: 실수 1번', got['glass'][0] == 1)
    check('t12 침묵의 길: 힌트 0번, 모래시계', got['silent'][1] == 0 and got['silent_win']['hg'] >= 1, str(got['silent_win']))
    check('t12 모래바람: 제한 시간, 하트 1개', got['swift'][2] and got['swift_win']['hearts'] == 4, str(got['swift_win']))
    check('t12 안개 길: 안개, 경험치', got['veil'][3] and '경험치 +' in got['veil_win']['t'])
    check('t12 척후: 처음 유물 +2, 별 2개까지', got['scout'][4] == got['scout'][5] + 2 and got['scout_win']['stars'] <= 2, str(got['scout']))
    check('t12 현자의 눈: 힌트 5번', got['wise'][1] == 5)
    check('t12 연속 정답: 모래시계', got['flow_win']['hg'] >= 1, str(got['flow_win']))
    check('t12 완벽한 발굴: 경험치', '모험 카드 · 완벽한 발굴' in got['clean_win']['t'] and '경험치 +' in got['clean_win']['t'])
    await pg.evaluate(CLEAN)
    # 외줄 타기로 실패 → 처음부터 다시: 카드가 그대로, 하트는 1개만 줄어듦
    await pg.evaluate(go, 'glass')
    await pg.evaluate("(()=>{const p=state.puzzle;for(let r=0;r<p.size;r++)for(let c=0;c<p.size;c++)if(!state.board[r][c]){state.cursor={r,c};inputShape(p.shapes.find(s=>s!==p.solution[r][c]));return}})()")
    await pg.wait_for_timeout(200)
    check('t12 외줄 타기 실수 1번에 실패', await pg.evaluate("!document.getElementById('modal-gameover').classList.contains('hidden')"))
    await pg.click('#btn-go-retry'); await pg.wait_for_timeout(300)
    check('t12 다시 하면 같은 카드, 하트 1개 줄어듦', await pg.evaluate("[curCard(),energyNow().n,state.mistakes]") == ['glass', 2, 0])
    # 실패 → 로비 → 다시 시작: 놓던 판이 남지 않음
    bad = "(()=>{const p=state.puzzle;for(let r=0;r<p.size;r++)for(let c=0;c<p.size;c++)if(!state.board[r][c]){state.cursor={r,c};inputShape(p.shapes.find(s=>s!==p.solution[r][c]));return}})()"
    await pg.evaluate(bad); await pg.wait_for_timeout(200); await pg.click('#btn-go-home'); await pg.wait_for_timeout(200)
    check('t12 실패하고 나가면 이어하기로 남지 않음', await pg.evaluate("!loadSession()"))
    # 골드로 이어서 한 판은 나갔다 와도 카드 보상·별 3개 없음
    await pg.evaluate(go, 'glass'); await pg.evaluate("state.save.coins=5000"); await pg.evaluate(bad); await pg.wait_for_timeout(200)
    await pg.click('#btn-go-continue'); await pg.wait_for_timeout(200)
    await pg.evaluate("showScreen('lobby');startCampaignLevel(63)")
    r = await pg.evaluate(win); await pg.wait_for_timeout(1700)
    check('t12 이어서 한 판은 나갔다 와도 보상 없음', '카드 보상이 없어요' in r['t'] and r['stars'] < 3, str(r))
    await pg.evaluate(go, 'swift')
    lim = await pg.evaluate("attackLimit()")
    await pg.evaluate("state.attackBonus=60;state.timerSec=50;state.mistakes=1;state.hintsUsed=2;showScreen('lobby');startCampaignLevel(63)")
    check('t12 늘린 시간이 나갔다 와도 유지', await pg.evaluate("attackLimit()") == lim + 60)
    await pg.evaluate(CLEAN); await pg.click('#btn-tool-more'); await pg.click('#btn-tool-reset'); await pg.wait_for_timeout(100)
    a = await pg.evaluate("[state.timerSec>=50,state.mistakes,state.hintsUsed,attackLimit()]")
    check('t12 카드 판은 초기화해도 시간·실수·힌트 유지', a == [True, 1, 2, lim + 60], str(a))
    await pg.evaluate("clearSession();_tipQueue.length=0;state.puzzle=null;showScreen('lobby');delete state.save.clearedLevels[63];state.save.cardOff=true;state.selectedLevel=63;startCampaignLevel(63,true)")
    check('t12 깬 판에서는 카드가 안 나옴', await pg.evaluate("(()=>{const a=cardLevel(63);state.save.clearedLevels[63]={stars:1,bestTime:9};const b=cardLevel(63);delete state.save.clearedLevels[63];return [a,b]})()") == [True, False])
    check('t12 설정에서 끄면 묻지 않음', await pg.evaluate("[state.screen,curCard(),document.getElementById('modal-card').classList.contains('hidden')]") == ['game', None, True])
    await ctx.close()


async def t13_tabs_dig(b):
    """v12: 탭·홈·모래 발굴·퀴즈·앱을 닫았다 열어도 이어지는 여정"""
    ctx, pg = await new_page(b, 390, 844)
    await pg.evaluate(CLEAN); await pg.evaluate(TIPS_SEEN + ";state.save.cardOff=true;state.sandboxMode=false")
    vis = "document.getElementById('%s').offsetParent!==null"
    for t in ['map', 'play', 'museum', 'me', 'home']:
        await pg.click(f'#tabbar [data-go={t}]'); await pg.wait_for_timeout(150)
        check(f't13 탭 {t}', await pg.evaluate(vis % f'tab-{t}') and await pg.evaluate("document.querySelectorAll('.tab-panel:not(.hidden)').length") == 1)
    small = await pg.evaluate("""()=>{const o=[];for(const t of TABS){setTab(t);for(const b of document.querySelectorAll('#tab-'+t+' button, #tabbar button')){const r=b.getBoundingClientRect();if(r.width&&(r.width<44||r.height<43.5))o.push(t+':'+(b.id||b.className))}}setTab('home');return [...new Set(o)]}""")
    check('t13 누르는 곳은 44px 이상', not small, str(small[:5]))
    play = "(async()=>{state.save.energy={n:5,t:Date.now()};startCampaignLevel(%d,true);_tipQueue.length=0;" + SOLVE + ";await new Promise(r=>setTimeout(r,1500));_tipQueue.length=0;document.getElementById('modal-tip').classList.add('hidden')})()"
    # 모래 발굴은 놀이 탭에서만 (v13)
    await pg.click('#tabbar [data-go=play]'); await pg.click('#btn-play-dig'); await pg.wait_for_timeout(300)
    x0 = await pg.evaluate("state.save.xp.L*1000+state.save.xp.x"); coins = await pg.evaluate("state.save.coins")
    await pg.evaluate("_dig.t=[[8,'T'],[26,'S'],[45,'H']];0")
    await pg.click('#dig-cells [data-i="24"]')
    check('t13 숫자는 가장 가까운 유물까지의 칸 수', await pg.inner_text('#dig-cells [data-i="24"]') == '2')
    await pg.click('#dig-cells [data-i="8"]')
    check('t13 찾은 유물은 거리에서 빠짐', [await pg.evaluate("digFound()"), await pg.evaluate("_dig.left")] == [1, 5])
    await pg.click('#dig-cells [data-i="26"]')
    check('t13 남은 유물 기준으로 숫자가 바뀜', await pg.inner_text('#dig-cells [data-i="24"]') == '3')
    await pg.click('#dig-cells [data-i="45"]'); await pg.wait_for_timeout(200)
    await pg.screenshot(path=str(SHOTS / 't13_2_dig.png'))
    a = await pg.evaluate("[_dig.over, state.save.dig.w, state.save.dig.best, state.save.xp.L*1000+state.save.xp.x]")
    check('t13 다 찾으면 기록만 남음', a == [True, 1, 3, x0], str([a, x0]))
    r = await pg.evaluate("""()=>{let bad=0,win=0;for(let g=0;g<300;g++){openDig(0);const x=state.save.xp.x;let n=0;while(!_dig.over){const c=[...Array(49).keys()].filter(i=>!_dig.open[i]);digTap(c[Math.floor(Math.random()*c.length)]);n++}
        if(n>7||_dig.left<0||new Set(_dig.t.map(t=>t[0])).size!==3||state.save.xp.x!==x)bad++;if(digFound()===3)win++}return [bad,win]}""")
    check('t13 발굴 300판: 규칙 안 깨짐, 운만으로는 어려움', r[0] == 0 and r[1] < 120, str(r))
    check('t13 놀이 탭 발굴은 골드·하트를 바꾸지 않음', await pg.evaluate("[state.save.coins, energyNow().n]") == [coins, 5])
    await pg.click('#btn-dig-done'); await pg.wait_for_timeout(200)
    check('t13 장소 3곳 전에는 퀴즈가 잠김', '(0/3)' in await pg.inner_text('#play-quiz-sub'))
    # 장소의 마지막 판 → 앱을 닫았다가 다시 열기
    for lv in (1, 2, 3, 4, 5):
        await pg.evaluate(play % lv)
    await pg.evaluate("delete state.save.pend.s;delete state.save.pend.u;persistSave()")   # 관문·대결은 t14에서
    check('t13 장소를 끝내면 퀴즈·여정이 저장됨', await pg.evaluate("[state.save.pend.q, state.save.pend.j]") == [1, [1, 2]])
    await pg.reload(); await pg.wait_for_timeout(1200)
    check('t13 다시 열면 퀴즈부터 이어짐', await pg.evaluate("!document.getElementById('modal-quiz').classList.contains('hidden')"))
    check('t13 새 장소 이름·그림이 뒤에 비치지 않음', await pg.evaluate("[document.getElementById('lobby-center-zone-name').textContent, document.getElementById('poster-img').src.includes('gobekli')]") == ['괴베클리 테페', True])
    check('t13 퀴즈 제목에 답이 없음', await pg.inner_text('#quiz-title') == '탐험 퀴즈')
    await pg.click('#quiz-opts button'); await pg.wait_for_timeout(100)
    g = await pg.evaluate("state.save.coins")
    await pg.reload(); await pg.wait_for_timeout(1200)
    check('t13 답하고 껐다 켜도 퀴즈 보상을 다시 받지 못함', await pg.evaluate("[state.save.coins, !!state.save.pend.q, document.getElementById('modal-quiz').classList.contains('hidden')]") == [g, False, True])
    check('t13 퀴즈 다음은 여정', await pg.evaluate("!document.getElementById('modal-journey').classList.contains('hidden') && !state.save.pend.q && !!state.save.pend.j"))
    await pg.reload(); await pg.wait_for_timeout(1200)
    check('t13 여정 도중 닫아도 여정부터', await pg.evaluate("!document.getElementById('modal-journey').classList.contains('hidden')"))
    # 도전장 링크로 들어온 경우처럼 여정을 못 본 채 홈에 있어도 새 장소가 새지 않고, 시작하면 여정부터
    await pg.evaluate(CLEAN + ";journeyState=null;document.getElementById('modal-journey').classList.add('hidden');showScreen('lobby')")
    leak = await pg.evaluate("(()=>{const o=[];for(const t of TABS){setTab(t);if(document.getElementById('tab-'+t).innerText.includes('차탈회위크'))o.push(t)}if(globePins().some(p=>p.era===2))o.push('pin');setTab('home');return o})()")
    check('t13 떠나기 전에는 새 장소가 어느 탭에도 없음', not leak, str(leak))
    await pg.click('#btn-lobby-play'); await pg.wait_for_timeout(500)
    check('t13 시작하면 여정부터', await pg.evaluate("!document.getElementById('modal-journey').classList.contains('hidden')"))
    await pg.evaluate("journeyState.finish()"); await pg.click('#btn-journey-go'); await pg.wait_for_timeout(600)
    await pg.click('#btn-jig-skip'); await pg.wait_for_timeout(1300); await pg.click('#btn-jig-go'); await pg.wait_for_timeout(600)
    check('t13 끝나면 새 장소 첫 판', await pg.evaluate("[state.screen, state.selectedLevel, !!state.save.pend.j]") == ['game', 6, False])
    await pg.evaluate("showScreen('lobby');setTab('play')")
    await pg.click('#btn-play-jig'); await pg.wait_for_timeout(200)
    check('t13 그림 고르기 2곳', await pg.evaluate("document.querySelectorAll('#pick-list button').length") == 2)
    await pg.evaluate("closeModal('modal-pick')")
    await pg.evaluate("for(let l=6;l<=18;l++)state.save.clearedLevels[l]={stars:2,bestTime:50};renderTab()")
    c0 = await pg.evaluate("[state.save.coins, JSON.stringify(state.save.quiz)]")
    await pg.click('#btn-play-quiz'); await pg.wait_for_timeout(200)
    await pg.screenshot(path=str(SHOTS / 't13_3_quiz.png'))
    for _ in range(5):
        await pg.click('#quiz-opts button'); await pg.click('#btn-quiz-next'); await pg.wait_for_timeout(80)
    check('t13 놀이 퀴즈 5문제 뒤 닫힘, 보상 없음', await pg.evaluate("document.getElementById('modal-quiz').classList.contains('hidden')") and await pg.evaluate("[state.save.coins, JSON.stringify(state.save.quiz)]") == c0)
    miss = await pg.evaluate("""async()=>{const o=[];for(let e=1;e<=200;e++){const m=getEraMeta(eraStart(e));const u=posterOf(m);if(!u)continue;await new Promise(r=>{const i=new Image();i.onload=()=>r();i.onerror=()=>{o.push(m.key);r()};i.src=u})}return o}""")
    check('t13 포스터 그림이 모두 있음', not miss, str(miss[:5]))
    files = {f.stem for f in (ROOT / 'assets' / 'wonders2').glob('*.webp')}
    shown = set(await pg.evaluate("CHAPTERS.filter(c=>c.art).map(c=>c.key)"))
    pics = {f for f in files if not f.endswith(('_hero', '_poster'))}
    check('t13 그림 파일과 게임에 나오는 그림이 같음', shown == pics and all(k + '_hero' in files and k + '_poster' in files for k in pics), f'{len(shown)}/{len(pics)} {sorted(shown ^ pics)[:5]}')
    hold = json.load(open(ROOT / 'tools' / 'content' / 'art_hold.json', encoding='utf-8'))
    a = await pg.evaluate("(h)=>[CHAPTERS.filter(c=>h.includes(c.key)&&c.art).length, CHAPTERS.filter(c=>c.art&&!STORIES[c.key]).length]", hold)
    check('t13 권리 확인 전인 건물 그림은 빠져 있고, 그림 있는 곳은 이야기도 있음', a == [0, 0] and not [k for k in hold if (ROOT / 'assets' / 'wonders2' / f'{k}.webp').exists()], str(a))
    await ctx.close()
    # 아주 작은 화면
    ctx, pg = await new_page(b, 320, 568, '?toss=1')
    await pg.evaluate(CLEAN); await pg.evaluate("state.save.energy={n:3,t:Date.now()};state.save.coins=123456;showScreen('lobby')"); await pg.wait_for_timeout(300)
    a = await pg.evaluate("[document.getElementById('btn-gold-pill').getBoundingClientRect().right<=innerWidth-100, document.getElementById('btn-profile-pill').scrollHeight<=46, document.querySelector('.poster-body').getBoundingClientRect().top>60, document.documentElement.scrollWidth<=innerWidth]")
    await pg.screenshot(path=str(SHOTS / 't13_4_320.png'))
    check('t13 320px 홈', all(a), str(a))
    await ctx.close()


async def t14_gates(b):
    """v13: 관문 · 도굴단과의 대결 · 놀이의 네 게임"""
    ctx, pg = await new_page(b, 390, 844)
    await pg.evaluate(CLEAN); await pg.evaluate(TIPS_SEEN + ";state.save.cardOff=true;state.sandboxMode=false")
    a = await pg.evaluate("(()=>{const o=[];for(let e=1;e<=200;e++){const L=eraLen(e),g=gatePoints(L);if(!g.length||g.some(p=>p>=L)||g[g.length-1]>L-2)o.push(e)}return o})()")
    check('t14 관문은 장소마다 있고 마지막 판 바로 앞에는 없음', not a, str(a[:5]))
    play = "(async()=>{state.save.energy={n:5,t:Date.now()};startCampaignLevel(%d,true);_tipQueue.length=0;" + SOLVE + ";await new Promise(r=>setTimeout(r,1500));_tipQueue.length=0;document.getElementById('modal-tip').classList.add('hidden')})()"
    for lv in (1, 2, 3):
        await pg.evaluate(play % lv)
    check('t14 레벨 3 뒤에 관문', await pg.evaluate("[state.save.pend.s, document.getElementById('btn-vic-next').textContent]") == [[1, 'stone', 'land'], '관문으로 가기'])
    await pg.click('#btn-vic-home'); await pg.wait_for_timeout(300)
    check('t14 홈으로 가면 관문이 남아 있음', '관문이 기다리고' in await pg.inner_text('#hm-line'))
    await pg.click('#hm-line'); await pg.wait_for_timeout(900)
    await pg.screenshot(path=str(SHOTS / 't14_1_gate.png'))
    seen = await pg.evaluate("[...document.querySelectorAll('#sub-sheet canvas')].map(c=>{const d=document.createElement('canvas');d.width=d.height=8;d.getContext('2d').drawImage(c,0,0,8,8);try{const p=d.getContext('2d').getImageData(0,0,8,8).data;let s=0;for(let i=0;i<p.length;i+=4)s+=p[i]!==p[0]?1:0;return s}catch(e){return 99}})")
    check('t14 관문 미리 보기 그림이 나옴', len(seen) == 2 and all(s > 5 for s in seen), str(seen))
    check('t14 유물 그림 7개를 모두 읽음', await pg.evaluate("SubPlay.loadRelics().then(o=>Object.values(o).filter(v=>{const p=v.getContext('2d').getImageData(0,0,v.width,v.height).data;let n=0;for(let i=3;i<p.length;i+=4)if(p[i])n++;return n>200}).length)") == 7)
    g0 = await pg.evaluate("state.save.coins"); h0 = await pg.evaluate("energyNow().n")
    await pg.click('#sub-sheet [data-a="stone"]'); await pg.wait_for_timeout(700)
    await pg.screenshot(path=str(SHOTS / 't14_2_stone.png'))
    r = await pg.evaluate("(async()=>{for(let i=0;i<900&&!SubPlay.run().over;i++){SubPlay.run().G._.auto();for(let k=0;k<12;k++)SubPlay.advance(.03);await new Promise(r=>setTimeout(r,8))}await new Promise(r=>setTimeout(r,1300));return SubPlay.run().over})()")
    await pg.wait_for_timeout(300)
    await pg.screenshot(path=str(SHOTS / 't14_3_end.png'))
    s = await pg.evaluate("[!!state.save.pend.s, state.save.sub.st[1]||0, state.save.coins, energyNow().n]")
    check('t14 관문을 깨면 별·골드, 하트는 그대로', r and not s[0] and s[1] >= 1 and s[2] >= g0 + 60 and s[3] == h0, str(s))
    await pg.click('#sub-sheet [data-a="x"]'); await pg.wait_for_timeout(300)
    check('t14 관문을 닫으면 홈', await pg.evaluate("[document.getElementById('modal-sub').classList.contains('hidden'), state.screen]") == [True, 'lobby'])
    for lv in (4, 5):
        await pg.evaluate(play % lv)
    check('t14 장소를 끝내면 대결', await pg.evaluate("[state.save.pend.u[0], state.save.pend.j, document.getElementById('btn-vic-next').textContent]") == [1, [1, 2], '도굴단과 대결하기'])
    await pg.reload(); await pg.wait_for_timeout(1300)
    check('t14 껐다 켜도 대결부터', '도굴단' in await pg.inner_text('#sub-sheet h2') and await pg.evaluate("document.getElementById('modal-quiz').classList.contains('hidden')"))
    await pg.screenshot(path=str(SHOTS / 't14_4_duel.png'))
    k = await pg.evaluate("SubPlay.run().keys[0]")
    await pg.click(f'#sub-sheet [data-a="{k}"]'); await pg.wait_for_timeout(700)
    check('t14 모은 별만큼 도굴단이 늦게 출발', await pg.evaluate("SubPlay.run().rv < 0") and '출발 전' in await pg.inner_text('#sub-rival-t'))
    await pg.evaluate("SubPlay.run().rv=0.5"); await pg.wait_for_timeout(200)
    await pg.screenshot(path=str(SHOTS / 't14_5_race.png'))
    await pg.evaluate("SubPlay.run().rv=1.01"); await pg.wait_for_timeout(300)
    check('t14 도굴단이 먼저 차면 짐, 대결은 남아 있음', '도굴단이 먼저' in await pg.inner_text('#sub-sheet h2') and await pg.evaluate("!!state.save.pend.u"))
    await pg.click('#sub-sheet [data-a="r"]'); await pg.wait_for_timeout(500)
    c0 = await pg.evaluate("state.save.coins")
    await pg.evaluate("SubPlay.run().A.end(true,3,'시험')"); await pg.wait_for_timeout(200)
    await pg.evaluate("SubPlay.run()&&SubPlay.run().A.end(true,3,'시험')")
    check('t14 이기면 골드 300, 두 번 받지 못함', await pg.evaluate("[state.save.coins, state.save.sub.duel[1], !!state.save.pend.u]") == [c0 + 300, 1, False])
    await pg.click('#sub-sheet [data-a="x"]'); await pg.wait_for_timeout(500)
    check('t14 대결 다음은 퀴즈', await pg.evaluate("!document.getElementById('modal-quiz').classList.contains('hidden')"))
    await pg.evaluate("state.save.pend={};document.querySelectorAll('.overlay').forEach(o=>o.classList.add('hidden'));showScreen('lobby');setTab('play')"); await pg.wait_for_timeout(700)
    await pg.screenshot(path=str(SHOTS / 't14_6_play.png'))
    c0 = await pg.evaluate("[state.save.coins, state.save.xp.x, energyNow().n]")
    for k in ('land', 'stone', 'wall', 'drill'):
        await pg.click(f'#sub-grid [data-k={k}]'); await pg.wait_for_timeout(200)
        await pg.click('#sub-sheet [data-a="s1"]'); await pg.wait_for_timeout(900)
        await pg.screenshot(path=str(SHOTS / f't14_7_{k}.png'))
        ok = await pg.evaluate("[!!SubPlay.run().G, !SubPlay.run().paused]")
        await pg.evaluate("SubPlay.run().A.end(true,2,'시험')"); await pg.wait_for_timeout(100)
        await pg.click('#sub-sheet [data-a="x"]'); await pg.wait_for_timeout(150)
        check(f't14 놀이 {k}: 시작되고 별 기록', ok == [True, True] and await pg.evaluate(f"state.save.sub.best['{k}1']") == 2)
    check('t14 놀이 탭은 골드·경험치·하트를 바꾸지 않음', await pg.evaluate("[state.save.coins, state.save.xp.x, energyNow().n]") == c0)
    # 드릴 강화
    a = await pg.evaluate("(()=>{state.save.coins=1000;SubPlay.open({mode:'free',e:1,keys:['drill'],stage:0});document.querySelector('[data-up=en]').click();const b=document.querySelector('[data-up=en]');return [state.save.coins,state.save.sub.up.en,b.disabled]})()")
    check('t14 드릴 강화는 골드로, 모자라면 못 삼', a == [600, 1, True], str(a))
    await pg.evaluate("document.querySelector('#sub-sheet [data-a=x]').click()")
    # 나가기 확인 창, 관문 미루기
    await pg.evaluate("state.save.pend={s:[2,'wall','drill']};openGate()"); await pg.click('#sub-sheet [data-a="wall"]'); await pg.wait_for_timeout(600)
    await pg.click('#btn-sub-close'); await pg.wait_for_timeout(100)
    t1 = await pg.inner_text('#sub-sheet h2'); await pg.click('#sub-sheet [data-a="q"]'); await pg.wait_for_timeout(200)
    check('t14 나가면 물어보고 관문은 남겨 둠', t1 == '그만할까요?' and await pg.evaluate("[!!state.save.pend.s, state.screen]") == [True, 'lobby'])
    await pg.evaluate("openGate();document.querySelector('#sub-sheet [data-a=skip]').click()")
    check('t14 건너뛰면 관문이 사라짐', await pg.evaluate("!state.save.pend.s"))
    await ctx.close()
    ctx, pg = await new_page(b, 320, 568, '?toss=1')
    await pg.evaluate(CLEAN); await pg.evaluate("state.save.pend={u:[1,'land','stone'],j:[1,2]};openDuel()"); await pg.wait_for_timeout(600)
    a = await pg.evaluate("(()=>{const s=document.getElementById('sub-sheet');return [s.scrollWidth<=s.clientWidth,s.getBoundingClientRect().top>=0]})()")
    await pg.screenshot(path=str(SHOTS / 't14_8_320.png'))
    await pg.click('#sub-sheet [data-a="land"]'); await pg.wait_for_timeout(700)
    a += await pg.evaluate("[document.getElementById('sub-lives').getBoundingClientRect().right<=innerWidth-100, document.getElementById('sub-area').clientHeight>380, document.documentElement.scrollWidth<=innerWidth]")
    await pg.screenshot(path=str(SHOTS / 't14_9_320.png'))
    check('t14 320px 토스 화면', all(a), str(a))
    await ctx.close()


async def t15_theme(b):
    """v14: 장소마다 바뀌는 색 · 퍼즐 화면"""
    ctx, pg = await new_page(b, 390, 844)
    await pg.evaluate(CLEAN); await pg.evaluate(TIPS_SEEN + ";state.save.cardOff=true;state.sandboxMode=true")
    a = await pg.evaluate("""(()=>{const L=x=>{const v=[1,3,5].map(i=>parseInt(x.substr(i,2),16)/255).map(c=>c<=.03928?c/12.92:((c+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]};
      const R=(a,b)=>{const p=L(a),q=L(b);return (Math.max(p,q)+.05)/(Math.min(p,q)+.05)};
      const need=[['text','deep'],['soft','deep'],['soft','nav'],['light','nav'],['light','deep'],['onLight','light'],['ink','bg'],['ink','fixed'],['muted','bg'],['muted','page'],['muted','card'],['ink2','dock'],['mainOn','main'],['cell','ink']];
      const o=[];let miss=0;CHAPTERS.forEach(c=>{if(!(c.key in PLACE_HUE)){miss++;return}const t=placeTheme(PLACE_HUE[c.key]);need.forEach(([x,y])=>{const r=R(t[x],t[y]);if(r<4.5)o.push([c.key,x,y,r.toFixed(2)])});
        [['#1f6a3a',t.bg],['#a63520',t.bg]].forEach(([x,y])=>{const r=R(x,y);if(r<4.5)o.push([c.key,x,r.toFixed(2)])})});
      const same=CHAPTERS.length-new Set(CHAPTERS.map(c=>c.key)).size;return {o:o.slice(0,6),n:o.length,miss,same}})()""")
    check('t15 200곳 모두 글자 대비 4.5:1 이상', a['n'] == 0 and a['miss'] == 0, str(a))
    a = await pg.evaluate("""(()=>{const g=()=>getComputedStyle(document.documentElement).getPropertyValue('--gbg');state.selectedLevel=1;showScreen('lobby');const x=g();startCampaignLevel(75,true);const y=g(),m=document.querySelector('meta[name=theme-color]').content;
      state.selectedLevel=eraStart(2);state.save.pend={j:[1,2]};showScreen('lobby');const z=g();state.save.pend={};return [x!==y,m===y,z===x]})()""")
    check('t15 색이 장소를 따라 바뀌고, 떠나기 전에는 다음 장소 색이 새지 않음', a == [True, True, True], str(a))
    await pg.evaluate(CLEAN); await pg.evaluate("startCampaignLevel(12,true)"); await pg.wait_for_timeout(300); await pg.evaluate(CLEAN)
    await pg.click('#btn-tool-more'); await pg.wait_for_timeout(300)
    await pg.screenshot(path=str(SHOTS / 't15_1_more.png'))
    v0 = await pg.evaluate("state.showVertexNums"); await pg.click('#btn-tool-vnum')
    a = await pg.evaluate("[state.showVertexNums, document.getElementById('modal-more').classList.contains('hidden')]")
    await pg.evaluate("state.showVertexNums=true;renderGameUI()")
    check('t15 더보기: 유물 숫자 끄기', a == [not v0, True], str(a))
    a = await pg.evaluate("""(()=>{const p=state.puzzle,b=state.board;let q=[];for(let r=0;r<p.size;r++){let s=0;for(let c=0;c<p.size;c++)s+=b[r][c]?SHAPES[b[r][c]].vertices:0;const t=document.querySelector(`[data-rsum="${r}"]`).innerText.replace(/\\s+/g,' ').trim();q.push(p.blindRows.has(r)||t===`${p.rowTargets[r]} ${s===p.rowTargets[r]?'완성':p.rowTargets[r]-s+' 남음'}`)}return q})()""")
    check('t15 합계 옆에 남은 수', all(a), str(a))
    await ctx.close()
    for w, h, q in ((320, 568, ''), (320, 640, '?toss=1'), (360, 640, ''), (390, 844, '?toss=1'), (430, 932, '')):
        ctx, pg = await new_page(b, w, h, q); bad = []
        await pg.evaluate(CLEAN); await pg.evaluate(TIPS_SEEN + ";state.save.cardOff=true;state.sandboxMode=true")
        for lv in (1, 60, 330, 2600, 6000, 9000):
            await pg.evaluate(f"state.save.energy={{n:5,t:Date.now()}};startCampaignLevel({lv},true)"); await pg.wait_for_timeout(150); await pg.evaluate(CLEAN)
            r = await pg.evaluate("""(()=>{const f=document.getElementById('matrix-grid-container').firstElementChild.getBoundingClientRect(),E=document.documentElement;const cut=[...document.querySelectorAll('.sum b,.sum small')].filter(e=>e.scrollWidth>e.parentElement.clientWidth+4).length;
              return [f.left>=6&&f.right<=innerWidth-4,E.scrollWidth<=innerWidth,E.scrollHeight-innerHeight<=12||E.scrollHeight-innerHeight,cut]})()""")
            if r[:3] != [True, True, True] or r[3]: bad.append((lv, r))
        await pg.screenshot(path=str(SHOTS / f't15_2_{w}x{h}.png'))
        check(f't15 {w}x{h}{q}: 판이 화면 안에 들어감', not bad, str(bad))
        await ctx.close()


async def t16_jigsaw(b):
    """v15: 그림 맞추기"""
    XY = "(i)=>{const j=_jigDebug();if(!j||j.fin)return null;const p=j.p[i],h=j.g[p.g];if(h.lock)return null;h.el.style.zIndex=h.z=++j.z;const r=document.getElementById('jig-stage').getBoundingClientRect();return [r.left+h.off[0]+p.x0+p.w/2,r.top+h.off[1]+p.y0+p.h/2,j.F[0]-h.off[0],j.F[1]-h.off[1]]}"
    async def put(pg, lo, hi):
        for i in range(lo, hi):
            a = await pg.evaluate(XY, i)
            if not a: continue
            await pg.mouse.move(a[0], a[1]); await pg.mouse.down(); await pg.mouse.move(a[0] + a[2] + 3, a[1] + a[3] - 3, steps=3); await pg.mouse.up()
    for w, h, q in ((390, 844, '?toss=1'), (320, 568, '')):
        ctx, pg = await new_page(b, w, h, q); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.evaluate(CLEAN); await pg.evaluate(TIPS_SEEN + ";for(let l=1;l<=5;l++)state.save.clearedLevels[l]={stars:3,bestTime:50};state.save.highestCleared=5;state.selectedLevel=6;state.save.pend={j:[1,2]};state.save.jig={};showScreen('lobby');window.G0=getComputedStyle(document.documentElement).getPropertyValue('--gbg');openJigsaw(2,()=>{window.DONE=1},true)")
        await pg.wait_for_timeout(1200)
        a = await pg.evaluate("[document.getElementById('modal-jigsaw').innerText.includes(getEraMeta(6).baseName),getComputedStyle(document.documentElement).getPropertyValue('--gbg')===window.G0,_jigDebug().p.length]")
        check(f't16 {w}: 맞추기 전 이름과 색 숨김, 조각 20개', a == [False, True, 20], str(a))
        n = await pg.evaluate("(()=>{const j=_jigDebug();return j.p.filter(p=>{const o=j.g[p.g].off,x=o[0]+p.x0+p.w/2,y=o[1]+p.y0+p.h/2;return x-p.w*.4<0||x+p.w*.4>j.SW||y+p.h*.4>j.SH}).length})()")
        check(f't16 {w}: 처음에 모든 조각이 화면 안', n == 0, str(n))
        await put(pg, 0, 10); await pg.click('#btn-jig-back')
        a = await pg.evaluate("[state.screen,!!state.save.pend.j,document.getElementById('modal-jigsaw').classList.contains('hidden')]")
        await pg.evaluate("openJigsaw(2,()=>{window.DONE=1},true)"); await pg.wait_for_timeout(700)
        check(f't16 {w}: 나갔다 와도 이어서', a == ['lobby', True, True] and (await pg.inner_text('#jn')) == '10 / 20', str(a))
        c = await pg.evaluate("state.save.coins"); await put(pg, 10, 20); await pg.wait_for_timeout(3200)
        await pg.screenshot(path=str(SHOTS / f't16_{w}_reveal.png'))
        a = await pg.evaluate("[document.querySelector('.jx h2').textContent===getEraMeta(6).baseName,state.save.coins,!state.save.jigNow]")
        check(f't16 {w}: 완성하면 이름 공개, +100G', a == [True, c + 100, True], str(a))
        await pg.click('#btn-jig-go')
        check(f't16 {w}: 다음으로 이어짐', await pg.evaluate("window.DONE===1&&document.getElementById('modal-jigsaw').classList.contains('hidden')"))
        await pg.evaluate("openJigsaw(2)"); await pg.wait_for_timeout(700); await put(pg, 0, 20); await pg.wait_for_timeout(1700)
        check(f't16 {w}: 다시 맞춰도 보상은 한 번', await pg.evaluate("state.save.coins") == c + 100 and not errs, str(errs))
        await pg.click('#btn-jig-go'); await ctx.close()
    ctx, pg = await new_page(b, 390, 844); await pg.evaluate(CLEAN)
    e = await pg.evaluate("(()=>{for(let e=1;e<=200;e++)if(!getEraMeta(eraStart(e)).full){openJigsaw(e,()=>{},true);return e}return 0})()")
    check('t16 그림 없는 장소는 설명판으로', e == 0 or await pg.evaluate("!document.getElementById('modal-plaque').classList.contains('hidden')"), str(e))
    await ctx.close()


OPEN16 = """([lv,q])=>{document.querySelectorAll('.overlay').forEach(o=>o.classList.add('hidden'));const s=state.save;s.tips=s.tips||{};if(q)PLAN.KINDS.forEach(k=>s.tips['pz_'+k]=1);
  Object.keys(TIPS).forEach(k=>s.tips[k]=1);_tipQueue.length=0;s.tut10=true;s.energy={n:5,t:Date.now()};delete s.pend;s.highestCleared=Math.max(s.highestCleared,lv-1);_cardPick={lv,card:null};startCampaignLevel(lv,true)}"""
HINTS16 = """async()=>{let n=0;while(!state.solved&&n<60){n++;state.hintsUsed=0;const t=PZ.hint();if(!t)return -n;PZ.apply();await new Promise(r=>setTimeout(r,2))}return state.solved?n:-99}"""


async def t17_boards(b):
    """v16: 2,000판이 모두 열리고, 힌트만 따라가도 끝까지 풀림. 어느 폭에서도 화면을 넘지 않음"""
    ctx, pg = await new_page(b, v16=True)
    r = await pg.evaluate("""()=>{const bad=[],n={};handleVictory=()=>{};
      const doc=PLAN.KINDS.filter(k=>k!=='sum').map(k=>[k,BOARDS[k].split('\\n').length,PLAN.cnt[k]]).filter(x=>x[1]!==x[2]);
      if(PLAN.total!==MAX_LEVEL||PLAN.start[200]+PLAN.len[200]-1!==MAX_LEVEL)bad.push('판 수');
      state.screen='game';const step=setTimeout;
      for(let lv=1;lv<=MAX_LEVEL;lv++){const k=PLAN.kind[lv];n[k]=(n[k]||0)+1;if(k==='sum')continue;
        try{const p=pzStub(lv,0);state.puzzle=p;state.solved=false;state.hintsUsed=0;state.sessionMeta=null;let win=0,miss=0;
          PZ.open(p,null,{give:0,win:()=>{win=1},miss:()=>{miss++}});
          if(PZ.G().m.win(p.data,PZ.G().st))bad.push(lv+k+' 처음부터 풀림');
          let i=0;while(!win&&i<60){i++;if(!PZ.hint()){bad.push(lv+k+' 힌트 없음');break}PZ.apply()}
          if(!win||miss)bad.push(lv+k+' 못 풂 '+i+' '+miss);}catch(e){bad.push(lv+k+' '+e.message)}
        if(bad.length>8)break}
      return [bad,doc,n]}""")
    check('t17 문제 수가 구성과 같음', not r[1], str(r[1])); check('t17 새 퍼즐 전 판을 힌트로 끝까지 풂', not r[0], str(r[0]))
    r = await pg.evaluate("""()=>{const bad=[],H=PLAN.HARD,sz=lv=>PZ.size(PLAN.kind[lv],PZ.read(PLAN.kind[lv],boardText(PLAN.kind[lv],PLAN.idx[lv]))),avg=(a,b)=>{let s=0,n=0;for(let lv=a;lv<=b;lv++)if(PLAN.kind[lv]!=='sum'){s+=sz(lv);n++}return s/n};
      for(let lv=1;lv<=MAX_LEVEL;lv++){const e=eraOfLevel(lv),k=PLAN.kind[lv];if(k in H&&e<H[k])bad.push('이른 어려운 퍼즐 '+lv)}
      for(let e=2;e<=200;e++)if(PLAN.mix[e].slice().sort().join()===PLAN.mix[e-1].slice().sort().join())bad.push('같은 조합 '+e);
      for(let e=1;e<=200;e++){const L=PLAN.start[e]+9,k=PLAN.kind[L];if(!PLAN.mix[e].includes(k))bad.push('보스 '+e);if(k==='sum')continue;for(let l=L-9;l<L;l++)if(PLAN.kind[l]===k&&sz(l)>sz(L))bad.push('보스가 더 작음 '+e)}
      const a=[avg(1,50),avg(51,300),avg(301,1000),avg(1001,2000)];if(!a.every((x,i)=>!i||x>a[i-1]))bad.push('크기 '+a);return [bad,a]}""")
    check('t17 뒤로 갈수록 판이 커지고, 보스가 가장 크고, 어려운 퍼즐은 늦게 나옴', not r[0], str(r)[:300])
    r = await pg.evaluate("""()=>{const bad=[];for(let lv=1;lv<=MAX_LEVEL;lv++)if(PLAN.kind[lv]==='sum'&&(PLAN.idx[lv]%9===0||bossOf(lv))){const c=getLevelConfig(lv);if(c.eraMeta.era!==eraOfLevel(lv))bad.push(lv);const p=generateUniquePuzzle(c);if(!p||countSolutions16(p)!==1)bad.push(lv+'x')}return bad}""".replace('countSolutions16(p)', '(p.solution&&p.solution.length===p.size?1:0)'))
    check('t17 합계 퍼즐도 새 레벨 번호로 만들어짐', not r, str(r[:8]))
    await ctx.close()
    for w, h in ((320, 568), (360, 640), (375, 740), (430, 932)):
        ctx, pg = await new_page(b, w, h, v16=True)
        lvs = await pg.evaluate("()=>{const o={};for(let l=1;l<=MAX_LEVEL;l++){const k=PLAN.kind[l];if(k!=='sum'){o[k]=o[k]||l;o[k+'2']=l}}return o}")
        bad = []
        for k, lv in lvs.items():
            await pg.evaluate(OPEN16, [lv, 1]); await pg.wait_for_timeout(60)
            if await pg.evaluate("document.documentElement.scrollHeight>innerHeight+1"): bad.append(f'{k}@{lv}: 힌트 없이도 넘침')
            await pg.evaluate("triggerSmartHint()"); await pg.wait_for_timeout(260)
            m = await pg.evaluate("""()=>{const W=innerWidth,H=innerHeight,q=i=>document.getElementById(i).getBoundingClientRect(),d=q('pz-dock'),b=q('pz-bd'),o=[];
              if(document.documentElement.scrollHeight>H+1)o.push('세로 '+(document.documentElement.scrollHeight-H));if(d.bottom>H+1)o.push('도구 '+d.bottom);
              for(const e of document.querySelectorAll('#pz-bd *,#pz-dock *')){const r=e.getBoundingClientRect();if(r.width&&(r.left<-1||r.right>W+1)){o.push('가로 '+e.className);break}}
              for(const e of document.querySelectorAll('#pz-bd>.c')){const r=e.getBoundingClientRect();if(r.bottom>d.top+1){o.push('판이 도구를 덮음');break}}
              const t=q('game-hint-banner');if(t.bottom>b.top+2&&t.height)o.push('힌트가 판을 덮음 '+(t.bottom-b.top));return o}""")
            if m: bad.append(f'{k}@{lv}:{m}')
            if w in (320, 375): await pg.screenshot(path=str(SHOTS / f't17_{w}_{k}.png'))
        check(f't17 {w}×{h}: 넘침·겹침 없음', not bad, str(bad[:4]))
        await ctx.close()


async def t18_play16(b):
    """v16: 첫 실행 → 방법 → 풀기, 손가락 조작, 기회 3번 → 실패, 힌트, 이어 하기, 바꿔 풀기, 떠나는 순서"""
    ctx, pg = await new_page(b, v16=True); n0 = len(page_errors)
    check('t18 첫 실행에 인사 창', await pg.evaluate("!document.getElementById('modal-hello').classList.contains('hidden')"))
    await pg.click('#btn-hello-go'); await pg.wait_for_timeout(500)
    check('t18 첫 판에 방법 창', await pg.evaluate("state.puzzle.kind==='ten'&&!document.getElementById('modal-pzhow').classList.contains('hidden')"))
    await pg.click('#btn-pzh-go'); await pg.wait_for_timeout(300)
    # 줄 밀기: 진짜 손가락 끌기
    await pg.evaluate(OPEN16, [await pg.evaluate("PLAN.kind.findIndex((k,l)=>k==='slide'&&PLAN.pos[l]===4)"), 1]); await pg.wait_for_timeout(300)
    bx = await pg.evaluate("(()=>{const r=document.getElementById('pz-bd').getBoundingClientRect();return [r.left,r.top,PZ.G().u]})()")
    await pg.mouse.move(bx[0] + bx[2] * .5, bx[1] + bx[2] * .5); await pg.mouse.down(); await pg.mouse.move(bx[0] + bx[2] * 1.2, bx[1] + bx[2] * .5, steps=6); await pg.mouse.up()
    check('t18 손가락으로 줄이 밀림', await pg.evaluate("PZ.moves()") == 1)
    await pg.click('#pz-undo'); check('t18 되돌리기', await pg.evaluate("PZ.moves()") == 0)
    for i in range(3):   # 횟수를 다 쓰면 기회가 줄어듦
        await pg.evaluate("()=>{const g=PZ.G();for(let i=0;i<g.lim;i++)g.mv(['r',3,i%2?1:-1])}"); await pg.wait_for_timeout(500)
        if i == 0: check('t18 횟수를 다 쓰면 기회 1번 줄고 처음으로', await pg.evaluate("[state.mistakes,PZ.moves()].join()") == '1,0')
    await pg.wait_for_timeout(900)
    check('t18 기회 3번이면 실패 창', await pg.evaluate("!document.getElementById('modal-gameover').classList.contains('hidden')"))
    await pg.evaluate('resolveFail(false)'); check('t18 포기하면 하트 1개', await pg.evaluate('energyNow().n') == 4)
    kinds = await pg.evaluate("()=>{const o={};for(let l=PLAN.start[20];l<=MAX_LEVEL;l++)if(!bossOf(l)&&!cardLevel(l)&&!specialOf(l)&&PLAN.pos[l]>=5)o[PLAN.kind[l]]=o[PLAN.kind[l]]||l;return o}")
    # 다시 들어와도 이어짐
    for k in ('val', 'slab', 'cut', 'ten', 'rot'):
        await pg.evaluate(OPEN16, [kinds[k], 1]); await pg.wait_for_timeout(120)
        await pg.evaluate("()=>{PZ.hint();PZ.apply();saveSession()}")
        s0 = await pg.evaluate("JSON.stringify(PZ.save())")
        await pg.evaluate("showScreen('lobby');resumeSession(loadSession())"); await pg.wait_for_timeout(150)
        check(f't18 {k}: 나갔다 와도 이어서', s0 == await pg.evaluate("JSON.stringify(PZ.save())"))
    # 다 채웠는데 틀리면 기회 1번 (한 번만)
    await pg.evaluate(OPEN16, [kinds['val'], 1])
    await pg.evaluate("()=>{const g=PZ.G(),s=g.l.sol;for(let i=0;i<s.length;i++){g.kd=i;g.m.key([...s.slice(1),s[0]][i])}}"); await pg.wait_for_timeout(100)
    check('t18 값 밝히기: 틀린 답은 기회 1번', await pg.evaluate("state.mistakes") == 1 and not await pg.evaluate("state.solved"))
    # 힌트 3번 제한
    await pg.evaluate(OPEN16, [kinds['mag'], 1])
    r = await pg.evaluate("()=>{for(let i=0;i<4;i++){triggerSmartHint();if(PZ.pending())triggerSmartHint()}return state.hintsUsed}")
    check('t18 힌트는 한 판에 3번', r == 3, str(r))
    # 승리: 모든 종류
    for k, lv in kinds.items():
        if k == 'sum': continue
        await pg.evaluate("document.getElementById('modal-victory').classList.add('hidden')")
        await pg.evaluate(OPEN16, [lv, 1]); await pg.wait_for_timeout(60)
        n = await pg.evaluate(HINTS16); await pg.wait_for_timeout(700)
        ok = await pg.evaluate("[!!state.save.clearedLevels[%d], state.selectedLevel]" % lv)
        check(f't18 {k}: 풀면 기록되고 다음 레벨로', n > 0 and ok[0] and ok[1] == lv + 1, f'{n} {ok}')
    # 다른 퍼즐로 바꿔 풀기
    await pg.evaluate(OPEN16, [kinds['val'] + 1, 1]); await pg.wait_for_timeout(100)
    k0 = await pg.evaluate("state.puzzle.kind||'sum'"); await pg.click('#pz-how'); await pg.wait_for_timeout(200); await pg.click('#btn-pzh-alt'); await pg.wait_for_timeout(300)
    r = await pg.evaluate("[state.puzzle.kind, state.sessionMeta.level, !!state.sessionMeta.alt]")
    check('t18 다른 퍼즐로 바꿔 풀기', r[0] != k0 and r[1] == kinds['val'] + 1 and r[2], str([k0, r]))
    await pg.evaluate("()=>{const l=%d;delete state.save.clearedLevels[l]}" % (kinds['val'] + 1)); await pg.evaluate(HINTS16); await pg.wait_for_timeout(700)
    check('t18 바꿔 푼 판은 ★2까지', (await pg.evaluate("state.save.clearedLevels[%d].stars" % (kinds['val'] + 1))) <= 2)
    # 합계 퍼즐 첫 만남: 연습 판 → 그 레벨
    await pg.evaluate("()=>{document.querySelectorAll('.overlay').forEach(o=>o.classList.add('hidden'));state.save.tut10=false;delete state.save.pend;state.save.energy={n:5,t:Date.now()};_cardPick={lv:%d,card:null};startCampaignLevel(%d,true)}" % (kinds['sum'], kinds['sum'])); await pg.wait_for_timeout(300)
    a = await pg.evaluate("!!_tut"); await pg.evaluate("tutEnd(true)"); await pg.wait_for_timeout(300)
    r = await pg.evaluate("[state.sessionMeta.level, !state.puzzle.kind, document.getElementById('screen-game').classList.contains('pz-on')]")
    check('t18 합계 퍼즐 처음이면 연습 판부터', a and r == [kinds['sum'], True, False], str([a, r]))
    # 보스 판은 힌트 1번
    await pg.evaluate(OPEN16, [await pg.evaluate("PLAN.kind.findIndex((k,l)=>k==='path'&&PLAN.pos[l]===10&&l>300)"), 1])
    r = await pg.evaluate("()=>{for(let i=0;i<3;i++){triggerSmartHint();if(PZ.pending())triggerSmartHint()}return state.hintsUsed}")
    check('t18 보스 판은 힌트 1번', r == 1, str(r))
    # 장소를 떠날 때: 관문·대결 없이 퀴즈·여정만, 다음 장소 이름은 숨김
    end = await pg.evaluate("PLAN.start[42]+PLAN.len[42]-1")
    await pg.evaluate("()=>{for(let l=1;l<%d;l++)state.save.clearedLevels[l]={stars:2}}" % end)
    await pg.evaluate(OPEN16, [end, 1]); await pg.wait_for_timeout(100)
    if await pg.evaluate("!!state.puzzle.kind"): await pg.evaluate(HINTS16)
    else: await pg.evaluate(SOLVE)
    await pg.wait_for_timeout(1500)
    r = await pg.evaluate("()=>{const p=state.save.pend||{};return [!!p.s,!!p.u,!!p.j]}")
    check('t18 장소 끝: 관문·대결 없음, 여정 남음', r == [False, False, True], str(r))
    await pg.evaluate("document.querySelectorAll('.overlay').forEach(o=>o.classList.add('hidden'));showScreen('lobby');renderLobby&&renderLobby()"); await pg.wait_for_timeout(300)
    nm = await pg.evaluate("getEraMeta(PLAN.start[43]).baseName"); tx = await pg.inner_text('#screen-lobby')
    check('t18 다음 장소 이름이 새지 않음', nm not in tx, nm)
    await pg.screenshot(path=str(SHOTS / 't18_home.png'))
    # 카드·특수판·보스·방법 문구
    r = await pg.evaluate("""()=>{const bad=[];state.save.clearedLevels={};for(let l=1;l<=MAX_LEVEL;l++){const c=[bossOf(l),specialOf(l),cardLevel(l)].filter(Boolean);if(c.length>1)bad.push(l);
      if(cardLevel(l)){const o=cardOffer(l),k=PLAN.kind[l];if(new Set(o).size<3||o.some(x=>!CARDS[x])||(k!=='sum'&&o.some(x=>x==='veil'||x==='flow'))||(k==='sum'&&o.includes('steady')))bad.push('c'+l)}}return bad}""")
    check('t18 보스·특수판·카드가 겹치지 않고 카드가 퍼즐에 맞음', not r, str(r[:6]))
    r = await pg.evaluate("()=>{openGuideModal(true);const t=document.getElementById('modal-guide').innerText;closeModal('modal-guide');return [PLAN.KINDS.every(k=>t.includes(pzInfo(k).n)),/10,?000/.test(document.body.innerText)]}")
    check('t18 도움말에 열 가지 퍼즐, 만 판 문구 없음', r == [True, False], str(r))
    check('t18 오류 없음', len(page_errors) == n0, ' | '.join(page_errors[n0:n0 + 3]))
    await ctx.close()


async def t19_migrate(b):
    """v16: v15 기록 옮기기 — 가 본 장소·골드·장비 유지, 레벨 번호만 새로"""
    ctx, pg = await new_page(b); n0 = len(page_errors)
    await pg.evaluate("""()=>{const T=eraTable(),s=state.save;s.clearedLevels={};const at=T.start[20]+Math.floor(T.len[20]/2);for(let l=1;l<at;l++)s.clearedLevels[l]={stars:l%3+1,bestTime:60};
      s.highestCleared=at-1;s.coins=4321;s.xp=777;s.tut10=true;s.jig={'1':1,'2':1};s.pend={s:[20,'a','b'],u:[20,'a','b']};persistSave();delete s.v16;persistSave()}""")
    ctx2 = await b.new_context(viewport={'width': 375, 'height': 740}, storage_state=await ctx.storage_state()); pg2 = await ctx2.new_page()
    pg2.on('pageerror', lambda e: page_errors.append(f't19: {e}'))
    raw = await pg.evaluate("Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))")
    await ctx2.add_init_script("if(!localStorage.getItem('seeded')){const d=%s;for(const k in d)localStorage.setItem(k,d[k]);localStorage.setItem('seeded','1')}" % json.dumps(raw))
    await pg2.goto(URL); await pg2.wait_for_timeout(1500)
    r = await pg2.evaluate("()=>{const s=state.save;return [s.coins>=4321,s.xp===777,eraOfLevel(s.highestCleared+1),chapterProgress(19)===PLAN.len[19],chapterProgress(20),!!(s.pend&&(s.pend.s||s.pend.u)),!!localStorage.getItem('shape_matrix_backup_v15'),s.stars===Object.values(s.clearedLevels).reduce((a,x)=>a+x.stars,0),Object.keys(s.jig).length,state.selectedLevel===s.highestCleared+1]}")
    check('t19 장소·골드·장비 그대로', r[0] and r[1] and r[2] == 20 and r[3] and r[4] in (4, 5) and not r[5] and r[6] and r[7] and r[8] == 2 and r[9], str(r))
    check('t19 달라진 점 안내', '새로 짜였어요' in await pg2.evaluate("document.getElementById('modal-tip').innerText"))
    lv = r and await pg2.evaluate("state.save.highestCleared")
    await pg2.reload(); await pg2.wait_for_timeout(1300)
    check('t19 두 번 옮기지 않음', await pg2.evaluate("state.save.highestCleared") == lv)
    await pg2.evaluate("()=>{document.querySelectorAll('.overlay').forEach(o=>o.classList.add('hidden'));['home','map','play'].forEach(t=>{try{showTab(t)}catch(e){}});showScreen('lobby')}")
    check('t19 기록에 시간이 없어도 화면이 깨지지 않음', 'NaN' not in await pg2.evaluate("document.body.innerText") and 'undefined' not in await pg2.evaluate("document.body.innerText"))
    check('t19 오류 없음', len(page_errors) == n0, ' | '.join(page_errors[n0:n0 + 3]))
    # v16 기록 (장소마다 판 수가 달랐음) → v17
    ctx3 = await b.new_context(viewport={'width': 375, 'height': 740}); pg3 = await ctx3.new_page(); pg3.on('pageerror', lambda e: page_errors.append(f't19: {e}'))
    await pg3.goto(URL); await pg3.wait_for_timeout(900)
    await pg3.evaluate("()=>{const T=v16Table(),s=state.save;s.clearedLevels={};const at=T.start[70]+5;for(let l=1;l<at;l++)s.clearedLevels[l]={stars:3};s.highestCleared=at-1;s.coins=999;s.v16=1;delete s.v17;s.tips={v16:1};persistSave()}")
    await pg3.reload(); await pg3.wait_for_timeout(1300)
    r = await pg3.evaluate("()=>{const s=state.save;return [eraOfLevel(s.highestCleared+1),chapterProgress(69),chapterProgress(70),s.coins>=999,s.v17===1,!!localStorage.getItem('shape_matrix_backup_v16')]}")
    check('t19 v16 기록도 같은 장소로 옮겨짐', r == [70, 10, 4, True, True, True], str(r))
    check('t19 v16 사용자에게도 안내', '새로 짜였어요' in await pg3.evaluate("document.getElementById('modal-tip').innerText"))
    await ctx3.close()
    await ctx.close(); await ctx2.close()


AT20 = """([e,i])=>{const n=PLAN.start[e]-1+[3,6,9,10][i],s=state.save;s.clearedLevels={};for(let l=1;l<=n;l++)s.clearedLevels[l]={stars:2};s.highestCleared=n;s.pend={w:[e,i]};s.site={};s.coins=1000;state.selectedLevel=n+1;window.__done=0;openSite(e,i,()=>{window.__done=1})}"""
# 작업을 정답대로 끝까지 해냄 (화면 좌표가 아니라 작업의 down/move/up 을 그대로 부름)
DO20 = """()=>{if(SubPlay.run()){const r=SubPlay.run();for(let i=0;i<60;i++)SubPlay.advance(.03);if(SubPlay.run())r.A.end(true,2,'');return r.key}const w=__site.w(),st=n=>{for(let i=0;i<n;i++)__site.step(.03)};
  if(w.k==='dig')for(const f of w.f){w.down(f.x-60,f.y);for(let i=0;i<40&&f.q<1;i++)w.move(f.x+(i%2?-50:50),f.y);w.up()}
  else if(w.k==='probe'){const n=w.q.N,C=Math.min(104,600/(n+.9)),ox=(720-C*(n+.8))/2;w.q.P.flat().forEach(c=>w.down(ox+(c%n+.5)*C,225+(Math.floor(c/n)+.5)*C))}
  else if(w.k==='trace'){w.down(...w.Q[0]);for(let i=1;i<=w.Q.length;i++)w.move(...w.Q[i%w.Q.length]);w.up()}
  else if(w.k==='euler'){const {V,E,odd}=w,go=(p,u)=>{if(u.length===E.length)return p;const L=p[p.length-1];for(let i=0;i<E.length;i++)if(!u.includes(i)&&E[i].includes(L)){const r=go([...p,E[i][0]===L?E[i][1]:E[i][0]],[...u,i]);if(r)return r}},p=go([odd[0]],[]);w.down(...V[p[0]]);p.slice(1).forEach(i=>w.move(...V[i]));w.up()}
  else if(w.k==='fix')for(const p of [...w.p]){for(let t=0;t<4&&p.a%4;t++){w.down(p.x,p.y);w.up()}if(!p.ok){w.down(p.x,p.y);w.move(p.x+30,p.y+30);w.move(p.c[0]+(p.sx-p.x)+0,p.c[1]+0);w.up()}}
  else if(w.k==='pipe'){for(let i=0;i<w.n*w.n;i++)for(let t=0;t<4&&w.m[i]!==w.sol[i];t++)w.down(...w.at(i))}
  else if(w.k==='rise'){let g=0;while(w.i<w.n&&g++<9000){__site.step(.01);if(w.mode==='sw'&&Math.abs(w.x)<14)w.down()}}
  else{w.down(w.c[0]+w.x,w.c[1]+w.y);w.move(w.c[0],w.c[1]);w.up();let g=0;while(!w.over&&g++<2000)__site.step(.02)}
  st(3);return w.k}"""


async def t20_site(b):
    """v18: 유적 짓기 — 앞의 30곳 작업이 모두 끝까지 되고, 순서·건너뛰기·다시 열기·화면 넘침·다음 장소 숨김"""
    ctx, pg = await new_page(b, v16=True); n0 = len(page_errors)
    r = await pg.evaluate("""()=>{const bad=[],E=Object.keys(SITES).map(Number);if(E.length!==SITE_DATA.length)bad.push('장소 key');
      for(const e of E){const s=SITES[e];if(!getEraMeta(eraStart(e)).full)bad.push(s.k+' 그림');if(s.w.filter(Boolean).length<2)bad.push(s.k+' 작업 수');if(s.it.length!==3)bad.push(s.k+' 유물');if(s.w[0]==='dig'&&s.at.length!==3)bad.push(s.k+' 자리');if(s.w.includes('fix')&&!__site.art[s.art])bad.push(s.k+' 조각 그림');for(const P of s.P)if(P.some(p=>p[0]<0||p[0]>720||p[1]<0||p[1]>900))bad.push(s.k+' 바깥')}return bad}""")
    check('t20 장소 자료', not r, str(r))
    await pg.evaluate(CLEAN); await pg.evaluate(TIPS_SEEN)
    bad = []
    jobs = await pg.evaluate("Object.keys(SITES).flatMap(e=>[0,1,2,3].filter(i=>i===3||SITES[e].w[i]).map(i=>[+e,i]))")
    for e, i in jobs:
        await pg.evaluate(AT20, [e, i]); await pg.wait_for_function("document.getElementById('site-go')||__site.w()")
        if i < 3: await pg.evaluate("document.getElementById('site-go').click()")
        await pg.wait_for_function("__site.w()||(SubPlay.run()&&SubPlay.run().G)")
        k = await pg.evaluate(DO20)
        try: await pg.wait_for_selector('#site-next', timeout=6000)
        except Exception: bad.append(f'{e}-{i} {k}: 안 끝남'); await pg.evaluate("document.getElementById('btn-site-back').click()"); continue
        if e in (1, 3, 9, 13, 18, 22, 27): await pg.screenshot(path=str(SHOTS / f't20_done_{e}_{i}.png'))
        await pg.evaluate("document.getElementById('site-next').click()")
        r = await pg.evaluate("([e,i])=>[window.__done,(state.save.pend||{}).w||null,((state.save.site||{})[e]||[])[i]||0,state.save.coins,document.getElementById('modal-site').classList.contains('hidden')]", [e, i])
        if not (r[0] == 1 and r[1] is None and r[4] and (i == 3 or (r[2] >= 1 and r[3] == 1000 + 20 * r[2]))): bad.append(f'{e}-{i} {k}: {r}')
    check(f't20 작업 {len(jobs)}개가 모두 끝까지 됨, 별과 골드 기록', not bad, str(bad[:5]))
    # 실제 흐름: 세 번째 판 → 작업 → 다음 레벨 / 보스 → 머릿돌 → 퀴즈 → 여정
    async def win(lv):
        await pg.evaluate("lv=>{const s=state.save;s.clearedLevels={};for(let l=1;l<lv;l++)s.clearedLevels[l]={stars:2};s.highestCleared=lv-1;delete s.pend;s.energy=undefined;state.selectedLevel=lv;_cardPick={lv,card:null};startCampaignLevel(lv,true)}", lv)
        await pg.wait_for_timeout(300); await pg.evaluate(CLEAN); await pg.evaluate("handleVictory()"); await pg.wait_for_timeout(1600)
    await win(3)
    r = await pg.evaluate("[document.getElementById('btn-vic-next').textContent,(state.save.pend||{}).w,document.getElementById('vic-hero').classList.contains('site-on')]")
    check('t20 세 번째 판 뒤에 작업이 예약됨', r == ['흙 걷어 내기', [1, 0], True], str(r)); await pg.screenshot(path=str(SHOTS / 't20_vic.png'))
    await pg.evaluate("document.getElementById('btn-vic-home').click()"); await pg.wait_for_timeout(500)
    r = await pg.evaluate("[state.screen,document.getElementById('hm-line').textContent,document.getElementById('modal-site').classList.contains('hidden'),!document.getElementById('poster-cv').classList.contains('hidden')]")
    check('t20 홈으로 가면 남은 작업을 알려 줌', r[0] == 'lobby' and '작업이 남아' in r[1] and r[2] and r[3], str(r))
    await pg.evaluate("persistSave()"); await pg.reload(); await pg.wait_for_timeout(1300); await pg.evaluate(CLEAN); await pg.evaluate(TIPS_SEEN)
    await pg.evaluate("document.getElementById('btn-lobby-play').click()"); await pg.wait_for_timeout(700)
    check('t20 앱을 다시 열어도 레벨 4 앞에 작업부터', await pg.evaluate("!document.getElementById('modal-site').classList.contains('hidden')&&!!document.getElementById('site-skip')"))
    await pg.evaluate("document.getElementById('site-skip').click()"); await pg.wait_for_timeout(500)
    r = await pg.evaluate("[document.getElementById('modal-site').classList.contains('hidden'),(state.save.pend||{}).w||null,relicOwned(1,0),state.screen,(state.sessionMeta||{}).level||0,!document.getElementById('modal-card').classList.contains('hidden')]") if await pg.evaluate("!!document.getElementById('modal-card')") else await pg.evaluate("[document.getElementById('modal-site').classList.contains('hidden'),(state.save.pend||{}).w||null,relicOwned(1,0)]")
    check('t20 건너뛰어도 다음 판으로 가고 유물은 박물관에', r[0] and r[1] is None and r[2], str(r))
    await win(4); check('t20 작업이 없는 판은 그대로 다음 레벨', await pg.evaluate("!(state.save.pend||{}).w&&!document.getElementById('btn-vic-next').textContent.includes('작업')"))
    await win(6); check('t20 작업이 없는 여섯 번째 판(괴베클리 테페)', await pg.evaluate("!(state.save.pend||{}).w"))
    await win(10)
    next_name = await pg.evaluate("getEraMeta(11).baseName")
    r = await pg.evaluate("[document.getElementById('btn-vic-next').textContent,(state.save.pend||{}).w,(state.save.pend||{}).j]")
    check('t20 보스 뒤에 머릿돌', r[0] == '머릿돌 올리기' and r[1] == [1, 3] and r[2] == [1, 2], str(r))
    await pg.evaluate("document.getElementById('btn-vic-next').click()"); await pg.wait_for_function("__site.w()&&__site.w().k==='fin'"); await pg.evaluate(DO20); await pg.wait_for_selector('#site-next')
    leak = await pg.evaluate("n=>document.body.innerText.includes(n)", next_name)
    await pg.evaluate("document.getElementById('site-next').click()"); await pg.wait_for_timeout(500)
    r = await pg.evaluate("[!document.getElementById('modal-quiz').classList.contains('hidden'),siteState(1).col]")
    check('t20 머릿돌 → 탐험 퀴즈, 다음 장소 이름은 숨김', r[0] and r[1] == 1400 and not leak, str([r, leak]))
    # 이미 지나온 곳과 자료가 없는 곳
    r = await pg.evaluate("""()=>{const s=state.save;s.clearedLevels={};for(let l=1;l<=315;l++)s.clearedLevels[l]={stars:2};s.highestCleared=315;delete s.pend;s.site={};state.selectedLevel=316;document.querySelectorAll('.overlay').forEach(o=>o.classList.add('hidden'));showScreen('lobby');return [siteState(1).col,siteState(30).col,document.getElementById('poster-cv').classList.contains('hidden')]}""")
    check('t20 이미 지나온 장소는 완성된 모습, 자료가 없는 31번째 장소부터는 예전 그대로', r == [1400, 1400, True], str(r))
    await pg.evaluate("setTab('museum');_collectTab='relics';renderCollection()"); await pg.wait_for_timeout(400)
    r = await pg.evaluate("[document.querySelectorAll('.relic').length,document.querySelectorAll('[data-w]').length,document.getElementById('collect-summary').textContent]")
    check('t20 박물관 유물 90점과 다시 하기', r[0] == 90 and r[1] >= 60 and '90 / 90' in r[2], str(r)); await pg.screenshot(path=str(SHOTS / 't20_museum.png'))
    c0 = await pg.evaluate("state.save.coins"); await pg.evaluate("document.querySelector('[data-w]').click()"); await pg.wait_for_selector('#site-go'); await pg.evaluate("document.getElementById('site-go').click()"); await pg.evaluate(DO20); await pg.wait_for_selector('#site-next', timeout=6000); await pg.evaluate("document.getElementById('site-next').click()")
    check('t20 다시 하는 작업은 골드 없음, 박물관으로 돌아옴', await pg.evaluate("c=>state.save.coins===c&&curTab()==='museum'&&document.getElementById('modal-site').classList.contains('hidden')", c0))
    # 네 게임(예전 놀이 탭)을 작업으로: 지면 다시 하기·건너뛰기, 골드와 경험치는 작업 별로만
    await pg.evaluate(AT20, [12, 0]); await pg.wait_for_selector('#site-go'); await pg.click('#site-go'); await pg.wait_for_function('SubPlay.run()&&SubPlay.run().G')
    r = await pg.evaluate("()=>{const x=state.save.xp.x,c=state.save.coins;SubPlay.run().A.end(false,0,'졌음');return [state.save.xp.x===x,state.save.coins===c,[...document.querySelectorAll('#sub-sheet .sub-btn')].map(b=>b.textContent)]}")
    check('t20 네 게임에서 지면 다시 하기와 건너뛰기만', r == [True, True, ['바로 다시 하기', '건너뛰기']], str(r))
    await pg.evaluate("document.querySelector('#sub-sheet [data-a=\"x\"]').click()"); await pg.wait_for_timeout(200)
    check('t20 건너뛰면 다음으로 이어짐', await pg.evaluate("window.__done===1&&!(state.save.pend||{}).w&&relicOwned(12,0)&&document.getElementById('modal-sub').classList.contains('hidden')"))
    await pg.evaluate(AT20, [13, 1]); await pg.wait_for_selector('#site-go'); await pg.click('#site-go'); await pg.wait_for_function('SubPlay.run()&&SubPlay.run().G')
    await pg.click('#btn-sub-close'); await pg.click('#sub-sheet [data-a="q"]'); await pg.wait_for_timeout(300)
    r = await pg.evaluate("[(state.save.pend||{}).w,state.screen,document.getElementById('modal-site').classList.contains('hidden')&&document.getElementById('modal-sub').classList.contains('hidden')]")
    check('t20 네 게임 도중에 나가면 홈에 작업이 남음', r == [[13, 1], 'lobby', True], str(r)); await pg.evaluate("delete state.save.pend.w")
    check('t20 오류 없음', len(page_errors) == n0, ' | '.join(page_errors[n0:n0 + 3])); await ctx.close()
    for w, h in ((320, 568), (360, 640), (430, 932)):
        ctx, pg = await new_page(b, w, h, v16=True); await pg.evaluate(CLEAN); await pg.evaluate(TIPS_SEEN); bad = []
        for e, i in jobs:
            await pg.evaluate(AT20, [e, i]); await pg.wait_for_function("document.getElementById('site-go')||__site.w()")
            for st in (0, 1):
                m = await pg.evaluate("()=>{const q=document.querySelector('.site-in'),c=document.getElementById('site-cv').getBoundingClientRect(),o=[];if(q.scrollHeight>q.clientHeight+1)o.push('세로 '+(q.scrollHeight-q.clientHeight));if(document.documentElement.scrollWidth>innerWidth)o.push('가로');if(Math.abs(c.width/c.height-.8)>.01)o.push('비율');return o}")
                if m: bad.append(f'{e}-{i}-{st}:{m}')
                if not st and await pg.evaluate("([e,i])=>i<3&&!!SUBS[SITES[e].w[i]]", [e, i]): break
                if i < 3 and not st: await pg.evaluate("document.getElementById('site-go').click()"); await pg.wait_for_timeout(120)
            if w == 320 and e in (1, 6, 10): await pg.screenshot(path=str(SHOTS / f't20_320_{e}_{i}.png'))
        check(f't20 {w}×{h}: 넘침 없음', not bad, str(bad[:5])); await ctx.close()


async def t21_tabs(b):
    """v19: 놀이 탭 없음, 그림 맞추기·장소 퀴즈는 박물관"""
    for w, h in ((320, 568), (375, 740)):
        ctx, pg = await new_page(b, w, h, v16=True); n0 = len(page_errors); await pg.evaluate(CLEAN); await pg.evaluate(TIPS_SEEN)
        r = await pg.evaluate("()=>{showScreen('lobby');return [[...document.querySelectorAll('#tabbar button')].filter(b=>b.offsetWidth).map(b=>b.innerText.trim()),(setTab('play'),curTab())]}")
        check(f't21 {w}: 탭 4개, 놀이로 갈 수 없음', r == [['지도', '홈', '박물관', '나'], 'home'], str(r))
        await pg.click('#tabbar [data-go="museum"]'); await pg.wait_for_timeout(500); await pg.screenshot(path=str(SHOTS / f't21_{w}_new.png'))
        r = await pg.evaluate("[document.getElementById('btn-play-quiz').classList.contains('off'),document.documentElement.scrollWidth<=innerWidth,document.body.innerText.includes('놀이')]")
        check(f't21 {w}: 처음에는 퀴즈 잠김, 넘침 없음', r == [True, True, False], str(r))
        await pg.evaluate("()=>{const s=state.save;for(let l=1;l<=34;l++)s.clearedLevels[l]={stars:2};s.highestCleared=34;state.selectedLevel=35;_collectTab='relics';setTab('home');setTab('museum')}"); await pg.wait_for_timeout(400); await pg.screenshot(path=str(SHOTS / f't21_{w}.png'))
        await pg.click('#btn-play-jig'); await pg.wait_for_timeout(300)
        check(f't21 {w}: 박물관에서 그림 고르기', await pg.evaluate("document.querySelectorAll('#pick-list button').length") == 4)
        await pg.evaluate("closeModal('modal-pick')"); c0 = await pg.evaluate("state.save.coins"); await pg.click('#btn-play-quiz'); await pg.wait_for_timeout(300)
        for _ in range(5): await pg.click('#quiz-opts button'); await pg.click('#btn-quiz-next'); await pg.wait_for_timeout(80)
        r = await pg.evaluate("[document.getElementById('modal-quiz').classList.contains('hidden'),state.save.coins,curTab()]")
        check(f't21 {w}: 박물관에서 퀴즈 5문제, 보상 없음', r == [True, c0, 'museum'], str(r))
        await pg.evaluate("()=>{state.save.energy={n:0,t:Date.now()};setTab('home')}")
        r = await pg.evaluate("[energyNow().n,homeLine(shownEra(),35)[0]]"); check(f't21 {w}: 하트가 없으면 박물관으로 안내', r[0] > 0 or '박물관' in r[1], str(r))
        check(f't21 {w}: 오류 없음', len(page_errors) == n0, ' | '.join(page_errors[n0:n0 + 3])); await ctx.close()


TESTS_SYNC = {'t01': t01_build, 't02': t02_static, 't03': t03_tone}
TESTS_PAGE = {'t04': t04_levels, 't05': t05_layout, 't06': t06_juice_gear, 't07': t07_tutorial, 't08': t08_save_compat, 't09': t09_sound,
              't10': t10_logic, 't11': t11_hint, 't12': t12_cards, 't13': t13_tabs_dig, 't14': t14_gates, 't15': t15_theme, 't16': t16_jigsaw, 't17': t17_boards, 't18': t18_play16, 't19': t19_migrate, 't20': t20_site, 't21': t21_tabs}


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
