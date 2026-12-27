    /* =========================================================================
     * v18: 유적 짓기 — 퍼즐을 풀면 그 장소가 조금씩 되살아나고, 3·6·9번째 판 뒤에는 작업, 보스 뒤에는 머릿돌
     *   장소 자료: src/sites.json (w = 3·6·9번째 판 뒤의 작업. null 이면 작업 없이 넘어감)
     *     dig 문질러 찾기 · probe 유물 자리 추리 · trace 따라 그리기 · euler 한 번에 그리기 · fix 조각 맞추기 · rise 세우기
     *   아직 하지 않은 작업은 state.save.pend.w = [장소, 0~2 또는 3(머릿돌)], 받은 별은 state.save.site[장소] = [별, 별, 별].
     *   지금 모습은 푼 판 수와 pend.w 만으로 정해지므로 예전 기록을 따로 옮기지 않아도 된다.
     *   작업은 하트를 쓰지 않고 언제든 건너뛸 수 있다. 자료가 없는 장소는 예전 그대로다.
     *   그림: assets/sites/<key>_s(밑그림) _p(옅은 풍경) ← tools/content/sites/make_layers.py
     * ========================================================================= */
    const SITES = {}; SITE_DATA.forEach(s => { const e = CHAPTERS.findIndex(c => c.key === s.k) + 1; if (e) SITES[e] = s; });
    var openSite, siteState, siteScene, siteReady, relicOwned, drawRelic, siteBusy = () => false;
    (function () {
      const W = 720, H = 900, $ = id => document.getElementById(id), PI2 = 7;
      const tone = (f, d, at = 0, v = .1) => Sound.tone(f, d, 'triangle', v * .8, at);
      const mk = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
      const rng = n => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
      const poly = (x, P, dx = 0, dy = 0) => { x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0] + dx, p[1] + dy) : x.moveTo(p[0] + dx, p[1] + dy)); x.closePath(); };
      const cen = P => { const a = P.map(p => p[0]), b = P.map(p => p[1]); return [(Math.min(...a) + Math.max(...a)) / 2, (Math.min(...b) + Math.max(...b)) / 2]; };
      const dot = (x, a, b, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(a, b, r, 0, PI2); x.fill(); };

      /* ---- 그림 ---- */
      const IM = {};
      const img = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
      siteReady = function (e) {
        const s = SITES[e];
        if (!IM[e]) IM[e] = Promise.all([img(`assets/wonders2/${s.k}_poster.webp`), img(`assets/sites/${s.k}_s.webp`), img(`assets/sites/${s.k}_p.webp`)]).then(a => {
          if (a.some(i => !i)) { IM[e] = null; return null; }
          return IM[e].v = { c: a[0], s: a[1], p: a[2] };
        });
        return IM[e];
      };
      const lay = e => IM[e] && IM[e].v;

      /* ---- 지금 모습 ---- */
      const pendW = () => ((state.save || {}).pend || {}).w || null;
      siteState = function (e, minus = 0) {
        const s = SITES[e], n = chapterProgress(e) - minus, p = pendW(), on = i => p && p[0] === e && p[1] === i, N = s.P.length, L = PLAN.len[e];
        if (n >= L && !on(3)) return { n, bg: 3, put: N, col: 1400, box: 0 };
        const put = s.w[2] ? (n >= 9 && !on(2) && !minus ? N - 1 : 0) : n < 7 ? 0 : Math.round((N - 1) * (Math.min(n, 9) - 6) / 3);
        return { n, bg: Math.min(3, n / 2), put, col: 0, box: s.w[2] && !put ? Math.max(0, Math.min(3, n - 6)) : 0 };
      };
      // o: { bg 풍경 0~3, put 세운 조각 수, col 색이 번진 반지름, box 도착한 재료 }
      siteScene = function (x, e, o) {
        const s = SITES[e], I = lay(e);
        x.globalAlpha = 1;
        if (o.col >= 1400) { x.drawImage(I.c, 0, 0, W, H); return; }
        x.drawImage(I.s, 0, 0, W, H);
        const h = H * o.bg / 3;
        if (h > 0) {
          x.save(); x.beginPath(); x.rect(0, 0, W, h); x.clip(); x.drawImage(I.p, 0, 0, W, H); x.restore();
          s.P.forEach((P, i) => { if (i >= o.put) { x.save(); poly(x, P); x.clip(); x.drawImage(I.s, 0, 0, W, H); x.restore(); } });
          if (h < H && o.line) { x.fillStyle = 'rgba(255,214,102,.8)'; x.fillRect(0, h - 3, W, 6); }
        }
        for (let i = 0; i < o.put; i++) {
          x.save(); poly(x, s.P[i]); x.clip(); x.drawImage(I.c, 0, 0, W, H);
          for (let j = o.put; j < s.P.length; j++) { x.save(); poly(x, s.P[j]); x.clip(); x.drawImage(I.s, 0, 0, W, H); x.restore(); }
          x.restore();
        }
        for (let i = 1; i <= Math.ceil(o.box || 0); i++) crate(x, i, Math.min(1, o.box - i + 1));
        if (o.col) {
          const c = cen(s.P[s.P.length - 1]);
          x.save(); x.beginPath(); x.arc(c[0], c[1], o.col, 0, PI2); x.clip(); x.drawImage(I.c, 0, 0, W, H); x.restore();
          x.strokeStyle = 'rgba(255,226,130,.9)'; x.lineWidth = 16; x.beginPath(); x.arc(c[0], c[1], o.col, 0, PI2); x.stroke();
        }
      };
      function crate(x, i, a) {
        const cx = 110 + i * 125, cy = 818 - (1 - a) * 150;
        x.globalAlpha = a; x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.ellipse(cx, 862, 60, 11, 0, 0, PI2); x.fill();
        x.fillStyle = '#cdae7e'; x.strokeStyle = '#7d5f38'; x.lineWidth = 5;
        [[-52, 0], [2, 0], [-25, -46]].forEach(([p, q]) => { x.beginPath(); x.rect(cx + p, cy + q, 50, 42); x.fill(); x.stroke(); });
        x.globalAlpha = 1;
      }

      /* ---- 흙 ---- */
      const SOIL = {}, GR = { sand: ['#b58c4a', '#9a7539', '#cfa763', '#7f5e2c'], clay: ['#a0714a', '#875a38', '#bd8a60', '#6d4629'], grass: ['#6f8a4c', '#5b743b', '#8aa562', '#475c2c'], dune: ['#a89a70', '#8d8058', '#c5b88c', '#6f7a4a'], moss: ['#68795a', '#54664a', '#83946f', '#46563c'] };
      function soil(k) {
        if (SOIL[k]) return SOIL[k];
        const c = mk(), x = c.getContext('2d'), G = GR[k], r = rng(77 + k.length * 31);
        x.fillStyle = G[0]; x.fillRect(0, 0, W, H);
        for (let i = 0; i < 900; i++) { x.globalAlpha = .1 + r() * .18; x.fillStyle = G[1 + i % 3]; x.beginPath(); x.ellipse(r() * W, r() * H, 14 + r() * 60, 5 + r() * 16, r() * .5 - .25, 0, PI2); x.fill(); }
        for (let i = 0; i < 380; i++) { const a = r() * W, b = r() * H, q = 2 + r() * 7; x.globalAlpha = .4; x.fillStyle = G[3]; x.beginPath(); x.ellipse(a + 1, b + 2, q, q * .7, 0, 0, PI2); x.fill(); x.globalAlpha = .85; x.fillStyle = G[2]; x.beginPath(); x.ellipse(a, b, q, q * .7, 0, 0, PI2); x.fill(); }
        x.globalAlpha = 1; return SOIL[k] = c;
      }
      const wipe = (x, a, b, r) => { x.globalCompositeOperation = 'destination-out'; const g = x.createRadialGradient(a, b, r * .55, a, b, r); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(a, b, r, 0, PI2); x.fill(); x.globalCompositeOperation = 'source-over'; };

      /* ---- 유물 그림 (사진을 베끼지 않고 새로 그림). 가운데 기준 ±50 ---- */
      drawRelic = function (x, k, i, a, b, z) {
        x.save(); x.translate(a, b); x.scale(z, z); x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#4d3517'; x.lineWidth = 3.5;
        const P = (d, f, w) => { const p = new Path2D(d); if (f) { x.fillStyle = f; x.fill(p); } if (w !== 0) { if (w) x.lineWidth = w; x.stroke(p); x.lineWidth = 3.5; } };
        const O = (cx, cy, r, f, ry = r) => { x.beginPath(); x.ellipse(cx, cy, r, ry, 0, 0, PI2); if (f) { x.fillStyle = f; x.fill(); } x.stroke(); }, B = (cx, cy, r, f = '#3d2a12') => dot(x, cx, cy, r, f);
        const L = '#dcc7a0', D = '#b99a69', R = '#8c3b26', Y = '#f0bd3c', U = '#2f5fa8';
        ({
          gobekli0() { P('M-44 6 C-46 -14 -26 -26 0 -25 C14 -27 24 -22 31 -14 L46 -4 L49 6 L38 10 C30 14 26 14 20 15 L18 30 L8 30 L7 17 L-20 17 L-21 30 L-32 30 L-33 15 C-40 14 -43 12 -44 6 Z', '#c98a68'); P('M-30 -18 C-14 -30 8 -31 20 -24'); P('M20 -23 L18 -34 L30 -20 Z', '#a9603f'); P('M39 9 L43 -1 L46 9', '#fff6e4'); B(31, -6, 3); },
          gobekli1() { P('M-26 -30 C-14 -44 14 -44 26 -30 C32 -10 28 14 18 28 L14 40 L4 35 L-6 41 L-15 34 L-18 28 C-28 14 -32 -10 -26 -30 Z', L); P('M-20 -14 L-6 -14 L-5 12 L5 12 L6 -14 L20 -14', D); B(-13, -5, 4.5); B(13, -5, 4.5); P('M-8 23 L8 23'); },
          gobekli2() { P('M-42 -20 C-42 10 -30 34 0 34 C30 34 42 10 42 -20 Z', L); P('M-42 -20 C-40 -34 40 -34 42 -20 C40 -8 -40 -8 -42 -20 Z', '#8c7146'); P('M-22 8 L-12 20 M10 14 L20 4'); },
          catalhoyuk0() { for (const s of [-1, 1]) { P(`M${s * 20} 34 L${s * 24} 6 C${s * 24} -6 ${s * 30} -12 ${s * 38} -10 C${s * 46} -8 ${s * 47} 2 ${s * 42} 8 L${s * 42} 34 Z`, '#c78a5c'); B(s * 37, -2, 2.4); P(`M${s * 30} -9 L${s * 29} -17 L${s * 36} -11`, '#c78a5c'); } P('M-22 -12 C-32 12 -30 36 0 37 C30 36 32 12 22 -12 C14 -20 -14 -20 -22 -12 Z', '#d9a273'); O(0, -28, 13, '#d9a273'); P('M-20 -8 C-30 0 -34 4 -36 -8 M20 -8 C30 0 34 4 36 -8'); P('M-22 22 C-8 28 8 28 22 22'); P('M-12 -32 C-6 -40 6 -40 12 -32', '#a86f45'); },
          catalhoyuk1() { P('M-30 22 C-34 40 34 40 30 22 Z', '#e9ddc6'); O(0, -4, 34, '#23262c', 32); P('M-20 -14 C-14 -26 0 -30 10 -28', null, 5); x.strokeStyle = '#9fb0c4'; P('M-20 -14 C-14 -26 0 -30 10 -28 M-22 -2 L-20 -6', null, 4); },
          catalhoyuk2() { P('M-16 -2 L16 -2 L20 40 L-20 40 Z', '#ecdcc0'); P('M-14 6 C-44 8 -50 -16 -40 -40 C-36 -18 -26 -8 -10 -10 L10 -10 C26 -8 36 -18 40 -40 C50 -16 44 8 14 6 Z', '#f4ead6'); P('M-19 20 L19 20 M-20 30 L20 30', null, 5); },
          bangudae0() { x.strokeStyle = R; P('M-46 8 C-36 -8 -8 -14 16 -4 C26 0 32 0 36 -4 L38 -18 L43 -8 L50 -12 L45 2 C40 12 16 22 -6 22 C-26 22 -44 18 -46 8 Z', R); P('M-22 -14 C-12 -26 6 -26 16 -16 L24 -24 L23 -12 C12 -10 -8 -8 -22 -14 Z', '#b0573a'); x.strokeStyle = '#ecd9c4'; P('M-36 12 C-24 16 -14 16 -4 14', null, 2.5); B(-34, 4, 2.4, '#ecd9c4'); },
          bangudae1() { x.strokeStyle = R; P('M-24 -4 C-10 -10 10 -8 22 -8 L30 -22 L40 -18 L36 -10 L28 -4 L26 10 L28 34 L22 34 L18 12 L-12 12 L-16 34 L-22 34 L-22 12 C-28 8 -28 0 -24 -4 Z', R, 2.5); P('M30 -22 C26 -32 16 -34 12 -44 M24 -32 L14 -30 M34 -22 C38 -32 34 -40 38 -46 M37 -34 L44 -38', null, 4); },
          bangudae2() { x.strokeStyle = R; P('M-32 -8 C-14 -16 14 -14 24 -14 C32 -22 46 -18 46 -8 C46 2 36 4 30 4 L30 28 L22 28 L18 10 L-14 10 L-20 28 L-28 28 L-28 6 C-38 6 -44 -8 -44 -22', R, 4); x.strokeStyle = '#ecd9c4'; P('M-22 -10 L-20 4 M-12 -13 L-10 6 M-2 -14 L0 6 M8 -14 L10 6 M18 -13 L19 4', null, 3); B(37, -10, 2.4, '#ecd9c4'); },
          newgrange0() { P('M-7 -14 L7 -14 L9 40 L-9 40 Z', '#8fae9a'); P('M-34 -34 C-20 -40 20 -40 34 -34 L34 -12 C20 -8 -20 -8 -34 -12 Z', '#a5c4ae'); O(0, 26, 4, '#4d3517'); P('M-24 -30 C-10 -34 4 -34 14 -32', null, 2.5); },
          newgrange1() { O(-18, 14, 21, '#d8d2c6'); O(22, 18, 17, '#a39a8c'); O(4, -18, 19, '#e9e4d9'); for (const [a1, b1] of [[-24, 7], [17, 12], [-2, -25]]) B(a1, b1, 4, '#fff'); },
          newgrange2() { O(0, 0, 40, Y); O(0, 0, 32, '#f8d467'); P('M-8 24 C-14 14 -10 10 -10 4 C-18 -4 -14 -22 2 -22 C14 -22 16 -10 14 -4 L19 4 L14 6 C14 14 8 16 4 15 L8 24 Z', '#d49a22', 3); P('M-12 -14 L-20 -20 M-14 -7 L-23 -9 M-2 -22 L-6 -29', null, 3); },
          skarabrae0() { P('M-20 -40 C-8 -46 10 -46 20 -40 C28 -30 26 -14 20 -6 C32 2 32 28 24 38 C10 44 -12 44 -24 38 C-32 28 -32 4 -20 -6 C-27 -14 -28 -30 -20 -40 Z', '#ead9b8'); B(-9, -26, 4); B(9, -26, 4); P('M-6 -13 L6 -13', null, 4); B(0, 18, 4); P('M-20 -5 C-8 0 8 0 20 -5', null, 2.5); },
          skarabrae1() { for (const [a1, b1] of [[0, -34], [32, -10], [21, 27], [-21, 27], [-32, -10]]) O(a1, b1, 14, '#a9a294'); O(0, 0, 29, '#c2bbab'); O(0, 0, 13, '#d6cfbf'); P('M-18 -18 L-8 -9 M18 -18 L8 -9 M0 24 L0 14', null, 2.5); },
          skarabrae2() { for (let j = 0; j < 17; j++) { const t = Math.PI * (.1 + j * .8 / 8 * .625 * 2) - Math.PI * .1; O(36 * Math.cos(t * .98 + 1.75), 2 + 34 * Math.sin(t * .98 + 1.75), 6.6, j % 3 ? '#f1e4c6' : '#cfa873'); } P('M-7 34 L7 34 L3 48 L-3 48 Z', '#f6ecd6'); },
          stonehenge0() { P('M-38 40 C-30 10 -14 -10 8 -22 C18 -28 26 -34 30 -46 C38 -36 34 -22 20 -12 C0 0 -18 20 -26 44 C-30 48 -38 46 -38 40 Z', '#d9b988'); P('M-20 8 C-34 6 -42 -4 -44 -16 C-34 -10 -26 -6 -12 -4 Z', '#d9b988'); P('M8 -22 C0 -30 -2 -38 0 -46 C8 -38 14 -32 20 -28', '#d9b988'); },
          stonehenge1() { P('M-24 -36 C-10 -46 10 -46 24 -36 C36 -14 36 14 24 36 C10 46 -10 46 -24 36 C-36 14 -36 -14 -24 -36 Z', '#8d8a88'); x.strokeStyle = '#efe9e0'; P('M-28 -20 C-10 -28 12 -14 30 -22 M-31 -2 C-20 -8 -14 -4 -12 -2 M12 -6 C20 -10 26 -4 32 -6 M-30 20 C-10 12 10 26 28 16', null, 5); x.strokeStyle = '#4d3517'; O(0, 0, 11, '#3b2c1a'); },
          stonehenge2() { O(-14, 10, 28, '#a9a397', 26); O(24, -16, 19, '#c6bfb0', 18); P('M-28 0 L-20 8 M-10 22 L-2 16 M18 -24 L26 -18 M-22 20 L-18 22', null, 3); },
          djoser0() { P('M-30 44 L-30 -4 L30 -4 L30 44 Z', '#c4ab7e'); P('M-22 -6 C-12 -12 12 -12 22 -6 L24 22 L18 44 L-18 44 L-24 22 Z', '#f8f3e6'); P('M-16 -38 C-10 -50 10 -50 16 -38 L27 -6 C18 0 -18 0 -27 -6 Z', '#5b5148'); O(0, -26, 11.5, '#b8764a', 13); P('M-4 -14 L4 -14 L3 2 L-3 2 Z', '#2b2118'); B(-4.5, -29, 2); B(4.5, -29, 2); P('M-20 22 L-4 22 M4 22 L20 22 M0 24 L0 44', null, 3); },
          djoser1() { P('M-38 -38 H38 V38 H-38 Z', '#e6d9bb'); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { x.fillStyle = (r + c) % 2 ? '#2fa59a' : '#43bdb0'; x.beginPath(); x.roundRect(-34 + c * 17.4, -34 + r * 23, 15, 20, 5); x.fill(); x.lineWidth = 2; x.stroke(); } },
          djoser2() { P('M-44 2 C-42 28 -30 38 -12 38 C6 38 14 28 16 2 Z', '#eadfc6'); P('M-44 2 C-40 -7 12 -7 16 2 C12 10 -40 10 -44 2 Z', '#b39f78'); P('M12 -40 L36 -40 L34 -32 C46 -20 44 20 32 38 L18 38 C8 24 8 -20 16 -32 Z', '#f3ead6'); P('M10 -8 C20 -4 30 -12 41 -8 M12 10 C22 14 30 6 40 10', null, 2.5); },
          giza0() { P('M-48 -18 C-46 6 -30 18 0 18 C30 18 44 6 46 -26 C40 -22 40 -4 24 0 L-30 0 C-40 -2 -42 -12 -48 -18 Z', '#a8683a'); P('M-14 -18 L16 -18 L16 0 L-14 0 Z', '#d3a466'); P('M-30 4 L-38 34 M-14 6 L-22 36 M4 6 L-4 36 M20 4 L12 34', null, 3); },
          giza1() { O(-20, 12, 22, '#8b8078'); P('M14 40 L18 0 C6 -4 4 -22 8 -34 M18 0 C32 -2 38 -18 36 -32', null, 9); x.strokeStyle = '#c9743a'; P('M14 40 L18 0 C6 -4 4 -22 8 -34 M18 0 C32 -2 38 -18 36 -32', null, 5); B(-27, 4, 4, '#cfc6bd'); },
          giza2() { P('M-30 -40 L-22 -40 L-20 6 L-30 6 Z', Y); P('M-30 2 H32 V14 H-30 Z', Y); P('M-28 14 L-30 42 L-20 42 L-18 14 Z M20 14 L20 42 L30 42 L30 14 Z', '#d99a24'); P('M-20 -14 H30 V-6 H-20 Z', '#f8d467'); P('M30 -6 L30 2 M-8 -6 L-2 2 L4 -6 L10 2 L16 -6', null, 3); P('M-20 2 H28', null, 5); },
          mohenjodaro0() { P('M-38 42 C-40 12 -26 2 -12 0 L12 0 C28 4 38 14 38 42 Z', '#d8c6a4'); P('M-34 18 C-10 14 10 26 20 42 L-38 42 Z', '#b9603f'); for (const [a1, b1] of [[-24, 28], [-10, 34], [-26, 38]]) B(a1, b1, 3, '#f6ecd6'); P('M-17 -26 C-14 -42 14 -42 17 -26 C20 -8 12 8 0 10 C-12 8 -20 -8 -17 -26 Z', '#e4d3b2'); P('M-13 -4 C-8 0 8 0 13 -4 C12 8 6 12 0 12 C-6 12 -12 8 -13 -4 Z', '#b79f78'); P('M-18 -27 L18 -27', null, 5); B(0, -28, 4, '#f6ecd6'); P('M-11 -17 L-3 -17 M3 -17 L11 -17 M-4 -3 L4 -3', null, 3); },
          mohenjodaro1() { P('M-38 -38 H38 V38 H-38 Z', '#e9e1cf'); P('M-26 -2 C-10 -8 8 -6 16 -8 L20 -16 L32 -14 L30 -6 L24 0 L22 30 L16 30 L14 10 L-14 10 L-18 30 L-24 30 L-24 8 Z', '#a8957a', 2.5); P('M22 -16 C20 -24 26 -28 30 -26', null, 3.5); P('M-28 -28 V-18 M-20 -30 L-14 -18 M-20 -18 L-14 -30 M-4 -29 V-18 M-8 -24 H0 M8 -29 V-18 M14 -29 V-18', null, 3); P('M32 6 V30 M27 6 H37', null, 3); },
          mohenjodaro2() { P('M-34 -8 L30 -14 L34 4 L-32 8 Z', '#c98452'); P('M-26 -8 L-26 -24 M-10 -9 L-10 -26 M6 -11 L6 -27 M22 -13 L22 -29', null, 5); O(-6, 18, 19, '#dba06e'); O(-6, 18, 5, '#8a5430'); P('M32 -4 L48 -10', null, 5); },
          ur0() { P('M-10 2 L38 2 L30 40 L-14 40 Z', '#3a68ae'); P('M-6 10 H34 M-8 20 H32 M-10 30 H31', null, 2.5); P('M-6 2 L-2 -40 M32 2 L40 -44 M-8 -38 L44 -44', null, 6); x.strokeStyle = '#d9c9a0'; P('M4 2 L8 -38 M13 2 L18 -39 M22 2 L28 -40', null, 2); x.strokeStyle = '#4d3517'; P('M-38 -12 C-30 -24 -14 -22 -10 -10 L-16 6 L-26 14 L-36 8 Z', Y); P('M-34 -16 C-42 -24 -40 -34 -34 -38 M-16 -18 C-10 -26 -12 -34 -18 -38', null, 5); P('M-36 8 L-16 6 L-20 32 L-28 36 Z', U); B(-30, -5, 2.6); B(-18, -5, 2.6); },
          ur1() { P('M20 44 L22 -44 M22 -10 L38 -26 M22 -22 L6 -40 M21 14 L40 2', null, 4.5); for (const [a1, b1] of [[38, -28], [5, -42], [22, -46], [42, 0]]) O(a1, b1, 6.5, Y); P('M-26 44 L-20 12 C-30 -2 -22 -22 -8 -26 L2 -20 C6 -8 4 8 -6 16 L-8 44 L-15 44 L-16 24 L-19 44 Z', '#f0e6d0'); P('M0 -14 L18 -20 M0 -4 L18 -2', null, 5); P('M-12 -24 C-16 -38 0 -42 8 -32 L8 -24 L-2 -18 Z', Y); P('M-8 -36 C-14 -44 -20 -42 -24 -48 M0 -38 C-2 -46 -8 -48 -8 -50', null, 4); P('M2 -20 L2 -8 L-6 -12 Z', U, 2); B(0, -30, 2.4); },
          ur2() { P('M-46 -22 L36 -22 L46 26 L-40 26 Z', U); P('M-44 -8 H39 M-42 9 H42', null, 4); for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { const a1 = -34 + c * 13 + r * 2, b1 = -15 + r * 17; B(a1, b1 - 3, 2.8, '#f6ecd6'); x.fillStyle = r === 1 ? '#c25b3f' : '#f6ecd6'; x.fillRect(a1 - 3, b1, 6, 6); } P('M-46 -22 L-50 22 L-40 26', '#24477f'); }
        })[k + i]();
        x.restore();
      };
      const badge = (x, k, i, a, b, r) => { dot(x, a, b, r, 'rgba(255,248,230,.96)'); x.strokeStyle = '#ffcf57'; x.lineWidth = r * .1; x.beginPath(); x.arc(a, b, r, 0, PI2); x.stroke(); drawRelic(x, k, i, a, b, r / 68); };

      /* ---- 화면 ---- */
      let S = null, WK = null, raf = 0, last = 0;
      siteBusy = () => !!S;
      const ctx = () => $('site-cv').getContext('2d');
      const say = h => { const m = $('site-msg'); m.innerHTML = h; };
      const live = h => { const el = $('site-live'); if (el && el._h !== h) { el._h = h; el.innerHTML = h; } };
      const deco = (e, i) => SITES[e].w[i];
      const starsOf = e => ((state.save.site || {})[e] || []);
      // 앞의 세 판을 별 3개로 풀었으면 작업이 조금 쉬워짐
      const skill = (e, i) => { let n = 0; for (let p = i * 3; p < i * 3 + 3; p++) { const r = state.save.clearedLevels[PLAN.start[e] + p]; if (r && r.stars >= 3) n++; } return n; };
      const INFO = {
        dig: s => [s.name0 || '흙 걷어 내기', (s.say0 || '이곳에서 실제로 나온 유물 3점을 찾으세요. 흙을 문지르면 걷혀요.') + ' 테두리가 금빛이 되면 가까이 있어요.'],
        probe: () => ['유물 자리 찾기', '숫자는 그 줄에 묻힌 칸 수예요. 위의 모양대로 묻혀 있고, 유물끼리는 대각선으로도 붙지 않아요.'],
        trace: s => s.dots === 'whale' ? ['고래 새기기', '빛나는 점을 따라 바위에 고래를 새기세요. 손을 떼지 않으면 별을 더 받아요.'] : ['나선 새기기', '빛나는 점을 따라 돌에 나선을 새기세요. 손을 떼지 않으면 별을 더 받아요.'],
        euler: () => ['설계도 그리기', '선을 하나도 빠뜨리지 않고, 같은 선을 두 번 지나지 않게 한 번에 그리세요.'],
        fix: (s, e) => ['조각 맞추기', `${josa(s.made, '을', '를')} 되살려요. 조각을 끌어다 제자리에 놓으세요.${e >= 7 ? ' 톡 누르면 돌아가요.' : ''}`],
        rise: () => ['세우기', '금빛 자리 위에 왔을 때 화면을 누르세요.'],
        fin: s => ['머릿돌 올리기', `${josa(s.last, '을', '를')} 금빛 자리까지 끌어다 놓으세요.`]
      };
      const info = (e, i) => INFO[i === 3 ? 'fin' : deco(e, i)](SITES[e], e);
      function draw() { if (S && lay(S.e)) { const x = ctx(); x.setTransform(1, 0, 0, 1, 0, 0); siteScene(x, S.e, siteState(S.e)); } }
      function stop() { cancelAnimationFrame(raf); raf = 0; WK = null; }
      function shut() { stop(); S = null; $('modal-site').classList.add('hidden'); }
      openSite = function (e, i, done) {
        stop(); const pw = pendW(); S = { e, i, done, first: !!pw && pw[0] === e && pw[1] === i };
        const me = S, fin = () => { if (S !== me) return; shut(); finishW(e, i, 0); done && done(); };
        $('site-name').textContent = getEraMeta(eraStart(e)).baseName;
        paintPlace(getEraMeta(eraStart(e)));
        say(''); $('modal-site').classList.remove('hidden');
        const c = ctx(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
        siteReady(e).then(v => { if (S !== me) return; if (!v) return fin(); draw(); panel(); });
      };
      function panel() {
        const { e, i } = S, t = info(e, i), k = i < 3 ? skill(e, i) : 0;
        if (i === 3) { say(`<b>${t[0]}</b><p>${t[1]}</p><div class="site-bt"><button class="site-txt" id="site-skip">건너뛰기</button></div>`); $('site-skip').onclick = skip; run('fin'); return; }
        say(`<b>${t[0]}</b><p>${t[1]}${k ? ` 별 3개로 푼 판이 ${k}개 있어서 조금 쉬워졌어요.` : ''}</p><div class="site-bt"><button class="btn btn-ink" id="site-go">작업 시작</button><button class="site-txt" id="site-skip">${S.first ? '건너뛰기' : '돌아가기'}</button></div>`);
        $('site-go').onclick = () => { Sound.click(); say(`<b>${t[0]}</b><p id="site-live"></p><div id="site-wb"></div>`); run(deco(e, i)); };
        $('site-skip').onclick = skip;
      }
      // 끝난 작업 기록 (골드는 처음 한 번만)
      function finishW(e, i, st) {
        const s = state.save, p = s.pend || {}; let g = 0;
        if (i < 3 && st && s.site && s.site[e]) s.site[e][i] = Math.max(s.site[e][i], st);
        if (p.w && p.w[0] === e && p.w[1] === i) { delete p.w; if (i < 3) { const a = (s.site || (s.site = {}))[e] || (s.site[e] = [0, 0, 0]); a[i] = Math.max(a[i], st); g = st * 20; s.coins += g; } }
        persistSave(); return g;
      }
      function skip() { const { e, i, done } = S; Sound.click(); shut(); finishW(e, i, 0); done && done(); }
      function endW(st, msg) {
        const w = WK; if (!w || w.over) return; w.over = 1;
        const { e, i } = S, g = finishW(e, i, st), rel = i === 0 && ['dig', 'probe'].includes(deco(e, 0));
        [523, 659, 784, 1047].forEach((f, q) => tone(f, .32, q * .1, .1));
        const nx = PLAN.start[e] + chapterProgress(e);
        const re = !S.first;
        say(`<div class="site-stars" role="img" aria-label="별 ${st}개">${[1, 2, 3].map(q => `<i class="${q <= st ? 'on' : ''}">★</i>`).join('')}</div><b class="mid">${msg}</b><p class="mid">${re ? '다시 하는 작업이라 골드는 없어요.' : `${g}골드를 받았어요.${rel ? ' 유물은 박물관에 넣어 뒀어요.' : ''}`}</p><div class="site-bt"><button class="btn btn-ink" id="site-next">${re ? '돌아가기' : nx <= PLAN.start[e] + 9 ? `레벨 ${nx} 시작` : '계속하기'}</button></div>`);
        $('site-next').onclick = () => { const d = S.done; Sound.click(); shut(); d ? d() : showScreen('lobby'); };
      }

      /* ---- 작업 공통 ---- */
      function run(k) {
        stop(); const e = S.e;
        const w = WK = { e, s: SITES[e], L: lay(e), sk: S.i < 3 ? skill(e, S.i) : 0, t: (e - 1) / 9, k, ps: [], rg: [], over: 0, age: 0, t0: performance.now() };
        w.down = w.move = w.up = () => { }; w.tick = () => { };
        ({ dig, probe, trace, euler, fix, rise, fin })[k](w);
        last = performance.now(); raf = requestAnimationFrame(loop);
      }
      function loop(n) { const w = WK; if (!w) return; const dt = Math.max(0, Math.min(.034, (n - last) / 1000)); last = n; step(dt); if (WK === w) raf = requestAnimationFrame(loop); }
      function step(dt) {
        const w = WK; if (!w) return; const x = ctx(); w.age += dt; w.tick(dt); if (WK !== w) return;
        x.setTransform(1, 0, 0, 1, 0, 0); w.draw(x);
        w.ps = w.ps.filter(p => (p.l -= dt) > 0); w.rg = w.rg.filter(p => (p.l -= dt * 1.8) > 0);
        for (const p of w.ps) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; x.globalAlpha = Math.min(1, p.l * 2.5); dot(x, p.x, p.y, p.r, p.c); }
        for (const p of w.rg) { x.globalAlpha = p.l; x.strokeStyle = '#ffd257'; x.lineWidth = 12 * p.l + 2; x.beginPath(); x.arc(p.x, p.y, p.r * (1.5 - p.l), 0, PI2); x.stroke(); }
        x.globalAlpha = 1;
      }
      const dust = (w, x, y, n, c) => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = 150 * (.3 + Math.random()); w.ps.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, r: 6 * (.4 + Math.random() * .8), c, l: .3 + Math.random() * .4 }); } };
      const ring = (w, x, y, r = 90) => w.rg.push({ x, y, r, l: 1 });

      /* 1. 문질러 찾기 */
      function dig(w) {
        const s = w.s, moss = s.soil === 'moss', R = 52 + w.sk * 8, cov = mk(), cx = cov.getContext('2d'), so = soil(s.soil), r = rng(5 + w.e * 13), base = mk(), bx = base.getContext('2d'), heaps = [];
        cx.drawImage(so, 0, 0);
        w.f = s.at.map(([a, b]) => ({ x: a, y: b, q: 0, t: 0 }));
        // 앞의 퍼즐로 걷힌 곳. 유물 자리와 비슷한 흙더미 몇 곳은 남겨 둠
        const nh = 2 + Math.round(w.t * 4);
        for (let t = 0; heaps.length < nh && t < 400; t++) { const a = 90 + r() * 540, b = 110 + r() * 700; if ([...w.f, ...heaps].every(f => Math.hypot(f.x - a, f.y - b) > 190)) heaps.push({ x: a, y: b }); }
        for (let i = 0; i < 90; i++) { const a = r() * W, b = r() * H; if ([...w.f, ...heaps].every(f => Math.hypot(f.x - a, f.y - b) > 175)) wipe(cx, a, b, 80); }
        if (moss) { bx.drawImage(w.L.p, 0, 0, W, H); s.P.forEach(P => { bx.save(); poly(bx, P); bx.clip(); bx.drawImage(w.L.c, 0, 0, W, H); bx.restore(); }); } else siteScene(bx, w.e, { bg: 1, put: 0, col: 0 });
        w.len = 0; w.cd = 0; w.at = null; w.nt = 0;
        const rub = (a, b, tap) => {
          wipe(cx, a, b, R);
          w.f.forEach((f, i) => {
            if (f.q >= 1 || Math.hypot(a - f.x, b - f.y) > R + 10) return;
            f.q += tap && f.q > 0 ? 1 : .15 + w.sk * .02;   // 드러난 유물은 톡 눌러도 찾아짐
            if (f.q >= 1) {
              f.t = .001; w.nm = s.it[i]; w.nt = 6; ring(w, f.x, f.y, 110); tone(660 + i * 90, .2, 0, .11); tone(990 + i * 90, .25, .08, .09);
              if (w.f.every(z => z.q >= 1)) { w.fin = 1; setTimeout(() => WK === w && endW(w.len < 3600 ? 3 : w.len < 6200 ? 2 : 1, `${s.unit || '유물'} 3점을 모두 찾았어요`), 3400); }
            }
          });
        };
        w.down = (a, b) => { if (w.fin) return; w.at = [a, b]; rub(a, b, 1); };
        w.up = () => { w.at = null; };
        w.move = (a, b) => {
          if (!w.at || w.fin) return;
          const [p, q] = w.at, d = Math.hypot(a - p, b - q), n = Math.max(1, Math.ceil(d / 18));
          for (let i = 1; i <= n; i++) rub(p + (a - p) * i / n, q + (b - q) * i / n);
          w.len += d; w.at = [a, b];
          if (w.cd <= 0) { w.cd = .08; tone(130 + Math.random() * 60, .05, 0, .05); dust(w, a, b, 4, GR[s.soil][0]); }
        };
        w.tick = dt => {
          w.cd -= dt; w.nt -= dt; w.f.forEach(f => { if (f.t) f.t = Math.min(1, f.t + dt * 2); });
          const n = w.f.filter(f => f.q >= 1).length;
          live(w.nt > 0 ? `<b>${w.nm[0]}</b> ${w.nm[1]}` : `${info(w.e, 0)[1]} <b>${n} / 3</b>`);
        };
        w.draw = x => {
          x.drawImage(base, 0, 0);
          if (!moss) w.f.forEach((f, i) => { if (f.q < 1) drawRelic(x, s.k, i, f.x, f.y, .9); });
          x.drawImage(cov, 0, 0);
          w.f.forEach((f, i) => { if (f.q >= 1) badge(x, s.k, i, f.x, f.y, 72 * (1 + Math.sin(Math.min(1, f.t) * 3.14) * .4)); });
          if (w.at) { const d = Math.min(...w.f.filter(f => f.q < 1).map(f => Math.hypot(f.x - w.at[0], f.y - w.at[1])), 9999); x.strokeStyle = d < 170 ? `rgba(255,206,70,${1.1 - d / 200})` : 'rgba(255,255,255,.6)'; x.lineWidth = d < 170 ? 14 : 6; x.beginPath(); x.arc(...w.at, R, 0, PI2); x.stroke(); }
        };
      }

      /* 2. 유물 자리 찾기: 줄마다 적힌 칸 수로 추리 (답이 하나뿐인 판만) */
      const PB = [{ N: 5, P: [[0, 1, 5, 6], [22, 23, 24], [4, 9]] }, { N: 5, P: [[0, 1, 5, 6], [16, 17, 18, 21], [3, 8]] }, { N: 5, P: [[10, 11, 12], [19, 22, 23, 24], [3, 4, 9]] }, { N: 5, P: [[3, 4, 8, 9], [0, 5, 10, 11], [19, 23, 24]] }, { N: 6, P: [[7, 8, 13, 14], [25, 26, 27, 31], [23, 29, 35]] }];
      function probe(w) {
        const s = w.s, q = PB[s.board], n = q.N, C = Math.min(104, 600 / (n + .9)), ox = (W - C * (n + .8)) / 2, oy = 225, own = {}, Q = [...Array(n).keys()], CH = 3;
        q.P.forEach((P, i) => P.forEach(c => { own[c] = i; }));
        const rs = Q.map(r => Q.filter(c => own[r * n + c] != null).length), cs = Q.map(c => Q.filter(r => own[r * n + c] != null).length);
        Object.assign(w, { st: Array(n * n).fill(0), miss: 0, mk: 0, nt: 0, sh: 0, q });
        const got = i => q.P[i].every(c => w.st[c] === 1), mid = i => { const P = q.P[i]; return [ox + (P.reduce((v, c) => v + c % n + .5, 0) / P.length) * C, oy + (P.reduce((v, c) => v + Math.floor(c / n) + .5, 0) / P.length) * C]; };
        for (let i = 0; i < Math.min(2, w.sk); i++) w.st[q.P[i][0]] = 1;
        const bt = () => { $('site-wb').innerHTML = `<div class="site-seg"><button class="${w.mk ? '' : 'on'}" id="site-m0">파기</button><button class="${w.mk ? 'on' : ''}" id="site-m1">빈칸 표시</button></div>`; $('site-m0').onclick = () => { w.mk = 0; bt(); }; $('site-m1').onclick = () => { w.mk = 1; bt(); }; };
        bt();
        const end = (st, m) => { w.fin = 1; $('site-wb').innerHTML = ''; setTimeout(() => WK === w && endW(st, m), 3000); };
        w.down = (a, b) => {
          if (w.over || w.fin) return;
          const c = Math.floor((a - ox) / C), r = Math.floor((b - oy) / C); if (c < 0 || r < 0 || c >= n || r >= n) return;
          const i = r * n + c, X = ox + (c + .5) * C, Y = oy + (r + .5) * C;
          if (w.st[i] === 1 || w.st[i] === 3) return;
          if (w.mk) { w.st[i] = w.st[i] === 2 ? 0 : 2; tone(380, .05); return; }
          if (w.st[i] === 2) return;
          if (own[i] != null) {
            w.st[i] = 1; dust(w, X, Y, 8, GR[s.soil][0]); tone(300, .08, 0, .13);
            const o = own[i]; if (got(o)) { w.nm = s.it[o]; w.nt = 6; ring(w, ...mid(o), C * 1.6); tone(660 + o * 90, .2, 0, .11); tone(990 + o * 90, .25, .08, .09); }
            if (q.P.every((_, z) => got(z))) end(w.miss ? w.miss > 1 ? 1 : 2 : 3, '유물 3점을 모두 찾았어요');
          } else { w.st[i] = 3; w.miss++; w.sh = 1; tone(140, .25, 0, .12); if (w.miss >= CH) { q.P.flat().forEach(z => { w.st[z] = 1; }); end(1, '기회는 다 썼지만 유물은 무사해요'); } }
        };
        w.tick = dt => { w.sh = Math.max(0, w.sh - dt * 3); w.nt -= dt; live(w.nt > 0 ? `<b>${w.nm[0]}</b> ${w.nm[1]}` : `${info(w.e, 0)[1]} <b>기회 ${CH - w.miss}번</b>`); };
        w.draw = x => {
          x.save(); if (w.sh) x.translate(Math.sin(w.sh * 30) * 9 * w.sh, 0);
          x.drawImage(soil(s.soil), 0, 0); x.fillStyle = 'rgba(40,28,10,.42)'; x.fillRect(-20, 0, W + 40, H);
          let px = 120; const pw = q.P.map(P => { const a = P.map(c => c % n); return Math.max(...a) - Math.min(...a) + 1; }), tw = pw.reduce((v, p) => v + p * 30 + 44, -44); px = (W - tw) / 2;
          q.P.forEach((P, i) => { const x0 = Math.min(...P.map(c => c % n)), y0 = Math.min(...P.map(c => Math.floor(c / n))); P.forEach(c => { x.fillStyle = got(i) ? '#ffd257' : '#fff3d9'; x.beginPath(); x.roundRect(px + (c % n - x0) * 30, 105 + (Math.floor(c / n) - y0) * 30, 27, 27, 6); x.fill(); }); px += pw[i] * 30 + 44; });
          for (let i = 0; i < n * n; i++) {
            const a = ox + (i % n) * C, b = oy + Math.floor(i / n) * C, z = w.st[i], g = z === 1 && got(own[i]);
            x.fillStyle = g ? '#ffd257' : z === 1 ? '#f6e8c6' : z === 3 ? '#5d4a2c' : '#d9bd86'; x.beginPath(); x.roundRect(a + 3, b + 3, C - 6, C - 6, 14); x.fill();
            if (z === 2) dot(x, a + C / 2, b + C / 2, C * .1, '#5b421c');
            if (z === 3) { x.strokeStyle = '#f0a48f'; x.lineWidth = 7; x.beginPath(); x.moveTo(a + C * .34, b + C * .34); x.lineTo(a + C * .66, b + C * .66); x.moveTo(a + C * .66, b + C * .34); x.lineTo(a + C * .34, b + C * .66); x.stroke(); }
            if (z === 1 && !g) dot(x, a + C / 2, b + C / 2, C * .2, '#a07d43');
          }
          q.P.forEach((_, i) => { if (got(i)) badge(x, s.k, i, ...mid(i), C * .74); });
          x.font = `800 ${Math.round(C * .44)}px Pretendard,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
          const num = (L, t, a, b) => { x.fillStyle = L.filter(c => w.st[c] === 1).length === t ? '#ffd257' : '#fff'; x.fillText(t, a, b); };
          Q.forEach(k => { num(Q.map(c => k * n + c), rs[k], ox + (n + .4) * C, oy + (k + .52) * C); num(Q.map(r => r * n + k), cs[k], ox + (k + .5) * C, oy + (n + .42) * C); });
          x.restore();
        };
      }

      /* 3. 따라 새기기 */
      const DOTS = {
        whale: { close: 1, q: [[110, 440], [150, 372], [240, 325], [350, 308], [460, 330], [545, 380], [600, 392], [632, 320], [660, 385], [688, 455], [610, 445], [525, 500], [430, 545], [385, 610], [345, 560], [240, 552], [150, 515]] },
        spiral: { close: 0, q: [...Array(34).keys()].map(i => { const t = i / 33, a = Math.sqrt(t) * Math.PI * 5.2 + .6, r = 26 + 232 * Math.sqrt(t); return [360 + r * Math.cos(a), 450 + r * Math.sin(a)]; }) }
      };
      const rock = {};
      function slab(k) {
        if (rock[k]) return rock[k]; const c = mk(), x = c.getContext('2d'), r = rng(19), G = k === 'whale' ? ['#8d7460', '#7b6350', '#a08871'] : ['#a7a397', '#949084', '#bcb8ac'];
        x.fillStyle = G[0]; x.fillRect(0, 0, W, H);
        for (let i = 0; i < 700; i++) { x.globalAlpha = .12 + r() * .16; x.fillStyle = G[1 + i % 2]; x.beginPath(); x.ellipse(r() * W, r() * H, 8 + r() * 50, 4 + r() * 14, r() * 3, 0, PI2); x.fill(); }
        x.globalAlpha = .3; x.strokeStyle = '#3b2e22'; x.lineWidth = 4; for (let i = 0; i < 6; i++) { let a = r() * W, b = r() * H; x.beginPath(); x.moveTo(a, b); for (let j = 0; j < 4; j++) x.lineTo(a += r() * 60 - 30, b += 30 + r() * 50); x.stroke(); }
        x.globalAlpha = 1; return rock[k] = c;
      }
      function trace(w) {
        const k = w.s.dots, { q: Q, close } = DOTS[k], n = Q.length, N = close ? n + 1 : n, R = 36 + w.sk * 6;
        Object.assign(w, { i: 0, on: 0, lift: 0, at: null, fade: 0, Q });
        const hit = (a, b) => {
          while (w.i < N) {
            const q = Q[w.i % n]; if (Math.hypot(a - q[0], b - q[1]) > R) break;
            tone(392 * Math.pow(1.0595, w.i % 20), .12, 0, .09); dust(w, q[0], q[1], 5, k === 'whale' ? '#c9b29c' : '#e3dfd4'); w.i++;
            if (w.i >= N) { w.fade = .001; w.on = 0; ring(w, 360, 450, 330); setTimeout(() => WK === w && endW(w.lift < 1 ? 3 : w.lift < 4 ? 2 : 1, k === 'whale' ? '고래를 새겼어요' : '나선을 새겼어요'), 1600); }
          }
        };
        w.down = (a, b) => { if (w.fade) return; const q = Q[Math.max(0, w.i - 1) % n], z = Q[w.i % n]; if (Math.min(Math.hypot(a - q[0], b - q[1]), Math.hypot(a - z[0], b - z[1])) > R * 2) return; w.on = 1; w.at = [a, b]; hit(a, b); };
        w.move = (a, b) => { if (!w.on) return; const [p, q] = w.at, m = Math.max(1, Math.ceil(Math.hypot(a - p, b - q) / 12)); for (let i = 1; i <= m && w.on; i++) hit(p + (a - p) * i / m, q + (b - q) * i / m); w.at = [a, b]; };
        w.up = () => { if (w.on) { w.on = 0; if (!w.fade && w.i > 1) w.lift++; } };
        w.tick = dt => { if (w.fade) w.fade = Math.min(1, w.fade + dt * 1.2); live(`${info(w.e, 1)[1]} <b>${Math.min(w.i, N)} / ${N}</b>`); };
        w.draw = x => {
          x.drawImage(slab(k), 0, 0); x.lineCap = x.lineJoin = 'round';
          const path = m => { x.beginPath(); for (let i = 0; i < m; i++) { const q = Q[i % n]; i ? x.lineTo(...q) : x.moveTo(...q); } };
          if (!w.fade) { x.setLineDash([3, 15]); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 5; path(N); x.stroke(); x.setLineDash([]); }
          if (w.fade && k === 'whale') { x.globalAlpha = w.fade * .8; x.fillStyle = '#7c2f1c'; path(N); x.fill(); x.fill(new Path2D('M250 300 C290 246 380 244 420 286 L456 262 L450 300 C400 318 300 316 250 300 Z')); x.globalAlpha = w.fade; dot(x, 185, 425, 9, '#e8d3bd'); x.globalAlpha = 1; }
          if (w.i) { path(Math.min(w.i, N)); if (w.on) x.lineTo(...w.at); x.strokeStyle = k === 'whale' ? '#5f2314' : '#55524a'; x.lineWidth = 17; x.stroke(); x.strokeStyle = w.fade ? 'rgba(255,240,210,.35)' : '#ffd257'; x.lineWidth = 6; x.stroke(); }
          if (!w.fade) { for (let i = w.i; i < n; i++) dot(x, Q[i][0], Q[i][1], 8, '#fff'); const q = Q[w.i % n], a = .5 + .5 * Math.sin(w.age * 6); dot(x, q[0], q[1], 13 + a * 5, '#ffd257'); x.strokeStyle = 'rgba(255,210,87,.8)'; x.lineWidth = 5; x.beginPath(); x.arc(q[0], q[1], 26 + a * 10, 0, PI2); x.stroke(); }
        };
      }

      /* 4. 한 번에 그리기 (홀수 갈래가 두 곳뿐이라 반드시 그려짐) */
      function zig() {
        const V = [], E = [], y = [770, 630, 490, 350], h = [310, 245, 180, 115];
        y.forEach((b, i) => V.push([360 - h[i], b], [360 + h[i], b])); V.push([360, 235]);
        for (let i = 0; i < 3; i++) { const a = i * 2; E.push([a, a + 2], [a + 1, a + 3], [a, a + 3], [a + 1, a + 2]); }
        E.push([0, 1], [6, 7], [6, 8], [7, 8]); return { V, E };
      }
      function euler(w) {
        const { V, E } = zig(), odd = V.map((_, i) => i).filter(i => E.filter(z => z.includes(i)).length % 2);
        Object.assign(w, { pa: [], us: [], rs: 0, on: 0, at: null, fade: 0, V, E, odd });
        const ed = (a, b) => E.findIndex((z, i) => !w.us.includes(i) && z.includes(a) && z.includes(b)), nd = (a, b) => { let k = -1, m = 50; V.forEach((v, i) => { const d = Math.hypot(v[0] - a, v[1] - b); if (d < m) { m = d; k = i; } }); return k; };
        $('site-wb').innerHTML = '<button class="btn btn-line site-re" id="site-re">처음부터 그리기</button>';
        $('site-re').onclick = () => { if (w.fade || !w.us.length) return; w.pa = []; w.us = []; w.rs++; tone(240, .1); };
        const visit = i => {
          if (i < 0 || w.fade) return; const L = w.pa[w.pa.length - 1];
          if (L == null) { w.pa = [i]; tone(392, .1); return; } if (i === L) return;
          const k = ed(L, i);
          if (k < 0) { if (w.pa.length > 1 && i === w.pa[w.pa.length - 2]) { w.pa.pop(); w.us.pop(); tone(300, .06); } return; }
          w.us.push(k); w.pa.push(i); tone(392 * Math.pow(1.0595, w.us.length % 20), .1, 0, .09);
          if (w.us.length === E.length) { w.fade = .001; w.on = 0; $('site-wb').innerHTML = ''; ring(w, 360, 480, 330); setTimeout(() => WK === w && endW(w.rs < 2 ? 3 : w.rs < 4 ? 2 : 1, '설계도를 완성했어요'), 1700); }
        };
        w.down = (a, b) => { if (w.fade) return; const i = nd(a, b); if (i < 0) return; if (!w.us.length) w.pa = []; w.on = 1; w.at = [a, b]; visit(i); };
        w.move = (a, b) => { if (!w.on) return; w.at = [a, b]; visit(nd(a, b)); };
        w.up = () => { w.on = 0; };
        w.tick = dt => { if (w.fade) w.fade = Math.min(1, w.fade + dt); const L = w.pa[w.pa.length - 1], st = L != null && w.us.length && !w.fade && !E.some((z, i) => !w.us.includes(i) && z.includes(L)); live(st ? '<b>더 갈 수 있는 선이 없어요.</b> 왔던 길을 되짚거나 처음부터 그려 보세요.' : `${info(w.e, 1)[1]}${w.rs || w.sk ? ' <b>금빛 점에서 시작해 보세요.</b>' : ''} <b>${w.us.length} / ${E.length}</b>`); };
        w.draw = x => {
          x.fillStyle = '#1b3f63'; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(214,230,250,.13)'; x.lineWidth = 2; for (let i = 0; i <= H; i += 60) { x.beginPath(); x.moveTo(0, i); x.lineTo(W, i); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); }
          if (w.fade) { x.globalAlpha = w.fade; x.drawImage(w.L.s, 0, 0, W, H); x.globalAlpha = 1 - w.fade * .9; } x.lineCap = 'round';
          E.forEach((z, i) => { const u = w.us.includes(i); x.strokeStyle = u ? '#ffd257' : 'rgba(214,230,250,.6)'; x.lineWidth = u ? 14 : 7; x.beginPath(); x.moveTo(...V[z[0]]); x.lineTo(...V[z[1]]); x.stroke(); });
          const L = w.pa[w.pa.length - 1]; if (w.on && L != null) { x.strokeStyle = 'rgba(255,210,87,.7)'; x.lineWidth = 9; x.beginPath(); x.moveTo(...V[L]); x.lineTo(...w.at); x.stroke(); }
          V.forEach((v, i) => { const hi = !w.us.length && (w.rs || w.sk) && odd.includes(i), c = i === L; dot(x, v[0], v[1], c ? 23 : 17, c || hi ? '#ffd257' : '#e6f0fc'); if (c || hi) { x.strokeStyle = 'rgba(255,210,87,.8)'; x.lineWidth = 5; x.beginPath(); x.arc(v[0], v[1], 33 + 5 * Math.sin(w.age * 6), 0, PI2); x.stroke(); } });
          x.globalAlpha = 1;
        };
      }

      /* 5. 조각 맞추기: 직접 그린 유물을 조각내서 맞춤. 그림 자리는 (150,170)~(570,730) */
      const BX = [150, 170, 570, 730];
      const ART = {
        mural(x) {   // 붉은 소와 사냥꾼 벽화
          x.fillStyle = '#ecdcc0'; x.fillRect(150, 170, 420, 560); x.fillStyle = '#a8402a'; x.fillRect(150, 170, 420, 46); x.fillRect(150, 684, 420, 46);
          x.fillStyle = '#ecdcc0'; for (let i = 0; i < 7; i++) { x.beginPath(); x.moveTo(150 + i * 60, 216); x.lineTo(180 + i * 60, 178); x.lineTo(210 + i * 60, 216); x.fill(); x.beginPath(); x.moveTo(150 + i * 60, 684); x.lineTo(180 + i * 60, 722); x.lineTo(210 + i * 60, 684); x.fill(); }
          x.fillStyle = '#9c3522'; x.fill(new Path2D('M215 470 C205 390 270 350 350 358 C410 352 450 340 472 362 L500 350 C520 372 512 402 492 416 L470 426 C462 470 452 486 448 500 L452 572 L426 572 L418 505 L300 508 L288 572 L262 572 L262 498 C240 500 222 492 215 470 Z'));
          x.strokeStyle = '#9c3522'; x.lineCap = 'round'; x.lineWidth = 13; x.beginPath(); x.moveTo(486, 358); x.bezierCurveTo(478, 320, 500, 296, 524, 292); x.moveTo(506, 362); x.bezierCurveTo(520, 340, 540, 336, 552, 320); x.moveTo(217, 440); x.bezierCurveTo(190, 470, 196, 510, 186, 540); x.stroke();
          x.strokeStyle = x.fillStyle = '#4a2a1c'; x.lineWidth = 9; [[205, 270, 1], [300, 262, -1], [400, 268, 1], [225, 620, 1], [340, 628, -1], [470, 620, 1]].forEach(([a, b, d]) => { dot(x, a, b - 24, 10, '#4a2a1c'); x.beginPath(); x.moveTo(a, b - 14); x.lineTo(a, b + 12); x.lineTo(a - 14, b + 38); x.moveTo(a, b + 12); x.lineTo(a + 14, b + 38); x.moveTo(a - 22, b + 6 * d); x.lineTo(a, b - 4); x.lineTo(a + 24, b - 10 * d); x.stroke(); });
        },
        dresser(x) {   // 돌 선반장
          x.fillStyle = '#b9ab8c'; x.fillRect(150, 170, 420, 560); const r = rng(4); x.strokeStyle = '#7d705a'; x.lineWidth = 4;
          for (let j = 0; j < 14; j++) { let a = 150 - r() * 50; while (a < 570) { const w = 50 + r() * 60; x.fillStyle = ['#c4b697', '#aa9c7d', '#b7a98a'][Math.floor(r() * 3)]; x.fillRect(a, 170 + j * 40, w, 40); x.strokeRect(a, 170 + j * 40, w, 40); a += w; } }
          const S1 = (a, b, w, h) => { x.fillStyle = '#ded3b8'; x.strokeStyle = '#5c4d36'; x.lineWidth = 7; x.beginPath(); x.roundRect(a, b, w, h, 7); x.fill(); x.stroke(); };
          x.fillStyle = 'rgba(50,38,20,.45)'; x.fillRect(200, 330, 320, 330); [[195, 440, 30, 230], [345, 440, 30, 230], [495, 440, 30, 230], [195, 320, 30, 120], [345, 320, 30, 120], [495, 320, 30, 120]].forEach(q => S1(...q)); S1(175, 425, 370, 30); S1(175, 300, 370, 30);
          const pot = (a, b, c) => { x.fillStyle = c; x.strokeStyle = '#4d3517'; x.lineWidth = 6; const p = new Path2D(`M${a - 26} ${b - 62} L${a + 26} ${b - 62} C${a + 44} ${b - 30} ${a + 30} ${b} ${a + 20} ${b} L${a - 20} ${b} C${a - 30} ${b} ${a - 44} ${b - 30} ${a - 26} ${b - 62} Z`); x.fill(p); x.stroke(p); x.lineWidth = 4; x.beginPath(); x.moveTo(a - 34, b - 36); for (let i = 1; i < 6; i++) x.lineTo(a - 34 + i * 13.6, b - (i % 2 ? 24 : 38)); x.stroke(); };
          pot(285, 424, '#c98452'); pot(440, 424, '#a86b41'); pot(260, 298, '#b9764a'); x.save(); x.translate(440, 262); drawRelic(x, 'skarabrae', 1, 0, 0, .75); x.restore(); drawRelic(x, 'skarabrae', 0, 285, 612, 1); x.fillStyle = '#4b3a22'; pot(440, 660, '#d49a66');
        },
        tiles(x) {   // 푸른 타일 벽과 문
          x.fillStyle = '#e4d5b2'; x.fillRect(150, 170, 420, 560); const r = rng(8);
          for (let j = 0; j < 13; j++) for (let i = 0; i < 13; i++) { const a = 160 + i * 31, b = 180 + j * 42; x.fillStyle = ['#2b9c96', '#37b0a6', '#4fc3b4', '#238a8c'][Math.floor(r() * 4)]; x.beginPath(); x.roundRect(a, b, 26, 36, 8); x.fill(); x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(a + 5, b + 5, 5, 24); }
          x.fillStyle = '#ead9b4'; x.strokeStyle = '#7a5c30'; x.lineWidth = 8; x.beginPath(); x.rect(255, 300, 210, 430); x.fill(); x.stroke(); x.fillStyle = '#5a4022'; x.fillRect(292, 372, 136, 358); x.fillStyle = '#caa66a'; x.beginPath(); x.roundRect(280, 322, 160, 38, 19); x.fill(); x.stroke();
          x.strokeStyle = '#8a6a3c'; x.lineWidth = 5; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(292, 396 + i * 38); x.lineTo(428, 396 + i * 38); x.stroke(); }
        },
        boat(x) {   // 나무배
          x.fillStyle = '#f0dcae'; x.fillRect(150, 170, 420, 560); x.fillStyle = '#e8c98a'; x.beginPath(); x.arc(470, 270, 52, 0, PI2); x.fill(); x.fillStyle = '#c9a565'; x.beginPath(); x.moveTo(150, 430); x.lineTo(250, 300); x.lineTo(350, 430); x.fill(); x.beginPath(); x.moveTo(300, 430); x.lineTo(365, 345); x.lineTo(430, 430); x.fill();
          x.fillStyle = '#7fb4c4'; x.fillRect(150, 560, 420, 170); x.strokeStyle = '#a9d0da'; x.lineWidth = 7; for (let j = 0; j < 4; j++) { x.beginPath(); for (let a = 150; a <= 570; a += 10) x.lineTo(a, 600 + j * 36 + Math.sin(a / 24 + j) * 7); x.stroke(); }
          x.strokeStyle = '#4d2d12'; x.lineWidth = 8; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(250 + i * 42, 540); x.lineTo(225 + i * 42, 672); x.stroke(); }
          x.fillStyle = '#a8683a'; const h = new Path2D('M168 380 C178 398 176 470 226 496 L490 496 C540 470 540 400 556 372 C566 470 550 592 440 600 L290 600 C190 594 160 480 168 380 Z'); x.fill(h); x.stroke(h); x.lineWidth = 4; x.beginPath(); x.moveTo(196, 530); x.lineTo(528, 530); x.moveTo(216, 562); x.lineTo(506, 562); x.stroke();
          x.lineWidth = 7; x.fillStyle = '#d9ab68'; x.beginPath(); x.rect(290, 412, 150, 84); x.fill(); x.stroke(); x.fillStyle = '#b9864a'; x.beginPath(); x.rect(280, 396, 170, 22); x.fill(); x.stroke(); x.fillStyle = '#6b4320'; x.fillRect(345, 432, 40, 64);
        },
        seal(x) {   // 외뿔 짐승 도장
          x.fillStyle = '#cfc3a8'; x.fillRect(150, 170, 420, 560); x.fillStyle = '#ece3cd'; x.strokeStyle = '#8c7a56'; x.lineWidth = 10; x.beginPath(); x.roundRect(168, 188, 384, 524, 20); x.fill(); x.stroke();
          x.fillStyle = '#a08c66'; x.strokeStyle = '#5d4a2a'; x.lineWidth = 7; x.lineJoin = x.lineCap = 'round'; const b = new Path2D('M206 452 C226 424 300 430 372 428 L398 392 C410 372 440 368 462 384 L476 410 L446 424 L432 460 L424 512 L430 640 L404 640 L388 528 L280 530 L262 640 L236 640 L236 524 C206 510 196 478 206 452 Z'); x.fill(b); x.stroke(b);
          x.lineWidth = 12; x.beginPath(); x.moveTo(424, 376); x.bezierCurveTo(414, 340, 440, 318, 470, 322); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(206, 456); x.bezierCurveTo(180, 520, 200, 570, 196, 610); x.moveTo(372, 430); x.bezierCurveTo(356, 460, 366, 490, 388, 500); x.stroke(); dot(x, 440, 394, 6, '#3d2a12');
          x.beginPath(); x.moveTo(496, 480); x.lineTo(496, 650); x.stroke(); x.fillStyle = '#c2ad82'; x.beginPath(); x.roundRect(466, 500, 60, 50, 10); x.fill(); x.stroke(); x.beginPath(); x.arc(496, 474, 24, Math.PI, 0); x.fill(); x.stroke();
          x.lineWidth = 9; x.beginPath(); x.moveTo(206, 230); x.lineTo(206, 296); x.ellipse(256, 256, 17, 25, 0, 0, PI2); x.moveTo(256, 281); x.lineTo(240, 300); x.moveTo(256, 281); x.lineTo(272, 300); x.moveTo(306, 262); x.lineTo(350, 262); x.moveTo(328, 230); x.lineTo(328, 296); x.moveTo(384, 230); x.lineTo(384, 296); x.moveTo(406, 230); x.lineTo(406, 296); x.stroke(); x.beginPath(); x.ellipse(470, 263, 34, 22, 0, 0, PI2); x.stroke();
        }
      };
      function cells(n, sd) {   // 고르게 흩은 점 → 가까운 쪽끼리 나눈 조각
        const r = rng(sd), P = [];
        while (P.length < n) { let b = null; for (let i = 0; i < 50; i++) { const a = [BX[0] + 40 + r() * (BX[2] - BX[0] - 80), BX[1] + 40 + r() * (BX[3] - BX[1] - 80)], d = Math.min(999, ...P.map(p => Math.hypot(p[0] - a[0], p[1] - a[1]))); if (!b || d > b[2]) b = [...a, d]; } P.push(b.slice(0, 2)); }
        return P.map((p, i) => {
          let Q = [[BX[0], BX[1]], [BX[2], BX[1]], [BX[2], BX[3]], [BX[0], BX[3]]];
          P.forEach((q, j) => { if (j === i) return; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, nx = q[0] - p[0], ny = q[1] - p[1], f = a => (a[0] - mx) * nx + (a[1] - my) * ny, o = []; Q.forEach((a, k) => { const b = Q[(k + 1) % Q.length], fa = f(a), fb = f(b); if (fa <= 0) o.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); Q = o; });
          return { P: Q, c: cen(Q) };
        });
      }
      function fix(w) {
        const s = w.s, e = w.e, turn = e >= 7, n = { 2: 5, 5: 6, 7: 6, 8: 7, 9: 8 }[e] || 6, A = mk(); ART[s.art](A.getContext('2d'));
        const C = cells(n, 31 + e * 7), r = rng(9 + e), side = Math.ceil(n * .7);
        w.p = C.map((q, i) => {
          const T = mk(), y = T.getContext('2d'); y.save(); poly(y, q.P); y.clip(); y.drawImage(A, 0, 0); y.restore(); poly(y, q.P); y.strokeStyle = '#fff8e6'; y.lineWidth = 5; y.stroke();
          const m = Math.ceil(side / 2), at = i < side ? [i % 2 ? 612 : 108, 200 + (i >> 1) * (500 / Math.max(1, m - 1))] : [180 + (i - side) * 360 / Math.max(1, n - side - 1 || 1), 795], a = turn ? 1 + Math.floor(r() * 3) : 0;
          return { ...q, T, x: at[0], y: at[1], a, v: a, ok: 0 };
        });
        for (let i = 0; i < Math.min(2, w.sk); i++) Object.assign(w.p[i * 2], { ok: 1, x: w.p[i * 2].c[0], y: w.p[i * 2].c[1], a: 0, v: 0 });
        let D = null;
        const snap = p => {
          if (p.a % 4 || Math.hypot(p.x - p.c[0], p.y - p.c[1]) > 58) return 0;
          Object.assign(p, { ok: 1, x: p.c[0], y: p.c[1] }); w.p.unshift(w.p.splice(w.p.indexOf(p), 1)[0]); ring(w, p.x, p.y, 80); tone(300, .08, 0, .14); tone(780, .2, .05, .1);
          if (w.p.every(z => z.ok)) { w.fin = .001; const t = (performance.now() - w.t0) / 1000; setTimeout(() => WK === w && endW(t < n * 8 ? 3 : t < n * 14 ? 2 : 1, `${josa(s.made, '을', '를')} 되살렸어요`), 1300); }
          return 1;
        };
        w.down = (a, b) => { D = null; let m = 100; w.p.forEach(p => { if (p.ok) return; const d = Math.hypot(a - p.x, b - p.y); if (d < m) { m = d; D = p; } }); if (D) { Object.assign(D, { ox: a - D.x, oy: b - D.y, sx: a, sy: b, mv: 0 }); w.p.push(w.p.splice(w.p.indexOf(D), 1)[0]); tone(420, .05); } };
        w.move = (a, b) => { if (!D) return; if (Math.hypot(a - D.sx, b - D.sy) > 14) D.mv = 1; if (D.mv) { D.x = Math.max(40, Math.min(680, a - D.ox)); D.y = Math.max(40, Math.min(860, b - D.oy)); } };
        w.up = () => { const p = D; D = null; if (!p) return; if (!p.mv) { if (turn) { p.a++; tone(520, .05); snap(p); } } else if (!snap(p) && Math.hypot(p.x - p.c[0], p.y - p.c[1]) < 58) w.tip = 2.5; };
        w.tick = dt => { w.p.forEach(p => { p.v += (p.a - p.v) * Math.min(1, dt * 16); }); if (w.fin) w.fin = Math.min(1, w.fin + dt * 1.6); w.tip = (w.tip || 0) - dt; live(`${w.tip > 0 ? '<b>자리는 맞아요. 톡 눌러 돌려 보세요.</b>' : info(e, 1)[1]} <b>${w.p.filter(p => p.ok).length} / ${n}</b>`); };
        w.draw = x => {
          x.fillStyle = '#efe4cb'; x.fillRect(0, 0, W, H); x.fillStyle = '#d9caa6'; x.fillRect(BX[0], BX[1], BX[2] - BX[0], BX[3] - BX[1]); x.globalAlpha = .34 - w.t * .14; x.drawImage(A, 0, 0); x.globalAlpha = 1;
          w.p.forEach(p => { const k = p.ok || p === D ? 1 : .72; x.save(); if (!p.ok) { x.shadowColor = 'rgba(40,25,5,.45)'; x.shadowBlur = p === D ? 26 : 12; x.shadowOffsetY = p === D ? 14 : 5; } x.translate(p.x, p.y); x.rotate(p.v * Math.PI / 2); x.scale(k, k); x.drawImage(p.T, -p.c[0], -p.c[1]); x.restore(); });
          if (w.fin) { x.globalAlpha = w.fin; x.drawImage(A, 0, 0); x.strokeStyle = '#ffd257'; x.lineWidth = 10; x.strokeRect(BX[0], BX[1], BX[2] - BX[0], BX[3] - BX[1]); x.globalAlpha = 1; }
        };
      }

      /* 6. 세우기 */
      function rise(w) {
        const s = w.s, n = s.P.length - 1, TO = 74 - w.t * 22, PF = 24 - w.t * 7, bg = mk(), bx = bg.getContext('2d'); let bi = -1;
        Object.assign(w, { i: 0, ph: Math.random() * 6, fall: 0, per: 0, miss: 0, sh: 0, x: 0, mode: 'sw', txt: '', tt: 0, ag: 0, TO, n });
        const spd = () => (1.35 + w.i * .1) * (.85 + w.t * .35) * (1 - .13 * w.sk) * (1 - .18 * Math.min(3, w.miss)), lift = i => Math.min(170, Math.max(60, Math.min(...s.P[i].map(p => p[1])) - 16)), AMP = 220;
        w.down = () => { if (w.mode === 'sw' && w.i < n && w.ag > .25) { w.mode = 'dr'; w.fall = 0; tone(240, .12, 0, .08); } };
        w.tick = dt => {
          w.ag += dt; w.sh = Math.max(0, w.sh - dt * 3); w.tt -= dt;
          if (w.i < n) {
            if (w.mode === 'sw') { w.ph += dt * spd(); w.x = Math.sin(w.ph) * AMP; }
            else if (w.mode === 'dr') {
              w.fall = Math.min(1, w.fall + dt * 4.2);
              if (w.fall >= 1) {
                const d = Math.abs(w.x), c = cen(s.P[w.i]);
                if (d <= TO) {
                  const P = d <= PF; if (P) { w.per++; ring(w, c[0], c[1], 150); }
                  w.txt = P ? '딱 맞았어요' : '올렸어요'; w.tt = .9; dust(w, c[0], Math.max(...s.P[w.i].map(p => p[1])), 12, '#cdb488'); tone(P ? 523 : 300, .2, 0, .13); tone(90, .18, 0, .16);
                  w.sh = 1; w.i++; w.miss = 0; w.ag = 0; w.mode = 'sw'; w.ph = w.i % 2 ? 1.6 : 4.7; w.x = Math.sin(w.ph) * AMP;
                  if (w.i >= n) setTimeout(() => WK === w && endW(w.per >= Math.ceil(n * .5) ? 3 : w.per >= 1 ? 2 : 1, '모두 세웠어요'), 1100);
                } else { w.mode = 'bad'; w.miss++; w.txt = '자리가 어긋났어요. 다시 해 보세요.'; w.tt = 1.4; tone(150, .25, 0, .12); }
              }
            } else { w.fall -= dt * 2.4; if (w.fall <= 0) { w.fall = 0; w.mode = 'sw'; w.ag = 0; } }
          }
          live(`${w.tt > 0 ? `<b>${w.txt}</b>` : info(w.e, 2)[1]} <b>${w.i} / ${n}</b>`);
        };
        w.draw = x => {
          if (bi !== w.i) { bi = w.i; bx.clearRect(0, 0, W, H); siteScene(bx, w.e, { bg: 3, put: w.i, col: 0 }); }
          x.save(); if (w.sh) x.translate(0, Math.sin(w.sh * 26) * 7 * w.sh); x.drawImage(bg, 0, 0);
          if (w.i < n) hang(x, w, s.P[w.i], w.x, -lift(w.i) * (1 - w.fall * w.fall));
          x.restore();
        };
      }
      function hang(x, w, P, dx, dy) {
        const a = .5 + .5 * Math.sin(w.age * 6), c = cen(P), ty = Math.min(...P.map(p => p[1])) + dy;
        poly(x, P); x.strokeStyle = `rgba(255,196,40,${.55 + a * .45})`; x.lineWidth = 8; x.stroke();
        x.strokeStyle = '#3a2a18'; x.lineWidth = 5; x.beginPath(); x.moveTo(c[0] + dx, ty + 8); x.lineTo(c[0] + dx * .8, -20); x.stroke();
        x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 22; x.shadowOffsetY = 12; poly(x, P, dx, dy); x.fillStyle = '#8c6a42'; x.fill(); x.restore();
        x.save(); poly(x, P, dx, dy); x.clip(); x.drawImage(w.L.c, dx, dy, W, H); x.restore(); poly(x, P, dx, dy); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
      }

      /* 7. 머릿돌: 끌어다 놓으면 색이 번짐 */
      function fin(w) {
        const s = w.s, n = s.P.length - 1, P = s.P[n], c = cen(P), low = c[1] > 520; let d = null; const bg = mk(); siteScene(bg.getContext('2d'), w.e, { bg: 3, put: n, col: 0 });
        Object.assign(w, { x: c[0] > 360 ? -190 : 190, y: low ? -300 : 330, col: 0, set: 0, c });
        w.down = (a, b) => { if (!w.set && Math.hypot(a - c[0] - w.x, b - c[1] - w.y) < 150) { d = [a - w.x, b - w.y]; tone(420, .06); } };
        w.move = (a, b) => { if (d && !w.set) { w.x = a - d[0]; w.y = b - d[1]; } };
        w.up = () => { if (!d) return; d = null; if (Math.hypot(w.x, w.y) > 80) { tone(200, .1); return; } w.set = 1; w.x = w.y = 0; ring(w, c[0], c[1], 240); tone(80, .4, 0, .18); [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .6, .1 + i * .13, .11)); say(`<b class="mid">색이 돌아오고 있어요</b>`); };
        w.tick = dt => {
          if (!w.set) return; w.col += dt * (170 + w.col * 1.4);
          if (w.col >= 1300 && !w.over) {
            w.over = 1; const e = w.e, m = getEraMeta(eraStart(e)), st = starsOf(e).reduce((v, q) => v + (q || 0), 0), all = s.w.filter(Boolean).length * 3;
            finishW(e, 3, 0); stop(); draw();
            say(`<b class="mid">${josa(m.baseName, '을', '를')} 되살렸어요</b><p class="mid">작업 별 ${st} / ${all} · 찾은 유물은 박물관에 있어요.</p><div class="site-bt"><button class="btn btn-ink" id="site-next">계속하기</button></div>`);
            $('site-next').onclick = () => { const f = S.done; Sound.click(); shut(); f ? f() : showScreen('lobby'); };
          }
        };
        w.draw = x => {
          if (w.set) { siteScene(x, w.e, { bg: 3, put: n + 1, col: w.col }); return; }
          x.drawImage(bg, 0, 0); const a = .5 + .5 * Math.sin(w.age * 5); poly(x, P); x.fillStyle = `rgba(255,200,50,${.25 + a * .35})`; x.fill(); x.strokeStyle = '#ffc42e'; x.lineWidth = 8; x.stroke();
          x.save(); x.shadowColor = '#ffcf4a'; x.shadowBlur = 30 + a * 24; poly(x, P, w.x, w.y); x.fillStyle = '#ffd257'; x.fill(); x.restore(); x.save(); poly(x, P, w.x, w.y); x.clip(); x.drawImage(w.L.c, w.x, w.y, W, H); x.restore(); poly(x, P, w.x, w.y); x.strokeStyle = '#ffd257'; x.lineWidth = 7; x.stroke();
        };
      }
      window.__site = { w: () => WK, step, state: () => S, art: ART, deco };   // 검사용

      /* ---------- 게임에 연결 ---------- */
      relicOwned = (e, i) => { const s = SITES[e], p = pendW(); return !!s && chapterProgress(e) >= 3 && !(p && p[0] === e && p[1] === 0) && i < s.it.length; };
      if (!V16) return;
      const isSite = e => !!SITES[e];

      const _run = runPending;
      runPending = function (fn, home) {
        const w = pendW();
        if (w && isSite(w[0]) && (w[1] === 3 || !home)) { openSite(w[0], w[1], () => _run(fn, home)); return; }
        _run(fn, home);
      };
      const _scl = startCampaignLevel;
      startCampaignLevel = function (lv) {
        const w = pendW(), a = arguments;
        if (w && isSite(w[0]) && (w[1] === 3 || eraOfLevel(lv) === w[0])) { openSite(w[0], w[1], () => startCampaignLevel(...a)); return; }
        return _scl.apply(this, a);
      };
      const _line = homeLine;
      homeLine = function () {
        const w = pendW();
        if (w && isSite(w[0])) return [`${info(w[0], w[1])[0]} 작업이 남아 있어요`, () => { Sound.click(); openSite(w[0], w[1], () => { if (pendJ()) startCampaignLevel(state.selectedLevel); else showScreen('lobby'); }); }];
        return _line.apply(this, arguments);
      };

      /* 홈: 완성 전에는 지금 모습을 그려서 보여 줌 */
      const _home = renderHome;
      renderHome = function () {
        _home.apply(this, arguments);
        const e = shownEra().era, cv = $('poster-cv'), on = isSite(e) && !(siteState(e).col);
        cv.classList.toggle('hidden', !on);
        if (on) siteReady(e).then(v => { if (!v) { cv.classList.add('hidden'); return; } if (shownEra().era === e) { const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); siteScene(x, e, siteState(e)); } });
      };

      /* 클리어 화면: 이번 판으로 달라진 모습을 보여 줌 */
      const _hv = handleVictory;
      let vraf = 0;
      handleVictory = function () {
        const camp = state.mode === 'campaign', lv = camp && state.sessionMeta && state.sessionMeta.level || state.selectedLevel, e = eraOfLevel(lv), first = camp && !state.save.clearedLevels[lv];
        _hv.apply(this, arguments);
        const cv = $('vic-cv'), on = camp && isSite(e); cancelAnimationFrame(vraf);
        $('vic-hero').classList.toggle('site-on', on);
        if (!on) return;
        const pos = PLAN.pos[lv], i = pos === 10 ? 3 : pos % 3 === 0 ? pos / 3 - 1 : -1, s = SITES[e];
        if (first && i >= 0 && (i === 3 || s.w[i])) { (state.save.pend || (state.save.pend = {})).w = [e, i]; persistSave(); $('btn-vic-next').textContent = info(e, i)[0]; }
        const b = siteState(e), a = first ? siteState(e, 1) : b, n = b.n;
        if (first) $('vic-title').textContent = i === 3 ? '머릿돌을 올릴 차례예요' : n <= 6 ? '풍경이 돌아왔어요' : b.box ? '재료가 도착했어요' : '유적이 되살아나요';
        siteReady(e).then(v => {
          if (!v) { $('vic-hero').classList.remove('site-on'); return; }
          const x = cv.getContext('2d'), off = Math.max(0, Math.min(H - 432, b.col || i === 3 ? 160 : n <= 6 ? (n - .5) * 150 - 216 : b.box ? 468 : 200)), t0 = performance.now();
          const fr = now => {
            const t = Math.max(0, Math.min(1, (now - t0 - 350) / 900));
            x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, 432); x.setTransform(1, 0, 0, 1, 0, -off);
            siteScene(x, e, { ...b, bg: a.bg + (b.bg - a.bg) * t, box: a.box + (b.box - a.box) * t, put: Math.round(a.put + (b.put - a.put) * t), line: t < 1 });
            if (t < 1) vraf = requestAnimationFrame(fr);
          };
          vraf = requestAnimationFrame(fr);
        });
      };

      /* 박물관: 유물 */
      const _rc = renderCollection;
      renderCollection = function () {
        const rel = _collectTab === 'relics', bt = $('tab-collect-relics');
        _rc.apply(this, arguments);
        bt.className = `btn ${rel ? 'btn-ink' : 'btn-line'} flex-1 h-11 rounded-[14px] text-[0.9375rem]`;
        if (!rel) return;
        const es = Object.keys(SITES).map(Number), has = es.filter(e => relicOwned(e, 0));
        $('collect-summary').textContent = `유물 ${has.length * 3} / ${es.length * 3}점`;
        $('collect-body').innerHTML = has.length ? has.reverse().map(e => `<h3 class="relic-h">${getEraMeta(eraStart(e)).baseName}</h3>` + SITES[e].it.map((t, i) => `<div class="relic"><canvas width="168" height="168" data-r="${e}-${i}"></canvas><div><b>${t[0]}</b><p>${t[1]}</p></div></div>`).join('') + `<div class="relic-w">${SITES[e].w.map((k, i) => { const p = pendW(); return k && chapterProgress(e) >= (i + 1) * 3 && !(p && p[0] === e && p[1] === i) ? `<button data-w="${e}-${i}">${info(e, i)[0]} <i>${'★'.repeat(starsOf(e)[i] || 0) || '다시'}</i></button>` : ''; }).join('')}</div>`).join('')
          : '<p class="relic-0">아직 찾은 유물이 없어요. 장소마다 세 번째 판을 풀면 유물을 찾는 작업이 열려요.</p>';
        document.querySelectorAll('#collect-body [data-w]').forEach(b => { b.onclick = () => { const [e, i] = b.dataset.w.split('-').map(Number); Sound.click(); openSite(e, i, () => { paintPlace(); renderCollection(); }); }; });
        document.querySelectorAll('#collect-body canvas').forEach(c => { const [e, i] = c.dataset.r.split('-').map(Number); drawRelic(c.getContext('2d'), SITES[e].k, i, 84, 84, 1.45); });
      };
      window.addEventListener('DOMContentLoaded', () => {
        $('tab-collect-relics').classList.remove('hidden');
        $('tab-collect-relics').addEventListener('click', () => { _collectTab = 'relics'; renderCollection(); });
        const c = $('site-cv'), at = ev => { const b = c.getBoundingClientRect(); return [(ev.clientX - b.left) / b.width * W, (ev.clientY - b.top) / b.height * H]; }; let id = null;
        c.addEventListener('pointerdown', ev => { if (!WK || id !== null) return; id = ev.pointerId; try { c.setPointerCapture(id); } catch (e) { /* 무시 */ } WK.down(...at(ev)); });
        c.addEventListener('pointermove', ev => { if (ev.pointerId === id && WK) WK.move(...at(ev)); });
        ['pointerup', 'pointercancel'].forEach(t => c.addEventListener(t, ev => { if (ev.pointerId === id) { id = null; if (WK) WK.up(); } }));
        $('btn-site-back').addEventListener('click', () => { Sound.click(); const re = S && !S.first && S.done; shut(); if (re) re(); else showScreen('lobby'); });
      });
    })();
