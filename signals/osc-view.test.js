/* signals/osc-view.js 회귀 테스트 — 값은 모두 가상 샘플 */
const test = require('node:test');
const assert = require('node:assert/strict');
const O = require('./osc-view.js');

const iso = ms => new Date(ms).toISOString().slice(0, 10);
const DAY = 86400000;
// 주말·고정 휴장(1/1, 7/4, 12/25)을 뺀 가상 거래일
function tradingDays(from, to) {
  const out = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += DAY) {
    const d = new Date(t), wd = d.getUTCDay(), md = iso(t).slice(5);
    if (wd && wd < 6 && !['01-01', '07-04', '12-25'].includes(md)) out.push(iso(t));
  }
  return out;
}
const weeks = days => { const m = new Map(); days.forEach(d => { const t = Date.parse(d), wd = new Date(t).getUTCDay(); m.set(iso(t + (7 - wd) % 7 * DAY), 1); }); return [...m.keys()]; };
const months = days => [...new Set(days.map(d => d.slice(0, 7)))].map(m => iso(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)));

test('기간 버튼마다 봉은 기준일이 바뀌어도 같다(3Y가 날마다 바뀌던 버그)', () => {
  const all = tradingDays('2015-01-01', '2026-12-24'), W = weeks(all), M = months(all);
  const days = { '1M': 30, '3M': 91, '6M': 182, '1Y': 365, '3Y': 1095, '5Y': 1825 };
  Object.entries(days).forEach(([key, n]) => {
    const seen = new Set();
    all.slice(-250).forEach(asOf => {
      const cut = iso(Date.parse(asOf) - n * DAY), c = a => a.filter(d => d >= cut && d <= asOf).length;
      seen.add(O.defaultTf(key, { daily: c(all), weekly: c(W), monthly: c(M) }));
    });
    assert.deepEqual([...seen], [key.endsWith('M') ? 'daily' : 'weekly'], key);
  });
});

test('주봉이 26개보다 적으면 일봉(연초 YTD·갓 상장), 고른 봉은 12개 이상일 때만', () => {
  assert.equal(O.defaultTf('YTD', { daily: 40, weekly: 9, monthly: 2 }), 'daily');
  assert.equal(O.defaultTf('YTD', { daily: 125, weekly: 26, monthly: 6 }), 'weekly');
  assert.equal(O.pickTf('monthly', '1Y', { daily: 250, weekly: 53, monthly: 13 }), 'monthly');
  assert.equal(O.pickTf('monthly', '1M', { daily: 21, weekly: 5, monthly: 2 }), 'daily');
  assert.equal(O.pickTf(null, '3Y', { daily: 750, weekly: 157, monthly: 37 }), 'weekly');
});

test('일봉 이력이 주봉보다 짧은 자료(주봉만 긴 이력)는 주봉', () => {
  assert.equal(O.defaultTf('ALL', { daily: 0, weekly: 20, monthly: 5 }), 'weekly');
});

test('주봉·월봉 날짜는 마지막 실제 거래일(진행 중인 봉이 미래에 찍히지 않는다)', () => {
  const days = ['2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'];
  const w = O.alignDates([{ date: '2026-12-20', rsi: 40 }, { date: '2026-12-27', rsi: 50 }], days);
  assert.deepEqual(w.map(b => b.date), ['2026-12-18', '2026-12-24']);
  assert.equal(w[1].rsi, 50);
  assert.deepEqual(O.alignDates([{ date: '2026-12-31' }], days).map(b => b.date), ['2026-12-24']);
  assert.deepEqual(O.alignDates([{ date: '2026-12-01' }], days).map(b => b.date), ['2026-12-01']);
});

test('이력 맨 앞 14개 봉의 RSI·MFI는 비운다(상장 직후 0이 저점으로 찍히지 않게)', () => {
  const b = O.maskWarmup(Array.from({ length: 16 }, (_, i) => ({ date: 'd' + i, close: 10, rsi: i, mfi: i })));
  assert.deepEqual(b.map(x => x.rsi), [...Array(14).fill(null), 14, 15]);
  assert.equal(b[0].close, 10);
  assert.equal(b[13].mfi, null);
});

test('기준선을 넘은 구간마다 가장 깊은 곳 하나, 깊은 순서로 간격을 지켜 고른다', () => {
  const pts = [50, 29, 24, 28, 40, 27, 60, 22, 33].map((v, i) => ({ x: i * 30, v }));
  assert.deepEqual(O.extremes(pts, 30, -1, 3, 40).map(r => r.v), [22, 24, 27]);
  assert.deepEqual(O.extremes(pts, 30, -1, 3, 70).map(r => r.v), [22, 24]);
  assert.deepEqual(O.extremes(pts, 30, -1, 1, 0).map(r => [r.v, r.i]), [[22, 7]]);
  assert.deepEqual(O.extremes([{ x: 0, v: 71 }, { x: 1, v: 78 }, { x: 2, v: null }, { x: 3, v: 70 }], 70, 1, 5, 0).map(r => r.v), [78, 70]);
  assert.deepEqual(O.extremes([{ x: 0, v: 31 }], 30, -1, 3, 0), []);
});

test('공포지수 5단계 경계', () => {
  assert.deepEqual([0, 25, 25.1, 44.9, 45, 55, 55.1, 74.9, 75, 100].map(O.fngZone), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
});

test('공포지수 띠: 같은 단계는 잇고, 한 칸에 겹치면 가장 극단인 값, 자료가 비면 비운다', () => {
  // 100px에 10px 칸 10개, 5px마다 값 — 한 칸에 두 값
  const vs = [50, 50, 50, 20, 50, 50, 50, 50, 80, 60, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50];
  const b = O.fngBands(vs.map((v, i) => ({ x: i * 5, v })), 0, 100, 10, 50);
  assert.deepEqual(b.map(q => [q.x0, q.x1, q.zone]), [[0, 10, 2], [10, 20, 0], [20, 40, 2], [40, 50, 4], [50, 100, 2]]);
  // 40px부터 자료 시작 → 앞은 빈칸
  assert.deepEqual(O.fngBands([{ x: 40, v: 10 }, { x: 70, v: 10 }], 0, 100, 10, 50).map(q => [q.x0, q.x1, q.zone]), [[40, 100, 0]]);
  // 가운데가 길게 비면 잇지 않는다
  assert.deepEqual(O.fngBands([{ x: 0, v: 10 }, { x: 80, v: 10 }], 0, 100, 10, 30).map(q => [q.x0, q.x1]), [[0, 10], [80, 100]]);
  assert.deepEqual(O.fngBands([], 0, 100, 10, 30), []);
});

test('과매도 배지 색은 주봉·월봉 RSI만', () => {
  assert.equal(O.oversoldLevel('daily', 12), '');
  assert.equal(O.oversoldLevel('weekly', 30), 'confirmed');
  assert.equal(O.oversoldLevel('monthly', 34.9), 'near');
  assert.equal(O.oversoldLevel('weekly', 35.1), '');
  assert.equal(O.oversoldLevel('weekly', null), '');
});
