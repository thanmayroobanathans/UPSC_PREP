// Reads the feeds, keeps the last day, throws out noise, merges repeats, ranks by syllabus fit. Pure functions except load().
const { FEEDS, TAGS, NOISE, PARTY } = require('./feeds.js');
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };
const clean = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
// Page text with its paragraphs kept. Used on official releases.
const paras = s => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|li|tr|h\d|table)>|<br\s*\/?>/gi, '\n').split('\n').map(clean).filter(Boolean).join('\n');
const tag = (x, t) => clean((x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i')) || [])[1]);
// RBI puts the whole press release in its feed. It is kept in memory for the day's edition and never saved.
const fullOf = (x, source) => source === 'RBI' ? paras((x.match(/<description(?:\s[^>]*)?>([\s\S]*?)<\/description>/i) || [])[1]) : '';
const parse = (xml, source, weight) => [...String(xml).matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map(([, x]) => ({ title: tag(x, 'title'), url: tag(x, 'link').replace(/^http:/, 'https:'), about: tag(x, 'description').slice(0, 400), full: fullOf(x, source), at: Date.parse(tag(x, 'pubDate')) || null, source, weight })).filter(s => s.title && /^https:\/\/[^\s"<>]+$/.test(s.url));

const STOP = new Set('a an the of in on at to for and or as by with from is are was be has have had it its this that these how why what who when will can new says said after over into amid not more than about explained'.split(' '));
const toks = s => [...new Set(s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w)).map(w => w.replace(/(ies|es|s)$/, '')))];

function classify(s) {
  let best = null; const all = {};
  for (const t of TAGS) { let v = 0; for (const { k, re } of t.words) { if (re.test(s.title)) v += 3 * k; else if (re.test(s.about)) v += k } if (v) { all[t.paper] = (all[t.paper] || 0) + v; if (!best || v > best.v) best = { v, paper: t.paper, topic: t.topic } } }
  return best;
}
const isIndic = s => /[\u0900-\u0D7F]/.test(s);

function digest(stories, now, { hours = 26, max = 12, per = 5 } = {}) {
  const fresh = stories.filter(s => (s.at == null || (now - s.at < hours * 36e5 && s.at < now + 36e5)) && !isIndic(s.title) && !NOISE.test(s.title));
  const list = fresh.map(s => { const c = classify(s); return c && { ...s, paper: c.paper, topic: c.topic, score: Math.min(c.v, 14) + s.weight * 1.5 - (PARTY.test(s.title) ? 3 : 0), tk: toks(s.title) } }).filter(Boolean);
  // Rare words say more about whether two headlines are the same story, so weigh by inverse document frequency.
  const df = {}; list.forEach(s => s.tk.forEach(w => df[w] = (df[w] || 0) + 1)); const idf = w => Math.log(1 + list.length / df[w]), norm = s => Math.sqrt(s.tk.reduce((a, w) => a + idf(w) ** 2, 0)) || 1;
  const same = (a, b) => { const B = new Set(b.tk); return a.tk.filter(w => B.has(w)).reduce((x, w) => x + idf(w) ** 2, 0) / (norm(a) * norm(b)) };
  list.sort((a, b) => b.score - a.score || (b.at || 0) - (a.at || 0)); const kept = [];
  for (const s of list) { const m = kept.find(k => k.url === s.url || same(k, s) > .42); if (!m) kept.push({ ...s, also: [] }); else if (m.source.split(',')[0] !== s.source.split(',')[0] && !m.also.includes(s.source.split(',')[0])) { m.also.push(s.source.split(',')[0]); m.score += 3 } }
  kept.sort((a, b) => b.score - a.score); const n = {}, tn = {}, out = [];
  for (const s of kept) { if (out.length >= max) break; if (s.score < 4 || (n[s.paper] || 0) >= per || (tn[s.topic] || 0) >= 2) continue; n[s.paper] = (n[s.paper] || 0) + 1; tn[s.topic] = (tn[s.topic] || 0) + 1; out.push({ title: s.title, url: s.url, source: s.source, paper: s.paper, topic: s.topic, also: s.also }) }
  const strong = kept.filter(s => s.score >= 4), log = strong.map(s => ({ title: s.title, url: s.url, source: s.source.split(',')[0], paper: s.paper, topic: s.topic }));
  return { items: out, log, strong, read: stories.length, fresh: fresh.length };
}

async function load(log = console.log) {
  const r = await Promise.all(FEEDS.map(async ([name, url, w]) => {
    for (let k = 0; k < 2; k++) try { const x = await fetch(url, { signal: AbortSignal.timeout(25000), headers: { 'user-agent': 'air1-portal-rss/1.0', accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.8' } }); if (!x.ok) throw new Error('HTTP ' + x.status); const l = parse(await x.text(), name, w); log(`${name}: ${l.length} stories`); return l } catch (e) { if (k) log(`${name}: skipped (${e.message})`) }
    return [];
  })); return r.flat();
}
// The news log: one file a month, one short line a story, newest first. The portal searches it.
const addToLog = (old, log, date) => { const seen = new Set(old.map(x => x.u)); return [...log.filter(s => !seen.has(s.url)).map(s => ({ d: date, t: s.title, u: s.url, s: s.source, p: s.paper, k: s.topic })), ...old] };
module.exports = { parse, classify, digest, load, clean, paras, toks, addToLog };
