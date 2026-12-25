const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const D = require('../bot/digest.js'), T = require('../bot/telegram.js'), { FEEDS } = require('../bot/feeds.js'), { forDay, ist, findChats, idMessage } = require('../bot/daily.js');
const { MCQ } = new Function(fs.readFileSync(path.join(__dirname, '../data.js'), 'utf8') + ';return { MCQ }')();
const now = Date.parse('2026-12-24T06:41:00+05:30'), S = (title, o = {}) => ({ title, about: '', url: 'https://example.com/' + encodeURIComponent(title), at: now - 36e5, source: 'Paper A', weight: 0, ...o }); // invented headlines

test('reads RSS with CDATA, entities, bad links and missing dates', () => {
  const l = D.parse(`<rss><channel><title>x</title><item><title><![CDATA[Fiscal &amp; monetary <b>mix</b>]]></title><link><![CDATA[https://a.in/1]]></link><pubDate>Thu, 24 Dec 2026 05:00:00 +0530</pubDate></item><item><title>It&#8217;s here</title><link>http://a.in/2</link></item><item><title>Bad</title><link>javascript:alert(1)</link></item><item><title></title><link>https://a.in/3</link></item></channel></rss>`, 'P', 1);
  assert.deepEqual(l.map(s => [s.title, s.url]), [['Fiscal & monetary mix', 'https://a.in/1'], ['It’s here', 'https://a.in/2']]); assert.equal(l[0].at, Date.parse('2026-12-23T23:30:00Z')); assert.equal(l[1].at, null);
});
test('tags stories with the right paper', () => {
  for (const [t, p] of [['Supreme Court sets aside tribunal order', 'gs2'], ['Reserve Bank holds repo rate as inflation cools', 'gs3'], ['UNESCO lists new heritage site', 'gs1'], ['Ethics panel flags conflict of interest', 'gs4'], ['Cyclone warning for the east coast', 'gs3'], ['Finance Commission submits report', 'gs2']]) assert.equal(D.classify(S(t))?.paper, p, t);
  assert.equal(D.classify(S('Local bakery wins prize')), null);
  assert.notEqual(D.classify(S('Pilot project for artists'))?.topic, 'Judiciary'); assert.equal(D.classify(S('PIL seeks audit of dams')).topic, 'Judiciary'); assert.equal(D.classify(S('Delimitation and the political voice of tribal areas')).topic, 'Federalism');
});
test('drops noise, old and non-English stories; merges repeats across papers', () => {
  const d = D.digest([S('Reserve Bank holds repo rate steady at policy review'), S('RBI: Reserve Bank holds repo rate steady', { source: 'Paper B', url: 'https://b.in/1' }), S('Supreme Court hears cricket board case'), S('Parliament passes data protection bill', { at: now - 40 * 36e5 }), S('सर्वोच्च न्यायालय का फैसला'), S('Climate summit agrees carbon rules'), S('Governor returns bill to assembly', { at: null })], now);
  assert.equal(d.items.length, 3); assert.deepEqual(d.items.find(i => /repo/.test(i.title)).also.length, 1); assert.ok(!d.items.some(i => /cricket|protection/.test(i.title)));
});
test('no paper or topic crowds out the rest', () => {
  const l = []; for (let i = 0; i < 40; i++) l.push(S(`Supreme Court ruling number ${'abcdefghij'[i % 10]}${i} on matter ${i * 7}`)); l.push(S('Monsoon reaches the coast'), S('Drought relief: farmers seek crop insurance')); const d = D.digest(l, now); assert.ok(d.items.filter(i => i.topic === 'Judiciary').length <= 2); assert.ok(new Set(d.items.map(i => i.paper)).size >= 3);
});
test('messages fit Telegram and cannot break its HTML', () => {
  const items = Array.from({ length: 60 }, (_, i) => ({ title: `<script>"Story" & ${i} ` + 'long words '.repeat(12), url: 'https://a.in/?x=1&y=' + i, source: 'A', also: [], paper: ['gs1', 'gs2', 'gs3', 'gs4'][i % 4], topic: 'Topic' })), m = T.newsMessages({ items, fresh: 99 }, 'Thursday');
  assert.ok(m.length > 1); for (const x of m) { assert.ok(x.length <= 4096); assert.ok(!/<script/.test(x)); assert.equal((x.match(/<a /g) || []).length, (x.match(/<\/a>/g) || []).length) }
});
test('every quiz poll obeys the limits, and a day has three different ones', () => {
  for (const m of MCQ.filter(T.fitsPoll)) { const p = T.pollBody(m); assert.ok(p.question.length <= 300 && p.explanation.length <= 200 && p.correct_option_ids[0] < p.options.length) }
  for (let k = 0; k < 400; k++) { const d = forDay(ist(Date.parse('2026-12-24') + k * 864e5)); assert.equal(new Set(d.polls).size, 3); assert.ok(d.question) }
});
test('the question of the day matches the portal', () => {
  const src = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8'), code = src.match(/const dayQ = \(\) => \{.*?\};\n/s)[0], data = fs.readFileSync(path.join(__dirname, '../data.js'), 'utf8');
  for (const d of ['2026-12-24', '2026-12-27', '2027-01-03', '2027-05-22']) { const f = new Function('ymd', 'day', 'gap', data + ';' + code + ';return QS[dayQ()][2]'), day = s => { const [y, m, x] = s.split('-').map(Number); return new Date(y, m - 1, x) }; assert.equal(f(() => d, day, (a, b) => Math.round((day(b) - day(a)) / 864e5)), forDay(d).question[2]) }
});
test('sending retries when told to wait and never leaks the token', async () => {
  const real = globalThis.fetch, seen = []; let n = 0;
  globalThis.fetch = async (u, o) => { seen.push([u, JSON.parse(o.body)]); return { json: async () => ++n === 1 ? { ok: false, parameters: { retry_after: 0 } , description: 'Too Many Requests' } : n === 2 ? { ok: true, result: 1 } : { ok: false, description: 'Forbidden: bot was blocked by the user' } } };
  try { assert.equal(await T.call('SECRET', 'sendMessage', { text: 'x' }), 1); assert.equal(seen.length, 2); await assert.rejects(T.call('SECRET', 'sendMessage', {}), e => !/SECRET/.test(e.message) && /blocked/.test(e.message)) } finally { globalThis.fetch = real }
});
test('feeds are https and unique', () => { assert.ok(FEEDS.every(f => f[1].startsWith('https://'))); assert.equal(new Set(FEEDS.map(f => f[1])).size, FEEDS.length) });
test('setup waits for a first message and only answers private chats', async () => {
  const real = globalThis.fetch; let n = 0; const chat = (id, type) => ({ message: { chat: { id, type } } });
  globalThis.fetch = async () => ({ json: async () => ({ ok: true, result: ++n < 3 ? [] : [chat(7, 'private'), chat(7, 'private'), chat(-5, 'group'), {}] }) });
  try { assert.deepEqual(await findChats('T', 30), [7]); assert.equal(n, 3); n = -99; assert.deepEqual(await findChats('T', 0), []) } finally { globalThis.fetch = real }
  assert.match(idMessage(7), /Your chat id is 7/);
});
test('the news log grows without repeats, newest first', () => {
  const { addToLog } = require('../bot/digest.js'), s = (u, t) => ({ url: u, title: t, source: 'PIB', paper: 'gs2', topic: 'Health' }), a = addToLog([], [s('https://a', 'A')], '2026-12-24'), b = addToLog(a, [s('https://a', 'A again'), s('https://b', 'B')], '2026-12-25');
  assert.deepEqual(b.map(x => [x.d, x.t]), [['2026-12-25', 'B'], ['2026-12-24', 'A']]);
});
