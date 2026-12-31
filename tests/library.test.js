const test = require('node:test'), assert = require('node:assert/strict'), L = require('../library.js');
const src = (title, kind = 'Wikipedia') => ({ kind, title, url: 'https://x/' + title });

test('passages keep their heading and stop at the reference sections', () => {
  const p = L.passages('Intro text that is long enough to be kept as a passage by the splitter, yes.\n== Powers ==\n' + 'It recommends how taxes are shared between the Union and the States. '.repeat(20) + '\n== See also ==\nNothing here should ever be read by the ranker because it is only links.', src('Finance Commission'));
  assert.equal(p[0].head, ''); assert.ok(p.length >= 3 && p.slice(1).every(x => x.head === 'Powers' && x.text.length <= 760)); assert.ok(!p.some(x => /only links/.test(x.text)));
});
test('ranking puts the passage on the point first and spreads across sources', () => {
  const A = src('Cricket'), B = src('Goods and Services Tax'), l = [{ src: A, head: '', text: 'Cricket is a bat and ball game played by two teams on a field.' }, ...Array.from({ length: 6 }, (_, i) => ({ src: B, head: '', text: `The council decides the tax rate and the cess on goods, note ${i}.` }))];
  const r = L.rank('Who decides the rate of cess on goods?', l, 5, 2); assert.equal(r.length, 2); assert.ok(r.every(x => x.src === B)); assert.deepEqual(L.rank('zebra', l), []);
});
test('abstracts are rebuilt from word positions', () => assert.equal(L.plain({ States: [1], The: [0], share: [2], taxes: [3] }), 'The States share taxes'));
test('Articles in a question find their Part of the Constitution', () => {
  assert.deepEqual(L.articlesIn('How do Article 280 and articles 270, 275 and 243I differ from Art. 21A?'), ['280', '270', '275', '243I', '21A']); assert.deepEqual(L.articlesIn('Read this article on 5 dams'), []);
  assert.deepEqual(['21', '51A', '110', '243D', '243W', '243ZH', '280', '323A', '356', '368', '999'].map(L.partOf), ['III', 'IVA', 'V', 'IX', 'IXA', 'IXB', 'XII', 'XIVA', 'XVIII', 'XX', null]);
});
test('one Article is cut out of its Part, amended ones included', () => {
  const t = 'PART XII\n279. Calculation of “net proceeds”.—(1) In the foregoing.\n1[279A. Goods and Services Tax Council.—(1) The President shall.\n(2) The Council shall consist of members.]\n280. Finance Commission.—(1) The President shall.\n(a) one\n281. Recommendations.—The President shall cause.';
  assert.match(L.cutArticle(t, '279A'), /279A\. Goods[\s\S]*members/); assert.ok(!/280\./.test(L.cutArticle(t, '279A'))); assert.ok(L.cutArticle(t, '280').endsWith('(a) one')); assert.equal(L.cutArticle(t, '300'), '');
});
const S = [{ n: 1, title: 'A', head: '', text: 'The Commission was set up in 1951 under Article 280. Rs 1,05,000 crore was given.' }, { n: 2, title: 'B', head: '', text: 'Growth was 7.8 per cent in 2025.' }];
const flat = t => L.check(t, S).flat();
test('the check passes sourced figures and catches invented ones', () => {
  const r = flat('It was set up in 1951 [1]. It received 1,05,000 crore.[1] It has 42 members [1][2]. Growth was 7.8% in 2025 [2]. Growth was 7.9% in 2025 [2]. It matters a great deal to every State in the Union.');
  assert.deepEqual(r.map(x => x.state), ['ok', 'ok', 'figure', 'ok', 'figure', 'none']); assert.deepEqual(r[2].miss, ['42']);
});
test('source numbers that do not exist are thrown away', () => { const r = flat('It is a constitutional body [9]. It advises the President [1, 2].'); assert.deepEqual(r.map(x => x.cites), [[], [1, 2]]); assert.equal(r[0].state, 'none') });
test('headings and initials are not mistaken for sentences', () => {
  const r = L.check('What it is\nDr. B. R. Ambedkar explained it [1]. The U.S. has none [2].', S); assert.equal(r[0][0].state, 'head'); assert.deepEqual(r[1].map(x => x.text), ['Dr. B. R. Ambedkar explained it.', 'The U.S. has none.']);
});
test('figures are written the Indian way and matched to a question', () => {
  assert.equal(L.show({ id: 'SP.POP.TOTL', unit: '', value: 1463865525 }), '146.4 crore'); assert.equal(L.show({ id: 'x', unit: '%', value: 7.81882 }), '7.8%'); assert.equal(L.show({ id: 'x', unit: 'US$', value: 2670.4 }), 'US$ 2,670');
  assert.ok(L.figsFor('Why is unemployment high among women in the labour force?').includes('SL.TLF.CACT.FE.ZS'));
});
test('the prompt holds the passages, and headlines need two words in common', () => {
  const p = L.brief('Why?', S.map(s => ({ ...s, kind: 'Wikipedia' }))); assert.match(p, /ONLY the numbered passages/); assert.match(p, /\[2\] Wikipedia: B/);
  const log = [{ t: 'Finance Commission grants to states tied to reform', u: 'https://a', s: 'The Hindu', d: '2026-12-24', k: 'Federalism' }, { t: 'Commission of inquiry into bridge collapse', u: 'https://b', s: 'Mint', d: '2026-12-24', k: 'Disaster' }];
  assert.deepEqual(L.findNews('Finance Commission grants', log).map(x => x.src.url), ['https://a']);
});
test('figures spelt out are checked like figures', () => {
  assert.deepEqual(L.spelt('Article one hundred thirty-six, within ninety days, or sixty; one of two'), ['136', '90', '60']); const S = [{ n: 1, title: 'SLP', text: 'File within 90 days under Article 136, or sixty days.' }], st = t => L.check(t, S)[0][0].state;
  assert.equal(st('It must come within ninety days. [1]'), 'ok'); assert.equal(st('It must come within 60 days. [1]'), 'ok'); assert.equal(st('It must come within eighty days. [1]'), 'figure');
});
