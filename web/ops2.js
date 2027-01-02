/* JV StoreOps 36.6 – four daily tasks: reports (daily, parts, month closing), send centre with approval,
   wastage + gate pass automation, manager approval, expiry tracker. Layout A comes from ops.js. */
'use strict';
const T4 = {
  hv: { name: 'High Value Articles Cycle Count', file: 'HV-Cycle-Count', role: 'Counted, prepared & reported by', ic: 'done' },
  oa: { name: 'Other Articles Daily Cycle Count', file: 'Other-Articles-Cycle-Count', role: 'Prepared & reported by', ic: 'emp' },
  ws: { name: 'Wastage Tracking', file: 'Wastage-Tracking', role: 'Prepared & reported by', ic: 'gate' },
  ex: { name: 'High Value Articles Expiry Tracker', file: 'HV-Expiry-Tracker', role: 'Checked & reported by', ic: 'alert' }
};
const GP_URL = 'https://staff2027.cuchd.in/RgpNrgpLC', GP_APPR = 'https://staff2027.cuchd.in/RgpNrgpApprovalLC';
function R2() {
  S.r2 = S.r2 || {}; const R = S.r2;
  ['pick', 'to', 'cc', 'role', 'boxes', 'exAct', 'sent'].forEach(k => R[k] = R[k] || {});
  R.wsRng = R.wsRng || [200, 300]; R.log = R.log || [];
  R.exWords = R.exWords || { exp: 'Remove from stock and record', d15: 'Issue first', d45: 'Plan usage', safe: '' };
  R.mgrEmp = R.mgrEmp || 'GA600020';
  S.ws = S.ws || []; S.ppl = S.ppl || {}; S.takers = S.takers || []; return R;
}
const r1 = n => Math.round((Number(n) || 0) * 1000) / 1000, nmb = v => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
const fmtN = n => Number(r1(n)).toLocaleString('en-IN', { maximumFractionDigits: 3 });
const sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fmtN(Math.abs(n));
const addD = (iso, k) => { const p = P(iso), d = new Date(p.y, p.m - 1, p.d + k); return isoOf(d); };
const lastDay = ym => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const monName = ym => { const [y, m] = ym.split('-').map(Number); return MON[m - 1] + ' ' + y; };

/* ---------- periods ---------- */
function perOf(kind, a, b) {
  a = a || today(); const ym = a.slice(0, 7), [y, m] = ym.split('-').map(Number), L = lastDay(ym);
  if (kind === 'day') return { kind, from: a, to: a, label: fmtLong(a), subj: fmtLong(a), file: a };
  if (kind === 'p1' || kind === 'p2' || kind === 'p3') { const s = kind === 'p1' ? 1 : kind === 'p2' ? 11 : 21, e = kind === 'p1' ? 10 : kind === 'p2' ? 20 : L;
    const lab = MON[m - 1] + ' ' + pad(s) + '–' + pad(e) + ', ' + y; return { kind, from: ym + '-' + pad(s), to: ym + '-' + pad(e), label: lab, subj: lab, file: ym + '-' + pad(s) + '-to-' + pad(e) }; }
  if (kind === 'month') return { kind, from: ym + '-01', to: ym + '-' + pad(L), label: 'Month Closing · ' + monName(ym), subj: 'Month Closing ' + monName(ym), file: 'Closing_' + ym };
  b = b && b >= a ? b : a; const lab = fmtLong(a) + ' – ' + fmtLong(b); return { kind: 'range', from: a, to: b, label: lab, subj: lab, file: a + '-to-' + b };
}
function perDates(p) { const out = []; let d = p.from; while (d <= p.to && out.length < 62) { out.push(d); d = addD(d, 1); } return out; }
function partOf(iso) { const d = P(iso).d; return d <= 10 ? 'p1' : d <= 20 ? 'p2' : 'p3'; }

/* ---------- data ---------- */
function doneCounts(emp, d) { return (S.counts || []).filter(c => c.status === 'done' && (emp ? c.mode === 'emp' : c.mode !== 'emp') && c.date === d); }
function hvDay(d) { const L = doneCounts(false, d); if (!L.length) return null; const pk = R2().pick[d]; return L.find(c => String(c.id) === String(pk)) || L.slice().sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || '')))[0]; }
function oaDay(d) { return doneCounts(true, d); }
function sessOf(c) { return (EMP().sessions.find(k => String(k.id) === String(c.emp)) || { people: [] }); }
/* ---------- report designs (one place): page, header, tiles, table columns, sign boxes ---------- */
const COLS = {
  hv: [['code', 'Item code', 'n'], ['name', 'Item', 'w'], ['uom', 'UOM', 'n'], ['sys', 'System stock', 'r'], ['exp', 'Expected', 'r'], ['phys', 'Counted', 'r'], ['diff', 'Difference', 'r'], ['res', 'Result', 'n'], ['rem', 'Remarks', 'w'], ['bat', 'Batches', 'w']],
  ws: [['gp', 'Gate pass no.', 'n'], ['csr', 'Copy / Sr no.', 'n'], ['mess', 'Mess · representative', 'w'], ['taker', 'Taken by · vehicle · mobile', 'w'], ['inout', 'In / Out', 'n'], ['gross', 'Gross KG', 'r'], ['drum', 'Drum KG', 'r'], ['net', 'Net KG', 'r']],
  ex: [['code', 'Item code', 'n'], ['name', 'Item', 'w'], ['bno', 'Batch no', 'n'], ['qty', 'Qty', 'r'], ['exp', 'Expiry', 'n'], ['left', 'Days left', 'r'], ['status', 'Status', 'n'], ['act', 'Action', 'w']]
};
COLS.oa = COLS.hv.concat([['by', 'Counted by', 'w']]);
const COL_OFF = { rem: 1, bat: 1, by: 1 };
const SORTS = { hv: [['list', 'My list order'], ['code', 'Item code'], ['name', 'Item name'], ['diff', 'Biggest difference']], oa: [['list', 'Count order'], ['code', 'Item code'], ['name', 'Item name'], ['diff', 'Biggest difference']], ws: [['sr', 'Sr no.'], ['gp', 'Gate pass'], ['mess', 'Mess']], ex: [['exp', 'Expiry date'], ['name', 'Item name']] };
function DZ(t) { S.dz = S.dz || {}; const d = S.dz[t] = S.dz[t] || {}; const def = { orient: 'auto', size: 'n', wm: true, title: '', sub: ['store', 'date'], desig: true, tiles: null, sort: SORTS[t][0][0], wrap: true, total: t === 'ws', signs: { mgr: true, me: false, custom: [] } };
  Object.keys(def).forEach(k => { if (d[k] === undefined) d[k] = JSON.parse(JSON.stringify(def[k])); });
  if (!d.cols) d.cols = COLS[t].map(([k, l]) => ({ k, on: !COL_OFF[k], label: l }));
  COLS[t].forEach(([k, l]) => { if (!d.cols.some(c => c.k === k)) d.cols.push({ k, on: false, label: l }); });
  return d; }
const FS = { s: 7, n: 8.2, l: 9.6 };
function cRows(c) {
  return (c.items || []).filter(i => i.physical !== '' && i.physical != null && !isNaN(parseFloat(i.physical))).map(i => {
    const df = diffOf(i, c), ph = parseFloat(i.physical);
    return { code: i.code, name: i.name || itemName(i.code), uom: i.uom || '', sysStock: r1(Number(i.system) || 0), sys: r1(ph - df), phys: r1(ph), diff: df, ok: df === 0, by: i.by || 0, c,
      rem: i.remark || i.rem || '', bat: (i.variants || []).filter(v => v && (v.qty || v.exp)).map(v => [v.qty, v.mfd ? fmtShort(v.mfd) : '', v.exp ? fmtShort(v.exp) : ''].filter(Boolean).join(' · ')).join('\n') }; });
}
function dayRows(t, d) { if (t === 'hv') { const c = hvDay(d); return c ? cRows(c) : []; } return oaDay(d).flatMap(cRows); }
function stat(rows) { const n = rows.length, m = rows.filter(r => r.ok).length; return { n, m, mm: n - m, acc: n ? Math.round(m / n * 1000) / 10 : 0, ex: rows.filter(r => r.diff > 0).length, sh: rows.filter(r => r.diff < 0).length }; }
function wsIn(p) { return R2() && S.ws.filter(w => w.date >= p.from && w.date <= p.to && !w.void).sort((a, b) => (a.date + pad(a.sr || 0)).localeCompare(b.date + pad(b.sr || 0))); }
function wsNet(w) { return r1(nmb(w.gross) - nmb(w.drum)); }
function exBand(left) { return left < 0 ? 'exp' : left <= 15 ? 'd15' : left <= 45 ? 'd45' : 'safe'; }
const EXB = { exp: 'Expired', d15: 'Within 15 days', d45: '16–45 days', safe: 'Safe' };
function exRows(asOf) {
  const R = R2(); return expiryRows().map(r => { const left = Math.round((new Date(r.exp + 'T00:00:00') - new Date(asOf + 'T00:00:00')) / 864e5), b = exBand(left);
    return Object.assign({}, r, { left, band: b, act: R.exAct[r.code + '|' + r.exp + '|' + (r.bno || '')] || R.exWords[b] || '' }); });
}
function tileDefs(t, p) {
  if (t === 'ws') { const L = wsIn(p), by = {}; L.forEach(w => by[w.mess] = (by[w.mess] || 0) + wsNet(w)); const big = Object.entries(by).sort((a, b) => b[1] - a[1])[0];
    return [['Gate passes', L.length], ['Gross KG', fmtN(L.reduce((s, w) => s + nmb(w.gross), 0))], ['Empty drums KG', fmtN(L.reduce((s, w) => s + nmb(w.drum), 0))], ['Net wastage KG', fmtN(L.reduce((s, w) => s + wsNet(w), 0))], ['Messes', Object.keys(by).length], ['Biggest mess', big ? big[0] : '–']]; }
  if (t === 'ex') { const L = exRows(p.to); const c = k => L.filter(r => r.band === k).length; return [['Expired', c('exp')], ['Within 15 days', c('d15')], ['16–45 days', c('d45')], ['Safe', c('safe')], ['Batches', L.length]]; }
  const D = perDates(p), all = D.flatMap(d => dayRows(t, d)), s = stat(all), dc = D.filter(d => dayRows(t, d).length).length;
  if (p.kind === 'day') return [['Articles counted', s.n], ['Matched', s.m], ['Mismatch', s.mm], ['Inventory accuracy', s.acc + '%'], ['Excess', s.ex], ['Short', s.sh]];
  return [['Days counted', dc], ['Checks', s.n], ['Matched', s.m], ['Mismatch', s.mm], ['Inventory accuracy', s.acc + '%'], ['Excess', s.ex], ['Short', s.sh]];
}
function summary(t, p, keys) { const all = tileDefs(t, p), pick = keys || DZ(t).tiles; if (!pick || !pick.length) return all.slice(0, p.kind === 'day' || t === 'ws' || t === 'ex' ? 4 : 5);
  return pick.map(k => all.find(x => x[0] === k)).filter(Boolean).slice(0, 5); }
const TILEC = { Matched: [43, 182, 115], Mismatch: [224, 36, 94], Expired: [224, 36, 94], 'Within 15 days': [214, 120, 20], Short: [224, 36, 94], Excess: [41, 84, 191] };

/* ---------- PDF ---------- */
const GRN = [232, 247, 238], RED = [253, 232, 238], AMB = [255, 243, 222];
function tbl(doc, y, head, body, o) {
  o = o || {}; const fs = FS[doc._jvSize || 'n'];
  doc.autoTable(Object.assign({}, TSTYLE, { startY: y, head: [head], body, margin: { left: 12, right: 12, top: 14, bottom: 14 }, theme: 'plain',
    headStyles: Object.assign({}, TSTYLE.headStyles, { fillColor: [26, 24, 40], fontSize: fs }), alternateRowStyles: { fillColor: [249, 248, 252] } }, o, { styles: Object.assign({}, TSTYLE.styles, { fontSize: fs, overflow: 'linebreak' }, o.styles || {}, { fontSize: (o.styles && o.styles.fontSize) ? Math.min(o.styles.fontSize, fs) : fs }) }));
  return doc.lastAutoTable.finalY;
}
function boxesFor(t, p, extra) {
  const g = DZ(t).signs, L = (extra || []).slice();
  (g.custom || []).forEach(n => { if (n && n.trim()) L.push([n.trim(), '', '', '']); });
  if (g.me) L.push(meBox('Reported by', '')); if (g.mgr && S.mgr && S.mgr.name) L.push(mgrBox(''));
  return L;
}
function signAt(doc, t, p, extra) { const L = boxesFor(t, p, extra); if (!L.length) return; const H = doc.internal.pageSize.getHeight(); let y = doc.lastAutoTable ? doc.lastAutoTable.finalY + 10 : 60; if (y + 30 > H - 12) { doc.addPage(); y = 18; } signBoxes(doc, y, L, true); }
function lockedAt(t, p) { if (t === 'hv' && p.kind === 'day') { const c = hvDay(p.from); return c ? c.doneAt || c.date : ''; } return ''; }
function subLine(t, p, extra) { const d = DZ(t), out = [], wd = iso => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(iso + 'T00:00:00').getDay()];
  (d.sub || []).forEach(k => { if (k === 'store') out.push(S.me.storeName || 'Ration Store'); if (k === 'date') out.push(p.label); if (k === 'weekday' && p.kind === 'day') out.push(wd(p.from)); if (k === 'made') out.push('made ' + hrs(new Date().toISOString())); if (k === 'locked') { const l = lockedAt(t, p); if (l) out.push('locked ' + hrs(l)); } });
  if (extra) out.push(extra); return out.join(' · '); }
