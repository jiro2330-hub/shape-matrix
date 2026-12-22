    /* =========================================================================
     * v6: 판마다 다른 ★3 조건 · 특수판 · 연속 성공 · 보급 상자/단서 · 탐험 퀴즈
     *     · 탐험 도감(카드·칭호) · 여행 경로 · 친구 도전장
     * ========================================================================= */

    /* ---------- 특수판: 5판마다 (10의 배수 보스판 제외, Lv.15부터) ---------- */
    var SPECIAL_INFO = {
      gold:   { name: '골드 러시', desc: '이 판은 코인 3배' },
      attack: { name: '타임 어택', desc: '제한 시간 안에 못 풀면 실패' },
      fog:    { name: '안개 판', desc: '칸을 채울 때마다 주변 안개가 걷혀요' }
    };
    function specialOf(lv) {
      if (!lv || lv < 15 || lv % 5 !== 0 || lv % 10 === 0) return null;
      return ['gold', 'attack', 'fog'][hashSeed(`SPECIAL_${lv}`) % 3];
    }

    /* ---------- ★3 도전 조건 ---------- */
    function puzzleBlanks(p) { return p.size * p.size - p.fixed.length; }
    function timeLimitFor(lv, p) {
      const t = levelTension(lv);
      return Math.ceil((30 + puzzleBlanks(p) * (9 + 6 * t)) / 10) * 10;
    }
    function starGoalOf(lv, p) {
      if (lv <= 3) return { type: 'nohint', label: '힌트 없이' };
      const k = hashSeed(`STAR_GOAL_${lv}`) % 3;
      if (k === 0) return { type: 'nohint', label: '힌트 없이' };
      if (k === 1) return { type: 'nomiss', label: '실수 0번' };
      const limit = timeLimitFor(lv, p);
      return { type: 'time', limit, label: `${formatTime(limit)} 안에` };
    }
    function currentStarGoal() {
      const m = state.sessionMeta;
      if (!m || !(m.mode === 'campaign' || m.mode === 'challenge') || !state.puzzle) return null;
      return starGoalOf(m.level, state.puzzle);
    }
    function starGoalMet(g) {
      if (!g) return state.hintsUsed === 0 && state.mistakes <= 1;
      if (g.type === 'nohint') return state.hintsUsed === 0;
      if (g.type === 'nomiss') return state.mistakes === 0;
      return state.timerSec <= g.limit;
    }
    function attackLimit() {
      const m = state.sessionMeta;
      if (!m || !(m.mode === 'campaign' || m.mode === 'challenge') || specialOf(m.level) !== 'attack') return 0;
      return Math.ceil(timeLimitFor(m.level, state.puzzle) * 1.5 / 10) * 10;
    }

    function v6UpdateGameRow() {
      const m = state.sessionMeta;
      const on = state.screen === 'game' && m && (m.mode === 'campaign' || m.mode === 'challenge');
      const sc = document.getElementById('game-special-chip');
      const gc = document.getElementById('game-goal-chip');
      const cc = document.getElementById('game-combo-chip');
      if (!sc) return;
      const label = on ? specialChipText(m.level) : '';
      sc.classList.toggle('hidden', !label);
      if (label) sc.textContent = label;
      const g = on ? currentStarGoal() : null;
      gc.classList.toggle('hidden', !g);
      if (g) {
        let ok = state.solved ? starGoalMet(g) : true, txt = g.label;
        if (g.type === 'nohint') ok = state.hintsUsed === 0;
        if (g.type === 'nomiss') ok = state.mistakes === 0;
        if (g.type === 'time') { ok = state.timerSec <= g.limit; txt = ok ? `${formatTime(g.limit - state.timerSec)} 안에` : g.label; }
        gc.innerHTML = `★3 · ${txt} ${ok ? '' : '<b class="text-[#e0573f]">놓침</b>'}`;
        gc.style.opacity = ok ? '1' : '0.7';
      }
      const combo = state.save.combo || 0;
      cc.classList.toggle('hidden', !(on && m.mode === 'campaign' && combo >= 2));
      cc.innerHTML = `${ico('flame', 'w-3.5 h-3.5')} 연속 ${combo}`;
    }
    function setGameoverText(kind) {
      const t = document.getElementById('gameover-title'), d = document.getElementById('gameover-desc');
      if (!t) return;
      if (kind === 'time') { t.textContent = '시간이 다 됐어요'; d.textContent = '타임 어택 판은 제한 시간 안에 풀어야 해요. 연속 성공 기록도 끊겼어요.'; }
      else { t.textContent = '하트를 모두 썼어요'; d.textContent = '하트가 모두 떨어지면 처음부터 다시 도전해야 해요. 연속 성공 기록도 끊겼어요.'; }
    }
    function v6Tick() {
      if (state.screen !== 'game' || state.solved || !state.puzzle) return;
      v6UpdateGameRow();
      const lim = attackLimit();
      if (lim && state.timerSec >= lim && !anyModalOpen()) {
        stopTimer();
        clearSession();
        state.save.combo = 0;
        persistSave();
        Sound.error();
        setGameoverText('time');
        openModal('modal-gameover');
      }
    }

    /* ---------- 보급 상자 & 다음 목적지 단서 ---------- */
    function milestonePoints(len) {
      if (len < 20) return [Math.ceil(len / 2)];
      const a = [];
      for (let k = 10; k < len; k += 10) a.push(k);
      return a;
    }
    function clueText(nextEra, k) {
      if (nextEra > CHAPTERS.length) return '마지막 장소까지 왔어요';
      const m = getEraMeta(eraStart(nextEra)), cty = landmarkCountry(m.key);
      if (k === 1) return `다음 목적지는 ${cty && cty.cont ? cty.cont : '먼 곳'}에 있어요`;
      if (k === 2) return `다음 목적지는 ${m.date}에 만들어졌어요`;
      if (k === 3) return `다음 목적지가 있는 나라: ${cty ? cty.name : m.place}`;
      return `다음 목적지 이름은 '${m.baseName.charAt(0)}'(으)로 시작해요`;
    }
    function claimMilestones(era, count) {
      if (!state.save.ms) state.save.ms = {};
      if (!state.save.clues) state.save.clues = {};
      const pts = milestonePoints(era.len), out = [];
      let got = state.save.ms[era.era] || 0;
      while (got < pts.length && count >= pts[got]) {
        got++;
        const ck = Math.min(4, (state.save.clues[era.era + 1] || 0) + 1);
        state.save.clues[era.era + 1] = ck;
        out.push({ coins: 150, text: `+150G · 단서 ${ck}: ${clueText(era.era + 1, ck)}` });
      }
      state.save.ms[era.era] = got;
      return out;
    }
    function clueListHtml(eraNum) {
      const n = (state.save.clues || {})[eraNum] || 0;
      if (!n) return '<p class="text-[0.75rem] font-semibold text-[#7f907c] mt-2">앞 장소를 풀다 보면 보급 상자에서 이곳의 단서가 나와요.</p>';
      let h = '<div class="card p-3 mt-3 space-y-1"><div class="text-[0.6875rem] font-extrabold text-[#c27a12]">모은 단서</div>';
      for (let k = 1; k <= n; k++) h += `<div class="text-[0.8125rem] font-semibold text-[var(--ink)]">${k}. ${clueText(eraNum, k)}</div>`;
      return h + '</div>';
    }
    function lobbyMilestoneText(era, restored) {
      const pct = `복원 ${Math.round(restored / era.len * 100)}%`;
      const done = state.save.ms ? (state.save.ms[era.era] || 0) : 0;
      const pts = milestonePoints(era.len);
      if (restored >= era.len) return pct;
      const nextPt = pts.find((p, i) => i >= done && p > restored);
      return nextPt ? `${pct} · 보급 상자까지 ${nextPt - restored}판` : `${pct} · 완주까지 ${era.len - restored}판`;
    }

    /* ---------- 탐험 퀴즈 ---------- */
    function quizCorrectCount() { return Object.values(state.save.quiz || {}).filter(v => v === 1).length; }
    function quizFor(e) {
      const m = getEraMeta(eraStart(e));
      const rng = mulberry32(hashSeed(`QUIZ_${e}_${(state.save.quizTries || {})[e] || 0}`));
      const types = (m.full ? ['img'] : []).concat(['country', 'date']);
      const type = types[Math.floor(rng() * types.length)];
      const others = shuffleArr(CHAPTERS.map((_, i) => i + 1).filter(i => i !== e), rng);
      let q, answer, opts = [], img = null;
      if (type === 'img') {
        q = '이 그림 속 장소는 어디일까요?'; img = m.full; answer = m.baseName;
        for (const o of others) { const nm = CHAPTERS[o - 1].name; if (!opts.includes(nm) && nm !== answer) opts.push(nm); if (opts.length === 3) break; }
      } else if (type === 'country') {
        const cty = landmarkCountry(m.key);
        answer = cty ? cty.name : m.place;
        q = `「${m.baseName}」은 어느 나라에 있을까요?`;
        for (const o of others) { const c = landmarkCountry(CHAPTERS[o - 1].key); const nm = c ? c.name : ''; if (nm && nm !== answer && !opts.includes(nm)) opts.push(nm); if (opts.length === 3) break; }
      } else {
        answer = m.date;
        q = `「${m.baseName}」은 언제 만들어졌을까요?`;
        const span = Math.max(150, Math.abs(m.y) * 0.25);
        for (const o of others) { const c = CHAPTERS[o - 1]; if (Math.abs(c.y - m.y) > span && c.date !== answer && !opts.includes(c.date)) opts.push(c.date); if (opts.length === 3) break; }
      }
      opts = shuffleArr([answer, ...opts], rng);
      return { e, m, q, answer, opts, img };
    }
    var _quizDone = null;
    function openPlaceQuiz(e, done) {
      _quizDone = done || null;
      const z = quizFor(e);
      document.getElementById('quiz-title').textContent = `${z.m.baseName} 탐험 퀴즈`;
      const img = document.getElementById('quiz-img');
      img.classList.toggle('hidden', !z.img);
      if (z.img) img.src = z.img;
      document.getElementById('quiz-q').textContent = z.q;
      document.getElementById('quiz-result').classList.add('hidden');
      document.getElementById('btn-quiz-next').classList.add('hidden');
      const box = document.getElementById('quiz-opts');
      box.dataset.locked = '0';
      box.innerHTML = z.opts.map((o, i) => `<button data-i="${i}" class="btn btn-line w-full py-3 rounded-[14px] text-[0.875rem] !justify-start px-4 text-left">${escapeHtml(o)}</button>`).join('');
      box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => answerQuiz(z, z.opts[+b.dataset.i], b)));
      openModal('modal-quiz');
    }
    function answerQuiz(z, pick, btn) {
      const box = document.getElementById('quiz-opts');
      if (box.dataset.locked === '1') return;
      box.dataset.locked = '1';
      if (!state.save.quiz) state.save.quiz = {};
      if (!state.save.quizTries) state.save.quizTries = {};
      const retry = z.e in state.save.quiz;
      const ok = pick === z.answer;
      box.querySelectorAll('button').forEach(b => {
        const o = z.opts[+b.dataset.i];
        if (o === z.answer) b.classList.add('!bg-[#3c9a4e]', '!text-white', '!border-[#3c9a4e]');
        else if (b === btn) b.classList.add('!bg-[#e0573f]', '!text-white', '!border-[#e0573f]');
        b.disabled = true;
      });
      const reward = ok ? (retry ? 100 : 300) : 50;
      state.save.coins += reward;
      if (ok) state.save.quiz[z.e] = 1;
      else { if (state.save.quiz[z.e] !== 1) state.save.quiz[z.e] = 0; state.save.quizTries[z.e] = (state.save.quizTries[z.e] || 0) + 1; }
      persistSave();
      ok ? Sound.win() : Sound.error();
      const res = document.getElementById('quiz-result');
      res.classList.remove('hidden');
      res.innerHTML = ok
        ? `<b class="text-[#3c9a4e]">정답! +${reward}G</b> · ${z.m.baseName} 카드 등급이 올라갔어요.<br><span class="text-[var(--ink-2)]">${z.m.desc}</span>`
        : `<b class="text-[#e0573f]">아쉬워요 · 정답은 ${escapeHtml(z.answer)}</b> (+${reward}G)<br><span class="text-[var(--ink-2)]">${z.m.desc}</span><br><span class="text-[#7f907c]">도감에서 다시 풀 수 있어요.</span>`;
      document.getElementById('btn-quiz-next').classList.remove('hidden');
    }
    function closeQuiz() {
      document.getElementById('quiz-opts').dataset.locked = '0';
      closeModal('modal-quiz');
      const f = _quizDone; _quizDone = null;
      if (f) f();
      if (state.screen === 'lobby') renderLobby(false);
    }

    /* ---------- 카드 도감 & 칭호 ---------- */
    var GRADE = { gold: { name: '금 카드', color: '#e9a93a' }, silver: { name: '은 카드', color: '#9fb3c2' }, bronze: { name: '동 카드', color: '#c98a5a' } };
    function allThreeStars(e) {
      const s = eraStart(e), len = eraLen(e);
      for (let i = 0; i < len; i++) { const r = state.save.clearedLevels[s + i]; if (!r || r.stars < 3) return false; }
      return true;
    }
    function cardGrade(e) {
      if (!chapterDone(e)) return null;
      if ((state.save.quiz || {})[e] !== 1) return 'bronze';
      return allThreeStars(e) ? 'gold' : 'silver';
    }
    function cardCount(g) { let n = 0; for (let e = 1; e <= CHAPTERS.length; e++) if (cardGrade(e) === g) n++; return n; }
    function cardBadgeHtml(e) {
      const g = cardGrade(e);
      if (!g) return '';
      const q = (state.save.quiz || {})[e];
      const tip = g === 'bronze' ? '탐험 퀴즈를 맞히면 은 카드' : g === 'silver' ? '모든 판을 ★3으로 풀면 금 카드' : '최고 등급이에요';
      return `<div class="card p-3 mt-3 flex items-center gap-3">
        <span class="w-10 h-12 rounded-[8px] shrink-0 flex items-center justify-center text-white" style="background:${GRADE[g].color}">${ico('cards', 'w-5 h-5')}</span>
        <div class="min-w-0 flex-1"><div class="text-[0.8125rem] font-extrabold">${GRADE[g].name}</div><div class="text-[0.6875rem] font-semibold text-[#7f907c]">${tip}</div></div>
        ${q === 1 ? '' : `<button onclick="closeModal('modal-worldmap'); openPlaceQuiz(${e})" class="btn btn-ink px-3 py-2 rounded-[10px] text-[0.75rem] shrink-0">퀴즈 ${q === 0 ? '다시 ' : ''}풀기</button>`}
      </div>`;
    }
    function eraGroups() {
      const g = {};
      const add = (key, e) => { (g[key] = g[key] || []).push(e); };
      CHAPTERS.forEach((_, i) => {
        const e = i + 1, c = CHAPTERS[routeIdx(e)], cty = landmarkCountry(c.key);
        if (cty && cty.cont) add(`대륙|${cty.cont}`, e);
        add(`시대|${c.y < 500 ? '고대' : c.y < 1500 ? '중세' : c.y < 1900 ? '근세' : '현대'}`, e);
        if (c.kr) add('특별|한국 유산', e);
      });
      return g;
    }
    function titleTiers(total) { return [[3, '여행자'], [Math.ceil(total / 2), '탐험가'], [total, '정복자']].filter((t, i, a) => i === 0 || t[0] > a[i - 1][0]); }
    var _collectTab = 'cards';
    function openCollectionModal() {
      Sound.click();
      renderCollection();
      openModal('modal-collection');
    }
    function renderCollection() {
      const body = document.getElementById('collect-body');
      document.getElementById('tab-collect-cards').className = `btn ${_collectTab === 'cards' ? 'btn-ink' : 'btn-line'} flex-1 py-2 rounded-[12px] text-[0.8125rem]`;
      document.getElementById('tab-collect-titles').className = `btn ${_collectTab === 'titles' ? 'btn-ink' : 'btn-line'} flex-1 py-2 rounded-[12px] text-[0.8125rem]`;
      const cnt = { gold: cardCount('gold'), silver: cardCount('silver'), bronze: cardCount('bronze') };
      const got = cnt.gold + cnt.silver + cnt.bronze;
      document.getElementById('collect-summary').textContent = `카드 ${got}/${CHAPTERS.length} · 금 ${cnt.gold} · 은 ${cnt.silver} · 동 ${cnt.bronze}`;
      if (_collectTab === 'cards') {
        const cur = getEraMeta(state.selectedLevel).era;
        body.innerHTML = '<div class="grid grid-cols-3 gap-2">' + CHAPTERS.map((c, i) => {
          const e = i + 1, vis = eraVisibility(e), g = cardGrade(e);
          if (vis === 'hidden' && !g) return '';
          const m = getEraMeta(eraStart(e));
          const prog = chapterProgress(e);
          const border = g ? GRADE[g].color : 'rgba(40,80,50,0.18)';
          const img = m.full && vis === 'open'
            ? `<img src="${m.full}" loading="lazy" alt="" draggable="false" class="w-full aspect-[3/4] object-cover ${g ? '' : 'grayscale opacity-60'}" />`
            : `<div class="w-full aspect-[3/4] flex items-center justify-center bg-[#e6f0da] text-[#7f907c] font-display text-[1.5rem]">${vis === 'open' ? '' : '?'}</div>`;
          const needQuiz = g && (state.save.quiz || {})[e] === undefined;
          return `<button onclick="closeModal('modal-collection'); openWorldMapModal(); showAtlasDetail(${e})" class="relative rounded-[12px] overflow-hidden bg-white text-left" style="border:3px solid ${border}">
            ${img}
            ${needQuiz ? '<span class="dot-badge !right-1 !top-1"></span>' : ''}
            ${e === cur ? `<span class="absolute left-1 top-1 chip !py-0 !px-1.5 !text-[0.5625rem] !bg-[#1d2b22] !text-white !border-[#1d2b22]">현재</span>` : ''}
            <div class="px-1.5 py-1">
              <div class="text-[0.5625rem] font-bold text-[#7f907c] tabular-nums">${pad2(e)} · ${g ? GRADE[g].name : vis === 'open' ? `${prog}/${m.len}` : '다음 목적지'}</div>
              <div class="text-[0.6875rem] font-extrabold leading-tight truncate">${vis === 'open' ? m.baseName : '???'}</div>
            </div>
          </button>`;
        }).join('') + '</div>';
      } else {
        const groups = eraGroups();
        const order = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'ko'));
        let html = '', lastCat = '';
        for (const key of order) {
          const [cat, name] = key.split('|');
          const list = groups[key], done = list.filter(e => chapterDone(e)).length;
          const tiers = titleTiers(list.length);
          if (cat !== lastCat) { html += `<div class="eyebrow mt-3 mb-1.5">${cat}</div>`; lastCat = cat; }
          html += `<div class="card p-3 mb-2">
            <div class="flex items-center justify-between gap-2"><span class="font-display text-[0.9375rem]">${name}</span><span class="text-[0.6875rem] font-bold text-[#7f907c] tabular-nums">${done}/${list.length}</span></div>
            <div class="progress mt-1.5"><div style="width:${done / list.length * 100}%"></div></div>
            <div class="flex flex-wrap gap-1 mt-2">${tiers.map(([need, t]) => `<span class="chip ${done >= need ? '!bg-[#fff4d6] !border-[#e9a93a] !text-[#b8740f]' : 'opacity-50'}">${name} ${t} · ${need}곳</span>`).join('')}</div>
          </div>`;
        }
        body.innerHTML = html;
      }
      body.scrollTop = 0;
    }
    function collectionAlert() {
      for (let e = 1; e <= CHAPTERS.length; e++) if (chapterDone(e) && (state.save.quiz || {})[e] === undefined) return true;
      return false;
    }

    /* ---------- 지구본 여행 경로: 완주한 장소 → 지금 장소 ---------- */
    function globeTrail() {
      if (!state || !state.save) return null;
      const cur = getEraMeta(state.selectedLevel).era;
      const pts = [];
      for (let e = 1; e <= CHAPTERS.length; e++) {
        if (e === cur || chapterDone(e)) { const ll = LANDMARK_COORDS[CHAPTERS[e - 1].key]; if (ll) pts.push(ll); }
        if (e > cur && !chapterDone(e)) break;
      }
      return pts.length > 1 ? pts : null;
    }

    /* ---------- 친구 도전장 (서버 없이 링크로 같은 퍼즐 겨루기) ---------- */
    function encChallenge(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
    function decChallenge(s) {
      try {
        const o = JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
        if (!o || !(o.l >= 1 && o.l <= MAX_LEVEL) || typeof o.t !== 'number' || !(o.s >= 1 && o.s <= 3)) return null;
        o.n = String(o.n || '친구').slice(0, 12);
        return o;
      } catch (e) { return null; }
    }
    function myName() { try { const pr = loadProfiles(); return (pr.list.find(p => p.id === pr.active) || {}).name || '탐험가'; } catch (e) { return '탐험가'; } }
    function challengeLink(o) { return location.href.split('#')[0] + '#c=' + encChallenge(o); }
    async function shareChallenge() {
      const c = state.lastClear;
      if (!c) return;
      const o = { l: c.level, t: c.time, s: c.stars, n: myName() };
      const url = challengeLink(o);
      const text = `셰이프 매트릭스 도전장! 레벨 ${o.l}을 ${'★'.repeat(o.s)} ${formatTime(o.t)}에 풀었어요. 같은 퍼즐로 이길 수 있나요?`;
      state.save.sharedCount = (state.save.sharedCount || 0) + 1;
      persistSave();
      if (navigator.share) {
        try { await navigator.share({ title: '셰이프 매트릭스 도전장', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      let copied = false;
      try { await navigator.clipboard.writeText(`${text}\n${url}`); copied = true; } catch (e) { copied = false; }
      if (copied) { showToast('도전장 링크를 복사했어요. 카카오톡에 붙여 넣어 보내세요.', 'success'); return; }
      openChallengeModal('send', o, url);
    }
    var _incoming = null;
    function openChallengeModal(kind, o, url) {
      const go = document.getElementById('btn-chal-go'), link = document.getElementById('chal-link');
      if (kind === 'send') {
        document.getElementById('chal-title').textContent = '도전장 링크';
        document.getElementById('chal-desc').textContent = '아래 링크를 길게 눌러 복사해서 보내 주세요.';
        link.value = url; link.classList.remove('hidden');
        go.classList.add('hidden');
      } else {
        _incoming = o;
        document.getElementById('chal-title').textContent = `${o.n}님의 도전장`;
        document.getElementById('chal-desc').textContent = `레벨 ${o.l}을 ${'★'.repeat(o.s)} ${formatTime(o.t)}에 풀었어요. 똑같은 퍼즐로 겨뤄 볼까요? (내 진행 기록에는 영향이 없어요)`;
        link.classList.add('hidden');
        go.classList.remove('hidden');
      }
      openModal('modal-challenge');
    }
    function startChallenge(o) {
      state.mode = 'challenge';
      const cfg = getLevelConfig(o.l);
      const puzzle = generateUniquePuzzle(cfg, hashSeed(`SHAPE_MATRIX_WORLDTOUR_LV_${o.l}`));
      initGameSession(puzzle, `도전장 · 레벨 ${o.l}`, `${o.n}님 기록 ${'★'.repeat(o.s)} ${formatTime(o.t)}`, cfg.eraMeta.full,
        { mode: 'challenge', level: o.l, rival: { n: o.n, t: o.t, s: o.s } });
    }
    function checkIncomingChallenge() {
      const h = location.hash || '';
      if (!h.startsWith('#c=')) return;
      const o = decChallenge(h.slice(3));
      try { history.replaceState(null, '', location.href.split('#')[0]); } catch (e) { /* 무시 */ }
      if (!o) { showToast('도전장 링크가 올바르지 않아요.', 'warn'); return; }
      document.getElementById('modal-guide').classList.add('hidden');
      openChallengeModal('receive', o);
    }

    /* ---------- 기존 함수 확장 ---------- */
    (function () {
      const _glc = getLevelConfig;
      getLevelConfig = function (lv) {
        const c = _glc(lv);
        const sp = specialOf(lv);
        if (sp === 'fog') c.rules = { ...c.rules, fog: true };
        c.special = sp;
        return c;
      };
      const _igs = initGameSession;
      initGameSession = function () {
        _igs.apply(this, arguments);
        const m = state.sessionMeta, sp = m && (m.mode === 'campaign' || m.mode === 'challenge') ? specialOf(m.level) : null;
        if (sp) {
          const tt = document.getElementById('game-title-text');
          if (!tt.textContent.includes(SPECIAL_INFO[sp].name)) tt.textContent += ` · ${SPECIAL_INFO[sp].name}`;
        }
        v6UpdateGameRow();
      };
      const _dl = deductLife;
      deductLife = function (reason) {
        setGameoverText('hearts');
        _dl(reason);
        if (state.lives <= 0) { state.save.combo = 0; persistSave(); }
      };
      const _rgt = renderGameTools;
      renderGameTools = function () { _rgt.apply(this, arguments); v6UpdateGameRow(); };
      const _rl = renderLobby;
      renderLobby = function () {
        _rl.apply(this, arguments);
        const d = document.getElementById('side-collect-dot');
        if (d) d.classList.toggle('hidden', !collectionAlert());
      };
      setInterval(v6Tick, 500);
    })();

    window.addEventListener('DOMContentLoaded', () => {
      document.getElementById('btn-side-collection').addEventListener('click', openCollectionModal);
      document.getElementById('tab-collect-cards').addEventListener('click', () => { _collectTab = 'cards'; renderCollection(); });
      document.getElementById('tab-collect-titles').addEventListener('click', () => { _collectTab = 'titles'; renderCollection(); });
      document.getElementById('btn-quiz-next').addEventListener('click', closeQuiz);
      document.getElementById('btn-vic-share').addEventListener('click', shareChallenge);
      document.getElementById('btn-chal-close').addEventListener('click', () => closeModal('modal-challenge'));
      document.getElementById('btn-chal-go').addEventListener('click', () => {
        closeModal('modal-challenge');
        if (_incoming) startChallenge(_incoming);
      });
      setTimeout(checkIncomingChallenge, 300);
      window.addEventListener('hashchange', checkIncomingChallenge);
    });
