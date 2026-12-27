    /* =========================================================================
     * v12: 하단 탭(지도·놀이·홈·박물관·나) · 여행 포스터 홈 · 모래 발굴
     *      · 장소를 떠나는 순서(발굴 → 퀴즈 → 여정)를 저장해 앱을 닫아도 이어짐
     * ========================================================================= */
    ICONS.globe = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3.8 6 3.8 9s-.8 6-3.8 9c-3-3-3.8-6-3.8-9S9 6 12 3z"/>';
    ICONS.puzzle = '<path d="M4 8h4.2a2.3 2.3 0 1 1 4.6 0H17v4.2a2.3 2.3 0 1 1 0 4.6V21H4z"/>';
    ICONS.house = '<path d="M11 3.3a1.6 1.6 0 0 1 2 0l7.4 6a1.6 1.6 0 0 1 .6 1.25V19a2 2 0 0 1-2 2h-4.5v-5.500h-5V21H5a2 2 0 0 1-2-2v-8.450a1.600 1.600 0 0 1 .6-1.250z"/>';
    ICONS.museum = '<path d="M3 9l9-5.500L21 9zM5.500 9v8.500M10 9v8.500M14 9v8.500M18.500 9v8.500M3 20.500h18"/>';
    ICONS.person = '<circle cx="12" cy="8" r="4.300"/><path d="M4 20.500c.8-4 4-6 8-6s7.200 2 8 6"/>';

    /* ---------- 탭 ---------- */
    var TABS = ['map', 'play', 'home', 'museum', 'me'];
    // 아직 떠나지 않은 여정: 다음 장소의 이름·그림은 그림 맞추기 전까지 어디에도 보이지 않게
    function pendJ() { const p = (state.save || {}).pend; return p && p.j && eraOfLevel(state.selectedLevel) === p.j[1] ? p.j : null; }
    function shownEra() { const j = pendJ(); return getEraMeta(j ? eraStart(j[0]) : state.selectedLevel); }
    function curTab() { return state.tab || 'home'; }
    function setTab(name) {
      if (!TABS.includes(name)) name = 'home';
      state.tab = name;
      TABS.forEach(t => document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== name));
      document.getElementById('screen-lobby').dataset.tab = name;
      const bar = document.getElementById('tabbar');
      bar.classList.toggle('dark', name === 'home');
      bar.querySelectorAll('button').forEach(b => { if (b.dataset.go === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
      paintShell();
      window.scrollTo(0, 0);
      renderTab(true);
    }
    // 화면 아래 남는 자리와 상태 막대 색을 지금 화면에 맞춤
    function paintShell() {
      const lobby = state.screen === 'lobby', dark = lobby && curTab() === 'home';
      document.getElementById('tabbar').classList.toggle('hidden', !lobby);
      document.documentElement.dataset.shell = !lobby ? 'game' : dark ? 'home' : 'page';
      const m = document.querySelector('meta[name="theme-color"]');
      paintPlace();
      if (m) m.setAttribute('content', !lobby ? _theme.bg : dark ? _theme.deep : _theme.page);
    }
    function renderTab(moved) {
      if (state.screen !== 'lobby' || !state.save) return;
      const t = curTab();
      if (t === 'map') renderMapTab(moved);
      else if (t === 'play') renderPlayTab();
      else if (t === 'museum') { if (moved) renderCollection(); }
      else if (t === 'me') renderMeTab();
      renderTabDots();
    }
    function renderTabDots() {
      document.getElementById('tabdot-play').classList.toggle('hidden', !(state.save.pend || {}).s);
      document.getElementById('tabdot-me').classList.toggle('hidden', !(hasClaimableMission() || GEAR.some(g => gearBuyable(g))));
    }

    /* ---------- 홈: 여행 포스터 ---------- */
    function posterOf(m) { return m.full ? `assets/wonders2/${m.key}_poster.webp` : null; }
    function placeWhen(m) { const c = landmarkCountry(m.key); return `${m.date}, ${c ? c.name : m.place}`; }
    function homeLine(era, lv) {
      const s = state.save, done = chapterProgress(era.era);
      if (pendJ()) return ['다음 목적지로 떠날 준비가 됐어요'];
      if (energyNow().n < 1) return V16 ? ['하트가 없어요. 박물관에서 쉬었다 가요', () => setTab('museum')] : ['하트가 없어요. 놀이에서 쉬었다 가요', () => setTab('play')];
      if ((s.pend || {}).s) return ['관문이 기다리고 있어요', () => { Sound.click(); openGate(); }];
      const rec = s.clearedLevels[lv];
      if (rec) return [`이미 푼 판이에요 · ${'★'.repeat(rec.stars)}${rec.bestTime ? ' ' + formatTime(rec.bestTime) : ''}`];
      const b = bossOf(lv);
      if (b) return [`${josa(b.name, '이', '가')} 지키는 판이에요`];
      const sp = specialOf(lv);
      if (sp) return [`이번 판은 ${SPECIAL_INFO[sp].name}`];
      const nx = gatePoints(era.len).find(p => p > done);
      if (nx) return [`관문까지 ${nx - done}판`];
      return [`다음 목적지까지 ${Math.max(1, era.len - done)}판`];
    }
    function renderHome(era, lv) {
      era = shownEra();
      const src = posterOf(era), img = document.getElementById('poster-img');
      img.classList.toggle('hidden', !src);
      document.getElementById('poster-noart').classList.toggle('hidden', !!src);
      if (src && img.getAttribute('src') !== src) { img.setAttribute('src', src); img.alt = era.baseName; }
      document.getElementById('lobby-center-zone-name').classList.toggle('long', era.baseName.length > 7);
      document.getElementById('hm-when').textContent = placeWhen(era);
      document.getElementById('lobby-center-zone-name').textContent = era.baseName;
      const done = chapterProgress(era.era), st = document.getElementById('hm-steps');
      st.setAttribute('aria-label', `${era.len}판 중 ${done}판 완료`);
      st.innerHTML = `<i class="long"><b style="width:${done / era.len * 100}%"></b></i><span>${done} / ${era.len}</span>`;
      const [text, go] = homeLine(era, lv), line = document.getElementById('hm-line');
      line.innerHTML = `${text}${go ? ico('chevR', 'w-4 h-4') : ''}`;
      line.onclick = go || null; line.disabled = !go;
      const sess = loadSession();
      const going = sess && sess.meta && sess.meta.mode === 'campaign' && sess.meta.level === lv;
      document.getElementById('lobby-play-title').textContent = pendJ() ? '다음 목적지로 떠나기' : `레벨 ${lv} ${going ? '이어서' : '시작'}`;
      document.getElementById('btn-lobby-play').classList.toggle('boss', !pendJ() && !!bossOf(lv) && !state.save.clearedLevels[lv]);
      renderTabDots();
      paintShell();
    }

    /* ---------- 지도 ---------- */
    var _mapEra = 0;
    function renderMapTab(moved) {
      const lv = state.selectedLevel, era = shownEra(), rec = state.save.clearedLevels[lv];
      const img = document.getElementById('map-place-img');
      img.classList.toggle('hidden', !era.full);
      if (era.full) img.src = era.full;
      document.getElementById('map-place-name').textContent = era.baseName;
      document.getElementById('map-place-sub').textContent = `${chapterProgress(era.era)} / ${era.len}판 완료`;
      document.getElementById('map-level').textContent = `레벨 ${lv}`;
      document.getElementById('map-level-sub').textContent = rec ? `${'★'.repeat(rec.stars)}${rec.bestTime ? ' ' + formatTime(rec.bestTime) : ''}` : '아직 안 푼 판';
      const go = () => {
        if (curTab() !== 'map') return;
        if (lobbyGlobe) lobbyGlobe.resize();
        if (!lobbyGlobe || _mapEra !== era.era || moved) updateLobbyGlobe(era, !!_mapEra && _mapEra !== era.era);
        else lobbyGlobe.setPins(globePins(true));
        _mapEra = era.era;
      };
      requestAnimationFrame(go);
    }

    /* ---------- 놀이 ---------- */
    function visitedEras() {   // 그림을 이미 본 곳 (지금 장소 포함)
      const cur = shownEra().era, out = [];
      for (let e = 1; e <= CHAPTERS.length; e++) if (e === cur || chapterProgress(e) > 0) out.push(e);
      return out;
    }
    function quizPool() { return visitedEras().filter(e => chapterDone(e)); }
    function renderPlayTab() {
      const cur = shownEra(), seen = visitedEras().map(e => getEraMeta(eraStart(e))).filter(m => m.full);
      const pic = (id, m) => { const el = document.getElementById(id); el.classList.toggle('hidden', !m); if (m) el.src = m.full; };
      pic('dig-card-img', cur.full ? cur : seen[seen.length - 1]);
      pic('play-jig-img', seen[seen.length - 1]);
      document.getElementById('play-jig-sub').textContent = `다녀온 곳 ${seen.length}곳의 그림`;
      const q = quizPool();
      pic('play-quiz-img', q.length ? seen.find(m => m.era === q[0]) : seen[0]);
      document.getElementById('play-quiz-sub').textContent = q.length >= 3 ? `다녀온 ${q.length}곳에서 5문제` : `장소 3곳을 모두 풀면 열려요 (${q.length}/3)`;
      document.getElementById('btn-play-quiz').classList.toggle('off', q.length < 3);
      const d = state.save.dig || {}, r = document.getElementById('dig-record');
      r.textContent = d.w ? `모두 찾은 횟수 ${d.w}번` : '모래를 7번 쓸어 유물 3개를 찾아요';
    }
    function openPickJigsaw() {
      Sound.click();
      const list = visitedEras().map(e => getEraMeta(eraStart(e))).filter(m => m.full).reverse();
      document.getElementById('pick-list').innerHTML = list.map(m => `<button class="atlas-card" onclick="closeModal('modal-pick');openJigsaw(${m.era})">
        <img src="${m.full}" alt="" loading="lazy" draggable="false" class="atlas-img" /><span class="block px-2.5 py-2 text-[0.9375rem] font-bold truncate">${m.baseName}</span></button>`).join('');
      openModal('modal-pick');
    }
    // 장소 퀴즈 5문제 (보상 없음)
    var _quizRun = null;
    function startQuizRun() {
      const pool = quizPool();
      if (pool.length < 3) { showToast('장소 3곳을 모두 풀면 열려요', 'info'); return; }
      Sound.click();
      const list = [];
      while (list.length < 5) list.push(...shuffleArr(pool.slice(), Math.random));
      _quizRun = { list: list.slice(0, 5), i: 0, ok: 0 };
      nextQuizRun();
    }
    function nextQuizRun() {
      const q = _quizRun;
      if (q.i >= q.list.length) {
        _quizRun = null;
        closeModal('modal-quiz');
        showToast(`5문제 가운데 ${q.ok}개를 맞혔어요`, q.ok >= 3 ? 'success' : 'info');
        return;
      }
      openPlaceQuiz(q.list[q.i++]);
      document.getElementById('quiz-title').textContent = `장소 퀴즈 ${q.i} / 5`;
      document.getElementById('btn-quiz-stop').classList.remove('hidden');
    }

    function showQuizNext() { requestAnimationFrame(() => document.getElementById('btn-quiz-next').scrollIntoView({ block: 'nearest' })); }

    /* ---------- 나 ---------- */
    function renderMeTab() {
      const s = state.save, xs = xpState(), need = xpNeed(xs.L);
      document.getElementById('me-name').textContent = myName();
      document.getElementById('me-title').textContent = `${expTitle(xs.L)} · 탐험가 레벨 ${xs.L}`;
      document.getElementById('me-xp').style.width = `${Math.round(xs.x / need * 100)}%`;
      document.getElementById('me-xp-text').textContent = `다음 레벨까지 경험치 ${need - xs.x}`;
      document.getElementById('me-stats').innerHTML = [['최고 레벨', Math.max(1, s.highestCleared)], ['완성한 곳', (s.restoredChapters || []).length], ['모은 별', s.stars], ['최고 연속', s.bestCombo || 0]]
        .map(([l, v]) => `<div><b class="tabular-nums">${v.toLocaleString()}</b><span>${l}</span></div>`).join('');
      updateExpBadge();
    }

    /* ---------- 모래 발굴 ----------
     * 7×7칸에 유물 3개. 한 번 쓸면 십자 5칸이 걷히고, 쓴 칸에는 '아직 못 찾은 유물 가운데 가장 가까운 것'까지의 칸 수가 보인다.
     * 7번 안에 다 찾을 확률(모의 300판): 아무 데나 16% · 대충 68% · 꼼꼼히 82% */
    var DIG_N = 7, DIG_TRIES = 7;
    var _dig = null;
    function digDist(a, b) { return Math.abs(Math.floor(a / DIG_N) - Math.floor(b / DIG_N)) + Math.abs(a % DIG_N - b % DIG_N); }
    function openDig() {   // v13부터 놀이 탭 전용 (기록만, 보상 없음)
      const cells = shuffleArr([...Array(DIG_N * DIG_N).keys()], Math.random).slice(0, 3);
      const ids = shuffleArr(ALL_SHAPE_IDS.slice(), Math.random).slice(0, 3);
      _dig = { t: cells.map((k, i) => [k, ids[i]]), open: {}, taps: [], left: DIG_TRIES, over: false };
      const m = shownEra(), img = document.getElementById('dig-under');
      img.classList.toggle('hidden', !m.full);
      if (m.full) img.src = m.full;
      const box = document.getElementById('dig-cells');
      box.innerHTML = Array.from({ length: DIG_N * DIG_N }, (_, i) => `<button data-i="${i}" class="s${(i * 7 + Math.floor(i / DIG_N) * 3) % 3}" aria-label="${Math.floor(i / DIG_N) + 1}행 ${i % DIG_N + 1}열"></button>`).join('');
      openModal('modal-dig');
      document.getElementById('modal-dig').scrollTop = 0;
      renderDig();
    }
    function digFound() { return _dig.t.filter(([k]) => _dig.open[k]).length; }
    function digTap(i) {
      const d = _dig;
      if (!d || d.over || d.open[i]) return;
      const before = digFound();
      for (let k = 0; k < DIG_N * DIG_N; k++) if (digDist(k, i) <= 1) d.open[k] = 1;
      d.taps.push(i); d.left--;
      const got = digFound();
      if (got > before) { Sound.place(); chime(523.25 + got * 130); } else Sound.step();
      if (got === 3 || !d.left) endDig(got === 3);
      renderDig();
    }
    function endDig(win) {
      const d = _dig, s = state.save, rec = s.dig || (s.dig = { n: 0, w: 0, best: 0 });
      d.over = true;
      rec.n++;
      if (win) { rec.w++; rec.best = Math.max(rec.best, d.left); Sound.win(); }
      persistSave();
    }
    function renderDig() {
      const d = _dig, got = digFound(), rest = d.t.filter(([k]) => !d.open[k]);
      document.getElementById('dig-left').textContent = d.left;
      document.getElementById('dig-got').textContent = `${got} / 3`;
      let title = '유물 3개를 찾아요', desc = '아무 칸이나 눌러 모래를 쓸어 보세요.';
      if (d.over && got === 3) { title = '모두 찾았어요'; desc = d.left ? `기회를 ${d.left}번 남겼어요.` : '마지막 한 번에 찾아냈어요.'; }
      else if (d.over) { title = got === 2 ? '하나 남았어요' : '아깝네요'; desc = `유물 ${3 - got}개가 모래 속에 남아 있었어요.`; }
      else if (got) { title = `${got}개 찾았어요`; desc = '숫자는 이제 남은 유물까지의 거리예요.'; }
      else if (d.taps.length) { title = '숫자를 살펴보세요'; desc = '숫자가 겹치는 곳을 떠올려 다음 칸을 골라요.'; }
      document.getElementById('dig-title').textContent = title;
      document.getElementById('dig-desc').textContent = desc;
      document.querySelectorAll('#dig-cells button').forEach((b, i) => {
        const r = d.t.find(([k]) => k === i), op = !!d.open[i], miss = d.over && r && !op;
        b.classList.toggle('open', op); b.classList.toggle('miss', !!miss);
        b.innerHTML = r && (op || miss) ? renderRelicSVG(r[1], 'dig-relic') : rest.length && d.taps.includes(i) ? String(Math.min(...rest.map(([k]) => digDist(k, i)))) : '';
      });
      document.getElementById('dig-help').classList.toggle('hidden', d.over);
      document.getElementById('dig-end').classList.toggle('hidden', !d.over);
      document.getElementById('btn-dig-again').classList.remove('hidden');
      document.getElementById('btn-dig-done').textContent = '닫기';
    }
    function closeDig() {
      if (!_dig) return;
      _dig = null;
      closeModal('modal-dig');
      if (state.screen === 'lobby') { renderLobby(); renderTab(); }
    }

    /* ---------- 장소를 떠나는 순서: 관문 또는 대결(v13) → 퀴즈 → 여정. 하나 끝날 때마다 지워서, 앱을 닫아도 남은 것부터 이어짐 ---------- */
    function runPending(fn, home) {
      const p = state.save.pend || {};
      const drop = (k, next) => () => { if (state.save.pend) delete state.save.pend[k]; persistSave(); next(); };
      state.pendingJourney = null; state.pendingQuiz = null;
      const j = pendJ(), gate = p.s && !home && state.gateFresh;
      state.gateFresh = false;
      const s3 = () => { if (j) playJourney(j[0], j[1], drop('j', fn)); else fn(); };
      const s2 = () => { if (p.q && (j || !p.j)) openPlaceQuiz(p.q, drop('q', s3)); else s3(); };
      const s1 = () => { if (p.u && j) openDuel(s2); else s2(); };
      if (gate) openGate(s1); else s1();   // 홈으로 갈 때는 관문을 남겨 두고 홈에서 알려 줌
    }

    /* ---------- 기존 함수 확장 ---------- */
    (function () {
      const _ss = showScreen;
      showScreen = function (name) {
        _ss.apply(this, arguments);
        if (state.screen === 'lobby') setTab('home'); else paintShell();
      };
      const _rl = renderLobby;
      renderLobby = function () { _rl.apply(this, arguments); if (state.screen === 'lobby' && curTab() === 'map') renderMapTab(false); };
      const _cm = closeModal;
      closeModal = function (id) {
        _cm.apply(this, arguments);
        if (state.screen !== 'lobby' || !state.save || id === 'modal-dig') return;
        if (curTab() === 'home') renderLobby(); else if (curTab() === 'museum') { if (id === 'modal-quiz' || id === 'modal-worldmap') renderCollection(); renderTabDots(); } else renderTab(false);
      };
      // 떠나지 않은 여정이 있으면 어디서 시작하든 여정부터
      const _scl = startCampaignLevel;
      startCampaignLevel = function (lv) {
        const j = pendJ(), a = arguments;
        if (j && eraOfLevel(lv) === j[1] && energyNow().n > 0) { runPending(() => _scl.apply(null, a), true); return; }
        return _scl.apply(this, a);
      };
      const _ev = eraVisibility;
      eraVisibility = function (e) { const p = (state.save || {}).pend; return p && p.j && p.j[1] === e ? 'next' : _ev(e); };
      const _gp = globePins;
      globePins = function () { const p = (state.save || {}).pend; const L = _gp.apply(this, arguments); return p && p.j ? L.filter(x => x.era !== p.j[1]) : L; };
      const _uh = updateHud;
      let hadHeart = null;
      updateHud = function () {
        _uh.apply(this, arguments);
        if (!state.save) return;
        const h = energyNow().n > 0;
        if (hadHeart !== null && h !== hadHeart && state.screen === 'lobby' && curTab() === 'home') { hadHeart = h; renderLobby(); }
        hadHeart = h;
      };
      const _hv = handleVictory;
      handleVictory = function () {
        const camp = state.mode === 'campaign', e = getEraMeta(state.selectedLevel).era;
        _hv.apply(this, arguments);
        if (!camp) return;
        const p = state.save.pend || (state.save.pend = {});
        if (state.pendingQuiz) p.q = state.pendingQuiz;
        const pj = state.pendingJourney;
        if (pj && !chapterProgress(pj.to)) p.j = [pj.from, pj.to];   // 이미 가 본 곳이면 여정을 다시 보여 주지 않음
        else if (pj && !state.pendingQuiz) document.getElementById('btn-vic-next').textContent = `다음 레벨 (${state.selectedLevel})`;
        persistSave();
      };
      // 놀이 탭 퀴즈: 보상·기록 없이 맞힌 수만 셈
      const _aq = answerQuiz;
      answerQuiz = function (z, pick) {
        const done = document.getElementById('quiz-opts').dataset.locked === '1';
        if (!_quizRun || done) {
          _aq.apply(this, arguments);
          const p = state.save.pend;
          if (!done && p && p.q === z.e) { delete p.q; persistSave(); }   // 답한 뒤 앱을 다시 열어도 보상을 다시 받지 못하게
          showQuizNext();
          return;
        }
        const s = state.save, keep = [s.coins, JSON.stringify(s.quiz || {}), JSON.stringify(s.quizTries || {})];
        _aq.apply(this, arguments);
        s.coins = keep[0]; s.quiz = JSON.parse(keep[1]); s.quizTries = JSON.parse(keep[2]);
        persistSave();
        const ok = pick === z.answer;
        if (ok) _quizRun.ok++;
        document.getElementById('quiz-result').innerHTML = `<b class="text-[${ok ? '#1f7a3d' : '#c8401f'}]">${ok ? '맞았어요' : `정답은 ${escapeHtml(z.answer)}`}</b><br><span class="text-[var(--ink-2)]">${z.m.desc}</span>`;
        document.getElementById('btn-quiz-next').textContent = _quizRun.i < 5 ? '다음 문제' : '결과 보기';
        showQuizNext();
      };
      const _qf = quizFor;
      quizFor = function (e) {
        if (!_quizRun) return _qf(e);
        const s = state.save, t = s.quizTries;   // 놀이 탭에서는 할 때마다 다른 문제
        s.quizTries = { [e]: Math.floor(Math.random() * 1e6) };
        try { return _qf(e); } finally { s.quizTries = t; }
      };
      const _op = openPlaceQuiz;
      openPlaceQuiz = function () {
        document.getElementById('btn-quiz-stop').classList.add('hidden');
        document.getElementById('btn-quiz-next').textContent = '계속';
        return _op.apply(this, arguments);
      };
      const _cq = closeQuiz;
      closeQuiz = function () { if (_quizRun) { document.getElementById('quiz-opts').dataset.locked = '0'; nextQuizRun(); return; } return _cq.apply(this, arguments); };
      // 여정·그림 맞추기·발굴 도중에는 안내 창을 미룸
      const _otn = openTipNow;
      openTipNow = function () {
        if (['modal-journey', 'modal-jigsaw', 'modal-plaque', 'modal-dig', 'modal-quiz', 'modal-branch', 'modal-sub'].some(id => !document.getElementById(id).classList.contains('hidden'))
          && _tipQueue[0] !== 'branch') { setTimeout(openTipNow, 1200); return; }
        return _otn.apply(this, arguments);
      };
      const _sl = stepSelectedLevel;
      stepSelectedLevel = function () { _sl.apply(this, arguments); renderTab(false); };
    })();

    window.addEventListener('DOMContentLoaded', () => {
      const on = (id, f) => document.getElementById(id).addEventListener('click', f);
      document.querySelectorAll('#tabbar button').forEach(b => b.addEventListener('click', () => { Sound.click(); setTab(b.dataset.go); }));
      on('btn-gold-pill', () => openShop());
      on('map-place', () => { openWorldMapModal(); showAtlasDetail(shownEra().era); });
      on('btn-map-play', () => { Sound.click(); startCampaignLevel(state.selectedLevel); });
      on('btn-play-dig', () => { Sound.click(); openDig(0); });
      on('btn-play-jig', openPickJigsaw);
      on('btn-play-quiz', startQuizRun);
      on('btn-quiz-stop', () => { _quizRun = null; document.getElementById('quiz-opts').dataset.locked = '0'; closeModal('modal-quiz'); });
      on('btn-dig-close', closeDig);
      on('btn-dig-done', closeDig);
      on('btn-dig-again', () => { Sound.click(); openDig(0); });
      document.getElementById('dig-cells').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) digTap(+b.dataset.i); });
      // 장소를 막 끝내고 앱을 닫았던 경우: 새 장소 이름을 보여 주기 전에 퀴즈·여정·그림 맞추기부터 이어서
      const p = state.save.pend;
      if (p && (pendJ() || (p.q && !p.j)) && !(location.hash || '').startsWith('#c=')) runPending(() => startCampaignLevel(state.selectedLevel), true);
    });
