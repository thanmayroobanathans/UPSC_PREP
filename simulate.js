// Command line: node simulate.js [exams] [eight marks: GS1 GS2 GS3 GS4 Essay Opt1 Opt2 Interview]
const E = require('./engine.js'), fs = require('fs');
const { TOPPERS } = new Function(fs.readFileSync(__dirname + '/data.js', 'utf8') + ';return { TOPPERS }')();
const [n = 20e6, ...marks] = process.argv.slice(2).map(Number), avg = E.MAX.map((_, i) => E.mean(TOPPERS.map(t => t[3][i]))), all = avg.reduce((a, b) => a + b);
if (!(n > 0) || (marks.length && (marks.length !== 8 || marks.some(Number.isNaN)))) { console.error('Usage: node simulate.js [exams] [GS1 GS2 GS3 GS4 Essay Opt1 Opt2 Interview]'); process.exit(1) }
const model = { m: marks.length ? marks : avg.map(x => x * 963 / all), sd: E.SPREAD }, rng = E.Rng(Date.now()), t0 = Date.now(); let a = null;
while (!a || a.n < n) { a = E.merge(a, E.rank(model, Math.min(1e6, n - (a?.n || 0)), rng)); if (process.stdout.isTTY || a.n >= n) process.stdout.write(`\r${a.n.toLocaleString('en-IN')} exams  selected ${(a.sel / a.n * 100).toFixed(3)}%  AIR 1 ${(a.first / a.n * 100).toFixed(4)}% (1 in ${Math.round(a.n / a.first).toLocaleString('en-IN')})  average ${(a.sum / a.n).toFixed(1)}`) }
console.log(`\n${((Date.now() - t0) / 1000).toFixed(1)} s`);
