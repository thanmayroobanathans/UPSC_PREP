/* The sums behind the portal, kept apart from the screens so that they can be tested.
   Nothing here is a forecast. Every number comes from questions you answered and questions UPSC asked. */
const Mastery = (() => {
  const TIER = ['Sure', 'Two left', 'One ruled out', 'Blind guess'];
  const id = c => `pre-${'abcdefg'.indexOf(c[0])}-${parseInt(c[1], 36)}`;           // 'd8' -> 'pre-3-8'
  const code = (y, q) => PAPERS[y].t.slice(q * 2 - 2, q * 2), topic = (y, q) => id(code(y, q));
  const key = (y, q) => PAPERS[y].k[q - 1], dropped = (y, q) => key(y, q) === 'X';
  const page = (y, q) => { const s = PAPERS[y].p; let i = 0; while (i + 1 < s.length && s[i + 1] <= q) i++; return 3 + 2 * i }; // English pages are the odd ones, from page 3
  const YEARS = Object.keys(PAPERS).map(Number).sort((a, b) => b - a);

  /* Marking: 200 marks shared over the questions UPSC kept, one-third off for a wrong answer. a and c are strings of 100, '.' for blank. */
  function mark(y, a, c = '') {
    const kept = [...PAPERS[y].k].filter(x => x !== 'X').length, each = 200 / kept, o = { r: 0, w: 0, s: 0, each, rows: [], groups: {}, tiers: TIER.map(() => ({ r: 0, w: 0 })) };
    for (let q = 1; q <= 100; q++) {
      if (dropped(y, q)) continue;
      const me = a[q - 1] || '.', ok = me === key(y, q), v = me === '.' ? 's' : ok ? 'r' : 'w', g = o.groups[code(y, q)[0]] ||= { r: 0, w: 0, s: 0 }, t = c[q - 1];
      o[v]++; g[v]++; if (v !== 's' && t >= '0' && t <= '3') o.tiers[t][v]++; if (v !== 'r') o.rows.push({ q, me, key: key(y, q), v });
    }
    o.score = (o.r - o.w / 3) * each; o.taken = o.w * each / 3; return o;
  }

  /* Evidence: one entry for each answer, newest counting most. A right answer you were unsure of counts for less. */
  const TRUST = { 0: 1, 1: .75, 2: .5, 3: .25 };
  const age = (d, now) => Math.max(0, (new Date(now) - new Date(d)) / 864e5);
  function evidence(tries, quizzes = []) {
    const l = [];
    for (const x of tries) {
      if (x.k === 'full') {
        if (!x.done) continue; const n = [...x.a].filter(z => z !== '.').length;
        for (let q = 1; q <= 100; q++) { const me = x.a[q - 1]; if (dropped(x.y, q) || (me === '.' && n < 50)) continue; const ok = me === key(x.y, q); l.push({ t: topic(x.y, q), ok, w: ok ? TRUST[x.c?.[q - 1]] ?? 1 : 1, d: x.d }) }
      } else for (const s of x.l) { const [y, q, me, c] = s.split('-'); if (me === '.') continue; const ok = me === key(y, +q), k = x.k === 're' ? .5 : 1; l.push({ t: topic(y, +q), ok, w: k * (ok ? TRUST[c] ?? 1 : 1), d: x.d }) } // a retest has been seen before, so it counts half
    }
    for (const x of quizzes) for (const [t, [r, w]] of Object.entries(x.t || {})) { for (let i = 0; i < r; i++) l.push({ t, ok: true, w: .6, d: x.d }); for (let i = 0; i < w; i++) l.push({ t, ok: false, w: .6, d: x.d }) } // practice questions are softer proof than UPSC's own
    return l;
  }
  const HALF = 180, START = .35, HOLD = 3; // answers lose half their weight in 180 days; each topic starts at 35% with the weight of 3 answers
  function levels(ev, now, prior = () => START) {
    const m = {};
    for (const e of ev) { const k = e.w * .5 ** (age(e.d, now) / HALF), x = m[e.t] ||= { n: 0, r: 0, a: 0, b: 0 }; x.n++; x.r += e.ok; x.a += k * e.ok; x.b += k }
    for (const [t, x] of Object.entries(m)) x.p = (x.a + HOLD * prior(t)) / (x.b + HOLD);
    return m;
  }

  /* How often UPSC asked each topic in the papers held here. */
  const asked = (() => { const m = {}; for (const y of YEARS) for (let q = 1; q <= 100; q++) (m[topic(y, q)] ||= []).push([y, q]); return m })();
  const perYear = t => (asked[t]?.length || 0) / YEARS.length;
  /* Marks a year still open in a topic: questions a year, times 2 marks, times the share you get wrong. */
  const open = (t, lv, prior = () => START) => perYear(t) * 2 * (1 - (lv[t]?.p ?? prior(t)));
  const ranked = (lv, prior = () => START) => Object.keys(asked).map(t => ({ t, y: perYear(t), n: lv[t]?.n || 0, r: lv[t]?.r || 0, p: lv[t]?.p ?? null, open: open(t, lv, prior) })).sort((a, b) => b.open - a.open);

  /* What each kind of attempt has earned so far. Break-even is one right in four. */
  function tiers(tries) {
    const o = TIER.map(name => ({ name, r: 0, w: 0 }));
    const add = (c, ok) => { if (c >= '0' && c <= '3') o[c][ok ? 'r' : 'w']++ };
    for (const x of tries) { if (x.k === 'full' && x.done) for (let q = 1; q <= 100; q++) { const me = x.a[q - 1]; if (me !== '.' && !dropped(x.y, q)) add(x.c?.[q - 1], me === key(x.y, q)) } else if (x.k === 'drill') for (const s of x.l) { const [y, q, me, c] = s.split('-'); if (me !== '.') add(c, me === key(y, +q)) } }
    return o.map(x => ({ ...x, n: x.r + x.w, net: 2 * x.r - 2 / 3 * x.w }));
  }

  /* Wrong answers come back after 3, 10, 30 and 90 days. Three right in a row and the mistake is closed. */
  const GAP = [3, 10, 30, 90];
  const retest = (m, ok, today, plus) => { const n = ok ? (m.ok || 0) + 1 : 0; return { ...m, ok: n, tries: (m.tries || 0) + 1, last: today, shut: n >= 3, due: plus(today, GAP[Math.min(n, 3)]) } };

  /* Questions for a drill: this topic, papers you have finished or older ones first, unseen before seen. */
  function drill(t, n, { seen = new Set(), open = [] } = {}) {
    const l = (asked[t] || []).filter(([y, q]) => !dropped(y, q) && !open.includes(y));
    return l.sort((a, b) => seen.has(a.join('-')) - seen.has(b.join('-')) || b[0] - a[0]).slice(0, n);
  }
  return { TIER, YEARS, id, topic, key, dropped, page, mark, evidence, levels, asked, perYear, open, ranked, tiers, retest, drill, START };
})();
if (typeof module !== 'undefined') module.exports = Mastery;
