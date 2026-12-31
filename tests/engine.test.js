const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const E = require('../engine.js'), G = require('../graph.js'), C = require('../csat.js'), B = require('../bank.js'), { OPTIONALS } = require('../optional.js'), P = require('../papers.js');
const D = new Function(fs.readFileSync(path.join(__dirname, '../data.js'), 'utf8') + ';return { SYL, OPTLIST, SUBJ }')(), base = { mins: 90, phase: 0, weights: {}, done: {}, mist: 0, mistAgain: 0, rev: 0, revOver: 0, away: 0, topics: [{ t: 'pre-1-0', name: 'Rights', p: .4, n: 0, y: 3 }, { t: 'pre-2-0', name: 'Money', p: .3, n: 20, y: 5 }], mains: { id: 'x', name: 'Q', paper: 'GS 2', n: 0 }, csat: { n: 0 }, news: { fresh: true, unread: 1 }, opt: { on: false }, essay: 0, eth: 0, talk: 0 };

/* ---------- memory ---------- */
test('a remembered card waits longer each time, and a forgotten one comes back tomorrow', () => {
  let v = {}, d = '2027-01-01', gaps = []; for (let i = 0; i < 5; i++) { v = E.review(v, 2, d); gaps.push(v.g); d = v.due } for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] > gaps[i - 1], gaps.join()); assert.ok(gaps.every(g => g <= 180));
  const f = E.review(v, 0, d); assert.equal(f.g, 1); assert.equal(f.lapse, 1); assert.ok(f.e < v.e); assert.equal(f.due, E.plus(d, 1));
});
test('hard, good and easy give different gaps, and remembering late counts for more', () => {
  const v = { g: 10, e: 2.3, last: '2027-01-01' }, at = (r, d) => E.review(v, r, d).g; assert.ok(at(1, '2027-01-11') < at(2, '2027-01-11') && at(2, '2027-01-11') < at(3, '2027-01-11')); assert.ok(at(2, '2027-01-25') > at(2, '2027-01-11'));
});
test('near the exam a card is always seen again before it', () => { for (const left of [4, 10, 40, 100, 200]) { const day = '2027-01-01', x = E.review({ g: 90, e: 2.8, last: '2026-10-01' }, 3, day, E.plus(day, left)); assert.ok(x.g <= left / 2, `${left}: ${x.g}`) } });
test('cards saved by the old version still work', () => { const x = E.review({ iv: 3, due: '2027-01-01' }, 2, '2027-01-01'); assert.ok(x.g > 21); assert.equal(x.iv, 4) });
test('four lapses mark a card for rewriting', () => { assert.equal(E.leech({ lapse: 3 }), false); assert.equal(E.leech({ lapse: 4 }), true) });

/* ---------- causes ---------- */
test('a cause is suggested from what was recorded, with its reason', () => {
  assert.equal(E.cause({ me: '.' })[0], 'blank'); assert.equal(E.cause({ me: 'A', sure: '3' })[0], 'guess'); assert.equal(E.cause({ me: 'A', sure: '0', sec: 200 })[0], 'time'); assert.equal(E.cause({ me: 'A', sure: '0', sec: 8, studied: true })[0], 'read'); assert.equal(E.cause({ me: 'A', before: true, studied: true })[0], 'forgot'); assert.equal(E.cause({ me: 'A' })[0], 'gap'); assert.equal(E.cause({ me: 'A', studied: true })[0], '');
});

/* ---------- coverage is not mastery ---------- */
test('reading covers a topic and proves nothing more', () => assert.deepEqual(E.ladder({ read: '2027-01-01' }), { read: true, recall: false, apply: false, keep: false }));
test('applied needs five tries at sixty per cent, and retained needs three weeks', () => {
  const t = (n, ok, d) => Array.from({ length: n }, (_, i) => ({ ok: i < ok, d })); assert.equal(E.ladder({ tries: t(4, 4, '2027-01-01') }).apply, false); assert.equal(E.ladder({ tries: t(5, 3, '2027-01-01') }).apply, true); assert.equal(E.ladder({ tries: t(5, 5, '2027-01-01') }).keep, false);
  assert.equal(E.ladder({ tries: [...t(5, 5, '2027-01-01'), ...t(2, 2, '2027-01-23')] }).keep, true); assert.equal(E.ladder({ answers: [{ pct: .6, d: '2027-01-01' }] }, true).apply, true); assert.equal(E.ladder({ answers: [{ pct: .3, d: '2027-01-01' }] }, true).apply, false);
});

