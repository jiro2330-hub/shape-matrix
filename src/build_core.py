# 머릿돌 1단계 빌드: src/base.html + src/parts/* + src/stories.json → _build/pre.html
# 직접 실행하지 말고 tools/build.py 를 쓰세요.
import re, sys, pathlib
P = pathlib.Path(__file__).resolve().parent          # src/
OUT = P.parent / '_build'
src = (P / 'base.html').read_text(encoding='utf-8')

# ---- 스크립트 추출 ----
s0 = src.index('  <script>\n    /* =====')
s1 = src.index('</script>', s0)
js = src[s0 + len('  <script>\n'):s1]

def part(name):
    return (P / 'parts' / name).read_text(encoding='utf-8')

def rep(old, new, count=1):
    global js
    n = js.count(old)
    if n != count:
        sys.exit(f'PATCH FAIL ({n} != {count}): {old[:120]!r}')
    js = js.replace(old, new)

def func_span(name, text=None):
    t = js if text is None else text
    m = re.search(r'^    function ' + re.escape(name) + r'\(', t, re.M)
    if not m:
        sys.exit('no func ' + name)
    i = t.index('{', t.index(')', m.start()))
    depth = 0
    j = i
    while True:
        ch = t[j]
        if ch == '{': depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0: break
        j += 1
    return m.start(), j + 1

def replace_region(start_marker, end_marker, new_code, keep_end=True):
    global js
    a = js.index(start_marker)
    b = js.index(end_marker, a)
    js = js[:a] + new_code + js[b:]

# 1) 카탈로그 (섹션 1 전체)
a = js.index('    /* =========================================================================\n     * 1. ')
b = js.index('    /* =========================================================================\n     * 2. ')
cat = re.sub(r' *\/\*__CHAPTERS__.*?\*\/', lambda m: part('chapters200.js').rstrip('\n'), part('js_catalog.js'), count=1, flags=re.S)
if 'const CHAPTERS = [' not in cat: sys.exit('장소 목록을 넣을 자리가 없어요 (js_catalog.js 의 __CHAPTERS__)')
js = js[:a] + cat + '\n' + js[b:]

# 2) getEraMeta + getDifficultyLabel → 새 챕터 메타/모자이크 유틸
a, _ = func_span('getEraMeta')
b = js.index('    function getLevelConfig(')
js = js[:a] + '    const V16 = !window.__LEGACY__;\n' + part('js_plan.js') + part('js_era.js').lstrip() + '\n' + js[b:]

# 2b) 레벨 구성 교체 (1~10000 난이도 곡선)
a, b = func_span('getLevelConfig')
js = js[:a] + part('js_level.js').strip('\n') + js[b:]
# 생성기: 단서 개수·탐색량·하트 수를 레벨 설정에서 받기
rep("const count = n === 3 ? 4 : n === 4 ? 6 : 9;", "const count = cfg.ineqCount || (n === 3 ? 4 : n === 4 ? 6 : 9);")
rep("const targetCages = n === 3 ? 2 : n === 4 ? 4 : 5;", "const targetCages = cfg.cageCount || (n === 3 ? 2 : n === 4 ? 4 : 5);")
rep("const maskCnt = n >= 5 ? 2 : 1;", "const maskCnt = cfg.blindCount || (n >= 5 ? 2 : 1);")
rep("linkCount = n === 3 ? 2 : 3, labels = ['A', 'B', 'C', 'D'];", "linkCount = cfg.linkCount || (n === 3 ? 2 : 3), labels = ['A', 'B', 'C', 'D', 'E', 'F'];")
rep("const res = findTwoSolutions(puzzle, n === 5 ? 4600 : 7000);", "const res = findTwoSolutions(puzzle, cfg.solverNodes || (n === 5 ? 4600 : 7000));")
rep("""        puzzle = buildPuzzleStruct({ ...cfg, rules }, solution, fixed, inequalities, cages, links, blindRows, blindCols);
      }
      return puzzle;""", """        puzzle = buildPuzzleStruct({ ...cfg, rules }, solution, fixed, inequalities, cages, links, blindRows, blindCols);
      }
      puzzle.maxLives = cfg.lives || 3;
      return puzzle;""")
# 하트 수
rep("      state.lives = 3;\n      state.solved = false;", "      state.lives = puzzle.maxLives || 3;\n      state.solved = false;")
rep("state.lives = restore.lives ?? 3;", "state.lives = restore.lives ?? (puzzle.maxLives || 3);")
rep("const keepLives = state.puzzle.rules.survival ? state.lives : 3;", "const keepLives = state.puzzle.rules.survival ? state.lives : (state.puzzle.maxLives || 3);")

