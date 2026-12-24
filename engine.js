/* Simulation engine. No DOM and no dependencies: the same file runs in the page, in a Web Worker and in Node. */
(root => {
  // General category, CSE 2020 to 2025: Prelims (of 200), Mains (of 1750), final (of 2025).
  const CUTS = [[2020, 92.51, 736, 944], [2021, 87.54, 745, 953], [2022, 88.22, 748, 960], [2023, 75.41, 741, 953], [2024, 87.98, 729, 947], [2025, 92.66, 739, 963]];
  const MAX = [250, 250, 250, 250, 250, 250, 250, 275];
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const sd = a => { const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)) };
  const width = a => 1.06 * sd(a) * a.length ** -0.2; // Silverman's rule, to smooth a short list of real years

  // sfc32: fast, passes PractRand, and a seed makes every run repeatable.
  function Rng(seed) {
    let a = seed | 0, b = Math.imul(seed ^ 0x9E3779B9, 0x85EBCA6B), c = Math.imul(seed + 0x6D2B79F5, 0xC2B2AE35), d = 1, spare = 0, has = false;
    const u = () => { const t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0; return (t >>> 0) / 4294967296 };
    const z = () => { if (has) { has = false; return spare } let x, y, s; do { x = 2 * u() - 1; y = 2 * u() - 1; s = x * x + y * y } while (s >= 1 || s === 0); const k = Math.sqrt(-2 * Math.log(s) / s); spare = y * k; has = true; return x * k };
    for (let i = 0; i < 20; i++) u();
    return { u, z };
  }

  /* Mean and spread of one paper from your own mocks. The spread leans on a prior until you have enough mocks of your own.
     With few mocks your true level is uncertain too, and that is added on top. Typed marks are taken as your true level. */
  function paper(scores, prior, typed) {
    const n = scores.length, m = typed ?? (n ? mean(scores) : null), k = 4;
    const v = (k * prior ** 2 + (n > 1 ? scores.reduce((s, x) => s + (x - mean(scores)) ** 2, 0) : 0)) / (k + Math.max(0, n - 1));
    return { m, sd: Math.sqrt(typed == null && n ? v + v / n : v) };
  }

  /* The rest of the field. Total marks are taken as normal among the people who write Mains. Two facts pin that curve down:
     how many people score above the General cut-off, and the average gap between that cut-off and first rank. The best mark
     in the field is then an extreme value, drawn directly by inverting the distribution of the largest of N normals. */
  const FIELD = { writers: 14161, above: 500, gaps: [139, 111, 110, 152, 134, 146, 96, 108] }; // gap = AIR 1 total - final cut-off, 2018 to 2025
  const upper = q => { // z with upper-tail probability q (Acklam's approximation, relative error under 1.2e-9)
    const A = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], B = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572], C = [-.007784894002430293, -.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], D = [.007784695709041462, .3224671290700398, 2.445134137142996, 3.754408661907416];
    const tail = p => { const x = Math.sqrt(-2 * Math.log(p)); return -(((((C[0] * x + C[1]) * x + C[2]) * x + C[3]) * x + C[4]) * x + C[5]) / ((((D[0] * x + D[1]) * x + D[2]) * x + D[3]) * x + 1) };
    if (q < .02425) return tail(q); if (q > .97575) return -tail(1 - q);
    const x = .5 - q, r = x * x; return (((((A[0] * r + A[1]) * r + A[2]) * r + A[3]) * r + A[4]) * r + A[5]) * x / (((((B[0] * r + B[1]) * r + B[2]) * r + B[3]) * r + B[4]) * r + 1);
  };
  const T = 65536, field = (() => {
    const zc = upper(FIELD.above / FIELD.writers), zm = new Float64Array(T); let e = 0;
    for (let i = 0; i < T; i++) { zm[i] = upper(-Math.expm1(Math.log((i + .5) / T) / FIELD.writers)); e += zm[i] / T }
    const S = mean(FIELD.gaps) / (e - zc); return { spread: S, zc, gap: zm.map(z => S * (z - zc)) };
  })();

  const LO = 600, STEP = 12, BINS = 60;
  /* One run is one whole Mains and interview: eight papers with a small shared good-day or bad-day factor, the cut-offs of a
     real year (smoothed), and the best mark in a simulated field of everyone else. */
  function rank(model, n, rng) {
    const { m, sd: s } = model, rho = model.rho ?? 0.05, a = Math.sqrt(rho), b = Math.sqrt(1 - rho), { u, z } = rng, gap = field.gap;
    const fx = model.fixed, wc = CUTS.map(c => fx ? fx.mains : c[2]), fc = CUTS.map(c => fx ? fx.final : c[3]), w1 = fx ? 0 : width(wc), w2 = fx ? 0 : width(fc), hist = new Float64Array(BINS);
    let sel = 0, first = 0, sum = 0, sq = 0;
    for (let k = 0; k < n; k++) {
      const g = z(); let w = 0;
      for (let i = 0; i < 7; i++) { const x = m[i] + s[i] * (a * g + b * z()); w += x < 0 ? 0 : x > 250 ? 250 : x }
      let p = m[7] + s[7] * z(); p = p < 0 ? 0 : p > 275 ? 275 : p;
      const t = w + p, y = u() * 6 | 0, cut = fc[y] + w2 * z(); sum += t; sq += t * t;
      const j = (t - LO) / STEP | 0; hist[j < 0 ? 0 : j >= BINS ? BINS - 1 : j]++;
      if (t >= cut && w >= wc[y] + w1 * z()) { sel++; if (t > cut + gap[u() * T | 0]) first++ }
    }
    return { n, sel, first, sum, sq, hist };
  }

  /* The same exam at a ladder of true levels, sharing one shape of marks across papers. */
  function ladder(model, n, rng) {
    const { levels, shape, sd } = model, tot = shape.reduce((a, b) => a + b, 0), each = Math.max(1, Math.round(n / levels.length)), r = levels.map(l => rank({ m: shape.map(x => x * l / tot), sd }, each, rng));
    return { n: each * levels.length, each, sel: r.map(x => x.sel), first: r.map(x => x.first) };
  }

  /* One run is one Prelims paper, question by question. Four groups by how sure you are; four strategies: stop after each group.
     Your accuracy is itself uncertain, and moves a little from day to day. */
  function prelims(model, n, rng) {
    const { tiers } = model, day = model.day ?? 0.04, { u, z } = rng, cuts = CUTS.map(c => c[1]), w = model.fixedCut == null ? width(cuts) / 2 : 0;
    const spread = tiers.map(t => t.obs == null ? 0 : Math.sqrt(t.p * (1 - t.p) / (t.obs + 30))), pass = new Float64Array(4), sum = new Float64Array(4), sq = new Float64Array(4);
    let asked = 0;
    for (let k = 0; k < n; k++) {
      const g = day ? day * z() : 0, cut = model.fixedCut ?? cuts[u() * 6 | 0] + w * z(); let sc = 0;
      for (let i = 0; i < 4; i++) {
        const t = tiers[i]; let p = t.p + g + (spread[i] ? spread[i] * z() : 0), r = 0; if (p < 0) p = 0;
        for (let q = 0; q < t.n; q++) if (u() < p) r++;
        asked += t.n; sc += 2 * r - (t.n - r) * 2 / 3; sum[i] += sc; sq[i] += sc * sc; if (sc >= cut) pass[i]++;
      }
    }
    return { n, asked, pass, sum, sq };
  }

  /* Hours. Marks in a paper rise towards a ceiling with diminishing returns: s + (cap - s)(1 - exp(-h / tau)).
     The best split makes the next hour worth the same in every paper you study, so it is solved exactly by bisection. */
  function allocate(s, cap, tau, H) {
    const room = s.map((x, i) => Math.max(0, cap[i] - x)), at = l => room.map((r, i) => r > 0 ? Math.max(0, tau[i] * Math.log(r / (tau[i] * l))) : 0), tot = a => a.reduce((x, y) => x + y, 0);
    if (!(H > 0) || !tot(room)) return { h: s.map(() => 0), m: [...s] };
    let lo = 1e-12, hi = Math.max(...room.map((r, i) => r / tau[i]));
    for (let k = 0; k < 200; k++) { const mid = Math.sqrt(lo * hi); if (tot(at(mid)) > H) lo = mid; else hi = mid }
    const h = at(hi); return { h, m: s.map((x, i) => x + room[i] * (1 - Math.exp(-h[i] / tau[i]))) };
  }

  const merge = (a, b) => { if (!a) return b; const o = {}; for (const k in b) o[k] = typeof b[k] === 'number' ? a[k] + b[k] : b[k].map((x, i) => x + a[k][i]); return o };
  const JOBS = { rank, ladder, prelims };
  /* Runs a job in batches until the limit or until stopped, reporting after each batch. Batches grow or shrink to about 120 ms. */
  function loop(job, model, limit, seed, report, stopped) {
    const rng = Rng(seed); let done = 0, size = job === 'prelims' ? 8000 : 40000;
    const step = () => {
      if (stopped()) return; const n = Math.min(size, limit - done), t = Date.now(), part = JOBS[job](model, n, rng); done += part.n;
      size = 1000 * Math.max(1, Math.min(1000, Math.round(size * Math.min(2, Math.max(.5, 120 / Math.max(1, Date.now() - t))) / 1000))); report(part, done >= limit); if (done < limit) setTimeout(step, 0);
    }; step();
  }
  const Engine = { CUTS, FIELD, field, upper, MAX, SPREAD: [10, 10, 10, 10, 10, 10, 10, 15], LO, STEP, BINS, mean, sd, width, Rng, paper, rank, ladder, prelims, allocate, merge, loop };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine; else root.Engine = Engine;
})(typeof self !== 'undefined' ? self : globalThis);
