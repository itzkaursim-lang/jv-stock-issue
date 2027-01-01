/* JV StoreOps 36.7 – Settings (one home for every setting), PDF and email designers, navigation without copies */
'use strict';
const SW = (a, v, on) => '<button class="sw' + (on ? ' on' : '') + '" data-a="' + a + '" data-v="' + esc(v) + '"></button>';
const CH = (a, v, l, on) => '<button class="chip' + (on ? ' on' : '') + '" data-a="' + a + '" data-v="' + esc(v) + '">' + esc(l) + '</button>';
const SIC = { mail: '<path d="M4 6h16v12H4z"/><path d="M4 6l8 7 8-7"/>', gate: '<path d="M3 7h18M6 7v13h12V7M9 7V4h6v3"/>', at: '<circle cx="12" cy="12" r="4"/><path d="M16 12v1.5a2.5 2.5 0 0 0 5 0V12a9 9 0 1 0-3.5 7.1"/>', look: '<path d="M4 20h16M6 16l9-9 3 3-9 9H6z"/>', doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>', send: '<path d="M4 12l16-8-6 16-3-7z"/>' };
function sIc(k, bg, fg) { return '<span class="ic" style="background:' + bg + ';color:' + fg + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (SIC[k] || SIC.doc) + '</svg></span>'; }
function sRow(a, v, ic, title, sub, right) { return '<button class="srow" data-a="' + a + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + '>' + (ic || '') + '<span class="tx"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span>' + (right || '<span class="chev">' + ico('right', 18) + '</span>') + '</button>'; }
function sSw(a, v, on, title, sub) { return '<div class="srow">' + '<span class="tx"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</span>' + SW(a, v, on) + '</div>'; }
function st(cls, t) { return '<span class="jst ' + cls + '">' + esc(t) + '</span>'; }
function sHead(title, sub, backTo) { return '<header class="top"><div><button class="btn sm ghost" data-a="sGo" data-v="' + backTo + '">‹ ' + esc(({ set: 'Settings', sRep: 'Reports & emails', sRepT: T4[ui.srt || 'hv'] ? T4[ui.srt || 'hv'].name : 'Back', dzMail: 'Design email' })[backTo] || 'Back') + '</button><h1 style="margin-top:10px">' + esc(title) + '</h1>' + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div></header><main>'; }
XA.sGo = v => { ui.sheet = null; try { renderSheet(); } catch (e) {} if (v === 'set') { ui.view = null; ui.tab = 'set'; ui.setPage = null; } else ui.view = v; render(); window.scrollTo(0, 0); };
function cred() { try { return N && N.credInfo ? JSON.parse(N.credInfo()) : {}; } catch (e) { return {}; } }
function reportReady(t) { return /@/.test(R2().to[t] || ''); }

/* ---------- Settings home: checklist, search, one group for the daily tasks ---------- */
const SET_INDEX = [['Recipients To Cc email', 'sRep', 'Reports & emails'], ['Words next to my name role', 'sRep', 'Reports & emails'], ['Sign boxes Store Manager', 'sRep', 'Reports & emails'], ['Files PDF Excel daily parts closing', 'sRep', 'Reports & emails'], ['Count columns System stock Expected', 'sRep', 'Reports & emails'],
  ['Design PDF title tiles columns landscape text size', 'sRep', 'Reports & emails'], ['Design email subject greeting signature', 'sRep', 'Reports & emails'], ['Gate pass login manager ID password GA600020', 'sGp', 'Gate pass & wastage'], ['Copy no Sr no remarks item reason', 'sGp', 'Gate pass & wastage'],
  ['Messes takers vehicles representatives', 'sGp', 'Gate pass & wastage'], ['Gmail sign in sign out', 'sMail', 'Office Gmail & signature'], ['Signature logo mobile', 'sMail', 'Office Gmail & signature'], ['Watermark font DM Sans Helvetica', 'sLook', 'My details & report look'],
  ['Name emp code designation store mobile', 'sLook', 'My details & report look'], ['Excel lock search tab', 'sLook', 'My details & report look'], ['Colour ranges wastage KG', 'sRep', 'Reports & emails'], ['Expiry action words', 'sRep', 'Reports & emails']];
(function () {
  const _vSet = vSet;
  vSet = function () { let h = _vSet(); if (ui.setPage) return h;
    const i0 = h.indexOf('<div class="sect">Gate pass, reports & email</div>'); if (i0 >= 0) { const i1 = h.indexOf('<div class="sect">Data and safety', i0); if (i1 > i0) h = h.slice(0, i0) + h.slice(i1); }
    const c = cred(), R = R2(), chk = [['My details', !!(S.me.name && S.me.emp)], ['Issue & Manager logins', !!((c.emp || {}).has && (c.mgr || {}).has) || !N], ['Gate pass logins', !!((c.emp2 || {}).has || (c.emp || {}).has) || !N], ['Office Gmail', !!R.gmailAt], ['Report style', true]].concat(Object.keys(T4).map(t => [T4[t].name.replace('High Value Articles ', 'HV ').replace('Other Articles Daily ', 'Other ') + ' recipients', reportReady(t)]));
    const done = chk.filter(x => x[1]).length, q = ui.setQ || '';
    let add = '<div class="srchbox"><input type="search" data-setq="1" placeholder="Search settings… e.g. Cc, watermark, manager ID" value="' + esc(q) + '"></div>';
    if (q.trim()) { const hits = SET_INDEX.filter(([w]) => w.toLowerCase().includes(q.trim().toLowerCase()) || q.trim().toLowerCase().split(/\s+/).every(x => w.toLowerCase().includes(x)));
      add += '<div class="card" style="overflow:hidden">' + (hits.length ? hits.map(([w, v, l]) => sRow('sGo', v, '', esc(l), esc(w))).join('') : '<div class="srow"><span class="tx"><span>Nothing found</span></span></div>') + '</div>'; }
    add += '<div class="sect">Set-up checklist <span style="float:right;text-transform:none;color:#5B4BC4">' + done + ' of ' + chk.length + ' done</span></div><div class="card pad jchk">' + chk.map(([l, ok]) => '<span class="' + (ok ? 'ok' : 'no') + '">' + (ok ? '✓ ' : '✕ ') + esc(l) + '</span>').join('') + '</div>';
    const need = Object.keys(T4).filter(t => !reportReady(t)).length;
    add += '<div class="sect">Daily tasks</div><div class="card" style="overflow:hidden">' +
      sRow('sGo', 'sRep', sIc('mail', '#E5EDFD', '#1D4ED8'), 'Reports & emails', '4 reports · recipients, words, sign boxes, files, designs', need ? st('warn', need + ' to set') : st('ok', 'Ready')) +
      sRow('sGo', 'sGp', sIc('gate', '#FBE6E9', '#8E1B2A'), 'Gate pass & wastage', 'Logins, defaults, approval, lists', st('ok', 'Ready')) +
      sRow('sGo', 'sMail', sIc('at', '#E3F4EC', '#0B5E3D'), 'Office Gmail & signature', 'mess.executive · signature, logo', R.gmailAt ? st('ok', 'Signed in') : st('warn', 'Sign in')) +
      sRow('sGo', 'sLook', sIc('look', '#F7EFD9', '#8A6A1F'), 'My details & report look', 'Name, watermark, font, Excel lock') + '</div>';
    const j = h.indexOf('<div class="sect">'); return j < 0 ? h + add : h.slice(0, j) + add + h.slice(j); };
})();
document.addEventListener('input', ev => { const d = ev.target && ev.target.dataset; if (!d || !d.setq) return; ui.setQ = ev.target.value; clearTimeout(window.__setqT); window.__setqT = setTimeout(() => { const pos = ev.target.selectionStart; render(); const el = document.querySelector('[data-setq]'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} } }, 250); });

/* ---------- Reports & emails hub ---------- */
XV.sRep = function () {
  const R = R2(); let h = sHead('Reports & emails', 'Tap a report to change it. Every email waits for your Send.', 'set');
  h += '<div class="card" style="overflow:hidden">' + Object.keys(T4).map(t => { const to = String(R.to[t] || '').split(/[,;]+/).filter(x => /@/.test(x)).length, cc = String(R.cc[t] || '').split(/[,;]+/).filter(x => /@/.test(x)).length;
    return sRow('sRepOpen', t, sIc(T4[t].ic === 'gate' ? 'gate' : 'doc', ['#E5EDFD', '#EEEAF8', '#FBE6E9', '#FFF3DE'][Object.keys(T4).indexOf(t)], ['#1D4ED8', '#5B4BC4', '#8E1B2A', '#9A5B00'][Object.keys(T4).indexOf(t)]), esc(T4[t].name), to ? 'To ' + to + ' · Cc ' + cc + ' · “' + esc(R.role[t] || T4[t].role) + '”' : 'No recipients yet', to ? st('ok', 'Ready') : st('bad', 'Add To')); }).join('') + '</div>';
  h += '<div class="sect">Same for all reports</div><div class="card" style="overflow:hidden"><div class="srow"><span class="tx"><b>Ask before every send</b><span>Always on. Nothing goes out by itself.</span></span><button class="sw on" disabled style="opacity:.7"></button></div>' +
    sRow('sGo', 'sentLog', sIc('send', '#E3F4EC', '#0B5E3D'), 'Sent log', R.log.length + ' emails prepared or sent') + '</div>';
  return h + '</main>';
};
XA.sRepOpen = t => { ui.srt = t; XA.sGo('sRepT'); };
function FILES(t) { const R = R2(); R.files = R.files || {}; R.files[t] = R.files[t] || { day: { pdf: true, xl: false }, part: { pdf: true, xl: true }, month: { pdf: true, xl: true } }; return R.files[t]; }
XV.sRepT = function () {
  const t = ui.srt || 'hv', R = R2(), d = DZ(t), F = FILES(t), em = k => String(R[k][t] || '').split(/[,;]+/).map(x => x.trim()).filter(Boolean);
  let h = sHead(T4[t].name, 'Everything for this report on one page', 'sRep');
  const chips = k => '<div class="jmails">' + em(k).map(a => '<button class="jmail" data-a="rcpDel" data-v="' + k + '|' + esc(a) + '">' + esc(a) + ' ×</button>').join('') + '</div><div class="jadd"><input type="email" data-rcpadd="' + k + '" placeholder="name@cumail.in"><button class="btn sm" data-a="rcpAdd" data-v="' + k + '">Add</button></div>';
  h += '<div class="sect">Recipients</div><div class="card pad"><div class="note">To</div>' + chips('to') + '<div class="note" style="margin-top:10px">Cc</div>' + chips('cc') + '</div>';
  h += '<div class="sect">Words next to my name</div><div class="card pad"><div class="fchips" style="flex-wrap:wrap">' + ['Counted, prepared & reported by', 'Prepared & reported by', 'Checked & reported by', 'Reported by'].map(w => CH('scRole2', w, w, (R.role[t] || T4[t].role) === w)).join('') + '</div><label class="f" style="margin-top:8px">Or your own words<input type="text" data-role2="1" value="' + esc(R.role[t] || T4[t].role) + '"></label></div>';
  h += '<div class="sect">Sign boxes at the end</div><div class="card" style="overflow:hidden">' + sSw('dzSign', 'mgr', d.signs.mgr, 'Store Manager', esc([S.mgr && S.mgr.name, S.mgr && S.mgr.emp].filter(Boolean).join(' · ') || 'Set in PDF and signatures')) + sSw('dzSign', 'me', d.signs.me, 'My box', 'Only if you sign by hand') +
    (d.signs.custom || []).map((n, i) => '<div class="srow"><span class="tx"><b>' + esc(n) + '</b><span>Your own box · name line left blank</span></span><button class="btn sm" data-a="dzSignDel" data-v="' + i + '">Remove</button></div>').join('') +
    '<div class="srow"><input type="text" data-signadd="1" placeholder="Add a box, e.g. Mess Supervisor" style="flex:1"><button class="btn sm" data-a="dzSignAdd">Add</button></div></div>';
  h += '<div class="sect">Files</div><div class="card pad"><table class="jgrid"><tr><th>Period</th><th>PDF</th><th>Excel</th></tr>' + [['day', 'Daily'], ['part', '1–10 · 11–20 · 21–end'], ['month', 'Month closing']].map(([k, l]) => '<tr><td>' + l + '</td><td>' + SW('fileT', k + '|pdf', F[k].pdf) + '</td><td>' + SW('fileT', k + '|xl', F[k].xl) + '</td></tr>').join('') + '</table></div>';
  if (t === 'ws') h += '<div class="sect">Colours (KG per mess per day)</div><div class="card pad"><div class="grid2"><label class="f">Green under<input type="number" data-rng="0" value="' + R.wsRng[0] + '"></label><label class="f">Red above<input type="number" data-rng="1" value="' + R.wsRng[1] + '"></label></div></div>';
  if (t === 'ex') h += '<div class="sect">Default action words</div><div class="card pad">' + ['exp', 'd15', 'd45', 'safe'].map(k => '<label class="f">' + EXB[k] + '<input type="text" data-exw="' + k + '" value="' + esc(R.exWords[k] || '') + '"></label>').join('') + '</div>';
  h += '<div class="sect">Design</div><div class="card" style="overflow:hidden">' + sRow('dzOpen', t + '|page', sIc('doc', '#F2F1F6', '#3B3A48'), 'Design PDF', 'Page, header, ' + (t === 'hv' || t === 'oa' ? 'count columns (System stock, Expected…)' : 'columns') + ', tiles, sign boxes') + sRow('dzMailOpen', t, sIc('mail', '#F2F1F6', '#3B3A48'), 'Design email', 'Subject, message, number cards, signature') + sRow('dzSample', t, sIc('list', '#F2F1F6', '#3B3A48'), 'See a sample PDF', 'Today, with this design') + '</div>';
  return h + '</main>';
};
XA.rcpDel = v => { const [k, a] = v.split('|'), R = R2(), t = ui.srt; R[k][t] = String(R[k][t] || '').split(/[,;]+/).map(x => x.trim()).filter(x => x && x !== a).join(', '); save(); render(); };
XA.rcpAdd = k => { const el = document.querySelector('[data-rcpadd="' + k + '"]'), a = el ? el.value.trim().toLowerCase() : '', R = R2(), t = ui.srt; if (!/^[^@\s,]+@[^@\s,]+\.[^@\s,]+$/.test(a)) { toast('Type a full email address.'); return; }
  const L = String(R[k][t] || '').split(/[,;]+/).map(x => x.trim()).filter(Boolean); if (!L.includes(a)) L.push(a); R[k][t] = L.join(', '); save(); render(); };
XA.scRole2 = v => { R2().role[ui.srt] = v; save(); render(); };
XA.dzSign = v => { const d = DZ(ui.dz ? ui.dz.t : ui.srt); d.signs[v] = !d.signs[v]; save(); render(); };
XA.dzSignDel = i => { const d = DZ(ui.dz && ui.view === 'dzPdf' ? ui.dz.t : ui.srt); d.signs.custom.splice(+i, 1); save(); render(); };
XA.dzSignAdd = () => { const el = document.querySelector('[data-signadd]'), n = el ? el.value.trim() : ''; if (!n) return; const d = DZ(ui.dz && ui.view === 'dzPdf' ? ui.dz.t : ui.srt); d.signs.custom = d.signs.custom || []; d.signs.custom.push(n); save(); render(); };
XA.fileT = v => { const [k, f] = v.split('|'), F = FILES(ui.srt); F[k][f] = !F[k][f]; if (!F[k].pdf && !F[k].xl) F[k].pdf = true; save(); render(); };
XA.dzSample = t => { const p = perOf('day', today()), doc = mkPdf(t, p); if (doc) pdfSave(doc, fileName(t, p, 'pdf')); };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (!d) return; if (d.role2 && ui.srt) { R2().role[ui.srt] = ev.target.value.trim(); save(); } });
/* files chosen per period drive the Reports & emails screen */
(function () { const fk = k => k === 'day' ? 'day' : k === 'month' ? 'month' : 'part';
  XA.scT = v => { const s = sc(); s.t = v; const F = FILES(v)[fk(s.k)]; s.pdf = F.pdf; s.xl = F.xl; render(); };
  XA.scK = v => { const s = sc(); s.k = v; const F = FILES(s.t)[fk(v)]; s.pdf = F.pdf; s.xl = F.xl; render(); }; })();

