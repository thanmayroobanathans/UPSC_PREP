"""Reads the Telegram channels you name, from your own account, and puts what is worth reading in your Saved Messages.

    python bot/channels.py --dry    show what it would send
    python bot/channels.py          send it

Needs TG_API_ID, TG_API_HASH and TG_SESSION (from bot/login.py) and TG_CHANNELS, a list such as "@PIB_India, My notes group".

What it will not do: join channels, post anywhere except your own Saved Messages, forward from a channel whose owner has
switched forwarding off, or pass on copies of a newspaper's paid e-paper, unless the channel carries Telegram's verified mark.
"""
import asyncio, html, os, re, sys
from datetime import datetime, timedelta, timezone

MARK = '#air1portal'
MAX_FILES, MAX_POSTS, MAX_HOURS = 15, 6, 48

PAPERS = re.compile(r'\b(the[ ._-]?hindu|business[ ._-]?line|indian[ ._-]?express|financial[ ._-]?express|times[ ._-]?of[ ._-]?india|toi|hindustan[ ._-]?times|economic[ ._-]?times|business[ ._-]?standard|live[ ._-]?mint|mint|the[ ._-]?telegraph|deccan[ ._-]?(herald|chronicle)|the[ ._-]?tribune|the[ ._-]?pioneer|the[ ._-]?statesman|dainik[ ._-]?\w+|amar[ ._-]?ujala|jansatta|dinamalar|dinamani|dina[ ._-]?thanthi|malayala[ ._-]?manorama|mathrubhumi|eenadu|wall ?street ?journal|wsj|new ?york ?times|nyt|financial ?times|washington ?post|the guardian|the economist|bloomberg businessweek|e ?papers?|news ?papers?)\b', re.I)
NOTES = re.compile(r'\b(analysis|summary|summaries|notes?|vocab\w*|compilation|gist|quiz|mcqs?|questions?|test|answers?|hand ?written|mind ?maps?|current affairs|magazine|monthly|syllabus)\b', re.I)
ADS = re.compile(r'\b(discount|coupon|enrol|enroll|admissions? open|batch starts|limited seats|buy now|promo|paid course|whatsapp|giveaway|referral|\d+% off)\b', re.I)


# Short names count only at the start of a file name that also carries a date: 'ET Delhi 25-12-2026.pdf'.
SHORT = re.compile(r'^(et|th|ie|toi|ht|bs|bl|fe|dh|ft)\b.*\b\d{1,2}\b', re.I)


def spaced(s):
    return re.sub(r'[_\W]+', ' ', s or '')


def wanted(raw):
    """'@a, https://t.me/b/12, My group' -> ['a', 'b', 'My group']"""
    out = []
    for x in re.split(r'[,\n]+', raw or ''):
        x = x.strip()
        m = re.fullmatch(r'(?:https?://)?(?:www\.)?(?:t|telegram)\.me/(?:s/)?([A-Za-z]\w{3,31})(?:/\d+)?/?', x)
        x = m.group(1) if m else x.lstrip('@')
        if x and x.lower() not in [o.lower() for o in out]:
            out.append(x)
    return out


def paper_channel(entity):
    """A channel named after a newspaper or e-paper that Telegram has not verified as the publisher's own."""
    t = spaced(getattr(entity, 'title', ''))
    return not getattr(entity, 'verified', False) and bool(PAPERS.search(t)) and not NOTES.search(t)


def paper_copy(name, caption=''):
    """True for a copy of a newspaper itself. Someone's own notes about a newspaper are fine."""
    n, c = spaced(name).strip(), spaced(caption)
    if PAPERS.search(n) or SHORT.search(n):
        return not NOTES.search(n)
    return bool(PAPERS.search(c)) and not NOTES.search(n + ' ' + c)


def headline(text):
    for line in (text or '').splitlines():
        line = re.sub(r'https?://\S+|[*_`~#]+', ' ', line)
        line = re.sub(r'\s+', ' ', line).strip(' -•|:')
        if len(re.findall(r'\w', line)) >= 12:
            return line if len(line) <= 110 else line[:108].rsplit(' ', 1)[0] + '…'
    return ''


def link(entity, mid):
    return f'https://t.me/{entity.username}/{mid}' if getattr(entity, 'username', None) else f'https://t.me/c/{entity.id}/{mid}'


async def find(client, names):
    """Matches your list against chats you are already in, then public channels by username. Never joins anything."""
    seen, missing, by = [], [], {}
    async for d in client.iter_dialogs():
        if d.is_channel or d.is_group:
            by.setdefault(d.name.strip().lower(), d.entity)
            if getattr(d.entity, 'username', None):
                by[d.entity.username.lower()] = d.entity
    for n in names:
        e = by.get(n.lower())
        if e is None and re.fullmatch(r'[A-Za-z]\w{3,31}', n):
            try:
                e = await client.get_entity(n)
            except Exception:
                e = None
            if e is not None and not getattr(e, 'title', None):
                e = None  # a person, not a channel
        (seen.append(e) if e is not None else missing.append(n))
    return seen, missing