function headA(doc, t, p, sub, title, tiles) {
  const d = DZ(t); window.PDFROLE = (R2().role[t]) || T4[t].role; const keep = [S.rs.desig, S.rs.emp]; if (!d.desig) { S.rs.desig = false; S.rs.emp = false; }
  let y; try { y = cleanHead(doc, title || d.title || T4[t].name, subLine(t, p, sub), null, null); } finally { S.rs.desig = keep[0]; S.rs.emp = keep[1]; }
  return cleanTiles(doc, y + 4, tiles || summary(t, p), TILEC);
}
function mkPdf(t, p) {
  const d = DZ(t), auto = p.kind !== 'day' && t !== 'ex' || t === 'ws', land = d.orient === 'l' ? true : d.orient === 'p' ? (p.kind !== 'day' && t !== 'ex' && t !== 'ws' ? true : false) : auto, doc = pdfDoc(land); if (!doc) return null;
  doc._jvSize = d.size || 'n'; doc._jvWm = d.wm !== false;
  try { if (t === 'hv' || t === 'oa') p.kind === 'day' ? pdfCountDay(doc, t, p) : pdfMatrix(doc, t, p);
    else if (t === 'ws') p.kind === 'day' ? pdfWsDay(doc, p) : pdfWsRange(doc, p);
    else pdfExpiry(doc, p);
  } finally { window.PDFROLE = null; }
  return doc;
}
/* one table builder for the daily tables of all 4 reports: chosen columns, names, order, sort, total */
function valOf(t, k, r) {
  if (t === 'hv' || t === 'oa') return { code: r.code, name: r.name, uom: r.uom, sys: fmtN(r.sysStock), exp: fmtN(r.sys), phys: fmtN(r.phys), diff: r.ok ? '0' : sgn(r.diff), res: r.ok ? 'Matched' : r.diff > 0 ? 'Excess' : 'Short', rem: r.rem, bat: r.bat, by: ((sessOf(r.c).people || [])[r.by] || {}).name || '' }[k];
  if (t === 'ws') return { gp: (r.gp && r.gp.no) || '', csr: 'Copy ' + (r.copy || 2) + ' / ' + (r.sr || ''), mess: r.mess + (r.rep ? '\n' + pplLine(r.rep) : ''), taker: [r.taker, r.vehicle, r.mobile].filter(Boolean).join('\n'), inout: (r.inT || '') + ' / ' + (r.outT || ''), gross: fmtN(r.gross), drum: fmtN(r.drum), net: fmtN(wsNet(r)) }[k];
  return { code: r.code, name: r.name, bno: r.bno || '', qty: fmtN(r.qty) + ' ' + (r.uom || ''), exp: fmtLong(r.exp), left: r.left < 0 ? 'Expired ' + (-r.left) + ' d ago' : String(r.left), status: EXB[r.band], act: r.act }[k];
}
function sortRows(t, rows) { const s = DZ(t).sort, R = rows.slice(), num = x => +((String(x).match(/\/(\d+)$/) || [0, 0])[1]);
  if (s === 'code') R.sort((a, b) => String(a.code).localeCompare(String(b.code))); else if (s === 'name') R.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  else if (s === 'diff') R.sort((a, b) => Math.abs(b.diff || 0) - Math.abs(a.diff || 0)); else if (s === 'gp') R.sort((a, b) => num(a.gp && a.gp.no) - num(b.gp && b.gp.no));
  else if (s === 'mess') R.sort((a, b) => String(a.mess).localeCompare(String(b.mess))); else if (s === 'name' && t === 'ex') R.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  else if (s === 'list' && t === 'hv' && (S.countList || []).length) { const o = S.countList; R.sort((a, b) => (o.indexOf(a.code) < 0 ? 1e6 : o.indexOf(a.code)) - (o.indexOf(b.code) < 0 ? 1e6 : o.indexOf(b.code))); }
  return R; }
function dayTable(doc, t, y, rows) {
  const d = DZ(t), cols = d.cols.filter(c => c.on && COLS[t].some(x => x[0] === c.k)), kind = k => (COLS[t].find(x => x[0] === k) || [])[2];
  const R = sortRows(t, rows), head = ['#'].concat(cols.map(c => c.label)), body = R.map((r, i) => [i + 1].concat(cols.map(c => valOf(t, c.k, r) == null ? '' : valOf(t, c.k, r))));
  if (d.total && t === 'ws' && R.length) body.push([''].concat(cols.map(c => c.k === 'gross' ? fmtN(R.reduce((s, w) => s + nmb(w.gross), 0)) : c.k === 'drum' ? fmtN(R.reduce((s, w) => s + nmb(w.drum), 0)) : c.k === 'net' ? fmtN(R.reduce((s, w) => s + wsNet(w), 0)) : c.k === cols[0].k ? 'Total' : '')));
  const cs = { 0: { cellWidth: 7 } }; cols.forEach((c, i) => { const kk = kind(c.k); if (kk === 'r') cs[i + 1] = { halign: 'right' }; if (c.k === 'net') cs[i + 1] = { halign: 'right', fontStyle: 'bold' }; });
  const ri = cols.findIndex(c => c.k === 'res' || c.k === 'status') + 1, di = cols.findIndex(c => c.k === 'diff') + 1;
  return tbl(doc, y, head, body, { columnStyles: cs, didParseCell: h => { if (h.section !== 'body') return; const r = R[h.row.index]; if (!r) { h.cell.styles.fontStyle = 'bold'; return; }
    if ((t === 'hv' || t === 'oa') && (h.column.index === ri || h.column.index === di)) { h.cell.styles.fontStyle = 'bold'; h.cell.styles.textColor = r.ok ? [22, 130, 80] : [200, 24, 74]; }
    if (t === 'ex' && h.column.index === ri) { h.cell.styles.fontStyle = 'bold'; h.cell.styles.textColor = r.band === 'exp' ? [200, 24, 74] : r.band === 'd15' ? [190, 100, 10] : r.band === 'd45' ? [138, 106, 31] : [22, 130, 80]; } } });
}
function pdfCountDay(doc, t, p) {
  const d = p.from; let y = headA(doc, t, p);
  if (t === 'hv') { const c = hvDay(d); if (!c) { doc.text('No High Value count locked for this day.', 12, y + 6); } else dayTable(doc, t, y, cRows(c)); signAt(doc, t, p); return; }
  const L = oaDay(d); if (!L.length) { doc.text('No Other Articles count locked for this day.', 12, y + 6); return; }
  const per = []; L.forEach(c => { const x = sessOf(c); (x.people || []).forEach((q, pi) => { const rows = cRows(c).filter(r => (r.by || 0) === pi); if (rows.length) per.push({ q, rows }); }); });
  tbl(doc, y, ['#', 'Counted by', 'Emp code', 'Articles', 'Matched', 'Mismatch', 'Accuracy'], per.map((g, i) => { const s = stat(g.rows); return [i + 1, g.q.name || 'Employee', g.q.code || g.q.emp || '', s.n, s.m, s.mm, s.acc + '%']; }));
  signAt(doc, t, p);
  per.forEach(g => { doc.addPage(); const s = stat(g.rows);
    const y2 = headA(doc, t, p, g.q.name || 'Employee', null, [['Articles counted', s.n], ['Matched', s.m], ['Mismatch', s.mm], ['Inventory accuracy', s.acc + '%']]);
    dayTable(doc, t, y2, g.rows);
    signAt(doc, t, p, [['Counted by', g.q.name || '', [g.q.code || g.q.emp, g.q.desig].filter(Boolean).join(' · '), '']]); });
}
function pdfWsDay(doc, p) { const y = headA(doc, 'ws', p); const L = wsIn(p); if (!L.length) { doc.text('No wastage entries for this day.', 12, y + 6); return; } dayTable(doc, 'ws', y, L); signAt(doc, 'ws', p); }

function colorRes(col) { return h => { if (h.section !== 'body') return; const v = String(h.cell.raw == null ? '' : h.cell.raw); if (h.column.index === col || h.column.index === col - 1) { if (/Matched|^0$/.test(String(h.row.raw[col]))) { if (h.column.index === col) { h.cell.styles.textColor = [22, 130, 80]; h.cell.styles.fontStyle = 'bold'; } } else { h.cell.styles.textColor = [200, 24, 74]; h.cell.styles.fontStyle = 'bold'; } } void v; }; }
function matrix(t, p) {
  const D = perDates(p).filter(d => dayRows(t, d).length), arts = new Map(), cell = {};
  D.forEach(d => dayRows(t, d).forEach(r => { if (!arts.has(r.code)) arts.set(r.code, r); cell[r.code + '|' + d] = r; }));
  let order = [...arts.keys()]; if (t === 'hv' && (S.countList || []).length) { const o = S.countList; order.sort((a, b) => (o.indexOf(a) < 0 ? 1e6 : o.indexOf(a)) - (o.indexOf(b) < 0 ? 1e6 : o.indexOf(b))); }
  return { D, order, arts, cell };
}
function pdfMatrix(doc, t, p) {
  const M = matrix(t, p); let y = headA(doc, t, p);
  if (!M.D.length) { doc.setFontSize(10); doc.text('No locked counts in this period.', 12, y + 6); return; }
  const chunk = 16; for (let k = 0; k < M.D.length; k += chunk) { const D = M.D.slice(k, k + chunk); if (k) { doc.addPage(); y = 16; }
    const body = M.order.map(code => { const a = M.arts.get(code); return [code, a.name].concat(D.map(d => { const r = M.cell[code + '|' + d]; return r ? (r.ok ? fmtN(r.phys) : fmtN(r.phys) + ' (' + sgn(r.diff) + ')') : ''; })); });
    body.push(['', 'Accuracy'].concat(D.map(d => stat(dayRows(t, d)).acc + '%')));
    tbl(doc, y, ['Item code', 'Item'].concat(D.map(d => pad(P(d).d) + ' ' + MON[P(d).m - 1])), body, { styles: Object.assign({}, TSTYLE.styles, { fontSize: 7, halign: 'center' }), columnStyles: { 0: { halign: 'left', cellWidth: 18 }, 1: { halign: 'left', cellWidth: 48 } },
      didParseCell: h => { if (h.section !== 'body' || h.column.index < 2) return; const code = h.row.raw[0]; if (!code) { h.cell.styles.fontStyle = 'bold'; return; } const r = M.cell[code + '|' + D[h.column.index - 2]]; if (!r) return; h.cell.styles.fillColor = r.ok ? GRN : RED; h.cell.styles.textColor = r.ok ? [22, 130, 80] : [200, 24, 74]; h.cell.styles.fontStyle = 'bold'; } }); }
  if (p.kind === 'month') {
    doc.addPage(); let yy = cleanHead(doc, T4[t].name, 'Daily inventory accuracy · ' + p.label) + 8; const W = doc.internal.pageSize.getWidth() - 24, bw = Math.min(12, W / M.D.length - 2);
    M.D.forEach((d, i) => { const a = stat(dayRows(t, d)).acc, h = a * 0.5, x = 12 + i * (bw + 2); doc.setFillColor(...(a >= 95 ? [43, 182, 115] : a >= 85 ? [232, 163, 61] : [224, 36, 94])); doc.rect(x, yy + 52 - h, bw, h, 'F');
      doc.setFontSize(6); doc.setTextColor(60); doc.text(String(Math.round(a)), x + bw / 2, yy + 50 - h, { align: 'center' }); doc.text(pad(P(d).d), x + bw / 2, yy + 57, { align: 'center' }); });
    yy += 66; const tot = M.order.map(code => { const R = M.D.map(d => M.cell[code + '|' + d]).filter(Boolean), m = R.filter(r => r.ok).length; return [code, M.arts.get(code).name, R.length, m, R.length - m, sgn(r1(R.reduce((s, r) => s + r.diff, 0))), R.length ? Math.round(m / R.length * 1000) / 10 + '%' : '']; });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(26, 24, 40); doc.text('Article totals', 12, yy - 2);
    tbl(doc, yy, ['Item code', 'Item', 'Times counted', 'Matched', 'Mismatch', 'Net difference', 'Accuracy'], tot);
  }
  signAt(doc, t, p);
}
function wsColor(n) { const [a, b] = R2().wsRng; return n < a ? GRN : n <= b ? AMB : RED; }
function pdfWsRange(doc, p) {
  let y = headA(doc, 'ws', p); const L = wsIn(p); if (!L.length) { doc.text('No wastage entries in this period.', 12, y + 6); return; }
  const D = perDates(p).filter(d => L.some(w => w.date === d)), mess = [...new Set(L.map(w => w.mess))].sort(), v = (m, d) => r1(L.filter(w => w.mess === m && w.date === d).reduce((s, w) => s + wsNet(w), 0));
  const chunk = 16; for (let k = 0; k < D.length; k += chunk) { const DD = D.slice(k, k + chunk); if (k) { doc.addPage(); y = 16; }
    const body = mess.map(m => [m].concat(DD.map(d => v(m, d) ? fmtN(v(m, d)) : ''), [fmtN(D.reduce((s, d) => s + v(m, d), 0))]));
    body.push(['Total'].concat(DD.map(d => fmtN(mess.reduce((s, m) => s + v(m, d), 0))), [fmtN(L.reduce((s, w) => s + wsNet(w), 0))]));
    tbl(doc, y, ['Mess'].concat(DD.map(d => pad(P(d).d) + ' ' + MON[P(d).m - 1]), ['Total KG']), body, { styles: Object.assign({}, TSTYLE.styles, { fontSize: 7.4, halign: 'center' }), columnStyles: { 0: { halign: 'left', cellWidth: 34 } },
      didParseCell: h => { if (h.section !== 'body' || h.column.index === 0 || h.row.raw[0] === 'Total' || h.column.index > DD.length) { if (h.section === 'body' && (h.row.raw[0] === 'Total' || h.column.index > DD.length)) h.cell.styles.fontStyle = 'bold'; return; } const n = nmb(String(h.cell.raw).replace(/,/g, '')); if (n) h.cell.styles.fillColor = wsColor(n); } }); }
  const [a, b] = R2().wsRng; doc.setFontSize(7.5); doc.setTextColor(107, 111, 118); doc.text('Colours: green under ' + a + ' KG · amber ' + a + '–' + b + ' KG · red above ' + b + ' KG (per mess per day).', 12, doc.lastAutoTable.finalY + 5);
  if (p.kind === 'month') { doc.addPage(); const yy = cleanHead(doc, T4.ws.name, 'Mess totals · ' + p.label) + 6;
    tbl(doc, yy, ['Mess', 'Gate passes', 'Gross KG', 'Empty drums KG', 'Net KG', 'Average net per day'], mess.map(m => { const X = L.filter(w => w.mess === m), n = r1(X.reduce((s, w) => s + wsNet(w), 0)); return [m, X.length, fmtN(X.reduce((s, w) => s + nmb(w.gross), 0)), fmtN(X.reduce((s, w) => s + nmb(w.drum), 0)), fmtN(n), fmtN(n / Math.max(1, new Set(X.map(w => w.date)).size))]; })); }
  signAt(doc, 'ws', p);
}
function pdfExpiry(doc, p) {
  const y = headA(doc, 'ex', p, 'as of ' + fmtLong(p.to)), L = exRows(p.to).filter(r => r.band !== 'safe' || p.kind !== 'month');
  if (!L.length) { doc.text('No batches with expiry dates recorded.', 12, y + 6); return; }
  dayTable(doc, 'ex', y, L); signAt(doc, 'ex', p);
}

