/* JV StoreOps – 36.5 additions: identity, report layout A, pending filters, report style settings */
'use strict';
window.XV = window.XV || {}; window.XS = window.XS || {}; window.XA = window.XA || {};

/* ---------- identity (one-time) ---------- */
(function idMig() {
  try {
    if (!S.mig365) {
      S.me = S.me || {};
      S.me.name = 'Jatin Lumba'; S.me.emp = 'GA601253'; S.me.desig = 'Senior Store Executive';
      if (!S.me.storeName) S.me.storeName = 'Ration Store';
      S.me.org = S.me.org || 'Chandigarh University'; S.me.mobile = S.me.mobile || '+91 62837 43093';
      S.mig365 = 1; save(true);
    }
    S.rs = Object.assign({ role: 'Prepared & reported by', wm: true, desig: true, emp: true, meBox: false }, S.rs || {});
  } catch (e) {}
})();
function rsRole() { return (window.PDFROLE || (S.rs && S.rs.role) || 'Prepared & reported by'); }
function meLine2() { const a = []; if (S.rs.desig && S.me.desig) a.push(S.me.desig); if (S.rs.emp && S.me.emp) a.push(S.me.emp); return a.join(' · '); }

/* ---------- Layout A for every PDF ---------- */
const A_INK = [26, 24, 40], A_GOLD = [232, 163, 61], A_GR = [107, 111, 118], A_TOPS = [[26, 24, 40], [43, 182, 115], [224, 36, 94], [232, 163, 61]];
cleanHead = function (doc, title, sub, when, storeRight) {
  const W = doc.internal.pageSize.getWidth(); doc._jvTitle = title;
  const bw = 66, bx = W - 12 - bw;
  doc.setTextColor(...A_INK); doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
  const tl = doc.splitTextToSize(String(title || ''), bx - 16); doc.text(tl[0] || '', 12, 13.5);
  const line = [storeRight || sub, when ? mdy(when) + (hrs(when) ? ' · ' + hrs(when) : '') : ''].filter(Boolean).join(' · ');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.6); doc.setTextColor(...A_GR); doc.text(doc.splitTextToSize(line, bx - 16)[0] || '', 12, 19.5);
  doc.setFillColor(...A_GOLD); doc.rect(bx, 7, 0.9, 15, 'F');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...A_GR); doc.text(rsRole(), bx + 3, 10.6);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...A_INK); doc.text(S.me.name || '', bx + 3, 15.6);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.2); doc.setTextColor(...A_GR); doc.text(doc.splitTextToSize(meLine2(), bw - 4)[0] || '', bx + 3, 20.2);
  doc.setDrawColor(...A_INK); doc.setLineWidth(0.6); doc.line(12, 25, W - 12, 25);
  return 25;
};
cleanTiles = function (doc, y, chips, colors) {
  const W = doc.internal.pageSize.getWidth(), n = Math.max(1, chips.length), tw = Math.min(46, (W - 24 - (n - 1) * 4) / n); let x = 12;
  chips.forEach(([k, v], i) => {
    doc.setFillColor(247, 246, 251); doc.roundedRect(x, y, tw, 13.5, 2, 2, 'F');
    doc.setFillColor(...A_TOPS[i % 4]); doc.rect(x + 1, y, tw - 2, 0.9, 'F');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.2); doc.setTextColor(...A_GR); doc.text(String(k), x + 3.5, y + 5.2);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.setTextColor(...((colors || {})[k] || A_INK)); doc.text(String(v), x + 3.5, y + 11);
    x += tw + 4; });
  return y + 19;
};
pdfHead = function (doc, title, sub, chips) { const y = cleanHead(doc, title, sub); return (chips && chips.length) ? cleanTiles(doc, y + 4, chips) : y + 6; };
cleanFoot = function () {};
pdfFoot = function () {};
const _signBoxes = signBoxes;
signBoxes = function (doc, y, boxes, pen) {
  let b = (boxes || []).filter(x => !(x && !x[4] && !S.rs.meBox && x[1] && x[1] === S.me.name));
  b = b.map(x => x && x[0] === 'Manager' ? ['Store Manager'].concat(x.slice(1)) : x);
  if (!b.length) return y; return _signBoxes(doc, y, b, pen);
};
pdfSign = function (doc, showMe, showMgr, sig) {
  if (showMe === undefined) showMe = true; if (showMgr === undefined) showMgr = S.mgr.on;
  const H = doc.internal.pageSize.getHeight(); let y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : 40) + 10;
  const boxes = []; if (showMe && sig) boxes.push(meBox('Reported by', '', sig)); if (showMgr) boxes.push(mgrBox(''));
  if (!boxes.length) return; if (y + 30 > H - 13) { doc.addPage(); y = 20; } signBoxes(doc, y, boxes, true);
};
function stampA(doc, name) {
  try {
    if (doc._jvStamped) return; doc._jvStamped = 1;
    const n = doc.getNumberOfPages(), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), fn = String(name || doc._jvTitle || '').replace(/\.pdf$/i, '');
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      if (S.rs.wm && doc._jvWm !== false && S.me.name) { try { if (doc.GState) doc.setGState(new doc.GState({ opacity: 0.06 })); } catch (e) {}
        doc.setTextColor(26, 24, 40); doc.setFont('helvetica', 'bold'); doc.setFontSize(30);
        doc.text((S.me.name + ' · ' + (S.me.emp || '')).toUpperCase(), W / 2, H / 2, { align: 'center', angle: 28 });
        try { if (doc.GState) doc.setGState(new doc.GState({ opacity: 1 })); } catch (e) {} }
      doc.setFillColor(26, 24, 40); doc.rect(0, H - 7, W, 7, 'F');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.8); doc.setTextColor(201, 197, 218);
      doc.text('Page ' + i + ' of ' + n, W - 12, H - 2.6, { align: 'right' }); void fn;
    }
  } catch (e) {}
}
const _pdfSave = pdfSave;
pdfSave = function (doc, name) { stampA(doc, name); return _pdfSave(doc, name); };