# 3) 섹션 6 (대형 SVG 랜드마크) 삭제 + 유물 SVG 교체
render = part('js_render.js')
relic_end = render.index('    function showToast(')
new_relic, rest = render[:relic_end], render[relic_end:]
a = js.index('    /* =========================================================================\n     * 6. ')
_, b = func_span('renderRelicSVG')
js = js[:a] + new_relic.rstrip() + '\n' + js[b:]

# 4) 개별 함수 교체
def split_funcs(code):
    out = {}
    for m in re.finditer(r'^    function (\w+)\(', code, re.M):
        a, b = func_span(m.group(1), code)
        out[m.group(1)] = code[a:b]
    return out
for name, code in split_funcs(rest).items():
    a, b = func_span(name)
    js = js[:a] + code + js[b:]

# 5) 승리 ~ 기록 모달 영역 교체 (+ 지구본)
a, _ = func_span('handleVictory')
b = js.index('    function claimMission(')
js = js[:a] + part('js_modals.js').lstrip() + '\n' + part('js_globe.js') + '\n' + js[b:]

# 6) 세부 패치
rep("document.getElementById('screen-game').style.background = bgGradient;", 'setGameBackdrop(bgGradient);')
rep("initGameSession(puzzle, `레벨 ${lv}${cfg.isBoss ? ' 👑' : ''}`, cfg.eraMeta.name, cfg.eraMeta.gameBg, { mode: 'campaign', level: lv });",
    "initGameSession(puzzle, `레벨 ${lv}${cfg.isBoss ? ' · 보스' : ''}`, cfg.eraMeta.name, cfg.eraMeta.full, { mode: 'campaign', level: lv });")
rep("""        '🌟 오늘의 퍼즐',
        `${today} · 4×4 스페셜 유적`,
        'linear-gradient(180deg, #ec4899 0%, #7e22ce 50%, #312e81 100%)',""",
    """        '오늘의 퍼즐',
        `${today} · ${dailyLandmark(today).baseName}`,
        dailyLandmark(today).full,""")
rep("""        '🧪 자유 유물 퍼즐',
        `${c.size}×${c.size} 커스텀 생성`,
        'linear-gradient(180deg, #06b6d4 0%, #0284c7 48%, #1e3a8a 100%)',""",
    """        '자유 퍼즐',
        `${c.size}×${c.size} 맞춤 생성`,
        null,""")
rep("'이 문명 레벨에서는 사용하지 않는 유물이에요.'", "'이 레벨에서는 쓰지 않는 유물이에요.'")
rep("const colors = ['#fde047', '#34d399', '#38bdf8', '#f472b6', '#a78bfa', '#fb923c'];",
    "const colors = ['#b48a3c', '#d9b968', '#3d6b5f', '#a2402c', '#2f4560', '#f3e9d3'];")
rep("document.getElementById('screen-game').style.background,", "document.getElementById('game-backdrop').dataset.bg,", 2)
rep("""        perfectClears: 0,
        tutorialSeen: false
      }""", """        perfectClears: 0,
        tutorialSeen: false,
        restoredChapters: []
      }""")
rep("state.save = { highestCleared: 0, coins: 1200, stars: 0, clearedLevels: {}, claimedMissions: [], daily: { completedDates: [], streak: 0, lastDate: null }, perfectClears: 0, tutorialSeen: true };",
    "state.save = { highestCleared: 0, coins: 1200, stars: 0, clearedLevels: {}, claimedMissions: [], daily: { completedDates: [], streak: 0, lastDate: null }, perfectClears: 0, tutorialSeen: true, restoredChapters: [] };")
# 기존 세이브: 이미 50/50인 챕터는 기록만 (보너스는 새로 완주할 때만)
rep("""          if (typeof d.soundEnabled === 'boolean') Sound.setEnabled(d.soundEnabled);
        }""", """          if (typeof d.soundEnabled === 'boolean') Sound.setEnabled(d.soundEnabled);
        }
        if (!Array.isArray(state.save.restoredChapters)) state.save.restoredChapters = [];
        const maxEra = eraOfLevel(Math.max(1, ...Object.keys(state.save.clearedLevels).map(Number)));
        for (let e = 1; e <= maxEra; e++) {
          if (!state.save.restoredChapters.includes(e) && chapterDone(e)) state.save.restoredChapters.push(e);
        }""")

