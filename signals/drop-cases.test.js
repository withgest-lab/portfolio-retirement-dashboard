/* signals/drop-cases.js 회귀 테스트 — 값은 모두 가상 샘플 */
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('./drop-cases.js');

// 종가 배열 → [{date, close, depth}] (depth = 그날까지 최고 종가 대비)
function mk(closes) {
  let hi = -Infinity;
  return closes.map((c, i) => { hi = Math.max(hi, c); return { date: new Date(Date.UTC(2000, 0, 1 + i)).toISOString().slice(0, 10), close: c, depth: c / hi - 1 }; });
}
const flat = (v, n) => Array(n).fill(v);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `기대 ${b}, 실제 ${a}`);

test('하락 한 번은 오래 끌어도 사례 하나, 처음 닿은 날 종가에 산다', () => {
  // 100 → 95 → 88(-12%) → 80이 300일 → 신고가 110 → 이후 1년
  const s = mk([100, 95, 88, ...flat(80, 300), 110, ...flat(110, 300)]);
  const c = D.findCases(s, -0.10);
  assert.equal(c.length, 1);
  assert.equal(c[0].date, s[2].date);
  near(c[0].ret, 80 / 88 - 1);
  near(c[0].low, 80 / 88 - 1);
});

test('신고가를 넘어야 다음 하락으로 센다(회복 없이 다시 내려가면 같은 하락)', () => {
  const s = mk([100, 88, 99, 88, 101, 90, ...flat(120, 260)]);
  const c = D.findCases(s, -0.10);
  assert.equal(c.length, 2);
  assert.deepEqual(c.map(x => x.date), [s[1].date, s[5].date]);
});

test('선에 정확히 닿은 날도 포함', () => {
  assert.equal(D.findCases(mk([100, 90, ...flat(100, 260)]), -0.10).length, 1);
});

test('1년이 안 된 하락은 결과에서 빼고 산 날만 남긴다', () => {
  const s = mk([100, 88, ...flat(105, 252), 90, 95]);
  const r = D.summarize(D.findCases(s, -0.10));
  assert.equal(r.n, 1);
  assert.deepEqual(r.pendingDates, [s[254].date]);
  near(r.med, 105 / 88 - 1);
});

test('오른 횟수는 산 값 이상, 가운데 값은 짝수면 둘의 평균', () => {
  const r = D.summarize([{ ret: -0.2, low: -0.3 }, { ret: 0, low: -0.1 }, { ret: 0.1, low: 0 }, { ret: 0.4, low: -0.2 }, { ret: null, low: 0 }]);
  assert.equal(r.n, 4);
  assert.equal(r.up, 3);
  near(r.med, 0.05);
  near(r.low, -0.15);
});

test('사례가 없으면 가운데 값은 null', () => {
  const r = D.summarize([]);
  assert.equal(r.n, 0);
  assert.equal(r.med, null);
});

const pct = { count: 20, p50: -0.08, p25: -0.15, p10: -0.25 };
const S = mk([100, 92, 84, 74, ...flat(101, 300)]);

test('깊이 표: 얕은 것부터, 지금이 단계 선보다 깊으면 그 아래 줄에', () => {
  assert.deepEqual(D.depthRows(S, -0.047, pct, 200).map(r => r.key), ['now', 'p50', 'p25', 'p10']);
  assert.deepEqual(D.depthRows(S, -0.40, pct, 200).map(r => r.key), ['p50', 'p25', 'p10', 'now']);
  near(D.depthRows(S, -0.047, pct, 200)[1].price, 184);
});

test('깊이 표: 지금과 1%p 안인 단계 선은 합치고, 아직 안 닿았으면 직전으로', () => {
  const a = D.depthRows(S, -0.075, pct, 200);
  assert.deepEqual(a.map(r => r.key), ['now', 'p25', 'p10']);
  assert.equal(a[0].stage, 1); assert.equal(a[0].near, true);
  const b = D.depthRows(S, -0.085, pct, 200);
  assert.equal(b[0].stage, 1); assert.equal(b[0].near, false);
});

test('깊이 표: 신고가 부근이면 지금 줄이 없고, 과거 하락 10번 미만이면 3단계 줄이 없다', () => {
  assert.deepEqual(D.depthRows(S, -0.01, pct, 200).map(r => r.key), ['p50', 'p25', 'p10']);
  assert.deepEqual(D.depthRows(S, -0.05, { ...pct, count: 9 }, 200).map(r => r.key), ['now', 'p50', 'p25']);
  assert.deepEqual(D.depthRows(S, -0.05, null, 200).map(r => r.key), ['now']);
});
