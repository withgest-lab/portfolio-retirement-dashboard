// 화면 꽉 채움·입력 박스 통일 검사 — ios-design 스킬 8절. 보고 전 "모든 화면 × 펼침·펼침+90도"에서 돌린다.
//
// 사용(CLI, playwright가 NODE_PATH에 있어야 함):
//   node .claude/skills/ios-design/fit-audit.js retirement            # 현금흐름 4탭(1·2단계 설계/결과/세금 상식) + 결과 보기 6종(연 현금흐름·연 자산 흐름·요약·건보료 예상·근거·위기 점검&부족 대책, 자동 설계 확정 경로 포함)
//   node .claude/skills/ios-design/fit-audit.js portfolio --seed      # 포트폴리오 전 화면(가상 데이터 25종목·매매 60건·스냅샷 30개를 심어서)
//   node .claude/skills/ios-design/fit-audit.js home | signals | all
//   --vps 750x832,412x860: 그 크기만(뷰포트를 나눠 동시에 돌릴 때. 접힘 동작 비교는 750x832가 함께 있어야 한다)
//   옵션: --folded(접힘 384·412 추가: 가로 넘침 + 글자 겹침 0) --boxes(입력 박스 통일 검사 추가) --base http://localhost:4173/ --extra(이전 검증 폭 904/1003 등 7개 추가)
// 사용(코드):  const fa = require('<이 파일>');  console.log(await fa.measureFit(page));  console.log(await fa.measureBoxes(page));
//
// 기준(FAIL) — 말하지 않아도 항상 적용되는 규칙:
//   ① 펼침·펼침+90도(750×832·750×700·832×750·832×620 + 크롬 안쪽 높이 750×650·832×576)에서 세로 넘침 0(스크롤 잠금 포함)·가로 넘침 0
//   ② 화면 아래 빈 공간 ≤ MAX_BLANK(20px, 바깥 여백 포함) — 남는 높이는 카드·행·차트가 채운다
//   ③ 휠로 끌어도 scrollTop 0(터치 유격 없음)
//   ④ 입력 박스 통일(--boxes): 같은 줄 컨트롤 높이 차 ≤ 1px, 높이 종류 ≤ 2, 폭 종류 ≤ 3, 어긋난 왼쪽 선(2~12px 차) 0
//      현금흐름 1·2단계(BALANCE)는 폭 종류 대신 균형으로 본다(접힘 포함): 값의 좌우 여백 차 ≤ 4px, 입력 칸 글꼴 1종, 카드마다 박스 왼쪽·오른쪽 끝 ≤ 3곳이고 0.6~12px 어긋남 0
//   ⑤ 겹침·두 줄(--boxes, DESIGN_GUIDELINES 22절): 같은 행의 입력·선택·단위(세·만·%)·라벨 사각형이 1px 넘게 겹침 0, 라벨·단위가 두 줄로 꺾임 0, 입력 값이 칸 밖으로 잘림 0
//   ⑥ 글자 겹침(--boxes 또는 --folded, 모든 폭): 화면에 보이는 글자 줄 사각형끼리 겹침 0 — 카드 밖으로 삐져나온 글자·축소 사슬로 서로 눌린 글자를 잡는다(2026-10-10 시뮬레이션 접힘 사고 재발 방지)
//   ⑦ 접힘이 주 화면(--folded, FOLD_DONE에 든 앱 — DESIGN_GUIDELINES 34절): 글자 10.5px 이상(예외 FOLD_SMALL_OK), 누르는 요소 높이 28px 이상,
//      펼침 750×832에서 보이는 버튼·링크·선택칸은 접힘에서도 화면·⋯ 메뉴·행 시트 중 한 곳에 반드시 있다(이름으로 비교)
//   ⑧ 칸이 따로 스크롤하는 화면(매매전략 펼침의 왼쪽 목록·오른쪽 상세 — DESIGN_GUIDELINES 35절): 화면 자체는 ①~③ 그대로 지키고, 칸 안은 끝까지 내려가며 글자 겹침 0·가로 넘침 0
//   ⑨ 빡빡한 간격(--boxes 또는 --folded — DESIGN_GUIDELINES 36절): 버튼·탭·기간 줄 아래 글자는 6px 이상, 라벨은 자기 박스보다 앞 칸 박스에서 1.6배 이상 멀리
// 예외(내용이 본질적으로 긴 화면): LONG 목록 — 가로 넘침 0만 검사. 접힘은 가로 0 + 글자 겹침 0.

const MAX_BLANK = 20;
// 실기기(Fold7 안쪽 화면 1968×2184px ÷ 밀도 2.625) 캡처 비교로 확정(2026-10-10): 펼침 기본 ≈ 750px, 펼침+90도 ≈ 832px. 높이는 주소창 유무로 2종.
const REAL = [[750, 650], [832, 576]];   // 실기기 크롬(주소창·탭 줄이 보일 때) 안쪽 높이 — 832×620은 통과하는데 832×576에서 아래가 105px 비던 문제(2026-12-25)를 잡는다
const VIEWPORTS = [[750, 832], [750, 700], [832, 750], [832, 620]];
const EXTRA = [[904, 900], [904, 780], [1003, 810], [1003, 700], [904, 850], [1003, 760], [1003, 620]];   // 이전 검증 폭(--extra) — 넓은 화면 회귀 확인용
// 접힘(--folded): 실기기 접힌 화면은 ≈411px(커버)·좁은 쪽 384px 둘 다 본다 — 세로 스크롤은 허용, 가로 넘침·글자 겹침은 0
const FOLDEDS = [[384, 800], [412, 860]];
// 긴 화면(세로 스크롤 허용) — 내용이 본질적으로 길거나 사용자 데이터 행 수에 따라 늘어나는 목록. 짧을 때는 마지막 카드가 화면 끝까지 늘어나 빈 공간이 없어야 한다(fillScrollerCard).
const LONG = new Set(['retirement/tax', 'signals/view', 'folded',
  'portfolio/portfolio', 'portfolio/tradelog', 'portfolio/dashboard/alloc', 'portfolio/returns/monthly_table', 'portfolio/dividend/monthly', 'portfolio/dividend/stock',
  'portfolio/tax/cgt', 'portfolio/returns/principal']);   // 양도세 매도 행·원금기록장 입출금 행은 사용자 데이터 수만큼 늘어남