/* ---------- Excel (protected, values only) ---------- */
const XINK = '1A1828', XGR = '6B6F76', XLN = 'E6E4EE';
function xHead(t, p, n) {
  const rows = [], merges = [], mc = Math.max(1, n), L = XLW.colL, full = r => { if (mc > 1) merges.push('A' + r + ':' + L(mc - 1) + r); };
  rows.push({ h: 28, cells: [{ v: T4[t].name, s: { b: 1, sz: 16, c: XINK } }] }); full(1);
  rows.push({ h: 17, cells: [{ v: (S.me.storeName || 'Ration Store') + ' · ' + p.label + ' · made ' + xlNowWhen().join(' · '), s: { sz: 10, c: XGR } }] }); full(2);
  rows.push({ h: 17, cells: [{ v: (R2().role[t] || T4[t].role) + ': ' + S.me.name + ' · ' + [S.me.desig, S.me.emp].filter(Boolean).join(' · '), s: { b: 1, sz: 10, c: XINK } }] }); full(3);
  rows.push({ h: 6, cells: Array.from({ length: mc }, () => ({ v: '', s: { bd: { bottom: ['medium', XINK] } } })) });
  rows.push({ h: 8, cells: [] });
  const sm = summary(t, p), col = k => TILEC[k] ? TILEC[k].map(x => x.toString(16).padStart(2, '0')).join('') : XINK, k = sm.length;
  if (mc >= k) { const span = Math.floor(mc / k), lab = [], val = [], r1 = rows.length + 1;
    sm.forEach(([a, v], i) => { const c0 = i * span, c1 = i === k - 1 ? mc - 1 : c0 + span - 1; lab[c0] = { v: String(a).toUpperCase(), s: { sz: 8, c: XGR, bd: { top: ['thick', XINK] } } }; val[c0] = { v: typeof v === 'number' ? v : String(v), s: { b: 1, sz: 14, c: col(a), h: 'left' } };
      if (c1 > c0) merges.push(L(c0) + r1 + ':' + L(c1) + r1, L(c0) + (r1 + 1) + ':' + L(c1) + (r1 + 1)); });
    rows.push({ h: 16, cells: lab }, { h: 24, cells: val }); }
  else sm.forEach(([a, v]) => rows.push({ h: 20, cells: [{ v: a, s: { c: XGR } }, { v: typeof v === 'number' ? v : String(v), s: { b: 1, sz: 12, c: col(a), h: 'left' } }] }));
  rows.push({ h: 10, cells: [] }); return { rows, merges };
}
function xSheet(name, t, p, head, body, o) {
  o = o || {}; const H = xHead(t, p, head.length), hr = H.rows.length + 1;
  H.rows.push({ h: 24, cells: head.map(h => ({ v: h, s: { b: 1, c: 'FFFFFF', bg: XINK, wrap: 1, h: 'center' } })) });
  body.forEach((r, ri) => H.rows.push({ cells: r.map((v, ci) => { const k = (o.color && o.color(ri, ci, v)) || {}; return { v: v == null ? '' : v, s: Object.assign({ c: XINK, bd: { bottom: ['thin', XLN] }, h: typeof v === 'number' ? 'right' : ci < (o.left || 3) ? 'left' : 'center', wrap: String(v).indexOf('\n') >= 0 ? 1 : 0 }, ri % 2 ? { bg: 'F9F8FC' } : {}, k) }; }) }));
  const widths = head.map((h, i) => o.widths && o.widths[i] || Math.min(44, Math.max(8, String(h).length + 3, ...body.slice(0, 300).map(r => String(r[i] == null ? '' : r[i]).split('\n').reduce((m, s) => Math.max(m, s.length), 0) + 2))));
  return { name, widths, rows: H.rows, merges: H.merges, freeze: hr, filter: body.length ? 'A' + hr + ':' + XLW.colL(head.length - 1) + (hr + body.length) : '', printTitle: hr, landscape: true, protect: true };
}
function searchSheet(t, p, src) { /* the only cell that can be typed in: item code or part of the name (first match) */
  const sh = xSheet('Search', t, p, ['Type an item code or name in the yellow box', '', ''], [], {}), r0 = sh.rows.length + 1, a = src.first, z = src.last, L = XLW.colL;
  sh.rows.push({ h: 26, cells: [{ v: 'Search', s: { b: 1, c: XINK } }, { v: '', s: { bg: 'FFF3C4', b: 1, sz: 12, unlock: 1, bd: { bottom: ['medium', 'E8A33D'] } } }] });
  const q = 'B' + r0, rg = c => "'" + src.name + "'!$" + L(c) + '$' + a + ':$' + L(c) + '$' + z, row = 'IFERROR(MATCH(' + q + '&"",' + rg(src.code) + '&"",0),IFERROR(MATCH("*"&' + q + '&"*",' + rg(src.nm) + ',0),0))';
  sh.rows.push({ h: 10, cells: [] });
  src.heads.forEach((h, i) => sh.rows.push({ cells: [{ v: h, s: { c: XGR } }, { f: 'IF(' + q + '="","",IF(' + row + '=0,"Not found",INDEX(' + rg(i) + ',' + row + ')&""))', s: { b: 1, c: XINK } }] }));
  sh.widths = [24, 46, 10]; sh.filter = ''; sh.freeze = 0; return sh;
}
function mkXlsx(t, p) {
  const sheets = [];
  if (t === 'hv' || t === 'oa') {
    const M = matrix(t, p), all = p.kind === 'day' ? dayRows(t, p.from) : M.D.flatMap(d => dayRows(t, d).map(r => Object.assign({ d }, r)));
    if (p.kind !== 'day') { const head = ['Item code', 'Item'].concat(M.D.map(d => pad(P(d).d) + ' ' + MON[P(d).m - 1]));
      const body = M.order.map(code => [code, M.arts.get(code).name].concat(M.D.map(d => { const r = M.cell[code + '|' + d]; return r ? (r.ok ? r.phys : fmtN(r.phys) + ' (' + sgn(r.diff) + ')') : ''; })));
      body.push(['', 'Accuracy'].concat(M.D.map(d => stat(dayRows(t, d)).acc + '%')));
      sheets.push(xSheet('Matrix', t, p, head, body, { left: 2, color: (ri, ci) => { if (ci < 2) return null; const code = body[ri][0]; if (!code) return { b: 1 }; const r = M.cell[code + '|' + M.D[ci - 2]]; return r ? { bg: r.ok ? 'E8F7EE' : 'FDE8EE', c: r.ok ? '168250' : 'C8184A', b: 1 } : null; } })); }
    const cols = DZ(t).cols.filter(c => c.on && COLS[t].some(x => x[0] === c.k)), numv = (k, r) => k === 'sys' ? r.sysStock : k === 'exp' ? r.sys : k === 'phys' ? r.phys : k === 'diff' ? (r.ok ? 0 : r.diff) : valOf(t, k, r);
    const head = (p.kind === 'day' ? [] : ['Date']).concat(cols.map(c => c.label)), R = p.kind === 'day' ? sortRows(t, all) : all;
    const body = R.map(r => (p.kind === 'day' ? [] : [fmtLong(r.d)]).concat(cols.map(c => { const v = numv(c.k, r); return v == null ? '' : v; })));
    const ri = head.indexOf((cols.find(c => c.k === 'res') || {}).label), di = head.indexOf((cols.find(c => c.k === 'diff') || {}).label);
    const det = xSheet(p.kind === 'day' ? 'Count' : 'Detailed', t, p, head, body, { color: (r, ci) => (ci === ri || ci === di) && ci >= 0 ? (R[r] && R[r].ok ? { c: '168250', b: 1 } : { c: 'C8184A', b: 1 }) : null });
    const ci = cols.findIndex(c => c.k === 'code'), ni = cols.findIndex(c => c.k === 'name'), off = p.kind === 'day' ? 0 : 1;
    sheets.push(det); const fr = det.freeze + 1; if (body.length && S.rs.xlSearch !== false && ci >= 0) sheets.push(searchSheet(t, p, { name: det.name, first: fr, last: fr + body.length - 1, heads: head, code: ci + off, nm: ni >= 0 ? ni + off : ci + off }));
  } else if (t === 'ws') {
    const L = wsIn(p), head = ['Date', 'Gate pass no.', 'Copy', 'Sr no.', 'Mess', 'Representative', 'Emp code', 'Taken by', 'Vehicle', 'Mobile', 'In', 'Out', 'Gross KG', 'Drum KG', 'Net KG'];
    const body = L.map(w => [fmtLong(w.date), (w.gp && w.gp.no) || '', w.copy || 2, w.sr || '', w.mess, (pplOf(w.rep) || {}).name || '', w.rep || '', w.taker || '', w.vehicle || '', w.mobile || '', w.inT || '', w.outT || '', nmb(w.gross), nmb(w.drum), wsNet(w)]);
    if (p.kind !== 'day') { const D = perDates(p).filter(d => L.some(w => w.date === d)), mess = [...new Set(L.map(w => w.mess))].sort(), v = (m, d) => r1(L.filter(w => w.mess === m && w.date === d).reduce((s, w) => s + wsNet(w), 0));
      const mb = mess.map(m => [m].concat(D.map(d => v(m, d) || ''), [r1(D.reduce((s, d) => s + v(m, d), 0))])); const [a, b] = R2().wsRng;
      sheets.push(xSheet('Matrix', 'ws', p, ['Mess'].concat(D.map(d => pad(P(d).d) + ' ' + MON[P(d).m - 1]), ['Total KG']), mb, { left: 1, color: (ri, ci, val) => ci > 0 && ci <= D.length && val !== '' ? { bg: val < a ? 'E8F7EE' : val <= b ? 'FFF3DE' : 'FDE8EE', b: 1 } : null })); }
    sheets.push(xSheet(p.kind === 'day' ? 'Wastage' : 'Detailed', 'ws', p, head, body, { left: 2 }));
  } else {
    const L = exRows(p.to), noAct = (DZ('ex').cols.find(c => c.k === 'act') || {}).on === false, head = ['Item code', 'Item', 'Batch no', 'Qty', 'UOM', 'Mfg date', 'Expiry', 'Days left', 'Status'].concat(noAct ? [] : ['Action']);
    const body = L.map(r => [r.code, r.name, r.bno || '', nmb(r.qty), r.uom || '', r.mfd ? fmtLong(r.mfd) : '', fmtLong(r.exp), r.left, EXB[r.band]].concat(noAct ? [] : [r.act]));
    const cnt = ['exp', 'd15', 'd45', 'safe'].map(k => [EXB[k], L.filter(r => r.band === k).length, L.filter(r => r.band === k).map(r => r.name).slice(0, 6).join(', ')]);
    sheets.push(xSheet('Dashboard', 'ex', p, ['Status', 'Batches', 'Articles (first few)'], cnt, { left: 3, widths: [18, 10, 70] }));
    sheets.push(xSheet('Detailed', 'ex', p, head, body, { color: (ri, ci) => ci === 8 ? { b: 1, c: L[ri].band === 'exp' ? 'C8184A' : L[ri].band === 'd15' ? 'BE640A' : L[ri].band === 'd45' ? '8A6A1F' : '168250' } : null }));
  }
  return XLW.b64(XLW.book(sheets));
}
function fileName(t, p, ext) { return T4[t].file + '_' + p.file + '.' + ext; }
function pdfB64(t, p) { const doc = mkPdf(t, p); if (!doc) return null; let out = null; PDFCAP = d => { out = d.output('datauristring').split(',')[1]; }; pdfSave(doc, fileName(t, p, 'pdf')); PDFCAP = null; return out; }

