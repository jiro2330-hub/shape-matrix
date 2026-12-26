    const CURVE_MAX = 10000, MAX_LEVEL = V16 ? PLAN.total : CURVE_MAX;
    // 난이도 진행도 0~1 (레벨 401부터 10000까지 서서히 상승)
    function levelTension(level) {
      return Math.max(0, Math.min(1, (level - 401) / (CURVE_MAX - 401)));
    }

    function getLevelConfig(level) {
      const eraMeta = getEraMeta(level);
      const era = Math.floor((level - 1) / 50) + 1;   // 난이도 단계(50레벨 단위) — 장소 구분과 별개
      const inEra = ((level - 1) % 50) + 1;
      const isBoss = level % 10 === 0;

      let size = 4;
      let shapes = ['C', 'T', 'S'];
      const rules = {
        noTouch: false, latin: false, inequalities: false, diagonals: false,
        cages: false, blindParity: false, links: false, survival: false, fog: false
      };
      let initialGivens = 3;
      const extra = {};   // 단서 개수·하트 수 등 세부 조절

      if (era <= 8) {
        // ---- 챕터 1~8: 규칙을 하나씩 배우는 구간 ----
        if (era === 1) {
          // v11: 1~50은 5~7판마다 새 규칙 하나. 처음 나오는 판에는 그 규칙만 나옴
          size = level <= 17 ? 3 : 4;
          const intro = [[7, 'inequalities'], [14, 'noTouch'], [21, 'cages'], [27, 'diagonals'], [34, 'links'], [41, 'newRelic'], [46, 'blindParity']];
          const known = intro.filter(x => level >= x[0]);
          if (level >= 41) shapes = ['C', 'T', 'S', 'P'];
          if (known.length) {
            const [from, newest] = known[known.length - 1], off = level - from;
            const older = known.slice(0, -1).map(x => x[1]).filter(k => k !== 'newRelic');
            const pick = i => { if (older.length) rules[older[(level + i) % older.length]] = true; };
            if (newest === 'newRelic') { pick(0); if (off > 0) pick(1); }
            else {
              if (off % 3 !== 2 || !older.length) rules[newest] = true;
              if (off > 0) pick(0);
              if (off % 3 === 2) pick(1);
            }
          }
          initialGivens = size === 3 ? (isBoss ? 1 : 2) : (isBoss ? 3 : 4);
        } else if (era === 2) {
          shapes = ['C', 'T', 'S', 'P']; rules.inequalities = true;
          if (inEra % 3 === 0 || isBoss) rules.latin = true; else if (inEra % 2 === 0) rules.noTouch = true;
          initialGivens = isBoss ? 1 : 2;
        } else if (era === 3) {
          shapes = ['C', 'T', 'S', 'P']; rules.cages = true;
          rules.diagonals = (inEra % 2 === 1 || isBoss);
          if (inEra % 4 === 0 || isBoss) rules.inequalities = true;
          if (inEra % 5 === 0) rules.latin = true;
          initialGivens = isBoss ? 1 : 2;
        } else if (era === 4) {
          shapes = ['C', 'T', 'S', 'P']; rules.blindParity = true;
          rules.inequalities = (inEra % 2 === 0 || isBoss);
          rules.cages = (inEra % 2 === 1 || isBoss);
          if (inEra % 3 === 0) rules.latin = true;
          initialGivens = isBoss ? 2 : 3;
        } else if (era === 5) {
          shapes = ['C', 'T', 'S', 'P']; rules.links = true;
          if (inEra % 2 === 0 || isBoss) rules.inequalities = true;
          if (inEra % 3 === 0 || isBoss) rules.cages = true;
          if (inEra % 4 === 0) rules.blindParity = true;
          initialGivens = isBoss ? 1 : 2;
        } else if (era === 6) {
          size = 5; shapes = ['C', 'T', 'S', 'P', 'H'];
          if (inEra % 3 === 0 || isBoss) rules.latin = true; else rules.noTouch = true;
          if (inEra % 2 === 0 || isBoss) rules.inequalities = true;
          if (inEra % 2 === 1 || isBoss) rules.cages = true;
          if (isBoss) rules.diagonals = true;
          initialGivens = isBoss ? 4 : 6;
        } else if (era === 7) {
          size = (inEra % 2 === 0 || isBoss) ? 5 : 4;
          shapes = ['C', 'T', 'S', 'P', 'H'];
          rules.survival = true; rules.inequalities = true;
          if (inEra % 2 === 1 || isBoss) rules.cages = true;
          if (inEra % 3 === 0 || isBoss) rules.links = true;
          if (inEra % 4 === 0) rules.blindParity = true;
          if (size === 5 && isBoss) rules.latin = true;
          initialGivens = size === 5 ? 5 : 2;
        } else {
          size = (inEra % 3 === 0 || isBoss) ? 5 : 4;
          shapes = ['C', 'T', 'S', 'P', 'H'];
          rules.fog = true;
          rules.inequalities = (inEra % 2 === 1 || isBoss);
          rules.cages = (inEra % 2 === 0 || isBoss);
          if (inEra % 3 === 0) rules.links = true;
          if (isBoss) { rules.diagonals = true; rules.survival = true; }
          initialGivens = size === 5 ? 6 : 3;
        }
        return { level, eraMeta, isBoss, size, shapes, rules, initialGivens, ...extra };
      }

      // ---- 레벨 401~10000: 진행도 t에 따라 끝까지 꾸준히 어려워짐 ----
      const t = levelTension(level);
      const rng = mulberry32(hashSeed(`SHAPE_MATRIX_CFG_${level}`));
      // 격자: 4×4 → 5×5 → 5/6 혼합 → 6×6
      if (t < 0.12) size = (isBoss || rng() < t / 0.12 * 0.5) ? 5 : 4;
      else if (t < 0.45) size = 5;
      else if (t < 0.7) size = (isBoss || inEra % 2 === 0) ? 6 : 5;
      else size = 6;
      shapes = size === 4 ? ['C', 'T', 'S', 'P'] : ['C', 'T', 'S', 'P', 'H'];

      // 규칙 조합: 갈수록 여러 규칙이 동시에 (2개 → 5개)
      const pool = ['inequalities', 'cages', 'diagonals', 'blindParity', 'links', 'fog', 'noTouch'];
      const want = Math.min(pool.length, 2 + Math.floor(t * 3.2) + (isBoss ? 1 : 0));
      shuffleArr(pool, rng).slice(0, want).forEach(k => { rules[k] = true; });
      if (!rules.inequalities && !rules.cages) rules[rng() < 0.5 ? 'inequalities' : 'cages'] = true;
      if (size <= 5 && !rules.noTouch && rng() < 0.25 - t * 0.2) rules.latin = true;

      // 도움 단서는 줄고, 가려진 합계는 늘어남
      const dens = Math.max(0.4, 1 - 0.6 * t);
      const baseIneq = size === 4 ? 6 : size === 5 ? 9 : 12;
      const baseCage = size === 4 ? 4 : size === 5 ? 5 : 6;
      extra.ineqCount = Math.max(2, Math.round(baseIneq * dens));
      extra.cageCount = Math.max(2, Math.round(baseCage * dens));
      extra.linkCount = Math.max(2, Math.round((size === 6 ? 4 : 3) * dens));
      if (rules.blindParity) extra.blindCount = Math.min(2, 1 + Math.floor(t * 2.2) + (isBoss ? 1 : 0));
      initialGivens = Math.max(0, Math.round(3 - t * 6));
      if (size === 6) extra.solverNodes = 30000;

      // 서바이벌: 중반부터 자주, 후반엔 항상 / 하트 3 → 2 → 1
      if (isBoss || (t >= 0.2 && inEra % 2 === 0) || t >= 0.55) rules.survival = true;
      extra.lives = t >= 0.92 ? 1 : t >= 0.75 ? 2 : 3;
      if (isBoss && t >= 0.5) extra.lives = Math.max(1, extra.lives - 1);

      // 마지막 레벨: 모든 규칙 + 하트 1개
      if (level >= CURVE_MAX) {
        size = 6; shapes = ['C', 'T', 'S', 'P', 'H'];
        Object.keys(rules).forEach(k => { rules[k] = k !== 'latin' && k !== 'noTouch'; });
        extra.lives = 1; extra.blindCount = 1; initialGivens = 0;
      }
      return { level, eraMeta, isBoss, size, shapes, rules, initialGivens, ...extra };
    }

    function getDifficultyLabel(level) {
      if (level >= CURVE_MAX) return '최종 시련';
      if (level % 10 === 0) return '수호자 보스전';
      if (level <= 15) return '입문 · 눌러서 시작';
      if (level <= 400) return level <= 150 ? '보통' : '어려움';
      const t = levelTension(level);
      return t < 0.15 ? '어려움' : t < 0.35 ? '매우 어려움' : t < 0.6 ? '극악' : t < 0.85 ? '전설' : '불가능에 가까움';
    }