// 화면 안에서 실제로 보이는 내용의 가장 아래(뷰포트 기준)와 넘침을 잰다
const IN_PAGE_FIT = () => {
  const de = document.documentElement, body = document.body;
  const cands = [];
  try { if (typeof getScroller === 'function') cands.push(getScroller()); } catch (e) {}
  cands.push(body, document.scrollingElement || de);
  const sc = cands.filter(Boolean).reduce((a, b) => ((b.scrollHeight - b.clientHeight) > (a.scrollHeight - a.clientHeight) ? b : a), cands.find(Boolean));
  const locked = [sc, body, de].some(e => e && e.classList && e.classList.contains('fit-noscroll'));
  let low = 0;
  const root = sc === document.scrollingElement ? body : sc;
  root.querySelectorAll('*').forEach(el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (r.height < 2 || r.width < 2 || cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed' || cs.opacity === '0') return;
    if (r.top >= innerHeight) return;
    if (el.closest('.top-bar, .tabbar, .subtabbar, .main-tabs, [aria-hidden="true"]')) return;
    low = Math.max(low, Math.min(r.bottom, innerHeight));
  });
  return { over: Math.max(0, sc.scrollHeight - sc.clientHeight), locked, hS: Math.max(0, Math.max(de.scrollWidth, body.scrollWidth) - innerWidth), blank: Math.max(0, Math.round(innerHeight - low)), vh: innerHeight };
};

// 입력 박스(숫자·나이·선택·읽기전용) 크기·정렬 검사
const IN_PAGE_BOXES = () => {
  const vis = e => e.offsetParent !== null && !['hidden', 'range', 'checkbox', 'radio', 'file'].includes(e.type) && e.getBoundingClientRect().height > 8 && e.getBoundingClientRect().width > 8;
  const els = [...document.querySelectorAll('input, select')].filter(vis);
  const box = e => { const r = (e.closest('.fm-bx') || e).getBoundingClientRect(); /* 라벨이 든 폼 칸(.fm-bx)은 상자 전체가 입력 박스 */ return { id: e.id || e.name || e.className.toString().slice(0, 14) || e.tagName, top: r.top, left: r.left, h: Math.round(r.height), w: Math.round(r.width) }; };
  const items = els.map(box);
  const kinds = (arr, key, tol) => { const out = []; arr.map(i => i[key]).sort((a, b) => a - b).forEach(v => { if (!out.length || v - out[out.length - 1] > tol) out.push(v); }); return out; };
  // ① 같은 줄(top 차 ≤ 4px) 컨트롤의 높이 차
  const sameLine = [];
  const byTop = items.slice().sort((a, b) => a.top - b.top);
  for (let i = 0; i < byTop.length; i++) {
    const row = [byTop[i]];
    while (i + 1 < byTop.length && byTop[i + 1].top - byTop[i].top <= 4) row.push(byTop[++i]);
    if (row.length > 1) { const hs = row.map(r => r.h); if (Math.max(...hs) - Math.min(...hs) > 1) sameLine.push(row.map(r => r.id + ':' + r.h).join(' / ')); }
  }
  // ④ 어긋난 왼쪽 선: 같은 카드·패널 안에서 왼쪽 위치가 2~12px 차이로 비슷하게 늘어선 입력(같은 열인데 안 맞는 것)
  const nearMiss = [];
  const groups = new Map();
  els.forEach((e, i) => { const c = e.closest('.acct-card, .sec-card, .inline-panel, .basic-row, .modal, .fm, .card') || document.body; if (!groups.has(c)) groups.set(c, []); groups.get(c).push(items[i]); });
  groups.forEach(list => { const ls = list.slice().sort((x, y) => x.left - y.left); for (let i = 1; i < ls.length; i++) { const d = ls[i].left - ls[i - 1].left; if (d >= 2 && d <= 12) nearMiss.push(ls[i - 1].id + '↔' + ls[i].id + '(' + Math.round(d) + 'px)'); } });
  // ⑤ 겹침·두 줄·잘림 — 같은 행(.health-input-row/.irow/.fm-f 등) 안의 컨트롤·단위·라벨 사각형 교차, 글자 두 줄 꺾임, 입력 값 잘림
  const rowSel = '.health-input-row, .irow, .fm-f, .ymon-amt, .irow-ctrl, .hir-range';
  const parts = [...document.querySelectorAll('input, select, .unit-tag, .hir-label, .ilabel, .req-st')].filter(e => {
    if (e.offsetParent === null || ['hidden', 'range', 'checkbox', 'radio', 'file'].includes(e.type)) return false;
    if (e.closest('[aria-hidden="true"]') || getComputedStyle(e).visibility === 'hidden') return false;
    const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2;
  });
  const nm = e => (e.id || e.name || (e.className && e.className.toString().split(' ')[0]) || e.tagName) + (e.matches('.unit-tag, .hir-label, .ilabel, .req-st') ? '「' + e.textContent.trim().slice(0, 8) + '」' : '');
  const overlaps = [], wraps = [], clipped = [];
  const byRow = new Map();
  parts.forEach(e => { for (let r = e.closest(rowSel); r; r = r.parentElement && r.parentElement.closest(rowSel)) { if (!byRow.has(r)) byRow.set(r, []); byRow.get(r).push(e); } });
  byRow.forEach(list => {
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.contains(b) || b.contains(a)) continue;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ox > 1 && oy > 1) overlaps.push(nm(a) + '×' + nm(b) + '(' + Math.round(ox) + 'px)');
    }
  });
  parts.forEach(e => {
    if (e.matches('input, select')) { if (e.tagName === 'INPUT' && e.value && e.scrollWidth > e.clientWidth + 1 && e.type !== 'date') clipped.push(nm(e) + '=' + e.value.slice(0, 8)); return; }
    const tw = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), tops = [];   // 글자 노드만(ⓘ 버튼 같은 인라인 요소는 제외 — 줄 높이 차로 오탐)
    for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.textContent.trim() || n.parentElement.closest('button')) continue; const rg = document.createRange(); rg.selectNodeContents(n); [...rg.getClientRects()].filter(r => r.width > 1).forEach(r => tops.push(Math.round(r.top))); }
    if (tops.length && Math.max(...tops) - Math.min(...tops) > 4) wraps.push(nm(e));
    else if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') clipped.push(nm(e));
  });
  // 폭 종류: 내용에 맞춘 select(.hir-input)와 의도된 전용 폭(.hir-wide)은 3단계(sm/md/lg) 판정에서 뺀다(높이·정렬·겹침은 그대로 검사)
  const wItems = items.filter((_, i) => !(els[i].matches('.hir-wide') || (els[i].tagName === 'SELECT' && els[i].classList.contains('hir-input'))));
  return { count: items.length, hKinds: kinds(items, 'h', 1), wKinds: kinds(wItems, 'w', 2), sameLine, nearMiss, overlaps, wraps, clipped };
};

