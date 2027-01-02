/* JV StoreOps 37.0 – new look: 4 tabs (Home · Issues & Returns · Stock & Data · Reports & Emails), expanding pills, in-app pickers,
   gate pass sections / batch / tracking, people + vehicle + mobile bound together, file names Task-Name-DD-MON-YYYY */
'use strict';
(function () {
const MONU = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const T = fn => { try { return fn(); } catch (e) { return ''; } };
const P2 = n => String(n).padStart(2, '0');

/* ---------- 1. file names: Task-Name-01-DEC-2027 ---------- */
try {
  T4.hv.file = 'High-Value-Articles-Cycle-Count'; T4.oa.file = 'Other-Articles-Daily-Cycle-Count'; T4.ws.file = 'Wastage-Tracking'; T4.ex.file = 'High-Value-Articles-Expiry-Tracker';
  const tag = p => { const [y, m, d] = String(p.from).split('-'), [, , d2] = String(p.to).split('-'), M = MONU[+m - 1];
    if (p.kind === 'day') return d + '-' + M + '-' + y; if (p.kind === 'month') return 'Closing-' + M + '-' + y; return d + '-to-' + d2 + '-' + M + '-' + y; };
  window.jvFileTag = tag;
  fileName = function (t, p, ext) { return T4[t].file + '-' + tag(p) + '.' + ext; };
} catch (e) {}

/* ---------- 2. four tabs ---------- */
try {
  TABS.length = 0; TABS.push(['home', 'Home'], ['iss', 'Issues'], ['stock', 'Stock'], ['reg', 'Reports']);
  TAB_OF.ret = 'iss'; TAB_OF.pend = 'iss'; TAB_OF.find = 'stock'; TAB_OF.set = '';
  ICON.iss = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v14M4 15l3 3 3-3M17 20V6M14 9l3-3 3 3"/></svg>';
  ICON.reg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 6h16v12H4z"/><path d="M4 6l8 7 8-7"/></svg>';
} catch (e) {}
const VIEW_TAB = { ws: 'stock', expiry: 'stock', gprun: 'stock', gpTrack: 'stock', gpBatch: 'stock', dPeople: 'stock', dMess: 'stock', send: 'reg', mailrun: 'reg', sentLog: 'reg', mailTest: 'reg', mtPv: 'reg' };

/* ---------- shared bits ---------- */
const SVG = {
  doc: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>', chk: '<path d="M5 12l4 4 10-10"/>', gate: '<path d="M3 7h18M6 7v13h12V7M9 7V4h6v3"/>', trk: '<path d="M4 18h2a2 2 0 0 0 4 0h4a2 2 0 0 0 4 0h2v-5l-3-5h-5v10"/><path d="M4 18V7h10"/>',
  alrt: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>', mail: '<path d="M4 6h16v12H4z"/><path d="M4 6l8 7 8-7"/>', send: '<path d="M21 3L3 11l7 3 3 7z"/><path d="M10 14l11-11"/>', home: '<path d="M4 11l8-7 8 7v9H4z"/>',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
  cloud: '<path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 11a4 4 0 0 1-1 7z"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  srch: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>', plus: '<path d="M12 5v14M5 12h14"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'
};
const sv = (k, s) => '<svg viewBox="0 0 24 24" width="' + (s || 20) + '" height="' + (s || 20) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (SVG[k] || SVG.doc) + '</svg>';
const GR = { blue: 'linear-gradient(140deg,#7B8CFF,#3142D8)', green: 'linear-gradient(140deg,#8FE0B5,#2BA36A)', orange: 'linear-gradient(140deg,#FFC38A,#E8893A)', pink: 'linear-gradient(140deg,#F59BB5,#D2416B)', violet: 'linear-gradient(140deg,#C7BEF5,#7A68D8)', teal: 'linear-gradient(140deg,#9FD8E0,#3C94A6)', sage: 'linear-gradient(140deg,#B5CDB7,#6E9A78)', ink: 'linear-gradient(140deg,#5B5866,#17161D)' };
const th = (k, g) => '<span class="jth" style="background:' + (GR[g] || g) + '">' + sv(k, 20) + '</span>';
const li = (a, v, k, g, t, s, right) => '<button class="jli" data-a="' + a + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + '>' + th(k, g) + '<span class="tx"><b>' + t + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</span>' + (right || '<span class="jar"></span>') + '</button>';
const pl = (cls, t) => '<span class="jpl ' + cls + '">' + esc(t) + '</span>';
const tc = (a, v, g, chip, big, t, s) => '<button class="jtc" data-a="' + a + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + ' style="background:' + g + '">' + (chip ? '<span class="chip2">' + esc(chip) + '</span>' : '') + (big ? '<span class="bigc">' + big + '</span>' : '') + '<b>' + t + '</b><span>' + (s || '') + '</span></button>';
const RG = { blue: 'radial-gradient(circle at 70% 20%,#7B8CFF,#3142D8 70%)', green: 'radial-gradient(circle at 70% 20%,#8FE0B5,#2BA36A 75%)', orange: 'radial-gradient(circle at 70% 20%,#FFC38A,#E8893A 75%)', pink: 'radial-gradient(circle at 70% 20%,#F59BB5,#D2416B 75%)', violet: 'radial-gradient(circle at 70% 20%,#C7BEF5,#7A68D8 75%)', teal: 'radial-gradient(circle at 70% 20%,#9FD8E0,#3C94A6 75%)', sage: 'radial-gradient(circle at 70% 20%,#B5CDB7,#6E9A78 75%)' };
function hero(cls, kick, big, bs, cells, extra) { return '<section class="jhero ' + cls + '"><span class="g1"></span><span class="g2"></span><small><i></i>' + esc(kick) + '</small><div class="hbig"><b>' + big + '</b><span>' + bs + '</span></div>' + (extra || '') + (cells && cells.length ? '<div class="jhr">' + cells.map(c => '<button' + (c[2] ? ' data-a="' + c[2] + '"' + (c[3] ? ' data-v="' + esc(c[3]) + '"' : '') : '') + '><b>' + c[0] + '</b><span>' + esc(c[1]) + '</span></button>').join('') + '</div>' : '') + '</section>'; }
const sh = (t, r) => '<div class="jsh"><b>' + t + '</b>' + (r ? '<span>' + r + '</span>' : '') + '</div>';
function injAfterHeader(h, add) { const i = h.indexOf('</header>'); if (i >= 0) return h.slice(0, i + 9) + add + h.slice(i + 9); const m = h.indexOf('<main'); if (m >= 0) { const e = h.indexOf('>', m) + 1; return h.slice(0, e) + add + h.slice(e); } return add + h; }
function injMainTop(h, add) { const m = h.indexOf('<main'); if (m < 0) return add + h; const e = h.indexOf('>', m) + 1; return h.slice(0, e) + add + h.slice(e); }
function injMainEnd(h, add) { const i = h.lastIndexOf('</main>'); return i < 0 ? h + add : h.slice(0, i) + add + h.slice(i); }
function wsDayOf(d) { return (S.ws || []).filter(w => w.date === d && !w.void); }
function gpStage(w) { const g = w.gp || {}; if (g.approved || /^approved/i.test(g.mgmt || '')) return 4; if (/unapproved|reject/i.test((g.hod || '') + (g.mgmt || ''))) return -1; if (/^approved/i.test(g.hod || '')) return 3; if (g.no) return 2; return 1; }

/* ---------- 3. Home: greeting + hero on the dashboard ---------- */
try { const _d = vDash; vDash = function () { let h = _d(); try {
  const D = dashData(), hr = new Date().getHours(), gr = hr < 12 ? 'Good morning.' : hr < 17 ? 'Good afternoon.' : 'Good evening.';
  const open = D.RQ.filter(r => r.st !== 'done').length, ready = new Set(D.ready.map(l => l.req)).size, rl = D.per === 'today' ? "Today's issues" : D.per === 'week' ? "This week's issues" : "This month's issues";
  const top = '<div class="jgreet"><h1>' + gr + '</h1><div class="sub">' + (S.stockAt ? 'Live stock ' + clk(S.stockAt) : 'Live stock not fetched yet') + ' · ' + esc((S.me && S.me.storeName) || 'Ration Store') + '</div></div>' +
    hero('', rl, num(D.RQ.length), 'requests · ' + num(open) + ' open · ' + num(D.ready.length) + ' ready to issue', [[num(D.pend.length), 'Pending', 'dashSh', 'pend'], [num(D.short.length), 'Short', 'dashSh', 'short'], [num(D.cur.rets), 'Returns', 'dashSh', 'rets']]);
  void ready; const i = h.indexOf('<div class="per2">'); h = i >= 0 ? h.slice(0, i) + top + h.slice(i) : injMainTop(h, top);
  /* daily work as swipe cards */
  const d = today(), hv = T(() => hvDay(d)), oa = T(() => oaDay(d)) || [], ws = wsDayOf(d), sent = new Set(R2().log.filter(x => x.sent && String(x.at).slice(0, 10) === d).map(x => x.t));
  const hvN = hv && hv.items ? hv.items.length : 0, hvK = hv && hv.items ? hv.items.filter(i => i.physical !== '' && i.physical != null).length : 0;
  const oaItems = [].concat(...(oa || []).map(c => c.items || [])), oaK = oaItems.filter(i => i.physical !== '' && i.physical != null).length;
  const gpOk = ws.filter(w => w.gp && w.gp.no).length, hod = ws.filter(w => gpStage(w) === 2).length, exN = T(() => exRows(d).filter(r => r.band === 'exp' || r.band === 'd15').length) || 0;
  const cards = '<div class="jhs">' + tc('dCount', null, RG.blue, hv && hv.status === 'done' ? 'DONE' : hvN ? 'GOING' : 'START', hvN ? hvK + '/' + hvN : '–', 'High Value count', sent.has('hv') ? 'Email sent' : 'Email not sent') +
    tc('empOpen', null, RG.orange, oaItems.length && oaK === oaItems.length ? 'DONE' : oaItems.length ? 'GOING' : 'START', oaItems.length ? oaK + '/' + oaItems.length : '–', 'Other Articles count', sent.has('oa') ? 'Email sent' : 'Email not sent') +
    tc('goWs', null, RG.violet, hod ? hod + ' AT HOD' : ws.length ? 'TODAY' : 'NONE', ws.length ? gpOk + '/' + ws.length : '0', 'Gate passes', fmtN(ws.reduce((s, w) => s + wsNet(w), 0)) + ' KG out') +
    tc('goExp', null, RG.pink, exN ? 'CHECK' : 'OK', String(exN), 'Expiry', 'within 15 days') +
    tc('goSend', null, RG.teal, (4 - sent.size) ? (4 - sent.size) + ' LEFT' : 'ALL SENT', sent.size + '/4', 'Emails', 'reports sent today') + '</div>';
  const j = h.indexOf('<div class="dsl">DAILY WORK'); h = j >= 0 ? h.slice(0, j) + sh('Daily work', sent.size + ' of 4 emails sent') + cards + h.slice(j) : h;
} catch (e) {} return h; }; } catch (e) {}
/* the old "Reports, wastage & expiry" block came out on the Issues tab: remove it everywhere */
try { const _h = vHome; vHome = function () { const h = _h(); const a = h.indexOf('<div class="dsl">REPORTS, WASTAGE'); if (a < 0) return h; const b = h.indexOf('</div></div>', h.indexOf('<div class="card"', a)); return b < 0 ? h : h.slice(0, a) + h.slice(b + 12); }; } catch (e) {}

/* ---------- 4. Issues & Returns: one tab, two sides; returns by date ---------- */
function irSwitch(side) {
  const iN = T(() => requests().filter(r => r.date === (ui.homeDate || today())).length) || 0, rN = (S.returns || []).filter(r => retDay(r) === (ui.retDay || today())).length;
  return '<div class="jseg"><button data-a="tab" data-v="iss" class="' + (side === 'iss' ? 'on' : '') + '">Issues<em>' + iN + '</em></button><button data-a="tab" data-v="ret" class="' + (side === 'ret' ? 'on' : '') + '">Returns<em>' + rN + '</em></button></div>';
}
try { const _i = vIss; vIss = function () { return injAfterHeader(_i(), irSwitch('iss')).replace('<h1>Issues</h1>', '<h1>Issues &amp; Returns</h1>'); }; } catch (e) {}
try { const _p = vIssPend; vIssPend = function () { const h = _p(); return h.indexOf('</header>') >= 0 ? injAfterHeader(h, irSwitch('iss')) : irSwitch('iss') + h; }; } catch (e) {}
function retStrip() {
  const d = ui.retDay || today(), td = today(), mode = ui.retMode || 'day', from = isoAdd(d, -20) < isoAdd(td, -45) ? isoAdd(d, -10) : isoAdd(td, -45), to = isoAdd(td, 7);
  const by = {}; (S.returns || []).forEach(r => { const k = retDay(r); by[k] = by[k] || [0, 0]; by[k][0]++; if (!r.serial) by[k][1]++; });
  let h = '<div class="jsub">' + [['day', 'Day'], ['all', 'All days']].map(([k, l]) => '<button data-a="retMode" data-v="' + k + '" class="' + (mode === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  if (mode === 'day') {
    h += '<div class="jmon"><b>' + new Date(d + 'T12:00').toLocaleString('en-US', { month: 'long', year: 'numeric' }) + '</b><span><button data-a="retDay" data-v="' + td + '"' + (d === td ? ' class="on"' : '') + '>Today</button><label class="jpick">Pick date<input type="date" class="dthid" data-retday="1" value="' + d + '"></label></span></div><div class="jdays" id="jretdays">';
    for (let iso = from, n = 0; iso <= to && n < 120; iso = isoAdd(iso, 1), n++) { const dd = new Date(iso + 'T12:00'), b = by[iso];
      h += '<button class="jd' + (iso === d ? ' on' : '') + '" data-a="retDay" data-v="' + iso + '"><small>' + dd.toLocaleString('en-GB', { weekday: 'short' }) + '</small><b>' + dd.getDate() + '</b><i class="' + (b ? (b[1] ? 'ad' : 'gd') : '') + '"></i></button>'; }
    h += '</div>';
    const L = (S.returns || []).filter(r => retDay(r) === d), arts = L.reduce((n, r) => n + r.items.length, 0), on = L.filter(r => r.serial).length;
    h += hero('ink', fmtLong(d), num(arts), 'articles · ' + L.length + ' returns', [[on, 'On CUIMS'], [L.length - on, 'Not on CUIMS']]);
    setTimeout(() => { try { const el = document.getElementById('jretdays'), o = el && el.querySelector('.jd.on'); if (el && o) el.scrollLeft = o.offsetLeft - el.offsetLeft - el.clientWidth / 2 + o.offsetWidth / 2; } catch (e) {} }, 80);
  }
  return h;
}
try { const _r = vRet; vRet = function () {
  const f = fltGet('ret'), mode = ui.retMode || 'day'; if (mode === 'day') { f.rd = ui.retDay || today(); f.id = ''; } else if (ui._retWasDay) { f.rd = ''; f.id = ''; } ui._retWasDay = mode === 'day';
  let h = _r(); h = h.replace('<h1>Returns</h1>', '<h1>Issues &amp; Returns</h1>');
  /* the KPI boxes on top are replaced by the day card */
  h = h.replace(/<div class="kgrid">[\s\S]*?<\/div>(?=<label class="f">Return date|<div class="fbar")/, '');
  h = h.replace(/<label class="f">Return date<input[^>]*><\/label>/, '');
  if (mode === 'day') h = h.replace(/<div class="fbar">[\s\S]*?<\/div>(?=<div class="seg">)/, '');
  return injAfterHeader(h, irSwitch('ret') + retStrip()); }; } catch (e) {}
XA.retDay = v => { ui.retDay = v || today(); ui.retMode = 'day'; render(); };
XA.retMode = v => { ui.retMode = v; render(); };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (d && d.retday) { ui.retDay = ev.target.value || today(); ui.retMode = 'day'; setTimeout(render, 0); } });

/* ---------- 5. expanding pills (one open at a time, opens in place) ---------- */
function pillify(h, key, opts) {
  opts = opts || {}; let doc; try { doc = new DOMParser().parseFromString('<div id="r">' + h + '</div>', 'text/html'); } catch (e) { return h; }
  const main = doc.querySelector('#r main'); if (!main) return h;
  const kids = [...main.children], out = []; let cur = null;
  ui.pillOpen = ui.pillOpen || {}; const open = ui.pillOpen[key];
  const flush = () => { if (!cur) return; const id = cur.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), isOpen = open === id, m = (opts.meta || {})[cur.title] || {};
    const p = doc.createElement('div'); p.className = 'jpill' + (isOpen ? ' open' : '');
    const n = cur.els.reduce((c, e) => c + (e.matches('button,[data-a]') ? 1 : e.querySelectorAll('[data-a]').length), 0);
    p.innerHTML = '<button class="jph" data-a="pillT" data-v="' + key + '|' + id + '">' + th(m.ic || 'list', m.g || 'violet') + '<span class="tx"><b>' + esc(cur.title) + '</b><span>' + esc(m.sub || (n + ' item' + (n === 1 ? '' : 's'))) + '</span></span>' + (m.badge || '') + '<span class="jtog"></span></button>';
    const body = doc.createElement('div'); body.className = 'jpb'; cur.els.forEach(e => body.appendChild(e)); if (isOpen) p.appendChild(body); out.push(p); cur = null; };
  kids.forEach(e => { if (e.classList.contains('sect') || e.classList.contains('dsl')) { flush(); cur = { title: (e.childNodes[0] && e.childNodes[0].textContent || e.textContent).trim(), els: [] }; } else if (cur) cur.els.push(e); else out.push(e); });
  flush(); main.innerHTML = ''; out.forEach(e => main.appendChild(e));
  return doc.querySelector('#r').innerHTML;
}
XA.pillT = v => { const [k, id] = String(v).split('|'); ui.pillOpen = ui.pillOpen || {}; ui.pillOpen[k] = ui.pillOpen[k] === id ? null : id; const y = window.scrollY; render(); window.scrollTo(0, y); };

/* ---------- 6. Stock & Data ---------- */
try { const _s = vStk; vStk = function () { let h = _s();
  const d = today(), ws = wsDayOf(d), net = ws.reduce((s, w) => s + wsNet(w), 0), all = (S.ws || []).filter(w => !w.void), st = all.map(gpStage);
  h = h.replace('<h1>Stock</h1>', '<h1>Stock &amp; Data</h1>').replace('Search any item, slip or store…', 'Search item, slip, store…');
  const heroH = hero('vio', 'Going out today', fmtN(net), 'KG · ' + ws.length + ' wastage entr' + (ws.length === 1 ? 'y' : 'ies'), [[st.filter(x => x === 4).length, 'Approved', 'goTrack'], [st.filter(x => x === 2 || x === 3).length, 'Waiting', 'goTrack'], [all.filter(w => !(w.gp && w.gp.no)).length, 'No GP no.', 'goTrack']]);
  /* Going out: entry, batch, tracking */
  const going = '<div class="sect">Going out</div>' + li('goWs', null, 'gate', 'violet', 'Wastage entry', ws.length + ' today · ' + fmtN(net) + ' KG') + li('goBatch', null, 'list', 'violet', 'Create gate passes in batch', ws.filter(w => !(w.gp && w.gp.no)).length + ' waiting today') + li('goTrack', null, 'trk', 'violet', 'Gate pass tracking', 'Saved · CUIMS · HOD · Management · Approved');
  const data = '<div class="sect">Data</div>' + li('goPeople', null, 'trk', 'violet', 'People &amp; vehicles', (S.takers || []).length + ' · name, vehicle and mobile together') + li('goMess', null, 'home', 'sage', 'Messes &amp; representatives', T(() => messList().length) + ' messes · ' + Object.keys(S.ppl || {}).length + ' people') +
    li('goSet', null, 'box', 'orange', 'Stores &amp; receivers', 'Project areas, GA / E codes');
  /* remove the old Going out block from ops3 and rebuild */
  h = h.replace(/<div class="sect c-stock">Going out<\/div><button class="card row2" data-a="goWs">[\s\S]*?<\/button>/, '');
  h = injMainEnd(h, going + data);
  const si = h.indexOf('<button class="srch2"'); if (si >= 0) { const se = h.indexOf('</button>', si) + 9; h = h.slice(0, se) + heroH + h.slice(se); } else h = injMainTop(h, heroH);
  const xn = T(() => expiryRows().filter(r => r.left <= expDays()).length) || 0;
  return pillify(h, 'stock', { meta: { 'Stock checks': { ic: 'alrt', g: 'pink', sub: 'Expiry · ERP · Zero-stock · Live search', badge: xn ? pl('jpR', xn + '') : '' }, Counting: { ic: 'chk', g: 'green', sub: 'High Value · Other Articles · history' }, 'Going out': { ic: 'trk', g: 'violet', sub: 'Wastage · batch gate passes · tracking', badge: st.filter(x => x === 2 || x === 3).length ? pl('jpA', st.filter(x => x === 2 || x === 3).length + ' waiting') : '' }, Data: { ic: 'list', g: 'sage', sub: 'People & vehicles · messes · stores' } } });
}; } catch (e) {}
XA.goTrack = () => { ui.view = 'gpTrack'; render(); window.scrollTo(0, 0); };
XA.goBatch = () => { ui.gpB = null; ui.view = 'gpBatch'; render(); window.scrollTo(0, 0); };
XA.goPeople = () => { ui.view = 'dPeople'; render(); window.scrollTo(0, 0); };
XA.goMess = () => { ui.view = 'dMess'; render(); window.scrollTo(0, 0); };
const vHead = (t, s, back) => '<header class="top"><div><button class="btn sm ghost" data-a="' + (back || 'jBack') + '">‹ Back</button><h1 style="margin-top:10px">' + t + '</h1>' + (s ? '<div class="sub">' + s + '</div>' : '') + '</div></header><main>';
XA.jBack = () => { const v = ui.view; ui.view = VIEW_TAB[v] === 'reg' ? null : null; ui.tab = VIEW_TAB[v] || 'home'; render(); window.scrollTo(0, 0); };

/* People & vehicles: name, vehicle, mobile always together */
function tkNorm(x) { return { name: String(x.name || '').trim(), vehicle: String(x.vehicle || '').trim().toUpperCase(), mobile: String(x.mobile || '').replace(/[^\d+]/g, '') }; }
XV.dPeople = function () {
  const q = (ui.dpQ || '').toLowerCase(), L = (S.takers || []).map((x, i) => [x, i]).filter(([x]) => !q || [x.name, x.vehicle, x.mobile].join(' ').toLowerCase().includes(q));
  let h = vHead('People &amp; vehicles', (S.takers || []).length + ' saved · search by name, vehicle or mobile');
  h += '<div class="jsrch">' + sv('srch', 16) + '<input type="search" data-dpq="1" value="' + esc(ui.dpQ || '') + '" placeholder="Name, vehicle or mobile"></div>';
  h += '<button class="btn main" style="width:100%;margin-bottom:10px" data-a="tkNew">' + sv('plus', 16) + ' Add person</button>';
  h += '<div class="jwc">' + (L.length ? L.map(([x, i]) => '<button class="jli" data-a="tkEdit" data-v="' + i + '">' + th('trk', 'violet') + '<span class="tx"><b>' + esc(x.name || '—') + '</b><span>' + esc([x.vehicle, x.mobile].filter(Boolean).join(' · ') || 'No vehicle / mobile') + '</span></span><span class="jar"></span></button>').join('') : '<div class="jempty">No one yet. People are saved from wastage entries, or add one here.</div>') + '</div>';
  return h + '</main>';
};
document.addEventListener('input', ev => { const d = ev.target && ev.target.dataset; if (d && d.dpq) { ui.dpQ = ev.target.value; clearTimeout(ui._dpT); ui._dpT = setTimeout(() => { const p = ev.target.selectionStart; render(); const el = document.querySelector('[data-dpq]'); if (el) { el.focus(); try { el.setSelectionRange(p, p); } catch (e) {} } }, 250); } });
XA.tkNew = () => { ui.tkF = { i: -1, name: '', vehicle: '', mobile: '' }; ui.sheet = { kind: 'tkForm' }; renderSheet(); };
XA.tkEdit = i => { const x = S.takers[+i]; if (!x) return; ui.tkF = Object.assign({ i: +i }, tkNorm(x)); ui.sheet = { kind: 'tkForm' }; renderSheet(); };
XS.tkForm = () => { const F = ui.tkF || {}, f = (k, l, t) => '<label class="f">' + l + '<input type="' + (t || 'text') + '" data-tkf="' + k + '" value="' + esc(F[k] || '') + '"' + (k === 'vehicle' ? ' style="text-transform:uppercase"' : '') + '></label>';
  const dup = tkDup(F); return '<div class="row"><h2>' + (F.i >= 0 ? 'Edit person' : 'New person') + '</h2><button class="btn sm ghost" data-a="closeSheet">Cancel</button></div><div class="note">Name, vehicle and mobile are saved together. Picking any one fills all three.</div>' +
    f('name', 'Name') + '<div class="grid2">' + f('vehicle', 'Vehicle') + f('mobile', 'Mobile', 'tel') + '</div>' + (dup ? '<div class="note" style="color:#C8184A">' + esc(dup) + '</div>' : '') +
    '<button class="btn main" style="width:100%;margin-top:10px" data-a="tkSave">Save</button>' + (F.i >= 0 ? '<button class="btn" style="width:100%;margin-top:8px;color:#C8184A" data-a="tkDel2">Remove</button>' : ''); };
function tkDup(F) { const v = String(F.vehicle || '').trim().toUpperCase(), m = String(F.mobile || '').replace(/[^\d+]/g, ''); const o = (S.takers || []).find((x, i) => i !== F.i && ((v && String(x.vehicle || '').toUpperCase() === v) || (m && String(x.mobile || '').replace(/[^\d+]/g, '') === m)));
  return o ? (v && String(o.vehicle || '').toUpperCase() === v ? 'Vehicle ' + v : 'Mobile ' + m) + ' is already saved with ' + o.name + '.' : ''; }
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (d && d.tkf && ui.tkF) { ui.tkF[d.tkf] = ev.target.value; setTimeout(renderSheet, 0); } });
XA.tkSave = () => { document.querySelectorAll('#sheet [data-tkf]').forEach(el => ui.tkF[el.dataset.tkf] = el.value); const F = ui.tkF, x = tkNorm(F); if (!x.name) { toast('Type the name.'); return; }
  if (F.i >= 0 && S.takers[F.i]) S.takers[F.i] = x; else S.takers.push(x); save(); ui.sheet = null; renderSheet(); render(); toast('Saved ' + x.name); };
