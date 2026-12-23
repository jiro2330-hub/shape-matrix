    /* =========================================================================
     * v8: 오늘의 탐험 과제·출석 · 보물상자·행운의 판 · 쉬어 가는 판
     *     · 보스 규칙 · 갈림길 목적지 · 겨울 축제 · 처음 안내
     * ========================================================================= */

    /* ---------- 공통 ---------- */
    function routeIdx(e) {
      const r = typeof state !== 'undefined' && state.save && state.save.route;
      return r && r[e - 1] !== undefined ? r[e - 1] : e - 1;
    }
    function hintMax() { const b = curBoss(); return b && b.id === 'nohint' ? 0 : HINT_MAX; }
    function missMax() { const b = curBoss(); return b && (b.id === 'perfect' || (b.twin && b.twin.includes('perfect'))) ? 1 : MISS_MAX; }
    function curLevelMeta() {
      const m = state.sessionMeta;
      return m && (m.mode === 'campaign' || m.mode === 'challenge') ? m.level : 0;
    }
    function extraCard(ic, t, d) {
      return `<div class="card px-3 py-2 flex items-center gap-2.5">
        <span class="w-8 h-8 rounded-[10px] bg-[#fff4d6] text-[#c27a12] flex items-center justify-center shrink-0">${ico(ic, 'w-4.5 h-4.5')}</span>
        <div class="min-w-0"><div class="text-[0.75rem] font-extrabold text-[var(--ink)]">${t}</div><div class="text-[0.6875rem] font-semibold text-[var(--ink-2)] leading-snug">${d}</div></div>
      </div>`;
    }

    /* ---------- 처음 안내 ---------- */
    var _tipQueue = [];
    var TIPS = {
      special: ['특수판', '5판마다 골드 러시(코인 3배)·타임 어택(제한 시간)·안개 판 중 하나가 나와요. 화면 위 검은 표시로 알 수 있어요.'],
      boss: ['수호자 보스판', '10판마다 장소의 수호자가 나타나요. 수호자마다 특별한 시련(안개, 시간 제한, 실수 1번 등)이 있어요. 이기면 보상이 커요.'],
      rest: ['쉬어 가는 판', '보스판 다음에는 처음 주어지는 유물이 많은 쉬운 판이 나와요. 숨 고르고 가세요.'],
      chest: ['보물상자', '처음 깨는 판에서 가끔 보물상자가 나와요. 골드·모래시계·보호권·하트, 아주 드물게 황금 조각이 들어 있어요.'],
      lucky: ['행운의 판', '어떤 판은 표시 없이 숨겨진 행운의 판이에요. 처음 깨면 코인이 5배!'],
      daily: ['오늘의 탐험', '날마다 과제 3개가 바뀌어요. 하나 할 때마다 150G, 셋 다 하면 보물상자를 열 수 있어요. 매일 들어오면 출석 도장도 쌓여요.'],
      branch: ['갈림길', '가끔 다음 목적지를 두 곳 중에서 고를 수 있어요. 단서를 따라가거나, 보너스를 받고 미지의 길로 가 보세요.'],
      winter: ['겨울 축제', '12월 한 달 동안 판을 깰 때마다 눈송이를 모아요(★3·보스판은 더 많이). 오늘의 탐험 창에서 눈송이 보상을 받으세요.']
    };
    function showTip(id) {
      if (!state.save.tips) state.save.tips = {};
      if (state.save.tips[id] || !TIPS[id]) return;
      state.save.tips[id] = 1;
      persistSave();
      _tipQueue.push(id);
      if (_tipQueue.length === 1) openTipNow();
    }
    function openTipNow() {
      const id = _tipQueue[0];
      if (!id) return;
      document.getElementById('tip-title').textContent = TIPS[id][0];
      document.getElementById('tip-body').textContent = TIPS[id][1];
      openModal('modal-tip');
    }

    /* ---------- 쉬어 가는 판 · 행운의 판 ---------- */
    function isRest(lv) { return lv > 20 && lv % 10 === 1; }
    function isLucky(lv) { return lv > 5 && lv % 10 !== 0 && lv % 5 !== 0 && !isRest(lv) && hashSeed(`LUCKY_${lv}`) % 40 === 0; }

    /* ---------- 보스 규칙 ---------- */
    var BOSS_TYPES = [
      { id: 'fog', name: '안개 수호자', desc: '칸들이 안개에 가려 있어요', cfg: c => { c.rules.fog = true; } },
      { id: 'blind', name: '눈가림 수호자', desc: '합계가 가려진 줄이 많아요', cfg: c => { c.rules.blindParity = true; c.blindCount = Math.max(c.blindCount || 1, 2); } },
      { id: 'bare', name: '빈손 수호자', desc: '꼭 필요한 유물만 놓여 있어요', cfg: c => { c.initialGivens = 0; } },
      { id: 'ineq', name: '부등호 미로', desc: '부등호가 가득한 판', cfg: c => { c.rules.inequalities = true; c.ineqCount = c.size >= 5 ? 12 : 8; } },
      { id: 'cage', name: '구역 수호자', desc: '합계 구역이 많은 판', cfg: c => { c.rules.cages = true; c.cageCount = c.size >= 5 ? 7 : 5; } },
      { id: 'diag', name: '대각선 수호자', desc: '대각선 합계까지 맞춰야 해요', cfg: c => { c.rules.diagonals = true; } },
      { id: 'link', name: '사슬 수호자', desc: '짝 링크로 묶인 칸이 있어요', cfg: c => { c.rules.links = true; } },
      { id: 'touch', name: '고독한 수호자', desc: '같은 유물끼리 붙을 수 없어요', cfg: c => { c.rules.noTouch = true; } },
      { id: 'clock', name: '시간의 수호자', desc: '제한 시간 안에 풀어야 해요', cfg: null },
      { id: 'perfect', name: '완벽주의 수호자', desc: '실수 1번이면 실패', cfg: null },
      { id: 'nohint', name: '침묵의 수호자', desc: '힌트를 쓸 수 없어요', cfg: null },
      { id: 'twin', name: '쌍둥이 수호자', desc: '두 가지 시련이 함께 와요', cfg: null }
    ];
    function bossOf(lv) {
      if (!lv || lv < 30 || lv % 10 !== 0) return null;
      const h = hashSeed(`BOSS_${lv}`);
      const b = { ...BOSS_TYPES[h % BOSS_TYPES.length] };
      if (b.id === 'twin') {
        const pool = BOSS_TYPES.filter(x => x.cfg);
        const a = pool[(h >>> 4) % pool.length];
        let c = pool[(h >>> 9) % pool.length];
        if (c.id === a.id) c = pool[(pool.indexOf(a) + 3) % pool.length];
        b.twin = [a.id, c.id];
        b.desc = `${a.desc} · ${c.desc}`;
        b.cfg = cfg => { a.cfg(cfg); c.cfg(cfg); };
      }
      return b;
    }
    function curBoss() { return bossOf(curLevelMeta()); }
    function attackLimit() {
      const lv = curLevelMeta();
      if (!lv || !state.puzzle) return 0;
      const b = bossOf(lv);
      const timed = specialOf(lv) === 'attack' || (b && b.id === 'clock');
      if (!timed) return 0;
      return Math.ceil(timeLimitFor(lv, state.puzzle) * 1.5 / 10) * 10 + (state.attackBonus || 0);
    }
    function specialChipText(lv) {
      const lim = attackLimit();
      const left = lim ? ` · 남은 ${formatTime(Math.max(0, lim - state.timerSec))}` : '';
      const b = bossOf(lv);
      if (b) return `${b.name}${b.id === 'clock' ? left : ' · ' + b.desc}`;
      if (isRest(lv)) return '쉬어 가는 판 · 처음 유물이 많아요';
      const sp = specialOf(lv);
      if (!sp) return '';
      return sp === 'attack' ? `타임 어택${left}` : `${SPECIAL_INFO[sp].name} · ${SPECIAL_INFO[sp].desc}`;
    }

    /* ---------- 보물상자 ---------- */
    function rollChest(big) {
      const it = state.save.items || (state.save.items = {});
      const out = [];
      if (big) { const g = 400 + Math.floor(Math.random() * 5) * 100; state.save.coins += g; out.push(`+${g}G`); }
      const r = Math.random();
      if (r < (big ? 0.35 : 0.6)) { const g = 100 + Math.floor(Math.random() * 5) * 50; state.save.coins += g; out.push(`+${g}G`); }
      else if (r < 0.75) { it.hourglass = (it.hourglass || 0) + 1; out.push('모래시계 1개'); }
      else if (r < 0.85) { it.shield = (it.shield || 0) + 1; out.push('연속 기록 보호권 1개'); }
      else if (r < 0.95) {
        const e = energyNow();
        if (e.n < ENERGY_MAX) { e.n++; out.push('하트 1개'); } else { state.save.coins += 300; out.push('+300G (하트 가득)'); }
      } else { state.save.shards = (state.save.shards || 0) + 1; out.push('황금 조각 1개 ✦'); }
      persistSave();
      return out.join(' · ');
    }

    /* ---------- 오늘의 탐험 과제 · 출석 ---------- */
    var DAILY_TASKS = {
      clear3: { t: '판 3개 깨기', goal: 3 }, clear5: { t: '판 5개 깨기', goal: 5 },
      star3: { t: '★3으로 2판 깨기', goal: 2 }, nohint: { t: '힌트 없이 3판 깨기', goal: 3 },
      combo: { t: '연속 성공 4회 만들기', goal: 4 }, special: { t: '특수판 1개 깨기', goal: 1 },
      boss: { t: '보스판 1개 깨기', goal: 1 }, gold: { t: '판에서 골드 400 모으기', goal: 400 }
    };
    var ATT_REWARD = [[100, ''], [150, ''], [200, ''], [300, 'hourglass'], [400, ''], [500, 'shield'], [1000, 'heartFull']];
    function todayKey() { return getDateStr(0); }
    function dailyState() {
      const today = todayKey();
      let d = state.save.dt;
      if (!d || d.date !== today) {
        const h = hashSeed(`DAILY_TASKS_${today}`);
        const first = h % 2 ? 'clear3' : 'clear5';
        const rest = shuffleArr(['star3', 'nohint', 'combo', 'special', 'boss', 'gold'], mulberry32(h)).slice(0, 2);
        d = state.save.dt = { date: today, ids: [first, ...rest], prog: {}, claimed: [], box: false };
      }
      return d;
    }
    function dailyEvent(info) {
      const d = dailyState(), done0 = d.ids.filter(id => (d.prog[id] || 0) >= DAILY_TASKS[id].goal).length;
      const add = (id, v = 1) => { if (d.ids.includes(id)) d.prog[id] = (d.prog[id] || 0) + v; };
      add('clear3'); add('clear5');
      if (info.stars === 3) add('star3');
      if (info.hints === 0) add('nohint');
      if (d.ids.includes('combo')) d.prog.combo = Math.max(d.prog.combo || 0, info.combo);
      if (info.special) add('special');
      if (info.boss) add('boss');
      add('gold', info.coins);
      const done1 = d.ids.filter(id => (d.prog[id] || 0) >= DAILY_TASKS[id].goal).length;
      return done1 > done0;
    }
    function dailyClaimable() {
      const d = dailyState();
      const tasks = d.ids.some(id => (d.prog[id] || 0) >= DAILY_TASKS[id].goal && !d.claimed.includes(id));
      const box = d.claimed.length === 3 && !d.box;
      const ev = winterActive() && winterMilestones().some(m => winterState().flakes >= m.need && !winterState().claimed.includes(m.need));
      return tasks || box || ev;
    }
    function claimDaily(id) {
      const d = dailyState();
      if (d.claimed.includes(id) || (d.prog[id] || 0) < DAILY_TASKS[id].goal) return;
      d.claimed.push(id);
      state.save.coins += 150;
      persistSave(); Sound.coin();
      renderDaily(); updateDailyBar();
    }
    function openDailyBox() {
      const d = dailyState();
      if (d.claimed.length < 3 || d.box) return;
      d.box = true;
      const got = rollChest(true);
      Sound.win();
      showToast(`보물상자: ${got}`, 'success');
      renderDaily(); updateDailyBar();
    }
    function checkAttendance() {
      const today = todayKey(), yest = getDateStr(-1);
      const a = state.save.att || (state.save.att = { last: null, streak: 0 });
      if (a.last === today) return;
      a.streak = a.last === yest ? a.streak % 7 + 1 : 1;
      a.last = today;
      const [g, item] = ATT_REWARD[a.streak - 1];
      state.save.coins += g;
      const it = state.save.items || (state.save.items = {});
      let extra = '';
      if (item === 'hourglass') { it.hourglass = (it.hourglass || 0) + 1; extra = ' · 모래시계'; }
      if (item === 'shield') { it.shield = (it.shield || 0) + 1; extra = ' · 보호권'; }
      if (item === 'heartFull') { const e = energyNow(); e.n = ENERGY_MAX; e.t = Date.now(); extra = ' · 하트 가득'; }
      persistSave();
      setTimeout(() => showToast(`출석 ${a.streak}일째 도장 · +${g}G${extra}`, 'success'), 900);
    }
    function openDaily() {
      Sound.click();
      renderDaily();
      openModal('modal-daily');
      showTip('daily');
    }
    function renderDaily() {
      const d = dailyState(), a = state.save.att || { streak: 0 };
      document.getElementById('daily-date').textContent = `${d.date} · 날마다 새 과제`;
      const stamps = ATT_REWARD.map(([g, item], i) => {
        const on = i < a.streak;
        return `<div class="flex flex-col items-center gap-1">
          <div class="w-10 h-10 rounded-full flex items-center justify-center font-display text-[0.875rem] ${on ? 'bg-[#e0573f] text-white' : 'bg-[#e6f0da] text-[var(--muted)] border border-dashed border-[var(--line-2)]'}">${on ? ico('check', 'w-5 h-5') : i + 1}</div>
          <div class="text-[0.5625rem] font-bold text-[var(--muted)] tabular-nums text-center leading-tight">${g}G${item ? '<br>+' + ({ hourglass: '모래시계', shield: '보호권', heartFull: '하트' })[item] : ''}</div>
        </div>`;
      }).join('');
      const tasks = d.ids.map(id => {
        const T = DAILY_TASKS[id], p = Math.min(T.goal, d.prog[id] || 0), done = p >= T.goal, cl = d.claimed.includes(id);
        return `<div class="card p-3 flex items-center gap-3 ${cl ? 'opacity-60' : ''}">
          <div class="min-w-0 flex-1">
            <div class="text-[0.8125rem] font-extrabold">${T.t}</div>
            <div class="flex items-center gap-2 mt-1.5"><div class="progress flex-1"><div style="width:${p / T.goal * 100}%"></div></div><span class="text-[0.625rem] font-bold text-[var(--muted)] tabular-nums">${p}/${T.goal}</span></div>
          </div>
          ${cl ? `<span class="chip shrink-0">${ico('check', 'w-3.5 h-3.5')} 받음</span>` : done ? `<button onclick="claimDaily('${id}')" class="btn btn-gold px-3 py-1.5 rounded-[10px] text-[0.75rem] shrink-0">+150G</button>` : `<span class="text-[0.6875rem] font-bold text-[var(--muted)] shrink-0">150G</span>`}
        </div>`;
      }).join('');
      const boxReady = d.claimed.length === 3 && !d.box;
      let html = `
        <div class="eyebrow">출석 도장 · ${a.streak}일째</div>
        <div class="grid grid-cols-7 gap-1">${stamps}</div>
        <div class="eyebrow pt-1">오늘의 과제</div>
        ${tasks}
        <button onclick="openDailyBox()" ${boxReady ? '' : 'disabled'} class="btn ${boxReady ? 'btn-gold' : 'btn-line'} w-full py-3 rounded-2xl text-[0.875rem]">${ico('gift', 'w-4 h-4')} ${d.box ? '오늘의 보물상자를 열었어요' : boxReady ? '보물상자 열기' : '과제 3개를 모두 받으면 보물상자'}</button>`;
      if (winterActive()) {
        const w = winterState();
        html += `<div class="eyebrow pt-1">❄ 겨울 축제 · 눈송이 ${w.flakes}개</div>` + winterMilestones().map(m => {
          const ok = w.flakes >= m.need, cl = w.claimed.includes(m.need);
          return `<div class="card p-2.5 flex items-center gap-3 ${cl ? 'opacity-60' : ''}">
            <span class="w-9 h-9 rounded-[10px] bg-[#e6f2fa] text-[#2f6fa3] flex items-center justify-center font-display text-[0.75rem] shrink-0 tabular-nums">${m.need}</span>
            <div class="min-w-0 flex-1 text-[0.75rem] font-bold">${m.label}</div>
            ${cl ? `<span class="chip shrink-0">${ico('check', 'w-3.5 h-3.5')}</span>` : ok ? `<button onclick="claimWinter(${m.need})" class="btn btn-gold px-3 py-1.5 rounded-[10px] text-[0.75rem] shrink-0">받기</button>` : `<span class="text-[0.6875rem] font-bold text-[var(--muted)] shrink-0 tabular-nums">${w.flakes}/${m.need}</span>`}
          </div>`;
        }).join('');
      }
      if (state.save.shards) html += `<p class="text-[0.6875rem] font-bold text-[#b8740f]">✦ 모은 황금 조각 ${state.save.shards}개</p>`;
      document.getElementById('daily-body').innerHTML = html;
    }
    function updateDailyBar() {
      const bar = document.getElementById('btn-daily-bar');
      if (!bar || !state.save) return;
      const d = dailyState(), a = state.save.att || { streak: 0 };
      const done = d.ids.filter(id => (d.prog[id] || 0) >= DAILY_TASKS[id].goal).length;
      document.getElementById('daily-bar-prog').textContent = `${done}/3`;
      document.getElementById('daily-bar-sub').textContent = `출석 ${a.streak}일째${d.box ? ' · 보물상자 열었음' : done === 3 ? ' · 보물상자를 열 수 있어요' : ' · 과제 하나에 150G'}`;
      const ev = document.getElementById('daily-bar-event');
      ev.classList.toggle('hidden', !winterActive());
      if (winterActive()) ev.textContent = `❄ ${winterState().flakes}`;
      document.getElementById('daily-bar-dot').classList.toggle('hidden', !dailyClaimable());
    }

    /* ---------- 겨울 축제 (12월) ---------- */
    function winterActive() { return new Date().getMonth() === 11; }
    function winterState() {
      const id = `winter${new Date().getFullYear()}`;
      if (!state.save.ev || state.save.ev.id !== id) state.save.ev = { id, flakes: 0, claimed: [] };
      return state.save.ev;
    }
    function winterMilestones() {
      return [
        { need: 20, label: '500G', give: s => { s.coins += 500; } },
        { need: 50, label: '모래시계 2개', give: s => { s.items = s.items || {}; s.items.hourglass = (s.items.hourglass || 0) + 2; } },
        { need: 100, label: '1,000G · 연속 기록 보호권', give: s => { s.coins += 1000; s.items = s.items || {}; s.items.shield = (s.items.shield || 0) + 1; } },
        { need: 180, label: '2,000G · 황금 조각 3개', give: s => { s.coins += 2000; s.shards = (s.shards || 0) + 3; } },
        { need: 300, label: '5,000G · 하트 가득', give: s => { s.coins += 5000; const e = energyNow(); e.n = ENERGY_MAX; e.t = Date.now(); } }
      ];
    }
    function claimWinter(need) {
      const w = winterState(), m = winterMilestones().find(x => x.need === need);
      if (!m || w.flakes < need || w.claimed.includes(need)) return;
      w.claimed.push(need);
      m.give(state.save);
      persistSave(); Sound.coin();
      renderDaily(); updateDailyBar();
    }
    function startSnow() {
      const layer = document.getElementById('snow-layer');
      if (!layer || !winterActive()) return;
      layer.classList.remove('hidden');
      layer.innerHTML = Array.from({ length: 26 }, () => {
        const sz = 3 + Math.random() * 5;
        return `<i style="left:${Math.random() * 100}%;width:${sz}px;height:${sz}px;opacity:${0.5 + Math.random() * 0.5};--dx:${Math.round((Math.random() - 0.5) * 80)}px;animation-duration:${8 + Math.random() * 10}s;animation-delay:-${Math.random() * 18}s"></i>`;
      }).join('');
    }

    /* ---------- 갈림길 ---------- */
    function canBranch(to) {
      if (to + 1 > CHAPTERS.length || to < 3) return false;
      if ((state.save.branched || {})[to]) return false;
      if (chapterProgress(to) > 0 || chapterProgress(to + 1) > 0) return false;
      return hashSeed(`BRANCH_${to}`) % 3 === 0;   // 장소 3곳에 1번꼴
    }
    function openBranch(to, go) {
      const A = getEraMeta(eraStart(to)), B = getEraMeta(eraStart(to + 1));
      const ca = landmarkCountry(A.key), cb = landmarkCountry(B.key);
      const clues = (state.save.clues || {})[to] || 0;
      const pick = which => {
        closeModal('modal-branch');
        if (!state.save.branched) state.save.branched = {};
        state.save.branched[to] = 1;
        if (which === 'B') {
          if (!state.save.route) state.save.route = CHAPTERS.map((_, i) => i);
          const r = state.save.route;
          [r[to - 1], r[to]] = [r[to], r[to - 1]];
          const cl = state.save.clues || (state.save.clues = {});
          cl[to + 1] = cl[to] || 0; cl[to] = 0;
          state.save.coins += 300;
          showToast('미지의 길 · 탐험 보너스 +300G', 'success');
        }
        persistSave();
        go();
      };
      document.getElementById('branch-opts').innerHTML = `
        <button id="br-a" class="card p-3.5 text-left">
          <div class="text-[0.6875rem] font-extrabold text-[#c27a12]">단서를 따라가는 길</div>
          <div class="font-display text-[1.0625rem] mt-0.5">${ca && ca.cont ? ca.cont : '먼 곳'} 어딘가</div>
          <div class="text-[0.6875rem] font-semibold text-[var(--muted)] mt-1">${clues ? `모은 단서 ${clues}개: ${clueText(to, 1)}` : '보급 상자에서 모은 단서가 가리키는 곳'}</div>
        </button>
        <button id="br-b" class="card p-3.5 text-left">
          <div class="text-[0.6875rem] font-extrabold text-[#2f6fa3]">미지의 길 · +300G</div>
          <div class="font-display text-[1.0625rem] mt-0.5">${cb && cb.cont ? cb.cont : '먼 곳'} 어딘가</div>
          <div class="text-[0.6875rem] font-semibold text-[var(--muted)] mt-1">아무 단서 없이 떠나는 길. 탐험 보너스를 받아요</div>
        </button>`;
      document.getElementById('br-a').onclick = () => pick('A');
      document.getElementById('br-b').onclick = () => pick('B');
      openModal('modal-branch');
      showTip('branch');
    }

    /* ---------- 기존 함수 확장 ---------- */
    (function () {
      const _glc = getLevelConfig;
      getLevelConfig = function (lv) {
        const c = _glc(lv);
        c.rules = { ...c.rules };
        const b = bossOf(lv);
        if (b && b.cfg) b.cfg(c);
        if (isRest(lv)) { c.initialGivens = Math.max((c.initialGivens || 0) + 4, Math.round(c.size * c.size * 0.36)); c.rules.blindParity = false; c.rules.fog = false; }
        return c;
      };
      const _igs = initGameSession;
      initGameSession = function () {
        _igs.apply(this, arguments);
        const lv = curLevelMeta();
        if (!lv) return;
        const tt = document.getElementById('game-title-text'), b = bossOf(lv);
        const tag = b ? b.name : isRest(lv) ? '쉬어 가는 판' : '';
        if (tag && !tt.textContent.includes(tag)) tt.textContent = `레벨 ${lv} · ${tag}`;
        v6UpdateGameRow();
        if (b) showTip('boss'); else if (isRest(lv)) showTip('rest'); else if (specialOf(lv)) showTip('special');
      };
      const _hv = handleVictory;
      handleVictory = function () {
        const mode = state.mode, lv = state.selectedLevel;
        const first = mode === 'campaign' && !state.save.clearedLevels[lv];
        const hints = state.hintsUsed;
        _hv.apply(this, arguments);
        if (mode !== 'campaign') return;
        const stars = (state.lastClear || {}).stars || 1;
        const rewardEl = document.getElementById('vic-coin-reward');
        let coins = parseInt((rewardEl.textContent || '0').replace(/[^0-9]/g, ''), 10) || 0;
        const cards = [];
        if (first && isLucky(lv)) {
          const bonus = stars * 50 * 4;
          state.save.coins += bonus; coins += bonus;
          cards.push(extraCard('star', '행운의 판!', `숨겨진 행운의 판이었어요 · 코인 5배 (+${bonus}G)`));
          showTip('lucky');
        }
        if (first && Math.random() < 0.12) {
          cards.push(extraCard('gift', '보물상자 발견!', rollChest(false)));
          showTip('chest');
        }
        const b = bossOf(lv);
        if (b) { state.save.coins += 200; coins += 200; cards.push(extraCard('crown', `${b.name} 격파`, '수호자 보상 +200G')); }
        if (winterActive()) {
          const n = 1 + (stars === 3 ? 1 : 0) + (b ? 2 : 0);
          winterState().flakes += n;
          cards.push(extraCard('star', `눈송이 +${n}`, `겨울 축제 · 모은 눈송이 ${winterState().flakes}개`));
        }
        const newly = dailyEvent({ stars, hints, combo: state.save.combo || 0, special: !!specialOf(lv), boss: !!b, coins });
        if (newly) cards.push(extraCard('calendar', '오늘의 과제 완료', '로비의 오늘의 탐험에서 150G를 받으세요'));
        persistSave();
        rewardEl.textContent = `+${coins}`;
        if (cards.length) {
          const ex = document.getElementById('vic-extras');
          ex.classList.remove('hidden');
          ex.insertAdjacentHTML('beforeend', cards.join(''));
        }
      };
      const _pj = playJourney;
      playJourney = function (from, to, onDone, btnLabel) {
        if (btnLabel === undefined && onDone && canBranch(to)) return openBranch(to, () => _pj(from, to, onDone));
        return _pj.apply(this, arguments);
      };
      const _rl = renderLobby;
      renderLobby = function () { _rl.apply(this, arguments); updateDailyBar(); };
      const _rc = renderCollection;
      renderCollection = function () {
        _rc.apply(this, arguments);
        if (state.save.shards) document.getElementById('collect-summary').textContent += ` · 황금 조각 ${state.save.shards}`;
      };
    })();

    window.addEventListener('DOMContentLoaded', () => {
      document.getElementById('btn-daily-bar').addEventListener('click', openDaily);
      document.getElementById('btn-tip-ok').addEventListener('click', () => {
        closeModal('modal-tip');
        _tipQueue.shift();
        if (_tipQueue.length) setTimeout(openTipNow, 150);
      });
      setTimeout(() => {
        checkAttendance();
        startSnow();
        updateDailyBar();
        if (winterActive() && state.save.tutorialSeen !== false) setTimeout(() => {
          if (document.getElementById('modal-guide').classList.contains('hidden')) showTip('winter');
        }, 1500);
      }, 80);
    });

    /* =========================================================================
     * v9: 안내자 캐릭터 (지금은 기본 표정 1장 · 표정이 더 오면 GUIDE_IMG에 추가)
     * ========================================================================= */
    var GUIDE_IMG = { base: 'assets/guide/guide_1.webp' };
    function guideImg(mood) { return GUIDE_IMG[mood] || GUIDE_IMG.base; }
    function setGuideFace(el, mood) { if (el) el.src = guideImg(mood); }
    function josa(w, a, b) { const c = w.charCodeAt(w.length - 1); return w + ((c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? a : b); }
    function guideLobbyLine() {
      const lv = state.selectedLevel, era = getEraMeta(lv);
      const done = chapterProgress(era.era);
      if (energyNow().n < 1) return ['think', `하트가 다 떨어졌어요. ${formatTime(nextHeartSec())} 뒤에 하나가 차요. 잠깐 쉬었다 가요!`];
      if (dailyClaimable()) return ['happy', '받을 보상이 있어요! 위의 오늘의 탐험을 눌러 보세요.'];
      if (bossOf(lv)) return ['cheer', `이번 판에는 ${josa(bossOf(lv).name, '이', '가')} 기다려요. ${bossOf(lv).desc}. 준비됐나요?`];
      if (isRest(lv)) return ['happy', '수호자를 이겼으니 이번 판은 쉬어 가요. 처음 유물이 많이 놓여 있어요.'];
      const sp = specialOf(lv);
      if (sp) return ['cheer', `이번 판은 ${SPECIAL_INFO[sp].name}! ${SPECIAL_INFO[sp].desc}.`];
      if (done === 0) return ['base', `${era.baseName}에 도착했어요! 첫 판부터 차근차근 풀어 봐요.`];
      const pts = milestonePoints(era.len), got = (state.save.ms || {})[era.era] || 0, nx = pts.find((p, i) => i >= got && p > done);
      if (nx && nx - done <= 2) return ['cheer', `보급 상자까지 ${nx - done}판! 다음 목적지 단서가 들어 있어요.`];
      if (era.len - done <= 2) return ['cheer', `${era.baseName} 복원까지 ${era.len - done}판 남았어요. 거의 다 왔어요!`];
      const facts = (typeof STORIES !== 'undefined' && STORIES[era.key] ? STORIES[era.key].match(/[^.]*?다\./g) : null) || [];
      if (facts.length > 1) return ['base', `알고 있었나요? ${facts[1 + (lv % (facts.length - 1))].trim()}`];
      return ['base', `${era.baseName} 복원 ${done}/${era.len}판. 오늘도 함께 탐험해요!`];
    }
    function updateGuideLobby() {
      const t = document.getElementById('lobby-guide-text');
      if (!t || !state.save) return;
      const [mood, line] = guideLobbyLine();
      t.textContent = line;
      setGuideFace(document.querySelector('#lobby-guide .guide-face'), mood);
    }
    (function () {
      const _rl = renderLobby;
      renderLobby = function () { _rl.apply(this, arguments); updateGuideLobby(); };
      const _op = openPlaque;
      openPlaque = function (e, done, opt) {
        _op.apply(this, arguments);
        const rs = chapterRuleSummary(e), m = getEraMeta(eraStart(e));
        const g = document.getElementById('plq-guide');
        if (g) g.textContent = done
          ? `${m.baseName}에서는 ${rs.rules.slice(0, 3).join('·') || '기초 합계'} 규칙이 나와요. ${m.len}판, 함께 풀어 봐요!`
          : `${m.baseName}의 이야기, 재미있죠? 그림 맞추기는 언제든 다시 할 수 있어요.`;
      };
    })();
