    /* ---------- v17: 어느 레벨에 어떤 퍼즐이 나오는지 (tools/content/puzzles/make_levels.js 도 이 파일을 그대로 씀) ----------
       장소 200곳 × 10레벨 = 2,000레벨. 1~3 · 4~6 · 7~9번째 판은 서로 다른 퍼즐, 10번째는 보스 판.
       쉬움(ten cut path sum) → 보통(val flip mag, 6번째 장소부터) → 어려움(rot 16 · slide 21 · slab 26번째 장소부터) 순서로 만남.
       diff 는 0(첫 레벨)~1.1(마지막 보스). 어려운 퍼즐은 처음 만나는 곳을 0 으로 다시 셈. */
    const PLAN = (() => {
      const KINDS = ['ten', 'cut', 'path', 'sum', 'val', 'flip', 'mag', 'rot', 'slide', 'slab'], PLACES = 200, LEN = 10;
      const HARD = { rot: 16, slide: 21, slab: 26 }, MID = { val: 6, flip: 8, mag: 10 }, EASY = { ten: 1, cut: 1, path: 2, sum: 3 };
      const FIRST = [null, ['ten', 'cut', 'ten'], ['cut', 'path', 'ten'], ['path', 'sum', 'cut'], ['sum', 'ten', 'path'], ['cut', 'sum', 'ten']];
      const h = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995); return (x ^ x >>> 15) >>> 0; };
      const base = e => Math.pow((e - 1) / (PLACES - 1), 0.8);
      const mix = [null], len = [0], start = [0], kind = [null], diff = [0], pos = [0], idx = [0], cnt = {}, used = {};
      KINDS.forEach(k => { cnt[k] = 0; used[k] = 0; });
      // 아는 퍼즐 가운데 덜 나온 것 (앞 장소의 같은 자리와 겹치지 않게)
      const pick = (e, set, not) => Object.keys(set).filter(k => set[k] <= e && !not.includes(k)).sort((a, b) => used[a] - used[b] || h(`P${e}_${a}`) - h(`P${e}_${b}`))[0];
      for (let e = 1; e <= PLACES; e++) {
        let a = FIRST[e];
        for (let t = 0; !a; t++) {
          const fresh = Object.keys({ ...HARD, ...MID }).find(k => ({ ...HARD, ...MID })[k] === e), old = mix[e - 1], no = t < 8 ? [old[(e + t) % 3]] : [];
          const hard = fresh in HARD || (e > 16 && e <= 30 ? e % 3 === 1 : e > 30 && h(`H${e}`) % 100 < 65);
          const x = pick(e, EASY, no), mid = fresh in MID ? fresh : pick(e, MID, no), y = pick(e, EASY, [...no, x]);
          const c = hard ? [e % 2 && !(fresh in HARD) ? mid : y, fresh in HARD ? fresh : pick(e, HARD, []), x] : e > 30 && h(`M${e}`) % 2 ? [mid, x, pick(e, MID, [mid])] : [x, mid, y];
          if (new Set(c).size === 3 && !c.includes(undefined) && (t > 20 || c.slice().sort().join() !== old.slice().sort().join())) a = c;
        }
        mix.push(a); a.forEach(k => used[k]++);
        const bs = a.filter(k => !(k in HARD) || (e > 100 && k === 'slab')), boss = bs[h(`B${e}`) % bs.length];
        len.push(LEN); start.push((e - 1) * LEN + 1);
        for (let p = 1; p <= LEN; p++) {
          const k = p === LEN ? boss : a[Math.floor((p - 1) / 3)], i = (p - 1) % 3, b0 = k in HARD ? base(HARD[k]) : 0, b = (base(e) - b0) / (1 - b0);
          kind.push(k); pos.push(p); idx.push(cnt[k]++);
          diff.push(p === LEN ? b * 0.95 + 0.15 : Math.max(0, b * 0.93 + [-0.02, 0.02, 0.06][i]));
        }
      }
      return { KINDS, HARD, mix, len, start, kind, diff, pos, idx, cnt, total: PLACES * LEN };
    })();