XA.tkDel2 = async () => { const F = ui.tkF; if (!F || F.i < 0) return; if (!(await uiConfirm('Remove ' + (S.takers[F.i] || {}).name + '?', 'Remove', true))) return; S.takers.splice(F.i, 1); save(); ui.sheet = null; renderSheet(); render(); };

XV.dMess = function () {
  let h = vHead('Messes &amp; representatives', 'Any person can take wastage from any mess');
  const M = T(() => messList()) || [];
  h += sh('Messes', M.length + '') + '<div class="jwc">' + (M.length ? M.map(m => '<div class="jli">' + th('home', 'sage') + '<span class="tx"><b>' + esc(m) + '</b><span>' + (S.ws || []).filter(w => w.mess === m && !w.void).length + ' wastage entries</span></span></div>').join('') : '<div class="jempty">None yet.</div>') + '</div>';
  const P = Object.entries(S.ppl || {});
  h += sh('Representatives', P.length + '') + '<div class="jwc">' + (P.length ? P.map(([e, x]) => '<div class="jli">' + th('user', 'blue') + '<span class="tx"><b>' + esc(x.name || e) + '</b><span>' + esc([e, x.desig, x.dept].filter(Boolean).join(' · ')) + '</span></span>' + (x.dept && !/hostel\s*mess/i.test(x.dept) ? pl('jpR', 'Check dept') : '') + '</div>').join('') : '<div class="jempty">None yet. Saved from Staff Search.</div>') + '</div>';
  return h + '</main>';
};

/* ---------- 7. in-app picker (no phone dropdowns) ---------- */
function pkItems(kind) {
  if (kind === 'taker') return (S.takers || []).map((x, i) => ({ id: String(i), t: x.name, s: [x.vehicle, x.mobile].filter(Boolean).join(' · '), k: [x.name, x.vehicle, x.mobile].join(' '), cols: [x.name, x.vehicle || '', x.mobile || ''] }));
  if (kind === 'mess') return (T(() => messList()) || []).map(m => ({ id: m, t: m, s: '', k: m }));
  if (kind === 'rep') return Object.entries(S.ppl || {}).filter(([e]) => !(/^\d+$/.test(e) && S.ppl[pplKey(e)])).map(([e, x]) => ({ id: e, t: (x.name || e), s: [e, x.desig].filter(Boolean).join(' · '), k: [e, x.name, x.desig].join(' ') }));
  return [];
}
const PK_T = { taker: 'Taken by', mess: 'Mess', rep: 'Requested by (representative)' };
function pkRender() {
  let el = document.getElementById('jvpk'); const P = ui.pk; if (!P) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'jvpk'; document.body.appendChild(el); }
  const q = (P.q || '').trim().toLowerCase(), all = pkItems(P.kind), L = all.filter(x => !q || x.k.toLowerCase().includes(q)).slice(0, 60);
  const mk = s => { const t = String(s || ''); if (!q) return esc(t); const i = t.toLowerCase().indexOf(q); return i < 0 ? esc(t) : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)); };
  el.innerHTML = '<div class="pkbg" data-a="pkClose"></div><div class="pksheet"><div class="pkgrab"></div><div class="pkhd"><b>' + esc(PK_T[P.kind] || 'Choose') + '</b><button class="btn sm ghost" data-a="pkClose">Close</button></div>' +
    '<div class="jsrch" style="margin:0 0 6px">' + sv('srch', 16) + '<input type="search" id="pkq" value="' + esc(P.q || '') + '" placeholder="' + (P.kind === 'taker' ? 'Name, vehicle or mobile' : 'Type to search') + '" autocomplete="off"></div>' +
    '<div class="pkhint">' + (q ? L.length + ' found' : (P.kind === 'taker' ? 'Search any one of name, vehicle or mobile' : all.length + ' saved')) + '</div><div class="pklist">' +
    L.map(x => '<button class="pkopt' + (P.cur === x.id ? ' sel' : '') + '" data-a="pkPick" data-v="' + esc(x.id) + '"><span class="rad"></span>' + (x.cols ? '<span class="trio"><b>' + mk(x.cols[0]) + '</b><span>' + mk(x.cols[1]) + '</span><span>' + mk(x.cols[2]) + '</span></span>' : '<span class="tx"><b>' + mk(x.t) + '</b>' + (x.s ? '<span>' + mk(x.s) + '</span>' : '') + '</span>') + '</button>').join('') +
    (!L.length ? '<div class="jempty">Nothing matches.</div>' : '') + '</div>' +
    (P.kind === 'taker' ? '<button class="pkadd" data-a="pkNewTaker"><span class="plus">+</span>Add new person' + (q ? ' “' + esc(P.q) + '”' : '') + '</button>' : P.kind === 'mess' && q ? '<button class="pkadd" data-a="pkUse"><span class="plus">+</span>Use “' + esc(P.q) + '”</button>' : P.kind === 'rep' && q ? '<button class="pkadd" data-a="pkUse"><span class="plus">+</span>Use emp code “' + esc(P.q.toUpperCase()) + '”</button>' : '') + '</div>';
  const inp = document.getElementById('pkq'); if (inp && P.focus !== false) { inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) {} }
}
document.addEventListener('input', ev => { if (ev.target && ev.target.id === 'pkq' && ui.pk) { ui.pk.q = ev.target.value; clearTimeout(ui._pkT); ui._pkT = setTimeout(pkRender, 120); } });
document.addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('#jvpk [data-a]'); if (!b) return; ev.stopImmediatePropagation(); ev.preventDefault(); const a = b.dataset.a, v = b.dataset.v; try { XA[a] && XA[a](v); } catch (e) {} }, true);
XA.pkOpen = kind => { const F = ui.wsF || {}; ui.pk = { kind, q: '', cur: kind === 'taker' ? String((S.takers || []).findIndex(x => (x.name || '').toLowerCase() === String(F.taker || '').toLowerCase())) : kind === 'mess' ? F.mess : F.rep }; pkRender(); };
XA.pkClose = () => { ui.pk = null; pkRender(); };
XA.pkPick = id => { const P = ui.pk, F = ui.wsF; if (!P || !F) return; if (P.kind === 'taker') { const x = S.takers[+id]; if (x) { F.taker = x.name; F.vehicle = x.vehicle || ''; F.mobile = x.mobile || ''; F._tkAuto = true; } }
  else if (P.kind === 'mess') F.mess = id; else if (P.kind === 'rep') F.rep = id; ui.pk = null; pkRender(); renderSheet(); };
XA.pkUse = () => { const P = ui.pk, F = ui.wsF; if (!P || !F) return; const q = String(P.q || '').trim(); if (!q) return; if (P.kind === 'mess') F.mess = q; if (P.kind === 'rep') F.rep = q.toUpperCase(); ui.pk = null; pkRender(); renderSheet(); };
XA.pkNewTaker = () => { const P = ui.pk, F = ui.wsF; if (!F) return; const q = String(P && P.q || '').trim(); F.taker = /\d{5,}/.test(q.replace(/\s/g, '')) ? '' : /\d/.test(q) ? '' : q; F.vehicle = /[A-Z]{2}\s*\d/i.test(q) ? q.toUpperCase() : ''; F.mobile = /^\+?\d[\d\s]{7,}$/.test(q) ? q.replace(/\s/g, '') : ''; F._tkAuto = false; F._tkNew = true; ui.pk = null; pkRender(); renderSheet(); };