# 구버전(v2) 캠페인 세션: 새 챕터 이름·그림으로 복원
rep("initGameSession(deserializePuzzle(s.puzzle), s.meta.title, s.meta.subtitle, s.meta.bg, s.meta, {",
    """const em = s.meta.mode === 'campaign' ? getEraMeta(s.meta.level) : null;
      initGameSession(deserializePuzzle(s.puzzle), s.meta.title.replace(' 👑', ' · 보스'),
        em ? `CH ${pad2(em.chapter)} · ${em.name}` : s.meta.subtitle,
        em ? em.full : s.meta.bg, s.meta, {""")

# 승리 후 챕터가 바뀌면 여정 연출 먼저
rep("""      document.getElementById('btn-vic-next').addEventListener('click', () => {
        closeModal('modal-victory');
        if (state.mode === 'custom') startCustomPuzzle();
        else startCampaignLevel(state.selectedLevel);
      });
      document.getElementById('btn-vic-home').addEventListener('click', () => { closeModal('modal-victory'); showScreen('lobby'); });""",
"""      const afterJourney = fn => {
        const j = state.pendingJourney;
        state.pendingJourney = null;
        if (j) playJourney(j.from, j.to, fn); else fn();
      };
      document.getElementById('btn-vic-next').addEventListener('click', () => {
        closeModal('modal-victory');
        if (state.mode === 'custom') startCustomPuzzle();
        else afterJourney(() => startCampaignLevel(state.selectedLevel));
      });
      document.getElementById('btn-vic-home').addEventListener('click', () => {
        closeModal('modal-victory');
        afterJourney(() => showScreen('lobby'));
      });""")

# 7) 이벤트 바인딩 정리
rep("""    window.addEventListener('DOMContentLoaded', () => {
      loadSave();""", """    window.addEventListener('DOMContentLoaded', () => {
      hydrateIcons();
      loadSave();""")
a = js.index("      document.getElementById('btn-avatar-worldmap')")
b = js.index("      document.getElementById('btn-side-boss')")
js = js[:a] + "      document.getElementById('btn-chapter-badge').addEventListener('click', openWorldMapModal);\n" + js[b:]
rep("showToast(`수호자 보스전 [레벨 ${nextBoss}] 선택! 중앙 버튼으로 도전하세요.`, 'warn');",
    "showToast(`보스 레벨 ${nextBoss} 선택 · 아래 버튼으로 도전하세요`, 'warn');")
a = js.index("      // 최하단 5탭 네비게이션")
b = js.index("      // 설정 모달")
js = js[:a] + js[b:]
# 히어로 이미지 누락 안내 (assets 폴더 없이 HTML만 옮겼을 때)
rep("""      // 메인 로비 시작
      showScreen('lobby');""", """      document.getElementById('poster-img').addEventListener('error', () => {
        showToast('그림을 찾지 못했어요. HTML 옆에 assets 폴더가 있어야 해요.', 'warn');
      }, { once: true });

      document.getElementById('btn-globe-in').addEventListener('click', () => { Sound.click(); lobbyGlobe && lobbyGlobe.zoomBy(1.5); });
      document.getElementById('btn-globe-out').addEventListener('click', () => { Sound.click(); lobbyGlobe && lobbyGlobe.zoomBy(1 / 1.5); });
      document.getElementById('btn-globe-home').addEventListener('click', () => {
        Sound.click();
        const ll = LANDMARK_COORDS[getEraMeta(state.selectedLevel).key];
        if (lobbyGlobe && ll) lobbyGlobe.flyTo(ll, 2.4, 800);
      });
      document.getElementById('btn-globe-full').addEventListener('click', openGlobeModal);
      document.getElementById('btn-tour-prev').addEventListener('click', () => tourStep(-1));
      document.getElementById('btn-tour-next').addEventListener('click', () => tourStep(1));
      document.getElementById('globe-tour-info').addEventListener('click', () => {
        if (!tour.list.length) return;
        closeModal('modal-globe'); openWorldMapModal(); showAtlasDetail(tour.list[tour.idx]);
      });
      if (LAUNCH_MODE) state.sandboxMode = false;

      // 메인 로비 시작
      showScreen('lobby');""")


