// Turns one edition (JSON) into LaTeX. Pure: no network, no files. Compile with XeLaTeX.
// Links need the pzdr font: texlive-fonts-recommended on Debian and Ubuntu.
const COVER = require('./fonts/coverage.json');
const has = c => { const n = c.codePointAt(0); return COVER.some(([a, b]) => n >= a && n <= b) };
const SWAP = { '→': ' to ', '₂': '\u0001', '₃': '\u0002', '₄': '\u0003', '\u00a0': ' ', '\u2009': ' ', '\u202f': ' ', '\u2011': '-', '−': '–', '‑': '-', '≥': '≥' };
const SUB = { '\u0001': '\\textsubscript{2}', '\u0002': '\\textsubscript{3}', '\u0003': '\\textsubscript{4}' };
const TEX = { '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', $: '\\$', '&': '\\&', '#': '\\#', _: '\\_', '%': '\\%', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' };
const quotes = s => s.replace(/(^|[\s([“‘—–-])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([“—–-])'/g, '$1‘').replace(/'/g, '’');
const esc = s => [...quotes(String(s ?? '')).replace(/[→₂₃₄\u00a0\u2009\u202f\u2011−‑]/g, c => SWAP[c])].map(c => SUB[c] || TEX[c] || (/\s/.test(c) ? ' ' : has(c) ? c : '')).join('');
const url = u => /^https:\/\/[^\s"<>\\{}^`]+$/.test(u) ? u.replace(/[%#&_~$]/g, c => c === '~' ? '\\string~' : '\\' + c) : '';
const link = (u, t) => url(u) ? `\\href{${url(u)}}{${t}}` : t;

const PAPER = { gs1: 'GS 1', gs2: 'GS 2', gs3: 'GS 3', gs4: 'GS 4' };
// "Text [1][3]" becomes text with small raised links to those sources
const cited = (s, src) => { const by = Object.fromEntries(src.map(x => [x.n, x])); return String(s).split(/(\s*(?:\[\d+(?:\s*,\s*\d+)*\]\s*)+)/).map((p, i) => { if (!(i % 2)) return esc(p); const l = [...new Set(p.match(/\d+/g))].filter(n => by[n]).map(n => link(by[n].url, n)); return (l.length ? `\\cites{${l.join(',\\,')}}` : '') + (/\s$/.test(p) ? ' ' : '') }).join('') };
const longDate = d => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T00:00:00Z'));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const PRE = `\\documentclass[10pt,a4paper]{article}
\\usepackage[a4paper,margin=15mm,top=17mm,bottom=17mm,headsep=5mm,footskip=8mm]{geometry}
\\usepackage{fontspec,xcolor,multicol,graphicx}
\\usepackage[protrusion=true]{microtype}
\\usepackage[hidelinks,unicode]{hyperref}
\\setmainfont{News-Regular}[Path=\\FONTS/,Extension=.ttf,ItalicFont=News-Italic,BoldFont=News-Bold]
\\newfontfamily\\head{Head-Black}[Path=\\FONTS/,Extension=.ttf]
\\newfontfamily\\semi{Head-Semi}[Path=\\FONTS/,Extension=.ttf]
\\definecolor{pen}{HTML}{1F2FBF}\\definecolor{sheet}{HTML}{FCE9EE}\\definecolor{rule}{HTML}{D9537B}\\definecolor{soft}{HTML}{55505A}
\\setlength{\\parindent}{4mm}\\setlength{\\columnsep}{8mm}\\setlength{\\columnseprule}{.3pt}\\setlength{\\multicolsep}{2mm}
\\frenchspacing\\emergencystretch=2em\\hyphenpenalty=200\\widowpenalty=10000\\clubpenalty=10000\\raggedbottom\\raggedcolumns
\\newcommand{\\cites}[1]{\\textsuperscript{\\color{pen}\\fontsize{6.6}{7}\\selectfont\\,#1}}
\\newcommand{\\kick}[1]{{\\semi\\fontsize{9.5}{11}\\selectfont\\color{rule}#1\\par}}
\\newcommand{\\deck}[1]{{\\itshape\\fontsize{12.5}{16}\\selectfont\\color{soft}#1\\par}}
\\newcommand{\\lab}[1]{{\\semi\\fontsize{11}{13}\\selectfont #1\\par}\\vspace{1mm}}
\\newcommand{\\sect}[2]{\\par\\penalty-200\\vspace{1.4mm}{\\noindent\\raggedright{\\semi\\fontsize{12}{14}\\selectfont #1}\\ {\\fontsize{8}{10}\\selectfont\\color{soft} #2}\\par}\\nobreak\\noindent\\ignorespaces}
\\newcommand{\\itm}[1]{\\par\\noindent\\hangindent=3.6mm\\hangafter=1\\makebox[3.6mm][l]{\\color{rule}\\raisebox{.35ex}{\\rule{1.3mm}{1.3mm}}}#1\\par\\vspace{.7mm}}
\\newcommand{\\bub}[1]{\\begingroup\\setlength{\\unitlength}{1mm}\\raisebox{-1.1mm}{\\begin{picture}(4.6,4.6)\\put(2.3,2.3){\\color{rule}\\circle{4.4}}\\put(2.3,2.3){\\makebox(0,0){\\semi\\fontsize{7.5}{8}\\selectfont #1}}\\end{picture}}\\endgroup\\hspace{1.4mm}}
\\makeatletter
\\renewcommand{\\@oddhead}{\\ifnum\\value{page}>1 {\\semi\\fontsize{9}{10}\\selectfont AIR 1 Daily\\hfill \\DATE}\\fi}\\renewcommand{\\@oddfoot}{\\hfill{\\semi\\fontsize{9}{10}\\selectfont\\thepage}\\hfill}
\\makeatother
`;
function box(s, src) { // the study box under each article: facts and past questions on the left, the Mains question on the right
  const L = [s.facts?.length ? `\\lab{For Prelims}${s.facts.map(f => `\\itm{${cited(f, src)}}`).join('')}` : '', s.past?.length ? `\\vspace{1.2mm}\\lab{UPSC has asked}${s.past.map(p => `\\itm{${esc(p.g)}. ${link(p.url, `\\color{pen}${esc(p.y)}, ${PAPER[p.p]}, question ${esc(p.no)}`)}, ${esc(p.m)} marks}`).join('')}` : ''].join('');
  const M = s.mains ? `\\lab{For Mains}{\\itshape ${esc(s.mains.q)}\\par}\\vspace{1mm}${s.mains.points.map(p => `\\itm{${cited(p, src)}}`).join('')}` : ''; if (!L && !M) return '';
  const cell = (t, w) => `\\begin{minipage}[t]{${w}\\linewidth}\\fontsize{10.2}{13.4}\\selectfont\\raggedright ${t}\\end{minipage}`;
  return `\\par\\vspace{3mm}\\noindent\\colorbox{sheet}{\\begin{minipage}{\\dimexpr\\textwidth-2\\fboxsep}\\vspace{2.5mm}\\hspace*{1.5mm}${L && M ? cell(L, .47) + '\\hspace{.03\\linewidth}' + cell(M, .47) : cell(L || M, .97)}\\vspace{3mm}\\end{minipage}}\\par`;
}
const sources = src => `\\par\\vspace{1.5mm}{\\noindent\\fontsize{8}{10.4}\\selectfont\\color{soft}\\raggedright {\\semi Sources} ${src.map(x => `${x.n}\\,${link(x.url, esc(x.title.length > 95 ? x.title.slice(0, 93) + '…' : x.title))}${x.note ? ` (${esc(x.note)})` : ''}`).join('; ')}.\\par}`;
const story = (s, i) => `${!i ? '' : `\\par\\vspace{9mm}\\needroom{${s.facts?.length || s.mains ? 150 : 105}mm}{\\color{rule}\\noindent\\rule{\\textwidth}{.6pt}}\\par\\vspace{2mm}`}
\\phantomsection\\pdfbookmark[1]{${esc(s.head).replace(/\\textsubscript\{(\d)\}/g, '$1')}}{s${i}}\\label{s${i}}
{\\setlength{\\parindent}{0pt}\\kick{${PAPER[s.paper]} · ${esc(s.topic)}}\\vspace{.8mm}{\\head\\fontsize{${i ? 30 : 34}}{${i ? 31 : 35}}\\selectfont\\raggedright ${esc(s.head)}\\par}\\vspace{2mm}${s.deck ? `\\deck{${cited(s.deck, s.src)}}\\vspace{1mm}` : ''}}
\\begin{multicols}{2}\\fontsize{11.3}{15.2}\\selectfont
${s.body.map((p, k) => `${s.sh?.[k] ? `\\sect{${esc(s.sh[k])}}{${esc(s.lb?.[k] || '')}}` : k ? '' : '\\noindent '}${cited(p, s.src)}`).join('\n\n')}
\\end{multicols}
${s.official ? `{\\noindent\\fontsize{8.6}{11}\\selectfont\\color{soft} ${esc(s.official)}\\par}` : ''}`;
const study = s => `${box(s, s.src)}${sources(s.src)}`;
const figures = e => `${e.figures?.length ? `\\par\\vspace{4mm}\\needroom{38mm}\\vspace*{0mm}{\\setlength{\\parindent}{0pt}{\\head\\fontsize{20}{22}\\selectfont India in figures\\par}\\vspace{1mm}{\\fontsize{9.8}{12.4}\\selectfont Newest World Bank values, with the year.\\par}\\vspace{2mm}
${e.figures.map((f, i) => `\\begin{minipage}[t]{.235\\textwidth}\\raggedright{\\head\\fontsize{17}{19}\\selectfont ${link(f.url, esc(f.show))}\\par}{\\fontsize{9.2}{11.2}\\selectfont ${esc(f.name)}, ${esc(f.year)}\\par}\\end{minipage}${i % 4 === 3 ? '\\par\\vspace{3mm}' : '\\hfill'}`).join('')}\\par}` : ''}`;
const brief = e => `${e.also?.length ? `\\par\\vspace{4mm}{\\setlength{\\parindent}{0pt}{\\head\\fontsize{20}{22}\\selectfont Also in the papers\\par}\\vspace{1mm}{\\fontsize{9.8}{12.4}\\selectfont Each headline links to the full story at its publisher.\\par}\\begin{multicols}{2}\\fontsize{9.8}{12.7}\\selectfont\\raggedright
${e.also.map(x => `${link(x.u, esc(x.t))} {\\color{soft}${esc(x.s)}}\\par\\vspace{1.5mm}`).join('\n')}
\\end{multicols}}` : ''}`;
const question = (m, k) => { const short = m.o.every(o => o.length < 42), opt = (o, j) => `\\bub{${'ABCD'[j]}}${esc(o)}`; return `\\begin{minipage}{\\textwidth}\\fontsize{10.6}{13.6}\\selectfont\\raggedright{\\semi ${k + 1}.} ${esc(m.q).replace(/ (?=\d\. [A-Z])/g, '\\par\\hspace*{4mm}').replace(/ (?=(?:Which|How many|Select) [^.]*(?:above|correct|below)[^.]*\?$)/, '\\par ')}\\par\\vspace{1.2mm}${short ? [0, 2].map(j => `\\makebox[.5\\textwidth][l]{${opt(m.o[j], j)}}\\makebox[.48\\textwidth][l]{${opt(m.o[j + 1], j + 1)}}\\par\\vspace{.8mm}`).join('') : m.o.map((o, j) => `${opt(o, j)}\\par\\vspace{.8mm}`).join('')}\\end{minipage}\\par\\vspace{3.4mm}` };

function tex(e, fonts = 'fonts') {
  const n = e.stories.length, q = e.stories.map((s, i) => s.mcq && { ...s.mcq, i }).filter(Boolean), wrote = e.by === 'sources' ? 'Headlines from public news feeds. Background and official text come from the sources named under each article.' : `Written by ${esc(e.by)} from the sources named under each article.`;
  return `% AIR 1 Daily, ${e.date}. Made by bot/latex.js. Compile with XeLaTeX, with the fonts folder beside this file.
${PRE.replace(/\\FONTS/g, fonts)}\\newcommand{\\DATE}{${esc(longDate(e.date))}}
\\newcommand{\\needroom}[1]{\\par\\begingroup\\dimen0=\\pagegoal\\advance\\dimen0 by-\\pagetotal\\ifdim\\pagetotal>0pt\\ifdim\\dimen0<#1\\newpage\\fi\\fi\\endgroup}
\\hypersetup{pdftitle={AIR 1 Daily, ${esc(longDate(e.date))}},pdfauthor={AIR 1 portal},pdfsubject={Current affairs for UPSC Civil Services}}
\\begin{document}
{\\setlength{\\parindent}{0pt}\\centering
{\\head\\fontsize{58}{54}\\selectfont AIR 1 Daily\\par}\\vspace{1mm}
{\\color{rule}\\rule{\\textwidth}{2.2pt}}\\par\\vspace{.8mm}
{\\semi\\fontsize{10.5}{13}\\selectfont \\DATE\\hfill Current affairs for UPSC Civil Services\\hfill No. ${e.no}\\par}\\vspace{.2mm}
{\\color{rule}\\rule{\\textwidth}{.5pt}}\\par}\\vspace{2mm}
{\\setlength{\\parindent}{0pt}\\setlength{\\columnseprule}{0pt}\\begin{multicols}{2}\\fontsize{9.8}{12.8}\\selectfont\\raggedright
${e.stories.map((s, i) => `\\hyperref[s${i}]{{\\semi ${esc(s.head)}}}~\\textcolor{rule}{\\pageref{s${i}}}\\par\\vspace{.8mm}`).join('\n')}
\\end{multicols}}\\vspace{1mm}{\\color{rule}\\noindent\\rule{\\textwidth}{.5pt}}\\par\\vspace{3mm}
${e.stories.map((s, i) => story(s, i) + (i ? '' : figures(e)) + study(s) + (i ? '' : brief(e))).join('\n\n')}
${q.length ? `\\newpage{\\setlength{\\parindent}{0pt}{\\head\\fontsize{30}{32}\\selectfont Now test yourself\\par}\\vspace{1mm}{\\fontsize{10.4}{13.6}\\selectfont Close the paper first. Two marks for a right answer, a third off for a wrong one. Answers are on the next page.\\par}\\vspace{4mm}
${q.map(question).join('\n')}
\\newpage{\\head\\fontsize{30}{32}\\selectfont Answers\\par}\\vspace{3mm}\\fontsize{10.8}{14.4}\\selectfont\\raggedright
${q.map((m, k) => `{\\semi ${k + 1}. ${'ABCD'[m.a]}} \\ ${cited(m.why, e.stories[m.i].src)} {\\color{soft}(page \\pageref{s${m.i}})}\\par\\vspace{2.4mm}`).join('\n')}}` : ''}
\\par\\vspace{8mm}\\needroom{30mm}{\\color{rule}\\noindent\\rule{\\textwidth}{.5pt}}\\par\\vspace{1mm}{\\noindent\\fontsize{8.4}{11}\\selectfont\\color{soft} ${wrote} ${e.check ? `Before printing, ${plural(e.check.cut, 'sentence')} of ${e.check.all} ${e.check.cut === 1 ? 'was' : 'were'} cut because no source backed ${e.check.cut === 1 ? 'it' : 'them'} or a figure did not match. ` : ''}${e.stories.some(s => s.sh) ? 'The small words beside a heading say where that section comes from. "As reported" means a news feed said it and nobody here has checked it. "AI analysis" is reasoning, not a source. ' : ''}A machine check can miss things, so open the source before you rely on a fact. This is a study sheet made by a free tool. It is not a newspaper company, and UPSC has no part in it. Wikipedia text is CC BY-SA. World Bank data is CC BY 4.0.\\par}
\\end{document}
`;
}
module.exports = { tex, esc, cited, url, longDate, quotes };
