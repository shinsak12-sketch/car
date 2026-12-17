/* store.js — storage 폴더 연결 · 파일 읽기/쓰기 · 백업 · 밖에서 바뀜 확인 · 창 두 개 막기
   (SHIN 공통기반 store.js 를 급여검증용으로 맞춤)
   storage 구조:
     storage/2026/공통/*.xlsx      — 매달 같은 파일(연봉·명부·발령·휴가·공휴일·기타수당)
     storage/2026/26.12/*.xlsx     — 그 달 파일(급여대장 등)
     storage/data/                 — 프로그램이 저장(처리내역·수기입력·퇴직자·기준값) · 엑셀
     storage/backup/               — 자동 백업
     storage/내보내기/              — 내보낸 파일(다른 이름 저장 창을 못 열 때) */
window.PV_BUILD = window.PV_BUILD || {}; window.PV_BUILD['store'] = '2.0.0';
(function (root) {
  "use strict";
  var APP = "payroll";
  var DB_NAME = APP + "-app", DB_STORE = "kv", KEY_DIR = "dataDir";
  var dir = null, OPFS = /#opfs/.test(location.hash);
  var KNOWN = {}, READONLY = false, WQ = {};
  var BACKUP_KEEP = 30, BACKUP_EVERY_MS = 30 * 60000, lastBackup = {};

  /* ── IndexedDB (폴더 핸들 · 원본 캐시) ── */
  function idb() {
    return new Promise(function (ok, fail) {
      var q = indexedDB.open(DB_NAME, 1);
      q.onupgradeneeded = function () { var db = q.result; if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE); if (!db.objectStoreNames.contains("cache")) db.createObjectStore("cache"); };
      q.onsuccess = function () { ok(q.result); }; q.onerror = function () { fail(q.error); };
    });
  }
  function idbOp(store, mode, fn) {
    return idb().then(function (db) {
      return new Promise(function (ok, fail) {
        var tx = db.transaction(store, mode), st = tx.objectStore(store), r = fn(st);
        tx.oncomplete = function () { ok(r && "result" in r ? r.result : undefined); };
        tx.onerror = function () { fail(tx.error); };
      });
    });
  }
  function idbGet(k, store) { return idbOp(store || DB_STORE, "readonly", function (s) { return s.get(k); }); }
  function idbSet(k, v, store) { return idbOp(store || DB_STORE, "readwrite", function (s) { return s.put(v, k); }); }
  function idbDel(k, store) { return idbOp(store || DB_STORE, "readwrite", function (s) { return s.delete(k); }); }

  /* ── 폴더 연결 ── */
  function supported() { return OPFS ? !!(navigator.storage && navigator.storage.getDirectory) : typeof window.showDirectoryPicker === "function"; }
  function restore() {
    if (OPFS) return navigator.storage.getDirectory().then(function (h) { dir = h; return "ready"; });
    return idbGet(KEY_DIR).then(function (h) {
      if (!h) return "none";
      dir = h;
      return h.queryPermission({ mode: "readwrite" }).then(function (p) { return p === "granted" ? "ready" : "needPermission"; });
    }).catch(function () { return "none"; });
  }
  function askPermission() { /* 반드시 버튼 클릭 안에서 */
    return dir.requestPermission({ mode: "readwrite" }).then(function (p) { return p === "granted"; });
  }
  function pick() {
    return window.showDirectoryPicker({ id: APP, mode: "readwrite" }).then(function (h) {
      return looksLikeProgram(h).then(function (bad) {
        if (bad) { var e = new Error("program 폴더를 골랐음"); e.name = "ProgramFolder"; throw e; }
        // 한 칸 위(급여검증프로그램) 폴더를 골랐고 그 안에 storage 가 있으면 storage 를 씀
        return h.getDirectoryHandle("program").then(function () { return h.getDirectoryHandle("storage"); }).then(function (s) { return s; }, function () { return h; });
      }).then(function (h2) {
        dir = h2; KNOWN = {}; return idbSet(KEY_DIR, h2).then(function () { return h2; });
      });
    });
  }
  function looksLikeProgram(h) {
    return h.getFileHandle("index.html").then(function () { return h.getDirectoryHandle("js").then(function () { return true; }, function () { return false; }); }, function () { return false; });
  }
  function dirName() { return dir ? (OPFS ? "브라우저 내부 저장소 (#opfs)" : dir.name) : ""; }
  function forget() { dir = null; return idbDel(KEY_DIR); }

  /* 브라우저 내부 저장소(#opfs, 자동 시험 전용)는 한글 이름을 못 써서 이름을 바꿔 씀 */
  function enc(n) { return OPFS ? encodeURIComponent(n) : n; }
  function dec(n) { try { return OPFS ? decodeURIComponent(n) : n; } catch (e) { return n; } }

  /* ── 하위 폴더: 'data' · '2026/공통' 처럼 / 로 이어진 경로. create=false 면 없을 때 실패 ── */
  function sub(path, create) {
    var parts = String(path).split("/").filter(Boolean), p = Promise.resolve(dir);
    parts.forEach(function (n) { p = p.then(function (d) { return d.getDirectoryHandle(enc(n), { create: create !== false }); }); });
    return p;
  }
  function ensureFolders() { return Promise.all([sub("data"), sub("backup")]); }
  function hasDir(path) { return sub(path, false).then(function () { return true; }, function () { return false; }); }

  /* ── 파일 목록 (하위 폴더 포함 · 폴더 없으면 빈 목록 · 만들지 않음) ── */
  function listFiles(path, opt) {
    var out = [], deep = !(opt && opt.shallow);
    function walk(d, rel) {
      var it = d.values(), ps = [];
      function step() {
        return it.next().then(function (r) {
          if (r.done) return Promise.all(ps);
          var h = r.value;
          if (h.kind === "directory") { if (deep) ps.push(walk(h, rel + dec(h.name) + "/")); }
          else ps.push(h.getFile().then(function (f) { out.push({ path: rel + dec(h.name), name: dec(h.name), size: f.size, lastModified: f.lastModified, handle: h, dir: path }); }));
          return step();
        });
      }
      return step();
    }
    return sub(path, !!(opt && opt.create)).then(function (d) { return walk(d, ""); }, function () { return null; })
      .then(function () { out.sort(function (a, b) { return a.path < b.path ? -1 : 1; }); return out; });
  }
  function listDirs(path) {
    var out = [];
    return sub(path || "", false).then(function (d) {
      var it = d.values();
      function step() { return it.next().then(function (r) { if (r.done) return out; if (r.value.kind === "directory") out.push(dec(r.value.name)); return step(); }); }
      return step();
    }, function () { return out; });
  }

  /* ── 읽기 ── */
  function readFile(path, name, noTrack) {
    return sub(path, path === "data").then(function (d) { return d.getFileHandle(enc(name)); })
      .then(function (fh) { return fh.getFile(); })
      .then(function (f) { if (path === "data" && !noTrack) KNOWN[name] = f.lastModified; return f.arrayBuffer(); });
  }
  function readHandle(h) { return h.getFile().then(function (f) { return f.arrayBuffer(); }); }
  function exists(path, name) { return sub(path, false).then(function (d) { return d.getFileHandle(enc(name)); }).then(function () { return true; }, function () { return false; }); }

  /* ── 쓰기: 내용은 부를 때 굳힘 · 파일별 차례 · 밖에서 바뀜 확인 · 보기 전용 거부 ── */
  function writeFile(path, name, data) {
    if (READONLY) return Promise.reject({ name: "ReadOnly" });
    var key = path + "/" + name, prev = WQ[key] || Promise.resolve();
    var job = prev.catch(function () {}).then(function () { return writeNow(path, name, data); });
    WQ[key] = job.catch(function () {});
    return job;
  }
  function writeNow(path, name, data) {
    return sub(path).then(function (d) {
      var check = path !== "data" ? Promise.resolve() : d.getFileHandle(enc(name)).then(function (fh) { return fh.getFile(); })
        .then(function (f) { if (KNOWN[name] !== undefined && f.lastModified !== KNOWN[name]) throw { name: "ExternalChange", file: name }; },
              function (e) { if (e && e.name === "ExternalChange") throw e; });
      return check.then(function () { return d.getFileHandle(enc(name), { create: true }); }).then(function (fh) {
        return fh.createWritable().then(function (w) { return w.write(data).then(function () { return w.close(); }); })
          .then(function () { return path === "data" ? fh.getFile().then(function (f) { KNOWN[name] = f.lastModified; }) : null; });
      });
    });
  }
  function forgetKnown(name) { delete KNOWN[name]; }
  function idle() { return Promise.all(Object.keys(WQ).map(function (k) { return WQ[k]; })); }

  /* ── 백업: data 파일을 쓰기 전에 30분에 한 번 backup/이름_YYYYMMDD_HHMMSS.xlsx · 30개 넘으면 오래된 것 지움 ── */
  function stamp(d, sec) { d = d || new Date(); function z(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + (sec ? "_" + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()) : ""); }
  function backupIfDue(name, force) {
    var now = Date.now();
    if (!force && lastBackup[name] && now - lastBackup[name] < BACKUP_EVERY_MS) return Promise.resolve(false);
    var base = name.replace(/\.xlsx$/, "");
    return readFile("data", name, true).then(function (buf) {
      return writeFile("backup", base + "_" + stamp(null, true) + ".xlsx", buf).then(function () { lastBackup[name] = now; return prune(base + "_"); });
    }, function () { lastBackup[name] = now; return false; });
  }
  function prune(prefix) {
    return sub("backup").then(function (d) {
      var names = [], it = d.keys();
      function step() { return it.next().then(function (r) { if (r.done) return; var nm = dec(r.value); if (nm.indexOf(prefix) === 0 && /_\d{8}_\d{6}\.xlsx$/.test(nm)) names.push(nm); return step(); }); }
      return step().then(function () { names.sort(); var del = names.slice(0, Math.max(0, names.length - BACKUP_KEEP)); return Promise.all(del.map(function (n) { return d.removeEntry(enc(n)); })); });
    });
  }
  function listBackups() { return listFiles("backup", { create: true }); }

  /* ── 창 두 개 막기: 뒤에 연 창은 보기 전용 ── */
  var WIN_ID = Math.random().toString(36).slice(2), OWN_KEY = APP + ".owner", onRO = null;
  function owner() { try { return JSON.parse(localStorage.getItem(OWN_KEY) || "null"); } catch (e) { return null; } }
  function claimOwner() { try { localStorage.setItem(OWN_KEY, JSON.stringify({ id: WIN_ID, ts: Date.now() })); } catch (e) {} }
  function setReadOnly(v) { if (READONLY !== v) { READONLY = v; if (onRO) onRO(v); } }
  function startOwner(cb) {
    onRO = cb;
    var o = owner();
    if (o && o.id !== WIN_ID && Date.now() - o.ts < 5000) setReadOnly(true); else { claimOwner(); setReadOnly(false); }
    setInterval(function () {
      var cur = owner();
      if (!READONLY) { if (cur && cur.id !== WIN_ID && Date.now() - cur.ts < 5000) setReadOnly(true); else claimOwner(); }
      else if (!cur || Date.now() - cur.ts > 5000) { claimOwner(); setReadOnly(false); }
    }, 2000);
    addEventListener("pagehide", function () { var c = owner(); if (c && c.id === WIN_ID) try { localStorage.removeItem(OWN_KEY); } catch (e) {} });
  }
  function takeOver() { claimOwner(); setReadOnly(false); }

  /* ── 개인 화면 설정 (localStorage) ── */
  function pref(k, v) {
    var key = APP + "." + k;
    try { if (v === undefined) return JSON.parse(localStorage.getItem(key) || "null"); localStorage.setItem(key, JSON.stringify(v)); } catch (e) { return null; }
  }

  root.Store = {
    supported: supported, restore: restore, askPermission: askPermission, pick: pick, forget: forget, dirName: dirName, isOpfs: function () { return OPFS; },
    ensureFolders: ensureFolders, hasDir: hasDir, listFiles: listFiles, listDirs: listDirs, readFile: readFile, readHandle: readHandle, writeFile: writeFile, exists: exists, idle: idle, forgetKnown: forgetKnown,
    backupIfDue: backupIfDue, listBackups: listBackups, stamp: stamp,
    readOnly: function () { return READONLY; }, startOwner: startOwner, takeOver: takeOver,
    cacheGet: function (k) { return idbGet(k, "cache").catch(function () { return null; }); },
    cacheSet: function (k, v) { return idbSet(k, v, "cache").catch(function () {}); },
    pref: pref, sub: sub
  };
})(this);