/* ---------- email ---------- */
function MZ(t) { S.mz = S.mz || {}; const m = S.mz[t] = S.mz[t] || {}; const def = { subj: t === 'ex' ? ['task', 'date', 'expinfo', 'store'] : ['task', 'date', 'store'], greet: 'Dear Sir,', open: 'Please find attached the {task} for {date}.', band: true, cards: true, cardKeys: null, files: true, close: 'Thanks & Regards,', parts: true, sig: { logo: true, desig: true, emp: true, store: true, mobile: true, line: true } };
  Object.keys(def).forEach(k => { if (m[k] === undefined) m[k] = JSON.parse(JSON.stringify(def[k])); }); return m; }
const SUBJ = [['task', 'Task'], ['date', 'Date / range'], ['store', 'Ration Store'], ['expinfo', 'Expired · 45 days'], ['net', 'Net KG'], ['gp', 'Gate passes'], ['acc', 'Accuracy']];
function mailSubject(t, p) { const all = tileDefs(t, p), tv = k => (all.find(x => x[0] === k) || [])[1];
  const part = k => k === 'task' ? T4[t].name : k === 'date' ? p.subj : k === 'store' ? (S.me.storeName || 'Ration Store') : k === 'expinfo' && t === 'ex' ? tv('Expired') + ' expired · ' + ((tv('Within 15 days') || 0) + (tv('16–45 days') || 0)) + ' within 45 days' : k === 'net' && t === 'ws' ? tv('Net wastage KG') + ' KG net' : k === 'gp' && t === 'ws' ? tv('Gate passes') + ' gate passes' : k === 'acc' && (t === 'hv' || t === 'oa') ? tv('Inventory accuracy') + ' accuracy' : '';
  return MZ(t).subj.map(part).filter(Boolean).join(' | '); }
