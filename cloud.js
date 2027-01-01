/* The website copy has no Claude account behind it, so this file supplies the same three services the portal asks for:
   login (Google, through Firebase), storage (Firestore) and AI (Gemini, with the reader's own free key).
   On claude.ai it does nothing. */
(() => {
  if (!/^(localhost|[\w-]+\.(github\.io|vercel\.app))$/.test(location.hostname) || window.claude?.use) return;
  const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-', KEY = 'air1:gemini', cfg = window.FIREBASE_CONFIG;
  const get = k => { try { return localStorage.getItem(k) || '' } catch { return '' } }, fail = code => Object.assign(new Error(code), { code });

  /* ---------- login and storage ---------- */
  let fb = null;
  const Cloud = window.Cloud = { ai: 'Gemini', configured: !!cfg?.apiKey, user: null };
  Cloud.ready = !Cloud.configured ? Promise.resolve(null) : (async () => {
    const [a, u, f] = await Promise.all(['app', 'auth', 'firestore'].map(m => import(`${SDK}${m}.js`)));
    const app = a.initializeApp(cfg), auth = u.getAuth(app), store = f.getFirestore(app);
    if (cfg.emulators) { u.connectAuthEmulator(auth, cfg.emulators.auth, { disableWarnings: true }); f.connectFirestoreEmulator(store, '127.0.0.1', cfg.emulators.firestore) } // tests only
    fb = { u, f, auth, store };
    return new Promise(ok => { const off = u.onAuthStateChanged(auth, x => { off(); Cloud.user = x ? { id: x.uid, name: x.displayName || x.email || 'You', email: x.email || '' } : null; ok(Cloud.user) }) });
  })().catch(() => { Cloud.broken = true; return null });
  Cloud.signIn = async () => {
    if (!fb) throw fail('offline');
    try { await fb.u.signInWithPopup(fb.auth, new fb.u.GoogleAuthProvider()); location.reload() } catch (e) { throw fail(e?.code || 'failed') }
  };
  Cloud.signOut = async () => {
    await fb?.u.signOut(fb.auth);
    try { Object.keys(localStorage).filter(k => k.startsWith('air1:')).forEach(k => localStorage.removeItem(k)) } catch { }
    location.reload();
  };
  const doc = p => { const r = fb.f.doc(fb.store, p); return { set: v => fb.f.setDoc(r, JSON.parse(JSON.stringify(v))), delete: () => fb.f.deleteDoc(r), collection: c => col(p + '/' + c) } };
  const col = p => ({ doc: id => doc(p + '/' + id), onSnapshot: (next, err) => fb.f.onSnapshot(fb.f.collection(fb.store, p), { includeMetadataChanges: true }, s => next({ docs: s.docs.map(d => ({ id: d.id, exists: true, data: () => d.data() })), metadata: { fromCache: s.metadata.fromCache } }), err) });

  /* ---------- AI ---------- */
  // Free models, best first. Each has its own free allowance, so a busy or retired one falls through to the next.
  const MODELS = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
  Cloud.hasKey = () => !!get(KEY);
  Cloud.setKey = k => { try { k ? localStorage.setItem(KEY, k.trim()) : localStorage.removeItem(KEY) } catch { } };
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob) });
  async function gemini(input, o = {}, json = false) {
    const key = get(KEY); if (!key) throw fail('no_key');
    const contents = (Array.isArray(input) ? input : [{ role: 'user', content: input }]).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
    for (const b of o.images || []) contents.at(-1).parts.push({ inlineData: { mimeType: b.type || 'image/jpeg', data: await b64(b) } });
    const body = JSON.stringify({ contents, ...(json ? { generationConfig: { responseMimeType: 'application/json' } } : {}) }); let last = 'failed';
    for (const model of MODELS) {
      let r, j; try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body, signal: AbortSignal.timeout(120000) }); j = await r.json() } catch { last = 'offline'; continue }
      if (r.ok) { const t = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim(); if (t) return t; last = 'failed'; continue }
      if (r.status === 401 || r.status === 403 || /API_KEY_INVALID/.test(JSON.stringify(j))) throw fail('bad_key');
      last = r.status === 429 ? 'rate_limited' : 'failed';
    }
    throw fail(last);
  }
  const parse = t => { const s = t.replace(/^```(?:json)?\s*|\s*```$/g, ''); try { return JSON.parse(s) } catch { const m = s.match(/[[{][\s\S]*[\]}]/); if (m) try { return JSON.parse(m[0]) } catch { } throw fail('failed') } };
  const sample = async (i, o) => ({ text: await gemini(i, o), truncated: false });
  sample.json = async (i, o) => parse(await gemini(i, o, true));
  sample.limits = async () => ({ images: true, webSearch: false }); // free Gemini use does not include web search

  window.claude = { use: async n => n === 'sample' ? sample : n === 'db' ? await Cloud.ready && { doc, collection: col } : n === 'user' ? await Cloud.ready && { id: async () => Cloud.user.id } : null };
})();
