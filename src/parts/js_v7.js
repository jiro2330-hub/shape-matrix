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
    function noteIcon(id) { return renderRelicSVG(id, '', true, 23); }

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
      const hearts = document.getElementById('hm-hearts');
      if (!hearts || !state.save) return;
      const e = energyNow();
      hearts.textContent = e.n;
      document.getElementById('hm-heart-timer').textContent = e.n >= ENERGY_MAX ? '' : formatTime(nextHeartSec());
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
      else { showToast(`${state.missText || '틀린 유물이에요!'} 실수 ${state.mistakes}/${missMax()}`, 'error'); saveSession(); }
    }
    function continuePrice() { return 800 * Math.pow(2, state.continues || 0); }
    function setGameoverText(kind) {
      const t = document.getElementById('gameover-title'), d = document.getElementById('gameover-desc');
      if (!t) return;
      if (kind === 'time') { t.textContent = '시간이 다 됐어요'; d.textContent = '제한 시간 안에 풀어야 하는 판이에요. 골드로 이어서 하면 60초가 늘어나요.'; }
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
          <div class="min-w-0 flex-1"><div class="text-[0.875rem] font-extrabold">${title}</div><div class="text-[0.8125rem] font-semibold text-[var(--muted)] leading-snug">${desc}</div></div>
          ${btn}
        </div>`;
      const buy = (kind, cost, dis) => `<button onclick="shopBuy('${kind}')" ${dis ? 'disabled' : ''} class="btn ${dis ? 'btn-line' : 'btn-gold'} px-3 py-2 rounded-[11px] text-[0.8125rem] shrink-0 tabular-nums">${dis ? '가득' : cost.toLocaleString() + 'G'}</button>`;
      document.getElementById('shop-body').innerHTML = `
        <div class="eyebrow">하트</div>
        ${row('heart', '#e0573f', '하트 1개', '실패하면 하트 1개가 줄고, 10분마다 1개씩 다시 차요', buy('heart1', HEART_PRICE, full))}
        ${row('heart', '#e0573f', '하트 가득 채우기', `지금 바로 ${ENERGY_MAX}개로 채워요`, buy('heartFull', fillCost, full))}
        <div class="eyebrow pt-1">탐험 도구</div>
        ${row('hourglass', '#c27a12', `모래시계 <span class="text-[var(--muted)]">· 보유 ${it.hourglass || 0}</span>`, '타임 어택 판에서 눌러 쓰면 +30초', buy('hourglass', HOURGLASS_PRICE, false))}
        ${row('shield', '#2f6fa3', `연속 기록 보호권 <span class="text-[var(--muted)]">· 보유 ${it.shield || 0}</span>`, '실패해도 연속 성공 기록을 1번 지켜 줘요 (자동 사용)', buy('shield', SHIELD_PRICE, false))}
        <p class="text-[0.8125rem] font-semibold text-[var(--muted)] leading-relaxed">골드는 퍼즐·퀴즈·과제·보급 상자로 모아요.</p>`;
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
        hg.className = 'chip !bg-[#fff4d6] !border-[#e9a93a] !text-[#8a5300]';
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
      document.getElementById('plq-eyebrow').textContent = `${e}번째 장소 · 레벨 ${m.start}~${m.end}`;
      document.getElementById('plq-title').textContent = m.baseName;
      const cty = landmarkCountry(m.key);
      document.getElementById('plq-sub').textContent = `${m.date} · ${m.place}${cty && cty.cont ? ` · ${cty.cont}` : ''}`;
      document.getElementById('plq-story').textContent = placeStory(m);
      const rw = document.getElementById('plq-reward');
      rw.classList.toggle('hidden', !(opt.reward || opt.moves));
      rw.textContent = opt.moves ? `그림 완성 · ${opt.moves}번 만에${opt.reward ? ` · +${opt.reward}G` : ''}` : '';
      const rs = chapterRuleSummary(e);
      document.getElementById('plq-rules').innerHTML = rs.sizes.map(x => `<span class="chip">${x}×${x}</span>`).join('') + rs.rules.map(r => `<span class="chip">${r}</span>`).join('');
      document.getElementById('btn-plq-go').textContent = done ? `레벨 ${state.selectedLevel} 시작` : '닫기';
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
