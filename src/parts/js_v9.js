
    /* =========================================================================
     * v9: 판 안의 손맛 · 막힘 방지 · 탐험가 레벨 · 탐험 장비
     * ========================================================================= */
    ICONS.lens = '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/><path d="M8 8.5a3.5 3.5 0 0 1 3-1.5"/>';
    ICONS.pack = '<path d="M8 7V5.5A2.5 2.5 0 0 1 10.5 3h3A2.5 2.5 0 0 1 16 5.5V7"/><rect x="4" y="7" width="16" height="14" rx="4"/><path d="M8 13h8M10 13v3h4v-3"/>';
    ICONS.clover = '<path d="M12 12c-3.5 0-5.5-1.6-5.5-3.8S8.2 4.5 10 5.2c.8.3 1.5 1 2 2 .5-1 1.2-1.7 2-2 1.8-.7 3.5.8 3.5 3S15.5 12 12 12zm0 0c0 3.5-1.6 5.5-3.8 5.5S4.5 15.8 5.2 14"/><path d="M12 12c3.5 0 5.5 1.6 5.5 3.8"/><path d="M12 12l1.5 9"/>';
    ICONS.bolt = '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>';

    /* ---------- 공용 효과음 (iOS는 진동이 없어 소리·화면으로 대신) ---------- */
    var _v9ctx = null;
    function v9tone(freq, dur, type, vol, delay) {
      if (!Sound.isEnabled()) return;
      try {
        if (!_v9ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; _v9ctx = new AC(); }
        if (_v9ctx.state === 'suspended') _v9ctx.resume();
        const t = _v9ctx.currentTime + (delay || 0), o = _v9ctx.createOscillator(), g = _v9ctx.createGain();
        o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.07, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
        o.connect(g); g.connect(_v9ctx.destination); o.start(t); o.stop(t + dur + 0.02);
      } catch (e) {}
    }
    var PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
    var _streak = 0, _v9Lined = false;
    function streakFreq(n) { return 523.25 * Math.pow(2, PENTA[Math.min(PENTA.length - 1, Math.max(0, n - 1))] / 12); }
    function chime(base) { [0, 4, 7, 12].forEach((s, i) => v9tone(base * Math.pow(2, s / 12), 0.22, 'triangle', 0.06, 0.09 + i * 0.06)); }

    /* ---------- A. 줄 완성 · 연속 정답 · 마지막 칸 ---------- */
    function doneLines() {
      const p = state.puzzle, ev = evaluateBoard(), n = p.size, out = new Set();
      const okLine = cells => cells.every(([r, c]) => !ev.conflictCells.has(`${r},${c}`));
      for (let i = 0; i < n; i++) {
        const rOk = ev.rowFull[i] && (p.blindRows.has(i) ? ev.rowSums[i] % 2 === p.rowTargets[i] % 2 : ev.rowSums[i] === p.rowTargets[i]);
        if (rOk && okLine([...Array(n).keys()].map(c => [i, c]))) out.add('r' + i);
        const cOk = ev.colFull[i] && (p.blindCols.has(i) ? ev.colSums[i] % 2 === p.colTargets[i] % 2 : ev.colSums[i] === p.colTargets[i]);
        if (cOk && okLine([...Array(n).keys()].map(r => [r, i]))) out.add('c' + i);
      }
      return out;
    }
    function cellEl(r, c) { return document.querySelector(`#matrix-grid-container button[aria-label="${r + 1}행 ${c + 1}열"]`); }
    function flashLines(keys, r0, c0) {
      const n = state.puzzle.size;
      keys.forEach(k => {
        const isRow = k[0] === 'r', i = +k.slice(1);
        for (let j = 0; j < n; j++) {
          const r = isRow ? i : j, c = isRow ? j : i, el = cellEl(r, c);
          if (!el) continue;
          el.style.setProperty('--d', `${Math.abs(isRow ? c - c0 : r - r0) * 55}ms`);
          el.classList.remove('v9-flash'); void el.offsetWidth; el.classList.add('v9-flash');
        }
      });
    }
    function popText(r, c, text, gold) {
      const el = cellEl(r, c);
      if (!el) return;
      const b = el.getBoundingClientRect(), d = document.createElement('div');
      d.className = 'v9-pop' + (gold ? ' v9-pop-gold' : '');
      d.textContent = text;
      d.style.left = `${b.left + b.width / 2}px`; d.style.top = `${b.top}px`;
      document.body.appendChild(d);
      setTimeout(() => d.remove(), 900);
    }
    function goldSweep() {
      const cells = document.querySelectorAll('#matrix-grid-container button.cell');
      let maxD = 0;
      cells.forEach(el => {
        const m = (el.getAttribute('aria-label') || '').match(/(\d+)행 (\d+)열/);
        const d = m ? (+m[1] + +m[2] - 2) * 70 : 0;
        maxD = Math.max(maxD, d);
        el.style.setProperty('--d', `${d}ms`);
        el.classList.add('v9-gold');
      });
      [0, 4, 7, 12, 16].forEach((s, i) => v9tone(659.25 * Math.pow(2, s / 12), 0.3, 'sine', 0.05, i * 0.07));
      return maxD + 650;
    }

    /* ---------- B. 탐험가 레벨 ---------- */
    var EXP_TITLES = [[1, '견습 탐험가'], [5, '탐험가'], [10, '숙련 탐험가'], [20, '베테랑 탐험가'], [35, '대탐험가'], [50, '전설의 탐험가']];
    function xpNeed(L) { return 50 + 20 * (L - 1); }
    function expTitle(L) { let t = EXP_TITLES[0][1]; EXP_TITLES.forEach(([l, n]) => { if (L >= l) t = n; }); return t; }
    function xpState() {
      const s = state.save;
      if (!s.xp) {
        // 기존 기록을 경험치로 바꿔 시작 (보상은 주지 않음)
        let total = 0;
        Object.values(s.clearedLevels || {}).forEach(v => { total += 10 + 5 * ((v && v.stars) || 1); });
        let L = 1;
        while (total >= xpNeed(L)) { total -= xpNeed(L); L++; }
        s.xp = { L, x: total, seen: L };
      }
      return s.xp;
    }
    function levelReward(L) {
      const g = 100 + 50 * L, out = [`+${g}G`];
      state.save.coins += g;
      if (L % 5 === 0) {
        const e = energyNow(); e.n = ENERGY_MAX; e.t = Date.now(); out.push('하트 가득');
        out.push(rollChest(true));
      }
      return out.join(' · ');
    }
    function levelRewardText(L) { return `+${100 + 50 * L}G${L % 5 === 0 ? ' · 하트 가득 · 큰 보물상자' : ''}`; }
    function gainXp(n) {
      const xs = xpState(), ups = [];
      xs.x += n;
      while (xs.x >= xpNeed(xs.L)) { xs.x -= xpNeed(xs.L); xs.L++; ups.push([xs.L, levelReward(xs.L)]); }
      return ups;
    }
    function updateExpBadge() {
      const b = document.getElementById('btn-explorer');
      if (!b || !state.save) return;
      const xs = xpState(), pct = xs.x / xpNeed(xs.L);
      document.getElementById('exp-badge-lv').textContent = xs.L;
      document.getElementById('exp-ring').setAttribute('stroke-dasharray', `${(pct * 94.25).toFixed(1)} 94.25`);
      document.getElementById('exp-dot').classList.toggle('hidden', !GEAR.some(g => gearBuyable(g)));
    }

    /* ---------- C. 탐험 장비 ---------- */
    var GEAR = [
      { id: 'lens', ico: 'lens', color: '#2f6fa3', name: '돋보기', max: 3, price: [600, 1500, 3000], req: [2, 5, 9],
        eff: l => `힌트 채우기 ${50 - 10 * l}G` },
      { id: 'pouch', ico: 'hourglass', color: '#c27a12', name: '모래시계 주머니', max: 3, price: [500, 1200, 2500], req: [3, 7, 11],
        eff: l => l ? `타임 어택 시간 +${20 * l}초` : '타임 어택 기본 시간' },
      { id: 'charm', ico: 'clover', color: '#3c9a4e', name: '행운 부적', max: 4, price: [800, 1600, 3200, 6400], req: [2, 5, 8, 12],
        eff: l => l ? `판 보상 골드 +${5 * l}%` : '판 보상 골드 그대로' },
      { id: 'compass', ico: 'compass', color: '#7b5cc4', name: '나침반', max: 2, price: [1500, 4000], req: [4, 10],
        eff: l => l ? `처음 놓인 유물 +${l}개` : '처음 놓인 유물 그대로' },
      { id: 'pack', ico: 'pack', color: '#e0573f', name: '배낭', max: 2, price: [2000, 5000], req: [6, 12],
        eff: l => `하트 최대 ${5 + l}개` }
    ];
    function gearLv(id) { return ((state.save && state.save.gear) || {})[id] || 0; }
    function gearBuyable(g) {
      const l = gearLv(g.id);
      return l < g.max && xpState().L >= g.req[l] && state.save.coins >= g.price[l];
    }
    function applyGear() {
      HINT_FILL_COST = 50 - 10 * gearLv('lens');
      ENERGY_MAX = 5 + gearLv('pack');
    }
    function buyGear(id) {
      const g = GEAR.find(x => x.id === id), l = gearLv(id);
      if (!g || l >= g.max) return;
      if (xpState().L < g.req[l]) { Sound.error(); showToast(`탐험가 레벨 ${g.req[l]}부터 강화할 수 있어요`, 'warn'); return; }
      if (state.save.coins < g.price[l]) { Sound.error(); showToast(`골드가 부족해요 (필요 ${g.price[l].toLocaleString()}G)`, 'warn'); return; }
      state.save.coins -= g.price[l];
      if (!state.save.gear) state.save.gear = {};
      state.save.gear[id] = l + 1;
      if (id === 'pack') { const e = energyNow(); e.n = Math.min(ENERGY_MAX + 1, e.n + 1); }
      applyGear();
      if (id === 'pack') { const e = energyNow(); if (e.n >= ENERGY_MAX) e.t = Date.now(); }
      persistSave();
      Sound.coin(); chime(659.25);
      showToast(`${g.name} ${l + 1}단계 · ${g.eff(l + 1)}`, 'success');
      updateHud(); renderExplorer(); updateExpBadge();
      if (typeof updateCoinsHud === 'function') updateCoinsHud();
      const hc = document.getElementById('hud-coins'); if (hc) hc.textContent = state.save.coins.toLocaleString();
    }
    function openExplorer() { Sound.click(); renderExplorer(); openModal('modal-explorer'); showTip('gear'); }
    function renderExplorer() {
      const xs = xpState(), need = xpNeed(xs.L);
      document.getElementById('exp-title').textContent = `${expTitle(xs.L)} · Lv ${xs.L}`;
      document.getElementById('exp-bar').style.width = `${Math.round(xs.x / need * 100)}%`;
      document.getElementById('exp-num').textContent = `${xs.x} / ${need}`;
      document.getElementById('exp-next').textContent = `Lv ${xs.L + 1} 보상: ${levelRewardText(xs.L + 1)}`;
      document.getElementById('exp-gold').textContent = `보유 ${state.save.coins.toLocaleString()}G`;
      document.getElementById('exp-gear').innerHTML = GEAR.map(g => {
        const l = gearLv(g.id), maxed = l >= g.max, locked = !maxed && xs.L < g.req[l];
        const dots = Array.from({ length: g.max }, (_, i) => `<span class="w-2 h-2 rounded-full ${i < l ? '' : 'bg-[#d6e3cf]'}" style="${i < l ? `background:${g.color}` : ''}"></span>`).join('');
        const btn = maxed ? `<span class="chip shrink-0">최고 단계</span>`
          : locked ? `<span class="chip shrink-0 !text-[var(--muted)]">${ico('lock', 'w-3 h-3')}Lv ${g.req[l]}</span>`
          : `<button onclick="buyGear('${g.id}')" class="btn ${state.save.coins >= g.price[l] ? 'btn-ink' : 'btn-line'} h-9 px-3 rounded-[12px] text-[0.75rem] shrink-0">${ico('coin', 'w-3.5 h-3.5')}${g.price[l].toLocaleString()}</button>`;
        return `<div class="card px-3 py-2.5 flex items-center gap-2.5">
          <span class="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 text-white" style="background:${g.color}">${ico(g.ico, 'w-5 h-5')}</span>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-1.5"><span class="text-[0.8125rem] font-extrabold">${g.name}</span><span class="flex gap-0.5">${dots}</span></div>
            <div class="text-[0.6875rem] font-semibold text-[var(--ink-2)] leading-snug">지금 ${g.eff(l)}${maxed ? '' : ` → <b style="color:${g.color}">${g.eff(l + 1)}</b>`}</div>
          </div>${btn}</div>`;
      }).join('');
    }

    /* ---------- D. 막힘 방지 ---------- */
    var _v9Ease = 0;
    function failCount(lv) { return ((state.save.fails || {})[lv]) || 0; }
    function easeFor(lv) { const f = failCount(lv); return f >= 3 ? 2 : f >= 2 ? 1 : 0; }

    TIPS.gear = ['탐험 장비', '골드로 장비를 강화하면 계속 효과가 남아요. 탐험가 레벨이 오를수록 더 높은 단계를 열 수 있어요.'];
    TIPS.explorer = ['탐험가 레벨', '판을 깰 때마다 경험치를 받아요. 처음 깬 판, 별 3개, 수호자 판은 더 많이 받아요. 레벨이 오르면 골드를 받고, 5레벨마다 큰 보물상자가 있어요.'];
    TIPS.ease = ['막힌 판 도우미', '같은 판을 2번 실패하면 다음 도전부터 처음 놓인 유물이 늘어나요. 3번째부터는 2개 늘어나요.'];
    TIPS.streak = ['연속 정답', '틀리지 않고 연달아 맞히면 소리가 점점 높아져요. 줄 하나를 다 맞히면 그 줄이 반짝여요.'];

    /* ---------- 기존 함수 확장 ---------- */
    (function () {
      const _place = Sound.place;
      Sound.place = function () {
        if (_streak <= 1) return _place();
        v9tone(streakFreq(_streak), 0.11, 'sine', 0.075);
        v9tone(streakFreq(_streak) * 2, 0.08, 'sine', 0.02, 0.01);
      };
      const _is = inputShape;
      inputShape = function (shapeId) {
        if (!state.puzzle || state.solved || state.screen !== 'game') return _is.apply(this, arguments);
        const { r, c } = state.cursor, p = state.puzzle;
        const correct = shapeId !== null && !state.noteMode && !isFixed(r, c) && p.shapes.includes(shapeId)
          && !(p.rules.fog && !state.revealedFog[r][c]) && state.board[r][c] !== shapeId && shapeId === p.solution[r][c];
        const before = correct ? doneLines() : null;
        if (correct) _streak++;
        _is.apply(this, arguments);
        if (!correct || state.solved || state.screen !== 'game') return;
        const fresh = [...doneLines()].filter(k => !before.has(k));
        if (fresh.length) { flashLines(fresh, r, c); chime(fresh.length > 1 ? 659.25 : 523.25); popText(r, c, fresh.length > 1 ? '두 줄 완성!' : '줄 완성!', true); _v9Lined = true; }
        else if (_streak >= 3) popText(r, c, `연속 ${_streak}`, false);
      };
      const _rm = registerMistake;
      registerMistake = function () { _streak = 0; return _rm.apply(this, arguments); };
      const _igs = initGameSession;
      initGameSession = function () {
        _streak = 0;
        _igs.apply(this, arguments);
        if (_v9Ease) setTimeout(() => showToast(`막힌 판 도우미 · 처음 유물 +${_v9Ease}개`, 'success'), 400);
      };
      const _glc = getLevelConfig;
      getLevelConfig = function (lv) {
        const c = _glc(lv);
        const add = (_v9Ease || 0) + (getLevelConfig._camp ? gearLv('compass') : 0);
        if (add) c.initialGivens = Math.min(c.size * c.size - 2, (c.initialGivens || 0) + add);
        return c;
      };
      const _scl = startCampaignLevel;
      startCampaignLevel = function (lv) {
        _v9Ease = easeFor(lv);
        getLevelConfig._camp = true;
        try { return _scl.apply(this, arguments); }
        finally { _v9Ease = 0; getLevelConfig._camp = false; }
      };
      const _rf = resolveFail;
      resolveFail = function () {
        if (state.save.failPending && state.mode === 'campaign') {
          const lv = state.selectedLevel;
          if (!state.save.fails) state.save.fails = {};
          state.save.fails[lv] = (state.save.fails[lv] || 0) + 1;
          if (state.save.fails[lv] >= 2) showTip('ease');
        }
        return _rf.apply(this, arguments);
      };
      const _al = attackLimit;
      attackLimit = function () { const v = _al.apply(this, arguments); return v ? v + 20 * gearLv('pouch') : v; };

      const _hv = handleVictory;
      handleVictory = function () {
        const mode = state.mode, lv = state.selectedLevel;
        const first = mode === 'campaign' && !state.save.clearedLevels[lv];
        const wasBoss = mode === 'campaign' && !!bossOf(lv);
        _hv.apply(this, arguments);
        const modal = document.getElementById('modal-victory');
        if (mode === 'campaign') {
          const stars = (state.lastClear || {}).stars || 1;
          const rewardEl = document.getElementById('vic-coin-reward');
          let coins = parseInt((rewardEl.textContent || '0').replace(/[^0-9]/g, ''), 10) || 0;
          const cards = [];
          const cl = gearLv('charm');
          if (cl && coins) {
            const bonus = Math.round(coins * 0.05 * cl);
            state.save.coins += bonus; coins += bonus;
            cards.push(extraCard('clover', '행운 부적', `판 보상 +${5 * cl}% (+${bonus}G)`));
          }
          if (wasBoss && (state.save.combo || 0) >= 5) {
            state.save.coins += 100; coins += 100;
            cards.push(extraCard('bolt', '연승 돌파', `연속 ${state.save.combo}회로 수호자를 넘었어요 · +100G`));
          }
          if (state.save.fails) delete state.save.fails[lv];
          const xp = first ? 10 + 5 * stars + (wasBoss ? 15 : 0) : 3 + stars;
          const ups = gainXp(xp);
          const xs = xpState();
          cards.push(extraCard('bolt', `탐험가 경험치 +${xp}`, `Lv ${xs.L} · ${xs.x}/${xpNeed(xs.L)}`));
          ups.forEach(([L, txt]) => {
            cards.unshift(extraCard('crown', `탐험가 레벨 업! Lv ${L}`, `${expTitle(L)} · ${txt}`));
            const unlock = GEAR.filter(g => g.req[gearLv(g.id)] === L);
            if (unlock.length) cards.splice(1, 0, extraCard('lens', '장비 강화 열림', unlock.map(g => g.name).join(', ') + ' · 로비 왼쪽 위 레벨 배지에서'));
          });
          if (ups.length) { setTimeout(() => chime(783.99), 1300); showTip('explorer'); }
          rewardEl.textContent = `+${coins}`;
          persistSave();
          const ex = document.getElementById('vic-extras');
          ex.classList.remove('hidden');
          ex.insertAdjacentHTML(ups.length ? 'afterbegin' : 'beforeend', cards.join(''));
        }
        if (_v9Lined) { _v9Lined = false; showTip('streak'); }
        if (modal && !modal.classList.contains('hidden')) {
          modal.classList.add('hidden');
          const wait = Math.min(1400, goldSweep());
          setTimeout(() => { if (state.solved && state.screen === 'game') openModal('modal-victory'); }, wait);
        }
      };
      const _rl = renderLobby;
      renderLobby = function () { _rl.apply(this, arguments); updateExpBadge(); };
      const _uh = updateHud;
      updateHud = function () {
        _uh.apply(this, arguments);
        const e = energyNow(), h = document.getElementById('hud-hearts'), t = document.getElementById('hud-heart-timer');
        if (t && e.n >= ENERGY_MAX) t.textContent = '';
        if (h && (ENERGY_MAX > 5 || e.n < ENERGY_MAX)) h.innerHTML = `${ico('heart', 'w-3 h-3', true)}<span class="text-[0.6875rem] font-extrabold tabular-nums ml-0.5">${e.n}/${ENERGY_MAX}</span>`;
      };
      const _ls = loadSave;
      loadSave = function () { const r = _ls.apply(this, arguments); try { applyGear(); } catch (e) {} return r; };
      const _rs = renderShop;
      renderShop = function () {
        _rs.apply(this, arguments);
        const body = document.getElementById('shop-body');
        if (body && !document.getElementById('shop-gear-link')) body.insertAdjacentHTML('afterbegin',
          `<button id="shop-gear-link" onclick="closeModal('modal-shop');openExplorer()" class="card w-full px-3 py-2.5 flex items-center gap-2.5 text-left">
            <span class="w-9 h-9 rounded-[12px] bg-[#7b5cc4] text-white flex items-center justify-center shrink-0">${ico('pack', 'w-5 h-5')}</span>
            <span class="min-w-0 flex-1"><span class="block text-[0.8125rem] font-extrabold">탐험 장비 강화</span><span class="block text-[0.6875rem] font-semibold text-[var(--muted)]">한 번 사면 계속 효과가 남아요</span></span>
            ${ico('chevR', 'w-4 h-4 shrink-0')}</button>`);
      };
    })();

    window.addEventListener('DOMContentLoaded', () => {
      document.getElementById('btn-explorer').addEventListener('click', openExplorer);
      setTimeout(() => { if (state.save) { xpState(); applyGear(); updateHud(); updateExpBadge(); } }, 60);
    });
