// Data layer — all persistence via localStorage
const Store = (() => {
  const KEYS = { tickets: 'lekaom_tickets', results: 'lekaom_results', settings: 'lekaom_settings' };

  const load = k => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  const tickets = {
    all: () => load(KEYS.tickets),
    add: t => { const all = load(KEYS.tickets); all.unshift(t); save(KEYS.tickets, all); },
    update: (id, patch) => {
      const all = load(KEYS.tickets);
      const i = all.findIndex(t => t.id === id);
      if (i !== -1) { all[i] = { ...all[i], ...patch }; save(KEYS.tickets, all); }
    },
    remove: id => { save(KEYS.tickets, load(KEYS.tickets).filter(t => t.id !== id)); },
    byDate: (from, to) => load(KEYS.tickets).filter(t => {
      const d = t.drawDate; return d >= from && d <= to;
    }),
    pending: () => load(KEYS.tickets).filter(t => t.status === 'pending')
  };

  const results = {
    all: () => load(KEYS.results),
    add: r => { const all = load(KEYS.results); all.unshift(r); save(KEYS.results, all); },
    remove: id => {
      const all = load(KEYS.results);
      const r = all.find(x => x.id === id);
      save(KEYS.results, all.filter(x => x.id !== id));
      if (r) {
        const tks = load(KEYS.tickets);
        let changed = false;
        tks.forEach(t => {
          if (t.drawDate === r.date && (t.status === 'won' || t.status === 'lost')) {
            t.status = 'pending'; t.prizeAmount = 0; changed = true;
          }
        });
        if (changed) save(KEYS.tickets, tks);
      }
    },
    byDate: d => load(KEYS.results).find(r => r.date === d) || null,
    latest: () => { const a = load(KEYS.results); return a.length ? a[0] : null; }
  };

  const settings = {
    get: () => { try { return JSON.parse(localStorage.getItem(KEYS.settings)) || {}; } catch { return {}; } },
    set: v => save(KEYS.settings, v)
  };

  const WKEY = 'lekaom_wallet';
  const wallet = {
    _load: () => { try { return JSON.parse(localStorage.getItem(WKEY)) || { balance: 0, txns: [] }; } catch { return { balance: 0, txns: [] }; } },
    balance: () => wallet._load().balance,
    topup(amount, bank) {
      const w = wallet._load();
      w.balance += amount;
      w.txns.unshift({ id: Date.now().toString(36), type: 'topup', amount, bank, ts: Date.now() });
      localStorage.setItem(WKEY, JSON.stringify(w));
    },
    spend(amount, note) {
      const w = wallet._load();
      w.balance = Math.max(0, w.balance - amount);
      w.txns.unshift({ id: Date.now().toString(36), type: 'spend', amount, note, ts: Date.now() });
      localStorage.setItem(WKEY, JSON.stringify(w));
    },
    txns: () => wallet._load().txns
  };

  return { tickets, results, settings, wallet };
})();