/* ---------- Design PDF ---------- */
XA.dzOpen = v => { const [t, tab] = v.split('|'); ui.srt = t; ui.dz = { t, tab: tab || 'page' }; XA.sGo('dzPdf'); };
XA.dzTab = v => { ui.dz.tab = v; render(); };
XV.dzPdf = function () {
  const t = ui.dz.t, d = DZ(t), tab = ui.dz.tab, p = perOf('day', today()), tiles = tileDefs(t, p).map(x => x[0]);
  let h = sHead('Design PDF', T4[t].name + ' · changes apply at once', 'sRepT');
  const mini = '<div class="dzmini"><div class="pg' + (d.orient === 'l' ? ' l' : '') + '"><div class="h"><b>' + esc(d.title || T4[t].name) + '</b><i></i></div><div class="tl">' + (d.tiles || tiles.slice(0, 4)).slice(0, 5).map((x, i) => '<span style="border-top-color:' + ['#1A1828', '#2BB673', '#E0245E', '#E8A33D', '#1A1828'][i] + '"></span>').join('') + '</div><div class="th"></div>' + '<div class="tr"></div>'.repeat(5) + '<div class="sb">' + '<span></span>'.repeat(Math.max(0, (d.signs.mgr ? 1 : 0) + (d.signs.me ? 1 : 0) + (d.signs.custom || []).length)) + '</div><div class="ft"></div>' + (d.wm ? '<div class="wm">JATIN LUMBA</div>' : '') + '</div>' +
    '<div class="tx"><b>Live preview</b><span>' + ({ auto: 'Auto', p: 'Portrait', l: 'Landscape' })[d.orient] + ' · ' + ({ s: 'Small', n: 'Normal', l: 'Large' })[d.size] + ' text</span><span>' + (d.tiles || tiles.slice(0, 4)).length + ' tiles · ' + d.cols.filter(c => c.on).length + ' columns</span><button class="btn sm" data-a="dzSample" data-v="' + t + '" style="margin-top:6px">See exact PDF</button></div></div>';
  h += mini + '<div class="seg" style="margin:10px 0">' + [['page', 'Page'], ['head', 'Header'], ['table', 'Table'], ['tiles', 'Tiles'], ['signs', 'Signs']].map(([k, l]) => '<button data-a="dzTab" data-v="' + k + '" class="' + (tab === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  if (tab === 'page') h += '<div class="card pad"><div class="note">Page</div><div class="fchips" style="flex-wrap:wrap">' + [['auto', 'Auto'], ['p', 'Portrait'], ['l', 'Landscape']].map(([k, l]) => CH('dzSet', 'orient|' + k, l, d.orient === k)).join('') + '</div><div class="note" style="margin-top:8px">Text size</div><div class="fchips">' + [['s', 'Small'], ['n', 'Normal'], ['l', 'Large']].map(([k, l]) => CH('dzSet', 'size|' + k, l, d.size === k)).join('') + '</div></div><div class="card" style="overflow:hidden">' + sSw('dzFlip', 'wm', d.wm, 'Watermark', esc((S.me.name + ' · ' + S.me.emp).toUpperCase())) + '</div>';
  if (tab === 'head') h += '<div class="card pad"><label class="f">Title<input type="text" data-dzt="' + t + '|title" value="' + esc(d.title || T4[t].name) + '"></label><div class="note" style="margin-top:6px">Second line</div><div class="fchips" style="flex-wrap:wrap">' + [['store', 'Store'], ['date', 'Date'], ['weekday', 'Weekday'], ['made', 'Time made'], ['locked', 'Locked time']].map(([k, l]) => CH('dzSub', k, l, d.sub.includes(k))).join('') + '</div><label class="f" style="margin-top:8px">Words next to my name<input type="text" data-role2="1" value="' + esc(R2().role[t] || T4[t].role) + '"></label></div><div class="card" style="overflow:hidden">' + sSw('dzFlip', 'desig', d.desig, 'Designation · emp code', esc(meLine2())) + '</div>';
  if (tab === 'table') { h += '<div class="note" style="margin:0 4px 6px">Turn columns on or off, move them with the arrows, and rename any column.</div><div class="card" style="overflow:hidden">' + d.cols.map((c, i) => '<div class="srow dzcol"><span class="dzmv"><button data-a="dzMove" data-v="' + i + '|-1"' + (i ? '' : ' disabled') + '>▲</button><button data-a="dzMove" data-v="' + i + '|1"' + (i < d.cols.length - 1 ? '' : ' disabled') + '>▼</button></span><span class="tx"><input type="text" data-dzlab="' + t + '|' + i + '" value="' + esc(c.label) + '"><span>' + esc((COLS[t].find(x => x[0] === c.k) || [])[1] || '') + '</span></span>' + SW('dzCol', i, c.on) + '</div>').join('') + '</div>';
    if (t === 'hv' || t === 'oa') h += '<div class="note" style="margin:4px 4px 0">Quick sets</div><div class="fchips" style="flex-wrap:wrap;margin-bottom:8px">' + CH('dzQuick', 'both', 'System + Expected', false) + CH('dzQuick', 'exp', 'Expected only', false) + CH('dzQuick', 'sys', 'System only', false) + '</div>';
    h += '<div class="card pad"><div class="note">Sort rows by</div><div class="fchips" style="flex-wrap:wrap">' + SORTS[t].map(([k, l]) => CH('dzSet', 'sort|' + k, l, d.sort === k)).join('') + '</div>' + (t === 'ws' ? '<div class="fchips" style="margin-top:6px">' + CH('dzFlip', 'total', 'Total row', d.total) + '</div>' : '') + '<div class="note" style="margin-top:6px">Long text always wraps inside its cell.</div></div>'; }
  if (tab === 'tiles') { const cur = d.tiles || tiles.slice(0, 4); h += '<div class="card pad"><div class="note">Pick up to 5, in the order you tap them</div><div class="fchips" style="flex-wrap:wrap">' + tiles.map(k => CH('dzTile', k, (cur.includes(k) ? (cur.indexOf(k) + 1) + '. ' : '') + k, cur.includes(k))).join('') + '</div><div class="note" style="margin-top:6px">Parts and month closing add “Days counted” and “Checks” by themselves.</div></div>'; }
  if (tab === 'signs') h += '<div class="card" style="overflow:hidden">' + sSw('dzSign', 'mgr', d.signs.mgr, 'Store Manager', '') + sSw('dzSign', 'me', d.signs.me, 'My box', '') + (d.signs.custom || []).map((n, i) => '<div class="srow"><span class="tx"><b>' + esc(n) + '</b></span><button class="btn sm" data-a="dzSignDel" data-v="' + i + '">Remove</button></div>').join('') + '<div class="srow"><input type="text" data-signadd="1" placeholder="Add a box, e.g. Mess Supervisor" style="flex:1"><button class="btn sm" data-a="dzSignAdd">Add</button></div></div>';
  h += '<div class="note" style="margin:10px 4px 4px">Use this design for</div><div class="fchips" style="flex-wrap:wrap">' + CH('dzScope', 'four', 'Copy page, header and signs to all 4 reports', false) + CH('dzScope', 'all', 'Also every other PDF (watermark)', false) + '</div>';
  h += '<div class="grid2" style="margin-top:12px"><button class="btn" data-a="dzReset">Reset</button><button class="btn main" data-a="dzSample" data-v="' + t + '">See exact PDF</button></div>';
  return h + '</main>';
};
XA.dzSet = v => { const [k, x] = v.split('|'); DZ(ui.dz.t)[k] = x; save(); render(); };
XA.dzFlip = k => { const d = DZ(ui.dz.t); d[k] = !d[k]; save(); render(); };
XA.dzSub = k => { const d = DZ(ui.dz.t), i = d.sub.indexOf(k); if (i >= 0) d.sub.splice(i, 1); else d.sub.push(k); save(); render(); };
XA.dzCol = i => { const c = DZ(ui.dz.t).cols[+i]; c.on = !c.on; save(); render(); };
XA.dzMove = v => { const [i, dd] = v.split('|').map(Number), L = DZ(ui.dz.t).cols, j = i + dd; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; save(); render(); };
XA.dzQuick = v => { const d = DZ(ui.dz.t); d.cols.forEach(c => { if (c.k === 'sys') c.on = v !== 'exp'; if (c.k === 'exp') c.on = v !== 'sys'; }); save(); render(); toast(v === 'both' ? 'System stock and Expected' : v === 'exp' ? 'Expected only' : 'System stock only'); };
XA.dzTile = k => { const t = ui.dz.t, d = DZ(t), all = tileDefs(t, perOf('day', today())).map(x => x[0]); d.tiles = d.tiles || all.slice(0, 4); const i = d.tiles.indexOf(k); if (i >= 0) { if (d.tiles.length > 1) d.tiles.splice(i, 1); } else if (d.tiles.length < 5) d.tiles.push(k); else toast('Up to 5 tiles.'); save(); render(); };
XA.dzScope = v => { const d = DZ(ui.dz.t); Object.keys(T4).forEach(t => { if (t === ui.dz.t) return; const o = DZ(t); o.orient = d.orient; o.size = d.size; o.wm = d.wm; o.sub = d.sub.slice(); o.desig = d.desig; o.signs = JSON.parse(JSON.stringify(d.signs)); });
  if (v === 'all') { S.rs.wm = d.wm; S.rs.desig = d.desig; S.rs.emp = d.desig; } save(); toast(v === 'all' ? 'Copied to all 4 reports and every PDF' : 'Copied to all 4 reports'); };
XA.dzReset = async () => { if (!(await uiConfirm('Reset the PDF design of ' + T4[ui.dz.t].name + '?', 'Reset'))) return; delete S.dz[ui.dz.t]; save(); render(); };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (!d || !ui.dz) return;
  if (d.dzt) { const [t, k] = d.dzt.split('|'); DZ(t)[k] = ev.target.value.trim(); save(); setTimeout(render, 0); }
  if (d.dzlab != null) { const [t, i] = d.dzlab.split('|'), c = DZ(t).cols[+i]; if (c) { c.label = ev.target.value.trim() || (COLS[t].find(x => x[0] === c.k) || [])[1]; save(); } } });

