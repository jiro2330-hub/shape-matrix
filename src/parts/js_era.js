    /* ---------- v6: 장소별 레벨 수 (앞쪽은 짧게, 뒤로 갈수록 길게 · 합계 MAX_LEVEL) ---------- */
    var _oldEraTable = null;
    function eraTable() { return V16 ? PLAN : oldEraTable(); }
    // v15까지의 10,000판 구성 (예전 기록을 옮길 때와 검사에서만 씀)
    function oldEraTable() {
      if (_oldEraTable) return _oldEraTable;
      const head = [5, 5, 8, 8, 10, 10, 12, 12, 15, 15];
      const total = 10000, n = CHAPTERS.length - head.length;
      const rest = total - head.reduce((x, y) => x + y, 0);
      const lo = 25, hi = 2 * rest / n - lo;
      const len = head.slice();
      for (let i = 0; i < n; i++) len.push(Math.round(lo + (hi - lo) * i / (n - 1)));
      len[len.length - 1] += total - len.reduce((x, y) => x + y, 0);
      const start = [0];
      let acc = 1;
      len.forEach(l => { start.push(acc); acc += l; });
      _oldEraTable = { len: [0, ...len], start };
      return _oldEraTable;
    }
    function eraLen(e) { return eraTable().len[Math.max(1, Math.min(CHAPTERS.length, e))]; }
    function eraStart(e) { return eraTable().start[Math.max(1, Math.min(CHAPTERS.length, e))]; }
    function eraOfLevel(level) {
      const st = eraTable().start;
      let lo = 1, hi = CHAPTERS.length;
      const lv = Math.max(1, Math.min(MAX_LEVEL, level));
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (st[mid] <= lv) lo = mid; else hi = mid - 1; }
      return lo;
    }
    function getEraMeta(level) {
      const eraNum = eraOfLevel(level);
      const ch = CHAPTERS[routeIdx(eraNum)];
      const len = eraLen(eraNum), start = eraStart(eraNum);
      return {
        ...ch,
        era: eraNum,
        chapter: eraNum,
        lap: 1,
        len,
        start,
        end: start + len - 1,
        baseName: ch.name,
        name: ch.name,
        hero: ch.art ? `assets/wonders2/${ch.key}_hero.webp` : null,
        full: ch.art ? `assets/wonders2/${ch.key}.webp` : null,
        desc: ch.desc || storyLead(ch.key) || '이 장소의 기록은 그림과 함께 채워질 예정이에요.'
      };
    }

    const _ruleSummaryCache = {};
    function chapterRuleSummary(eraNum) {
      if (_ruleSummaryCache[eraNum]) return _ruleSummaryCache[eraNum];
      const s = eraStart(eraNum), len = eraLen(eraNum);
      const seen = new Set(), sizes = new Set(), shapes = new Set();
      for (let i = 0; i < len; i++) {
        const cfg = getLevelConfig(s + i);
        sizes.add(cfg.size);
        cfg.shapes.forEach(x => shapes.add(x));
        Object.keys(RULE_NAMES).forEach(k => { if (cfg.rules[k]) seen.add(k); });
      }
      const out = {
        sizes: [...sizes].sort(),
        shapes: ALL_SHAPE_IDS.filter(x => shapes.has(x)),
        rules: Object.keys(RULE_NAMES).filter(k => seen.has(k)).map(k => RULE_NAMES[k])
      };
      _ruleSummaryCache[eraNum] = out;
      return out;
    }
    function chapterIntro(eraNum) {
      const v2era = Math.floor((eraStart(eraNum) - 1) / 50) + 1;
      if (v2era <= 8) return CHAPTER_INTRO[v2era - 1];
      return '복합 · ' + chapterRuleSummary(eraNum).rules.slice(0, 4).join(' · ');
    }
    function chapterProgress(eraNum) {
      const s = eraStart(eraNum), len = eraLen(eraNum);
      let n = 0;
      for (let i = 0; i < len; i++) if (state.save.clearedLevels[s + i]) n++;
      return n;
    }
    function chapterDone(eraNum) { return chapterProgress(eraNum) >= eraLen(eraNum); }
    function chapterResumeLevel(eraNum) {
      const s = eraStart(eraNum), len = eraLen(eraNum);
      for (let i = 0; i < len; i++) if (!state.save.clearedLevels[s + i]) return s + i;
      return s;
    }

    /* 50조각 복원 모자이크: 장소의 판 수와 관계없이 깬 비율만큼 조각이 드러남 */
    const _tileOrderCache = {};
    function tileOrder(eraNum) {
      if (!_tileOrderCache[eraNum]) {
        _tileOrderCache[eraNum] = shuffleArr([...Array(50).keys()], mulberry32(hashSeed(`MOSAIC_${eraNum}`)));
      }
      return _tileOrderCache[eraNum];
    }
    const tilesFor = (cnt, len) => cnt >= len ? 50 : Math.floor(cnt * 50 / len);
    function renderMosaic(ids, era, opts = {}) {
      const hero = document.getElementById(ids.hero);
      const sketch = document.getElementById(ids.sketch);
      const tiles = document.getElementById(ids.tiles);
      hero.classList.toggle('noart', !era.hero);
      hero.style.setProperty('--hero-img', era.hero ? `url('${era.hero}')` : 'none');
      if (sketch && era.hero && sketch.getAttribute('src') !== era.hero) sketch.setAttribute('src', era.hero);
      const order = tileOrder(era.era);
      const count = chapterProgress(era.era);
      const on = tilesFor(count, era.len);
      const freshFrom = opts.fresh ? tilesFor(count - 1, era.len) : on;
      const cls = new Array(50).fill('');
      for (let i = 0; i < 50; i++) {
        let c = i < on ? 'on' : '';
        if (i >= freshFrom && i < on) c = 'on fresh';
        else if (opts.cur && i === on && count < era.len) c = 'cur';
        cls[order[i]] = c;
      }
      tiles.innerHTML = cls.map((c, t) => {
        const col = t % 10, row = Math.floor(t / 10);
        return `<i class="${c}" style="background-position:${(col / 9 * 100).toFixed(3)}% ${(row / 4 * 100).toFixed(3)}%"></i>`;
      }).join('');
      hero.classList.toggle('done', count >= era.len);
      return count;
    }

    function setAppBg(src) {
      const el = document.getElementById('app-bg');
      if (el) el.style.backgroundImage = src ? `url('${src}')` : 'none';
    }
    function setGameBackdrop(bg) {
      const el = document.getElementById('game-backdrop');
      setAppBg(typeof bg === 'string' && bg.startsWith('assets/') ? bg : null);
      const isImg = typeof bg === 'string' && bg.startsWith('assets/');
      el.style.backgroundImage = isImg ? `url('${bg}')` : '';
      el.classList.toggle('hidden', !isImg);
      el.dataset.bg = isImg ? bg : '';
    }

    function dailyLandmark(dateStr) {
      const withArt = CHAPTERS.map((c, i) => c.art ? i : -1).filter(i => i >= 0);
      const pool = withArt.length ? withArt : CHAPTERS.map((_, i) => i);
      return getEraMeta(eraStart(pool[hashSeed(`DAILY_LANDMARK_${dateStr}`) % pool.length] + 1));
    }

