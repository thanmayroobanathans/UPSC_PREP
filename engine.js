/* AIR 1 Commander's reasoning, kept apart from the screens so that it can be tested.
   It reads your record and decides what to do next, when things come back, and what the record proves.
   No AI is used here and nothing here is a forecast of a rank. Every output says what it is based on. */
const Engine = (() => {
  const num = s => Date.parse(s + 'T00:00:00Z') / 864e5, gap = (a, b) => num(b) - num(a), plus = (s, n) => new Date((num(s) + n) * 864e5).toISOString().slice(0, 10);
  const avg = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : null, sum = l => l.reduce((a, b) => a + b, 0), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), pc = x => Math.round(x * 100) + '%';

  /* ---------- memory: when a card or topic comes back ----------
     Rating 0 forgot, 1 hard, 2 good, 3 easy. The next gap grows from the time you really went without seeing it. */
  const OLD = [1, 3, 7, 21, 60, 120], RATE = ['Forgot', 'Hard', 'Good', 'Easy'];
  function review(v, r, today, examDay) {
    const seen = v.last || null, g0 = v.g ?? (v.iv != null && seen === null && v.iv > 0 ? OLD[Math.min(v.iv, 5)] : 0), waited = seen ? Math.max(gap(seen, today), g0) : g0, e0 = v.e ?? 2.3; let g, e = e0;
    if (r === 0) { g = 1; e = e0 - .2 } else if (!g0) g = [1, 1, 3, 6][r]; else if (r === 1) { g = Math.round(waited * 1.2); e = e0 - .05 } else g = Math.round(waited * e0 * (r === 3 ? 1.3 : 1)); if (r === 3) e = e0 + .05;
    if (r) g = Math.max(g, 1); const left = examDay ? gap(today, examDay) : 999; if (left > 2 && left < 240) g = Math.min(g, Math.max(1, Math.floor(left / 2))); // at least one more look before the exam
    g = clamp(g, 1, 180); return { ...v, g, e: +clamp(e, 1.3, 2.8).toFixed(2), last: today, due: plus(today, g), run: r ? (v.run || 0) + 1 : 0, lapse: (v.lapse || 0) + (r ? 0 : 1), iv: r ? Math.min((v.iv || 0) + 1, 5) : 0, far: r ? Math.max(v.far || 0, waited) : v.far || 0 };
  }
  const leech = v => (v.lapse || 0) >= 4; // forgotten four times: the card needs rewriting, not another look

  /* ---------- why a question was lost ----------
     A suggestion with its reason. You confirm or change it. */
  function cause({ me, sure, sec, studied, before, dur }) {
    if (me === '.') return ['blank', 'you left it blank'];
    if (sure === '3') return ['guess', 'you marked it a blind guess'];
    if (sec != null && sec >= (dur || 160)) return ['time', `you spent ${Math.round(sec / 60 * 10) / 10} minutes on it`];
    if (sure === '1') return ['mix', 'you were down to two options'];
    if (sure === '2') return ['elim', 'you ruled one out and picked among three'];
    if (sec != null && sec <= 14 && sure === '0') return ['read', `you were sure and answered in ${Math.round(sec)} seconds`];
    if (before) return ['forgot', 'you had got this topic right before'];
    if (!studied) return ['gap', 'you have not studied this topic yet'];
    if (sure === '0') return ['concept', 'you were sure, so the idea itself needs fixing'];
    return ['', ''];
  }

  /* ---------- the ladder: activity is not achievement ---------- */
  const RUNGS = [['read', 'Covered', 'You read it. That is activity.'], ['recall', 'Recalled', 'You wrote it out without the book.'], ['apply', 'Applied', 'You got enough new questions right, or a marked answer reached half marks.'], ['keep', 'Retained', 'You still had it three weeks or more later.']];
  // x: {read: date|null, recall: date|null, tries: [{ok, d}], answers: [{pct, d}], far: longest gap in days after which it was remembered}
  function ladder(x, gs) {
    const t = x.tries || [], a = x.answers || [], first = [x.read, x.recall, ...t.map(y => y.d), ...a.map(y => y.d)].filter(Boolean).sort()[0], recent = t.slice(-10), right = recent.filter(y => y.ok).length;
    const apply = gs ? a.some(y => y.pct >= .5) : recent.length >= 5 && right / recent.length >= .6, late = first ? t.filter(y => gap(first, y.d) >= 21) : [], lateA = first ? a.filter(y => gap(first, y.d) >= 21 && y.pct >= .5) : [];
    const keep = apply && (gs ? lateA.length > 0 || (x.far || 0) >= 21 : (late.length >= 2 && late.filter(y => y.ok).length / late.length >= .6) || (x.far || 0) >= 21);
    return { read: !!(x.read || x.recall || t.length || a.length), recall: !!x.recall, apply, keep };
  }

  /* ---------- your own starting point ---------- */
  const LEVELS = ['New to it', 'School level', 'Read once', 'Revised']; const BASE = [.25, .33, .42, .5];
  const priorOf = lv => BASE[clamp(+lv || 0, 0, 3)];

  /* ---------- how a week should be split, by phase ---------- */
  const STREAM = { learn: 'Learning and Prelims drills', mains: 'Mains answers', csat: 'CSAT', paper: 'Newspaper', opt: 'Optional', essay: 'Essay', eth: 'Ethics cases', talk: 'Interview' };
  const SPLIT = [{ learn: 55, mains: 14, csat: 9, paper: 12, opt: 10, essay: 0, eth: 0, talk: 0 }, { learn: 44, mains: 18, csat: 7, paper: 10, opt: 16, essay: 3, eth: 2, talk: 0 }, { learn: 28, mains: 28, csat: 6, paper: 9, opt: 19, essay: 5, eth: 5, talk: 0 }, { learn: 68, mains: 0, csat: 18, paper: 14, opt: 0, essay: 0, eth: 0, talk: 0 }, { learn: 0, mains: 42, csat: 0, paper: 8, opt: 30, essay: 10, eth: 10, talk: 0 }, { learn: 10, mains: 0, csat: 0, paper: 35, opt: 5, essay: 0, eth: 5, talk: 45 }];
  const split = (phase, w) => { const s = { ...SPLIT[clamp(phase, 0, 5)] }; for (const k in s) if (w?.[k] != null) s[k] = Math.max(0, s[k] * w[k]); const t = sum(Object.values(s)) || 1; for (const k in s) s[k] = s[k] / t; return s };

  /* ---------- today's session ----------
     s = { mins, phase, weights, done: minutes per stream in the last 14 days, mist, mistAgain, rev, revOver, away: days since the last session, topics: [{t, name, p, n, drills, y}], mains: {id, name, paper, n}, csat: {n, acc, risk}, news: {fresh, unread}, opt: {on, id, name}, essay, eth, talk, untagged } */
  const COST = { learn: 34, mains: 16, csat: 20, paper: 15, opt: 28, essay: 30, eth: 22, talk: 20 };
  function plan(s) {
    const out = [], M = Math.max(15, s.mins || 90), add = (k, v, t, why, min, proof) => out.push({ k, v, t, why, min, proof }), used = () => sum(out.map(x => x.min)), back = s.away >= 3;
    const few = M < 60, mn = Math.min(s.mist, few ? 8 : 15, Math.floor(M * .28 / 1.3)), rn = Math.min(s.rev, back ? 25 : 40, Math.floor(M * .22 / .6));
    if (mn > 0) add('mist', '', `Retest ${mn} old mistake${mn > 1 ? 's' : ''}`, s.mistAgain ? `${s.mistAgain} of them you have missed twice or more` : `${s.mist} due, and a mistake you fix is marks you already nearly had`, Math.ceil(mn * 1.3), 'right or wrong on each');
    if (rn > 0) add('revise', '', `Recall ${rn} card${rn > 1 ? 's and topics' : ' or topic'}`, s.revOver > 10 ? `${s.revOver} are overdue, so this comes before anything new` : 'due today, just before you would forget', Math.ceil(rn * .6), 'what you remembered');
    const w = split(s.phase, s.weights); if (!s.opt?.on) w.opt = 0; if (!s.mains) w.mains = 0; if (!s.topics?.length) w.learn = 0; if (!s.news?.unread) w.paper = 0; if (s.csat?.risk) w.csat = Math.max(w.csat, .15) * 1.6; if (s.revOver > 40) w.learn *= .4;
    const tot = sum(Object.values(s.done || {})) + 1, need = k => w[k] - (s.done?.[k] || 0) / tot, given = {}, order = () => Object.keys(w).filter(k => w[k] > 0).sort((a, b) => need(b) - (given[b] || 0) * .6 - need(a) + (given[a] || 0) * .6); let ti = 0, guard = 0;
    while (guard++ < 12) {
      const left = M * 1.06 - used(), k = order().find(x => COST[x] <= left && !(x !== 'learn' && given[x]) && !(x === 'learn' && ti >= Math.min(s.topics.length, 3))); if (!k) break; given[k] = (given[k] || 0) + 1;
      if (k === 'learn') {
        const x = s.topics[ti++], weak = x.n >= 10 && x.p < .4, room = left >= COST.learn + 10;
        add('topic', x.t, `${weak ? 'Relearn' : 'Learn'}: ${x.name}`, weak ? `${pc(x.p)} right after ${x.n} answers, so go back to the idea before more questions` : x.n ? `${pc(x.p)} so far, and UPSC asks ${x.y.toFixed(1)} a year` : `not tried yet, and UPSC asks ${x.y.toFixed(1)} a year`, room ? 24 : 18, 'what you can write without the book');
        add('drill', x.t, `Ten real questions: ${x.name}`, 'the test of whether the reading worked', 12, 'your score'); add('why', x.t, 'Say why you missed each one', 'the reason decides what to practise next', 4, 'a cause on every miss');
      } else if (k === 'mains') add('write', s.mains.id, `Write: ${s.mains.name}`, s.mains.n ? `${s.mains.paper} has your fewest answers: ${s.mains.n}` : `you have not written for ${s.mains.paper} yet`, COST.mains, 'a marked answer');
      else if (k === 'csat') add('csat', '', 'CSAT: ten questions against the clock', s.csat.risk ? 'you called CSAT weak, or your record says so, and failing it ends the attempt' : s.csat.n ? `${pc(s.csat.acc)} right so far` : 'no CSAT record yet', COST.csat, 'accuracy and seconds a question');
      else if (k === 'paper') add(s.news.fresh ? 'paper' : 'news', '', s.news.fresh ? 'Read AIR 1 Daily and take its test' : 'Log two items from the newspaper', s.news.unread > 1 ? `${s.news.unread} issues unread; read the newest, skim the rest` : 'today\'s issue', COST.paper, 'the test on the issue');
      else if (k === 'opt') add('optional', s.opt.id || '', `Optional: ${s.opt.name}`, 'the optional gave AIR 1 the most marks in ten years', COST.opt, 'recall, then a marked answer');
      else if (k === 'essay') add('essay', '', 'Essay: plan one topic', 'planning decides most of the essay mark', COST.essay, 'a thesis and an outline'); else if (k === 'eth') add('ethics', '', 'Ethics: one case study', 'cases are nearly half of GS 4', COST.eth, 'a decision you can defend'); else add('interview', '', 'Face a short mock board', 'speaking clearly takes months', COST.talk, 'eight scores and one habit to fix');
    }
    if (!out.length) add('mains' in w && s.mains ? 'write' : 'topic', s.mains?.id || s.topics?.[0]?.t || '', s.mains ? `Write: ${s.mains.name}` : 'Learn one topic', 'a short session still counts', Math.min(M, 16), 'a marked answer');
    return out;
  }
  const mission = (steps, s) => { const l = steps.find(x => x.k === 'topic'), a = steps.find(x => x.k === 'write'); return l ? `By the end you can explain ${l.t.replace(/^\w+: /, '')} from memory and answer UPSC's questions on it${a ? ', and you have one marked answer' : ''}.` : steps.length ? 'Clear what is due and leave with proof of it.' : '' };
  // The state of things in one or two plain sentences.
  function brief(s) {
    if (!s.setup) return 'Set up your profile first. It takes about four minutes, and every plan after that is built on it.';
    if (!s.full) return 'Sit one real Prelims paper, even if you know little. Until then I am guessing where your marks are.';
    if (s.away >= 3) return `You were away for ${s.away} days. I have capped what is overdue so you can restart today without a pile to clear.`;
    if (s.revOver > 40) return `${s.revOver} reviews are overdue. New topics wait until that falls, because you are losing what you already learnt.`;
    if (s.csat?.risk && s.csat.n >= 20 && s.csat.acc < .5) return `CSAT is the danger: ${pc(s.csat.acc)} right. Below 33% in it, no other mark counts.`;
    if (s.accNow != null && s.accWas != null && s.accNow < s.accWas - .08) return `Your accuracy fell from ${pc(s.accWas)} to ${pc(s.accNow)} this week. Today goes to fixing misses, not new reading.`;
    if (s.mainsN === 0 && s.phase >= 1) return 'You have not written one Mains answer yet. That changes today.';
    return s.accNow != null ? `You got ${pc(s.accNow)} right this week${s.accWas != null ? `, against ${pc(s.accWas)} last week` : ''}. Keep to the order below.` : 'Work through this in order. Each step ends with proof.';
  }

  /* ---------- readiness: measured, estimated, unknown ---------- */
  const STATE = { unknown: 'Not enough evidence', short: 'Below the line', near: 'Close to the line', on: 'On or above the line' }, stateOf = (v, line) => v == null ? 'unknown' : v >= line ? 'on' : v >= line * .85 ? 'near' : 'short';
  // Expected net marks if every question were attempted, from topic levels, with the spread that chance alone gives.
  function prelimsEstimate(asked, lv, prior) { let m = 0, v = 0; for (const [t, y] of Object.entries(asked)) { const p = lv[t]?.p ?? prior(t); m += y * (2 * p - (1 - p) * 2 / 3); v += y * (8 / 3) ** 2 * p * (1 - p) } return { mean: m, spread: 1.64 * Math.sqrt(v) } }
  function readiness(s) {
    const R = [], P = s.pre, est = P.n >= 100 ? P.est : null, last = P.full[0];
    R.push({ k: 'pre', name: 'Prelims GS', unit: 'of 200', max: 200, line: s.cut.pre, lineName: `General cut-off, 2025: ${s.cut.pre}`, v: last ? last.score : null, state: stateOf(last ? last.score : null, s.cut.pre), measured: last ? P.full.slice(0, 3).map(x => `${x.score.toFixed(1)} on the real ${x.y} paper, ${x.d}`) : [], estimated: est ? `About ${Math.round(est.mean)} if you attempted everything today, give or take ${Math.round(est.spread)}. This comes from ${P.n} answers by topic.` : '', unknown: [last ? '' : 'You have not sat a full real paper.', P.untried ? `${P.untried} of ${P.topics} topics have no answer from you.` : '', 'Each year\'s paper is different, and the cut-off moves.'].filter(Boolean) });
    const c = s.csat, rate = c.sec ? Math.min(80, 7200 / c.sec) : null, cv = c.n >= 40 && rate ? rate * (2.5 * c.acc - (1 - c.acc) * 2.5 / 3) : null, cr = c.real[0]?.score ?? null, cx = cr ?? cv;
    R.push({ k: 'csat', name: 'CSAT', unit: 'of 200', max: 200, line: 66.67, lineName: 'Pass mark: 66.67', v: cx, state: stateOf(cx, 66.67), measured: [...c.real.slice(0, 2).map(x => `${x.score.toFixed(1)} on a real paper you marked yourself, ${x.d}`), c.n ? `${pc(c.acc)} right in ${c.n} practice questions${c.sec ? `, ${Math.round(c.sec)} seconds each` : ''}` : ''].filter(Boolean), estimated: cr == null && cv != null ? `About ${Math.round(clamp(cv, 0, 200))} at this speed and accuracy, if the real paper were like the practice.` : '', unknown: [cr == null ? 'Practice sets are easier to read than UPSC\'s passages. Sit a real CSAT paper to know.' : '', c.n < 40 ? `${40 - c.n} more timed answers needed for an estimate.` : ''].filter(Boolean) });
    for (const [k, name, need] of [['gs1', 'GS 1', 5], ['gs2', 'GS 2', 5], ['gs3', 'GS 3', 5], ['gs4', 'GS 4 Ethics', 5], ['essay', 'Essay', 2], ['opt', 'Optional', 5]]) {
      const x = s.mains[k] || { l: [] }, l = x.l.slice(0, 8), m = l.length >= need ? avg(l) * 100 : null, line = s.air[k];
      R.push({ k, name, unit: '% of marks', max: 100, line, lineName: `AIR 1 average, ten years: ${line}%`, v: m, state: stateOf(m, line), measured: l.length ? [`${Math.round(avg(l) * 100)}% average over your last ${l.length} marked answer${l.length > 1 ? 's' : ''}`, ...(x.mock ? [`${x.mock}% average in mock papers you logged`] : [])] : x.mock ? [`${x.mock}% average in mock papers you logged`] : [], estimated: l.length ? 'These are practice marks from AI, not UPSC marks. They show direction better than level.' : '', unknown: [l.length < need ? `${need - l.length} more marked answer${need - l.length > 1 ? 's' : ''} needed before this means anything.` : '', 'A full three-hour paper by hand is a different test.'].filter(Boolean) });
    }
    const t = s.talk, tv = t.l.length >= 2 ? avg(t.l.slice(0, 5)) * 20 : null; R.push({ k: 'talk', name: 'Interview', unit: '% of the rubric', max: 100, line: 70, lineName: 'Working aim: 70%', v: tv, state: stateOf(tv, 70), measured: t.l.length ? [`${Math.round(avg(t.l.slice(0, 5)) * 20)}% over your last ${Math.min(5, t.l.length)} mock board${t.l.length > 1 ? 's' : ''}`] : [], estimated: '', unknown: [t.l.length < 2 ? 'Face at least two mock boards.' : '', 'Typing to an AI board cannot test voice, bearing or nerves.'].filter(Boolean) });
    return R;
  }

  /* ---------- the weekly review: find the real problem before changing the plan ---------- */
  const monday = d => plus(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7));
  /* w = { planned, min, prod, sessions, finished, acc, accWas, n, ret, retN, ans, ansWas, ansN, topics, mastered, newMist, closed, open, causes: {k: n}, backlog, revOver, strongest, weakest, phase, daily } */
  function diagnose(w) {
    const kept = w.planned ? w.min / w.planned : null, prod = w.min ? w.prod / w.min : null, top = Object.entries(w.causes || {}).filter(([k]) => k).sort((a, b) => b[1] - a[1])[0], tn = sum(Object.values(w.causes || {}));
    if (!w.min && !w.n) return { k: 'none', t: 'Nothing was recorded', why: 'There were no study minutes and no answers this week.', fix: 'Next week asks for one short session a day. Get the habit back first.', w: {}, min: .5 };
    if (kept != null && kept < .6) return { k: 'hours', t: 'The plan was too big for the week you had', why: `You studied ${Math.round(w.min / 60 * 10) / 10} of ${Math.round(w.planned / 60 * 10) / 10} planned hours.`, fix: 'Next week is cut to what you really managed, plus a little. A plan you keep beats a bigger one you miss.', w: {}, min: clamp(kept + .1, .35, 1) };
    if (w.retN >= 10 && w.ret < .7) return { k: 'forget', t: 'You are forgetting faster than you are learning', why: `You remembered ${pc(w.ret)} of ${w.retN} reviews. The aim is 80% or more.`, fix: 'Fewer new topics next week. Reviews and recall come first each day.', w: { learn: .7 }, min: 1 };
    if (prod != null && w.min > 120 && prod < .45) return { k: 'passive', t: 'Too much reading, too little proof', why: `Only ${pc(prod)} of your study time ended in an answer, a recall or a test.`, fix: 'Every reading block next week ends with a recall and ten questions. The hours stay the same.', w: { learn: 1, mains: 1.3 }, min: 1 };
    if (top && tn >= 8 && ['read', 'guess', 'time', 'elim'].includes(top[0]) && top[1] / tn >= .35) return { k: 'exam', t: 'You know more than you score', why: `${top[1]} of ${tn} misses came from how you took the test, mostly ${{ read: 'careless reading', guess: 'guesses that failed', time: 'running out of time', elim: 'poor elimination' }[top[0]]}.`, fix: 'More timed sets and fewer new topics. Tag how sure you are on every question.', w: { learn: .9, csat: 1.2 }, min: 1 };
    if (w.n >= 20 && w.accWas != null && w.acc < w.accWas - .06) return { k: 'drop', t: 'Accuracy fell', why: `${pc(w.acc)} right, down from ${pc(w.accWas)}.`, fix: `Go back over ${w.weakest || 'the weakest topics'} before adding anything new.`, w: { learn: 1 }, min: 1, again: true };
    if (w.phase >= 1 && w.phase !== 3 && w.ansN === 0) return { k: 'write', t: 'You did not write', why: 'No Mains answer was marked this week.', fix: 'Answer writing moves to the front of three sessions next week.', w: { mains: 1.7 }, min: 1 };
    return { k: 'fine', t: 'The week worked', why: `${w.n ? `${pc(w.acc)} right over ${w.n} questions` : 'You kept to the plan'}${w.ansN ? `, and ${w.ansN} answer${w.ansN > 1 ? 's' : ''} marked` : ''}.`, fix: 'Keep the same shape and move to the next topics.', w: {}, min: 1.05 };
  }
  const targets = (daily, s) => { const week = daily * 6 / 60, w = split(s.phase, s.w); return { hours: Math.round(week * 10) / 10, questions: Math.max(10, Math.round(daily * 6 * w.learn / 34 * 10 / 5) * 5), answers: w.mains ? Math.max(1, Math.round(daily * 6 * w.mains / 16)) : 0, topics: Math.max(1, Math.round(daily * 6 * w.learn / 34)), csat: Math.round(daily * 6 * w.csat / 20) * 10 } };
  // Topics still to apply, against the weeks left before the Prelims-only phase. Says plainly when the hours do not add up.
  const pace = (left, weeks, daily, share) => { const can = daily * 6 * share / 60; return { need: weeks > 0 ? left / weeks : left, can, ok: weeks > 0 && left / weeks <= can, hours: weeks > 0 ? Math.ceil(left / weeks * 60 / share / 60) : null } };
  return { gap, plus, avg, pc, review, leech, RATE, cause, RUNGS, ladder, LEVELS, priorOf, STREAM, split, COST, plan, mission, brief, STATE, stateOf, prelimsEstimate, readiness, monday, diagnose, targets, pace };
})();
if (typeof module !== 'undefined') module.exports = Engine;
