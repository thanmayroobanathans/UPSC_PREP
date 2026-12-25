/* Runs every morning from GitHub Actions, or by hand:
     node bot/daily.js --dry     read the papers and print the messages, send nothing
     node bot/daily.js           send to Telegram (needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID)
   With a token but no chat id, it waits for a message to the bot, then answers with the chat id to save and today's news.
     node bot/daily.js --setup   the same, but does nothing once a chat id is saved */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const { load, digest, addToLog } = require('./digest.js'), T = require('./telegram.js');
const { QS, MCQ, SYL } = new Function(fs.readFileSync(path.join(root, 'data.js'), 'utf8') + ';return { QS, MCQ, SYL }')();
const ist = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d); // yyyy-mm-dd in India

function forDay(date) { // the same question of the day as the portal
  const n = Math.round((Date.parse(date) - Date.parse('2026-01-01')) / 864e5), sunday = new Date(date + 'T00:00:00Z').getUTCDay() === 0, l = QS.filter(q => (q[0] === 'essay') === sunday), ok = MCQ.filter(m => m[0] !== 'csat' && T.fitsPoll(m));
  return { question: l[(sunday ? Math.floor(n / 7) : n) % l.length], polls: [0, 1, 2].map(k => ok[(n * 3 + k) * 7 % ok.length]) }; // the step of 7 moves across subjects
}
// Private chats that have written to the bot in the last day. Waits for the first one, so the order of the setup steps does not matter.
async function findChats(token, seconds) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const seen = new Set(); for (const u of await T.call(token, 'getUpdates', { limit: 100, timeout: Math.max(0, Math.min(25, Math.round((end - Date.now()) / 1000))), allowed_updates: ['message'] })) if (u.message?.chat?.type === 'private') seen.add(u.message.chat.id);
    if (seen.size || Date.now() >= end) return [...seen]; await T.wait(500);
  }
}
const idMessage = id => `Your chat id is ${id}\n\nSave it so the news comes every morning. On GitHub: Settings, Secrets and variables, Actions, New repository secret. Name: TELEGRAM_CHAT_ID. Value: ${id}\n\nHere is today's news to start with.`;
async function main() {
  const dry = process.argv.includes('--dry'), setup = process.argv.includes('--setup'), token = process.env.TELEGRAM_BOT_TOKEN?.trim(), chat = process.env.TELEGRAM_CHAT_ID?.trim(), now = Date.now(), date = ist(now);
  const d = digest(await load(), now), day = forDay(date), text = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'full' }).format(now);
  if (d.read) { fs.mkdirSync(path.join(root, 'news'), { recursive: true }); fs.writeFileSync(path.join(root, 'news/today.json'), JSON.stringify({ date, items: d.items }, null, 1) + '\n');
    const f = path.join(root, `news/${date.slice(0, 7)}.json`); let old = []; try { old = JSON.parse(fs.readFileSync(f, 'utf8')) } catch { }
    const all = addToLog(old, d.log, date); fs.writeFileSync(f, '[\n' + all.map(x => JSON.stringify(x)).join(',\n') + '\n]\n'); console.log(`News log for ${date.slice(0, 7)}: ${all.length} stories`) }
  console.log(`${date}: read ${d.read}, fresh ${d.fresh}, picked ${d.items.length}`);
  const msgs = [...T.newsMessages(d, text), T.questionMessage(day.question, SYL.find(p => p.k === day.question[0]).name)];
  if (dry) { console.log('\n' + msgs.join('\n\n----\n\n')); day.polls.forEach(p => console.log('\nPOLL', JSON.stringify(T.pollBody(p)))); return }
  if (!token) return console.log('No TELEGRAM_BOT_TOKEN, so nothing was sent. See the README.');
  if (chat && setup) return console.log('Already set up, so nothing was sent.');
  if (!chat) console.log('No chat id yet. Waiting for someone to write to the bot.');
  const ids = chat ? chat.split(/[\s,]+/).filter(Boolean) : await findChats(token, setup ? 1200 : 300);
  if (!ids.length) return console.log('Nobody has written to the bot. Open your own bot in Telegram, press Start, and run this again.');
  if (!chat) { for (const id of ids) await T.call(token, 'sendMessage', { chat_id: id, text: idMessage(id) }); console.log(`Sent the chat id to ${ids.length} chat(s). Save it as TELEGRAM_CHAT_ID.`) }
  if (!d.read) throw new Error('No feed could be read');
  for (const id of ids) { for (const m of msgs) { await T.call(token, 'sendMessage', { chat_id: id, text: m, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }); await T.wait(1100) } for (const p of day.polls) { await T.call(token, 'sendPoll', { chat_id: id, ...T.pollBody(p) }); await T.wait(1100) } }
  console.log('Sent.');
}
module.exports = { forDay, ist, findChats, idMessage };
if (require.main === module) main().catch(e => { console.error(e.message); process.exit(1) });
