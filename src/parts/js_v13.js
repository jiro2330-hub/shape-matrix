    /* =========================================================================
     * v13: 관문(서브 퍼즐) · 도굴단과의 대결 · 놀이 탭의 네 게임
     *   - 합계 퍼즐을 4판 풀 때마다 관문 1개. 두 게임 가운데 하나를 고르고, 건너뛸 수 있음. 하트를 쓰지 않음.
     *   - 장소를 다 풀면 도굴단과 대결. 관문에서 모은 별 1개마다 도굴단이 4%씩 늦게 출발.
     *   - 저장: save.sub = { st:{장소:별}, duel:{장소:1}, best:{게임+단계:별}, up:{드릴 강화}, seen:{}, turn, fail }
     *           save.pend.s = [장소, 게임, 게임] (관문) / save.pend.u = [장소, 게임, 게임] (대결)
     * ========================================================================= */
    var SUBS = {
      stone: { name: '유적 돌 쌓기', desc: '돌을 놓아 한 줄을 채우면 유물이 나와요', T: [110, 150, 200], y: -100 },
      land: { name: '지도 밝히기', desc: '선을 그어 잿빛 그림에 색을 되돌려요', T: [85, 95, 110], y: -170 },
      wall: { name: '유적 벽 깨기', desc: '공을 쏘아 벽 속 유물을 꺼내요', T: [110, 150, 170], y: -60 },
      drill: { name: '땅속 파기', desc: '바위를 피하며 깊이 파 내려가요', T: [24, 42, 62], y: -90 }
    };
    var SUB_PAIRS = [['stone', 'land'], ['wall', 'drill'], ['land', 'wall'], ['stone', 'drill'], ['land', 'drill'], ['stone', 'wall']];
    var SUB_GOLD = [0, 60, 100, 150];
    function subSave() {
      const s = state.save.sub || (state.save.sub = {});
      ['st', 'duel', 'best', 'seen'].forEach(k => { if (!s[k]) s[k] = {}; });
      if (!s.up) s.up = { pw: 0, en: 0, mg: 0 };
      return s;
    }
    function gatePoints(len) {   // 장소 안에서 관문이 나오는 자리 (마지막 판 바로 앞은 비움)
      if (len <= 5) return [3];
      const a = [];
      for (let k = 4; k <= len - 2; k += 4) a.push(k);
      return a;
    }
    function gateCount(e) { const d = chapterProgress(e); return gatePoints(eraLen(e)).filter(p => p <= d).length; }
    function subStage(e) { return e <= 8 ? 0 : e <= 40 ? 1 : 2; }
    function nextPair() { const s = subSave(), p = SUB_PAIRS[(s.turn || 0) % SUB_PAIRS.length]; s.turn = (s.turn || 0) + 1; return p; }
    function duelHead(e) { return Math.min(0.4, 0.04 * (subSave().st[e] || 0)); }

    var SubPlay = (function () {
      const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
      let run = null, raf = 0, last = 0, ps = [], relics = null, pid = null, ctx = null;
      const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

      /* ---- 유물 그림 (SVG → 캔버스) ---- */
      function loadRelics() {
        if (relics) return relics;
        const out = {};
        relics = Promise.all(SubGames.relics.map(k => new Promise(done => {
          const c = SubGames.SHAPES[k].c, h = (Math.max(...c.map(x => x[0])) + 1) * 60, w = (Math.max(...c.map(x => x[1])) + 1) * 60, im = new Image();
          const v = document.createElement('canvas'); v.width = w; v.height = h; out[k] = v;
          im.onload = () => { v.getContext('2d').drawImage(im, 0, 0, w, h); done(); };
          im.onerror = () => { console.error('유물 그림을 못 읽음: ' + k); done(); };
          im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(SubGames.relicSVG(k, 0).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `));
        }))).then(() => out);
        return relics;
      }
      function loadPic(e) {
        const m = getEraMeta(eraStart(e));
        const src = posterOf(m) || 'assets/wonders2/gobekli_poster.webp';
        return new Promise(done => { const im = new Image(); im.onload = () => done(im); im.onerror = () => done(null); im.src = src; });
      }

      /* ---- 소리 (설정의 소리 끄기를 따름) ---- */
      let ac = null, nb = null, lt = 0;
      function audio() {
        if (!Sound.isEnabled() || document.hidden) return null;
        try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return null; }
        return ac;
      }
      function tone(f, t, d, v, ty) {
        const a = audio(); if (!a) return;
        const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + t;
        o.type = ty || 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(v, s + 0.008); g.gain.exponentialRampToValueAtTime(0.001, s + d);
        o.connect(g).connect(a.destination); o.start(s); o.stop(s + d + 0.02);
      }
      function noise(d, f, v) {
        const a = audio(); if (!a) return;
        if (!nb) { nb = a.createBuffer(1, a.sampleRate / 2, a.sampleRate); const x = nb.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
        const s = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain();
        s.buffer = nb; q.type = 'bandpass'; q.frequency.value = f;
        g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + d);
        s.connect(q).connect(g).connect(a.destination); s.start(); s.stop(a.currentTime + d);
      }
      const SC = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568], arp = (a, g, v) => a.forEach((f, i) => tone(f, i * g, 0.3, v));
      const SFX = {
        hit: () => arp([659, 880], 0.05, 0.1), line: k => { noise(0.2, 700, 0.4); const b = SC[Math.min(8, k || 0)]; arp([b, b * 1.25, b * 1.5], 0.05, 0.11); },
        big: () => { noise(0.35, 380, 0.6); arp([523, 784, 1047, 1568], 0.05, 0.12); }, relic: () => arp([784, 988, 1319, 1760], 0.06, 0.11),
        bad: () => { noise(0.3, 200, 0.7); tone(120, 0, 0.35, 0.16, 'sawtooth'); }, put: () => { noise(0.07, 520, 0.5); tone(180, 0, 0.09, 0.13, 'sine'); },
        pick: () => tone(520, 0, 0.06, 0.06, 'sine'), brk: () => noise(0.12, 900, 0.3), coin: k => tone(SC[Math.min(8, k || 0)], 0, 0.12, 0.05, 'square'), win: () => arp([523, 659, 784, 1047, 1319], 0.09, 0.12)
      };
      const stopSound = () => { if (ac && ac.state === 'running') ac.suspend(); };
      document.addEventListener('visibilitychange', () => { if (document.hidden) stopSound(); });
      window.addEventListener('pagehide', stopSound);

      /* ---- 게임에 건네는 도구 상자 (판마다 새로) ---- */
      function toolbox(live) {
        const A = {
          W: 0, H: 0, rel: {}, relK: SubGames.relics, img: null, alive: true,
          sfx: (k, a) => { if (live && SFX[k]) SFX[k](a); },
          tick: () => { const n = performance.now(); if (live && n - lt > 38) { lt = n; tone(300 + Math.random() * 120, 0, 0.04, 0.03, 'square'); } },
          boom: (x, y, col, n, v) => {
            if (!live) return;
            for (let i = 0; i < n && ps.length < 340; i++) { const a = Math.random() * 6.283, s = (0.3 + Math.random()) * v * 60; ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, l: 1, r: 2 + Math.random() * 3.5, c: col[i % col.length] }); }
          },
          shake: () => { if (!live || reduce()) return; const e = $('sub-cv'); e.classList.remove('sub-shake'); void e.offsetWidth; e.classList.add('sub-shake'); },
          pop: (t, x, y) => {
            if (!live) return;
            const e = document.createElement('div'); e.className = 'sub-pop'; e.textContent = t; $('sub-area').append(e);
            const w = e.offsetWidth / 2 + 10; e.style.left = clamp(x, w, A.W - w) + 'px'; e.style.top = clamp(y, 50, A.H - 50) + 'px';
            setTimeout(() => e.remove(), 1000);
          },
          say: (t, ms) => { if (!live) return; const e = $('sub-say'); e.textContent = t; e.classList.add('on'); clearTimeout(A.st); A.st = setTimeout(() => e.classList.remove('on'), ms || 1800); },
          choose: (t, o, done) => {
            run.paused = true;
            sheet(`<h2>${t}</h2>` + o.map((x, i) => `<button class="sub-opt" data-a="${i}"><b>${x[0]}</b><span>${x[1]}</span></button>`).join(''),
              Object.fromEntries(o.map((x, i) => [i, () => { shut(); x[2](); done(); run.paused = false; SFX.hit(); }])));
          },
          end: (win, st, msg) => { if (A.alive) finish(win, st, msg); }
        };
        return A;
      }

      /* ---- 아래에서 올라오는 창 ---- */
      function sheet(html, on) {
        $('sub-sheet').innerHTML = html; $('sub-dim').classList.remove('hidden'); $('sub-sheet').scrollTop = 0;
        Object.entries(on || {}).forEach(([k, f]) => { const e = $('sub-sheet').querySelector(`[data-a="${k}"]`); if (e) e.onclick = f; });
      }
      function shut() { $('sub-dim').classList.add('hidden'); }
      const stars = n => `<div class="sub-stars" aria-label="별 ${n}개">${[1, 2, 3].map(k => `<svg viewBox="0 0 24 24" class="${k <= n ? 'on' : ''}"><path d="M12 2l3 6.600 7 .900-5.200 4.900 1.400 7.100L12 18l-6.200 3.500 1.400-7.100L2 9.500l7-.900z"/></svg>`).join('')}</div>`;
      const cards = keys => keys.map(k => `<button class="sub-card" data-a="${k}"><canvas data-sub="${k}"></canvas><span><b>${SUBS[k].name}</b><span>${SUBS[k].desc}</span></span></button>`).join('');

      /* ---- 미리 보기 그림 ---- */
      function previews(root, e) {
        Promise.all([loadRelics(), loadPic(e)]).then(([rel, img]) => root.querySelectorAll('canvas[data-sub]').forEach(v => {
          const w = v.clientWidth, h = v.clientHeight, k = v.dataset.sub;
          if (!w || !h) return;
          v.width = w * 2; v.height = h * 2;
          const c = v.getContext('2d'), A = toolbox(false), z = w / 390 * (w < 200 ? 1.35 : 1);
          A.W = 390; A.H = 620; A.rel = rel; A.img = img;
          const g = SubGames[k](A, 0, { up: { pw: 0, en: 0, mg: 0 }, gold: 0 });
          if (k === 'drill') for (let i = 0; i < 70; i++) g.step(0.03);
          c.scale(2 * z, 2 * z); c.translate(0, SUBS[k].y); g.draw(c);
          if (k === 'land' && img) { c.save(); c.beginPath(); c.rect(0, 0, 150, 620); c.clip(); c.drawImage(img, 0, 4, 390, 486); c.restore(); c.fillStyle = '#ffe9a8'; c.fillRect(149, 0, 3, 620); }
        }));
      }

      /* ---- 열기 / 시작 / 끝 ---- */
      function open(o) {   // o = { mode:'gate'|'duel'|'free', e, keys, stage, done }
        close(true);
        run = Object.assign({ paused: true, G: null }, o);
        run.stage = o.stage === undefined ? subStage(o.e) : o.stage;
        openModal('modal-sub');
        $('sub-title').textContent = o.mode === 'free' ? SUBS[o.keys[0]].name : getEraMeta(eraStart(o.e)).baseName;
        $('sub-st').textContent = ''; $('sub-lives').innerHTML = ''; $('sub-rival').classList.add('hidden'); $('sub-bar').style.width = '0';
        const m = getEraMeta(eraStart(o.e)), bg = $('sub-bg'), src = posterOf(m);
        bg.classList.toggle('hidden', !src); if (src) bg.src = src;
        $('sub-cv').classList.add('hidden');
        if (o.mode === 'gate') intro(`<h2>관문이 나타났어요</h2><p>둘 중 하나를 골라요. 깨면 골드와 별을 받고, 별은 마지막 대결에서 힘이 돼요.</p>`, '건너뛰기');
        else if (o.mode === 'duel') {
          const n = subSave().st[o.e] || 0;
          intro(`<h2>도굴단과 마지막 대결</h2><p>도굴단보다 먼저 유물을 찾아요. ${n ? `모은 별 ${n}개 덕분에 도굴단이 그만큼 늦게 출발해요.` : '많이 한꺼번에 해내면 도굴단이 뒤로 밀려나요.'}</p>`, '대결하지 않고 떠나기');
        } else if (o.mode === 'site') play(o.keys[0]);
        else pickStage();
      }
      function intro(html, skip) {
        const on = { skip: leave };
        run.keys.forEach(k => { on[k] = () => play(k); });
        sheet(html + `<div class="sub-cards">${cards(run.keys)}</div><button class="sub-btn line" data-a="skip">${skip}</button>`, on);
        previews($('sub-sheet'), run.e);
      }
      function pickStage() {
        const k = run.keys[0], b = subSave().best;
        sheet(`<h2>${SUBS[k].name}</h2><p>${SUBS[k].desc}. 하트를 쓰지 않아요.</p>${k === 'drill' ? upgrades() : ''}<div class="sub-stages">${[0, 1, 2].map(i => `<button data-a="s${i}"><b>${i + 1}단계</b><span>${b[k + i] ? '별 ' + b[k + i] : '아직'}</span></button>`).join('')}</div><button class="sub-btn line" data-a="x">닫기</button>`,
          { s0: () => go(0), s1: () => go(1), s2: () => go(2), x: leave });
        bindUpgrades(pickStage);
        function go(i) { run.stage = i; play(k); }
      }
      function play(k) {
        const r = run; if (!r) return;
        shut(); r.key = k; r.paused = true; ps = [];
        document.querySelectorAll('.sub-pop').forEach(e => e.remove());
        Promise.all([r.rel || loadRelics(), r.img || loadPic(r.e)]).then(([rel, img]) => {
          if (run !== r) return;
          if (r.A) r.A.alive = false;
          const A = r.A = toolbox(true), s = subSave();
          $('sub-cv').classList.remove('hidden');
          fit(A); A.rel = rel; A.img = img; if (r.rel) A.relK = Object.keys(rel);
          r.S = { up: s.up, gold: 0, earn: r.mode !== 'free' };
          r.G = SubGames[k](A, r.stage, r.S);
          r.rv = r.mode === 'duel' ? -duelHead(r.e) : null; r.pg = 0; r.paused = false; r.over = false;
          $('sub-rival').classList.toggle('hidden', r.mode !== 'duel');
          $('sub-title').textContent = r.name || SUBS[k].name;
          $('sub-say').style.top = k === 'wall' ? '62%' : '12px';
          A.say(r.G.hint, s.seen[k] ? 2600 : 5200); s.seen[k] = 1;
          hud(); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
        });
      }
      function finish(win, st, msg) {
        const r = run, s = subSave(); if (!r || r.over) return;
        r.over = true; r.paused = true;
        if (r.mode === 'site' && win) { const f = r.win; SFX.win(); close(true); closeModal('modal-sub'); f(st); return; }
        const k = r.key;
        let extra = '', gold = r.S.gold || 0;
        if (win) SFX.win();
        if (r.mode === 'free') { if (win) s.best[k + r.stage] = Math.max(s.best[k + r.stage] || 0, st); }
        else if (win) {
          const g = r.mode === 'duel' ? 300 : SUB_GOLD[st], ups = gainXp(r.mode === 'duel' ? 20 : 4 * st);
          gold += g;
          s.best[k + r.stage] = Math.max(s.best[k + r.stage] || 0, st);
          if (r.mode === 'gate') { s.st[r.e] = (s.st[r.e] || 0) + st; extra = `별 ${st}개 · 골드 ${gold}G · 경험치 ${4 * st}`; }
          else { s.duel[r.e] = 1; extra = `골드 ${gold}G · 경험치 20`; }
          extra += ups.map(u => ` · 탐험가 레벨 ${u[0]}`).join('');
          s.fail = 0; r.won = true;
          const p = state.save.pend; if (p) delete p[r.mode === 'gate' ? 's' : 'u'];   // 받은 보상을 다시 받지 못하게 바로 지움
        } else s.fail = (s.fail || 0) + 1;
        if (r.mode !== 'free' && r.mode !== 'site') state.save.coins += gold;
        persistSave(); updateHud();
        const easy = !win && r.mode !== 'free' && r.stage > 0 && s.fail >= 2;
        const title = win ? (r.mode === 'duel' ? '도굴단보다 먼저 찾았어요' : '성공했어요') : r.stolen ? '도굴단이 먼저 찾았어요' : '아쉽게 끝났어요';
        const btns = win
          ? (r.mode === 'free' ? `${r.stage < 2 ? '<button class="sub-btn" data-a="n">다음 단계</button>' : ''}<button class="sub-btn ${r.stage < 2 ? 'line' : ''}" data-a="r">한 번 더</button><button class="sub-btn line" data-a="x">닫기</button>` : `<button class="sub-btn" data-a="x">${r.mode === 'duel' ? '다음 목적지로 떠나기' : '계속하기'}</button>`)
          : `<button class="sub-btn" data-a="r">바로 다시 하기</button>${easy ? '<button class="sub-btn line" data-a="z">한 단계 쉽게 하기</button>' : ''}${r.mode !== 'free' && r.mode !== 'site' ? '<button class="sub-btn line" data-a="o">다른 게임 고르기</button>' : ''}<button class="sub-btn line" data-a="x">${r.mode === 'site' ? r.exit : r.mode === 'free' ? '닫기' : r.mode === 'duel' ? '대결을 그만두고 떠나기' : '건너뛰기'}</button>`;
        const draw = () => {
          sheet(`${win ? stars(st) : ''}<h2>${title}</h2><p>${msg}</p>${extra ? `<p class="sub-got">${extra}</p>` : ''}${k === 'drill' ? upgrades() : ''}<div class="sub-gap"></div>${btns}`,
            { n: () => { r.stage++; play(k); }, r: () => play(k), z: () => { r.stage--; s.fail = 0; play(k); }, o: () => { shut(); open(Object.assign({}, r, { A: null, G: null })); }, x: leave });
          bindUpgrades(draw);
        };
        draw();
      }
      function leave() {
        const r = run; if (!r) return;
        if (r.mode !== 'free' && r.mode !== 'site' && state.save.pend) { delete state.save.pend[r.mode === 'gate' ? 's' : 'u']; persistSave(); }
        close();
        if (r.done) r.done();
        else if (state.screen === 'lobby') { renderLobby(); renderTab(); }
      }
      function close(quiet) {
        cancelAnimationFrame(raf);
        if (run && run.A) { run.A.alive = false; clearTimeout(run.A.st); }
        run = null; pid = null; ps = []; $('sub-say').classList.remove('on'); shut();
        if (!quiet) { stopSound(); closeModal('modal-sub'); }
      }
      function askQuit() {
        const r = run; if (!r) return;
        if (!r.G || r.over || r.paused) { if (r.over || !$('sub-dim').classList.contains('hidden')) { if (r.mode === 'free') leave(); else later(); } return; }
        r.paused = true;
        sheet(`<h2>그만할까요?</h2><p>${r.mode === 'free' ? '지금 판은 저장되지 않아요.' : '지금 판은 저장되지 않아요. 홈에서 다시 할 수 있어요.'}</p><div class="sub-gap"></div><button class="sub-btn" data-a="s">계속하기</button><button class="sub-btn line" data-a="q">나가기</button>`,
          { s: () => { shut(); r.paused = false; }, q: r.mode === 'free' ? leave : later });
      }
      function later() {   // 관문·대결을 남겨 두고 홈으로
        const won = run && run.won;
        if (won) { leave(); return; }
        const q = run && run.quit; close(); if (q) q(); else showScreen('lobby');
      }

      /* ---- 드릴 강화 (골드로) ---- */
      function upgrades() {
        const s = subSave();
        return `<p class="sub-lab">드릴 강화 · 가진 골드 ${state.save.coins.toLocaleString()}G</p><div class="sub-ups">${SubGames.UPG.map(u => {
          const l = s.up[u[0]], c = SubGames.UPC(l);
          return `<button data-up="${u[0]}" ${l >= 5 || state.save.coins < c ? 'disabled' : ''}><b>${u[1]}</b><span>${l >= 5 ? '최고 단계' : `${l}단계 · ${c.toLocaleString()}G`}</span></button>`;
        }).join('')}</div>`;
      }
      function bindUpgrades(again) {
        $('sub-sheet').querySelectorAll('[data-up]').forEach(b => {
          b.onclick = () => {
            const s = subSave(), k = b.dataset.up, c = SubGames.UPC(s.up[k]);
            if (s.up[k] >= 5 || state.save.coins < c) return;
            state.save.coins -= c; s.up[k]++; persistSave(); updateHud(); SFX.relic(); again();
          };
        });
      }

      /* ---- 화면 ---- */
      function fit(A) {
        const a = $('sub-area'), v = $('sub-cv'), d = Math.min(2, window.devicePixelRatio || 1);
        A.W = a.clientWidth; A.H = a.clientHeight; v.width = A.W * d; v.height = A.H * d;
        ctx = v.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
      }
      let shown = '';
      function hud() {
        const r = run, G = r.G, t = G.st(), l = G.lives(), e = $('sub-lives');
        if (t !== shown) { shown = t; $('sub-st').textContent = t; }
        $('sub-bar').style.width = clamp(G.prog(), 0, 1) * 100 + '%';
        if (e.dataset.l !== String(l)) { e.dataset.l = l; e.setAttribute('aria-label', l < 0 ? '' : `남은 기회 ${l}번`); e.innerHTML = l < 0 ? '' : [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < l ? 'on' : ''}"><path d="M12 21C4 15 2 11 2 7.500A5.500 5.500 0 0 1 12 5a5.500 5.500 0 0 1 10 2.500C22 11 20 15 12 21z"/></svg>`).join(''); }
        if (r.rv !== null) { $('sub-rival-bar').style.width = clamp(r.rv, 0, 1) * 100 + '%'; $('sub-rival-t').textContent = r.rv < 0 ? '도굴단 출발 전' : `도굴단 ${Math.floor(clamp(r.rv, 0, 1) * 100)}%`; $('sub-rival').classList.toggle('hot', r.rv > 0.75); }
      }
      function advance(dt) {
        const r = run, G = r.G;
        if (!r.paused) {
          G.step(dt);
          if (run !== r) return;
          const p = clamp(G.prog(), 0, 1);
          if (r.rv !== null && !G.done() && !r.over) {
            r.rv += dt / SUBS[r.key].T[r.stage];
            if (p > r.pg) {
              const d = p - r.pg; r.rv = Math.max(-0.4, r.rv - d * 0.2);
              if (d >= 0.12 && r.key !== 'drill') { r.rv = Math.max(-0.4, r.rv - 0.05); r.A.say('도굴단이 뒤로 밀려났어요'); }
            }
            if (r.rv >= 1) { r.stolen = true; SFX.bad(); finish(false, 0, p > 0.8 ? '조금만 더 빨랐으면 이겼어요' : `${Math.round(p * 100)}%까지 따라잡았어요`); r.stolen = false; }
          }
          r.pg = Math.max(r.pg, p);
        }
        ps = ps.filter(q => (q.l -= dt * 2) > 0);
        ps.forEach(q => { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 520 * dt; });
      }
      function loop(n) {
        const r = run; if (!r || !r.G) return;
        const dt = Math.min(0.034, (n - last) / 1000); last = n;
        advance(dt);
        if (run !== r) return;
        r.G.draw(ctx);
        ps.forEach(q => { ctx.globalAlpha = Math.min(1, q.l * 1.5); ctx.fillStyle = q.c; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * q.l + 0.4, 0, 7); ctx.fill(); });
        ctx.globalAlpha = 1; hud();
        raf = requestAnimationFrame(loop);
      }
      window.addEventListener('DOMContentLoaded', () => {
        const v = $('sub-cv'), pos = e => { const b = $('sub-area').getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
        const ok = () => run && run.G && !run.paused && !run.over;
        v.addEventListener('pointerdown', e => { if (!ok() || pid !== null) return; audio(); pid = e.pointerId; try { v.setPointerCapture(pid); } catch (x) {} run.G.down(...pos(e)); });
        v.addEventListener('pointermove', e => { if (e.pointerId === pid && run && run.G) run.G.move(...pos(e)); });
        ['pointerup', 'pointercancel'].forEach(t => v.addEventListener(t, e => { if (e.pointerId === pid) { pid = null; if (run && run.G) run.G.up(); } }));
        v.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
        $('btn-sub-close').addEventListener('click', askQuit);
      });
      return { open, previews, run: () => run, advance, loadRelics };
    })();

    function openGate(done) { const p = state.save.pend.s; SubPlay.open({ mode: 'gate', e: p[0], keys: [p[1], p[2]], done }); }
    function openDuel(done) { const p = state.save.pend.u; SubPlay.open({ mode: 'duel', e: p[0], keys: [p[1], p[2]], done }); }
    function renderSubGrid() {
      const e = visitedEras().filter(x => getEraMeta(eraStart(x)).full).pop() || 1, box = document.getElementById('sub-grid'), s = subSave();
      box.innerHTML = Object.keys(SUBS).map(k => `<button class="sub-tile" data-k="${k}"><canvas data-sub="${k}"></canvas><b>${SUBS[k].name}</b></button>`).join('');
      box.querySelectorAll('button').forEach(b => { b.onclick = () => { Sound.click(); SubPlay.open({ mode: 'free', e, keys: [b.dataset.k], stage: 0 }); }; });
      const n = Object.keys(s.duel).length;
      document.getElementById('sub-duels').textContent = n ? `도굴단을 이긴 곳 ${n}곳` : '';
      SubPlay.previews(box, e);
    }

    (function () {
      const _rp = renderPlayTab;
      renderPlayTab = function () { _rp.apply(this, arguments); renderSubGrid(); };
      const _hv = handleVictory;
      handleVictory = function () {
        const camp = state.mode === 'campaign', e = getEraMeta(state.selectedLevel).era, c0 = camp ? gateCount(e) : 0;
        _hv.apply(this, arguments);
        if (!camp) return;
        const p = state.save.pend || (state.save.pend = {}), btn = document.getElementById('btn-vic-next');
        state.gateFresh = gateCount(e) > c0;
        if (state.gateFresh) { p.s = [e, ...nextPair()]; btn.textContent = '관문으로 가기'; }
        if (!V16 && p.j && p.j[0] === e && chapterDone(e) && !subSave().duel[e]) { p.u = [e, ...nextPair()]; btn.textContent = '도굴단과 대결하기'; }
        persistSave();
      };
      const _otn = openTipNow;
      openTipNow = function () { if (!document.getElementById('modal-sub').classList.contains('hidden')) { setTimeout(openTipNow, 1200); return; } return _otn.apply(this, arguments); };
    })();
