
    /* =========================================================================
     * v11: 논리 풀이기 · 찍기 판 없애기 · 이유를 말하는 힌트 · 새 규칙 소개 · 모험 카드
     * ========================================================================= */

    /* ---------- 논리 풀이기: 칸마다 후보(비트)를 두고 규칙 하나씩으로 지워 나감 ---------- */
    function lgBits(m) { let n = 0; while (m) { m &= m - 1; n++; } return n; }
    function lgCons(p) {
      const n = p.size, R = [...Array(n).keys()], id = (r, c) => r * n + c, out = [];
      const sum = (type, cells, target, par, extra) => out.push({ type, cells, target, par: !!par, sum: true, ...extra });
      const pair = (type, a, b, ok, extra) => out.push({ type, cells: [a, b], ok, ...extra });
      R.forEach(i => {
        sum('row', R.map(c => id(i, c)), p.rowTargets[i], p.blindRows.has(i), { i });
        sum('col', R.map(r => id(r, i)), p.colTargets[i], p.blindCols.has(i), { i });
      });
      if (p.rules.diagonals) {
        sum('diag', R.map(i => id(i, i)), p.mainDiagTarget, false, { i: '↘' });
        sum('diag', R.map(i => id(i, n - 1 - i)), p.antiDiagTarget, false, { i: '↙' });
      }
      p.cages.forEach(g => sum('cage', g.cells.map(([r, c]) => id(r, c)), g.target, false));
      p.inequalities.forEach(q => pair('ineq', id(q.r1, q.c1), id(q.r2, q.c2),
        (x, y) => (q.op === '>' ? SHAPES[x].vertices > SHAPES[y].vertices : SHAPES[x].vertices < SHAPES[y].vertices), { op: q.op }));
      p.links.forEach(l => pair('link', id(l.r1, l.c1), id(l.r2, l.c2), (x, y) => (l.type === '=') === (x === y), { eq: l.type === '=', label: l.label }));
      const ne = (x, y) => x !== y;
      if (p.rules.noTouch) R.forEach(r => R.forEach(c => {
        if (c + 1 < n) pair('touch', id(r, c), id(r, c + 1), ne);
        if (r + 1 < n) pair('touch', id(r, c), id(r + 1, c), ne);
      }));
      if (p.rules.latin) R.forEach(i => R.forEach(a => { for (let b = a + 1; b < n; b++) { pair('latin', id(i, a), id(i, b), ne); pair('latin', id(a, i), id(b, i), ne); } }));
      return out;
    }
    // 조건 하나로 남길 수 있는 후보(비트) 배열
    function lgSupport(k, cand, sh) {
      const N = k.cells.length, V = sh.map(s => SHAPES[s].vertices);
      if (!k.sum) {
        const [a, b] = k.cells; let A = 0, B = 0;
        for (let i = 0; i < sh.length; i++) if (cand[a] >> i & 1) for (let j = 0; j < sh.length; j++) if ((cand[b] >> j & 1) && k.ok(sh[i], sh[j])) { A |= 1 << i; B |= 1 << j; }
        return [A, B];
      }
      const T = k.par ? k.target % 2 : k.target, W = (k.par ? 1 : T) + 1;
      const step = (set, m) => {
        const o = new Uint8Array(W);
        for (let s = 0; s < W; s++) if (set[s]) for (let i = 0; i < V.length; i++) if (m >> i & 1) { const t = k.par ? (s + V[i]) % 2 : s + V[i]; if (t < W) o[t] = 1; }
        return o;
      };
      const pre = [new Uint8Array(W)], suf = Array(N + 1); pre[0][0] = 1; suf[N] = pre[0];
      for (let i = 0; i < N; i++) pre.push(step(pre[i], cand[k.cells[i]]));
      for (let i = N - 1; i >= 0; i--) suf[i] = step(suf[i + 1], cand[k.cells[i]]);
      return k.cells.map((cell, i) => {
        let m = 0;
        for (let v = 0; v < V.length; v++) if (cand[cell] >> v & 1) {
          for (let s = 0; s < W; s++) if (pre[i][s]) {
            const need = k.par ? (T + s + V[v]) % 2 : T - s - V[v];
            if (need >= 0 && suf[i + 1][need]) { m |= 1 << v; break; }
          }
        }
        return m;
      });
    }
    // 더 지울 것이 없을 때까지. 모순이면 그 조건을 돌려줌
    function lgSpread(cand, cons, touch, sh, start) {
      const q = start ? [...start] : cons.map((_, i) => i), inQ = new Uint8Array(cons.length);
      q.forEach(i => { inQ[i] = 1; });
      while (q.length) {
        const i = q.shift(); inQ[i] = 0;
        const k = cons[i], sup = lgSupport(k, cand, sh);
        for (let j = 0; j < sup.length; j++) {
          const cell = k.cells[j], m = cand[cell] & sup[j];
          if (!m) return k;
          if (m !== cand[cell]) { cand[cell] = m; touch[cell].forEach(t => { if (!inQ[t]) { inQ[t] = 1; q.push(t); } }); }
        }
      }
      return null;
    }
    function lgTouch(n, cons) { const t = Array.from({ length: n * n }, () => []); cons.forEach((k, i) => k.cells.forEach(c => t[c].push(i))); return t; }
    // 한 번 놓아 보고 모순이면 지움. 하나라도 지웠으면 true
    function lgTryOut(cand, cons, touch, sh) {
      const order = [...cand.keys()].filter(c => lgBits(cand[c]) > 1).sort((a, b) => lgBits(cand[a]) - lgBits(cand[b]) || a - b);
      for (const c of order) for (let v = 0; v < sh.length; v++) if (cand[c] >> v & 1) {
        const t = cand.slice(); t[c] = 1 << v;
        if (lgSpread(t, cons, touch, sh, touch[c])) { cand[c] &= ~(1 << v); lgSpread(cand, cons, touch, sh, touch[c]); return true; }
      }
      return false;
    }
    function lgStart(p, board) {
      const n = p.size, all = (1 << p.shapes.length) - 1, cand = Array(n * n).fill(all);
      if (board) board.forEach((row, r) => row.forEach((s, c) => { if (s) cand[r * n + c] = 1 << p.shapes.indexOf(s); }));
      else p.fixed.forEach(([r, c]) => { cand[r * n + c] = 1 << p.shapes.indexOf(p.solution[r][c]); });
      return cand;
    }
    // 이 레벨까지는 규칙 하나씩만으로 풀리고, 그 뒤로는 "놓아 보고 따지기" 한 번까지 필요할 수 있음
    var LG_SIMPLE_MAX = 1000;
    function lgRun(p, cand, cons, touch, deep) {
      lgSpread(cand, cons, touch, p.shapes);
      while (deep && cand.some(m => lgBits(m) > 1) && lgTryOut(cand, cons, touch, p.shapes)) { /* 계속 */ }
      return cand.filter(m => lgBits(m) > 1).length;
    }
    function logicLeft(p, deep) { const cons = lgCons(p); return lgRun(p, lgStart(p), cons, lgTouch(p.size, cons), deep); }
    // 안개 판에서 처음부터 보이는 칸 (initGameSession 과 같은 방식)
    function fogStart(p) {
      const n = p.size, seen = Array.from({ length: n }, () => Array(n).fill(false));
      p.fixed.forEach(([r, c]) => fogOpen(seen, r, c));
      if (p.fixed.length < 2) fogOpen(seen, Math.floor(n / 2), Math.floor(n / 2));
      return seen;
    }
    function fogOpen(seen, r, c) { [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([y, x]) => { if (seen[r + y] && seen[r + y][c + x] === false) seen[r + y][c + x] = true; }); }
    function lgVisible(p, cons, seen) {
      return cons.filter(k => k.type === 'row' || k.type === 'col' || k.type === 'diag' || k.cells.every(c => { const [r, q] = lgPos(p, c); return seen[r][q]; }));
    }
    // 보이는 단서만으로, 놓을 수 있는 칸을 채우며 안개를 걷어 나감. 끝까지 되면 null, 막히면 그때의 후보
    function fogRun(p, deep) {
      const n = p.size, all = lgCons(p), seen = fogStart(p), put = new Set(p.fixed.map(([r, c]) => r * n + c)), cand = lgStart(p);
      for (;;) {
        const cons = lgVisible(p, all, seen);
        lgRun(p, cand, cons, lgTouch(n, cons), deep);
        let moved = false;
        cand.forEach((m, c) => { const [r, q] = lgPos(p, c); if (lgBits(m) === 1 && !put.has(c) && seen[r][q]) { put.add(c); fogOpen(seen, r, q); moved = true; } });
        if (put.size === n * n) return null;
        if (!moved) return cand.map((m, c) => (put.has(c) ? 0 : m));
      }
    }
    // 막히는 판이면 처음 유물을 더 놓음 (정답은 그대로)
    function makeLogical(p, lv) {
      const n = p.size, deep = lv > LG_SIMPLE_MAX;
      let added = 0;
      const add = left => {
        const most = Math.max(...left.map(lgBits)), pool = [...left.keys()].filter(c => left[c] && lgBits(left[c]) === most);
        const c = pool[hashSeed(`LOGIC_${lv}_${added}`) % pool.length], [r, q] = lgPos(p, c);
        p.fixed.push([r, q]); added++;
        return c;
      };
      if (p.rules.fog) { for (let left; (left = fogRun(p, deep));) add(left); }
      else {
        const cons = lgCons(p), touch = lgTouch(n, cons), cand = lgStart(p);
        while (lgRun(p, cand, cons, touch, deep)) {
          const c = add(cand.map(m => (lgBits(m) > 1 ? m : 0))), [r, q] = lgPos(p, c);
          cand[c] = 1 << p.shapes.indexOf(p.solution[r][q]);
        }
      }
      p.logicAdded = (p.logicAdded || 0) + added;
      return p;
    }

    /* ---------- 이유를 말하는 힌트 ---------- */
    function lgPos(p, cell) { return [Math.floor(cell / p.size), cell % p.size]; }
    function lgName(p, cell) { const [r, c] = lgPos(p, cell); return `${r + 1}행 ${c + 1}열`; }
    function lgShapes(p, m) { return p.shapes.filter((_, i) => m >> i & 1).map(s => SHAPES[s].shortName); }
    function lgLine(k) { return k.type === 'row' ? `${k.i + 1}행` : k.type === 'col' ? `${k.i + 1}열` : k.type === 'diag' ? `대각선 ${k.i}` : `합이 ${k.target}인 점선 구역`; }
    function lgSide(p, from, to) {
      const [r, c] = lgPos(p, from), [r2, c2] = lgPos(p, to);
      return r2 < r ? '위' : r2 > r ? '아래' : c2 < c ? '왼쪽' : '오른쪽';
    }
    function lgReason(p, k, x, board) {
      const at = cell => { const [r, c] = lgPos(p, cell); return board[r][c]; };
      if (k.sum) {
        if (k.par) return `${lgLine(k)}은 합이 ${k.target % 2 ? '홀수' : '짝수'}여야 해요`;
        const rem = k.target - k.cells.reduce((a, c) => a + (at(c) ? SHAPES[at(c)].vertices : 0), 0);
        const blanks = k.cells.filter(c => !at(c)).length, line = josa(lgLine(k), '은', '는').replace(/([↘↙])./, '$1은');
        if (!rem) return `${line} 합이 이미 다 찼어요`;
        return `${line} 합까지 ${nj(rem, '이', '가')} 남았고 빈칸이 ${blanks === 1 ? '이 칸 하나예요' : `${blanks}개예요`}`;
      }
      const o = k.cells[0] === x ? k.cells[1] : k.cells[0], os = at(o), on = os ? `${SHAPES[os].shortName}(${SHAPES[os].vertices})` : '';
      if (k.type === 'ineq') {
        const bigger = (k.cells[0] === x) === (k.op === '>');
        return `${lgSide(p, x, o)} 칸${os ? `의 ${on}` : ''}보다 ${bigger ? '커야' : '작아야'} 해요`;
      }
      if (k.type === 'link') return `${k.label} 표시로 묶인 ${lgName(p, o)}${os ? `의 ${SHAPES[os].shortName}` : ''}${k.eq ? '과 같아야' : '과 달라야'} 해요`;
      if (k.type === 'touch') return `${lgSide(p, x, o)} 칸${os ? `의 ${SHAPES[os].shortName}` : ''}과 같으면 안 돼요`;
      return `같은 줄 ${lgName(p, o)}${os ? `의 ${SHAPES[os].shortName}` : ''}과 같으면 안 돼요`;
    }
    // 지금 확정할 수 있는 칸 하나와 그 이유. { cell, shape, text, look, cells }
    function explainNext(p, board, seen) {
      const n = p.size, sh = p.shapes, all = (1 << sh.length) - 1;
      const every = lgCons(p);
      const vis = k => k.type === 'row' || k.type === 'col' || k.type === 'diag' || !seen || k.cells.every(c => { const [r, q] = lgPos(p, c); return seen[r][q]; });
      const blank = c => { const [r, q] = lgPos(p, c); return !board[r][q]; };
      const isSeen = c => { const [r, q] = lgPos(p, c); return !seen || seen[r][q]; };
      const make = (cell, ks, snap) => {
        const helpers = [...new Set(ks.flatMap(k => k.cells))].filter(c => c !== cell && blank(c) && snap[c] !== all);
        const parts = [];
        if (helpers.length && helpers.length <= 3) parts.push(helpers.map(c => `${lgName(p, c)}에는 ${lgShapes(p, snap[c]).join('·')}만 들어갈 수 있어요`).join('. '));
        ks.forEach(k => parts.push(lgReason(p, k, cell, board)));
        if (helpers.length > 3) parts.push('다른 빈칸에 들어갈 수 있는 유물까지 따져 보면 맞는 것이 하나뿐이에요');
        const [r, q] = lgPos(p, cell), s = p.solution[r][q];
        return { cell: [r, q], shape: s, text: `${parts.join('. ')}. 그래서 이 칸은 ${SHAPES[s].shortName}(${SHAPES[s].vertices})이에요.`,
          look: ks[0] && ks[0].sum ? `${josa(lgLine(ks[0]), '을', '를').replace(/([↘↙])./, '$1을')} 살펴보세요` : '옆 칸과의 관계를 살펴보세요',
          cells: [...new Set(ks.flatMap(k => k.cells).concat(helpers))].filter(c => c !== cell).map(c => lgPos(p, c)) };
      };
      for (const cons of [every.filter(vis), every]) {
        const open = cons === every ? () => true : isSeen;   // 먼저 보이는 칸·보이는 단서만으로 찾음
        const touch = lgTouch(n, cons);
        let cand = lgStart(p, board);
        for (let guard = 0; guard < 200; guard++) {
          const snap = cand.slice(), hits = [], sups = cons.map(k => lgSupport(k, snap, sh));
          for (let c = 0; c < n * n; c++) {
            if (!blank(c)) continue;
            const ks = touch[c].map(i => [cons[i], sups[i][cons[i].cells.indexOf(c)]]).filter(x => x[1] !== all);
            const full = ks.reduce((m, x) => m & x[1], all);
            cand[c] = snap[c] & full;
            if (lgBits(full) !== 1 || !open(c)) continue;
            let best = null;
            for (const a of ks) if (lgBits(a[1]) === 1) { best = [a[0]]; if (a[0].sum) break; }
            if (!best) outer: for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) if (lgBits(ks[i][1] & ks[j][1]) === 1) { best = [ks[i][0], ks[j][0]]; break outer; }
            if (!best) { let m = all; best = []; for (const a of ks) if ((m & a[1]) !== m) { m &= a[1]; best.push(a[0]); } }
            const help = new Set(best.flatMap(k => k.cells).filter(x => x !== c && blank(x) && snap[x] !== all)).size;
            hits.push({ c, best, cost: best.length * 10 + help * 6 + best[0].cells.filter(blank).length });
          }
          if (hits.length) { hits.sort((a, b) => a.cost - b.cost || a.c - b.c); return make(hits[0].c, hits[0].best, snap); }
          if (cand.some((m, i) => m !== snap[i])) continue;
          // 한 번 놓아 보고 따지기
          let cut = false;
          const order = [...cand.keys()].filter(c => blank(c) && lgBits(cand[c]) > 1).sort((a, b) => lgBits(cand[a]) - lgBits(cand[b]) || a - b);
          for (const c of order) {
            let keep = cand[c], broke = null, why = [];
            for (let v = 0; v < sh.length; v++) if (cand[c] >> v & 1) {
              const t = cand.slice(); t[c] = 1 << v;
              const k = lgSpread(t, cons, touch, sh, touch[c]);
              if (k) { keep &= ~(1 << v); broke = broke || k; why.push(sh[v]); }
            }
            if (keep === cand[c]) continue;
            if (lgBits(keep) === 1 && open(c)) {
              const names = lgShapes(p, cand[c]).join('·');
              const res = make(c, [], cand);
              res.text = `이 칸에는 ${names}만 들어갈 수 있어요. ${josa(SHAPES[why[0]].shortName, '을', '를')} 놓고 이어서 따져 보면 ${broke.sum ? `${lgLine(broke)}의 합을 맞출 수 없어요` : '칸 사이의 규칙이 어긋나요'}. ` + (why.length > 1 ? '다른 후보도 마찬가지예요. ' : '') + `그래서 이 칸은 ${SHAPES[res.shape].shortName}(${SHAPES[res.shape].vertices})이에요.`;
              res.look = '들어갈 수 있는 유물을 하나씩 놓아 보세요';
              res.cells = broke.cells.filter(x => x !== c).map(x => lgPos(p, x));
              return res;
            }
            cand[c] = keep; cut = true; break;
          }
          if (!cut) break;
        }
      }
      return null;
    }
    function hintLimitHit() {
      if (state.hintsUsed < hintMax()) return false;
      Sound.error();
      showToast(hintMax() ? `이 판의 힌트 ${hintMax()}번을 모두 썼어요` : '이 판에서는 힌트를 쓸 수 없어요', 'warn');
      return true;
    }
    function paintHint(text) {
      document.getElementById('game-hint-text').textContent = text;
      updateHintFillLabel();
      document.getElementById('game-hint-banner').classList.remove('hidden');
      renderGameBoard();
    }

    /* ---------- 새 규칙을 처음 만날 때 안내 ---------- */
    var RULE_TIPS = {
      inequalities: ['부등호', '칸 사이의 > < 표시는 꼭짓점 수의 크기 비교예요. 벌어진 쪽 유물의 꼭짓점이 더 많아요.', 51],
      noTouch: ['인접 금지', '위아래나 양옆으로 붙은 칸에는 같은 유물을 놓을 수 없어요.', 11],
      cages: ['합계 구역', '점선으로 묶인 칸들의 꼭짓점 합이 구역에 적힌 작은 숫자와 같아야 해요.', 101],
      diagonals: ['대각선 합', '이제 대각선도 봐요. 판 모서리의 화살표 숫자가 그 대각선의 꼭짓점 합이에요.', 101],
      links: ['짝 링크', '같은 글자가 적힌 두 칸은 짝이에요. =는 같은 유물, ≠는 서로 다른 유물이 들어가요.', 201],
      blindParity: ['블라인드 홀·짝', '어떤 줄은 합 대신 짝·홀만 보여요. 그 줄의 합이 짝수인지 홀수인지만 알 수 있어요.', 151],
      latin: ['라틴 방진', '같은 가로줄이나 세로줄에는 같은 유물을 두 번 놓을 수 없어요.', 15],
      fog: ['안개', '안개 낀 칸은 바로 옆 칸을 채우면 걷혀요. 보이는 곳부터 풀어 보세요.', 35],
      relicP: ['새 유물 · 인장', '꼭짓점이 5개인 인장이 나왔어요. 이제 유물은 네 가지예요.', 51],
      relicH: ['새 유물 · 성물', '꼭짓점이 6개인 성물이 나왔어요. 이제 유물 다섯 가지를 모두 써요.', 251]
    };
    Object.keys(RULE_TIPS).forEach(k => { TIPS['rule_' + k] = RULE_TIPS[k]; });

    /* ---------- 모험 카드 ---------- */
    var CARDS = {
      glass:  { g: 'risk', ico: 'heart', name: '외줄 타기', cond: '실수 1번이면 실패', gain: '보물상자 1개' },
      silent: { g: 'risk', ico: 'bulb', name: '침묵의 길', cond: '힌트를 쓸 수 없어요', gain: '모래시계 1개' },
      swift:  { g: 'risk', ico: 'clock', name: '모래바람', cond: '제한 시간 안에 풀기', gain: '하트 1개 (가득이면 300G)' },
      veil:   { g: 'risk', ico: 'cloud', name: '안개 길', cond: '판이 안개로 덮여요', gain: '경험치 3배' },
      scout:  { g: 'help', ico: 'compass', name: '척후', cond: '★은 2개까지', gain: '처음 유물 2개 더' },
      guard:  { g: 'help', ico: 'shield', name: '수호 부적', cond: '★은 2개까지', gain: '첫 실수 1번을 막아 줘요' },
      wise:   { g: 'help', ico: 'lens', name: '현자의 눈', cond: '★은 2개까지', gain: '힌트를 5번까지' },
      flow:   { g: 'goal', ico: 'bolt', name: '연속 정답', cond: '', gain: '성공하면 모래시계 1개' },
      clean:  { g: 'goal', ico: 'crown', name: '완벽한 발굴', cond: '실수도 힌트도 없이 풀기', gain: '성공하면 경험치 3배' }
    };
    var CARD_GROUP = { risk: ['도전', '#e0573f'], help: ['도움', '#2f6fa3'], goal: ['목표', '#7b5cc4'] };
    function cardLevel(lv) { return lv >= 12 && !state.save.clearedLevels[lv] && [3, 8].includes(lv % 10) && !bossOf(lv) && !specialOf(lv) && !isRest(lv); }
    function cardOffer(lv) {
      const t = failCount(lv), pick = (g, i) => { const ks = Object.keys(CARDS).filter(k => CARDS[k].g === g); return ks[hashSeed(`CARD_${lv}_${t}_${i}`) % ks.length]; };
      return [pick('risk', 0), pick('help', 1), pick('goal', 2)];
    }
    function curCard() { const m = state.sessionMeta; return m && m.mode === 'campaign' && m.card ? m.card : null; }
    function flowGoal(p) { return Math.max(4, Math.ceil(puzzleBlanks(p) * 0.6)); }
    var _cardPick = null, _cardLv = 0;
    function openCardPick(lv) {
      _cardLv = lv;
      document.getElementById('card-title').textContent = `레벨 ${lv} · 어떻게 갈까요?`;
      document.getElementById('card-list').innerHTML = cardOffer(lv).map(k => {
        const c = CARDS[k], [gn, col] = CARD_GROUP[c.g];
        const cond = k === 'flow' ? '틀리지 않고 여러 번 연달아 맞히기' : c.cond;
        return `<button data-card="${k}" onclick="chooseCard('${k}')" class="card w-full p-3 flex items-center gap-3 text-left">
          <span class="w-11 h-11 rounded-[14px] flex items-center justify-center shrink-0 text-white" style="background:${col}">${ico(c.ico, 'w-6 h-6')}</span>
          <span class="min-w-0 flex-1"><span class="flex items-center gap-1.5"><b class="text-[0.9375rem]">${c.name}</b><span class="text-[0.8125rem] font-bold" style="color:${col}">${gn}</span></span>
            <span class="block text-[0.8125rem] font-semibold text-[var(--ink-2)] leading-snug mt-0.5">${cond}</span>
            <span class="block text-[0.8125rem] font-extrabold leading-snug" style="color:${col}">${c.gain}</span></span></button>`;
      }).join('');
      openModal('modal-card');
      document.getElementById('card-note').classList.toggle('hidden', !!state.save.tips.card);
      state.save.tips.card = 1; persistSave();
    }
    function chooseCard(k) {
      Sound.click();
      closeModal('modal-card');
      _cardPick = { lv: _cardLv, card: k };
      startCampaignLevel(_cardLv, true);
    }
    function updateCardChip() {
      const el = document.getElementById('game-card-chip'), k = state.screen === 'game' ? curCard() : null;
      if (!el) return;
      el.classList.toggle('hidden', !k);
      if (!k) return;
      const m = state.sessionMeta;
      let t = '';
      if (k === 'swift') t = ` · 남은 ${formatTime(Math.max(0, attackLimit() - state.timerSec))}`;
      if (k === 'flow') t = ` · ${Math.min(m.best || 0, flowGoal(state.puzzle))}/${flowGoal(state.puzzle)}`;
      if (k === 'guard') t = m.guardUsed ? ' · 다 썼어요' : ' · 1번 막아요';
      if (k === 'clean') t = state.mistakes || state.hintsUsed ? ' · 놓침' : ' · 진행 중';
      if (k === 'steady') t = PZ.undos() ? ' · 놓침' : ' · 진행 중';
      el.textContent = CARDS[k].name + t;
      el.style.color = CARD_GROUP[CARDS[k].g][1];
    }

    (function () {
      const _gen = generateUniquePuzzle;
      generateUniquePuzzle = function (cfg) {
        const p = _gen.apply(this, arguments);
        return cfg.level ? makeLogical(p, cfg.level) : p;
      };

      /* 힌트 1번 = 위치 → 이유(판마다 첫 번째는 무료, 그다음부터 골드) → 채우기. 같은 칸을 다시 봐도 더 쓰지 않음 */
      triggerSmartHint = function () {
        if (state.solved || !state.puzzle) return;
        if (state.activeHintCell) { fillHintCell(); return; }
        const m = state.sessionMeta || {};
        const h = explainNext(state.puzzle, state.board, state.puzzle.rules.fog ? state.revealedFog : null);
        if (!h) { showToast('지금은 한 칸씩 후보를 메모해 보세요', 'info'); return; }
        const [r, c] = h.cell, paid = m.hintCell && m.hintCell[0] === r && m.hintCell[1] === c;
        if (!paid) { if (hintLimitHit()) return; state.hintsUsed++; m.hintCell = [r, c, 0]; }
        state.hint = h; state.hintOpen = !!m.hintCell[2];
        state.activeHintCell = { r, c }; state.cursor = { r, c };
        if (state.puzzle.rules.fog && !state.revealedFog[r][c]) revealFogAround(r, c);
        Sound.hint();
        renderGameTools(); saveSession();
        paintHint(state.hintOpen ? h.text : `${r + 1}행 ${c + 1}열은 지금 풀 수 있어요. ${h.look}.`);
      };
      updateHintFillLabel = function () {
        document.getElementById('hint-fill-label').textContent = state.hintOpen ? '채우기' : state.freeFillUsed ? `이유 보기 ${HINT_FILL_COST}G` : '이유 보기 (무료)';
      };
      fillHintCell = function () {
        if (!state.activeHintCell || state.solved) return;
        if (!state.hintOpen) {
          if (state.freeFillUsed) {
            if (state.save.coins < HINT_FILL_COST) { Sound.error(); showToast(`골드가 부족해요 (필요 ${HINT_FILL_COST}G)`, 'warn'); return; }
            state.save.coins -= HINT_FILL_COST; persistSave();
          } else state.freeFillUsed = true;
          state.hintOpen = true;
          if (state.sessionMeta && state.sessionMeta.hintCell) state.sessionMeta.hintCell[2] = 1;
          Sound.hint();
          paintHint(state.hint.text);
          renderGameTools(); saveSession();
          return;
        }
        const { r, c } = state.activeHintCell;
        pushUndo();
        state.board[r][c] = state.puzzle.solution[r][c];
        state.notes[r][c].clear();
        if (state.puzzle.rules.fog) revealFogAround(r, c);
        clearHintBanner();
        Sound.place();
        renderGameBoard(); renderGameTools();
        if (evaluateBoard().isWin) handleVictory(); else saveSession();
      };
      const _chb = clearHintBanner;
      clearHintBanner = function () { state.hint = null; state.hintOpen = false; return _chb.apply(this, arguments); };
      const _rgb = renderGameBoard;
      renderGameBoard = function () {
        _rgb.apply(this, arguments);
        if (state.hint && state.activeHintCell && state.hintOpen) state.hint.cells.forEach(([r, c]) => { const el = cellEl(r, c); if (el) el.classList.add('v11-why'); });
      };

      /* 카드 고르기 */
      const _scl = startCampaignLevel;
      startCampaignLevel = function (lv, forceNew) {
        const sess = loadSession();
        const resuming = !forceNew && sess && sess.meta.mode === 'campaign' && sess.meta.level === lv;
        const chosen = _cardPick && _cardPick.lv === lv;
        if (!resuming && !chosen && !state.save.cardOff && energyNow().n > 0 && cardLevel(lv)) { openCardPick(lv); return; }
        try { return _scl.apply(this, arguments); } finally { _cardPick = null; }
      };
      const _igs = initGameSession;
      initGameSession = function (p, title, sub, bg, meta, restore) {
        const a = [...arguments];
        // 카드 판에서 [초기화]를 누르면 놓은 유물만 지우고 시간·실수·힌트·부적은 그대로 둠
        const wipe = meta && meta.card && !restore && p === state.puzzle && !state.failedOut && !state.solved
          ? { t: state.timerSec, h: state.hintsUsed, x: state.mistakes, f: state.freeFillUsed, m: { guardUsed: meta.guardUsed, hintCell: meta.hintCell }, k: [state.usedContinue, state.continues, state.attackBonus] } : null;
        if (meta && meta.mode === 'campaign' && !restore) {
          const m = { ...meta }; delete m.guardUsed; delete m.best; delete m.run; delete m.hit; delete m.keep; delete m.hintCell;
          if (_cardPick && _cardPick.lv === meta.level && _cardPick.card) {
            m.card = _cardPick.card;
            if (m.card === 'veil') { p.rules.fog = true; makeLogical(p, meta.level); }
            if (m.card === 'scout') {
              const open = [];
              for (let r = 0; r < p.size; r++) for (let c = 0; c < p.size; c++) if (!p.fixed.some(f => f[0] === r && f[1] === c)) open.push([r, c]);
              for (let i = 0; i < 2 && open.length > 3; i++) p.fixed.push(open.splice(hashSeed(`SCOUT_${meta.level}_${i}`) % open.length, 1)[0]);
              if (p.rules.fog) makeLogical(p, meta.level);
            }
          }
          a[4] = m;
        }
        state.failedOut = false;
        _igs.apply(this, a);
        if (restore && meta && meta.keep) {   // 이어서 하기·늘린 시간은 나갔다 와도 그대로
          [state.usedContinue, state.continues, state.attackBonus] = meta.keep;
          saveSession(); v6UpdateGameRow();
        }
        if (wipe) {
          state.hintsUsed = wipe.h; state.mistakes = wipe.x; state.freeFillUsed = wipe.f;
          [state.usedContinue, state.continues, state.attackBonus] = wipe.k;
          Object.assign(state.sessionMeta, wipe.m);
          startTimer(wipe.t); renderGameTools(); saveSession(); v6UpdateGameRow();
        }
        updateCardChip();
        const sm = state.sessionMeta;
        if (sm && (sm.mode === 'campaign' || sm.mode === 'challenge')) {
          const fresh = Object.keys(RULE_TIPS).filter(k => !state.save.tips['rule_' + k] && (k === 'relicP' ? p.shapes.includes('P') : k === 'relicH' ? p.shapes.includes('H') : k === 'blindParity' ? p.blindRows.size + p.blindCols.size : k === 'inequalities' || k === 'cages' || k === 'links' ? p[k].length : p.rules[k]));
          if (fresh.length === 1) showTip('rule_' + fresh[0]);
          else if (fresh.length) {   // 한꺼번에 여러 개면 창 하나에 모아서
            fresh.forEach(k => { state.save.tips['rule_' + k] = 1; });
            delete state.save.tips.rule_mix;
            TIPS.rule_mix = ['이번 판의 규칙', fresh.map(k => `${RULE_TIPS[k][0]}: ${RULE_TIPS[k][1]}`).join('\n')];
            showTip('rule_mix');
          }
        }
      };
      const _save = saveSession;
      saveSession = function () {
        if (state.failedOut) return;   // 실패한 판은 이어하기로 남기지 않음
        if (state.sessionMeta) state.sessionMeta.keep = [!!state.usedContinue, state.continues || 0, state.attackBonus || 0];
        return _save.apply(this, arguments);
      };
      const _tgo = triggerGameOver;
      triggerGameOver = function () { state.failedOut = true; return _tgo.apply(this, arguments); };
      const _dc = doContinue;
      doContinue = function () { const n = state.continues || 0; state.failedOut = false; _dc.apply(this, arguments); if ((state.continues || 0) === n) state.failedOut = true; };
      const _amo = anyModalOpen;
      anyModalOpen = function () { return _amo() || ['modal-tip', 'modal-shop', 'modal-gameover'].some(id => !document.getElementById(id).classList.contains('hidden')); };
      const _row = v6UpdateGameRow;
      v6UpdateGameRow = function () { _row.apply(this, arguments); updateCardChip(); };
      const _mm = missMax; missMax = function () { return curCard() === 'glass' ? 1 : _mm(); };
      const _hm = hintMax; hintMax = function () { const k = curCard(); return k === 'silent' ? 0 : k === 'wise' ? 5 : _hm(); };
      const _al = attackLimit;
      attackLimit = function () {
        if (curCard() !== 'swift' || !state.puzzle) return _al.apply(this, arguments);
        return Math.ceil(timeLimitFor(state.sessionMeta.level, state.puzzle) * 1.5 / 10) * 10 + (state.attackBonus || 0) + 20 * gearLv('pouch');
      };
      const _sg = starGoalMet;
      starGoalMet = function (g) { const k = curCard(); return k && CARDS[k].g === 'help' ? false : _sg(g); };
      const _rm = registerMistake;
      registerMistake = function () {
        const m = state.sessionMeta;
        if (curCard() === 'guard' && !m.guardUsed) {
          m.guardUsed = 1; Sound.error(); saveSession(); updateCardChip();
          showToast('수호 부적이 실수를 막아 줬어요', 'success');
          return;
        }
        if (m) m.run = 0;
        return _rm.apply(this, arguments);
      };
      const _is = inputShape;
      inputShape = function () {
        const m = state.sessionMeta;
        if (curCard() === 'flow' && !state.solved) {
          // 마지막 칸을 맞히면 안에서 승리 처리까지 끝나므로 미리 셈
          const { r, c } = state.cursor, s = arguments[0], p = state.puzzle;
          const hit = s !== null && !state.noteMode && !isFixed(r, c) && state.board[r][c] !== s && s === p.solution[r][c] && !(p.rules.fog && !state.revealedFog[r][c]);
          const key = r * p.size + c;   // 되돌리고 같은 칸을 다시 놓는 것은 세지 않음
          if (hit && !(m.hit || (m.hit = {}))[key]) { m.hit[key] = 1; m.run = (m.run || 0) + 1; m.best = Math.max(m.best || 0, m.run); }
        }
        const out = _is.apply(this, arguments);
        updateCardChip();
        return out;
      };
      const _hv = handleVictory;
      handleVictory = function () {
        const k = curCard(), lv = state.selectedLevel, m = state.sessionMeta;
        const first = !!k && !state.save.clearedLevels[lv];
        const won = !!k && !state.usedContinue && (k === 'steady' ? !PZ.undos() : k === 'flow' ? (m.best || 0) >= flowGoal(state.puzzle) : k === 'clean' ? !state.mistakes && !state.hintsUsed : CARDS[k].g === 'risk');
        _hv.apply(this, arguments);
        if (!k) return;
        const it = state.save.items || (state.save.items = {}), stars = (state.lastClear || {}).stars || 1;
        let txt = '';
        if (won) {
          if (k === 'glass') txt = rollChest(false);
          else if (k === 'silent' || k === 'flow' || k === 'steady') { it.hourglass = (it.hourglass || 0) + 1; txt = '모래시계 1개'; }
          else if (k === 'swift') { const e = energyNow(); if (e.n < ENERGY_MAX) { e.n++; txt = '하트 1개'; } else { state.save.coins += 300; txt = '+300G'; } }
          else { const x = 2 * (first ? 10 + 5 * stars : 3 + stars), ups = gainXp(x); txt = `경험치 +${x}` + ups.map(u => ` · Lv ${u[0]} (${u[1]})`).join(''); }
        } else txt = CARDS[k].g === 'help' ? CARDS[k].gain : state.usedContinue ? '이어서 한 판은 카드 보상이 없어요' : '이번에는 조건을 놓쳤어요';
        persistSave(); updateHud();
        const ex = document.getElementById('vic-extras');
        ex.classList.remove('hidden');
        ex.insertAdjacentHTML('afterbegin', extraCard(CARDS[k].ico, `모험 카드 · ${CARDS[k].name}`, txt));
        if (CARDS[k].g === 'help') document.getElementById('btn-vic-share').classList.add('hidden');   // 쉬워진 판 기록은 도전장으로 보내지 않음
      };
    })();

    window.addEventListener('DOMContentLoaded', () => {
      const s = state.save;
      if (s) {   // 이미 겪어 본 규칙은 다시 안내하지 않음 (마지막 값 = v10까지 처음 나오던 레벨)
        if (!s.tips) s.tips = {};
        Object.keys(RULE_TIPS).forEach(k => { if ((s.highestCleared || 0) >= RULE_TIPS[k][2]) s.tips['rule_' + k] = 1; });
      }
      document.getElementById('btn-card-none').addEventListener('click', () => chooseCard(null));
      document.getElementById('btn-card-close').addEventListener('click', () => { closeModal('modal-card'); if (state.screen === 'game') showScreen('lobby'); });
      const sw = document.getElementById('set-card');
      sw.addEventListener('change', () => { state.save.cardOff = !sw.checked; persistSave(); });
      const sync = () => { sw.checked = !state.save.cardOff; };
      document.getElementById('btn-lobby-settings').addEventListener('click', sync); sync();
    });
