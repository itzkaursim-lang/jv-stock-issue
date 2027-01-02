/* JV StoreOps – CUIMS fill engine. Injected by the app on every CUIMS page load. */
(function () {
 var __go = function () {
  if (window.top !== window) return;
  if (/^staff2027\./i.test(location.hostname)) return;
  if (window.JVFill && window.JVFill.loaded) return;
  var B = window.JVS;
  if (!B) return;
  var J = { loaded: true };
  window.JVFill = J;

  var ISSUE_URL = 'https://staff.cuchd.in/frmStoreIssueReceiveLC.aspx';
  var MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  var $ = function (id) { return document.getElementById(id); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var jq = window.jQuery;
  var running = false;
  var ui = { confirmCancel: false };

  function job() { try { return JSON.parse(B.jobGet() || 'null'); } catch (e) { return null; } }
  function save(j) { B.jobSet(JSON.stringify(j)); }
  function ev(type, extra) {
    var j = job() || {};
    var o = { type: type, jobId: j.id || null, slip: j.slip || null, at: new Date().toISOString() };
    for (var k in (extra || {})) o[k] = extra[k];
    B.siteEvent(JSON.stringify(o));
  }
  function active(j) { return j && ['done', 'cancelled'].indexOf(j.phase) < 0; }
  function log(j, msg, bad) { j.log = j.log || []; j.log.push([msg, !!bad]); if (j.log.length > 60) j.log = j.log.slice(-60); save(j); paint(); }
  function fire(el, t) { el.dispatchEvent(new Event(t, { bubbles: true })); }
  function live(id) { var e = $(id); return e && !e.disabled ? e : null; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function usDate(d) { return pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + '/' + d.getFullYear(); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function reEsc(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }

  async function idle(min) {
    await sleep(min || 400);
    var p = window.Sys && Sys.WebForms && Sys.WebForms.PageRequestManager && Sys.WebForms.PageRequestManager.getInstance();
    for (var i = 0; i < 150; i++) { if (!p || !p.get_isInAsyncPostBack()) break; await sleep(200); }
    await sleep(400);
  }

  function isOkMsg(m) { return /success|saved|generated|submitted|serial\s*no/i.test(String(m || '')); }
  function isErrMsg(m) { m = String(m || ''); return !!m.trim() && !isOkMsg(m) && /error|invalid|not\s|fail|insufficient|exceed|already|required|please|cannot|can't|unable|exception|mandatory|wrong|select|blank|empty|negative|less than|greater than/i.test(m); }
  function Pause(msg) { this.msg = msg; }
  function pauseWith(msg) { var j = job(); if (!j) return; j.paused = true; j.pauseMsg = msg; save(j); log(j, msg, true); ev('paused', { msg: msg }); throw new Pause(msg); }
  function guard(j, k) { j.tries = j.tries || {}; j.tries[k] = (j.tries[k] || 0) + 1; save(j); if (j.tries[k] > 5) pauseWith('CUIMS did not respond at step "' + k + '" after 5 tries. Check the page, then tap Resume.'); }

  /* ---------- page kinds ---------- */
  var isIssue = !!$('ContentPlaceHolder1_ddldoctype');
  var isLogin = !isIssue && (!!document.querySelector('input[type="password"]') || /login|signin|default\.aspx|^\/?$/i.test(location.pathname) && !!document.querySelector('input[type="text"],input:not([type])'));

  /* ---------- control bar ---------- */
  var bar = document.createElement('div');
  bar.id = 'jvbar';
  bar.style.cssText = 'position:absolute;left:-9999px;top:0;transition:none;will-change:transform;z-index:2147483647;background:#F7F6FB;color:#141414;border-radius:24px;padding:0;font:16px/1.45 Outfit,system-ui,sans-serif;box-shadow:0 12px 40px rgba(15,23,42,.35),0 0 0 1px rgba(201,162,75,.45);max-height:62vh;overflow:auto;transform-origin:0 0;box-sizing:border-box';
  document.body.appendChild(bar);
  var AUTO = null; try { AUTO = (B.autoCfg && B.autoCfg()) ? JSON.parse(B.autoCfg()) : null; } catch (e) { AUTO = null; }
  var mini = false, portal = false, immersive = false; try { mini = localStorage.getItem('jvBarMini') === '1'; portal = localStorage.getItem('jvPortal') === '1'; } catch (e) {}
  function place() {
    var vv = window.visualViewport;
    var sc = vv ? vv.scale : 1, vw = vv ? vv.width : window.innerWidth, vh = vv ? vv.height : window.innerHeight;
    var pl = vv ? vv.pageLeft : window.scrollX, pt = vv ? vv.pageTop : window.scrollY;
    var inv = 1 / sc, gap = 8;
    var jv0 = job(), isV = !!(jv0 && jv0.kind === 'verify' && active(jv0));
    var full = !mini && (portal || !!AUTO || funOn(job())); if (full) gap = 0;
    var w = mini ? 0 : Math.round(vw * sc - gap * 2);
    var W = mini ? 'auto' : w + 'px', T = 'scale(' + inv + ')';
    if (bar.style.width !== W) bar.style.width = W;
    if (bar.style.transform !== T) bar.style.transform = T;
    var MH = full ? Math.round(vh * sc) + 'px' : '74vh'; if (bar.style.maxHeight !== MH) bar.style.maxHeight = MH; var HH = full ? Math.round(vh * sc) + 'px' : ''; if (bar.style.height !== HH) bar.style.height = HH;
    var h = bar.offsetHeight, bw = bar.offsetWidth;
    var L = Math.round((mini ? pl + vw - (bw + gap) * inv : pl + gap * inv) * 10) / 10 + 'px', Tp = Math.round((pt + vh - (h + gap) * inv) * 10) / 10 + 'px';
    if (bar.style.left !== L) bar.style.left = L;
    if (bar.style.top !== Tp) bar.style.top = Tp;
    try { sessionStorage.setItem('jvBarGeo', JSON.stringify({ w: bar.style.width, l: bar.style.left, t: bar.style.top, tr: bar.style.transform, html: bar.innerHTML.length < 60000 ? bar.innerHTML : '' })); } catch (e) {}
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', place); visualViewport.addEventListener('scroll', place); }
  window.addEventListener('scroll', place); window.addEventListener('resize', place);
  setInterval(place, 800);
  var hadGeo = false;
  try { var g0 = JSON.parse(sessionStorage.getItem('jvBarGeo') || 'null'); if (g0) { hadGeo = true; bar.style.width = g0.w; bar.style.left = g0.l; bar.style.top = g0.t; bar.style.transform = g0.tr; if (g0.html) bar.innerHTML = g0.html; } } catch (e) {}
  var BTN = 'height:52px;padding:0 20px;border-radius:999px;font:700 15px \'Outfit\',system-ui,sans-serif;cursor:pointer;white-space:nowrap;';
  var WHO = (B.who && B.who()) || 'emp';
  function btn(id, label, kind) {
    var st = kind === 'main' ? 'background:#141414;color:#fff;border:0;box-shadow:0 8px 16px rgba(20,20,20,.2);' : kind === 'gold' ? 'background:#ECE6FF;color:#4B3BA8;border:0;' : kind === 'warn' ? 'background:#FFD9E3;color:#8E1B3A;border:0;' : kind === 'link' ? 'background:none;color:#C0264A;border:0;padding:0 10px;' : kind === 'ghost' ? 'background:#fff;color:#141414;border:0;min-height:38px;padding:0 12px;font-size:13.5px;' : 'background:#fff;color:#141414;border:1.5px solid #E4E1EC;';
    return '<button type="button" data-jv="' + id + '" style="' + BTN + st + 'display:inline-flex;align-items:center;gap:8px">' + label + '</button>';
  }
  function curItem(j) {
    if (!j || !j.items) return null;
    for (var i = 0; i < j.items.length; i++) { var it = j.items[i]; if (!it.skip && !inGrid(it.code)) return it; }
    return null;
  }
  var lastHtml = '';
  function uncoverSoon() { try { if (B.uncover) requestAnimationFrame(function () { requestAnimationFrame(function () { B.uncover(); }); }); } catch (e) {} }
  function paint() { var before = bar.innerHTML; paintInner(); var now = bar.innerHTML; if (now !== lastHtml) { lastHtml = now; place(); } else if (before !== now) place();
    if (!J.entered) { J.entered = true; if (!hadGeo) { try { var fc = bar.firstElementChild; if (fc && fc.animate) fc.animate([{ opacity: 0, transform: 'translateY(22px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); } catch (e) {} } }
    if (!J.uncovered) { J.uncovered = true; try { var jc = job(); B.setCover && B.setCover((portal || !!AUTO || !!(jc && active(jc))) && !mini); B.setFun && B.setFun(!!(jc && jc.fun && active(jc))); } catch (e) {} uncoverSoon(); } }
  var LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAYUUlEQVR42u19e5RcxXnn76uqe/s5PS+NnrwkhCRAYMsISUgyEsYoQNAJWayNcxw72AQnXntth909HC+2Fxs7Ppt1nE3Wwbu2z9k98nFIgh3wMa9IJgjBCITEUxgJPRikkWYkNDM9/e6+t6q+/eN293TPQw+Y6ZEmU33qzPTM7Xu7vq/qe/y+76sinE3btEni4YdN5e3shWs7HGmvIyGuB9nlxJhPQDuIYgBjajUCmHMM9DOhCyx2s7XbfSNeOH7w+ZNj0egM7npGTZR/WgC46PK1HwfwaUH2JiIxxzDB1wytLYxlWD7zG58vjQEIAqQgKCXgKIIkBrPttSy2AvjZkb3P/2Y0en1ABmySQMDRCy9f/XtE9DUpxEpjCbmChjaW4xGyM5sFzWqRNCMhKOQSeIotACKg5DH60pZPDBp+L2U5W2ChpKBYREEKhrF2JzN/r3vvjl8Np937ZMA6BTyrL1q0Yj4L9QOl5O2+ZmTy2jZHia9d7Ir1S0N0xcUKzdHgVp4GfM2gKbYEmAFHEVwVvE/lGW8d1tj2Zol3ve3ZVJ6pKaqEowham0fJ6nuO7H+pq0LDs2dAWZbNW3zdJiXoR0LI9sGMZ1rjgu5YGxG3rQwjESHs69Z4ab+PfUc1TiQNMnmGZ3hKiiBXEpqihFmtEksuUFixyMGSCxXSBcZjO4v45fMFm8xabmlypbWmX1v+wrG3X3j4VHqBRv/bJgE8bOYuuu4briO/7fkWhaLRt1wbUV+6LQYSwCM7CviXV0o48p6BtYCSQReCIGhKqmBYBqxlaANoAwgBXDRT4nc+EsLvr46ALfDDx3J4cldBR8JSuY6A55tv9ux/4YGyOLIYRpqRDFi3TuHZZ/W8RasecF336/mCZ1yH6N5PNImbloXw8215/OxfC+hLG0RDhJAiEAVLlGuW61RcARWxSuXfmYGSZuRLjBkJiU9/LIJPrY9i66sl/PdfZKznM0cjrvQ87zvH9r/4jQpta+8rRyP+3EUrvxFy3f+Wzft+S5zkg19sERd3SPz5T1J4ZEcRUgDxMEGIMuF56s340zGjMmYlgWiI4PmMZ/d42H3Qw6fWR/A714TpmTdKlM4ZHQk7N0Rb5tjMK53bsG6dwuHDdpQVEGjseZet/HeO4/yyUPR1c0zIH/3HVkrnLO75SQqpnEUiSjAWU87KGQ8rSQognWc0xwR+cHczEjGBL/yvJKdy1kTCjvJ9/45jB3b+c611RDV2K8+9dPkFUjlvGIuEFIyffLlV5D3Glx4chDGMsBsQf7qN3aQAih5DSsIP/0MLoi7h7r9NWmMJUiBttH91z6HdRytqpewwbCIATEI+KKRsyRWNvXdTk4hHCPf8eBDaMkIuQdvy8pvuY3ZtUaYV454fDyIeIdy7qUnkisYKKVtIyAeDSzdRoAPWrVM4/ISZd9nKW5Ujv5XMePq2ayPqcxvi+OqPB3HkpEEsND3zz9ZncBWQLjDePOzjq7c3oaffiDe6ijoWUUviLXN3ZQa27Me6dUrg2fU2EEH8Hd9nbosL+uLGJvz8mTxeOeAhESEYMz21z7YbAyQihFcOePj5M3l8cWMT2uKCfJ8Z4O8AEHh2vRXAt+y8S1der5Ralslr/sTaqBQC2Px0Dk0RMT3zP0AzFmiKCGx+OgchgE+sjcpMXrNSatm8S1deD3yrrAME/4mx4ESU7MZVETzSmUdfWsNVDObp6fx+OzPDVYy+tMYjnXlsXBVBIkrWWDAE/wkAiAuuWNVGAhuyBU0rFrsyERV46uUCIi7B8DQZP2g3DERcwlMvF5CICqxY7MpsQRMJbLjgilVtwnp6DUF0aG35hqvDtPeIj8MnDEIOwdqJ/4aCaESXRBCgEdfJUa4VRO/ruQSMeT/C+I3PWiDkEA6fMNh7xMcNV4dJa8sE0WE9vUYRxHpjCU0Rslde7Mpf78zDWAY1AExgZmTyeoQbzQAcSQiHZNXhy+b9UZ0/IQjRkDwrT5wI8HyLkmdHoLbMQCQkodT4QeoEwFjGS2+XsHFlFE0RssaSJIj1CsIu1xqY3SKoOUbY2+1BSZRl/8QS33Ukll/RCinKgy3jK44kvJcsYf/hDJQkMIDrrmpHOCSCVUkBl6QgZAoaew4OBivhDInva8YFsyJYMC9WB50zA0oS9nalMZDyxo0JwX2Bvd0e/uhjMXQ0Czo+aOAou1wR03ytGbNbFYGA40kLR04stlMhwsw2Bz/++nLEIwrGBIQwltHS5OAftnTjT7/7MtoSLpIZD5+57WL8wYYLMZj2IWVAGCmDoNCtX34OR47nEXLFaQkmiFD0NL525xLcceMFSGX96gSQkpDN+7jly8/BVmbEOGFHjgxoCwJmt0o62ufDlTRfAGjXhtGekPB8IJ2zIKIhkG0Cu7VAvqiRG94LGqWSrRKTLfBPW7qRzmnkSwa5oka+pDGY8ZCIOfjYtTORL5rTfm8AKJQM5s+JYcXSNpxMllAs3y+T90EAntxxHAeOZBFyJawdv7ESEdI5C88H2hMS2jAAtAuAo5Ytwi6RNgxPWxBVvvHE99GUoBCiLBYYxlrEIhK73hrAwe4MYmFZnclSEHxjcfN1sxEJCVh7mmcJQr5osH55B2a1hWEMl+MXwb0sM57sPA5BGN/xM4MooK0OMDWybAFwVNTKZOAcxPEZUIowkPaw9cUTgWK2Qwq4UDT40KIWXHlpMwpFDSHGHgFbi5BLuPm62fC1rZP94ZDEwe4sXtzTh1hEwtjxF8I0jNa10ftzHlsJOQJP7TiObF5DyiEiG8OIRxU2rJqFkm/HjEULIhRKFpdfksCyJa3IF02VWdYyIiGJrTtPoD/lQanGkUVUV0pdtKGB/bSRD8CagEBvHkzh1beTiIZlWdwAJICiZ3DTytloiTswenTvkQgolgw+vnIWmuMOjKmZhWVl/lRnL1wlghU20eOt+DeMyqvy98a+xhZ79dcJARRKGo8/3wtHDVk7wcw2WHxxEz6ypBW5gh9E6uqewdDGIh6V2LBqdt1KsZYRC0u8tn8QbxwcRCQsYKyd0PFyzejOCxGEsiMTCUv8664TONFfhOOIoUljAdcVuHnNbOhRssKorHw/vLgVVyxIoFAjfoJ0E4Ennu+tE0uNE0HnEcYediW6juXw/Ot9iNWIoYoyXn/NTMxqC8P3bR0PAr+jYi0NfY4REP+9ZAm/eelEnWhrvA7gc1cHDPXApHt8e09d5gVRoAcumRvDdVe3I1coW0MMEAO+bzGj2cUN185CoVSvfKMRiR2vn8Q7RzMIOQJseeLHW4tx4TziQB3BjgXOUq3nSyDcumZOGUyr2P5AvqCxcmk7Lr0ghmLJjLCUHtveA+baZLLGcUBMJun5bCY/gkzXqsjYWS8yBBHyRY3VH+rARXOiKHqB288EWGbcsnYOlBxS3rUirfO1PkTDCsZyw8Zc+f280QGVZhlQSuDxzp46pVlBOGe3h7HumpnIFTWkIHiexbyZUXz0wx3I1Thq1jKiYYmnd53A8YF6pd5gHTAMLGkECDT8mWMugZHXW2MRCwu8ti+JPQcG632CMph365o5cANsEbmCj48um4F5s6LwauBnIQLz9YnnjsGRVJb9DRpvzfvzbgVUiJcraDzR2QPXqfEJRCCGll/RjsWXJJAvajhK4NY1cwP3v8b2j4YDx+6VfclJsX7OOzO0TgzZIGiy9cXj6B8s4/bl/2kdwNkbVs3GYMbHZRc1YcVV7cgX6m1/1xF4srNnBLTRcAacizYQ1fnCoyhjZoRDAge6M3hhTx9iEVUnhjzf4pY1cyAEsO6amehoCQXgW/nzFXDvX17sLQd5uKHj5TolXCebziEdgNN/TmuLx7Yfq3O6KpDzFQuasWJpO65f1hGEWOugB4Wde/qw/900wm5Z/DRszKjTA+elCKoSMqKw/ZX3cHhENCyw6e+98wpcubClzvkCB9DEr7f3QJvJr+Q5bxlQkeO9Jwt4ZtcJRMO1YohQ9CzWfrgDiZiqIp/MQMgV6D6ew/aX30Os5jOTyIDzCovA8MQnJYHHth8LTEwxMvOhVsoFnrTCM7tP4NjJHFyXJiHxbJgnXHUxG0x/PgMenI421jAiYYXdb/XjrXdSiIRUOZg+xITR0lEe234Mgmhicf/T0d9W4wGTE48Bzizz4nT3kZKQyvh4srMHYVdUw5UjPeiAWfu60njpzX7EIo2DHk4Rj5lcHSAosDn5VLP/dAyygUn61I4eDGa8qjc8vGvN5bBmD1JZb1Jt/9qmRpcDE6uYCARrGYm4U7XhiWoeTUG6SuC9npoTloFIWGLvO4N4ZV8St350HjJZrz6wUrZ8fG3xxPPHyiuFJ3ycY3s4Q2tAjbk2xvvRFFgnhABMe2+giJVLZ6ApqjCQqp+RBKD3ZCFgwBnqamuB//erQyAAmXyQbFXrOYdDEvsPp3HgcGbI9m+o2TY6nVUjnksIMuFKXlChWSgZLFvcii/8+0XIFerDgJWsubfeSUEIcUapgcYGmRFbXujFY88dC1YTjzYJCNGwPKcKDNXIgDHXQQDjIW60tWhvCWHhhU1QSmDZ4lZ8ZuMCzGgOoeCZal5nYNtLHD2Rw8t7+xEJC1iuTRk4NUztugKhkDitAzcpfkud8TH0mvAVIASQz2vcvGYuNj+wBtm8j7CrkC34dcSvQAvtLSH83T/uQ29fHm3Nobr0kdM7Z3zelc+qMX2E8WS9DWz2Yskgm9dVZLJ25mttMaM1jJ17+vDgP+1HU9SBNVOoAnzsmHDjoINq+mM5TGhMYCI6SmDWjAh2/bYPd92/A4WiDtLS/w0Ug6uRZuf4m0EMhpKEWERBG4aSAlIQhCAYa3HkeB5/+9Be/O+H96NQMoiEZLlIZCo3rijhUyNBHxi1LEPEqayPV/cNIJPT8LTFQKqErmNZvLJvADv39KG3L49EzEU4NJQYy1OM3KPReML9AGsC/P2F10/ipj/9TVC4Zhi+ttDGBiVGYYW2RAjWciD3p+qEH90PmGgtXOuIleWeFAiHBKi854tlwPybKkjmGk94Mh5fNRent1wRmG6T7AlzPfJYG7qcnp/jbYYPSaDK+4bpgInQKcMHOK0DGkh4X9dT3FEUwNznmfemzjfi+36wO+/MtnB1nRIR+pLFctBdTniR+ThjQaPnq5x7xCf4vkVrwsVf/ecVWLakDb4OTFdHCuw/ksaf/+VLOPpePsjzP9fGMELKl/OCJjsn4kw7iWC/iD/btBh3bLgEsYjCjJYQZrSEEIsq3Lx2Hv7TH1+JQkmDRO3nBIQc6iTEpI5jpCd8HuktIQhzO6LIZT1oPQQ9G8tIZTzMnhGpS9YlImSzORg7lJYoBCEei1X9kWkdcJZNl6vbaz1rKu9qrg3XZIAzSiUPq1Zeg+ZEU1ABQ4RcLo+Xdr8KIoJSatKZUNYBdqQjMAkKdrQdT2zFay7LzVOlElZKkwSAfLGE//n9b+Pzd/3RiOt++ejj+OzdX23sWOus+zLNWZwbnjBREDgfzBkksxqDWV3+aWBMeZvgs1DW+UIRly+5rEp8Yy1sTb/j9t/FyhXXIJPNQYjJJYE6XWJWQ0xLE+Ts/P7aZiRiARwtiFDwLLa9lkU6bxBx6YxS2kEBsBeLRatiR9YQucKEeDwW+AxEDRnnWHSedB1QkQD33zkbN1+bqFaxB/tDEF74bR5f/bujONtYurXBtjujAmBCwFb34jyn/ABuqFwUBBRKjMsuDGH1lTGcHNR1GRCWgWWLIrjy4hB2vV2AOFWSFr0PP4YbON7qV+c6P+CcsIKUqFg3dcIExIDWqEuymmrtnFDCPAq4VqsjpjIqO+GJWadflXyGVQJnduXw8ZzZldw4CYThiVkNyg09Y/PgVNdU8YUzvPZs7jlJZtB0ROxc0QGTJ2vPLgWF+cz+F8SdeezJyJM32lp9p5htngjRQsmwI4kcBXjaolHlg8FuWAF84Fuus91tdXO+Ia3kKCqf1sdB6UCZmMYG9b9B7ZiFUkHWhbV26MSd8nslBJSS4LoapYn2dxiOknAkoVAyTARitnnFjH5BFD2Z1Ai7AomoRCpnIMXEm8cWgBKEEwMa+SKjvVmi6HH1GCxHEko+o6fPhyMInmEc7E4jHndRLFmock2BNoxEwkXX0SxKnkE87KK7uxf5fAHRaGRoiQMQKrC8u97thuu4QZH2RNOfgmOvElGJsCtwMqmDGjVGv2JQl1K4sLffZ2bQnHYHXb0lhBtwHGHldLqTgz4e+FkPPn9bB1yHKpMV1gKbt/Sjq7eEaFgiFnHwo3/ci7kdMaz6UEc1LOlIwlPPd+Mv/+8biIQUHEfh6LEe3Hn3V3DfvV9Boqmpui1yoVDA3/zwp/jtW28HcISd+HwkomALhTntDpiB3n6flSJiUJditrsdJa4/nvR5MGuwdEEY219Pg4JzfSb8y1kGIiGBba+msePNLEI1DPA0o+RZRMMC1lpISSiUNL70F51IxN06Yyid8+AqCccR0EYjFovhnx99HE889TRCIbcqgnzfRy6XR1NTHNaahohZAkEbi6ULwhjMGhxP+hxsPGh3C7bYJgUjmzfijUN5rL4yHoifBqpkZkYsIiBFEGzXhuHrQBTFIqIO41eS0BRzoLWBX9PjUQeOQ1XlymyRSMQhpYDv+/C1hu/7ICI0NycaqoQZDCmA1VfG8cahPLJ5I6RgsMU2Qb7bycaeFIJo6+4UL50fwSWzQyiVeFz30T/tPvtlbKxcOFl9th12fg2Xaw2IqK5bwyPqfk352CciUe0AYLRp2LgIQKnEuGR2CEvnR7B1d4qFIGJjT5Lvdop0+q0Bw9gSCyvu3JM1qZzBbatbqls7nrOnU4yyB8bY13JNb+z3rOzoeNvqFqRyBp17siYWVmwYW9LptwZEWQ7/VElQOuuLXzybxCdvbEd7i4KnTbCR9/RhJO+rBxt2G7S3KHzyxnb84tkk0llfKAmyjJ9WHDGR6z+0XVv9aizm0N9v7TPWMu7eOBO5rJ3SSORENykIuazF3RtnwlrG32/tM7GYQ9rqV3P9h7YjKKFbJwBYaHzdlYL6U5q//1AvPndrB665PIZU1kAJmp7QZ9mVIKSyBtdcHsPnbu3A9x/qRX9KsysFQePrgRu0TkjgsAUgvWJyvwo1L49G1JLXD2T1grlhcdfvduCR55IolAxcRedVxtlkz/yiZ9EUldh836XY9loGf/Nwr25pcpXW5rFs8p1vA5DAYVN3mGe49dILHIk3jOGEksA/3H+ZyBctPvPdgzA2sNe1mWbCKfF9GWyTLwWw+b6FiIYFPnn/AasNICWlfYOri8lDww/zDEq5islD3Wz5LseRouSz/ez3DnFLXGLzfQsRCwukcgZK0pQ7L368vF0lCamcQSwssPm+hWiJS3z2e4e45LN1HCnY8l3F5KHu8oS3QP2BzgxAeYXkb51QwoZc58Z0Vusndw6KTevb6c5bOvDagRy6uotQioa2kOdpwitB0JqRSWt8ZHEMm+9bCGuBz/zFIR5IaR2NOI7R/jezA13/B0EiRNUFl6PhY15hcJt0m1U4pG7I5H376HMDWHRRhP7rp+chFpV4/WAOyVSQg+mUz5GvnPlCVO9MTalezsYLiswBAsPzGbmcQVNM4it/MAff/fxF2PZaGl/66y6bLRiOhR3la/OdXPLd+8vE18NwutGwOwgAJt52yTeklN/2tUW+aPTtH21T/+UP50IQ4aGn+/DrziS6eouADU6hUIogBcZMBznfWwX21rpczSmA+XPC2LimFX944wxYZvyPh3rw6HMDOhqWylECxphvZgfefaA82e1wmXEqSkkAJtI2f5Mk+pEQoj2d8UxrQtGnNswQn1jfjpaYxJ53CtjxZgZ73smjp99DOmvglQ9HmypGU2UsriIk4hJz211ctSCK1UubcNWCCAZzBr/Y1o+fb+mzybTmRJMrrbX9hvkLhYGuhyu0HAOpPrVSB6BDzRfNV0L+QElxu6ctCnlt43HJa65KiA3XNtOHFsbQ2hTg7EXPTllLSUlC2A3slmRG4/WDOWzZleLOPWmbzRqKRJVwlYA29lFtzT2l1JGu0cTO2TAAtdyLtFzye5Loa1LSSt8E+/LDWo5GpZ3V5tLcdpc6Wh2KuME2M1NFEnH5MNGCZ3Ey6XNPv8cnBjzO542AEBSNKDgSMIZ3GubvFQbf/dVw2n0QBlT8hIqSRqxt/seJ8GkB3ASiOcYER4T4xoIrO5xMNTVQHhNJgiMFHCUgJQDmXgtsZcbPcgNdvxmNXuPBAIzG0Xh8YYdR+jopcD2BloN4PgHtAMWmptHJOQb6wdTF4N3GYrvU6oVs9uDJsWh0uvb/Aa4R3c2+9ZhRAAAAAElFTkSuQmCC';
  var ME = (function () { try { var d = JSON.parse(B.storeGet() || '{}'); return d.me || {}; } catch (e) { return {}; } })();
  var IC = {
    pause: '<path d="M7 5v14M17 5v14"/>', play: '<path d="M7 4l13 8-13 8z"/>', down: '<path d="M6 9l6 6 6-6"/>', up: '<path d="M6 15l6-6 6 6"/>',
    ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', no: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', alert: '<path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/>'
  };
  function ic(n, sz, col) { return '<svg viewBox="0 0 24 24" width="' + (sz || 18) + '" height="' + (sz || 18) + '" fill="none" stroke="' + (col || 'currentColor') + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;vertical-align:-3px">' + IC[n] + '</svg>'; }
  var F = "'Outfit',system-ui,sans-serif";
  (function loadFont() { try { if (document.getElementById('jvfont')) return; var l = document.createElement('link'); l.id = 'jvfont'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap'; (document.head || document.documentElement).appendChild(l); } catch (e) {} })();
  var C = { ink: '#141414', mute: '#6E6B7B', faint: '#8A87A0', lav: '#B9A7FF', lavInk: '#4B3BA8', over: '#6B5BD6', soft: '#F7F6FB', line: '#ECEAF3', ok: '#12A36B', okBg: '#E2F7EC', okInk: '#0B5E3D', warnBg: '#FFF1D9', warnInk: '#7A4B00', noBg: '#FFE4EA', noInk: '#C0264A' };
  function reqOf(j) { var r = {}; (j.items || []).forEach(function (x) { if (x.req) r[x.req] = 1; }); return Object.keys(r).join(', ') || '–'; }
  function cnt(j) { var t = (j.items || []).filter(function (x) { return !x.skip; }); return { total: t.length, done: t.filter(function (x) { return inGrid(x.code); }).length }; }
  function ring(done, total, col) {
    var r = 24, c = 2 * Math.PI * r, f = total ? done / total : 0;
    return '<div style="position:relative;width:60px;height:60px;flex-shrink:0"><svg width="60" height="60" style="transform:rotate(-90deg)"><circle cx="30" cy="30" r="' + r + '" stroke="#fff" stroke-width="7" fill="none"/><circle cx="30" cy="30" r="' + r + '" stroke="' + (f ? col : 'transparent') + '" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="' + (c * f).toFixed(1) + ' ' + c.toFixed(1) + '" style="transition:stroke-dasharray .4s"/></svg><b style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:800 15px ' + F + ';color:' + C.ink + '">' + (total ? done + '/' + total : '–') + '</b></div>';
  }
  function hero(over, title, j, ringCol) {
    var k = j ? cnt(j) : null;
    var collapse = '<button type="button" data-jv="hide" aria-label="Hide panel" style="width:40px;height:40px;border-radius:50%;border:0;background:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 4px 12px rgba(20,20,20,.08);flex-shrink:0">' + ic('down', 20, C.ink) + '</button>';
    var h = '<div style="padding:18px 18px 16px;background:' + (j && j.kind === 'return' ? 'radial-gradient(120% 140% at 0% 0%,#BFD7FF 0%,#E3EEFF 45%,#fff 100%)' : 'radial-gradient(120% 140% at 0% 0%,#D9CEFF 0%,#EDE8FF 45%,#fff 100%)') + '">' +
      '<div style="display:flex;align-items:center;gap:12px"><img src="' + LOGO + '" alt="JV StoreOps" style="width:46px;height:46px;border-radius:15px;box-shadow:0 8px 18px rgba(60,40,140,.28);flex-shrink:0">' +
      '<div style="flex:1;min-width:0"><div style="font:800 11.5px ' + F + ';letter-spacing:.09em;color:' + C.over + ';text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(over) + '</div><div style="font:800 19px ' + F + ';letter-spacing:-.01em;color:' + C.ink + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(title) + '</div></div>' + collapse + '</div>';
    if (j && j.kind === 'verify') { var vn = (j.targets || []).length, vd = Math.min(j.idx || 0, vn), nf = Object.values(j.res || {}).filter(function (r) { return !r.found; }).length; h += '<div style="display:flex;gap:8px;margin-top:14px;align-items:center">' + idTile('Checked', vd + ' of ' + vn, C.lavInk) + idTile('Not found', String(nf), nf ? C.noInk : C.ink) + ring(vd, vn, ringCol) + '</div>'; return h + '</div>'; }
    if (j) h += '<div style="display:flex;gap:8px;margin-top:14px;align-items:center">' + (j.kind === 'return' ? idTile('Return from', j.store, C.lavInk) + idTile('Return No', j.slip, C.ink) : idTile('Request', reqOf(j), C.lavInk) + idTile('Slip', j.slip, C.ink)) + ring(k.done, k.total, ringCol || C.ink) + '</div>';
    return h + '</div>';
  }
  function idTile(l, v, col) { return '<div style="flex:1;min-width:0;background:#fff;border-radius:18px;padding:9px 12px;box-shadow:0 2px 8px rgba(60,40,140,.06)"><span style="display:block;font:700 10.5px ' + F + ';color:' + C.faint + ';letter-spacing:.06em;text-transform:uppercase">' + l + '</span><b style="display:block;font:800 19px ' + F + ';color:' + col + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(v) + '</b></div>'; }
  function statusCard(kind, title, sub) {
    var bg = kind === 'ok' ? C.okBg : kind === 'warn' ? C.warnBg : kind === 'no' ? C.noBg : '#F2EEFF';
    var dotBg = kind === 'ok' ? C.ok : kind === 'warn' ? '#FFB648' : kind === 'no' ? C.noInk : C.ink;
    var icn = kind === 'ok' ? ic('ok', 18, '#fff') : kind === 'warn' ? ic('pause', 18, C.ink) : kind === 'no' ? ic('alert', 18, '#fff') : ic('play', 16, '#fff');
    return '<div style="display:flex;align-items:center;gap:12px;border-radius:20px;padding:12px 14px;background:' + bg + '"><div style="width:38px;height:38px;border-radius:50%;background:' + dotBg + ';display:flex;align-items:center;justify-content:center;flex-shrink:0">' + icn + '</div><div style="min-width:0"><b style="display:block;font:800 16px ' + F + ';color:' + C.ink + '">' + esc(title) + '</b>' + (sub ? '<span style="display:block;font:500 13px ' + F + ';color:#4E5A55">' + esc(sub) + '</span>' : '') + '</div></div>';
  }
  function cell(label, val, sub, ok) {
    var t = ok === undefined ? '' : '<i style="position:absolute;right:10px;top:10px;width:20px;height:20px;border-radius:50%;background:' + (ok ? '#D6F5E5' : C.noBg) + ';display:flex;align-items:center;justify-content:center">' + ic(ok ? 'ok' : 'no', 12, ok ? C.okInk : C.noInk) + '</i>';
    return '<div style="position:relative;background:' + C.soft + ';border-radius:18px;padding:11px 12px;min-width:0' + (ok === false ? ';box-shadow:inset 0 0 0 1.5px ' + C.noInk : '') + '"><span style="display:block;font:700 10.5px ' + F + ';color:' + C.faint + ';letter-spacing:.05em;text-transform:uppercase">' + label + '</span><b style="display:block;font:700 15.5px ' + F + ';color:' + C.ink + ';margin-top:2px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:16px">' + val + '</b>' + (sub ? '<small style="display:block;font:500 12.5px ' + F + ';color:' + C.mute + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(sub) + '</small>' : '') + t + '</div>';
  }
  function secHead(l, r) { return '<div style="display:flex;justify-content:space-between;font:800 11.5px ' + F + ';letter-spacing:.09em;color:' + C.faint + ';text-transform:uppercase"><span>' + l + '</span><span>' + (r || '') + '</span></div>'; }
  function itemRows(j, list) {
    var cur = curItem(j);
    return '<div style="background:' + C.soft + ';border-radius:20px;padding:2px 12px">' + list.map(function (o, k) {
      var x = o.x, r = gridRow(x.code);
      var st = x.skip ? ['Skipped', C.mute, '#EEECF3'] : r ? ['Added', C.okInk, '#D6F5E5'] : (cur && cur.code === x.code && j.phase === 'fill') ? ['Now', '#fff', C.ink] : ['Next', C.mute, '#EEECF3'];
      return '<div style="display:flex;align-items:center;gap:12px;padding:10px 0;' + (k < list.length - 1 ? 'border-bottom:1px solid ' + C.line : '') + '"><span style="width:26px;height:26px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font:800 12px ' + F + ';color:' + C.mute + ';flex-shrink:0">' + (o.i + 1) + '</span><span style="flex:1;min-width:0"><b style="display:block;font:700 15px ' + F + ';color:' + C.ink + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-transform:capitalize">' + esc(String(x.name || x.code).toLowerCase()) + '</b><span style="font:500 12px ' + F + ';color:' + C.faint + '">' + esc(x.code) + (r && !isNaN(r.bal) ? ' · balance ' + Number(r.bal).toLocaleString('en-IN') : '') + '</span></span><b style="font:800 16px ' + F + ';color:' + C.ink + ';white-space:nowrap">' + esc(x.qty) + (x.uom ? '<small style="font-size:11px;color:' + C.faint + ';margin-left:2px">' + esc(x.uom) + '</small>' : '') + '</b><span style="font:800 11.5px ' + F + ';border-radius:99px;padding:4px 10px;background:' + st[2] + ';color:' + st[1] + '">' + st[0] + '</span></div>';
    }).join('') + '</div>';
  }
  function chip(id, label, on) { return '<button type="button" data-jv="' + id + '" style="display:inline-flex;align-items:center;gap:7px;height:38px;border-radius:99px;padding:0 14px 0 11px;border:0;cursor:pointer;font:700 13px ' + F + ';background:' + (on ? C.ink : '#F2F1F6') + ';color:' + (on ? '#fff' : '#4A4758') + '"><i style="width:8px;height:8px;border-radius:50%;background:' + (on ? '#7CF0B5' : '#C9C5D6') + '"></i>' + label + '</button>'; }
  function chips(j) { var fc = j && j.kind !== 'verify' && j.kind !== 'names' ? chip('tFun', 'Spy mode', !!j.fun) : ''; if (j && j.kind === 'verify') return '<div style="display:flex;gap:8px;flex-wrap:wrap">' + chip('tPortal', 'Big panel', portal) + chip('tFull', 'Full screen', immersive) + '</div>'; return '<div style="display:flex;gap:8px;flex-wrap:wrap">' + (j.adv ? '<span style="display:inline-flex;align-items:center;height:38px;border-radius:99px;padding:0 14px;font:700 13px ' + F + ';background:' + (j.kind === 'return' ? '#E3EEFF;color:#173A7A' : '#FFE7C2;color:#7A4B00') + '">' + (j.kind === 'return' ? 'Return' : 'Advance issue') + ' · manual SUBMIT only</span>' : chip('tQueue', 'Queue', !!j.queue) + chip('tAuto', 'Auto submit', !!j.autoSubmit)) + chip('tPortal', 'Big panel', portal) + chip('tFull', 'Full screen', immersive) + fc + '</div>'; }
  function credit() { var who = ME.builder || ME.name || 'JV'; return '<div style="display:flex;align-items:center;justify-content:space-between;font:600 11.5px ' + F + ';color:#9A97A8">' + '<span>JV StoreOps · Built by ' + esc(who) + '</span>' + (ME.photo ? '<img src="' + ME.photo + '" alt="" style="width:28px;height:28px;border-radius:50%;object-fit:cover;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.2)">' : '') + '</div>'; }
  function row2(a, b) { return '<div style="display:flex;gap:10px;align-items:center">' + a + (b || '') + '</div>'; }
  function wrap(inner) { return '<div style="padding:16px 18px 18px;display:flex;flex-direction:column;gap:14px">' + inner + '</div>'; }
  var autoTimer = null;
  function verify(j) {
    var items = (j.items || []).filter(function (x) { return !x.skip; });
    var sb = $('ContentPlaceHolder1_txtRequisitonSlipno') || document.querySelector('input[id*="RequisitonSlipno"]');
    var rc = $('txtIssueTo'), pa = $('ContentPlaceHolder1_ddlProject'), it = $('ddlIssueType');
    var paText = pa && pa.selectedIndex >= 0 ? pa.options[pa.selectedIndex].text.trim() : '';
    var rows = items.filter(function (x) { return gridRow(x.code); }).length;
    var dates = {}; items.forEach(function (x) { if (x.reqDate) dates[x.reqDate] = 1; });
    var dl = Object.keys(dates).map(function (d) { var p = d.split('-'); return p.length === 3 ? (+p[2]) + ' ' + MON[+p[1] - 1] + ' ' + p[0] : d; }).join(', ');
    if (j.kind === 'return') { var er = empBox(), dt0 = $('ContentPlaceHolder1_ddldoctype'), dc0 = declBox();
      var isRet = !!dt0 && dt0.selectedIndex >= 0 && /return/i.test(dt0.options[dt0.selectedIndex].text);
      return { store: isRet, paText: isRet ? 'Return' : 'not Return', slip: !!dc0 && dc0.checked, rcv: !!er && er.value.indexOf(j.rcv) >= 0, type: ($('ContentPlaceHolder1_ddldepartment') || {}).value === '1366', rows: rows, total: items.length, dates: j.retDateText || '' }; }
    return { store: paText.toUpperCase() === String(j.store).toUpperCase(), paText: paText, slip: !!sb && sb.value.trim() === j.slip, rcv: !!rc && rc.value.indexOf(j.rcv) >= 0, type: !!it && it.value === 'Offline', rows: rows, total: items.length, dates: dl };
  }
  var lastNote = '';
  function notifyProgress(j) {
    if (j && WHO !== 'mgr' && (spyHold() || (j.fun && (active(j) || j.phase === 'done')))) { if (!ui.spyMuted) { ui.spyMuted = true; try { B.progress2 && B.progress2(JSON.stringify({ spy: true }), false); } catch (e) {} } return; }
    ui.spyMuted = false;
    if (WHO !== 'emp' || !(B.progress2 || B.progress)) return;
    try {
      if (!j || !j.phase) return;
      if (j.phase === 'cancelled') { if (lastNote) { B.progressClear && B.progressClear(); lastNote = ''; } if (B.keepAwake) B.keepAwake(false); return; }
      if (j.kind === 'names') { var nn = (j.codes || []).length, nd = Math.min(j.idx || 0, nn), non = active(j);
        var dn = { kind: j.phase === 'done' ? 'saved' : 'verify', over: 'Receiver names · read only', bigOver: 'CUIMS NAMES', title: j.title, reqL: 'CHECKED', req: nd + ' of ' + nn, slipL: 'FOUND', slip: String(Object.keys(j.names || {}).length), done: nd, total: nn, now: nd < nn ? 'Checking ' + (/^E/i.test(j.codes[nd]) ? j.codes[nd] : 'GA' + j.codes[nd]) : 'Finished', nowSub: 'Nothing is selected on CUIMS', metaL: nd + ' of ' + nn + ' codes', metaR: 'Read only', b1: 'Open|open', b3: 'Stop|cancel', tag: 'verify' };
        var nkey = JSON.stringify(dn) + non; if (nkey !== lastNote) { lastNote = nkey; if (B.progress2) B.progress2(JSON.stringify(dn), non); } if (B.keepAwake) B.keepAwake(non); return; }
      if (j.kind === 'verify') {
        var vn = (j.targets || []).length, vd = Math.min(j.idx || 0, vn), vt = (j.targets || [])[vd], vbad = Object.values(j.res || {}).filter(function (r) { return !r.found; }).length, von = active(j);
        var dv = { title: j.title, reqL: 'CHECKED', req: vd + ' of ' + vn, slipL: 'NOT FOUND', slip: String(vbad), done: vd, total: vn, metaL: vd + ' of ' + vn + ' serials read', metaR: 'Read only · nothing changes on CUIMS', tag: 'verify' };
        if (j.phase === 'done') { dv.kind = 'saved'; dv.over = 'Verification finished'; dv.bigOver = 'FINISHED'; dv.sub = 'Opening the report'; dv.now = 'Finished'; dv.nowSub = vn + ' serials read · report opens in the app'; dv.b1 = 'Open|open'; von = false; }
        else if (j.paused) { dv.kind = 'paused'; dv.over = 'Verify · paused'; dv.bigOver = 'PAUSED'; dv.sub = 'Paused · ' + (j.pauseMsg || ''); dv.now = 'Paused'; dv.nowSub = j.pauseMsg === 'by you' ? 'Tap Resume to continue' : (j.pauseMsg || 'Tap Resume to continue'); dv.b1 = 'Resume|resume'; dv.b2 = 'Open|open'; dv.b3 = 'Stop|cancel'; }
        else { dv.kind = 'verify'; dv.over = 'Verifying · read only'; dv.bigOver = 'VERIFY ON CUIMS'; dv.sub = 'Checking ' + vd + ' of ' + vn; dv.now = vt ? 'Checking ' + (vt.serial ? 'Serial ' + vt.serial : 'Slip ' + vt.slip) : (j.day && !j.dayDone ? 'Listing ' + j.day.label : 'Working'); dv.nowSub = 'Show Transactions · nothing is changed'; dv.b1 = 'Pause|pause'; dv.b2 = 'Open|open'; dv.b3 = 'Stop|cancel'; }
        var vkey = JSON.stringify(dv) + von; if (vkey !== lastNote) { lastNote = vkey; if (B.progress2) B.progress2(JSON.stringify(dv), von); }
        if (B.keepAwake) B.keepAwake(von); return;
      }
      var k = cnt(j), on = active(j), req = reqOf(j), cur = curItem(j);
      var d = { req: req, slip: j.slip, title: j.store, done: k.done, total: k.total, tag: j.queue ? 'queue on' : '' };
      d.metaL = k.done + ' of ' + k.total + ' added'; d.metaR = (j.queue ? 'Queue on' : 'Queue off') + ' · Auto submit ' + (j.autoSubmit ? 'on' : 'off');
      if (j.phase === 'done') { d.kind = 'saved'; d.over = 'Saved · ' + req; d.bigOver = 'SAVED'; d.title = 'Slip ' + j.slip; d.sub = j.queue && j.next ? 'Next in queue: ' + j.next : j.store; d.serial = String(j.serial || ''); d.now = 'Saved on CUIMS'; d.nowSub = j.store + ' · ' + k.total + ' articles'; d.b1 = 'Open|open'; on = false; }
      else if (j.paused) { d.kind = 'paused'; d.over = req + ' · Slip ' + j.slip; d.bigOver = 'PAUSED'; d.sub = 'Paused · ' + (j.pauseMsg === 'by you' ? 'by you' : (j.pauseMsg || '')); d.now = 'Paused'; d.nowSub = j.pauseMsg === 'by you' ? 'Tap Resume to continue' : (j.pauseMsg || ''); d.b1 = 'Resume|resume'; d.b2 = 'Open|open'; d.b3 = 'Cancel|cancel'; }
      else if (j.phase === 'await') { var v = verify(j), ok = v.store && v.slip && v.rcv && v.type && v.rows === v.total; d.kind = 'ready'; d.allOk = ok; d.over = req + ' · Slip ' + j.slip; d.bigOver = 'READY TO SUBMIT'; d.sub = ok ? 'Ready · waiting for SUBMIT' : 'Check the form before SUBMIT'; d.now = ok ? 'All checks match' : 'Something does not match'; d.nowSub = 'GA' + j.rcv + (j.rname ? ' ' + j.rname : '') + ' · ' + k.total + ' articles'; d.b1 = 'Open CUIMS|open'; d.b3 = 'Cancel|cancel'; }
      else if (j.phase === 'capture') { d.kind = 'capture'; d.over = req + ' · Slip ' + j.slip; d.bigOver = 'FINDING SERIAL'; d.sub = 'Finding the Serial No'; d.now = 'Finding the Serial No'; d.nowSub = 'Show Transactions · ' + j.slip; d.b2 = 'Open|open'; }
      else { d.kind = 'fill'; d.over = req + ' · Slip ' + j.slip; d.bigOver = j.phase === 'dup' ? 'CHECKING' : 'ISSUE ENTRY'; d.sub = cur ? 'Adding ' + cur.name + ' · ' + k.done + ' of ' + k.total : 'Filling the form'; d.now = cur ? 'Adding ' + String(cur.name || cur.code) : (j.phase === 'dup' ? 'Checking ' + j.slip : 'Filling the form'); d.nowSub = cur ? cur.code + ' · ' + cur.qty + (cur.uom ? ' ' + cur.uom : '') : 'Store, receiver, department'; d.b1 = 'Pause|pause'; d.b2 = 'Open|open'; d.b3 = 'Cancel|cancel'; }
      if (j.fun) { var fst = funStage(j), fS = STG[fst]; d.fun = true; d.funStage = fst; d.title = fS.d + ' ' + (fst === 'fill' ? 'Adding article ' + Math.min(k.done + 1, k.total) + ' of ' + k.total : fS.t); d.req = 'Spy mode'; d.slip = k.done + ' / ' + k.total; d.over = 'Kitty on a secret mission'; d.bigOver = 'SPY MODE'; d.sub = funLine(j); d.now = fS.t; d.nowSub = fst === 'error' ? (j.cuimsErr || fS.s) : funLine(j); d.metaL = k.done + ' of ' + k.total + ' articles'; d.metaR = 'Spy mode'; if (d.serial) d.serial = '•••' + String(d.serial).slice(-2); }
      var key = JSON.stringify(d) + on;
      if (key !== lastNote) { lastNote = key; if (B.progress2) B.progress2(JSON.stringify(d), on); else B.progress(d.title, d.sub, d.done, d.total, on); }
      if (B.keepAwake) B.keepAwake(on);
    } catch (e) {}
  }
  var JVCAT = '';
  var STG = {
    login:  { t: 'Kitty is opening the door', s: 'Just a moment', d: '🔑', bg: '#FFE9C9,#FFF6EA', an: 'look' },
    check:  { t: 'Kitty is waking up', s: 'Stretching paws and whiskers', d: '☀️', bg: '#DCEBFF,#F2F7FF', an: 'look' },
    fill:   { t: 'Snack time', s: '', d: '🧺', bg: '#E8E0FF,#F6F2FF', an: 'hop' },
    ready:  { t: 'Kitty wants to play', s: 'Tap Play! when you are ready', d: '🧶', bg: '#D9F5E5,#F1FBF5', an: 'proud' },
    launch: { t: 'Playtime', s: 'Kitty is getting ready to pounce', d: '🧶', bg: '#D9F5E5,#F1FBF5', an: 'shake' },
    search: { t: 'Kitty is hunting for her toy', s: 'Following the paw prints', d: '🐾', bg: '#DCEBFF,#F2F7FF', an: 'spin' },
    done:   { t: 'Kitty is happy!', s: 'Another bowl finished', d: '🎉', bg: '#FFE6F4,#FFF5FA', an: 'jump' },
    free:   { t: 'All done! Kitty is free now', s: 'Close the door to finish', d: '🏡', bg: '#FFE6F4,#FFF5FA', an: 'jump' },
    paused: { t: 'Nap time', s: 'Kitty is taking a nap', d: '💤', bg: '#ECEAF2,#F7F6FA', an: 'sleep' },
    error:  { t: 'Kitty needs you', s: 'Something needs your attention. Tap Peek', d: '🙀', bg: '#FFE1E6,#FFF4F6', an: 'no' },
    dup:    { t: 'Kitty already ate this one', s: 'Tap Peek to check', d: '🍽️', bg: '#FFE9C9,#FFF6EA', an: 'look' },
    count:  { t: 'Kitty is sorting her toys', s: '', d: '🧸', bg: '#DCEBFF,#F2F7FF', an: 'look' },
    learn:  { t: 'Kitty is learning names', s: 'Meeting her friends one by one', d: '📒', bg: '#E8E0FF,#F6F2FF', an: 'hop' },
    confirm:{ t: 'Put Kitty to bed?', s: 'Playtime stops here', d: '🛏️', bg: '#ECEAF2,#F7F6FA', an: 'sleep' }
  };
  var FILLCAP = ['One paw at a time', 'Kitty chews very carefully', 'Crunchy treats are the best', 'Almost full, keep calm', 'Kitty purrs with every bite'];
  var COUNTCAP = ['Ball, mouse, yarn… where is the bell?', 'Kitty lines up her toys', 'Checking under the sofa', 'One toy, two toys…'];
  function spyHold() { try { return localStorage.getItem('jvSpy') === '1'; } catch (e) { return false; } }
  function setHold(on) { try { if (on) localStorage.setItem('jvSpy', '1'); else localStorage.removeItem('jvSpy'); } catch (e) {} try { B.setSpy && B.setSpy(!!on); } catch (e) {} }
  function jobCnt(j) {
    if (!j) return { done: 0, total: 0 };
    if (j.kind === 'verify') { var n = (j.targets || []).length; return { done: Math.min(j.idx || 0, n), total: n }; }
    if (j.kind === 'names') { var m = (j.codes || []).length; return { done: Math.min(j.idx || 0, m), total: m }; }
    if (j.kind === 'erp') { var me = (j.codes || []).length; return { done: Math.min(j.idx || 0, me), total: me }; }
    return j.items ? cnt(j) : { done: 0, total: 0 };
  }
  function funStage(j) {
    if (ui.confirmCancel) return 'confirm';
    if (!j || !active(j)) return j && j.phase === 'done' && j.queue && j.next ? 'done' : 'free';
    if (isLogin) return 'login';
    if (j.kind === 'verify') return j.paused ? 'paused' : 'count';
    if (j.kind === 'names') return j.paused ? 'paused' : 'learn';
    if (j.kind === 'erp') return j.paused ? 'paused' : 'count';
    if (j.phase === 'dupfound') return 'dup';
    if (j.cuimsErr && j.phase === 'await') return 'error';
    if (j.paused) return 'paused';
    if (j.phase === 'capture') return 'search';
    if (j.phase === 'await') return ui.autoAt ? 'launch' : 'ready';
    if (j.phase === 'dup') return 'check';
    return 'fill';
  }
  function funPhase(j) { return funStage(j); }
  function funLine(j) { var st = funStage(j); return st === 'fill' ? FILLCAP[Math.floor(Date.now() / 3500) % FILLCAP.length] : st === 'count' ? COUNTCAP[Math.floor(Date.now() / 3500) % COUNTCAP.length] : STG[st].s; }
  function funOn(j) {
    try {
      if (WHO === 'mgr' || mini || peekOn()) return false;
      if (j && j.fun && (active(j) || j.phase === 'done')) { if (!spyHold()) setHold(true); return true; }
      if (j && active(j) && !j.fun) return false;
      return spyHold();
    } catch (e) { return false; }
  }
  function needAuth(kind) { if (B.spyAuth) B.spyAuth(kind); else J.authOk(kind); }
  // Peek: remembered across page reloads, so Kitty does not jump back on the next CUIMS page
  var PEEK_MS = 30000, peekT = null, peekTick = null;
  function peekUntil() { try { return +(localStorage.getItem('jvPeekUntil') || 0); } catch (e) { return 0; } }
  function peekOn() { return Date.now() < peekUntil(); }
  function peekArm() { clearTimeout(peekT); clearInterval(peekTick); var left = peekUntil() - Date.now(); if (left <= 0) { peekChip(); return; } peekT = setTimeout(function () { peekEnd(); }, left + 50); peekTick = setInterval(peekChip, 1000); peekChip(); }
  function peekStart() { var u = Date.now() + PEEK_MS; try { localStorage.setItem('jvPeekUntil', String(u)); } catch (e) {} try { B.setPeek && B.setPeek(String(u)); } catch (e) {} peekArm(); paint(); }
  function peekEnd() { try { localStorage.removeItem('jvPeekUntil'); } catch (e) {} try { B.setPeek && B.setPeek('0'); } catch (e) {} clearTimeout(peekT); clearInterval(peekTick); peekChip(); paint(); }
  function peekChip() {
    var el = document.getElementById('jvPeekChip'), on = peekOn() && WHO !== 'mgr';
    if (!on) { if (el) el.remove(); return; }
    var left = Math.max(0, peekUntil() - Date.now()), pct = Math.round(left / PEEK_MS * 100);
    if (!el) { el = document.createElement('div'); el.id = 'jvPeekChip'; el.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483646;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 12px;border-radius:99px;background:#141414;color:#fff;font:700 13.5px ' + F + ';box-shadow:0 10px 28px rgba(0,0,0,.28);white-space:nowrap';
      el.innerHTML = '<span style="width:22px;height:22px;border-radius:50%;display:inline-block;flex:none" id="jvPeekRing"></span><span>Peeking</span><button type="button" id="jvPeekEnd" style="height:32px;border:0;border-radius:99px;padding:0 14px;background:#fff;color:#141414;font:800 13px ' + F + '">🐾 Back to Kitty</button>';
      document.body.appendChild(el); el.querySelector('#jvPeekEnd').onclick = function (e) { e.preventDefault(); e.stopPropagation(); peekEnd(); }; }
    el.querySelector('#jvPeekRing').style.background = 'conic-gradient(#F6A8EE 0,#B9A7FF ' + pct + '%,rgba(255,255,255,.18) ' + pct + '%)';
  }
  if (peekOn()) setTimeout(peekArm, 0);
  var FUN_CSS = '<style>#jvCat{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;font-family:' + F + ';transition:background .6s}' +
    '#jvCat .top{display:flex;align-items:center;gap:10px;padding:18px 18px 0}#jvCat .badge{font:800 12px ' + F + ';letter-spacing:.08em;text-transform:uppercase;color:#6E5BD6;background:rgba(255,255,255,.75);border-radius:99px;padding:7px 12px}' +
    '#jvCat .cnt{margin-left:auto;font:800 16px ' + F + ';color:#141414;background:rgba(255,255,255,.75);border-radius:99px;padding:6px 14px}#jvCat .hide{width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.85);font:800 18px ' + F + '}' +
    '#jvCat .mid{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:10px 22px}' +
    '#jvCat .stage{position:relative;width:min(64vw,290px);height:min(64vw,290px)}#jvCat .halo{position:absolute;inset:-14px;border-radius:50%;background:conic-gradient(from 0deg,#B9A7FF,#FFC266,#F6A8EE,#AECBFF,#B9A7FF);animation:jvc-rot 4s linear infinite;opacity:.9}' +
    '#jvCat .halo:after{content:"";position:absolute;inset:8px;border-radius:50%;background:#fff}#jvCat .cat{position:absolute;inset:0;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font-size:120px;box-shadow:0 18px 40px rgba(60,40,90,.25)}' +
    '#jvCat .deco{position:absolute;font-size:52px;line-height:1;right:-6px;bottom:-4px;filter:drop-shadow(0 6px 8px rgba(0,0,0,.18))}#jvCat .deco2{position:absolute;font-size:34px;left:-8px;top:6px}' +
    '#jvCat .title{font:900 30px ' + F + ';color:#141414;text-align:center;line-height:1.1}#jvCat .sub{font:600 16px ' + F + ';color:#4A4660;text-align:center;min-height:22px}' +
    '#jvCat .prog{width:min(80vw,340px);height:12px;border-radius:99px;background:rgba(255,255,255,.8);overflow:hidden}#jvCat .prog i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#B9A7FF,#F6A8EE);transition:width .5s}' +
    '#jvCat .bot{padding:0 18px 22px;display:flex;flex-direction:column;gap:10px}' +
    '.st-look .cat{animation:jvc-look 2.4s ease-in-out infinite}.st-look .deco{animation:jvc-orbit 2.4s ease-in-out infinite}' +
    '.st-hop .cat{animation:jvc-hop .9s cubic-bezier(.3,.6,.4,1) infinite}.st-hop .deco{animation:jvc-carry .9s cubic-bezier(.3,.6,.4,1) infinite}' +
    '.st-proud .cat{animation:jvc-breath 2s ease-in-out infinite}.st-proud .deco{animation:jvc-bob 1.4s ease-in-out infinite}' +
    '.st-shake .cat{animation:jvc-shake .18s linear infinite}.st-shake .deco{animation:jvc-launch 1.2s ease-in infinite}' +
    '.st-spin .cat{animation:jvc-tilt 1.6s ease-in-out infinite}.st-spin .deco{animation:jvc-paws 1.6s linear infinite}' +
    '.st-jump .cat{animation:jvc-jump .8s cubic-bezier(.3,.7,.4,1) infinite}.st-jump .deco,.st-jump .deco2{animation:jvc-pop 1s ease-in-out infinite}' +
    '.st-sleep .cat{animation:jvc-sleep 3s ease-in-out infinite;filter:saturate(.6) brightness(.95)}.st-sleep .deco{animation:jvc-zz 2.4s ease-in-out infinite}.st-sleep .halo{animation-duration:14s;opacity:.4}' +
    '.st-no .cat{animation:jvc-no .5s ease-in-out infinite}.st-no .halo{background:conic-gradient(#FF8FA8,#FFC2CF,#FF8FA8)}.st-no .deco{animation:jvc-bob .6s ease-in-out infinite}' +
    '@keyframes jvc-rot{to{transform:rotate(360deg)}}@keyframes jvc-look{0%,100%{transform:rotate(0) translateX(0)}25%{transform:rotate(-8deg) translateX(-8px)}75%{transform:rotate(8deg) translateX(8px)}}' +
    '@keyframes jvc-orbit{0%{transform:translate(0,0)}25%{transform:translate(-120px,-150px)}50%{transform:translate(-250px,-20px)}75%{transform:translate(-120px,-200px)}100%{transform:translate(0,0)}}' +
    '@keyframes jvc-hop{0%,100%{transform:translateY(0) scaleY(1)}12%{transform:translateY(0) scaleY(.92) scaleX(1.05)}50%{transform:translateY(-34px)}88%{transform:translateY(0) scaleY(.95)}}' +
    '@keyframes jvc-carry{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-34px) rotate(-12deg)}}@keyframes jvc-breath{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}' +
    '@keyframes jvc-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}@keyframes jvc-shake{0%{transform:translate(0,0) rotate(-1.5deg)}50%{transform:translate(2px,-2px) rotate(1.5deg)}100%{transform:translate(0,0) rotate(-1.5deg)}}' +
    '@keyframes jvc-launch{0%{transform:translate(0,0) rotate(-45deg)}100%{transform:translate(90px,-320px) rotate(-45deg);opacity:0}}@keyframes jvc-tilt{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(10deg)}}' +
    '@keyframes jvc-paws{0%{transform:translate(-260px,10px);opacity:0}20%{opacity:1}100%{transform:translate(20px,10px);opacity:0}}@keyframes jvc-jump{0%,100%{transform:translateY(0) rotate(0)}40%{transform:translateY(-50px) rotate(-6deg)}60%{transform:translateY(-50px) rotate(6deg)}}' +
    '@keyframes jvc-pop{0%,100%{transform:scale(1) translateY(0)}50%{transform:scale(1.3) translateY(-20px)}}@keyframes jvc-sleep{0%,100%{transform:rotate(-14deg) translateY(4px)}50%{transform:rotate(-10deg) translateY(0)}}' +
    '@keyframes jvc-zz{0%{transform:translate(0,0);opacity:0}30%{opacity:1}100%{transform:translate(30px,-90px);opacity:0}}@keyframes jvc-no{0%,100%{transform:translateX(0)}25%{transform:translateX(-10px) rotate(-4deg)}75%{transform:translateX(10px) rotate(4deg)}}</style>';
  function funPaint(j) {
    var k = jobCnt(j), st = funStage(j), S0 = STG[st]; if (st === 'done' || st === 'search' || st === 'free') k = { done: k.total, total: k.total };
    if (!bar.querySelector('#jvCat')) {
      bar.style.borderRadius = '0'; bar.style.boxShadow = 'none'; bar.style.background = '#F6F2FF'; bar.style.overflow = 'hidden';
      bar.innerHTML = FUN_CSS + '<div id="jvCat"><div class="top"><span class="badge">🐾 Kitty Care</span><span class="cnt" id="jvcCnt"></span><button type="button" class="hide" data-jv="kHide" aria-label="Hide">⌄</button></div>' +
        '<div class="mid"><div class="stage" id="jvcStage"><div class="halo"></div><div class="cat">🐱</div><span class="deco" id="jvcDeco"></span><span class="deco2" id="jvcDeco2"></span></div><div class="title" id="jvcTitle"></div><div class="sub" id="jvcSub"></div><div class="prog" id="jvcProg"><i></i></div></div>' +
        '<div class="bot" id="jvcBtns"></div></div>';
    }
    var root = bar.querySelector('#jvCat'), cls = 'st-' + S0.an;
    if (root.getAttribute('data-st') !== st) {
      root.setAttribute('data-st', st); root.className = cls; root.style.background = 'linear-gradient(170deg,' + S0.bg + ')';
      bar.querySelector('#jvcDeco').textContent = S0.d; bar.querySelector('#jvcDeco2').textContent = st === 'done' || st === 'free' ? '✨' : st === 'fill' ? '🍪' : st === 'count' ? '🧶' : '';
    }
    var set = function (id, v) { var el = bar.querySelector(id); if (el && el.textContent !== v) el.textContent = v; };
    var title = st === 'launch' ? 'Ready… set…' : S0.t;
    set('#jvcTitle', title); set('#jvcSub', funLine(j)); set('#jvcCnt', '');
    var pr = bar.querySelector('#jvcProg i'), pw = (k.total ? Math.round(k.done / k.total * 100) : 0) + '%'; if (pr.style.width !== pw) pr.style.width = pw;
    var peek = btn('kPeek', '🔒 Peek', ''), bed = btn('cancel', 'Bedtime', 'link'), b = '';
    if (st === 'confirm') b = '<div style="display:flex;flex-direction:column;gap:8px">' + btn('cancelKeep', 'Yes, bedtime', 'warn') + btn('noCancel', 'Keep playing', 'main') + '</div>';
    else if (st === 'launch') b = row2(btn('autoStop', 'Not now', 'warn'), peek);
    else if (st === 'ready') b = row2(ui.lastAllOk ? btn('funSubmit', '🧶 Play!', 'main') : btn('kPeek', '🔒 Peek', 'main'), bed);
    else if (st === 'error' || st === 'dup') b = row2(btn('kPeek', '🔒 Peek', 'main'), bed);
    else if (st === 'paused') b = row2(btn('resume', 'Wake up', 'main'), peek + bed);
    else if (st === 'free') b = row2(btn('kDoor', '🔒 Close the door', 'main'), peek);
    else if (st === 'done') b = row2(peek, '');
    else if (st === 'login') b = row2(peek, '');
    else b = row2(btn('pause', 'Nap', ''), peek + bed);
    b += '<div style="display:flex;justify-content:center">' + chip('kOff', '🐾 Kitty mode', true) + '</div>';
    var bb = bar.querySelector('#jvcBtns'); if (bb.getAttribute('data-h') !== b) { bb.setAttribute('data-h', b); bb.innerHTML = b; }
  }
  function kState(j) {
    var k = jobCnt(j), st = funStage(j), S0 = STG[st]; if (st === 'done' || st === 'search' || st === 'free') k = { done: k.total, total: k.total };
    var title = st === 'launch' ? 'Ready… set…' : S0.t;
    var sub = funLine(j), P = ['kPeek', '🔒 Peek', ''], BED = ['cancel', 'Bedtime', 'link'], rows;
    if (ui.kErr && ui.errMsg && st !== 'confirm') { st = 'error'; title = 'Kitty needs your attention'; sub = 'Peek with your fingerprint to see what happened'; rows = [[['kPeek', '🔒 Peek', 'main'], ['kErrLater', 'Later', '']]]; }
    else if (st === 'confirm') rows = [[['cancelKeep', 'Yes, bedtime', 'warn']], [['noCancel', 'Keep playing', 'main']]];
    else if (st === 'launch') rows = [[['autoStop', 'Not now', 'warn'], P]];
    else if (st === 'ready') rows = [[ui.lastAllOk ? ['funSubmit', '🧶 Play!', 'main'] : ['kPeek', '🔒 Peek', 'main'], BED]];
    else if (st === 'error' || st === 'dup') rows = [[['kPeek', '🔒 Peek', 'main'], BED]];
    else if (st === 'paused') rows = [[['resume', 'Wake up', 'main'], P, BED]];
    else if (st === 'free') rows = [[['kDoor', '🔒 Close the door', 'main'], P]];
    else if (st === 'done' || st === 'login') rows = [[P]];
    else rows = [[['pause', 'Nap', ''], P, BED]];
    return { st: st, title: title, sub: sub, cnt: '', fd: k.done, ft: k.total, prog: k.total ? k.done / k.total : 0, rows: rows, chip: st !== 'confirm' };
  }
  var kShown = true, lastK = '';
  function kSend(o) { var t = o ? JSON.stringify(o) : ''; if (t === lastK) return; lastK = t; kShown = !!o; try { B.kitty(t); } catch (e) {} }
  J.tap = function (id) { var b = document.createElement('button'); b.setAttribute('data-jv', String(id)); b.style.display = 'none'; bar.appendChild(b); try { b.click(); } catch (e) {} b.remove(); };
  var funScratch = document.createElement('div');
  setInterval(function () { var j = job(); if (funOn(j)) paint(); }, 1000);
  function paintInner() {
    var j = job(); notifyProgress(j);
    if (funOn(j)) { var keep = bar; bar = funScratch; try { paintInner2(); } catch (e) {} bar = keep;
      if (B.kitty) { kSend(kState(j)); if (bar.style.visibility !== 'hidden') bar.style.visibility = 'hidden'; return; }
      funPaint(j); return; }
    if (B.kitty && (kShown || lastK)) { lastK = 'x'; kSend(null); }
    if (bar.style.visibility === 'hidden') bar.style.visibility = '';
    if (bar.querySelector('#jvCat')) { bar.innerHTML = ''; bar.style.overflow = ''; }
    paintInner2();
  }
  // ---------- automatic live stock (manager login) ----------
  var AS = (function () { try { var x = JSON.parse(localStorage.getItem('jvAS') || 'null'); return x && AUTO && x.run === AUTO.run ? x : { run: AUTO ? AUTO.run : 0, step: 'start' }; } catch (e) { return { run: 0, step: 'start' }; } })();
  function asSave() { try { localStorage.setItem('jvAS', JSON.stringify(AS)); } catch (e) {} }
  var ASTEPS = [['login', 'Log in (manager ID)'], ['store', 'Store'], ['fy', 'Financial year']].concat(AUTO && AUTO.nlz ? [['nlz', 'Closing greater than zero']] : []).concat([['show', 'Show report'], ['loaded', 'Report fully loaded'], ['export', 'Export to Excel'], ['download', 'Bring the file to the app']]);
  function stepIdx(k) { for (var i = 0; i < ASTEPS.length; i++) if (ASTEPS[i][0] === k) return i; return -1; }
  function autoPanel() {
    var cur = AS.err ? stepIdx(AS.step) : stepIdx(AS.step);
    var rows = ASTEPS.map(function (st, i) {
      var state = AS.err && i === cur ? 'err' : i < cur ? 'ok' : i === cur ? 'now' : 'next';
      var dot = state === 'ok' ? '<span style="width:28px;height:28px;border-radius:50%;background:' + C.ok + ';display:flex;align-items:center;justify-content:center">' + ic('ok', 14, '#fff') + '</span>' : state === 'now' ? '<span style="width:28px;height:28px;border-radius:50%;background:' + C.ink + ';display:flex;align-items:center;justify-content:center"><i style="width:10px;height:10px;border-radius:50%;background:' + C.lav + ';animation:jvp 1s ease-in-out infinite"></i></span>' : state === 'err' ? '<span style="width:28px;height:28px;border-radius:50%;background:' + C.noInk + ';display:flex;align-items:center;justify-content:center">' + ic('no', 14, '#fff') + '</span>' : '<span style="width:28px;height:28px;border-radius:50%;background:#EEECF3"></span>';
      var val = st[0] === 'store' ? AUTO.store : st[0] === 'fy' ? AUTO.fy : st[0] === 'nlz' ? (i < cur ? 'ticked' : '') : st[0] === 'loaded' && AS.rows ? AS.rows + ' rows' : '';
      return '<div style="display:flex;align-items:center;gap:12px;padding:9px 0;' + (i < ASTEPS.length - 1 ? 'border-bottom:1px solid ' + C.line : '') + '">' + dot + '<b style="flex:1;font:' + (state === 'now' ? 800 : 600) + ' 15px ' + F + ';color:' + (state === 'next' ? C.faint : C.ink) + '">' + st[1] + '</b><span style="font:600 13px ' + F + ';color:' + C.mute + '">' + esc(val) + '</span></div>';
    }).join('');
    var msg = AS.err ? statusCard('no', 'Stopped', AS.err) : statusCard('run', AS.note || 'Working…', (AUTO.erp ? 'ERP Variance · ' : 'Live stock update · ') + AUTO.store + ' · ' + AUTO.fy + (AUTO.nlz ? ' · Closing > 0 ✓' : '')) + (AUTO.erp ? '<div style="padding:10px 14px;border-radius:16px;background:#FFF4DE;color:#7A4B00;font:600 13.5px ' + F + '">' + (AUTO.erp === 'hs' ? 'Then: the Issue screen check' : 'Next: <b>Hospitality Store</b> (same steps), then the Issue screen') + '</div>' : '');
    return hero(AUTO.erp ? 'ERP Variance · step 1 of 2 · stock report' : 'Live stock · auto update', 'Manager CUIMS', null) + wrap(msg + '<div style="background:' + C.soft + ';border-radius:20px;padding:4px 14px">' + rows + '</div>' +
      ((AS.step === 'loaded' || AS.step === 'export' || AS.err) && AS.step !== 'download' ? '<div style="margin-top:2px">' + btn('asForce', 'Report is loaded · Download Excel now', 'main') + '</div>' : '') +
      row2(AS.err ? btn('asRetry', 'Try again', '') : '', btn('asStop', AS.err ? 'Close' : 'Stop', AS.err ? '' : 'link')) + '<style>@keyframes jvp{50%{transform:scale(.5);opacity:.5}}</style>' + credit());
  }
  function vis(x) { return x && x.offsetParent !== null; }
  function setSel(sel, re) { for (var i = 0; i < sel.options.length; i++) if (re.test(sel.options[i].text.trim())) { if (sel.selectedIndex !== i) { sel.selectedIndex = i; fire(sel, 'change'); return 'changed'; } return 'ok'; } return 'missing'; }
  function busyNow() {
    var aw = [].slice.call(document.querySelectorAll('[id$="AsyncWait"],[id*="AsyncWait_Wait"],[id*="AsyncWait"]')).some(function (x) { var cs = getComputedStyle(x); return x.offsetParent !== null && cs.display !== 'none' && cs.visibility !== 'hidden'; });
    var prm = false; try { prm = !!(window.Sys && Sys.WebForms && Sys.WebForms.PageRequestManager.getInstance().get_isInAsyncPostBack()); } catch (e) {}
    return aw || prm;
  }
  // rows of the report table (works with or without item codes)
  function reportRows() {
    var hd = [].slice.call(document.querySelectorAll('td,div,th')).filter(function (x) { return x.children.length === 0 && /^(UOM|Item Name|Closing( Qty| Stock)?|Unit)$/i.test((x.textContent || '').trim()); })[0];
    if (!hd) return 0;
    var tb = hd.closest('table'); while (tb && tb.parentElement && tb.parentElement.closest('table') && tb.querySelectorAll('tr').length < 3) tb = tb.parentElement.closest('table');
    if (!tb) return 0;
    return [].slice.call(tb.querySelectorAll('tr')).filter(function (tr) { var c = [].slice.call(tr.children).filter(function (td) { return (td.textContent || '').trim() !== ''; }); return c.length >= 3 && c.some(function (td) { return /^-?[\d,]+(\.\d+)?$/.test((td.textContent || '').trim()); }); }).length;
  }
  function saveBtn() {
    return [].slice.call(document.querySelectorAll('a,input,img,div,span,button')).filter(function (x) { return vis(x) && /export|save/i.test((x.title || '') + ' ' + (x.alt || '') + ' ' + (x.id || '') + ' ' + (x.getAttribute && x.getAttribute('aria-label') || '')) && !/menu/i.test(x.id || ''); })[0] || null;
  }
  function exportMenuFirst() {
    var items = [].slice.call(document.querySelectorAll('[role="menuitem"],a,div,span,li')).filter(function (x) { return vis(x) && x.children.length <= 1 && /^(excel|word|pdf|csv|xml|tiff|mhtml|powerpoint)/i.test((x.textContent || '').trim()); });
    if (!items.length) return null;
    return items.filter(function (x) { return /^excel/i.test((x.textContent || '').trim()); })[0] || items[0];
  }
  function doExport() {
    try { if (window.Sys && Sys.Application && Sys.Application.getComponents) { var cs = Sys.Application.getComponents(); for (var i = 0; i < cs.length; i++) if (typeof cs[i].exportReport === 'function') { try { cs[i].exportReport('EXCELOPENXML'); } catch (e) { cs[i].exportReport('EXCEL'); } return 'api'; } } } catch (e) {}
    var m = exportMenuFirst(); if (m) { m.click(); return 'menu'; }
    var fl = saveBtn(); if (fl) { fl.click(); return 'opened'; }
    return '';
  }
  // CUIMS "Redirection · Select Store · GO" popup after login: keep the chosen store and press GO
  var redirAt = 0;
  function redirPop() {
    var hd = [].slice.call(document.querySelectorAll('h1,h2,h3,h4,h5,h6,span,div,label,b,strong,p')).filter(function (x) { return vis(x) && x.children.length <= 2 && /^\s*Redirection\s*[×✕xX]?\s*$/.test(x.textContent || ''); })[0];
    if (!hd) return null;
    var box = hd, go = null, sel = null;
    for (var i = 0; i < 8 && box; i++) { box = box.parentElement; if (!box) break; sel = box.querySelector('select'); go = [].slice.call(box.querySelectorAll('input[type="submit"],input[type="button"],button,a')).filter(function (x) { return vis(x) && /^\s*go\s*$/i.test(x.value || x.textContent || ''); })[0]; if (go) break; }
    return go ? { box: box, sel: sel, go: go } : null;
  }
  function redirGo() {
    var r = redirPop(); if (!r) return false;
    if (Date.now() - redirAt < 5000) return true;
    redirAt = Date.now();
    try { localStorage.setItem('jvRedirUrl_' + WHO, location.href); sessionStorage.setItem('jvAfterGo', String(Date.now())); } catch (e) {}
    try { if (r.sel && r.sel.selectedIndex < 0 && r.sel.options.length) { r.sel.selectedIndex = 0; fire(r.sel, 'change'); } } catch (e) {}
    try { var jj = job(); if (jj) { log(jj, 'Store popup: pressed GO' + (r.sel && r.sel.options[r.sel.selectedIndex] ? ' (' + r.sel.options[r.sel.selectedIndex].text.trim() + ')' : '')); save(jj); } } catch (e) {}
    setTimeout(function () { try { r.go.click(); } catch (e) {} }, 350);
    return true;
  }
  // auto OK: small info popups (bootstrap / sweetalert) that sometimes appear. Never presses Delete/Submit/Cancel.
  var okAt = 0;
  function autoOk() {
    if (Date.now() - okAt < 2500) return false;
    var boxes = [].slice.call(document.querySelectorAll('.modal.show,.modal.in,.modal[style*="block"],.swal2-popup,.sweet-alert,.ui-dialog,[role="dialog"],[role="alertdialog"]')).filter(vis);
    for (var i = 0; i < boxes.length; i++) {
      var bx = boxes[i]; if (/redirection/i.test(bx.textContent || '')) continue;
      if (/delete|remove|cancel the|are you sure|submit/i.test(bx.textContent || '')) continue;
      var ok = [].slice.call(bx.querySelectorAll('button,input[type="button"],input[type="submit"],a')).filter(function (x) { return vis(x) && /^\s*ok(ay)?\s*$/i.test(x.value || x.textContent || ''); })[0];
      if (ok) { okAt = Date.now(); setTimeout(function () { try { ok.click(); } catch (e) {} }, 300); return true; }
    }
    return false;
  }
  // CUIMS crash page when no store is picked yet (Session StoreId): go back to the store popup
  function storeCrash() { var t = document.body ? document.body.innerText || '' : ''; return /Server Error in/i.test(t) && /StoreId|Object reference not set/i.test(t); }
  function storeCrashFix() {
    var n = 0; try { n = +(sessionStorage.getItem('jvCrashN') || 0); } catch (e) {}
    if (n >= 3) return 'stuck';
    try { sessionStorage.setItem('jvCrashN', String(n + 1)); } catch (e) {}
    var back = ''; try { back = localStorage.getItem('jvRedirUrl_' + WHO) || ''; } catch (e) {}
    setTimeout(function () { if (back && back.split('?')[0] !== location.href.split('?')[0]) location.href = back; else if (history.length > 1) history.back(); else location.href = location.origin + '/'; }, 600);
    return 'fixing';
  }
  function nlzBox() {
    var bx = [].slice.call(document.querySelectorAll('input[type="checkbox"]')).filter(vis);
    for (var i = 0; i < bx.length; i++) { var b = bx[i], t = (b.id ? ((document.querySelector('label[for="' + b.id + '"]') || {}).textContent || '') : '') + ' ' + ((b.parentElement || {}).textContent || '') + ' ' + ((b.nextSibling || {}).textContent || '') + ' ' + (b.id || '') + ' ' + (b.name || '');
      if (/greater\s*th[ae]n\s*zero|closing\s*greater|less\s*th[ae]n\s*zero|lessthanzero|greaterthanzero|nlz|LessZero|NotLess|GreaterZero/i.test(t)) return b; }
    return null;
  }
  function asStep() {
    if (!AUTO) return;
    if (storeCrash()) { var sc = storeCrashFix(); AS.note = sc === 'stuck' ? 'CUIMS needs a store picked' : 'CUIMS needs a store first · going back to the store popup'; if (sc === 'stuck') AS.err = 'CUIMS keeps asking for a store. Log in on Manager CUIMS once, press GO on the store popup, then Try again.'; asSave(); paint(); return; }
    autoOk();
    if (redirGo()) { AS.note = 'Store popup · pressing GO'; asSave(); paint(); return; }
    if (AS.err || AS.step === 'download') { paint(); return; }
    var now = Date.now();
    if (isLogin) { AS.step = 'login'; AS.note = 'Logging in with your saved manager ID'; asSave(); paint(); return; }
    if (AS.step === 'start' || AS.step === 'login') { AS.step = 'store'; AS.t0 = now; }
    if (AS.t0 && now - AS.t0 > 600000) { AS.err = 'This took longer than 10 minutes. Check the page, then Try again.'; asSave(); paint(); return; }
    var sels = [].slice.call(document.querySelectorAll('select')).filter(vis);
    var storeSel = sels.filter(function (x) { return [].some.call(x.options, function (o) { return /store/i.test(o.text) || new RegExp(AUTO.store, 'i').test(o.text); }); })[0];
    if (AS.step === 'store') {
      if (!storeSel) { AS.note = 'Waiting for the Store box'; asSave(); paint(); return; }
      var r = setSel(storeSel, new RegExp('^' + AUTO.store.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i'));
      if (r === 'missing') { AS.err = '"' + AUTO.store + '" is not in the Store list.'; asSave(); paint(); return; }
      AS.note = 'Store: ' + AUTO.store; if (r === 'ok') { AS.step = 'fy'; AS.fyAt = now; } asSave(); paint(); return;
    }
    if (AS.step === 'fy') {
      var fyEl = [].slice.call(document.querySelectorAll('select,input[type="text"],input:not([type])')).filter(function (x) { return vis(x) && x !== storeSel && /fin|year|fy|session/i.test((x.id || '') + (x.name || '')); })[0];
      if (!fyEl) { if (now - (AS.fyAt || now) > 6000) { AS.step = 'show'; } AS.note = 'Looking for the Financial Year box'; asSave(); paint(); return; }
      if (fyEl.tagName === 'SELECT') { var r2 = setSel(fyEl, new RegExp(AUTO.fy.replace('-', '\\s*-\\s*'))); if (r2 === 'missing') { AS.err = 'Financial year ' + AUTO.fy + ' is not in the list.'; asSave(); paint(); return; } if (r2 === 'changed') { asSave(); return; } }
      else if (fyEl.value.trim() !== AUTO.fy) { try { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(fyEl, AUTO.fy); } catch (e) { fyEl.value = AUTO.fy; } fire(fyEl, 'input'); fire(fyEl, 'change'); }
      AS.step = AUTO.nlz ? 'nlz' : 'show'; AS.nlzAt = now; AS.note = 'Financial year ' + AUTO.fy; asSave(); paint(); return;
    }
    if (AS.step === 'nlz') {
      var nb = nlzBox();
      if (!nb) { if (now - (AS.nlzAt || now) > 8000) { AS.err = 'The "Closing Greater Then ZERO" tick box was not found on this report.'; } else AS.note = 'Looking for "Closing Greater Then ZERO"'; asSave(); paint(); return; }
      if (!nb.checked) { if (!AS.nlzClick || now - AS.nlzClick > 3000) { AS.nlzClick = now; nb.click(); } AS.note = 'Ticking "Closing Greater Then ZERO"'; asSave(); paint(); return; }
      AS.step = 'show'; AS.note = 'Closing greater than zero ✓'; asSave(); paint(); return;
    }
    if (AS.step === 'show') {
      var sb = [].slice.call(document.querySelectorAll('input[type="submit"],input[type="button"],button,a')).filter(function (x) { return vis(x) && /^\s*show\s*$/i.test(x.value || x.textContent || ''); })[0];
      if (!sb) { AS.note = 'Waiting for the SHOW button'; asSave(); paint(); return; }
      AS.step = 'loaded'; AS.showAt = now; AS.note = 'Loading the stock report'; asSave(); paint(); sb.click(); return;
    }
    if (AS.step === 'loaded') {
      var bz = busyNow(), rows = bz ? 0 : reportRows(), sb2 = saveBtn(), sbOff = sb2 && (sb2.disabled || /disabled/i.test(sb2.className || '') || sb2.getAttribute('aria-disabled') === 'true');
      var sig = bz ? '' : String((document.body.innerText || '').length) + ':' + document.querySelectorAll('tr').length;
      if (sig && sig !== AS.sig) { AS.sig = sig; AS.sigAt = now; }
      var quiet = !bz && AS.sigAt && now - AS.sigAt > 6000 && now - AS.showAt > 10000;
      if (quiet && (!rows || sbOff)) { AS.step = 'export'; AS.expAt = 0; AS.expTries = 0; AS.note = 'Report looks fully loaded'; asSave(); }
      else if (!rows || sbOff) { AS.stableAt = 0; AS.lastRows = rows; AS.note = rows ? 'Report loading · ' + rows + ' rows so far' : 'Waiting for the portal to load the report'; if (now - AS.showAt > 420000) AS.err = 'The report did not load in 7 minutes. Check the page, then Try again.'; asSave(); paint(); return; }
      if (AS.step !== 'loaded') { paint(); return; }
      if (rows !== AS.lastRows || !AS.stableAt) { AS.lastRows = rows; AS.rows = rows; AS.stableAt = now; AS.note = 'Report loading · ' + rows + ' rows'; asSave(); paint(); return; }
      if (now - AS.stableAt < 4000) { AS.note = 'Report fetched · ' + rows + ' rows · checking it is complete'; asSave(); paint(); return; }
      AS.step = 'export'; AS.expAt = 0; AS.expTries = 0; AS.note = 'Report fully loaded · ' + rows + ' rows'; asSave();
    }
    if (AS.step === 'export') {
      if (AS.menuAt && now - AS.menuAt < 8000) { var mi = exportMenuFirst(); if (mi) { AS.menuAt = 0; AS.expAt = now; AS.note = 'Excel chosen · downloading'; asSave(); paint(); mi.click(); return; } AS.note = 'Opening the save menu'; paint(); return; }
      if (AS.expAt && now - AS.expAt < 30000) { AS.note = 'Downloading Excel'; paint(); return; }
      if ((AS.expTries || 0) >= 3) { AS.err = 'Excel download did not start. Tap the floppy (save) → Excel yourself, or Try again.'; asSave(); paint(); return; }
      AS.expTries = (AS.expTries || 0) + 1; AS.note = 'Tapping save → Excel'; asSave(); paint();
      var how = doExport();
      if (how === 'opened') { AS.menuAt = now; } else if (how) { AS.expAt = now; } else { AS.expAt = now - 25000; }
      asSave(); return;
    }
  }
  if (WHO === 'mgr') {
    var nativeOpen = window.open;
    window.open = function (u) { try { if (AUTO && u && /Format=|OpType=Export|Export/i.test(String(u))) { var a = document.createElement('a'); a.href = u; B.fetchStockUrl && B.fetchStockUrl(a.href); return null; } } catch (e) {} return nativeOpen.apply(window, arguments); };
  }
  J.autoMsg = function (k, m) { if (!AUTO) return; if (k === 'download') { AS.step = 'download'; AS.note = 'Bringing the Excel file to the app'; } else if (k === 'fail') { AS.err = 'Download failed: ' + (m || ''); } asSave(); paint(); };
  function verifyPanel(j) {
    var n = (j.targets || []).length, d = Math.min(j.idx || 0, n), cur = (j.targets || [])[d];
    var h = hero(j.paused ? 'Verify · paused' : 'Verify on CUIMS · read only', j.title || 'Checking entries', j, j.paused ? '#FFB648' : C.ink);
    var msg = j.phase === 'done' ? statusCard('ok', 'Finished', 'Opening the report in the app')
      : j.paused ? statusCard('warn', 'Paused', j.pauseMsg && j.pauseMsg !== 'by you' ? j.pauseMsg : 'Tap Resume to continue')
      : statusCard('run', cur ? 'Checking ' + (cur.serial ? 'Serial ' + cur.serial : 'Slip ' + cur.slip) : (j.day && !j.dayDone ? 'Listing all of ' + j.day.label : 'Working'), 'Nothing is changed on CUIMS');
    var from = Math.max(0, Math.min(d - 2, n - 6)), L = (j.targets || []).slice(from, from + 6);
    var rows = L.map(function (t) { var r = (j.res || {})[t.key]; var st = r ? (r.found ? ['Read', C.okInk, C.okBg] : ['Not found', C.noInk, C.noBg]) : t === cur ? (j.paused ? ['Paused', '#7A4B00', '#FFE7C2'] : ['Now', '#fff', C.ink]) : ['Waiting', C.mute, '#EEECF3'];
      return '<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid ' + C.line + '"><span style="flex:1;min-width:0"><b style="display:block;font:700 14.5px ' + F + ';color:' + C.ink + '">' + esc(t.serial ? 'Serial ' + t.serial : 'Slip ' + t.slip) + '</b>' + (t.slip && t.serial ? '<span style="font:500 12px ' + F + ';color:' + C.mute + '">Slip ' + esc(t.slip) + (t.extra ? ' · not in app' : '') + '</span>' : (t.extra ? '<span style="font:500 12px ' + F + ';color:' + C.mute + '">not in app</span>' : '')) + '</span><span style="font:700 12px ' + F + ';color:' + st[1] + ';background:' + st[2] + ';border-radius:99px;padding:4px 11px;flex-shrink:0">' + st[0] + '</span></div>'; }).join('');
    var head = '<div style="display:flex;justify-content:space-between;align-items:center;margin:2px 2px 0"><b style="font:800 12px ' + F + ';letter-spacing:.06em;color:' + C.mute + ';text-transform:uppercase">Serials</b><span style="font:700 12px ' + F + ';color:' + C.mute + '">' + d + ' of ' + n + ' read</span></div>';
    var btns = j.phase === 'done' ? '' : row2(j.paused ? btn('resume', 'Resume', 'main') : btn('pause', 'Pause', ''), btn('cancel', 'Stop', 'link'));
    return h + wrap(msg + head + '<div style="background:' + C.soft + ';border-radius:20px;padding:2px 16px">' + rows + '</div>' + btns + chips(j) + credit());
  }
  function namesPanel(j) { var n = (j.codes || []).length, d = Math.min(j.idx || 0, n);
    return hero('Receiver names · read only', j.title || 'Checking names', j, C.ink) + wrap(statusCard('run', d < n ? 'Checking ' + (/^E/i.test(j.codes[d]) ? j.codes[d] : 'GA' + j.codes[d]) : 'Finished', d + ' of ' + n + ' codes · nothing is selected or saved on CUIMS') +
      '<div style="background:' + C.soft + ';border-radius:20px;padding:2px 16px">' + (j.codes || []).slice(Math.max(0, d - 3), d + 3).map(function (c) { var nm = (j.names || {})[c], miss = (j.missing || []).indexOf(c) >= 0; return '<div style="display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid ' + C.line + '"><b style="font:700 14px ' + F + '">' + esc(/^E/i.test(c) ? c : 'GA' + c) + '</b><span style="font:600 13px ' + F + ';color:' + (nm ? C.okInk : miss ? C.noInk : C.mute) + '">' + esc(nm || (miss ? 'not in list' : 'waiting')) + '</span></div>'; }).join('') + '</div>' + row2('', btn('cancel', 'Stop', 'link')) + credit()); }
  function erpSetupCard() { var dt = $('ContentPlaceHolder1_ddldoctype'), dep = $('ContentPlaceHolder1_rblIssue_1'), ity = $('ddlIssueType') || $('ContentPlaceHolder1_ddlIssueType'), cb = $('txtFinalCode');
    var st = [['Transaction Type = Issue', !!dt && dt.value === 'Issue'], ['Issue To = Department', !!dep && dep.checked], ['Issue Type = Offline', !!ity && ity.value === 'Offline'], ['Code and Stock boxes ready', !!cb]];
    st = st.map(function (x, i) { return [x[0], x[1] && st.slice(0, i).every(function (y) { return y[1]; })]; });
    return '<div style="background:' + C.soft + ';border-radius:20px;padding:2px 16px">' + st.map(function (x, i) { var now = !x[1] && st.slice(0, i).every(function (y) { return y[1]; });
      return '<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid ' + C.line + '"><span style="width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;' + (x[1] ? 'background:' + C.ok + '">' + ic('ok', 12, '#fff') : now ? 'background:' + C.ink + ';box-shadow:0 0 0 4px rgba(20,20,20,.12)">' : 'border:2px solid #D8D5E2">') + '</span><b style="font:' + (x[1] || now ? 700 : 600) + ' 14px ' + F + ';color:' + (x[1] || now ? C.ink : C.mute) + '">' + x[0] + '</b></div>'; }).join('') + '</div>'; }
  function erpSteps(j) { var st = (j.es && j.es.n === j.codes[j.idx || 0]) ? j.es.st : 'paste', ord = { paste: 0, read: 2, clear: 3 }, k = ord[st] || 0;
    var L = [['Paste name', 0], ['Click outside', 1], ['Read Stock', 2], ['CLEAR', 3]];
    return '<div style="display:flex;gap:6px">' + L.map(function (x) { var done = x[1] < k, now = x[1] === k || (k === 2 && x[1] === 2);
      return '<span style="flex:1;text-align:center;padding:8px 4px;border-radius:14px;font:700 12px ' + F + ';' + (done ? 'background:#E3F5EA;color:#1F7A47' : now ? 'background:' + C.ink + ';color:#fff' : 'background:' + C.soft + ';color:' + C.mute) + '">' + (done ? '✓ ' : '') + x[0] + '</span>'; }).join('') + '</div>'; }
  function erpPanel(j) { if (!j.ready && active(j)) return hero('ERP Variance · step 3 of 3', 'Issue screen stock', null, C.ink) + wrap(statusCard('run', 'Setting up the Issue screen', 'Issue · Department · Offline, then the Code box appears') + erpSetupCard() + row2(btn(j.paused ? 'resume' : 'pause', j.paused ? 'Resume' : 'Pause', ''), btn('cancel', 'Stop', 'link')) + credit());
    var n = (j.codes || []).length, d = Math.min(j.idx || 0, n), all = (j.total || n), bef = j.before || 0, R = j.res || {}, nf = 0; for (var k in R) if (R[k].nf) nf++;
    var pct = all ? Math.round((bef + d) / all * 100) : 0;
    return hero('ERP Variance · step 3 of 3', 'Issue screen stock', null, C.ink) + wrap(statusCard('run', d < n ? j.codes[d] : 'Finished', (bef + d) + ' of ' + all + ' articles · never taps ADD' + (nf ? ' · ' + nf + ' not found' : '')) +
      (j.byName && d < n ? erpSteps(j) : '') + '<div style="height:10px;border-radius:99px;background:' + C.soft + ';overflow:hidden"><i style="display:block;height:100%;width:' + pct + '%;border-radius:99px;background:linear-gradient(90deg,#B9A7FF,#F6A8EE,#FFC48A)"></i></div>' +
      '<div style="background:' + C.soft + ';border-radius:20px;padding:2px 16px">' + (j.codes || []).slice(Math.max(0, d - 3), d + 2).map(function (c) { var x = R[c]; return '<div style="display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid ' + C.line + '"><b style="font:700 14px ' + F + '">' + esc(c) + '</b><span style="font:600 13px ' + F + ';color:' + (x ? (x.nf ? C.noInk : C.okInk) : C.mute) + '">' + esc(x ? (x.nf ? 'not found' : 'Stock ' + x.s) : c === j.codes[d] ? 'reading…' : 'waiting') + '</span></div>'; }).join('') + '</div>' +
      row2(btn(j.paused ? 'resume' : 'pause', j.paused ? 'Resume' : 'Pause', ''), btn('cancel', 'Stop', 'link')) + credit()); }
  function paintInner2() {
    var jv = job();
    if (jv && jv.kind === 'erp' && active(jv) && !mini) { bar.style.borderRadius = '30px'; bar.style.background = '#fff'; bar.style.boxShadow = '0 24px 60px rgba(30,20,70,.28)'; bar.innerHTML = erpPanel(jv); return; }
    if (jv && jv.kind === 'names' && active(jv) && !mini) { bar.style.borderRadius = '30px'; bar.style.background = '#fff'; bar.style.boxShadow = '0 24px 60px rgba(30,20,70,.28)'; bar.innerHTML = namesPanel(jv); return; } if (jv && jv.kind === 'verify' && active(jv) && !mini) {
      bar.style.borderRadius = '30px'; bar.style.boxShadow = '0 24px 60px rgba(30,20,70,.28),0 0 0 1px rgba(20,20,20,.04)'; bar.style.background = '#fff';
      if (ui.confirmCancel) { bar.innerHTML = hero('Stop verifying?', jv.title || '', jv, C.ink) + wrap(statusCard('no', 'Stop the check now?', 'Serials read so far are not saved as a report. Nothing on CUIMS was changed.') + '<div style="display:flex;flex-direction:column;gap:8px">' + btn('cancelKeep', 'Yes, stop', 'warn') + btn('noCancel', 'Keep checking', 'main') + '</div>'); return; }
      bar.innerHTML = verifyPanel(jv); return; }
    var j = job();
    if (mini) {
      var k0 = j && j.items ? cnt(j) : { done: 0, total: 0 };
      if (j && j.kind === 'verify' && active(j)) k0 = { done: Math.min(j.idx || 0, (j.targets || []).length), total: (j.targets || []).length };
      var t1 = WHO === 'mgr' ? 'Manager CUIMS' : !active(j) ? 'JV StoreOps' : j.kind === 'verify' ? 'Verify · ' + k0.done + '/' + k0.total : j.kind === 'erp' ? 'ERP Variance · ' + ((j.before || 0) + k0.done) + '/' + (j.total || k0.total) : reqOf(j) + ' · ' + k0.done + '/' + k0.total;
      var kSpy = WHO !== 'mgr' && (spyHold() || (j && j.fun && active(j))); if (kSpy) { t1 = '🐾 Kitty Care'; }
      var t2 = WHO === 'mgr' ? 'Live stock' : kSpy ? (j && active(j) ? (j.paused ? 'Kitty is napping' : 'Kitty is eating') : 'Kitty is free') : !active(j) ? (isLogin ? 'Log in' : 'Ready') : j.kind === 'verify' || j.kind === 'erp' ? (j.paused ? 'Paused' : 'Read only') + ' · ' + (j.kind === 'erp' ? 'reading Stock, never ADD' : j.title) : (j.paused ? 'Paused' : j.phase === 'await' ? 'Ready to submit' : j.phase === 'capture' ? 'Finding Serial' : 'Filling') + ' · ' + j.store;
      bar.innerHTML = '<button type="button" data-jv="expand" aria-label="Show panel" style="display:flex;align-items:center;gap:10px;height:58px;border-radius:99px;background:' + C.ink + ';color:#fff;border:0;padding:0 16px 0 7px;cursor:pointer;box-shadow:0 14px 30px rgba(20,20,20,.3);text-align:left"><img src="' + LOGO + '" alt="" style="width:44px;height:44px;border-radius:50%"><span><b style="display:block;font:800 15px ' + F + '">' + esc(t1) + '</b><span style="display:block;font:500 12px ' + F + ';color:#B9B6C6;max-width:200px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(t2) + '</span></span>' + ic('up', 18, '#fff') + '</button>';
      bar.style.borderRadius = '999px'; bar.style.boxShadow = 'none'; bar.style.background = 'transparent'; return;
    }
    bar.style.borderRadius = '30px'; bar.style.boxShadow = '0 24px 60px rgba(30,20,70,.28),0 0 0 1px rgba(20,20,20,.04)'; bar.style.background = '#fff';
    var h = '';
    if (WHO === 'mgr' && AUTO) { bar.innerHTML = autoPanel(); return; }
    if (WHO === 'mgr') { bar.innerHTML = hero('Manager CUIMS', 'Live stock report', null) + wrap(statusCard('run', 'Separate manager login', 'Download the Item Stock Statement, then upload it in the app.') + row2(btn('app', 'Back to app', 'main')) + credit()); return; }
    if (!active(j)) {
      var body0 = j && j.phase === 'done' ? statusCard('ok', 'Saved ' + j.slip, 'Serial ' + (j.serial || '') + ' · ' + j.store) : statusCard('run', isLogin ? 'Please log in' : 'No entry running', isLogin ? 'The app fills your saved login and opens your page.' : 'Start one from the app.');
      bar.innerHTML = hero('JV StoreOps', isLogin ? 'Log in to CUIMS' : 'Ready', null) + wrap(body0 + row2(btn('app', 'Back to app', 'main')) + credit()); return;
    }
    var k = cnt(j), cur = curItem(j);
    if (ui.confirmCancel) {
      bar.innerHTML = hero('Cancel entry?', j.store, j, C.ink) + wrap(statusCard('no', 'Cancel ' + j.slip + '?', 'Nothing has been submitted yet.') + '<div style="display:flex;flex-direction:column;gap:8px">' + btn('cancelReset', 'Cancel and clear the form', 'warn') + btn('cancelKeep', 'Cancel, keep the form', '') + btn('noCancel', 'Keep going', 'main') + '</div>'); return;
    }
    if (j.phase === 'await' && !ui.serialBox && formReset(j)) { j = Object.assign({}, j, { phase: 'capture' }); }
    var items = (j.items || []).map(function (x, i) { return { x: x, i: i }; });
    if (j.phase === 'await' && !ui.serialBox) {
      var v = verify(j), allOk = v.store && v.slip && v.rcv && v.type && v.rows === v.total;
      var nChecks = [v.store, v.slip, v.rcv, v.type, v.rows === v.total].filter(Boolean).length;
      h += hero((j.test ? 'Test mode · ' : '') + (j.kind === 'return' ? 'Return entry' : j.adv ? 'Advance issue' : 'Issue entry'), j.store, j, allOk ? C.ok : C.noInk);
      ui.lastAllOk = allOk;
      var inner = (j.cuimsErr ? statusCard('no', 'CUIMS error', j.cuimsErr) : '') + statusCard(allOk ? 'ok' : 'no', allOk ? 'Ready to submit' : 'Check before SUBMIT', allOk ? 'All ' + nChecks + ' checks match the CUIMS form' : nChecks + ' of 5 checks match. See the red tiles.');
      inner += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' + (j.kind === 'return' ? cell('By employee', 'GA' + esc(j.rcv), j.rname || '', v.rcv) + cell('Returned on', esc(v.dates || '–'), 'in every remark') + cell('Department', 'HOSTEL MESS (GA)', 'Return from Department', v.type) + cell('Type · Declaration', esc(v.paText), v.slip ? 'declaration ticked' : 'tick the declaration', v.store && v.slip) : cell('Receiver', 'GA' + esc(j.rcv), j.rname || '', v.rcv) + cell('Requested on', esc(v.dates || '–'), '') + cell('Issue type', 'Offline', 'Department', v.type) + cell('Project area', esc(v.paText || j.store), v.store ? 'matches store' : 'expected ' + j.store, v.store)) + '</div>';
      inner += secHead('Articles', v.rows + ' of ' + v.total + ' added') + itemRows(j, portal ? items : items.slice(0, 4));
      if (!portal && items.length > 4) inner += '<div style="font:600 12.5px ' + F + ';color:' + C.faint + ';text-align:center">+ ' + (items.length - 4) + ' more · turn on Big panel to see all</div>';
      if (allOk && j.autoSubmit && !j.adv && !ui.autoStop && !j.cuimsErr) {
        var secs = ui.autoAt ? Math.max(0, Math.ceil((ui.autoAt - Date.now()) / 1000)) : 4;
        inner += row2('<div style="flex:1;height:52px;border-radius:99px;background:' + C.ink + ';color:#fff;display:flex;align-items:center;justify-content:center;font:700 15.5px ' + F + '">Submitting in ' + secs + ' s</div>', btn('autoStop', 'Stop', 'warn'));
        if (!ui.autoAt) { ui.autoAt = Date.now() + 4000; clearInterval(autoTimer); autoTimer = setInterval(function () {
          var jj = job(); if (!jj || jj.phase !== 'await' || ui.autoStop || !jj.autoSubmit) { clearInterval(autoTimer); ui.autoAt = 0; paint(); return; }
          if (Date.now() >= ui.autoAt) { clearInterval(autoTimer); ui.autoAt = 0; var prm0 = window.Sys && Sys.WebForms && Sys.WebForms.PageRequestManager && Sys.WebForms.PageRequestManager.getInstance(); if (prm0 && prm0.get_isInAsyncPostBack()) { ui.autoAt = Date.now() + 800; return; } var sb = $('ContentPlaceHolder1_btnsubmit') || document.querySelector('input[id$="btnsubmit"]'); if (sb) { jj.autoTried = true; jj.subRetry = 0; toCapture(jj, 'Auto submit: SUBMIT tapped'); sb.focus(); sb.click(); setTimeout(kick, 1500); } return; }
          paint(); }, 500); }
      } else {
        inner += row2('<div style="flex:1;height:52px;border-radius:99px;background:' + (allOk ? C.ink : '#E4E1EC') + ';color:' + (allOk ? '#fff' : C.mute) + ';display:flex;align-items:center;justify-content:center;font:700 15px ' + F + ';white-space:nowrap">' + (allOk ? 'Waiting for SUBMIT' : 'Fix, then SUBMIT') + '</div>', btn('serialAsk', 'Serial', 'gold') + btn('cancel', 'Cancel', 'link'));
      }
      inner += chips(j) + credit();
      bar.innerHTML = h + wrap(inner); return;
    }
    // working states
    var over = j.paused ? 'Paused' : j.phase === 'dup' ? 'Checking' : j.phase === 'capture' ? 'Finding Serial' : j.phase === 'dupfound' ? 'Already on CUIMS' : 'Filling';
    if (j.queue) over += ' · queue on';
    if (j.kind === 'return') over = 'Return · ' + over;
    if (j.adv) over = 'Advance · ' + over;
    if (j.test) over = 'Test mode · ' + over;
    h += hero(over, j.store, j, j.paused ? '#FFB648' : C.ink);
    var inner2 = '';
    if (isLogin) inner2 += statusCard('warn', 'Logged out', 'Logging in again; the entry restarts by itself.');
    else if (j.paused) inner2 += statusCard('warn', 'Paused', j.pauseMsg === 'by you' ? 'Tap Resume to continue.' : (j.pauseMsg || ''));
    else if (j.phase === 'dupfound') inner2 += statusCard('no', j.slip + ' already exists', 'Serial ' + (j.dupSerial || '?') + ' on Show Transactions.');
    else if (j.phase === 'capture') inner2 += statusCard('run', 'Finding the Serial No', 'Show Transactions · ' + j.slip);
    else {
      inner2 += '<div style="background:' + C.ink + ';color:#fff;border-radius:20px;padding:14px;display:flex;align-items:center;gap:12px"><div style="width:42px;height:42px;border-radius:14px;background:' + C.lav + ';display:flex;align-items:center;justify-content:center;flex-shrink:0">' + ic(j.phase === 'dup' ? 'alert' : 'play', 20, C.ink) + '</div><div style="min-width:0"><b style="display:block;font:700 16px ' + F + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(cur && j.phase === 'fill' && (j.log || []).some(function (x) { return /Project Area/.test(x[0]); }) ? 'Adding ' + String(cur.name || cur.code).toLowerCase().replace(/\b\w/g, function (m) { return m.toUpperCase(); }) : j.phase === 'dup' ? 'Checking ' + j.slip : 'Setting up the form') + '</b><span style="font:500 12.5px ' + F + ';color:#C9C5D6">' + esc(cur ? cur.code + ' · ' + cur.qty + (cur.uom ? ' ' + cur.uom : '') : 'Store, receiver, department') + '</span></div></div>';
    }
    var segs = ''; for (var q = 0; q < k.total; q++) segs += '<i style="flex:1;height:6px;border-radius:99px;background:' + (q < k.done ? C.ink : q === k.done ? C.lav : '#E4E1EC') + '"></i>';
    if (k.total) inner2 += '<div style="display:flex;gap:5px">' + segs + '</div>';
    var ci = cur ? items.findIndex(function (o) { return o.x === cur || o.x.code === cur.code; }) : items.length;
    var show = portal ? items : items.slice(Math.max(0, ci - 1), Math.max(0, ci - 1) + 3);
    if (show.length) inner2 += itemRows(j, show);
    if (j.phase === 'dupfound') inner2 += row2(btn('dupDone', 'Mark as done', 'main'), btn('dupIgnore', 'Fill anyway', ''));
    else if (j.phase === 'await' && ui.serialBox) inner2 += row2('<input id="jvserial" inputmode="numeric" placeholder="Serial No" style="flex:1;min-width:0;height:52px;border:1.5px solid #E4E1EC;border-radius:99px;padding:0 18px;font:600 16px ' + F + '">', btn('serialSave', 'Save', 'main') + btn('serialNo', 'Back', 'link'));
    else if (!isLogin) {
      var pb = j.paused ? btn('resume', ic('play', 16, '#fff') + ' Resume', 'main') : btn('pause', ic('pause', 16, '#fff') + ' Pause', 'main');
      pb = pb.replace('display:inline-flex', 'flex:1;justify-content:center;display:inline-flex');
      inner2 += row2(pb, (j.paused && j.phase === 'fill' && cur && j.pauseMsg && j.pauseMsg !== 'by you' ? btn('skip', 'Skip', '') : '') + btn('cancel', 'Cancel', 'link'));
    }
    if (portal) { var L = (j.log || []).slice(-8).reverse(); if (L.length) inner2 += secHead('Activity', '') + '<div style="display:flex;flex-direction:column;gap:6px">' + L.map(function (x) { return '<div style="display:flex;gap:8px;align-items:flex-start;font:500 13px ' + F + ';color:#3A3746">' + ic(x[1] ? 'no' : 'ok', 14, x[1] ? C.noInk : C.ok) + '<span>' + esc(x[0]) + '</span></div>'; }).join('') + '</div>'; }
    if (!isLogin && j.phase !== 'dupfound') inner2 += chips(j);
    bar.innerHTML = h + wrap(inner2);
  }

  bar.addEventListener('click', function (e) {
    var t = e.target.closest('[data-jv]'); if (!t) return;
    var a = t.getAttribute('data-jv'); var j = job();
    if (a === 'app') { B.showApp(); return; }
    if (a === 'tQueue' || a === 'tAuto') { var k = a === 'tQueue' ? 'queue' : 'autoSubmit'; var jt = job(); if (jt && jt.adv) return; if (jt) { jt[k] = !jt[k]; save(jt); ev('setPref', { key: k, val: jt[k] }); if (k === 'autoSubmit') { ui.autoStop = false; ui.autoAt = 0; } } paint(); return; }
    if (a === 'asStop') { AUTO = null; try { localStorage.removeItem('jvAS'); } catch (er) {} bar.style.visibility = 'hidden'; try { B.showApp(); } catch (er) {} setTimeout(function () { try { B.autoStop && B.autoStop(); } catch (er) {} }, 350); return; }
    if (a === 'asForce') { AS.err = ''; AS.step = 'export'; AS.expAt = 0; AS.expTries = 0; AS.menuAt = 0; AS.t0 = Date.now(); AS.note = 'Tapping save → Excel'; asSave(); paint(); asStep(); return; }
    if (a === 'asRetry') { AS = { run: AUTO.run, step: 'start' }; asSave(); location.href = (B.targetUrl && B.targetUrl()) || location.href; return; }
    if (a === 'kPeek') { needAuth('peek'); return; }
    if (a === 'kErrLater') { ui.kErr = false; paint(); return; }
    if (a === 'kHide') { needAuth('hide'); return; }
    if (a === 'kDoor') { needAuth('door'); return; }
    if (a === 'kOff') { needAuth('off'); return; }
    if (a === 'tFun') { var jf = job(); if (jf) { jf.fun = !jf.fun; save(jf); ev('setPref', { key: 'funMode', val: jf.fun }); try { B.setFun && B.setFun(jf.fun); } catch (er) {} } peekEnd(); return; }
    if (a === 'peek') { peekStart(); return; }
    if (a === 'funSubmit') { var js = job(); var sbf = document.getElementById('ContentPlaceHolder1_btnsubmit') || document.querySelector('input[id$="btnsubmit"]'); if (js && js.phase === 'await' && sbf) { sbf.focus(); sbf.click(); } return; }
    if (a === 'tPortal') { portal = !portal; try { localStorage.setItem('jvPortal', portal ? '1' : '0'); } catch (er) {} try { B.setCover && B.setCover(portal && !mini); } catch (er) {} paint(); return; }
    if (a === 'tFull') { immersive = !immersive; try { B.setFullscreen && B.setFullscreen(immersive); } catch (er) {} paint(); return; }
    if (a === 'autoStop') { ui.autoStop = true; ui.autoAt = 0; clearInterval(autoTimer); paint(); return; }
    if (a === 'hide') { mini = true; try { localStorage.setItem('jvBarMini', '1'); } catch (er) {} try { B.setCover && B.setCover(false); } catch (er) {} paint(); return; }
    if (a === 'expand') { mini = false; try { localStorage.setItem('jvBarMini', '0'); } catch (er) {} try { B.setCover && B.setCover(portal); } catch (er) {} paint(); return; }
    if (!j) return;
    if (a === 'pause') { j.paused = true; j.pauseMsg = 'by you'; save(j); ev('paused', { msg: 'by you' }); paint(); }
    else if (a === 'resume') { j.paused = false; j.pauseMsg = ''; j.tries = {}; save(j); B.clearAlert(); ev('resumed'); paint(); run(); }
    else if (a === 'skip') {
      var it = curItem(j); if (!it) return;
      j.items.forEach(function (x) { if (x.lineId === it.lineId) x.skip = true; }); save(j);
      try { if (typeof window.closeBatchPopup === 'function') closeBatchPopup(); } catch (er) {}
      log(j, 'Skipped ' + it.code + ' (stays pending)'); ev('skip', { lineId: it.lineId, code: it.code }); run();
    }
    else if (a === 'cancel') { ui.confirmCancel = true; if (!j.paused && j.phase !== 'await') { j.paused = true; j.pauseMsg = 'cancelling'; j.cancelPaused = true; save(j); } paint(); }
    else if (a === 'noCancel') { ui.confirmCancel = false; if (j.cancelPaused) { j.paused = false; j.pauseMsg = ''; j.cancelPaused = false; save(j); } paint(); run(); }
    else if (a === 'cancelReset' || a === 'cancelKeep') {
      ui.confirmCancel = false; j.phase = 'cancelled'; j.paused = false; save(j); ev('cancelled');
      paint();
      if (a === 'cancelReset' && $('ContentPlaceHolder1_btnreset')) $('ContentPlaceHolder1_btnreset').click();
    }
    else if (a === 'dupDone') { j.phase = 'done'; j.serial = j.dupSerial; save(j); ev('submitted', { serial: j.dupSerial, rname: j.rname || '', items: j.items, note: 'already on CUIMS' }); paint(); }
    else if (a === 'serialAsk') { ui.serialBox = true; paint(); var si = $('jvserial'); if (si) si.focus(); }
    else if (a === 'serialNo') { ui.serialBox = false; paint(); }
    else if (a === 'serialSave') {
      var v = (($('jvserial') || {}).value || '').replace(/\D/g, '');
      if (!v) return;
      ui.serialBox = false; j.phase = 'done'; j.serial = v; save(j); log(j, 'Serial ' + v + ' entered by you');
      ev('submitted', { serial: v, rname: j.rname || '', items: j.items, note: 'serial entered by hand' }); paint();
    }
    else if (a === 'dupIgnore') { j.phase = 'fill'; save(j); if ($('DivInsert')) $('DivInsert').click(); paint(); run(); }
  });

  /* ---------- helpers on the CUIMS page ---------- */
  function inGrid(code) {
    var spans = document.querySelectorAll('[id^="ContentPlaceHolder1_grdselecteditems_lblFinalCode_"]');
    for (var i = 0; i < spans.length; i++) if (spans[i].textContent.trim().toUpperCase() === String(code).toUpperCase()) return spans[i];
    return null;
  }
  function batchOpen() {
    var bp = $('divBatch'), q0 = $('ContentPlaceHolder1_gvBatch_txtQuantity_0');
    if (!bp || !q0) return false;
    if (bp.offsetWidth > 60) return true;
    var w = bp.style.width; return !!(w && w !== '0px' && w !== '0');
  }
  function gridRow(code) {
    var s = inGrid(code); if (!s) return null;
    var i = s.id.split('_').pop();
    var g = function (n) { var e = $('ContentPlaceHolder1_grdselecteditems_' + n + '_' + i); return e ? e.textContent.trim() : ''; };
    return { code: code, qty: parseFloat(g('lblQuantity')), stock: parseFloat(g('lblStock')), bal: parseFloat(g('lblStock')), cuimsBal: parseFloat(g('lblBalance')), remark: g('lblItemRemarks'), name: g('lblDescription') };
  }
  function findSlip(slip) {
    var sec = $('divSearchSection'); if (!sec) return null;
    var re = new RegExp('Slip No\\s*:\\s*' + reEsc(slip) + '(?![\\w/-])', 'i');
    var rows = sec.querySelectorAll('tr');
    for (var i = 0; i < rows.length; i++) {
      if (!re.test(rows[i].textContent)) continue;
      var tds = rows[i].querySelectorAll('td');
      for (var k = 0; k < tds.length; k++) { var t = tds[k].textContent.trim(); if (/^\d{3,9}$/.test(t)) return { serial: t, text: rows[i].textContent.replace(/\s+/g, ' ').trim() }; }
      return { serial: '', text: rows[i].textContent.replace(/\s+/g, ' ').trim() };
    }
    return null;
  }
  async function searchSlip(j) {
    if ($('DivUpdate')) $('DivUpdate').click();
    var s = $('ContentPlaceHolder1_txtSlipOrRequisitionNoS'), bt = $('btnSearch');
    if (!s || !bt) pauseWith('Show Transactions search not found');
    var from = new Date(); from.setDate(from.getDate() - 45);
    if ($('ContentPlaceHolder1_txtFromDateS')) $('ContentPlaceHolder1_txtFromDateS').value = usDate(from);
    if ($('ContentPlaceHolder1_txtToDateS')) $('ContentPlaceHolder1_txtToDateS').value = usDate(new Date());
    s.value = j.slip;
    bt.click();
    await idle(600);
  }

  /* ---------- receiver names (read only: type code, read list, select nothing) ---------- */
  // ERP check: type the code, read the Stock box, move on. Never taps ADD.
  function stockBox() {
    var ids = ['txtStock', 'txtstock', 'txtAvlStock', 'txtAvailableStock', 'ContentPlaceHolder1_txtStocktbl', 'ContentPlaceHolder1_txtStock', 'txtCurrentStock', 'txtStocktbl'];
    for (var i = 0; i < ids.length; i++) { var e = $(ids[i]); if (e) return e; }
    var cb = $('txtFinalCode'); var tr = cb && cb.closest('tr'), tb = tr && tr.closest('table'); if (!tb) return null;
    var hd = [].slice.call(tb.querySelectorAll('td,th')).filter(function (x) { return /^\s*stock\s*\*?\s*:?\s*$/i.test(x.textContent || ''); })[0]; if (!hd) return null;
    var col = [].indexOf.call(hd.parentElement.children, hd), cell = tr.children[col]; return cell ? cell.querySelector('input,span') : null;
  }
  function numOf(v) { var t = String(v == null ? '' : v).replace(/,/g, '').trim(); return t === '' || isNaN(parseFloat(t)) ? null : parseFloat(t); }
  function erpN(t) { return String(t || '').trim().toUpperCase().replace(/\s+/g, ' '); }
  function addRowClear() {
    var ib = $('txtItem'), tb = ib && ib.closest('table'); var scope = tb ? (tb.closest('table') || tb) : document;
    var c = [].slice.call((scope || document).querySelectorAll('input[type="submit"],input[type="button"],button,a')).filter(function (x) { return vis(x) && /^\s*clear\s*$/i.test(x.value || x.textContent || '') && !/reset/i.test(x.id || ''); });
    if (!c.length) c = [].slice.call(document.querySelectorAll('input[type="submit"],input[type="button"],button,a')).filter(function (x) { return vis(x) && /^\s*clear\s*$/i.test(x.value || x.textContent || '') && !/reset/i.test(x.id || ''); });
    return c[0] || null;
  }
  async function erpClear() {
    var cl = addRowClear(); if (cl) { try { cl.click(); } catch (e) {} await idle(500); }
    var ib = $('txtItem'), cb = $('txtFinalCode'), sb = stockBox();
    if (ib && ib.value) { ib.value = ''; fire(ib, 'input'); }
    if (cb && cb.value) { cb.value = ''; }
    if (sb && sb.value) { try { sb.value = ''; } catch (e) {} }
    try { document.body.click(); } catch (e) {}
  }
  /* ---------- ERP direct mode (v2) ----------
     While the first articles are pasted, JV watches every request the Issue screen makes (XHR, fetch, form post),
     finds the one that carries the item name or code, and learns where the stock is in the answer.
     It tests that on 3 articles; only if all match does it ask CUIMS directly, in parallel. Read only: never ADD. */
  var ERPREC = null, ERPPB = null;
  function fdStr(b) { try { if (typeof b === 'string') return b; if (b instanceof URLSearchParams) return b.toString(); if (b instanceof FormData) { var p = new URLSearchParams(); b.forEach(function (v, k) { if (typeof v === 'string') p.append(k, v); }); return p.toString(); } } catch (e) {} return null; }
  (function () { try { var X = XMLHttpRequest.prototype, o = X.open, sh = X.setRequestHeader, sd = X.send;
    X.open = function (m, u) { try { this.__jv = { k: 'xhr', m: String(m || 'GET').toUpperCase(), u: String(u || ''), h: {} }; } catch (e) {} return o.apply(this, arguments); };
    X.setRequestHeader = function (k, v) { try { if (this.__jv) this.__jv.h[k] = v; } catch (e) {} return sh.apply(this, arguments); };
    X.send = function (b) { try { if (ERPREC && this.__jv) { var r = this.__jv, x = this; r.b = fdStr(b); r.at = Date.now(); ERPREC.push(r); x.addEventListener('loadend', function () { try { r.st = x.status; r.resp = typeof x.responseText === 'string' ? x.responseText : ''; } catch (e) {} }); } } catch (e) {} return sd.apply(this, arguments); };
  } catch (e) {} })();
  (function () { try { var of = window.fetch; if (!of || of.__jv) return; window.fetch = function (inp, init) { var r = null; try { if (ERPREC) { init = init || {}; var h = {}; try { new Headers(init.headers || (inp && inp.headers) || {}).forEach(function (v, k) { h[k] = v; }); } catch (e) {} r = { k: 'fetch', m: String(init.method || (inp && inp.method) || 'GET').toUpperCase(), u: String(inp && inp.url || inp), h: h, b: fdStr(init.body), at: Date.now() }; ERPREC.push(r); } } catch (e) {}
      var p = of.apply(this, arguments); if (r) p.then(function (res) { try { r.st = res.status; res.clone().text().then(function (t) { r.resp = t; }); } catch (e) {} }).catch(function () {}); return p; }; window.fetch.__jv = 1; } catch (e) {} })();
  function erpHookPB() { try { if (window.__doPostBack && !window.__doPostBack.__jv) { var o = window.__doPostBack; window.__doPostBack = function (t, a) { try { ERPPB = { t: t, a: a || '' }; } catch (e) {} return o.apply(this, arguments); }; window.__doPostBack.__jv = 1; } } catch (e) {} }
  (function () { try { var FS = HTMLFormElement.prototype.submit; if (FS.__jv) return; HTMLFormElement.prototype.submit = function () { try { if (ERPREC) { var b = fdStr(new FormData(this)); localStorage.setItem('jvErpPB', JSON.stringify({ u: new URL(this.getAttribute('action') || location.href, location.href).href, b: b, at: Date.now(), t: ERPPB })); } } catch (e) {} return FS.apply(this, arguments); }; HTMLFormElement.prototype.submit.__jv = 1; } catch (e) {} })();
  function fastGet() { try { return JSON.parse(localStorage.getItem('jvErpFast') || 'null'); } catch (e) { return null; } }
  function fastPut(t) { try { localStorage.setItem('jvErpFast', JSON.stringify(t)); return true; } catch (e) { return false; } }
  function eqv(a, b) { return erpN(a) === erpN(b); }
  function jsonFind(o, test, path, out) { path = path || []; out = out || []; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { jsonFind(o[k], test, path.concat(k), out); }); else if (test(o, path)) out.push(path); return out; }
  function jsonAt(o, p) { for (var i = 0; i < p.length; i++) { if (o == null) return undefined; o = o[p[i]]; } return o; }
  function jsonSet(o, p, v) { for (var i = 0; i < p.length - 1; i++) o = o[p[i]]; o[p[p.length - 1]] = v; }
  function jparse(t) { try { var o = JSON.parse(t); if (o && typeof o.d === 'string') { try { return { o: JSON.parse(o.d), d: 1 }; } catch (e) {} } return { o: o, d: 0 }; } catch (e) { return null; } }
  // where in the request is the name (or code)?
  function findSlot(r, name, code) {
    var cands = [['name', name], ['code', code]].filter(function (c) { return c[1]; });
    for (var i = 0; i < cands.length; i++) { var by = cands[i][0], val = cands[i][1];
      try { var U = new URL(r.u, location.href), key = null; U.searchParams.forEach(function (v, k) { if (!key && eqv(v, val)) key = k; }); if (key) return { w: 'q', key: key, by: by }; } catch (e) {}
      if (r.b) { var jb = jparse(r.b); if (jb && jb.o && typeof jb.o === 'object') { var ps = jsonFind(jb.o, function (v) { return typeof v === 'string' && eqv(v, val); }); if (ps.length) return { w: 'json', path: ps[0], by: by }; }
        try { var P = new URLSearchParams(r.b), fk = null; P.forEach(function (v, k) { if (!fk && eqv(v, val)) fk = k; }); if (fk) return { w: 'form', key: fk, by: by }; } catch (e) {}
        if (r.b.indexOf(val) >= 0) return { w: 'raw', val: val, by: by }; if (r.b.indexOf(encodeURIComponent(val)) >= 0) return { w: 'rawe', val: encodeURIComponent(val), by: by }; } }
    return null;
  }
  // where in the answer is the stock?
  function findEx(resp, s, sbId) {
    if (!resp) return null;
    var d = new DOMParser().parseFromString(resp, 'text/html'), ids = [sbId, 'txtStock', 'txtstock', 'txtAvlStock', 'txtAvailableStock', 'ContentPlaceHolder1_txtStocktbl', 'ContentPlaceHolder1_txtStock', 'txtCurrentStock', 'txtStocktbl'].filter(Boolean);
    for (var i = 0; i < ids.length; i++) { var e = d.getElementById(ids[i]); if (e) { var v = numOf(e.getAttribute('value') != null ? e.getAttribute('value') : e.textContent); if (v != null && Math.abs(v - s) < 0.0005) return { t: 'dom', id: ids[i] }; } }
    var j = jparse(resp); if (j && j.o && typeof j.o === 'object') { var ps = jsonFind(j.o, function (v) { var n = numOf(v); return n != null && Math.abs(n - s) < 0.0005; });
      if (ps.length) { ps.sort(function (a, b) { var ra = /stock|qty|bal|avl|avail|quantity/i.test(a.join('.')) ? 0 : 1, rb = /stock|qty|bal|avl|avail|quantity/i.test(b.join('.')) ? 0 : 1; return ra - rb; }); return { t: 'json', path: ps[0], d: j.d }; } }
    var m = null, re = /-?\d[\d,]*(?:\.\d+)?/g, x; while ((x = re.exec(resp))) { var n2 = numOf(x[0]); if (n2 != null && Math.abs(n2 - s) < 0.0005) { m = x; break; } }
    if (m) { var pre = resp.slice(Math.max(0, m.index - 40), m.index), tail = pre.split(/[>\n|]/).pop(); if (tail.replace(/[^A-Za-z]/g, '').length >= 4) pre = tail; else pre = pre.slice(-24); if (pre.replace(/[\s\d.,]/g, '').length >= 4) return { t: 're', pre: pre }; }
    return null;
  }
  function erpDiag(name, got, why) {
    var cut = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) + '…(' + s.length + ')' : s; };
    var L = ['JV direct-mode details · ' + new Date().toISOString(), 'Page: ' + location.pathname, 'Article: ' + name + ' · screen stock ' + (got ? got.s + ' · code ' + (got.c || '-') : 'none'), 'Stock box id: ' + ((stockBox() || {}).id || '-') + ' · jQuery ' + !!window.jQuery + ' · ASP.NET AJAX ' + !!(window.Sys && Sys.WebForms) + ' · postback ' + (ERPPB ? ERPPB.t : '-'), 'Result: ' + why, ''];
    (ERPREC || []).slice(-12).forEach(function (r, i) { var b = r.b || ''; try { var P = new URLSearchParams(b), q = []; P.forEach(function (v, k) { q.push(k + '=' + cut(v, /VIEWSTATE|EVENTVALIDATION/i.test(k) ? 0 : 60)); }); if (q.length > 1) b = q.join('&'); } catch (e) {}
      L.push('#' + (i + 1) + ' ' + r.k + ' ' + r.m + ' ' + cut(r.u, 160) + ' · status ' + (r.st || '?'), '  headers: ' + Object.keys(r.h || {}).join(', '), '  body: ' + cut(b, 700), '  answer: ' + cut(String(r.resp || '').replace(/\s+/g, ' '), 900), ''); });
    if (!(ERPREC || []).length) L.push('No request was seen while the name was pasted. The stock may already be inside the page.');
    return L.join('\n');
  }
  function fastLearn(name, got, j) {
    var sb = stockBox(), sbId = sb && sb.id || '', code = got && got.c || '', best = null, list = (ERPREC || []).slice();
    list.forEach(function (r) { if (best) return; var sl = findSlot(r, name, code); if (!sl) return; var ex = findEx(r.resp, got.s, sbId); if (!ex) return;
      best = { k: r.k, m: r.m, u: new URL(r.u || location.href, location.href).href, h: r.h || {}, b: r.b, slot: sl, ex: ex, sb: sbId, at: Date.now() }; });
    if (!best) { var pb = null; try { pb = JSON.parse(localStorage.getItem('jvErpPB') || 'null'); } catch (e) {} if (pb && Date.now() - pb.at < 120000 && pb.b) { var sl2 = findSlot({ u: pb.u, b: pb.b }, name, code); if (sl2) best = { k: 'form', m: 'POST', u: pb.u, h: { 'Content-Type': 'application/x-www-form-urlencoded' }, b: pb.b, slot: sl2, ex: { t: 'dom', id: sbId || 'txtStock' }, sb: sbId, at: Date.now() }; } }
    if (!best) { var ib = $('txtItem'), f = ib && ib.form; if (f && ERPPB && !list.some(function (r) { return r.m === 'POST'; })) { var fd = new FormData(f), p = new URLSearchParams(); fd.forEach(function (v, k) { if (typeof v === 'string') p.append(k, v); }); p.set('__EVENTTARGET', ERPPB.t); p.set('__EVENTARGUMENT', ERPPB.a); p.set(ib.name, name);
      best = { k: 'form', m: 'POST', u: new URL(f.getAttribute('action') || location.href, location.href).href, h: { 'Content-Type': 'application/x-www-form-urlencoded' }, b: p.toString(), slot: { w: 'form', key: ib.name, by: 'name' }, ex: { t: 'dom', id: sbId || 'txtStock' }, sb: sbId, at: Date.now() }; } }
    var built = '';
    if (!best) { try { var ib2 = $('txtItem'), f2 = ib2 && ib2.form, oc = (ib2 && ib2.getAttribute('onchange')) || '', mt = /__doPostBack\(\s*\\?['"]([^'"\\]+)/.exec(oc), sb2 = stockBox();
        if (f2 && ib2.name && (mt || ERPPB)) { var tgt = mt ? mt[1] : ERPPB.t, P2 = new URLSearchParams(); new FormData(f2).forEach(function (v, k) { if (typeof v === 'string') P2.append(k, v); });
          P2.set('__EVENTTARGET', tgt); P2.set('__EVENTARGUMENT', ''); P2.set(ib2.name, name); if (sb2 && sb2.name) P2.set(sb2.name, '');
          if (code) { var cl = []; P2.forEach(function (v, k) { if (k !== ib2.name && String(v).trim().toUpperCase() === code) cl.push(k); }); cl.forEach(function (k) { P2.set(k, ''); }); }
          var full = { k: 'built', m: 'POST', u: new URL(f2.getAttribute('action') || location.href, location.href).href, h: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, b: P2.toString(), slot: { w: 'form', key: ib2.name, by: 'name' }, ex: { t: 'dom', id: sbId || 'ContentPlaceHolder1_txtStocktbl' }, sb: sbId, at: Date.now() };
          best = full; built = 'built the page postback (full page)';
          try { if (window.Sys && Sys.WebForms && Sys.WebForms.PageRequestManager) { var prm = Sys.WebForms.PageRequestManager.getInstance(), smId = prm._scriptManagerID, ups = prm._updatePanelClientIDs || [], upn = prm._updatePanelIDs || [];
            for (var ui2 = 0; ui2 < ups.length; ui2++) { var upEl = document.getElementById(ups[ui2]); if (upEl && upEl.contains(ib2) && smId) { var PA = new URLSearchParams(full.b); PA.set(smId, upn[ui2] + '|' + tgt); PA.set('__ASYNCPOST', 'true');
              best = Object.assign({}, full, { b: PA.toString(), h: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-MicrosoftAjax': 'Delta=true', 'X-Requested-With': 'XMLHttpRequest', 'Cache-Control': 'no-cache' }, k: 'built-async', alt: full });
              built = 'built the page postback (partial, panel ' + upn[ui2] + ', full page as backup)'; break; } }
            if (!/partial/.test(built)) built += ' · AJAX panels: ' + (upn.join(', ') || 'none') + ' · Item Name is not inside one'; } } catch (e) { built += ' · AJAX check failed: ' + e.message; }
        } } catch (e) { built = 'could not build the postback: ' + e.message; } }
    var why = best ? 'Learned: ' + (built || best.k + ' ' + best.m) + ' · ' + best.slot.by + ' in ' + best.slot.w + ' · stock in ' + best.ex.t : (list.length ? 'A request was seen but the item name and stock were not both in it' : 'No request was seen while pasting the name');
    if (j && !/\nTest: /.test(j.fdiag || '')) { j.fdiag = erpDiag(name, got, why); }
    return best;
  }
  var NUMRE = /-?\d[\d,]*(?:\.\d+)?/g;
  function nearToks(resp, id, occ, dir) { var at = -1; for (var o = 0; o <= occ; o++) { at = resp.indexOf(id, at + 1); if (at < 0) return null; }
    var w = dir === 'a' ? resp.slice(at + id.length, at + id.length + 600) : resp.slice(Math.max(0, at - 600), at), m = w.match(NUMRE) || []; if (dir === 'a') m = m.slice(0, 25); else m = m.slice(-25).reverse(); return m; }
  function nearGet(resp, ex) { var m = nearToks(resp, ex.id, ex.occ || 0, ex.dir); if (!m || m[ex.k || 0] == null) return null; return numOf(m[ex.k || 0]); }
  function nearCands(resp, s, ids) { var out = []; ids.forEach(function (id) { var occ = 0, at = resp.indexOf(id); while (at >= 0 && occ < 12) { ['a', 'b'].forEach(function (dir) { var m = nearToks(resp, id, occ, dir) || []; m.forEach(function (t, k) { if (Math.abs(numOf(t) - s) < 0.0005) out.push({ t: 'near', id: id, occ: occ, dir: dir, k: k }); }); }); occ++; at = resp.indexOf(id, at + 1); } }); return out; }
  function fastReq(T, name, code) {
    var val = T.slot.by === 'code' ? code : name; if (!val) return null;
    var u = T.u, b = T.b, sl = T.slot;
    if (sl.w === 'q') { var U = new URL(u); U.searchParams.set(sl.key, val); u = U.href; }
    else if (sl.w === 'form') { var P = new URLSearchParams(b); P.set(sl.key, val); b = P.toString(); }
    else if (sl.w === 'json') { var jb = JSON.parse(b); jsonSet(jb, sl.path, val); b = JSON.stringify(jb); }
    else if (sl.w === 'raw') b = b.split(sl.val).join(val.replace(/[\\"]/g, '\\$&'));
    else if (sl.w === 'rawe') b = b.split(sl.val).join(encodeURIComponent(val));
    var h = {}; Object.keys(T.h || {}).forEach(function (k) { if (!/^(content-length|cookie|host|origin|referer)$/i.test(k)) h[k] = T.h[k]; });
    return { u: u, o: { method: T.m || 'POST', headers: h, body: (T.m || 'POST') === 'GET' ? undefined : b, credentials: 'include', cache: 'no-store' } };
  }
  function fastParse(T, tx, name) {
    var ex = T.ex, val = null, nmOk = true;
    if (ex.t === 'dom') { var d = new DOMParser().parseFromString(tx, 'text/html'), e = d.getElementById(ex.id); if (!e && !/txtItem|txtStock/i.test(tx)) return { bad: 1 }; if (e) val = numOf(e.getAttribute('value') != null ? e.getAttribute('value') : e.textContent);
      var nm = d.getElementById('txtItem'); if (nm && T.slot.by === 'name') { var nv = (nm.getAttribute('value') || '').trim(); nmOk = !!nv && erpN(nv).indexOf(erpN(name)) >= 0; }
      if (val == null || !nmOk) return { nf: 1 }; return { s: val, n: nm ? (nm.getAttribute('value') || name).trim() : name, c: ((d.getElementById('txtFinalCode') || {}).getAttribute ? d.getElementById('txtFinalCode').getAttribute('value') || '' : '').trim().toUpperCase() }; }
    if (ex.t === 'near') { if (tx.indexOf(ex.id) < 0) return /txtItem|__VIEWSTATE|updatePanel/i.test(tx) ? { nf: 1 } : { bad: 1 }; val = nearGet(tx, ex); return val == null ? { nf: 1 } : { s: val, n: name }; }
    if (ex.t === 'json') { var j = jparse(tx); if (!j) return { bad: 1 }; var v = jsonAt(j.o, ex.path); val = numOf(v); return val == null ? { nf: 1 } : { s: val, n: name }; }
    if (ex.t === 're') { var i = tx.indexOf(ex.pre); if (i < 0) return { nf: 1 }; var m = /-?\d[\d,]*(?:\.\d+)?/.exec(tx.slice(i + ex.pre.length, i + ex.pre.length + 40)); val = m ? numOf(m[0]) : null; return val == null ? { nf: 1 } : { s: val, n: name }; }
    return { bad: 1 };
  }
  async function fastAsk(T, name, ms, code) {
    var q = fastReq(T, name, code); if (!q) return { nf: 1, nocode: 1 };
    var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} }, ms || 15000);
    try { q.o.signal = ctl ? ctl.signal : undefined; var r = await fetch(q.u, q.o); var tx = await r.text(); if (!r.ok) throw new Error('HTTP ' + r.status);
      if (/pageRedirect\|\|[^|]*(login|default)\.aspx/i.test(tx) || (/<form[^>]*login/i.test(tx) && !/txtItem/.test(tx))) throw new Error('logout');
      var g = fastParse(T, tx, name); if (g.bad) throw new Error('no stock in the answer'); return g;
    } finally { clearTimeout(tm); }
  }
  var FTDIAG = [];
  async function fastTest(j) {
    var T = fastGet(); if (!T) return { no: 1, why: 'Could not learn how the Issue screen gets stock' };
    var S3 = (j.fastS || []).slice(0, 3); if (S3.length < 3) return null; var NC = j.ncode || {};
    if (/^built/.test(T.k) && !T.cal) { try { var smp = [], IDS = [T.sb, 'ContentPlaceHolder1_txtStocktbl', 'txtStocktbl', 'txtStock'].filter(function (v, i, A) { return v && A.indexOf(v) === i; });
        for (var c = 0; c < S3.length; c++) { var sc = j.res[S3[c]] || {}, qc = fastReq(T, S3[c], sc.c || NC[S3[c]]), rc = await fetch(qc.u, qc.o), tc = await rc.text(); smp.push({ n: S3[c], r: sc, tx: tc, st: rc.status }); }
        var good = smp.filter(function (x) { return !x.r.nf; }), pick = null;
        if (good.length) { var g0 = good.slice().sort(function (x, y) { return (Math.abs(y.r.s) > 1 ? 1 : 0) - (Math.abs(x.r.s) > 1 ? 1 : 0); })[0], e1 = findEx(g0.tx, g0.r.s, T.sb);
          if (e1 && good.every(function (x) { var p = fastParse(Object.assign({}, T, { ex: e1 }), x.tx, x.n); return p && !p.nf && !p.bad && Math.abs(p.s - x.r.s) < 0.0005; })) pick = e1;
          if (!pick) { var cs = nearCands(g0.tx, g0.r.s, IDS).filter(function (cd) { return good.every(function (x) { var v = nearGet(x.tx, cd); return v != null && Math.abs(v - x.r.s) < 0.0005; }); }); cs.sort(function (x, y) { return (x.k - y.k) || ((x.dir === 'a' ? 0 : 1) - (y.dir === 'a' ? 0 : 1)) || (y.occ - x.occ); }); pick = cs[0] || null; } }
        smp.forEach(function (x, ix) { var up = x.tx.toUpperCase(), ia = T.sb ? x.tx.indexOf(T.sb) : -1, hits = [], re0, m0, sv = x.r.nf ? null : String(x.r.s);
          if (sv != null) { re0 = new RegExp('(^|[^\\d.])' + sv.replace('.', '\\.') + '(\\.0+)?(?![\\d])', 'g'); while ((m0 = re0.exec(x.tx)) && hits.length < 4) hits.push('…' + x.tx.slice(Math.max(0, m0.index - 80), m0.index + 30).replace(/\s+/g, ' ') + '…'); }
          FTDIAG.push('Answer ' + (ix + 1) + ' (' + T.k + ') ' + x.n + ' · screen ' + (x.r.nf ? 'not found' : x.r.s) + ': HTTP ' + x.st + ' · ' + x.tx.length + ' chars · name ' + (up.indexOf(erpN(x.n)) >= 0 ? 'found' : 'NOT found') + ' · stock box ' + (ia >= 0 ? 'found' : 'NOT found'));
          if (ix === 0) FTDIAG.push('  start: ' + x.tx.slice(0, 300).replace(/\s+/g, ' '));
          var ib = ia, nb = 0; while (ib >= 0 && nb < 3) { FTDIAG.push('  stock box #' + (nb + 1) + ': ' + x.tx.slice(Math.max(0, ib - 120), ib + 300).replace(/\s+/g, ' ')); ib = x.tx.indexOf(T.sb, ib + 1); nb++; }
          if (sv != null) FTDIAG.push('  where ' + sv + ' appears: ' + (hits.join(' ') || 'nowhere')); });
        FTDIAG.push('Stock spot learned: ' + (pick ? pick.t + (pick.id ? ' ' + pick.id : '') + (pick.t === 'near' ? ' #' + (pick.occ + 1) + ' ' + (pick.dir === 'a' ? 'after' : 'before') + ' ' + (pick.k + 1) : '') : 'no'));
        if (pick) { T.ex = pick; T.cal = 1; fastPut(T); } } catch (e) { FTDIAG.push('Answer test (' + T.k + ') failed: ' + (e && e.message || e)); } }
    try { var out = await Promise.all(S3.map(function (n) { return fastAsk(T, n, 20000, (j.res[n] || {}).c || NC[n]); }));
      for (var i = 0; i < S3.length; i++) { var a = j.res[S3[i]] || {}, b = out[i] || {}; if (!!a.nf !== !!b.nf || (!a.nf && Math.abs((a.s || 0) - (b.s || 0)) > 0.0005)) { if (T.alt) { fastPut(T.alt); var r3 = await fastTest(j); if (r3 && r3.ok) return r3; } return { no: 1, why: 'Direct answers did not match the screen for ' + S3[i] }; } }
      return { ok: 1, lanes: 8 };
    } catch (e) { var er = 'CUIMS did not answer directly (' + (e && e.message || e) + ')'; if (T.alt) { fastPut(T.alt); var r2 = await fastTest(j); if (r2 && r2.ok) return r2; return { no: 1, why: er + ' · full page: ' + (r2 && r2.why || '') }; } return { no: 1, why: er }; }
  }
  async function erpFastRun(j) {
    var T = fastGet(), res = j.res = j.res || {}, all = j.codes || [], NC = j.ncode || {};
    if (!T) { j.fast = { no: 1, why: 'Lost the learned request' }; save(j); return; }
    var q = all.filter(function (n) { return !res[n]; }).map(function (n) { return { n: n, t: 0 }; }), lanes = Math.max(2, Math.min(24, j.fast.lanes || 8)), act = 0, done = 0, win = [], stop = '', lastEv = 0, t0 = Date.now(), lat = [];
    log(j, 'Direct check · ' + q.length + ' articles · ' + lanes + ' lanes'); save(j);
    var note = function (nt) { j.fast.lanes = lanes; j.fast.phase = 'fast'; j.fast.mode = 'direct'; j.fast.note = nt || ''; j.fast.rate = done / Math.max(1, (Date.now() - t0) / 1000); };
    await new Promise(function (fin) {
      function pump() {
        if (stop) { if (!act) fin(); return; }
        if (!q.length && !act) return fin();
        while (act < lanes && q.length) { var it = q.shift(); act++; (function (it) { var s0 = Date.now();
          fastAsk(T, it.n, 15000, NC[it.n]).then(function (g) { if (g.nocode) { act; } else { res[it.n] = g; done++; } win.push(0); lat.push(Date.now() - s0); }).catch(function (e) { win.push(1); var m = String(e && e.message || e); if (m === 'logout') stop = 'CUIMS logged out'; else if (++it.t < 3) q.push(it); })
            .then(function () { act--; if (win.length > 60) win = win.slice(-60); if (lat.length > 60) lat = lat.slice(-60);
              var er = win.reduce(function (a, b) { return a + b; }, 0);
              if (win.length >= 20 && er / win.length > 0.3) stop = 'Too many errors from CUIMS';
              else if (er >= 3 && lanes > 2) { lanes = Math.max(2, Math.floor(lanes / 2)); win = []; }
              else if (win.length >= 40 && er === 0 && lanes < 24) { var avg = lat.reduce(function (a, b) { return a + b; }, 0) / lat.length; if (avg < 2500) { lanes = Math.min(24, lanes + 4); win = []; } }
              if (Date.now() - lastEv > 1500) { lastEv = Date.now(); var jj = job(); if (!active(jj) || jj.paused) stop = 'Paused'; j.idx = all.filter(function (n) { return res[n]; }).length; note(er ? 'CUIMS is slow · ' + lanes + ' lanes' : 'CUIMS answering well'); save(j); paint(); ev('erp', { run: j.run, res: res, done: false, fast: j.fast }); }
              pump(); }); })(it); }
      }
      pump();
    });
    var left = all.filter(function (n) { return !res[n]; });
    if (stop || left.length) { j.codes = all.filter(function (n) { return res[n]; }).concat(left); j.idx = all.length - left.length; j.fast = { no: 1, why: stop || 'Some articles need the screen', lanes: lanes }; log(j, 'Direct check stopped: ' + (stop || 'some left') + ' · ' + left.length + ' articles left', !!stop); }
    else { j.idx = all.length; note('Done'); j.fast.ok = 1; j.fast.done = 1; log(j, 'Direct check done · ' + done + ' articles in ' + Math.round((Date.now() - t0) / 1000) + ' s'); }
    save(j); paint(); ev('erp', { run: j.run, res: res, done: false, fast: j.fast });
  }
  /* ---------- ERP page-data mode ----------
     Some Issue screens keep every item with its stock inside the page (a script list, a hidden field, a drop-down).
     JV finds the article it just read in that data, learns which field is the name and which is the stock,
     checks 3 articles, and then reads every article from the page at once. */
  function pgSnip(t, i, n) { return String(t).slice(Math.max(0, i - n), i + n).replace(/\s+/g, ' '); }
  function pgRecs(arr, name, s, code) { // arr: array of objects or arrays -> map
    if (!Array.isArray(arr) || arr.length < 20) return null;
    var want = erpN(name), hit = null;
    for (var i = 0; i < arr.length && !hit; i++) { var r = arr[i]; if (!r || typeof r !== 'object') continue; for (var k in r) { if (typeof r[k] === 'string' && erpN(r[k]) === want) { hit = { r: r, nf: k }; break; } } }
    if (!hit) return null;
    var sf = null, cf = null; for (var k2 in hit.r) { var v = hit.r[k2]; if (k2 === hit.nf) continue; var n = numOf(v); if (sf == null && n != null && Math.abs(n - s) < 0.0005 && typeof v !== 'boolean') sf = k2; if (code && typeof v === 'string' && v.trim().toUpperCase() === code) cf = k2; }
    if (sf == null) return null;
    var M = {}, cnt = 0; arr.forEach(function (r) { if (!r || typeof r !== 'object') return; var nm = r[hit.nf], sv = numOf(r[sf]); if (typeof nm !== 'string' || sv == null) return; var key = erpN(nm); if (!M[key]) cnt++; M[key] = { s: sv, n: nm.trim(), c: cf != null ? String(r[cf] || '').trim().toUpperCase() : '' }; });
    return cnt >= 20 ? { M: M, n: cnt, how: 'fields ' + hit.nf + ' / ' + sf } : null;
  }
  function pgFromText(t, name, s, code) { // JSON inside text, or a delimited list
    if (!t || t.length < 200) return null;
    var want = erpN(name), up = t.toUpperCase(), i = up.indexOf(want); if (i < 0) return null;
    // JSON array around the hit
    var tries = [t.trim()]; var a = t.lastIndexOf('[', i), b = t.indexOf(']', i); while (a >= 0 && tries.length < 6) { var e = t.indexOf('];', i); var seg = t.slice(a, (e > 0 ? e : b) + 1); tries.push(seg); a = t.lastIndexOf('[', a - 1); }
    for (var x = 0; x < tries.length; x++) { try { var o = JSON.parse(tries[x]); if (o && typeof o.d === 'string') o = JSON.parse(o.d); var arrs = []; (function walk(v, d) { if (d > 4 || !v) return; if (Array.isArray(v)) { arrs.push(v); v.slice(0, 3).forEach(function (z) { walk(z, d + 1); }); } else if (typeof v === 'object') Object.keys(v).forEach(function (k) { walk(v[k], d + 1); }); })(o, 0);
        for (var y = 0; y < arrs.length; y++) { var r = pgRecs(arrs[y], name, s, code); if (r) { r.how = 'JSON · ' + r.how; return r; } } } catch (e) {} }
    // delimited records
    var RS = ['\n', '|', '~', ';', '#', '$', '^'], FS = [',', '|', '^', '~', ':', '$', '\t', '#', ';'];
    for (var p = 0; p < RS.length; p++) for (var q = 0; q < FS.length; q++) { if (RS[p] === FS[q]) continue;
      var recs = t.split(RS[p]); if (recs.length < 20) continue; var rows = recs.map(function (z) { return z.split(FS[q]); });
      var r2 = pgRecs(rows, name, s, code); if (r2) { r2.how = 'list split by "' + RS[p].replace('\n', '\\n') + '" and "' + FS[q].replace('\t', '\\t') + '" · ' + r2.how; return r2; } }
    return null;
  }
  function pageScan(name, s, code) {
    var hits = [], found = null, want = erpN(name), skip = /^(document|window|self|top|parent|frames|location|history|navigator|screen|localStorage|sessionStorage|JVS|JVFill|webkit|chrome|caches|indexedDB|crypto|performance|customElements|visualViewport|speechSynthesis|clientInformation|styleMedia|external|origin)$/;
    var tryArr = function (v, where) { if (found) return; try { var r = Array.isArray(v) ? pgRecs(v, name, s, code) : null; if (r) { r.how = where + ' · ' + r.how; found = r; } } catch (e) {} };
    var tryTxt = function (t, where) { if (found || !t || t.length < 200 || t.toUpperCase().indexOf(want) < 0) return; var i = t.toUpperCase().indexOf(want); hits.push(where + ' (' + t.length + ' chars): …' + pgSnip(t, i, 160) + '…'); try { var r = pgFromText(t, name, s, code); if (r) { r.how = where + ' · ' + r.how; found = r; } } catch (e) {} };
    // 1. jQuery autocomplete source on the Item Name box
    try { var ib = $('txtItem'), jq2 = window.jQuery; if (ib && jq2 && jq2(ib).autocomplete) { var src = null; try { src = jq2(ib).autocomplete('option', 'source'); } catch (e) {} if (Array.isArray(src)) { hits.push('autocomplete list on Item Name (' + src.length + ')'); tryArr(src, 'autocomplete'); } else if (typeof src === 'function') hits.push('autocomplete source function: ' + String(src).slice(0, 300)); } } catch (e) {}
    // 2. global variables
    try { Object.keys(window).forEach(function (k) { if (found || skip.test(k)) return; var v; try { v = window[k]; } catch (e) { return; } if (!v || typeof v === 'function' || v.nodeType || v === window) return;
      if (Array.isArray(v) && v.length >= 20) { var str = ''; try { str = JSON.stringify(v.slice(0, 50000)); } catch (e) {} if (str.toUpperCase().indexOf(want) >= 0) { hits.push('variable ' + k + ' (' + v.length + ' items): …' + pgSnip(str, str.toUpperCase().indexOf(want), 160) + '…'); tryArr(v, 'variable ' + k); } }
      else if (typeof v === 'string') tryTxt(v, 'variable ' + k);
      else if (typeof v === 'object') { try { var ks = Object.keys(v); if (ks.length >= 20) { var mk2 = ks.filter(function (z) { return erpN(z) === want; })[0]; if (mk2 && v[mk2] && typeof v[mk2] === 'object') { hits.push('lookup table ' + k + ' (' + ks.length + ' names)'); tryArr(ks.map(function (z) { var o = Object.assign({}, v[z]); o.__name = z; return o; }), 'lookup table ' + k); } } } catch (e) {}
        try { Object.keys(v).slice(0, 60).forEach(function (k2) { var v2 = v[k2]; if (Array.isArray(v2) && v2.length >= 20) { var s2 = ''; try { s2 = JSON.stringify(v2.slice(0, 50000)); } catch (e) {} if (s2.toUpperCase().indexOf(want) >= 0) { hits.push('variable ' + k + '.' + k2 + ' (' + v2.length + ')'); tryArr(v2, 'variable ' + k + '.' + k2); } } else if (typeof v2 === 'string') tryTxt(v2, 'variable ' + k + '.' + k2); }); } catch (e) {} } }); } catch (e) {}
    // 3. hidden fields and text areas
    [].slice.call(document.querySelectorAll('input[type=hidden],textarea')).forEach(function (h) { tryTxt(h.value, 'hidden field ' + (h.id || h.name)); });
    // 4. drop-downs / data lists that hold item names
    [].slice.call(document.querySelectorAll('select,datalist')).forEach(function (sel) { if (found || sel.options.length < 20) return; var o = [].slice.call(sel.options).filter(function (x) { return erpN(x.text) === want || erpN(x.value) === want; })[0]; if (!o) return;
      hits.push((sel.tagName.toLowerCase()) + ' ' + (sel.id || sel.name) + ' (' + sel.options.length + ' options): text "' + o.text + '" value "' + o.value + '"' + (o.attributes.length > 1 ? ' attrs ' + [].slice.call(o.attributes).map(function (a) { return a.name + '=' + a.value; }).join(' ').slice(0, 200) : ''));
      var rows = [].slice.call(sel.options).map(function (x) { var r = { text: x.text, value: x.value }; [].slice.call(x.attributes).forEach(function (a) { r['@' + a.name] = a.value; }); return r; }); tryArr(rows, (sel.tagName.toLowerCase()) + ' ' + (sel.id || sel.name)); });
    // 5. page scripts
    [].slice.call(document.scripts).forEach(function (sc, i) { tryTxt(sc.text, 'script #' + (i + 1)); });
    return { found: found, hits: hits };
  }
  function pgHandlers() { // what runs when a name is pasted (for the details file)
    var out = [], ib = $('txtItem'); if (!ib) return 'Item Name box not found';
    ['onchange', 'onblur', 'onkeyup', 'onkeydown', 'oninput', 'onfocusout'].forEach(function (a) { var v = ib.getAttribute(a); if (v) out.push(a + '="' + v.slice(0, 300) + '"'); });
    try { var ev2 = window.jQuery && jQuery._data && jQuery._data(ib, 'events'); if (ev2) Object.keys(ev2).forEach(function (t) { ev2[t].forEach(function (h) { out.push('jQuery ' + t + ': ' + String(h.handler).replace(/\s+/g, ' ').slice(0, 700)); }); }); } catch (e) {}
    try { var d = window.jQuery && jQuery._data && jQuery._data(document, 'events'); if (d) Object.keys(d).forEach(function (t) { d[t].forEach(function (h) { if (h.selector && /txtItem|item/i.test(h.selector)) out.push('jQuery ' + t + ' on ' + h.selector + ': ' + String(h.handler).replace(/\s+/g, ' ').slice(0, 700)); }); }); } catch (e) {}
    return out.length ? out.join('\n  ') : 'none found';
  }
  /* ---------- parallel Issue screens (fallback) ----------
     Hidden copies of the Issue screen inside this page. Each sets Issue · Department · Offline, then pastes, reads and clears
     its own articles. Starts with 3, adds 2 while speed improves, up to 3–10 depending on the phone's memory. */
  function fStock(d) { var ids = ['txtStock', 'txtstock', 'txtAvlStock', 'txtAvailableStock', 'ContentPlaceHolder1_txtStocktbl', 'ContentPlaceHolder1_txtStock', 'txtCurrentStock', 'txtStocktbl']; for (var i = 0; i < ids.length; i++) { var e = d.getElementById(ids[i]); if (e) return e; }
    var cb = d.getElementById('txtFinalCode'), tr = cb && cb.closest('tr'), tb = tr && tr.closest('table'); if (!tb) return null; var hd = [].slice.call(tb.querySelectorAll('td,th')).filter(function (x) { return /^\s*stock\s*\*?\s*:?\s*$/i.test(x.textContent || ''); })[0]; if (!hd) return null;
    var c = tr.children[[].indexOf.call(hd.parentElement.children, hd)]; return c ? c.querySelector('input,span') : null; }
  function fFire(el, t) { try { var w = el.ownerDocument.defaultView; el.dispatchEvent(new w.Event(t, { bubbles: true })); if (w.jQuery) w.jQuery(el).trigger(t); } catch (e) {} }
  function fClear(d) { var c = [].slice.call(d.querySelectorAll('input[type="submit"],input[type="button"],button,a')).filter(function (x) { return /^\s*clear\s*$/i.test(x.value || x.textContent || '') && !/reset/i.test(x.id || ''); }); return c[0] || null; }
  function fOk(d) { var b = [].slice.call(d.querySelectorAll('.ui-dialog button,.modal button,button,input[type=button]')).filter(function (x) { return /^\s*ok\s*$/i.test(x.value || x.textContent || '') && x.offsetParent; })[0]; if (b) { try { b.click(); } catch (e) {} } }
  async function erpFrames(j) {
    var res = j.res = j.res || {}, all = j.codes || [], q = all.filter(function (n) { return !res[n]; }), t0 = Date.now(), done = 0, stop = '', W = [], lastEv = 0, lastAdj = Date.now(), doneAtAdj = 0, loadFails = 0;
    if (!q.length) return;
    // safety: each hidden screen is a full CUIMS page. Keep the number small for the phone's memory, and if the last try
    // ended without finishing (the app was closed or the web engine ran out of memory), use half as many, or stop using them.
    var dm = navigator.deviceMemory || 4, cap = dm >= 8 ? 10 : dm >= 6 ? 8 : dm >= 4 ? 6 : 3, mk = null;
    try { mk = JSON.parse(localStorage.getItem('jvFrames') || 'null'); } catch (e) {}
    if (mk && mk.job === j.id) cap = Math.min(cap, Math.floor((mk.n || 4) / 2)); else if (j.fast && j.fast.mode === 'frames') cap = Math.min(cap, 3);
    if (cap < 2) { try { localStorage.removeItem('jvFrames'); } catch (e) {} j.frames = 'no'; j.fast = Object.assign(j.fast || {}, { phase: 'slow', mode: 'slow', why: 'Parallel screens were too heavy for this phone', wins: [] }); log(j, 'Parallel screens too heavy for this phone · one by one', true); save(j); ev('erp', { run: j.run, res: res, done: false, fast: j.fast }); return; }
    var target = Math.min(3, cap), best = { n: target, r: 0 };
    var mark = function (n) { try { localStorage.setItem('jvFrames', JSON.stringify({ job: j.id, at: Date.now(), n: n })); } catch (e) {} };
    mark(target);
    var host = document.getElementById('jvFrames'); if (!host) { host = document.createElement('div'); host.id = 'jvFrames'; host.style.cssText = 'position:fixed;left:-12000px;top:0;width:420px;height:800px;overflow:hidden;pointer-events:none'; document.body.appendChild(host); }
    j.fast = Object.assign(j.fast || {}, { mode: 'frames', phase: 'frames', lanes: target }); log(j, 'Parallel Issue screens · ' + q.length + ' articles'); save(j);
    function newWin(i) { var f = document.createElement('iframe'); f.style.cssText = 'width:400px;height:760px;border:0'; f.src = location.href.split('#')[0]; host.appendChild(f); var w = { i: i, f: f, n: '', v: '', st: 'load', at: Date.now(), cur: null, stop: false }; W.push(w); run1(w); return w; }
    async function wdoc(w, ms) { var t = Date.now(); while (Date.now() - t < (ms || 20000)) { if (stop || w.stop) return null; try { var d = w.f.contentDocument; if (d && d.readyState === 'complete' && d.getElementById && d.body && d.location.href !== 'about:blank') return d; } catch (e) { return null; } await sleep(250); } return null; }
    async function run1(w) {
      while (!stop && !w.stop) {
        var d = await wdoc(w); if (!d) { if (!stop && !w.stop) { loadFails++; w.st = 'fail'; if (loadFails > 6) stop = stop || 'Hidden Issue screens could not open'; } break; }
        try {
          fOk(d); if (/login/i.test(d.location.pathname) && !d.getElementById('txtItem')) { stop = 'CUIMS logged out'; break; }
          if (d.getElementById('DivInsert') && !d.getElementById('txtFinalCode')) { d.getElementById('DivInsert').click(); await sleep(600); continue; }
          var dt = d.getElementById('ContentPlaceHolder1_ddldoctype'); if (dt && dt.value !== 'Issue') { w.st = 'setup'; dt.value = 'Issue'; fFire(dt, 'change'); await sleep(900); continue; }
          var dep = d.getElementById('ContentPlaceHolder1_rblIssue_1'); if (dep && !dep.checked) { w.st = 'setup'; dep.click(); await sleep(900); continue; }
          var ity = d.getElementById('ddlIssueType') || d.getElementById('ContentPlaceHolder1_ddlIssueType'); if (ity && ity.value !== 'Offline') { w.st = 'setup'; ity.value = 'Offline'; fFire(ity, 'change'); await sleep(900); continue; }
          var ib = d.getElementById('txtItem'); if (!ib || !d.getElementById('txtFinalCode')) { await sleep(600); if (Date.now() - w.at > 40000) { w.at = Date.now(); w.f.src = location.href.split('#')[0]; } continue; }
          if (!w.cur) { var it = q.shift(); if (!it) break; w.cur = { n: it, t: 0 }; }
          var name = w.cur.n, want = erpN(name); w.n = name; w.v = 'reading…'; w.st = 'read';
          ib.focus(); ib.value = name; fFire(ib, 'input'); fFire(ib, 'change'); ib.blur(); fFire(ib, 'blur'); try { d.body.click(); } catch (e) {}
          var got = null, ts = Date.now();
          while (Date.now() - ts < 6000 && !stop) { await sleep(200); var d2 = w.f.contentDocument; if (!d2 || d2 !== d) break; var nm = d2.getElementById('txtItem'), sb = fStock(d2), nv = nm ? nm.value.trim() : '', sv = sb ? numOf(sb.value != null ? sb.value : sb.textContent) : null;
            if (nv && sv != null && erpN(nv).indexOf(want) >= 0) { var cb = d2.getElementById('txtFinalCode'); got = { s: sv, n: nv, c: cb ? cb.value.trim().toUpperCase() : '', u: ((d2.getElementById('txtUOM') || d2.getElementById('txtUnit') || {}).value || '').trim() }; break; } }
          if (got || Date.now() - ts >= 6000) { res[name] = got || { nf: 1 }; done++; w.v = got ? String(got.s) : 'not found'; w.cur = null; }
          else if (++w.cur.t >= 3) { res[name] = { nf: 1 }; done++; w.cur = null; }
          var d3 = w.f.contentDocument; var cl = d3 && fClear(d3); if (cl) { try { cl.click(); } catch (e) {} await sleep(350); } else { var ib3 = d3 && d3.getElementById('txtItem'); if (ib3) { ib3.value = ''; } }
        } catch (e) { await sleep(500); }
      }
      if (w.cur && !res[w.cur.n]) q.unshift(w.cur.n); w.cur = null; w.st = 'off';
    }
    for (var i = 0; i < target; i++) newWin(i + 1);
    while (true) {
      await sleep(1000);
      var jj = job(); if (!active(jj) || jj.paused) stop = stop || 'Paused';
      var live = W.filter(function (w) { return !w.stop && w.st !== 'off' && w.st !== 'fail'; });
      if (!q.length && !W.some(function (w) { return w.cur; })) break;
      if (stop && !W.some(function (w) { return w.st === 'read'; })) break;
      if (!stop && Date.now() - lastAdj > 45000 && q.length > 200) { var rate = (done - doneAtAdj) / ((Date.now() - lastAdj) / 1000);
        if (rate > best.r * 1.15) { best = { n: live.length, r: rate }; if (live.length < cap) { var add = Math.min(2, cap - live.length); for (var k = 0; k < add; k++) newWin(W.length + 1); mark(live.length + add); } }
        else if (live.length > best.n) { live.slice(best.n).forEach(function (w) { w.stop = true; }); }
        lastAdj = Date.now(); doneAtAdj = done; }
      if (Date.now() - lastEv > 1500) { lastEv = Date.now(); j.idx = all.filter(function (n) { return res[n]; }).length;
        j.fast = Object.assign(j.fast || {}, { mode: 'frames', phase: 'frames', lanes: live.length, best: best.n, rate: done / Math.max(1, (Date.now() - t0) / 1000), wins: live.slice(0, 32).map(function (w) { return { i: w.i, n: w.n, v: w.v, st: w.st }; }), note: stop || '' });
        save(j); paint(); ev('erp', { run: j.run, res: res, done: false, fast: j.fast }); }
    }
    W.forEach(function (w) { w.stop = true; try { w.f.src = 'about:blank'; w.f.remove(); } catch (e) {} }); try { host.remove(); } catch (e) {} try { localStorage.removeItem('jvFrames'); } catch (e) {}
    var left = all.filter(function (n) { return !res[n]; });
    j.codes = all.filter(function (n) { return res[n]; }).concat(left); j.idx = all.length - left.length;
    if (left.length) { j.frames = 'no'; j.fast = Object.assign(j.fast || {}, { phase: 'slow', mode: 'slow', why: (j.fast && j.fast.why ? j.fast.why + ' · ' : '') + (stop || 'Some articles left') + ' · the rest one by one', wins: [] }); log(j, 'Parallel screens stopped: ' + (stop || 'some left') + ' · ' + left.length + ' one by one', true); }
    else { j.frames = 'done'; j.fast.wins = []; log(j, 'Parallel screens done · ' + done + ' articles in ' + Math.round((Date.now() - t0) / 1000) + ' s'); }
    save(j); paint(); ev('erp', { run: j.run, res: res, done: false, fast: j.fast });
  }
  // paste the whole item name, click outside, read Stock, tap CLEAR. Never ADD.
  // every step is saved first, so a CUIMS reload (after the name or after CLEAR) never repeats an article
  async function erpByName(j, name) {
    var ib = $('txtItem'); if (!ib) pauseWith('Item Name box not found on the Issue screen');
    var now = Date.now(), es = j.es && j.es.n === name ? j.es : null, want = erpN(name);
    if (!es) { es = j.es = { n: name, st: 'paste', at: now }; save(j); }
    if (es.st === 'paste') {
      if (ib.value && erpN(ib.value) !== want) { ib.value = ''; var cb0 = $('txtFinalCode'); if (cb0) cb0.value = ''; }
      es.st = 'read'; es.at = Date.now(); j.es = es; save(j);
      if (!j.fastL) { erpHookPB(); ERPREC = []; ERPPB = null; }
      ib.focus(); ib.value = name;
      fire(ib, 'input'); fire(ib, 'change');
      if (jq) { try { jq(ib).trigger('change'); } catch (e) {} }
      ib.blur(); ib.dispatchEvent(new FocusEvent('blur', { bubbles: false })); ib.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      if (jq) { try { jq(ib).trigger('blur'); } catch (e) {} }
      try { document.body.click(); } catch (e) {}
      log(j, name + ': pasted, clicked outside');
      await idle(500); return;
    }
    if (es.st === 'read') {
      var got = null, t0 = Date.now();
      while (Date.now() - t0 < 2500) { var nm = $('txtItem'), sb = stockBox(), cb = $('txtFinalCode'), nv = nm ? nm.value.trim() : '', sv = sb ? numOf(sb.value != null ? sb.value : sb.textContent) : null;
        if (nv && sv != null && erpN(nv).indexOf(want) >= 0) { got = { s: sv, n: nv, c: cb ? cb.value.trim().toUpperCase() : '', u: (($('txtUOM') || $('txtUnit') || {}).value || '').trim() }; break; }
        await sleep(300); }
      if (!got && Date.now() - es.at < 9000) return 'wait';
      j = job(); j.res = j.res || {};
      if (got) { j.res[name] = got; log(j, name + ': stock ' + got.s + (got.c ? ' (' + got.c + ')' : '')); } else { j.res[name] = { nf: 1 }; log(j, name + ': no stock shown on the Issue screen', true); }
      if (!j.fast) { if (!j.fastL && !j.pageL && got) { var T = fastLearn(name, got, j); if (T && fastPut(T)) { j.fastL = 1; log(j, 'Learned how the Issue screen gets stock (' + T.k + ' · ' + T.slot.by + ')'); }
          else { var PS = null; try { PS = pageScan(name, got.s, got.c); } catch (e) {} if (PS && PS.found) { j.pageL = { how: PS.found.how, n: PS.found.n }; log(j, 'Stock found inside the page · ' + PS.found.n + ' items · ' + PS.found.how); }
            else log(j, 'Direct mode: ' + String(j.fdiag || '').split('\n')[4], true);
            j.fdiag = (j.fdiag || '') + '\n\nPage data: ' + (PS && PS.found ? 'FOUND · ' + PS.found.n + ' items · ' + PS.found.how : 'not found') + '\nPlaces that mention ' + name + ':\n  ' + ((PS && PS.hits.length) ? PS.hits.slice(0, 12).join('\n  ') : 'none') + '\nWhat runs on the Item Name box:\n  ' + pgHandlers(); } }
        if (got && (j.fastL || j.pageL)) j.fastS = (j.fastS || []).concat(name); }
      ERPREC = null;
      j.idx = (j.idx || 0) + 1; j.es = { n: name, st: 'clear', at: Date.now() }; save(j);
      if (j.idx % 20 === 0) ev('erp', { run: j.run, res: j.res, done: false });
      var cl = addRowClear(); if (cl) { try { cl.click(); } catch (e) {} }
      await idle(400);
      var ib2 = $('txtItem'); if (ib2 && ib2.value) { ib2.value = ''; var cb2 = $('txtFinalCode'); if (cb2) cb2.value = ''; }
      return;
    }
  }
  async function stepErp(j) {
    j.res = j.res || {}; j.idx = j.idx || 0;
    var code = (j.codes || [])[j.idx];
    if (!code) { j.phase = 'done'; save(j); ev('erp', { run: j.run, res: j.res, done: true }); setTimeout(function () { try { B.showApp(); } catch (e) {} }, 700); return 'stop'; }
    // Issue screen needs: Transaction Type = Issue, Issue To = Department, Issue Type = Offline. Only then the Add Items row (Code, Item Name, Stock) appears.
    autoOk();
    if ($('DivInsert') && !$('txtFinalCode')) { $('DivInsert').click(); await idle(600); }
    var dt = live('ContentPlaceHolder1_ddldoctype');
    if (dt && dt.value !== 'Issue') { guard(j, 'erpType'); dt.value = 'Issue'; fire(dt, 'change'); log(j, 'Transaction Type = Issue'); save(j); await idle(800); return; }
    var dep = $('ContentPlaceHolder1_rblIssue_1');
    if (dep && !dep.checked) { guard(j, 'erpDept'); dep.click(); log(j, 'Issue To = Department'); save(j); await idle(800); return; }
    var ity = live('ddlIssueType') || live('ContentPlaceHolder1_ddlIssueType');
    if (ity && ity.value !== 'Offline') { guard(j, 'erpOff'); ity.value = 'Offline'; fire(ity, 'change'); log(j, 'Issue Type = Offline'); save(j); await idle(800); return; }
    if (!$('txtFinalCode')) { j.tries.erpBox = (j.tries.erpBox || 0) + 1; save(j); if (j.tries.erpBox > 20) pauseWith('The Code box did not appear after Issue · Department · Offline. Check the page, then tap Resume.'); await sleep(600); return; }
    if (!j.ready) { j.ready = true; j.tries = {}; save(j); log(j, 'Issue screen ready · reading stock'); }
    if (j.byName) { if (j.es && j.es.st === 'clear') { j.es = null; save(j); var ibc = $('txtItem'); if (ibc && ibc.value) { var clb = addRowClear(); if (clb) { clb.click(); await idle(400); return; } ibc.value = ''; } }
      if (!j.fast && !j.fastPh) { j.fastPh = 1; save(j); ev('erp', { run: j.run, res: j.res, done: false, fast: { phase: 'learn' } }); }
      if (!j.fast && j.pageL && (j.fastS || []).length >= 3) { var S3 = j.fastS.slice(0, 3), s0 = j.res[S3[0]] || {}, PS2 = null; try { PS2 = pageScan(S3[0], s0.s, s0.c); } catch (e) {}
        var M = PS2 && PS2.found && PS2.found.M, bad = !M ? 'the page data was not found again' : S3.filter(function (n) { var a = j.res[n] || {}, b = M[erpN(n)]; return !b || Math.abs((a.s || 0) - b.s) > 0.0005; })[0];
        if (!bad) { var all = j.codes || [], hit = 0; all.forEach(function (n) { if (!j.res[n] && M[erpN(n)]) { var b = M[erpN(n)]; j.res[n] = { s: b.s, n: b.n, c: b.c }; hit++; } });
          var left = all.filter(function (n) { return !j.res[n]; }); j.codes = all.filter(function (n) { return j.res[n]; }).concat(left); j.idx = all.length - left.length;
          j.fast = { ok: 1, done: 1, mode: 'page', phase: 'fast', note: 'Read from the page', lanes: 0, rate: 0 }; save(j); log(j, 'Read ' + hit + ' articles from the page at once' + (left.length ? ' · ' + left.length + ' not in the page list, checking those on the screen' : ''));
          ev('erp', { run: j.run, res: j.res, done: false, fast: j.fast }); paint(); return; }
        j.pageL = null; j.fdiag = (j.fdiag || '') + '\nPage data check failed: ' + bad; log(j, 'Page data did not match: ' + bad, true); }
      if (!j.fast && (j.fastS || []).length >= 3 && j.fastL) { ev('erp', { run: j.run, res: j.res, done: false, fast: { phase: 'test' } }); FTDIAG = []; var ft = await fastTest(j); j = job(); if (ft) { j.fast = ft; if (ft.no) { ft.tdiag = 'Test: ' + ft.why + (FTDIAG.length ? '\n' + FTDIAG.join('\n') : ''); j.fdiag = (j.fdiag || '') + '\n' + ft.tdiag; } save(j); log(j, ft.ok ? 'Direct mode works on this screen' : 'Direct mode not possible: ' + ft.why, !ft.ok); ev('erp', { run: j.run, res: j.res, done: false, fast: ft.ok ? { phase: 'fast', ok: 1, lanes: ft.lanes, mode: 'direct' } : { phase: 'slow', why: ft.why, diag: j.fdiag } }); } }
      if (!j.fast && !j.fastL && !j.pageL && (j.idx || 0) >= Math.min(4, Math.max(1, (j.codes || []).length - 1))) { j.fast = { no: 1, why: 'CUIMS did not show how it gets the stock' }; save(j); ev('erp', { run: j.run, res: j.res, done: false, fast: { phase: 'slow', why: j.fast.why, diag: j.fdiag } }); }
      if (j.fast && j.fast.ok && !j.fast.done) { await erpFastRun(j); return; }
      if (j.fast && (j.fast.no || j.fast.done) && !j.frames && window.top === window && (j.codes || []).length - (j.idx || 0) > 2) { await erpFrames(j); return; }
      return await erpByName(j, code); }
    var cb = $('txtFinalCode');
    var nm = $('txtItem'), sb = stockBox();
    var prevName = nm ? nm.value : '';
    cb.value = code; fire(cb, 'change');
    await idle(400);
    var got = null, t0 = Date.now();
    while (Date.now() - t0 < 7000) { nm = $('txtItem'); sb = stockBox(); var nv = nm ? nm.value.trim() : '', sv = sb ? numOf(sb.value != null ? sb.value : sb.textContent) : null;
      if (nv && sv != null && (cb.value.trim().toUpperCase() === code.toUpperCase())) { got = { s: sv, n: nv, u: (($('txtUOM') || $('txtUnit') || {}).value || '').trim() }; if (nv !== prevName || Date.now() - t0 > 1500) break; }
      await sleep(250); }
    if (batchOpen && batchOpen()) { try { var cl = [].slice.call(document.querySelectorAll('button,input[type=button],a')).filter(function (x) { return vis(x) && /^\s*(close|cancel|×)\s*$/i.test(x.value || x.textContent || ''); })[0]; if (cl) cl.click(); } catch (e) {} }
    if (got) { j.res[code] = got; log(j, code + ': stock ' + got.s); } else { j.res[code] = { nf: 1 }; log(j, code + ': not found on the Issue screen', true); }
    j.idx++; save(j);
    if (j.idx % 20 === 0) ev('erp', { run: j.run, res: j.res, done: false });
    return;
  }
  async function stepNames(j) {
    j.names = j.names || {}; j.missing = j.missing || []; j.idx = j.idx || 0;
    var code = (j.codes || [])[j.idx];
    if (!code) { j.phase = 'done'; save(j); ev('names', { names: j.names, missing: j.missing }); setTimeout(function () { try { B.showApp(); } catch (e) {} }, 700); return 'stop'; }
    if (!j.ready) { if ($('DivInsert')) $('DivInsert').click(); var dt = live('ContentPlaceHolder1_ddldoctype'); if (dt && dt.value !== 'Issue') { dt.value = 'Issue'; fire(dt, 'change'); await idle(600); return; }
      var dep = $('ContentPlaceHolder1_rblIssue_1'); if (dep && !dep.checked) { dep.click(); await idle(600); return; } j.ready = true; save(j); }
    var rc = $('txtIssueTo') || empBox(); if (!rc) pauseWith('Received By box not found');
    var isE = /^E/i.test(code), label = isE ? code.toUpperCase() : 'GA' + code, typed = isE ? label : code, re = new RegExp('\\b' + label + '\\b', 'i');
    var key = function (el, type, ch) { var kc = ch ? ch.charCodeAt(0) : 0; el.dispatchEvent(new KeyboardEvent(type, { key: ch, keyCode: kc, which: kc, bubbles: true })); if (jq) { try { jq(el).trigger(jq.Event(type, { keyCode: kc, which: kc })); } catch (e) {} } };
    rc.focus(); rc.value = ''; fire(rc, 'input');
    for (var i = 0; i < typed.length; i++) { var ch = typed[i]; rc.value += ch; key(rc, 'keydown', ch); key(rc, 'keypress', ch); fire(rc, 'input'); key(rc, 'keyup', ch); await sleep(110); }
    if (jq) { try { jq(rc).autocomplete('search', rc.value); } catch (e) {} }
    var found = '', t0 = Date.now();
    while (Date.now() - t0 < 7000 && !found) { document.querySelectorAll('li,a,div,span,td').forEach(function (el) { if (found || el === rc || el.offsetParent === null || bar.contains(el)) return; var t = (el.textContent || '').trim(); if (t.length > 160 || !re.test(t)) return; if (Array.prototype.some.call(el.children, function (c) { return re.test(c.textContent || '') && c.offsetParent !== null; })) return; found = t; }); if (!found) await sleep(250); }
    if (found) j.names[code] = found.replace(re, '').replace(/\s*\((?:[^()]|\([^()]*\))*\)\s*$/, '').replace(/^[\s\-–:|,]+|[\s\-–:|,]+$/g, '').trim() || found; else j.missing.push(code);
    rc.value = ''; fire(rc, 'input'); try { document.body.click(); } catch (e) {}
    j.idx++; save(j); log(j, label + ': ' + (found ? j.names[code] : 'not in the CUIMS list')); return;
  }

  /* ---------- read-only verification (Show Transactions → SHOW) ---------- */
  function txRows() {
    var sec = $('divSearchSection') || document; var out = [];
    [].slice.call(sec.querySelectorAll('tr')).forEach(function (tr) {
      var tds = tr.querySelectorAll('td'); if (tds.length < 5) return;
      var serial = '', idx = -1; for (var k = 0; k < tds.length; k++) { var t = tds[k].textContent.trim(); if (/^\d{3,9}$/.test(t)) { serial = t; idx = k; break; } }
      if (!serial) return;
      var desc = (tds[idx + 2] || {}).textContent || '', by = (tds[idx + 3] || {}).textContent || '', dt = (tds[idx + 4] || {}).textContent || '';
      var sm = desc.match(/Slip\s*No\s*:\s*([^\s)]+)/i), rm = desc.match(/(?:Received|Returned)?\s*By\s*(GA\d{6}|E\d{1,5})\b/i) || desc.match(/\b(GA\d{6}|E\d{1,5})\b/i);
      var btn = tr.querySelector('input[type=submit],input[type=button],a,button');
      var codes = (desc.match(/\b(?:GA\d{6}|E\d{1,5})\b/gi) || []).map(function (x) { return x.toUpperCase().replace(/^GA/, ''); });
      out.push({ codes: codes, serial: serial, mode: ((tds[idx + 1] || {}).textContent || '').trim(), desc: desc.replace(/\s+/g, ' ').trim(), slip: sm ? sm[1].trim() : '', rcv: rm ? rm[1].replace(/^GA/i, '') : '', entryBy: by.replace(/\s+/g, ' ').trim(), entryDate: dt.replace(/\s+/g, ' ').trim(), isReturn: /return/i.test(desc), btnId: btn ? btn.id : '' });
    });
    var seen = {}; out = out.filter(function (r) { if (seen[r.serial]) return false; seen[r.serial] = 1; return true; });
    return out;
  }
  function serialBox() { return $('ContentPlaceHolder1_txtSerialNoS') || rowFor(/^Serial\s*No$/i); }
  async function txSearch(o) {
    if ($('DivUpdate')) $('DivUpdate').click();
    var s = $('ContentPlaceHolder1_txtSlipOrRequisitionNoS'), bt = $('btnSearch'), sn = serialBox();
    if (!bt) pauseWith('Show Transactions search not found');
    if ($('ContentPlaceHolder1_txtFromDateS')) $('ContentPlaceHolder1_txtFromDateS').value = o.from;
    if ($('ContentPlaceHolder1_txtToDateS')) $('ContentPlaceHolder1_txtToDateS').value = o.to;
    if (s) s.value = o.slip || ''; if (sn) sn.value = o.serial || '';
    bt.click(); await idle(700);
  }
  function readShown() {
    var val = function (el) { if (!el) return ''; if (el.tagName === 'SELECT') return el.selectedIndex >= 0 ? el.options[el.selectedIndex].text.trim() : ''; return String(el.value || '').trim(); };
    var it = $('ContentPlaceHolder1_ddlIssueType') || rowFor(/^Issue\s*Type/i);
    var slip = ''; var td = it ? it.closest('td') : null; if (td) [].slice.call(td.querySelectorAll('input')).forEach(function (x) { if (x.value && x.value.trim()) slip = x.value.trim(); });
    if (!slip) { var sb = $('ContentPlaceHolder1_txtSlipNo'); if (sb) slip = sb.value.trim(); }
    var items = [].slice.call(document.querySelectorAll('[id^="ContentPlaceHolder1_grdselecteditems_lblFinalCode_"]')).map(function (sp) { var r = gridRow(sp.textContent.trim()); return r ? { code: r.code.toUpperCase(), qty: r.qty, remark: r.remark, name: r.name } : null; }).filter(Boolean);
    var empF = rowFor(/^(By\s*)?Employee\s*:?$/i), emm = String(val(empF)).toUpperCase().match(/\bE\d{1,5}\b|\d{6}/), em = emm ? emm[0] : '';
    var all = {}; [].slice.call(document.querySelectorAll('input,select,textarea')).forEach(function (x) { var t = x.tagName === 'SELECT' ? (x.selectedIndex >= 0 ? x.options[x.selectedIndex].text : '') : (x.value || ''); (String(t).match(/\b(?:GA\s*\d{6}|E\d{1,5})\b/gi) || []).forEach(function (c) { var u = c.toUpperCase().replace(/\s+/g, ''); all[/^E/.test(u) ? u : u.replace(/\D/g, '')] = 1; }); });
    return { allCodes: Object.keys(all), emp: em, type: val($('ContentPlaceHolder1_ddldoctype')), pa: val($('ContentPlaceHolder1_ddlProjectArea') || rowFor(/^Project\s*Area/i)), rcv: val(rowFor(/^Rec\w*\s*By/i) || empBox()).replace(/^GA/i, '').slice(0, 6), slip: slip, issueType: val(it), dept: val($('ContentPlaceHolder1_ddldepartment')), date: val(rowFor(/^Date\*?:?$/i)), items: items };
  }
  async function stepVerify(j) {
    j.res = j.res || {}; j.idx = j.idx || 0;
    if (j.day && !j.dayDone) {
      if (!j.daySearched) { j.daySearched = true; save(j); log(j, 'Listing all transactions of ' + j.day.label); await txSearch({ from: j.day.us, to: j.day.to || j.day.us }); return; }
      j.dayRows = txRows(); j.dayDone = true;
      var have = {}, hs = {}; j.targets.forEach(function (t) { if (t.serial) have[t.serial] = 1; if (t.slip) hs[String(t.slip).toUpperCase()] = 1; });
      var ig = j.ignore || { serials: [], people: [] }; var pc = function (t) { var m = String(t || '').match(/GA\d{6}/i); return m ? m[0].toUpperCase() : ''; };
      j.dayRows.forEach(function (r) { if (ig.serials.indexOf(r.serial) >= 0 || (pc(r.entryBy) && ig.people.indexOf(pc(r.entryBy)) >= 0)) return; if (!have[r.serial] && !(r.slip && hs[r.slip.toUpperCase()])) { j.targets.push({ key: 'x' + r.serial, serial: r.serial, slip: r.slip, from: j.day.us, to: j.day.us, extra: true }); have[r.serial] = 1; } });
      save(j); log(j, j.dayRows.length + ' transactions found on CUIMS'); return;
    }
    var t = j.targets[j.idx];
    if (!t) { j.phase = 'done'; save(j); log(j, 'Verification finished'); ev('verified', { res: j.res, dayRows: j.dayRows || [], scope: j.scope }); setTimeout(function () { try { B.showApp(); } catch (e) {} }, 900); return 'stop'; }
    if (!t.st) { t.st = 'list'; save(j); log(j, 'Looking up ' + (t.serial ? 'Serial ' + t.serial : 'Slip ' + t.slip)); await txSearch({ from: t.from, to: t.to, serial: t.serial, slip: t.serial ? '' : t.slip }); return; }
    if (t.st === 'list') {
      var rows = txRows(), hit = rows.filter(function (r) { return t.serial ? r.serial === t.serial : r.slip.toUpperCase() === String(t.slip).toUpperCase(); });
      if (!hit.length) { t.tries = (t.tries || 0) + 1; if (t.tries < 3) { await sleep(900); save(j); return 'wait'; } j.res[t.key] = { found: false, serial: t.serial, slip: t.slip }; j.idx++; save(j); return; }
      var ds = hit.map(function (h) { return h.serial; }).filter(function (x, i, a) { return a.indexOf(x) === i; }); if (ds.length > 1) t.multi = ds;
      var h = hit[0]; t.list = h; t.serial = h.serial; t.st = 'show'; save(j);
      var b = h.btnId ? $(h.btnId) : null;
      if (!b) { j.res[t.key] = { found: true, list: h, items: null, note: 'SHOW button not found' }; j.idx++; save(j); return; }
      log(j, 'Opening Serial ' + h.serial); b.click(); await idle(900); return;
    }
    if (t.st === 'show') {
      var got = readShown(); t.waits = (t.waits || 0) + 1;
      if (!got.items.length && t.waits < 8) { save(j); await sleep(700); return 'wait'; }
      j.res[t.key] = { found: true, list: t.list, shown: got, multi: t.multi || null, extra: !!t.extra };
      j.idx++; save(j); log(j, 'Serial ' + t.serial + ': ' + got.items.length + ' articles read'); return;
    }
  }

  /* ---------- main steps ---------- */
  async function stepDup(j) {
    if (!j.dupSearched) { j.dupSearched = true; save(j); log(j, 'Checking ' + j.slip + ' on Show Transactions'); await searchSlip(j); return; }
    var hit = findSlip(j.slip);
    if (hit) { j.phase = 'dupfound'; j.dupSerial = hit.serial; save(j); log(j, j.slip + ' already on CUIMS, Serial ' + hit.serial, true); ev('duplicate', { serial: hit.serial }); return 'stop'; }
    j.phase = 'fill'; save(j); log(j, j.slip + ' is new, filling the form');
    if ($('DivInsert')) $('DivInsert').click();
  }

  async function act(j, k, label, fn) { guard(j, k); await fn(); await idle(); }

  function rowFor(re) {
    var tds = [].slice.call(document.querySelectorAll('td,th,span,label,div')).filter(function (x) { return x.children.length <= 1 && re.test((x.textContent || '').trim()); });
    for (var i = 0; i < tds.length; i++) { var td = tds[i].closest('td') || tds[i]; var n = td.nextElementSibling; while (n) { var f = n.querySelector('input:not([type=hidden]),select'); if (f) return f; n = n.nextElementSibling; } }
    return null;
  }
  function empBox() { var r = $('txtIssueTo'); if (r && r.offsetParent !== null) return r; return rowFor(/^By\s*Employee/i) || r; }
  function declBox() {
    var cbs = [].slice.call(document.querySelectorAll('input[type=checkbox]')).filter(function (c) { var t = ((c.closest('td,tr,div') || {}).textContent || '') + ' ' + (c.id || ''); return /declar/i.test(t); });
    return cbs[0] || null;
  }
  async function returnHead(j) {
    if (!j.tabbed) { j.tabbed = true; save(j); if ($('DivInsert')) $('DivInsert').click(); await sleep(600); return false; }
    var dt = live('ContentPlaceHolder1_ddldoctype'); if (!dt) pauseWith('Transaction Type box not ready');
    var ro = Array.prototype.find.call(dt.options, function (o) { return /^return$/i.test(o.text.trim()) || /^return$/i.test(o.value); });
    if (!ro) pauseWith('"Return" is not in the Transaction Type list');
    if (dt.value !== ro.value) { await act(j, 'rtype', 'Transaction Type', function () { dt.value = ro.value; fire(dt, 'change'); }); log(job(), 'Transaction Type = Return'); return false; }
    var dep = $('ContentPlaceHolder1_rblIssue_1') || [].slice.call(document.querySelectorAll('input[type=radio]')).find(function (r) { var l = document.querySelector('label[for="' + r.id + '"]'); return l && /department/i.test(l.textContent); });
    if (!dep) pauseWith('Department option not found');
    if (!dep.checked) { await act(j, 'rdept', 'Return From', function () { dep.click(); }); log(job(), 'Return From = Department'); return false; }
    var dc = declBox();
    if (!dc) { j.tries.decl = (j.tries.decl || 0) + 1; save(j); if (j.tries.decl > 15) pauseWith('Declaration tick box not found'); await sleep(600); return false; }
    if (!dc.checked) { await act(j, 'decl', 'Declaration', function () { dc.click(); }); log(job(), 'Declaration ticked'); return false; }
    var rc = empBox(); if (!rc) pauseWith('By Employee box not found');
    if (rc.value.indexOf(j.rcv) < 0) { await pickReceiver(j, rc); return false; }
    var dp = live('ContentPlaceHolder1_ddldepartment'); if (!dp) pauseWith('Department box is disabled');
    if (dp.value !== '1366') { await act(j, 'dep', 'Department', function () { dp.value = '1366'; fire(dp, 'change'); }); log(job(), 'Department = HOSTEL MESS (GA)'); return false; }
    return true;
  }
  async function stepFill(j) {
    if (j.kind === 'return') { if (!(await returnHead(j))) return; } else {
    var dt = live('ContentPlaceHolder1_ddldoctype'); if (!dt) pauseWith('Transaction Type box not ready');
    if (dt.value !== 'Issue') { await act(j, 'type', 'Transaction Type', function () { dt.value = 'Issue'; fire(dt, 'change'); }); log(job(), 'Transaction Type = Issue'); return; }
    var dep = $('ContentPlaceHolder1_rblIssue_1'); if (!dep) pauseWith('Department option not found');
    if (!dep.checked) { await act(j, 'dept', 'Issue To', function () { dep.click(); }); log(job(), 'Issue To = Department'); return; }
    var it = live('ddlIssueType'); if (!it) pauseWith('Issue Type box is disabled');
    if (it.value !== 'Offline') { await act(j, 'itype', 'Issue Type', function () { it.value = 'Offline'; fire(it, 'change'); }); log(job(), 'Issue Type = Offline'); return; }
    var sb = $('ContentPlaceHolder1_txtRequisitonSlipno') || document.querySelector('input[id*="RequisitonSlipno"]');
    if (!sb) { j.tries.slipbox = (j.tries.slipbox || 0) + 1; save(j); if (j.tries.slipbox > 20) pauseWith('Slip No box not found on CUIMS'); await sleep(700); return; }
    if (sb.value.trim() !== j.slip) { await act(j, 'slip', 'Slip No', function () { sb.value = j.slip; fire(sb, 'change'); }); log(job(), 'Slip No = ' + j.slip); return; }

    var rc = $('txtIssueTo'); if (!rc) pauseWith('Received By box not found');
    if (rc.value.indexOf(j.rcv) < 0) { await pickReceiver(j, rc); return; }

    var dp = live('ContentPlaceHolder1_ddldepartment'); if (!dp) pauseWith('Department box is disabled');
    if (dp.value !== '1366') { await act(j, 'dep', 'Department', function () { dp.value = '1366'; fire(dp, 'change'); }); log(job(), 'Department = HOSTEL MESS (GA)'); return; }
    var mt = live('ContentPlaceHolder1_ddlMaintenance');
    if (mt && mt.value !== 'N') { await act(j, 'mnt', 'Maintenance', function () { mt.value = 'N'; fire(mt, 'change'); }); log(job(), 'Maintenance = No'); return; }
    var pa = $('ContentPlaceHolder1_ddlProject');
    var op = pa && Array.prototype.find.call(pa.options, function (o) { return o.text.trim().toUpperCase() === String(j.store).trim().toUpperCase(); });
    if (!op) pauseWith('Project Area "' + j.store + '" is not in the CUIMS list');
    if (pa.value !== op.value) { await act(j, 'pa', 'Project Area', function () { pa.value = op.value; fire(pa, 'change'); }); log(job(), 'Project Area = ' + op.text.trim()); return; }
    }

    var next = curItem(j);
    if (!next) return finishCheck(j);
    j = job(); j.ist = j.ist || {};
    var st = j.ist[next.code] || {};
    var age = Date.now() - (st.at || 0);
    function mark(stage) { var jj = job(); jj.ist = jj.ist || {}; jj.ist[next.code] = { s: stage, at: Date.now(), n: ((jj.ist[next.code] || {}).n || 0) + (stage === st.s ? 1 : 0) }; save(jj); }
    function tooMany() { var jj = job(); var x = (jj.ist || {})[next.code] || {}; if ((x.n || 0) >= 3) pauseWith(next.code + ': CUIMS did not accept this item after 3 tries. Check the page, then tap Resume or Skip.'); }

    // batch popup is open: fill first box once, then wait for the row
    if (batchOpen()) {
      if (st.s === 'batch' && age < 20000) { await sleep(600); return 'wait'; }
      tooMany();
      var fc = $('ContentPlaceHolder1_gvBatch_lblFinalCode_0');
      if (fc && fc.textContent.trim().toUpperCase() !== next.code.toUpperCase()) pauseWith('Batch popup shows ' + fc.textContent.trim() + ' instead of ' + next.code);
      var q0 = $('ContentPlaceHolder1_gvBatch_txtQuantity_0');
      q0.value = String(next.qty); fire(q0, 'change');
      if (typeof window.CalculateQty === 'function') { try { CalculateQty(); } catch (e) {} }
      mark('batch');
      $('ContentPlaceHolder1_btnAddToGrid').click();
      await idle(500);
      for (var w = 0; w < 40 && !gridRow(next.code); w++) await sleep(250);
      var r = gridRow(next.code);
      if (r) {
        if (r.bal < 0) pauseWith(next.code + ': balance stock below zero on CUIMS (' + r.bal + '). Skip it or check stock.');
        log(job(), next.code + ' ' + (r.name || '') + ' × ' + next.qty + ' added' + (next.remark ? ', remark added' : ''));
        ev('progress', { code: next.code, stock: r.stock });
      }
      return;
    }
    // ADD was tapped: wait for the popup or the row
    if (st.s === 'add' && age < 15000) { await sleep(500); return 'wait'; }
    // batch Add was tapped and popup closed: give the row time to appear
    if (st.s === 'batch' && age < 20000) { await sleep(500); return 'wait'; }

    var cb = $('txtFinalCode'), nm = $('txtItem');
    if (!cb) pauseWith('Code box not found');
    var named = nm && nm.value.trim();
    if (cb.value.trim().toUpperCase() !== next.code.toUpperCase() || !named) {
      if (st.s === 'code' && age < 9000) { await sleep(500); return 'wait'; }
      tooMany();
      mark('code');
      cb.value = next.code; fire(cb, 'change');
      await idle(400);
      for (var t = 0; t < 30; t++) { if (batchOpen() || (($('txtItem') || {}).value || '').trim()) break; await sleep(250); }
      if (!batchOpen() && !(($('txtItem') || {}).value || '').trim() && (job().ist[next.code] || {}).n >= 2) pauseWith(next.code + ': CUIMS did not find this item code. Skip it or check the code.');
      return;
    }
    tooMany();
    $('txtquantity').value = String(next.qty);
    var rm = $('ContentPlaceHolder1_txtitemremarks'); if (rm) rm.value = next.remark || '';
    mark('add');
    $('ContentPlaceHolder1_btnadd').click();
    await idle(400);
    for (var u = 0; u < 40; u++) { if (batchOpen() || gridRow(next.code)) break; await sleep(250); }
  }

  async function pickReceiver(j, rc) {
    guard(j, 'rcv');
    var isE = /^E\d+$/i.test(j.rcv), code = isE ? String(j.rcv).toUpperCase() : 'GA' + j.rcv, re = new RegExp('\\b' + code + '\\b', 'i'), typed = isE ? code : j.rcv;
    var key = function (el, type, ch) { var kc = ch ? ch.charCodeAt(0) : 0; el.dispatchEvent(new KeyboardEvent(type, { key: ch, keyCode: kc, which: kc, bubbles: true })); if (jq) { try { jq(el).trigger(jq.Event(type, { keyCode: kc, which: kc })); } catch (e) {} } };
    rc.focus(); rc.value = ''; fire(rc, 'input');
    for (var i = 0; i < typed.length; i++) { var ch = typed[i]; rc.value += ch; key(rc, 'keydown', ch); key(rc, 'keypress', ch); fire(rc, 'input'); key(rc, 'keyup', ch); await sleep(120); }
    if (jq) { try { jq(rc).autocomplete('search', rc.value); } catch (e) {} }
    var cands = function () {
      var out = [];
      document.querySelectorAll('li,a,div,span,td').forEach(function (el) {
        if (el === rc || el.offsetParent === null || bar.contains(el)) return;
        var t = (el.textContent || '').trim(); if (t.length > 160 || !re.test(t)) return;
        if (Array.prototype.some.call(el.children, function (c) { return re.test(c.textContent || '') && c.offsetParent !== null; })) return;
        out.push(el);
      });
      return out;
    };
    var list = [], t0 = Date.now();
    while (Date.now() - t0 < 8000) { list = cands(); if (list.length) break; await sleep(250); }
    if (!list.length) pauseWith('No receiver ' + code + ' in the CUIMS list. Pick it yourself in Received By, then tap Resume.');
    var best = (isE ? null : list.find(function (el) { return /\(GA\)/i.test(el.textContent); })) || list[0];
    var label = best.textContent.trim();
    j = job(); j.rname = label.replace(re, '').replace(/\s*\((?:[^()]|\([^()]*\))*\)\s*$/, '').replace(/^[\s\-–:|,]+|[\s\-–:|,]+$/g, '').trim(); save(j);
    log(j, 'Receiver: ' + label);
    var tgt = best.closest('li') || best;
    [tgt, best].forEach(function (t) { ['mouseover', 'mouseenter', 'mousemove', 'mousedown', 'mouseup', 'click'].forEach(function (e) { t.dispatchEvent(new MouseEvent(e, { bubbles: true, cancelable: true, view: window })); }); });
    if (jq) { try { jq(best).trigger('mouseenter').trigger('mousedown').trigger('click'); jq(tgt).trigger('mouseenter').trigger('click'); } catch (e) {} }
    await sleep(600);
    if (!re.test(rc.value) && jq) {
      var items = tgt.parentElement ? Array.prototype.slice.call(tgt.parentElement.children) : [];
      var idx = Math.max(0, items.indexOf(tgt));
      for (var k = 0; k <= idx; k++) { try { jq(rc).trigger(jq.Event('keydown', { keyCode: 40, which: 40 })); } catch (e) {} await sleep(120); }
      try { jq(rc).trigger(jq.Event('keydown', { keyCode: 13, which: 13 })); } catch (e) {}
      await sleep(600);
    }
    if (!re.test(rc.value)) rc.value = label;
    fire(rc, 'change');
    await idle();
  }

  function finishCheck(j) {
    var bad = [], rows = [];
    j.items.filter(function (x) { return !x.skip; }).forEach(function (x) {
      var r = gridRow(x.code);
      if (!r) bad.push(x.code + ' missing');
      else { rows.push(r); if (Math.abs(r.qty - parseFloat(x.qty)) > 0.0005) bad.push(x.code + ' qty ' + r.qty + ' (plan ' + x.qty + ')'); if (r.bal < 0) bad.push(x.code + ' balance ' + r.bal); }
    });
    if (bad.length) pauseWith('Preview check failed: ' + bad.join('; '));
    j = job(); j.phase = 'await'; j.rows = rows; save(j);
    log(j, 'Preview check passed, ' + rows.length + ' rows match');
    ev('filled', { rows: rows });
    hookSubmit();
    return 'stop';
  }

  function hookSubmit() {
    var s = $('ContentPlaceHolder1_btnsubmit');
    if (s && !s.__jv) { s.__jv = true; s.addEventListener('click', function () { var j = job(); if (j && j.phase === 'await') { toCapture(j, 'SUBMIT tapped, finding the Serial No'); setTimeout(kick, 1500); } }, true); }
    var r = $('ContentPlaceHolder1_btnreset');
    if (r && !r.__jv) { r.__jv = true; r.addEventListener('click', function () { var j = job(); if (active(j) && ['fill', 'await'].indexOf(j.phase) >= 0) { j.phase = 'fill'; j.paused = true; j.pauseMsg = 'form was reset. Tap Resume to fill again.'; j.tries = {}; save(j); } }, true); }
  }

  function pageSerial() {
    var m = (($('ContentPlaceHolder1_lblmsg') || {}).textContent || '');
    var x = m.match(/(?:serial|issue)\D{0,20}(\d{4,8})/i);
    return x ? x[1] : '';
  }
  function showErr(msg) {
    if (WHO !== 'mgr' && funOn(job()) ) { ui.errMsg = msg; showErrKitty(); return; }
    showErrReal(msg);
  }
  function showErrKitty() {
    if (B.kitty) { ui.kErr = true; hideErrDom(); paint(); return; }
    var d = document.getElementById('jvErrDlg'); if (!d) { d = document.createElement('div'); d.id = 'jvErrDlg'; (document.body || document.documentElement).appendChild(d); }
    d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(60,40,90,.35);font-family:' + F);
    d.innerHTML = '<div style="width:100%;max-width:420px;background:#fff;border-radius:28px;padding:22px 20px 18px;box-shadow:0 30px 70px rgba(0,0,0,.3);text-align:center"><div style="width:96px;height:96px;margin:0 auto 10px;border-radius:50%;background:#FFE1E6;display:flex;align-items:center;justify-content:center;font-size:56px">🙀</div><b style="display:block;font:800 20px ' + F + ';color:#141414">Kitty needs your attention</b><span style="display:block;font:600 14px ' + F + ';color:#6E6B7B;margin-top:4px">Peek with your fingerprint to see what happened.</span>' +
      '<div style="display:flex;gap:8px;margin-top:16px"><button type="button" id="jvErrLater" style="flex:1;height:50px;border-radius:99px;border:1.5px solid #E2DFEA;background:#fff;font:700 15px ' + F + ';color:#141414">Later</button><button type="button" id="jvErrPeek" style="flex:2;height:50px;border-radius:99px;border:0;background:#141414;color:#fff;font:800 15px ' + F + '">🔒 Peek</button></div></div>';
    d.querySelector('#jvErrLater').onclick = function (e) { e.stopPropagation(); hideErr(); };
    d.querySelector('#jvErrPeek').onclick = function (e) { e.stopPropagation(); needAuth('peek'); };
  }
  function showErrReal(msg) {
    var d = document.getElementById('jvErrDlg'); if (!d) { d = document.createElement('div'); d.id = 'jvErrDlg'; (document.body || document.documentElement).appendChild(d); }
    d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(15,10,30,.55);font-family:' + F);
    d.innerHTML = '<div style="width:100%;max-width:420px;background:#fff;border-radius:28px;padding:22px 20px 18px;box-shadow:0 30px 70px rgba(0,0,0,.35)">' +
      '<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px"><span style="width:48px;height:48px;border-radius:50%;background:#FFE4EA;color:#C0264A;display:flex;align-items:center;justify-content:center;font:900 26px ' + F + '">!</span><span><b style="display:block;font:800 19px ' + F + ';color:#141414">CUIMS showed an error</b><span style="font:600 13px ' + F + ';color:#6E6B7B">Nothing new was saved. Fix it, then SUBMIT again.</span></span></div>' +
      '<div style="background:#FFF0F3;border:1.5px solid #F4C6D0;border-radius:18px;padding:14px 16px;font:600 15.5px/1.45 ' + F + ';color:#7A1230;white-space:pre-wrap;word-break:break-word;max-height:40vh;overflow:auto">' + esc(msg) + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:14px"><button type="button" id="jvErrCopy" style="flex:1;height:50px;border-radius:99px;border:1.5px solid #E2DFEA;background:#fff;font:700 15px ' + F + ';color:#141414">Copy</button><button type="button" id="jvErrOk" style="flex:2;height:50px;border-radius:99px;border:0;background:#141414;color:#fff;font:800 15px ' + F + '">OK, I will fix it</button></div></div>';
    d.querySelector('#jvErrOk').onclick = function (e) { e.stopPropagation(); hideErr(); ui.errMsg = ''; };
    d.querySelector('#jvErrCopy').onclick = function (e) { e.stopPropagation(); try { navigator.clipboard.writeText(msg); this.textContent = 'Copied'; } catch (x) {} };
  }
  function hideErrDom() { var d = document.getElementById('jvErrDlg'); if (d) d.remove(); }
  function hideErr() { ui.kErr = false; hideErrDom(); }
  function lblMsg() { return ((document.getElementById('ContentPlaceHolder1_lblmsg') || {}).textContent || '').trim(); }
  function backToAwait(j, msg) { j.phase = 'await'; j.paused = false; j.capSearched = false; j.capTries = 0; j.submitAt = 0; j.cuimsErr = msg; j.errAt = Date.now(); ui.autoStop = true; ui.autoAt = 0; save(j); log(j, msg, true); hookSubmit(); showErr(msg); ev('paused', { msg: msg }); paint(); return 'stop'; }
  async function stepCapture(j) {
    var ps = pageSerial(); if (ps && !j.alertSerial) { j.alertSerial = ps; save(j); }
    if (!j.settled) {
      var prm = window.Sys && Sys.WebForms && Sys.WebForms.PageRequestManager && Sys.WebForms.PageRequestManager.getInstance();
      var since = Date.now() - (j.submitAt || Date.now()), busy = prm && prm.get_isInAsyncPostBack();
      if (j.cuimsErr && j.errAt >= (j.submitAt || 0)) return backToAwait(j, j.cuimsErr);
      var lm = lblMsg(); if (isErrMsg(lm) && !pageSerial()) return backToAwait(j, lm);
      if (since < 2500 || (busy && since < 30000)) { await sleep(600); return 'wait'; }
      var cleared = j.kind === 'return' ? true : formReset(j);
      if (!cleared && !j.alertSerial && !pageSerial() && since < 9000) { await sleep(700); return 'wait'; }
      if (!cleared && !j.alertSerial && !pageSerial()) {
        if (j.autoTried && (j.subRetry || 0) < 1) { j.subRetry = 1; j.submitAt = Date.now(); save(j); var sb2 = document.getElementById('ContentPlaceHolder1_btnsubmit') || document.querySelector('input[id$="btnsubmit"]'); log(j, 'SUBMIT did not go through, trying once more'); if (sb2) sb2.click(); return 'wait'; }
        return backToAwait(j, 'SUBMIT did not go through on CUIMS (the form is still filled and CUIMS gave no message). Check the form and tap SUBMIT yourself.');
      }
      j.settled = true; save(j); log(j, 'CUIMS finished saving, finding the Serial No');
    }
    if (j.kind === 'return') {
      j.capAt = j.capAt || Date.now(); save(j);
      if (j.alertSerial) { j.phase = 'done'; j.serial = j.alertSerial; save(j); log(j, 'Return saved. Serial ' + j.alertSerial); ev('submitted', { serial: j.alertSerial, rname: j.rname || '', items: j.items }); return 'stop'; }
      if (Date.now() - j.capAt < 12000) { await sleep(700); return 'wait'; }
      j.phase = 'await'; j.paused = false; save(j); ui.serialBox = true; log(j, 'Return submitted? Type the Serial No shown by CUIMS below.', true); ev('notfound'); hookSubmit(); return 'stop';
    }
    if (!j.capSearched) { j.capSearched = true; j.capAt = Date.now(); save(j); log(j, 'Looking for ' + j.slip + ' in Show Transactions'); await searchSlip(j); return; }
    var hit = findSlip(j.slip);
    if (hit && hit.serial) {
      j.phase = 'done'; j.serial = hit.serial; save(j); log(j, 'Submitted. Serial ' + hit.serial);
      ev('submitted', { serial: hit.serial, rname: j.rname || '', items: j.items });
      return 'stop';
    }
    if (Date.now() - (j.capAt || 0) < 10000) { await sleep(700); return 'wait'; }
    j.capTries = (j.capTries || 0) + 1;
    if (j.capTries < 4) { j.capSearched = false; save(j); await sleep(2000); return; }
    if (j.alertSerial) { j.phase = 'done'; j.serial = j.alertSerial; save(j); log(j, 'Serial ' + j.alertSerial + ' taken from the CUIMS message'); ev('submitted', { serial: j.alertSerial, rname: j.rname || '', items: j.items, note: 'serial from CUIMS message' }); return 'stop'; }
    j.phase = 'await'; j.paused = false; save(j);
    ui.serialBox = true;
    log(j, j.slip + ' not found yet in Show Transactions. If you submitted, type the Serial No below.', true);
    ev('notfound');
    hookSubmit();
    return 'stop';
  }

  function formReset(j) {
    var sb = $('ContentPlaceHolder1_txtRequisitonSlipno') || document.querySelector('input[id*="RequisitonSlipno"]');
    var anyRow = (j.items || []).some(function (x) { return !x.skip && gridRow(x.code); });
    return isIssue && !anyRow && (!sb || sb.value.trim() !== j.slip);
  }
  function toCapture(j, why) { j.phase = 'capture'; j.capSearched = false; j.capTries = 0; j.settled = false; j.cuimsErr = ''; j.submitAt = Date.now(); ui.serialBox = false; hideErr(); save(j); log(j, why); paint(); }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#ContentPlaceHolder1_btnsubmit,input[id$="btnsubmit"]') : null;
    if (!t) return; var j = job(); if (j && j.phase === 'await') { toCapture(j, 'SUBMIT tapped, finding the Serial No'); setTimeout(kick, 1500); }
  }, true);
  (function () {
    var nat = window.alert;
    window.alert = function (m) {
      var j = job();
      if (j && active(j) && (j.phase === 'capture' || j.phase === 'await' || j.phase === 'fill')) { try { B.clearAlert && B.clearAlert(); } catch (e) {} window.__jvLastAlert = String(m || ''); if (window.JVFill && window.JVFill.onAlertMsg) window.JVFill.onAlertMsg(String(m || '')); return; }
      return nat.apply(window, arguments);
    };
  })();
  function kick() {
    var j0 = job();
    if (!running && active(j0) && !j0.paused && j0.phase === 'await' && !ui.serialBox && !j0.cuimsErr && formReset(j0)) toCapture(j0, 'Form cleared after SUBMIT, finding the Serial No'); var j = job(); if (!running && active(j) && !j.paused && isIssue && ['dup', 'fill', 'capture'].indexOf(j.phase) >= 0) run(); }
  setInterval(kick, 3000);
  async function run() {
    var ja = job();
    if (active(ja) && ja.phase === 'await' && !ja.paused && !ui.serialBox && !ja.cuimsErr && formReset(ja)) toCapture(ja, 'Form cleared after SUBMIT, finding the Serial No');
    if (running) return; running = true;
    try {
      for (var k = 0; k < 700; k++) {
        var j = job();
        if (!active(j) || j.paused || isLogin) break;
        if (!isIssue) break;
        if (j.phase === 'await' || j.phase === 'dupfound') { hookSubmit(); break; }
        var r;
        if (j.phase === 'dup') r = await stepDup(j);
        else if (j.phase === 'fill') r = await stepFill(j);
        else if (j.phase === 'capture') r = await stepCapture(j);
        else if (j.phase === 'names') r = await stepNames(j);
        else if (j.phase === 'erp') r = await stepErp(j);
        else if (j.phase === 'verify') { try { r = await stepVerify(j); } catch (ve) { var jv = job(); var tv = (jv.targets || [])[jv.idx || 0]; tv = tv || {}; tv.errs = (tv.errs || 0) + 1;
            if (tv.errs >= 3) { jv.res = jv.res || {}; jv.res[tv.key] = { found: false, serial: tv.serial, slip: tv.slip, err: String(ve && ve.message || ve) }; jv.idx = (jv.idx || 0) + 1; } else { tv.st = ''; }
            jv.paused = false; save(jv); log(jv, 'Retrying: ' + String(ve && ve.message || ve)); await sleep(1200); r = 'wait'; } }
        else break;
        if (r !== 'wait') paint();
        if (r === 'stop') break;
      }
    } catch (e) {
      if (!(e instanceof Pause)) { try { var jj = job(); jj.paused = true; jj.pauseMsg = 'unexpected error: ' + e.message; save(jj); ev('paused', { msg: jj.pauseMsg }); } catch (x) {} }
    }
    running = false; paint();
  }

  J.cmd = function (c) {
    var j = job(); if (!j) return;
    if (c === 'pause' && active(j)) { j.paused = true; j.pauseMsg = 'by you'; save(j); paint(); }
    else if (c === 'resume' && active(j)) { j.paused = false; j.pauseMsg = ''; j.tries = {}; save(j); paint(); run(); }
    else if (c === 'cancel' && active(j)) { ui.confirmCancel = false; if (j.kind === 'erp') ev('erp', { run: j.run, res: j.res || {}, done: false, stopped: true }); j.phase = 'cancelled'; j.paused = false; save(j); ev('cancelled'); paint(); }
  };
  J.authOk = function (kind) {
    if (kind === 'peek') { ui.kErr = false; peekStart(); if (ui.errMsg) { showErrReal(ui.errMsg); } return; }
    if (kind === 'hide') { mini = true; try { localStorage.setItem('jvBarMini', '1'); } catch (er) {} try { B.setCover && B.setCover(false); } catch (er) {} paint(); return; }
    if (kind === 'off') { var jo = job(); if (jo) { jo.fun = false; save(jo); ev('setPref', { key: 'funMode', val: false }); } setHold(false); try { B.setFun && B.setFun(false); } catch (er) {} ui.spyMuted = false; paint(); return; }
    if (kind === 'door') { setHold(false); try { B.setFun && B.setFun(false); } catch (er) {} peekEnd(); return; }
  };
  J.onAlertMsg = function (msg) { J.onAlertClosed(msg); };
  J.onAlertClosed = function (given) {
    var msg = given != null ? given : (B.lastAlert() || ''); var j = job();
    if (!active(j)) return;
    var m = msg.match(/\b(\d{4,8})\b/);
    if (j.phase === 'capture' || j.phase === 'await') {
      if (isErrMsg(msg)) { j.cuimsErr = msg; j.errAt = Date.now(); save(j); log(j, 'CUIMS error: ' + msg, true); showErr(msg); setTimeout(kick, 800); return; }
      if (m) { j.alertSerial = m[1]; save(j); } log(j, 'CUIMS: ' + msg); setTimeout(kick, 800); return; }
    if (j.phase === 'fill' && !j.paused) { j.paused = true; j.pauseMsg = 'CUIMS message: ' + msg; save(j); log(j, 'CUIMS: ' + msg, true); ev('paused', { msg: j.pauseMsg }); showErr(msg); paint(); }
  };

  /* ---------- start ---------- */
  (function autoLogin() {
    if (isIssue || !B.getCred) return;
    var c = {}; try { c = JSON.parse(B.getCred() || '{}'); } catch (e) {}
    if (!c.u || !c.p) return;
    var tries = 0;
    var setV = function (el, v) { try { var d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'); el.focus(); d.set.call(el, v); } catch (e) { el.value = v; } ['input', 'change', 'keyup', 'blur'].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); }); };
    var vis = function (x) { return x && x.offsetParent !== null && !x.disabled; };
    var clickable = function (root, re) { return [].slice.call(root.querySelectorAll('input[type="submit"],input[type="button"],button,a')).filter(function (x) { return vis(x) && re.test((x.value || '') + ' ' + x.textContent + ' ' + x.id + ' ' + (x.name || '')); })[0]; };
    (function attempt() {
      tries++;
      if (redirPop()) return; // already logged in: the store popup is up, JV presses GO

      var pw = [].slice.call(document.querySelectorAll('input[type="password"]')).filter(vis)[0];
      var texts = [].slice.call(document.querySelectorAll('input')).filter(function (x) { return vis(x) && /^(text|email|tel|number|)$/i.test(x.type || 'text') && !/captcha|search/i.test(x.id + x.name + (x.placeholder || '')); });
      if (!pw) {
        // two-step login: User ID first, then NEXT
        var u1 = texts.filter(function (x) { return /user|emp|login|id|uid/i.test(x.id + x.name + (x.placeholder || '')); })[0] || (texts.length === 1 ? texts[0] : null);
        var nx = u1 && clickable(document, /next|continue|proceed/i);
        var stepKey = 'jvLoginStep1:' + location.pathname;
        if (u1 && nx && !sessionStorage.getItem(stepKey)) {
          setV(u1, c.u);
          try { sessionStorage.setItem(stepKey, String(Date.now())); } catch (e) {}
          setTimeout(function () { nx.click(); }, 500);
          setTimeout(attempt, 1500); return;
        }
        if (tries < 60) setTimeout(attempt, 250);
        return;
      }
      var before = texts.filter(function (x) { return x.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING; });
      var user = before.pop() || null;
      if (user && !user.value) setV(user, c.u);
      setV(pw, c.p);
      var cap = [].slice.call(document.querySelectorAll('input')).filter(function (x) { return vis(x) && x !== user && x !== pw && /^(text|number|tel|)$/i.test(x.type || 'text') && !x.value; });
      var n = 0; try { var k = JSON.parse(sessionStorage.getItem('jvLoginTry') || '{"n":0,"t":0}'); n = Date.now() - k.t < 120000 ? k.n : 0; } catch (e) {}
      if (c.auto && !cap.length && n < 2) {
        var root = pw.form || document;
        var btn = root.querySelector('input[type="submit"],button[type="submit"]') || clickable(root, /log\s*in|sign\s*in|submit|ogin/i);
        if (btn) { try { sessionStorage.setItem('jvLoginTry', JSON.stringify({ n: n + 1, t: Date.now() })); } catch (e) {} setTimeout(function () { btn.click(); }, 600); }
      }
    })();
  })();
  var target = '';
  try { target = B.targetUrl ? B.targetUrl() : ISSUE_URL; } catch (e) { target = ISSUE_URL; }
  var onTarget = target && location.href.split('?')[0].toLowerCase() === target.split('?')[0].toLowerCase();
  try {
    if (isLogin) { localStorage.setItem('jvSawLogin_' + WHO, '1'); if (WHO === 'emp') ev('loggedout'); }
    else if (localStorage.getItem('jvSawLogin_' + WHO) === '1') {
      localStorage.removeItem('jvSawLogin_' + WHO);
      if (WHO === 'emp') ev('login');
      try { B.markLogin && B.markLogin(); } catch (e) {}
      if (!onTarget && /cuchd\.in/.test(location.host)) { try { sessionStorage.setItem('jvGoTarget', '1'); } catch (e) {} }
    }
  } catch (e) {}
  // after login: if CUIMS shows the store popup, press GO first and only then open the target page
  (function goTarget() {
    var want = false; try { want = sessionStorage.getItem('jvGoTarget') === '1'; } catch (e) {}
    if (!want || isLogin && !redirPop()) return;
    var waited = 0;
    (function tick() {
      if (redirPop()) { redirGo(); setTimeout(tick, 1000); return; }
      var ag = 0; try { ag = +(sessionStorage.getItem('jvAfterGo') || 0); } catch (e) {}
      if (Date.now() - ag < 2500 || (waited < 1500 && !ag)) { waited += 500; setTimeout(tick, 500); return; }
      try { sessionStorage.removeItem('jvGoTarget'); sessionStorage.removeItem('jvCrashN'); } catch (e) {}
      if (!onTarget && /cuchd\.in/.test(location.host) && !isLogin) location.href = target;
    })();
  })();
  setInterval(function () { if (WHO === 'mgr' && AUTO) return; if (redirGo()) return; if (WHO === 'mgr') autoOk(); if (storeCrash()) storeCrashFix(); }, 1000);
  if (WHO === 'mgr') { if (AUTO) { mini = false; try { B.setCover && B.setCover(true); } catch (e) {} setInterval(asStep, 900); asStep(); } paint(); return; }
  if (isIssue) {
    var pa = $('ContentPlaceHolder1_ddlProject');
    if (pa) { var areas = Array.prototype.map.call(pa.options, function (o) { return o.text.trim(); }).filter(function (t) { return t && t !== 'Select'; }); ev('areas', { areas: areas }); }
  }
  paint();
  var j0 = job();
  if (active(j0) && !isLogin && !isIssue && /cuchd\.in/.test(location.host)) {
    setTimeout(function () { location.href = target || ISSUE_URL; }, 900);
  } else if (isIssue) {
    if (active(j0) && j0.phase === 'await') hookSubmit();
    run();
  }
};
 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', __go); else __go();
})();

/* ---------- JV StoreOps – staff2027 portal: gate pass, status, manager approval, staff lookup ---------- */
(function () {
  if (window.top !== window || !/^staff2027\./i.test(location.hostname) || window.JVGP) return;
  var B = window.JVS; if (!B || !B.gpGet) return;
  var G = window.JVGP = { busy: false };
  (function desktop() { try { var m = document.querySelector('meta[name=viewport]'); if (!m) { m = document.createElement('meta'); m.name = 'viewport'; (document.head || document.documentElement).appendChild(m); } m.setAttribute('content', 'width=1280, initial-scale=0.3, minimum-scale=0.1, maximum-scale=5, user-scalable=yes'); } catch (e) {} })();
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function job() { try { return JSON.parse(B.gpGet() || 'null'); } catch (e) { return null; } }
  function put(j) { B.gpSet(JSON.stringify(j)); }
  function ev(type, x) { var j = job() || {}; var o = { type: type, gpId: j.id || null, kind: j.kind || null, at: new Date().toISOString() }; for (var k in (x || {})) o[k] = x[k]; try { B.siteEvent(JSON.stringify(o)); } catch (e) {} }
  function txt(e) { return String((e && (e.innerText || e.textContent)) || '').replace(/\s+/g, ' ').trim(); }
  function vis(e) { if (!e) return false; var st = getComputedStyle(e); if (st.visibility === 'hidden' || st.display === 'none') return false; if (!window.innerWidth || !document.documentElement.clientWidth) return !!(e.offsetParent || e.getClientRects().length || st.position === 'fixed' || e.closest('body')); var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function btn(re) { return all('button,a,input[type=button],input[type=submit],[role=button],.btn,span.mat-button-wrapper').filter(vis).find(function (b) { return re.test(txt(b) || b.value || ''); }); }
  function clickEl(e) { if (!e) return false; var t = e.closest ? (e.closest('button,a,[role=button]') || e) : e; try { t.scrollIntoView({ block: 'center' }); } catch (x) {} t.click(); return true; }
  function setNative(el, v) { var proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; var d = Object.getOwnPropertyDescriptor(proto, 'value'); d.set.call(el, v);
    ['input', 'change', 'keyup', 'blur'].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); }); }
  /* find the input/select that belongs to a label text */
  function ctlIn(box) { return box && (box.querySelector('select,textarea,input:not([type=hidden]):not([type=checkbox]):not([type=radio]),mat-select,ng-select,[role=combobox],.select2-selection')); }
  function field(re) {
    var direct = all('input,select,textarea,mat-select,ng-select').find(function (e) { return re.test((e.getAttribute('placeholder') || '') + ' ' + (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('formcontrolname') || '') + ' ' + (e.name || '') + ' ' + (e.id || '')); });
    var labs = all('label,span,div,td,th,p,mat-label,b,strong').filter(function (l) { var t = txt(l); return t.length < 40 && l.children.length <= 2 && re.test(t.replace(/[*:]/g, '').trim()); });
    labs.sort(function (a, b) { return (b.tagName === 'LABEL' || b.tagName === 'MAT-LABEL') - (a.tagName === 'LABEL' || a.tagName === 'MAT-LABEL'); });
    for (var i = 0; i < labs.length; i++) { var l = labs[i];
      if (!/^(LABEL|MAT-LABEL)$/.test(l.tagName)) { var own = ctlIn(l); if (own) return own; }
      if (l.htmlFor) { var f = document.getElementById(l.htmlFor); if (f) return f; }
      var n = l.nextElementSibling; for (var k = 0; k < 3 && n; k++, n = n.nextElementSibling) { var c = /^(INPUT|SELECT|TEXTAREA|MAT-SELECT|NG-SELECT)$/.test(n.tagName) ? n : ctlIn(n); if (c) return c; }
      var p = l.parentElement; for (var u = 0; u < 3 && p; u++, p = p.parentElement) { var c2 = ctlIn(p); if (c2) return c2; } }
    return direct || null;
  }
  async function pickOpt(re) { for (var i = 0; i < 15; i++) { await sleep(250); var o = all('mat-option,.ng-option,[role=option],li.select2-results__option,.dropdown-item,ul.ui-autocomplete li,.autocomplete-items div').filter(vis).find(function (x) { return re.test(txt(x)); }); if (o) { clickEl(o); return true; } } return false; }
  async function setF(re, val, optRe) {
    var el = field(re); if (!el) return false; var tg = el.tagName;
    if (tg === 'SELECT') { var o = Array.prototype.slice.call(el.options).find(function (x) { return (optRe || new RegExp(val, 'i')).test(x.text); }); if (!o) return false; el.value = o.value; el.dispatchEvent(new Event('change', { bubbles: true })); if (window.jQuery) try { jQuery(el).trigger('change'); } catch (e) {} await sleep(500); return true; }
    if (tg === 'INPUT' || tg === 'TEXTAREA') { el.focus(); setNative(el, String(val)); if (optRe) { await pickOpt(optRe); } await sleep(250); return true; }
    clickEl(el); return await pickOpt(optRe || new RegExp(val, 'i'));
  }
  /* bottom panel shown on the portal while a job runs */
  var panel;
  function show(msg, buttons) { if (!panel) { panel = document.createElement('div'); panel.style.cssText = 'position:fixed;left:12px;right:12px;bottom:14px;z-index:2147483647;background:rgba(255,255,255,.97);color:#17161D;border-radius:24px;padding:14px 16px 12px;font:14.5px/1.45 system-ui,sans-serif;box-shadow:0 14px 40px rgba(23,22,29,.28);border:1px solid rgba(23,22,29,.06)'; document.body.appendChild(panel); }
    panel.innerHTML = '<div style="margin-bottom:10px">' + msg + '</div>'; (buttons || []).forEach(function (b) { var x = document.createElement('button'); x.textContent = b[0]; x.style.cssText = 'margin:4px 8px 0 0;padding:11px 18px;border-radius:99px;font-weight:800;font-size:14px;' + (b[2] ? 'background:#fff;color:#17161D;border:1.5px solid #17161D' : 'background:#17161D;color:#fff;border:1.5px solid #17161D'); x.onclick = b[1]; panel.appendChild(x); }); }
  function stopBtn() { return ['Stop', function () { var j = job(); if (j) { j.phase = 'stopped'; put(j); } ev('gpStopped'); show('Stopped. You can finish on this page by hand.', [['Back to app', function () { B.backApp && B.backApp(); }, '#444']]); }, '#444']; }
  function fail(msg) { var j = job(); if (j) { j.phase = 'paused'; put(j); } ev('gpFail', { msg: msg }); show(msg, [['Try again', function () { var k = job(); if (k) { k.phase = 'run'; k.tries = 0; put(k); } run(); }], stopBtn()]); }
  /* capture portal popups */
  var lastMsg = '';
  try { var oa = window.alert; window.alert = function (m) { lastMsg = String(m || ''); try { return oa.call(window, m); } catch (e) {} }; window.confirm = function (m) { lastMsg = String(m || ''); var j = job(); return !!(j && j.phase === 'run'); }; } catch (e) {}
  function popupText() { var d = all('.modal.show,.modal-dialog,.swal2-popup,.swal-modal,mat-dialog-container,[role=dialog],.toast,.mat-snack-bar-container,.alert').filter(vis).map(txt).join(' | '); return (lastMsg + ' | ' + d).trim(); }
  /* login: User Id -> NEXT -> Password (+ Remember me) -> Sign in -> Go to Home Page */
  async function login(j) {
    var c = {}; try { c = JSON.parse((B.getCred2 ? B.getCred2() : B.getCred()) || '{}'); } catch (e) {}
    if (!c.u || !c.p) { fail('Save the staff2027 User Id and password in the app first (Settings, Gate pass and reports).'); return; }
    j.logins = (j.logins || 0) + 1; put(j); if (j.logins > 4) { fail('Could not sign in after 4 tries. Check the User Id and password in the app.'); return; }
    show('Signing in as ' + c.u + '…', [stopBtn()]);
    var uid = document.getElementById('uid') || all('input[name=username],input[type=text]').filter(vis)[0];
    if (uid) { uid.focus(); setNative(uid, c.u); await sleep(300); }
    var st2 = document.getElementById('step2');
    if (!st2) { var nb = btn(/^\s*next\s*$/i); if (nb) { nb.click(); await sleep(900); } }
    if (st2 && !st2.checked) { var nx = document.querySelector('label.cta-next-label') || document.querySelector('label[for=step2]:not(.mini)') || btn(/^\s*next\s*$/i); if (nx) nx.click(); await sleep(300); if (!st2.checked) { st2.checked = true; st2.dispatchEvent(new Event('change', { bubbles: true })); } await sleep(600); }
    var pw = document.getElementById('pw') || document.querySelector('input[name=password]') || all('input[type=password]').filter(vis)[0];
    if (!pw) { fail('Password box not found on the login page.'); return; }
    pw.focus(); setNative(pw, c.p); await sleep(300);
    var rm = document.querySelector('label.check input[type=checkbox]'); if (rm && !rm.checked) rm.click();
    await sleep(200); var sb = document.querySelector('button.cta-submit') || document.querySelector('button[type=submit]') || btn(/sign\s*in|log\s*in|login/i);
    if (sb) sb.click(); else if (pw.form) pw.form.submit();
    for (var i = 0; i < 24; i++) { await sleep(500); var home = btn(/go\s*to\s*home/i); if (home) { home.click(); break; } if (!/\/login/i.test(location.pathname)) break; }
    await sleep(1500);
  }
  function onLogin() { return !!document.getElementById('uid') || !!all('input[type=password]').filter(vis).filter(function (x) { return !/new password|confirm/i.test(x.placeholder || ''); })[0]; }
  function passNo(s) { var m = String(s || '').match(/NRGP\s*\d{3,4}\s*\/\s*\d+/i) || String(s || '').match(/(?:pass\s*no\.?|gate\s*pass\s*(?:no|number)?)\s*[:\-]?\s*([A-Z]*\d+[\/\-]?\d*)/i); return m ? (m[1] || m[0]).replace(/\s+/g, '') : ''; }

  function $i(id) { return document.getElementById(id); }
  async function tab(re) { var t = all('.rgp-tab').find(function (b) { return re.test(txt(b)); }); if (t && !/active/.test(t.className)) { t.click(); await sleep(1200); } }
  function selText(id) { var el = $i(id); return el && el.selectedIndex >= 0 && el.options[el.selectedIndex] ? txt(el.options[el.selectedIndex]) : ''; }
  function valOf(id) { var el = $i(id); return el ? String(el.value || '') : ''; }
  async function selV(id, val, re) { var el = $i(id); if (!el) return false; for (var w = 0; w < 25 && el.options.length <= 1 && re; w++) { await sleep(300); el = $i(id); }
    var o = Array.prototype.slice.call(el.options).find(function (x) { return val != null && x.value === val || re && re.test(x.text); }); if (!o) return false;
    el.focus(); el.value = o.value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); if (window.jQuery) try { jQuery(el).trigger('change'); } catch (e) {} el.blur(); await sleep(750); return true; }
  /* a box found by its label: CUIMS swaps the input when Vendor / Issue Type changes ("Name" -> "Other", "Emp Code" -> "Others") */
  function boxInput(labelRe, id) { var labs = all('.rgp-field label.glass-label').filter(function (l) { return labelRe.test(txt(l)); }); var f = labs.length ? labs[0].closest('.rgp-field') : null;
    var ins = f ? all('input:not([type=hidden]),textarea', f).filter(function (x) { return !x.disabled && getComputedStyle(x).display !== 'none' && getComputedStyle(x).visibility !== 'hidden'; }) : [];
    var pick = ins.filter(function (x) { return /other/i.test(x.placeholder || ''); })[0] || ins[ins.length - 1]; return pick || $i(id); }
  async function typeSlow(id, v) { var el = typeof id === 'string' ? $i(id) : id; if (!el) return false; el.focus(); setNative(el, ''); await sleep(150); var s = '';
    for (var i = 0; i < v.length; i++) { s += v[i]; var d = Object.getOwnPropertyDescriptor(el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value'); d.set.call(el, s);
      el.dispatchEvent(new KeyboardEvent('keydown', { key: v[i], bubbles: true })); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new KeyboardEvent('keyup', { key: v[i], bubbles: true })); if (i % 6 === 5) await sleep(12); }
    el.dispatchEvent(new Event('change', { bubbles: true })); await sleep(500); return true; }
  function press(o) { ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(function (t) { try { o.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })); } catch (e) {} }); }
  async function look(id, typed, re) { var el = $i(id); if (!el) return false; await typeSlow(id, typed);
    for (var i = 0; i < 40; i++) { await sleep(250); var L = $i(id + '-list'), opts = L ? all('[role=option],li,div,a,button', L).filter(function (x) { return vis(x) && txt(x) && x.children.length <= 3; }) : [];
      var o = opts.find(function (x) { return re.test(txt(x)); }); if (o) { press(o); await sleep(700); var e2 = $i(id); if (e2) e2.blur(); await sleep(250); return true; } }
    return false; }
  function itemRow() { var it = $i('rgpItem'); return it ? it.closest('tr') : null; }
  function rowIn(cls, skipId) { var r = itemRow(); return r ? all('input', r).filter(function (x) { return new RegExp(cls).test(x.className) && x.id !== skipId; }) : []; }
  function gpSteps(F) {
    var code = String(F.emp || '').toUpperCase(), dig = code.replace(/^[A-Z]+/, '') || code;
    return [
      { k: 'type', l: 'Select Type', want: 'Non-Returnable GatePass', set: function () { return selV('rgpPassType', 'NRGP'); }, get: function () { return selText('rgpPassType'); }, ok: function (g) { return /non/i.test(g); } },
      { k: 'vtype', l: 'Vendor / Service', want: 'Other', set: function () { return selV('rgpVendorType', 'Other'); }, get: function () { return selText('rgpVendorType'); }, ok: function (g) { return /^other/i.test(g); } },
      { k: 'vendor', l: 'Vendor name', want: F.taker, set: async function () { await sleep(300); var el = boxInput(/vendor\s*\/\s*service\s*ctr/i, 'rgpVendor'); var r = await typeSlow(el, F.taker); try { el.blur(); } catch (e) {} await sleep(500); return r; }, get: function () { var el = boxInput(/vendor\s*\/\s*service\s*ctr/i, 'rgpVendor'); return el ? String(el.value || '') : ''; }, ok: function (g) { return g.trim().toUpperCase() === String(F.taker).trim().toUpperCase(); } },
      { k: 'req', l: 'Requested By', want: code, set: function () { return look('rgpRequestedBy', dig, new RegExp(dig)); }, get: function () { return valOf('rgpRequestedBy'); }, ok: function (g) { return g.indexOf(dig) >= 0 && g.replace(/[^A-Za-z]/g, '').length > code.replace(/[^A-Za-z]/g, '').length; } },
      { k: 'ittype', l: 'Issue Type', want: 'Other', set: function () { return selV('rgpTakeByType', 'Other'); }, get: function () { return selText('rgpTakeByType'); }, ok: function (g) { return /^other/i.test(g); } },
      { k: 'issueto', l: 'Issue To', want: F.issueTo, set: async function () { await sleep(300); var el = boxInput(/^issue\s*to$/i, 'rgpEmpCode'); var r = await typeSlow(el, F.issueTo); try { el.blur(); } catch (e) {} await sleep(500); return r; }, get: function () { var el = boxInput(/^issue\s*to$/i, 'rgpEmpCode'); return el ? String(el.value || '') : ''; }, ok: function (g) { return g.trim() === F.issueTo.trim(); } },
      { k: 'reason', l: 'Reason', want: 'For Sale', set: function () { return selV('rgpReason', null, /for\s*sale/i); }, get: function () { return selText('rgpReason'); }, ok: function (g) { return /for\s*sale/i.test(g); } },
      { k: 'remarks', l: 'Remarks', want: F.remarks, set: function () { return typeSlow('rgpRemarks', F.remarks); }, get: function () { return valOf('rgpRemarks'); }, ok: function (g) { return g.trim() === F.remarks.trim(); } },
      { k: 'item', l: 'Item', want: 'KM:767 · FOOD WASTE · KG', set: async function () { return (await look('rgpItem', 'FOOD WASTE', /767|food\s*waste/i)) || look('rgpItem', '767', /767|food\s*waste/i); },
        get: function () { var r = itemRow(), ins = r ? all('input', r) : []; return [ins[0] && ins[0].value, valOf('rgpItem'), ins[2] && ins[2].value].filter(Boolean).join(' · '); }, ok: function (g) { return /767|food\s*waste/i.test(g); } },
      { k: 'qty', l: 'Qty', want: String(F.net), set: async function () { var q = rowIn('rgp-w65').filter(function (x) { return !x.disabled; })[0]; if (!q) return false; q.focus(); setNative(q, String(F.net)); await sleep(500); return true; }, get: function () { var q = rowIn('rgp-w65').filter(function (x) { return !x.disabled; })[0]; return q ? q.value : ''; }, ok: function (g) { return Number(g) === Number(F.net); } },
      { k: 'rate', l: 'Rate', want: 'blank', set: async function () { return true; }, get: function () { var r = rowIn('rgp-w85')[0]; return r ? (r.value || 'blank') : 'blank'; }, ok: function (g) { return g === 'blank'; } },
      { k: 'desc', l: 'Item description', want: F.remarks, set: async function () { var d = rowIn('rgp-w300', 'rgpItem')[0]; if (!d) return false; d.focus(); setNative(d, F.remarks); await sleep(500); return true; }, get: function () { var d = rowIn('rgp-w300', 'rgpItem')[0]; return d ? d.value : ''; }, ok: function (g) { return g.trim() === F.remarks.trim(); } }
    ];
  }
  function gpReadAll(F) { return gpSteps(F).map(function (s) { var g = ''; try { g = s.get(); } catch (e) {} return { k: s.k, l: s.l, want: s.want, got: g, ok: !!s.ok(g) }; }); }
  async function gpFill(F, only) {
    var S = gpSteps(F), n = S.length;
    for (var i = 0; i < n; i++) { var s = S[i]; if (only && only.indexOf(s.k) < 0) continue; if ((job() || {}).phase === 'stopped') return;
      ev('gpStep', { i: i + 1, n: n, k: s.k, l: s.l, state: 'run' }); show('Step ' + (i + 1) + ' of ' + n + ': ' + s.l + '…', [stopBtn()]);
      var good = false, g = '';
      for (var t = 0; t < 3 && !good; t++) { try { await s.set(); } catch (e) {} await sleep(t ? 900 : 250); try { g = s.get(); } catch (e) { g = ''; } good = !!s.ok(g); }
      ev('gpStep', { i: i + 1, n: n, k: s.k, l: s.l, state: good ? 'ok' : 'bad', got: String(g).slice(0, 300) }); }
  }
  async function gpCheckNow(F) { var rows = gpReadAll(F), bad = rows.filter(function (r) { return !r.ok; });
    var j = job(); j.phase = 'check'; j.bad = bad.map(function (r) { return r.k; }); put(j); ev('gpCheck', { rows: rows });
    show(bad.length ? '<b>' + bad.length + ' box(es) did not take:</b> ' + bad.map(function (r) { return r.l; }).join(', ') + '. Fix them here or tap Try again in the app.' : '<b>All ' + rows.length + ' boxes match.</b> Tap Add & Save in the app, or here.',
      [['Add & Save', async function () { var x = job(); x.phase = 'save'; put(x); }], stopBtn()]); }
  async function doGp(j) {
    var F = j.f; show('Opening Generate Gate Pass…', [stopBtn()]);
    for (var i = 0; i < 40 && !$i('rgpPassType'); i++) await sleep(400);
    await tab(/generate/i); await sleep(800);
    await gpFill(F); await gpCheckNow(F);
  }
  async function gpWatch() { /* the app (or the panel) moves the job on: retry / save */
    var j = job(); if (!j || j.kind !== 'gp' || G.busy) return;
    if (j.phase === 'retry') { G.busy = true; j.phase = 'filling'; put(j); try { await gpFill(j.f, j.retry || j.bad || []); await gpCheckNow(j.f); } catch (e) { fail('Stopped: ' + e.message); } G.busy = false; }
    else if (j.phase === 'save') { G.busy = true; j.phase = 'saving'; put(j); try { var rows = gpReadAll(j.f), bad = rows.filter(function (r) { return !r.ok; }); if (bad.length) { ev('gpCheck', { rows: rows }); var y = job(); y.phase = 'check'; put(y); show('Not saved: ' + bad.map(function (r) { return r.l; }).join(', ') + ' changed. Check again.', [stopBtn()]); } else await saveGp(); } catch (e) { fail('Stopped: ' + e.message); } G.busy = false; }
  }
  setInterval(gpWatch, 800);
  async function saveGp() {
    show('Adding the item…', []); var row = itemRow(), add = row ? all('button', row).find(function (b) { return /^\s*add\s*$/i.test(txt(b)); }) : btn(/^\s*add\s*$/i);
    if (add) press(add); await sleep(2000);
    var perr = popupText(); if (/required|please|select|enter|invalid/i.test(perr) && !passNo(perr)) { fail('CUIMS says: ' + perr.slice(0, 200)); return; }
    show('Saving…', []); lastMsg = ''; var sb = null; for (var i = 0; i < 12 && !sb; i++) { sb = all('button,input[type=submit],input[type=button]').filter(vis).filter(function (b) { return /^\s*save\s*$/i.test(txt(b) || b.value || ''); }).pop(); if (!sb) await sleep(400); }
    if (!sb) { fail('Item added, but the SAVE button was not found. Open CUIMS and tap SAVE; the app will read the pass number.'); watchNo(); return; }
    press(sb); watchNo();
  }
  /* Gate Pass History rows for a date range (NRGP), read straight from the table */
  async function histRows(from, to) {
    await tab(/history/i);
    for (var w = 0; w < 20 && !$i('rgpFrom'); w++) await sleep(300);
    var st = $i('rgpStatus'); if (st && st.value) { st.value = ''; st.dispatchEvent(new Event('change', { bubbles: true })); }
    var pt = $i('rgpPassTypeSearch'); if (pt) { pt.value = 'NRGP'; pt.dispatchEvent(new Event('change', { bubbles: true })); }
    var pn = $i('rgpPassNo'); if (pn && pn.value) setNative(pn, '');
    if ($i('rgpFrom')) setNative($i('rgpFrom'), from); if ($i('rgpTo')) setNative($i('rgpTo'), to); await sleep(300);
    var card = ($i('rgpFrom') || document.body).closest('.glass-card-body') || document, before = txt(card.querySelector('tbody'));
    var sb = card.querySelector('.rgp-buttons .glass-btn-primary') || btn(/^\s*search\s*$/i); if (sb) press(sb);
    for (var i = 0; i < 16; i++) { await sleep(350); if (txt(card.querySelector('tbody')) !== before) break; } await sleep(400);
    var heads = all('thead th', card).map(txt);
    return all('tbody tr', card).map(function (tr) { var c = all('td', tr).map(txt), o = {}; heads.forEach(function (h, i) { o[h] = c[i] || ''; });
      var g = function (re) { var k = heads.find(function (h) { return re.test(h); }); return k ? o[k] : ''; };
      return { no: (c[0] || '').replace(/\s+/g, ''), type: c[1] || '', provider: g(/service|provider/i), reason: g(/reason/i), hod: g(/hod/i), mgmt: g(/manag/i) }; }).filter(function (r) { return /RGP/i.test(r.no); });
  }
  function pnum(no) { var m = String(no).match(/\/(\d+)$/); return m ? +m[1] : 0; }
  function bestMatch(rows, taker, known) { var k = (known || []).map(function (x) { return String(x).toUpperCase(); }), T = String(taker || '').trim().toUpperCase();
    return rows.filter(function (r) { return k.indexOf(r.no.toUpperCase()) < 0 && r.provider.trim().toUpperCase() === T && /sale/i.test(r.reason) && !/approved by/i.test(r.mgmt); }).sort(function (a, b) { return pnum(b.no) - pnum(a.no); })[0] || null; }
  function todayIso() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  async function doneWith(no, via, t) { var j = job(); j.phase = 'done'; j.no = no; put(j); ev('gpSaved', { no: no, via: via, msg: String(t || '').slice(0, 200) });
    show('Gate pass saved: <b>' + no + '</b>', [['Back to app', function () { B.backApp && B.backApp(); }]]);
    try { var R = await histRows(j.f && j.f.date || todayIso(), todayIso()), r = R.find(function (x) { return x.no.toUpperCase() === no.toUpperCase(); }); ev('gpVerified', { no: no, found: !!r, hod: r ? r.hod : '', mgmt: r ? r.mgmt : '' }); } catch (e) {} }
  async function watchNo() {
    for (var i = 0; i < 14; i++) { await sleep(400); var t = popupText(), no = passNo(t);
      var ok = btn(/^\s*(ok|yes|confirm)\s*$/i); if (!no && ok && /sure|confirm|save/i.test(t)) { press(ok); continue; }
      if (no) { if (ok) press(ok); return doneWith(no, 'popup', t); }
      if (/error|invalid|required|fail/i.test(t) && t.length > 4 && !/search staff/i.test(t)) { fail('The portal says: ' + t.slice(0, 200)); return; } }
    var okb = btn(/^\s*ok\s*$/i); if (okb) press(okb);
    show('Reading the new pass number from Gate Pass History…', []);
    var j = job(), rows = await histRows(todayIso(), todayIso()), m = bestMatch(rows, j.f && j.f.taker, j.known);
    if (m) return doneWith(m.no, 'history', m.provider + ' · ' + m.reason);
    ev('gpList', { rows: rows, from: todayIso(), to: todayIso() });
    fail('Saved, but no matching pass number in today\'s history yet. Use "Find gate pass numbers" in the app to pick it.');
  }
  async function doFind(j) { show('Reading Gate Pass History…', [stopBtn()]); for (var w = 0; w < 30 && !$i('rgpPassType'); w++) await sleep(300);
    var rows = await histRows(j.from || todayIso(), j.to || todayIso()); var x = job(); x.phase = 'done'; put(x); ev('gpList', { rows: rows, from: j.from, to: j.to });
    show(rows.length + ' gate passes read. Pick them in the app.', [['Back to app', function () { B.backApp && B.backApp(); }]]); }
  function rowsWith(no) { var re = new RegExp(no.replace(/[\/]/g, '\\s*\\/\\s*'), 'i'); return all('tr,mat-row,.mat-row,[role=row]').filter(function (r) { return re.test(txt(r)); }); }
  function colVals(row) { var tb = row.closest('table'), heads = tb ? all('th', tb).map(txt) : all('mat-header-cell,[role=columnheader]').map(txt), cells = all('td,mat-cell,[role=cell]', row).map(txt), o = {};
    heads.forEach(function (h, i) { o[h] = cells[i] || ''; }); return o; }
  async function search(no) { var s = field(/search|pass\s*no/i); if (s && s.tagName === 'INPUT') { setNative(s, no); s.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true })); await sleep(400); clickEl(btn(/^\s*(search|go|find)\s*$/i)); await sleep(1500); } }
  async function doStatus(j) {
    show('Reading status of ' + j.no + '…', [stopBtn()]);
    for (var w = 0; w < 30 && !$i('rgpPassNo') && !$i('rnaPassNo'); w++) await sleep(400);
    await tab(/history/i);
    var pn = $i('rgpPassNo') || $i('rnaPassNo'), st = $i('rgpStatus') || $i('rnaStatus'), R = [];
    if (st) { st.value = ''; st.dispatchEvent(new Event('change', { bubbles: true })); await sleep(300); }
    if (pn) { setNative(pn, j.no); await sleep(300); var sb = (pn.closest('.glass-card-body') || document).querySelector('.rgp-buttons .glass-btn-primary,.rna-buttons .glass-btn-primary') || btn(/^\s*search\s*$/i); if (sb) sb.click(); }
    for (var i = 0; i < 25 && !(R = rowsWith(j.no)).length; i++) await sleep(400);
    if (!R.length) { fail('Pass ' + j.no + ' was not found in Gate Pass History.'); return; }
    var o = colVals(R[0]), hod = '', mg = ''; Object.keys(o).forEach(function (k) { if (/hod/i.test(k)) hod = o[k]; if (/manag/i.test(k)) mg = o[k]; });
    var norm = function (s) { return /^approved/i.test(s) ? 'Approved' : /unapproved|reject/i.test(s) ? 'UnApproved' : s ? 'Pending' : ''; };
    var x = job(); x.phase = 'done'; put(x); ev('gpStatus', { no: j.no, hod: norm(hod), mgmt: norm(mg), hodText: hod.slice(0, 160), mgmtText: mg.slice(0, 160) });
    show('<b>' + j.no + '</b><br>HOD: ' + (hod || '?') + '<br>Management: ' + (mg || '?'), [['Back to app', function () { B.backApp && B.backApp(); }]]);
  }
  async function doApprove(j) {
    show('Opening pass ' + j.no + ' for approval…', [stopBtn()]);
    for (var w = 0; w < 30 && !document.getElementById('rnaPassNo'); w++) await sleep(400);
    var stS = document.getElementById('rnaStatus'), pn = document.getElementById('rnaPassNo'), sbt = document.querySelector('.rna-buttons .glass-btn-primary') || btn(/^\s*search\s*$/i);
    async function find(st) { if (stS) { stS.value = st; stS.dispatchEvent(new Event('change', { bubbles: true })); await sleep(400); } if (pn) { setNative(pn, j.no); await sleep(300); } if (sbt) sbt.click(); var R = []; for (var i = 0; i < 25 && !(R = rowsWith(j.no)).length; i++) await sleep(400); return R; }
    var R = await find('P'); if (!R.length) R = await find('');
    if (!R.length) { fail('Pass ' + j.no + ' is not in the approval list yet (HOD may not have approved).'); return; }
    var stTxt = txt(R[0]); if (/approved by/i.test(stTxt)) { var z0 = job(); z0.phase = 'done'; put(z0); ev('gpApproved', { no: j.no, msg: stTxt.slice(0, 200), already: true }); show('Already approved: <b>' + j.no + '</b>', [['Back to app', function () { B.backApp && B.backApp(); }]]); return; }
    var d = R[0].querySelector('.rna-details') || all('button', R[0]).find(function (b) { return /detail/i.test(txt(b)); }); if (d) d.click(); await sleep(1500);
    var dlg = null; for (var q = 0; q < 15; q++) { dlg = all('.modal.show,[role=dialog],dialog[open],.glass-modal,.rna-modal').filter(vis).pop(); if (dlg) break; await sleep(300); }
    var scope = dlg || document, rm = all('textarea', scope).filter(vis)[0] || all('input[type=text]', scope).filter(function (x) { return vis(x) && /remark/i.test((x.placeholder || '') + (x.id || '') + txt(x.parentElement)); })[0];
    if (rm) { rm.focus(); setNative(rm, 'OK'); } await sleep(400);
    var x = job(); x.phase = 'check'; put(x);
    show('Remarks typed: <b>OK</b>. Check the details, then tap Approve now.', [['Approve now', async function () { var y = job(); y.phase = 'run'; put(y); lastMsg = '';
      var ap = all('button', scope).filter(vis).find(function (b) { return /^\s*approve\s*$/i.test(txt(b)); }) || btn(/^\s*approve\s*$/i); if (ap) ap.click();
      for (var k = 0; k < 20; k++) { await sleep(500); var c = all('.modal.show button,.swal2-popup button,[role=dialog] button,dialog[open] button,.glass-modal button').filter(vis).find(function (b) { var t = txt(b); return b !== ap && /^(ok|yes|confirm|approve)/i.test(t) && !/cancel|discard|^no\b/i.test(t); }); if (c) { c.click(); break; } if (/approved|success/i.test(popupText())) break; }
      await sleep(1800); var z = job(); z.phase = 'done'; put(z); ev('gpApproved', { no: j.no, msg: popupText().slice(0, 200) }); show('Approved: <b>' + j.no + '</b>', [['Back to app', function () { B.backApp && B.backApp(); }]]); }], stopBtn()]);
  }
  async function doWho(j) {
    var code = String(j.emp || '').toUpperCase().trim(), q = code.replace(/^[A-Z]+/, '') || code;
    show('Looking up ' + code + ' in Staff Search…', [stopBtn()]);
    var sel = '.staff-search-input-wrap input[type=search]', inp = all(sel).filter(vis)[0];
    if (!inp) { var sbtn = document.getElementById('search-staff') || btn(/staff\s*search/i); if (sbtn) sbtn.click(); for (var i = 0; i < 20 && !(inp = all(sel).filter(vis)[0]); i++) await sleep(300); }
    if (!inp) inp = document.querySelector(sel);
    if (!inp) { fail('Staff Search did not open.'); return; }
    inp.focus(); setNative(inp, q);
    var box = null, t = '';
    for (var k = 0; k < 30; k++) { await sleep(400); box = document.querySelector('.staff-search-drawer-content'); t = box ? (box.innerText || box.textContent || '') : ''; if (/records?\s*found/i.test(t) && t.indexOf(q) >= 0) { await sleep(500); t = box.innerText || box.textContent || ''; break; } }
    var lines = t.split(/\n+/).map(function (x) { return x.trim(); }).filter(function (x) { return x && !/^send$/i.test(x) && !/records?\s*found/i.test(x); });
    var at = -1; for (var n = 0; n < lines.length; n++) { if (lines[n].indexOf(q) >= 0) { at = n; break; } }
    var o = { emp: code, name: '', dept: '', desig: '', text: lines.slice(0, 6).join(' | ') };
    if (at >= 0) { var m = lines[at].match(/^(.*?)\s*\(\s*([A-Z]*\d+)\s*\)/); if (m && m[1]) { o.name = m[1].trim(); o.emp = m[2].toUpperCase(); o.dept = lines[at + 1] || ''; o.desig = lines[at + 2] || ''; } else if (at > 0) { o.name = lines[at - 1]; var m2 = lines[at].match(/([A-Z]*\d+)/); if (m2) o.emp = m2[1].toUpperCase(); o.dept = lines[at + 1] || ''; o.desig = lines[at + 2] || ''; } }
    var x = job(); x.phase = 'done'; put(x); ev('who', o);
    var cl = document.querySelector('.staff-search-close'); if (cl) cl.click();
    show(o.name ? 'Found: <b>' + o.name + '</b> (' + o.emp + ')<br>' + o.dept + ' · ' + o.desig : 'Nothing found for ' + code, [['Back to app', function () { B.backApp && B.backApp(); }]]);
    if (o.name) setTimeout(function () { B.backApp && B.backApp(); }, 1500);
  }
  /* ---- approvals read and done from inside the app (CUIMS stays hidden) ---- */
  var AP_L = ['Entry By', 'Entry Date', 'Status', 'Taken By', 'Expected Date Of Return', 'Requested By', 'Overall Remarks', 'Cancel Status', 'Download PDF'];
  function apVals(t) { var pos = [];
    AP_L.forEach(function (l) { var m = new RegExp(l.replace(/ /g, '\\s*') + '\\s*:?', 'i').exec(t); if (m) pos.push({ k: l.replace(/\s+/g, '').toLowerCase(), i: m.index, e: m.index + m[0].length }); });
    pos.sort(function (a, b) { return a.i - b.i; }); var o = {};
    pos.forEach(function (p, n) { var end = n + 1 < pos.length ? pos[n + 1].i : t.length; o[p.k] = t.slice(p.e, end).replace(/^\s*:\s*/, '').replace(/\s+/g, ' ').trim(); }); return o; }
  function apDlg() { return all('.modal.show,[role=dialog],dialog[open],.glass-modal,.rna-modal,.modal-content').filter(vis).filter(function (d) { return /entry\s*by|item\s*code/i.test(txt(d)); }).pop() || null; }
  function apRead(dlg) { var t = txt(dlg), cut = t.search(/item\s*code/i), o = apVals(cut > 0 ? t.slice(0, cut) : t), items = [];
    var tb = all('table', dlg).find(function (x) { return /item\s*code/i.test(txt(x.querySelector('thead') || x)); });
    if (tb) all('tbody tr', tb).forEach(function (tr) { var c = all('td', tr), v = function (i) { var x = c[i]; if (!x) return ''; var inp = x.querySelector('input,textarea'); return String(inp ? inp.value : txt(x)).trim(); }; if (c.length >= 4) items.push({ code: v(0), name: v(1), uom: v(2), qty: v(3), det: v(4) }); });
    o.items = items; return o; }
  async function apClose(dlg) { if (!dlg) return; var x = all('button,a,span,[role=button]', dlg).filter(vis).find(function (b) { return /^\s*[x×✕]\s*$/i.test(txt(b)) || /close/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.className || '')); });
    if (x) press(x); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    for (var i = 0; i < 12 && vis(dlg) && apDlg(); i++) await sleep(250); }
  function apCard() { var pn = $i('rnaPassNo'); return (pn && (pn.closest('.glass-card-body') || pn.closest('.card'))) || document; }
  function apRows() { return all('tbody tr', document).filter(function (r) { return !r.closest('.modal,[role=dialog],dialog') && /N?RGP\s*\d{3,4}\s*\/\s*\d+/i.test(txt(r)); }); }
  function apNo(r) { var m = txt(r).match(/N?RGP\s*\d{3,4}\s*\/\s*\d+/i); return m ? m[0].replace(/\s+/g, '').toUpperCase() : ''; }
  async function apSearch(st, no) { for (var w = 0; w < 30 && !$i('rnaPassNo'); w++) await sleep(300);
    var stS = $i('rnaStatus'), pn = $i('rnaPassNo'), sb = document.querySelector('.rna-buttons .glass-btn-primary') || btn(/^\s*search\s*$/i), before = apRows().map(txt).join('|');
    if (stS && stS.value !== st) { stS.value = st; stS.dispatchEvent(new Event('change', { bubbles: true })); await sleep(350); }
    if (pn) { setNative(pn, no || ''); await sleep(200); }
    if (sb) press(sb);
    for (var i = 0; i < 24; i++) { await sleep(350); var now = apRows(); if (no ? now.some(function (r) { return apNo(r) === no.toUpperCase(); }) : now.map(txt).join('|') !== before && i > 2) break; }
    await sleep(500); return apRows(); }
  function apYear(r) { var t = txt(r), y = [], re = /\b\d{1,2}[\/\-]\d{1,2}[\/\-](20\d\d)\b|\b(20\d\d)-\d\d-\d\d\b|[A-Z]{3}\s+\d{1,2},?\s*(20\d\d)/gi, m; while ((m = re.exec(t))) y.push(+(m[1] || m[2] || m[3])); return y.length ? Math.max.apply(null, y) : 0; }
  async function apOpen(r) { var d = r.querySelector('.rna-details') || all('button,a', r).find(function (b) { return /detail|view/i.test(txt(b) + ' ' + (b.className || '')); }); if (!d) return null; press(d);
    for (var q = 0; q < 20; q++) { await sleep(300); var g = apDlg(); if (g && /entry\s*by/i.test(txt(g))) { await sleep(300); return g; } } return null; }
  async function doApList(j) {
    show('Reading gate passes waiting for approval…', [stopBtn()]);
    var known = (j.known || []).map(function (x) { return String(x).toUpperCase(); }), fy = +(j.fromYear || 2027), out = [], seen = {};
    await apSearch('P', '');
    var ps = all('select', apCard()).find(function (s) { return all('option', s).some(function (o) { return /^(50|100|all|-1)$/i.test(o.value); }); });
    if (ps) { var best = all('option', ps).map(function (o) { return o.value; }).sort(function (a, b) { return (b === '-1' || /all/i.test(b) ? 1e9 : +b) - (a === '-1' || /all/i.test(a) ? 1e9 : +a); })[0]; ps.value = best; ps.dispatchEvent(new Event('change', { bubbles: true })); await sleep(900); }
    for (var page = 0; page < 20; page++) {
      var nos = apRows().map(apNo).filter(function (n) { return n && !seen[n]; });
      for (var k = 0; k < nos.length; k++) { var jj = job(); if (!jj || jj.stop || jj.phase !== 'run') { ev('apList', { rows: out, partial: true }); return; }
        var no = nos[k]; seen[no] = 1; var r = apRows().find(function (x) { return apNo(x) === no; }); if (!r) continue;
        var yr = apYear(r); if (yr && yr < fy) continue;
        if (known.indexOf(no) >= 0) { out.push({ no: no, row: txt(r).slice(0, 300), known: true }); continue; }
        ev('apProg', { i: out.length + 1, no: no });
        var g = await apOpen(r); if (!g) { out.push({ no: no, row: txt(r).slice(0, 300) }); continue; }
        var d = apRead(g); await apClose(g);
        var ym = String(d.entrydate || '').match(/(20\d\d)/); if (ym && +ym[1] < fy) continue;
        out.push({ no: no, row: txt(r).slice(0, 300), d: d }); }
      var nx = all('button,a,li', apCard()).filter(vis).find(function (b) { return /^\s*(next|›|»|>)\s*$/i.test(txt(b)) && !b.disabled && !/disabled/.test(b.className + ' ' + (b.parentElement && b.parentElement.className)); });
      if (!nx) break; var before = apRows().map(apNo).join(','); press(nx); for (var w = 0; w < 15 && apRows().map(apNo).join(',') === before; w++) await sleep(300); if (apRows().map(apNo).join(',') === before) break; }
    var x = job(); if (x) { x.phase = 'done'; put(x); } ev('apList', { rows: out });
    show(out.length + ' gate pass' + (out.length === 1 ? '' : 'es') + ' read.', [['Back to app', function () { B.backApp && B.backApp(); }]]);
  }
  async function apOne(it) {
    var no = String(it.no).toUpperCase(), un = it.act === 'U', R = await apSearch('P', no), r = R.find(function (x) { return apNo(x) === no; });
    if (!r) { R = await apSearch('', no); r = R.find(function (x) { return apNo(x) === no; }); if (!r) return { st: 'fail', msg: 'Not in the approval list.' }; }
    var t0 = txt(r); if (!un && /approved\s*by/i.test(t0) && !/unapprov/i.test(t0)) return { st: 'already', msg: 'Already approved in CUIMS.' };
    ev('apStep', { no: no, st: 'work', msg: 'Opening details…' });
    var g = await apOpen(r); if (!g) return { st: 'fail', msg: 'Details window did not open.' };
    var rm = all('textarea', g).filter(vis)[0] || all('input[type=text]', g).filter(function (x) { return vis(x) && /remark/i.test((x.placeholder || '') + (x.id || '') + (x.name || '')); })[0];
    if (rm) { rm.focus(); setNative(rm, it.rm || 'OK'); rm.dispatchEvent(new Event('change', { bubbles: true })); rm.dispatchEvent(new Event('blur', { bubbles: true })); }
    await sleep(300); ev('apStep', { no: no, st: 'work', msg: 'Remarks typed · pressing ' + (un ? 'UnApprove' : 'Approve') + '…' });
    var re = un ? /^\s*un\s*-?\s*approve\s*$/i : /^\s*approve\s*$/i, ap = all('button', g).filter(vis).find(function (b) { return re.test(txt(b)); });
    if (!ap) { await apClose(g); return { st: 'fail', msg: (un ? 'UnApprove' : 'Approve') + ' button not found.' }; }
    lastMsg = ''; press(ap); var sure = false;
    for (var k = 0; k < 24; k++) { await sleep(350);
      var c = all('.swal2-popup button,.swal-modal button,.modal.show button,[role=dialog] button,dialog[open] button,.glass-modal button,.confirm button').filter(vis).find(function (b) { var s = txt(b); return b !== ap && /^(sure|yes|ok|confirm|yes,?\s*(un)?approve|approve)\b/i.test(s) && !/cancel|^no\b|discard/i.test(s) && !re.test(s); });
      if (c && !sure) { ev('apStep', { no: no, st: 'work', msg: 'Pressing Sure…' }); press(c); sure = true; continue; }
      if (sure && /approved|success|updated|saved/i.test(popupText())) break;
      if (/error|fail|invalid/i.test(popupText()) && k > 2) break; }
    await sleep(900); var msg = popupText().replace(/^\s*\|\s*/, '').slice(0, 160);
    var ok = all('.swal2-popup button,.swal-modal button,.modal.show button,[role=dialog] button').filter(vis).find(function (b) { return /^\s*ok\s*$/i.test(txt(b)); }); if (ok) press(ok);
    var g2 = apDlg(); if (g2) await apClose(g2);
    if (/error|fail|invalid/i.test(msg) && !/success/i.test(msg)) return { st: 'fail', msg: 'Portal: ' + msg };
    var V = await apSearch('', no), v = V.find(function (x) { return apNo(x) === no; }), vt = v ? txt(v) : '';
    if (!un && /approved\s*by/i.test(vt) && !/unapprov/i.test(vt)) return { st: 'ok', msg: 'Approved · checked in CUIMS' };
    if (un && /unapprov|reject/i.test(vt)) return { st: 'ok', msg: 'Unapproved · checked in CUIMS' };
    if (!v && sure) { var P = await apSearch('P', no); if (!P.some(function (x) { return apNo(x) === no; })) return { st: 'ok', msg: 'Done · no longer pending' }; }
    return sure ? { st: 'check', msg: 'Pressed Sure, but CUIMS still shows: ' + (vt.slice(0, 90) || 'nothing') } : { st: 'fail', msg: 'The "Are you sure" popup did not show.' };
  }
  async function doApRun(j) {
    var L = j.list || [], i = +(j.i || 0);
    for (; i < L.length; i++) { var jj = job(); if (!jj || jj.stop || jj.phase !== 'run') { ev('apDone', { stopped: true, i: i }); show('Stopped.', [['Back to app', function () { B.backApp && B.backApp(); }]]); return; }
      show('Approving ' + (i + 1) + ' of ' + L.length + ' · ' + L[i].no, [stopBtn()]);
      var res; try { res = await apOne(L[i]); } catch (e) { res = { st: 'fail', msg: 'Stopped: ' + (e && e.message || e) }; }
      ev('apStep', { no: String(L[i].no).toUpperCase(), st: res.st, msg: res.msg });
      var y = job(); if (y) { y.i = i + 1; put(y); } }
    var z = job(); if (z) { z.phase = 'done'; put(z); } ev('apDone', { i: L.length });
    show('All done.', [['Back to app', function () { B.backApp && B.backApp(); }]]);
  }
  /* ---- representatives: look up one or many emp codes, CUIMS hidden ---- */
  async function whoLook(code) {
    var q = code.replace(/^[A-Z]+/, '') || code, sel = '.staff-search-input-wrap input[type=search]', inp = all(sel).filter(vis)[0];
    if (!inp) { var sbtn = document.getElementById('search-staff') || btn(/staff\s*search/i); if (sbtn) sbtn.click(); for (var i = 0; i < 20 && !(inp = all(sel).filter(vis)[0]); i++) await sleep(300); }
    if (!inp) inp = document.querySelector(sel);
    if (!inp) return { emp: code, err: 'Staff Search did not open.' };
    inp.focus(); setNative(inp, ''); await sleep(150); setNative(inp, q);
    var box = null, t = '';
    for (var k = 0; k < 30; k++) { await sleep(350); box = document.querySelector('.staff-search-drawer-content'); t = box ? (box.innerText || box.textContent || '') : ''; if (/records?\s*found/i.test(t) && t.indexOf(q) >= 0) { await sleep(400); t = box.innerText || box.textContent || ''; break; } if (/no\s*records?|0\s*records?\s*found/i.test(t) && k > 3) break; }
    var lines = t.split(/\n+/).map(function (x) { return x.trim(); }).filter(function (x) { return x && !/^send$/i.test(x) && !/records?\s*found/i.test(x); });
    var at = -1; for (var n = 0; n < lines.length; n++) { if (lines[n].indexOf(q) >= 0) { at = n; break; } }
    var o = { emp: code, name: '', dept: '', desig: '' };
    if (at >= 0) { var m = lines[at].match(/^(.*?)\s*\(\s*([A-Z]*\d+)\s*\)/); if (m && m[1]) { o.name = m[1].trim(); o.emp = m[2].toUpperCase(); o.dept = lines[at + 1] || ''; o.desig = lines[at + 2] || ''; } else if (at > 0) { o.name = lines[at - 1]; var m2 = lines[at].match(/([A-Z]*\d+)/); if (m2) o.emp = m2[1].toUpperCase(); o.dept = lines[at + 1] || ''; o.desig = lines[at + 2] || ''; } }
    return o; }
  async function doWhoAll(j) {
    var L = j.list || [], i = +(j.i || 0);
    for (; i < L.length; i++) { var jj = job(); if (!jj || jj.stop || jj.phase !== 'run') break;
      var code = String(L[i]).toUpperCase().trim(); show('Reading ' + (i + 1) + ' of ' + L.length + ' · ' + code, [stopBtn()]);
      ev('whoStep', { emp: code, st: 'work' });
      var o; try { o = await whoLook(code); } catch (e) { o = { emp: code, err: String(e && e.message || e) }; }
      o.asked = code; ev('whoOne', o); var y = job(); if (y) { y.i = i + 1; put(y); } }
    var cl = document.querySelector('.staff-search-close'); if (cl) cl.click();
    var z = job(); if (z) { z.phase = 'done'; put(z); } ev('whoDone', { n: L.length });
    show('Done.', [['Back to app', function () { B.backApp && B.backApp(); }]]); }
  async function run() {
    if (G.busy) return; var j = job(); if (!j || j.phase !== 'run') return; G.busy = true;
    try {
      var gh = btn(/go\s*to\s*home/i); if (gh) { gh.click(); G.busy = false; setTimeout(run, 2500); return; }
      if (onLogin()) { await login(j); G.busy = false; setTimeout(run, 2500); return; }
      if (j.kind === 'logintest') { var z = job(); z.phase = 'done'; put(z); ev('gpLoginOk', { url: location.pathname }); show('Login works.', [['Back to app', function () { B.backApp && B.backApp(); }]]); G.busy = false; return; }
      var want = j.url ? new URL(j.url).pathname : ''; if (want && location.pathname.toLowerCase() !== want.toLowerCase()) { location.href = j.url; G.busy = false; setTimeout(run, 3000); return; }
      await sleep(1500);
      if (j.kind === 'gp') await doGp(j); else if (j.kind === 'st') await doStatus(j); else if (j.kind === 'appr') await doApprove(j); else if (j.kind === 'who') await doWho(j); else if (j.kind === 'find') await doFind(j); else if (j.kind === 'apList') await doApList(j); else if (j.kind === 'whoAll') await doWhoAll(j); else if (j.kind === 'apRun') await doApRun(j);
    } catch (e) { fail('Stopped: ' + (e && e.message || e)); }
    G.busy = false;
  }
  var last = location.href; setInterval(function () { if (location.href !== last) { last = location.href; G.busy = false; setTimeout(run, 1200); } }, 700);
  setTimeout(run, 1200);
})();
