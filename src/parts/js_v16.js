    /* =========================================================================
     * v16: 열 가지 퍼즐이 장소마다 돌아가는 여행 — 레벨·하트·힌트·카드·저장을 새 퍼즐(PZ)에 연결
     *   어느 레벨이 어떤 퍼즐인지는 js_plan.js 의 PLAN. 종류가 'sum' 이면 예전 합계 퍼즐 코드가 그대로 돈다.
     *   새 퍼즐의 state.puzzle 은 { kind, lv, data, size … } 모양이고, 칸 상태는 PZ 가 갖는다.
     *   V16 은 언제나 참. 예전 10,000판 구성은 검사(run_all.py)에서만 window.__LEGACY__ 로 켠다.
     * ========================================================================= */
    var PZ_SUM = { n: '합계 퍼즐', d: '유물의 꼭짓점을 더해 줄 끝 숫자에 맞춰요.' };
    // 퍼즐 화면 위 한 줄에 들어가는 짧은 목표 (320px 폭에서도 한 줄)
    var PZ_GOAL = { slide: '세로줄마다 같은 유물로', cut: '합이 같은 덩어리로 나누기', flip: '모두 금빛으로', slab: '조각을 끼워 합 맞추기', ten: '이어서 10 만들기', path: '밟은 유물의 합 맞추기', rot: '가로줄마다 같은 유물로', val: '유물의 숫자 찾기', mag: '모든 줄의 합을 같게' };
    var pzInfo = k => k === 'sum' ? PZ_SUM : PZ.M[k];
    var kindOf = lv => V16 ? PLAN.kind[Math.max(1, Math.min(MAX_LEVEL, lv))] : 'sum';
    var pzOn = () => !!(state.puzzle && state.puzzle.kind);
    var PZ_MISS = ['slide', 'rot', 'flip', 'path', 'slab', 'val', 'mag'];   // 실수가 생길 수 있는 퍼즐
    var _boards = {};
    function boardText(k, i) { const a = _boards[k] || (_boards[k] = BOARDS[k].split('\n')); return a[i % a.length]; }
    function pzStub(lv, from) {
      const src = from || lv, kind = PLAN.kind[src], data = PZ.read(kind, boardText(kind, PLAN.idx[src]));
      return { kind, lv, from: src, data, size: PZ.size(kind, data), rules: {}, shapes: [], fixed: [], solution: [], rowTargets: [], colTargets: [], cages: [], links: [], inequalities: [],
        blindRows: new Set(), blindCols: new Set(), rowParity: [], colParity: [], isBoss: !!bossOf(lv), maxLives: 3 };
    }
    // 합계 퍼즐은 예전 10,000판 난이도 곡선에서 알맞은 자리를 빌려 씀 (처음 10판은 쉬운 4×4, 끝은 6×6)
    function sumCurve(lv) {
      const i = PLAN.idx[lv], u = Math.min(1, PLAN.diff[lv] / 1.1);
      return Math.min(CURVE_MAX, Math.round(u < 0.1 ? 12 + u * 3880 : u < 0.5 ? 400 + (u - 0.1) * 10000 : 4700 + (u - 0.5) * 10400) + (i * 7) % 40);
    }
    // 막혔을 때 바꿔 풀 판: 앞에서 만난 다른 퍼즐 가운데 조금 쉬운 것
    function altLevel(lv) {
      if (bossOf(lv)) return 0;
      const d = PLAN.diff[lv] * 0.75, best = [];
      for (let v = 1; v < lv; v++) { const k = PLAN.kind[v]; if (k !== 'sum' && k !== PLAN.kind[lv]) best.push([Math.abs(PLAN.diff[v] - d), v]); }
      best.sort((a, b) => a[0] - b[0]);
      return best.length ? best[hashSeed(`ALT_${lv}`) % Math.min(6, best.length)][1] : 0;
    }

    /* ---------- 예전 기록 옮기기: 장소·골드·카드·장비는 그대로, 레벨 번호와 별만 새 구성에 맞춤 ---------- */
    // v16 때의 장소별 판 수 (6 · 8 · 10 · 11 · 12판)
    function v16Table() { const len = [0], start = [0]; let lv = 1; for (let e = 1; e <= CHAPTERS.length; e++) { const n = e === 1 ? 6 : e === 2 ? 8 : e <= 60 ? 10 : e <= 130 ? 11 : 12; len.push(n); start.push(lv); lv += n; } return { len, start }; }
    function migrate17() {
      const s = state.save;
      if (!V16 || s.v17) return;
      const had = Object.keys(s.clearedLevels || {}).length > 0;
      if (had) {
        try { localStorage.setItem(s.v16 ? 'shape_matrix_backup_v16' : 'shape_matrix_backup_v15', localStorage.getItem(STORAGE_KEY) || ''); } catch (e) { /* 무시 */ }
        const T = s.v16 ? v16Table() : oldEraTable(), old = s.clearedLevels, now = {};
        let stars = 0, top = 0;
        for (let e = 1; e <= CHAPTERS.length; e++) {
          let n = 0, st = 0;
          for (let i = 0; i < T.len[e]; i++) { const r = old[T.start[e] + i]; if (r) { n++; st += r.stars || 1; } }
          if (!n) continue;
          const c = n >= T.len[e] ? PLAN.len[e] : Math.floor(PLAN.len[e] * n / T.len[e]), avg = Math.max(1, Math.min(3, Math.round(st / n)));
          for (let i = 0; i < c; i++) { const lv = PLAN.start[e] + i; now[lv] = { stars: avg }; stars += avg; top = Math.max(top, lv); }
          if (!c) top = Math.max(top, PLAN.start[e] - 1);
        }
        s.clearedLevels = now; s.stars = stars; s.highestCleared = top; state.selectedLevel = Math.min(MAX_LEVEL, top + 1);
        s.fails = {}; s.ms = {};
        Object.keys(now).forEach(lv => { const e = eraOfLevel(+lv); s.ms[e] = 9; });   // 지나온 장소의 보급 상자는 다시 주지 않음
        const p = s.pend; if (p) { delete p.s; delete p.u; if (p.j && eraOfLevel(state.selectedLevel) !== p.j[1]) delete p.j; }
        if (!s.tips) s.tips = {};
        s.showV16 = 1;
      }
      clearSession();   // 풀던 판은 레벨 구성이 달라 이어 갈 수 없음
      s.v16 = s.v17 = 1;
      persistSave();
    }

    if (V16) (function () {
      const $ = id => document.getElementById(id);

      /* ---- 레벨 구성 ---- */
      let near = null;   // 합계 곡선 자리 → 실제 레벨
      const real = lv => near && near.v === lv ? near.lv : lv;
      const last = lv => PLAN.pos[lv] === PLAN.len[eraOfLevel(lv)];
      const _boss = bossOf;
      bossOf = function (x) {
        const lv = real(x);
        if (!lv || lv < 1 || lv > MAX_LEVEL || !last(lv)) return null;
        if (PLAN.kind[lv] !== 'sum') return { id: 'place', name: '보스 판', desc: '이곳에서 가장 어려운 판', cfg: null };
        return _boss((1000 + (hashSeed(`SB_${lv}`) % 800)) * 10);
      };
      isRest = () => false;
      isLucky = lv => lv > 8 && !last(lv) && hashSeed(`LUCKY16_${lv}`) % 30 === 0;
      specialOf = function (x) {
        const lv = real(x);
        if (!lv || lv > MAX_LEVEL || eraOfLevel(lv) < 3 || PLAN.pos[lv] !== 6) return null;
        const k = PLAN.kind[lv], h = hashSeed(`SP16_${lv}`) % 2;
        return ['slide', 'rot', 'flip', 'sum'].includes(k) ? (h ? 'attack' : 'gold') : 'gold';
      };
      const _hmx = hintMax;
      hintMax = function () { return state.mode === 'campaign' && state.sessionMeta && bossOf(state.sessionMeta.level) ? Math.min(1, _hmx()) : _hmx(); };   // 보스 판은 힌트 1번
      cardLevel = lv => eraOfLevel(lv) >= 3 && !state.save.clearedLevels[lv] && [3, 7].includes(PLAN.pos[lv]) && !bossOf(lv);
      gatePoints = () => [];   // 관문은 여행에서 뺌
      /* v19: 놀이 탭 없앰. 그림 맞추기와 장소 퀴즈는 박물관에서. 네 게임(js_subgames)은 뒤쪽 장소의 작업으로 쓰려고 코드만 남김 */
      TABS.splice(TABS.indexOf('play'), 1);
      const _rt19 = renderTab;
      renderTab = function () {
        _rt19.apply(this, arguments);
        if (state.screen !== 'lobby' || !state.save || curTab() !== 'museum') return;
        const q = quizPool().length;
        document.getElementById('play-jig-sub').textContent = `다녀온 곳 ${visitedEras().filter(e => getEraMeta(eraStart(e)).full).length}곳`;
        document.getElementById('play-quiz-sub').textContent = q >= 3 ? '5문제 풀기' : `3곳을 끝내면 열려요`;
        document.getElementById('btn-play-quiz').classList.toggle('off', q < 3);
      };
      window.addEventListener('DOMContentLoaded', () => {
        const m = document.getElementById('museum-play');
        ['btn-play-jig', 'btn-play-quiz'].forEach(i => m.appendChild(document.getElementById(i)));
        m.classList.remove('hidden'); document.getElementById('tabbar').classList.add('four');
      });
      const _glc = getLevelConfig;
      getLevelConfig = function (lv) {
        if (kindOf(lv) === 'sum') {
          near = { v: sumCurve(lv), lv };
          try { const c = _glc(near.v); c.level = near.v; c.eraMeta = getEraMeta(lv); c.isBoss = !!bossOf(near.v); return c; } finally { near = null; }
        }
        return { kind: kindOf(lv), level: lv, size: 4, rules: {}, shapes: [], initialGivens: 0, eraMeta: getEraMeta(lv), isBoss: !!bossOf(lv) };
      };
      let wantAlt = 0;
      const _gen = generateUniquePuzzle;
      generateUniquePuzzle = function (cfg) { return cfg.kind ? pzStub(cfg.level, wantAlt) : _gen.apply(this, arguments); };
      chapterRuleSummary = e => ({ sizes: [], shapes: [], rules: PLAN.mix[e].map(k => pzInfo(k).n) });
      const _time = timeLimitFor;
      timeLimitFor = function (lv, p) {
        if (!p || !p.kind) return _time.apply(this, arguments);
        const n = PZ.steps(p.kind, p.data), t = { slide: 40 + 35 * n, rot: 40 + 35 * n, flip: 40 + 25 * n, ten: 60 + 20 * n, cut: 60 + 6 * p.size * p.size, slab: 90 + 30 * n, path: 60 + 10 * n, val: 150, mag: 60 + 15 * n }[p.kind];
        return Math.ceil(t / 10) * 10;
      };

      /* ---- 별 조건 ---- */
      const _goal = starGoalOf, _met = starGoalMet;
      starGoalOf = function (lv, p) {
        if (!p || !p.kind) return _goal(V16 && kindOf(lv) === 'sum' ? sumCurve(lv) : lv, p);
        const h = hashSeed(`G16_${lv}`) % 2;
        if (['slide', 'rot', 'flip'].includes(p.kind) && h) return { type: 'moves', limit: p.data.k + 1, label: `${p.data.k + 1}번 안에` };
        if (['path', 'slab', 'val', 'mag'].includes(p.kind) && h) return { type: 'nomiss', label: '실수 0번' };
        return { type: 'nohint', label: '힌트 없이' };
      };
      starGoalMet = function (g) {
        if (state.sessionMeta && state.sessionMeta.alt) return false;
        if (g && g.type === 'moves') return !state.usedContinue && !(curCard() && CARDS[curCard()].g === 'help') && PZ.moves() <= g.limit;
        return _met(g);
      };

      /* ---- 판 열기 ---- */
      const _igs = initGameSession;
      initGameSession = function (p, title, sub, bg, meta, restore) {
        const sg = $('screen-game'), a = [...arguments];
        sg.classList.toggle('pz-on', !!p.kind);
        PZ.close();
        if (!p.kind) { if (meta && meta.mode === 'campaign' && !restore) a[2] = `${PZ_SUM.n} · ${sub}`; return _igs.apply(this, a); }
        p.solution = Array.from({ length: p.size }, () => Array(p.size).fill(null)); p.fixed = [];
        if (meta) { a[4] = { ...meta }; if (!restore) delete a[4].ps; if (wantAlt) a[4].alt = wantAlt; }
        if (!restore) a[2] = `${PZ.M[p.kind].n}${sub ? ' · ' + sub : ''}`;
        const r = _igs.apply(this, a), m = state.sessionMeta;
        p.fixed = [];
        PZ.open(p, restore && meta ? meta.ps : null, {
          give: restore ? 0 : (curCard() === 'scout' ? 2 : 0) + (state.mode === 'campaign' && m && !m.alt ? easeFor(m.level) + gearLv('compass') : 0),
          win: () => { renderGameTools(); handleVictory(); },
          miss: t => { state.missText = t; registerMistake(-1, -1); state.missText = ''; }
        });
        renderGameUI(); saveSession();
        // 처음 만나는 퍼즐이면 방법부터
        if (!state.save.tips['pz_' + p.kind]) { state.save.tips['pz_' + p.kind] = 1; persistSave(); openPzHow(true); }
        return r;
      };
      const _ser = serializePuzzle, _des = deserializePuzzle, _save = saveSession;
      serializePuzzle = p => p.kind ? { kind: p.kind, lv: p.lv, from: p.from } : _ser(p);
      deserializePuzzle = o => o.kind ? pzStub(o.lv, o.from !== o.lv ? o.from : 0) : _des(o);
      saveSession = function () {
        if (pzOn()) { if (!PZ.on(state.puzzle) || !state.sessionMeta) return; state.sessionMeta.ps = PZ.save(); }
        return _save.apply(this, arguments);
      };

      /* ---- 그리기 ---- */
      const _ui = renderGameUI, _tools = renderGameTools, _board = renderGameBoard;
      renderGameUI = function () {
        if (!pzOn()) return _ui.apply(this, arguments);
        $('game-rule-chips').textContent = PZ_GOAL[state.puzzle.kind];
        $('btn-verify-strict').classList.add('hidden');
        renderGameTools(); renderGameBoard();
      };
      renderGameTools = function () {
        if (!pzOn()) return _tools.apply(this, arguments);
        $('game-coins-box').textContent = `${state.save.coins.toLocaleString()}G`;
        v6UpdateGameRow();
        if (PZ.on(state.puzzle)) PZ.redraw();
      };
      renderGameBoard = function () {
        if (!pzOn()) return _board.apply(this, arguments);
        const el = $('game-err-box'), max = missMax(), left = Math.max(0, max - state.mistakes);
        el.innerHTML = [...Array(max).keys()].map(i => `<i class="${i < left ? '' : 'off'}"></i>`).join('') + `기회 ${left}번`;
        el.classList.toggle('low', left <= 1);
        el.classList.toggle('hidden', !PZ_MISS.includes(state.puzzle.kind));
        $('game-hearts-box').classList.add('hidden');
      };

      /* ---- 힌트: 한 번 누르면 이유(1번 씀), 한 번 더 누르면 적용 ---- */
      const _hint = triggerSmartHint, _fill = fillHintCell, _label = updateHintFillLabel, _undo = performUndo;
      triggerSmartHint = function () {
        if (!pzOn()) return _hint.apply(this, arguments);
        if (state.solved) return;
        if (PZ.pending()) return fillHintCell();
        if (hintLimitHit()) return;
        const t = PZ.hint();
        if (!t) { showToast('지금 놓인 것을 조금 되돌린 뒤 다시 눌러 주세요.', 'info'); return; }
        state.hintsUsed++;
        Sound.hint();
        $('game-hint-text').textContent = t; $('hint-fill-label').textContent = '적용';
        $('game-hint-banner').classList.remove('hidden'); $('screen-game').classList.add('pz-tip');
        renderGameTools(); PZ.fit(); saveSession();
      };
      fillHintCell = function () { if (!pzOn()) return _fill.apply(this, arguments); if (PZ.pending()) { PZ.apply(); if (!state.solved) PZ.fit(); } };
      updateHintFillLabel = function () { if (!pzOn()) return _label.apply(this, arguments); };
      performUndo = function () { return pzOn() ? PZ.undo() : _undo.apply(this, arguments); };
      const _in = inputShape, _cc = handleCellClick, _redo = performRedo;
      inputShape = function () { if (!pzOn()) return _in.apply(this, arguments); };
      handleCellClick = function () { if (!pzOn()) return _cc.apply(this, arguments); };
      performRedo = function () { if (!pzOn()) return _redo.apply(this, arguments); };

      /* ---- 방법 창 ---- */
      openPzHow = function (first) {
        const k = state.puzzle.kind, m = PZ.M[k], lv = (state.sessionMeta || {}).level, alt = !first && state.mode === 'campaign' && !state.sessionMeta.alt && altLevel(lv);
        $('pzh-title').textContent = m.n;
        $('pzh-text').innerHTML = (typeof m.how === 'function' ? m.how(state.puzzle.data) : m.how) + (m.tip ? `<br><br><b>요령</b> ${m.tip}` : '')
          + (first && PZ_MISS.includes(k) ? `<br><br>${['slide', 'rot', 'flip'].includes(k) ? '정해진 횟수 안에 못 풀면' : '다 채웠는데 틀리면'} 기회가 1번 줄어요.` : '');
        const b = $('btn-pzh-alt');
        b.classList.toggle('hidden', !alt);
        b.onclick = () => { closeModal('modal-pzhow'); wantAlt = alt; try { _cardPick = { lv, card: null }; startCampaignLevel(lv, true); } finally { wantAlt = 0; } showToast('다른 퍼즐로 바꿨어요. 이 판은 ★ 2개까지예요.', 'info'); };
        $('btn-pzh-go').textContent = first ? '시작하기' : '계속하기';
        openModal('modal-pzhow');
      };
      const _amo = anyModalOpen;
      anyModalOpen = function () { return _amo() || !$('modal-pzhow').classList.contains('hidden'); };

      /* ---- 모험 카드: 새 퍼즐에 맞지 않는 카드는 빼고 '망설임 없는 손'을 넣음 ---- */
      CARDS.steady = { g: 'goal', ico: 'shield', name: '망설임 없는 손', cond: '되돌리기 없이 풀기', gain: '성공하면 모래시계 1개' };
      const _offer = cardOffer;
      cardOffer = function (lv) {
        const k = kindOf(lv), bad = k === 'sum' ? ['steady'] : ['veil', 'flow', ...(PZ_MISS.includes(k) ? [] : ['glass', 'guard'])];
        const t = failCount(lv), pick = (g, i) => { const ks = Object.keys(CARDS).filter(x => CARDS[x].g === g && !bad.includes(x)); return ks[hashSeed(`CARD_${lv}_${t}_${i}`) % ks.length]; };
        return [pick('risk', 0), pick('help', 1), pick('goal', 2)];
      };
      const _ocp = openCardPick;
      openCardPick = function (lv) {
        const sc = CARDS.scout; sc.gain = kindOf(lv) === 'sum' ? '처음 유물 2개 더' : '앞의 몇 수를 미리 놓아 줘요';
        CARDS.glass.cond = kindOf(lv) === 'sum' ? '실수 1번이면 실패' : '기회가 1번뿐이에요';
        _ocp.apply(this, arguments);
        $('card-title').textContent = `레벨 ${lv} · ${pzInfo(kindOf(lv)).n}`;
      };

      /* ---- 합계 퍼즐을 처음 만나면 예전 연습 판부터 ---- */
      let afterTut = 0;
      const _scl = startCampaignLevel, _tend = tutEnd;
      startCampaignLevel = function (lv, force) {
        if (kindOf(lv) === 'sum' && !state.save.tut10 && !pendJ()) { afterTut = lv; tutStart(); return; }
        return _scl.apply(this, arguments);
      };
      tutEnd = function (done) {
        const lv = afterTut;
        if (!lv) return _tend.apply(this, arguments);
        afterTut = 0;
        state.save.highestCleared = state.save.highestCleared || 1;
        _tend(false); state.save.tut10 = true; persistSave();
        startCampaignLevel(lv, true);
      };
      const _guide = openGuideModal;
      openGuideModal = function (force) {
        if (force !== true) {   // 처음 실행: 안내자 인사 → 레벨 1
          if (state.save.highestCleared || state.save.hello16) return;
          state.save.hello16 = 1; persistSave();
          openModal('modal-hello');
          return;
        }
        return _guide.apply(this, arguments);
      };

      const _load = loadSave;
      loadSave = function () { const r = _load.apply(this, arguments); migrate17(); return r; };
      const _bg = v6UpdateGameRow;
      v6UpdateGameRow = function () {
        _bg.apply(this, arguments);
        if (pzOn() && !state.solved) { const g = currentStarGoal(); if (g && g.type === 'moves') $('game-goal-chip').style.opacity = PZ.moves() <= g.limit ? '' : '0.5'; }
      };
      const _home = renderHome;
      renderHome = function (era, lv) {
        _home.apply(this, arguments);
        if (!pendJ()) $('hm-when').textContent = `${era.era}번째 장소 · ${pzInfo(kindOf(lv)).n}`;
      };
      const _mt = renderMapTab;
      renderMapTab = function () { _mt.apply(this, arguments); $('map-level').textContent = `레벨 ${state.selectedLevel} · ${pzInfo(kindOf(state.selectedLevel)).n}`; };

      TIPS.special = ['특수판', '장소마다 6번째 판은 골드 러시(골드 3배)나 타임 어택(제한 시간)이에요. 화면 위에 표시돼요.'];
      TIPS.boss = ['보스 판', '장소마다 마지막 판은 그곳에서 가장 어려운 보스 판이에요. 힌트는 한 번만 쓸 수 있고, 이기면 골드 200을 더 받아요.'];
      TIPS.ease = ['막힌 판 도우미', '같은 판을 2번 실패하면 다음 도전부터 앞의 몇 수를 미리 놓아 드려요. 방법 버튼에서 다른 퍼즐로 바꿀 수도 있어요.'];
      TIPS.v17 = ['레벨이 새로 짜였어요', '이제 장소 한 곳이 10레벨이고, 뒤로 갈수록 판이 넓어지고 어려워져요. 지금까지 가 본 장소와 골드, 카드, 장비는 그대로이고, 레벨 번호와 별은 새 구성에 맞게 바뀌었어요.'];
    })();
    var openPzHow;

    window.addEventListener('DOMContentLoaded', () => {
      if (!V16) return;
      const $ = id => document.getElementById(id);
      PZ.bind();
      $('pz-hint').addEventListener('click', () => triggerSmartHint());
      $('pz-reset').addEventListener('click', () => { Sound.erase(); PZ.reset(); });
      $('pz-how').addEventListener('click', () => { Sound.click(); openPzHow(false); });
      $('btn-pzh-go').addEventListener('click', () => closeModal('modal-pzhow'));
      $('btn-hello-go').addEventListener('click', () => { closeModal('modal-hello'); startCampaignLevel(1, true); });
      $('btn-hello-later').addEventListener('click', () => closeModal('modal-hello'));
      if (state.save.showV16) { delete state.save.showV16; persistSave(); showTip('v17'); }
    });
