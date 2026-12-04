// بيناتنا — طبقة البيانات والإشعارات
// إذا في إعدادات Supabase: بيانات مشتركة بين الصفحتين على كل الأجهزة.
// إذا لا: وضع تجربة محفوظ على هاد الجهاز بس.
(function () {
  const C = window.BN_CONFIG || {};
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  const snap = (id, data) => ({ id, exists: data != null, data: () => data, metadata: { fromCache: false } });

  function sortLimit(q, docs) {
    if (q._o) {
      const [f, d] = q._o;
      docs.sort((a, b) => { const x = a.data()[f], y = b.data()[f]; return (x < y ? -1 : x > y ? 1 : 0) * (d === 'desc' ? -1 : 1); });
    }
    return q._l ? docs.slice(0, q._l) : docs;
  }

  // ---------- محرك مشترك ----------
  function makeDb(backend) {
    const subs = new Map(); // col -> Set(run)
    const sub = (col, run) => { if (!subs.has(col)) subs.set(col, new Set()); subs.get(col).add(run); run(); return () => subs.get(col).delete(run); };
    const ping = col => (subs.get(col) || []).forEach(r => r());
    const pingAll = () => subs.forEach(set => set.forEach(r => r()));
    backend.onChange = c => c ? ping(c) : pingAll();

    function col(path, o = {}) {
      const q = {
        path, _o: o._o || null, _l: o._l || null,
        orderBy(f, d = 'asc') { return col(path, { ...o, _o: [f, d] }); },
        limit(n) { return col(path, { ...o, _l: n }); },
        doc(id) { return docRef(path + '/' + (id || uid())); },
        async add(d) { const r = docRef(path + '/' + uid()); await r.set(d); return r; },
        onSnapshot(next, err) {
          const run = async () => {
            try { const rows = await backend.list(path); const docs = sortLimit(q, rows.map(r => snap(r.id, r.data))); next({ docs, size: docs.length, empty: !docs.length }); }
            catch (e) { console.warn(e); err && err(e); }
          };
          return sub(path, run);
        },
      };
      return q;
    }
    function docRef(p) {
      const i = p.lastIndexOf('/'), c = p.slice(0, i), id = p.slice(i + 1);
      return {
        id, path: p,
        async get() { return snap(id, await backend.get(p)); },
        async set(d) { await backend.put(p, c, id, d); ping(c); },
        async update(d) { const cur = await backend.get(p); if (cur == null) throw { code: 'invalid_argument' }; await backend.put(p, c, id, { ...cur, ...d }); ping(c); },
        async delete() { await backend.del(p); ping(c); },
        onSnapshot(next, err) {
          const run = async () => { try { next(snap(id, await backend.get(p))); } catch (e) { console.warn(e); err && err(e); } };
          return sub(c, run);
        },
      };
    }
    setInterval(() => { if (!document.hidden) pingAll(); }, 20000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pingAll(); });
    return { doc: docRef, collection: p => col(p) };
  }

  // ---------- Supabase ----------
  function supabaseBackend() {
    const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
    const be = {
      async list(c) { const { data, error } = await sb.from('docs').select('id,data').eq('col', c).limit(1000); if (error) throw error; return data; },
      async get(p) { const { data, error } = await sb.from('docs').select('data').eq('path', p).maybeSingle(); if (error) throw error; return data ? data.data : null; },
      async put(p, c, id, d) { const { error } = await sb.from('docs').upsert({ path: p, col: c, id, data: d, updated_at: new Date().toISOString() }); if (error) throw error; },
      async del(p) { const { error } = await sb.from('docs').delete().eq('path', p); if (error) throw error; },
      async upload(file) {
        const ext = (file.name && file.name.includes('.')) ? file.name.split('.').pop() : (file.type.split('/')[1] || 'bin').split(';')[0];
        const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error } = await sb.storage.from('media').upload(path, file, { contentType: file.type || undefined });
        if (error) throw error;
        return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
      },
    };
    try {
      sb.channel('docs-live').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, pl => {
        const c = (pl.new && pl.new.col) || (pl.old && pl.old.col); be.onChange && be.onChange(c || null);
      }).subscribe();
    } catch (e) { console.warn('realtime off', e); }
    return be;
  }

  // ---------- وضع تجربة ----------
  function localBackend() {
    const KEY = 'baynatna-demo-v1';
    const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) return d; } catch (e) {} const s = {}; for (const [p, d] of Object.entries(window.BN_SEED || {})) s[p] = d; save(s); return s; };
    const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { console.warn(e); } };
    const be = {
      async list(c) { const s = load(); return Object.keys(s).filter(p => p.slice(0, p.lastIndexOf('/')) === c).map(p => ({ id: p.slice(p.lastIndexOf('/') + 1), data: s[p] })); },
      async get(p) { return load()[p] ?? null; },
      async put(p, c, id, d) { const s = load(); s[p] = JSON.parse(JSON.stringify(d)); save(s); },
      async del(p) { const s = load(); delete s[p]; save(s); },
      async upload(file) { return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); }); },
    };
    window.addEventListener('storage', e => { if (e.key === KEY) be.onChange && be.onChange(null); });
    return be;
  }

  const DEMO = !C.SUPABASE_URL || !C.SUPABASE_ANON_KEY || !window.supabase;
  const backend = DEMO ? localBackend() : supabaseBackend();
  window.BN = {
    demo: DEMO,
    db: makeDb(backend),
    upload: f => backend.upload(f),
    // إشعار عالتلفون عن طريق ntfy
    async notify(topic, title, message, priority = 3, click) {
      if (!topic) return;
      const body = { topic, title, message: message || ' ', priority };
      if (click) body.click = click;
      try { await fetch('https://ntfy.sh/', { method: 'POST', body: JSON.stringify(body) }); } catch (e) { console.warn('notify failed', e); }
    },
    async sha(s) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    },
  };
})();
