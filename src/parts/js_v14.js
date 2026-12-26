    /* =========================================================================
     * v14: 장소마다 색이 바뀌는 디자인
     *   PLACE_HUE(그림에서 뽑은 색상각, tools/content/make_palettes.py) 하나로 화면의 모든 색을 만든다.
     *   밝기는 여기서 고정하므로 어느 장소든 글자 대비가 같다 (검사 t15).
     * ========================================================================= */
    ICONS.more = '<circle cx="5.500" cy="12" r="1.400"/><circle cx="12" cy="12" r="1.400"/><circle cx="18.500" cy="12" r="1.400"/>';
    function oklch(L, C, h) {   // → [r,g,b]. 화면에 없는 색이면 진하기만 줄임
      const t = h * Math.PI / 180;
      for (; ;) {
        const a = C * Math.cos(t), b = C * Math.sin(t);
        const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
        const v = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
        if (C < 0.004 || v.every(x => x > -0.002 && x < 1.002)) return v.map(x => { x = Math.max(0, Math.min(1, x)); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); });
        C *= 0.94;
      }
    }
    function placeTheme(h) {
      const c = (L, C, d = 0) => '#' + oklch(L, C, h + d).map(x => x.toString(16).padStart(2, '0')).join('');
      return {
        deep: c(0.3, 0.055), deepRgb: oklch(0.3, 0.055, h).join(','), nav: c(0.255, 0.048), track: c(0.44, 0.06), light: c(0.87, 0.125), onLight: c(0.23, 0.05), soft: c(0.88, 0.045), text: c(0.97, 0.018),
        bg: c(0.905, 0.05), bgRgb: oklch(0.905, 0.05, h).join(','), cell: c(0.972, 0.018), fixed: c(0.835, 0.066), diag: c(0.94, 0.04), dock: c(0.97, 0.02), key: c(0.905, 0.045),
        page: c(0.982, 0.009), card: c(0.945, 0.024), line: c(0.88, 0.03), ink: c(0.255, 0.04), ink2: c(0.36, 0.045), muted: c(0.44, 0.05), main: c(0.38, 0.08), mainOn: c(0.98, 0.015)
      };
    }
    var _theme = placeTheme(105), _themeKey = '';
    function paintPlace(only) {
      if (!state.save) return;
      const sm = state.sessionMeta, inGame = state.screen === 'game' && sm && sm.level;
      const m = only || (inGame ? getEraMeta(sm.level) : shownEra());
      if (m.key === _themeKey) return;
      _themeKey = m.key;
      const t = _theme = placeTheme(PLACE_HUE[m.key] || 105), st = document.documentElement.style;
      const put = {
        deep: t.deep, 'deep-rgb': t.deepRgb, nav: t.nav, track: t.track, light: t.light, 'on-light': t.onLight, soft: t.soft, ptext: t.text,
        gbg: t.bg, 'gbg-rgb': t.bgRgb, cell: t.cell, fixed: t.fixed, diag: t.diag, dock: t.dock, key: t.key,
        page: t.page, card: t.card, rule: t.line, ink: t.ink, 'ink-2': t.ink2, muted: t.muted, sepia: t.muted, green: t.main, 'main-on': t.mainOn, night: t.deep
      };
      Object.keys(put).forEach(k => st.setProperty(`--${k}`, put[k]));
    }
    function closeMore() { document.getElementById('modal-more').classList.add('hidden'); }
    (function () {
      const _igs = initGameSession;
      initGameSession = function () { const r = _igs.apply(this, arguments); paintShell(); return r; };
    })();
