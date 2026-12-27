    // v14: 납작한 한 가지 색 유물. 석판만 노란색이라 숫자를 진하게
    var RELIC_FLAT = {
      C: ['#2f7fc4', '#fff', 26.2, '<circle cx="20" cy="20" r="16.5"/>'],
      T: ['#2b8c51', '#fff', 30.6, '<path d="M17.4 5.6a3 3 0 0 1 5.200 0l13.600 24.300a3 3 0 0 1-2.600 4.500H6.400a3 3 0 0 1-2.600-4.500z"/>'],
      S: ['#efae2b', '#3d2600', 26.2, '<rect x="4.5" y="4.5" width="31" height="31" rx="6"/>'],
      P: ['#8653c6', '#fff', 27.2, '<path d="M18.200 4.300a3 3 0 0 1 3.600 0l12.900 9.400a3 3 0 0 1 1.100 3.400l-4.900 15.100a3 3 0 0 1-2.900 2.100H12a3 3 0 0 1-2.900-2.100L4.200 17.100a3 3 0 0 1 1.100-3.400z"/>'],
      H: ['#d2503a', '#fff', 26.2, '<path d="M18.500 3.500a3 3 0 0 1 3 0l12 6.900a3 3 0 0 1 1.500 2.600v14a3 3 0 0 1-1.500 2.600l-12 6.900a3 3 0 0 1-3 0l-12-6.900A3 3 0 0 1 5 27V13a3 3 0 0 1 1.500-2.600z"/>']
    };
    function renderRelicSVG(shapeId, sizeClass = 'w-8 h-8', showNum = false, numSize = 17) {
      const sh = SHAPES[shapeId], f = RELIC_FLAT[shapeId];
      if (!sh) return '';
      const num = showNum ? `<text x="20" y="${f[2] + (numSize - 17) * 0.36}" text-anchor="middle" fill="${f[1]}" font-family="Pretendard, sans-serif" font-weight="800" font-size="${numSize}">${sh.vertices}</text>` : '';
      return `<svg class="${sizeClass}" viewBox="0 0 40 40"><g fill="${f[0]}">${f[3]}</g>${num}</svg>`;
    }

    function showToast(msg, type = 'info') {
      const box = document.getElementById('toast-container');
      const styles = {
        info: 'bg-[#22261f] text-white',
        warn: 'bg-[#7d5214] text-white',
        error: 'bg-[#b23c27] text-white',
        success: 'bg-[#1f6a3a] text-white'
      };
      const el = document.createElement('div');
      el.className = `pointer-events-auto px-5 py-3 rounded-full text-[0.9375rem] font-semibold text-center animate-modal ${styles[type] || styles.info}`;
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
      const bossCount = clearedKeys.filter(k => V16 ? !!bossOf(k) : k % 10 === 0).length;
      const era1Count = chapterProgress(1);
      const restored = (state.save.restoredChapters || []).length;
      return [
        { id: 'm_first', title: '첫 조각 복원', desc: '아무 레벨이나 1개 클리어', prog: Math.min(1, clearedCount), goal: 1, reward: 200 },
        { id: 'm_five', title: '견습 탐험가', desc: '레벨 5개 클리어', prog: Math.min(5, clearedCount), goal: 5, reward: 500 },
        { id: 'm_perfect', title: '완벽한 기하학', desc: '힌트 없이 별 3개 클리어 2회', prog: Math.min(2, state.save.perfectClears), goal: 2, reward: 400 },
        { id: 'm_boss', title: '첫 수호자 격파', desc: V16 ? '장소의 마지막 보스 판 1개 클리어' : '보스 레벨(10의 배수) 1개 클리어', prog: Math.min(1, bossCount), goal: 1, reward: 500 },
        { id: 'm_twenty', title: '노련한 고고학자', desc: '레벨 20개 클리어', prog: Math.min(20, clearedCount), goal: 20, reward: 800 },
        { id: 'm_era1', title: '첫 랜드마크 완전 복원', desc: `첫 장소 ${getEraMeta(1).name} ${eraLen(1)}레벨 모두 클리어`, prog: era1Count, goal: eraLen(1), reward: 1500 },
        { id: 'm_quiz5', title: '박식한 탐험가', desc: '탐험 퀴즈 5번 맞히기', prog: Math.min(5, quizCorrectCount()), goal: 5, reward: 1500 },
        { id: 'm_combo10', title: '멈추지 않는 발걸음', desc: '연속 성공 10회', prog: Math.min(10, state.save.bestCombo || 0), goal: 10, reward: 1200 },
        { id: 'm_gold1', title: '황금 카드', desc: '금 카드 1장 모으기', prog: Math.min(1, cardCount('gold')), goal: 1, reward: 2000 },
        { id: 'm_share', title: '첫 도전장', desc: '친구에게 도전장 1번 보내기', prog: Math.min(1, state.save.sharedCount || 0), goal: 1, reward: 300 },
        { id: 'm_stars', title: '별빛 수집가', desc: '별 60개 모으기', prog: Math.min(60, state.save.stars), goal: 60, reward: 1000 },
        { id: 'm_hundred', title: '세계 일주 준비', desc: '레벨 100개 클리어', prog: Math.min(100, clearedCount), goal: 100, reward: 1500 },
        { id: 'm_three_ch', title: '세 곳의 불가사의', desc: '랜드마크 3곳 완전 복원', prog: Math.min(3, restored), goal: 3, reward: 3000 },
        { id: 'm_lv1000', title: '먼 길의 탐험가', desc: '레벨 500 도달', prog: Math.min(500, state.save.highestCleared), goal: 500, reward: 5000 },
        { id: 'm_lv5000', title: '세계의 절반', desc: '레벨 1000 도달', prog: Math.min(1000, state.save.highestCleared), goal: 1000, reward: 20000 },
        { id: 'm_lv10000', title: '전설의 탐험가', desc: `마지막 레벨 ${MAX_LEVEL} 클리어`, prog: Math.min(MAX_LEVEL, state.save.highestCleared), goal: MAX_LEVEL, reward: 100000 }
      ];
    }

    /* v12: 홈(여행 포스터). 다른 탭은 js_v12.js 의 renderTab 이 그림 */
    function renderLobby() {
      const lv = state.selectedLevel, era = getEraMeta(lv);
      setAppBg(null);
      renderHome(era, lv);
      document.getElementById('hud-coins').textContent = state.save.coins.toLocaleString();
      document.getElementById('side-mission-dot').classList.toggle('hidden', !hasClaimableMission());
      document.getElementById('btn-lobby-prev').disabled = lv <= 1;
      document.getElementById('btn-lobby-next').disabled = lv >= MAX_LEVEL;
    }

    function stepSelectedLevel(delta) {
      const next = Math.max(1, Math.min(MAX_LEVEL, state.selectedLevel + delta));
      if (!state.sandboxMode && next > state.save.highestCleared + 1) {
        Sound.error();
        showToast('앞 레벨을 먼저 풀어 주세요.', 'warn');
        return;
      }
      if (next === state.selectedLevel) return;
      const prevEra = getEraMeta(state.selectedLevel).era;
      const nextEra = getEraMeta(next).era;
      state.selectedLevel = next;
      persistSave();
      if (prevEra !== nextEra) {
        Sound.eraChange();
        showToast(`새 장소 · ${getEraMeta(next).name}`, 'success');
      } else {
        Sound.step();
      }
      renderLobby(true);
    }

    function renderGameUI() {
      const p = state.puzzle;
      const names = Object.keys(RULE_NAMES).filter(k => k !== 'survival' && p.rules[k]).map(k => RULE_NAMES[k]);
      document.getElementById('game-rule-chips').textContent = [`${p.size}×${p.size}`, ...names.map(x => x.replace(/ /g, '\u00a0'))].join('\u00a0· ');
      document.getElementById('btn-verify-strict').classList.toggle('hidden', !p.rules.survival);
      renderGameTools();
      renderGameBoard();
    }

    function renderGameTools() {
      const p = state.puzzle, $ = id => document.getElementById(id);
      $('shape-palette').innerHTML = ALL_SHAPE_IDS.map(id => {
        const sh = SHAPES[id], ok = p.shapes.includes(id);
        return `<button onclick="inputShape('${id}')" ${ok ? '' : 'disabled'} class="relic-btn" aria-label="${sh.name} (${sh.vertices})">${renderRelicSVG(id, '', state.showVertexNums)}</button>`;
      }).join('');
      $('shape-palette').classList.toggle('memo', state.noteMode);
      $('btn-tool-notes').classList.toggle('on', state.noteMode);
      $('btn-tool-notes').setAttribute('aria-pressed', state.noteMode);
      $('tool-notes-label').textContent = state.noteMode ? '메모 중' : '메모';
      $('tool-vnum-label').textContent = state.showVertexNums ? '유물 숫자 숨기기' : '유물 숫자 보이기';
      $('btn-tool-undo').disabled = state.undoStack.length === 0;
      $('btn-tool-redo').disabled = state.redoStack.length === 0;
      $('game-coins-box').textContent = `${state.save.coins.toLocaleString()}G`;
      $('game-mode-pill').textContent = state.noteMode ? '메모 입력 중' : '확정 입력';
    }

    function renderGameBoard() {
      const p = state.puzzle, n = p.size, ev = evaluateBoard();

      const errEl = document.getElementById('game-err-box'), left = Math.max(0, missMax() - state.mistakes);
      errEl.innerHTML = [...Array(missMax()).keys()].map(i => `<i class="${i < left ? '' : 'off'}"></i>`).join('') + `기회 ${left}번`;
      errEl.classList.toggle('low', left <= 1);

      const hBox = document.getElementById('game-hearts-box');
      hBox.classList.toggle('hidden', !p.rules.survival);
      if (p.rules.survival) {
        hBox.innerHTML = Array.from({ length: p.maxLives || 3 }, (_, i) => ico('heart', 'w-4 h-4', i < state.lives)).join('');
      }

      // 실제 화면 폭에 맞춰 칸 크기 계산 (양옆 여백 12씩)
      const shellW = Math.min(document.querySelector('.app-shell').clientWidth || window.innerWidth, 460);
      const gap = p.rules.inequalities ? 10 : n >= 6 ? 6 : 8;
      const sumW = n >= 6 ? 40 : n === 5 ? 46 : 52;
      const cell = Math.min({ 3: 88, 4: 72, 5: 58 }[n] || 52, Math.floor((shellW - 24 - sumW - gap * n) / n),
        Math.max(38, Math.floor((window.innerHeight - 330 - (p.rules.diagonals ? 40 : 0) - gap * n) / n)));
      const sumH = Math.max(36, Math.min(48, cell));
      const relic = Math.round(cell * 0.7);
      const curVal = state.board[state.cursor.r] ? state.board[state.cursor.r][state.cursor.c] : null;
      const seen = (r, c) => !p.rules.fog || state.revealedFog[r][c];

      const rightIneq = {}, downIneq = {};
      p.inequalities.forEach((iq, i) => {
        const it = { sym: iq.op, st: ev.ineqStatus[i], r2: iq.r2, c2: iq.c2 };
        if (iq.r1 === iq.r2 && iq.c2 === iq.c1 + 1) rightIneq[`${iq.r1},${iq.c1}`] = it;
        else if (iq.c1 === iq.c2 && iq.r2 === iq.r1 + 1) downIneq[`${iq.r1},${iq.c1}`] = it;
      });

      const cageMap = {};
      p.cages.forEach((cg, idx) => {
        const has = (r, c) => cg.cells.some(([a, b]) => a === r && b === c);
        cg.cells.forEach(([r, c], ci) => {
          cageMap[`${r},${c}`] = { cg, k: idx % 6, st: ev.cageStatus[idx], isHead: ci === 0, t: has(r - 1, c), b: has(r + 1, c), l: has(r, c - 1), r: has(r, c + 1) };
        });
      });

      const linkMap = {};
      p.links.forEach((lk, idx) => {
        const info = { label: lk.label, type: lk.type, style: LINK_STYLES[lk.styleIdx] || LINK_STYLES[0], st: ev.linkStatus[idx] };
        linkMap[`${lk.r1},${lk.c1}`] = info; linkMap[`${lk.r2},${lk.c2}`] = info;
      });

      // 합계: 큰 숫자 + 얼마 남았는지
      function sumBox(cur, target, full, parity, attr, w, h, arrow) {
        let cls = '', big = target, sub;
        if (parity) {
          big = parity; sub = '합이';
          if (full) { const ok = cur % 2 === target % 2; cls = ok ? 'sum-ok' : 'sum-err'; sub = ok ? '완성' : '안 맞음'; }
          return `<div style="width:${w}px;height:${h}px" class="sum sum-blind ${cls}" ${attr}><small>${sub}</small><b>${big}</b></div>`;
        }
        if (cur > target) { cls = 'sum-err'; sub = `${cur - target} 넘음`; }
        else if (cur === target) { cls = 'sum-ok'; sub = '완성'; }
        else if (full) { cls = 'sum-err'; sub = `${target - cur} 모자람`; }
        else sub = `${target - cur} 남음`;
        return `<div style="width:${w}px;height:${h}px" class="sum ${cls}${arrow ? ' dg' : ''}${w < 42 ? ' tight' : ''}" ${attr}><b>${arrow ? `<i>${arrow}</i>` : ''}${big}</b><small>${sub}</small></div>`;
      }
      const chev = (iq, down) => {
        const rot = down ? (iq.sym === '>' ? 90 : -90) : (iq.sym === '>' ? 0 : 180);
        return `<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${rot}deg)"><path d="M9 5.500l6.500 6.500L9 18.500"/></svg>`;
      };
      const iqCls = st => st === 'error' ? 'iq iq-err animate-shake' : st === 'ok' ? 'iq iq-ok' : 'iq';

      let html = `<div class="inline-flex flex-col items-end">`;
      if (p.rules.diagonals) html += `<div class="mb-1">${sumBox(ev.antiSum, p.antiDiagTarget, ev.antiFull, null, '', sumW, 34, '↙')}</div>`;
      html += `<div class="inline-grid" style="gap:${gap}px;grid-template-columns:repeat(${n},auto) auto">`;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const key = `${r},${c}`, val = state.board[r][c], fixed = isFixed(r, c), fogged = !seen(r, c);
          const isCur = state.cursor.r === r && state.cursor.c === c, isConf = ev.conflictCells.has(key);
          const onDiag = p.rules.diagonals && (r === c || r + c === n - 1);
          const ci = !fogged && cageMap[key], li = !fogged && linkMap[key];

          let cls = 'cell' + (fixed ? ' cell-fixed' : onDiag ? ' cell-diag' : '');
          if (ci) cls += ` in-cage cage-${ci.k}`;
          if (!isConf && !fixed && !isCur && !fogged && (r === state.cursor.r || c === state.cursor.c)) cls += ' cell-line';
          if (!isCur && !fogged && curVal && val === curVal) cls += ' cell-same';
          if (isConf && !fogged) cls += ' cell-conf';
          if (isCur) cls += ' cell-cur';
          if (state.activeHintCell && state.activeHintCell.r === r && state.activeHintCell.c === c) cls += ' animate-hint';

          let inner = '';
          if (fogged) {
            inner = `<span class="absolute inset-0 fog-tile flex items-center justify-center">${ico('cloud', 'w-5 h-5')}</span>`;
          } else if (val) {
            inner = renderRelicSVG(val, '', state.showVertexNums).replace('<svg class="', `<svg style="width:${relic}px;height:${relic}px" class="`);
          } else if (state.notes[r][c].size > 0) {
            const nPx = Math.max(13, Math.round(cell / 3.3));
            inner = `<span class="grid grid-cols-3 w-full h-full p-1 items-center justify-items-center">${p.shapes.map(id => state.notes[r][c].has(id) ? noteIcon(id).replace('<svg class="', `<svg style="width:${nPx}px;height:${nPx}px" class="`) : '<i></i>').join('')}</span>`;
          }

          let band = '', tag = '';
          if (ci) {
            const e = Math.min(4, gap / 2), g = gap / 2 + 0.5, R = 20, q = (a, b) => (a || b ? 0 : R) + 'px';
            band = `<i class="cage-band cage-${ci.k}" style="top:${-(ci.t ? g : e)}px;bottom:${-(ci.b ? g : e)}px;left:${-(ci.l ? g : e)}px;right:${-(ci.r ? g : e)}px;border-radius:${q(ci.t, ci.l)} ${q(ci.t, ci.r)} ${q(ci.b, ci.r)} ${q(ci.b, ci.l)}"></i>`;
            if (ci.isHead) tag = `<span class="cage-tag ${ci.st === 'error' ? 'err' : ci.st === 'ok' ? 'ok' : ''}">${ci.cg.target}</span>`;
          }
          const link = li ? `<span class="link-tag" style="background:${li.st === 'error' ? '#b23c27' : li.st === 'ok' ? '#1f6a3a' : li.style.color}">${li.label}${li.type}</span>` : '';

          const rI = rightIneq[key], dI = downIneq[key];
          const rHtml = rI && !fogged && seen(rI.r2, rI.c2) ? `<div class="iq-r ${iqCls(rI.st)}" style="right:${-gap / 2}px">${chev(rI)}</div>` : '';
          const dHtml = dI && !fogged && seen(dI.r2, dI.c2) ? `<div class="iq-d ${iqCls(dI.st)}" style="bottom:${-gap / 2}px">${chev(dI, true)}</div>` : '';

          html += `<div class="relative">${band}<button onclick="handleCellClick(${r},${c})" style="width:${cell}px;height:${cell}px;--cr:${Math.round(cell * 0.26)}px" aria-label="${r + 1}행 ${c + 1}열" class="relative flex items-center justify-center ${cls}">${inner}${link}</button>${tag}${rHtml}${dHtml}</div>`;
        }
        html += sumBox(ev.rowSums[r], p.rowTargets[r], ev.rowFull[r], p.blindRows.has(r) ? p.rowParity[r] : null, `data-rsum="${r}"`, sumW, cell);
      }
      for (let c = 0; c < n; c++) html += sumBox(ev.colSums[c], p.colTargets[c], ev.colFull[c], p.blindCols.has(c) ? p.colParity[c] : null, `data-csum="${c}"`, cell, sumH);
      html += p.rules.diagonals ? sumBox(ev.mainSum, p.mainDiagTarget, ev.mainFull, null, '', sumW, sumH, '↘') : '<div></div>';
      html += `</div></div>`;
      document.getElementById('matrix-grid-container').innerHTML = html;
    }