/* ---------- 8. gate pass form in sections ---------- */
try { const _f = XS.wsForm; XS.wsForm = function () {
  const F = ui.wsF || {}, pp = pplOf(F.rep), store = (S.me && S.me.storeName) || 'Ration Store', net = nmb(F.gross) - nmb(F.drum);
  const inp = (k, l, t, ex) => '<div class="jf"><span class="jfl">' + l + '</span><input class="jin" type="' + (t || 'text') + '" data-wsf="' + k + '" value="' + esc(F[k] == null ? '' : F[k]) + '"' + (ex || '') + '></div>';
  const lock = (l, v, tag) => '<div class="jf"><span class="jfl">' + l + '</span><div class="jin jlk"><b>' + esc(v) + '</b>' + (tag ? '<i class="jpl jpV">' + esc(tag) + '</i>' : sv('lock', 15)) + '</div></div>';
  const pick = (kind, l, val, ph) => '<div class="jf"><span class="jfl">' + l + '</span><button class="jin jpk" data-a="pkOpen" data-v="' + kind + '"><span' + (val ? '' : ' class="ph"') + '>' + esc(val || ph) + '</span>' + sv('srch', 16) + '</button></div>';
  const sect = (n, t, r) => '<div class="jfs"><span>' + n + '</span><em>' + t + '</em>' + (r ? '<i>' + r + '</i>' : '') + '</div>';
  const auto = F._tkAuto ? ' data-auto="1"' : '';
  let h = '<div class="jfhead"><div><h2>' + (F.id ? 'Edit gate pass entry' : 'New gate pass') + '</h2><div class="jfsub">Sr ' + esc(F.sr || '') + ' · Copy ' + esc(F.copy || 2) + ' · ' + fmtLong(F.date || today()) + '</div></div><button class="btn sm ghost" data-a="closeSheet">Cancel</button></div>';
  h += '<div class="jfsum"><div><span>Mess</span><b>' + esc(F.mess || '—') + '</b></div><div><span>Taken by</span><b>' + esc(F.taker || '—') + '</b></div><div><span>Net</span><b>' + fmtN(net) + ' KG</b></div></div>';
  h += sect(1, 'Pass', 'Fixed') + '<div class="jfc">' + lock('Pass type · Reason', 'Non-Returnable · For Sale') + lock('Store', store, 'Same as Issues') +
    inp('date', 'Date', 'date') + '<div class="jrow2">' + inp('sr', 'Gate pass Sr no.', 'number', ' inputmode="numeric"') + inp('copy', 'Copy no.', 'number', ' inputmode="numeric"') + '</div></div>';
  h += sect(2, 'Mess &amp; representative') + '<div class="jfc">' + pick('mess', 'Mess', F.mess, 'Choose mess') +
    '<div class="jf"><span class="jfl">Requested by</span><div class="jinrow"><button class="jin jpk" data-a="pkOpen" data-v="rep"><span' + (F.rep ? '' : ' class="ph"') + '>' + esc(F.rep || 'Choose or type emp code') + '</span>' + sv('srch', 16) + '</button><button class="jmini" data-a="pplLook">Fetch</button></div></div>' +
    (pp ? '<div class="jwho' + (pp.dept && !/hostel\s*mess/i.test(pp.dept) ? ' bad' : '') + '">' + th('user', 'blue') + '<span><b>' + esc(pp.name || F.rep) + '</b><span>' + esc([pp.desig, pp.dept].filter(Boolean).join(' · ')) + (pp.dept && !/hostel\s*mess/i.test(pp.dept) ? ' · not Hostel Mess, check' : '') + '</span></span></div>' : F.rep ? '<div class="jnote">Tap Fetch to read the name from CUIMS.</div>' : '') + '</div>';
  const dup = F._tkNew ? tkDup({ i: -1, vehicle: F.vehicle, mobile: F.mobile }) : '';
  h += sect(3, 'Taken by') + '<div class="jfc"><button class="jtk" data-a="pkOpen" data-v="taker">' + th('trk', 'violet') + '<span class="tx"><b>' + esc(F.taker || 'Choose person') + '</b><span>' + esc(F.taker ? [F.vehicle, F.mobile].filter(Boolean).join(' · ') : 'Search by name, vehicle or mobile') + '</span></span><span class="jchg">' + (F.taker ? 'Change' : 'Choose') + '</span></button>' +
    inp('taker', 'Name', 'text', auto) + '<div class="jrow2">' + inp('vehicle', 'Vehicle', 'text', ' style="text-transform:uppercase"' + auto) + inp('mobile', 'Mobile', 'tel', ' inputmode="tel"' + auto) + '</div>' +
    (dup ? '<div class="jnote bad">' + esc(dup) + '</div>' : '<div class="jnote">Name, vehicle and mobile stay together. Change one here and the saved person updates.</div>') + '</div>';
  h += sect(4, 'Time') + '<div class="jfc"><div class="jrow2">' + inp('inT', 'In time', 'time') + inp('outT', 'Out time', 'time') + '</div></div>';
  h += sect(5, 'Weight &amp; item') + '<div class="jfc"><div class="jrow2">' + inp('gross', 'Gross KG', 'number', ' step="0.01" inputmode="decimal"') + inp('drum', 'Empty drums KG', 'number', ' step="0.01" inputmode="decimal"') + '</div>' + lock('Item · ' + store + ' only', 'KM:767 FOOD WASTE') +
    '<div class="jnet"><span>Net weight</span><b>' + fmtN(net) + ' KG</b></div>' + (nmb(F.gross) && nmb(F.gross) < nmb(F.drum) ? '<div class="jnote bad">Gross must be more than empty drums.</div>' : '') + '</div>';
  h += '<div class="jfoot"><button class="btn main" data-a="wsSave">' + (F.id ? 'Save changes' : 'Save entry') + '</button></div>';
  void _f; return h;
}; } catch (e) {}
/* saving a person: keep name, vehicle and mobile bound; an edited one updates the saved person it came from */
try { const _sv = XA.wsSave; XA.wsSave = function () { const F = ui.wsF; if (F) { const old = (S.takers || []).findIndex(x => x.name && F._tkFrom && x.name.toLowerCase() === F._tkFrom.toLowerCase()); if (old >= 0 && F.taker) S.takers[old] = tkNorm({ name: F.taker, vehicle: F.vehicle, mobile: F.mobile }); }
  return _sv.apply(this, arguments); }; } catch (e) {}
try { const _pp = XA.pkPick; XA.pkPick = function (id) { const P = ui.pk; const r = _pp(id); if (P && P.kind === 'taker' && ui.wsF) ui.wsF._tkFrom = ui.wsF.taker; return r; }; } catch (e) {}
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (d && d.wsf && ui.wsF && ['taker', 'vehicle', 'mobile'].includes(d.wsf)) { ui.wsF._tkAuto = false; } }, true);

/* ---------- 9. batch gate passes ---------- */
XV.gpBatch = function () {
  const d = ui.wsDay || today(), B = ui.gpB, L = wsDayOf(d).filter(w => !(w.gp && w.gp.no));
  const miss = w => ['mess', 'rep', 'taker', 'vehicle', 'gross', 'drum'].filter(k => !String(w[k] || '').trim());
  let h = vHead('Create in batch', fmtLong(d) + ' · ' + L.length + ' entr' + (L.length === 1 ? 'y' : 'ies') + ' without a gate pass');
  if (!B || B.phase === 'pick') {
    const sel = (B && B.sel) || Object.fromEntries(L.filter(w => !miss(w).length).map(w => [w.id, true])); ui.gpB = { phase: 'pick', sel };
    h += '<label class="f">Day<input type="date" data-gpbday="1" value="' + d + '"></label>';
    h += '<div class="jwc">' + (L.length ? L.map(w => { const m = miss(w), on = !!sel[w.id] && !m.length; return '<button class="jli" data-a="' + (m.length ? 'wsEdit' : 'gpbT') + '" data-v="' + w.id + '"><span class="jck' + (on ? ' on' : '') + '">' + (on ? '✓' : '') + '</span><span class="tx"><b>Sr ' + esc(w.sr) + ' · ' + esc(w.mess || '—') + '</b><span>' + esc([w.taker, w.vehicle].filter(Boolean).join(' · ')) + (m.length ? ' · ' : '') + '</span>' + (m.length ? pl('jpR', 'Fix first: ' + m.join(', ')) : '') + '</span><span class="jkg">' + fmtN(wsNet(w)) + '<small>KG</small></span></button>'; }).join('') : '<div class="jempty">Every entry on this day already has a gate pass.</div>') + '</div>';
    const S2 = L.filter(w => sel[w.id] && !miss(w).length), kg = S2.reduce((s, w) => s + wsNet(w), 0), auto = R2().gpBatchAuto !== false;
    h += '<div class="jwc"><div class="jli"><span class="tx"><b>Save each one by itself when all boxes match</b><span>A box that does not match stops the batch for you to look</span></span>' + SW('gpbAuto', '1', auto) + '</div></div>';
    h += '<button class="btn main" style="width:100%"' + (S2.length ? '' : ' disabled') + ' data-a="gpbGo">Create ' + S2.length + ' gate pass' + (S2.length === 1 ? '' : 'es') + ' · ' + fmtN(kg) + ' KG</button>';
    return h + '</main>';
  }
  const done = B.q.filter(x => x.st === 'ok').length, n = B.q.length;
  h += '<div class="jwc" style="padding:12px 14px"><div class="row"><b>' + done + ' of ' + n + ' done</b><span class="note">' + (B.phase === 'run' ? 'about ' + Math.max(1, (n - done) * 25) + ' s left' : B.phase === 'done' ? 'Finished' : 'Stopped') + '</span></div><div class="gpbar"><i style="width:' + Math.round(done / Math.max(1, n) * 100) + '%;background:#2BB673"></i></div></div>';
  h += '<div class="jwc">' + B.q.map(x => { const w = S.ws.find(y => y.id === x.id) || {}; return '<div class="jli"><span class="jck ' + (x.st === 'ok' ? 'on g' : x.st === 'bad' ? 'bad' : x.st === 'run' ? 'run' : '') + '">' + (x.st === 'ok' ? '✓' : x.st === 'bad' ? '!' : x.st === 'run' ? '…' : '') + '</span><span class="tx"><b>Sr ' + esc(w.sr) + (w.gp && w.gp.no ? ' → ' + esc(w.gp.no) : ' · ' + esc(w.mess || '')) + '</b><span>' + esc(x.msg || (x.st === 'wait' ? 'Waiting' : '')) + '</span></span>' + (x.st === 'ok' ? pl('jpG', 'Saved') : x.st === 'run' ? pl('jpA', x.ph || 'Filling') : x.st === 'bad' ? pl('jpR', 'Stopped') : '') + '</div>'; }).join('') + '</div>';
  if (B.phase === 'run') h += '<div class="grid2"><button class="btn" data-a="gpView">Show CUIMS</button><button class="btn" style="color:#C8184A;border-color:#C8184A" data-a="gpbStop">Stop after this</button></div>' + (B.cur && ui.gpR && ui.gpR.phase === 'check' ? '<button class="btn main" style="width:100%;margin-top:8px" data-a="gpbCheck">A box did not match · look now</button>' : '');
  else h += '<button class="btn main" style="width:100%" data-a="goTrack">Track these gate passes</button>' + (B.q.some(x => x.st !== 'ok') ? '<button class="btn" style="width:100%;margin-top:8px" data-a="gpbAgain">Try the rest again</button>' : '');
  return h + '</main>';
};
XA.gpbT = id => { const B = ui.gpB; if (!B) return; B.sel[id] = !B.sel[id]; render(); };
XA.gpbAuto = () => { R2().gpBatchAuto = R2().gpBatchAuto === false; save(); render(); };
document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (d && d.gpbday) { ui.wsDay = ev.target.value || today(); ui.gpB = null; setTimeout(render, 0); } });
XA.gpbGo = () => { const B = ui.gpB, d = ui.wsDay || today(); if (!B) return; const ids = wsDayOf(d).filter(w => B.sel[w.id] && !(w.gp && w.gp.no)).map(w => w.id); if (!ids.length) return;
  if (!N || !N.gpStart) { toast('Gate pass automation needs the new app (APK).'); return; }
  ui.gpB = { phase: 'run', q: ids.map(id => ({ id, st: 'wait' })), cur: null, stop: false }; gpbNext(); };
XA.gpbAgain = () => { const B = ui.gpB; if (!B) return; B.q.forEach(x => { if (x.st !== 'ok') { x.st = 'wait'; x.msg = ''; } }); B.phase = 'run'; B.stop = false; gpbNext(); };
XA.gpbStop = () => { const B = ui.gpB; if (B) { B.stop = true; toast('Stops after this gate pass.'); render(); } };
XA.gpbCheck = () => { ui.view = 'gprun'; render(); window.scrollTo(0, 0); };
function gpbNext() { const B = ui.gpB; if (!B) return; clearTimeout(B.t); const x = B.q.find(y => y.st === 'wait');
  if (!x || B.stop) { B.phase = x ? 'stop' : 'done'; B.cur = null; if (ui.view === 'gpBatch') render(); return; }
  x.st = 'run'; x.ph = 'Filling'; B.cur = x.id; ui.gpW = x.id; try { XA.gpGo(); } catch (e) { x.st = 'bad'; x.msg = String(e.message || e); }
  ui.view = 'gpBatch'; render(); B.t = setTimeout(() => { if (B.cur === x.id && x.st === 'run') { x.st = 'bad'; x.msg = 'No answer from CUIMS in 3 minutes'; B.phase = 'stop'; B.cur = null; render(); } }, 180000); }
(function () { const prev = window.onSiteEvent; window.onSiteEvent = function (raw) { const r = prev ? prev(raw) : undefined; let e = null; try { e = JSON.parse(raw); } catch (z) {}
  const B = ui.gpB; if (e && B && B.phase === 'run' && B.cur && e.kind === 'gp') { const x = B.q.find(y => y.id === B.cur);
    if (x) { if (e.type === 'gpStep') x.ph = 'Filling';
      else if (e.type === 'gpCheck') { const bad = (e.rows || []).filter(y => !y.ok); if (!bad.length && R2().gpBatchAuto !== false) { x.ph = 'Saving'; ui.view = 'gpBatch'; setTimeout(() => { try { XA.gpSave(); ui.view = 'gpBatch'; render(); } catch (z) {} }, 400); } else { x.ph = bad.length ? bad.length + ' box' + (bad.length > 1 ? 'es' : '') + ' differ' : 'Check and save'; x.msg = bad.length ? bad.map(y => y.l).join(', ') + ' did not match' : 'Tap "look now" to save it'; ui.view = 'gpBatch'; } }
      else if (e.type === 'gpSaved') { x.ph = 'Reading pass no.'; x.no = e.no; clearTimeout(B.t2); B.t2 = setTimeout(() => { if (x.st === 'run') { x.st = 'ok'; x.msg = 'Saved ' + (x.no || ''); gpbNext(); } }, 20000); }
      else if (e.type === 'gpVerified') { clearTimeout(B.t2); x.st = 'ok'; x.msg = e.found ? 'Found in Gate Pass History' : 'Saved'; setTimeout(gpbNext, 1500); }
      else if (e.type === 'gpFail' || e.type === 'gpStopped') { x.st = 'bad'; x.msg = e.msg || 'Stopped'; B.phase = 'stop'; B.cur = null; } }
    if (ui.view === 'gprun' && B.phase === 'run' && e.type !== 'gpCheck') ui.view = 'gpBatch';
    if (ui.view === 'gpBatch') render(); }
  return r; }; })();

