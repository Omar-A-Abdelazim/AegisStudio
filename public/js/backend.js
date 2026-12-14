// Talks to Firebase Realtime Database over plain REST (no SDK, so nothing else to install).
(function () {
  'use strict';
  const BASE = () => String(window.FIREBASE_DB_URL || '').replace(/\/+$/, '');
  const configured = () => BASE() && BASE().indexOf('YOUR-PROJECT') < 0;
  const METHOD_NAMES = { 'NONE': 'NONE', 'XTEA': 'XTEA', 'AES-CTR': 'AES-CTR', 'AESCTR': 'AES-CTR', 'CTR': 'AES-CTR', 'AES-CCM': 'AES-CCM', 'AESCCM': 'AES-CCM', 'CCM': 'AES-CCM' };
  const num = (v) => { const n = Number(v); return (v === '' || v == null || !isFinite(n)) ? null : n; };
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (ms) => { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
  function normMethod(m) {
    const k = String(m == null ? '' : m).trim().toUpperCase().replace(/[_\s]+/g, '-');
    return METHOD_NAMES[k] || METHOD_NAMES[k.replace(/-/g, '')] || (k || 'UNKNOWN');
  }
  function normalize(b) {
    const ch = b.channel != null ? b.channel : b.ch;
    const p = {
      node: num(b.node), dir: String(b.dir == null ? 'TX' : b.dir).toUpperCase(), channel: num(ch), method: normMethod(b.method),
      seq: num(b.seq), epoch: num(b.epoch) == null ? 0 : num(b.epoch), msg: b.msg == null ? '' : String(b.msg),
      hex: b.hex == null ? '' : String(b.hex).toUpperCase(), enc_ms: num(b.enc_ms), air_ms: num(b.air_ms),
      retries: num(b.retries) == null ? 0 : num(b.retries), status: String(b.status == null ? 'ACK' : b.status).toUpperCase()
    };
    if (num(b.lq) != null) p.lq = num(b.lq);
    if (b.mode) p.mode = String(b.mode).toLowerCase();
    if (num(b.idx) != null) p.idx = num(b.idx);
    if (num(b.total) != null) p.total = num(b.total);
    if (b.demo) p.demo = true;
    return p;
  }

  // true: every page load or refresh starts with an empty log and shows only new packets.
  // false: the page loads every packet since the last "Reset session".
  const FRESH_ON_LOAD = window.AEGIS_FRESH_ON_LOAD !== false;
  let nextId = 1, lastTs = 0, resetTs = 0, openedAt = 0, seen = new Set(), local = [];
  function give(p) { p.id = nextId++; return p; }

  async function getJson(path) {
    const r = await fetch(BASE() + path, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  async function fetchData(startAt, limit) {
    const q = '?orderBy=%22ts%22&startAt=' + startAt + (limit ? '&limitToLast=' + limit : '');
    const o = (await getJson('/telemetry.json' + q)) || {};
    const rows = Object.keys(o).filter((k) => !seen.has(k)).map((k) => ({ k: k, r: o[k] }));
    rows.sort((a, b) => (a.r.ts - b.r.ts) || ((a.r.node || 0) - (b.r.node || 0)) || ((a.r.n || 0) - (b.r.n || 0)));
    return rows.map((x) => {
      seen.add(x.k);
      if (x.r.ts > lastTs) lastTs = x.r.ts;
      const p = normalize(x.r); p.timestamp = stamp(x.r.ts); return give(p);
    });
  }

  // first = true: load the current session. Later calls: only what is new.
  async function pull(first) {
    if (!configured()) return { packets: local.splice(0), reset: false, sessionStart: '', unconfigured: true };
    try {
      const meta = Number(await getJson('/meta/resetTs.json')) || 0;
      if (first && FRESH_ON_LOAD) {
        // Start empty: remember the newest row already in Firebase and show only what comes after it.
        // Nothing is deleted from Firebase.
        resetTs = meta; seen = new Set(); local = [];
        const o = (await getJson('/telemetry.json?orderBy=%22ts%22&limitToLast=1')) || {};
        lastTs = meta;
        Object.keys(o).forEach((k) => { seen.add(k); if (o[k] && o[k].ts > lastTs) lastTs = o[k].ts; });
        openedAt = Date.now();
        return { packets: [], reset: false, sessionStart: stamp(openedAt) };
      }
      if (first || meta !== resetTs) {
        const reset = !first;
        resetTs = meta; lastTs = meta; seen = new Set(); local = [];
        if (reset) nextId = 1;
        openedAt = 0;
        const all = await fetchData(resetTs, 1500);
        return { packets: all, reset: reset, sessionStart: resetTs ? stamp(resetTs) : '' };
      }
      const fresh = await fetchData(lastTs, 0);
      return { packets: fresh.concat(local.splice(0)), reset: false, sessionStart: openedAt ? stamp(openedAt) : (resetTs ? stamp(resetTs) : '') };
    } catch (e) {
      // Firebase unreachable: still show demo packets that live in this tab
      return { packets: local.splice(0), reset: false, sessionStart: '', error: e };
    }
  }

  // Reset = a marker in the database. Old rows stay in Firebase (delete them in the console if you want), but the page ignores them.
  async function reset() {
    local = [];
    if (!configured()) return;
    const r = await fetch(BASE() + '/meta/resetTs.json', { method: 'PUT', body: JSON.stringify({ '.sv': 'timestamp' }) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
  }

  // Demo packets live only in this browser tab.
  function demo() {
    const now = Date.now();
    const list = window.DemoData.build().map((p) => { p.demo = true; p.timestamp = stamp(now); return give(p); });
    local = local.concat(list);
    return list.length;
  }

  function csv(packets) {
    const cols = ['timestamp', 'node', 'dir', 'channel', 'method', 'seq', 'msg', 'enc_ms', 'air_ms', 'retries', 'status', 'epoch'];
    const f = (v, c) => (v == null ? '' : (c === 'enc_ms' || c === 'air_ms') ? Number(v).toFixed(2) : String(v).replace(/"/g, '""'));
    const q = (s) => (/[",\r\n]/.test(s) ? '"' + s + '"' : s);
    return cols.join(',') + '\r\n' + packets.map((p) => cols.map((c) => q(f(p[c], c))).join(',')).join('\r\n') + '\r\n';
  }

  window.Backend = { pull: pull, reset: reset, demo: demo, csv: csv, configured: configured };
})();
