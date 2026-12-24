const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const D = new Function(fs.readFileSync(path.join(__dirname, '../data.js'), 'utf8') + ';return { TOPPERS, SYL, OPT, OPTLIST, QS, SUBJ, MCQ, MPAPERS }')();
test('marksheets add up to the published totals', () => {
  assert.deepEqual(Object.fromEntries(D.TOPPERS.map(t => [t[0], t[3].reduce((a, b) => a + b)])), { 2025: 1071, 2024: 1043, 2023: 1099, 2022: 1094, 2021: 1105, 2020: 1054, 2019: 1072, 2018: 1121, 2017: 1126, 2016: 1120 });
  for (const t of D.TOPPERS) assert.equal(t[3].length, D.MPAPERS.length);
});
test('every objective question is well formed', () => {
  const seen = new Set(); for (const [s, q, o, a, why] of D.MCQ) { assert.ok(D.SUBJ[s], s); assert.equal(o.length, 4); assert.equal(new Set(o).size, 4); assert.ok(a >= 0 && a < 4); assert.ok(why); assert.ok(!seen.has(q)); seen.add(q) }
});
test('every written question names a real paper and has points', () => {
  const k = new Set(D.SYL.map(p => p.k)); for (const [p, m, q, pts] of D.QS) { assert.ok(k.has(p)); assert.ok([10, 15, 20, 125].includes(m)); assert.ok(q.length > 15 && pts.length >= 3) }
});
test('syllabus topics are unique within a paper', () => { for (const p of D.SYL) { const l = p.g.flatMap(g => g[1]); assert.equal(new Set(l).size, l.length, p.k) } for (const o of Object.keys(D.OPT)) assert.ok(D.OPTLIST.includes(o)) });