js += '\n' + part('js_v6.js')
import json as _json
js += '\n    var STORIES = ' + _json.dumps(_json.load(open(P / 'stories.json', encoding='utf-8')), ensure_ascii=False) + ';\n' + part('js_v7.js') + '\n' + part('js_v8.js') + '\n' + part('js_v9.js') + '\n' + part('js_v10.js') + '\n' + part('js_v11.js') + '\n' + part('js_v12.js') + '\n' + part('js_subgames.js') + '\n' + part('js_v13.js') + '\n    var PLACE_HUE = ' + open(P / 'palettes.json', encoding='utf-8').read() + ';\n' + part('js_v14.js') + '\n' + part('js_jigsaw.js') + '\n    const BOARDS = ' + _json.dumps(_json.load(open(P / 'boards.json', encoding='utf-8')), separators=(',', ':')) + ';\n' + part('js_puzzles.js') + part('js_v16.js') + '\n    const SITE_DATA = ' + _json.dumps(_json.load(open(P / 'sites.json', encoding='utf-8')), ensure_ascii=False, separators=(',', ':')) + ';\n' + part('js_site.js')
rep("      sandboxMode: true, //", "      sandboxMode: false, // v12부터 처음 설치하면 꺼짐 ·")
# v6: 장소 완주 퀴즈 → 여정, 도전장 모드 다음 버튼
rep("""      const afterJourney = fn => {
        const j = state.pendingJourney;
        state.pendingJourney = null;
        if (j) playJourney(j.from, j.to, fn); else fn();
      };""", """      const afterJourney = (fn, home) => runPending(fn, home);   // v12: 발굴 → 퀴즈 → 여정 (js_v12.js)""")
rep("        afterJourney(() => showScreen('lobby'));", "        afterJourney(() => showScreen('lobby'), true);")
rep("""        if (state.mode === 'custom') startCustomPuzzle();
        else afterJourney(() => startCampaignLevel(state.selectedLevel));""", """        if (state.mode === 'custom') startCustomPuzzle();
        else if (state.mode === 'challenge') showScreen('lobby');
        else afterJourney(() => startCampaignLevel(state.selectedLevel));""")
# v6: 장소 길이가 바뀌었으므로 완전 복원 목록을 한 번 새로 계산 (보너스 없이 기록만)
rep("""        if (!Array.isArray(state.save.restoredChapters)) state.save.restoredChapters = [];
        const maxEra = eraOfLevel""", """        if (!Array.isArray(state.save.restoredChapters) || state.save.v6 !== 1) { state.save.restoredChapters = []; state.save.v6 = 1; }
        const maxEra = eraOfLevel""")

# ================= v7: 실수 3번 · 힌트 3번 · 실패/이어하기 =================
rep("""      const prevErr = evaluateBoard().errorCount;
      pushUndo();
      clearHintBanner();""", """      if (shapeId !== null && !state.noteMode && state.board[r][c] !== shapeId && shapeId !== state.puzzle.solution[r][c]) {
        registerMistake(r, c);
        return;
      }
      const prevErr = evaluateBoard().errorCount;
      pushUndo();
      clearHintBanner();""")
rep("""    function triggerSmartHint() {
      if (state.solved) return;""", """    function triggerSmartHint() {
      if (state.solved) return;
      if (state.hintsUsed >= hintMax()) { Sound.error(); showToast(hintMax() ? `이 판의 힌트 ${hintMax()}번을 모두 썼어요` : '이 판에서는 힌트를 쓸 수 없어요', 'warn'); return; }""")
rep("""    function fillHintCell() {
      if (!state.activeHintCell || state.solved) return;""", """    function fillHintCell() {
      if (!state.activeHintCell || state.solved) return;
      if (state.hintsUsed >= hintMax()) { Sound.error(); showToast(hintMax() ? `이 판의 힌트 ${hintMax()}번을 모두 썼어요` : '이 판에서는 힌트를 쓸 수 없어요', 'warn'); return; }""")
rep("""      document.getElementById('btn-go-home').addEventListener('click', () => { closeModal('modal-gameover'); showScreen('lobby'); });
      document.getElementById('btn-go-retry').addEventListener('click', () => {
        closeModal('modal-gameover');""", """      document.getElementById('btn-go-home').addEventListener('click', () => { closeModal('modal-gameover'); resolveFail(false); showScreen('lobby'); });
      document.getElementById('btn-go-continue').addEventListener('click', doContinue);
      document.getElementById('btn-go-retry').addEventListener('click', () => {
        closeModal('modal-gameover');
        if (!resolveFail(true)) return;""")
