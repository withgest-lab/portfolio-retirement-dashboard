/* ── 과거 하락 사례 순수 계산 (DOM·전역 상태 비의존) ──
   "지금만큼 빠졌을 때 샀다면"을 하락 한 번 = 사례 하나로 센다. drop-cases.test.js가 node:test로 검증하고 index.html이 불러 쓴다.
   날짜마다 세면 오래 끈 하락 한두 번이 결과를 좌우한다(NVDA "+150%"의 94%가 두 번의 하락이었다). */
(function (root) {
'use strict';
const YEAR = 252;          // 1년 = 252거래일(엔진 BARS_1Y와 같다)
const NEAR_HIGH = -0.03;   // 이보다 얕으면 신고가 부근 — '지금만큼 빠졌을 때'를 세지 않는다(작은 출렁임까지 사례가 된다)
const MERGE = 0.01;        // 지금과 단계 선의 차이가 이 안이면 한 줄로 합친다
const MIN_CASES = 5;       // 이보다 적으면 비슷한 종목 결과를 함께 보여 준다(엔진 MIN_SELF_EPISODES와 같다)
const MIN_FOR_P10 = 10;    // 3단계(하위 10%) 선은 과거 하락이 이만큼은 있어야 쓴다(엔진 MIN_EPISODES_FOR_P10과 같다)
const EPS = 1e-9;

function median(a) {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/* series: [{date, close, depth}] 날짜순(depth는 0 이하), level: 낙폭(음수).
   신고가에서 다음 신고가까지가 하락 한 번. 그 안에서 처음 level에 닿은 날 종가에 산 것으로 본다.
   ret = 252거래일 뒤 수익률(아직 1년이 안 됐으면 null), low = 그 1년 동안 산 값보다 더 빠진 폭(0 이하). */
function findCases(series, level) {
  const out = [];
  let hit = false;
  for (let i = 0; i < series.length; i++) {
    const d = series[i].depth;
    if (d == null) continue;
    if (d >= -EPS) { hit = false; continue; }
    if (hit || d > level + EPS) continue;
    hit = true;
    const buy = series[i].close, end = Math.min(series.length - 1, i + YEAR);
    let lo = buy;
    for (let j = i; j <= end; j++) if (series[j].close < lo) lo = series[j].close;
    out.push({ date: series[i].date, ret: i + YEAR < series.length ? series[i + YEAR].close / buy - 1 : null, low: lo / buy - 1 });
  }
  return out;
}

/* 1년 결과가 나온 사례만 센다. up은 1년 뒤 산 값 이상(손해 = 산 값보다 낮음과 짝), pendingDates는 아직 1년이 안 된 하락의 산 날(지금 하락 포함) */
function summarize(cases) {
  const done = cases.filter(c => c.ret != null);
  return { cases: done, n: done.length, up: done.filter(c => c.ret >= 0).length, med: median(done.map(c => c.ret)),
    low: median(done.map(c => c.low)), pendingDates: cases.filter(c => c.ret == null).map(c => c.date) };
}

/* 깊이 표의 줄: 지금 + 1·2·3단계 선을 얕은 것부터. high = 지금 신고가(가격 칸 계산).
   지금이 신고가 부근이면 '지금' 줄은 없다. 단계 선이 지금과 거의 같으면 지금 줄에 합치고, 아직 안 닿았으면 near(직전)로 적는다. */
function depthRows(series, depth, pct, high) {
  const rows = [];
  const now = depth != null && depth <= NEAR_HIGH ? { key: 'now', now: true, stage: 0, near: false, level: depth } : null;
  if (now) rows.push(now);
  if (pct) ['p50', 'p25', 'p10'].forEach((k, i) => {
    const level = pct[k];
    if (level == null || (k === 'p10' && !(pct.count >= MIN_FOR_P10))) return;
    if (now && Math.abs(level - depth) <= MERGE) { now.stage = i + 1; now.near = depth > level + EPS; return; }
    rows.push({ key: k, now: false, stage: i + 1, near: false, level });
  });
  rows.sort((a, b) => b.level - a.level);
  return rows.map(r => Object.assign(r, { price: high != null ? high * (1 + r.level) : null }, summarize(findCases(series, r.level))));
}

const api = { YEAR, NEAR_HIGH, MIN_CASES, median, findCases, summarize, depthRows };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.DropCases = api;
})(typeof window !== 'undefined' ? window : globalThis);
