    function handleVictory() {
      state.solved = true;
      stopTimer();
      clearSession();
      let newRecord = false;
      Sound.win();
      launchConfetti();

      const goal = currentStarGoal();
      const goalMet = starGoalMet(goal);
      const stars = state.hintsUsed <= 1 ? (goalMet ? 3 : 2) : 1;
      if (stars === 3 && state.hintsUsed === 0) state.save.perfectClears++;
      let coinReward = stars * 50 + (state.puzzle.isBoss ? 150 : 0);
      const extras = [];

      const heroWrap = document.getElementById('vic-hero-wrap');
      const stamp = document.getElementById('vic-stamp');
      heroWrap.classList.add('hidden');
      stamp.classList.add('hidden');
      state.pendingJourney = null;
      state.pendingQuiz = null;
      document.getElementById('btn-vic-share').classList.toggle('hidden', !(state.mode === 'campaign' || state.mode === 'challenge'));
      document.getElementById('btn-vic-home').classList.toggle('hidden', state.mode === 'challenge');
      document.getElementById('btn-vic-share').innerHTML = `${ico('send', 'w-4 h-4')}${state.mode === 'challenge' ? '답장 보내기' : '도전장 보내기'}`;

      if (state.mode === 'campaign') {
        const lv = state.selectedLevel;
        const prev = state.save.clearedLevels[lv];
        const prevStars = prev ? prev.stars : 0;
        const firstClear = !prev;
        newRecord = !!prev && state.timerSec < prev.bestTime;
        if (stars > prevStars) state.save.stars += (stars - prevStars);
        state.save.clearedLevels[lv] = { stars: Math.max(prevStars, stars), bestTime: prev ? Math.min(prev.bestTime, state.timerSec) : state.timerSec };
        if (lv > state.save.highestCleared) state.save.highestCleared = lv;
        state.selectedLevel = Math.min(MAX_LEVEL, lv + 1);
        state.lastClear = { level: lv, time: state.timerSec, stars };

        // 연속 성공 콤보
        state.save.combo = (state.save.combo || 0) + 1;
        state.save.bestCombo = Math.max(state.save.bestCombo || 0, state.save.combo);
        const sp = specialOf(lv);
        if (sp === 'gold') { coinReward *= 3; extras.push(['gift', '골드 러시', '이 판은 코인 3배']); }
        if (sp === 'attack') extras.push(['clock', '타임 어택 성공', `제한 시간 안에 풀었어요 · +100G`]);
        if (sp === 'attack') coinReward += 100;
        const comboPct = Math.min(10, state.save.combo - 1) * 10;
        if (comboPct > 0) {
          coinReward = Math.round(coinReward * (1 + comboPct / 100));
          extras.push(['flame', `연속 성공 ${state.save.combo}회`, `코인 +${comboPct}%`]);
        }

        const era = getEraMeta(lv);
        const restored = renderMosaic({ hero: 'vic-hero', sketch: 'vic-hero-sketch', tiles: 'vic-hero-tiles' }, era, { fresh: firstClear ? lv : null });
        document.getElementById('vic-hero-count').textContent = `${restored} / ${era.len}`;
        heroWrap.classList.remove('hidden');

        // 장소 중간 보급 상자 + 다음 목적지 단서
        if (firstClear) {
          for (const box of claimMilestones(era, restored)) {
            coinReward += box.coins;
            extras.push(['gift', '보급 상자', box.text]);
          }
        }

        if (!Array.isArray(state.save.restoredChapters)) state.save.restoredChapters = [];
        let chapterDoneNow = false;
        if (restored >= era.len && !state.save.restoredChapters.includes(era.era)) {
          state.save.restoredChapters.push(era.era);
          coinReward += CHAPTER_BONUS;
          chapterDoneNow = true;
          stamp.classList.remove('hidden');
          if (!(era.era in (state.save.quiz || {}))) state.pendingQuiz = era.era;
          extras.push(['cards', '도감 카드 획득', `${era.baseName} 카드가 도감에 들어갔어요${state.pendingQuiz ? ' · 이어서 탐험 퀴즈' : ''}`]);
        }

        const nextEra = getEraMeta(state.selectedLevel);
        state.pendingJourney = nextEra.era !== era.era ? { from: era.era, to: nextEra.era } : null;
        document.getElementById('vic-badge').textContent = `레벨 ${lv} 클리어`;
        document.getElementById('vic-title').textContent = chapterDoneNow
          ? `${era.baseName} 완전 복원`
          : lv % 10 === 0 ? '수호자 보스 격파' : firstClear ? '조각을 되살렸어요' : '다시 한 번 해냈어요';
        document.getElementById('vic-desc').textContent = chapterDoneNow
          ? `장소 완주 보너스 +${CHAPTER_BONUS}G · 탐험 지도에 기록했어요`
          : (newRecord ? '최단 기록 갱신 · ' : '') + `${era.baseName} ${restored}/${era.len}판 복원`;
        document.getElementById('btn-vic-next').textContent = nextEra.era !== era.era
          ? (state.pendingQuiz ? '탐험 퀴즈 풀기' : '다음 목적지로 떠나기')
          : `다음 레벨 (${state.selectedLevel})`;
      } else if (state.mode === 'challenge') {
        const rv = state.sessionMeta && state.sessionMeta.rival;
        state.lastClear = { level: state.sessionMeta.level, time: state.timerSec, stars };
        const win = rv ? (stars > rv.s || (stars === rv.s && state.timerSec < rv.t)) : true;
        const tie = rv && stars === rv.s && state.timerSec === rv.t;
        if (win) coinReward += 200;
        document.getElementById('vic-badge').textContent = `도전장 · 레벨 ${state.sessionMeta.level}`;
        document.getElementById('vic-title').textContent = tie ? '무승부!' : win ? '도전 성공!' : '아깝게 졌어요';
        document.getElementById('vic-desc').textContent = rv
          ? `${rv.n}: ${'★'.repeat(rv.s)} ${formatTime(rv.t)}  vs  나: ${'★'.repeat(stars)} ${formatTime(state.timerSec)}`
          : '';
        if (win) extras.push(['send', '도전 승리 보너스', '+200G · 답장으로 내 기록을 보내 보세요']);
        document.getElementById('btn-vic-next').textContent = '로비로';
      } else {
        document.getElementById('vic-badge').textContent = '자유 퍼즐 클리어';
        document.getElementById('vic-title').textContent = '퍼즐 해결';
        document.getElementById('vic-desc').textContent = '같은 규칙으로 새 퍼즐을 만들어 볼까요?';
        document.getElementById('btn-vic-next').textContent = '새 퍼즐 만들기';
      }

      state.save.coins += coinReward;
      persistSave();

      document.getElementById('vic-goal').innerHTML = goal
        ? `★3 조건 · ${goal.label} ${goalMet ? '<span class="text-[#3c9a4e]">달성</span>' : '<span class="text-[#e0573f]">놓침</span>'}${state.hintsUsed > 1 ? ' · 힌트 2번 이상은 ★1' : ''}`
        : '';
      const ex = document.getElementById('vic-extras');
      ex.classList.toggle('hidden', !extras.length);
      ex.innerHTML = extras.map(([ic, t, d]) => `
        <div class="card px-3 py-2 flex items-center gap-2.5">
          <span class="w-8 h-8 rounded-[10px] bg-[#fff4d6] text-[#c27a12] flex items-center justify-center shrink-0">${ico(ic, 'w-4.5 h-4.5')}</span>
          <div class="min-w-0"><div class="text-[0.75rem] font-extrabold text-[var(--ink)]">${t}</div><div class="text-[0.6875rem] font-semibold text-[var(--ink-2)] leading-snug">${d}</div></div>
        </div>`).join('');
      document.getElementById('vic-stars').innerHTML = [1, 2, 3].map(i =>
        `<span class="${i <= stars ? 'text-[#b48a3c]' : 'text-[#dccaa3]'}">${ico('star', i === 2 ? 'w-10 h-10' : 'w-8 h-8', true)}</span>`).join('');
      document.getElementById('vic-coin-reward').textContent = `+${coinReward}`;
      document.getElementById('vic-time').textContent = formatTime(state.timerSec);
      document.getElementById('vic-stats').textContent = `${state.mistakes} / ${state.hintsUsed}`;
      openModal('modal-victory');
    }

    /* =========================================================================
     * 13. 모달 제어 (탐험 지도 / 자유생성 / 규칙 / 기록·과제 / 설정)
     * ========================================================================= */
    function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
    function closeModal(id) { Sound.click(); document.getElementById(id).classList.add('hidden'); }

    function isEraUnlocked(eraNum) {
      return (!LAUNCH_MODE && state.sandboxMode) || state.save.highestCleared + 1 >= eraStart(eraNum);
    }
    // 아직 못 간 챕터 중 첫 번째 = '다음 목적지' (대륙만 예고), 그 뒤는 완전히 가림
    function eraVisibility(eraNum) {
      if (isEraUnlocked(eraNum)) return 'open';
      return isEraUnlocked(eraNum - 1) ? 'next' : 'hidden';
    }

    function openWorldMapModal() {
      Sound.click();
      showAtlasList();
      openModal('modal-worldmap');
    }

    function showAtlasList() {
      document.getElementById('atlas-detail-view').classList.add('hidden');
      document.getElementById('atlas-list-view').classList.remove('hidden');
      const cur = getEraMeta(state.selectedLevel);
      const lapBase = (cur.lap - 1) * CHAPTER_COUNT;
      let fullCnt = 0;
      const cards = CHAPTERS.map((_, idx) => {
        const eraNum = lapBase + idx + 1;
        const meta = getEraMeta(eraStart(eraNum));
        const prog = chapterProgress(eraNum);
        if (prog >= meta.len) fullCnt++;
        const vis = eraVisibility(eraNum);
        const unlocked = vis === 'open';
        const cty = landmarkCountry(meta.key);
        if (vis === 'hidden') {
          return `
          <div class="atlas-card opacity-70">
            <div class="aspect-[16/9] flex items-center justify-center bg-[#e6f0da] text-[#7f907c] font-display text-[1.75rem]">?</div>
            <div class="px-2.5 pt-2 pb-2.5">
              <div class="text-[0.625rem] font-bold text-[#94805f] tabular-nums">${pad2(meta.chapter)}</div>
              <div class="font-display text-[0.875rem] leading-tight text-[#94805f] mt-0.5">아직 모르는 곳</div>
            </div>
          </div>`;
        }
        const imgCls = prog >= meta.len ? '' : unlocked ? 'sketch' : 'locked';
        return `
          <button onclick="showAtlasDetail(${eraNum})" class="atlas-card ${eraNum === cur.era ? 'current' : ''}">
            <div class="relative">
              ${meta.full ? `<img src="${meta.full}" alt="" loading="lazy" draggable="false" class="atlas-img ${imgCls}" />` : `<div class="atlas-img noart-box">그림 준비 중</div>`}
              ${prog >= meta.len ? '<span class="stamp right-2 top-2 !text-[0.625rem]">복원</span>' : ''}
              ${!unlocked ? `<span class="absolute inset-0 flex items-center justify-center text-[#4a3a2a]">${ico('lock', 'w-6 h-6')}</span>` : ''}
              ${eraNum === cur.era ? `<span class="absolute left-2 top-2 chip !bg-[#2a2017] !text-[#f9f3e4] !border-[#2a2017]">${ico('pin', 'w-3 h-3')}&nbsp;현재</span>` : ''}
            </div>
            <div class="px-2.5 pt-2 pb-2.5">
              <div class="text-[0.625rem] font-bold text-[#94805f] tabular-nums truncate">${pad2(meta.chapter)} · ${unlocked ? (cty ? cty.name : meta.place) : '다음 목적지'}</div>
              <div class="font-display text-[0.875rem] leading-tight truncate mt-0.5">${unlocked ? meta.baseName : `${cty ? cty.cont : ''} 어딘가`}</div>
              <div class="progress mt-1.5"><div style="width:${prog / meta.len * 100}%"></div></div>
              <div class="text-[0.625rem] font-semibold text-[#7a5c3e] mt-1 tabular-nums">복원 ${prog}/${meta.len}</div>
            </div>
          </button>`;
      }).join('');
      const note = `<p class="col-span-2 text-center text-[0.6875rem] text-[#94805f] font-semibold py-1">${CHAPTER_COUNT}번째 챕터의 마지막, 레벨 ${MAX_LEVEL}이 최종 시련이에요</p>`;
      document.getElementById('worldmap-list').innerHTML = cards + note;
      document.getElementById('worldmap-summary').textContent =
        `현재 Lv.${state.selectedLevel}${cur.lap > 1 ? ` · ${cur.lap}회차` : ''} · 완전 복원 ${fullCnt}/${CHAPTER_COUNT}`;
      document.getElementById('chk-sandbox').checked = state.sandboxMode;
      document.getElementById('sandbox-row').classList.toggle('hidden', LAUNCH_MODE);
    }

    function showAtlasDetail(eraNum) {
      Sound.click();
      const meta = getEraMeta(eraStart(eraNum));
      const prog = chapterProgress(eraNum);
      const vis = eraVisibility(eraNum);
      if (vis === 'hidden') return;
      const unlocked = vis === 'open';
      const cty = landmarkCountry(meta.key);
      const sum = chapterRuleSummary(eraNum);
      const resumeLv = chapterResumeLevel(eraNum);
      const view = document.getElementById('atlas-detail-view');
      view.innerHTML = `
        <div class="flex items-center justify-between px-0.5 pt-0.5">
          <button onclick="Sound.click(); showAtlasList()" class="btn btn-ghost h-9 pl-1.5 pr-3 rounded-full text-[0.8125rem]">${ico('chevL', 'w-5 h-5')}지도</button>
          <button onclick="closeModal('modal-worldmap')" class="btn btn-ghost w-9 h-9 rounded-full" aria-label="닫기">${ico('x', 'w-5 h-5')}</button>
        </div>
        <div id="atlas-hero" class="hero ${unlocked ? '' : 'opacity-60'}">
          <img id="atlas-hero-sketch" class="hero-sketch" alt="" draggable="false" ${unlocked ? '' : 'style="filter:grayscale(1) sepia(.6) blur(14px) brightness(1.2)"'} />
          <div id="atlas-hero-tiles" class="hero-tiles"></div>
          <div class="hero-vignette"></div>
          <div class="absolute right-3 bottom-2 font-display text-[0.875rem] text-[#fbf3e1] tabular-nums">${prog} / ${meta.len}</div>
          ${prog >= meta.len ? '<div class="stamp right-3 top-3">완전 복원</div>' : ''}
        </div>
        <div class="px-1">
          <div class="eyebrow">Chapter ${pad2(meta.chapter)}${meta.lap > 1 ? ` · ${meta.lap}회차` : ''} · Lv.${meta.start}–${meta.end}</div>
          <h3 class="font-display text-[1.5rem] leading-tight mt-1">${unlocked ? meta.baseName : '다음 목적지'}</h3>
          <div class="flex items-center gap-1.5 text-[0.75rem] font-semibold text-[#7a5c3e] mt-1">${ico('pin', 'w-3.5 h-3.5')}<span>${unlocked ? `${meta.date} · ${meta.place}` : `${cty ? cty.cont : ''} 어딘가 · 앞 챕터를 마치면 공개`}</span></div>
          <p class="font-serif-kr text-[0.875rem] leading-relaxed text-[#4a3a2a] mt-3">${unlocked ? placeStory(meta) : '지금 장소의 마지막 레벨을 풀면 이곳의 이름과 기록이 열려요.'}</p>
          ${unlocked ? '' : clueListHtml(eraNum)}
          ${unlocked ? cardBadgeHtml(eraNum) : ''}
          ${unlocked && meta.full ? `<button onclick="closeModal('modal-worldmap'); openJigsaw(${eraNum})" class="btn btn-line w-full mt-3 py-2.5 rounded-2xl text-[0.8125rem]">${ico('cards', 'w-4 h-4')} 그림 맞추기</button>` : ''}
        </div>
        <div class="card p-3 text-[0.75rem]">
          <div class="font-bold text-[#7a5c3e] mb-1.5">이 챕터의 퍼즐</div>
          <div class="flex flex-wrap gap-1">
            ${sum.sizes.map(s => `<span class="chip">${s}×${s}</span>`).join('')}
            ${sum.rules.map(r => `<span class="chip">${r}</span>`).join('')}
          </div>
          <div class="flex items-center gap-1 mt-2">${sum.shapes.map(id => renderRelicSVG(id, 'w-6 h-6', true)).join('')}</div>
        </div>
        ${unlocked && eraNum > 1 ? `<button onclick="closeModal('modal-worldmap'); playJourney(${eraNum - 1}, ${eraNum}, null, '닫기')" class="btn btn-line w-full py-3 rounded-2xl text-[0.875rem]">${ico('map', 'w-4 h-4')} 이전 장소에서 오는 여정 보기</button>` : ''}
        <button onclick="selectLevelFromMap(${resumeLv})" ${unlocked ? '' : 'disabled'} class="btn btn-ink w-full py-3.5 rounded-2xl text-[0.9375rem]">
          ${unlocked ? (prog >= meta.len ? `처음부터 다시 보기 · Lv.${resumeLv}` : prog > 0 ? `이어서 복원 · Lv.${resumeLv}` : `탐험 시작 · Lv.${resumeLv}`) : '아직 잠겨 있어요'}
        </button>`;
      document.getElementById('atlas-list-view').classList.add('hidden');
      view.classList.remove('hidden');
      view.scrollTop = 0;
      renderMosaic({ hero: 'atlas-hero', sketch: 'atlas-hero-sketch', tiles: 'atlas-hero-tiles' }, meta, {});
    }

    function selectLevelFromMap(lv) {
      if (!state.sandboxMode && lv > state.save.highestCleared + 1) {
        Sound.error(); showToast('체험 모드를 켜면 모든 챕터로 바로 이동할 수 있어요.', 'warn'); return;
      }
      state.selectedLevel = lv;
      persistSave();
      closeModal('modal-worldmap');
      Sound.eraChange();
      if (state.screen === 'game') startCampaignLevel(lv);
      else renderLobby(true);
    }

    function openCustomModal() {
      Sound.click();
      const c = state.customCfg;
      document.querySelectorAll('.csize-btn').forEach(btn => {
        btn.classList.toggle('btn-on', Number(btn.dataset.csize) === c.size);
      });
      document.getElementById('opt-pentagon').checked = c.pentagon;
      document.getElementById('opt-hexagon').checked = c.hexagon;
      document.getElementById('opt-notouch').checked = c.noTouch;
      document.getElementById('opt-latin').checked = c.latin;
      document.getElementById('opt-ineq').checked = c.inequalities;
      document.getElementById('opt-diags').checked = c.diagonals;
      document.getElementById('opt-cages').checked = c.cages;
      document.getElementById('opt-blind').checked = c.blindParity;
      document.getElementById('opt-links').checked = c.links;
      document.getElementById('opt-fog').checked = c.fog;
      document.getElementById('opt-survival').checked = c.survival;
      openModal('modal-custom');
    }

    function openGuideModal() {
      Sound.click();
      document.getElementById('guide-shape-list').innerHTML = ALL_SHAPE_IDS.map(id => {
        const sh = SHAPES[id];
        return `<div class="py-2 rounded-xl bg-[#fbf6ea] border border-[rgba(74,58,42,0.2)] flex flex-col items-center">
          ${renderRelicSVG(id, 'w-8 h-8 mb-1', false)}
          <span class="text-[0.625rem] font-bold text-[#4a3a2a]">${sh.shortName}</span>
          <span class="font-display text-[1rem] leading-none text-[#2a2017] mt-0.5">${sh.vertices}</span>
        </div>`;
      }).join('');
      document.getElementById('guide-chapter-list').innerHTML =
        CHAPTER_INTRO.map((txt, i) => `<p><b class="text-[#2a2017]">Lv.${i * 50 + 1}–${(i + 1) * 50}</b> · ${txt}</p>`).join('') +
        `<p><b class="text-[#2a2017]">Lv.401~</b> · 앞의 규칙들이 섞여 나오고, 갈수록 단서는 줄고 격자는 6×6까지 커져요</p>` +
        `<p><b class="text-[#2a2017]">별 3개</b> · 힌트 1번 이하로 풀면 ★2, 판마다 붙는 도전 조건(힌트 없이·실수 0번·제한 시간)까지 지키면 ★3</p>` +
        `<p><b class="text-[#2a2017]">실수·힌트</b> · 틀린 유물을 놓으면 실수 1번, 3번이면 실패예요. 힌트는 한 판에 3번까지</p>` +
        `<p><b class="text-[#2a2017]">하트</b> · 최대 5개. 실패하면 1개가 줄고 10분마다 1개씩 다시 차요. 하트가 없으면 상점에서 사거나 기다려요</p>` +
        `<p><b class="text-[#2a2017]">이어서 하기</b> · 실패해도 골드로 이어서 할 수 있어요(800G → 1,600G → 3,200G…). 이어서 한 판은 ★3을 받을 수 없어요</p>` +
        `<p><b class="text-[#2a2017]">특수판</b> · 5판마다 골드 러시(코인 3배)·타임 어택·안개 판 중 하나. 타임 어택은 초반에 많고 아주 어려운 후반에는 나오지 않아요</p>` +
        `<p><b class="text-[#2a2017]">후반</b> · 서바이벌 하트가 3개 → 2개 → 1개로 줄어요. 레벨 ${MAX_LEVEL}은 모든 규칙이 한꺼번에 나오는 최종 시련</p>`;
      openModal('modal-guide');
    }

    function openRecordsModal() {
      Sound.click();
      const clearedCnt = Object.keys(state.save.clearedLevels).length;
      const restored = (state.save.restoredChapters || []).length;
      const stat = (label, val) => `
        <div class="card px-1 py-2.5">
          <div class="text-[0.625rem] font-bold text-[#94805f]">${label}</div>
          <div class="font-display text-[1.0625rem] text-[#2a2017] tabular-nums mt-0.5">${val}</div>
        </div>`;
      document.getElementById('records-stats-grid').innerHTML =
        stat('최고 레벨', `Lv.${Math.max(1, state.save.highestCleared)}`) +
        stat('복원 조각', `${clearedCnt}`) +
        stat('완전 복원', `${restored}곳`) +
        stat('모은 별', `${state.save.stars.toLocaleString()}`);

      document.getElementById('missions-list').innerHTML = getMissions().map(m => {
        const claimed = state.save.claimedMissions.includes(m.id);
        const ready = m.prog >= m.goal && !claimed;
        const pct = Math.min(100, Math.round(m.prog / m.goal * 100));
        return `
          <div class="card p-3 flex items-center justify-between gap-3 ${ready ? '!border-[#b48a3c]' : ''} ${claimed ? 'opacity-60' : ''}">
            <div class="min-w-0 flex-1">
              <div class="font-display text-[0.875rem] text-[#2a2017]">${m.title}</div>
              <div class="text-[0.6875rem] font-semibold text-[#94805f]">${m.desc}</div>
              <div class="flex items-center gap-2 mt-1.5">
                <div class="progress flex-1"><div style="width:${pct}%"></div></div>
                <span class="text-[0.625rem] font-bold text-[#7a5c3e] tabular-nums">${Math.min(m.prog, m.goal)}/${m.goal}</span>
              </div>
            </div>
            ${claimed
              ? `<span class="chip shrink-0">${ico('check', 'w-3.5 h-3.5')}&nbsp;완료</span>`
              : ready
                ? `<button onclick="claimMission('${m.id}', ${m.reward})" class="btn btn-gold px-3 py-1.5 rounded-[10px] text-[0.75rem] shrink-0">+${m.reward}G</button>`
                : `<span class="text-[0.6875rem] font-bold text-[#94805f] shrink-0 tabular-nums">${m.reward}G</span>`}
          </div>`;
      }).join('');
      openModal('modal-records');
    }

    /* =========================================================================
     * 탐험가 프로필 & 순위표 (이 기기 안에서 여러 사람이 따로 진행)
     * ========================================================================= */
    const PROFILES_KEY = 'shape_matrix_profiles_v1';
    function loadProfiles() {
      let pr = null;
      try { pr = JSON.parse(localStorage.getItem(PROFILES_KEY) || 'null'); } catch (e) { pr = null; }
      if (!pr || !Array.isArray(pr.list) || !pr.list.length) pr = { active: 'p0', list: [{ id: 'p0', name: '탐험가 1' }] };
      if (!pr.list.some(p => p.id === pr.active)) pr.active = pr.list[0].id;
      return pr;
    }
    function saveProfiles(pr) { try { localStorage.setItem(PROFILES_KEY, JSON.stringify(pr)); } catch (e) { /* 무시 */ } }
    function profileKeys(id) {
      return id === 'p0'
        ? { save: 'shape_matrix_world_tour_v1', session: 'shape_matrix_world_tour_session_v2' }
        : { save: `shape_matrix_world_tour_v1_${id}`, session: `shape_matrix_world_tour_session_v2_${id}` };
    }
    function profileStats(id) {
      try {
        const d = JSON.parse(localStorage.getItem(profileKeys(id).save) || 'null');
        const s = (d && d.save) || {};
        return { best: s.highestCleared || 0, stars: s.stars || 0, restored: (s.restoredChapters || []).length };
      } catch (e) { return { best: 0, stars: 0, restored: 0 }; }
    }
    function openRankingModal() {
      Sound.click();
      persistSave();
      const pr = loadProfiles();
      const rows = pr.list.map(p => ({ ...p, ...profileStats(p.id) }))
        .sort((a, b) => b.best - a.best || b.stars - a.stars || a.name.localeCompare(b.name));
      const medal = i => i === 0 ? '#e9a93a' : i === 1 ? '#9fb3c2' : i === 2 ? '#c98a5a' : null;
      document.getElementById('ranking-list').innerHTML = rows.map((r, i) => {
        const me = r.id === pr.active, m = medal(i);
        return `
          <div class="card p-3 flex items-center gap-3 ${me ? '!border-[#3c9a4e] ring-2 ring-[#3c9a4e]/40' : ''}">
            <div class="w-9 h-9 rounded-full shrink-0 flex items-center justify-center font-display text-[1rem] ${m ? 'text-white' : 'text-[#3a4a3f] bg-[#e6f0da]'}" ${m ? `style="background:${m}"` : ''}>${i + 1}</div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5">
                <span class="font-display text-[0.9375rem] truncate">${escapeHtml(r.name)}</span>
                ${me ? '<span class="chip !py-0">나</span>' : ''}
              </div>
              <div class="text-[0.6875rem] font-semibold text-[#7f907c] tabular-nums">별 ${r.stars.toLocaleString()} · 완전 복원 ${r.restored}곳</div>
            </div>
            <div class="text-right shrink-0">
              <div class="text-[0.625rem] font-bold text-[#7f907c]">최고 레벨</div>
              <div class="font-display text-[1.125rem] tabular-nums">${r.best.toLocaleString()}</div>
            </div>
            ${me ? '' : `<button onclick="switchProfile('${r.id}')" class="btn btn-line px-2.5 py-1.5 rounded-[10px] text-[0.6875rem] shrink-0">전환</button>`}
          </div>`;
      }).join('');
      openModal('modal-ranking');
    }
    function escapeHtml(t) { return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
    function addProfile() {
      const inp = document.getElementById('input-new-player');
      const name = inp.value.trim().slice(0, 12);
      if (!name) { showToast('이름을 입력해 주세요.', 'warn'); return; }
      const pr = loadProfiles();
      if (pr.list.some(p => p.name === name)) { showToast('같은 이름이 이미 있어요.', 'warn'); return; }
      const id = 'p' + Date.now().toString(36);
      pr.list.push({ id, name });
      saveProfiles(pr);
      inp.value = '';
      showToast(`${name} 탐험가를 추가했어요.`, 'success');
      openRankingModal();
    }
    function switchProfile(id) {
      persistSave();
      saveSession();
      const pr = loadProfiles();
      pr.active = id;
      saveProfiles(pr);
      location.reload();
    }