rep('    const HINT_FILL_COST = 50;', '    var HINT_FILL_COST = 50;')
rep("        isEnabled: () => enabled,", "        isEnabled: () => enabled,\n        suspend: () => { try { ctx && ctx.state === 'running' && ctx.suspend(); } catch (e) {} },\n        resume: () => { try { ctx && enabled && ctx.state === 'suspended' && ctx.resume(); } catch (e) {} },")
# ---- 조립 ----
head = part('head.html')
body = part('body.html')
# v5: 오늘의 퍼즐·자유 생성·보스·이어하기 버튼 제거, 순위표 추가, 최대 레벨 10000
def drop_listener(id_):
    global js
    key = f"      document.getElementById('{id_}').addEventListener("
    a = js.index(key)
    j = a + len(key) - 1          # addEventListener 의 '(' 위치
    depth = 0
    while True:
        ch = js[j]
        if ch == '(': depth += 1
        elif ch == ')':
            depth -= 1
            if depth == 0: break
        j += 1
    end = js.index(';', j) + 1
    if js[end] == '\n': end += 1
    js = js[:a] + js[end:]
for _id in ['btn-side-daily', 'btn-side-custom', 'btn-side-boss', 'btn-resume']:
    drop_listener(_id)
rep("      document.getElementById('btn-side-records').addEventListener('click', openRecordsModal);",
    "      document.getElementById('btn-side-records').addEventListener('click', openRecordsModal);\n      document.getElementById('btn-side-ranking').addEventListener('click', openRankingModal);\n      document.getElementById('btn-add-player').addEventListener('click', addProfile);\n      document.getElementById('input-new-player').addEventListener('keydown', e => { if (e.key === 'Enter') addProfile(); });")
js = js.replace("if (isNaN(v) || v < 1 || v > 9999) { showToast('1~9999 사이 숫자를 입력해 주세요!', 'warn'); return; }",
                "if (isNaN(v) || v < 1 || v > MAX_LEVEL) { showToast(`1~${MAX_LEVEL} 사이 숫자를 입력해 주세요.`, 'warn'); return; }")
js = js.replace("['modal-globe', 'modal-worldmap',", "['modal-ranking', 'modal-globe', 'modal-worldmap',")

COLOR_MAP = {
 '#2a2017':'#1d2b22','#a2402c':'#e0573f','#3d6b5f':'#3c9a4e','#94805f':'#7f907c','#7a5c3e':'#4f7a3f','#4a3a2a':'#3a4a3f',
 '#f9f3e4':'#ffffff','#b48a3c':'#e9a93a','#dccaa3':'#d6e3cf','#7d5d22':'#c27a12','#2f4560':'#2f6fa3','#6b4a86':'#7b5cc4',
 '#fbf1d6':'#fff4d6','#eadcbf':'#e6f0da','#fbf6ea':'#f6fbef','#fffcf4':'#ffffff','#fffaf0':'#ffffff','#d3c3a1':'#cfe2bd',
 '#9fb39a':'#9fd0e6','#7a2a1c':'#8a3a10','#fff4ec':'#ffffff','#c99a36':'#f6c453','#6b4612':'#b8740f','#fbf3e1':'#ffffff',
 '#e8dcc0':'#e6f2fa','#d9b968':'#ffd36b',
 'rgba(42,32,23,0.78)':'rgba(29,43,34,0.8)','rgba(249,243,228,0.9)':'rgba(255,255,255,0.92)','rgba(249,243,228,0.92)':'rgba(255,255,255,0.92)',
 'rgba(249,243,228,0.55)':'rgba(255,255,255,0.6)','rgba(162,64,44,':'rgba(224,87,63,','rgba(74,58,42,0.2)':'rgba(40,80,50,0.16)',
}
body_js = body + '\x00' + js
for k, v in COLOR_MAP.items():
    body_js = body_js.replace(k, v)
body, js = body_js.split('\x00')
html = head + '\n' + body + '  <!-- 지구본: d3-geo/topojson (ISC) + Natural Earth 한국 관점 국경 (퍼블릭 도메인) -->\n  <script src="assets/geo/geolib.js"></script>\n  <script src="assets/geo/world.js"></script>\n  <!-- ===================== 애플리케이션 로직 ===================== -->\n  <script>\n' + js + '</script>\n</body>\n</html>\n'
OUT.mkdir(exist_ok=True)
(OUT / 'pre.html').write_text(html, encoding='utf-8')
print('ok', len(html))