function fillT(str, t, p) { return String(str || '').replace(/\{task\}/g, T4[t].name).replace(/\{date\}/g, p.kind === 'month' ? 'the month of ' + monName(p.from.slice(0, 7)) : p.kind === 'day' ? fmtLong(p.from) : p.label).replace(/\{store\}/g, S.me.storeName || 'Ration Store'); }
function sigHtml(o) { o = o || { logo: true, desig: true, emp: true, store: true, mobile: true, line: true }; let pg = ''; try { pg = N && N.info ? JSON.parse(N.info()).pages || '' : ''; } catch (e) {} const base = location.protocol === 'https:' ? location.href.replace(/[?#].*$/, '').replace(/[^\/]*$/, '') : pg, logo = (S.r2 && S.r2.logo) || (base ? base + 'img/cu_logo.png' : ''), mob = base ? base + 'img/mobile.png' : '', F = 'font-family:Arial,Helvetica,sans-serif;';
  const dl = [o.desig ? S.me.desig : '', o.emp ? S.me.emp : ''].filter(Boolean).join(' · ');
  return '<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;border:1px solid #ECEAF2;border-radius:14px;margin-top:8px"><tr>' +
    (o.logo ? '<td style="background:#C8102E;border-radius:14px 0 0 14px;padding:14px 16px;text-align:center;vertical-align:middle">' + (logo ? '<img src="' + esc(logo) + '" height="70" alt="CU" style="display:block;height:70px">' : '<b style="color:#fff;font-size:20px">CU</b>') + '</td>' : '') +
    '<td style="padding:12px 18px;' + F + 'vertical-align:middle"><div style="font-size:17px;font-weight:bold;color:#1A1828">' + esc(S.me.name) + '</div>' + (dl ? '<div style="font-size:12.5px;color:#4A4A55">' + esc(dl) + '</div>' : '') +
    (o.line ? '<div style="height:2px;width:46px;background:#C8102E;margin:7px 0;font-size:0;line-height:0">&nbsp;</div>' : '<div style="height:6px;font-size:0">&nbsp;</div>') + (o.store ? '<div style="font-size:12.5px;color:#4A4A55">' + esc(S.me.storeName || 'Ration Store') + ' · Chandigarh University</div>' : '') +
    (o.mobile && S.me.mobile ? '<div style="margin-top:5px"><span style="display:inline-block;background:#FDECEF;color:#A80E28;border-radius:99px;padding:3px 10px;font-size:12px;font-weight:bold">' + (mob ? '<img src="' + mob + '" height="12" style="height:12px;vertical-align:-2px;margin-right:4px">' : '') + esc(S.me.mobile) + '</span></div>' : '') + '</td></tr></table>'; }
function mailText(t, p, files) { const m = MZ(t), sm = summary(t, p, m.cardKeys);
  return m.greet + '\n\n' + fillT(m.open, t, p) + '\n\n' + (m.cards ? sm.map(([k, v]) => k + ': ' + v).join('\n') + '\n\n' : '') + (m.files ? 'Attached: ' + files.join(', ') + '\n\n' : '') + m.close + '\n' + S.me.name + '\n' + [m.sig.desig ? S.me.desig : '', m.sig.emp ? S.me.emp : ''].filter(Boolean).join(' · ') + (m.sig.store ? '\n' + (S.me.storeName || 'Ration Store') + ' · Chandigarh University' : '') + (m.sig.mobile ? '\nMobile ' + (S.me.mobile || '') : ''); }
function mailHtml(t, p, files) {
  const m = MZ(t), sm = summary(t, p, m.cardKeys), F = 'font-family:Arial,Helvetica,sans-serif;', INKc = '#1A1828', GRc = '#6B6F76', tops = ['#1A1828', '#2BB673', '#E0245E', '#E8A33D'];
  const valCol = k => /^Matched$/.test(k) ? '#168250' : /^(Mismatch|Expired)$/.test(k) ? '#C8184A' : /^Within 15/.test(k) ? '#BE640A' : INKc;
  const kind = p.kind === 'day' ? 'Daily' : p.kind === 'month' ? 'Month closing' : p.kind === 'range' ? 'Custom range' : 'Part ' + (p.kind === 'p1' ? '1–10' : p.kind === 'p2' ? '11–20' : '21–end');
  const wd = iso => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(iso + 'T00:00:00').getDay()];
  const when = p.kind === 'day' ? wd(p.from) + ', ' + fmtLong(p.from) : fmtLong(p.from) + ' – ' + fmtLong(p.to);
  const extra = (t === 'hv' || t === 'oa') && p.kind !== 'day' ? ' · ' + perDates(p).filter(d => dayRows(t, d).length).length + ' days counted' : '';
  const short = T4[t].name.replace('High Value Articles ', 'High Value ').replace('Other Articles Daily ', 'Other Articles ');
  const line = fillT(m.open, t, p);
  let h = '<div style="' + F + 'font-size:14px;color:' + INKc + ';line-height:1.55">' + esc(m.greet) + '<br>' + esc(line) + '<br><br>';
  if (m.band) h += '<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background:#F4F3F9;border-radius:12px;margin:2px 0 14px"><tr><td style="width:6px;background:' + (p.kind === 'month' ? INKc : '#E8A33D') + ';border-radius:12px 0 0 12px;font-size:0">&nbsp;</td><td style="padding:10px 18px 10px 14px;' + F + '"><div style="font-size:15px;font-weight:bold;color:' + INKc + '">' + esc(short + ' · ' + kind) + '</div><div style="font-size:12.5px;color:' + GRc + '">' + esc(when + ' · ' + (S.me.storeName || 'Ration Store') + extra) + '</div></td></tr></table>';
  if (m.cards) h += '<div style="margin:0 0 8px">' + sm.map(([k, v], i) => '<div style="display:inline-block;vertical-align:top;width:128px;margin:0 8px 8px 0;border:1px solid #E6E4EE;border-top:3px solid ' + tops[i % 4] + ';border-radius:10px;padding:8px 12px 9px;' + F + '"><div style="font-size:11.5px;color:' + GRc + ';white-space:nowrap;overflow:hidden">' + esc(k) + '</div><div style="font-size:19px;font-weight:bold;color:' + valCol(k) + '">' + esc(v) + '</div></div>').join('') + '</div>';
  if (m.parts && (t === 'hv' || t === 'oa') && p.kind === 'month') { const parts = ['p1', 'p2', 'p3'].map(k => perOf(k, p.from)), th = 'background:' + INKc + ';color:#fff;padding:6px 14px;font-weight:bold;', td = 'border:1px solid #E6E4EE;padding:6px 14px;';
    h += '<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 14px;' + F + 'font-size:12.5px"><tr><td style="' + th + '">Part</td>' + parts.map(q => '<td style="' + th + 'text-align:center">' + pad(P(q.from).d) + '–' + pad(P(q.to).d) + '</td>').join('') + '</tr><tr><td style="' + td + '">Accuracy</td>' + parts.map(q => { const rows = perDates(q).flatMap(d => dayRows(t, d)); return '<td style="' + td + 'text-align:center">' + (rows.length ? stat(rows).acc + '%' : '–') + '</td>'; }).join('') + '</tr></table>'; }
  if (m.files) h += '<div style="margin:0 0 10px">' + files.map(f => { const x = /\.xlsx$/i.test(f); return '<div style="display:inline-block;margin:0 8px 8px 0;border:1px solid #E6E4EE;border-radius:10px;padding:7px 12px 7px 8px;' + F + 'font-size:12.5px;white-space:nowrap"><span style="display:inline-block;background:' + (x ? '#1E8E3E' : '#C8184A') + ';color:#fff;font-size:9px;font-weight:bold;border-radius:4px;padding:5px 4px;margin-right:8px;vertical-align:middle">' + (x ? 'XLS' : 'PDF') + '</span>' + esc(f) + '</div>'; }).join('') + '</div>';
  return h + esc(m.close) + '<br>' + sigHtml(m.sig) + '</div>';
}

/* ---------- send centre ---------- */
function sc() { ui.sc = ui.sc || { t: 'hv', k: 'day', d: today(), d2: today(), pdf: true, xl: false }; return ui.sc; }
function scPer() { const s = sc(); return perOf(s.k, s.k === 'month' || /^p/.test(s.k) ? s.d : s.d, s.d2); }
XV.send = function () {
  const s = sc(), R = R2(), p = scPer(), sm = summary(s.t, p);
  const chip = (a, v, l, on) => '<button class="chip' + (on ? ' on' : '') + '" data-a="' + a + '" data-v="' + v + '">' + l + '</button>';
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Reports & emails</h1><div class="sub">Daily, 1–10, 11–20, 21–end and month closing. Nothing is sent without you.</div></div></header>';
  h += '<div class="fchips oscr" style="margin:8px 0">' + Object.keys(T4).map(k => chip('scT', k, T4[k].name.replace('High Value Articles ', 'HV ').replace('Other Articles ', 'Other '), s.t === k)).join('') + '</div>';
  h += '<div class="fchips" style="flex-wrap:wrap">' + [['day', 'One day'], ['p1', '1–10'], ['p2', '11–20'], ['p3', '21–end'], ['month', 'Month closing'], ['range', 'Custom range']].map(([k, l]) => chip('scK', k, l, s.k === k)).join('') + '</div>';
  h += s.k === 'range' ? '<div class="grid2" style="margin-top:8px"><label class="f">From<input type="date" data-sc="d" value="' + esc(s.d) + '"></label><label class="f">To<input type="date" data-sc="d2" value="' + esc(s.d2) + '"></label></div>' : '<label class="f" style="margin-top:8px">' + (s.k === 'day' ? 'Date' : 'Any day of the month') + '<input type="date" data-sc="d" value="' + esc(s.d) + '"></label>';
  if (s.t === 'hv' && s.k === 'day') { const L = doneCounts(false, s.d); if (L.length > 1) { const cur = hvDay(s.d); h += '<div class="sect">This day has ' + L.length + ' High Value counts. Send which one?</div><div class="fchips" style="flex-wrap:wrap">' + L.map((c, i) => chip('scPick', c.id, 'Count ' + (i + 1) + ' · ' + hrs(c.doneAt || c.startedAt) + ' · ' + stat(cRows(c)).acc + '%', cur && cur.id === c.id)).join('') + '</div>'; } }
  h += '<div class="card pad" style="margin-top:12px"><div class="note">' + esc(mailSubject(s.t, p)) + '</div><div class="grid2" style="margin-top:8px">' + sm.map(([k, v]) => '<div><div class="note">' + esc(k) + '</div><b style="font-size:20px">' + esc(v) + '</b></div>').join('') + '</div></div>';
  h += '<div class="sect">Files to attach</div><div class="fchips">' + chip('scF', 'pdf', 'PDF', s.pdf) + chip('scF', 'xl', 'Excel', s.xl) + '</div>';
  h += '<div class="grid2" style="margin-top:10px"><button class="btn" data-a="scView">' + ico('eye', 16) + ' View exact PDF</button><button class="btn" data-a="scXl">' + ico('down', 16) + ' Download Excel</button></div>';
  h += '<button class="btn main" style="width:100%;margin-top:10px" data-a="scMail">' + ico('ext', 16) + ' Prepare email</button>';
  const sent = R.log.filter(x => x.t === s.t).slice(-5).reverse(); if (sent.length) h += '<div class="sect">Recently prepared</div>' + sent.map(x => '<div class="note">' + esc(x.subj) + ' · ' + esc(hrsDT(x.at)) + '</div>').join('');
  h += '<div class="sect">Settings for this report</div><button class="btn sm" data-a="scSet">Recipients, words, sign boxes</button>';
  return h;
};
XA.scT = v => { const s = sc(); s.t = v; s.xl = s.k !== 'day'; render(); };
XA.scK = v => { const s = sc(); s.k = v; s.xl = v !== 'day'; render(); };
XA.scF = v => { const s = sc(); s[v] = !s[v]; render(); };
XA.scPick = v => { R2().pick[sc().d] = Number(v) || v; save(); render(); };
XA.scXl = () => { const s = sc(), p = scPer(); try { saveBlobB64(mkXlsx(s.t, p), fileName(s.t, p, 'xlsx'), XMIME); } catch (e) { toast('Could not make the Excel: ' + e.message); } };
XA.scView = () => { ui.sheet = { kind: 'scPdf', zoom: 1 }; renderSheet(); scPreview(); };
XS.scPdf = () => '<div class="row"><h2>Exact PDF</h2><button class="btn sm ghost" data-a="closeSheet">Done</button></div><div class="pvwrap"><div class="pv" id="pvPages"><div class="pvmsg">Making the PDF…</div></div></div><div class="grid2"><button class="btn main" data-a="scSavePdf">Save PDF</button><button class="btn" data-a="scMail">Prepare email</button></div>';
async function scPreview(box) {
  const s = sc(), p = scPer(), doc = mkPdf(s.t, p), el = () => box || document.getElementById('pvPages'); if (!doc) return;
  let bytes = null; PDFCAP = d => { bytes = d.output('arraybuffer'); }; pdfSave(doc, fileName(s.t, p, 'pdf')); PDFCAP = null;
  try { const lib = await pdfjsLoad(), pdf = await lib.getDocument({ data: new Uint8Array(bytes) }).promise, imgs = [];
    for (let i = 1; i <= pdf.numPages; i++) { const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 2 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; imgs.push('<img style="width:100%;margin-bottom:8px;border-radius:6px;box-shadow:0 1px 6px rgba(0,0,0,.12)" src="' + cv.toDataURL('image/jpeg', 0.85) + '">'); }
    const b = el(); if (b) b.innerHTML = imgs.join('');
  } catch (e) { const b = el(); if (b) b.innerHTML = '<div class="pvmsg">The viewer needs internet the first time. Tap Save PDF to open the file.</div>'; }
}
XA.scSavePdf = () => { const s = sc(), p = scPer(), doc = mkPdf(s.t, p); if (doc) pdfSave(doc, fileName(s.t, p, 'pdf')); };
XA.scMail = () => { const s = sc(); if (!s.pdf && !s.xl) { toast('Pick PDF or Excel first.'); return; } ui.sheet = { kind: 'scMailSh' }; renderSheet(); const b = document.getElementById('mailPv'); if (b) scPreview(b); };
XS.scMailSh = () => {
  const s = sc(), p = scPer(), R = R2(), files = (s.pdf ? [fileName(s.t, p, 'pdf')] : []).concat(s.xl ? [fileName(s.t, p, 'xlsx')] : []);
  return '<div class="row"><h2>Check before sending</h2><button class="btn sm ghost" data-a="closeSheet">Cancel</button></div>' +
    '<label class="f">To<input type="text" data-scm="to" value="' + esc(R.to[s.t] || '') + '" placeholder="name@cumail.in, ..."></label><label class="f">Cc<input type="text" data-scm="cc" value="' + esc(R.cc[s.t] || '') + '"></label>' +
    '<div class="sect">Subject</div><div class="card pad"><b>' + esc(mailSubject(s.t, p)) + '</b></div><div class="sect">Message</div><div class="card pad" style="overflow:auto">' + mailHtml(s.t, p, files) + '</div>' +
    '<div class="sect">Attachments: ' + files.map(esc).join(', ') + '</div><div id="mailPv" style="max-height:420px;overflow:auto"><div class="pvmsg">' + (s.pdf ? 'Making the PDF…' : 'Excel only') + '</div></div>' +
    '<button class="btn main" style="width:100%;margin-top:10px" data-a="scGo">Prepare in Gmail</button><div class="note" style="margin-top:6px">Gmail fills in the background. The app then checks To, Cc, Subject, message and files in colour, and Send is in the app. You can open Gmail any time.</div>';
};
document.addEventListener('change', ev => { const renderSheet = () => setTimeout(window.renderSheet || (() => {}), 0), render = () => setTimeout(window.render || (() => {}), 0); const d = ev.target && ev.target.dataset; if (!d) return;
  if (d.sc) { sc()[d.sc] = ev.target.value; render(); }
  if (d.scm) { R2()[d.scm][sc().t] = ev.target.value.trim(); save(); } });
XA.scGo = () => {
  const s = sc(), p = scPer(), R = R2(), to = R.to[s.t] || ''; if (!/@/.test(to)) { toast('Add at least one email in To.'); return; }
  const files = []; try { if (s.pdf) files.push({ name: fileName(s.t, p, 'pdf'), b64: pdfB64(s.t, p), mime: 'application/pdf' }); if (s.xl) files.push({ name: fileName(s.t, p, 'xlsx'), b64: mkXlsx(s.t, p), mime: XMIME }); } catch (e) { toast('Could not make the files: ' + e.message); return; }
  const subj = mailSubject(s.t, p), html = mailHtml(s.t, p, files.map(f => f.name));
  R.log.push({ t: s.t, subj, at: new Date().toISOString(), files: files.map(f => f.name) }); if (R.log.length > 300) R.log = R.log.slice(-300); save();
  if (N && N.gmailCompose && N.mailFiles) { if (!N.mailFiles(JSON.stringify(files))) { toast('Could not prepare the files.'); return; } N.gmailCompose(JSON.stringify({ to, cc: R.cc[s.t] || '', subject: subj, html: htmlTree(html), text: mailText(s.t, p, files.map(f => f.name)) }));
    ui.mail = { to: to.split(/[,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean), cc: String(R.cc[s.t] || '').split(/[,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean), subject: subj, files: files.map(f => f.name), st: null, at: Date.now(), sent: false, t: s.t };
    ui.sheet = null; renderSheet(); ui.view = 'mailrun'; render(); window.scrollTo(0, 0); mailPoll(); return; }
  files.forEach(f => saveBlobB64(f.b64, f.name, f.mime)); location.href = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(subj) + '&cc=' + encodeURIComponent(R.cc[s.t] || '');
};
XA.scSet = () => { ui.sheet = { kind: 'scSetSh' }; renderSheet(); };
XS.scSetSh = () => {
  const s = sc(), R = R2(), t = s.t, b = R.boxes[t] || { me: false, mgr: true }, chip = (a, v, l, on) => '<button class="chip' + (on ? ' on' : '') + '" data-a="' + a + '" data-v="' + v + '">' + esc(l) + '</button>';
  let h = '<div class="row"><h2>' + esc(T4[t].name) + '</h2><button class="btn sm ghost" data-a="closeSheet">Done</button></div>';
  h += '<label class="f">To (default)<input type="text" data-scm="to" value="' + esc(R.to[t] || '') + '"></label><label class="f">Cc (default)<input type="text" data-scm="cc" value="' + esc(R.cc[t] || '') + '"></label>';
  h += '<div class="sect">Words next to my name on this report</div><div class="fchips" style="flex-wrap:wrap">' + ['Counted, prepared & reported by', 'Prepared & reported by', 'Checked & reported by', 'Reported by'].map(w => chip('scRole', w, w, (R.role[t] || T4[t].role) === w)).join('') + '</div>';
  h += '<div class="sect">Sign boxes at the end</div><div class="fchips">' + chip('scBox', 'me', 'My box', b.me) + chip('scBox', 'mgr', 'Store Manager box', b.mgr) + '</div>';
  if (t === 'ws') h += '<div class="sect">Colour ranges (KG per mess per day)</div><div class="grid2"><label class="f">Green under<input type="number" data-rng="0" value="' + R.wsRng[0] + '"></label><label class="f">Red above<input type="number" data-rng="1" value="' + R.wsRng[1] + '"></label></div>';
  if (t === 'ex') h += '<div class="sect">Default action words</div>' + ['exp', 'd15', 'd45', 'safe'].map(k => '<label class="f">' + EXB[k] + '<input type="text" data-exw="' + k + '" value="' + esc(R.exWords[k] || '') + '"></label>').join('');
  return h;
};
XA.scRole = v => { R2().role[sc().t] = v; save(); renderSheet(); };
XA.scBox = v => { const R = R2(), t = sc().t; R.boxes[t] = R.boxes[t] || { me: false, mgr: true }; R.boxes[t][v] = !R.boxes[t][v]; save(); renderSheet(); };
document.addEventListener('change', ev => { const renderSheet = () => setTimeout(window.renderSheet || (() => {}), 0), render = () => setTimeout(window.render || (() => {}), 0); const d = ev.target && ev.target.dataset; if (!d) return;
  if (d.rng != null) { R2().wsRng[+d.rng] = nmb(ev.target.value); save(); }
  if (d.exw) { R2().exWords[d.exw] = ev.target.value; save(); }
  if (d.exa) { R2().exAct[d.exa] = ev.target.value; save(); } });

/* ---------- expiry tracker view ---------- */
XV.expiry = function () {
  const L = exRows(today()), g = k => L.filter(r => r.band === k);
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Expiry tracker</h1><div class="sub">From the batches in your counts. Set the action for any batch.</div></div></header>';
  h += '<div class="grid2">' + ['exp', 'd15', 'd45', 'safe'].map(k => '<div class="card pad"><div class="note">' + EXB[k] + '</div><b style="font-size:22px;color:' + (k === 'exp' ? '#C8184A' : k === 'd15' ? '#BE640A' : k === 'd45' ? '#8A6A1F' : '#168250') + '">' + g(k).length + '</b></div>').join('') + '</div>';
  ['exp', 'd15', 'd45'].forEach(k => { if (!g(k).length) return; h += '<div class="sect">' + EXB[k] + '</div>' + g(k).map(r => { const key = r.code + '|' + r.exp + '|' + (r.bno || '');
    return '<div class="card pad" style="margin-bottom:8px"><b>' + esc(r.name) + '</b><div class="note">' + esc(r.code) + (r.bno ? ' · Batch ' + esc(r.bno) : '') + ' · ' + fmtN(r.qty) + ' ' + esc(r.uom || '') + ' · Expiry ' + fmtLong(r.exp) + ' · ' + (r.left < 0 ? 'expired ' + (-r.left) + ' days ago' : r.left + ' days left') + '</div><label class="f">Action<input type="text" data-exa="' + esc(key) + '" value="' + esc(r.act) + '"></label></div>'; }).join(''); });
  h += '<button class="btn main" style="width:100%;margin-top:10px" data-a="goSend" data-v="ex">Report & email</button>';
  return h;
};
XA.goSend = v => { const s = sc(); s.t = v || s.t; ui.view = 'send'; render(); window.scrollTo(0, 0); };

/* ---------- people (emp code lookup memory) ---------- */
function pplKey(e) { let x = String(e || '').trim().toUpperCase(); if (/^\d+$/.test(x)) x = 'GA' + x; return x; }
function pplOf(e) { R2(); const P = S.ppl || {}, a = P[e], b = P[pplKey(e)]; return (a && a.name ? a : b && b.name ? b : a || b) || null; }
function pplLine(emp) { const x = pplOf(emp) || {}; return [x.name, x.desig, emp].filter(Boolean).join(' · '); }
function messList() { R2(); return [...new Set(allStores().map(st => twNick(st)).concat(S.ws.map(w => w.mess)).filter(Boolean))].sort(); }

/* ---------- wastage + gate pass ---------- */
function wsNextSr() { R2(); return S.ws.reduce((m, w) => Math.max(m, Number(w.sr) || 0), 0) + 1; }
function wsRemarks(w) { const t = v => { if (!v) return ''; const [H, M] = v.split(':').map(Number); return pad(((H + 11) % 12) + 1) + ':' + pad(M) + ' ' + (H < 12 ? 'AM' : 'PM'); };
  return ('FOOD WASTAGE (COPY NO ' + (w.copy || 2) + ') | GATE PASS SR NO - ' + w.sr + ' | MESS NAME - ' + w.mess + ' | GROSS WEIGHT - ' + fmtN(w.gross) + ' KG | EMPTY DRUM - ' + fmtN(w.drum) + ' KG | NET WEIGHT - ' + fmtN(wsNet(w)) + ' KG | DATE - ' + fmtLong(w.date) + ' | IN TIME - ' + t(w.inT) + ' | OUT TIME - ' + t(w.outT)).toUpperCase(); }
function wsIssueTo(w) { return ('NAME : ' + (w.taker || '') + ' | VEHICLE NO : ' + (w.vehicle || '') + ' | MOB NO : ' + (w.mobile || '')).toUpperCase(); }
function gpChip(w) { const g = w.gp || {}; if (g.approved) return '<span class="jtag ok">Approved ' + esc(g.no) + '</span>'; if (g.no) return '<span class="jtag">' + esc(g.no) + (g.hod ? ' · HOD ' + esc(g.hod) : '') + (g.mgmt ? ' · Mgmt ' + esc(g.mgmt) : '') + '</span>'; return '<span class="jtag warn">No gate pass yet</span>'; }
XV.ws = function () {
  R2(); const d = ui.wsDay || today(), L = S.ws.filter(w => w.date === d && !w.void);
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="back">‹ Back</button><h1 style="margin-top:10px">Wastage & gate passes</h1><div class="sub">' + fmtLong(d) + ' · ' + L.length + ' entries · ' + fmtN(L.reduce((s, w) => s + wsNet(w), 0)) + ' KG net</div></div></header>';
  h += '<label class="f">Day<input type="date" data-wsday="1" value="' + d + '"></label><button class="btn main" style="width:100%;margin-top:8px" data-a="wsNew">' + ico('plus', 16) + ' New wastage entry</button>';
  h += L.map(w => '<div class="card pad" style="margin-top:10px"><div class="row"><b>' + esc(w.mess) + '</b><b>' + fmtN(wsNet(w)) + ' KG</b></div><div class="note">Sr ' + esc(w.sr) + ' · Copy ' + esc(w.copy || 2) + ' · ' + esc(pplLine(w.rep)) + '</div><div class="note">' + esc([w.taker, w.vehicle, w.mobile].filter(Boolean).join(' · ')) + ' · In ' + esc(w.inT || '') + ' · Out ' + esc(w.outT || '') + '</div><div style="margin:6px 0">' + gpChip(w) + '</div>' +
    '<div class="fchips" style="flex-wrap:wrap">' + (!(w.gp && w.gp.no) ? '<button class="chip on" data-a="gpCheck" data-v="' + w.id + '">Create gate pass</button>' : '<button class="chip" data-a="gpSt" data-v="' + w.id + '">Check approvals</button>' + (!(w.gp && w.gp.approved) ? '<button class="chip on" data-a="gpAppr" data-v="' + w.id + '">Approve as manager</button>' : '')) +
    '<button class="chip" data-a="wsEdit" data-v="' + w.id + '">Edit</button><button class="chip" data-a="wsDel" data-v="' + w.id + '">Delete</button></div></div>').join('');
  const miss = L.filter(w => !(w.gp && w.gp.no)).length;
  h += '<button class="btn" style="width:100%;margin-top:12px" data-a="gpFind" data-v="' + d + '">' + ico('eye', 16) + ' Find gate pass numbers on CUIMS' + (miss ? ' (' + miss + ' missing)' : '') + '</button>';
  h += '<button class="btn" style="width:100%;margin-top:8px" data-a="goSend" data-v="ws">Wastage report & email</button>';
  return h;
};
document.addEventListener('change', ev => { const renderSheet = () => setTimeout(window.renderSheet || (() => {}), 0), render = () => setTimeout(window.render || (() => {}), 0); const d = ev.target && ev.target.dataset; if (d && d.wsday) { ui.wsDay = ev.target.value || today(); render(); } });
XA.wsNew = () => { const last = S.ws[S.ws.length - 1] || {}; ui.wsF = { id: null, date: ui.wsDay || today(), copy: 2, sr: wsNextSr(), mess: '', rep: '', taker: last.taker || '', vehicle: last.vehicle || '', mobile: last.mobile || '', inT: '', outT: '', gross: '', drum: '' }; ui.sheet = { kind: 'wsForm' }; renderSheet(); };
XA.wsEdit = v => { const w = S.ws.find(x => String(x.id) === String(v)); if (!w) return; ui.wsF = JSON.parse(JSON.stringify(w)); ui.sheet = { kind: 'wsForm' }; renderSheet(); };
XA.wsDel = async v => { if (!(await uiConfirm('Delete this wastage entry? A gate pass already made on CUIMS stays there.', 'Delete', true))) return; const w = S.ws.find(x => String(x.id) === String(v)); if (w) w.void = true; save(); render(); };
XS.wsForm = () => {
  const F = ui.wsF || {}, i = (k, l, t, ex) => '<label class="f">' + l + '<input type="' + (t || 'text') + '" data-wsf="' + k + '" value="' + esc(F[k] == null ? '' : F[k]) + '"' + (ex || '') + '></label>', pp = S.ppl[F.rep];
  let h = '<div class="row"><h2>' + (F.id ? 'Edit wastage' : 'New wastage') + '</h2><button class="btn sm ghost" data-a="closeSheet">Cancel</button></div>';
  h += '<div class="grid2">' + i('date', 'Date', 'date') + i('sr', 'Gate pass Sr no.', 'number') + '</div><div class="grid2">' + i('copy', 'Copy no.', 'number') + '<div></div></div>';
  h += '<label class="f">Mess<input type="text" list="wsMess" data-wsf="mess" value="' + esc(F.mess || '') + '"></label><datalist id="wsMess">' + messList().map(m => '<option value="' + esc(m) + '">').join('') + '</datalist>';
  h += '<div class="grid2">' + i('rep', 'Mess representative emp code', 'text', ' style="text-transform:uppercase"') + '<button class="btn sm" style="align-self:end" data-a="pplLook">Fetch from CUIMS</button></div>';
  h += '<div class="grid2"><label class="f">Name<input type="text" data-pplf="name" value="' + esc(pp ? pp.name : '') + '"></label><label class="f">Designation<input type="text" data-pplf="desig" value="' + esc(pp ? pp.desig : '') + '"></label></div><label class="f">Department<input type="text" data-pplf="dept" value="' + esc(pp ? pp.dept || '' : '') + '"></label>';
  if (pp && pp.dept && !/hostel\s*mess/i.test(pp.dept)) h += '<div class="note" style="color:#C8184A">' + ico('alert', 14) + ' Department is not Hostel Mess. Check the representative.</div>';
  h += '<div class="sect">Taken by</div><label class="f">Name<input type="text" list="wsTk" data-wsf="taker" value="' + esc(F.taker || '') + '"></label><datalist id="wsTk">' + S.takers.map(x => '<option value="' + esc(x.name) + '">' + esc(x.vehicle + ' · ' + x.mobile) + '</option>').join('') + '</datalist>';
  h += '<div class="grid2">' + i('vehicle', 'Vehicle', 'text', ' style="text-transform:uppercase"') + i('mobile', 'Mobile', 'tel') + '</div><div class="grid2">' + i('inT', 'In time', 'time') + i('outT', 'Out time', 'time') + '</div>';
  h += '<div class="grid2">' + i('gross', 'Gross KG', 'number', ' step="0.01"') + i('drum', 'Empty drums KG', 'number', ' step="0.01"') + '</div><div class="card pad"><div class="note">Net weight</div><b style="font-size:22px">' + fmtN(nmb(F.gross) - nmb(F.drum)) + ' KG</b></div>';
  h += '<button class="btn main" style="width:100%;margin-top:10px" data-a="wsSave">Save entry</button>';
  return h;
};
document.addEventListener('change', ev => { const renderSheet = () => setTimeout(window.renderSheet || (() => {}), 0), render = () => setTimeout(window.render || (() => {}), 0); const d = ev.target && ev.target.dataset; if (!d) return;
  if (d.wsf && ui.wsF) { let v = ev.target.value; if (d.wsf === 'rep' || d.wsf === 'vehicle') v = v.trim().toUpperCase(); ui.wsF[d.wsf] = v;
    if (d.wsf === 'taker') { const x = S.takers.find(k => k.name.toLowerCase() === v.trim().toLowerCase()); if (x) { ui.wsF.vehicle = x.vehicle; ui.wsF.mobile = x.mobile; } }
    if (d.wsf === 'vehicle' || d.wsf === 'mobile') { const x = S.takers.find(k => (d.wsf === 'vehicle' ? k.vehicle === v : k.mobile === v)); if (x && !ui.wsF.taker) ui.wsF.taker = x.name; }
    if (['rep', 'taker', 'vehicle', 'gross', 'drum', 'mobile'].includes(d.wsf)) renderSheet(); }
  if (d.pplf && ui.wsF && ui.wsF.rep) { R2(); const e = ui.wsF.rep; S.ppl[e] = S.ppl[e] || {}; S.ppl[e][d.pplf] = ev.target.value.trim(); S.ppl[e].at = new Date().toISOString(); save(); if (d.pplf === 'dept') renderSheet(); } });
XA.wsSave = () => {
  R2(); const F = ui.wsF; if (!F) return; const miss = ['mess', 'rep', 'taker', 'vehicle', 'gross', 'drum'].filter(k => !String(F[k] || '').trim());
  if (miss.length) { toast('Fill: ' + miss.join(', ')); return; } if (nmb(F.gross) < nmb(F.drum)) { toast('Gross must be more than empty drums.'); return; }
  if (S.ws.some(w => !w.void && String(w.sr) === String(F.sr) && w.id !== F.id)) { toast('Sr no. ' + F.sr + ' is already used.'); return; }
  F.net = r1(nmb(F.gross) - nmb(F.drum)); F.taker = String(F.taker).trim(); F.mess = String(F.mess).trim();
  if (F.id) { const i = S.ws.findIndex(w => w.id === F.id); if (i >= 0) S.ws[i] = F; } else { F.id = nid(); F.at = new Date().toISOString(); S.ws.push(F); }
  const k = S.takers.findIndex(x => x.name.toLowerCase() === F.taker.toLowerCase()), tk = { name: F.taker, vehicle: F.vehicle, mobile: F.mobile }; if (k >= 0) S.takers[k] = tk; else S.takers.push(tk);
  ui.wsDay = F.date; ui.sheet = null; save(); renderSheet(); render(); toast('Saved. Sr ' + F.sr + ' · ' + fmtN(F.net) + ' KG');
};
XA.pplLook = () => { const F = ui.wsF; if (!F || !F.rep) { toast('Type the emp code first.'); return; } let c = String(F.rep).trim().toUpperCase(); if (/^\d+$/.test(c)) c = 'GA' + c; F.rep = c; gpRun({ kind: 'who', who: 'emp', url: GP_URL, emp: c }); };
function gpRun(j) { j.id = j.id || nid(); j.phase = 'run'; if (!N || !N.gpStart) { toast('Gate pass automation needs the new app (APK).'); return false; } R2().gpLast = j; save(true); N.gpStart(JSON.stringify(j)); return true; }
XA.gpCheck = v => { const w = S.ws.find(x => String(x.id) === String(v)); if (!w) return; ui.gpW = w.id; ui.sheet = { kind: 'gpCheckSh' }; renderSheet(); };
XS.gpCheckSh = () => { const w = S.ws.find(x => x.id === ui.gpW); if (!w) return ''; const row = (k, v) => '<div class="row" style="align-items:flex-start;gap:12px;border-bottom:1px solid #eee;padding:7px 0"><span class="note" style="min-width:120px">' + k + '</span><b style="text-align:right;word-break:break-word">' + esc(v) + '</b></div>';
  return '<div class="row"><h2>Final check</h2><button class="btn sm ghost" data-a="closeSheet">Cancel</button></div><div class="note">These go into CUIMS (staff2027) exactly like this. After filling, the portal stays open for you to check, and it saves only when you tap Add & Save there.</div>' +
    row('Select Type', 'Non-Returnable GatePass') + row('Vendor', 'Other') + row('Vendor / Service Ctr. Name', w.taker) + row('Requested By', w.rep + (pplOf(w.rep) ? ' (' + pplOf(w.rep).name + ')' : '')) + row('Issue Type', 'Other') + row('Issue To', wsIssueTo(w)) + row('Reason', 'For Sale') + row('Remarks', wsRemarks(w)) +
    row('Item', 'KM:767 FOOD WASTE') + row('Item description', wsRemarks(w)) + row('Unit / Qty / Rate', 'KG / ' + fmtN(wsNet(w)) + ' / blank') +
    '<button class="btn main" style="width:100%;margin-top:12px" data-a="gpGo">Open CUIMS and fill</button>'; };
XA.gpGo = () => { const w = S.ws.find(x => x.id === ui.gpW); if (!w) return; ui.sheet = null; renderSheet();
  gpRun({ kind: 'gp', who: 'emp', url: GP_URL, ws: w.id, f: { taker: String(w.taker).toUpperCase(), emp: w.rep, issueTo: wsIssueTo(w), remarks: wsRemarks(w), net: wsNet(w) } }); };
XA.gpSt = v => { const w = S.ws.find(x => String(x.id) === String(v)); if (!w || !w.gp) return; gpRun({ kind: 'st', who: 'emp', url: GP_URL, ws: w.id, no: w.gp.no }); };
XA.gpAppr = async v => { const w = S.ws.find(x => String(x.id) === String(v)); if (!w || !w.gp) return;
  if (!/^approved/i.test(w.gp.hod || '') && !(await uiConfirm('HOD approval is not seen yet for ' + w.gp.no + '. Open the manager approval page anyway?', 'Open'))) return;
  gpRun({ kind: 'appr', who: 'mgr', url: GP_APPR, ws: w.id, no: w.gp.no }); };
(function hookEvents() {
  const prev = window.onSiteEvent;
  window.onSiteEvent = function (raw) { let e = null; try { e = JSON.parse(raw); } catch (x) {}
    if (e && e.gpId !== undefined && /^(gp|who)/.test(e.type) || (e && e.type === 'who')) { try { gpEvent(e); } catch (x) {} return; }
    return prev && prev(raw); };
})();
function gpEvent(e) {
  R2(); const j = S.r2.gpLast || {}, w = S.ws.find(x => x.id === j.ws);
  if (e.type === 'gpSaved' && w) { w.gp = Object.assign(w.gp || {}, { no: e.no, at: e.at }); toast('Gate pass ' + e.no + ' saved'); }
  else if (e.type === 'gpStatus' && w) { w.gp = Object.assign(w.gp || {}, { hod: e.hod, mgmt: e.mgmt, checkedAt: e.at }); if (/^approved/i.test(e.mgmt || '')) w.gp.approved = true; }
  else if (e.type === 'gpApproved' && w) { w.gp = Object.assign(w.gp || {}, { approved: true, apprAt: e.at }); toast('Approved ' + (w.gp.no || '')); }
  else if (e.type === 'who' && j.emp) { const code = String(e.emp || j.emp).toUpperCase(); if (e.name) { S.ppl[code] = Object.assign(S.ppl[code] || {}, { name: e.name, dept: e.dept || '', desig: e.desig || '', at: e.at }); if (code !== j.emp) S.ppl[j.emp] = S.ppl[code]; if (ui.wsF && String(ui.wsF.rep).toUpperCase() === String(j.emp).toUpperCase()) ui.wsF.rep = code; toast('Found ' + e.name + (e.dept && !/hostel\s*mess/i.test(e.dept) ? ' · NOT Hostel Mess' : '')); } else toast('Not found on CUIMS. Type the name.'); }
  else if (e.type === 'gpFail') toast(e.msg || 'Stopped');
  save(); render(); if (ui.sheet) renderSheet();
}

/* ---------- gate pass portal logins (saved on the phone only) ---------- */
XS.gpLogin = () => { let c = {}; try { c = N && N.credInfo ? JSON.parse(N.credInfo()) : {}; } catch (e) {}
  const blk = (k, l) => { const x = c[k] || {}; return '<div class="sect">' + l + '</div><label class="f">User Id<input type="text" data-gpc="' + k + '|u" value="' + esc(x.u || '') + '"></label><label class="f">Password ' + (x.has ? '(saved)' : '') + '<input type="password" data-gpc="' + k + '|p" placeholder="' + (x.has ? 'Leave empty to keep' : '') + '"></label>'; };
  return '<div class="row"><h2>Gate pass logins</h2><button class="btn sm ghost" data-a="closeSheet">Done</button></div><div class="note">New portal staff2027.cuchd.in. Saved only on this phone, never in the cloud. Leave empty to use the Issue / Manager logins.</div>' + blk('emp2', 'My login (gate pass)') + blk('mgr2', 'Manager login (approval, ' + esc(R2().mgrEmp) + ')') + '<button class="btn main" style="width:100%;margin-top:10px" data-a="gpcSave">Save</button>'; };
XA.gpcSave = () => { if (!N || !N.setCred) { toast('Needs the app (APK).'); return; } ['emp2', 'mgr2'].forEach(k => { const u = (document.querySelector('[data-gpc="' + k + '|u"]') || {}).value || '', p = (document.querySelector('[data-gpc="' + k + '|p"]') || {}).value || ''; if (u.trim()) N.setCred(k, u.trim().toUpperCase(), p ? p : '__keep__', true); }); toast('Saved on this phone.'); ui.sheet = null; renderSheet(); };

/* ---------- drawer and dashboard entry points ---------- */
(function () { const prev = window.XD; window.XD = function (item) { return (prev ? prev(item) : '') +
  item('goSend', 'Reports & emails', 'Daily, parts, month closing', '<path d="M4 4h16v16H4z"/><path d="M4 7l8 6 8-6"/>') +
  item('goWs', 'Wastage & gate passes', 'Entry, CUIMS gate pass, approval', '<path d="M3 7h18M6 7v13h12V7M9 7V4h6v3"/>') +
  item('goExp', 'Expiry tracker', 'Expired, 15 days, 45 days', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>') +
  item('goGpLogin', 'Gate pass logins', 'staff2027 User Id and password', '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>') +
  item('openGmail', 'Office Gmail', 'Opens in its own safe window', '<path d="M4 6h16v12H4z"/><path d="M4 6l8 7 8-7"/>'); }; })();
function goView(v) { ui.drawer = false; try { renderDrawer(); } catch (e) {} ui.view = v; render(); window.scrollTo(0, 0); }
XA.goWs = () => goView('ws'); XA.goExp = () => goView('expiry');
const _goSend = XA.goSend; XA.goSend = v => { ui.drawer = false; try { renderDrawer(); } catch (e) {} _goSend(v); };
XA.goGpLogin = () => { ui.drawer = false; try { renderDrawer(); } catch (e) {} ui.sheet = { kind: 'gpLogin' }; renderSheet(); };
XA.openGmail = () => { ui.drawer = false; try { renderDrawer(); } catch (e) {} if (N && N.gmailOpen) N.gmailOpen(); else window.open('https://mail.google.com/', '_blank'); };

/* ---------- entry cards on the Reports tab (also in the side menu) ---------- */
(function () {
  const card = (a, k, t, s) => '<button class="card row2" data-a="' + a + '">' + nic(k, 'rep', 40, 13, 20) + '<span><b>' + t + '</b><span>' + s + '</span></span>' + ico('right', 18) + '</button>';
  const _vRep = vRep;
  vRep = function () {
    const h = _vRep(), add = '<div class="sect c-rep">Daily tasks · reports & emails</div>' + card('goSend', 'rep', 'Reports & emails', 'HV count · Other count · Wastage · Expiry — daily, parts, month closing') +
      card('goWs', 'tasks', 'Wastage & gate passes', 'New entry, CUIMS gate pass, manager approval') + card('goExp', 'clock', 'Expiry tracker (reports)', 'Expired · within 15 · 16–45 days');
    const i = h.indexOf('<main>'); return i < 0 ? h + add : h.slice(0, i + 6) + add + h.slice(i + 6);
  };
})();

/* ---------- Settings: one group for the new parts ---------- */
(function () {
  const row = (a, l, sub, bg, fg, d) => '<button class="srow" data-a="' + a + '"><span class="ic" style="background:' + bg + ';color:' + fg + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg></span><span class="tx"><b>' + l + '</b><span>' + sub + '</span></span><span class="chev">' + ico('right', 18) + '</span></button>';
  const _vSet = vSet;
  vSet = function () { const h = _vSet(); if (ui.setPage) return h;
    const add = '<div class="sect">Gate pass, reports & email</div><div class="card" style="overflow:hidden">' +
      row('goGpLogin', 'Gate pass logins (staff2027)', 'My User Id and Manager User Id for gate pass and approval', '#FBE6E9', '#8E1B2A', '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>') +
      row('xsOpen', 'Report style & my details', 'Name, words next to name, watermark', '#F7EFD9', '#8A6A1F', '<path d="M4 20h16M6 16l9-9 3 3-9 9H6z"/>') +
      row('scRecip', 'Email recipients', 'To and Cc for each of the 4 reports', '#E5EDFD', '#1D4ED8', '<path d="M4 6h16v12H4z"/><path d="M4 6l8 7 8-7"/>') +
      row('openGmail', 'Office Gmail sign-in', 'mess.executive Gmail, in its own safe window', '#E3F4EC', '#0B5E3D', '<path d="M4 6h16v12H4z"/><path d="M4 6l8 7 8-7"/>') +
      row('dataToPhone', 'Save all data to phone', 'One file in Downloads', '#EFEDE8', '#3A3E45', '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>') + '</div>';
    const i = h.indexOf('<div class="sect">Data and safety'); return i < 0 ? h : h.slice(0, i) + add + h.slice(i); };
})();
XA.scRecip = () => { ui.sheet = { kind: 'scRecipSh' }; renderSheet(); };
XS.scRecipSh = () => { const R = R2();
  return '<div class="row"><h2>Email recipients</h2><button class="btn sm ghost" data-a="closeSheet">Done</button></div><div class="note">Separate many emails with commas. Used every time you prepare that report.</div>' +
    Object.keys(T4).map(t => '<div class="sect">' + esc(T4[t].name) + '</div><label class="f">To<input type="text" data-rcp="to|' + t + '" value="' + esc(R.to[t] || '') + '"></label><label class="f">Cc<input type="text" data-rcp="cc|' + t + '" value="' + esc(R.cc[t] || '') + '"></label>').join(''); };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (!d || !d.rcp) return; const [k, t] = d.rcp.split('|'); R2()[k][t] = ev.target.value.trim(); save(); });

/* screens use the same page padding as the rest of the app */
['send', 'ws', 'expiry'].forEach(k => { const f = XV[k]; XV[k] = function () { const h = f(); const i = h.indexOf('</header>'); return i < 0 ? '<main>' + h + '</main>' : h.slice(0, i + 9) + '<main>' + h.slice(i + 9) + '</main>'; }; });

/* ---------- gate pass: slow verified fill, app preview with auto-check ---------- */
function gpR() { ui.gpR = ui.gpR || { steps: {}, rows: null, phase: 'run', n: 12 }; return ui.gpR; }
const GP_LABELS = [['type', 'Select Type'], ['vtype', 'Vendor / Service'], ['vendor', 'Vendor name'], ['req', 'Requested By'], ['ittype', 'Issue Type'], ['issueto', 'Issue To'], ['reason', 'Reason'], ['remarks', 'Remarks'], ['item', 'Item'], ['qty', 'Qty'], ['rate', 'Rate'], ['desc', 'Item description']];
function gpJobSet(patch) { if (!N || !N.gpGet || !N.gpSet) return false; let j = {}; try { j = JSON.parse(N.gpGet() || '{}'); } catch (e) {} Object.assign(j, patch); N.gpSet(JSON.stringify(j)); return true; }
XV.gprun = function () {
  const R = gpR(), w = S.ws.find(x => x.id === ui.gpW) || {}, ic = st => '<span class="gpi ' + st + '">' + (st === 'ok' ? '✓' : st === 'bad' ? '✕' : st === 'run' ? '…' : '○') + '</span>';
  const head = t => '<header class="top"><div><button class="btn sm ghost" data-a="gpBack">‹ Back</button><h1 style="margin-top:10px">' + t + '</h1><div class="sub">' + esc([w.mess, 'Sr ' + (w.sr || ''), fmtN(wsNet(w)) + ' KG'].join(' · ')) + '</div></div></header><main>';
  let h = '';
  if (R.phase === 'run') {
    const done = GP_LABELS.filter(([k]) => R.steps[k] && R.steps[k].state !== 'run').length, n = GP_LABELS.length;
    h = head('Creating gate pass') + '<div class="card pad"><div class="row"><b>Step ' + Math.min(n, done + 1) + ' of ' + n + '</b><span class="note">CUIMS works in the background</span></div><div class="gpbar"><i style="width:' + Math.round(done / n * 100) + '%"></i></div></div><div class="card pad">' +
      GP_LABELS.map(([k, l]) => { const s = R.steps[k] || {}; return '<div class="gprow">' + ic(s.state || 'wait') + '<span class="gpk">' + l + '</span><span class="gpv' + (s.state ? '' : ' dim') + '">' + esc(s.got || (s.state === 'run' ? 'Typing, then reading back' : '')) + '</span></div>'; }).join('') +
      '</div><div class="note" style="margin:6px 4px">Each box: type, wait for CUIMS, read it back. Up to 3 tries.</div><div class="grid2"><button class="btn" data-a="gpView">View on CUIMS</button><button class="btn" data-a="gpStop">Stop</button></div>';
  } else if (R.phase === 'check') {
    const rows = R.rows || [], bad = rows.filter(r => !r.ok);
    h = head('Check before save') + '<div class="gpsum"><div><b style="color:#168250">' + (rows.length - bad.length) + '</b><span>Match</span></div><div><b style="color:' + (bad.length ? '#C8184A' : '#15141C') + '">' + bad.length + '</b><span>Problems</span></div><div><b>' + fmtN(wsNet(w)) + '</b><span>Net KG</span></div></div><div class="card pad">' +
      rows.map(r => '<div class="gprow' + (r.ok ? '' : ' gpbad') + '">' + ic(r.ok ? 'ok' : 'bad') + '<span class="gpk">' + esc(r.l) + '</span><span class="gpv">' + esc(r.ok ? r.got : r.want) + (r.ok ? '' : '<small>CUIMS shows: ' + esc(r.got || 'empty') + '</small>') + '</span></div>').join('') + '</div>' +
      (bad.length ? '<button class="btn main" style="width:100%" data-a="gpRetry">Try the ' + bad.length + ' box' + (bad.length > 1 ? 'es' : '') + ' again</button><button class="btn" style="width:100%;margin-top:8px" data-a="gpView">Fix on CUIMS myself</button><button class="btn" style="width:100%;margin-top:8px;opacity:.45" disabled>Add & Save (locked)</button>'
        : '<button class="btn main" style="width:100%" data-a="gpSave">Add & Save on CUIMS</button><button class="btn" style="width:100%;margin-top:8px" data-a="gpView">View on CUIMS first</button>');
  } else if (R.phase === 'saving') h = head('Saving…') + '<div class="card pad"><div class="note">Adding the item and saving on CUIMS. Waiting for the pass number.</div><div class="gpbar"><i style="width:80%"></i></div></div><button class="btn" style="width:100%" data-a="gpView">View on CUIMS</button>';
  else if (R.phase === 'saved') { const g = w.gp || {};
    h = head('Gate pass saved') + '<div class="card pad" style="text-align:center"><div class="note">Pass number</div><div style="font-size:30px;font-weight:800;letter-spacing:-.5px">' + esc(g.no || R.no || '') + '</div>' + (R.verified ? '<span class="jtag ok">Found in Gate Pass History</span>' : '<span class="jtag">Checking Gate Pass History…</span>') + '</div>' +
      '<div class="card pad"><div class="gprow">' + ic(/^approved/i.test(g.hod || '') ? 'ok' : 'run') + '<span class="gpk">HOD</span><span class="gpv">' + esc(g.hod || 'Pending') + '</span></div><div class="gprow">' + ic(/^approved/i.test(g.mgmt || '') ? 'ok' : 'run') + '<span class="gpk">Management</span><span class="gpv">' + esc(g.mgmt || 'Pending') + '</span></div></div>' +
      '<button class="btn main" style="width:100%" data-a="wsNewFromGp">Next wastage entry</button><button class="btn" style="width:100%;margin-top:8px" data-a="gpBack">Back to wastage list</button>'; }
  else h = head('Stopped') + '<div class="card pad"><div class="note" style="color:#C8184A">' + esc(R.msg || 'Stopped.') + '</div></div><button class="btn main" style="width:100%" data-a="gpView">Open CUIMS</button><button class="btn" style="width:100%;margin-top:8px" data-a="gpBack">Back</button>';
  return h + '</main>';
};
XA.gpBack = () => { ui.view = 'ws'; render(); };
XA.gpView = () => { if (N && N.gpShow) N.gpShow('emp'); else if (N && N.openSite) N.openSite(); };
XA.gpStop = () => { gpJobSet({ phase: 'stopped' }); const R = gpR(); R.phase = 'stop'; R.msg = 'You stopped it. Nothing was saved on CUIMS.'; render(); };
XA.gpRetry = () => { const R = gpR(), bad = (R.rows || []).filter(r => !r.ok).map(r => r.k); bad.forEach(k => R.steps[k] = { state: 'wait' }); R.phase = 'run'; gpJobSet({ phase: 'retry', retry: bad }); render(); };
XA.gpSave = () => { const R = gpR(); R.phase = 'saving'; gpJobSet({ phase: 'save' }); render(); };
XA.wsNewFromGp = () => { ui.view = 'ws'; render(); XA.wsNew(); };
XA.gpGo = () => { const w = S.ws.find(x => x.id === ui.gpW); if (!w) return; ui.sheet = null; renderSheet(); ui.gpR = { steps: {}, rows: null, phase: 'run' };
  if (gpRun({ kind: 'gp', who: 'emp', bg: true, url: GP_URL, ws: w.id, known: S.ws.filter(x => x.gp && x.gp.no).map(x => x.gp.no), f: { taker: String(w.taker).toUpperCase(), emp: w.rep, issueTo: wsIssueTo(w), remarks: wsRemarks(w), net: wsNet(w), date: w.date } })) { ui.view = 'gprun'; render(); window.scrollTo(0, 0); } };
(function () { const prev = window.onSiteEvent; window.onSiteEvent = function (raw) { let e = null; try { e = JSON.parse(raw); } catch (x) {}
  if (e && /^gp(Step|Check|Verified|Saved|Fail|Stopped)$/.test(e.type) && e.kind === 'gp') { const R = gpR();
    if (e.type === 'gpStep') { R.steps[e.k] = { state: e.state, got: e.got }; if (R.phase !== 'run') R.phase = 'run'; }
    else if (e.type === 'gpCheck') { R.rows = e.rows; R.phase = 'check'; }
    else if (e.type === 'gpSaved') { R.phase = 'saved'; R.no = e.no; }
    else if (e.type === 'gpVerified') { R.verified = e.found; const w = S.ws.find(x => x.id === ui.gpW); if (w && w.gp) { if (e.hod) w.gp.hod = e.hod; if (e.mgmt) w.gp.mgmt = e.mgmt; save(); } }
    else if (e.type === 'gpFail') { R.phase = 'stop'; R.msg = e.msg; }
    if (ui.view === 'gprun') render(); }
  return prev && prev(raw); }; })();

/* ---------- fetch gate pass numbers already made on CUIMS, then pick ---------- */
XA.gpFind = v => { const d = v || ui.wsDay || today(); ui.gpFindDay = d; if (gpRun({ kind: 'find', who: 'emp', bg: true, url: GP_URL, from: d, to: d })) toast('Reading Gate Pass History for ' + fmtLong(d) + '…'); };
function gpCands(w, rows) { const used = new Set(S.ws.filter(x => x !== w && x.gp && x.gp.no).map(x => x.gp.no.toUpperCase())), T = String(w.taker || '').trim().toUpperCase(), num = n => +((String(n).match(/\/(\d+)$/) || [0, 0])[1]);
  return rows.filter(r => !used.has(r.no.toUpperCase())).map(r => Object.assign({ score: (r.provider.trim().toUpperCase() === T ? 2 : 0) + (/sale/i.test(r.reason) ? 1 : 0) }, r)).sort((a, b) => b.score - a.score || num(b.no) - num(a.no)); }
XS.gpPick = () => { const rows = ui.gpList || [], d = ui.gpFindDay || ui.wsDay || today(), L = S.ws.filter(w => w.date === d && !w.void), pick = ui.gpPickSel || {};
  let h = '<div class="row"><h2>Gate pass numbers</h2><button class="btn sm ghost" data-a="closeSheet">Cancel</button></div><div class="note">' + rows.length + ' NRGP gate passes on CUIMS for ' + fmtLong(d) + '. Best match is picked for each entry. Change any, then Save.</div>';
  L.forEach(w => { const C = gpCands(w, rows), cur = pick[w.id] != null ? pick[w.id] : (w.gp && w.gp.no) || (C[0] && C[0].score >= 2 ? C[0].no : '');
    h += '<div class="card pad" style="margin-top:10px"><div class="row"><b>' + esc(w.mess) + ' · Sr ' + esc(w.sr) + '</b><b>' + fmtN(wsNet(w)) + ' KG</b></div><div class="note">' + esc(w.taker) + ' · ' + esc(w.vehicle || '') + '</div>' +
      '<label class="f">Gate pass no.<select data-gpsel="' + w.id + '"><option value="">Not assigned</option>' + (w.gp && w.gp.no && !C.some(r => r.no === w.gp.no) ? '<option value="' + esc(w.gp.no) + '" selected>' + esc(w.gp.no) + ' (current)</option>' : '') +
      C.map(r => '<option value="' + esc(r.no) + '"' + (r.no === cur ? ' selected' : '') + '>' + esc(r.no + ' · ' + r.provider + ' · ' + r.reason + (r.score >= 2 ? ' · match' : '')) + '</option>').join('') + '</select></label></div>'; });
  if (!L.length) h += '<div class="note" style="margin-top:10px">No wastage entries on this day in the app.</div>';
  return h + '<button class="btn main" style="width:100%;margin-top:12px" data-a="gpPickSave">Save numbers</button>'; };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (!d || !d.gpsel) return; ui.gpPickSel = ui.gpPickSel || {}; ui.gpPickSel[d.gpsel] = ev.target.value; });
