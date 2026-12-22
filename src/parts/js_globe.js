    /* =========================================================================
     * 지구본 (현재 국경·한국어 나라 이름, Natural Earth 한국 관점판)
     * ========================================================================= */
    const LANDMARK_COORDS = Object.fromEntries(CHAPTERS.map(c => [c.key, c.ll]));
    const CONTINENT_KO = {
      'Asia': '아시아', 'Europe': '유럽', 'Africa': '아프리카', 'North America': '북아메리카',
      'South America': '남아메리카', 'Oceania': '오세아니아', 'Antarctica': '남극'
    };
    const DOKDO = [131.8647, 37.2417];
    function bearingDeg(a, b) {
      const r = Math.PI / 180, f1 = a[1] * r, f2 = b[1] * r, dl = (b[0] - a[0]) * r;
      return Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl)) / r;
    }
    let _worldFeatures = null;
    function worldFeatures() {
      if (_worldFeatures) return _worldFeatures;
      if (!window.GeoLib || !window.WORLD_TOPO) return null;
      _worldFeatures = GeoLib.feature(WORLD_TOPO, WORLD_TOPO.objects.countries).features;
      return _worldFeatures;
    }
    const _countryCache = {};
    function landmarkCountry(key) {
      if (key in _countryCache) return _countryCache[key];
      const feats = worldFeatures(), ll = LANDMARK_COORDS[key];
      let hit = null;
      // 해안·섬 지점은 단순화된 국경 밖에 찍혀 엉뚱한 나라로 잡히므로 직접 지정
      const FIX = { colossus: 'GRC', pharos: 'EGY', itsukushima: 'JPN', moai: 'CHL', stpeters: 'VAT', brooklyn: 'USA', liberty: 'USA', empirestate: 'USA' };
      if (feats && FIX[key]) hit = feats.find(f => f.properties.a === FIX[key]) || (FIX[key] === 'VAT' ? feats.find(f => f.properties.a === 'ITA') : null);
      if (feats && ll && !hit) hit = feats.find(f => GeoLib.geoContains(f, ll)) || null;
      if (feats && ll && !hit) {
        let best = Infinity;
        feats.forEach(f => {
          const d = GeoLib.geoDistance(ll, [f.properties.x, f.properties.y]);
          if (d < best) { best = d; hit = f; }
        });
      }
      _countryCache[key] = hit ? { a3: hit.properties.a, name: hit.properties.n, cont: CONTINENT_KO[hit.properties.c] || '' } : null;
      return _countryCache[key];
    }

    function createGlobe(canvas, opts = {}) {
      const feats = worldFeatures();
      if (!feats) return null;
      const G = window.GeoLib;
      const borders = G.mesh(WORLD_TOPO, WORLD_TOPO.objects.countries, (a, b) => a !== b);
      const grat = G.geoGraticule10();
      const proj = G.geoOrthographic().clipAngle(90).precision(0.5);
      const ctx = canvas.getContext('2d');
      const path = G.geoPath(proj, ctx);
      const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const st = { rot: [-30, -25, 0], k: opts.k || 1, W: 0, H: 0, dpr: 1, pins: [], hi: null, anim: null, raf: 0, route: null, drop: 1, offY: 0, trail: null };

      const baseR = () => Math.max(10, Math.min(st.W, st.H) / 2 - 6);
      const center = () => [-st.rot[0], -st.rot[1]];
      const visible = ll => G.geoDistance(ll, center()) < Math.PI / 2 - 0.05;

      function draw() {
        st.raf = 0;
        if (!st.W || !st.H) return;
        ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
        ctx.clearRect(0, 0, st.W, st.H);
        const R = baseR() * st.k;
        const cx = st.W / 2, cy = st.H / 2 + st.offY * st.H;
        proj.translate([cx, cy]).scale(R).rotate(st.rot);

        // 바다
        const og = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
        og.addColorStop(0, '#c4ebfa'); og.addColorStop(0.7, '#86cbe6'); og.addColorStop(1, '#4fa2c9');
        ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = og; ctx.fill();
        // 경위선
        ctx.beginPath(); path(grat); ctx.lineWidth = 0.5; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
        // 육지
        for (const f of feats) {
          ctx.beginPath(); path(f);
          ctx.fillStyle = f.properties.a === st.hi ? '#ffd36b' : (f.properties.a === 'ATA' ? '#f4f8fb' : '#e3efc4');
          ctx.fill();
        }
        // 국경
        ctx.beginPath(); path(borders); ctx.lineWidth = st.k > 3 ? 0.9 : 0.6; ctx.strokeStyle = 'rgba(70,110,60,0.5)'; ctx.stroke();
        // 강조 나라 외곽
        if (st.hi) {
          const hf = feats.find(f => f.properties.a === st.hi);
          if (hf) { ctx.beginPath(); path(hf); ctx.lineWidth = 1.4; ctx.strokeStyle = '#a2402c'; ctx.stroke(); }
        }
        // 구 테두리 + 입체 음영
        // v6: 지나온 여행 경로 (완주한 장소를 순서대로 잇는 점선)
        if (st.trail && st.trail.length > 1) {
          ctx.save();
          ctx.setLineDash([5, 4]); ctx.lineCap = 'round';
          ctx.lineWidth = st.k > 3 ? 2.2 : 1.6; ctx.strokeStyle = 'rgba(224,87,63,0.78)';
          ctx.beginPath();
          for (let i = 1; i < st.trail.length; i++) path({ type: 'LineString', coordinates: [st.trail[i - 1], st.trail[i]] });
          ctx.stroke();
          ctx.restore();
        }
        const sg = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.2, cx, cy, R * 1.02);
        sg.addColorStop(0, 'rgba(255,255,255,0.28)'); sg.addColorStop(0.72, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(10,50,80,0.3)');
        ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = sg; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();

        // 나라 이름 (확대할수록 더 많이)
        const thr = st.k < 1.4 ? 1.7 : st.k < 2.4 ? 2.6 : st.k < 4 ? 3.6 : st.k < 7 ? 5 : 9;
        const fs = rootPx * (st.k < 2.4 ? 0.625 : 0.6875);
        ctx.font = `600 ${fs}px Pretendard, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const boxes = [];
        // 핀 자리는 먼저 비워 둠 (이름이 핀을 가리지 않게)
        st.pins.forEach(pin => {
          if (!visible(pin.ll)) return;
          const q = proj(pin.ll); if (!q) return;
          if (pin.state === 'cur') {
            boxes.push([q[0] - 9, q[1] - 21, q[0] + 9, q[1] + 2]);
            if (pin.label) { const tw = pin.label.length * rootPx * 0.7 + 14; boxes.push([q[0] - tw / 2, q[1] - 41, q[0] + tw / 2, q[1] - 21]); }
          } else boxes.push([q[0] - 6, q[1] - 6, q[0] + 6, q[1] + 6]);
        });
        const cands = feats.filter(f => f.properties.r <= thr || f.properties.a === st.hi)
          .sort((a, b) => (a.properties.a === st.hi ? -1 : 0) - (b.properties.a === st.hi ? -1 : 0) || a.properties.r - b.properties.r);
        for (const f of cands) {
          const ll = [f.properties.x, f.properties.y];
          if (!visible(ll)) continue;
          const p = proj(ll); if (!p) continue;
          const w = ctx.measureText(f.properties.n).width + 6, h = fs + 4;
          const b = [p[0] - w / 2, p[1] - h / 2, p[0] + w / 2, p[1] + h / 2];
          if (b[0] < 2 || b[2] > st.W - 2 || b[1] < 2 || b[3] > st.H - 2) continue;
          if (boxes.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]))) continue;
          boxes.push(b);
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(249,243,228,0.9)'; ctx.strokeText(f.properties.n, p[0], p[1]);
          ctx.fillStyle = f.properties.a === st.hi ? '#7a2a1c' : 'rgba(42,32,23,0.78)'; ctx.fillText(f.properties.n, p[0], p[1]);
        }
        // 독도 (한국 관점, 크게 확대했을 때만)
        if (st.k >= 7 && visible(DOKDO)) {
          const p = proj(DOKDO);
          ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, Math.PI * 2); ctx.fillStyle = '#4a3a2a'; ctx.fill();
          ctx.font = `600 ${rootPx * 0.625}px Pretendard, sans-serif`;
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(249,243,228,0.9)'; ctx.strokeText('독도', p[0], p[1] - 9);
          ctx.fillStyle = 'rgba(42,32,23,0.78)'; ctx.fillText('독도', p[0], p[1] - 9);
        }

        // 여정 항로: 대권 경로를 따라 꼬리는 가늘고 머리는 굵게 채워진 화살표
        if (st.route && st.route.t > 0) {
          const ip = G.geoInterpolate(st.route.from, st.route.to);
          const n = 120, tt = st.route.t, pts = [];
          for (let i = 0; i <= n; i++) {
            const ll = ip(tt * i / n);
            pts.push(visible(ll) ? proj(ll) : null);
          }
          const headLen = 22, maxW = 11, minW = 2.5;
          // 머리 직전까지 몸통 (두께가 점점 굵어짐) — 아래에 빛 번짐 한 겹
          for (const pass of [0, 1]) {
            ctx.save();
            ctx.lineCap = 'round';
            if (pass === 0) { ctx.shadowColor = 'rgba(255,170,90,0.85)'; ctx.shadowBlur = 18; }
            for (let i = 1; i <= n; i++) {
              const p0 = pts[i - 1], p1 = pts[i];
              if (!p0 || !p1) continue;
              const f = i / n;
              const dHead = Math.hypot(pts[n] ? pts[n][0] - p1[0] : 999, pts[n] ? pts[n][1] - p1[1] : 999);
              if (st.route.t < 1 && dHead < headLen * 0.7) continue;
              const w = minW + (maxW - minW) * Math.pow(f, 1.3);
              ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
              ctx.lineWidth = pass === 0 ? w + 4 : w;
              ctx.strokeStyle = pass === 0 ? 'rgba(255,200,120,0.35)' : `rgb(${Math.round(201 - 39 * f)},${Math.round(130 - 66 * f)},${Math.round(54 - 10 * f)})`;
              ctx.stroke();
            }
            ctx.restore();
          }
          // 머리 (큰 채워진 삼각형)
          const head = pts[n];
          let k2 = n - 6; while (k2 > 0 && !pts[k2]) k2--;
          if (head && pts[k2] && st.route.t < 1) {
            const ang = Math.atan2(head[1] - pts[k2][1], head[0] - pts[k2][0]);
            ctx.save(); ctx.translate(head[0], head[1]); ctx.rotate(ang);
            ctx.shadowColor = 'rgba(255,170,90,0.9)'; ctx.shadowBlur = 16;
            ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-headLen, -13); ctx.lineTo(-headLen + 6, 0); ctx.lineTo(-headLen, 13); ctx.closePath();
            ctx.fillStyle = '#a2402c'; ctx.fill();
            ctx.shadowBlur = 0; ctx.lineWidth = 2; ctx.strokeStyle = '#fff4ec'; ctx.stroke();
            ctx.restore();
          }
        }

        // 랜드마크 핀
        const order = { open: 0, done: 1, cur: 2 };
        [...st.pins].sort((a, b) => order[a.state] - order[b.state]).forEach(pin => {
          if (!visible(pin.ll)) { pin.xy = null; return; }
          const p = proj(pin.ll); pin.xy = p;
          if (pin.state === 'cur') {
            if (st.drop < 1) {
              const e = 1 - Math.pow(1 - st.drop, 3);
              ctx.save(); ctx.globalAlpha = Math.min(1, st.drop * 3);
              ctx.beginPath(); ctx.arc(p[0], p[1], 14 * (1.6 - e * 0.6), 0, Math.PI * 2); ctx.strokeStyle = `rgba(162,64,44,${0.5 * e})`; ctx.lineWidth = 2; ctx.stroke();
              p[1] -= (1 - e) * 40;
            }
            ctx.beginPath(); ctx.arc(p[0], p[1], 11, 0, Math.PI * 2); ctx.fillStyle = 'rgba(162,64,44,0.18)'; ctx.fill();
            ctx.beginPath();
            ctx.moveTo(p[0], p[1]);
            ctx.bezierCurveTo(p[0] - 7, p[1] - 9, p[0] - 7, p[1] - 19, p[0], p[1] - 19);
            ctx.bezierCurveTo(p[0] + 7, p[1] - 19, p[0] + 7, p[1] - 9, p[0], p[1]);
            ctx.fillStyle = '#a2402c'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff4ec'; ctx.stroke();
            ctx.beginPath(); ctx.arc(p[0], p[1] - 13, 2.6, 0, Math.PI * 2); ctx.fillStyle = '#fff4ec'; ctx.fill();
            if (st.drop < 1) ctx.restore();
            if (pin.label) {
              ctx.font = `700 ${rootPx * 0.6875}px Pretendard, sans-serif`;
              const tw = ctx.measureText(pin.label).width + 12;
              const lx = Math.min(Math.max(p[0], tw / 2 + 2), st.W - tw / 2 - 2), ly = p[1] - 31;
              ctx.fillStyle = '#2a2017';
              ctx.beginPath(); ctx.roundRect ? ctx.roundRect(lx - tw / 2, ly - 9, tw, 18, 9) : ctx.rect(lx - tw / 2, ly - 9, tw, 18); ctx.fill();
              ctx.fillStyle = '#f9f3e4'; ctx.fillText(pin.label, lx, ly + 0.5);
            }
          } else {
            ctx.beginPath(); ctx.arc(p[0], p[1], pin.state === 'done' ? 4.6 : 3.8, 0, Math.PI * 2);
            ctx.fillStyle = pin.state === 'done' ? '#c99a36' : '#fffaf0'; ctx.fill();
            ctx.lineWidth = 1.4; ctx.strokeStyle = pin.state === 'done' ? '#6b4612' : '#4a3a2a'; ctx.stroke();
            if (st.k >= 3 && pin.label) {
              ctx.font = `600 ${rootPx * 0.625}px Pretendard, sans-serif`;
              ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(249,243,228,0.92)'; ctx.strokeText(pin.label, p[0], p[1] + 12);
              ctx.fillStyle = '#4a3a2a'; ctx.fillText(pin.label, p[0], p[1] + 12);
            }
          }
        });
      }
      const redraw = () => { if (!st.raf) st.raf = requestAnimationFrame(draw); };

      function resize() {
        const r = canvas.getBoundingClientRect();
        st.dpr = Math.min(2, window.devicePixelRatio || 1);
        st.W = r.width; st.H = r.height;
        canvas.width = Math.round(st.W * st.dpr); canvas.height = Math.round(st.H * st.dpr);
        draw();
      }
      const ro = new ResizeObserver(resize); ro.observe(canvas);

      function flyTo(ll, k = st.k, ms = 900) {
        if (st.anim) cancelAnimationFrame(st.anim);
        const r0 = st.rot.slice(), k0 = st.k;
        let dl = (-ll[0]) - r0[0]; dl = ((dl + 540) % 360) - 180;
        const r1 = [r0[0] + dl, Math.max(-80, Math.min(80, -ll[1]))];
        const t0 = performance.now();
        const step = now => {
          const t = Math.max(0, Math.min(1, (now - t0) / ms)), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          st.rot = [r0[0] + (r1[0] - r0[0]) * e, r0[1] + (r1[1] - r0[1]) * e, 0];
          st.k = k0 + (k - k0) * e;
          draw();
          if (t < 1) st.anim = requestAnimationFrame(step); else st.anim = null;
        };
        st.anim = requestAnimationFrame(step);
      }
      const clampK = k => Math.max(0.85, Math.min(18, k));
      function zoomBy(f) { st.k = clampK(st.k * f); redraw(); }

      // 입력: 드래그 회전 · 핀치/휠 확대 · 탭으로 핀 선택
      const ptrs = new Map();
      let pinch0 = null, downAt = null;
      canvas.addEventListener('pointerdown', e => {
        canvas.setPointerCapture(e.pointerId);
        ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (st.anim) { cancelAnimationFrame(st.anim); st.anim = null; }
        if (ptrs.size === 1) downAt = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
        if (ptrs.size === 2) {
          const [a, b] = [...ptrs.values()];
          pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: st.k };
          if (downAt) downAt.moved = true;
        }
      });
      canvas.addEventListener('pointermove', e => {
        if (!ptrs.has(e.pointerId)) return;
        const prev = ptrs.get(e.pointerId);
        ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (ptrs.size === 2 && pinch0) {
          const [a, b] = [...ptrs.values()];
          st.k = clampK(pinch0.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, pinch0.d));
          redraw(); return;
        }
        const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
        if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) downAt.moved = true;
        const s = 90 / (baseR() * st.k);
        st.rot = [st.rot[0] + dx * s, Math.max(-85, Math.min(85, st.rot[1] - dy * s)), 0];
        redraw();
      });
      const up = e => {
        ptrs.delete(e.pointerId);
        if (ptrs.size < 2) pinch0 = null;
        if (ptrs.size === 0 && downAt && !downAt.moved && performance.now() - downAt.t < 400) {
          const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
          let best = null, bd = 18;
          st.pins.forEach(p => { if (!p.xy) return; const py = p.state === 'cur' ? p.xy[1] - 10 : p.xy[1]; const dd = Math.hypot(p.xy[0] - x, py - y); if (dd < bd) { bd = dd; best = p; } });
          if (best && opts.onPin) opts.onPin(best);
          else if (opts.onTap) opts.onTap();
        }
        if (ptrs.size === 0) downAt = null;
      };
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); pinch0 = null; downAt = null; });
      canvas.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });

      return {
        setView(ll, k, g = 0) { st.rot = [-ll[0], Math.max(-89, Math.min(89, -ll[1])), g]; st.k = k; draw(); },
        // ll 위치에서 ahead 지점이 화면 위쪽을 향하도록 하는 회전각
        headingUp(ll, ahead) {
          let best = 0, bestScore = Infinity;
          const b = bearingDeg(ll, ahead);
          for (const g of [b, -b]) {
            proj.rotate([-ll[0], Math.max(-89, Math.min(89, -ll[1])), g]);
            const c = proj(ll), a = proj(ahead);
            if (!c || !a) continue;
            const ang = Math.atan2(a[0] - c[0], -(a[1] - c[1]));
            if (Math.abs(ang) < bestScore) { bestScore = Math.abs(ang); best = g; }
          }
          proj.rotate(st.rot);
          return best;
        },
        setRoute(r) { st.route = r; },
        setDrop(d) { st.drop = d; },
        setOffset(y) { st.offY = y; },
        // A→B 화살표 비행 (카메라가 화살표를 따라감), 끝나면 onEnd
        flyRoute(A, B, onEnd, kEnd = 2.4) {
          if (st.anim) cancelAnimationFrame(st.anim);
          const ip = G.geoInterpolate(A, B), dist = G.geoDistance(A, B);
          const k0 = st.k, kMid = Math.max(0.95, Math.min(Math.min(k0, kEnd), 1.3 / Math.max(0.3, dist)));
          const ms = Math.min(3200, 1300 + dist * 900);
          const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          const t0 = performance.now();
          const step = now => {
            const t = Math.max(0, Math.min(1, (now - t0) / ms)), u = ease(t);
            st.route = { from: A, to: B, t: Math.max(0.004, u) };
            const c = ip(u);
            st.rot = [-c[0], Math.max(-80, Math.min(80, -c[1])), 0];
            const base = k0 + (kEnd - k0) * u;
            st.k = Math.max(0.9, base - (base - kMid) * Math.sin(Math.PI * u));
            draw();
            if (t < 1) st.anim = requestAnimationFrame(step);
            else { st.anim = null; onEnd && onEnd(); }
          };
          st.anim = requestAnimationFrame(step);
        },
        stop() { if (st.anim) { cancelAnimationFrame(st.anim); st.anim = null; } },
        setPins(p) { st.pins = p; if (!opts.noTrail && typeof globeTrail === 'function') st.trail = globeTrail(); redraw(); },
        setHighlight(a3) { st.hi = a3; redraw(); },
        flyTo, zoomBy, redraw, resize,
        get k() { return st.k; }
      };
    }

    /* 핀 목록: 현재 회차의 21곳 중 공개된 곳만 (출시 모드에서는 지나온 곳 + 현재) */
    function globePins(lite = false) {
      const cur = getEraMeta(state.selectedLevel);
      const lapBase = (cur.lap - 1) * CHAPTER_COUNT;
      const pins = [];
      CHAPTERS.forEach((_, idx) => {
        const eraNum = lapBase + idx + 1;
        const ch = CHAPTERS[routeIdx(eraNum)];
        const ll = LANDMARK_COORDS[ch.key];
        if (!ll) return;
        const isCur = eraNum === cur.era;
        if (!isCur && !isEraUnlocked(eraNum)) return;
        const prog = chapterProgress(eraNum);
        const st = isCur ? 'cur' : prog >= eraLen(eraNum) ? 'done' : 'open';
        // 로비 지구본: 현재 + 손댄 곳 + 바로 다음 목적지만 (200곳 전부면 너무 빽빽함)
        if (lite && !isCur && prog === 0 && eraNum !== cur.era + 1) return;
        pins.push({ era: eraNum, ll, state: st, label: ch.name });
      });
      return pins;
    }

    let lobbyGlobe = null, bigGlobe = null;
    function updateLobbyGlobe(era, animate) {
      const where = document.getElementById('globe-where');
      const cty = landmarkCountry(era.key);
      where.textContent = cty ? `${cty.name} · ${cty.cont}` : era.place;
      if (!lobbyGlobe) {
        lobbyGlobe = createGlobe(document.getElementById('lobby-globe'), {
          onPin: p => { openWorldMapModal(); showAtlasDetail(p.era); },
          onTap: () => openGlobeModal()
        });
        if (!lobbyGlobe) { document.getElementById('lobby-globe-wrap').classList.add('hidden'); return; }
        animate = false;
      }
      lobbyGlobe.setHighlight(cty ? cty.a3 : null);
      lobbyGlobe.setPins(globePins(true));
      const ll = LANDMARK_COORDS[era.key];
      if (ll) lobbyGlobe.flyTo(ll, Math.max(1.6, lobbyGlobe.k), animate ? 1100 : 1);
    }
    /* 달성한 곳 되짚기: 완전 복원한 챕터 + 현재 챕터를 차례로 화살표 이동 */
    const tour = { list: [], idx: 0, busy: false, active: false };
    function buildTour() {
      const cur = getEraMeta(state.selectedLevel).era;
      const maxLv = Math.max(state.selectedLevel, ...Object.keys(state.save.clearedLevels).map(Number), 1);
      const maxEra = eraOfLevel(Math.max(1, maxLv));
      const list = [];
      tour.test = !LAUNCH_MODE && state.sandboxMode;
      if (tour.test) {
        // 시험용(체험 모드): 200곳 전부 이전·다음으로 이동 가능. 출시(LAUNCH_MODE)에선 달성한 곳만.
        for (let e = 1; e <= CHAPTER_COUNT; e++) list.push(e);
      } else {
        for (let e = 1; e <= Math.max(maxEra, cur); e++) if (e === cur || chapterDone(e)) list.push(e);
      }
      tour.list = list;
      tour.idx = Math.max(0, list.indexOf(cur));
      tour.busy = false; tour.active = false;
    }
    function tourPins() {
      const src = tour.test ? tour.list.filter((e, i) => Math.abs(i - tour.idx) <= 1 || chapterDone(e)) : tour.list;
      return src.map(e => {
        const i = tour.list.indexOf(e);
        const m = getEraMeta(eraStart(e));
        return { era: e, ll: LANDMARK_COORDS[m.key], state: i === tour.idx ? 'cur' : (chapterDone(e) ? 'done' : 'open'), label: m.baseName };
      }).filter(p => p.ll);
    }
    function renderTourInfo() {
      const n = tour.list.length;
      const prev = document.getElementById('btn-tour-prev'), next = document.getElementById('btn-tour-next');
      const img = document.getElementById('globe-tour-img');
      if (!n) return;
      const m = getEraMeta(eraStart(tour.list[tour.idx]));
      const cty = landmarkCountry(m.key);
      document.getElementById('globe-tour-step').textContent = tour.test
        ? `체험 모드 · ${tour.idx + 1} / ${n}`
        : n > 1 ? `달성한 곳 ${tour.idx + 1} / ${n}` : '달성한 곳이 아직 없어요';
      document.getElementById('globe-tour-name').textContent = m.baseName;
      document.getElementById('globe-modal-title').textContent = m.baseName;
      document.getElementById('globe-modal-sub').textContent = cty ? `${cty.name} · ${cty.cont} · ${m.date}` : `${m.place} · ${m.date}`;
      document.getElementById('globe-tour-sub').textContent = `${pad2(m.chapter)} · ${m.date} · ${cty ? cty.name : m.place}`;
      img.classList.toggle('hidden', !m.full);
      if (m.full) img.src = m.full;
      prev.disabled = tour.busy || tour.idx <= 0;
      next.disabled = tour.busy || tour.idx >= n - 1;
      document.getElementById('globe-tour-hint').textContent = tour.test
        ? '시험용: 지금은 200곳 모두 이동돼요 (출시 땐 달성한 곳만)'
        : n > 1 ? '이전 · 다음을 누르면 화살표를 따라 이동해요'
        : '장소의 레벨을 모두 풀면 여기에 쌓여요';
    }
    function tourStep(d) {
      if (!bigGlobe || tour.busy) return;
      const ni = tour.idx + d;
      if (ni < 0 || ni >= tour.list.length) return;
      const ma = getEraMeta(eraStart(tour.list[tour.idx])), mb = getEraMeta(eraStart(tour.list[ni]));
      const A = LANDMARK_COORDS[ma.key], B = LANDMARK_COORDS[mb.key];
      tour.busy = true; tour.active = true;
      Sound.step();
      renderTourInfo();
      bigGlobe.setHighlight(null);
      bigGlobe.setDrop(1);
      bigGlobe.setPins(tourPins());
      bigGlobe.flyRoute(A, B, () => {
        tour.idx = ni; tour.busy = false;
        const cty = landmarkCountry(mb.key);
        bigGlobe.setHighlight(cty ? cty.a3 : null);
        bigGlobe.setPins(tourPins());
        Sound.eraChange();
        renderTourInfo();
      });
    }

    function openGlobeModal() {
      Sound.click();
      openModal('modal-globe');
      const era = getEraMeta(state.selectedLevel);
      const cty = landmarkCountry(era.key);
      document.getElementById('globe-modal-title').textContent = era.baseName;
      document.getElementById('globe-modal-sub').textContent = cty ? `${cty.name} · ${cty.cont} · ${era.date}` : era.place;
      if (!bigGlobe) {
        bigGlobe = createGlobe(document.getElementById('big-globe'), {
          k: 1,
          onPin: p => { closeModal('modal-globe'); openWorldMapModal(); showAtlasDetail(p.era); }
        });
      }
      if (!bigGlobe) return;
      buildTour();
      renderTourInfo();
      requestAnimationFrame(() => {
        bigGlobe.resize();
        bigGlobe.setRoute(null);
        bigGlobe.setDrop(1);
        bigGlobe.setOffset(0);
        bigGlobe.setHighlight(cty ? cty.a3 : null);
        bigGlobe.setPins(globePins());
        const ll = LANDMARK_COORDS[era.key];
        if (ll) bigGlobe.flyTo(ll, 2.2, 900);
      });
    }

    /* =========================================================================
     * 여정 연출: 이전 랜드마크 → 다음 랜드마크 (지구본 위 화살표 비행)
     * ========================================================================= */
    let journeyGlobe = null, journeyState = null;
    function playJourney(fromEraNum, toEraNum, onDone, btnLabel = '탐험 시작', mystery = false) {
      const from = getEraMeta(eraStart(fromEraNum)), to = getEraMeta(eraStart(toEraNum));
      const A = LANDMARK_COORDS[from.key], B = LANDMARK_COORDS[to.key];
      if (!A || !B || !window.GeoLib) { onDone && onDone(); return; }
      const el = document.getElementById('modal-journey');
      openModal('modal-journey');
      if (!journeyGlobe) journeyGlobe = createGlobe(document.getElementById('journey-globe'), {});
      if (!journeyGlobe) { closeModal('modal-journey'); onDone && onDone(); return; }
      const ctyB = landmarkCountry(to.key);
      document.getElementById('journey-from').textContent = `출발 · ${from.baseName}`;
      const jimg = document.getElementById('journey-img');
      jimg.classList.toggle('hidden', !to.full || mystery);
      if (to.full && !mystery) jimg.src = to.full;
      document.getElementById('journey-noart').innerHTML = mystery ? '<span class="font-display text-[2.5rem] leading-none">?</span>' : '그림 준비 중';
      document.getElementById('journey-desc').textContent = mystery ? '이곳의 그림 조각을 모두 맞추면 이름과 이야기가 공개돼요.' : to.desc;
      const rs = chapterRuleSummary(toEraNum);
      document.getElementById('journey-rules').innerHTML = rs.sizes.map(x => `<span class="chip">${x}×${x}</span>`).join('') + rs.rules.map(r => `<span class="chip">${r}</span>`).join('');
      document.getElementById('journey-eyebrow').textContent = `Chapter ${pad2(to.chapter)}${to.lap > 1 ? ` · ${to.lap}회차` : ''} · 다음 목적지`;
      document.getElementById('journey-title').textContent = mystery ? '어디일까요?' : to.baseName;
      document.getElementById('journey-sub').textContent = mystery ? `${ctyB && ctyB.cont ? ctyB.cont + ' 어딘가' : '먼 곳 어딘가'}` : `${to.date} · ${to.place}`;
      const cap = document.getElementById('journey-caption');
      cap.classList.remove('journey-in'); cap.classList.add('opacity-0');
      document.getElementById('journey-from').classList.remove('opacity-0');
      const btn = document.getElementById('btn-journey-go');
      btn.textContent = btnLabel;

      const dist = GeoLib.geoDistance(A, B);               // 라디안
      const kFar = Math.max(0.95, Math.min(2.2, 1.25 / Math.max(0.35, dist)));
      const T1 = 900, T2 = 900 + Math.min(3600, 1800 + dist * 1000), T3 = T2 + 1400;
      const ip = GeoLib.geoInterpolate(A, B);
      const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const lerp = (a, b, t) => a + (b - a) * t;
      const fromPin = { era: fromEraNum, ll: A, state: chapterDone(fromEraNum) ? 'done' : 'open', label: from.baseName };
      const toPin = { era: toEraNum, ll: B, state: 'cur', label: mystery ? '?' : to.baseName };

      requestAnimationFrame(() => {
        journeyGlobe.resize();
        journeyGlobe.stop();
        journeyGlobe.setHighlight(null);
        journeyGlobe.setRoute(null);
        journeyGlobe.setDrop(1);
        journeyGlobe.setOffset(0);
        journeyGlobe.setPins([fromPin]);
        journeyGlobe.setView(A, 3.2);
        const t0 = performance.now();
        let soundPlayed = false;
        const js = journeyState = { done: false, raf: 0, onDone, finish: null };
        const frame = now => {
          if (js !== journeyState) return;
          const t = now - t0;
          if (t < T1) {                                   // 1) 출발지에서 줌아웃
            journeyGlobe.setView(A, lerp(3.2, kFar, ease(t / T1)));
          } else if (t < T2) {                            // 2) 항로를 따라 화살표 비행
            const u = ease((t - T1) / (T2 - T1));
            document.getElementById('journey-from').classList.add('opacity-0');
            journeyGlobe.setRoute({ from: A, to: B, t: Math.max(0.004, u) });
            const mid = Math.sin(Math.PI * u) * 0.25;
            journeyGlobe.setView(ip(u), kFar * (1 - mid));
          } else if (t < T3) {                            // 3) 도착지로 줌인 + 핀 + 카드
            const u = ease((t - T2) / (T3 - T2));
            if (!soundPlayed) { soundPlayed = true; Sound.eraChange(); journeyGlobe.setHighlight(ctyB ? ctyB.a3 : null); }
            journeyGlobe.setRoute({ from: A, to: B, t: 1 });
            journeyGlobe.setPins([fromPin, toPin]);
            journeyGlobe.setDrop(u);
            journeyGlobe.setOffset(-0.27 * u);
            journeyGlobe.setView(B, lerp(kFar, 3.4, u));
            if (u > 0.85) { cap.classList.remove('opacity-0'); cap.classList.add('journey-in'); }
          } else { js.finish(); return; }
          js.raf = requestAnimationFrame(frame);
        };
        js.finish = () => {
          if (js.done) return;
          js.done = true;
          cancelAnimationFrame(js.raf);
          if (!soundPlayed) Sound.eraChange();
          document.getElementById('journey-from').classList.add('opacity-0');
          journeyGlobe.setHighlight(ctyB ? ctyB.a3 : null);
          journeyGlobe.setRoute({ from: A, to: B, t: 1 });
          journeyGlobe.setPins([fromPin, toPin]);
          journeyGlobe.setDrop(1);
          journeyGlobe.setOffset(-0.27);
          journeyGlobe.setView(B, 3.4);
          cap.classList.remove('opacity-0'); cap.classList.add('journey-in');
        };
        js.raf = requestAnimationFrame(frame);
      });
    }
    function journeyTap() {
      const js = journeyState;
      if (!js) return;
      if (!js.done) { js.finish(); return; }
      journeyState = null;
      document.getElementById('modal-journey').classList.add('hidden');
      Sound.click();
      if (js.onDone) js.onDone();
    }
