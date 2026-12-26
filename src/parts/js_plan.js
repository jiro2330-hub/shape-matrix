    /* ---------- v16: 어느 레벨에 어떤 퍼즐이 나오는지 (tools/content/puzzles/make_boards.js 도 이 파일을 그대로 씀) ----------
       장소마다 주인공 퍼즐 하나, 10곳마다 열 가지가 한 바퀴. 4번째·8번째 판은 앞에서 배운 퍼즐, 마지막 판은 보스 */
    const PLAN = (() => {
      const KINDS = ['slide', 'cut', 'flip', 'slab', 'ten', 'path', 'rot', 'sum', 'val', 'mag'], PLACES = 200;
      const h = s => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); x ^= x >>> 13; x = Math.imul(x, 0x5bd1e995); return (x ^ x >>> 15) >>> 0; };
      const hero = [null], len = [0], start = [0], kind = [null], diff = [0], pos = [0], idx = [0], cnt = {};
      for (let r = 0; r < PLACES / 10; r++) {
        let a = KINDS.slice();
        if (r) for (let t = 0; ; t++) {   // 앞 바퀴의 끝과 겹치지 않게 섞음
          a = KINDS.map(k => [h(`R${r}_${t}_${k}`), k]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
          if (a[0] !== hero[hero.length - 1] && a[0] !== hero[hero.length - 2]) break;
        }
        hero.push(...a);
      }
      let lv = 1;
      for (let e = 1; e <= PLACES; e++) {
        const n = e === 1 ? 6 : e === 2 ? 8 : e <= 60 ? 10 : e <= 130 ? 11 : 12, round = Math.floor((e - 1) / 10) / (PLACES / 10 - 1);
        const known = KINDS.slice(0, Math.min(10, e - 1)).filter(k => k !== hero[e]), mix = {};
        if (e >= 2) mix[4] = known[h(`M4_${e}`) % known.length];
        if (e >= 3 && known.length > 1) { const k = known.filter(x => x !== mix[4]); mix[8] = k[h(`M8_${e}`) % k.length]; }
        len.push(n); start.push(lv);
        for (let p = 1; p <= n; p++, lv++) {
          const k = mix[p] || hero[e], q = (p - 1) / (n - 1);
          kind.push(k); pos.push(p);
          diff.push(mix[p] ? 0.12 + 0.5 * round : Math.min(1, 0.5 * round + 0.5 * q));
          cnt[k] = cnt[k] || 0; idx.push(cnt[k]++);
        }
      }
      return { KINDS, hero, len, start, kind, diff, pos, idx, cnt, total: lv - 1 };
    })();
