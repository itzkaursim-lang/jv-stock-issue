/* JV StoreOps · gate pass approvals inside the app (CUIMS works hidden in the background) */
(function () {
'use strict';
const T = (f, d) => { try { return f(); } catch (e) { return d; } };
const AP = () => { const r = R2(); r.ap = r.ap || { rows: {}, list: [], at: null }; r.ap.rows = r.ap.rows || {}; r.ap.list = r.ap.list || []; return r.ap; };
const RUN = () => R2().apRun || null;
const FROM_YEAR = 2027;
const J4 = window.JV4 || {}, li = J4.li, pl = J4.pl, vHead = J4.vHead, VIEW_TAB = J4.VIEW_TAB || {};
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const e2 = s => esc(String(s == null ? '' : s));
const n1 = v => { const x = parseFloat(v); return isNaN(x) ? '' : (Math.round(x * 10) / 10).toFixed(1); };

/* ---- read what CUIMS gives ---- */
function pDate(s) { const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(20\d\d)\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i); if (!m) return null;
  let h = +m[4]; if (m[6]) { h = h % 12; if (/pm/i.test(m[6])) h += 12; } const d = new Date(+m[3], +m[1] - 1, +m[2], h, +m[5]); return isNaN(d) ? null : d; }
const dTxt = d => d ? WD[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + ' ' + MO[d.getMonth()] + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
function pTaken(s) { s = String(s || ''); const g = re => { const m = s.match(re); return m ? m[1].trim() : ''; };
  return { name: g(/NAME\s*:\s*([^|]*)/i) || s.split('|')[0].trim(), veh: g(/VEHICLE\s*NO\s*:\s*([^|]*)/i), mob: g(/MOB(?:ILE)?\s*NO\s*:\s*([^|]*)/i) }; }
function pRm(s) { s = String(s || ''); const g = re => { const m = s.match(re); return m ? m[1].trim() : ''; };
  return { copy: g(/COPY\s*NO\s*[-:]?\s*(\d+)/i), sr: g(/SR\s*NO\s*[-:]\s*(\d+)/i), mess: g(/MESS\s*NAME\s*[-:]\s*([^|]*)/i), gross: g(/GROSS\s*WEIGHT\s*[-:]\s*([\d.]+)/i), drum: g(/EMPTY\s*DRUM\s*[-:]\s*([\d.]+)/i), net: g(/NET\s*WEIGHT\s*[-:]\s*([\d.]+)/i), inT: g(/IN\s*TIME\s*[-:]\s*([^|]*)/i), outT: g(/OUT\s*TIME\s*[-:]\s*([^|]*)/i), food: /FOOD\s*WAST/i.test(s) }; }
function pWho(s) { const m = String(s || '').match(/^(.*?)\s*\(\s*([A-Z]*\d+)\s*\)/); return m ? m[1].trim() + ' · ' + m[2] : String(s || '').trim(); }
function view(no) { const r = AP().rows[no] || { no }, d = r.d || {}, it = (d.items || [])[0] || {}, rm = pRm(d.overallremarks || it.det || ''), tk = pTaken(d.takenby), at = pDate(d.entrydate);
  const net = rm.net || it.qty || '';
  return { no, r, d, it, rm, tk, at, net: parseFloat(net) || 0, food: rm.food || /767|food\s*waste/i.test(it.code + ' ' + it.name), status: String(d.status || 'Pending').trim() || 'Pending' }; }
const pendNos = () => AP().list.filter(no => { const r = AP().rows[no]; return r && !r.done; });

/* ---- start jobs ---- */
XA.apRefresh = () => { const A = AP(), known = A.list.filter(no => A.rows[no] && A.rows[no].d);
  if (gpRun({ kind: 'apList', who: 'mgr', bg: true, url: GP_APPR, fromYear: FROM_YEAR, known })) { ui.apRead = { at: Date.now(), i: 0 }; toast('Reading pending gate passes from CUIMS…'); render(); } };
function startRun(list) { if (!list.length) return; list = list.slice().sort((a, b) => (+(String(a.no).split('/')[1]) || 0) - (+(String(b.no).split('/')[1]) || 0)); const R = R2(); R.apRun = { at: new Date().toISOString(), last: Date.now(), list: list.map(x => ({ no: x.no, act: x.act || 'A', rm: x.rm || 'OK', st: 'wait', msg: 'Waiting' })), done: false };
  if (!gpRun({ kind: 'apRun', who: 'mgr', bg: true, url: GP_APPR, list: R.apRun.list.map(x => ({ no: x.no, act: x.act, rm: x.rm })), i: 0 })) { R.apRun = null; return; }
  ui.sheet = null; renderSheet(); save(); ui.view = 'apRun'; render(); window.scrollTo(0, 0); }
XA.apStop = () => { try { const j = JSON.parse(N.gpGet() || 'null'); if (j) { j.stop = true; N.gpSet(JSON.stringify(j)); } } catch (e) {} const r = RUN(); if (r) r.stopAsk = true; save(); render(); toast('Stopping after this pass…'); };
XA.apShow = () => { try { N.gpShow('mgr'); } catch (e) {} };

/* ---- events from CUIMS ---- */
(function () { const prev = window.onSiteEvent; window.onSiteEvent = function (raw) { let e = null; try { e = JSON.parse(raw); } catch (z) {}
  const k = e && e.kind; if (!e || (k !== 'apList' && k !== 'apRun')) return prev && prev(raw);
  const A = AP(), run = RUN();
  if (e.type === 'apProg') { ui.apRead = Object.assign(ui.apRead || {}, { i: e.i, no: e.no, at: Date.now() }); if (ui.view === 'gpAppr') render(); return; }
  if (e.type === 'apList') { const seen = new Set();
    (e.rows || []).forEach(x => { const no = String(x.no).toUpperCase(); seen.add(no); const o = A.rows[no] || { no }; if (x.d) o.d = x.d; o.row = x.row; o.done = false; o.seen = e.at; A.rows[no] = o; });
    if (!e.partial) { A.list.forEach(no => { if (!seen.has(no) && A.rows[no]) A.rows[no].gone = true; }); A.list = [...seen]; } else A.list = [...new Set([...A.list, ...seen])];
    A.list.sort((a, b) => (+(b.split('/')[1]) || 0) - (+(a.split('/')[1]) || 0));
    Object.keys(A.rows).forEach(no => { if (!A.list.includes(no) && (!A.rows[no].seen || Date.now() - new Date(A.rows[no].seen) > 30 * 864e5)) delete A.rows[no]; });
    A.at = e.at; ui.apRead = null; ui.apSel = ui.apSel || {}; save(); if (ui.view === 'gpAppr' || ui.view === 'apRun') render(); toast(A.list.length ? A.list.length + ' gate pass' + (A.list.length === 1 ? '' : 'es') + ' waiting for approval' : 'No gate passes waiting for approval'); return; }
  if (e.type === 'apStep' && run) { const it = run.list.find(x => x.no === String(e.no).toUpperCase()); run.last = Date.now();
    if (it) { it.st = e.st; it.msg = e.msg || ''; if (e.st === 'ok' || e.st === 'already') { const r = A.rows[it.no]; if (r) { r.done = it.act === 'U' ? 'U' : 'A'; r.doneAt = e.at; }
      (S.ws || []).forEach(w => { if (w.gp && String(w.gp.no).toUpperCase() === it.no && it.act !== 'U') { w.gp.approved = true; w.gp.mgmt = 'Approved'; w.gp.apprAt = e.at; } }); delete (ui.apSel || {})[it.no]; } }
    save(); if (ui.view === 'apRun') render(); return; }
  if (e.type === 'apDone' && run) { run.done = true; run.stopped = !!e.stopped; run.last = Date.now(); run.list.forEach(x => { if (x.st === 'wait' && e.stopped) { x.st = 'skip'; x.msg = 'Not done · stopped'; } });
    A.list = A.list.filter(no => !(A.rows[no] && A.rows[no].done)); save(); if (ui.view === 'apRun') render(); return; }
  if (e.type === 'gpFail' || e.type === 'gpStopped') { if (k === 'apList') { ui.apRead = null; toast(e.msg || 'Stopped reading CUIMS'); render(); }
    else if (run) { run.err = e.msg || 'CUIMS stopped'; run.last = Date.now(); save(); render(); } return; }
  return prev && prev(raw); }; })();

/* ---- list ---- */
const ck = on => '<span class="apck' + (on ? ' on' : '') + '">' + (on ? '✓' : '') + '</span>';
XV.gpAppr = function () {
  const A = AP(), L = pendNos().map(view), sel = ui.apSel = ui.apSel || {}, f = ui.apF || 'all';
  Object.keys(sel).forEach(no => { if (!L.some(v => v.no === no)) delete sel[no]; });
  const F = L.filter(v => f === 'all' || (f === 'food' ? v.food : !v.food)), nSel = F.filter(v => sel[v.no]).length, kgSel = F.filter(v => sel[v.no]).reduce((s, v) => s + v.net, 0);
  const rd = ui.apRead && Date.now() - ui.apRead.at < 180e3 ? ui.apRead : null;
  let h = vHead('Approvals', 'Pending for you · since 01 Jan ' + FROM_YEAR + (A.at ? ' · read ' + clk(A.at) : ''));
  h += '<div class="apbar"><button class="btn sm" data-a="apRefresh"' + (rd ? ' disabled' : '') + '>' + (rd ? 'Reading' + (rd.i ? ' ' + rd.i + '…' : '…') : A.at ? 'Refresh from CUIMS' : 'Read from CUIMS') + '</button>' + (rd ? '<button class="btn sm ghost" data-a="apShow">Show CUIMS</button>' : '') + '</div>';
  if (!A.at && !L.length) return h + '<div class="jwc"><div class="jempty">Nothing read yet. Tap <b>Read from CUIMS</b>. It opens each pending pass in the background and brings the details here.</div></div></main>';
  const mess = new Set(L.map(v => v.rm.mess).filter(Boolean));
  h += '<div class="aphero"><div><b>' + L.length + '</b><span>Pending</span></div><div><b>' + n1(L.reduce((s, v) => s + v.net, 0)) + '</b><span>KG net</span></div><div><b>' + mess.size + '</b><span>Mess' + (mess.size === 1 ? '' : 'es') + '</span></div></div>';
  const nf = L.filter(v => v.food).length;
  h += '<div class="fchips apchips">' + [['all', 'All ' + L.length], ['food', 'Food waste ' + nf], ['oth', 'Other ' + (L.length - nf)]].map(([k, l]) => '<button class="chip' + (f === k ? ' on' : '') + '" data-a="apF" data-v="' + k + '">' + l + '</button>').join('') + '</div>';
  if (!F.length) return h + '<div class="jwc"><div class="jempty">' + (L.length ? 'Nothing in this filter.' : 'No gate passes are waiting for your approval.') + '</div></div></main>';
  const allOn = F.every(v => sel[v.no]);
  h += '<div class="apsel"><button class="apselall" data-a="apAll">' + ck(allOn) + '<b>Select all</b></button><span>' + nSel + ' of ' + F.length + ' selected</span></div>';
  h += F.map(v => '<div class="apcard' + (sel[v.no] ? ' on' : '') + '"><button class="apcbx" data-a="apTog" data-v="' + e2(v.no) + '">' + ck(sel[v.no]) + '</button><button class="aptx" data-a="apDet" data-v="' + e2(v.no) + '">' +
    '<span class="apl1"><b>' + e2(v.no) + '</b>' + pl('jpA', v.status) + '</span>' +
    '<span class="apl2">' + e2([v.rm.mess, v.food ? 'Food waste' : (v.it.name || 'Item'), v.rm.copy ? 'copy ' + v.rm.copy : '', v.rm.sr ? 'SR ' + v.rm.sr : ''].filter(Boolean).join(' · ')) + '</span>' +
    '<span class="apl3">' + e2([v.tk.name, v.tk.veh, dTxt(v.at)].filter(Boolean).join(' · ') || (v.r.row || '').slice(0, 90)) + '</span>' +
    (v.net || v.rm.gross ? '<span class="apkg">' + (v.net ? '<i>Net ' + n1(v.net) + ' KG</i>' : '') + (v.rm.gross ? '<i>Gross ' + n1(v.rm.gross) + '</i>' : '') + (v.rm.drum ? '<i>Drum ' + n1(v.rm.drum) + '</i>' : '') + '</span>' : '') + '</button></div>').join('');
  h += '<div style="height:170px"></div><div class="apfoot"><button class="btn main full" data-a="apConf"' + (nSel ? '' : ' disabled') + '>' + (nSel ? 'Approve ' + nSel + ' selected<small>Remarks: OK' + (kgSel ? ' · ' + n1(kgSel) + ' KG net' : '') + '</small>' : 'Select gate passes to approve') + '</button></div>';
  return h + '</main>';
};
XA.apF = v => { ui.apF = v; render(); };
XA.apTog = v => { const s = ui.apSel = ui.apSel || {}; if (s[v]) delete s[v]; else s[v] = 1; const y = window.scrollY; render(); window.scrollTo(0, y); };
XA.apAll = () => { const s = ui.apSel = ui.apSel || {}, f = ui.apF || 'all', F = pendNos().map(view).filter(v => f === 'all' || (f === 'food' ? v.food : !v.food)), on = F.every(v => s[v.no]); F.forEach(v => { if (on) delete s[v.no]; else s[v.no] = 1; }); const y = window.scrollY; render(); window.scrollTo(0, y); };
XA.goAppr = () => { ui.view = 'gpAppr'; render(); window.scrollTo(0, 0); if (!AP().at) XA.apRefresh(); };

/* ---- details ---- */
XA.apDet = v => { ui.apNo = v; ui.apRm = 'OK'; ui.sheet = { kind: 'apDet' }; renderSheet(); };
const kv = (k, v) => v ? '<div class="apkv"><span>' + k + '</span><b>' + e2(v) + '</b></div>' : '';
XS.apDet = function () {
  const v = view(ui.apNo), tier = (n, t) => '<div class="jtier"><em>' + n + '</em><b>' + t + '</b></div>';
  let h = '<div class="row" style="align-items:flex-start"><div><h2>' + e2(v.no) + '</h2><div class="note">Non-Returnable' + (v.food ? ' · For Sale' : '') + (v.at ? ' · ' + e2(dTxt(v.at)) : '') + '</div><div style="margin-top:6px">' + pl('jpA', v.status) + '</div></div><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
  let n = 0;
  if (v.rm.gross || v.rm.net) h += tier(++n, 'Weight') + '<div class="apwt"><div><span>GROSS</span><b>' + n1(v.rm.gross) + '</b></div><div><span>EMPTY DRUM</span><b>' + n1(v.rm.drum) + '</b></div><div class="nt"><span>NET KG</span><b>' + n1(v.rm.net || v.net) + '</b></div></div>';
  h += tier(++n, 'Pass') + '<div class="jwc apbox">' + kv('Mess', v.rm.mess) + (v.d.items || []).map(i => kv('Item', [i.code, i.name, [i.qty, i.uom].filter(Boolean).join(' ')].filter(Boolean).join(' · '))).join('') + kv('Copy · SR no.', [v.rm.copy ? 'Copy ' + v.rm.copy : '', v.rm.sr ? 'SR ' + v.rm.sr : ''].filter(Boolean).join(' · ')) + kv('In · Out time', [v.rm.inT, v.rm.outT].filter(Boolean).join(' · ')) + kv('Return by', /1900/.test(v.d.expecteddateofreturn || '') ? '' : v.d.expecteddateofreturn) + '</div>';
  h += tier(++n, 'People') + '<div class="jwc apbox">' + kv('Taken by', v.tk.name) + kv('Vehicle · Mobile', [v.tk.veh, v.tk.mob].filter(Boolean).join(' · ')) + kv('Entry by', pWho(v.d.entryby)) + kv('Requested by', pWho(v.d.requestedby)) + '</div>';
  if (v.d.overallremarks) h += '<div class="aprmfull">' + e2(v.d.overallremarks) + '</div>';
  if (!v.d.entryby) h += '<div class="note" style="margin:8px 2px">Details not read yet. Tap Refresh from CUIMS on the list.</div>';
  h += tier(++n, 'Remarks') + '<label class="aprm"><span>SENT WITH YOUR ANSWER</span><input type="text" data-aprm value="' + e2(ui.apRm || 'OK') + '"></label>';
  h += '<div class="aptwo"><button class="btn" data-a="apUn">Unapprove</button><button class="btn main" data-a="apOne">Approve</button></div>';
  return h;
};
document.addEventListener('input', ev => { if (ev.target && ev.target.hasAttribute && ev.target.hasAttribute('data-aprm')) ui.apRm = ev.target.value; });
XA.apOne = () => { const rm = String(ui.apRm || '').trim() || 'OK'; startRun([{ no: ui.apNo, act: 'A', rm }]); };
XA.apUn = async () => { const rm = String(ui.apRm || '').trim();
  if (!rm || /^ok$/i.test(rm)) { toast('Type the reason in Remarks first.'); return; }
  if (!(await uiConfirm('Unapprove ' + ui.apNo + '? Remarks: ' + rm, 'Unapprove', true))) return; startRun([{ no: ui.apNo, act: 'U', rm }]); };

/* ---- one confirm for the batch (replaces the CUIMS "Are you sure") ---- */
XA.apConf = () => { ui.sheet = { kind: 'apConf' }; renderSheet(); };
XS.apConf = function () {
  const s = ui.apSel || {}, f = ui.apF || 'all', L = pendNos().map(view).filter(v => s[v.no] && (f === 'all' || (f === 'food' ? v.food : !v.food))), kg = L.reduce((a, v) => a + v.net, 0);
  return '<h2>Approve ' + L.length + ' gate pass' + (L.length === 1 ? '' : 'es') + '?</h2><div class="note" style="margin:4px 0 12px">' + e2(L.map(v => v.no.split('/').pop()).sort((a, b) => a - b).join(' · ')) + (kg ? ' · ' + n1(kg) + ' KG net' : '') + ' · remarks OK</div>' +
    '<div class="aptwo"><button class="btn" data-a="closeSheet">Cancel</button><button class="btn main" data-a="apGo">Approve ' + L.length + '</button></div>';
};
XA.apGo = () => { const s = ui.apSel || {}, f = ui.apF || 'all', L = pendNos().map(view).filter(v => s[v.no] && (f === 'all' || (f === 'food' ? v.food : !v.food))); startRun(L.map(v => ({ no: v.no, act: 'A', rm: 'OK' }))); };

/* ---- progress and done ---- */
let tick = null;
XV.apRun = function () {
  const r = RUN(); if (!r) { ui.view = 'gpAppr'; return XV.gpAppr(); }
  clearTimeout(tick); if (!r.done) tick = setTimeout(() => { if (ui.view === 'apRun') render(); }, 5000);
  const L = r.list, ok = L.filter(x => x.st === 'ok' || x.st === 'already').length, bad = L.filter(x => x.st === 'fail' || x.st === 'check').length, fin = L.filter(x => x.st !== 'wait' && x.st !== 'work').length, un = L.every(x => x.act === 'U');
  const stale = !r.done && Date.now() - (r.last || 0) > 60e3;
  const dot = x => x.st === 'ok' || x.st === 'already' ? '<span class="apdot g">✓</span>' : x.st === 'work' ? '<span class="apdot w"></span>' : x.st === 'fail' || x.st === 'check' ? '<span class="apdot r">!</span>' : '<span class="apdot n">' + (L.indexOf(x) + 1) + '</span>';
  const pill = x => x.st === 'ok' ? pl('jpG', x.act === 'U' ? 'Unapproved' : 'Approved') : x.st === 'already' ? pl('jpG', 'Approved') : x.st === 'work' ? pl('jpN', 'Working') : x.st === 'fail' ? pl('jpR', 'Failed') : x.st === 'check' ? pl('jpA', 'Check') : x.st === 'skip' ? pl('jpN', 'Skipped') : '';
  const rows = '<div class="jwc apbox">' + L.map(x => { const v = view(x.no); return '<div class="aprow">' + dot(x) + '<span class="tx"><b>' + e2(x.no) + '</b><small class="' + (x.st === 'fail' ? 'apred' : '') + '">' + e2(r.done || x.st !== 'wait' ? x.msg : 'Waiting') + (r.done && (x.st === 'ok' || x.st === 'already') ? '' : '') + '</small>' + (r.done && (x.st === 'ok' || x.st === 'already') && (v.rm.mess || v.net) ? '<small>' + e2([v.rm.mess, v.net ? n1(v.net) + ' KG' : '', v.tk.name].filter(Boolean).join(' · ')) + '</small>' : '') + '</span>' + pill(x) + '</div>'; }).join('') + '</div>';
  let h;
  if (!r.done) {
    h = '<header class="top"><div><h1>' + (un ? 'Unapproving' : 'Approving') + ' ' + L.length + ' pass' + (L.length === 1 ? '' : 'es') + '</h1><div class="sub">CUIMS working in the background</div></div></header><main>';
    h += '<div class="jwc apbox" style="padding:12px 14px"><div class="approg"><b>' + fin + ' of ' + L.length + ' done</b><span>' + (L.length - fin > 0 ? 'about ' + Math.max(5, (L.length - fin) * 8) + ' s' : 'finishing') + '</span></div><div class="apbarp"><i style="width:' + Math.round((fin + (L.some(x => x.st === 'work') ? 0.5 : 0)) / L.length * 100) + '%"></i></div></div>' + rows;
    h += '<div class="aphid"><span class="tx"><b>' + (r.err ? 'CUIMS needs you' : stale ? 'No reply from CUIMS for a minute' : 'CUIMS is hidden') + '</b><small>' + e2(r.err || (stale ? 'It may be stuck on a page. Look at it to see why.' : 'Keep this screen open. Only these passes are touched.')) + '</small></span><button class="espill" data-a="apShow">Show CUIMS</button></div>';
    h += '<div style="height:170px"></div><div class="apfoot"><button class="btn full" data-a="apStop"' + (r.stopAsk ? ' disabled' : '') + '>' + (r.stopAsk ? 'Stopping after this pass…' : 'Stop after this pass') + '</button>' + (r.err || stale ? '<button class="btn ghost full" data-a="apEnd" style="margin-top:6px">Close this</button>' : '') + '</div>';
  } else {
    h = '<header class="top"><div></div></header><main><div class="apbig"><div class="c' + (bad && !ok ? ' r' : '') + '">' + (bad && !ok ? '!' : '✓') + '</div><h2>' + (ok ? ok + ' ' + (un ? 'unapproved' : 'approved') : 'Nothing approved') + '</h2><p>' + (bad ? bad + ' need a look · ' : '') + (r.stopped ? 'stopped by you · ' : '') + dTxt(new Date(r.at)) + '</p></div>' + rows;
    const left = pendNos();
    if (left.length) h += '<button class="aphid" data-a="apBack"><span class="tx"><b>' + left.length + ' still pending</b><small>' + e2(left.slice(0, 3).join(' · ')) + (left.length > 3 ? ' …' : '') + '</small></span><span class="espill">Open</span></button>';
    h += '<div style="height:170px"></div><div class="apfoot"><button class="btn main full" data-a="apBack">Back to approvals</button></div>';
  }
  return h + '</main>';
};
XA.apBack = () => { R2().apRun = null; save(); ui.view = 'gpAppr'; render(); window.scrollTo(0, 0); };
XA.apEnd = () => { try { const j = JSON.parse(N.gpGet() || 'null'); if (j) { j.stop = true; j.phase = 'stopped'; N.gpSet(JSON.stringify(j)); } } catch (e) {} const r = RUN(); if (r) { r.done = true; r.stopped = true; r.list.forEach(x => { if (x.st === 'wait' || x.st === 'work') { x.st = 'skip'; x.msg = 'Not finished · open it again to check'; } }); } save(); render(); };

/* ---- where it lives ---- */
try { VIEW_TAB.gpAppr = 'stock'; VIEW_TAB.apRun = 'stock'; } catch (e) {}
try { const _vs = vStk; vStk = function () { let h = _vs(); const n = pendNos().length, at = AP().at;
  const LI = li('goAppr', null, 'chk', 'violet', 'Approvals', n ? n + ' waiting for you · read ' + clk(at) : at ? 'None waiting · read ' + clk(at) : 'Read pending passes from CUIMS', n ? pl('jpA', String(n)) : '');
  const i = h.indexOf('<div class="jtier"><em>3</em><b>Checks'); if (i > 6 && h.slice(i - 6, i) === '</div>') h = h.slice(0, i - 6) + LI + h.slice(i - 6); return h; }; } catch (e) {}
try { const _vd = vDash; vDash = function () { let h = _vd(); const n = pendNos().length; if (!n) return h;
  const item = li('goAppr', null, 'gate', 'violet', n + ' gate pass' + (n === 1 ? '' : 'es') + ' waiting for your approval', 'Read in the app · approve without CUIMS');
  h = h.replace(/(<b>Needs you<\/b>)<span>(\d+|all clear)<\/span><\/div><div class="jwc">(<div class="jempty">[\s\S]*?<\/div>)?/, (m, a, c) => a + '<span>' + (c === 'all clear' ? 1 : +c + 1) + '</span></div><div class="jwc">' + item); return h; }; } catch (e) {}
try { if (document.getElementById('app')) render(); } catch (e) {}
})();

