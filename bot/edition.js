/* Makes the day's edition of AIR 1 Daily: a JSON file, a LaTeX file and a PDF in editions/, and a line in editions/index.json.
     node bot/edition.js            make today's edition, unless it exists
     node bot/edition.js --due      print news=true and paper=true, or false, for the workflow
     node bot/edition.js --test     make one in /tmp/edition and change nothing here
     node bot/edition.js --set f    typeset and file an edition whose articles are in the JSON file f
     node bot/edition.js --send     send today's PDF to Telegram
   GEMINI_API_KEY writes full articles. Without it the paper carries official releases as issued, then the day's headlines with background from Wikipedia. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), root = path.join(__dirname, '..');
const { load, digest, paras, clean } = require('./digest.js'), { tex } = require('./latex.js'), W = require('./writer.js'), T = require('./telegram.js'), TOPICS = require('./topics.js'), CONCEPTS = require('./concepts.js');
const Library = require('../library.js'), { MAINSQ, MAINS, UPSC_AT } = require('../papers.js');
const ist = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d), hourIst = d => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(d);
const file = (d, x) => `editions/${d.slice(0, 4)}/${d}.${x}`, index = () => { try { return JSON.parse(fs.readFileSync(path.join(root, 'editions/index.json'), 'utf8')) } catch { return [] } };
const preId = c => `pre-${'abcdefg'.indexOf(c[0])}-${parseInt(c[1], 36)}`, UA = { 'user-agent': 'AIR1Portal/3.0 (https://github.com/thanmayroobanathans/UPSC_PREP; study tool)' };

/* ---------- which stories ---------- */
const DULL = /monetary penalty|auction|money market operations|weekly statistical|premature redemption|reference rate|sectoral deployment|(grants?|granted|denies|denied|gets|refuses) .{0,12}bail|result of|top \d+ .*judgments|photos?\b|\blive\b|year that was|biggest news|disasters that shook|deadly disasters/i;
const official = (s, pib = true) => s.source === 'PIB' ? pib ? 3 : 0 : s.source === 'RBI' || s.source === 'UN News' ? 2 : 0;
function choose(l, n = 8, pib = true) { // pib: whether its pages can be read today. If not, its headline is worth no more than any other.
  const seen = {}, paper = {}, out = [];
  for (const s of l.filter(s => !DULL.test(s.title)).map(s => ({ ...s, rank: s.score + official(s, pib) * 1.5 + s.also.length * 3 + (s.full?.length > 900 ? 6 : 0) + (s.about?.length > 120 ? 2 : 0) })).sort((a, b) => b.rank - a.rank)) {
    if (out.length >= n) break; if ((seen[s.topic] || 0) >= 2 || (paper[s.paper] || 0) >= Math.ceil(n * .6)) continue; seen[s.topic] = (seen[s.topic] || 0) + 1; paper[s.paper] = (paper[s.paper] || 0) + 1; out.push(s);
  }
  return out;
}

