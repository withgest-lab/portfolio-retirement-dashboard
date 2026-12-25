/* ── RSI·MFI 칸과 공포지수 띠의 순수 계산 (DOM·전역 상태 비의존) ──
   osc-view.test.js가 node:test로 검증하고 index.html이 불러 쓴다.
   어느 봉을 보여 줄지는 기간 버튼으로 정한다. 실제 날짜 수로 정하면 같은 3Y도 3년 전 그날이 휴장이냐에 따라 봉이 바뀐다
   (QQQ 3Y는 최근 250거래일 중 139일은 주봉만, 111일은 일봉+주봉이었다). */
(function (root) {
'use strict';
const TFS = ['daily', 'weekly', 'monthly'];
const DAILY_PERIODS = ['1M', '3M', '6M'];   // 이보다 긴 기간은 주봉(1년 뒤 결과가 좋았던 과매도는 주봉·월봉뿐, 일봉은 아무 때나 산 것과 같다)
const MIN_WEEKLY = 26;   // 보이는 주봉이 이보다 적으면(연초 YTD·갓 상장한 종목) 일봉
const MIN_PICK = 12;     // 보이는 봉이 이보다 적은 조합은 고를 수 없다

/* 기간 버튼과 보이는 봉 개수({daily, weekly, monthly})로 정한 기본 봉 */
function defaultTf(period, counts) {
  if (DAILY_PERIODS.includes(period)) return 'daily';
  return counts.weekly >= MIN_WEEKLY || counts.weekly >= counts.daily ? 'weekly' : 'daily';
}
const canPick = (tf, counts) => (counts[tf] || 0) >= MIN_PICK;
/* 사용자가 고른 봉(없으면 null)을 쓸 수 있으면 그것, 아니면 기본 봉 */
function pickTf(picked, period, counts) {
  return picked && TFS.includes(picked) && canPick(picked, counts) ? picked : defaultTf(period, counts);
}

/* 주봉·월봉의 날짜를 그 봉의 마지막 실제 거래일로 맞춘다. 원본은 그 주 일요일·그 달 말일이라 진행 중인 봉이 미래에 찍힌다.
   dailyDates: 날짜순 거래일. 거래일이 하나도 없는 봉은 원래 날짜를 둔다. */
function alignDates(bars, dailyDates) {
  let k = -1;
  return bars.map(b => {
    while (k + 1 < dailyDates.length && dailyDates[k + 1] <= b.date) k++;
    return k >= 0 && dailyDates[k] !== b.date ? Object.assign({}, b, { date: dailyDates[k] }) : b;
  });
}

/* RSI·MFI는 앞 14개 봉이 쌓여야 뜻이 있다. 이력의 맨 앞(상장 직후)은 0이나 100으로 계산돼 가짜 저점이 되므로 비운다. */
const WARMUP = 14;
const maskWarmup = bars => bars.map((b, i) => (i < WARMUP ? Object.assign({}, b, { rsi: null, mfi: null }) : b));

/* 기준선(line)을 넘은 구간마다 가장 깊은 곳 하나. dir -1 = 아래로(과매도), 1 = 위로(과열).
   깊은 순서로 max개, 화면에서 minGap(px) 이상 떨어진 것만. pts: [{x, v}] → [{x, v, i}] */
function extremes(pts, line, dir, max, minGap) {
  const over = v => v != null && (dir < 0 ? v <= line : v >= line);
  const runs = [];
  let cur = null;
  pts.forEach((p, i) => {
    if (!over(p.v)) { cur = null; return; }
    if (!cur) { cur = { x: p.x, v: p.v, i }; runs.push(cur); }
    else if (dir < 0 ? p.v < cur.v : p.v > cur.v) { cur.x = p.x; cur.v = p.v; cur.i = i; }
  });
  const out = [];
  runs.sort((a, b) => (dir < 0 ? a.v - b.v : b.v - a.v)).forEach(r => {
    if (out.length < max && out.every(o => Math.abs(o.x - r.x) >= minGap)) out.push(r);
  });
  return out;
}

/* 공포·탐욕 5단계(CNN과 같은 경계): 0 극단적 공포 · 1 공포 · 2 중립 · 3 탐욕 · 4 극단적 탐욕 */
const fngZone = v => (v <= 25 ? 0 : v < 45 ? 1 : v <= 55 ? 2 : v < 75 ? 3 : 4);

/* 공포지수 띠: 날짜마다 다음 값까지의 자리를 칸(cell px)으로 나눠 칸마다 가장 극단인 값의 단계를 쓰고, 같은 단계는 한 조각으로 잇는다.
   pts: 날짜순 [{x, v}], x1: 오른쪽 끝. maxStretch(px): 자료가 이보다 길게 비면 그 사이는 비워 둔다. → [{x0, x1, zone}] */
function fngBands(pts, x0, x1, cell, maxStretch) {
  const n = Math.max(1, Math.round((x1 - x0) / cell)), w = (x1 - x0) / n, cells = Array(n).fill(null);
  pts.forEach((p, i) => {
    const next = i + 1 < pts.length ? pts[i + 1].x : x1;
    const end = next - p.x > maxStretch ? p.x + w : next;
    const a = Math.max(0, Math.min(n - 1, Math.floor((p.x - x0) / w)));
    const b = Math.max(a, Math.min(n - 1, Math.ceil((end - x0) / w) - 1));
    for (let k = a; k <= b; k++) if (cells[k] == null || Math.abs(p.v - 50) > Math.abs(cells[k] - 50)) cells[k] = p.v;
  });
  const out = [];
  cells.forEach((v, k) => {
    if (v == null) return;
    const zone = fngZone(v), last = out[out.length - 1];
    if (last && last.zone === zone && last.k === k - 1) { last.k = k; last.x1 = x0 + (k + 1) * w; }
    else out.push({ x0: x0 + k * w, x1: x0 + (k + 1) * w, zone, k });
  });
  return out.map(({ x0: a, x1: b, zone }) => ({ x0: a, x1: b, zone }));
}

/* 매수 과매도 배지의 색: 주봉·월봉의 RSI만 본다(일봉과 MFI는 1년 뒤 결과에 더해 주는 것이 없었다) */
function oversoldLevel(tf, rsi) {
  if (tf === 'daily' || rsi == null) return '';
  return rsi <= 30 ? 'confirmed' : rsi <= 35 ? 'near' : '';
}

const api = { TFS, MIN_WEEKLY, MIN_PICK, defaultTf, canPick, pickTf, alignDates, maskWarmup, extremes, fngZone, fngBands, oversoldLevel };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.OscView = api;
})(typeof window !== 'undefined' ? window : globalThis);