/* ---------- Design email ---------- */
XA.dzMailOpen = t => { ui.srt = t; ui.dm = { t }; XA.sGo('dzMail'); };
XV.dzMail = function () {
  const t = ui.dm.t, m = MZ(t), p = perOf('day', today()), tiles = tileDefs(t, p).map(x => x[0]), files = [fileName(t, p, 'pdf')].concat(FILES(t).day.xl ? [fileName(t, p, 'xlsx')] : []);
  let h = sHead('Design email', T4[t].name + ' · what goes in', 'sRepT');
  h += '<div class="sect">Subject</div><div class="card pad"><div class="fchips" style="flex-wrap:wrap">' + SUBJ.filter(([k]) => !(k === 'expinfo' && t !== 'ex') && !((k === 'net' || k === 'gp') && t !== 'ws') && !(k === 'acc' && !(t === 'hv' || t === 'oa'))).map(([k, l]) => CH('dmSubj', k, l, m.subj.includes(k))).join('') + '</div><div class="note" style="margin-top:6px">' + esc(mailSubject(t, p)) + '</div></div>';
  h += '<div class="sect">Message</div><div class="card pad"><label class="f">Greeting<input type="text" data-dm="' + t + '|greet" value="' + esc(m.greet) + '"></label><label class="f">Opening line<input type="text" data-dm="' + t + '|open" value="' + esc(m.open) + '"></label><div class="fchips" style="flex-wrap:wrap;margin:2px 0 6px">' + ['{task}', '{date}', '{store}'].map(w => CH('dmIns', w, 'Insert ' + w, false)).join('') + '</div><label class="f">Closing<input type="text" data-dm="' + t + '|close" value="' + esc(m.close) + '"></label></div>';
  h += '<div class="card" style="overflow:hidden">' + sSw('dmFlip', 'band', m.band, 'Date band', 'Report name, period and store') + sSw('dmFlip', 'cards', m.cards, 'Number cards', m.cardKeys ? 'Own pick' : 'Same as the PDF tiles') + sSw('dmFlip', 'files', m.files, 'File cards', 'Names of the attached files') + ((t === 'hv' || t === 'oa') ? sSw('dmFlip', 'parts', m.parts, 'Part accuracy row', 'Month closing only') : '') + '</div>';
  if (m.cards) h += '<div class="card pad"><div class="note">Number cards</div><div class="fchips" style="flex-wrap:wrap">' + CH('dmCard', '__same', 'Same as PDF tiles', !m.cardKeys) + tiles.map(k => CH('dmCard', k, k, !!(m.cardKeys && m.cardKeys.includes(k)))).join('') + '</div></div>';
  h += '<div class="sect">Signature</div><div class="card pad"><div class="fchips" style="flex-wrap:wrap">' + [['logo', 'CU logo'], ['desig', 'Designation'], ['emp', 'Emp code'], ['line', 'Red line'], ['store', 'Store line'], ['mobile', 'Mobile']].map(([k, l]) => CH('dmSig', k, l, m.sig[k])).join('') + '</div></div>';
  h += '<div class="sect">Preview · exactly what Gmail shows</div><div class="card pad jmailpv"><div style="font-weight:700;margin-bottom:8px">' + esc(mailSubject(t, p)) + '</div>' + mailHtml(t, p, files) + '</div>';
  h += '<div class="fchips" style="flex-wrap:wrap;margin-top:6px">' + CH('dmScope', 'four', 'Use this email design for all 4 reports', false) + '</div><div class="grid2" style="margin-top:10px"><button class="btn" data-a="dmReset">Reset</button><button class="btn main" data-a="sGo" data-v="sRepT">Done</button></div>';
  return h + '</main>';
};
XA.dmSubj = k => { const m = MZ(ui.dm.t), i = m.subj.indexOf(k); if (i >= 0) { if (m.subj.length > 1) m.subj.splice(i, 1); } else { const order = SUBJ.map(x => x[0]); m.subj.push(k); m.subj.sort((a, b) => order.indexOf(a) - order.indexOf(b)); } save(); render(); };
XA.dmFlip = k => { const m = MZ(ui.dm.t); m[k] = !m[k]; save(); render(); };
XA.dmSig = k => { const m = MZ(ui.dm.t); m.sig[k] = !m.sig[k]; save(); render(); };
XA.dmCard = k => { const m = MZ(ui.dm.t); if (k === '__same') m.cardKeys = null; else { m.cardKeys = m.cardKeys || []; const i = m.cardKeys.indexOf(k); if (i >= 0) m.cardKeys.splice(i, 1); else if (m.cardKeys.length < 5) m.cardKeys.push(k); if (!m.cardKeys.length) m.cardKeys = null; } save(); render(); };
XA.dmIns = w => { const el = document.querySelector('[data-dm$="|open"]'); if (!el) return; const a = el.selectionStart || el.value.length; el.value = el.value.slice(0, a) + w + el.value.slice(a); MZ(ui.dm.t).open = el.value; save(); render(); };
XA.dmScope = () => { const m = MZ(ui.dm.t); Object.keys(T4).forEach(t => { if (t === ui.dm.t) return; const o = MZ(t); o.greet = m.greet; o.open = m.open; o.close = m.close; o.band = m.band; o.cards = m.cards; o.files = m.files; o.sig = JSON.parse(JSON.stringify(m.sig)); }); save(); toast('Email design copied to all 4 reports'); };
XA.dmReset = async () => { if (!(await uiConfirm('Reset the email design of ' + T4[ui.dm.t].name + '?', 'Reset'))) return; delete S.mz[ui.dm.t]; save(); render(); };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (!d || !d.dm) return; const [t, k] = d.dm.split('|'); MZ(t)[k] = ev.target.value; save(); setTimeout(render, 0); });