/* JV StoreOps · High Value Articles Expiry Tracker: only batches from your own locked High Value counts */
(function () {
'use strict';
const J4 = window.JV4 || {}, li = J4.li, pl = J4.pl, vHead = J4.vHead;
const mine = () => (typeof countSaved === 'function' ? countSaved() : []).filter(c => c.mode !== 'emp' && c.status === 'done');
try { expiryRows = function () {
  const seen = new Set(), out = [];
  mine().forEach(c => (c.items || []).forEach(i => { if (seen.has(i.code) || !(i.variants || []).length) return; seen.add(i.code);
    i.variants.forEach((v, k) => { if (!v.exp || v.cleared) return; out.push({ code: i.code, name: i.name, uom: i.uom, qty: v.qty, bno: v.bno || '', mfd: v.mfd, exp: v.exp, left: -days(v.exp), countDate: c.date, cid: c.id, idx: c.items.indexOf(i), k }); }); }));
  return out.sort((a, b) => a.left - b.left); }; } catch (e) {}
const actOn = () => { try { const a = DZ('ex').cols.find(c => c.k === 'act'); return !a || a.on !== false; } catch (e) { return true; } };
XA.exActTog = () => { try { const d = DZ('ex'), a = d.cols.find(c => c.k === 'act'); if (a) a.on = !a.on; else d.cols.push({ k: 'act', on: false, label: 'Action' }); } catch (e) {} save(); render(); };
const otherBatches = () => { const seen = new Set(); let n = 0; (S.counts || []).filter(c => c.mode === 'emp' && c.status === 'done').sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || ''))).forEach(c => (c.items || []).forEach(i => { if (seen.has(i.code) || !(i.variants || []).length) return; seen.add(i.code); n += i.variants.filter(v => v.exp && !v.cleared).length; })); return n; };
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dT = iso => { const d = new Date(iso); return isNaN(d) ? '' : WD[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + ' ' + MO[d.getMonth()] + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
const dL = iso => { if (!iso) return ''; const d = new Date(String(iso).slice(0, 10) + 'T12:00'); return isNaN(d) ? '' : String(d.getDate()).padStart(2, '0') + ' ' + MO[d.getMonth()] + ' ' + d.getFullYear(); };
XV.expiry = function () {
  const L = exRows(today()), g = k => L.filter(r => r.band === k), f = ui.exF || 'need', last = mine()[0], act = actOn();
  const arts = new Set(L.map(r => r.code)).size, pend = (S.counts || []).some(c => c.mode !== 'emp' && c.status !== 'done' && c.status !== 'old'), ob = otherBatches();
  let h = vHead('High Value Expiry Tracker', 'Batches from your High Value counts');
  h += '<div class="exsrc"><span class="tx"><b>From your locked High Value counts</b><small>' + (last ? 'Latest batch entry per article · last count ' + esc(dT(last.doneAt || last.date)) : 'No locked High Value count yet') + '</small></span><i>' + arts + ' article' + (arts === 1 ? '' : 's') + '</i></div>';
  h += '<div class="exhero">' + [['exp', 'EXPIRED', 'r'], ['d15', 'IN 15 DAYS', 'o'], ['d45', '16 TO 45', 'y'], ['safe', 'SAFE', 'g']].map(([k, l, c]) => '<div class="' + c + '"><b>' + g(k).length + '</b><span>' + l + '</span></div>').join('') + '</div>';
  const need = L.filter(r => r.band !== 'safe').length;
  h += '<div class="fchips apchips">' + [['need', 'Needs action ' + need], ['safe', 'Safe ' + g('safe').length], ['all', 'All ' + L.length]].map(([k, l]) => '<button class="chip' + (f === k ? ' on' : '') + '" data-a="exF" data-v="' + k + '">' + l + '</button>').join('') + '</div>';
  const bands = f === 'need' ? ['exp', 'd15', 'd45'] : f === 'safe' ? ['safe'] : ['exp', 'd15', 'd45', 'safe'], BN = { exp: 'Expired', d15: 'Within 15 days', d45: '16 to 45 days', safe: 'Safe' }, PC = { exp: 'jpR', d15: 'jpR', d45: 'jpA', safe: 'jpG' };
  let n = 0, any = false;
  bands.forEach(k => { const R = g(k); if (!R.length) return; any = true;
    h += '<div class="jtier"><em>' + (++n) + '</em><b>' + BN[k] + '</b><span>' + R.length + ' batch' + (R.length === 1 ? '' : 'es') + '</span></div>';
    h += R.map(r => { const key = r.code + '|' + r.exp + '|' + (r.bno || ''), dl = r.left < 0 ? 'Expired ' + (-r.left) + ' day' + (r.left === -1 ? '' : 's') + ' ago' : r.left === 0 ? 'Expires today' : r.left + ' day' + (r.left === 1 ? '' : 's') + ' left';
      return '<div class="excard"><div class="apl1"><b>' + esc(r.name) + '</b>' + pl(PC[k], dl) + '</div><div class="apl3">' + esc([r.code, r.bno ? 'Batch ' + r.bno : '', (r.qty !== '' && r.qty != null ? fmtN(r.qty) + ' ' + (r.uom || '') : ''), 'Exp ' + dL(r.exp)].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="exact">' + (act ? '<label><span>Action</span><input type="text" data-exa="' + esc(key) + '" value="' + esc(r.act || '') + '" placeholder="Type action"></label>' : '<span class="exsp"></span>') + '<button class="espill" data-a="expClear" data-v="' + r.cid + '|' + r.idx + '|' + r.k + '">Cleared</button></div></div>'; }).join(''); });
  if (!any) h += '<div class="jwc"><div class="jempty">' + (L.length ? 'Nothing here.' : last ? 'No batch with an expiry date in your last High Value counts.' : 'Lock a High Value count with batch expiry dates to see them here.') + '</div></div>';
  const no = [ob ? 'Other Articles counts by staff · ' + ob + ' batch' + (ob === 1 ? '' : 'es') : 'Other Articles counts by staff', pend ? 'Your open draft count · until you lock it' : '', 'Old random counts from before your own list'].filter(Boolean);
  h += '<div class="exnote"><b>Not in this list</b>' + no.map(esc).join('<br>') + '</div>';
  h += '<button class="exnote exbtn" data-a="gRepOpen" data-v="ex"><span class="tx"><b>Action column</b>' + (act ? 'Shown · hide it in Settings → PDF &amp; Excel' : 'Hidden · on screen, PDF and Excel') + '</span><span class="espill">Change</span></button>';
  h += '<div style="height:170px"></div><div class="apfoot"><button class="btn main full" data-a="goSend" data-v="ex">Report &amp; email</button></div>';
  return h + '</main>';
};
XA.exF = v => { ui.exF = v; render(); };
try { const _g = XV.gRep; XV.gRep = function () { let h = _g(); const k = ui.gRep; if (k !== 'ex') return h; const a = actOn();
  const card = '<div class="jwc" style="margin-top:8px"><div class="srow"><span class="tx"><b>Action column</b><span>' + (a ? 'Shown on screen, PDF and Excel' : 'Hidden on screen, PDF and Excel') + '</span></span><button class="sw' + (a ? ' on' : '') + '" data-a="exActTog" data-v="1"></button></div></div>';
  const i = h.indexOf('</div></div>', h.indexOf('data-a="gCust"')); return i < 0 ? h : h.slice(0, i + 12) + card + h.slice(i + 12); }; } catch (e) {}
try { if (document.getElementById('app')) render(); } catch (e) {}
})();

/* JV StoreOps · wastage by date (like Returns) + representatives read from CUIMS, hidden */
(function () {
'use strict';
const J4 = window.JV4 || {}, li = J4.li, pl = J4.pl, vHead = J4.vHead, th = J4.th, sh = J4.sh;
const stage = w => { try { return J4.gpStage(w); } catch (e) { const g = w.gp || {}; return g.approved ? 4 : g.no ? 2 : 1; } };
const norm = c => pplKey(c);
function repMerge() { R2(); const P = S.ppl || {}; let ch = false;
  Object.keys(P).forEach(k => { const n = norm(k); if (n !== k) { const a = P[k] || {}, b = P[n] || {}; P[n] = Object.assign({}, a, b, (b.name ? {} : a.name ? { name: a.name, desig: a.desig, dept: a.dept } : {})); delete P[k]; ch = true; } });
  return ch; }
const repCodes = () => { repMerge(); const set = new Set(Object.keys(S.ppl || {}).filter(c => /^[A-Z]*\d+$/.test(c))); (S.ws || []).filter(w => !w.void && w.rep).forEach(w => set.add(norm(w.rep))); return [...set]; };
try { if (repMerge()) save(); } catch (e) {}
const busy = () => { const r = R2().apRun; return !!((r && !r.done && Date.now() - (r.last || 0) < 120e3) || (ui.apRead && Date.now() - ui.apRead.at < 120e3) || (ui.gpB && ui.gpB.run)); };
function whoStart(list, quiet) { list = [...new Set(list.map(norm).filter(Boolean))]; if (!list.length) return false;
  if (busy()) { if (!quiet) toast('CUIMS is busy with another job. Try again when it finishes.'); return false; }
  ui.who = { list, st: Object.fromEntries(list.map(c => [c, 'wait'])), res: {}, at: Date.now(), done: false };
  if (!gpRun({ kind: 'whoAll', who: 'emp', bg: true, url: GP_URL, list, i: 0 })) { ui.who = null; return false; } return true; }
const rerender = () => { if (ui.sheet) renderSheet(); render(); };
(function () { const prev = window.onSiteEvent; window.onSiteEvent = function (raw) { let e = null; try { e = JSON.parse(raw); } catch (z) {}
  if (!e || e.kind !== 'whoAll') return prev && prev(raw); const W = ui.who;
  if (e.type === 'whoStep' && W) { W.st[e.emp] = 'work'; rerender(); return; }
  if (e.type === 'whoOne') { const asked = norm(e.asked || e.emp), code = norm(e.emp || asked), old = S.ppl[asked] || S.ppl[code];
    if (e.name) { const same = old && old.name === e.name && (old.desig || '') === (e.desig || '') && (old.dept || '') === (e.dept || '');
      S.ppl[code] = Object.assign(S.ppl[code] || {}, old || {}, { name: e.name, dept: e.dept || '', desig: e.desig || '', at: e.at });
      if (code !== asked) { S.ppl[asked] = S.ppl[code]; if (ui.wsF && norm(ui.wsF.rep) === asked) ui.wsF.rep = code; }
      if (W) W.st[asked] = e.dept && !/hostel\s*mess/i.test(e.dept) ? 'check' : same ? 'same' : 'ok'; }
    else if (W) { W.st[asked] = 'none'; W.res[asked] = e.err || 'Not found on CUIMS'; }
    save(); rerender(); return; }
  if (e.type === 'whoDone' || e.type === 'gpFail' || e.type === 'gpStopped') { if (W) { W.done = true; Object.keys(W.st).forEach(k => { if (W.st[k] === 'wait' || W.st[k] === 'work') { W.st[k] = 'none'; W.res[k] = e.msg || 'Not read'; } });
      const single = W.list.length === 1, c = W.list[0], x = S.ppl[c]; if (single && ui.sheet) { if (x && x.name) toast('Found ' + x.name + (x.dept && !/hostel\s*mess/i.test(x.dept) ? ' · not Hostel Mess, check' : '')); else toast('Not found on CUIMS: ' + c); } }
    save(); rerender(); return; }
  return prev && prev(raw); }; })();

/* one tap in the form: runs hidden, also by itself when an emp code is chosen */
XA.pplLook = () => { const F = ui.wsF; if (!F || !F.rep) { toast('Type the emp code first.'); return; } F.rep = norm(F.rep); whoStart([F.rep]); renderSheet(); };
const autoWho = () => { const F = ui.wsF; if (!F || !F.rep) return; F.rep = norm(F.rep); const x = S.ppl[F.rep]; if (!(x && x.name)) { whoStart([F.rep], true); renderSheet(); } };
try { const _p = XA.pkPick; XA.pkPick = function (id) { const k = ui.pk && ui.pk.kind, r = _p.apply(this, arguments); if (k === 'rep') autoWho(); return r; }; } catch (e) {}
try { const _u = XA.pkUse; XA.pkUse = function () { const k = ui.pk && ui.pk.kind, r = _u.apply(this, arguments); if (k === 'rep') autoWho(); return r; }; } catch (e) {}
try { const _f = XS.wsForm; XS.wsForm = function () { let h = _f(); const F = ui.wsF || {}, c = norm(F.rep), W = ui.who, st = W && W.st[c];
  if (c && (st === 'wait' || st === 'work') && !W.done) h = h.replace('<div class="jnote">Tap Fetch to read the name from CUIMS.</div>', '<div class="jwho"><span class="wspin"></span><span><b>Reading from CUIMS…</b><span>In the background · CUIMS stays hidden</span></span></div>');
  else if (c && st === 'none') h = h.replace('<div class="jnote">Tap Fetch to read the name from CUIMS.</div>', '<div class="jnote bad">' + esc(W.res[c] || 'Not found on CUIMS') + ' · check the emp code</div>');
  else h = h.replace('<div class="jnote">Tap Fetch to read the name from CUIMS.</div>', '<div class="jnote">The name fills in from CUIMS by itself.</div>');
  return h.replace('data-a="pplLook">Fetch</button>', 'data-a="pplLook">' + (S.ppl[c] && S.ppl[c].name ? 'Refresh' : 'Fetch') + '</button>'); }; } catch (e) {}

/* update all representatives in one tap */
const ini = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '?';
XA.whoAll = () => { const L = repCodes(); if (!L.length) { toast('No representatives yet.'); return; } whoStart(L); render(); };
XV.dMess = function () {
  const codes = repCodes(), P = codes.map(c => [c, S.ppl[c] || {}]).sort((a, b) => String(a[1].name || 'zz' + a[0]).localeCompare(String(b[1].name || 'zz' + b[0]))), W = ui.who && ui.who.list.length > 1 ? ui.who : null, noName = P.filter(([e, x]) => !x.name).length, run = W && !W.done;
  let h = vHead('Messes &amp; representatives', 'Any person can take wastage from any mess');
  const E = (S.ws || []).filter(w => !w.void), M = {}; E.forEach(w => { const m = M[w.mess] = M[w.mess] || { n: 0, kg: 0, last: '', rep: '' }; m.n++; m.kg += wsNet(w); if (w.date >= m.last) { m.last = w.date; m.rep = w.rep; } });
  const ML = Object.entries(M).sort((a, b) => b[1].n - a[1].n);
  h += sh('Messes with wastage', ML.length + '') + '<div class="jwc">' + (ML.length ? ML.map(([m, x]) => { const p = pplOf(x.rep) || {}; return '<div class="jli">' + th('home', 'sage') + '<span class="tx"><b>' + esc(m) + '</b><span>' + x.n + ' entr' + (x.n === 1 ? 'y' : 'ies') + ' · ' + fmtN(x.kg) + ' KG · last ' + esc(fmtLong(x.last)) + (x.rep ? ' · ' + esc(p.name || x.rep) : '') + '</span></span></div>'; }).join('') : '<div class="jempty">No wastage entries yet.</div>') + '</div>';
  h += '<div class="note" style="margin:6px 4px 0">Other stores and messes from CUIMS stay in the Mess picker when you make an entry.</div>';
  const card = '<div class="whocard"><small>' + P.length + ' representative' + (P.length === 1 ? '' : 's') + (noName ? ' · ' + noName + ' without name' : ' · all have names') + '</small><b>Update all from CUIMS</b><small>One tap · runs hidden · about 3 s each</small>' +
    '<button class="btn" data-a="whoAll"' + (run || !P.length ? ' disabled' : '') + '>' + (run ? 'Reading ' + W.list.filter(c => !['wait', 'work'].includes(W.st[c])).length + ' of ' + W.list.length + '…' : 'Update ' + P.length + ' now') + '</button>' + (run ? '<button class="btn ghost" data-a="apShow" style="margin-top:6px;color:#fff!important">Show CUIMS</button>' : '') + '</div>';
  const pillOf = c => { if (!W || !(c in W.st)) return ''; const s = W.st[c]; return s === 'ok' ? pl('jpG', 'Updated') : s === 'same' ? pl('jpG', 'Same') : s === 'check' ? pl('jpR', 'Check') : s === 'none' ? pl('jpR', 'Not found') : s === 'work' ? '<span class="wspin"></span>' : pl('jpN', String(W.list.indexOf(c) + 1)); };
  h += sh('Representatives', P.length + '') + card + '<div class="jwc">' + (P.length ? P.map(([e, x]) => { const bad = x.dept && !/hostel\s*mess/i.test(x.dept), n = E.filter(w => norm(w.rep) === e).length;
    return '<div class="jli"><span class="whoav' + (bad ? ' bad' : !x.name ? ' no' : '') + '">' + (bad ? '!' : x.name ? esc(ini(x.name)) : '?') + '</span><span class="tx"><b>' + esc(x.name || e) + '</b><span>' + esc([e, x.desig, x.dept].filter(Boolean).join(' · ') + (x.name ? '' : ' · name not read yet')) + (n ? ' · ' + n + ' entr' + (n === 1 ? 'y' : 'ies') : '') + (bad ? ' · not Hostel Mess, check' : '') + '</span></span>' + (pillOf(e) || (bad ? pl('jpR', 'Check') : !x.name ? pl('jpA', 'No name') : '')) + '</div>'; }).join('') : '<div class="jempty">No representatives yet. They come from your wastage entries.</div>') + '</div>';
  return h + '</main>';
};

/* wastage by date, like Returns */
const dayOf = d => (S.ws || []).filter(w => w.date === d && !w.void);
const tm = v => { if (!v) return ''; const [H, M] = String(v).split(':').map(Number); if (isNaN(H)) return v; return ((H + 11) % 12 + 1) + ':' + String(M || 0).padStart(2, '0') + (H < 12 ? ' AM' : ' PM'); };
function gpTag(w) { const g = w.gp || {}, s = stage(w);
  if (s === 4) return '<span class="wtg g">Approved ' + esc(g.no || '') + '</span>';
  if (s === -1) return '<span class="wtg r">' + esc(g.no || '') + ' · unapproved</span>';
  if (g.no) return '<span class="wtg a">' + esc(g.no) + ' · waiting ' + (s === 2 ? 'HOD' : 'Mgmt') + '</span>';
  return '<button class="wtg k" data-a="gpCheck" data-v="' + w.id + '">Create gate pass</button>'; }
function wCard(w) { const p = S.ppl[norm(w.rep)] || {}, rep = p.name ? p.name + (p.desig ? ' · ' + p.desig : '') : (w.rep ? w.rep + ' · name not read' : 'No representative');
  return '<div class="wcard"><div class="wl1"><b>' + esc(w.mess || 'Mess') + '</b><span>' + fmtN(wsNet(w)) + ' KG</span></div>' +
    '<div class="wl2">Sr ' + esc(w.sr || '') + ' · Copy ' + esc(w.copy || 2) + ' · Rep ' + esc(rep) + '</div>' +
    '<div class="wl2">' + esc([w.taker, w.vehicle, w.inT ? 'In ' + tm(w.inT) : '', w.outT ? 'Out ' + tm(w.outT) : ''].filter(Boolean).join(' · ')) + '</div>' +
    '<div class="wl3">' + gpTag(w) + (w.gp && w.gp.no && stage(w) !== 4 ? '<button class="wtg" data-a="gpSt" data-v="' + w.id + '">Check status</button>' : '') + '<button class="wtg" data-a="wsEdit" data-v="' + w.id + '">Edit</button><button class="wtg" data-a="wsDel" data-v="' + w.id + '">Delete</button></div></div>'; }
XV.ws = function () {
  const d = ui.wsDay || today(), td = today(), mode = ui.wsMode || 'day';
  let h = vHead('Wastage', 'Gate passes for food waste · date wise');
  h += '<div class="jsub">' + [['day', 'Day'], ['all', 'All days']].map(([k, l]) => '<button data-a="wsMode" data-v="' + k + '" class="' + (mode === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  if (mode === 'day') {
    const by = {}; (S.ws || []).filter(w => !w.void).forEach(w => { const b = by[w.date] = by[w.date] || [0, 0]; b[0]++; if (stage(w) !== 4) b[1]++; });
    const from = isoAdd(d, -20) < isoAdd(td, -45) ? isoAdd(d, -10) : isoAdd(td, -45), to = isoAdd(td, 7);
    h += '<div class="jmon"><b>' + new Date(d + 'T12:00').toLocaleString('en-US', { month: 'long', year: 'numeric' }) + '</b><span><button data-a="wsDayGo" data-v="' + td + '"' + (d === td ? ' class="on"' : '') + '>Today</button><label class="jpick">Pick date<input type="date" class="dthid" data-wsday="1" value="' + d + '"></label></span></div><div class="jdays" id="jwsdays">';
    for (let iso = from, n = 0; iso <= to && n < 120; iso = isoAdd(iso, 1), n++) { const dd = new Date(iso + 'T12:00'), b = by[iso];
      h += '<button class="jd' + (iso === d ? ' on' : '') + '" data-a="wsDayGo" data-v="' + iso + '"><small>' + dd.toLocaleString('en-GB', { weekday: 'short' }) + '</small><b>' + dd.getDate() + '</b><i class="' + (b ? (b[1] ? 'ad' : 'gd') : '') + '"></i></button>'; }
    h += '</div>';
    const cen = () => { try { const el = document.getElementById('jwsdays'), o = el && el.querySelector('.jd.on'); if (el && o) el.scrollLeft = o.offsetLeft - el.offsetLeft - el.clientWidth / 2 + o.offsetWidth / 2; } catch (e) {} }; [60, 200, 500].forEach(t => setTimeout(cen, t));
    const L = dayOf(d).sort((a, b) => (Number(a.sr) || 0) - (Number(b.sr) || 0)), net = L.reduce((s, w) => s + wsNet(w), 0), made = L.filter(w => w.gp && w.gp.no).length, ok = L.filter(w => stage(w) === 4).length;
    h += '<div class="wdk"><small>' + esc(fmtLong(d)) + '</small><div class="big">' + fmtN(net) + ' <span>KG net · ' + L.length + ' entr' + (L.length === 1 ? 'y' : 'ies') + '</span></div><div class="cl"><div><b>' + made + '</b><span>GATE PASS MADE</span></div><div><b>' + ok + '</b><span>APPROVED</span></div><div><b>' + (L.length - made) + '</b><span>NO GATE PASS</span></div></div></div>';
    h += L.length ? L.map(wCard).join('') : '<div class="jwc"><div class="jempty">No wastage on this day.</div></div>';
    const miss = L.filter(w => !(w.gp && w.gp.no)).length;
    if (L.length) h += '<div class="wtools"><button class="btn" data-a="goBatch">Create in batch' + (miss ? ' · ' + miss : '') + '</button><button class="btn" data-a="gpFind" data-v="' + d + '">Find gate pass nos.</button></div>';
  } else {
    const days = [...new Set((S.ws || []).filter(w => !w.void).map(w => w.date))].sort().reverse();
    if (!days.length) h += '<div class="jwc"><div class="jempty">No wastage entries yet.</div></div>';
    days.slice(0, 60).forEach(dd => { const L = dayOf(dd); h += '<div class="jsh"><b>' + esc(fmtLong(dd)) + '</b><span>' + fmtN(L.reduce((s, w) => s + wsNet(w), 0)) + ' KG · ' + L.length + '</span></div>' + L.map(wCard).join(''); });
  }
  h += '<div class="wtools"><button class="btn" data-a="goTrack">Track gate passes</button><button class="btn" data-a="goSend" data-v="ws">Report &amp; email</button></div>';
  h += '<div style="height:150px"></div><div class="jfab"><button class="btn main" data-a="wsNew">+ New entry</button></div>';
  return h + '</main>';
};
XA.wsMode = v => { ui.wsMode = v; render(); };
XA.wsDayGo = v => { ui.wsDay = v; ui.wsMode = 'day'; render(); };
try { if (document.getElementById('app')) render(); } catch (e) {}
})();