async function measureFit(page) {
  const m = await page.evaluate(IN_PAGE_FIT);
  const w = await page.viewportSize();
  await page.mouse.move(Math.round(w.width / 2), Math.round(w.height / 2));
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(120);
  const top = await page.evaluate(() => { const c = [document.body, document.scrollingElement]; try { if (typeof getScroller === 'function') c.push(getScroller()); } catch (e) {} return Math.max(...c.filter(Boolean).map(e => e.scrollTop || 0)); });
  await page.evaluate(() => { [document.body, document.scrollingElement].forEach(e => e && (e.scrollTop = 0)); try { const s = getScroller(); if (s) s.scrollTop = 0; } catch (e) {} });
  return Object.assign(m, { wheelTop: Math.round(top) });
}
async function measureBoxes(page) { return page.evaluate(IN_PAGE_BOXES); }

// 입력 박스 균형(현금흐름 1·2단계, 접힘 포함): 값의 좌우 여백 차, 글꼴 종류, 카드마다 박스 왼쪽·오른쪽 끝이 맞는지
const IN_PAGE_BALANCE = () => {
  const cx = document.createElement('canvas').getContext('2d'), R = v => Math.round(v * 10) / 10, px = v => parseFloat(v) || 0;
  const lop = [], fonts = new Set(), groups = new Map();
  document.querySelectorAll('input, select').forEach(e => {
    const c = getComputedStyle(e), r = e.getBoundingClientRect(), sel = e.tagName === 'SELECT';
    if (e.offsetParent === null || ['hidden', 'range', 'checkbox', 'radio', 'file'].includes(e.type) || c.visibility === 'hidden' || r.width < 9) return;
    const bl = px(c.borderLeftWidth), br = px(c.borderRightWidth);
    const L = r.left + (sel ? bl : 0), W = r.width - (sel ? bl + br : 0);   // 선택 칸의 투명 테두리(⌄ 자리)는 박스가 아니다
    const val = sel ? e.options[e.selectedIndex].text : e.value, pc = getComputedStyle(e, val ? undefined : '::placeholder');
    cx.font = pc.fontWeight + ' ' + pc.fontSize + ' ' + c.fontFamily;
    const pl = px(c.paddingLeft) + (sel ? 0 : bl), pr = px(c.paddingRight) + (sel ? 0 : br), free = W - pl - pr - cx.measureText(val || e.placeholder).width;
    const al = sel ? c.textAlignLast : c.textAlign, a = al === 'center' ? .5 : (al === 'right' || al === 'end') ? 1 : 0;
    const d = Math.abs((pl + free * a) - (pr + free * (1 - a)));
    if (d > 4) lop.push(e.id + '(' + Math.round(d) + 'px)');
    fonts.add(c.fontFamily.split(',')[0].replace(/"/g, ''));
    const g = e.closest('.acct-card, .hi-col, .sec-card, .basic-row') || document.body;
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push({ id: e.id, l: R(L), r: R(L + W) });
  });
  const edges = [];
  groups.forEach((list, g) => ['l', 'r'].forEach(k => {
    const s = list.slice().sort((x, y) => x[k] - y[k]); let n = 1;
    for (let i = 1; i < s.length; i++) { const d = s[i][k] - s[i - 1][k]; if (d > .6) n++; if (d > .6 && d <= 12) edges.push((k === 'l' ? '왼쪽 ' : '오른쪽 ') + s[i - 1].id + '↔' + s[i].id + '(' + R(d) + 'px)'); }
    if (n > 3 && !g.matches('.basic-row')) edges.push((k === 'l' ? '왼쪽' : '오른쪽') + ' 끝 ' + n + '곳 ' + (g.className || g.tagName));
  }));
  return { lop, fonts: [...fonts], edges };
};
async function measureBalance(page) { return page.evaluate(IN_PAGE_BALANCE); }
const judgeBalance = b => {
  const f = [];
  if (b.lop.length) f.push('값 치우침 ' + b.lop.length + '칸 ' + b.lop.slice(0, 4).join(','));
  if (b.fonts.length > 1) f.push('입력 칸 글꼴 ' + b.fonts.join('/'));
  if (b.edges.length) f.push('박스 끝 안 맞음 ' + b.edges.length + '건 ' + b.edges.slice(0, 4).join(','));
  return f;
};
const BALANCE = new Set(['retirement/design', 'retirement/step2']);   // 카드 격자를 쓰는 입력 화면(폭 3단계 대신 '끝 맞춤'으로 판정)
// 화면에 보이는 글자 줄(텍스트 노드별 Range 사각형)끼리 2px 넘게 겹치는 쌍을 찾는다. 스크롤 영역·overflow:hidden 안에서 잘려 안 보이는 부분은 제외.
const IN_PAGE_TEXTOVERLAP = () => {
  const skip = 'script,style,canvas,svg,#ipop,.chart-tooltip,.ipop,.toast,select,option,textarea,input';
  const rects = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.trim();
    if (!t) continue;
    const el = n.parentElement;
    if (!el || el.closest(skip)) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    let hidden = false;
    for (let a = el; a && a !== document.body; a = a.parentElement) { const c = getComputedStyle(a); if (c.display === 'none' || c.visibility === 'hidden' || (c.position === 'fixed' && +c.zIndex >= 300)) { hidden = true; break; } }   // 떠 있는 일시 오버레이(토스트·풍선·말풍선)는 대상 아님
    if (hidden) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    [...rg.getClientRects()].forEach(r => {
      if (r.width < 2 || r.height < 4) return;
      // 자기 자신·조상 중 overflow가 visible이 아닌 상자로 사각형을 잘라(말줄임·스크롤 영역) 실제로 보이는 부분만 남긴다
      let L = r.left, T = r.top, R = r.right, B = r.bottom, vis = true;
      for (let a = el; a && a !== document.documentElement; a = a.parentElement) {
        const c = getComputedStyle(a);
        if (c.overflowX === 'visible' && c.overflowY === 'visible') continue;
        const b = a.getBoundingClientRect();
        L = Math.max(L, b.left); T = Math.max(T, b.top); R = Math.min(R, b.right); B = Math.min(B, b.bottom);
        if (R - L < 2 || B - T < 4) { vis = false; break; }
      }
      if (vis) rects.push({ l: L, t: T, r: R, b: B, s: t.slice(0, 14), el });
    });
  }
  const hits = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (a.el === b.el) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    if (w > 2 && h > 3) hits.push(a.s + '↔' + b.s);
  }
  return { count: rects.length, hits };
};
async function measureOverlap(page) { return page.evaluate(IN_PAGE_TEXTOVERLAP); }
// ⑨ 빡빡한 간격: 버튼·탭·기간 줄 바로 아래에 다른 글자(그래프 안 글자 포함)가 GAP_MIN 안으로 붙은 곳, 라벨이 자기 박스보다 앞 칸 박스에 가까운(또는 엇비슷한) 곳.
//    거리는 줄 상자가 아니라 눈에 보이는 글자 높이로 잰다(줄 높이 안의 빈 곳 때문에 붙어 보여도 통과하던 문제).
const GAP_MIN = 6;
const IN_PAGE_GAPS = MIN => {
  const R = v => Math.round(v * 10) / 10;
  const shown = (x, y, e) => { const h = document.elementFromPoint(x, y); return !h || h === e || e.contains(h) || h.contains(e) || (h.closest('svg') && h.closest('svg') === e.closest('svg')); };   // 떠 있는 창·머리글에 가린 것은 뺀다
  const seen = e => { for (let a = e; a && a !== document.body; a = a.parentElement) { const c = getComputedStyle(a); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0) return false; } return true; };
  const texts = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const e = n.parentElement, t = n.textContent.trim();
    if (!t || !e || e.closest('script,style,select,option,title,textarea,noscript,.toast') || !seen(e)) continue;
    const sv = e.closest('svg'), fs = parseFloat(getComputedStyle(e).fontSize) * (sv && sv.viewBox.baseVal && sv.viewBox.baseVal.width ? sv.getBoundingClientRect().width / sv.viewBox.baseVal.width : 1);
    const g = document.createRange(); g.selectNodeContents(n);
    for (const r of g.getClientRects()) {
      if (r.width < 3 || r.height < 5 || r.top < 0 || r.bottom > innerHeight || !shown(r.left + r.width / 2, r.top + r.height / 2, e)) continue;
      const base = r.top + r.height * 0.8; texts.push({ e, t: t.slice(0, 14), l: r.left, r: r.right, a: base - fs * 0.79, b: base + fs * 0.09 });
    }
  }
  const hits = [];
  document.querySelectorAll('button, [role="tab"], .period-group, .period-tabs, .chip').forEach(x => {
    const r = x.getBoundingClientRect();
    if (r.width < 24 || r.height < 18 || r.height > 80 || r.top < 0 || r.bottom > innerHeight || x.closest('table') || !seen(x) || !shown(r.left + r.width / 2, r.top + r.height / 2, x)) return;
    const c = getComputedStyle(x), bg = c.backgroundColor.match(/[\d.]+/g) || [];
    if ((bg.length > 3 && +bg[3] < 0.04) || c.backgroundColor === 'transparent') return;   // 바탕이 안 보이는 버튼은 붙어 보이지 않는다
    let best = null;
    texts.forEach(t => { if (x.contains(t.e) || Math.min(t.r, r.right) - Math.max(t.l, r.left) < 6) return; const d = t.a - r.bottom; if (d > -3 && d < MIN && (!best || d < best[0])) best = [d, t.t]; });
    if (best) hits.push((x.textContent.trim().slice(0, 8) || x.className || x.tagName) + ' 아래 "' + best[1] + '" ' + R(best[0]) + 'px');
  });
  document.querySelectorAll('.acct-body').forEach(k => {
    const bs = [...k.querySelectorAll('input, select')].filter(e => e.offsetHeight).map(e => e.getBoundingClientRect());
    texts.filter(t => k.contains(t.e) && t.e.closest('.ilabel')).forEach(t => {
      const own = Math.min(...bs.filter(b => b.top > t.b - 2).map(b => b.top - t.b)), prev = Math.min(...bs.filter(b => b.bottom < t.a + 2).map(b => t.a - b.bottom));
      if (isFinite(own) && isFinite(prev) && prev < own * 1.6) hits.push('라벨 ' + t.t + ': 자기 칸 ' + R(own) + 'px·앞 칸 ' + R(prev) + 'px');
    });
  });
  return hits;
};
async function measureGaps(page) { return page.evaluate(IN_PAGE_GAPS, GAP_MIN); }
const judgeGaps = h => h.length ? ['붙음 ' + h.length + '건 ' + [...new Set(h)].slice(0, 3).join(' / ')] : [];