/* ---------- the plan ---------- */
test('a session fits the time given, whatever the time', () => { for (const mins of [15, 30, 45, 60, 90, 120, 150, 240, 480]) for (const phase of [0, 1, 2, 3, 4, 5]) { const l = E.plan({ ...base, mins, phase, mist: 30, rev: 60, revOver: 20 }), t = l.reduce((a, x) => a + x.min, 0); assert.ok(l.length && t <= mins * 1.1 + 2, `${mins} min, phase ${phase}: ${t}`); for (const x of l) assert.ok(x.t && x.why && x.proof && x.min > 0) } });
test('due mistakes come first, and a miss never makes the next day impossible', () => {
  const l = E.plan({ ...base, mist: 80, rev: 300, revOver: 280, away: 9 }); assert.equal(l[0].k, 'mist'); assert.equal(l[1].k, 'revise'); assert.ok(l[0].min + l[1].min <= 90 * .55, 'the pile is capped'); assert.match(E.brief({ setup: 1, full: 1, away: 9 }), /away for 9 days/);
});
test('reading a new topic is always followed by questions and reasons', () => { const l = E.plan(base).map(x => x.k), i = l.indexOf('topic'); assert.ok(i >= 0); assert.deepEqual(l.slice(i, i + 3), ['topic', 'drill', 'why']) });
test('a stream left alone for two weeks comes to the front', () => { const has = done => E.plan({ ...base, mins: 40, done }).some(x => x.k === 'write'); assert.equal(has({ learn: 600, paper: 200, csat: 200 }), true); assert.equal(has({ mains: 900 }), false) });
test('weak CSAT gets time, and Prelims season drops Mains', () => { assert.ok(E.plan({ ...base, csat: { n: 30, acc: .3, risk: true }, done: { learn: 300, mains: 100, paper: 100 } }).some(x => x.k === 'csat')); assert.ok(!E.plan({ ...base, mins: 240, phase: 3 }).some(x => x.k === 'write' || x.k === 'optional')) });
test('the week shares always add up', () => { for (let p = 0; p < 6; p++) assert.ok(Math.abs(Object.values(E.split(p, { learn: .7, mains: 1.4 })).reduce((a, b) => a + b) - 1) < 1e-9) });

/* ---------- readiness ---------- */
const S = { cut: { pre: 92.66 }, pre: { n: 0, full: [], untried: 64, topics: 64 }, csat: { n: 0, real: [] }, mains: {}, air: { gs1: 46, gs2: 48, gs3: 42, gs4: 50, essay: 52, opt: 63 }, talk: { l: [] } };
test('with no record every part is unknown, and nothing is a chance of a rank', () => { const R = E.readiness(S); assert.equal(R.length, 9); assert.ok(R.every(x => x.state === 'unknown' && x.v == null && x.unknown.length)); assert.doesNotMatch(JSON.stringify(R), /probab|chance|likely rank/i) });
test('a real score is measured and an estimate is called one', () => {
  const R = E.readiness({ ...S, pre: { ...S.pre, n: 200, est: { mean: 80, spread: 14 }, full: [{ score: 95.34, y: 2025, d: '3 Jan' }] }, csat: { n: 40, acc: .5, sec: 90, real: [] }, mains: { gs2: { l: [.5, .5, .5, .5, .5] }, gs3: { l: [.9, .9] } } }), by = Object.fromEntries(R.map(x => [x.k, x]));
  assert.equal(by.pre.state, 'on'); assert.match(by.pre.estimated, /About 80 .* give or take 14/); assert.equal(by.csat.v.toFixed(1), (80 * (1.25 - .5 * 2.5 / 3)).toFixed(1)); assert.equal(by.gs2.state, 'on'); assert.equal(by.gs3.state, 'unknown', 'two answers prove nothing');
});
test('the Prelims estimate for four blind options is nought', () => assert.ok(Math.abs(E.prelimsEstimate({ a: 100 }, {}, () => .25).mean) < 1e-9));

/* ---------- the weekly review ---------- */
test('the review names the real problem, and bad weeks do not add hours', () => {
  const w = { planned: 600, min: 580, prod: 400, n: 60, acc: .6, accWas: .6, ret: .9, retN: 20, ansN: 4, causes: {}, phase: 1 }, k = o => E.diagnose({ ...w, ...o });
  assert.equal(k({}).k, 'fine'); assert.equal(k({ min: 0, n: 0 }).k, 'none'); assert.equal(k({ min: 200 }).k, 'hours'); assert.equal(k({ ret: .5 }).k, 'forget'); assert.equal(k({ prod: 100 }).k, 'passive'); assert.equal(k({ causes: { read: 9, gap: 3 } }).k, 'exam'); assert.equal(k({ acc: .45 }).k, 'drop'); assert.equal(k({ ansN: 0 }).k, 'write');
  for (const o of [{ min: 0, n: 0 }, { min: 200 }, { ret: .5 }, { prod: 100 }, { acc: .45 }, { ansN: 0 }]) assert.ok(k(o).min <= 1, k(o).k); assert.ok(k({}).min <= 1.05);
});
test('the pace says when the hours do not add up', () => { assert.equal(E.pace(180, 10, 60, .5).ok, false); assert.ok(E.pace(180, 10, 60, .5).hours > 3); assert.equal(E.pace(10, 100, 120, .6).ok, true) });
test('weeks start on Monday', () => { assert.equal(E.monday('2026-12-31'), '2026-12-28'); assert.equal(E.monday('2026-12-28'), '2026-12-28'); assert.equal(E.monday('2027-01-03'), '2026-12-28') });