XA.gpPickSave = () => { const rows = ui.gpList || [], d = ui.gpFindDay || ui.wsDay || today(); let n = 0, dup = {};
  document.querySelectorAll('#sheet [data-gpsel]').forEach(sel => { const w = S.ws.find(x => String(x.id) === sel.dataset.gpsel), no = sel.value; if (!w) return; if (no && dup[no]) { toast(no + ' picked twice. Fix it first.'); n = -999; return; } if (no) dup[no] = 1;
    if (!no) { if (w.gp && w.gp.no) { w.gp = null; n++; } return; } const r = rows.find(x => x.no === no) || {}; w.gp = Object.assign({}, w.gp && w.gp.no === no ? w.gp : {}, { no, hod: /^approved/i.test(r.hod || '') ? 'Approved' : r.hod ? (/unapproved/i.test(r.hod) ? 'UnApproved' : 'Pending') : (w.gp || {}).hod, mgmt: /^approved/i.test(r.mgmt || '') ? 'Approved' : r.mgmt ? 'Pending' : (w.gp || {}).mgmt, from: 'history' }); if (/^approved/i.test(r.mgmt || '')) w.gp.approved = true; n++; });
  if (n < 0) return; ui.gpPickSel = null; ui.sheet = null; save(); renderSheet(); ui.view = 'ws'; ui.wsDay = d; render(); toast(n ? 'Saved ' + n + ' gate pass number' + (n > 1 ? 's' : '') : 'Nothing changed'); };
