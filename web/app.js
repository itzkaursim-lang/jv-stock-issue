/* JV StoreOps – app logic */
'use strict';
const N = window.JVS || null;
const WEB_VERSION = '3.0';
const SLIP_RE = /^(?=.*\d).{2,10}$/;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/* ================= storage ================= */
function blank() {
  return { v: 2, me: { name: '', emp: '', desig: '', storeName: 'Ration Store' }, mgr: { on: false, name: '', desig: '' },
    stores: {}, areas: [], stock: {}, stockAt: null, lines: [], entries: [], returns: [], hold: {}, nextId: 1,
    sync: { url: '', at: null, auto: true }, queue: false, lastLoginAt: null, lastUpdateCheck: 0, updateInfo: null };
}
function load() {
  try {
    const t = N ? N.storeGet() : localStorage.getItem('jvStockIssue');
    if (t) return Object.assign(blank(), JSON.parse(t));
  } catch (e) {}
  return blank();
}
let S = load();
let syncTimer = null;
function writeLocal() { DATAVER++; const t = JSON.stringify(S); try { if (N) N.storeSet(t); else localStorage.setItem('jvStockIssue', t); } catch (e) {} }
function normCodes() {
  const f = v => { const n = normRcv(v); return n || v; };
  (S.lines || []).forEach(l => { if (l.rcv) l.rcv = f(l.rcv); }); (S.entries || []).forEach(e => { if (e.rcv) e.rcv = f(e.rcv); }); (S.returns || []).forEach(r => { if (r.by) r.by = f(r.by); });
  Object.values(S.stores || {}).forEach(x => { if (x.rcv) x.rcv = f(x.rcv); }); Object.values(S.manReqs || {}).forEach(x => { if (x.rcv) x.rcv = f(x.rcv); });
}
let saveT = null;
function flushLocal() { if (!saveT) return; clearTimeout(saveT); saveT = null; try { normCodes(); } catch (e) {} writeLocal(); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushLocal(); });
window.addEventListener('pagehide', flushLocal); window.addEventListener('beforeunload', flushLocal);
function save(noSync) {
  if (!noSync && ui.pendUndo) undoFire();
  S.sync.dirty = true; S.sync.changedAt = new Date().toISOString();
  try { if (S.atFrom == null) S.atFrom = S.nextId; const nw = S.sync.changedAt; (S.lines || []).forEach(l => { if (!l.at && Number(l.id) >= S.atFrom) l.at = nw; }); } catch (e) {}
  try { DATAVER++; } catch (e) {}
  clearTimeout(saveT); saveT = setTimeout(() => { saveT = null; const go = () => { try { normCodes(); } catch (e) {} writeLocal(); }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 1500 }); else go(); }, 1200);
  if (!S.sync.firstDirty) S.sync.firstDirty = Date.now();
  paintSync();
}
let syncBusy = false, syncErr = '', SYNCP = null, SYNCT = null;
function fmtLeft(sec) { sec = Math.max(1, Math.round(sec)); return sec < 60 ? sec + ' s' : Math.floor(sec / 60) + ' min ' + (sec % 60 ? (sec % 60) + ' s' : ''); }
// estimated progress: Apps Script does not allow live upload progress, so it is timed from earlier syncs of similar size
function syncProg() {
  const P = SYNCP; if (!P) return { pct: 0 };
  if (P.phase === 'Preparing') return { pct: 3, phase: 'Preparing', left: P.est / 1000 };
  const el = Date.now() - P.t0, f = Math.min(0.97, el / P.est);
  return { pct: Math.max(5, Math.round(5 + f * 92)), left: Math.max(1, (P.est - el) / 1000), phase: el < P.est * 0.6 ? 'Uploading' : 'Saving to Google Sheet' };
}
function syncLabel() {
  if (S.testMode) return ['offline', 'Test mode · backup paused'];
  if (!S.sync.url) return ['off', 'Cloud not set'];
  if (syncBusy) { const P = syncProg(); return ['busy', 'Uploading ' + P.pct + '% · keep working']; }
  if (!navigator.onLine) return ['offline', 'Offline · saved on phone'];
  if (S.sync.dirty || !S.sync.at) { if (syncErr && S.sync.retryAt) return ['error', 'Not uploaded · retry ' + clk(S.sync.retryAt)]; if (!S.sync.auto) return ['pending', 'Saved on phone · tap to upload']; return ['pending', 'Saved on phone · uploads ' + clk(syncNext())]; }
  return ['ok', 'Synced ' + (S.sync.at ? (isoOf(new Date(S.sync.at)) === today() ? clk(S.sync.at) : ago(S.sync.at)) : '')];
}
function clk(ts) { try { const d = new Date(ts); return isNaN(d) ? '' : d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
function syncNext() { const w = (S.sync.firstDirty || Date.now()) + (S.sync.delay != null ? S.sync.delay : 5) * 60000; return Math.max(w, S.sync.retryAt || 0, Date.now()); }
function syncHash() { try { const t = JSON.stringify(S, function (k, v) { return this === S && (k === 'sync' || k === 'uiPrefs') ? undefined : v; }); let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + ':' + t.length; } catch (e) { return ''; } }
function ago(ts) { const m = Math.round((Date.now() - new Date(ts)) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : fmtDT(ts); }
function paintSync() { try { let b = document.getElementById('syncbar'); if (syncBusy) { if (!b) { b = document.createElement('div'); b.id = 'syncbar'; b.innerHTML = '<i></i>'; document.body.appendChild(b); } b.firstChild.style.width = syncProg().pct + '%'; b.classList.add('on'); } else if (b) b.classList.remove('on'); const el = document.getElementById('syncline'); if (!el) return; const [k, t] = syncLabel(); el.className = 'sync s-' + k; el.lastChild.textContent = t; } catch (e) {} }
window.addEventListener('online', () => { S.sync.retryAt = 0; S.sync.fails = 0; paintSync(); if (S.sync.dirty && S.sync.auto) setTimeout(() => syncNow(true), 3000); });
window.addEventListener('offline', paintSync);
function syncDue() { return S.sync.url && S.sync.auto && S.sync.dirty && navigator.onLine && !syncBusy && !S.testMode && Date.now() - (S.sync.firstDirty || 0) >= (S.sync.delay != null ? S.sync.delay : 5) * 60000 && Date.now() >= (S.sync.retryAt || 0); }
setInterval(() => { paintSync(); if (syncDue()) syncNow(true); else if (S.sync.url && S.sync.auto && navigator.onLine && allPaper().some(x => !x.p.cloud)) syncPhotos(true); }, 20000);
let HIDT = null; document.addEventListener('visibilitychange', () => { clearTimeout(HIDT); if (document.hidden) { try { flushLocal(); } catch (e) {} HIDT = setTimeout(() => { if (document.hidden && S.sync.url && S.sync.auto && S.sync.dirty && navigator.onLine && !syncBusy && Date.now() >= (S.sync.retryAt || 0) && Date.now() - (S.sync.firstDirty || 0) >= 60000) syncNow(true); }, 90000); } });
window.addEventListener('pagehide', () => { try { flushLocal(); } catch (e) {} });
const nid = () => S.nextId++;

/* ================= utils ================= */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = x => { const v = Math.round(Number(x) * 1000) / 1000; return isFinite(v) ? String(v) : ''; };
const pad = n => String(n).padStart(2, '0');
const isoOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => isoOf(new Date());
const timeNow = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const P = iso => { const [y, m, d] = String(iso).split('-').map(Number); return { y, m, d }; };
const fmtLong = iso => { const p = P(iso); return MON[p.m - 1] + ' ' + pad(p.d) + ', ' + p.y; };
const fmtShort = iso => { const p = P(iso); return p.d + ' ' + MON[p.m - 1]; };
const fmtDT = ts => { const d = new Date(ts); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear() + ', ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
const days = iso => Math.round((new Date(today() + 'T00:00:00') - new Date(iso + 'T00:00:00')) / 864e5);
const remarkFor = iso => iso === today() ? '' : 'Requisition Requested on ' + fmtLong(iso);
const RM_MAX = 100;
const twNick = st => String(((S.twNick || {})[st] || '')).trim() || st;
const andJoin = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).map(x => String(x).trim()).join(',') + ' & ' + String(a[a.length - 1]).trim();
function twAllList() { return (S.twAll && S.twAll.length ? S.twAll : []).slice().sort(byStore); }
function twGroupsOk() { return (S.twGroups || []).filter(g => String(g.label || '').trim() && (g.members || []).length > 1); }
function groupedNames(list) { const sel = list.slice().sort(byStore), used = new Set(), out = [];
  const gs = twGroupsOk().slice().sort((a, b) => b.members.length - a.members.length);
  const hits = gs.filter(g => g.members.every(m => sel.includes(m)));
  const pos = new Map(); hits.forEach(g => { if (g.members.some(m => used.has(m))) return; g.members.forEach(m => used.add(m)); pos.set(Math.min(...g.members.map(m => sel.indexOf(m))), g.label.trim()); });
  sel.forEach((m, i) => { if (pos.has(i)) out.push(pos.get(i)); if (!used.has(m)) out.push(twNick(m)); }); return out; }
function consGroupsUsed(cons) { const list = cons.includes('*') ? twAllList() : cons; return twGroupsOk().filter(g => g.members.every(m => list.includes(m))).map(g => g.label.trim()); }
function consNames(cons, short) { if (!cons || !cons.length) return ''; if (cons.includes('*')) return (short || S.twMode !== 'names' || !twAllList().length) ? 'All Towers' : andJoin(groupedNames(twAllList())); return andJoin(groupedNames(cons)); }
function composeRemark(cons, custom, date) {
  custom = String(custom || '').trim(); const has = cons && cons.length;
  const mk = short => { const p = []; if (has) p.push('Consolidated Request for ' + consNames(cons, short)); if (custom) p.push(custom); if ((has || !custom) && remarkFor(date)) p.push(remarkFor(date)); return p.join(', '); };
  return mk(false); }
const lineRemark = l => String(l.irem || '').trim() || composeRemark(l.cons, l.remark, l.date);
function consObj(key) { if (key.startsWith('bg|')) return ui.form.groups[+key.split('|')[1]]; return ui.form; }
function consPrevHtml(key) { const o = consObj(key); if (!o) return ''; const date = ui.form.date || o.date || today(); const t = composeRemark(o.cons, o.remark, date); if (!t) return '<span class="note">No remark: request is for today.</span>';
  const over = t.length > RM_MAX, gu = o.cons && o.cons.length && !(o.cons.includes('*') && S.twMode !== 'names') ? consGroupsUsed(o.cons) : [];
  return (gu.length ? '<div class="note" style="color:#5B46B0;margin-bottom:2px">Group used: ' + gu.map(esc).join(', ') + '</div>' : '') + '<div class="row" style="gap:8px;align-items:flex-start"><span style="flex:1;min-width:0;font-size:14px;line-height:1.35">' + esc(over ? t.slice(0, RM_MAX) : t) + (over ? '<s style="color:#C0395A">' + esc(t.slice(RM_MAX)) + '</s>' : '') + '</span><span class="cnt' + (over ? ' bad' : '') + '">' + t.length + '/' + RM_MAX + '</span></div>' + (over ? overAlert(t.length) : ''); }
function overAlert(n) { return '<div class="ralert">' + ico('alert', 18) + '<span><b>' + n + ' characters. CUIMS takes only ' + RM_MAX + '.</b> The struck-out part will be cut. Rename tower nicknames in Settings › Stores, or pick fewer towers.</span></div>'; }
async function consOk(list) { for (const o of list) { if (!o || !o.cons || !o.cons.length) continue; const t = composeRemark(o.cons, o.remark, ui.form.date || o.date || today()); if (t.length > RM_MAX && !(await uiConfirm('Remark is ' + t.length + ' characters, but CUIMS takes only ' + RM_MAX + '. It will be cut to:\n\n"' + t.slice(0, RM_MAX) + '"\n\nRename tower nicknames in Settings › Stores to fit.', 'Save anyway', true))) return false; } return true; }
function consBlock(key, store) { const o = consObj(key), c = o.cons || [];
  let h = '<div class="consbox">';
  if (!c.length && !o.consOn) h += '<button class="lnk" data-a="twcOpen" data-v="' + key + '" data-d="' + esc(store || '') + '" style="padding:2px 0">+ Consolidated for more towers</button>';
  else { const mine = twAllList(), inAll = new Set(mine), sel = new Set(c.filter(x => x !== '*')), all = [...new Set(settingsTowers().concat([...sel]))].filter(t => t !== store || sel.has(t)), other = all.filter(t => !inAll.has(t)).sort(byStore), grp = mine.filter(t => all.includes(t));
    const chip = t => '<button class="chip' + (sel.has(t) ? ' on' : '') + '" data-a="twcT" data-v="' + key + '" data-d="' + esc(t) + '">' + esc(twNick(t)) + (twNick(t) !== t ? ' <small style="opacity:.6;font-weight:500">' + esc(t) + '</small>' : '') + '</button>';
    h += '<div class="row"><b style="font-size:14px">Consolidated for' + (sel.size ? ' · ' + sel.size + ' picked' : '') + '</b><button class="lnk" data-a="twcClr" data-v="' + key + '">Clear</button></div><div class="fchips" style="flex-wrap:wrap">' +
    '<button class="chip' + (c.includes('*') ? ' on' : '') + '" data-a="twcT" data-v="' + key + '" data-d="*">All Towers</button></div>' +
    (grp.length ? '<div class="note" style="margin-top:4px">In All Towers</div><div class="fchips" style="flex-wrap:wrap">' + grp.map(chip).join('') + '</div>' : '') +
    (other.length ? '<div class="note" style="margin-top:4px">' + (grp.length ? 'Other towers' : 'My towers') + '</div><div class="fchips" style="flex-wrap:wrap">' + other.map(chip).join('') + '</div>' : '') +
    (all.length ? '' : '<div class="note">No towers yet. Add your stores in Settings › Stores to show them here.</div>'); }
  h += '<div class="consprev" data-consprev="' + key + '"><div class="note" style="margin-bottom:2px">Remark on CUIMS</div>' + consPrevHtml(key) + '</div></div>'; return h; }
function settingsTowers() { return [...new Set([...(S.storeOrder || []), ...Object.keys(S.stores || {}), ...(S.lines || []).map(l => l.store)].filter(Boolean))].sort(byStore); }
function twAllPrevText() { const n = twAllList().length; return 'Consolidated Request for ' + consNames(['*']) + (n ? '' : '  (tick towers above to build your All Towers list)'); }
function twAllPrevHtml() { if (!twAllList().length) return esc(twAllPrevText()); const t = composeRemark(['*'], '', '2000-01-01'), t0 = composeRemark(['*'], '', today()), over = t.length > RM_MAX;
  return '<div class="row" style="gap:8px;align-items:flex-start"><span style="flex:1;font-size:14px">' + esc(t0) + '</span><span class="cnt' + (t0.length > RM_MAX ? ' bad' : '') + '">' + t0.length + '/' + RM_MAX + '</span></div>' +
    '<div class="note" style="margin-top:6px">With a past date: ' + t.length + '/' + RM_MAX + '</div>' + (over ? overAlert(t.length) : ''); }
function reqCons(req) { if (!req) return null; const l = S.lines.find(x => x.req === req && x.status !== 'dropped' && x.cons && x.cons.length); return l ? l.cons : null; }
const CONS_ICO = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h6v5H4zM14 6h6v5h-6zM9 18h6M12 11v7M7 11v2h10v-2"/></svg>';
function consTag(cons) { return cons && cons.length ? '<span class="ctag">' + CONS_ICO + 'Consolidated · ' + esc(consNames(cons, true)) + '</span>' : ''; }
function consBanner(l) { if (!l || !l.cons || !l.cons.length) return ''; const t = composeRemark(l.cons, l.remark, l.date); return '<div class="consban"><b>' + CONS_ICO + ' Consolidated request · ' + esc(consNames(l.cons, true)) + '</b><span>Issued on ' + esc(l.store) + '. CUIMS remark: ' + esc(t.slice(0, RM_MAX)) + (t.length > RM_MAX ? '<s style="color:#C0395A">' + esc(t.slice(RM_MAX)) + '</s>' : '') + '</span>' + (t.length > RM_MAX ? overAlert(t.length) : '') + '</div>'; }
function twGroupsHtml() { const pool = twAllList().length ? twAllList() : allStores().filter(x => (S.twNick || {})[x]);
  return (S.twGroups || []).map(g => '<div class="twg"><div class="row" style="gap:8px"><input type="text" data-twg="' + g.id + '" value="' + esc(g.label || '') + '" placeholder="Write in remark as, e.g. NC1-6" maxlength="30" style="flex:1"><button class="xbtn" data-a="twgDel" data-v="' + g.id + '" aria-label="Delete group">' + ico('x', 16) + '</button></div>' +
    '<div class="fchips" style="flex-wrap:wrap">' + pool.map(t => '<button class="chip' + ((g.members || []).includes(t) ? ' on' : '') + '" data-a="twgT" data-v="' + g.id + '" data-d="' + esc(t) + '">' + esc(twNick(t)) + '</button>').join('') + '</div>' +
    '<div class="note">' + ((g.members || []).length > 1 && String(g.label || '').trim() ? esc(andJoin(g.members.slice().sort(byStore).map(twNick))) + ' → <b>' + esc(g.label.trim()) + '</b>' : 'Give a name and tap at least 2 towers.') + '</div></div>').join(''); }
function consRefresh() { document.querySelectorAll('[data-consprev]').forEach(e => { e.innerHTML = '<div class="note" style="margin-bottom:2px">Remark on CUIMS</div>' + consPrevHtml(e.dataset.consprev); }); }
const itemName = c => (S.stock[c] && S.stock[c].name) || (allOn() && ALL[c] && ALL[c].name) || (findItemAnywhere(c) || {}).name || 'Unknown item';
const itemUom = c => (S.stock[c] && S.stock[c].uom) || (allOn() && ALL[c] && ALL[c].uom) || (findItemAnywhere(c) || {}).uom || '';
/* ---------- full stock list (all items, stored separately) + small working list in S.stock ---------- */
let ALL = null, ALL_P = null, ALL_OK = true, ALL_WS = null;
function idb() { return new Promise((ok, bad) => { try { const r = indexedDB.open('jvStock', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); } catch (e) { bad(e); } }); }
async function idbGet(k) { const db = await idb(); return new Promise((ok, bad) => { const t = db.transaction('kv', 'readonly').objectStore('kv').get(k); t.onsuccess = () => ok(t.result); t.onerror = () => bad(t.error); }); }
async function idbPut(k, v) { const db = await idb(); return new Promise((ok, bad) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => ok(true); tx.onerror = () => bad(tx.error); }); }
function allOn() { return !!ALL && ALL_WS === S.stock && !S.testMode; }
function stockFull() { return allOn() ? ALL : S.stock; }
function stockCount() { return Math.max(S.stockAllN || 0, S.stockWorkN || 0) || Object.keys(S.stock).length; }
// in-app loading sign: thin gradient bar at the top + a small pill saying what is happening
let BUSYN = 0, BUSYT = null;
function busy(on, msg) {
  let el = document.getElementById('busy');
  if (!el) { el = document.createElement('div'); el.id = 'busy'; el.innerHTML = '<div class="bzb"><i></i></div><div class="bzp"><i></i><span></span></div>'; document.body.appendChild(el); }
  BUSYN = Math.max(0, BUSYN + (on ? 1 : -1)); clearTimeout(BUSYT);
  if (on) { if (msg) el.querySelector('span').textContent = msg; el.classList.toggle('np', !msg && !el.querySelector('span').textContent); BUSYT = setTimeout(() => { if (BUSYN) el.classList.add('on'); }, 180); }
  else if (!BUSYN) { el.classList.remove('on'); setTimeout(() => { if (!BUSYN) el.querySelector('span').textContent = ''; }, 300); }
}
function allLoad() {
  if (ALL) return Promise.resolve(ALL); if (ALL_P) return ALL_P;
  busy(true, 'Loading your full stock list'); setTimeout(() => { if (ALL_P) ALL_P.finally(() => busy(false)); else busy(false); }, 0);
  ALL_P = idbGet('stockAll').then(v => { ALL = v && typeof v === 'object' ? v : {}; for (const c in S.stock) ALL[c] = S.stock[c]; S.stockAllN = Object.keys(ALL).length; ALL_WS = S.stock; return ALL; })
    .catch(() => { ALL_OK = false; ALL = null; return S.stock; });
  return ALL_P;
}
function allSave() { if (!ALL) return Promise.resolve(false); S.stockAllN = Object.keys(ALL).length; return idbPut('stockAll', ALL).then(() => { ALL_OK = true; return true; }).catch(() => { ALL_OK = false; return false; }); }
function stockNeed() {
  const n = new Set(); S.lines.forEach(l => n.add(l.code)); (S.returns || []).forEach(r => (r.items || []).forEach(i => n.add(i.code)));
  (S.countList || []).forEach(c => n.add(c)); (S.counts || []).forEach(c => { if (c.status === 'draft') (c.items || []).forEach(i => n.add(i.code)); }); (S.zeroWatch || []).forEach(w => n.add(w.code)); Object.keys(S.stockEdits || {}).forEach(c => n.add(c));
  const E = S.emp; if (E) { (E.sessions || []).forEach(x => { if (x.status !== 'void' && x.status !== 'done') x.people.forEach(q => q.codes.forEach(c => n.add(c))); }); (E.ignore || []).forEach(r => (r.ex || []).forEach(c => n.add(c))); }
  return n;
}
// rebuild the small working list from the full list: stock not zero + every article the app refers to
function stockRebuild() {
  if (!ALL || !ALL_OK || S.testMode) return false;
  const need = stockNeed(), keep = {};
  for (const c in ALL) { const v = ALL[c]; if ((Number(v.qty) || 0) !== 0 || need.has(c)) keep[c] = v; }
  S.stock = keep; ALL_WS = keep; S.stockWorkN = Object.keys(keep).length; S.stockAllN = Object.keys(ALL).length; return true;
}
// bring articles the app needs (new requests etc.) into the working list
function stockEnsure(codes) { if (!allOn()) return 0; let n = 0; codes.forEach(c => { if (!S.stock[c] && ALL[c]) { S.stock[c] = ALL[c]; n++; } }); return n; }
async function stockBoot() {
  const big = Object.keys(S.stock).length;
  if (S.testMode) return;
  if (!S.stockAllN && big) { ALL = S.stock; ALL_WS = S.stock; const ok = await allSave(); if (ok && stockRebuild()) { save(true); render(); } return; }
  await allLoad(); if (ALL && ALL_OK && Object.keys(S.stock).length > 3000 && stockRebuild()) { save(true); render(); }
}
function findItemAnywhere(c) {
  for (const e of S.entries) for (const i of e.items) if (i.code === c && i.name) return i;
  for (const r of S.returns) for (const i of r.items) if (i.code === c && i.name) return i;
  return null;
}
function groupBy(a, f) { const m = {}; a.forEach(x => (m[f(x)] = m[f(x)] || []).push(x)); return m; }
/* Receiver / employee codes: 6 digits = GA code, 1–5 digits = E code. You may also type GA… or E… */
function normRcv(x) { const s = String(x == null ? '' : x).toUpperCase().replace(/[\s\-]+/g, ''); if (/^GA\d{6}$/.test(s)) return s.slice(2); if (/^\d{6}$/.test(s)) return s; if (/^E\d{1,5}$/.test(s)) return s; if (/^\d{1,5}$/.test(s)) return 'E' + s; return ''; }
function validRcv(x) { return !!normRcv(x); }
function rcvLabel(x) { const n = normRcv(x); if (!n) return String(x || ''); return /^E/.test(n) ? n : 'GA' + n; }
function rcvKind(x) { const n = normRcv(x); return !n ? '' : /^E/.test(n) ? 'E code' : 'GA code'; }
function toast(m, force) { if (!force && (ui.undoAt && Date.now() - ui.undoAt < 1500)) return; return toast0(m); }
function toast0(m) { const t = document.getElementById('toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 3200); }
function meTag() { return { name: S.me.name || '', emp: S.me.emp || '' }; }

/* ================= allocation =================
   Tier 1 = today's requests, Tier 2 = everything older (only leftover stock).
   In each tier: first complete as many whole requests as possible, then
   remaining lines (today: smaller first; older: oldest first). No partial lines. */
let PLC = null;
function plan() {
  const t = today(); let dv = 0; try { dv = DATAVER; } catch (e) { return plan2(t); }
  const key = dv + '|' + t + '|' + S.lines.length + '|' + Object.keys(S.hold || {}).length + '|' + S.stockAt;
  if (PLC && PLC.key === key) return PLC.res;
  const res = plan2(t); PLC = { key, res }; return res;
}
function plan2(t) {
  const res = {}, avail = {};
  const waiting = S.lines.filter(l => l.status === 'waiting' && !(l.date > t));
  stockEnsure(waiting.map(l => l.code));
  waiting.forEach(l => { if (!(l.code in avail) && S.stock[l.code]) avail[l.code] = S.stock[l.code].qty; });
  S.lines.forEach(l => { if (l.status === 'waiting' && l.date > t) res[l.id] = 'later'; });
  [waiting.filter(l => l.date === t), waiting.filter(l => l.date !== t)].forEach((tier, ti) => {
    const byReq = groupBy(tier, l => l.req);
    const reqs = Object.values(byReq).sort((a, b) => ti === 0 ? (a.length - b.length || a[0].id - b[0].id) : (a[0].date.localeCompare(b[0].date) || a.length - b.length));
    tier.forEach(l => { if (S.hold[l.id]) res[l.id] = 'hold'; else if (!(l.code in avail)) res[l.id] = 'missing'; });
    for (const ls of reqs) {
      if (ls.some(l => res[l.id])) continue;
      const need = {}; ls.forEach(l => need[l.code] = (need[l.code] || 0) + l.qty);
      if (Object.keys(need).every(c => avail[c] + 1e-9 >= need[c])) ls.forEach(l => { res[l.id] = 'issue'; avail[l.code] -= l.qty; });
    }
    tier.filter(l => !res[l.id]).sort((a, b) => ti === 0 ? (a.qty - b.qty || a.id - b.id) : (a.date.localeCompare(b.date) || a.qty - b.qty || a.id - b.id))
      .forEach(l => { if (avail[l.code] + 1e-9 >= l.qty) { res[l.id] = 'issue'; avail[l.code] -= l.qty; } else res[l.id] = 'short'; });
  });
  return res;
}
const STATUS = { issue: ['Can issue', 'c-ok'], short: ['Not enough stock', 'c-pt'], missing: ['Not in stock sheet', 'c-gy'], hold: ['On hold', 'c-pt'], issued: ['Issued', 'c-in'] };
const chip = k => '<span class="chip ' + STATUS[k][1] + '">' + STATUS[k][0] + '</span>';
const ICK = '<svg class="ick" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>', IPEN = '<svg class="ick" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
const ICONS = { print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>', up: '<path d="M6 15l6-6 6 6"/>', eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', down: '<path d="M6 9l6 6 6-6"/>', right: '<path d="M9 6l6 6-6 6"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.5"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>' };
const ico = (n, sz) => '<svg viewBox="0 0 24 24" width="' + (sz || 20) + '" height="' + (sz || 20) + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[n] + '</svg>';
const meta = arr => '<div class="meta">' + arr.filter(Boolean).map(x => '<span>' + x + '</span>').join('<i></i>') + '</div>';
function unavail(lines, PL) {
  const c = { issue: 0, short: 0, missing: 0, hold: 0, later: 0 };
  lines.forEach(l => { const k = PL[l.id]; if (c[k] != null) c[k]++; });
  const out = [];
  if (c.issue) out.push('<span class="sc ok">' + c.issue + ' ready</span>');
  if (c.short) out.push('<span class="sc no">' + c.short + ' short</span>');
  if (c.missing) out.push('<span class="sc no">' + c.missing + ' not in stock</span>');
  if (c.hold) out.push('<span class="sc gd">' + c.hold + ' on hold</span>');
  if (c.later && !c.issue && !c.short && !c.missing) return '';
  return out.length ? '<div class="scrow">' + out.join('') + '</div>' : '';
}
const serFmt = v => { const s = String(v || ''); if (!s || s === '–') return '<span class="ser">–</span>'; return '<span class="ser">' + esc(s.slice(0, -2)) + '<b>' + esc(s.slice(-2)) + '</b></span>'; };
const pill = (txt, cls) => '<span class="chip ' + (cls || 'c-gy') + '">' + esc(txt) + '</span>';
function linePills(l, k) {
  const s = S.stock[l.code], u = itemUom(l.code), out = [];
  if (k === 'issued') { l.issued.forEach(x => out.push(pill('Slip ' + x.slip + (x.serial ? ' · #' + x.serial : ''), 'c-in'))); return out.join(' '); }
  if (k === 'issue') { out.push(pill('Can issue', 'c-ok')); if (s) out.push(pill(num(s.qty) + ' ' + u + ' in stock', 'c-gy')); }
  else if (k === 'short') { out.push(pill('Short', 'c-pt')); if (s) out.push(pill('Have ' + num(s.qty) + ' ' + u, 'c-gy')); }
  else if (k === 'missing') out.push(pill('Not in stock sheet', 'c-no'));
  else if (k === 'hold') out.push(pill('On hold', 'c-pt'));
  const d = days(l.date); if (d > 0) out.push(pill(d + (d === 1 ? ' day' : ' days') + ' old', d > 2 ? 'c-no' : 'c-pt'));
  if (l.date !== today() && k === 'issue') out.push(pill('Remark added', 'c-gy'));
  return out.join(' ');
}

function requests() {
  const by = groupBy(S.lines.filter(l => l.status !== 'dropped'), l => l.req);
  return Object.entries(by).map(([req, ls]) => ({ req, store: ls[0].store, date: ls[0].date, src: ls[0].src, lines: ls }));
}
function reqState(r, PL) {
  const w = r.lines.filter(l => l.status === 'waiting'), iss = r.lines.filter(l => l.status === 'issued');
  const can = w.filter(l => PL[l.id] === 'issue');
  let st = 'wait';
  if (!w.length) st = 'done'; else if (can.length === w.length) st = 'full'; else if (can.length) st = 'part';
  return { w, iss, can, st };
}
function isPending(l) {
  if (l.status !== 'waiting') return false;
  if (l.date > today()) return false;
  if (l.date !== today() || l.src === 'old') return true;
  return S.lines.some(x => x.req === l.req && x.status === 'issued');
}
function allSlips() { const s = new Set(); S.entries.forEach(e => s.add(String(e.slip).toUpperCase())); return s; }
function nextSlip() {
  const e = S.entries.filter(x => x.slip).slice().sort((a, b) => (b.at || '').localeCompare(a.at || ''))[0];
  const used = allSlips();
  let base = e ? e.slip : 'JV/1';
  let m = base.match(/^(.*?)(\d+)$/);
  if (!m) return '';
  let n = parseInt(m[2], 10);
  for (let i = 0; i < 500; i++) { n++; const s = m[1] + String(n).padStart(m[2].length, '0'); if (!used.has(s.toUpperCase()) && SLIP_RE.test(s)) return s; }
  return '';
}
function plannedSlip(ids) {
  const used = allSlips();
  const ls = S.lines.filter(l => ids.includes(l.id) && l.slip);
  for (const l of ls) if (!used.has(l.slip.toUpperCase())) return l.slip;
  return '';
}
function slipProblem(s) {
  if (!s) return 'Enter a Slip No.';
  if (!SLIP_RE.test(s)) return 'Slip No must be 2–10 characters with at least one digit.';
  const hit = S.entries.find(e => String(e.slip).toUpperCase() === s.toUpperCase());
  if (hit) return s + ' was already used on ' + fmtDT(hit.at) + ' for ' + hit.store + '.';
  return '';
}

/* ================= file parsing ================= */
function readWorkbook(file) {
  return new Promise((ok, bad) => {
    const fr = new FileReader();
    fr.onload = () => { try { ok(XLSX.read(new Uint8Array(fr.result), { type: 'array', cellDates: false, raw: true })); } catch (e) { bad(e); } };
    fr.onerror = bad; fr.readAsArrayBuffer(file);
  });
}
function rowsOf(ws) { return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }); }
function toISO(v) {
  if (typeof v === 'number' && v > 20000) { const d = new Date(Math.round((v - 25569) * 864e5)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  if (v instanceof Date) return isoOf(v);
  const s = String(v).trim(); if (!s) return null;
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return y + '-' + pad(+m[2]) + '-' + pad(+m[1]); }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  const d = new Date(s); return isNaN(d) ? null : isoOf(d);
}
function findSheet(wb, re) { const n = wb.SheetNames.find(x => re.test(x)); return n ? wb.Sheets[n] : null; }
function headerMap(rows, must) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const hd = rows[i].map(c => String(c).trim().toLowerCase());
    if (must.every(re => hd.some(c => re.test(c)))) return { h: i, hd };
  }
  return null;
}
function parseRequests(wb, kind) {
  const isNew = kind !== 'old';
  const prefer = isNew ? /new.?request/i : /old.?pending/i;
  const avoid = isNew ? /read.?me|old.?pending/i : /read.?me|new.?request/i;
  const names = [...wb.SheetNames.filter(n => prefer.test(n)), ...wb.SheetNames.filter(n => !prefer.test(n) && !avoid.test(n))];
  let last = null;
  for (const n of names) {
    const r = parseReqSheet(wb.Sheets[n], kind, n);
    if (r.rows && r.rows.length) return r;
    if (!last || (r.info && !last.info)) last = r;
  }
  return last || { error: 'No sheet found in this file.' };
}
function parseReqSheet(ws, kind, sheetName) {
  const rows = rowsOf(ws);
  const hm = headerMap(rows, [/request|slip|req/, /store|mess|project|area/, /code/, /qty|quant/]);
  if (!hm) return { error: 'Sheet "' + sheetName + '": columns not found. Row 1 must have: Request No, Store, Request date, Item code, Qty.' };
  const col = re => hm.hd.findIndex(c => re.test(c));
  const reqI = col(/request/) >= 0 ? col(/request/) : col(/slip|req/);
  const slipI = hm.hd.findIndex((c, k) => k !== reqI && /slip/.test(c) && !/earlier/.test(c));
  const ci = { req: reqI, slip: slipI, store: col(/store|mess|project|area/), date: col(/date/), code: col(/item code|^code|code/), qty: col(/qty|quant/), rcv: col(/receiver/), earlier: col(/earlier/) };
  const have = new Set(S.lines.map(l => l.req.toUpperCase() + '|' + l.code));
  const out = [], dup = [], warn = new Set(), badQty = [], skipped = [], notes = [];
  let ex = 0, data = 0;
  const skip = (i, r, why, inApp) => skipped.push({ inApp, row: i + 1, req: String(r[ci.req] == null ? '' : r[ci.req]).trim(), store: String(r[ci.store] == null ? '' : r[ci.store]).trim(), code: String(r[ci.code] == null ? '' : r[ci.code]).trim().toUpperCase(), qty: String(r[ci.qty] == null ? '' : r[ci.qty]).trim(), why });
  for (let i = hm.h + 1; i < rows.length; i++) {
    const r = rows[i];
    const req = String(r[ci.req]).trim(), code = String(r[ci.code]).trim().toUpperCase(), qty = parseFloat(String(r[ci.qty]).replace(/[^\d.]/g, ''));
    if (!req && !code) continue;
    data++;
    if (/^EX[-\/]/i.test(req)) { ex++; skip(i, r, 'Example row (EX-…) from the template'); continue; }
    if (!req || !code) { skip(i, r, !req ? 'Request No is empty' : 'Item code is empty'); continue; }
    if (!(qty > 0)) { skip(i, r, String(r[ci.qty]).trim() === '' ? 'Qty is empty' : 'Qty is not a number above 0'); continue; }
    const key = req.toUpperCase() + '|' + code;
    if (have.has(key)) {
      const ex0 = S.lines.find(l => l.req.toUpperCase() + '|' + l.code === key);
      let inApp = null;
      if (ex0) { const fileStore = String(r[ci.store]).trim().toUpperCase(); const e = S.entries.find(e2 => e2.items.some(it => it.lineId === ex0.id));
        inApp = { req: ex0.req, store: ex0.store, date: ex0.date, qty: ex0.qty, status: ex0.status, slip: e ? e.slip : (ex0.issued[0] || {}).slip || '', serial: e ? e.serial : (ex0.issued[0] || {}).serial || '', made: ex0.fromFile ? 'file' : '', other: fileStore && fileStore !== ex0.store }; }
      skip(i, r, ex0 ? (inApp.other ? 'Request No already used in the app for a different store' : 'Already in the app (same Request No + item)') : 'Same Request No + item appears twice in this file', inApp); dup.push(req + ' ' + code); continue; }
    have.add(key);
    const store = String(r[ci.store]).trim().toUpperCase();
    if (!store) { skip(i, r, 'Store is empty'); continue; }
    const date = (ci.date >= 0 && toISO(r[ci.date])) || today();
    const rcv = ci.rcv >= 0 ? (normRcv(r[ci.rcv]) || String(r[ci.rcv]).trim()) : '';
    const nb = [];
    if (rcv && !validRcv(rcv)) nb.push('Receiver "' + r[ci.rcv] + '" is not a GA or E code, so the store default is used');
    if (stockCount() && !stockFull()[code]) nb.push('Item code is not in the current stock sheet');
    const slip = ci.slip >= 0 ? String(r[ci.slip]).trim().toUpperCase() : '';
    if (slip && !SLIP_RE.test(slip)) nb.push('Slip No ' + slip + ' is not valid, so it is left empty');
    if (ci.date >= 0 && String(r[ci.date]).trim() && !toISO(r[ci.date])) nb.push('Date "' + r[ci.date] + '" not understood, so today is used');
    nb.forEach(w => notes.push({ row: i + 1, req, store, code, qty: String(qty), why: w }));
    out.push({ req, store, date, code, qty, rcv: validRcv(rcv) ? normRcv(rcv) : '', slip: slip && SLIP_RE.test(slip) ? slip : '', src: kind, earlier: ci.earlier >= 0 ? String(r[ci.earlier]).trim() : '' });
  }
  const info = 'Read sheet "' + sheetName + '", headers on row ' + (hm.h + 1) + ', ' + data + ' filled rows' + (ex ? ', ' + ex + ' example rows (EX-…) skipped' : '') + '.';
  return { rows: out, dup, warn: [...warn], info, skipped, notes };
}
const nmKey = n => String(n || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
function stockDiff(file, linkBy) {
  linkBy = linkBy || 'both';
  const cur = stockFull() || {}, byName = {}, dupName = new Set();
  const exN = v => String(v.raw != null ? v.raw : (v.name == null ? '' : v.name));
  Object.entries(cur).forEach(([c, v]) => { const k = exN(v); if (!k) return; if (byName[k] && byName[k] !== c) dupName.add(k); byName[k] = c; });
  const fileNames = {}; Object.values(file).forEach(v => { const k = exN(v); fileNames[k] = (fileNames[k] || 0) + 1; });
  const D = { linkBy, code: [], name: [], up: [], down: [], same: [], fresh: [], gone: [], dupNames: [] }, used = new Set();
  Object.entries(file).forEach(([c, v]) => {
    let to = linkBy !== 'name' && cur[c] ? c : null, how = 'code';
    if (!to && linkBy !== 'code') { let k = exN(v); if (!byName[k] && byName[k.trim()] && cur[byName[k.trim()]].raw == null) k = k.trim();
      if (k && byName[k] && !used.has(byName[k]) && (linkBy === 'name' || !file[byName[k]])) { if (dupName.has(k) || fileNames[k] > 1) D.dupNames.push(k); else { to = byName[k]; how = linkBy === 'name' && byName[k] === c ? 'code' : 'name'; } } }
    if (!to) { D.fresh.push({ code: c, v }); return; }
    used.add(to); const o = cur[to], x = { code: to, fileCode: c, name: o.name, uom: o.uom, from: Number(o.qty) || 0, to: Number(v.qty) || 0, how };
    D[how].push(x); if (x.to > x.from + 1e-9) D.up.push(x); else if (x.to < x.from - 1e-9) D.down.push(x); else D.same.push(x);
  });
  Object.keys(cur).forEach(c => { if (!used.has(c)) D.gone.push({ code: c, v: cur[c] }); });
  return D;
}
function stockDiffHtml(u) {
  const D = u.diff, mode = u.stockMode || 'update', R = (ui.sdOpen = ui.sdOpen || {});
  const tile = (n, l, cls) => '<div class="tile ' + cls + '"><b>' + n.toLocaleString('en-IN') + '</b><span>' + l + '</span></div>';
  const list = (k, arr, fmt) => { if (!arr.length) return ''; const op = !!R[k]; return '<button class="leftbtn retl" data-a="sdTog" data-v="' + k + '" style="border-radius:16px"><span>' + (op ? 'Hide' : 'Show') + ' ' + fmt[0] + ' · ' + arr.length + '</span>' + ico(op ? 'up' : 'down', 18) + '</button>' + (op ? '<div class="card tblwrap"><table><tr>' + fmt[1] + '</tr>' + arr.slice(0, 300).map(fmt[2]).join('') + '</table>' + (arr.length > 300 ? '<div class="note pad">Showing 300 of ' + arr.length + '.</div>' : '') + '</div>' : ''); };
  const chg = x => '<tr><td class="mono">' + esc(x.code) + (x.how === 'name' ? '<div class="note">' + (/^#NOCODE/.test(x.fileCode) ? 'file: no code' : 'file: ' + esc(x.fileCode)) + '</div>' : '') + '</td><td>' + esc(x.name) + '</td><td>' + num(x.from) + '</td><td><b>' + num(x.to) + '</b></td><td style="color:' + (x.to > x.from ? '#0B5E3D' : x.to < x.from ? '#B4123B' : 'var(--mute)') + ';font-weight:700">' + (x.to === x.from ? '–' : (x.to > x.from ? '+' : '') + num(Math.round((x.to - x.from) * 1000) / 1000)) + '</td></tr>';
  const hd = '<th>Code</th><th>Item</th><th>Now</th><th>File</th><th>Change</th>';
  const newRow = x => '<tr><td class="mono">' + (/^#NOCODE/.test(x.code) ? '–' : esc(x.code)) + '</td><td>' + esc(x.v.name) + '</td><td><b>' + num(x.v.qty) + '</b> ' + esc(x.v.uom) + '</td></tr>';
  const nm = D.code.length + D.name.length;
  const lb = D.linkBy || 'both', NC = !!(u.result && u.result.noCode);
  let h = '<div class="card pad col" style="gap:10px"><b>Link items by</b><div class="seg">' + (NC ? [['name', 'Item name (exact)']] : [['code', 'Item code'], ['name', 'Item name'], ['both', 'Code, then name']]).map(([k, l]) => '<button data-a="sdLink" data-v="' + k + '" class="' + (lb === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    '<div class="note">' + (lb === 'code' ? 'Only rows with exactly the same item code are linked.' : lb === 'name' ? 'Only rows whose item name is exactly the same, letter by letter, including spaces, capitals and every character, are linked. Codes are ignored.' : 'Same item code first. If the code is not in the app, the item name must be exactly the same, letter by letter, including spaces and every character.') + '</div>' +
    ((D.dupNames || []).length ? '<div class="err" style="font-weight:500">' + [...new Set(D.dupNames)].length + ' names appear more than once, so they were not linked by name: ' + esc([...new Set(D.dupNames)].slice(0, 6).join(', ')) + ([...new Set(D.dupNames)].length > 6 ? '…' : '') + '</div>' : '') + '</div>';
  h += '<div class="card pad col" style="gap:10px"><b>How to use this report</b><div class="seg"><button data-a="sdMode" data-v="update" class="' + (mode === 'update' ? 'on' : '') + '">Update closing only</button>' + (NC ? '' : '<button data-a="sdMode" data-v="fresh" class="' + (mode === 'fresh' ? 'on' : '') + '">Totally fresh report</button>') + '</div>' +
    '<div class="note">' + (mode === 'update' ? 'Only the closing qty of matching items changes. Items not in this file stay exactly as they are. Names, units and your other items are kept.' : 'The whole stock list is replaced by this file. Items not in the file are removed from the stock list.') + '</div>' +
    (mode === 'update' && D.fresh.length && !NC ? '<label class="chk"><input type="checkbox" data-a="sdAddNew"' + (u.addNew ? ' checked' : '') + '> Also add the ' + D.fresh.length + ' new items from the file</label>' : '') + '</div>';
  h += '<div class="grid3">' + tile(nm, 'Matched', 't-in') + tile(D.up.length, 'Qty up', 't-ok') + tile(D.down.length, 'Qty down', 't-pt') + '</div>';
  h += '<div class="grid3">' + tile(D.same.length, 'No change', 't-in') + tile(D.fresh.length, 'New in file', 't-ok') + tile(D.gone.length, mode === 'fresh' ? 'Will be removed' : 'Not in file (kept)', 't-pt') + '</div>';
  h += '<div class="note">Linked by item code: <b>' + D.code.length + '</b> · by exact item name' + (lb === 'name' ? '' : ' (code differs)') + ': <b>' + D.name.length + '</b></div>';
  h += list('up', D.up, ['qty up', hd, chg]) + list('down', D.down, ['qty down', hd, chg]) + list('name', D.name, ['linked by name', hd, chg]) + list('fresh', D.fresh, ['new items in file', '<th>Code</th><th>Item</th><th>Qty</th>', newRow]) + list('gone', D.gone, [mode === 'fresh' ? 'items that will be removed' : 'items not in file (kept)', '<th>Code</th><th>Item</th><th>Qty now</th>', newRow]);
  return h;
}
function parseStock(wb) {
  const rows = rowsOf(wb.Sheets[wb.SheetNames[0]]);
  const hm = headerMap(rows, [/item code|^code$/, /closing|stock|qty|quantity/]);
  if (!hm) return { error: 'This is not the CUIMS Item Stock Statement (no "Item Code" and "Closing" columns).' };
  const f = re => hm.hd.findIndex(c => re.test(c));
  const ci = { code: f(/item code|^code$/), name: f(/name/), uom: f(/uom|unit/), qty: f(/closing/) >= 0 ? f(/closing/) : f(/stock|qty|quantity/) };
  const st = {}, skippedS = [];
  let withCode = 0, withName = 0; for (let i = hm.h + 1; i < rows.length; i++) { const r = rows[i]; if (String(r[ci.code] == null ? '' : r[ci.code]).includes('-')) withCode++; else if (ci.name >= 0 && String(r[ci.name] == null ? '' : r[ci.name]).trim() && !isNaN(parseFloat(r[ci.qty]))) withName++; }
  if (!withCode && withName) {
    let k = 0;
    for (let i = hm.h + 1; i < rows.length; i++) { const r = rows[i]; const nm = String(r[ci.name] == null ? '' : r[ci.name]), q = parseFloat(r[ci.qty]); if (!nm.trim() || isNaN(q)) continue;
      st['#NOCODE-' + (++k)] = { raw: nm, name: nm.trim(), uom: ci.uom >= 0 ? String(r[ci.uom]).trim().toUpperCase().replace(/^KGS$/, 'KG').replace(/^LT$/, 'LTR') : '', qty: q, row: i + 1 }; }
    return { stock: st, count: k, skipped: [], notes: [], noCode: true };
  }
  for (let i = hm.h + 1; i < rows.length; i++) {
    const r = rows[i]; const code = String(r[ci.code]).trim().toUpperCase(); const q = parseFloat(r[ci.qty]);
    if (!code.includes('-') || isNaN(q)) { if (code && code !== 'ITEM CODE' && !/total/i.test(code)) skippedS.push({ row: i + 1, code, qty: String(r[ci.qty] == null ? '' : r[ci.qty]), why: !code.includes('-') ? 'Not an item code' : 'Closing stock is not a number' }); continue; }
    st[code] = { raw: ci.name >= 0 ? String(r[ci.name] == null ? '' : r[ci.name]) : code, name: ci.name >= 0 ? String(r[ci.name]).trim() : code, uom: ci.uom >= 0 ? String(r[ci.uom]).trim().toUpperCase().replace(/^KGS$/, 'KG').replace(/^LT$/, 'LTR') : '', qty: q };
  }
  return { stock: st, count: Object.keys(st).length, skipped: skippedS, notes: [] };
}

/* ================= UI state ================= */
let ui = { picker: null, doneOpen: {}, lastReq: null, locked: true, setPage: null, openStore: {}, sort: { home: 'priority', pend: 'custom', reg: 'time' }, tab: 'home', view: null, req: null, store: null, sheet: null, reg: { type: 'issue', date: today(), items: false }, search: { q: '', type: 'all', from: '', to: '', store: '', open: null }, upload: null, form: null };

const ICON = {
  iss: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/></svg>',
  ret: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
  stock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',
  pend: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  reg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
  find: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg>',
  set: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
};
const TABS = [['home', 'Home'], ['iss', 'Issues'], ['ret', 'Returns'], ['stock', 'Stock'], ['reg', 'Reports']];

function slipRow(e, req) {
  const man = e.kind === 'manual', cu = e.kind === 'cuims';
  if (cu) return '<button class="slipline tap cu" data-a="editEntry" data-v="' + e.id + '"><span class="stag cu">CUIMS</span><span class="sl">' + esc(e.slip) + '</span>' + serFmt(e.serial) + '<span class="st">' + esc(fmtShort(entryDate(e))) + ' · ' + esc(entryTime(e)) + ' · ' + entryCount(e, req) + ' art.' + ((e.by || {}).name ? ' · ' + esc(e.by.name.split(' ')[0]) : '') + '</span></button>';
  return '<button class="slipline tap ' + (man ? 'man' : 'app') + '" data-a="editEntry" data-v="' + e.id + '"><span class="stag">' + (man ? '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>Manual' : '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>App') + '</span><span class="sl">' + esc(e.slip) + '</span>' + serFmt(e.serial) +
    '<span class="st">' + esc(fmtShort(entryDate(e))) + ' · ' + esc(entryTime(e)) + ' · ' + entryCount(e, req) + ' art.' + ((e.by || {}).name ? ' · ' + esc(e.by.name.split(' ')[0]) : '') + '</span></button>';
}
function rqCard(o) {
  const key = 'rq:' + o.where + ':' + o.req, open = !!(ui.rqOpen || {})[key];
  let h = '<div class="card rcard' + (o.cont ? ' contcard' : '') + (ui.lastReq === o.req ? ' sel' : '') + '"><div class="scard"><' + (o.tap === false ? 'div' : 'button data-a="' + (o.tapA || 'openReq') + '" data-v="' + esc(o.tapV != null ? o.tapV : o.req) + '"') + ' class="main"><div class="row"><span class="reqno" data-req="' + esc(o.req) + '">' + esc(o.req) + '</span>' + (o.status ? pill(o.status[0], o.status[1]) : '') + '</div>' +
    '<b class="ttl">' + esc(o.store) + '</b>' + (o.where !== 'ret' ? consTag(reqCons(o.req)) : '') + meta(o.meta || []) + (o.chips || '') + '</' + (o.tap === false ? 'div' : 'button') + '>' +
    (o.x ? '<div class="side"><button class="xbtn" data-a="' + o.x + '" data-v="' + esc(o.req) + '" aria-label="Remove">' + ico('x', 18) + '</button></div>' : '') + '</div>';
  if (o.slips) h += '<div class="slips">' + (o.slips.length ? o.slips.map(e => slipRow(e, o.req)).join('') : '<div class="slipline none">No slip entered yet</div>') + '</div>';
  if (o.btns) h += '<div class="rqbtns">' + o.btns + '</div>';
  if (o.left && o.left.length) {
    const lw = o.leftWord || 'pending article', lws = o.leftWords || (lw + 's');
    h += '<button class="leftbtn' + (o.leftCls ? ' ' + o.leftCls : '') + '" data-a="rqTog" data-v="' + esc(key) + '"><span>' + (open ? 'Hide' : 'Show') + ' ' + o.left.length + ' ' + (o.left.length > 1 ? lws : lw) + '</span>' + ico(open ? 'up' : 'down', 18) + '</button>';
    if (open) h += '<div class="leftbox' + (o.leftCls ? ' ' + o.leftCls : '') + '">' + o.left.map(l => '<div class="leftrow"><span><b>' + esc(itemName(l.code)) + '</b><span class="mono">' + esc(l.code) + '</span></span><b class="qty">' + num(l.qty) + ' ' + esc(itemUom(l.code)) + '</b></div>').join('') + '</div>';
  }
  if (o.cta) h += '<div class="cta">' + o.cta + '</div>';
  return h + '</div>';
}
function entryHasReq(e, req) { return e.items.some(i => i.req === req) || (!!e.reqs && String(e.reqs).split(/\s*,\s*/).includes(req)); }
function entryCount(e, req) { if (!e.items.length) return Number(e.count) || 0; if (!req) return e.items.length; const n = e.items.filter(i => i.req === req).length; return n || (e.items.some(i => i.req) ? 0 : e.items.length); }
function reqSlips(req, onlyDate) { return S.entries.filter(e => entryHasReq(e, req) && (!onlyDate || entryDate(e) === onlyDate)).sort((a, b) => (a.at || '').localeCompare(b.at || '')); }
function reqCard(r, cont) {
  const PL = plan(), later = r.date > today();
  const tag = later ? ['Scheduled · ' + fmtShort(r.date), 'c-in'] : r.st === 'full' ? ['Ready', 'c-ok'] : r.st === 'part' ? [r.can.length + ' of ' + r.w.length + ' ready', 'c-gd'] : r.st === 'done' ? ['Done', 'c-in'] : ['Waiting', 'c-no'];
  const slip = (r.w.find(l => l.slip) || {}).slip, rcv = (r.lines.find(l => l.rcv) || {}).rcv || (S.stores[r.store] || {}).rcv || '';
  const sl = reqSlips(r.req);
  return rqCard({ where: 'home', req: r.req, store: r.store, status: tag, cont, x: 'dropReq',
    meta: [fmtShort(r.date), slip ? 'next slip ' + esc(slip) : '<em>No slip</em>', rcv ? esc(rcvLabel(rcv)) : '<em>No receiver</em>', r.lines.length + ' articles', paperList(r.req).length ? '<span class="pbadge">paper ' + paperList(r.req).length + '</span>' : ''], chips: unavail(r.w, PL),
    slips: sl.length ? sl : null, cta: later && isBaseKitchen(r.store) ? (advLines(r).length ? '<button class="btn adv full" data-a="advIssue" data-v="' + esc(r.req) + '">Issue on CUIMS now · ' + advLines(r).length + ' in stock</button>' : '<div class="note" style="text-align:center">Nothing in stock yet for this advance request.</div>') : later ? '<div class="note" style="text-align:center">Fills from ' + fmtLong(r.date) + '. No stock is kept for it before then.</div>' : (r.can && r.can.length ? '<button class="btn main full" data-a="fillReq" data-v="' + esc(r.req) + '">Fill on CUIMS · ' + r.can.length + ' available</button>' : '') });
}
function appBar() {
  const lk = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="' + (ui.locked ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.5-1.8') + '"/></svg>';
  const d = new Date();
  return '<div class="appbar">' +
    '<button class="avbtn" data-a="goSet" aria-label="Settings">' + avatar(false) + '</button>' +
    '<div class="t"><b>' + APP_NAME + '</b><span>' + (S.me.name ? 'Hi ' + esc(S.me.name.split(' ')[0]) + ' · ' : '') + 'Today ' + d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'short' }) + '.</span><button id="syncline" class="sync" data-a="syncTap"><span class="sd"></span><span></span></button></div>' +
    '<button class="cbtn' + (ui.locked ? '' : ' open') + '" data-a="lockTap" aria-label="' + (ui.locked ? 'Unlock editing' : 'Lock editing') + '">' + lk + '</button>' +
    '<button class="cbtn bellb" data-a="alerts" aria-label="Alerts">' + SV(NI.bell, 21, 2.2) + (alertNew() ? '<i class="bdot">' + alertNew() + '</i>' : '') + '</button></div>';
}
function stockAge() { return S.stockAt ? 'Stock from ' + fmtDT(S.stockAt) : 'No stock uploaded yet'; }
function stockCard() {
  const box = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg>';
  if (!S.stockAt) return '<div class="stockcard warn"><button class="scmain" data-a="stockOpen"><span class="sci">' + box + '</span><span class="sct"><b>No stock yet</b><span>Fetch live stock from CUIMS to plan issues</span></span></button><button class="scgo" data-a="openMgr">Get stock</button></div>';
  const mins = Math.round((Date.now() - new Date(S.stockAt)) / 60000), old = mins > 360;
  const check = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const clock = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const when = new Date(S.stockAt), tm = when.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }), sameDay = isoOf(when) === today();
  return '<div class="stockcard ' + (old ? 'warn' : 'fresh') + '"><button class="scmain" data-a="stockOpen"><span class="sci">' + (old ? clock : check) + '</span><span class="sct"><b>' + (old ? 'Stock needs an update' : 'Stock is up to date') + '</b>' +
    '<span class="l1">Updated ' + esc(ago(S.stockAt)) + (mins >= 1 ? ' · ' + (sameDay ? tm : fmtShort(isoOf(when)) + ', ' + tm) : '') + '</span>' +
    '<span class="l2">' + stockCount().toLocaleString('en-IN') + ' items · ' + (S.stockSrc === 'auto' ? 'from CUIMS' : 'from a file') + '</span></span></button><button class="scgo" data-a="openMgr">' + (old ? 'Update' : 'Refresh') + '</button></div>';
}

/* ---------------- Home ---------------- */
function dayRange(d) {
  const E = S.entries.filter(e => entryDate(e) === (d || today())).slice().sort((a, b) => (a.at || '').localeCompare(b.at || ''));
  if (!E.length) return null;
  const reqs = [...new Set(E.flatMap(e => e.items.map(i => i.req)).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
  const sers = E.map(e => e.serial).filter(Boolean);
  return { slip: [E[0].slip, E[E.length - 1].slip], ser: sers.length ? [sers[0], sers[sers.length - 1]] : null, req: [reqs[0], reqs[reqs.length - 1]], n: E.length };
}
function vHome() {
  const PL = plan();
  const t = ui.homeDate || today(), isToday = t === today();
  const R = requests();
  const dayReqs = R.filter(r => r.date === t).map(r => Object.assign(r, reqState(r, PL)));
  const todays = dayReqs.filter(r => r.st !== 'done' && (r.src !== 'old' || !isToday));
  sortBy(todays, getSort('home'), r => ({ req: r.req, store: r.store, date: r.date, ready: r.can.length, size: r.lines.length }));
  const dayWait = dayReqs.flatMap(r => r.lines.filter(l => l.status === 'waiting'));
  const readyNow = dayWait.filter(l => PL[l.id] === 'issue').length;
  const dayEntries = S.entries.filter(e => entryDate(e) === t);
  const pend = S.lines.filter(isPending);
  const pendCan = pend.filter(l => PL[l.id] === 'issue').length;
  const issuedToday = dayEntries.length;
  const rg = dayRange(t);
  const dl = fmtShort(t);
  let h = '<main style="padding-top:6px">';
  h += '<section class="hero"><img class="hlogo" src="icon.png" alt="">' +
    '<div class="hcopy"><div class="hkick">' + (isToday ? 'Today' : dl) + '</div><div class="htitle">Daily<br>issue work</div>' +
    '<div class="hsub">' + (dayReqs.length ? todays.length + ' of ' + dayReqs.length + ' requests still open' : 'No requests on ' + dl) + '</div></div>' +
    '<div class="hstat"><div><b>' + todays.length + '</b><span>open requests</span></div><div><b>' + readyNow + '</b><span>ready to issue</span></div><div><b>' + dayWait.length + '</b><span>articles left</span></div><div><b>' + issuedToday + '</b><span>slips done</span></div></div>' +
    (rg ? '<div class="hrange"><div><span>Slips</span><b>' + esc(rg.slip[0]) + (rg.n > 1 ? '<i>to</i>' + esc(rg.slip[1]) : '') + '</b></div><div><span>Serials</span><b>' + (rg.ser ? esc(rg.ser[0]) + (rg.ser[1] !== rg.ser[0] ? '<i>to</i>' + esc(rg.ser[1]) : '') : '–') + '</b></div><div><span>Requests</span><b>' + esc(rg.req[0] || '–') + (rg.req[1] && rg.req[1] !== rg.req[0] ? '<i>to</i>' + esc(rg.req[1]) : '') + '</b></div></div>' : '<div class="hrange empty">No slips entered on ' + dl + ' yet.</div>') +
    '<div class="hcredit">JV StoreOps · Built by ' + esc(S.me.builder || S.me.name || 'JV') + '</div></section>';
  { const td = today(), from = t < isoAdd(td, -60) ? isoAdd(t, -7) : isoAdd(td, -60), to = t > isoAdd(td, 14) ? isoAdd(t, 7) : isoAdd(td, 14), PD = new Set(R.filter(r => r.lines.some(l => l.status === 'waiting')).map(r => r.date)), mon = iso => new Date(iso + 'T12:00').toLocaleString('en-US', { month: 'long', year: 'numeric' });
    h += '<div class="dsw"><div class="dsh"><b id="dsmon">' + esc(mon(t)) + '</b><span class="dsb"><button data-a="homeDate" data-v="' + td + '"' + (t === td ? ' class="on"' : '') + '>Today</button><button data-a="hdPick">' + ico('cal', 14) + ' Pick</button><input type="date" class="dthid" data-hdate="1" value="' + esc(t) + '" tabindex="-1"></span></div><div class="dstrip2" id="dstrip2">';
    for (let iso = from, n = 0; iso <= to && n < 400; iso = isoAdd(iso, 1), n++) { const dd = new Date(iso + 'T12:00');
      if (dd.getDate() === 1 && iso !== from) h += '<span class="dsm" data-mon="' + esc(mon(iso)) + '">' + esc(dd.toLocaleString('en-US', { month: 'short' }).toUpperCase() + ' ' + dd.getFullYear()) + '</span>';
      h += '<button class="dday' + (iso === t ? ' on' : '') + (iso === td ? ' today' : '') + '" data-a="homeDate" data-v="' + iso + '" data-mon="' + esc(mon(iso)) + '"><i' + (PD.has(iso) ? ' class="dot"' : '') + '></i><span>' + dd.toLocaleString('en-GB', { weekday: 'short' }) + '</span><b>' + dd.getDate() + '</b></button>'; }
    h += '</div></div>';
    later(() => { try { const el = document.getElementById('dstrip2'), on = el && el.querySelector('.dday.on'); if (el && on) { el.style.scrollBehavior = 'auto'; el.scrollLeft += on.getBoundingClientRect().left - el.getBoundingClientRect().left - (el.clientWidth - on.offsetWidth) / 2; el.style.scrollBehavior = ''; } } catch (e) {} }); }
  h += stockCard();
  { const RQ = dayReqs, withP = RQ.filter(r => paperList(r.req).length), photos = RQ.reduce((n, r) => n + paperList(r.req).length, 0);
    if (RQ.length) h += '<button class="papercard" data-a="paperDay" data-v="' + t + '"><span class="pcic">' + '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="12" cy="12.5" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/></svg></span>' +
      '<span class="pct"><b>Paper photos · ' + withP.length + ' of ' + RQ.length + ' requests</b><span>' + photos + ' photo' + (photos === 1 ? '' : 's') + ' · ' + (RQ.length - withP.length ? (RQ.length - withP.length) + ' without a photo' : 'all requests covered') + '</span><span class="pcbar"><i style="width:' + Math.round(withP.length / RQ.length * 100) + '%"></i></span></span>' + ico('right', 18) + '</button>'; }
  if (!isToday) h += '<button class="banner tap" data-a="homeDate" data-v="' + today() + '" style="border:0;background:var(--lavBg);color:var(--lavInk)"><b>Showing ' + fmtLong(t) + '.</b> Tap to go back to today.</button>';
  if (S.updateInfo && S.updateInfo.newer) h += '<button class="banner t-in tap" data-a="goUpdate" style="border:0"><b>Update ' + esc(S.updateInfo.tag) + ' available.</b> Tap to install.</button>';
  if (!S.me.name) h += '<button class="banner t-pt tap" data-a="goProfile" style="border:0"><b>Add your name and emp code</b> so entries and PDFs show who made them.</button>';
  if (!S.lines.length && !S.stockAt) {
    return h + '<div class="card pad col"><h2>Start here</h2><div class="note">Upload the CUIMS stock report and your requests sheet.</div><button class="btn main" data-a="upload">Upload a file</button><button class="btn" data-a="template">Download data template</button></div></main>';
  }
  const qi = (a, label, d) => '<button class="qc" data-a="' + a + '" aria-label="' + label + '"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg></button>';
  const oldest = pend.reduce((m, l) => Math.max(m, days(l.date)), 0);
  if (!ui._iss) h += '<div class="shead"><div><h2>Your work</h2></div></div><div class="plan">' +
    '<button class="pt orange" data-a="tab" data-v="pend"><span class="ptag">' + (oldest > 2 ? 'Urgent' : 'All days') + '</span><b>Pending</b><span class="pbig">' + pend.length + '</span><span>articles waiting</span><span>' + pendCan + ' can be issued now</span>' + (oldest ? '<span>oldest ' + oldest + (oldest === 1 ? ' day' : ' days') + '</span>' : '') + '<span class="pfoot">Open Pending</span></button>' +
    '<button class="pt blue" data-a="doneOpenDay" data-v="' + t + '"><span class="ptag">' + (isToday ? 'Today' : dl) + '</span><b>Done</b><span class="pbig">' + issuedToday + '</span><span>slips entered</span></button>' +
    '<div class="pt pink">' + qi('upload', 'Upload', '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>') + qi('newReq', 'Add request', '<path d="M12 5v14M5 12h14"/>') + qi('batchReq', 'Batch add', '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 3v18"/>') + '</div></div>';
  if (!ui._iss) h += '<div class="grid2"><button class="btn main" data-a="openSite">Issue CUIMS</button><button class="btn lav" data-a="openMgr">' + (autoStockCfg().on ? 'Update live stock' : 'Live stock') + '</button></div>';
  h += zwHomeCard();
  const ex = expiryRows().filter(r => r.left <= expDays());
  if (ex.length) { const e0 = ex.filter(r => r.left < 0).length; h += '<button class="alertcard" data-a="expOpen"><span class="ai">' + ico('alert', 22) + '</span><span style="flex:1;min-width:0"><b>Expiry Tracker</b><span>' + ex.length + ' batches within ' + expDays() + ' days' + (e0 ? ' · ' + e0 + ' expired' : '') + '</span></span>' + ico('right', 18) + '</button>'; }
  h += tasksCard();
  h += '<div class="shead"><div><h2>' + (t === today() ? 'Today\'s requests' : 'Requests of ' + fmtShort(t)) + '</h2><span>' + todays.length + ' open</span></div>' + sortPick('home') + '</div>';
  if (dayWait.length) h += '<button class="stockcard lite" data-a="artsOpenDay" data-v="' + t + '"><span class="sci">' + ico('right', 18).replace('M9 6l6 6-6 6', 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01') + '</span><span class="sct"><b>Pending articles of ' + (t === today() ? 'today' : fmtShort(t)) + '</b><span>' + dayWait.length + ' articles · ' + new Set(dayWait.map(l => l.code)).size + ' items · item-wise list</span></span>' + ico('right', 18) + '</button>';
  if (todays.length) {
    const fresh = todays.filter(r => !r.iss.length), cont = todays.filter(r => r.iss.length);
    if (fresh.length) { h += '<div class="sgroup"><span class="sdot new"></span><b>New on CUIMS</b><span>' + fresh.length + ' never entered yet</span></div>'; fresh.forEach(r => { h += reqCard(r); }); }
    if (cont.length) { h += '<div class="sgroup"><span class="sdot cont"></span><b>Continue</b><span>' + cont.length + ' entered once, articles left</span></div>'; cont.forEach(r => { h += reqCard(r, true); }); }
  } else h += '<div class="card pad note">No open requests for today. Upload today\'s requests, add one, or check Pending.</div>';
  h += '<button class="card pad tap row" data-a="tab" data-v="pend"><span><b class="ttl" style="font-size:16.5px">Older pending</b>' + meta([pend.length + ' articles waiting', pendCan + ' in stock now']) + '</span>' + ico('right', 18) + '</button>';
  const te = dayEntries.slice().reverse().slice(0, 5);
  if (te.length) {
    h += '<div class="shead"><div><h2>Done ' + (isToday ? 'today' : 'on ' + dl) + '</h2><span>Latest ' + te.length + '</span></div><button class="btn sm ghost" data-a="doneOpen">Done list</button></div><div class="card" style="overflow:hidden">';
    te.forEach(e => { const rq = [...new Set(e.items.map(i => i.req).filter(Boolean))].join(', ');
      h += '<div class="line' + (rq.split(', ').includes(ui.lastReq) ? ' selrow' : '') + '"><div class="row"><span class="reqno" data-req="' + esc(rq.split(', ')[0]) + '">' + esc(rq || '–') + '</span>' + serFmt(e.serial) + '</div>' + meta([esc(e.store), 'Slip ' + esc(e.slip), e.items.length + ' items', esc(entryTime(e))]) + '</div>'; });
    h += '</div>';
  }
  h += '<button class="btn" data-a="bulkEdit">Edit all requests</button>';
  return h + '</main>';
}

/* ---------------- Request detail ---------------- */
const PAPER_MEM = {};
function paperList(req) { return ((S.paper || {})[req] || []); }
function paperDeadline(date) { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + 1); return isoOf(d); }
function paperOpen(date) { return today() <= paperDeadline(date); }
function paperSrc(id) { if (PAPER_MEM[id]) return PAPER_MEM[id]; if (N && N.paperGet) { const b = N.paperGet(id); if (b) return (PAPER_MEM[id] = 'data:image/jpeg;base64,' + b); } return (S.paperImg || {})[id] || ''; }
function allPaper() { const out = []; Object.entries(S.paper || {}).forEach(([req, P]) => P.forEach(p => out.push({ req, p }))); return out; }
let photoBusy = false;
async function syncPhotos(quiet) {
  if (!S.sync.url || S.testMode || photoBusy || !navigator.onLine) return;
  const todo = allPaper().filter(x => !x.p.cloud); if (!todo.length) return;
  photoBusy = true; let n = 0;
  try {
    for (const { req, p } of todo.slice(0, 8)) {
      const src = paperSrc(p.id); if (!src) continue;
      const r = (requests().find(x => x.req === req) || {});
      const res = await apiPost({ action: 'photo', id: p.id, req, store: r.store || '', date: r.date || '', at: p.at, by: p.by || '', b64: src.split(',')[1] });
      if (res.fileId) { p.cloud = res.fileId; n++; writeLocal(); }
    }
    if (!quiet && n) toast(n + ' paper photo' + (n > 1 ? 's' : '') + ' backed up.');
  } catch (e) { if (!quiet) toast('Photo backup failed: ' + e.message + '. It will retry by itself.'); }
  photoBusy = false;
  if (todo.length > 8 && n) setTimeout(() => syncPhotos(true), 1500);
}
async function loadCloudPhoto(p) {
  if (!p.cloud || !S.sync.url) return '';
  try { const j = await apiGet('action=photo&fileId=' + encodeURIComponent(p.cloud)); if (j.b64) { if (N && N.paperSave) N.paperSave(p.id, j.b64); PAPER_MEM[p.id] = 'data:image/jpeg;base64,' + j.b64; return PAPER_MEM[p.id]; } } catch (e) {}
  return '';
}
function paperCard(r) {
  const P = paperList(r.req), can = paperOpen(r.date), dl = paperDeadline(r.date);
  let h = '<div class="card pad col" style="gap:12px"><div class="row"><span><b class="ttl" style="font-size:17px">Paper request</b><div class="meta"><span>' + (P.length ? P.length + ' photo' + (P.length > 1 ? 's' : '') : 'No photo yet') + '</span><i></i><span>' + (can ? 'can add until ' + fmtShort(dl) : 'closed on ' + fmtShort(dl)) + '</span></div></span>' + (can ? '<button class="btn sm main" data-a="paperAdd" data-v="' + esc(r.req) + '">+ Photo</button>' : pill('Locked', 'c-gy')) + '</div>';
  if (P.length) h += '<div class="pgrid">' + P.map((p, i) => { const src = paperSrc(p.id); return '<button class="pthumb" data-a="paperView" data-v="' + esc(r.req) + '|' + i + '">' + (src ? '<img src="' + src + '" alt="Paper photo ' + (i + 1) + '" loading="lazy">' : '<i class="pcloud">' + (p.cloud ? 'In cloud · tap to load' : 'Not on this phone') + '</i>') + '<span>' + esc(fmtDT(p.at)) + (p.cloud ? ' · backed up' : '') + '</span></button>'; }).join('') + '</div>';
  else h += '<div class="note">' + (can ? 'Optional. Take a photo of the paper request so it stays with this Request No.' : 'Photos can only be added on the request date or the next day.') + '</div>';
  return h + '</div>';
}
function openPaperViewer(req, i) {
  const P = paperList(req); if (!P[i]) return;
  let el = document.getElementById('pview'); if (!el) { el = document.createElement('div'); el.id = 'pview'; document.body.appendChild(el); }
  const r = requests().find(x => x.req === req) || {}, can = r.date && paperOpen(r.date);
  el.innerHTML = '<div class="pvbg"></div><div class="pvbox"><div class="pvbar"><span><b>' + esc(req) + ' · ' + esc(r.store || '') + '</b><span>Photo ' + (i + 1) + ' of ' + P.length + ' · ' + esc(fmtDT(P[i].at)) + (P[i].by ? ' · ' + esc(P[i].by) : '') + '</span></span><button class="xbtn" data-pv="close" aria-label="Close">' + ico('x', 18) + '</button></div>' +
    '<div class="pvimg"><img src="' + paperSrc(P[i].id) + '" alt="Paper request"></div>' +
    '<div class="pvnav"><button class="btn sm" data-pv="prev"' + (i ? '' : ' disabled') + '>Previous</button>' + (can ? '<button class="btn sm danger-t" data-pv="del">Delete</button>' : '') + '<button class="btn sm" data-pv="next"' + (i < P.length - 1 ? '' : ' disabled') + '>Next</button></div></div>';
  el.querySelectorAll('[data-pv]').forEach(b => b.onclick = async e => { e.stopPropagation(); const k = b.dataset.pv;
    if (k === 'close') el.innerHTML = ''; else if (k === 'prev') openPaperViewer(req, i - 1); else if (k === 'next') openPaperViewer(req, i + 1);
    else if (k === 'del') { if (!(await uiConfirm('Delete this paper photo?', 'Delete', true))) return; const p = P[i]; S.paper[req] = P.filter((x, j) => j !== i); if (N && N.paperDel) N.paperDel(p.id); if (p.cloud && S.sync.url) apiPost({ action: 'photoDel', fileId: p.cloud }).catch(() => {}); delete PAPER_MEM[p.id]; if (S.paperImg) delete S.paperImg[p.id]; save(); el.innerHTML = ''; render(); } });
  let z = 1;
  { let sx = 0; const box = el.querySelector('.pvimg'); box.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true }); box.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 70 && z === 1) { if (dx < 0 && i < P.length - 1) openPaperViewer(req, i + 1); else if (dx > 0 && i > 0) openPaperViewer(req, i - 1); } }, { passive: true }); }
  const img = el.querySelector('.pvimg img'); img.onclick = () => { z = z === 1 ? 2.2 : 1; img.style.transform = 'scale(' + z + ')'; };
}
function reqNeighbours() {
  const L = (ui.reqList || []).filter(q => requests().some(r => r.req === q)), i = L.indexOf(ui.req);
  if (i < 0) return null;
  const info = q => { const r = requests().find(x => x.req === q); return r ? { req: q, store: r.store } : null; };
  return { i, n: L.length, prev: i > 0 ? info(L[i - 1]) : null, next: i < L.length - 1 ? info(L[i + 1]) : null };
}
function goReq(dir) {
  const nb = reqNeighbours(); if (!nb) return;
  const t = dir > 0 ? nb.next : nb.prev; if (!t) { const a = document.getElementById('app'); if (a && a.animate) a.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + (dir > 0 ? -18 : 18) + 'px)' }, { transform: 'translateX(0)' }], { duration: 260 }); return; }
  ui.req = t.req; ui.lastReq = t.req; render(); window.scrollTo(0, 0);
  const m = document.querySelector('#app main'); if (m && m.animate) m.animate([{ opacity: 0.2, transform: 'translateX(' + (dir > 0 ? 60 : -60) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function reqNavBar() {
  const nb = reqNeighbours(); if (!nb) return '';
  const side = (o, d) => o ? '<button class="rnav ' + (d < 0 ? 'l' : 'r') + '" data-a="reqGo" data-v="' + d + '">' + (d < 0 ? ico('up', 16).replace('M6 15l6-6 6 6', 'M15 6l-6 6 6 6') : '') + '<span><b>' + esc(o.req) + '</b><small>' + esc(o.store) + '</small></span>' + (d > 0 ? ico('right', 16) : '') + '</button>' : '<span class="rnav none"></span>';
  return '<div class="rnavbar">' + side(nb.prev, -1) + '<span class="rpos">' + (nb.i + 1) + ' / ' + nb.n + '<small>swipe</small></span>' + side(nb.next, 1) + '</div>';
}
(function swipe() {
  let x0 = 0, y0 = 0, t0 = 0, on = false;
  document.addEventListener('touchstart', e => { if (ui.view !== 'req' || ui.sheet || ui.picker || e.touches.length !== 1 || e.target.closest('input,textarea,.tblwrap,.pgrid')) { on = false; return; } on = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now(); }, { passive: true });
  document.addEventListener('touchmove', e => { if (!on) return; const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0; const m = document.querySelector('#app main'); if (m && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) m.style.transform = 'translateX(' + Math.max(-90, Math.min(90, dx * 0.5)) + 'px)'; }, { passive: true });
  document.addEventListener('touchend', e => { if (!on) return; on = false; const m = document.querySelector('#app main'); if (m) m.style.transform = '';
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 60 && Date.now() - t0 < 800) goReq(dx < 0 ? 1 : -1); }, { passive: true });
})();
function vReq() {
  const PL = plan();
  const r = requests().find(x => x.req === ui.req);
  if (!r) { ui.view = null; return vHome(); }
  const st = reqState(r, PL);
  const rcv = (r.lines.find(l => l.rcv) || {}).rcv || (S.stores[r.store] || {}).rcv || '';
  let h = reqNavBar() + '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:8px">' + esc(r.store) + '</h1><div class="sub">Request ' + esc(r.req) + ' · ' + fmtLong(r.date) + ' · Receiver ' + (rcv ? esc(rcvLabel(rcv)) : 'not set') + '</div></div></header><main>';
  h += consBanner(r.lines.find(l => l.cons && l.cons.length));
  h += meta([st.can.length + ' ready', (st.w.length - st.can.length) + ' waiting', st.iss.length + ' issued', (st.w.find(l => l.slip) || {}).slip ? 'next slip ' + esc(st.w.find(l => l.slip).slip) : '<em>no slip set</em>']);
  if (r.lines.some(l => l.status === 'waiting')) h += '<button class="btn full" data-a="lkOpen" data-v="' + r.date + '">Already issued on CUIMS? Link serials</button>';
  if (isBaseKitchen(r.store) && r.date > today()) { const A = advLines(r); h += '<div class="advbox"><b>' + esc(r.store) + ' · advance request for ' + fmtLong(r.date) + '</b><span>Only you can issue this early, by tapping below. It uses any stock in hand (' + A.length + ' of ' + r.lines.filter(l => l.status === 'waiting').length + ' articles available). It is never picked by queue or auto submit.</span><button class="btn adv full" data-a="advIssue" data-v="' + esc(r.req) + '"' + (A.length ? '' : ' disabled') + '>Issue on CUIMS now</button></div>'; }
  h += '<div class="grid2"><button class="btn ret" data-a="verReq" data-v="' + esc(r.req) + '">Verify on CUIMS</button>' + ((S.verified || {})[r.req] ? '<button class="btn" data-a="vrOpen" data-v="' + esc(S.verified[r.req].rep) + '">' + (S.verified[r.req].issues ? S.verified[r.req].issues + ' to check' : 'Verified ' + ICK + '') + '</button>' : '<span></span>') + '</div>';
  h += paperCard(r);
  h += '<div class="card">';
  const ordr = { issue: 0, short: 1, hold: 2, missing: 3 };
  const lines = r.lines.slice().sort((a, b) => (a.status === 'issued') - (b.status === 'issued') || (ordr[PL[a.id]] || 0) - (ordr[PL[b.id]] || 0));
  lines.forEach(l => {
    const k = l.status === 'issued' ? 'issued' : PL[l.id];
    const st = S.stock[l.code], u = itemUom(l.code);
    const status = k === 'issued' ? pill('Issued', 'c-in') : k === 'later' ? pill('Scheduled', 'c-in') : k === 'issue' ? pill('Ready', 'c-ok') : k === 'short' ? pill('Short', 'c-no') : k === 'missing' ? pill('Not in stock', 'c-no') : pill('On hold', 'c-gd');
    const info = k === 'issued' ? l.issued.map(x => 'Slip ' + esc(x.slip) + (x.serial ? ' · Serial ' + esc(x.serial) : '')) : [esc(l.code), st ? 'stock ' + num(st.qty) + ' ' + esc(u) : '', k === 'short' && st ? '<em>' + (st.qty >= l.qty ? 'kept for higher priority' : 'short by ' + num(l.qty - st.qty)) + '</em>' : '', remarkFor(l.date) && k === 'issue' ? 'remark added' : ''];
    h += '<div class="line"><div class="row"><b>' + esc(itemName(l.code)) + '</b><span class="qty">' + num(l.qty) + ' ' + esc(u) + '</span></div><div class="row" style="align-items:center">' + meta(info) + status + '</div>' +
      (l.status === 'waiting' && k !== 'missing' ? '<label class="chk" style="min-height:34px;font-size:14px;color:var(--mute)"><input type="checkbox" data-a="hold" data-v="' + l.id + '"' + (S.hold[l.id] ? ' checked' : '') + '> Hold this article</label>' : '') + '</div>';
  });
  h += '</div>';
  h += '<button class="btn main full" data-a="fillReq" data-v="' + esc(r.req) + '"' + (st.can.length ? '' : ' disabled') + '>Fill on CUIMS · ' + st.can.length + ' articles</button>';
  h += '<div class="note" style="text-align:center">Articles not issued stay pending with this request\'s date.</div>';
  h += '<button class="btn full" data-a="corrOpen" data-v="' + esc(r.req) + '">Correct quantities after issue</button>';
  h += '<button class="btn ghost full" data-a="markDone" data-v="' + esc(r.req) + '"' + (st.w.length ? '' : ' disabled') + '>Already submitted on CUIMS? Mark as issued</button>';
  h += '<div class="grid2"><button class="btn ghost sm" data-a="editReq" data-v="' + esc(r.req) + '">Edit request</button><button class="btn ghost sm" data-a="dropReq" data-v="' + esc(r.req) + '">Remove waiting articles</button></div>';
  return h + '</main>';
}

/* ---------------- Pending ---------------- */
function fltGet(k) {
  ui.flt = ui.flt || {};
  if (!ui.flt[k]) ui.flt[k] = k === 'done' || k === 'reg' ? { rd: '', id: today() } : { rd: '', id: '' };
  return ui.flt[k];
}
function fltBar(k, must) {
  const f = fltGet(k);
  const cell = (key, label) => '<label class="f fdate"><span>' + label + '</span><span class="fin"><input type="date" data-flt="' + k + '|' + key + '" value="' + esc(f[key] || '') + '">' + (f[key] ? '<button class="fx" data-a="fltClear" data-v="' + k + '|' + key + '" aria-label="Clear ' + label + '">' + ico('x', 14) + '</button>' : '') + '</span></label>';
  return '<div class="fbar">' + cell('rd', 'Request date') + cell('id', 'Issue date') + '</div>' + (!f.rd && !f.id ? '<div class="note">' + (must ? 'Pick at least one date.' : 'Showing all dates.') + '</div>' : '');
}
function regGroups() {
  const f = fltGet('reg'), ents = regEntries();
  const ids = new Set(ents.flatMap(e => e.items.map(i => i.req)).filter(Boolean));
  if (f.rd && !f.id) requests().filter(r => r.date === f.rd).forEach(r => ids.add(r.req));
  const MR = S.manReqs || {};
  Object.values(MR).forEach(m => { if ((!f.rd || m.date === f.rd) && (!f.id || S.entries.some(e => entryHasReq(e, m.req) && entryDate(e) === f.id))) ids.add(m.req); });
  const R = requests().filter(r => ids.has(r.req) && !MR[r.req]);
  const GM = Object.values(MR).filter(m => ids.has(m.req)).map(m => { const sl = reqSlips(m.req); const done = sl.reduce((n, e) => n + entryCount(e, m.req), 0);
    return { req: m.req, store: m.store, date: m.date, man: m, left: [], issued: done, closed: 0, total: m.total || done, slips: sl.filter(e => !f.id || entryDate(e) === f.id), manStatus: m.status }; });
  const G = R.map(r => { const L = r.lines; return { req: r.req, store: r.store, date: r.date, left: L.filter(l => l.status === 'waiting'), issued: L.filter(l => l.status === 'issued').length, closed: L.filter(l => l.status === 'dropped').length, total: L.filter(l => l.status !== 'dropped').length, slips: S.entries.filter(e => e.items.some(i => i.req === r.req) && (!f.id || entryDate(e) === f.id)).sort((a, b) => (a.at || '').localeCompare(b.at || '')) }; });
  return sortBy(G.concat(GM), getSort('reg'), g => ({ req: g.req, store: g.store, date: g.date, ready: g.left.length, size: g.total }));
}
function regEntries() { const f = fltGet('reg'); return S.entries.filter(e => (!f.id || entryDate(e) === f.id) && (!f.rd || e.items.some(i => reqDateOfRaw(i.req) === f.rd))); }
function issuedOn(req, d) { return S.entries.some(e => entryDate(e) === d && e.items.some(i => i.req === req)); }
function reqMatch(r, f) { return (!f.rd || r.date === f.rd) && (!f.id || issuedOn(r.req, f.id)); }
function vPend() {
  const PL = plan(), f = fltGet('pend');
  const R = requests().map(r => Object.assign(r, { pl: r.lines.filter(isPending) })).filter(r => r.pl.length && reqMatch(r, f));
  const all = R.flatMap(r => r.pl), can = all.filter(l => PL[l.id] === 'issue');
  const oldest = all.reduce((m, l) => Math.max(m, days(l.date)), 0);
  let h = '<header class="top"><div><h1>Pending</h1><div class="sub">Each request on its own card. Tap one to see every article and why it waits.</div></div></header><main>';
  h += '<div class="grid3"><div class="tile t-pt"><b>' + all.length + '</b><span>Articles pending</span></div><div class="tile t-ok"><b>' + can.length + '</b><span>Ready now</span></div><div class="tile t-no"><b>' + oldest + ' d</b><span>Oldest</span></div></div>';
  h += stockCard();
  h += fltBar('pend', false) + '<div class="row" style="justify-content:flex-end;margin:-4px 0"><button class="lnk" data-a="rcvOpen">Find by receiver</button></div>';
  const fut = S.lines.filter(l => l.status === 'waiting' && l.date > today());
  if (fut.length) { const fd = [...new Set(fut.map(l => l.date))].sort(); h += '<button class="banner tap" data-a="homeDate" data-v="' + fd[0] + '" style="border:0;background:var(--infoBg);color:var(--infoInk)"><b>' + fut.length + ' articles scheduled</b> for ' + fd.map(fmtShort).join(', ') + '. They are not pending yet and keep no stock until their day. Tap to view.</button>'; }
  h += '<button class="btn main full" data-a="artsOpen">Manage pending articles</button>';
  h += '<div class="grid2"><button class="btn sm" data-a="expPendPdf"' + (all.length ? '' : ' disabled') + '>Pending PDF</button><button class="btn sm" data-a="bulkEdit">Edit all requests</button></div>';
  if (!R.length) return h + '<div class="card pad note">Nothing pending' + (f.rd || f.id ? ' for these dates' : '') + '.</div></main>';
  sortBy(R, getSort('pend'), r => ({ req: r.req, store: r.store, date: r.date, ready: r.pl.filter(l => PL[l.id] === 'issue').length, size: r.pl.length }));
  h += '<div class="shead"><div><h2>' + R.length + ' requests</h2><span>' + all.length + ' articles</span></div>' + sortPick('pend') + '</div>';
  const fresh = R.filter(r => !r.lines.some(l => l.status === 'issued')), cont = R.filter(r => r.lines.some(l => l.status === 'issued'));
  [['new', 'Never entered on CUIMS', fresh], ['cont', 'Entered before, articles left', cont]].forEach(([cls, title, list]) => {
    if (!list.length) return;
    h += '<div class="sgroup"><span class="sdot ' + cls + '"></span><b>' + title + '</b><span>' + list.length + '</span></div>';
    list.forEach(r => {
      const ready = r.pl.filter(l => PL[l.id] === 'issue'), d0 = days(r.date), sl = reqSlips(r.req);
      h += rqCard({ where: 'pend', req: r.req, store: r.store, cont: cls === 'cont', x: 'dropReq', status: ready.length === r.pl.length ? ['All ready', 'c-ok'] : ready.length ? [ready.length + ' of ' + r.pl.length + ' ready', 'c-gd'] : ['Waiting', 'c-no'],
        meta: [fmtShort(r.date), d0 ? d0 + (d0 === 1 ? ' day' : ' days') + ' old' : 'today', r.pl.length + ' pending'], chips: unavail(r.pl, PL), slips: sl.length ? sl : null,
        cta: ready.length ? '<button class="btn main full" data-a="fillReqPend" data-v="' + esc(r.req) + '">Fill on CUIMS · ' + ready.length + ' available</button>' : '' });
    });
  });
  return h + '</main>';
}

/* ---------------- Start fill sheet ---------------- */
const isBaseKitchen = st => /BASE\s*-?\s*KITCHEN|\bEVENTS?\b/i.test(String(st || ''));
function advLines(r) { if (!isBaseKitchen(r.store) || !(r.date > today())) return []; return r.lines.filter(l => l.status === 'waiting' && !S.hold[l.id] && S.stock[l.code] && S.stock[l.code].qty >= l.qty); }
function openStart(store, lineIds, title, adv) {
  const ls = S.lines.filter(l => lineIds.includes(l.id));
  const rcv = (ls.find(l => l.rcv) || {}).rcv || (S.stores[store] || {}).rcv || '';
  ui.sheet = { kind: 'start', store, lineIds, title, slip: plannedSlip(lineIds) || nextSlip(), rcv, off: {}, qty: {}, req: (ls[0] || {}).req, adv: !!adv, advRemark: '' };
  renderSheet();
}
function shStart() {
  const s = ui.sheet;
  const ls = S.lines.filter(l => s.lineIds.includes(l.id));
  const sp = slipProblem(s.slip), rp = validRcv(s.rcv) ? '' : 'Receiver must be 6 digits (GA) or up to 5 digits (E code).';
  const areaOk = !S.areas.length || S.areas.some(a => a.toUpperCase() === s.store.toUpperCase());
  const old = S.lastLoginAt && (Date.now() - new Date(S.lastLoginAt)) > 2 * 3600e3;
  let h = '<div class="row"><h2>' + esc(s.title) + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>' + (s.adv ? '' : consBanner(ls.find(l => l.cons && l.cons.length)));
  if (s.adv) h += '<div class="advbox"><b>Advance issue · ' + esc(s.store) + '</b><span>Requested for ' + fmtLong((ls[0] || {}).date || today()) + '. Uses any stock in hand. Queue and Auto submit stay off: you tap SUBMIT yourself.</span><label class="f" style="margin-top:8px">Remarks (optional)<input type="text" data-adv="1" value="' + esc(s.advRemark || '') + '" placeholder="Leave blank for no remark"></label></div>';
  h += '<label class="f">Slip No for this entry<input type="text" data-in="slip" value="' + esc(s.slip) + '" class="mono' + (sp ? ' bad' : '') + '" autocomplete="off" autocapitalize="characters" placeholder="e.g. JV/915"></label>' + (sp ? '<div class="err">' + esc(sp) + '</div>' : '<div class="okt">Slip No is free to use.</div>');
  h += '<label class="f">Receiver (GA 6 digits or E code, this entry only)<input type="text" inputmode="numeric" maxlength="6" data-in="rcv" value="' + esc(s.rcv) + '" class="mono' + (rp ? ' bad' : '') + '"></label>' + (rp ? '<div class="err">' + rp + '</div>' : '<div class="note">CUIMS will pick ' + esc(rcvLabel(s.rcv)) + ' … (GA) from the list.</div>');
  if (!areaOk) h += '<div class="err">"' + esc(s.store) + '" is not in the CUIMS Project Area list. Fix the store name in Settings or the request.</div>';
  if (old) h += '<div class="banner t-pt">Your CUIMS login is over 2 hours old. It may log out soon; the app will pause and restart the entry if it does.</div>';
  h += '<div class="row"><span class="sect">Articles for this entry</span><span class="note">' + s.lineIds.filter(id => !s.off[id]).length + ' selected</span></div>';
  h += '<div class="card">' + ls.map(l => '<div class="line"><div class="row" style="align-items:center"><label class="chk" style="min-height:0;gap:10px;flex:1"><input type="checkbox" data-a="stOn" data-v="' + l.id + '"' + (s.off[l.id] ? '' : ' checked') + '><span><b>' + esc(itemName(l.code)) + '</b><div class="note mono">' + esc(l.code) + ' · Req ' + esc(l.req) + '</div></span></label>' +
    '<input type="number" inputmode="decimal" data-stq="' + l.id + '" value="' + esc(s.qty[l.id] != null ? s.qty[l.id] : l.qty) + '" style="width:96px;text-align:right"><span class="note" style="width:38px">' + esc(itemUom(l.code)) + '</span></div>' +
    meta([S.stock[l.code] ? num(S.stock[l.code].qty) + ' in stock' : '', !s.adv && !l.irem && lineRemark(l) ? 'Remark: ' + lineRemark(l) : '']) + (s.adv ? '' : remBox('data-strm', l.id, l.irem, (s.remOpen || {})[l.id], lineRemark(Object.assign({}, l, { irem: '' })) || 'Remark for this article') + remLink('stRem', l.id, l.irem, (s.remOpen || {})[l.id])) + '</div>').join('') + '</div>';
  h += '<div class="card pad col"><b>Add an article to this entry</b>' + ipick('sheet') + '<input type="number" inputmode="decimal" data-stadd="qty" value="' + esc(s.addQty || '') + '" placeholder="Qty"><button class="btn" data-a="stAdd">+ Add article</button></div>';
  if (!s.adv) h += '<label class="chk"><input type="checkbox" data-a="queueToggle"' + (S.queue ? ' checked' : '') + '> Queue mode: after I submit, fill the next request automatically</label>';
  if (S.queue && !s.adv) h += queueBox();
  h += '<button class="btn main full" data-a="startFill"' + (sp || rp ? ' disabled' : '') + '>Start filling on CUIMS</button>';
  h += '<div class="note" style="text-align:center">' + (S.autoSubmit ? 'Auto submit is on: SUBMIT is tapped after a 100% recheck, with a 4-second Stop window.' : 'The app never taps SUBMIT. You check and submit yourself.') + '</div>';
  return h;
}
function startJob(store, slip, rcv, lineIds, adv) {
  rcv = normRcv(rcv) || rcv;
  const ls = S.lines.filter(l => lineIds.includes(l.id) && l.status === 'waiting');
  const nq = S.queue && !adv ? nextQueueJob(lineIds) : null;
  const job = { id: 'J' + Date.now(), fun: !!S.funMode, adv: !!adv, test: !!S.testMode, slip, rcv, store, queue: !!S.queue && !adv, next: nq ? nq.req + ' · ' + nq.store : '', autoSubmit: !!S.autoSubmit && !S.testMode && !adv, phase: 'dup', paused: false, log: [], tries: {},
    items: ls.map(l => ({ lineId: l.id, req: l.req, reqDate: l.date, code: l.code, name: itemName(l.code), uom: itemUom(l.code), qty: l.qty, remark: (adv ? adv.remark : lineRemark(l)).slice(0, RM_MAX), skip: false })) };
  if (!N) { toast('Open this inside the JV StoreOps app to fill CUIMS.'); return; }
  N.startJob(jobJson(job));
}
function queueList(skipIds) {
  const PL = plan(), t = today(), skip = new Set(skipIds || []);
  const R = requests().map(r => Object.assign(r, reqState(r, PL))).map(r => {
    const can = r.lines.filter(l => l.status === 'waiting' && PL[l.id] === 'issue' && !skip.has(l.id) && (r.date === t && l.src !== 'old' ? true : S.queuePend && isPending(l)));
    return Object.assign(r, { qcan: can });
  }).filter(r => r.qcan.length);
  sortBy(R, S.queueSort || 'reqdate', r => ({ req: r.req, store: r.store, date: r.date, ready: r.qcan.length, size: r.lines.length }));
  return R.filter(r => validRcv((r.lines.find(l => l.rcv) || {}).rcv || (S.stores[r.store] || {}).rcv || ''));
}
function nextQueueJob(skipIds) {
  const r = queueList(skipIds)[0]; if (!r) return null;
  const rcv = (r.lines.find(l => l.rcv) || {}).rcv || (S.stores[r.store] || {}).rcv || '';
  return { store: r.store, rcv, ids: r.qcan.map(l => l.id), req: r.req };
}
function queueBox() {
  const L = queueList(ui.sheet && ui.sheet.kind === 'start' ? ui.sheet.lineIds : []);
  return '<div class="card pad col" style="gap:10px"><div class="row"><b>Queue order</b>' + pickBtn('queueSort', { title: 'Queue order', opts: SORT_OPTS, val: S.queueSort || 'reqdate', set: v => { S.queueSort = v; save(true); render(); renderSheet(); } }) + '</div>' +
    '<label class="chk" style="min-height:36px"><input type="checkbox" data-a="queuePend"' + (S.queuePend ? ' checked' : '') + '> Also take pending requests (after today\'s)</label>' +
    (L.length ? '<div class="qnext"><span>Next up</span>' + L.slice(0, 6).map((r, i) => '<div class="qrow"><b>' + (i + 1) + '</b><span class="reqno">' + esc(r.req) + '</span><span class="qst">' + esc(r.store) + '</span><span class="note">' + r.qcan.length + '</span></div>').join('') + (L.length > 6 ? '<div class="note">+ ' + (L.length - 6) + ' more</div>' : '') + '</div>' : '<div class="note">Nothing else ready to queue.</div>') + '</div>';
}

/* ---------------- Upload sheet ---------------- */
function reparseUpload() { const u = ui.upload; if (!u || !u.wb) { renderSheet(); return; } u.result = u.kind === 'stock' ? parseStock(u.wb) : parseRequests(u.wb, u.kind); renderSheet(); }
function importReport(r, kind) {
  const sk = r.skipped || [], nt = r.notes || [];
  if (!sk.length && !nt.length) return '<div class="okbox">' + ico('right', 16).replace('M9 6l6 6-6 6', 'M5 12.5l4.5 4.5L19 7.5') + '<span>Nothing will be skipped. Every row is clean.</span></div>';
  const group = list => { const g = {}; list.forEach(x => (g[x.why] = g[x.why] || []).push(x)); return Object.entries(g).sort((a, b) => b[1].length - a[1].length); };
  const where = a => '<div class="inapp">' + '<b>In app: ' + esc(a.store) + '</b><span>' + [fmtShort(a.date), 'qty ' + num(a.qty), a.status === 'issued' ? 'issued' + (a.slip ? ' in ' + a.slip : '') + (a.serial ? ' #' + a.serial : '') : a.status === 'dropped' ? 'removed' : 'waiting', a.made === 'file' ? 'from an earlier file' : ''].filter(Boolean).map(esc).join(' · ') + '</span><span class="inbtns"><button class="btn sm ghost" data-a="impOpenReq" data-v="' + esc(a.req) + '">Open</button><button class="btn sm ghost" data-a="impRenum" data-v="' + esc(a.req) + '">Renumber app\'s request</button>' + (a.status !== 'issued' ? '<button class="btn sm ghost danger-t" data-a="impDrop" data-v="' + esc(a.req) + '">Remove app\'s request</button>' : '') + '</span></div>';
  const table = (list, stock) => '<div class="tblwrap"><table><tr><th>Row</th>' + (stock ? '' : '<th>Request</th><th>Store</th>') + '<th>Item</th><th>Qty</th></tr>' + list.map(x => '<tr><td>' + x.row + '</td>' + (stock ? '' : '<td><b>' + esc(x.req || '–') + '</b></td><td>' + esc(x.store || '–') + '</td>') + '<td class="mono">' + esc(x.code || '–') + (S.stock[x.code] ? '<div class="note">' + esc(S.stock[x.code].name) + '</div>' : '') + '</td><td>' + esc(x.qty || '–') + '</td></tr>' + (x.inApp ? '<tr class="inrow"><td></td><td colspan="4">' + where(x.inApp) + '</td></tr>' : '')).join('') + '</table></div>';
  let h = '';
  if (sk.length) {
    h += '<div class="card" style="overflow:hidden"><div class="pad row"><b class="ttl" style="font-size:17px">Will be skipped</b>' + pill(sk.length + ' row' + (sk.length > 1 ? 's' : ''), 'c-no') + '</div>';
    group(sk).forEach(([why, list], k) => { h += '<details class="ireason"' + (k === 0 ? ' open' : '') + '><summary><span class="dot no"></span><span style="flex:1">' + esc(why) + '</span><b>' + list.length + '</b>' + ico('down', 16) + '</summary>' + table(list, kind === 'stock') + '</details>'; });
    h += '</div>';
  }
  if (nt.length) {
    h += '<div class="card" style="overflow:hidden"><div class="pad row"><b class="ttl" style="font-size:17px">Imported with a note</b>' + pill(nt.length, 'c-gd') + '</div>';
    group(nt).forEach(([why, list]) => { h += '<details class="ireason"><summary><span class="dot gd"></span><span style="flex:1">' + esc(why) + '</span><b>' + list.length + '</b>' + ico('down', 16) + '</summary>' + table(list, false) + '</details>'; });
    h += '</div>';
  }
  return h;
}
function shUpload() {
  const u = ui.upload;
  let h = '<div class="row"><h2>Upload</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  if (!u || !u.result) {
    h += '<button class="card pad tap col" style="gap:4px" data-a="upPick" data-v="new"><b>Fresh requests</b><span class="note">"New Requests" tab of the template. One row per article.</span></button>';
    h += '<button class="card pad tap col" style="gap:4px" data-a="upPick" data-v="old"><b>My earlier pending</b><span class="note">"Old Pending" tab. Load once, before you start using the app.</span></button>';
    h += '<button class="card pad tap col" style="gap:4px" data-a="upPick" data-v="stock"><b>CUIMS stock report</b><span class="note">Item Stock Statement exactly as downloaded. Replaces stock fully.</span></button>';
    h += '<button class="btn ghost" data-a="template">Download data template</button>';
    if (u && u.error) h += '<div class="err">' + esc(u.error) + '</div>';
    return h;
  }
  const r = u.result;
  if (u.kind === 'stock') {
    if (r.noCode) { u.linkBy = 'name'; u.stockMode = 'update'; u.addNew = false; }
    if (!u.diff) { u.diff = stockDiff(r.stock, u.linkBy || 'both'); if (!u.stockMode) u.stockMode = stockCount() ? 'update' : 'fresh'; }
    h += '<div class="card pad col"><b>' + r.count.toLocaleString('en-IN') + ' items in this report</b><div class="note">Current stock: ' + stockCount().toLocaleString('en-IN') + ' items, updated ' + (S.stockAt ? esc(ago(S.stockAt)) : 'never') + '.</div></div>';
    if (r.noCode) h += '<div class="banner" style="border:0;background:#FFE4EA;color:#8E1B3A"><b>This report has no Item Codes.</b> The Item Code column is empty in every row, so the app can only update closing qty of items whose name is exactly the same. Fresh replace and adding new items are turned off for this file. Tip: on CUIMS export with the floppy icon → Excel inside the report.</div>';
    if (stockCount()) h += stockDiffHtml(u);
    else if (r.noCode) h += '<div class="err">You have no stock in the app yet, so a report without Item Codes cannot be used. Please export again with Item Codes.</div>';
  } else {
    const stores = [...new Set(r.rows.map(x => x.store))];
    const reqs = [...new Set(r.rows.map(x => x.req))];
    h += '<div class="card pad col"><b>' + r.rows.length + ' articles will be imported · ' + reqs.length + ' requests · ' + stores.length + ' stores</b><div class="note">' + esc(stores.join(', ')) + '</div>' +
      (r.info ? '<div class="note">' + esc(r.info) + '</div>' : '') + '</div>';
    const unknownStores = S.areas.length ? stores.filter(s => !S.areas.some(a => a.toUpperCase() === s)) : [];
    if (unknownStores.length) r.warn.unshift('Not in the CUIMS Project Area list: ' + unknownStores.join(', '));
    if (r.warn.length) h += '<div class="card pad col" style="gap:4px">' + r.warn.map(w => '<div class="err" style="font-weight:500">' + esc(w) + '</div>').join('') + '</div>';
  }
  if (r.rows && r.rows.length) { const fut = r.rows.filter(x => x.date > today()); if (fut.length) { const fd = [...new Set(fut.map(x => x.date))].sort(); h += '<div class="banner" style="border:0;background:var(--infoBg);color:var(--infoInk)"><b>' + fut.length + ' articles are for ' + fd.map(fmtLong).join(', ') + '.</b> They are saved now as <b>Scheduled</b>: not pending, no stock kept, no Fill button. On that day they become that day\'s requests with top priority.</div>'; } }
  if (u.auto) h = '<div class="okbox" style="background:#ECE6FF;color:#4B3BA8"><span><b>Live stock downloaded from CUIMS</b> · ' + esc((S.autoStock || {}).store || '') + ' · ' + esc(((S.autoStock || {}).fy) || curFY()) + '</span></div>' + h;
  h += importReport(r, u.kind);
  const nImp = u.kind === 'stock' ? r.count : r.rows.length, nSk = (r.skipped || []).length;
  const lbl = u.kind === 'stock' && u.diff && stockCount() ? (u.stockMode === 'fresh' ? 'Replace with ' + nImp + ' items' : 'Update ' + (u.diff.code.length + u.diff.name.length) + ' items' + (u.addNew && u.diff.fresh.length ? ' + add ' + u.diff.fresh.length : '')) : 'Import ' + nImp + (nSk ? ', skip ' + nSk : '');
  h += '<div class="grid2"><button class="btn" data-a="uploadCancel">Back</button><button class="btn main" data-a="uploadOk"' + (!nImp ? ' disabled' : '') + '>' + lbl + '</button></div>';
  return h;
}

/* ---------------- Registers ---------------- */
function entryDate(e) { return e.date || (e.at || '').slice(0, 10); }
function entryTime(e) { return e.time || (e.at ? pad(new Date(e.at).getHours()) + ':' + pad(new Date(e.at).getMinutes()) : ''); }
function rname(code) { return (S.rnames || {})[code] || ''; }
function vReg(only) {
  const r = only ? Object.assign({}, ui.reg, { type: only }) : ui.reg;
  let h = only ? '' : '<header class="top"><div><h1>Reports</h1><div class="sub">Registers, downloads and logs · editable, with PDF</div></div></header><main>';
  if (!only) h += '<div class="seg"><button data-a="regType" data-v="issue" class="' + (r.type === 'issue' ? 'on' : '') + '">Issue</button><button data-a="regType" data-v="return" class="' + (r.type === 'return' ? 'on' : '') + '">Return</button></div>';
  if (r.type === 'issue') h += fltBar('reg', true); else h += '<label class="f">Return date<input type="date" data-in="regDate" value="' + esc(r.date) + '"></label>';
  if (r.type === 'issue') {
    const G = regGroups();
    const isPend = g => g.man ? g.manStatus !== 'done' : g.left.length > 0;
    const pendN = G.filter(isPend).length;
    h += '<div class="seg">' + [['all', 'All ' + G.length], ['pending', 'Pending ' + pendN], ['done', 'Completed ' + (G.length - pendN)]].map(([k, l]) => '<button data-a="regSt" data-v="' + k + '" class="' + ((r.st || 'all') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
    const list = G.filter(g => (r.st || 'all') === 'all' || (r.st === 'pending' ? isPend(g) : !isPend(g)));
    h += '<div class="shead"><div><h2>' + list.length + ' requests</h2><span>' + list.reduce((n, g) => n + g.slips.length, 0) + ' slips</span></div>' + sortPick('reg') + '</div>';
    h += '<div class="grid2"><button class="btn main" data-a="pdfIssue"' + (list.length ? '' : ' disabled') + '>Make PDF</button><button class="btn" data-a="newManual">+ Manual entry</button></div>';
    { const vd = fltGet('reg').id || today(); h += '<button class="btn ret full" data-a="verDay" data-v="' + vd + '">Verify all of ' + fmtShort(vd) + ' on CUIMS</button>'; }
    if (!list.length) h += '<div class="card pad note">Nothing for these dates.</div>';
    list.forEach(g => {
      if (g.man) { h += rqCard({ where: 'reg', req: g.req, store: g.store, tap: false, status: g.manStatus === 'done' ? ['Completed', 'c-ok'] : ['Pending · ' + g.issued + ' of ' + (g.total || '?') + ' issued', 'c-gd'],
        meta: ['requested ' + (g.date ? fmtShort(g.date) : '–'), esc(rcvLabel(g.man.rcv || '–')) + (g.man.rname ? ' ' + esc(g.man.rname) : ''), '<span class="stag man" style="position:static">Manual record</span>'], slips: g.slips,
        btns: '<button class="btn sm" data-a="manReqEdit" data-v="' + esc(g.req) + '">Edit slips & status</button><button class="btn sm ghost" data-a="manReqToggle" data-v="' + esc(g.req) + '">' + (g.manStatus === 'done' ? 'Mark pending' : 'Mark completed') + '</button>' }); return; }
      h += rqCard({ where: 'reg', req: g.req, store: g.store, status: g.left.length ? ['Pending · ' + g.left.length + ' of ' + g.total + ' left', 'c-gd'] : g.total ? ['Completed', 'c-ok'] : ['No articles', 'c-gy'],
        meta: ['requested ' + (g.date ? fmtShort(g.date) : '–'), g.issued + ' of ' + g.total + ' issued', g.closed ? g.closed + ' closed' : ''], slips: g.slips, left: g.left,
        chips: verifyBadge(g.req), btns: '<button class="btn sm" data-a="mslips" data-v="' + esc(g.req) + '">+ Add slips & serials</button><button class="btn sm ghost" data-a="reqStatus" data-v="' + esc(g.req) + '">Pending / completed</button><button class="btn sm ret" data-a="verReq" data-v="' + esc(g.req) + '">Verify on CUIMS</button>' });
    });
  } else {
    const fr = fltGet('ret'), st = r.rst || 'all';
    let L = S.returns.filter(x => (!fr.rd || (x.recvDate || x.date) === fr.rd) && (!fr.id || x.date === fr.id));
    const waitN = L.filter(x => !x.serial).length;
    h += '<div class="fbar">' + ['rd|Came on', 'id|Entry date'].map(z => { const [key, label] = z.split('|'); return '<label class="f fdate"><span>' + label + '</span><span class="fin"><input type="date" data-flt="ret|' + key + '" value="' + esc(fr[key] || '') + '">' + (fr[key] ? '<button class="fx" data-a="fltClear" data-v="ret|' + key + '" aria-label="Clear">' + ico('x', 14) + '</button>' : '') + '</span></label>'; }).join('') + '</div>';
    h += '<div class="seg">' + [['all', 'All ' + L.length], ['wait', 'Not on CUIMS ' + waitN], ['done', 'On CUIMS ' + (L.length - waitN)]].map(([k, l]) => '<button data-a="retSt" data-v="' + k + '" class="' + (st === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
    L = L.filter(x => st === 'all' || (st === 'wait' ? !x.serial : !!x.serial));
    L = sortBy(L, getSort('ret'), x => ({ req: x.no, store: x.store, date: x.recvDate || x.date, ready: x.serial ? 0 : 1, size: x.items.length }));
    h += '<div class="shead"><div><h2>' + L.length + ' returns</h2><span>' + L.reduce((n, x) => n + x.items.length, 0) + ' articles</span></div>' + sortPick('ret') + '</div>';
    h += '<div class="grid2"><button class="btn main" data-a="newReturn">+ New return</button><button class="btn" data-a="retBatch">+ Batch add returns</button></div><button class="btn full" data-a="raiOpen">↩ Return against an issue</button>';
    const Q = retQueue(); if (Q.length) h += '<button class="btn ret full" data-a="retStartAll">Return on CUIMS · ' + Q.length + ' waiting' + (S.queue ? ' (queue on)' : '') + '</button>';
    h += '<button class="btn sm ghost" data-a="pdfReturn"' + (L.length ? '' : ' disabled') + '>Make PDF</button>';
    if (!L.length) h += '<div class="card pad note">No returns for these filters.</div>';
    L.forEach(x => {
      const nm = x.byName || rcvName(x.by), rem = retRemark(x);
      h += rqCard({ where: 'ret', req: x.no, store: x.store, tapA: 'editReturn', tapV: x.id, status: x.serial ? ['On CUIMS', 'c-ok'] : ['Not on CUIMS yet', 'c-gd'],
        meta: ['came ' + fmtShort(x.recvDate || x.date), esc(rcvLabel(x.by)) + (nm ? ' ' + esc(nm) : ''), x.items.length + (x.items.length === 1 ? ' article' : ' articles')],
        chips: (x.corrOf ? '<div class="scrow"><span class="sc gd">Correction part of ' + esc(x.no) + '</span></div>' : '') + (x.serial ? '<div class="scrow"><span class="stag ret" style="position:static">Serial</span>' + serFmt(x.serial) + '</div>' : ''),
        left: x.items.map(i => ({ code: i.code, qty: i.qty })), leftWord: x.serial ? 'returned article' : 'article to return', leftWords: x.serial ? 'returned articles' : 'articles to return', leftCls: x.serial ? 'okl' : 'retl',
        cta: x.serial ? '<button class="btn sm ret full" data-a="verRet" data-v="' + x.id + '">' + (x.verified ? (x.verified.issues ? 'Verify again · ' + x.verified.issues + ' to check' : 'Verified ' + ICK + ' · check again') : 'Verify on CUIMS') + '</button><button class="btn sm full" data-a="rcorrOpen" data-v="' + x.id + '" style="margin-top:8px">Correct quantities after return</button>' : '<button class="btn ret full" data-a="retCuims" data-v="' + x.id + '">Return on CUIMS · ' + x.items.length + ' articles</button>' });
    });
  }
  return h + '</main>';
}
function remBox(attr, key, val, open, ph) { return (open || val) ? '<input type="text" class="irem" ' + attr + '="' + key + '" value="' + esc(val || '') + '" maxlength="100" placeholder="' + esc(ph || 'Remark for this article') + '">' : ''; }
function remLink(act, v, val, open) { return (open || val) ? '' : '<div style="text-align:left"><button class="lnk" data-a="' + act + '" data-v="' + v + '" style="padding:4px 0;font-size:13px">+ Remark for this article</button></div>'; }
function itemRowsHtml(items, noRemark) {
  return items.map((it, i) => '<div class="card pad col" style="gap:6px"><div class="row"><b>Item ' + (i + 1) + '</b><button class="btn sm warn" data-a="rmItem" data-v="' + i + '">Remove</button></div>' +
    ipick('it|' + i, true) + '<label class="f">Qty' + (it.uom ? ' (' + esc(it.uom) + ')' : '') + '<input type="number" inputmode="decimal" data-it="' + i + '|qty" value="' + esc(it.qty) + '"></label>' +
    '<label class="f">' + (noRemark ? 'Article remark (optional)' : 'Item remarks') + '<input type="text" data-it="' + i + '|remark" value="' + esc(it.remark || '') + '" maxlength="100"' + (noRemark ? ' placeholder="Used on CUIMS for this article only"' : '') + '></label></div>').join('');
}
function shEntry() {
  const f = ui.form;
  let h = '<div class="row"><h2>' + (f.kind === 'manual' ? (f._new ? 'New manual entry' : 'Manual entry') : 'Issue entry') + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  if (f.kind !== 'manual') h += '<div class="note">Editing changes the register record only, not stock or pending.</div>';
  h += '<div class="grid2"><label class="f">Slip No<input type="text" data-f="slip" value="' + esc(f.slip) + '" class="mono"></label><label class="f">Serial No<input type="text" data-f="serial" value="' + esc(f.serial || '') + '" class="mono" inputmode="numeric"></label></div>';
  h += '<label class="f">Store (Project Area)<input type="text" data-f="store" list="areaList" value="' + esc(f.store) + '" autocapitalize="characters"></label>' + areaDatalist();
  h += '<div class="grid2"><label class="f">Issued to (GA or E code)<input type="text" data-f="rcv" value="' + esc(f.rcv) + '" class="mono" inputmode="numeric" maxlength="6"></label><label class="f">Receiver name<input type="text" data-f="rname" value="' + esc(f.rname || '') + '"></label></div>';
  h += '<div class="grid2"><label class="f">Date<input type="date" data-f="date" value="' + esc(f.date) + '"></label><label class="f">Time<input type="time" data-f="time" value="' + esc(f.time) + '"></label></div>';
  h += '<label class="f">Request No(s)<input type="text" data-f="reqs" value="' + esc(f.reqs || '') + '"></label>';
  h += '<label class="f">Remarks<input type="text" data-f="remarks" value="' + esc(f.remarks || '') + '"></label>';
  h += '<div class="grid2"><label class="f">Entered by (name)<input type="text" data-f="byName" value="' + esc(f.byName) + '"></label><label class="f">Emp code<input type="text" data-f="byEmp" value="' + esc(f.byEmp) + '"></label></div>';
  h += '<div class="sect">Items</div>' + itemRowsHtml(f.items) + '<button class="btn ghost" data-a="addItem">+ Add item</button>';
  h += '<div class="grid2">' + (f._new ? '<span></span>' : '<button class="btn warn" data-a="delEntry">Delete</button>') + '<button class="btn main" data-a="saveEntry">Save</button></div>';
  return h;
}
function shReturn() {
  const f = ui.form;
  let h = '<div class="row"><h2>' + (f._new ? 'New return' : 'Return ' + esc(f.no)) + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  if (f._new && f._autoNo) f.no = nextReturnNo(f.recvDate || today());
  const dupNo = S.returns.some(x => String(x.no).toUpperCase() === String(f.no || '').trim().toUpperCase() && x.id !== f.id && !(f.id && retRoot(x) === retRoot(f)));
  h += '<div class="grid2"><label class="f">Return No (yours)<input type="text" data-f="no" data-retno="1" value="' + esc(f.no) + '" class="mono" autocapitalize="characters"><span class="rcvname ' + (dupNo ? 'new' : 'ok') + '">' + (dupNo ? 'Already used. Next free: ' + esc(nextReturnNo(f.recvDate || today())) : RET_RE.test(f.no || '') ? 'Free to use' : 'Format R-DDMM-NN, e.g. ' + esc(nextReturnNo(f.recvDate || today()))) + '</span></label><label class="f">Against Issue No<input type="text" data-f="against" value="' + esc(f.against) + '" class="mono" inputmode="numeric"></label></div>';
  h += '<label class="f">Store (Project Area)<input type="text" data-f="store" list="areaList" value="' + esc(f.store) + '" autocapitalize="characters"></label>' + areaDatalist();
  h += '<div class="grid2"><label class="f">Returned by (GA or E code)<input type="text" data-f="by" value="' + esc(f.by) + '" class="mono" inputmode="numeric" maxlength="6"></label><label class="f">Name<input type="text" data-f="byName" value="' + esc(f.byName || '') + '"></label></div>';
  h += '<label class="f">Return came on (used in the remark)<input type="date" data-f="recvDate" value="' + esc(f.recvDate || f.date || today()) + '"></label>';
  h += '<div class="advbox" style="background:#E3EEFF;border-color:#5B9BFF"><b style="color:#173A7A">Remark on every article</b><span style="color:#2A4E8F" class="mono">' + esc(retRemark({ store: f.store, recvDate: f.recvDate || f.date })) + '</span></div>';
  h += '<div class="grid2"><label class="f">Entry date<input type="date" data-f="date" value="' + esc(f.date) + '"></label><label class="f">Time<input type="time" data-f="time" value="' + esc(f.time) + '"></label></div>';
  h += '<label class="f">Serial No (after you submit on CUIMS)<input type="text" data-f="serial" value="' + esc(f.serial || '') + '" class="mono" inputmode="numeric"></label>';
  h += '<label class="f">Overall remarks<input type="text" data-f="remarks" value="' + esc(f.remarks || '') + '"></label>';
  h += '<div class="grid2"><label class="f">Entered by (name)<input type="text" data-f="ebName" value="' + esc(f.ebName) + '"></label><label class="f">Emp code<input type="text" data-f="ebEmp" value="' + esc(f.ebEmp) + '"></label></div>';
  h += '<div class="sect">Items</div>' + itemRowsHtml(f.items) + '<button class="btn ghost" data-a="addItem">+ Add item</button>';
  if (!f._new && f.serial) h += '<button class="btn full" data-a="rcorrOpen" data-v="' + f.id + '">Correct quantities after return</button>';
  h += '<button class="btn ret full" data-a="saveReturnCuims">Save & return on CUIMS</button>';
  h += '<div class="grid2">' + (f._new ? '<span></span>' : '<button class="btn warn" data-a="delReturn">Delete</button>') + '<button class="btn main" data-a="saveReturn">Save only</button></div>';
  return h;
}
function areaDatalist() {
  const opts = [...new Set([...Object.keys(S.stores), ...S.areas])];
  return '<datalist id="areaList">' + opts.map(a => '<option value="' + esc(a) + '">').join('') + '</datalist>';
}
const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function cuimsDate(iso) { const p = String(iso || today()).split('-'); return MON3[+p[1] - 1] + ' ' + p[2] + ', ' + p[0]; }
function retRemark(r) { if (r.cuimsRemark) return r.cuimsRemark; return 'Returned from ' + String(r.store || '').trim() + ' on ' + cuimsDate(r.recvDate || r.date); }
function retQueue(skipId) { return S.returns.filter(r => !r.serial && r.id !== skipId && r.store && validRcv(r.by) && r.items.length).sort((a, b) => String(a.recvDate || a.date).localeCompare(String(b.recvDate || b.date)) || String(a.no).localeCompare(String(b.no), undefined, { numeric: true })); }
function jobJson(o) { flushLocal(); if (o && o.fun == null) o.fun = !!S.funMode; return JSON.stringify(o); }
function startReturnJob(r) {
  if (!r.store || !validRcv(r.by) || !r.items.length) { toast('Store, a By employee code (GA or E) and at least one item are needed.'); return; }
  const rem = retRemark(r);
  const nx = S.queue ? retQueue(r.id)[0] : null;
  const job = { id: 'J' + Date.now(), fun: !!S.funMode, kind: 'return', retId: r.id, slip: r.no, rcv: normRcv(r.by) || r.by, rname: r.byName || rcvName(r.by), store: r.store, retDateText: cuimsDate(r.recvDate || r.date), test: !!S.testMode, queue: !!S.queue, autoSubmit: !!S.autoSubmit && !S.testMode, phase: 'fill', paused: false, log: [], tries: {}, next: nx ? nx.no + ' · ' + nx.store : '',
    items: r.items.map((i, k) => ({ lineId: 'r' + r.id + '_' + k, req: '', reqDate: '', code: i.code, name: i.name || itemName(i.code), uom: i.uom || itemUom(i.code), qty: Number(i.qty), remark: rem, skip: false })) };
  if (!N) { toast('Open this inside the JV StoreOps app to fill CUIMS.'); return; }
  N.startJob(jobJson(job));
}
function yrLetter(y) { return String.fromCharCode(65 + (((Number(y) - 2001) % 26) + 26) % 26); }
function numCore(iso) { const p = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? P(iso) : null, d = new Date(); const y = p ? p.y : d.getFullYear(), m = p ? p.m : d.getMonth() + 1, dd = p ? p.d : d.getDate(); return pad(m) + yrLetter(y) + pad(dd); }
function retPrefix(iso) { return 'R-' + numCore(iso || today()) + '-'; }
const RET_RE = /^R-(\d{4}|\d{2}[A-Z]\d{2})-\d{2,}$/i;
function nextReturnNo(iso, alsoUsed) {
  const pre = retPrefix(iso), used = new Set(S.returns.map(r => String(r.no).toUpperCase()).concat((alsoUsed || []).map(x => String(x).toUpperCase())));
  let max = 0; used.forEach(n => { if (n.startsWith(pre)) { const m = n.slice(pre.length).match(/^(\d+)$/); if (m) max = Math.max(max, +m[1]); } });
  let k = max + 1; while (used.has(pre + String(k).padStart(2, '0'))) k++;
  return pre + String(k).padStart(2, '0');
}

/* ---------------- Search ---------------- */
let DATAVER = 1, SIDX = null;
function searchIndex() {
  if (SIDX && SIDX.ver === DATAVER) return SIDX.recs;
  const rd = {}; S.lines.forEach(l => { if (!(l.req in rd)) rd[l.req] = l.date; });
  const out = [];
  S.entries.forEach(e => out.push({ type: 'Issue', id: 'e' + e.id, date: entryDate(e), time: entryTime(e), store: e.store, who: rcvLabel(e.rcv) + (e.rname ? ' ' + e.rname : ''), no: e.slip, serial: e.serial || '', reqs: e.reqs || [...new Set(e.items.map(i => i.req).filter(Boolean))].join(', '), by: e.by || {}, remarks: e.remarks || '', items: e.items, kind: e.kind }));
  S.returns.forEach(r => out.push({ type: 'Return', id: 'r' + r.id, date: r.date, time: r.time, store: r.store, who: rcvLabel(r.by) + (r.byName ? ' ' + r.byName : ''), no: r.no, serial: r.serial || '', reqs: 'Against ' + r.against, by: r.enteredBy || {}, remarks: r.remarks || '', items: r.items }));
  const R0 = {}; S.lines.forEach(l => { if (l.status === 'dropped') return; (R0[l.req] = R0[l.req] || []).push(l); });
  Object.values(S.manReqs || {}).forEach(m => out.push({ type: 'Request', id: 'm' + m.req, date: m.date, time: '', store: m.store, who: (m.status === 'done' ? 'completed' : 'pending') + ' · manual record', no: m.req, serial: '', reqs: m.req, by: m.by || {}, remarks: 'manual', items: [] }));
  Object.entries(R0).forEach(([req, L]) => { const w = L.filter(l => l.status === 'waiting').length;
    out.push({ type: 'Request', id: 'q' + req, date: L[0].date, time: '', store: L[0].store, who: w ? w + ' waiting · ' + (L.length - w) + ' issued' : 'all ' + L.length + ' issued', no: req, serial: '', reqs: req, by: {}, remarks: L.some(l => l.fromFile) ? '' : 'added in app', items: L.map(l => ({ code: l.code, name: itemName(l.code), qty: l.qty, uom: itemUom(l.code), req, remark: l.status })) }); });
  out.forEach(x => { x.rdates = new Set(x.items.map(i => rd[i.req]).filter(Boolean)); x.hay = [x.type, x.date, x.date ? fmtLong(x.date) : '', x.store, x.who, x.no, x.serial, x.reqs, x.by.name, x.by.emp, x.remarks, ...x.items.map(i => i.code + ' ' + (i.name || itemName(i.code)) + ' ' + (i.remark || ''))].join(' ').toLowerCase(); x.sk = (x.date || '') + (x.time || ''); });
  out.sort((a, b) => b.sk.localeCompare(a.sk));
  SIDX = { ver: DATAVER, recs: out }; return out;
}
function searchRecords() {
  const s = ui.search, terms = s.q.toLowerCase().split(/\s+/).filter(Boolean);
  return searchIndex().filter(x => (!s.rd || (x.type === 'Issue' && x.rdates.has(s.rd)) || (x.type === 'Request' && x.date === s.rd)) && (s.type === 'all' || x.type.toLowerCase() === s.type) && (!s.from || x.date >= s.from) && (!s.to || x.date <= s.to) && (!s.store || x.store === s.store) && terms.every(t => x.hay.includes(t)));
}
function searchRecordsOld() {
  const out = [];
  S.entries.forEach(e => out.push({ type: 'Issue', id: 'e' + e.id, date: entryDate(e), time: entryTime(e), store: e.store, who: rcvLabel(e.rcv) + (e.rname ? ' ' + e.rname : ''), no: e.slip, serial: e.serial || '', reqs: e.reqs || [...new Set(e.items.map(i => i.req).filter(Boolean))].join(', '), by: e.by || {}, remarks: e.remarks || '', items: e.items, kind: e.kind }));
  S.returns.forEach(r => out.push({ type: 'Return', id: 'r' + r.id, date: r.date, time: r.time, store: r.store, who: rcvLabel(r.by) + (r.byName ? ' ' + r.byName : ''), no: r.no, serial: r.serial || '', reqs: 'Against ' + r.against, by: r.enteredBy || {}, remarks: r.remarks || '', items: r.items }));
  const s = ui.search;
  const terms = s.q.toLowerCase().split(/\s+/).filter(Boolean);
  return out.filter(x => {
    if (s.rd && x.type === 'Issue' && !x.items.some(i => reqDateOfRaw(i.req) === s.rd)) return false;
    if (s.rd && x.type === 'Return') return false;
    if (s.type !== 'all' && x.type.toLowerCase() !== s.type) return false;
    if (s.from && x.date < s.from) return false;
    if (s.to && x.date > s.to) return false;
    if (s.store && x.store !== s.store) return false;
    if (!terms.length) return true;
    const hay = [x.type, x.date, fmtLong(x.date || today()), x.store, x.who, x.no, x.serial, x.reqs, x.by.name, x.by.emp, x.remarks, ...x.items.map(i => i.code + ' ' + (i.name || '') + ' ' + (i.remark || ''))].join(' ').toLowerCase();
    return terms.every(t => hay.includes(t));
  }).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
}
function sResults(res) {
  const s = ui.search; let h = '';
  h += '<div class="shead"><div><h2>' + res.length.toLocaleString('en-IN') + ' results</h2><span>' + (s.q ? 'for "' + esc(s.q) + '"' : 'latest first') + '</span></div><button class="btn sm ghost" data-a="expSearch"' + (res.length ? '' : ' disabled') + '>Export</button></div>';
  if (!res.length) return h + '<div class="card pad note">Nothing found. Try a Request No, slip, serial, store or item.</div>';
  res.slice(0, 120).forEach(x => {
    if (x.type === 'Request') {
      const L = S.lines.filter(l => l.req === x.no && l.status !== 'dropped'), w = L.filter(l => l.status === 'waiting'), sl = reqSlips(x.no), m = (S.manReqs || {})[x.no];
      h += rqCard({ where: 'find', req: x.no, store: x.store, tap: !m, status: m ? (m.status === 'done' ? ['Completed', 'c-ok'] : ['Pending', 'c-gd']) : w.length ? [w.length + ' of ' + L.length + ' pending', 'c-gd'] : ['Completed', 'c-ok'],
        meta: ['requested ' + (x.date ? fmtShort(x.date) : '–'), m ? 'manual record' : L.length + ' articles'], slips: sl.length ? sl : null, left: w,
        btns: m ? '<button class="btn sm" data-a="manReqEdit" data-v="' + esc(x.no) + '">Edit</button><button class="btn sm ghost" data-a="renumReq" data-v="' + esc(x.no) + '">Renumber</button>' : '<button class="btn sm" data-a="openReq" data-v="' + esc(x.no) + '">Open request</button><button class="btn sm ghost" data-a="renumReq" data-v="' + esc(x.no) + '">Renumber</button>' });
      return;
    }
    const isRet = x.type === 'Return', e = isRet ? null : S.entries.find(z => 'e' + z.id === x.id), open = s.open === x.id;
    const man = e && e.kind === 'manual';
    h += '<div class="card rcard"><button class="main srch" data-a="sOpen" data-v="' + x.id + '"><div class="row"><span class="stag ' + (isRet ? 'ret' : man ? 'man' : 'appt') + '" style="position:static">' + (isRet ? 'Return' : man ? 'Manual slip' : 'App slip') + '</span>' + serFmt(x.serial) + '</div>' +
      '<b class="ttl">' + esc(x.store) + '</b>' + meta([esc(x.no), (x.date ? fmtShort(x.date) : '') + ' ' + esc(x.time || ''), esc(x.who), (e ? entryCount(e) : x.items.length) + ' articles']) +
      (x.reqs && !isRet ? '<div class="scrow">' + String(x.reqs).split(/\s*,\s*/).filter(Boolean).map(r => '<span class="reqno sm" data-req="' + esc(r) + '">' + esc(r) + '</span>').join('') + '</div>' : '') + '</button>' +
      (open && x.items.length ? '<div class="leftbox" style="background:var(--soft)">' + x.items.map(i => '<div class="leftrow"><span><b>' + esc(i.name || itemName(i.code)) + '</b><span class="mono">' + esc(i.code) + (i.remark ? ' · ' + esc(i.remark) : '') + '</span></span><b class="qty">' + num(i.qty) + ' ' + esc(i.uom || '') + '</b></div>').join('') + '</div>' : '') +
      (open && e ? '<div class="rqbtns"><button class="btn sm" data-a="editEntry" data-v="' + e.id + '">Edit slip</button>' + (x.reqs ? '<button class="btn sm ghost" data-a="openReq" data-v="' + esc(String(x.reqs).split(/\s*,\s*/)[0]) + '">Open request</button>' : '') + '</div>' : '') + '</div>';
  });
  if (res.length > 120) h += '<div class="note" style="text-align:center">Showing 120 of ' + res.length + '. Narrow the search or export all.</div>';
  return h;
}
function vFind() {
  const s = ui.search;
  const res = searchRecords();
  const stores = [...new Set([...S.entries.map(e => e.store), ...S.returns.map(r => r.store), ...S.lines.map(l => l.store)])].sort();
  let h = '<header class="top"><div><h1>Search</h1><div class="sub">Requests, slips and returns. Type a Request No, slip, serial, store, item or person.</div></div></header><main>';
  h += '<div class="sbox big">' + '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" data-in="q" value="' + esc(s.q) + '" placeholder="Item, slip, serial, store, request…" autocomplete="off" enterkeyhint="search"></div>';
  h += '<div class="seg">' + [['all', 'All'], ['request', 'Requests'], ['issue', 'Issues'], ['return', 'Returns']].map(([k, l]) => '<button data-a="sType" data-v="' + k + '" class="' + (s.type === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  h += '<label class="f fdate"><span>Request date</span><span class="fin"><input type="date" data-in="sRd" value="' + esc(s.rd || '') + '">' + (s.rd ? '<button class="fx" data-a="sRdClear" aria-label="Clear request date">' + ico('x', 14) + '</button>' : '') + '</span></label>';
  h += '<div class="note" style="margin-top:-6px">Issue date range:</div>';
  h += '<div class="grid2"><label class="f">From<input type="date" data-in="sFrom" value="' + esc(s.from) + '"></label><label class="f">To<input type="date" data-in="sTo" value="' + esc(s.to) + '"></label></div>';
  h += pickBtn('sStore', { title: 'Store', search: true, full: true, opts: [['', 'All stores']].concat(stores.map(x => [x, x])), val: s.store || '', set: v => { ui.search.store = v; render(); } }, 'Store');
  h += '<button class="stockcard lite" data-a="stockOpen"><span class="sci">' + ico('right', 18).replace('M9 6l6 6-6 6', 'M4 7h16M4 12h16M4 17h10') + '</span><span class="sct"><b>Search live stock</b><span>Any item: closing qty, needed and free</span></span>' + ico('right', 18) + '</button>';
  h += '<button class="btn full" data-a="mgOpen">Select many · delete · complete</button>';
  h += '<div id="sres">' + sResults(res) + '</div>';
  return h + '</main>';
}

/* ---------------- Settings ---------------- */
let INFO = {};
try { INFO = N ? JSON.parse(N.info()) : { version: 'browser', mode: 'online' }; } catch (e) {}
const SETPAGES = [
  ['profile', 'Profile', 'Photo, name, emp code, designation', '#E5EDFD', '#1D4ED8', '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'],
  ['pdf', 'PDF and signatures', 'Store name, manager signature', '#F7EFD9', '#8A6A1F', '<path d="M6 3h9l3 3v15H6z"/><path d="M9 13h6M9 17h4"/>'],
  ['stores', 'Stores and receivers', 'Project Areas, GA / E codes', '#E3F4EC', '#0B5E3D', '<path d="M3 10l9-6 9 6v10H3z"/><path d="M9 20v-6h6v6"/>'],
  ['fill', 'Filling and automation', 'Queue mode', '#FCF1DA', '#8A5A00', '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'],
  ['cuims', 'CUIMS logins and pages', 'Issue ID, manager ID, desktop zoom', '#E3F4EC', '#0B5E3D', '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'],
  ['cloud', 'Cloud backup', 'Google Drive + Sheet, restore', '#E5EDFD', '#1E3A8A', '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>'],
  ['data', 'Downloads and data', 'Excel exports, template, clear data', '#EFEDE8', '#3A3E45', '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>'],
  ['security', 'Security', 'Fingerprint / PIN lock', '#FBE6E9', '#8E1B2A', '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'],
  ['app', 'App and updates', 'Version, updates, rollback', '#F7EFD9', '#8A6A1F', '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>']
];
function initials(n) { return String(n || 'JV').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase(); }
function avatar(big) { return S.me.photo ? '<img class="avatar' + (big ? ' big' : '') + '" src="' + S.me.photo + '" alt="Profile photo">' : '<span class="avatar' + (big ? ' big' : '') + '">' + esc(initials(S.me.name)) + '</span>'; }
function vSet() {
  const pg = ui.setPage;
  let h = '';
  if (!pg) {
    h += '<header class="top"><div><button class="btn sm ghost" data-a="tab" data-v="home">‹ Back</button><h1 style="margin-top:10px">Settings</h1></div></header><main>';
    h += '<button class="card pad tap" data-a="setPage" data-v="profile" style="display:flex;align-items:center;gap:14px">' + avatar(true) + '<span style="flex:1"><b style="font-size:19px">' + esc(S.me.name || 'Add your name') + '</b><div class="note">' + esc([S.me.desig, S.me.emp].filter(Boolean).join(' · ') || 'Tap to set up your profile') + '</div></span><span class="chev">' + ico('right', 18) + '</span></button>';
    const groups = [['Account', ['profile', 'pdf']], ['Work', ['stores', 'fill', 'cuims']], ['Data', ['cloud', 'data']], ['App', ['security', 'app']]];
    groups.forEach(([g, keys]) => {
      h += '<div class="sect">' + g + '</div><div class="card" style="overflow:hidden">';
      keys.forEach(k => { const p = SETPAGES.find(x => x[0] === k);
        h += '<button class="srow" data-a="setPage" data-v="' + k + '"><span class="ic" style="background:' + p[3] + ';color:' + p[4] + '">' + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p[5] + '</svg></span><span class="tx"><b>' + p[1] + '</b><span>' + p[2] + '</span></span><span class="chev">' + ico('right', 18) + '</span></button>'; });
      h += '</div>';
    });
    h += '<div class="sect">Data and safety</div><div class="card" style="overflow:hidden">' + [['mgOpen', 'box', 'Manage data', 'Filter, select many, delete or complete'], ['dcOpen', 'shield', 'Data check', 'Find clashes and errors, fix on the spot'], ['dBackup', 'cloud', 'Cloud backups', 'Restore, keep, delete'], ['testToggle', 'flask', S.testMode ? 'Leave Test mode' : 'Test mode', S.testMode ? 'Back to your real data' : 'Try things without touching real data']].map(([a, k, t, sub]) => '<button class="srow" data-a="' + a + '"><span class="ic" style="background:#ECEEF2;color:#3A4254">' + SV(NI[k], 20) + '</span><span class="tx"><b>' + t + '</b><span>' + sub + '</span></span><span class="chev">' + ico('right', 18) + '</span></button>').join('') + '</div>';
    h += '<div class="note" style="text-align:center;padding:8px 0 4px">' + APP_NAME + ' ' + esc(INFO.version || '') + ' · Built by ' + esc(S.me.builder || S.me.name || 'JV') + '</div>';
    return h + '</main>';
  }
  const P0 = SETPAGES.find(x => x[0] === pg);
  h += '<header class="top"><div><button class="btn sm ghost" data-a="setBack">‹ Settings</button><h1 style="margin-top:10px">' + P0[1] + '</h1></div></header><main>';
  if (ui.locked) h += '<button class="banner tap" data-a="lockTap" style="border:0;background:var(--goldBg);color:var(--goldInk)"><span style="display:inline-flex;gap:8px;align-items:center">' + ico('lock', 18) + '<span><b>View only.</b> Tap to unlock with fingerprint to make changes.</span></span></button>';
  h += '<fieldset ' + (ui.locked ? 'disabled ' : '') + 'style="border:0;padding:0;margin:0;min-width:0;display:flex;flex-direction:column;gap:16px">';
  if (pg === 'profile') {
    h += '<div class="card pad col" style="align-items:center;text-align:center">' + avatar(true) + '<div class="grid2" style="width:100%"><button class="btn sm" data-a="photo">Change photo</button><button class="btn sm ghost" data-a="photoDel"' + (S.me.photo ? '' : ' disabled') + '>Remove photo</button></div></div>';
    h += '<div class="card pad col"><h3>My details</h3><div class="note">Entries made through the app get these. Also printed on PDFs.</div>' +
      '<label class="f">Name<input type="text" data-set="me.name" value="' + esc(S.me.name) + '"></label>' +
      '<div class="grid2"><label class="f">Emp code<input type="text" data-set="me.emp" value="' + esc(S.me.emp) + '" autocapitalize="characters"></label><label class="f">Designation<input type="text" data-set="me.desig" value="' + esc(S.me.desig) + '"></label></div>' +
      '<label class="f">"Built by" name in the top bar<input type="text" data-set="me.builder" value="' + esc(S.me.builder || '') + '" placeholder="' + esc(S.me.name || 'Your name') + '"></label></div>';
  }
  if (pg === 'data') {
    h += '<div class="card pad col"><h3>Test mode</h3><div class="note">Try new features or practise entries without touching your real requests, slips or stock. Your real data is put aside and comes back exactly as it was. Cloud backup pauses while testing.</div><button class="btn ' + (S.testMode ? 'main' : '') + '" data-a="testToggle" type="button">' + (S.testMode ? 'Leave Test mode' : 'Turn on Test mode') + '</button>' + (S.testMode ? '<button class="btn ghost" data-a="testClear" type="button">Delete all test data</button>' : '') + '</div>';
    h += '<div class="card pad col"><h3>Data check</h3><div class="note">Finds Request No clashes, repeated items, mixed dates, incomplete rows and repeated Slip Nos, with fix buttons.</div><button class="btn" data-a="dcOpen" type="button">Run data check</button></div>';
  }
  if (pg === 'stores') h += '<button class="btn full" data-a="rcvOpen">Find & replace a receiver in requests</button>';
  if (pg === 'stores') h += '<div class="card pad col" style="gap:8px"><h3>Receiver names from CUIMS</h3><div class="note">6 digits = GA code, 1–5 digits = E code (you can also type GA… or E…). The app can read the exact names from the CUIMS list for every code you use.</div><button class="btn" data-a="nameLookup" data-v="*" type="button">Check all receiver names on CUIMS</button></div>';
  if (pg === 'cuims') {
    h += '<div class="card pad col"><h3>Two CUIMS logins</h3><div class="note">Issue CUIMS uses your emp ID to fill entries. Manager CUIMS has its own separate login for the live stock report.' + (INFO.mgrSeparate === false ? ' <b>Your phone\'s WebView is too old for separate logins; both share one login until Android System WebView is updated.</b>' : '') + '</div>' +
      '<label class="f">Issue page (opens after login)<input type="text" data-url="emp" value="' + esc(ui.urlEmp != null ? ui.urlEmp : INFO.urlEmp || 'https://staff.cuchd.in/frmStoreIssueReceiveLC.aspx') + '"></label>' +
      '<label class="f">Manager page: live stock report<input type="text" data-url="mgr" value="' + esc(ui.urlMgr != null ? ui.urlMgr : INFO.urlMgr || 'https://staff.cuchd.in/frmItemStatementLC.aspx') + '"></label>' +
      '<button class="btn main" data-a="saveUrls">Save pages</button><div class="note">After every login, the app goes straight to these pages. No extra clicks.</div></div>';
    let ci = {}; try { ci = N && N.credInfo ? JSON.parse(N.credInfo()) : {}; } catch (e) {}
    const cred = (w, title) => { const c = ci[w] || {}; const f = (ui.cred || {})[w] || {};
      return '<div class="card pad col"><h3>' + title + ' login</h3><div class="grid2"><label class="f">User ID<input type="text" data-cr="' + w + '|u" value="' + esc(f.u != null ? f.u : c.u || '') + '" autocomplete="off" autocapitalize="none"></label><label class="f">Password<input type="password" data-cr="' + w + '|p" value="' + esc(f.p || '') + '" placeholder="' + (c.has ? 'saved (type to change)' : '') + '" autocomplete="new-password"></label></div>' +
        '<label class="chk"><input type="checkbox" data-a="credAuto" data-v="' + w + '"' + ((f.auto != null ? f.auto : c.auto !== false) ? ' checked' : '') + '> Log in by itself (fills and taps Login)</label><div class="grid2"><button class="btn main" data-a="credSave" data-v="' + w + '">Save</button><button class="btn" data-a="credDel" data-v="' + w + '"' + (c.has || c.u ? '' : ' disabled') + '>Remove</button></div></div>'; };
    h += cred('emp', 'Issue CUIMS (your emp ID)') + cred('mgr', 'Manager CUIMS · Ration Store') + '<div class="note" style="margin-top:-4px">This ID opens Ration Store directly. If a store popup ever shows, JV picks Ration Store and presses GO.</div>';
    h += '<div class="note">Saved only on this phone (private app storage). Never included in cloud backups or exports. If CUIMS shows a captcha, the app fills ID and password and leaves the Login tap to you.</div>';
    { const c = autoStockCfg();
      h += '<div class="card pad col"><h3>Live stock auto update</h3><label class="chk"><input type="checkbox" data-a="autoStockTog"' + (c.on ? ' checked' : '') + '> When I tap Live stock, fetch the stock report by itself</label>' +
        '<div class="note">Opens Manager CUIMS full screen, picks the store and financial year, taps SHOW, waits for the full report, exports Excel and brings it to the upload screen for you to confirm.</div>' +
        '<div class="grid2"><label class="f">Store<input type="text" data-asc="store" value="' + esc(c.store) + '"></label><label class="f">Financial year<input type="text" data-asc="fy" value="' + esc(c.fy) + '" placeholder="' + curFY() + ' (auto)"></label></div></div>'; }
    h += '<div class="card pad col"><h3>Open</h3><div class="grid2"><button class="btn" data-a="openSite" type="button">Issue CUIMS</button><button class="btn" data-a="openMgr" type="button">Manager CUIMS</button></div></div>';
    h += '<div class="card pad col"><h3>Desktop view and zoom</h3><div class="note">CUIMS always opens in desktop view. Your zoom level is remembered after reloads. Pinch to set it once.</div><button class="btn" data-a="resetZoom">Reset zoom to default</button></div>';
  }
  if (pg === 'pdf') {
    { const PT = Object.keys(REPORTS).filter(t => REPORTS[t].pdf);
    h += '<div class="card pad col" style="gap:10px"><h3>PDF reports</h3><div class="note">Headings and store name printed at the top of every PDF. You can still change them for one report in its options.</div>' +
      '<label class="f">Store name (all PDFs)<input type="text" data-pdfall="sub" value="' + esc(S.pdfStore != null ? S.pdfStore : (rptPref('counts').sub || S.me.storeName || '')) + '" placeholder="e.g. Ration Store"></label>' +
      PT.map(t => '<label class="f">Heading · ' + esc(REPORTS[t].name) + '<input type="text" data-pdfhead="' + t + '" value="' + esc(rptPref(t).title) + '"></label>').join('') +
      '<label class="chk"><input type="checkbox" data-a="pdfSignAll" data-k="sign"' + (S.pdfSign !== false ? ' checked' : '') + '> My signature box (Prepared & checked / Received & reported) on all PDFs</label>' +
      '<label class="chk"><input type="checkbox" data-a="pdfSignAll" data-k="mgr"' + (S.pdfMgr ? ' checked' : '') + '> Manager signature box on all PDFs</label></div>'; }
    h += signBox();

  h += '<div class="card pad col"><h3>Manager signature on PDFs</h3><label class="chk"><input type="checkbox" data-a="mgrToggle"' + (S.mgr.on ? ' checked' : '') + '> Add manager signature line</label>' +
    (S.mgr.on ? '<div class="grid2"><label class="f">Manager name<input type="text" data-set="mgr.name" value="' + esc(S.mgr.name) + '"></label><label class="f">Emp code<input type="text" data-set="mgr.emp" value="' + esc(S.mgr.emp || '') + '" autocapitalize="characters"></label></div><label class="f">Designation<input type="text" data-set="mgr.desig" value="' + esc(S.mgr.desig) + '"></label>' : '') + '</div>';
  }
  if (pg === 'stores') {
    const allSt = [...new Set([...(S.storeOrder || []), ...Object.keys(S.stores), ...S.lines.map(l => l.store)])].sort(byStore);
    h += '<div class="card"><div class="pad col" style="gap:4px"><h3>My store order</h3><div class="note">Used everywhere when sort is "My order". Move stores up or down.</div></div>' +
      allSt.map((st, i) => '<div class="line row" style="flex-direction:row"><b style="flex:1">' + (i + 1) + '. ' + esc(st) + '</b><button class="xbtn" data-a="moveStore" data-v="' + esc(st) + '" data-d="-1"' + (i ? '' : ' disabled') + ' aria-label="Move up">' + ico('up', 18) + '</button><button class="xbtn" data-a="moveStore" data-v="' + esc(st) + '" data-d="1"' + (i < allSt.length - 1 ? '' : ' disabled') + ' aria-label="Move down">' + ico('down', 18) + '</button></div>').join('') + '</div>';
  { const tw = allSt, inAll = new Set(S.twAll || []);
    h += '<div class="card"><div class="pad col" style="gap:6px"><h3>Tower nicknames for remarks</h3><div class="note">Used in "Consolidated Request for …" remarks. CUIMS allows ' + RM_MAX + ' characters, so keep nicknames short. Tick the towers that make up <b>All Towers</b>.</div></div>' +
      tw.map(st => '<div class="line row" style="flex-direction:row;align-items:center;gap:10px"><span style="flex:1;min-width:0"><b style="font-size:14px">' + esc(st) + '</b></span><input type="text" data-twnick="' + esc(st) + '" value="' + esc((S.twNick || {})[st] || '') + '" placeholder="Nickname" maxlength="24" style="width:120px"><label class="chk" style="min-height:0;gap:6px;font-size:13px"><input type="checkbox" data-a="twAllT" data-v="' + esc(st) + '"' + (inAll.has(st) ? ' checked' : '') + '>All</label></div>').join('') +
      '<div class="pad col" style="gap:8px;border-top:1px solid #EEEAF6"><b style="font-size:14px">Tower groups</b><div class="note">When every tower of a group is picked, the remark writes the group name instead. Example: NC1 to NC6 → "NC1-6".</div>' + twGroupsHtml() + '<button class="btn" data-a="twgAdd">+ Add group</button></div>' +
      '<div class="pad col" style="gap:8px"><b style="font-size:14px">When I pick All Towers, the remark shows</b><div class="seg"><button data-a="twMode" data-v="all" class="' + (S.twMode !== 'names' ? 'on' : '') + '">Just "All Towers"</button><button data-a="twMode" data-v="names" class="' + (S.twMode === 'names' ? 'on' : '') + '">Every tower name</button></div>' +
      '<div class="consprev"><div class="note">Preview</div><div id="twAllPrev">' + twAllPrevHtml() + '</div></div></div></div>'; }
  const stores = Object.keys(S.stores).sort();
  h += '<div class="card"><div class="pad col" style="gap:4px"><h3>Stores and receivers</h3><div class="note">Store = exact CUIMS Project Area. Receiver = 6 digits; change anytime. ' + (S.areas.length ? S.areas.length + ' Project Areas known from CUIMS.' : 'Open CUIMS once to load the Project Area list.') + '</div></div>';
  stores.forEach(s => {
    const v = S.stores[s].rcv || ''; const bad = v && !validRcv(v);
    const known = !S.areas.length || S.areas.some(a => a.toUpperCase() === s);
    h += '<div class="line"><div class="row"><b>' + esc(s) + '</b><button class="btn sm ghost" data-a="rmStore" data-v="' + esc(s) + '">Remove</button></div>' + (known ? '' : '<div class="err">Not in the CUIMS Project Area list</div>') +
      '<div class="grid2"><input type="text" inputmode="numeric" maxlength="6" data-store-rcv="' + esc(s) + '" value="' + esc(v) + '" placeholder="6-digit receiver" class="mono' + (bad ? ' bad' : '') + '"><input type="text" data-store-name="' + esc(s) + '" value="' + esc(S.stores[s].rname || rname(v)) + '" placeholder="Receiver name"></div></div>';
  });
  h += '<div class="pad col"><input type="text" id="newStore" list="areaList" placeholder="Add store: type or pick Project Area" autocapitalize="characters">' + areaDatalist() + '<button class="btn" data-a="addStore">+ Add store</button></div></div>';
  }
  if (pg === 'fill') {
  h += '<div class="card pad col"><h3>Kitty mode (spy mode)</h3><label class="chk"><input type="checkbox" data-a="funToggle"' + (S.funMode ? ' checked' : '') + '> Hide all work behind Kitty while CUIMS runs</label><div class="note">For issues, returns, verify, linking serials and name checks. The CUIMS screen shows only a kitten game, with no words about stock or entries, and no notifications. Peek, Hide, errors and leaving need your fingerprint or phone PIN. When everything is done, Kitty waits until you tap Close the door and unlock.</div></div></div>';
  h += '<div class="card pad col"><h3>Auto submit</h3><label class="chk"><input type="checkbox" data-a="autoSubToggle"' + (S.autoSubmit ? ' checked' : '') + '> Tap SUBMIT automatically when the recheck matches 100%</label><div class="note">A 4-second countdown with a Stop button appears first. You can also switch this in the CUIMS bar.</div></div>';
  h += '<div class="card pad col"><h3>Filling</h3><label class="chk"><input type="checkbox" data-a="queueToggle"' + (S.queue ? ' checked' : '') + '> Queue mode: after each submit, fill the next request automatically</label></div>';
    h += queueBox();
  }
  if (pg === 'cloud') {
  h += '<div class="card pad col"><h3>Cloud backup (Google Drive + Sheet)</h3><label class="f">Apps Script web app URL<input type="text" data-set="sync.url" value="' + esc(S.sync.url) + '" placeholder="https://script.google.com/macros/s/…/exec"></label>' +
    '<div class="card pad col" style="gap:8px;background:var(--soft);box-shadow:none"><div class="row"><b>Paper photos</b><span class="note">' + allPaper().filter(x => x.p.cloud).length + ' of ' + allPaper().length + ' backed up</span></div><div class="note">Saved in your Drive folder "JV StoreOps backups / Paper photos / month", named by date, Request No and store. Full photo quality is kept.</div><button class="btn sm" data-a="photoSync" type="button"' + (S.sync.url ? '' : ' disabled') + '>Back up photos now</button></div>' +
    '<label class="f">Upload changes after</label>' + pickBtn('syncDelay', { title: 'Upload changes after', full: true, opts: [['0', 'Right away'], ['1', '1 minute'], ['5', '5 minutes'], ['15', '15 minutes'], ['30', '30 minutes'], ['60', '1 hour']], val: String(S.sync.delay != null ? S.sync.delay : 5), set: v => { S.sync.delay = parseFloat(v); writeLocal(); render(); } }) + '<div class="note">Everything is saved on the phone instantly. Cloud upload waits this long after a change (and always happens when you leave the app).</div>' +
    '<label class="chk"><input type="checkbox" data-a="syncAuto"' + (S.sync.auto ? ' checked' : '') + '> Back up automatically after changes</label>' +
    '<div class="note">' + (S.sync.at ? 'Last backup ' + fmtDT(S.sync.at) : 'Not backed up yet') + '</div>' +
    '<div class="grid2"><button class="btn" data-a="syncNow"' + (S.sync.url ? '' : ' disabled') + '>Back up now</button><button class="btn main" data-a="backups"' + (S.sync.url ? '' : ' disabled') + '>Manage backups</button></div></div>';
  }
  if (pg === 'data') {
  h += '<div class="card pad col"><h3>Downloads</h3><div class="grid2">' +
    [['expRequests', 'Requests register'], ['expEntries', 'Entries log'], ['expItems', 'Entry items'], ['expPendXlsx', 'Pending (Excel)'], ['expPendPdf', 'Pending (PDF)'], ['expStock', 'Stock now'], ['expReturns', 'Returns'], ['expAll', 'Full backup']].map(([a, l]) => '<button class="btn sm" data-a="' + a + '">' + l + '</button>').join('') +
    '</div><button class="btn sm ghost" data-a="template">Download data template</button></div>';
  h += '<div class="card pad col"><h3>Data</h3><div class="note">' + S.lines.length + ' request articles · ' + S.entries.length + ' issue entries · ' + S.returns.length + ' returns · ' + Object.keys(S.stock).length + ' stock items</div><button class="btn warn" data-a="wipe">Clear all data on this phone</button></div>';
  }
  if (pg === 'security') {
  h += '<div class="card pad col"><h3>Security</h3><label class="chk"><input type="checkbox" data-a="lockToggle"' + (INFO.lock ? ' checked' : '') + '> Fingerprint / PIN lock when opening</label></div>';
  }
  if (pg === 'app') {
  const ui2 = S.updateInfo;
  h += '<div class="card pad col" id="upd"><h3>App updates</h3><div class="note">Installed ' + esc(INFO.version || '–') + '. ' + (ui2 ? (ui2.newer ? 'New version ' + esc(ui2.tag) + ' is available.' : 'You have the latest version (checked ' + fmtDT(ui2.at) + ').') : '') + '</div>' +
    '<div class="grid2"><button class="btn" data-a="checkUpdate">Check now</button><button class="btn main" data-a="installUpdate"' + (ui2 && ui2.newer ? '' : ' disabled') + '>Install update</button></div>' +
    '<div class="note">Screens update by themselves from GitHub. If a new screen version misbehaves, switch to the built-in version.</div>' +
    '<div class="seg"><button data-a="mode" data-v="online" class="' + (INFO.mode !== 'bundled' ? 'on' : '') + '">Latest online</button><button data-a="mode" data-v="bundled" class="' + (INFO.mode === 'bundled' ? 'on' : '') + '">Built-in (rollback)</button></div></div>';
  }
  return h + '</fieldset></main>';
}

/* ---------------- exports ---------------- */
function saveBlobB64(b64, name, mime) {
  if (N) { const r = N.saveFile(b64, name, mime); if (r !== 'ok') toast('Could not save: ' + r); return; }
  const a = document.createElement('a'); a.href = 'data:' + mime + ';base64,' + b64; a.download = name; a.click();
}
const XMIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/* ---------------- JV Excel writer: styled .xlsx without any library ---------------- */
const XLW = (() => {
  const enc = s => new TextEncoder().encode(s);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  let CRCT = null;
  function crc32(b) { if (!CRCT) { CRCT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRCT[n] = c >>> 0; } }
    let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRCT[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) { // store-only zip
    const parts = [], cen = []; let off = 0;
    const u16 = n => [n & 255, (n >>> 8) & 255], u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    files.forEach(([name, data]) => { const nb = enc(name), d = typeof data === 'string' ? enc(data) : data, crc = crc32(d);
      const lh = [0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(nb.length), ...u16(0)];
      parts.push(new Uint8Array(lh), nb, d);
      cen.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
      off += lh.length + nb.length + d.length; });
    const cs = cen.reduce((n, a) => n + a.length, 0);
    const end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cs), ...u32(off), 0, 0]);
    const all = parts.concat(cen, [end]), out = new Uint8Array(all.reduce((n, a) => n + a.length, 0)); let p = 0; all.forEach(a => { out.set(a, p); p += a.length; }); return out;
  }
  function colL(i) { let s = ''; i++; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; }
  /* style registry */
  function Styles() {
    const fonts = ['<font><sz val="10"/><name val="Arial"/><family val="2"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], fmts = [], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], keys = {};
    const idx = (arr, x) => { let i = arr.indexOf(x); if (i < 0) { arr.push(x); i = arr.length - 1; } return i; };
    const hex = c => 'FF' + String(c || '000000').replace('#', '').toUpperCase();
    function id(s) { s = s || {}; const k = JSON.stringify(s); if (k in keys) return keys[k];
      const f = '<font>' + (s.b ? '<b/>' : '') + (s.i ? '<i/>' : '') + '<sz val="' + (s.sz || 10) + '"/><color rgb="' + hex(s.c || '14161A') + '"/><name val="Arial"/><family val="2"/></font>';
      const fi = s.bg ? '<fill><patternFill patternType="solid"><fgColor rgb="' + hex(s.bg) + '"/><bgColor indexed="64"/></patternFill></fill>' : null;
      const bd = s.bd ? '<border>' + ['left', 'right', 'top', 'bottom'].map(k => s.bd[k] ? '<' + k + ' style="' + s.bd[k][0] + '"><color rgb="' + hex(s.bd[k][1]) + '"/></' + k + '>' : '<' + k + '/>').join('') + '<diagonal/></border>' : null;
      let nf = 0; if (s.nf) { const j = fmts.indexOf(s.nf); nf = 164 + (j < 0 ? (fmts.push(s.nf) - 1) : j); }
      const al = s.h || s.v || s.wrap || s.ind ? '<alignment' + (s.h ? ' horizontal="' + s.h + '"' : '') + ' vertical="' + (s.v || 'center') + '"' + (s.wrap ? ' wrapText="1"' : '') + (s.ind ? ' indent="' + s.ind + '"' : '') + '/>' : '<alignment vertical="center"/>';
      const x = '<xf numFmtId="' + nf + '" fontId="' + idx(fonts, f) + '" fillId="' + (fi ? idx(fills, fi) : 0) + '" borderId="' + (bd ? idx(borders, bd) : 0) + '" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"' + (nf ? ' applyNumberFormat="1"' : '') + (s.unlock ? ' applyProtection="1"' : '') + '>' + al + (s.unlock ? '<protection locked="0"/>' : '') + '</xf>';
      xfs.push(x); return keys[k] = xfs.length - 1; }
    function xml() { return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      (fmts.length ? '<numFmts count="' + fmts.length + '">' + fmts.map((f, i) => '<numFmt numFmtId="' + (164 + i) + '" formatCode="' + esc(f) + '"/>').join('') + '</numFmts>' : '') +
      '<fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts><fills count="' + fills.length + '">' + fills.join('') + '</fills><borders count="' + borders.length + '">' + borders.join('') + '</borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'; }
    return { id, xml };
  }
  /* sheet: { name, widths:[chars], rows:[{h, cells:[{v,f,s}|null]}], merges:['A1:C1'], freeze: rowNumber (rows above stay), filter:'A9:H40', printTitle: rowNumber, landscape } */
  function sheetXml(sh, st) {
    let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
    x += '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>';
    x += '<sheetViews><sheetView workbookViewId="0" showGridLines="0">' + (sh.freeze ? '<pane ySplit="' + sh.freeze + '" topLeftCell="A' + (sh.freeze + 1) + '" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A' + (sh.freeze + 1) + '" sqref="A' + (sh.freeze + 1) + '"/>' : '') + '</sheetView></sheetViews>';
    x += '<sheetFormatPr defaultRowHeight="15"/><cols>' + sh.widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + Math.round(w * 100) / 100 + '" customWidth="1"/>').join('') + '</cols><sheetData>';
    sh.rows.forEach((r, ri) => { x += '<row r="' + (ri + 1) + '"' + (r.h ? ' ht="' + r.h + '" customHeight="1"' : '') + '>';
      (r.cells || []).forEach((c, ci) => { if (!c) return; const ref = colL(ci) + (ri + 1), s = c.s ? ' s="' + st.id(c.s) + '"' : '';
        if (c.f) x += '<c r="' + ref + '"' + s + '><f>' + esc(c.f) + '</f></c>';
        else if (c.v === '' || c.v == null) x += '<c r="' + ref + '"' + s + '/>';
        else if (typeof c.v === 'number' && isFinite(c.v)) x += '<c r="' + ref + '"' + s + '><v>' + c.v + '</v></c>';
        else x += '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(c.v) + '</t></is></c>'; });
      x += '</row>'; });
    x += '</sheetData>';
    if (sh.protect || (typeof S !== 'undefined' && S.rs && S.rs.xlLock !== false)) x += '<sheetProtection sheet="1" objects="1" scenarios="1" formatColumns="0" formatRows="0" sort="0" autoFilter="0"/>';
    if (sh.filter) x += '<autoFilter ref="' + sh.filter + '"/>';
    if (sh.merges && sh.merges.length) x += '<mergeCells count="' + sh.merges.length + '">' + sh.merges.map(m => '<mergeCell ref="' + m + '"/>').join('') + '</mergeCells>';
    x += '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="' + (sh.landscape ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="0"/>';
    x += '<headerFooter><oddFooter>&amp;R&amp;8Page &amp;P of &amp;N</oddFooter></headerFooter></worksheet>';
    return x;
  }
  function book(sheets) {
    const st = Styles(), used = {};
    sheets.forEach(sh => { let n = String(sh.name || 'Sheet').replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 31).trim() || 'Sheet', k = 2; while (used[n.toLowerCase()]) n = n.slice(0, 28) + ' ' + k++; used[n.toLowerCase()] = 1; sh.name = n; });
    const ws = sheets.map(sh => sheetXml(sh, st));
    const dn = []; sheets.forEach((sh, i) => { const q = "'" + sh.name.replace(/'/g, "''") + "'"; if (sh.filter) { const [a, b] = sh.filter.split(':'); dn.push('<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">' + esc(q + '!$' + a.replace(/(\d+)/, '\$$1') + ':$' + b.replace(/(\d+)/, '\$$1')) + '</definedName>'); }
      if (sh.printTitle) dn.push('<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">' + esc(q + '!$' + sh.printTitle + ':$' + sh.printTitle) + '</definedName>'); });
    const files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>' + sheets.map((s, i) => '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets>' + (dn.length ? '<definedNames>' + dn.join('') + '</definedNames>' : '') + '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', st.xml()]].concat(ws.map((x, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', x]));
    return zip(files);
  }
  function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  /* ---------- report sheet in the JV look ----------
     spec: { name, title, sub, when:[date, hrs], pills:[[label, value, color]], cols:[{head, align, num, w, total}], rows:[[values]], colorOf(rowIdx, colIdx, value) -> {c, b}, total:true, freeze:true, filter:true, stripe:true, bare:false, landscape } */
  const INK = '14161A', GR = '6B6F76', LN = 'D6D6DB', HD = '2C2E33', ALT = 'F9F9FA';
  function textLen(v) { return String(v == null ? '' : v).split('\n').reduce((m, l) => Math.max(m, l.length), 0); }
  function report(sp) {
    const C = sp.cols, n = C.length, rows = [], merges = [], R = sp.rows || [];
    const widths = C.map((c, i) => c.w || Math.min(46, Math.max(5, Math.ceil(c.head.length > 14 ? Math.max(c.head.length * 0.62, ...c.head.split(' ').map(w => w.length * 1.3)) : textLen(c.head) * 1.3) + 3, ...R.slice(0, 500).map(r => Math.ceil(textLen(r[i]) * (c.bold ? 1.18 : 1.05)) + 2))));
    const row = (cells, h) => { rows.push({ cells, h }); return rows.length; };
    if (!sp.bare) {
      const dc = n >= 3 ? 2 : 1, tc = Math.max(1, n - dc);
      row([{ v: sp.title || '', s: { b: 1, sz: 18 } }].concat(Array(tc - 1).fill(null), [{ v: (sp.when || [])[0] || '', s: { b: 1, sz: 12, h: 'right' } }]), 30);
      row([{ v: sp.sub || '', s: { sz: 10, c: GR } }].concat(Array(tc - 1).fill(null), [{ v: (sp.when || [])[1] || '', s: { sz: 10, c: GR, h: 'right' } }]), 17);
      if (tc > 1) { merges.push('A1:' + colL(tc - 1) + '1', 'A2:' + colL(tc - 1) + '2'); }
      if (dc > 1) { merges.push(colL(tc) + '1:' + colL(n - 1) + '1', colL(tc) + '2:' + colL(n - 1) + '2'); }
      row(Array.from({ length: n }, () => ({ v: '', s: { bd: { bottom: ['medium', INK] } } })), 6);
      const P = (sp.pills || []).filter(p => p);
      if (P.length) {
        row([], 8);
        const cum = [0]; widths.forEach(w => cum.push(cum[cum.length - 1] + w)); const tot = cum[n], np = Math.min(P.length, n), cuts = [0];
        for (let k = 1; k < np; k++) { const tgt = tot * k / np; let best = -1, bd = 1e9; for (let j = cuts[k - 1] + 1; j <= n - (np - k); j++) { const d = Math.abs(cum[j] - tgt); if (d < bd) { bd = d; best = j; } } cuts.push(best); }
        cuts.push(n); const G = []; for (let k = 0; k < np; k++) G.push(Array.from({ length: cuts[k + 1] - cuts[k] }, (_, q) => cuts[k] + q)); P.length = np;
        const lab = Array(n).fill(null), val = Array(n).fill(null), r1 = rows.length + 1, r2 = r1 + 1;
        G.forEach((g, k) => { const a = g[0], b = g[g.length - 1], p = P[k];
          g.forEach(ci => { const L = ci === a, Rr = ci === b; lab[ci] = { v: ci === a ? String(p[0]).toUpperCase() : '', s: { sz: 8, c: GR, ind: 1, v: 'bottom', bd: { top: ['thin', LN], left: L ? ['thin', LN] : 0, right: Rr ? ['thin', LN] : 0 } } };
            val[ci] = { v: ci === a ? (typeof p[1] === 'number' ? p[1] : String(p[1])) : '', s: { b: 1, sz: 14, c: p[2] || INK, ind: 1, h: 'left', nf: typeof p[1] === 'number' ? '#,##0' : 0, bd: { bottom: ['thin', LN], left: L ? ['thin', LN] : 0, right: Rr ? ['thin', LN] : 0 } } }; });
          if (b > a) merges.push(colL(a) + r1 + ':' + colL(b) + r1, colL(a) + r2 + ':' + colL(b) + r2); });
        row(lab, 17); row(val, 26);
      }
      row([], 10);
    }
    const hr = row(C.map(c => ({ v: c.head, s: { b: 1, c: 'FFFFFF', bg: HD, h: c.align || 'left', wrap: 1 } })), sp.bare ? 22 : 30);
    R.forEach((r, ri) => { const alt = sp.stripe !== false && ri % 2 === 1;
      row(C.map((c, ci) => { let v = r[ci]; if (v == null) v = ''; const k = sp.colorOf ? sp.colorOf(ri, ci, v) || {} : {};
        if (c.num && typeof v === 'string' && /^[+\-]?[\d,]+(\.\d+)?$/.test(v.trim()) && v.trim() !== '') v = Number(v.replace(/,/g, ''));
        const s = { c: k.c || INK, b: k.b || c.bold ? 1 : 0, h: c.align || (typeof v === 'number' ? 'right' : 'left'), bd: { bottom: ['thin', LN] }, wrap: String(v).indexOf('\n') >= 0 ? 1 : 0 };
        if (alt) s.bg = ALT; if (typeof v === 'number') { const dec = !Number.isInteger(v); s.nf = c.signed ? (dec ? '+#,##0.00;-#,##0.00;0' : '+#,##0;-#,##0;0') : dec ? '#,##0.00' : '#,##0'; }
        return { v, s }; })); });
    const last = rows.length;
    if (sp.total && R.length && C.some(c => c.total)) {
      const fi = C.findIndex(c => c.total), lab = Math.max(0, fi - 1);
      row(C.map((c, ci) => c.total ? { f: 'SUBTOTAL(9,' + colL(ci) + (hr + 1) + ':' + colL(ci) + last + ')', s: { b: 1, h: 'right', nf: R.some(r => { const x = Number(String(r[ci]).replace(/,/g, '')); return isFinite(x) && !Number.isInteger(x); }) ? '#,##0.00' : '#,##0', bd: { top: ['medium', INK] } } } : { v: ci === lab && fi > 0 ? 'Total' : '', s: { b: 1, h: 'right', bd: { top: ['medium', INK] } } }), 20);
    }
    return { name: sp.name || sp.title || 'Sheet', widths, rows, merges, freeze: sp.freeze !== false ? hr : 0, filter: sp.filter !== false && R.length ? 'A' + hr + ':' + colL(n - 1) + last : '', printTitle: hr, landscape: !!sp.landscape };
  }
  return { book, b64, report, colL };
})();

/* ---------- Excel look for every report (title, top boxes, columns, renames) ---------- */
const XL_PC = { Match: '1A8045', Excess: 'BF263B', Short: '2954BF', 'Not on Issue': 'B36B00', Ready: '1A8045' };
const XL_PC_CNT = Object.assign({}, XL_PC, { Excess: '2954BF', Short: 'BF263B' });
const xlPc = type => type === 'counts' || type === 'empResult' ? XL_PC_CNT : XL_PC;
const XL_TOT = /^(Items|Qty|Articles|Times|Issued|Pending|Rows)$/;
function xlNowWhen() { const n = new Date().toISOString(); return [mdy(n), hrs(n)]; }
function xlCols(p, D) {
  let L; if (p.xsame !== false) L = orderedCols(p, D).filter(c => colOn(p, c[0]));
  else { const q = { order: p.xorder || [], cols: p.xcols || {} }; L = orderedCols(q, D).filter(c => q.cols[c[0]] !== false); }
  const base = {}; D.cols.forEach(([k, l]) => base[k] = l);
  return L.map(([k]) => [k, (p.ren && p.ren[k] && p.ren[k].n) || base[k], base[k]]);
}
function xlPillsAll(type, D) {
  const A = (D.chips || []).map(([k, v]) => ({ id: k, l: k, v }));
  const by = {}; D.cols.forEach(([k, l]) => by[l] = k); const vals = k => D.rows.map(r => cellText(r[k], ', '));
  const has = l => A.some(a => a.l === l);
  if (by.Store && !has('Stores')) A.push({ id: 'Stores', l: 'Stores', v: new Set(vals(by.Store).filter(Boolean)).size, x: 1 });
  const sk = by['Slip No'] || by.Slips; if (sk && !has('Slips')) A.push({ id: 'Slips', l: 'Slips', v: vals(sk).flatMap(s => s.split(/,\s*|\n/)).filter(s => s && s !== '–').length, x: 1 });
  const rk = by['Serial No'] || by.Serials; if (rk) { const n = vals(rk).flatMap(s => s.split(/,\s*|\n/)).map(Number).filter(x => x > 0); if (n.length) A.push({ id: 'Serial range', l: 'Serial range', v: Math.min(...n) + '–' + Math.max(...n), x: 1 }); }
  const qk = by.Qty; if (qk && !has('Total qty')) A.push({ id: 'Total qty', l: 'Total qty', v: Math.round(D.rows.reduce((s, r) => s + (Number(r[qk]) || 0), 0) * 1000) / 1000, x: 1 });
  const xp = rptPref(type).xp || {}, o = xp.order || [], off = xp.off || {}, on = xp.on || {};
  return A.sort((a, b) => { const i = o.indexOf(a.id), j = o.indexOf(b.id); return (i < 0 ? 99 + A.indexOf(a) : i) - (j < 0 ? 99 + A.indexOf(b) : j); }).map(a => Object.assign(a, { on: a.x ? !!on[a.id] : !off[a.id] }));
}
function xlNumLike(v) { return typeof v === 'number' || (typeof v === 'string' && /^[+\-]?[\d,]*\d(\.\d+)?$/.test(v.trim())); }
function xlSpecFor(name, title, sub, pills, cols, rows, opt) {
  opt = opt || {}; const PC = opt.pc || XL_PC;
  const C = cols.map(([k, l, orig], ci) => { const vals = rows.map(r => r[ci]).filter(v => v !== '' && v != null && v !== '–' && v !== '-'), num = vals.length > 0 && vals.every(xlNumLike) && !/^(#|Request No|Slip No|Serial No|Serials|Slips|Return No|Against|Against Issue No|Emp code|Request No\.|Item code|Code)$/i.test(orig || l);
    const ol = orig || l; return { head: l, num, align: ol === '#' ? 'center' : /^(UOM|Time|Result|Status|Times)$/.test(ol) ? 'center' : num ? 'right' : 'left', bold: /^(Store|Item|Item Name)$/.test(ol), signed: /^(Variance|Difference)$/.test(ol), total: num && XL_TOT.test(ol) }; });
  const ri = cols.findIndex(c => /^(Result|Status)$/.test(c[2] || c[1])), vi = cols.findIndex(c => /^(Variance|Difference)$/.test(c[2] || c[1]));
  const colorOf = (r, ci, v) => { if (ci !== ri && ci !== vi) return null; const res = ri >= 0 ? String(rows[r][ri]) : ''; let k = Object.keys(PC).find(x => res.indexOf(x) === 0);
    if (!k && ci === vi) { const s = String(v).trim(); k = /^\+/.test(s) ? 'Excess' : /^-/.test(s) && s !== '-' ? 'Short' : null; } return k ? { c: PC[k], b: 1 } : null; };
  return { name, title, sub, when: xlNowWhen(), pills: pills.map(a => [a.l, a.v, PC[a.l] || null]), cols: C, rows, colorOf, total: opt.total !== false, freeze: opt.freeze !== false, filter: opt.filter !== false, stripe: opt.stripe !== false, landscape: !!opt.landscape, bare: !!opt.bare };
}
function xlPlainSheet(name, objs, opt) {
  opt = opt || {}; const R = objs.length ? objs : [{ Note: 'No data' }], K = Object.keys(R[0] || {});
  return XLW.report(xlSpecFor(name, opt.title || name, opt.sub == null ? (S.me.storeName || '') : opt.sub, [], K.map(k => [k, k, k]), R.map(r => K.map(k => cellText(r[k], ', '))), opt));
}
function xlSave(sheets, name) { saveBlobB64(XLW.b64(XLW.book(sheets)), name, XMIME); }
function xlReport(type) {
  const p = rptPref(type), D = reportDef(type), cols = xlCols(p, D), pills = xlPillsAll(type, D).filter(a => a.on);
  const title = p.xt || (rngOn(type) ? p.title.replace(/^Daily\s+/i, '') : p.title), sub = p.xs != null && p.xs !== '' ? p.xs : [p.sub, D.sub2].filter(Boolean).join(' · ');
  return XLW.report(xlSpecFor(REPORTS[type].name, title, sub, pills, cols, D.rows.map(r => cols.map(c => cellText(r[c[0]], ', '))), { total: p.xtot !== false, freeze: p.xfrz !== false, filter: p.xflt !== false, stripe: p.xstr !== false, landscape: p.orient === 'l', pc: xlPc(type) }));
}
function xlPreview(type) {
  const p = rptPref(type), D = reportDef(type), cols = xlCols(p, D), pills = xlPillsAll(type, D).filter(a => a.on), title = p.xt || p.title, sub = p.xs != null && p.xs !== '' ? p.xs : [p.sub, D.sub2].filter(Boolean).join(' · ');
  const rows = D.rows.slice(0, 6).map(r => cols.map(c => cellText(r[c[0]], ', ')));
  let h = '<div class="xlpv"><div class="xt"><b>' + esc(title) + '</b><span>' + esc(xlNowWhen()[0]) + '</span></div><div class="xs">' + esc(sub) + '</div><div class="xl"></div>';
  if (pills.length) h += '<div class="xp">' + pills.map(a => '<div><span>' + esc(String(a.l).toUpperCase()) + '</span><b style="color:#' + (xlPc(type)[a.l] || '14161A') + '">' + esc(String(typeof a.v === 'number' ? num(a.v) : a.v)) + '</b></div>').join('') + '</div>';
  h += '<div class="xw"><table><tr>' + cols.map(c => '<th>' + esc(c[1]) + '</th>').join('') + '</tr>' + rows.map((r, i) => '<tr' + (i % 2 && p.xstr !== false ? ' class="a"' : '') + '>' + r.map(v => '<td>' + esc(v) + '</td>').join('') + '</tr>').join('') + '</table></div>';
  return h + (D.rows.length > 6 ? '<div class="xm">… ' + D.rows.length + ' rows in all</div>' : '') + '</div>';
}
function shExcel(type) {
  const p = rptPref(type), D = reportDef(type), A = xlPillsAll(type, D), same = p.xsame !== false, cols = xlCols(p, D), ed = ui.sheet.ren;
  const allX = same ? orderedCols(p, D).filter(c => colOn(p, c[0])) : orderedCols({ order: p.xorder || [], cols: p.xcols || {} }, D), xc = p.xcols || {};
  const base = {}; D.cols.forEach(([k, l]) => base[k] = l); const nm = k => (p.ren && p.ren[k] && p.ren[k].n) || base[k];
  let h = '<div class="card pad col"><h3>Title</h3><label class="f">Title<input type="text" data-rp="xt" placeholder="' + esc(p.title) + '" value="' + esc(p.xt || '') + '"></label><label class="f">Subtitle<input type="text" data-rp="xs" placeholder="' + esc([p.sub, D.sub2].filter(Boolean).join(' · ')) + '" value="' + esc(p.xs || '') + '"></label><div class="note">Leave empty to use the same as the PDF.</div></div>';
  h += '<div class="card pad col" style="gap:8px"><div class="row"><h3>Top boxes</h3><span class="note">' + A.filter(a => a.on).length + ' of ' + A.length + ' on</span></div>' + (A.length ? A.map((a, i) => '<div class="xpl' + (a.on ? ' on' : '') + '"><label class="chk" style="flex:1;min-height:40px"><input type="checkbox" data-a="xPill" data-k="' + esc(a.id) + '"' + (a.on ? ' checked' : '') + '> <b>' + esc(a.l) + '</b></label><span class="note">' + esc(String(typeof a.v === 'number' ? num(a.v) : a.v)) + '</span>' +
    '<button class="xbtn" data-a="xPillMv" data-k="' + esc(a.id) + '" data-d="-1"' + (i ? '' : ' disabled') + ' aria-label="Move up">' + ico('up', 18) + '</button><button class="xbtn" data-a="xPillMv" data-k="' + esc(a.id) + '" data-d="1"' + (i < A.length - 1 ? '' : ' disabled') + ' aria-label="Move down">' + ico('down', 18) + '</button></div>').join('') : '<div class="note">This report has no boxes.</div>') + '</div>';
  h += '<div class="card" style="overflow:hidden"><div class="pad row"><h3>Columns</h3><span class="note">Tap a name to rename</span></div>' +
    '<label class="chk" style="padding:0 14px 8px"><input type="checkbox" data-a="xSame"' + (same ? ' checked' : '') + '> Same columns as PDF' + '</label>' +
    (same ? '<div class="note" style="padding:0 14px 8px">Tick and order them in the PDF tab, or turn this off to choose Excel columns on their own.</div>' : '') +
    allX.map(([k], i) => { const on = same || xc[k] !== false, rn = p.ren && p.ren[k];
      return '<div class="line" style="flex-direction:row;align-items:center;gap:8px;padding:8px 14px">' + (same ? '' : '<input type="checkbox" class="xck" data-a="xCol" data-k="' + esc(k) + '"' + (on ? ' checked' : '') + ' aria-label="Include">') +
        '<button class="xnm' + (on ? '' : ' off') + '" data-a="xRen" data-k="' + esc(k) + '"><b>' + esc(nm(k)) + ' ' + SV(NI.pen, 14) + '</b>' + (rn ? '<span>was “' + esc(base[k]) + '”' + (rn.pdf ? ' · PDF too' : '') + '</span>' : '') + '</button>' +
        (same ? '' : '<button class="xbtn" data-a="xColMv" data-k="' + esc(k) + '" data-d="-1"' + (i ? '' : ' disabled') + ' aria-label="Move up">' + ico('up', 18) + '</button><button class="xbtn" data-a="xColMv" data-k="' + esc(k) + '" data-d="1"' + (i < allX.length - 1 ? '' : ' disabled') + ' aria-label="Move down">' + ico('down', 18) + '</button>') + '</div>' +
        (ed === k ? '<div class="xren"><label class="f">Header in Excel<input type="text" id="xrenin" value="' + esc(nm(k)) + '"></label><label class="chk"><input type="checkbox" id="xrenpdf"' + (rn && rn.pdf ? ' checked' : '') + '> Use the same name in the PDF</label><div class="grid2"><button class="btn sm" data-a="xRenBack" data-k="' + esc(k) + '">Back to “' + esc(base[k]) + '”</button><button class="btn sm main" data-a="xRenSave" data-k="' + esc(k) + '">Save</button></div></div>' : ''); }).join('') + '</div>';
  const tg = (k, l, s) => '<label class="chk"><input type="checkbox" data-a="xTog" data-k="' + k + '"' + (p[k] !== false ? ' checked' : '') + '> ' + l + (s ? ' <span class="note">' + s + '</span>' : '') + '</label>';
  h += '<div class="card pad col" style="gap:4px"><h3>Sheet</h3>' + tg('xtot', 'Total row', cols.some(c => XL_TOT.test(c[2])) ? 'adds up ' + cols.filter(c => XL_TOT.test(c[2])).map(c => c[1]).join(', ') : '') + tg('xfrz', 'Keep header in view') + tg('xflt', 'Filter buttons') + tg('xstr', 'Shaded rows');
  if (type === 'issue' || type === 'ret') { const xm = p.xl || 'sum', ewN = xm === 'sum' ? 0 : entryWiseRows(type).length;
    h += '<div class="seg" style="margin-top:8px">' + XL_MODES.map(([k, l]) => '<button data-a="rpSet" data-k="xl" data-v="' + k + '" class="' + (xm === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div><div class="note">' +
      (xm === 'sum' ? 'One row for each ' + (type === 'issue' ? 'request' : 'return') + '.' : xm === 'entry' ? 'One row for every article on every ' + (type === 'issue' ? 'slip' : 'return') + ' · ' + ewN + ' rows.' : 'Two sheets in one file: Summary and Entry wise (' + ewN + ' rows).') + '</div>'; }
  h += '</div><div class="card pad col" style="gap:8px"><h3>Preview</h3>' + (D.rows.length && cols.length ? xlPreview(type) : '<div class="note">Nothing to show yet.</div>') + '</div>';
  h += '<div class="grid2"><button class="btn" data-a="xReset">Reset Excel layout</button><button class="btn main" data-a="rpXlsx"' + (D.rows.length && cols.length ? '' : ' disabled') + '>Download Excel</button></div>';
  return h;
}

function saveWb(sheets, name, opt) {
  try { xlSave(sheets.map(([n, rows]) => xlPlainSheet(n, rows, opt)), name); } catch (e) { toast('Could not make the Excel file.'); throw e; }
}
function rowsRequests() {
  return requests().map(r => {
    const iss = r.lines.filter(l => l.status === 'issued'), w = r.lines.filter(l => l.status === 'waiting');
    const slips = [...new Set(iss.flatMap(l => l.issued.map(x => x.slip)))];
    return { 'Request No': r.req, Store: r.store, 'Request date': fmtLong(r.date), Source: r.src === 'old' ? 'Earlier pending' : 'New', Articles: r.lines.length, Issued: iss.length, Pending: w.length,
      Status: !w.length ? 'Complete' : iss.length ? 'Partial ' + iss.length + ' of ' + r.lines.length : 'Pending', 'Slips used': slips.join(', ') };
  });
}
function rowsEntries(list) {
  return (list || S.entries).map(e => ({ Date: fmtLong(entryDate(e)), Time: entryTime(e), 'Slip No': e.slip, 'Serial No': e.serial || '', Store: e.store, 'Issued to': rcvLabel(e.rcv), 'Receiver name': e.rname || '',
    'Request Nos': e.reqs || [...new Set(e.items.map(i => i.req).filter(Boolean))].join(', '), Items: e.items.length, Remarks: e.remarks || '', 'Entered by': (e.by || {}).name || '', 'Emp code': (e.by || {}).emp || '', Type: e.kind === 'manual' ? 'Manual' : 'App' }));
}
function rowsItems() {
  const out = [];
  S.entries.forEach(e => e.items.forEach(i => out.push({ Date: fmtLong(entryDate(e)), 'Slip No': e.slip, 'Serial No': e.serial || '', Store: e.store, 'Request No': i.req || '', 'Item code': i.code, Item: i.name || itemName(i.code), Qty: Number(i.qty), UOM: i.uom || itemUom(i.code), Remark: i.remark || '' })));
  return out;
}
function rowsPending() {
  return S.lines.filter(isPending).sort((a, b) => a.store.localeCompare(b.store) || a.date.localeCompare(b.date))
    .map(l => ({ Store: l.store, 'Request No': l.req, 'Item code': l.code, Item: itemName(l.code), Qty: l.qty, UOM: itemUom(l.code), 'Requested on': fmtLong(l.date), 'Days pending': days(l.date), 'Earlier slips': [l.earlier, ...l.issued.map(x => x.slip)].filter(Boolean).join(', ') }));
}
function rowsStock() { return Object.entries(S.stock).map(([c, s]) => ({ 'Item code': c, Item: s.name, UOM: s.uom, 'Stock now': s.qty })); }
function rowsReturns() {
  const out = [];
  S.returns.forEach(r => r.items.forEach(i => out.push({ Date: fmtLong(r.date), Time: r.time, 'Return No': r.no, 'Against Issue No': r.against, 'Serial No': r.serial || '', Store: r.store, 'Returned by': rcvLabel(r.by), Name: r.byName || '', 'Item code': i.code, Item: i.name || itemName(i.code), Qty: Number(i.qty), UOM: i.uom || itemUom(i.code), 'Item remark': i.remark || '', Remarks: r.remarks || '', 'Entered by': (r.enteredBy || {}).name || '', 'Emp code': (r.enteredBy || {}).emp || '' })));
  return out;
}
function rowsAllLines() { return S.lines.map(l => ({ 'Request No': l.req, Store: l.store, 'Request date': fmtLong(l.date), 'Item code': l.code, Item: itemName(l.code), Qty: l.qty, Status: l.status, Source: l.src, Receiver: l.rcv || '', 'Issued in': l.issued.map(x => x.slip + (x.serial ? ' #' + x.serial : '')).join(', '), 'Earlier slips': l.earlier || '' })); }
function template() {
  saveWb([['New Requests', [{ 'Request No': 'EX-1201', Store: 'LC MESS', 'Request date': '12-10-2026', 'Item code': 'KM-187', Qty: 50, 'Receiver (optional)': '', 'Slip No (optional)': 'JV/920' }]],
    ['Old Pending', [{ 'Request No': 'EX-1150', Store: 'LC MESS', 'Request date': '09-10-2026', 'Item code': 'GR-887', 'Qty pending': 5, 'Earlier Slip Nos (optional)': 'JV/880' }]]], 'JV-Stock-Issue-template.xlsx', { bare: true, total: false });
}

/* ---------------- PDFs ---------------- */
let LOGO = null;
(function loadLogo() { try { const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(im, 0, 0, 128, 128); LOGO = c.toDataURL('image/png'); } catch (e) {} }; im.src = 'icon.png'; } catch (e) {} })();
let PDFMODE = 'share', PDFCAP = null;
function pdfRGB(a) { // any jsPDF colour argument form -> [r,g,b] 0..1
  if (a.length === 1 && Array.isArray(a[0])) a = a[0];
  if (typeof a[0] === 'string') { const h = a[0].replace('#', ''); if (/^[0-9a-f]{6}$/i.test(h)) return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255); return [0, 0, 0]; }
  const n = a.filter(x => typeof x === 'number'); if (!n.length) return [0, 0, 0]; const sc = n.some(x => x > 1) ? 255 : 1;
  return (n.length >= 3 ? n.slice(0, 3) : [n[0], n[0], n[0]]).map(x => x / sc); }
const pdfLum = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
function printify(doc) { // B&W printer: everything pure black, dark fills black, light fills white, no hairlines
  const T = doc.setTextColor.bind(doc), F = doc.setFillColor.bind(doc), D = doc.setDrawColor.bind(doc), L = doc.setLineWidth.bind(doc);
  doc.setTextColor = (...a) => { const c = pdfRGB(a); return pdfLum(c) > 0.8 ? T(255, 255, 255) : T(0, 0, 0); };
  doc.setFillColor = (...a) => { const c = pdfRGB(a); return pdfLum(c) < 0.45 ? F(0, 0, 0) : F(255, 255, 255); };
  doc.setDrawColor = () => D(0, 0, 0);
  doc.setLineWidth = w => L(Math.max(Number(w) || 0, 0.3));
  return doc; }
function pdfDoc(landscape) {
  if (!window.jspdf) { toast('PDF tools not loaded yet. Check internet and try again.'); return null; }
  const doc = new window.jspdf.jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  return PDFMODE === 'print' ? printify(doc) : doc;
}
const NAVY = [15, 23, 42], GOLD = [201, 162, 75], INK = [20, 22, 26];
function pdfHead(doc, title, sub, chips) {
  const W = doc.internal.pageSize.getWidth();
  doc.setFillColor(...NAVY); doc.rect(0, 0, W, 26, 'F');
  doc.setFillColor(...GOLD); doc.rect(0, 26, W, 1.2, 'F');
  let x = 12;
  if (LOGO) { try { doc.addImage(LOGO, 'PNG', 12, 5, 16, 16); x = 32; } catch (e) {} }
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.text(title, x, 12.5);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(201, 206, 214); doc.text(sub, x, 19);
  doc.setTextColor(...GOLD); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('JV STOCK ISSUE', W - 12, 12.5, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setTextColor(201, 206, 214); doc.text('Built by ' + (S.me.builder || S.me.name || 'JV'), W - 12, 19, { align: 'right' });
  let cx = 12; const cy = 32;
  doc.setFontSize(8.5);
  (chips || []).forEach(([k, v]) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); const kw = doc.getTextWidth(String(k).toUpperCase());
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); const vw = doc.getTextWidth(String(v));
    const w = kw + vw + 11;
    doc.setFillColor(247, 239, 217); doc.roundedRect(cx, cy, w, 8, 4, 4, 'F');
    doc.setTextColor(138, 106, 31); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.text(String(k).toUpperCase(), cx + 4, cy + 5.2);
    doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text(String(v), cx + 4 + kw + 3, cy + 5.4);
    cx += w + 3;
  });
  return cy + 13;
}
function pdfSign(doc, showMe, showMgr, sig) {
  if (showMe === undefined) showMe = true; if (showMgr === undefined) showMgr = S.mgr.on;
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  let y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 40) + 10;
  if (y + 30 > H - 13) { doc.addPage(); y = 20; }
  const box = (x, label, name, sub, img) => {
    doc.setDrawColor(232, 229, 223); doc.setFillColor(250, 249, 246); doc.roundedRect(x, y, 80, 28, 3, 3, 'FD');
    doc.setFontSize(8); doc.setTextColor(138, 106, 31); doc.setFont('helvetica', 'bold'); doc.text(label.toUpperCase(), x + 5, y + 6);
    if (img) drawSig(doc, img, x + 5, y + 7.4, 70, 9.4);
    doc.setDrawColor(180); doc.line(x + 5, y + 17, x + 75, y + 17);
    doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.text(name || ' ', x + 5, y + 22.5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(107, 111, 118); doc.text(sub || ' ', x + 5, y + 26.2);
  };
  if (showMe) box(12, 'Prepared & checked by', S.me.name || '', [S.me.emp, S.me.desig].filter(Boolean).join(' · '), sig);
  if (showMgr) box(showMe ? W - 92 : 12, 'Manager', S.mgr.name || '', [S.mgr.emp, S.mgr.desig].filter(Boolean).join(' · '));
}
function meSig(p) { return p && p.sign && p.dsign && S.me.signImg ? S.me.signImg : null; }
function drawSig(doc, img, x, y, maxW, maxH) { const wh = S.me.signWH || [3, 1], k = Math.min(maxW / wh[0], maxH / wh[1]); try { doc.addImage(img, 'PNG', x, y + maxH - wh[1] * k, wh[0] * k, wh[1] * k); } catch (e) {} }
function sigTrim(c) { const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0 || (x1 - x0) < 12 || (y1 - y0) < 6) return null; const pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(c.width - 1, x1 + pad); y1 = Math.min(c.height - 1, y1 + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.min(1, 700 / w, 240 / h), o = document.createElement('canvas'); o.width = Math.max(1, Math.round(w * k)); o.height = Math.max(1, Math.round(h * k));
  o.getContext('2d').drawImage(c, x0, y0, w, h, 0, 0, o.width, o.height); return { img: o.toDataURL('image/png'), wh: [o.width, o.height] }; }
function sigFromPhoto(img) { // remove paper background: ink = clearly darker than its local surroundings
  const k = Math.min(1, 1100 / Math.max(img.width, img.height)), W = Math.max(1, Math.round(img.width * k)), H = Math.max(1, Math.round(img.height * k));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
  const D = g.getImageData(0, 0, W, H), d = D.data, L = new Float32Array(W * H), I = new Float64Array((W + 1) * (H + 1));
  for (let i = 0; i < W * H; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  for (let y = 0; y < H; y++) { let r = 0; for (let x = 0; x < W; x++) { r += L[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + r; } }
  const R = Math.max(8, Math.round(Math.max(W, H) / 40));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const xa = Math.max(0, x - R), xb = Math.min(W, x + R + 1), ya = Math.max(0, y - R), yb = Math.min(H, y + R + 1);
    const bg = (I[yb * (W + 1) + xb] - I[ya * (W + 1) + xb] - I[yb * (W + 1) + xa] + I[ya * (W + 1) + xa]) / ((xb - xa) * (yb - ya)), i = y * W + x, dk = bg - L[i];
    const a = Math.max(0, Math.min(255, (dk - 22) * 7)); if (a < 30) { d[i * 4 + 3] = 0; continue; }
    d[i * 4] = Math.round(d[i * 4] * 0.55); d[i * 4 + 1] = Math.round(d[i * 4 + 1] * 0.55); d[i * 4 + 2] = Math.round(d[i * 4 + 2] * 0.62); d[i * 4 + 3] = a; }
  g.putImageData(D, 0, 0); return sigTrim(c); }
function signPick() { let i = document.getElementById('signIn'); if (!i) { i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.id = 'signIn'; i.className = 'hidden'; document.body.appendChild(i);
    i.addEventListener('change', () => { const f = i.files[0]; i.value = ''; if (!f) return; loader(true, 'Cleaning your signature'); const fr = new FileReader(), im = new Image();
      fr.onload = () => { im.onload = () => { let r = null; try { r = sigFromPhoto(im); } catch (e) {} loader(false); if (!r) { toast('Could not find a signature in that photo. Try a clear photo on white paper.'); return; }
        ui.sheet = { kind: 'signPrev', img: r.img, wh: r.wh, back: ui.sheet && ui.sheet.kind !== 'signPrev' && ui.sheet.kind !== 'signPad' ? ui.sheet : (ui.sheet && ui.sheet.back) }; renderSheet(); };
        im.onerror = () => { loader(false); toast('Could not open that photo.'); }; im.src = fr.result; }; fr.readAsDataURL(f); }); }
  i.click(); }
function shSignPad() { return '<div class="row"><h2>Draw your signature</h2><button class="btn sm ghost" data-a="sigBack">Close</button></div><div class="note">Sign with your finger inside the box, as you sign on paper.</div>' +
  '<canvas id="sigPad" style="width:100%;aspect-ratio:2.6/1;background:#fff;border:1.5px dashed #D9D6E3;border-radius:18px;touch-action:none;display:block"></canvas>' +
  '<div class="grid2"><button class="btn" data-a="sigClear">Clear</button><button class="btn main" data-a="sigSave">Save signature</button></div>'; }
function shSignPrev() { return '<div class="row"><h2>Your signature</h2><button class="btn sm ghost" data-a="sigBack">Close</button></div><div class="note">This is how it will look in your signature box. Background removed.</div>' +
  '<div style="background:#FAF9F6;border:1px solid #E8E5DF;border-radius:18px;padding:18px;display:flex;justify-content:center"><img src="' + ui.sheet.img + '" style="max-width:100%;max-height:120px"></div>' +
  '<div class="grid2"><button class="btn" data-a="signUpload">Try another photo</button><button class="btn main" data-a="sigUse">Use this signature</button></div>'; }
function sigPadInit() { const c = document.getElementById('sigPad'); if (!c || c._on) return; c._on = 1; const r = c.getBoundingClientRect(), dpr = Math.max(2, window.devicePixelRatio || 1);
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); const g = c.getContext('2d'); g.scale(dpr, dpr); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#16213E'; g.lineWidth = 2.6;
  let last = null; const pt = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  c.addEventListener('pointerdown', e => { e.preventDefault(); c.setPointerCapture(e.pointerId); last = pt(e); g.beginPath(); g.arc(last[0], last[1], 1.2, 0, 7); g.fillStyle = '#16213E'; g.fill(); c._ink = 1; });
  c.addEventListener('pointermove', e => { if (!last) return; e.preventDefault(); const q = pt(e); g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(q[0], q[1]); g.stroke(); last = q; });
  const up = () => { last = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); }
function signBox() { const has = !!S.me.signImg;
  return '<div class="card pad col" style="gap:10px"><h3>My digital signature</h3><div class="note">Used only in your own signature box, and only on a PDF where you tick “Digitally sign my box”. Employee and manager boxes are never signed with it.</div>' +
    (has ? '<div style="background:#FAF9F6;border:1px solid #E8E5DF;border-radius:18px;padding:16px;display:flex;justify-content:center"><img src="' + S.me.signImg + '" style="max-width:100%;max-height:90px"></div>' : '') +
    '<div class="grid2"><button class="btn" data-a="signDraw">' + (has ? 'Draw again' : 'Draw signature') + '</button><button class="btn" data-a="signUpload">' + (has ? 'New photo' : 'Upload photo') + '</button></div>' +
    (has ? '<button class="btn danger-t" data-a="signDel">Remove my signature</button>' : '') + '</div>'; }
function pdfFoot(doc, label) {
  const n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i); doc.setDrawColor(...GOLD); doc.setLineWidth(0.4); doc.line(12, H - 11, W - 12, H - 11);
    doc.setFontSize(7.5); doc.setTextColor(107, 111, 118);
    doc.text('JV StoreOps · ' + label + ' · ' + (S.me.storeName || '') + ' · generated ' + fmtDT(new Date().toISOString()), 12, H - 6.5);
    doc.text('Page ' + i + ' of ' + n, W - 12, H - 6.5, { align: 'right' });
  }
}
function pdfSave(doc, name) { if (PDFCAP) { const f = PDFCAP; PDFCAP = null; f(doc); return; } if (PDFMODE === 'print') name = String(name).replace(/\.pdf$/i, '') + '-print.pdf'; saveBlobB64(doc.output('datauristring').split(',')[1], name, 'application/pdf'); }
const TSTYLE = { headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold', fontSize: 8.5, cellPadding: { top: 2.2, bottom: 2.2, left: 1.8, right: 1.8 }, valign: 'middle' }, styles: { fontSize: 8.5, cellPadding: { top: 1.6, bottom: 1.6, left: 1.8, right: 1.8 }, lineColor: [232, 229, 223], lineWidth: 0.2, textColor: INK, valign: 'middle' }, alternateRowStyles: { fillColor: [250, 249, 246] }, margin: { left: 12, right: 12 } };
function issueGroups(list) {
  const G = new Map();
  list.forEach(e => {
    const reqs = [...new Set(e.items.map(i => i.req).filter(Boolean))];
    const keys = reqs.length ? reqs : (e.reqs ? e.reqs.split(/\s*,\s*/).filter(Boolean) : ['—' + e.slip]);
    keys.forEach(k => {
      if (!G.has(k)) G.set(k, { req: k.startsWith('—') ? '' : k, store: e.store, to: new Set(), slips: [], items: [], remarks: new Set(), by: new Set(), date: entryDate(e) });
      const g = G.get(k);
      g.to.add(rcvLabel(e.rcv) + (e.rname ? ' ' + e.rname : ''));
      g.slips.push({ slip: e.slip, serial: e.serial || '', time: entryTime(e) });
      e.items.filter(i => !reqs.length || i.req === k).forEach(i => g.items.push(Object.assign({ slip: e.slip }, i)));
      g.count = (g.count || 0) + (e.items.length ? e.items.filter(i => !reqs.length || i.req === k).length : (Number(e.count) || 0));
      if (e.remarks) g.remarks.add(e.remarks); if (e.kind === 'manual') g.remarks.add('Manual');
      if ((e.by || {}).name) g.by.add(e.by.name + (e.by.emp ? ' (' + e.by.emp + ')' : ''));
    });
  });
  return [...G.values()].sort((a, b) => byStore(a.store, b.store) || a.req.localeCompare(b.req, undefined, { numeric: true }));
}
function pdfIssue() {
  const d = ui.reg.date, list = S.entries.filter(e => entryDate(e) === d);
  const doc = pdfDoc(true); if (!doc) return;
  const G = issueGroups(list);
  const items = list.reduce((s, e) => s + e.items.length, 0);
  const y0 = pdfHead(doc, 'Daily Issue Register', (S.me.storeName || 'Store') + ' · Issue · Department · Offline · HOSTEL MESS (GA)', [['Date', fmtLong(d)], ['Requests', G.length], ['Slips', list.length], ['Items', items]]);
  doc.autoTable(Object.assign({}, TSTYLE, { startY: y0,
    head: [['#', 'Request No', 'Store', 'Issued to', 'Slip No', 'Serial No', 'Time', 'Items', 'Remarks', 'Entered by']],
    body: G.map((g, i) => [i + 1, g.req || '–', g.store, [...g.to].join('\n'), g.slips.map(x => x.slip).join('\n'), g.slips.map(x => x.serial || '______').join('\n'), g.slips.map(x => x.time).join('\n'), g.items.length, [...g.remarks].join(', ') || '–', [...g.by].join('\n')]),
    columnStyles: { 0: { cellWidth: 8, halign: 'center' }, 1: { fontStyle: 'bold' }, 2: { fontStyle: 'bold' }, 4: { textColor: [30, 58, 138], fontStyle: 'bold' }, 5: { textColor: [11, 94, 61], fontStyle: 'bold' }, 7: { halign: 'center' } } }));
  if (ui.reg.items) G.forEach(g => {
    doc.autoTable(Object.assign({}, TSTYLE, { startY: doc.lastAutoTable.finalY + 6, headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
      head: [[{ content: 'Request ' + (g.req || '–') + '   ·   ' + g.store + '   ·   ' + [...g.to].join(', ') + '   ·   Slips ' + g.slips.map(x => x.slip + (x.serial ? ' #' + x.serial : '')).join(', '), colSpan: 7 }], ['S.No', 'Slip No', 'Item code', 'Item', 'UOM', 'Qty', 'Item remarks']],
      body: g.items.map((x, i) => [i + 1, x.slip, x.code, x.name || itemName(x.code), x.uom || itemUom(x.code), num(x.qty), x.remark || '–']) }));
  });
  pdfSign(doc); pdfFoot(doc, 'Issue Register'); pdfSave(doc, 'Issue-Register-' + d + '.pdf');
}
function pdfReturn() {
  const d = ui.reg.date, list = S.returns.filter(x => x.date === d).sort((a, b) => byStore(a.store, b.store) || (a.time || '').localeCompare(b.time || ''));
  const doc = pdfDoc(false); if (!doc) return;
  const items = list.reduce((s, r) => s + r.items.length, 0);
  const y0 = pdfHead(doc, 'Daily Return Register', (S.me.storeName || 'Store') + ' · Return · Department · Against Issue No 1111', [['Date', fmtLong(d)], ['Returns', list.length], ['Items', items]]);
  doc.autoTable(Object.assign({}, TSTYLE, { startY: y0,
    head: [['#', 'Return No', 'Store', 'Returned by', 'Date & time', 'Against', 'Serial No', 'Items', 'Entered by']],
    body: list.map((r, i) => [i + 1, r.no, r.store, rcvLabel(r.by) + (r.byName ? '\n' + r.byName : ''), fmtShort(r.date) + ' ' + (r.time || ''), r.against, r.serial || '______', r.items.length, ((r.enteredBy || {}).name || '') + ((r.enteredBy || {}).emp ? '\n' + r.enteredBy.emp : '')]),
    columnStyles: { 0: { cellWidth: 8, halign: 'center' }, 1: { fontStyle: 'bold' }, 2: { fontStyle: 'bold' }, 6: { textColor: [11, 94, 61], fontStyle: 'bold' }, 7: { halign: 'center' } } }));
  list.forEach(r => {
    doc.autoTable(Object.assign({}, TSTYLE, { startY: doc.lastAutoTable.finalY + 6, headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
      head: [[{ content: r.no + '   ·   ' + r.store + '   ·   Returned by ' + rcvLabel(r.by) + '   ·   Serial ' + (r.serial || '____') + (r.remarks ? '   ·   ' + r.remarks : ''), colSpan: 6 }], ['S.No', 'Item code', 'Item', 'UOM', 'Qty', 'Item remarks']],
      body: r.items.map((x, i) => [i + 1, x.code, x.name || itemName(x.code), x.uom || itemUom(x.code), num(x.qty), x.remark || '–']) }));
  });
  pdfSign(doc); pdfFoot(doc, 'Return Register'); pdfSave(doc, 'Return-Register-' + d + '.pdf');
}
function pdfPending() {
  const rows = rowsPending(); const doc = pdfDoc(true); if (!doc) return;
  const stores = new Set(rows.map(r => r.Store)).size;
  const y0 = pdfHead(doc, 'Pending Report', (S.me.storeName || 'Store') + ' · articles waiting for stock', [['Date', fmtLong(today())], ['Stores', stores], ['Articles', rows.length]]);
  doc.autoTable(Object.assign({}, TSTYLE, { startY: y0,
    head: [['Store', 'Request No', 'Item code', 'Item', 'Qty', 'UOM', 'Requested on', 'Days', 'Earlier slips']],
    body: rows.sort((a, b) => byStore(a.Store, b.Store)).map(r => [r.Store, r['Request No'], r['Item code'], r.Item, r.Qty, r.UOM, r['Requested on'], r['Days pending'], r['Earlier slips']]),
    columnStyles: { 0: { fontStyle: 'bold' }, 7: { halign: 'center', textColor: [142, 27, 42], fontStyle: 'bold' } } }));
  pdfSign(doc); pdfFoot(doc, 'Pending'); pdfSave(doc, 'Pending-' + today() + '.pdf');
}

/* ---------------- tasks ---------------- */
const BUILTIN_TASKS = [
  ['count', 'Daily Count Cycle', 'Count your list · any time, many times'],
  ['stock', 'Upload fresh stock', 'CUIMS stock report'],
  ['requests', "Upload today's requests", 'Requests sheet'],
  ['backup', 'Cloud backup', 'Back up to Google Drive']
];
function taskList() { return BUILTIN_TASKS.concat((S.customTasks || []).map(t => [t.id, t.title, 'Your task'])); }
function autoDone(id, d) {
  if (id === 'count') return (S.counts || []).some(c => c.date === d && c.status === 'done');
  if (id === 'stock') return !!(S.stockAt && isoOf(new Date(S.stockAt)) === d);
  if (id === 'requests') return S.lines.some(l => l.date === d);
  if (id === 'backup') return !!(S.sync.at && isoOf(new Date(S.sync.at)) === d);
  return false;
}
function taskStatus(id, d) {
  const m = ((S.taskLog || {})[d] || {})[id];
  if (m && m.status === 'done') return 'done';
  if (m && m.status === 'skip') return 'skip';
  if (autoDone(id, d)) return 'done';
  return d < today() ? 'notdone' : 'pending';
}
const TSTAT = { done: ['Done', 'c-ok'], pending: ['Pending', 'c-gd'], notdone: ['Not done', 'c-no'], skip: ['Skipped', 'c-gy'] };
function tasksCard() {
  const d = today(), L = taskList();
  const done = L.filter(t => taskStatus(t[0], d) === 'done').length;
  const open = !!(S.uiPrefs || {}).tasksOpen;
  let h = '<div class="card taskcard" style="overflow:hidden"><div class="row" style="padding:14px 12px 10px 18px"><button class="tmain thead" data-a="tasksTog" aria-expanded="' + open + '"><b class="ttl">Today\'s tasks</b><span>' + done + ' of ' + L.length + ' done' + (done === L.length ? ' · all clear' : '') + '</span></button><button class="btn sm ghost" data-a="taskLog">Log</button><button class="xbtn" data-a="tasksTog" aria-label="' + (open ? 'Collapse' : 'Expand') + ' tasks">' + ico(open ? 'up' : 'down', 18) + '</button></div>';
  h += '<div class="bar" style="margin:0 18px ' + (open ? '6px' : '16px') + '"><div style="width:' + Math.round(done / L.length * 100) + '%;background:linear-gradient(90deg,#10B981,#34D399)"></div></div>';
  if (!open) return h + '</div>';
  L.forEach(([id, title, sub]) => {
    const st = taskStatus(id, d);
    h += '<div class="line" style="flex-direction:row;align-items:center;gap:12px"><button class="tcheck' + (st === 'done' ? ' on' : '') + '" data-a="taskTog" data-v="' + esc(id) + '" aria-label="Mark ' + esc(title) + ' done">' + (st === 'done' ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : '') + '</button>' +
      '<button class="tmain" data-a="taskOpen" data-v="' + esc(id) + '"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></button>' + pill(TSTAT[st][0], TSTAT[st][1]) + '</div>';
  });
  return h + '</div>';
}
function vTaskLog() {
  const L = taskList();
  const daysSet = new Set(Object.keys(S.taskLog || {})); (S.counts || []).forEach(c => daysSet.add(c.date)); daysSet.add(today());
  const ds = [...daysSet].sort().reverse().slice(0, 60);
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Task log</h1><div class="sub">Every day, every task: done, pending or not done.</div></div></header><main>';
  h += '<div class="card pad col"><b>Add your own daily task</b><div class="grid2"><input type="text" data-tk="new" value="' + esc(ui.newTask || '') + '" placeholder="e.g. Check expiry dates"><button class="btn" data-a="taskAdd">Add task</button></div>' +
    ((S.customTasks || []).length ? (S.customTasks.map(t => '<div class="row" style="padding:4px 0"><span>' + esc(t.title) + '</span><button class="xbtn" data-a="taskDel" data-v="' + esc(t.id) + '" aria-label="Delete task">' + ico('x', 16) + '</button></div>').join('')) : '') + '</div>';
  ds.forEach(d => {
    const done = L.filter(t => taskStatus(t[0], d) === 'done').length;
    h += '<div class="card" style="overflow:hidden"><div class="pad row" style="padding-bottom:6px"><b>' + fmtLong(d) + (d === today() ? ' · Today' : '') + '</b>' + pill(done + ' of ' + L.length, done === L.length ? 'c-ok' : d < today() ? 'c-no' : 'c-gd') + '</div>' +
      L.map(([id, title]) => { const st = taskStatus(id, d), m = ((S.taskLog || {})[d] || {})[id];
        return '<div class="line" style="flex-direction:row;align-items:center;justify-content:space-between;padding:10px 18px"><span>' + esc(title) + (m && m.at ? '<div class="meta"><span>' + fmtDT(m.at) + (m.by ? ' · ' + esc(m.by) : '') + '</span></div>' : '') + '</span>' + pill(TSTAT[st][0], TSTAT[st][1]) + '</div>'; }).join('') + '</div>';
  });
  return h + '</main>';
}

/* ---------------- Daily Count Cycle ---------------- */
function seededPick(arr, n, seed) {
  let x = 0; for (const ch of seed) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
  const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}
const COUNT_EXCL = { prefixes: ['VEG-'], words: ['CYLINDER', 'LPG', 'GAS', 'MILK', 'CURD', 'DAHI', 'PANEER', 'BUTTER', 'CHEESE', 'CREAM', 'GHEE', 'YOGURT', 'YOGHURT', 'KHOYA', 'LASSI', 'CHAACH', 'CHHACH'] };
function countExcl() { S.countExcl = S.countExcl || JSON.parse(JSON.stringify(COUNT_EXCL)); return S.countExcl; }
function excluded(code) {
  const ex = countExcl(), c = String(code).toUpperCase(), n = String((S.stock[code] || {}).name || '').toUpperCase();
  return ex.prefixes.some(p => p && c.startsWith(p.toUpperCase())) || ex.words.some(w => w && new RegExp('\\b' + w.toUpperCase().replace(/[^A-Z0-9 ]/g, '') + '\\b').test(n));
}
function lateWhen(l, c) { // 'late' = entered after lock, 'maybe' = entered after the count was started (old data, time unknown), '' = before
  if (l.at) return String(l.at) > String(c.doneAt || '') ? 'late' : '';
  if (c.lineMax != null) return Number(l.id) > c.lineMax ? 'late' : '';
  return Number(l.id) > Number(c.id) ? 'maybe' : ''; }
function lateCands(c) { const codes = new Set(c.items.map(i => i.code)), used = new Set(((c.late || {}).ids || []).map(String));
  return S.lines.filter(l => codes.has(l.code) && l.status !== 'dropped' && !used.has(String(l.id)) && String(l.date || '') <= String(c.date || '9') && lateWhen(l, c))
    .sort((a, b) => Number(a.id) - Number(b.id)); }
const reqN = v => String(v == null ? '' : v).trim().toUpperCase().replace(/^0+(?=\d)/, '');
function lateManLines(c, nos) { const codes = new Set(c.items.map(i => i.code)), used = new Set(((c.late || {}).ids || []).map(String)), want = new Set((nos || []).map(reqN));
  return S.lines.filter(l => want.has(reqN(l.req)) && codes.has(l.code) && l.status !== 'dropped' && !used.has(String(l.id))); }
function lateGroups(c, man) { const G = {}; const auto = lateCands(c), ids = new Set(auto.map(l => String(l.id)));
  lateManLines(c, man).forEach(l => { if (ids.has(String(l.id))) return; const k = [l.req || '', l.store || '', l.date || ''].join('|'); (G[k] = G[k] || { k, req: l.req, store: l.store, date: l.date, at: l.at, man: true, L: [] }).L.push(l); });
  auto.forEach(l => { const k = [l.req || '', l.store || '', l.date || ''].join('|'); (G[k] = G[k] || { k, req: l.req, store: l.store, date: l.date, at: l.at, maybe: lateWhen(l, c) === 'maybe', L: [] }).L.push(l); }); return Object.values(G); }
function lateApply(c, ids) { const L = S.lines.filter(l => ids.includes(String(l.id))); if (!L.length) return 0; c.late = c.late || { ids: [], at: '' };
  L.forEach(l => { const i = c.items.find(x => x.code === l.code); if (!i) return; const q = Number(l.qty) || 0; i.pendSys = Math.round(((Number(i.pendSys) || 0) + q) * 1000) / 1000; i.lateQty = Math.round(((Number(i.lateQty) || 0) + q) * 1000) / 1000; i.adjV = 1; c.late.ids.push(String(l.id)); i.remark = countRemark(i, false); });
  c.late.at = new Date().toISOString(); c.late.by = meTag(); c.late.reqs = new Set(c.late.ids.map(id => { const l = S.lines.find(x => String(x.id) === id); return l ? [l.req, l.store, l.date].join('|') : id; })).size; return L.length; }
function lateUndo(c) { if (!c.late) return; c.items.forEach(i => { if (i.lateQty) { i.pendSys = Math.round(((Number(i.pendSys) || 0) - i.lateQty) * 1000) / 1000; delete i.lateQty; i.remark = countRemark(i, false); } }); delete c.late; }
function countLocked(c) { return c && (c.status === 'done' || c.status === 'old'); }
function countRetire() {
  S.counts = S.counts || []; let ch = false;
  S.counts = S.counts.filter(c => {
    if ((c.status === 'open' || c.status === 'draft') && c.mode !== 'fixed' && c.mode !== 'emp') {
      const has = c.items.some(i => (i.physical !== '' && i.physical != null) || (i.variants && i.variants.length));
      ch = true; if (!has) return false; c.status = 'old';
    }
    return true;
  });
  if (ch) save(true);
}
function countDraft() { countRetire(); return S.counts.filter(c => (c.status === 'open' || c.status === 'draft') && c.mode === 'fixed').sort((a, b) => String(b.startedAt || b.date).localeCompare(String(a.startedAt || a.date)))[0] || null; }
function todayCount() { return countDraft(); }
function countSaved() { return (S.counts || []).filter(c => c.status === 'done' && c.mode !== 'emp').sort((a, b) => String(b.doneAt || b.date).localeCompare(String(a.doneAt || a.date))); }
function countPick() {
  S.countMode = 'fixed';
  S.countList = (S.countList || []).map(countKey); const L = S.countList.filter(k => S.stock[k]);
  if (!L.length) { ui.clWhy = (S.countList || []).length ? 'none' : 'empty'; return null; }
  const per = Math.max(0, parseInt(S.countPerDay, 10) || 0); let pick = L;
  if (per && per < L.length) { const done = countSaved().filter(x => x.mode === 'fixed').length; const st = (done * per) % L.length; pick = L.slice(st).concat(L.slice(0, st)).slice(0, per); }
  return pick;
}
function lastCounted(code) {
  for (const c of countSaved()) { const it = c.items.find(i => i.code === code && i.physical !== '' && i.physical != null); if (it) return it; }
  return null;
}
function newCount(from) {
  const pick = countPick(); if (!pick) return null;
  const src = from && from !== 'recent' && from !== 'blank' ? (S.counts || []).find(x => String(x.id) === String(from)) : null;
  const c = { id: nid(), date: today(), status: 'draft', mode: 'fixed', inclHold: !!(S.cntHold || {}).own, listSig: countListSig(), startedAt: new Date().toISOString(), by: meTag(), stockAt: S.stockAt, fill: src ? 'copy' : from === 'recent' ? 'recent' : from === 'batches' ? 'batches' : 'blank', from: src ? src.id : null,
    items: pick.map(k => { const it = { code: k, name: S.stock[k].name, uom: S.stock[k].uom, system: S.stock[k].qty, physical: '' };
      const o = src ? src.items.find(i => i.code === k) : from === 'recent' ? lastCounted(k) : null;
      if (o) { it.physical = o.physical == null ? '' : o.physical; if (o.variants && o.variants.length) it.variants = JSON.parse(JSON.stringify(o.variants)); }
      if (from === 'batches') { const B = copyBatchesFor(k, null); if (B.length) it.variants = B; }
      return it; }) };
  if (src) src.items.forEach(o => { if (!c.items.some(i => i.code === o.code) && S.stock[o.code]) c.items.push({ code: o.code, name: S.stock[o.code].name, uom: S.stock[o.code].uom, system: S.stock[o.code].qty, physical: o.physical, variants: o.variants ? JSON.parse(JSON.stringify(o.variants)) : undefined }); });
  S.counts = S.counts || []; S.counts.push(c); save(); return c;
}
function countLive(c) {
  if (!c || countLocked(c)) return;
  c.items.forEach(i => { const st = S.stock[i.code]; if (st) { i.system = st.qty; i.name = st.name; i.uom = st.uom; } });
  c.stockAt = S.stockAt;
}
function openCountCycle() {
  ui.drawer = false; ui.clWhy = null;
  const d = countDraft();
  if (d) { ui.countId = d.id; ui.view = 'count'; } else ui.view = 'countStart';
  render(); window.scrollTo(0, 0);
}
function countPend(code, c) { c = c || curCount(); const inc = !!(c && c.inclHold); const L = S.lines.filter(l => l.code === code && l.status === 'waiting' && (inc || !S.hold[l.id])); return { L, qty: Math.round(L.reduce((n, l) => n + (Number(l.qty) || 0), 0) * 1000) / 1000 }; }
function countRetPend(code) { const L = []; (S.returns || []).forEach(r => { if (r.serial) return; (r.items || []).forEach(i => { if (i.code === code && Number(i.qty) > 0) L.push({ r, qty: Number(i.qty) }); }); });
  return { L, qty: Math.round(L.reduce((t, x) => t + x.qty, 0) * 1000) / 1000 }; }
function countPendOpen(c) { return c.items.map((i, idx) => ({ i, idx, P: countPend(i.code, c) })).filter(x => x.P.L.length && !x.i.pendKeep); }
function countRemark(i, live) {
  const sysQ = live ? ((i.pend && i.pend.sys === false) ? 0 : countPend(i.code).qty) : (Number(i.pendSys) || 0), u = i.uom || '', out = [];
  if (sysQ > 0) out.push(num(sysQ) + ' ' + u + ' pending in system');
  const pq = i.pend && i.pend.phys ? Number(i.pend.physQty) || 0 : 0; if (pq > 0) out.push(num(pq) + ' ' + u + ' pending physically');
  const gq = i.pend && i.pend.grn ? Number(i.pend.grnQty) || 0 : 0; if (gq > 0) out.push(num(gq) + ' ' + u + ' GRN pending');
  const rq = live ? ((i.pend && i.pend.ret === false) ? 0 : countRetPend(i.code).qty) : (Number(i.pendRet) || 0); if (rq > 0) out.push(num(rq) + ' ' + u + ' return pending in system');
  if (String(i.rem || '').trim()) out.push(String(i.rem).trim());
  return out.join(' · ');
}
function countRemBox(i, idx, open) {
  if (!open) { const r = i.remark != null ? i.remark : countRemark(i, true); return r ? '<div class="note" style="margin-top:4px">' + esc(r) + '</div>' : ''; }
  const c = curCount(), ex = !!(ui.adjOpen || {})[i.code], chips = adjChips(i, c), rem = String(i.rem || '').trim();
  let h = '<div class="adjbar">' + chips + (rem && !ex ? '<span class="ach">' + IPEN + ' ' + esc(rem.length > 22 ? rem.slice(0, 22) + '…' : rem) + '</span>' : '') +
    '<span class="adjbtns"><button class="lnk" data-a="adjTog" data-v="' + esc(i.code) + '">' + (ex ? 'Done' : 'Adjust') + '</button>' + '' + '</span></div>';
  if (!ex) return h;
  const P = countPend(i.code), pd = i.pend || {}, u = esc(i.uom || ''), sysOn = P.qty > 0 && pd.sys !== false;
  const q = (k, val) => '<input class="adjin" type="number" inputmode="decimal" data-' + k + '="' + idx + '" value="' + esc(val || '') + '" placeholder="Qty">';
  const row = (on, sign, label, mid, act, dis) => '<div class="adjrow' + (on ? ' on' : '') + (dis ? ' dis' : '') + '"><span class="adjic ' + (sign === '−' ? 'm' : 'p') + '">' + sign + '</span><span class="adjt">' + label + '</span>' + (mid || '') +
    (dis ? '' : '<button class="sw' + (on ? ' on' : '') + '" data-a="' + act + '" data-v="' + idx + '" aria-label="' + label + '"></button>') + '</div>';
  h += '<div class="adj">' +
    row(sysOn, '−', 'Pending in system', P.qty > 0 ? '<span class="adjv">' + num(P.qty) + ' ' + u + '</span>' : '<span class="adjv off">none</span>', 'crSys', !(P.qty > 0)) +
    row(!!pd.phys, '+', 'Pending physically', pd.phys ? q('crp', pd.physQty) : '', 'crPhys') +
    row(!!pd.grn, '+', 'GRN pending', pd.grn ? q('crg', pd.grnQty) : '', 'crGrn') +
    (() => { const RP = countRetPend(i.code), on = RP.qty > 0 && pd.ret !== false; return row(on, '+', 'Return pending', RP.qty > 0 ? '<span class="adjv p">' + num(RP.qty) + ' ' + u + '</span>' : '<span class="adjv off">none</span>', 'crRet', !(RP.qty > 0)); })() +
    (P.L.length && i.pendKeep ? '<div class="adjnote">Kept in count · requests ' + P.L.slice(0, 3).map(l => esc(l.req)).join(', ') + '<button class="lnk" data-a="cpUndo" data-v="' + idx + '">Change</button></div>' : '') +
    '<input class="adjrem" type="text" data-crn="' + idx + '" value="' + esc(i.rem || '') + '" placeholder="Remark (optional)">' + '</div>';
  return h;
}
function countPendBox(i, idx, open) {
  if (!open) return '';
  const P = countPend(i.code); if (!P.L.length || i.pendKeep) return '';
  const reqs = P.L.slice(0, 2).map(l => esc(l.req)).join(', ') + (P.L.length > 2 ? ' +' + (P.L.length - 2) : '');
  return '<div class="pendq"><span><b>' + num(P.qty) + ' ' + esc(i.uom) + ' pending for issue</b> · ' + reqs + '</span><span class="adjbtns"><button class="lnk" data-a="cpKeep" data-v="' + idx + '">Keep</button><button class="lnk red" data-a="cpRemove" data-v="' + idx + '">Remove</button></span></div>';
}
function vCountStart() {
  const pick = countPick(), last = countSaved()[0], todayN = countSaved().filter(c => c.date === today());
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Daily Count Cycle</h1><div class="sub">Count your list any time, as many times as you need. System stock is always the latest. A saved count is locked.</div></div></header><main>';
  h += stockCard();
  if (!pick) return h + '<div class="banner t-no" style="display:block"><b>Your count list ' + (ui.clWhy === 'empty' ? 'is empty' : 'has no items in the current stock report') + '.</b> Add items to start counting.</div><button class="btn main full" data-a="clOpen">Edit my count list</button></main>';
  h += '<div class="card pad col" style="gap:12px"><div class="row"><b style="font-size:18px">Start a new count</b><span class="note">' + pick.length + ' articles</span></div>' +
    '<div class="note">How should the counted values start?</div>' +
    '<button class="btn main full" data-a="countNew" data-v="recent"' + (last ? '' : ' disabled') + '>Copy recently entered values</button>' +
    '<div class="note" style="margin-top:-6px">' + (last ? 'Each article gets its last saved count (latest: ' + esc(fmtDT(last.doneAt)) + '). Batches are copied too.' : 'No saved count yet to copy from.') + '</div>' +
    '<button class="btn full" data-a="countNew" data-v="blank">Blank values</button>' + (last ? '<button class="btn full" data-a="countNew" data-v="batches">Blank values + copy batch details</button><div class="note" style="margin-top:-6px">Counts start empty. Batch No, MFD and Expiry come from your last count' + (S.cpSkipExp !== false ? ', expired batches left out' : '') + '.</div>' : '') + '</div>';
  h += '<div class="grid2"><button class="btn" data-a="clOpen">Edit my count list</button><button class="btn" data-a="countLog">Count history</button></div>';
  if (todayN.length) { h += '<div class="shead"><div><h2>Saved today · ' + todayN.length + '</h2><span>Locked counts</span></div></div>';
    todayN.forEach(c => { const sm = countSummary(c); h += '<button class="card pad tap col" style="gap:6px" data-a="countOpen" data-v="' + c.id + '"><div class="row"><b class="ttl">' + esc(fmtDT(c.doneAt)) + '</b>' + pill('Saved', 'c-ok') + '</div>' + meta([sm.m + ' match', sm.ex + ' excess', sm.sh + ' short', c.items.length + ' articles']) + '</button>'; }); }
  return h + '</main>';
}
function countKey(k) {
  if (S.stock[k]) return k;
  const n = String(k || '').replace(/\s+/g, '').toUpperCase(); if (!n) return k;
  return Object.keys(S.stock).find(c => String(c).replace(/\s+/g, '').toUpperCase() === n) || k;
}
function countOpenFail() { openCountCycle(); }
function countListSig() { return (S.countList || []).join('|') + '#' + (S.countPerDay || 0); }
function pendAdj(i, c) { // pending in system = already gone from shelf (minus); pending physically = still on shelf (plus)
  if (c && countLocked(c)) return i.adjV ? { s: Number(i.pendSys) || 0, p: Number(i.pendPhys) || 0, g: Number(i.pendGrn) || 0, r: Number(i.pendRet) || 0 } : { s: 0, p: 0, g: 0, r: 0 };
  return { s: (i.pend && i.pend.sys === false) ? 0 : countPend(i.code, c).qty, p: i.pend && i.pend.phys ? Number(i.pend.physQty) || 0 : 0, g: i.pend && i.pend.grn ? Number(i.pend.grnQty) || 0 : 0, r: (i.pend && i.pend.ret === false) ? 0 : countRetPend(i.code).qty }; }
function expOf(i, c) { const a = pendAdj(i, c); return Math.round(((Number(i.system) || 0) - a.s + a.p + a.g + (a.r || 0)) * 1000) / 1000; }
function diffOf(i, c) { if (i.physical === '' || i.physical == null || isNaN(parseFloat(i.physical))) return null; return Math.round((parseFloat(i.physical) - expOf(i, c)) * 1000) / 1000; }
function adjChips(i, c) { const a = pendAdj(i, c), u = esc(i.uom || ''), ch = [];
  if (a.s) ch.push('<span class="ach m">−' + num(a.s) + ' system</span>'); if (a.p) ch.push('<span class="ach p">+' + num(a.p) + ' physical</span>'); if (a.g) ch.push('<span class="ach p">+' + num(a.g) + ' GRN</span>'); if (a.r) ch.push('<span class="ach p">+' + num(a.r) + ' return</span>');
  return ch.length ? ch.join('') + '<span class="adjx">= <b>' + num(expOf(i, c)) + ' ' + u + '</b> expected</span>' : ''; }
function adjLine(i, c) { if (!countLocked(c)) return ''; const h = adjChips(i, c); return h ? '<div class="adjbar">' + h + '</div>' : ''; }
function countSummary(c) { let m = 0, ex = 0, sh = 0, left = 0; c.items.forEach(i => { const d = diffOf(i, c); if (d === null) left++; else if (d === 0) m++; else if (d > 0) ex++; else sh++; }); return { m, ex, sh, left }; }
function vCount() {
  const c = (S.counts || []).find(x => String(x.id) === String(ui.countId)) || countDraft();
  if (!c) { ui.view = 'countStart'; return vCountStart(); }
  countLive(c);
  const sm = countSummary(c), open = !countLocked(c);
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">' + (c.mode === 'emp' ? 'Employee count' : 'Daily Count Cycle') + '</h1><div class="sub">' + (c.mode === 'emp' ? 'Round ' + ((EMP().sessions.find(k => String(k.id) === String(c.emp)) || {}).round || '') + ' · ' : '') + (open ? 'Draft · started ' + esc(fmtDT(c.startedAt)) + (c.fill === 'recent' ? ' · recent values copied' : c.fill === 'copy' ? ' · copied from a saved count' : c.fill === 'emp' ? ' · from employee sheets' : ' · blank values') : 'Saved ' + esc(fmtDT(c.doneAt || c.startedAt)) + ' · locked') + ' · ' + c.items.length + ' articles · system stock from ' + (c.stockAt ? fmtDT(c.stockAt) : '–') + '</div></div></header><main' + (c.mode !== 'emp' ? ' class="ownc"' : '') + '>';
  if (open) { h += stockCard();
    h += c.mode !== 'emp' ? '<div class="grid3 obtn"><button class="btn" data-a="countSys">Update stock</button><button class="btn" data-a="countDraftSave">Save draft</button><button class="btn danger-t" data-a="countClear">Clear cycle</button></div><button class="btn main full osheet" data-a="ownSheet">' + ico('print', 17) + ' Paper count sheet (PDF)</button>' : '<button class="btn full" data-a="countSys">Update system stock</button><div class="grid2"><button class="btn" data-a="countDraftSave">Save draft</button><button class="btn danger-t" data-a="countClear">Back to entry</button></div>'; }
  else if (c.status === 'old') h += '<div class="banner t-in" style="display:block"><b>Old random count.</b> Made before you switched to your own list. It is read only and never opens as your draft.<div style="margin-top:8px"><button class="btn sm danger-t" data-a="countDelOld" data-v="' + c.id + '">Delete it</button></div></div>';
  else { h += '<div class="banner t-ok" style="display:block"><b>Saved and locked.</b> System and counted values are fixed as they were at ' + esc(fmtDT(c.doneAt || c.startedAt)) + '. For a correction, start a new count.</div>';
    if (c.status === 'done') { const LG = lateGroups(c), LC = LG.filter(g => !g.maybe), n = (c.late && c.late.reqs) || ((c.late && c.late.ids.length) || 0);
      if (n) h += '<div class="card pad col" style="gap:8px;border:2px solid #B7F0D6"><div class="row"><b>Updated with ' + n + ' late request' + (n === 1 ? '' : 's') + '</b>' + pill(fmtDT(c.late.at), 'c-ok') + '</div><div class="note">Their quantities were added to pending in system, so results below are worked out again. Physical counts did not change.</div><div class="grid2"><button class="btn sm danger-t" data-a="lateUndo">Undo update</button><button class="btn sm" data-a="lateOpen">+ Add more</button></div></div>';
      if (LC.length || LG.length) { const arts = new Set(); (LC.length ? LC : LG).forEach(g => g.L.forEach(l => arts.add(l.code)));
        h += '<div class="card pad col" style="gap:8px;border:2px solid #F3DFA5"><div class="row"><b>' + (LC.length ? LC.length + ' request' + (LC.length === 1 ? '' : 's') + ' entered after you locked this count' : 'Check for late requests') + '</b>' + pill(arts.size + ' article' + (arts.size === 1 ? '' : 's'), 'c-gd') + '</div><div class="note">' + (LC.length ? (LC.length <= 3 ? 'Request ' + LC.map(g => esc(g.req || '–')).join(', ') + '. ' : '') + 'Add them so the results do not show a wrong short.' : LG.length + ' request' + (LG.length === 1 ? '' : 's') + ' were entered after this count was started. JV did not keep entry times then, so tick only the ones you entered late.') + '</div><button class="btn main full" data-a="lateOpen">Add late requests</button></div>'; } else if (!n) h += '<button class="btn full" data-a="lateOpen">+ Add late requests by number</button>'; } }
  if (c.mode !== 'emp') h += '<div class="ostat"><span class="t-ok"><b>' + sm.m + '</b> Match</span><span class="t-in"><b>' + sm.ex + '</b> Excess</span><span class="t-no"><b>' + sm.sh + '</b> Short</span><span class="t-left"><b>' + sm.left + '</b> To count</span></div>';
  else h += '<div class="grid3"><div class="tile t-ok"><b>' + sm.m + '</b><span>Match</span></div><div class="tile t-in"><b>' + sm.ex + '</b><span>Excess</span></div><div class="tile t-no"><b>' + sm.sh + '</b><span>Short</span></div></div>';
  h += c.mode !== 'emp' ? meta([open ? 'Draft · not saved yet' + (c.draftAt ? ' · saved ' + fmtDT(c.draftAt) : '') : 'Saved ' + fmtDT(c.doneAt)]) : meta([sm.left ? sm.left + ' still to count' : 'All counted', open ? 'Draft · not saved yet' + (c.draftAt ? ' · draft saved ' + fmtDT(c.draftAt) : '') : 'Saved ' + fmtDT(c.doneAt)]);
  if (open) { const PO = countPendOpen(c); if (PO.length) h += '<div class="banner t-no" style="display:block"><b>' + PO.length + ' article' + (PO.length === 1 ? ' is' : 's are') + ' still pending for issue.</b> Keep or remove ' + (PO.length === 1 ? 'it' : 'each one') + ' so your count is not affected: ' + PO.slice(0, 4).map(x => esc(x.i.name)).join(', ') + (PO.length > 4 ? '…' : '') + '<div class="grid2" style="margin-top:8px"><button class="btn sm" data-a="cpKeepAll">Keep all</button><button class="btn sm danger-t" data-a="cpRemoveAll">Remove all</button></div></div>'; }
  if (open) { const nh = Object.keys(S.hold || {}).filter(id => S.hold[id] && S.lines.some(l => String(l.id) === String(id) && l.status === 'waiting' && c.items.some(i => i.code === l.code))).length;
    h += '<div class="card pad" style="display:flex;align-items:center;gap:12px"><span style="flex:1"><b>Include held articles</b><div class="note">' + (c.inclHold ? 'Held requests count as pending in system.' : 'Held requests are left out of pending.') + (nh ? ' ' + nh + ' held line' + (nh === 1 ? '' : 's') + ' in this count.' : ' No held lines in this count.') + '</div></span><button class="sw' + (c.inclHold ? ' on' : '') + '" data-a="cntHold" aria-label="Include held articles"></button></div>'; }
  if (open && c.mode !== 'emp') h += '<button class="btn full sm2" data-a="caOpen">+ Add articles to this count</button>';
  if (c.mode !== 'emp' && c.status !== 'old') h += batchCard(c, open);
  h += '<div class="card" style="overflow:hidden">';
  c.items.forEach((i, idx) => {
    const d = diffOf(i, c);
    const tag = d === null ? '' : d === 0 ? pill('Match', 'c-ok') : d > 0 ? pill('Excess +' + num(d), 'c-in') : pill('Short ' + num(d), 'c-no');
    const V = i.variants || [];
    const eq = c.mode === 'emp' ? ((EMP().sessions.find(k => String(k.id) === String(c.emp)) || { people: [] }).people[i.by || 0] || {}) : null;
    h += '<div class="line"><div class="row"><b>' + (idx + 1) + '. ' + esc(i.name) + '</b>' + tag + '</div>' + (i.lateQty ? '<div class="row" style="justify-content:flex-start;gap:8px"><span class="sc gd">Late request · ' + num(i.lateQty) + ' ' + esc(i.uom) + ' added to pending</span></div>' : '') + (i.added ? '<div class="row" style="justify-content:flex-start;gap:8px"><span class="sc gd">Added to this count' + (open ? '' : '') + '</span>' + (open ? '<button class="btn sm ghost danger-t" data-a="caDel" data-v="' + idx + '" style="min-height:30px;padding:0 10px">Remove</button>' : '') + '</div>' : '') + (eq ? '<div class="note">Counted by ' + esc(eq.name || '') + '</div>' : '') + '<div class="row" style="align-items:center">' + meta([esc(i.code), 'System ' + num(i.system) + ' ' + esc(i.uom)]) +
      (open && !V.length ? '<input type="number" inputmode="decimal" data-cnt="' + idx + '" value="' + esc(i.physical) + '" placeholder="Physical" style="width:120px;text-align:right">' : '<b class="qty">' + (i.physical === '' ? '–' : num(i.physical)) + ' ' + esc(i.uom) + '</b>') + '</div>' + adjLine(i, c) + countPendBox(i, idx, open) + countRemBox(i, idx, open) +
      bTable('c:' + idx, V, i.uom, open, i.code, c) + (false ? '<div class="vbox">' + V.map((v, k) => '<div class="vrow"><div class="vhead"><b>' + (v.bno ? 'B# ' + esc(v.bno) : 'Batch ' + (k + 1)) + ' · ' + num(v.qty) + ' ' + esc(i.uom) + '</b>' + (c.mode !== 'emp' ? bPill(v) : '') + '</div><span class="note">' + (v.mfd ? 'MFD ' + esc(fmtMDY(v.mfd)) : '') + (v.exp ? (v.mfd ? ' · ' : '') + 'EXP ' + esc(fmtMDY(v.exp)) : '') + '</span></div>').join('') + '</div>' : '') +
      (false ? '<div class="vbox">' + V.map((v, k) => { const dl = v.exp ? days(v.exp) * -1 : null;
        return '<div class="vrow"><div class="vhead"><b>Batch ' + (k + 1) + (v.cp && v.qty === '' ? ' <span class="cptag" style="white-space:nowrap">Copied</span>' : '') + '</b>' + (v.exp ? pill(dl < 0 ? 'Expired' : dl + ' days left', dl < 0 ? 'c-no' : dl <= 15 ? 'c-no' : dl <= expDays() ? 'c-gd' : 'c-ok') : '') + '<button class="xbtn" data-a="varDel" data-v="' + idx + '|' + k + '" aria-label="Remove batch">' + ico('x', 16) + '</button></div>' +
          '<label class="f">Batch No<input type="text" class="mono" autocapitalize="characters" data-var="' + idx + '|' + k + '|bno" value="' + esc(v.bno || '') + '" placeholder="Optional, e.g. AJ-2608"></label>' +
          '<label class="f">Qty<input type="number" inputmode="decimal" data-var="' + idx + '|' + k + '|qty" value="' + esc(v.qty) + '"></label><div class="grid2"><label class="f">MFD' + dtBox(idx, k, 'mfd', v.mfd) + '</label><label class="f">Expiry' + dtBox(idx, k, 'exp', v.exp) + '</label></div>' + (c.mode !== 'emp' ? vdExtra(idx, k, v, i, c) : '') + '</div>'; }).join('') + '<div class="note">Physical count = total of all batches.</div></div>' : '') +
'</div>';
  });
  h += '</div>';
  if (open) h += '<button class="btn main full" data-a="countDone">Save &amp; generate report</button><div class="note" style="text-align:center">After saving, the system and counted values are locked and cannot be changed.</div>';
  else if (c.mode === 'emp') h += '<div class="grid2"><button class="btn main" data-a="empResult" data-v="' + c.id + '">Report</button><button class="btn" data-a="empOpen">Employee Cycle Count</button></div>';
  if (c.mode === 'emp' && open) h += '<div class="grid2"><button class="btn" data-a="empResult" data-v="' + c.id + '">Preview report</button><button class="btn" data-a="empLog">Count history</button></div><button class="btn ghost danger-t full" data-a="empDiscard" data-v="' + c.emp + '">Discard whole cycle</button>';
  if (c.mode === 'emp' && !open) h += '<button class="btn full" data-a="empLog">Count history</button>';
  else if (c.status === 'done') h += '<div class="grid2"><button class="btn main" data-a="countExport" data-v="' + c.id + '">Report</button><button class="btn" data-a="countNew" data-v="' + c.id + '">New count from this</button></div>';
  if (c.mode !== 'emp') h += '<div class="grid2">' + (open ? '<button class="btn" data-a="countExport" data-v="' + c.id + '">Preview report</button>' : '<button class="btn" data-a="countStart">Start a new count</button>') + '<button class="btn" data-a="countLog">Count history</button></div>';
  return h + '</main>';
}
function expDays() { return S.expiryDays || 45; }
function curCount() { return (S.counts || []).find(x => String(x.id) === String(ui.countId)); }
function dIso(y, m, d) { const t = new Date(y, m - 1, d); return (t.getFullYear() !== y || t.getMonth() !== m - 1 || t.getDate() !== d || y < 2000 || y > 2099) ? '' : y + '-' + pad(m) + '-' + pad(d); }
function dtParse(raw, eom) { const s = String(raw || '').replace(/\D/g, ''); if (s.length === 8) return dIso(+s.slice(4), +s.slice(2, 4), +s.slice(0, 2)); if (s.length === 6) return dIso(2000 + +s.slice(4), +s.slice(2, 4), +s.slice(0, 2)); if (s.length === 4) { const m = +s.slice(0, 2), y = 2000 + +s.slice(2); if (m < 1 || m > 12) return ''; return dIso(y, m, eom ? new Date(y, m, 0).getDate() : 1); } return ''; }
function dtFmt(raw) { const s = String(raw || '').replace(/\D/g, '').slice(0, 8); return s.length <= 2 ? s : s.length <= 4 ? s.slice(0, 2) + '/' + s.slice(2) : s.slice(0, 2) + '/' + s.slice(2, 4) + '/' + s.slice(4); }
function fmtMDY(iso) { if (!iso) return ''; const p = P(iso); return MON[p.m - 1] + ' ' + pad(p.d) + ', ' + p.y; }
function isoTxt(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4) : ''; }
function isoLong(iso) { if (!iso) return ''; const p = P(iso); return p.d + ' ' + MON[p.m - 1] + ' ' + p.y; }
function addMon(iso, n) { const p = P(iso), last = new Date(p.y, p.m - 1 + n + 1, 0).getDate(), t = new Date(p.y, p.m - 1 + n, Math.min(p.d, last)); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
function vdHint(key, f, iso) { const raw = ((ui.vdRaw || {})[key] || '').replace(/\D/g, ''); if (raw && !iso) return raw.length === 4 ? '<span class="dth">' + (f === 'exp' ? 'Means end of that month' : 'Means 1st of that month') + ' · tap outside to use</span>' : raw.length === 6 || raw.length === 8 || raw.length > 8 ? '<span class="dth bad">Not a real date</span>' : '<span class="dth">Keep typing · DD MM YY</span>'; return ''; }
function dtBox(idx, k, f, iso) { const key = idx + '|' + k + '|' + f, raw = (ui.vdRaw || {})[key]; return '<div class="dtin"><input type="text" inputmode="numeric" maxlength="10" autocomplete="off" data-vdt="' + key + '" value="' + esc(raw != null ? raw : isoTxt(iso)) + '" placeholder="DD/MM/YY"><button type="button" class="dtcal" data-a="vdCal" data-v="' + key + '" aria-label="Open calendar">' + ico('cal', 18) + '</button><input type="date" class="dthid" tabindex="-1" data-bv="' + key + '" value="' + esc(iso || '') + '"></div><div class="dthw" id="vdh-' + key.replace(/\|/g, '-').replace(/:/g, '_') + '">' + vdHint(key, f, iso) + '</div>'; }
function bLeft(v) { return v && v.exp ? -days(v.exp) : null; }
function bPill(v) { const dl = bLeft(v); return dl == null ? '' : pill(dl < 0 ? 'Expired' : dl + ' days left', dl <= 15 ? 'c-no' : dl <= expDays() ? 'c-gd' : 'c-ok'); }
function lastBatchSrc(code, c) { for (const x of countSaved()) { if (x === c) continue; const i = (x.items || []).find(y => y.code === code); if (i && i.variants && i.variants.some(v => v.bno || v.mfd || v.exp)) return { x, V: i.variants }; } return null; }
function copyBatchesFor(code, c) { const r = lastBatchSrc(code, c); if (!r) return []; return r.V.filter(v => (v.bno || v.mfd || v.exp) && !(S.cpSkipExp !== false && bLeft(v) != null && bLeft(v) < 0)).map(v => ({ bno: v.bno || '', qty: '', mfd: v.mfd || '', exp: v.exp || '', cp: 1 })); }
function bStats(c) { const r = { arts: 0, n: 0, exp: 0, soon: 0, nod: 0, cp: 0 }; (c.items || []).forEach(i => { const V = (i.variants || []).filter(v => v.bno || v.qty !== '' || v.mfd || v.exp); if (V.length) r.arts++; V.forEach(v => { r.n++; const dl = bLeft(v); if (dl == null) r.nod++; else if (dl < 0) r.exp++; else if (dl <= expDays()) r.soon++; if (v.cp && v.qty === '') r.cp++; }); }); return r; }
function bCopyable(c) { return (c.items || []).filter(i => !(i.variants || []).length && (i.physical === '' || i.physical == null) && copyBatchesFor(i.code, c).length).length; }
function batchCard(c, open) { const b = bStats(c), cpN = open ? bCopyable(c) : 0; if (!b.n && !cpN) return '';
  let h = '<div class="card bcard"><div class="row"><b>Batches</b><span class="note">' + b.n + ' in ' + b.arts + ' article' + (b.arts === 1 ? '' : 's') + '</span>' + (b.n ? '<button class="lnk" data-a="bView">View all ›</button>' : '') + '</div>';
  if (b.n) h += '<div class="scrow">' + (b.exp ? '<span class="sc no">' + b.exp + ' expired</span>' : '') + (b.soon ? '<span class="sc gd">' + b.soon + ' expire in ' + expDays() + ' days</span>' : '') + (b.n - b.exp - b.soon - b.nod ? '<span class="sc ok">' + (b.n - b.exp - b.soon - b.nod) + ' fine</span>' : '') + (b.nod ? '<span class="sc">' + b.nod + ' no expiry</span>' : '') + (b.cp ? '<span class="sc cpsc">' + b.cp + ' copied · enter qty</span>' : '') + '</div>';
  if (cpN) h += '<div class="row" style="gap:8px"><button class="btn sm" data-a="bCopy">Copy batches from last count · ' + cpN + '</button><label class="chk" style="min-height:0;font-size:12.5px;gap:6px"><input type="checkbox" data-a="bSkipExp"' + (S.cpSkipExp !== false ? ' checked' : '') + '> Skip expired</label></div>';
  return h + '</div>'; }
function safeSh(fn) { try { return fn(); } catch (e) { return '<div class="row"><h2>Details</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="note">Could not show this right now. Close and try again.</div>'; } }
function shSyncInfo() { const [k, t] = syncLabel(), ch = S.sync.dirty;
  const kv = (a, b) => '<div class="kv2"><span>' + a + '</span><b>' + b + '</b></div>';
  let h = '<div class="row"><h2>Cloud backup</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="sync s-' + k + '" style="align-self:flex-start"><i></i><span>' + esc(t) + '</span></div>';
  h += '<div class="card pad col" style="gap:0">' + kv('Last synced', S.sync.at ? fmtDT(S.sync.at) : 'Not yet') + kv('Changes since', ch ? 'Saved on phone, not uploaded' : 'None, all uploaded') +
    kv('Next upload', !ch ? '–' : !S.sync.auto ? 'When you tap Upload now' : syncErr && S.sync.retryAt ? clk(S.sync.retryAt) + ' (retry)' : clk(syncNext()) + ' · ' + (S.sync.delay != null ? S.sync.delay : 5) + ' min after your last change') +
    kv('Last upload took', S.sync.lastMs ? fmtLeft(S.sync.lastMs / 1000) : '–') + (S.sync.trimLvl ? '<div class="note" style="margin-top:6px">To fit Google\'s size limit the upload leaves out: ' + ['', 'the full stock list', 'the full stock list and big Sheet tabs', 'the full stock list, big Sheet tabs and old ERP checks'][S.sync.trimLvl] + '. Everything stays on your phone.</div>' : '') + (syncErr && ch ? kv('Last try', syncErr === 'offline' ? 'No internet' : 'Did not go through') + (syncErr !== 'offline' ? '<div class="note" style="word-break:break-word;margin-top:6px">Reason: ' + esc(String(syncErr).slice(0, 300)) + (S.sync.lastKB ? ' · size ' + Math.round(S.sync.lastKB) + ' KB' : '') + '</div>' : '') : '') + '</div>';
  h += syncBusy ? '<button class="btn full" disabled>Uploading ' + syncProg().pct + '% · keep working</button>' : '<button class="btn main full" data-a="syncUp">Upload now · in background</button>';
  return h + '<div class="note">No waiting screen. A thin bar at the top shows progress, and you can keep entering. Everything is always saved on your phone first.</div>'; }
function shBatches() { const c = curCount(); if (!c) return ''; const by = ui.bSort || 'art'; let rows = [];
  c.items.forEach((i, idx) => (i.variants || []).forEach((v, k) => { if (v.bno || v.qty !== '' || v.mfd || v.exp) rows.push({ i, idx, v, k, dl: bLeft(v) }); }));
  let h = '<div class="row"><h2>Batch details</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="seg"><button data-a="bSort" data-v="art" class="' + (by === 'art' ? 'on' : '') + '">By article</button><button data-a="bSort" data-v="exp" class="' + (by === 'exp' ? 'on' : '') + '">Nearest expiry first</button></div>';
  if (!rows.length) return h + '<div class="note">No batches in this count yet.</div>';
  const row = r => '<div class="brow"><div class="row"><b class="mono">' + (r.v.bno ? esc(r.v.bno) : 'No batch no') + '</b>' + bPill(r.v) + '</div><div class="bmeta"><span>Qty <b>' + (r.v.qty === '' ? '–' : num(r.v.qty)) + ' ' + esc(r.i.uom) + '</b></span><span>MFD <b>' + (r.v.mfd ? esc(fmtMDY(r.v.mfd)) : '–') + '</b></span><span>EXP <b>' + (r.v.exp ? esc(fmtMDY(r.v.exp)) : '–') + '</b></span></div>' + (r.v.cp && r.v.qty === '' ? '<span class="cptag">Copied · enter qty</span>' : '') + '</div>';
  if (by === 'exp') { rows.sort((a, b) => (a.dl == null ? 1e9 : a.dl) - (b.dl == null ? 1e9 : b.dl)); h += '<div class="card" style="overflow:hidden">' + rows.map(r => '<div class="line"><div class="note">' + esc(r.i.name) + '</div>' + row(r) + '</div>').join('') + '</div>'; }
  else { const G = []; rows.forEach(r => { const g = G.find(x => x.i === r.i); if (g) g.R.push(r); else G.push({ i: r.i, R: [r] }); });
    h += G.map(g => '<div class="card" style="overflow:hidden"><div class="pad row" style="padding-bottom:4px"><b>' + esc(g.i.name) + '</b><span class="note">' + g.R.length + ' batch' + (g.R.length === 1 ? '' : 'es') + (g.R.some(r => r.v.qty !== '') ? ' · ' + num(g.R.reduce((t, r) => t + (parseFloat(r.v.qty) || 0), 0)) + ' ' + esc(g.i.uom) : '') + '</span></div>' + g.R.map(r => '<div class="line">' + row(r) + '</div>').join('') + '</div>').join(''); }
  return h; }
function empBGet(v) { if (v.vars && v.vars.length) return v.vars.map(b => ({ qty: b.qty == null ? '' : String(b.qty), bno: b.bno || '', mfd: b.mfd || '', exp: b.exp || '', cp: b.cp ? 1 : 0 })); return (v.bno || v.mfd || v.exp) ? [{ qty: v.cnt == null ? '' : String(v.cnt), bno: v.bno || '', mfd: v.mfd || '', exp: v.exp || '' }] : []; }
function empBSet(v, V) { if (V.length) { v.vars = V.map(b => ({ qty: b.qty == null ? '' : String(b.qty), bno: b.bno || '', mfd: b.mfd || '', exp: b.exp || '' })); v.bno = ''; v.mfd = ''; v.exp = ''; const Q = V.filter(b => b.qty !== '' && b.qty != null); v.cnt = Q.length ? String(Math.round(Q.reduce((t, b) => t + (parseFloat(b.qty) || 0), 0) * 1000) / 1000) : ''; } else delete v.vars; }
function bSrc(src) { src = String(src || '');
  if (src.startsWith('c:')) { const c = curCount(); if (!c || countLocked(c)) return null; const it = c.items[+src.slice(2)]; if (!it) return null; it.variants = it.variants || []; return { V: it.variants, code: it.code, c, it, done: () => syncPhysical(it) }; }
  if (src.startsWith('e:')) { const x = empCur(); if (!x || x.status === 'done') return null; const a = src.split(':'), q = x.people[+a[1]], code = a.slice(2).join(':'); if (!q) return null; const v = q.vals[code] = q.vals[code] || {}, V = empBGet(v); return { V, code, c: null, q, v, done: () => empBSet(v, V) }; }
  return null; }
function bKey(key) { const a = String(key).split('|'); return { src: a[0], k: +a[1], f: a[2] }; }
function bTable(src, V, uom, open, code, c) { if (!V.length) return open ? '<div class="bt bt0"><div class="bf"><button class="lnk" data-a="bAdd" data-v="' + src + '">' + ico('plus', 15) + ' Add batch</button><span>No batches · counted as one</span></div></div>' : '';
  const Q = V.filter(v => v.qty !== '' && v.qty != null), tot = Math.round(Q.reduce((t, v) => t + (parseFloat(v.qty) || 0), 0) * 1000) / 1000;
  let h = '<div class="bt"><div class="bg bh"><div class="bc"><span>Batch</span><span>MFD</span><span>Expiry</span></div><span class="r">Qty</span></div>';
  V.forEach((v, k) => { const key = src + '|' + k, ed = open && ui.bEdit === key, dl = bLeft(v), cls = dl == null ? 'na' : dl <= 15 ? 'bad' : dl <= expDays() ? 'gd' : 'ok';
    const cells = '<span class="bnc">' + (v.bno ? '<span class="mono bn">' + esc(v.bno) + '</span>' : '<span class="bn0">No batch no</span>') + (v.cp && (v.qty === '' || v.qty == null) ? '<span class="cptag">Copied</span>' : '') + '</span>' +
      '<span class="bd' + (v.mfd ? '' : ' na') + '">' + (v.mfd ? esc(fmtMDY(v.mfd)) : '–') + '</span>' +
      '<span class="be"><b' + (v.exp ? '' : ' class="na"') + '>' + (v.exp ? esc(fmtMDY(v.exp)) : '–') + '</b><span class="' + cls + '">' + (dl == null ? 'No expiry' : dl < 0 ? 'Expired' : dl + (dl === 1 ? ' day left' : ' days left')) + '</span></span>';
    h += '<div class="bg br' + (ed ? ' on' : '') + '">' + (open ? '<button class="bc" data-a="bEd" data-v="' + key + '">' + cells + '</button><input type="number" inputmode="decimal" class="bq" data-bv="' + key + '|qty" value="' + esc(v.qty == null ? '' : v.qty) + '" placeholder="Qty">' : '<div class="bc">' + cells + '</div><b class="bqr">' + (v.qty === '' || v.qty == null ? '–' : num(v.qty)) + '</b>') + '</div>';
    if (ed) h += '<div class="bed"><div class="bg3"><label class="f">Batch No<input type="text" class="mono" autocapitalize="characters" autocomplete="off" data-bv="' + key + '|bno" value="' + esc(v.bno || '') + '" placeholder="AJ-2608"></label><label class="f">MFD' + dtBox(src, k, 'mfd', v.mfd) + '</label><label class="f">Expiry' + dtBox(src, k, 'exp', v.exp) + '</label></div>' +
      '<div class="bhint">' + ico('cal', 13) + '<span>Type dates as DDMMYY, for example 031126, or tap the calendar icon.</span></div>' + vdExtra(src, k, v, code, c) +
      '<div class="row"><button class="lnk danger-t" data-a="bDel" data-v="' + key + '">' + ico('trash', 15) + ' Remove batch</button><button class="btn sm" data-a="bEd" data-v="">Done</button></div></div>'; });
  h += '<div class="bf">' + (open ? '<button class="lnk" data-a="bAdd" data-v="' + src + '">' + ico('plus', 15) + ' Add batch</button>' : '<span>' + V.length + ' batch' + (V.length === 1 ? '' : 'es') + '</span>') + '<span>' + (open ? V.length + ' batch' + (V.length === 1 ? '' : 'es') + ' · ' : '') + '<b>' + (Q.length ? num(tot) + ' ' + esc(uom || '') : '–') + '</b></span></div>';
  return h + '</div>'; }
function obRows(i, idx, c, open) { const V = i.variants || []; if (!V.length) return '';
  let h = '<div class="obox">' + V.map((v, k) => { const key = idx + '|' + k, ed = open && ui.bEdit === key, dl = bLeft(v);
    const info = '<span class="obn">' + (v.bno ? esc(v.bno) : '<i>No batch no</i>') + (v.cp && v.qty === '' ? ' <span class="cptag">Copied</span>' : '') + '</span><span class="obd"><span>MFD <b>' + (v.mfd ? esc(fmtMDY(v.mfd)) : '–') + '</b></span><span>EXP <b>' + (v.exp ? esc(fmtMDY(v.exp)) : '–') + '</b></span></span>';
    const dpill = dl == null ? '<span class="odl none">No exp</span>' : '<span class="odl ' + (dl < 0 ? 'no' : dl <= 15 ? 'no' : dl <= expDays() ? 'gd' : 'ok') + '">' + (dl < 0 ? 'Expired' : dl + 'd') + '</span>';
    let r = '<div class="orow' + (ed ? ' ed' : '') + '">' + (open ? '<button class="oinfo" data-a="bEd" data-v="' + key + '">' + info + '</button>' : '<div class="oinfo">' + info + '</div>') + dpill +
      (open ? '<input type="number" inputmode="decimal" class="oqty" data-var="' + key + '|qty" value="' + esc(v.qty) + '" placeholder="Qty">' : '<b class="oq">' + (v.qty === '' ? '–' : num(v.qty)) + '</b>') + '</div>';
    if (ed) r += '<div class="oed"><div class="grid2"><label class="f">Batch No<input type="text" class="mono" autocapitalize="characters" data-var="' + key + '|bno" value="' + esc(v.bno || '') + '" placeholder="e.g. AJ-2608"></label><span></span></div><div class="grid2"><label class="f">MFD' + dtBox(idx, k, 'mfd', v.mfd) + '</label><label class="f">Expiry' + dtBox(idx, k, 'exp', v.exp) + '</label></div>' + vdExtra(idx, k, v, i, c) +
      '<div class="row" style="margin-top:6px"><button class="lnk danger-t" data-a="varDel" data-v="' + key + '">Remove batch</button><button class="btn sm" data-a="bEd" data-v="">Done</button></div></div>';
    return r; }).join('');
  if (open) h += '<button class="lnk" data-a="varAdd" data-v="' + idx + '" style="align-self:flex-start;padding:4px 2px">+ Add batch</button>';
  return h + '</div>'; }
function batchMem(code, c) { const M = {}; (S.counts || []).filter(x => x !== c).sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(x => (x.items || []).forEach(i => { if (i.code !== code) return; (i.variants || []).forEach(v => { const b = String(v.bno || '').trim().toUpperCase(); if (b && (v.mfd || v.exp)) M[b] = { bno: b, mfd: v.mfd || '', exp: v.exp || '', date: x.date }; }); })); return Object.values(M).sort((a, b) => String(b.date).localeCompare(String(a.date))); }
const BB_OPTS = ['d15', 'd30', 'd45', 'd60', 'd90', 'm4', 'm6', 'm9', 'm12', 'm18', 'm24', 'm36'];
function bbDate(mfd, o) { const n = +o.slice(1); if (o[0] === 'm') return addMon(mfd, n); const p = P(mfd), t = new Date(p.y, p.m - 1, p.d + n); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
function vdExtra(idx, k, v, code, c) { let h = ''; const R0 = bSrc(idx), used = new Set(((R0 && R0.V) || []).map(x => String(x.bno || '').trim().toUpperCase()).filter(Boolean)), mem = batchMem(code, c).filter(b => !used.has(b.bno)).slice(0, 4);
  if (!String(v.bno || '').trim() && mem.length) h += '<div class="dtrow"><span class="note">Used before · tap to fill</span><div class="fchips oscr">' + mem.map(b => '<button class="chip bmem" data-a="vdMem" data-v="' + idx + '|' + k + '" data-d="' + esc(b.bno) + '"><b>' + esc(b.bno) + '</b> <small>' + (b.mfd ? 'MFD ' + esc(fmtMDY(b.mfd)) : '') + (b.exp ? ' · EXP ' + esc(fmtMDY(b.exp)) : '') + '</small></button>').join('') + '</div></div>';
  if (v.mfd) { const cur = v.exp ? BB_OPTS.find(o => bbDate(v.mfd, o) === v.exp) : ''; h += '<div class="dtrow"><span class="note">Best before</span><div class="fchips oscr">' + BB_OPTS.map(o => '<button class="chip sm' + (cur === o ? ' on' : '') + '" data-a="vdAdd" data-v="' + idx + '|' + k + '" data-d="' + o + '">' + o.slice(1) + o[0].toUpperCase() + '</button>').join('') + '</div></div>'; }
  return h; }
function syncPhysical(it) { if (it.variants && it.variants.length && it.variants.every(v => v.qty === '' || v.qty == null)) { it.physical = ''; return; } if (it.variants && it.variants.length) { const t = it.variants.reduce((n, v) => n + (parseFloat(v.qty) || 0), 0); it.physical = String(Math.round(t * 1000) / 1000); } }
function expiryRows() {
  const latest = {};
  (S.counts || []).slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(c => c.items.forEach(i => { if (i.variants && i.variants.length) latest[i.code] = { c, i }; }));
  const out = [];
  Object.values(latest).forEach(({ c, i }) => i.variants.forEach((v, k) => { if (!v.exp || v.cleared) return; const left = -days(v.exp);
    out.push({ code: i.code, name: i.name, uom: i.uom, qty: v.qty, bno: v.bno || '', mfd: v.mfd, exp: v.exp, left, countDate: c.date, cid: c.id, idx: c.items.indexOf(i), k }); }));
  return out.sort((a, b) => a.left - b.left);
}
/* ---------------- Employee Cycle Count ---------------- */
function EMP() {
  S.emp = S.emp || {}; const E = S.emp;
  E.staff = E.staff || []; E.ignore = E.ignore || []; E.sessions = E.sessions || []; E.pick = E.pick || [];
  E.round = E.round || { n: 1, start: new Date().toISOString(), counted: {}, missed: {} };
  if (E.title == null) E.title = 'JV Daily Cycle Count'; if (E.store == null) E.store = 'Ration Store';
  if (!E.per) E.per = 80; if (!E.how) E.how = 'n'; if (!E.stockF) E.stockF = 'nz';
  return E;
}
const EMP_RULE = { code: 'Exact code', pre: 'Code starts with', name: 'Name contains' };
function ruleHit(r, code) { const v = String(r.v || '').trim().toUpperCase(); if (!v) return false; const c = String(code).toUpperCase(), nm = String((S.stock[code] || {}).name || '').toUpperCase();
  return r.t === 'code' ? c === v : r.t === 'pre' ? c.startsWith(v) : nm.includes(v); }
const posStock = c => (Number((S.stock[c] || {}).qty) || 0) > 0;
function ruleAll(r) { return Object.keys(S.stock).filter(c => posStock(c) && ruleHit(r, c)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); }
function ruleCodes(r) { const ex = new Set(r.ex || []); return ruleAll(r).filter(c => !ex.has(c)); }
function empIgnoredRaw(code) { if (!posStock(code)) return false; return EMP().ignore.some(r => ruleHit(r, code) && !(r.ex || []).includes(code)); }
let EMC = null;
function empCache() {
  const E = EMP(), key = DATAVER + '|' + S.stockAt + '|' + E.ignore.length + '|' + E.stockF + '|' + (S.countList || []).length;
  if (EMC && EMC.key === key) return EMC;
  const mine = new Set((S.countList || []).map(countKey)), ign = new Set(), base = [];
  Object.keys(S.stock).forEach(c => { if (empIgnoredRaw(c)) ign.add(c); else if (!mine.has(c)) base.push(c); });
  base.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const q = c => Number(S.stock[c].qty) || 0, nz = base.filter(c => q(c) !== 0), pos = nz.filter(c => q(c) > 0);
  EMC = { key, mine, ign, base, nz, pos, el: E.stockF === 'pos' ? pos : nz };
  return EMC;
}
function empIgnored(code) { return empCache().ign.has(code); }
function empMine() { return empCache().mine; }
function empStockOk(c) { const q = Number((S.stock[c] || {}).qty) || 0; return EMP().stockF === 'pos' ? q > 0 : q !== 0; }
function empEligible() { return empCache().el.slice(); }
function empActive() { return EMP().sessions.filter(x => x.status === 'print' || x.status === 'entry' || x.status === 'draft'); }
function empReserved() { const r = new Set(); empActive().forEach(x => x.people.forEach(q => q.codes.forEach(c => r.add(c)))); return r; }
function empStat() { const E = EMP(), el = empCache().el, R = E.round, counted = el.filter(c => R.counted[c]).length;
  return { el, total: el.length, counted, left: el.length - counted, missed: el.filter(c => R.missed[c] && !R.counted[c]).length }; }
function empPick(n) {
  const E = EMP(); let st = empStat();
  if (st.total && !st.left) { E.round = { n: E.round.n + 1, start: new Date().toISOString(), counted: {}, missed: {} }; st = empStat(); }
  const R = E.round, res = empReserved(), pool = st.el.filter(c => !R.counted[c] && !res.has(c));
  if (E.mix === false) return pool.filter(c => R.missed[c]).concat(pool.filter(c => !R.missed[c])).slice(0, Math.max(0, n));
  return empShuf(pool.filter(c => R.missed[c])).concat(empShuf(pool.filter(c => !R.missed[c]))).slice(0, Math.max(0, n));
}
function empShuf(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// how many times each person counted each article before (saved and open cycles)
function empHistLast() { const H = {}; EMP().sessions.slice().sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || ''))).forEach((x, si) => { if (x.status === 'void' || x.status === 'discarded') return; (x.people || []).forEach(q => { const k = String(q.sid != null ? q.sid : q.name), m = H[k] = H[k] || {}; (q.codes || []).forEach(c => { m[c] = si + 1; }); }); }); return H; }
function empHist() { const H = {}; EMP().sessions.forEach(x => { if (x.status === 'void' || x.status === 'discarded') return; (x.people || []).forEach(q => { const k = String(q.sid != null ? q.sid : q.name), m = H[k] = H[k] || {}; (q.codes || []).forEach(c => { m[c] = (m[c] || 0) + 1; }); }); }); return H; }
// give articles out so nobody gets one they counted before, where possible
function empAssign(codes, sel) {
  const E = EMP(), sz = empSplitSizes(codes.length, sel.length), order = E.mix === false ? sel.map((q, i) => i) : empShuf(sel.map((q, i) => i)), cap = {}; order.forEach((pi, i) => cap[pi] = sz[i]);
  const out = sel.map(() => []);
  if (E.mix === false) { let k = 0; sel.forEach((q, i) => { out[i] = codes.slice(k, k + sz[i]); k += sz[i]; }); return out; }
  // score: never counted = 0, counted long ago = small, counted last time = biggest; times counted breaks ties
  const H = empHist(), HL = empHistLast(), at = (M, pi, c) => Math.max((M[String(sel[pi].id)] || {})[c] || 0, (M[String(sel[pi].name)] || {})[c] || 0), seen = (pi, c) => { const l = at(HL, pi, c); return l ? 1000 + l * 10 + Math.min(9, at(H, pi, c)) : 0; };
  const L = empShuf(codes).map(c => ({ c, n: sel.filter((q, pi) => seen(pi, c)).length })).sort((a, b) => b.n - a.n);
  L.forEach(({ c }) => { const can = empShuf(sel.map((q, i) => i).filter(i => out[i].length < cap[i])); can.sort((a, b) => seen(a, c) - seen(b, c) || (out[a].length / cap[a]) - (out[b].length / cap[b])); out[can[0]].push(c); });
  for (let pass = 0, better = true; better && pass < 30; pass++) { better = false;
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) for (let x = 0; x < out[i].length; x++) for (let y = 0; y < out[j].length; y++) {
      const A = out[i][x], B = out[j][y]; if (seen(i, B) + seen(j, A) < seen(i, A) + seen(j, B)) { out[i][x] = B; out[j][y] = A; better = true; } } }
  const pos = {}; empCache().el.forEach((c, i) => pos[c] = i);
  return out.map((cs, pi) => cs.sort((a, b) => (pos[a] ?? 1e9) - (pos[b] ?? 1e9)));
}
function empSplitSizes(n, k) { return Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0)); }
function empSel() { const E = EMP(); return E.pick.map(id => E.staff.find(x => String(x.id) === String(id))).filter(Boolean); }
function empCur() { return EMP().sessions.find(x => String(x.id) === String(ui.empId)) || null; }
function empHow() { const E = EMP(), st = empStat(), free = st.el.filter(c => !E.round.counted[c] && !empReserved().has(c)).length; return E.how === 'all' ? (free || (st.total && !st.left ? st.total : 0)) : Math.min(parseInt(E.per, 10) || 0, free || (st.total && !st.left ? st.total : 0)); }
function vEmp() {
  const E = EMP(), st = empStat(), sel = empSel(), n = empHow(), sizes = sel.length ? empSplitSizes(n, sel.length) : [], act = empActive();
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Employee Cycle Count</h1><div class="sub">Articles for your staff to count on paper. Your own count list and the ignore list are never included.</div></div></header><main>';
  act.forEach(x => { const a = x.people.reduce((t, q) => t + q.codes.length, 0);
    h += '<div class="card pad col" style="gap:10px;border:2px solid #B9A7FF"><button class="tap col" style="all:unset;display:flex;flex-direction:column;gap:6px;cursor:pointer" data-a="empOpenSess" data-v="' + x.id + '"><div class="row"><b class="ttl">Round ' + x.round + ' · ' + a + ' articles</b>' + pill(EMP_ST[x.status][0], EMP_ST[x.status][1]) + '</div>' + meta(['Printed ' + esc(hrsDT(x.createdAt)), x.people.map(q => esc(q.name.split(' ')[0])).join(', ')]) + '</button>' +
      '<div class="grid2"><button class="btn sm main" data-a="empOpenSess" data-v="' + x.id + '">Continue</button><button class="btn sm danger-t" data-a="empDiscard" data-v="' + x.id + '">Discard this cycle</button></div></div>'; });
  h += stockCard();
  h += '<button class="btn full" data-a="empSys">Update system stock</button><div class="grid2"><button class="btn" data-a="empLog">Count history</button><button class="btn danger-t" data-a="empFresh">Full reset</button></div>';
  h += '<div class="card pad col" style="gap:10px"><div class="row"><b style="font-size:17px">Round ' + E.round.n + '</b>' + pill('started ' + fmtShort(isoOf(new Date(E.round.start))), 'c-in') + '</div>' +
    '<div style="height:12px;border-radius:99px;background:#EEEAFB;overflow:hidden"><i style="display:block;height:100%;width:' + (st.total ? Math.round(st.counted / st.total * 100) : 0) + '%;background:linear-gradient(90deg,#B9A7FF,#F6A8EE)"></i></div>' +
    '<div class="grid3"><div class="tile t-ok"><b>' + st.counted + '</b><span>Counted</span></div><div class="tile t-pt"><b>' + st.left + '</b><span>Left in round</span></div><div class="tile t-no"><b>' + st.missed + '</b><span>Missed before</span></div></div>' +
    '<div class="note">' + st.total + ' articles in this round. Missed ones are given first. When all are counted, the next round starts by itself.</div></div>';
  { const EC = empCache(), base = EC.base, nz = EC.nz.length, pos = EC.pos.length, zero = base.length - nz, neg = nz - pos;
    h += '<div class="card pad col" style="gap:10px"><b>Articles to include</b>' +
      '<button class="stkrow" data-a="empStockF" data-v="nz"><span class="zwck' + (E.stockF !== 'pos' ? ' on' : '') + '">' + (E.stockF !== 'pos' ? '' + ICK + '' : '') + '</span><span class="sn"><b>All articles · not zero</b><span class="mono">Stock above zero or below zero · ' + zero + ' at zero skipped</span></span>' + pill(String(nz), 'c-gy') + '</button>' +
      '<button class="stkrow" data-a="empStockF" data-v="pos"><span class="zwck' + (E.stockF === 'pos' ? ' on' : '') + '">' + (E.stockF === 'pos' ? '' + ICK + '' : '') + '</span><span class="sn"><b>Above zero only</b><span class="mono">No zero and no negative · ' + (zero + neg) + ' skipped</span></span>' + pill(String(pos), 'c-gy') + '</button></div>'; }
  h += '<div class="card pad col" style="gap:10px"><b>How many articles today?</b><div class="seg"><button data-a="empHow" data-v="n" class="' + (E.how !== 'all' ? 'on' : '') + '">Number</button><button data-a="empHow" data-v="all" class="' + (E.how === 'all' ? 'on' : '') + '">All left</button></div>' +
    (E.how !== 'all' ? '<label class="f">Articles to count<input type="number" inputmode="numeric" data-emp="per" value="' + esc(E.per) + '"></label>' : '') + '<div class="note">' + n + ' articles will be given out.</div></div>';
  h += '<div class="card pad col" style="gap:8px"><div class="row"><b>Who is counting?</b><button class="btn sm ghost" data-a="empStaff">Manage</button></div>' +
    (E.staff.length ? E.staff.map(x => { const i = sel.indexOf(x), on = i >= 0; return '<button class="stkrow" data-a="empPickP" data-v="' + x.id + '"><span class="zwck' + (on ? ' on' : '') + '">' + (on ? '' + ICK + '' : '') + '</span><span class="sn"><b>' + esc(x.name) + '</b><span class="mono">' + esc([x.code, x.desig].filter(Boolean).join(' · ')) + '</span></span>' + (on ? pill(String(sizes[i] || 0), 'c-ok') : '') + '</button>'; }).join('') : '<div class="note">No employees yet. Tap Manage to add name, code and designation.</div>') +
    (sel.length ? '<div class="note">' + n + ' articles ÷ ' + sel.length + ' ' + (sel.length === 1 ? 'person' : 'people') + ' = ' + sizes.join(' · ') + '</div>' : '') + '</div>';
  { const on = E.mix !== false; h += '<div class="card pad col" style="gap:8px"><b>Mix articles</b><button class="stkrow" data-a="empMix"><span class="zwck' + (on ? ' on' : '') + '">' + (on ? '' + ICK + '' : '') + '</span><span class="sn"><b>Shuffle every time</b><span class="mono">Random articles each day, and each person gets articles they have not counted before, where possible</span></span></button>' +
    '<div class="note">' + (on ? 'Each person\'s sheet still lists articles in stock-list order, so it is easy to walk.' : 'Off: articles are given out in stock-list order, same split each time.') + '</div></div>'; }
  h += '<div class="card pad col" style="gap:8px"><b>Never included</b><div class="stkrow"><span class="sn"><b>My count list</b><span class="mono">High-value · your own count</span></span>' + pill(empMine().size + ' articles', 'c-gy') + '</div>' +
    '<button class="stkrow" data-a="empIgnore"><span class="sn"><b>Ignore list</b><span class="mono">' + E.ignore.length + ' rule' + (E.ignore.length === 1 ? '' : 's') + ' · tap to manage</span></span>' + pill(empCache().ign.size + ' articles', 'c-gy') + '</button></div>';
  h += '<div class="card pad col" style="gap:8px"><b>Labels on paper</b><label class="f">Title<input type="text" data-emp="title" value="' + esc(E.title) + '"></label><label class="f">Store<input type="text" data-emp="store" value="' + esc(E.store) + '"></label></div>';
  h += '<button class="btn main full" data-a="empMake"' + (sel.length && n ? '' : ' disabled') + '>Make sheets' + (sel.length ? ' · ' + sel.length + ' ' + (sel.length === 1 ? 'person' : 'people') : '') + '</button>';
  const done = EMP().sessions.filter(x => x.status === 'done').slice().reverse().slice(0, 15);
  if (done.length) { h += '<div class="shead"><div><h2>Saved employee counts</h2><span>Locked results</span></div></div>';
    done.forEach(x => { const c = (S.counts || []).find(k => String(k.id) === String(x.countId)); const sm = c ? countSummary(c) : null;
      h += '<button class="card pad tap col" style="gap:6px" data-a="countOpen" data-v="' + (c ? c.id : '') + '"><div class="row"><b class="ttl">' + esc(c ? hrsDT(c.doneAt) : hrsDT(x.createdAt)) + '</b>' + pill('Round ' + x.round, 'c-ok') + '</div>' + meta([sm ? sm.m + ' match' : '', sm ? sm.ex + ' excess' : '', sm ? sm.sh + ' short' : '', x.people.map(q => esc(q.name.split(' ')[0])).join(', ')]) + '</button>'; }); }
  return h + '</main>';
}
function vEmpStaff() {
  const E = EMP(), F = ui.empNew = ui.empNew || { name: '', code: '', desig: '' };
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="empHome">‹ Back</button><h1 style="margin-top:10px">Employees</h1><div class="sub">Name, employee code and designation print on their sheets and in the result.</div></div></header><main>';
  h += '<div class="card pad col" style="gap:8px"><b>Add an employee</b><label class="f">Name<input type="text" data-empnew="name" value="' + esc(F.name) + '"></label><label class="f">Employee code<input type="text" data-empnew="code" value="' + esc(F.code) + '" class="mono"></label><label class="f">Designation<input type="text" data-empnew="desig" value="' + esc(F.desig) + '" placeholder="e.g. Store Keeper"></label><button class="btn main full" data-a="empAddP">Add</button></div>';
  h += '<div class="card" style="overflow:hidden">' + (E.staff.length ? E.staff.map(x => '<div class="stkrow"><span class="sn"><b>' + esc(x.name) + '</b><span class="mono">' + esc([x.code, x.desig].filter(Boolean).join(' · ')) + '</span></span><button class="btn sm" data-a="empEditP" data-v="' + x.id + '">Edit</button><button class="btn sm danger-t" data-a="empDelP" data-v="' + x.id + '">Remove</button></div>').join('') : '<div class="pad note">No employees yet.</div>') + '</div>';
  return h + '</main>';
}
function vEmpIgnore() {
  const E = EMP(), F = ui.ign = ui.ign || { t: 'pre', v: '', off: {} };
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="empHome">‹ Back</button><h1 style="margin-top:10px">Ignore list</h1><div class="sub">Articles here are never given to employees. Only articles with stock above zero in your latest stock report are listed.</div></div></header><main>';
  h += stockCard();
  const tot = empCache().ign.size;
  h += '<div class="grid2"><div class="tile t-pt"><b>' + E.ignore.length + '</b><span>Rules</span></div><div class="tile t-in"><b>' + tot + '</b><span>Articles ignored</span></div></div>';
  h += '<div class="card pad col" style="gap:10px"><b>Add a rule</b><div class="seg">' + Object.entries(EMP_RULE).map(([k, l]) => '<button data-a="eigT" data-v="' + k + '" class="' + (F.t === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    '<label class="f">' + EMP_RULE[F.t] + '<input type="text" data-ign="v" value="' + esc(F.v) + '" autocomplete="off"></label><div id="ignprev">' + ignPreview() + '</div></div>';
  h += '<div class="shead"><div><h2>Saved rules</h2><span>Tap a rule to see all its articles</span></div></div>';
  if (!E.ignore.length) h += '<div class="card pad note">No rules yet.</div>';
  E.ignore.forEach((r, i) => { const L = ruleCodes(r), ex = (r.ex || []).filter(c => S.stock[c]), op = ui.ignOpen === i;
    h += '<div class="card" style="overflow:hidden"><button class="stkrow" data-a="eigOpen" data-v="' + i + '"><span class="sn"><b>' + EMP_RULE[r.t] + ' "' + esc(r.v) + '"</b><span class="mono">' + L.length + ' article' + (L.length === 1 ? '' : 's') + ' ignored' + (ex.length ? ' · ' + ex.length + ' removed from rule' : '') + '</span></span>' + ico(op ? 'up' : 'down', 18) + '</button>';
    if (op) {
      h += L.length ? L.map(c => '<div class="stkrow"><span class="sn"><b>' + esc(itemName(c)) + '</b><span class="mono">' + esc(c) + ' · stock ' + num(S.stock[c].qty) + ' ' + esc(S.stock[c].uom || '') + '</span></span><button class="btn sm danger-t" data-a="eigItemDel" data-v="' + i + '|' + esc(c) + '">Remove</button></div>').join('') : '<div class="pad note">No article with stock above zero matches this rule right now.</div>';
      if (ex.length) h += '<div class="note" style="padding:10px 16px 4px;font-weight:700">Removed from this rule · ' + ex.length + '</div>' + ex.map(c => '<div class="stkrow"><span class="sn"><b>' + esc(itemName(c)) + '</b><span class="mono">' + esc(c) + ' · can be given to employees</span></span><button class="btn sm" data-a="eigItemBack" data-v="' + i + '|' + esc(c) + '">Put back</button></div>').join('');
      h += '<div class="pad"><button class="btn danger-t full" data-a="eigDel" data-v="' + i + '">Remove whole rule</button></div>';
    }
    h += '</div>'; });
  return h + '</main>';
}
function ignPreview() {
  const F = ui.ign; F.off = F.off || {}; if (!String(F.v || '').trim()) return '<div class="note">Type to see which articles match.</div>';
  const L = ruleAll(F), mine = empMine(), on = L.filter(c => !F.off[c]);
  if (!L.length) return '<div class="note">No article with stock above zero matches.</div>';
  return '<div class="row"><span class="note"><b>' + on.length + ' of ' + L.length + ' article' + (L.length === 1 ? '' : 's') + ' selected</b></span><span class="row" style="gap:6px"><button class="btn sm ghost" data-a="eigPrevAll" data-v="on">All</button><button class="btn sm ghost" data-a="eigPrevAll" data-v="off">None</button></span></div>' +
    '<div style="max-height:46vh;overflow-y:auto;border:1px solid #EEECF3;border-radius:16px">' + L.map(c => '<button class="stkrow" data-a="eigPrev" data-v="' + esc(c) + '"><span class="zwck' + (F.off[c] ? '' : ' on') + '">' + (F.off[c] ? '' : '' + ICK + '') + '</span><span class="sn"><b>' + esc(itemName(c)) + '</b><span class="mono">' + esc(c) + ' · stock ' + num(S.stock[c].qty) + (mine.has(c) ? ' · in your count list' : '') + '</span></span></button>').join('') + '</div>' +
    '<button class="btn main full" data-a="eigSave"' + (on.length ? '' : ' disabled') + '>Save rule · ignore ' + on.length + ' article' + (on.length === 1 ? '' : 's') + '</button>';
}
function vEmpSess() {
  const x = empCur(); if (!x) { ui.view = 'emp'; return vEmp(); }
  if (x.status === 'entry') return vEmpEntry(x);
  if (x.status === 'done' && x.countId && (S.counts || []).some(k => String(k.id) === String(x.countId))) { ui.countId = x.countId; ui.view = 'count'; return vCount(); }
  const tot = x.people.reduce((t, q) => t + q.codes.length, 0);
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="empHome">‹ Back</button><h1 style="margin-top:10px">Sheets ready</h1><div class="sub">Round ' + x.round + ' · ' + tot + ' articles · printed ' + esc(hrsDT(x.createdAt)) + '</div></div></header><main>';
  h += '<div class="card" style="overflow:hidden">' + x.people.map(q => '<div class="stkrow"><span class="sn"><b>' + esc(q.name) + '</b><span class="mono">' + esc([q.code, q.desig].filter(Boolean).join(' · ')) + '</span></span>' + (q.rep2 != null ? pill(q.rep2 ? q.rep2 + ' same as last time' : 'None from last time', q.rep2 ? 'c-gd' : 'c-in') + ' ' : q.rep != null ? pill(q.rep ? q.rep + ' counted before' : 'All new to them', q.rep ? 'c-gd' : 'c-in') + ' ' : '') + pill(q.codes.length + ' articles', 'c-ok') + '</div>').join('') + '</div>';
  if (x.mix) h += '<div class="note" style="padding:0 6px">Articles were shuffled. Each person got the articles they counted longest ago, so nobody gets last time\'s articles again.</div>';
  h += '<button class="btn main full" data-a="empPrint">Preview &amp; print sheets (PDF)</button>';
  h += '<div class="banner t-in" style="display:block"><b>Staff are counting on paper.</b> When the signed sheets come back, continue below. You can close the app; this round waits for you.</div>';
  h += '<button class="btn main full" data-a="empPhysDone">' + ICK + ' Physical count done · enter results</button><div class="grid2"><button class="btn" data-a="empSys">Update system stock</button><button class="btn danger-t" data-a="empDiscard" data-v="' + x.id + '">Discard this cycle</button></div>';
  return h + '</main>';
}
function cntAll() { return (S.counts || []).filter(c => c.status === 'done').sort((a, b) => String(b.doneAt || b.date).localeCompare(String(a.doneAt || a.date))); }
function cntLast(code) { for (const c of cntAll()) { const it = c.items.find(i => i.code === code && i.physical !== '' && i.physical != null); if (it) return { it, c }; } return null; }
function empCpVal(it) { const V = (it.variants || []).filter(b => b && b.qty !== '' && b.qty != null), v = { cnt: String(it.physical) };
  if (V.length > 1) v.vars = V.map(b => ({ qty: String(b.qty), bno: b.bno || '', mfd: b.mfd || '', exp: b.exp || '' }));
  else if (V.length === 1) { v.bno = V[0].bno || ''; v.mfd = V[0].mfd || ''; v.exp = V[0].exp || ''; } return v; }
function empCopy(x, pi, from, over) { const q = x.people[pi], src = from === 'recent' ? null : (S.counts || []).find(c => String(c.id) === String(from)); let n = 0, skip = 0;
  q.cp = q.cp || {}; q.codes.forEach(c => { const cur = q.vals[c] || {}, has = cur.cnt !== '' && cur.cnt != null; if (has && !over) { skip++; return; }
    const hit = src ? { it: src.items.find(i => i.code === c && i.physical !== '' && i.physical != null), c: src } : cntLast(c); if (!hit || !hit.it) return;
    q.vals[c] = Object.assign(empCpVal(hit.it), { rem: cur.rem || '' }); q.cp[c] = hit.c.doneAt || hit.c.date; if (q.xl && q.xl.codes) delete q.xl.codes[c]; n++; });
  q.cpAt = new Date().toISOString(); q.cpFrom = src ? (src.mode === 'emp' ? 'Employee count ' : 'Own count ') + hrsDT(src.doneAt) : 'recent values'; return { n, skip, none: q.codes.length - n - skip }; }
function shEmpCp() { const x = empCur(), q = x ? x.people[ui.sheet.pi] : null; if (!q) return '';
  const L = cntAll().slice(0, 30).map(c => { const n = q.codes.filter(k => c.items.some(i => i.code === k && i.physical !== '' && i.physical != null)).length; return { c, n }; });
  return '<div class="row"><h2>Copy from a saved count</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="note">' + esc(q.name) + ' has ' + q.codes.length + ' articles. Pick a saved count; matching articles are copied' + (ui.empCpOver ? ' (typed boxes replaced).' : ' into empty boxes only.') + '</div>' +
    (L.length ? '<div class="card" style="overflow:hidden">' + L.map(({ c, n }) => { const sm = countSummary(c); return '<button class="stkrow" data-a="empCpUse" data-v="' + c.id + '"' + (n ? '' : ' disabled style="opacity:.45"') + '><span class="sn"><b>' + (c.mode === 'emp' ? 'Employee count' : 'Own count') + ' · ' + esc(hrsDT(c.doneAt || c.date)) + '</b><span class="mono">' + (sm ? sm.m + ' match · ' + sm.ex + ' excess · ' + sm.sh + ' short' : c.items.length + ' articles') + '</span></span>' + pill(n + ' of ' + q.codes.length, n ? 'c-in' : 'c-gy') + '</button>'; }).join('') + '</div>' : '<div class="note">No saved counts yet.</div>');
}
function shLate() { const c = curCount(); if (!c) return ''; const G = lateGroups(c, ui.sheet.man || []), off = ui.sheet.off = ui.sheet.off || {};
  if (!ui.sheet.init) { ui.sheet.init = 1; G.forEach(g => { if (g.maybe) off[g.k] = 1; }); }
  const sm = ui.sheet.seen = ui.sheet.seen || {}; G.forEach(g => { if (g.man && !sm[g.k]) { sm[g.k] = 1; delete off[g.k]; } });
  const onG = G.filter(g => !off[g.k]), add = {}; onG.forEach(g => g.L.forEach(l => add[l.code] = (add[l.code] || 0) + (Number(l.qty) || 0)));
  const res = (i, a) => { const t = Object.assign({}, i, { pendSys: (Number(i.pendSys) || 0) + a }), d = diffOf(t, c); return d === null ? '–' : d === 0 ? 'Match' : d > 0 ? 'Excess +' + num(d) : 'Short ' + num(d); };
  const cl = t => /^Short/.test(t) ? 'c-no' : /^Excess/.test(t) ? 'c-in' : 'c-ok';
  const card = g => '<div class="card" style="overflow:hidden"><button class="stkrow" data-a="lateTog" data-v="' + esc(g.k) + '" style="align-items:flex-start"><span class="zwck' + (off[g.k] ? '' : ' on') + '">' + (off[g.k] ? '' : '' + ICK + '') + '</span><span class="sn"><b style="font-size:16px">Request ' + esc(g.req || '–') + ' · ' + esc(g.store || '') + '</b><span class="mono">' + esc(fmtShort(g.date)) + (g.man ? ' · added by you' : g.at ? ' · entered in JV ' + esc(fmtDT(g.at)) : ' · entered after this count was started') + '</span></span>' + pill(g.L.length + ' article' + (g.L.length === 1 ? '' : 's'), 'c-gy') + '</button>' +
    '<div style="padding:0 14px 10px 50px">' + g.L.map(l => { const i = c.items.find(x => x.code === l.code); return '<div class="row" style="padding:6px 0;border-top:1px solid #F0EEF4;gap:8px"><span style="flex:1"><b style="font-size:13.5px">' + esc(i.name) + '</b><span class="note"> · ' + num(l.qty) + ' ' + esc(i.uom) + '</span></span>' + (off[g.k] ? pill(res(i, 0), cl(res(i, 0))) : pill(res(i, 0), cl(res(i, 0))) + '<span class="note">→</span>' + pill(res(i, add[l.code] || 0), cl(res(i, add[l.code] || 0)))) + '</div>'; }).join('') + '</div></div>';
  const man = G.filter(g => g.man), sure = G.filter(g => !g.maybe && !g.man), mb = G.filter(g => g.maybe && !g.man);
  return '<div class="row"><h2>Add late requests</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="note">Count locked ' + esc(fmtDT(c.doneAt)) + '. JV lists requests entered after the lock, and you can add any request by its number. Tick a request to add all its articles to pending in system.</div>' +
    '<div class="card pad col" style="gap:8px"><b>Add by request number</b><div style="display:flex;gap:8px"><input type="text" class="mono" autocapitalize="characters" data-lateq="1" value="' + esc(ui.sheet.q || '') + '" placeholder="e.g. 2306" style="flex:1"><button class="btn main" data-a="lateAdd">Add</button></div><div class="note">Type any request number you entered late. Only its articles that are in this count are used.</div></div>' +
    man.map(card).join('') + (sure.length && man.length ? '<div class="shead"><div><h2>Found by JV</h2><span>Entered in JV after the lock</span></div></div>' : '') +
    sure.map(card).join('') + (!G.length ? '<div class="note" style="text-align:center;padding:6px">JV found no requests entered after the lock. Add them by number above.</div>' : '') +
    (mb.length ? '<div class="shead"><div><h2>Entry time not known</h2><span>Entered after this count was started, before JV kept entry times. Tick only the ones you entered late.</span></div></div>' + mb.map(card).join('') : '') +
    '<button class="btn main full" data-a="lateUse"' + (onG.length ? '' : ' disabled') + '>Update calculations · ' + onG.length + ' request' + (onG.length === 1 ? '' : 's') + '</button><div class="note" style="text-align:center">The count stays locked. You can undo this later.</div>';
}
function vEmpEntry(x) {
  const pi = Math.min(ui.empTab || 0, x.people.length - 1), q = x.people[pi];
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="empHome">‹ Back</button><h1 style="margin-top:10px">Enter results</h1><div class="sub">Round ' + x.round + ' · ' + (x.draftAt ? 'draft saved ' + esc(fmtDT(x.draftAt)) : 'not saved as draft yet') + '. Type the counts from each sheet. The photo stays above for checking.</div></div></header><main>';
  h += stockCard() + '<button class="btn full" data-a="empSys">Update system stock</button><div class="grid2"><button class="btn" data-a="empDraftSave">Save draft</button><button class="btn danger-t" data-a="empDiscard" data-v="' + x.id + '">Discard this cycle</button></div>';
  h += '<div class="seg">' + x.people.map((p, i) => { const f = p.codes.filter(c => p.vals[c] && p.vals[c].cnt !== '' && p.vals[c].cnt != null).length; return '<button data-a="empTab" data-v="' + i + '" class="' + (i === pi ? 'on' : '') + '">' + esc(p.name.split(' ')[0]) + (f === p.codes.length ? ' ' + ICK + '' : ' ' + f + '/' + p.codes.length) + '</button>'; }).join('') + '</div>';
  h += '<div class="card pad col" style="gap:10px"><b>Counts by Excel</b><div class="note">' + (q.xl ? '<span class="xtag">Filled from Excel</span> ' + esc(hrsDT(q.xl.at)) + ' · yellow cells came from the file' : 'Download ' + esc(q.name) + '\'s sheet, fill it, then upload it here (Excel or CSV). Two batches of one article? Add another row with the same Item Code. Dates as DD-MM-YYYY.') + '</div>' +
    '<div class="grid2"><button class="btn" data-a="empXlDown" data-v="' + pi + '">Download Excel</button><button class="btn main" data-a="empXlUp" data-v="' + pi + '">Upload Excel</button></div></div>';
  { const nc = q.cp ? Object.keys(q.cp).filter(c => q.codes.includes(c)).length : 0;
    h += '<div class="card pad col" style="gap:10px"><b>Copy values</b><div class="note">' + (nc ? '<span class="cptag">Copied</span> ' + nc + ' from ' + esc(q.cpFrom || '') + ' · purple boxes. Check them against the signed sheet.' : 'Fill ' + esc(q.name.split(' ')[0]) + '\'s boxes from saved counts, then check against the signed sheet. Batches are copied too.') + '</div>' +
      '<div class="grid2"><button class="btn" data-a="empCpRecent" data-v="' + pi + '">Copy recent values</button><button class="btn" data-a="empCpPick" data-v="' + pi + '">From a saved count</button></div>' +
      '<button class="stkrow" data-a="empCpOver" style="padding:4px 0"><span class="zwck' + (ui.empCpOver ? ' on' : '') + '">' + (ui.empCpOver ? '' + ICK + '' : '') + '</span><span class="sn"><b style="font-size:14px">Also replace boxes I already typed</b><span class="mono">Off: only empty boxes are filled</span></span></button></div>'; }
  h += '<div class="card pad col" style="gap:8px"><div class="row"><b>Signed sheet photos · ' + q.photos.length + '</b><button class="btn sm" data-a="empPhoto" data-v="' + pi + '">+ Add photo</button></div>' +
    (q.photos.length ? '<div class="wrap" style="gap:8px">' + q.photos.map((ph, k) => '<span style="position:relative;display:inline-block"><img src="' + esc(paperSrc(ph.id)) + '" data-a="empZoom" data-v="' + esc(ph.id) + '" style="width:96px;height:128px;object-fit:cover;border-radius:12px;border:1px solid #E4E1EC"><button class="xbtn" data-a="empPhotoDel" data-v="' + pi + '|' + k + '" style="position:absolute;top:4px;right:4px;background:#fff">×</button></span>').join('') + '</div>' : '<div class="note">Add a photo of the signed sheet. It is printed at the end of the result PDF.</div>') + '</div>';
  h += '<div class="card pad col" style="gap:8px"><b>Submitted on the sheet</b><div class="grid2"><label class="f">Date<input type="date" data-empv="' + pi + '|subDate" value="' + esc(q.subDate || '') + '"></label><label class="f">Time (Hrs)<input type="text" inputmode="numeric" maxlength="4" data-empv="' + pi + '|subTime" value="' + esc(q.subTime || '') + '" placeholder="HHMM"></label></div></div>';
  h += '<div class="card" style="overflow:hidden"><div style="display:grid;grid-template-columns:1fr 78px 96px;gap:6px;padding:10px 14px;background:#2C2E33;color:#fff;font:700 12px DM Sans,system-ui"><span>Item</span><span style="text-align:right">Count</span><span>Remarks</span></div>' +
    q.codes.map(c => { const v = q.vals[c] || {}, B = empBGet(v), xl = q.xl && q.xl.codes && q.xl.codes[c], mv = B.length > 0;
      return '<div style="padding:8px 14px;border-bottom:1px solid #F0EEF4' + (v.cnt === '' || v.cnt == null ? '' : '') + '"><div style="display:grid;grid-template-columns:1fr 78px 96px;gap:6px;align-items:center"><span><b style="font-size:14px">' + esc(itemName(c)) + '</b><div class="mono note">' + esc(c) + ' · ' + esc(itemUom(c)) + '</div></span>' +
        '<input type="number" inputmode="decimal" data-empc="' + pi + '|' + esc(c) + '|cnt" value="' + esc(v.cnt == null ? '' : v.cnt) + '" style="height:42px;text-align:right"' + (xl && v.cnt !== '' && v.cnt != null ? ' class="xin"' : q.cp && q.cp[c] && v.cnt !== '' && v.cnt != null ? ' class="cpin"' : '') + (mv ? ' readonly' : '') + '>' +
        '<input type="text" data-empc="' + pi + '|' + esc(c) + '|rem" value="' + esc(v.rem || '') + '" placeholder="Remarks" style="height:42px"></div>' +
        bTable('e:' + pi + ':' + c, B, itemUom(c), true, c, null) + '</div>'; }).join('') + '</div>';
  h += '<div class="grid2"><button class="btn" data-a="empNext">' + (pi < x.people.length - 1 ? 'Save · next person' : 'Save') + '</button><button class="btn main" data-a="empMakeDraft">Done · make draft</button></div>';
  h += '<button class="btn ghost full" data-a="empBackPrint">Back to the printed sheets</button>';
  return h + '</main>';
}
function xlNorm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function xlDate(v) { if (v === '' || v == null) return ''; let d = null;
  if (v instanceof Date) d = new Date(v.getTime() + 12 * 3600e3);
  else if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v).trim())) { const n = Number(v); if (n > 20000 && n < 80000) { const u = new Date(Math.round((n - 25569) * 86400000)); return u.getUTCFullYear() + '-' + pad(u.getUTCMonth() + 1) + '-' + pad(u.getUTCDate()); } return null; }
  else { const t = String(v).trim(), M = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }; let m;
    const yy = y => (y < 100 ? 2000 + y : y);
    if ((m = t.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) d = { y: +m[1], m: +m[2], d: +m[3] };
    else if ((m = t.match(/^(\d{1,2})[-\/. ](\d{1,2})[-\/. ](\d{2,4})$/))) d = { y: yy(+m[3]), m: +m[2], d: +m[1] };
    else if ((m = t.match(/^(\d{1,2})[-\/ ,]*([a-z]{3})[a-z]*[-\/ ,]*(\d{2,4})$/i)) && M[m[2].toLowerCase()]) d = { y: yy(+m[3]), m: M[m[2].toLowerCase()], d: +m[1] };
    else if ((m = t.match(/^([a-z]{3})[a-z]*[-\/ ,]*(\d{1,2})[-\/ ,]+(\d{2,4})$/i)) && M[m[1].toLowerCase()]) d = { y: yy(+m[3]), m: M[m[1].toLowerCase()], d: +m[2] };
    else if ((m = t.match(/^(\d{1,2})[-\/.](\d{2,4})$/))) d = { y: yy(+m[2]), m: +m[1], d: 1 };
    if (!d || d.m < 1 || d.m > 12 || d.d < 1 || d.d > 31) return null; return d.y + '-' + pad(d.m) + '-' + pad(d.d); }
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function xlTime(v) { if (v === '' || v == null) return ''; if (v instanceof Date) return pad(v.getHours()) + pad(v.getMinutes());
  if (typeof v === 'number' && v < 1) { const m = Math.round(v * 1440); return pad(Math.floor(m / 60) % 24) + pad(m % 60); }
  const t = String(v).trim().toLowerCase(), m = t.match(/^(\d{1,2})[:.]?(\d{2})\s*(am|pm)?/); if (!m) return null; let h = +m[1]; if (m[3] === 'pm' && h < 12) h += 12; if (m[3] === 'am' && h === 12) h = 0; return h > 23 || +m[2] > 59 ? null : pad(h) + m[2]; }
const XL_BNO = /(?:batch\s*(?:no\.?|number|#)?|b\.?\s*no\.?|lot\s*(?:no\.?)?)\s*[:#\-]?\s*([a-z0-9][a-z0-9\-\/]*\d[a-z0-9\-\/]*|\d[a-z0-9\-\/]*)/i;
function empXlParse(rows, x, pi) { const q = x.people[pi], R = { pi, file: '', meta: {}, recs: {}, unknown: [], badCnt: [], badDate: [], dup: [], fromRem: [], blank: [], warn: '' };
  const hi = rows.findIndex(r => r.some(c => xlNorm(c) === 'item code')); if (hi < 0) { R.err = 'No “Item Code” column found. Use the sheet from Download Excel.'; return R; }
  rows.slice(0, hi).forEach(r => { const k = xlNorm(r[0]); if (k) R.meta[k] = r[1]; });
  const H = rows[hi].map(xlNorm), col = (...n) => H.findIndex(h => n.includes(h));
  const ci = { code: col('item code'), cnt: col('physical count', 'count', 'counted', 'qty', 'quantity'), bno: col('batch no', 'batch', 'batch number', 'lot no'), mfd: col('mfg date', 'mfg', 'mfd', 'manufacturing date'), exp: col('expiry date', 'expiry', 'exp', 'exp date'), rem: col('remarks', 'remark') };
  if (ci.cnt < 0) { R.err = 'No “Physical Count” column found.'; return R; }
  const mine = new Set(q.codes);
  rows.slice(hi + 1).forEach((r, k) => { const rowNo = hi + 2 + k, code = String(r[ci.code] == null ? '' : r[ci.code]).trim().toUpperCase(); if (!code) return;
    const g = j => (j >= 0 && r[j] != null ? r[j] : ''), cRaw = g(ci.cnt), rem0 = String(g(ci.rem)).trim();
    if (!mine.has(code)) { if (String(cRaw).trim() !== '') R.unknown.push({ rowNo, code }); return; }
    if (String(cRaw).trim() === '') { return; }
    const n = typeof cRaw === 'number' ? cRaw : parseFloat(String(cRaw).replace(/,/g, '').trim());
    if (isNaN(n) || !/^-?[\d.,\s]+$/.test(String(cRaw).trim())) { R.badCnt.push({ rowNo, code, v: String(cRaw) }); return; }
    const mfd = xlDate(g(ci.mfd)), exp = xlDate(g(ci.exp)); if (mfd === null || exp === null) R.badDate.push({ rowNo, code, v: [mfd === null ? g(ci.mfd) : '', exp === null ? g(ci.exp) : ''].filter(Boolean).join(' / ') });
    let bno = String(g(ci.bno)).trim(), rem = rem0, mv = null; if (!bno && rem0) { const m = rem0.match(XL_BNO); if (m) { mv = { code, from: rem0, bno: m[1].toUpperCase(), rest: rem0.replace(m[0], '').replace(/^[\s,;·\-]+|[\s,;·\-]+$/g, '') }; R.fromRem.push(mv); } }
    (R.recs[code] = R.recs[code] || []).push({ qty: Math.round(n * 1000) / 1000, bno, mfd: mfd || '', exp: exp || '', rem, mv }); });
  q.codes.forEach(c => { if (!R.recs[c]) R.blank.push(c); else if (R.recs[c].length > 1) R.dup.push(c); });
  R.sub = { date: xlDate(R.meta['submission date']) || '', time: xlTime(R.meta['submission time']) || '' }; R.moveBno = true;
  const U = S.xlUse || {}; R.has = { bno: ci.bno >= 0 || R.fromRem.length > 0, mfd: ci.mfd >= 0, exp: ci.exp >= 0 }; R.use = { bno: U.bno !== false, mfd: U.mfd !== false, exp: U.exp !== false }; return R; }
function empXlApply(x, R) { const q = x.people[R.pi], codes = {};
  const U = R.use || { bno: true, mfd: true, exp: true }, mv = U.bno && R.moveBno;
  Object.entries(R.recs).forEach(([c, L]) => { const B = L.map(b => ({ qty: b.qty, bno: U.bno ? (b.bno || (mv && b.mv ? b.mv.bno : '')) : '', mfd: U.mfd ? b.mfd : '', exp: U.exp ? b.exp : '', rem: mv && b.mv ? b.mv.rest : b.rem }));
    const v = q.vals[c] = q.vals[c] || {}, tot = Math.round(B.reduce((t, b) => t + b.qty, 0) * 1000) / 1000;
    v.cnt = String(tot); v.rem = B.map(b => b.rem).filter(Boolean).join(' · ');
    if (B.length > 1) { v.vars = B; v.bno = ''; v.mfd = ''; v.exp = ''; } else { delete v.vars; if (U.bno) v.bno = B[0].bno; if (U.mfd) v.mfd = B[0].mfd; if (U.exp) v.exp = B[0].exp; }
    codes[c] = 1; });
  if (R.sub.date) q.subDate = R.sub.date; if (R.sub.time) q.subTime = R.sub.time;
  q.xl = { at: new Date().toISOString(), file: R.file, codes }; save(); }
function empXlDown(x, pi) { if (!window.XLSX) { toast('Excel tools not loaded yet. Check internet and try again.'); return; } const q = x.people[pi];
  const dmy = iso => { const d = P(iso); return pad(d.d) + '-' + pad(d.m) + '-' + d.y; };
  const A = [[(EMP().title || 'JV Daily Cycle Count') + ' · ' + (EMP().store || S.me.storeName || 'Ration Store')], [],
    ['Employee', q.name], ['Emp code', q.code || ''], ['Count date', dmy(isoOf(new Date(x.createdAt || Date.now())))], ['Submission date', ''], ['Submission time', ''], [],
    ['Item Code', 'Item Name', 'UOM', 'Physical Count', 'Batch No', 'Mfg Date', 'Expiry Date', 'Remarks']];
  q.codes.forEach(c => A.push([c, itemName(c), itemUom(c), '', '', '', '', '']));
  const ws = XLSX.utils.aoa_to_sheet(A); ws['!cols'] = [13, 30, 8, 15, 14, 13, 13, 28].map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Count sheet');
  saveBlobB64(XLSX.write(wb, { type: 'base64', bookType: 'xlsx' }), 'Employee-Count-Sheet-' + q.name.replace(/[^A-Za-z0-9]+/g, '-') + '-' + today() + '.xlsx', XMIME); }
function empXlPick(pi) { let i = document.getElementById('empXlIn'); if (!i) { i = document.createElement('input'); i.type = 'file'; i.id = 'empXlIn'; i.className = 'hidden';
    i.accept = '.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv'; document.body.appendChild(i);
    i.addEventListener('change', async () => { const f = i.files[0]; i.value = ''; const x = empCur(); if (!f || !x) return; if (!window.XLSX) { toast('Excel tools not loaded yet. Check internet and try again.'); return; }
      loader(true, 'Reading the sheet'); try { const wb = await readWorkbook(f); const R = empXlParse(rowsOf(wb.Sheets[wb.SheetNames[0]]), x, ui.empXlFor); R.file = f.name; ui.sheet = { kind: 'empXl', R }; renderSheet(); }
      catch (e) { toast('Could not read this file. Save it as .xlsx or .csv and try again.'); } finally { loader(false); } }); }
  ui.empXlFor = pi; i.click(); }
function shEmpXl() { const R = ui.sheet.R, x = empCur(), q = x && x.people[R.pi]; if (!q) return '';
  let h = '<div class="row"><h2>Excel read</h2><button class="btn sm ghost" data-a="closeSheet">Cancel</button></div>';
  if (R.err) return h + '<div class="banner t-no" style="display:block">' + esc(R.err) + '</div>';
  const filled = Object.keys(R.recs).length, nB = R.use.bno ? Object.values(R.recs).flat().filter(b => b.bno || b.mv).length : 0, nD = Object.values(R.recs).flat().filter(b => (R.use.mfd && b.mfd) || (R.use.exp && b.exp)).length, nR = Object.values(R.recs).flat().filter(b => b.rem).length;
  h += '<div class="note">' + esc(R.file) + ' · ' + esc(q.name) + (R.sub.date ? ' · submitted ' + esc(fmtLong(R.sub.date)) + (R.sub.time ? ' · ' + esc(R.sub.time) + ' Hrs' : '') : '') + '</div>';
  h += '<div class="card pad col" style="gap:8px"><div class="row"><b>' + filled + ' of ' + q.codes.length + ' articles filled</b>' + pill(filled ? 'Ready' : 'Nothing to fill', filled ? 'c-ok' : 'c-gy') + '</div>' +
    '<div class="scrow"><span class="sc ok">' + filled + ' counts</span>' + (nB ? '<span class="sc ok">' + nB + ' with Batch No</span>' : '') + (nD ? '<span class="sc ok">' + nD + ' with dates</span>' : '') + (nR ? '<span class="sc ok">' + nR + ' remarks</span>' : '') + '</div></div>';
  const L = [];
  R.dup.forEach(c => { const B = R.recs[c]; L.push('<b>' + esc(itemName(c)) + '</b> (' + esc(c) + ') has ' + B.length + ' rows → counts added: ' + B.map(b => num(b.qty)).join(' + ') + ' = <b>' + num(B.reduce((t, b) => t + b.qty, 0)) + ' ' + esc(itemUom(c)) + '</b>, all batches kept'); });
  if (R.blank.length) L.push(R.blank.length + ' left blank → stay “not counted”: ' + R.blank.slice(0, 6).map(c => '<b>' + esc(itemName(c)) + '</b>').join(', ') + (R.blank.length > 6 ? ' +' + (R.blank.length - 6) : ''));
  R.badCnt.forEach(e => L.push('<span style="color:#B4233F">Row ' + e.rowNo + ': count “' + esc(e.v) + '” for ' + esc(e.code) + ' is not a number → skipped</span>'));
  R.badDate.filter(() => R.use.mfd || R.use.exp).forEach(e => L.push('<span style="color:#B4233F">Row ' + e.rowNo + ': date “' + esc(e.v) + '” for ' + esc(e.code) + ' not understood → left empty</span>'));
  R.unknown.forEach(e => L.push('<span style="color:#B4233F">Row ' + e.rowNo + ': <b>' + esc(e.code) + '</b> is not in ' + esc(q.name) + '\'s list → skipped</span>'));
  if (L.length) h += '<div class="card pad col" style="gap:8px"><b>Check these ' + L.length + '</b>' + L.map(t => '<div class="note">• ' + t + '</div>').join('') + '</div>';
  const opt = [['bno', 'Batch No'], ['mfd', 'Mfg date'], ['exp', 'Expiry date']].filter(([k]) => R.has[k]);
  if (opt.length) h += '<div class="card pad col" style="gap:6px"><b>Columns to import</b><div class="note">Physical Count and Remarks are always imported.</div>' + opt.map(([k, l]) => '<label class="chk"><input type="checkbox" data-a="empXlUse" data-k="' + k + '"' + (R.use[k] ? ' checked' : '') + '> ' + l + '</label>').join('') + '</div>';
  if (R.fromRem.length && R.use.bno) h += '<div class="card pad col" style="gap:8px"><div class="row"><b>Batch No found in Remarks</b><span class="sc gd">' + R.fromRem.length + '</span></div>' +
    R.fromRem.map(m => '<div class="note">• <b>' + esc(itemName(m.code)) + '</b>: “' + esc(m.from) + '” → Batch No <b>' + esc(m.bno) + '</b></div>').join('') +
    '<label class="chk"><input type="checkbox" data-a="empXlMv"' + (R.moveBno ? ' checked' : '') + '> Move them to the Batch No column</label></div>';
  h += '<button class="btn main full" data-a="empXlFill"' + (filled ? '' : ' disabled') + '>Fill ' + esc(q.name) + '\'s counts</button><div class="note" style="text-align:center">Nothing is locked. You can still edit every cell before Done.' + (Object.keys(q.vals).some(c => q.vals[c] && q.vals[c].cnt !== '' && q.vals[c].cnt != null) ? ' Counts already typed for these articles will be replaced.' : '') + '</div>';
  return h; }
function empDiscard(x) {
  if (!x) return; if (x.countId) S.counts = (S.counts || []).filter(c => String(c.id) !== String(x.countId));
  x.status = 'void'; x.discardedAt = new Date().toISOString(); delete x.countId;
}
const EMP_ST = { print: ['Counting on paper', 'c-gd'], entry: ['Entering results', 'c-gd'], draft: ['Draft to review', 'c-in'], done: ['Saved · locked', 'c-ok'], void: ['Discarded', 'c-gy'] };
function vEmpLog() {
  const L = EMP().sessions.slice().reverse();
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="empHome">‹ Back</button><h1 style="margin-top:10px">Employee count history</h1><div class="sub">Every employee cycle: on paper, being entered, draft, saved or discarded.</div></div></header><main>';
  if (!L.length) h += '<div class="card pad note">No employee cycles yet.</div>';
  L.forEach(x => { const a = x.people.reduce((t, q) => t + q.codes.length, 0), c = x.countId ? (S.counts || []).find(k => String(k.id) === String(x.countId)) : null, sm = c && c.status === 'done' ? countSummary(c) : null, T = EMP_ST[x.status] || ['', 'c-gy'];
    h += '<button class="card pad tap col" style="gap:6px' + (x.status === 'void' ? ';opacity:.7' : '') + '" data-a="' + (x.status === 'void' ? 'empLogNo' : 'empOpenSess') + '" data-v="' + x.id + '"><div class="row"><b class="ttl">Round ' + x.round + ' · ' + esc(hrsDT(x.lockedAt || x.discardedAt || x.createdAt)) + '</b>' + pill(T[0], T[1]) + '</div>' +
      meta([a + ' articles', x.people.map(q => esc(q.name.split(' ')[0])).join(', '), sm ? sm.m + ' match · ' + sm.ex + ' excess · ' + sm.sh + ' short' : '']) + '</button>'; });
  return h + '</main>';
}
function empMakeDraft(x) {
  const c = { id: nid(), date: today(), status: 'draft', mode: 'emp', emp: x.id, startedAt: new Date().toISOString(), by: meTag(), stockAt: S.stockAt, fill: 'emp', inclHold: !!(S.cntHold || {}).emp, items: [] };
  x.people.forEach((q, pi) => q.codes.forEach(code => { const st = S.stock[code] || {}, v = q.vals[code] || {}, cnt = v.cnt == null ? '' : String(v.cnt);
    const it = { code, name: st.name || itemName(code), uom: st.uom || itemUom(code), system: st.qty || 0, physical: cnt, by: pi, rem: v.rem || '' };
    if (v.vars && v.vars.length) { it.variants = v.vars.map(b => ({ qty: String(b.qty), bno: b.bno || '', mfd: b.mfd || '', exp: b.exp || '' })); syncPhysical(it); }
    else if ((v.mfd || v.exp || v.bno) && cnt !== '') it.variants = [{ qty: cnt, bno: v.bno || '', mfd: v.mfd || '', exp: v.exp || '' }];
    c.items.push(it); }));
  S.counts = S.counts || []; S.counts.push(c); x.status = 'draft'; x.countId = c.id; save(); return c;
}
function empLock(c) {
  const x = EMP().sessions.find(k => String(k.id) === String(c.emp)); if (!x) return;
  const R = EMP().round; c.items.forEach(i => { if (i.physical !== '' && i.physical != null) { R.counted[i.code] = 1; delete R.missed[i.code]; } else R.missed[i.code] = 1; });
  x.people.forEach(q => q.codes.forEach(code => { if (!c.items.some(i => i.code === code)) R.missed[code] = 1; }));
  x.status = 'done'; x.lockedAt = c.doneAt;
}
/* sheets & result PDFs */
function empRowsPlan(n, A, SIGN, maxH) {
  for (let P = 1; P < 40; P++) { for (let rh = Math.min(maxH, (P * A - SIGN) / n); rh >= 6.2; rh -= 0.05) { const full = Math.floor(A / rh), last = Math.floor((A - SIGN) / rh);
    if ((P - 1) * full + last >= n) { const rows = []; let rest = n; for (let k = 0; k < P - 1; k++) { const t = Math.min(full, rest - 1); rows.push(t); rest -= t; } if (rest > 0 && rest <= last) { rows.push(rest); return { rh, rows }; } } } }
  return { rh: 7, rows: [n] };
}
function empSheetDef() {
  const p = rptPref('empSheet'), x = empCur(), off = (ui.sheet && ui.sheet.rowOff) || {}, all = [];
  if (x) x.people.forEach((q, pi) => q.codes.forEach(c => all.push({ _k: pi + '|' + c, _p: pi, _lab: itemName(c), _sub: c + ' · ' + q.name, 'Item Code': c, 'Item Name': itemName(c), UOM: itemUom(c), 'Physical Count': '', 'Batch No': '', 'Mfg. Date': '', 'Expiry Date': '', Remarks: '' })));
  const K = ['Item Code', 'Item Name', 'UOM', 'Physical Count', 'Batch No', 'Mfg. Date', 'Expiry Date', 'Remarks'];
  return { cols: K.map(k => [k, k]), all, rows: all.filter(r => !off[r._k]), x, file: 'Employee-Count-Sheets-' + (x ? isoOf(new Date(x.createdAt)) : '') };
}
function catPass(p, code) { return !(p.catOff || []).includes(itemCat(code)); }
function catIdx(code) { const i = ARTS_CATS.findIndex(x => x[0] === itemCat(code)); return i < 0 ? 99 : i; }
function catInfo(k) { return ARTS_CATS.find(x => x[0] === k) || ['misc', 'Miscellaneous / Other', '#9AA0A6']; }
function hexRGB(h) { const m = String(h).replace('#', ''); return [0, 2, 4].map(i => parseInt(m.slice(i, i + 2), 16)); }
function catCard(type, codes) { const p = rptPref(type), off = p.catOff || [], N = {}; codes.forEach(c => { const k = itemCat(c); N[k] = (N[k] || 0) + 1; }); const inN = codes.filter(c => !off.includes(itemCat(c))).length;
  return '<div class="card pad col" style="gap:8px"><div class="row"><h3>Sections</h3><span class="note">' + inN + ' of ' + codes.length + ' articles</span></div><div class="note">Same sections as Pending articles. Tap to include or leave out. Saved for next time.</div>' +
    '<div class="fchips" style="flex-wrap:wrap">' + ARTS_CATS.map(([k, l, col]) => '<button class="chip catc' + (off.includes(k) ? '' : ' on') + '" data-a="catTog" data-v="' + k + '"><span class="cdot2" style="background:' + col + '"></span>' + esc(l) + ' <i>' + (N[k] || 0) + '</i></button>').join('') + '</div>' +
    '<div class="grid2"><button class="btn sm" data-a="catAll" data-v="on">Select all</button><button class="btn sm" data-a="catAll" data-v="off">Clear all</button></div>' +
    '<label class="chk"><input type="checkbox" data-a="rpTog" data-k="catGrp"' + (p.catGrp !== false ? ' checked' : '') + '> Group rows by section</label></div>'; }
function pendConsData() { const o = rptPref('pending'); let L = S.lines.filter(isPending); const allSt = [...new Set(L.map(l => l.store))].sort(byStore);
  if (o.pSt === 'pick' && (o.pPick || []).length) L = L.filter(l => o.pPick.includes(l.store));
  const RQ = {}, A = {}, rd = x => Math.round(x * 1000) / 1000;
  L.forEach(l => { const k = l.req || '–', r = RQ[k] = RQ[k] || { req: k, store: l.store, date: l.date }; if (l.date < r.date) r.date = l.date;
    const s0 = S.stock[l.code], a = A[l.code] = A[l.code] || { code: l.code, name: itemName(l.code), uom: itemUom(l.code), stock: s0 ? Number(s0.qty) || 0 : 0, tot: 0, by: {} }; const q = Number(l.qty) || 0; a.tot += q; a.by[k] = rd((a.by[k] || 0) + q); });
  const reqs = Object.values(RQ).sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.req).localeCompare(String(b.req), undefined, { numeric: true }));
  let arts = Object.values(A).map(a => Object.assign(a, { tot: rd(a.tot), after: rd(a.stock - a.tot), n: Object.keys(a.by).length }));
  const codesAll = arts.map(a => a.code); arts = arts.filter(a => catPass(o, a.code));
  const short = arts.filter(a => a.after < 0).length; if (o.pShort) arts = arts.filter(a => a.after < 0);
  arts.sort(o.pSort === 'az' ? (a, b) => a.name.localeCompare(b.name) : o.pSort === 'most' ? (a, b) => b.tot - a.tot || a.name.localeCompare(b.name) : (a, b) => a.after - b.after || a.name.localeCompare(b.name));
  if (o.catGrp !== false) arts.sort((a, b) => catIdx(a.code) - catIdx(b.code));
  return { o, arts, codesAll, reqs: reqs.filter(r => arts.some(a => a.by[r.req] != null)), lines: L.filter(l => arts.some(a => a.code === l.code)).length, stores: new Set(L.filter(l => arts.some(a => a.code === l.code)).map(l => l.store)).size, short, allSt }; }
function pendConsPdf(p) { const P = pendConsData(), o = P.o, doc = pdfDoc(true); if (!doc) return; if (!P.arts.length) { toast('Nothing pending to print.'); return; }
  const W = doc.internal.pageSize.getWidth(), now = new Date().toISOString(), fs = p.font === 's' ? 7.4 : p.font === 'b' ? 9.6 : 8.4, RED = [176, 36, 74], RBG = [252, 237, 241];
  const offC = ARTS_CATS.filter(x => (o.catOff || []).includes(x[0])).map(x => x[1]);
  const sub = (p.sub || S.me.storeName || 'Ration Store') + ' · ' + (o.pSt === 'pick' && (o.pPick || []).length ? o.pPick.map(twNick).join(', ') : 'all pending requests') + (offC.length ? ' · ' + ARTS_CATS.filter(x => !offC.includes(x[1])).map(x => x[1]).join(', ') : '') + (o.pShort ? ' · only short of stock' : '');
  const fmtA = x => x < 0 ? '−' + num(-x) : num(x), RQ = {}; P.reqs.forEach(r => RQ[r.req] = r);
  const head = t => { cleanHead(doc, t, sub, now); return cleanTiles(doc, 29, [['Requests', P.reqs.length], ['Stores', P.stores], ['Articles', P.arts.length], ['Request lines', P.lines], ['Short of stock', P.short]], { 'Short of stock': RED }); };
  const base = { margin: { left: 12, right: 12, bottom: 14 }, headStyles: { fillColor: [44, 46, 51], textColor: 255, fontStyle: 'bold', fontSize: fs - 0.4, valign: 'middle', cellPadding: { top: 2, bottom: 2, left: 1.6, right: 1.6 } },
    styles: { fontSize: fs, textColor: INK, lineColor: [221, 221, 226], lineWidth: { bottom: 0.2 }, valign: 'middle', cellPadding: { top: 1.8, bottom: 1.8, left: 1.6, right: 1.6 } }, alternateRowStyles: { fillColor: [249, 249, 250] } };
  const chipT = (r, q) => [r.req, (o.pStore ? twNick(r.store) : '') + (o.pDate ? (o.pStore ? ' ' : '') + mdy(r.date).replace(/, \d{4}$/, '') : ''), num(q)];
  const cons = () => { const y0 = head('Pending · Consolidated by article');
    const C = [['#', 7, 'center'], ['Item code', 16], ['Item', 46], ['UOM', 11, 'center']].concat(o.pStock ? [['Stock now', 15, 'right'], ['Total pending', 17, 'right'], ['After all issued', 18, 'right']] : [['Total pending', 17, 'right']]).concat([['Reqs', 10, 'center'], ['Request No · ' + (o.pStore ? 'Store · ' : '') + 'Qty', null]]);
    const RC = C.length - 1, cs = {}; C.forEach((c, i) => { cs[i] = { halign: c[2] || 'left' }; if (c[1]) cs[i].cellWidth = c[1]; });
    const fsc = fs - 1.2, pad = 1.6, gap = 1.6, chH = 4.4;
    const chipW = t => { doc.setFont('helvetica', 'bold'); doc.setFontSize(fsc); let w = doc.getTextWidth(t[0]); doc.setFont('helvetica', 'normal'); if (t[1]) w += doc.getTextWidth(' ' + t[1]); w += doc.getTextWidth(' · '); doc.setFont('helvetica', 'bold'); w += doc.getTextWidth(t[2]); return w + pad * 2; };
    const lay = (a, wid) => { const rows = [[]]; let x = 0; Object.keys(a.by).sort((m, n) => String((RQ[m] || {}).date).localeCompare(String((RQ[n] || {}).date)) || String(m).localeCompare(String(n), undefined, { numeric: true })).forEach(k => { const t = chipT(RQ[k] || { req: k, store: '', date: '' }, a.by[k]), w = chipW(t); if (x && x + w > wid) { rows.push([]); x = 0; } rows[rows.length - 1].push([t, w]); x += w + gap; }); return rows; };
    const RW = []; let lastK = null; P.arts.forEach(a => { const k = itemCat(a.code); if (o.catGrp !== false && k !== lastK) { const G = P.arts.filter(x => itemCat(x.code) === k), ci = catInfo(k); RW.push({ h: 1, k, lab: '      ' + ci[1] + '     ' + G.length + ' article' + (G.length === 1 ? '' : 's') + ' · ' + num(Math.round(G.reduce((t, x) => t + x.tot, 0) * 1000) / 1000) + ' pending' + (o.pStock ? ' · ' + G.filter(x => x.after < 0).length + ' short' : '') }); lastK = k; } RW.push({ a }); });
    let no = 0; const body = RW.map(w => w.h ? [{ content: w.lab, colSpan: C.length }] : [++no, w.a.code, w.a.name, w.a.uom].concat(o.pStock ? [num(w.a.stock), num(w.a.tot), fmtA(w.a.after)] : [num(w.a.tot)]).concat([w.a.n, '']));
    let wid = 0; const LAY = {};
    doc.autoTable(Object.assign({}, base, { startY: y0, head: [C.map(c => c[0])], body, columnStyles: cs, rowPageBreak: 'avoid',
      didParseCell: d => { const k = C[d.column.index][0]; if (d.section === 'head') { d.cell.styles.halign = C[d.column.index][2] || 'left'; return; } const w = RW[d.row.index]; if (w.h) { d.cell.styles.fillColor = [241, 241, 244]; d.cell.styles.fontStyle = 'bold'; d.cell.styles.halign = 'left'; d.cell.styles.lineWidth = { top: 0.4, bottom: 0.2 }; d.cell.styles.lineColor = [44, 46, 51]; return; } const a = w.a;
        if (k === 'Item' || k === 'Total pending') d.cell.styles.fontStyle = 'bold';
        if (k === 'After all issued') { if (a.after < 0) { d.cell.styles.textColor = RED; d.cell.styles.fontStyle = 'bold'; d.cell.styles.fillColor = RBG; } else if (a.after === 0) { d.cell.styles.textColor = [162, 106, 0]; d.cell.styles.fontStyle = 'bold'; } }
        if (d.column.index === RC) { if (!wid) wid = Math.max(30, W - 24 - C.slice(0, RC).reduce((n, c) => n + (c[1] || 0), 0)) - 3.2; const L2 = LAY[d.row.index] = lay(a, wid); d.cell.text = L2.map(() => ' '); d.cell.styles.minCellHeight = L2.length * (chH + 1.2) + 2.4; d.cell.styles.fontSize = 6; } },
      didDrawCell: d => { if (d.section === 'body' && RW[d.row.index] && RW[d.row.index].h) { doc.setFillColor(...hexRGB(catInfo(RW[d.row.index].k)[2])); doc.roundedRect(d.cell.x + 2, d.cell.y + d.cell.height / 2 - 1.6, 3.2, 3.2, 0.6, 0.6, 'F'); return; } if (d.section !== 'body' || d.column.index !== RC) return; const L2 = LAY[d.row.index] || []; let y = d.cell.y + (d.cell.height - (L2.length * (chH + 1.2) - 1.2)) / 2;
        L2.forEach(row => { let x = d.cell.x + 1.6; row.forEach(([t, w]) => { doc.setFillColor(244, 244, 246); doc.setDrawColor(217, 217, 223); doc.setLineWidth(0.2); doc.roundedRect(x, y, w, chH, 0.8, 0.8, 'FD');
          let tx = x + pad, ty = y + chH - 1.3; doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(fsc); doc.text(t[0], tx, ty); tx += doc.getTextWidth(t[0]);
          doc.setFont('helvetica', 'normal'); if (t[1]) { doc.setTextColor(80, 84, 92); doc.text(' ' + t[1], tx, ty); tx += doc.getTextWidth(' ' + t[1]); } doc.setTextColor(150, 152, 160); doc.text(' · ', tx, ty); tx += doc.getTextWidth(' · ');
          doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.text(t[2], tx, ty); x += w + gap; }); y += chH + 1.2; }); } }));
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.4); doc.setTextColor(107, 111, 118);
    doc.text((o.pSort === 'az' ? 'Sorted A–Z. ' : o.pSort === 'most' ? 'Sorted by most pending first. ' : 'Sorted by most short first. ') + (o.pStock ? 'Red = stock not enough for all requests. ' : '') + 'Each grey box is one request: Request No, ' + (o.pStore ? 'store, ' : '') + (o.pDate ? 'date, ' : '') + 'qty.' + (offC.length ? ' Left out: ' + offC.join(', ') + '.' : ''), 12, doc.lastAutoTable.finalY + 5, { maxWidth: W - 24 }); };
  const grid = () => { const per = 14, chunks = []; for (let i = 0; i < P.reqs.length; i += per) chunks.push(P.reqs.slice(i, i + per));
    chunks.forEach((RS, ci) => { if (ci) doc.addPage(); const y0 = head('Pending · Article × Request grid' + (chunks.length > 1 ? ' (' + (ci + 1) + ' of ' + chunks.length + ')' : ''));
      const C = [['Item', 44, 'left']].concat(o.pStock ? [['Stock now', 14, 'right']] : []).concat(RS.map(r => [r.req + '\n' + (o.pStore ? twNick(r.store) + '\n' : '') + mdy(r.date).replace(/, \d{4}$/, ''), null, 'center', r.req])).concat([['Total', 14, 'right']]).concat(o.pStock ? [['After all issued', 17, 'right']] : []);
      const cs = {}; C.forEach((c, i) => { cs[i] = { halign: c[2] }; if (c[1]) cs[i].cellWidth = c[1]; });
      const body = P.arts.map(a => [a.name + '\n' + a.code + ' · ' + a.uom].concat(o.pStock ? [num(a.stock)] : []).concat(RS.map(r => a.by[r.req] != null ? num(a.by[r.req]) : '·')).concat([num(a.tot)]).concat(o.pStock ? [fmtA(a.after)] : []));
      const foot = ['Articles per request'].concat(o.pStock ? [''] : []).concat(RS.map(r => P.arts.filter(a => a.by[r.req] != null).length)).concat(['']).concat(o.pStock ? [''] : []);
      doc.autoTable(Object.assign({}, base, { startY: y0, head: [C.map(c => c[0])], body, foot: [foot], showFoot: 'lastPage', columnStyles: cs, rowPageBreak: 'avoid',
        styles: Object.assign({}, base.styles, { lineWidth: 0.2, lineColor: [226, 226, 231] }), footStyles: { fillColor: [241, 241, 244], textColor: INK, fontStyle: 'bold', fontSize: fs - 0.4 },
        didParseCell: d => { const c = C[d.column.index]; if (d.section === 'head') { d.cell.styles.halign = c[2]; if (c[3]) d.cell.styles.fontSize = fs - 1.4; return; } if (d.section !== 'body') return; const a = P.arts[d.row.index];
          if (d.column.index === 0) { d.cell.styles.fontStyle = 'bold'; }
          if (c[3]) { if (a.by[c[3]] != null) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.fillColor = [238, 244, 255]; } else d.cell.styles.textColor = [196, 198, 204]; }
          if (c[0] === 'Total') d.cell.styles.fontStyle = 'bold';
          if (c[0] === 'After all issued' && a.after < 0) { d.cell.styles.textColor = RED; d.cell.styles.fontStyle = 'bold'; d.cell.styles.fillColor = RBG; } } }));
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.4); doc.setTextColor(107, 111, 118); doc.text('Read across for one article, down for one request. Dot = not in that request.' + (chunks.length > 1 ? ' Requests are split over ' + chunks.length + ' pages, ' + per + ' per page.' : ''), 12, doc.lastAutoTable.finalY + 5); }); };
  if (o.lay === 'grid') grid(); else { cons(); if (o.lay === 'both') { doc.addPage(); grid(); } }
  cleanFoot(doc); pdfSave(doc, 'Pending-' + (o.lay === 'grid' ? 'Grid' : 'Consolidated') + '-' + today() + '.pdf'); }
function ownSheetDef() {
  const p = rptPref('ownSheet'), c = (S.counts || []).find(k => String(k.id) === String(ui.countExportId)) || curCount(), all = [];
  let n0 = 0, lastK = null; const IT = c ? c.items.filter(i => catPass(p, i.code)).map(i => i) : []; if (c && p.catGrp !== false) IT.sort((a, b) => catIdx(a.code) - catIdx(b.code));
  IT.forEach(i => { const k = itemCat(i.code); if (p.catGrp !== false && k !== lastK) { const ci = catInfo(k), G = IT.filter(x => itemCat(x.code) === k); all.push({ _k: 'h:' + k, _t: 'h', _c: k, _lab: '      ' + ci[1] + '     ' + G.length + ' article' + (G.length === 1 ? '' : 's') }); lastK = k; } const n = n0++; const cur = (i.variants || []).filter(v => v.bno || v.mfd || v.exp), B = p.bRows === false ? [] : cur.length ? cur : copyBatchesFor(i.code, c), one = B.length === 1 ? B[0] : null;
    all.push({ _k: i.code, _t: 'm', '#': n + 1, 'Item Code': i.code, 'Item Name': i.name, UOM: i.uom, 'System Stock': num(Number(i.system) || 0), Expected: num(expOf(i, c)), 'Physical Count': B.length > 1 ? 'Total' : '', 'Batch No': one ? (one.bno || '') : '', 'Mfg. Date': one ? (one.mfd ? mdy(one.mfd) : '–') : '', 'Expiry Date': one ? (one.exp ? mdy(one.exp) : '–') : '', Remarks: '' });
    if (B.length > 1) { B.forEach((v, k) => all.push({ _k: i.code, _t: 'b', '#': '', 'Item Code': '', 'Item Name': 'batch ' + (k + 1), UOM: '', 'System Stock': '', Expected: '', 'Physical Count': '', 'Batch No': v.bno || '', 'Mfg. Date': v.mfd ? mdy(v.mfd) : '–', 'Expiry Date': v.exp ? mdy(v.exp) : '–', Remarks: '' }));
      if (p.bNew !== false) all.push({ _k: i.code, _t: 'n', '#': '', 'Item Code': '', 'Item Name': 'new batch', UOM: '', 'System Stock': '', Expected: '', 'Physical Count': '', 'Batch No': '', 'Mfg. Date': '', 'Expiry Date': '', Remarks: '' }); } });
  const K = ['#', 'Item Code', 'Item Name', 'UOM', 'System Stock', 'Expected', 'Physical Count', 'Batch No', 'Mfg. Date', 'Expiry Date', 'Remarks'];
  return { cols: K.map(k => [k, k]), all, rows: all, c, codesAll: c ? c.items.map(i => i.code) : [], file: 'Paper-Count-Sheet-' + (c ? c.date : today()) };
}
function ownSheetPdf(p, D) {
  const c = D.c; if (!c) return; const doc = pdfDoc(p.orient === 'l'); if (!doc) return;
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), GR = [107, 111, 118], fs = p.font === 's' ? 7.6 : p.font === 'b' ? 9.8 : 8.6, now = new Date().toISOString();
  const cols = orderedCols(p, D).filter(x => colOn(p, x[0])), R = D.rows;
  if (!R.some(r => r._t === 'm')) { toast('No articles to print. Check the sections you picked.'); return; }
  const AL = { '#': 'center', UOM: 'center', 'System Stock': 'right', Expected: 'right', 'Physical Count': 'center', 'Mfg. Date': 'center', 'Expiry Date': 'center' }, CW = { '#': 7, 'Item Code': 17, UOM: 12, 'System Stock': 17, Expected: 17, 'Physical Count': 21, 'Batch No': 21, 'Mfg. Date': 21, 'Expiry Date': 21 };
  const offC = ARTS_CATS.filter(x => (p.catOff || []).includes(x[0])).map(x => x[1]), nArt = R.filter(r => r._t === 'm').length, nB = R.filter(r => r._t === 'b').length;
  const sub = (p.sub || S.me.storeName || 'Ration Store') + (offC.length ? ' · ' + ARTS_CATS.filter(x => !offC.includes(x[1])).map(x => x[1]).join(', ') : ' · count on paper, then type into the app');
  const tiles = y => { const T = [['Count date', mdy(c.date)], ['Counted by', S.me.name || '–'], ['System stock as of', S.stockAt ? mdy(S.stockAt).replace(/, \d{4}$/, '') + ' · ' + hrs(S.stockAt) : '–'], ['Articles', nArt]].concat(nB ? [['Batch rows', nB]] : []), g = 3.5, tw = (W - 24 - g * (T.length - 1)) / T.length;
    T.forEach(([k, v], i) => { const x = 12 + i * (tw + g); doc.setDrawColor(214, 214, 219); doc.setLineWidth(0.3); doc.roundedRect(x, y, tw, 12.5, 2, 2, 'S');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.8); doc.setTextColor(...GR); doc.text(String(k).toUpperCase(), x + 3.5, y + 4.6);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...INK); doc.text(String(v), x + 3.5, y + 10, { maxWidth: tw - 6 }); }); return y + 17; };
  const head = () => { cleanHead(doc, (p.title || 'Daily Cycle Count') + ' · Paper sheet', sub, now); return tiles(28.5); };
  const TOP = head();
  const body = R.map(r => r._t === 'h' ? [{ content: r._lab, colSpan: cols.length }] : cols.map(x => cellText(r[x[0]], '\n')));
  const cs = {}; cols.forEach((x, i) => { cs[i] = { halign: AL[x[0]] || 'left' }; if (CW[x[0]]) cs[i].cellWidth = CW[x[0]]; });
  let alt = 0; const ALT = R.map(r => { if (r._t === 'm') alt++; return alt % 2 === 0; });
  doc.autoTable({ startY: TOP, margin: { top: TOP, left: 12, right: 12, bottom: 16 }, head: [cols.map(x => x[1])], body, columnStyles: cs, rowPageBreak: 'avoid', showHead: 'everyPage',
    headStyles: { fillColor: [44, 46, 51], textColor: 255, fontStyle: 'bold', fontSize: fs - 0.4, minCellHeight: 8.5, valign: 'middle', cellPadding: { top: 1.5, bottom: 1.5, left: 1.8, right: 1.8 } },
    styles: { fontSize: fs, textColor: INK, lineColor: [221, 221, 226], lineWidth: { bottom: 0.2 }, minCellHeight: 8, valign: 'middle', overflow: 'ellipsize', cellPadding: { left: 1.8, right: 1.8, top: 0.5, bottom: 0.5 } },
    didParseCell: d => { const k = cols[d.column.index][0]; if (d.section === 'head') { d.cell.styles.halign = AL[k] || 'left'; return; } const r = R[d.row.index]; if (!r) return;
      if (r._t === 'h') { d.cell.styles.fillColor = [241, 241, 244]; d.cell.styles.fontStyle = 'bold'; d.cell.styles.halign = 'left'; d.cell.styles.lineWidth = { top: 0.4, bottom: 0.2 }; d.cell.styles.lineColor = [44, 46, 51]; d.cell.styles.minCellHeight = 7; return; }
      if (k === 'Physical Count') { d.cell.styles.lineWidth = { left: 0.3, right: 0.3, bottom: 0.2 }; d.cell.styles.lineColor = [158, 158, 168]; d.cell.styles.fillColor = [255, 255, 255]; }
      if (r._t === 'm') { if (ALT[d.row.index] && k !== 'Physical Count') d.cell.styles.fillColor = [249, 249, 250]; if (k === 'Item Name') d.cell.styles.fontStyle = 'bold'; if (k === 'System Stock' || k === 'Expected') d.cell.styles.fontStyle = 'bold'; if (k === 'Physical Count' && r[k] === 'Total') { d.cell.styles.textColor = [150, 152, 160]; d.cell.styles.fontSize = fs - 2; d.cell.styles.halign = 'left'; } }
      else { d.cell.styles.minCellHeight = 7; d.cell.styles.fontSize = fs - 0.6; d.cell.styles.textColor = [58, 61, 68]; if (k !== 'Physical Count') { d.cell.styles.lineColor = [236, 236, 240]; } if (k === 'Item Name') { d.cell.styles.halign = 'right'; d.cell.styles.textColor = [154, 157, 164]; d.cell.styles.fontSize = fs - 1.6; } } },
    didDrawCell: d => { if (d.section !== 'body') return; const r = R[d.row.index]; if (r && r._t === 'h' && d.column.index === 0) { doc.setFillColor(...hexRGB(catInfo(r._c)[2])); doc.roundedRect(d.cell.x + 2, d.cell.y + d.cell.height / 2 - 1.6, 3.2, 3.2, 0.6, 0.6, 'F'); } },
    didDrawPage: () => { if (doc.internal.getCurrentPageInfo().pageNumber > 1) head(); } });
  let y = doc.lastAutoTable.finalY + 5;
  const note = (nB ? 'Batch rows come from your last count. Write each batch\'s qty, then the total. Use "new batch" for batches not seen before. ' : '') + (offC.length ? 'Left out: ' + offC.join(', ') + '.' : '');
  if (note) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.4); doc.setTextColor(...GR); doc.text(note, 12, y, { maxWidth: W - 24 }); y += 6; }
  const B = []; if (p.sign) { B.push(meBox('Counted by', '', meSig(p))); B.push(['Checked by', '', '', '']); } if (p.mgr) B.push(mgrBox());
  if (B.length) { const hh = 28, at = H - 14 - hh; if (y > at - 2) { doc.addPage(); head(); } signBoxes(doc, at, B, true); }
  cleanFoot(doc); pdfSave(doc, D.file + '.pdf');
}
function empResultDef() {
  const p = rptPref('empResult'), c = (S.counts || []).find(k => String(k.id) === String(ui.countExportId)), x = c ? EMP().sessions.find(k => String(k.id) === String(c.emp)) : null, off = (ui.sheet && ui.sheet.rowOff) || {}, all = [];
  if (c) c.items.forEach(i => { const d = diffOf(i, c), res = d === null ? 'Not counted' : d === 0 ? 'Match' : d > 0 ? 'Excess' : 'Short', v = (i.variants || [])[0] || {};
    all.push({ _k: (i.by || 0) + '|' + i.code, _p: i.by || 0, _res: res, _lab: i.name, _sub: i.code + ' · ' + res, 'Item code': i.code, Item: i.name, UOM: i.uom, 'System stock': Number(i.system) || 0, Expected: expOf(i, c), Counted: i.physical === '' || i.physical == null ? '–' : Number(i.physical), Difference: d === null ? '' : (d > 0 ? '+' : '') + num(d), Result: res, Remarks: (c.status === 'done' && i.remark != null ? i.remark : countRemark(i, true)) || '–', 'Batch No': (i.variants || []).map(b => b.bno).filter(Boolean).join(', ') || '–', 'Mfg. Date': v.mfd ? mdy(v.mfd) : '–', 'Expiry Date': v.exp ? mdy(v.exp) : '–' }); });
  const K = ['Item code', 'Item', 'UOM', 'System stock', 'Expected', 'Counted', 'Difference', 'Result', 'Remarks', 'Batch No', 'Mfg. Date', 'Expiry Date'];
  return { cols: K.map(k => [k, k]), all, rows: all.filter(r => resOk(p, r._res) && !off[r._k]), c, x, when: c ? (c.doneAt || new Date().toISOString()) : new Date().toISOString(), draft: !!(c && c.status !== 'done'), file: 'Employee-Count-Result-' + (c ? isoOf(new Date(c.doneAt || Date.now())) : '') };
}
function empSheetPdf(p, D) {
  const x = D.x; if (!x) return; const doc = pdfDoc(p.orient === 'l'); if (!doc) return;
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), GR = [107, 111, 118], fs = p.font === 's' ? 7.8 : p.font === 'b' ? 10 : 8.6;
  const cols = orderedCols(p, D).filter(c => colOn(p, c[0])), AL = { UOM: 'center', 'Physical Count': 'center', 'Mfg. Date': 'center', 'Expiry Date': 'center' }, CW = { 'Item Code': 24, UOM: 14, 'Physical Count': 27, 'Mfg. Date': 24, 'Expiry Date': 24 };
  const TOP = 44, HEAD = 8.5, BOT = H - 14, SIGN = 33, A = BOT - TOP - HEAD;
  let first = true;
  x.people.forEach((q, pi) => { const R = D.rows.filter(r => r._p === pi); if (!R.length) return; const PL = empRowsPlan(R.length, A, SIGN, 12); let k = 0;
    PL.rows.forEach((rc, pg) => { if (!first) doc.addPage(); first = false;
      cleanHead(doc, p.title || EMP().title, '', null, p.sub || EMP().store);
      doc.setFillColor(246, 246, 247); doc.setDrawColor(214, 214, 219); doc.setLineWidth(0.3); doc.roundedRect(12, 23, W - 24, 16, 2, 2, 'FD');
      const lab = (xx, t) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...GR); doc.text(t.toUpperCase(), xx, 28); };
      const cx = [16, 16 + (W - 24) * 0.27, 16 + (W - 24) * 0.44, 16 + (W - 24) * 0.665];
      lab(cx[0], 'Counted by'); lab(cx[1], 'Employee ID'); lab(cx[2], 'Printed date & time'); lab(cx[3], 'Submission date & time');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...INK); doc.text(q.name, cx[0], 34.5); doc.text(q.code || '', cx[1], 34.5);
      doc.setFontSize(9.5); doc.text(hrsDT(x.createdAt), cx[2], 34.5);
      doc.setFillColor(255, 255, 255); doc.setDrawColor(158, 158, 168); doc.setLineWidth(0.4); const bx = cx[3] - 1, bwid = (W - 12 - 3 - bx);
      doc.roundedRect(bx, 30.2, bwid * 0.56, 6.6, 1.2, 1.2, 'FD'); doc.roundedRect(bx + bwid * 0.56 + 2, 30.2, bwid * 0.44 - 2, 6.6, 1.2, 1.2, 'FD');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...GR); doc.text('Hrs', W - 12 - 4.4, 34.6, { align: 'right' });
      const body = R.slice(k, k + rc).map(r => cols.map(c => cellText(r[c[0]], '\n'))); k += rc;
      const cs = {}; cols.forEach((c, i) => { cs[i] = { halign: AL[c[0]] || 'left' }; if (CW[c[0]]) cs[i].cellWidth = CW[c[0]]; if (c[0] === 'Item Name') cs[i].fontStyle = 'bold'; });
      doc.autoTable({ startY: TOP, margin: { left: 12, right: 12, bottom: 4 }, head: [cols.map(c => c[1])], body, columnStyles: cs, pageBreak: 'avoid', rowPageBreak: 'avoid',
        headStyles: { fillColor: [44, 46, 51], textColor: 255, fontStyle: 'bold', fontSize: fs, minCellHeight: HEAD, valign: 'middle' },
        styles: { fontSize: fs, textColor: INK, lineColor: [204, 204, 211], lineWidth: 0.25, minCellHeight: PL.rh, valign: 'middle', overflow: 'ellipsize', cellPadding: { left: 2, right: 2, top: 0.5, bottom: 0.5 } },
        didParseCell: d => { if (d.section === 'head') d.cell.styles.halign = AL[cols[d.column.index][0]] || 'left'; } });
      if (pg === PL.rows.length - 1) { const B = [['Counted by (Sign here)', q.name, [q.code, q.desig].filter(Boolean).join(' · ')]]; if (p.sign) B.push(meBox('Received & Reported by', '', meSig(p))); if (p.mgr) B.push(mgrBox()); signBoxes(doc, BOT - 28, B, true); }
    }); });
  cleanFoot(doc); pdfSave(doc, D.file + '.pdf');
}
function imgSize(src) { return new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res(null); im.src = src; }); }
async function empResultPdf(p, D) {
  const c = D.c, x = D.x; if (!c) return; const doc = pdfDoc(p.orient === 'l'); if (!doc) return;
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), fs = p.font === 's' ? 7.8 : p.font === 'b' ? 10 : 8.6;
  const C = { Match: [26, 128, 69], Excess: [41, 84, 191], Short: [191, 38, 59], 'Not counted': [107, 111, 118] };
  const cols = orderedCols(p, D).filter(k => colOn(p, k[0])), AL = { UOM: 'center', 'System stock': 'right', Expected: 'right', Counted: 'right', Difference: 'right', Result: 'center', 'Mfg. Date': 'center', 'Expiry Date': 'center' };
  const TOP = 30, HEAD = 8, BOT = H - 12, SIGN = meSig(p) ? 38.5 : 30, A = BOT - TOP - HEAD, people = x ? x.people : [{ name: '', code: '', desig: '', photos: [] }];
  let first = true; loader(true, 'Making the PDF');
  try {
    people.forEach((q, pi) => { const R = D.rows.filter(r => r._p === pi); if (!R.length) return; const PL = empRowsPlan(R.length, A, SIGN, 11.5); let k = 0;
      PL.rows.forEach((rc, pg) => { if (!first) doc.addPage(); first = false;
        cleanHead(doc, (p.title || EMP().title) + (D.draft ? ' (Draft)' : ''), p.sub || EMP().store, D.when);
        const chunk = R.slice(k, k + rc); k += rc;
        const RW = { 'Item code': 18, Item: 34, UOM: 11, 'System stock': 19, Expected: 17, Counted: 16, Difference: 18, Result: 18 }, ri = cols.findIndex(k2 => k2[0] === 'Remarks'), CS = {};
        if (ri >= 0) { let used = 0; cols.forEach((k2, ci) => { if (ci !== ri) { const w = RW[k2[0]] || 20; CS[ci] = { cellWidth: w }; used += w; } }); CS[ri] = { cellWidth: Math.max(34, (doc.internal.pageSize.getWidth() - 24) - used) }; }
        const rfs = fs - 0.6, rlh = rfs * 0.3528 * 1.15, rmax = Math.max(1, Math.floor((PL.rh - 1) / rlh));
        const remLines = t => { if (ri < 0 || !t || t === '–' || typeof doc.splitTextToSize !== 'function') return t; doc.setFont('helvetica', 'normal'); doc.setFontSize(rfs); let L = doc.splitTextToSize(String(t), CS[ri].cellWidth - 3.8);
          if (L.length > rmax) { L = L.slice(0, rmax); let last = L[rmax - 1]; while (last.length > 1 && doc.getTextWidth(last + '…') > CS[ri].cellWidth - 3.8) last = last.slice(0, -1); L[rmax - 1] = last.replace(/\s+$/, '') + '…'; } return L; };
        doc.autoTable({ startY: TOP, margin: { left: 12, right: 12, bottom: 4 }, head: [cols.map(k2 => k2[1])], body: chunk.map(r => cols.map((k2, ci) => ci === ri ? remLines(cellText(r[k2[0]], ' ')) : cellText(r[k2[0]], '\n'))), pageBreak: 'avoid', rowPageBreak: 'avoid', columnStyles: CS,
          headStyles: { fillColor: [44, 46, 51], textColor: 255, fontStyle: 'bold', fontSize: fs - 0.4, minCellHeight: HEAD, valign: 'middle' },
          styles: { fontSize: fs, textColor: INK, lineColor: [214, 214, 219], lineWidth: { bottom: 0.2 }, minCellHeight: PL.rh, valign: 'middle', overflow: 'ellipsize', cellPadding: { left: 1.8, right: 1.8, top: 0.5, bottom: 0.5 } }, alternateRowStyles: { fillColor: [249, 249, 250] },
          didParseCell: d => { const kk = cols[d.column.index][0]; d.cell.styles.halign = AL[kk] || 'left'; if (d.section !== 'body') return; const res = chunk[d.row.index]._res;
            if (kk === 'Remarks') { d.cell.styles.overflow = 'linebreak'; d.cell.styles.fontSize = rfs; d.cell.styles.textColor = [70, 72, 80]; }
            if (kk === 'Counted' || kk === 'Expected') d.cell.styles.fontStyle = 'bold'; if (kk === 'Difference' || kk === 'Result') { d.cell.styles.fontStyle = 'bold'; d.cell.styles.textColor = C[res] || INK; } } });
        if (pg === PL.rows.length - 1) { const sub = q.subDate ? 'Submitted ' + mdy(q.subDate) + (q.subTime ? ' · ' + String(q.subTime).padStart(4, '0') + ' Hrs' : '') : '';
          const B = [['Counted by', q.name, [q.code, q.desig].filter(Boolean).join(' · '), sub]]; if (p.sign) B.push(meBox('Received & Reported by', D.draft ? '' : 'Locked ' + hrsDT(c.doneAt), meSig(p))); if (p.mgr) B.push(mgrBox());
          signBoxes(doc, BOT - 2 - signH(B, false), B, false); } }); });
    const photoFrom = doc.getNumberOfPages() + 1;
    if (p.photos !== false && x) for (const q of x.people) for (const ph of (q.photos || [])) { const src = paperSrc(ph.id); if (!src) continue; const sz = await imgSize(src); if (!sz) continue;
      doc.addPage('a4', 'portrait'); const PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight();
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...INK); doc.text('Original signed sheet', 12, 14); doc.setDrawColor(214, 214, 219); doc.setLineWidth(0.4); doc.line(12, 18, PW - 12, 18);
      const s = Math.min((PW - 24) / sz[0], (PH - 32) / sz[1]); doc.addImage(src, 'JPEG', (PW - sz[0] * s) / 2, 22, sz[0] * s, sz[1] * s); }
    const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i); const PW = doc.internal.pageSize.getWidth(), PH = doc.internal.pageSize.getHeight(); doc.setFont('helvetica', 'normal'); doc.setFontSize(i >= photoFrom ? 9.5 : 7.5); doc.setTextColor(107, 111, 118);
      if (i >= photoFrom) doc.text('Page ' + i + ' of ' + n, PW - 12, 14, { align: 'right' }); else doc.text('Page ' + i + ' of ' + n, PW - 12, PH - 6.5, { align: 'right' }); }
    pdfSave(doc, D.file + '.pdf');
  } finally { loader(false); }
}
/* ---------------- ERP Variance Finder ---------------- */
// RS report + HS report (Manager CUIMS, Not less than zero) compared with the Stock box on the Issue screen
function ERP() { S.erp = S.erp || { runs: [] }; return S.erp; }
function erpRun(id) { return ERP().runs.find(r => r.id === id); }
function erpLive() { const r = ERP().runs[0]; return r && !['done', 'stopped'].includes(r.status) ? r : null; }
const ERP_SCOPE = [['stock', 'In stock'], ['all', 'All articles'], ['pick', 'Pick']];
const ERP_F = [['err', 'ERP Variance'], ['hi', 'Excess'], ['lo', 'Short'], ['nf', 'Not on Issue screen'], ['nc', 'No item code'], ['ok', 'Match'], ['all', 'All']];
// articles are matched by exact item name (default) or by item code; one article can have a GR- code in Ration and a HOS- code in Hospitality
const erpKey = n => String(n || '').trim().toUpperCase().replace(/\s+/g, ' ');
function erpGroups(run) {
  const A = (run.rs || {}).items || {}, B = (run.hs || {}).items || {}, byName = run.match !== 'code', G = {}, order = [];
  const add = (c, x, side) => { const k = byName ? erpKey(x.n) || c : c; let g = G[k]; if (!g) { g = G[k] = { key: k, name: x.n || c, uom: x.u || '', rsCodes: [], hsCodes: [], rs: 0, hs: 0 }; order.push(k); }
    if (side === 'rs') { g.rsCodes.push(c); g.rs = r3(g.rs + (Number(x.q) || 0)); } else { g.hsCodes.push(c); g.hs = r3(g.hs + (Number(x.q) || 0)); } if (!g.uom && x.u) g.uom = x.u; };
  Object.keys(A).sort().forEach(c => add(c, A[c], 'rs')); Object.keys(B).sort().forEach(c => add(c, B[c], 'hs'));
  return order.map(k => { const g = G[k]; g.codes = [...new Set(g.rsCodes.concat(g.hsCodes))].filter(c => !c.startsWith('NC:')); g.read = (run.for === 'hs' ? g.hsCodes.concat(g.rsCodes) : g.rsCodes.concat(g.hsCodes)).find(c => !c.startsWith('NC:')) || null; return g; });
}
// by name (new checks): the Issue screen is searched by the exact item name, picked from the drop-down
const erpRk = run => run.by === 'name' ? erpKey : (c => c);
function erpCodes(run) { let L = erpGroups(run);
  L = erpScope(run, L);
  if (run.by === 'name') return [...new Set(L.map(g => String(g.name).trim()).filter(Boolean))].sort();
  return [...new Set(L.map(g => g.read).filter(Boolean))].sort(); }
const ERP_STORE = { rs: 'Ration Store', hs: 'Hospitality Store' };
function erpScope(run, L) { if (run.for === 'rs' || run.for === 'hs') { const k = run.for; L = L.filter(g => (k === 'rs' ? g.rsCodes : g.hsCodes).length); if (run.scope === 'stock') return L.filter(g => g[k] > 0); }
  if (run.scope === 'stock') return L.filter(g => g.rs + g.hs > 0); if (run.scope === 'pick') { const P = new Set(run.pick || []); return L.filter(g => g.codes.some(c => P.has(c))); } return L; }
function erpRows(run) { const I = run.iss || {}, K = erpRk(run), byN = run.by === 'name', want = new Set((run.codes || []).map(K));
  return erpScope(run, erpGroups(run)).filter(g => byN ? want.has(erpKey(g.name)) : g.read ? want.has(g.read) : true).map(g => { const x = byN ? I[erpKey(g.name)] : g.read ? I[g.read] : null, sum = r3(g.rs + g.hs);
    let k = byN || g.read ? 'wait' : 'nc', v = null; if (x) { if (x.nf) k = 'nf'; else { v = r3(x.s - sum); k = Math.abs(v) < 0.0005 ? 'ok' : v > 0 ? 'hi' : 'lo'; } }
    const issName = x && x.n ? String(x.n).trim() : '', nameDiff = !!issName && erpKey(issName) !== erpKey(g.name);
    if (byN && x && x.c && !g.codes.includes(x.c)) g.codes = g.codes.concat(x.c);
    return { code: g.read || '', codes: g.codes.length ? g.codes : ['No code'], multi: g.codes.length > 1, name: g.name, uom: (x && x.u) || g.uom, rs: g.rs, hs: g.hs, sum, iss: x && !x.nf ? x.s : null, v, k, inRs: g.rsCodes.length > 0, inHs: g.hsCodes.length > 0, issName, nameDiff }; }); }
function erpFOk(f, r) { return f === 'all' ? r.k !== 'wait' : f === 'err' ? ['hi', 'lo', 'nf'].includes(r.k) : r.k === f; }
function shErpStock() {
  const n = Object.keys(stockFull()).length, at = S.stockAt, age = at ? (Date.now() - new Date(at)) / 3600e3 : null;
  return '<div class="row"><h2>Is the system stock updated?</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="note">ERP Variance compares the Ration Store stock with the Issue screen.</div>' +
    '<div class="card" style="box-shadow:none;border:1.5px solid #F0EEF6;padding:2px 14px"><div class="kvr"><span>Stock in JV</span><b>' + (at ? esc(fmtShort(isoOf(new Date(at)))) + ', ' + esc(hm12(at)) + (age != null ? ' · ' + (age < 1 ? Math.max(1, Math.round(age * 60)) + ' min ago' : Math.round(age) + ' h ago') : '') : 'Not yet') + '</b></div><div class="kvr"><span>Articles</span><b>' + num(n) + '</b></div></div>' +
    '<button class="ech" data-a="erpUse"' + (n ? '' : ' disabled') + '>' + nic('done', 'cuims', 40, 13, 20) + '<span><b>Already updated · use it</b><em>Starts the Issue screen check straight away. Faster.</em></span></button>' +
    '<button class="ech" data-a="erpUpd">' + nic('pulse', 'stock', 40, 13, 20) + '<span><b>Update now</b><em>Manager CUIMS downloads a fresh Ration Store report, the same way as Live stock update. Then the check starts by itself.</em></span></button>';
}
function erpStart(useJv) {
  const f = ui.erpS || {}, c = autoStockCfg();
  if (f.scope === 'pick' && !(f.pick || []).length) { toast('Pick at least one article.'); return; }
  const run = { id: 'R' + Date.now(), at: new Date().toISOString(), fy: c.fy || curFY(), scope: f.scope || 'stock', pick: (f.pick || []).slice(), match: f.match || 'name', for: f.for || 'rs', by: 'name', status: 'rs', rs: null, hs: null, codes: [], iss: {} };
  ERP().runs.unshift(run); ERP().runs = ERP().runs.slice(0, 12); save();
  if (useJv) { run.src = 'jv'; const A = stockFull(), st = {}; Object.keys(A).forEach(k => { st[k] = { qty: A[k].qty, name: A[k].name, uom: A[k].uom }; }); ui.view = 'erp'; ui.erp = { run: run.id, f: 'err' }; erpGotFile2(run, { stock: st }); if (S.stockAt) run.rs.at = S.stockAt; save(); render(); return; }
  erpMgr(run);
}
function erpHasHs(run) { return !!(run && run.hs && !run.hs.none && run.hs.n); }
function erpMgr(run) { const store = 'Ration Store'; run.status = 'rs'; run.waitAt = Date.now(); save(); ui.view = 'erp'; ui.erp = { run: run.id, f: 'err' }; render();
  if (N && N.openMgrAuto) N.openMgrAuto(JSON.stringify({ run: Date.now(), store, fy: run.fy, nlz: false, erp: 'rs' })); else toast('Update the app (Settings > App and updates) to use Manager CUIMS.'); }
function erpGotFile(run, wb) {
  const res = parseStock(wb); if (res.error) { run.err = res.error; save(); ui.view = 'erp'; render(); toast(run.err); return; }
  if (res.noCode) { busy(true, 'Matching articles by exact name'); allLoad().then(() => erpGotFile2(run, res)).finally(() => busy(false)); return; }
  erpGotFile2(run, res);
}
function erpNameIndex() { const A = stockFull(), m = {}; Object.keys(A).sort().forEach(c => { const k = erpKey(A[c].name); if (k && !m[k]) m[k] = c; }); return m; }
function erpGotFile2(run, res) {
  run.err = '';
  const items = {}; let miss = 0;
  if (res.noCode) { const idx = erpNameIndex(); run.match = 'name';
    Object.values(res.stock || {}).forEach(x => { const k0 = erpKey(x.name); if (!k0) return; const code = idx[k0], k = code || ('NC:' + k0), q = r3(Number(x.qty) || 0);
      if (items[k]) items[k].q = r3(items[k].q + q); else { items[k] = { q, n: String(x.name).trim(), u: x.uom }; if (!code) miss++; } }); }
  else Object.entries(res.stock || {}).forEach(([c, x]) => { items[c] = { q: r3(Number(x.qty) || 0), n: x.name, u: x.uom }; });
  const part = { at: new Date().toISOString(), items, n: Object.keys(items).length, noCode: !!res.noCode, miss };
  run.rs = part; run.hs = { at: part.at, items: {}, n: 0, none: true }; run.status = 'iss'; run.codes = erpCodes(run); run.issAt = new Date().toISOString(); save(); ui.view = 'erp'; render(); erpIssue(run);
}
function erpIssue(run) { const K = erpRk(run), left = run.codes.filter(c => !(run.iss || {})[K(c)]);
  if (!left.length) { run.status = 'done'; run.doneAt = new Date().toISOString(); save(); render(); return; }
  if (!N || !N.startJob) { toast('Update the app to check on the Issue screen.'); return; }
  N.startJob(jobJson({ id: 'E' + Date.now(), kind: 'erp', phase: 'erp', slip: 'ERP', store: 'ERP Variance', title: 'ERP Variance · Issue screen stock', run: run.id, codes: left, byName: run.by === 'name', hint: run.by === 'name' ? erpHints(run) : {}, ncode: run.by === 'name' ? erpNcode(run) : {}, total: run.codes.length, before: run.codes.length - left.length, idx: 0, res: {}, log: [], tries: {}, queue: false, autoSubmit: false, items: [] })); }
function hm12(iso) { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); }
function erpNcode(run) { const h = {}; erpGroups(run).forEach(g => { const c = (g.rsCodes || [])[0] || (g.codes || []).find(x => x !== 'No code'); if (c && !/^NC:/.test(c)) h[String(g.name).trim()] = c; }); return h; }
function erpHints(run) { const h = {}; erpGroups(run).forEach(g => { if (g.read) h[String(g.name).trim()] = g.read; }); return h; }
function erpMins(n) { const m = Math.max(1, Math.round(n * 2.1 / 60)); return m < 60 ? 'About ' + m + ' min' : 'About ' + Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }
function erpPool() { const A = stockFull(); return A; }
function erpScopeCount(f) { const A = erpPool(); if (f.scope === 'pick') return (f.pick || []).length; return Object.keys(A).filter(c => f.scope === 'all' || (Number(A[c].qty) || 0) > 0).length; }
function erpStep(i, t, sub, st) { return '<div class="es ' + (st || '') + '"><i>' + (st === 'ok' ? '' + ICK + '' : i) + '</i><span><b>' + t + '</b><em>' + sub + '</em></span></div>'; }
function erpStp(st, n, t, s) { return '<div class="estp"><span class="en ' + st + '">' + (st === 'ok' ? '' + ICK + '' : n) + '</span><span class="et"><b>' + t + '</b><em>' + s + '</em></span></div>'; }
function erpBk(title, sub, back, right) { return '<header class="top"><div style="display:flex;gap:10px;align-items:center;width:100%"><button class="cbk" data-a="' + back + '" aria-label="Back">' + SV(NI.back, 20, 2.4) + '</button><div style="flex:1;min-width:0"><h1 style="font-size:23px">' + title + '</h1><div class="sub">' + sub + '</div></div>' + (right || '') + '</div></header>'; }
function erpCnt(R) { const c = k => R.filter(r => erpFOk(k, r)).length; return { hi: c('hi'), lo: c('lo'), nf: c('nf'), ok: c('ok'), all: c('all'), err: c('err') }; }
function erpSpeed(run) { const d = Object.keys(run.iss || {}).length, t0 = new Date(run.issAt || run.at).getTime(), sec = Math.max(1, (Date.now() - t0) / 1000); return { d, rate: d / sec, sec }; }
function erpDur(s) { s = Math.max(0, Math.round(s)); return s < 60 ? s + ' s' : s < 3600 ? Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s' : Math.floor(s / 3600) + ' h ' + Math.floor(s % 3600 / 60) + ' min'; }
function vErp() {
  const E = ERP(), Z = ui.erp = ui.erp || { f: 'err' }, run = Z.run ? erpRun(Z.run) : null;
  if (run && (run.status === 'done' || Z.peek || run.status === 'stopped' && Object.keys(run.iss || {}).length)) return vErpRes(run);
  if (run && !['done', 'stopped'].includes(run.status)) return vErpRun(run);
  const f = ui.erpS = ui.erpS || { scope: 'all', pick: [], match: 'name', for: 'rs' }; if (!f.match) f.match = 'name'; f.for = 'rs';
  const last = E.runs.find(r => r.status === 'done'), LR = last ? erpRows(last) : [], LC = erpCnt(LR), lastCodes = [...new Set(LR.filter(r => erpFOk('err', r)).flatMap(r => r.codes.filter(c => c !== 'No code')))];
  const nAll = erpScopeCount({ scope: 'all' }), nStock = erpScopeCount({ scope: 'stock' }), n = f.scope === 'pick' ? (f.pick || []).length : f.scope === 'stock' ? nStock : nAll;
  const fast = S.erpFast && S.erpFast.ok, fm = s => s < 90 ? 'About 1 min' : s < 3600 ? 'About ' + Math.round(s / 60) + ' min' : 'About ' + Math.floor(s / 3600) + ' h ' + Math.round(s % 3600 / 60) + ' min';
  const est = !n ? '–' : fast ? fm(n / Math.max(40, S.erpFast.rate || 120) + 20) : fm(n / 150 + 30) + ' direct · up to ' + fm(n / 3.5 + 60).replace('About ', '') + ' with parallel screens';
  let h = erpBk('ERP Variance', 'Ration Store · stock report vs Issue screen', 'back') + '<main>';
  if (last) h += '<button class="ehero" data-a="erpOpen" data-v="' + last.id + '"><span class="k">Last check · ' + esc(fmtShort(isoOf(new Date(last.doneAt || last.at)))) + ', ' + esc(hm12(last.doneAt || last.at)) + '</span><b class="hh">' + (LC.err ? num(LC.err) + ' article' + (LC.err === 1 ? '' : 's') + ' differ' : 'No ERP Variance') + '</b><span class="hs">Out of ' + num(LC.all) + ' Ration Store articles' + (last.doneAt && last.issAt ? ' · took ' + erpDur((new Date(last.doneAt) - new Date(last.issAt)) / 1000) : '') + '</span>' +
    '<span class="h3"><span><b>' + num(LC.hi) + '</b>Excess on Issue screen</span><span><b>' + num(LC.lo) + '</b>Short on Issue screen</span><span><b>' + num(LC.nf) + '</b>Not on Issue screen</span></span></button>';
  h += '<div class="card pad"><h3>What JV does</h3>' + erpStp('w', 1, 'Log in as Ration Store manager', esc((() => { try { return (JSON.parse(N && N.credInfo ? N.credInfo() : '{}').mgr || {}).user || 'Manager CUIMS'; } catch (e) { return 'Manager CUIMS'; } })()) + ' · opens Ration Store directly') + erpStp('w', 2, 'System stock', 'Use the stock already in JV, or update it now · all articles, no tick') + erpStp('w', 3, 'Read the Issue screen stock', 'Direct mode if CUIMS allows it, else several Issue screens at once') + erpStp('w', '=', 'Compare', 'Same → OK · different → ERP Variance') + '</div>';
  const opt = (k, t, s, on, a, v) => '<button class="eopt' + (on ? ' on' : '') + '" data-a="' + a + '" data-v="' + v + '"><span><b>' + t + '</b><em>' + s + '</em></span><i></i></button>';
  h += '<div class="card pad"><h3>Which articles</h3>' + opt('all', 'All articles', 'Every Ration Store article · about ' + num(nAll), f.scope === 'all', 'erpScope', 'all') + opt('stock', 'Only articles in stock', 'Skips zero-stock articles · about ' + num(nStock), f.scope === 'stock', 'erpScope', 'stock') +
    (lastCodes.length ? opt('last', "Only last check's variance", 'Recheck the ' + num(lastCodes.length) + ' from ' + esc(fmtShort(isoOf(new Date(last.at)))), f.scope === 'pick' && f.last, 'erpLastVar', '') : '') +
    opt('pick', 'Pick articles', f.scope === 'pick' && !f.last && f.pick.length ? num(f.pick.length) + ' picked · tap to change' : 'Choose a few articles', f.scope === 'pick' && !f.last, 'erpPick2', '') + '</div>';
  h += '<div class="card pad"><div class="kvr"><span>Speed</span><b>' + (fast ? 'Fast · ' + (S.erpFast.lanes || 16) + ' lanes in parallel' : 'Fast, in parallel · learns on the first run') + '</b></div><div class="kvr"><span>Expected time</span><b>' + est + '</b></div><div class="kvr"><span>Financial year</span><b>' + esc(autoStockCfg().fy || curFY()) + '</b></div>' +
    '<div class="kvr"><span>Match by</span><span class="seg sm2">' + [['name', 'Item name'], ['code', 'Item code']].map(([k, l]) => '<button data-a="erpMatch" data-v="' + k + '" class="' + (f.match === k ? 'on' : '') + '">' + l + '</button>').join('') + '</span></div><div class="kvr"><span>Changes on CUIMS</span><b style="color:#0E7A4B">None · read only</b></div></div>';
  h += '<button class="ego" data-a="erpGo"' + (f.scope === 'pick' && !f.pick.length ? ' disabled' : '') + '>' + SV(NI.pulse, 22, 2.4) + 'Start check' + (f.scope === 'pick' ? ' · ' + num(f.pick.length) : '') + '</button>';
  if (E.runs.length) h += '<div class="shead"><div><h2>Earlier checks</h2></div></div><div class="card rql">' + E.runs.map(r => { const R = erpRows(r), c = erpCnt(R);
    return '<button class="row2" data-a="erpOpen" data-v="' + r.id + '">' + nic('warn', 'stock', 38, 12, 19) + '<span><b>' + esc(fmtShort(isoOf(new Date(r.at)))) + ' · ' + esc(hm12(r.at)) + '</b><span>' + (r.status === 'done' ? num(c.all) + ' articles' + (r.doneAt && r.issAt ? ' · ' + erpDur((new Date(r.doneAt) - new Date(r.issAt)) / 1000) : '') : r.status === 'stopped' ? 'Stopped · ' + num(c.all) + ' of ' + num((r.codes || []).length) : 'Running') + '</span></span>' +
      (r.status === 'done' || c.all ? '<span class="vv2 ' + (c.err ? 'sh' : 'okk') + '">' + (c.err ? num(c.err) : '' + ICK + '') + '</span>' : '') + '</button>'; }).join('') + '</div>';
  return h + '</main>';
}
function vErpRun(run) {
  const st = run.status, tot = (run.codes || []).length, R = erpRows(run), C = erpCnt(R), sp = erpSpeed(run), pc = tot ? Math.min(100, Math.round(sp.d / tot * 100)) : 0, F = run.fast || {};
  const left = st === 'iss' && sp.rate > 0 ? (tot - sp.d) / sp.rate : null, lanes = F.lanes || 0;
  let h = erpBk(st === 'iss' ? 'Checking…' : 'Getting ready…', 'Ration Store · started ' + esc(hm12(run.at)), 'back', '<button class="btn sm" data-a="erpStop">Stop</button>') + '<main>';
  h += '<div class="card pad" style="text-align:center"><div class="ering" style="background:conic-gradient(#5B3FD0 0 ' + pc + '%,#ECE6FF ' + pc + '% 100%)"><i><b>' + num(sp.d) + '</b><small>of ' + num(tot || (run.rs ? run.rs.n : 0)) + ' articles</small><small class="pc">' + pc + '%</small></i></div>' +
    '<div class="espd"><span><b>' + (st === 'iss' && sp.d ? (sp.rate >= 10 ? Math.round(sp.rate) : sp.rate.toFixed(1)) + '/s' : '–') + '</b>speed</span><span><b>' + (left != null ? erpDur(left) : '–') + '</b>left</span><span><b>' + erpDur((Date.now() - new Date(run.at)) / 1000) + '</b>running</span></div>';
  if (F.mode === 'frames' && (F.wins || []).length) h += '<div class="elh"><b>' + F.wins.length + ' Issue screens at once</b><span>' + (F.best && F.best !== F.wins.length ? 'best so far ' + F.best : 'finding the best number') + '</span></div><div class="ewins">' + F.wins.map(w => '<div class="ewin"><span class="wt"><i class="' + (w.st === 'read' ? 'on' : '') + '"></i>Screen ' + w.i + '</span><span class="wn">' + esc(w.n || (w.st === 'setup' || w.st === 'load' ? 'opening…' : '–')) + '</span><span class="wv">' + esc(w.v || '') + '</span></div>').join('') + '</div>';
  else if (lanes) h += '<div class="elh"><b>' + lanes + ' lanes working</b><span>' + esc(F.note || 'CUIMS answering well') + '</span></div><div class="elanes">' + Array.from({ length: lanes }, (_, i) => '<i style="--t:' + ((i * 37) % 70) + '%"></i>').join('') + '</div>';
  else if (st === 'iss') h += '<div class="elh"><span>' + esc(F.phase === 'learn' ? 'Learning the Issue screen on the first article…' : F.phase === 'test' ? 'Testing fast mode on 3 articles…' : F.phase === 'slow' ? 'One by one · fast mode is not possible on this screen' : 'Starting the Issue screen…') + '</span></div>';
  h += '</div><div class="card pad">' + erpStp(run.rs ? 'ok' : st === 'rs' ? 'now' : 'w', 1, run.src === 'jv' ? 'System stock' : run.rs ? 'Stock report' : 'Updating system stock', run.rs ? (run.src === 'jv' ? 'Already updated · ' : '') + num(run.rs.n) + ' articles · ' + esc(hm12(run.rs.at)) : 'Manager CUIMS · Item Stock Statement · all articles') +
    erpStp(F.ok || F.phase === 'slow' || F.mode === 'frames' ? 'ok' : st === 'iss' ? 'now' : 'w', 2, F.ok ? (F.mode === 'page' ? 'Stock found inside the page' : 'Issue screen learned') : F.mode === 'frames' ? 'Parallel Issue screens' : F.phase === 'slow' ? 'Issue screen · one by one' : 'Learning the Issue screen', F.ok ? 'Tested on 3 articles, all correct' : F.mode === 'frames' ? 'Issue · Department · Offline in each' : F.phase === 'slow' ? esc(F.why || 'Direct mode not possible here') : 'Issue · Department · Offline') +
    erpStp(st === 'iss' && (F.ok || F.phase === 'slow' || F.mode === 'frames') ? 'now' : 'w', 3, F.ok ? (F.mode === 'page' ? 'Read all from the page' : 'Direct check') : F.mode === 'frames' ? 'Parallel check' : 'Check all articles', num(sp.d) + ' done' + (tot ? ' · ' + num(Math.max(0, tot - sp.d)) + ' left' : '')) + '</div>';
  if (run.err) h += '<div class="card pad note" style="color:#8E1F3F">' + esc(run.err) + '</div>';
  if (F.why && !F.ok) h += '<div class="ewhy"><b>Why not the 3-minute mode?</b> ' + esc(F.why) + '. JV ' + (F.mode === 'frames' ? 'uses several Issue screens at once instead.' : 'checks one by one.') + (run.fastDiag ? ' <button class="lnk" data-a="erpDiag">Share details for JV</button>' : '') + '</div>';
  if (sp.d) { const L = R.filter(r => erpFOk('err', r)).slice(-4).reverse();
    h += '<div class="shead"><div><h2>Found so far · ' + num(C.err) + '</h2></div><button class="lnk" data-a="erpPeek">See all</button></div><div class="evc"><span class="e-ex"><b>' + num(C.hi) + '</b>Excess</span><span class="e-sh"><b>' + num(C.lo) + '</b>Short</span><span class="e-nf"><b>' + num(C.nf) + '</b>Not on Issue</span></div>' +
      (L.length ? '<div class="card rql" style="margin-top:10px">' + L.map(r => '<div class="elf"><b>' + esc(r.name) + '</b><em>' + num(r.sum) + ' → ' + (r.k === 'nf' ? 'not found' : num(r.iss)) + '</em><span class="vv2 ' + (r.k === 'hi' ? 'ex' : r.k === 'lo' ? 'sh' : 'nf') + '">' + (r.k === 'nf' ? '?' : (r.v > 0 ? '+' : '−') + num(Math.abs(r.v))) + '</span></div>').join('') + '</div>' : ''); }
  h += '<div class="grid2" style="margin-top:12px">' + (st === 'iss' ? '<button class="btn" data-a="erpResume">Open Issue CUIMS</button>' : '<button class="btn" data-a="erpRetry">Open Manager CUIMS</button>') + '<button class="btn danger-t" data-a="erpStop">Stop</button></div>';
  h += '<div class="note" style="text-align:center">You can leave this screen or lock the phone. JV keeps going and rings the bell when done.</div>';
  return h + '</main>';
}
function vErpRes(run) {
  const Z = ui.erp, R = erpRows(run), C = erpCnt(R), f = Z.f || 'err', q = String(Z.q || '').trim().toUpperCase(), mk = run.marked || {};
  let L = R.filter(r => erpFOk(f, r)); if (q) L = L.filter(r => (r.name + ' ' + r.codes.join(' ')).toUpperCase().includes(q));
  L.sort((a, b) => (a.k === 'nf') - (b.k === 'nf') || Math.abs(b.v || 0) - Math.abs(a.v || 0) || String(a.name).localeCompare(String(b.name)));
  const tot = Math.max(1, C.all), okP = C.ok / tot * 100, hiP = C.hi / tot * 100, loP = C.lo / tot * 100;
  let h = erpBk('ERP Variance · ' + esc(fmtShort(isoOf(new Date(run.at)))), num(C.all) + ' checked' + (run.doneAt && run.issAt ? ' in ' + erpDur((new Date(run.doneAt) - new Date(run.issAt)) / 1000) : '') + (run.status === 'stopped' ? ' · stopped early' : !run.doneAt && Z.peek ? ' · still running' : ''), Z.peek ? 'erpUnpeek' : 'erpHome') + '<main>';
  if (run.fastDiag || (run.fast && run.fast.why)) h += '<div class="ewhy">' + (run.fast && run.fast.ok ? (run.fast.mode === 'page' ? '<b>Stock was read from the Issue screen page at once.</b>' : '<b>Direct mode was used.</b>') : '<b>Direct mode was not possible:</b> ' + esc((run.fast && run.fast.why) || 'unknown') + '.') + (run.fastDiag ? ' <button class="lnk" data-a="erpDiag">Share details for JV</button>' : '') + '</div>';
  if (run.status === 'stopped') h += '<div class="card pad note">Stopped early · ' + num(C.all) + ' of ' + num(R.length) + ' articles checked. <button class="lnk" data-a="erpResume">Continue</button></div>';
  h += '<div class="card pad"><div class="esum"><div class="edon" style="background:conic-gradient(#0E7A4B 0 ' + okP + '%,#F2B43C ' + okP + '% ' + (okP + hiP) + '%,#E0458C ' + (okP + hiP) + '% ' + (okP + hiP + loP) + '%,#8B8FA8 ' + (okP + hiP + loP) + '% 100%)"><i><b>' + num(C.err) + '</b><small>differ</small></i></div>' +
    '<div class="elg"><span><i style="background:#0E7A4B"></i>Match<b>' + num(C.ok) + '</b></span><span><i style="background:#F2B43C"></i>Excess<b>' + num(C.hi) + '</b></span><span><i style="background:#E0458C"></i>Short<b>' + num(C.lo) + '</b></span><span><i style="background:#8B8FA8"></i>Not on Issue<b>' + num(C.nf) + '</b></span></div></div>' +
    '<div class="ebtns"><button class="btn sm main" data-a="erpPdf">PDF</button><button class="btn sm" data-a="erpXl">Excel</button>' + (C.err && run.status === 'done' ? '<button class="btn sm" data-a="erpRecheck">Recheck ' + num(C.err) + '</button>' : '') + '</div></div>';
  h += '<label class="esr">' + SV(NI.search, 20) + '<input type="search" data-in="erpQ" placeholder="Search article or code…" value="' + esc(Z.q || '') + '"></label>';
  h += '<div class="fch">' + [['err', 'Variance', C.err], ['hi', 'Excess', C.hi], ['lo', 'Short', C.lo], ['nf', 'Not on Issue', C.nf], ['ok', 'Match', C.ok], ['all', 'All', C.all]].map(([k, l, n]) => '<button data-a="erpF" data-v="' + k + '" class="' + (f === k ? 'on' : '') + '">' + l + '<i>' + num(n) + '</i></button>').join('') + '</div>';
  h += '<div class="esort">' + (f === 'ok' || f === 'all' ? 'A to Z after the differences' : 'Biggest difference first') + '</div>';
  const show = Z.more ? L : L.slice(0, 80);
  h += L.length ? '<div class="card rql">' + show.map(r => { const mx = Math.max(r.sum || 0, r.iss || 0, 1), key = erpKey(r.name);
    return '<button class="ear" data-a="erpArt" data-v="' + esc(key) + '"><span class="eat"><b>' + esc(r.name) + '</b>' + (mk[key] ? '<span class="vv2 okk">' + ICK + ' Checked</span>' : '') + '<span class="vv2 ' + (r.k === 'hi' ? 'ex' : r.k === 'lo' ? 'sh' : r.k === 'nf' ? 'nf' : 'okk') + '">' + (r.k === 'ok' ? '' + ICK + '' : r.k === 'nf' ? 'Not found' : r.k === 'nc' ? '?' : (r.v > 0 ? '+' : '−') + num(Math.abs(r.v))) + '</span></span><em>' + esc(r.codes.join(' + ')) + (r.uom ? ' · ' + esc(r.uom) : '') + (r.nameDiff ? ' · Issue screen: ' + esc(r.issName) : '') + '</em>' +
      '<span class="ecmp"><span>Report</span><span class="br"><i style="width:' + Math.round((r.sum || 0) / mx * 100) + '%;background:#8FB0FF"></i></span><b>' + num(r.sum) + '</b><span>Issue</span><span class="br"><i style="width:' + Math.round((r.iss || 0) / mx * 100) + '%;background:' + (r.k === 'hi' ? '#F2B43C' : r.k === 'lo' ? '#E0458C' : '#7CC9A0') + '"></i></span><b>' + (r.k === 'nf' ? '—' : num(r.iss)) + '</b></span></button>'; }).join('') +
    (L.length > show.length ? '<div class="pad" style="text-align:center"><button class="lnk" data-a="erpMore">Show all ' + num(L.length) + '</button></div>' : '') + '</div>' : '<div class="card pad note">Nothing here.</div>';
  h += '<button class="btn full ghost" data-a="erpNew" style="margin-top:12px">New ERP Variance check</button>';
  return h + '</main>';
}
function shErpArt() {
  const run = erpRun(ui.erp.run), key = ui.sheet.key; if (!run) return '';
  const r = erpRows(run).find(x => erpKey(x.name) === key); if (!r) return '<div class="note">Article not found.</div>';
  const codes = r.codes.filter(c => c !== 'No code'), t = today();
  const issT = S.entries.filter(e => entryDate(e) === t).flatMap(e => e.items.filter(i => codes.includes(i.code)).map(i => ({ q: Number(i.qty) || 0, slip: e.slip }))), issQ = issT.reduce((n, x) => n + x.q, 0);
  const pend = S.lines.filter(l => l.status === 'waiting' && codes.includes(l.code)), pendQ = pend.reduce((n, l) => n + (Number(l.qty) || 0), 0), mk = (run.marked || {})[key];
  let h = '<div class="eah">' + nic('warn', 'stock', 46, 15, 22) + '<div style="flex:1;min-width:0"><b>' + esc(r.name) + '</b><span>' + esc(r.codes.join(' + ')) + (r.uom ? ' · ' + esc(r.uom) : '') + ' · Ration Store</span></div><span class="vv2 ' + (r.k === 'hi' ? 'ex' : r.k === 'lo' ? 'sh' : r.k === 'nf' ? 'nf' : 'okk') + '" style="font-size:16px">' + (r.k === 'ok' ? '' + ICK + '' : r.k === 'nf' ? 'Not found' : (r.v > 0 ? '+' : '−') + num(Math.abs(r.v))) + '</span></div>';
  h += '<div class="grid2" style="margin-top:12px"><div class="eab" style="background:#E3ECFF"><span style="color:#2856D8">Stock report</span><b>' + num(r.sum) + '</b></div><div class="eab" style="background:#FFF0D4"><span style="color:#9A5B00">Issue screen</span><b>' + (r.k === 'nf' ? '—' : num(r.iss)) + '</b></div></div>';
  h += '<div class="card" style="box-shadow:none;border:1.5px solid #F0EEF6;margin-top:12px;padding:0 14px"><div class="kvr"><span>Issued today on CUIMS</span><b>' + (issT.length ? issT.length + ' slip' + (issT.length === 1 ? '' : 's') + ' · ' + num(issQ) + ' ' + esc(r.uom || '') : 'None') + '</b></div><div class="kvr"><span>Pending in JV</span><b>' + (pend.length ? num(pendQ) + ' ' + esc(r.uom || '') + ' · ' + esc([...new Set(pend.map(l => l.req))].slice(0, 3).join(', ')) : 'None') + '</b></div>' +
    (r.nameDiff ? '<div class="kvr"><span>Name on Issue screen</span><b>' + esc(r.issName) + '</b></div>' : '') + '</div>';
  if (r.k === 'hi' && pendQ && Math.abs(pendQ - r.v) < 0.001) h += '<div class="note" style="margin-top:8px">The ' + num(pendQ) + ' ' + esc(r.uom || '') + ' pending in JV matches this difference. If it is already issued on CUIMS, it will go away on the next check.</div>';
  h += '<div class="grid2" style="margin-top:14px">' + (codes.length ? '<button class="btn main" data-a="erpRecheckOne" data-v="' + esc(key) + '">Recheck now</button>' : '<span></span>') + '<button class="btn" data-a="erpMark" data-v="' + esc(key) + '">' + (mk ? 'Remove tick' : 'Mark as checked') + '</button></div>';
  return h;
}
function erpPdf2(p, D) {
  const doc = pdfDoc(p.orient === 'l'); if (!doc) return;
  const H = doc.internal.pageSize.getHeight(), fs = p.font === 's' ? 7.5 : p.font === 'b' ? 10 : 8.4, run = erpRun((ui.erp || {}).run) || ERP().runs[0], R = erpRows(run);
  const RED = [191, 38, 59], BLU = [41, 84, 191], GRN = [26, 128, 69], AMB = [179, 107, 0];
  cleanHead(doc, p.title || 'ERP Variance Report', [ERP_STORE[run.for] ? ERP_STORE[run.for] + ' articles' : p.sub, 'FY ' + run.fy, erpHasHs(run) ? 'Ration + Hospitality stock vs Issue Screen' : 'Stock report vs Issue Screen'].filter(Boolean).join(' · '), run.doneAt || run.at);
  const y = cleanTiles(doc, 29, [['Checked', R.filter(r => r.k !== 'wait').length], ['Match', R.filter(r => r.k === 'ok').length], ['Excess', R.filter(r => r.k === 'hi').length], ['Short', R.filter(r => r.k === 'lo').length], ['Not on Issue', R.filter(r => r.k === 'nf').length]], { Excess: RED, Short: BLU, 'Not on Issue': AMB });
  const cols = orderedCols(p, D).filter(c => colOn(p, c[0])), AL = { '#': 'center', UOM: 'center', 'Ration Store Stock': 'right', 'Hospitality Store Stock': 'right', 'Issue Screen Stock': 'right', Variance: 'right', Result: 'center' }, CW = { '#': 8, 'Item code': 19, UOM: 12, 'Ration Store Stock': 21, 'Hospitality Store Stock': 23, 'Issue Screen Stock': 21, Variance: 18, Result: 23 };
  doc.autoTable({ startY: y, margin: { left: 12, right: 12, bottom: 16 }, head: [cols.map(c => c[1])], body: D.rows.map(r => cols.map(c => cellText(r[c[0]], '\n'))),
    headStyles: { fillColor: [44, 46, 51], textColor: 255, fontStyle: 'bold', fontSize: fs, valign: 'middle', overflow: 'linebreak', cellPadding: { top: 2.4, bottom: 2.4, left: 1.8, right: 1.8 } },
    columnStyles: Object.fromEntries(cols.map((c, i) => [i, CW[c[0]] ? { cellWidth: CW[c[0]] } : { cellWidth: 'auto' }])),
    styles: { fontSize: fs, textColor: INK, overflow: 'linebreak', lineColor: [214, 214, 219], lineWidth: { bottom: 0.2 }, cellPadding: { top: 2.2, bottom: 2.2, left: 1.8, right: 1.8 }, valign: 'middle' }, alternateRowStyles: { fillColor: [249, 249, 250] },
    didParseCell: d => { const k = cols[d.column.index][0]; d.cell.styles.halign = AL[k] || 'left'; if (d.section !== 'body') return; const rs = String(D.rows[d.row.index].Result || ''), c = /Excess/.test(rs) ? RED : /Short/.test(rs) ? BLU : /Not/.test(rs) ? AMB : GRN;
      if (k === 'Item') d.cell.styles.fontStyle = 'bold'; if (k === 'Variance' || k === 'Result') { d.cell.styles.fontStyle = 'bold'; d.cell.styles.textColor = c; } } });
  const B = []; if (p.sign) B.push(meBox('Prepared & checked by', '', meSig(p))); if (p.mgr) B.push(mgrBox());
  if (B.length) { let sy = doc.lastAutoTable.finalY + 10; if (sy + 30 > H - 14) { doc.addPage(); sy = 20; } signBoxes(doc, sy, B, true); }
  cleanFoot(doc); pdfSave(doc, 'ERP-Variance-Ration-Store-' + isoOf(new Date(run.at)) + '.pdf');
}
/* ---------------- Zero-stock watch (order-only articles) ---------------- */
function zwList() { S.zeroWatch = S.zeroWatch || []; return S.zeroWatch; }
function zwRuleList() { S.zwRules = S.zwRules || []; return S.zwRules; }
function zwHit(r, c, A) { const v = String(r.v || '').trim().toUpperCase(); if (!v) return false; const k = String(c).toUpperCase(), nm = String(((A || {})[c] || {}).name || '').toUpperCase(); return r.t === 'code' ? k === v : r.t === 'pre' ? k.startsWith(v) : nm.includes(v); }
function zwRuleAll(r, A) { A = A || stockFull(); return Object.keys(A).filter(c => (Number(A[c].qty) || 0) >= 0 && zwHit(r, c, A)); }
function zwRuleNeg(r, A) { A = A || stockFull(); return Object.keys(A).filter(c => (Number(A[c].qty) || 0) < 0 && zwHit(r, c, A)); }
let ZWC = null, ZWK = '';
function zwRuleCodes() { const A = stockFull(), key = DATAVER + '|' + (allOn() ? 'A' + S.stockAllN : 'W') + '|' + JSON.stringify(zwRuleList());
  if (ZWC && ZWK === key) return ZWC; const out = new Set(); zwRuleList().forEach(r => { const ex = new Set(r.ex || []); zwRuleAll(r, A).forEach(c => { if (!ex.has(c)) out.add(c); }); }); ZWC = out; ZWK = key; return out; }
function zwRuleOf(c) { const i = zwRuleList().findIndex(r => zwHit(r, c, stockFull()) && !(r.ex || []).includes(c)); return i < 0 ? null : zwRuleList()[i]; }
function zwW(c) { const m = zwList().find(w => w.code === c); if (m) return m; S.zwMeta = S.zwMeta || {}; return S.zwMeta[c] = S.zwMeta[c] || { code: c }; }
function zwVegCodes() { const ex = new Set(S.zwVegEx || []), out = new Set(); S.lines.forEach(l => { if (l.status === 'waiting' && !S.hold[l.id] && !ex.has(l.code) && itemCat(l.code) === 'veg') out.add(l.code); }); return out; }
function zwAll() { const M = zwList(), set = new Set(M.map(w => w.code)), out = M.map(w => ({ w, rule: null, src: 'm' })); zwRuleCodes().forEach(c => { if (!set.has(c)) { set.add(c); out.push({ w: (S.zwMeta || {})[c] || { code: c }, rule: zwRuleOf(c), src: 'm' }); } });
  zwVegCodes().forEach(c => { if (!set.has(c)) { set.add(c); out.push({ w: (S.zwMeta || {})[c] || { code: c }, rule: null, src: 'v' }); } }); return out; }
let ZWI = null, ZWV = -1;
function zwWaiting(code) {
  if (!ZWI || ZWV !== DATAVER || ZWI._n !== S.lines.length || ZWI._h !== !!S.zwHold) { ZWI = { _n: S.lines.length, _h: !!S.zwHold }; S.lines.forEach(l => { if (l.status === 'waiting' && (S.zwHold || !S.hold[l.id])) (ZWI[l.code] = ZWI[l.code] || []).push(l); }); ZWV = DATAVER; }
  return (ZWI[code] || []).filter(l => Array.isArray(l) || l.req).slice();
}
const r3 = x => Math.round(x * 1000) / 1000;
let ZWM = null, ZWMV = -1;
function zwMoves(code) { if (!ZWM || ZWMV !== DATAVER) { ZWM = {}; const add = (c, k) => { const o = ZWM[c] = ZWM[c] || { e: 0, r: 0, l: 0, last: '' }; o[k]++; };
    (S.entries || []).forEach(e => (e.items || []).forEach(i => { add(i.code, 'e'); const o = ZWM[i.code], at = e.at || entryDate(e); if (at > o.last) o.last = at; }));
    (S.returns || []).forEach(x => (x.items || []).forEach(i => { add(i.code, 'r'); const o = ZWM[i.code], at = x.at || x.recvDate || x.date || ''; if (at > o.last) o.last = at; }));
    S.lines.forEach(l => { if (l.status !== 'dropped') add(l.code, 'l'); }); ZWMV = DATAVER; }
  return ZWM[code] || { e: 0, r: 0, l: 0, last: '' }; }
function zwFp(r) { const m = zwMoves(r.code); return [r.qty, r.need, r.rt, r.p, r.g, m.e, m.r, m.l].join('|'); }
function zwRow(w, rule) {
  const st = S.stock[w.code] || (allOn() ? ALL[w.code] : null), qty = st ? r3(Number(st.qty) || 0) : (allOn() ? null : 0);
  const W = zwWaiting(w.code), need = r3(W.reduce((n, l) => n + (Number(l.qty) || 0), 0)), pd = w.pend || {};
  const s = pd.sys === false ? 0 : need, rt = pd.ret === false ? 0 : countRetPend(w.code).qty, p = pd.phys ? Number(pd.physQty) || 0 : 0, g = pd.grn ? Number(pd.grnQty) || 0 : 0;
  const after = qty == null ? null : r3(qty - s + p + g + rt);
  let k; if (qty == null) k = 'missing'; else if (after > 0) k = 'extra'; else if (after < 0) k = 'short'; else k = (s || rt || p || g) ? 'covered' : 'ok';
  const fp = [qty, need, rt, p, g, zwMoves(w.code).e, zwMoves(w.code).r, zwMoves(w.code).l].join('|');
  const acked = !!w.ack && k === 'extra' && (w.ack.fp ? w.ack.fp === fp : Number(w.ack.qty) === after);
  return { fp, w, rule, code: w.code, name: st ? st.name : (w.name || itemName(w.code)), uom: st ? st.uom : (w.uom || itemUom(w.code)), qty, need, s, rt, p, g, after, W, k, acked, alert: k === 'extra' && !acked, cat: itemCat(w.code) };
}
function zwRowsRaw() { return zwAll().map(x => Object.assign(zwRow(x.w, x.rule), { src: x.src })); }
function zwRows() { return zwRowsRaw().filter(r => !(r.qty < 0)); }
function zwNegRows() { return zwRowsRaw().filter(r => r.qty < 0 && r.src === 'm'); }
const ZW_TAG = { ok: ['Zero · OK', 'c-ok'], extra: ['Above zero · check', 'c-no'], neg: ['Below zero · check', 'c-no'], covered: ['Zero after pending', 'c-ok'], short: ['Pending needs more', 'c-gd'], missing: ['Not in stock report', 'c-gy'] };
function zwHomeCard() {
  const R = zwRows(), al = R.filter(r => r.alert);
  if (!al.length) return '';
  const names = al.slice(0, 3).map(r => r.name).join(', ') + (al.length > 3 ? '…' : '');
  return '<button class="alertcard" data-a="zwOpen"><span class="ai">' + ico('alert', 22) + '</span><span style="flex:1;min-width:0"><b>Zero-stock watch</b><span>' + al.length + ' order-only article' + (al.length === 1 ? '' : 's') + ' above zero · ' + esc(names) + '</span></span>' + ico('right', 20) + '</button>';
}
function zwChips(r) { const u = esc(r.uom || ''), c = ['<span class="ach">' + num(r.qty == null ? 0 : r.qty) + ' stock</span>'];
  if (r.s) c.push('<span class="ach m">−' + num(r.s) + ' pending</span>'); if (r.p) c.push('<span class="ach p">+' + num(r.p) + ' physical</span>'); if (r.g) c.push('<span class="ach p">+' + num(r.g) + ' GRN</span>'); if (r.rt) c.push('<span class="ach p">+' + num(r.rt) + ' return</span>');
  return '<div class="adjbar" style="margin-top:0">' + c.join('') + '<span class="adjx">= <b>' + (r.after == null ? '–' : num(r.after) + ' ' + u) + '</b></span></div>'; }
function zwDetail(r) { const pd = r.w.pend || {}, u = esc(r.uom || ''), c = esc(r.code), RP = countRetPend(r.code);
  const row = (on, sign, label, mid, act, dis) => '<div class="adjrow' + (on ? ' on' : '') + (dis ? ' dis' : '') + '"><span class="adjic ' + (sign === '−' ? 'm' : 'p') + '">' + sign + '</span><span class="adjt">' + label + '</span>' + (mid || '') + (dis ? '' : '<button class="sw' + (on ? ' on' : '') + '" data-a="' + act + '" data-v="' + c + '" aria-label="' + label + '"></button>') + '</div>';
  const q = (k, val) => '<input class="adjin" type="number" inputmode="decimal" data-' + k + '="' + c + '" value="' + esc(val || '') + '" placeholder="Qty">';
  let h = '<div class="zwdet">' + zwChips(r) + '<div class="adj">' +
    row(r.need > 0 && pd.sys !== false, '−', 'Pending requests', r.need > 0 ? '<span class="adjv">' + num(r.need) + ' ' + u + '</span>' : '<span class="adjv off">none</span>', 'zwSys', !(r.need > 0)) +
    row(!!pd.phys, '+', 'Pending physically', pd.phys ? q('zwp', pd.physQty) : '', 'zwPhys') + row(!!pd.grn, '+', 'GRN pending', pd.grn ? q('zwg', pd.grnQty) : '', 'zwGrn') +
    row(RP.qty > 0 && pd.ret !== false, '+', 'Return pending', RP.qty > 0 ? '<span class="adjv p">' + num(RP.qty) + ' ' + u + '</span>' : '<span class="adjv off">none</span>', 'zwRet', !(RP.qty > 0)) +
    ((r.W.length || RP.L.length) ? '<div class="adjnote" style="display:block">' + r.W.map(l => esc(l.req) + ' ' + esc(l.store) + ' (' + num(l.qty) + ')' + (S.hold[l.id] ? ' · held' : '')).concat(RP.L.map(x => 'Return ' + esc(x.r.no) + ' (' + num(x.qty) + ')')).join(' · ') + '</div>' : '') + '</div>';
  h += '<div class="note">' + (r.k === 'missing' ? 'This item code is not in the stock report.' : r.alert || r.acked ? 'Should be <b>0</b> on the shelf. App says <b>' + num(r.after) + ' ' + u + '</b>' + (r.after > 0 ? ' is still there.' : '.') + ' Check the shelf.' : r.k === 'short' ? 'Pending requests need ' + num(-r.after) + ' ' + u + ' more than the stock.' : 'Zero on the shelf after pending. All good.') + ' ' + esc(stockAge()) + '</div>';
  if (r.w.ack) h += '<div class="note">Checked by ' + esc(r.w.ack.by || 'you') + ' at ' + num(r.w.ack.qty) + ' · ' + esc(fmtDT(r.w.ack.at)) + '. Shows again for checking on any movement: issue, return, new request, GRN or stock change.</div>';
  h += '<div class="note">' + (r.src === 'v' ? 'In Veg pending · leaves by itself when its requests are issued' : r.rule ? 'Watched by rule: ' + esc(EMP_RULE[r.rule.t] + ' “' + r.rule.v + '”') : 'Added by you') + (r.w.note ? ' · Note: ' + esc(r.w.note) : '') + '</div>';
  h += '<div class="rqbtns" style="grid-template-columns:1fr 1fr 1fr">' + ((r.k === 'extra' || r.k === 'neg') ? '<button class="btn sm main" data-a="zwAck" data-v="' + c + '">' + (r.acked ? 'Undo checked' : 'I checked it') + '</button>' : '<span></span>') +
    '<button class="btn sm" data-a="zwNote" data-v="' + c + '">Note</button><button class="btn sm danger-t" data-a="zwDel" data-v="' + c + '">Remove</button></div></div>';
  return h; }
function zwItem(r, det) { const open = ui.zw.open === r.code, u = esc(r.uom || '');
  return '<div class="zi"><button class="zt" data-a="zwOpenRow" data-v="' + esc(r.code) + '"><span><b>' + esc(r.name) + '</b>' + (r.src === 'v' ? '<span class="src v">Veg pending</span>' : '<span class="src m">My list</span>') + (r.acked ? '<span class="src ck">' + ICK + ' Checked</span>' : r.alert && r.w.ack ? '<span class="src mv">Moved since check</span>' : '') + '<div class="note">' + esc(r.code) + (!det && !r.alert && (r.s || r.rt || r.p || r.g) ? ' · ' + num(r.qty) + ' stock' + (r.s ? ' −' + num(r.s) + ' pending' : '') + (r.rt ? ' +' + num(r.rt) + ' return' : '') : '') + (r.acked ? ' · checked' : '') + (r.k === 'missing' ? ' · not in stock report' : '') + '</div></span>' +
    '<span class="zq ' + (r.alert ? 'r' : r.k === 'ok' || r.k === 'covered' ? 'g' : '') + '">' + (r.after == null ? '–' : num(r.after) + (r.after ? ' ' + u : '')) + '</span></button>' +
    (open ? zwDetail(r) : det ? zwChips(r) + '<div class="adjbar" style="margin-top:0"><span class="adjbtns" style="margin-left:0"><button class="lnk" data-a="zwAck" data-v="' + esc(r.code) + '">I checked it</button><button class="lnk" data-a="zwOpenRow" data-v="' + esc(r.code) + '">Details</button></span></div>' : '') + '</div>'; }
function vZeroWatch() {
  ui.zw = ui.zw || { f: 'above', open: null }; if (ui.zw.f !== 'all') ui.zw.f = 'above';
  const Z = ui.zw, R = zwRows(), AL = R.filter(r => r.alert).sort((a, b) => b.after - a.after), nM = R.filter(r => r.src === 'm').length, nV = R.length - nM;
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Zero-stock watch</h1><div class="sub">My list ' + nM + ' · Veg pending ' + nV + ' · ' + esc(stockAge()) + '</div></div></header><main>';
  h += AL.length ? '<div class="zs bad"><b>' + AL.length + '</b><span><div class="t">above zero · check ' + (AL.length === 1 ? 'this' : 'these') + '</div><div class="note">After pending requests, returns and GRN</div></span></div>'
    : '<div class="zs good"><b>' + ICK + '</b><span><div class="t">All zero</div><div class="note">' + (R.length ? 'Nothing above zero after pending requests, returns and GRN' : 'Nothing watched yet. Add articles from Manage below.') + '</div></span></div>';
  h += '<div class="seg"><button data-a="zwF" data-v="above" class="' + (Z.f === 'above' ? 'on' : '') + '">Above zero · ' + AL.length + '</button><button data-a="zwF" data-v="all" class="' + (Z.f === 'all' ? 'on' : '') + '">All · ' + R.length + '</button></div>';
  h += '<div id="zwres" class="col" style="gap:12px">' + zwResults() + '</div>';
  const man = !!Z.man;
  h += '<button class="mbar" data-a="zwMan">Manage · add articles, rules, download <span>' + ico(man ? 'up' : 'down', 18) + '</span></button>';
  if (man) h += '<div class="card pad col" style="gap:10px"><button class="btn full" data-a="zwAdd">+ Add articles to my list</button><button class="btn full" data-a="zwRulesOpen">Rules · ' + zwRuleList().length + '</button>' +
    '<button class="btn full" data-a="zwExport"' + (R.length ? '' : ' disabled') + '>Download (PDF)</button>' + ((S.zwVegEx || []).length ? '<button class="btn full ghost" data-a="zwVegBack">Show ' + S.zwVegEx.length + ' removed veg article' + (S.zwVegEx.length === 1 ? '' : 's') + ' again</button>' : '') + '</div>';
  return h + '</main>';
}
function zwResults() { const Z = ui.zw, R = zwRows(), rank = { extra: 0, short: 1, missing: 2, covered: 3, ok: 4 };
  if (Z.f !== 'all') { const AL = R.filter(r => r.alert).sort((a, b) => b.after - a.after), CK = R.filter(r => r.acked);
    let x = AL.length ? '<div class="zl">' + AL.map(r => zwItem(r, true)).join('') + '</div>' : '<div class="card pad note">Nothing above zero. All good.</div>';
    if (CK.length) x += '<div class="sh">Checked · ' + CK.length + ' · back here on any movement</div><div class="zl">' + CK.map(r => zwItem(r, false)).join('') + '</div>';
    return x; }
  let h = ''; [['m', 'My list'], ['v', 'Veg pending']].forEach(([k, l]) => { const L = R.filter(r => r.src === k).sort((a, b) => (a.alert ? 0 : 1) - (b.alert ? 0 : 1) || rank[a.k] - rank[b.k] || String(a.name).localeCompare(String(b.name))); if (!L.length) return;
    const all = (Z.showAll || {})[k], V = all ? L : L.slice(0, 5);
    h += '<div class="sh">' + l + ' · ' + L.length + '</div><div class="zl">' + V.map(r => zwItem(r, false)).join('') + (L.length > 5 ? '<div class="zi" style="align-items:center"><button class="lnk" data-a="zwShowAll" data-v="' + k + '">' + (all ? 'Show less' : 'Show all ' + L.length) + '</button></div>' : '') + '</div>'; });
  const NG = zwNegRows(); if (NG.length && Z.f === 'all') { const op = !!Z.negOpen; h += '<button class="mbar" data-a="zwNeg">Below zero stock · ' + NG.length + ' · not checked here <span>' + ico(op ? 'up' : 'down', 18) + '</span></button>' +
    (op ? '<div class="zl">' + NG.map(r => '<div class="zi"><div class="zt"><span><b>' + esc(r.name) + '</b><span class="src m">My list</span><div class="note">' + esc(r.code) + ' · minus stock, check with your stock report</div></span><span class="zq">' + num(r.qty) + ' ' + esc(r.uom || '') + '</span></div></div>').join('') + '</div>' : ''); }
  return h || '<div class="card pad note">Nothing watched yet.</div>'; }
function vZwRules() {
  const F = ui.zr = ui.zr || { t: 'pre', v: '' }, A = stockFull();
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="zwOpen">‹ Back</button><h1 style="margin-top:10px">Zero-watch rules</h1><div class="sub">Every article in your full stock list that matches a rule is watched, even if its stock is zero today. New articles that match join by themselves.</div></div></header><main>';
  h += '<div class="grid2"><div class="tile t-pt"><b>' + zwRuleList().length + '</b><span>Rules</span></div><div class="tile t-in"><b>' + zwRuleCodes().size + '</b><span>Articles by rules</span></div></div>';
  if (!ALL && ALL_OK && ALL_P) h += '<div class="note">Loading your full stock list…</div>';
  h += '<div class="note">Articles below zero are left out of rules. They join by themselves when their stock is back to zero or above.</div>';
  h += '<div class="card pad col" style="gap:10px"><b>Add a rule</b><div class="seg">' + Object.entries(EMP_RULE).map(([k, l]) => '<button data-a="zrT" data-v="' + k + '" class="' + (F.t === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
    '<label class="f">' + EMP_RULE[F.t] + '<input type="text" data-zr="v" value="' + esc(F.v) + '" autocomplete="off" autocapitalize="characters"></label><div id="zrprev">' + zrPreview() + '</div></div>';
  const IG = (EMP().ignore || []), newIg = IG.filter(r => !zwRuleList().some(z => z.t === r.t && String(z.v).toUpperCase() === String(r.v).toUpperCase()));
  if (IG.length) h += '<button class="btn full" data-a="zrImp"' + (newIg.length ? '' : ' disabled') + '>Import from Ignore list' + (newIg.length ? ' · ' + newIg.length + ' rule' + (newIg.length === 1 ? '' : 's') : ' · all imported') + '</button>';
  h += '<div class="shead"><div><h2>Saved rules</h2><span>Tap a rule to see all its articles</span></div></div>';
  if (!zwRuleList().length) h += '<div class="card pad note">No rules yet.</div>';
  zwRuleList().forEach((r, i) => { const all = zwRuleAll(r, A), exS = new Set(r.ex || []), L = all.filter(c => !exS.has(c)), ex = all.filter(c => exS.has(c)), op = ui.zrOpen === i;
    h += '<div class="card" style="overflow:hidden"><div class="row" style="align-items:center;gap:0"><button class="stkrow" data-a="zrOpen" data-v="' + i + '" style="flex:1"><span class="sn"><b>' + EMP_RULE[r.t] + ' "' + esc(r.v) + '"' + (r.from === 'ignore' ? ' <span class="xtag" style="background:#F1EDFD;color:#6A4FD3">from Ignore list</span>' : '') + '</b><span class="mono">' + L.length + ' article' + (L.length === 1 ? '' : 's') + (ex.length ? ' · ' + ex.length + ' removed' : '') + (zwRuleNeg(r, A).length ? ' · ' + zwRuleNeg(r, A).length + ' below zero left out' : '') + '</span></span>' + ico(op ? 'up' : 'down', 20) + '</button><button class="xbtn" data-a="zrDel" data-v="' + i + '" aria-label="Delete rule" style="margin-right:12px">' + ico('x', 16) + '</button></div>';
    if (op) { h += '<div style="max-height:52vh;overflow-y:auto">' + L.map(c => '<div class="stkrow"><span class="sn"><b>' + esc(A[c].name) + '</b><span class="mono">' + esc(c) + ' · stock ' + num(A[c].qty) + ' ' + esc(A[c].uom || '') + '</span></span><button class="btn sm danger-t" data-a="zrItemDel" data-v="' + i + '|' + esc(c) + '">Remove</button></div>').join('') + '</div>';
      if (ex.length) h += '<div class="note" style="padding:10px 16px 4px;font-weight:700">Removed from this rule · ' + ex.length + '</div>' + ex.map(c => '<div class="stkrow"><span class="sn"><b>' + esc(A[c].name) + '</b><span class="mono">' + esc(c) + '</span></span><button class="btn sm" data-a="zrItemBack" data-v="' + i + '|' + esc(c) + '">Add back</button></div>').join('');
      h += '<div class="pad"><button class="btn danger-t full" data-a="zrDel" data-v="' + i + '">Remove whole rule</button></div>'; }
    h += '</div>'; });
  return h + '</main>';
}
function shZrImp() { const IG = EMP().ignore || [], sel = ui.sheet.sel, A = stockFull();
  const have = r => zwRuleList().some(z => z.t === r.t && String(z.v).toUpperCase() === String(r.v).toUpperCase());
  const L = IG.map((r, i) => ({ r, i, n: zwRuleAll(r, A).length, dup: have(r) })), nS = L.filter(x => !x.dup && sel[x.i] !== false).length;
  return '<div class="row"><h2>Import from Ignore list</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>' +
    '<div class="note">Same rules as your employee Ignore list. Here they check your <b>full stock list</b>, including zero-stock articles, so the counts can be bigger.</div>' +
    '<div class="card" style="overflow:hidden">' + L.map(x => '<button class="stkrow" data-a="zrImpPick" data-v="' + x.i + '"' + (x.dup ? ' disabled' : '') + '><span class="zwck' + (!x.dup && sel[x.i] !== false ? ' on' : '') + '">' + (!x.dup && sel[x.i] !== false ? '' + ICK + '' : '') + '</span><span class="sn"><b>' + EMP_RULE[x.r.t] + ' "' + esc(x.r.v) + '"</b><span class="mono">' + (x.dup ? 'already in Zero-watch rules' : x.n + ' article' + (x.n === 1 ? '' : 's') + ' would be watched') + '</span></span></button>').join('') + '</div>' +
    '<button class="btn main full" data-a="zrImpGo"' + (nS ? '' : ' disabled') + '>Import ' + nS + ' rule' + (nS === 1 ? '' : 's') + '</button>'; }
function zrPreview() { const F = ui.zr || {}, v = String(F.v || '').trim(); F.off = F.off || {}; if (!v) return '<div class="note">Type to see which articles match.</div>';
  const A = stockFull(), L = zwRuleAll({ t: F.t, v }, A), on = L.filter(c => !F.off[c]), ns = L.filter(c => Number(A[c].qty) !== 0).length, dup = zwRuleList().some(r => r.t === F.t && String(r.v).toUpperCase() === v.toUpperCase());
  if (!L.length) return '<div class="note">No article matches' + (zwRuleNeg({ t: F.t, v }, A).length ? ' (below-zero articles are left out)' : '') + '.</div>';
  const ng = zwRuleNeg({ t: F.t, v }, A).length;
  return '<div class="row"><span class="note"><b>' + on.length + ' of ' + L.length + ' article' + (L.length === 1 ? '' : 's') + ' selected</b> · ' + ns + ' with stock now' + (ng ? ' · ' + ng + ' below zero left out' : '') + '</span><span class="row" style="gap:6px"><button class="btn sm ghost" data-a="zrPrevAll" data-v="on">All</button><button class="btn sm ghost" data-a="zrPrevAll" data-v="off">None</button></span></div>' +
    '<div style="max-height:46vh;overflow-y:auto;border:1px solid #EEECF3;border-radius:16px">' + L.map(c => '<button class="stkrow" data-a="zrPrev" data-v="' + esc(c) + '"><span class="zwck' + (F.off[c] ? '' : ' on') + '">' + (F.off[c] ? '' : '' + ICK + '') + '</span><span class="sn"><b>' + esc(A[c].name) + '</b><span class="mono">' + esc(c) + ' · stock ' + num(A[c].qty) + ' ' + esc(A[c].uom || '') + '</span></span></button>').join('') + '</div>' +
    '<button class="btn main full" data-a="zrSave"' + (dup || !on.length ? ' disabled' : '') + '>' + (dup ? 'This rule is already saved' : 'Save rule · watch ' + on.length + ' article' + (on.length === 1 ? '' : 's')) + '</button>'; }
function shZwAdd() {
  const Z = ui.sheet, q = String(Z.q || '').trim().toUpperCase(), words = q.split(/\s+/).filter(Boolean), have = new Set(zwList().map(w => w.code));
  let h = '<div class="row"><h2>Add articles</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="note">Pick from your stock report by name or item code. ' + esc(stockAge()) + '.</div>';
  h += '<div class="seg">' + [['both', 'Name or code'], ['code', 'Item code'], ['name', 'Exact name']].map(([k, l]) => '<button data-a="zwBy" data-v="' + k + '" class="' + ((Z.by || 'both') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  h += '<div class="sbox"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" data-zwadd="q" value="' + esc(Z.q || '') + '" placeholder="' + (Z.by === 'code' ? 'Item code' : Z.by === 'name' ? 'Full item name' : 'Item name or code') + '" autocomplete="off"></div>';
  h += '<div id="zwaddres">' + zwAddResults() + '</div>';
  h += '<button class="btn main full" data-a="zwAddSave"' + (Z.sel.length ? '' : ' disabled') + '>' + (Z.sel.length ? 'Add ' + Z.sel.length + ' article' + (Z.sel.length === 1 ? '' : 's') : 'Select articles') + '</button>';
  return h;
}
function zwAddResults() {
  const Z = ui.sheet, by = Z.by || 'both', q = String(Z.q || '').trim().toUpperCase(), words = q.split(/\s+/).filter(Boolean), have = new Set(zwList().map(w => w.code));
  let L = Object.entries(q ? stockFull() : S.stock).map(([c, v]) => ({ c, v }));
  if (by === 'code') L = q ? L.filter(x => x.c.toUpperCase().includes(q)) : [];
  else if (by === 'name') L = q ? L.filter(x => String(x.v.name).trim().toUpperCase() === q) : [];
  else if (words.length) L = L.filter(x => words.every(w => x.c.toUpperCase().includes(w) || String(x.v.name).toUpperCase().includes(w)));
  L.sort((a, b) => (Z.sel.includes(b.c) ? 1 : 0) - (Z.sel.includes(a.c) ? 1 : 0) || String(a.v.name).localeCompare(String(b.v.name)));
  let h = '';
  if (Z.sel.length) h += '<div class="note" style="padding:0 4px">Selected: ' + Z.sel.map(c => esc((S.stock[c] || {}).name || c)).join(', ') + '</div>';
  if (!stockCount()) return h + '<div class="card pad note">No stock report yet. Upload one or update live stock first.</div>';
  if (!L.length) return h + '<div class="card pad note">' + (q ? (by === 'name' ? 'No item has exactly this name.' : 'No item matches.') : 'Type to search the stock report.') + '</div>';
  return h + '<div class="card" style="overflow:hidden;max-height:46vh;overflow-y:auto">' + L.slice(0, 80).map(x => { const on = Z.sel.includes(x.c), had = have.has(x.c);
    return '<button class="stkrow" data-a="zwAddPick" data-v="' + esc(x.c) + '"' + (had ? ' disabled style="opacity:.55"' : '') + '><span class="zwck' + (on ? ' on' : '') + '">' + (on || had ? '' + ICK + '' : '') + '</span><span class="sn"><b>' + esc(x.v.name) + '</b><span class="mono">' + esc(x.c) + (had ? ' · already watched' : '') + '</span></span><span class="sq"><b>' + num(x.v.qty) + '</b><small>' + esc(x.v.uom) + '</small></span></button>'; }).join('') + '</div>' +
    (L.length > 80 ? '<div class="note" style="padding:0 4px">Showing 80 of ' + L.length + '. Type more to narrow.</div>' : '');
}
function vExpiry() {
  const all = expiryRows(), lim = expDays();
  const due = all.filter(r => r.left <= lim);
  const expd = due.filter(r => r.left < 0), soon = due.filter(r => r.left >= 0 && r.left <= 15), later = due.filter(r => r.left > 15);
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Expiry Tracker</h1><div class="sub">Batches from your Daily Count Cycle expiring within ' + lim + ' days.</div></div></header><main>';
  h += '<div class="grid3"><div class="tile t-no"><b>' + expd.length + '</b><span>Expired</span></div><div class="tile t-pt"><b>' + soon.length + '</b><span>Within 15 days</span></div><div class="tile t-in"><b>' + later.length + '</b><span>16 to ' + lim + ' days</span></div></div>';
  h += '<div class="grid2"><label class="f">Alert window (days)<input type="number" inputmode="numeric" data-expdays="1" value="' + lim + '"></label><button class="btn" data-a="expExport" style="align-self:end">Download</button></div>';
  const sec = (title, list, cls) => { if (!list.length) return ''; let x = '<div class="sect">' + title + '</div><div class="card" style="overflow:hidden">';
    list.forEach(r => { x += '<div class="line"><div class="row"><b>' + esc(r.name) + '</b>' + pill(r.left < 0 ? 'Expired ' + (-r.left) + ' d ago' : r.left === 0 ? 'Expires today' : r.left + ' days left', cls) + '</div>' +
      '<div class="row" style="align-items:center">' + meta([esc(r.code), num(r.qty) + ' ' + esc(r.uom), r.mfd ? 'MFD ' + fmtShort(r.mfd) : '', 'EXP ' + fmtLong(r.exp)]) + '<button class="btn sm ghost" data-a="expClear" data-v="' + r.cid + '|' + r.idx + '|' + r.k + '">Cleared</button></div>' +
      '<div class="meta"><span>Counted ' + fmtShort(r.countDate) + '</span></div></div>'; });
    return x + '</div>'; };
  if (!due.length) h += '<div class="card pad note">Nothing expiring within ' + lim + ' days. Add batches with expiry dates in the Daily Count Cycle.</div>';
  h += sec('Expired', expd, 'c-no') + sec('Within 15 days', soon, 'c-no') + sec('16 to ' + lim + ' days', later, 'c-gd');
  return h + '</main>';
}
function doneRows() {
  return doneData().map(({ r, slips, left }) => ({ 'Request No': r.req, Store: r.store, 'Requested on': fmtLong(r.date), Slips: slips.map(e => e.slip), Serials: slips.map(e => e.serial || '–'), Status: left.length ? 'Partly done' : 'Fully done', 'Pending articles': left.map(l => itemName(l.code) + ' (' + l.code + ') ' + num(l.qty) + ' ' + itemUom(l.code)) }));
}
function doneData() {
  const f = fltGet('done');
  let R = requests().filter(r => r.lines.some(l => l.status === 'issued') && reqMatch(r, f));
  R = sortBy(R, getSort('done'), r => ({ req: r.req, store: r.store, date: r.date, ready: r.lines.filter(l => l.status === 'waiting').length, size: r.lines.length }));
  return R.map(r => { const slips = S.entries.filter(e => e.items.some(i => i.req === r.req) && (!f.id || entryDate(e) === f.id)); return { r, slips, left: r.lines.filter(l => l.status === 'waiting'), issued: r.lines.filter(l => l.status === 'issued').length, total: r.lines.filter(l => l.status !== 'dropped').length }; });
}
function vDone() {
  const D = doneData();
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Done list</h1><div class="sub">Requests entered on CUIMS, with Slip and Serial. Use it to mark your paper.</div></div></header><main>';
  h += fltBar('done', true) + '<div class="row" style="justify-content:flex-end">' + sortPick('done') + '</div>';
  const full = D.filter(x => !x.left.length).length;
  h += '<div class="grid3"><div class="tile t-in"><b>' + D.length + '</b><span>Requests</span></div><div class="tile t-ok"><b>' + full + '</b><span>Fully done</span></div><div class="tile t-pt"><b>' + (D.length - full) + '</b><span>Partly done</span></div></div>';
  if (!D.length) h += '<div class="card pad note">Nothing done for these dates.</div>';
  D.forEach(({ r, slips, left, issued, total }) => {
    h += rqCard({ where: 'done', req: r.req, store: r.store, status: left.length ? [left.length + ' left', 'c-gd'] : ['Completed', 'c-ok'], meta: ['requested ' + fmtShort(r.date), issued + ' of ' + total + ' issued'], slips, left });
  });
  if (D.length) h += '<button class="btn" data-a="doneExport">Download done list</button>';
  return h + '</main>';
}
function vCountList() {
  const L = S.countList = S.countList || [], q = String(ui.clq || '').trim().toUpperCase(), words = q.split(/\s+/).filter(Boolean);
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">My count list</h1><div class="sub">Your high-value items for the Daily Count Cycle. Batches, MFD, expiry, differences and history work the same.</div></div></header><main>';
  if (ui.clWhy) h += '<div class="banner t-no" style="display:block"><b>Today\'s count could not start.</b> ' + (ui.clWhy === 'empty' ? 'Your count list is empty.' : 'None of the ' + L.length + ' items in your list are in the current stock report (' + esc(stockAge()) + ').') + ' Add items below, then open Daily Count Cycle again.</div>';
  h += '<div class="card pad col" style="gap:10px"><label class="f">Items to count per day<input type="number" inputmode="numeric" data-cperday="1" value="' + esc(S.countPerDay || '') + '" placeholder="All ' + L.length + ' every day"></label><div class="note">Leave empty to count the whole list daily, or set a number to rotate through the list (e.g. 10 a day).</div></div>';
  h += '<div class="sbox"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" data-clq="1" value="' + esc(ui.clq || '') + '" placeholder="Search stock to add an item" autocomplete="off"></div>';
  h += '<div id="clres">' + clResults() + '</div>';
  h += '<div class="shead"><div><h2>In my list · ' + L.length + '</h2><span>Counted in this order</span></div></div>';
  if (!L.length) h += '<div class="card pad note">No items yet. Search above and tap + Add.</div>';
  else h += '<div class="card" style="overflow:hidden">' + L.map((k, i) => { const it = S.stock[k]; return '<div class="line" style="flex-direction:row;align-items:center;gap:8px"><b style="width:26px;color:var(--mute)">' + (i + 1) + '</b><span style="flex:1;min-width:0"><b>' + esc(it ? it.name : k) + '</b><div class="meta"><span class="mono">' + esc(k) + '</span><i></i><span>' + (it ? num(it.qty) + ' ' + esc(it.uom) : 'not in stock list') + '</span></div></span><button class="xbtn" data-a="clMove" data-v="' + i + '|-1" aria-label="Move up"' + (i ? '' : ' disabled') + '>' + ico('up', 16) + '</button><button class="xbtn" data-a="clMove" data-v="' + i + '|1" aria-label="Move down"' + (i < L.length - 1 ? '' : ' disabled') + '>' + ico('down', 16) + '</button><button class="xbtn" data-a="clDel" data-v="' + esc(k) + '" aria-label="Remove">' + ico('x', 16) + '</button></div>'; }).join('') + '</div>';
  if (L.length) h += '<button class="btn ghost danger-t" data-a="clClear">Clear the whole list</button>';
  return h + '</main>';
}
function clResults() {
  const q = String(ui.clq || '').trim().toUpperCase(), words = q.split(/\s+/).filter(Boolean); if (!words.length) return '';
  const L = new Set(S.countList || []);
  const R = Object.entries(stockFull()).filter(([c, v]) => words.every(w => c.includes(w) || String(v.name).toUpperCase().includes(w))).slice(0, 25);
  if (!R.length) return '<div class="card pad note">No stock item matches.</div>';
  return '<div class="card" style="overflow:hidden">' + R.map(([c, v]) => '<div class="line" style="flex-direction:row;align-items:center;gap:10px"><span style="flex:1;min-width:0"><b>' + esc(v.name) + '</b><div class="meta"><span class="mono">' + esc(c) + '</span><i></i><span>' + num(v.qty) + ' ' + esc(v.uom) + '</span></div></span>' + (L.has(c) ? pill('In list', 'c-ok') : '<button class="btn sm main" data-a="clAdd" data-v="' + esc(c) + '">+ Add</button>') + '</div>').join('') + '</div>';
}
function vCountLog() {
  countRetire();
  const L = (S.counts || []).filter(c => c.status !== 'void' && c.mode !== 'emp').slice().sort((a, b) => String(b.doneAt || b.startedAt || b.date).localeCompare(String(a.doneAt || a.startedAt || a.date)));
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Count history</h1><div class="sub">Every Daily Count Cycle with its differences.</div></div></header><main>';
  h += '<button class="btn full" data-a="ahOpenS">Article count history · search by item</button>';
  if (!L.length) h += '<div class="card pad note">No counts yet. Open Daily Count Cycle to start one.</div>';
  L.forEach(c => { const sm = countSummary(c);
    h += '<button class="card pad tap col" style="gap:6px" data-a="countOpen" data-v="' + c.id + '"><div class="row"><b class="ttl">' + (c.status === 'done' ? esc(fmtDT(c.doneAt || c.startedAt)) : fmtLong(c.date)) + '</b>' + (c.status === 'done' ? pill('Saved · locked', 'c-ok') : c.status === 'old' ? pill('Old random count', 'c-gy') : pill('Draft', 'c-gd')) + '</div>' +
      meta([sm.m + ' match', sm.ex + ' excess', sm.sh + ' short', sm.left ? sm.left + ' not counted' : '', c.by && c.by.name ? esc(c.by.name) : '']) + '</button>'; });
  if (L.length) h += '<button class="btn" data-a="countExportAll">Download all counts</button>';
  return h + '</main>';
}
function countRows(list) {
  const rows = []; list.forEach(c => { let n = 0; c.items.forEach(i => { const d = diffOf(i, c), res = d === null ? 'Not counted' : d === 0 ? 'Match' : d > 0 ? 'Excess' : 'Short'; if (d === null && c.mode !== 'emp') return; n++;
    rows.push({ _k: c.id + '|' + i.code, _res: res, Count: c.status === 'done' ? hrsDT(c.doneAt || c.startedAt) : fmtLong(c.date) + ' (draft)', '#': n, 'Item code': i.code, Item: i.name, UOM: i.uom, 'System stock': Number(i.system) || 0, Expected: expOf(i, c), Counted: i.physical === '' || i.physical == null ? '–' : Number(i.physical), Difference: d === null ? '' : (d > 0 ? '+' : '') + num(d), Result: res, Remarks: (c.status === 'done' && i.remark != null ? i.remark : countRemark(i, true)) || '–',
      'Batches (Qty · MFD · Expiry)': (i.variants || []).map(v => num(v.qty) + (v.bno ? ' · ' + v.bno : '') + (v.mfd ? ' · MFD ' + mdy(v.mfd) : '') + (v.exp ? ' · EXP ' + mdy(v.exp) : '')), 'Counted by': (c.by || {}).name || '' }); }); });
  return rows;
}
function mdy(iso) { const d = new Date(String(iso).length <= 10 ? iso + 'T00:00:00' : iso); if (isNaN(d)) return String(iso || ''); return MON3[d.getMonth()] + ' ' + String(d.getDate()).padStart(2, '0') + ', ' + d.getFullYear(); }
function hrs(iso) { const d = new Date(iso); if (isNaN(d)) return ''; return String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + ' Hrs'; }
function hrsDT(iso) { return mdy(iso) + ' · ' + hrs(iso); }
const CNT_F = [['all', 'All'], ['diff', 'Differences'], ['short', 'Short'], ['excess', 'Excess'], ['match', 'Match']];
const RES_K = ['Match', 'Excess', 'Short', 'Not counted'];
function resInc(p) { if (!p.inc) { const f = p.rowF || 'all'; p.inc = { Match: f === 'all' || f === 'match', Excess: f === 'all' || f === 'diff' || f === 'excess', Short: f === 'all' || f === 'diff' || f === 'short', 'Not counted': true }; } return p.inc; }
function resOk(p, res) { const m = resInc(p); return m[res] !== false && !!(m[res] || !(res in m)); }
function countFOk(f, res) { return f === 'all' || (f === 'diff' && (res === 'Short' || res === 'Excess')) || (f === 'short' && res === 'Short') || (f === 'excess' && res === 'Excess') || (f === 'match' && res === 'Match') || (f === 'nc' && res === 'Not counted'); }
function countDef() {
  const p = rptPref('counts'), list = (S.counts || []).filter(c => c.status !== 'void' && (!ui.countExportId || String(c.id) === String(ui.countExportId)));
  const all = countRows(list), off = (ui.sheet && ui.sheet.rowOff) || {};
  if (p.rowF === 'nc') p.rowF = 'all';
  const rows = all.filter(r => resOk(p, r._res) && !off[r._k]);
  const one = list.length === 1 ? list[0] : null, when = one ? (one.status === 'done' ? one.doneAt || one.startedAt : new Date().toISOString()) : new Date().toISOString();
  const K = ['#', 'Item code', 'Item', 'UOM', 'System stock', 'Expected', 'Counted', 'Difference', 'Result', 'Remarks', 'Batches (Qty · MFD · Expiry)', 'Counted by'];
  const cols = (one ? K : ['Count'].concat(K)).map(k => [k, k]);
  const whole = all.filter(r => !off[r._k]), cnt = k => whole.filter(r => r._res === k).length;
  return { cols, rows, all, list, one, when, draft: !!(one && one.status !== 'done'), chips: [['Articles', whole.length], ['Match', cnt('Match')], ['Excess', cnt('Excess')], ['Short', cnt('Short')]],
    file: 'Daily-Cycle-Count-' + isoOf(new Date(when)) + '-' + hrs(when).slice(0, 4), sub2: '' };
}
function cleanHead(doc, title, sub, when, storeRight) {
  const W = doc.internal.pageSize.getWidth(), GR = [107, 111, 118];
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.text(title, 12, 15);
  if (storeRight) { doc.setFontSize(12); doc.text(storeRight, W - 12, 15, { align: 'right' }); doc.setDrawColor(...INK); doc.setLineWidth(0.6); doc.line(12, 19, W - 12, 19); return 19; }
  if (sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...GR); doc.text(sub, 12, 21); }
  if (when) { doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...INK); doc.text(mdy(when), W - 12, 13, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...GR); doc.text(hrs(when), W - 12, 19, { align: 'right' }); }
  doc.setDrawColor(...INK); doc.setLineWidth(0.6); doc.line(12, 24, W - 12, 24); return 24;
}
function cleanTiles(doc, y, chips, colors) {
  let x = 12; const GR = [107, 111, 118], LN = [214, 214, 219], tw = Math.min(40, (doc.internal.pageSize.getWidth() - 24 - (chips.length - 1) * 4) / chips.length);
  chips.forEach(([k, v]) => { doc.setDrawColor(...LN); doc.setLineWidth(0.3); doc.roundedRect(x, y, tw, 13, 2, 2, 'S');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GR); doc.text(String(k).toUpperCase(), x + 4, y + 4.8);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...((colors || {})[k] || INK)); doc.text(String(v), x + 4, y + 10.6); x += tw + 4; });
  return y + 19;
}
function cleanFoot(doc) { const n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(107, 111, 118); doc.text('Page ' + i + ' of ' + n, W - 12, H - 6.5, { align: 'right' }); } }
function signH(boxes, pen) { return pen ? 28 : boxes.some(b => b[4]) ? 30.5 : 22; }
function signBoxes(doc, y, boxes, pen) {
  const W = doc.internal.pageSize.getWidth(), k = boxes.length; if (!k) return;
  const bw = k === 1 ? 80 : k === 2 ? Math.min(88, (W - 24 - 6) / 2) : (W - 24 - (k - 1) * 4) / k, hh = signH(boxes, pen), im = !pen && boxes.some(b => b[4]);
  boxes.forEach((b, i) => { const x = k === 2 && bw < (W - 24 - 6) / 2 ? (i ? W - 12 - bw : 12) : 12 + i * (bw + 4);
    doc.setDrawColor(232, 229, 223); doc.setFillColor(250, 249, 246); doc.setLineWidth(0.3); doc.roundedRect(x, y, bw, hh, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.6); doc.setTextColor(138, 106, 31); doc.text(String(b[0]).toUpperCase(), x + 4, y + 6);
    if (pen) { if (b[4]) drawSig(doc, b[4], x + 4, y + 7.4, bw - 8, 9.4); doc.setDrawColor(180); doc.line(x + 4, y + 17, x + bw - 4, y + 17);
      doc.setTextColor(...INK); doc.setFontSize(9.5); doc.text(b[1] || ' ', x + 4, y + 22.5);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor(107, 111, 118); doc.text(b[2] || ' ', x + 4, y + 26.2); }
    else { const o = im ? 8.5 : 0; if (b[4]) drawSig(doc, b[4], x + 4, y + 7.6, bw - 8, 8.6);
      doc.setTextColor(...INK); doc.setFontSize(9.8); doc.text(b[1] || ' ', x + 4, y + 12.5 + o);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); doc.setTextColor(107, 111, 118); doc.text(b[2] || ' ', x + 4, y + 16.6 + o); if (b[3]) doc.text(b[3], x + 4, y + 20.3 + o); } });
  return y + hh;
}
const meBox = (label, when, sig) => [label, S.me.name || '', [S.me.emp, S.me.desig].filter(Boolean).join(' · '), when || '', sig || null];
const mgrBox = when => ['Manager', S.mgr.name || '', [S.mgr.emp, S.mgr.desig].filter(Boolean).join(' · '), when || ''];
function expiryPdf2(p, D) {
  const doc = pdfDoc(p.orient === 'l'); if (!doc) return;
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), fs = p.font === 's' ? 7.5 : p.font === 'b' ? 10 : 8.6, now = new Date().toISOString();
  const SC = { Expired: [191, 38, 59], 'Within 15 days': [179, 107, 0] }, scol = st => SC[st] || [41, 84, 191];
  cleanHead(doc, p.title || 'Expiry Tracker', p.sub, now);
  const st = D.rows.map(r => r.Status), win = 'Within ' + expDays() + ' days';
  let y = cleanTiles(doc, 29, [['Batches', D.rows.length], ['Expired', st.filter(x => x === 'Expired').length], ['Within 15 days', st.filter(x => x === 'Within 15 days').length], [win, st.filter(x => x === win).length]], { Expired: [191, 38, 59], 'Within 15 days': [179, 107, 0], [win]: [41, 84, 191] });
  const cols = orderedCols(p, D).filter(c => colOn(p, c[0])), AL = { Qty: 'right', UOM: 'center', MFD: 'center', Expiry: 'center', 'Days left': 'right', Status: 'center', 'Counted on': 'center' };
  doc.autoTable({ startY: y, margin: { left: 12, right: 12, bottom: 16 }, head: [cols.map(c => c[1])], body: D.rows.map(r => cols.map(c => cellText(r[c[0]], '\n'))),
    headStyles: { fillColor: [44, 46, 51], textColor: 255, fontStyle: 'bold', fontSize: fs, cellPadding: { top: 2.4, bottom: 2.4, left: 1.8, right: 1.8 } },
    styles: { fontSize: fs, textColor: INK, lineColor: [214, 214, 219], lineWidth: { bottom: 0.2 }, cellPadding: { top: 2.2, bottom: 2.2, left: 1.8, right: 1.8 }, valign: 'middle' }, alternateRowStyles: { fillColor: [249, 249, 250] },
    didParseCell: d => { const k = cols[d.column.index][0]; d.cell.styles.halign = AL[k] || 'left'; if (d.section !== 'body') return; const r = D.rows[d.row.index];
      if (k === 'Item' || k === 'Expiry') d.cell.styles.fontStyle = 'bold'; if (k === 'Days left' || k === 'Status') { d.cell.styles.fontStyle = 'bold'; d.cell.styles.textColor = scol(r.Status); } } });
  const B = []; if (p.sign) B.push(meBox('Prepared & checked by', '', meSig(p))); if (p.mgr) B.push(mgrBox());
  if (B.length) { let sy = doc.lastAutoTable.finalY + 10; if (sy + 30 > H - 14) { doc.addPage(); sy = 20; } signBoxes(doc, sy, B, true); }
  cleanFoot(doc); pdfSave(doc, 'Expiry-Tracker-' + isoOf(new Date()) + '.pdf');
}
function zwPdf2(p, D) {
  const doc = pdfDoc(p.orient === 'l'); if (!doc) return;
  const H = doc.internal.pageSize.getHeight(), fs = p.font === 's' ? 7.5 : p.font === 'b' ? 10 : 8.4, now = new Date().toISOString();
  const RED = [191, 38, 59], GRN = [26, 128, 69], AMB = [179, 107, 0], GRY = [107, 111, 118];
  const col = st => /check/.test(st) ? RED : /^Zero/.test(st) ? GRN : /pending|Pending/.test(st) ? AMB : GRY;
  cleanHead(doc, p.title || 'Zero-stock Watch', p.sub, now);
  const R = zwRows(), y = cleanTiles(doc, 29, [['Watching', R.length], ['Need a check', R.filter(r => r.alert).length], ['Zero · OK', R.filter(r => r.k === 'ok').length], ['Covered by pending', R.filter(r => r.k === 'covered' || r.k === 'short').length]], { 'Need a check': RED, 'Zero · OK': GRN, 'Covered by pending': AMB });
  const cols = orderedCols(p, D).filter(c => colOn(p, c[0])), AL = { UOM: 'center', 'Stock now': 'right', 'Pending qty': 'right', 'After all issued': 'right', Status: 'center' };
  doc.autoTable({ startY: y, margin: { left: 12, right: 12, bottom: 16 }, head: [cols.map(c => c[1])], body: D.rows.map(r => cols.map(c => cellText(r[c[0]], '\n'))),
    headStyles: { fillColor: [44, 46, 51], textColor: 255, fontStyle: 'bold', fontSize: fs, cellPadding: { top: 2.4, bottom: 2.4, left: 1.8, right: 1.8 } },
    styles: { fontSize: fs, textColor: INK, lineColor: [214, 214, 219], lineWidth: { bottom: 0.2 }, cellPadding: { top: 2.2, bottom: 2.2, left: 1.8, right: 1.8 }, valign: 'middle' }, alternateRowStyles: { fillColor: [249, 249, 250] },
    didParseCell: d => { const k = cols[d.column.index][0]; d.cell.styles.halign = AL[k] || 'left'; if (d.section !== 'body') return; const st = String(D.rows[d.row.index].Status || '');
      if (k === 'Item') d.cell.styles.fontStyle = 'bold'; if (k === 'Status' || (k === 'Stock now' && !/^Zero/.test(st))) { d.cell.styles.fontStyle = 'bold'; d.cell.styles.textColor = col(st); } if (k === 'Stock now' && /^Zero/.test(st)) d.cell.styles.fontStyle = 'bold'; } });
  const B = []; if (p.sign) B.push(meBox('Prepared & checked by', '', meSig(p))); if (p.mgr) B.push(mgrBox());
  if (B.length) { let sy = doc.lastAutoTable.finalY + 10; if (sy + 30 > H - 14) { doc.addPage(); sy = 20; } signBoxes(doc, sy, B, true); }
  cleanFoot(doc); pdfSave(doc, 'Zero-stock-Watch-' + isoOf(new Date()) + '.pdf');
}
function countPdf2(p, D) {
  const doc = pdfDoc(p.orient === 'l'); if (!doc) return;
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), fs = p.font === 's' ? 7.5 : p.font === 'b' ? 10 : 8.5;
  const GR = [107, 111, 118], LN = [214, 214, 219], C = { Match: [26, 128, 69], Excess: [41, 84, 191], Short: [191, 38, 59], 'Not counted': GR };
  doc.setTextColor(...INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text((p.title || 'Daily Cycle Count') + (D.draft ? ' (Draft)' : ''), 12, 17);
  doc.setFontSize(12); doc.text(mdy(D.when), W - 12, 12.5, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.setTextColor(...GR); doc.text(hrs(D.when), W - 12, 18.5, { align: 'right' });
  let y = 23;
  if (p.sub) { doc.setFontSize(10); doc.setTextColor(...GR); doc.text(p.sub, 12, 22.5); y = 26; }
  doc.setDrawColor(...INK); doc.setLineWidth(0.6); doc.line(12, y, W - 12, y);
  if (p.tiles !== false) { let x = 12; const ty = y + 5;
    D.chips.forEach(([k, v]) => { doc.setDrawColor(...LN); doc.setLineWidth(0.3); doc.roundedRect(x, ty, 34, 13, 2, 2, 'S');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GR); doc.text(k.toUpperCase(), x + 4, ty + 4.8);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...(C[k] || INK)); doc.text(String(v), x + 4, ty + 10.6); x += 38; });
    y = ty + 19; } else y += 6;
  const cols = orderedCols(p, D).filter(c => colOn(p, c[0]));
  const body = D.rows.map(r => cols.map(c => cellText(r[c[0]], '\n')));
  const AL = { '#': 'center', UOM: 'center', 'System stock': 'right', Expected: 'right', Counted: 'right', Difference: 'right', Result: 'center' };
  const colStyles = {}; cols.forEach((c, i) => { colStyles[i] = { halign: AL[c[0]] || 'left' }; if (c[0] === '#') colStyles[i].cellWidth = 9; if (c[0] === 'Batches (Qty · MFD · Expiry)') colStyles[i].fontSize = fs - 0.7; });
  doc.autoTable({ startY: y, margin: { left: 12, right: 12, bottom: 16 }, tableWidth: W - 24, head: [cols.map(c => c[1])], body, columnStyles: colStyles, rowPageBreak: 'avoid',
    headStyles: { fillColor: [44, 46, 51], textColor: 255, fontStyle: 'bold', fontSize: fs, cellPadding: { top: 2.4, bottom: 2.4, left: 1.8, right: 1.8 }, valign: 'middle' },
    styles: { fontSize: fs, textColor: INK, lineColor: LN, lineWidth: { bottom: 0.2 }, cellPadding: { top: 1.9, bottom: 1.9, left: 1.8, right: 1.8 }, valign: 'middle' },
    alternateRowStyles: { fillColor: [249, 249, 250] },
    didParseCell: d => { if (d.section === 'head') d.cell.styles.halign = AL[cols[d.column.index][0]] || 'left';
      if (d.section !== 'body') return; const k = cols[d.column.index][0], res = D.rows[d.row.index]._res;
      if (k === 'Counted' || k === 'Expected') d.cell.styles.fontStyle = 'bold';
      if (k === 'Difference' || k === 'Result') { d.cell.styles.fontStyle = 'bold'; d.cell.styles.textColor = C[res] || INK; } } });
  if (p.sign || p.mgr) pdfSign(doc, p.sign, p.mgr, meSig(p));
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...GR); doc.text('Page ' + i + ' of ' + n, W - 12, H - 6.5, { align: 'right' }); }
  pdfSave(doc, D.file + '.pdf');
}

/* ---------------- side drawer ---------------- */
function renderDrawer() {
  let el = document.getElementById('drawer'); if (!el) { el = document.createElement('div'); el.id = 'drawer'; document.body.appendChild(el); }
  if (!ui.drawer) { el.innerHTML = ''; return; }
  const item = (a, label, sub, d, v) => '<button class="ditem" data-a="' + a + '"' + (v ? ' data-v="' + v + '"' : '') + '><span class="dic"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg></span><span><b>' + label + '</b><span>' + sub + '</span></span></button>';
  el.innerHTML = '<div class="dbg" data-a="drawerClose"></div><aside class="dpanel" role="dialog" aria-label="Menu"><div class="dhead"><img src="icon.png" alt=""><div><b>JV StoreOps</b><span>Built by ' + esc(S.me.builder || S.me.name || 'JV') + '</span></div></div>' +
    '<div class="dsect">Tools</div>' + (window.XD ? XD(item) : '') +
    item('empOpen', 'Employee Cycle Count', 'Staff count on paper · rounds', '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><path d="M16 6.5h5M16 10h5M17 13.5h4"/>') +
    item('dCount', 'Daily Count Cycle', 'Your count list, physical vs system', '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>') +
    item('zwOpen', 'Zero-stock watch', 'Order-only articles that should be zero', '<circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/>') +
    item('erpOpen', 'ERP Variance Finder', 'RS + HS reports vs Issue screen stock', '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17.2v.3"/>') +
    item('expOpen', 'Expiry Tracker', 'Batches expiring within ' + expDays() + ' days', '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>') +
    item('doneOpen', 'Done list', 'Slips, serials and articles still left', '<path d="M4 12l5 5L20 6"/>') +
    item('newReq', 'Add store request', 'Type a request directly in the app', '<path d="M12 5v14M5 12h14"/>') +
    item('batchReq', 'Batch add requests', 'Many stores at once, or paste from Excel', '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 3v18"/>') +
    item('stockOpen', 'Live stock search', 'Find any item, see needed and free qty', '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>') +
    item('consOpen', 'Store-wise consumption', 'What each store took, by week or month', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>') +
    item('lkOpen', 'Link CUIMS serials', 'Requests issued on CUIMS outside the app', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>') +
    item('vrList', 'Verify on CUIMS', 'Check requests, returns or a whole day', '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>') +
    item('mgOpen', 'Manage data', 'Filter, select many, delete or complete', '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9l2 2 4-4M7 15h10"/>') +
    item('artsOpen', 'Pending articles', 'Edit qty, hold or remove, one or many', '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>') +
    item('dcOpen', 'Data check', 'Find clashes and errors, fix on the spot', '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/>') +
    item('testToggle', S.testMode ? 'Leave Test mode' : 'Test mode', S.testMode ? 'Back to your real data' : 'Try things without touching real data', '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>') +
    item('countLog', 'Count history', 'All past counts and differences', '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>') +
    item('taskLog', 'Task log', 'Daily tasks: done, pending, not done', '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>') +
    '<div class="dsect">Work</div>' +
    item('dUpload', 'Upload', 'Requests, earlier pending, stock', '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>') +
    item('dBulk', 'Edit all requests', 'Slip No, Request No, date, receiver', '<path d="M4 20h4L19 9l-4-4L4 16z"/>') +
    item('dSite', 'Issue CUIMS', 'Your emp ID', '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>') +
    item('dMgr', 'Live stock', 'Manager CUIMS', '<path d="M3 12h4l3 7 4-14 3 7h4"/>') +
    '<div class="dsect">Data</div>' +
    item('dBackup', 'Cloud backups', 'Restore, keep, delete', '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>') +
    item('dData', 'Downloads', 'Excel and PDF reports', '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>') +
    '</aside>';
}

/* ---------------- export preview + settings ---------------- */
const REPORTS = {
  issue: { name: 'Daily Issue Register', pdf: true, landscape: true, dated: 'reg', details: true, sorts: true },
  ret: { name: 'Daily Return Register', pdf: true, landscape: false, dated: 'reg', details: true, sorts: true },
  pending: { name: 'Pending Report', pdf: true, landscape: true, sorts: true },
  requests: { name: 'Requests Register' }, entries: { name: 'Entries Log' }, items: { name: 'Entry Items' },
  empSheet: { name: 'Employee count sheets', pdf: true, landscape: false }, empResult: { name: 'Employee count result', pdf: true, landscape: false },
  stock: { name: 'Stock Now' }, returns: { name: 'Returns (all)' }, search: { name: 'Search Results' }, counts: { name: 'Daily Cycle Count', pdf: true, landscape: true }, ownSheet: { name: 'Paper Count Sheet', pdf: true }, expiry: { name: 'Expiry Tracker', pdf: true, landscape: false }, erp: { name: 'ERP Variance Report', pdf: true, landscape: false }, zwatch: { name: 'Zero-stock Watch', pdf: true, landscape: false }, done: { name: 'Done List', pdf: true, landscape: false }, cons: { name: 'Store-wise Consumption', pdf: true, landscape: false }, verify: { name: 'CUIMS Verification', pdf: true, landscape: false }, verifyItems: { name: 'CUIMS Verification · Articles', pdf: true, landscape: true }, arts: { name: 'Pending Articles', pdf: true, landscape: false }
};
function rptPref(type) {
  S.rp = S.rp || {};
  const R = REPORTS[type];
  const d = { title: R.name, sub: S.me.storeName || '', orient: R.landscape ? 'l' : 'p', font: 'n', details: !!R.details && type === 'ret', sign: true, mgr: S.mgr.on, sort: 'reqdate', cols: {} };
  const p = S.rp[type] = S.rp[type] || {};
  for (const k in d) if (!(k in p)) p[k] = d[k];
  if (type === 'zwatch' && !p.v2) { p.v2 = 1; p.title = 'Zero-stock Watch'; if (!p.sub) p.sub = S.me.storeName || 'Ration Store'; p.orient = 'p'; p.order = []; p.cols = { 'Pending requests': false }; }
  if (type === 'erp' && !p.v4) { p.v4 = 1; p.title = 'ERP Variance Report'; if (!p.sub) p.sub = 'Hostel Mess (GA)'; p.orient = 'p'; p.order = []; p.cols = {}; }
  if (type === 'erp' && !p.v5) { p.v5 = 1; p.sub = 'Ration Store articles'; }
  if (type === 'expiry' && !p.v2) { p.v2 = 1; p.title = 'Expiry Tracker'; if (!p.sub) p.sub = S.me.storeName || 'Ration Store'; }
  if (type === 'empSheet' && !p.v2) { p.v2 = 1; p.title = EMP().title; p.sub = EMP().store; p.orient = 'p'; p.order = []; p.cols = { UOM: false }; p.sign = true; }
  if (type === 'empResult' && !p.v2) { p.v2 = 1; p.title = EMP().title; p.sub = EMP().store; p.orient = 'p'; p.order = []; p.cols = { 'Mfg. Date': false, 'Expiry Date': false }; p.sign = true; p.photos = true; }
  if ((type === 'empSheet' || type === 'empResult') && !('Batch No' in p.cols)) p.cols['Batch No'] = false;
  if (type === 'pending' && !p.pc1) { p.pc1 = 1; p.lay = 'cons'; p.pSort = 'short'; p.pStock = true; p.pStore = true; p.pShort = false; p.pDate = false; p.pSt = 'all'; p.pPick = []; p.orient = 'l'; }
  if (type === 'ownSheet' && !p.v2) { p.v2 = 1; p.title = 'Daily Cycle Count'; p.sub = S.me.storeName || 'Ration Store'; p.orient = 'p'; p.order = []; p.cols = { Expected: false }; p.sign = true; p.bRows = true; p.bNew = true; }
  if (type === 'counts' && !p.v2) { p.v2 = 1; p.title = 'Daily Cycle Count'; p.sub = ''; p.orient = 'l'; p.order = []; p.cols = { 'Counted by': false }; p.rowF = 'all'; p.tiles = true; }
  return p;
}
function sortStores(arr, key, how) { return arr.sort((a, b) => how === 'az' ? String(a[key]).localeCompare(String(b[key])) : byStore(a[key], b[key])); }
/* date range for Issue / Return register PDF and Excel */
function rngGet(type) { ui.rng = ui.rng || {}; const R = ui.rng[type] = ui.rng[type] || { mode: 'day', from: '', to: '' }; if (!R.to) R.to = today(); if (!R.from) R.from = addDays(R.to, -6); if (R.from > R.to) { const t = R.from; R.from = R.to; R.to = t; } return R; }
function rngOn(type) { return (type === 'issue' || type === 'ret') && rngGet(type).mode === 'range'; }
const RNG_Q = [['today', 'Today'], ['yday', 'Yesterday'], ['7', 'Last 7 days'], ['week', 'This week'], ['month', 'This month'], ['lmonth', 'Last month']];
function rngQuick(k) { const t = today(), d = new Date(t + 'T00:00:00'); let f = t, to = t;
  if (k === 'yday') f = to = addDays(t, -1); else if (k === '7') f = addDays(t, -6); else if (k === 'week') f = addDays(t, -((d.getDay() + 6) % 7));
  else if (k === 'month') f = t.slice(0, 8) + '01'; else if (k === 'lmonth') { const m = new Date(d.getFullYear(), d.getMonth(), 0); to = isoOf(m); f = to.slice(0, 8) + '01'; }
  return [f, to]; }
function rngLabel(R) { return R.from === R.to ? fmtLong(R.from) : fmtShort(R.from) + ' – ' + fmtLong(R.to); }
function rngBlock(type) { const R = rngGet(type), on = R.mode === 'range', D = reportDef(type);
  let h = '<div class="card pad col" style="gap:10px"><h3>Dates</h3><div class="seg"><button data-a="rngMode" data-v="' + type + '|day" class="' + (on ? '' : 'on') + '">One day</button><button data-a="rngMode" data-v="' + type + '|range" class="' + (on ? 'on' : '') + '">Date range</button></div>';
  if (!on) h += type === 'issue' ? '<label class="f">Issue date<input type="date" data-flt="reg|id" value="' + esc(fltGet('reg').id || '') + '"></label>' : '<label class="f">Return date<input type="date" data-in="regDate" value="' + esc(ui.reg.date) + '"></label>';
  else { h += '<div class="grid2"><label class="f">From<input type="date" data-rng="' + type + '|from" value="' + esc(R.from) + '" max="' + esc(R.to) + '"></label><label class="f">To<input type="date" data-rng="' + type + '|to" value="' + esc(R.to) + '" min="' + esc(R.from) + '"></label></div>' +
      '<div class="fchips" style="flex-wrap:wrap">' + RNG_Q.map(([k, l]) => { const [f, t] = rngQuick(k); return '<button class="chip' + (f === R.from && t === R.to ? ' on' : '') + '" data-a="rngQ" data-v="' + type + '|' + k + '">' + l + '</button>'; }).join('') + '</div>'; }
  const n = D.rows.length, it = D.rows.reduce((a, r) => a + (Number(r.items) || 0), 0);
  h += '<div class="rngsum"><b>' + (on ? esc(rngLabel(R)) : esc(fmtLong(type === 'issue' ? (fltGet('reg').id || today()) : ui.reg.date))) + '</b><span>' + n + ' ' + (type === 'issue' ? 'request' : 'return') + (n === 1 ? '' : 's') + ' · ' + it + ' item' + (it === 1 ? '' : 's') + (on ? ' · ' + (Math.round((new Date(R.to) - new Date(R.from)) / 864e5) + 1) + ' days' : '') + '</span></div></div>';
  return h; }
function reportDef(type) {
  if (type === 'counts') return countDef();
  if (type === 'empSheet') return empSheetDef();
  if (type === 'ownSheet') return ownSheetDef();
  if (type === 'empResult') return empResultDef();
  const p = rptPref(type), d = ui.reg.date;
  if (type === 'issue') {
    const RG = rngOn('issue') ? rngGet('issue') : null;
    const list = RG ? S.entries.filter(e => { const x = entryDate(e); return x >= RG.from && x <= RG.to; }) : regEntries(), F = fltGet('reg');
    let G = sortBy(issueGroups(list), ['custom', 'az', 'time'].includes(p.sort) ? 'reqdate' : p.sort, g => ({ req: g.req, store: g.store, date: reqDateOfRaw(g.req), size: g.items.length }));
    if (RG) { const dOf = g => list.filter(e => e.items.some(i => (i.req || '') === g.req) || (!g.req && g.slips.some(x => x.slip === e.slip))).map(entryDate).sort(); G.forEach(g => { g.idates = [...new Set(dOf(g))]; }); G = G.slice().sort((a, b) => String(a.idates[0] || '').localeCompare(String(b.idates[0] || ''))); }
    return { cols: [['no', '#']].concat(RG ? [['idate', 'Issue date']] : []).concat([['req', 'Request No'], ['rdate', 'Requisition Requested Date'], ['store', 'Store'], ['to', 'Issued to'], ['slips', 'Slip No'], ['serials', 'Serial No'], ['times', 'Time'], ['items', 'Items'], ['remarks', 'Remarks'], ['by', 'Entered by']]),
      rows: G.map((g, i) => ({ no: i + 1, idate: (g.idates || []).map(fmtShort), req: g.req || '–', rdate: reqDateOf(g.req), store: g.store, to: [...g.to], slips: g.slips.map(x => x.slip), serials: g.slips.map(x => x.serial || '______'), times: g.slips.map(x => x.time), items: g.count || g.items.length, remarks: [...g.remarks].join(', ') || '–', by: [...g.by] })),
      chips: (RG ? [['From', fmtLong(RG.from)], ['To', fmtLong(RG.to)]] : [].concat(F.id ? [['Issue date', fmtLong(F.id)]] : []).concat(F.rd ? [['Request date', fmtLong(F.rd)]] : [])).concat([['Requests', G.length], ['Items', list.reduce((n, e) => n + e.items.length, 0)]]),
      detail: G.map(g => ({ head: (RG && g.idates && g.idates.length ? g.idates.map(fmtShort).join(', ') + '   ·   ' : '') + 'Request ' + (g.req || '–') + '   ·   ' + g.store + '   ·   ' + [...g.to].join(', ') + '   ·   Slips ' + g.slips.map(x => x.slip + (x.serial ? ' #' + x.serial : '')).join(', '),
        cols: ['S.No', 'Slip No', 'Item code', 'Item', 'UOM', 'Qty', 'Item remarks'], rows: g.items.map((x, i) => [i + 1, x.slip, x.code, x.name || itemName(x.code), x.uom || itemUom(x.code), num(x.qty), x.remark || '–']) })),
      file: 'Issue-Register-' + (RG ? RG.from + '_to_' + RG.to : d), sub2: 'Issue · Department · Offline · HOSTEL MESS (GA)' };
  }
  if (type === 'ret') {
    const RG = rngOn('ret') ? rngGet('ret') : null;
    let list = RG ? S.returns.filter(x => x.date >= RG.from && x.date <= RG.to) : S.returns.filter(x => x.date === d);
    list = sortBy(list, ['custom', 'az', 'time'].includes(p.sort) ? 'reqdate' : p.sort, r => ({ req: r.no, store: r.store, date: r.date + ' ' + (r.time || ''), size: r.items.length }));
    return { cols: [['no', '#'], ['rno', 'Return No'], ['store', 'Store'], ['by', 'Returned by'], ['dt', 'Date & time'], ['against', 'Against'], ['serial', 'Serial No'], ['items', 'Items'], ['remarks', 'Remarks'], ['ent', 'Entered by']],
      rows: list.map((r, i) => ({ no: i + 1, rno: r.no, store: r.store, by: [rcvLabel(r.by)].concat(r.byName ? [r.byName] : []), dt: fmtShort(r.date) + ' ' + (r.time || ''), against: r.against, serial: r.serial || '______', items: r.items.length, remarks: r.remarks || '–', ent: [(r.enteredBy || {}).name || ''].concat((r.enteredBy || {}).emp ? [r.enteredBy.emp] : []) })),
      chips: (RG ? [['From', fmtLong(RG.from)], ['To', fmtLong(RG.to)]] : [['Date', fmtLong(d)]]).concat([['Returns', list.length]]).concat([ ['Items', list.reduce((n, r) => n + r.items.length, 0)]]),
      detail: list.map(r => ({ head: (RG ? fmtShort(r.date) + '   ·   ' : '') + r.no + '   ·   ' + r.store + '   ·   Returned by ' + rcvLabel(r.by) + '   ·   Serial ' + (r.serial || '____'), cols: ['S.No', 'Item code', 'Item', 'UOM', 'Qty', 'Item remarks'], rows: r.items.map((x, i) => [i + 1, x.code, x.name || itemName(x.code), x.uom || itemUom(x.code), num(x.qty), x.remark || '–']) })),
      file: 'Return-Register-' + (RG ? RG.from + '_to_' + RG.to : d), sub2: 'Return · Department · Against Issue No 1111' };
  }
  if (type === 'erp') { const run = erpRun((ui.erp || {}).run) || ERP().runs[0], f = (ui.erp || {}).f || 'err', RES = { ok: 'Match', hi: 'Excess', lo: 'Short', nf: 'Not on Issue', nc: 'No item code' };
    const R = run ? erpRows(run).filter(r => erpFOk(f, r)).sort((a, b) => (a.k === 'nf') - (b.k === 'nf') || Math.abs(b.v || 0) - Math.abs(a.v || 0)) : [];
    const rows = R.map((r, i) => ({ '#': i + 1, 'Item code': r.codes, Item: r.name, UOM: r.uom || '', 'Ration Store Stock': num(r.rs), 'Hospitality Store Stock': num(r.hs), 'Issue Screen Stock': r.k === 'nf' || r.k === 'nc' ? '-' : num(r.iss), Variance: r.k === 'nf' || r.k === 'ok' || r.k === 'nc' ? (r.k === 'ok' ? '0' : '-') : (r.v > 0 ? '+' : '-') + num(Math.abs(r.v)), Result: RES[r.k] || '' }));
    return { cols: ['#', 'Item code', 'Item', 'UOM', 'Ration Store Stock', 'Hospitality Store Stock', 'Issue Screen Stock', 'Variance', 'Result'].filter(k => k !== 'Hospitality Store Stock' || erpHasHs(run)).map(k => [k, k]), rows, chips: run ? (() => { const A = erpRows(run); return [['Checked', A.filter(r => r.k !== 'wait').length], ['Match', A.filter(r => r.k === 'ok').length], ['Excess', A.filter(r => r.k === 'hi').length], ['Short', A.filter(r => r.k === 'lo').length], ['Not on Issue', A.filter(r => r.k === 'nf').length]]; })() : [], file: 'ERP-Variance-Ration-Store-' + (run ? isoOf(new Date(run.at)) : today()), sub2: run ? 'FY ' + run.fy + ' · Stock report vs Issue Screen' : '' }; }
  const objRows = type === 'zwatch' ? zwRows().map(r => ({ 'Item code': r.code, Item: r.name, UOM: r.uom || '', 'Stock now': r.qty == null ? 'Not in report' : r.qty, 'Pending qty': r.need, 'Pending requests': r.W.map(l => l.req + ' ' + l.store + ' (' + num(l.qty) + ')'), 'After all issued': r.after == null ? '–' : r.after, Status: r.acked ? 'Checked · ' + num(r.qty) : ZW_TAG[r.k][0], Note: r.w.note || '–' })) : type === 'pending' ? sortBy(rowsPending(), ['custom', 'az', 'time'].includes(p.sort) ? 'reqdate' : p.sort, r => ({ req: r['Request No'], store: r.Store, date: r['_date'] || '' })) : type === 'requests' ? rowsRequests() : type === 'entries' ? rowsEntries() : type === 'items' ? rowsItems() : type === 'stock' ? rowsStock() : type === 'returns' ? rowsReturns() : type === 'search' ? searchRows() : type === 'arts' ? artsList().sort((a, b) => byStore(a.l.store, b.l.store) || String(a.l.req).localeCompare(String(b.l.req), undefined, { numeric: true })).map(({ l, k }) => ({ Store: l.store, 'Request No': l.req, 'Requested on': fmtLong(l.date), Item: itemName(l.code), 'Item code': l.code, Qty: l.qty, UOM: itemUom(l.code), Status: k === 'issue' ? 'Ready' : k === 'later' ? 'Scheduled' : k === 'hold' ? 'On hold' : k === 'missing' ? 'Not in stock' : 'Short' })) : type === 'verifyItems' ? (() => { const R = (S.verifyReports || []).find(r => r.id === ui.vrep) || (S.verifyReports || [])[0] || {}; const out = []; Object.values(R.details || {}).forEach(D => { D.items.forEach(i => out.push({ Serial: D.serial, Slip: D.slip, 'Project Area': D.pa, 'Received by': D.rcv ? rcvLabel(D.rcv) : '', Code: i.code, Item: i.name, 'CUIMS qty': i.qty, 'App qty': i.app == null ? 'not in app' : i.app, Remarks: i.remark || '' })); D.missing.forEach(m => out.push({ Serial: D.serial, Slip: D.slip, 'Project Area': D.pa, 'Received by': D.rcv ? rcvLabel(D.rcv) : '', Code: m.code, Item: itemName(m.code), 'CUIMS qty': 'missing', 'App qty': m.qty, Remarks: '' })); }); return out; })() : type === 'verify' ? (((S.verifyReports || []).find(r => r.id === ui.vrep) || (S.verifyReports || [])[0] || { findings: [] }).findings.map(f => ({ Entry: f.label || (f.serial ? 'Serial ' + f.serial : ''), Result: { ok: 'All good', notFound: 'Not found on CUIMS', serial: 'Serial missing in app', multi: 'Slip used more than once', store: 'Store differs', rcv: 'Receiver differs', type: 'Not a return', missing: 'Missing on CUIMS', qty: 'Qty differs', remark: 'Remark differs', extra: 'Extra on CUIMS', notInApp: 'On CUIMS, not in app' }[f.kind] || f.kind, Item: f.code ? itemName(f.code) + ' (' + f.code + ')' : '', App: f.app != null ? String(f.app) : (f.qty != null ? String(f.qty) : ''), CUIMS: f.cuims != null ? String(f.cuims) : (f.val || f.serial || ''), Status: f.fixed ? 'Fixed in app' : (f.kind === 'ok' ? '' : 'Open') }))) : type === 'cons' ? consRows() : type === 'done' ? doneRows() : type === 'expiry' ? expiryRows().filter(r => r.left <= expDays()).map(r => ({ Item: r.name, Code: r.code, 'Batch No': r.bno || '–', Qty: r.qty, UOM: r.uom, MFD: r.mfd ? fmtLong(r.mfd) : '', Expiry: fmtLong(r.exp), 'Days left': r.left, Status: r.left < 0 ? 'Expired' : r.left <= 15 ? 'Within 15 days' : 'Within ' + expDays() + ' days', 'Counted on': fmtLong(r.countDate) })) : type === 'counts' ? countRows((S.counts || []).filter(c => !ui.countExportId || String(c.id) === String(ui.countExportId))) : [];
  const keys = objRows.length ? Object.keys(objRows[0]) : [];
  const chips = type === 'pending' ? [['Date', fmtLong(today())], ['Stores', new Set(objRows.map(r => r.Store)).size], ['Articles', objRows.length]] : [['Date', fmtLong(today())], ['Rows', objRows.length]];
  return { cols: keys.map(k => [k, k]), rows: objRows, chips, file: REPORTS[type].name.replace(/[^A-Za-z]+/g, '-') + '-' + today(), sub2: '' };
}
function reqDateOfRaw(req) { const l = S.lines.find(x => x.req === req); return l ? l.date : ''; }
function reqDateOf(req) {
  if (!req) return '–';
  const ds = [...new Set(S.lines.filter(l => l.req === req).map(l => l.date))].sort();
  return ds.length ? ds.map(fmtLong) : '–';
}
function searchRows() { const rows = []; searchRecords().forEach(x => x.items.forEach(i => rows.push({ Type: x.type, Date: x.date ? fmtLong(x.date) : '', Time: x.time || '', 'Slip / Return No': x.no, 'Serial No': x.serial, Store: x.store, 'Issued to / Returned by': x.who, 'Request / Against': x.reqs, 'Item code': i.code, Item: i.name || itemName(i.code), Qty: Number(i.qty), UOM: i.uom || '', 'Item remark': i.remark || '', 'Entered by': x.by.name || '', 'Emp code': x.by.emp || '' }))); return rows; }
function colOn(p, k) { return p.cols[k] !== false; }
function orderedCols(p, D) { const r = orderedCols0(p, D), rn = p.ren || {}; return r.map(c => rn[c[0]] && rn[c[0]].pdf && rn[c[0]].n ? [c[0], rn[c[0]].n] : c); }
function orderedCols0(p, D) { let o = p.order || []; if (o.length && D.cols.some(c => !o.includes(c[0]))) { o = o.slice(); D.cols.forEach((c, i) => { if (o.includes(c[0])) return; const pv = i ? D.cols[i - 1][0] : null; o.splice(pv && o.includes(pv) ? o.indexOf(pv) + 1 : o.length, 0, c[0]); }); } return D.cols.slice().sort((a, b) => { const i = o.indexOf(a[0]), j = o.indexOf(b[0]); return (i < 0 ? 999 + D.cols.indexOf(a) : i) - (j < 0 ? 999 + D.cols.indexOf(b) : j); }); }
function cellText(v, sep) { return Array.isArray(v) ? v.join(sep) : v == null ? '' : String(v); }
function openExport(type) { rptPref(type); ui.sheet = { kind: 'export', type }; renderSheet(); }
function shExport() {
  const type = ui.sheet.type, R = REPORTS[type], p = rptPref(type), D = reportDef(type);
  const all = orderedCols(p, D), cols = all.filter(c => colOn(p, c[0]));
  let h = '<div class="row"><h2>' + esc(R.name) + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  const fmt = R.pdf ? (ui.sheet.fmt || 'pdf') : 'xl';
  h += '<div class="note">Your choices are saved for next time.</div>';
  if (R.pdf) h += '<div class="seg">' + [['pdf', 'PDF'], ['xl', 'Excel']].map(([k, l]) => '<button data-a="xFmt" data-v="' + k + '" class="' + (fmt === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  if (fmt === 'pdf') h += '<div class="card pad col"><h3>Basics</h3><label class="f">Title<input type="text" data-rp="title" value="' + esc(p.title) + '"></label><label class="f">Subtitle (store name)<input type="text" data-rp="sub" value="' + esc(p.sub) + '"></label>' +

    (R.sorts ? '<label class="f">Order</label>' + pickBtn('rpSort', { title: 'Order', full: true, opts: SORT_OPTS, val: p.sort, set: v => { p.sort = v; save(true); renderSheet(); } }) : '') + '</div>';
  if (fmt === 'xl' && R.sorts) h += '<div class="card pad col"><label class="f">Order</label>' + pickBtn('rpSort', { title: 'Order', full: true, opts: SORT_OPTS, val: p.sort, set: v => { p.sort = v; save(true); renderSheet(); } }) + '</div>';
  if (type === 'issue' || type === 'ret') h += rngBlock(type);
  if (type === 'pending' && fmt === 'pdf') { const lay = p.lay || 'list', P = pendConsData(), ck = (k, l, sub) => '<label class="chk"><input type="checkbox" data-a="rpTog" data-k="' + k + '"' + (p[k] ? ' checked' : '') + '> <span>' + l + (sub ? '<small class="note" style="display:block">' + sub + '</small>' : '') + '</span></label>';
    h += '<div class="card pad col" style="gap:8px"><h3>Layout</h3>' + [['list', 'Request list', 'One line per request article (as before)'], ['cons', 'Consolidated by article', 'One row per article · total + every Request No, store, qty'], ['grid', 'Article × Request grid', 'Articles down, requests across, qty in cells'], ['both', 'Both: consolidated + grid', 'Consolidated first, then the grid']].map(([k, l, d]) => '<button class="laybtn' + (lay === k ? ' on' : '') + '" data-a="rpSet" data-k="lay" data-v="' + k + '"><b>' + l + '</b><small>' + d + '</small></button>').join('') + '</div>';
    if (lay !== 'list') {
      h += '<div class="card pad col" style="gap:8px"><div class="row"><h3>What to show</h3><span class="note">' + P.arts.length + ' articles · ' + P.reqs.length + ' requests</span></div><label class="f">Order</label><div class="seg">' + [['short', 'Most short first'], ['most', 'Most pending'], ['az', 'A–Z']].map(([k, l]) => '<button data-a="rpSet" data-k="pSort" data-v="' + k + '" class="' + ((p.pSort || 'short') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
        ck('pStock', 'Stock now + After all issued', 'Red when stock is not enough') + ck('pStore', 'Store name with each Request No') + ck('pShort', 'Only articles short of stock', P.short + ' of ' + (p.pShort ? P.short : P.arts.length) + ' articles are short') + ck('pDate', 'Request date with each Request No') +
        '<label class="f">Stores</label><div class="seg">' + [['all', 'All stores'], ['pick', 'Pick stores']].map(([k, l]) => '<button data-a="rpSet" data-k="pSt" data-v="' + k + '" class="' + ((p.pSt || 'all') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
        (p.pSt === 'pick' ? '<div class="fchips" style="flex-wrap:wrap">' + P.allSt.map(st => '<button class="chip' + ((p.pPick || []).includes(st) ? ' on' : '') + '" data-a="pcPick" data-v="' + esc(st) + '">' + esc(twNick(st)) + '</button>').join('') + '</div>' + ((p.pPick || []).length ? '' : '<div class="note">No store picked, so all stores are printed.</div>') : '') + '</div>';
      h += catCard('pending', P.codesAll);
      h += '<div class="card pad col"><h3>Page</h3><div class="seg">' + [['s', 'Small text'], ['n', 'Normal'], ['b', 'Large text']].map(([v, l]) => '<button data-a="rpSet" data-k="font" data-v="' + v + '" class="' + (p.font === v ? 'on' : '') + '">' + l + '</button>').join('') + '</div><div class="note">Always A4 landscape, so more requests fit.</div></div>';
      return h + '<button class="btn main full" data-a="pvOpen"' + (P.arts.length ? '' : ' disabled') + '>Done & show preview</button><button class="btn full" data-a="xFmt" data-v="xl">Excel options and download</button>'; } }
  if (R.pdf && fmt === 'pdf') {
    h += '<div class="card pad col"><h3>Page</h3><div class="seg">' + [['p', 'A4 Portrait'], ['l', 'A4 Landscape']].map(([v, l]) => '<button data-a="rpSet" data-k="orient" data-v="' + v + '" class="' + (p.orient === v ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
      '<div class="seg">' + [['s', 'Small text'], ['n', 'Normal'], ['b', 'Large text']].map(([v, l]) => '<button data-a="rpSet" data-k="font" data-v="' + v + '" class="' + (p.font === v ? 'on' : '') + '">' + l + '</button>').join('') + '</div>' +
      (R.details ? '<label class="chk"><input type="checkbox" data-a="rpTog" data-k="details"' + (p.details ? ' checked' : '') + '> Print item details under each ' + (type === 'issue' ? 'request' : 'return') + '</label>' : '') +
      '<label class="chk"><input type="checkbox" data-a="rpTog" data-k="sign"' + (p.sign ? ' checked' : '') + '> ' + (type === 'ownSheet' ? 'Signature boxes (Counted by + Checked by)' : 'My signature box (' + (type === 'empSheet' || type === 'empResult' ? 'Received & reported by' : 'Prepared & checked by') + ')') + '</label>' +
      (p.sign ? '<label class="chk" style="margin-left:26px"><input type="checkbox" data-a="rpTog" data-k="dsign"' + (p.dsign && S.me.signImg ? ' checked' : '') + '> Digitally sign my box' + (type === 'empSheet' || type === 'empResult' ? ' (only mine, not employees)' : '') + '</label>' +
        (p.dsign && S.me.signImg ? '<div style="margin-left:26px;background:#FAF9F6;border:1px solid #E8E5DF;border-radius:14px;padding:8px 12px;display:flex;justify-content:flex-start"><img src="' + S.me.signImg + '" style="max-height:44px;max-width:70%"></div>' : '') +
        (!S.me.signImg ? '<div class="note" style="margin-left:26px">No signature saved yet. <button class="btn sm ghost" data-a="signDraw" style="min-height:30px;padding:0 10px">Add my signature</button></div>' : '') : '') +
      '<label class="chk"><input type="checkbox" data-a="rpTog" data-k="mgr"' + (p.mgr ? ' checked' : '') + '> Manager signature box</label></div>';
  }
  if (type === 'counts' || type === 'empResult') {
    const m = resInc(p), ks = RES_K.filter(k => k !== 'Not counted' || D.all.some(r => r._res === k)), cl = { Match: 'ok', Excess: 'bl', Short: 'no', 'Not counted': '' };
    h += '<div class="card pad col" style="gap:10px"><div class="row"><h3>Results to include</h3><span class="note">' + D.rows.length + ' of ' + D.all.length + ' in the file</span></div><div class="note">Tick any mix. Same for PDF and Excel. Saved for next time.</div>' +
      '<div class="resg">' + ks.map(k => { const n = D.all.filter(r => r._res === k).length, on = resOk(p, k); return '<button class="resb' + (on ? ' on ' + cl[k] : '') + '" data-a="rpInc" data-v="' + k + '"><span class="zwck' + (on ? ' on' : '') + '">' + (on ? '' + ICK + '' : '') + '</span><span><b>' + k + '</b><em>' + n + ' article' + (n === 1 ? '' : 's') + '</em></span></button>'; }).join('') + '</div>' +
      '<div class="wrap" style="gap:6px"><button class="btn sm" data-a="rpIncSet" data-v="all">All results</button><button class="btn sm" data-a="rpIncSet" data-v="diff">Only differences</button><button class="btn sm" data-a="rpIncSet" data-v="short">Only short</button></div></div>';
  }
  if (type === 'ownSheet') {
    const nb = D.rows.filter(r => r._t === 'b').length, na = D.rows.filter(r => r._t === 'm').length;
    h += '<div class="card pad col" style="gap:6px"><h3>Print on the sheet</h3><span class="note">' + na + ' article' + (na === 1 ? '' : 's') + (nb ? ' · ' + nb + ' batch rows' : '') + '</span><div class="note">System stock and Expected are in the column list below.</div>' +
      '<label class="chk"><input type="checkbox" data-a="rpTog" data-k="bRows"' + (p.bRows !== false ? ' checked' : '') + '> Batch rows from last count</label><div class="note" style="margin:-6px 0 0 30px">Batch No, MFD and Expiry printed. Qty left blank.</div>' +
      (p.bRows !== false ? '<label class="chk" style="margin-left:26px"><input type="checkbox" data-a="rpTog" data-k="bNew"' + (p.bNew !== false ? ' checked' : '') + '> One blank "new batch" row under articles with batches</label>' : '') + '</div>' + catCard('ownSheet', D.codesAll);
  }
  if (type === 'empSheet' || type === 'empResult') {
    const off = ui.sheet.rowOff = ui.sheet.rowOff || {}, ppl = type === 'empSheet' ? (D.x ? D.x.people : []) : (D.x ? D.x.people : [{ name: '' }]);
    h += '<div class="card pad col" style="gap:10px"><div class="row"><h3>Rows</h3><span class="note">' + D.rows.length + ' of ' + D.all.length + ' articles printed</span></div>' +
      '<div class="grid2"><button class="btn sm" data-a="rpRowAll" data-v="on">Select all</button><button class="btn sm" data-a="rpRowAll" data-v="off">Clear all</button></div>' +
      '<div style="max-height:40vh;overflow-y:auto;border:1px solid #EEECF3;border-radius:16px">' + ppl.map((q, pi) => { const R = D.all.filter(r => r._p === pi && (type !== 'empResult' || resOk(p, r._res))); if (!R.length) return '';
        return (q.name ? '<div class="note" style="padding:8px 14px;background:#F1EEFB;font-weight:700;color:#141414">' + esc(q.name) + '</div>' : '') + R.map(r => '<button class="stkrow" data-a="rpRow" data-v="' + esc(r._k) + '"><span class="zwck' + (off[r._k] ? '' : ' on') + '">' + (off[r._k] ? '' : '' + ICK + '') + '</span><span class="sn"><b>' + esc(r._lab) + '</b><span class="mono">' + esc(r._sub) + '</span></span></button>').join(''); }).join('') + '</div>' +
      (type === 'empResult' ? '<label class="chk"><input type="checkbox" data-a="rpTog" data-k="photos"' + (p.photos !== false ? ' checked' : '') + '> Add the original signed sheet photos at the end</label>' : '') + '</div>';
  }
  if (type === 'counts') {
    const off = ui.sheet.rowOff = ui.sheet.rowOff || {}, inF = D.all.filter(r => resOk(p, r._res));
    h += '<div class="card pad col" style="gap:10px"><div class="row"><h3>Rows</h3><span class="note">' + D.rows.length + ' of ' + D.all.length + ' articles printed</span></div>' +
      '<div class="grid2"><button class="btn sm" data-a="rpRowAll" data-v="on">Select all</button><button class="btn sm" data-a="rpRowAll" data-v="off">Clear all</button></div>' +
      '<div style="max-height:40vh;overflow-y:auto;border:1px solid #EEECF3;border-radius:16px">' + (inF.length ? inF.map(r => '<button class="stkrow" data-a="rpRow" data-v="' + esc(r._k) + '"><span class="zwck' + (off[r._k] ? '' : ' on') + '">' + (off[r._k] ? '' : '' + ICK + '') + '</span><span class="sn"><b>' + esc(r.Item) + '</b><span class="mono">' + esc(r['Item code']) + (D.one ? '' : ' · ' + esc(r.Count)) + '</span></span>' + pill(r._res + (r.Difference ? ' ' + r.Difference : ''), r._res === 'Match' ? 'c-ok' : r._res === 'Excess' ? 'c-in' : r._res === 'Short' ? 'c-no' : 'c-gy') + '</button>').join('') : '<div class="pad note">No articles in this filter.</div>') + '</div>' +
      '<label class="chk"><input type="checkbox" data-a="rpTog" data-k="tiles"' + (p.tiles !== false ? ' checked' : '') + '> Totals boxes (Articles, Match, Excess, Short)</label></div>';
  }
  if (fmt === 'xl') return h + shExcel(type);
  h += '<div class="card" style="overflow:hidden"><div class="pad row"><h3>Columns and order</h3><span class="note">' + cols.length + ' of ' + D.cols.length + ' printed</span></div>' +
    all.map(([k, l], i) => '<div class="line" style="flex-direction:row;align-items:center;gap:8px;padding:8px 14px"><label class="chk" style="min-height:40px;font-size:14.5px;flex:1"><input type="checkbox" data-a="rpCol" data-k="' + esc(k) + '"' + (colOn(p, k) ? ' checked' : '') + '> ' + esc(l) + '</label>' +
      '<button class="xbtn" data-a="rpMove" data-k="' + esc(k) + '" data-d="-1"' + (i ? '' : ' disabled') + ' aria-label="Move up">' + ico('up', 18) + '</button><button class="xbtn" data-a="rpMove" data-k="' + esc(k) + '" data-d="1"' + (i < all.length - 1 ? '' : ' disabled') + ' aria-label="Move down">' + ico('down', 18) + '</button></div>').join('') + '</div>';
  const okP = D.rows.length && cols.length ? '' : ' disabled';
  if (R.pdf) h += '<button class="btn main full" data-a="pvOpen"' + okP + '>Done & show preview</button>';
  h += '<button class="btn full" data-a="xFmt" data-v="xl">Excel options and download</button>';
  return h;
}
function rpPdf(type, mode) { loader(true, mode === 'print' ? 'Making the print PDF' : 'Making your PDF');
  setTimeout(() => { PDFMODE = mode === 'print' ? 'print' : 'share'; let r; try { r = rpPdf2(type); } catch (e) { PDFMODE = 'share'; loader(false); throw e; } Promise.resolve(r).finally(() => { PDFMODE = 'share'; loader(false); }); }, 60); }
let PDFJS = null;
function pdfjsLoad() { if (PDFJS) return PDFJS; const V = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  PDFJS = new Promise((ok, no) => { if (window.pdfjsLib) return ok(window.pdfjsLib); const sc = document.createElement('script'); sc.src = V + 'pdf.min.js';
    sc.onload = () => { try { window.pdfjsLib.GlobalWorkerOptions.workerSrc = V + 'pdf.worker.min.js'; ok(window.pdfjsLib); } catch (e) { PDFJS = null; sc.remove(); no(e); } }; sc.onerror = () => { PDFJS = null; sc.remove(); no(new Error('load')); }; document.head.appendChild(sc); });
  return PDFJS; }
function pdfMake(type, mode) { return new Promise((ok, no) => { PDFMODE = mode === 'print' ? 'print' : 'share'; PDFCAP = d => ok(d); const t = setTimeout(() => { PDFCAP = null; no(new Error('timeout')); }, 30000);
  let r; try { r = rpPdf2(type); } catch (e) { PDFCAP = null; PDFMODE = 'share'; clearTimeout(t); return no(e); } Promise.resolve(r).then(() => { if (PDFCAP) { PDFCAP = null; no(new Error('nopdf')); } }).finally(() => { PDFMODE = 'share'; clearTimeout(t); }); }); }
async function pvRender() { const sh = ui.sheet; if (!sh || sh.kind !== 'pdfPrev') return; const tok = sh.tok = (sh.tok || 0) + 1, box = () => document.getElementById('pvPages');
  const put = h => { const b = box(); if (b && ui.sheet === sh && sh.tok === tok) b.innerHTML = h; };
  put('<div class="pvmsg">Making the preview…</div>');
  try { const doc = await pdfMake(sh.type, sh.mode); const lib = await pdfjsLoad(); const pdf = await lib.getDocument({ data: new Uint8Array(doc.output('arraybuffer')) }).promise;
    sh.pages = pdf.numPages; const imgs = [];
    for (let i = 1; i <= pdf.numPages; i++) { const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 2.4 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; imgs.push('<img src="' + cv.toDataURL('image/jpeg', 0.85) + '" alt="Page ' + i + '">'); if (ui.sheet !== sh || sh.tok !== tok) return; }
    put(imgs.join('')); pvApply(); const n = document.getElementById('pvN'); if (n) n.textContent = pdf.numPages + (pdf.numPages === 1 ? ' page' : ' pages');
  } catch (e) { put('<div class="pvmsg">Preview needs internet the first time (to load the PDF viewer). Your PDF itself works offline: tap ' + (sh.mode === 'print' ? 'Print PDF' : 'Share PDF') + ' below.</div>'); } }
function pvApply(keep) { const sh = ui.sheet, b = document.getElementById('pvPages'); if (!sh || !b) return; const z = sh.zoom = Math.min(4, Math.max(1, sh.zoom || 1));
  const cx = keep ? (b.scrollLeft + b.clientWidth / 2) / (b.scrollWidth || 1) : 0.5, cy = keep ? (b.scrollTop + b.clientHeight / 2) / (b.scrollHeight || 1) : 0;
  b.classList.toggle('zoomed', z > 1); b.querySelectorAll('img').forEach(im => { im.style.width = (z * 100) + '%'; });
  if (keep) { b.scrollLeft = cx * b.scrollWidth - b.clientWidth / 2; b.scrollTop = cy * b.scrollHeight - b.clientHeight / 2; }
  const l = document.getElementById('pvZ'); if (l) l.textContent = Math.round(z * 100) + '%'; }
function pvGestures() { const b = document.getElementById('pvPages'); if (!b || b._g) return; b._g = 1; let d0 = 0, z0 = 1, lastTap = 0;
  const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  b.addEventListener('touchstart', e => { if (e.touches.length === 2) { d0 = dist(e.touches); z0 = ui.sheet.zoom || 1; }
    else if (e.touches.length === 1) { const n = Date.now(); if (n - lastTap < 300) { ui.sheet.zoom = (ui.sheet.zoom || 1) > 1 ? 1 : 2.5; pvApply(true); e.preventDefault(); } lastTap = n; } }, { passive: false });
  b.addEventListener('touchmove', e => { if (e.touches.length === 2 && d0) { e.preventDefault(); ui.sheet.zoom = z0 * dist(e.touches) / d0; pvApply(true); } }, { passive: false });
  b.addEventListener('touchend', () => { if (d0) d0 = 0; });
  b.addEventListener('dblclick', () => { ui.sheet.zoom = (ui.sheet.zoom || 1) > 1 ? 1 : 2.5; pvApply(true); }); }
function shPdfPrev() { const sh = ui.sheet, R = REPORTS[sh.type] || {};
  return '<div class="row"><h2>' + esc(rptPref(sh.type).title || R.name || 'Report') + '</h2><button class="btn sm ghost" data-a="pvBack">Edit</button></div>' +
    '<div class="pvh"><b>Preview</b><span id="pvN">' + (sh.pages ? sh.pages + (sh.pages === 1 ? ' page' : ' pages') : '') + '</span></div>' +
    '<div class="pvwrap"><div class="pv" id="pvPages"></div><div class="pvz"><button data-a="pvZoom" data-v="-1" aria-label="Zoom out">−</button><span id="pvZ">' + Math.round((sh.zoom || 1) * 100) + '%</span><button data-a="pvZoom" data-v="1" aria-label="Zoom in">+</button><button data-a="pvZoom" data-v="0" class="fit">Fit</button></div></div>' +
    '<div class="grid2"><button class="btn main stk" data-a="rpPdf" data-v="share">Share digitally<small class="bsub">Colour PDF</small></button><button class="btn main stk" data-a="rpPdf" data-v="print">Print<small class="bsub">Black & white PDF</small></button></div>'; }
function rpPdf2(type) {
  const p = rptPref(type), D = reportDef(type), R = REPORTS[type];
  if (type === 'counts') return countPdf2(p, D);
  if (type === 'expiry') return expiryPdf2(p, D);
  if (type === 'zwatch') return zwPdf2(p, D);
  if (type === 'erp') return erpPdf2(p, D);
  if (type === 'empSheet') return empSheetPdf(p, D);
  if (type === 'ownSheet') return ownSheetPdf(p, D);
  if (type === 'pending' && p.lay && p.lay !== 'list') return pendConsPdf(p);
  if (type === 'empResult') return empResultPdf(p, D);
  const doc = pdfDoc(p.orient === 'l'); if (!doc) return;
  const fs = p.font === 's' ? 7.5 : p.font === 'b' ? 10 : 8.5;
  const cols = orderedCols(p, D).filter(c => colOn(p, c[0]));
  cleanHead(doc, rngOn(type) ? p.title.replace(/^Daily\s+/i, '') : p.title, [p.sub, D.sub2].filter(Boolean).join(' · '), new Date().toISOString());
  const y0 = D.chips && D.chips.length ? cleanTiles(doc, 29, D.chips) : 30;
  const st = { margin: { left: 12, right: 12, bottom: 16 }, headStyles: { fillColor: [44, 46, 51], textColor: 255, fontStyle: 'bold', fontSize: fs, cellPadding: { top: 2.4, bottom: 2.4, left: 1.8, right: 1.8 }, valign: 'middle' },
    styles: { fontSize: fs, textColor: INK, lineColor: [214, 214, 219], lineWidth: { bottom: 0.2 }, cellPadding: { top: 2, bottom: 2, left: 1.8, right: 1.8 }, valign: 'middle' }, alternateRowStyles: { fillColor: [249, 249, 250] } };
  const WGT = { no: 3.5, idate: 8, req: 8.5, rdate: 11, store: 15, to: 22, slips: 9, serials: 8, times: 6.5, items: 6, remarks: 12, by: 14, rno: 10, dt: 13, against: 8, serial: 8, ent: 14 };
  const avail = doc.internal.pageSize.getWidth() - 24, known = cols.every(c => WGT[c[0]]), sumW = cols.reduce((n, c) => n + (WGT[c[0]] || 0), 0);
  const colStyles = {}; if (known) cols.forEach((c, i) => { colStyles[i] = { cellWidth: avail * WGT[c[0]] / sumW }; if (/^(no|items|times)$/.test(c[0])) colStyles[i].halign = 'center'; });
  const meEmp = String(S.me.emp || '').toUpperCase();
  const body = D.rows.map(r => cols.map(c => c[0] === 'by' || c[0] === 'ent' ? cellText(r[c[0]], '\n').replace(/\s*\((GA\d+)\)/gi, (m, g) => g.toUpperCase() === meEmp ? '' : '\n' + g) : cellText(r[c[0]], '\n')));
  const itemsIdx = cols.findIndex(c => c[0] === 'items'), foot = itemsIdx >= 0 ? [cols.map((c, i) => i === 0 ? { content: 'Total', colSpan: itemsIdx, styles: { halign: 'right' } } : i === itemsIdx ? String(D.rows.reduce((n, r) => n + (Number(r.items) || 0), 0)) : i < itemsIdx ? null : '').filter(x => x !== null)] : undefined;
  doc.autoTable(Object.assign({}, st, { startY: y0, tableWidth: avail, columnStyles: colStyles, pageBreak: 'auto', rowPageBreak: 'avoid', showFoot: 'lastPage', foot, footStyles: { fillColor: [241, 241, 244], textColor: INK, fontStyle: 'bold', fontSize: fs, lineWidth: 0 }, head: [cols.map(c => c[1])], body,
    didParseCell: d => { if (d.section === 'body') { const k = cols[d.column.index][0]; if (/req|store|Store|Request/.test(k)) d.cell.styles.fontStyle = 'bold'; if (/slips|Slip/.test(k)) d.cell.styles.textColor = [30, 58, 138]; if (/serial|Serial/.test(k)) d.cell.styles.textColor = [11, 94, 61]; } } }));
  if (p.details && D.detail) D.detail.forEach(b => {
    doc.autoTable(Object.assign({}, st, { startY: doc.lastAutoTable.finalY + 6, rowPageBreak: 'avoid', head: [[{ content: b.head, colSpan: b.cols.length, styles: { fillColor: [241, 238, 251], textColor: INK, fontStyle: 'bold' } }], b.cols], body: b.rows }));
  });
  if (p.sign || p.mgr) pdfSign(doc, p.sign, p.mgr, meSig(p));
  cleanFoot(doc); pdfSave(doc, D.file + '.pdf');
}
// Excel, entry wise: one row for every article of every slip / return
function entryWiseRows(type) {
  if (type === 'issue') { const RG = rngOn('issue') ? rngGet('issue') : null;
    const list = (RG ? S.entries.filter(e => { const x = entryDate(e); return x >= RG.from && x <= RG.to; }) : regEntries()).slice().sort((a, b) => entryDate(a).localeCompare(entryDate(b)) || entryTime(a).localeCompare(entryTime(b)) || String(a.slip).localeCompare(String(b.slip), undefined, { numeric: true }));
    const out = []; list.forEach(e => (e.items || []).forEach(i => out.push({ 'S.No': out.length + 1, 'Issue date': fmtShort(entryDate(e)), Time: entryTime(e), 'Slip No': e.slip || '', 'Serial No': e.serial || '', 'Request No': i.req || '', 'Requisition date': i.req ? reqDateOf(i.req) : '', Store: e.store || '', 'Issued to': (rcvLabel(e.rcv) + (e.rname ? ' ' + e.rname : '')).trim(), 'Item code': i.code, Item: i.name || itemName(i.code), UOM: i.uom || itemUom(i.code), Qty: Number(i.qty) || 0, 'Item remarks': i.remark || '', 'Entered by': (e.by || {}).name || '' })));
    return out; }
  const RG = rngOn('ret') ? rngGet('ret') : null, d = ui.reg.date;
  const list = (RG ? S.returns.filter(x => x.date >= RG.from && x.date <= RG.to) : S.returns.filter(x => x.date === d)).slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.time || '').localeCompare(String(b.time || '')));
  const out = []; list.forEach(r => (r.items || []).forEach(i => out.push({ 'S.No': out.length + 1, 'Return date': fmtShort(r.date), Time: r.time || '', 'Return No': r.no || '', Store: r.store || '', 'Returned by': (rcvLabel(r.by) + (r.byName ? ' ' + r.byName : '')).trim(), Against: r.against || '', 'Serial No': r.serial || '', 'Item code': i.code, Item: i.name || itemName(i.code), UOM: i.uom || itemUom(i.code), Qty: Number(i.qty) || 0, 'Item remarks': i.remark || '', Remarks: r.remarks || '', 'Entered by': (r.enteredBy || {}).name || '' })));
  return out;
}
const XL_MODES = [['sum', 'Summary'], ['entry', 'Entry wise'], ['both', 'Both']];
function rpXlsx(type) { loader(true, 'Making your Excel file'); setTimeout(() => { try { rpXlsx2(type); } finally { loader(false); } }, 60); }
function rpXlsx2(type) {
  const p = rptPref(type), D = reportDef(type), R = REPORTS[type], main = xlReport(type), st = REPORTS[type].name.replace(/^Daily\s+/, '').slice(0, 30);
  const xm = (type === 'issue' || type === 'ret') ? (p.xl || 'sum') : 'sum', sub = S.me.storeName || '';
  if (xm === 'entry' || xm === 'both') { const ew = entryWiseRows(type), nm = type === 'issue' ? 'Issue entries' : 'Return entries', es = xlPlainSheet(nm, ew, { title: (p.xt || p.title.replace(/^Daily\s+/i, '')) + ' · entry wise', sub: p.xs || sub, landscape: true });
    if (xm === 'entry') return xlSave([es], D.file.replace('-Register-', '-Entries-') + '.xlsx');
    main.name = st; return xlSave([main, es], D.file + '.xlsx'); }
  const sheets = [main]; main.name = st;
  if (p.details && D.detail && D.detail.length) { const dr = []; D.detail.forEach(b => b.rows.forEach(x => { const o = { Group: b.head }; b.cols.forEach((c, i) => o[c] = x[i]); dr.push(o); })); sheets.push(xlPlainSheet('Item details', dr, { title: 'Item details', sub })); }
  xlSave(sheets, D.file + '.xlsx');
}

/* ---------------- Google Sheet sync ---------------- */
/* keep the cloud upload under Google's size limit: big rebuildable parts are left out, your phone keeps everything */
function syncBig() { try { return Object.keys(S).map(k => [k, JSON.stringify(S[k] || '').length]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => k + ' ' + Math.round(n / 1048576 * 10) / 10 + ' MB').join(', '); } catch (e) { return ''; } }
function syncSlim(src) { const o = Object.assign({}, src); if (o.erp && o.erp.runs) o.erp = Object.assign({}, o.erp, { runs: o.erp.runs.slice(0, 2) });
  Object.keys(o).forEach(k => { if (['sync', 'uiPrefs'].includes(k)) return; try { if (JSON.stringify(o[k] || '').length > 12 * 1048576 && !['lines', 'entries', 'returns', 'counts', 'ws', 'stores', 'me', 'r2', 'emp'].includes(k)) o[k] = undefined; } catch (e) {} }); return o; }
async function syncNow(quiet, kind, note) {
  if (!S.sync.url) return;
  if (S.testMode) { if (!quiet) toast('Test mode: cloud backup is paused.'); return; }
  if (syncBusy) { if (!quiet) toast('Already uploading · ' + syncProg().pct + '%. You can keep working.'); return; }
  if (quiet && S.sync.at && !S.sync.dirtyForce) { const hh = syncHash(); if (hh && hh === S.sync.lastHash) { S.sync.dirty = false; S.sync.firstDirty = 0; S.sync.retryAt = 0; syncErr = ''; paintSync(); return; } }
  syncBusy = true; SYNCP = { phase: 'Preparing', t0: Date.now(), est: S.sync.lastMs || 8000 }; paintSync();
  if (!quiet) toast('Uploading in the background. You can keep working.');
  await new Promise(r => setTimeout(r, 30));
  let body = '';
  try {
    flushLocal();
    const LIM = 24 * 1024 * 1024; let lvl = 0, withAll, payload;
    for (;;) {
    withAll = lvl < 1 && !!(allOn() && ALL_OK && S.stockAllN && S.sync.allAt !== S.stockAllN + '|' + S.stockAt);
    const bk = withAll ? Object.assign({}, S, { _stockAll: ALL }) : lvl >= 3 ? syncSlim(S) : S;
    payload = { action: 'sync', kind: kind || 'auto', note: note || '', counts: { requests: requests().length, articles: S.lines.length, entries: S.entries.length, returns: S.returns.length }, at: new Date().toISOString(), by: meTag(),
      tabs: lvl >= 2 ? { 'Pending': rowsPending(), 'Stores': Object.entries(S.stores).map(([st, v]) => ({ Store: st, Receiver: v.rcv ? rcvLabel(v.rcv) : '', Name: v.rname || '' })) } : { 'Requests': rowsRequests(), 'Request lines': rowsAllLines(), 'Entries': rowsEntries(), 'Entry items': rowsItems(), 'Pending': rowsPending(), 'Returns': rowsReturns(), 'Stock': rowsStock(),
        'Stores': Object.entries(S.stores).map(([st, v]) => ({ Store: st, Receiver: v.rcv ? rcvLabel(v.rcv) : '', Name: v.rname || '' })) },
      backup: JSON.stringify(bk) };
    body = JSON.stringify(payload); if (body.length > LIM && lvl < 3) { lvl++; continue; } break; }
    S.sync.trimLvl = lvl; SYNCP.withAll = withAll; SYNCP.hash = syncHash(); if (body.length > LIM) throw new Error('Backup is ' + Math.round(body.length / 1048576) + ' MB, too big for Google. Biggest parts: ' + syncBig());
  } catch (e) { syncBusy = false; SYNCP = null; syncErr = e.message; S.sync.fails = (S.sync.fails || 0) + 1; S.sync.retryAt = Date.now() + [1, 2, 5, 10][Math.min(3, S.sync.fails - 1)] * 60000; paintSync(); return; }
  const kb = body.length / 1024; S.sync.lastKB = kb; const per = S.sync.msPerKB || 6, base = S.sync.baseMs || 4000;
  SYNCP = { phase: 'Uploading', t0: Date.now(), est: Math.max(2500, base + kb * per), kb, withAll: SYNCP.withAll, hash: SYNCP.hash };
  clearInterval(SYNCT); SYNCT = setInterval(paintSync, 500); paintSync();
  const startedAt = S.sync.changedAt;
  try {
    if (!navigator.onLine) throw new Error('offline');
    const r = await fetch(S.sync.url, { method: 'POST', body });
    const txt = await r.text(); let j; try { j = JSON.parse(txt); } catch (x) { throw new Error('Google replied HTTP ' + r.status + ': ' + txt.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200)); }
    if (!j.ok) throw new Error(j.error || 'failed');
    const ms = Date.now() - SYNCP.t0;
    S.sync.lastMs = ms; S.sync.msPerKB = Math.round(((S.sync.msPerKB || 6) * 0.5 + Math.max(0.5, (ms - (S.sync.baseMs || 4000)) / Math.max(1, kb)) * 0.5) * 100) / 100; S.sync.baseMs = Math.round((S.sync.baseMs || 4000) * 0.7 + Math.min(ms, 6000) * 0.3);
    if (SYNCP.withAll) S.sync.allAt = S.stockAllN + '|' + S.stockAt;
    S.sync.at = new Date().toISOString(); S.sync.lastHash = SYNCP.hash || ''; S.sync.fails = 0; S.sync.retryAt = 0; if (S.sync.changedAt === startedAt) { S.sync.dirty = false; S.sync.firstDirty = 0; } else { S.sync.firstDirty = Date.now(); } setTimeout(() => syncPhotos(true), 800); syncErr = ''; syncBusy = false; SYNCP = null; clearInterval(SYNCT); writeLocal(); paintSync();
    if (!quiet) { toast('Uploaded in ' + fmtLeft(ms / 1000) + '.'); if (ui.sheet && ui.sheet.kind === 'backups') loadBackups(); else if (ui.sheet && ui.sheet.kind === 'syncInfo') renderSheet(); }
  } catch (e) { syncBusy = false; SYNCP = null; clearInterval(SYNCT); syncErr = (e && e.message) || 'failed'; S.sync.fails = (S.sync.fails || 0) + 1; S.sync.retryAt = Date.now() + [1, 2, 5, 10][Math.min(3, S.sync.fails - 1)] * 60000; paintSync(); if (ui.sheet && ui.sheet.kind === 'syncInfo') renderSheet(); if (!quiet) toast(syncErr === 'offline' ? 'Offline. Saved on phone; it uploads by itself when internet is back.' : 'Not uploaded this time. It will try again at ' + clk(S.sync.retryAt) + '.'); }
}
async function apiGet(q) { const r = await fetch(S.sync.url + (S.sync.url.includes('?') ? '&' : '?') + q); const j = await r.json(); if (!j.ok) throw new Error(j.error || 'failed'); return j; }
async function apiPost(o) { const r = await fetch(S.sync.url, { method: 'POST', body: JSON.stringify(o) }); const j = await r.json(); if (!j.ok) throw new Error(j.error || 'failed'); return j; }
async function loadBackups() {
  ui.sheet = Object.assign(ui.sheet || {}, { kind: 'backups', loading: true, err: '' }); renderSheet();
  try { const j = await apiGet('action=list'); ui.sheet.items = j.items; ui.sheet.folder = j.folder; ui.sheet.sheetUrl = j.sheet; }
  catch (e) { ui.sheet.err = 'Could not load backups: ' + e.message + '. If you just updated Code.gs, deploy it as a New version.'; }
  ui.sheet.loading = false; renderSheet();
}
function reqTaken(req) { req = String(req || '').trim(); return !!req && S.lines.some(l => l.req === req && l.status !== 'dropped'); }
function reqFree(req) { req = String(req || '').trim(); if (!req || reqTaken(req)) return; const gone = new Set(S.lines.filter(l => l.req === req).map(l => l.id)); if (!gone.size) return;
  S.lines = S.lines.filter(l => !gone.has(l.id)); S.entries.forEach(e => { e.items = (e.items || []).filter(i => !gone.has(i.lineId)); }); if (S.paper) delete S.paper[req]; }
function reqPre(iso) { return numCore(iso) + '-'; }
function nextReqNo(iso) { return nextReqNoFrom([], iso); }
function nrHits() {
  const f = ui.form; const hits = itemHits(f.q, new Set(f.items.map(x => x.code)), 8);
  return String(f.q || '').trim() ? (hits.length ? hits.map(([c, v], k) => '<button class="hit' + (k === 0 ? ' first' : '') + '" data-a="nrPick" data-v="' + esc(c) + '"><span><b>' + esc(v.name) + '</b><span class="mono">' + esc(c) + '</span></span><span class="note">' + num(v.qty) + ' ' + esc(v.uom) + '</span></button>').join('') : '<div class="note">No item matches "' + esc(f.q) + '".</div>') : '';
}
function shNewReq() {
  const f = ui.form, stores = [...new Set([...(S.storeOrder || []), ...Object.keys(S.stores), ...S.lines.map(l => l.store)])].sort(byStore);
  const reqClash = reqTaken(f.req);
  let h = '<div class="row"><h2>Add store request</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<label class="f">Store</label>' + pickBtn('nrStore', { title: 'Choose store', search: true, full: true, placeholder: 'Choose store', opts: stores.map(st => [st, st, (S.stores[st] || {}).rcv ? 'Receiver ' + rcvLabel(S.stores[st].rcv) : '']), val: f.store, set: v => { ui.form.store = v; const d = (S.stores[v] || {}).rcv; if (d) ui.form.rcv = d; renderSheet(); } });
  h += '<div class="grid2"><label class="f">Request No<input type="text" data-nr="req" value="' + esc(f.req) + '" class="mono' + (reqClash ? ' bad' : '') + '"></label><label class="f">Request date<input type="date" data-nr="date" value="' + esc(f.date) + '"></label></div>' + (reqClash ? '<div class="err">Request No ' + esc(f.req) + ' already exists.</div>' : '');
  h += '<div class="grid2"><label class="f">Receiver (GA or E code)<input type="text" inputmode="numeric" maxlength="6" data-nr="rcv" value="' + esc(f.rcv) + '" class="mono"></label><label class="f">Slip No (optional)<input type="text" data-nr="slip" value="' + esc(f.slip) + '" class="mono" autocapitalize="characters"></label></div>';
  h += '<label class="f">Custom remark (optional)<input type="text" data-nr="remark" value="' + esc(f.remark || '') + '" placeholder="Replaces Requisition Requested on …"></label>' + consBlock('nr', f.store);
  h += '<div class="sect">Articles (' + f.items.length + ')</div>';
  if (f.items.length) h += '<div class="card" style="overflow:hidden">' + f.items.map((it, i) => '<div class="line" style="flex-direction:row;align-items:center;gap:10px"><span style="flex:1;min-width:0"><b>' + esc(it.name) + '</b><div class="meta"><span class="mono">' + esc(it.code) + '</span>' + (S.stock[it.code] ? '<i></i><span>stock ' + num(S.stock[it.code].qty) + '</span>' : '') + '</div></span><input type="number" inputmode="decimal" data-nrq="' + i + '" value="' + esc(it.qty) + '" placeholder="Qty" style="width:92px;text-align:right"><span class="note" style="width:34px">' + esc(it.uom) + '</span><button class="xbtn" data-a="nrDel" data-v="' + i + '" aria-label="Remove">' + ico('x', 16) + '</button></div>' + ((it.remark || it.remOpen) ? '<div style="padding:0 16px 12px">' + remBox('data-nrr', i, it.remark, it.remOpen, f.remark || 'Remark for this article') + '</div>' : '<div style="padding:0 16px 8px;margin-top:-8px">' + remLink('nrRem', i, '', false) + '</div>')).join('') + '</div>';
  h += '<div class="card pad col" style="gap:8px"><label class="f">Find item by name or code<input type="search" data-nr="q" value="' + esc(f.q || '') + '" placeholder="Type e.g. atta, sugar, GR-198" autocomplete="off" enterkeyhint="done"></label>';
  h += '<div id="nrhits">' + nrHits() + '</div>';
  h += '</div>';
  const ok = f.store && f.req && !reqClash && f.items.length && f.items.every(x => parseFloat(x.qty) > 0) && (!f.rcv || validRcv(f.rcv)) && (!f.slip || !slipProblem(f.slip));
  if (f.slip && slipProblem(f.slip)) h += '<div class="err">' + esc(slipProblem(f.slip)) + '</div>';
  h += '<button class="btn main full" data-a="nrSave"' + (ok ? '' : ' disabled') + '>Save request · ' + f.items.length + ' articles</button>';
  return h;
}
function allStores() { return [...new Set([...(S.storeOrder || []), ...Object.keys(S.stores), ...S.lines.map(l => l.store), ...(S.areas || [])].filter(Boolean))].sort(byStore); }
function nextReqNoFrom(used, iso) {
  const pre = reqPre(iso);
  let mx = 0; S.lines.filter(l => l.status !== 'dropped').concat(used.map(r => ({ req: r }))).forEach(l => { if (String(l.req).startsWith(pre)) { const n = parseInt(String(l.req).slice(pre.length), 10); if (n > mx) mx = n; } });
  return pre + String(mx + 1).padStart(2, '0');
}
function lastRetBy(store) { const r = S.returns.filter(x => x.store === store && validRcv(x.by)).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0]; return r ? r.by : ((S.stores[store] || {}).rcv || ''); }
function batchAddGroup(store) {
  const f = ui.form;
  if (f.mode === 'return') { f.groups.push({ store, req: nextReturnNo(f.date, f.groups.map(g => g.req)), _auto: true, rcv: lastRetBy(store), slip: '', remark: '', items: [] }); f.act = f.groups.length - 1; return; }
  const req = nextReqNoFrom(f.groups.map(g => g.req), f.date);
  let slip = ''; if (f.slipStart) { const m = String(f.slipStart).toUpperCase().match(/^(.*?)(\d+)$/); if (m) { const used = allSlips(); f.groups.forEach(g => used.add(g.slip)); let n = parseInt(m[2], 10); do { slip = m[1] + String(n).padStart(m[2].length, '0'); n++; } while (used.has(slip)); } }
  f.groups.push({ store, req, _auto: true, rcv: (S.stores[store] || {}).rcv || '', slip, remark: '', items: [] }); f.act = f.groups.length - 1;
}
function itemHits(q, have, n) {
  q = String(q || '').trim().toUpperCase(); if (q.length < 1) return [];
  const words = q.split(/\s+/);
  return Object.entries(stockFull()).filter(([c, v]) => !have.has(c) && words.every(w => c.includes(w) || String(v.name).toUpperCase().includes(w)))
    .sort((a, b) => (a[0] === q ? -2 : 0) - (b[0] === q ? -2 : 0) || (String(a[1].name).toUpperCase().startsWith(q) ? 0 : 1) - (String(b[1].name).toUpperCase().startsWith(q) ? 0 : 1) || String(a[1].name).localeCompare(String(b[1].name))).slice(0, n || 6);
}
function batchHits(gi) {
  const f = ui.form, g = f.groups[gi];
  const hits = itemHits(f.q, new Set(g.items.map(x => x.code)), 6);
  return String(f.q || '').trim() ? (hits.length ? hits.map(([c, v], k) => '<button class="hit' + (k === 0 ? ' first' : '') + '" data-a="btPick" data-v="' + esc(c) + '"><span><b>' + esc(v.name) + '</b><span class="mono">' + esc(c) + '</span></span><span class="note">' + num(v.qty) + ' ' + esc(v.uom) + '</span></button>').join('') : '<div class="note">No match in the stock sheet.</div>') : '';
}
function shBatch() {
  const f = ui.form, stores = allStores();
  const RET = f.mode === 'return';
  if (RET) { const used = []; f.groups.forEach(g => { if (g._auto) g.req = nextReturnNo(f.date, used); used.push(g.req); }); }
  else { const used = f.groups.filter(g => !g._auto).map(g => g.req); f.groups.forEach(g => { if (g._auto) { g.req = nextReqNoFrom(used, f.date); used.push(g.req); } }); }
  let h = '<div class="row"><h2>' + (RET ? (f.single ? 'New return' : 'Batch add returns') : 'Batch add requests') + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += RET ? '<label class="f">Returns came on (in every remark)<input type="date" data-bt="date" value="' + esc(f.date) + '"></label>'
    : '<div class="grid2"><label class="f">Request date<input type="date" data-bt="date" value="' + esc(f.date) + '"></label><label class="f">First Slip No<input type="text" data-bt="slipStart" value="' + esc(f.slipStart || '') + '" class="mono" placeholder="optional, e.g. JV/1042" autocapitalize="characters"></label></div>';
  f.groups.forEach((g, gi) => {
    const act = f.act === gi;
    if (!act) { h += '<button class="card bmini" data-a="btAct" data-v="' + gi + '"><span class="reqno">' + esc(g.req) + '</span><b>' + esc(g.store) + '</b><span class="note">' + g.items.length + ' articles' + (g.items.some(x => !(parseFloat(x.qty) > 0)) ? ' · qty missing' : '') + '</span>' + ico('down', 18) + '</button>'; return; }
    h += '<div class="card bgroup act" style="overflow:hidden"><div class="pad col" style="gap:10px"><div class="row"><span class="reqno">' + esc(g.req) + '</span><button class="xbtn" data-a="btDel" data-v="' + gi + '" aria-label="Remove store">' + ico('x', 16) + '</button></div><b class="ttl">' + esc(g.store) + '</b>' +
      (RET ? '<div class="grid2"><label class="f">Return No<input type="text" data-bg="' + gi + '|req" value="' + esc(g.req) + '" class="mono" autocapitalize="characters"></label><label class="f">By employee<input type="text" inputmode="numeric" maxlength="6" data-bg="' + gi + '|rcv" value="' + esc(g.rcv) + '" class="mono"></label></div>' +
        '<div class="note mono" style="color:#2F6FE0">' + esc(retRemark({ store: g.store, recvDate: f.date })) + '</div></div>'
      : '<div class="grid3"><label class="f">Request No<input type="text" data-bg="' + gi + '|req" value="' + esc(g.req) + '" class="mono"></label><label class="f">Receiver<input type="text" inputmode="numeric" maxlength="6" data-bg="' + gi + '|rcv" value="' + esc(g.rcv) + '" class="mono"></label><label class="f">Slip No<input type="text" data-bg="' + gi + '|slip" value="' + esc(g.slip) + '" class="mono" autocapitalize="characters"></label></div>' +
      '<label class="f">Custom remark (optional)<input type="text" data-bg="' + gi + '|remark" value="' + esc(g.remark) + '"></label>' + (f.mode === 'return' ? '' : consBlock('bg|' + gi, g.store)) + '</div>') +
      g.items.map((it, ii) => '<div class="line" style="flex-direction:row;align-items:center;gap:10px"><span style="flex:1;min-width:0"><b>' + esc(it.name) + '</b><div class="meta"><span class="mono">' + esc(it.code) + '</span>' + (S.stock[it.code] ? '<i></i><span>stock ' + num(S.stock[it.code].qty) + '</span>' : '') + '</div></span><input type="number" inputmode="decimal" enterkeyhint="next" data-bq="' + gi + '|' + ii + '" value="' + esc(it.qty) + '" placeholder="Qty" style="width:88px;text-align:right"><button class="xbtn" data-a="btItemDel" data-v="' + gi + '|' + ii + '" aria-label="Remove">' + ico('x', 16) + '</button></div>' + (f.mode === 'return' ? '' : (it.remark || it.remOpen) ? '<div style="padding:0 16px 12px">' + remBox('data-btr', gi + '|' + ii, it.remark, it.remOpen, g.remark || 'Remark for this article') + '</div>' : '<div style="padding:0 16px 8px;margin-top:-8px">' + remLink('btRem', gi + '|' + ii, '', false) + '</div>')).join('') +
      '<div class="pad col" style="gap:8px;background:var(--soft)"><div class="sbox"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" data-bt="q" value="' + esc(f.q || '') + '" placeholder="Add item: type name or code" autocomplete="off" enterkeyhint="done"></div><div id="bthits">' + batchHits(gi) + '</div></div></div>';
  });
  if (!(RET && f.single && f.groups.length)) h += pickBtn('btStore', { title: 'Add a store', search: true, full: true, placeholder: RET ? (f.groups.length ? '+ Another return (store)' : '+ Choose the store it came from') : '+ Add a store', opts: stores.map(st => [st, st, (S.stores[st] || {}).rcv ? 'Receiver ' + rcvLabel(S.stores[st].rcv) : '']), val: '', set: v => { batchAddGroup(v); ui.form.q = ''; renderSheet(); const i = document.querySelector('[data-bt="q"]'); if (i) i.focus(); } });
  h += '<details class="card pad"><summary><b>Paste rows from Excel</b></summary><div class="note" style="margin:8px 0">One row per article: <b>Store, Item code, Qty</b> (tab or comma). Optional 4th column: ' + (RET ? 'Return No' : 'Request No') + '.</div><textarea data-bt="paste" rows="5">' + esc(f.paste || '') + '</textarea><button class="btn" data-a="btPaste" style="margin-top:8px">Add pasted rows</button></details>';
  const rows = f.groups.flatMap(g => g.items.map(it => ({ g, it })));
  if (rows.length) h += '<div class="sect">Preview · ' + rows.length + ' articles · ' + f.groups.length + (RET ? ' returns' : ' requests') + '</div><div class="card tblwrap"><table><tr><th>' + (RET ? 'Return' : 'Request') + '</th><th>Store</th><th>Item</th><th>Qty</th><th>' + (RET ? 'By employee' : 'Receiver') + '</th>' + (RET ? '' : '<th>Slip</th>') + '</tr>' +
    rows.map(({ g, it }) => '<tr><td><b>' + esc(g.req) + '</b></td><td>' + esc(g.store) + '</td><td>' + esc(it.name) + ' <span class="note mono">' + esc(it.code) + '</span></td><td' + (parseFloat(it.qty) > 0 ? '' : ' style="color:var(--noInk);font-weight:700"') + '>' + esc(it.qty || 'missing') + '</td><td>' + esc(g.rcv || '–') + (g.rcv && rcvName(g.rcv) ? ' ' + esc(rcvName(g.rcv)) : '') + '</td>' + (RET ? '' : '<td>' + esc(g.slip || '–') + '</td>') + '</tr>').join('') + '</table></div>';
  const bad = f.groups.find(g => !g.req || (RET ? S.returns.some(r => String(r.no).toUpperCase() === String(g.req).toUpperCase()) : reqTaken(g.req)) || f.groups.filter(x => x.req === g.req).length > 1);
  if (bad) h += '<div class="err">' + (RET ? 'Return' : 'Request') + ' No ' + esc(bad.req) + ' is empty or already used.</div>';
  const badRcv = RET && f.groups.find(g => !validRcv(g.rcv || ''));
  if (badRcv) h += '<div class="err">' + esc(badRcv.store) + ': By employee needs 6 digits.</div>';
  const ok = rows.length && !bad && !badRcv && rows.every(({ it }) => parseFloat(it.qty) > 0);
  h += '<button class="btn main full" data-a="btSave"' + (ok ? '' : ' disabled') + '>' + (RET ? 'Save ' + f.groups.length + ' return' + (f.groups.length > 1 ? 's' : '') + ' · ' : 'Save all · ') + rows.length + ' articles</button>';
  if (RET && ok) h += '<button class="btn ret full" data-a="btSave" data-v="cuims">Save & return on CUIMS</button>';
  return h;
}
function shReqStatus() {
  const f = ui.form, L = S.lines.filter(l => l.req === f.req), store = (L[0] || {}).store || '';
  const left = L.filter(l => l.status === 'waiting').length;
  let h = '<div class="row"><h2>Request ' + esc(f.req) + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="note">' + esc(store) + ' · ' + (left ? left + ' pending' : 'completed') + '. Close articles you will not issue, or make closed ones pending again.</div>';
  h += '<div class="card" style="overflow:hidden">' + L.map(l => {
    const st = l.status === 'issued' ? pill('Issued ' + (l.issued[0] ? l.issued[0].slip : ''), 'c-in') : l.status === 'waiting' ? pill('Pending', 'c-gd') : pill('Closed', 'c-gy');
    const btn = l.status === 'waiting' ? '<button class="btn sm ghost danger-t" data-a="rsClose" data-v="' + l.id + '">Close</button>' : l.status === 'dropped' ? '<button class="btn sm" data-a="rsOpen" data-v="' + l.id + '">Make pending</button>' : '';
    return '<div class="line" style="flex-direction:row;align-items:center;gap:10px"><span style="flex:1;min-width:0"><b>' + esc(itemName(l.code)) + '</b><div class="meta"><span class="mono">' + esc(l.code) + '</span><i></i><span>' + num(l.qty) + ' ' + esc(itemUom(l.code)) + '</span></div></span>' + st + btn + '</div>';
  }).join('') + '</div>';
  h += '<div class="card pad col" style="gap:8px"><b>Add a pending article</b>' + ipick('form') + '<input type="number" inputmode="decimal" data-cadd="qty" value="' + esc(f.addQty || '') + '" placeholder="Qty"><button class="btn" data-a="rsAdd">+ Add as pending</button></div>';
  h += '<div class="grid2"><button class="btn danger-t" data-a="rsAll"' + (left ? '' : ' disabled') + '>Mark completed</button><button class="btn" data-a="corrOpen" data-v="' + esc(f.req) + '">Correct quantities</button></div>';
  return h;
}
function shMslips() {
  const f = ui.form, r = requests().find(x => x.req === f.req);
  if (!r) return '<div class="row"><h2>Request ' + esc(f.req) + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="card pad note">This request is not in the app.</div>';
  const W = r.lines.filter(l => l.status === 'waiting'), sl = reqSlips(r.req);
  let h = '<div class="row"><h2>Slips for ' + esc(r.req) + '</h2><button class="btn sm ghost" data-a="closeSheet">Done</button></div>';
  h += '<div class="note">' + esc(r.store) + ' · ' + W.length + ' pending of ' + r.lines.filter(l => l.status !== 'dropped').length + '. Add as many slips as were made on CUIMS, one after another.</div>';
  h += '<div class="slips card" style="padding:10px">' + (sl.length ? sl.map(e => slipRow(e, r.req)).join('') : '<div class="slipline none">No slip entered yet</div>') + '</div>';
  if (!W.length) return h + '<div class="okbox"><span>All articles of this request are issued or closed.</span></div>';
  h += '<div class="card pad col" style="gap:10px"><div class="row"><b class="ttl" style="font-size:17px">Add slip ' + (sl.length + 1) + '</b><span class="stag man" style="position:static">Manual</span></div>' +
    '<div class="grid2"><label class="f">Slip No<input type="text" data-f="slip" value="' + esc(f.slip) + '" class="mono" autocapitalize="characters"></label><label class="f">Serial No<input type="text" data-f="serial" value="' + esc(f.serial) + '" class="mono" inputmode="numeric"></label></div>' +
    '<div class="grid2"><label class="f">Date<input type="date" data-f="date" value="' + esc(f.date) + '"></label><label class="f">Time<input type="time" data-f="time" value="' + esc(f.time) + '"></label></div>' +
    '<label class="f">Receiver (GA or E code)<input type="text" data-f="rcv" value="' + esc(f.rcv) + '" class="mono" inputmode="numeric" maxlength="6"></label>' +
    '<div class="grid2"><label class="f">Entered by<input type="text" data-f="byName" value="' + esc(f.byName) + '"></label><label class="f">Emp code<input type="text" data-f="byEmp" value="' + esc(f.byEmp) + '" autocapitalize="characters"></label></div>' +
    '<div class="row"><b>Articles in this slip</b><button class="btn sm ghost" data-a="msAll">' + (W.every(l => f.pick[l.id]) ? 'Untick all' : 'Tick all') + '</button></div>' +
    W.map(l => '<label class="chk" style="min-height:44px;gap:12px"><input type="checkbox" data-a="markPick" data-v="' + l.id + '"' + (f.pick[l.id] ? ' checked' : '') + '><span style="flex:1"><b>' + esc(itemName(l.code)) + '</b><span class="note mono" style="display:block">' + esc(l.code) + '</span></span><b class="qty">' + num(l.qty) + ' ' + esc(itemUom(l.code)) + '</b></label>').join('') +
    '<button class="btn main full" data-a="msSave">Save slip ' + (sl.length + 1) + ' · ' + W.filter(l => f.pick[l.id]).length + ' articles</button></div>';
  return h;
}
function shManReq() {
  const f = ui.form;
  let h = '<div class="row"><h2>' + (f._new ? 'Manual request' : 'Request ' + esc(f.req)) + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="note">For requests done outside the app. No item details needed: just the slips, serials and article counts.</div>';
  h += '<div class="card pad col"><div class="grid2"><label class="f">Request No<input type="text" data-mr="req" value="' + esc(f.req) + '" class="mono"' + (f._new ? '' : ' disabled') + '></label><label class="f">Request date<input type="date" data-mr="date" value="' + esc(f.date) + '"></label></div>' +
    '<label class="f">Store</label>' + pickBtn('mrStore', { title: 'Store', search: true, full: true, placeholder: 'Choose store', opts: allStores().map(x => [x, x]), val: f.store, set: v => { ui.form.store = v; const d = S.stores[v] || {}; if (!ui.form.rcv && d.rcv) { ui.form.rcv = d.rcv; ui.form.rname = d.rname || ''; } renderSheet(); } }) +
    '<div class="grid2"><label class="f">Issued to (GA or E code)<input type="text" data-mr="rcv" value="' + esc(f.rcv) + '" class="mono" inputmode="numeric" maxlength="6"></label><label class="f">Receiver name<input type="text" data-mr="rname" value="' + esc(f.rname) + '"></label></div>' +

    '<label class="f">Total articles in the request<input type="number" inputmode="numeric" data-mr="total" value="' + esc(f.total) + '" placeholder="e.g. 14"></label></div>';
  h += '<div class="sect">Slips (' + f.slips.length + ')</div>';
  f.slips.forEach((x, i) => {
    h += '<div class="card pad col" style="gap:10px;box-shadow:inset 4px 0 0 #FFB648"><div class="row"><b>Slip ' + (i + 1) + '</b><button class="xbtn" data-a="mrDel" data-v="' + i + '" aria-label="Remove slip">' + ico('x', 16) + '</button></div>' +
      '<div class="grid2"><label class="f">Slip No<input type="text" data-ms="' + i + '|slip" value="' + esc(x.slip) + '" class="mono" autocapitalize="characters"></label><label class="f">Serial No<input type="text" data-ms="' + i + '|serial" value="' + esc(x.serial) + '" class="mono" inputmode="numeric"></label></div>' +
      '<div class="grid2"><label class="f">Date<input type="date" data-ms="' + i + '|date" value="' + esc(x.date) + '"></label><label class="f">Time<input type="time" data-ms="' + i + '|time" value="' + esc(x.time) + '"></label></div>' +
      '<label class="f">Articles in this slip<input type="number" inputmode="numeric" data-ms="' + i + '|count" value="' + esc(x.count) + '" placeholder="e.g. 9"></label>' +
      '<div class="grid2"><label class="f">Entered by<input type="text" data-ms="' + i + '|byName" value="' + esc(x.byName != null ? x.byName : f.byName) + '"></label><label class="f">Emp code<input type="text" data-ms="' + i + '|byEmp" value="' + esc(x.byEmp != null ? x.byEmp : f.byEmp) + '" autocapitalize="characters"></label></div></div>';
  });
  h += '<button class="btn full" data-a="mrAdd">+ Add another slip</button>';
  const doneN = f.slips.reduce((n, x) => n + (parseInt(x.count, 10) || 0), 0), tot = parseInt(f.total, 10) || 0;
  h += '<div class="card pad col"><div class="row"><b>Status</b><span class="note">' + doneN + (tot ? ' of ' + tot : '') + ' articles in slips</span></div><div class="seg"><button data-a="mrSt" data-v="pending" class="' + (f.status !== 'done' ? 'on' : '') + '">Pending</button><button data-a="mrSt" data-v="done" class="' + (f.status === 'done' ? 'on' : '') + '">Completed</button></div></div>';
  h += '<button class="btn main full" data-a="mrSave">Save request</button>';
  if (!f._new) h += '<button class="btn ghost danger-t full" data-a="mrRemove">Delete this manual request</button>';
  h += '<button class="btn ghost full" data-a="newManualFreeOld">Enter full item details instead</button>';
  return h;
}
function corrRows(req) {
  const L = S.lines.filter(l => l.req === req && l.status !== 'dropped');
  const by = {}; L.forEach(l => { const o = by[l.code] = by[l.code] || { code: l.code, issued: 0, waiting: 0, slips: [] }; if (l.status === 'issued') { o.issued += l.qty; l.issued.forEach(x => o.slips.push(x.slip + (x.serial ? ' #' + x.serial : ''))); } else o.waiting += l.qty; });
  return Object.values(by);
}
function shCorr() {
  const f = ui.form;
  let h = '<div class="row"><h2>Correction · ' + esc(f.req) + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="note">Type the <b>final</b> quantity from the paper. The app keeps what was already issued and makes the rest pending under the same Request No (it gets a new Slip and Serial when you fill it).</div>';
  h += '<div class="card" style="overflow:hidden">' + f.rows.map((o, i) => { const F = parseFloat(o.final); const rem = isNaN(F) ? null : Math.round((F - o.issued) * 1000) / 1000;
    return '<div class="line"><div class="row"><b>' + esc(itemName(o.code)) + '</b><span class="mono note">' + esc(o.code) + '</span></div>' +
      '<div class="row" style="align-items:center">' + meta(['issued ' + num(o.issued), 'pending ' + num(o.waiting), o.slips.length ? esc(o.slips.join(', ')) : '']) + '<input type="number" inputmode="decimal" data-corr="' + i + '" value="' + esc(o.final) + '" style="width:110px;text-align:right"></div>' +
      (rem === null || (rem === o.waiting) ? '' : rem > 0 ? '<div class="scrow"><span class="sc gd">' + num(rem) + ' ' + esc(itemUom(o.code)) + ' will be pending</span></div>' : rem === 0 ? '<div class="scrow"><span class="sc ok">Fully issued, nothing pending</span></div>' : '<div class="scrow"><span class="sc no">Issued ' + num(-rem) + ' more than final. Make a Return entry.</span></div>') + '</div>'; }).join('') + '</div>';
  h += '<div class="card pad col" style="gap:8px"><b>Add an article to this request</b>' + ipick('form') + '<input type="number" inputmode="decimal" data-cadd="qty" value="' + esc(f.addQty || '') + '" placeholder="Qty"><button class="btn" data-a="corrAdd">+ Add article</button></div>';
  h += '<button class="btn main full" data-a="corrSave">Save correction</button>';
  return h;
}
const retRoot = r => r.corrOf || r.id;
function retParts(id) { const r = S.returns.find(x => String(x.id) === String(id)); if (!r) return []; const root = retRoot(r); return S.returns.filter(x => retRoot(x) === root); }
function rcorrRows(id) { const by = {};
  retParts(id).forEach(x => x.items.forEach(i => { const o = by[i.code] = by[i.code] || { code: i.code, done: 0, wait: 0, ser: [] }; if (x.serial) { o.done += Number(i.qty) || 0; if (!o.ser.includes(x.serial)) o.ser.push(x.serial); } else o.wait += Number(i.qty) || 0; }));
  return Object.values(by).map(o => Object.assign(o, { done: Math.round(o.done * 1000) / 1000, wait: Math.round(o.wait * 1000) / 1000 })); }
function shRcorr() {
  const f = ui.form;
  let h = '<div class="row"><h2>Correction · ' + esc(f.no) + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="note">Type the <b>final</b> quantity from the return paper. The app keeps what is already returned on CUIMS and makes the rest a new return under the same Return No (it gets a new Serial when you fill it).</div>';
  h += '<div class="card" style="overflow:hidden">' + f.rows.map((o, i) => { const F = parseFloat(o.final), u = esc(itemUom(o.code)); const rem = isNaN(F) ? null : Math.round((F - o.done) * 1000) / 1000;
    return '<div class="line"><div class="row"><b>' + esc(itemName(o.code)) + '</b><span class="mono note">' + esc(o.code) + '</span></div>' +
      '<div class="row" style="align-items:center">' + meta(['returned ' + num(o.done), 'pending ' + num(o.wait), o.ser.length ? 'Serial ' + esc(o.ser.join(', ')) : '']) + '<input type="number" inputmode="decimal" data-rcorr="' + i + '" value="' + esc(o.final) + '" style="width:110px;text-align:right"></div>' +
      (rem === null || rem === o.wait ? '' : rem > 0 ? '<div class="scrow"><span class="sc gd">' + num(rem) + ' ' + u + ' will be pending to return</span></div>' : rem === 0 ? '<div class="scrow"><span class="sc ok">Fully returned, nothing pending</span></div>' : '<div class="scrow"><span class="sc no">Returned ' + num(-rem) + ' ' + u + ' more than final. Make an Issue entry for it.</span></div>') + '</div>'; }).join('') + '</div>';
  h += '<div class="card pad col" style="gap:8px"><b>Add an article to this return</b>' + ipick('form') + '<input type="number" inputmode="decimal" data-rcadd="qty" value="' + esc(f.addQty || '') + '" placeholder="Qty"><button class="btn" data-a="rcorrAdd">+ Add article</button></div>';
  h += '<button class="btn main full" data-a="rcorrSave">Save correction</button>';
  return h;
}
function shCountAdd() {
  const c = curCount(), have = new Set((c ? c.items : []).map(i => i.code)), mine = new Set(S.countList || []), q = String(ui.caq || '').trim().toUpperCase(), words = q.split(/\s+/).filter(Boolean);
  let h = '<div class="row"><h2>Add articles</h2><button class="btn sm ghost" data-a="closeSheet">Done</button></div>';
  h += '<div class="note">Search the full stock list by item code or name. The article is added to this count with today\'s system stock.</div>';
  h += '<div class="sbox"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" data-caq="1" value="' + esc(ui.caq || '') + '" placeholder="Item code or name"></div>';
  h += '<label class="chk"><input type="checkbox" data-a="caKeep"' + (S.caKeep !== false ? ' checked' : '') + '> Also add to my count list for next counts</label>';
  h += '<div id="cares">' + caResults(have, mine, words) + '</div>';
  const added = c ? c.items.filter(i => i.added) : [];
  if (added.length) h += '<div class="note"><b>Added to this count:</b> ' + added.map(i => esc(i.name)).join(', ') + '</div>';
  return h;
}
function caResults(have, mine, words) {
  if (!words.length) return '<div class="card pad note">Type at least one word, e.g. PANEER or GR-150.</div>';
  const R = Object.entries(stockFull()).filter(([k, v]) => words.every(w => k.includes(w) || String(v.name).toUpperCase().includes(w))).slice(0, 25);
  if (!R.length) return '<div class="card pad note">No stock item matches.</div>';
  return '<div class="card" style="overflow:hidden">' + R.map(([k, v]) => '<div class="line" style="flex-direction:row;align-items:center;gap:10px"><span style="flex:1;min-width:0"><b>' + esc(v.name) + '</b>' + meta([esc(k), 'stock ' + num(v.qty) + ' ' + esc(v.uom || ''), mine.has(k) ? 'in my list' : '']) + '</span>' +
    (have.has(k) ? '<span class="sc ok">In this count</span>' : '<button class="btn sm" data-a="caAdd" data-v="' + esc(k) + '">+ Add</button>') + '</div>').join('') + '</div>';
}
function shPaperDay() {
  const d = ui.sheet.day, RQ = sortBy(requests().filter(r => r.date === d), 'req_asc', r => ({ req: r.req, store: r.store, date: r.date }));
  const withP = RQ.filter(r => paperList(r.req).length), photos = RQ.reduce((n, r) => n + paperList(r.req).length, 0), can = paperOpen(d);
  let h = '<div class="row"><h2>Paper photos</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="grid3"><div class="tile t-in"><b>' + RQ.length + '</b><span>Requests</span></div><div class="tile t-ok"><b>' + withP.length + '</b><span>With photo</span></div><div class="tile t-pt"><b>' + photos + '</b><span>Photos</span></div></div>';
  h += '<div class="note">' + fmtLong(d) + ' · ' + (can ? 'photos can be added until ' + fmtShort(paperDeadline(d)) : 'closed for new photos') + '</div>';
  h += '<div class="card" style="overflow:hidden">' + RQ.map(r => { const n = paperList(r.req).length, cl = paperList(r.req).filter(p => p.cloud).length;
    return '<div class="line" style="flex-direction:row;align-items:center;gap:10px"><span style="flex:1;min-width:0"><span class="reqno sm" data-req="' + esc(r.req) + '">' + esc(r.req) + '</span> <b>' + esc(r.store) + '</b><div class="meta"><span>' + (n ? n + ' photo' + (n > 1 ? 's' : '') + (cl === n ? ' · backed up' : cl ? ' · ' + cl + ' backed up' : '') : '<em>no photo</em>') + '</span></div></span>' +
      (n ? pill('Done', 'c-ok') : '') + (can ? '<button class="btn sm ' + (n ? 'ghost' : 'main') + '" data-a="paperAddFrom" data-v="' + esc(r.req) + '">' + (n ? '+ More' : '+ Photo') + '</button>' : '') + '<button class="btn sm ghost" data-a="paperOpenReq" data-v="' + esc(r.req) + '">Open</button></div>'; }).join('') + '</div>';
  return h;
}
function shRetBatch() {
  const f = ui.form, stores = allStores();
  let h = '<div class="row"><h2>Batch add returns</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<label class="f">Returns came on (in every remark)<input type="date" data-rbf="recvDate" value="' + esc(f.recvDate) + '"></label>';
  f.groups.forEach((g, gi) => {
    const pn = (() => { const used = []; for (let k = 0; k <= gi; k++) used.push(nextReturnNo(f.recvDate, used)); return used[gi]; })();
    h += '<div class="card pad col" style="gap:10px;box-shadow:inset 4px 0 0 #5B9BFF"><div class="row"><b>Return ' + (gi + 1) + ' · <span class="mono" style="color:#2F6FE0">' + esc(pn) + '</span></b><button class="xbtn" data-a="rbDelG" data-v="' + gi + '" aria-label="Remove">' + ico('x', 16) + '</button></div>' +
      '<label class="f">Store (returned from)<input type="text" data-rb="' + gi + '|store" value="' + esc(g.store) + '" list="rbStores" autocapitalize="characters" placeholder="e.g. LC MESS"></label>' +
      '<label class="f">By employee (GA or E code)<input type="text" data-rb="' + gi + '|by" value="' + esc(g.by) + '" class="mono" inputmode="numeric" maxlength="6"></label>' +
      g.rows.map((r, ri) => '<div class="rbrow2">' + ipick('rbr|' + gi + '|' + ri, true) + '<div class="rbq"><input type="number" inputmode="decimal" data-rbr="' + gi + '|' + ri + '|qty" value="' + esc(r.qty) + '" placeholder="Qty"><button class="xbtn" data-a="rbDelR" data-v="' + gi + '|' + ri + '" aria-label="Remove item">' + ico('x', 14) + '</button></div></div>').join('') +
      '<button class="btn sm ghost" data-a="rbAddR" data-v="' + gi + '">+ Item</button>' +
      (g.store ? '<div class="note mono">' + esc(retRemark({ store: g.store, recvDate: f.recvDate })) + '</div>' : '') + '</div>';
  });
  h += '<datalist id="rbStores">' + stores.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>';
  h += '<button class="btn full" data-a="rbAddG">+ Another return</button>';
  h += '<div class="card pad col" style="gap:8px"><b>Or paste from Excel</b><div class="note">One row per item: Store, Employee code, Item code, Qty</div><textarea data-rbf="paste" rows="4" placeholder="LC MESS\t600043\tGR-198\t5">' + esc(f.paste || '') + '</textarea><button class="btn sm" data-a="rbPaste">Add pasted rows</button></div>';
  h += '<button class="btn main full" data-a="rbSave">Save all returns</button>';
  return h;
}
function shCrop() {
  const c = ui.sheet, V = 280, base = Math.max(V / c.img.width, V / c.img.height) * c.zoom;
  const dw = c.img.width * base, dh = c.img.height * base;
  return '<div class="row"><h2>Crop photo</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>' +
    '<div class="note">Drag to move. Use the slider to zoom.</div>' +
    '<div id="cropBox" style="position:relative;width:280px;height:280px;margin:0 auto;overflow:hidden;border-radius:20px;background:#0F172A;touch-action:none">' +
    '<img src="' + c.src + '" draggable="false" style="position:absolute;left:' + ((V - dw) / 2 + c.x) + 'px;top:' + ((V - dh) / 2 + c.y) + 'px;width:' + dw + 'px;height:' + dh + 'px;max-width:none;user-select:none;pointer-events:none">' +
    '<div style="position:absolute;inset:0;border-radius:50%;box-shadow:0 0 0 400px rgba(15,23,42,.55);border:2px solid #C9A24B;pointer-events:none"></div></div>' +
    '<label class="f">Zoom<input type="range" min="1" max="4" step="0.01" value="' + c.zoom + '" data-crop="zoom" style="min-height:40px"></label>' +
    '<button class="btn main full" data-a="cropSave">Save photo</button>';
}
let cropDrag = null;
document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest('#cropBox'); if (!b || !ui.sheet || ui.sheet.kind !== 'crop') return; cropDrag = { x: e.clientX, y: e.clientY, ox: ui.sheet.x, oy: ui.sheet.y }; b.setPointerCapture && b.setPointerCapture(e.pointerId); });
document.addEventListener('pointermove', e => { if (!cropDrag) return; ui.sheet.x = cropDrag.ox + e.clientX - cropDrag.x; ui.sheet.y = cropDrag.oy + e.clientY - cropDrag.y; const im = document.querySelector('#cropBox img'); if (im) { const V = 280, c = ui.sheet, base = Math.max(V / c.img.width, V / c.img.height) * c.zoom; im.style.left = ((V - c.img.width * base) / 2 + c.x) + 'px'; im.style.top = ((V - c.img.height * base) / 2 + c.y) + 'px'; } });
document.addEventListener('pointerup', () => { cropDrag = null; });
function shBackups() {
  const s = ui.sheet;
  let h = '<div class="row"><h2>Cloud backups</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="note">Every change is backed up automatically (a new copy every 30 minutes, newest 60 kept). Tap Keep on any copy to protect it forever.</div>';
  h += '<div class="card pad col"><b>Save a backup now</b><input type="text" data-bk="note" value="' + esc(s.note || '') + '" placeholder="Note, e.g. Before month-end cleanup"><button class="btn main" data-a="bkSave">Save backup (kept)</button></div>';
  if (s.loading) return h + skel(4);
  if (s.err) return h + '<div class="err">' + esc(s.err) + '</div>';
  const items = s.items || [];
  h += '<div class="row"><span class="sect">' + items.length + ' backups</span>' + (s.folder ? '<button class="btn sm ghost" data-a="openUrl" data-v="' + esc(s.folder) + '">Open Drive folder</button>' : '') + '</div>';
  items.forEach(b => {
    const c = b.counts || {};
    h += '<div class="card pad col" style="gap:8px"><div class="row"><b>' + fmtDT(b.updated) + '</b>' + pill(b.keep ? 'Kept' : b.kind === 'manual' ? 'Manual' : 'Auto', b.keep ? 'c-ok' : 'c-gy') + '</div>' +
      meta([c.requests != null ? c.requests + ' requests' : '', c.entries != null ? c.entries + ' entries' : '', c.returns != null ? c.returns + ' returns' : '', Math.round(b.size / 1024) + ' KB', b.by ? esc(b.by) : '']) +
      (s.editing === b.id ? '<input type="text" data-bk="rename" value="' + esc(s.rename || '') + '" placeholder="Note"><div class="grid2"><button class="btn sm" data-a="bkNoteSave" data-v="' + b.id + '">Save note</button><button class="btn sm ghost" data-a="bkNoteCancel">Cancel</button></div>' : (b.note ? '<div class="note">' + esc(b.note) + '</div>' : '')) +
      '<div class="grid3"><button class="btn sm main" data-a="bkRestore" data-v="' + b.id + '">Restore</button><button class="btn sm" data-a="bkKeep" data-v="' + b.id + '" data-k="' + (b.keep ? '0' : '1') + '">' + (b.keep ? 'Unkeep' : 'Keep') + '</button><button class="btn sm warn" data-a="bkDel" data-v="' + b.id + '">Delete</button></div>' +
      (s.editing === b.id ? '' : '<button class="btn sm ghost" data-a="bkNote" data-v="' + b.id + '">Add / edit note</button>') + '</div>';
  });
  return h;
}
async function restoreNow() {
  if (!await uiConfirm('Replace all data on this phone with the last Google Sheet backup?')) return;
  try {
    const r = await fetch(S.sync.url + (S.sync.url.includes('?') ? '&' : '?') + 'action=restore');
    const j = await r.json();
    if (!j.ok || !j.backup) throw new Error(j.error || 'no backup found');
    const url = S.sync.url;
    const B = JSON.parse(j.backup), full = B._stockAll; delete B._stockAll;
    S = Object.assign(blank(), B); S.sync.url = url;
    if (full && typeof full === 'object') { ALL = full; for (const c in S.stock) ALL[c] = S.stock[c]; ALL_WS = S.stock; await allSave(); stockRebuild(); } else { ALL = null; ALL_P = null; allLoad(); }
    save(true); render(); toast('Restored from Google Sheet.');
  } catch (e) { toast('Restore failed: ' + e.message); }
}

/* ---------------- updates ---------------- */
async function checkUpdate(manual) {
  if (!INFO.repo) { if (manual) toast('Updates work inside the installed app.'); return; }
  if (manual) { busy(true, 'Checking for updates'); try { return await checkUpdate2(manual); } finally { busy(false); } }
  return checkUpdate2(manual);
}
async function checkUpdate2(manual) {
  try {
    const r = await fetch('https://api.github.com/repos/' + INFO.repo + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const j = await r.json();
    const m = String(j.tag_name || '').match(/(\d+)$/);
    const apk = (j.assets || []).find(a => /\.apk$/i.test(a.name));
    const newer = !!(m && apk && +m[1] > +(INFO.code || 0));
    S.updateInfo = { tag: j.tag_name, url: apk ? apk.browser_download_url : '', newer, at: new Date().toISOString() };
    S.lastUpdateCheck = Date.now(); save(true);
    if (manual) toast(newer ? 'Update ' + j.tag_name + ' available.' : 'You have the latest version.');
    render();
  } catch (e) { if (manual) toast('Could not check: ' + e.message); }
}

/* ---------------- events from CUIMS ---------------- */
window.onSiteEvent = function (raw) {
  let e; try { e = JSON.parse(raw); } catch (x) { return; }
  if (e.type === 'setPref' && ['queue', 'autoSubmit', 'funMode'].includes(e.key)) { S[e.key] = !!e.val; save(true); render(); return; }
  if (e.type === 'areas' && Array.isArray(e.areas) && e.areas.length) {
    if (e.areas.join('|') !== S.areas.join('|')) { S.areas = e.areas; save(true); }
  } else if (e.type === 'login') { S.lastLoginAt = e.at; save(true); }
  else if (e.type === 'loggedout') { toast('CUIMS logged out. Log in again; the entry restarts by itself.'); }
  else if (e.type === 'progress' && e.code && isFinite(e.stock)) {
    if (S.stock[e.code] && Math.abs(S.stock[e.code].qty - e.stock) > 1e-6) { S.stock[e.code].qty = e.stock; save(true); }
  } else if (e.type === 'submitted') { recordSubmit(e); }
  else if (e.type === 'erp') { const r = erpRun(e.run); if (r) { const K = erpRk(r); r.iss = r.iss || {}; Object.entries(e.res || {}).forEach(([k, v]) => { r.iss[K(k)] = v; }); if (e.fast) { if (e.fast.diag) { r.fastDiag = e.fast.diag; delete e.fast.diag; } if (e.fast.tdiag) { if ((r.fastDiag || '').indexOf(e.fast.tdiag) < 0) r.fastDiag = (r.fastDiag || '') + '\n' + e.fast.tdiag; delete e.fast.tdiag; } r.fast = Object.assign(r.fast || {}, e.fast); if (e.fast.ok && e.fast.rate) S.erpFast = { ok: 1, lanes: e.fast.lanes || 8, rate: e.fast.rate, at: new Date().toISOString() }; } if (e.done) { r.status = 'done'; r.doneAt = new Date().toISOString(); ui.view = 'erp'; ui.erp = { run: r.id, f: 'err' }; } else if (e.stopped) r.status = 'stopped'; save(); render(); } return; }
  else if (e.type === 'names') { S.cuimsNames = Object.assign(S.cuimsNames || {}, e.names || {}); const n = Object.keys(e.names || {}).length, miss = (e.missing || []).length; save(); render(); renderSheet(); toast(n + ' name' + (n === 1 ? '' : 's') + ' saved from CUIMS' + (miss ? ' · ' + miss + ' code' + (miss > 1 ? 's' : '') + ' not in the CUIMS list: ' + e.missing.map(rcvLabel).join(', ') : '') + '.'); }
  else if (e.type === 'verified') { if (e.scope && /^link/.test(e.scope.type)) { buildLinkProposal(e); toast('CUIMS serials read. Check and save.'); } else { buildVerifyReport(e); toast('Verification finished.'); } }
  else if (e.type === 'cancelled') { let jk = ''; try { jk = (JSON.parse(N.jobGet() || '{}') || {}).kind || ''; } catch (x) {} toast(jk === 'verify' ? 'Verification stopped. Nothing on CUIMS was changed.' : 'Entry cancelled. Nothing was submitted.'); if (N) N.showApp(); }
};
function recordSubmit(e) {
  let job = null; try { job = JSON.parse(N.jobGet() || 'null'); } catch (x) {}
  if (!job || job.slip !== e.slip) return;
  if (job.kind === 'return') {
    const r = S.returns.find(x => String(x.id) === String(job.retId)); if (!r) return;
    r.serial = e.serial || r.serial || ''; r.cuimsAt = new Date().toISOString(); if (e.rname) { r.byName = r.byName || e.rname; S.rnames = S.rnames || {}; S.rnames[r.by] = e.rname; }
    save(); toast('Return ' + r.no + ' saved on CUIMS, Serial ' + (r.serial || '–') + '.'); render();
    if (S.queue && job.queue) { const nx = retQueue(r.id)[0]; if (nx) setTimeout(() => { toast('Queue: return ' + nx.no + ', ' + nx.store + '.'); startReturnJob(nx); }, 1500); }
    return;
  }
  if (S.entries.some(x => String(x.slip).toUpperCase() === String(job.slip).toUpperCase())) return;
  const items = job.items.filter(i => !i.skip);
  const at = new Date().toISOString();
  const entry = { id: nid(), slip: job.slip, serial: e.serial || '', store: job.store, rcv: job.rcv, rname: e.rname || rname(job.rcv), at, date: today(), time: timeNow(),
    by: meTag(), kind: 'auto', remarks: e.note || '', items: items.map(i => ({ lineId: i.lineId, req: i.req, code: i.code, name: i.name, uom: i.uom, qty: i.qty, remark: i.remark })) };
  S.entries.push(entry);
  items.forEach(i => {
    const l = S.lines.find(x => x.id === i.lineId);
    if (l) { l.status = 'issued'; l.issued.push({ slip: job.slip, serial: e.serial || '', at }); delete S.hold[l.id]; }
    if (S.stock[i.code]) S.stock[i.code].qty = Math.round((S.stock[i.code].qty - i.qty) * 1000) / 1000;
  });
  if (e.rname) { S.rnames = S.rnames || {}; S.rnames[job.rcv] = e.rname; if (S.stores[job.store] && !S.stores[job.store].rname) S.stores[job.store].rname = e.rname; }
  save();
  toast('Saved ' + job.slip + ', Serial ' + (e.serial || '–') + '.');
  render();
  if (S.queue && !job.adv) {
    const nx = nextQueueJob(); const slip = nx ? (plannedSlip(nx.ids) || nextSlip()) : '';
    if (nx && slip) { setTimeout(() => { toast('Queue: ' + nx.store + ', request ' + nx.req + ', Slip ' + slip); startJob(nx.store, slip, nx.rcv, nx.ids); }, 2500); return; }
    toast('Queue finished: nothing else can be issued today.');
  }
  if (S.funMode || job.fun) return; // Kitty mode: stay on Kitty until Close the door
  setTimeout(() => { if (N) N.showApp(); }, 2500);
}
window.jvOnReturnFromSite = () => render();
window.jvBack = () => {
  if (ui.picker) { ui.picker = null; renderPicker(); return true; }
  if (ui.drawer) { ui.drawer = false; renderDrawer(); return true; }
  if (ui.sheet) { ui.sheet = null; renderSheet(); return true; }
  if (ui.view) { ui.view = null; render(); return true; }
  if (ui.tab === 'set' && ui.setPage) { ui.setPage = null; render(); return true; }
  if (ui.tab !== 'home') { ui.tab = 'home'; render(); return true; }
  return false;
};

/* ---------------- render ---------------- */
/* ---------------- JV StoreOps: dashboard, tabs, returns, stock hub, alerts ---------------- */
const APP_NAME = 'JV StoreOps';
const TAB_OF = { pend: 'iss', find: 'stock' };
const SV = (d, sz, sw) => '<svg viewBox="0 0 24 24" width="' + (sz || 20) + '" height="' + (sz || 20) + '" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
const NI = {
  issue: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>', ret: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  stock: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>', rep: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 3v18"/>', list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
  done: '<path d="M4 12l5 5L20 6"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', up: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>', scr: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  pulse: '<path d="M3 12h4l3 7 4-14 3 7h4"/>', link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  shield: '<path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', warn: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17.2v.3"/>',
  zero: '<circle cx="12" cy="12" r="8"/><path d="M6.5 17.5l11-11"/>', clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>', chk: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  emp: '<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><path d="M16 6.5h5M16 10h5M17 13.5h4"/>', hist: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  dl: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', tasks: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>', box: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 9l2 2 4-4M7 15h10"/>',
  cloud: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z"/>', flask: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>', bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  gate: '<path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8M7 17h10"/>', cam: '<rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="12" cy="12.5" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/>', right: '<path d="M9 6l6 6-6 6"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', back: '<path d="M15 6l-6 6 6 6"/>'
};
const CAT = { issue: ['#E3ECFF', '#2856D8'], stock: ['#ECE6FF', '#5B3FD0'], count: ['#FFF0D4', '#9A5B00'], rep: ['#FFE3F0', '#B0246A'], cuims: ['#DFF5EA', '#0E7A4B'], data: ['#ECEEF2', '#3A4254'], red: ['#FFE4E8', '#C0264A'] };
const nic = (k, cat, s, r, is) => '<span class="nic2" style="width:' + (s || 42) + 'px;height:' + (s || 42) + 'px;border-radius:' + (r || 14) + 'px;background:' + CAT[cat][0] + ';color:' + CAT[cat][1] + '">' + SV(NI[k], is || 21) + '</span>';
const isoAdd = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return isoOf(d); };
function dashRange(p) {
  const t = today(), d = new Date(t + 'T12:00');
  if (p === 'week') { const k = (d.getDay() + 6) % 7, a = isoAdd(t, -k); return { a, b: t, pa: isoAdd(a, -7), pb: isoAdd(a, -1), lbl: 'This week', vs: 'last week' }; }
  if (p === 'month') { const a = t.slice(0, 8) + '01', pd = new Date(a + 'T12:00'); pd.setDate(0); const pb = isoOf(pd), pa = pb.slice(0, 8) + '01'; return { a, b: t, pa, pb, lbl: 'This month', vs: 'last month' }; }
  const y = isoAdd(t, -1); return { a: t, b: t, pa: y, pb: y, lbl: 'Today', vs: 'yesterday' };
}
const inR = (iso, a, b) => !!iso && iso >= a && iso <= b;
const retDay = r => r.recvDate || r.date;
function dashNums(a, b) {
  const E = S.entries.filter(e => inR(entryDate(e), a, b)), R = S.returns.filter(r => inR(retDay(r), a, b));
  return { slips: E.length, iArts: E.reduce((n, e) => n + (e.items.length || Number(e.count) || 0), 0), rets: R.length, rArts: R.reduce((n, r) => n + r.items.length, 0), E, R };
}
function delta(cur, prev, vs, goodUp) {
  const d = cur - prev; if (!d) return '<span class="dl2 eq">Same as ' + vs + '</span>';
  const up = d > 0, good = goodUp ? up : !up;
  return '<span class="dl2 ' + (good ? 'up' : 'dn') + '">' + (up ? '▲ ' : '▼ ') + Math.abs(d) + ' vs ' + vs + '</span>';
}
function spark(pts, col) {
  const w = 64, h = 24, mx = Math.max(1, ...pts);
  const P = pts.map((p, i) => (i * w / Math.max(1, pts.length - 1)).toFixed(1) + ' ' + (h - 2 - p / mx * (h - 4)).toFixed(1));
  return '<svg class="spk" width="64" height="24" viewBox="0 0 64 24"><path d="M' + P.join(' L') + '" fill="none" stroke="' + col + '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function series(days, fn) { const t = today(); return Array.from({ length: days }, (_, i) => fn(isoAdd(t, i - days + 1))); }
function areaChart(A, B, labels) {
  const W = 336, H = 120, n = A.length, mx = Math.max(2, ...A, ...B) * 1.15;
  const X = i => 8 + i * (W - 16) / Math.max(1, n - 1), Y = v => H - 6 - v / mx * (H - 16);
  const path = s => { let p = 'M' + X(0).toFixed(1) + ' ' + Y(s[0]).toFixed(1); for (let i = 1; i < n; i++) { const cx = ((X(i - 1) + X(i)) / 2).toFixed(1); p += ' C' + cx + ' ' + Y(s[i - 1]).toFixed(1) + ' ' + cx + ' ' + Y(s[i]).toFixed(1) + ' ' + X(i).toFixed(1) + ' ' + Y(s[i]).toFixed(1); } return p; };
  const fill = (s, id) => '<path d="' + path(s) + ' L' + X(n - 1).toFixed(1) + ' ' + H + ' L' + X(0).toFixed(1) + ' ' + H + ' Z" fill="url(#' + id + ')"/>';
  let s = '<svg width="100%" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="display:block"><defs><linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2856D8" stop-opacity=".26"/><stop offset="1" stop-color="#2856D8" stop-opacity="0"/></linearGradient><linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E0458C" stop-opacity=".2"/><stop offset="1" stop-color="#E0458C" stop-opacity="0"/></linearGradient></defs>';
  [20, 53, 86, 114].forEach(y => s += '<line x1="0" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#F0EEF6"/>');
  s += fill(A, 'gA') + '<path d="' + path(A) + '" fill="none" stroke="#2856D8" stroke-width="2.6"/>' + fill(B, 'gB') + '<path d="' + path(B) + '" fill="none" stroke="#E0458C" stroke-width="2.6"/>';
  s += '<circle cx="' + X(n - 1).toFixed(1) + '" cy="' + Y(A[n - 1]).toFixed(1) + '" r="4.5" fill="#fff" stroke="#2856D8" stroke-width="2.4"/><circle cx="' + X(n - 1).toFixed(1) + '" cy="' + Y(B[n - 1]).toFixed(1) + '" r="4.5" fill="#fff" stroke="#E0458C" stroke-width="2.4"/></svg>';
  const step = Math.ceil(n / 7);
  return s + '<div class="chx">' + labels.map((l, i) => i % step === 0 || i === n - 1 ? '<span' + (i === n - 1 ? ' class="on"' : '') + '>' + l + '</span>' : '').join('') + '</div>';
}
function kpi(k, cat, label, val, sub, dl, pts, a, v) {
  return '<button class="kp2" data-a="' + a + '"' + (v ? ' data-v="' + v + '"' : '') + '><span class="kl">' + nic(k, cat, 30, 10, 16) + label + '</span>' + spark(pts, CAT[cat][1]) + '<b class="kv">' + val + '</b><span class="ks">' + sub + '</span>' + (dl || '') + '</button>';
}
function dashData() {
  const per = ui.dper || 'today', rg = dashRange(per), t = today(), PL = plan(), D = { per, rg, t, PL };
  const sf = (k, fn, dv) => { try { D[k] = fn(); } catch (e) { D[k] = dv; } };
  sf('RQ', () => requests().filter(r => inR(r.date, rg.a, rg.b)).map(r => Object.assign(r, reqState(r, PL))), []);
  sf('pend', () => S.lines.filter(isPending), []);
  sf('ready', () => D.pend.filter(l => PL[l.id] === 'issue'), []);
  sf('cur', () => dashNums(rg.a, rg.b), { slips: 0, iArts: 0, rets: 0, rArts: 0, E: [], R: [] });
  sf('short', () => { const A = {}; D.pend.forEach(l => { const a = A[l.code] = A[l.code] || { code: l.code, name: itemName(l.code), uom: itemUom(l.code), stock: S.stock[l.code] ? Number(S.stock[l.code].qty) || 0 : 0, need: 0, reqs: new Set(), stores: new Set() }; a.need += Number(l.qty) || 0; a.reqs.add(l.req); a.stores.add(l.store); });
    return Object.values(A).map(a => Object.assign(a, { need: Math.round(a.need * 1000) / 1000, after: Math.round((a.stock - a.need) * 1000) / 1000 })).filter(a => a.after < 0).sort((x, y) => x.after - y.after); }, []);
  sf('notOn', () => S.returns.filter(r => !r.serial), []);
  sf('own', () => (S.counts || []).filter(c => c.date === t && c.mode !== 'emp').sort((x, y) => (y.id || 0) - (x.id || 0))[0] || null, null);
  sf('emp', () => (EMP().sessions || []).filter(x => x.status !== 'void' && x.status !== 'discarded' && String(x.createdAt || '').slice(0, 10) === t).sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)))[0] || null, null);
  sf('tasks', () => taskList().map(x => [x[0], x[1], taskStatus(x[0], t)]), []);
  sf('exp', () => expiryRows().filter(r => r.left <= expDays()), []);
  sf('zw', () => zwRows().filter(r => r.alert), []);
  return D;
}
function dTile(o) { return '<button class="dt2' + (o.wide ? ' wide' : '') + (o.sm ? ' sm' : '') + '" data-a="' + (o.a || 'dashSh') + '"' + (o.v != null ? ' data-v="' + esc(o.v) + '"' : '') + '><span class="dch">' + ico('right', 14) + '</span><span class="dl"><i class="dd-' + (o.dot || 'na') + '"></i>' + o.label + '</span><b class="' + (o.vc || '') + '">' + o.val + (o.unit ? '<small>' + o.unit + '</small>' : '') + '</b>' + (o.det ? '<span class="ddet">' + o.det + '</span>' : '') + (o.extra || '') + '</button>'; }
function vDash() {
  const D = dashData(), per = D.per, rg = D.rg, t = D.t, T = (fn) => { try { return fn(); } catch (e) { return ''; } };
  let h = '<main style="padding-top:4px" class="dash3">';
  if (S.updateInfo && S.updateInfo.newer) h += '<button class="banner t-in tap" data-a="goUpdate" style="border:0"><b>Update ' + esc(S.updateInfo.tag) + ' available.</b> Tap to install.</button>';
  if (!S.me.name) h += '<button class="banner t-pt tap" data-a="goProfile" style="border:0"><b>Add your name and emp code</b> so entries and PDFs show who made them.</button>';
  h += '<div class="per2">' + [['today', 'Today'], ['week', 'Week'], ['month', 'Month']].map(([k, l]) => '<button data-a="dPer" data-v="' + k + '" class="' + (per === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  const rl = per === 'today' ? 'today' : per === 'week' ? 'this week' : 'this month';
  h += '<div class="dsl">ISSUES<span>tap any box for details</span></div><div class="dg">';
  h += T(() => { const open = D.RQ.filter(r => r.st !== 'done').length, done = D.RQ.length - open, pc = D.RQ.length ? Math.round(done / D.RQ.length * 100) : 0;
    return dTile({ v: 'req', dot: open ? 'bl' : 'ok', label: 'Requests ' + rl, val: num(D.RQ.length), det: D.RQ.length ? num(done) + ' done · <span class="' + (open ? 'red' : 'grn') + '">' + num(open) + ' open</span>' : 'No requests', extra: '<span class="dbar"><i style="width:' + pc + '%;background:#2BB673"></i></span>' }); });
  h += T(() => { const n = new Set(D.ready.map(l => l.req)).size; return dTile({ v: 'ready', dot: D.ready.length ? 'ok' : 'na', label: 'Ready to issue', val: num(D.ready.length), unit: 'articles', vc: D.ready.length ? 'grn' : '', det: D.ready.length ? 'in ' + n + ' request' + (n === 1 ? '' : 's') : 'Nothing ready now' }); });
  h += T(() => { const E = D.cur.E.slice().sort((x, y) => String(x.slip).localeCompare(String(y.slip), undefined, { numeric: true })); return dTile({ v: 'slips', dot: E.length ? 'ok' : 'na', label: 'Slips done', val: num(E.length), unit: E.length ? '· ' + num(D.cur.iArts) + ' art.' : '', det: E.length ? 'Slip ' + esc(E[0].slip) + (E.length > 1 ? ' – ' + esc(E[E.length - 1].slip) : '') : 'None ' + rl }); });
  h += T(() => dTile({ v: 'short', dot: D.short.length ? 'no' : 'ok', label: 'Short of stock', val: num(D.short.length), unit: 'articles', vc: D.short.length ? 'red' : 'grn', det: D.short.length ? esc(D.short[0].name.length > 16 ? D.short[0].name.slice(0, 15) + '…' : D.short[0].name) + ' −' + num(-D.short[0].after) + (D.short.length > 1 ? ' · +' + (D.short.length - 1) + ' more' : '') : 'Stock covers all pending' }));
  h += T(() => { const P = D.pend, rq = new Set(P.map(l => l.req)).size, st = new Set(P.map(l => l.store)).size, old = P.reduce((m, l) => Math.max(m, days(l.date)), 0), a0 = P.filter(l => days(l.date) <= 0).length, a1 = P.filter(l => days(l.date) === 1).length, a2 = P.length - a0 - a1, tot = Math.max(1, P.length);
    return dTile({ v: 'pend', wide: 1, dot: !P.length ? 'ok' : old > 2 ? 'no' : old ? 'gd' : 'bl', label: 'Pending (all days)', val: num(P.length), unit: 'articles', det: P.length ? 'from ' + rq + ' request' + (rq === 1 ? '' : 's') + ' · ' + st + ' store' + (st === 1 ? '' : 's') + (old ? ' · oldest <span class="' + (old > 2 ? 'red' : 'amb') + '">' + old + (old === 1 ? ' day' : ' days') + '</span>' : '') : 'Nothing pending',
      extra: P.length ? '<span class="dbar"><i style="width:' + (a0 / tot * 100) + '%;background:#2BB673"></i><i style="width:' + (a1 / tot * 100) + '%;background:#E8A33D"></i><i style="width:' + (a2 / tot * 100) + '%;background:#E0245E"></i></span><span class="ddet"><i class="lg" style="background:#2BB673"></i>' + a0 + ' today <i class="lg" style="background:#E8A33D"></i>' + a1 + ' yesterday <i class="lg" style="background:#E0245E"></i>' + a2 + ' older</span>' : '' }); });
  h += '</div><div class="dsl">RETURNS &amp; STOCK</div><div class="dg dg3">';
  h += T(() => dTile({ v: 'rets', sm: 1, dot: D.cur.rets ? 'bl' : 'na', label: 'Returns', val: num(D.cur.rets), det: num(D.cur.rArts) + (D.cur.rArts === 1 ? ' article' : ' articles') }));
  h += T(() => dTile({ v: 'noncuims', sm: 1, dot: D.notOn.length ? 'gd' : 'ok', label: 'Not on CUIMS', val: num(D.notOn.length), vc: D.notOn.length ? 'amb' : '', det: D.notOn.length ? esc(D.notOn[0].no || '') + (D.notOn.length > 1 ? ' +' + (D.notOn.length - 1) : '') : 'All on CUIMS' }));
  h += T(() => { const at = S.stockAt, fresh = at && Date.now() - new Date(at).getTime() < 24 * 3600e3, n = Object.keys(S.stock || {}).length; return dTile({ v: 'stock', sm: 1, dot: !at ? 'no' : fresh ? 'ok' : 'gd', label: 'Live stock', val: at ? (isoOf(new Date(at)) === t ? clk(at).replace(/ (AM|PM)$/, '') : fmtShort(isoOf(new Date(at)))) : '–', unit: at && isoOf(new Date(at)) === t ? clk(at).slice(-2) : '', det: at ? n.toLocaleString('en-IN') + ' items' : 'Not uploaded' }); });
  h += '</div>';
  { const tk = D.tasks, dn = tk.filter(x => x[2] === 'done').length;
    h += '<div class="dsl">DAILY WORK<span>' + dn + ' of ' + tk.length + ' tasks done</span></div><div class="dg">';
    h += T(() => { const c = D.own; if (!c) return dTile({ a: 'taskOpen', v: 'count', sm: 1, dot: 'no', label: 'Own cycle count', val: '–', det: 'Not started today' }); const n = (c.items || []).length, k = (c.items || []).filter(i => i.physical !== '' && i.physical != null).length, lk = c.status === 'done';
      return dTile({ a: 'taskOpen', v: 'count', sm: 1, dot: lk ? 'ok' : 'gd', label: 'Own cycle count', val: num(k), unit: '/ ' + n, det: lk ? '<span class="grn">Locked' + (c.doneAt ? ' ' + clk(c.doneAt) : '') + '</span>' : '<span class="amb">Counting · not locked</span>' }); });
    h += T(() => { const x = D.emp; if (!x) return dTile({ a: 'empOpen', sm: 1, dot: 'na', label: 'Emp cycle count', val: '–', det: 'Not started today' }); const n = (x.people || []).length, lk = x.status === 'done';
      return dTile({ a: 'empOpen', sm: 1, dot: lk ? 'ok' : 'gd', label: 'Emp cycle count', val: num(n), unit: n === 1 ? 'person' : 'people', det: lk ? '<span class="grn">Locked' + (x.doneAt ? ' ' + clk(x.doneAt) : '') + '</span>' : '<span class="amb">In progress</span>' }); });
    h += T(() => dTile({ a: 'taskLog', wide: 1, sm: 1, dot: dn === tk.length ? 'ok' : new Date().getHours() >= 18 ? 'no' : 'gd', label: 'Today\'s tasks', val: dn, unit: '/ ' + tk.length, extra: '<span class="dchips">' + tk.map(x => '<span class="' + (x[2] === 'done' ? 'c-ok' : x[2] === 'skip' ? 'c-gy' : 'c-no') + '">' + esc(x[1]) + '</span>').join('') + '</span>' }));
    h += T(() => { const ex = D.exp, gone = ex.filter(r => r.left < 0).length; return dTile({ a: 'expOpen', sm: 1, dot: gone ? 'no' : ex.length ? 'gd' : 'ok', label: 'Expiring batches', val: num(ex.length), vc: gone ? 'red' : ex.length ? 'amb' : '', det: ex.length ? (gone ? gone + ' expired · ' : '') + 'within ' + expDays() + ' days' : 'None within ' + expDays() + ' days' }); });
    h += T(() => dTile({ a: 'zwOpen', sm: 1, dot: D.zw.length ? 'no' : 'ok', label: 'Zero-stock watch', val: num(D.zw.length), vc: D.zw.length ? 'red' : 'grn', det: D.zw.length ? 'above zero' : 'All OK' }));
    h += '</div>'; }
  h += '<div class="dfab"><button class="btn main" data-a="newReq">' + ico('plus', 16) + ' New issue</button><button class="btn dret" data-a="newReturn">' + ico('plus', 16) + ' New return</button></div>';
  return h + '</main>';
}
function shDash() {
  const k = (ui.sheet || {}).v, D = dashData(), rl = D.rg.lbl.toLowerCase(), go = (a, v, l, main) => '<button class="btn full' + (main ? ' main' : '') + '" data-a="dashGo" data-v="' + esc(a + '|' + (v || '')) + '">' + l + '</button>';
  const head = t => '<div class="row"><h2>' + t + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>', big = A => '<div class="dbig">' + A.map(([v, l, c]) => '<div><b class="' + (c || '') + '">' + v + '</b><span>' + l + '</span></div>').join('') + '</div>';
  const rq = r => { const tot = r.lines.length; return '<button class="drow" data-a="openReq" data-v="' + esc(r.req) + '"><span class="rn2">' + esc(r.req) + '</span><b>' + esc(r.store) + '</b><span class="ddet">' + r.w.length + ' left of ' + tot + ' · ' + r.can.length + ' ready</span>' + pill(r.st === 'done' ? 'Done' : r.st === 'full' ? 'Ready' : r.st === 'part' ? 'Part ready' : 'No stock', r.st === 'done' || r.st === 'full' ? 'c-ok' : r.st === 'part' ? 'c-gd' : 'c-no') + '</button>'; };
  const list = (L, f, empty, max) => L.length ? '<div class="card dlist">' + L.slice(0, max || 60).map(f).join('') + '</div>' + (L.length > (max || 60) ? '<div class="note">Showing ' + (max || 60) + ' of ' + L.length + '.</div>' : '') : '<div class="card pad note">' + empty + '</div>';
  if (k === 'req') { const R = D.RQ.slice().sort((a, b) => (a.st === 'done') - (b.st === 'done')), open = R.filter(r => r.st !== 'done').length; return head('Requests · ' + rl) + big([[R.length, 'requests'], [R.length - open, 'done', 'grn'], [open, 'open', open ? 'red' : '']]) + list(R, rq, 'No requests ' + rl + '.') + go('tab', 'iss', 'Open Issues', 1); }
  if (k === 'ready') { const ids = new Set(D.ready.map(l => l.req)), R = requests().map(r => Object.assign(r, reqState(r, D.PL))).filter(r => ids.has(r.req) && r.can.length); return head('Ready to issue') + big([[D.ready.length, 'articles', 'grn'], [R.length, 'requests'], [new Set(R.map(r => r.store)).size, 'stores']]) + list(R, rq, 'Nothing is ready right now.') + go('tab', 'iss', 'Open Issues', 1); }
  if (k === 'slips') { const E = D.cur.E.slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || ''))); return head('Slips done · ' + rl) + big([[E.length, 'slips'], [num(D.cur.iArts), 'articles'], [new Set(E.map(e => e.store)).size, 'stores']]) +
    list(E, e => '<div class="drow"><span class="rn2">' + esc(e.slip) + '</span><b>' + esc(e.store || '') + '</b><span class="ddet">' + ((e.items || []).length || Number(e.count) || 0) + ' articles' + (e.at ? ' · ' + clk(e.at) : '') + '</span></div>', 'No slips ' + rl + '.') + go('doneOpen', '', 'Open done list', 1); }
  if (k === 'short') { const L = D.short; return head('Short of stock · ' + L.length + ' article' + (L.length === 1 ? '' : 's')) + big([['−' + num(-L.reduce((n, a) => n + a.after, 0)), 'total short', 'red'], [new Set(L.flatMap(a => [...a.reqs])).size, 'requests waiting'], [new Set(L.flatMap(a => [...a.stores])).size, 'stores']]) +
    list(L, a => '<div class="drow"><b>' + esc(a.name) + '</b><span class="rn2">' + a.reqs.size + ' req' + (a.reqs.size === 1 ? '' : 's') + '</span><span class="dv red">' + num(a.stock) + ' / ' + num(a.need) + ' · −' + num(-a.after) + '</span></div>', 'Stock covers everything pending.') + (L.length ? go('pendShort', '', 'Pending PDF · only short', 1) : '') + go('artsOpen', '', 'Open Pending articles'); }
  if (k === 'pend') { const G = {}; D.pend.forEach(l => { const g = G[l.store] = G[l.store] || { st: l.store, n: 0, r: new Set(), old: 0 }; g.n++; g.r.add(l.req); g.old = Math.max(g.old, days(l.date)); }); const L = Object.values(G).sort((a, b) => b.old - a.old || b.n - a.n);
    return head('Pending · all days') + big([[D.pend.length, 'articles'], [new Set(D.pend.map(l => l.req)).size, 'requests'], [L.length, 'stores']]) + list(L, g => '<div class="drow"><b>' + esc(g.st) + '</b><span class="ddet">' + g.n + ' articles · ' + g.r.size + ' req' + (g.r.size === 1 ? '' : 's') + '</span><span class="dv ' + (g.old > 2 ? 'red' : g.old ? 'amb' : '') + '">' + (g.old ? g.old + (g.old === 1 ? ' day' : ' days') : 'today') + '</span></div>', 'Nothing pending.') + go('tab', 'pend', 'Open Pending', 1) + go('artsOpen', '', 'Pending articles'); }
  if (k === 'rets' || k === 'noncuims') { const L = (k === 'rets' ? D.cur.R : D.notOn).slice().sort((a, b) => String(retDay(b)).localeCompare(String(retDay(a))));
    return head(k === 'rets' ? 'Returns · ' + rl : 'Returns not on CUIMS') + big([[L.length, 'returns'], [L.reduce((n, r) => n + (r.items || []).length, 0), 'articles'], [L.filter(r => !r.serial).length, 'not on CUIMS', L.some(r => !r.serial) ? 'amb' : '']]) +
      list(L, r => '<div class="drow"><span class="rn2">' + esc(r.no || '') + '</span><b>' + esc(r.store || '') + '</b><span class="ddet">' + (r.items || []).length + ' articles · ' + esc(fmtShort(retDay(r))) + '</span>' + pill(r.serial ? 'On CUIMS' : 'Not on CUIMS', r.serial ? 'c-ok' : 'c-gd') + '</div>', k === 'rets' ? 'No returns ' + rl + '.' : 'All returns are on CUIMS.') + go('tab', 'ret', 'Open Returns', 1); }
  if (k === 'stock') { const V = Object.values(S.stock || {}), z = V.filter(x => !(x.qty > 0)).length; return head('Live stock') + big([[V.length.toLocaleString('en-IN'), 'items'], [z.toLocaleString('en-IN'), 'at zero'], [D.short.length, 'short for pending', D.short.length ? 'red' : '']]) + '<div class="card pad note">' + esc(stockAge()) + '</div>' + go('openMgr', '', 'Update stock', 1) + go('tab', 'stock', 'Open Stock'); }
  return head('Details') + '<div class="note">Nothing to show.</div>';
}

function alertDays() { return ((S.uiPrefs || {}).alertDays) || 3; }
function alertList() {
  const A = [], PL = plan(), t = today(), N = alertDays();
  const old = requests().map(r => Object.assign(r, reqState(r, PL))).filter(r => r.w.length && days(r.date) >= N);
  if (old.length) A.push({ id: 'old:' + old.length + ':' + t, k: 'clock', c: 'red', t: old.length + ' request' + (old.length === 1 ? '' : 's') + ' pending ' + N + '+ days', s: old.slice(0, 3).map(r => r.req + ' ' + r.store).join(' · ') + (old.length > 3 ? '…' : ''), a: 'tab', v: 'pend', g: 'iss' });
  const nr = S.returns.filter(r => !r.serial);
  if (nr.length) A.push({ id: 'ret:' + nr.map(r => r.id).join(','), k: 'ret', c: 'rep', t: nr.length + ' return' + (nr.length === 1 ? '' : 's') + ' not on CUIMS', s: nr.slice(0, 3).map(r => r.no).join(', ') + (nr.length > 3 ? '…' : '') + ' need a serial', a: 'tab', v: 'ret', g: 'ret' });
  const er = ERP().runs[0];
  if (er && er.status === 'done') { const e = erpRows(er).filter(x => erpFOk('err', x)).length; A.push({ id: 'erp:' + er.id, k: 'warn', c: 'stock', t: e ? 'ERP Variance · ' + e + ' differences' : 'ERP Variance · all OK', s: 'Ration Store · ' + fmtShort(isoOf(new Date(er.doneAt || er.at))) + ', ' + hm12(er.doneAt || er.at), a: 'erpOpen', v: er.id, g: 'stock' }); }
  try { const ex = expiryRows().filter(r => r.left <= expDays()); if (ex.length) A.push({ id: 'exp:' + ex.length + ':' + t, k: 'clock', c: 'count', t: ex.length + ' batch' + (ex.length === 1 ? '' : 'es') + ' expire within ' + expDays() + ' days', s: ex.slice(0, 2).map(r => r.name).join(', ') + (ex.length > 2 ? ' and more' : ''), a: 'expOpen', g: 'stock' }); } catch (e) {}
  try { const z = zwRows().filter(r => r.alert); if (z.length) A.push({ id: 'zw:' + z.length + ':' + t, k: 'zero', c: 'stock', t: z.length + ' order-only article' + (z.length === 1 ? '' : 's') + ' above zero', s: 'Zero-stock watch', a: 'zwOpen', g: 'stock' }); } catch (e) {}
  if (!S.stockAt || Date.now() - new Date(S.stockAt).getTime() > 24 * 3600e3) A.push({ id: 'stk:' + (S.stockAt || 'none') + ':' + t, k: 'pulse', c: 'cuims', t: S.stockAt ? 'Live stock is more than a day old' : 'No live stock yet', s: stockAge(), a: 'openMgr', g: 'stock' });
  try { const L = taskList(), left = L.filter(x => taskStatus(x[0], t) !== 'done'); if (left.length && new Date().getHours() >= 18) A.push({ id: 'task:' + t + ':' + left.length, k: 'tasks', c: 'count', t: left.length + ' of today\'s tasks left', s: left.slice(0, 3).map(x => x[1]).join(', '), a: 'taskLog', g: 'app' }); } catch (e) {}
  if (S.updateInfo && S.updateInfo.newer) A.push({ id: 'upd:' + S.updateInfo.tag, k: 'up', c: 'data', t: 'Update ' + S.updateInfo.tag + ' available', s: 'Tap to install', a: 'goUpdate', g: 'app' });
  if (S.testMode) A.push({ id: 'test', k: 'flask', c: 'data', t: 'Test mode is on', s: 'Your real data is hidden', a: 'testToggle', g: 'app' });
  return A;
}
function alertSeen() { S.uiPrefs = S.uiPrefs || {}; S.uiPrefs.seen = S.uiPrefs.seen || {}; return S.uiPrefs.seen; }
function alertNew() { const s = alertSeen(); return alertList().filter(a => !s[a.id]).length; }
function alertRow(x) { const s = alertSeen(); return '<button class="al2' + (s[x.id] ? '' : ' un') + '" data-a="alertGo" data-v="' + esc(x.id) + '">' + nic(x.k, x.c, 38, 12, 19) + '<span><b>' + esc(x.t) + '</b><span>' + esc(x.s) + '</span></span>' + ico('right', 18) + '</button>'; }
function vAlerts() {
  const A = alertList(), s = alertSeen(), g = ui.alg || 'all', G = [['all', 'All'], ['iss', 'Issues'], ['ret', 'Returns'], ['stock', 'Stock'], ['app', 'App']];
  const L = A.filter(x => g === 'all' || x.g === g), nw = L.filter(x => !s[x.id]), old = L.filter(x => s[x.id]);
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Alerts</h1><div class="sub">' + (alertNew() ? alertNew() + ' new' : 'All read') + '</div></div></header><main>';
  h += '<div class="fch">' + G.map(([k, l]) => { const n = A.filter(x => k === 'all' || x.g === k).length; return '<button data-a="alg" data-v="' + k + '" class="' + (g === k ? 'on' : '') + '">' + l + '<i>' + n + '</i></button>'; }).join('') + '</div>';
  if (nw.length) h += '<div class="row" style="justify-content:space-between"><div class="sect" style="margin:0">New</div><button class="lnk" data-a="alertsRead">Mark all read</button></div><div class="card rql">' + nw.map(alertRow).join('') + '</div>';
  if (old.length) h += '<div class="sect">Earlier</div><div class="card rql">' + old.map(alertRow).join('') + '</div>';
  if (!L.length) h += '<div class="card pad note" style="text-align:center">Nothing needs attention. All good.</div>';
  h += '<div class="card pad col" style="gap:8px"><b>Pending counts as old after</b><div class="seg">' + [2, 3, 5, 7].map(n => '<button data-a="alDays" data-v="' + n + '" class="' + (alertDays() === n ? 'on' : '') + '">' + n + ' days</button>').join('') + '</div></div>';
  return h + '</main>';
}
/* ---- tab views ---- */
function injMain(html, extra) { const i = html.indexOf('<main'); if (i < 0) return extra + html; const j = html.indexOf('>', i); return html.slice(0, j + 1) + extra + html.slice(j + 1); }
function issSeg(on) {
  const PL = plan(), t = today(), R = requests().filter(r => r.date === t).map(r => Object.assign(r, reqState(r, PL))), open = R.filter(r => r.st !== 'done').length;
  const pend = S.lines.filter(isPending).length, dn = S.entries.filter(e => entryDate(e) === t).length;
  return '<div class="seg2"><button data-a="tab" data-v="iss" class="' + (on === 'iss' ? 'on' : '') + '">Today<i>' + open + '</i></button><button data-a="tab" data-v="pend" class="' + (on === 'pend' ? 'on' : '') + '">Pending<i>' + pend + '</i></button><button data-a="doneOpen">Done<i>' + dn + '</i></button></div>';
}
const tool = (a, k, cat, l, v) => '<button class="tl2" data-a="' + a + '"' + (v ? ' data-v="' + v + '"' : '') + '>' + nic(k, cat, 40, 13, 20) + '<span>' + l + '</span></button>';
function issTools() {
  return '<div class="tools2">' + tool('batchReq', 'grid', 'issue', 'Batch add') + tool('upload', 'up', 'issue', 'Upload') + tool('dBulk', 'pen', 'issue', 'Edit all') + tool('artsOpen', 'list', 'issue', 'Pending articles') +
    tool('openSite', 'scr', 'cuims', 'Issue CUIMS') + tool('lkOpen', 'link', 'cuims', 'Link serials') + tool('vrList', 'shield', 'cuims', 'Verify on CUIMS') + tool('doneOpen', 'done', 'issue', 'Done list') + '</div>';
}
function vIss() {
  ui._iss = true; let h; try { h = vHome().replace(/<section class="hero">[\s\S]*?<\/section>/, ''); } finally { ui._iss = false; }
  const head = '<header class="top"><div><h1>Issues</h1><div class="sub">Requests, pending and done</div></div><button class="btn sm main" data-a="newReq">+ New issue</button></header>';
  return head + injMain(h, issSeg('iss') + issTools());
}
function vIssPend() {
  const h = vPend();
  return h.indexOf('<main') >= 0 ? injMain(h, issSeg('pend')) : issSeg('pend') + h;
}
function vRet() {
  const t = today(), T = S.returns.filter(r => retDay(r) === t), nr = S.returns.filter(r => !r.serial), wk = S.returns.filter(r => inR(retDay(r), isoAdd(t, -6), t));
  let h = '<header class="top"><div><h1>Returns</h1><div class="sub">Store returns and the Return Register</div></div></header><main>';
  h += '<div class="kgrid">' + kpi('ret', 'rep', 'Returned today', num(T.reduce((n, r) => n + r.items.length, 0)), 'articles · ' + T.length + ' entries', '<span class="dl2 eq">' + wk.length + ' this week</span>', series(7, d => S.returns.filter(r => retDay(r) === d).length), 'tab', 'ret') +
    kpi('scr', 'cuims', 'On CUIMS', S.returns.length ? num(S.returns.length - nr.length) + ' of ' + num(S.returns.length) : '0', 'returns with a serial', nr.length ? '<span class="dl2 dn">' + nr.length + ' still to enter</span>' : '<span class="dl2 up">All entered</span>', series(7, d => S.returns.filter(r => retDay(r) === d && r.serial).length), 'tab', 'ret') + '</div>';
  return h + vReg('return');
}
function vStk() {
  const er = ERP().runs[0], ee = er && er.status === 'done' ? erpRows(er).filter(x => erpFOk('err', x)).length : null;
  let zn = 0, xn = 0; try { zn = zwRows().filter(r => r.alert).length; } catch (e) {} try { xn = expiryRows().filter(r => r.left <= expDays()).length; } catch (e) {}
  const tile = (a, k, cat, t, s, n, bd) => '<button class="tile2" data-a="' + a + '">' + nic(k, cat, 40, 13, 20) + (bd ? '<span class="bd2 ' + bd[0] + '">' + bd[1] + '</span>' : '') + '<b>' + t + '</b>' + (n != null ? '<span class="tn" style="color:' + CAT[cat][1] + '">' + n + '</span>' : '') + '<span class="ts2">' + s + '</span></button>';
  let h = '<header class="top"><div><h1>Stock</h1><div class="sub">Ration Store · live stock, checks and counts</div></div></header><main>';
  h += '<button class="srch2" data-a="tab" data-v="find">' + SV(NI.search, 20) + '<span>Search any item, slip or store…</span></button>';
  h += stockCard();
  h += '<div class="sect c-stock">Stock checks</div><div class="tgrid">' + tile('erpOpen', 'warn', 'stock', 'ERP Variance', ee == null ? 'Stock report vs Issue screen' : 'Last check · ' + fmtShort(isoOf(new Date(er.doneAt || er.at))), ee, ee ? ['r', 'Variance'] : null) +
    tile('zwOpen', 'zero', 'stock', 'Zero-stock watch', 'Order-only articles', zn, zn ? ['r', 'Check'] : null) + tile('expOpen', 'clock', 'stock', 'Expiry Tracker', 'Within ' + expDays() + ' days', xn, xn ? ['y', 'Soon'] : null) + tile('stockOpen', 'search', 'stock', 'Live stock search', 'Needed vs free qty', null) + '</div>';
  h += '<div class="sect c-count">Counting</div><div class="tgrid">' + tile('dCount', 'chk', 'count', 'Daily Count Cycle', 'Physical vs system', null) + tile('empOpen', 'emp', 'count', 'Employee Cycle Count', 'Staff count on paper · rounds', null) + '</div>';
  h += '<button class="card row2" data-a="countLog">' + nic('hist', 'count', 40, 13, 20) + '<span><b>Count history</b><span>All past counts and differences</span></span>' + ico('right', 18) + '</button>';
  return h + '</main>';
}
function vRep() {
  const hub = '<div class="tools2" style="grid-template-columns:repeat(3,1fr)">' + tool('dData', 'dl', 'rep', 'Downloads') + tool('consOpen', 'rep', 'rep', 'Consumption') + tool('doneOpen', 'done', 'rep', 'Done list') +
    tool('taskLog', 'tasks', 'rep', 'Task log') + tool('countLog', 'hist', 'count', 'Count history') + tool('vrList', 'shield', 'cuims', 'Verify on CUIMS') + '</div>';
  return injMain(vReg(), hub);
}

function render() {
  const app = document.getElementById('app');
  const y = window.scrollY;
  app.innerHTML = appBar() + (S.testMode ? '<div class="testbar"><span><b>TEST MODE</b> · your real data is safe and hidden. Cloud backup is paused. Entries submitted on CUIMS are still real.</span><button class="btn sm" data-a="testToggle">Exit</button></div>' : '') + (window.XV && ui.view && XV[ui.view] ? XV[ui.view]() : ui.view === 'alerts' ? vAlerts() : ui.view === 'linkReview' ? vLinkReview() : ui.view === 'vreport' ? vReport() : ui.view === 'vreports' ? vReportList() : ui.view === 'countList' ? vCountList() : ui.view === 'manage' ? vManage() : ui.view === 'stock' ? vStock() : ui.view === 'cons' ? vCons() : ui.view === 'arts' ? vArts() : ui.view === 'check' ? vCheck() : ui.view === 'done' ? vDone() : ui.view === 'expiry' ? vExpiry() : ui.view === 'zwatch' ? vZeroWatch() : ui.view === 'erp' ? vErp() : ui.view === 'zwRules' ? vZwRules() : ui.view === 'countStart' ? vCountStart() : ui.view === 'emp' ? vEmp() : ui.view === 'empStaff' ? vEmpStaff() : ui.view === 'empIgnore' ? vEmpIgnore() : ui.view === 'empSess' ? vEmpSess() : ui.view === 'empLog' ? vEmpLog() : ui.view === 'count' ? vCount() : ui.view === 'countLog' ? vCountLog() : ui.view === 'taskLog' ? vTaskLog() : ui.view === 'req' ? vReq() : ({ home: vDash, iss: vIss, pend: vIssPend, ret: vRet, stock: vStk, reg: vRep, find: vFind, set: vSet })[ui.tab]());
  document.querySelector('#tabs .in').innerHTML = TABS.map(([k, l]) => '<button data-a="tab" data-v="' + k + '" class="' + ((ui.tab === k || TAB_OF[ui.tab] === k) && !ui.view ? 'on' : '') + '" aria-label="' + l + '"><span class="nic">' + ICON[k] + '</span><span class="nl">' + l + '</span></button>').join('');
  renderDrawer();
  paintSync();
  enhanceDates(document.getElementById('app'));
  enhanceRcv(document.getElementById('app'));
  if (ui.lastReq) flashReq(ui.lastReq);
  window.scrollTo(0, y);
}
function renderSheet() {
  const el = document.getElementById('sheet');
  if (!ui.sheet) { el.innerHTML = ''; return; }
  const k = ui.sheet.kind;
  const body = (window.XS && XS[k]) ? safeSh(XS[k]) : k === 'syncInfo' ? safeSh(shSyncInfo) : k === 'dash' ? safeSh(shDash) : k === 'late' ? shLate() : k === 'batches' ? shBatches() : k === 'empCp' ? shEmpCp() : k === 'empZoom' ? '<div class="row"><h2>Signed sheet</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><img src="' + esc(ui.sheet.src) + '" style="width:100%;border-radius:14px">' : k === 'zwAdd' ? shZwAdd() : k === 'link' ? shLink() : k === 'retBatch' ? shRetBatch() : k === 'paperDay' ? shPaperDay() : k === 'manReq' ? shManReq() : k === 'mslips' ? shMslips() : k === 'reqStatus' ? shReqStatus() : k === 'corr' ? shCorr() : k === 'batch' ? shBatch() : k === 'newReq' ? shNewReq() : k === 'export' ? shExport() : k === 'erpArt' ? shErpArt() : k === 'erpStock' ? shErpStock() : k === 'zrImp' ? shZrImp() : k === 'rai' ? shRai() : k === 'artHist' ? shArtHist() : k === 'rcvFind' ? shRcvFind() : k === 'empXl' ? shEmpXl() : k === 'pdfPrev' ? shPdfPrev() : k === 'cadd' ? shCountAdd() : k === 'rcorr' ? shRcorr() : k === 'signPad' ? shSignPad() : k === 'signPrev' ? shSignPrev() : k === 'crop' ? shCrop() : k === 'backups' ? shBackups() : k === 'start' ? shStart() : k === 'upload' ? shUpload() : k === 'entry' ? shEntry() : k === 'return' ? shReturn() : k === 'editReq' ? shEditReq() : k === 'bulk' ? shBulk() : k === 'mark' ? shMark() : '';
  const sc = el.querySelector('.sheet') ? el.querySelector('.sheet').scrollTop : 0;
  el.innerHTML = '<div class="sheetbg" data-a="bgClose"><div class="sheet" role="dialog" aria-modal="true">' + body + '</div></div>';
  el.querySelector('.sheet').scrollTop = sc;
  enhanceDates(document.getElementById('sheet'));
  enhanceRcv(document.getElementById('sheet'));
  if (k === 'signPad') sigPadInit();
}
const SORT_OPTS = [['reqdate', 'Day, then Request No'], ['req_asc', 'Request No, low to high'], ['req_desc', 'Request No, high to low'], ['name_asc', 'Store name A to Z'], ['name_desc', 'Store name Z to A'],
  ['date_asc', 'Date, oldest first'], ['date_desc', 'Date, newest first'], ['custom', 'My store order'], ['stock', 'Stock priority (most ready first)'], ['size', 'Most articles first']];
function getSort(k) { S.uiPrefs = S.uiPrefs || {}; S.uiPrefs.sort = S.uiPrefs.sort || {}; return S.uiPrefs.sort[k] || 'reqdate'; }
function setSort(k, v) { getSort(k); S.uiPrefs.sort[k] = v; writeLocal(); }
function cmpSort(how, a, b) {
  const rq = (x, y) => String(x.req || '').localeCompare(String(y.req || ''), undefined, { numeric: true });
  const da = String(a.date || ''), db = String(b.date || '');
  switch (how) {
    case 'req_asc': return rq(a, b); case 'req_desc': return rq(b, a);
    case 'name_asc': return String(a.store).localeCompare(String(b.store)) || rq(a, b); case 'name_desc': return String(b.store).localeCompare(String(a.store)) || rq(a, b);
    case 'date_asc': return da.localeCompare(db) || rq(a, b); case 'date_desc': return db.localeCompare(da) || rq(a, b);
    case 'custom': return byStore(a.store, b.store) || rq(a, b); case 'stock': return (b.ready || 0) - (a.ready || 0) || rq(a, b); case 'size': return (b.size || 0) - (a.size || 0) || rq(a, b);
    default: return db.localeCompare(da) || rq(a, b);
  }
}
function sortBy(list, how, acc) { return list.sort((x, y) => cmpSort(how, acc(x), acc(y))); }
const PICKS = {};
function pickBtn(id, cfg, label) { PICKS[id] = cfg; const cur = (cfg.opts.find(o => o[0] === cfg.val) || [])[1]; return '<button type="button" class="pickbtn' + (cfg.full ? ' full' : '') + '" data-a="pick" data-v="' + id + '"><span>' + esc(label ? label + (cur ? ': ' + cur : '') : cur || cfg.placeholder || 'Choose') + '</span>' + ico('down', 16) + '</button>'; }
function sortPick(k) { return pickBtn('sort_' + k, { title: 'Sort by', opts: SORT_OPTS, val: getSort(k), set: v => { setSort(k, v); render(); } }, 'Sort'); }
const BUSY = { uploadOk: 'Importing and re-planning', syncNow: 'Backing up to the cloud', restore: 'Restoring your data', bkRestore: 'Restoring the backup', bkSave: 'Saving a backup', dcOpen: 'Checking your data', consOpen: 'Adding up consumption',
  stockOpen: 'Opening live stock', artsOpen: 'Loading pending articles', doneOpen: 'Preparing the done list', openMgr: 'Opening Manager CUIMS', dMgr: 'Opening Manager CUIMS', openSite: 'Opening Issue CUIMS', dSite: 'Opening Issue CUIMS', startFill: 'Opening Issue CUIMS',
  testToggle: 'Switching data', btSave: 'Saving requests', bulkSave: 'Saving all requests', mrSave: 'Saving request', msSave: 'Saving slip', corrSave: 'Saving correction', dCount: 'Picking today\'s articles', template: 'Making the template', expAll: 'Preparing the full backup' };
function loader(on, msg) {
  let el = document.getElementById('loader'); if (!el) { el = document.createElement('div'); el.id = 'loader'; document.body.appendChild(el); }
  if (!on) { el.className = ''; el.innerHTML = ''; return; }
  el.className = 'show';
  el.innerHTML = '<div class="ldbox"><div class="ldorb"><span class="o1"></span><span class="o2"></span><span class="o3"></span><i class="sp s1"></i><i class="sp s2"></i><i class="sp s3"></i><img src="icon.png" alt=""></div><b>' + esc(msg || 'Working') + '</b><div class="lddots"><i></i><i></i><i></i></div><div class="ldbar"><i></i></div><small>JV StoreOps</small></div>';
}
const skel = n => Array.from({ length: n || 3 }, () => '<div class="card pad skel"><i style="width:34%"></i><i style="width:72%"></i><i style="width:55%"></i></div>').join('');
function uiPrompt(msg, value, okLabel) {
  loader(false);
  return new Promise(res => {
    let el = document.getElementById('dlg'); if (!el) { el = document.createElement('div'); el.id = 'dlg'; document.body.appendChild(el); }
    el.innerHTML = '<div class="pkbg"></div><div class="dlgbox" role="dialog" aria-modal="true"><div class="dlgmsg">' + esc(msg) + '</div><input type="text" id="dlgin" value="' + esc(value || '') + '" class="mono" autocapitalize="characters"><div class="grid2"><button class="btn" data-dlg="0">Cancel</button><button class="btn main" data-dlg="1">' + esc(okLabel || 'OK') + '</button></div></div>';
    const inp = el.querySelector('#dlgin'); setTimeout(() => { inp.focus(); inp.select(); }, 50);
    el.querySelectorAll('[data-dlg]').forEach(b => b.onclick = e => { e.stopPropagation(); const v = inp.value.trim(); el.innerHTML = ''; res(b.dataset.dlg === '1' ? v : null); });
  });
}
const TEST_KEYS = ['lines', 'entries', 'returns', 'stock', 'stockAt', 'counts', 'taskLog', 'corrections', 'hold'];
const deep = o => JSON.parse(JSON.stringify(o == null ? null : o));
function setTestMode(on) {
  if (on === !!S.testMode) return;
  if (on) {
    S._real = {}; TEST_KEYS.forEach(k => S._real[k] = S[k]);
    const t = S._test || {};
    S.lines = t.lines || []; S.entries = t.entries || []; S.returns = t.returns || []; S.counts = t.counts || []; S.taskLog = t.taskLog || {}; S.corrections = t.corrections || []; S.hold = t.hold || {};
    S.stock = t.stock || deep(S._real.stock) || {}; S.stockAt = t.stockAt || S._real.stockAt;
    S.testMode = true;
  } else {
    S._test = {}; TEST_KEYS.forEach(k => S._test[k] = S[k]);
    TEST_KEYS.forEach(k => S[k] = S._real[k]); delete S._real; S.testMode = false;
  }
  ui.view = null; ui.lastReq = null; save(); render();
}
function renumberReqStore(from, store, to) {
  to = String(to || '').trim(); if (!to) return false;
  if (reqTaken(to)) { toast('Request No ' + to + ' already exists.'); return false; } reqFree(to);
  const ids = new Set(S.lines.filter(l => l.req === from && l.store === store).map(l => l.id));
  S.lines.forEach(l => { if (ids.has(l.id)) l.req = to; });
  S.entries.forEach(e => e.items.forEach(i => { if (ids.has(i.lineId)) i.req = to; }));
  return true;
}
function dataIssues() {
  const out = [], by = {};
  S.lines.filter(l => l.status !== 'dropped').forEach(l => (by[l.req] = by[l.req] || []).push(l));
  Object.entries(by).forEach(([req, L]) => {
    const stores = [...new Set(L.map(l => l.store))];
    if (stores.length > 1) out.push({ kind: 'multi', req, stores: stores.map(st => ({ st, n: L.filter(l => l.store === st).length, issued: L.some(l => l.store === st && l.status === 'issued') })) });
    const seen = {}; L.filter(l => l.status === 'waiting').forEach(l => { const k = l.store + '|' + l.code; (seen[k] = seen[k] || []).push(l); });
    Object.values(seen).filter(x => x.length > 1).forEach(x => out.push({ kind: 'dupline', req, store: x[0].store, code: x[0].code, lines: x.map(l => l.id), qtys: x.map(l => l.qty) }));
    const ds = [...new Set(L.map(l => l.date))]; if (ds.length > 1) out.push({ kind: 'dates', req, dates: ds.sort() });
  });
  const bad = S.lines.filter(l => l.status !== 'dropped' && (!l.store || !l.code || !(l.qty > 0) || !l.req));
  if (bad.length) out.push({ kind: 'bad', ids: bad.map(l => l.id), n: bad.length });
  const slips = {}; S.entries.forEach(e => (slips[String(e.slip).toUpperCase()] = slips[String(e.slip).toUpperCase()] || []).push(e));
  Object.entries(slips).filter(([k, v]) => v.length > 1).forEach(([k, v]) => out.push({ kind: 'slip', slip: k, n: v.length, stores: v.map(e => e.store) }));
  const rn = {}; S.returns.filter(r => !r.corrOf).forEach(r => (rn[String(r.no).toUpperCase()] = rn[String(r.no).toUpperCase()] || []).push(r));
  Object.entries(rn).filter(([k, v]) => v.length > 1).forEach(([k, v]) => out.push({ kind: 'retdup', no: k, ids: v.map(r => r.id), stores: v.map(r => r.store) }));
  const oldF = S.returns.filter(r => !RET_RE.test(String(r.no))); if (oldF.length) out.push({ kind: 'retfmt', n: oldF.length, nos: oldF.map(r => r.no) });
  const miss = S.lines.filter(l => l.status === 'waiting' && stockCount() && !stockFull()[l.code]);
  if (miss.length) out.push({ kind: 'nostock', n: miss.length, codes: [...new Set(miss.map(l => l.code))] });
  return out;
}
function audit(action, l, extra) { S.audit = S.audit || []; S.audit.push(Object.assign({ at: new Date().toISOString(), by: S.me.name || '', action, req: l.req, store: l.store, code: l.code, qty: l.qty }, extra || {})); if (S.audit.length > 3000) S.audit = S.audit.slice(-3000); }
function artsList() {
  const A = ui.arts, PL = plan(), q = String(A.q || '').trim().toUpperCase();
  let L = S.lines.filter(l => l.status === 'waiting').map(l => ({ l, k: S.hold[l.id] ? 'hold' : PL[l.id] }));
  const dday = artsDay(); if (dday) L = L.filter(x => x.l.date === dday);
  if (A.store) L = L.filter(x => x.l.store === A.store);
  if (A.st !== 'all') L = L.filter(x => A.st === 'ready' ? x.k === 'issue' : A.st === 'wait' ? (x.k === 'short' || x.k === 'missing') : x.k === A.st);
  if (q) L = L.filter(x => (x.l.code + ' ' + itemName(x.l.code) + ' ' + x.l.store + ' ' + x.l.req).toUpperCase().includes(q));
  if (window.artsXFilter) { const r = artsXFilter(L); if (r) return r; }
  return sortBy(L, getSort('arts'), x => ({ req: x.l.req, store: x.l.store, date: x.l.date, ready: x.k === 'issue' ? 1 : 0, size: x.l.qty }));
}
function artsDay() { const A = ui.arts || {}; const d = new Date(); d.setHours(12); const off = k => { const x = new Date(d); x.setDate(d.getDate() + k); return isoOf(x); };
  return A.day === 'yday' ? off(-1) : A.day === 'today' ? today() : A.day === 'tmrw' ? off(1) : A.day === 'pick' ? (A.dayPick || today()) : ''; }
function artsResults() {
  const A = ui.arts, L = artsList();
  const G = {}; L.forEach(x => (G[x.l.code] = G[x.l.code] || []).push(x));
  const groups = Object.entries(G).map(([code, xs]) => ({ code, xs, qty: xs.reduce((n, x) => n + x.l.qty, 0), stores: new Set(xs.map(x => x.l.store)).size, ready: xs.filter(x => x.k === 'issue').length }))
    .sort((a, b) => b.xs.length - a.xs.length || String(itemName(a.code)).localeCompare(String(itemName(b.code))));
  const allSel = L.length && L.every(x => A.sel[x.l.id]);
  let h = '<div class="row" style="align-items:center"><label class="chk" style="min-height:40px"><input type="checkbox" data-a="artsAll"' + (allSel ? ' checked' : '') + '> Select all</label><span class="note">' + groups.length + ' items · ' + L.length + ' articles</span></div>';
  if (!L.length) return h + '<div class="card pad note">No pending articles match.</div>';
  const rowOf = g => {
    const open = !!(A.open || {})[g.code], gsel = g.xs.every(x => A.sel[x.l.id]), some = g.xs.some(x => A.sel[x.l.id]);
    const st = S.stock[g.code], short = st && st.qty < g.qty;
    let r = '<div class="agrp' + (open ? ' on' : '') + '"><div class="agh"><input type="checkbox" data-a="artsGrp" data-v="' + esc(g.code) + '"' + (gsel ? ' checked' : '') + (some && !gsel ? ' class="part"' : '') + ' aria-label="Select all ' + esc(itemName(g.code)) + '">' +
      '<button class="agm" data-a="artsGrpOpen" data-v="' + esc(g.code) + '"><span class="agn"><b>' + esc(itemName(g.code)) + '</b><span class="mono">' + esc(g.code) + ' · ' + g.xs.length + ' request' + (g.xs.length > 1 ? 's' : '') + ' · ' + g.stores + ' store' + (g.stores > 1 ? 's' : '') + '</span></span>' +
      '<span class="agq"><b>' + num(Math.round(g.qty * 1000) / 1000) + '</b><small>' + esc(itemUom(g.code)) + '</small></span>' + ico(open ? 'up' : 'down', 18) + '</button></div>' +
      '<div class="scrow" style="padding:0 16px 12px 52px">' + (g.ready ? '<span class="sc ok">' + g.ready + ' ready</span>' : '') + (g.xs.length - g.ready ? '<span class="sc ' + (short ? 'no' : 'gd') + '">' + (g.xs.length - g.ready) + ' waiting</span>' : '') + (st ? '<span class="sc ' + (short ? 'no' : 'ok') + '">stock ' + num(st.qty) + '</span>' : '<span class="sc no">not in stock</span>') + '</div>';
    if (open && S.artsCat) r += '<div class="catmv"><span>Section</span>' + ARTS_CATS.map(([k, l, c]) => '<button data-a="artsCatMove" data-v="' + esc(g.code) + '|' + k + '" class="' + (itemCat(g.code) === k ? 'on' : '') + '" style="--c:' + c + '">' + l + '</button>').join('') + '</div>';
    if (open) r += g.xs.map(({ l, k }) => {
      const pst = k === 'later' ? pill('Scheduled', 'c-in') : k === 'issue' ? pill('Ready', 'c-ok') : k === 'short' ? pill('Short', 'c-no') : k === 'missing' ? pill('Not in stock', 'c-no') : pill('On hold', 'c-gd');
      return '<div class="art sub' + (A.sel[l.id] ? ' on' : '') + '"><input type="checkbox" data-a="artsSel" data-v="' + l.id + '"' + (A.sel[l.id] ? ' checked' : '') + ' aria-label="Select">' +
        '<div class="ab"><div class="row"><span><b class="an">' + esc(l.store) + '</b><div class="meta"><span class="reqno sm" data-req="' + esc(l.req) + '">' + esc(l.req) + '</span><i></i><span>' + fmtShort(l.date) + (days(l.date) > 0 ? ' · ' + days(l.date) + ' d' : '') + '</span></div></span>' + pst + '</div>' +
        '<div class="aa"><button class="aq" data-a="artQty" data-v="' + l.id + '" aria-label="Edit quantity">' + num(l.qty) + ' <small>' + esc(itemUom(l.code)) + '</small><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>' +
        '<button class="btn sm ghost" data-a="artHold" data-v="' + l.id + '">' + (S.hold[l.id] ? 'Release' : 'Hold') + '</button><button class="btn sm ghost danger-t" data-a="artDel" data-v="' + l.id + '">Remove</button></div></div></div>';
    }).join('');
    return r + '</div>';
  };
  if (S.artsCat) {
    const C = {}; groups.forEach(g => (C[itemCat(g.code)] = C[itemCat(g.code)] || []).push(g));
    ARTS_CATS.forEach(([k, label, col]) => { const gs = C[k]; if (!gs || !gs.length) return;
      const op = !!(ui.artsCatOpen || {})[k], ids = gs.flatMap(g => g.xs.map(x => x.l.id)), allS = ids.every(id => A.sel[id]), someS = ids.some(id => A.sel[id]);
      const arts = gs.reduce((n, g) => n + g.xs.length, 0), ready = gs.reduce((n, g) => n + g.ready, 0);
      h += '<div class="card catcard" style="overflow:hidden;box-shadow:inset 5px 0 0 ' + col + '"><div class="cath"><input type="checkbox" data-a="artsCatSel" data-v="' + k + '"' + (allS ? ' checked' : '') + (someS && !allS ? ' class="part"' : '') + ' aria-label="Select all ' + esc(label) + '">' +
        '<button class="catm" data-a="artsCatTog" data-v="' + k + '"><span class="cdot2" style="background:' + col + '"></span><span class="catn"><b>' + esc(label) + '</b><span>' + gs.length + ' item' + (gs.length > 1 ? 's' : '') + ' · ' + arts + ' article' + (arts > 1 ? 's' : '') + (ready ? ' · ' + ready + ' ready' : '') + '</span></span>' + ico(op ? 'up' : 'down', 20) + '</button></div>' +
        (op ? gs.map(rowOf).join('') : '') + '</div>'; });
    return h;
  }
  h += '<div class="card" style="overflow:hidden">' + groups.slice(0, 200).map(rowOf).join('') + '</div>' + (groups.length > 200 ? '<div class="note">Showing 200 items. Narrow with search or filters.</div>' : '');
  return h;
}
const ARTS_CATS = [['dairy', 'Dairy & Bakery', '#5B9BFF'], ['frozen', 'Frozen - Veg & Non-Veg', '#26B5C9'], ['veg', 'Vegetables & Fruits', '#2BB673'], ['pulse', 'Pulses & Spices', '#FFB648'], ['misc', 'Miscellaneous / Other', '#9AA0A6']];
function itemCat(code) {
  const ok = k => ARTS_CATS.some(x => x[0] === k);
  const ov = (S.itemCat || {})[code]; if (ov && ok(ov)) return ov;
  S.itemCatAuto = S.itemCatAuto || {};
  const au = S.itemCatAuto[code]; if (au && ok(au)) return au;
  if (!code) return 'misc';
  const k = itemCatGuess(code); if (itemName(code) === 'Unknown item') return k;
  S.itemCatAuto[code] = k;
  clearTimeout(itemCat.t); itemCat.t = setTimeout(() => { try { writeLocal(); } catch (e) {} }, 800);
  return k;
}
function itemCatGuess(code) {
  const c = String(code || '').toUpperCase(), n = ' ' + String(itemName(code) || '').toUpperCase().replace(/[^A-Z]+/g, ' ') + ' ';
  const has = re => re.test(n);
  if (/^(HKG|EL|PL|ST|CR)-/.test(c) || has(/ (WASHING|DETERGENT|SURF|SOAP|PHENYL|HARPIC|VIM|BLEACH|CLEANER|BROOM|MOP|TISSUE|GLOVES|CAP|DUSTER|FOIL|WRAP|CYLINDER|LPG|GAS) /)) return 'misc';
  if (has(/ (FROZEN|NUGGET|NUGGETS|SAUSAGE|SAUSAGES|SALAMI|PEPPERONI|BACON|HAM|FRENCH FRIES|FRIES|SMILEY|SMILEYS|PATTY|PATTIES|SEEKH|TIKKA|CHICKEN|MUTTON|LAMB|FISH|PRAWN|PRAWNS|SHRIMP|MEAT|BASA|SURIMI|ICE CREAM) /) && !has(/ (NUTRI|SOYA|MASALA|POWDER|STOCK|CUBE) /)) return 'frozen';
  if (has(/ (BREAD|BUN|BUNS|PAV|PAO|RUSK|CAKE|COOKIE|COOKIES|BISCUIT|BISCUITS|PITA|KULCHA|MUFFIN|CROISSANT|PIZZA BASE|BURGER|TOAST|BAGUETTE|DONUT|BROWNIE|PASTRY) /) && !has(/ (CRUMB|CRUMBS) /)) return 'dairy';
  if (/^VEG-/.test(c) || has(/ (POTATO|ONION|TOMATO|CAULI|CABBAGE|CARROT|CAROT|BEANS|PEAS|CAPSICUM|PUMPKIN|BRINJAL|BHINDI|OKRA|LADY FINGER|GOURD|LAUKI|TINDA|TORI|KARELA|CUCUMBER|RADISH|MOOLI|SPINACH|PALAK|SAAG|METHI GREEN|BATHU|CORIANDER|DHANIA PATTA|MINT|PUDINA|GINGER|GARLIC|GREEN CHIL|LEMON|BEETROOT|SWEET POTATO|ARBI|TARO|KACHALU|DRUMSTICK|MUSHROOM|BROCCOLI|ZUCCHINI|LETTUCE|CELERY|PARSLEY|BASIL|CURRY PATTA|CORN|JACK FRUIT|KATHAL|SPRING ONION|POKCHOY|CHINESE CABBAGE|CHERRY TOMATO|ACHARI MIRCH|COCONUT|BANANA|APPLE|ORANGE|PAPAYA|GUAVA|GRAPES|WATERMELON|MELON|FRUIT|LOKEE|SARSO|BATHUA) /)) return 'veg';
  if (has(/ (MILK|PANEER|CURD|DAHI|BUTTER|CREAM|CHEESE|GHEE|KHOYA|KHOA|LASSI|CHHACH|BUTTERMILK|YOGURT|YOGHURT|EGG|EGGS|AMUL|MILKMAID|CONDENSED) /)) return 'dairy';
  if (has(/ (DAL|DHAL|RAJMA|RAJMAH|CHANA|CHOLE|MOONG|URAD|URD|MASOOR|ARHAR|TOOR|LOBIA|MOTH|ROONGI|MATAR|MUTTER|BESAN|SOYA CHUNK|SOYABEAN|MASALA|POWDER|MIRCH|HALDI|TURMERIC|JEERA|CUMIN|DHANIA|CORIANDER SEED|AJWAIN|AJWIN|HING|ASAFOETIDA|CLOVE|LAUNG|CARDAMOM|ELAICHI|CINNAMON|DALCHINI|BAY LEAF|TEJ PATTA|PEPPER|KALI MIRCH|JAVITRI|MACE|NUTMEG|JAIPHAL|STAR ANI|SAUNF|FENNEL|METHI DANA|KASOORI|KASURI|MUSTARD SEED|RAI|SARSON SEED|KALONJI|SABUT|WHOLE|CHILLI FLAKES|CHILLY FLAKES|OREGANO|ORGENO|MIX HERB|SEASONING|AMCHUR|SAFFRON|KESAR|KESHAR|TIL|SESAME|POPPY|KHUS|ANARDANA|KALA NAMAK|BLACK SALT) /)) return 'pulse';
  return 'misc';
}
function vArts() {
  ui.arts = ui.arts || { q: '', store: '', st: 'all', sel: {}, day: 'all' };
  if (!ui.arts.day) ui.arts.day = 'all';
  const A = ui.arts, stores = [...new Set(S.lines.filter(l => l.status === 'waiting').map(l => l.store))].sort(byStore);
  const selN = Object.keys(A.sel).length;
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Pending articles</h1><div class="sub">One row per item with its total. Tap an item to see each store and request, then edit, hold or remove.</div></div></header><main>';
  h += '<div class="sbox"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" data-arts="q" value="' + esc(A.q) + '" placeholder="Item, code, store or Request No" autocomplete="off"></div>';
  const D0 = artsDay();
  h += '<div class="daychips">' + [['all', 'All days'], ['yday', 'Yesterday'], ['today', 'Today'], ['tmrw', 'Tomorrow'], ['pick', A.day === 'pick' ? fmtShort(A.dayPick || today()) : 'Pick a day']].map(([k, l]) => '<button data-a="artsDay" data-v="' + k + '" class="' + (A.day === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  if (A.day === 'pick') h += '<label class="f">Request date<input type="date" data-artsday="1" value="' + esc(A.dayPick || today()) + '"></label>';
  if (D0) { const W = S.lines.filter(l => l.date === D0 && l.status !== 'dropped'); const w = W.filter(l => l.status === 'waiting'); h += '<div class="daysum"><b>' + fmtLong(D0) + '</b><span>' + w.length + ' pending of ' + W.length + ' articles · ' + new Set(w.map(l => l.store)).size + ' stores · ' + new Set(w.map(l => l.req)).size + ' requests</span></div>'; }
  h += '<div class="seg">' + [['all', 'All'], ['ready', 'Ready'], ['wait', 'Short'], ['hold', 'On hold']].map(([k, l]) => '<button data-a="artsSt" data-v="' + k + '" class="' + (A.st === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  h += '<label class="chk catTog"><input type="checkbox" data-a="artsCatOn"' + (S.artsCat ? ' checked' : '') + '> Show in sections: ' + ARTS_CATS.map(x => x[1]).join(' · ') + '</label>';
  h += '<div class="grid2">' + pickBtn('artsStore', { title: 'Store', search: true, full: true, opts: [['', 'All stores']].concat(stores.map(x => [x, x])), val: A.store, set: v => { A.store = v; render(); } }) + sortPick('arts') + '</div>';
  h += (window.artsXHtml ? artsXHtml() : '') + '<div id="artsres">' + artsResults() + '</div>';
  h += '<button class="btn" data-a="artsExport">Download this list (PDF or Excel)</button>';
  h += '</main>';
  if (selN) h += '<div class="selbar"><b>' + selN + ' selected</b><button class="btn sm" data-a="artsBHold">Hold</button><button class="btn sm" data-a="artsBRel">Release</button><button class="btn sm danger" data-a="artsBDel">Remove</button><button class="xbtn" data-a="artsBClear" aria-label="Clear selection">' + ico('x', 16) + '</button></div>';
  return h;
}
function stockDemand() { const d = {}, t = today(); S.lines.forEach(l => { if (l.status === 'waiting' && !(l.date > t)) d[l.code] = (d[l.code] || 0) + l.qty; }); return d; }
function stockRows() {
  const K = ui.stk, q = String(K.q || '').trim().toUpperCase(), words = q.split(/\s+/).filter(Boolean), D = stockDemand();
  let L = Object.entries(words.length ? stockFull() : S.stock).map(([c, v]) => ({ c, v, need: D[c] || 0 }));
  if (words.length) L = L.filter(x => words.every(w => x.c.includes(w) || String(x.v.name).toUpperCase().includes(w)));
  if (K.f === 'edited') L = L.filter(x => (S.stockEdits || {})[x.c]);
  else if (K.f === 'in') L = L.filter(x => x.v.qty > 0); else if (K.f === 'zero') L = L.filter(x => !(x.v.qty > 0)); else if (K.f === 'short') L = L.filter(x => x.need > x.v.qty); else if (K.f === 'need') L = L.filter(x => x.need > 0);
  L.sort((a, b) => (words.length ? (String(a.v.name).toUpperCase().startsWith(q) ? 0 : 1) - (String(b.v.name).toUpperCase().startsWith(q) ? 0 : 1) : 0) || (b.need - a.need) || String(a.v.name).localeCompare(String(b.v.name)));
  return L;
}
function stockResults() {
  const L = stockRows(), K = ui.stk;
  let h = '<div class="note" style="padding:0 4px">' + L.length.toLocaleString('en-IN') + ' items' + (L.length > 120 ? ' · showing 120, type to narrow' : '') + '</div>';
  if (!L.length) return h + '<div class="card pad note">No item matches.</div>';
  h += '<div class="card" style="overflow:hidden">' + L.slice(0, 120).map(x => {
    const free = Math.round((x.v.qty - x.need) * 1000) / 1000, open = K.open === x.c;
    let row = '<button class="stkrow" data-a="stkOpen" data-v="' + esc(x.c) + '"><span class="sn"><b>' + esc(x.v.name) + '</b><span class="mono">' + esc(x.c) + '</span></span><span class="sq"><b>' + num(x.v.qty) + '</b><small>' + esc(x.v.uom) + '</small></span></button>';
    const ed = (S.stockEdits || {})[x.c];
    row += '<div class="scrow" style="padding:0 18px 12px">' + (ed ? '<span class="sc gd">edited ' + esc(ago(ed.at)) + '</span>' : '') + (x.need ? '<span class="sc gd">needed ' + num(x.need) + '</span><span class="sc ' + (free < 0 ? 'no' : 'ok') + '">' + (free < 0 ? 'short ' + num(-free) : 'free ' + num(free)) + '</span>' : (x.v.qty > 0 ? '<span class="sc ok">in stock</span>' : '<span class="sc no">zero</span>')) + '</div>';
    if (open) {
      const W = S.lines.filter(l => l.code === x.c && l.status === 'waiting').sort((a, b) => a.date.localeCompare(b.date));
      const I = []; S.entries.slice().reverse().some(e => { e.items.forEach(i => { if (i.code === x.c && I.length < 6) I.push({ e, i }); }); return I.length >= 6; });
      row += '<div class="rqbtns" style="padding:0 18px 12px;grid-template-columns:1fr 1fr 1fr"><button class="btn sm main" data-a="stkEdit" data-v="' + esc(x.c) + '">Edit qty</button><button class="btn sm" data-a="stkRen" data-v="' + esc(x.c) + '">Name / UOM</button><button class="btn sm danger-t" data-a="stkDel" data-v="' + esc(x.c) + '">Delete</button></div>' +
        '<div style="padding:0 18px 10px"><button class="btn sm ' + (zwList().some(w => w.code === x.c) ? 'ghost' : '') + '" data-a="zwToggle" data-v="' + esc(x.c) + '" style="width:100%">' + (zwList().some(w => w.code === x.c) ? '' + ICK + ' In Zero-stock watch · remove' : '+ Add to Zero-stock watch') + '</button></div>' +
        (ed ? '<div class="note" style="padding:0 18px 10px">Changed by ' + esc(ed.by || 'you') + ' from ' + num(ed.from) + ' to ' + num(ed.to) + ' · ' + esc(fmtDT(ed.at)) + '. The next stock upload replaces it.</div>' : '');
      row += '<div class="leftbox"><div class="lefthead">Waiting for it · ' + W.length + '</div>' + (W.length ? W.map(l => '<div class="leftrow"><span><b><span class="reqno sm" data-req="' + esc(l.req) + '">' + esc(l.req) + '</span> ' + esc(l.store) + '</b><span>' + fmtShort(l.date) + (l.date > today() ? ' · scheduled' : '') + '</span></span><b class="qty">' + num(l.qty) + '</b></div>').join('') : '<div class="note">No open request needs it.</div>') +
        '<div class="lefthead" style="margin-top:10px">Recent issues</div>' + (I.length ? I.map(o => '<div class="leftrow"><span><b>' + esc(o.e.store) + '</b><span>' + esc(o.e.slip) + ' · #' + esc(o.e.serial || '–') + ' · ' + fmtShort(entryDate(o.e)) + '</span></span><b class="qty">' + num(o.i.qty) + '</b></div>').join('') : '<div class="note">Not issued yet.</div>') + '</div>';
    }
    return '<div class="stkitem' + (open ? ' on' : '') + '">' + row + '</div>';
  }).join('') + '</div>';
  return h;
}
function vStock() {
  ui.stk = ui.stk || { q: '', f: 'all', open: null };
  const K = ui.stk;
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Live stock</h1><div class="sub">Search any item. See what open requests need and what is free. Tap an item to edit it.</div></div></header><main>';
  h += stockCard();
  h += '<div class="sbox"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" data-stk="q" value="' + esc(K.q) + '" placeholder="Item name or code" autocomplete="off"></div>';
  h += '<div class="seg">' + [['all', 'All'], ['in', 'In stock'], ['zero', 'Zero'], ['need', 'Needed'], ['short', 'Short']].map(([k, l]) => '<button data-a="stkF" data-v="' + k + '" class="' + (K.f === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  const nEd = Object.keys(S.stockEdits || {}).length;
  h += '<div class="grid2"><button class="btn" data-a="stkAdd">+ Add item</button><button class="btn" data-a="stkEdited"' + (nEd ? '' : ' disabled') + '>' + (K.f === 'edited' ? 'Show all' : 'Edited · ' + nEd) + '</button></div>';
  h += '<div id="stkres">' + stockResults() + '</div>';
  return h + '</main>';
}
function consRange() {
  const C = ui.cons, d = new Date(); d.setHours(12);
  if (C.p === 'week') { const a = new Date(d); a.setDate(d.getDate() - 6); return [isoOf(a), today()]; }
  if (C.p === 'month') return [isoOf(new Date(d.getFullYear(), d.getMonth(), 1, 12)), today()];
  if (C.p === 'last') return [isoOf(new Date(d.getFullYear(), d.getMonth() - 1, 1, 12)), isoOf(new Date(d.getFullYear(), d.getMonth(), 0, 12))];
  return [C.from || today(), C.to || today()];
}
function consData() {
  const [a, b] = consRange(), E = S.entries.filter(e => { const d = entryDate(e); return d >= a && d <= b; });
  const st = {}, it = {};
  E.forEach(e => { const so = st[e.store] = st[e.store] || { store: e.store, slips: new Set(), items: {}, n: 0 };
    so.slips.add(e.slip);
    e.items.forEach(i => { const q = Number(i.qty) || 0; so.n++; const x = so.items[i.code] = so.items[i.code] || { code: i.code, qty: 0, n: 0 }; x.qty += q; x.n++;
      const y = it[i.code] = it[i.code] || { code: i.code, qty: 0, stores: {} }; y.qty += q; y.stores[e.store] = (y.stores[e.store] || 0) + q; }); });
  return { a, b, E, stores: Object.values(st).sort((x, y) => y.n - x.n || byStore(x.store, y.store)), items: Object.values(it).sort((x, y) => Object.keys(y.stores).length - Object.keys(x.stores).length || y.qty - x.qty) };
}
function consRows() { const D = consData(), rows = []; D.stores.forEach(so => Object.values(so.items).sort((a, b) => b.qty - a.qty).forEach(x => rows.push({ Store: so.store, 'Item code': x.code, Item: itemName(x.code), UOM: itemUom(x.code), Qty: Math.round(x.qty * 1000) / 1000, Times: x.n }))); return rows; }
function bar(v, max, col) { return '<span class="cbar"><i style="width:' + Math.max(3, Math.round(v / (max || 1) * 100)) + '%;background:' + (col || '#141414') + '"></i></span>'; }
function donut(parts, size) {
  const tot = parts.reduce((n, p) => n + p.v, 0) || 1, R = size / 2 - 14, C = 2 * Math.PI * R; let off = 0;
  return '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" style="transform:rotate(-90deg)"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + R + '" fill="none" stroke="#EEECF3" stroke-width="22"/>' +
    parts.map(p => { const L = p.v / tot * C, g = '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + R + '" fill="none" stroke="' + p.c + '" stroke-width="22" stroke-dasharray="' + Math.max(0, L - 2).toFixed(1) + ' ' + C.toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '"/>'; off += L; return g; }).join('') + '</svg>';
}
function vCons() {
  ui.cons = ui.cons || { p: 'week', mode: 'store', open: {} };
  const C = ui.cons, D = consData();
  const COL = ['#8C7BE0', '#FFB648', '#5B9BFF', '#F27BD8', '#2BB673', '#FF7A59', '#9AA0A6'];
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Consumption</h1><div class="sub">What each store took, from your issue slips.</div></div></header><main>';
  h += '<div class="seg">' + [['week', '7 days'], ['month', 'This month'], ['last', 'Last month'], ['custom', 'Custom']].map(([k, l]) => '<button data-a="consP" data-v="' + k + '" class="' + (C.p === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  if (C.p === 'custom') h += '<div class="grid2"><label class="f">From<input type="date" data-cons="from" value="' + esc(C.from || today()) + '"></label><label class="f">To<input type="date" data-cons="to" value="' + esc(C.to || today()) + '"></label></div>';
  h += '<div class="note" style="text-align:center">' + fmtLong(D.a) + ' to ' + fmtLong(D.b) + '</div>';
  if (!D.E.length) return h + '<div class="card pad note">No issue slips in this period.</div></main>';
  const totalArt = D.stores.reduce((n, so) => n + so.n, 0);
  // share by store: donut + legend
  const top = D.stores.slice(0, 6).map((so, k) => ({ name: so.store, v: so.n, c: COL[k] }));
  const rest = D.stores.slice(6).reduce((n, so) => n + so.n, 0); if (rest) top.push({ name: 'Others (' + (D.stores.length - 6) + ')', v: rest, c: COL[6] });
  h += '<div class="card pad col" style="gap:14px"><div class="row"><b class="ttl">Share by store</b><span class="note">' + totalArt + ' articles · ' + D.E.length + ' slips</span></div>' +
    '<div class="donutwrap"><div class="donut">' + donut(top, 180) + '<div class="dc"><b>' + D.stores.length + '</b><span>stores</span></div></div>' +
    '<div class="legend">' + top.map(p => '<div><i style="background:' + p.c + '"></i><span>' + esc(p.name) + '</span><b>' + Math.round(p.v / totalArt * 100) + '%</b></div>').join('') + '</div></div></div>';
  // top items
  const ti = D.items.slice().sort((a, b) => Object.keys(b.stores).length - Object.keys(a.stores).length || b.qty - a.qty).slice(0, 8), mx = Math.max(...ti.map(x => Object.keys(x.stores).length));
  h += '<div class="card pad col" style="gap:4px"><div class="row" style="margin-bottom:6px"><b class="ttl">Most issued items</b><span class="note">by number of stores</span></div>' +
    ti.map((x, k) => '<div class="consrow"><span><b>' + esc(itemName(x.code)) + '</b><span>' + Object.keys(x.stores).length + ' stores</span></span>' + bar(Object.keys(x.stores).length, mx, COL[k % 6]) + '<b class="qty">' + num(Math.round(x.qty * 1000) / 1000) + ' <small>' + esc(itemUom(x.code)) + '</small></b></div>').join('') + '</div>';
  // details
  h += '<div class="shead"><div><h2>Details</h2><span>Tap a ' + (C.mode === 'store' ? 'store' : 'item') + ' to open it</span></div></div>';
  h += '<div class="seg"><button data-a="consM" data-v="store" class="' + (C.mode === 'store' ? 'on' : '') + '">Stores</button><button data-a="consM" data-v="item" class="' + (C.mode === 'item' ? 'on' : '') + '">Items</button></div>';
  h += '<div class="card" style="overflow:hidden">';
  if (C.mode === 'store') {
    const maxN = Math.max(...D.stores.map(x => x.n));
    D.stores.forEach((so, k) => { const its = Object.values(so.items).sort((a, b) => b.qty - a.qty), open = !!C.open['s' + so.store];
      h += '<button class="consh" data-a="consO" data-v="s' + esc(so.store) + '"><i class="cdot" style="background:' + COL[Math.min(k, 6)] + '"></i><span class="cn"><b>' + esc(so.store) + '</b><span>' + so.slips.size + ' slips · ' + its.length + ' items</span></span>' + bar(so.n, maxN, COL[Math.min(k, 6)]) + '<b class="cv">' + so.n + '</b>' + ico(open ? 'up' : 'down', 16) + '</button>';
      if (open) h += '<div class="leftbox" style="background:var(--soft)">' + its.map(x => '<div class="leftrow"><span><b>' + esc(itemName(x.code)) + '</b><span class="mono">' + esc(x.code) + ' · issued ' + x.n + 'x</span></span><b class="qty">' + num(Math.round(x.qty * 1000) / 1000) + ' ' + esc(itemUom(x.code)) + '</b></div>').join('') + '</div>'; });
  } else {
    D.items.slice(0, 120).forEach(x => { const sts = Object.entries(x.stores).sort((a, b) => b[1] - a[1]), open = !!C.open['i' + x.code];
      h += '<button class="consh" data-a="consO" data-v="i' + esc(x.code) + '"><span class="cn"><b>' + esc(itemName(x.code)) + '</b><span>' + esc(x.code) + ' · ' + sts.length + ' stores</span></span><b class="cv">' + num(Math.round(x.qty * 1000) / 1000) + ' <small>' + esc(itemUom(x.code)) + '</small></b>' + ico(open ? 'up' : 'down', 16) + '</button>';
      if (open) h += '<div class="leftbox" style="background:var(--soft)">' + sts.map(([st, q], k) => '<div class="consrow"><span><b>' + esc(st) + '</b></span>' + bar(q, sts[0][1], COL[k % 6]) + '<b class="qty">' + num(Math.round(q * 1000) / 1000) + '</b></div>').join('') + '</div>'; });
  }
  h += '</div><button class="btn" data-a="consExport">Download full report</button>';
  return h + '</main>';
}
function mgInit() { ui.mg = ui.mg || { type: 'req', q: '', rf: '', rt: '', if: '', it: '', stores: {}, st: {}, sel: {}, showF: false }; return ui.mg; }
function mgReqs() {
  const M = mgInit(), q = String(M.q || '').toUpperCase(), PL = plan();
  let L = requests().map(r => { const w = r.lines.filter(l => l.status === 'waiting'), iss = r.lines.filter(l => l.status === 'issued');
    const st = r.date > today() && w.length ? 'scheduled' : !w.length ? 'completed' : iss.length ? 'partly' : 'pending';
    return { kind: 'req', id: r.req, req: r.req, store: r.store, date: r.date, st, n: r.lines.filter(l => l.status !== 'dropped').length, w: w.length, slips: reqSlips(r.req) }; });
  Object.values(S.manReqs || {}).forEach(m => { if (!L.some(x => x.req === m.req)) L.push({ kind: 'req', id: m.req, req: m.req, store: m.store, date: m.date, st: 'manual', man: true, mst: m.status, n: m.total || 0, w: 0, slips: reqSlips(m.req) }); });
  return L.filter(x => (!M.rf || x.date >= M.rf) && (!M.rt || x.date <= M.rt) && (!Object.keys(M.stores).length || M.stores[x.store]) && (!Object.keys(M.st).length || M.st[x.st] || (x.man && M.st.manual))
    && (!M.if && !M.it || x.slips.some(e => (!M.if || entryDate(e) >= M.if) && (!M.it || entryDate(e) <= M.it))) && (!q || (x.req + ' ' + x.store).toUpperCase().includes(q)));
}
function mgSlips() {
  const M = mgInit(), q = String(M.q || '').toUpperCase();
  return S.entries.map(e => { const reqs = [...new Set(e.items.map(i => i.req).filter(Boolean).concat(e.reqs ? String(e.reqs).split(/\s*,\s*/) : []))]; const rd = reqs.map(reqDateOfRaw).filter(Boolean).sort()[0] || ((S.manReqs || {})[reqs[0]] || {}).date || '';
    return { kind: 'slip', id: String(e.id), e, req: reqs.join(', '), store: e.store, date: entryDate(e), rdate: rd, st: e.kind === 'manual' ? 'manual' : 'app' }; })
    .filter(x => (!M.if || x.date >= M.if) && (!M.it || x.date <= M.it) && (!M.rf || x.rdate >= M.rf) && (!M.rt || (x.rdate && x.rdate <= M.rt)) && (!Object.keys(M.stores).length || M.stores[x.store]) && (!Object.keys(M.st).length || M.st[x.st])
      && (!q || (x.req + ' ' + x.store + ' ' + x.e.slip + ' ' + (x.e.serial || '')).toUpperCase().includes(q)));
}
function mgRets() {
  const M = mgInit(), q = String(M.q || '').toUpperCase();
  return S.returns.map(r => ({ kind: 'ret', id: String(r.id), r, store: r.store, date: r.date })).filter(x => (!M.if || x.date >= M.if) && (!M.it || x.date <= M.it) && (!Object.keys(M.stores).length || M.stores[x.store]) && (!q || (x.r.no + ' ' + x.store + ' ' + (x.r.serial || '')).toUpperCase().includes(q)));
}
function mgList() { const M = mgInit(); const L = M.type === 'req' ? mgReqs() : M.type === 'slip' ? mgSlips() : mgRets(); return L.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(a.req || a.id).localeCompare(String(b.req || b.id), undefined, { numeric: true })); }
const MG_ST = { req: [['pending', 'Pending'], ['partly', 'Partly done'], ['completed', 'Completed'], ['scheduled', 'Scheduled'], ['manual', 'Manual record']], slip: [['app', 'App slips'], ['manual', 'Manual slips']], ret: [] };
function mgResults() {
  const M = mgInit(), L = mgList(), selN = L.filter(x => M.sel[x.id]).length, all = L.length && selN === L.length;
  let h = '<div class="row" style="align-items:center"><label class="chk" style="min-height:40px"><input type="checkbox" data-a="mgAll"' + (all ? ' checked' : '') + '> Select all ' + L.length + '</label><span class="note">' + selN + ' selected</span></div>';
  if (!L.length) return h + '<div class="card pad note">Nothing matches these filters.</div>';
  h += '<div class="card" style="overflow:hidden">' + L.slice(0, 400).map(x => {
    let main, tag;
    if (x.kind === 'req') { tag = x.man ? (x.mst === 'done' ? pill('Manual · done', 'c-ok') : pill('Manual · pending', 'c-gd')) : x.st === 'completed' ? pill('Completed', 'c-ok') : x.st === 'partly' ? pill(x.w + ' left', 'c-gd') : x.st === 'scheduled' ? pill('Scheduled', 'c-in') : pill('Pending', 'c-no');
      main = '<span class="reqno sm" data-req="' + esc(x.req) + '">' + esc(x.req) + '</span> <b>' + esc(x.store) + '</b><div class="meta"><span>' + fmtShort(x.date) + '</span><i></i><span>' + x.n + ' articles</span><i></i><span>' + x.slips.length + ' slip' + (x.slips.length === 1 ? '' : 's') + '</span></div>'; }
    else if (x.kind === 'slip') { tag = x.st === 'manual' ? '<span class="stag man" style="position:static">Manual</span>' : '<span class="stag appt" style="position:static">App</span>';
      main = '<b class="mono">' + esc(x.e.slip) + '</b> ' + serFmt(x.e.serial) + ' <b>' + esc(x.store) + '</b><div class="meta"><span>' + fmtShort(x.date) + ' ' + esc(entryTime(x.e)) + '</span><i></i><span>' + entryCount(x.e) + ' art.</span>' + (x.req ? '<i></i><span class="reqno sm" data-req="' + esc(x.req.split(', ')[0]) + '">' + esc(x.req) + '</span>' : '') + '</div>'; }
    else { tag = '<span class="stag ret" style="position:static">Return</span>'; main = '<b class="mono">' + esc(x.r.no) + '</b> <b>' + esc(x.store) + '</b><div class="meta"><span>' + fmtShort(x.date) + '</span><i></i><span>' + x.r.items.length + ' items</span></div>'; }
    return '<label class="mgrow' + (M.sel[x.id] ? ' on' : '') + '"><input type="checkbox" data-a="mgSel" data-v="' + esc(x.id) + '"' + (M.sel[x.id] ? ' checked' : '') + '><span class="mgm">' + main + '</span>' + tag + '</label>';
  }).join('') + '</div>' + (L.length > 400 ? '<div class="note">Showing 400. Narrow the filters to see the rest.</div>' : '');
  return h;
}
function vManage() {
  const M = mgInit(), stores = allStores();
  const nF = (M.rf || M.rt ? 1 : 0) + (M.if || M.it ? 1 : 0) + Object.keys(M.stores).length + Object.keys(M.st).length;
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Manage data</h1><div class="sub">Filter, select many, then delete, complete or export in one go. Undo works for 5 seconds.</div></div></header><main>';
  h += '<div class="seg">' + [['req', 'Requests'], ['slip', 'Slips'], ['ret', 'Returns']].map(([k, l]) => '<button data-a="mgType" data-v="' + k + '" class="' + (M.type === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  h += '<div class="sbox"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" data-mg="q" value="' + esc(M.q) + '" placeholder="Request No, store, slip, serial" autocomplete="off"></div>';
  h += '<div class="card" style="overflow:hidden"><button class="mgfh" data-a="mgF"><b>Filters</b>' + (nF ? pill(nF + ' on', 'c-in') : '<span class="note">none</span>') + ico(M.showF ? 'up' : 'down', 18) + '</button>';
  if (M.showF) {
    h += '<div class="pad col" style="gap:12px;padding-top:0">';
    if (M.type !== 'ret') h += '<div><div class="note" style="font-weight:600;margin-bottom:6px">Request date</div><div class="grid2"><label class="f">From<input type="date" data-mg="rf" value="' + esc(M.rf) + '"></label><label class="f">To<input type="date" data-mg="rt" value="' + esc(M.rt) + '"></label></div></div>';
    h += '<div><div class="note" style="font-weight:600;margin-bottom:6px">Issue date</div><div class="grid2"><label class="f">From<input type="date" data-mg="if" value="' + esc(M.if) + '"></label><label class="f">To<input type="date" data-mg="it" value="' + esc(M.it) + '"></label></div></div>';
    if (MG_ST[M.type].length) h += '<div><div class="note" style="font-weight:600;margin-bottom:6px">Status (pick any)</div><div class="fchips">' + MG_ST[M.type].map(([k, l]) => '<button data-a="mgSt" data-v="' + k + '" class="' + (M.st[k] ? 'on' : '') + '">' + l + '</button>').join('') + '</div></div>';
    h += '<div><div class="note" style="font-weight:600;margin-bottom:6px">Stores (pick any)</div><div class="fchips">' + stores.map(st => '<button data-a="mgStore" data-v="' + esc(st) + '" class="' + (M.stores[st] ? 'on' : '') + '">' + esc(st) + '</button>').join('') + '</div></div>';
    h += '<button class="btn sm ghost" data-a="mgClearF">Clear all filters</button></div>';
  }
  h += '</div><div id="mgres">' + mgResults() + '</div></main>';
  const selN = mgList().filter(x => M.sel[x.id]).length;
  if (selN) h += '<div class="selbar"><b>' + selN + ' selected</b>' + (M.type === 'req' ? '<button class="btn sm" data-a="mgDone">Complete</button><button class="btn sm" data-a="mgPend">Clear pending</button>' : M.type === 'slip' ? '<button class="btn sm" data-a="mgDelSlipPend">Undo issue</button>' : '') + '<button class="btn sm" data-a="mgExport">Export</button><button class="btn sm danger" data-a="mgDel">Delete</button><button class="xbtn" data-a="mgClear" aria-label="Clear selection">' + ico('x', 16) + '</button></div>';
  return h;
}
/* ---------------- Verify on CUIMS (read only) ---------------- */
function usOf(iso, add) { const d = new Date((iso || today()) + 'T12:00'); d.setDate(d.getDate() + (add || 0)); return (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear(); }
function vTargetsFor(scope) {
  const T = [], seen = new Set(); let entries = [], rets = [];
  if (scope.type === 'req') entries = reqSlips(scope.id);
  if (scope.type === 'ret') rets = S.returns.filter(r => String(r.id) === String(scope.id));
  if (scope.type === 'day') { entries = S.entries.filter(e => entryDate(e) === scope.id); rets = S.returns.filter(r => r.serial && (r.date === scope.id)); }
  entries.forEach(e => { const k = 'e' + e.id; if (seen.has(k) || (!e.serial && !e.slip)) return; seen.add(k); const d = entryDate(e); T.push({ key: k, serial: String(e.serial || '').trim(), slip: e.slip, from: usOf(d, -3), to: usOf(d, 2) }); });
  rets.forEach(r => { if (!r.serial) return; const d = r.date; T.push({ key: 'r' + r.id, serial: String(r.serial).trim(), slip: '', from: usOf(d, -3), to: usOf(d, 2) }); });
  return T;
}
async function startVerify(scope) {
  if (!N) { toast('Open this inside the JV StoreOps app.'); return; }
  const T = vTargetsFor(scope), noSer = scope.type === 'ret' && !T.length;
  if (noSer) { toast('This return has no Serial yet, so there is nothing to check on CUIMS.'); return; }
  const title = scope.type === 'req' ? 'Request ' + scope.id : scope.type === 'ret' ? 'Return ' + ((S.returns.find(r => String(r.id) === String(scope.id)) || {}).no || '') : 'All of ' + fmtLong(scope.id);
  if (scope.type !== 'day' && !T.length) { toast('No slip or serial saved for this request yet.'); return; }
  if (!(await uiConfirm('Verify ' + title + ' on CUIMS? It only reads Show Transactions and opens each serial with SHOW. Nothing is changed or submitted. ' + T.length + ' serial' + (T.length === 1 ? '' : 's') + (scope.type === 'day' ? ' + every other transaction of that day' : '') + ' will be checked.', 'Start checking'))) return;
  const job = { id: 'V' + Date.now(), kind: 'verify', phase: 'verify', slip: 'VERIFY', store: title, title, scope, targets: T, idx: 0, res: {}, log: [], tries: {}, queue: false, autoSubmit: false, items: [] };
  if (scope.type === 'day') job.day = { us: usOf(scope.id), label: fmtLong(scope.id) };
  { const I = ignList(); job.ignore = { serials: Object.keys(I.serials), people: Object.keys(I.people) }; }
  N.startJob(jobJson(job));
}
function ignList() { S.cuimsIgnore = S.cuimsIgnore || { serials: {}, people: {} }; return S.cuimsIgnore; }
function personCode(txt) { const m = String(txt || '').match(/GA\d{6}/i); return m ? m[0].toUpperCase() : ''; }
function isIgnored(serial, entryBy) { const I = ignList(); return !!I.serials[String(serial)] || (!!personCode(entryBy) && !!I.people[personCode(entryBy)]); }
function vNorm(x) { return String(x || '').trim().toUpperCase().replace(/\s+/g, ' '); }
function buildVerifyReport(e) {
  const scope = e.scope || {}, res = e.res || {}, F = [], DT = {};
  const add = o => F.push(Object.assign({ id: 'f' + F.length + Date.now() }, o));
  Object.entries(res).forEach(([key, r]) => {
    const ent = key[0] === 'e' ? S.entries.find(x => 'e' + x.id === key) : null, ret = key[0] === 'r' ? S.returns.find(x => 'r' + x.id === key) : null;
    if (key[0] === 'x') { if (r.list && isIgnored(r.list.serial, r.list.entryBy)) return; if (r.found && r.shown) DT[key] = { serial: r.list.serial, slip: r.shown.slip || r.list.slip, date: r.list.entryDate, entryBy: r.list.entryBy, rcv: r.list.rcv || r.shown.rcv, pa: r.shown.pa, type: r.shown.type, issueType: r.shown.issueType, dept: r.shown.dept, desc: r.list.desc, items: (r.shown.items || []).map(c => ({ code: vNorm(c.code), name: c.name || itemName(c.code), qty: Number(c.qty), remark: c.remark || '', app: null })), missing: [] }; if (r.found && r.shown) { const known = S.entries.some(z => String(z.serial) === String(r.list.serial)) || S.returns.some(z => String(z.serial) === String(r.list.serial)); if (!known) add({ key, kind: 'notInApp', serial: r.list.serial, slip: r.list.slip || r.shown.slip, store: r.shown.pa, rcv: r.list.rcv || r.shown.rcv, isReturn: r.list.isReturn, items: r.shown.items, entryBy: r.list.entryBy, date: r.list.entryDate }); } return; }
    const label = ent ? ent.slip + (ent.serial ? ' · #' + ent.serial : '') : ret ? ret.no + ' · #' + ret.serial : key;
    const exp = ent ? ent.items.map(i => ({ code: vNorm(i.code), qty: Number(i.qty), remark: i.remark || '', lineId: i.lineId, req: i.req })) : ret ? ret.items.map(i => ({ code: vNorm(i.code), qty: Number(i.qty), remark: retRemark(ret) })) : [];
    if (!r.found) { add({ key, label, kind: 'notFound', serial: r.serial, slip: r.slip }); return; }
    const sh = r.shown || { items: [] };
    { const ap = {}; exp.forEach(x => { ap[x.code] = x; });
      DT[key] = { isRet: !!ret, emp: sh.emp || '', codes: (r.list || {}).codes || [], serial: (r.list || {}).serial || r.serial || '', slip: sh.slip || (r.list || {}).slip || '', date: (r.list || {}).entryDate || sh.date || '', entryBy: (r.list || {}).entryBy || '', rcv: (r.list || {}).rcv || sh.rcv || '', pa: sh.pa || '', type: sh.type || '', issueType: sh.issueType || '', dept: sh.dept || '', desc: (r.list || {}).desc || '',
        items: (sh.items || []).map(c => { const a2 = ap[vNorm(c.code)]; return { code: vNorm(c.code), name: c.name || itemName(c.code), qty: Number(c.qty), remark: c.remark || '', app: a2 ? a2.qty : null }; }),
        missing: exp.filter(x => !(sh.items || []).some(c => vNorm(c.code) === x.code)).map(x => ({ code: x.code, qty: x.qty })) }; }
    if (ent && !String(ent.serial || '').trim() && r.list && r.list.serial) add({ key, label, kind: 'serial', val: r.list.serial });
    const ms = [...new Set(r.multi || [])]; if (ms.length > 1) add({ key, label, kind: 'multi', serials: ms });
    if (ent && sh.pa && vNorm(sh.pa) !== vNorm(ent.store)) add({ key, label, kind: 'store', app: ent.store, cuims: sh.pa });
    const appR = String(ent ? ent.rcv : ret ? ret.by : '');
    const okCode = x => validRcv(String(x || ''));
    const storeSide = ret ? new Set([String(sh.rcv || ''), String((r.list && r.list.rcv) || '')].filter(okCode)) : new Set();
    const cand = ret ? [...new Set([sh.emp].concat((r.list && r.list.codes) || [], sh.allCodes || []).filter(okCode).map(String))].filter(c => !storeSide.has(c) || c === String(sh.emp))
      : [...new Set([].concat((r.list && r.list.rcv) || [], sh.rcv || []).filter(okCode).map(String))];
    const best = ret ? (okCode(sh.emp) ? sh.emp : cand[0]) : cand[0];
    if (appR && cand.length && !cand.includes(appR)) add({ key, label, kind: 'rcv', ret: !!ret, app: appR, cuims: best, all: cand });
    if (ret && sh.type && !/return/i.test(sh.type)) add({ key, label, kind: 'type', cuims: sh.type });
    const cu = {}; (sh.items || []).forEach(i => { cu[vNorm(i.code)] = i; });
    exp.forEach(x => { const c = cu[x.code];
      if (!c) add({ key, label, kind: 'missing', code: x.code, qty: x.qty, lineId: x.lineId });
      else { if (Math.abs(Number(c.qty) - x.qty) > 1e-6) add({ key, label, kind: 'qty', code: x.code, app: x.qty, cuims: Number(c.qty), lineId: x.lineId });
        if (x.remark && vNorm(c.remark) !== vNorm(x.remark)) add({ key, label, kind: 'remark', code: x.code, app: x.remark, cuims: c.remark || '(blank)' }); } });
    const ex = new Set(exp.map(x => x.code)); (sh.items || []).forEach(c => { if (!ex.has(vNorm(c.code))) add({ key, label, kind: 'extra', code: vNorm(c.code), qty: Number(c.qty), name: c.name }); });
    if (!F.some(f => f.key === key)) add({ key, label, kind: 'ok', n: exp.length });
  });
  const rep = { details: DT, id: 'VR' + Date.now(), at: new Date().toISOString(), scope, title: e.title || (scope.type === 'day' ? 'All of ' + fmtLong(scope.id) : scope.id), findings: F, checked: Object.keys(res).filter(k => k[0] !== 'x').length, dayCount: (e.dayRows || []).length };
  S.verifyReports = [rep].concat(S.verifyReports || []).slice(0, 40);
  S.verified = S.verified || {};
  const reqOf = k => { const en = S.entries.find(x => 'e' + x.id === k); return en ? [...new Set(en.items.map(i => i.req).filter(Boolean).concat(en.reqs ? String(en.reqs).split(/\s*,\s*/) : []))] : []; };
  const per = {}; F.forEach(f => reqOf(f.key).forEach(q => { per[q] = per[q] || 0; if (f.kind !== 'ok' && !fIgnored(f)) per[q]++; }));
  Object.entries(per).forEach(([q, n]) => { S.verified[q] = { at: rep.at, issues: n, rep: rep.id }; });
  F.filter(f => f.key[0] === 'r').forEach(f => { const r = S.returns.find(x => 'r' + x.id === f.key); if (r) r.verified = { at: rep.at, issues: F.filter(g => g.key === f.key && g.kind !== 'ok' && !fIgnored(g)).length }; });
  save(); ui.vrep = rep.id; ui.view = 'vreport'; render(); window.scrollTo(0, 0);
}
function fSig(f) { return [f.kind, f.label || f.serial || f.slip || f.key, f.code || ''].join('|'); }
function fIgnored(f) { return f.kind !== 'ok' && !!(S.verifyIgnore || {})[fSig(f)]; }
function vFinding(f, rep) {
  if (fIgnored(f) && !ui.showIgn) return '';
  const nm = c => esc(itemName(c));
  const T = { ok: ['All good', 'c-ok', f.n + ' article' + (f.n === 1 ? '' : 's') + ' match CUIMS exactly'],
    notFound: ['Not found on CUIMS', 'c-no', (f.serial ? 'Serial ' + f.serial : 'Slip ' + f.slip) + ' is not in Show Transactions'],
    serial: ['Serial missing in app', 'c-gd', 'CUIMS has Serial ' + f.val],
    multi: ['Slip used more than once', 'c-no', 'Serials ' + (f.serials || []).join(', ')],
    store: ['Store differs', 'c-no', 'App: ' + esc(f.app) + ' · CUIMS Project Area: ' + esc(f.cuims)],
    rcv: [f.ret ? 'By employee differs' : 'Receiver differs', 'c-no', 'App: ' + esc(rcvLabel(f.app)) + (rcvName(f.app) ? ' ' + esc(rcvName(f.app)) : '') + ' · CUIMS: ' + (validRcv(String(f.cuims || '')) ? esc(rcvLabel(f.cuims)) + (rcvName(f.cuims) ? ' ' + esc(rcvName(f.cuims)) : '') : 'not readable') + ((f.all || []).length > 1 ? ' · codes on CUIMS: ' + f.all.map(c => rcvLabel(c)).join(', ') : '')],
    type: ['Not a return on CUIMS', 'c-no', 'CUIMS type: ' + esc(f.cuims)],
    missing: ['Missing on CUIMS', 'c-no', nm(f.code) + ' (' + esc(f.code) + ') ' + num(f.qty) + ' is in the app but not in this serial'],
    qty: ['Qty differs', 'c-gd', nm(f.code) + ' · app ' + num(f.app) + ' · CUIMS ' + num(f.cuims)],
    remark: ['Remark differs', 'c-gd', nm(f.code) + ' · CUIMS: ' + esc(f.cuims)],
    extra: ['Extra on CUIMS', 'c-no', esc(f.name || itemName(f.code)) + ' (' + esc(f.code) + ') ' + num(f.qty) + ' is on CUIMS but not in the app'],
    notInApp: ['On CUIMS, not in app', 'c-no', (f.isReturn ? 'Return' : 'Issue') + ' Serial ' + esc(f.serial) + ' · Slip ' + esc(f.slip || '–') + ' · ' + esc(f.store || '') + ' · ' + esc(rcvLabel(f.rcv || '–')) + ' · ' + (f.items || []).length + ' articles · by ' + esc(f.entryBy || '')] }[f.kind] || ['Note', 'c-gy', ''];
  const fix = f.fixed ? '<span class="sc ok">fixed</span>' : ({ serial: 'Save Serial ' + f.val + ' in app', qty: 'Use CUIMS qty in app', missing: 'Make it pending again', extra: 'Add to app as issued', store: 'Use CUIMS store in app', rcv: f.ret ? 'Use CUIMS employee in app' : 'Use CUIMS receiver in app', notInApp: 'Add as manual slip' }[f.kind]);
  if (f.kind === 'notInApp' && (f.ignored || isIgnored(f.serial, f.entryBy))) return '<div class="vf"><div class="row">' + pill('Ignored', 'c-gy') + '</div><div class="vft">Serial ' + esc(f.serial) + ' is on your ignore list. It will not be checked again.</div></div>';
  const ign = f.kind === 'notInApp' && !f.fixed ? '<div class="grid2" style="margin-top:2px"><button class="btn sm ghost" data-a="vfIgn" data-v="' + rep.id + '|' + f.id + '">Ignore this serial</button>' + (personCode(f.entryBy) ? '<button class="btn sm ghost" data-a="vfIgnP" data-v="' + rep.id + '|' + f.id + '">Ignore all by ' + esc(personCode(f.entryBy)) + '</button>' : '<span></span>') + '</div>' : '';
  const igb = f.kind === 'ok' || f.fixed ? '' : fIgnored(f) ? '<div class="row" style="gap:8px"><span class="sc gd">Ignored' + ((S.verifyIgnore[fSig(f)] || {}).note ? ': ' + esc(S.verifyIgnore[fSig(f)].note) : '') + '</span><button class="btn sm ghost" data-a="vfUnIgn" data-v="' + rep.id + '|' + f.id + '">Un-ignore</button></div>' : '<button class="btn sm ghost" data-a="vfIgnF" data-v="' + rep.id + '|' + f.id + '">Ignore this error</button>';
  return '<div class="vf' + (fIgnored(f) ? ' ign' : '') + '"><div class="row">' + pill(T[0], T[1]) + (f.label ? '<span class="note mono">' + esc(f.label) + '</span>' : '') + '</div><div class="vft">' + T[2] + '</div>' + (fix && !f.fixed && !fIgnored(f) ? '<button class="btn sm" data-a="vfFix" data-v="' + rep.id + '|' + f.id + '">' + esc(fix) + '</button>' : (f.fixed ? '<span class="sc ok">Fixed in app</span>' : '')) + (fIgnored(f) ? '' : ign) + igb + '</div>';
}
function vReport() {
  const R = (S.verifyReports || []).find(r => r.id === ui.vrep) || (S.verifyReports || [])[0];
  if (R) R.findings = R.findings.filter(f => !(f.kind === 'multi' && new Set(f.serials || []).size < 2) && !(f.kind === 'rcv' && !validRcv(String(f.cuims || ''))));
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Verification</h1><div class="sub">' + (R ? esc(R.title) + ' · checked ' + esc(fmtDT(R.at)) : 'No checks yet') + '</div></div></header><main>';
  if (!R) return h + '<div class="card pad note">Use "Verify on CUIMS" on a request, a return, or a whole day.</div></main>';
  const bad = R.findings.filter(f => f.kind !== 'ok' && !f.fixed && !fIgnored(f) && !(f.kind === 'notInApp' && isIgnored(f.serial, f.entryBy))), ok = R.findings.filter(f => f.kind === 'ok'), nIgn = R.findings.filter(fIgnored).length;
  h += '<div class="grid3"><div class="tile t-ok"><b>' + ok.length + '</b><span>All good</span></div><div class="tile t-pt"><b>' + bad.length + '</b><span>To check</span></div><div class="tile t-in"><b>' + R.checked + '</b><span>Serials read</span></div></div>';
  if (R.dayCount) h += '<div class="note">' + R.dayCount + ' transactions listed on CUIMS for that day.</div>';
  if (nIgn) h += '<button class="btn sm ghost" data-a="vfShowIgn">' + (ui.showIgn ? 'Hide' : 'Show') + ' ' + nIgn + ' ignored error' + (nIgn > 1 ? 's' : '') + '</button>';
  if (!bad.length) h += '<div class="okbox"><span>' + (nIgn ? 'Everything else matches CUIMS.' : 'Everything matches CUIMS.') + '</span></div>';
  const G = {}; R.findings.forEach(f => (G[f.key] = G[f.key] || []).push(f));
  Object.values(G).filter(L => ui.showIgn || !L.every(f => fIgnored(f) || (f.kind === 'notInApp' && isIgnored(f.serial, f.entryBy)))).sort((a, b) => (b.some(f => f.kind !== 'ok' && !f.fixed) ? 1 : 0) - (a.some(f => f.kind !== 'ok' && !f.fixed) ? 1 : 0)).forEach(L => {
    const en = S.entries.find(x => 'e' + x.id === L[0].key), rt = S.returns.find(x => 'r' + x.id === L[0].key);
    const head = en ? '<span class="reqno sm" data-req="' + esc((en.items[0] || {}).req || en.reqs || '') + '">' + esc((en.items[0] || {}).req || en.reqs || '–') + '</span> <b>' + esc(en.store) + '</b>' : rt ? '<span class="stag ret" style="position:static">' + esc(rt.no) + '</span> <b>' + esc(rt.store) + '</b>' : '<b>Not in the app</b>';
    const D = (R.details || {})[L[0].key], dk = R.id + ':' + L[0].key, op = !!(ui.vdOpen || {})[dk];
    let det = '';
    if (D) { det = '<button class="leftbtn retl" data-a="vdTog" data-v="' + esc(dk) + '" style="border-radius:16px"><span>' + (op ? 'Hide' : 'Show') + ' CUIMS details · ' + D.items.length + ' articles</span>' + ico(op ? 'up' : 'down', 18) + '</button>';
      if (op) det += '<div class="vdet"><div class="vdgrid">' + [['Serial', D.serial], ['Slip No', D.slip], ['Entry date', D.date], ['Entered by', D.entryBy], [D.isRet ? 'By employee (CUIMS)' : 'Received by', (D.isRet ? (D.emp || (D.codes || [])[0]) : D.rcv) ? rcvLabel(D.isRet ? (D.emp || D.codes[0]) : D.rcv) + (rcvName(D.isRet ? (D.emp || D.codes[0]) : D.rcv) ? ' ' + rcvName(D.isRet ? (D.emp || D.codes[0]) : D.rcv) : '') : ''], [D.isRet ? 'Other codes on CUIMS' : '', D.isRet ? (D.codes || []).filter(c => c !== (D.emp || D.codes[0])).map(c => rcvLabel(c)).join(', ') : ''], ['Project Area', D.pa], ['Transaction', [D.type, D.issueType].filter(Boolean).join(' · ')], ['Department', D.dept]].filter(x => x[1]).map(x => '<div><span>' + x[0] + '</span><b>' + esc(x[1]) + '</b></div>').join('') + '</div>' +
        '<div class="tblwrap"><table><tr><th>Code</th><th>Item</th><th>CUIMS qty</th><th>App qty</th><th>Remarks</th></tr>' +
        D.items.map(i => '<tr><td class="mono">' + esc(i.code) + '</td><td>' + esc(i.name) + '</td><td><b>' + num(i.qty) + '</b> ' + esc(itemUom(i.code)) + '</td><td' + (i.app == null ? ' style="color:var(--noInk);font-weight:700">not in app' : Math.abs(i.app - i.qty) > 1e-6 ? ' style="color:#B45309;font-weight:700">' + num(i.app) : ' style="color:#0B5E3D;font-weight:700">' + num(i.app) + ' ' + ICK + '') + '</td><td>' + esc(i.remark || '–') + '</td></tr>').join('') +
        D.missing.map(m => '<tr style="background:#FFF0F3"><td class="mono">' + esc(m.code) + '</td><td>' + esc(itemName(m.code)) + '</td><td style="color:var(--noInk);font-weight:700">missing</td><td><b>' + num(m.qty) + '</b></td><td>–</td></tr>').join('') + '</table></div></div>'; }
    h += '<div class="card pad col" style="gap:10px"><div>' + head + '</div>' + L.map(f => vFinding(f, R)).join('') + det + '</div>';
  });
  h += '<div class="grid2"><button class="btn" data-a="vrExport">Download findings</button><button class="btn" data-a="vrExportItems">Download all articles</button></div><button class="btn ghost" data-a="vrList">All reports</button>';
  return h + '</main>';
}
/* ---------------- Link CUIMS serials to requests (entries done outside the app) ---------------- */
function cuDate(t) { const m = String(t || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?)?/i); if (!m) return { iso: today(), time: '' };
  let hh = +(m[4] || 0); if (m[6]) { if (/PM/i.test(m[6]) && hh < 12) hh += 12; if (/AM/i.test(m[6]) && hh === 12) hh = 0; }
  return { iso: m[3] + '-' + String(m[1]).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0'), time: m[4] ? String(hh).padStart(2, '0') + ':' + m[5] : '' }; }
function addDays(iso, k) { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + k); return isoOf(d); }
function lkRange(f) { f.rFrom = f.rFrom || f.date || today(); f.rTo = f.rTo && f.rTo >= f.rFrom ? f.rTo : f.rFrom; f.cFrom = f.cFrom || f.rFrom; f.cTo = f.cTo && f.cTo >= f.cFrom ? f.cTo : addDays(f.rTo, 1); return f; }
function linkReqs(a, b) { b = b || a; return requests().filter(r => r.date >= a && r.date <= b && r.lines.some(l => l.status === 'waiting')).sort((a, b) => String(a.req).localeCompare(String(b.req), undefined, { numeric: true })); }
function shLink() {
  const f = lkRange(ui.form), R = linkReqs(f.rFrom, f.rTo);
  const gap = Math.round((new Date(f.cTo) - new Date(f.cFrom)) / 864e5);
  let h = '<div class="row"><h2>Link CUIMS serials</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="note">For issues already done on CUIMS outside the app. Type the Serial No(s) for each request (comma separated), or let the app find them for the whole day. Nothing is saved until you confirm.</div>';
  h += '<div class="card pad col" style="gap:10px"><b>Requests from these dates</b><div class="grid2"><label class="f">From<input type="date" data-lk="rFrom" value="' + esc(f.rFrom) + '"></label><label class="f">To<input type="date" data-lk="rTo" value="' + esc(f.rTo) + '"></label></div>' +
    '<div class="daychips">' + [['0', 'One day'], ['1', '2 days'], ['2', '3 days'], ['6', '7 days']].map(([k, l]) => '<button data-a="lkRspan" data-v="' + k + '" class="' + (String(Math.round((new Date(f.rTo) - new Date(f.rFrom)) / 864e5)) === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div></div>';
  h += '<div class="card pad col" style="gap:10px"><b>Search CUIMS between</b><div class="grid2"><label class="f">From<input type="date" data-lk="cFrom" value="' + esc(f.cFrom) + '"></label><label class="f">To<input type="date" data-lk="cTo" value="' + esc(f.cTo) + '"></label></div>' +
    '<div class="daychips">' + [['same', 'Same as requests'], ['1', '+1 day gap'], ['2', '+2 days'], ['3', '+3 days']].map(([k, l]) => { const on = k === 'same' ? (f.cFrom === f.rFrom && f.cTo === f.rTo) : (f.cFrom === f.rFrom && f.cTo === addDays(f.rTo, +k)); return '<button data-a="lkCspan" data-v="' + k + '" class="' + (on ? 'on' : '') + '">' + l + '</button>'; }).join('') + '</div>' +
    '<div class="note">CUIMS Show Transactions will use From ' + usOf(f.cFrom) + ' To ' + usOf(f.cTo) + ' (' + (gap + 1) + ' day' + (gap ? 's' : '') + ').</div></div>';
  h += '<button class="btn ret full" data-a="lkAuto">Find serials automatically · ' + fmtShort(f.cFrom) + (f.cTo !== f.cFrom ? ' – ' + fmtShort(f.cTo) : '') + '</button>';
  if (!R.length) return h + '<div class="card pad note">No open requests on these dates.</div>';
  h += '<div class="card" style="overflow:hidden">' + R.map(r => '<div class="line" style="gap:6px"><div class="row"><span><span class="reqno sm" data-req="' + esc(r.req) + '">' + esc(r.req) + '</span> <b>' + esc(r.store) + '</b>' + (f.rFrom !== f.rTo ? ' <span class="note">' + fmtShort(r.date) + '</span>' : '') + '</span><span class="note">' + r.lines.filter(l => l.status === 'waiting').length + ' pending</span></div><input type="text" inputmode="numeric" data-lks="' + esc(r.req) + '" value="' + esc((f.map || {})[r.req] || '') + '" placeholder="Serial No(s), e.g. 21910, 21911" class="mono"></div>').join('') + '</div>';
  const n = Object.values(f.map || {}).join(',').split(/[^\d]+/).filter(x => /^\d{3,9}$/.test(x)).length;
  h += '<button class="btn main full" data-a="lkRead"' + (n ? '' : ' disabled') + '>Read ' + n + ' serial' + (n === 1 ? '' : 's') + ' on CUIMS</button>';
  return h;
}
async function startLink(auto) {
  const f = lkRange(ui.form); if (!N) { toast('Open this inside the JV StoreOps app.'); return; }
  const map = {}, T = [], seen = new Set();
  if (!auto) Object.entries(f.map || {}).forEach(([req, txt]) => String(txt).split(/[^\d]+/).filter(x => /^\d{3,9}$/.test(x)).forEach(sn => { (map[req] = map[req] || []).push(sn); if (!seen.has(sn)) { seen.add(sn); T.push({ key: 's' + sn, serial: sn, slip: '', from: usOf(f.cFrom), to: usOf(f.cTo) }); } }));
  if (!auto && !T.length) { toast('Type at least one Serial No.'); return; }
  if (!(await uiConfirm(auto ? 'Find every CUIMS issue from ' + usOf(f.cFrom) + ' to ' + usOf(f.cTo) + ' and match it to your requests of ' + fmtShort(f.rFrom) + (f.rTo !== f.rFrom ? ' – ' + fmtShort(f.rTo) : '') + ' by store and articles? It only reads CUIMS.' : 'Read ' + T.length + ' serial' + (T.length > 1 ? 's' : '') + ' on CUIMS and match them to your requests? It only reads CUIMS.', 'Start'))) return;
  const known = S.entries.map(e => String(e.serial || '')).filter(Boolean);
  const job = { id: 'V' + Date.now(), kind: 'verify', phase: 'verify', slip: 'LINK', store: 'Link ' + fmtShort(f.date), title: (auto ? 'Find serials · ' : 'Link serials · ') + fmtShort(f.rFrom) + (f.rTo !== f.rFrom ? ' – ' + fmtShort(f.rTo) : ''), scope: { type: auto ? 'linkday' : 'link', id: f.rFrom, from: f.rFrom, to: f.rTo, map }, targets: T, idx: 0, res: {}, log: [], tries: {}, queue: false, autoSubmit: false, items: [] };
  if (auto) job.day = { us: usOf(f.cFrom), to: usOf(f.cTo), label: fmtShort(f.cFrom) + (f.cTo !== f.cFrom ? ' – ' + fmtShort(f.cTo) : '') };
  { const I = ignList(); job.ignore = { serials: Object.keys(I.serials).concat(known), people: Object.keys(I.people) }; }
  ui.sheet = null; renderSheet(); N.startJob(jobJson(job));
}
function buildLinkProposal(e) {
  const scope = e.scope || {}, res = e.res || {}, map = scope.map || {}, d = scope.id;
  const rf = scope.from || d, rt = scope.to || d;
  const reqs = requests().filter(r => (scope.type === 'link' ? Object.keys(map).includes(r.req) : r.date >= rf && r.date <= rt) && r.lines.some(l => l.status === 'waiting'));
  const txs = Object.entries(res).filter(([k, r]) => r.found && r.shown).map(([k, r]) => { const dt = cuDate((r.list || {}).entryDate);
    return { serial: (r.list || {}).serial || k.slice(1), slip: (r.shown.slip || (r.list || {}).slip || '').trim(), pa: r.shown.pa || '', rcv: (r.list || {}).rcv || r.shown.rcv || '', by: (r.list || {}).entryBy || '', iso: dt.iso, time: dt.time, isRet: !!(r.list || {}).isReturn || /return/i.test(r.shown.type || ''), items: (r.shown.items || []).map(i => ({ code: vNorm(i.code), qty: Number(i.qty), remark: i.remark || '', name: i.name || itemName(i.code) })) }; })
    .filter(t => !t.isRet && !S.entries.some(x => String(x.serial) === String(t.serial)));
  const notFound = Object.entries(res).filter(([k, r]) => !r.found).map(([k, r]) => r.serial || k.slice(1));
  const P = {}; reqs.forEach(r => { P[r.req] = { req: r.req, store: r.store, date: r.date, txs: [], on: true }; });
  txs.forEach(t => {
    let to = Object.keys(map).find(q => (map[q] || []).includes(String(t.serial)));
    if (!to) { let bestN = 0; reqs.forEach(r => { if (vNorm(r.store) !== vNorm(t.pa)) return; const w = new Set(r.lines.filter(l => l.status === 'waiting').map(l => vNorm(l.code))); const n = t.items.filter(i => w.has(i.code)).length; if (n > bestN) { bestN = n; to = r.req; } }); }
    if (to && P[to]) P[to].txs.push(t); else (P.__none = P.__none || { req: '', store: 'Not matched to a request', txs: [], on: false }).txs.push(t);
  });
  Object.values(P).forEach(p => { if (!p.req) return; const r = reqs.find(x => x.req === p.req); const W = r.lines.filter(l => l.status === 'waiting'); const used = {};
    p.rows = W.map(l => ({ lineId: l.id, code: vNorm(l.code), want: l.qty, got: 0, serials: [] }));
    p.extra = [];
    p.txs.sort((a, b) => (a.iso + a.time).localeCompare(b.iso + b.time)).forEach(t => t.items.forEach(i => { const row = p.rows.find(x => x.code === i.code && x.got < x.want + 1e-9 && !used[x.lineId + '|' + t.serial]);
      if (row) { row.got += i.qty; row.serials.push(t.serial); used[row.lineId + '|' + t.serial] = 1; } else p.extra.push(Object.assign({ serial: t.serial }, i)); }));
    if (!p.txs.length) p.on = false; });
  ui.link = { id: 'L' + Date.now(), date: d, props: Object.values(P), notFound };
  ui.view = 'linkReview'; render(); window.scrollTo(0, 0);
}
function vLinkReview() {
  const L = ui.link; if (!L) return '<main><div class="card pad note">Nothing to review.</div></main>';
  const props = L.props.filter(p => p.req), none = L.props.find(p => !p.req);
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">CUIMS serials found</h1><div class="sub">Check what was issued with which serial, then save. Nothing is saved until you tap Save.</div></div></header><main>';
  const nOn = props.filter(p => p.on && p.txs.length).length;
  h += '<div class="grid3"><div class="tile t-in"><b>' + props.filter(p => p.txs.length).length + '</b><span>Requests matched</span></div><div class="tile t-ok"><b>' + props.reduce((n, p) => n + p.txs.length, 0) + '</b><span>Serials</span></div><div class="tile t-pt"><b>' + props.filter(p => !p.txs.length).length + '</b><span>No serial found</span></div></div>';
  if (L.notFound.length) h += '<div class="banner" style="border:0;background:#FFE4EA;color:#8E1B3A">Not found on CUIMS: ' + esc(L.notFound.join(', ')) + '</div>';
  props.forEach((p, pi) => {
    const issued = (p.rows || []).filter(r => r.got > 0 && Math.abs(r.got - r.want) < 1e-6).length, part = (p.rows || []).filter(r => r.got > 0 && r.got < r.want - 1e-6).length, over = (p.rows || []).filter(r => r.got > r.want + 1e-6).length, left = (p.rows || []).filter(r => !r.got).length;
    h += '<div class="card pad col" style="gap:10px' + (p.on && p.txs.length ? ';box-shadow:inset 4px 0 0 #2F6FE0' : '') + '"><div class="row"><span><span class="reqno sm" data-req="' + esc(p.req) + '">' + esc(p.req) + '</span> <b>' + esc(p.store) + '</b></span>' + (p.txs.length ? '<label class="chk" style="min-height:0"><input type="checkbox" data-a="lkOn" data-v="' + pi + '"' + (p.on ? ' checked' : '') + '> Save</label>' : pill('No serial found', 'c-gd')) + '</div>';
    if (p.txs.length) {
      h += '<div class="slips" style="padding:0">' + p.txs.map(t => '<div class="slipline cu"><span class="stag cu">CUIMS</span><span class="sl">' + esc(t.slip || '–') + '</span>' + serFmt(t.serial) + '<span class="st">' + esc(fmtShort(t.iso)) + (t.time ? ' · ' + esc(t.time) : '') + ' · ' + esc(rcvLabel(t.rcv || '–')) + ' · ' + esc(String(t.by).split('(')[0].trim()) + (vNorm(t.pa) !== vNorm(p.store) ? ' · <b style="color:#B4123B">Project Area ' + esc(t.pa) + '</b>' : '') + '</span></div>').join('') + '</div>';
      h += '<div class="scrow">' + (issued ? '<span class="sc ok">' + issued + ' issued</span>' : '') + (part ? '<span class="sc gd">' + part + ' partly</span>' : '') + (over ? '<span class="sc no">' + over + ' more than asked</span>' : '') + (left ? '<span class="sc no">' + left + ' still pending</span>' : '') + (p.extra.length ? '<span class="sc no">' + p.extra.length + ' not in request</span>' : '') + '</div>';
      h += '<div class="tblwrap"><table><tr><th>Item</th><th>Asked</th><th>CUIMS</th><th>Serial</th><th>Result</th></tr>' + p.rows.map(r => '<tr><td><b>' + esc(itemName(r.code)) + '</b><div class="note mono">' + esc(r.code) + '</div></td><td>' + num(r.want) + '</td><td><b>' + (r.got ? num(r.got) : '–') + '</b></td><td class="mono">' + esc(r.serials.join(', ') || '–') + '</td><td>' + (!r.got ? '<span class="sc no">pending</span>' : r.got < r.want - 1e-6 ? '<span class="sc gd">' + num(r.want - r.got) + ' stays pending</span>' : r.got > r.want + 1e-6 ? '<span class="sc no">over by ' + num(r.got - r.want) + '</span>' : '<span class="sc ok">issued</span>') + '</td></tr>').join('') +
        p.extra.map(x => '<tr style="background:#FFF0F3"><td><b>' + esc(x.name || itemName(x.code)) + '</b><div class="note mono">' + esc(x.code) + '</div></td><td>–</td><td><b>' + num(x.qty) + '</b></td><td class="mono">' + esc(x.serial) + '</td><td><span class="sc no">not in request</span></td></tr>').join('') + '</table></div>';
    } else h += '<div class="note">Nothing on CUIMS was matched to this request. It stays pending.</div>';
    h += '</div>';
  });
  if (none && none.txs.length) h += '<div class="card pad col" style="gap:8px"><b>On CUIMS, not matched to a request (' + none.txs.length + ')</b>' + none.txs.map(t => '<div class="slipline cu"><span class="stag cu">CUIMS</span><span class="sl">' + esc(t.slip || '–') + '</span>' + serFmt(t.serial) + '<span class="st">' + esc(t.pa) + ' · ' + t.items.length + ' art. · ' + esc(String(t.by).split('(')[0].trim()) + '</span></div>').join('') + '<div class="note">Type these serials against the right request in Link CUIMS serials, or ignore them.</div></div>';
  h += '<button class="btn main full" data-a="lkSave"' + (nOn ? '' : ' disabled') + '>Save ' + nOn + ' request' + (nOn === 1 ? '' : 's') + ' with their serials</button>';
  return h + '</main>';
}
function vReportList() {
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Verification reports</h1><div class="sub">Last 40 checks against CUIMS.</div></div></header><main>';
  h += '<button class="btn ret full" data-a="vfDayPick">Verify a whole day on CUIMS</button>';
  h += '<button class="btn full" data-a="lkOpen">Link CUIMS serials to requests</button>';
  { const I = ignList(), sk = Object.entries(I.serials), pk = Object.entries(I.people);
    h += '<div class="card" style="overflow:hidden"><button class="mgfh" data-a="ignTog"><b>Ignore list</b>' + pill((sk.length + pk.length + Object.keys(S.verifyIgnore || {}).length) + ' rules', 'c-gy') + ico(ui.ignOpen ? 'up' : 'down', 18) + '</button>';
    if (ui.ignOpen) { h += '<div class="pad col" style="gap:8px;padding-top:0"><div class="note">CUIMS entries on this list are never checked, reported or added to your data.</div>';
      h += sk.map(([k, v]) => '<div class="line" style="flex-direction:row;align-items:center;gap:10px;padding:10px 0"><span style="flex:1;min-width:0"><b>Serial ' + esc(k) + '</b><div class="meta"><span>' + esc([v.slip ? 'Slip ' + v.slip : '', v.store, v.by].filter(Boolean).join(' · ')) + '</span></div></span><button class="btn sm ghost" data-a="ignDel" data-v="s|' + esc(k) + '">Remove</button></div>').join('');
      h += pk.map(([k, v]) => '<div class="line" style="flex-direction:row;align-items:center;gap:10px;padding:10px 0"><span style="flex:1;min-width:0"><b>Everything entered by ' + esc(k) + '</b><div class="meta"><span>' + esc(v.name || '') + '</span></div></span><button class="btn sm ghost" data-a="ignDel" data-v="p|' + esc(k) + '">Remove</button></div>').join('');
      h += Object.entries(S.verifyIgnore || {}).map(([k, v]) => '<div class="line" style="flex-direction:row;align-items:center;gap:10px;padding:10px 0"><span style="flex:1;min-width:0"><b>Error ignored · ' + esc(v.label || '') + '</b><div class="meta"><span>' + esc(v.kind + (v.code ? ' · ' + v.code : '') + (v.note ? ' · ' + v.note : '')) + '</span></div></span><button class="btn sm ghost" data-a="ignDelE" data-v="' + esc(k) + '">Remove</button></div>').join('');
      h += '<div class="grid2"><button class="btn sm" data-a="ignAddS">+ Serial No</button><button class="btn sm" data-a="ignAddP">+ Person (GA code)</button></div></div>'; }
    h += '</div>'; }
  (S.verifyReports || []).forEach(r => { const bad = r.findings.filter(f => f.kind !== 'ok' && !f.fixed && !fIgnored(f) && !(f.kind === 'notInApp' && isIgnored(f.serial, f.entryBy))).length;
    h += '<button class="card pad tap col" style="gap:4px" data-a="vrOpen" data-v="' + r.id + '"><div class="row"><b>' + esc(r.title) + '</b>' + (bad ? pill(bad + ' to check', 'c-no') : pill('All good', 'c-ok')) + '</div><div class="note">' + esc(fmtDT(r.at)) + ' · ' + r.checked + ' serials</div></button>'; });
  if (!(S.verifyReports || []).length) h += '<div class="card pad note">No checks yet.</div>';
  return h + '</main>';
}
function verifyBadge(req) { const v = (S.verified || {})[req]; if (!v) return ''; return v.issues ? '<span class="vbadge bad">' + v.issues + ' to check</span>' : '<span class="vbadge">Verified ' + esc(fmtShort(isoOf(new Date(v.at)))) + '</span>'; }
function vCheck() {
  const I = dataIssues();
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Data check</h1><div class="sub">Finds clashes and errors in your data, with a button to fix each one.</div></div></header><main>';
  if (!I.length) return h + '<div class="okbox">' + ico('right', 16).replace('M9 6l6 6-6 6', 'M5 12.5l4.5 4.5L19 7.5') + '<span>All clear. No clashes or errors found in ' + S.lines.length + ' articles and ' + S.entries.length + ' slips.</span></div></main>';
  h += '<div class="banner" style="background:#FFE4EA;color:#8E1B3A;border:0"><b>' + I.length + ' things to check.</b> Nothing changes until you tap a button.</div>';
  I.forEach(x => {
    if (x.kind === 'multi') h += '<div class="card pad col" style="gap:10px"><div class="row"><span class="reqno" data-req="' + esc(x.req) + '">' + esc(x.req) + '</span>' + pill('Used by ' + x.stores.length + ' stores', 'c-no') + '</div><div class="note">One Request No should belong to one store. Give the wrong one a new number.</div>' +
      x.stores.map(o => '<div class="row" style="align-items:center"><span><b>' + esc(o.st) + '</b><div class="meta"><span>' + o.n + ' articles</span>' + (o.issued ? '<i></i><span>has issued slips</span>' : '') + '</div></span><button class="btn sm" data-a="dcRenum" data-v="' + esc(x.req) + '" data-s="' + esc(o.st) + '">Renumber</button></div>').join('') + '</div>';
    if (x.kind === 'dupline') h += '<div class="card pad col" style="gap:10px"><div class="row"><span class="reqno" data-req="' + esc(x.req) + '">' + esc(x.req) + '</span>' + pill('Item twice', 'c-gd') + '</div><div><b>' + esc(itemName(x.code)) + '</b> <span class="mono note">' + esc(x.code) + '</span><div class="meta"><span>' + esc(x.store) + '</span><i></i><span>qty ' + x.qtys.map(num).join(' + ') + '</span></div></div><div class="grid2"><button class="btn sm" data-a="dcMerge" data-v="' + x.lines.join(',') + '">Merge into one (' + num(x.qtys.reduce((a, b) => a + b, 0)) + ')</button><button class="btn sm ghost" data-a="dcKeepFirst" data-v="' + x.lines.join(',') + '">Keep first only</button></div></div>';
    if (x.kind === 'dates') h += '<div class="card pad col" style="gap:10px"><div class="row"><span class="reqno" data-req="' + esc(x.req) + '">' + esc(x.req) + '</span>' + pill('Mixed dates', 'c-gd') + '</div><div class="note">Articles of this request have different dates: ' + x.dates.map(fmtShort).join(', ') + '.</div><div class="grid2"><button class="btn sm" data-a="dcDate" data-v="' + esc(x.req) + '" data-d="' + x.dates[0] + '">Use ' + fmtShort(x.dates[0]) + '</button><button class="btn sm ghost" data-a="dcDate" data-v="' + esc(x.req) + '" data-d="' + x.dates[x.dates.length - 1] + '">Use ' + fmtShort(x.dates[x.dates.length - 1]) + '</button></div></div>';
    if (x.kind === 'bad') h += '<div class="card pad col" style="gap:10px"><div class="row"><b>Incomplete articles</b>' + pill(x.n, 'c-no') + '</div><div class="note">Missing Request No, store, item code or qty.</div><button class="btn sm" data-a="dcBad" data-v="' + x.ids.join(',') + '">Remove ' + x.n + ' incomplete article' + (x.n > 1 ? 's' : '') + '</button></div>';
    if (x.kind === 'slip') h += '<div class="card pad col" style="gap:6px"><div class="row"><b>Slip ' + esc(x.slip) + ' used ' + x.n + ' times</b>' + pill('Check', 'c-no') + '</div><div class="note">' + esc(x.stores.join(', ')) + '. Edit the wrong one in Registers.</div><button class="btn sm ghost" data-a="dcSlip" data-v="' + esc(x.slip) + '">Show in Search</button></div>';
    if (x.kind === 'retdup') h += '<div class="card pad col" style="gap:8px"><div class="row"><b>Return No ' + esc(x.no) + ' used ' + x.ids.length + ' times</b>' + pill('Duplicate', 'c-no') + '</div><div class="note">' + esc(x.stores.join(', ')) + '</div><button class="btn sm" data-a="dcRetFix" data-v="' + x.ids.slice(1).join(',') + '">Give the extra ' + (x.ids.length - 1) + ' a new number</button></div>';
    if (x.kind === 'retfmt') h += '<div class="card pad col" style="gap:8px"><div class="row"><b>Old-style Return Nos</b>' + pill(x.n, 'c-gd') + '</div><div class="note mono">' + esc(x.nos.slice(0, 12).join(', ')) + (x.nos.length > 12 ? '…' : '') + '</div><div class="note">Renumber them to R-DDMM-NN by the date each return came.</div><button class="btn sm" data-a="dcRetFmt">Renumber all ' + x.n + '</button></div>';
    if (x.kind === 'nostock') h += '<div class="card pad col" style="gap:6px"><div class="row"><b>Items not in the stock sheet</b>' + pill(x.n, 'c-gd') + '</div><div class="note mono">' + esc(x.codes.slice(0, 20).join(', ')) + (x.codes.length > 20 ? '…' : '') + '</div><div class="note">Upload a fresh stock report, or correct the item code in the request.</div></div>';
  });
  return h + '</main>';
}
function renumberReq(from, to) {
  to = String(to || '').trim(); if (!to || to === from) return false;
  if (reqTaken(to)) { toast('Request No ' + to + ' already exists.'); return false; } reqFree(to);
  S.lines.forEach(l => { if (l.req === from) l.req = to; });
  S.entries.forEach(e => e.items.forEach(i => { if (i.req === from) i.req = to; }));
  if (ui.lastReq === from) ui.lastReq = to;
  return true;
}
const UNDO_KEYS = ['emp', 'stores', 'counts', 'zeroWatch', 'zwRules', 'zwMeta', 'zwVegEx', 'lines', 'entries', 'returns', 'hold', 'corrections', 'audit', 'manReqs', 'paper', 'verifyReports'];
const UNDOABLE = { rcvRepl: 'Receiver replaced', empDiscard: 'Cycle discarded', empFresh: 'Reset done', empDelP: 'Employee removed', eigDel: 'Rule removed', eigItemDel: 'Removed from rule', empPhotoDel: 'Photo removed', countDelOld: 'Old count deleted', cpRemove: 'Removed from count', cpRemoveAll: 'Removed from count', countClear: 'Count cycle cleared', zwDel: 'Removed from watch', zwBDel: 'Removed from watch', zwAddSave: 'Added to watch', artQty: 'Quantity changed', artHold: 'Hold changed', artDel: 'Article removed', artsBHold: 'Articles put on hold', artsBRel: 'Articles released', artsBDel: 'Articles removed', dropReq: 'Request removed', dropStore: 'Store pending removed',
  renumReq: 'Request renumbered', dcRenum: 'Request renumbered', impRenum: 'Request renumbered', impDrop: "App's request removed", corrSave: 'Correction saved', markSave: 'Slip added', dcMerge: 'Items merged', dcKeepFirst: 'Duplicate removed', dcDate: 'Date changed', dcBad: 'Incomplete removed',
  bulkSave: 'Requests edited', lkSave: 'CUIMS serials saved', vfFix: 'Fixed in app', dcRetFmt: 'Returns renumbered', dcRetFix: 'Return renumbered', clAdd: 'Count list changed', clDel: 'Count list changed', retBatchSave: 'Returns saved', stkEdit: 'Stock changed', stkRen: 'Item renamed', stkDel: 'Item deleted', stkAdd: 'Item added', mgDone: 'Requests completed', mgPend: 'Pending cleared', mgDel: 'Deleted', mgDelSlipPend: 'Slips deleted, articles pending again', delEntry: 'Entry deleted', delReturn: 'Return deleted', rsClose: 'Article closed', rsOpen: 'Article made pending', rsAll: 'Request completed', rsAdd: 'Article added', saveReq: 'Request edited', saveEntry: 'Entry saved', uploadOk: 'Import done', btSave: 'Batch saved', nrSave: 'Request added', hold: 'Hold changed' };
const UNDO_STOCK = new Set(['lkSave', 'vfFix', 'stkEdit', 'markSave', 'delEntry', 'saveEntry', 'uploadOk', 'mgDelSlipPend']);
let undoTimer = null;
function undoArm(a) { const snap = {}; UNDO_KEYS.concat(UNDO_STOCK.has(a) ? ['stock', 'stockAt', 'stockSrc'] : []).forEach(k => snap[k] = JSON.stringify(S[k] == null ? null : S[k])); ui.pendUndo = { a, label: UNDOABLE[a], snap, at: Date.now() }; }
function undoFire() { const u = ui.pendUndo; ui.pendUndo = null; if (!u || Date.now() - u.at > 120000) return; ui.undo = u; showUndo(); }
function showUndo() {
  let el = document.getElementById('undobar'); if (!el) { el = document.createElement('div'); el.id = 'undobar'; document.body.appendChild(el); }
  const u = ui.undo; if (!u) { el.innerHTML = ''; return; }
  let n = 5; const paint = () => { el.innerHTML = '<div class="undob"><span>' + esc(u.label) + '</span><button data-a="undoDo">Undo · ' + n + '</button></div>'; };
  ui.undoAt = Date.now(); paint(); clearInterval(undoTimer); undoTimer = setInterval(() => { n--; if (n <= 0 || ui.undo !== u) { clearInterval(undoTimer); if (ui.undo === u) { ui.undo = null; el.innerHTML = ''; } return; } paint(); }, 1000);
}
window.jvSaved = (name, mime) => {
  let el = document.getElementById('dlg'); if (!el) { el = document.createElement('div'); el.id = 'dlg'; document.body.appendChild(el); }
  const pdf = /pdf/i.test(mime || name), xl = /sheet|excel|xls/i.test(mime || name);
  el.innerHTML = '<div class="pkbg" data-sv="close"></div><div class="dlgbox savedbox" role="dialog" aria-modal="true"><div class="svhead"><span class="svic ' + (pdf ? 'pdf' : xl ? 'xls' : '') + '">' + (pdf ? 'PDF' : xl ? 'XLS' : 'FILE') + '</span><span><b>Saved</b><span>Downloads / JV StoreOps</span></span></div>' +
    '<div class="svname">' + esc(name) + '</div><div class="grid3"><button class="btn" data-sv="share">Share</button><button class="btn" data-sv="close">Close</button><button class="btn main" data-sv="open">Open</button></div></div>';
  el.querySelectorAll('[data-sv]').forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.sv; el.innerHTML = ''; if (k === 'open' && N && N.openLastFile) N.openLastFile(); if (k === 'share' && N && N.shareLastFile) N.shareLastFile(); });
};
function flashReq(req) {
  document.querySelectorAll('.sel,.selrow').forEach(x => x.classList.remove('sel', 'selrow'));
  document.querySelectorAll('[data-req="' + CSS.escape(req) + '"]').forEach(x => {
    const c = x.closest('.art,.leftrow,.line,.rcard,.card'); if (!c) return;
    const cls = c.classList.contains('rcard') || (c.classList.contains('card') && !c.classList.contains('line')) ? 'sel' : 'selrow';
    if (cls === 'sel') c.classList.add('rcard');
    void c.offsetWidth; c.classList.add(cls);
  });
}
function uiConfirm(msg, okLabel, danger) {
  loader(false);
  return new Promise(res => {
    let el = document.getElementById('dlg'); if (!el) { el = document.createElement('div'); el.id = 'dlg'; document.body.appendChild(el); }
    el.innerHTML = '<div class="pkbg"></div><div class="dlgbox" role="dialog" aria-modal="true"><div class="dlgic' + (danger ? ' no' : '') + '">' + ico('alert', 26) + '</div><div class="dlgmsg">' + esc(msg) + '</div><div class="grid2"><button class="btn" data-dlg="0">Cancel</button><button class="btn main' + (danger ? ' danger' : '') + '" data-dlg="1">' + esc(okLabel || 'OK') + '</button></div></div>';
    el.querySelectorAll('[data-dlg]').forEach(b => b.onclick = e => { e.stopPropagation(); el.innerHTML = ''; res(b.dataset.dlg === '1'); });
  });
}
function curFY() { const d = new Date(), y = d.getFullYear(); return d.getMonth() >= 3 ? y + '-' + (y + 1) : (y - 1) + '-' + y; }
function autoStockCfg() { S.autoStock = Object.assign({ on: true, store: 'Ration Store', fy: '' }, S.autoStock || {}); return S.autoStock; }
function openLiveStock() {
  const c = autoStockCfg();
  if (c.on && N && N.openMgrAuto) { N.openMgrAuto(JSON.stringify({ run: Date.now(), store: c.store || 'Ration Store', fy: c.fy || curFY() })); return; }
  if (N && N.openMgr) N.openMgr(); else toast('Update the app (Settings > App and updates) to use Manager CUIMS.');
}
window.jvStockFile = (b64, name) => { loader(true, 'Reading the stock file'); let n = 0; const go = () => { if (!window.XLSX && n++ < 40) { setTimeout(go, 500); return; } try { jvStockFile2(b64, name); } finally { loader(false); } }; setTimeout(go, 60); };
function jvStockFile2(b64, name) {
  try {
    if (!window.XLSX) { toast('Excel tools not loaded yet. Check internet and try again.'); return; }
    const wb = XLSX.read(b64, { type: 'base64', cellDates: false });
    { const er = erpLive(); if (er && (er.status === 'rs' || er.status === 'hs') && Date.now() - (er.waitAt || 0) < 30 * 60000) { erpGotFile(er, wb); return; } }
    ui.view = null; ui.tab = 'home';
    ui.upload = { kind: 'stock', wb, auto: true, name: name || 'Live stock' };
    ui.upload.result = parseStock(wb);
    if (ui.upload.result.error) ui.upload.error = ui.upload.result.error;
    ui.sheet = { kind: 'upload' }; render(); renderSheet();
    
  } catch (e) { toast('Could not read the downloaded stock file: ' + e.message); }
}
function rcvBook() {
  const m = {}; const put = (c, n) => { c = normRcv(c); n = String(n || '').trim(); if (c && n && !/^(GA|E)\d+$/i.test(n)) m[c] = n; };
  Object.values(S.stores || {}).forEach(x => put(x.rcv, x.rname));
  (S.entries || []).forEach(e => put(e.rcv, e.rname)); (S.returns || []).forEach(r => put(r.by, r.byName));
  Object.values(S.manReqs || {}).forEach(x => put(x.rcv, x.rname));
  Object.entries(S.rnames || {}).forEach(([c, n]) => put(c, n));
  return m;
}
function rcvFind(code) { const k = normRcv(code), out = { k, pend: [], issued: [], stores: [] }; if (!k) return out;
  const by = {}; S.lines.forEach(l => { (by[l.req] = by[l.req] || []).push(l); });
  Object.entries(by).forEach(([req, L]) => { const W = L.filter(l => l.status === 'waiting'); if (!W.length) return; const own = L.find(l => l.rcv), eff = own ? own.rcv : (S.stores[W[0].store] || {}).rcv || '';
    if (normRcv(eff) === k) out.pend.push({ req, store: W[0].store, date: W[0].date || '', n: W.length, src: own ? 'set on this request' : 'store default' }); });
  Object.values(S.manReqs || {}).forEach(m => { if (m.status !== 'done' && normRcv(m.rcv) === k) out.pend.push({ req: m.req, store: m.store, date: m.date || '', n: m.total || 0, src: 'manual request', man: 1 }); });
  out.pend.sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.req).localeCompare(String(b.req)));
  (S.entries || []).forEach(e => { if (normRcv(e.rcv) === k) out.issued.push(e); }); out.issued.sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  Object.keys(S.stores || {}).forEach(st => { if (normRcv(S.stores[st].rcv) === k) out.stores.push(st); }); return out; }
function ipGet(k) { if (/^it\|\d+$/.test(k)) { const it = ((ui.form || {}).items || [])[+k.slice(3)]; return it ? it.code || '' : ''; } if (k === 'sheet') return (ui.sheet || {}).addCode || ''; if (k === 'form') return (ui.form || {}).addCode || ''; const m = k.match(/^rbr\|(\d+)\|(\d+)$/); if (m) { const r = ((ui.form.groups[+m[1]] || {}).rows || [])[+m[2]]; return r ? r.code || '' : ''; } return ''; }
function ipSetV(k, c) { if (/^it\|\d+$/.test(k)) { const it = ((ui.form || {}).items || [])[+k.slice(3)]; if (it) { it.code = c; if (c) fillItemMeta(it); else { it.name = ''; it.uom = ''; } } return; } if (k === 'sheet') ui.sheet.addCode = c; else if (k === 'form') ui.form.addCode = c; else { const m = k.match(/^rbr\|(\d+)\|(\d+)$/); if (m) { const r = ((ui.form.groups[+m[1]] || {}).rows || [])[+m[2]]; if (r) r.code = c; } } }
const ipId = k => 'ipl-' + k.replace(/\W/g, '_');
function ipMatch(q, n) { const W = String(q || '').trim().toUpperCase().split(/\s+/).filter(Boolean); if (!W.length) return []; const A = stockFull(), out = [];
  for (const k in A) { const nm = String(A[k].name || '').toUpperCase(); if (W.every(w => k.includes(w) || nm.includes(w))) out.push([k, A[k], (k === W.join('') ? 0 : nm.startsWith(W[0]) ? 1 : k.startsWith(W[0]) ? 2 : 3)]); }
  return out.sort((a, b) => a[2] - b[2] || String(a[1].name).localeCompare(String(b[1].name))).slice(0, n || 8); }
function ipList(k, q) { if (!String(q || '').trim()) return ''; const R = ipMatch(q); if (!R.length) return '<div class="sugg"><div class="sg"><span>No article matches “' + esc(q) + '”.</span></div></div>';
  return '<div class="sugg">' + R.map(([c, v]) => '<button class="sg" data-a="ipSet" data-k="' + esc(k) + '" data-v="' + esc(c) + '"><b>' + esc(v.name) + '</b><span>' + esc(c) + ' · stock ' + num(v.qty) + ' ' + esc(v.uom || '') + '</span></button>').join('') + '</div>'; }
function ipick(k, compact) { const c = String(ipGet(k) || '').toUpperCase(), A = c ? stockFull()[c] : null;
  if (c && !A && (ui.ipq || {})[k] == null) return '<div class="ipc' + (compact ? ' sm' : '') + '"><span><b class="mono">' + esc(c) + '</b><div class="note">Not in the stock list</div></span><button class="lnk" data-a="ipClr" data-k="' + esc(k) + '">Change</button></div>';
  if (c && A) return '<div class="ipc' + (compact ? ' sm' : '') + '"><span><b>' + esc(A.name) + '</b><div class="note">' + esc(c) + ' · ' + esc(A.uom || '') + ' · stock ' + num(A.qty) + '</div></span><button class="lnk" data-a="ipClr" data-k="' + esc(k) + '">Change</button></div>';
  const q = (ui.ipq || {})[k] != null ? ui.ipq[k] : c;
  return '<div class="ipw"><input type="search" data-ipq="' + esc(k) + '" value="' + esc(q) + '" placeholder="Item name or code" autocomplete="off"><div id="' + ipId(k) + '">' + ipList(k, q) + '</div></div>'; }
function raiIssues(code) { const out = []; (S.entries || []).forEach(e => (e.items || []).forEach((it, k) => { if (it.code !== code || !(Number(it.qty) > 0)) return;
    const back = (S.returns || []).reduce((t, r) => t + (r.fromIssue && r.fromIssue.entryId === e.id ? r.items.filter(x => x.code === code).reduce((u, x) => u + (Number(x.qty) || 0), 0) : 0), 0);
    out.push({ e, it, qty: Number(it.qty), back: Math.round(back * 1000) / 1000 }); }));
  return out.sort((a, b) => String(b.e.at || b.e.date).localeCompare(String(a.e.at || a.e.date))); }
function raiResults(q) { const R = ipMatch(q, 6); if (!String(q || '').trim()) return '<div class="note">Type the article name or code.</div>';
  const withIss = R.map(([c, v]) => [c, v, raiIssues(c)]).filter(x => x[2].length); if (!withIss.length) return '<div class="card pad note">No issued entries found for “' + esc(q) + '”.</div>';
  return withIss.map(([c, v, L]) => '<div class="note"><b>' + esc(v.name) + '</b> · ' + esc(c) + ' · issued ' + L.length + ' time' + (L.length === 1 ? '' : 's') + '</div><div class="card" style="overflow:hidden">' + L.slice(0, 25).map(x => { const left = Math.round((x.qty - x.back) * 1000) / 1000, req = x.it.req || ((S.lines.find(l => String(l.id) === String(x.it.lineId)) || {}).req || '');
    return '<button class="stkrow" data-a="raiPick" data-v="' + x.e.id + '|' + esc(c) + '"' + (left > 0 ? '' : ' disabled') + '><span class="sn" style="flex:1"><b>' + (x.e.serial ? 'Serial ' + esc(x.e.serial) : 'Slip ' + esc(x.e.slip)) + ' · ' + num(x.qty) + ' ' + esc(v.uom || '') + '</b><span class="note">' + esc(fmtShort(x.e.date)) + (x.e.time ? ' · ' + esc(String(x.e.time).replace(':', '')) + ' Hrs' : '') + ' · ' + esc(x.e.store) + (req ? ' · Req ' + esc(req) : '') + ' · Slip ' + esc(x.e.slip) + ' · to ' + esc(rcvLabel(x.e.rcv)) + (x.e.rname ? ' ' + esc(x.e.rname) : '') + (x.back ? ' · <b>' + num(x.back) + ' already returned</b>' : '') + '</span></span>' + (left > 0 ? '<span class="sc gd">Select</span>' : '<span class="sc">Fully returned</span>') + '</button>'; }).join('') + '</div>').join(''); }
function shRai() { const sh = ui.sheet;
  if (!sh.pick) return '<div class="row"><h2>Return against an issue</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="note">Search the article that came back. You\'ll see every issue it went out in.</div>' +
    '<div class="sbox"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" data-raiq="1" value="' + esc(sh.q || '') + '" placeholder="Item name or code" autocomplete="off"></div><div id="raiRes" class="col" style="gap:8px">' + raiResults(sh.q) + '</div>';
  const e = (S.entries || []).find(x => String(x.id) === String(sh.pick.eid)), c = sh.pick.code; if (!e) return '';
  const x = raiIssues(c).find(y => y.e.id === e.id) || { qty: 0, back: 0 }, left = Math.round((x.qty - x.back) * 1000) / 1000, u = itemUom(c), ser = e.serial || e.slip, req = (x.it && (x.it.req || ((S.lines.find(l => String(l.id) === String(x.it.lineId)) || {}).req))) || '';
  const cler = 'Item Reversed against Serial No. ' + ser + ', as Clerical Mistake.', q = parseFloat(sh.qty), bad = !(q > 0) || q > left + 1e-9;
  return '<div class="row"><h2>Return against an issue</h2><button class="btn sm ghost" data-a="raiBack">Back</button></div>' +
    '<div class="card pad col" style="gap:4px"><b>' + esc(itemName(c)) + ' · ' + esc(c) + '</b><div class="note">Issued ' + num(x.qty) + ' ' + esc(u) + ' · ' + (e.serial ? 'Serial ' + esc(e.serial) : 'Slip ' + esc(e.slip)) + ' · ' + esc(fmtShort(e.date)) + ' · ' + esc(e.store) + '<br>Receiver ' + esc(rcvLabel(e.rcv)) + (e.rname ? ' ' + esc(e.rname) : '') + (req ? ' · Req ' + esc(req) : '') + (x.back ? '<br>Already returned ' + num(x.back) + ' ' + esc(u) : '') + '</div></div>' +
    '<label class="f">Quantity to return (' + esc(u) + ')<input type="number" inputmode="decimal" data-raiqty="1" value="' + esc(sh.qty || '') + '" placeholder="Qty"></label><div class="note" id="raiQN" style="margin-top:-6px' + (sh.qty && bad ? ';color:#B4233F' : '') + '">Up to ' + num(left) + ' ' + esc(u) + ' can come back against this issue.</div>' +
    '<b>Remark</b><button class="radio' + (sh.rem !== 'custom' ? ' on' : '') + '" data-a="raiRem" data-v="cler"><span class="rd"></span><span><b>Clerical mistake</b><div class="note">' + esc(cler) + '</div></span></button>' +
    '<button class="radio' + (sh.rem === 'custom' ? ' on' : '') + '" data-a="raiRem" data-v="custom"><span class="rd"></span><span style="flex:1"><b>Custom remark</b>' + (sh.rem === 'custom' ? '' : '<div class="note">Type your own reason</div>') + '</span></button>' +
    (sh.rem === 'custom' ? '<input type="text" data-raitxt="1" value="' + esc(sh.txt || '') + '" placeholder="Reason for the return">' : '') +
    '<div class="grid2"><label class="f">Return date<input type="date" data-raidate="1" value="' + esc(sh.date || today()) + '"></label><label class="f">Return No<input type="text" class="mono" data-raino="1" value="' + esc(sh.no || nextReturnNo(sh.date || today())) + '" autocapitalize="characters"></label></div>' +
    '<button class="btn ret full" data-a="raiSave" data-v="cuims">Save & return on CUIMS</button><button class="btn full" data-a="raiSave" data-v="save">Save return</button>'; }
function ahRows(code) { const out = []; (S.counts || []).forEach(c => { if (!countLocked(c) || c.status === 'void') return; (c.items || []).forEach(i => { if (i.code !== code) return;
    const d = diffOf(i, c), a = pendAdj(i, c), emp = c.mode === 'emp', who = emp ? (((EMP().sessions.find(k => String(k.id) === String(c.emp)) || { people: [] }).people[i.by || 0] || {}).name || 'Employee') : 'Own count';
    out.push({ c, i, at: c.doneAt || c.startedAt || c.date, emp, who, d, res: d === null ? 'Not counted' : d === 0 ? 'Match' : d > 0 ? 'Excess' : 'Short', a }); }); });
  return out.sort((x, y) => String(y.at).localeCompare(String(x.at))); }
function shArtHist() { const sh = ui.sheet, F = sh.f = sh.f || { per: '30', type: 'all', res: 'all' }, A = sh.code ? stockFull()[sh.code] : null;
  const chips = (k, L) => '<div class="fchips">' + L.map(([v, l]) => '<button class="fchip' + (F[k] === v ? ' on' : '') + '" data-a="ahF" data-k="' + k + '" data-v="' + v + '">' + l + '</button>').join('') + '</div>';
  let h = '<div class="row"><h2>Article count history</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += A ? '<div class="ipc"><span><b>' + esc(A.name) + '</b><div class="note">' + esc(sh.code) + ' · ' + esc(A.uom || '') + '</div></span><button class="lnk" data-a="ahClr">Change</button></div>' :
    '<div class="ipw"><input type="search" data-ahq="1" value="' + esc(sh.q || '') + '" placeholder="Item name or code" autocomplete="off"><div id="' + ipId('ah') + '">' + ipList('ah', sh.q) + '</div></div>';
  h += chips('per', [['7', '7 days'], ['30', '30 days'], ['month', 'This month'], ['all', 'All time'], ['custom', 'Custom']]);
  if (F.per === 'custom') h += '<div class="grid2"><label class="f">From<input type="date" data-ahd="from" value="' + esc(F.from || '') + '"></label><label class="f">To<input type="date" data-ahd="to" value="' + esc(F.to || today()) + '"></label></div>';
  h += chips('type', [['all', 'All'], ['own', 'Own count'], ['emp', 'Employee']]) + chips('res', [['all', 'Any result'], ['Match', 'Match'], ['Short', 'Short'], ['Excess', 'Excess']]);
  if (!A) return h + '<div class="note">Pick an article to see every time it was counted.</div>';
  const t = today(), from = F.per === '7' ? isoOf(new Date(Date.now() - 6 * 864e5)) : F.per === '30' ? isoOf(new Date(Date.now() - 29 * 864e5)) : F.per === 'month' ? t.slice(0, 8) + '01' : F.per === 'custom' ? (F.from || '') : '', to = F.per === 'custom' ? (F.to || t) : t;
  const R = ahRows(sh.code).filter(r => { const d = isoOf(new Date(r.at)); return (!from || d >= from) && (!to || d <= to) && (F.type === 'all' || (F.type === 'emp') === r.emp) && (F.res === 'all' || r.res === F.res); });
  const n = k => R.filter(r => r.res === k).length, u = esc(A.uom || '');
  h += '<div class="card pad"><b>' + esc(A.name) + ' · ' + esc(sh.code) + '</b><div class="scrow" style="margin-top:6px">' + (n('Match') ? '<span class="sc ok">' + n('Match') + ' Match</span>' : '') + (n('Short') ? '<span class="sc no">' + n('Short') + ' Short</span>' : '') + (n('Excess') ? '<span class="sc gd">' + n('Excess') + ' Excess</span>' : '') + '<span class="sc">' + R.length + ' count' + (R.length === 1 ? '' : 's') + '</span></div></div>';
  if (!R.length) return h + '<div class="card pad note">No counts of this article match these filters.</div>';
  h += '<div class="card" style="overflow:hidden">' + R.slice(0, 200).map(r => { const i = r.i, bn = (i.variants || []).map(v => v.bno).filter(Boolean), cls = r.res === 'Match' ? 'ok' : r.res === 'Short' ? 'no' : r.res === 'Excess' ? 'gd' : '';
    const det = ['System ' + num(i.system)].concat(r.a.s || r.a.p || r.a.g || r.a.r ? ['Expected ' + num(expOf(i, r.c))] : [], [i.physical === '' || i.physical == null ? 'Not counted' : 'Counted ' + num(i.physical)], r.a.s ? ['−' + num(r.a.s) + ' pending in system'] : [], r.a.p ? ['+' + num(r.a.p) + ' physically'] : [], r.a.g ? ['+' + num(r.a.g) + ' GRN'] : [], r.a.r ? ['+' + num(r.a.r) + ' return'] : [], bn.length ? ['B# ' + bn.join(', ')] : [], i.remark && !/pending/.test(i.remark) ? ['Remark: ' + i.remark] : (i.rem ? ['Remark: ' + i.rem] : []));
    return '<button class="hrow" data-a="ahOpen" data-v="' + r.c.id + '"><b>' + esc(fmtShort(isoOf(new Date(r.at)))) + ' · ' + esc(hrs(r.at)) + ' · ' + esc(r.who) + '</b><span class="sc ' + cls + '">' + r.res + (r.d ? ' ' + (r.d > 0 ? '+' : '') + num(r.d) : '') + '</span><span class="note">' + esc(det.join(' · ')) + '</span></button>'; }).join('') + '</div><div class="note" style="text-align:center">Tap a row to open that full count.</div>';
  return h; }
function shRcvFind() { const sh = ui.sheet, F = rcvFind(sh.q), nm = F.k ? rcvName(F.k) : '', sel = sh.sel = sh.sel || {};
  if (sh.step === 2) { const L = F.pend.filter(r => sel[r.req] !== false), to = normRcv(sh.to), tn = to ? rcvName(to) : '';
    let h = '<div class="row"><h2>Replace receiver</h2><button class="btn sm ghost" data-a="rcvBack">Back</button></div>';
    h += '<div class="card pad col" style="gap:6px"><div class="note">From</div><b>' + esc(rcvLabel(F.k)) + (nm ? ' · ' + esc(nm) : '') + '</b><div class="note">' + L.length + ' pending request' + (L.length === 1 ? '' : 's') + ': ' + L.slice(0, 8).map(r => esc(r.req)).join(', ') + (L.length > 8 ? ' +' + (L.length - 8) : '') + '</div></div>';
    h += '<label class="f">New receiver (GA or E code)<input type="text" class="mono" inputmode="numeric" maxlength="8" data-rcvto="1" value="' + esc(sh.to || '') + '" placeholder="e.g. 604120"></label>';
    h += '<div class="note" id="rcvToN" style="margin-top:-4px">' + (sh.to ? (to ? (to === F.k ? '<span style="color:#B4233F">Same as the current receiver.</span>' : esc(rcvLabel(to)) + (tn ? ' · <b>' + esc(tn) + '</b>' : ' · name not known yet')) : '<span style="color:#B4233F">GA = 6 digits, E code = up to 5 digits.</span>') : '') + '</div>';
    if (F.stores.length) h += '<div class="card pad col" style="gap:8px"><b>Store default</b><div class="note">' + F.stores.map(esc).join(', ') + (F.stores.length === 1 ? ' uses ' : ' use ') + esc(rcvLabel(F.k)) + ' as default receiver.</div>' +
      '<label class="chk"><input type="checkbox" data-a="rcvDef"' + (sh.def ? ' checked' : '') + '> Also make the new receiver the default for ' + (F.stores.length === 1 ? esc(F.stores[0]) : 'these stores') + ' (future requests)</label></div>';
    h += '<button class="btn main full" data-a="rcvGo"' + (L.length && to && to !== F.k ? '' : ' disabled') + '>Replace ' + esc(rcvLabel(F.k)) + ' → ' + esc(to ? rcvLabel(to) : '…') + '</button><div class="note" style="text-align:center">You can undo for 5 seconds after replacing.</div>';
    return h; }
  let h = '<div class="row"><h2>Find by receiver</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<label class="f">Receiver code (GA or E)<input type="text" class="mono" inputmode="numeric" maxlength="8" data-rcvq="1" value="' + esc(sh.q || '') + '" placeholder="e.g. 604117"></label>';
  h += '<div id="rcvRes">' + rcvResHtml(F, nm, sel, sh) + '</div>';
  return h; }
function rcvResHtml(F, nm, sel, sh) { if (!sh.q) return '<div class="note">Type a receiver code to see every request that goes to that person.</div>';
  if (!F.k) return '<div class="note" style="color:#B4233F">GA = 6 digits, E code = up to 5 digits.</div>';
  const nS = F.pend.filter(r => sel[r.req] !== false).length;
  let h = (sh.done ? '<div class="banner t-ok" style="display:block"><b>Done.</b> ' + esc(sh.done) + '</div>' : '') + '<div class="note" style="margin-top:-4px">' + esc(rcvLabel(F.k)) + (nm ? ' · <b>' + esc(nm) + '</b>' : '') + ' · found in ' + (F.pend.length + F.issued.length) + ' request' + (F.pend.length + F.issued.length === 1 ? '' : 's') + '</div>';
  h += '<div class="row"><b>Pending · can change (' + F.pend.length + ')</b>' + (F.pend.length ? '<button class="lnk" data-a="rcvAll">' + (nS === F.pend.length ? 'Clear all' : 'Select all') + '</button>' : '') + '</div>';
  h += F.pend.length ? '<div class="card" style="overflow:hidden">' + F.pend.map(r => '<button class="stkrow" data-a="rcvSel" data-v="' + esc(r.req) + '" style="align-items:center"><span class="zwck' + (sel[r.req] !== false ? ' on' : '') + '">' + (sel[r.req] !== false ? '' + ICK + '' : '') + '</span><span class="sn" style="flex:1"><b>' + esc(r.req) + ' · ' + esc(r.store) + '</b><span class="note">' + (r.date ? esc(fmtShort(r.date)) + ' · ' : '') + r.n + ' article' + (r.n === 1 ? '' : 's') + ' · ' + esc(r.src) + '</span></span></button>').join('') + '</div>' : '<div class="card pad note">No pending requests with this receiver.</div>';
  if (F.issued.length) h += '<div class="row"><b>Already issued · stays as is (' + F.issued.length + ')</b></div><div class="card pad note" style="opacity:.8">' + F.issued.slice(0, 12).map(e => esc(e.slip) + ' ' + esc(e.store)).join(' · ') + (F.issued.length > 12 ? ' · +' + (F.issued.length - 12) + ' more' : '') + '<br>Already entered on CUIMS with ' + esc(rcvLabel(F.k)) + ', so the app keeps them as they are.</div>';
  if (F.pend.length) h += '<button class="btn main full" data-a="rcvNext"' + (nS ? '' : ' disabled') + '>Replace in ' + nS + ' selected</button>';
  return h; }
function rcvName(code) { const k = normRcv(code); return (S.cuimsNames || {})[k] || rcvBook()[k] || ''; }
const RCV_SEL = 'input[data-rb$="|by"],input[data-in="rcv"],input[data-nr="rcv"],input[data-mr="rcv"],input[data-f="rcv"],input[data-store-rcv],input[data-bg$="|rcv"],input[data-br$="|rcv"],input[data-ef="rcv"],input[data-rf="by"]';
function rcvHint(inp) {
  if (!inp.dataset.rcvx) { inp.dataset.rcvx = '1'; inp.setAttribute('inputmode', 'text'); inp.setAttribute('maxlength', '8'); inp.setAttribute('autocapitalize', 'characters'); inp.setAttribute('placeholder', inp.getAttribute('placeholder') || 'e.g. 601051 or E1234'); }
  let h = inp.parentNode.querySelector('.rcvname'); if (!h) { h = document.createElement('span'); h.className = 'rcvname'; inp.insertAdjacentElement('afterend', h); }
  const raw = String(inp.value || '').trim(); if (!raw) { h.textContent = ''; h.className = 'rcvname'; return; }
  const n = normRcv(raw);
  if (!n) { h.className = 'rcvname new'; h.innerHTML = 'Type 6 digits for GA, or up to 5 digits for an E code'; return; }
  const nm = rcvName(n), ver = (S.cuimsNames || {})[n];
  h.className = 'rcvname ' + (nm ? 'ok' : 'new');
  h.innerHTML = '<span class="ckind ' + (/^E/.test(n) ? 'e' : 'ga') + '">' + rcvKind(n) + '</span> <b>' + esc(rcvLabel(n)) + '</b> · ' + (nm ? esc(nm) + (ver ? ' <span class="cver">' + ICK + ' CUIMS</span>' : '') : 'name not known yet') + ' <button type="button" class="ckbtn" data-a="nameLookup" data-v="' + esc(n) + '">' + (ver ? 'Recheck on CUIMS' : 'Check on CUIMS') + '</button>';
  const mr = document.querySelector('input[data-mr="rname"]'); if (nm && mr && !mr.value && ui.form) { mr.value = nm; ui.form.rname = nm; }
}
function enhanceRcv(root) { if (root) root.querySelectorAll(RCV_SEL).forEach(rcvHint); }
document.addEventListener('input', e => { if (e.target.matches && e.target.matches(RCV_SEL)) rcvHint(e.target); }, true);
function enhanceDates(root) {
  (root || document).querySelectorAll('input[type="date"]:not(.dthid)').forEach(inp => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'datebtn'; b.dataset.dp = '1';
    const paint = () => { b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg><span>' + (inp.value ? fmtLong(inp.value) : 'Choose date') + '</span>'; b.classList.toggle('empty', !inp.value); };
    inp.type = 'hidden'; inp.parentNode.insertBefore(b, inp); paint();
    b.onclick = e => { e.preventDefault(); e.stopPropagation(); openCal(inp, paint); };
  });
}
function openCal(inp, paint) {
  let el = document.getElementById('cal'); if (!el) { el = document.createElement('div'); el.id = 'cal'; document.body.appendChild(el); }
  const sel = inp.value || '', base = sel ? new Date(sel + 'T12:00') : new Date();
  let y = base.getFullYear(), m = base.getMonth(), yj = false;
  const draw = () => {
    const first = new Date(y, m, 1, 12), start = (first.getDay() + 6) % 7, dim = new Date(y, m + 1, 0).getDate();
    let cells = ''; for (let i = 0; i < start; i++) cells += '<span></span>';
    for (let d = 1; d <= dim; d++) { const iso = y + '-' + pad(m + 1) + '-' + pad(d); cells += '<button class="cd' + (iso === sel ? ' on' : '') + (iso === today() ? ' td' : '') + '" data-cd="' + iso + '">' + d + '</button>'; }
    el.innerHTML = '<div class="pkbg" data-cx="1"></div><div class="calbox" role="dialog" aria-label="Choose date"><div class="calhead"><button class="xbtn" data-cm="-1" aria-label="Previous month">' + ico('up', 18).replace('M6 15l6-6 6 6', 'M15 6l-6 6 6 6') + '</button><button class="calmy" data-cy="1">' + new Date(y, m, 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' }) + ' ' + ico('down', 16) + '</button><button class="xbtn" data-cm="1" aria-label="Next month">' + ico('right', 18) + '</button></div>' +
      (yj ? '<div class="calyr">' + [-1, 0, 1, 2, 3].map(d => '<button class="chip' + (y === base.getFullYear() + d ? ' on' : '') + '" data-cyy="' + (base.getFullYear() + d) + '">' + (base.getFullYear() + d) + '</button>').join('') + '</div><div class="calmo">' + MON.map((n, i) => '<button class="cd' + (i === m ? ' on' : '') + '" data-cmm="' + i + '">' + n + '</button>').join('') + '</div><div class="grid3"><button class="btn" data-cq="clear">Clear</button><button class="btn" data-cq="today">Today</button><button class="btn main" data-cx="1">Close</button></div></div>' : '') + (yj ? '' : '<div class="calgrid wk">' + ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(w => '<span>' + w + '</span>').join('') + '</div><div class="calgrid">' + cells + '</div>' +
      '<div class="grid3"><button class="btn" data-cq="clear">Clear</button><button class="btn" data-cq="today">Today</button><button class="btn main" data-cx="1">Close</button></div></div>');
  };
  const done = v => { inp.value = v; paint(); el.innerHTML = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true })); };
  el.onclick = e => { const t = e.target.closest('[data-cd],[data-cm],[data-cq],[data-cx],[data-cy],[data-cyy],[data-cmm]'); if (!t) return; e.stopPropagation();
    if (t.dataset.cy) { yj = !yj; draw(); return; } if (t.dataset.cyy) { y = +t.dataset.cyy; draw(); return; } if (t.dataset.cmm) { m = +t.dataset.cmm; yj = false; draw(); return; }
    if (t.dataset.cd) done(t.dataset.cd); else if (t.dataset.cm) { m += +t.dataset.cm; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } draw(); }
    else if (t.dataset.cq === 'today') done(today()); else if (t.dataset.cq === 'clear') done(''); else el.innerHTML = ''; };
  draw();
}
function renderPicker() {
  let el = document.getElementById('picker'); if (!el) { el = document.createElement('div'); el.id = 'picker'; document.body.appendChild(el); }
  const p = ui.picker; if (!p) { el.innerHTML = ''; return; }
  const cfg = PICKS[p.id]; if (!cfg) { el.innerHTML = ''; return; }
  const search = cfg.search || cfg.opts.length > 8;
  el.innerHTML = '<div class="pkbg" data-a="pickClose"></div><div class="pkpanel" role="dialog" aria-label="' + esc(cfg.title) + '"><div class="pkhead"><b>' + esc(cfg.title) + '</b><button class="xbtn" data-a="pickClose" aria-label="Close">' + ico('x', 18) + '</button></div>' +
    (search ? '<div style="padding:0 16px 8px"><input type="text" data-pkq="1" value="' + esc(p.q || '') + '" placeholder="Search" autocomplete="off"></div>' : '') +
    '<div class="pklist">' + pickList() + '</div></div>';
}
function pickList() {
  const p = ui.picker, cfg = PICKS[p.id]; const q = String(p.q || '').toUpperCase();
  const list = cfg.opts.filter(o => !q || String(o[1]).toUpperCase().includes(q) || String(o[0]).toUpperCase().includes(q));
  return (list.length ? list.map(o => '<button class="pkitem' + (o[0] === cfg.val ? ' on' : '') + '" data-a="pickSet" data-v="' + esc(o[0]) + '"><span>' + esc(o[1]) + (o[2] ? '<small>' + esc(o[2]) + '</small>' : '') + '</span>' + (o[0] === cfg.val ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : '') + '</button>').join('') : '<div class="note" style="padding:14px 18px">No match.</div>');
}
function sortSel(k, opts) { return '<select data-sort="' + k + '" style="width:auto;min-height:38px;font-size:14px;padding:0 8px">' + opts.map(([v, l]) => '<option value="' + v + '"' + (ui.sort[k] === v ? ' selected' : '') + '>Sort: ' + l + '</option>').join('') + '</select>'; }
function storeRank(st) { const o = S.storeOrder || []; const i = o.indexOf(st); return i < 0 ? 9999 : i; }
function byStore(a, b) { return storeRank(a) - storeRank(b) || a.localeCompare(b); }
function oldestOf(L) { return L.reduce((m, l) => l.date < m ? l.date : m, '9999'); }
function bulkList() {
  const PL = plan();
  return requests().map(r => Object.assign(r, reqState(r, PL))).filter(r => r.w.length).sort((a, b) => a.date.localeCompare(b.date) || a.req.localeCompare(b.req, undefined, { numeric: true }));
}
function shBulk() {
  const f = ui.form;
  let h = '<div class="row"><h2>Edit all requests</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="note">Set Slip No, date and receiver for every open request at once. Slip No is used for the next entry of that request.</div>';
  h += '<div class="card pad col"><b>Same date for all</b><div class="grid2"><input type="date" data-bulkdate="1" value="' + esc(f.allDate || today()) + '"><button class="btn" data-a="bulkDate">Apply to all</button></div></div>';
  h += '<div class="card pad col"><b>Auto-number Slip Nos</b><div class="grid2"><input type="text" data-bulkstart="1" value="' + esc(f.start) + '" class="mono" placeholder="First slip, e.g. JV/920" autocapitalize="characters"><button class="btn" data-a="bulkAuto">Fill in order</button></div><div class="note">Fills empty Slip boxes below, top to bottom, counting up.</div></div>';
  f.rows.forEach((r, i) => {
    h += '<div class="card pad col" style="gap:8px"><div class="row"><b>' + esc(r.store) + '</b><span class="note">Request ' + esc(r.req) + ' · ' + r.n + ' open</span></div>' +
      '<div class="grid2"><label class="f">Slip No<input type="text" data-br="' + i + '|slip" value="' + esc(r.slip) + '" class="mono" autocapitalize="characters"></label><label class="f">Request No<input type="text" data-br="' + i + '|newReq" value="' + esc(r.newReq) + '" class="mono"></label></div>' +
      '<div class="grid2"><label class="f">Request date<input type="date" data-br="' + i + '|date" value="' + esc(r.date) + '"></label><label class="f">Receiver (GA or E code)<input type="text" data-br="' + i + '|rcv" value="' + esc(r.rcv) + '" class="mono" inputmode="numeric" maxlength="6"></label></div></div>';
  });
  h += '<button class="btn main full" data-a="bulkSave">Save all</button>';
  return h;
}
function shMark() {
  const f = ui.form;
  let h = '<div class="row"><h2>Mark as issued</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  h += '<div class="note">Use this when the entry is already submitted on CUIMS but the app did not record it. Stock and pending update like a normal entry.</div>';
  h += '<div class="grid2"><label class="f">Slip No<input type="text" data-f="slip" value="' + esc(f.slip) + '" class="mono" autocapitalize="characters"></label><label class="f">Serial No<input type="text" data-f="serial" value="' + esc(f.serial) + '" class="mono" inputmode="numeric"></label></div>';
  h += '<div class="grid2"><label class="f">Receiver (GA or E code)<input type="text" data-f="rcv" value="' + esc(f.rcv) + '" class="mono" inputmode="numeric" maxlength="6"></label><label class="f">Date<input type="date" data-f="date" value="' + esc(f.date) + '"></label></div>';
  h += '<div class="sect">Articles in this entry</div><div class="card">' + f.lines.map(l => '<label class="line chk" style="flex-direction:row;gap:10px"><input type="checkbox" data-a="markPick" data-v="' + l.id + '"' + (f.pick[l.id] ? ' checked' : '') + '><span><b>' + esc(itemName(l.code)) + '</b><br><span class="note mono">' + esc(l.code) + ' · ' + num(l.qty) + ' ' + esc(itemUom(l.code)) + '</span></span></label>').join('') + '</div>';
  h += '<button class="btn main full" data-a="markSave">Save as issued</button>';
  return h;
}
function shEditReq() {
  const f = ui.form;
  let h = '<div class="row"><h2>Edit request ' + esc(f.req) + '</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="note">Only waiting articles can be changed. Issued ones stay as recorded.</div>';
  h += '<label class="f">Store<input type="text" data-f="store" list="areaList" value="' + esc(f.store) + '" autocapitalize="characters"></label>' + areaDatalist();
  h += '<div class="grid2"><label class="f">Request date<input type="date" data-f="date" value="' + esc(f.date) + '"></label><label class="f">Receiver for this request<input type="text" data-f="rcv" value="' + esc(f.rcv) + '" class="mono" inputmode="numeric" maxlength="6"></label></div>';
  h += '<label class="f">Slip No for the next entry<input type="text" data-f="slip" value="' + esc(f.slip || '') + '" class="mono" autocapitalize="characters" placeholder="optional"></label>';
  h += '<label class="f">Custom remark (optional)<input type="text" data-f="remark" value="' + esc(f.remark || '') + '" placeholder="Replaces Requisition Requested on …"></label>' + consBlock('f', f.store);
  h += '<div class="sect">Waiting articles</div>' + itemRowsHtml(f.items, true) + '<button class="btn ghost" data-a="addItem">+ Add article</button>';
  h += '<button class="btn main full" data-a="saveReq">Save request</button>';
  return h;
}

/* ---------------- lock ---------------- */
const GUARDED = new Set(['nameLookup', 'lkSave', 'vfIgnF', 'vfUnIgn', 'ignDelE', 'vfIgn', 'vfIgnP', 'ignDel', 'ignAddS', 'ignAddP', 'vfFix', 'retStartAll', 'dcRetFmt', 'dcRetFix', 'clClear', 'retCuims', 'saveReturnCuims', 'rbSave', 'stkEdit', 'stkRen', 'stkDel', 'stkAdd', 'mgDone', 'mgPend', 'mgDel', 'mgDelSlipPend', 'paperAddFrom', 'advIssue', 'paperAdd', 'mrSave', 'mrRemove', 'manReqToggle', 'msSave', 'artQty', 'artHold', 'artDel', 'artsBHold', 'artsBRel', 'artsBDel', 'testToggle', 'testClear', 'dcRenum', 'dcMerge', 'dcKeepFirst', 'dcDate', 'dcBad', 'renumReq', 'impRenum', 'impDrop', 'credSave', 'credDel', 'corrOpen', 'corrSave', 'bulkEdit', 'bulkSave', 'dropReq', 'dropStore', 'editReq', 'saveReq', 'markDone', 'markSave', 'newManual', 'saveEntry', 'delEntry', 'newReturn', 'saveReturn', 'delReturn',
  'rmStore', 'addStore', 'wipe', 'restore', 'bkRestore', 'bkDel', 'bkKeep', 'bkSave', 'bkNoteSave', 'photo', 'photoDel', 'mode', 'lockToggle', 'syncAuto', 'mgrToggle', 'moveStore', 'saveUrls', 'resetZoom', 'hold', 'cropSave']);
let pendingAuth = null;
function askUnlock(after) {
  pendingAuth = after || null;
  if (N && N.authenticate) N.authenticate(); else uiConfirm('Unlock editing?').then(ok => window.jvAuth(ok));
}
window.jvAuth = ok => { if (ok) { ui.locked = false; render(); renderSheet(); const f = pendingAuth; pendingAuth = null; if (f) f(); } else toast('Still locked.'); };
window.jvRelock = () => { if (!ui.locked) { ui.locked = true; render(); renderSheet(); } };

/* ---------------- actions ---------------- */
const later = fn => setTimeout(fn, 0);
document.addEventListener('scroll', ev => { const el = ev.target; if (!el || el.id !== 'dstrip2') return; clearTimeout(el._t); el._t = setTimeout(() => { try { const r0 = el.getBoundingClientRect(), x = r0.left + el.clientWidth / 2, B = [...el.querySelectorAll('.dday')]; const c = B.find(b => b.getBoundingClientRect().right >= x) || B[B.length - 1], m = document.getElementById('dsmon'); if (c && m) m.textContent = c.dataset.mon; } catch (e) {} }, 60); }, true);
const SRCH = {};
function srch(id, fn, ms) { clearTimeout((SRCH[id] || {}).t); SRCH[id] = { fn, t: setTimeout(() => { delete SRCH[id]; try { fn(); } catch (e) {} }, ms || 320) }; }
function srchFlush() { Object.keys(SRCH).forEach(id => { const x = SRCH[id]; clearTimeout(x.t); delete SRCH[id]; try { x.fn(); } catch (e) {} }); }
const SHINT = '<div class="note shint">Keep typing… searches when you pause or press Search.</div>';
const sOne = q => { q = String(q || '').trim(); return q.length === 1 && !/\d/.test(q); };
function focusKey(el) { if (!el) return null; for (const a of ['data-in', 'data-f', 'data-it', 'data-set', 'data-store-rcv', 'data-store-name', 'data-nr', 'data-bt', 'data-cnt', 'data-vdt', 'data-bv', 'data-var']) if (el.hasAttribute && el.hasAttribute(a)) return [a, el.getAttribute(a), el.selectionStart]; return null; }
function refocus(k) { if (!k) return; const el = document.querySelector('[' + k[0] + '="' + CSS.escape(k[1]) + '"]'); if (el) { el.focus(); try { if (k[2] != null) el.setSelectionRange(k[2], k[2]); else if (el.type === 'number') { const v = el.value; el.value = ''; el.value = v; } } catch (e) {} } }
function blankItem() { return { code: '', name: '', uom: '', qty: '', remark: '' }; }
function fillItemMeta(it) { it.code = String(it.code || '').trim().toUpperCase(); if (S.stock[it.code]) { it.name = S.stock[it.code].name; it.uom = S.stock[it.code].uom; } else { const f = findItemAnywhere(it.code); if (f) { it.name = f.name; it.uom = f.uom; } } }
function cleanItems(items) { return items.map(i => { fillItemMeta(i); return { code: i.code, name: i.name || '', uom: i.uom || '', qty: parseFloat(i.qty), remark: (i.remark || '').trim(), req: i.req || '', lineId: i.lineId }; }).filter(i => i.code && i.qty > 0); }

document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter') return;
  const el = ev.target;
  if (el && el.type === 'search') { srchFlush(); if (!(el.dataset && (el.dataset.bt === 'q' || el.dataset.nr === 'q'))) { try { el.blur(); } catch (e) {} } }
  if (el.dataset && el.dataset.bt === 'q') { ev.preventDefault(); const f = document.querySelector('#bthits .hit'); if (f) f.click(); }
  else if (el.dataset && el.dataset.bq) { ev.preventDefault(); const [gi, ii] = el.dataset.bq.split('|'); ui.form.groups[+gi].items[+ii].qty = el.value; renderSheet(); const i = document.querySelector('[data-bt="q"]'); if (i) { i.focus(); i.scrollIntoView({ block: 'center' }); } }
  else if (el.dataset && el.dataset.nr === 'q') { ev.preventDefault(); const f = document.querySelector('[data-a=nrPick]'); if (f) f.click(); }
});
document.addEventListener('click', ev => {
  const q = ev.target.closest && ev.target.closest('[data-req]');
  if (q && q.dataset.req && q.dataset.req !== '–') { ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation(); ui.lastReq = q.dataset.req; flashReq(ui.lastReq); return; }
}, true);
document.addEventListener('click', async ev => {
  const t = ev.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a, v = t.dataset.v;
  if (a === 'undoDo') { const u = ui.undo; if (!u) return; Object.entries(u.snap).forEach(([k, j]) => { S[k] = JSON.parse(j); }); ui.undo = null; clearInterval(undoTimer); showUndo(); ui.pendUndo = null; save(true); render(); renderSheet(); toast('Undone: ' + u.label + '.'); return; }
  if (UNDOABLE[a] && !(ui.locked && GUARDED.has(a))) undoArm(a); else if (!/^(pick|pickSet|pickClose|tab|back)$/.test(a)) ui.pendUndo = null;
  if (a === 'lockTap') { if (ui.locked) askUnlock(); else { ui.locked = true; render(); renderSheet(); } return; }
  if (ui.locked && GUARDED.has(a)) { ev.preventDefault(); if (t.type === 'checkbox') t.checked = !t.checked; const sel = '[data-a="' + a + '"]' + (v != null ? '[data-v="' + CSS.escape(v) + '"]' : ''); askUnlock(() => { const el = document.querySelector(sel); if (el) el.click(); }); return; }
  if (a === 'bgClose') { if (ev.target === t) { ui.sheet = null; renderSheet(); } return; }
  if (t.type === 'checkbox' && !['hold', 'twAllT', 'zwCatOn', 'zwHold', 'caKeep', 'empXlMv', 'empXlUse', 'rcvDef', 'pdfSignAll', 'queueToggle', 'regItems', 'mgrToggle', 'syncAuto', 'lockToggle', 'markPick', 'stOn', 'rpTog', 'rpCol', 'xTog', 'xSame', 'xCol', 'xPill', 'autoSubToggle', 'queuePend', 'credAuto', 'artsSel', 'artsAll', 'artsGrp', 'autoStockTog', 'mgSel', 'mgAll', 'lkOn', 'sdAddNew', 'artsCatOn', 'artsCatSel', 'funToggle'].includes(a)) return;
  const _busy = BUSY[a];
  if (_busy && !(ui.locked && GUARDED.has(a))) { loader(true, _busy); await new Promise(r => setTimeout(r, 40)); }
  try {
  if (window.XA && XA[a]) { await XA[a](v, t, ev); return; }
  switch (a) {
    case 'tab': if (v === 'reg' && ui.tab !== 'reg') ui.reg.type = 'issue'; ui.tab = v; ui.view = null; if (v === 'set') ui.setPage = null; render(); window.scrollTo(0, 0); break;
    case 'goSet': ui.tab = 'set'; ui.view = null; ui.setPage = null; render(); window.scrollTo(0, 0); break;
    case 'dPer': ui.dper = v; render(); break;
    case 'dFlt': ui.dflt = v; render(); break;
    case 'gateSoon': toast('Gate pass comes in a future update.'); break;
    case 'alerts': ui.view = 'alerts'; ui.alg = 'all'; render(); window.scrollTo(0, 0); break;
    case 'alg': ui.alg = v; render(); break;
    case 'alertsRead': { const sn = alertSeen(); alertList().forEach(x => sn[x.id] = 1); writeLocal(); render(); break; }
    case 'alDays': S.uiPrefs = S.uiPrefs || {}; S.uiPrefs.alertDays = Number(v); writeLocal(); render(); break;
    case 'alertGo': { const x = alertList().find(y => y.id === v); alertSeen()[v] = 1; writeLocal(); if (!x) { render(); break; } ui.view = null; if (x.a === 'tab') { ui.tab = x.v; render(); window.scrollTo(0, 0); } else { render(); const b = document.createElement('button'); b.dataset.a = x.a; if (x.v) b.dataset.v = x.v; b.style.display = 'none'; document.getElementById('app').appendChild(b); b.click(); } break; }
    case 'openSite': if (N) N.openSite(); else toast('Open this inside the app.'); break;
    case 'goUpdate': ui.tab = 'set'; ui.view = null; render(); setTimeout(() => { const u = document.getElementById('upd'); if (u) u.scrollIntoView(); }, 50); break;
    case 'upload': ui.upload = null; ui.sheet = { kind: 'upload' }; renderSheet(); break;
    case 'template': template(); break;
    case 'openReq': { if (ui.view !== 'req') { const ids = []; document.querySelectorAll('[data-a="openReq"][data-v]').forEach(x => { if (!ids.includes(x.dataset.v)) ids.push(x.dataset.v); }); ui.reqList = ids.length > 1 ? ids : null; } if (ui.sheet && (ui.sheet.kind === 'dash')) { ui.sheet = null; renderSheet(); }
      ui.lastReq = v; ui.view = 'req'; ui.req = v; render(); window.scrollTo(0, 0); break; }
    case 'reqGo': goReq(+v); break;
    case 'funToggle': S.funMode = t.checked; save(true); toast('Kitty mode ' + (S.funMode ? 'on' : 'off') + '.'); break;
    case 'sdMode': ui.upload.stockMode = v; renderSheet(); break;
    case 'sdLink': ui.upload.linkBy = v; ui.upload.diff = stockDiff(ui.upload.result.stock, v); renderSheet(); break;
    case 'sdAddNew': ui.upload.addNew = t.checked; renderSheet(); break;
    case 'sdTog': ui.sdOpen = ui.sdOpen || {}; ui.sdOpen[v] = !ui.sdOpen[v]; renderSheet(); break;
    case 'verReq': startVerify({ type: 'req', id: v }); break;
    case 'verRet': startVerify({ type: 'ret', id: v }); break;
    case 'verDay': startVerify({ type: 'day', id: v || today() }); break;
    case 'vfDayPick': { const d = await uiPrompt('Which day? (YYYY-MM-DD)', today(), 'Verify'); if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) startVerify({ type: 'day', id: d }); break; }
    case 'vrOpen': ui.vrep = v; ui.view = 'vreport'; render(); window.scrollTo(0, 0); break;
    case 'vrList': ui.drawer = false; ui.view = 'vreports'; render(); window.scrollTo(0, 0); break;
    case 'vrExport': openExport('verify'); break;
    case 'vrExportItems': openExport('verifyItems'); break;
    case 'vfFix': { const [rid, fid] = v.split('|'); const R = (S.verifyReports || []).find(r => r.id === rid); const f = R && R.findings.find(x => x.id === fid); if (!f || f.fixed) break;
      const en = S.entries.find(x => 'e' + x.id === f.key);
      const q = { serial: 'Save Serial ' + f.val + ' on slip ' + (en ? en.slip : '') + '?', qty: 'Change ' + itemName(f.code) + ' from ' + num(f.app) + ' to ' + num(f.cuims) + ' in the app?', missing: 'Remove ' + itemName(f.code) + ' from this slip in the app and make it pending again?', extra: 'Add ' + itemName(f.code) + ' ' + num(f.qty) + ' to this slip in the app as issued?', store: 'Change the store in the app to ' + f.cuims + '?', rcv: 'Change the receiver in the app to ' + rcvLabel(f.cuims) + '?', notInApp: 'Add Serial ' + f.serial + ' to the app as a manual ' + (f.isReturn ? 'return' : 'slip') + '?' }[f.kind];
      if (!q || !(await uiConfirm(q, 'Fix in app'))) break;
      undoArm('vfFix');
      if (f.kind === 'serial' && en) { en.serial = f.val; S.lines.forEach(l => (l.issued || []).forEach(z => { if (z.slip === en.slip && !z.serial) z.serial = f.val; })); }
      if (f.kind === 'qty' && en) { en.items.forEach(i => { if (vNorm(i.code) === f.code) i.qty = f.cuims; }); const l = S.lines.find(x => x.id === f.lineId); if (l) l.qty = f.cuims; }
      if (f.kind === 'missing' && en) { en.items = en.items.filter(i => vNorm(i.code) !== f.code); const l = S.lines.find(x => x.id === f.lineId); if (l) { l.issued = (l.issued || []).filter(z => z.slip !== en.slip); if (!l.issued.length) l.status = 'waiting'; } }
      if (f.kind === 'extra' && en) { const req = (en.items[0] || {}).req || ''; const l = S.lines.find(x => x.req === req && vNorm(x.code) === f.code && x.status === 'waiting');
        if (l) { l.status = 'issued'; l.issued.push({ slip: en.slip, serial: en.serial || '', at: en.at }); }
        en.items.push({ lineId: l ? l.id : 0, req, code: f.code, name: itemName(f.code), uom: itemUom(f.code), qty: f.qty, remark: '' }); }
      if (f.kind === 'store' && en) en.store = f.cuims;
      if (f.kind === 'rcv' && !validRcv(String(f.cuims || ''))) { toast('CUIMS code is not readable, nothing changed.'); break; }
      if (f.kind === 'rcv' && en) en.rcv = f.cuims;
      if (f.kind === 'rcv' && f.ret) { const rt = S.returns.find(x => 'r' + x.id === f.key); if (rt) { rt.by = f.cuims; rt.byName = rcvName(f.cuims); } }
      if (f.kind === 'notInApp') { const d = (String(f.date || '').match(/(\d+)\/(\d+)\/(\d{4})/) || []); const iso = d.length ? d[3] + '-' + String(d[1]).padStart(2, '0') + '-' + String(d[2]).padStart(2, '0') : today();
        if (f.isReturn) S.returns.push({ id: nid(), no: nextReturnNo(iso), against: '1111', store: String(f.store || '').toUpperCase(), by: f.rcv || '', byName: rcvName(f.rcv), date: iso, recvDate: iso, time: '', serial: f.serial, remarks: 'added from CUIMS check', enteredBy: { name: f.entryBy || '' }, items: (f.items || []).map(i => ({ code: i.code, name: itemName(i.code), uom: itemUom(i.code), qty: Number(i.qty), remark: i.remark || '' })) });
        else S.entries.push({ id: nid(), slip: f.slip || ('CUIMS-' + f.serial), serial: f.serial, store: String(f.store || '').toUpperCase(), rcv: f.rcv || '', rname: rcvName(f.rcv), at: new Date(iso + 'T12:00').toISOString(), date: iso, time: '', by: { name: f.entryBy || '' }, kind: 'manual', remarks: 'added from CUIMS check', items: (f.items || []).map(i => ({ lineId: 0, req: '', code: i.code, name: itemName(i.code), uom: itemUom(i.code), qty: Number(i.qty), remark: i.remark || '' })) }); }
      f.fixed = true; save(); render(); break; }
    case 'lkOpen': ui.drawer = false; ui.form = lkRange({ rFrom: v || ui.homeDate || today(), map: {} }); ui.sheet = { kind: 'link' }; renderSheet(); break;
    case 'lkAuto': startLink(true); break;
    case 'lkRspan': { const f = lkRange(ui.form); const keepGap = Math.round((new Date(f.cTo) - new Date(f.rTo)) / 864e5); f.rTo = addDays(f.rFrom, +v); f.cFrom = f.rFrom; f.cTo = addDays(f.rTo, Math.max(0, keepGap)); f.map = {}; renderSheet(); break; }
    case 'lkCspan': { const f = lkRange(ui.form); f.cFrom = f.rFrom; f.cTo = v === 'same' ? f.rTo : addDays(f.rTo, +v); renderSheet(); break; }
    case 'lkRead': startLink(false); break;
    case 'lkOn': ui.link.props.filter(p => p.req)[+v].on = t.checked; render(); break;
    case 'lkSave': { const L = ui.link, P = L.props.filter(p => p.req && p.on && p.txs.length); if (!P.length) break;
      if (!(await uiConfirm('Save ' + P.length + ' request' + (P.length > 1 ? 's' : '') + ' with ' + P.reduce((n, p) => n + p.txs.length, 0) + ' CUIMS serials? Matched articles become issued, the rest stays pending. Stock is reduced the same way as a normal entry.', 'Save'))) break;
      undoArm('lkSave');
      P.forEach(p => {
        const byT = {}; p.txs.forEach(t => byT[t.serial] = { t, items: [] });
        p.rows.forEach(r => { if (!r.got) return; const l = S.lines.find(x => x.id === r.lineId); if (!l) return;
          if (r.got < r.want - 1e-6) { S.lines.push(Object.assign({}, l, { id: nid(), qty: Math.round((r.want - r.got) * 1000) / 1000, status: 'waiting', issued: [], remark: l.remark || '' })); l.qty = r.got; }
          l.status = 'issued'; r.serials.forEach(sn => { const t = byT[sn].t; l.issued.push({ slip: t.slip, serial: t.serial, at: new Date(t.iso + 'T' + (t.time || '12:00')).toISOString() }); });
          const t0 = byT[r.serials[0]]; t0.items.push({ lineId: l.id, req: l.req, code: l.code, name: itemName(l.code), uom: itemUom(l.code), qty: r.got, remark: '' });
          if (S.stock[l.code]) S.stock[l.code].qty = Math.round((S.stock[l.code].qty - r.got) * 1000) / 1000; });
        p.extra.forEach(x => byT[x.serial] && byT[x.serial].items.push({ lineId: 0, req: p.req, code: x.code, name: x.name || itemName(x.code), uom: itemUom(x.code), qty: x.qty, remark: x.remark || '' }));
        Object.values(byT).forEach(({ t, items }) => { const by = String(t.by || ''); S.entries.push({ id: nid(), slip: t.slip || ('CUIMS-' + t.serial), serial: t.serial, store: p.store, rcv: t.rcv, rname: rcvName(t.rcv), at: new Date(t.iso + 'T' + (t.time || '12:00')).toISOString(), date: t.iso, time: t.time, by: { name: by.split('(')[0].trim(), emp: (by.match(/GA\d{6}/i) || [''])[0].toUpperCase() }, kind: 'cuims', remarks: 'linked from CUIMS', reqs: p.req, items }); });
      });
      save(); ui.view = null; ui.tab = 'reg'; ui.reg.type = 'issue'; render(); toast(P.length + ' requests saved with their CUIMS serials.'); break; }
    case 'nameLookup': { const codes = v === '*' ? [...new Set([].concat(Object.values(S.stores).map(x => x.rcv), S.returns.map(r => r.by), S.entries.map(e => e.rcv)).map(normRcv).filter(Boolean))] : [normRcv(v)].filter(Boolean);
      if (!codes.length || !N) break;
      if (!(await uiConfirm('Check ' + (codes.length === 1 ? rcvLabel(codes[0]) : codes.length + ' codes') + ' on CUIMS? The app only types the code in Received By and reads the names in the list. Nothing is selected or saved on CUIMS.', 'Check names'))) break;
      N.startJob(jobJson({ id: 'N' + Date.now(), kind: 'names', phase: 'names', slip: 'NAMES', store: 'Receiver names', title: 'Receiver names from CUIMS', codes, idx: 0, names: {}, log: [], tries: {}, queue: false, autoSubmit: false, items: [] })); break; }
    case 'vfIgnF': { const [rid, fid] = v.split('|'); const R = (S.verifyReports || []).find(r => r.id === rid); const f = R && R.findings.find(x => x.id === fid); if (!f) break;
      const note = await uiPrompt('Ignore this error in all future checks? Add a short reason (optional).', '', 'Ignore'); if (note == null) break;
      S.verifyIgnore = S.verifyIgnore || {}; S.verifyIgnore[fSig(f)] = { at: new Date().toISOString(), note: note.trim(), kind: f.kind, label: f.label || f.serial || '', code: f.code || '' }; save(); render(); break; }
    case 'vfUnIgn': { const [rid, fid] = v.split('|'); const R = (S.verifyReports || []).find(r => r.id === rid); const f = R && R.findings.find(x => x.id === fid); if (!f) break; delete (S.verifyIgnore || {})[fSig(f)]; save(); render(); break; }
    case 'vfShowIgn': ui.showIgn = !ui.showIgn; render(); break;
    case 'vdTog': ui.vdOpen = ui.vdOpen || {}; ui.vdOpen[v] = !ui.vdOpen[v]; render(); break;
    case 'ignDelE': delete (S.verifyIgnore || {})[v]; save(); render(); break;
    case 'ignTog': ui.ignOpen = !ui.ignOpen; render(); break;
    case 'vfIgn': case 'vfIgnP': { const [rid, fid] = v.split('|'); const R = (S.verifyReports || []).find(r => r.id === rid); const f = R && R.findings.find(x => x.id === fid); if (!f) break; const I = ignList();
      if (a === 'vfIgn') { if (!(await uiConfirm('Ignore CUIMS Serial ' + f.serial + ' forever? It will never be checked or added to your data.', 'Ignore'))) break; I.serials[f.serial] = { at: new Date().toISOString(), slip: f.slip || '', store: f.store || '', by: f.entryBy || '' }; }
      else { const pc = personCode(f.entryBy); if (!(await uiConfirm('Ignore every CUIMS entry made by ' + pc + ' (' + String(f.entryBy).split('(')[0].trim() + ')? Their entries will never be checked or added.', 'Ignore person'))) break; I.people[pc] = { at: new Date().toISOString(), name: String(f.entryBy).split('(')[0].trim() }; }
      f.ignored = true; save(); render(); break; }
    case 'ignDel': { const [t2, k] = v.split('|'); const I = ignList(); if (!(await uiConfirm('Remove this rule from the ignore list?', 'Remove'))) break; if (t2 === 's') delete I.serials[k]; else delete I.people[k]; save(); render(); break; }
    case 'ignAddS': { const k = await uiPrompt('CUIMS Serial No to ignore', '', 'Ignore'); if (!k || !/^\d{3,9}$/.test(k.trim())) break; ignList().serials[k.trim()] = { at: new Date().toISOString(), slip: '', store: '', by: 'added by hand' }; save(); render(); break; }
    case 'ignAddP': { const k = await uiPrompt('Employee code to ignore (e.g. GA600301)', 'GA', 'Ignore'); const pc = personCode(k); if (!pc) { toast('Enter GA + 6 digits.'); break; } ignList().people[pc] = { at: new Date().toISOString(), name: '' }; save(); render(); break; }
    case 'retSt': ui.reg.rst = v; render(); break;
    case 'retStartAll': { const Q = retQueue(); if (Q[0]) startReturnJob(Q[0]); break; }
    case 'retCuims': { const r = S.returns.find(x => String(x.id) === v); if (r) startReturnJob(r); break; }
    case 'retBatch': ui.drawer = false; ui.form = { mode: 'return', date: today(), groups: [], act: 0, q: '', paste: '' }; ui.sheet = { kind: 'batch' }; renderSheet(); break;
    case 'retBatchOld': ui.form = { recvDate: today(), groups: [{ store: '', by: '', rows: [{ code: '', qty: '' }] }], paste: '' }; ui.sheet = { kind: 'retBatch' }; renderSheet(); break;
    case 'rbAddG': ui.form.groups.push({ store: '', by: '', rows: [{ code: '', qty: '' }] }); renderSheet(); break;
    case 'rbDelG': ui.form.groups.splice(+v, 1); if (!ui.form.groups.length) ui.form.groups.push({ store: '', by: '', rows: [{ code: '', qty: '' }] }); renderSheet(); break;
    case 'rbAddR': ui.form.groups[+v].rows.push({ code: '', qty: '' }); renderSheet(); break;
    case 'rbDelR': { const [g, r] = v.split('|').map(Number); ui.form.groups[g].rows.splice(r, 1); if (!ui.form.groups[g].rows.length) ui.form.groups[g].rows.push({ code: '', qty: '' }); renderSheet(); break; }
    case 'rbPaste': { const f = ui.form; const G = {}; String(f.paste || '').split(/\r?\n/).forEach(line => { const c = line.split(/\t|,|;/).map(x => x.trim()); if (c.length < 4 || !c[0] || !validRcv(c[1].replace(/^GA/i, ''))) return; const k = c[0].toUpperCase() + '|' + c[1].replace(/^GA/i, ''); (G[k] = G[k] || { store: c[0].toUpperCase(), by: c[1].replace(/^GA/i, ''), rows: [] }).rows.push({ code: c[2].toUpperCase(), qty: c[3] }); });
      const add = Object.values(G); if (!add.length) { toast('Paste rows as: Store, Employee code, Item code, Qty'); break; }
      f.groups = f.groups.filter(g => g.store || g.by || g.rows.some(r => r.code)).concat(add); f.paste = ''; renderSheet(); break; }
    case 'rbSave': { const f = ui.form; const G = f.groups.map(g => ({ store: String(g.store || '').trim().toUpperCase(), by: String(g.by || '').trim(), rows: g.rows.filter(r => r.code && parseFloat(r.qty) > 0) })).filter(g => g.store || g.rows.length);
      const bad = G.find(g => !g.store || !validRcv(g.by) || !g.rows.length); if (bad) { toast('Each return needs a store, a 6-digit employee and at least one item.'); break; }
      if (!G.length) { toast('Add at least one return.'); break; }
      if (!(await uiConfirm('Save ' + G.length + ' return' + (G.length > 1 ? 's' : '') + ' (' + G.reduce((n, g) => n + g.rows.length, 0) + ' items), came on ' + cuimsDate(f.recvDate) + '?', 'Save returns'))) break;
      undoArm('retBatchSave');
      G.forEach((g, i) => S.returns.push({ id: nid(), no: nextReturnNo(f.recvDate || today()), against: '1111', store: g.store, by: g.by, byName: rcvName(g.by), date: today(), recvDate: f.recvDate || today(), time: timeNow(), serial: '', remarks: '', enteredBy: { name: S.me.name || '', emp: S.me.emp || '' },
        items: g.rows.map(r => ({ code: r.code.toUpperCase(), name: itemName(r.code.toUpperCase()), uom: itemUom(r.code.toUpperCase()), qty: parseFloat(r.qty), remark: '' })) }));
      ui.reg.type = 'return'; ui.reg.date = today(); save(); ui.sheet = null; renderSheet(); ui.tab = 'ret'; render(); break; }
    case 'mgOpen': ui.drawer = false; mgInit(); ui.view = 'manage'; render(); window.scrollTo(0, 0); break;
    case 'mgType': ui.mg.type = v; ui.mg.sel = {}; ui.mg.st = {}; render(); break;
    case 'mgF': ui.mg.showF = !ui.mg.showF; render(); break;
    case 'mgSt': if (ui.mg.st[v]) delete ui.mg.st[v]; else ui.mg.st[v] = 1; ui.mg.sel = {}; render(); break;
    case 'mgStore': if (ui.mg.stores[v]) delete ui.mg.stores[v]; else ui.mg.stores[v] = 1; ui.mg.sel = {}; render(); break;
    case 'mgClearF': Object.assign(ui.mg, { rf: '', rt: '', if: '', it: '', stores: {}, st: {}, sel: {} }); render(); break;
    case 'mgSel': if (t.checked) ui.mg.sel[v] = 1; else delete ui.mg.sel[v]; render(); break;
    case 'mgAll': { const L = mgList(); if (t.checked) L.forEach(x => ui.mg.sel[x.id] = 1); else ui.mg.sel = {}; render(); break; }
    case 'mgClear': ui.mg.sel = {}; render(); break;
    case 'mgExport': { const X = mgList().filter(x => ui.mg.sel[x.id]); const rows = X.map(x => x.kind === 'req' ? { 'Request No': x.req, Store: x.store, 'Request date': fmtLong(x.date), Status: x.man ? 'Manual · ' + (x.mst === 'done' ? 'completed' : 'pending') : x.st, Articles: x.n, Pending: x.w, Slips: x.slips.map(e => e.slip + (e.serial ? ' #' + e.serial : '')).join(', ') } : x.kind === 'slip' ? { Slip: x.e.slip, Serial: x.e.serial || '', Store: x.store, 'Issue date': fmtLong(x.date), Time: entryTime(x.e), 'Request No': x.req, Articles: entryCount(x.e), Type: x.st } : { 'Return No': x.r.no, Store: x.store, Date: fmtLong(x.date), Serial: x.r.serial || '', Items: x.r.items.length });
      saveWb([['Selected', rows]], 'Selected-' + ui.mg.type + '-' + today() + '.xlsx'); break; }
    case 'mgDone': case 'mgPend': { const X = mgList().filter(x => ui.mg.sel[x.id] && x.kind === 'req'); if (!X.length) break;
      if (!(await uiConfirm((a === 'mgDone' ? 'Mark ' : 'Clear pending of ') + X.length + ' request' + (X.length > 1 ? 's' : '') + (a === 'mgDone' ? ' as completed? Their pending articles are closed (not issued).' : '? Their pending articles are removed; issued slips stay.'), a === 'mgDone' ? 'Mark completed' : 'Clear pending', true))) break;
      X.forEach(x => { if (x.man) { if (a === 'mgDone') S.manReqs[x.req].status = 'done'; return; } S.lines.forEach(l => { if (l.req === x.req && l.status === 'waiting') { audit(a === 'mgDone' ? 'close' : 'remove', l); l.status = 'dropped'; } }); });
      ui.mg.sel = {}; save(); render(); break; }
    case 'mgDelSlipPend': { const X = mgList().filter(x => ui.mg.sel[x.id] && x.kind === 'slip'); if (!X.length) break;
      if (!(await uiConfirm('Delete ' + X.length + ' slip' + (X.length > 1 ? 's' : '') + ' and make their articles pending again? Use this only if they were NOT really submitted on CUIMS.', 'Delete & make pending', true))) break;
      X.forEach(x => { const ids = new Set(x.e.items.map(i => i.lineId)); S.lines.forEach(l => { if (ids.has(l.id) && l.status === 'issued') { l.issued = l.issued.filter(z => z.slip !== x.e.slip); if (!l.issued.length) { l.status = 'waiting'; if (S.stock[l.code]) S.stock[l.code].qty = Math.round((S.stock[l.code].qty + l.qty) * 1000) / 1000; } } }); });
      const del = new Set(X.map(x => x.id)); S.entries = S.entries.filter(e => !del.has(String(e.id))); ui.mg.sel = {}; save(); render(); break; }
    case 'mgDel': { const M = ui.mg, X = mgList().filter(x => M.sel[x.id]); if (!X.length) break;
      const what = M.type === 'req' ? 'request' : M.type === 'slip' ? 'slip' : 'return';
      const extra = M.type === 'req' ? ' Their articles, manual records and slips made only for them are deleted. Stock is not changed.' : M.type === 'slip' ? ' Pending and stock are not changed.' : '';
      if (!(await uiConfirm('Delete ' + X.length + ' ' + what + (X.length > 1 ? 's' : '') + '?' + extra, 'Delete ' + X.length, true))) break;
      if (M.type === 'req') { const R = new Set(X.map(x => x.req)); const lineIds = new Set(S.lines.filter(l => R.has(l.req)).map(l => l.id));
        S.lines = S.lines.filter(l => !R.has(l.req)); X.forEach(x => { if (S.manReqs) delete S.manReqs[x.req]; if (S.paper) delete S.paper[x.req]; });
        S.entries = S.entries.map(e => { const items = e.items.filter(i => !lineIds.has(i.lineId) && !R.has(i.req)); const reqs = e.reqs ? String(e.reqs).split(/\s*,\s*/).filter(q => !R.has(q)).join(', ') : e.reqs; return Object.assign({}, e, { items, reqs }); }).filter(e => e.items.length || (e.reqs && e.reqs.length)); }
      else if (M.type === 'slip') { const del = new Set(X.map(x => x.id)); S.entries = S.entries.filter(e => !del.has(String(e.id))); }
      else { const del = new Set(X.map(x => x.id)); S.returns = S.returns.filter(r => !del.has(String(r.id))); }
      M.sel = {}; save(); render(); break; }
    case 'paperAddFrom': { ui.paperBack = ui.sheet; ui.paperFor = v; const pi = document.getElementById('paperIn'); pi.value = ''; pi.click(); break; }
    case 'paperOpenReq': ui.sheet = null; renderSheet(); ui.lastReq = v; ui.view = 'req'; ui.req = v; render(); window.scrollTo(0, 0); break;
    case 'paperDay': ui.sheet = { kind: 'paperDay', day: v }; renderSheet(); break;
    case 'advIssue': { const r = requests().find(x => x.req === v); if (!r) break; const L = advLines(r);
      if (!L.length) { toast('Nothing of this request is in stock right now.'); break; }
      openStart(r.store, L.map(l => l.id), r.store + ' · ' + r.req + ' (advance)', true); break; }
    case 'back': ui.view = null; render(); break;
    case 'hold': if (t.checked) S.hold[v] = 1; else delete S.hold[v]; save(); render(); break;
    case 'fillReq': { ui.lastReq = v; const PL = plan(); const r = requests().find(x => x.req === v); const ids = r.lines.filter(l => l.status === 'waiting' && PL[l.id] === 'issue').map(l => l.id); openStart(r.store, ids, r.store + ', request ' + r.req); break; }
    case 'fillReqPend': { ui.lastReq = v; const PL = plan(); const r = requests().find(x => x.req === v); const ids = r.lines.filter(l => isPending(l) && PL[l.id] === 'issue').map(l => l.id); if (!ids.length) break; openStart(r.store, ids, r.store + ' · ' + r.req); break; }
    case 'fltClear': { const [k, key] = v.split('|'); const f = fltGet(k); f[key] = ''; if ((k === 'done' || k === 'reg') && !f.rd && !f.id) { f.id = today(); toast('At least one date is needed. Issue date set to today.'); } if (k === 'reg') ui.reg.date = f.id || ui.reg.date; render(); break; }
    case 'fillStore': { const PL = plan(); const ids = S.lines.filter(l => isPending(l) && l.store === v && PL[l.id] === 'issue').map(l => l.id); openStart(v, ids, v + ', pending clearance'); break; }
    case 'editReq': { const r = requests().find(x => x.req === v); const w = r.lines.filter(l => l.status === 'waiting');
      ui.form = { req: v, store: r.store, date: r.date, rcv: (r.lines.find(l => l.rcv) || {}).rcv || '', slip: (w.find(l => l.slip) || {}).slip || '', remark: (w.find(l => l.remark) || {}).remark || '', cons: ((w.find(l => l.cons && l.cons.length) || {}).cons || []).slice(), items: w.map(l => ({ lineId: l.id, code: l.code, qty: l.qty, name: itemName(l.code), uom: itemUom(l.code), remark: l.irem || '' })) };
      ui.sheet = { kind: 'editReq' }; renderSheet(); break; }
    case 'dropReq': if (await uiConfirm('Remove request ' + v + ' (' + ((requests().find(x => x.req === v) || {}).store || '') + ') from the list? Waiting articles are removed; issued ones stay in the records.')) { S.lines.forEach(l => { if (l.req === v && l.status === 'waiting') l.status = 'dropped'; }); save(); ui.view = null; render(); } break;
    case 'saveReq': { if (!(await consOk([ui.form]))) break; const f = ui.form; if (f.rcv && !validRcv(f.rcv)) { toast('Receiver must be a GA or E code, or blank.'); break; }
      const items = cleanItems(f.items); const keep = new Set(items.filter(i => i.lineId).map(i => i.lineId));
      const sl = (f.slip || '').trim().toUpperCase(); if (sl && !SLIP_RE.test(sl)) { toast('Slip No must be 2–10 characters with a digit.'); break; }
      S.lines.forEach(l => { if (l.req !== f.req) return; l.store = f.store.trim().toUpperCase(); l.date = f.date || l.date; l.rcv = f.rcv || ''; if (l.status === 'waiting') { l.slip = sl; l.remark = (f.remark || '').trim(); l.cons = (f.cons || []).slice(); } if (l.status === 'waiting' && !keep.has(l.id)) l.status = 'dropped'; });
      items.forEach(i => { if (i.lineId) { const l = S.lines.find(x => x.id === i.lineId); l.code = i.code; l.qty = i.qty; l.irem = String(i.remark || '').trim(); } else S.lines.push({ id: nid(), req: f.req, store: f.store.trim().toUpperCase(), date: f.date, code: i.code, qty: i.qty, rcv: f.rcv || '', slip: sl, remark: (f.remark || '').trim(), cons: (f.cons || []).slice(), irem: String(i.remark || '').trim(), src: 'new', earlier: '', status: 'waiting', issued: [] }); });
      save(); ui.sheet = null; renderSheet(); render(); toast('Request saved.'); break; }
    case 'bulkEdit': ui.form = { start: nextSlip(), allDate: today(), rows: bulkList().map(r => ({ req: r.req, newReq: r.req, store: r.store, n: r.w.length, slip: (r.w.find(l => l.slip) || {}).slip || '', date: r.date, rcv: (r.lines.find(l => l.rcv) || {}).rcv || (S.stores[r.store] || {}).rcv || '' })) }; ui.sheet = { kind: 'bulk' }; renderSheet(); break;
    case 'bulkAuto': { const f = ui.form; const m = String(f.start || '').trim().toUpperCase().match(/^(.*?)(\d+)$/); if (!m) { toast('Type the first Slip No, ending in a number, e.g. JV/920'); break; }
      const used = allSlips(); f.rows.forEach(r => used.has((r.slip || '').toUpperCase()) || r.slip ? used.add(r.slip.toUpperCase()) : 0);
      let n = parseInt(m[2], 10);
      f.rows.forEach(r => { if (r.slip) return; let sl; do { sl = m[1] + String(n).padStart(m[2].length, '0'); n++; } while (used.has(sl.toUpperCase())); used.add(sl.toUpperCase()); r.slip = sl; });
      renderSheet(); break; }
    case 'bulkDate': ui.form.rows.forEach(r => r.date = ui.form.allDate || today()); renderSheet(); break;
    case 'bulkSave': { const f = ui.form; const bad = f.rows.find(r => (r.slip && !SLIP_RE.test(r.slip)) || (r.rcv && !validRcv(r.rcv)) || !String(r.newReq || '').trim());
      const reqClash = f.rows.find(r => r.newReq.trim() !== r.req && reqTaken(r.newReq.trim()));
      if (reqClash) { toast('Request No ' + reqClash.newReq + ' already exists. Use another.'); break; }
      if (bad) { toast('Check ' + bad.store + ': Slip 2–10 chars with a digit, receiver 6 digits.'); break; }
      const seen = {}; const used = allSlips(); const clash = f.rows.find(r => r.slip && (seen[r.slip] || used.has(r.slip)) ? true : (seen[r.slip] = 1, false));
      if (clash) { toast('Slip ' + clash.slip + ' is used twice or already used. Change it.'); break; }
      f.rows.forEach(r => { if (r.newReq.trim() !== r.req) reqFree(r.newReq.trim()); });
      f.rows.forEach(r => S.lines.forEach(l => { if (l.req !== r.req) return; if (r.date) l.date = r.date; l.rcv = r.rcv || ''; if (l.status === 'waiting') l.slip = r.slip || ''; l.req = r.newReq.trim(); }));
      S.entries.forEach(e => e.items.forEach(i => { const r = f.rows.find(x => x.req === i.req); if (r) i.req = r.newReq.trim(); }));
      save(); ui.sheet = null; renderSheet(); render(); toast('All requests updated.'); break; }
    case 'markDone': { const PL = plan(); const r = requests().find(x => x.req === v); const w = r.lines.filter(l => l.status === 'waiting'); const pick = {}; w.forEach(l => { if (PL[l.id] === 'issue') pick[l.id] = 1; });
      ui.form = { req: v, store: r.store, slip: plannedSlip(w.map(l => l.id)) || '', serial: '', rcv: (r.lines.find(l => l.rcv) || {}).rcv || (S.stores[r.store] || {}).rcv || '', date: today(), lines: w, pick };
      ui.sheet = { kind: 'mark' }; renderSheet(); break; }
    case 'markPick': if (t.checked) ui.form.pick[v] = 1; else delete ui.form.pick[v]; break;
    case 'markSave': { const f = ui.form; const slip = (f.slip || '').trim().toUpperCase(); const sp = slipProblem(slip);
      if (sp) { toast(sp); break; } if (!validRcv(f.rcv)) { toast('Receiver must be 6 digits (GA) or up to 5 digits (E code).'); break; }
      const ls = f.lines.filter(l => f.pick[l.id]); if (!ls.length) { toast('Tick at least one article.'); break; }
      const at = new Date(f.date + 'T' + timeNow()).toISOString();
      S.entries.push({ id: nid(), slip, serial: (f.serial || '').trim(), store: f.store, rcv: f.rcv, rname: rname(f.rcv), at, date: f.date, time: timeNow(), by: meTag(), kind: 'manual', remarks: 'marked by hand',
        items: ls.map(l => ({ lineId: l.id, req: l.req, code: l.code, name: itemName(l.code), uom: itemUom(l.code), qty: l.qty, remark: remarkFor(l.date) })) });
      ls.forEach(l => { const x = S.lines.find(y => y.id === l.id); x.status = 'issued'; x.issued.push({ slip, serial: (f.serial || '').trim(), at }); if (S.stock[l.code]) S.stock[l.code].qty = Math.round((S.stock[l.code].qty - l.qty) * 1000) / 1000; });
      save(); ui.sheet = null; renderSheet(); render(); toast('Recorded ' + slip + ' as issued.'); break; }
    case 'expPendPdf': openExport('pending'); break;
    case 'setPage': ui.setPage = v; render(); window.scrollTo(0, 0); break;
    case 'setBack': ui.setPage = null; render(); window.scrollTo(0, 0); break;
    case 'goProfile': ui.tab = 'set'; ui.view = null; ui.setPage = 'profile'; render(); window.scrollTo(0, 0); break;
    case 'togStore': ui.openStore[v] = !ui.openStore[v]; render(); break;
    case 'dropStore': { const n = S.lines.filter(l => isPending(l) && l.store === v).length;
      if (await uiConfirm('Remove all ' + n + ' pending articles of ' + v + '? Issued records stay. (You can restore from a cloud backup if needed.)')) { S.lines.forEach(l => { if (isPending(l) && l.store === v) l.status = 'dropped'; }); save(); render(); toast(v + ' removed from Pending.'); } break; }
    case 'photo': document.getElementById('photoIn').click(); break;
    case 'openMgr': openLiveStock(); break;
    case 'openMgrManual': if (N && N.openMgr) N.openMgr(); break;
    case 'autoStockTog': S.autoStock = autoStockCfg(); S.autoStock.on = !S.autoStock.on; save(true); render(); toast('Auto update ' + (S.autoStock.on ? 'on' : 'off') + '.'); break;
    case 'saveUrls': { const e = ui.urlEmp != null ? ui.urlEmp : INFO.urlEmp, m = ui.urlMgr != null ? ui.urlMgr : INFO.urlMgr;
      if (N && N.setUrls) { N.setUrls(e || '', m || ''); INFO.urlEmp = e; INFO.urlMgr = m; toast('Pages saved.'); } else toast('Update the app to use this.'); break; }
    case 'resetZoom': if (N && N.resetZoom) { N.resetZoom(); toast('Zoom reset. Reopen CUIMS.'); } break;
    case 'moveStore': { const allSt = [...new Set([...(S.storeOrder || []), ...Object.keys(S.stores), ...S.lines.map(l => l.store)])].sort(byStore); const i = allSt.indexOf(v), j = i + (+t.dataset.d);
      if (j < 0 || j >= allSt.length) break; [allSt[i], allSt[j]] = [allSt[j], allSt[i]]; S.storeOrder = allSt; save(); render(); break; }
    case 'cropSave': { const c = ui.sheet; const out = document.createElement('canvas'); out.width = out.height = 320; const g = out.getContext('2d');
      const img = c.img; const V = 280; const base = Math.max(V / img.width, V / img.height) * c.zoom;
      const dw = img.width * base, dh = img.height * base; const dx = (V - dw) / 2 + c.x, dy = (V - dh) / 2 + c.y; const k = 320 / V;
      const png = /^data:image\/(png|webp)/.test(c.src); if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320); } g.drawImage(img, dx * k, dy * k, dw * k, dh * k);
      S.me.photo = png ? out.toDataURL('image/png') : out.toDataURL('image/jpeg', 0.88); S.me.photoCut = png; save(); ui.sheet = null; renderSheet(); render(); toast('Photo updated.'); break; }
    case 'photoDel': delete S.me.photo; save(); render(); break;
    case 'expPendXlsx': openExport('pending'); break;
    case 'closeSheet': ui.sheet = null; renderSheet(); break;
    case 'pick': ui.picker = { id: v, q: '' }; renderPicker(); { const i = document.querySelector('[data-pkq]'); if (i && PICKS[v] && PICKS[v].search) i.focus(); } break;
    case 'pickClose': ui.picker = null; renderPicker(); break;
    case 'pickSet': { const cfg = PICKS[ui.picker.id]; ui.picker = null; renderPicker(); if (cfg) cfg.set(v); break; }
    case 'newReq': ui.drawer = false; renderDrawer(); ui.form = { store: '', req: nextReqNo(), date: today(), rcv: '', slip: '', q: '', items: [] }; ui.sheet = { kind: 'newReq' }; renderSheet(); break;
    case 'nrPick': { stockEnsure([v]); const st = S.stock[v] || stockFull()[v]; if (!st) { toast('This article is not in the stock list.'); break; } ui.form.items.push({ code: v, name: st.name, uom: st.uom, qty: '' }); ui.form.q = ''; renderSheet(); const el = document.querySelector('[data-nrq="' + (ui.form.items.length - 1) + '"]'); if (el) el.focus(); break; }
    case 'nrDel': ui.form.items.splice(+v, 1); renderSheet(); break;
    case 'nrSave': { if (!(await consOk([ui.form]))) break; const f = ui.form; const st = f.store.trim().toUpperCase(); reqFree(f.req);
      f.items.forEach(it => S.lines.push({ id: nid(), req: f.req.trim(), store: st, date: f.date || today(), code: it.code, qty: parseFloat(it.qty), rcv: f.rcv || '', slip: (f.slip || '').trim().toUpperCase(), remark: (f.remark || '').trim(), cons: (f.cons || []).slice(), irem: String(it.remark || '').trim(), src: 'new', earlier: '', status: 'waiting', issued: [] }));
      if (!S.stores[st]) S.stores[st] = { rcv: f.rcv || '', rname: '' };
      save(); ui.sheet = null; renderSheet(); render(); toast('Request ' + f.req + ' saved for ' + st + '.'); break; }
    case 'doneOpenDay': { const f = fltGet('done'); f.id = v; f.rd = ''; ui.view = 'done'; render(); window.scrollTo(0, 0); break; }
    case 'doneOpen': ui.drawer = false; ui.view = 'done'; render(); window.scrollTo(0, 0); break;
    case 'doneExport': openExport('done'); break;
    case 'doneMode': ui.doneMode = v; render(); break;
    case 'batchReq': ui.drawer = false; renderDrawer(); ui.form = { date: today(), slipStart: '', groups: [], act: 0, q: '', paste: '' }; ui.sheet = { kind: 'batch' }; renderSheet(); break;
    case 'btAct': ui.form.act = +v; ui.form.q = ''; renderSheet(); break;
    case 'btDel': ui.form.groups.splice(+v, 1); ui.form.act = Math.max(0, ui.form.groups.length - 1); renderSheet(); break;
    case 'btItemDel': { const [a1, b1] = v.split('|').map(Number); ui.form.groups[a1].items.splice(b1, 1); renderSheet(); break; }
    case 'btPick': { const g = ui.form.groups[ui.form.act]; stockEnsure([v]); const st = S.stock[v] || stockFull()[v]; if (!st) { toast('This article is not in the stock list.'); break; } g.items.push({ code: v, name: st.name, uom: st.uom, qty: '' }); ui.form.q = ''; renderSheet(); const el = document.querySelector('[data-bq="' + ui.form.act + '|' + (g.items.length - 1) + '"]'); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } break; }
    case 'btPaste': { const f = ui.form; let n = 0, skip = 0;
      String(f.paste || '').split(/\r?\n/).forEach(line => { const c = line.split(/	|,/).map(x => x.trim()); if (c.length < 3 || !c[0] || !c[1]) return; const q = parseFloat(c[2]); if (!(q > 0)) { skip++; return; }
        const store = c[0].toUpperCase(), code = c[1].toUpperCase(); let g = f.groups.find(x => x.store === store && (!c[3] || x.req === c[3]));
        if (!g) { batchAddGroup(store); g = f.groups[f.groups.length - 1]; if (c[3]) { g.req = c[3].toUpperCase(); g._auto = false; } }
        g.items.push({ code, name: itemName(code), uom: itemUom(code), qty: String(q) }); n++; });
      f.paste = ''; renderSheet(); toast(n + ' rows added' + (skip ? ', ' + skip + ' skipped (no qty)' : '') + '.'); break; }
    case 'btSave': if (ui.form.mode === 'return') { const f = ui.form; const tm = timeNow(); const made = [];
        if (!(await uiConfirm('Save ' + f.groups.length + ' return' + (f.groups.length > 1 ? 's' : '') + ', came on ' + cuimsDate(f.date) + '?', 'Save'))) break;
        undoArm('retBatchSave');
        f.groups.forEach(g => { const rec = { id: nid(), no: String(g.req).trim().toUpperCase(), against: '1111', store: g.store.toUpperCase(), by: g.rcv, byName: rcvName(g.rcv), date: today(), recvDate: f.date || today(), time: tm, serial: '', remarks: '', enteredBy: { name: S.me.name || '', emp: S.me.emp || '' },
          items: g.items.map(it => ({ code: it.code, name: it.name || itemName(it.code), uom: it.uom || itemUom(it.code), qty: parseFloat(it.qty), remark: '' })) }; S.returns.push(rec); made.push(rec); });
        ui.tab = 'ret'; ui.reg.type = 'return'; save(); ui.sheet = null; renderSheet(); render(); if (v === 'cuims' && made[0]) startReturnJob(made[0]); break; }
      { if (!(await consOk(ui.form.groups))) break; const f = ui.form; let n = 0; f.groups.forEach(g => reqFree(g.req));
      f.groups.forEach(g => { const st = g.store.toUpperCase(); g.items.forEach(it => { S.lines.push({ id: nid(), req: g.req.trim(), store: st, date: f.date || today(), code: it.code, qty: parseFloat(it.qty), rcv: g.rcv || '', slip: (g.slip || '').toUpperCase(), cons: (g.cons || []).slice(), irem: String(it.remark || '').trim(), remark: (g.remark || '').trim(), src: 'new', earlier: '', status: 'waiting', issued: [] }); n++; });
        if (!S.stores[st]) S.stores[st] = { rcv: g.rcv || '', rname: '' }; });
      save(); ui.sheet = null; renderSheet(); render(); toast(n + ' articles saved in ' + f.groups.length + ' requests.'); break; }
    case 'doneTog': ui.doneOpen[v] = !ui.doneOpen[v]; render(); break;
    case 'noop': break;
    case 'consOpen': ui.drawer = false; ui.view = 'cons'; render(); window.scrollTo(0, 0); break;
    case 'consP': ui.cons.p = v; render(); break;
    case 'consM': ui.cons.mode = v; render(); break;
    case 'consO': ui.cons.open[v] = !ui.cons.open[v]; render(); break;
    case 'consExport': openExport('cons'); break;
    case 'stockOpen': ui.drawer = false; ui.view = 'stock'; render(); window.scrollTo(0, 0); break;
    case 'stkF': ui.stk.f = v; ui.stk.open = null; render(); break;
    case 'stkEdited': ui.stk.f = ui.stk.f === 'edited' ? 'all' : 'edited'; ui.stk.open = null; render(); break;
    case 'stkEdit': { const it = S.stock[v]; if (!it) break; const nv = await uiPrompt('New quantity for ' + it.name + ' (' + v + '). Now ' + num(it.qty) + ' ' + it.uom + '.', String(it.qty), 'Save');
      if (nv == null) break; const q = parseFloat(nv); if (isNaN(q) || q < 0) { toast('Enter 0 or more.'); break; }
      if (!(await uiConfirm('Change ' + it.name + ' stock from ' + num(it.qty) + ' to ' + num(q) + ' ' + it.uom + '?', 'Change'))) break;
      undoArm('stkEdit'); S.stockEdits = S.stockEdits || {}; const prev = S.stockEdits[v]; S.stockEdits[v] = { from: prev ? prev.from : it.qty, to: q, at: new Date().toISOString(), by: S.me.name || '' };
      S.stockLog = (S.stockLog || []).concat([{ at: new Date().toISOString(), src: 'edit', code: v, from: it.qty, to: q, by: S.me.name || '' }]).slice(-300);
      it.qty = q; save(); render(); break; }
    case 'stkRen': { const it = S.stock[v]; if (!it) break; const nm = await uiPrompt('Item name for ' + v, it.name, 'Next'); if (nm == null) break; const um = await uiPrompt('Unit (UOM) for ' + v, it.uom, 'Save'); if (um == null) break;
      undoArm('stkEdit'); it.name = nm.trim() || it.name; it.uom = um.trim().toUpperCase() || it.uom; save(); render(); break; }
    case 'stkDel': { const it = S.stock[v]; if (!it) break; if (!(await uiConfirm('Delete ' + it.name + ' (' + v + ') from the stock list? Requests that need it will show "Not in stock".', 'Delete', true))) break;
      undoArm('stkEdit'); delete S.stock[v]; if (allOn()) { delete ALL[v]; allSave(); } if (S.stockEdits) delete S.stockEdits[v]; ui.stk.open = null; save(); render(); break; }
    case 'stkAdd': { const c = await uiPrompt('Item code (e.g. GR-198)', '', 'Next'); if (!c) break; const code = c.trim().toUpperCase(); if (S.stock[code]) { toast(code + ' already exists. Use Edit qty.'); ui.stk.q = code; render(); break; }
      const nm = await uiPrompt('Item name', '', 'Next'); if (nm == null) break; const um = await uiPrompt('Unit (KG, NOS, LTR…)', 'KG', 'Next'); if (um == null) break; const qq = await uiPrompt('Quantity in stock', '0', 'Add'); if (qq == null) break;
      const q = parseFloat(qq); if (isNaN(q) || q < 0) { toast('Enter 0 or more.'); break; }
      undoArm('stkEdit'); S.stock[code] = { name: nm.trim() || code, uom: um.trim().toUpperCase() || 'NOS', qty: q }; if (allOn()) { ALL[code] = S.stock[code]; allSave(); } S.stockEdits = S.stockEdits || {}; S.stockEdits[code] = { from: 0, to: q, at: new Date().toISOString(), by: S.me.name || '', added: true };
      save(); ui.stk.q = code; ui.stk.open = code; render(); break; }
    case 'stkOpen': ui.stk.open = ui.stk.open === v ? null : v; { const b = document.getElementById('stkres'); if (b) b.innerHTML = stockResults(); } break;
    case 'regSt': ui.reg.st = v; render(); break;
    case 'rqTog': ui.rqOpen = ui.rqOpen || {}; ui.rqOpen[v] = !ui.rqOpen[v]; render(); break;
    case 'regTog': ui.regOpen = ui.regOpen || {}; ui.regOpen[v] = !ui.regOpen[v]; render(); break;
    case 'reqStatus': ui.form = { req: v }; ui.sheet = { kind: 'reqStatus' }; renderSheet(); break;
    case 'mslips': { const r = requests().find(x => x.req === v); if (!r) break; const W = r.lines.filter(l => l.status === 'waiting'); const pick = {}; W.forEach(l => pick[l.id] = 1);
      ui.form = { req: v, store: r.store, slip: plannedSlip(W.map(l => l.id)) || nextSlip(), serial: '', rcv: (r.lines.find(l => l.rcv) || {}).rcv || (S.stores[r.store] || {}).rcv || '', date: today(), time: timeNow(), pick, byName: S.me.name || '', byEmp: S.me.emp || '' };
      ui.sheet = { kind: 'mslips' }; renderSheet(); break; }
    case 'msAll': { const r = requests().find(x => x.req === ui.form.req); const W = r.lines.filter(l => l.status === 'waiting'); const all = W.every(l => ui.form.pick[l.id]); ui.form.pick = {}; if (!all) W.forEach(l => ui.form.pick[l.id] = 1); renderSheet(); break; }
    case 'msSave': { const f = ui.form; const slip = String(f.slip || '').trim().toUpperCase(); const sp = slipProblem(slip); if (sp) { toast(sp); break; }
      if (!validRcv(f.rcv)) { toast('Receiver must be 6 digits (GA) or up to 5 digits (E code).'); break; }
      const ls = S.lines.filter(l => l.req === f.req && l.status === 'waiting' && f.pick[l.id]); if (!ls.length) { toast('Tick at least one article.'); break; }
      if (!(await uiConfirm('Save ' + slip + (f.serial ? ' (Serial ' + f.serial + ')' : '') + ' for ' + ls.length + ' article' + (ls.length > 1 ? 's' : '') + ' of ' + f.req + '?', 'Save slip'))) break;
      undoArm('markSave');
      const at = new Date((f.date || today()) + 'T' + (f.time || timeNow())).toISOString();
      S.entries.push({ id: nid(), slip, serial: String(f.serial || '').trim(), store: f.store, rcv: f.rcv, rname: rname(f.rcv), at, date: f.date || today(), time: f.time || timeNow(), by: { name: f.byName || '', emp: f.byEmp || '' }, kind: 'manual', remarks: '',
        items: ls.map(l => ({ lineId: l.id, req: l.req, code: l.code, name: itemName(l.code), uom: itemUom(l.code), qty: l.qty, remark: lineRemark(l).slice(0, RM_MAX) })) });
      ls.forEach(l => { l.status = 'issued'; l.issued.push({ slip, serial: String(f.serial || '').trim(), at }); if (S.stock[l.code]) S.stock[l.code].qty = Math.round((S.stock[l.code].qty - l.qty) * 1000) / 1000; });
      save(); toast(slip + ' saved. Add the next slip if there is one.');
      const W2 = S.lines.filter(l => l.req === f.req && l.status === 'waiting'); f.pick = {}; W2.forEach(l => f.pick[l.id] = 1); f.slip = nextSlip(); f.serial = ''; renderSheet(); render(); break; }
    case 'paperAdd': { const r = requests().find(x => x.req === v); if (!r || !paperOpen(r.date)) { toast('Photos can only be added on the request date or the next day.'); break; } ui.paperFor = v; const pi = document.getElementById('paperIn'); pi.value = ''; pi.click(); break; }
    case 'paperView': { const [rq, i] = v.split('|'); const p = paperList(rq)[+i]; if (p && !paperSrc(p.id) && p.cloud) { loader(true, 'Loading the photo from the cloud'); await loadCloudPhoto(p); loader(false); render(); } openPaperViewer(rq, +i); break; }
    case 'photoSync': syncPhotos(false); break;
    case 'rsClose': { const l = S.lines.find(x => String(x.id) === v); if (!l) break; if (!(await uiConfirm('Close ' + itemName(l.code) + ' ' + num(l.qty) + ' ' + itemUom(l.code) + '? It stops being pending.', 'Close', true))) break; audit('close', l); l.status = 'dropped'; save(); renderSheet(); render(); break; }
    case 'rsOpen': { const l = S.lines.find(x => String(x.id) === v); if (!l) break; if (!(await uiConfirm('Make ' + itemName(l.code) + ' ' + num(l.qty) + ' ' + itemUom(l.code) + ' pending again?', 'Make pending'))) break; audit('reopen', l); l.status = 'waiting'; save(); renderSheet(); render(); break; }
    case 'rsAll': { const req = ui.form.req; const W = S.lines.filter(l => l.req === req && l.status === 'waiting'); if (!W.length) break; if (!(await uiConfirm('Mark request ' + req + ' as completed? ' + W.length + ' pending article' + (W.length > 1 ? 's are' : ' is') + ' closed (not issued).', 'Mark completed', true))) break; W.forEach(l => { audit('close', l); l.status = 'dropped'; }); save(); renderSheet(); render(); toast(req + ' marked completed.'); break; }
    case 'rsAdd': { const f = ui.form; const c = String(f.addCode || '').trim().toUpperCase(), q = parseFloat(f.addQty); if (!c || !(q > 0)) { toast('Enter item code and qty.'); break; } const base = S.lines.find(l => l.req === f.req); if (!base) break;
      if (!(await uiConfirm('Add ' + itemName(c) + ' ' + num(q) + ' as pending to ' + f.req + '?', 'Add'))) break;
      const nl = { id: nid(), req: f.req, store: base.store, date: base.date, code: c, qty: q, rcv: base.rcv || '', slip: '', remark: base.remark || '', src: base.src, earlier: '', status: 'waiting', issued: [] }; S.lines.push(nl); audit('add', nl); f.addCode = ''; f.addQty = ''; save(); renderSheet(); render(); break; }
    case 'testToggle': { ui.drawer = false; renderDrawer(); const on = !S.testMode; if (!(await uiConfirm(on ? 'Turn on Test mode? Your real requests, slips and stock are put aside and a separate test copy starts. Nothing you do in test mode touches real data.' : 'Leave Test mode? Your real data comes back exactly as it was. Test data is kept for next time.', on ? 'Start testing' : 'Leave test mode'))) break; setTestMode(on); break; }
    case 'testClear': if (await uiConfirm('Delete all test data?', 'Delete', true)) { S.lines = []; S.entries = []; S.returns = []; S.counts = []; S.taskLog = {}; S.corrections = []; S.hold = {}; S.stock = deep((S._real || {}).stock) || S.stock; save(); render(); } break;
    case 'cMode': S.countMode = v === 'fixed' ? 'fixed' : 'random'; if (S.countMode === 'fixed' && !(S.countList || []).length) { save(); ui.view = 'countList'; render(); toast('Add your high-value items first.'); break; } save(); render(); break;
    case 'clOpen': ui.view = 'countList'; render(); window.scrollTo(0, 0); break;
    case 'clAdd': S.countList = S.countList || []; if (!S.countList.includes(v)) S.countList.push(v); save(); { const b = document.getElementById('clres'); if (b) b.innerHTML = clResults(); } render(); break;
    case 'clDel': S.countList = (S.countList || []).filter(k => k !== v); save(); render(); break;
    case 'clMove': { const [i, d] = v.split('|').map(Number); const L = S.countList; const j = i + d; if (j < 0 || j >= L.length) break; [L[i], L[j]] = [L[j], L[i]]; save(true); render(); break; }
    case 'clClear': if (await uiConfirm('Remove all ' + (S.countList || []).length + ' items from your count list?', 'Clear', true)) { undoArm('clDel'); S.countList = []; save(); render(); } break;
    case 'dcRetFix': { const ids = v.split(',').map(String); S.returns.filter(r => ids.includes(String(r.id))).forEach(r => { r.no = nextReturnNo(r.recvDate || r.date); }); save(); render(); break; }
    case 'dcRetFmt': { if (!(await uiConfirm('Renumber all old-style returns to R-DDMM-NN, in date and time order?', 'Renumber'))) break; undoArm('dcRetFmt');
      S.returns.filter(r => !RET_RE.test(String(r.no))).sort((a, b) => String(a.recvDate || a.date).localeCompare(String(b.recvDate || b.date)) || String(a.time || '').localeCompare(String(b.time || ''))).forEach(r => { r.no = nextReturnNo(r.recvDate || r.date); }); save(); render(); break; }
    case 'dcOpen': ui.drawer = false; ui.view = 'check'; render(); window.scrollTo(0, 0); break;
    case 'dcRenum': { const st = t.dataset.s; const to = await uiPrompt('New Request No for ' + st + ' (now ' + v + ')', v + '-' + st.replace(/[^A-Z0-9]/gi, '').slice(0, 4), 'Renumber'); if (to && renumberReqStore(v, st, to)) { save(); render(); toast(st + ' is now ' + to + '.'); } break; }
    case 'dcMerge': { const ids = v.split(',').map(Number); const L = S.lines.filter(l => ids.includes(l.id)); L[0].qty = L.reduce((a, l) => a + l.qty, 0); L.slice(1).forEach(l => l.status = 'dropped'); save(); render(); break; }
    case 'dcKeepFirst': { const ids = v.split(',').map(Number); S.lines.filter(l => ids.slice(1).includes(l.id)).forEach(l => l.status = 'dropped'); save(); render(); break; }
    case 'dcDate': S.lines.forEach(l => { if (l.req === v) l.date = t.dataset.d; }); save(); render(); break;
    case 'dcBad': { const ids = v.split(',').map(Number); S.lines.forEach(l => { if (ids.includes(l.id)) l.status = 'dropped'; }); save(); render(); break; }
    case 'dcSlip': ui.view = null; ui.tab = 'find'; ui.search.q = v; ui.search.type = 'all'; render(); break;
    case 'artsOpen': ui.drawer = false; ui.view = 'arts'; render(); window.scrollTo(0, 0); break;
    case 'artsSt': ui.arts.st = v; render(); break;
    case 'artsExport': { const d = artsDay(); rptPref('arts').sub = (S.me.storeName || '') + (d ? ' · requested ' + fmtLong(d) : ' · all days'); openExport('arts'); break; }
    case 'artsDay': ui.arts.day = v; if (v === 'pick' && !ui.arts.dayPick) ui.arts.dayPick = today(); ui.arts.sel = {}; render(); break;
    case 'artsOpenDay': ui.drawer = false; ui.arts = ui.arts || { q: '', store: '', st: 'all', sel: {} }; ui.arts.day = v === today() ? 'today' : 'pick'; ui.arts.dayPick = v; ui.view = 'arts'; render(); window.scrollTo(0, 0); break;
    case 'artsSel': if (t.checked) ui.arts.sel[v] = 1; else delete ui.arts.sel[v]; render(); break;
    case 'artsAll': { const L = artsList(); if (t.checked) L.forEach(x => ui.arts.sel[x.l.id] = 1); else L.forEach(x => delete ui.arts.sel[x.l.id]); render(); break; }
    case 'artsBClear': ui.arts.sel = {}; render(); break;
    case 'artsCatOn': S.artsCat = t.checked; ui.artsCatOpen = {}; save(true); render(); break;
    case 'artsCatTog': ui.artsCatOpen = ui.artsCatOpen || {}; ui.artsCatOpen[v] = !ui.artsCatOpen[v]; { const b = document.getElementById('artsres'); if (b) b.innerHTML = artsResults(); } break;
    case 'artsCatSel': { const xs = artsList().filter(x => itemCat(x.l.code) === v); if (t.checked) xs.forEach(x => ui.arts.sel[x.l.id] = 1); else xs.forEach(x => delete ui.arts.sel[x.l.id]); render(); break; }
    case 'artsCatMove': { const [code, to] = v.split('|'); S.itemCat = S.itemCat || {}; S.itemCat[code] = to; save(true); render(); break; }
    case 'artsGrpOpen': ui.arts.open = ui.arts.open || {}; ui.arts.open[v] = !ui.arts.open[v]; { const b = document.getElementById('artsres'); if (b) b.innerHTML = artsResults(); } break;
    case 'artsGrp': { const xs = artsList().filter(x => x.l.code === v); if (t.checked) xs.forEach(x => ui.arts.sel[x.l.id] = 1); else xs.forEach(x => delete ui.arts.sel[x.l.id]); render(); break; }
    case 'artQty': { const l = S.lines.find(x => String(x.id) === v); if (!l) break; const nv = await uiPrompt('New quantity for ' + itemName(l.code) + ' (' + l.store + ', ' + l.req + '). Now ' + num(l.qty) + ' ' + itemUom(l.code) + '.', String(l.qty), 'Save');
      if (nv == null) break; const q = parseFloat(nv); if (!(q > 0)) { toast('Enter a quantity above 0.'); break; }
      if (!(await uiConfirm('Change ' + itemName(l.code) + ' from ' + num(l.qty) + ' to ' + num(q) + ' ' + itemUom(l.code) + '?', 'Change'))) break;
      audit('qty', l, { from: l.qty, to: q }); l.qty = q; save(); render(); toast('Quantity updated.'); break; }
    case 'artHold': { const l = S.lines.find(x => String(x.id) === v); if (!l) break; const on = !S.hold[l.id];
      if (!(await uiConfirm((on ? 'Keep ' : 'Release ') + itemName(l.code) + ' (' + l.store + ') ' + (on ? 'on hold? It stays pending but is not filled until you release it.' : 'from hold?'), on ? 'Keep on hold' : 'Release'))) break;
      if (on) S.hold[l.id] = true; else delete S.hold[l.id]; audit(on ? 'hold' : 'release', l); save(); render(); break; }
    case 'artDel': { const l = S.lines.find(x => String(x.id) === v); if (!l) break;
      if (!(await uiConfirm('Remove ' + itemName(l.code) + ' ' + num(l.qty) + ' ' + itemUom(l.code) + ' (' + l.store + ', ' + l.req + ') from pending?', 'Remove', true))) break;
      audit('remove', l); l.status = 'dropped'; delete ui.arts.sel[l.id]; save(); render(); toast('Removed.'); break; }
    case 'artsBHold': case 'artsBRel': case 'artsBDel': { const ids = Object.keys(ui.arts.sel); const L = S.lines.filter(l => ids.includes(String(l.id)) && l.status === 'waiting'); if (!L.length) break;
      const stores = [...new Set(L.map(l => l.store))];
      const what = a === 'artsBDel' ? 'Remove' : a === 'artsBHold' ? 'Keep on hold' : 'Release';
      if (!(await uiConfirm(what + ' ' + L.length + ' article' + (L.length > 1 ? 's' : '') + ' from ' + stores.length + ' store' + (stores.length > 1 ? 's' : '') + ' (' + stores.slice(0, 4).join(', ') + (stores.length > 4 ? '…' : '') + ')?', what, a === 'artsBDel'))) break;
      L.forEach(l => { if (a === 'artsBDel') { audit('remove', l); l.status = 'dropped'; } else if (a === 'artsBHold') { S.hold[l.id] = true; audit('hold', l); } else { delete S.hold[l.id]; audit('release', l); } });
      ui.arts.sel = {}; save(); render(); toast(what + ': ' + L.length + ' done.'); break; }
    case 'renumReq': { const to = await uiPrompt('New Request No for ' + v, v, 'Renumber'); if (to && renumberReq(v, to)) { save(); render(); toast('Renumbered to ' + to + '.'); } break; }
    case 'impRenum': { const to = await uiPrompt('Give the app\'s request ' + v + ' a new Request No. Your file\'s ' + v + ' will then import normally.', v + '-T', 'Renumber'); if (to && renumberReq(v, to)) { save(); reparseUpload(); toast(v + ' in the app is now ' + to + '.'); } break; }
    case 'impDrop': { if (!(await uiConfirm('Remove the waiting articles of the app\'s request ' + v + '? Issued records stay. Your file\'s ' + v + ' will then import.', 'Remove', true))) break; S.lines.forEach(l => { if (l.req === v && l.status === 'waiting') l.status = 'dropped'; }); S.lines = S.lines.filter(l => !(l.req === v && l.status === 'dropped' && !l.issued.length)); save(); reparseUpload(); break; }
    case 'impOpenReq': ui.sheet = null; renderSheet(); ui.lastReq = v; ui.view = 'req'; ui.req = v; render(); window.scrollTo(0, 0); break;
    case 'credAuto': ui.cred = ui.cred || {}; ui.cred[v] = ui.cred[v] || {}; ui.cred[v].auto = t.checked; break;
    case 'credSave': { if (!N || !N.setCred) { toast('Update the app to use this.'); break; } let ci = {}; try { ci = JSON.parse(N.credInfo()); } catch (e) {} const c = ci[v] || {}, f = (ui.cred || {})[v] || {};
      const u = (f.u != null ? f.u : c.u || '').trim(); if (!u) { toast('Enter the User ID.'); break; }
      if (!f.p && !c.has) { toast('Enter the password.'); break; }
      N.setCred(v, u, f.p ? f.p : '__keep__', f.auto != null ? f.auto : c.auto !== false); ui.cred[v] = {}; render(); toast('Login saved on this phone.'); break; }
    case 'credDel': if (N && N.setCred && await uiConfirm('Remove the saved login?', 'Delete', true)) { N.setCred(v, '', '', false); ui.cred = ui.cred || {}; ui.cred[v] = {}; render(); toast('Login removed.'); } break;
    case 'homeDate': { ui.homeDate = v === today() ? null : v; if (ui.tab === 'home') ui.tab = 'iss'; ui.view = null; const y = window.scrollY; render(); window.scrollTo(0, y); break; }
    case 'hdPick': { const b = document.querySelector('[data-hdate]'); if (b) openCal(b, () => {}); break; }
    case 'cntHold': { const c = curCount(); if (!c || countLocked(c)) break; c.inclHold = !c.inclHold; S.cntHold = S.cntHold || {}; S.cntHold[c.mode === 'emp' ? 'emp' : 'own'] = c.inclHold; save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'caOpen': { const c = curCount(); if (!c || countLocked(c)) break; ui.caq = ''; allLoad().then(() => { if (ui.sheet && ui.sheet.kind === 'cadd') renderSheet(); }); ui.sheet = { kind: 'cadd' }; renderSheet(); break; }
    case 'caKeep': S.caKeep = !!t.checked; save(true); break;
    case 'caAdd': { const c = curCount(); if (!c || countLocked(c)) break; if (c.items.some(i => i.code === v)) break; stockEnsure([v]); const st = S.stock[v] || stockFull()[v]; if (!st) break;
      if (!S.stock[v]) S.stock[v] = st;
      c.items.push({ code: v, name: st.name, uom: st.uom, system: st.qty, physical: '', added: true });
      if (S.caKeep !== false) { S.countList = S.countList || []; if (!S.countList.includes(v)) S.countList.push(v); }
      save(); { const y = document.getElementById('cares'); const fk = focusKey(document.activeElement); renderSheet(); refocus(fk); } render(); toast(st.name + ' added to this count' + (S.caKeep !== false ? ' and your list.' : '.')); break; }
    case 'caDel': { const c = curCount(); if (!c || countLocked(c)) break; const i = c.items[+v]; if (!i || !i.added) break; c.items.splice(+v, 1); save(); render(); toast(i.name + ' removed from this count.'); break; }
    case 'rcorrOpen': { const r = S.returns.find(x => String(x.id) === String(v)); if (!r) break; const root = S.returns.find(x => x.id === retRoot(r)) || r;
      ui.form = { id: root.id, no: root.no, rows: rcorrRows(root.id).map(o => Object.assign(o, { final: String(Math.round((o.done + o.wait) * 1000) / 1000) })), addCode: '', addQty: '' }; ui.sheet = { kind: 'rcorr' }; renderSheet(); break; }
    case 'rcorrAdd': { const f = ui.form; const c = String(f.addCode || '').trim().toUpperCase(), q = parseFloat(f.addQty); if (!c || !(q > 0)) { toast('Enter item code and qty.'); break; }
      const ex = f.rows.find(o => o.code === c); if (ex) ex.final = String(q); else f.rows.push({ code: c, done: 0, wait: 0, ser: [], final: String(q) }); f.addCode = ''; f.addQty = ''; renderSheet(); break; }
    case 'rcorrSave': { const f = ui.form, root = S.returns.find(x => x.id === f.id); if (!root) break; let changed = 0; const over = [];
      S.corrections = S.corrections || [];
      let part = S.returns.find(x => retRoot(x) === root.id && !x.serial);
      f.rows.forEach(o => { const F = parseFloat(o.final); if (isNaN(F) || Math.abs(F - (o.done + o.wait)) < 1e-9) return; const rem = Math.round((F - o.done) * 1000) / 1000;
        if (part) part.items = part.items.filter(i => i.code !== o.code);
        if (rem > 0) { if (!part) { part = { id: nid(), no: root.no, corrOf: root.id, against: root.against, store: root.store, by: root.by, byName: root.byName, date: today(), recvDate: root.recvDate || root.date, time: timeNow(), serial: '', remarks: root.remarks || '', enteredBy: root.enteredBy || {}, items: [] }; S.returns.push(part); }
          const it = { code: o.code, qty: rem, remark: '' }; fillItemMeta(it); part.items.push({ code: it.code, name: it.name || '', uom: it.uom || '', qty: rem, remark: '' }); }
        else if (rem < 0) over.push(itemName(o.code) + ' ' + num(-rem));
        S.corrections.push({ type: 'return', no: root.no, code: o.code, from: o.done + o.wait, to: F, returned: o.done, at: new Date().toISOString(), by: S.me.name || '' }); changed++; });
      if (part && !part.items.length && part.corrOf) S.returns = S.returns.filter(x => x !== part);
      if (!changed) { toast('Nothing changed.'); break; }
      save(); ui.sheet = null; renderSheet(); render();
      toast(over.length ? 'Saved. Returned more than final: ' + over.join(', ') + '. Make an Issue entry for it.' : part && part.items.length ? 'Saved. ' + part.items.length + ' article(s) pending to return under ' + root.no + '.' : 'Correction saved.'); break; }
    case 'corrOpen': ui.form = { req: v, rows: corrRows(v).map(o => Object.assign(o, { final: String(Math.round((o.issued + o.waiting) * 1000) / 1000) })), addCode: '', addQty: '' }; ui.sheet = { kind: 'corr' }; renderSheet(); break;
    case 'corrAdd': { const f = ui.form; const c = String(f.addCode || '').trim().toUpperCase(), q = parseFloat(f.addQty); if (!c || !(q > 0)) { toast('Enter item code and qty.'); break; } const ex = f.rows.find(o => o.code === c); if (ex) ex.final = String(q); else f.rows.push({ code: c, issued: 0, waiting: 0, slips: [], final: String(q) }); f.addCode = ''; f.addQty = ''; renderSheet(); break; }
    case 'corrSave': { const f = ui.form; const base = S.lines.find(l => l.req === f.req); if (!base) break; let changed = 0, over = [];
      S.corrections = S.corrections || [];
      f.rows.forEach(o => { const F = parseFloat(o.final); if (isNaN(F) || F === o.issued + o.waiting) return;
        const W = S.lines.filter(l => l.req === f.req && l.code === o.code && l.status === 'waiting'); const rem = Math.round((F - o.issued) * 1000) / 1000;
        if (rem > 0) { if (W.length) { W[0].qty = rem; W.slice(1).forEach(l => l.status = 'dropped'); } else S.lines.push({ id: nid(), req: f.req, store: base.store, date: base.date, code: o.code, qty: rem, rcv: base.rcv || '', slip: '', remark: base.remark || '', src: base.src, earlier: o.slips.join(', '), status: 'waiting', issued: [], corr: true }); }
        else { W.forEach(l => l.status = 'dropped'); if (rem < 0) over.push(itemName(o.code) + ' ' + num(-rem)); }
        S.corrections.push({ req: f.req, code: o.code, from: o.issued + o.waiting, to: F, issued: o.issued, at: new Date().toISOString(), by: S.me.name || '' }); changed++; });
      save(); ui.sheet = null; renderSheet(); render(); toast(changed ? 'Correction saved for ' + changed + ' article' + (changed > 1 ? 's' : '') + '.' + (over.length ? ' Over-issued: ' + over.join(', ') + '.' : '') : 'No changes.'); break; }
    case 'sRdClear': ui.search.rd = ''; render(); break;
    case 'drawer': ui.drawer = true; renderDrawer(); break;
    case 'drawerClose': ui.drawer = false; renderDrawer(); break;
    case 'dCount': openCountCycle(); break;
    case 'countLog': ui.drawer = false; ui.view = 'countLog'; render(); window.scrollTo(0, 0); break;
    case 'empOpen': case 'empHome': ui.drawer = false; EMP(); ui.view = 'emp'; render(); window.scrollTo(0, 0); break;
    case 'empHow': EMP().how = v; save(true); render(); break;
    case 'empMix': { const E = EMP(); E.mix = E.mix === false; save(true); render(); break; }
    case 'empStockF': EMP().stockF = v === 'pos' ? 'pos' : 'nz'; save(true); render(); toast(v === 'pos' ? 'Only articles above zero.' : 'All articles that are not zero.'); break;
    case 'empPickP': { const E = EMP(), i = E.pick.map(String).indexOf(String(v)); if (i >= 0) E.pick.splice(i, 1); else E.pick.push(isNaN(+v) ? v : +v); save(true); render(); break; }
    case 'empStaff': ui.view = 'empStaff'; render(); window.scrollTo(0, 0); break;
    case 'empAddP': { const F = ui.empNew || {}; if (!String(F.name || '').trim()) { toast('Type the name first.'); break; } EMP().staff.push({ id: nid(), name: F.name.trim(), code: String(F.code || '').trim().toUpperCase(), desig: String(F.desig || '').trim() }); ui.empNew = { name: '', code: '', desig: '' }; save(); render(); toast('Employee added.'); break; }
    case 'empEditP': { const x = EMP().staff.find(k => String(k.id) === String(v)); if (!x) break; const nm = await uiPrompt('Name', x.name, 'Next'); if (nm === null) break; const cd = await uiPrompt('Employee code', x.code || '', 'Next'); if (cd === null) break; const dg = await uiPrompt('Designation', x.desig || '', 'Save'); if (dg === null) break; x.name = nm.trim() || x.name; x.code = cd.trim().toUpperCase(); x.desig = dg.trim(); save(); render(); break; }
    case 'empDelP': { const x = EMP().staff.find(k => String(k.id) === String(v)); if (!x) break; if (!(await uiConfirm('Remove ' + x.name + '? Old results keep their name.', 'Remove', true))) { ui.pendUndo = null; break; } const E = EMP(); E.staff = E.staff.filter(k => k !== x); E.pick = E.pick.filter(k => String(k) !== String(v)); save(); render(); break; }
    case 'empIgnore': ui.view = 'empIgnore'; ui.ign = { t: 'pre', v: '', off: {} }; ui.ignOpen = null; render(); window.scrollTo(0, 0); break;
    case 'eigT': ui.ign.t = v; ui.ign.off = {}; render(); break;
    case 'eigOpen': ui.ignOpen = ui.ignOpen === +v ? null : +v; render(); break;
    case 'eigPrev': { const o = ui.ign.off = ui.ign.off || {}; if (o[v]) delete o[v]; else o[v] = 1; const b = document.getElementById('ignprev'); if (b) b.innerHTML = ignPreview(); break; }
    case 'eigPrevAll': { const o = ui.ign.off = {}; if (v === 'off') ruleAll(ui.ign).forEach(c => o[c] = 1); const b = document.getElementById('ignprev'); if (b) b.innerHTML = ignPreview(); break; }
    case 'eigItemDel': { const [ri, ...rest] = v.split('|'), code = rest.join('|'), r = EMP().ignore[+ri]; if (!r) break; r.ex = r.ex || []; if (!r.ex.includes(code)) r.ex.push(code); save(); render(); toast(itemName(code) + ' removed from this rule.'); break; }
    case 'eigItemBack': { const [ri, ...rest] = v.split('|'), code = rest.join('|'), r = EMP().ignore[+ri]; if (!r) break; r.ex = (r.ex || []).filter(c => c !== code); save(); render(); break; }
    case 'eigSave': { const F = ui.ign, A = ruleAll(F), L = A.filter(c => !(F.off || {})[c]); if (!String(F.v || '').trim() || !L.length) break; EMP().ignore.push({ t: F.t, v: String(F.v).trim(), ex: A.filter(c => (F.off || {})[c]), at: new Date().toISOString() }); ui.ign = { t: F.t, v: '', off: {} }; ui.ignOpen = EMP().ignore.length - 1; save(); render(); toast(L.length + ' article' + (L.length === 1 ? '' : 's') + ' added to the ignore list.'); break; }
    case 'eigDel': { const E = EMP(), r = E.ignore[+v]; if (!r) break; if (!(await uiConfirm('Remove the whole rule "' + EMP_RULE[r.t] + ' ' + r.v + '"? Its ' + ruleCodes(r).length + ' articles can be given to employees again.', 'Remove rule', true))) { ui.pendUndo = null; break; } E.ignore.splice(+v, 1); ui.ignOpen = null; save(); render(); break; }
    case 'empMake': { const E = EMP(), sel = empSel(), n = empHow(); if (!sel.length || !n) break; const codes = empPick(n); if (!codes.length) { toast('No articles left to give out.'); break; }
      const H = empHist(), parts = empAssign(codes, sel);
      const x = { id: nid(), round: E.round.n, createdAt: new Date().toISOString(), status: 'print', by: meTag(), mix: E.mix !== false, people: sel.map((q, i) => { const cs = parts[i], prev = EMP().sessions.filter(s0 => s0.status !== 'void' && (s0.people || []).some(p0 => String(p0.sid) === String(q.id))).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0], last = new Set(prev ? (prev.people.find(p0 => String(p0.sid) === String(q.id)).codes || []) : []); return { sid: q.id, name: q.name, code: q.code, desig: q.desig, codes: cs, rep2: cs.filter(c => last.has(c)).length, vals: {}, photos: [], subDate: '', subTime: '' }; }).filter(q => q.codes.length) };
      E.sessions.push(x); ui.empId = x.id; ui.view = 'empSess'; save(); render(); window.scrollTo(0, 0); break; }
    case 'empOpenSess': { const x = EMP().sessions.find(k => String(k.id) === String(v)); if (!x) break; ui.empId = x.id; if ((x.status === 'draft' || x.status === 'done') && x.countId && (S.counts || []).some(k => String(k.id) === String(x.countId))) { ui.countId = x.countId; ui.view = 'count'; } else { ui.view = 'empSess'; ui.empTab = 0; } render(); window.scrollTo(0, 0); break; }
    case 'empPrint': ui.sheet = null; openExport('empSheet'); break;
    case 'empPhysDone': { const x = empCur(); if (!x) break; x.status = 'entry'; ui.empTab = 0; save(); render(); window.scrollTo(0, 0); break; }
    case 'empBackPrint': { const x = empCur(); if (!x) break; x.status = 'print'; save(); render(); window.scrollTo(0, 0); break; }
    case 'empSys': openLiveStock(); break;
    case 'empLog': ui.view = 'empLog'; render(); window.scrollTo(0, 0); break;
    case 'empLogNo': toast('This cycle was discarded.'); break;
    case 'empDraftSave': { const x = empCur(); if (!x) break; x.draftAt = new Date().toISOString(); save(); render(); toast('Draft saved.'); break; }
    case 'empDiscard': { const x = EMP().sessions.find(k => String(k.id) === String(v)); if (!x) break; const a = x.people.reduce((t, q) => t + q.codes.length, 0);
      if (!(await uiConfirm('Discard this employee cycle? Its ' + a + ' articles go back into the round' + (x.status !== 'print' ? ', and the values typed so far are removed' : '') + '. It stays in Count history as Discarded.', 'Discard', true))) { ui.pendUndo = null; break; }
      empDiscard(x); save(); ui.view = 'emp'; render(); window.scrollTo(0, 0); break; }
    case 'empFresh': { const E = EMP(), act = empActive(), st = empStat(), dis = E.sessions.filter(x => x.status === 'void').length;
      if (!(await uiConfirm('Full reset? Back to Round 1 with nothing counted (now Round ' + E.round.n + ': ' + st.counted + ' counted, ' + st.left + ' left).' + (act.length ? ' ' + act.length + ' open cycle' + (act.length === 1 ? ' is' : 's are') + ' discarded.' : '') + (dis ? ' ' + dis + ' discarded cycle' + (dis === 1 ? ' is' : 's are') + ' removed from history.' : '') + ' Saved results, employees, ignore list and settings are kept.', 'Full reset', true))) { ui.pendUndo = null; break; }
      act.forEach(empDiscard); E.sessions = E.sessions.filter(x => x.status !== 'void'); E.round = { n: 1, start: new Date().toISOString(), counted: {}, missed: {} }; save(); render(); toast('Reset done. Round 1 started.'); break; }
    case 'empCancel': { const x = empCur(); if (!x) break; if (!(await uiConfirm('Cancel these sheets? Their articles go back into the round.', 'Cancel sheets', true))) break; x.status = 'void'; save(); ui.view = 'emp'; render(); window.scrollTo(0, 0); break; }
    case 'empTab': ui.empTab = +v; render(); window.scrollTo(0, 0); break;
    case 'ipSet': { const k = t.dataset.k; if (k === 'ah') { ui.sheet.code = v; ui.sheet.q = ''; renderSheet(); break; } ipSetV(k, v); if (ui.ipq) delete ui.ipq[k]; renderSheet(); break; }
    case 'ipClr': { const k = t.dataset.k; ipSetV(k, ''); ui.ipq = ui.ipq || {}; ui.ipq[k] = ''; renderSheet(); const i = document.querySelector('[data-ipq="' + k + '"]'); if (i) i.focus(); break; }
    case 'raiOpen': allLoad(); ui.sheet = { kind: 'rai', q: '' }; renderSheet(); { const i = document.querySelector('[data-raiq]'); if (i) i.focus(); } break;
    case 'raiPick': { const [eid, ...cc] = v.split('|'); ui.sheet.pick = { eid, code: cc.join('|') }; ui.sheet.qty = ''; ui.sheet.rem = 'cler'; ui.sheet.date = today(); ui.sheet.no = ''; renderSheet(); break; }
    case 'raiBack': ui.sheet.pick = null; renderSheet(); break;
    case 'raiRem': ui.sheet.rem = v; renderSheet(); if (v === 'custom') { const i = document.querySelector('[data-raitxt]'); if (i) i.focus(); } break;
    case 'raiSave': { const sh = ui.sheet, e = (S.entries || []).find(x => String(x.id) === String(sh.pick.eid)), c = sh.pick.code; if (!e) break;
      const x = raiIssues(c).find(y => y.e.id === e.id), left = x ? x.qty - x.back : 0, q = parseFloat(sh.qty);
      if (!(q > 0)) { toast('Type the quantity to return.'); break; } if (q > left + 1e-9) { toast('Only ' + num(left) + ' ' + itemUom(c) + ' can come back against this issue.'); break; }
      const ser = e.serial || e.slip, rem = sh.rem === 'custom' ? String(sh.txt || '').trim() : 'Item Reversed against Serial No. ' + ser + ', as Clerical Mistake.'; if (!rem) { toast('Type the custom remark.'); break; }
      if (!validRcv(e.rcv)) { toast('This issue has no valid receiver code. Use + New return instead.'); break; }
      const date = sh.date || today(), no = String(sh.no || nextReturnNo(date)).trim().toUpperCase();
      if (S.returns.some(r => String(r.no).toUpperCase() === no)) { toast('Return No ' + no + ' is already used. Next free: ' + nextReturnNo(date) + '.'); break; }
      const r = { id: nid(), no, against: '1111', store: e.store, by: e.rcv, byName: e.rname || rcvName(e.rcv), date: today(), recvDate: date, time: timeNow(), serial: '', remarks: rem, cuimsRemark: rem, enteredBy: { name: S.me.name || '', emp: S.me.emp || '' },
        fromIssue: { entryId: e.id, serial: e.serial || '', slip: e.slip }, items: [{ code: c, name: itemName(c), uom: itemUom(c), qty: q, remark: '' }] };
      S.returns.push(r); save(); ui.sheet = null; renderSheet(); render(); toast('Return ' + no + ' saved.'); if (v === 'cuims') startReturnJob(r); break; }
    case 'ahOpenS': allLoad(); ui.sheet = { kind: 'artHist', q: '', code: '' }; renderSheet(); { const i = document.querySelector('[data-ahq]'); if (i) i.focus(); } break;
    case 'ahClr': ui.sheet.code = ''; ui.sheet.q = ''; renderSheet(); { const i = document.querySelector('[data-ahq]'); if (i) i.focus(); } break;
    case 'ahF': ui.sheet.f[t.dataset.k] = v; renderSheet(); break;
    case 'ahOpen': ui.sheet = null; renderSheet(); ui.countId = v; ui.view = 'count'; render(); window.scrollTo(0, 0); break;
    case 'twcOpen': { const o = consObj(v); const st = String(t.dataset.d || '').toUpperCase(); const hit = twAllList().find(x => x.toUpperCase() === st); o.cons = hit ? [hit] : []; o.consOn = true; renderSheet(); break; }
    case 'twcClr': consObj(v).cons = []; consObj(v).consOn = false; renderSheet(); break;
    case 'twcT': { const o = consObj(v), d = t.dataset.d; let c = (o.cons || []).slice(); if (d === '*') c = c.includes('*') ? [] : ['*']; else { c = c.filter(x => x !== '*'); c = c.includes(d) ? c.filter(x => x !== d) : c.concat(d); c.sort(byStore); } o.cons = c; renderSheet(); break; }
    case 'twAllT': { S.twAll = S.twAll || []; S.twAll = S.twAll.includes(v) ? S.twAll.filter(x => x !== v) : S.twAll.concat(v); save(); render(); break; }
    case 'twgAdd': S.twGroups = (S.twGroups || []).concat({ id: 'g' + Date.now(), label: '', members: [] }); save(); render(); { const i = document.querySelector('[data-twg]:last-of-type'); const all = document.querySelectorAll('[data-twg]'); if (all.length) all[all.length - 1].focus(); } break;
    case 'twgDel': { const g = (S.twGroups || []).find(x => x.id === v); if (g && (g.label || g.members.length) && !(await uiConfirm('Delete group "' + (g.label || 'unnamed') + '"?', 'Delete', true))) break; S.twGroups = (S.twGroups || []).filter(x => x.id !== v); save(); render(); break; }
    case 'twgT': { const g = (S.twGroups || []).find(x => x.id === v); if (!g) break; const d = t.dataset.d; g.members = g.members.includes(d) ? g.members.filter(x => x !== d) : g.members.concat(d); save(); render(); break; }
    case 'twMode': S.twMode = v; save(); render(); break;
    case 'nrRem': ui.form.items[+v].remOpen = true; renderSheet(); { const i = document.querySelector('[data-nrr="' + v + '"]'); if (i) i.focus(); } break;
    case 'btRem': { const [g, i2] = v.split('|').map(Number); ui.form.groups[g].items[i2].remOpen = true; renderSheet(); const i = document.querySelector('[data-btr="' + v + '"]'); if (i) i.focus(); break; }
    case 'stRem': { const s2 = ui.sheet; s2.remOpen = s2.remOpen || {}; s2.remOpen[v] = true; renderSheet(); const i = document.querySelector('[data-strm="' + v + '"]'); if (i) i.focus(); break; }
    case 'rcvOpen': ui.sheet = { kind: 'rcvFind', q: '', sel: {}, step: 1 }; renderSheet(); { const i = document.querySelector('[data-rcvq]'); if (i) i.focus(); } break;
    case 'rcvSel': { const sel = ui.sheet.sel; sel[v] = sel[v] === false; renderSheet(); break; }
    case 'rcvAll': { const F = rcvFind(ui.sheet.q), all = F.pend.every(r => ui.sheet.sel[r.req] !== false); F.pend.forEach(r => ui.sheet.sel[r.req] = !all); renderSheet(); break; }
    case 'rcvNext': ui.sheet.step = 2; ui.sheet.done = ''; renderSheet(); break;
    case 'rcvBack': ui.sheet.step = 1; renderSheet(); break;
    case 'rcvDef': ui.sheet.def = !!t.checked; break;
    case 'rcvGo': { const sh = ui.sheet, F = rcvFind(sh.q), to = normRcv(sh.to); if (!to || to === F.k) break; const L = F.pend.filter(r => sh.sel[r.req] !== false); if (!L.length) break;
      undoArm('rcvRepl'); const tn = rcvName(to);
      L.forEach(r => { if (r.man) { const m = S.manReqs[r.req]; if (m) { m.rcv = to; m.rname = tn || ''; } return; } S.lines.forEach(l => { if (l.req === r.req && l.status === 'waiting') l.rcv = to; }); });
      if (sh.def) F.stores.forEach(st => { S.stores[st].rcv = to; S.stores[st].rname = tn || ''; });
      L.forEach(r => audit('rcvReplace', { req: r.req, store: r.store }, { from: rcvLabel(F.k), to: rcvLabel(to) }));
      save(); sh.step = 1; sh.sel = {}; sh.done = L.length + ' request' + (L.length === 1 ? '' : 's') + ' now go to ' + rcvLabel(to) + (tn ? ' ' + tn : '') + (sh.def && F.stores.length ? '; store default updated' : '') + '.'; renderSheet(); render(); undoFire(); break; }
    case 'empXlDown': { const x = empCur(); if (x) empXlDown(x, +v); break; }
    case 'empXlUp': empXlPick(+v); break;
    case 'empCpOver': ui.empCpOver = !ui.empCpOver; render(); break;
    case 'empCpRecent': { const x = empCur(); if (!x) break; const r = empCopy(x, +v, 'recent', !!ui.empCpOver); save(); render(); toast(r.n + ' copied' + (r.skip ? ' · ' + r.skip + ' already typed, kept' : '') + (r.none ? ' · ' + r.none + ' never counted before' : '')); break; }
    case 'empCpPick': { const x = empCur(); if (!x) break; ui.sheet = { kind: 'empCp', pi: +v }; renderSheet(); break; }
    case 'empCpUse': { const x = empCur(); if (!x || !ui.sheet) break; const r = empCopy(x, ui.sheet.pi, v, !!ui.empCpOver); ui.sheet = null; renderSheet(); save(); render(); toast(r.n + ' copied' + (r.skip ? ' · ' + r.skip + ' already typed, kept' : '') + (r.none ? ' · ' + r.none + ' not in that count' : '')); break; }
    case 'empXlMv': ui.sheet.R.moveBno = !!t.checked; break;
    case 'empXlUse': { const R = ui.sheet.R; R.use[t.dataset.k] = !!t.checked; S.xlUse = Object.assign({}, R.use); save(true); renderSheet(); break; }
    case 'empXlFill': { const x = empCur(), R = ui.sheet && ui.sheet.R; if (!x || !R) break; empXlApply(x, R); ui.empTab = R.pi; ui.sheet = null; renderSheet(); render(); toast(Object.keys(R.recs).length + ' articles filled from Excel. Check and tap Done when ready.'); break; }
    case 'empVarsClr': { const x = empCur(); if (!x) break; const [a1, ...cc] = v.split('|'), c = cc.join('|'), q = x.people[+a1], vv = q && q.vals[c]; if (!vv || !vv.vars) break; const b0 = vv.vars[0]; delete vv.vars; vv.bno = b0.bno || ''; vv.mfd = b0.mfd || ''; vv.exp = b0.exp || ''; save(); render(); break; }
    case 'empDates': { ui.empDates = ui.empDates || {}; ui.empDates[v] = 1; render(); break; }
    case 'empNext': { const x = empCur(); if (!x) break; save(); if ((ui.empTab || 0) < x.people.length - 1) { ui.empTab = (ui.empTab || 0) + 1; render(); window.scrollTo(0, 0); } else toast('Saved.'); break; }
    case 'empPhoto': { ui.empPhotoFor = +v; const pi = document.getElementById('empPhotoIn'); pi.value = ''; pi.click(); break; }
    case 'empPhotoDel': { const x = empCur(); if (!x) break; const [a1, b1] = v.split('|').map(Number); if (!(await uiConfirm('Remove this photo?', 'Remove', true))) break; x.people[a1].photos.splice(b1, 1); save(); render(); break; }
    case 'empZoom': { const src = paperSrc(v); if (!src) break; ui.sheet = { kind: 'empZoom', src }; renderSheet(); break; }
    case 'empMakeDraft': { const x = empCur(); if (!x) break; if (x.status === 'done') { toast('This cycle is saved and locked. Open it from Count history to download.'); break; } const blank = x.people.reduce((t, q) => t + q.codes.filter(c => !q.vals[c] || q.vals[c].cnt === '' || q.vals[c].cnt == null).length, 0);
      const noPh = x.people.filter(q => !q.photos.length).length;
      if (blank || noPh) { if (!(await uiConfirm([blank ? blank + ' article' + (blank === 1 ? ' has' : 's have') + ' no count yet (they will show as Not counted)' : '', noPh ? noPh + ' sheet' + (noPh === 1 ? ' has' : 's have') + ' no photo' : ''].filter(Boolean).join(' and ') + '. Make the draft anyway?', 'Make draft'))) break; }
      const c = empMakeDraft(x); ui.countId = c.id; ui.view = 'count'; render(); window.scrollTo(0, 0); toast('Draft ready. Check it like your own count, then save.'); break; }
    case 'empResult': ui.countExportId = v; openExport('empResult'); break;
    case 'pdfSignAll': { const k = t.dataset.k, on = !!t.checked; if (k === 'sign') S.pdfSign = on; else { S.pdfMgr = on; S.mgr.on = on; } Object.keys(REPORTS).filter(t => REPORTS[t].pdf).forEach(t => { rptPref(t)[k] = on; }); save(true); toast((k === 'sign' ? 'My signature box' : 'Manager signature box') + (on ? ' on' : ' off') + ' for all PDFs.'); break; }
    case 'countOpen': ui.countId = v; ui.view = 'count'; render(); window.scrollTo(0, 0); break;
    case 'countDelOld': { if (!(await uiConfirm('Delete this old random count?', 'Delete', true))) { ui.pendUndo = null; break; } S.counts = S.counts.filter(c => String(c.id) !== String(v)); save(); ui.view = 'countLog'; render(); break; }
    case 'taskLog': ui.drawer = false; ui.view = 'taskLog'; render(); window.scrollTo(0, 0); break;
    case 'dUpload': ui.drawer = false; renderDrawer(); ui.upload = null; ui.sheet = { kind: 'upload' }; renderSheet(); break;
    case 'dBulk': ui.drawer = false; renderDrawer(); document.querySelector('[data-a=bulkEdit]') ? document.querySelector('[data-a=bulkEdit]').click() : (ui.tab = 'iss', render()); break;
    case 'dSite': ui.drawer = false; renderDrawer(); if (N) N.openSite(); break;
    case 'dMgr': ui.drawer = false; renderDrawer(); openLiveStock(); break;
    case 'dBackup': ui.drawer = false; renderDrawer(); if (S.sync.url) { ui.sheet = { kind: 'backups' }; loadBackups(); } else { ui.tab = 'set'; ui.setPage = 'cloud'; ui.view = null; render(); } break;
    case 'dData': ui.drawer = false; ui.tab = 'set'; ui.setPage = 'data'; ui.view = null; render(); window.scrollTo(0, 0); break;
    case 'taskOpen': if (v === 'count') { openCountCycle(); } else if (v === 'stock' || v === 'requests') { ui.upload = null; ui.sheet = { kind: 'upload' }; renderSheet(); } else if (v === 'backup') { if (S.sync.url) syncNow(false); else { ui.tab = 'set'; ui.setPage = 'cloud'; render(); } } break;
    case 'taskTog': { const d = today(); S.taskLog = S.taskLog || {}; S.taskLog[d] = S.taskLog[d] || {}; const cur = taskStatus(v, d);
      S.taskLog[d][v] = cur === 'done' ? { status: 'pending', at: new Date().toISOString(), by: S.me.name || '' } : { status: 'done', at: new Date().toISOString(), by: S.me.name || '' }; save(); render(); break; }
    case 'taskAdd': { const tt = String(ui.newTask || '').trim(); if (!tt) break; S.customTasks = S.customTasks || []; S.customTasks.push({ id: 'c' + nid(), title: tt }); ui.newTask = ''; save(); render(); break; }
    case 'taskDel': if (await uiConfirm('Delete this task? Its history stays.', 'Delete', true)) { S.customTasks = (S.customTasks || []).filter(x => x.id !== v); save(); render(); } break;
    case 'countDone': { const c = curCount(); if (!c || countLocked(c)) break; countLive(c); const sm = countSummary(c);
      if (!(await uiConfirm((sm.left ? sm.left + ' article' + (sm.left === 1 ? ' is' : 's are') + ' not counted yet. ' : '') + 'Save this count? System stock (' + (c.stockAt ? fmtDT(c.stockAt) : '–') + ') and counted values will be locked and cannot be changed.', 'Save & lock'))) break;
      c.items.forEach(i => { i.system = Number(i.system) || 0; i.physical = i.physical === '' || i.physical == null ? '' : String(i.physical); i.pendSys = (i.pend && i.pend.sys === false) ? 0 : countPend(i.code, c).qty; i.pendPhys = i.pend && i.pend.phys ? Number(i.pend.physQty) || 0 : 0; i.pendGrn = i.pend && i.pend.grn ? Number(i.pend.grnQty) || 0 : 0; i.pendRet = (i.pend && i.pend.ret === false) ? 0 : countRetPend(i.code).qty; i.adjV = 1; i.remark = countRemark(i, false); });
      c.status = 'done'; c.doneAt = new Date().toISOString(); c.savedBy = meTag(); c.lineMax = S.nextId - 1; S.taskLog = S.taskLog || {}; S.taskLog[c.date] = S.taskLog[c.date] || {}; S.taskLog[c.date].count = { status: 'done', at: c.doneAt, by: S.me.name || '' };
      if (c.mode === 'emp') { empLock(c); save(); render(); toast('Employee count saved and locked.'); ui.countExportId = c.id; openExport('empResult'); break; }
      save(); render(); toast('Count saved and locked.'); ui.countExportId = c.id; openExport('counts'); break; }
    case 'lateOpen': ui.sheet = { kind: 'late', man: [] }; renderSheet(); break;
    case 'lateAdd': { const c = curCount(); if (!c || !ui.sheet) break; const q = reqN(ui.sheet.q); if (!q) { toast('Type a request number.'); break; }
      const any = S.lines.filter(l => reqN(l.req) === q && l.status !== 'dropped'); const L = lateManLines(c, [q]);
      if (!any.length) { toast('No request ' + q + ' found in JV.'); break; }
      if (!L.length) { toast(((c.late || {}).ids || []).some(id => any.some(l => String(l.id) === id)) ? 'Request ' + q + ' is already added to this count.' : 'Request ' + q + ' has no articles from this count.'); break; }
      ui.sheet.man = (ui.sheet.man || []).filter(x => x !== q).concat([q]); ui.sheet.q = ''; renderSheet(); toast('Request ' + q + ' added · ' + L.length + ' article' + (L.length === 1 ? '' : 's') + '.'); break; }
    case 'lateTog': { const o = ui.sheet.off = ui.sheet.off || {}; o[v] = !o[v]; renderSheet(); break; }
    case 'lateUse': { const c = curCount(); if (!c) break; const ids = []; lateGroups(c, (ui.sheet && ui.sheet.man) || []).filter(g => !(ui.sheet.off || {})[g.k]).forEach(g => g.L.forEach(l => ids.push(String(l.id)))); const n = lateApply(c, ids); ui.sheet = null; renderSheet(); save(); render(); toast((c.late && c.late.reqs || n) + ' late request' + ((c.late && c.late.reqs || n) === 1 ? '' : 's') + ' added. Results updated.'); break; }
    case 'lateUndo': { const c = curCount(); if (!c || !c.late) break; if (!(await uiConfirm('Undo the late request update? Results go back to how they were when locked.', 'Undo'))) break; lateUndo(c); save(); render(); toast('Update undone.'); break; }
    case 'countNew': { const c = newCount(v); if (!c) { ui.view = 'countStart'; render(); break; } ui.countId = c.id; ui.view = 'count'; render(); window.scrollTo(0, 0); toast(v === 'blank' ? 'New count started with blank values.' : v === 'batches' ? 'New count started. Batch details copied, enter the qty for each batch.' : 'New count started with values copied.'); break; }
    case 'countStart': { const d = countDraft(); if (d) { ui.countId = d.id; ui.view = 'count'; render(); toast('Finish or clear the draft first.'); break; } ui.view = 'countStart'; render(); window.scrollTo(0, 0); break; }
    case 'countSys': { const c = curCount(); if (!c || countLocked(c)) break; openLiveStock(); break; }
    case 'cpKeep': case 'cpUndo': { const c = curCount(); if (!c || countLocked(c)) break; const i = c.items[+v]; if (!i) break; if (a === 'cpKeep') i.pendKeep = true; else delete i.pendKeep; save(); render(); break; }
    case 'cpRemove': { const c = curCount(); if (!c || countLocked(c)) break; const i = c.items[+v]; if (!i) break; c.items.splice(+v, 1); save(); render(); break; }
    case 'cpKeepAll': { const c = curCount(); if (!c || countLocked(c)) break; countPendOpen(c).forEach(x => x.i.pendKeep = true); save(); render(); break; }
    case 'cpRemoveAll': { const c = curCount(); if (!c || countLocked(c)) break; const PO = countPendOpen(c); if (!PO.length) break; if (!(await uiConfirm('Remove ' + PO.length + ' pending article' + (PO.length === 1 ? '' : 's') + ' from this count?', 'Remove', true))) { ui.pendUndo = null; break; } const del = new Set(PO.map(x => x.i)); c.items = c.items.filter(i => !del.has(i)); save(); render(); break; }
    case 'crOpen': ui.remOpen = ui.remOpen || {}; ui.remOpen[v] = 1; render(); break;
    case 'adjTog': ui.adjOpen = ui.adjOpen || {}; ui.adjOpen[v] = !ui.adjOpen[v]; { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'crSys': case 'crPhys': case 'crGrn': case 'crRet': { const c = curCount(); if (!c || countLocked(c)) break; const i = c.items[+v]; if (!i) break; i.pend = i.pend || {};
      if (a === 'crSys') i.pend.sys = i.pend.sys === false ? true : false; else if (a === 'crPhys') i.pend.phys = !i.pend.phys; else if (a === 'crRet') i.pend.ret = i.pend.ret === false ? true : false; else i.pend.grn = !i.pend.grn; save(true); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'countDraftSave': { const c = curCount(); if (!c || countLocked(c)) break; countLive(c); c.draftAt = new Date().toISOString(); save(); render(); toast('Draft saved.'); break; }
    case 'countClear': { const c = curCount(); if (!c || countLocked(c)) break;
      if (c.mode === 'emp') { if (!(await uiConfirm('Go back to entering results? This draft is removed, but the values typed from the sheets are kept so you can fix them and make the draft again.', 'Back to entry'))) { ui.pendUndo = null; break; } const x = EMP().sessions.find(k => String(k.id) === String(c.emp)); S.counts = S.counts.filter(k => k !== c); if (x) { x.status = 'entry'; delete x.countId; ui.empId = x.id; } save(); ui.view = 'empSess'; render(); window.scrollTo(0, 0); break; }
      if (!(await uiConfirm('Clear this count cycle? All values entered in this draft will be removed.', 'Clear', true))) { ui.pendUndo = null; break; } S.counts = S.counts.filter(x => x !== c); ui.countId = null; save(); ui.view = 'countStart'; render(); window.scrollTo(0, 0); break; }
    case 'countExport': ui.countExportId = v; openExport('counts'); break;
    case 'rpInc': { const p = rptPref(ui.sheet.type), m = resInc(p); m[v] = !resOk(p, v); save(true); renderSheet(); break; }
    case 'rpIncSet': { const p = rptPref(ui.sheet.type); p.inc = { Match: v === 'all', Excess: v !== 'short', Short: true, 'Not counted': v === 'all' }; save(true); renderSheet(); break; }
    case 'rpRowF': { const p = rptPref('counts'); p.rowF = v; save(true); renderSheet(); break; }
    case 'rpRow': { const o = ui.sheet.rowOff = ui.sheet.rowOff || {}; if (o[v]) delete o[v]; else o[v] = 1; renderSheet(); break; }
    case 'rpRowAll': { const ty = ui.sheet.type, p = rptPref(ty), o = ui.sheet.rowOff = ui.sheet.rowOff || {}; reportDef(ty).all.filter(r => (ty !== 'counts' && ty !== 'empResult') || resOk(p, r._res)).forEach(r => { if (v === 'on') delete o[r._k]; else o[r._k] = 1; }); renderSheet(); break; }
    case 'countExportAll': ui.countExportId = null; openExport('counts'); break;
    case 'vdCal': { const b = t.parentElement && t.parentElement.querySelector('.dthid'); if (b) openCal(b, () => {}); break; }
    case 'vdAdd': { const K = bKey(v), r = bSrc(K.src), x = r && r.V[K.k]; if (!x || !x.mfd) break; x.exp = bbDate(x.mfd, /^[dm]\d+$/.test(t.dataset.d) ? t.dataset.d : 'm' + t.dataset.d); if (ui.vdRaw) delete ui.vdRaw[K.src + '|' + K.k + '|exp']; r.done(); save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'vdMem': { const K = bKey(v), r = bSrc(K.src), x = r && r.V[K.k], m = r && batchMem(r.code, r.c).find(b => b.bno === t.dataset.d); if (!x || !m) break; x.bno = m.bno; x.mfd = m.mfd; x.exp = m.exp; if (ui.vdRaw) { delete ui.vdRaw[K.src + '|' + K.k + '|mfd']; delete ui.vdRaw[K.src + '|' + K.k + '|exp']; } r.done(); save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'bEd': { ui.bEdit = v && ui.bEdit !== v ? v : null; const y = window.scrollY; render(); window.scrollTo(0, y); break; }
    case 'bAdd': { const r = bSrc(v); if (!r) break; const first = !r.V.length, base = r.it ? r.it.physical : r.v ? r.v.cnt : ''; r.V.push({ qty: first && base !== '' && base != null ? String(base) : '', bno: '', mfd: '', exp: '' }); r.done(); ui.bEdit = v + '|' + (r.V.length - 1); save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'bDel': { const K = bKey(v), r = bSrc(K.src); if (!r || !r.V[K.k]) break; r.V.splice(K.k, 1); r.done(); if (r.it && !r.V.length) r.it.physical = ''; ui.bEdit = null; save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'ownSheet': { const c = curCount(); if (!c) break; ui.countExportId = c.id; openExport('ownSheet'); break; }
    case 'dashSh': ui.sheet = { kind: 'dash', v }; renderSheet(); break;
    case 'dashGo': { const [a1, v1] = String(v).split('|'); ui.sheet = null; renderSheet(); later(() => { const b = document.createElement('button'); b.dataset.a = a1; if (v1) b.dataset.v = v1; b.style.display = 'none'; document.body.appendChild(b); b.click(); b.remove(); }); break; }
    case 'pendShort': { const pp = rptPref('pending'); pp.lay = 'cons'; pp.pShort = true; save(true); openExport('pending'); break; }
    case 'bView': ui.sheet = { kind: 'batches' }; renderSheet(); break;
    case 'bSort': ui.bSort = v; renderSheet(); break;
    case 'bSkipExp': S.cpSkipExp = !!t.checked; save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'bCopy': { const c = curCount(); if (!c || countLocked(c)) break; let n = 0, b = 0; c.items.forEach(i => { if ((i.variants || []).length || !(i.physical === '' || i.physical == null)) return; const B = copyBatchesFor(i.code, c); if (B.length) { i.variants = B; n++; b += B.length; } }); save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } toast(n ? b + ' batch' + (b === 1 ? '' : 'es') + ' copied to ' + n + ' article' + (n === 1 ? '' : 's') + '. Enter the qty for each.' : 'Nothing to copy.'); break; }
    case 'varAdd': { const c = curCount(); if (!c || countLocked(c)) break; const it = c.items[+v]; it.variants = it.variants || []; if (!it.variants.length && it.physical !== '' && it.physical != null) it.variants.push({ qty: it.physical, mfd: '', exp: '' }); else it.variants.push({ qty: '', mfd: '', exp: '' }); syncPhysical(it); if (c.mode !== 'emp') ui.bEdit = v + '|' + (it.variants.length - 1); save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'varDel': { const c = curCount(); if (!c || countLocked(c)) break; const [a1, k] = v.split('|').map(Number); const it = c.items[a1]; it.variants.splice(k, 1); syncPhysical(it); if (!it.variants.length) it.physical = ''; ui.bEdit = null; save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'erpOpen': ui.drawer = false; ui.view = 'erp'; { const lv = erpLive(); ui.erp = { run: v || (lv ? lv.id : null), f: 'err' }; } render(); window.scrollTo(0, 0); allLoad().then(() => { if (ui.view === 'erp') render(); }); break;
    case 'erpUnpeek': ui.erp.peek = false; render(); window.scrollTo(0, 0); break;
    case 'erpHome': ui.erp = { run: null, f: 'err' }; render(); window.scrollTo(0, 0); break;
    case 'erpNew': ui.erp = { run: null, f: 'err' }; render(); window.scrollTo(0, 0); break;
    case 'rngMode': { const [ty, m] = v.split('|'); rngGet(ty).mode = m; renderSheet(); break; }
    case 'rngQ': { const [ty, k] = v.split('|'); const R = rngGet(ty); [R.from, R.to] = rngQuick(k); R.mode = 'range'; renderSheet(); break; }
    case 'erpScope': ui.erpS.scope = v; ui.erpS.last = false; render(); break;
    case 'erpMatch': ui.erpS.match = v; render(); break;
    case 'erpLastVar': { const last = ERP().runs.find(r => r.status === 'done'); if (!last) break; ui.erpS.pick = [...new Set(erpRows(last).filter(r => erpFOk('err', r)).flatMap(r => r.codes.filter(c => c !== 'No code')))]; ui.erpS.scope = 'pick'; ui.erpS.last = true; render(); break; }
    case 'erpPick2': ui.erpS.last = false; if (ui.erpS.scope !== 'pick') { ui.erpS.scope = 'pick'; ui.erpS.pick = []; } ui.sheet = { kind: 'zwAdd', q: '', by: 'both', sel: (ui.erpS.pick || []).slice(), erp: true }; render(); renderSheet(); setTimeout(() => { const i = document.querySelector('[data-zwadd]'); if (i) i.focus(); }, 60); break;
    case 'erpPdf': busy(true, 'Making the report'); setTimeout(() => { try { openExport('erp'); ui.sheet.fmt = 'pdf'; renderSheet(); } finally { busy(false); } }, 30); break;
    case 'erpXl': busy(true, 'Making the report'); setTimeout(() => { try { openExport('erp'); ui.sheet.fmt = 'xl'; renderSheet(); } finally { busy(false); } }, 30); break;
    case 'erpArt': ui.sheet = { kind: 'erpArt', key: v }; renderSheet(); break;
    case 'erpMark': { const r = erpRun(ui.erp.run); if (!r) break; r.marked = r.marked || {}; if (r.marked[v]) delete r.marked[v]; else r.marked[v] = new Date().toISOString(); save(); renderSheet(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'erpRecheck': case 'erpRecheckOne': { const r = erpRun(ui.erp.run); if (!r) break; const R = erpRows(r).filter(x => a === 'erpRecheck' ? erpFOk('err', x) : erpKey(x.name) === v), codes = [...new Set(R.flatMap(x => x.codes.filter(c => c !== 'No code')))];
      if (!codes.length) { toast('No item codes to recheck.'); break; } if (!(await uiConfirm('Recheck ' + codes.length + ' article' + (codes.length === 1 ? '' : 's') + ' now? JV downloads a fresh stock report and reads the Issue screen again.', 'Recheck'))) break;
      ui.sheet = null; renderSheet(); ui.erpS = Object.assign(ui.erpS || {}, { scope: 'pick', pick: codes, last: a === 'erpRecheck', match: r.match || 'name', for: 'rs' }); erpStart(); ui.erp = { run: ERP().runs[0].id, f: 'err' }; render(); window.scrollTo(0, 0); break; }
    case 'erpFor': ui.erpS.for = v; render(); break;
    case 'erpGo': { const f = ui.erpS || {}; if (f.scope === 'pick' && !(f.pick || []).length) { toast('Pick at least one article.'); break; } ui.sheet = { kind: 'erpStock' }; renderSheet(); break; }
    case 'erpUse': { if (!Object.keys(stockFull()).length) { toast('No stock in JV yet. Choose Update now.'); break; } ui.sheet = null; renderSheet(); erpStart(true); break; }
    case 'erpUpd': ui.sheet = null; renderSheet(); erpStart(false); break;
    case 'erpDiag': { const r = erpRun(ui.erp.run); if (!r || !r.fastDiag) { toast('No details yet.'); break; } const txt = r.fastDiag; try { navigator.clipboard && navigator.clipboard.writeText(txt).catch(() => {}); } catch (e) {}
      try { saveBlobB64(btoa(unescape(encodeURIComponent(txt))), 'JV-direct-mode-details-' + today() + '.txt', 'text/plain'); } catch (e) { toast('Copied.'); } break; }
    case 'erpF': ui.erp.f = v; ui.erp.more = false; { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'erpMore': ui.erp.more = true; { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'erpPeek': { const r = erpRun(ui.erp.run); if (r) { ui.erp.peek = true; } render(); break; }
    case 'erpRetry': { const r = erpRun(ui.erp.run); if (r) { r.err = ''; erpMgr(r); } break; }
    case 'erpResume': { const r = erpRun(ui.erp.run); if (r) { if (r.status === 'stopped') { r.status = r.rs ? 'iss' : 'rs'; if (r.rs && !r.hs) r.hs = { at: r.rs.at, items: {}, n: 0, none: true }; save(); } if (r.status === 'iss') { render(); erpIssue(r); } else erpMgr(r); } break; }
    case 'erpStop': { const r = erpRun(ui.erp.run); if (r && await uiConfirm('Stop this ERP Variance check? What is already checked stays saved.', 'Stop', true)) { r.status = 'stopped'; save(); render(); } break; }
    case 'erpExport': busy(true, 'Making the report'); setTimeout(() => { try { openExport('erp'); } finally { busy(false); } }, 30); break;
    case 'erpPick': ui.sheet = { kind: 'zwAdd', q: '', by: 'both', sel: (ui.erpS.pick || []).slice(), erp: true }; renderSheet(); setTimeout(() => { const i = document.querySelector('[data-zwadd]'); if (i) i.focus(); }, 60); break;
    case 'zwOpen': ui.drawer = false; ui.view = 'zwatch'; ui.zw = ui.zw || { f: 'above', open: null }; render(); window.scrollTo(0, 0); allLoad().then(() => { if (ui.view === 'zwatch') render(); }); break;
    case 'zwF': ui.zw.f = v; ui.zw.open = null; render(); break;
    case 'zwShowAll': ui.zw.showAll = ui.zw.showAll || {}; ui.zw.showAll[v] = !ui.zw.showAll[v]; { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'zwVegBack': S.zwVegEx = []; save(); render(); break;
    case 'zwOpenRow': ui.zw.open = ui.zw.open === v ? null : v; { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'zwHero': ui.zw.hero = ui.zw.hero === v ? null : v; { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'zwCatOn': S.zwCat = !!t.checked; save(true); { const b = document.getElementById('zwres'); if (b) b.innerHTML = zwResults(); } break;
    case 'zwCatTog': ui.zwCatOpen = ui.zwCatOpen || {}; ui.zwCatOpen[v] = t.dataset.o !== '1'; { const b = document.getElementById('zwres'); if (b) b.innerHTML = zwResults(); } break;
    case 'zwMan': ui.zw.man = !ui.zw.man; { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'zwHold': S.zwHold = !!t.checked; save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'zwSys': case 'zwPhys': case 'zwGrn': case 'zwRet': { const w = zwW(v); w.pend = w.pend || {}; const pd = w.pend;
      if (a === 'zwSys') pd.sys = pd.sys === false ? true : false; else if (a === 'zwRet') pd.ret = pd.ret === false ? true : false; else if (a === 'zwPhys') pd.phys = !pd.phys; else pd.grn = !pd.grn;
      save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'zwDel': { const r = zwRows().find(x => x.code === v); if (!r) break; if (!(await uiConfirm('Remove ' + r.name + ' from Zero-stock watch?' + (r.rule ? ' It is also taken out of the rule “' + r.rule.v + '”.' : ''), 'Remove', true))) { ui.pendUndo = null; break; }
      if (r.src === 'v') { S.zwVegEx = S.zwVegEx || []; if (!S.zwVegEx.includes(v)) S.zwVegEx.push(v); } S.zeroWatch = zwList().filter(w => w.code !== v); zwRuleList().forEach(rr => { if (zwHit(rr, v, stockFull())) { rr.ex = rr.ex || []; if (!rr.ex.includes(v)) rr.ex.push(v); } }); if (S.zwMeta) delete S.zwMeta[v]; ui.zw.open = null; ui.zw.hero = null; save(); render(); } break;
    case 'zwNeg': ui.zw.negOpen = !ui.zw.negOpen; { const y = window.scrollY; render(); window.scrollTo(0, y); } break;
    case 'zwAck': { const r = zwRows().find(x => x.code === v); if (!r) break; const w = zwW(v); if (r.acked) delete w.ack; else w.ack = { qty: r.after, fp: r.fp, at: new Date().toISOString(), by: S.me.name || '' }; save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } } break;
    case 'zwNote': { const w = zwW(v); const tx = await uiPrompt('Note for ' + itemName(v) + ' (for example: comes only for Event orders)', w.note || '', 'Save'); if (tx === null) break; w.note = tx; save(); render(); } break;
    case 'zwRulesOpen': ui.view = 'zwRules'; ui.zrOpen = null; render(); window.scrollTo(0, 0); allLoad().then(() => { if (ui.view === 'zwRules') render(); }); break;
    case 'zrT': ui.zr.t = v; { const b = document.getElementById('zrprev'); if (b) b.innerHTML = zrPreview(); document.querySelectorAll('[data-a="zrT"]').forEach(x => x.classList.toggle('on', x.dataset.v === v)); const lb = document.querySelector('[data-zr]'); if (lb && lb.parentElement && lb.parentElement.firstChild) lb.parentElement.firstChild.textContent = EMP_RULE[v]; } break;
    case 'zrSave': { const F = ui.zr, vv = String(F.v || '').trim().toUpperCase(); if (!vv) break; const AL = zwRuleAll({ t: F.t, v: vv }), off = F.off || {}; if (!AL.some(c => !off[c])) break; zwRuleList().push({ t: F.t, v: vv, ex: AL.filter(c => off[c]), at: new Date().toISOString() }); F.v = ''; F.off = {}; save(); render(); toast('Rule saved. ' + zwRuleCodes().size + ' articles watched by rules.'); break; }
    case 'zrPrev': { const F = ui.zr; F.off = F.off || {}; F.off[v] = !F.off[v]; const b = document.getElementById('zrprev'), sc = b && b.querySelector('[style*="overflow-y"]'), y = sc ? sc.scrollTop : 0; if (b) { b.innerHTML = zrPreview(); const s2 = b.querySelector('[style*="overflow-y"]'); if (s2) s2.scrollTop = y; } break; }
    case 'zrPrevAll': { const F = ui.zr; F.off = {}; if (v === 'off') zwRuleAll({ t: F.t, v: String(F.v || '').trim() }).forEach(c => F.off[c] = true); const b = document.getElementById('zrprev'); if (b) b.innerHTML = zrPreview(); break; }
    case 'zrImp': ui.sheet = { kind: 'zrImp', sel: {} }; renderSheet(); break;
    case 'zrImpPick': ui.sheet.sel[v] = ui.sheet.sel[v] === false; renderSheet(); break;
    case 'zrImpGo': { const IG = EMP().ignore || [], sel = ui.sheet.sel; let n = 0;
      IG.forEach((r, i) => { if (sel[i] === false || zwRuleList().some(z => z.t === r.t && String(z.v).toUpperCase() === String(r.v).toUpperCase())) return; zwRuleList().push({ t: r.t, v: String(r.v).trim().toUpperCase(), ex: [], at: new Date().toISOString(), from: 'ignore' }); n++; });
      ui.sheet = null; renderSheet(); save(); render(); toast(n + ' rule' + (n === 1 ? '' : 's') + ' imported. ' + zwRuleCodes().size + ' articles watched by rules.'); break; }
    case 'zrOpen': ui.zrOpen = ui.zrOpen === +v ? null : +v; render(); break;
    case 'zrItemDel': case 'zrItemBack': { const [i, ...cc] = v.split('|'), c = cc.join('|'), r = zwRuleList()[+i]; if (!r) break; r.ex = r.ex || []; if (a === 'zrItemDel') { if (!r.ex.includes(c)) r.ex.push(c); } else r.ex = r.ex.filter(x => x !== c); save(); { const y = window.scrollY; render(); window.scrollTo(0, y); } break; }
    case 'zrDel': { const r = zwRuleList()[+v]; if (!r) break; if (!(await uiConfirm('Remove the rule “' + r.v + '”? Its articles stop being watched (unless you added them one by one).', 'Remove', true))) { ui.pendUndo = null; break; } zwRuleList().splice(+v, 1); ui.zrOpen = null; save(); render(); break; }
    case 'zwExport': openExport('zwatch'); break;
    case 'zwAdd': ui.sheet = { kind: 'zwAdd', q: '', by: 'both', sel: [] }; renderSheet(); setTimeout(() => { const i = document.querySelector('[data-zwadd]'); if (i) i.focus(); }, 60); break;
    case 'zwBy': ui.sheet.by = v; ui.sheet.q = ''; renderSheet(); break;
    case 'zwAddPick': { const L = ui.sheet.sel, i = L.indexOf(v); if (i < 0) L.push(v); else L.splice(i, 1); const b = document.getElementById('zwaddres'); if (b) b.innerHTML = zwAddResults(); const sb = document.querySelector('[data-a="zwAddSave"]'); if (sb) { sb.disabled = !L.length; sb.textContent = L.length ? 'Add ' + L.length + ' article' + (L.length === 1 ? '' : 's') : 'Select articles'; } } break;
    case 'zwAddSave': if (ui.sheet && ui.sheet.erp) { ui.erpS.pick = ui.sheet.sel.slice(); ui.erpS.scope = 'pick'; ui.sheet = null; renderSheet(); render(); break; } { const L = ui.sheet.sel.filter(c => !zwList().some(w => w.code === c)); L.forEach(c => zwList().push({ code: c, name: (S.stock[c] || {}).name || '', uom: (S.stock[c] || {}).uom || '', at: new Date().toISOString(), by: S.me.name || '' }));
      ui.sheet = null; renderSheet(); save(); render(); toast(L.length + ' article' + (L.length === 1 ? '' : 's') + ' added to Zero-stock watch.'); } break;
    case 'zwToggle': { const i = zwList().findIndex(w => w.code === v); if (i >= 0) zwList().splice(i, 1); else zwList().push({ code: v, name: itemName(v), uom: itemUom(v), at: new Date().toISOString(), by: S.me.name || '' }); save(); toast(i >= 0 ? 'Removed from Zero-stock watch.' : 'Added to Zero-stock watch.'); { const b = document.getElementById('stkres'); if (b) b.innerHTML = stockResults(); } } break;
    case 'stockOpenCode': ui.view = 'stock'; ui.stk = { q: v, f: 'all', open: v }; render(); window.scrollTo(0, 0); break;
    case 'expOpen': ui.drawer = false; ui.view = 'expiry'; render(); window.scrollTo(0, 0); break;
    case 'expExport': openExport('expiry'); break;
    case 'expClear': { const [cid, idx, k] = v.split('|'); const c = (S.counts || []).find(x => String(x.id) === cid); if (c && await uiConfirm('Mark this batch as cleared (used, issued or removed)? It leaves the tracker.')) { c.items[+idx].variants[+k].cleared = true; save(); render(); } break; }
    case 'countRepick': { const c = (S.counts || []).find(x => String(x.id) === String(ui.countId)); if (c && c.items.every(i => i.physical === '' || i.physical == null)) { S.counts = S.counts.filter(x => x !== c); const n = todayCount(true); if (n) ui.countId = n.id; save(); render(); toast('New list picked.'); } break; }
    case 'tasksTog': S.uiPrefs = S.uiPrefs || {}; S.uiPrefs.tasksOpen = !S.uiPrefs.tasksOpen; writeLocal(); render(); break;
    case 'syncTap': if (S.sync.url) { ui.sheet = { kind: 'syncInfo' }; renderSheet(); } else { ui.tab = 'set'; ui.setPage = 'cloud'; ui.view = null; render(); } break;
    case 'syncUp': S.sync.retryAt = 0; syncNow(false); renderSheet(); break;
    case 'catTog': { const pp = rptPref(ui.sheet.type); pp.catOff = pp.catOff || []; const i = pp.catOff.indexOf(v); if (i < 0) pp.catOff.push(v); else pp.catOff.splice(i, 1); save(true); renderSheet(); break; }
    case 'catAll': { const pp = rptPref(ui.sheet.type); pp.catOff = v === 'on' ? [] : ARTS_CATS.map(x => x[0]); save(true); renderSheet(); break; }
    case 'pcPick': { const pp = rptPref('pending'); pp.pPick = pp.pPick || []; const i = pp.pPick.indexOf(v); if (i < 0) pp.pPick.push(v); else pp.pPick.splice(i, 1); save(true); renderSheet(); break; }
    case 'rpSet': rptPref(ui.sheet.type)[t.dataset.k] = v; save(true); renderSheet(); break;
    case 'rpTog': rptPref(ui.sheet.type)[t.dataset.k] = t.checked; save(true); if (t.dataset.k === 'dsign' && t.checked && !S.me.signImg) { ui.sheet = { kind: 'signPad', back: ui.sheet }; } renderSheet(); break;
    case 'signDraw': ui.sheet = { kind: 'signPad', back: ui.sheet && ui.sheet.kind === 'export' ? ui.sheet : null }; renderSheet(); break;
    case 'signUpload': signPick(); break;
    case 'sigClear': { const c = document.getElementById('sigPad'); if (c) { c.getContext('2d').clearRect(0, 0, c.width, c.height); c._ink = 0; } break; }
    case 'sigBack': ui.sheet = (ui.sheet && ui.sheet.back) || null; renderSheet(); render(); break;
    case 'sigSave': case 'sigUse': { let r = null;
      if (a === 'sigSave') { const c = document.getElementById('sigPad'); r = c && c._ink ? sigTrim(c) : null; if (!r) { toast('Sign inside the box first.'); break; } } else r = { img: ui.sheet.img, wh: ui.sheet.wh };
      S.me.signImg = r.img; S.me.signWH = r.wh; const bk = ui.sheet.back; if (bk && bk.kind === 'export') rptPref(bk.type).dsign = true; save();
      ui.sheet = bk || null; renderSheet(); render(); toast('Signature saved. Tick “Digitally sign my box” on any PDF to use it.'); break; }
    case 'signDel': if (!(await uiConfirm('Remove your saved signature? PDFs will show a blank signature space again.', 'Remove', true))) break; delete S.me.signImg; delete S.me.signWH; save(); render(); break;
    case 'rpCol': rptPref(ui.sheet.type).cols[t.dataset.k] = t.checked; save(true); renderSheet(); break;
    case 'rpMove': { const p = rptPref(ui.sheet.type), D = reportDef(ui.sheet.type); const keys = orderedCols(p, D).map(c => c[0]); const i = keys.indexOf(t.dataset.k), j = i + (+t.dataset.d);
      if (j >= 0 && j < keys.length) { [keys[i], keys[j]] = [keys[j], keys[i]]; p.order = keys; save(true); renderSheet(); } break; }
    case 'rpPdf': rpPdf(ui.sheet.type, v === 'print' ? 'print' : 'share'); break;
    case 'pvOpen': ui.sheet = { kind: 'pdfPrev', type: ui.sheet.type, mode: 'share', zoom: 1, back: ui.sheet }; renderSheet(); pvGestures(); pvRender(); break;
    case 'pvZoom': { const n = +v; ui.sheet.zoom = n === 0 ? 1 : (ui.sheet.zoom || 1) * (n > 0 ? 1.5 : 1 / 1.5); pvApply(true); break; }
    case 'pvBack': ui.sheet = ui.sheet.back || null; renderSheet(); break;
    case 'rpXlsx': rpXlsx(ui.sheet.type); break;
    case 'xFmt': ui.sheet.fmt = v; ui.sheet.ren = null; renderSheet(); { const sc = document.querySelector('#sheet .sheet, #sheet'); if (sc) sc.scrollTop = 0; } break;
    case 'xTog': rptPref(ui.sheet.type)[t.dataset.k] = t.checked; save(true); renderSheet(); break;
    case 'xSame': { const p = rptPref(ui.sheet.type), D = reportDef(ui.sheet.type); if (!t.checked && !p.xorder) { p.xorder = orderedCols0(p, D).map(c => c[0]); p.xcols = {}; D.cols.forEach(([k]) => { if (!colOn(p, k)) p.xcols[k] = false; }); } p.xsame = t.checked; save(true); renderSheet(); break; }
    case 'xCol': { const p = rptPref(ui.sheet.type); p.xcols = p.xcols || {}; p.xcols[t.dataset.k] = t.checked; save(true); renderSheet(); break; }
    case 'xColMv': { const p = rptPref(ui.sheet.type), D = reportDef(ui.sheet.type), keys = orderedCols0({ order: p.xorder || [] }, D).map(c => c[0]), i = keys.indexOf(t.dataset.k), j = i + (+t.dataset.d); if (i < 0 || j < 0 || j >= keys.length) break; [keys[i], keys[j]] = [keys[j], keys[i]]; p.xorder = keys; save(true); renderSheet(); break; }
    case 'xPill': { const p = rptPref(ui.sheet.type), D = reportDef(ui.sheet.type), a = xlPillsAll(ui.sheet.type, D).find(x => x.id === t.dataset.k); if (!a) break; p.xp = p.xp || {}; p.xp.off = p.xp.off || {}; p.xp.on = p.xp.on || {}; if (a.x) p.xp.on[a.id] = t.checked; else p.xp.off[a.id] = !t.checked; save(true); renderSheet(); break; }
    case 'xPillMv': { const p = rptPref(ui.sheet.type), D = reportDef(ui.sheet.type), ids = xlPillsAll(ui.sheet.type, D).map(x => x.id), i = ids.indexOf(t.dataset.k), j = i + (+t.dataset.d); if (i < 0 || j < 0 || j >= ids.length) break; [ids[i], ids[j]] = [ids[j], ids[i]]; p.xp = p.xp || {}; p.xp.order = ids; save(true); renderSheet(); break; }
    case 'xRen': ui.sheet.ren = ui.sheet.ren === t.dataset.k ? null : t.dataset.k; renderSheet(); setTimeout(() => { const i = document.getElementById('xrenin'); if (i) { i.focus(); i.select(); } }, 60); break;
    case 'xRenSave': { const p = rptPref(ui.sheet.type), k = t.dataset.k, el = document.getElementById('xrenin'), pd = document.getElementById('xrenpdf'), D = reportDef(ui.sheet.type), base = (D.cols.find(c => c[0] === k) || [])[1], n = el ? el.value.trim() : ''; p.ren = p.ren || {};
      if (!n || n === base) delete p.ren[k]; else p.ren[k] = { n, pdf: !!(pd && pd.checked) }; ui.sheet.ren = null; save(true); renderSheet(); break; }
    case 'xRenBack': { const p = rptPref(ui.sheet.type); if (p.ren) delete p.ren[t.dataset.k]; ui.sheet.ren = null; save(true); renderSheet(); break; }
    case 'xReset': { if (!(await uiConfirm('Reset the Excel title, boxes, columns and names for this report?', 'Reset'))) break; const p = rptPref(ui.sheet.type); ['xt', 'xs', 'xp', 'xsame', 'xorder', 'xcols', 'ren', 'xtot', 'xfrz', 'xflt', 'xstr'].forEach(k => delete p[k]); save(true); renderSheet(); break; }
    case 'queueToggle': S.queue = t.checked; save(true); if (ui.sheet && ui.sheet.kind === 'start') renderSheet(); else render(); break;
    case 'queuePend': S.queuePend = t.checked; save(true); if (ui.sheet && ui.sheet.kind === 'start') renderSheet(); else render(); break;
    case 'autoSubToggle': S.autoSubmit = t.checked; save(true); break;
    case 'startFill': { const s = ui.sheet; if (slipProblem(s.slip) || !validRcv(s.rcv)) break;
      if (!S.stores[s.store]) S.stores[s.store] = { rcv: s.rcv, rname: '' }; else if (!S.stores[s.store].rcv) S.stores[s.store].rcv = s.rcv;
      const ids = s.lineIds.filter(id => !s.off[id]);
      if (!ids.length) { toast('Select at least one article.'); break; }
      for (const id of ids) { if (s.qty[id] == null) continue; const q = parseFloat(s.qty[id]); const l = S.lines.find(x => x.id === id); if (!(q > 0)) { toast('Qty must be above 0 for ' + l.code); return; } l.qty = q; }
      save(true); ui.sheet = null; renderSheet(); startJob(s.store, s.slip, s.rcv, ids, s.adv ? { remark: String(s.advRemark || '').trim() } : null); break; }
    case 'stOn': if (t.checked) delete ui.sheet.off[v]; else ui.sheet.off[v] = 1; renderSheet(); break;
    case 'stAdd': { const s = ui.sheet; const code = String(s.addCode || '').trim().toUpperCase(), q = parseFloat(s.addQty);
      if (!code || !(q > 0)) { toast('Enter item code and qty.'); break; }
      const base = S.lines.find(l => l.id === s.lineIds[0]);
      const nl = { id: nid(), req: base ? base.req : s.req || 'MANUAL', store: s.store, date: base ? base.date : today(), code, qty: q, rcv: base ? base.rcv : '', slip: base ? base.slip : '', src: 'new', earlier: '', status: 'waiting', issued: [] };
      S.lines.push(nl); s.lineIds.push(nl.id); s.addCode = ''; s.addQty = ''; save(true); renderSheet(); if (!S.stock[code]) toast(code + ' is not in the stock sheet; CUIMS will check it.'); break; }
    case 'upPick': ui.upload = { kind: v }; document.getElementById('fileIn').click(); break;
    case 'uploadCancel': ui.upload = null; renderSheet(); break;
    case 'uploadOk': { const u = ui.upload; if (u && u.kind === 'stock' && u.diff && stockCount()) { const D = u.diff;
        const msg = u.stockMode === 'fresh' ? 'Replace the whole stock list with this report? ' + u.result.count + ' items · ' + D.up.length + ' qty up · ' + D.down.length + ' qty down · ' + D.fresh.length + ' new · ' + D.gone.length + ' removed (not in file).'
          : 'Update closing qty only? Linked by ' + ({ code: 'item code', name: 'exact item name', both: 'code, then exact name' }[D.linkBy || 'both']) + '. ' + (D.code.length + D.name.length) + ' items matched (' + D.code.length + ' by code, ' + D.name.length + ' by name) · ' + D.up.length + ' up · ' + D.down.length + ' down · ' + D.same.length + ' same' + (u.addNew ? ' · ' + D.fresh.length + ' new added' : ' · ' + D.fresh.length + ' new skipped') + ' · ' + D.gone.length + ' not in file kept as they are.';
        if (!(await uiConfirm(msg, u.stockMode === 'fresh' ? 'Replace stock' : 'Update closing'))) { ui.pendUndo = null; break; } }
      doImport(); break; }
    case 'regType': ui.reg.type = v; render(); break;
    case 'regItems': ui.reg.items = t.checked; break;
    case 'pdfIssue': openExport('issue'); break;
    case 'pdfReturn': openExport('ret'); break;
    case 'newManual': {
      const R = requests().filter(r => r.lines.some(l => l.status === 'waiting'));
      PICKS.manReq = { title: 'Manual slip for which request?', search: true, opts: [['__free', 'Request not in the app (free entry)', 'type everything by hand']].concat(sortBy(R, 'reqdate', r => ({ req: r.req, store: r.store, date: r.date })).map(r => [r.req, r.req + ' · ' + r.store, fmtShort(r.date) + ' · ' + r.lines.filter(l => l.status === 'waiting').length + ' pending'])), val: '',
        set: x => { if (x === '__free') { const b = document.createElement('button'); b.dataset.a = 'newManualFree'; document.body.appendChild(b); b.click(); b.remove(); } else { const b = document.createElement('button'); b.dataset.a = 'mslips'; b.dataset.v = x; document.body.appendChild(b); b.click(); b.remove(); } } };
      ui.picker = { id: 'manReq', q: '' }; renderPicker(); break; }
    case 'newManualFree': ui.form = { _new: true, req: nextReqNo(), date: today(), store: '', rcv: '', rname: '', byName: S.me.name || '', byEmp: S.me.emp || '', total: '', status: 'pending', slips: [{ slip: nextSlip(), serial: '', date: today(), time: timeNow(), count: '' }] }; ui.sheet = { kind: 'manReq' }; renderSheet(); break;
    case 'manReqEdit': { const m = (S.manReqs || {})[v]; if (!m) break; const sl = reqSlips(v).map(e => ({ id: e.id, slip: e.slip, serial: e.serial || '', date: entryDate(e), time: entryTime(e), count: String(entryCount(e, v)), byName: (e.by || {}).name || '', byEmp: (e.by || {}).emp || '' }));
      ui.form = Object.assign({ _new: false }, JSON.parse(JSON.stringify(m)), { slips: sl.length ? sl : [{ slip: nextSlip(), serial: '', date: today(), time: timeNow(), count: '' }], total: m.total ? String(m.total) : '' }); ui.sheet = { kind: 'manReq' }; renderSheet(); break; }
    case 'manReqToggle': { const m = (S.manReqs || {})[v]; if (!m) break; const to = m.status === 'done' ? 'pending' : 'done'; if (!(await uiConfirm('Mark request ' + v + ' as ' + (to === 'done' ? 'completed' : 'pending') + '?', to === 'done' ? 'Mark completed' : 'Mark pending'))) break; m.status = to; save(); render(); break; }
    case 'mrAdd': { const f = ui.form; const last = f.slips[f.slips.length - 1]; let nx = ''; const mm = last && String(last.slip).match(/^(.*?)(\d+)$/); if (mm) nx = mm[1] + String(parseInt(mm[2], 10) + 1).padStart(mm[2].length, '0'); f.slips.push({ slip: nx || nextSlip(), serial: '', date: last ? last.date : today(), time: timeNow(), count: '', byName: last && last.byName != null ? last.byName : f.byName, byEmp: last && last.byEmp != null ? last.byEmp : f.byEmp }); renderSheet(); break; }
    case 'mrDel': ui.form.slips.splice(+v, 1); renderSheet(); break;
    case 'mrSt': ui.form.status = v; renderSheet(); break;
    case 'mrRemove': { const f = ui.form; if (!(await uiConfirm('Delete manual request ' + f.req + ' and its ' + f.slips.length + ' slip(s)?', 'Delete', true))) break; undoArm('delEntry'); S.entries = S.entries.filter(e => !(e.kind === 'manual' && !e.items.length && entryHasReq(e, f.req))); delete S.manReqs[f.req]; save(); ui.sheet = null; renderSheet(); render(); break; }
    case 'mrSave': { const f = ui.form; const req = String(f.req || '').trim();
      if (!req) { toast('Enter the Request No.'); break; } if (!f.store) { toast('Choose the store.'); break; } if (f.rcv && !validRcv(f.rcv)) { toast('Issued to must be 6 digits.'); break; }
      if (f._new && (reqTaken(req) || (S.manReqs || {})[req])) { toast('Request No ' + req + ' already exists.'); break; } if (f._new) reqFree(req);
      const keep = new Set(f.slips.filter(x => x.id).map(x => String(x.id)));
      const used = allSlips(); const mine = new Set(S.entries.filter(e => keep.has(String(e.id))).map(e => String(e.slip).toUpperCase()));
      const seen = {}; let bad = '';
      f.slips.forEach((x, i) => { const sl = String(x.slip || '').trim().toUpperCase(); if (!sl) bad = bad || 'Slip ' + (i + 1) + ' needs a Slip No.'; else if (!SLIP_RE.test(sl)) bad = bad || 'Slip ' + sl + ' is not valid.'; else if (seen[sl] || (used.has(sl) && !mine.has(sl))) bad = bad || 'Slip ' + sl + ' is already used.'; seen[sl] = 1; });
      if (bad) { toast(bad); break; }
      if (!(await uiConfirm('Save request ' + req + ' with ' + f.slips.length + ' slip' + (f.slips.length > 1 ? 's' : '') + ' as ' + (f.status === 'done' ? 'Completed' : 'Pending') + '?', 'Save'))) break;
      undoArm('saveEntry');
      S.manReqs = S.manReqs || {};
      S.manReqs[req] = { req, store: f.store, date: f.date || today(), rcv: f.rcv || '', rname: f.rname || '', total: parseInt(f.total, 10) || 0, status: f.status === 'done' ? 'done' : 'pending', by: { name: f.byName || '', emp: f.byEmp || '' } };
      S.entries = S.entries.filter(e => !(e.kind === 'manual' && !e.items.length && entryHasReq(e, req)));
      f.slips.forEach(x => { const d = x.date || today(), tm = x.time || timeNow();
        S.entries.push({ id: x.id || nid(), slip: String(x.slip).trim().toUpperCase(), serial: String(x.serial || '').trim(), store: f.store, rcv: f.rcv || '', rname: f.rname || '', at: new Date(d + 'T' + tm).toISOString(), date: d, time: tm, by: { name: (x.byName != null ? x.byName : f.byName) || '', emp: (x.byEmp != null ? x.byEmp : f.byEmp) || '' }, kind: 'manual', reqs: req, count: parseInt(x.count, 10) || 0, remarks: '', items: [] }); });
      save(); ui.sheet = null; renderSheet(); render(); toast('Request ' + req + ' saved.'); break; }
    case 'newManualFreeOld': ui.form = { _new: true, kind: 'manual', slip: '', serial: '', store: '', rcv: '', rname: '', date: ui.reg.date, time: timeNow(), reqs: '', remarks: '', byName: S.me.name, byEmp: S.me.emp, items: [blankItem()] }; ui.sheet = { kind: 'entry' }; renderSheet(); break;
    case 'editEntry': { const e = S.entries.find(x => String(x.id) === v); ui.form = Object.assign(JSON.parse(JSON.stringify(e)), { date: entryDate(e), time: entryTime(e), reqs: e.reqs || [...new Set(e.items.map(i => i.req).filter(Boolean))].join(', '), byName: (e.by || {}).name || '', byEmp: (e.by || {}).emp || '' }); ui.sheet = { kind: 'entry' }; renderSheet(); break; }
    case 'saveEntry': { const f = ui.form; const items = cleanItems(f.items);
      if (!f.slip.trim() || !f.store.trim() || !validRcv(f.rcv)) { toast('Slip No, store and a 6-digit receiver are needed.'); break; }
      const clash = S.entries.find(e => e.id !== f.id && String(e.slip).toUpperCase() === f.slip.trim().toUpperCase());
      if (clash && !await uiConfirm('Slip ' + f.slip + ' is already used for ' + clash.store + '. Save anyway?')) break;
      if (!items.length) { toast('Add at least one item with code and qty.'); break; }
      const rec = { id: f.id || nid(), slip: f.slip.trim().toUpperCase(), serial: (f.serial || '').trim(), store: f.store.trim().toUpperCase(), rcv: f.rcv, rname: (f.rname || '').trim(), at: f.at || new Date(f.date + 'T' + (f.time || '00:00')).toISOString(), date: f.date, time: f.time, reqs: (f.reqs || '').trim(), remarks: (f.remarks || '').trim(), by: { name: f.byName.trim(), emp: f.byEmp.trim() }, kind: f.kind || 'manual', items };
      if (rec.rname) { S.rnames = S.rnames || {}; S.rnames[rec.rcv] = rec.rname; }
      const i = S.entries.findIndex(e => e.id === rec.id); if (i >= 0) S.entries[i] = rec; else S.entries.push(rec);
      save(); ui.sheet = null; renderSheet(); render(); toast('Entry saved.'); break; }
    case 'delEntry': if (await uiConfirm('Delete this register entry? Stock and pending are not changed.', 'Delete', true)) { S.entries = S.entries.filter(e => e.id !== ui.form.id); save(); ui.sheet = null; renderSheet(); render(); } break;
    case 'newReturn': ui.form = { mode: 'return', single: true, date: today(), groups: [], act: 0, q: '', paste: '' }; ui.sheet = { kind: 'batch' }; renderSheet(); break;
    case 'newReturnOld': ui.form = { _new: true, _autoNo: true, no: nextReturnNo(today()), against: '1111', store: '', by: '', byName: '', recvDate: today(), date: ui.reg.date, time: timeNow(), serial: '', remarks: '', ebName: S.me.name, ebEmp: S.me.emp, items: [blankItem()] }; ui.sheet = { kind: 'return' }; renderSheet(); break;
    case 'editReturn': { const r = S.returns.find(x => String(x.id) === v); ui.form = Object.assign(JSON.parse(JSON.stringify(r)), { ebName: (r.enteredBy || {}).name || '', ebEmp: (r.enteredBy || {}).emp || '' }); ui.sheet = { kind: 'return' }; renderSheet(); break; }
    case 'saveReturn': case 'saveReturnCuims': { const f = ui.form; const items = cleanItems(f.items);
      if (!f.store.trim() || !validRcv(f.by)) { toast('Store and a 6-digit "Returned by" are needed.'); break; }
      if (!items.length) { toast('Add at least one item with code and qty.'); break; }
      if (S.returns.some(x => String(x.no).toUpperCase() === String(f.no || '').trim().toUpperCase() && x.id !== f.id && !(f.id && retRoot(x) === retRoot(f)))) { toast('Return No ' + f.no + ' is already used. Next free: ' + nextReturnNo(f.recvDate || today()) + '.'); break; }
      const rec = { id: f.id || nid(), no: f.no.trim().toUpperCase(), against: (f.against || '1111').trim(), store: f.store.trim().toUpperCase(), by: f.by, byName: (f.byName || '').trim() || rcvName(f.by), date: f.date, recvDate: f.recvDate || f.date, time: f.time, serial: (f.serial || '').trim(), remarks: (f.remarks || '').trim(), enteredBy: { name: f.ebName.trim(), emp: f.ebEmp.trim() }, items }; if (f.corrOf) rec.corrOf = f.corrOf;
      if (rec.byName) { S.rnames = S.rnames || {}; S.rnames[rec.by] = rec.byName; }
      const i = S.returns.findIndex(x => x.id === rec.id); if (i >= 0) S.returns[i] = rec; else S.returns.push(rec);
      save(); ui.sheet = null; renderSheet(); render(); if (a === 'saveReturnCuims') startReturnJob(rec); else toast('Return saved.'); break; }
    case 'delReturn': if (await uiConfirm('Delete this return?', 'Delete', true)) { S.returns = S.returns.filter(x => x.id !== ui.form.id); save(); ui.sheet = null; renderSheet(); render(); } break;
    case 'rmItem': ui.ipq = {}; ui.form.items.splice(+v, 1); if (!ui.form.items.length) ui.form.items.push(blankItem()); renderSheet(); break;
    case 'addItem': ui.ipq = {}; ui.form.items.push(blankItem()); renderSheet(); break;
    case 'sType': ui.search.type = v; render(); break;
    case 'sOpen': ui.search.open = ui.search.open === v ? null : v; render(); break;
    case 'expSearch': openExport('search'); break;
    case 'expSearchOld': { const res = searchRecords(); const rows = []; res.forEach(x => x.items.forEach(i => rows.push({ Type: x.type, Date: x.date ? fmtLong(x.date) : '', Time: x.time || '', 'Slip / Return No': x.no, 'Serial No': x.serial, Store: x.store, 'Issued to / Returned by': x.who, 'Request / Against': x.reqs, 'Item code': i.code, Item: i.name || itemName(i.code), Qty: Number(i.qty), UOM: i.uom || '', 'Item remark': i.remark || '', 'Entered by': x.by.name || '', 'Emp code': x.by.emp || '' })));
      saveWb([['Search results', rows]], 'Search-' + today() + '.xlsx'); break; }
    case 'mgrToggle': S.mgr.on = t.checked; save(); render(); break;
    case 'rmStore': if (await uiConfirm('Remove ' + v + ' from your store list? Records stay.')) { delete S.stores[v]; save(); render(); } break;
    case 'addStore': { const el = document.getElementById('newStore'); const nm = (el.value || '').trim().toUpperCase(); if (!nm) break; if (!S.stores[nm]) S.stores[nm] = { rcv: '', rname: '' }; save(); render(); break; }
    case 'syncAuto': S.sync.auto = t.checked; save(true); break;
    case 'syncNow': syncNow(false); break;
    case 'restore': restoreNow(); break;
    case 'backups': ui.sheet = { kind: 'backups' }; loadBackups(); break;
    case 'openUrl': if (N) N.openUrl(v); else window.open(v); break;
    case 'bkSave': { const note = ui.sheet.note || ''; await syncNow(false, 'manual', note); ui.sheet.note = ''; loadBackups(); break; }
    case 'bkRestore': { if (!await uiConfirm('Replace ALL data on this phone with this backup? (Tip: save a backup of the current data first.)')) break;
      try { const j = await apiGet('action=get&id=' + encodeURIComponent(v)); const url = S.sync.url, B = JSON.parse(j.backup), full = B._stockAll; delete B._stockAll; S = Object.assign(blank(), B); S.sync.url = url; if (full && typeof full === 'object') { ALL = full; for (const c in S.stock) ALL[c] = S.stock[c]; ALL_WS = S.stock; await allSave(); stockRebuild(); } else { ALL = null; ALL_P = null; allLoad(); } save(true); ui.sheet = null; renderSheet(); render(); toast('Backup restored.'); } catch (e) { toast('Restore failed: ' + e.message); } break; }
    case 'bkKeep': try { await apiPost({ action: 'meta', id: v, keep: t.dataset.k === '1' }); loadBackups(); } catch (e) { toast('Failed: ' + e.message); } break;
    case 'bkDel': if (await uiConfirm('Delete this backup copy from Drive?', 'Delete', true)) { try { await apiPost({ action: 'delete', id: v }); loadBackups(); } catch (e) { toast('Failed: ' + e.message); } } break;
    case 'bkNote': { const b = (ui.sheet.items || []).find(x => x.id === v); ui.sheet.editing = v; ui.sheet.rename = b ? b.note : ''; renderSheet(); break; }
    case 'bkNoteCancel': ui.sheet.editing = null; renderSheet(); break;
    case 'bkNoteSave': try { await apiPost({ action: 'meta', id: v, note: ui.sheet.rename || '' }); ui.sheet.editing = null; loadBackups(); } catch (e) { toast('Failed: ' + e.message); } break;
    case 'expRequests': openExport('requests'); break;
    case 'expEntries': openExport('entries'); break;
    case 'expItems': openExport('items'); break;
    case 'expStock': openExport('stock'); break;
    case 'expReturns': openExport('returns'); break;
    case 'expAll': saveWb([['Requests register', rowsRequests()], ['Request lines', rowsAllLines()], ['Entries log', rowsEntries()], ['Entry items', rowsItems()], ['Pending', rowsPending()], ['Returns', rowsReturns()], ['Stock now', rowsStock()]], 'JV-Stock-Issue-backup-' + today() + '.xlsx'); break;
    case 'lockToggle': if (N) { N.setLock(t.checked); INFO.lock = t.checked; toast(t.checked ? 'Lock on. Fingerprint or PIN needed when opening.' : 'Lock off.'); } break;
    case 'checkUpdate': checkUpdate(true); break;
    case 'installUpdate': if (S.updateInfo && S.updateInfo.url && N) N.installUpdate(S.updateInfo.url); break;
    case 'mode': if (N && INFO.mode !== v) { if (await uiConfirm(v === 'bundled' ? 'Use the built-in screens from the installed APK? (rollback)' : 'Use the latest screens from GitHub?')) N.setMode(v); } break;
    case 'wipe': if (await uiConfirm('Delete ALL requests, entries, returns, stock and settings on this phone?') && await uiConfirm('Really delete everything? Back up first if unsure.')) { const url = S.sync.url; S = blank(); S.sync.url = url; save(true); render(); toast('All data cleared.'); } break;
  }
  } finally { if (_busy) setTimeout(() => loader(false), /CUIMS/.test(_busy) ? 1400 : 0); }
});

document.addEventListener('input', ev => {
  const el = ev.target;
  if (el.dataset.in === 'slip' || el.dataset.in === 'rcv') { const k = focusKey(el); ui.sheet[el.dataset.in] = el.dataset.in === 'slip' ? el.value.trim().toUpperCase() : el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); renderSheet(); refocus(k); return; }
  if (el.dataset.in === 'erpQ') { ui.erp.q = el.value; ui.erp.more = false; const k = focusKey(el); clearTimeout(ui.eqT); ui.eqT = setTimeout(() => { const y = window.scrollY; render(); window.scrollTo(0, y); refocus(k); }, 220); return; }
  if (el.dataset.in === 'q') { ui.search.q = el.value; srch('q', () => { const box = document.getElementById('sres'); if (box) box.innerHTML = sResults(searchRecords()); }); return; }
  if (el.dataset.pkq) { ui.picker.q = el.value; const box = document.querySelector('#picker .pklist'); if (box) box.innerHTML = pickList(); return; }
  if (el.dataset.bk) { ui.sheet[el.dataset.bk] = el.value; return; }
  if (el.dataset.cr) { const [w, k] = el.dataset.cr.split('|'); ui.cred = ui.cred || {}; ui.cred[w] = ui.cred[w] || {}; ui.cred[w][k] = el.value; return; }
  if (el.dataset.corr != null) { ui.form.rows[+el.dataset.corr].final = el.value; return; }
  if (el.dataset.twg) { const g = (S.twGroups || []).find(x => x.id === el.dataset.twg); if (g) { g.label = el.value; save(); const pv = document.getElementById('twAllPrev'); if (pv) pv.innerHTML = twAllPrevHtml(); const n = el.closest('.twg') && el.closest('.twg').querySelector('.note:last-child'); if (n) n.innerHTML = g.members.length > 1 && g.label.trim() ? esc(andJoin(g.members.slice().sort(byStore).map(twNick))) + ' → <b>' + esc(g.label.trim()) + '</b>' : 'Give a name and tap at least 2 towers.'; } return; }
  if (el.dataset.twnick) { S.twNick = S.twNick || {}; const v2 = el.value.trim(); if (v2) S.twNick[el.dataset.twnick] = v2; else delete S.twNick[el.dataset.twnick]; save(); const pv = document.getElementById('twAllPrev'); if (pv) pv.innerHTML = twAllPrevHtml(); return; }
  if (el.dataset.nrr != null) { ui.form.items[+el.dataset.nrr].remark = el.value; return; }
  if (el.dataset.btr) { const [g, i2] = el.dataset.btr.split('|').map(Number); ui.form.groups[g].items[i2].remark = el.value; return; }
  if (el.dataset.strm) { const l = S.lines.find(x => String(x.id) === String(el.dataset.strm)); if (l) { l.irem = el.value; save(true); } return; }
  if (el.dataset.ipq) { const k = el.dataset.ipq; ui.ipq = ui.ipq || {}; ui.ipq[k] = el.value; const b = document.getElementById(ipId(k)); if (b) b.innerHTML = ipList(k, el.value); return; }
  if (el.dataset.ahq) { ui.sheet.q = el.value; ui.sheet.code = ''; const b = document.getElementById(ipId('ah')); if (b) b.innerHTML = ipList('ah', el.value); return; }
  if (el.dataset.raiq) { ui.sheet.q = el.value; const b = document.getElementById('raiRes'); if (b) b.innerHTML = raiResults(el.value); return; }
  if (el.dataset.raiqty) { ui.sheet.qty = el.value; const n = document.getElementById('raiQN'), q = parseFloat(el.value); if (n) { const e = (S.entries || []).find(x => String(x.id) === String(ui.sheet.pick.eid)), x = raiIssues(ui.sheet.pick.code).find(y => e && y.e.id === e.id), left = x ? x.qty - x.back : 0; n.style.color = el.value && (!(q > 0) || q > left + 1e-9) ? '#B4233F' : ''; } return; }
  if (el.dataset.raitxt) { ui.sheet.txt = el.value; return; }
  if (el.dataset.raino) { ui.sheet.no = el.value; return; }
  if (el.dataset.raidate) { ui.sheet.date = el.value; return; }
  if (el.dataset.ahd) { ui.sheet.f[el.dataset.ahd] = el.value; renderSheet(); return; }
  if (el.dataset.rcvq) { ui.sheet.q = el.value; ui.sheet.sel = {}; ui.sheet.done = ''; const F = rcvFind(el.value), b = document.getElementById('rcvRes'); if (b) b.innerHTML = rcvResHtml(F, F.k ? rcvName(F.k) : '', ui.sheet.sel, ui.sheet); return; }
  if (el.dataset.rcvto) { ui.sheet.to = el.value; const F = rcvFind(ui.sheet.q), to = normRcv(el.value), tn = to ? rcvName(to) : '', n = document.getElementById('rcvToN'), g = document.querySelector('[data-a="rcvGo"]');
    if (n) n.innerHTML = el.value ? (to ? (to === F.k ? '<span style="color:#B4233F">Same as the current receiver.</span>' : esc(rcvLabel(to)) + (tn ? ' · <b>' + esc(tn) + '</b>' : ' · name not known yet')) : '<span style="color:#B4233F">GA = 6 digits, E code = up to 5 digits.</span>') : '';
    if (g) { const L = F.pend.filter(r => ui.sheet.sel[r.req] !== false); g.disabled = !(L.length && to && to !== F.k); g.textContent = 'Replace ' + rcvLabel(F.k) + ' → ' + (to ? rcvLabel(to) : '…'); } return; }
  if (el.dataset.caq) { ui.caq = el.value; const c = curCount(), b = document.getElementById('cares'); if (b) b.innerHTML = caResults(new Set((c ? c.items : []).map(i => i.code)), new Set(S.countList || []), String(ui.caq || '').trim().toUpperCase().split(/\s+/).filter(Boolean)); return; }
  if (el.dataset.rcorr != null) { ui.form.rows[+el.dataset.rcorr].final = el.value; return; }
  if (el.dataset.rcadd) { ui.form[el.dataset.rcadd === 'code' ? 'addCode' : 'addQty'] = el.value; return; }
  if (el.dataset.cadd) { ui.form[el.dataset.cadd === 'code' ? 'addCode' : 'addQty'] = el.value; return; }
  if (el.dataset.cons) { ui.cons[el.dataset.cons] = el.value; render(); return; }
  if (el.dataset.pdfall) { S.pdfStore = el.value; S.me.storeName = el.value; Object.keys(REPORTS).filter(t => REPORTS[t].pdf).forEach(t => { rptPref(t).sub = el.value; }); EMP().store = el.value; save(true); return; }
  if (el.dataset.pdfhead) { const t = el.dataset.pdfhead; rptPref(t).title = el.value; if (t === 'empSheet' || t === 'empResult') { EMP().title = el.value; } save(true); return; }
  if (el.dataset.crp != null || el.dataset.crg != null || el.dataset.crn != null) { const c = curCount(); if (!c || countLocked(c)) return; const idx = +(el.dataset.crp != null ? el.dataset.crp : el.dataset.crg != null ? el.dataset.crg : el.dataset.crn), i = c.items[idx]; if (!i) return;
    i.pend = i.pend || {}; if (el.dataset.crp != null) i.pend.physQty = el.value; else if (el.dataset.crg != null) i.pend.grnQty = el.value; else i.rem = el.value; save(true);
    return; }
  if (el.dataset.emp) { const E = EMP(), k = el.dataset.emp; E[k] = el.value; if (k === 'title' || k === 'store') ['empSheet', 'empResult'].forEach(t => { const pp = rptPref(t); pp[k === 'title' ? 'title' : 'sub'] = el.value; }); save(true); if (k === 'per') { clearTimeout(ui.kT); ui.kT = setTimeout(() => { const y = window.scrollY, f = focusKey(el); render(); window.scrollTo(0, y); refocus(f); }, 500); } return; }
  if (el.dataset.empnew) { ui.empNew = ui.empNew || {}; ui.empNew[el.dataset.empnew] = el.value; return; }
  if (el.dataset.ign) { ui.ign.v = el.value; clearTimeout(ui.kT); ui.kT = setTimeout(() => { const b = document.getElementById('ignprev'); if (b) b.innerHTML = ignPreview(); }, 150); return; }
  if (el.dataset.lateq) { if (ui.sheet) ui.sheet.q = el.value; return; }
  if (el.dataset.empc) { const x = empCur(); if (!x) return; const parts = el.dataset.empc.split('|'), pi = +parts[0], f = parts[parts.length - 1], code = parts.slice(1, -1).join('|'); const q = x.people[pi]; q.vals[code] = q.vals[code] || {}; q.vals[code][f] = el.value; if (f === 'cnt' && q.cp && q.cp[code]) { delete q.cp[code]; el.classList.remove('cpin'); } save(true); return; }
  if (el.dataset.empv) { const x = empCur(); if (!x) return; const [pi, f] = el.dataset.empv.split('|'); x.people[+pi][f] = el.value; save(true); return; }
  if (el.dataset.zr) { ui.zr.v = el.value; ui.zr.off = {}; const b = document.getElementById('zrprev'); if (b) b.innerHTML = zrPreview(); return; }
  if (el.dataset.zwp != null || el.dataset.zwg != null) { const c = el.dataset.zwp != null ? el.dataset.zwp : el.dataset.zwg, w = zwW(c); w.pend = w.pend || {}; if (el.dataset.zwp != null) w.pend.physQty = el.value; else w.pend.grnQty = el.value; save(true); return; }
  if (el.dataset.zw) { ui.zw.q = el.value; clearTimeout(ui.kT); ui.kT = setTimeout(() => { const b = document.getElementById('zwres'); if (b) b.innerHTML = zwResults(); }, 120); return; }
  if (el.dataset.zwadd) { ui.sheet.q = el.value; srch('zw', () => { const b = document.getElementById('zwaddres'); if (b) b.innerHTML = sOne(ui.sheet.q) ? SHINT : zwAddResults(); }); return; }
  if (el.dataset.stk) { ui.stk.q = el.value; srch('stk', () => { const b = document.getElementById('stkres'); if (b) b.innerHTML = sOne(ui.stk.q) ? SHINT : stockResults(); }); return; }
  if (el.dataset.retno) { ui.form._autoNo = false; ui.form.no = el.value.toUpperCase(); const sp = el.parentNode.querySelector('.rcvname'); if (sp) { const d = S.returns.some(x => String(x.no).toUpperCase() === el.value.trim().toUpperCase() && x.id !== ui.form.id); sp.className = 'rcvname ' + (d ? 'new' : 'ok'); sp.textContent = d ? 'Already used. Next free: ' + nextReturnNo(ui.form.recvDate || today()) : RET_RE.test(el.value.trim()) ? 'Free to use' : 'Format R-DDMM-NN'; } return; }
  if (el.dataset.f === 'recvDate' && ui.sheet && ui.sheet.kind === 'return') { ui.form.recvDate = el.value; renderSheet(); return; }
  if (el.dataset.clq) { ui.clq = el.value; clearTimeout(ui.clT); ui.clT = setTimeout(() => { const b = document.getElementById('clres'); if (b) b.innerHTML = clResults(); }, 120); return; }
  if (el.dataset.cperday) { S.countPerDay = el.value ? Math.max(1, parseInt(el.value, 10) || 0) : 0; save(true); return; }
  if (el.dataset.lk) { const k = el.dataset.lk, f = ui.form; f[k] = el.value; if (k === 'rFrom' || k === 'rTo') { f.map = {}; if (k === 'rFrom' && f.rTo < f.rFrom) f.rTo = f.rFrom; f.cFrom = f.rFrom; f.cTo = addDays(f.rTo, 1); } if (k === 'cFrom' && f.cTo < f.cFrom) f.cTo = f.cFrom; renderSheet(); return; }
  if (el.dataset.lks) { ui.form.map = ui.form.map || {}; ui.form.map[el.dataset.lks] = el.value; const b = document.querySelector('[data-a="lkRead"]'); if (b) { const n = Object.values(ui.form.map).join(',').split(/[^\d]+/).filter(x => /^\d{3,9}$/.test(x)).length; b.disabled = !n; b.textContent = 'Read ' + n + ' serial' + (n === 1 ? '' : 's') + ' on CUIMS'; } return; }
  if (el.dataset.rbf) { ui.form[el.dataset.rbf] = el.value; if (el.dataset.rbf === 'recvDate') renderSheet(); return; }
  if (el.dataset.rb) { const [g, k] = el.dataset.rb.split('|'); ui.form.groups[+g][k] = k === 'by' ? el.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : el.value; return; }
  if (el.dataset.rbr) { const [g, r, k] = el.dataset.rbr.split('|'); ui.form.groups[+g].rows[+r][k] = k === 'code' ? el.value.toUpperCase() : el.value;
    if (k === 'code') { const c = el.value.trim().toUpperCase(), sp = el.parentNode.querySelector('.rbname'); if (sp) sp.textContent = c ? (S.stock[c] ? itemName(c) + ' · ' + itemUom(c) : 'code not in stock list') : ''; } return; }
  if (el.dataset.mg) { const k = el.dataset.mg; ui.mg[k] = el.value; ui.mg.sel = {}; if (k === 'q') { srch('mg', () => { const b = document.getElementById('mgres'); if (b) b.innerHTML = mgResults(); }); } else render(); return; }
  if (el.dataset.hdate) { if (el.value) { ui.homeDate = el.value === today() ? null : el.value; const y = window.scrollY; render(); window.scrollTo(0, y); } return; }
  if (el.dataset.artsday) { ui.arts.dayPick = el.value || today(); ui.arts.sel = {}; render(); return; }
  if (el.dataset.arts) { ui.arts.q = el.value; srch('arts', () => { const b = document.getElementById('artsres'); if (b) b.innerHTML = artsResults(); }); return; }
  if (el.dataset.asc) { autoStockCfg()[el.dataset.asc] = el.value.trim(); save(true); return; }
  if (el.dataset.mr) { const k = el.dataset.mr; ui.form[k] = k === 'rcv' ? el.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : el.value; return; }
  if (el.dataset.ms) { const [i, k] = el.dataset.ms.split('|'); ui.form.slips[+i][k] = k === 'slip' ? el.value.toUpperCase() : el.value; return; }
  if (el.dataset.tk) { ui.newTask = el.value; return; }
  if (el.dataset.nr) { const k = el.dataset.nr; ui.form[k] = k === 'rcv' ? el.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : el.value;
    if (k === 'store') { const d = (S.stores[el.value] || {}).rcv; if (d && !ui.form.rcv) ui.form.rcv = d; }
    if (k === 'q') { srch('nr', () => { const box = document.getElementById('nrhits'); if (box) box.innerHTML = sOne(ui.form.q) ? SHINT : nrHits(); }); return; }
    if (k === 'req') ui.form._reqEdited = true;
    if (k === 'date' && !ui.form._reqEdited) { ui.form.req = nextReqNo(ui.form.date); const fk = focusKey(el); renderSheet(); refocus(fk); return; }
    if (k === 'req' || k === 'slip') { const fk = focusKey(el); renderSheet(); refocus(fk); } return; }
  if (el.dataset.bt) { const k = el.dataset.bt; ui.form[k] = el.value; if (k === 'date') { renderSheet(); return; } if (k === 'q') { srch('bt', () => { const box = document.getElementById('bthits'); if (box) box.innerHTML = sOne(ui.form.q) ? SHINT : batchHits(ui.form.act); }); } return; }
  if (el.dataset.bg) { const [gi, k] = el.dataset.bg.split('|'); if (k === 'req') ui.form.groups[+gi]._auto = false; ui.form.groups[+gi][k] = k === 'rcv' ? el.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : k === 'slip' ? el.value.toUpperCase() : el.value; return; }
  if (el.dataset.bq) { const [gi, ii] = el.dataset.bq.split('|').map(Number); ui.form.groups[gi].items[ii].qty = el.value; return; }
  if (el.dataset.nrq != null) { ui.form.items[+el.dataset.nrq].qty = el.value; const b = document.querySelector('[data-a=nrSave]'); if (b) { const f = ui.form; b.disabled = !(f.store && f.req && f.items.length && f.items.every(x => parseFloat(x.qty) > 0)); } return; }
  if (el.dataset.vdt) { const key = el.dataset.vdt, K = bKey(key), f = K.f, r = bSrc(K.src), v = r && r.V[K.k]; if (!v) return;
    const s0 = el.value.replace(/\D/g, '').slice(0, 8), fm = dtFmt(s0); if (el.value !== fm) el.value = fm; ui.vdRaw = ui.vdRaw || {}; ui.vdRaw[key] = fm;
    const iso = (s0.length === 6 || s0.length === 8) ? dtParse(s0, f === 'exp') : '';
    if (iso) { v[f] = iso; r.done(); save(true); delete ui.vdRaw[key]; if (s0.length === 6) { later(() => { const y = window.scrollY; render(); window.scrollTo(0, y); const nx = document.querySelector('[data-vdt="' + K.src + '|' + K.k + '|exp"]'); if (f === 'mfd' && nx && !nx.value) nx.focus(); }); return; } }
    else if (!s0) { v[f] = ''; r.done(); save(true); }
    const hb = document.getElementById('vdh-' + key.replace(/\|/g, '-').replace(/:/g, '_')); if (hb) hb.innerHTML = vdHint(key, f, iso); return; }
  if (el.dataset.bv) { const K = bKey(el.dataset.bv), r = bSrc(K.src), v = r && r.V[K.k]; if (!v) return;
    if (el.type === 'date') { v[K.f] = el.value; if (ui.vdRaw) delete ui.vdRaw[el.dataset.bv]; }
    else { v[K.f] = el.value; if (K.f === 'bno' && !v.mfd && !v.exp) { const m = batchMem(r.code, r.c).find(b => b.bno === String(el.value).trim().toUpperCase()); if (m) { v.mfd = m.mfd; v.exp = m.exp; toast('Dates filled from your earlier count'); } } }
    r.done(); save(true); return; }
  if (el.dataset.var) { const c = curCount(); if (c && !countLocked(c)) { const [a1, k, f] = el.dataset.var.split('|'); const it = c.items[+a1], v = it.variants[+k]; v[f] = el.value; if (ui.vdRaw) delete ui.vdRaw[el.dataset.var]; if (f === 'bno' && !v.mfd && !v.exp) { const m = batchMem(it.code, c).find(b => b.bno === String(el.value).trim().toUpperCase()); if (m) { v.mfd = m.mfd; v.exp = m.exp; toast('Dates filled from your earlier count'); } } syncPhysical(it); save(true); } return; }
  if (el.dataset.expdays) { const n = parseInt(el.value, 10); if (n > 0) { S.expiryDays = n; save(true); } return; }
  if (el.dataset.cx) { countExcl()[el.dataset.cx] = el.value.split(',').map(x => x.trim()).filter(Boolean); save(true); return; }
  if (el.dataset.cnt != null) { const c = (S.counts || []).find(x => String(x.id) === String(ui.countId)); if (c && !countLocked(c)) { c.items[+el.dataset.cnt].physical = el.value; save(true); } return; }
  if (el.dataset.rp) { rptPref(ui.sheet.type)[el.dataset.rp] = el.value; save(true); if (el.tagName === 'SELECT') renderSheet(); return; }
  if (el.dataset.crop) { ui.sheet.zoom = parseFloat(el.value); const im = document.querySelector('#cropBox img'); if (im) { const V = 280, c = ui.sheet, base = Math.max(V / c.img.width, V / c.img.height) * c.zoom, dw = c.img.width * base, dh = c.img.height * base; im.style.width = dw + 'px'; im.style.height = dh + 'px'; im.style.left = ((V - dw) / 2 + c.x) + 'px'; im.style.top = ((V - dh) / 2 + c.y) + 'px'; } return; }
  if (el.dataset.url) { ui[el.dataset.url === 'emp' ? 'urlEmp' : 'urlMgr'] = el.value.trim(); return; }
  if (el.dataset.adv) { ui.sheet.advRemark = el.value; return; }
  if (el.dataset.stq) { ui.sheet.qty[el.dataset.stq] = el.value; return; }
  if (el.dataset.stadd) { ui.sheet[el.dataset.stadd === 'code' ? 'addCode' : 'addQty'] = el.value; return; }
  if (el.dataset.f) { ui.form[el.dataset.f] = el.value; return; }
  if (el.dataset.br) { const [i, f] = el.dataset.br.split('|'); ui.form.rows[+i][f] = f === 'slip' ? el.value.trim().toUpperCase() : f === 'rcv' ? el.value.toUpperCase().replace(/[^A-Z0-9]/g, '') : el.value; return; }
  if (el.dataset.bulkstart) { ui.form.start = el.value; return; }
  if (el.dataset.bulkdate) { ui.form.allDate = el.value; return; }
  if (el.dataset.it) { const [i, f] = el.dataset.it.split('|'); ui.form.items[+i][f] = el.value; return; }
});
document.addEventListener('change', async ev => {
  const el = ev.target;
  if (el.dataset && el.dataset.vdt) { const key = el.dataset.vdt, K = bKey(key), r = bSrc(K.src), v = r && r.V[K.k], s0 = el.value.replace(/\D/g, ''); if (v && s0.length === 4) { const iso = dtParse(s0, K.f === 'exp'); if (iso) { v[K.f] = iso; delete ui.vdRaw[key]; r.done(); save(true); } } const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  if (ui.locked && (el.dataset.set || el.dataset.storeRcv || el.dataset.storeName)) { render(); askUnlock(); return; }
  if (el.id === 'empPhotoIn') {
    const f = el.files[0]; el.value = ''; const x = empCur(), pi = ui.empPhotoFor; if (!f || !x || pi == null || !x.people[pi]) return;
    loader(true, 'Saving the sheet photo');
    const img = new Image(), fr = new FileReader();
    fr.onload = () => { img.onload = () => { try {
      const M = 2000, k = Math.min(1, M / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/jpeg', 0.85), id = 'e' + Date.now() + Math.floor(Math.random() * 1000);
      let ok = false; if (N && N.paperSave) ok = N.paperSave(id, url.split(',')[1]);
      if (!ok) { S.paperImg = S.paperImg || {}; S.paperImg[id] = url; }
      PAPER_MEM[id] = url; x.people[pi].photos.push({ id, at: new Date().toISOString() }); save(); render();
    } finally { loader(false); } }; img.onerror = () => { loader(false); toast('Could not read this image.'); }; img.src = fr.result; };
    fr.readAsDataURL(f); return;
  }
  if (el.id === 'paperIn') {
    const f = el.files[0]; el.value = ''; const req = ui.paperFor; if (!f || !req) return;
    loader(true, 'Saving the paper photo');
    const img = new Image(), fr = new FileReader();
    fr.onload = () => { img.onload = () => { try {
      const M = 2000, k = Math.min(1, M / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/jpeg', 0.85), id = 'p' + Date.now() + Math.floor(Math.random() * 1000);
      let ok = false; if (N && N.paperSave) ok = N.paperSave(id, url.split(',')[1]);
      if (!ok) { S.paperImg = S.paperImg || {}; S.paperImg[id] = url; }
      PAPER_MEM[id] = url; S.paper = S.paper || {}; (S.paper[req] = S.paper[req] || []).push({ id, at: new Date().toISOString(), by: S.me.name || '' });
      save(); render(); if (ui.paperBack) { ui.sheet = ui.paperBack; ui.paperBack = null; renderSheet(); } setTimeout(() => syncPhotos(true), 1200);
    } finally { loader(false); } }; img.onerror = () => { loader(false); toast('Could not read this image.'); }; img.src = fr.result; };
    fr.readAsDataURL(f); return;
  }
  if (el.id === 'photoIn') {
    const f = el.files[0]; el.value = ''; if (!f) return;
    const img = new Image(); const fr = new FileReader();
    fr.onload = () => { img.onload = () => { ui.sheet = { kind: 'crop', img, src: fr.result, zoom: 1, x: 0, y: 0 }; renderSheet(); }; img.src = fr.result; };
    fr.readAsDataURL(f); return;
  }
  if (el.id === 'fileIn') {
    loader(true, 'Reading your file');
    const f = el.files[0]; el.value = ''; if (!f || !ui.upload) { loader(false); return; }
    if (!window.XLSX) { loader(false); ui.upload.error = 'Excel tools not loaded yet. Check internet and try again.'; renderSheet(); return; }
    try {
      const wb = await readWorkbook(f); ui.upload.wb = wb;
      const r = ui.upload.kind === 'stock' ? parseStock(wb) : parseRequests(wb, ui.upload.kind);
      if (r.error) ui.upload.error = r.error; else ui.upload.result = r;
    } catch (e) { ui.upload.error = 'Could not read this file. Use .xlsx or .csv.'; }
    loader(false); renderSheet(); return;
  }
  if (el.dataset.sort) { ui.sort[el.dataset.sort] = el.value; render(); return; }
  if (el.dataset.rp) { later(() => renderSheet()); return; }
  if (el.dataset.ms && el.dataset.ms.endsWith('|count')) { later(() => { const k = focusKey(document.activeElement); renderSheet(); refocus(k); }); return; }
  if (el.dataset.bq || el.dataset.bg || el.dataset.corr != null || el.dataset.rcorr != null) { later(() => { const k = focusKey(document.activeElement); renderSheet(); refocus(k); }); return; }
  if (el.dataset.zwp != null || el.dataset.zwg != null) { const y = window.scrollY; render(); window.scrollTo(0, y); return; }
  if (el.dataset.cnt != null || el.dataset.crp != null || el.dataset.crg != null || el.dataset.var || el.dataset.bv || el.dataset.expdays) { later(() => { const k = focusKey(document.activeElement), y = window.scrollY; render(); window.scrollTo(0, y); refocus(k); }); return; }
  if (el.dataset.rng) { const [ty, k] = el.dataset.rng.split('|'); const R = rngGet(ty); R[k] = el.value || today(); rngGet(ty); renderSheet(); return; }
  if (el.dataset.flt) { const [k, key] = el.dataset.flt.split('|'); const f = fltGet(k); f[key] = el.value; if ((k === 'done' || k === 'reg') && !f.rd && !f.id) f.id = today(); if (k === 'reg' && key === 'id' && el.value) ui.reg.date = el.value; render(); if (ui.sheet && ui.sheet.kind === 'export') renderSheet(); return; }
  if (el.dataset.in === 'sRd') { ui.search.rd = el.value; render(); return; }
  if (el.dataset.in === 'doneDate') { ui.doneDate = el.value || today(); render(); return; }
  if (el.dataset.in === 'regDate') { ui.reg.date = el.value || today(); render(); if (ui.sheet && ui.sheet.kind === 'export') renderSheet(); return; }
  if (el.dataset.in === 'sFrom') { ui.search.from = el.value; render(); return; }
  if (el.dataset.in === 'sTo') { ui.search.to = el.value; render(); return; }
  if (el.dataset.in === 'sStore') { ui.search.store = el.value; render(); return; }
  if (el.dataset.set) { const [o, k] = el.dataset.set.split('.'); S[o][k] = el.value.trim(); save(true); return; }
  if (el.dataset.storeRcv) { const s = el.dataset.storeRcv; S.stores[s].rcv = el.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); save(); later(() => { const k = focusKey(document.activeElement); render(); refocus(k); }); return; }
  if (el.dataset.storeName) { const s = el.dataset.storeName; S.stores[s].rname = el.value.trim(); S.rnames = S.rnames || {}; if (S.stores[s].rcv) S.rnames[S.stores[s].rcv] = el.value.trim(); save(); return; }
  if (el.dataset.it && el.dataset.it.endsWith('|code')) { const i = +el.dataset.it.split('|')[0]; fillItemMeta(ui.form.items[i]); later(() => { const k = focusKey(document.activeElement); renderSheet(); refocus(k); }); return; }
  if (el.dataset.f === 'rcv' || el.dataset.f === 'by') { const nm = rname(el.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); const key = el.dataset.f === 'rcv' ? 'rname' : 'byName'; if (nm && !ui.form[key]) { ui.form[key] = nm; later(() => { const k = focusKey(document.activeElement); renderSheet(); refocus(k); }); } }
});

function doImport() {
  const u = ui.upload, r = u.result;
  if (u.kind === 'stock' && u.diff && u.stockMode === 'update' && stockCount()) {
    const F = stockFull(), D = u.diff; D.code.concat(D.name).forEach(x => { if (F[x.code]) { F[x.code].qty = x.to; if (F[x.code].raw == null && (u.result.stock[x.fileCode] || {}).raw != null && x.how === 'code') F[x.code].raw = u.result.stock[x.fileCode].raw; } if (S.stockEdits) delete S.stockEdits[x.code]; });
    if (u.addNew) D.fresh.forEach(x => { if (!/^#NOCODE/.test(x.code)) F[x.code] = Object.assign({}, x.v); });
    if (allOn()) { stockRebuild(); allSave(); }
    S.stockAt = new Date().toISOString(); S.stockSrc = u.auto ? 'auto' : 'file';
    S.stockLog = (S.stockLog || []).concat([{ at: S.stockAt, src: S.stockSrc, mode: 'update', n: D.code.length + D.name.length, up: D.up.length, down: D.down.length, added: u.addNew ? D.fresh.length : 0, by: S.me.name || '' }]).slice(-60);
    save(); ui.upload = null; ui.sheet = null; renderSheet(); render(); toast('Closing updated for ' + (D.code.length + D.name.length) + ' items' + (u.addNew && D.fresh.length ? ', ' + D.fresh.length + ' added' : '') + '. Everything re-planned.'); return; }
  if (u.kind === 'stock' && r.noCode) { toast('This report has no Item Codes, so it cannot replace your stock.'); return; }
  if (u.kind === 'stock') { if (ALL_OK && !S.testMode) { ALL = r.stock; S.stock = r.stock; ALL_WS = r.stock; stockRebuild(); allSave(); } else S.stock = r.stock; S.stockEdits = {}; S.stockAt = new Date().toISOString(); S.stockSrc = u.auto ? 'auto' : 'file'; S.stockLog = (S.stockLog || []).concat([{ at: S.stockAt, src: S.stockSrc, n: r.count, by: S.me.name || '' }]).slice(-60); save(); toast('Stock replaced: ' + r.count + ' items. Everything re-planned.'); }
  else {
    r.rows.forEach(x => {
      S.lines.push({ fromFile: true, id: nid(), req: x.req, store: x.store, date: x.date, code: x.code, qty: x.qty, rcv: x.rcv, slip: x.slip || '', src: x.src, earlier: x.earlier || '', status: 'waiting', issued: [] });
      if (!S.stores[x.store]) S.stores[x.store] = { rcv: '', rname: '' };
    });
    save(); toast(r.rows.length + ' articles imported.');
  }
  ui.upload = null; ui.sheet = null; renderSheet(); render();
}

/* ---------------- start ---------------- */
render();
setTimeout(() => { stockBoot().catch(() => {}); }, 300);
setTimeout(() => { const b = document.getElementById('boot'); if (b) { b.style.transition = 'opacity .35s'; b.style.opacity = '0'; setTimeout(() => b.remove(), 400); } try { if (N && N.appReady) N.appReady(); } catch (e) {} }, 650);
if (S.sync.url && S.sync.auto && (S.sync.dirty || !S.sync.at)) setTimeout(() => syncNow(true), 5000);
if (Date.now() - (S.lastUpdateCheck || 0) > 12 * 3600e3) setTimeout(() => checkUpdate(false), 3000);

document.addEventListener('input', ev => { const d = ev.target && ev.target.dataset; if (!d) return; if (d.nr === 'remark' || d.f === 'remark' || (d.bg && d.bg.endsWith('|remark')) || d.nr === 'date' || d.f === 'date') consRefresh(); });