/* ---------- Pending articles: more filters ---------- */
function artsX() { ui.arts = ui.arts || { q: '', store: '', st: 'all', sel: {}, day: 'all' }; ui.arts.x = ui.arts.x || { per: 'all', from: '', to: '', stores: [], cats: [], age: 0, sts: [], sort: '' }; return ui.arts.x; }
function artsXActive() { const X = artsX(); return (X.per !== 'all' ? 1 : 0) + (X.stores.length ? 1 : 0) + (X.cats.length ? 1 : 0) + (X.age ? 1 : 0) + (X.sts.length ? 1 : 0) + (X.sort ? 1 : 0); }
function artsPer() { const X = artsX(), d = new Date(); d.setHours(12); const off = k => { const x = new Date(d); x.setDate(d.getDate() + k); return isoOf(x); };
  if (X.per === '7d') return [off(-6), today()]; if (X.per === 'month') return [today().slice(0, 8) + '01', today()]; if (X.per === 'range' && X.from) return [X.from, X.to || X.from]; return null; }
window.artsXFilter = function (L) {
  const X = artsX(); if (!artsXActive()) return null;
  const pr = artsPer(); if (pr) L = L.filter(x => x.l.date >= pr[0] && x.l.date <= pr[1]);
  if (X.stores.length) L = L.filter(x => X.stores.includes(x.l.store));
  if (X.cats.length) L = L.filter(x => X.cats.includes(itemCat(x.l.code)));
  if (X.age) L = L.filter(x => days(x.l.date) >= X.age);
  if (X.sts.length) L = L.filter(x => X.sts.some(s => s === 'ready' ? x.k === 'issue' : s === 'short' ? (x.k === 'short' || x.k === 'missing') : s === 'hold' ? x.k === 'hold' : s === 'part' ? S.lines.some(y => y.req === x.l.req && y.status === 'issued') : false));
  const so = X.sort;
  if (so === 'short') return L.sort((a, b) => ((S.stock[b.l.code] ? b.l.qty - S.stock[b.l.code].qty : b.l.qty) - (S.stock[a.l.code] ? a.l.qty - S.stock[a.l.code].qty : a.l.qty)));
  if (so === 'old') return L.sort((a, b) => String(a.l.date).localeCompare(String(b.l.date)));
  if (so === 'qty') return L.sort((a, b) => b.l.qty - a.l.qty);
  if (so === 'az') return L.sort((a, b) => String(itemName(a.l.code)).localeCompare(String(itemName(b.l.code))));
  return sortBy(L, getSort('arts'), x => ({ req: x.l.req, store: x.l.store, date: x.l.date, ready: x.k === 'issue' ? 1 : 0, size: x.l.qty }));
};
const PER_L = { all: 'All days', '7d': 'Last 7 days', month: 'This month', range: 'Date range' }, STS_L = { ready: 'Ready', short: 'Short', part: 'Part issued', hold: 'On hold' }, SORT_L = { short: 'Most short first', old: 'Oldest first', qty: 'Most qty first', az: 'A–Z' };
window.artsXHtml = function () {
  const X = artsX(), n = artsXActive(), ch = [];
  if (X.per !== 'all') ch.push(['per', X.per === 'range' ? (X.from ? fmtShort(X.from) : '') + ' – ' + (X.to ? fmtShort(X.to) : '') : PER_L[X.per]]);
  if (X.sts.length) ch.push(['sts', X.sts.map(s => STS_L[s]).join(', ')]);
  if (X.stores.length) ch.push(['stores', X.stores.length === 1 ? X.stores[0] : X.stores.length + ' stores']);
  if (X.cats.length) ch.push(['cats', X.cats.length === 1 ? (ARTS_CATS.find(c => c[0] === X.cats[0]) || [, ''])[1] : X.cats.length + ' sections']);
  if (X.age) ch.push(['age', 'Pending ' + X.age + '+ days']); if (X.sort) ch.push(['sort', SORT_L[X.sort]]);
  return '<div class="row" style="gap:8px;margin:6px 0"><button class="btn sm" data-a="axOpen">' + ico('plus', 14) + ' More filters' + (n ? ' · ' + n : '') + '</button>' + (n ? '<button class="lnk" data-a="axReset">Reset</button>' : '') + '</div>' +
    (ch.length ? '<div class="fchips" style="flex-wrap:wrap;margin-bottom:6px">' + ch.map(([k, l]) => '<button class="chip on" data-a="axDrop" data-v="' + k + '">' + esc(l) + ' ×</button>').join('') + '</div>' : '');
};
XS.artsF = function () {
  const X = artsX(), stores = [...new Set(S.lines.filter(l => l.status === 'waiting').map(l => l.store))].sort(byStore);
  const chip = (grp, k, l, on) => '<button class="chip' + (on ? ' on' : '') + '" data-a="axT" data-v="' + grp + '|' + esc(k) + '">' + esc(l) + '</button>';
  let h = '<div class="row"><h2>Filters</h2><button class="btn sm ghost" data-a="closeSheet">Done</button></div>';
  h += '<div class="sect">Date</div><div class="fchips" style="flex-wrap:wrap">' + Object.entries(PER_L).map(([k, l]) => chip('per', k, l, X.per === k)).join('') + '</div>';
  if (X.per === 'range') h += '<div class="grid2"><label class="f">From<input type="date" data-ax="from" value="' + esc(X.from) + '"></label><label class="f">To<input type="date" data-ax="to" value="' + esc(X.to) + '"></label></div>';
  h += '<div class="sect">Status</div><div class="fchips" style="flex-wrap:wrap">' + Object.entries(STS_L).map(([k, l]) => chip('sts', k, l, X.sts.includes(k))).join('') + '</div>';
  h += '<div class="sect">Pending for</div><div class="fchips" style="flex-wrap:wrap">' + [[0, 'Any'], [1, '1+ days'], [3, '3+ days'], [7, '7+ days']].map(([k, l]) => chip('age', k, l, X.age === k)).join('') + '</div>';
  h += '<div class="sect">Sections</div><div class="fchips" style="flex-wrap:wrap">' + ARTS_CATS.map(c => chip('cats', c[0], c[1], X.cats.includes(c[0]))).join('') + '</div>';
  h += '<div class="sect">Stores</div><div class="fchips" style="flex-wrap:wrap">' + stores.map(s => chip('stores', s, s, X.stores.includes(s))).join('') + '</div>';
  h += '<div class="sect">Sort</div><div class="fchips" style="flex-wrap:wrap">' + chip('sort', '', 'Default', !X.sort) + Object.entries(SORT_L).map(([k, l]) => chip('sort', k, l, X.sort === k)).join('') + '</div>';
  h += '<div class="note" style="margin-top:8px">' + artsList().length + ' articles match. The PDF / Excel download uses these filters.</div>';
  return h;
};
XA.axOpen = () => { ui.sheet = { kind: 'artsF' }; renderSheet(); };
XA.axReset = () => { ui.arts.x = null; artsX(); render(); };
XA.axDrop = v => { const X = artsX(); if (v === 'per') X.per = 'all'; else if (v === 'age') X.age = 0; else if (v === 'sort') X.sort = ''; else X[v] = []; render(); };
XA.axT = v => { const X = artsX(), [g, k] = v.split('|');
  if (g === 'per') X.per = k; else if (g === 'age') X.age = Number(k); else if (g === 'sort') X.sort = k;
  else { const a = X[g], i = a.indexOf(k); if (i < 0) a.push(k); else a.splice(i, 1); }
  renderSheet(); render(); };