async def collect(client, entity, since):
    r = {'entity': entity, 'files': [], 'posts': [], 'papers': 0, 'locked': bool(getattr(entity, 'noforwards', False))}
    copies = paper_channel(entity)
    async for m in client.iter_messages(entity, limit=300):
        if m.date <= since:
            break
        f, text = getattr(m, 'file', None), m.message or ''
        if f is not None and (f.mime_type == 'application/pdf' or (f.name or '').lower().endswith('.pdf')):
            if (paper_copy(f.name, text) and not getattr(entity, 'verified', False)) or (copies and not NOTES.search(spaced(f.name))):
                r['papers'] += 1
            else:
                r['files'].append((m.id, f.name or headline(text) or 'PDF', bool(getattr(m, 'noforwards', False))))
        elif text and not copies and not ADS.search(text) and headline(text):
            r['posts'].append((m.id, headline(text)))
    return r


def digest(results, missing, now):
    e, out = html.escape, [f'<b>From your channels</b>, {now.astimezone(timezone(timedelta(hours=5, minutes=30))):%d %b, %I:%M %p}']
    for r in results:
        rows = [f'📄 <a href="{e(link(r["entity"], i))}">{e(n)}</a>' for i, n, _ in r['files']]
        rows += [f'• <a href="{e(link(r["entity"], i))}">{e(t)}</a>' for i, t in r['posts'][:MAX_POSTS]]
        if len(r['posts']) > MAX_POSTS:
            rows.append(f'and {len(r["posts"]) - MAX_POSTS} more posts')
        if r['papers']:
            rows.append(f'{r["papers"]} newspaper {"copy" if r["papers"] == 1 else "copies"} left out')
        if rows:
            out.append(f'<b>{e(r["entity"].title)}</b>\n' + '\n'.join(rows))
    if missing:
        out.append('Not found, or you are not a member: ' + e(', '.join(missing)))
    return out


def split(blocks, tail, size=3800):
    msgs, cur = [], ''
    for b in blocks:
        while len(b) > size:  # one very busy channel: cut between lines so no tag is broken
            cut = b.rfind('\n', 0, size)
            msgs, b, cur = msgs + ([cur] if cur else []) + [b[:cut]], b[cut + 1:], ''
        if cur and len(cur) + len(b) + 2 > size:
            msgs.append(cur)
            cur = ''
        cur += ('\n\n' if cur else '') + b
    return msgs + [cur + '\n\n' + tail]


async def run(client, names, now, dry=False, say=print):
    since = now - timedelta(hours=26)
    async for m in client.iter_messages('me', search=MARK, limit=1):
        since = max(m.date, now - timedelta(hours=MAX_HOURS))
    found, missing = await find(client, names)
    results = [await collect(client, x, since) for x in found]
    n_files, n_posts, n_papers = (sum(len(r['files']) for r in results), sum(len(r['posts']) for r in results), sum(r['papers'] for r in results))
    say(f'{len(found)} channels read, {len(missing)} not found, {n_files} PDFs, {n_posts} posts, {n_papers} newspaper copies left out')
    if not (n_files or n_posts or n_papers or missing):
        return
    msgs = split(digest(results, missing, now), MARK)
    if dry:
        return say('\n----\n'.join(msgs))
    for t in msgs:
        await client.send_message('me', t, parse_mode='html', link_preview=False)
    left = MAX_FILES
    for r in results:
        ids = [] if r['locked'] else [i for i, _, locked in r['files'] if not locked][:left]
        if ids:
            left -= len(ids)
            await client.forward_messages('me', ids[::-1], from_peer=r['entity'])


async def main():
    need = ['TG_API_ID', 'TG_API_HASH', 'TG_SESSION', 'TG_CHANNELS']
    v = {k: (os.environ.get(k) or '').strip() for k in need}
    lacking = [k for k in need if not v[k]]
    if lacking:
        return print('Channels are not set up yet. Missing: ' + ', '.join(lacking) + '. See the README.')
    from telethon import TelegramClient
    from telethon.sessions import StringSession
    client = TelegramClient(StringSession(v['TG_SESSION']), int(v['TG_API_ID']), v['TG_API_HASH'], device_model='AIR 1 portal')
    await client.connect()
    try:
        if not await client.is_user_authorized():
            sys.exit('Telegram has ended this login. Run bot/login.py again and update TG_SESSION.')
        await run(client, wanted(v['TG_CHANNELS']), datetime.now(timezone.utc), '--dry' in sys.argv)
    finally:
        await client.disconnect()

if __name__ == '__main__':
    asyncio.run(main())