// ⑧ 따로 스크롤하는 칸: 한 칸 높이씩 끝까지 내려가며 글자 겹침, 가로 넘침을 잰다. 칸 안에서 실제로 스크롤하는 상자는 칸 자신이거나 그 안의 가장 긴 상자
async function measurePane(page, sel) {
  const at = y => page.evaluate(([sel, y]) => {
    const p = document.querySelector(sel); if (!p || !p.getClientRects().length) return null;
    const b = [p, ...p.querySelectorAll('*')].filter(e => /auto|scroll/.test(getComputedStyle(e).overflowY)).sort((x, z) => z.scrollHeight - x.scrollHeight)[0]; if (!b) return null;
    b.scrollTop = y; return { sh: b.scrollHeight, ch: b.clientHeight, hx: b.scrollWidth - b.clientWidth, bottom: Math.round(innerHeight - p.getBoundingClientRect().bottom) };
  }, [sel, y]);
  const m = await at(0); if (!m) return ['칸 없음 ' + sel];
  const f = m.hx > 0 ? [sel + ' 가로 넘침 ' + m.hx] : [];
  if (m.bottom > MAX_BLANK) f.push(sel + ' 아래 빈 공간 ' + m.bottom);
  const step = Math.max(m.ch - 40, 80);
  for (let y = step, n = 0; y < m.sh && n < 40; y += step, n++) { await at(y); f.push(...judgeOverlap(await measureOverlap(page)).map(t => sel + ' ' + t)); }
  await at(0);
  return [...new Set(f)];
}

