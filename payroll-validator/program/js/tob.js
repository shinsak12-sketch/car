/* tob.js — 서명 캐릭터 '톱' (호박색 도트)
   Tob.svg(state, opt) : state = base | work | done | oops · opt = { size, anim, color, eye, cls }
   어디서나 같은 모양 · 같은 색. 상태는 눈 · 팔 · 다리 · 톱니로만 */
(function (root) {
  "use strict";
  var COLOR = "#EBA21E", EYE = "#1A1F1C";
  var ROWS = ["...........", "...XXXXX...", "..XXXXXXX..", ".XXXXXXXXX.", ".XXXXXXXXX.", ".XXEXXXEXX.", ".XXEXXXEXX.", ".XXXXXXXXX.", "..XXXXXXX..", "...XXXXX...", "..........."];
  function r(x, y, w, h, f) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + f + '"/>'; }
  function body(col) { var h = ""; ROWS.forEach(function (row, y) { var x = 0; while (x < row.length) { if (row[x] === ".") { x++; continue; } var s = x; while (x < row.length && row[x] !== ".") x++; h += r(s, y, x - s, 1, col); } }); return h; }
  function svg(state, opt) {
    opt = opt || {}; state = state || "base";
    var col = opt.color || COLOR, ey = opt.eye || EYE, an = opt.anim !== false, h = body(col);
    var ay = 7 + (state === "done" ? -1 : state === "oops" ? 1 : 0); h += r(-1, ay, 2, 1, col) + r(10, ay, 2, 1, col);
    var wk = an && state === "work";
    h += '<g class="' + (wk ? "to-sa" : "") + '">' + r(3, 10, 1, 2, col) + '</g><g class="' + (wk ? "to-sb" : "") + '">' + r(7, 10, 1, 2, col) + "</g>";
    var P = [[5, 0], [4, 0], [6, 0], [0, 4], [10, 4]], X = [[1, 2], [9, 2], [1, 8], [9, 8]], tp = function (L) { return L.map(function (q) { return r(q[0], q[1], 1, 1, col); }).join(""); }, fast = state === "work" ? " to-fast" : "";
    h += '<g class="' + (an ? "to-ta" + fast : "") + '">' + tp(P) + '</g><g class="' + (an ? "to-tb" + fast : "") + '"' + (an ? "" : ' style="opacity:0"') + ">" + tp(X) + "</g>";
    var E = [[3, 5], [7, 5]];
    if (state === "work") h += '<g class="' + (an ? "to-look" : "") + '">' + E.map(function (p) { return r(p[0], p[1], 1, 2, ey); }).join("") + "</g>";
    else if (state === "done") h += E.map(function (p) { return r(p[0] - 1, p[1] + 1, 1, 1, ey) + r(p[0], p[1], 1, 1, ey) + r(p[0] + 1, p[1] + 1, 1, 1, ey); }).join("");
    else if (state === "oops") h += E.map(function (p) { return r(p[0] - 1, p[1] + 1, 2, 1, ey); }).join("");
    else h += '<g class="' + (an ? "to-blink" : "") + '">' + E.map(function (p) { return r(p[0], p[1], 1, 2, ey); }).join("") + "</g>";
    var sz = opt.size ? ' width="' + opt.size + '" height="' + Math.round(opt.size * 16 / 17) + '"' : "";
    return '<svg class="tob' + (opt.cls ? " " + opt.cls : "") + '" viewBox="-3 -2 17 16"' + sz + ' xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true"><g class="' + (an ? "to-bob" : "") + '">' + h + "</g></svg>";
  }
  /* 브라우저 탭 아이콘 */
  function favicon(state) {
    try { var s = svg(state || "base", { anim: false }).replace('class="tob"', ""), l = document.querySelector('link[rel="icon"]'); if (!l) { l = document.createElement("link"); l.rel = "icon"; document.head.appendChild(l); } l.type = "image/svg+xml"; l.href = "data:image/svg+xml," + encodeURIComponent(s); } catch (e) { }
  }
  root.Tob = { svg: svg, favicon: favicon, COLOR: COLOR, NAME: "급여검증 프로그램", BY: "Made by SHIN" };
  favicon("base");
  /* 늘 보이는 자리: 앱 이름 왼쪽 · 상태줄 왼쪽 끝 */
  function put(id, st, sz) { var el = document.getElementById(id); if (el) el.innerHTML = svg(st, { size: sz }); }
  put("tobMark", "base", 28); put("readyTob", "base", 16);
  /* ── 이스터에그: 머리줄 톱을 누르면 화면 여기저기 뛰어다니다 펑 사라짐 ── */
  var ROMP = false;
  function romp() {
    if (ROMP) return; ROMP = true;
    var mk = document.getElementById("tobMark"), st = mk ? mk.getBoundingClientRect() : { left: 20, top: 10, width: 30, height: 28 };
    var S = 52, W = innerWidth, H = innerHeight, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    var el = document.createElement("div"); el.className = "tob-romp"; el.style.width = S + "px"; document.body.appendChild(el);
    if (mk) mk.style.visibility = "hidden";
    function face(f) { el.innerHTML = svg(f, { size: S }); }
    function at(x, y, flip, sq) { el.style.transform = "translate(" + Math.round(x - S / 2) + "px," + Math.round(y - S) + "px) scale(" + (flip ? -1 : 1) * (sq ? sq[0] : 1) + "," + (sq ? sq[1] : 1) + ")"; }
    function dust(x, y, n, big) { for (var i = 0; i < n; i++) { var d = document.createElement("i"); d.className = "tob-dust" + (big ? " big" : ""); var a = Math.PI * 2 * i / n + Math.random() * .4, r = (big ? 60 : 22) + Math.random() * (big ? 40 : 14); d.style.left = x + "px"; d.style.top = y + "px"; d.style.setProperty("--dx", Math.round(Math.cos(a) * r) + "px"); d.style.setProperty("--dy", Math.round(Math.sin(a) * r - (big ? 10 : 6)) + "px"); d.style.background = i % 3 ? "#EBA21E" : big ? "#1D7A4C" : "#F6D58E"; document.body.appendChild(d); setTimeout(function (n2) { return function () { n2.remove(); }; }(d), 900); } }
    var x = st.left + st.width / 2, y = st.top + st.height, pts = [], n = 6 + Math.floor(Math.random() * 3);
    for (var i = 0; i < n; i++) pts.push([60 + Math.random() * (W - 120), 140 + Math.random() * (H - 200)]);
    face("work"); at(x, y, false);
    if (reduce) { el.style.transition = "opacity .6s"; setTimeout(function () { el.style.opacity = 0; }, 600); setTimeout(end, 1300); return; }
    var k = 0;
    function hop() {
      if (k >= pts.length) return finale();
      var x0 = x, y0 = y, x1 = pts[k][0], y1 = pts[k][1], dur = 420 + Math.random() * 260, hgt = 70 + Math.random() * 120, t0 = performance.now(), flip = x1 < x0;
      face(k % 3 === 2 ? "done" : "work");
      (function step(now) { var t = Math.min(1, (now - t0) / dur), e = t; var cx = x0 + (x1 - x0) * e, cy = y0 + (y1 - y0) * e - Math.sin(Math.PI * t) * hgt;
        at(cx, cy, flip, t < .12 ? [1.12, .86] : t > .9 ? [1.1, .9] : [.94, 1.08]);
        if (t < 1) requestAnimationFrame(step); else { x = x1; y = y1; at(x, y, flip, [1.15, .82]); dust(x, y - 4, 6); k++; setTimeout(hop, 90 + Math.random() * 160); } })(t0);
    }
    function finale() {
      face("done"); var t0 = performance.now(), y0 = y;
      (function up(now) { var t = Math.min(1, (now - t0) / 520), cy = y0 - Math.sin(Math.PI * t * .5) * 90; el.style.transform = "translate(" + Math.round(x - S / 2) + "px," + Math.round(cy - S) + "px) rotate(" + Math.round(t * 360) + "deg) scale(" + (1 - t * .35) + ")";
        if (t < 1) requestAnimationFrame(up); else { dust(x, cy - S / 2, 14, true); el.remove(); setTimeout(end, 650); } })(t0);
    }
    function end() { if (el.parentNode) el.remove(); if (mk) { mk.style.visibility = ""; mk.classList.add("tob-back"); setTimeout(function () { mk.classList.remove("tob-back"); }, 600); } ROMP = false; }
    setTimeout(hop, 120);
  }
  root.Tob.romp = romp;
  var mk = document.getElementById("tobMark"); if (mk) { mk.title = "급여검증 프로그램 · Made by SHIN"; mk.addEventListener("click", romp); }
  root.Tob.busy = function (on) { put("readyTob", on ? "work" : "base", 16); favicon(on ? "work" : "base"); };
})(this);