/* ---------- what they are written from ---------- */
async function releaseText(s) { // the full text of a government or UN release. Newspaper articles are never fetched.
  if (s.full) return s.full; if (!/^https:\/\/(www\.)?(pib\.gov\.in|news\.un\.org)\//.test(s.url)) return '';
  try {
    const r = await fetch(s.url, { headers: UA, signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const h = await r.text(), t = paras(h).split('\n'), key = clean(s.title).slice(0, 30).toLowerCase(), i = Math.max(0, t.findIndex((p, k) => k > 3 && p.toLowerCase().includes(key)));
    const end = t.findIndex((p, k) => k > i && /^(\*{3,}|release id|\(release id|visitor counter|read this release|receive daily updates|share this article)/i.test(p)); return t.slice(i, end < 0 ? i + 80 : end).filter(p => p.length > 40 || /[.:]$/.test(p)).join('\n').slice(0, 9000);
  } catch (e) { console.log(`  ${s.source} page not read (${e.message})`); return '' }
}
const NAME = { PIB: 'Press Information Bureau', RBI: 'Reserve Bank of India', 'UN News': 'UN News' };
async function passagesFor(s, all, plan) {
  const S = [], add = x => S.push({ n: S.length + 1, head: '', note: '', ...x }), body = await releaseText(s);
  if (body.length > 300) for (let i = 0, t = body.slice(0, 6000); t && i < 5; i++) { let k = t.length > 1500 ? t.lastIndexOf('\n', 1500) : t.length; if (k < 400) k = Math.min(1500, t.length); add({ kind: 'Official release', title: s.title, url: s.url, note: `${NAME[s.source] || s.source}${i ? `, part ${i + 1}` : ''}`, text: t.slice(0, k) }); t = t.slice(k).trim() }
  else add({ kind: 'Report', title: s.title, url: s.url, note: s.source, text: `${s.title}. ${s.about || ''}` });
  const near = Library.rank(s.title, all.filter(x => x.url !== s.url).map(x => ({ head: '', text: `${x.title}. ${x.about || ''}`, src: { title: x.title, url: x.url, x } })), 4, 1, .34); near.forEach(p => add({ kind: 'Report', title: p.src.title, url: p.src.url, note: p.src.x.source, text: p.text }));
  const g = await Library.gather(`${s.title} ${s.topic}`, plan || {}); g.sources.filter(x => x.kind !== 'Headline').slice(0, 9).forEach(x => add({ kind: x.kind, title: x.head ? `${x.title}: ${x.head}` : x.title, url: x.url, note: x.kind === 'Wikipedia' ? 'Wikipedia' : x.note || x.kind, text: x.text }));
  return { S, body, missing: g.failed.filter(f => f !== 'News log') };
}
// Two real Mains questions on the topic, those that share words with the article first, then the newest.
const VAGUE = new Set(['new', 'recent', 'system', 'india', 'indian', 'daily', 'life', 'change', 'changes', 'force', 'national', 'state', 'states', 'question', 'role', 'long', 'longer', 'article', 'asia', 'use', 'used', 'less', 'help', 'power', 'years']);
const pastFor = (topic, text = '') => { const [, c, near = ''] = TOPICS[topic] || []; if (!c) return null; const [p, k] = c.split('-'), codes = [k, ...near.split(' ').filter(Boolean)], has = new Set(Library.toks(text).filter(w => !VAGUE.has(w))), l = []; for (const y of Object.keys(MAINSQ).sort((a, b) => b - a)) MAINSQ[y][p].forEach((s, i) => { if (codes.includes(s.slice(0, 2))) l.push({ hit: new Set(Library.toks(s.slice(3)).filter(w => has.has(w))).size + (s.startsWith(k + ' ') ? 1.5 : 0), y: +y, p, no: String(i + 1), m: p === 'gs4' ? i < 13 ? 10 : 20 : i < 10 ? 10 : 15, g: s.slice(3), url: /^https:/.test(MAINS[y][p][0]) ? MAINS[y][p][0] : UPSC_AT + MAINS[y][p][0] }) }); return p === 'gs4' ? null : l.filter(x => x.hit).sort((a, b) => b.hit - a.hit || b.y - a.y).slice(0, 2).map(({ hit, ...x }) => x) };
// Where a section comes from, printed beside its heading. A report is a report, not a checked fact.
const KIND = { 'Official release': 'official release', Constitution: "Constitution's text", Figure: 'World Bank data', 'Research paper': 'research', Wikipedia: 'Wikipedia', Report: 'as reported, not checked', Headline: 'as reported, not checked' };
const labels = (a, by) => a.sh.map((h, i) => { if (!h) return ''; const l = new Set(); let own = false; for (let k = i; k < a.body.length && (k === i || !a.sh[k]); k++) { own ||= a.own?.[k]; for (const n of a.body[k].match(/\[\d+\]/g) || []) { const x = by.get(+n.slice(1, -1)); if (x) l.add(KIND[x.kind] || x.kind) } } const s = [...l].sort((x, y) => Object.values(KIND).indexOf(x) - Object.values(KIND).indexOf(y)).join(', '); return own ? 'AI analysis' + (s ? ', partly sourced' : '') : s });
const finish = (s, a, S) => { // number the sources the article really uses 1, 2, 3 ... joining parts of one page
  const text = [a.deck, ...a.body, ...a.facts, ...(a.mains?.points || []), a.mcq?.why || ''], at = new Map(), src = [], by = new Map(S.map(x => [x.n, x]));
  for (const n of text.join(' ').match(/\[\d+\]/g)?.map(x => +x.slice(1, -1)) || []) { if (at.has(n) || !by.has(n)) continue; const x = by.get(n); let k = src.find(y => y.url === x.url); if (!k) src.push(k = { n: src.length + 1, title: x.title.replace(/: [^:]*$/, m => x.kind === 'Wikipedia' ? '' : m), url: x.url, note: x.note.replace(/, part \d+$/, ''), kind: x.kind }); at.set(n, k.n) }
  const re = t => t.replace(/(\s*\[\d+\])+/g, m => { const l = [...new Set(m.match(/\d+/g).map(n => at.get(+n)).filter(Boolean))].sort((x, y) => x - y); return l.length ? ' ' + l.map(n => `[${n}]`).join('') : '' });
  return { paper: s.paper, topic: s.topic, pt: TOPICS[s.topic] ? preId(TOPICS[s.topic][0]) : '', head: a.head, deck: re(a.deck), body: a.body.map(re), ...(a.sh ? { sh: a.sh, lb: labels(a, by) } : {}), facts: a.facts.map(re), mains: a.mains && { q: a.mains.q, points: a.mains.points.map(re) }, mcq: a.mcq && { ...a.mcq, why: re(a.mcq.why) }, past: pastFor(s.topic, [a.head, a.head, ...a.facts, a.mains?.q || ''].join(' ')), src };
};
// No AI: a release from PIB as issued (its copyright policy allows this, with the source named), then background passages.
const asIssued = (s, body, S) => {
  if (s.source !== 'PIB' || body.length < 500) return null; const low = (s.title + ' ' + body).toLowerCase(), back = S.filter(x => (x.kind === 'Wikipedia' && low.includes(x.title.replace(/: [^:]*$/, '').toLowerCase())) || (x.kind === 'Constitution' && low.includes((x.title.match(/Article \w+/)?.[0] || '-').toLowerCase()))).slice(0, 2), rel = S.find(x => x.kind === 'Official release');
  const cut = body.slice(0, 4200), text = (cut.length < body.length ? cut.slice(0, cut.lastIndexOf('.') + 1) : cut).split('\n').filter(p => p.toLowerCase() !== s.title.toLowerCase());
  return finish(s, { head: s.title, deck: '', body: [...text.map((p, i) => i === text.length - 1 ? `${p} [${rel.n}]` : p), ...back.map(x => `Background: ${x.text.replace(/\n/g, ' ').slice(0, 700).replace(/[^.]*$/, '')} [${x.n}]`)], facts: [], mains: null, mcq: null }, S);
};

// No AI and no release: the day's headline on a topic, linked, with one idea behind it as Wikipedia explains it (CC BY-SA, shortened).
const conceptFor = (s, date, used = new Set()) => { const l = CONCEPTS[s.topic] || [], low = `${s.title} ${s.about || ''}`.toLowerCase(), n = Math.floor(Date.parse(date) / 864e5), turn = l.map((_, i) => l[(n + i) % l.length]).filter(t => !used.has(t)); return turn.find(t => low.includes(t.replace(/ \(.*|,? \d{4}.*/, '').toLowerCase())) || turn[0] || null };
const lead = t => { const out = []; let n = 0; for (const p of t.replace(/\([^()]*(?:\([^()]*\)[^()]*)*\)/g, m => /[ːˈəɪʊ;]|lit\.|pronounced|IAST|listen|Hindi:/.test(m) ? '' : m).replace(/ +([,.])/g, '$1').replace(/ {2,}/g, ' ').split('\n').map(x => x.trim().replace(/(^|(?<=\.) )[^.]*:$/, '')).filter(x => x.length > 40 && /^[\p{Lu}\d“"‘']/u.test(x) && /[.”"’)]$/.test(x))) { const cut = p.length + n > 1900 ? p.slice(0, Math.max(0, 1900 - n)).replace(/(?<=[a-z\d)”"]{2}\.) (?!.*[a-z\d)”"]{2}\. ).*$|^(?!.*[a-z\d)”"]{2}\. ).*$/s, '') : p; if (cut.length > 40) out.push(cut); n += p.length; if (n > 1900) break } return out };
async function backgrounds(titles) {
  const got = {}; for (const t of titles) for (let k = 0; k < 4; k++) try {
    const r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', redirects: 1, prop: 'extracts', exintro: 1, explaintext: 1, titles: t }), { headers: UA, signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const p = Object.values((await r.json()).query?.pages || {})[0]; if (p?.extract) got[t] = { title: p.title, text: p.extract }; break;
  } catch (e) { if (k === 3) console.log(`  Wikipedia: ${t} not read (${e.message})`); else await new Promise(r => setTimeout(r, 4000 * (k + 1))) }
  return got;
}
function explained(s, page) {
  const body = lead(page.text); if (W.words(body) < 60) return null; const url = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(page.title.replace(/ /g, '_')).replace(/%2C/g, ','), S = [{ n: 1, kind: 'Report', title: s.title, url: s.url, note: s.source, text: s.title }, { n: 2, kind: 'Wikipedia', title: page.title, url, note: 'Wikipedia, CC BY-SA', text: page.text }];
  const a = finish(s, { head: page.title.replace(/ \((?:India|finance|balance of payments)\)$/, ''), deck: `${`${s.title} ${s.about || ''}`.toLowerCase().includes(page.title.replace(/ \(.*/, '').toLowerCase()) ? '' : "Today's idea from this topic. "}In the papers: ${s.title.replace(/[.\s]+$/, '')}. [1]`, body: body.map(p => `${p} [2]`), facts: [], mains: null, mcq: null }, S); a.official = 'The background is the opening of the Wikipedia page, shortened. The news itself is at the link.'; return a;
}

const calm = t => t.replace(/[^A-Z]/g, '').length > t.replace(/[^A-Za-z]/g, '').length * .7 ? t.toLowerCase().replace(/(?<![a-z'’])[a-z](?=[a-z]{2})/g, x => x.toUpperCase()).replace(/ (The|And|For|Per|From|With)(?= )/g, x => x.toLowerCase()) : t; // some releases shout
const brief = l => { const by = {}, on = {}; return l.filter(x => !DULL.test(x.t) && (by[x.s] = (by[x.s] || 0) + 1) <= (x.s === 'LiveLaw' ? 2 : 6) && (on[x.k] = (on[x.k] || 0) + 1) <= 4).slice(0, 14).map(x => ({ ...x, t: calm(x.t) })) };

/* ---------- the day's paper ---------- */
async function make(date, most = 8) { // most: how many stories the AI may write. A test run writes two, to save the free quota.
  const stories = await load(), d = digest(stories, Date.now()), firstPib = d.strong.find(s => s.source === 'PIB'), pib = !firstPib || (await releaseText(firstPib)).length > 300, picked = choose(d.strong, most, pib), key = process.env.GEMINI_API_KEY?.trim(); console.log(`Edition for ${date}: ${d.strong.length} syllabus stories, ${picked.length} chosen. ${key ? 'GEMINI_API_KEY is set, so full articles will be written.' : 'GEMINI_API_KEY is not set, so this will be the simple paper.'}`);
  let ask = key ? W.gemini(key) : null, plans = [], check = { all: 0, cut: 0 }; const out = [], again = [];
  const written = async (s, S) => { const a = await W.write(s, S, ask); if (!a) return null; check.all += a.check.all; check.cut += a.check.cut; const f = finish(s, a, S); if (!a.check.judged) f.official = 'The second check by the AI could not run on this article, so open its sources before you rely on it.'; return f };
  if (ask) try { const r = await ask(W.planPrompt(picked)); plans = Array.isArray(r) ? r : [] } catch (e) { console.log(e.message); if (e.key || e.dead) ask = null }
  for (const [i, s] of (ask ? picked : [...picked.filter(s => s.source === 'PIB'), ...d.strong.filter(s => s.source === 'PIB' && !DULL.test(s.title) && !picked.some(p => p.url === s.url))].slice(0, 6)).entries()) {
    const p = plans[i] || {}, { S, body, missing } = await passagesFor(s, d.strong, { wiki: Array.isArray(p.wiki) ? p.wiki.map(String).slice(0, 2) : [], papers: String(p.papers || ''), articles: Array.isArray(p.articles) ? p.articles : [], figures: Array.isArray(p.figures) ? p.figures : [] }); let a = null;
    if (ask) try { a = await written(s, S) } catch (e) { console.log('  ' + e.message); if (e.key || e.dead) ask = null; else again.push([s, S]) }
    if (!a && (a = asIssued(s, body, S))) a.official = 'Released by the Press Information Bureau, Government of India, and reproduced as issued.'; console.log(`  ${a ? 'in ' : 'out'} ${s.title.slice(0, 80)} (${S.length} passages${missing.length ? `, no ${missing.join(' or ')}` : ''})`); if (a) out.push(a);
  }
  for (const [s, S] of again) if (ask && !out.some(a => a.src.some(x => x.url === s.url))) try { const a = await written(s, S); console.log(`  ${a ? 'in ' : 'out'} second try: ${s.title.slice(0, 70)}`); if (a) out.push(a) } catch (e) { console.log('  ' + e.message); if (e.key || e.dead) ask = null }
  if (out.length < 4) { // no key, or the AI and the releases were both out of reach
    const by = 8 - out.length, seen = new Set(out.map(a => a.topic)), names = new Set(), l = []; for (const s of choose(d.strong, 30)) { if (l.length >= by || seen.has(s.topic)) continue; const t = conceptFor(s, date, names); if (t) { seen.add(s.topic); names.add(t); l.push([s, t]) } }
    const got = await backgrounds(l.map(x => x[1])); for (const [s, t] of l) { const a = got[t] && explained(s, got[t]); if (a) { out.push(a); console.log(`  in  ${s.topic}: ${a.head}`) } }
  }
  const used = new Set(out.flatMap(a => a.src.map(x => x.url))), also = brief(d.strong.filter(s => !used.has(s.url)).map(s => ({ t: s.title, u: s.url, s: s.source.split(',')[0], k: s.topic })));
  let figures = []; try { const f = await Library.figures(), n = Math.floor(Date.parse(date) / 864e5); figures = Array.from({ length: Math.min(8, f.length) }, (_, k) => f[(n * 8 + k) % f.length]).map(x => ({ name: x.name, show: Library.show(x), year: x.year, url: x.url })) } catch { console.log('  no World Bank figures today') }
  return { date, by: check.all ? 'Google\'s Gemini' : 'sources', stories: out, also, figures, check: check.all ? check : null };
}
function typeset(e, dir) { // LaTeX to PDF. Shell escape stays off.
  fs.mkdirSync(dir, { recursive: true }); const f = path.join(dir, e.date + '.tex'); fs.writeFileSync(f, tex(e, 'fonts')); fs.cpSync(path.join(__dirname, 'fonts'), path.join(dir, 'fonts'), { recursive: true });
  try { for (let i = 0; i < 3; i++) execFileSync('xelatex', ['-no-shell-escape', '-interaction=nonstopmode', '-halt-on-error', e.date + '.tex'], { cwd: dir, stdio: 'pipe', timeout: 180000 }) } catch (x) { const log = fs.existsSync(path.join(dir, e.date + '.log')) ? fs.readFileSync(path.join(dir, e.date + '.log'), 'utf8') : ''; throw new Error('LaTeX stopped: ' + (log.match(/^!.*[\s\S]{0,300}/m)?.[0] || x.message)) }
  const log = fs.readFileSync(path.join(dir, e.date + '.log'), 'utf8'); return { pdf: path.join(dir, e.date + '.pdf'), pages: +(log.match(/\((\d+) pages?/)?.[1] || 0) };
}
function save(e) {
  const old = index().filter(x => x.d !== e.date), was = index().find(x => x.d === e.date); e.no = was?.no || Math.max(0, ...old.map(x => x.no)) + 1; const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'edition-')), t = typeset(e, tmp), P = x => path.join(root, file(e.date, x));
  fs.mkdirSync(path.dirname(P('pdf')), { recursive: true }); fs.copyFileSync(t.pdf, P('pdf')); fs.writeFileSync(P('tex'), tex(e, '../../bot/fonts')); fs.writeFileSync(P('json'), JSON.stringify(e, null, 1) + '\n');
  const all = [{ d: e.date, no: e.no, by: e.by, pages: t.pages, kb: Math.round(fs.statSync(t.pdf).size / 1024), q: e.stories.filter(s => s.mcq).length, heads: e.stories.map(s => s.head) }, ...old].sort((a, b) => a.d < b.d ? 1 : -1);
  fs.writeFileSync(path.join(root, 'editions/index.json'), '[\n' + all.map(x => JSON.stringify(x)).join(',\n') + '\n]\n'); console.log(`Filed ${file(e.date, 'pdf')}: ${t.pages} pages, ${all[0].kb} KB, ${e.stories.length} articles`);
}
async function send(date) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim(), chat = process.env.TELEGRAM_CHAT_ID?.trim(), f = path.join(root, file(date, 'pdf')); if (!token || !chat) return console.log('Telegram is not set up, so the PDF was not sent.'); if (!fs.existsSync(f)) return console.log('No edition to send.');
  const e = index().find(x => x.d === date), cap = [`<b>AIR 1 Daily, ${T.esc(date)}</b>`, ...e.heads.map(x => '• ' + T.esc(x)), '', e.q ? 'Read it, close it, then take the test at the end.' : 'Read it, close it, then say each topic back in your own words.'].join('\n').slice(0, 1000);
  for (const id of chat.split(/[\s,]+/).filter(Boolean)) await T.sendFile(token, id, fs.readFileSync(f), `AIR 1 Daily ${date}.pdf`, cap); console.log('PDF sent.');
}
const dueNow = (now, exists) => !exists && hourIst(now) >= 5; // the workflow wakes several times a night; the first time after 5 am in India does the work
async function main() {
  const a = process.argv.slice(2), now = Date.now(), date = ist(now), exists = fs.existsSync(path.join(root, file(date, 'pdf')));
  let sent = false; try { sent = JSON.parse(fs.readFileSync(path.join(root, 'news/today.json'), 'utf8')).date === date } catch { }
  if (a.includes('--due')) return console.log(`news=${dueNow(now, sent)}\npaper=${dueNow(now, exists)}`); if (a.includes('--send')) return send(date);
  if (a[0] === '--set') return save(JSON.parse(fs.readFileSync(a[1], 'utf8')));
  if (a.includes('--test')) { const e = { ...await make(date, 2), no: 0 }; if (!e.stories.length) return console.log('No article could be made.'); const t = typeset(e, '/tmp/edition'); fs.writeFileSync('/tmp/edition/edition.json', JSON.stringify(e, null, 1)); return console.log(`Test edition: ${t.pages} pages, ${e.stories.length} articles, by ${e.by}`) }
  if (exists) return console.log('Today\'s edition is already filed.'); const e = await make(date); if (!e.stories.length) return console.log('No article could be made today, so nothing was filed.'); save(e);
}
module.exports = { labels, choose, conceptFor, lead, explained, brief, finish, asIssued, pastFor, dueNow, DULL };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1) });