(function () { const prev = window.onSiteEvent; window.onSiteEvent = function (raw) { let e = null; try { e = JSON.parse(raw); } catch (x) {}
  if (e && e.type === 'gpList') { ui.gpList = e.rows || []; ui.gpFindDay = e.from || ui.gpFindDay || ui.wsDay || today(); ui.gpPickSel = null; if (ui.view === 'gprun') ui.view = 'ws'; render(); ui.sheet = { kind: 'gpPick' }; renderSheet(); return; }
  return prev && prev(raw); }; })();

/* ---------- email: Gmail stays behind the app; the app checks it and sends ---------- */
function htmlTree(html) { try { const d = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html').body.firstChild;
  const walk = n => n.nodeType === 3 ? n.textContent : n.nodeType === 1 ? [n.tagName.toLowerCase(), Object.fromEntries([...n.attributes].map(a => [a.name, a.value])), [...n.childNodes].map(walk).filter(x => x !== null)] : null;
  return JSON.stringify([...d.childNodes].map(walk).filter(x => x !== null)); } catch (e) { return ''; } }
window.jvMailState = raw => { let o = raw; try { if (typeof o === 'string') o = JSON.parse(o); } catch (e) { o = { ok: false }; } const M = ui.mail; if (!M) return; M.st = o;
  if (o && o.sent && !M.sent) { M.sent = true; const R = R2(); R.log.push({ t: M.t, subj: M.subject, at: new Date().toISOString(), files: M.files, sent: true }); save(); toast('Email sent'); }
  if (ui.view === 'mailrun') render(); };