/* ---------- Gate pass & wastage ---------- */
XV.sGp = function () {
  const c = cred(), R = R2(), me = c.emp2 && c.emp2.has ? c.emp2 : c.emp || {}, mg = c.mgr2 && c.mgr2.has ? c.mgr2 : c.mgr || {}, lt = R.loginTest || {};
  let h = sHead('Gate pass & wastage', 'Logins are saved on this phone only', 'set');
  h += '<div class="sect">Logins</div><div class="card" style="overflow:hidden">' + sRow('goGpLogin', null, sIc('key', '#FBE6E9', '#8E1B2A'), 'My login · gate pass', esc((me.u || 'Not set') + (me.has ? ' · password saved' : '')), lt.emp ? st(lt.emp.ok ? 'ok' : 'bad', (lt.emp.ok ? 'Tested ' : 'Failed ') + hrs(lt.emp.at)) : '') +
    sRow('goGpLogin', null, sIc('key', '#FBE6E9', '#8E1B2A'), 'Manager login · approval', esc((mg.u || R.mgrEmp) + (mg.has ? ' · password saved' : '')), lt.mgr ? st(lt.mgr.ok ? 'ok' : 'bad', (lt.mgr.ok ? 'Tested ' : 'Failed ') + hrs(lt.mgr.at)) : '') +
    sRow('gpTest', null, '', 'Test both logins now', 'Signs in quietly and tells you if it works') + '</div>';
  h += '<div class="sect">Filled on every gate pass</div><div class="card" style="overflow:hidden"><div class="srow"><span class="tx"><b>Type · Vendor · Issue type</b></span><b>NRGP · Other · Other</b></div><div class="srow"><span class="tx"><b>Reason</b></span><b>For Sale</b></div><div class="srow"><span class="tx"><b>Item</b></span><b>KM:767 FOOD WASTE · KG</b></div>' +
    '<div class="srow"><span class="tx"><b>Copy no.</b><span>Default for new entries</span></span><input type="number" data-gpd="copy" value="' + esc(R.copyDef || 2) + '" style="width:70px"></div><div class="srow"><span class="tx"><b>Next Sr no.</b><span>Goes up by itself</span></span><b>' + wsNextSr() + '</b></div>' +
    '<div class="srow"><span class="tx"><b>Remarks format</b><span class="jmono">' + esc(wsRemarks({ copy: R.copyDef || 2, sr: wsNextSr(), mess: 'NC1', gross: 300, drum: 25, date: today(), inT: '09:10', outT: '09:35' })) + '</span></span></div></div>';
  h += '<div class="sect">Before saving on CUIMS</div><div class="card" style="overflow:hidden"><div class="srow"><span class="tx"><b>Auto-check every box first</b><span>Save stays locked until all green</span></span><button class="sw on" disabled style="opacity:.7"></button></div>' + sSw('gpFlip', 'apprConfirm', R.apprConfirm !== false, 'Confirm before manager approval', '') + '</div>';
  h += '<div class="sect">Lists</div><div class="card" style="overflow:hidden">' + sRow('sGo', 'sTakers', sIc('list', '#F2F1F6', '#3B3A48'), 'Takers & vehicles', S.takers.length + ' saved · edit or remove') + sRow('sGo', 'sReps', sIc('list', '#F2F1F6', '#3B3A48'), 'Mess representatives', Object.keys(S.ppl).length + ' saved · from Staff Search') +
    '<div class="srow"><span class="tx"><b>Messes</b><span>' + esc(messList().slice(0, 8).join(', ') + (messList().length > 8 ? '…' : '')) + ' · from Stores and receivers (nicknames)</span></span></div></div>';
  return h + '</main>';
};
XA.gpFlip = k => { const R = R2(); R[k] = R[k] === false; save(); render(); };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (d && d.gpd === 'copy') { R2().copyDef = Math.max(1, parseInt(ev.target.value) || 2); save(); } });
(function () { const _n = XA.wsNew; XA.wsNew = () => { _n(); if (ui.wsF && R2().copyDef) { ui.wsF.copy = R2().copyDef; renderSheet(); } }; })();
(function () { const _a = XA.gpAppr; XA.gpAppr = async v => { const w = S.ws.find(x => String(x.id) === String(v)); if (!w || !w.gp) return; if (R2().apprConfirm !== false && !(await uiConfirm('Open manager approval for ' + w.gp.no + '? It stops before Approve so you can check.', 'Open'))) return; return _a(v); }; })();
XA.gpTest = () => { ui.loginTest = ['emp', 'mgr']; toast('Testing my login…'); gpRun({ kind: 'logintest', who: 'emp', bg: true, url: GP_URL }); };
(function () { const prev = window.onSiteEvent; window.onSiteEvent = function (raw) { let e = null; try { e = JSON.parse(raw); } catch (x) {}
  if (e && (e.type === 'gpLoginOk' || (e.type === 'gpFail' && e.kind === 'logintest'))) { const R = R2(), j = R.gpLast || {}; R.loginTest = R.loginTest || {}; R.loginTest[j.who || 'emp'] = { ok: e.type === 'gpLoginOk', at: new Date().toISOString() }; save();
    if ((j.who || 'emp') === 'emp' && ui.loginTest) { toast(e.type === 'gpLoginOk' ? 'My login works. Testing manager…' : 'My login failed.'); gpRun({ kind: 'logintest', who: 'mgr', bg: true, url: GP_APPR }); } else { ui.loginTest = null; toast(e.type === 'gpLoginOk' ? 'Manager login works.' : 'Manager login failed.'); if (N && N.backApp) try { N.backApp(); } catch (x) {} }
    render(); return; }
  return prev && prev(raw); }; })();
XV.sTakers = function () { let h = sHead('Takers & vehicles', 'Used to fill Taken by on new wastage entries', 'sGp');
  h += '<div class="card" style="overflow:hidden">' + (S.takers.length ? S.takers.map((x, i) => '<div class="srow"><span class="tx"><input type="text" data-tk="' + i + '|name" value="' + esc(x.name) + '"><span><input type="text" data-tk="' + i + '|vehicle" value="' + esc(x.vehicle || '') + '" placeholder="Vehicle" style="width:48%"> <input type="tel" data-tk="' + i + '|mobile" value="' + esc(x.mobile || '') + '" placeholder="Mobile" style="width:48%"></span></span><button class="btn sm" data-a="tkDel" data-v="' + i + '">Remove</button></div>').join('') : '<div class="srow"><span class="tx"><span>None yet. They are saved from wastage entries.</span></span></div>') + '</div>'; return h + '</main>'; };
