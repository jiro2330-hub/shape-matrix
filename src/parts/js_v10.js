
    /* =========================================================================
     * v10: 앱인토스(토스 미니앱) 기준 — 토스 버튼 자리 · 소리 · 장식 줄이기 · 튜토리얼
     * ========================================================================= */
    var IN_TOSS = /TossApp|toss/i.test(navigator.userAgent) || /[?&]toss=1/.test(location.search);
    if (IN_TOSS) document.documentElement.classList.add('in-toss');

    /* ---------- 소리: 앱이 뒤로 가면 바로 멈추고, 돌아오면 다시 켜기 ---------- */
    function v10Pause() { Sound.suspend(); try { _v9ctx && _v9ctx.state === 'running' && _v9ctx.suspend(); } catch (e) {} }
    function v10Resume() { Sound.resume(); try { _v9ctx && Sound.isEnabled() && _v9ctx.state === 'suspended' && _v9ctx.resume(); } catch (e) {} }
    document.addEventListener('visibilitychange', () => (document.hidden ? v10Pause() : v10Resume()));
    window.addEventListener('pagehide', v10Pause);

    /* ---------- 장식 효과 줄이기 (토스 그래픽 가이드: 파티클 쓰지 않기) ---------- */
    launchConfetti = function () {};
    startSnow = function () {};

    /* ---------- 튜토리얼 ---------- */
    var _tut = null;           // 진행 중이면 { step, target:[r,c], shape }
    function tutActive() { return !!_tut; }

    function tutPuzzle() {
      // 3×3, 유물 3종, 빈칸 5개. 한 줄에 빈칸이 하나뿐인 줄이 있는 판을 고름 (늘 같은 판)
      const cfg = { size: 3, shapes: ['C', 'T', 'S'], initialGivens: 4,
        rules: { noTouch: false, latin: false, inequalities: false, diagonals: false, cages: false, blindParity: false, links: false, survival: false, fog: false } };
      for (let s = 1; s < 400; s++) {
        const p = generateUniquePuzzle(cfg, hashSeed(`SM_TUTORIAL_${s}`));
        const fixed = new Set(p.fixed.map(([r, c]) => `${r},${c}`));
        for (let r = 0; r < 3; r++) {
          const empty = [0, 1, 2].filter(c => !fixed.has(`${r},${c}`));
          if (empty.length === 1 && p.solution[r][empty[0]] === 'T' && !p.blindRows.has(r)) return { p, r, c: empty[0] };
        }
      }
      const p = generateUniquePuzzle(cfg, hashSeed('SM_TUTORIAL_1'));
      const fixed = new Set(p.fixed.map(([r, c]) => `${r},${c}`));
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (!fixed.has(`${r},${c}`)) return { p, r, c };
    }

    function tutLayer() {
      let L = document.getElementById('tut-layer');
      if (!L) { L = document.createElement('div'); L.id = 'tut-layer'; document.body.appendChild(L); }
      L.innerHTML = ''; L.classList.remove('hidden', 'pointer-events-none');
      return L;
    }
    function tutHide() { const L = document.getElementById('tut-layer'); if (L) { L.innerHTML = ''; L.classList.add('hidden'); } }

    function tutCard(html, buttons) {
      const L = tutLayer();
      L.innerHTML = `<div class="tut-full"></div><div id="tut-card">${html}
        <div class="flex gap-2 mt-4">${buttons.map(b => `<button data-k="${b.k}" class="btn ${b.main ? 'btn-ink' : 'btn-line'} ${b.main ? 'flex-[2]' : 'flex-1'} py-3 rounded-2xl text-[0.9375rem]">${b.label}</button>`).join('')}</div></div>`;
      L.querySelectorAll('button[data-k]').forEach(el => el.addEventListener('click', () => { Sound.click(); buttons.find(b => b.k === el.dataset.k).go(); }));
    }
    function guideHead(text) {
      return `<div class="flex items-start gap-3">
        <img src="${guideImg('base')}" alt="" class="guide-face w-14 h-14 shrink-0" draggable="false" />
        <p class="text-[0.9375rem] font-semibold leading-relaxed text-[var(--ink)] pt-1">${text}</p></div>`;
    }

    // 화면 요소 하나를 밝게 비추고 말풍선을 띄움. wait=true면 사용자가 직접 해 볼 때까지 화면을 막지 않음
    function tutSpot(el, text, opts) {
      opts = opts || {};
      const L = tutLayer();
      if (!el) { tutNext(); return; }
      const pad = 6, b = el.getBoundingClientRect();
      const x = Math.max(4, b.left - pad), y = Math.max(4, b.top - pad), w = b.width + pad * 2, h = b.height + pad * 2;
      const vw = window.innerWidth, vh = window.innerHeight;
      if (opts.wait) L.classList.add('pointer-events-none');
      if (!opts.wait) {
        L.innerHTML = [[0, 0, vw, y], [0, y + h, vw, vh - y - h], [0, y, x, h], [x + w, y, vw - x - w, h]]
          .map(([l, t, ww, hh]) => `<div class="tut-block" style="left:${l}px;top:${t}px;width:${Math.max(0, ww)}px;height:${Math.max(0, hh)}px"></div>`).join('');
        L.insertAdjacentHTML('beforeend', `<div class="fixed" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`);
      }
      L.insertAdjacentHTML('beforeend', `<div id="tut-hole" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`);
      const below = y + h / 2 < vh * 0.5;
      const bubble = document.createElement('div');
      bubble.id = 'tut-bubble';
      bubble.className = "";
      bubble.style[below ? 'top' : 'bottom'] = below ? `${Math.min(vh - 170, y + h + 12)}px` : `${Math.max(12, vh - y + 12)}px`;
      bubble.innerHTML = `<div class="flex items-start gap-2.5">
          <img src="${guideImg('base')}" alt="" class="guide-face w-10 h-10 shrink-0" draggable="false" />
          <div class="min-w-0 flex-1">
            <p class="text-[0.875rem] font-semibold leading-relaxed text-[var(--ink)]">${text}</p>
            <div class="flex items-center justify-between mt-2">
              <span class="text-[0.8125rem] font-bold text-[var(--muted)] tabular-nums">${opts.count || ''}</span>
              ${opts.wait ? '' : '<span class="text-[0.8125rem] font-extrabold text-[#2f8143]">눌러서 계속</span>'}
            </div>
          </div>
        </div>`;
      bubble.style.pointerEvents = 'auto';
      L.appendChild(bubble);
      if (!opts.wait) L.querySelectorAll('.tut-block, .fixed, #tut-bubble').forEach(d => d.addEventListener('click', () => { Sound.click(); tutNext(); }));
      // 건너뛰기
      const skip = document.createElement('button');
      skip.className = 'fixed btn btn-line h-8 px-3 rounded-full text-[0.8125rem]';
      skip.style.left = '0.75rem';
      skip.style.bottom = 'calc(env(safe-area-inset-bottom, 0px) + 0.75rem)';
      skip.textContent = '튜토리얼 건너뛰기';
      skip.style.pointerEvents = 'auto';
      skip.style.position = 'fixed';
      skip.style.zIndex = '97';
      skip.addEventListener('click', e => { e.stopPropagation(); Sound.click(); tutEnd(false); });
      L.appendChild(skip);
    }

    var TUT_TOTAL = 7;
    function nj(n, a, b) { return `${n}${'013678'.includes(String(n).slice(-1)) ? a : b}`; }   // 숫자 뒤 조사 (3은, 2는)
    function tutStep() {
      if (!_tut) return;
      const s = _tut.step, cnt = `${s} / ${TUT_TOTAL}`;
      const [tr, tc] = _tut.target, p = state.puzzle;
      const rowEl = document.querySelector(`#matrix-grid-container [data-rsum="${tr}"]`);
      if (s === 1) {
        tutSpot(rowEl, `줄 끝의 숫자 <b>${nj(p.rowTargets[tr], '은', '는')}</b> 이 줄에 놓을 유물들의 <b>꼭짓점 수를 더한 값</b>이에요.`, { count: cnt });
      } else if (s === 2) {
        const vals = [0, 1, 2].filter(c => c !== tc).map(c => SHAPES[p.solution[tr][c]]);
        const sum = vals.reduce((a, v) => a + v.vertices, 0), need = p.rowTargets[tr] - sum;
        state.cursor = { r: tr, c: tc }; renderGameBoard();
        tutSpot(cellEl(tr, tc), `이 줄에 놓인 유물의 꼭짓점 합은 ${nj(sum, "이에요", "예요")}(${vals.map(v => `${v.shortName} ${v.vertices}`).join(' + ')}). 합이 ${nj(p.rowTargets[tr], '이', '가')} 되려면 빈칸에는 꼭짓점 ${need}개인 <b>${SHAPES.T.shortName}</b>이 들어가요. 아래에서 ${SHAPES.T.shortName}을 눌러 보세요.`, { count: cnt, wait: true });
        document.documentElement.classList.add('tut-t');
      } else if (s === 3) {
        tutSpot(document.getElementById('game-err-box'), '다른 유물을 놓으면 놓이지 않고 <b>실수</b>로 세요. 한 판에 실수가 3번이면 실패해요.', { count: cnt });
      } else if (s === 4) {
        tutSpot(document.getElementById('btn-tool-hint'), '막히면 <b>힌트</b>를 눌러요. 지금 풀 수 있는 칸을 알려 주고, 왜 그런지도 설명해 줘요. 한 판에 3번까지 쓸 수 있어요.', { count: cnt });
      } else if (s === 5) {
        tutSpot(document.getElementById('btn-tool-notes'), '<b>메모</b>를 켜면 들어갈 수 있는 유물 후보를 칸에 작게 적어 둘 수 있어요.', { count: cnt });
      } else if (s === 6) {
        tutSpot(document.getElementById('board-frame'), '아래쪽 숫자는 세로줄의 합이에요. 가로와 세로를 함께 맞춰 남은 칸을 채워 보세요.', { count: cnt });
      } else if (s === 7) {
        tutHide();
        const L = tutLayer();
        L.classList.add('pointer-events-none');
        L.innerHTML = `<div id="tut-bubble" style="top:calc(env(safe-area-inset-top, 0px) + 3.4rem); transition: opacity 0.4s" class="pointer-events-none">
          <div class="flex items-center gap-2.5"><img src="${guideImg('base')}" alt="" class="guide-face w-9 h-9 shrink-0" draggable="false" />
          <p class="text-[0.8125rem] font-semibold leading-snug">남은 칸을 모두 채우면 연습이 끝나요.</p></div></div>`;
        setTimeout(() => { const bb = document.getElementById('tut-bubble'); if (bb && _tut && _tut.step === 7) bb.style.opacity = '0'; }, 3500);
      }
    }
    function tutNext() {
      if (!_tut) return;
      document.documentElement.classList.remove('tut-t');
      const L = document.getElementById('tut-layer'); if (L) L.classList.remove('pointer-events-none');
      _tut.step++;
      tutStep();
    }

    function tutStart() {
      Sound.click();
      _tut = { step: 0, target: [0, 0] };
      tutCard(guideHead('반가워요. 저는 탐험 안내자예요.<br>퍼즐을 풀어서 세계의 랜드마크를 하나씩 되살려요. 먼저 짧게 연습해 봐요.'), [
        { k: 'skip', label: '건너뛰기', go: () => tutEnd(false) },
        { k: 'next', label: '다음', main: true, go: tutRelics }
      ]);
    }
    function tutRelics() {
      const row = ALL_SHAPE_IDS.map(id => `<div class="card py-2 flex flex-col items-center gap-1">${renderRelicSVG(id, 'w-8 h-8')}
        <span class="text-[0.8125rem] font-bold text-[var(--ink-2)]">${SHAPES[id].shortName}</span><span class="font-display text-[1rem] leading-none">${SHAPES[id].vertices}</span></div>`).join('');
      tutCard(`<div class="eyebrow">유물 5종</div>
        <h3 class="font-display text-[1.25rem] leading-tight mt-0.5">유물마다 꼭짓점 수가 달라요</h3>
        <div class="grid grid-cols-5 gap-1.5 mt-3 text-center">${row}</div>
        <p class="text-[0.8125rem] font-semibold text-[var(--ink-2)] leading-relaxed mt-3">각 줄 끝의 숫자에 맞게 유물을 놓으면 돼요. 연습 판에서는 구슬·삼각·석판 3가지만 써요.</p>`, [
        { k: 'skip', label: '건너뛰기', go: () => tutEnd(false) },
        { k: 'go', label: '연습 판 열기', main: true, go: tutBoard }
      ]);
    }
    function tutBoard() {
      tutHide();
      const t = tutPuzzle();
      _tut.target = [t.r, t.c];
      state.mode = 'tutorial';
      initGameSession(t.p, '연습 판', '튜토리얼', getEraMeta(1).full, null);
      ['game-special-chip', 'game-goal-chip', 'game-combo-chip'].forEach(id => document.getElementById(id).classList.add('hidden'));
      setTimeout(() => { _tut.step = 1; tutStep(); }, 450);
    }
    function tutEnd(done) {
      document.documentElement.classList.remove('tut-t');
      const wasBoard = state.mode === 'tutorial';
      _tut = null;
      tutHide();
      state.save.tut10 = true;
      persistSave();
      if (wasBoard) { state.mode = 'campaign'; state.puzzle = null; state.solved = true; stopTimer(); }
      if (done) {
        const first = !state.save.highestCleared;
        _tut = { step: 99, target: [0, 0] };
        tutCard(guideHead(first ? '잘했어요. 이제 첫 번째 장소에서 진짜 탐험을 시작해요.' : '잘했어요. 이어서 탐험해요.'), [
          { k: 'go', label: first ? '레벨 1 시작하기' : '홈으로 가기', main: true, go: () => {
            _tut = null; tutHide();
            if (first) startCampaignLevel(1, true); else showScreen('lobby');
            if (_tipQueue.length) setTimeout(openTipNow, 300);
          } }
        ]);
        return;
      }
      if (wasBoard) showScreen('lobby');
      if (_tipQueue.length) setTimeout(openTipNow, 300);
    }

    (function () {
      // 처음 실행하면 규칙 창 대신 튜토리얼
      const _og = openGuideModal;
      openGuideModal = function (force) {
        if (force !== true && state.save && !state.save.tut10 && !state.save.highestCleared) { tutStart(); return; }
        return _og.apply(this, []);
      };
      const _otn = openTipNow;
      openTipNow = function () { if (tutActive()) return; return _otn.apply(this, arguments); };
      const _hv = handleVictory;
      handleVictory = function () {
        if (state.mode !== 'tutorial') return _hv.apply(this, arguments);
        state.solved = true; stopTimer(); clearSession();
        Sound.win();
        const wait = Math.min(1400, goldSweep());
        tutHide();
        setTimeout(() => tutEnd(true), wait);
      };
      const _rm = registerMistake;
      registerMistake = function () {
        if (state.mode !== 'tutorial') return _rm.apply(this, arguments);
        Sound.error();
        state.mistakes = Math.min(2, (state.mistakes || 0) + 1);
        renderGameUI();
        showToast('그 칸에는 다른 유물이 들어가요', 'warn');
      };
      const _is = inputShape;
      inputShape = function (shapeId) {
        const r = _is.apply(this, arguments);
        if (_tut && _tut.step === 2 && state.mode === 'tutorial') {
          const [tr, tc] = _tut.target;
          if (state.board[tr][tc] === state.puzzle.solution[tr][tc]) setTimeout(tutNext, 650);
          else if (state.cursor.r !== tr || state.cursor.c !== tc) { state.cursor = { r: tr, c: tc }; renderGameBoard(); }
        }
        return r;
      };
      const _ss = showScreen;
      showScreen = function (name) {
        if (name === 'lobby' && state.mode === 'tutorial' && _tut) { _ss.apply(this, arguments); tutEnd(false); return; }
        return _ss.apply(this, arguments);
      };
    })();

    window.addEventListener('DOMContentLoaded', () => {
      // 이미 진행한 사람은 튜토리얼을 자동으로 띄우지 않음 (설정에서 다시 보기)
      if (state.save && state.save.highestCleared && !state.save.tut10) { state.save.tut10 = true; persistSave(); }
      document.getElementById('btn-side-settings').addEventListener('click', () => document.getElementById('btn-lobby-settings').click());
      document.getElementById('btn-set-tutorial').addEventListener('click', () => { closeModal('modal-settings'); tutStart(); });
      document.getElementById('btn-set-rules').addEventListener('click', () => { closeModal('modal-settings'); openGuideModal(true); });
    });
