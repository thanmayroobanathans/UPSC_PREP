const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const { tex, esc, url } = require('../bot/latex.js'), W = require('../bot/writer.js'), E = require('../bot/edition.js'), TOPICS = require('../bot/topics.js');
const S = [{ n: 1, kind: 'Report', title: 'Panel report', url: 'https://a.example/1', note: 'The Paper', text: 'The panel met on 4 March and backed a fund of ₹500 crore for rural roads.' }, { n: 2, kind: 'Wikipedia', title: 'Finance Commission', url: 'https://en.wikipedia.org/wiki/Finance_Commission', note: 'Wikipedia', text: 'The Finance Commission is set up under Article 280 every five years by the President.' }];
const art = o => ({ head: 'Panel backs roads fund', deck: 'A fund is planned. [1]', body: ['The panel backed a fund of ₹500 crore for rural roads. [1]'], facts: ['The Finance Commission is set up under Article 280. [2]', 'It has 40 members. [2]'], mains: { q: 'Discuss.', points: ['Rural roads need a fund. [1]', 'The President sets up the Commission. [2]'] }, mcq: { q: 'Which Article?', o: ['1', '2', '280', '4'], a: 2, why: 'Article 280 sets it up. [2]' }, ...o });

test('LaTeX commands in a story are printed, never run', () => {
  assert.equal(esc('50% & _x_ {y} \\input{/etc/passwd} $z$ #1'), '50\\% \\& \\_x\\_ \\{y\\} \\textbackslash{}input\\{/etc/passwd\\} \\$z\\$ \\#1');
  assert.equal(url('https://x.in/a}\\write18{ls}'), ''); assert.equal(url('javascript:alert(1)'), ''); assert.equal(url('https://x.in/a%20b?c=1&d=2'), 'https://x.in/a\\%20b?c=1\\&d=2');
});
test('sentences without support are cut, and the cut is counted', async () => {
  const h = await W.hold(art({ body: ['The panel backed a fund of ₹500 crore for rural roads. [1] It will cost ₹900 crore. [1] The minister was delighted with the plan and praised every member of the panel warmly.'] }), S);
  assert.deepEqual(h.body, ['The panel backed a fund of ₹500 crore for rural roads. [1]']); assert.deepEqual(h.facts, ['The Finance Commission is set up under Article 280. [2]']); assert.equal(h.check.cut, 3);
});
test('a short bridge stands only before a sourced sentence and without new names', async () => {
  const f = async b => (await W.hold(art({ body: [b] }), S)).body[0] || '', ok = 'The panel backed a fund for rural roads. [1]';
  assert.equal(await f('The money is the main point. ' + ok), 'The money is the main point. ' + ok); assert.equal(await f('Narmada is the main point. ' + ok), ok); assert.equal(await f(ok + ' The money is the main point.'), ok); assert.equal(await f('There were 3 reasons. ' + ok), ok);
});
test('sections print in order, with their own reasoning only where allowed', async () => {
  const parts = [{ s: 'Critical analysis', p: ['The panel backed a fund for rural roads. [1] This suggests that money, more than law, is the obstacle. One risk is that Narmada is forgotten.'] }, { s: 'Gossip', p: ['x'] }, { s: 'what happened', p: ['The panel met on 4 March. [1] This suggests that nobody was ready.'] }, { s: 'Constitution and law', p: 'The Commission is set up under Article 280. [2]' }];
  const a = W.shape({ head: 'H', deck: 'A fund is planned. [1]', parts, facts: [], mains: null, mcq: null }); assert.deepEqual(a.sh, ['What happened', 'Constitution and law', 'Critical analysis']);
  const h = await W.hold(a, S); assert.equal(h.body[0], 'The panel met on 4 March. [1]'); assert.match(h.body[2], /This suggests that money/); assert.doesNotMatch(h.body[2], /Narmada/); assert.deepEqual(h.own, [false, false, true]);
  const f = E.finish({ paper: 'gs2', topic: 'Federalism' }, h, S); assert.deepEqual(f.lb, ['as reported, not checked', 'Wikipedia', 'AI analysis, partly sourced']); assert.match(tex({ date: '2026-12-31', no: 2, by: 'x', stories: [f], also: [], figures: [], check: null }), /\\sect\{Constitution and law\}\{Wikipedia\}/);
});
test('a sentence is printed once, and one left hanging by a cut goes too', async () => {
  const r = 'The panel backed a fund of ₹500 crore for rural roads. [1]', h = await W.hold(art({ body: [r, 'The panel has ninety-one members. [1] Its fund is for rural roads. [1] ' + r.replace('The panel', 'On 4 March the panel'), r] }), S); assert.deepEqual(h.body, [r, r.replace('The panel', 'On 4 March the panel')]); assert.equal(h.check.cut, 4);
});
test('a page of PIB that cannot be read earns its headline nothing extra', () => { const mk = (title, source, score, topic) => ({ title, topic, paper: 'gs2', score, source, also: [], url: 'https://m/' + title }), l = [mk('Release', 'PIB', 5, 'Judiciary'), mk('Report', 'Mint', 7, 'Federalism')]; assert.equal(E.choose(l)[0].title, 'Release'); assert.equal(E.choose(l, 8, false)[0].title, 'Report') });
test('a sentence the second check rejects goes too', async () => { const h = await W.hold(art(), S, async () => ({ bad: [1] })); assert.equal(h.body.length, 0) });
test('sources are renumbered in the order the article uses them', () => {
  const a = E.finish({ paper: 'gs2', topic: 'Federalism' }, art({ deck: 'The Commission is set up under Article 280. [2]' }), S); assert.match(a.deck, /\[1\]$/); assert.equal(a.src[0].title, 'Finance Commission'); assert.match(a.body[0], /\[2\]$/); assert.equal(a.pt, 'pre-1-6');
});
test('past questions come from the topic and carry a link to UPSC', () => { for (const t of Object.keys(TOPICS)) { const l = E.pastFor(t, 'state policy'); if (l === null) continue; assert.ok(l.length <= 2, t); for (const p of l) { assert.match(p.url, /^https:\/\//); assert.ok(p.g && p.y >= 2021) } } });
test('the choice of stories spreads over topics and skips routine notices', () => {
  const mk = (title, topic, paper, score) => ({ title, topic, paper, score, source: 'Mint', also: [], url: 'https://m/' + title }), l = [...Array(6)].map((_, i) => mk('Court story ' + i, 'Judiciary', 'gs2', 20 - i)).concat(mk('Money Market Operations as on 3 May', 'Growth, inflation and banking', 'gs3', 99), mk('Crop story', 'Agriculture and food', 'gs3', 5));
  assert.deepEqual(E.choose(l).map(s => s.title), ['Court story 0', 'Court story 1', 'Crop story']);
});
test('without AI a release runs as issued, and background must be named in it', () => {
  const body = 'The Finance Commission met today.\n' + 'It heard the States on grants. '.repeat(30), P = [{ n: 1, kind: 'Official release', title: 'Commission meets', url: 'https://pib.gov.in/1', note: 'Press Information Bureau', text: body }, { n: 2, kind: 'Wikipedia', title: 'Hinckley Institute', url: 'https://en.wikipedia.org/wiki/H', note: 'Wikipedia', text: 'An institute in Utah that gives scholarships.' }, { ...S[1], n: 3 }];
  const a = E.asIssued({ source: 'PIB', title: 'Commission meets', topic: 'Federalism', paper: 'gs2' }, body, P); assert.deepEqual(a.src.map(x => x.title), ['Commission meets', 'Finance Commission']); assert.equal(E.asIssued({ source: 'Mint', title: 'x', topic: 'Federalism', paper: 'gs2' }, body, P), null);
});
test('every news topic has background pages, and the day moves through them', () => {
  const C = require('../bot/concepts.js'); for (const t of Object.keys(TOPICS)) assert.ok(C[t]?.length >= 3, t);
  const s = { title: 'Rain delays play', topic: 'Judiciary' }, days = [1, 2, 3, 4].map(d => E.conceptFor(s, `2026-12-0${d}`)); assert.equal(new Set(days).size, 4); assert.equal(E.conceptFor({ title: 'Lok Adalat settles 9 lakh cases', topic: 'Judiciary' }, '2026-12-01'), 'Lok Adalat');
});
test('background keeps whole sentences and drops loose list lines', () => {
  const long = 'The Council meets every year and reports to Parliament on its work. ', l = E.lead('Body one is set up by law and has nine members in all. It has three tiers:\nthe panchayat samiti at the block level, and\n' + long.repeat(40)); assert.equal(l[0], 'Body one is set up by law and has nine members in all.'); assert.equal(l.length, 2); assert.match(l[1], /its work\.$/); assert.ok(l[1].length < 1900);
  const a = E.explained({ title: 'Panel meets', url: 'https://m/1', source: 'Mint', topic: 'Federalism', paper: 'gs2' }, { title: 'Finance Commission', text: long.repeat(8) }); assert.match(a.deck, /^Today's idea from this topic\. In the papers: Panel meets\. \[1\]$/); assert.equal(a.src[1].url, 'https://en.wikipedia.org/wiki/Finance_Commission');
});
test('headlines in capitals are calmed', () => assert.equal(E.brief([{ t: 'NINTH SESSION OF LOK SABHA CONCLUDES', s: 'PIB', k: 'x' }])[0].t, 'Ninth Session of Lok Sabha Concludes'));
test('the run waits for 5 am in India and runs once a day', () => { const at = t => Date.parse('2026-12-30T' + t + ':00+05:30'); assert.equal(E.dueNow(at('04:50'), false), false); assert.equal(E.dueNow(at('05:01'), false), true); assert.equal(E.dueNow(at('07:00'), true), false) });
test('every filed issue is complete and says what it is', () => {
  const root = path.join(__dirname, '..'), list = JSON.parse(fs.readFileSync(path.join(root, 'editions/index.json'), 'utf8')); assert.ok(list.length); assert.deepEqual(list.map(x => x.d), list.map(x => x.d).sort().reverse()); assert.equal(new Set(list.map(x => x.no)).size, list.length);
  for (const x of list.slice(0, 40)) {
    const f = k => path.join(root, `editions/${x.d.slice(0, 4)}/${x.d}.${k}`), e = JSON.parse(fs.readFileSync(f('json'), 'utf8')); assert.equal(fs.readFileSync(f('pdf')).subarray(0, 5).toString(), '%PDF-'); assert.equal(e.stories.length, x.heads.length);
    for (const s of e.stories) { const n = new Set(s.src.map(y => y.n)), used = [s.deck, ...s.body, ...s.facts, ...(s.mains?.points || []), s.mcq?.why || ''].join(' ').match(/\[(\d+)\]/g) || []; assert.ok(used.length, s.head); used.forEach(u => assert.ok(n.has(+u.slice(1, -1)), `${x.d} ${s.head} ${u}`)); s.src.forEach(y => assert.match(y.url, /^https:\/\//)); if (s.mcq) assert.ok(s.mcq.o.length === 4 && s.mcq.a >= 0 && s.mcq.a < 4) }
    assert.match(tex(e, 'fonts'), /UPSC has no part in it/); assert.ok(!/100 ?%|guarantee|sure to clear/i.test(e.stories.map(s => s.head + s.deck).join(' ')));
  }
});
test('a busy model is asked again, and words around the JSON do no harm', async () => {
  const real = global.fetch; let k = 0; global.fetch = async () => ++k < 5 ? new Response(JSON.stringify({ error: { status: 'UNAVAILABLE' } }), { status: 503 }) : new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Here: {"a": "x } \\" y", "b": [1]} Done. {"c": 2}' }] } }] }));
  try { assert.deepEqual(await W.gemini('k', { pause: 0, log() { } })('x'), { a: 'x } " y', b: [1] }) } finally { global.fetch = real }
});
test('a Gemini that keeps failing is given up on, and the run ends in time', async () => {
  const real = global.fetch, seen = []; global.fetch = async u => { seen.push(u); return new Response(JSON.stringify({ error: { status: 'UNAVAILABLE' } }), { status: 503 }) };
  try { const ask = W.gemini('k', { pause: 0, log() { } }); let n = 0; for (; n < 9; n++) { const e = await ask('x').catch(e => e); if (e.dead) break } assert.ok(n < 9, 'it gives up'); assert.equal(seen.length, (W.MODELS.length - 1) * 2 + 8); await assert.rejects(ask('x'), e => e.dead); assert.equal(seen.length, (W.MODELS.length - 1) * 2 + 8); // the last one standing gets eight tries
    await assert.rejects(W.gemini('k', { pause: 0, minutes: 0, log() { } })('x'), e => e.dead);
    global.fetch = async () => new Response(JSON.stringify({ error: { status: 'X' } }), { status: 403 }); await assert.rejects(W.gemini('secret-key', { pause: 0, log() { } })('x'), e => e.key && !/secret/.test(e.message)) } finally { global.fetch = real }
});
