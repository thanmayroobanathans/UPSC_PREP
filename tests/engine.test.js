const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const E = require('../engine.js');
const { TOPPERS } = new Function(fs.readFileSync(path.join(__dirname, '../data.js'), 'utf8') + ';return { TOPPERS }')();
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b} within ${tol}`);
const erf = x => { const t = 1 / (1 + .3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y }, Phi = z => (1 + erf(z / Math.SQRT2)) / 2;

test('random numbers are uniform, normal and repeatable', () => {
  const r = E.Rng(7), n = 2e6; let s = 0, q = 0, f = 0, c = 0; for (let i = 0; i < n; i++) { const u = r.u(), z = r.z(); s += u; q += z * z; f += z ** 4; c += Math.abs(z) > 1.959964 ? 1 : 0 }
  near(s / n, .5, .001, 'uniform mean'); near(q / n, 1, .005, 'normal variance'); near(f / n, 3, .04, 'normal kurtosis'); near(c / n, .05, .0007, 'normal tails');
  const a = E.Rng(3), b = E.Rng(3), d = E.Rng(4); const x = a.u(); assert.equal(x, b.u()); assert.notEqual(x, d.u());
});
test('rank simulator matches the exact normal answer', () => {
  // Marks far from the ceilings and a Mains score far above its cut-off leave total ~ Normal, so selection has a closed form.
  const m = [115, 115, 115, 115, 115, 115, 115, 150], sd = [6, 6, 6, 6, 6, 6, 6, 15], rho = .2, n = 3e6, r = E.rank({ m, sd, rho }, n, E.Rng(11));
  const mu = 955, v = 7 * 36 * (1 - rho) + rho * (42 ** 2) + 225, fc = E.CUTS.map(c => c[3]), w = E.width(fc), sel = E.mean(fc.map(c => Phi((mu - c) / Math.sqrt(v + w * w))));
  near(r.sum / n, mu, .1, 'mean'); near(r.sq / n - (r.sum / n) ** 2, v, v * .01, 'variance'); near(r.sel / n, sel, .0015, 'selection odds');
  assert.equal(r.hist.reduce((a, b) => a + b), n);
});
test('inverse normal is accurate in the far tail', () => { for (const z of [-2, 0, 1, 2, 3, 3.9]) near(E.upper(1 - Phi(z)), z, .004, 'z ' + z); near(E.upper(1e-5), 4.264891, 1e-5, 'one in 100,000') });
test('simulated first ranks look like the real ones', () => {
  const g = E.field.gap, at = x => { let l = 0; for (const v of g) if (v < x) l++; return l / g.length }; near(E.mean(g), E.mean(E.FIELD.gaps), .01, 'average gap');
  const p = E.FIELD.gaps.map(at); assert.ok(p.every(x => x > .01 && x < .995), 'a real year falls outside the model: ' + p.map(x => x.toFixed(3))); near(E.sd([...g]), E.sd(E.FIELD.gaps), 7, 'spread of the gap');
  for (const [y, , , f] of E.CUTS) assert.equal(TOPPERS.find(t => t[0] === y)[3].reduce((a, b) => a + b) - f, E.FIELD.gaps[y - 2018]);
});
test('someone drawn at random from the field tops it once in N tries', () => {
  // The honesty check: summed over everybody, the odds of AIR 1 must come to one person.
  const cut = 953, mu = cut - E.field.zc * E.field.spread, m = Array(7).fill((mu - 130) / 7).concat(130), s = Math.sqrt((E.field.spread ** 2 - 225) / 7), n = 3e7;
  const r = E.rank({ m, sd: Array(7).fill(s).concat(15), rho: 0, fixed: { mains: 0, final: cut } }, n, E.Rng(21)); near(r.first / n * E.FIELD.writers, 1, .08, 'first ranks per field'); near(r.sel / n * E.FIELD.writers, E.FIELD.above, 5, 'people above the cut-off');
});
test('better marks never lower the odds, and AIR 1 implies selection', () => {
  const at = k => E.rank({ m: [115, 121, 104, 124, 130, 154, 158, 185].map(x => x * k), sd: E.SPREAD }, 4e5, E.Rng(5)), a = at(.85), b = at(.95), c = at(1.05);
  assert.ok(a.sel < b.sel && b.sel < c.sel && a.first <= b.first && b.first < c.first); for (const r of [a, b, c]) assert.ok(r.first <= r.sel);
});
test('prelims simulator matches the exact binomial answer', () => {
  const N = 60, p = .7, cut = 60, n = 1e6, r = E.prelims({ tiers: [{ n: N, p }, { n: 0, p: 0 }, { n: 0, p: 0 }, { n: 0, p: 0 }], day: 0, fixedCut: cut }, n, E.Rng(9));
  let pr = 0, lg = [0]; for (let i = 1; i <= N; i++) lg[i] = lg[i - 1] + Math.log(i);
  for (let k = 0; k <= N; k++) if (2 * k - (N - k) * 2 / 3 >= cut) pr += Math.exp(lg[N] - lg[k] - lg[N - k] + k * Math.log(p) + (N - k) * Math.log(1 - p));
  near(r.pass[0] / n, pr, .002, 'pass odds'); near(r.sum[0] / n, 2 * N * p - N * (1 - p) * 2 / 3, .05, 'mean score'); assert.equal(r.asked, n * N);
});
test('blind guesses are worth nothing on average', () => {
  const n = 1e6, r = E.prelims({ tiers: [{ n: 0, p: 0 }, { n: 0, p: 0 }, { n: 0, p: 0 }, { n: 40, p: .25 }], day: 0, fixedCut: 0 }, n, E.Rng(2)); near(r.sum[3] / n, 0, .05, 'mean');
});
test('hours split: spends the budget and no random split beats it', () => {
  const s = [90, 95, 80, 100, 105, 120, 118, 150], cap = [131, 132, 136, 157, 155, 171, 191, 204], tau = [220, 220, 220, 120, 90, 300, 300, 60], H = 1500, best = E.allocate(s, cap, tau, H), sum = a => a.reduce((x, y) => x + y, 0), r = E.Rng(1);
  near(sum(best.h), H, .01, 'hours'); const top = sum(best.m);
  for (let k = 0; k < 2e5; k++) { const e = s.map(() => -Math.log(1 - r.u())), t = sum(e); let v = 0; for (let i = 0; i < 8; i++) v += s[i] + (cap[i] - s[i]) * (1 - Math.exp(-e[i] / t * H / tau[i])); assert.ok(v <= top + 1e-6) }
  assert.deepEqual(E.allocate(s, cap, tau, 0).m, s); assert.deepEqual(E.allocate(cap, cap, tau, 100).h, cap.map(() => 0));
});
test('batches merge to the same totals', () => {
  const M = { m: Array(8).fill(130), sd: E.SPREAD }, a = E.rank(M, 1000, E.Rng(1)), b = E.rank(M, 2000, E.Rng(2)), c = E.merge(a, b); assert.equal(c.n, 3000); assert.equal(c.sel, a.sel + b.sel); assert.equal(c.hist.reduce((x, y) => x + y), 3000);
});
