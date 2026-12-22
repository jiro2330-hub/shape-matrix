    function renderRelicSVG(shapeId, sizeClass = 'w-8 h-8', showNum = false) {
      const sh = SHAPES[shapeId];
      if (!sh) return '';
      let body = '', shine = '';
      if (shapeId === 'C') {
        body = `<circle cx="20" cy="20" r="14.5" fill="${sh.grad}" stroke="${sh.stroke}" stroke-width="1.8"/>`;
        shine = `<ellipse cx="14.5" cy="13" rx="5" ry="2.8" transform="rotate(-28 14.5 13)" fill="#fff" fill-opacity="0.55"/>`;
      } else if (shapeId === 'T') {
        body = `<polygon points="20,4.5 35.5,33.5 4.5,33.5" fill="${sh.grad}" stroke="${sh.stroke}" stroke-width="1.8" stroke-linejoin="round"/>`;
        shine = `<polygon points="20,8 26.5,20 20,17.5 13.5,20" fill="#fff" fill-opacity="0.32"/>`;
      } else if (shapeId === 'S') {
        body = `<rect x="5.5" y="5.5" width="29" height="29" rx="5" fill="${sh.grad}" stroke="${sh.stroke}" stroke-width="1.8"/>`;
        shine = `<rect x="9.5" y="9.5" width="21" height="21" rx="3" fill="none" stroke="#fff3c9" stroke-opacity="0.55" stroke-width="1"/>`;
      } else if (shapeId === 'P') {
        body = `<polygon points="20,4 35.5,15.5 29.6,34 10.4,34 4.5,15.5" fill="${sh.grad}" stroke="${sh.stroke}" stroke-width="1.8" stroke-linejoin="round"/>`;
        shine = `<polygon points="20,7.5 30.5,15.4 20,19 9.5,15.4" fill="#fff" fill-opacity="0.3"/>`;
      } else if (shapeId === 'H') {
        body = `<polygon points="20,4 34,12 34,28 20,36 6,28 6,12" fill="${sh.grad}" stroke="${sh.stroke}" stroke-width="1.8" stroke-linejoin="round"/>`;
        shine = `<polygon points="20,7 30.5,13.2 20,18 9.5,13.2" fill="#fff" fill-opacity="0.32"/>`;
      }
      const numY = shapeId === 'T' ? 28.5 : 25.2;
      const numTag = showNum
        ? `<text x="20" y="${numY}" text-anchor="middle" fill="#fffaf0" stroke="rgba(30,22,15,0.75)" stroke-width="2.4" paint-order="stroke" font-family="Pretendard, sans-serif" font-weight="800" font-size="13.5">${sh.vertices}</text>`
        : '';
      return `<svg class="${sizeClass}" style="filter:drop-shadow(0 1px 1px rgba(42,32,23,.3))" viewBox="0 0 40 40">${body}${shine}${numTag}</svg>`;
    }

    function showToast(msg, type = 'info') {
      const box = document.getElementById('toast-container');
      const styles = {
        info: 'bg-[#2a2017] text-[#f9f3e4]',
        warn: 'bg-[#7d5d22] text-[#fff8e8]',
        error: 'bg-[#a2402c] text-[#fff4ec]',
        success: 'bg-[#3d6b5f] text-[#f1faf6]'
      };
      const el = document.createElement('div');
      el.className = `pointer-events-auto px-4 py-2.5 rounded-xl shadow-xl text-[0.8125rem] font-semibold text-center animate-modal ${styles[type] || styles.info}`;
      el.textContent = msg;
      box.appendChild(el);
      setTimeout(() => {
        el.style.opacity = '0';
        el.style.transition = 'opacity 0.25s ease';
        setTimeout(() => el.remove(), 260);
      }, 2200);
    }

    function getMissions() {
      const clearedCount = Object.keys(state.save.clearedLevels).length;
      const todayDone = state.save.daily.completedDates.includes(getDateStr(0));
      const clearedKeys = Object.keys(state.save.clearedLevels).map(Number);
      const bossCount = clearedKeys.filter(k => k % 10 === 0).length;
      const era1Count = chapterProgress(1);
      const restored = (state.save.restoredChapters || []).length;
      return [
        { id: 'm_first', title: '첫 조각 복원', desc: '아무 레벨이나 1개 클리어', prog: Math.min(1, clearedCount), goal: 1, reward: 200 },
        { id: 'm_five', title: '견습 탐험가', desc: '캠페인 레벨 5개 클리어', prog: Math.min(5, clearedCount), goal: 5, reward: 500 },
        { id: 'm_perfect', title: '완벽한 기하학', desc: '힌트 없이 별 3개 클리어 2회', prog: Math.min(2, state.save.perfectClears), goal: 2, reward: 400 },
        { id: 'm_boss', title: '첫 수호자 격파', desc: '보스 레벨(10의 배수) 1개 클리어', prog: Math.min(1, bossCount), goal: 1, reward: 500 },
        { id: 'm_twenty', title: '노련한 고고학자', desc: '캠페인 레벨 20개 클리어', prog: Math.min(20, clearedCount), goal: 20, reward: 800 },
        { id: 'm_era1', title: '첫 랜드마크 완전 복원', desc: `첫 장소 ${getEraMeta(1).name} ${eraLen(1)}레벨 모두 클리어`, prog: era1Count, goal: eraLen(1), reward: 1500 },
        { id: 'm_quiz5', title: '박식한 탐험가', desc: '탐험 퀴즈 5번 맞히기', prog: Math.min(5, quizCorrectCount()), goal: 5, reward: 1500 },
        { id: 'm_combo10', title: '멈추지 않는 발걸음', desc: '연속 성공 10회', prog: Math.min(10, state.save.bestCombo || 0), goal: 10, reward: 1200 },
        { id: 'm_gold1', title: '황금 카드', desc: '금 카드 1장 모으기', prog: Math.min(1, cardCount('gold')), goal: 1, reward: 2000 },
        { id: 'm_share', title: '첫 도전장', desc: '친구에게 도전장 1번 보내기', prog: Math.min(1, state.save.sharedCount || 0), goal: 1, reward: 300 },
        { id: 'm_stars', title: '별빛 수집가', desc: '별 60개 모으기', prog: Math.min(60, state.save.stars), goal: 60, reward: 1000 },
        { id: 'm_hundred', title: '세계 일주 준비', desc: '캠페인 레벨 100개 클리어', prog: Math.min(100, clearedCount), goal: 100, reward: 1500 },
        { id: 'm_three_ch', title: '세 곳의 불가사의', desc: '랜드마크 3곳 완전 복원', prog: Math.min(3, restored), goal: 3, reward: 3000 },
        { id: 'm_lv1000', title: '천 걸음의 탐험가', desc: '레벨 1000 도달', prog: Math.min(1000, state.save.highestCleared), goal: 1000, reward: 5000 },
        { id: 'm_lv5000', title: '세계의 절반', desc: '레벨 5000 도달', prog: Math.min(5000, state.save.highestCleared), goal: 5000, reward: 20000 },
        { id: 'm_lv10000', title: '전설의 탐험가', desc: '최종 레벨 10000 클리어', prog: Math.min(10000, state.save.highestCleared), goal: 10000, reward: 100000 }
      ];
    }

    function renderLobby(animateLevelBtn = false) {
      const lv = state.selectedLevel;
      const era = getEraMeta(lv);
      const isBoss = lv % 10 === 0;

      const heroEl = document.getElementById('lobby-hero');
      const eraChanged = state.lastRenderedEra !== null && state.lastRenderedEra !== era.era;
      const firstGlobe = state.lastRenderedEra !== era.era;
      if (state.lastRenderedEra !== era.era) {
        heroEl.classList.remove('animate-landmark');
        void heroEl.offsetWidth;
        heroEl.classList.add('animate-landmark');
        state.lastRenderedEra = era.era;
      }
      setAppBg(era.full);
      const restored = renderMosaic({ hero: 'lobby-hero', sketch: 'lobby-hero-sketch', tiles: 'lobby-hero-tiles' }, era, { cur: lv });
      document.getElementById('lobby-hero-stamp').classList.toggle('hidden', restored < era.len);
      document.getElementById('lobby-hero-era').textContent = `${era.date} · ${era.place}`;
      document.getElementById('lobby-restore-text').textContent = `${restored} / ${era.len}`;
      document.getElementById('lobby-restore-pct').textContent = lobbyMilestoneText(era, restored);
      document.getElementById('lobby-restore-bar').style.width = `${restored / era.len * 100}%`;

      if (document.getElementById('lobby-chapter-badge')) document.getElementById('lobby-chapter-badge').textContent = era.lap > 1
        ? `${era.lap}회차 · CH ${pad2(era.chapter)}`
        : `CH ${pad2(era.chapter)} / ${CHAPTER_COUNT}`;
      document.getElementById('lobby-era-tag').textContent = `Chapter ${pad2(era.chapter)}${era.lap > 1 ? ` · ${era.lap}회차` : ''} · Lv.${era.start}–${era.end}`;
      document.getElementById('lobby-center-zone-name').textContent = era.baseName;
      document.getElementById('lobby-center-zone-desc').textContent = chapterIntro(era.era);
      if (firstGlobe || !lobbyGlobe) updateLobbyGlobe(era, eraChanged);
      else lobbyGlobe.setPins(globePins(true));

      document.getElementById('hud-coins').textContent = state.save.coins.toLocaleString();
      document.getElementById('hud-stars').textContent = state.save.stars.toLocaleString();
      const claimable = hasClaimableMission();
      document.getElementById('side-mission-dot').classList.toggle('hidden', !claimable);

      const rec = state.save.clearedLevels[lv];
      const starEl = document.getElementById('lobby-play-stars');
      starEl.classList.toggle('hidden', !rec);
      if (rec) starEl.textContent = '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars);

      document.getElementById('btn-lobby-prev').disabled = lv <= 1;
      document.getElementById('btn-lobby-next').disabled = lv >= MAX_LEVEL;
      document.getElementById('lobby-play-title').textContent = `레벨 ${lv}`;
      document.getElementById('lobby-play-sub').textContent = rec ? `${getDifficultyLabel(lv)} · 최고 ${formatTime(rec.bestTime)}` : getDifficultyLabel(lv);
      document.getElementById('lobby-play-boss-icon').classList.toggle('hidden', !isBoss);
      document.getElementById('btn-lobby-play').classList.toggle('boss', isBoss);

      if (animateLevelBtn) {
        const wrap = document.getElementById('lobby-play-level-wrap');
        wrap.classList.remove('animate-level-pop');
        void wrap.offsetWidth;
        wrap.classList.add('animate-level-pop');
      }
    }

    function stepSelectedLevel(delta) {
      const next = Math.max(1, Math.min(MAX_LEVEL, state.selectedLevel + delta));
      if (!state.sandboxMode && next > state.save.highestCleared + 1) {
        Sound.error();
        showToast('앞 레벨을 먼저 풀거나, 탐험 지도에서 체험 모드를 켜 주세요.', 'warn');
        return;
      }
      if (next === state.selectedLevel) return;
      const prevEra = getEraMeta(state.selectedLevel).era;
      const nextEra = getEraMeta(next).era;
      state.selectedLevel = next;
      persistSave();
      if (prevEra !== nextEra) {
        Sound.eraChange();
        showToast(`새 챕터 · ${getEraMeta(next).name}`, 'success');
      } else {
        Sound.step();
      }
      renderLobby(true);
    }

    function renderGameUI() {
      const p = state.puzzle;
      const chips = [`<span class="chip tabular-nums">${p.size}×${p.size}</span>`];
      Object.keys(RULE_NAMES).forEach(k => {
        if (k === 'survival') return;
        if (p.rules[k]) chips.push(`<span class="chip">${RULE_NAMES[k]}</span>`);
      });
      document.getElementById('game-rule-chips').innerHTML = chips.join('');
      document.getElementById('btn-verify-strict').classList.toggle('hidden', !p.rules.survival);
      renderGameTools();
      renderGameBoard();
    }

    function renderGameTools() {
      const p = state.puzzle;
      const shapeBtns = ALL_SHAPE_IDS.map(id => {
        const sh = SHAPES[id], ok = p.shapes.includes(id);
        return `<button onclick="inputShape('${id}')" ${ok ? '' : 'disabled'} class="relic-btn" aria-label="${sh.name} (${sh.vertices})">
            ${renderRelicSVG(id, 'w-7 h-7', state.showVertexNums)}
            <span class="text-[0.625rem] font-bold leading-none">${sh.shortName}</span>
          </button>`;
      }).join('');
      const eraseBtn = `<button onclick="inputShape(null)" class="relic-btn" aria-label="지우기">
          <span class="w-7 h-7 flex items-center justify-center text-[var(--seal)]">${ico('eraser', 'w-6 h-6')}</span>
          <span class="text-[0.625rem] font-bold leading-none">지우기</span>
        </button>`;
      document.getElementById('shape-palette').innerHTML = shapeBtns + eraseBtn;

      document.getElementById('btn-tool-notes').classList.toggle('on', state.noteMode);
      document.getElementById('btn-tool-vnum').classList.toggle('on', state.showVertexNums);
      document.getElementById('tool-notes-label').textContent = state.noteMode ? '메모 중' : '메모';
      document.getElementById('tool-vnum-label').textContent = '숫자';
      document.getElementById('btn-tool-undo').disabled = state.undoStack.length === 0;
      document.getElementById('btn-tool-redo').disabled = state.redoStack.length === 0;
      document.getElementById('game-coins-box').textContent = `${state.save.coins.toLocaleString()}G`;

      const mp = document.getElementById('game-mode-pill');
      mp.textContent = state.noteMode ? '메모 입력 중' : '확정 입력';
      mp.className = state.noteMode ? 'chip !bg-[#6b4a86] !text-white !border-[#6b4a86]' : 'chip';
    }

    function renderGameBoard() {
      const p = state.puzzle, n = p.size, ev = evaluateBoard();

      const errEl = document.getElementById('game-err-box');
      errEl.innerHTML = '실수 ' + [...Array(missMax()).keys()].map(i => `<b class="${i < state.mistakes ? 'text-[#e0573f]' : 'text-[#c9d6c2]'}">✕</b>`).join('');
      errEl.className = state.mistakes >= 2 ? 'chip tabular-nums !border-[#e0573f]' : 'chip tabular-nums';

      const hBox = document.getElementById('game-hearts-box');
      hBox.classList.toggle('hidden', !p.rules.survival);
      if (p.rules.survival) {
        hBox.innerHTML = Array.from({ length: p.maxLives || 3 }, (_, i) => ico('heart', 'w-3.5 h-3.5', i < state.lives)).join('');
      }

      // 실제 화면 폭에 맞춰 셀 크기 계산
      const shellW = Math.min(document.querySelector('.app-shell').clientWidth || window.innerWidth, 460);
      const gapPx = p.rules.inequalities ? 10 : 6;
      const sumWpx = n >= 5 ? 46 : 54;
      const basePx = n === 3 ? 74 : n === 4 ? 64 : n === 5 ? 52 : 46;
      const avail = shellW - 20 - 24 - 8 - 6;
      const cellPx = Math.max(n === 6 ? 34 : 38, Math.min(basePx, Math.floor((avail - sumWpx - gapPx * n) / n)));
      const sumHpx = Math.max(34, Math.min(n >= 5 ? 44 : 50, cellPx - 6));
      const cellStyle = `width:${cellPx}px;height:${cellPx}px;`;
      const svgPx = Math.round(cellPx * (n === 3 ? 0.66 : 0.68));
      const gapCls = p.rules.inequalities ? 'gap-2.5' : 'gap-1.5';
      const curVal = state.board[state.cursor.r] ? state.board[state.cursor.r][state.cursor.c] : null;

      const rightIneq = {}, downIneq = {};
      p.inequalities.forEach((iq, i) => {
        const st = ev.ineqStatus[i];
        if (iq.r1 === iq.r2 && iq.c2 === iq.c1 + 1) rightIneq[`${iq.r1},${iq.c1}`] = { sym: iq.op, st, r2: iq.r2, c2: iq.c2 };
        else if (iq.c1 === iq.c2 && iq.r2 === iq.r1 + 1) downIneq[`${iq.r1},${iq.c1}`] = { sym: iq.op === '>' ? '∨' : '∧', st, r2: iq.r2, c2: iq.c2 };
      });

      const cageMap = {};
      p.cages.forEach((cg, idx) => {
        const set = new Set(cg.cells.map(([r, c]) => `${r},${c}`));
        cg.cells.forEach(([r, c], ci) => {
          cageMap[`${r},${c}`] = {
            cg, st: ev.cageStatus[idx], isHead: ci === 0,
            top: !set.has(`${r-1},${c}`), bottom: !set.has(`${r+1},${c}`),
            left: !set.has(`${r},${c-1}`), right: !set.has(`${r},${c+1}`)
          };
        });
      });

      const linkMap = {};
      p.links.forEach((lk, idx) => {
        const info = { label: lk.label, type: lk.type, style: LINK_STYLES[lk.styleIdx] || LINK_STYLES[0], st: ev.linkStatus[idx] };
        linkMap[`${lk.r1},${lk.c1}`] = info; linkMap[`${lk.r2},${lk.c2}`] = info;
      });

      function sumBadgeCls(cur, target, full, isBlind) {
        if (isBlind) {
          if (full && cur % 2 !== target % 2) return 'sum-err';
          if (full && cur % 2 === target % 2) return 'sum-ok';
          return 'sum-blind';
        }
        if (cur > target || (full && cur !== target)) return 'sum-err';
        if (cur === target) return 'sum-ok';
        return 'sum-idle';
      }
      const iqCls = st => st === 'error' ? 'iq iq-err animate-shake' : st === 'ok' ? 'iq iq-ok' : 'iq';

      let html = `<div class="inline-flex flex-col items-center">`;
      if (p.rules.diagonals) {
        const aCls = sumBadgeCls(ev.antiSum, p.antiDiagTarget, ev.antiFull, false);
        html += `<div class="w-full flex justify-end mb-1.5"><div style="width:${sumWpx}px" class="sum ${aCls} py-1"><span class="text-[0.75rem] font-bold leading-none">↙ ${p.antiDiagTarget}</span><span class="text-[0.5625rem] opacity-75 font-semibold">${ev.antiSum}/${p.antiDiagTarget}</span></div></div>`;
      }

      html += `<div class="inline-grid ${gapCls}" style="grid-template-columns: repeat(${n}, auto) auto;">`;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const val = state.board[r][c], fixed = isFixed(r, c);
          const isCur = state.cursor.r === r && state.cursor.c === c;
          const isConf = ev.conflictCells.has(`${r},${c}`);
          const isHint = state.activeHintCell && state.activeHintCell.r === r && state.activeHintCell.c === c;
          const onDiag = p.rules.diagonals && (r === c || r + c === n - 1);
          const fogged = p.rules.fog && !state.revealedFog[r][c];

          let cls = 'cell' + (fixed ? ' cell-fixed' : onDiag ? ' cell-diag' : '');
          if (!isConf && !fixed && !isCur && !fogged && (r === state.cursor.r || c === state.cursor.c)) cls += ' cell-line';
          if (!isCur && !fogged && curVal && val === curVal) cls += ' cell-same';
          if (isConf && !fogged) cls += ' cell-conf';
          if (isCur) cls += ' cell-cur';
          if (isHint) cls += ' animate-hint';

          let inner = '';
          if (fogged) {
            inner = `<div class="absolute inset-0 rounded-[10px] fog-tile flex items-center justify-center">${ico('cloud', 'w-5 h-5')}</div>`;
          } else if (val) {
            inner = renderRelicSVG(val, '', state.showVertexNums).replace('<svg class="', `<svg style="width:${svgPx}px;height:${svgPx}px" class="`);
          } else if (state.notes[r][c].size > 0) {
            const nPx = Math.max(13, Math.round(cellPx / 3.3));
            inner = `<div class="grid grid-cols-3 w-full h-full p-0.5 items-center justify-items-center">${p.shapes.map(id => state.notes[r][c].has(id) ? noteIcon(id).replace('<svg class="', `<svg style="width:${nPx}px;height:${nPx}px" class="`) : '<div></div>').join('')}</div>`;
          } else {
            inner = `<span class="w-1.5 h-1.5 rounded-full ${onDiag ? 'bg-[#9fb39a]' : 'bg-[#d3c3a1]'}"></span>`;
          }

          let cageHtml = '';
          const ci = cageMap[`${r},${c}`];
          if (ci && !fogged) {
            const col = ci.st === 'error' ? '#a2402c' : ci.st === 'ok' ? '#3d6b5f' : ci.cg.color;
            const stStr = [
              ci.top ? `border-top:2px dashed ${col};` : '',
              ci.bottom ? `border-bottom:2px dashed ${col};` : '',
              ci.left ? `border-left:2px dashed ${col};` : '',
              ci.right ? `border-right:2px dashed ${col};` : ''
            ].join('');
            cageHtml = `<div class="pointer-events-none absolute inset-0.5 rounded-lg" style="${stStr}">${ci.isHead ? `<span class="absolute -top-1 -left-1 px-1 rounded bg-[#f9f3e4] text-[0.5625rem] font-extrabold leading-tight border" style="color:${col};border-color:${col}">${ci.cg.target}</span>` : ''}</div>`;
          }

          let linkHtml = '';
          const li = linkMap[`${r},${c}`];
          if (li && !fogged) {
            const bg = li.st === 'error' ? '#a2402c' : li.st === 'ok' ? '#3d6b5f' : li.style.color;
            linkHtml = `<span class="pointer-events-none absolute bottom-0.5 right-0.5 px-1 rounded text-[0.5rem] font-extrabold leading-tight text-white" style="background:${bg}">${li.label}${li.type}</span>`;
          }

          let rIqHtml = '';
          const rIq = rightIneq[`${r},${c}`];
          if (rIq && (!p.rules.fog || (state.revealedFog[r][c] && state.revealedFog[rIq.r2][rIq.c2]))) {
            rIqHtml = `<div class="pointer-events-none absolute top-1/2 -right-2.5 -translate-y-1/2 translate-x-1/2 z-20 ${iqCls(rIq.st)}">${rIq.sym}</div>`;
          }
          let dIqHtml = '';
          const dIq = downIneq[`${r},${c}`];
          if (dIq && (!p.rules.fog || (state.revealedFog[r][c] && state.revealedFog[dIq.r2][dIq.c2]))) {
            dIqHtml = `<div class="pointer-events-none absolute -bottom-2.5 left-1/2 -translate-x-1/2 translate-y-1/2 z-20 ${iqCls(dIq.st)}">${dIq.sym}</div>`;
          }

          html += `
            <div class="relative">
              <button onclick="handleCellClick(${r},${c})" style="${cellStyle}" aria-label="${r+1}행 ${c+1}열" class="relative flex items-center justify-center ${cls}">
                ${inner}${cageHtml}${linkHtml}
                ${fixed && !fogged ? `<span class="absolute top-1 right-1 text-[#7a5c3e] opacity-60">${ico('lock', 'w-2.5 h-2.5')}</span>` : ''}
              </button>
              ${rIqHtml}${dIqHtml}
            </div>`;
        }

        const isBR = p.blindRows.has(r);
        const rCls = sumBadgeCls(ev.rowSums[r], p.rowTargets[r], ev.rowFull[r], isBR);
        html += `
          <div style="width:${sumWpx}px;height:${cellPx}px;" class="sum ${rCls}">
            ${isBR
              ? `<span class="text-[0.9375rem] font-bold leading-none">?</span><span class="mt-1 px-1.5 rounded bg-black/20 text-[0.625rem] font-bold">${p.rowParity[r]}</span>`
              : `<span class="font-display text-[1.125rem] leading-none">${p.rowTargets[r]}</span><span class="text-[0.5625rem] opacity-75 mt-1 font-semibold">${ev.rowSums[r]}/${p.rowTargets[r]}</span>`}
          </div>`;
      }

      for (let c = 0; c < n; c++) {
        const isBC = p.blindCols.has(c);
        const cCls = sumBadgeCls(ev.colSums[c], p.colTargets[c], ev.colFull[c], isBC);
        html += `
          <div style="width:${cellPx}px;height:${sumHpx}px;" class="sum ${cCls}">
            ${isBC
              ? `<span class="text-[0.9375rem] font-bold leading-none">?</span><span class="mt-1 px-1.5 rounded bg-black/20 text-[0.625rem] font-bold">${p.colParity[c]}</span>`
              : `<span class="font-display text-[1.125rem] leading-none">${p.colTargets[c]}</span><span class="text-[0.5625rem] opacity-75 mt-1 font-semibold">${ev.colSums[c]}/${p.colTargets[c]}</span>`}
          </div>`;
      }

      if (p.rules.diagonals) {
        const mCls = sumBadgeCls(ev.mainSum, p.mainDiagTarget, ev.mainFull, false);
        html += `<div style="width:${sumWpx}px;height:${sumHpx}px;" class="sum ${mCls}"><span class="text-[0.75rem] font-bold leading-none">↘ ${p.mainDiagTarget}</span><span class="text-[0.5625rem] opacity-75 font-semibold">${ev.mainSum}/${p.mainDiagTarget}</span></div>`;
      } else {
        html += `<div style="width:${sumWpx}px;height:${sumHpx}px;" class="sum sum-corner text-[0.6875rem] font-bold">합계</div>`;
      }

      html += `</div></div>`;
      document.getElementById('matrix-grid-container').innerHTML = html;
    }
