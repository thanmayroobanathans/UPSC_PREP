import asyncio, os, sys, unittest
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace as N
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'bot'))
import channels as C

NOW = datetime(2026, 12, 25, 1, 21, tzinfo=timezone.utc)
ids = iter(range(100, 10000))
def msg(text='', pdf=None, hours=2, **k): return N(id=next(ids), message=text, date=NOW - timedelta(hours=hours), file=N(name=pdf, mime_type='application/pdf') if pdf else None, **k)
def chan(title, username=None, **k): return N(id=next(ids), title=title, username=username, **k)

class Fake:
    def __init__(self, dialogs, public=None, last=None): self.d, self.pub, self.last, self.sent, self.fwd = dialogs, public or {}, last, [], []
    async def iter_dialogs(self):
        for e in self.d: yield N(name=e.title, entity=e, is_channel=True, is_group=False)
    async def get_entity(self, n):
        if n in self.pub: return self.pub[n]
        raise ValueError(n)
    async def iter_messages(self, e, limit=None, search=None):
        if e == 'me':
            if self.last: yield N(date=self.last)
            return
        for m in sorted(e.msgs, key=lambda m: m.date, reverse=True): yield m
    async def send_message(self, to, text, **k): self.sent.append((to, text))
    async def forward_messages(self, to, i, from_peer): self.fwd.append((to, i, from_peer.title))
def go(f, names, **k): asyncio.run(C.run(f, names, NOW, say=lambda *_: None, **k)); return f

class T(unittest.TestCase):
    def test_list(self): self.assertEqual(C.wanted('@PIB_India, https://t.me/s/upscnotes/12\nMy Study Group, pib_india'), ['PIB_India', 'upscnotes', 'My Study Group'])
    def test_paper_copies(self):
        for n in ['The Hindu Delhi 25-12-2026.pdf', 'TH_e-paper_25Dec.pdf', 'Indian_Express_25.pdf', 'TOI-Chennai.pdf', 'the.hindu.pdf', 'ET Delhi 25-12-2026.pdf', 'TH_25.12.2026.pdf', 'WSJ-25-12.pdf', 'The Economist 20 Dec.pdf']: self.assertTrue(C.paper_copy(n), n)
        self.assertTrue(C.paper_copy('25-12-2026.pdf', 'The Hindu, Delhi edition')); self.assertTrue(C.paper_copy('Indian Express 25 Dec.pdf', 'join for notes'))
        for n in ['The Hindu Analysis 25 Dec.pdf', 'Polity notes.pdf', 'Monthly current affairs November.pdf', 'Economic Survey.pdf', 'Hinduism in Art.pdf', 'ET analysis 25 Dec.pdf', 'Et tu Brute.pdf', 'Notes for an economist.pdf', 'WSJ summary 25 Dec.pdf']: self.assertFalse(C.paper_copy(n), n)
    def test_reads_forwards_and_leaves_out(self):
        a = chan('Notes', 'upscnotes', msgs=[msg(pdf='Polity notes.pdf'), msg(pdf='The Hindu 25 Dec.pdf'), msg('Cabinet approves a new policy for river basins'), msg('Batch starts Monday, 50% off, enrol today'), msg(pdf='Old notes.pdf', hours=60)])
        f = go(Fake([a]), ['upscnotes']); self.assertEqual(len(f.fwd), 1); self.assertEqual(f.fwd[0][1], [a.msgs[0].id]); t = f.sent[0][1]
        self.assertIn('Polity notes', t); self.assertIn('river basins', t); self.assertIn('1 newspaper copy left out', t); self.assertNotIn('50% off', t); self.assertNotIn('Old notes', t); self.assertIn(C.MARK, t)
    def test_unofficial_newspaper_channel(self):
        a = chan('The Daily Something (DS) E-Newspaper', msgs=[msg(pdf='25-12-2026.pdf'), msg('Download the full edition of today from here'), msg(pdf='Budget notes.pdf')])
        f = go(Fake([a]), [a.title]); self.assertEqual(f.fwd[0][1], [a.msgs[2].id]); self.assertIn('1 newspaper copy left out', f.sent[0][1]); self.assertNotIn('full edition', f.sent[0][1])
        self.assertFalse(C.paper_channel(chan('Newspaper analysis for UPSC'))); self.assertFalse(C.paper_channel(chan('The Daily Newspaper', verified=True)))
    def test_verified_publisher_passes(self): self.assertEqual(len(go(Fake([chan('Paper', 'paper_official', verified=True, msgs=[msg(pdf='Employment newspaper.pdf')])]), ['paper_official']).fwd), 1)
    def test_respects_forwarding_lock(self):
        a = chan('Locked', noforwards=True, msgs=[msg(pdf='Notes.pdf')]); b = chan('Part', msgs=[msg(pdf='Notes 2.pdf', noforwards=True)]); f = go(Fake([a, b]), ['Locked', 'Part']); self.assertEqual(f.fwd, []); self.assertIn('Notes.pdf', f.sent[0][1])
    def test_only_ever_writes_to_saved_messages(self):
        a = chan('A', msgs=[msg(pdf=f'Notes {i}.pdf') for i in range(30)]); f = go(Fake([a]), ['A', 'nobody_here']); self.assertEqual({x[0] for x in f.sent + f.fwd}, {'me'}); self.assertEqual(sum(len(x[1]) for x in f.fwd), C.MAX_FILES); self.assertIn('nobody_here', f.sent[0][1])
    def test_no_repeats(self): self.assertEqual(go(Fake([chan('A', msgs=[msg(pdf='Notes.pdf', hours=5)])], last=NOW - timedelta(hours=3)), ['A']).sent, [])
    def test_dry_and_people(self):
        f = go(Fake([chan('A', msgs=[msg(pdf='Notes.pdf')])], {'some_person': N(id=1, first_name='X')}), ['A', 'some_person'], dry=True); self.assertEqual((f.sent, f.fwd), ([], []))
        self.assertIn('some_person', go(Fake([], {'some_person': N(id=1, first_name='X')}), ['some_person']).sent[0][1])
    def test_long_and_hostile_text(self):
        a = chan('<b>A', msgs=[msg(pdf=f'<script>{i} ' + 'x ' * 60 + 'notes.pdf') for i in range(80)]); f = go(Fake([a]), ['<b>A']); self.assertGreater(len(f.sent), 1)
        for _, t in f.sent: self.assertLessEqual(len(t), 4096); self.assertNotIn('<script', t); self.assertEqual(t.count('<a '), t.count('</a>')); self.assertEqual(t.count('<b>'), t.count('</b>'))
if __name__ == '__main__': unittest.main()
