// Telegram Bot API. The token is read from the environment and never printed.
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const NAMES = { gs1: 'GS 1: History, society, geography', gs2: 'GS 2: Polity, governance, world', gs3: 'GS 3: Economy, environment, security', gs4: 'GS 4: Ethics' };
const wait = ms => new Promise(r => setTimeout(r, ms));

async function call(token, method, body) {
  for (let k = 0; ; k++) {
    let j; try { const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(45000) }); j = await r.json() } catch { j = { ok: false, description: 'Telegram could not be reached' } }
    if (j.ok) return j.result; if (j.parameters?.retry_after != null && k < 3) { await wait((j.parameters.retry_after + 1) * 1000); continue } throw new Error(`Telegram ${method}: ${j.description}`);
  }
}

async function sendFile(token, chat, data, name, caption) {
  const f = new FormData(); f.set('chat_id', String(chat)); f.set('caption', caption); f.set('parse_mode', 'HTML'); f.set('document', new Blob([data], { type: 'application/pdf' }), name);
  let j; try { j = await (await fetch(`https://api.telegram.org/bot${token}/sendDocument`, { method: 'POST', body: f, signal: AbortSignal.timeout(90000) })).json() } catch { j = { description: 'Telegram could not be reached' } } if (!j.ok) throw new Error(`Telegram sendDocument: ${j.description}`);
}

// Telegram takes 4,096 characters after tags are removed. Counting the tags too keeps well inside it.
const split = (blocks, max = 3900) => { const out = []; let c = ''; for (const b of blocks) { if (c && c.length + b.length + 2 > max) { out.push(c); c = '' } c += (c ? '\n\n' : '') + b } if (c) out.push(c); return out };

function newsMessages(d, dateText) {
  const blocks = [`<b>Today's papers for UPSC</b>\n${esc(dateText)}`]; let n = 0;
  for (const p of ['gs2', 'gs3', 'gs1', 'gs4']) { const l = d.items.filter(i => i.paper === p); if (!l.length) continue; l.forEach((i, k) => blocks.push(`${k ? '' : `<b>${NAMES[p]}</b>\n\n`}${++n}. <a href="${esc(i.url)}">${esc(i.title)}</a>\n${esc(i.topic)} · ${esc([i.source, ...i.also].join(', '))}`)) }
  if (!n) blocks.push('No story cleared the bar today. Read the editorial page.');
  blocks.push(`Picked from ${d.fresh} fresh stories. Full papers: <a href="https://epaper.thehindu.com">The Hindu</a>, <a href="https://epaper.indianexpress.com">The Indian Express</a> (subscription).`); return split(blocks);
}
const questionMessage = (q, label) => `<b>${q[0] === 'essay' ? 'Sunday essay' : 'Write this today'}</b>\n${esc(label)}, ${q[1]} marks\n\n${esc(q[2])}\n\nPoints worth making:\n<tg-spoiler>${q[3].map(x => '• ' + esc(x)).join('\n')}</tg-spoiler>`;
const pollBody = m => ({ question: m[1], options: m[2].map(text => ({ text })), type: 'quiz', correct_option_ids: [m[3]], explanation: m[4].length > 200 ? m[4].slice(0, 199) + '…' : m[4], is_anonymous: true });
const fitsPoll = m => m[1].length <= 300 && m[2].every(o => o.length <= 100);
module.exports = { call, sendFile, esc, split, newsMessages, questionMessage, pollBody, fitsPoll, wait };