document.addEventListener('change', ev => { const renderSheet = () => setTimeout(window.renderSheet, 0), render = () => setTimeout(window.render, 0); const d = ev.target && ev.target.dataset; if (!d || !d.ax) return; artsX()[d.ax] = ev.target.value; renderSheet(); render(); });

/* ---------- Drawer + Report style settings ---------- */
window.XD = function (item) {
  return item('xsOpen', 'Report style & my details', 'Name, role words, watermark, logo', '<path d="M4 20h16M6 16l9-9 3 3-9 9H6z"/>');
};
XA.xsOpen = () => { ui.drawer = false; try { renderDrawer(); } catch (e) {} ui.sheet = { kind: 'rstyle' }; renderSheet(); };
XS.rstyle = function () {
  const R = S.rs, f = (k, l, v, ph) => '<label class="f">' + l + '<input type="text" data-me="' + k + '" value="' + esc(v || '') + '" placeholder="' + esc(ph || '') + '"></label>';
  const chip = (k, l, on) => '<button class="chip' + (on ? ' on' : '') + '" data-a="rsT" data-v="' + k + '">' + l + '</button>';
  let h = '<div class="row"><h2>Report style</h2><button class="btn sm ghost" data-a="closeSheet">Done</button></div><div class="note">Used on every PDF and Excel the app makes.</div>';
  h += '<div class="sect">My details</div>' + f('name', 'Name', S.me.name) + '<div class="grid2">' + f('emp', 'Emp code', S.me.emp) + f('desig', 'Designation', S.me.desig) + '</div><div class="grid2">' + f('storeName', 'Store', S.me.storeName) + f('mobile', 'Mobile', S.me.mobile) + '</div>';
  h += '<div class="sect">Words next to my name</div><div class="fchips" style="flex-wrap:wrap">' + ['Prepared & reported by', 'Counted, prepared & reported by', 'Checked & reported by', 'Reported by'].map(r => '<button class="chip' + (R.role === r ? ' on' : '') + '" data-a="rsRole" data-v="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div>';
  h += '<div class="sect">Show</div><div class="fchips" style="flex-wrap:wrap">' + chip('desig', 'Designation', R.desig) + chip('emp', 'Emp code', R.emp) + chip('wm', 'Watermark', R.wm) + chip('meBox', 'My signature box too', R.meBox) + '</div>';
  h += '<div class="card pad" style="margin-top:10px;border-left:3px solid #E8A33D"><div class="note">' + esc(R.role) + '</div><b>' + esc(S.me.name) + '</b><div class="note">' + esc(meLine2()) + '</div></div>';
  return h;
};
XA.rsRole = v => { S.rs.role = v; save(); renderSheet(); };
XA.rsT = v => { S.rs[v] = !S.rs[v]; save(); renderSheet(); };
document.addEventListener('change', ev => { const renderSheet = () => setTimeout(window.renderSheet, 0), render = () => setTimeout(window.render, 0); const d = ev.target && ev.target.dataset; if (!d || !d.me) return; S.me[d.me] = ev.target.value.trim(); save(); renderSheet(); });

/* ---------- safety: save all app data to the phone as one file ---------- */
(function () { const prev = window.XD; window.XD = function (item) { return (prev ? prev(item) : '') + item('dataToPhone', 'Save all data to phone', 'One file in Downloads, for safe keeping', '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'); }; })();
XA.dataToPhone = () => { try { const t = JSON.stringify(S), b64 = btoa(unescape(encodeURIComponent(t))); saveBlobB64(b64, 'JV-StoreOps-data-' + today() + '-' + hrs(new Date().toISOString()).replace(/\D/g, '') + '.json', 'application/json'); toast('Saved to Downloads (' + Math.round(t.length / 1024) + ' KB).'); } catch (e) { toast('Could not save: ' + e.message); } };

/* ---------- DM Sans in every PDF (falls back to Helvetica if anything fails) ---------- */
(function () {
  const _pdfDoc = pdfDoc;
  pdfDoc = function (landscape) {
    const doc = _pdfDoc(landscape); if (!doc) return doc;
    try { if (doc.autoTable && !doc._jvAT) { const at = doc.autoTable.bind(doc); doc._jvAT = 1;
      doc.autoTable = function (o) { try { o = Object.assign({}, o); o.styles = Object.assign({ overflow: 'linebreak' }, o.styles || {}, { overflow: 'linebreak' });
        const kw = o.keepWidths; delete o.keepWidths; if (o.columnStyles && !kw) { const cs = {}; Object.keys(o.columnStyles).forEach(k => { const c = Object.assign({}, o.columnStyles[k]); if (typeof c.cellWidth === 'number' && c.cellWidth > 18) { delete c.cellWidth; } cs[k] = c; }); o.columnStyles = cs; } } catch (e) {} return at(o); }; } } catch (e) {}
    if (!window.JV_PDF_FONT || (S.rs && S.rs.pdfFont === 'helvetica')) return doc;
    try {
      doc.addFileToVFS('DMSans-Regular.ttf', JV_PDF_FONT.regular); doc.addFont('DMSans-Regular.ttf', 'DMSans', 'normal');
      doc.addFileToVFS('DMSans-Bold.ttf', JV_PDF_FONT.bold); doc.addFont('DMSans-Bold.ttf', 'DMSans', 'bold');
      const set = doc.setFont.bind(doc); set('DMSans', 'normal'); doc.getTextWidth('Test 123');
      doc.setFont = function (name, style) { const st = /bold/i.test(String(style || '') + String(name || '')) ? 'bold' : 'normal'; return set(/courier|symbol|zapf/i.test(name || '') ? name : 'DMSans', st); };
      return doc;
    } catch (e) { try { doc.setFont('helvetica', 'normal'); } catch (x) {} return doc; }
  };
})();