/* ---------- 10. gate pass tracking ---------- */
XV.gpTrack = function () {
  const f = ui.gpTf || 'all', all = (S.ws || []).filter(w => !w.void).sort((a, b) => (b.date + P2(b.sr || 0)).localeCompare(a.date + P2(a.sr || 0)));
  const wk = all.filter(w => w.date >= isoAdd(today(), -6)), st = w => gpStage(w), cnt = k => all.filter(w => k(st(w))).length;
  const F = { all: () => true, wait: s => s === 2 || s === 3, ok: s => s === 4, rej: s => s === -1, none: s => s === 1 };
  const L = all.filter(w => F[f](st(w))).slice(0, 80);
  let h = vHead('Gate passes', R2().gpTrackAt ? 'Checked on CUIMS ' + hrsDT(R2().gpTrackAt) : 'Not checked on CUIMS yet');
  h += '<div class="jtiles"><div><b>' + wk.length + '</b><span>This week</span></div><div><b style="color:#B85B12">' + cnt(s => s === 2) + '</b><span>At HOD</span></div><div><b style="color:#5541C9">' + cnt(s => s === 3) + '</b><span>At Mgmt</span></div><div><b style="color:#138049">' + cnt(s => s === 4) + '</b><span>Approved</span></div></div>';
  h += '<div class="jsub">' + [['all', 'All'], ['wait', 'Waiting'], ['ok', 'Approved'], ['rej', 'Rejected'], ['none', 'No GP no.']].map(([k, l]) => '<button data-a="gpTf" data-v="' + k + '" class="' + (f === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
  h += '<button class="btn main" style="width:100%;margin-bottom:10px" data-a="gpTrackRefresh">Refresh from CUIMS</button>';
  const lab = ['Saved', 'On CUIMS', 'HOD', 'Management', 'Approved'];
  h += '<div class="jwc">' + (L.length ? L.map(w => { const s = st(w), g = w.gp || {}, tag = s === 4 ? pl('jpG', 'Approved') : s === 3 ? pl('jpV', 'At Management') : s === 2 ? pl('jpA', 'At HOD') : s === -1 ? pl('jpR', 'Rejected') : pl('jpR', 'Not on CUIMS');
    const dots = [0, 1, 2, 3, 4].map(i => { const c = s === -1 ? (i < 2 ? 'G' : i === 2 ? 'X' : 'N') : i < s ? 'G' : i === s ? (s === 4 ? 'G' : 'A') : 'N'; return '<i class="' + c + '">' + (c === 'G' ? '✓' : c === 'X' ? '!' : c === 'A' ? '…' : '') + '</i>' + (i < 4 ? '<s class="' + (i < s - 1 || s === 4 ? 'G' : i === s - 1 ? 'A' : 'N') + '"></s>' : ''); }).join('');
    return '<div class="jgp"><div class="jgph"><b>' + esc(g.no ? 'GP ' + g.no : 'Sr ' + w.sr + ' · no GP no. yet') + '</b>' + tag + '</div><div class="jgpm">' + esc(['Sr ' + w.sr, fmtShort(w.date), w.mess, fmtN(wsNet(w)) + ' KG', w.taker].filter(Boolean).join(' · ')) + '</div><div class="jline">' + dots + '</div><div class="jlab">' + lab.map(x => '<span>' + x + '</span>').join('') + '</div>' +
      '<div class="fchips" style="margin-top:6px;flex-wrap:wrap">' + (s === 1 ? '<button class="chip on" data-a="gpCheck" data-v="' + w.id + '">Create gate pass</button><button class="chip" data-a="gpFind" data-v="' + w.date + '">Find GP no.</button>' : (s !== 4 ? '<button class="chip" data-a="gpSt" data-v="' + w.id + '">Check</button>' + (s === 3 || s === 2 ? '<button class="chip on" data-a="gpAppr" data-v="' + w.id + '">Approve as manager</button>' : '') : '')) + '<button class="chip" data-a="wsEdit" data-v="' + w.id + '">Edit</button></div></div>'; }).join('') : '<div class="jempty">Nothing here.</div>') + '</div>';
  return h + '</main>';
};
XA.gpTf = v => { ui.gpTf = v; render(); };
XA.gpTrackRefresh = () => { const L = (S.ws || []).filter(w => !w.void && w.gp && w.gp.no && gpStage(w) !== 4), from = L.length ? L.reduce((m, w) => w.date < m ? w.date : m, today()) : isoAdd(today(), -6);
  ui.gpTrackRun = true; if (!gpRun({ kind: 'find', who: 'emp', bg: true, url: GP_URL, from: from < isoAdd(today(), -30) ? isoAdd(today(), -30) : from, to: today() })) ui.gpTrackRun = false; else toast('Reading Gate Pass History on CUIMS…'); };
(function () { const prev = window.onSiteEvent; window.onSiteEvent = function (raw) { let e = null; try { e = JSON.parse(raw); } catch (z) {}
  if (e && e.type === 'gpList' && ui.gpTrackRun) { ui.gpTrackRun = false; const rows = e.rows || []; let n = 0;
    (S.ws || []).forEach(w => { if (!w.gp || !w.gp.no) return; const r = rows.find(x => x.no.toUpperCase() === w.gp.no.toUpperCase()); if (!r) return;
      w.gp.hod = /unapproved/i.test(r.hod) ? 'UnApproved' : /^approved/i.test(r.hod || '') ? 'Approved' : r.hod ? 'Pending' : w.gp.hod; w.gp.mgmt = /unapproved/i.test(r.mgmt) ? 'UnApproved' : /^approved/i.test(r.mgmt || '') ? 'Approved' : r.mgmt ? 'Pending' : w.gp.mgmt; if (/^approved/i.test(r.mgmt || '')) w.gp.approved = true; w.gp.checkedAt = new Date().toISOString(); n++; });
    R2().gpTrackAt = new Date().toISOString(); save(); ui.view = 'gpTrack'; render(); toast('Updated ' + n + ' gate pass' + (n === 1 ? '' : 'es')); try { N.backApp && N.backApp(); } catch (z) {} return; }
  return prev && prev(raw); }; })();
/* wastage list: quick links to batch and tracking */
try { const _w = XV.ws; XV.ws = function () { let h = _w(); const add = '<div class="grid2" style="margin-top:8px"><button class="btn" data-a="goBatch">Create in batch</button><button class="btn" data-a="goTrack">Track gate passes</button></div>'; const i = h.indexOf('data-a="wsNew"'); if (i < 0) return h + add; const e = h.indexOf('</button>', i) + 9; return h.slice(0, e) + add + h.slice(e); }; } catch (e) {}

/* ---------- 11. Reports & Emails ---------- */
try { const _r = vRep; vRep = function () { let h = _r(); try {
  const d = today(), log = R2().log || [], sentAt = t => { const x = log.filter(y => y.sent && y.t === t && String(y.at).slice(0, 10) === d).pop(); return x ? x.at : null; }, left = Object.keys(T4).filter(t => !sentAt(t));
  h = h.replace('<h1>Reports</h1>', '<h1>Reports &amp; Emails</h1>').replace('Registers, downloads and logs · editable, with PDF', 'Office Gmail · registers · files');
  const G = { hv: RG.blue, oa: RG.orange, ws: RG.violet, ex: RG.pink };
  const top = '<div class="jgreet"><h1>' + (left.length ? left.length + ' email' + (left.length === 1 ? '' : 's') + '<br>left today.' : 'All 4 emails<br>sent today.') + '</h1><div class="sub">Each one opens in Gmail for your check · nothing sends by itself</div></div>' +
    '<div class="jhs">' + Object.keys(T4).map(t => { const a = sentAt(t), F = T(() => FILES(t).day) || {}; return tc('goSend', t, G[t], a ? 'SENT ' + clk(a) : 'READY', '', esc(T4[t].name), [F.pdf ? 'PDF' : '', F.xl ? 'Excel' : ''].filter(Boolean).join(' + ')); }).join('') + '</div>' +
    sh('Emails', '') + '<div class="jwc">' + li('goSentLog', null, 'chk', 'green', 'Sent log', 'Every email with its files', pl('jpN', String(log.filter(x => x.sent).length))) + li('mtOpen', 'ws', 'send', 'teal', 'Test an email', 'Real draft · never sent · cleaned') + li('openGmail', null, 'mail', 'blue', 'Office Gmail', 'Show · Back with the bottom bar') + '</div>' + sh('Registers &amp; files', '');
  /* drop the older Daily tasks cards from ops3 */
  h = h.replace(/<div class="sect c-rep">Daily tasks · send by email<\/div>[\s\S]*?(?=<div class="tools2")/, '');
  h = injAfterHeader(h, top);
} catch (e) {} return h; }; } catch (e) {}
try { const _mo = XA.mtOpen, _mb = XA.mtBack; XA.mtOpen = function (t) { const from = ui.view; const r = _mo.apply(this, arguments); ui.mtFromTab = from ? null : (ui.tab || 'reg'); return r; }; XA.mtBack = function () { const m = ui.mt; if (ui.mtFromTab && !(m && /fill|look|clean/.test(m.phase))) { ui.mt = null; ui.view = null; ui.tab = ui.mtFromTab; ui.mtFromTab = null; render(); window.scrollTo(0, 0); return; } return _mb.apply(this, arguments); }; } catch (e) {}
XA.goSentLog = XA.goSentLog || (() => { ui.view = 'sentLog'; render(); });
try { const _g = XA.goSend; XA.goSend = function (t) { if (t && T4[t]) { try { sc().t = t; } catch (e) {} } return _g.apply(this, arguments); }; } catch (e) {}

/* ---------- 12. Settings: 9 categories as expanding pills ---------- */
const SET_CATS = [
  ['me', 'Me & my store', 'user', 'violet', /profile|pdf and signatures|my details/i, 'Name, emp code, store, manager signature'],
  ['login', 'CUIMS logins', 'key', 'green', /login|cuims logins/i, 'Issue, manager and gate pass logins · phone only'],
  ['iss', 'Issues & returns', 'doc', 'blue', /stores and receivers|filling|queue|project/i, 'Stores, receivers, automation'],
  ['stock', 'Stock & counts', 'box', 'orange', /count|stock|expiry|zero/i, 'Counts, expiry, zero-stock'],
  ['gp', 'Wastage & gate pass', 'gate', 'violet', /gate pass|wastage/i, 'Defaults, approval, lists'],
  ['pdf', 'PDF & Excel', 'doc', 'pink', /report style|look|pdf|excel|design/i, 'Design, font, watermark, file names'],
  ['mail', 'Email & Gmail', 'mail', 'blue', /reports & emails|gmail|email|signature|test/i, 'To, Cc, message, signature, test'],
  ['cloud', 'Cloud & data', 'cloud', 'teal', /cloud|download|manage data|data check|backup|test mode/i, 'Backup, restore, exports, data check'],
  ['app', 'App & security', 'lock', 'ink', /security|app and updates|lock|update/i, 'Fingerprint lock, version, updates']];
function setPills(h) {
  let doc; try { doc = new DOMParser().parseFromString('<div id="r">' + h + '</div>', 'text/html'); } catch (e) { return h; }
  const main = doc.querySelector('#r main'); if (!main) return h;
  const items = [...main.querySelectorAll('.card [data-a], .card[data-a]')].filter(b => !b.closest('.jchk') && b.tagName === 'BUTTON' && !b.classList.contains('tap'));
  if (items.length < 4) return h;
  const groups = {}; items.forEach(b => { const t = (b.querySelector('b') || b).textContent.trim(); const c = SET_CATS.find(x => x[4].test(t)) || SET_CATS[7]; (groups[c[0]] = groups[c[0]] || []).push(b); });
  const keep = [...main.children].filter(e => e.classList.contains('srchbox') || (e.classList.contains('tap') && e.classList.contains('card')) || e.classList.contains('note'));
  const chk = main.querySelector('.jchk'); const open = (ui.pillOpen || {}).set;
  const srch = keep.find(e => e.classList.contains('srchbox')), prof = keep.find(e => e.classList.contains('tap')), note = keep.find(e => e.classList.contains('note'));
  const hits = srch && srch.nextElementSibling && srch.nextElementSibling.classList.contains('card') && !srch.nextElementSibling.querySelector('.jchk') && srch.nextElementSibling.previousElementSibling === srch && ui.setQ ? srch.nextElementSibling : null;
  main.innerHTML = '';
  if (prof) main.appendChild(prof); if (srch) main.appendChild(srch); if (hits) main.appendChild(hits);
  SET_CATS.forEach(c => { const L = groups[c[0]]; if (!L || !L.length) return; const p = doc.createElement('div'), isO = open === c[0]; p.className = 'jpill' + (isO ? ' open' : '');
    p.innerHTML = '<button class="jph" data-a="pillT" data-v="set|' + c[0] + '">' + th(c[2], c[3]) + '<span class="tx"><b>' + esc(c[1]) + '</b><span>' + esc(c[5]) + '</span></span><span class="jcnt">' + L.length + '</span><span class="jtog"></span></button>';
    if (isO) { const b = doc.createElement('div'); b.className = 'jpb'; L.forEach(x => { x.classList.add('jit'); b.appendChild(x); }); p.appendChild(b); } main.appendChild(p); });
  if (chk) { const p = doc.createElement('div'), isO = open === 'chk'; p.className = 'jpill' + (isO ? ' open' : ''); const done = chk.querySelectorAll('.ok').length, all = chk.children.length;
    p.innerHTML = '<button class="jph" data-a="pillT" data-v="set|chk">' + th('chk', 'green') + '<span class="tx"><b>Set-up checklist</b><span>' + done + ' of ' + all + ' done</span></span><span class="jtog"></span></button>'; if (isO) { const b = doc.createElement('div'); b.className = 'jpb'; b.appendChild(chk); p.appendChild(b); } main.appendChild(p); }
  if (note) main.appendChild(note);
  return doc.querySelector('#r').innerHTML;
}
try { const _v = vSet; vSet = function () { const h = _v(); if (ui.setPage) return h; try { return setPills(h); } catch (e) { return h; } }; } catch (e) {}
document.addEventListener('input', ev => { const el = ev.target; if (el && el.closest && el.closest('.srchbox')) ui.setQ = el.value; }, true);

/* ---------- 13. after every render: nav shows the tab a screen lives in ---------- */
try { const _rd = render; render = function () { _rd.apply(this, arguments); try {
  const nav = document.querySelector('#tabs .in'); if (nav && !nav.querySelector('.on')) { const t = ui.view ? VIEW_TAB[ui.view] : (TAB_OF[ui.tab] || ui.tab); const b = t && nav.querySelector('[data-v="' + t + '"]'); if (b) b.classList.add('on'); }
  document.body.classList.add('jv37'); if (ui.pk) pkRender();
} catch (e) {} }; } catch (e) {}

/* ---------- 14. clean-up after the full-app audit ---------- */
{
  const T2 = fn => { try { return fn(); } catch (e) { return null; } };
  /* Home: old "Returns & stock" and "Daily work" tile blocks repeat the hero and the new cards → one "Needs you" list instead */
  try { const _d = vDash; vDash = function () { let h = _d(); try {
    const a = h.indexOf('<div class="dsl">RETURNS'), c = h.indexOf('<div class="jsh"><b>Daily work'); if (a >= 0 && c > a) h = h.slice(0, a) + h.slice(c);
    const b = h.indexOf('<div class="dsl">DAILY WORK'), f = h.indexOf('<div class="dfab">'); if (b >= 0 && f > b) {
      const D = dashData(), d = today(), need = [];
      (D.tasks || []).filter(x => x[2] !== 'done' && x[2] !== 'skip').forEach(x => need.push(['taskOpen', x[0], 'list', 'orange', esc(({ 'Daily Count Cycle': 'High Value count' })[x[1]] || x[1] || 'Task'), 'Today\'s task · not done yet']));
      T2(() => { const ex = D.exp || []; if (ex.length) need.push(['expOpen', null, 'alrt', 'pink', ex.length + ' batch' + (ex.length === 1 ? '' : 'es') + ' expiring', ex.filter(r => r.left < 0).length + ' already expired']); });
      T2(() => { if ((D.zw || []).length) need.push(['zwOpen', null, 'alrt', 'pink', D.zw.length + ' zero-stock article' + (D.zw.length === 1 ? '' : 's') + ' above zero', 'Zero-stock watch']); });
      T2(() => { if ((D.notOn || []).length) need.push(['tab', 'ret', 'clock', 'orange', D.notOn.length + ' return' + (D.notOn.length === 1 ? '' : 's') + ' not on CUIMS', 'Issues & Returns · Returns']); });
      T2(() => { const w = (S.ws || []).filter(x => !x.void && gpStage(x) === 1).length; if (w) need.push(['goTrack', null, 'gate', 'violet', w + ' wastage entr' + (w === 1 ? 'y' : 'ies') + ' without a gate pass', 'Stock & Data · Gate passes']); });
      T2(() => { if (!S.stockAt || Date.now() - new Date(S.stockAt) > 6 * 3600e3) need.push(['openMgr', null, 'box', 'blue', S.stockAt ? 'Live stock is old' : 'No live stock yet', S.stockAt ? 'Fetched ' + clk(S.stockAt) + ' · tap to update' : 'Fetch it from CUIMS']); });
      const L = need.length ? '<div class="jwc">' + need.map(n => li(n[0], n[1], n[2], n[3], n[4], n[5])).join('') + '</div>' : '<div class="jwc"><div class="jempty">Nothing needs you right now.</div></div>';
      h = h.slice(0, b) + sh('Needs you', need.length ? need.length + '' : 'all clear') + L + h.slice(f); }
  } catch (e) {} return h; }; } catch (e) {}
  /* old lists now live in Stock & Data */
  try { XV.sTakers = function () { return XV.dPeople(); }; XV.sReps = function () { return XV.dMess(); }; } catch (e) {}
  /* same names everywhere */
  const H1 = { count: 'High Value count', countStart: 'High Value count', countList: 'High Value count list', emp: 'Other Articles count', empSess: 'Other Articles count', empLog: 'Other Articles count history', empStaff: 'Counting staff', send: 'Send a report', mailrun: 'Send a report', sRep: 'Report settings', countLog: 'Count history · High Value' };
  try { const _rd = render; render = function () { _rd.apply(this, arguments); try {
    const app = document.getElementById('app'), v = ui.view, t = ui.tab;
    if (v && H1[v]) { const h1 = app.querySelector('header.top h1'); if (h1) h1.textContent = H1[v]; }
    if (!v && (t === 'iss' || t === 'pend')) app.querySelectorAll('.stockcard,.hcredit').forEach(e => e.remove());
    if (!v && t === 'home') app.querySelectorAll('.stockcard').forEach(e => e.remove());
    if (!v && t === 'reg') app.querySelectorAll('.tools2 [data-a="countLog"],.tools2 [data-a="vrList"],.tools2 [data-a="doneOpen"]').forEach(e => e.remove());
    if (v === 'sGp') app.querySelectorAll('[data-a="sGo"][data-v="sTakers"],[data-a="sGo"][data-v="sReps"]').forEach(e => { e.dataset.a = e.dataset.v === 'sTakers' ? 'goPeople' : 'goMess'; delete e.dataset.v; });
    VIEW_TAB.sTakers = 'stock'; VIEW_TAB.sReps = 'stock';
    [app, document.getElementById('sheet')].forEach(root => { if (!root) return; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const t = n.nodeValue; if (/Daily Count Cycle|Employee Cycle Count|Own cycle count|Emp cycle count/.test(t) && !(n.parentNode && /INPUT|TEXTAREA|OPTION/.test(n.parentNode.tagName))) n.nodeValue = t.replace(/Daily Count Cycle/g, 'High Value count').replace(/Employee Cycle Count/g, 'Other Articles count').replace(/Own cycle count/g, 'High Value count').replace(/Emp cycle count/g, 'Other Articles count'); } });
  } catch (e) {} }; } catch (e) {}
}

/* ---------- 15. final structure: every tab in numbered priority tiers ---------- */
{
  const tier = (n, t, r) => '<div class="jtier"><em>' + n + '</em><b>' + t + '</b>' + (r ? '<span>' + r + '</span>' : '') + '</div>';
  const jpill = (key, id, ic, g, t, sub, body, badge) => { const o = (ui.pillOpen || {})[key] === id; return '<div class="jpill' + (o ? ' open' : '') + '"><button class="jph" data-a="pillT" data-v="' + key + '|' + id + '">' + th(ic, g) + '<span class="tx"><b>' + t + '</b><span>' + sub + '</span></span>' + (badge || '') + '<span class="jtog"></span></button>' + (o ? '<div class="jpb">' + body + '</div>' : '') + '</div>'; };
  const gi = (a, v, ic, g, t) => '<button class="jgi" data-a="' + a + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + '><span class="jth" style="background:' + (GR[g] || g) + '">' + sv(ic, 18) + '</span><span>' + t + '</span></button>';
  const fab = (a, v, t, ic) => '<button class="jfab" data-a="' + a + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + '><i>' + sv(ic || 'plus', 20) + '</i><b>' + t + '</b></button>';
  XA.jGo = v => { ui.view = v; render(); window.scrollTo(0, 0); };
  XA.goStores = () => { ui.view = null; ui.tab = 'set'; ui.setPage = 'stores'; render(); window.scrollTo(0, 0); };
  Object.assign(VIEW_TAB, { stock: 'stock', erp: 'stock', zwatch: 'stock', zwRules: 'stock', count: 'stock', countStart: 'stock', countList: 'stock', emp: 'stock', empStaff: 'stock', empIgnore: 'stock', empSess: 'stock', empLog: 'stock', countLog: 'stock', taskLog: 'stock', cons: 'reg', regIssue: 'reg', regReturn: 'reg', arts: 'iss', done: 'iss', check: 'iss', vreport: 'iss', vreports: 'iss', linkReview: 'iss', req: 'iss', alerts: 'home', manage: 'home' });

  /* ---- Home ---- */
  try { const _dh = vDash; vDash = function () { const old = _dh(); try {
    const D = dashData(), d = today(), hr = new Date().getHours(), gr = hr < 12 ? 'Good morning.' : hr < 17 ? 'Good afternoon.' : 'Good evening.';
    const open = D.RQ.filter(r => r.st !== 'done').length;
    let h = '<main class="jtabp">';
    if (S.updateInfo && S.updateInfo.newer) h += '<button class="banner t-in tap" data-a="goUpdate" style="border:0"><b>Update ' + esc(S.updateInfo.tag) + ' available.</b> Tap to install.</button>';
    h += '<div class="jgreet"><h1>' + gr + '</h1><div class="sub">' + (S.stockAt ? 'Live stock ' + clk(S.stockAt) : 'Live stock not fetched yet') + ' · ' + esc((S.me && S.me.storeName) || 'Ration Store') + '</div></div>';
    h += tier(1, 'Today') + hero('', D.per === 'today' ? "Today's issues" : D.per === 'week' ? "This week's issues" : "This month's issues", num(D.RQ.length), 'requests · ' + num(open) + ' open · ' + num(D.ready.length) + ' ready to issue', [[num(D.pend.length), 'Pending', 'dashSh', 'pend'], [num(D.short.length), 'Short', 'dashSh', 'short'], [num(D.cur.rets), 'Returns', 'dashSh', 'rets']]);
    /* needs you */
    const need = [], T2 = fn => { try { fn(); } catch (e) {} };
    (D.tasks || []).filter(x => x[2] !== 'done' && x[2] !== 'skip').forEach(x => need.push(['taskOpen', x[0], 'list', 'orange', esc(({ 'Daily Count Cycle': 'High Value count' })[x[1]] || x[1] || 'Task'), 'Today\'s task · not done yet']));
    T2(() => { const ex = D.exp || []; if (ex.length) need.push(['expOpen', null, 'alrt', 'pink', ex.length + ' batch' + (ex.length === 1 ? '' : 'es') + ' expiring', ex.filter(r => r.left < 0).length + ' already expired']); });
    T2(() => { if ((D.zw || []).length) need.push(['zwOpen', null, 'alrt', 'pink', D.zw.length + ' zero-stock article' + (D.zw.length === 1 ? '' : 's') + ' above zero', 'Zero-stock watch']); });
    T2(() => { if ((D.notOn || []).length) need.push(['tab', 'ret', 'clock', 'orange', D.notOn.length + ' return' + (D.notOn.length === 1 ? '' : 's') + ' not on CUIMS', 'Issues & Returns · Returns']); });
    T2(() => { const w = (S.ws || []).filter(x => !x.void && gpStage(x) === 2).length; if (w) need.push(['goTrack', null, 'gate', 'violet', w + ' gate pass' + (w === 1 ? '' : 'es') + ' at HOD', 'Stock & Data · Gate passes']); });
    T2(() => { const w = (S.ws || []).filter(x => !x.void && gpStage(x) === 1).length; if (w) need.push(['goTrack', null, 'gate', 'violet', w + ' wastage entr' + (w === 1 ? 'y' : 'ies') + ' without a gate pass', 'Stock & Data · Gate passes']); });
    T2(() => { const sent = new Set(R2().log.filter(x => x.sent && String(x.at).slice(0, 10) === d).map(x => x.t)), l = Object.keys(T4).filter(t => !sent.has(t)); if (l.length) need.push(['tab', 'reg', 'mail', 'teal', l.length + ' email' + (l.length === 1 ? '' : 's') + ' not sent', l.map(t => ({ hv: 'HV count', oa: 'Other count', ws: 'Wastage', ex: 'Expiry' })[t]).join(' · ')]); });
    T2(() => { if (!S.stockAt || Date.now() - new Date(S.stockAt) > 6 * 3600e3) need.push(['openMgr', null, 'box', 'blue', S.stockAt ? 'Live stock is old' : 'No live stock yet', S.stockAt ? 'Fetched ' + clk(S.stockAt) + ' · tap to update' : 'Fetch it from CUIMS']); });
    h += tier(2, 'Needs you', need.length ? String(need.length) : 'all clear') + '<div class="jwc">' + (need.length ? need.map(n => li(n[0], n[1], n[2], n[3], n[4], n[5])).join('') : '<div class="jempty">Nothing needs you right now.</div>') + '</div>';
    /* daily work cards (built by section 3) */
    let cards = ''; T2(() => { const j = old.indexOf('<div class="jhs">'); if (j < 0) return; let k = j, depth = 0; const re = /<(\/?)div\b[^>]*>/g; re.lastIndex = j; let m; while ((m = re.exec(old))) { depth += m[1] ? -1 : 1; if (depth === 0) { k = re.lastIndex; break; } } cards = old.slice(j, k); });
    const sent = new Set(R2().log.filter(x => x.sent && String(x.at).slice(0, 10) === d).map(x => x.t)), dn = (D.tasks || []).filter(x => x[2] === 'done').length;
    h += tier(3, 'Daily work', dn + ' of ' + (D.tasks || []).length + ' tasks · ' + sent.size + ' of 4 emails') + cards;
    /* summary: the period switch and the detailed boxes */
    const p1 = old.indexOf('<div class="per2">'), p2 = old.indexOf('<div class="dsl">RETURNS'), p3 = old.indexOf('<div class="jsh">');
    const detail = p1 >= 0 ? old.slice(p1, p2 > p1 ? p2 : p3 > p1 ? p3 : p1) : '';
    h += tier(4, 'Summary') + jpill('home', 'sum', 'list', 'ink', 'Today · Week · Month numbers', 'Requests, ready, slips, short, pending', detail);
    return h + '</main>';
  } catch (e) { return old; } }; } catch (e) {}

  /* ---- Issues ---- */
  try { const _vi = vIss; vIss = function () { const html = _vi(); try {
    const doc = new DOMParser().parseFromString('<div id="r">' + html + '</div>', 'text/html'), r = doc.querySelector('#r'), q = s => r.querySelector(s);
    const head = q('header.top'); if (head) { const nb = head.querySelector('[data-a="newReq"]'); if (nb) nb.remove(); const sub = head.querySelector('.sub'); if (sub) sub.textContent = ((S.me && S.me.storeName) || 'Ration Store') + ' · requests, slips and returns'; }
    const sw = q('.jseg'), seg = q('.seg2'), tools = q('.tools2'), hs = q('.hstat'), rng = q('.hrange'), dsw = q('.dsw');
    const known = [head, sw, seg, tools, hs, rng, dsw];
    const rest = [...r.children].filter(e => !known.includes(e)); const restMain = []; rest.forEach(e => { if (e.tagName === 'MAIN') restMain.push(...e.children); else restMain.push(e); });
    const vals = hs ? [...hs.querySelectorAll('b')].map(b => b.textContent) : ['0', '0', '0', '0'], t = ui.homeDate || today();
    let h = (head ? head.outerHTML : '') + '<main class="jtabp">' + (sw ? sw.outerHTML : '');
    h += tier(1, 'Day', t === today() ? 'Today' : fmtShort(t)) + (dsw ? dsw.outerHTML : '') + hero('ink', fmtLong(t), vals[0] || '0', 'open requests', [[vals[1] || '0', 'Ready'], [vals[2] || '0', 'Articles left'], [vals[3] || '0', 'Slips done']]) + (rng && !rng.classList.contains('empty') ? rng.outerHTML : '');
    h += tier(2, 'Requests') + (seg ? seg.outerHTML : '') + restMain.map(e => e.outerHTML).join('');
    if (tools) { const B = k => { const b = tools.querySelector('[data-a="' + k + '"]'); return b ? b.dataset.a : null; }; void B;
      h += tier(3, 'Tools') + jpill('iss', 'add', 'plus', 'blue', 'Add &amp; edit', 'Batch add · Upload · Edit all · Pending articles', '<div class="jgrid4">' + gi('batchReq', null, 'list', 'blue', 'Batch add') + gi('upload', null, 'plus', 'blue', 'Upload') + gi('dBulk', null, 'doc', 'blue', 'Edit all') + gi('artsOpen', null, 'list', 'blue', 'Pending articles') + '</div>') +
        jpill('iss', 'cuims', 'chk', 'green', 'On CUIMS', 'Issue · Link serials · Verify · Done list', '<div class="jgrid4">' + gi('openSite', null, 'box', 'green', 'Issue CUIMS') + gi('lkOpen', null, 'list', 'green', 'Link serials') + gi('vrList', null, 'chk', 'green', 'Verify') + gi('doneOpen', null, 'chk', 'green', 'Done list') + '</div>'); }
    return h + fab('newReq', null, 'New issue') + '</main>';
  } catch (e) { return html; } }; } catch (e) {}
  try { const _vr = vRet; vRet = function () { let h = _vr(); try {
    h = h.replace(/(<div class="jsub">)/, tier(1, 'Day') + '$1');
    const i = h.indexOf('<div class="seg">'); if (i >= 0) h = h.slice(0, i) + tier(2, 'Returns') + h.slice(i);
    h = h.replace(/<div class="grid2"><button class="btn main" data-a="newReturn">\+ New return<\/button>(<button class="btn" data-a="retBatch">[^<]*<\/button>)<\/div>/, '<div class="grid2">$1<button class="btn" data-a="raiOpen">↩ Against an issue</button></div>').replace('<button class="btn full" data-a="raiOpen">↩ Return against an issue</button>', '');
    h = h.replace(/(<div class="jsub">[\s\S]*?)$/, '$1');
    return injMainEnd(h, fab('newReturn', null, 'New return'));
  } catch (e) { return h; } }; } catch (e) {}

  /* ---- Stock & Data ---- */
  try { vStk = function () {
    const d = today(), ws = wsDayOf(d), net = ws.reduce((s, w) => s + wsNet(w), 0), all = (S.ws || []).filter(w => !w.void), st = all.map(gpStage);
    const n = Object.keys(S.stock || {}).length, D = T(() => dashData()) || {}, xn = T(() => expiryRows().filter(r => r.left <= expDays()).length) || 0, zn = T(() => zwRows().filter(r => r.alert).length) || 0;
    const er = T(() => ERP().runs[0]), ee = er && er.status === 'done' ? T(() => erpRows(er).filter(x => erpFOk('err', x)).length) : null;
    const hv = T(() => hvDay(d)), oa = T(() => oaDay(d)) || [], hvN = hv && hv.items ? hv.items.length : 0, hvK = hv && hv.items ? hv.items.filter(i => i.physical !== '' && i.physical != null).length : 0;
    const oaI = [].concat(...(oa || []).map(c => c.items || [])), oaK = oaI.filter(i => i.physical !== '' && i.physical != null).length;
    let h = '<header class="top"><div><h1>Stock &amp; Data</h1><div class="sub">' + esc((S.me && S.me.storeName) || 'Ration Store') + ' · live stock, counts, gate passes and lists</div></div></header><main class="jtabp">';
    h += '<button class="jsrch jsrchb" data-a="tab" data-v="find">' + sv('srch', 16) + '<span>Item, slip, request, serial or store</span></button>';
    h += hero('vio', S.stockAt ? 'Live stock · ' + clk(S.stockAt) : 'Live stock', S.stockAt ? num(n) : '—', S.stockAt ? 'items · ' + ((D.short || []).length) + ' short · ' + xn + ' expiring' : 'not fetched from CUIMS yet', [['Update', 'from CUIMS', 'openMgr'], ['Search', 'needed vs free', 'stockOpen']]);
    h += tier(1, 'Counts today') + '<div class="jwc">' + li('dCount', null, 'chk', 'blue', 'High Value count', hvN ? hvK + ' of ' + hvN + ' counted' : 'Not started today', hv && hv.status === 'done' ? pl('jpG', 'Done') : hvN ? pl('jpA', 'Going') : pl('jpN', 'Start')) +
      li('empOpen', null, 'chk', 'orange', 'Other Articles count', oaI.length ? oaK + ' of ' + oaI.length + ' counted' : 'Not started today', oaI.length && oaK === oaI.length ? pl('jpG', 'Done') : oaI.length ? pl('jpA', 'Going') : pl('jpN', 'Start')) + '</div>';
    h += tier(2, 'Going out') + '<div class="jwc">' + li('goWs', null, 'gate', 'violet', 'Wastage &amp; gate passes', ws.length + ' today · ' + fmtN(net) + ' KG' + (st.filter(x => x === 2).length ? ' · ' + st.filter(x => x === 2).length + ' at HOD' : ''), st.filter(x => x === 1).length ? pl('jpR', st.filter(x => x === 1).length + ' no GP') : '') + li('goTrack', null, 'trk', 'violet', 'Gate pass tracking', st.filter(x => x === 2 || x === 3).length + ' waiting · ' + st.filter(x => x === 4).length + ' approved') + '</div>';
    h += tier(3, 'Checks') + jpill('stock', 'chk', 'alrt', 'pink', 'Stock checks', 'Expiry · ERP Variance · Zero-stock · Live search', '<div class="jgrid4">' + gi('expOpen', null, 'clock', 'pink', 'Expiry' + (xn ? ' · ' + xn : '')) + gi('erpOpen', null, 'alrt', 'violet', 'ERP Variance' + (ee ? ' · ' + ee : '')) + gi('zwOpen', null, 'box', 'orange', 'Zero-stock' + (zn ? ' · ' + zn : '')) + gi('stockOpen', null, 'srch', 'blue', 'Live search') + '</div>', xn + zn + (ee || 0) ? pl('jpR', String(xn + zn + (ee || 0))) : '');
    h += tier(4, 'Saved lists') + jpill('stock', 'data', 'list', 'sage', 'Data', 'Used across the app', '<div class="jgrid4">' + gi('goPeople', null, 'trk', 'violet', 'People &amp; vehicles') + gi('goMess', null, 'home', 'sage', 'Messes &amp; reps') + gi('goStores', null, 'box', 'orange', 'Stores') + gi('jGo', 'countList', 'list', 'blue', 'Count list') + gi('jGo', 'empStaff', 'user', 'teal', 'Counting staff') + gi('jGo', 'empIgnore', 'alrt', 'pink', 'Ignore list') + gi('jGo', 'zwRules', 'list', 'orange', 'Zero-stock rules') + '</div>');
    h += tier(5, 'History') + jpill('stock', 'hist', 'clock', 'ink', 'History', 'Count history · Other Articles history · Task log', '<div class="jgrid4">' + gi('countLog', null, 'clock', 'blue', 'High Value history') + gi('empLog', null, 'clock', 'orange', 'Other Articles history') + gi('taskLog', null, 'list', 'ink', 'Task log') + '</div>');
    return h + '</main>';
  }; } catch (e) {}

  /* ---- Reports & Emails ---- */
  XV.regIssue = function () { return vHead('Issue register', 'By date · PDF · Excel') + vReg('issue'); };
  XV.regReturn = function () { return vHead('Return register', 'By date · PDF · Excel') + vReg('return'); };
  try { vRep = function () {
    const d = today(), log = R2().log || [], sentAt = t => { const x = log.filter(y => y.sent && y.t === t && String(y.at).slice(0, 10) === d).pop(); return x ? x.at : null; }, left = Object.keys(T4).filter(t => !sentAt(t));
    const G = { hv: RG.blue, oa: RG.orange, ws: RG.violet, ex: RG.pink };
    let h = '<header class="top"><div><h1>Reports &amp; Emails</h1><div class="sub">Office Gmail · registers · files</div></div></header><main class="jtabp">';
    h += '<div class="jgreet"><h1>' + (left.length ? left.length + ' email' + (left.length === 1 ? '' : 's') + '<br>left today.' : 'All 4 emails<br>sent today.') + '</h1><div class="sub">Each one opens in Gmail for your check · nothing sends by itself</div></div>';
    h += tier(1, 'Send today', (4 - left.length) + ' of 4 sent') + '<div class="jhs">' + Object.keys(T4).map(t => { const a = sentAt(t), F = T(() => FILES(t).day) || {}; return tc('goSend', t, G[t], a ? 'SENT ' + clk(a) : 'READY', '', esc(T4[t].name), [F.pdf ? 'PDF' : '', F.xl ? 'Excel' : ''].filter(Boolean).join(' + ')); }).join('') + '</div>';
    h += tier(2, 'Registers') + '<div class="jwc">' + li('jGo', 'regIssue', 'doc', 'pink', 'Issue register', 'By date · PDF · Excel · manual entries') + li('jGo', 'regReturn', 'doc', 'pink', 'Return register', 'By date · PDF') + li('consOpen', null, 'doc', 'teal', 'Consumption', 'Store-wise, any period') + '</div>';
    h += tier(3, 'Files &amp; logs') + jpill('reg', 'logs', 'list', 'ink', 'Logs &amp; downloads', 'Sent log · Downloads · Task log', '<div class="jgrid4">' + gi('goSentLog', null, 'chk', 'green', 'Sent log') + gi('dData', null, 'doc', 'blue', 'Downloads') + gi('taskLog', null, 'list', 'ink', 'Task log') + '</div>') +
      jpill('reg', 'mail', 'mail', 'blue', 'Email tools', 'Test an email · Office Gmail · Report settings', '<div class="jgrid4">' + gi('mtOpen', 'ws', 'send', 'teal', 'Test an email') + gi('openGmail', null, 'mail', 'blue', 'Office Gmail') + gi('sGo', 'sRep', 'gear', 'ink', 'Report settings') + '</div>');
    const nx = left[0]; return h + (nx ? fab('goSend', nx, 'Check &amp; send ' + T4[nx].name.replace(' Articles', '').replace(' Daily', '').replace(' Cycle', ''), 'send') : '') + '</main>';
  }; } catch (e) {}
}

/* ---------- 16. live preview while designing PDF and Excel ---------- */
{
  const LV = { key: '', html: '', t: null, busy: false };
  const colN = a => { let n = 0; for (const ch of a) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
  function lvPer(t) { const k = ui.lvPer || 'day', d = today(); return perOf(k === 'part' ? 'p1' : k, d); }
  function lvKey(t) { return JSON.stringify([t, ui.lvMode || 'pdf', ui.lvPer || 'day', DZ(t), S.rs, (R2().role || {})[t], R2().files, R2().logo, S.me, (S.counts || []).length, (S.ws || []).length]); }
  function xlHtml(sheets) {
    return sheets.map(sh => { const M = {}; (sh.merges || []).forEach(m => { const x = m.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/); if (!x) return; const r = +x[2] - 1, c0 = colN(x[1]), c1 = colN(x[3]); M[r + '|' + c0] = c1 - c0 + 1; for (let c = c0 + 1; c <= c1; c++) M[r + '|' + c] = 0; });
      const rows = sh.rows.slice(0, 80).map((row, ri) => '<tr' + (row.h ? ' style="height:' + Math.round(row.h * 1.1) + 'px"' : '') + '>' + (row.cells || []).map((c, ci) => { const span = M[ri + '|' + ci]; if (span === 0) return ''; const st = c.s || {};
        return '<td' + (span > 1 ? ' colspan="' + span + '"' : '') + ' style="' + (st.bg ? 'background:#' + st.bg + ';' : '') + (st.c ? 'color:#' + st.c + ';' : '') + (st.b ? 'font-weight:700;' : '') + (st.h ? 'text-align:' + st.h + ';' : '') + (st.sz ? 'font-size:' + Math.max(9, st.sz) + 'px;' : '') + '">' + esc(c.v == null ? '' : String(c.v)).replace(/\n/g, '<br>') + '</td>'; }).join('') + '</tr>').join('');
      return '<div class="jxl"><div class="jxlt">' + esc(sh.name) + (sh.protect && S.rs.xlLock !== false ? ' · locked' : '') + (sh.rows.length > 80 ? ' · first 80 rows' : '') + '</div><div class="jxlw"><table>' + rows + '</table></div></div>'; }).join('');
  }
  async function lvBuild(t) {
    const p = lvPer(t), mode = ui.lvMode || 'pdf';
    if (mode === 'xl') { let cap = null; const ob = XLW.book; XLW.book = sh => { cap = sh; return ob(sh); }; try { mkXlsx(t, p); } finally { XLW.book = ob; } return cap ? xlHtml(cap) : '<div class="pvmsg">No Excel for this report.</div>'; }
    const doc = mkPdf(t, p); if (!doc) return '<div class="pvmsg">Nothing to show for this period yet.</div>';
    let bytes = null; PDFCAP = d => { bytes = d.output('arraybuffer'); }; pdfSave(doc, fileName(t, p, 'pdf')); PDFCAP = null;
    const lib = await pdfjsLoad(), pdf = await lib.getDocument({ data: new Uint8Array(bytes) }).promise, out = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 6); i++) { const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 1.6 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; out.push('<img src="' + cv.toDataURL('image/jpeg', 0.82) + '" alt="Page ' + i + '">'); }
    return out.join('') + '<div class="jlvn">' + pdf.numPages + ' page' + (pdf.numPages === 1 ? '' : 's') + ' · ' + esc(fileName(t, p, 'pdf')) + '</div>';
  }
  function lvRun() {
    const box = document.getElementById('jlvBox'), st = document.getElementById('jlvSt'); if (!box || !ui.dz) return; const t = ui.dz.t, k = lvKey(t);
    if (LV.html && LV.key === k) { box.innerHTML = LV.html; if (st) st.textContent = 'Up to date'; return; }
    if (LV.html) box.innerHTML = LV.html; if (st) st.textContent = 'Updating…';
    clearTimeout(LV.t); LV.t = setTimeout(async () => { const k2 = lvKey(t); try { const html = await lvBuild(t); LV.key = k2; LV.html = html; const b = document.getElementById('jlvBox'), s2 = document.getElementById('jlvSt'); if (b && ui.view === 'dzPdf') { b.innerHTML = html; if (s2) s2.textContent = lvKey(t) === k2 ? 'Up to date' : 'Updating…'; if (lvKey(t) !== k2) lvRun(); } }
      catch (e) { const b = document.getElementById('jlvBox'); if (b) b.innerHTML = '<div class="pvmsg">' + ((ui.lvMode || 'pdf') === 'pdf' ? 'The PDF viewer needs internet the first time. Tap See exact PDF.' : 'Could not build the Excel preview: ' + esc(e.message || e)) + '</div>'; const s2 = document.getElementById('jlvSt'); if (s2) s2.textContent = ''; } }, 350);
  }
  try { const _dz = XV.dzPdf; XV.dzPdf = function () { let h = _dz(); const t = ui.dz.t, a = h.indexOf('<div class="dzmini">'), b = h.indexOf('<div class="seg"', a);
    const parts = (t === 'hv' || t === 'oa' || t === 'ws') ? [['day', 'Day'], ['part', '1–10'], ['month', 'Month closing']] : [['day', 'Day'], ['month', 'Month closing']];
    const panel = '<div class="jlive"><div class="jlvh"><b>Live preview</b><span id="jlvSt">Updating…</span></div>' +
      '<div class="jlvbar"><div class="jsub" style="margin:0">' + [['pdf', 'PDF'], ['xl', 'Excel']].map(([k, l]) => '<button data-a="lvMode" data-v="' + k + '" class="' + ((ui.lvMode || 'pdf') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div><div class="jsub" style="margin:0">' + parts.map(([k, l]) => '<button data-a="lvPer" data-v="' + k + '" class="' + ((ui.lvPer || 'day') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div></div>' +
      '<div id="jlvBox" class="jlvbox' + ((ui.lvMode || 'pdf') === 'xl' ? ' xl' : '') + '">' + (LV.html || '<div class="pvmsg">Making the preview…</div>') + '</div>' +
      '<div class="grid2" style="margin-top:8px"><button class="btn sm" data-a="dzSample" data-v="' + t + '">Open exact PDF</button><button class="btn sm" data-a="lvXl" data-v="' + t + '">Open exact Excel</button></div></div>';
    if (a >= 0 && b > a) h = h.slice(0, a) + panel + h.slice(b); else h = injAfterHeader(h, panel);
    setTimeout(lvRun, 0); return h; }; } catch (e) {}
  XA.lvMode = v => { ui.lvMode = v; LV.key = ''; LV.html = ''; const y = window.scrollY; render(); window.scrollTo(0, y); };
  XA.lvPer = v => { ui.lvPer = v; LV.key = ''; LV.html = ''; const y = window.scrollY; render(); window.scrollTo(0, y); };
  XA.lvXl = t => { const p = lvPer(t); try { saveBlobB64(mkXlsx(t, p), fileName(t, p, 'xlsx'), XMIME); } catch (e) { toast('Could not make the Excel: ' + e.message); } };
  /* any change on the designer (typing included) refreshes the preview */
  document.addEventListener('input', ev => { if (ui.view === 'dzPdf' && ev.target && ev.target.closest && ev.target.closest('#app')) { clearTimeout(LV.it); LV.it = setTimeout(() => { ev.target.dispatchEvent(new Event('change', { bubbles: true })); }, 600); } });
  /* Excel options page also shows the live Excel */
  try { const _lk = XV.sLook; XV.sLook = function () { const h = _lk(); return h.replace('<div class="sect">On every Excel</div>', '<div class="sect">On every Excel</div><div class="note" style="margin:0 4px 8px">See it live: Report settings → a report → Design PDF → Excel.</div>'); }; } catch (e) {}
}

/* ---------- 17. whole-app PDF & Excel look · Logins & IDs in one place ---------- */
{
  const G = () => { S.rs.g = S.rs.g || { paper: 'a4', orient: 'auto', size: 'n', scope: { hv: true, oa: true, ws: true, ex: true, reg: true } }; return S.rs.g; };
  const REGS = [['issue', 'Issue register'], ['ret', 'Return register'], ['pending', 'Pending report']];
  /* paper size (and direction for registers) for every PDF */
  try { const _pd = pdfDoc; pdfDoc = function (landscape) {
    const g = G(); if (window.jspdf && window.jspdf.jsPDF && !window.jspdf.__jv) { const J = window.jspdf.jsPDF; const JJ = function (o) { o = Object.assign({}, o || {}); if (G().paper === 'legal' && (!o.format || o.format === 'a4')) o.format = 'legal'; return new J(o); }; JJ.prototype = J.prototype; Object.assign(JJ, J); JJ.API = J.API; window.jspdf.jsPDF = JJ; window.jspdf.__jv = 1; }
    if (!window.__jvMk && g.scope.reg !== false && g.orient !== 'auto') landscape = g.orient === 'l';
    return _pd(landscape); }; } catch (e) {}
  try { const _mk = mkPdf; mkPdf = function () { window.__jvMk = 1; try { return _mk.apply(this, arguments); } finally { window.__jvMk = 0; } }; } catch (e) {}
  /* page numbers on or off */
  try { const _st = stampA; stampA = function (doc, name) { if (S.rs.pageNo !== false) return _st(doc, name); const t = doc.text.bind(doc); doc.text = function (x) { if (typeof x === 'string' && /^Page \d+ of \d+$/.test(x)) return doc; return t.apply(doc, arguments); }; try { return _st(doc, name); } finally { doc.text = t; } }; } catch (e) {}
  /* Excel: plain rows when colours are off */
  try { const _xs = xSheet; xSheet = function () { const sh = _xs.apply(this, arguments); if (S.rs.xlColor === false) sh.rows.forEach((r, i) => { if (i >= (sh.freeze || 0)) (r.cells || []).forEach(c => { if (c.s) { delete c.s.bg; c.s.c = '1A1828'; } }); }); return sh; }; } catch (e) {}
  const sameAsG = t => { const d = DZ(t), g = G(); return (d.orient || 'auto') === g.orient && (d.size || 'n') === g.size && (d.wm !== false) === !!S.rs.wm && (d.desig !== false) === !!S.rs.desig && !!d.signs.mgr === !!(S.mgr && S.mgr.on) && !!d.signs.me === !!S.rs.meBox; };
  const SW2 = (a, v, on, t, s) => '<div class="srow"><span class="tx"><b>' + t + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</span>' + SW(a, v, on) + '</div>';
  XV.gLook = function () {
    const g = G(), sc = g.scope, all = ['hv', 'oa', 'ws', 'ex', 'reg'], on = all.filter(k => sc[k] !== false).length;
    let h = vHead('PDF &amp; Excel<br>whole app', 'One look for every file · live preview', 'jBackSet');
    const files = [['hv', 'HV count'], ['oa', 'Other count'], ['ws', 'Wastage'], ['ex', 'Expiry'], ['issue', 'Issue register'], ['ret', 'Return register']], cur = ui.gPv || 'hv';
    h += '<div class="jlive"><div class="jlvh"><b>Live preview</b><span id="gSt">Updating…</span></div><div class="jlvbar"><div class="jsub" style="margin:0">' + [['pdf', 'PDF'], ['xl', 'Excel']].map(([k, l]) => '<button data-a="gPvM" data-v="' + k + '" class="' + ((ui.gPvM || 'pdf') === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div></div><div class="jsub" style="margin:0 0 8px;flex-wrap:nowrap;overflow-x:auto">' + files.filter(f => (ui.gPvM || 'pdf') === 'pdf' || T4[f[0]]).map(([k, l]) => '<button data-a="gPv" data-v="' + k + '" class="' + (cur === k ? 'on' : '') + '" style="white-space:nowrap">' + l + '</button>').join('') + '</div><div id="gBox" class="jlvbox' + ((ui.gPvM || 'pdf') === 'xl' ? ' xl' : '') + '">' + (ui._gHtml || '<div class="pvmsg">Making the preview…</div>') + '</div></div>';
    const ch = (a, v, l, o) => CH(a, v, l, o);
    h += '<div class="jtier"><em>1</em><b>Page</b></div><div class="jwc" style="padding:10px 12px"><div class="jfl">Paper</div><div class="fchips">' + [['a4', 'A4'], ['legal', 'Legal']].map(([k, l]) => ch('gSet', 'paper|' + k, l, g.paper === k)).join('') + '</div><div class="jfl">Direction</div><div class="fchips">' + [['auto', 'Auto'], ['p', 'Portrait'], ['l', 'Landscape']].map(([k, l]) => ch('gSet', 'orient|' + k, l, g.orient === k)).join('') + '</div><div class="jfl">Text size (daily reports)</div><div class="fchips">' + [['s', 'Small'], ['n', 'Normal'], ['l', 'Large']].map(([k, l]) => ch('gSet', 'size|' + k, l, g.size === k)).join('') + '</div><div class="jfl">Font</div><div class="fchips">' + ch('rsFont', 'dm', 'DM Sans', S.rs.pdfFont !== 'helvetica') + ch('rsFont', 'helvetica', 'Helvetica', S.rs.pdfFont === 'helvetica') + '</div></div>';
    h += '<div class="jtier"><em>2</em><b>Top &amp; bottom</b></div><div class="jwc">' + SW2('gRs', 'desig', S.rs.desig, 'My name, designation, emp code', esc(meLine2())) + SW2('gRs', 'wm', S.rs.wm, 'Watermark', esc(((S.me.name || '') + ' · ' + (S.me.emp || '')).toUpperCase()) + ', very light') + SW2('gRs', 'pageNo', S.rs.pageNo !== false, 'Page numbers at the bottom', '') + SW2('gMgr', '1', !!(S.mgr && S.mgr.on), 'Store Manager sign box', esc([S.mgr && S.mgr.name, S.mgr && S.mgr.emp].filter(Boolean).join(' · '))) + SW2('gRs', 'meBox', !!S.rs.meBox, 'My own sign box', 'Only if you sign by hand') + '</div>';
    h += '<div class="jtier"><em>3</em><b>Excel</b></div><div class="jwc">' + SW2('gRs', 'xlLock', S.rs.xlLock !== false, 'Lock sheets (values only)', 'Readers can search and filter, not edit') + SW2('gRs', 'xlSearch', S.rs.xlSearch !== false, 'Search tab', 'Type an item code, see that article') + SW2('gRs', 'xlColor', S.rs.xlColor !== false, 'Coloured rows', 'Green match, red mismatch, light stripes') + '</div>';
    h += '<div class="jtier"><em>4</em><b>Use it for</b><span>' + on + ' of 5</span></div><div class="jwc" style="padding:10px 12px"><div class="jscope">' + [['hv', 'HV count'], ['oa', 'Other count'], ['ws', 'Wastage'], ['ex', 'Expiry'], ['reg', 'Registers & lists']].map(([k, l]) => '<button data-a="gScope" data-v="' + k + '" class="' + (sc[k] !== false ? 'on' : '') + '"><i>' + (sc[k] !== false ? '✓' : '') + '</i>' + l + '</button>').join('') + '</div></div>';
    h += '<button class="btn main" style="width:100%;margin-top:6px" data-a="gApply">Apply to ' + on + '</button><div class="note" style="margin:6px 4px">A report whose columns or title you changed keeps them. Only page, top &amp; bottom and Excel change. Registers &amp; lists = Issue, Return, Pending, Consumption, Done list, ERP, Zero-stock, count sheets.</div>';
    setTimeout(gRun, 0); return h + '</main>';
  };
  XA.jBackSet = () => { ui.view = null; ui.tab = 'set'; ui.setPage = null; render(); window.scrollTo(0, 0); };
  const gk = () => JSON.stringify([ui.gPv || 'hv', ui.gPvM || 'pdf', S.rs, S.mgr && S.mgr.on, ['hv', 'oa', 'ws', 'ex'].map(t => DZ(t))]);
  let gT = null, gKey = '';
  async function gBuild() {
    const k = ui.gPv || 'hv', m = ui.gPvM || 'pdf', p = perOf('day', today());
    if (m === 'xl') { const t = T4[k] ? k : 'hv'; let cap = null; const ob = XLW.book; XLW.book = sh => { cap = sh; return ob(sh); }; try { mkXlsx(t, p); } finally { XLW.book = ob; } return cap ? document.createRange && (window.__jvXlHtml ? window.__jvXlHtml(cap) : '') : ''; }
    let doc; if (T4[k]) { doc = mkPdf(k, p); if (!doc) return '<div class="pvmsg">Nothing to show yet.</div>'; let bytes = null; PDFCAP = d => { bytes = d.output('arraybuffer'); }; pdfSave(doc, fileName(k, p, 'pdf')); PDFCAP = null; doc = bytes; }
    else { const d = await pdfMake(k); doc = d.output('arraybuffer'); }
    const lib = await pdfjsLoad(), pdf = await lib.getDocument({ data: new Uint8Array(doc) }).promise, out = [];
    for (let i = 1; i <= Math.min(pdf.numPages, 4); i++) { const pg = await pdf.getPage(i), vp = pg.getViewport({ scale: 1.5 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; out.push('<img src="' + cv.toDataURL('image/jpeg', .82) + '">'); }
    return out.join('') + '<div class="jlvn">' + pdf.numPages + ' page' + (pdf.numPages === 1 ? '' : 's') + '</div>';
  }
  function gRun() { const b = document.getElementById('gBox'), st = document.getElementById('gSt'); if (!b) return; const k = gk(); if (k === gKey && ui._gHtml) { b.innerHTML = ui._gHtml; if (st) st.textContent = 'Up to date'; return; } if (st) st.textContent = 'Updating…';
    clearTimeout(gT); gT = setTimeout(async () => { const k2 = gk(); try { const html = await gBuild(); gKey = k2; ui._gHtml = html; const bb = document.getElementById('gBox'), s2 = document.getElementById('gSt'); if (bb && (ui.view === 'gLook' || ui.view === 'gDefault')) { bb.innerHTML = html; if (s2) s2.textContent = gk() === k2 ? 'Up to date' : 'Updating…'; if (gk() !== k2) gRun(); } }
      catch (e) { const bb = document.getElementById('gBox'); if (bb) bb.innerHTML = '<div class="pvmsg">' + ((ui.gPvM || 'pdf') === 'pdf' ? 'The PDF viewer needs internet the first time.' : 'Could not build the Excel preview.') + '</div>'; const s2 = document.getElementById('gSt'); if (s2) s2.textContent = ''; } }, 350); }
  XA.gPv = v => { ui.gPv = v; ui._gHtml = ''; render(); };
  XA.gPvM = v => { ui.gPvM = v; ui._gHtml = ''; if (v === 'xl' && !T4[ui.gPv || 'hv']) ui.gPv = 'hv'; render(); };
  XA.gSet = v => { const [k, x] = v.split('|'); G()[k] = x; save(); const y = window.scrollY; render(); window.scrollTo(0, y); };
  XA.gRs = k => { S.rs[k] = (k === 'pageNo' || k === 'xlLock' || k === 'xlSearch' || k === 'xlColor') ? S.rs[k] === false : !S.rs[k]; if (k === 'desig') S.rs.emp = S.rs.desig; save(); const y = window.scrollY; render(); window.scrollTo(0, y); };
  XA.gMgr = () => { S.mgr = S.mgr || {}; S.mgr.on = !S.mgr.on; save(); const y = window.scrollY; render(); window.scrollTo(0, y); };
  XA.gScope = k => { const sc = G().scope; sc[k] = sc[k] === false; save(); const y = window.scrollY; render(); window.scrollTo(0, y); };
  XA.gApply = () => { const g = G(); let n = 0; ['hv', 'oa', 'ws', 'ex'].forEach(t => { if (g.scope[t] === false) return; const d = DZ(t); d.orient = g.orient; d.size = g.size; d.wm = !!S.rs.wm; d.desig = !!S.rs.desig; d.signs.mgr = !!(S.mgr && S.mgr.on); d.signs.me = !!S.rs.meBox; n++; }); save(); ui._gHtml = ''; render(); toast('Applied to ' + (n + (g.scope.reg !== false ? 1 : 0)) + (n + (g.scope.reg !== false ? 1 : 0) === 1 ? ' file type' : ' file types') + '.'); };
  XA.goGLook = () => { ui.view = 'gLook'; render(); window.scrollTo(0, 0); };
  /* share the Excel table renderer from section 16 */
  try { window.__jvXlHtml = sheets => sheets.map(sh => '<div class="jxl"><div class="jxlt">' + esc(sh.name) + '</div><div class="jxlw"><table>' + sh.rows.slice(0, 60).map(r => '<tr>' + (r.cells || []).map(c => { const st = c.s || {}; return '<td style="' + (st.bg ? 'background:#' + st.bg + ';' : '') + (st.c ? 'color:#' + st.c + ';' : '') + (st.b ? 'font-weight:700;' : '') + '">' + esc(c.v == null ? '' : String(c.v)) + '</td>'; }).join('') + '</tr>').join('') + '</table></div></div>').join(''); } catch (e) {}

  /* ---- Logins & IDs ---- */
  const LOGINS = [
    ['cuims', 'CUIMS · staff.cuchd.in', [['emp', 'My Issue login', 'Issues, returns, verify, link serials', 'blue'], ['mgr', 'Ration Store manager', 'Live stock report, ERP Variance', 'blue']]],
    ['gp', 'Gate pass · staff2027', [['emp2', 'My gate pass login', 'Create, find, status', 'violet'], ['mgr2', 'Manager approval', 'Approve gate passes', 'violet']]]];
  XV.logins = function () {
    const c = cred(), R = R2(), lt = R.loginTest || {}, tested = { emp2: lt.emp, mgr2: lt.mgr }, open = ui.lgOpen;
    const st = (w) => { const x = c[w] || {}; if (!x.u || !x.has) return pl('jpR', 'Not set'); const t = tested[w]; if (t) return t.ok ? pl('jpG', 'Works') : pl('jpR', 'Failed'); return w === 'emp' || w === 'mgr' ? pl('jpG', 'Saved') : pl('jpA', 'Not tested'); };
    const ready = ['emp', 'mgr', 'emp2', 'mgr2'].filter(w => (c[w] || {}).u && (c[w] || {}).has).length + (R.gmailAt ? 1 : 0) + (S.sync && S.sync.url ? 1 : 0);
    let h = vHead('Logins &amp; IDs', ready + ' of 6 ready · saved on this phone only', 'jBackSet');
    LOGINS.forEach(([k, title, L], i) => { h += '<div class="jtier"><em>' + (i + 1) + '</em><b>' + title + '</b></div><div class="jwc">';
      L.forEach(([w, t, s, g]) => { const x = c[w] || {}; h += '<button class="jli" data-a="lgOpen" data-v="' + w + '">' + th(k === 'gp' ? 'gate' : 'key', g) + '<span class="tx"><b>' + t + '</b><span>' + esc((x.u || 'No ID') + ' · ' + s) + '</span></span>' + st(w) + '</button>';
        if (open === w) { const f = (ui.cred || {})[w] || {}; h += '<div class="jlg"><div class="jf"><span class="jfl">User ID</span><input class="jin" type="text" data-lgu="' + w + '" value="' + esc(f.u != null ? f.u : x.u || '') + '" autocomplete="off" autocapitalize="none"></div><div class="jf"><span class="jfl">Password</span><input class="jin" type="password" data-lgp="' + w + '" placeholder="' + (x.has ? 'Saved · type to change · never shown' : 'Type to set · never shown') + '" autocomplete="new-password"></div><div class="jrow3"><button class="btn main sm" data-a="lgSave" data-v="' + w + '">Save</button><button class="btn sm" data-a="lgTest" data-v="' + w + '">Test</button><button class="btn sm" style="color:#C73A1D;border-color:#F3C4B8" data-a="lgDel" data-v="' + w + '">Remove</button></div></div>'; } });
      h += '</div>'; });
    h += '<div class="jtier"><em>3</em><b>Email &amp; cloud</b></div><div class="jwc">' + li('sGo', 'sMail', 'mail', 'orange', 'Office Gmail', 'mess.executive@cumail.in · own window, no phone data', R.gmailAt ? pl('jpG', 'Signed in') : pl('jpA', 'Sign in')) + li('setPage2', 'cloud', 'gear', 'teal', 'Cloud backup', S.sync && S.sync.url ? 'Google Sheet link · ' + (S.sync.at ? 'last ' + clk(S.sync.at) : 'not yet') : 'No link yet', S.sync && S.sync.url ? pl('jpG', S.sync.at ? 'Synced' : 'Set') : pl('jpR', 'Not set')) + '</div>';
    h += '<button class="btn main" style="width:100%;margin-top:8px" data-a="lgTestAll">Test all logins now</button><div class="note" style="margin:6px 4px">The same IDs fill in by themselves wherever the app logs in. Change one here and every task uses the new one. Passwords never leave this phone and are never in backups.</div>';
    return h + '</main>';
  };
  XA.lgOpen = w => { ui.lgOpen = ui.lgOpen === w ? null : w; const y = window.scrollY; render(); window.scrollTo(0, y); };
  XA.lgSave = w => { if (!N || !N.setCred) { toast('Needs the app (APK).'); return; } const c = cred()[w] || {}, u = ((document.querySelector('[data-lgu="' + w + '"]') || {}).value || '').trim(), p = (document.querySelector('[data-lgp="' + w + '"]') || {}).value || '';
    if (!u) { toast('Enter the User ID.'); return; } if (!p && !c.has) { toast('Enter the password.'); return; } N.setCred(w, u, p || '__keep__', c.auto !== false); const lt = R2().loginTest || {}; if (w === 'emp2') delete lt.emp; if (w === 'mgr2') delete lt.mgr; save(); ui.lgOpen = null; render(); toast('Saved on this phone.'); };
  XA.lgDel = async w => { if (!N || !N.setCred) return; if (!(await uiConfirm('Remove this saved login?', 'Remove', true))) return; N.setCred(w, '', '', false); ui.lgOpen = null; render(); toast('Removed.'); };
  XA.lgTest = w => { if (w === 'emp2' || w === 'mgr2') { if (gpRun({ kind: 'logintest', who: w === 'emp2' ? 'emp' : 'mgr', bg: true, url: w === 'emp2' ? GP_URL : GP_APPR })) toast('Testing in the background…'); } else if (w === 'mgr') { try { openLiveStock(); } catch (e) {} } else { try { if (N && N.openSite) N.openSite(); } catch (e) {} } };
  XA.lgTestAll = () => { try { XA.gpTest(); } catch (e) {} try { if (N && N.gmailCheck && R2().gmailAt) N.gmailCheck(); } catch (e) {} try { if (S.sync && S.sync.url) syncNow(true); } catch (e) {} toast('Testing gate pass logins and cloud…'); };
  XA.setPage2 = v => { ui.view = null; ui.tab = 'set'; ui.setPage = v; render(); window.scrollTo(0, 0); };
  XA.goLogins = () => { ui.view = 'logins'; render(); window.scrollTo(0, 0); };
  VIEW_TAB.gLook = ''; VIEW_TAB.logins = '';
  /* Settings home: "Most used" first */
  try { const _vs = vSet; vSet = function () { let h = _vs(); if (ui.setPage) return h; const c = cred(), miss = ['emp', 'mgr', 'emp2', 'mgr2'].filter(w => !((c[w] || {}).u && (c[w] || {}).has)).length;
    const top = '<div class="jtier"><em>1</em><b>Most used</b></div><div class="jwc">' + li('goLogins', null, 'key', 'green', 'Logins &amp; IDs', 'CUIMS · Gate pass · Office Gmail · Cloud', miss ? pl('jpA', miss + ' to set') : pl('jpG', 'All set')) + li('goGLook', null, 'doc', 'pink', 'PDF &amp; Excel · whole app', 'One look for every file · live preview') + '</div><div class="jtier"><em>2</em><b>Everything else</b></div>';
    const i = h.indexOf('<div class="jpill'); return i >= 0 ? h.slice(0, i) + top + h.slice(i) : h; }; } catch (e) {}
}
/* first open: draw again now that every screen is loaded, so Home shows the new look at once */
try { if (document.getElementById('app')) render(); } catch (e) {}

/* ---------- 18. Issues clean · Returns fixed · one PDF & Excel home for every report · new Other Articles paper sheet ---------- */
{
  const tier = (n, t, r) => '<div class="jtier"><em>' + n + '</em><b>' + t + '</b>' + (r ? '<span>' + r + '</span>' : '') + '</div>';
  const jp = (key, id, ic, g, t, sub, body, badge) => { const o = (ui.pillOpen || {})[key] === id; return '<div class="jpill' + (o ? ' open' : '') + '"><button class="jph" data-a="pillT" data-v="' + key + '|' + id + '">' + th(ic, g) + '<span class="tx"><b>' + t + '</b><span>' + sub + '</span></span>' + (badge || '') + '<span class="jtog"></span></button>' + (o ? '<div class="jpb">' + body + '</div>' : '') + '</div>'; };
  const gi = (a, v, ic, g, t) => '<button class="jgi" data-a="' + a + '"' + (v != null ? ' data-v="' + esc(v) + '"' : '') + '><span class="jth" style="background:' + (GR[g] || g) + '">' + sv(ic, 18) + '</span><span>' + t + '</span></button>';
  /* Issues: no alerts, tasks or Edit-all button here */
  try { const _vi2 = vIss; vIss = function () { const html = _vi2(); try { const doc = new DOMParser().parseFromString('<div id="r">' + html + '</div>', 'text/html'), r = doc.querySelector('#r');
    r.querySelectorAll('.alertcard,.taskcard,[data-a="bulkEdit"]').forEach(e => { const c = e.closest('.grid2') || e; if (!c.closest('.jpill')) c.remove(); });
    return r.innerHTML; } catch (e) { return html; } }; } catch (e) {}
  /* Returns: same frame as Issues, everything inside the page */
  try { const _vr2 = vRet; vRet = function () { const html = _vr2(); try {
    const doc = new DOMParser().parseFromString('<div id="r">' + html + '</div>', 'text/html'), r = doc.querySelector('#r'), head = r.querySelector('header.top');
    if (head) { const sub = head.querySelector('.sub'); if (sub) sub.textContent = ((S.me && S.me.storeName) || 'Ration Store') + ' · requests, slips and returns'; }
    const parts = []; [...r.children].forEach(e => { if (e === head) return; if (e.tagName === 'MAIN') parts.push(...e.children); else parts.push(e); });
    const tools = []; parts.forEach(e => { e.querySelectorAll && e.querySelectorAll('[data-a="retBatch"],[data-a="raiOpen"],[data-a="retStartAll"],[data-a="pdfReturn"]').forEach(b => tools.push(b.dataset.a)); });
    const keep = parts.filter(e => !(e.matches && (e.matches('.jfab') || (e.querySelector && e.querySelector('[data-a="retBatch"],[data-a="raiOpen"]') && e.children.length <= 2) || e.matches('[data-a="raiOpen"],[data-a="retStartAll"],[data-a="pdfReturn"]'))));
    let h = (head ? head.outerHTML : '') + '<main class="jtabp">' + keep.map(e => e.outerHTML).join('');
    const Q = T(() => retQueue().length) || 0;
    h += tier(3, 'Tools') + jp('ret', 'tools', 'list', 'teal', 'Add &amp; CUIMS', 'Batch add · Against an issue · Return on CUIMS · Make PDF', '<div class="jgrid4">' + gi('retBatch', null, 'list', 'teal', 'Batch add') + gi('raiOpen', null, 'doc', 'teal', 'Against an issue') + gi('retStartAll', null, 'box', 'green', 'Return on CUIMS' + (Q ? ' · ' + Q : '')) + gi('pdfReturn', null, 'doc', 'ink', 'Make PDF') + '</div>', Q ? pl('jpA', Q + ' waiting') : '');
    return h + '<button class="jfab" data-a="newReturn"><i>' + sv('plus', 20) + '</i><b>New return</b></button></main>';
  } catch (e) { return html; } }; } catch (e) {}

  /* ---- one PDF & Excel home ---- */
  S.rs.cust = S.rs.cust || {};
  const RLIST = [
    ['Daily reports', [['hv', 'High Value Articles Cycle Count', 'Day · parts · closing', 'blue'], ['oa', 'Other Articles Daily Cycle Count', 'Day · parts · closing', 'orange'], ['ws', 'Wastage Tracking', 'Day · parts · closing', 'violet'], ['ex', 'High Value Articles Expiry Tracker', 'Day · closing', 'pink']]],
    ['Issue & return', [['issue', 'Issues Report', 'Daily Issue Register', 'blue'], ['ret', 'Return Report', 'Daily Return Register', 'teal'], ['pending', 'Pending Issues Report', 'Pending by store', 'orange'], ['arts', 'Pending Articles', 'One row per item', 'orange'], ['done', 'Done List', 'Entered on CUIMS', 'green'], ['cons', 'Consumption', 'Store-wise', 'teal'], ['verify', 'CUIMS Verification', 'Requests and articles', 'green']]],
    ['Stock & counting', [['zwatch', 'Zero Watch List', 'Order-only articles', 'pink'], ['erp', 'ERP Variance', 'Stock vs Issue screen', 'violet'], ['ownSheet', 'Paper count sheet · High Value', 'Printed before counting', 'blue'], ['empSheet', 'Paper count sheets · Other Articles', 'One per staff', 'orange'], ['empResult', 'Other Articles count result', 'Per staff result', 'orange'], ['counts', 'Count history', 'Past counts', 'ink']]]];
  const isCust = k => !!(S.rs.cust[k] && S.rs.cust[k].on);
  const gsz = () => ({ s: 's', n: 'n', l: 'b' })[(S.rs.g || {}).size || 'n'];
  /* app default applied at the moment a file is made, unless that report is custom */
  function applyDefault(t) { const g = S.rs.g || {}; const d = DZ(t); d.orient = g.orient || 'auto'; d.size = g.size || 'n'; d.wm = !!S.rs.wm; d.desig = !!S.rs.desig; d.signs.mgr = !!(S.mgr && S.mgr.on); d.signs.me = !!S.rs.meBox;
    if ((t === 'hv' || t === 'oa') && g.cols) d.cols.forEach(c => { if (c.k in g.cols) c.on = !!g.cols[c.k]; }); }
  try { const _mk2 = mkPdf; mkPdf = function (t) { if (T4[t] && !isCust(t)) applyDefault(t); return _mk2.apply(this, arguments); }; } catch (e) {}
  try { const _mx = mkXlsx; mkXlsx = function (t) { if (T4[t] && !isCust(t)) applyDefault(t); return _mx.apply(this, arguments); }; } catch (e) {}
  try { const _rp = rptPref; rptPref = function (type) { const p = _rp(type); try { if (!isCust(type) && REPORTS[type] && REPORTS[type].pdf) { const g = S.rs.g || {}; if (g.orient && g.orient !== 'auto') p.orient = g.orient; p.font = gsz(); p.mgr = !!(S.mgr && S.mgr.on); } } catch (e) {} return p; }; } catch (e) {}
  try { const _r2 = rpPdf2; rpPdf2 = function (type) { window.__jvRep = type; try { return _r2.apply(this, arguments); } finally { setTimeout(() => { window.__jvRep = null; }, 0); } }; } catch (e) {}
  /* the old per-report designers and copies now live only here */
  try { const _t2 = XV.sRepT; XV.sRepT = function () { let h = _t2(); h = h.replace(/<div class="sect">Design<\/div><div class="card"[\s\S]*?<\/div>(?=<\/main>|<div class="sect">)/, ''); return h.replace('</main>', li('gRepOpen', ui.srt || 'hv', 'doc', 'ink', 'How this file looks', isCust(ui.srt || 'hv') ? 'Custom · in Settings → PDF &amp; Excel' : 'Uses the app PDF &amp; Excel settings') + '</main>'); }; } catch (e) {}
  try { const _lk2 = XV.sLook; XV.sLook = function () { let h = _lk2(); h = h.replace(/<div class="sect">On every PDF<\/div>[\s\S]*?(?=<div class="sect">Words next to my name)/, ''); return h.replace('<div class="sect">Preview</div>', li('goGLook', null, 'doc', 'pink', 'PDF &amp; Excel', 'Page, font, watermark, Excel · every report') + '<div class="sect">Preview</div>'); }; } catch (e) {}
  try { const _dz2 = XV.dzPdf; XV.dzPdf = function () { let h = _dz2(); h = h.replace(/<div class="note"[^>]*>Use this design for[\s\S]*?<\/div><\/div>/, '').replace(/data-a="sGo" data-v="sRepT"/, 'data-a="gRepOpen" data-v="' + ui.dz.t + '"'); return h; }; } catch (e) {}
  XA.gRepOpen = k => { ui.gRep = k; ui.view = 'gRep'; render(); window.scrollTo(0, 0); };
  /* the PDF & Excel home */
  const _gl = XV.gLook; XV.gDefault = _gl;
  XV.gLook = function () {
    const g = S.rs.g || {};
    let h = vHead('PDF &amp; Excel', 'The only place for how files look', 'jBackSet');
    h += tier(1, 'App default') + '<div class="jwc">' + li('jGo', 'gDefault', 'doc', 'ink', 'Default for every report', esc([({ a4: 'A4', legal: 'Legal' })[g.paper || 'a4'], ({ auto: 'Auto', p: 'Portrait', l: 'Landscape' })[g.orient || 'auto'], ({ s: 'Small', n: 'Normal', l: 'Large' })[g.size || 'n'], S.rs.pdfFont === 'helvetica' ? 'Helvetica' : 'DM Sans', S.rs.wm ? 'watermark' : 'no watermark', S.rs.pageNo === false ? 'no page no.' : 'page no.', S.rs.xlLock !== false ? 'locked Excel' : 'open Excel'].join(' · '))) + '</div>';
    RLIST.forEach(([grp, L], i) => { h += tier(i + 2, grp, String(L.length)) + '<div class="jwc">' + L.map(([k, n, s2, c]) => li('gRepOpen', k, 'doc', c, esc(n), esc(s2), isCust(k) ? pl('jpV', 'Custom') : pl('jpG', 'Default'))).join('') + '</div>'; });
    h += '<div class="note" style="margin:8px 4px">Default = follows the app default. Custom = its own settings, set here only. Anything new the app makes follows the default.</div>';
    return h + '</main>';
  };
  XV.gRep = function () {
    const k = ui.gRep || 'hv', meta = RLIST.flatMap(x => x[1]).find(x => x[0] === k) || [k, k, ''], cu = isCust(k);
    let h = vHead(esc(meta[1]), esc(meta[2]), 'goGLook');
    h += '<div class="jwc"><div class="srow"><span class="tx"><b>Use app default</b><span>' + (cu ? 'Off · this report has its own settings below' : 'On · looks like every other file') + '</span></span>' + SW('gCust', k, !cu) + '</div></div>';
    if (!cu) { h += '<div class="note" style="margin:6px 4px">Turn it off to give this report its own page, title' + (T4[k] ? ', tiles, columns' : '') + ' and sign boxes.</div>'; return h + '</main>'; }
    if (T4[k]) { ui.dz = ui.dz && ui.dz.t === k ? ui.dz : { t: k, tab: 'page' }; const d = XV.dzPdf(); const i = d.indexOf('<main>'); h += (i >= 0 ? d.slice(i + 6).replace(/<\/main>\s*$/, '') : d); }
    else { const p = rptPref(k);
      h += '<div class="jtier"><em>1</em><b>Page</b></div><div class="jwc" style="padding:10px 12px"><div class="jfl">Direction</div><div class="fchips">' + [['p', 'Portrait'], ['l', 'Landscape']].map(([o, l]) => CH('gRp', k + '|orient|' + o, l, p.orient === o)).join('') + '</div><div class="jfl">Text size</div><div class="fchips">' + [['s', 'Small'], ['n', 'Normal'], ['b', 'Large']].map(([o, l]) => CH('gRp', k + '|font|' + o, l, p.font === o)).join('') + '</div></div>';
      h += '<div class="jtier"><em>2</em><b>Title</b></div><div class="jwc" style="padding:10px 12px"><div class="jf"><span class="jfl">Heading</span><input class="jin" type="text" data-grpt="' + k + '|title" value="' + esc(p.title || '') + '"></div><div class="jf"><span class="jfl">Second line</span><input class="jin" type="text" data-grpt="' + k + '|sub" value="' + esc(p.sub || '') + '"></div></div>';
      if (k === 'empSheet') h += '<div class="note" style="margin:8px 4px">The 4 sign boxes (Counted by, Received &amp; checked by, Store Manager, Submitted on) are always on the last page of each staff member.</div>';
      else h += '<div class="jtier"><em>3</em><b>Sign boxes</b></div><div class="jwc">' + '<div class="srow"><span class="tx"><b>My box</b></span>' + SW('gRp', k + '|sign|t', !!p.sign) + '</div><div class="srow"><span class="tx"><b>Store Manager</b></span>' + SW('gRp', k + '|mgr|t', !!p.mgr) + '</div></div>'; }
    h += '<button class="btn" style="width:100%;margin-top:10px" data-a="gCust" data-v="' + k + '">Back to app default</button>';
    return h + '</main>';
  };
  XA.gCust = k => { const c = S.rs.cust[k] = S.rs.cust[k] || {}; c.on = !c.on; if (c.on && T4[k]) applyDefault(k); save(); render(); };
  XA.gRp = v => { const [k, f, x] = v.split('|'), p = rptPref(k); p[f] = x === 't' ? !p[f] : x; save(); const y = window.scrollY; render(); window.scrollTo(0, y); };
  document.addEventListener('change', ev => { const d = ev.target && ev.target.dataset; if (d && d.grpt) { const [k, f] = d.grpt.split('|'); rptPref(k)[f] = ev.target.value; save(); } });
  VIEW_TAB.gRep = ''; VIEW_TAB.gDefault = '';
  /* default page: back goes to the PDF & Excel home, count columns shared by both counts */
  try { const _gd = XV.gDefault; XV.gDefault = function () { let h = _gd(); h = h.replace('data-a="jBackSet"', 'data-a="goGLook"').replace(/PDF &amp; Excel<br>whole app/, 'App default');
    const g = S.rs.g || {}, cols = (DZ('hv').cols || []).map(c => [c.k, c.label]), on = k => g.cols && k in g.cols ? !!g.cols[k] : !!(DZ('hv').cols.find(c => c.k === k) || {}).on;
    const qs = [['both', 'System + Expected', on('sys') && on('exp')], ['exp', 'Expected only', !on('sys') && on('exp')], ['sys', 'System only', on('sys') && !on('exp')]];
    const blk = '<div class="jtier"><em>3</em><b>Count reports</b><span>HV + Other</span></div><div class="jwc" style="padding:10px 12px"><div class="jfl">Stock column</div><div class="fchips" style="flex-wrap:wrap">' + qs.map(([k, l, o]) => CH('gColQ', k, l, o)).join('') + '</div><div class="jfl">Columns</div><div class="fchips" style="flex-wrap:wrap">' + cols.map(([k, l]) => CH('gCol', k, l, on(k))).join('') + '</div></div>';
    h = h.replace('<div class="jtier"><em>3</em><b>Excel</b>', blk + '<div class="jtier"><em>4</em><b>Excel</b>').replace(/<div class="jtier"><em>4<\/em><b>Use it for<\/b>[\s\S]*?<div class="note" style="margin:6px 4px">[\s\S]*?<\/div>/, '<div class="note" style="margin:8px 4px">Every report marked Default in PDF &amp; Excel follows this page the moment it is made.</div>');
    return h; }; } catch (e) {}
  XA.gColQ = v => { const g = S.rs.g = S.rs.g || {}; g.cols = g.cols || {}; g.cols.sys = v !== 'exp'; g.cols.exp = v !== 'sys'; save(); ui._gHtml = ''; const y = window.scrollY; render(); window.scrollTo(0, y); };
  XA.gCol = k => { const g = S.rs.g = S.rs.g || {}; g.cols = g.cols || {}; const cur = k in g.cols ? !!g.cols[k] : !!(DZ('hv').cols.find(c => c.k === k) || {}).on; g.cols[k] = !cur; save(); ui._gHtml = ''; const y = window.scrollY; render(); window.scrollTo(0, y); };
  /* Settings home row now opens the PDF & Excel home */
  try { const _vs2 = vSet; vSet = function () { return _vs2().replace('PDF &amp; Excel · whole app</b><span>One look for every file · live preview', 'PDF &amp; Excel</b><span>App default · every report · custom where needed'); }; } catch (e) {}

  /* ---- Other Articles paper count sheet · Ledger look ---- */
  const fmtB = iso => { if (!iso) return ''; const d = new Date(String(iso).slice(0, 10) + 'T12:00'); return isNaN(d) ? String(iso) : pad(d.getDate()) + ' ' + MON[d.getMonth()] + ' ' + String(d.getFullYear()).slice(2); };
  const ES = { TOP: 35, FOOT: 7 + 4, SIGN: 24, ROWMIN: 7.5 };
  const esLand = p => { const g = S.rs.g || {}; return isCust('empSheet') ? p.orient === 'l' : (g.orient === 'p' ? false : true); };
  const esLines = p => Math.max(2, Math.min(4, +(p.bLines || 3)));
  /* how many articles fit: normal page and the last page (which carries the sign area) */
  const esCap = (land, LN) => { const H = land ? 210 : 297, av = H - ES.TOP - ES.FOOT, art = LN * ES.ROWMIN; return { cap: Math.max(1, Math.floor(av / art)), last: Math.max(1, Math.floor((av - ES.SIGN - 3) / art)) }; };
  /* split n articles into pages evenly; last page never over its capacity */
  const esSplit = (n, c) => { if (!n) return []; let k = 1; while ((k - 1) * c.cap + c.last < n) k++; const base = Math.floor(n / k), rem = n % k, out = []; for (let i = 0; i < k; i++) out.push(base + (i < rem ? 1 : 0)); if (out[k - 1] > c.last) { let extra = out[k - 1] - c.last; out[k - 1] = c.last; for (let i = 0; i < k - 1 && extra; i++) { const add = Math.min(extra, c.cap - out[i]); out[i] += add; extra -= add; } } return out; };
  const esPages = (p, D) => { const x = D && D.x; if (!x) return 0; const c = esCap(esLand(p), esLines(p)); return x.people.reduce((s, q, pi) => s + esSplit(D.rows.filter(r => r._p === pi).length, c).length, 0); };
  try { empSheetPdf = function (p, D) {
    const x = D.x; if (!x) return; const land = esLand(p);
    const doc = pdfDoc(land); if (!doc) return;
    const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), LN = esLines(p), pre = p.bPre !== false, cap = esCap(land, LN), fs = p.font === 's' ? 8.5 : p.font === 'b' ? 10.5 : 9.5;
    const title = isCust('empSheet') && p.title ? p.title : 'Other Articles Daily Cycle Count', store = (isCust('empSheet') && p.sub) || (S.me && S.me.storeName) || 'Ration Store';
    const printed = new Date(), pt = fmtLong(isoOf(printed)) + ' · ' + clk(printed.toISOString());
    const L = 12, CW = W - 24, fr = land ? [70, 28, 4, 6, 38, 26, 26, 22, 4] : [52, 22, 3, 5, 28, 19, 19, 16, 3], sum = fr.reduce((a, b) => a + b, 0), rest = CW - sum * (land ? 1 : Math.min(1, (CW - 24) / sum)), k = land ? 1 : Math.min(1, (CW - 24) / sum);
    const wd = fr.map(v => v * k); wd.push(CW - wd.reduce((a, b) => a + b, 0)); void rest;
    const X = []; wd.reduce((a, w, i) => (X[i] = a, a + w), L);
    /* 0 article,1 total,2 gap,3 #,4 batch,5 mfg,6 exp,7 qty,8 gap,9 remarks */
    const dash = on => { try { doc.setLineDashPattern(on ? [0.5, 0.8] : [], 0); } catch (e) {} };
    const head = () => { doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(26, 24, 40); doc.text(title, L, 15); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(111, 108, 120); doc.text(store, L, 20.5);
      doc.setFontSize(7.5); doc.text('Printed', W - L, 13, { align: 'right' }); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(26, 24, 40); doc.text(pt, W - L, 18.5, { align: 'right' });
      doc.setFillColor(26, 24, 40); doc.roundedRect(L, 23, CW, 1.2, 0.6, 0.6, 'F');
      doc.setFillColor(242, 240, 244); doc.roundedRect(L, 26.5, CW, 6.5, 1.8, 1.8, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(6.6); doc.setTextColor(26, 24, 40);
      [[0, 'ARTICLE'], [1, 'TOTAL QTY'], [4, 'BATCH NO.'], [5, 'MFG'], [6, 'EXPIRY'], [7, 'QTY'], [9, 'REMARKS']].forEach(([i, t]) => doc.text(t, X[i] + 2, 30.8)); };
    const sign = (q, y) => { const gap = 6, bw = (CW - 3 * gap) / 4, B = [['Counted by', [q.name, q.code, q.desig].filter(Boolean).join(' · ')], ['Received & checked by', [S.me.name, S.me.desig, S.me.emp].filter(Boolean).join(' · ')], ['Store Manager', [S.mgr && S.mgr.name, S.mgr && S.mgr.emp].filter(Boolean).join(' · ')], ['Submitted on', 'Date ____ / ____ / ______     Time ____ : ____']];
      B.forEach((b, i) => { const x0 = L + i * (bw + gap); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.2); doc.setTextColor(26, 24, 40); doc.text(b[0], x0, y + 4); doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(111, 108, 120); doc.text(doc.splitTextToSize(b[1], bw).slice(0, 2), x0, y + 8.5);
        doc.setDrawColor(26, 24, 40); doc.setLineWidth(0.25); dash(true); doc.line(x0, y + ES.SIGN - 2, x0 + bw, y + ES.SIGN - 2); dash(false); }); };
    let first = true, no = 0;
    x.people.forEach((q, pi) => { const R = D.rows.filter(r => r._p === pi); if (!R.length) return; no = 0;
      const split = esSplit(R.length, cap); let s0 = 0;
      split.forEach((cnt, pg) => { if (!first) doc.addPage(); first = false; head(); const last = pg === split.length - 1;
        const bottom = H - ES.FOOT - (last ? ES.SIGN + 3 : 0), avail = bottom - ES.TOP, rowH = Math.min(9.5, avail / (cnt * LN)), artH = rowH * LN;
        R.slice(s0, s0 + cnt).forEach((r, ii) => { no++; const y = ES.TOP + ii * artH, code = r['Item Code'], B = pre ? T(() => copyBatchesFor(code, null)) || [] : [];
          /* article */
          doc.setFont('helvetica', 'bold'); doc.setFontSize(fs); doc.setTextColor(26, 24, 40); const nm = doc.splitTextToSize(String(r['Item Name'] || ''), wd[0] - 10).slice(0, 2), mid = y + artH / 2;
          doc.setFont('helvetica', 'normal'); doc.setFontSize(6.8); doc.setTextColor(154, 151, 163); doc.text(String(no), X[0] + 1, y + 4.2);
          doc.setFont('helvetica', 'bold'); doc.setFontSize(fs); doc.setTextColor(26, 24, 40); doc.text(nm, X[0] + 6, mid - (nm.length - 1) * 1.9 - 0.6);
          doc.setFont('helvetica', 'normal'); doc.setFontSize(7.2); doc.setTextColor(111, 108, 120); doc.text([code, r.UOM].filter(Boolean).join(' · '), X[0] + 6, mid + (nm.length - 1) * 1.9 + 3.4);
          /* total + remarks, shaded */
          doc.setFillColor(242, 240, 244); doc.roundedRect(X[1] + 1, y + 1.6, wd[1] - 2, artH - 3.2, 2, 2, 'F');
          doc.setFont('helvetica', 'bold'); doc.setFontSize(5.4); doc.setTextColor(154, 151, 163); doc.text('TOTAL', X[1] + 3, y + 4.8);
          doc.setFillColor(247, 246, 249); doc.roundedRect(X[9] + 1, y + 1.6, wd[9] - 1, artH - 3.2, 2, 2, 'F');
          /* batch lines */
          for (let b = 0; b < LN; b++) { const v = B[b] || {}, yl = y + (b + 1) * rowH - 1.2;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(6.6); doc.setTextColor(154, 151, 163); doc.text(String(b + 1), X[3] + 1, yl - 1.2);
            doc.setDrawColor(169, 166, 178); doc.setLineWidth(0.2); dash(true); doc.line(X[4], yl, X[7] + wd[7], yl); dash(false);
            if (v.bno || v.mfd || v.exp) { doc.setFontSize(fs - 1); doc.setTextColor(91, 88, 104); if (v.bno) doc.text(String(v.bno), X[4] + 1.5, yl - 1.3); if (v.mfd) doc.text(fmtB(v.mfd), X[5] + 1.5, yl - 1.3); if (v.exp) doc.text(fmtB(v.exp), X[6] + 1.5, yl - 1.3); } }
          /* between articles */
          doc.setDrawColor(227, 225, 232); doc.setLineWidth(0.3); doc.line(L, y + artH, W - L, y + artH); });
        if (last) sign(q, H - ES.FOOT - ES.SIGN);
        s0 += cnt; }); });
    doc._jvTitle = title; pdfSave(doc, D.file + '.pdf');
  }; } catch (e) {}

  /* ---- Print count sheets: one clean screen (look comes from Settings) ---- */
  const esOld = typeof shExport === 'function' ? shExport : null;
  XS.export = function () {
    const s = ui.sheet; if (!s || s.type !== 'empSheet' || (s.fmt && s.fmt !== 'pdf')) return esOld ? esOld() : '';
    const p = rptPref('empSheet'), D = reportDef('empSheet'), x = D.x, off = s.rowOff = s.rowOff || {}, LN = esLines(p), pre = p.bPre !== false, land = esLand(p), cap = esCap(land, LN);
    if (!x || !x.people || !x.people.length) return '<div class="row"><h2>Print count sheets</h2><button class="btn sm ghost" data-a="closeSheet">Close</button></div><div class="note">No staff in this round yet.</div>';
    const n = esPages(p, D), arts = D.rows.length;
    let h = '<div class="row"><div><h2>Print count sheets</h2><div class="note">' + x.people.length + ' staff · ' + arts + ' of ' + D.all.length + ' articles</div></div><button class="btn sm ghost" data-a="closeSheet">Close</button></div>';
    const mini = lastp => '<div class="esm"><b>' + (lastp ? 'Last page' : 'Page') + '</b><i></i>' + '<s></s>'.repeat(lastp ? 5 : 7) + (lastp ? '<em><u></u><u></u><u></u><u></u></em>' : '') + '</div>';
    h += '<div class="esprev">' + mini(false) + mini(true) + '</div>';
    h += '<div class="jtier"><em>1</em><b>Staff</b><span>tap to include</span></div><div class="jwc" style="padding:2px 12px">' + x.people.map((q, pi) => { const all = D.all.filter(r => r._p === pi), on = all.filter(r => !off[r._k]).length, pg = esSplit(on, cap).length, ck = on > 0;
      let r = '<div class="esrow"><button class="esck' + (ck ? ' on' : '') + '" data-a="esPer" data-v="' + pi + '">' + (ck ? ICK : '') + '</button><span class="estx" data-a="esPer" data-v="' + pi + '"><b>' + esc(q.name || 'Staff') + '</b><small>' + esc([q.code, q.desig].filter(Boolean).join(' · ')) + (q.code || q.desig ? ' · ' : '') + on + (on === all.length ? '' : ' of ' + all.length) + ' articles · ' + pg + ' page' + (pg === 1 ? '' : 's') + '</small></span><button class="espill" data-a="esEdit" data-v="' + pi + '">' + (s.esEdit === pi ? 'Done' : 'Edit') + '</button></div>';
      if (s.esEdit === pi) r += '<div class="eslist">' + all.map(a => '<button class="stkrow" data-a="rpRow" data-v="' + esc(a._k) + '"><span class="zwck' + (off[a._k] ? '' : ' on') + '">' + (off[a._k] ? '' : ICK) + '</span><span class="sn"><b>' + esc(a._lab) + '</b><span class="mono">' + esc(a._sub) + '</span></span></button>').join('') + '</div>';
      return r; }).join('') + '</div>';
    h += '<div class="jtier"><em>2</em><b>Batch lines</b></div><div class="jwc" style="padding:10px 12px"><div class="jfl">Lines per article</div><div class="seg">' + [2, 3, 4].map(v => '<button data-a="esSet" data-v="bLines|' + v + '" class="' + (LN === v ? 'on' : '') + '">' + v + '</button>').join('') + '</div>' +
      '<div class="jfl">Batch no., Mfg, Expiry</div><div class="seg"><button data-a="esSet" data-v="bPre|1" class="' + (pre ? 'on' : '') + '">From last count</button><button data-a="esSet" data-v="bPre|0" class="' + (pre ? '' : 'on') + '">Blank</button></div></div>';
    h += '<div class="jtier"><em>3</em><b>Look</b></div><button class="jwc eslook" data-a="esLook"><span class="esi"></span><span class="estx"><b>From Settings → PDF &amp; Excel</b><small>' + (land ? 'A4 landscape' : 'A4 portrait') + ' · ' + (isCust('empSheet') ? 'custom for this sheet' : 'app default') + '</small></span><span class="espill">Open</span></button>';
    h += '<div class="esfoot"><button class="btn main full" data-a="pvOpen"' + (arts ? '' : ' disabled') + '>Print ' + n + ' page' + (n === 1 ? '' : 's') + '</button></div>';
    return h; };
  XA.esPer = v => { const s = ui.sheet, pi = +v, D = reportDef('empSheet'), o = s.rowOff = s.rowOff || {}, all = D.all.filter(r => r._p === pi), anyOn = all.some(r => !o[r._k]); all.forEach(r => { if (anyOn) o[r._k] = 1; else delete o[r._k]; }); renderSheet(); };
  XA.esEdit = v => { const s = ui.sheet; s.esEdit = s.esEdit === +v ? null : +v; renderSheet(); };
  XA.esSet = v => { const [k, x] = v.split('|'), p = rptPref('empSheet'); if (k === 'bLines') p.bLines = +x; else p.bPre = x === '1'; save(true); renderSheet(); };
  XA.esLook = () => { ui.sheet = null; renderSheet(); XA.gRepOpen('empSheet'); };
  /* sheet choices: pre-filled batches or blank, lines per article */
  try { const _rpS = rptPref; void _rpS; } catch (e) {}
}
try { window.JV4 = { li, pl, vHead, VIEW_TAB, sv, th, hero, sh, gpStage, wsDayOf }; } catch (e) {}
})();
