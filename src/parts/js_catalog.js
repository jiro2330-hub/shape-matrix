    /* =========================================================================
     * 1. 유물 5종 & 21개 랜드마크 챕터 카탈로그 (시대순)
     * ========================================================================= */
    const SHAPES = {
      C: { id: 'C', name: '진주 구슬', shortName: '구슬', vertices: 0, stroke: '#17608a', grad: 'url(#relic-C)' },
      T: { id: 'T', name: '비취 삼각패', shortName: '삼각', vertices: 3, stroke: '#1b6530', grad: 'url(#relic-T)' },
      S: { id: 'S', name: '황금 석판', shortName: '석판', vertices: 4, stroke: '#94600c', grad: 'url(#relic-S)' },
      P: { id: 'P', name: '자수정 인장', shortName: '인장', vertices: 5, stroke: '#4a2f8c', grad: 'url(#relic-P)' },
      H: { id: 'H', name: '홍옥 성물', shortName: '성물', vertices: 6, stroke: '#8a2618', grad: 'url(#relic-H)' }
    };
    const ALL_SHAPE_IDS = ['C', 'T', 'S', 'P', 'H'];
    const CAGE_COLORS = ['#2f4560', '#b48a3c', '#6b4a86', '#4f8a9a', '#8a6a4a', '#5a6f8a'];
    const LINK_STYLES = [
      { color: '#6b4a86' },
      { color: '#2f4560' },
      { color: '#b48a3c' },
      { color: '#4f8a9a' }
    ];

    /*__CHAPTERS__ 장소 목록은 chapters200.js 에만 둔다 (tools/content/gen_chapters.py 가 만듦) */
    const CHAPTER_COUNT = CHAPTERS.length;
    // 챕터 1~8에서 새로 등장하는 규칙 (레벨 구성 로직은 v2와 동일)
    const CHAPTER_INTRO = [
      '기초 합계 · 새 규칙이 하나씩',
      '오각 인장(5) · 부등호',
      '대각선 합 · 합계 구역',
      '블라인드 홀/짝',
      '짝 링크 (= 같음 / ≠ 다름)',
      '육각 성물(6) · 5×5 격자',
      '서바이벌 · 하트 3개',
      '안개 · 옆 칸에 놓아 걷어내기'
    ];
    const RULE_NAMES = {
      noTouch: '인접 금지', latin: '라틴 방진', inequalities: '부등호', diagonals: '대각선 합', cages: '합계 구역',
      blindParity: '블라인드 홀/짝', links: '짝 링크', survival: '서바이벌', fog: '안개'
    };

    // 저장 키는 현재 탐험가(프로필)에 따라 정해짐 — 기본 탐험가는 기존 키 그대로
    let STORAGE_KEY = 'shape_matrix_world_tour_v1';
    let SESSION_KEY = 'shape_matrix_world_tour_session_v2';
    (() => {
      try {
        const pr = JSON.parse(localStorage.getItem('shape_matrix_profiles_v1') || 'null');
        if (pr && pr.active && pr.active !== 'p0') {
          STORAGE_KEY = `shape_matrix_world_tour_v1_${pr.active}`;
          SESSION_KEY = `shape_matrix_world_tour_session_v2_${pr.active}`;
        }
      } catch (e) { /* 무시 */ }
    })();
    const HINT_FILL_COST = 50;   // 레벨당 첫 채우기는 무료
    const AUTO_NOTES_COST = 80;
    const CHAPTER_BONUS = 1000;  // 챕터 50레벨 완전 복원 보너스
    // 출시 모드: true로 바꾸면 체험 모드가 사라지고, 지나온 챕터 + 다음 목적지 예고만 보여요.
    const LAUNCH_MODE = false;

    /* ---------- 라인 아이콘 (Lucide 계열, 잉크 스타일) ---------- */
    const ICONS = {
      gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
      coin: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>',
      star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
      heart: '<path d="M12 20s-7-4.4-9-8.6C1.6 8.3 3.6 5 6.8 5c2 0 3.3 1 5.2 3 1.9-2 3.2-3 5.2-3 3.2 0 5.2 3.3 3.8 6.4C19 15.6 12 20 12 20z"/>',
      map: '<path d="M14.1 5.55a2 2 0 0 0 1.8 0l3.66-1.83A1 1 0 0 1 21 4.62v12.76a1 1 0 0 1-.55.9l-4.56 2.27a2 2 0 0 1-1.79 0L9.9 18.45a2 2 0 0 0-1.79 0l-3.66 1.83A1 1 0 0 1 3 19.38V6.62a1 1 0 0 1 .55-.9l4.56-2.27a2 2 0 0 1 1.79 0z"/><path d="M15 5.76v15M9 3.24v15"/>',
      compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
      calendar: '<rect x="3" y="4.5" width="18" height="17" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/>',
      crown: '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 11H5z"/><path d="M5 21h14"/>',
      trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
      flask: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
      book: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 19.5A2 2 0 0 0 6 21h14M9 7h7M9 11h5"/>',
      chevL: '<path d="M15 18l-6-6 6-6"/>',
      chevR: '<path d="M9 18l6-6-6-6"/>',
      play: '<path d="M7 4.5v15l12-7.5z"/>',
      home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
      undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
      redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
      pencil: '<path d="M17 3l4 4L8 20H4v-4z"/><path d="M14 6l4 4"/>',
      bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
      eraser: '<path d="M7 21h13"/><path d="M4.6 15.6l9.9-9.9a2 2 0 0 1 2.8 0l2.1 2.1a2 2 0 0 1 0 2.8L11 19H8z"/><path d="M9 11l5 5"/>',
      refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/>',
      hash: '<path d="M5 9h14M5 15h14M10 3L8 21M16 3l-2 18"/>',
      lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
      cloud: '<path d="M17.5 19H8a5 5 0 1 1 1.1-9.9A6 6 0 0 1 20 11.5a3.75 3.75 0 0 1-2.5 7.5z"/>',
      x: '<path d="M18 6L6 18M6 6l12 12"/>',
      check: '<path d="M20 6L9 17l-5-5"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>',
      shrink: '<path d="M8 3v3a2 2 0 0 1-2 2H3M16 3v3a2 2 0 0 0 2 2h3M8 21v-3a2 2 0 0 0-2-2H3M16 21v-3a2 2 0 0 1 2-2h3"/>',
      cards: '<rect x="3" y="6" width="13" height="15" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v13"/>',
      send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
      gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v9H5v-9"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
      flame: '<path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-6 6-6 10-1-1-2-2-2-4-2 2-1 4-1 6 0 4 3 7 7 7z"/>',
      shop: '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13.5V21h14v-7.5"/><path d="M10 21v-4h4v4"/>',
      hourglass: '<path d="M6 2h12M6 22h12M7 2c0 5 10 6 10 10S7 17 7 22M17 2c0 5-10 6-10 10s10 5 10 10"/>',
      shield: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10z"/>',
      pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'
    };
    function ico(name, cls = 'w-5 h-5', fill = false) {
      const p = ICONS[name] || '';
      return `<svg class="${cls}" viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
    }
    function hydrateIcons(root = document) {
      root.querySelectorAll('i[data-ico]').forEach(el => {
        const cls = el.getAttribute('class') || 'w-5 h-5';
        el.outerHTML = ico(el.dataset.ico, cls, el.dataset.fill === '1').replace('<svg class="', `<svg ${el.id ? `id="${el.id}" ` : ''}class="`);
      });
    }
    const pad2 = n => String(n).padStart(2, '0');
