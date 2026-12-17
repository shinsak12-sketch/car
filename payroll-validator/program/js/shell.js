/* shell.js — 화면 틀: 첫 화면 · storage 읽기/자동 저장 · 리본 · 작업월 달력 · 진행 단계 · 알림 서랍 · 명령 찾기 · 상태줄
   계산은 하지 않음. app.js(PVApp)의 함수만 부름 → 계산 결과는 예전과 같음. */
window.PV_BUILD = window.PV_BUILD || {}; window.PV_BUILD['shell'] = '2.0.0';
(function (root) {
  "use strict";
  var A = root.PVApp, PV = root.PV, S = root.Store;
  var APP_VER = "2.0.0", FORMAT_VER = 1, NAME = "급여검증 프로그램";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var nf = function (n) { return (n == null || n === "") ? "–" : Number(n).toLocaleString("ko-KR"); };
  var tob = function (st, sz) { return root.Tob ? Tob.svg(st, { size: sz || 20 }) : ""; };
  var z2 = function (n) { return String(n).padStart(2, "0"); };
  var ymOf = function (y, m) { return y + "-" + z2(m); };
  var folderOf = function (y, m) { return String(y).slice(2) + "." + z2(m); };
  var hm = function () { var d = new Date(); return z2(d.getHours()) + ":" + z2(d.getMinutes()); };
  var toast = function (m, k) { A.toast(m, k); };

  /* ================= 대화 상자 · 팝오버 ================= */
  var UI = root.UI = {};
  UI.dialog = function (o) {
    UI.closeDialog();
    var w = document.createElement("div"); w.className = "dlg-wrap"; w.setAttribute("role", "dialog");
    var btns = (o.buttons || [{ text: o.okText || "닫기", pri: true }]).map(function (b, i) { return '<button type="button" class="btn' + (b.pri ? " btn-primary" : "") + (b.cls ? " " + b.cls : "") + '" data-db="' + i + '">' + esc(b.text) + "</button>"; }).join("");
    w.innerHTML = '<div class="dlg' + (o.wide ? " wide" : "") + '"><div class="dlg-h">' + (o.face ? tob(o.face, 24) : "") + "<h3>" + esc(o.title || "") + '</h3><button type="button" class="wb wx" data-dc aria-label="닫기">✕</button></div><div class="dlg-b">' + (o.body || "") + '</div><div class="dlg-f">' + btns + "</div></div>";
    document.body.appendChild(w);
    w.addEventListener("click", function (e) {
      if (e.target === w || e.target.closest("[data-dc]")) { UI.closeDialog(); if (o.onCancel) o.onCancel(); return; }
      var b = e.target.closest("[data-db]"); if (!b) return; var bb = (o.buttons || [{}])[+b.dataset.db] || {};
      if (bb.fn && bb.fn(w) === false) return; UI.closeDialog();
    });
    if (o.onOpen) o.onOpen(w);
    setTimeout(function () { var f = w.querySelector("input,select,textarea,.btn-primary"); if (f) f.focus(); }, 30);
    return w;
  };
  UI.closeDialog = function () { var w = $(".dlg-wrap"); if (w) w.remove(); };
  var POP = null;
  UI.pop = function (html, anchor, cls) {
    UI.closePop(); var el = document.createElement("div"); el.className = "pop " + (cls || ""); el.innerHTML = html; document.body.appendChild(el);
    var r = anchor.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px"; el.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - h - 8)) + "px";
    el.addEventListener("pointerdown", function (e) { e.stopPropagation(); }); POP = el; return el;
  };
  UI.closePop = function () { if (POP) { POP.remove(); POP = null; } };
  document.addEventListener("pointerdown", function () { UI.closePop(); });

  /* ================= 첫 화면 (상태별) ================= */
  var TREE = '<div class="tree"><b>storage</b>\n├─ <b>2026</b>\n│   ├─ <b>공통</b>  <i>— 연봉·명부·발령·휴가·공휴일·기타수당 (매달 복사 안 함)</i>\n│   ├─ <b>26.11</b> <i>— 11월 급여대장</i>\n│   └─ <b>26.12</b> <i>— 12월 급여대장 · 그 달 파일</i>\n├─ data   <i>— 처리내역·수기입력·퇴직자·기준값 (자동 저장 · 엑셀)</i>\n└─ backup <i>— 자동 백업</i></div>';
  function cover(state, extra) {
    var c = $("#cover"), face = "base", h = "";
    document.body.classList.add("covered");
    if (state === "unsupported") { face = "oops"; h = "<h2>크롬 · 엣지 최신 버전으로 여세요</h2><p>이 브라우저는 폴더 연결(File System Access)을 지원하지 않음.<br>index.html 을 크롬 또는 엣지로 열면 됨.</p>"; }
    else if (state === "none") h = "<h2>storage 폴더 연결</h2><p>한 번 연결하면 다음부터는 바로 열림.<br>프로그램(program 폴더)은 업데이트 때 통째로 바꾸고, 자료는 storage 에만 둠.</p>" + TREE + '<div class="cv-acts"><button class="btn btn-primary btn-lg" id="cvPick">' + IC.folder + ' storage 폴더 연결</button><button class="btn btn-lg" data-help>도움말</button></div>';
    else if (state === "needPermission") h = "<h2>지난번 폴더를 계속 쓸까요?</h2><p><b>" + esc(S.dirName()) + "</b> 폴더 권한을 다시 허락해야 함 (브라우저 보안).</p>" + '<div class="cv-acts"><button class="btn btn-primary btn-lg" id="cvAllow">이 폴더 계속 사용</button><button class="btn btn-lg" id="cvPick">다른 폴더 고르기</button></div>';
    else if (state === "loading") { face = "work"; h = "<h2>불러오는 중</h2><p class=\"cv-prog\">" + esc(extra || "") + '</p><div class="cv-bar"><i style="width:' + (extra && extra.pct || 8) + '%"></i></div>'; }
    else if (state === "program") { face = "oops"; h = "<h2>program 폴더를 고름</h2><p>프로그램 폴더 말고 <b>storage</b> 폴더를 골라야 함.</p>" + TREE + '<div class="cv-acts"><button class="btn btn-primary btn-lg" id="cvPick">' + IC.folder + " storage 다시 고르기</button></div>"; }
    else if (state === "newer") { face = "oops"; h = "<h2>더 새 프로그램이 저장한 자료</h2><p>" + esc(extra || "") + "<br>program 폴더를 새 버전으로 바꾸고 다시 여세요.</p>"; }
    else if (state === "error") { face = "oops"; h = "<h2>폴더를 열 수 없음</h2><p>" + esc(extra || "") + '</p><div class="cv-acts"><button class="btn btn-primary btn-lg" id="cvPick">' + IC.folder + " 폴더 다시 고르기</button></div>"; }
    c.innerHTML = '<div class="cv-card">' + tob(face, 76) + h + '<div class="cv-sig">' + NAME + " v" + APP_VER + " · MADE BY SHIN</div></div>";
    c.hidden = false;
    var pk = $("#cvPick"); if (pk) pk.onclick = function () { S.pick().then(start, function (e) { if (e && e.name === "ProgramFolder") cover("program"); }); };
    var al = $("#cvAllow"); if (al) al.onclick = function () { S.askPermission().then(function (ok) { if (ok) start(); else cover("needPermission"); }); };
    status(state === "loading" ? "work" : face === "oops" ? "oops" : "base", state === "loading" ? "불러오는 중" : "폴더 연결 전");
  }
  function uncover() { $("#cover").hidden = true; document.body.classList.remove("covered"); }

  /* ================= 아이콘 ================= */
  var sv = function (d, w) { return '<svg width="' + (w || 17) + '" height="' + (w || 17) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var IC = {
    folder: sv('<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', 15),
    cal: sv('<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4"/>', 15),
  };

  /* ================= 상태줄 · 저장 표시 ================= */
  function status(face, text) {
    var t = $("#sbTob"); if (t) t.innerHTML = tob(face || "base", 16);
    var x = $("#sbText"); if (x && text != null) x.textContent = text;
    if (root.Tob) Tob.favicon(face === "work" ? "work" : "base");
  }
  var SAVE = { state: "idle", at: "", err: "" };
  function renderSave() {
    var el = $("#saveInd"); if (!el) return;
    var ro = S.readOnly(), s = SAVE.state;
    el.className = "tc save " + (ro ? "ro" : s);
    el.innerHTML = ro ? '<span class="dot"></span>보기 전용 <button type="button" class="tclink" id="takeOver">이 창에서 저장하기</button>'
      : s === "saving" ? '<span class="dot"></span>저장 중…'
      : s === "err" ? '<span class="dot"></span>저장 실패 · ' + esc(SAVE.err) + " (눌러서 다시)"
      : s === "saved" ? '<span class="dot"></span>저장됨 · ' + SAVE.at
      : '<span class="dot"></span>자동 저장 켜짐';
    var b = $("#takeOver"); if (b) b.onclick = function (e) { e.stopPropagation(); S.takeOver(); renderSave(); toast("이 창에서 저장함", "ok"); };
  }

  /* ================= 자료 읽기 ================= */
  var CUR = { y: 0, m: 0, ym: "", loaded: null, months: [] };
  var MONTH_RE = /^(\d{2}|\d{4})[.\-_ ]?(\d{1,2})월?$/;
  function scanMonths() {   // storage 안의 연도/월 폴더 목록 → ['2026-12', …]
    return S.listDirs("").then(function (ys) {
      var years = ys.filter(function (y) { return /^\d{4}$/.test(y); });
      return Promise.all(years.map(function (y) {
        return S.listDirs(y).then(function (ds) {
          return ds.map(function (d) { var mt = d.match(MONTH_RE); if (!mt) return null; var mm = +mt[2]; if (mm < 1 || mm > 12) return null; return { ym: ymOf(+y, mm), dir: y + "/" + d }; }).filter(Boolean);
        });
      })).then(function (L) { var o = []; L.forEach(function (a) { o = o.concat(a); }); o.sort(function (a, b) { return a.ym < b.ym ? -1 : 1; }); return o; });
    });
  }
  function monthDir(y, m) { var f = CUR.months.filter(function (x) { return x.ym === ymOf(y, m); })[0]; return f ? f.dir : y + "/" + folderOf(y, m); }
  var UPLOAD_KIND = function (name) { if (/연차/.test(name)) return "annual"; if (/생산성/.test(name)) return "prod"; if (/기타\s*(지급|공제|업로드|항목)|^기타(?!수당)/.test(name)) return "etc"; return null; };
  function parseFile(f) {   // 파일 하나 → {type, data} (캐시: 경로·크기·수정시각이 같으면 다시 안 읽음)
    var key = f.dir + "/" + f.path + "|" + f.size + "|" + f.lastModified;
    return S.cacheGet(key).then(function (c) {
      if (c) return c;
      return S.readHandle(f.handle).then(function (buf) {
        var r = { type: "unknown", data: null };
        try {
          var up = UPLOAD_KIND(f.name), res = PV.readWorkbook(buf, f.name);
          var strongs = ["ledger", "salary", "roster", "order", "vacation", "holiday"];
          if (up && strongs.indexOf(res.type) < 0) r = { type: "upload", kind: up, data: PV.readAmount(buf, up === "etc") };
          else {
            r = { type: res.type, data: res.data };
            // 기타수당으로 잡혔는데 구분값에 직책수당·직무수당이 없으면 기타수당 파일 아님
            if (res.type === "dutyextra" && !JSON.stringify(res.rawRows || []).match(/직책수당|직무수당/) && !/기타수당|직책수당|직무수당|본점/.test(f.name)) r = { type: "unknown", data: null };
          }
        } catch (e) { r = { type: "error", data: null, err: String(e && e.message || e) }; }
        S.cacheSet(key, r); return r;
      });
    });
  }
  function readFolder(dir, onFile) {
    return S.listFiles(dir).then(function (fs) {
      fs = (fs || []).filter(function (f) { return /\.xls[xm]?$/i.test(f.name) && !/^~\$/.test(f.name); });
      var out = [];
      return fs.reduce(function (p, f) { return p.then(function () { if (onFile) onFile(f); return parseFile(f).then(function (r) { out.push({ file: f, r: r }); }); }); }, Promise.resolve()).then(function () { return out; });
    });
  }
  function loadMonth(y, m, opts) {
    opts = opts || {};
    var ym = ymOf(y, m);
    return flushSave().then(function () {
      CUR.y = y; CUR.m = m; CUR.ym = ym; try { S.pref("lastYM", ym); } catch (e) {}
      status("work", ym + " 자료 읽는 중"); if (root.Tob) Tob.busy(true);
      setPeriod(y, m);
      var common = y + "/공통", md = monthDir(y, m), cnt = 0;
      var tick = function (f) { cnt++; status("work", ym + " 자료 읽는 중 · " + cnt + " · " + f.name); };
      var prevs = []; for (var k = 1; k <= 12; k++) { var t = new Date(y, m - 1 - k, 1); prevs.push({ y: t.getFullYear(), m: t.getMonth() + 1 }); }
      return Promise.all([readFolder(common, tick), readFolder(md, tick)]).then(function (two) {
        return prevs.reduce(function (p, q) {
          return p.then(function (acc) {
            var d = monthDir(q.y, q.m);
            return S.hasDir(d).then(function (ok) { if (!ok) return acc; return readFolder(d, tick).then(function (L) { acc.push({ ym: ymOf(q.y, q.m), dir: d, items: L.filter(function (x) { return x.r.type === "ledger"; }) }); return acc; }); });
          });
        }, Promise.resolve([])).then(function (prevL) { return assemble(two[0], two[1], prevL, ym, common, md); });
      });
    }).then(function (L) {
      CUR.loaded = L;
      A.applyLoaded(L);
      return readMonthData(ym).then(function (D) {
        var pm = new Date(y, m - 2, 1);
        return readMonthData(ymOf(pm.getFullYear(), pm.getMonth() + 1)).then(function (P) {
          var st = (D && D.state) || {};
          // 이번 달 폴더에서 찾은 업로드 파일(저장된 업로드가 없을 때만)
          st.uploads = st.uploads || {};
          Object.keys(L.uploads || {}).forEach(function (k) { if (!st.uploads[k]) st.uploads[k] = L.uploads[k]; });
          var prevRes = ((P && P.marks) || []).map(function (mk) { return [mk.사번, { review: mk.review || null, processedMode: mk.processedMode || null }]; });
          A.applyMonthState(st, prevRes);
          MARKS = new Map(((D && D.marks) || []).map(function (mk) { return [mk.사번, mk]; }));
          LAST.month = JSON.stringify(monthSnap());
          META.calcAt = (D && D.calcAt) || ""; META.verifyAt = (D && D.verifyAt) || "";
          renderFiles(); renderProgress(); renderAlertBadge();
          if (root.Tob) Tob.busy(false);
          var miss = ["salary", "roster", "order"].filter(function (t) { return !L[t]; });
          status(miss.length ? "oops" : "done", miss.length ? ym + " · 필수 자료 빠짐" : ym + " 자료 준비됨");
          // 지난번에 검증까지 했던 달이면 이어서 (계산 → 검증 → 저장된 처리 다시 입힘)
          if (!miss.length && META.verifyAt && L.ledger && opts.resume !== false) {
            setTimeout(function () { try { A.runCalc(false); if (A.payroll() && !A.payroll().blocked) A.runVerify(false); } catch (e) { console.error(e); } }, 30);
          }
        });
      });
    }).catch(function (e) {
      if (root.Tob) Tob.busy(false);
      if (e && e.name === "NewerFormat") { cover("newer", e.message); return; }
      console.error(e); status("oops", "읽기 오류 · " + (e && e.message || e)); toast("자료 읽기 오류 · " + (e && e.message || e), "bad");
    });
  }
  function assemble(commonL, monthL, prevL, ym, commonDir, monthDirName) {
    var L = { files: {}, fileCounts: {}, srcs: {}, holiday: [], dutyextra: [], uploads: {}, unknown: [], ledgerSrc: [] };
    var MULTI = { order: 1, salary: 1, vacation: 1 };
    var byType = function (list, t) { return list.filter(function (x) { return x.r.type === t; }); };
    ["salary", "roster", "order", "vacation", "holiday", "dutyextra"].forEach(function (t) {
      var mon = byType(monthL, t), com = byType(commonL, t), use = mon.length ? mon : com, where = mon.length ? monthDirName : commonDir;
      if (!use.length) return;
      if (t === "holiday") { var set = {}; use.forEach(function (x) { (x.r.data || []).forEach(function (d) { set[d] = 1; }); }); L.holiday = Object.keys(set).sort(); }
      else if (MULTI[t]) { L[t] = []; use.forEach(function (x) { L[t] = L[t].concat(x.r.data || []); }); }
      else L[t] = use[use.length - 1].r.data;
      L.fileCounts[t] = use.length; L.files[t] = use.length > 1 ? use.length + "개 파일" : use[0].file.name;
      L.srcs[t] = { where: where, n: use.length, names: use.map(function (x) { return x.file.name; }), rows: Array.isArray(L[t]) ? L[t].length : (t === "holiday" ? L.holiday.length : 0) };
    });
    // 급여대장: 이번 달 폴더 + 공통 + 지난 12개월 폴더 → 귀속년월마다 한 파일 것만 (그 달 폴더 우선)
    var srcs = [];
    byType(monthL, "ledger").forEach(function (x) { srcs.push({ ym: ym, dir: monthDirName, name: x.file.name, rows: x.r.data || [] }); });
    byType(commonL, "ledger").forEach(function (x) { srcs.push({ ym: null, dir: commonDir, name: x.file.name, rows: x.r.data || [] }); });
    prevL.forEach(function (p) { p.items.forEach(function (x) { srcs.push({ ym: p.ym, dir: p.dir, name: x.file.name, rows: x.r.data || [] }); }); });
    var nYM = function (v) { v = String(v || "").replace(/[^0-9]/g, ""); return v.length >= 6 ? v.slice(0, 4) + "-" + v.slice(4, 6) : ""; };
    var perYM = {};
    srcs.forEach(function (s, si) {
      s.rows.forEach(function (r) { if (!nYM(r.귀속년월) && s.ym) r.귀속년월 = s.ym; });
      var yms = {}; s.rows.forEach(function (r) { var k = nYM(r.귀속년월) || "?"; yms[k] = 1; });
      Object.keys(yms).forEach(function (k) { (perYM[k] = perYM[k] || []).push(si); });
    });
    var ledger = [];
    Object.keys(perYM).forEach(function (k) {
      var cand = perYM[k], pick = cand.filter(function (si) { return srcs[si].ym === k; })[0]; if (pick == null) pick = cand[0];
      var s = srcs[pick]; s.rows.forEach(function (r) { if ((nYM(r.귀속년월) || "?") === k) ledger.push(r); });
      L.ledgerSrc.push({ ym: k, dir: s.dir, name: s.name, n: s.rows.filter(function (r) { return (nYM(r.귀속년월) || "?") === k; }).length });
    });
    L.ledgerSrc.sort(function (a, b) { return a.ym < b.ym ? 1 : -1; });
    if (ledger.length) { L.ledger = ledger; var cur = L.ledgerSrc.filter(function (x) { return x.ym === ym; })[0]; L.files.ledger = cur ? cur.name : "지난 달 대장만"; }
    byType(monthL, "upload").forEach(function (x) { L.uploads[x.r.kind] = { name: x.file.name, rows: x.r.data || [] }; });
    commonL.concat(monthL).forEach(function (x) { if (x.r.type === "unknown" || x.r.type === "error") L.unknown.push({ name: x.file.name, dir: x.file.dir, err: x.r.err || "" }); });
    L.monthDir = monthDirName; L.commonDir = commonDir; L.ym = ym;
    return L;
  }

  /* ================= 저장 (data 폴더 · 엑셀) ================= */
  var MARKS = new Map(), APPLYING = false, LAST = { month: "", slots: "", config: "" }, META = { calcAt: "", verifyAt: "" };
  function marksOf(v) {
    if (!v) return Array.from(MARKS.values());
    return v.rows.filter(function (r) { return r.review || r.processedMode; }).map(function (r) { return { 사번: r.사번, 성명: r.성명 || "", review: r.review || null, processedMode: r.processedMode || null, errMemo: r.errMemo || "", normMemo: r.normMemo || "" }; });
  }
  function monthSnap() { return { state: A.monthState(), marks: Array.from(MARKS.values()), calcAt: META.calcAt, verifyAt: META.verifyAt }; }
  var KIND_T = { resolved: "처리완료", processed: "처리(대장 불일치)", error: "오류확인", normal: "정상처리" }, MODE_T = { front: "당월적용(30−앞단)", rear: "후단처리(30−뒷단)", ignore: "전월 이월 무시" };
  function sheetsFor(snap) {
    var st = snap.state || {};
    return [
      ["검증처리", [["사번", "성명", "처리", "방식", "메모"]].concat((snap.marks || []).map(function (k) { return [k.사번, k.성명, KIND_T[k.review] || k.review || "", MODE_T[k.processedMode] || "", k.errMemo || k.normMemo || ""]; }))],
      ["이월휴직", [["사번", "종류", "시작일", "종료일"]].concat((st.carry || []).map(function (e) { return [e[0], e[1].종류 || "", e[1].시작일 || "", e[1].종료일 || ""]; }))],
      ["징계근태", [["사번", "성명", "종류", "금액"]].concat((st.discipline || []).map(function (d) { return [d.사번, d.성명, d.종류, d.금액 || 0]; }))],
      ["출산휴가수기", [["사번", "유형", "출산전 시작", "출산전 종료", "출산후 시작", "출산후 종료"]].concat((st.maternity || []).map(function (e) { var v = e[1] || {}; return [e[0], v.유형 || "", v.전시작 || "", v.전종료 || "", v.후시작 || "", v.후종료 || ""]; }))],
      ["소급선택", [["사번", "일수기준"]].concat((st.sogeupAbsorb || []).map(function (e) { return [e[0], e[1] === "rear" ? "후단(30−뒷단)" : "앞단(30−앞)"]; }))],
      ["업로드", [["종류", "파일", "사번", "구분", "금액"]].concat([].concat.apply([], Object.keys(st.uploads || {}).map(function (k) { var u = st.uploads[k]; return (u.rows || []).map(function (r) { return [{ annual: "연차수당", prod: "생산성향상격려금", etc: "기타" }[k] || k, u.name || "", r.사번, r.구분 || "", r.금액]; }); })))],
    ];
  }
  function makeBook(title, sheets, payload) {
    var wb = XLSX.utils.book_new();
    var info = [["항목", "값"], ["내용", title], ["저장시각", new Date().toLocaleString("ko-KR")], ["프로그램", NAME + " " + APP_VER], ["만든이", "Made by SHIN"], ["형식버전", FORMAT_VER]];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(info), "정보");
    sheets.forEach(function (s) { var ws = XLSX.utils.aoa_to_sheet(s[1]); ws["!cols"] = s[1][0].map(function () { return { wch: 16 }; }); XLSX.utils.book_append_sheet(wb, ws, s[0]); });
    // 정확히 되살리기용 원본(JSON) — 셀 한 칸 32,767자 제한 → 나눠 저장 · 숨김 시트
    var j = JSON.stringify(payload), rows = [["_json"]]; for (var i = 0; i < j.length; i += 30000) rows.push([j.slice(i, i + 30000)]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "_data");
    wb.Workbook = { Sheets: wb.SheetNames.map(function (n) { return { name: n, Hidden: n === "_data" ? 1 : 0 }; }) };
    return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
  }
  function readBook(name) {
    return S.readFile("data", name).then(function (buf) {
      var wb = XLSX.read(buf, { type: "array" }), info = XLSX.utils.sheet_to_json(wb.Sheets["정보"] || {}, { header: 1 }), v = 0;
      info.forEach(function (r) { if (r[0] === "형식버전") v = +r[1] || 0; });
      if (v > FORMAT_VER) { var e = new Error(name + " 은(는) 더 새 프로그램(형식 " + v + ")이 저장함"); e.name = "NewerFormat"; throw e; }
      var rows = XLSX.utils.sheet_to_json(wb.Sheets["_data"] || {}, { header: 1 }).slice(1).map(function (r) { return r[0] || ""; });
      return rows.length ? JSON.parse(rows.join("")) : null;
    }, function () { return null; });
  }
  function monthFile(ym) { return "급여처리_" + ym + ".xlsx"; }
  function readMonthData(ym) { return readBook(monthFile(ym)); }
  function write(name, bytes) {
    if (S.readOnly()) return Promise.resolve(false);
    SAVE.state = "saving"; renderSave();
    return S.backupIfDue(name).then(function () { return S.writeFile("data", name, bytes); }).then(function () { SAVE.state = "saved"; SAVE.at = hm(); renderSave(); return true; },
      function (e) {
        if (e && e.name === "ExternalChange") { externalChange(name); SAVE.state = "err"; SAVE.err = name; renderSave(); return false; }
        if (e && e.name === "ReadOnly") { renderSave(); return false; }
        console.error(e); SAVE.state = "err"; SAVE.err = name; renderSave(); return false;
      });
  }
  var EXT_OPEN = false;
  function externalChange(name) {
    if (EXT_OPEN) return; EXT_OPEN = true;
    UI.dialog({ title: "파일이 밖에서 바뀜", face: "oops", body: "<p><b>" + esc(name) + "</b> 이(가) 프로그램이 읽은 뒤 다른 곳(엑셀 등)에서 바뀌었음.</p><p>1. <b>다시 불러오기</b> — 밖에서 고친 내용을 읽음 (이 창에서 바꾼 것은 버림)<br>2. <b>덮어쓰기</b> — 이 창 내용으로 저장 (밖에서 고친 파일은 backup 에 먼저 남김)</p>",
      onCancel: function () { EXT_OPEN = false; },
      buttons: [{ text: "다시 불러오기", fn: function () { EXT_OPEN = false; S.forgetKnown(name); if (CUR.y) loadMonth(CUR.y, CUR.m, { resume: true }); } },
        { text: "덮어쓰기", pri: true, fn: function () { EXT_OPEN = false; S.backupIfDue(name, true).then(function () { S.forgetKnown(name); LAST.month = LAST.slots = LAST.config = ""; tickSave(); }); } }] });
  }
  var SAVING = false;
  function tickSave(force) {
    if (SAVING || !CUR.ym || S.readOnly()) return Promise.resolve();
    SAVING = true;
    var jobs = [], ms = JSON.stringify(monthSnap());
    if (force || ms !== LAST.month) { var ym = CUR.ym, snap = JSON.parse(ms); jobs.push(write(monthFile(ym), makeBook(ym + " 급여 처리내역", sheetsFor(snap), snap)).then(function (ok) { if (ok) LAST.month = ms; })); }
    var sl = JSON.stringify(A.pensionSlots());
    if (force || sl !== LAST.slots) jobs.push(write("퇴직연금_퇴직자.xlsx", makeBook("퇴직연금 계산기 퇴직자 슬롯 1~10", [["퇴직자", [["슬롯", "사번", "성명", "제도", "입사일", "퇴직일"]].concat(JSON.parse(sl).map(function (s, i) { return s ? [i + 1, s.사번, s.성명, s.제도, s.입사, s.퇴직] : null; }).filter(Boolean))]], JSON.parse(sl))).then(function (ok) { if (ok) LAST.slots = sl; }));
    var cf = ""; try { cf = localStorage.getItem("payroll_config_v1") || ""; } catch (e) {}
    if (cf && (force || cf !== LAST.config)) jobs.push(write("기준값.xlsx", makeBook("급여 기준값(⚙ 설정)", [["기준값", [["항목", "값"]].concat(Object.keys(JSON.parse(cf)).map(function (k) { var v = JSON.parse(cf)[k]; return [k, typeof v === "object" ? JSON.stringify(v) : v]; }))]], JSON.parse(cf))).then(function (ok) { if (ok) LAST.config = cf; }));
    return Promise.all(jobs).then(function () { SAVING = false; }, function () { SAVING = false; });
  }
  function flushSave() { return CUR.ym ? tickSave() : Promise.resolve(); }
  function dirty() { if (!CUR.ym) return false; try { return JSON.stringify(monthSnap()) !== LAST.month || JSON.stringify(A.pensionSlots()) !== LAST.slots; } catch (e) { return false; } }

  // 검증 처리 표시가 바뀌면 기억(다시 입히는 중에는 무시)
  document.addEventListener("pv:verifychange", function () { if (!APPLYING) { MARKS = new Map(marksOf(A.verify()).map(function (k) { return [k.사번, k]; })); } renderProgress(); renderAlertBadge(); });
  document.addEventListener("pv:calc", function () { META.calcAt = new Date().toLocaleString("ko-KR"); renderProgress(); renderAlertBadge(); setTimeout(updateAlertsHint, 0); });
  document.addEventListener("pv:verify", function () { META.verifyAt = new Date().toLocaleString("ko-KR"); renderProgress(); renderAlertBadge(); });
  document.addEventListener("pv:reset", function () { renderProgress(); renderAlertBadge(); });
  // 검증을 다시 돌렸을 때 저장해 둔 처리 표시 다시 입힘 (app.js runVerify 가 부름)
  root.PVShell = {
    applyMarks: function (res) {
      if (!MARKS.size || !res) return 0;
      APPLYING = true; var n = 0;
      try {
        MARKS.forEach(function (k, sabun) {
          var row = res.rows.filter(function (r) { return r.사번 === sabun; })[0]; if (!row) return;
          if (k.review === "error") { root.__pvMarkError(sabun, { memo: k.errMemo }); n++; return; }
          if (k.review === "normal") { root.__pvNormalize(sabun, k.normMemo); n++; return; }
          var alt = k.processedMode === "rear" ? row.alt2 : k.processedMode === "ignore" ? row.ignore : row.alt;
          if (k.processedMode && alt) { root.__pvResolveVerify(sabun, Object.assign({}, alt, { items: Object.keys(alt.pay || {}).map(function (c) { return { col: c, ours: Math.round(alt.pay[c] || 0) }; }), mode: k.processedMode, matched: alt.status === "ok" })); n++; }
        });
      } finally { APPLYING = false; }
      return n;
    },
    loadMonth: loadMonth, save: function () { return tickSave(true); }
  };

  /* ================= 작업월 ================= */
  function setPeriod(y, m) {
    var sy = $("#selYear"), sm = $("#selMonth");
    if (sy && ![].some.call(sy.options, function (o) { return +o.value === y; })) { var o = document.createElement("option"); o.value = y; o.textContent = y + "년"; sy.appendChild(o); }
    if (sy) sy.value = y; if (sm) sm.value = m; A.updatePayday();
    var b = $("#monthBtn"); if (b) b.innerHTML = IC.cal + "<b>" + y + "년 " + m + "월</b><span class=\"d\">· 지급일 " + esc(($("#payDate") || {}).textContent || "") + "</span> ▾";
    var p = $("#pathChip"); if (p) p.innerHTML = '<span class="d">' + IC.folder + "</span>" + esc(S.dirName() || "storage") + ' <span class="d">› ' + y + " › " + esc((monthDir(y, m).split("/")[1]) || folderOf(y, m)) + "</span>";
  }
  function openMonthPicker(anchor) {
    var cy = CUR.y || new Date().getFullYear(), has = {}; CUR.months.forEach(function (x) { has[x.ym] = 1; });
    var el = UI.pop('<div class="mpg"></div>', anchor, "mppop");
    function draw() {
      el.querySelector(".mpg").innerHTML = '<div class="mph"><button type="button" class="mpn" data-y="-1" aria-label="이전 해">◀</button><b>' + cy + '년</b><button type="button" class="mpn" data-y="1" aria-label="다음 해">▶</button></div><div class="mpm">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) { var ym = ymOf(cy, m); return '<button type="button" class="mpb' + (ym === CUR.ym ? " on" : "") + (has[ym] ? " st" : " dim") + '" data-m="' + m + '" title="' + (has[ym] ? "폴더 있음 · " + esc(monthDir(cy, m)) : "폴더 없음 · " + cy + "/" + folderOf(cy, m) + " 를 만들면 됨") + '">' + m + "월</button>"; }).join("") +
        '</div><div class="mpl"><b>굵게</b> = 그 달 폴더 있음 · 흐림 = 없음</div>';
    }
    draw();
    el.addEventListener("click", function (e) {
      var b = e.target.closest("[data-y]"); if (b) { cy += +b.dataset.y; draw(); return; }
      b = e.target.closest("[data-m]"); if (b) { UI.closePop(); var m = +b.dataset.m; if (ymOf(cy, m) !== CUR.ym) loadMonth(cy, m); }
    });
  }

  /* ================= 자료 패널 · 진행 단계 · 요약 ================= */
  var TL = { salary: ["연봉내역", "연봉계약 이력", "건"], roster: ["직원명부", "임금피크 · 직책 · 그룹입사일", "명"], order: ["발령", "누적", "건"], vacation: ["휴가", "결재완료만 사용", "건"], holiday: ["공휴일", "지급일 계산", "일"], dutyextra: ["기타수당", "직책·직무수당", "명"] };
  function renderFiles() {
    var box = $("#filePanel"), L = CUR.loaded; if (!box || !L) return;
    var fi = function (ok, n, s, c, cls) { return '<div class="fi' + (cls ? " " + cls : "") + '"><span class="st ' + (ok ? "ok" : "no") + '">' + (ok ? "✓" : "–") + '</span><div class="fi-tx"><div class="n">' + esc(n) + '</div><div class="s">' + esc(s) + '</div></div><div class="c">' + c + "</div></div>"; };
    var grp = function (t, p) { return '<div class="fgrp">' + esc(t) + ' <span class="path">' + esc(p) + "</span></div>"; };
    var req = { salary: 1, roster: 1, order: 1 }, inCommon = "", inMonth = "", okN = 0, allN = 0;
    Object.keys(TL).forEach(function (t) {
      var s = L.srcs[t], lab = TL[t]; allN++; if (s) okN++;
      var line = s ? fi(true, lab[0] + (s.n > 1 ? " · " + s.n + "개 합침" : ""), lab[1], nf(s.rows) + lab[2]) : fi(false, lab[0], req[t] ? "필수 · 없음" : "없음 (선택)", req[t] ? '<span class="pill r">필요</span>' : '<span class="pill n">없음</span>', req[t] ? "miss" : "");
      if (s && s.where === L.monthDir) inMonth += line; else inCommon += line;
    });
    var curL = (L.ledgerSrc || []).filter(function (x) { return x.ym === L.ym; })[0];
    inMonth += curL ? fi(true, "급여대장 " + (+L.ym.slice(5)) + "월", "검증 대상 · " + curL.name, nf(curL.n) + "명") : fi(false, "급여대장 " + (+L.ym.slice(5)) + "월", "검증할 때 필요 · " + L.monthDir + " 에 넣기", '<span class="pill y">없음</span>');
    Object.keys(L.uploads || {}).forEach(function (k) { var u = L.uploads[k]; inMonth += fi(true, { annual: "연차수당", prod: "생산성향상격려금", etc: "기타 지급·공제" }[k] + " (업로드)", u.name, nf((u.rows || []).length) + "건"); });
    var prevs = (L.ledgerSrc || []).filter(function (x) { return x.ym !== L.ym && x.ym !== "?"; }).slice(0, 6);
    var h = grp("공통", L.commonDir) + (inCommon || '<div class="fi-empty">공통 폴더 비어 있음</div>') + grp("이번 달", L.monthDir) + inMonth +
      grp("소급용 지난 대장", "자동") + (prevs.length ? prevs.map(function (x) { return fi(true, "급여대장 " + x.ym.slice(2).replace("-", ".") , x.dir, nf(x.n) + "명"); }).join("") : '<div class="fi-empty">지난 달 대장 없음 — 소급은 추정으로 계산</div>');
    if ((L.unknown || []).length) h += grp("알아보지 못한 파일", L.unknown.length + "개") + L.unknown.map(function (u) { return fi(false, u.name, u.dir + (u.err ? " · " + u.err : " · 종류 모름"), '<span class="pill n">건너뜀</span>'); }).join("");
    h += '<div class="fi-tip">공통 폴더는 매달 복사 안 해도 됨 · 이번 달 폴더에 같은 종류가 있으면 그걸 우선 씀 · 파일 종류는 이름이 아니라 내용으로 알아봄</div>';
    box.innerHTML = h;
    var badge = $("#fileBadge"); if (badge) { badge.textContent = okN + " / " + allN; badge.className = "pill " + (L.salary && L.roster && L.order ? "g" : "r"); }
  }
  function renderProgress() {
    var L = CUR.loaded, P = A.payroll(), V = A.verify();
    var need = L && L.salary && L.roster && L.order, calcOk = P && !P.blocked, hasLed = L && L.ledger;
    var bad = V ? V.summary.bad : 0, done = V ? V.rows.filter(function (r) { return r.processedMode || r.review === "normal" || r.review === "error"; }).length : 0;
    var steps = [
      [need ? "dn" : "cu", need ? "✓" : "1", "자료 확인", L ? (need ? "필수 3종 · 대장 " + ((L.ledgerSrc || []).length) + "개월" : "필수 자료 빠짐") : "폴더 읽기 전"],
      [calcOk ? "dn" : (need ? "cu" : ""), calcOk ? "✓" : "2", "급여계산", P ? (P.blocked ? "차단 " + P.summary.block + "명 · 연봉 확인" : P.summary.total + "명 · " + (META.calcAt || "").replace(/^\d{4}\. ?/, "")) : "리본 [급여계산]"],
      [V ? (bad ? "cu" : "dn") : (calcOk ? "cu" : ""), V && !bad ? "✓" : "3", "검증 · 처리", V ? (bad ? "불일치 " + bad + "명 남음" + (done ? " · 처리 " + done : "") : "불일치 없음") : (hasLed ? "리본 [검증]" : "급여대장 필요")],
      [V && !bad ? "dn" : "", V && !bad ? "✓" : "4", "마감", V && !bad ? "처리내역 저장됨" : "처리내역 자동 저장"]];
    var st = $("#steps"); if (st) st.innerHTML = steps.map(function (s) { return '<div class="sp1 ' + s[0] + '"><div class="bu">' + s[1] + '</div><div class="tx"><div class="t">' + s[2] + '</div><div class="d">' + esc(s[3]) + "</div></div></div>"; }).join("");
    var sog = P ? P.rows.filter(function (r) { return r.hasSogeup; }).length : null, post = P ? P.rows.filter(function (r) { return r.currentPostPay; }).length : null;
    var K = [["all", "", "대상", P ? P.summary.total : null, "명"], ["ok", "var(--ok)", "일치", V ? V.summary.ok : null, V && P ? (V.summary.ok / Math.max(1, V.rows.length) * 100).toFixed(1) + "%" : "검증 후"],
      ["bad", "var(--bad)", "불일치", V ? bad : null, V ? "미처리" : "검증 후"], ["done", "var(--info)", "처리완료", V ? done : null, "당월적용·후단·정상·오류"],
      ["sogeup", "var(--warn)", "소급", sog, "전월 지급일 이후 변동"], ["postpay", "var(--amber)", "당월변동", post, "지급일 이후"]];
    var kp = $("#kpis"); if (kp) kp.innerHTML = K.map(function (k) { return '<button type="button" class="kp" data-chip="' + k[0] + '"' + (k[3] == null ? " disabled" : "") + '><div class="l">' + (k[1] ? '<i style="background:' + k[1] + '"></i>' : "") + k[2] + '</div><div class="v tnum" style="color:' + (k[1] || "var(--text)") + '">' + (k[3] == null ? "–" : nf(k[3])) + '</div><div class="s">' + esc(k[4]) + "</div></button>"; }).join("");
    var sub = $("#progSub"); if (sub) sub.textContent = (META.calcAt ? "계산 " + META.calcAt.replace(/^\d{4}\. ?/, "") : "") + (META.verifyAt ? " · 검증 " + META.verifyAt.replace(/^\d{4}\. ?/, "") : "");
    var t = $("#progTitle"); if (t) t.textContent = (CUR.m ? CUR.m + "월 " : "") + "진행";
  }
  $("#kpis") && $("#kpis").addEventListener("click", function (e) {
    var b = e.target.closest("[data-chip]"); if (!b || b.disabled) return;
    var k = b.dataset.chip;
    if (A.verify()) { A.openVerifyWindow(); setTimeout(function () { var w = PVWin.list().filter(function (x) { return x.key === "검증결과"; })[0]; try { var c = w && w.frame.contentDocument.getElementById("chip-" + (k === "done" ? "all" : k)); if (c) c.click(); } catch (er) {} }, 120); }
    else if (A.payroll()) A.openPayrollWindow();
  });

  /* ================= 알림 서랍 ================= */
  function renderAlertBadge() {
    var n = $$("#calcAlerts .alert, #verifyAlerts .alert").filter(function (a) { return /block|bad|warn/.test(a.className); }).length;
    var L = CUR.loaded; if (L) { ["salary", "roster", "order"].forEach(function (t) { if (!L[t]) n++; }); if (!L.ledger) n++; }
    var b = $("#bellBadge"); if (b) { b.textContent = n; b.hidden = !n; }
    var dl = $("#drawerData"); if (dl && L) {
      var miss = [];
      ["salary", "roster", "order"].forEach(function (t) { if (!L[t]) miss.push('<div class="alert block"><div><div class="a-t">' + TL[t][0] + " 없음 (필수)</div><div class=\"a-d\">" + esc(L.commonDir) + " 또는 " + esc(L.monthDir) + " 폴더에 넣고 [다시 읽기]</div></div></div>"); });
      if (!L.ledger) miss.push('<div class="alert warn"><div><div class="a-t">급여대장 없음</div><div class="a-d">검증하려면 ' + esc(L.monthDir) + " 폴더에 그 달 급여대장을 넣기</div></div></div>");
      (L.unknown || []).forEach(function (u) { miss.push('<div class="alert info"><div><div class="a-t">알아보지 못한 파일 · ' + esc(u.name) + '</div><div class="a-d">' + esc(u.dir) + " · 머릿줄(열 이름)로 종류를 알아봄 — 다른 양식이면 건너뜀</div></div></div>"); });
      dl.innerHTML = miss.join("") || '<div class="empty">자료 문제 없음</div>';
    }
  }
  function updateAlertsHint() { renderAlertBadge(); }
  function toggleDrawer(on) { var d = $("#drawer"); if (!d) return; d.classList.toggle("on", on == null ? !d.classList.contains("on") : on); }

  /* ================= 리본 ================= */
  function ribbonTab(t) {
    $$(".rtab").forEach(function (b) { b.classList.toggle("on", b.dataset.rt === t); });
    $$(".rpanel").forEach(function (p) { p.hidden = p.dataset.rp !== t; });
    if (t === "payroll" || t === "pension" || t === "dcsim") { var v = $('.tab[data-view="' + t + '"]'); if (v) v.click(); try { S.pref("lastView", t); } catch (e) {} }
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-rt]"); if (b) { var t = b.dataset.rt; if (t === "settings") { A.openConfigModal(); return; } if (t === "help") { openHelp(); return; } ribbonTab(t); return; }
    b = e.target.closest("[data-cmd]"); if (b) { e.preventDefault(); run(b.dataset.cmd, b); return; }
    if (e.target.closest("#monthBtn")) { e.stopPropagation(); openMonthPicker(e.target.closest("#monthBtn")); return; }
    if (e.target.closest("#bellBtn")) { toggleDrawer(); return; }
    if (e.target.closest("[data-help]")) { openHelp(); return; }
    if (e.target.closest("#saveInd") && SAVE.state === "err") { LAST.month = LAST.slots = LAST.config = ""; tickSave(true); return; }
  });
  function click(sel) { var e = $(sel); if (e && !e.disabled) e.click(); else if (e && e.disabled) toast("지금은 쓸 수 없음 — 앞 단계 먼저", "bad"); }
  var CMDS = {
    calc: function () { click("#calcBtn"); }, verify: function () { click("#verifyBtn"); },
    reload: function () { if (CUR.y) { loadMonth(CUR.y, CUR.m, { resume: false }); toast("다시 읽기 · " + CUR.ym, "ok"); } },
    status: openStatus, openCalc: function () { if (A.payroll()) A.openPayrollWindow(); else toast("먼저 급여계산", "bad"); },
    openVerify: function () { if (A.verify()) A.openVerifyWindow(); else toast("먼저 검증", "bad"); },
    xlsPay: function () { if (A.payroll() && !A.payroll().blocked) A.exportPayroll(); else toast("먼저 급여계산", "bad"); },
    xlsVerify: function () { if (A.verify()) A.exportVerify(); else toast("먼저 검증", "bad"); },
    carry: function () { scrollToCard("#carryCard"); }, discipline: function () { scrollToCard("#discCard"); click("#addDiscipline"); },
    ledger: function () { click("#ledgerInput"); },
    up: function (b) { var i = $('.upfile[data-up="' + b.dataset.up + '"]'); if (i) i.click(); },
    save: function () { tickSave(true).then(function () { toast("저장함 · " + hm(), "ok"); }); },
    pickFolder: function () { flushSave().then(function () { return S.pick(); }).then(start, function (e) { if (e && e.name === "ProgramFolder") toast("program 폴더 말고 storage 폴더를 골라야 함", "bad"); }); },
    backups: openBackups, keys: openKeys, about: openAbout, help: openHelp, cmdk: openCmdK, drawer: function () { toggleDrawer(true); },
    reset: function () { click("#resetBtn"); }, theme: function () { click("#themeBtn"); }, settings: function () { A.openConfigModal(); },
    pnCalc: function () { click("#pn-calc"); }, pnXlsx: function () { click("#pn-xlsx"); }, pnReset: function () { click("#pn-reset"); },
    dcRun: function () { click("#dc-run"); }, dcPrint: function () { var b = $("#dc-print"); if (b) b.click(); else toast("먼저 시뮬레이션 실행", "bad"); },
    print: function () { var top = PVWin.list().filter(function (w) { return !w.min; }).sort(function (a, b) { return (+b.el.style.zIndex) - (+a.el.style.zIndex); })[0]; if (top) top.api.print(); else toast("인쇄할 창 없음 — 급여명세·검증결과 창을 연 뒤 인쇄", "bad"); },
  };
  function run(c, b) { var f = CMDS[c]; if (f) f(b); }
  function scrollToCard(s) { var c = $(s); if (!c) return; ribbonTab("payroll"); c.scrollIntoView({ behavior: "smooth", block: "center" }); c.classList.add("flash"); setTimeout(function () { c.classList.remove("flash"); }, 1200); }

  /* ================= 창들: 현황 · 백업 · 단축키 · 도움말 · 정보 ================= */
  function openStatus() {
    var L = CUR.loaded; if (!L) { toast("먼저 폴더 연결", "bad"); return; }
    var rows = []; Object.keys(TL).forEach(function (t) { var s = L.srcs[t]; rows.push("<tr><td>" + TL[t][0] + "</td><td>" + (s ? esc(s.where) : "–") + "</td><td>" + (s ? esc(s.names.join(", ")) : '<span class="pill r">없음</span>') + '</td><td class="r">' + (s ? nf(s.rows) : "") + "</td></tr>"); });
    (L.ledgerSrc || []).forEach(function (x) { rows.push("<tr><td>급여대장 " + esc(x.ym) + "</td><td>" + esc(x.dir) + "</td><td>" + esc(x.name) + '</td><td class="r">' + nf(x.n) + "</td></tr>"); });
    (L.unknown || []).forEach(function (u) { rows.push('<tr class="dim"><td>모름</td><td>' + esc(u.dir) + "</td><td>" + esc(u.name) + '</td><td class="r">건너뜀</td></tr>'); });
    UI.dialog({ title: "자료 현황 · " + CUR.ym, wide: true, body: '<div class="tw"><table class="mini"><thead><tr><th>종류</th><th>폴더</th><th>파일</th><th class="r">건수</th></tr></thead><tbody>' + rows.join("") + '</tbody></table></div><p class="fn">같은 종류가 이번 달 폴더에도 있으면 이번 달 것을 씀 · 급여대장은 귀속년월마다 그 달 폴더 것을 우선</p>' });
  }
  function openBackups() {
    S.listBackups().then(function (L) {
      L = (L || []).filter(function (f) { return /\.xlsx$/.test(f.name); }).sort(function (a, b) { return b.name < a.name ? -1 : 1; });
      UI.dialog({ title: "백업", wide: true, body: '<p class="fn">저장 전에 파일마다 30분에 한 번 자동 백업 · 30개까지 보관 · 고르면 그 시점으로 되돌림 (지금 파일은 먼저 백업)</p>' + (L.length ? '<div class="blst">' + L.slice(0, 120).map(function (f, i) { return '<div class="brow"><span>' + esc(f.name) + '</span><span class="fn">' + new Date(f.lastModified).toLocaleString("ko-KR") + '</span><button type="button" class="btn btn-sm" data-bk="' + i + '">이 시점으로</button></div>'; }).join("") + "</div>" : '<div class="tobe">' + tob("base", 40) + "<span>아직 백업 없음</span></div>"),
        onOpen: function (w) { w.addEventListener("click", function (e) { var b = e.target.closest("[data-bk]"); if (!b) return; var f = L[+b.dataset.bk], nm = f.name.replace(/_\d{8}_\d{6}\.xlsx$/, ".xlsx");
          S.backupIfDue(nm, true).then(function () { return S.readHandle(f.handle); }).then(function (buf) { S.forgetKnown(nm); return S.writeFile("data", nm, buf); }).then(function () { UI.closeDialog(); toast(nm + " · 백업 시점으로 되돌림", "ok"); if (/^퇴직연금/.test(nm)) readBook(nm).then(function (d) { if (d) { A.loadPensionSlots(d); LAST.slots = JSON.stringify(A.pensionSlots()); } }); else if (CUR.y) loadMonth(CUR.y, CUR.m); }, function (er) { toast("되돌리기 실패 · " + (er && er.message || er), "bad"); }); }); } });
    });
  }
  var KEYS = [["어디서나", [["Ctrl+K", "명령 찾기 (기능 이름으로 바로 실행)"], ["Ctrl+S", "지금 저장"], ["Ctrl+P", "맨 위 창 인쇄 · PDF"], ["? · F1", "이 단축키 표"], ["Esc", "창 · 메뉴 닫기"]]], ["결과 · 검증 창 안", [["헤더 클릭", "정렬"], ["헤더 우클릭", "정렬 · 열 필터 찾기"], ["칩 · 찾기", "걸러 보기"], ["행 클릭", "계산 근거 · 처리(당월적용·후단·정상·오류)"]]], ["창", [["제목줄 끌기", "옮기기 (자리 기억)"], ["제목줄 두 번", "최대화 / 이전 크기"], ["가장자리 끌기", "크기 바꾸기 (크기 기억)"]]]];
  function openKeys() { UI.dialog({ title: "단축키", wide: true, face: "base", body: '<div class="kgrid">' + KEYS.map(function (g) { return '<div class="kcol"><h5>' + esc(g[0]) + "</h5>" + g[1].map(function (k) { return '<div class="krow"><kbd>' + esc(k[0]) + "</kbd><span>" + esc(k[1]) + "</span></div>"; }).join("") + "</div>"; }).join("") + "</div>" }); }
  var HELP = [
    ["처음 쓰기", "<p>1. 파일 탐색기에서 <b>storage</b> 폴더 아래 <b>연도</b> 폴더(예: 2026)를 만들고 그 안에 <b>공통</b> 폴더와 <b>월</b> 폴더(예: 26.12)를 만듦.<br>2. 공통 = 매달 같은 파일(연봉내역·직원명부·발령·휴가·공휴일·기타수당) · 월 폴더 = 그 달 급여대장 등.<br>3. 프로그램에서 [storage 폴더 연결] → 한 번만 하면 다음부터 바로 열림.</p>"],
    ["한 달 처리 순서", "<p>1. 제목줄 작업월을 그 달로 (달력에서 고름)<br>2. 왼쪽 <b>이번 달 자료</b>에서 빠진 것 확인 (알림 종에도 표시)<br>3. 휴직 확인 · 징계·근태 · 변동 업로드 입력<br>4. 리본 <b>급여계산</b> → <b>검증</b> → 검증결과 창에서 불일치 건을 눌러 처리(당월적용·후단·정상처리·오류확인)<br>5. 입력·처리는 <b>자동 저장</b>(storage/data) · 다음 달 소급 계산에 자동 반영</p>"],
    ["폴더 규칙", "<p>· 파일 종류는 <b>이름이 아니라 내용(열 이름)</b>으로 알아봄<br>· 같은 종류가 공통과 월 폴더에 다 있으면 <b>월 폴더 것</b>을 씀<br>· 발령·연봉·휴가는 여러 파일이면 합침<br>· 급여대장은 지난 12개월 월 폴더까지 자동으로 읽어 소급 계산에 씀 (귀속년월마다 그 달 폴더 것 우선)<br>· 연차수당·생산성·기타 업로드 파일은 파일 이름에 '연차'·'생산성'·'기타'가 있으면 월 폴더에서 자동으로 붙임 (리본에서 직접 첨부도 됨)</p>"],
    ["저장 · 백업", "<p>· 바뀌면 바로(1~2초 뒤) storage/data 에 엑셀로 저장 · 제목줄 '저장됨 · 시각'<br>· 파일마다 30분에 한 번 storage/backup 에 백업 · 파일 탭 [백업]에서 되돌림<br>· 같은 프로그램을 창 두 개로 열면 뒤 창은 <b>보기 전용</b><br>· 엑셀로 data 파일을 고쳤으면 다음 저장 때 [다시 불러오기 / 덮어쓰기]를 물어봄</p>"],
    ["계산 로직", "<p>이번 화면 리뉴얼에서 계산(급여·소급·퇴직급여·DC 시뮬)은 바꾸지 않음. 계산 규칙 변경은 ⚙ 설정(기준값)에서.</p>"],
  ];
  function openHelp() {
    UI.dialog({ title: "도움말", wide: true, face: "done", body: '<input class="hq" id="helpQ" placeholder="도움말 찾기 (예: 소급, 백업, 공통)"><div class="hlist">' + HELP.map(function (h, i) { return '<section data-h="' + i + '"><h4>' + esc(h[0]) + "</h4>" + h[1] + "</section>"; }).join("") + '</div><p class="fn">v' + APP_VER + " 새로 생긴 것: storage 폴더 연결·자동 저장·백업 · 리본 메뉴 · 프로그램 안 창 · 작업월 달력 · 알림 서랍 · 명령 찾기(Ctrl+K)</p>",
      onOpen: function (w) { var q = w.querySelector("#helpQ"); q.addEventListener("input", function () { var Q = q.value.replace(/\s+/g, "").toLowerCase(); $$("section[data-h]", w).forEach(function (s) { s.hidden = !!Q && s.textContent.replace(/\s+/g, "").toLowerCase().indexOf(Q) < 0; }); }); } });
  }
  function openAbout() { UI.dialog({ title: "프로그램 정보", face: "done", body: '<div class="about">' + tob("done", 64) + "<h3>" + NAME + "</h3><p>버전 " + APP_VER + "<br>연결 폴더 · " + esc(S.dirName() || "없음") + "<br>저장 형식 " + FORMAT_VER + '</p><p class="sig">Made by SHIN</p></div>' }); }

  /* ================= 명령 찾기 (Ctrl+K) ================= */
  function cmdList() {
    var L = [];
    $$("[data-cmd], [data-ck]").forEach(function (b) { var n = (b.getAttribute("data-label") || b.title || b.textContent || "").replace(/\s+/g, " ").trim(); if (!n || n.length > 30) return; var g = (b.closest("[data-rp]") || {}).dataset; L.push({ g: { file: "파일", payroll: "급여검증", pension: "퇴직연금", dcsim: "DC전환" }[g && g.rp] || "기능", n: n, run: function () { var p = b.closest("[data-rp]"); if (p) ribbonTab(p.dataset.rp); if (b.dataset.cmd) run(b.dataset.cmd, b); else if (b.disabled) toast("지금은 쓸 수 없음 — 앞 단계 먼저", "bad"); else b.click(); } }); });
    [["payroll", "급여검증 화면"], ["pension", "퇴직연금 계산기 화면"], ["dcsim", "DC전환 시뮬레이터 화면"]].forEach(function (v) { L.push({ g: "화면", n: v[1], run: function () { ribbonTab(v[0]); } }); });
    L.push({ g: "설정", n: "⚙ 기준값 설정 (최저임금·지급일·직책수당…)", run: function () { A.openConfigModal(); } }, { g: "도움말", n: "도움말", run: openHelp }, { g: "도움말", n: "단축키 표", run: openKeys });
    CUR.months.forEach(function (x) { L.push({ g: "작업월", n: "작업월 → " + x.ym, run: function () { var p = x.ym.split("-"); loadMonth(+p[0], +p[1]); } }); });
    return L;
  }
  function score(n, q) { n = n.toLowerCase().replace(/\s+/g, ""); q = q.toLowerCase().replace(/\s+/g, ""); var i = n.indexOf(q); if (i >= 0) return 100 - i; var k = 0; for (var j = 0; j < n.length && k < q.length; j++) if (n[j] === q[k]) k++; return k === q.length ? 30 - n.length / 20 : -1; }
  function openCmdK() {
    if ($(".cmdk")) return; var L = cmdList(), sel = 0, hits = [];
    var w = document.createElement("div"); w.className = "cmdk";
    w.innerHTML = '<div class="ckbox"><div class="ckin">' + sv('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>', 18) + '<input placeholder="무엇을 할까요? 기능 · 화면 · 작업월" autocomplete="off" spellcheck="false" aria-label="명령 찾기"><kbd>Esc</kbd></div><div class="cklist"></div><div class="ckft">↑↓ 고르기 · Enter 실행 · ' + L.length + "개 명령</div></div>";
    document.body.appendChild(w); var inp = w.querySelector("input"), list = w.querySelector(".cklist"); inp.focus();
    function draw() {
      var q = inp.value.trim();
      hits = q ? L.map(function (c) { return { c: c, s: score(c.n, q) }; }).filter(function (x) { return x.s >= 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 40).map(function (x) { return x.c; }) : L.filter(function (c) { return c.g !== "작업월"; }).slice(0, 40);
      sel = Math.min(sel, Math.max(0, hits.length - 1));
      list.innerHTML = hits.length ? hits.map(function (c, i) { return '<div class="cki' + (i === sel ? " on" : "") + '" data-i="' + i + '"><span class="ckg">' + esc(c.g) + "</span><b>" + esc(c.n) + "</b></div>"; }).join("") : '<div class="ckno">' + tob("oops", 48) + "<span>맞는 명령 없음</span></div>";
      var on = list.querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest" });
    }
    function go(i) { var c = hits[i]; w.remove(); if (c) setTimeout(c.run, 10); }
    inp.addEventListener("input", function (e) { if (!e.isComposing) { sel = 0; draw(); } }); inp.addEventListener("compositionend", function () { sel = 0; draw(); });
    inp.addEventListener("keydown", function (e) { if (e.isComposing) return; if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(hits.length - 1, sel + 1); draw(); } else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); } else if (e.key === "Enter") { e.preventDefault(); go(sel); } else if (e.key === "Escape") { e.preventDefault(); w.remove(); } e.stopPropagation(); });
    list.addEventListener("click", function (e) { var it = e.target.closest("[data-i]"); if (it) go(+it.dataset.i); });
    w.addEventListener("mousedown", function (e) { if (e.target === w) w.remove(); });
    draw();
  }

  /* ================= 키 · 상태줄 선택 합계 · 알림에 톱 ================= */
  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase(), typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || "");
    if ((e.ctrlKey || e.metaKey) && k === "k") { e.preventDefault(); openCmdK(); return; }
    if ((e.ctrlKey || e.metaKey) && k === "s") { e.preventDefault(); CMDS.save(); return; }
    if ((e.ctrlKey || e.metaKey) && k === "p") { if (PVWin.list().length) { e.preventDefault(); CMDS.print(); } return; }
    if (e.key === "F1" || (e.key === "?" && !typing)) { e.preventDefault(); openKeys(); return; }
    if (e.key === "Escape") { if ($(".pop")) { UI.closePop(); return; } if ($(".dlg-wrap")) { UI.closeDialog(); return; } if ($("#drawer.on")) { toggleDrawer(false); return; } }
  });
  document.addEventListener("selectionchange", function () {
    var box = $("#sbSel"); if (!box) return;
    var t = String(window.getSelection ? window.getSelection() : ""), nums = (t.match(/-?\d{1,3}(,\d{3})+|-?\d+(\.\d+)?/g) || []).map(function (x) { return +x.replace(/,/g, ""); }).filter(function (x) { return isFinite(x); });
    box.innerHTML = nums.length > 1 ? '<span class="k">선택</span><span class="v tnum">' + nums.length + '개</span><span class="k">합계</span><span class="v tnum">' + nf(Math.round(nums.reduce(function (a, b) { return a + b; }, 0))) + '</span><span class="k">평균</span><span class="v tnum">' + nf(Math.round(nums.reduce(function (a, b) { return a + b; }, 0) / nums.length)) + "</span>" : "";
  });
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1 && n.classList.contains("toast") && !n.querySelector(".tob")) n.insertAdjacentHTML("afterbegin", tob(/bad/.test(n.className) ? "oops" : "done", 20)); }); }); }).observe($("#toasts"), { childList: true });
  addEventListener("beforeunload", function (e) { if (dirty() && !S.readOnly()) { tickSave(); e.preventDefault(); e.returnValue = ""; } });

  /* ================= 시작 ================= */
  var OWNER_ON = false;
  function start() {
    cover("loading", "폴더 확인 중");
    return S.ensureFolders().then(function () {
      if (!OWNER_ON) { OWNER_ON = true; S.startOwner(function () { renderSave(); }); }
      return Promise.all([scanMonths(), readBook("기준값.xlsx"), readBook("퇴직연금_퇴직자.xlsx")]);
    }).then(function (r) {
      CUR.months = r[0];
      if (r[1]) { try { localStorage.setItem("payroll_config_v1", JSON.stringify(r[1])); PV.reloadConfig(); } catch (e) {} }
      try { LAST.config = localStorage.getItem("payroll_config_v1") || ""; } catch (e) {}
      if (r[2]) A.loadPensionSlots(r[2]);
      LAST.slots = JSON.stringify(A.pensionSlots());
      uncover(); renderSave();
      var now = new Date(), last = S.pref("lastYM"), ym = last && /^\d{4}-\d{2}$/.test(last) ? last : (CUR.months.length ? CUR.months[CUR.months.length - 1].ym : ymOf(now.getFullYear(), now.getMonth() + 1));
      var p = ym.split("-"); ribbonTab(S.pref("lastView") || "payroll");
      return loadMonth(+p[0], +p[1]);
    }).catch(function (e) {
      if (e && e.name === "NewerFormat") cover("newer", e.message);
      else if (e && (e.name === "NotFoundError" || e.name === "NotAllowedError")) cover("error", "폴더를 옮기거나 지웠을 수 있음 (" + e.name + ")");
      else { console.error(e); cover("error", (e && e.message) || String(e)); }
    });
  }
  function boot() {
    var mk = $("#tobMark"); if (mk && root.Tob) { mk.innerHTML = Tob.svg("base", { size: 28 }); mk.onclick = Tob.romp; }
    renderSave(); status("base", "준비");
    $$("#selYear, #selMonth").forEach(function (s) { s.addEventListener("change", function () { var y = +$("#selYear").value, m = +$("#selMonth").value; if (ymOf(y, m) !== CUR.ym && CUR.ym) loadMonth(y, m); }); });
    setInterval(function () { tickSave(); }, 1500);
    if (!S.supported()) { cover("unsupported"); return; }
    S.restore().then(function (st) { if (st === "ready") start(); else cover(st); });
  }
  root.__pvTestSkipCover = function () { uncover(); };   // 시험용
  root.__pvShowView = function (v) { uncover(); ribbonTab(v); };
  root.PVShellTest = { cover: cover, start: start, CUR: CUR, assemble: assemble, tickSave: tickSave, readBook: readBook };
  boot();
})(this);