window.jvMailCheck = () => { if (!ui.mail) return; ui.view = 'mailrun'; render(); if (N && N.gmailCheck) N.gmailCheck(); };
function mailPoll() { clearInterval(mailPoll.t); let n = 0; mailPoll.t = setInterval(() => { n++; if (!ui.mail || ui.mail.sent || n > 60 || ui.view !== 'mailrun') { clearInterval(mailPoll.t); return; } if (N && N.gmailCheck) N.gmailCheck(); }, 3000); }
function mailChecks() { const M = ui.mail, o = M.st || {}, rec = o.rec || [], fl = (o.files || []).map(x => x.toLowerCase());
  const has = L => L.every(a => rec.includes(a));
  return [['To', M.to.join(', '), !!o.ok && has(M.to)], ['Cc', M.cc.join(', ') || 'none', !!o.ok && has(M.cc)], ['Subject', M.subject, !!o.ok && o.subject === M.subject],
    ['Message', o.table && o.sig ? 'Dear Sir, numbers table, signature' : o.bodyLen ? 'Filled (plain)' : 'Empty', !!o.ok && o.bodyLen > 40 && o.sig]]
    .concat(M.files.map(f => ['Attachment', f, fl.includes(f.toLowerCase()) && !o.uploading])); }
XV.mailrun = function () {
  const M = ui.mail; if (!M) { ui.view = 'send'; return XV.send(); }
  const C = M.st ? mailChecks() : [], bad = C.filter(c => !c[2]).length, ic = ok => '<span class="gpi ' + (M.st ? (ok ? 'ok' : 'bad') : 'run') + '">' + (M.st ? (ok ? '✓' : '✕') : '…') + '</span>';
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="mailBack">‹ Back</button><h1 style="margin-top:10px">' + (M.sent ? 'Email sent' : 'Check before send') + '</h1><div class="sub">' + esc(M.subject) + '</div></div></header><main>';
  if (M.sent) h += '<div class="card pad" style="text-align:center"><span class="gpi ok" style="width:44px;height:44px;font-size:22px">✓</span><div style="font-weight:700;margin-top:8px">Gmail says: Message sent</div><div class="note">To ' + esc(M.to.join(', ')) + '</div></div><button class="btn main" style="width:100%" data-a="mailBack">Done</button>';
  else {
    h += '<div class="gpsum"><div><b style="color:#168250">' + (C.length - bad) + '</b><span>Ready</span></div><div><b style="color:' + (bad ? '#C8184A' : '#15141C') + '">' + (M.st ? bad : '…') + '</b><span>Not yet</span></div><div><b>' + M.files.length + '</b><span>Files</span></div></div>';
    h += '<div class="card pad">' + (M.st ? C.map(c => '<div class="gprow' + (c[2] ? '' : ' gpbad') + '">' + ic(c[2]) + '<span class="gpk">' + c[0] + '</span><span class="gpv">' + esc(c[1]) + '</span></div>').join('') : '<div class="note">Opening Gmail in the background and filling the email…</div>') + '</div>';
    if (M.st && !M.st.ok) h += '<div class="note" style="color:#C8184A;margin:6px 4px">Gmail is not ready (sign in once with Show Gmail).</div>';
    h += M.st && !bad ? '<button class="btn main" style="width:100%" data-a="mailSend">Send now</button>' : '<button class="btn" style="width:100%;opacity:.45" disabled>Send now (waits for all green)</button>';
    h += '<div class="grid2" style="margin-top:8px"><button class="btn" data-a="mailShow">Show Gmail</button><button class="btn" data-a="mailRecheck">Check again</button></div>';
    if (M.st && C.some(c => c[0] === 'Attachment' && !c[2])) h += '<div class="note" style="margin:6px 4px">Files missing? Tap Show Gmail, tap the clip: your report files are picked by themselves. Then tap Check & send in app.</div>';
  }
  return h + '</main>';
};
XA.mailBack = () => { ui.view = 'send'; render(); };
XA.mailShow = () => { if (N && N.gmailShow) N.gmailShow(true); };
XA.mailRecheck = () => { if (N && N.gmailCheck) N.gmailCheck(); toast('Checking Gmail…'); };
XA.mailSend = async () => { const M = ui.mail; if (!M) return; if (!(await uiConfirm('Send "' + M.subject + '" to ' + M.to.join(', ') + '?', 'Send'))) return; if (N && N.gmailSend) { N.gmailSend(); toast('Sending…'); setTimeout(() => N.gmailCheck && N.gmailCheck(), 7000); } };