// ⑦ 접힘 전용 검사
const FOLD_DONE = new Set(['portfolio', 'signals', 'retirement']);   // 접힘 개편을 마친 앱(새 앱은 개편하면서 추가)
const FOLD_SMALL_OK = '.hold-mkt, .vbar-xaxis, .vbar-value, .fi-bar-cap, .fi-guide, .fi-m, svg';   // 시장지표 8칸(사용자 요청)·차트 축 글자(매매전략 그래프는 svg)
const IN_PAGE_SMALL = okSel => {
  const small = {}, low = {}, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = w.nextNode())) {
    const t = n.textContent.trim(), el = n.parentElement;
    if (!t || !el || el.closest('script,style,option') || el.closest(okSel) || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
    const f = parseFloat(getComputedStyle(el).fontSize);
    if (f < 10.45) { const k = (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : el.tagName.toLowerCase()) + ' ' + f + 'px'; (small[k] = small[k] || []).push(t.slice(0, 10)); }
  }
  document.querySelectorAll('button,a[href],select,[role=switch]').forEach(e => {
    const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || getComputedStyle(e).visibility === 'hidden' || r.height >= 27.5) return;
    if (getComputedStyle(e, '::after').position === 'absolute' && parseFloat(getComputedStyle(e, '::after').top) < 0) return;   // 누르는 범위를 ::after로 넓힌 작은 아이콘(ⓘ)
    const k = (e.id || e.className || e.tagName) + ' ' + Math.round(r.height) + 'px'; low[k] = (low[k] || 0) + 1;
  });
  return { small: Object.entries(small).map(([k, v]) => k + '×' + v.length + '(' + v[0] + ')'), low: Object.entries(low).map(([k, v]) => k + '×' + v) };
};
const measureFoldSmall = page => page.evaluate(IN_PAGE_SMALL, FOLD_SMALL_OK);
const judgeFoldSmall = m => (m.small.length ? ['작은 글자 ' + m.small.slice(0, 5).join(', ')] : []).concat(m.low.length ? ['낮은 버튼 ' + m.low.slice(0, 5).join(', ')] : []);
// 화면에 보이는 "할 수 있는 일"의 이름들. 숫자는 빼고 비교한다(건수·금액이 달라도 같은 동작)
const IN_PAGE_ACTIONS = () => [...new Set([...document.querySelectorAll('button,a[href],select,[role=button],[role=switch]')]
  .filter(e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.sg-row') && e.getAttribute('aria-current') !== 'page'; })   // 종목 줄은 데이터, 지금 앱 칩은 제목
  .map(e => (e.tagName === 'SELECT' ? 'select:' + e.id : e.getAttribute('aria-label') || e.textContent.trim() || e.title || '').replace(/[\d.,%]+/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean))];
// 접힘에서 이름이 다른 같은 동작
const FOLD_ALIAS = { '종목별 가격 차트': '가격 차트 · 이력', '다크 모드로 전환': '다크 모드', '라이트 모드로 전환': '다크 모드', '데이터 읽는 법 열기': '데이터 읽는 법' };
const measureActions = async (page, folded) => {
  const out = await page.evaluate(IN_PAGE_ACTIONS);
  if (!folded) return out;
  // ⋯ 메뉴와 첫 행 시트를 실제로 열어 그 안의 동작도 센다
  for (const open of [() => typeof openMoreMenu === 'function' && openMoreMenu(), () => { const r = document.querySelector('.page.active tbody tr[onclick*="Sheet("]'); if (r) r.click(); }]) {
    await page.evaluate(open); await page.waitForTimeout(350);
    out.push(...await page.evaluate(() => [...document.querySelectorAll('.ios-menu .ios-menu-item, .ios-menu .btn')].map(e => e.textContent.replace(/\s+/g, ' ').trim())));
    await page.evaluate(() => typeof closeFoldPop === 'function' && closeFoldPop()); await page.waitForTimeout(250);
  }
  return out;
};
// 매매전략: 두 줄 목록의 첫 줄을 눌러 크게 보기가 열리는지 보고, 그 안의 동작도 센다(펼침 목록 카드의 '크게 보기'·'알아두실 점' 자리)
const measureSignalRow = async page => {
  if (!await page.evaluate(() => { const r = document.querySelector('.sg-row'); if (r) r.click(); return !!r; })) return [];
  await page.waitForFunction(() => document.querySelector('#fullscreen-card svg.detail-chart'), null, { timeout: 15000 }).catch(() => {});   // 기간 칩은 차트와 함께 나온다
  const out = await page.evaluate(() => document.querySelector('.fullscreen-backdrop.open') ? ['크게 보기', ...[...document.querySelectorAll('.fullscreen-backdrop button')].map(e => (e.getAttribute('aria-label') || e.textContent).replace(/[\d.,%]+/g, '').replace(/\s+/g, ' ').trim())] : []);
  await page.evaluate(() => closeFullscreen());
  return out;
};
const FOLD_TEXT = new Set(['그래프 읽는 법']);   // 접힘은 같은 설명을 버튼(ⓘ)이 아니라 글로 늘 보여 준다(원금 vs 자산가치 아래 안내 줄)
const missingActions = (wide, fold) => wide.map(x => FOLD_ALIAS[x] || x).filter(x => !fold.includes(x) && !FOLD_TEXT.has(x));

const judgeFit = (m, isLong) => {
  const f = [];
  if (m.hS > 0) f.push('가로 넘침 ' + m.hS);
  if (isLong) return f;
  if (m.over > 0 && !m.locked) f.push('세로 넘침 ' + m.over);
  if (m.blank > MAX_BLANK) f.push('아래 빈 공간 ' + m.blank);
  if (m.wheelTop > 0) f.push('휠 후 scrollTop ' + m.wheelTop);
  return f;
};
const judgeOverlap = o => (o && o.hits.length ? ['글자 겹침 ' + o.hits.length + '건: ' + o.hits.slice(0, 3).join(' | ')] : []);
const judgeBoxes = (b, grid) => {
  const f = [];
  if (b.sameLine.length) f.push('같은 줄 높이 차: ' + b.sameLine.slice(0, 3).join(' | '));
  if (b.hKinds.length > 2) f.push('높이 종류 ' + b.hKinds.length + '(' + b.hKinds.join('/') + ')');
  if (b.wKinds.length > 3 && !grid) f.push('폭 종류 ' + b.wKinds.length + '(' + b.wKinds.join('/') + ')');
  if (b.nearMiss.length) f.push('어긋난 왼쪽 선 ' + b.nearMiss.slice(0, 4).join(','));
  if (b.overlaps && b.overlaps.length) f.push('겹침 ' + b.overlaps.slice(0, 4).join(','));
  if (b.wraps && b.wraps.length) f.push('두 줄 꺾임 ' + b.wraps.slice(0, 4).join(','));
  if (b.clipped && b.clipped.length) f.push('잘림 ' + b.clipped.slice(0, 4).join(','));
  return f;
};

// 가상 포트폴리오(공개 저장소 규칙: 가상의 둥근 값만) — 목록형 화면을 현실적인 행 수로 점검하기 위해 감사 스크립트 안에서만 심는다
const seedAssets = () => {
  const rows = [], mk = (i, t, n, acct, mkt, q, avg, cur, ccy) => rows.push({ id: 's' + i, ticker: t, name: n, acctType: acct, market: mkt, quantity: q, avgPrice: avg, currentPrice: cur, prevPrice: cur, currency: ccy });
  for (let i = 1; i <= 12; i++) mk(i, 'KR' + i, '국내종목 ' + i, i % 3 ? 'general' : 'isa', 'kr', 10 * i, 10000 * i, 11000 * i, 'KRW');
  for (let i = 13; i <= 22; i++) mk(i, 'US' + i, '미국종목 ' + i, 'general', 'us', 5 * (i - 12), 100 + 10 * (i - 12), 120 + 10 * (i - 12), 'USD');
  for (let i = 23; i <= 25; i++) mk(i, 'ETF' + i, '글로벌ETF ' + i, i % 2 ? 'pension_personal' : 'irp', 'global', 100 * (i - 22), 15000, 16000, 'KRW');
  const TYPES = ['Core', '주도주', '유망주', '원자재', '안전자산'], COS = ['가상증권A', '가상증권B', '가상은행C'];
  rows.forEach((r, i) => { r.assetType = TYPES[i % TYPES.length]; r.company = COS[i % COS.length]; });
  return rows;
};
// 매매 이력 60건(매수·매도·배당·입금) — 둥근 가상 값
const seedTradeLog = () => {
  const assets = seedAssets(), out = [], day = 86400000, now = Date.now();
  for (let i = 0; i < 60; i++) {
    const a = assets[i % assets.length], kind = ['buy', 'sell', 'dividend', 'buy', 'sell'][i % 5], fx = a.currency === 'USD' ? 1400 : 1;
    const at = now - (i + 1) * 11 * day, qty = 1 + (i % 7), price = a.currentPrice;
    if (kind === 'dividend') out.push({ id: 't' + i, name: a.name, ticker: '—', type: 'dividend', at, acctType: 'cash', assetType: null, company: a.company, price: null, quantity: null, currency: a.currency, totalKRW: 30000 + 1000 * (i % 9), pnl: 30000 + 1000 * (i % 9), pnlPct: null, reason: '', cashAdjusted: null });
    else out.push({ id: 't' + i, name: a.name, ticker: a.ticker, type: kind, at, acctType: a.acctType, assetType: a.assetType, company: a.company, market: a.market, price, quantity: qty, currency: a.currency, totalKRW: Math.round(price * qty * fx), pnl: kind === 'sell' ? Math.round(price * qty * fx * 0.08) : null, pnlPct: kind === 'sell' ? 8 : null, reason: kind === 'sell' ? '목표 수익 달성' : '', cashAdjusted: null });
  }
  // 원금기록장 행(입금·출금·배당 자동 입금) — 긴 종목명·억 단위가 접힘 폭에 들어가는지 본다
  // (2026-10-24: 이 행이 없어 원금기록장이 늘 빈 표로 검사됐고, 실데이터에선 접힘 384에서 103px 가로 스크롤 → 스와이프가 한 번에 안 넘어감)
  const DIVN = ['가상 미국배당다우존스타겟커버드콜ETF', '가상 미국30년국채액티브(H)', '글로벌ETF 23'];
  for (let i = 0; i < 12; i++) {
    const kind = i % 4 === 3 ? 'withdrawal' : 'deposit', div = i % 4 === 1 || i % 4 === 2;
    out.push({ id: 'p' + i, name: div ? DIVN[i % DIVN.length] : '현금', ticker: '—', type: kind, at: now - (i + 1) * 23 * day, acctType: 'cash', assetType: null, company: '가상증권A', price: null, quantity: null, currency: 'KRW',
      totalKRW: div ? 30000 : kind === 'withdrawal' ? 20000000 : 100000000, pnl: null, pnlPct: null, reason: '', cashAdjusted: null, ...(div ? { src: 'dividend' } : {}) });
  }
  return out;
};
// 월말 스냅샷 30개 — 자산이 완만히 늘어난 가상 이력
const seedSnaps = () => {
  const assets = seedAssets(), out = [], day = 86400000, now = Date.now();
  for (let i = 0; i < 30; i++) {
    const f = 0.7 + 0.3 * i / 29 + (i % 4 === 0 ? -0.02 : 0.01), byAsset = {}, byQty = {};
    let total = 0;
    assets.forEach(a => { const ev = Math.round(a.currentPrice * a.quantity * (a.currency === 'USD' ? 1400 : 1) * f); byAsset[a.id] = ev; byQty[a.id] = a.quantity; total += ev; });
    out.push({ id: 'n' + i, timestamp: now - (29 - i) * 30 * day, totalValue: total, byAsset, byQty, manual: false });
  }
  return out;
};
const seedAll = () => ({ pf_assets_v1: seedAssets(), pf_tradelog_v1: seedTradeLog(), pf_snaps_v5: seedSnaps() });

// 현금흐름 가상 입력 — 앱 기본값이 빈칸이라(필수 칸이 비면 자동 설계·결과 탭이 막힘) 실제 길이의 값을 심어 잰다. 실제 금액이 아닌 둥근 샘플만.
const seedRetirement = () => ({
  age: '50', ret: '60', life: '90', exp: '300', plimit: '1450', npbase: '150', npage: '65',
  nh: '10000', nhprin: '2000', nhm: '50', mf: '5000', mfprin: '500', irp: '1000', irpy: '300', tirp: '20000', tdc: '1000', tservice: '10', isa: '1000', isay: '1000',
  gongsiga1: '50000', rnh: '4', rmf: '4', rirp: '4', rtirp: '4', risa: '4', rgen: '4', rvol: '12', inf: '2.5',
});
// --big: 억 단위 금액을 넣어 칸 잘림을 잰다(가상의 둥근 값) — 평소 시드는 값이 짧아 잘림이 드러나지 않았다
const seedRetirementBig = () => Object.assign(seedRetirement(), {
  nh: '120000', nhprin: '98000', mf: '120000', mfprin: '98000', irp: '120000', tirp: '120000', tirptax: '12000', isa: '120000',
  gen_ov: '120000', gen_etf: '98000', gen_kr: '125000', gongsiga1: '1200000', gongsiga2: '980000', hi_labor: '120000', hi_business: '98000', hi_other: '98000',
  hi_interest: '98000', hi_dividend: '98000', hi_rentprop: '500000', lump1_age: '70', lump1_amt: '120000', bequest: '500000', hp_age: '70', hp_price: '1200000',
});
// 현금흐름 결과 탭 보기 6종 — 요약·근거·위기 점검·부족 대책은 자동 설계 결과가 있어야 의미가 있어 순회 전에 한 번 확정한다(confirmPlan 경로 검증 겸).
const RESULT_VIEWS = ['flow', 'asset', 'plan', 'hi', 'basis', 'risk'];
const seedPlan = async page => {
  await page.evaluate(() => autoSuggest());
  await page.waitForFunction(() => typeof _planPickOpts !== 'undefined' && _planPickOpts && _planPickOpts.length, null, { timeout: 30000 });
  await page.waitForTimeout(300);
  await page.evaluate(() => confirmPlan());   // 확정하면 결과 탭의 "연 현금흐름"으로 이동
  await page.waitForTimeout(600);
};
const goRetirement = (page, t, v) => page.evaluate(([t, v]) => {
  setMainTab(t);
  if (t !== 'result') return;
  chartTab = 'flow'; _altView = null;
  if (v === 'flow' || v === 'asset') setTab(v); else setAltView(v);
}, [t, v]);

const SCREENS = {
  retirement: { base: 'retirement/', tabs: ['design', 'step2', 'result', 'tax'], go: goRetirement, long: t => t === 'tax' },
  portfolio: { base: 'portfolio/', seed: true },
  home: { base: '' },
  // 매수·매도 목록 + 크게 보기(차트가 다 그려진 뒤)
  signals: { base: 'signals/', tabs: ['buy', 'sell', 'view'], long: t => t === 'view', panes: ['#pane-list', '#pane-view'], go: async (page, t) => {
    const back = v => page.evaluate(v => document.querySelectorAll('.wrap,.topbar').forEach(e => { e.style.visibility = v; }), v);   // 크게 보기 뒤에 깔린 목록은 재지 않는다
    await page.evaluate(() => closeFullscreen()); await back('');
    if (t !== 'view') { await page.evaluate(m => document.querySelector('#mode-seg .chip[data-mode="' + m + '"]').click(), t); await page.waitForTimeout(2300); return; }   // 전환 안내(토스트)가 사라진 뒤 잰다
    await page.evaluate(() => { document.querySelector('#mode-seg .chip[data-mode="buy"]').click(); return openFullscreenFor('SOXX', null); }); await back('hidden'); await page.waitForTimeout(2300);
  } },
};

async function sweep(browser, preset, o) {
  const cfg = SCREENS[preset], rows = [], wideActs = {};   // wideActs: 펼침에서 되는 동작(화면별) — 접힘과 비교
  const vps = VIEWPORTS.concat(REAL, o.extra ? EXTRA : []);
  for (const [w, h] of vps.concat(o.folded ? FOLDEDS : []).filter(v => !o.vps || o.vps.includes(v.join('x')))) {
    const folded = w < 600;
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    if (o.folded && o.seed) await page.route(/^https?:/, r => { const h = new URL(r.request().url()).host; return h === new URL(o.base).host || /localhost|127\.0\.0\.1|jsdelivr|cdnjs|gstatic|googleapis/.test(h) ? r.continue() : r.abort(); });   // 동작 비교는 시세·배당 응답에 따라 버튼이 달라지지 않게 바깥 요청을 막고 한다(검사 주소 자신은 허용 — --base 배포 URL)
    await page.goto(o.base + cfg.base, { waitUntil: 'load' });
    if (o.seed && cfg.seed) await page.evaluate(m => { try { Object.keys(m).forEach(k => localStorage.setItem(k, JSON.stringify(m[k]))); } catch (e) {} }, seedAll());
    else if (preset === 'retirement') await page.evaluate(s => { try { localStorage.clear(); localStorage.setItem('retirement_dashboard_v1', JSON.stringify(s)); } catch (e) {} }, o.big ? seedRetirementBig() : seedRetirement());
    await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(preset === 'portfolio' ? 2500 : 1200);
    let targets = [['', '']], seeded = false;
    if (preset === 'retirement') targets = cfg.tabs.flatMap(t => t === 'result' ? RESULT_VIEWS.map(v => [t, v]) : [[t, '']]);
    if (preset === 'signals') targets = cfg.tabs.map(t => [t, '']);
    if (preset === 'portfolio') {
      const pages = await page.evaluate(() => [...document.querySelectorAll('#tabbar [data-page]')].map(b => b.dataset.page));
      targets = [];
      for (const p of pages) { const subs = await page.evaluate(pg => { const c = document.getElementById('page_' + pg); return c ? [...c.querySelectorAll(':scope > .subtabbar [data-sub], :scope > nav [data-sub]')].map(b => b.dataset.sub) : []; }, p); (subs.length ? subs : ['']).forEach(s => targets.push([p, s])); }
    }
    for (const [a, b] of targets) {
      if (preset === 'retirement') { if (a === 'result' && !seeded) { await seedPlan(page); seeded = true; } await cfg.go(page, a, b); }
      if (preset === 'signals') await cfg.go(page, a);
      if (preset === 'portfolio') { await page.evaluate(([p, s]) => { switchPage(p); if (s) switchSubPage(p, s); }, [a, b]); }
      await page.waitForTimeout(preset === 'portfolio' ? 1000 : b === 'risk' ? 3600 : 600);   // 위기 점검&부족 대책은 행마다 자동 설계를 다시 계산해 늦게 채워진다
      const name = preset + (a ? '/' + a : '') + (b ? '/' + b : '');
      const isLong = folded || LONG.has(name) || (cfg.long && cfg.long(a));
      const fit = await measureFit(page), fails = judgeFit(fit, isLong);
      let boxes = null;
      if (o.boxes && !folded) { boxes = await measureBoxes(page); fails.push(...judgeBoxes(boxes, BALANCE.has(name))); }
      else if (o.big && folded) { const c = (await measureBoxes(page)).clipped; if (c.length) fails.push('잘림 ' + c.slice(0, 4).join(',')); }   // 접힘은 폭·정렬 판정 없이 잘림만
      if (o.boxes && BALANCE.has(name)) fails.push(...judgeBalance(await measureBalance(page)));
      if (preset === 'signals' && a === 'view') {   // 크게 보기는 안쪽이 스크롤된다 — 맨 위는 머리글과 함께, 그 아래는 머리글(위에 뜬 유리 바)을 빼고 한 화면씩 내려가며 잰다
        const at = (y, v) => page.evaluate(([y, v]) => { const b = document.getElementById('fullscreen-backdrop'); b.style.scrollSnapType = 'none'; b.scrollTop = y; document.querySelector('.fullscreen-header').style.visibility = v; return b.scrollHeight; }, [y, v]);
        for (let y = h - 80, H = await at(0, ''); y < H; y += h - 80) { fails.push(...judgeOverlap(await measureOverlap(page)), ...judgeGaps(await measureGaps(page))); H = await at(y, 'hidden'); }
      }
      if (o.boxes || folded) fails.push(...judgeOverlap(await measureOverlap(page)), ...judgeGaps(await measureGaps(page)));
      if (o.boxes && !folded && cfg.panes && a !== 'view') for (const sel of cfg.panes) fails.push(...await measurePane(page, sel));
      if (preset === 'retirement' && fit.locked && fit.over > 2) fails.push('스크롤 잠김: 아래 ' + fit.over + 'px를 볼 수 없음');   // 내용이 늦게 길어졌는데 fit-noscroll이 남은 경우(긴 화면 예외 없음)
      if (o.folded && FOLD_DONE.has(preset)) {
        if (!folded) { if (!wideActs[name]) wideActs[name] = await measureActions(page, false); }
        else { fails.push(...judgeFoldSmall(await measureFoldSmall(page))); const miss = wideActs[name] ? missingActions(wideActs[name], (await measureActions(page, true)).concat(preset === 'signals' && a !== 'view' ? await measureSignalRow(page) : [])) : []; if (miss.length) fails.push('접힘에 없는 동작 ' + miss.slice(0, 6).join(', ')); }
      }
      rows.push({ vp: w + '×' + h, name, fit, boxes, fails, isLong });
    }
    await page.close();
  }
  return rows;
}

async function main() {
  const args = process.argv.slice(2);
  const preset = args.find(a => !a.startsWith('--')) || 'retirement';
  const val = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const o = { boxes: args.includes('--boxes'), extra: args.includes('--extra'), seed: args.includes('--seed'), folded: args.includes('--folded'), big: args.includes('--big'), vps: val('--vps') && val('--vps').split(','), base: (val('--base') || 'http://localhost:4173/').replace(/\/?$/, '/') };
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const presets = preset === 'all' ? Object.keys(SCREENS) : [preset];
  let all = [];
  for (const p of presets) all = all.concat(await sweep(browser, p, Object.assign({}, o, { seed: o.seed || p === 'portfolio' && args.includes('--seed') })));
  await browser.close();
  let bad = 0;
  for (const r of all) {
    const f = r.fit;
    const line = [r.vp.padEnd(9), r.name.padEnd(28), ('넘침' + f.over + (f.locked ? '·잠금' : '')).padEnd(10), ('가로' + f.hS).padEnd(6), ('빈공간' + f.blank).padEnd(8), r.isLong ? '(긴 화면)' : '', r.fails.length ? 'FAIL ' + r.fails.join(' ; ') : 'ok'].join(' ');
    if (r.fails.length) bad++;
    console.log(line);
    if (o.boxes && r.boxes) console.log('          박스 ' + r.boxes.count + '개 · 높이 ' + r.boxes.hKinds.join('/') + ' · 폭 ' + r.boxes.wKinds.join('/'));
  }
  console.log(bad ? '\nFAIL ' + bad + '건' : '\n모두 통과');
  process.exit(bad ? 1 : 0);
}

module.exports = { measureGaps, judgeGaps, measureBalance, judgeBalance, measureFoldSmall, judgeFoldSmall, measureActions, missingActions, measureFit, measureBoxes, measureOverlap, judgeOverlap, judgeFit, judgeBoxes, seedAssets, seedTradeLog, seedSnaps, seedAll, seedRetirement, seedRetirementBig, MAX_BLANK, VIEWPORTS, IN_PAGE_FIT, IN_PAGE_BOXES };
if (require.main === module) main().catch(e => { console.error(e); process.exit(2); });
