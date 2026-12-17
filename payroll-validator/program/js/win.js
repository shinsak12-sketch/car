/* win.js — 프로그램 안 창 (예전 새 브라우저 창 대신)
   PVWin.open(title, opt) → 새 창 객체처럼 쓰는 것 { document, close(), focus(), print() }
   · 창 속 프레임에 예전 창 화면을 그대로 씀 → 안쪽 스크립트의 window.opener 는 본 화면을 가리킴
   · [— 최소화] [□ 최대화/이전 크기] [✕ 닫기] · 제목줄 끌어 옮기기 · 두 번 누르면 최대화 · 네 변·모서리 크기 바꾸기
   · 같은 종류 창(key)은 하나만 — 다시 열면 내용만 바꿈 · 자리·크기·최대화는 종류별로 기억 */
window.PV_BUILD = window.PV_BUILD || {}; window.PV_BUILD['win'] = '2.0.0';
(function (root) {
  "use strict";
  var IC = {
    min: '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 6.5h8" stroke="currentColor" stroke-width="1.4" fill="none"/></svg>',
    max: '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><rect x="2" y="2" width="8" height="8" rx="1" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    res: '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><rect x="2" y="4" width="6" height="6" rx="1" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M4 4V2.6c0-.3.3-.6.6-.6H9.4c.3 0 .6.3.6.6v4.8c0 .3-.3.6-.6.6H8" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>',
    x: '<svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>'
  };
  var WINS = [], Z = 100, n = 0;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function geo() { try { return (root.Store && Store.pref("winGeom")) || {}; } catch (e) { return {}; } }
  function saveGeo(k, v) { try { var G = geo(); G[k] = Object.assign(G[k] || {}, v); Store.pref("winGeom", G); } catch (e) {} }
  function layer() { var l = document.getElementById("winLayer"); if (!l) { l = document.createElement("div"); l.id = "winLayer"; document.body.appendChild(l); } return l; }
  function dock() { var d = document.getElementById("wdock"); if (!d) { d = document.createElement("div"); d.id = "wdock"; d.setAttribute("aria-label", "줄여 둔 창"); document.body.appendChild(d); } return d; }
  function area() { /* 창이 놓일 영역 = 리본 아래 ~ 상태줄 위 */
    var top = 0, bot = innerHeight, rb = document.querySelector(".ribbon"), sb = document.querySelector(".statusbar");
    if (rb && rb.offsetParent !== null) top = rb.getBoundingClientRect().bottom; else { var tb = document.querySelector(".titlebar"); if (tb) top = tb.getBoundingClientRect().bottom; }
    if (sb) bot = sb.getBoundingClientRect().top;
    return { top: top, bottom: bot, left: 0, right: innerWidth };
  }
  function kindOf(title) { return String(title || "창").replace(/\s*\d{4}[-.]\d{2}.*$/, "").trim() || "창"; }

  function front(w) { w.el.style.zIndex = ++Z; WINS.forEach(function (x) { x.el.classList.toggle("wtop", x === w); }); }
  function place(w) {
    var a = area(), G = geo()[w.kind] || {}, aw = a.right - a.left, ah = a.bottom - a.top;
    var W = Math.min(G.w || Math.round(aw * 0.86), aw - 16), H = Math.min(G.h || Math.round(ah * 0.86), ah - 16);
    var x = G.x != null ? G.x : Math.round((aw - W) / 2) + (n % 5) * 22, y = G.y != null ? G.y : Math.round(a.top + (ah - H) / 2) + (n % 5) * 18;
    x = Math.max(8 - W + 160, Math.min(aw - 160, x)); y = Math.max(a.top + 4, Math.min(a.bottom - 60, y));
    w.el.style.left = x + "px"; w.el.style.top = y + "px"; w.el.style.width = W + "px"; w.el.style.height = H + "px";
    w.el.classList.toggle("wmax", !!G.max); fitMax(w); syncMaxBtn(w);
  }
  function fitMax(w) { if (!w.el.classList.contains("wmax")) return; var a = area(); w.el.style.setProperty("--mt", (a.top + 6) + "px"); w.el.style.setProperty("--mb", (innerHeight - a.bottom + 6) + "px"); }
  function syncMaxBtn(w) { var b = w.el.querySelector("[data-wmax]"), on = w.el.classList.contains("wmax"); if (b) { b.innerHTML = on ? IC.res : IC.max; b.title = on ? "이전 크기" : "최대화"; b.setAttribute("aria-label", b.title); } }
  function toggleMax(w) { var on = !w.el.classList.contains("wmax"); w.el.classList.toggle("wmax", on); fitMax(w); syncMaxBtn(w); saveGeo(w.kind, { max: on }); }
  function minimize(w) {
    w.el.classList.add("wmin"); w.min = true;
    var ch = document.createElement("button"); ch.type = "button"; ch.className = "wchip"; ch.title = "다시 열기";
    ch.innerHTML = (root.Tob ? Tob.svg("base", { size: 16, anim: false }) : "") + "<span>" + esc(w.title) + "</span>" + IC.max;
    ch.onclick = function () { restore(w); }; w.chip = ch; dock().appendChild(ch);
  }
  function restore(w) { if (w.chip) { w.chip.remove(); w.chip = null; } w.el.classList.remove("wmin"); w.min = false; front(w); }
  function close(w) { if (w.closed) return; w.closed = true; if (w.chip) w.chip.remove(); w.el.remove(); WINS = WINS.filter(function (x) { return x !== w; }); if (w.onClose) try { w.onClose(); } catch (e) {} }
  function link(w) { /* 안쪽 화면의 opener·close 를 이 창에 연결 (document.write 뒤에도 다시) */
    try { var cw = w.frame.contentWindow; cw.opener = window; cw.close = function () { close(w); }; cw.__pvWinTitle = w.title; } catch (e) {}
  }

  function open(title, opt) {
    opt = opt || {};
    var key = opt.key || kindOf(title), ex = WINS.filter(function (x) { return x.key === key; })[0];
    if (ex) { ex.title = title; ex.el.querySelector(".wt-t").textContent = title; if (ex.min) restore(ex); front(ex); resetFrame(ex); return ex.api; }
    n++;
    var el = document.createElement("div"); el.className = "awin"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", title);
    el.innerHTML = '<div class="wh">' + (root.Tob ? Tob.svg("work", { size: 20 }) : "") + '<h4 class="wt-t"></h4><span class="wt-m"></span><span class="sp"></span>' +
      '<span class="wctl"><button type="button" class="wb" data-wmin title="최소화" aria-label="최소화">' + IC.min + '</button><button type="button" class="wb" data-wmax title="최대화" aria-label="최대화">' + IC.max + '</button><button type="button" class="wb wx" data-wx title="닫기" aria-label="닫기">' + IC.x + "</button></span></div>" +
      '<div class="wy"></div>' + ["n", "s", "e", "w", "ne", "nw", "se", "sw"].map(function (d) { return '<div class="wrz wrz-' + d + '" data-rz="' + d + '"></div>'; }).join("");
    el.querySelector(".wt-t").textContent = title;
    if (opt.meta) el.querySelector(".wt-m").textContent = opt.meta;
    layer().appendChild(el);
    var w = { key: key, kind: opt.geoKey || key, title: title, el: el, onClose: opt.onClose };
    WINS.push(w); place(w); front(w); resetFrame(w);
    el.addEventListener("mousedown", function () { front(w); }, true);
    el.querySelector("[data-wmin]").onclick = function () { minimize(w); };
    el.querySelector("[data-wmax]").onclick = function () { toggleMax(w); };
    el.querySelector("[data-wx]").onclick = function () { close(w); };
    var hd = el.querySelector(".wh");
    hd.addEventListener("dblclick", function (e) { if (!e.target.closest("button")) toggleMax(w); });
    hd.addEventListener("pointerdown", function (e) { if (e.button !== 0 || e.target.closest("button") || el.classList.contains("wmax")) return; drag(e, w, null); });
    el.querySelectorAll(".wrz").forEach(function (h) { h.addEventListener("pointerdown", function (e) { if (e.button !== 0 || el.classList.contains("wmax")) return; e.stopPropagation(); drag(e, w, h.dataset.rz); }); });
    w.api = {
      get document() { return w.frame.contentDocument; },
      get window() { return w.frame.contentWindow; },
      close: function () { close(w); }, focus: function () { restore(w); front(w); }, print: function () { try { w.frame.contentWindow.print(); } catch (e) {} },
      get closed() { return !!w.closed; }
    };
    return w.api;
  }
  function resetFrame(w) {
    var y = w.el.querySelector(".wy"); y.innerHTML = "";
    var f = document.createElement("iframe"); f.title = w.title; f.setAttribute("tabindex", "0");
    y.appendChild(f); w.frame = f; link(w);
    f.addEventListener("load", function () { link(w); });
    /* document.write 직후에도 연결 (load 전 클릭 대비) */
    var d = f.contentDocument, ow = d.write.bind(d), oc = d.close.bind(d);
    d.write = function () { var r = ow.apply(null, arguments); link(w); return r; };
    d.close = function () { var r = oc(); link(w); return r; };
  }
  function drag(e, w, rz) {
    e.preventDefault();
    var el = w.el, r = el.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, a = area();
    document.body.classList.add(rz ? "wsizing" : "wdragging"); if (rz) document.body.dataset.rz = rz;
    function mv(ev) {
      var dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!rz) {
        var x = Math.max(160 - r.width, Math.min(innerWidth - 160, r.left + dx)), y = Math.max(a.top + 2, Math.min(a.bottom - 40, r.top + dy));
        el.style.left = x + "px"; el.style.top = y + "px"; return;
      }
      var L = r.left, T = r.top, W = r.width, H = r.height;
      if (rz.indexOf("e") >= 0) W = r.width + dx; if (rz.indexOf("s") >= 0) H = r.height + dy;
      if (rz.indexOf("w") >= 0) { W = r.width - dx; L = r.left + dx; } if (rz.indexOf("n") >= 0) { H = r.height - dy; T = r.top + dy; }
      if (W < 380) { if (rz.indexOf("w") >= 0) L -= 380 - W; W = 380; } if (H < 220) { if (rz.indexOf("n") >= 0) T -= 220 - H; H = 220; }
      T = Math.max(a.top + 2, T);
      el.style.left = L + "px"; el.style.top = T + "px"; el.style.width = W + "px"; el.style.height = H + "px";
    }
    function up() {
      removeEventListener("pointermove", mv); removeEventListener("pointerup", up);
      document.body.classList.remove("wdragging", "wsizing"); delete document.body.dataset.rz;
      var q = el.getBoundingClientRect(); saveGeo(w.kind, { x: Math.round(q.left), y: Math.round(q.top), w: Math.round(q.width), h: Math.round(q.height) });
    }
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }
  addEventListener("resize", function () { WINS.forEach(fitMax); });
  /* Esc = 맨 위 창 닫기 (본 화면에서만 · 대화 상자가 떠 있으면 그쪽이 먼저) */
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || document.querySelector(".dlg-wrap, .modal-ov, .cmdk, .drawer.on, .pop")) return;
    var top = WINS.filter(function (w) { return !w.min; }).sort(function (a, b) { return (+b.el.style.zIndex) - (+a.el.style.zIndex); })[0];
    if (top) { e.preventDefault(); close(top); }
  });
  root.PVWin = { open: open, list: function () { return WINS.slice(); }, closeAll: function () { WINS.slice().forEach(close); } };
})(this);