/* ---------- the graph ---------- */
test('every link in the graph lands on a real syllabus topic', () => { const n = Object.fromEntries(D.SYL.map(p => [p.k, new Set(p.g.flatMap((g, i) => g[1].map((_, j) => `${p.k}-${i}-${j}`)))])), all = new Set(Object.values(n).flatMap(s => [...s])); for (const t of Object.keys(G.TOPICS)) { const L = G.links('', t); assert.ok(L.pre.length, t); for (const id of [...L.pre, ...L.gs]) assert.ok(all.has(id), `${t}: ${id}`) } });
test('Articles and bodies are read out of a story', () => { const L = G.links('The Supreme Court read Article 21 and Articles 324 to 329 against the Election Commission.', 'Judiciary'); assert.ok(L.named.includes('21')); assert.ok(L.named.includes('324')); assert.ok(L.bodies.includes('Supreme Court') && L.bodies.some(b => /Election Commission/.test(b))); assert.equal(G.links('The article ran to 21 pages.', 'Judiciary').named.length, 0) });

/* ---------- CSAT ---------- */
test('made questions have one right answer and an explanation, at every level', () => { let n = 0; const at = [0, 0, 0, 0]; for (let t = 1; t < C.NAMES.length; t++) for (const lv of [1, 2, 3]) for (let s = 1; s <= 60; s++) { const q = C.make(t, lv, s * 104729 + t); assert.ok(q, `topic ${t} level ${lv}`); assert.equal(new Set(q.o.map(String)).size, 4); assert.ok(q.why && q.q && !/undefined|NaN|Infinity/.test(JSON.stringify(q)), JSON.stringify(q)); at[q.a]++; n++ } assert.ok(at.every(x => x > n * .12), at.join()) });
test('a set has the length asked for, no repeats, and the same seed gives the same set', () => { const a = C.set(20, { seed: 7 }), b = C.set(20, { seed: 7 }); assert.equal(a.length, 20); assert.equal(new Set(a.map(q => (q.p || '') + q.q)).size, 20); assert.deepEqual(a.map(q => q.q), b.map(q => q.q)); assert.equal(C.score(7, 3), 15); assert.equal(C.score(0, 3).toFixed(1), '-2.5') });

/* ---------- content ---------- */
test('practice questions carry a topic, level, source and a note on every option', () => { const seen = new Set(); for (const m of B.MCQX) { const [s, q, o, a, why, t, lv, obj, src, each] = m; assert.ok(D.SUBJ[s], s); assert.ok(!seen.has(q)); seen.add(q); assert.equal(new Set(o).size, 4); assert.ok(a >= 0 && a < 4 && why && obj && src, q); assert.ok(lv >= 1 && lv <= 3, q); assert.equal(each.length, 4, q); assert.ok(each.every(Boolean), q) } });
test('case studies are complete, and their checklists are not empty', () => { assert.ok(B.CASES.length >= 8); assert.ok(B.CASE_PARTS.length >= 5); assert.ok(B.IDEAS.length >= 10); for (const c of B.CASES) assert.ok(JSON.stringify(c).length > 500) });
test("the official wording is linked to UPSC's notice", () => { assert.match(B.OFFICIAL.url, /^https:\/\/(www\.)?upsc\.gov\.in\//); assert.ok(B.officialLine('gs2-0-0').length > 20) });
test('every optional subject has papers and links only to UPSC', () => {
  assert.ok(Object.keys(OPTIONALS).length >= 45); for (const [n, x] of Object.entries(OPTIONALS)) { assert.equal(x.p.length, 2, n); assert.ok(x.p[0].length > 1, n); for (const [t, w] of x.p.flat()) assert.ok(t && typeof w === 'string', n); for (const l of Object.values(x.q || {})) for (const u of l.filter(Boolean)) assert.match(/^https:/.test(u) ? u : P.UPSC_AT + u, /^https:\/\/(www\.)?upsc\.gov\.in\//, `${n}: ${u}`) }
  for (const n of D.OPTLIST) assert.ok(OPTIONALS[n], n);
});