XA.tkDel = i => { S.takers.splice(+i, 1); save(); render(); };
XV.sReps = function () { let h = sHead('Mess representatives', 'Saved from Staff Search or typed', 'sGp');
  const L = Object.entries(S.ppl); h += '<div class="card" style="overflow:hidden">' + (L.length ? L.map(([e, x]) => '<div class="srow"><span class="tx"><b>' + esc(x.name || e) + '</b><span>' + esc([e, x.desig, x.dept].filter(Boolean).join(' · ')) + (x.dept && !/hostel\s*mess/i.test(x.dept) ? ' · NOT Hostel Mess' : '') + '</span></span><button class="btn sm" data-a="rpDel" data-v="' + esc(e) + '">Remove</button></div>').join('') : '<div class="srow"><span class="tx"><span>None yet.</span></span></div>') + '</div>'; return h + '</main>'; };
XA.rpDel = e => { delete S.ppl[e]; save(); render(); };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (!d || !d.tk) return; const [i, k] = d.tk.split('|'); if (S.takers[+i]) { S.takers[+i][k] = k === 'vehicle' ? ev.target.value.trim().toUpperCase() : ev.target.value.trim(); save(); } });

/* ---------- Office Gmail & signature ---------- */
XV.sMail = function () {
  const R = R2(); let h = sHead('Office Gmail', 'Kept apart from your personal phone data', 'set');
  h += '<div class="sect">Account</div><div class="card" style="overflow:hidden"><div class="srow">' + sIc('at', '#E3F4EC', '#0B5E3D') + '<span class="tx"><b>mess.executive@cumail.in</b><span>' + (R.gmailAt ? 'Last used ' + hrsDT(R.gmailAt) : 'Sign in once with Show Gmail') + '</span></span>' + (R.gmailAt ? st('ok', 'Signed in') : st('warn', 'Sign in')) + '</div>' +
    sRow('openGmail', null, '', 'Show Gmail', 'Bottom bar: Back to app · Check & send in app') + sRow('gmailOut', null, '', '<span style="color:#C8184A">Sign out of office Gmail</span>', 'Wipes this login from the phone') + '</div>';
  h += '<div class="sect">Signature · added to every email</div><div class="card pad jmailpv">' + sigHtml(MZ('hv').sig) + '<label class="f" style="margin-top:10px">Logo link (https://…png)<input type="text" inputmode="url" data-logo="1" value="' + esc(R.logo || '') + '" placeholder="Leave empty for the CU logo"></label><button class="btn sm" data-a="logoReset">Use the CU logo</button><div class="note" style="margin-top:6px">Gmail shows pictures only from a web link, so the logo is set by link. Which signature parts show is set per report in Design email.</div></div>';
  h += '<div class="sect">Message</div><div class="card" style="overflow:hidden">' + Object.keys(T4).map(t => sRow('dzMailOpen', t, '', 'Design email · ' + esc(T4[t].name), esc(mailSubject(t, perOf('day', today()))))).join('') + '</div>';
  return h + '</main>';
};
XA.logoReset = () => { R2().logo = ''; save(); render(); };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (d && d.logo) { const v = ev.target.value.trim(); if (v && !/^https:\/\//i.test(v)) { toast('Use an https:// link'); return; } R2().logo = v; save(); setTimeout(render, 0); } });
XA.gmailOut = async () => { if (!(await uiConfirm('Sign out of the office Gmail on this phone? You will need the password and code again.', 'Sign out', true))) return; if (N && N.gmailSignOut) { N.gmailSignOut(); R2().gmailAt = null; save(); render(); toast('Signed out'); } else toast('Needs the new app (APK).'); };
(function () { const _s = window.jvMailState; window.jvMailState = raw => { try { const o = typeof raw === 'string' ? JSON.parse(raw) : raw; if (o && o.ok) { R2().gmailAt = new Date().toISOString(); save(); } } catch (e) {} return _s && _s(raw); }; })();

/* ---------- My details & report look ---------- */
XV.sLook = function () {
  const f = (k, l, v) => '<label class="f">' + l + '<input type="text" data-me="' + k + '" value="' + esc(v || '') + '"></label>';
  let h = sHead('My details & look', 'Used on every PDF, Excel and email', 'set');
  h += '<div class="sect">My details</div><div class="card pad">' + f('name', 'Name', S.me.name) + '<div class="grid2">' + f('emp', 'Emp code', S.me.emp) + f('desig', 'Designation', S.me.desig) + '</div><div class="grid2">' + f('storeName', 'Store', S.me.storeName) + f('mobile', 'Mobile', S.me.mobile) + '</div></div>';
  h += '<div class="sect">On every PDF</div><div class="card" style="overflow:hidden">' + sSw('rsT', 'desig', S.rs.desig, 'Show designation', '') + sSw('rsT', 'emp', S.rs.emp, 'Show emp code', '') + sSw('rsT', 'wm', S.rs.wm, 'Watermark', esc((S.me.name + ' · ' + S.me.emp).toUpperCase()) + ', very light') +
    '<div class="srow"><span class="tx"><b>Font</b></span>' + CH('rsFont', 'dm', 'DM Sans', S.rs.pdfFont !== 'helvetica') + ' ' + CH('rsFont', 'helvetica', 'Helvetica', S.rs.pdfFont === 'helvetica') + '</div></div>';
  h += '<div class="sect">On every Excel</div><div class="card" style="overflow:hidden">' + sSw('rsX', 'xlLock', S.rs.xlLock !== false, 'Lock sheets (values only)', 'Readers can search and filter, not edit') + sSw('rsX', 'xlSearch', S.rs.xlSearch !== false, 'Search tab', 'Type an item code, see that article') + '</div>';
  h += '<div class="sect">Words next to my name (default)</div><div class="card pad"><div class="fchips" style="flex-wrap:wrap">' + ['Prepared & reported by', 'Counted, prepared & reported by', 'Checked & reported by', 'Reported by'].map(r => CH('rsRole', r, r, S.rs.role === r)).join('') + '</div><div class="note" style="margin-top:6px">Each report can have its own words in Reports & emails.</div></div>';
  h += '<div class="sect">Preview</div><div class="card pad jlookpv"><div><b>High Value Articles Cycle Count</b><span>' + esc((S.me.storeName || 'Ration Store') + ' · ' + fmtLong(today())) + '</span></div><div class="me"><span>' + esc(S.rs.role) + '</span><b>' + esc(S.me.name) + '</b><span>' + esc(meLine2()) + '</span></div></div>';
  return h + '</main>';
};
XA.rsX = k => { S.rs[k] = S.rs[k] === false; save(); render(); };
XA.rsFont = v => { S.rs.pdfFont = v; save(); render(); };
XA.xsOpen = () => XA.sGo('sLook');
XA.goGpLogin = () => { ui.drawer = false; try { renderDrawer(); } catch (e) {} ui.sheet = { kind: 'gpLogin' }; renderSheet(); };
(function () { const _r = XA.rsT, _o = XA.rsRole; XA.rsT = v => { _r(v); if (ui.view === 'sLook') render(); }; XA.rsRole = v => { _o(v); if (ui.view === 'sLook') render(); }; })();
document.addEventListener('change', () => { if (ui.view === 'sLook') setTimeout(() => { const a = document.activeElement; if (!a || !a.dataset || !a.dataset.me) render(); }, 0); });

/* ---------- Sent log ---------- */
XV.sentLog = function () { const L = R2().log.slice().reverse(); let h = sHead('Sent log', L.length + ' emails', ui.sentFrom || 'sRep');
  h += '<div class="card" style="overflow:hidden">' + (L.length ? L.slice(0, 200).map(x => '<div class="srow"><span class="tx"><b>' + esc(x.subj) + '</b><span>' + esc(hrsDT(x.at) + ' · ' + (x.files || []).join(', ')) + '</span></span>' + (x.sent ? st('ok', 'Sent') : st('warn', 'Prepared')) + '</div>').join('') : '<div class="srow"><span class="tx"><span>Nothing yet.</span></span></div>') + '</div>'; return h + '</main>'; };
XA.goSentLog = () => { ui.sentFrom = null; ui.view = 'sentLog'; render(); window.scrollTo(0, 0); };

/* ---------- navigation: every feature has one home ---------- */
/* Home: today's tasks */
(function () { const _h = vHome; vHome = function () { const h = _h(); try { const d = today(), hv = hvDay(d), oa = oaDay(d), ws = S.ws.filter(w => w.date === d && !w.void), wsP = ws.filter(w => !(w.gp && w.gp.approved)).length, ex = exRows(d), e15 = ex.filter(r => r.band === 'exp' || r.band === 'd15').length, sent = new Set(R2().log.filter(x => x.sent && String(x.at).slice(0, 10) === d).map(x => x.t)), left = Object.keys(T4).filter(t => !sent.has(t)).length;
  const r = (a, v, c, bg, fg, t, s, badge) => '<button class="srow" data-a="' + a + '"' + (v ? ' data-v="' + v + '"' : '') + '><span class="ic" style="background:' + bg + ';color:' + fg + ';font-weight:800;font-size:13px">' + c + '</span><span class="tx"><b>' + t + '</b><span>' + s + '</span></span>' + badge + '</button>';
  void hv; void oa; const card = '<div class="dsl">REPORTS, WASTAGE &amp; EXPIRY</div><div class="card" style="overflow:hidden;margin-bottom:14px">' +
    r('goWs', '', 'W', '#FBE6E9', '#8E1B2A', 'Wastage & gate passes', ws.length + ' entries' + (wsP ? ' · ' + wsP + ' not approved' : ''), ws.length ? (wsP ? st('warn', wsP + ' pending') : st('ok', 'Done')) : st('warn', 'None yet')) +
    r('goExp', '', 'EX', '#FFF3DE', '#9A5B00', 'Expiry', ex.filter(r => r.band === 'exp').length + ' expired · ' + ex.filter(r => r.band === 'd15').length + ' within 15 days', e15 ? st('warn', 'Check') : st('ok', 'OK')) +
    r('goSend', '', '@', '#E3F4EC', '#0B5E3D', 'Emails to send today', left ? left + ' of 4 not sent' : 'All 4 sent', left ? st('bad', left + ' left') : st('ok', 'Done')) + '</div>';
  let i = h.indexOf('<div class="dsl">DAILY WORK'); if (i < 0) { i = h.indexOf('<main>'); if (i >= 0) i += 6; } if (i < 0) i = h.indexOf('</header>') >= 0 ? h.indexOf('</header>') + 9 : 0; return h.slice(0, i) + card + h.slice(i); } catch (e) { return h; } }; })();
/* Stock tab: the two counts under their real names, one Expiry tracker, wastage under Going out */
(function () { const _s = vStk; vStk = function () { let h = _s(); h = h.replace('<b>Daily Count Cycle</b>', '<b>High Value count</b>').replace('<b>Employee Cycle Count</b>', '<b>Other Articles count</b>').replace('Physical vs system', 'Your own count · batches & expiry');
  const add = '<div class="sect c-stock">Going out</div><button class="card row2" data-a="goWs">' + nic('tasks', 'stock', 40, 13, 20) + '<span><b>Wastage & gate passes</b><span>Entry · CUIMS gate pass · approval</span></span>' + ico('right', 18) + '</button>';
  const i = h.lastIndexOf('</main>'); return i < 0 ? h + add : h.slice(0, i) + add + h.slice(i); }; })();
/* Reports tab: only Reports & emails and the sent log on top (wastage and expiry live in Stock) */
(function () { const _r = vRep; vRep = function () { let h = _r(); const a = h.indexOf('<div class="sect c-rep">Daily tasks'); if (a >= 0) { const b = h.indexOf('<div class="tgrid">', a); const cut = b > a ? b : h.indexOf('<div class="', h.indexOf('</button>', h.lastIndexOf('Expiry tracker (reports)')) + 9);
  const card = (act, k, t, s) => '<button class="card row2" data-a="' + act + '">' + nic(k, 'rep', 40, 13, 20) + '<span><b>' + t + '</b><span>' + s + '</span></span>' + ico('right', 18) + '</button>';
  h = h.slice(0, a) + '<div class="sect c-rep">Daily tasks · send by email</div>' + card('goSend', 'rep', 'Reports & emails', 'HV count · Other count · Wastage · Expiry — daily, parts, closing') + card('goSentLog', 'done', 'Sent log', 'Every email with its files') + h.slice(cut > a ? cut : a); } return h; }; })();
/* side menu: shortcuts with no other home only */
window.XD = function (item) { return item('openGmail', 'Office Gmail', 'Show · Back with the bottom bar', '<path d="M4 6h16v12H4z"/><path d="M4 6l8 7 8-7"/>') + item('dataToPhone', 'Save all data to phone', 'One file in Downloads', '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'); };
/* Back from the daily-task screens returns to the tab they live in */
(function () { const home = { ws: 'stock', expiry: 'stock', gprun: 'stock', send: 'reg', mailrun: 'reg', sentLog: 'reg' };
  const _b = XA.gpBack; XA.gpBack = () => { ui.view = 'ws'; render(); }; void _b;
  XA.back = XA.back || null;
  document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-a="back"]'); if (!b) return; const v = ui.view; if (home[v]) { ev.stopImmediatePropagation(); ev.preventDefault(); ui.view = null; ui.tab = home[v]; render(); window.scrollTo(0, 0); } }, true); })();

/* ---------- Email test mode: real Gmail draft, never sent, you look before it is discarded, then Drafts and Trash are cleaned ---------- */
const MT_STEPS = [['open', 'Gmail open · To · Cc · Subject'], ['fmt', 'Message format', 'Date band · cards · file cards · signature'], ['att', 'Attachments'], ['btn', 'Send button found · not pressed'], ['look', 'Waiting for you', 'The draft stays open in Gmail until you choose'],
  ['disc', 'Draft discarded'], ['drafts', 'Drafts clean', 'Only [JV TEST] mails are touched'], ['trash', 'Trash cleaned', 'Test mail deleted forever'], ['sent', 'Sent untouched', 'Nothing reached Sent']];
const mtWait = ms => new Promise(r => setTimeout(r, ms));
function mtSet(k, s, note) { const m = ui.mt; if (!m) return; m.s[k] = { st: s, note: note || (m.s[k] && s === m.s[k].st ? m.s[k].note : '') }; m.log.push(new Date().toTimeString().slice(0, 8) + ' ' + k + ' ' + s + (note ? ' · ' + note : '')); if (ui.view === 'mailTest' || ui.view === 'mtPv') render(); }
XV.mailTest = function () {
  const m = ui.mt, back = ui.mtFrom || 'sMail';
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="mtBack">‹ Back</button><h1 style="margin-top:10px">Testing email</h1><div class="sub">' + esc(m && m.subject ? m.subject : 'Fills a real Gmail draft · never sends') + '</div></div></header><main>'; void back;
  if (!m || m.phase === 'pick') {
    const sel = (m && m.pick) || ui.mtPick || 'ws';
    h += '<div class="sect">Which email</div><div class="card pad"><div class="fchips" style="flex-wrap:wrap">' + Object.keys(T4).map(t => CH('mtPick', t, T4[t].name, sel === t)).join('') + CH('mtPick', 'all', 'All 4 one by one', sel === 'all') + '</div></div>';
    h += '<div class="sect">What the test does</div><div class="card" style="overflow:hidden">' + MT_STEPS.map((s, i) => '<div class="srow"><span class="gpi run" style="background:#EFEDF4;color:#6B6F76">' + (i + 1) + '</span><span class="tx"><b>' + esc(s[1]) + '</b>' + (s[2] ? '<span>' + esc(s[2]) + '</span>' : '') + '</span></div>').join('') + '</div>';
    h += '<div class="note" style="margin:6px 4px 10px">Subject starts with [JV TEST]. Send stays blocked the whole time. Clean-up touches only mails with [JV TEST] in the subject.</div>';
    h += '<button class="btn main" style="width:100%" data-a="mtGo">Start test</button><button class="btn" style="width:100%;margin-top:8px" data-a="mtGoWatch">Start test and watch in Gmail</button>';
    return h + '</main>';
  }
  const ic = s => s === 'ok' ? '<span class="gpi ok">✓</span>' : s === 'bad' ? '<span class="gpi bad">✕</span>' : s === 'run' ? '<span class="gpi run">…</span>' : '<span class="gpi" style="background:#EFEDF4;color:#9A98A6">○</span>';
  if (m.queue && m.queue.length + m.doneN > 1) h += '<div class="note" style="margin:0 4px 6px">Email ' + (m.doneN + 1) + ' of ' + (m.queue.length + m.doneN + 1) + ' · ' + esc(T4[m.t].name) + '</div>';
  h += '<div class="card" style="overflow:hidden">' + MT_STEPS.map(s => { const x = m.s[s[0]] || { st: 'wait' }; return '<div class="srow' + (x.st === 'bad' ? ' gpbad' : '') + '">' + ic(x.st) + '<span class="tx"><b>' + esc(s[1]) + '</b><span' + (x.st === 'bad' ? ' style="color:#C8184A"' : '') + '>' + esc(x.note || s[2] || '') + '</span></span></div>'; }).join('') + '</div>';
  if (m.phase === 'fill') h += '<div class="grid2" style="margin-top:8px"><button class="btn" data-a="mtShow">Show Gmail</button><button class="btn" data-a="mtStop">Stop and clean</button></div>';
  if (m.phase === 'look') {
    h += '<div class="card pad" style="background:#15141C;color:#fff;margin-top:8px"><b style="font-size:16px">' + (m.fail ? 'Something did not fill right' : 'Ready for you to look') + '</b><div style="font-size:12.5px;color:#C9C5DA;margin-top:3px">Open it in Gmail exactly as the reader would see it, or preview here.</div></div>';
    h += '<button class="btn" style="width:100%;background:#E8A33D;border-color:#E8A33D;color:#15141C;margin-top:8px" data-a="mtShow">Open in Gmail</button><button class="btn" style="width:100%;margin-top:8px" data-a="mtPreview">Preview here</button>';
    h += '<button class="btn main" style="width:100%;margin-top:8px" data-a="mtDecide" data-v="ok">Looks right · discard and clean</button><button class="btn" style="width:100%;margin-top:8px;color:#C8184A;border-color:#C8184A" data-a="mtDecide" data-v="bad">Something is wrong · discard and report</button>';
  }
  if (m.phase === 'clean') h += '<div class="note" style="margin:8px 4px">Cleaning Gmail… keep the app open.</div><button class="btn" style="width:100%" data-a="mtShow">Watch in Gmail</button>';
  if (m.phase === 'done') {
    const bad = m.fail || MT_STEPS.some(s => (m.s[s[0]] || {}).st === 'bad');
    h += '<div class="card pad" style="text-align:center;margin-top:8px"><span class="gpi ' + (bad ? 'bad' : 'ok') + '" style="width:44px;height:44px;font-size:22px">' + (bad ? '✕' : '✓') + '</span><div style="font-weight:700;margin-top:8px">' + (bad ? (m.user === 'bad' ? 'You marked it wrong' : 'Test found a problem') : 'Test passed') + '</div><div class="note">' + (m.cleanOk ? 'Gmail is clean: no draft, nothing in Trash, nothing sent.' : 'Clean-up did not finish. Tap Clean again.') + '</div></div>';
    if (m.results && m.results.length) h += '<div class="sect">All tests</div><div class="card" style="overflow:hidden">' + m.results.map(r => '<div class="srow">' + ic(r.ok ? 'ok' : 'bad') + '<span class="tx"><b>' + esc(T4[r.t].name) + '</b><span>' + esc(r.ok ? 'Passed' : r.why) + '</span></span></div>').join('') + '</div>';
    if (bad) h += '<button class="btn main" style="width:100%;margin-top:8px" data-a="mtAgain">Try again</button><button class="btn" style="width:100%;margin-top:8px" data-a="mtAgainWatch">Try again and watch in Gmail</button><button class="btn" style="width:100%;margin-top:8px" data-a="mtCopy">Copy the report for Claude</button>';
    else h += '<button class="btn main" style="width:100%;margin-top:8px" data-a="mtBack">Done</button><button class="btn" style="width:100%;margin-top:8px" data-a="mtCopy">Copy the report</button>';
    if (!m.cleanOk) h += '<button class="btn" style="width:100%;margin-top:8px" data-a="mtClean">Clean again</button>';
  }
  return h + '</main>';
};
XV.mtPv = function () {
  const m = ui.mt, o = (m && m.st) || {}, when = m && m.stAt ? new Date(m.stAt).toTimeString().slice(0, 5) : '';
  let h = '<header class="top"><div><button class="btn sm ghost" data-a="sGo" data-v="mailTest">‹ Testing email</button><h1 style="margin-top:10px">Draft preview</h1><div class="sub">Read back from the Gmail draft' + (when ? ' at ' + when : '') + '</div></div></header><main>';
  if (!m) return h + '</main>';
  h += '<div class="card pad"><b style="font-size:13px">' + esc(o.subject || m.subject) + '</b><div class="note" style="margin:2px 0 8px">To ' + esc((m.to || []).join(', ')) + (m.cc.length ? ' · Cc ' + esc(m.cc.join(', ')) : '') + '</div>' +
    (o.html ? '<iframe id="mtFrame" sandbox="" style="width:100%;border:0;min-height:420px;background:#fff" title="Draft"></iframe>' : '<div class="note">Gmail did not return the message yet. Tap Check again.</div>') + '</div>';
  const fl = (o.files || []).map(x => x.toLowerCase());
  h += '<div class="sect">Attached in Gmail</div><div class="card" style="overflow:hidden">' + m.files.map((f, i) => { const on = fl.includes(f.name.toLowerCase()); return '<button class="srow' + (on ? '' : ' gpbad') + '" data-a="mtFile" data-v="' + i + '">' + (on ? '<span class="gpi ok">✓</span>' : '<span class="gpi bad">✕</span>') + '<span class="tx"><b>' + esc(f.name) + '</b><span>' + Math.max(1, Math.round(f.b64.length * 0.75 / 1024)) + ' KB · ' + (on ? 'tap to open the exact file' : 'not found in Gmail') + '</span></span></button>'; }).join('') + '</div>';
  h += '<div class="grid2" style="margin-top:8px"><button class="btn" data-a="mtRead">Check again</button><button class="btn" data-a="mtShow">Open in Gmail</button></div>';
  if (m.phase === 'look') h += '<button class="btn main" style="width:100%;margin-top:8px" data-a="mtDecide" data-v="ok">Looks right · discard and clean</button><button class="btn" style="width:100%;margin-top:8px;color:#C8184A;border-color:#C8184A" data-a="mtDecide" data-v="bad">Something is wrong · discard and report</button>';
  setTimeout(() => { const f = document.getElementById('mtFrame'); if (f && o.html) { f.srcdoc = '<!DOCTYPE html><html><head><meta charset="utf-8"><base target="_blank"><style>body{margin:0;font-family:Arial,sans-serif;font-size:13px}img{max-width:100%}</style></head><body>' + o.html + '</body></html>'; f.onload = () => { try { f.style.height = Math.max(300, f.contentDocument.body.scrollHeight + 20) + 'px'; } catch (e) {} }; } }, 0);
  return h + '</main>';
};
XA.mtOpen = t => { ui.mtFrom = ui.view || 'sMail'; ui.mtPick = t || ui.mtPick || 'ws'; if (!ui.mt || ui.mt.phase === 'done' || ui.mt.phase === 'pick') ui.mt = { phase: 'pick', pick: ui.mtPick }; ui.view = 'mailTest'; render(); window.scrollTo(0, 0); };
XA.mtPick = t => { ui.mtPick = t; if (ui.mt) ui.mt.pick = t; render(); };
XA.mtBack = () => { const m = ui.mt; if (m && (m.phase === 'fill' || m.phase === 'look' || m.phase === 'clean')) { toast('Finish or stop the test first.'); return; } ui.mt = null; XA.sGo(ui.mtFrom || 'sMail'); };
function mtBegin(watch) {
  if (!(N && N.gmailCompose && N.mailFiles && N.gmailClean)) { toast('Needs the new app (APK) from GitHub.'); return; }
  const pick = ui.mtPick || 'ws', list = pick === 'all' ? Object.keys(T4) : [pick];
  ui.mt = { phase: 'fill', queue: list.slice(1), doneN: 0, results: [], watch: !!watch, log: [] }; mtRun(list[0]);
}
function mtRun(t) {
  const m = ui.mt, R = R2(), p = perOf('day', today()), F = FILES(t).day, to = R.to[t] || ''; Object.assign(m, { t, s: {}, st: null, stAt: 0, phase: 'fill', fail: false, user: null, cleanOk: false, n: 0 });
  ui.view = 'mailTest'; render(); window.scrollTo(0, 0);
  if (!/@/.test(to)) { mtSet('open', 'bad', 'No To address for ' + T4[t].name + ' (Reports & emails)'); m.fail = true; m.why = 'No To address'; return mtNext(); }
  const files = []; try { if (F.pdf) files.push({ name: fileName(t, p, 'pdf'), b64: pdfB64(t, p), mime: 'application/pdf' }); if (F.xl) files.push({ name: fileName(t, p, 'xlsx'), b64: mkXlsx(t, p), mime: XMIME }); } catch (e) { mtSet('att', 'bad', 'Could not make the files: ' + e.message); m.fail = true; m.why = 'Files not made'; return mtNext(); }
  if (files.some(f => !f.b64)) { mtSet('att', 'bad', 'A file came out empty'); m.fail = true; m.why = 'File empty'; return mtNext(); }
  m.subject = '[JV TEST] ' + mailSubject(t, p); m.files = files; m.to = to.split(/[,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean); m.cc = String(R.cc[t] || '').split(/[,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!N.mailFiles(JSON.stringify(files))) { mtSet('att', 'bad', 'Could not prepare the files'); m.fail = true; m.why = 'Files not prepared'; return mtNext(); }
  ['open', 'fmt', 'att', 'btn'].forEach(k => mtSet(k, 'run'));
  N.gmailCompose(JSON.stringify({ to, cc: R.cc[t] || '', subject: m.subject, html: htmlTree(mailHtml(t, p, files.map(f => f.name))), text: mailText(t, p, files.map(f => f.name)), test: true }));
  if (m.watch && N.gmailShow) setTimeout(() => N.gmailShow(true), 600);
  clearInterval(m.poll); m.poll = setInterval(() => { if (!ui.mt || ui.mt.phase !== 'fill') { clearInterval(m.poll); return; } m.n++; if (m.n > 40) { clearInterval(m.poll); mtFillEnd(true); return; } try { N.gmailCheck(); } catch (e) {} }, 2500);
}
function mtEval(o) {
  const m = ui.mt, rec = o.rec || [], fl = (o.files || []).map(x => x.toLowerCase()), has = L => L.every(a => rec.includes(a));
  const r = { open: !!o.ok && has(m.to) && has(m.cc) && o.subject === m.subject, fmt: !!o.ok && o.bodyLen > 40 && !!o.table && !!o.sig, att: !!o.ok && m.files.every(f => fl.includes(f.name.toLowerCase())) && !o.uploading, btn: !!o.canSend };
  const note = { open: !o.ok ? 'Gmail not ready (sign in once with Show Gmail)' : !has(m.to) ? 'To missing: ' + m.to.filter(a => !rec.includes(a)).join(', ') : !has(m.cc) ? 'Cc missing: ' + m.cc.filter(a => !rec.includes(a)).join(', ') : o.subject !== m.subject ? 'Subject differs' : (m.to.length + m.cc.length) + ' addresses · subject matches',
    fmt: !o.bodyLen ? 'Message empty' : !o.table ? 'Plain text only, no cards' : !o.sig ? 'Signature missing' : 'Date band · cards · file cards · signature',
    att: o.uploading ? 'Uploading…' : fl.length + ' of ' + m.files.length + ' uploaded' + (m.files.length > fl.length ? '. ' + m.files.filter(f => !fl.includes(f.name.toLowerCase())).map(f => f.name.split('.').pop().toUpperCase()).join(', ') + ' did not attach by itself' : ''),
    btn: o.canSend ? 'Found · not pressed' : 'Not found yet' };
  return { r, note };
}
function mtFillEnd(timeout) {
  const m = ui.mt; if (!m || m.phase !== 'fill') return; clearInterval(m.poll);
  const e = m.st ? mtEval(m.st) : null; ['open', 'fmt', 'att', 'btn'].forEach(k => mtSet(k, e && e.r[k] ? 'ok' : 'bad', e ? e.note[k] : 'No answer from Gmail'));
  if (timeout || !e || Object.values(e.r).some(x => !x)) { m.fail = true; m.why = MT_STEPS.filter(s => (m.s[s[0]] || {}).st === 'bad').map(s => s[1] + ': ' + m.s[s[0]].note).join(' · '); }
  m.phase = 'look'; mtSet('look', 'run', 'The draft stays open in Gmail until you choose'); if (N.gmailCheck) N.gmailCheck();
}
(function () { const _s = window.jvMailState; window.jvMailState = raw => { const m = ui.mt;
  if (m && (m.phase === 'fill' || m.phase === 'look')) { let o = raw; try { if (typeof o === 'string') o = JSON.parse(o); } catch (e) { o = { ok: false }; } if (o && o.ok) { try { R2().gmailAt = new Date().toISOString(); save(); } catch (e) {} }
    if (o && o.sent) { m.fail = true; mtSet('sent', 'bad', 'Gmail says sent: this should never happen in a test'); }
    m.st = o; m.stAt = Date.now();
    if (m.phase === 'fill') { const e = mtEval(o); ['open', 'fmt', 'att', 'btn'].forEach(k => mtSet(k, e.r[k] ? 'ok' : 'run', e.note[k])); if (Object.values(e.r).every(Boolean)) setTimeout(() => mtFillEnd(false), 1200); }
    else if (ui.view === 'mtPv' || ui.view === 'mailTest') render();
    return; }
  return _s && _s(raw); }; })();
window.jvMtDecide = v => XA.mtDecide(v);
XA.mtShow = () => { if (N && N.gmailShow) N.gmailShow(true); };
XA.mtPreview = () => { ui.view = 'mtPv'; render(); window.scrollTo(0, 0); if (N && N.gmailCheck) N.gmailCheck(); };
XA.mtRead = () => { if (N && N.gmailCheck) N.gmailCheck(); toast('Reading the draft…'); };
XA.mtFile = i => { const m = ui.mt, f = m && m.files[+i]; if (f) saveBlobB64(f.b64, f.name, f.mime); };
XA.mtStop = () => { const m = ui.mt; if (!m) return; clearInterval(m.poll); m.fail = true; m.user = 'stop'; m.why = 'Stopped by you'; m.phase = 'look'; XA.mtDecide('stop'); };
XA.mtDecide = v => { const m = ui.mt; if (!m || m.phase !== 'look') return; if (v === 'bad') { m.fail = true; m.user = 'bad'; m.why = m.why || 'You marked it wrong'; } mtSet('look', v === 'ok' ? 'ok' : 'bad', v === 'ok' ? 'You checked it' : v === 'bad' ? 'You marked it wrong' : 'Stopped'); ui.view = 'mailTest'; mtClean(); };
function mtCall(step, ms) { return new Promise(res => { mtCall.w = mtCall.w || {}; const prev = mtCall.w[step]; if (prev) prev({ err: 'replaced' }); mtCall.w[step] = res; try { N.gmailClean(step); } catch (e) { delete mtCall.w[step]; res({ err: String(e) }); return; } setTimeout(() => { if (mtCall.w[step] === res) { delete mtCall.w[step]; res({ err: 'timeout' }); } }, ms || 9000); }); }
window.jvMailTest = (step, r) => { let o = r; try { if (typeof o === 'string') o = JSON.parse(o); } catch (e) { o = { raw: String(r) }; } if (o == null) o = {}; if (typeof o !== 'object') o = { raw: o }; const f = mtCall.w && mtCall.w[step]; if (f) { delete mtCall.w[step]; f(o); } };
async function mtRows(sel) { for (let i = 0; i < 8; i++) { await mtWait(1500); const o = await mtCall(sel ? 'pick' : 'scan'); if (o.err) return o; if (o.ready) return o; } return { err: 'Gmail list did not load' }; }
async function mtFolder(k, box) {
  mtSet(k, 'run', 'Opening ' + box + '…'); await mtCall('go:' + box); let o = await mtRows(box !== 'sent');
  if (o.err) { mtSet(k, 'bad', o.err); return false; }
  if (box === 'sent') { if (o.test) { mtSet(k, 'bad', o.test + ' test mail in Sent'); return false; } mtSet(k, 'ok', 'No [JV TEST] mail in Sent'); return true; }
  if (!o.test) { mtSet(k, 'ok', box === 'drafts' ? 'No [JV TEST] draft' : 'No [JV TEST] mail in Trash'); return true; }
  if (o.selOther) { mtSet(k, 'bad', 'Stopped: a mail without [JV TEST] was selected'); return false; }
  const a = await mtCall('act:' + box); if (a.raw === 'unsafe' || a.r === 'unsafe') { mtSet(k, 'bad', 'Stopped: a mail without [JV TEST] was selected'); return false; }
  await mtWait(1500); await mtCall('confirm'); await mtWait(2000);
  o = await mtRows(false); if (o.err) { mtSet(k, 'bad', o.err); return false; }
  if (o.test) { mtSet(k, 'bad', o.test + ' [JV TEST] mail still in ' + box); return false; }
  mtSet(k, 'ok', box === 'drafts' ? 'Draft removed' : 'Deleted forever'); return true;
}
async function mtClean() {
  const m = ui.mt; if (!m) return; m.phase = 'clean'; render();
  mtSet('disc', 'run'); const d = await mtCall('discard'); mtSet('disc', d.r === 'clicked' || d.raw === 'clicked' ? 'ok' : 'ok', d.r === 'clicked' || d.raw === 'clicked' ? 'Discarded' : 'Compose already closed · checked in Drafts'); await mtWait(2500);
  const a = await mtFolder('drafts', 'drafts'), b = await mtFolder('trash', 'trash'), c = await mtFolder('sent', 'sent');
  await mtCall('end', 5000); m.cleanOk = a && b && c; if (!m.cleanOk) { m.fail = true; m.why = (m.why ? m.why + ' · ' : '') + 'Clean-up did not finish'; }
  m.results.push({ t: m.t, ok: !m.fail, why: m.why || '' }); mtNext();
}
function mtNext() { const m = ui.mt; if (!m) return; if (m.phase === 'fill') { m.results.push({ t: m.t, ok: false, why: m.why || 'Failed' }); try { N.gmailClean && N.gmailClean('end'); } catch (e) {} }
  if (m.queue && m.queue.length) { m.doneN++; const t = m.queue.shift(); setTimeout(() => mtRun(t), 1200); return; }
  m.phase = 'done'; const bad = m.results.filter(r => !r.ok); if (bad.length) m.fail = true; m.cleanOk = m.cleanOk !== false && m.results.length > 0 ? m.cleanOk : m.cleanOk;
  R2().testLog = (R2().testLog || []).concat(m.results.map(r => ({ t: r.t, ok: r.ok, why: r.why, at: new Date().toISOString() }))).slice(-50); save(); ui.view = 'mailTest'; render(); }
XA.mtClean = () => { const m = ui.mt; if (!m) return; m.phase = 'look'; m.results = m.results.filter(r => r.t !== m.t); XA.mtDecide(m.user === 'bad' ? 'bad' : 'ok'); };
XA.mtAgain = () => { const w = ui.mt && ui.mt.watch; ui.mtPick = ui.mt && ui.mt.results && ui.mt.results.length > 1 ? 'all' : (ui.mt ? ui.mt.t : ui.mtPick); mtBegin(w); };
XA.mtAgainWatch = () => { ui.mtPick = ui.mt && ui.mt.results && ui.mt.results.length > 1 ? 'all' : (ui.mt ? ui.mt.t : ui.mtPick); mtBegin(true); };
XA.mtGo = () => mtBegin(false);
XA.mtGoWatch = () => mtBegin(true);
XA.mtCopy = () => { const m = ui.mt; if (!m) return; const o = m.st || {};
  const txt = ['JV StoreOps email test report', 'App ' + (window.APP_VER || '') + ' · ' + new Date().toString(), 'Report: ' + (T4[m.t] ? T4[m.t].name : m.t), 'Subject: ' + (m.subject || ''), 'To: ' + (m.to || []).join(', ') + ' · Cc: ' + (m.cc || []).join(', '), 'Files: ' + (m.files || []).map(f => f.name).join(', '), '',
    'Steps:'].concat(MT_STEPS.map(s => '- ' + s[1] + ': ' + ((m.s && m.s[s[0]]) ? m.s[s[0]].st + (m.s[s[0]].note ? ' · ' + m.s[s[0]].note : '') : 'not run'))).concat(['', 'Gmail read-back: ' + JSON.stringify({ ok: o.ok, rec: o.rec, subject: o.subject, bodyLen: o.bodyLen, table: o.table, sig: o.sig, files: o.files, uploading: o.uploading, canSend: o.canSend, err: o.err }), '', 'Results: ' + JSON.stringify(m.results || []), '', 'Log:']).concat(m.log || []).join('\n');
  let ok = false; try { if (N && N.copyText) { N.copyText(txt); ok = true; } } catch (e) {} try { if (!ok && navigator.clipboard) { navigator.clipboard.writeText(txt).catch(() => {}); ok = true; } } catch (e) {} toast(ok ? 'Report copied. Paste it to Claude.' : 'Could not copy'); };
/* entry points: each report's page, Office Gmail, and the Reports & emails screen */
(function () { const _t = XV.sRepT; XV.sRepT = function () { const h = _t.apply(this, arguments), t = ui.srt || 'hv', add = '<div class="sect">Test</div><div class="card" style="overflow:hidden">' + sRow('mtOpen', t, sIc('mail', '#FFF3DE', '#B36B00'), 'Test this email', 'Real Gmail draft with [JV TEST] · you look · then it is discarded and Trash cleaned') + '</div>'; const i = h.lastIndexOf('</main>'); return i > 0 ? h.slice(0, i) + add + h.slice(i) : h + add; };
  const _m = XV.sMail; XV.sMail = function () { const h = _m.apply(this, arguments), add = '<div class="sect">Test</div><div class="card" style="overflow:hidden">' + sRow('mtOpen', 'ws', sIc('mail', '#FFF3DE', '#B36B00'), 'Test an email', 'Fills a real draft, never sends, cleans Drafts and Trash') + '</div>'; const i = h.lastIndexOf('</main>'); return i > 0 ? h.slice(0, i) + add + h.slice(i) : h + add; }; })();
try { SET_INDEX.push(['Test an email Gmail draft JV TEST trash', 'sMail', 'Office Gmail · Test an email']); } catch (e) {}
