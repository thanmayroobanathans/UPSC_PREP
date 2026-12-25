const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/if \(typeof module[^\n]*/, '');
const { SYL, MCQ, SUBJ, PAPERS, MAINS, MAINSQ, SOURCE, MCQT, UPSC_AT, Mastery: M } = new Function(read('data.js') + read('papers.js') + read('mastery.js') + ';return { SYL, MCQ, SUBJ, PAPERS, MAINS, MAINSQ, SOURCE, MCQT, UPSC_AT, Mastery }')();
const topics = new Set(SYL.flatMap(p => p.g.flatMap(([, l], i) => l.map((_, j) => `${p.k}-${i}-${j}`))));
const blank = '.'.repeat(100), set = (s, q, c) => s.slice(0, q - 1) + c + s.slice(q);

test('each paper has 100 keys, 100 topic tags and rising pages', () => {
  const dropped = { 2026: 1, 2025: 0, 2024: 3, 2023: 1, 2022: 1, 2021: 1 }; // as printed on UPSC's own keys
  for (const y of M.YEARS) {
    const p = PAPERS[y]; assert.match(p.k, /^[ABCDX]{100}$/); assert.equal([...p.k].filter(c => c === 'X').length, dropped[y], y);
    assert.equal(p.t.length, 200); for (let q = 1; q <= 100; q++) assert.ok(topics.has(M.topic(y, q)), `${y} Q${q}`);
    assert.equal(p.p[0], 1); p.p.forEach((q, i) => i && assert.ok(q > p.p[i - 1] && q <= 100));
  }
});
test('every paper link goes to upsc.gov.in', () => {
  const at = u => /^https:/.test(u) ? u : UPSC_AT + u, l = [...Object.values(PAPERS).flatMap(p => [p.url, p.csat]), ...Object.values(MAINS).flatMap(y => Object.values(y).map(x => x[0]))];
  assert.ok(l.length > 90); for (const u of l) assert.match(at(u), /^https:\/\/(www\.)?upsc\.gov\.in\/.+\.pdf$/);
});
test('Mains index: real topics, right counts, labels short enough to be labels', () => {
  for (const [y, ps] of Object.entries(MAINSQ)) for (const [p, l] of Object.entries(ps)) { assert.equal(l.length, p === 'gs4' ? 19 : 20, y + p); assert.ok(MAINS[y][p]); for (const s of l) { assert.ok(topics.has(`${p}-${s[0]}-${parseInt(s[1], 36)}`), s); assert.ok(s.length > 12 && s.slice(3).split(' ').length <= 14, s) } }
});
test('every Prelims topic has a source, and every GS practice question a topic', () => {
  const pre = SYL[0]; pre.g.forEach(([, l], i) => l.forEach((_, j) => assert.ok(SOURCE['abcdefg'[i] + j.toString(36)])));
  MCQ.forEach((m, i) => assert.equal(m[0] === 'csat', !MCQT[i], m[1])); assert.ok(Object.keys(SUBJ).length);
});
test('marking follows UPSC: 200 marks over the kept questions, a third off', () => {
  const all = M.mark(2024, PAPERS[2024].k.replace(/X/g, 'A')); assert.equal(all.r, 97); assert.ok(Math.abs(all.score - 200) < 1e-9);
  const k = M.key(2025, 1), wrong = k === 'A' ? 'B' : 'A'; const x = M.mark(2025, set(blank, 1, wrong)); assert.equal(x.w, 1); assert.ok(Math.abs(x.score + 2 / 3) < 1e-9); assert.equal(x.s, 99);
  assert.equal(M.mark(2026, blank).score, 0); assert.ok(!M.mark(2026, blank).rows.some(r => r.q === 64)); // dropped
});
test('pages follow the printed booklet', () => { assert.equal(M.page(2025, 1), 3); assert.equal(M.page(2025, 81), 37); assert.equal(M.page(2024, 27), 13); assert.equal(M.page(2021, 100), 43) });
test('a topic you get right falls down the list, one you get wrong climbs', () => {
  const t = M.id('c1'), qs = M.asked[t].filter(([y, q]) => !M.dropped(y, q)).slice(0, 10), now = '2026-12-25', run = f => M.levels(M.evidence([{ k: 'drill', d: now, l: qs.map(([y, q]) => `${y}-${q}-${f(M.key(y, q))}-0`) }]), now);
  const good = run(k => k), bad = run(k => k === 'A' ? 'B' : 'A'); assert.ok(M.open(t, good) < M.open(t, {}) && M.open(t, {}) < M.open(t, bad)); assert.equal(good[t].r, qs.length); assert.equal(bad[t].r, 0);
  assert.equal(M.ranked({})[0].t, t);
});
test('old answers fade and a lucky guess counts for less', () => {
  const [y, q] = M.asked[M.id('b3')].find(([y, q]) => !M.dropped(y, q)), one = (c, d) => M.levels(M.evidence([{ k: 'drill', d, l: [`${y}-${q}-${M.key(y, q)}-${c}`] }]), '2026-12-25')[M.id('b3')].p;
  assert.ok(one(0, '2026-12-25') > one(3, '2026-12-25')); assert.ok(one(0, '2026-12-25') > one(0, '2025-12-25'));
});
test('guess record: one right in four breaks even', () => {
  const qs = [1, 2, 3, 4], y = 2025, l = qs.map(q => { const k = M.key(y, q); return `${y}-${q}-${q === 1 ? k : k === 'A' ? 'B' : 'A'}-3` }), t = M.tiers([{ k: 'drill', l }])[3]; assert.equal(t.n, 4); assert.ok(Math.abs(t.net) < 1e-9);
});
test('a mistake closes after three right answers in a row and reopens its count on a wrong one', () => {
  const plus = (s, n) => { const d = new Date(s + 'T00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }; let m = {};
  m = M.retest(m, true, '2026-01-01', plus); assert.equal(m.due, '2026-01-11'); m = M.retest(m, true, '2026-01-11', plus); assert.equal(m.shut, false); assert.equal(M.retest(m, false, '2026-01-12', plus).ok, 0); assert.equal(M.retest(m, false, '2026-01-12', plus).due, '2026-01-15'); m = M.retest(m, true, '2026-02-10', plus); assert.equal(m.shut, true);
});
test('drills hold back papers kept for full mocks and put unseen questions first', () => {
  const t = M.id('c1'), a = M.drill(t, 10, { open: [2026, 2025] }); assert.equal(a.length, 10); assert.ok(a.every(([y]) => y < 2025)); const b = M.drill(t, 10, { open: [2026, 2025], seen: new Set([a[0].join('-')]) }); assert.notEqual(b[0].join('-'), a[0].join('-'));
});
