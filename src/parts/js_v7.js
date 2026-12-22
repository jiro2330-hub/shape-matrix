    /* =========================================================================
     * v7: 하트(기력) 5개 · 실수 3번 · 힌트 3번 · 골드 이어하기 · 상점
     *     · 장소 이동 → 그림 맞추기 → 설명판
     * ========================================================================= */
    var HINT_MAX = 3, MISS_MAX = 3, ENERGY_MAX = 5, ENERGY_MS = 10 * 60 * 1000;
    var HEART_PRICE = 300, HOURGLASS_PRICE = 200, SHIELD_PRICE = 500;

    function storyLead(k) {
      const t = typeof STORIES !== 'undefined' && STORIES[k];
      if (!t) return '';
      const m = t.match(/^.*?다\./);
      return m ? m[0] : t;
    }
    function placeStory(m) { return (typeof STORIES !== 'undefined' && STORIES[m.key]) || m.desc; }

    /* ---------- 메모: 유물 그림 위에 꼭짓점 숫자 ---------- */
    function noteIcon(id) {
      const v = SHAPES[id].vertices;
      const y = id === 'T' ? 30 : 27.5;
      return renderRelicSVG(id, '', false).replace(/<\/svg>$/,
        `<text x="20" y="${y}" text-anchor="middle" fill="#ffffff" stroke="rgba(20,16,10,0.9)" stroke-width="3.4" paint-order="stroke" font-family="Pretendard, sans-serif" font-weight="900" font-size="21">${v}</text></svg>`);
    }

    /* ---------- 특수판: 타임 어택은 초반 위주, 아주 어려운 후반(5000~)에는 없음 ---------- */
    function specialOf(lv) {
      if (!lv || lv < 15 || lv % 5 !== 0 || lv % 10 === 0) return null;
      const h = hashSeed(`SPECIAL_${lv}`) % 100;
      if (lv <= 2000) return h < 50 ? 'attack' : h < 75 ? 'gold' : 'fog';
      if (lv <= 5000) return h < 25 ? 'attack' : h < 62 ? 'gold' : 'fog';
      return h < 50 ? 'gold' : 'fog';
    }
    function attackLimit() {
      const m = state.sessionMeta;
      if (!m || !(m.mode === 'campaign' || m.mode === 'challenge') || specialOf(m.level) !== 'attack' || !state.puzzle) return 0;
      return Math.ceil(timeLimitFor(m.level, state.puzzle) * 1.5 / 10) * 10 + (state.attackBonus || 0);
    }
    function starGoalMet(g) {
      if (state.usedContinue) return false;
      if (!g) return state.hintsUsed === 0 && state.mistakes <= 1;
      if (g.type === 'nohint') return state.hintsUsed === 0;
      if (g.type === 'nomiss') return state.mistakes === 0;
      return state.timerSec <= g.limit;
    }

    /* ---------- 하트(기력) ---------- */
    function energyNow() {
      if (!state.save.energy) state.save.energy = { n: ENERGY_MAX, t: Date.now() };
      const e = state.save.energy, now = Date.now();
      if (e.n >= ENERGY_MAX) { e.n = Math.min(e.n, ENERGY_MAX); e.t = now; return e; }
      const k = Math.floor((now - e.t) / ENERGY_MS);
      if (k > 0) {
        e.n = Math.min(ENERGY_MAX, e.n + k);
        e.t = e.n >= ENERGY_MAX ? now : e.t + k * ENERGY_MS;
        persistSave();
      }
      return e;
    }
    function useEnergy() {
      const e = energyNow();
      if (e.n >= ENERGY_MAX) e.t = Date.now();
      e.n = Math.max(0, e.n - 1);
      persistSave();
      updateHud();
    }
    function nextHeartSec() {
      const e = energyNow();
      return e.n >= ENERGY_MAX ? 0 : Math.max(0, Math.ceil((e.t + ENERGY_MS - Date.now()) / 1000));
    }
    function updateHud() {
      const hearts = document.getElementById('hud-hearts');
      if (!hearts || !state.save) return;
      const e = energyNow();
      document.getElementById('hud-name').textContent = myName();
      hearts.innerHTML = Array.from({ length: ENERGY_MAX }, (_, i) => ico('heart', 'w-3 h-3', i < e.n)).join('');
      document.getElementById('hud-heart-timer').textContent = e.n >= ENERGY_MAX ? '가득' : formatTime(nextHeartSec());
      const sn = document.getElementById('shop-summary');
      if (sn && !document.getElementById('modal-shop').classList.contains('hidden')) renderShop();
    }

    /* ---------- 실수 · 실패 · 이어하기 ---------- */
    function registerMistake(r, c) {
      state.mistakes++;
      Sound.error();
      const fr = document.getElementById('board-frame');
      if (fr) { fr.classList.remove('animate-shake'); void fr.offsetWidth; fr.classList.add('animate-shake'); }
      renderGameBoard();
      renderGameTools();
      if (state.mistakes >= missMax()) triggerGameOver('miss');
      else { showToast(`틀린 유물이에요! 실수 ${state.mistakes}/${missMax()}`, 'error'); saveSession(); }
    }
    function continuePrice() { return 800 * Math.pow(2, state.continues || 0); }
    function setGameoverText(kind) {
      const t = document.getElementById('gameover-title'), d = document.getElementById('gameover-desc');
      if (!t) return;
      if (kind === 'time') { t.textContent = '시간이 다 됐어요'; d.textContent = '타임 어택 판은 제한 시간 안에 풀어야 해요. 골드로 이어서 하면 60초가 늘어나요.'; }
      else { t.textContent = `실수를 ${missMax()}번 했어요`; d.textContent = '골드로 이어서 하면 실수 횟수가 0으로 돌아가요.'; }
      const price = continuePrice(), btn = document.getElementById('btn-go-continue');
      btn.textContent = state.save.coins >= price ? `이어서 하기 · ${price.toLocaleString()}G` : `골드 부족 · ${price.toLocaleString()}G 필요`;
      btn.disabled = state.save.coins < price;
      const shield = (state.save.items || {}).shield || 0;
      document.getElementById('gameover-heart-note').textContent =
        `포기하거나 처음부터 다시 하면 하트 1개가 줄어요${state.mode === 'campaign' ? (shield ? ' · 연속 기록 보호권이 자동으로 쓰여요' : ' · 연속 성공 기록도 끊겨요') : ''}`;
    }
    function triggerGameOver(kind) {
      stopTimer();
      clearSession();
      state.failKind = kind;
      if (state.mode === 'campaign') { state.save.failPending = 1; persistSave(); }
      Sound.error();
      setGameoverText(kind);
      openModal('modal-gameover');
    }
    function doContinue() {
      const price = continuePrice();
      if (state.save.coins < price) { Sound.error(); showToast('골드가 부족해요.', 'warn'); return; }
      state.save.coins -= price;
      state.continues = (state.continues || 0) + 1;
      state.usedContinue = true;
      state.save.failPending = 0;
      if (state.failKind === 'time') state.attackBonus = (state.attackBonus || 0) + 60;
      else state.mistakes = 0;
      persistSave();
      Sound.coin();
      closeModal('modal-gameover');
      startTimer(state.timerSec);
      renderGameBoard();
      renderGameTools();
      saveSession();
      showToast(state.failKind === 'time' ? '60초가 늘어났어요. 계속 탐험!' : '실수가 초기화됐어요. 계속 탐험!', 'success');
    }
    // 실패 확정(포기·처음부터): 하트 -1, 연속 기록 처리. forRetry면 다시 시작할 하트가 있는지 확인
    function resolveFail(forRetry) {
      if (state.save.failPending) {
        state.save.failPending = 0;
        useEnergy();
        const it = state.save.items || (state.save.items = {});
        if ((state.save.combo || 0) > 1 && (it.shield || 0) > 0) {
          it.shield--;
          showToast(`연속 기록 보호권 사용 · 연속 ${state.save.combo}회 유지`, 'success');
        } else {
          state.save.combo = 0;
        }
        persistSave();
      }
      if (forRetry && state.mode === 'campaign' && energyNow().n < 1) {
        showScreen('lobby');
        openShop(`하트가 없어요. 다음 하트까지 ${formatTime(nextHeartSec())} · 기다리거나 하트를 사 주세요.`);
        return false;
      }
      return true;
    }

    /* ---------- 상점 ---------- */
    var _shopNotice = '';
    function openShop(notice) {
      Sound.click();
      _shopNotice = notice || '';
      renderShop();
      openModal('modal-shop');
    }
    function shopBuy(kind) {
      const e = energyNow(), it = state.save.items || (state.save.items = {});
      let cost = 0;
      if (kind === 'heart1') { if (e.n >= ENERGY_MAX) return; cost = HEART_PRICE; }
      else if (kind === 'heartFull') { if (e.n >= ENERGY_MAX) return; cost = Math.min(1200, HEART_PRICE * (ENERGY_MAX - e.n)); }
      else if (kind === 'hourglass') cost = HOURGLASS_PRICE;
      else if (kind === 'shield') cost = SHIELD_PRICE;
      if (state.save.coins < cost) { Sound.error(); showToast('골드가 부족해요.', 'warn'); return; }
      state.save.coins -= cost;
      if (kind === 'heart1') e.n++;
      if (kind === 'heartFull') e.n = ENERGY_MAX;
      if (e.n >= ENERGY_MAX) e.t = Date.now();
      if (kind === 'hourglass') it.hourglass = (it.hourglass || 0) + 1;
      if (kind === 'shield') it.shield = (it.shield || 0) + 1;
      persistSave();
      Sound.coin();
      if (kind.startsWith('heart')) _shopNotice = '';
      renderShop();
      updateHud();
      if (state.screen === 'lobby') renderLobby(false);
    }
    function renderShop() {
      const e = energyNow(), it = state.save.items || {};
      const full = e.n >= ENERGY_MAX;
      const fillCost = Math.min(1200, HEART_PRICE * (ENERGY_MAX - e.n));
      document.getElementById('shop-summary').textContent = `보유 골드 ${state.save.coins.toLocaleString()}G · 하트 ${e.n}/${ENERGY_MAX}${full ? '' : ` · 다음 하트 ${formatTime(nextHeartSec())}`}`;
      const nt = document.getElementById('shop-notice');
      nt.classList.toggle('hidden', !_shopNotice);
      nt.textContent = _shopNotice;
      const row = (ic, color, title, desc, btn) => `
        <div class="card p-3 flex items-center gap-3">
          <span class="w-11 h-11 rounded-[12px] shrink-0 flex items-center justify-center" style="background:${color}1f;color:${color}">${ico(ic, 'w-6 h-6', ic === 'heart')}</span>
          <div class="min-w-0 flex-1"><div class="text-[0.875rem] font-extrabold">${title}</div><div class="text-[0.6875rem] font-semibold text-[var(--muted)] leading-snug">${desc}</div></div>
          ${btn}
        </div>`;
      const buy = (kind, cost, dis) => `<button onclick="shopBuy('${kind}')" ${dis ? 'disabled' : ''} class="btn ${dis ? 'btn-line' : 'btn-gold'} px-3 py-2 rounded-[11px] text-[0.75rem] shrink-0 tabular-nums">${dis ? '가득' : cost.toLocaleString() + 'G'}</button>`;
      document.getElementById('shop-body').innerHTML = `
        <div class="eyebrow">하트</div>
        ${row('heart', '#e0573f', '하트 1개', '실패하면 하트 1개가 줄고, 10분마다 1개씩 다시 차요', buy('heart1', HEART_PRICE, full))}
        ${row('heart', '#e0573f', '하트 가득 채우기', `지금 바로 ${ENERGY_MAX}개로 채워요`, buy('heartFull', fillCost, full))}
        <div class="eyebrow pt-1">탐험 도구</div>
        ${row('hourglass', '#c27a12', `모래시계 <span class="text-[var(--muted)]">· 보유 ${it.hourglass || 0}</span>`, '타임 어택 판에서 눌러 쓰면 +30초', buy('hourglass', HOURGLASS_PRICE, false))}
        ${row('shield', '#2f6fa3', `연속 기록 보호권 <span class="text-[var(--muted)]">· 보유 ${it.shield || 0}</span>`, '실패해도 연속 성공 기록을 1번 지켜 줘요 (자동 사용)', buy('shield', SHIELD_PRICE, false))}
        <p class="text-[0.6875rem] font-semibold text-[var(--muted)] leading-relaxed">골드는 퍼즐·퀴즈·과제·보급 상자로 모아요.</p>`;
    }

    /* ---------- 게임 화면 보조 (힌트 남은 횟수 · 모래시계) ---------- */
    function v7UpdateGameRow() {
      const hl = document.getElementById('tool-hint-label');
      if (hl) hl.textContent = `힌트 ${Math.max(0, hintMax() - (state.hintsUsed || 0))}`;
      const row = document.getElementById('game-goal-row');
      if (!row) return;
      let hg = document.getElementById('btn-hourglass');
      const m = state.sessionMeta;
      const show = state.screen === 'game' && !state.solved && m && attackLimit() > 0 && ((state.save.items || {}).hourglass || 0) > 0;
      if (show && !hg) {
        hg = document.createElement('button');
        hg.id = 'btn-hourglass';
        hg.className = 'chip !bg-[#fff4d6] !border-[#e9a93a] !text-[#b8740f]';
        hg.addEventListener('click', () => {
          const it = state.save.items || {};
          if (!it.hourglass || state.solved) return;
          it.hourglass--;
          state.attackBonus = (state.attackBonus || 0) + 30;
          persistSave();
          Sound.coin();
          showToast('모래시계 사용 · +30초', 'success');
          v6UpdateGameRow();
        });
        row.appendChild(hg);
      }
      if (hg) {
        hg.classList.toggle('hidden', !show);
        hg.innerHTML = `${ico('hourglass', 'w-3.5 h-3.5')} +30초 (${(state.save.items || {}).hourglass || 0})`;
      }
    }
    function v6Tick() {
      if (state.screen !== 'game' || state.solved || !state.puzzle) return;
      v6UpdateGameRow();
      const lim = attackLimit();
      if (lim && state.timerSec >= lim && !anyModalOpen()) triggerGameOver('time');
    }

    /* ---------- 그림 맞추기: 한 화면에 흩어진 다양한 모양 조각을 서로 붙여 완성 ---------- */
    var _jig = null;
    function jigGrid(e) { return e <= 30 ? [5, 4] : e <= 80 ? [6, 4] : e <= 140 ? [6, 5] : [7, 5]; }
    // 한 변을 여러 모양(물결·호·지그재그·계단)의 3차 곡선 조각들로 만든다
    function jigEdge(A, B, style, sgn, rnd) {
      const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);
      const nx = -dy / L, ny = dx / L;
      const P = (u, v) => [A[0] + dx * u + nx * v * L * sgn, A[1] + dy * u + ny * v * L * sgn];
      const segs = [];
      const curve = (c1, c2, e) => segs.push([P(...c1), P(...c2), P(...e)]);
      const lines = pts => { let prev = [0, 0]; pts.forEach(q => { curve([prev[0] + (q[0] - prev[0]) / 3, prev[1] + (q[1] - prev[1]) / 3], [prev[0] + (q[0] - prev[0]) * 2 / 3, prev[1] + (q[1] - prev[1]) * 2 / 3], q); prev = q; }); };
      const a = 0.1 + rnd() * 0.09;
      if (style === 'flat') lines([[1, 0]]);
      else if (style === 'wave') { curve([0.17, a], [0.33, a], [0.5, 0]); curve([0.67, -a], [0.83, -a], [1, 0]); }
      else if (style === 'arc') curve([0.25, a * 1.4], [0.75, a * 1.4], [1, 0]);
      else if (style === 'zig') lines([[0.2, 0], [0.35, a], [0.5, -a * 0.8], [0.65, a], [0.8, 0], [1, 0]]);
      else if (style === 'step') lines([[0.3, 0], [0.3, a * 1.1], [0.7, a * 1.1], [0.7, 0], [1, 0]]);
      else { curve([0.1, 0], [0.2, a * 1.6], [0.42, a * 1.2]); curve([0.55, a * 0.95], [0.45, -a * 0.6], [0.62, -a * 0.5]); curve([0.8, -a * 0.4], [0.9, 0], [1, 0]); }
      return { A, B, segs };
    }
    function jigRev(ed) {
      const pts = [ed.A, ...ed.segs.map(x => x[2])], out = [];
      for (let k = ed.segs.length - 1; k >= 0; k--) out.push([ed.segs[k][1], ed.segs[k][0], pts[k]]);
      return { A: ed.B, B: ed.A, segs: out };
    }
    const jf = p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
    function jigSegD(ed) { return ed.segs.map(x => ` C ${jf(x[0])} ${jf(x[1])} ${jf(x[2])}`).join(''); }
    function openJigsaw(e, done, mystery) {
      const m = getEraMeta(eraStart(e));
      if (!m.full) { openPlaque(e, done); return; }
      document.getElementById('jig-title').textContent = mystery ? '다음 목적지 그림 맞추기' : `${m.baseName} 그림 맞추기`;
      openModal('modal-jigsaw');
      const stage = document.getElementById('jig-stage'), world = document.getElementById('jig-world');
      const SW = stage.clientWidth || 390, SH = stage.clientHeight || 700;
      const [cols, rows] = jigGrid(e);
      const IW = Math.min(SW * 0.92, 720), IH = IW * 9 / 16, cw = IW / cols, ch = IH / rows;
      const rnd = Math.random;
      // 격자 꼭짓점을 흔들어 조각마다 모양이 다르게
      const V = [];
      for (let r = 0; r <= rows; r++) {
        V.push([]);
        for (let c = 0; c <= cols; c++) {
          let x = c * cw, y = r * ch;
          if (c > 0 && c < cols) x += (rnd() - 0.5) * cw * 0.34;
          if (r > 0 && r < rows) y += (rnd() - 0.5) * ch * 0.34;
          V[r].push([x, y]);
        }
      }
      const STY = ['wave', 'arc', 'zig', 'step', 'swirl'];
      const pickEdge = (A, B, border) => jigEdge(A, B, border ? 'flat' : STY[Math.floor(rnd() * STY.length)], rnd() < 0.5 ? 1 : -1, rnd);
      const HE = [], VE = [];
      for (let r = 0; r <= rows; r++) { HE.push([]); for (let c = 0; c < cols; c++) HE[r].push(pickEdge(V[r][c], V[r][c + 1], r === 0 || r === rows)); }
      for (let r = 0; r < rows; r++) { VE.push([]); for (let c = 0; c <= cols; c++) VE[r].push(pickEdge(V[r][c], V[r + 1][c], c === 0 || c === cols)); }
      const pieces = [];
      let html = '';
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const sides = [HE[r][c], VE[r][c + 1], jigRev(HE[r + 1][c]), jigRev(VE[r][c])];
        const nb = [r > 0 ? i - cols : -1, c < cols - 1 ? i + 1 : -1, r < rows - 1 ? i + cols : -1, c > 0 ? i - 1 : -1];
        const d = `M ${jf(V[r][c])}` + sides.map(jigSegD).join('') + ' Z';
        const pts = sides.flatMap(sd => sd.segs.flat()).concat([V[r][c]]);
        const bx = Math.min(...pts.map(q => q[0])) - 3, by = Math.min(...pts.map(q => q[1])) - 3;
        const bw = Math.max(...pts.map(q => q[0])) - bx + 3, bh = Math.max(...pts.map(q => q[1])) - by + 3;
        pieces.push({ i, r, c, g: i, nb, bx, by, bw, bh });
        html += `<svg data-i="${i}" class="jig-piece absolute left-0 top-0" viewBox="${bx.toFixed(1)} ${by.toFixed(1)} ${bw.toFixed(1)} ${bh.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" style="overflow:visible;pointer-events:none">
          <defs><pattern id="jp${i}" patternUnits="userSpaceOnUse" x="0" y="0" width="${IW}" height="${IH}"><image href="${m.full}" width="${IW}" height="${IH}" preserveAspectRatio="none"/></pattern></defs>
          <path d="${d}" fill="url(#jp${i})" pointer-events="visiblePainted" style="cursor:grab"/>
          ${sides.map((sd, k) => `<path class="je" data-k="${k}" d="M ${jf(sd.A)}${jigSegD(sd)}" fill="none" stroke-linecap="round"/>`).join('')}
        </svg>`;
      }
      world.innerHTML = html;
      world.querySelectorAll('.jig-piece').forEach(el => { pieces[+el.dataset.i].el = el; });
      // 화면 전체에 흩어 놓기 (흔든 격자 칸에 무작위 배치)
      const n = pieces.length, gc = Math.ceil(Math.sqrt(n * SW / SH)), gr = Math.ceil(n / gc);
      const slots = shuffleArr([...Array(gc * gr).keys()], rnd).slice(0, n);
      const groups = {};
      pieces.forEach((p, k) => {
        const sl = slots[k], sx = (sl % gc + 0.5) * SW / gc + (rnd() - 0.5) * SW / gc * 0.35, sy = (Math.floor(sl / gc) + 0.5) * SH / gr + (rnd() - 0.5) * SH / gr * 0.35;
        const cx = p.bx + p.bw / 2, cy = p.by + p.bh / 2;
        groups[p.i] = { id: p.i, off: [sx - cx, sy - cy], members: [p.i], z: 2 };
      });
      _jig = { e, m, cols, rows, IW, IH, cw, ch, pieces, groups, moves: 0, done, z: 10, finished: false, view: { s: 1, x: 0, y: 0 }, ptrs: new Map(), mode: null };
      Object.values(groups).forEach(jigPlace);
      jigEdges();
      jigView();
      jigStatus();
      stage.onpointerdown = jigDown;
      stage.onpointermove = jigMove;
      stage.onpointerup = stage.onpointercancel = jigUp;
      stage.onwheel = ev => { ev.preventDefault(); const r = stage.getBoundingClientRect(); jigZoom(ev.deltaY < 0 ? 1.12 : 1 / 1.12, ev.clientX - r.left, ev.clientY - r.top); };
    }
    function jigView() {
      const v = _jig.view;
      document.getElementById('jig-world').style.transform = `translate(${v.x}px,${v.y}px) scale(${v.s})`;
    }
    function jigZoom(f, cx, cy) {
      const j = _jig; if (!j) return;
      const st = document.getElementById('jig-stage');
      if (cx === undefined) { cx = st.clientWidth / 2; cy = st.clientHeight / 2; }
      const v = j.view, ns = Math.max(0.5, Math.min(4, v.s * f));
      v.x = cx - (cx - v.x) * ns / v.s; v.y = cy - (cy - v.y) * ns / v.s; v.s = ns;
      jigView();
    }
    function jigFit() {
      const j = _jig; if (!j) return;
      const st = document.getElementById('jig-stage'), SW = st.clientWidth, SH = st.clientHeight;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      j.pieces.forEach(p => { const o = j.groups[p.g].off; x0 = Math.min(x0, p.bx + o[0]); y0 = Math.min(y0, p.by + o[1]); x1 = Math.max(x1, p.bx + p.bw + o[0]); y1 = Math.max(y1, p.by + p.bh + o[1]); });
      const s = Math.max(0.5, Math.min(4, Math.min(SW / (x1 - x0), SH / (y1 - y0)) * 0.94));
      j.view = { s, x: (SW - (x1 - x0) * s) / 2 - x0 * s, y: (SH - (y1 - y0) * s) / 2 - y0 * s };
      jigView();
    }
    function jigPlace(g) {
      const j = _jig;
      g.members.forEach(i => {
        const p = j.pieces[i];
        p.el.style.transform = `translate(${(p.bx + g.off[0]).toFixed(1)}px,${(p.by + g.off[1]).toFixed(1)}px)`;
        p.el.style.zIndex = g.z || 2;
      });
    }
    // 같은 덩어리 안의 경계선은 그림으로 덮어 구분선이 사라지게
    function jigEdges() {
      const j = _jig;
      j.pieces.forEach(p => {
        p.el.querySelectorAll('.je').forEach(el => {
          const q = p.nb[+el.dataset.k];
          const inside = j.finished || (q >= 0 && j.pieces[q].g === p.g);
          if (inside) { el.setAttribute('stroke', `url(#jp${p.i})`); el.setAttribute('stroke-width', '1.6'); }
          else { el.setAttribute('stroke', 'rgba(29,60,40,0.6)'); el.setAttribute('stroke-width', '1.4'); }
        });
      });
    }
    function jigStatus() {
      const j = _jig, ng = Object.keys(j.groups).length, n = j.pieces.length;
      document.getElementById('jig-progress').textContent = `${n - ng + 1} / ${n}`;
    }
    function jigPt(ev) { const r = document.getElementById('jig-stage').getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
    function jigDown(ev) {
      const j = _jig;
      if (!j || j.finished) return;
      ev.preventDefault();
      const st = document.getElementById('jig-stage');
      try { st.setPointerCapture(ev.pointerId); } catch (e) { /* 무시 */ }
      j.ptrs.set(ev.pointerId, jigPt(ev));
      if (j.ptrs.size === 2) {
        if (j.mode === 'drag' && j.drag) jigSnap(j.groups[j.drag.gid]);
        const [a, b] = [...j.ptrs.values()];
        j.mode = 'pinch';
        j.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: j.view.s, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, vx: j.view.x, vy: j.view.y };
        return;
      }
      if (j.ptrs.size > 2) return;
      const svg = ev.target.closest && ev.target.closest('.jig-piece');
      const pt = jigPt(ev);
      if (svg && ev.target.tagName.toLowerCase() === 'path' && !ev.target.classList.contains('je')) {
        const g = j.groups[j.pieces[+svg.dataset.i].g];
        g.z = ++j.z;
        jigPlace(g);
        j.mode = 'drag';
        j.drag = { gid: g.id, p0: pt, o0: g.off.slice() };
      } else {
        j.mode = 'pan';
        j.pan = { p0: pt, x: j.view.x, y: j.view.y };
      }
    }
    function jigMove(ev) {
      const j = _jig;
      if (!j || !j.ptrs.has(ev.pointerId)) return;
      const pt = jigPt(ev);
      j.ptrs.set(ev.pointerId, pt);
      if (j.mode === 'pinch' && j.ptrs.size >= 2) {
        const [a, b] = [...j.ptrs.values()], P = j.pinch;
        const ns = Math.max(0.5, Math.min(4, P.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, P.d)));
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        j.view.s = ns;
        j.view.x = mx - (P.mx - P.vx) * ns / P.s;
        j.view.y = my - (P.my - P.vy) * ns / P.s;
        jigView();
      } else if (j.mode === 'drag') {
        const g = j.groups[j.drag.gid];
        if (!g) return;
        g.off = [j.drag.o0[0] + (pt[0] - j.drag.p0[0]) / j.view.s, j.drag.o0[1] + (pt[1] - j.drag.p0[1]) / j.view.s];
        jigPlace(g);
      } else if (j.mode === 'pan') {
        j.view.x = j.pan.x + pt[0] - j.pan.p0[0];
        j.view.y = j.pan.y + pt[1] - j.pan.p0[1];
        jigView();
      }
    }
    function jigUp(ev) {
      const j = _jig;
      if (!j || !j.ptrs.has(ev.pointerId)) return;
      j.ptrs.delete(ev.pointerId);
      if (j.mode === 'drag') {
        const g = j.groups[j.drag.gid];
        j.mode = null;
        if (g) { j.moves++; jigSnap(g); }
      } else if (j.mode === 'pinch') {
        if (j.ptrs.size === 0) j.mode = null;
        else { const [p] = [...j.ptrs.values()]; j.mode = 'pan'; j.pan = { p0: p, x: j.view.x, y: j.view.y }; }
      } else if (j.ptrs.size === 0) j.mode = null;
    }
    function jigSnap(g) {
      const j = _jig, thr = Math.min(j.cw, j.ch) * 0.28;
      const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < thr;
      let joined = false, changed = true;
      while (changed) {
        changed = false;
        for (const i of g.members) {
          for (const q of j.pieces[i].nb) {
            if (q < 0) continue;
            const h = j.groups[j.pieces[q].g];
            if (h === g || !near(g.off, h.off)) continue;
            // 끌어 온 덩어리를 맞는 이웃 쪽에 정확히 맞춰 붙임
            g.off = h.off.slice();
            h.members.forEach(m => { j.pieces[m].g = g.id; g.members.push(m); });
            delete j.groups[h.id];
            changed = true; joined = true;
            break;
          }
          if (changed) break;
        }
      }
      jigPlace(g);
      jigEdges();
      if (joined) Sound.place(); else Sound.step();
      jigStatus();
      if (Object.keys(j.groups).length === 1) {
        j.finished = true;
        jigEdges();
        jigFit();
        Sound.win();
        launchConfetti();
        setTimeout(() => finishJigsaw(false), 1600);
      }
    }
    function finishJigsaw(skipped) {
      const j = _jig;
      if (!j) return;
      _jig = null;
      closeModal('modal-jigsaw');
      if (!state.save.jig) state.save.jig = {};
      let reward = 0;
      if (!skipped && !state.save.jig[j.e]) { reward = 100; state.save.coins += reward; state.save.jig[j.e] = 1; persistSave(); }
      openPlaque(j.e, j.done, { reward, moves: skipped ? null : j.moves });
    }

    /* 지도 점선 경로는 쓰지 않음 */
    function globeTrail() { return null; }

    /* ---------- 설명판 ---------- */
    var _plaqueDone = null;
    function openPlaque(e, done, opt = {}) {
      const m = getEraMeta(eraStart(e));
      _plaqueDone = done || null;
      const img = document.getElementById('plq-img');
      img.classList.toggle('hidden', !m.full);
      if (m.full) img.src = m.full;
      document.getElementById('plq-eyebrow').textContent = `Chapter ${pad2(e)} · Lv.${m.start}–${m.end}`;
      document.getElementById('plq-title').textContent = m.baseName;
      const cty = landmarkCountry(m.key);
      document.getElementById('plq-sub').textContent = `${m.date} · ${m.place}${cty && cty.cont ? ` · ${cty.cont}` : ''}`;
      document.getElementById('plq-story').textContent = placeStory(m);
      const rw = document.getElementById('plq-reward');
      rw.classList.toggle('hidden', !(opt.reward || opt.moves));
      rw.textContent = opt.moves ? `그림 완성 · ${opt.moves}번 만에${opt.reward ? ` · +${opt.reward}G` : ''}` : '';
      const rs = chapterRuleSummary(e);
      document.getElementById('plq-rules').innerHTML = rs.sizes.map(x => `<span class="chip">${x}×${x}</span>`).join('') + rs.rules.map(r => `<span class="chip">${r}</span>`).join('');
      document.getElementById('btn-plq-go').textContent = done ? `탐험 시작 · Lv.${state.selectedLevel}` : '닫기';
      openModal('modal-plaque');
    }

    /* ---------- 기존 함수 확장 ---------- */
    (function () {
      const _glc = getLevelConfig;                 // 모든 판: 실수 3번 규칙으로 통일 (기존 서바이벌 하트 없음)
      getLevelConfig = function (lv) {
        const c = _glc(lv);
        c.rules = { ...c.rules, survival: false };
        delete c.lives;
        return c;
      };
      const _igs = initGameSession;
      initGameSession = function () {
        state.continues = 0; state.usedContinue = false; state.attackBonus = 0;
        _igs.apply(this, arguments);
        v7UpdateGameRow();
      };
      const _rgt = renderGameTools;
      renderGameTools = function () { _rgt.apply(this, arguments); v7UpdateGameRow(); };
      const _scl = startCampaignLevel;
      startCampaignLevel = function (lv, forceNew) {
        const sess = loadSession();
        const resuming = !forceNew && sess && sess.meta.mode === 'campaign' && sess.meta.level === lv;
        if (!resuming && energyNow().n < 1) {
          if (state.screen === 'game') showScreen('lobby');
          openShop(`하트가 없어요. 다음 하트까지 ${formatTime(nextHeartSec())} · 기다리거나 하트를 사 주세요.`);
          return;
        }
        return _scl.apply(this, arguments);
      };
      const _rl = renderLobby;
      renderLobby = function () { _rl.apply(this, arguments); updateHud(); };
      const _pj = playJourney;                     // 장소 이동 연출 → [도전] → 그림 맞추기 → 설명판
      playJourney = function (from, to, onDone, btnLabel) {
        if (btnLabel === undefined && onDone) {
          const m = getEraMeta(eraStart(to));
          return _pj(from, to, () => (m.full ? openJigsaw(to, onDone, true) : openPlaque(to, onDone)), m.full ? '도전 · 그림 맞추기' : '도전', true);
        }
        return _pj.apply(this, arguments);
      };
      setInterval(() => updateHud(), 1000);
    })();

    window.addEventListener('DOMContentLoaded', () => {
      document.getElementById('btn-side-shop').addEventListener('click', () => openShop());
      document.getElementById('btn-profile-pill').addEventListener('click', () => openShop());
      document.getElementById('btn-jig-skip').addEventListener('click', () => finishJigsaw(true));
      document.getElementById('btn-jig-in').addEventListener('click', () => jigZoom(1.25));
      document.getElementById('btn-jig-out').addEventListener('click', () => jigZoom(0.8));
      document.getElementById('btn-jig-fit').addEventListener('click', jigFit);
      document.getElementById('btn-plq-go').addEventListener('click', () => {
        closeModal('modal-plaque');
        const f = _plaqueDone; _plaqueDone = null;
        if (f) f();
      });
      setTimeout(() => {
        if (state.save.failPending) resolveFail(false);   // 실패 화면에서 앱을 닫은 경우
        updateHud();
      }, 50);
    });
