(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const METHODS = ['NONE', 'XTEA', 'AES-CTR', 'AES-CCM'];
  const LETTER = { 'NONE': 'A', 'XTEA': 'B', 'AES-CTR': 'C', 'AES-CCM': 'D' };
  const NOTE = {
    'NONE': 'No encryption. Anyone with a radio can read the message.',
    'XTEA': 'Scrambles the message, but has no integrity check.',
    'AES-CTR': 'Strong scrambling, but a flipped bit goes unnoticed.',
    'AES-CCM': 'Scrambles and signs. Tampering or an old key gives BAD_TAG.'
  };
  const ATTACK = { tamper: 1, oldkey: 1, replay: 1 };
  const REJECT = { BAD_TAG: 1, REPLAY_BLOCKED: 1, CRC_FAIL: 1 };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (v) => (v == null || v === '' || isNaN(+v) ? null : +v);
  const f2 = (v) => (v == null ? '—' : Number(v).toFixed(2));
  const chNum = (p) => { const n = parseInt(String(p.channel == null ? '' : p.channel).replace(/\D/g, ''), 10); return isNaN(n) ? null : n; };
  const chKey = (p) => { const n = chNum(p); return n === 115 ? '115' : n === 6 ? '06' : null; };
  const isAttack = (p) => !!ATTACK[p.mode] || !!REJECT[p.status];
  const isNormalTx = (p) => p.dir === 'TX' && !isAttack(p);
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  const lat = (p) => (num(p.enc_ms) || 0) + (num(p.air_ms) || 0);

  let shown = [];        // packets already committed (visible in the log)
  let lastId = 0, sessionStart = '';
  let anaCh = '115', alertTimer = 0, lastPacketAt = 0, resetArm = 0;
  const animSeen = new Map();

  /* ---------- tabs ---------- */
  const TABS = ['live', 'ana', 'rep', 'jny'];
  function showTab(k) {
    TABS.forEach((t) => { $('tab-' + t).hidden = t !== k; $('t-' + t).setAttribute('aria-selected', t === k ? 'true' : 'false'); });
    if (k !== 'live') stage.clear();
    if (k === 'ana') renderAna();
    if (k === 'rep') renderReport();
    if (k === 'jny') Journey.show();
  }
  TABS.forEach((t) => $('t-' + t).addEventListener('click', () => showTab(t)));
  const curTab = () => TABS.find((t) => !$('tab-' + t).hidden);

  /* ---------- rocket stage ---------- */
  const stage = new RocketStage($('stage'), {
    onStart: (p) => { $('relay-info').textContent = 'relaying seq ' + p.seq + ' · epoch ' + (p.epoch || 0) + (p.total ? ' · ' + p.idx + ' of ' + p.total : ''); },
    onQueue: (n) => { if (n > 1) $('relay-info').textContent = 'queue ' + n + ' · speeding up'; },
    onIdle: () => { $('relay-info').textContent = 'queue 0 · nothing in flight'; }
  });

  /* ---------- committing a packet to the page ---------- */
  function commit(p) {
    shown.push(p);
    if (p.id > lastId) lastId = p.id;
    lastPacketAt = Date.now();
    renderLogRow(p);
    renderCards();
    if (p.dir === 'RX' || p.mode === 'tamper') renderTamper();
    if (REJECT[p.status]) showAlert(p);
    scheduleRender();
  }
  function showAlert(p) {
    const old = p.mode === 'oldkey';
    $('alert-t').textContent = p.status === 'REPLAY_BLOCKED' ? 'Replay blocked' : old ? 'Old-key message rejected' : 'Tampered message rejected';
    $('alert-s').textContent = p.status === 'REPLAY_BLOCKED'
      ? 'Seq ' + p.seq + ' was already used in epoch ' + (p.epoch || 0) + ', so Node B dropped it.'
      : (old ? 'Authentication tag did not match the current key. ' : p.status === 'CRC_FAIL' ? 'The CRC check failed, so the packet was damaged on the way. ' : 'A bit was changed in transit and the tag no longer matches. ') + 'Seq ' + p.seq + ' on ' + p.method + ' was dropped (' + p.status + ').';
    $('alert').hidden = false;
    clearTimeout(alertTimer);
    alertTimer = setTimeout(() => { $('alert').hidden = true; }, 10000);
  }
  function renderLogRow(p) {
    const tb = $('logbody');
    const tr = document.createElement('tr');
    const bad = p.status !== 'ACK';
    tr.className = 'fresh' + (bad ? ' bad' : '');
    tr.title = 'Replay this flight';
    tr.innerHTML = '<td>' + esc(p.timestamp) + '</td><td>' + esc(p.node) + '</td><td>' + esc(p.dir) + '</td><td>' + esc(p.channel) + '</td><td>' + esc(p.method) +
      '</td><td>' + esc(p.seq) + '</td><td>' + esc(p.epoch || 0) + '</td><td>' + esc(p.msg) + '</td><td>' + esc(p.hex) + '</td><td>' + f2(num(p.enc_ms)) + '</td><td>' + f2(num(p.air_ms)) +
      '</td><td>' + esc(p.retries == null ? '' : p.retries) + '</td><td><span class="chip' + (bad ? ' bad' : '') + '">' + esc(p.status) + '</span></td><td><button class="btn small stepbtn" title="See the steps of this packet">Steps ›</button></td>';
    tr.addEventListener('click', (e) => {
      if (e.target.closest('.stepbtn')) { e.stopPropagation(); Journey.open(p); showTab('jny'); return; }
      if (curTab() === 'live') stage.replay(p);
    });
    tb.insertBefore(tr, tb.firstChild);
    while (tb.children.length > 100) tb.removeChild(tb.lastChild);
    $('log-empty').hidden = true;
  }
  function renderCards() {
    const p = shown[shown.length - 1];
    if (!p) return;
    const ck = chKey(p);
    $('c-ch').textContent = ck ? 'CH ' + ck : String(p.channel);
    $('c-band').textContent = ck === '06' ? '≈ 2406 MHz, shares spectrum with Wi-Fi' : ck === '115' ? '≈ 2515 MHz, clean band' : '';
    $('c-mode').innerHTML = '<span class="keychip">' + (LETTER[p.method] || '?') + '</span>' + esc(p.method);
    $('c-modenote').textContent = NOTE[p.method] || '';
    // Same number as the board's LCD: the firmware sends its running link quality (lq) with every record.
    const lastLq = (dir) => { for (let i = shown.length - 1; i >= 0; i--) { if (shown[i].dir === dir && num(shown[i].lq) != null) return Math.round(num(shown[i].lq)); } return null; };
    const tq = lastLq('TX'), rq = lastLq('RX');
    // demo rows carry no lq, so fall back to a rough estimate from the last 20 rows
    const txr = shown.filter(isNormalTx).slice(-20), att = txr.reduce((a, x) => a + 1 + (num(x.retries) || 0), 0);
    const rxr = shown.filter((x) => x.dir === 'RX').slice(-20);
    $('c-lqtx').textContent = tq != null ? tq + '%' : txr.length ? Math.round(100 * txr.filter((x) => x.status === 'ACK').length / att) + '%' : '—';
    $('c-lqrx').textContent = rq != null ? rq + '%' : rxr.length ? Math.round(100 * rxr.filter((x) => x.status === 'ACK').length / rxr.length) + '%' : '—';
    const last = shown.slice(-10);
    const blocked = last.filter((x) => REJECT[x.status]).length, lost = last.filter((x) => x.status === 'TIMEOUT').length;
    const sys = $('c-sys');
    if (blocked) { sys.textContent = 'Under attack'; $('c-sysnote').textContent = blocked + ' blocked in the last 10 packets'; }
    else if (lost) { sys.textContent = 'Degraded'; $('c-sysnote').textContent = lost + ' timeout' + (lost > 1 ? 's' : '') + ' in the last 10 packets'; }
    else { sys.textContent = 'Healthy'; $('c-sysnote').textContent = 'last ' + last.length + ' packets delivered'; }
    $('demo-badge').hidden = !shown.some((x) => x.demo);
  }

  /* ---------- analytics ---------- */
  let renderTimer = 0;
  function scheduleRender() {
    if (renderTimer) return;
    renderTimer = setTimeout(() => { renderTimer = 0; const t = curTab(); if (t === 'ana') renderAna(); if (t === 'rep') renderReport(); }, 800);
  }
  function stats() {
    const ok = shown.filter(isNormalTx);
    const per = {};
    ['115', '06'].forEach((c) => {
      per[c] = METHODS.map((m) => {
        const rows = ok.filter((p) => p.method === m && chKey(p) === c);
        const good = rows.filter((p) => p.status === 'ACK');
        return {
          n: rows.length, ack: good.length,
          pdr: rows.length ? 100 * good.length / rows.length : null,
          enc: mean(good.map((p) => num(p.enc_ms)).filter((v) => v != null)),
          air: mean(good.map((p) => num(p.air_ms)).filter((v) => v != null)),
          retries: mean(rows.map((p) => num(p.retries) || 0)),
          thr: mean(good.map((p) => { const l = lat(p); return l > 0 ? (String(p.msg || '').length * 8) / (l / 1000) : null; }).filter((v) => v != null))
        };
      });
    });
    const all = ok.length, ack = ok.filter((p) => p.status === 'ACK').length;
    const thr = mean(ok.filter((p) => p.status === 'ACK').map((p) => { const l = lat(p); return l > 0 ? (String(p.msg || '').length * 8) / (l / 1000) : null; }).filter((v) => v != null));
    return { per: per, n: all, ack: ack, pdr: all ? 100 * ack / all : null, thr: thr, ok: ok };
  }
  function secRows() {
    // sent = TX rows flagged with an attack mode; rejected = rows Node B refused (BAD_TAG, CRC_FAIL, REPLAY_BLOCKED)
    const out = METHODS.map((m) => ({ m: m, ts: 0, tx: 0, os: 0, ox: 0, rs: 0, rx: 0 }));
    shown.forEach((p) => {
      const row = out[METHODS.indexOf(p.method)];
      if (!row) return;
      const rej = !!REJECT[p.status];
      const k = ATTACK[p.mode] ? p.mode : (rej ? (p.status === 'REPLAY_BLOCKED' ? 'replay' : 'tamper') : null);
      if (!k) return;
      const key = k === 'oldkey' ? 'o' : k === 'replay' ? 'r' : 't';
      if (ATTACK[p.mode]) row[key + 's']++;
      if (rej) row[key + 'x']++;
    });
    out.forEach((r) => { ['t', 'o', 'r'].forEach((k) => { if (r[k + 'x'] > r[k + 's']) r[k + 's'] = r[k + 'x']; }); });
    return out;
  }
  // Tamper evidence: pair each tampered TX row with the RX row Node B reported for the same seq.
  function tamperRows() {
    const out = [];
    shown.forEach((p) => {
      if (p.dir !== 'TX' || p.mode !== 'tamper') return;
      let rx = null;
      for (let i = shown.length - 1; i >= 0; i--) {
        const r = shown[i];
        if (r.dir === 'RX' && r.method === p.method && +r.seq === +p.seq && (+r.epoch || 0) === (+p.epoch || 0)) { rx = r; break; }
      }
      out.push({ p: p, rx: rx });
    });
    return out;
  }
  function diffMsg(sent, got) {
    const a = String(sent == null ? '' : sent), b = String(got == null ? '' : got);
    let h = '';
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const c = b.charAt(i); if (c === '') continue;
      h += c === a.charAt(i) ? esc(c) : '<span class="diff">' + esc(c) + '</span>';
    }
    return h;
  }
  function tamperTable() {
    const rows = tamperRows();
    if (!rows.length) return '';
    return '<table><thead><tr><th>Method</th><th>Seq</th><th>Sent (Node A)</th><th>Received (Node B)</th><th>Result</th></tr></thead><tbody>' +
      rows.slice(-12).reverse().map((r) => {
        const rx = r.rx, rej = rx && REJECT[rx.status];
        let got, res;
        if (!rx) { got = '…'; res = '<span class="chip">waiting for Node B</span>'; }
        else if (rej) { got = '<i>dropped</i>'; res = '<span class="chip">REJECTED · ' + esc(rx.status) + '</span>'; }
        else { got = diffMsg(r.p.msg, rx.msg); res = '<span class="chip bad">ACCEPTED · message altered</span>'; }
        return '<tr><td>' + esc(r.p.method) + '</td><td>' + esc(r.p.seq) + '</td><td class="pair">' + esc(r.p.msg) + '</td><td class="pair">' + got + '</td><td>' + res + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function renderTamper() {
    const h = tamperTable();
    $('tamper-panel').hidden = !h;
    $('tamper-live').innerHTML = h;
  }
  function secTable(light) {
    const rows = secRows();
    const cell = (r, k) => { const s = r[k + 's'] || 0, x = r[k + 'x'] || 0; return s ? x + ' of ' + s + ' rejected' + (x < s ? ' · ' + (s - x) + ' accepted' : '') : '—'; };
    if (!rows.some((r) => r.ts || r.os || r.rs)) return '<div class="empty">No attack tests recorded yet. Use C (tamper) and #4* (replay) on the keypad.</div>';
    return '<table><thead><tr><th>Method</th><th>Tampered bit</th><th>Old key</th><th>Replay</th></tr></thead><tbody>' +
      rows.map((r) => '<tr><td>' + r.m + '</td><td>' + cell(r, 't') + '</td><td>' + cell(r, 'o') + '</td><td>' + cell(r, 'r') + '</td></tr>').join('') + '</tbody></table>';
  }
  const series = (c, f) => shown.filter((p) => isNormalTx(p) && chKey(p) === c).slice(-30).map(f);
  function drawCharts(T, fs, ids, chSel) {
    const S = stats(), per = S.per[chSel];
    $(ids.split).innerHTML = Charts.latGroup(per.map((x) => x.enc), per.map((x) => x.air), T, fs);
    $(ids.enc).innerHTML = Charts.encZoom(per.map((x) => x.enc), T, fs);
    const tot = (p) => lat(p), ret = (p) => num(p.retries) || 0;
    $(ids.lat).innerHTML = Charts.lineChart(series('115', tot), series('06', tot), T, fs, (v) => v);
    if (ids.ret) $(ids.ret).innerHTML = Charts.lineChart(series('115', ret), series('06', ret), T, fs, (v) => v);
    const th = THEORY, tot2 = (c) => S.per[c].map((x) => (x.enc != null && x.air != null ? x.enc + x.air : null));
    $(ids.ol).innerHTML = Charts.overlayLat(th.theoretical_latency_ms, tot2('115'), tot2('06'), T, fs);
    $(ids.op).innerHTML = Charts.overlayPdr(th.theoretical_pdr_percent.CH_115, th.theoretical_pdr_percent.CH_06, S.per['115'].map((x) => x.pdr), S.per['06'].map((x) => x.pdr), T, fs);
    return S;
  }
  function renderAna() {
    const S = drawCharts(Charts.DARK, 1, { split: 'ch-split', enc: 'ch-enc', lat: 'ch-lat', ret: 'ch-ret', ol: 'ch-ol', op: 'ch-op' }, anaCh);
    $('k-n').textContent = S.n;
    $('k-pdr').textContent = S.pdr == null ? '—' : S.pdr.toFixed(1) + '%';
    $('k-thr').textContent = S.thr == null ? '—' : S.thr >= 1000 ? (S.thr / 1000).toFixed(2) + ' kbps' : Math.round(S.thr) + ' bps';
    $('ana-empty').hidden = S.n > 0;
    $('sec-ana').innerHTML = secTable(false);
  }
  Array.prototype.forEach.call(document.querySelectorAll('#seg-ch button'), (b) => b.addEventListener('click', () => {
    anaCh = b.dataset.ch;
    Array.prototype.forEach.call(document.querySelectorAll('#seg-ch button'), (x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    renderAna();
  }));

  /* ---------- report ---------- */
  ['r-title', 'r-group', 'r-notes'].forEach((id) => {
    try { const v = localStorage.getItem('cl-' + id); if (v != null) $(id).value = v; } catch (e) {}
    $(id).addEventListener('input', () => { try { localStorage.setItem('cl-' + id, $(id).value); } catch (e) {} renderReport(); });
  });
  function figs(ids, cap) { return ''; }
  function renderReport() {
    const now = new Date();
    const when = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const S = stats();
    const rows = [];
    ['115', '06'].forEach((c) => S.per[c].forEach((x, i) => { if (x.n) rows.push('<tr><td>' + METHODS[i] + '</td><td>CH ' + c + '</td><td>' + x.n + '</td><td>' + x.pdr.toFixed(1) + '%</td><td>' + f2(x.enc) + '</td><td>' + f2(x.air) + '</td><td>' + f2(x.enc != null && x.air != null ? x.enc + x.air : null) + '</td><td>' + (x.retries == null ? '—' : x.retries.toFixed(2)) + '</td><td>' + (x.thr == null ? '—' : Math.round(x.thr)) + '</td></tr>'); }));
    let best = null, worst = null;
    ['115', '06'].forEach((c) => S.per[c].forEach((x, i) => { if (x.enc != null && x.air != null) { const t = x.enc + x.air; if (!best || t < best.t) best = { t: t, m: METHODS[i], c: c }; if (!worst || t > worst.t) worst = { t: t, m: METHODS[i], c: c }; } }));
    const sec = secRows();
    const blocked = shown.filter((p) => REJECT[p.status]).length;
    const summary = S.n
      ? 'This session recorded ' + S.n + ' normal packets, ' + S.pdr.toFixed(1) + '% of them acknowledged.' + (best ? ' The lowest total latency was ' + best.t.toFixed(2) + ' ms (' + best.m + ' on CH ' + best.c + '), the highest ' + worst.t.toFixed(2) + ' ms (' + worst.m + ' on CH ' + worst.c + ').' : '') + ' ' + blocked + ' attack packet' + (blocked === 1 ? ' was' : 's were') + ' rejected by Node B.'
      : 'No packets have been recorded yet. Run a test or load demo data, then reopen this tab.';
    const chSel = S.per['115'].some((x) => x.n) || !S.per['06'].some((x) => x.n) ? '115' : '06';
    $('sheet').innerHTML =
      '<div class="head"><div class="kicker">AEGISSTUDIO · TEST REPORT</div><h1>' + esc($('r-title').value) + '</h1><div class="meta"><span>' + esc(when) + '</span>' + ($('r-group').value ? '<span>' + esc($('r-group').value) + '</span>' : '') + '<span>Session started ' + esc(sessionStart || '—') + '</span></div></div>' +
      '<h2>Summary</h2><p>' + esc(summary) + '</p>' + ($('r-notes').value ? '<p style="margin-top:8px">' + esc($('r-notes').value) + '</p>' : '') +
      '<h2>Comparison by method and channel</h2><div class="tw"><table><thead><tr><th>Method</th><th>Channel</th><th>Packets</th><th>PDR</th><th>Enc ms</th><th>Air ms</th><th>Total ms</th><th>Retries</th><th>bps</th></tr></thead><tbody>' + (rows.join('') || '<tr><td colspan="9">No data yet.</td></tr>') + '</tbody></table></div>' +
      '<h2>Tampering and replay tests</h2><div class="tw">' + secTable(true) + '</div>' +
      (tamperTable() ? '<div class="tw" style="margin-top:10px">' + tamperTable() + '</div>' : '') +
      '<h2>Graphs</h2><div class="figs">' +
      '<figure><svg class="chart" id="rp-split" viewBox="0 0 560 285"></svg><figcaption>Figure 1. Encrypt time (dark) and air time (teal) per method on CH ' + chSel + '.</figcaption></figure>' +
      '<figure><svg class="chart" id="rp-enc" viewBox="0 0 560 240"></svg><figcaption>Figure 2. Mean encryption time per method, magnified.</figcaption></figure>' +
      '<figure><svg class="chart" id="rp-lat" viewBox="0 0 560 300"></svg><figcaption>Figure 3. Latency per packet. Squares CH 115, dots CH 06.</figcaption></figure>' +
      '<figure><svg class="chart" id="rp-ol" viewBox="0 0 400 280"></svg><figcaption>Figure 4. MATLAB ideal latency (dashed) against the boards.</figcaption></figure>' +
      '<figure><svg class="chart" id="rp-op" viewBox="0 0 400 280"></svg><figcaption>Figure 5. MATLAB ideal delivery rate (dashed) against the boards.</figcaption></figure></div>' +
      '<h2>Session log (latest 40)</h2><div class="tw"><table><thead><tr><th>Time</th><th>Dir</th><th>CH</th><th>Method</th><th>Seq</th><th>Epoch</th><th>Msg</th><th>Enc</th><th>Air</th><th>Retries</th><th>Status</th></tr></thead><tbody>' +
      shown.slice(-40).reverse().map((p) => '<tr><td>' + esc(p.timestamp) + '</td><td>' + esc(p.dir) + '</td><td>' + esc(p.channel) + '</td><td>' + esc(p.method) + '</td><td>' + esc(p.seq) + '</td><td>' + esc(p.epoch || 0) + '</td><td>' + esc(p.msg) + '</td><td>' + f2(num(p.enc_ms)) + '</td><td>' + f2(num(p.air_ms)) + '</td><td>' + esc(p.retries == null ? '' : p.retries) + '</td><td>' + esc(p.status) + '</td></tr>').join('') + '</tbody></table></div>';
    if (S.n) drawCharts(Charts.LIGHT, 1, { split: 'rp-split', enc: 'rp-enc', lat: 'rp-lat', ol: 'rp-ol', op: 'rp-op' }, chSel);
  }
  $('b-print').addEventListener('click', () => { renderReport(); setTimeout(() => window.print(), 100); });
  window.addEventListener('beforeprint', () => { if (!$('tab-rep').hidden) renderReport(); });

  /* ---------- polling ---------- */
  function dedupe(p) {
    const k = p.method + '|' + p.seq + '|' + (p.epoch || 0);
    const now = Date.now(), t = animSeen.get(k);
    animSeen.forEach((v, key) => { if (now - v > 3000) animSeen.delete(key); });
    if (t && now - t < 3000) return true;
    animSeen.set(k, now);
    return false;
  }
  function ingest(list, bulk) {
    if (!list.length) return;
    const live = curTab() === 'live';
    const split = bulk && list.length > 24 ? list.length - 6 : 0;
    list.forEach((p, i) => {
      if (!live || i < split || dedupe(p)) commit(p);
      else stage.enqueue(p, commit);
    });
  }
  function setConn(state, text) {
    const el = $('conn');
    el.className = 'pill ' + state;
    $('conn-txt').textContent = text;
  }
  async function poll(first) {
    try {
      const r = await Backend.pull(first);
      sessionStart = r.sessionStart || sessionStart;
      if (r.reset) reset();
      ingest(r.packets, first || r.packets.length > 24);
      const age = lastPacketAt ? Math.round((Date.now() - lastPacketAt) / 1000) : null;
      if (r.unconfigured) setConn('off', 'SET YOUR FIREBASE URL IN js/config.js');
      else if (r.error) setConn('off', 'FIREBASE UNREACHABLE');
      else if (!shown.length && !stage.busy) setConn('', 'FIREBASE OK · waiting for the boards');
      else if (age != null && age < 6) setConn('live', 'LIVE · last packet ' + age + ' s ago');
      else setConn('', 'FIREBASE OK · idle ' + (age == null ? '' : age + ' s'));
    } catch (e) {
      setConn('off', Backend.configured() ? 'FIREBASE UNREACHABLE' : 'SET YOUR FIREBASE URL IN js/config.js');
    }
  }
  function reset() {
    stage.clear(); shown = []; lastId = 0; animSeen.clear(); renderTamper();
    $('logbody').innerHTML = ''; $('log-empty').hidden = false;
    ['c-ch', 'c-mode', 'c-lqtx', 'c-lqrx'].forEach((id) => { $(id).textContent = '—'; });
    $('c-band').textContent = 'waiting for the first packet'; $('c-modenote').textContent = 'waiting for the first packet';
    $('c-sys').textContent = 'Idle'; $('c-sysnote').textContent = 'no packets yet'; $('alert').hidden = true; $('demo-badge').hidden = true;
    lastPacketAt = 0; scheduleRender();
  }

  /* ---------- buttons ---------- */
  async function loadDemo() { Backend.demo(); await poll(false); }
  $('b-demo').addEventListener('click', loadDemo);
  $('b-demo2').addEventListener('click', loadDemo);
  $('b-reset').addEventListener('click', async () => {
    const b = $('b-reset');
    if (!resetArm) {
      b.textContent = 'Click again to wipe'; b.classList.add('danger-armed');
      resetArm = setTimeout(() => { resetArm = 0; b.textContent = 'Reset session'; b.classList.remove('danger-armed'); }, 3500);
      return;
    }
    clearTimeout(resetArm); resetArm = 0; b.textContent = 'Reset session'; b.classList.remove('danger-armed');
    try { await Backend.reset(); } catch (e) { setConn('off', 'FIREBASE UNREACHABLE'); return; }
    reset(); await poll(true);
  });

  $('csv1').addEventListener('click', (e) => {
    e.preventDefault();
    const blob = new Blob([Backend.csv(shown)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'aegisstudio-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  });
  poll(true).then(() => setInterval(() => poll(false), 1000));
})();
