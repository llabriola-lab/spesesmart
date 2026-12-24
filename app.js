'use strict';
(() => {
  const KEY = 'spesesmart.v1';
  const CAP = window.capacitorExports?.Capacitor;
  const NATIVE = !!CAP?.isNativePlatform?.();
  const Fs = window.capacitorFilesystemPluginCapacitor || window.capacitorFilesystem, Shr = window.capacitorShare?.Share, AppP = window.capacitorApp?.App;
  const VERSION = '1.0.0';
  const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  const MESI_B = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
  const DOW = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
  const DOW_FULL = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
  const SERIES = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)'];
  const OTHER = 'var(--s8)';

  const DEFAULT_CATS = [
    { id: 'bar', name: 'Bar & pranzi', icon: '☕' },
    { id: 'fumo', name: 'Fumo', icon: '🚬' },
    { id: 'spesa', name: 'Spesa casa', icon: '🛒' },
    { id: 'casa', name: 'Casa & bollette', icon: '🏠' },
    { id: 'auto', name: 'Auto', icon: '🚗' },
    { id: 'cani', name: 'Cani', icon: '🐶' },
    { id: 'salute', name: 'Salute & cura', icon: '💊' },
    { id: 'abbigliamento', name: 'Abbigliamento', icon: '👕' },
    { id: 'uscite', name: 'Uscite & ristoranti', icon: '🍕' },
    { id: 'hobby', name: 'Hobby & tech', icon: '🎲' },
    { id: 'abbonamenti', name: 'Abbonamenti & ass.', icon: '📺' },
    { id: 'amazon', name: 'Amazon', icon: '📦' },
    { id: 'regali', name: 'Regali', icon: '🎁' },
    { id: 'rate', name: 'Rate', icon: '🧾' },
    { id: 'famiglia', name: 'Famiglia', icon: '👪' },
    { id: 'pratiche', name: 'Università & pratiche', icon: '🎓' },
    { id: 'varie', name: 'Banca & varie', icon: '🏦' },
    { id: 'amex2026', name: 'Carte Amex (storico 2026)', icon: '💳', legacy: true },
    { id: 'giroconti', name: 'Giroconti tra conti', icon: '🔁', notExpense: true },
  ];

  function defaultState() {
    return {
      version: 1,
      settings: { budget: 1500, defaultPay: 'conto1', lastBackup: null },
      categories: DEFAULT_CATS.map(c => ({ budget: true, hidden: false, legacy: false, notExpense: false, ...c })),
      accounts: [
        { id: 'conto1', name: 'Conto 1', balances: [] },
        { id: 'conto2', name: 'Conto 2', balances: [] },
        { id: 'conto3', name: 'Conto 3', balances: [] },
      ],
      cards: [
        { id: 'carta1', name: 'Carta 1', account: 'conto1', debitDay: 15, statements: {} },
        { id: 'carta2', name: 'Carta 2', account: 'conto1', debitDay: 15, statements: {} },
      ],
      incomes: [],
      funds: [
        { id: 'fp1', name: 'Fondo pensione 1', balances: [] },
        { id: 'fp2', name: 'Fondo pensione 2', balances: [] },
      ],
      recurring: [],
      generated: {},
      expenses: [],
    };
  }

  function normalize(o) {
    const d = defaultState();
    const s = { ...d, ...o };
    s.settings = { ...d.settings, ...(o.settings || {}) };
    let cats = (o.categories && o.categories.length ? o.categories : d.categories)
      .map(c => ({ budget: true, hidden: false, legacy: false, notExpense: false, ...c }));
    s.categories = cats;
    s.accounts = (o.accounts && o.accounts.length ? o.accounts : d.accounts).map(a => ({ balances: [], ...a }));
    s.cards = (o.cards || d.cards).map(c => ({ statements: {}, debitDay: 15, ...c }));
    for (const c of s.cards) if (c.plan && !c.plan.mode) c.plan = { ...c.plan, mode: 'pct', pct: 6, bollo: 2, rata: null, minRata: null, feeCat: c.plan.feeCat || 'varie' };
    s.funds = (o.funds || d.funds).map(f => ({ balances: [], ...f }));
    s.bankSeen = o.bankSeen || {}; s.bankRules = o.bankRules || {}; s.bankIgnored = o.bankIgnored || {};
    if (!s.settings.cassaAdded && s.expenses.length && !s.accounts.some(a => a.kind === 'cassa')) { s.accounts.push({ id: 'cassa', name: 'Contanti a casa', kind: 'cassa', balances: [{ date: todayStr(), amount: 0, ts: 1 }] }); }
    if (s.accounts.some(a => a.kind === 'cassa')) s.settings.cassaAdded = true;
    s.trash = Array.isArray(o.trash) ? o.trash : []; s.journal = Array.isArray(o.journal) ? o.journal : []; s.notDup = o.notDup || {};
    s.incomes = (o.incomes || []).filter(i => i && /^\d{4}-\d{2}-\d{2}$/.test(i.date) && isFinite(i.amount)).map(i => ({ ts: Date.parse(i.date), group: 'Entrate', ...i, amount: Math.round(Number(i.amount) * 100) / 100 }));
    s.recurring = (o.recurring || []).map(r => ({ freq: 'mensile', active: true, ...r }));
    s.generated = o.generated || {};
    s.expenses = (o.expenses || []).filter(e => e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && isFinite(e.amount))
      .map(e => ({ ts: Date.parse(e.date), ...e, amount: Math.round(Number(e.amount) * 100) / 100 }));
    delete s.app; delete s.kind; delete s.exportedAt;
    return s;
  }

  let S;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      S = raw ? normalize(JSON.parse(raw)) : defaultState();
    } catch (e) { S = defaultState(); }
  }
  function saveRaw() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('Errore nel salvataggio: ' + e.message); }
  }
  function save() { saveRaw(); scheduleAutoBackup(); scheduleArchive(); }

  // ---------- automatic backup (Android: Documenti/SpeseSmart) ----------
  const AUTO_DIR = 'SpeseSmart', AUTO_KEEP = 30;
  let autoTimer = null, autoRunning = false;
  const autoEnabled = () => NATIVE && !!Fs && S.settings.autoBackup !== false;
  function scheduleAutoBackup(delay = 4000) {
    if (!autoEnabled()) return;
    clearTimeout(autoTimer); autoTimer = setTimeout(() => autoBackup(), delay);
  }
  async function autoBackup(manual = false) {
    if (!autoEnabled() || autoRunning) {
      if (manual) toast(!NATIVE || !Fs ? 'Salvataggio dei file non disponibile su questo dispositivo' : autoRunning ? 'Copia già in corso' : 'Il backup automatico è spento');
      return false;
    }
    autoRunning = true;
    const day = todayStr();
    try {
      const data = JSON.stringify({ app: 'spesesmart', kind: 'backup', exportedAt: new Date().toISOString(), ...S });
      const w = await Fs.Filesystem.writeFile({ path: `${AUTO_DIR}/SpeseSmart-backup-${day}.json`, data, directory: Fs.Directory.Documents, encoding: Fs.Encoding.UTF8, recursive: true });
      S.settings.autoBackupAt = Date.now(); S.settings.autoBackupError = null; S.settings.autoBackupUri = w?.uri || null;
      if (S.settings.autoBackupPruned !== day) {
        // keep the last AUTO_KEEP daily copies
        try {
          const r = await Fs.Filesystem.readdir({ path: AUTO_DIR, directory: Fs.Directory.Documents });
          const files = (r.files || []).map(f => typeof f === 'string' ? f : f.name).filter(n => /^SpeseSmart-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort();
          for (const n of files.slice(0, Math.max(0, files.length - AUTO_KEEP))) {
            try { await Fs.Filesystem.deleteFile({ path: `${AUTO_DIR}/${n}`, directory: Fs.Directory.Documents }); } catch (e) { /* file of an older install */ }
          }
        } catch (e) { /* listing is optional */ }
        S.settings.autoBackupPruned = day;
      }
      saveRaw();
      if (manual) toast('Copia salvata in Documents/SpeseSmart');
      return true;
    } catch (e) {
      S.settings.autoBackupError = String(e?.message || e); saveRaw();
      if (manual) toast('Backup automatico non riuscito: ' + S.settings.autoBackupError);
      return false;
    } finally { autoRunning = false; }
  }

  // ---------- chiusura dell'anno: Excel + archivio in Documents/SpeseSmart/Archivio ----------
  const ARCH_DIR = `${AUTO_DIR}/Archivio`;
  let archTimer = null, archRunning = false;
  const closedYear = y => !!(S.settings.closedYears || {})[String(y)];
  const archEnabled = () => NATIVE && !!Fs;
  function yearItems(y) {
    const p = String(y);
    return {
      expenses: sortExp(S.expenses.filter(e => e.date.startsWith(p))),
      incomes: (S.incomes || []).filter(i => i.date.startsWith(p)).sort((a, b) => a.date.localeCompare(b.date)),
    };
  }
  function yearHash(y) {
    const it = yearItems(y);
    const str = JSON.stringify([it.expenses.map(e => [e.id, e.date, e.amount, e.cat, e.desc, e.pay]), it.incomes.map(i => [i.id, i.date, i.amount, i.group, i.desc, i.month, i.transfer, i.account])]);
    let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + ':' + str.length;
  }
  // every year before the current one that has data gets closed once
  function closeYears() {
    const cy = new Date().getFullYear();
    const have = new Set([...S.expenses.map(e => +e.date.slice(0, 4)), ...(S.incomes || []).map(i => +i.date.slice(0, 4))]);
    S.settings.closedYears = S.settings.closedYears || {};
    const fresh = [...have].filter(y => y < cy && !S.settings.closedYears[y]).sort();
    for (const y of fresh) S.settings.closedYears[y] = { at: Date.now(), hash: null, savedAt: null, err: null, seen: false };
    if (fresh.length) saveRaw();
    return fresh;
  }
  function scheduleArchive(delay = 5000) {
    if (!archEnabled() || !Object.keys(S.settings.closedYears || {}).length) return;
    clearTimeout(archTimer); archTimer = setTimeout(() => syncArchives(), delay);
  }
  // writes the archive of every closed year that is new or changed since the last copy
  async function syncArchives(force = false) {
    if (!archEnabled() || archRunning) return null;
    archRunning = true; let changed = false, ok = true;
    try {
      for (const [y, st] of Object.entries(S.settings.closedYears || {})) {
        const h = yearHash(y);
        if (!force && st.hash === h && st.savedAt && !st.err) continue;
        try {
          const xl = await buildExcel(+y);
          await Fs.Filesystem.writeFile({ path: `${ARCH_DIR}/SpeseSmart-${y}.xlsx`, data: await blobToBase64(new Blob([xl], { type: XLSX_MIME })), directory: Fs.Directory.Documents, recursive: true });
          const it = yearItems(y);
          const arch = {
            app: 'spesesmart', kind: 'aggiornamento', version: 1, archive: +y, exportedAt: new Date().toISOString(),
            description: `Archivio ${y} di SpeseSmart: ${it.expenses.length} spese e ${it.incomes.length} entrate. Si aggiungono solo le voci del ${y} che mancano sul telefono, il resto non cambia. Procedere?`,
            categories: S.categories, accounts: S.accounts.map(a => ({ id: a.id, name: a.name })),
            cards: S.cards.map(c => ({ id: c.id, name: c.name, account: c.account, debitDay: c.debitDay, color: c.color })),
            expenses: it.expenses, incomes: it.incomes,
          };
          const w = await Fs.Filesystem.writeFile({ path: `${ARCH_DIR}/SpeseSmart-archivio-${y}.json`, data: JSON.stringify(arch), directory: Fs.Directory.Documents, encoding: Fs.Encoding.UTF8, recursive: true });
          Object.assign(st, { hash: h, savedAt: Date.now(), err: null, uri: w?.uri || null });
        } catch (e) { st.err = String(e?.message || e); ok = false; }
        changed = true;
      }
    } finally { archRunning = false; }
    if (changed) { saveRaw(); if (sheet.hidden && (UI.tab === 'home' || UI.tab === 'anno')) render(); else if (sheetCtx?.kind === 'settings') openSettings(); }
    return ok;
  }
  // asks before touching an expense or an income of a closed year
  function okClosed(dates, what) {
    const ys = [...new Set(dates.filter(Boolean).map(d => d.slice(0, 4)))].filter(closedYear);
    if (!ys.length) return true;
    return confirm(`${what} del ${ys.join(' e del ')}, un anno già chiuso e archiviato. Vuoi continuare? L'archivio del ${ys.join(' e del ')} si aggiornerà da solo.`);
  }

  // ---------- utilities ----------
  const $ = (s, el = document) => el.querySelector(s);
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => ymd(new Date());
  const daysIn = (y, m) => new Date(y, m, 0).getDate();
  const ymKey = (y, m) => `${y}-${pad(m)}`;
  const addMonth = (y, m, k) => { const t = y * 12 + (m - 1) + k; return [Math.floor(t / 12), (t % 12) + 1]; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const round2 = n => Math.round(n * 100) / 100;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // 1.234,56 always (Intl it-IT leaves 4-digit numbers without the thousands point)
  function fmtNum(n, dec = 2) {
    const v = Number(n) || 0;
    const [i, d] = Math.abs(v).toFixed(dec).split('.');
    const neg = v < 0 && /[1-9]/.test(i + (d || ''));
    return (neg ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (dec ? ',' + d : '');
  }
  const num2 = n => fmtNum(n, 2);
  const pctFmt = n => fmtNum(n, Number.isInteger(round2(Number(n) || 0)) ? 0 : 2) + '%';
  const eur = n => num2(n) + '\u00a0€';
  const axisNum = n => Number.isInteger(round2(n)) ? fmtNum(n, 0) : num2(n);
  const fmtDate = s => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
  const fmtDay = s => { const d = new Date(s + 'T12:00'); return `${DOW_FULL[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()].toLowerCase()}`; };
  function parseAmount(v) {
    let s = String(v).trim().replace(/[\s€]/g, '');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return round2(parseFloat(s));
  }
  const sum = arr => round2(arr.reduce((a, e) => a + e.amount, 0));
  const catOf = id => S.categories.find(c => c.id === id);
  const catName = id => catOf(id)?.name || 'Senza categoria';
  const catIcon = id => catOf(id)?.icon || '•';
  const isSpesa = e => !catOf(e.cat)?.notExpense;
  const inBudget = e => isSpesa(e) && catOf(e.cat)?.budget !== false;
  const byPrefix = p => S.expenses.filter(e => e.date.startsWith(p));
  const totalOf = p => sum(byPrefix(p).filter(isSpesa));
  const sortExp = arr => arr.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0));

  function payMethods() {
    return [
      ...S.accounts.map(a => ({ id: a.id, name: a.name, kind: a.kind === 'cassa' ? 'cassa' : 'conto' })),
      ...S.cards.map(c => ({ id: c.id, name: c.name, kind: 'carta' })),
      { id: 'contanti', name: 'Contanti', kind: 'contanti' },
    ];
  }
  const payName = id => payMethods().find(p => p.id === id)?.name || '';
  const payIcon = p => p.kind === 'carta' ? '💳' : p.kind === 'contanti' ? '💶' : p.kind === 'cassa' ? '💰' : '🏦';
  const accIcon = a => a.kind === 'cassa' ? '💰' : '🏦';
  const isCassa = id => S.accounts.some(a => a.id === id && a.kind === 'cassa');
  // destination of a transfer: one of the accounts, or an account not in the app
  const giroTo = e => (e.to && S.accounts.find(a => a.id === e.to)?.name) || 'altro conto';
  const internalGiro = e => !!e.to && S.accounts.some(a => a.id === e.to) && S.accounts.some(a => a.id === e.pay);
  const activeCats = () => S.categories.filter(c => !c.hidden && !c.legacy);

  // ---------- recurring ----------
  // a recurring payment recorded by hand (same description, same month) counts as paid
  function linkManualRecurring() {
    const t = todayStr(); const y = +t.slice(0, 4), m = +t.slice(5, 7); let changed = false;
    for (const r of S.recurring) {
      const d = (r.desc || '').trim().toLowerCase();
      if (!r.active || !r.start || !d) continue;
      for (const [yy, mm] of [addMonth(y, m, -1), [y, m]]) {
        const ym = ymKey(yy, mm); const key = `${r.id}|${ym}`;
        if (r.start > ym || S.generated[key]) continue;
        if (r.freq === 'annuale' && Number(r.month || 1) !== mm) continue;
        const e = S.expenses.find(x => !x.rec && x.date.startsWith(ym) && (x.desc || '').trim().toLowerCase().startsWith(d));
        if (e) { S.generated[key] = e.id; e.rec = r.id; e.manual = true; changed = true; }
      }
    }
    if (changed) saveRaw();
  }
  // nothing is added automatically: fixed payments and card instalments are reminders that you record yourself
  function runRecurring() { linkManualRecurring(); return []; }

  // ---------- card repayment plan (e.g. 6% of the residual + stamp duty + finance charge) ----------
  const planKey = (card, ym) => `plan:${card.id}|${ym}`;
  const planItems = card => S.expenses.filter(e => e.rec === 'plan:' + card.id);
  // month in which the instalment leaves the account (planFor = statement month, debited the month after)
  const planDebitYm = e => e.planFor ? ymKey(...addMonth(+e.planFor.slice(0, 4), +e.planFor.slice(5, 7), 1)) : e.date.slice(0, 7);
  const planQuotaOf = e => e.planQuota !== undefined ? Number(e.planQuota) || 0 : (e.planInt !== undefined ? 0 : e.amount);
  function planPaid(card) {
    const p = card.plan; if (!p) return 0;
    return round2(planItems(card).filter(e => planDebitYm(e) >= p.start).reduce((a, e) => a + planQuotaOf(e), 0));
  }
  function planRemaining(card) { const p = card.plan; return p ? round2(Math.max(0, Number(p.debt) - planPaid(card))) : 0; }
  function planQuota(card, remaining) {
    const p = card.plan; if (!p || remaining <= 0.004) return 0;
    const q = p.mode === 'fixed' ? Number(p.rata) || 0 : Math.max(remaining * (Number(p.pct) || 0) / 100, Number(p.minRata) || 0);
    return round2(Math.min(remaining, q));
  }
  // the finance charge changes every month: the last one you recorded is the best guess
  function planLastInt(card) {
    const last = planItems(card).filter(e => e.planInt !== undefined).sort((a, b) => a.date.localeCompare(b.date) || (a.ts || 0) - (b.ts || 0)).pop();
    return last ? Number(last.planInt) || 0 : Number(card.plan?.fee) || 0;
  }
  function planEstimate(card, remaining = planRemaining(card)) {
    const p = card.plan; if (!p) return null;
    const quota = planQuota(card, remaining); if (!quota) return null;
    const bollo = Number(p.bollo) || 0, int = planLastInt(card);
    return { quota, bollo, int, total: round2(quota + bollo + int) };
  }
  function planNext(card) {
    let [y, m] = card.plan.start.split('-').map(Number); let g = 0;
    while (S.generated[planKey(card, ymKey(y, m))] && g++ < 600) [y, m] = addMonth(y, m, 1);
    return ymKey(y, m);
  }
  function planInfo(card) {
    const p = card.plan; if (!p || !(p.debt > 0) || !p.start) return null;
    const remaining = planRemaining(card);
    let r = remaining, n = 0, in12 = null;
    while (r > 0.004 && n < 600) { const q = planQuota(card, r); if (q <= 0.004) break; r = round2(r - q); n++; if (n === 12) in12 = r; }
    const next = planNext(card); const ends = r <= 0.004 && n < 600;
    const [ny, nm] = next.split('-').map(Number);
    return { remaining, paid: round2(Number(p.debt) - remaining), next, est: planEstimate(card, remaining), n: ends ? n : null, last: ends && n ? ymKey(...addMonth(ny, nm, n - 1)) : null, in12: in12 ?? r, active: !!p.active };
  }
  // instalment expected in the card debit that follows statement month ym (not yet recorded or skipped)
  function planDue(card, ym) {
    const p = card.plan; if (!p || !p.active || !(p.debt > 0) || !p.start) return 0;
    const st = card.statements?.[ym]; if (st && isFinite(st.real) && st.real !== null) return 0;
    const dym = ymKey(...addMonth(+ym.slice(0, 4), +ym.slice(5, 7), 1));
    if (dym < p.start || S.generated[planKey(card, dym)]) return 0;
    return planEstimate(card)?.total || 0;
  }
  // reminders: fixed payments of this month (and last month's still open) and card instalments not yet recorded
  function duePayments() {
    const t = todayStr(); const y = +t.slice(0, 4), m = +t.slice(5, 7); const cur = ymKey(y, m);
    const out = [];
    for (const r of S.recurring) {
      if (!r.active || !r.start) continue;
      for (const [yy, mm] of [addMonth(y, m, -1), [y, m]]) {
        const ym = ymKey(yy, mm);
        if (r.start > ym) continue;
        if (r.freq === 'annuale' && Number(r.month || 1) !== mm) continue;
        if (S.generated[`${r.id}|${ym}`]) continue;
        const date = r.variable ? `${ym}-${pad(daysIn(yy, mm))}` : `${ym}-${pad(Math.min(Number(r.day) || 1, daysIn(yy, mm)))}`;
        if (ym < cur && !r.variable && date >= t) continue;
        out.push({ kind: 'rec', r, ym, date, amount: Number(r.amount) || 0, late: ym < cur || (!r.variable && date < t) });
      }
    }
    for (const card of S.cards) {
      const p = card.plan; if (!p || !p.active || !(p.debt > 0) || !p.start) continue;
      const next = planNext(card); if (next > cur) continue;
      const est = planEstimate(card); if (!est) continue;
      const [ny, nm] = next.split('-').map(Number);
      const date = `${next}-${pad(Math.min(Number(card.debitDay) || 15, daysIn(ny, nm)))}`;
      out.push({ kind: 'plan', card, ym: next, date, amount: est.total, est, late: date < t });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }
  function pendingRecurring(y, m, afterDay) {
    const out = [];
    for (const r of S.recurring) {
      if (!r.active || !r.start || r.start > ymKey(y, m)) continue;
      if (r.freq === 'annuale' && Number(r.month || 1) !== m) continue;
      if (S.generated[`${r.id}|${ymKey(y, m)}`]) continue;
      if (r.variable) { out.push({ ...r, date: `${ymKey(y, m)}-${pad(daysIn(y, m))}`, byEnd: true }); continue; }
      const day = Math.min(Number(r.day) || 1, daysIn(y, m));
      out.push({ ...r, date: `${ymKey(y, m)}-${pad(day)}`, late: day <= afterDay });
    }
    return out;
  }

  // ---------- cards & accounts ----------
  // purchases of month ym paid with the card; an opening balance for ym replaces what was spent before it was entered
  function statementComputed(card, ym) {
    const op = card.openings?.[ym];
    const list = S.expenses.filter(e => e.pay === card.id && (e.planFor ? e.planFor === ym : e.date.startsWith(ym) && (!op || (e.ts || 0) > op.ts)));
    return round2(sum(list) + (op ? Number(op.amount) || 0 : 0));
  }
  function statementAmount(card, ym) {
    const st = card.statements?.[ym];
    return st && isFinite(st.real) && st.real !== null ? round2(st.real) : statementComputed(card, ym);
  }
  function debitDate(card, ym) {
    const [y, m] = ym.split('-').map(Number); const [ny, nm] = addMonth(y, m, 1);
    return `${ymKey(ny, nm)}-${pad(Math.min(Number(card.debitDay) || 15, daysIn(ny, nm)))}`;
  }
  function cardStatus(card) {
    const t = todayStr(); const y = +t.slice(0, 4), m = +t.slice(5, 7);
    const cur = ymKey(y, m); const prev = ymKey(...addMonth(y, m, -1));
    const prevDate = debitDate(card, prev);
    return {
      cur, prev,
      curAmount: statementAmount(card, cur), curComputed: statementComputed(card, cur), curDebit: debitDate(card, cur),
      prevAmount: statementAmount(card, prev), prevComputed: statementComputed(card, prev), prevDebit: prevDate,
      prevDone: prevDate <= t, planCur: planDue(card, cur), planPrev: prevDate > t ? planDue(card, prev) : 0,
      pending: round2(statementAmount(card, cur) + planDue(card, cur) + (prevDate > t ? statementAmount(card, prev) + planDue(card, prev) : 0)),
    };
  }
  function lastBalance(acc) { return acc.balances.slice().sort((a, b) => a.ts - b.ts).pop() || null; }
  function accountCalc(acc) {
    const t = todayStr(); const y = +t.slice(0, 4), m = +t.slice(5, 7); const d = +t.slice(8, 10);
    const last = lastBalance(acc);
    const r = { last, after: 0, debitsPast: 0, pendingCards: [], pendingRec: [], stimato: null, fineMese: null };
    if (!last) return r;
    const afterBal = e => (e.rec && !e.manual ? e.date > last.date : (e.ts || 0) > last.ts);
    r.after = sum(S.expenses.filter(e => e.pay === acc.id && isSpesa(e) && afterBal(e)));
    r.inAfter = sum((S.incomes || []).filter(i => i.account === acc.id && (i.ts || 0) > last.ts));
    // transfers move money between two accounts: out of 'pay', into 'to'
    r.girOut = sum(S.expenses.filter(e => e.pay === acc.id && !isSpesa(e) && afterBal(e)));
    r.girIn = sum(S.expenses.filter(e => e.to === acc.id && e.pay !== acc.id && afterBal(e)));
    const endMonth = `${ymKey(y, m)}-${pad(daysIn(y, m))}`;
    for (const card of S.cards.filter(c => c.account === acc.id)) {
      for (let k = -3; k <= 0; k++) {
        const ym = ymKey(...addMonth(y, m, k));
        const dd = debitDate(card, ym); const amt = round2(statementAmount(card, ym) + planDue(card, ym));
        if (amt <= 0) continue;
        if (dd > last.date && dd <= t) r.debitsPast += amt;
        else if (dd > t && dd <= endMonth) r.pendingCards.push({ card: card.name, ym, date: dd, amount: amt });
      }
    }
    r.debitsPast = round2(r.debitsPast);
    r.pendingRec = pendingRecurring(y, m, d).filter(x => x.pay === acc.id);
    r.stimato = round2(last.amount - r.after - r.girOut - r.debitsPast + r.inAfter + r.girIn);
    r.fineMese = round2(r.stimato - r.pendingCards.reduce((a, x) => a + x.amount, 0) - r.pendingRec.reduce((a, x) => a + Number(x.amount), 0));
    return r;
  }

  // ---------- suggestions under a text field (Android's own drop-down is transparent and unreadable) ----------
  const acBox = (inputHtml, wrapStyle = '') => `<div class="ac-wrap" style="${wrapStyle}">${inputHtml}<div class="ac-list" hidden></div></div>`;
  function attachSuggest(input, source, onPick, onFocusAll = false) {
    const box = input?.parentElement?.querySelector('.ac-list'); if (!box) return;
    let items = [];
    const show = all => {
      const q = all ? '' : input.value.trim().toLowerCase();
      items = (q || all ? source(q) : []).slice(0, 7);
      if (!items.length || (!all && items.length === 1 && items[0].value.toLowerCase() === q)) { box.hidden = true; return; }
      box.innerHTML = items.map((x, i) => `<button type="button" data-ac="${i}">${x.icon ? `<span class="ac-i">${esc(x.icon)}</span>` : ''}<span class="ac-t">${esc(x.value)}</span>${x.sub ? `<span class="ac-sub">${esc(x.sub)}</span>` : ''}</button>`).join('');
      box.hidden = false;
    };
    input.addEventListener('input', () => show(false));
    input.addEventListener('focus', () => show(onFocusAll));
    input.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 180));
    box.addEventListener('pointerdown', ev => ev.preventDefault());
    box.addEventListener('click', ev => {
      const b = ev.target.closest('[data-ac]'); if (!b) return;
      ev.stopPropagation(); const x = items[+b.dataset.ac]; input.value = x.value; box.hidden = true; onPick?.(x);
    });
  }
  const textSource = list => q => { const a = list.filter(v => v.toLowerCase().startsWith(q)), b = list.filter(v => !v.toLowerCase().startsWith(q) && v.toLowerCase().includes(q)); return [...a, ...b].map(v => ({ value: v })); };

  // ---------- descriptions & shortcuts ----------
  function descIndex() {
    const m = new Map();
    for (const e of S.expenses) {
      if (!e.desc) continue;
      const k = e.desc.trim().toLowerCase();
      const v = m.get(k) || { desc: e.desc.trim(), count: 0, cat: null, pay: null, last: '' };
      v.count++;
      if (e.date >= v.last && !catOf(e.cat)?.legacy) { v.last = e.date; v.cat = e.cat; if (e.pay) v.pay = e.pay; }
      m.set(k, v);
    }
    return m;
  }
  function shortcuts() {
    const cut = ymd(new Date(Date.now() - 120 * 864e5));
    const recDescs = new Set(S.recurring.map(r => (r.desc || '').trim().toLowerCase()));
    const ok = e => !e.rec && isSpesa(e) && !catOf(e.cat)?.legacy && e.amount <= 50 && e.desc && !recDescs.has(e.desc.trim().toLowerCase());
    let pool = S.expenses.filter(e => ok(e) && e.date >= cut);
    if (pool.length < 15) pool = S.expenses.filter(ok);
    const g = new Map();
    for (const e of pool) {
      const k = `${e.desc.trim().toLowerCase()}|${e.amount}|${e.cat}`;
      const v = g.get(k) || { desc: e.desc.trim(), amount: e.amount, cat: e.cat, pay: null, n: 0, last: '' };
      v.n++; if (e.date >= v.last) { v.last = e.date; v.pay = e.pay; }
      g.set(k, v);
    }
    const perDesc = {};
    return [...g.values()].sort((a, b) => b.n - a.n)
      .filter(v => { const k = v.desc.toLowerCase(); perDesc[k] = (perDesc[k] || 0) + 1; return perDesc[k] <= 2; })
      .slice(0, 6);
  }

  // ---------- UI state ----------
  const now = new Date();
  const UI = {
    tab: 'home', y: now.getFullYear(), m: now.getMonth() + 1, day: null, mView: 'cal',
    year: now.getFullYear(), eY: now.getFullYear(), aView: 'elenco', fAmt: '', selMode: false, sel: new Set(), listIds: [], q: '', fCat: '', fPay: '', fMonth: '',
    gMode: 'mese', gY: now.getFullYear(), gM: now.getMonth() + 1, gSel: null, notice: null,
  };
  const view = $('#view');

  function render() {
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === UI.tab));
    const fn = { home: renderHome, mese: renderMese, anno: renderAnno, grafici: renderGrafici, conti: renderConti }[UI.tab];
    view.innerHTML = fn();
    if (UI.tab === 'anno' && UI.aView === 'elenco') renderAnnoList();
    if (UI.tab === 'grafici') bindCharts();
  }

  const itemHtml = (e, showDate) => {
    const c = catOf(e.cat);
    const sub = e.cat === 'giroconti' ? [showDate ? fmtDate(e.date) : '', `${payName(e.pay) || '?'} → ${giroTo(e)}`].filter(Boolean).join(' · ')
      : [showDate ? fmtDate(e.date) : '', c ? c.name : '', payName(e.pay)].filter(Boolean).join(' · ');
    return `<li class="item${isSpesa(e) ? '' : ' excluded'}" data-action="edit" data-id="${e.id}">
      <div class="ico" aria-hidden="true">${esc(catIcon(e.cat))}</div>
      <div class="grow"><div class="t">${esc(e.desc || catName(e.cat))}${e.rec && !e.manual ? '<span class="badge">auto</span>' : ''}</div><div class="s">${esc(sub)}</div></div>
      <div class="a">${eur(e.amount)}</div></li>`;
  };

  // ---------- HOME ----------
  function renderHome() {
    const t = todayStr(); const y = +t.slice(0, 4), m = +t.slice(5, 7), d = +t.slice(8, 10);
    const ym = ymKey(y, m);
    const monthTot = totalOf(ym);
    const budget = Number(S.settings.budget) || 0;
    const bSpent = sum(byPrefix(ym).filter(inBudget));
    const todayList = sortExp(byPrefix(t)).reverse();
    const todayTot = sum(todayList.filter(isSpesa));
    const proj = round2(monthTot / d * daysIn(y, m));
    let html = '';
    { const ae = autoEntries(); if (ae.length && !S.settings.autoReviewDone) html += `<div class="banner"><b>Controlla le spese inserite in automatico</b>Da ora l'app non aggiunge più niente da sola: ti ricorda le spese fisse e le registri tu. ${ae.length === 1 ? 'Una spesa era stata aggiunta' : `${ae.length} spese erano state aggiunte`} in automatico: tienile se sono giuste, altrimenti eliminale.
      <div class="btn-row"><button class="btn primary" data-action="auto-review">Controlla</button></div></div>`; }
    {
      const cyd = Object.entries(S.settings.closedYears || {}).sort((a, b) => a[0].localeCompare(b[0]));
      const errY = cyd.filter(([, st]) => st.err), newY = cyd.filter(([, st]) => !st.seen).map(([y]) => y);
      if (errY.length && archEnabled()) {
        html += `<div class="banner warn"><b>Archivio del ${errY.map(x => x[0]).join(' e del ')} non salvato</b>${esc(errY[0][1].err)}
          <div class="btn-row"><button class="btn" data-action="arch-now">Riprova</button>${errY.map(([y]) => `<button class="btn" data-action="excel-y" data-id="${y}">Excel ${y}</button>`).join('')}</div></div>`;
      } else if (newY.length) {
        const ys = newY.join(' e il '); const saved = newY.every(y => S.settings.closedYears[y].savedAt);
        html += `<div class="banner"><b>Il ${ys} è chiuso</b>${archEnabled() ? (saved ? `Ho salvato l'Excel e l'archivio del ${ys} nella cartella <span style="font-weight:600">Documents/SpeseSmart/Archivio</span>.` : `Sto salvando l'Excel e l'archivio del ${ys} nella cartella Documents/SpeseSmart/Archivio…`) : `Scarica l'Excel del ${ys} per conservarlo.`}
          I dati restano nell'app: li trovi in Mese, Anno e Grafici con la freccia ‹. Se modifichi qualcosa del ${ys}, l'app ti chiede conferma${archEnabled() ? ' e aggiorna l\'archivio da sola' : ''}.
          <div class="btn-row">${!archEnabled() ? newY.map(y => `<button class="btn" data-action="excel-y" data-id="${y}">Excel ${y}</button>`).join('') : ''}<button class="btn primary" data-action="year-ok">Ok</button></div></div>`;
      }
    }
    if (!S.expenses.length) {
      html += `<div class="banner"><b>Benvenuto in SpeseSmart</b>Importa il file dei dati iniziali (spese 2026, conti, carte e abbonamenti) oppure inizia ad aggiungere spese con il tasto +.
        <div class="btn-row"><button class="btn primary" data-action="import">Importa dati iniziali</button></div></div>`;
    } else {
      const lb = Math.max(S.settings.lastBackup || 0, autoEnabled() && !S.settings.autoBackupError ? (S.settings.autoBackupAt || 0) : 0) || null;
      const days = lb ? Math.floor((Date.now() - lb) / 864e5) : null;
      if (autoEnabled() && S.settings.autoBackupError) {
        html += `<div class="banner warn"><b>Backup automatico non riuscito</b>${esc(S.settings.autoBackupError)}
          <div class="btn-row"><button class="btn" data-action="auto-now">Riprova</button><button class="btn" data-action="backup">Backup manuale</button></div></div>`;
      } else if (days === null || days >= 14) {
        html += `<div class="banner warn"><b>${days === null ? 'Nessun backup ancora' : `Ultimo backup ${days} giorni fa`}</b>I dati vivono solo su questo telefono: salva un backup su Drive ogni tanto.
          <div class="btn-row"><button class="btn" data-action="backup">Fai il backup ora</button></div></div>`;
      }
    }
    html += `<div class="card">
      <div class="row between"><div class="muted small">${MESI[m - 1]} ${y}</div>${budget ? `<div class="muted small">Budget ${eur(budget)}</div>` : ''}</div>
      <div class="hero num">${eur(monthTot)}</div>
      ${budget ? `<div class="progress${bSpent > budget ? ' over' : ''}" role="img" aria-label="Budget usato ${Math.round(bSpent / budget * 100)}%"><div style="width:${Math.min(100, bSpent / budget * 100)}%"></div></div>
      <div class="small muted" style="margin-top:6px">${bSpent > budget ? `Budget superato di ${eur(bSpent - budget)}` : `Restano ${eur(budget - bSpent)} di budget`}</div>` : ''}
      <div class="kpis">
        <div class="kpi"><div class="l">Oggi</div><div class="v">${eur(todayTot)}</div></div>
        <div class="kpi"><div class="l">Media/giorno</div><div class="v">${eur(round2(monthTot / d))}</div></div>
        <div class="kpi"><div class="l">Proiezione mese</div><div class="v">${eur(proj)}</div></div>
      </div></div>`;
    const sc = shortcuts();
    if (sc.length) {
      html += `<div class="card"><h2>Inserimento rapido</h2><div class="quick">
        ${sc.map((s, i) => `<button data-action="quick" data-i="${i}"><span class="q1">${esc(catIcon(s.cat))} ${esc(s.desc)}</span><span class="q2">${num2(s.amount)}</span></button>`).join('')}
      </div><div class="tiny muted" style="margin-top:8px">Un tocco aggiunge la spesa a oggi. Si aggiornano da sole con le spese più frequenti.</div></div>`;
    }
    const due = duePayments();
    if (due.length) {
      html += `<div class="card"><h2>In arrivo e da registrare</h2><ul class="list">${due.map(x => {
        const title = x.kind === 'plan' ? `Rata ${x.card.name}` : x.r.desc;
        const icon = x.kind === 'plan' ? cardIcon(x.card, 24) : esc(catIcon(x.r.cat));
        const when = x.kind === 'rec' && x.r.variable ? `${MESI[+x.ym.slice(5) - 1]}, giorno variabile` : `il ${fmtDate(x.date).slice(0, 5)}`;
        const where = x.kind === 'plan' ? 'con l\'addebito carta' : payName(x.r.pay);
        const detail = x.kind === 'plan' ? `<div class="tiny muted">quota ${eur(x.est.quota)} + bollo ${eur(x.est.bollo)} + interessi ~${eur(x.est.int)}</div>` : '';
        const act = x.kind === 'plan' ? `data-action="plan-pay" data-id="${x.card.id}"` : `data-action="rec-pay" data-id="${x.r.id}"`;
        const skip = x.kind === 'plan' ? `data-action="plan-skip" data-id="${x.card.id}"` : `data-action="rec-skip" data-id="${x.r.id}"`;
        return `<li class="item due"><div class="ico">${icon}</div>
          <div class="grow"><div class="t">${esc(title)}</div><div class="s">${when} · ${esc(where)}</div>${x.late ? '<div class="tiny neg">Non ancora registrata</div>' : ''}${detail}</div>
          <div class="due-r"><div class="a">~${eur(x.amount)}</div><div class="due-b"><button class="lnk" ${skip} data-ym="${x.ym}">Salta</button><button class="btn primary sm" ${act} data-ym="${x.ym}">Registra</button></div></div></li>`;
      }).join('')}</ul>
        <div class="tiny muted" style="margin-top:6px">Non si registrano da sole: tocca "Registra" quando passano e correggi data e importo. Se la registri a mano con la stessa descrizione, sparisce da qui. "Salta" se questo mese non c'è.</div></div>`;
    }
    html += `<div class="card"><h2>${fmtDay(t)}</h2>${todayList.length ? `<ul class="list">${todayList.map(e => itemHtml(e)).join('')}</ul>` : '<div class="empty">Nessuna spesa oggi</div>'}</div>`;
    const recent = sortExp(S.expenses.filter(e => e.date < t && e.date >= ymd(new Date(Date.now() - 7 * 864e5)))).reverse().slice(0, 8);
    if (recent.length) html += `<div class="card"><h2>Ultimi giorni</h2><ul class="list">${recent.map(e => itemHtml(e, true)).join('')}</ul></div>`;
    if (S.cards.length) {
      html += `<div class="card"><h2>Carte di credito</h2><ul class="list">${S.cards.map(c => {
        const st = cardStatus(c);
        return `<li class="item" data-action="tab" data-tab="conti"><div class="ico">${cardIcon(c, 24)}</div><div class="grow"><div class="t">${esc(c.name)}</div>
          <div class="s">${MESI[+st.cur.slice(5) - 1]}: addebito il ${fmtDate(st.curDebit)}</div></div><div class="a">${eur(st.curAmount)}</div></li>`;
      }).join('')}</ul></div>`;
    }
    return html;
  }

  // ---------- MESE ----------
  function catTotals(list) {
    const map = new Map();
    for (const e of list) map.set(e.cat, round2((map.get(e.cat) || 0) + e.amount));
    return [...map.entries()].map(([cat, v]) => ({ cat, v })).sort((a, b) => b.v - a.v);
  }
  function sheetCats(list) {
    const used = new Set(list.map(e => e.cat));
    return S.categories.filter(c => (!c.hidden && !c.legacy && !c.notExpense) || used.has(c.id));
  }
  function renderMese() {
    const { y, m } = UI; const ym = ymKey(y, m); const t = todayStr();
    const list = sortExp(byPrefix(ym));
    const tot = sum(list.filter(isSpesa));
    let html = `<div class="switcher"><button data-action="m-prev" aria-label="Mese precedente">‹</button><div class="lbl">${MESI[m - 1]} ${y}</div><button data-action="m-next" aria-label="Mese successivo">›</button></div>
      <div class="seg"><button class="${UI.mView === 'cal' ? 'on' : ''}" data-action="m-view" data-v="cal">Calendario</button><button class="${UI.mView === 'foglio' ? 'on' : ''}" data-action="m-view" data-v="foglio">Foglio</button></div>`;
    const dayTot = {};
    for (const e of list) if (isSpesa(e)) dayTot[+e.date.slice(8)] = round2((dayTot[+e.date.slice(8)] || 0) + e.amount);
    const nd = daysIn(y, m);
    if (UI.mView === 'cal') {
      const max = Math.max(0, ...Object.values(dayTot));
      const off = (new Date(y, m - 1, 1).getDay() + 6) % 7;
      let cells = DOW.map(d => `<div class="dow">${d}</div>`).join('');
      for (let i = 0; i < off; i++) cells += '<div class="d pad"></div>';
      for (let d = 1; d <= nd; d++) {
        const ds = `${ym}-${pad(d)}`; const v = dayTot[d] || 0;
        const wd = new Date(y, m - 1, d).getDay();
        const a = v > 0 && max > 0 ? (0.1 + 0.45 * Math.pow(v / max, 0.55)).toFixed(2) : 0;
        const cls = ['d', wd === 0 || wd === 6 ? 'we' : '', ds === t ? 'today' : '', UI.day === d ? 'sel' : '', ds > t ? 'future' : ''].join(' ');
        cells += `<button class="${cls}" data-action="day" data-d="${d}" style="${a ? `background:rgba(var(--heat),${a})` : ''}" aria-label="${d} ${MESI[m - 1]}: ${eur(v)}">
          <span class="n">${d}</span><span class="v${num2(v).length > 8 ? ' l9' : num2(v).length > 6 ? ' l8' : ''}">${v ? num2(v) : ''}</span></button>`;
      }
      html += `<div class="card"><div class="cal">${cells}</div>
        <div class="heat-note"><i style="background:rgba(var(--heat),.12)"></i>poco <i style="background:rgba(var(--heat),.55)"></i>tanto · tocca un giorno per il dettaglio</div></div>`;
      if (UI.day) {
        const ds = `${ym}-${pad(UI.day)}`; const dl = list.filter(e => e.date === ds);
        html += `<div class="card"><div class="row between"><h2 style="margin:0">${fmtDay(ds)}</h2><b class="num">${eur(sum(dl.filter(isSpesa)))}</b></div>
          ${dl.length ? `<ul class="list">${dl.map(e => itemHtml(e)).join('')}</ul>` : '<div class="empty">Nessuna spesa</div>'}
          <button class="btn block" style="margin-top:8px" data-action="add-day" data-date="${ds}">+ Aggiungi spesa in questo giorno</button></div>`;
      }
    } else {
      const cats = sheetCats(list);
      const cell = {};
      for (const e of list) { const k = `${+e.date.slice(8)}|${e.cat}`; cell[k] = round2((cell[k] || 0) + e.amount); }
      let rows = '';
      for (let d = 1; d <= nd; d++) {
        const wd = new Date(y, m - 1, d).getDay();
        rows += `<tr class="${wd === 0 || wd === 6 ? 'we' : ''}"><td>${d} ${DOW[(wd + 6) % 7]}</td>${cats.map(c => { const v = cell[`${d}|${c.id}`] || 0; return `<td class="${v ? '' : 'zero'}">${v ? num2(v) : '–'}</td>`; }).join('')}<td class="tcol">${dayTot[d] ? num2(dayTot[d]) : '–'}</td></tr>`;
      }
      const ct = Object.fromEntries(catTotals(list).map(x => [x.cat, x.v]));
      rows += `<tr class="tot"><td>Totale</td>${cats.map(c => `<td>${num2(ct[c.id] || 0)}</td>`).join('')}<td>${num2(tot)}</td></tr>`;
      html += `<div class="table-wrap"><table class="grid"><thead><tr><th>Giorno</th>${cats.map(c => `<th>${esc(c.icon)}<br>${esc(c.name)}${c.notExpense ? ' (escl.)' : ''}</th>`).join('')}<th>Totale</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="tiny muted" style="margin:6px 2px 12px">Come il foglio Excel: giorni in riga, categorie in colonna. Scorri in orizzontale.</div>`;
    }
    // month totals
    const [py, pm] = [y - 1, m]; const prevTot = totalOf(ymKey(py, pm));
    const ctl = catTotals(list.filter(isSpesa)); const maxC = ctl[0]?.v || 1;
    const excl = list.filter(e => !isSpesa(e));
    const delta = prevTot ? (tot - prevTot) / prevTot * 100 : null;
    html += `<div class="card"><div class="row between"><h2 style="margin:0">Totale ${MESI[m - 1].toLowerCase()}</h2><span class="hero num" style="font-size:24px">${eur(tot)}</span></div>
      <div class="small muted" style="margin:4px 0 8px">${list.filter(isSpesa).length} spese${prevTot ? ` · ${MESI[m - 1]} ${py}: ${eur(prevTot)} <span class="${delta > 0 ? 'delta-up' : 'delta-down'}">(${delta > 0 ? '+' : ''}${Math.round(delta)}%)</span>` : ''}</div>
      ${ctl.length ? `<ul class="cats">${ctl.map(x => `<li><div class="row between"><span>${esc(catIcon(x.cat))} ${esc(catName(x.cat))}</span><b class="num">${eur(x.v)}</b></div><div class="bar"><div style="width:${x.v / maxC * 100}%"></div></div></li>`).join('')}</ul>` : '<div class="empty">Nessuna spesa nel mese</div>'}
      ${excl.length ? `<div class="small muted" style="margin-top:8px">Esclusi dai totali (giroconti): ${eur(sum(excl))}</div>` : ''}</div>`;
    return html;
  }

  // ---------- ANNO ----------
  function renderAnno() {
    const y = UI.year;
    let html = `<div class="switcher"><button data-action="a-prev" aria-label="Anno precedente">‹</button><div class="lbl">Spese ${y}</div><button data-action="a-next" aria-label="Anno successivo">›</button></div>
      <div class="seg"><button class="${UI.aView === 'elenco' ? 'on' : ''}" data-action="a-view" data-v="elenco">Elenco</button><button class="${UI.aView === 'riepilogo' ? 'on' : ''}" data-action="a-view" data-v="riepilogo">Riepilogo</button><button class="${UI.aView === 'bilancio' ? 'on' : ''}" data-action="a-view" data-v="bilancio">Entrate/Spese</button></div>${closedYear(y) ? `<div class="tiny muted" style="margin:-4px 4px 10px">🔒 Anno chiuso${S.settings.closedYears[y].savedAt ? ` · archiviato il ${fmtDate(ymd(new Date(S.settings.closedYears[y].savedAt)))} in Documents/SpeseSmart/Archivio` : ''}</div>` : ''}`;
    if (UI.aView === 'bilancio') return html + renderBilancio(y);
    if (UI.aView === 'elenco') {
      const pm = payMethods();
      html += `<div class="filters">
        <input class="inp full" type="search" id="f-q" placeholder="Cerca descrizione o importo" value="${esc(UI.q)}">
        <select class="inp" id="f-month"><option value="">Tutti i mesi</option>${MESI.map((n, i) => `<option value="${pad(i + 1)}" ${UI.fMonth === pad(i + 1) ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <select class="inp" id="f-cat"><option value="">Tutte le categorie</option>${S.categories.map(c => `<option value="${c.id}" ${UI.fCat === c.id ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('')}</select>
        <select class="inp" id="f-pay"><option value="">Tutti i pagamenti</option>${pm.map(p => `<option value="${p.id}" ${UI.fPay === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
        <input class="inp" id="f-amt" inputmode="text" placeholder="Importo: 50, 10-100, >200" value="${esc(UI.fAmt)}">
      </div>
      <div class="row between" style="margin:0 4px 8px"><button class="btn sm${UI.selMode ? ' primary' : ''}" data-action="sel-mode">${UI.selMode ? 'Fine selezione' : '☑️ Seleziona più spese'}</button>${UI.q || UI.fMonth || UI.fCat || UI.fPay || UI.fAmt ? '<button class="lnk" data-action="f-clear">Togli i filtri</button>' : ''}</div>
      <div class="card" style="padding:4px 12px 8px"><div id="anno-list"></div></div>`;
    } else {
      const list = byPrefix(String(y));
      const cats = sheetCats(list);
      const cell = {}; const mt = {};
      for (const e of list) { const mm = +e.date.slice(5, 7); const k = `${mm}|${e.cat}`; cell[k] = round2((cell[k] || 0) + e.amount); if (isSpesa(e)) mt[mm] = round2((mt[mm] || 0) + e.amount); }
      const ct = Object.fromEntries(catTotals(list).map(x => [x.cat, x.v]));
      const tot = sum(list.filter(isSpesa));
      const monthsWith = Object.keys(mt).length || 1;
      let rows = '';
      for (let mm = 1; mm <= 12; mm++) rows += `<tr><td>${MESI[mm - 1]}</td>${cats.map(c => { const v = cell[`${mm}|${c.id}`] || 0; return `<td class="${v ? '' : 'zero'}">${v ? num2(v) : '–'}</td>`; }).join('')}<td class="tcol">${mt[mm] ? num2(mt[mm]) : '–'}</td></tr>`;
      rows += `<tr><td>Media mese</td>${cats.map(c => `<td>${num2((ct[c.id] || 0) / monthsWith)}</td>`).join('')}<td class="tcol">${num2(tot / monthsWith)}</td></tr>`;
      rows += `<tr class="tot"><td>Totale ${y}</td>${cats.map(c => `<td>${num2(ct[c.id] || 0)}</td>`).join('')}<td>${num2(tot)}</td></tr>`;
      html += `<div class="card"><div class="row between"><h2 style="margin:0">Totale ${y}</h2><span class="hero num" style="font-size:24px">${eur(tot)}</span></div>
        <div class="small muted">${list.filter(isSpesa).length} spese · media ${eur(tot / monthsWith)} al mese (su ${monthsWith} mesi con spese)</div></div>
        <div class="table-wrap"><table class="grid"><thead><tr><th>Mese</th>${cats.map(c => `<th>${esc(c.icon)}<br>${esc(c.name)}${c.notExpense ? ' (escl.)' : ''}</th>`).join('')}<th>Totale</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    }
    return html;
  }
  function renderBilancio(y) {
    const t = todayStr(); const allInc = (S.incomes || []).filter(i => i.date.startsWith(String(y)));
    const inc = allInc.filter(i => !i.transfer);
    const trIn = sum(allInc.filter(i => i.transfer));
    const trOut = sum(byPrefix(String(y)).filter(e => catOf(e.cat)?.notExpense && !internalGiro(e)));
    const trNet = round2(trIn - trOut);
    const rows = []; let run = 0;
    for (let m = 1; m <= 12; m++) {
      const ym = ymKey(y, m);
      const e = totalOf(ym); const i = sum(inc.filter(x => x.date.startsWith(ym)));
      const future = ym > t.slice(0, 7);
      if (!future || e || i) run = round2(run + i - e);
      rows.push({ m, e, i, d: round2(i - e), run, future: future && !e && !i });
    }
    const E = round2(rows.reduce((a, r) => a + r.e, 0)), I = round2(rows.reduce((a, r) => a + r.i, 0)), Dd = round2(I - E);
    const byGroup = new Map(); for (const x of inc) byGroup.set(x.group, round2((byGroup.get(x.group) || 0) + x.amount));
    const sign = v => v > 0 ? 'delta-down' : v < 0 ? 'delta-up' : '';
    const fmtS = v => (v > 0 ? '+' : v < 0 ? '−' : '') + eur(Math.abs(v));
    let html = `<div class="card"><div class="muted small">Differenza ${y} (entrate − spese)</div><div class="hero num ${sign(Dd)}">${fmtS(Dd)}</div>
      <div class="acc-lines"><div><span>Entrate</span><b class="num delta-down">+${eur(I)}</b></div>
      ${[...byGroup].map(([g, v]) => `<div class="tiny muted" style="padding-left:10px"><span>${esc(g)}</span><span class="num">${eur(v)}</span></div>`).join('')}
      <div><span>Spese</span><b class="num delta-up">−${eur(E)}</b></div></div>
      <div class="tiny muted" style="margin-top:6px">Entrate per data di accredito, spese per data della spesa. I giroconti non contano.</div></div>
      ${trIn || trOut ? `<div class="card"><div class="row between"><b>Giroconti netti tra i conti</b><b class="num ${sign(trNet)}">${fmtS(trNet)}</b></div>
        <div class="acc-lines"><div><span>Arrivati dagli altri conti</span><span class="num">+${eur(trIn)}</span></div><div><span>Mandati agli altri conti</span><span class="num">−${eur(trOut)}</span></div></div>
        <div class="tiny muted" style="margin-top:6px">Soldi tuoi spostati con conti che non sono nell'app: non sono entrate né spese. I giroconti tra i conti dell'app si annullano e non compaiono qui. ${trNet > 0 ? 'Il saldo positivo è la parte di spese coperta con i risparmi degli altri conti.' : ''}</div></div>` : ''}`;
    html += `<div class="table-wrap"><table class="grid"><thead><tr><th>Mese</th><th>Entrate</th><th>Spese</th><th>Differenza</th><th>Progressivo</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${MESI[r.m - 1]}</td><td class="${r.i ? '' : 'zero'}">${r.i ? num2(r.i) : '–'}</td><td class="${r.e ? '' : 'zero'}">${r.e ? num2(r.e) : '–'}</td>
        <td class="${r.future ? 'zero' : sign(r.d)}">${r.future ? '–' : (r.d > 0 ? '+' : '') + num2(r.d)}</td><td class="tcol ${r.future ? 'zero' : sign(r.run)}">${r.future ? '–' : num2(r.run)}</td></tr>`).join('')}
      <tr class="tot"><td>Totale</td><td>${num2(I)}</td><td>${num2(E)}</td><td>${(Dd > 0 ? '+' : '') + num2(Dd)}</td><td></td></tr></tbody></table></div>
      ${!inc.length ? '<div class="tiny muted" style="margin:8px 4px">Nessuna entrata registrata per quest\'anno: aggiungile da Conti → Entrate.</div>' : ''}`;
    return html;
  }
  // "50" exact, "10-100" range, ">200" or "<20"
  function amountFilter(txt) {
    const t = (txt || '').replace(/\s|€/g, ''); if (!t) return null;
    let m;
    if ((m = t.match(/^([<>])=?(.+)$/))) { const v = parseAmount(m[2]); if (!isFinite(v)) return null; return m[1] === '>' ? a => a >= v - 0.004 : a => a <= v + 0.004; }
    if ((m = t.match(/^(.+?)-(.+)$/))) { const a1 = parseAmount(m[1]), a2 = parseAmount(m[2]); if (!isFinite(a1) || !isFinite(a2)) return null; return a => a >= Math.min(a1, a2) - 0.004 && a <= Math.max(a1, a2) + 0.004; }
    const v = parseAmount(t); if (!isFinite(v)) return null; return a => Math.abs(a - v) < 0.005;
  }
  function openBulk(kind) {
    const sel = S.expenses.filter(e => UI.sel.has(e.id)); if (!sel.length) return;
    const head = t => `<div class="sheet-h"><h2>${t} · ${sel.length} spese</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>`;
    if (kind === 'del') {
      if (!okClosed(sel.map(e => e.date), `Stai eliminando ${sel.length} spese`) || !confirm(`Eliminare ${sel.length} spese per ${eur(sum(sel))}? Restano nel cestino per 30 giorni.`)) return;
      const ids = sel.map(e => e.id); trashExpenses(ids); UI.sel.clear(); save(); render();
      toast(`Eliminate ${ids.length} spese`, 'Annulla', () => undoDelete(ids)); return;
    }
    if (kind === 'cat') openSheet(`${head('Cambia categoria')}<div class="chips">${S.categories.filter(c => !c.legacy && c.id !== 'giroconti').map(c => `<button class="chip" data-action="bulk-apply" data-v="cat" data-id="${c.id}">${esc(c.icon)} ${esc(c.name)}</button>`).join('')}</div>`, { kind: 'bulk' });
    if (kind === 'pay') openSheet(`${head('Cambia pagamento')}<div class="chips">${payMethods().map(p => `<button class="chip" data-action="bulk-apply" data-v="pay" data-id="${p.id}">${payIcon(p)} ${esc(p.name)}</button>`).join('')}</div>`, { kind: 'bulk' });
    if (kind === 'date') openSheet(`${head('Sposta a un altro giorno')}<label class="fld"><span>Nuova data</span><input class="inp" type="date" id="bulk-date" value="${sel[0].date}"></label>
      <div class="sheet-actions"><button class="btn primary" data-action="bulk-apply" data-v="date">Sposta</button></div>`, { kind: 'bulk' });
  }
  function applyBulk(field, value) {
    const sel = S.expenses.filter(e => UI.sel.has(e.id)); if (!sel.length) return;
    if (field === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) { toast('Data non valida'); return; }
    if (!okClosed([...sel.map(e => e.date), field === 'date' ? value : null], `Stai cambiando ${sel.length} spese`)) return;
    const before = sel.map(e => ({ e, v: e[field] }));
    for (const e of sel) e[field] = value;
    save(); closeSheet(); render();
    const lbl = field === 'cat' ? `categoria ${catName(value)}` : field === 'pay' ? `pagamento ${payName(value)}` : `data ${fmtDate(value)}`;
    toast(`${sel.length} spese: ${lbl}`, 'Annulla', () => { for (const b of before) b.e[field] = b.v; save(); render(); });
  }
  function renderAnnoList() {
    const box = $('#anno-list'); if (!box) return;
    const q = UI.q.trim().toLowerCase();
    let list = byPrefix(String(UI.year));
    if (UI.fMonth) list = list.filter(e => e.date.slice(5, 7) === UI.fMonth);
    if (UI.fCat) list = list.filter(e => e.cat === UI.fCat);
    if (UI.fPay) list = list.filter(e => e.pay === UI.fPay);
    if (q) list = list.filter(e => (e.desc || '').toLowerCase().includes(q) || num2(e.amount).includes(q) || catName(e.cat).toLowerCase().includes(q));
    const af = amountFilter(UI.fAmt); if (af) list = list.filter(e => af(e.amount));
    sortExp(list).reverse();
    UI.listIds = list.map(e => e.id);
    for (const id of [...UI.sel]) if (!S.expenses.some(e => e.id === id)) UI.sel.delete(id);
    if (!list.length) { box.innerHTML = '<div class="empty">Nessuna spesa trovata</div>'; return; }
    let html = `<div class="row between small" style="padding:10px 2px 2px"><span class="muted">${list.length} spese</span><b class="num">Totale ${eur(sum(list.filter(isSpesa)))}</b></div>`;
    if (UI.selMode) {
      const sel = S.expenses.filter(e => UI.sel.has(e.id));
      html += `<div class="sel-bar"><div class="row between"><b>${sel.length} selezionate${sel.length ? ` · ${eur(sum(sel))}` : ''}</b><span><button class="lnk" data-action="sel-all">Tutte (${list.length})</button><button class="lnk" data-action="sel-none">Nessuna</button></span></div>
        ${sel.length ? `<div class="sel-actions"><button class="btn sm" data-action="bulk" data-v="cat">Categoria</button><button class="btn sm" data-action="bulk" data-v="pay">Pagamento</button><button class="btn sm" data-action="bulk" data-v="date">Data</button><button class="btn sm danger" data-action="bulk" data-v="del">Elimina</button></div>` : '<div class="tiny muted">Tocca le spese da cambiare insieme.</div>'}</div>`;
    }
    const row = e => UI.selMode ? itemHtml(e, true).replace('data-action="edit"', 'data-action="sel-toggle"').replace('<div class="ico"', `<span class="selbox${UI.sel.has(e.id) ? ' on' : ''}" aria-hidden="true">${UI.sel.has(e.id) ? '✓' : ''}</span><div class="ico"`) : itemHtml(e, true);
    let curM = null; let buf = [];
    const flush = () => { if (!buf.length) return; const mm = +buf[0].date.slice(5, 7); html += `<div class="group-h"><span>${MESI[mm - 1]}</span><span class="num">${eur(sum(buf.filter(isSpesa)))}</span></div><ul class="list">${buf.map(row).join('')}</ul>`; buf = []; };
    for (const e of list) { const mm = e.date.slice(5, 7); if (mm !== curM) { flush(); curM = mm; } buf.push(e); }
    flush();
    box.innerHTML = html;
  }

  // ---------- GRAFICI ----------
  function arcPath(cx, cy, r0, r1, a0, a1) {
    const p = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
    return `M${x0.toFixed(2)},${y0.toFixed(2)}A${r1},${r1} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)}L${x2.toFixed(2)},${y2.toFixed(2)}A${r0},${r0} 0 ${large} 0 ${x3.toFixed(2)},${y3.toFixed(2)}Z`;
  }
  function donutData(list) {
    const ct = catTotals(list.filter(isSpesa));
    const top = ct.slice(0, 7).map((x, i) => ({ name: catName(x.cat), icon: catIcon(x.cat), v: x.v, color: SERIES[i] }));
    const rest = ct.slice(7);
    if (rest.length) top.push({ name: `Altre ${rest.length} categorie`, icon: '…', v: round2(rest.reduce((a, x) => a + x.v, 0)), color: OTHER, rest });
    return { slices: top, all: ct };
  }
  function renderGrafici() {
    const isM = UI.gMode === 'mese';
    const prefix = isM ? ymKey(UI.gY, UI.gM) : String(UI.gY);
    const label = isM ? `${MESI[UI.gM - 1]} ${UI.gY}` : String(UI.gY);
    const list = byPrefix(prefix);
    const tot = sum(list.filter(isSpesa));
    const { slices, all } = donutData(list);
    let html = `<div class="seg"><button class="${isM ? 'on' : ''}" data-action="g-mode" data-v="mese">Mese</button><button class="${!isM ? 'on' : ''}" data-action="g-mode" data-v="anno">Anno</button></div>
      <div class="switcher"><button data-action="g-prev" aria-label="Precedente">‹</button><div class="lbl">${label}</div><button data-action="g-next" aria-label="Successivo">›</button></div>`;
    // donut
    let svg = '';
    if (tot > 0) {
      let a = 0; const cx = 100, cy = 100;
      slices.forEach((s, i) => {
        const a1 = a + s.v / tot * Math.PI * 2;
        const dim = UI.gSel !== null && UI.gSel !== i ? ' opacity="0.35"' : '';
        if (slices.length === 1) {
          svg += `<path data-i="${i}" d="${arcPath(cx, cy, 60, 94, 0, Math.PI)}" fill="${s.color}"/><path data-i="${i}" d="${arcPath(cx, cy, 60, 94, Math.PI, Math.PI * 2 - 0.0001)}" fill="${s.color}"/>`;
        } else {
          svg += `<path data-i="${i}" d="${arcPath(cx, cy, 60, 94, a, a1)}" fill="${s.color}" stroke="var(--surface)" stroke-width="2"${dim}/>`;
        }
        a = a1;
      });
      const sel = UI.gSel !== null ? slices[UI.gSel] : null;
      svg += `<text x="100" y="94" text-anchor="middle" fill="var(--text-2)" font-size="11">${esc(sel ? sel.name : 'Totale')}</text>
        <text x="100" y="116" text-anchor="middle" fill="var(--text)" font-size="17" font-weight="700">${esc(eur(sel ? sel.v : tot))}</text>`;
    }
    html += `<div class="card"><h2>Spese per categoria</h2>${tot > 0 ? `<div class="donut-wrap chart-box" id="donut-box">
        <svg viewBox="0 0 200 200" role="img" aria-label="Grafico a torta delle spese per categoria, ${esc(label)}">${svg}</svg>
        <ul class="legend">${slices.map((s, i) => `<li data-action="g-sel" data-i="${i}" class="${UI.gSel === i ? 'on' : ''}"><span class="sw" style="background:${s.color}"></span><span class="grow">${esc(s.icon)} ${esc(s.name)}</span><span class="pct">${(s.v / tot * 100).toLocaleString('it-IT', { maximumFractionDigits: 1 })}%</span><span class="amt">${eur(s.v)}</span></li>`).join('')}</ul>
      </div>
      ${all.length > 7 ? `<details style="margin-top:10px"><summary class="small muted">Tutte le ${all.length} categorie</summary><ul class="cats" style="margin-top:6px">${all.map(x => `<li><div class="row between"><span>${esc(catIcon(x.cat))} ${esc(catName(x.cat))}</span><b class="num">${eur(x.v)}</b></div><div class="bar"><div style="width:${x.v / all[0].v * 100}%"></div></div></li>`).join('')}</ul></details>` : ''}`
      : '<div class="empty">Nessuna spesa nel periodo</div>'}</div>`;
    // monthly bars
    const y = UI.gY;
    const cur = [], prev = [];
    for (let mm = 1; mm <= 12; mm++) { cur.push(totalOf(ymKey(y, mm))); prev.push(totalOf(ymKey(y - 1, mm))); }
    const hasPrev = prev.some(v => v > 0);
    html += `<div class="card"><h2>Andamento mensile ${y}</h2>
      <div class="chart-legend"><span><i style="background:var(--s1)"></i>${y}</span>${hasPrev ? `<span><i style="background:var(--s8)"></i>${y - 1}</span>` : ''}</div>
      <div class="chart-box" id="bars-box">${barsSvg(cur, hasPrev ? prev : null, y)}</div>
      <details style="margin-top:8px"><summary class="small muted">Vedi come tabella</summary>
        <div class="table-wrap" style="margin-top:6px"><table class="grid"><thead><tr><th>Mese</th><th>${y}</th>${hasPrev ? `<th>${y - 1}</th>` : ''}</tr></thead><tbody>
        ${cur.map((v, i) => `<tr><td>${MESI[i]}</td><td>${num2(v)}</td>${hasPrev ? `<td>${num2(prev[i])}</td>` : ''}</tr>`).join('')}
        <tr class="tot"><td>Totale</td><td>${num2(cur.reduce((a, b) => a + b, 0))}</td>${hasPrev ? `<td>${num2(prev.reduce((a, b) => a + b, 0))}</td>` : ''}</tr></tbody></table></div></details></div>`;
    // stats
    const sp = list.filter(isSpesa);
    if (sp.length) {
      const days = {}; for (const e of sp) days[e.date] = round2((days[e.date] || 0) + e.amount);
      const topDay = Object.entries(days).sort((a, b) => b[1] - a[1])[0];
      const maxE = sp.slice().sort((a, b) => b.amount - a.amount)[0];
      let nDays;
      const t = todayStr();
      if (isM) nDays = prefix === t.slice(0, 7) ? +t.slice(8, 10) : daysIn(UI.gY, UI.gM);
      else nDays = String(UI.gY) === t.slice(0, 4) ? Math.ceil((new Date(t) - new Date(UI.gY, 0, 1)) / 864e5) + 1 : (UI.gY % 4 === 0 ? 366 : 365);
      const descTot = new Map();
      for (const e of sp) { const k = (e.desc || catName(e.cat)).trim(); const v = descTot.get(k) || { v: 0, n: 0, cat: e.cat }; v.v = round2(v.v + e.amount); v.n++; descTot.set(k, v); }
      const topD = [...descTot.entries()].sort((a, b) => b[1].v - a[1].v).slice(0, 8);
      html += `<div class="card"><h2>Numeri del periodo</h2><div class="kpis" style="grid-template-columns:1fr 1fr">
        <div class="kpi"><div class="l">Media al giorno</div><div class="v">${eur(tot / nDays)}</div></div>
        <div class="kpi"><div class="l">Numero spese</div><div class="v">${sp.length}</div></div>
        <div class="kpi"><div class="l">Giorno più caro</div><div class="v">${eur(topDay[1])}</div><div class="tiny muted">${fmtDate(topDay[0])}</div></div>
        <div class="kpi"><div class="l">Spesa più alta</div><div class="v">${eur(maxE.amount)}</div><div class="tiny muted">${esc(maxE.desc || catName(maxE.cat))}</div></div>
      </div><h3>Dove vanno i soldi</h3><ul class="cats">${topD.map(([k, v]) => `<li><div class="row between"><span>${esc(catIcon(v.cat))} ${esc(k)} <span class="tiny muted">×${v.n}</span></span><b class="num">${eur(v.v)}</b></div><div class="bar"><div style="width:${v.v / topD[0][1].v * 100}%"></div></div></li>`).join('')}</ul></div>`;
    }
    return html;
  }
  function niceMax(v) { if (v <= 0) return 100; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
  function topRounded(x, y, w, h, r) {
    if (h <= 0) return '';
    r = Math.min(r, h, w / 2);
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }
  function barsSvg(cur, prev, y) {
    const W = 340, H = 190, L = 34, R = 6, T = 10, B = 22;
    const max = niceMax(Math.max(...cur, ...(prev || [0])));
    const pw = W - L - R, ph = H - T - B, gw = pw / 12;
    const bw = prev ? Math.min(10, gw / 2 - 2) : Math.min(16, gw - 6);
    let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Spese mensili ${y}"><g class="axis">`;
    for (let k = 0; k <= 4; k++) {
      const yy = T + ph - ph * k / 4;
      s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text x="${L - 4}" y="${yy + 3}" text-anchor="end">${axisNum(max * k / 4)}</text>`;
    }
    MESI_B.forEach((n, i) => { s += `<text x="${L + gw * i + gw / 2}" y="${H - 6}" text-anchor="middle">${n[0]}</text>`; });
    s += '</g>';
    for (let i = 0; i < 12; i++) {
      const gx = L + gw * i;
      const h1 = cur[i] / max * ph;
      if (prev) {
        const h0 = prev[i] / max * ph;
        s += `<path d="${topRounded(gx + gw / 2 - bw - 1, T + ph - h0, bw, h0, 3)}" fill="var(--s8)"/>`;
        s += `<path d="${topRounded(gx + gw / 2 + 1, T + ph - h1, bw, h1, 3)}" fill="var(--s1)"/>`;
      } else {
        s += `<path d="${topRounded(gx + (gw - bw) / 2, T + ph - h1, bw, h1, 3)}" fill="var(--s1)"/>`;
      }
      s += `<rect class="hit" data-i="${i}" x="${gx}" y="${T}" width="${gw}" height="${ph}" fill="transparent"/>`;
    }
    return s + '</svg>';
  }
  function bindCharts() {
    const box = $('#bars-box');
    if (box) {
      const y = UI.gY;
      const show = ev => {
        const r = ev.target.closest('rect.hit'); if (!r) return;
        const i = +r.dataset.i; const c = totalOf(ymKey(y, i + 1)); const p = totalOf(ymKey(y - 1, i + 1));
        let tip = box.querySelector('.tip'); if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; box.appendChild(tip); }
        const bb = box.getBoundingClientRect(); const rb = r.getBoundingClientRect();
        tip.innerHTML = `${MESI[i]}<br>${y}: <b>${eur(c)}</b>${p ? `<br>${y - 1}: <b>${eur(p)}</b>` : ''}`;
        tip.style.left = Math.max(60, Math.min(bb.width - 60, rb.left - bb.left + rb.width / 2)) + 'px';
        tip.style.top = '40px';
        box.querySelectorAll('rect.hit').forEach(h => h.setAttribute('fill', h === r ? 'rgba(127,127,127,.12)' : 'transparent'));
      };
      box.addEventListener('pointermove', show); box.addEventListener('pointerdown', show);
      box.addEventListener('pointerleave', () => { box.querySelector('.tip')?.remove(); box.querySelectorAll('rect.hit').forEach(h => h.setAttribute('fill', 'transparent')); });
    }
    const dbox = $('#donut-box');
    if (dbox) dbox.querySelector('svg').addEventListener('click', ev => {
      const p = ev.target.closest('path[data-i]'); const i = p ? +p.dataset.i : null;
      UI.gSel = UI.gSel === i ? null : i; render();
    });
  }

  // ---------- CONTI ----------
  const CARD_HEX = { oro: '#b8902f', blu: '#2f6fc0', platino: '#8c969b', verde: '#2f8a5a', nero: '#2a2a2a', rosso: '#c03a33', alt: '#7d8985' };
  const cardIcon = (card, size = 30) => `<svg class="card-ico" viewBox="0 0 32 22" width="${size}" height="${Math.round(size * 22 / 32)}" aria-hidden="true"><rect x="1" y="1" width="30" height="20" rx="3.5" fill="${CARD_HEX[cardClass(card)]}" stroke="rgba(0,0,0,.25)"/><rect x="1" y="5.5" width="30" height="3.5" fill="rgba(0,0,0,.35)"/><rect x="5" y="12" width="6" height="4.5" rx="1" fill="#f3d77a"/><rect x="19" y="14" width="8" height="1.6" rx=".8" fill="rgba(255,255,255,.7)"/></svg>`;
  const CARD_COLORS = { oro: 'Oro', blu: 'Blu', platino: 'Platino', verde: 'Verde', nero: 'Nero', rosso: 'Rosso', alt: 'Grigio' };
  function cardClass(card) {
    if (card.color && CARD_COLORS[card.color]) return card.color;
    const n = card.name.toLowerCase();
    return n.includes('oro') || n.includes('gold') ? 'oro' : n.includes('blu') || n.includes('blue') ? 'blu' : n.includes('platin') ? 'platino' : 'alt';
  }
  function renderConti() {
    const t = todayStr();
    const calcs = S.accounts.map(a => ({ a, c: accountCalc(a) }));
    const incl = calcs.filter(x => !x.a.excluded);
    const withBal = incl.filter(x => x.c.last);
    const totStim = round2(withBal.reduce((s, x) => s + x.c.stimato, 0));
    const cardDebt = round2(S.cards.reduce((s, c) => s + cardStatus(c).pending, 0));
    const planDebt = round2(S.cards.reduce((s, c) => s + (planInfo(c)?.remaining || 0), 0));
    const liq = round2(totStim - cardDebt - planDebt);
    const fundsTot = round2(S.funds.reduce((s, f) => s + (lastBalance(f)?.amount || 0), 0));
    const patr = round2(liq + fundsTot);
    let html = `<div class="card"><div class="muted small">Patrimonio totale</div><div class="hero num ${patr < 0 ? 'neg' : ''}">${eur(patr)}</div>
      <div class="acc-lines"><div><span>Saldi conti (stimati oggi)</span><b class="num">${eur(totStim)}</b></div><div><span>Carte da addebitare</span><b class="num ${cardDebt ? 'neg' : ''}">${cardDebt ? '−' : ''}${eur(cardDebt)}</b></div>
      ${planDebt ? `<div><span>Debiti rateizzati carte</span><b class="num neg">−${eur(planDebt)}</b></div>` : ''}
      ${S.funds.length ? `<div><span>Fondi pensione</span><b class="num">${eur(fundsTot)}</b></div>` : ''}
      <div style="border-top:1px solid var(--line);margin-top:4px;padding-top:6px"><b>Liquidità netta (senza fondi)</b><b class="num ${liq < 0 ? 'neg' : ''}">${eur(liq)}</b></div></div>
      ${withBal.length < incl.length ? '<div class="tiny muted" style="margin-top:6px">Inserisci il saldo di tutti i conti per un totale completo.</div>' : ''}
      ${calcs.length > incl.length ? `<div class="tiny muted" style="margin-top:4px">Esclusi dal totale: ${calcs.filter(x => x.a.excluded).map(x => esc(x.a.name)).join(', ')}</div>` : ''}</div>
      <h2 style="font-size:15px;margin:16px 4px 8px">Conti e contanti</h2>`;
    for (const { a, c } of calcs) {
      const cash = a.kind === 'cassa';
      const btns = cash ? `<div class="btn-row"><button class="btn" data-action="giro-new" data-id="${a.id}">💰 Metti da parte</button><button class="btn" data-action="giro-out" data-id="${a.id}">Prendi</button></div>`
        : `<div class="btn-row"><button class="btn" data-action="giro-new" data-id="${a.id}">🔁 Giroconto</button><button class="btn" data-action="bank-import" data-id="${a.id}">Importa movimenti banca</button></div>`;
      if (!c.last) {
        html += `<div class="card"><div class="acc"><div><b>${accIcon(a)} ${esc(a.name)}</b><div class="small muted">${cash ? 'Conta quanto hai messo da parte e scrivilo qui' : 'Nessun saldo inserito'}</div></div><button class="btn primary" data-action="balance" data-id="${a.id}">${cash ? 'Inserisci' : 'Inserisci saldo'}</button></div>
          ${btns}</div>`;
        continue;
      }
      html += `<div class="card${a.excluded ? ' dim' : ''}"><div class="acc"><div><b>${accIcon(a)} ${esc(a.name)}</b>${a.excluded ? ' <span class="badge">fuori dal totale</span>' : ''}<div class="small muted">${cash ? 'Contanti stimati oggi' : 'Saldo stimato oggi'}</div><div class="big ${c.stimato < 0 ? 'neg' : ''}">${eur(c.stimato)}</div></div>
        <button class="btn" data-action="balance" data-id="${a.id}">${cash ? 'Conta' : 'Aggiorna'}</button></div>
        <div class="acc-lines">
          <div><span>${cash ? 'Contati il' : 'Saldo inserito il'} ${fmtDate(c.last.date)}</span><span class="num">${eur(c.last.amount)}</span></div>
          ${c.after ? `<div><span>${cash ? 'Spese pagate con questi contanti dopo' : 'Spese pagate col conto dopo'}</span><span class="num neg">−${eur(c.after)}</span></div>` : ''}
          ${c.inAfter ? `<div><span>Entrate arrivate dopo</span><span class="num delta-down">+${eur(c.inAfter)}</span></div>` : ''}
          ${c.girIn ? `<div><span>${cash ? '💰 Messi da parte dopo' : '🔁 Giroconti arrivati dopo'}</span><span class="num delta-down">+${eur(c.girIn)}</span></div>` : ''}
          ${c.girOut ? `<div><span>${cash ? '💶 Presi dopo' : '🔁 Giroconti mandati dopo'}</span><span class="num neg">−${eur(c.girOut)}</span></div>` : ''}
          ${c.debitsPast ? `<div><span>Addebiti carte già passati</span><span class="num neg">−${eur(c.debitsPast)}</span></div>` : ''}
          ${c.pendingCards.map(x => `<div><span>${esc(x.card)} il ${fmtDate(x.date)}</span><span class="num neg">−${eur(x.amount)}</span></div>`).join('')}
          ${c.pendingRec.map(x => `<div><span>${esc(x.desc)} ${x.byEnd ? 'entro il' : x.late ? 'da registrare, prevista il' : 'il'} ${fmtDate(x.date)}</span><span class="num neg">−${eur(Number(x.amount))}</span></div>`).join('')}
          <div style="border-top:1px solid var(--line);margin-top:4px;padding-top:6px"><b>Previsto a fine mese</b><b class="num ${c.fineMese < 0 ? 'neg' : ''}">${eur(c.fineMese)}</b></div>
        </div>
        ${btns}</div>`;
    }
    if (S.funds.length) {
      html += `<h2 style="font-size:15px;margin:16px 4px 8px">Fondi pensione</h2>`;
      for (const f of S.funds) {
        const bl = f.balances.slice().sort((a, b) => a.ts - b.ts); const last = bl.at(-1); const prev = bl.at(-2);
        if (!last) { html += `<div class="card"><div class="acc"><div><b>${esc(f.name)}</b><div class="small muted">Nessun saldo inserito</div></div><button class="btn primary" data-action="balance" data-list="funds" data-id="${f.id}">Inserisci saldo</button></div></div>`; continue; }
        const delta = prev ? round2(last.amount - prev.amount) : null;
        html += `<div class="card"><div class="acc"><div><b>${esc(f.name)}</b><div class="small muted">Valore al ${fmtDate(last.date)}</div><div class="big">${eur(last.amount)}</div>
          ${delta !== null ? `<div class="small ${delta >= 0 ? 'delta-down' : 'delta-up'}">${delta >= 0 ? '+' : '−'}${eur(Math.abs(delta))} dal ${fmtDate(prev.date)}${prev.amount ? ` (${delta >= 0 ? '+' : '−'}${Math.abs(delta / prev.amount * 100).toLocaleString('it-IT', { maximumFractionDigits: 1 })}%)` : ''}</div>` : ''}</div>
          <button class="btn" data-action="balance" data-list="funds" data-id="${f.id}">Aggiorna</button></div></div>`;
      }
    }
    html += `<h2 style="font-size:15px;margin:16px 4px 8px">Carte di credito</h2>`;
    for (const card of S.cards) {
      const st = cardStatus(card);
      const acc = S.accounts.find(a => a.id === card.account);
      const pi = planInfo(card);
      const limit = Number(card.limit) || 0;
      const avail = limit ? round2(limit - st.pending - (pi?.remaining || 0)) : null;
      const ymLabel = ym => `${MESI[+ym.slice(5) - 1].toLowerCase()} ${ym.slice(0, 4)}`;
      html += `<div class="amex ${cardClass(card)}"><div class="nm"><span>${esc(card.name)}</span>${cardIcon(card)}</div>
        <div class="small">Spese di ${MESI[+st.cur.slice(5) - 1].toLowerCase()} (in corso)</div><div class="big">${eur(st.curAmount)}</div>
        ${st.planCur ? `<div class="ln tiny"><span>+ rata prevista nell'addebito del ${fmtDate(st.curDebit)}</span><b>~${eur(st.planCur)}</b></div>` : ''}
        <div class="ln"><span>Addebito su ${esc(acc?.name || '—')}</span><b>${fmtDate(st.curDebit)}</b></div>
        <div class="ln"><span>${MESI[+st.prev.slice(5) - 1]}: ${eur(round2(st.prevAmount + st.planPrev))}${st.planPrev ? ' (con rata prevista)' : ''}</span><b>${st.prevDone ? 'addebitato il ' : 'in arrivo il '}${fmtDate(st.prevDebit)}</b></div>
        ${limit ? `<div class="ln" style="margin-top:6px"><span>Plafond ${eur(limit)}</span><b>Disponibile ${eur(avail)}</b></div>
          <div class="progress" style="background:rgba(255,255,255,.45)"><div style="width:${Math.max(0, Math.min(100, (limit - avail) / limit * 100))}%;background:#1b1b1b"></div></div>` : ''}
        ${pi ? `<div style="margin-top:10px;padding-top:8px;border-top:1px solid rgba(0,0,0,.15)">
          <div class="ln"><span><b>Rateizzazione</b> · ${card.plan.mode === 'fixed' ? `rata ${eur(Number(card.plan.rata))}` : `${pctFmt(card.plan.pct)} del residuo`}</span><b>Residuo ${eur(pi.remaining)}</b></div>
          <div class="progress" style="background:rgba(255,255,255,.45)"><div style="width:${Number(card.plan.debt) ? Math.max(0, pi.paid) / Number(card.plan.debt) * 100 : 0}%;background:#0a7d1f"></div></div>
          ${pi.remaining > 0 && pi.est ? `<div class="ln" style="margin-top:4px"><span>Prossima rata, ${ymLabel(pi.next)}</span><b>~${eur(pi.est.total)}</b></div>
          <div class="tiny">quota ${eur(pi.est.quota)} + bollo ${eur(pi.est.bollo)} + interessi ~${eur(pi.est.int)}</div>
          <div class="tiny" style="margin-top:2px">${pi.n ? `A zero a ${ymLabel(pi.last)} (${pi.n} rate)` : `Tra 12 rate il residuo sarà circa ${eur(pi.in12)}`}</div>` : pi.remaining > 0 ? '' : '<div class="ln" style="margin-top:4px"><span>Debito estinto 🎉</span></div>'}
          ${pi.active ? '' : '<div class="tiny">Rateizzazione in pausa</div>'}
          <div class="btn-row"><button class="btn" data-action="plan-history" data-id="${card.id}">Rate registrate</button><button class="btn" data-action="plan-fix" data-id="${card.id}">Correggi residuo</button></div></div>` : ''}
        ${Object.entries(card.openings || {}).filter(([ym, o]) => o.amount && debitDate(card, ym) > t).map(([ym, o]) => `<div class="ln tiny"><span>Incluso saldo di partenza del ${fmtDate(o.date)}</span><b>${eur(Number(o.amount))}</b></div>`).join('')}
        <div class="btn-row"><button class="btn" data-action="card-detail" data-id="${card.id}">Dettaglio ed estratti</button><button class="btn" data-action="add-card" data-id="${card.id}">+ Spesa con carta</button><button class="btn" data-action="card-opening" data-id="${card.id}">Saldo ad oggi</button></div></div>`;
    }
    html += `<div class="tiny muted" style="margin:4px 4px 12px">Le spese con carta contano nel giorno dell'acquisto, nella loro categoria. L'addebito del mese dopo scala solo il saldo del conto e non viene contato di nuovo come spesa.</div>`;
    html += renderEntrate();
    return html;
  }

  // ---------- ENTRATE ----------
  function incomeLabel(i) { return i.month ? `${MESI[+i.month.slice(5) - 1]} ${i.month.slice(0, 4)}` : (i.desc || i.group); }
  function renderEntrate() {
    const all = S.incomes || []; const y = UI.eY;
    const inc = all.filter(i => i.date.startsWith(String(y)));
    const groups = new Map();
    for (const i of inc.slice().sort((a, b) => b.date.localeCompare(a.date))) { if (!groups.has(i.group)) groups.set(i.group, []); groups.get(i.group).push(i); }
    const totY = sum(inc.filter(i => !i.transfer));
    let html = `<div class="row between" style="margin:16px 4px 8px"><h2 style="font-size:15px;margin:0">Entrate ${y}</h2>
      <div class="switcher mini"><button data-action="e-prev" aria-label="Anno precedente">‹</button><div class="lbl">${y}</div><button data-action="e-next" aria-label="Anno successivo">›</button></div></div>`;
    if (inc.length) html += `<div class="card"><div class="row between"><span>Totale entrate ${y}</span><b class="num delta-down">+${eur(totY)}</b></div>${closedYear(y) ? `<div class="tiny muted" style="margin-top:4px">🔒 Anno chiuso e archiviato</div>` : ''}</div>`;
    else {
      const other = [...new Set(all.map(i => +i.date.slice(0, 4)))].filter(k => k !== y).sort((a, b) => b - a);
      html += `<div class="card"><div class="empty">Nessuna entrata nel ${y}${other.length ? `<div class="tiny muted" style="margin-top:6px">Ci sono entrate nel ${other.join(', ')}: usa le frecce per vederle.</div>` : ''}</div></div>`;
    }
    for (const [g, list] of groups) {
      const tot = sum(list);
      const monthly = list.some(i => i.month); const tr = list.every(i => i.transfer);
      html += `<div class="card${tr ? ' dim' : ''}"><div class="row between"><h2 style="margin:0">${esc(g)}${tr ? ' <span class="badge">giroconti, non sono entrate</span>' : ''}</h2><b class="num">${eur(tot)}</b></div>
        <div class="small muted" style="margin:2px 0 6px">${list.length} ${list.length === 1 ? 'accredito' : 'accrediti'}${monthly ? ` · media ${eur(tot / list.length)} al mese` : ''}</div>
        <ul class="list">${list.map(i => `<li class="item" data-action="inc-edit" data-id="${i.id}"><div class="ico">💶</div><div class="grow"><div class="t">${esc(incomeLabel(i))}</div>
          <div class="s">Accreditato il ${fmtDate(i.date)}${i.account ? ' su ' + esc(S.accounts.find(a => a.id === i.account)?.name || '') : ''}${i.month && i.desc ? ' · ' + esc(i.desc) : ''}</div></div><div class="a delta-down">+${eur(i.amount)}</div></li>`).join('')}</ul></div>`;
    }
    html += `<button class="btn block" style="margin-bottom:12px" data-action="inc-edit" data-id="">+ Aggiungi entrata</button>`;
    return html;
  }
  function editIncome(id) {
    const t = todayStr();
    const i = id ? S.incomes.find(x => x.id === id) : { group: 'Stipendi Nues', desc: '', month: ymKey(...addMonth(+t.slice(0, 4), +t.slice(5, 7), -1)), date: t, amount: '', account: S.accounts[0]?.id };
    const groups = [...new Set((S.incomes || []).map(x => x.group))];
    openSheet(`<div class="sheet-h"><h2>${id ? 'Entrata' : 'Nuova entrata'}</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <input class="amount-inp" id="i-amount" inputmode="decimal" placeholder="0,00 €" value="${i.amount !== '' ? num2(Number(i.amount)) : ''}" aria-label="Importo">
      <div class="fld"><span>Sezione (es. Stipendi Nues, Transazione Firecom)</span>${acBox(`<input class="inp" id="i-group" autocomplete="off" value="${esc(i.group)}">`)}</div>
      <label class="fld"><span>Mese di riferimento (per gli stipendi, altrimenti vuoto)</span><input class="inp" id="i-month" type="month" value="${i.month || ''}"></label>
      <label class="fld"><span>Descrizione o nota</span><input class="inp" id="i-desc" value="${esc(i.desc || '')}"></label>
      <label class="fld"><span>Data di accredito</span><input class="inp" type="date" id="i-date" value="${i.date}"></label>
      <label class="check"><input type="checkbox" id="i-tr" ${i.transfer ? 'checked' : ''}> È un giroconto da un altro mio conto (non è un'entrata)</label>
      <label class="fld"><span>Accreditato su</span><select class="inp" id="i-acc">${S.accounts.map(a => `<option value="${a.id}" ${i.account === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
      <div class="sheet-actions">${id ? '<button class="btn danger" data-action="inc-del" data-id="' + id + '">Elimina</button>' : ''}<button class="btn primary" data-action="inc-save" data-id="${id || ''}">Salva</button></div>`, { kind: 'income' });
    attachSuggest($('#i-group'), textSource(groups), null, true);
  }


  // ---------- QUADRATURA CON LA BANCA ----------
  const bankInput = $('#bank-input');
  const normTxt = s => String(s || '').replace(/\s+/g, ' ').trim();
  const titleCase = s => s.toLowerCase().replace(/\b\p{L}/gu, c => c.toUpperCase());
  function toISO(v) {
    if (v instanceof Date && !isNaN(v)) return ymd(new Date(v.getTime() + 12 * 3600e3));
    if (typeof v === 'number') return ymd(new Date(Math.round((v - 25569) * 864e5) + 12 * 3600e3));
    const m = String(v || '').match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
    if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
    const m2 = String(v || '').match(/(\d{4})-(\d{2})-(\d{2})/); return m2 ? m2[0] : null;
  }
  function toNum(v) { if (typeof v === 'number') return v; const n = parseAmount(String(v || '').replace(/[^\d,.\-]/g, '')); return n; }
  function parseBankRows(rows) {
    const hi = rows.findIndex(r => r && r.some(c => /^data$/i.test(normTxt(c))) && r.some(c => /importo/i.test(normTxt(c))));
    if (hi < 0) throw new Error('Non trovo le colonne "Data" e "Importo" nel file');
    const H = rows[hi].map(c => normTxt(c).toLowerCase());
    const col = re => H.findIndex(h => re.test(h));
    const c = { date: col(/^data$/), op: col(/operazione|descrizione/), det: col(/dettagli|causale/), cat: col(/^categoria/), booked: col(/contabilizz/), amt: col(/importo/) };
    const out = []; const seen = {};
    for (const r of rows.slice(hi + 1)) {
      if (!r) continue;
      const date = toISO(r[c.date]); const amount = round2(toNum(r[c.amt]));
      if (!date || !isFinite(amount) || !amount) continue;
      const op = normTxt(r[c.op]), det = normTxt(c.det >= 0 ? r[c.det] : ''), bankCat = normTxt(c.cat >= 0 ? r[c.cat] : '');
      const base = `${date}|${amount}|${op.slice(0, 40)}`; seen[base] = (seen[base] || 0) + 1;
      out.push({ date, amount, op, det, bankCat, booked: c.booked >= 0 ? normTxt(r[c.booked]) : '', key: `${base}#${seen[base]}` });
    }
    return out;
  }
  function bankKind(m) {
    const t = (m.op + ' ' + m.det).toUpperCase();
    if (m.amount > 0) return /STORNO/.test(t) ? 'storno' : 'entrata';
    if (/PRELIEVO|PRELEVAMENTO/.test(t)) return 'prelievo';
    if (/AMERICAN EXPRESS|NEXI PAYMENTS|CARTASI|SALDO CARTA/.test(t)) return 'carta';
    if (/BONIFICO/.test(m.op.toUpperCase())) return 'bonifico';
    return 'spesa';
  }
  function bankParty(m) {
    let r = m.op.match(/(?:a favore di|disposto da)\s+(.+?)(?:\s+mandato.*)?$/i);
    if (r) return titleCase(r[1].replace(/\s+S\.?C\.?A\.?.*$|\s+S\.?R\.?L\.?.*$|\s+SE$/i, ''));
    r = m.det.match(/presso\s+(.+)$/i); if (r) return titleCase(r[1]);
    if (/^pagamento pos/i.test(m.op) && m.det) return titleCase(m.det.replace(/\s+\d{2}\/\d{2}.*$/, ''));
    return titleCase(m.op.replace(/^pagamento\s+(pos\s+)?/i, ''));
  }
  const partyKey = p => p.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 2).slice(0, 2).join(' ');
  const isMe = p => { const w = (S.settings.myName || '').toLowerCase().split(/\s+/).filter(x => x.length > 2); return w.length > 0 && w.every(x => p.toLowerCase().includes(x)); };
  // the other account of a transfer: learned from past choices, else a guess from the bank code
  function guessOther(m, accId) {
    const others = S.accounts.filter(a => a.id !== accId); const t = (m.op + ' ' + m.det).toUpperCase();
    if (/ZURI/.test(t)) { const z = others.find(a => /zurich/i.test(a.name)); if (z) return z.id; }
    if (/FIBK|FIDEURAM/.test(t)) { const f = others.find(a => /fideuram/i.test(a.name)); if (f) return f.id; }
    return others[0]?.id || '';
  }
  function suggestOut(m, party, accId) {
    const rule = S.bankRules[partyKey(party)];
    if (rule && rule.cat) return { cat: rule.cat, desc: rule.desc || party, to: rule.cat === 'giroconti' ? (rule.to !== undefined ? rule.to : guessOther(m, accId)) : undefined };
    const t = (m.op + ' ' + m.det + ' ' + party).toUpperCase(); const pl = party.toLowerCase();
    if (/BONIFICO/.test(m.op.toUpperCase()) && isMe(party)) return { cat: 'giroconti', desc: 'Giroconto', to: guessOther(m, accId) };
    const recur = S.recurring.find(r => r.desc && t.includes(r.desc.toUpperCase().split(' ').pop()));
    if (recur) return { cat: recur.cat, desc: recur.desc };
    const rules = [[/AMAZON/, 'amazon', 'Amazon'], [/CHUBB/, 'abbonamenti', 'Assicurazione Chubb'], [/DAZN|NETFLIX|SPOTIFY|PRIME VIDEO|DISNEY/, 'abbonamenti'],
      [/AGENZIA DELLE ENTRATE/, 'rate', 'ADE'], [/MERCATORUM/, 'pratiche', 'Universitas Mercatorum'], [/COMMISSION|BOLLO|CANONE|IMPOSTA/, 'varie'],
      [/TABACCH/, 'fumo', 'Fumo'], [/FARMA|REDCARE|PARAFARM/, 'salute'], [/SUPERMERC|TODIS|CONAD|COOP|CARREFOUR|LIDL|EUROSPIN|MACELLER|PENNY|PAM /, 'spesa', 'Spesa casa'],
      [/BURGER|RISTORANT|SUSHI|PIZZ|WILD WEST|TRATTORIA|OSTERIA/, 'uscite'], [/MOONEY|ENEL|ACEA|ITALGAS|BOLLETT/, 'casa'], [/LEROY|BRICO/, 'casa'],
      [/STEAM|INSTANT GAMING|PLAYSTATION|NINTENDO/, 'hobby'], [/BAR |CAFF/, 'bar', 'Bar']];
    for (const [re, cat, desc] of rules) if (re.test(t) && catOf(cat)) return { cat, desc: desc || party };
    const bc = m.bankCat.toLowerCase();
    if (/ristoranti|bar/.test(bc)) return { cat: 'uscite', desc: party };
    if (/supermercat|alimentari/.test(bc)) return { cat: 'spesa', desc: 'Spesa casa' };
    if (/salute|farmac/.test(bc)) return { cat: 'salute', desc: party };
    if (/abbigliamento/.test(bc)) return { cat: 'abbigliamento', desc: party };
    if (/animali/.test(bc) && catOf('cani')) return { cat: 'cani', desc: party };
    if (/hi-tech|informatica|elettronica/.test(bc)) return { cat: 'hobby', desc: party };
    if (/carburant|auto|trasport|pedaggi/.test(bc)) return { cat: 'auto', desc: party };
    if (/casa|arredament|bricolage|utenze/.test(bc)) return { cat: 'casa', desc: party };
    if (/tempo libero|spettacol|viaggi/.test(bc)) return { cat: 'uscite', desc: party };
    return { cat: catOf('varie') ? 'varie' : activeCats()[0]?.id, desc: party };
  }
  function suggestIn(m, party, accId) {
    const rule = S.bankRules['in:' + partyKey(party)];
    const t = (m.op + ' ' + m.det).toUpperCase(); let month = null;
    const mm = t.match(/STIPENDIO\s+([A-Z]+)\s+(\d{4})/);
    if (mm) { const i = MESI.findIndex(x => x.toUpperCase() === mm[1]); if (i >= 0) month = `${mm[2]}-${pad(i + 1)}`; }
    if (rule) return { group: rule.group, transfer: !!rule.transfer, desc: rule.desc || party, month, from: rule.transfer ? (rule.from !== undefined ? rule.from : isMe(party) ? guessOther(m, accId) : '') : '' };
    if (isMe(party)) return { group: 'Giroconti in entrata', transfer: true, desc: 'Da te stesso', month, from: guessOther(m, accId) };
    if (/STIPENDIO/.test(t)) return { group: `Stipendi ${party.split(' ')[0]}`, transfer: false, desc: '', month };
    if (/INPS/.test(t)) return { group: 'INPS', transfer: false, desc: /NASPI/.test(t) ? 'NASpI' : 'INPS', month };
    return { group: 'Altre entrate', transfer: false, desc: party, month };
  }
  function bankMatch(accId, movs) {
    const D = s => new Date(s + 'T12:00').getTime() / 864e5;
    const used = new Set(S.expenses.filter(e => e.bankKey).map(e => e.id)); const usedIn = new Set((S.incomes || []).filter(i => i.bankKey).map(i => i.id));
    const res = { matched: [], out: [], inc: [], cash: [], cards: [], storni: [], seen: 0 };
    const fresh = movs.filter(m => { if (S.bankSeen[m.key]) { res.seen++; return false; } return true; });
    const outs = fresh.filter(m => m.amount < 0).map(m => ({ ...m, abs: -m.amount, kind: bankKind(m) }));
    const ins = fresh.filter(m => m.amount > 0).map(m => ({ ...m, kind: bankKind(m) }));
    // refunds cancel the payment they refer to
    for (const s of ins.filter(x => x.kind === 'storno')) {
      const o = outs.find(x => !x.done && Math.abs(x.abs - s.amount) < 0.005 && Math.abs(D(x.date) - D(s.date)) <= 15);
      if (o) { o.done = s.done = true; res.storni.push(o, s); }
    }
    const cashy = new Set(['bar', 'fumo']);
    const cand = S.expenses.filter(e => !used.has(e.id) && isFinite(e.amount) && !(e.to && e.pay !== accId));
    for (let win = 0; win <= 6; win++) for (const o of outs) {
      if (o.done || o.kind === 'prelievo' || o.kind === 'carta') continue;
      const e = cand.find(e => !used.has(e.id) && Math.abs(e.amount - o.abs) < 0.005 && Math.abs(D(e.date) - D(o.date)) === win
        && !(o.kind !== 'spesa' && cashy.has(e.cat)) && !(o.abs < 10 && win > 1) && !S.cards.some(k => k.id === e.pay));
      if (e) { used.add(e.id); o.done = true; res.matched.push({ m: o, e }); }
    }
    // several bank lines for one expense on the same day (e.g. two insurance debits)
    for (const e of cand) {
      if (used.has(e.id) || cashy.has(e.cat)) continue;
      const pool = outs.filter(o => !o.done && o.kind !== 'prelievo' && o.kind !== 'carta' && Math.abs(D(o.date) - D(e.date)) <= 1);
      if (pool.length < 2 || pool.length > 14) continue;
      let found = null; const k = Math.min(pool.length, 11);
      const rec = (i, acc, picked) => { if (found) return; if (Math.abs(acc - e.amount) < 0.005 && picked.length > 1) { found = picked.slice(); return; } if (i >= k || acc > e.amount + 0.005) return; picked.push(pool[i]); rec(i + 1, acc + pool[i].abs, picked); picked.pop(); rec(i + 1, acc, picked); };
      rec(0, 0, []);
      if (found) { used.add(e.id); for (const o of found) { o.done = true; res.matched.push({ m: o, e }); } }
    }
    for (const o of outs) {
      if (o.done) continue;
      if (o.kind === 'prelievo') { res.cash.push(o); continue; }
      if (o.kind === 'carta') { res.cards.push(o); continue; }
      const party = bankParty(o); res.out.push({ m: o, party, sug: suggestOut(o, party, accId) });
    }
    const incCand = (S.incomes || []).filter(i => !usedIn.has(i.id));
    for (const m of ins) {
      if (m.done) continue;
      const i = incCand.find(i => !usedIn.has(i.id) && Math.abs(i.amount - m.amount) < 0.005 && Math.abs(D(i.date) - D(m.date)) <= 3);
      if (i) { usedIn.add(i.id); res.matched.push({ m, i }); continue; }
      const g = S.expenses.find(e => !used.has(e.id) && e.to === accId && e.pay !== accId && Math.abs(e.amount - m.amount) < 0.005 && Math.abs(D(e.date) - D(m.date)) <= 3);
      if (g) { used.add(g.id); res.matched.push({ m, e: g }); continue; }
      const party = bankParty(m); res.inc.push({ m, party, sug: suggestIn(m, party, accId) });
    }
    return res;
  }
  function cardFor(m) {
    const day = +m.date.slice(8, 10); const dd = k => +k.debitDay || 15;
    const before = S.cards.filter(k => dd(k) <= day).sort((a, b) => dd(b) - dd(a));
    return before[0] || S.cards.slice().sort((a, b) => dd(a) - dd(b))[0];
  }
  function openBankReview(accId, res, fileName) {
    const cassaAcc = S.accounts.find(a => a.kind === 'cassa' && a.id !== accId);
    const acc = S.accounts.find(a => a.id === accId);
    const accOpts = sel => S.accounts.filter(a => a.id !== accId).map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.name)}</option>`).join('') + `<option value="" ${!sel ? 'selected' : ''}>un conto non nell'app</option>`;
    const catOpts = sel => S.categories.filter(c => !c.legacy).map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('');
    const sec = (t, n) => `<div class="sec-t" style="margin-top:18px">${t}${n !== undefined ? ` · ${n}` : ''}</div>`;
    const rowOut = (x, i) => `<li class="item" style="flex-wrap:wrap"><input type="checkbox" class="bk-out" data-i="${i}" checked style="width:20px;height:20px">
      <div class="grow"><div class="t">${esc(x.party)}</div><div class="s">${fmtDate(x.m.date)} · ${esc(x.m.bankCat || x.m.op.slice(0, 40))}</div></div><div class="a">${eur(x.m.abs)}</div>
      <div style="flex-basis:100%;display:flex;gap:6px;margin-top:6px"><select class="inp bk-cat" data-i="${i}" style="min-height:38px;padding:6px">${catOpts(x.sug.cat)}</select><input class="inp bk-desc" data-i="${i}" value="${esc(x.sug.desc)}" style="min-height:38px;padding:6px"></div>
      <div class="bk-tow" data-i="${i}" style="flex-basis:100%;display:${x.sug.cat === 'giroconti' ? 'flex' : 'none'};gap:6px;margin-top:6px;align-items:center"><span class="small muted" style="white-space:nowrap">🔁 verso</span><select class="inp bk-to" data-i="${i}" style="min-height:38px;padding:6px">${accOpts(x.sug.to)}</select></div></li>`;
    const groups = [...new Set([...(S.incomes || []).map(i => i.group), ...res.inc.map(x => x.sug.group)])];
    const rowIn = (x, i) => `<li class="item" style="flex-wrap:wrap"><input type="checkbox" class="bk-in" data-i="${i}" checked style="width:20px;height:20px">
      <div class="grow"><div class="t">${esc(x.party)}</div><div class="s">${fmtDate(x.m.date)}${x.sug.month ? ' · ' + MESI[+x.sug.month.slice(5) - 1] + ' ' + x.sug.month.slice(0, 4) : ''}</div></div><div class="a delta-down">+${eur(x.m.amount)}</div>
      <div style="flex-basis:100%;display:flex;gap:6px;margin-top:6px;align-items:center">${acBox(`<input class="inp bk-group" data-i="${i}" autocomplete="off" value="${esc(x.sug.group)}" style="min-height:38px;padding:6px">`, 'flex:1;min-width:0')}
      <label class="check" style="padding:0;white-space:nowrap"><input type="checkbox" class="bk-tr" data-i="${i}" ${x.sug.transfer ? 'checked' : ''}> giroconto</label></div>
      <div class="bk-fromw" data-i="${i}" style="flex-basis:100%;display:${x.sug.transfer ? 'flex' : 'none'};gap:6px;margin-top:6px;align-items:center"><span class="small muted" style="white-space:nowrap">🔁 dal conto</span><select class="inp bk-from" data-i="${i}" style="min-height:38px;padding:6px">${accOpts(x.sug.from)}</select></div></li>`;
    // two card debits in the same month: the earlier goes to the card with the earlier debit day
    const byMonth = {}; for (const x of res.cards) (byMonth[x.date.slice(0, 7)] = byMonth[x.date.slice(0, 7)] || []).push(x);
    const sortedCards = S.cards.slice().sort((a, b) => (+a.debitDay || 15) - (+b.debitDay || 15));
    for (const list of Object.values(byMonth)) if (list.length === sortedCards.length) list.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach((x, k) => { x.card = sortedCards[k]; });
    const rowCard = (x, i) => { const c = x.card || cardFor(x); return `<li class="item"><input type="checkbox" class="bk-card" data-i="${i}" checked style="width:20px;height:20px">
      <div class="grow"><div class="t">Addebito ${fmtDate(x.date)}</div><div class="s">diventa l'estratto del mese prima</div></div><select class="inp bk-cardsel" data-i="${i}" style="min-height:38px;padding:6px;width:auto">${S.cards.map(k => `<option value="${k.id}" ${k.id === c?.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select><div class="a">${eur(x.abs)}</div></li>`; };
    const matchedOut = res.matched.filter(x => x.e), matchedIn = res.matched.filter(x => x.i);
    const html = `<div class="sheet-h"><h2>Movimenti ${esc(acc?.name || '')}</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="small muted">${esc(fileName)} · ${matchedOut.length + matchedIn.length} movimenti già nell'app${res.seen ? ` · ${res.seen} già importati in passato` : ''}</div>
      ${sec('Uscite da registrare', res.out.length)}${res.out.length ? `<div class="tiny muted">Togli la spunta a quelle da non registrare. Se sbagli, le ritrovi in Impostazioni → Correggere gli errori → Movimenti scartati.</div><ul class="list">${res.out.map(rowOut).join('')}</ul>` : '<div class="empty">Nessuna: le uscite sono tutte nell’app ✓</div>'}
      ${sec('Entrate da registrare', res.inc.length)}${res.inc.length ? `<ul class="list">${res.inc.map(rowIn).join('')}</ul>` : '<div class="empty">Nessuna</div>'}
      ${res.cards.length ? sec('Addebiti delle carte (non sono spese)', res.cards.length) + `<ul class="list">${res.cards.map(rowCard).join('')}</ul>` : ''}
      ${res.cash.length ? (cassaAcc ? sec('Prelievi in contanti', res.cash.length) + `<div class="tiny muted">Non sono spese. Spunta quelli che hai messo da parte in ${esc(cassaAcc.name)}: diventano un giroconto verso il gruzzolo.</div>
        <ul class="list">${res.cash.map((x, i) => `<li class="item"><label class="check" style="padding:0;flex:1"><input type="checkbox" class="bk-cash" data-i="${i}"> ${fmtDate(x.date)} · messo da parte</label><div class="a">${eur(x.abs)}</div></li>`).join('')}</ul>`
        : sec('Prelievi in contanti (restano fuori)', res.cash.length) + `<div class="small">${res.cash.map(x => `${fmtDate(x.date)} ${eur(x.abs)}`).join(' · ')}</div>`) : ''}
      ${res.storni.length ? sec('Pagamenti stornati (si annullano)', res.storni.length / 2) : ''}
      ${matchedOut.length ? `<details style="margin-top:14px"><summary class="small muted">Già nell'app: ${matchedOut.length} uscite${matchedIn.length ? ` e ${matchedIn.length} entrate` : ''}</summary><ul class="list">${[...matchedOut, ...matchedIn].sort((a, b) => b.m.date.localeCompare(a.m.date)).slice(0, 300).map(x => `<li class="item"><div class="grow"><div class="t">${esc(bankParty(x.m))}</div><div class="s">${fmtDate(x.m.date)} → ${esc(x.e ? (x.e.desc || catName(x.e.cat)) + ' del ' + fmtDate(x.e.date) : x.i.group)}</div></div><div class="a">${eur(Math.abs(x.m.amount))}</div></li>`).join('')}</ul></details>` : ''}
      <div class="sheet-actions"><button class="btn primary" data-action="bk-apply">Registra</button></div>`;
    openSheet(html, { kind: 'bank', accId, res, fileName }, true);
    sheet.querySelectorAll('.bk-cat').forEach(el => el.addEventListener('change', () => { sheet.querySelector(`.bk-tow[data-i="${el.dataset.i}"]`).style.display = el.value === 'giroconti' ? 'flex' : 'none'; }));
    sheet.querySelectorAll('.bk-group').forEach(el => attachSuggest(el, textSource(groups), null, true));
    sheet.querySelectorAll('.bk-tr').forEach(el => el.addEventListener('change', () => { sheet.querySelector(`.bk-fromw[data-i="${el.dataset.i}"]`).style.display = el.checked ? 'flex' : 'none'; }));
  }
  function applyBank() {
    const { accId, res, fileName } = sheetCtx; let nOut = 0, nIn = 0, nCard = 0, nGir = 0; const now = Date.now();
    const nE0 = S.expenses.length, nI0 = (S.incomes || []).length;
    const jr = { kind: 'banca', label: `${fileName || 'Movimenti'} · ${S.accounts.find(a => a.id === accId)?.name || ''}`, acc: accId, seen: [], bankKeyedExp: [], bankKeyedInc: [], statements: [] };
    const ignore = (key, party) => { S.bankSeen[key] = 'ignorato'; S.bankIgnored[key] = { acc: accId, party, at: now }; };
    document.querySelectorAll('.bk-out').forEach(cb => {
      const x = res.out[+cb.dataset.i];
      if (!cb.checked) { ignore(x.m.key, x.party); return; }
      const cat = document.querySelector(`.bk-cat[data-i="${cb.dataset.i}"]`).value; const desc = document.querySelector(`.bk-desc[data-i="${cb.dataset.i}"]`).value.trim();
      const e = { id: uid(), date: x.m.date, amount: x.m.abs, cat, desc, pay: accId, ts: Date.parse(x.m.date + 'T12:00'), bankKey: x.m.key };
      const rule = { cat, desc };
      if (cat === 'giroconti') { e.to = document.querySelector(`.bk-to[data-i="${cb.dataset.i}"]`).value || null; rule.to = e.to || ''; nGir++; } else nOut++;
      S.expenses.push(e); S.bankRules[partyKey(x.party)] = rule; S.bankSeen[x.m.key] = 'aggiunto';
    });
    document.querySelectorAll('.bk-in').forEach(cb => {
      const x = res.inc[+cb.dataset.i];
      if (!cb.checked) { ignore(x.m.key, x.party); return; }
      const group = document.querySelector(`.bk-group[data-i="${cb.dataset.i}"]`).value.trim() || 'Altre entrate'; const transfer = document.querySelector(`.bk-tr[data-i="${cb.dataset.i}"]`).checked;
      const from = transfer ? document.querySelector(`.bk-from[data-i="${cb.dataset.i}"]`).value : '';
      S.bankRules['in:' + partyKey(x.party)] = { group, transfer, desc: x.sug.desc, ...(transfer ? { from } : {}) }; S.bankSeen[x.m.key] = 'aggiunto';
      // from another account of the app: a transfer between the two accounts, not an income
      if (from) { S.expenses.push({ id: uid(), date: x.m.date, amount: x.m.amount, cat: 'giroconti', desc: 'Giroconto', pay: from, to: accId, ts: Date.parse(x.m.date + 'T12:00'), bankKey: x.m.key }); nGir++; return; }
      S.incomes = S.incomes || [];
      S.incomes.push({ id: 'in-' + uid(), group, month: x.sug.month, date: x.m.date, amount: x.m.amount, desc: x.sug.desc, account: accId, transfer, ts: Date.parse(x.m.date + 'T12:00'), bankKey: x.m.key }); nIn++;
    });
    document.querySelectorAll('.bk-card').forEach(cb => {
      const x = res.cards[+cb.dataset.i];
      if (!cb.checked) { ignore(x.key, 'Addebito carta'); return; }
      S.bankSeen[x.key] = 'carta';
      const card = S.cards.find(k => k.id === document.querySelector(`.bk-cardsel[data-i="${cb.dataset.i}"]`).value); if (!card) return;
      const [y, m] = x.date.split('-').map(Number); const ym = ymKey(...addMonth(y, m, -1));
      jr.statements.push({ card: card.id, ym, before: card.statements[ym] ? { ...card.statements[ym] } : null });
      card.statements[ym] = { ...(card.statements[ym] || {}), real: x.abs }; nCard++;
    });
    for (const x of res.matched) {
      S.bankSeen[x.m.key] = 'trovato';
      if (x.e && !x.e.bankKey) { x.e.bankKey = x.m.key; jr.bankKeyedExp.push(x.e.id); }
      if (x.i && !x.i.bankKey) { x.i.bankKey = x.m.key; jr.bankKeyedInc.push(x.i.id); }
    }
    const cassa = S.accounts.find(a => a.kind === 'cassa' && a.id !== accId);
    document.querySelectorAll('.bk-cash:checked').forEach(cb => {
      const x = res.cash[+cb.dataset.i]; if (!cassa || !x) return;
      S.expenses.push({ id: uid(), date: x.date, amount: x.abs, cat: 'giroconti', desc: 'Prelievo messo da parte', pay: accId, to: cassa.id, ts: Date.parse(x.date + 'T12:00'), bankKey: x.key }); nGir++;
    });
    for (const x of [...res.cash, ...res.storni]) S.bankSeen[x.key] = 'escluso';
    jr.seen = [...res.out.map(x => x.m.key), ...res.inc.map(x => x.m.key), ...res.cards.map(x => x.key), ...res.matched.map(x => x.m.key), ...res.cash.map(x => x.key), ...res.storni.map(x => x.key)];
    jr.addedExp = S.expenses.slice(nE0).map(e => e.id); jr.addedInc = (S.incomes || []).slice(nI0).map(i => i.id);
    jr.counts = { exp: nOut, inc: nIn, gir: nGir, card: nCard };
    journalAdd(jr);
    save(); closeSheet(); render();
    toast(`Registrate ${nOf(nOut, 'uscita', 'uscite')}, ${nOf(nIn, 'entrata', 'entrate')}${nGir ? ` e ${nOf(nGir, 'giroconto', 'giroconti')}` : ''}${nCard ? `, ${nOf(nCard, 'estratto carta', 'estratti carta')}` : ''} · annullabile da Importazioni`, null, null, 6000);
  }
  bankInput.addEventListener('change', async () => {
    const f = bankInput.files[0]; bankInput.value = ''; if (!f) return;
    try {
      const XLSX = await loadXlsx();
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
      let movs = [];
      for (const n of wb.SheetNames) {
        const ws = wb.Sheets[n];
        // some bank exports declare a smaller sheet range than the rows they contain
        let maxR = 0, maxC = 0; for (const k in ws) { if (k[0] === '!') continue; const c = XLSX.utils.decode_cell(k); if (c.r > maxR) maxR = c.r; if (c.c > maxC) maxC = c.c; }
        ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxR, c: maxC } });
        try { movs = parseBankRows(XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' })); if (movs.length) break; } catch (e) { /* next sheet */ }
      }
      if (!movs.length) throw new Error('Nel file non ho trovato movimenti');
      openBankReview(UI.bankAcc, bankMatch(UI.bankAcc, movs), f.name);
    } catch (e) { toast('File non letto: ' + (e?.message || e), null, null, 7000); }
  });

  // ---------- sheet (modal) ----------
  const sheet = $('#sheet'), backdrop = $('#sheet-backdrop');
  let sheetCtx = null;
  function openSheet(html, ctx = {}, full = false) {
    sheetCtx = ctx;
    sheet.innerHTML = (full ? '' : '<div class="grab"></div>') + html;
    sheet.classList.toggle('full', full);
    sheet.hidden = false; backdrop.hidden = full;
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() { sheet.hidden = true; backdrop.hidden = true; sheet.innerHTML = ''; sheetCtx = null; document.body.style.overflow = ''; }
  backdrop.addEventListener('click', closeSheet);

  // expense editor
  function openEditor(exp, preset = {}) {
    const isNew = !exp;
    const d = exp ? { ...exp } : { id: uid(), date: preset.date || todayStr(), amount: preset.amount ?? '', cat: preset.cat || '', desc: preset.desc || '', pay: preset.pay || S.settings.defaultPay };
    const di = descIndex();
    const descs = [...di.values()].sort((a, b) => b.count - a.count);
    const giro = exp ? exp.cat === 'giroconti' : preset.mode === 'giro';
    const cats = activeCats().filter(c => c.id !== 'giroconti');
    if (d.cat && d.cat !== 'giroconti' && !cats.find(c => c.id === d.cat)) cats.push(catOf(d.cat) || { id: d.cat, name: d.cat, icon: '•' });
    const pm = payMethods(); const accs = S.accounts;
    d.from = accs.some(a => a.id === d.pay) ? d.pay : (accs.find(a => a.id === S.settings.defaultPay) || accs[0])?.id;
    d.to = exp ? (exp.to || '') : (preset.to ?? (accs.find(a => a.id !== d.from)?.id || ''));
    const title = g => isNew ? (g ? 'Nuovo giroconto' : 'Nuova spesa') : (g ? 'Modifica giroconto' : 'Modifica spesa');
    const html = `<div class="sheet-h"><h2 id="e-title">${title(giro)}</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="seg" id="e-mode"><button class="${giro ? '' : 'on'}" data-action="e-mode" data-v="spesa">Spesa</button><button class="${giro ? 'on' : ''}" data-action="e-mode" data-v="giro">🔁 Giroconto</button></div>
      <input class="amount-inp" id="e-amount" inputmode="decimal" autocomplete="off" placeholder="0,00 €" value="${d.amount !== '' ? num2(d.amount) : ''}" aria-label="Importo">
      <div id="e-blk-giro" ${giro ? '' : 'hidden'}>
        <div class="sec-t">Dal conto</div>
        <div class="chips" id="e-from">${accs.map(a => `<button class="chip ${d.from === a.id ? 'on' : ''}" data-action="e-from" data-id="${a.id}">${accIcon(a)} ${esc(a.name)}</button>`).join('')}</div>
        <div class="sec-t">Al conto</div>
        <div class="chips" id="e-to">${accs.map(a => `<button class="chip ${d.to === a.id ? 'on' : ''}" data-action="e-to" data-id="${a.id}">${accIcon(a)} ${esc(a.name)}</button>`).join('')}<button class="chip ${d.to === '' ? 'on' : ''}" data-action="e-to" data-id="">${accs.some(a => a.id === d.from && a.kind === 'cassa') ? '💶 In tasca / altro' : 'Un conto non nell\'app'}</button></div>
        <label class="fld" style="margin-top:12px"><span>Nota (facoltativa)</span><input class="inp" id="e-gdesc" autocomplete="off" placeholder="Giroconto" value="${giro ? esc(d.desc === 'Giroconto' ? '' : d.desc || '') : ''}"></label>
        <div class="tiny muted">Non è una spesa né un'entrata: i soldi escono dal primo conto ed entrano nel secondo, e i saldi stimati di tutti e due si aggiornano.</div>
      </div>
      <div id="e-blk-spesa" ${giro ? 'hidden' : ''}>
      <div class="fld"><span>Descrizione</span>${acBox(`<input class="inp" id="e-desc" autocomplete="off" autocapitalize="sentences" placeholder="Es. Bar, Spesa Conad, Benzina" value="${esc(d.desc)}">`)}</div>
      ${isNew ? `<div class="suggest">${descs.filter(x => x.cat && !catOf(x.cat)?.legacy).slice(0, 10).map(x => `<button class="chip" data-action="e-sugg" data-desc="${esc(x.desc)}">${esc(catIcon(x.cat))} ${esc(x.desc)}</button>`).join('')}</div>` : ''}
      <div class="sec-t">Categoria</div>
      <div class="chips" id="e-cats">${cats.map(c => `<button class="chip ${d.cat === c.id ? 'on' : ''}" data-action="e-cat" data-id="${c.id}">${esc(c.icon)} ${esc(c.name)}</button>`).join('')}</div>
      <div class="sec-t">Pagato con</div>
      <div class="chips" id="e-pays">${pm.map(p => `<button class="chip ${d.pay === p.id ? 'on' : ''}" data-action="e-pay" data-id="${p.id}">${payIcon(p)} ${esc(p.name)}</button>`).join('')}</div>
      </div>
      <label class="fld" style="margin-top:14px"><span>Data</span><input class="inp" type="date" id="e-date" value="${d.date}"></label>
      ${d.rec && String(d.rec).startsWith('plan:') ? '<div class="small muted">Rata della rateizzazione: se cambi l\'importo, il residuo si ricalcola.</div>' : d.rec && !d.manual ? '<div class="small muted">Inserita in automatico dalla versione precedente: correggila o eliminala se non è giusta.</div>' : ''}
      <div class="sheet-actions">${isNew ? '' : '<button class="btn danger" data-action="e-del">Elimina</button>'}<button class="btn primary" data-action="e-save">Salva</button></div>`;
    openSheet(html, { kind: 'editor', draft: d, isNew, di, mode: giro ? 'giro' : 'spesa', title, catTouched: !!d.cat && d.cat !== 'giroconti', payTouched: !!preset.pay, recId: preset.recId, recKey: preset.recKey });
    if (isNew) setTimeout(() => $('#e-amount')?.focus(), 60);
    $('#e-desc').addEventListener('change', ev => applyDesc(ev.target.value));
    attachSuggest($('#e-desc'), q => {
      const a = descs.filter(x => x.desc.toLowerCase().startsWith(q)), b = descs.filter(x => !x.desc.toLowerCase().startsWith(q) && x.desc.toLowerCase().includes(q));
      return [...a, ...b].map(x => ({ value: x.desc, icon: x.cat ? catIcon(x.cat) : '', sub: x.cat ? catName(x.cat) : '' }));
    }, x => applyDesc(x.value));
  }
  function applyDesc(v) {
    const ctx = sheetCtx; if (!ctx || ctx.kind !== 'editor') return;
    const hit = ctx.di.get(v.trim().toLowerCase());
    if (!hit) return;
    if (hit.cat && !ctx.catTouched && catOf(hit.cat) && !catOf(hit.cat).legacy) setChip('e-cats', ctx.draft.cat = hit.cat);
    if (hit.pay && !ctx.payTouched) setChip('e-pays', ctx.draft.pay = hit.pay);
  }
  function setChip(groupId, id) { document.querySelectorAll(`#${groupId} .chip`).forEach(b => b.classList.toggle('on', b.dataset.id === id)); }
  function saveEditor() {
    const ctx = sheetCtx; const d = ctx.draft;
    const amount = parseAmount($('#e-amount').value);
    if (!(amount > 0)) { toast('Inserisci un importo valido'); $('#e-amount').focus(); return; }
    const giro = ctx.mode === 'giro';
    if (giro) {
      if (!S.accounts.some(a => a.id === d.from)) { toast('Scegli il conto da cui partono i soldi'); return; }
      if (d.to === d.from) { toast('Scegli due conti diversi'); return; }
      if (!catOf('giroconti')) S.categories.push({ id: 'giroconti', name: 'Giroconti tra conti', icon: '🔁', notExpense: true });
    } else if (!d.cat || d.cat === 'giroconti') { toast('Scegli una categoria'); return; }
    const date = $('#e-date').value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('Data non valida'); return; }
    const desc = giro ? ($('#e-gdesc').value.trim() || 'Giroconto') : $('#e-desc').value.trim();
    const fields = giro ? { cat: 'giroconti', pay: d.from, to: d.to || null } : { cat: d.cat, pay: d.pay };
    if (!okClosed([date, ctx.isNew ? null : S.expenses.find(x => x.id === d.id)?.date], ctx.isNew ? 'Stai aggiungendo una spesa' : 'Questa spesa è')) return;
    if (ctx.isNew) {
      const e = { id: d.id, date, amount, desc, ...fields, ts: Date.now() };
      if (ctx.recKey) { e.rec = ctx.recId; e.manual = true; S.generated[ctx.recKey] = e.id; }
      S.expenses.push(e); linkManualRecurring(); save(); closeSheet(); render();
      toast(giro ? `Giroconto ${payName(e.pay)} → ${giroTo(e)}: ${eur(amount)}` : `Aggiunta: ${desc || catName(d.cat)} ${eur(amount)}`, 'Annulla', () => { S.expenses = S.expenses.filter(x => x.id !== e.id); if (ctx.recKey) delete S.generated[ctx.recKey]; save(); render(); });
    } else {
      const e = S.expenses.find(x => x.id === d.id);
      if (e) {
        Object.assign(e, { date, amount, desc, ...fields }); if (!giro) delete e.to;
        if (e.planInt !== undefined) e.planInt = round2(Math.max(0, amount - (Number(e.planBollo) || 0)));
        else if (e.planQuota !== undefined) e.planQuota = amount;
      }
      save(); closeSheet(); render(); toast(giro ? 'Giroconto aggiornato' : 'Spesa aggiornata');
    }
  }
  function deleteExpense(id) {
    const idx = S.expenses.findIndex(x => x.id === id); if (idx < 0) return;
    if (!okClosed([S.expenses[idx].date], 'Stai eliminando una spesa')) return;
    const [e] = trashExpenses([id]); save(); closeSheet(); render();
    toast('Spesa eliminata: resta nel cestino per 30 giorni', 'Annulla', () => undoDelete([e.id]));
  }
  function unlinkGenerated(id) { const keys = Object.keys(S.generated).filter(k => S.generated[k] === id); for (const k of keys) delete S.generated[k]; return keys; }

  // ---------- fixing mistakes: trash, import journal, discarded bank lines, duplicates, backups ----------
  const TRASH_DAYS = 30, JOURNAL_KEEP = 20, UNDO_KEY = KEY + '.undo';
  const nOf = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const fmtTs = ts => { const d = new Date(ts); return `${fmtDate(ymd(d))} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const dayNum = s => Math.round(Date.parse(s + 'T12:00') / 864e5);
  function toTrash(type, item, keys = []) { S.trash = S.trash || []; S.trash.unshift({ id: uid(), type, item, keys, at: Date.now() }); }
  function purgeTrash() { const lim = Date.now() - TRASH_DAYS * 864e5; S.trash = (S.trash || []).filter(t => t.at >= lim); }
  function putBack(t) {
    if (t.type === 'income') { S.incomes = S.incomes || []; if (!S.incomes.some(x => x.id === t.item.id)) S.incomes.push(t.item); return; }
    if (!S.expenses.some(x => x.id === t.item.id)) S.expenses.push(t.item);
    for (const k of t.keys || []) if (!S.generated[k]) S.generated[k] = t.item.id;
  }
  function restoreTrash(tid) {
    const i = (S.trash || []).findIndex(t => t.id === tid); if (i < 0) return false;
    if (!okClosed([S.trash[i].item.date], 'Stai ripristinando una voce')) return false;
    const [t] = S.trash.splice(i, 1); putBack(t); return true;
  }
  function undoDelete(itemIds) {
    const set = new Set(itemIds); const back = (S.trash || []).filter(t => set.has(t.item.id));
    S.trash = S.trash.filter(t => !set.has(t.item.id)); for (const t of back) putBack(t); save(); render();
  }
  function trashExpenses(ids) {
    const set = new Set(ids); const del = S.expenses.filter(e => set.has(e.id));
    S.expenses = S.expenses.filter(e => !set.has(e.id));
    for (const e of del) toTrash('expense', e, unlinkGenerated(e.id));
    return del;
  }
  function openTrash() {
    purgeTrash(); const list = S.trash || [];
    openSheet(`<div class="sheet-h"><h2>Cestino</h2><button class="icon-btn" data-action="close-sub" aria-label="Indietro">✕</button></div>
      <div class="small muted" style="margin-bottom:8px">Spese ed entrate eliminate negli ultimi ${TRASH_DAYS} giorni. Dopo spariscono da sole.</div>
      ${list.length ? `<ul class="list">${list.map(t => { const x = t.item; const inc = t.type === 'income';
        return `<li class="item"><div class="ico">${inc ? '💶' : esc(catIcon(x.cat))}</div><div class="grow"><div class="t">${esc(inc ? (x.desc || x.group) : (x.desc || catName(x.cat)))}</div>
          <div class="s">${inc ? 'Entrata' : 'Spesa'} del ${fmtDate(x.date)} · eliminata il ${fmtTs(t.at)}</div></div><div class="a">${inc ? '+' : ''}${eur(x.amount)}</div>
          <button class="btn sm" style="margin-left:8px" data-action="trash-restore" data-id="${t.id}">Ripristina</button></li>`; }).join('')}</ul>
        <div class="btn-row" style="margin-top:10px"><button class="btn danger" data-action="trash-empty">Svuota il cestino</button></div>` : '<div class="empty">Il cestino è vuoto</div>'}`, { kind: 'trash' });
  }
  // import journal
  function journalAdd(entry) {
    S.journal = [{ id: entry.id || uid(), at: Date.now(), ...entry }, ...(S.journal || [])].slice(0, JOURNAL_KEEP);
  }
  function journalSummary(j) {
    const c = j.counts || {}; const parts = [];
    if (c.exp) parts.push(nOf(c.exp, 'spesa', 'spese')); if (c.inc) parts.push(nOf(c.inc, 'entrata', 'entrate')); if (c.gir) parts.push(nOf(c.gir, 'giroconto', 'giroconti'));
    if (c.card) parts.push(nOf(c.card, 'estratto carta', 'estratti carta')); if (c.patch) parts.push(nOf(c.patch, 'correzione', 'correzioni')); if (c.del) parts.push(nOf(c.del, 'eliminata', 'eliminate'));
    return parts.join(', ') || (j.kind === 'replace' || j.kind === 'backup' ? 'tutti i dati sostituiti' : 'nessuna modifica');
  }
  function openJournal() {
    const list = S.journal || []; let snapId = null;
    try { snapId = JSON.parse(localStorage.getItem(UNDO_KEY) || 'null')?.id || null; } catch (e) { /* no snapshot */ }
    const can = j => !j.undone && ((j.kind !== 'replace' && j.kind !== 'backup') || (j.canUndo && snapId === j.id));
    const icon = { banca: '🏦', file: '📄', replace: '♻️', backup: '⏪' };
    openSheet(`<div class="sheet-h"><h2>Importazioni</h2><button class="icon-btn" data-action="close-sub" aria-label="Indietro">✕</button></div>
      <div class="small muted" style="margin-bottom:8px">Ogni import dalla banca, file di aggiornamento o ripristino. "Annulla" toglie tutto quello che ha aggiunto e rimette quello che ha cambiato.</div>
      ${list.length ? `<ul class="list">${list.map(j => `<li class="item${j.undone ? ' dim' : ''}"><div class="ico">${icon[j.kind] || '📄'}</div>
        <div class="grow"><div class="t">${esc(j.label || 'Import')}</div><div class="s">${fmtTs(j.at)} · ${esc(journalSummary(j))}</div>${j.undone ? `<div class="tiny muted">Annullato il ${fmtTs(j.undone)}</div>` : !can(j) ? '<div class="tiny muted">Non più annullabile: c\'è stato un altro ripristino dopo</div>' : ''}</div>
        ${can(j) ? `<button class="btn sm" data-action="journal-undo" data-id="${j.id}">Annulla</button>` : ''}</li>`).join('')}</ul>` : '<div class="empty">Nessun import registrato finora</div>'}`, { kind: 'journal' });
  }
  function undoImport(jid) {
    const j = (S.journal || []).find(x => x.id === jid); if (!j || j.undone) return;
    if (j.kind === 'replace' || j.kind === 'backup') {
      let snap = null; try { snap = JSON.parse(localStorage.getItem(UNDO_KEY) || 'null'); } catch (e) { /* unreadable */ }
      if (!snap || snap.id !== j.id) { toast('Non si può più annullare'); return; }
      if (!confirm(`Tornare ai dati di prima del ${j.kind === 'backup' ? 'ripristino' : 'caricamento'} del ${fmtTs(j.at)}? Le modifiche fatte dopo si perdono.`)) return;
      S = normalize(snap.data); try { localStorage.removeItem(UNDO_KEY); } catch (e) { /* ignore */ }
      runRecurring(); save(); closeSheet(); render(); toast('Fatto: dati di prima rimessi'); return;
    }
    const nE = (j.addedExp || []).length, nI = (j.addedInc || []).length, nP = (j.patchedExp || []).length + (j.patchedRec || []).length;
    if (!confirm(`Annullare "${j.label}" del ${fmtTs(j.at)}? Tolgo ${nOf(nE, 'spesa', 'spese')} e ${nOf(nI, 'entrata', 'entrate')} aggiunte (anche se le hai modificate dopo)${nP ? ` e rimetto ${nP} voci com'erano` : ''}${(j.deletedExp || []).length ? `, e ripristino ${(j.deletedExp || []).length} spese eliminate` : ''}.`)) return;
    const addE = new Set(j.addedExp || []);
    for (const e of S.expenses) if (addE.has(e.id)) unlinkGenerated(e.id);
    S.expenses = S.expenses.filter(e => !addE.has(e.id));
    const addI = new Set(j.addedInc || []); S.incomes = (S.incomes || []).filter(i => !addI.has(i.id));
    for (const p of j.patchedExp || []) { const i = S.expenses.findIndex(x => x.id === p.id); if (i >= 0) S.expenses[i] = p.before; }
    for (const p of j.patchedRec || []) { const i = S.recurring.findIndex(x => x.id === p.id); if (i >= 0) S.recurring[i] = p.before; }
    for (const e of j.deletedExp || []) if (!S.expenses.some(x => x.id === e.id)) S.expenses.push(e);
    for (const [key, ids] of Object.entries(j.addedOther || {})) {
      const set = new Set(ids);
      const used = id => S.expenses.some(e => e.cat === id || e.pay === id || e.to === id) || (S.incomes || []).some(i => i.account === id);
      S[key] = S[key].filter(x => !set.has(x.id) || (key !== 'recurring' && key !== 'funds' && used(x.id)));
    }
    for (const [k, prev] of Object.entries(j.generatedSet || {})) { if (prev === null) delete S.generated[k]; else S.generated[k] = prev; }
    for (const k of j.seen || []) { delete S.bankSeen[k]; delete S.bankIgnored[k]; }
    for (const id of j.bankKeyedExp || []) { const e = S.expenses.find(x => x.id === id); if (e) delete e.bankKey; }
    for (const id of j.bankKeyedInc || []) { const i = (S.incomes || []).find(x => x.id === id); if (i) delete i.bankKey; }
    for (const st of j.statements || []) { const c = S.cards.find(x => x.id === st.card); if (!c) continue; if (st.before) c.statements[st.ym] = st.before; else delete c.statements[st.ym]; }
    j.undone = Date.now(); save(); render(); openJournal(); toast(`Import annullato: tolte ${nOf(nE, 'spesa', 'spese')} e ${nOf(nI, 'entrata', 'entrate')}`);
  }
  // whole-state replacement (backup file or automatic backup) that can be undone
  function replaceState(o, entry) {
    const id = uid(); let canUndo = !!S.expenses.length;
    if (canUndo) try { localStorage.setItem(UNDO_KEY, JSON.stringify({ id, data: S })); } catch (e) { canUndo = false; }
    S = normalize(o); purgeTrash();
    journalAdd({ id, ...entry, canUndo, counts: { exp: S.expenses.length, inc: (S.incomes || []).length } });
    runRecurring(); closeYears(); save(); closeSheet(); render();
    toast(`${entry.kind === 'backup' ? 'Backup rimesso' : 'Dati caricati'}: ${S.expenses.length} spese${canUndo ? ' · puoi annullare da Impostazioni → Importazioni' : ''}`, null, null, 7000);
  }
  // bank lines you unchecked: they never come back by themselves
  function ignoredList() {
    return Object.entries(S.bankSeen).filter(([, v]) => v === 'ignorato').map(([key, v]) => {
      const [date, amount, op] = key.replace(/#\d+$/, '').split('|'); const d = S.bankIgnored[key] || {};
      return { key, date, amount: Number(amount), text: d.party || op || '', acc: d.acc, at: d.at };
    }).sort((a, b) => b.date.localeCompare(a.date));
  }
  function openIgnored() {
    const list = ignoredList();
    openSheet(`<div class="sheet-h"><h2>Movimenti della banca scartati</h2><button class="icon-btn" data-action="close-sub" aria-label="Indietro">✕</button></div>
      <div class="small muted" style="margin-bottom:8px">Sono quelli a cui hai tolto la spunta durante l'import. Se ne ripristini uno, te lo ripropongo la prossima volta che importi il file della banca.</div>
      ${list.length ? `<ul class="list">${list.map(x => `<li class="item"><div class="grow"><div class="t">${esc(x.text)}</div><div class="s">${fmtDate(x.date)}${x.acc ? ' · ' + esc(S.accounts.find(a => a.id === x.acc)?.name || '') : ''}</div></div>
        <div class="a ${x.amount > 0 ? 'delta-down' : ''}">${x.amount > 0 ? '+' : ''}${eur(Math.abs(x.amount))}</div><button class="btn sm" style="margin-left:8px" data-action="ign-restore" data-key="${esc(x.key)}">Ripristina</button></li>`).join('')}</ul>` : '<div class="empty">Nessun movimento scartato</div>'}`, { kind: 'ignored' });
  }
  // possible duplicates: same amount, close dates and a reason to think it's the same payment
  function findDups() {
    const nd = S.notDup || {}; const out = [];
    const realTs = e => e.ts && (e.ts - Date.parse(e.date)) % 60000 !== 0;
    const by = new Map();
    for (const e of S.expenses) { if (e.cat === 'giroconti' || e.planFor) continue; const k = Math.round(e.amount * 100); if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
    for (const arr of by.values()) {
      if (arr.length < 2) continue;
      arr.sort((a, b) => a.date.localeCompare(b.date));
      for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i], b = arr[j]; const dd = dayNum(b.date) - dayNum(a.date); if (dd > 3) break;
        const pk = [a.id, b.id].sort().join('|'); if (nd[pk]) continue;
        const sameDesc = !!a.desc && a.desc.trim().toLowerCase() === (b.desc || '').trim().toLowerCase();
        const bank = !!a.bankKey !== !!b.bankKey;
        const auto = !!(a.rec && !a.manual) !== !!(b.rec && !b.manual) && (sameDesc || a.cat === b.cat);
        const tap = dd === 0 && sameDesc && realTs(a) && realTs(b) && Math.abs(a.ts - b.ts) < 15 * 60000 && !a.bankKey && !b.bankKey;
        if ((bank && a.amount >= 1) || auto || tap) out.push({ a, b, pk, why: tap ? 'inserita due volte di seguito' : bank ? 'una arriva dalla banca, l\'altra a mano' : 'una era automatica, l\'altra a mano' });
      }
    }
    return out.sort((x, y) => y.b.date.localeCompare(x.b.date));
  }
  function openDups() {
    const list = findDups().slice(0, 60);
    const side = (e, pk, other) => `<div class="dup-side"><div class="t">${esc(e.desc || catName(e.cat))}</div><div class="s">${fmtDate(e.date)} · ${esc(catName(e.cat))} · ${esc(payName(e.pay))}${e.bankKey ? ' · 🏦 banca' : ''}${e.rec && !e.manual ? ' · auto' : ''}</div>
      <div class="row between" style="margin-top:4px"><b class="num">${eur(e.amount)}</b><button class="btn sm danger" data-action="dup-del" data-id="${e.id}" data-other="${other.id}">Elimina</button></div></div>`;
    openSheet(`<div class="sheet-h"><h2>Possibili doppioni</h2><button class="icon-btn" data-action="close-sub" aria-label="Indietro">✕</button></div>
      <div class="small muted" style="margin-bottom:8px">Spese con lo stesso importo e date vicine. Elimina quella in più (finisce nel cestino) oppure tocca "Non sono doppioni" e non te la ripropongo.</div>
      ${list.length ? list.map(x => `<div class="card dup"><div class="tiny muted" style="margin-bottom:6px">${esc(x.why)}</div><div class="dup-row">${side(x.a, x.pk, x.b)}${side(x.b, x.pk, x.a)}</div>
        <div class="btn-row" style="margin-top:6px"><button class="btn sm" data-action="dup-ok" data-key="${x.pk}">Non sono doppioni</button></div></div>`).join('') : '<div class="empty">Nessun doppione trovato ✓</div>'}`, { kind: 'dups' });
  }
  async function openBackups() {
    if (!NATIVE || !Fs) { toast('Disponibile solo nell\'app sul telefono'); return; }
    let files = [];
    try {
      const r = await Fs.Filesystem.readdir({ path: AUTO_DIR, directory: Fs.Directory.Documents });
      files = (r.files || []).map(f => typeof f === 'string' ? { name: f } : f).filter(f => /^SpeseSmart-backup-\d{4}-\d{2}-\d{2}\.json$/.test(f.name)).sort((a, b) => b.name.localeCompare(a.name));
    } catch (e) { toast('Non riesco a leggere la cartella Documents/SpeseSmart'); return; }
    openSheet(`<div class="sheet-h"><h2>Ripristina un backup</h2><button class="icon-btn" data-action="close-sub" aria-label="Indietro">✕</button></div>
      <div class="small muted" style="margin-bottom:8px">Le copie che l'app salva ogni giorno in Documents/SpeseSmart (le ultime ${AUTO_KEEP}). Il ripristino sostituisce tutti i dati con quelli del giorno scelto, e si può annullare da Importazioni.</div>
      ${files.length ? `<ul class="list">${files.map(f => { const d = f.name.slice(18, 28); const mt = Number(f.mtime) || 0;
        return `<li class="item"><div class="ico">⏪</div><div class="grow"><div class="t">${fmtDay(d)}</div><div class="s">${mt ? `ultima copia alle ${pad(new Date(mt).getHours())}:${pad(new Date(mt).getMinutes())}` : esc(f.name)}</div></div>
          <button class="btn sm" data-action="bkp-restore" data-name="${esc(f.name)}">Ripristina</button></li>`; }).join('')}</ul>` : '<div class="empty">Nessun backup trovato</div>'}`, { kind: 'backups' });
  }
  async function restoreBackup(name) {
    let o;
    try { const r = await Fs.Filesystem.readFile({ path: `${AUTO_DIR}/${name}`, directory: Fs.Directory.Documents, encoding: Fs.Encoding.UTF8 }); o = JSON.parse(r.data); if (!o || !Array.isArray(o.expenses)) throw new Error(); }
    catch (e) { toast('Questo backup non si riesce a leggere'); return; }
    const d = name.slice(18, 28);
    if (!confirm(`Rimettere i dati del backup del ${fmtDate(d)}? Contiene ${o.expenses.length} spese, oggi ne hai ${S.expenses.length}. Tutto il resto torna com'era quel giorno; potrai annullare da Importazioni.`)) return;
    replaceState(o, { kind: 'backup', label: `Backup del ${fmtDate(d)}` });
  }
  // balance check: what the app expected against what the bank says
  function openQuadratura(accId, prev, est, v, d, ts) {
    const acc = S.accounts.find(a => a.id === accId); const diff = round2(v - est);
    const afterBal = e => (e.rec && !e.manual ? e.date > prev.date : (e.ts || 0) > prev.ts) && (e.ts || 0) < ts;
    const outs = sortExp(S.expenses.filter(e => e.pay === accId && afterBal(e))).reverse();
    const ins = sortExp(S.expenses.filter(e => e.to === accId && e.pay !== accId && afterBal(e))).reverse();
    const incs = (S.incomes || []).filter(i => i.account === accId && (i.ts || 0) > prev.ts && (i.ts || 0) < ts).sort((a, b) => b.date.localeCompare(a.date));
    const debits = [];
    for (const card of S.cards.filter(c => c.account === accId)) for (let k = -3; k <= 0; k++) {
      const t = todayStr(); const ym = ymKey(...addMonth(+t.slice(0, 4), +t.slice(5, 7), k)); const dd = debitDate(card, ym);
      const amt = round2(statementAmount(card, ym) + planDue(card, ym)); if (amt > 0 && dd > prev.date && dd <= d) debits.push({ card, ym, dd, amt });
    }
    const moves = [...outs.map(e => itemHtml(e, true)), ...ins.map(e => itemHtml(e, true)),
      ...incs.map(i => `<li class="item" data-action="inc-edit" data-id="${i.id}"><div class="ico">💶</div><div class="grow"><div class="t">${esc(i.desc || i.group)}</div><div class="s">${fmtDate(i.date)} · entrata</div></div><div class="a delta-down">+${eur(i.amount)}</div></li>`),
      ...debits.map(x => `<li class="item"><div class="ico">${cardIcon(x.card, 24)}</div><div class="grow"><div class="t">Addebito ${esc(x.card.name)}</div><div class="s">${fmtDate(x.dd)} · spese di ${MESI[+x.ym.slice(5) - 1].toLowerCase()}</div></div><div class="a">${eur(x.amt)}</div></li>`)];
    openSheet(`<div class="sheet-h"><h2>Quadratura ${esc(acc.name)}</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="acc-lines"><div><span>Saldo che hai scritto</span><b class="num">${eur(v)}</b></div><div><span>Stima dell'app</span><b class="num">${eur(est)}</b></div>
        <div style="border-top:1px solid var(--line);margin-top:4px;padding-top:6px"><b>Differenza</b><b class="num ${diff < 0 ? 'neg' : 'delta-down'}">${diff > 0 ? '+' : ''}${eur(diff)}</b></div></div>
      <div class="small" style="margin:8px 0">${acc.kind === 'cassa' ? (diff < 0 ? `Nel gruzzolo ci sono ${eur(-diff)} in meno di quanto pensava l'app: forse contanti presi e spesi senza registrarli.` : `Nel gruzzolo ci sono ${eur(diff)} in più di quanto pensava l'app: forse contanti messi da parte senza registrarli.`)
        : diff < 0 ? `Sul conto ci sono ${eur(-diff)} in meno di quanto pensava l'app. Di solito sono prelievi spesi in contanti o spese non registrate.` : `Sul conto ci sono ${eur(diff)} in più di quanto pensava l'app. Forse un'entrata non registrata o una spesa contata due volte.`}</div>
      <div class="sec-t">Movimenti contati dal saldo del ${fmtDate(prev.date)} · ${moves.length}</div>
      ${moves.length ? `<ul class="list">${moves.join('')}</ul>` : '<div class="empty">Nessuno</div>'}
      <div class="tiny muted" style="margin-top:6px">Tocca un movimento per correggerlo. Il saldo nuovo resta quello che hai scritto.</div>
      ${diff < 0 ? `<label class="fld" style="margin-top:10px"><span>Registra la differenza come spesa in contanti, nella categoria</span><select class="inp" id="q-cat">${S.categories.filter(c => !c.legacy && !c.notExpense).map(c => `<option value="${c.id}" ${c.id === 'varie' ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('')}</select></label>` : ''}
      <div class="sheet-actions"><button class="btn" data-action="close">Va bene così</button><button class="btn primary" data-action="q-save" data-id="${accId}" data-diff="${diff}" data-date="${d}" data-ts="${ts}">${diff < 0 ? 'Registra la spesa' : 'Registra l\'entrata'}</button></div>`, { kind: 'quadratura' });
  }

  // ---------- reminders: record, skip, card instalments ----------
  function skipDue(key, label) {
    S.generated[key] = 'skip'; save(); render();
    toast(`${label}: saltata questo mese`, 'Annulla', () => { delete S.generated[key]; save(); render(); });
  }
  function openPlanPay(cardId, ym) {
    const card = S.cards.find(c => c.id === cardId); if (!card?.plan) return;
    const rem = planRemaining(card); const p = card.plan;
    const est = planEstimate(card, rem) || { quota: 0, bollo: Number(p.bollo) || 0, int: planLastInt(card) };
    const [y, m] = ym.split('-').map(Number); const date = `${ym}-${pad(Math.min(Number(card.debitDay) || 15, daysIn(y, m)))}`;
    openSheet(`<div class="sheet-h"><h2>Rata ${esc(card.name)} · ${MESI[m - 1].toLowerCase()} ${y}</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="small muted" style="margin-bottom:10px">Residuo prima di questa rata: <b>${eur(rem)}</b>. Copia gli importi dall'estratto conto: la rata passa insieme all'addebito della carta.</div>
      <label class="fld"><span>Quota che scala il residuo (€)${p.mode !== 'fixed' ? ` · ${pctFmt(p.pct)} del residuo` : ''}</span><input class="inp" id="p-quota" inputmode="decimal" value="${num2(est.quota)}"></label>
      <label class="fld"><span>Bollo (€)</span><input class="inp" id="p-bollo" inputmode="decimal" value="${num2(est.bollo)}"></label>
      <label class="fld"><span>Addebito finanziario / interessi (€)</span><input class="inp" id="p-int" inputmode="decimal" value="${num2(est.int)}"></label>
      <label class="fld"><span>Data dell'addebito</span><input class="inp" type="date" id="p-date" value="${date}"></label>
      <div class="card" style="margin:4px 0 0"><div class="acc-lines"><div><span>Totale della rata</span><b class="num" id="p-tot"></b></div><div><span>Residuo dopo la rata</span><b class="num" id="p-after"></b></div></div></div>
      <div class="tiny muted" style="margin-top:6px">La quota va nella categoria ${esc(catName(p.cat || 'rate'))}, bollo e interessi in ${esc(catName(p.feeCat || 'varie'))}: sono costi veri della rateizzazione.</div>
      <div class="sheet-actions"><button class="btn" data-action="plan-skip" data-id="${card.id}" data-ym="${ym}">Salta</button><button class="btn primary" data-action="pp-save">Registra</button></div>`, { kind: 'planpay', cardId, ym, rem });
    const upd = () => {
      const q = parseAmount($('#p-quota').value) || 0, b = parseAmount($('#p-bollo').value) || 0, i = parseAmount($('#p-int').value) || 0;
      $('#p-tot').textContent = eur(round2(q + b + i)); $('#p-after').textContent = eur(round2(Math.max(0, rem - q)));
    };
    for (const id of ['p-quota', 'p-bollo', 'p-int']) $('#' + id).addEventListener('input', upd);
    upd();
  }
  function savePlanPay() {
    const { cardId, ym } = sheetCtx; const card = S.cards.find(c => c.id === cardId); if (!card) return;
    const quota = parseAmount($('#p-quota').value), bollo = parseAmount($('#p-bollo').value) || 0, int = parseAmount($('#p-int').value) || 0;
    if (!isFinite(quota) || quota < 0 || bollo < 0 || int < 0) { toast('Controlla gli importi'); return; }
    if (round2(quota + bollo + int) <= 0) { toast('Scrivi almeno un importo'); return; }
    const date = $('#p-date').value; if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('Data non valida'); return; }
    if (!okClosed([date], 'Stai registrando una rata')) return;
    const [y, m] = ym.split('-').map(Number); const planFor = ymKey(...addMonth(y, m, -1));
    const base = { date, pay: card.id, rec: 'plan:' + card.id, manual: true, planFor, ts: Date.now() };
    const items = [];
    if (quota > 0) items.push({ id: uid(), ...base, amount: round2(quota), cat: card.plan.cat || 'rate', desc: `Rata ${card.name}`, planQuota: round2(quota) });
    if (bollo + int > 0) items.push({ id: uid(), ...base, amount: round2(bollo + int), cat: card.plan.feeCat || 'varie', desc: `Bollo e interessi ${card.name}`, planQuota: 0, planBollo: round2(bollo), planInt: round2(int) });
    S.expenses.push(...items); S.generated[planKey(card, ym)] = items[0].id;
    save(); closeSheet(); render();
    toast(`Rata registrata: ${eur(round2(quota + bollo + int))} · residuo ${eur(planRemaining(card))}`, 'Annulla', () => {
      const ids = new Set(items.map(e => e.id)); S.expenses = S.expenses.filter(e => !ids.has(e.id)); delete S.generated[planKey(card, ym)]; save(); render();
    });
  }
  function openPlanHistory(cardId) {
    const card = S.cards.find(c => c.id === cardId); if (!card) return;
    const list = sortExp(planItems(card)).reverse();
    const q = round2(list.reduce((a, e) => a + planQuotaOf(e), 0)), f = round2(sum(list) - q);
    openSheet(`<div class="sheet-h"><h2>Rate ${esc(card.name)}</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="acc-lines"><div><span>Quote che hanno scalato il residuo</span><b class="num">${eur(q)}</b></div><div><span>Bollo e interessi pagati</span><b class="num">${eur(f)}</b></div><div><span>Residuo oggi</span><b class="num">${eur(planRemaining(card))}</b></div></div>
      ${list.length ? `<ul class="list" style="margin-top:10px">${list.map(e => itemHtml(e, true)).join('')}</ul>` : '<div class="empty">Nessuna rata registrata</div>'}
      <div class="tiny muted" style="margin-top:8px">Tocca una rata per correggerla o eliminarla: il residuo si ricalcola da solo.</div>`, { kind: 'planhist', cardId });
  }
  function openPlanFix(cardId) {
    const card = S.cards.find(c => c.id === cardId); if (!card?.plan) return;
    const rem = planRemaining(card);
    openSheet(`<div class="sheet-h"><h2>Correggi il residuo</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="small muted" style="margin-bottom:10px">Scrivi il debito residuo che vedi sull'ultimo estratto conto di ${esc(card.name)}, dopo l'ultima rata registrata. Secondo l'app oggi è ${eur(rem)}. Le rate già registrate restano nelle spese.</div>
      <label class="fld"><span>Residuo vero (€)</span><input class="inp" id="pf-debt" inputmode="decimal" value="${num2(rem)}"></label>
      <div class="sheet-actions"><button class="btn primary" data-action="pf-save">Salva</button></div>`, { kind: 'planfix', cardId });
  }
  function savePlanFix() {
    const card = S.cards.find(c => c.id === sheetCtx.cardId); if (!card?.plan) return;
    const v = parseAmount($('#pf-debt').value); if (!(v >= 0)) { toast('Importo non valido'); return; }
    const old = planRemaining(card);
    // the residual you type is the one before the next instalment not yet recorded
    card.plan = { ...card.plan, debt: round2(v), start: planNext(card) };
    save(); closeSheet(); render(); toast(`Residuo corretto: ${eur(old)} → ${eur(v)}`);
  }
  // entries that the old version added by itself: to check once
  function autoEntries() {
    const t = todayStr(); const from = ymKey(...addMonth(+t.slice(0, 4), +t.slice(5, 7), -1)) + '-01';
    return sortExp(S.expenses.filter(e => e.rec && !e.manual && e.date >= from)).reverse();
  }
  function openAutoReview() {
    const list = autoEntries();
    openSheet(`<div class="sheet-h"><h2>Spese inserite in automatico</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="small muted" style="margin-bottom:8px">Tocca una spesa per correggerla, 🗑 per eliminarla. Quando elimini una spesa fissa o una rata, torna tra i promemoria "In arrivo e da registrare" così la registri tu con l'importo vero.</div>
      ${list.length ? `<ul class="list">${list.map(e => itemHtml(e, true).replace('</li>', `<button class="icon-btn" data-action="auto-del" data-id="${e.id}" aria-label="Elimina" style="margin-left:6px">🗑</button></li>`)).join('')}</ul>` : '<div class="empty">Nessuna ✓</div>'}
      <div class="sheet-actions"><button class="btn primary" data-action="auto-done">${list.length ? 'Tieni le altre, ho finito' : 'Fatto'}</button></div>`, { kind: 'autoreview' });
  }


  // ---------- settings ----------
  function openSettings() {
    const keep = sheetCtx?.kind === 'settings' ? sheet.scrollTop : 0;
    setTimeout(() => { if (keep) sheet.scrollTop = keep; }, 0);
    const pm = payMethods();
    const persisted = UI.persisted === true ? 'attiva' : UI.persisted === false ? 'non concessa dal browser' : 'verifica…';
    const html = `<div class="sheet-h"><h2>Impostazioni</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="card"><h2>Generale</h2>
        <label class="fld"><span>Budget mensile (€, 0 = nessuno)</span><input class="inp" id="s-budget" inputmode="decimal" value="${num2(S.settings.budget || 0)}"></label>
        <label class="fld"><span>Nome e cognome (per riconoscere i bonifici a te stesso)</span><input class="inp" id="s-name" value="${esc(S.settings.myName || '')}" placeholder="Es. Mario Rossi"></label>
        <label class="fld"><span>Pagamento predefinito</span><select class="inp" id="s-pay">${pm.map(p => `<option value="${p.id}" ${S.settings.defaultPay === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <button class="btn primary" data-action="s-save-gen">Salva</button></div>
      <div class="card"><h2>Categorie</h2><ul class="set-list">${S.categories.map(c => `<li data-action="cat-edit" data-id="${c.id}" class="${c.hidden ? 'dim' : ''}">${moveBtns('categories', c.id)}<span>${esc(c.icon)}</span><span class="grow">${esc(c.name)}${c.legacy ? ' <span class="badge">storico</span>' : ''}${c.notExpense ? ' <span class="badge">non è spesa</span>' : ''}${c.budget === false ? ' <span class="badge">fuori budget</span>' : ''}${c.hidden ? ' <span class="badge">nascosta</span>' : ''}</span><span class="chev">›</span></li>`).join('')}</ul>
        <button class="btn" style="margin-top:8px" data-action="cat-edit" data-id="">+ Nuova categoria</button></div>
      <div class="card"><h2>Conti correnti</h2><ul class="set-list">${S.accounts.map(a => `<li data-action="acc-edit" data-id="${a.id}" class="${a.excluded ? 'dim' : ''}">${moveBtns('accounts', a.id)}<span>🏦</span><span class="grow">${esc(a.name)}${a.excluded ? ' <span class="badge">fuori dal totale</span>' : ''}</span><span class="chev">›</span></li>`).join('')}</ul>
        <button class="btn" style="margin-top:8px" data-action="acc-edit" data-id="">+ Nuovo conto</button></div>
      <div class="card"><h2>Fondi pensione</h2><ul class="set-list">${S.funds.map(f => `<li data-action="fund-edit" data-id="${f.id}">${moveBtns('funds', f.id)}<span>🏛️</span><span class="grow">${esc(f.name)}</span><span class="chev">›</span></li>`).join('') || '<li class="muted">Nessuno</li>'}</ul>
        <button class="btn" style="margin-top:8px" data-action="fund-edit" data-id="">+ Nuovo fondo pensione</button></div>
      <div class="card"><h2>Carte di credito</h2><ul class="set-list">${S.cards.map(c => `<li data-action="card-edit" data-id="${c.id}">${moveBtns('cards', c.id)}<span>${cardIcon(c, 22)}</span><span class="grow">${esc(c.name)}<div class="tiny muted">Addebito il ${c.debitDay} del mese dopo su ${esc(S.accounts.find(a => a.id === c.account)?.name || '—')}${Number(c.limit) ? ` · plafond ${eur(Number(c.limit))}` : ''}${c.plan?.debt ? ` · rateizzazione ${c.plan.mode === 'fixed' ? eur(Number(c.plan.rata)) + '/mese' : pctFmt(c.plan.pct) + ' del residuo'}` : ''}</div></span><span class="chev">›</span></li>`).join('')}</ul>
        <button class="btn" style="margin-top:8px" data-action="card-edit" data-id="">+ Nuova carta</button></div>
      <div class="card"><h2>Spese fisse (promemoria)</h2><div class="tiny muted" style="margin-bottom:6px">Non si aggiungono da sole: te le ricordo in Oggi e le registri tu con l'importo vero.</div><ul class="set-list">${S.recurring.map(r => `<li data-action="rec-edit" data-id="${r.id}" class="${r.active ? '' : 'dim'}"><span>${esc(catIcon(r.cat))}</span><span class="grow">${esc(r.desc)}<div class="tiny muted">${eur(Number(r.amount))} · ${r.freq === 'annuale' ? `ogni anno a ${MESI[(Number(r.month) || 1) - 1].toLowerCase()}` : 'ogni mese'}, ${r.variable ? 'giorno variabile' : `giorno ${r.day}`} · ${esc(payName(r.pay))}${r.active ? '' : ' · disattivata'}</div></span><span class="chev">›</span></li>`).join('') || '<li class="muted">Nessuna</li>'}</ul>
        <button class="btn" style="margin-top:8px" data-action="rec-edit" data-id="">+ Nuova spesa fissa</button></div>
      ${NATIVE ? `<div class="card"><h2>Backup automatico</h2>
        <label class="check"><input type="checkbox" id="s-auto" ${S.settings.autoBackup !== false ? 'checked' : ''}> Salva da solo una copia dei dati sul telefono</label>
        <div class="small muted">A ogni modifica l'app aggiorna la copia del giorno nella cartella <b>Documents/SpeseSmart</b> della memoria interna. In "I miei file": Memoria interna → Documents → SpeseSmart (la categoria "Documenti" non mostra questi file). Tiene le ultime ${AUTO_KEEP} giornate e cancella le più vecchie. Per ripristinare: Importa → scegli il file da quella cartella.</div>
        <div class="small" style="margin-top:8px">${S.settings.autoBackupError ? `<span class="neg">Ultimo tentativo non riuscito: ${esc(S.settings.autoBackupError)}</span>` : S.settings.autoBackupAt ? `Ultima copia: ${fmtDate(ymd(new Date(S.settings.autoBackupAt)))} alle ${new Date(S.settings.autoBackupAt).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : 'Nessuna copia ancora'}</div>
        ${S.settings.autoBackupUri ? `<div class="tiny muted" style="margin-top:4px;word-break:break-all">Percorso: ${esc(decodeURIComponent(S.settings.autoBackupUri.replace(/^file:\/\//, '')))}</div>` : ''}
        <div class="btn-row"><button class="btn" data-action="auto-now">Salva una copia adesso</button>${S.settings.autoBackupUri ? '<button class="btn" data-action="auto-share">Condividi l\'ultima copia</button>' : ''}</div>
        <div class="tiny muted" style="margin-top:8px">La copia resta sul telefono: per averla anche fuori, ogni tanto usa "Backup (.json)" e salvalo su Drive.</div></div>` : ''}
      ${Object.keys(S.settings.closedYears || {}).length ? `<div class="card"><h2>Anni chiusi</h2>
        <div class="small muted">Il 1° gennaio l'anno prima si chiude da solo: ${archEnabled() ? 'l\'app salva l\'Excel e l\'archivio nella cartella <b>Documents/SpeseSmart/Archivio</b> e li aggiorna se correggi qualcosa. ' : ''}I dati restano consultabili nell'app e le modifiche chiedono conferma. Per ripristinare un anno: Importa → il file SpeseSmart-archivio dell'anno (aggiunge solo le voci che mancano).</div>
        <ul class="set-list">${Object.entries(S.settings.closedYears).sort((a, b) => b[0].localeCompare(a[0])).map(([y, st]) => `<li><span>🔒</span><span class="grow">${y}<div class="tiny muted">chiuso il ${fmtDate(ymd(new Date(st.at)))}${st.err ? ` · <span class="neg">archivio non salvato: ${esc(st.err)}</span>` : st.savedAt ? ` · archivio aggiornato il ${fmtDate(ymd(new Date(st.savedAt)))}` : archEnabled() ? ' · archivio in preparazione' : ''}</div></span><button class="btn" data-action="excel-y" data-id="${y}">Excel</button></li>`).join('')}</ul>
        ${archEnabled() ? '<div class="btn-row"><button class="btn" data-action="arch-now">Salva di nuovo l\'archivio</button></div>' : ''}</div>` : ''}
      <div class="card"><h2>Correggere gli errori</h2><ul class="set-list">
        <li data-action="trash-open"><span>🗑️</span><span class="grow">Cestino<div class="tiny muted">${(S.trash || []).length ? `${(S.trash || []).length} voci eliminate negli ultimi 30 giorni` : 'vuoto'}</div></span><span class="chev">›</span></li>
        <li data-action="journal-open"><span>📥</span><span class="grow">Importazioni<div class="tiny muted">annulla un import della banca, un file o un ripristino</div></span><span class="chev">›</span></li>
        <li data-action="ign-open"><span>🏦</span><span class="grow">Movimenti della banca scartati<div class="tiny muted">${ignoredList().length} scartati durante gli import</div></span><span class="chev">›</span></li>
        <li data-action="dups-open"><span>👯</span><span class="grow">Possibili doppioni<div class="tiny muted">${(() => { const n = findDups().length; return n ? `${n} da controllare` : 'nessuno ✓'; })()}</div></span><span class="chev">›</span></li>
        ${NATIVE ? '<li data-action="backups-open"><span>⏪</span><span class="grow">Ripristina un backup automatico<div class="tiny muted">torna ai dati di uno degli ultimi 30 giorni</div></span><span class="chev">›</span></li>' : ''}
        </ul><div class="tiny muted" style="margin-top:6px">Per cercare e correggere più spese insieme: Anno → Elenco → Seleziona. Quando aggiorni il saldo di un conto, l'app ti mostra la differenza con la sua stima.</div></div>
      <div class="card"><h2>Dati e backup</h2>
        <div class="small muted">${S.expenses.length} spese salvate su questo telefono · memoria persistente: ${persisted}${S.settings.lastBackup ? ` · ultimo backup ${fmtDate(ymd(new Date(S.settings.lastBackup)))}` : ''}</div>
        <div class="btn-row"><button class="btn primary" data-action="backup">Backup (.json)</button><button class="btn" data-action="import">Importa</button></div>
        <label class="fld" style="margin-top:12px"><span>Esporta in Excel l'anno</span><select class="inp" id="s-xyear">${years().map(y => `<option ${y === UI.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
        <button class="btn" data-action="excel">Esporta Excel (.xlsx)</button>
        <div class="btn-row" style="margin-top:18px"><button class="btn danger" data-action="wipe">Cancella tutti i dati</button></div></div>
      <div class="tiny muted" style="text-align:center;margin:10px 0 20px">SpeseSmart ${VERSION}</div>`;
    openSheet(html, { kind: 'settings' }, true);
  }
  const moveBtns = (list, id) => `<span class="mv"><button class="icon-btn" data-action="move" data-list="${list}" data-id="${id}" data-dir="-1" aria-label="Sposta su">▲</button><button class="icon-btn" data-action="move" data-list="${list}" data-id="${id}" data-dir="1" aria-label="Sposta giù">▼</button></span>`;
  function years() {
    const set = new Set(S.expenses.map(e => +e.date.slice(0, 4))); set.add(new Date().getFullYear());
    return [...set].sort((a, b) => b - a);
  }
  function formSheet(title, body, onSave, onDelete) {
    openSheet(`<div class="sheet-h"><h2>${esc(title)}</h2><button class="icon-btn" data-action="close-sub" aria-label="Chiudi">✕</button></div>${body}
      <div class="sheet-actions">${onDelete ? '<button class="btn danger" data-action="f-del">Elimina</button>' : ''}<button class="btn primary" data-action="f-save">Salva</button></div>`, { kind: 'form', onSave, onDelete });
  }
  const back = () => openSettings();
  function editCategory(id) {
    const c = id ? catOf(id) : { id: '', name: '', icon: '🏷️', budget: true, hidden: false, notExpense: false, legacy: false };
    const used = id ? S.expenses.filter(e => e.cat === id).length : 0;
    formSheet(id ? 'Categoria' : 'Nuova categoria', `
      <label class="fld"><span>Nome</span><input class="inp" id="c-name" value="${esc(c.name)}"></label>
      <label class="fld"><span>Icona (un'emoji)</span><input class="inp" id="c-icon" value="${esc(c.icon)}" maxlength="4"></label>
      <label class="check"><input type="checkbox" id="c-budget" ${c.budget !== false ? 'checked' : ''}> Conta nel budget mensile</label>
      <label class="check"><input type="checkbox" id="c-not" ${c.notExpense ? 'checked' : ''}> Non è una spesa (giroconti, esclusa dai totali)</label>
      <label class="check"><input type="checkbox" id="c-hidden" ${c.hidden ? 'checked' : ''}> Nascondi quando inserisco una spesa</label>
      ${used ? `<div class="small muted">Usata in ${used} spese.</div>` : ''}`,
      () => {
        const name = $('#c-name').value.trim(); if (!name) { toast('Scrivi un nome'); return false; }
        const vals = { name, icon: $('#c-icon').value.trim() || '🏷️', budget: $('#c-budget').checked, notExpense: $('#c-not').checked, hidden: $('#c-hidden').checked };
        if (id) Object.assign(c, vals); else S.categories.splice(S.categories.findIndex(x => x.legacy || x.notExpense), 0, { id: 'c-' + uid(), legacy: false, ...vals });
        return true;
      },
      id && !used ? () => { S.categories = S.categories.filter(x => x.id !== id); return true; } : null);
  }
  function editAccount(id) {
    const a = id ? S.accounts.find(x => x.id === id) : { name: '' };
    const inUse = id && (S.cards.some(c => c.account === id) || S.expenses.some(e => e.pay === id));
    formSheet(id ? 'Conto' : 'Nuovo conto', `<label class="fld"><span>Nome del conto</span><input class="inp" id="a-name" value="${esc(a.name)}"></label>
      <label class="fld"><span>Tipo</span><select class="inp" id="a-kind"><option value="">🏦 Conto in banca</option><option value="cassa" ${a.kind === 'cassa' ? 'selected' : ''}>💰 Contanti (gruzzolo a casa)</option></select></label>
      <label class="check"><input type="checkbox" id="a-incl" ${a.excluded ? '' : 'checked'}> Conta nella liquidità netta</label>
      ${id && inUse ? '<div class="small muted">Il conto è usato da spese o carte, quindi non si può eliminare. Puoi escluderlo dal totale.</div>' : ''}`,
      () => {
        const n = $('#a-name').value.trim(); if (!n) { toast('Scrivi un nome'); return false; }
        const excluded = !$('#a-incl').checked;
        const kind = $('#a-kind').value || undefined;
        if (id) Object.assign(a, { name: n, excluded, kind }); else S.accounts.push({ id: 'a-' + uid(), name: n, balances: [], excluded, kind });
        return true;
      },
      id && !inUse ? () => { S.accounts = S.accounts.filter(x => x.id !== id); return true; } : null);
  }
  function editFund(id) {
    const f = id ? S.funds.find(x => x.id === id) : { name: '' };
    formSheet(id ? 'Fondo pensione' : 'Nuovo fondo pensione', `<label class="fld"><span>Nome del fondo</span><input class="inp" id="fp-name" value="${esc(f.name)}" placeholder="Es. Fondo pensione aperto"></label>`,
      () => { const n = $('#fp-name').value.trim(); if (!n) { toast('Scrivi un nome'); return false; } if (id) f.name = n; else S.funds.push({ id: 'fp-' + uid(), name: n, balances: [] }); return true; },
      id ? () => { S.funds = S.funds.filter(x => x.id !== id); return true; } : null);
  }
  function editCard(id) {
    const c = id ? S.cards.find(x => x.id === id) : { name: '', account: S.accounts[0]?.id, debitDay: 15 };
    const inUse = id && S.expenses.some(e => e.pay === id);
    const t = todayStr(); const p = c.plan || {};
    const [ny, nm] = addMonth(+t.slice(0, 4), +t.slice(5, 7), +t.slice(8, 10) >= (Number(c.debitDay) || 15) ? 1 : 0);
    const pi = id ? planInfo(c) : null;
    formSheet(id ? 'Carta' : 'Nuova carta', `
      <label class="fld"><span>Nome della carta</span><input class="inp" id="k-name" value="${esc(c.name)}"></label>
      <label class="fld"><span>Colore della carta</span><select class="inp" id="k-color"><option value="">Automatico (dal nome)</option>${Object.entries(CARD_COLORS).map(([k, v]) => `<option value="${k}" ${c.color === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="fld"><span>Conto di addebito</span><select class="inp" id="k-acc">${S.accounts.map(a => `<option value="${a.id}" ${c.account === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
      <label class="fld"><span>Giorno di addebito (mese successivo)</span><input class="inp" id="k-day" type="number" min="1" max="31" value="${c.debitDay}"></label>
      <label class="fld"><span>Plafond (€, vuoto se non ti interessa)</span><input class="inp" id="k-limit" inputmode="decimal" value="${Number(c.limit) ? num2(Number(c.limit)) : ''}"></label>
      <div class="sec-t" style="margin-top:4px">Rateizzazione / piano di rientro</div>
      <div class="tiny muted" style="margin-bottom:8px">Se sulla carta hai un debito che rimborsi a rate. Ogni mese l'app ti ricorda la rata in Oggi e la registri tu con gli importi dell'estratto conto: passa insieme all'addebito della carta.</div>
      ${pi ? `<div class="small muted" style="margin-bottom:8px">Oggi: residuo ${eur(pi.remaining)}${pi.est ? `, prossima rata ~${eur(pi.est.total)}` : ''}.</div>` : ''}
      <label class="fld"><span>Debito residuo (€)</span><input class="inp" id="k-debt" inputmode="decimal" value="${p.debt ? num2(pi ? pi.remaining : Number(p.debt)) : ''}"></label>
      <label class="fld"><span>Come si calcola la rata</span><select class="inp" id="k-mode"><option value="pct" ${p.mode !== 'fixed' ? 'selected' : ''}>Percentuale del residuo</option><option value="fixed" ${p.mode === 'fixed' ? 'selected' : ''}>Importo fisso</option></select></label>
      <label class="fld"><span>Percentuale del residuo (%)</span><input class="inp" id="k-pct" inputmode="decimal" value="${fmtNum(p.pct ?? 6, Number.isInteger(Number(p.pct ?? 6)) ? 0 : 2)}"></label>
      <label class="fld"><span>Rata fissa (€) · con la percentuale: rata minima, se c'è</span><input class="inp" id="k-rata" inputmode="decimal" value="${(p.mode === 'fixed' ? p.rata : p.minRata) ? num2(Number(p.mode === 'fixed' ? p.rata : p.minRata)) : ''}"></label>
      <label class="fld"><span>Bollo per ogni rata (€)</span><input class="inp" id="k-bollo" inputmode="decimal" value="${num2(p.bollo ?? 2)}"></label>
      <label class="fld"><span>Addebito finanziario stimato (€)</span><input class="inp" id="k-fee" inputmode="decimal" value="${id && c.plan ? num2(planLastInt(c)) : ''}"></label>
      <div class="tiny muted" style="margin:-4px 0 10px">Cambia ogni mese: quando registri la rata scrivi quello vero, e diventa la stima del mese dopo.</div>
      <label class="fld"><span>Mese della prossima rata</span><input class="inp" id="k-start" type="month" value="${pi ? pi.next : (p.start || ymKey(ny, nm))}"></label>
      <label class="fld"><span>Categoria della quota</span><select class="inp" id="k-cat">${S.categories.filter(x => !x.legacy).map(x => `<option value="${x.id}" ${(p.cat || 'rate') === x.id ? 'selected' : ''}>${esc(x.icon + ' ' + x.name)}</option>`).join('')}</select></label>
      <label class="fld"><span>Categoria di bollo e interessi</span><select class="inp" id="k-feecat">${S.categories.filter(x => !x.legacy).map(x => `<option value="${x.id}" ${(p.feeCat || 'varie') === x.id ? 'selected' : ''}>${esc(x.icon + ' ' + x.name)}</option>`).join('')}</select></label>
      <label class="check"><input type="checkbox" id="k-active" ${p.debt ? (p.active ? 'checked' : '') : 'checked'}> Rateizzazione attiva</label>`,
      () => {
        const n = $('#k-name').value.trim(); const day = Math.max(1, Math.min(31, parseInt($('#k-day').value, 10) || 15));
        if (!n) { toast('Scrivi un nome'); return false; }
        const limit = parseAmount($('#k-limit').value);
        const debt = parseAmount($('#k-debt').value), rata = parseAmount($('#k-rata').value), pct = parseAmount($('#k-pct').value);
        const mode = $('#k-mode').value, bollo = parseAmount($('#k-bollo').value), fee = parseAmount($('#k-fee').value);
        let plan = null;
        if (debt > 0) {
          if (mode === 'pct' && !(pct > 0)) { toast('Scrivi la percentuale della rata'); return false; }
          if (mode === 'fixed' && !(rata > 0)) { toast('Scrivi l\'importo della rata'); return false; }
          const start = $('#k-start').value || ymKey(ny, nm);
          const common = { mode, pct: pct > 0 ? pct : null, rata: mode === 'fixed' ? rata : null, minRata: mode === 'pct' && rata > 0 ? rata : null,
            bollo: bollo >= 0 ? bollo : 0, fee: fee >= 0 ? fee : null, cat: $('#k-cat').value, feeCat: $('#k-feecat').value, active: $('#k-active').checked };
          const same = c.plan && pi && Math.abs(pi.remaining - debt) < 0.005;
          // a changed residual restarts the plan from the chosen month
          plan = same ? { ...c.plan, ...common, start: start < c.plan.start ? c.plan.start : start } : { debt, start, ...common };
        }
        const vals = { name: n, color: $('#k-color').value || null, account: $('#k-acc').value, debitDay: day, limit: isFinite(limit) && limit > 0 ? limit : null, plan };
        if (id) Object.assign(c, vals); else S.cards.push({ id: 'k-' + uid(), statements: {}, ...vals });
        return true;
      },
      id && !inUse ? () => { S.cards = S.cards.filter(x => x.id !== id); return true; } : null);
  }
  function editRecurring(id) {
    const t = todayStr();
    const r = id ? S.recurring.find(x => x.id === id) : { desc: '', amount: '', cat: activeCats()[0]?.id, day: +t.slice(8, 10), freq: 'mensile', month: +t.slice(5, 7), pay: S.settings.defaultPay, active: true, start: t.slice(0, 7) };
    formSheet(id ? 'Spesa fissa' : 'Nuova spesa fissa', `
      <label class="fld"><span>Descrizione</span><input class="inp" id="r-desc" value="${esc(r.desc)}"></label>
      <label class="fld"><span>Importo (€)</span><input class="inp" id="r-amount" inputmode="decimal" value="${r.amount !== '' ? num2(Number(r.amount)) : ''}"></label>
      <label class="fld"><span>Categoria</span><select class="inp" id="r-cat">${S.categories.filter(c => !c.legacy).map(c => `<option value="${c.id}" ${r.cat === c.id ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('')}</select></label>
      <label class="fld"><span>Frequenza</span><select class="inp" id="r-freq"><option value="mensile" ${r.freq === 'mensile' ? 'selected' : ''}>Ogni mese</option><option value="annuale" ${r.freq === 'annuale' ? 'selected' : ''}>Ogni anno</option></select></label>
      <label class="fld"><span>Mese (solo annuale)</span><select class="inp" id="r-month">${MESI.map((n, i) => `<option value="${i + 1}" ${Number(r.month) === i + 1 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="tiny muted" style="margin:0 0 10px">Non si registra da sola: la trovi in Oggi sotto "In arrivo e da registrare" e la registri tu con data e importo veri. Finché non la registri conta nel saldo previsto del conto.</div>
      <label class="check"><input type="checkbox" id="r-var" ${r.variable ? 'checked' : ''}> Giorno variabile (conta entro fine mese)</label>
      <label class="fld"><span>Giorno del mese (se fisso)</span><input class="inp" id="r-day" type="number" min="1" max="31" value="${r.day}"></label>
      <label class="fld"><span>Pagato con</span><select class="inp" id="r-pay">${payMethods().map(p => `<option value="${p.id}" ${r.pay === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
      <label class="fld"><span>A partire dal mese</span><input class="inp" id="r-start" type="month" value="${r.start}"></label>
      <label class="check"><input type="checkbox" id="r-active" ${r.active ? 'checked' : ''}> Attiva</label>`,
      () => {
        const amount = parseAmount($('#r-amount').value); const desc = $('#r-desc').value.trim();
        if (!desc || !(amount > 0)) { toast('Servono descrizione e importo'); return false; }
        const start = $('#r-start').value || t.slice(0, 7);
        const vals = { desc, amount, cat: $('#r-cat').value, freq: $('#r-freq').value, month: +$('#r-month').value, day: Math.max(1, Math.min(31, parseInt($('#r-day').value, 10) || 1)), variable: $('#r-var').checked, pay: $('#r-pay').value, start, active: $('#r-active').checked };
        if (id) Object.assign(r, vals); else S.recurring.push({ id: 'r-' + uid(), ...vals });
        runRecurring(); return true;
      },
      id ? () => { S.recurring = S.recurring.filter(x => x.id !== id); return true; } : null);
  }
  function editBalance(id, list = 'accounts') {
    const a = S[list].find(x => x.id === id); const last = lastBalance(a); const fund = list === 'funds';
    openSheet(`<div class="sheet-h"><h2>Saldo ${esc(a.name)}</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="small muted" style="margin-bottom:10px">${fund ? "Scrivi il valore attuale del fondo, come lo vedi nell'area riservata o nell'ultimo estratto." : "Scrivi il saldo che vedi adesso nell'app della banca. Da qui in poi l'app scala da sola le spese pagate con questo conto e gli addebiti delle carte."}</div>
      <input class="amount-inp" id="b-amount" inputmode="decimal" placeholder="0,00 €" value="" aria-label="Saldo">
      ${fund ? '' : `<label class="check" style="margin-top:-6px;margin-bottom:10px"><input type="checkbox" id="b-neg" ${last && last.amount < 0 ? 'checked' : ''}> Saldo negativo (conto in rosso)</label>`}
      <label class="fld"><span>Data del saldo</span><input class="inp" type="date" id="b-date" value="${todayStr()}"></label>
      ${a.balances.length ? `<div class="sec-t">Storico saldi</div><ul class="list">${a.balances.slice().sort((x, y) => y.ts - x.ts).slice(0, 12).map(b => `<li class="item"><div class="grow">${fmtDate(b.date)}</div><div class="a">${eur(b.amount)}</div><button class="icon-btn" data-action="bal-del" data-list="${list}" data-id="${a.id}" data-ts="${b.ts}" aria-label="Elimina saldo">✕</button></li>`).join('')}</ul>` : ''}
      <div class="sheet-actions"><button class="btn primary" data-action="b-save" data-list="${list}" data-id="${a.id}">Salva saldo</button></div>`, { kind: 'balance' });
    if (last) $('#b-amount').placeholder = num2(Math.abs(last.amount));
    setTimeout(() => $('#b-amount')?.focus(), 60);
  }
  function cardOpening(id) {
    const card = S.cards.find(c => c.id === id); const t = todayStr();
    const y = +t.slice(0, 4), m = +t.slice(5, 7);
    // statements still to be debited: previous month (if its debit date has not passed) and current month
    const opts = [ymKey(...addMonth(y, m, -1)), ymKey(y, m)].filter(ym => debitDate(card, ym) > t);
    const def = opts[0];
    const cur = card.openings?.[def];
    openSheet(`<div class="sheet-h"><h2>Saldo ${esc(card.name)} ad oggi</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="small muted" style="margin-bottom:10px">Scrivi quanto hai già speso con la carta e non è ancora stato addebitato (lo vedi nell'app Amex). Le spese che registri da adesso con questa carta si sommano, e il totale passa sul conto in un'unica soluzione nel giorno di addebito. Il saldo di partenza non viene contato tra le spese.</div>
      <input class="amount-inp" id="o-amount" inputmode="decimal" placeholder="0,00 €" value="${cur ? num2(Number(cur.amount)) : ''}" aria-label="Saldo carta">
      <label class="fld"><span>Verrà addebitato il</span><select class="inp" id="o-ym">${opts.map(ym => `<option value="${ym}">${fmtDate(debitDate(card, ym))} su ${esc(S.accounts.find(a => a.id === card.account)?.name || '—')}</option>`).join('')}</select></label>
      <div class="sheet-actions">${Object.keys(card.openings || {}).length ? '<button class="btn danger" data-action="o-clear" data-id="' + card.id + '">Azzera</button>' : ''}<button class="btn primary" data-action="o-save" data-id="${card.id}">Salva</button></div>`, { kind: 'opening' });
    setTimeout(() => $('#o-amount')?.focus(), 60);
  }
  function cardDetail(id) {
    const card = S.cards.find(c => c.id === id); const t = todayStr();
    const y = +t.slice(0, 4), m = +t.slice(5, 7);
    const months = []; for (let k = 0; k > -12; k--) months.push(ymKey(...addMonth(y, m, k)));
    const cur = byPrefix(months[0]).filter(e => e.pay === id);
    const prev = byPrefix(months[1]).filter(e => e.pay === id);
    const rows = months.map(ym => {
      const comp = statementComputed(card, ym); const st = card.statements[ym];
      if (!comp && !(st && st.real != null)) return '';
      return `<li class="item"><div class="grow"><div class="t">${MESI[+ym.slice(5) - 1]} ${ym.slice(0, 4)}</div><div class="s">Registrate in app: ${eur(comp)}${st && st.real != null ? ` · estratto: ${eur(st.real)}${Math.abs(st.real - comp) > 0.009 ? ` (diff. ${eur(round2(st.real - comp))})` : ' ✓'}` : ''} · addebito ${fmtDate(debitDate(card, ym))}</div></div>
        <button class="btn" data-action="st-real" data-id="${id}" data-ym="${ym}">Estratto</button></li>`;
    }).join('');
    openSheet(`<div class="sheet-h"><h2>${esc(card.name)}</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <div class="sec-t">Spese di ${MESI[m - 1].toLowerCase()} · ${eur(sum(cur))}</div>
      ${cur.length ? `<ul class="list">${sortExp(cur).reverse().map(e => itemHtml(e, true)).join('')}</ul>` : '<div class="empty">Nessuna spesa con questa carta nel mese</div>'}
      ${prev.length ? `<div class="sec-t">Spese di ${MESI[+months[1].slice(5) - 1].toLowerCase()} · ${eur(sum(prev))}</div><ul class="list">${sortExp(prev).reverse().map(e => itemHtml(e, true)).join('')}</ul>` : ''}
      <div class="sec-t">Estratti mensili</div>
      <div class="tiny muted" style="margin-bottom:4px">Con "Estratto" scrivi l'importo reale addebitato (dall'app della carta): l'app lo usa al posto della somma registrata e ti mostra la differenza.</div>
      ${rows ? `<ul class="list">${rows}</ul>` : '<div class="empty">Ancora nessun estratto</div>'}`, { kind: 'card' });
  }

  // ---------- import / export ----------
  function download(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  const blobToBase64 = blob => new Promise((res, rej) => {
    const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob);
  });
  async function shareOrDownload(blob, name, title) {
    if (NATIVE && Fs && Shr) {
      try {
        const data = await blobToBase64(blob);
        const w = await Fs.Filesystem.writeFile({ path: name, data, directory: Fs.Directory.Cache });
        await Shr.share({ title, files: [w.uri], dialogTitle: title });
        return true;
      } catch (e) {
        if (/cancel/i.test(e?.message || '')) return false;
        toast('Condivisione non riuscita: ' + (e?.message || e)); return false;
      }
    }
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title }); return true; }
      catch (e) { if (e.name === 'AbortError') return false; }
    }
    download(blob, name); return true;
  }
  async function exportBackup() {
    const data = JSON.stringify({ app: 'spesesmart', kind: 'backup', exportedAt: new Date().toISOString(), ...S });
    const ok = await shareOrDownload(new Blob([data], { type: 'application/json' }), `SpeseSmart-backup-${todayStr()}.json`, 'Backup SpeseSmart');
    if (ok) { S.settings.lastBackup = Date.now(); save(); toast('Backup pronto'); if (UI.tab === 'home') render(); }
  }
  function loadXlsx() {
    return new Promise((res, rej) => {
      if (window.XLSX) return res(window.XLSX);
      const s = document.createElement('script'); s.src = 'vendor/xlsx.mini.min.js';
      s.onload = () => res(window.XLSX); s.onerror = () => rej(new Error('Libreria Excel non disponibile'));
      document.head.appendChild(s);
    });
  }
  // amounts as 1.234,56 in Excel too (the format follows the phone/PC language)
  function moneyFmt(XLSX, ws, skipCols) {
    for (const k in ws) {
      if (k[0] === '!') continue;
      const c = ws[k]; const col = XLSX.utils.decode_cell(k).c;
      if (skipCols.includes(col)) continue;
      if (c.t === 'n' || c.f) c.z = '#,##0.00';
    }
  }
  async function exportExcel(y) {
    let out;
    try { out = await buildExcel(y); } catch (e) { toast(e.message); return; }
    await shareOrDownload(new Blob([out], { type: XLSX_MIME }), `SpeseSmart-${y}.xlsx`, `Spese ${y}`);
  }
  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  async function buildExcel(y) {
    const XLSX = await loadXlsx();
    const wb = XLSX.utils.book_new();
    const yl = sortExp(byPrefix(String(y)));
    const cats = sheetCats(yl);
    const colL = i => { let s = ''; i++; while (i > 0) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
    for (let m = 1; m <= 12; m++) {
      const nd = daysIn(y, m); const ml = yl.filter(e => +e.date.slice(5, 7) === m);
      const cell = {}; for (const e of ml) { const k = `${+e.date.slice(8)}|${e.cat}`; cell[k] = round2((cell[k] || 0) + e.amount); }
      const aoa = [['Giorno', ...cats.map(c => c.name + (c.notExpense ? ' (escl.)' : '')), 'Totale']];
      const lastCat = cats.length; const totCols = cats.map((c, i) => ({ c, i })).filter(x => !x.c.notExpense);
      for (let d = 1; d <= nd; d++) {
        const r = d + 1;
        const f = totCols.map(x => `${colL(x.i + 1)}${r}`).join('+') || '0';
        aoa.push([d, ...cats.map(c => cell[`${d}|${c.id}`] || 0), { f, t: 'n' }]);
      }
      aoa.push(['Totale', ...cats.map((c, i) => ({ f: `SUM(${colL(i + 1)}2:${colL(i + 1)}${nd + 1})`, t: 'n' })), { f: `SUM(${colL(lastCat + 1)}2:${colL(lastCat + 1)}${nd + 1})`, t: 'n' }]);
      const ws = XLSX.utils.aoa_to_sheet(aoa); moneyFmt(XLSX, ws, [0]);
      ws['!cols'] = [{ wch: 8 }, ...cats.map(() => ({ wch: 12 })), { wch: 11 }];
      XLSX.utils.book_append_sheet(wb, ws, `${MESI[m - 1]} ${y}`);
    }
    const list = [['Data', 'Spesa', 'Tipo spesa', 'Categoria', 'Pagamento', 'Ricorrente']];
    for (const e of yl) list.push([new Date(e.date + 'T12:00'), e.amount, e.desc || '', catName(e.cat), e.cat === 'giroconti' ? `${payName(e.pay)} → ${giroTo(e)}` : payName(e.pay), e.rec ? 'sì' : '']);
    const wsl = XLSX.utils.aoa_to_sheet(list, { cellDates: true });
    for (let r = 2; r <= list.length; r++) { const c = wsl['A' + r]; if (c) c.z = 'dd/mm/yyyy'; const a = wsl['B' + r]; if (a) a.z = '#,##0.00'; }
    wsl['!cols'] = [{ wch: 11 }, { wch: 10 }, { wch: 26 }, { wch: 22 }, { wch: 14 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, wsl, `Spese ${y}`);
    const sum12 = [['Mese', ...cats.map(c => c.name + (c.notExpense ? ' (escl.)' : '')), 'Totale']];
    for (let m = 1; m <= 12; m++) {
      const ml = yl.filter(e => +e.date.slice(5, 7) === m); const ct = Object.fromEntries(catTotals(ml).map(x => [x.cat, x.v]));
      sum12.push([MESI[m - 1], ...cats.map(c => ct[c.id] || 0), sum(ml.filter(isSpesa))]);
    }
    const wss = XLSX.utils.aoa_to_sheet(sum12); moneyFmt(XLSX, wss, [0]); wss['!cols'] = [{ wch: 11 }, ...cats.map(() => ({ wch: 12 })), { wch: 11 }];
    XLSX.utils.book_append_sheet(wb, wss, 'Riepilogo');
    const inc = (S.incomes || []).filter(i => i.date.startsWith(String(y))).sort((a, b) => a.date.localeCompare(b.date));
    if (inc.length) {
      const rows = [['Sezione', 'Mese di riferimento', 'Data accredito', 'Importo', 'Descrizione', 'Conto', 'Giroconto']];
      for (const i of inc) rows.push([i.group, i.month ? incomeLabel(i) : '', new Date(i.date + 'T12:00'), i.amount, i.desc || '', S.accounts.find(a => a.id === i.account)?.name || '', i.transfer ? 'sì' : '']);
      const wsi = XLSX.utils.aoa_to_sheet(rows, { cellDates: true });
      for (let r = 2; r <= rows.length; r++) { const c = wsi['C' + r]; if (c) c.z = 'dd/mm/yyyy'; const a = wsi['D' + r]; if (a) a.z = '#,##0.00'; }
      wsi['!cols'] = [{ wch: 22 }, { wch: 16 }, { wch: 13 }, { wch: 11 }, { wch: 28 }, { wch: 12 }];
      XLSX.utils.book_append_sheet(wb, wsi, `Entrate ${y}`);
    }
    return XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  }
  const fileInput = $('#file-input');
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0]; fileInput.value = ''; if (!f) return;
    let o;
    try { o = JSON.parse(await f.text()); if (!o || !Array.isArray(o.expenses)) throw new Error(); }
    catch (e) { toast('File non valido: serve un backup o il file dei dati iniziali di SpeseSmart'); return; }
    Object.defineProperty(o, '__file', { value: f.name, enumerable: false });
    if (o.kind === 'aggiornamento') { if (confirm(o.description || 'Applicare l\'aggiornamento ai dati?')) doImport(o, 'merge'); return; }
    if (!S.expenses.length) { doImport(o, 'replace'); return; }
    openSheet(`<div class="sheet-h"><h2>Importa dati</h2><button class="icon-btn" data-action="close" aria-label="Chiudi">✕</button></div>
      <p class="small">Il file contiene ${o.expenses.length} spese. Sul telefono ce ne sono già ${S.expenses.length}.</p>
      <p class="small muted"><b>Unisci</b> aggiunge solo le spese che mancano e tiene conti, carte e impostazioni attuali. <b>Sostituisci</b> cancella tutto e rimette il contenuto del file.</p>
      <div class="sheet-actions"><button class="btn danger" data-action="imp-replace">Sostituisci</button><button class="btn primary" data-action="imp-merge">Unisci</button></div>`, { kind: 'import', data: o });
  });
  function doImport(o, mode) {
    if (mode === 'replace') { replaceState(o, { kind: 'replace', label: o.__file || 'File di backup' }); return; }
    const n = normalize(o);
    const jr = { kind: 'file', label: o.__file || 'File di aggiornamento', addedExp: [], addedInc: [], addedOther: {}, patchedExp: [], patchedRec: [], deletedExp: [], generatedSet: {} };
    const ids = new Set(S.expenses.map(e => e.id)); let k = 0, kIn = 0;
    for (const e of n.expenses) if (!ids.has(e.id)) { S.expenses.push(e); jr.addedExp.push(e.id); k++; }
    // only lists the file really contains (normalize fills the others with defaults)
    for (const key of ['categories', 'accounts', 'cards', 'recurring', 'funds', 'incomes']) {
      if (!Array.isArray(o[key])) continue;
      const have = new Set(S[key].map(x => x.id));
      for (const x of n[key]) if (!have.has(x.id)) {
        S[key].push(x);
        if (key === 'incomes') { kIn++; jr.addedInc.push(x.id); } else (jr.addedOther[key] = jr.addedOther[key] || []).push(x.id);
      }
    }
    for (const [key, v] of Object.entries(o.generated || {})) { if (S.generated[key] !== v) { jr.generatedSet[key] = S.generated[key] ?? null; S.generated[key] = v; } }
    // corrections shipped with an update file
    const pt = o.patch || {}; let changed = 0, removed = 0;
    for (const [id, v] of Object.entries(pt.recurring || {})) { const r = S.recurring.find(x => x.id === id); if (r) { jr.patchedRec.push({ id, before: JSON.parse(JSON.stringify(r)) }); Object.assign(r, v); changed++; } }
    for (const [id, v] of Object.entries(pt.expenses || {})) { const e = S.expenses.find(x => x.id === id); if (e) { if (!jr.addedExp.includes(id)) jr.patchedExp.push({ id, before: { ...e } }); Object.assign(e, v); changed++; } }
    if (Array.isArray(pt.deleteExpenses)) { const del = new Set(pt.deleteExpenses); jr.deletedExp = S.expenses.filter(e => del.has(e.id)); S.expenses = S.expenses.filter(e => !del.has(e.id)); removed = jr.deletedExp.length; }
    jr.counts = { exp: k, inc: kIn, patch: changed, del: removed };
    journalAdd(jr);
    toast(`Aggiunte ${nOf(k, 'spesa', 'spese')}${kIn ? ` e ${nOf(kIn, 'entrata', 'entrate')}` : ''}${changed ? `, ${nOf(changed, 'correzione', 'correzioni')}` : ''}${removed ? `, ${nOf(removed, 'eliminata', 'eliminate')}` : ''} · annullabile da Importazioni`, null, null, 7000);
    runRecurring(); closeYears(); save(); closeSheet(); render();
  }

  // ---------- toast ----------
  let toastTimer;
  function toast(msg, actionLabel, fn, ms = 4500) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(msg)}</span>${actionLabel ? `<button>${esc(actionLabel)}</button>` : ''}`;
    el.hidden = false;
    if (actionLabel) el.querySelector('button').onclick = () => { el.hidden = true; fn(); };
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  // ---------- events ----------
  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-action],[data-tab]');
    if (!el) return;
    const a = el.dataset.action; const id = el.dataset.id;
    if (!a && el.dataset.tab) { UI.tab = el.dataset.tab; render(); window.scrollTo(0, 0); return; }
    switch (a) {
      case 'tab': UI.tab = el.dataset.tab; render(); window.scrollTo(0, 0); break;
      case 'add': openEditor(null, UI.tab === 'mese' && UI.day ? { date: `${ymKey(UI.y, UI.m)}-${pad(UI.day)}` } : {}); break;
      case 'add-day': openEditor(null, { date: el.dataset.date }); break;
      case 'add-card': openEditor(null, { pay: id }); break;
      case 'rec-pay': {
        const r = S.recurring.find(x => x.id === id); if (!r) break;
        const ym = el.dataset.ym; const t = todayStr(); const [ry, rm] = ym.split('-').map(Number);
        const date = !r.variable ? `${ym}-${pad(Math.min(Number(r.day) || 1, daysIn(ry, rm)))}` : t.startsWith(ym) ? t : `${ym}-${pad(daysIn(ry, rm))}`;
        openEditor(null, { date, amount: Number(r.amount), desc: r.desc, cat: r.cat, pay: r.pay, recId: r.id, recKey: `${r.id}|${ym}` });
        break;
      }
      case 'edit': { const e = S.expenses.find(x => x.id === id); if (e) openEditor(e); break; }
      case 'rec-skip': { const r = S.recurring.find(x => x.id === id); if (r) skipDue(`${r.id}|${el.dataset.ym}`, r.desc); break; }
      case 'plan-pay': openPlanPay(id, el.dataset.ym); break;
      case 'plan-skip': { const c = S.cards.find(x => x.id === id); if (c) { if (sheetCtx?.kind === 'planpay') closeSheet(); skipDue(planKey(c, el.dataset.ym), `Rata ${c.name}`); } break; }
      case 'pp-save': savePlanPay(); break;
      case 'plan-history': openPlanHistory(id); break;
      case 'plan-fix': openPlanFix(id); break;
      case 'pf-save': savePlanFix(); break;
      case 'auto-review': openAutoReview(); break;
      case 'trash-open': openTrash(); break;
      case 'trash-restore': if (restoreTrash(id)) { save(); render(); openTrash(); toast('Ripristinata'); } break;
      case 'trash-empty': if (confirm('Svuotare il cestino? Le voci spariscono per sempre.')) { S.trash = []; save(); openTrash(); } break;
      case 'journal-open': openJournal(); break;
      case 'journal-undo': undoImport(id); break;
      case 'ign-open': openIgnored(); break;
      case 'ign-restore': { const k = el.dataset.key; delete S.bankSeen[k]; delete S.bankIgnored[k]; save(); openIgnored(); toast('Te lo ripropongo al prossimo import del file della banca'); break; }
      case 'dups-open': openDups(); break;
      case 'sel-mode': UI.selMode = !UI.selMode; UI.sel.clear(); render(); break;
      case 'sel-toggle': if (UI.sel.has(id)) UI.sel.delete(id); else UI.sel.add(id); { const y = window.scrollY; renderAnnoList(); window.scrollTo(0, y); } break;
      case 'sel-all': for (const x of UI.listIds) UI.sel.add(x); renderAnnoList(); break;
      case 'sel-none': UI.sel.clear(); renderAnnoList(); break;
      case 'bulk': openBulk(el.dataset.v); break;
      case 'bulk-apply': applyBulk(el.dataset.v, el.dataset.v === 'date' ? $('#bulk-date').value : id); break;
      case 'f-clear': Object.assign(UI, { q: '', fMonth: '', fCat: '', fPay: '', fAmt: '' }); render(); break;
      case 'dup-del': {
        const e = S.expenses.find(x => x.id === id), other = S.expenses.find(x => x.id === el.dataset.other); if (!e) break;
        if (!okClosed([e.date], 'Stai eliminando una spesa')) break;
        // the one you keep inherits the bank link, so the bank line is not proposed again
        let moved = false; if (other && e.bankKey && !other.bankKey) { other.bankKey = e.bankKey; moved = true; }
        trashExpenses([id]); save(); render(); openDups();
        toast('Eliminata: resta nel cestino per 30 giorni', 'Annulla', () => { if (moved) delete other.bankKey; undoDelete([id]); openDups(); });
        break;
      }
      case 'dup-ok': S.notDup[el.dataset.key] = true; save(); openDups(); break;
      case 'backups-open': openBackups(); break;
      case 'bkp-restore': restoreBackup(el.dataset.name); break;
      case 'auto-del': {
        const idx = S.expenses.findIndex(x => x.id === id); if (idx < 0) break;
        if (!okClosed([S.expenses[idx].date], 'Stai eliminando una spesa')) break;
        const [e] = trashExpenses([id]); save(); render(); openAutoReview(); toast(`Eliminata: ${e.desc || catName(e.cat)} ${eur(e.amount)}`, 'Annulla', () => { undoDelete([e.id]); openAutoReview(); });
        break;
      }
      case 'auto-done': S.settings.autoReviewDone = true; save(); closeSheet(); render(); break;
      case 'quick': {
        const s = shortcuts()[+el.dataset.i]; if (!s) break;
        const e = { id: uid(), date: todayStr(), amount: s.amount, cat: s.cat, desc: s.desc, pay: s.pay || S.settings.defaultPay, ts: Date.now() };
        S.expenses.push(e); save(); render();
        toast(`Aggiunta: ${s.desc} ${eur(s.amount)}`, 'Annulla', () => { S.expenses = S.expenses.filter(x => x.id !== e.id); save(); render(); });
        break;
      }
      case 'close': closeSheet(); break;
      case 'close-sub': back(); break;
      case 'e-cat': sheetCtx.draft.cat = id; sheetCtx.catTouched = true; setChip('e-cats', id); break;
      case 'e-pay': sheetCtx.draft.pay = id; sheetCtx.payTouched = true; setChip('e-pays', id); break;
      case 'e-sugg': $('#e-desc').value = el.dataset.desc; applyDesc(el.dataset.desc); break;
      case 'e-mode': {
        const g = el.dataset.v === 'giro'; sheetCtx.mode = g ? 'giro' : 'spesa';
        $('#e-blk-giro').hidden = !g; $('#e-blk-spesa').hidden = g; $('#e-title').textContent = sheetCtx.title(g);
        document.querySelectorAll('#e-mode button').forEach(b => b.classList.toggle('on', b === el)); break;
      }
      case 'e-from': {
        const dr = sheetCtx.draft; dr.from = id; setChip('e-from', id);
        if (dr.to === id) { dr.to = S.accounts.find(a => a.id !== id)?.id || ''; setChip('e-to', dr.to); }
        break;
      }
      case 'e-to': sheetCtx.draft.to = id; setChip('e-to', id); break;
      case 'giro-new': {
        if (isCassa(id)) { const bank = S.accounts.find(a => a.kind !== 'cassa'); openEditor(null, { mode: 'giro', pay: bank?.id, to: id, desc: 'Messi da parte' }); }
        else openEditor(null, { mode: 'giro', pay: id });
        break;
      }
      case 'giro-out': openEditor(null, { mode: 'giro', pay: id, to: '', desc: 'Presi dal gruzzolo' }); break;
      case 'e-save': saveEditor(); break;
      case 'e-del': deleteExpense(sheetCtx.draft.id); break;
      case 'm-prev': [UI.y, UI.m] = addMonth(UI.y, UI.m, -1); UI.day = null; render(); break;
      case 'm-next': [UI.y, UI.m] = addMonth(UI.y, UI.m, 1); UI.day = null; render(); break;
      case 'm-view': UI.mView = el.dataset.v; render(); break;
      case 'day': UI.day = UI.day === +el.dataset.d ? null : +el.dataset.d; render(); break;
      case 'e-prev': UI.eY--; render(); break;
      case 'e-next': UI.eY++; render(); break;
      case 'a-prev': UI.year--; render(); break;
      case 'a-next': UI.year++; render(); break;
      case 'a-view': UI.aView = el.dataset.v; render(); break;
      case 'g-mode': UI.gMode = el.dataset.v; UI.gSel = null; render(); break;
      case 'g-prev': case 'g-next': {
        const k = a === 'g-prev' ? -1 : 1;
        if (UI.gMode === 'mese') [UI.gY, UI.gM] = addMonth(UI.gY, UI.gM, k); else UI.gY += k;
        UI.gSel = null; render(); break;
      }
      case 'g-sel': { const i = +el.dataset.i; UI.gSel = UI.gSel === i ? null : i; render(); break; }
      case 'settings': openSettings(); break;
      case 's-save-gen': {
        const b = parseAmount($('#s-budget').value);
        S.settings.budget = isFinite(b) && b >= 0 ? b : 0; S.settings.defaultPay = $('#s-pay').value; S.settings.myName = $('#s-name').value.trim();
        save(); render(); toast('Impostazioni salvate'); break;
      }
      case 'cat-edit': editCategory(id); break;
      case 'acc-edit': editAccount(id); break;
      case 'card-edit': editCard(id); break;
      case 'rec-edit': editRecurring(id); break;
      case 'f-save': if (sheetCtx.onSave() !== false) { save(); render(); back(); } break;
      case 'f-del': if (confirm('Eliminare?')) { sheetCtx.onDelete(); save(); render(); back(); } break;
      case 'balance': editBalance(id, el.dataset.list || 'accounts'); break;
      case 'inc-edit': editIncome(id); break;
      case 'bank-import': UI.bankAcc = id; bankInput.click(); break;
      case 'bk-apply': applyBank(); break;
      case 'inc-save': {
        const amount = parseAmount($('#i-amount').value); const date = $('#i-date').value; const group = $('#i-group').value.trim();
        if (!(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !group) { toast('Servono importo, data e sezione'); break; }
        const vals = { amount, date, group, month: $('#i-month').value || null, desc: $('#i-desc').value.trim(), account: $('#i-acc').value, transfer: $('#i-tr').checked };
        S.incomes = S.incomes || [];
        if (!okClosed([date, id ? S.incomes.find(x => x.id === id)?.date : null], id ? 'Questa entrata è' : 'Stai aggiungendo un\'entrata')) break;
        if (id) Object.assign(S.incomes.find(x => x.id === id), vals); else S.incomes.push({ id: 'in-' + uid(), ts: Date.now(), ...vals });
        save(); closeSheet(); render(); toast('Entrata salvata'); break;
      }
      case 'inc-del': if (closedYear((S.incomes.find(x => x.id === id)?.date || '').slice(0, 4)) ? okClosed([S.incomes.find(x => x.id === id).date], 'Stai eliminando un\'entrata') : confirm('Eliminare questa entrata? Resta nel cestino per 30 giorni.')) { const it = S.incomes.find(x => x.id === id); S.incomes = S.incomes.filter(x => x.id !== id); if (it) toTrash('income', it); save(); closeSheet(); render(); toast('Entrata eliminata', 'Annulla', () => undoDelete([id])); } break;
      case 'fund-edit': editFund(id); break;
      case 'bal-del': {
        const list = el.dataset.list || 'accounts';
        const acc = S[list].find(x => x.id === id); const ts = +el.dataset.ts;
        if (acc && confirm('Eliminare questo saldo?')) { acc.balances = acc.balances.filter(b => b.ts !== ts); save(); render(); editBalance(id, list); }
        break;
      }
      case 'move': {
        const arr = S[el.dataset.list]; const i = arr.findIndex(x => x.id === id); const j = i + Number(el.dataset.dir);
        if (i >= 0 && j >= 0 && j < arr.length) { [arr[i], arr[j]] = [arr[j], arr[i]]; save(); render(); openSettings(); }
        break;
      }
      case 'b-save': {
        let v = parseAmount($('#b-amount').value); const d = $('#b-date').value || todayStr();
        if (!isFinite(v)) { toast('Inserisci il saldo'); break; }
        if ($('#b-neg')?.checked) v = -Math.abs(v);
        const list = el.dataset.list || 'accounts';
        const acc = S[list].find(x => x.id === id);
        const ts = d === todayStr() ? Date.now() : Date.parse(d + 'T23:59:59');
        const prev = list === 'accounts' ? lastBalance(acc) : null; const est = prev && d === todayStr() ? accountCalc(acc).stimato : null;
        acc.balances.push({ date: d, amount: v, ts }); save(); closeSheet(); render();
        if (est !== null && Math.abs(v - est) >= 0.01) openQuadratura(acc.id, prev, est, v, d, ts); else toast(est !== null ? 'Saldo aggiornato: torna con la stima dell\'app ✓' : 'Saldo aggiornato');
        break;
      }
      case 'q-save': {
        const diff = Number(el.dataset.diff), d = el.dataset.date, ts = Number(el.dataset.ts) - 1; const acc = S.accounts.find(a => a.id === id);
        if (diff < 0) {
          const e = { id: uid(), date: d, amount: round2(-diff), cat: $('#q-cat')?.value || 'varie', desc: `Spese non registrate (quadratura ${acc.name})`, pay: 'contanti', ts };
          S.expenses.push(e); save(); closeSheet(); render(); toast(`Registrata spesa di ${eur(e.amount)} in contanti`, 'Annulla', () => { S.expenses = S.expenses.filter(x => x.id !== e.id); save(); render(); });
        } else {
          const i = { id: 'in-' + uid(), group: 'Altre entrate', date: d, amount: round2(diff), desc: `Differenza saldo ${acc.name}`, account: acc.id, ts };
          S.incomes = S.incomes || []; S.incomes.push(i); save(); closeSheet(); render(); toast(`Registrata entrata di ${eur(i.amount)}`, 'Annulla', () => { S.incomes = S.incomes.filter(x => x.id !== i.id); save(); render(); });
        }
        break;
      }
      case 'card-detail': cardDetail(id); break;
      case 'card-opening': cardOpening(id); break;
      case 'o-save': {
        const card = S.cards.find(c => c.id === id); const v = parseAmount($('#o-amount').value); const ym = $('#o-ym').value;
        if (!isFinite(v) || v < 0) { toast('Inserisci il saldo della carta'); break; }
        card.openings = card.openings || {};
        card.openings[ym] = { amount: v, date: todayStr(), ts: Date.now() };
        save(); closeSheet(); render(); toast('Saldo carta salvato'); break;
      }
      case 'o-clear': {
        const card = S.cards.find(c => c.id === id);
        if (confirm('Togliere il saldo di partenza della carta?')) { card.openings = {}; save(); closeSheet(); render(); }
        break;
      }
      case 'st-real': {
        const card = S.cards.find(c => c.id === id); const ym = el.dataset.ym;
        const cur = card.statements[ym]?.real;
        const v = prompt(`Importo reale dell'estratto ${MESI[+ym.slice(5) - 1]} ${ym.slice(0, 4)} (lascia vuoto per usare la somma registrata)`, cur != null ? num2(cur) : '');
        if (v === null) break;
        const n = parseAmount(v);
        card.statements[ym] = { real: isFinite(n) ? n : null };
        save(); render(); cardDetail(id); break;
      }
      case 'backup': exportBackup(); break;
      case 'auto-share': {
        const uri = S.settings.autoBackupUri;
        if (uri && Shr) Shr.share({ title: 'Backup SpeseSmart', files: [uri], dialogTitle: 'Salva il backup' }).catch(e => { if (!/cancel/i.test(e?.message || '')) toast('Condivisione non riuscita: ' + (e?.message || e)); });
        break;
      }
      case 'auto-now': autoBackup(true).then(() => { render(); if (sheetCtx?.kind === 'settings') openSettings(); }); break;
      case 'import': fileInput.click(); break;
      case 'imp-replace': if (confirm('Sostituire tutti i dati del telefono con quelli del file?')) doImport(sheetCtx.data, 'replace'); break;
      case 'imp-merge': doImport(sheetCtx.data, 'merge'); break;
      case 'excel': exportExcel(+$('#s-xyear').value); break;
      case 'excel-y': exportExcel(+id); break;
      case 'arch-now': syncArchives(true).then(ok => { toast(ok ? 'Archivio salvato in Documents/SpeseSmart/Archivio' : ok === false ? 'Archivio non salvato: riprova più tardi' : 'Salvataggio già in corso'); render(); if (sheetCtx?.kind === 'settings') openSettings(); }); break;
      case 'year-ok': for (const st of Object.values(S.settings.closedYears || {})) st.seen = true; saveRaw(); render(); break;
      case 'wipe':
        if (confirm('Cancellare TUTTI i dati? Fai prima un backup.') && confirm('Confermi? Non si può annullare.')) { S = defaultState(); save(); closeSheet(); render(); toast('Dati cancellati'); }
        break;
    }
  });
  document.addEventListener('input', ev => {
    const id = ev.target.id;
    if (id === 'f-q') { UI.q = ev.target.value; renderAnnoList(); }
    if (id === 'f-amt') { UI.fAmt = ev.target.value; renderAnnoList(); }
  });
  document.addEventListener('change', ev => {
    const id = ev.target.id;
    if (id === 'f-month') { UI.fMonth = ev.target.value; renderAnnoList(); }
    if (id === 'f-cat') { UI.fCat = ev.target.value; renderAnnoList(); }
    if (id === 'f-pay') { UI.fPay = ev.target.value; renderAnnoList(); }
    if (id === 's-auto') { S.settings.autoBackup = ev.target.checked; saveRaw(); if (ev.target.checked) autoBackup(true); else toast('Backup automatico spento'); }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && !sheet.hidden) closeSheet();
    if (ev.key === 'Enter' && sheetCtx?.kind === 'editor' && ev.target.id === 'e-amount') { ev.preventDefault(); $('#e-desc').focus(); }
  });

  // ---------- start ----------
  load();
  purgeTrash(); closeYears();
  if (autoEnabled() && (!S.settings.autoBackupAt || ymd(new Date(S.settings.autoBackupAt)) !== todayStr())) scheduleAutoBackup(1500);
  if (NATIVE && AppP) AppP.addListener('pause', () => { if (autoTimer) { clearTimeout(autoTimer); autoBackup(); } });
  const added = runRecurring();

  scheduleArchive(2500);
  render();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (closeYears().length) { const n = new Date(); Object.assign(UI, { y: n.getFullYear(), m: n.getMonth() + 1, day: null, year: n.getFullYear(), eY: n.getFullYear(), gY: n.getFullYear(), gM: n.getMonth() + 1 }); scheduleArchive(1500); }
      runRecurring(); if (sheet.hidden) render(); }
  });
  if (navigator.storage?.persist) navigator.storage.persist().then(p => { UI.persisted = p; }).catch(() => {});
  if (NATIVE && AppP) {
    AppP.addListener('backButton', () => {
      if (!sheet.hidden) { if (sheetCtx?.kind === 'form') back(); else closeSheet(); return; }
      if (!$('#toast').hidden) $('#toast').hidden = true;
      if (UI.tab !== 'home') { UI.tab = 'home'; render(); window.scrollTo(0, 0); return; }
      AppP.minimizeApp ? AppP.minimizeApp() : AppP.exitApp();
    });
  }
  if (!NATIVE && 'serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            toast('Nuova versione disponibile', 'Aggiorna', () => { nw.postMessage('skip'); }, 15000);
          }
        });
      });
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
  }
  window.SpeseSmart = { get state() { return S; }, render, UI };
})();
