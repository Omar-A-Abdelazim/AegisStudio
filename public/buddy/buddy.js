// Aegi: the AegisStudio helper robot. A removable add-on.
// It only watches what the site already does (Backend.pull and the packet log) and adds its own UI.
// Turn it off: delete the <script src="buddy/buddy.js"> line in index.html,
// or open the site with ?buddy=off to compare with the original look.
(function () {
  'use strict';
  const qs = new URLSearchParams(location.search);
  if (window.AEGIS_BUDDY === false || qs.get('buddy') === 'off') return;

  const ROOT = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^/]*$/, '') : 'buddy/';
  const API = window.AEGI_API || '/api/chat';

  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = ROOT + 'buddy.css';
  document.head.appendChild(css);
  const kn = document.createElement('script'); kn.src = ROOT + 'knowledge.js';
  document.head.appendChild(kn);
  const bk = document.createElement('script'); bk.src = ROOT + 'bank.js';
  document.head.appendChild(bk);
  const jd = document.createElement('script'); jd.src = ROOT + 'journey-deep.js';
  document.head.appendChild(jd);
  const BK = () => window.AegiBank || null;
  const K = () => window.AegiKnow || { KEYS: { pick: {} }, METHOD: {}, extra: () => '', answer: () => null };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f2 = (v) => (v == null || isNaN(+v) ? '—' : Number(v).toFixed(2));
  const f1 = (v) => (v == null || isNaN(+v) ? '—' : Number(v).toFixed(1));
  const chTxt = (c) => { const n = parseInt(String(c == null ? '' : c).replace(/\D/g, ''), 10); return isNaN(n) ? '?' : String(n).padStart(2, '0'); };
  const REJECT = { BAD_TAG: 1, REPLAY_BLOCKED: 1, CRC_FAIL: 1 };
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = () => window.innerWidth <= 600;
  // Nothing is kept between page loads: every refresh starts fresh (Omar's choice).
  const mem = {};
  const store = {
    get: (k, d) => (k in mem ? mem[k] : d),
    set: (k, v) => { mem[k] = v; }
  };
  try { Object.keys(localStorage).filter((k) => k.indexOf('aegi-') === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) {}

  /* =========================================================
     1. Watch packets without touching the site's own code
     ========================================================= */
  const pending = [];
  const quiet = new WeakSet();
  let bulkCount = 0, bulkTimer = 0, bulkDemo = false, lastQuiet = null;
  function hookBackend() {
    if (!window.Backend || window.Backend.__aegi) return;
    const orig = window.Backend.pull;
    window.Backend.pull = async function (first) {
      const r = await orig.apply(this, arguments);
      try {
        const list = (r && r.packets) || [];
        const bulk = first || list.length > 24;
        list.forEach((p) => { if (bulk) quiet.add(p); pending.push(p); });
        if (pending.length > 2000) pending.splice(0, pending.length - 2000);
        if (bulk && list.length) { bulkCount += list.length; bulkDemo = list.some((p) => p.demo); }
      } catch (e) {}
      return r;
    };
    window.Backend.__aegi = true;
  }
  hookBackend();

  function rowKey(dir, method, seq, epoch, status) { return [dir, method, String(seq), String(epoch || 0), status].join('|'); }
  function takePending(tr) {
    const td = tr.children;
    if (td.length < 13) return null;
    const k = rowKey(td[2].textContent, td[4].textContent, td[5].textContent, td[6].textContent, td[12].textContent.trim());
    for (let i = 0; i < pending.length; i++) {
      const p = pending[i];
      if (rowKey(p.dir, p.method, p.seq, p.epoch, p.status) === k) { pending.splice(i, 1); return p; }
    }
    return null;
  }

  /* =========================================================
     2. Turn a packet into one short line (and a longer "why")
     ========================================================= */
  const seen = [];
  let last = { method: null, ch: null, epoch: null };
  let burst = null;

  function keysFor(p) {
    if (p.mode === 'tamper') return ['C'];
    if (p.mode === 'replay' || p.status === 'REPLAY_BLOCKED') return ['#', '4', '*'];
    if (p.mode === 'burst') return ['#', '3', '*'];
    const ks = [];
    if (last.method && p.method !== last.method && p.dir === 'TX') ks.push('B');
    if (last.ch && chTxt(p.channel) !== last.ch && p.dir === 'TX') (chTxt(p.channel) === '06' ? ['#', '2', '*'] : ['#', '1', '*']).forEach((x) => ks.push(x));
    ks.push('*');
    return ks;
  }
  function pairs(t, rx) {
    return t.dir === 'TX' && t.method === rx.method && +t.seq === +rx.seq && (+t.epoch || 0) === (+rx.epoch || 0) &&
      (rx.status !== 'REPLAY_BLOCKED' || t.mode === 'replay');
  }
  function findTx(rx) {
    for (let i = seen.length - 1; i >= 0; i--) if (pairs(seen[i], rx)) return seen[i];
    return null;
  }
  const q = (s) => '"' + s + '"';

  // ev.short: one line in the bubble. ev.text: the "ليه؟" part, two sentences at most.
  // ev.flow: how the packet travels on the strip. ev.big: worth flying over to show it.
  function story(p) {
    const ch = chTxt(p.channel), msg = p.msg ? q(p.msg) : 'الرسالة';
    const r = +p.retries || 0;
    const ev = { p: p, keys: keysFor(p), mood: 'happy', topic: p.method, short: '', text: '', flow: 'ok', big: false };

    if (p.status === 'BAD_TAG') {
      const tx = findTx(p);
      return Object.assign(ev, { mood: 'proud', topic: 'AES-CCM', flow: 'reject', big: true, keys: tx && tx.mode === 'tamper' ? ['C'] : ev.keys,
        short: 'مسكتها! AES-CCM رفضت الباكيت المتغيرة',
        text: 'التوقيع (tag) اللي وصل مش مطابق للي Node B حسبته، فعرفت إن حد غيّر الباكيت' + (p.mode === 'oldkey' ? ' أو إن المفتاح قديم' : '') + ' ورمتها.' });
    }
    if (p.status === 'REPLAY_BLOCKED') {
      return Object.assign(ev, { mood: 'proud', topic: 'replay', flow: 'reject', big: true,
        short: 'نسخة قديمة! Node B عرفتها ورمتها',
        text: 'رقم التسلسل ' + p.seq + ' اتستخدم قبل كده في نفس الـ epoch. Node B فاكرة آخر رقم، فأي باكيت معادة بتترفض.' });
    }
    if (p.status === 'CRC_FAIL') {
      return Object.assign(ev, { mood: 'alert', topic: 'tamper', flow: 'reject', big: true,
        short: 'البايتات اتغيرت في الهوا والـ CRC لقطها',
        text: p.method + ' مفيهاش توقيع، فالـ CRC هو اللي لاحظ المرة دي. بس مهاجم شاطر يقدر يحسب CRC جديد ويعدّي.' });
    }

    if (p.dir === 'RX') {
      const tx = findTx(p);
      if (tx && tx.mode === 'tamper' && p.status === 'ACK') {
        const changed = String(tx.msg) !== String(p.msg);
        return Object.assign(ev, { mood: changed ? 'shock' : 'think', topic: 'tamper', keys: ['C'], flow: changed ? 'altered' : 'ok', big: true,
          short: changed ? q(tx.msg) + ' وصلت ' + q(p.msg) + ' ومحدش أخد باله!' : 'Node B قبلتها زي ما هي',
          text: changed ? p.method + ' مفيهاش توقيع، فـ bit واحد اتقلب وعدّى. جرّب نفس الحركة بـ AES-CCM (#13*) وشوف الفرق.'
            : 'قارن اللي اتبعت باللي وصل في جدول Tampering evidence تحت.' });
      }
      return null;
    }

    if (p.mode === 'tamper') {
      return Object.assign(ev, { mood: 'think', topic: 'tamper', flow: 'flip', big: true,
        short: 'هقلب bit واحد في الهوا... نشوف هيحصل إيه',
        text: 'زرار C بيبعت ' + msg + ' بـ ' + p.method + ' ويغيّر bit واحد وهي طايرة. ' + (p.method === 'AES-CCM' ? 'AES-CCM معاها توقيع، فالمفروض تترفض.' : 'الطريقة دي مفيهاش توقيع، فممكن تعدّي متغيرة.') });
    }
    if (p.mode === 'replay') {
      return Object.assign(ev, { mood: 'think', topic: 'replay', flow: 'replay', big: true,
        short: 'بعيد باكيت قديمة زي ما المهاجم بيعمل...',
        text: 'Node A بعتت REPLAY_TEST1 برقم تسلسل قديم (' + p.seq + ')، كأن حد سجّل باكيت وبيعيدها.' });
    }
    if (p.mode === 'burst' && p.total) {
      if (!burst || p.idx === 1 || burst.method !== p.method) burst = { method: p.method, n: 0, ok: 0, lat: 0, ret: 0 };
      burst.n++; if (p.status === 'ACK') { burst.ok++; burst.lat += (+p.enc_ms || 0) + (+p.air_ms || 0); } burst.ret += r;
      if (p.idx === 1) return Object.assign(ev, { mood: 'happy', topic: 'burst', big: true, progress: [p.idx, p.total],
        short: p.total + ' باكيت ورا بعض، بعدّهم معاك',
        text: 'الـ burst بيبعت ' + p.total + ' باكيت بـ ' + p.method + ' على CH ' + ch + ' عشان نطلع متوسط حقيقي مش رقم واحد.' });
      if (p.idx < p.total) return { quietUpdate: true, p: p, progress: [p.idx, p.total] };
      const pdr = Math.round(100 * burst.ok / burst.n), avg = burst.ok ? (burst.lat / burst.ok).toFixed(1) : '—';
      return Object.assign(ev, { mood: pdr >= 90 ? 'proud' : 'think', topic: 'burst', big: true, progress: [p.total, p.total],
        short: 'خلصنا: ' + burst.ok + ' من ' + burst.n + ' وصلوا (' + pdr + '%)',
        text: 'متوسط الوقت ' + avg + ' ms، ومتوسط الإعادات ' + (burst.ret / burst.n).toFixed(1) + ' لكل باكيت. النتيجة دخلت رسومات Analytics.' });
    }
    if (p.status === 'TIMEOUT') {
      return Object.assign(ev, { mood: 'alert', topic: 'retries', flow: 'lost', big: true,
        short: 'الرسالة ضاعت في الهوا',
        text: 'Node A حاولت ' + r + ' مرات ومجاش رد. اتأكد إن Node B شغالة وعلى نفس القناة CH ' + ch + '.' });
    }
    // normal delivered message, or a setting change
    const tot = (+p.enc_ms || 0) + (+p.air_ms || 0);
    if (last.method && p.method !== last.method) return Object.assign(ev, { mood: 'think', topic: p.method,
      short: 'غيّرنا لـ ' + p.method + '، و' + msg + ' وصلت', text: (K().METHOD[p.method] || {}).short || '' });
    if (last.ch && ch !== last.ch) return Object.assign(ev, { mood: 'think', topic: 'channel',
      short: 'نقلنا لـ CH ' + ch + (ch === '06' ? '، جنب الواي فاي' : '، بعيد عن الزحمة'),
      text: ch === '06' ? 'CH 06 في نفس مكان الواي فاي، فممكن تلاقي إعادات أكتر ووقت أطول.' : 'CH 115 فوق نطاق الواي فاي، فالوصلة بتبقى أنضف.' });
    if (last.epoch != null && (+p.epoch || 0) !== last.epoch) return Object.assign(ev, { mood: 'happy', topic: 'reset',
      short: 'بداية جديدة: العدادات اتصفرت', text: '#9* بيبدأ epoch جديد على البوردتين، فأرقام التسلسل بتبدأ من الأول.' });
    if (p.method === 'NONE') return Object.assign(ev, { mood: 'alert', topic: 'NONE', short: msg + ' وصلت، بس مكشوفة لأي حد',
      text: 'من غير تشفير أي حد معاه nRF24 على نفس القناة يقدر يقرأها. بنستخدمها بس عشان نقارن السرعة.' });
    return Object.assign(ev, { mood: 'happy', topic: r ? 'retries' : p.method,
      short: msg + ' وصلت في ' + f1(tot) + ' ms' + (r ? ' بعد ' + (r === 1 ? 'إعادة' : r + ' إعادات') : ''),
      text: 'التشفير بـ ' + p.method + ' خد ' + f2(p.enc_ms) + ' ms والهوا ' + f2(p.air_ms) + ' ms' + (r ? '، والإعادة معناها إن أول محاولة ملقتش رد.' : '.') });
  }

  const held = [];
  function onPacket(p) {
    if (p.dir === 'RX' && !quiet.has(p) && !findTx(p) && !p.__aegiHeld) {
      p.__aegiHeld = true; held.push(p);
      setTimeout(() => { const i = held.indexOf(p); if (i >= 0) { held.splice(i, 1); handle(p); } }, 8000);
      return;
    }
    handle(p);
    if (p.dir === 'TX') {
      held.filter((r) => pairs(p, r)).forEach((r) => {
        held.splice(held.indexOf(r), 1);
        setTimeout(() => handle(r), p.__aegiTold ? 2600 : 300);
      });
    }
  }
  function handle(p) {
    const loud = !quiet.has(p);
    const ev = loud ? story(p) : null;
    seen.push(p); if (seen.length > 400) seen.shift();
    if (p.dir === 'TX') { last.method = p.method; last.ch = chTxt(p.channel); last.epoch = +p.epoch || 0; }
    if (!loud) { scheduleBulkNote(p); return; }
    if (!ev) return;
    p.__aegiTold = true;
    if (ev.quietUpdate) { Now.progress(ev.progress); Now.blip(); return; }
    ev.extra = K().extra(ev.topic);
    ev.at = new Date();
    feed.unshift(ev); if (feed.length > 30) feed.pop();
    Now.show(ev);
    renderFeed();
    say(ev);
  }
  function scheduleBulkNote(p) {
    lastQuiet = p;
    clearTimeout(bulkTimer);
    bulkTimer = setTimeout(() => {
      if (!bulkCount) return;
      const n = bulkCount, demo = bulkDemo; bulkCount = 0; bulkDemo = false;
      const ev = { p: lastQuiet, keys: [], mood: 'happy', topic: 'general', at: new Date(), flow: 'ok',
        short: demo ? 'نزّلت ' + n + ' باكيت تجريبية، اتفرج براحتك' : 'لقيت ' + n + ' باكيت من الجلسة دي',
        text: demo ? 'دي أرقام للتجربة مش من البوردتين. دوس Steps على أي سطر عشان تشوف رحلته.' : 'من دلوقتي أي زرار تدوسه على الكيت هشرحه لك أول بأول.' };
      ev.extra = K().extra('general');
      feed.unshift(ev); renderFeed(); Now.show(ev); say(ev);
    }, 1200);
  }

  /* =========================================================
     3. The robot: faces, moves, flies to what it explains
     ========================================================= */
  const ROBOT = '<svg class="ag-bot" viewBox="-20 -30 160 180" aria-hidden="true">' +
    '<ellipse class="ag-shadow" cx="60" cy="146" rx="24" ry="4"/>' +
    '<g class="ag-jet"><path d="M49 122 Q60 152 71 122 Z" fill="#00B4B8"/><path d="M54 122 Q60 140 66 122 Z" fill="#F2FAFA"/></g>' +
    '<g class="ag-body">' +
      '<g class="ag-arm ag-arm-l"><rect x="14" y="88" width="12" height="28" rx="6"/><circle cx="20" cy="118" r="6"/></g>' +
      '<g class="ag-arm ag-arm-r"><rect x="94" y="88" width="12" height="28" rx="6"/><circle cx="100" cy="118" r="6"/></g>' +
      '<rect x="31" y="84" width="58" height="40" rx="17" fill="#F2FAFA"/>' +
      '<g class="ag-core"><path d="M60 91 L71 95 V103 C71 110 66 114 60 117 C54 114 49 110 49 103 V95 Z" fill="#00B4B8"/>' +
      '<path d="M55 103 L59 107 L66 99" fill="none" stroke="#0D0D0D" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></g>' +
      '<g class="ag-head">' +
        '<line x1="60" y1="22" x2="60" y2="8" stroke="#F2FAFA" stroke-width="3" stroke-linecap="round"/>' +
        '<circle class="ag-ant" cx="60" cy="6" r="5.5"/>' +
        '<rect x="11" y="42" width="10" height="22" rx="5" fill="#00B4B8"/><rect x="99" y="42" width="10" height="22" rx="5" fill="#00B4B8"/>' +
        '<rect x="17" y="20" width="86" height="64" rx="25" fill="#F2FAFA"/>' +
        '<rect class="ag-visor" x="26" y="33" width="68" height="38" rx="17" fill="#0D0D0D"/>' +
        '<g class="ag-eyes">' +
          '<g class="e e-norm"><ellipse cx="46" cy="51" rx="6.5" ry="8"/><ellipse cx="74" cy="51" rx="6.5" ry="8"/></g>' +
          '<g class="e e-happy"><path d="M39 54 Q46 43 53 54"/><path d="M67 54 Q74 43 81 54"/></g>' +
          '<g class="e e-shock"><circle cx="46" cy="51" r="9"/><circle cx="74" cy="51" r="9"/><circle class="pp" cx="46" cy="51" r="3"/><circle class="pp" cx="74" cy="51" r="3"/></g>' +
          '<g class="e e-alert"><path d="M38 46 L54 51 L38 56 Z"/><path d="M82 46 L66 51 L82 56 Z"/></g>' +
          '<g class="e e-think"><ellipse cx="49" cy="47" rx="5.5" ry="6.5"/><ellipse cx="77" cy="47" rx="5.5" ry="6.5"/></g>' +
          '<g class="e e-star"><path d="M46 42 l2.6 6 6.4.4-5 4.2 1.6 6.3-5.6-3.5-5.6 3.5 1.6-6.3-5-4.2 6.4-.4Z"/><path d="M74 42 l2.6 6 6.4.4-5 4.2 1.6 6.3-5.6-3.5-5.6 3.5 1.6-6.3-5-4.2 6.4-.4Z"/></g>' +
        '</g>' +
        '<g class="ag-mouth"><path class="mo mo-smile" d="M52 62 Q60 68 68 62"/><ellipse class="mo mo-o" cx="60" cy="64" rx="4" ry="5"/><rect class="mo mo-flat" x="53" y="62" width="14" height="3.5" rx="1.75"/><rect class="mo mo-talk" x="54" y="61" width="12" height="6" rx="3"/></g>' +
        '<circle class="ag-cheek" cx="34" cy="66" r="4"/><circle class="ag-cheek" cx="86" cy="66" r="4"/>' +
      '</g>' +
    '</g>' +
    '<g class="fx fx-bang"><rect x="100" y="-18" width="9" height="22" rx="4.5"/><circle cx="104.5" cy="12" r="4.5"/></g>' +
    '<g class="fx fx-dots"><circle cx="98" cy="4" r="4"/><circle cx="110" cy="-6" r="5"/><circle cx="124" cy="-18" r="6.5"/></g>' +
    '<g class="fx fx-shield"><path d="M60 -26 L80 -19 V-6 C80 6 71 13 60 18 C49 13 40 6 40 -6 V-19 Z"/><path d="M51 -5 L58 2 L70 -11" fill="none" stroke="#0D0D0D" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>' +
    '<g class="fx fx-spark"><path d="M8 22 l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z"/><path d="M112 34 l2.4 5.6 5.6 2.4-5.6 2.4-2.4 5.6-2.4-5.6-5.6-2.4 5.6-2.4Z"/><path d="M102 -10 l2 4.6 4.6 2-4.6 2-2 4.6-2-4.6-4.6-2 4.6-2Z"/></g>' +
    '</svg>';

  let ui = {}, feed = [], hideTimer = 0, moodTimer = 0, homeTimer = 0, typeTimer = 0, idleTimer = 0;
  let muted = store.get('muted', false), collapsed = store.get('collapsed', false);
  let aiState = 'unknown';
  let current = null; // event in the bubble

  function buildUI() {
    const wrap = document.createElement('div');
    wrap.className = 'aegi noprint' + (collapsed ? ' collapsed' : '');
    wrap.id = 'aegi';
    wrap.innerHTML =
      '<div class="ag-actor">' +
        '<div class="ag-bubble" role="status" aria-live="polite" hidden></div>' +
        '<button type="button" class="ag-btn" aria-label="Aegi: افتح الشات">' + ROBOT + '<span class="ag-dot" hidden></span></button>' +
      '</div>' +
      '<section class="ag-panel" role="dialog" aria-label="Aegi" hidden>' +
        '<header class="ag-ph"><div class="ag-me"><b>Aegi</b><span class="ag-ai" id="ag-ai">شرح جاهز</span></div>' +
          '<div class="ag-hbtn"><button type="button" class="ag-ib" data-a="tour">جولة</button>' +
          '<button type="button" class="ag-ib" data-a="mute"></button>' +
          '<button type="button" class="ag-ib ag-x" data-a="close" aria-label="اقفل">×</button></div></header>' +
        '<div class="ag-tabs" role="tablist"><button role="tab" data-t="chat" aria-selected="true">اسأل</button><button role="tab" data-t="feed" aria-selected="false">اللي حصل <span class="ag-count" hidden></span></button><button role="tab" data-t="keys" aria-selected="false">الزراير</button></div>' +
        '<div class="ag-body-chat" data-p="chat"><div class="ag-msgs" id="ag-msgs"></div>' +
          '<div class="ag-chips" id="ag-chips"></div>' +
          '<form class="ag-form" id="ag-form"><label class="ag-sr" for="ag-in">سؤالك</label><input id="ag-in" autocomplete="off" maxlength="600" placeholder="مثلا: ليه CCM أأمن؟" dir="auto"><button type="submit" class="ag-send" aria-label="ابعت"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20 12 4 4l3 8-3 8z" fill="currentColor"/></svg></button></form></div>' +
        '<div class="ag-body-feed" data-p="feed" hidden><div id="ag-feed"></div></div>' +
        '<div class="ag-body-keys" data-p="keys" hidden></div>' +
      '</section>' +
      '<button type="button" class="ag-show" aria-label="رجّع Aegi">' + ROBOT + '</button>';
    document.body.appendChild(wrap);
    ui = {
      wrap: wrap, actor: wrap.querySelector('.ag-actor'), bubble: wrap.querySelector('.ag-bubble'), panel: wrap.querySelector('.ag-panel'),
      btn: wrap.querySelector('.ag-btn'), dot: wrap.querySelector('.ag-dot'), msgs: wrap.querySelector('#ag-msgs'), chips: wrap.querySelector('#ag-chips'),
      form: wrap.querySelector('#ag-form'), input: wrap.querySelector('#ag-in'), feed: wrap.querySelector('#ag-feed'),
      keys: wrap.querySelector('.ag-body-keys'), count: wrap.querySelector('.ag-count'), ai: wrap.querySelector('#ag-ai')
    };
    ui.btn.addEventListener('click', () => { if (Tour.on()) return; togglePanel(); });
    ui.btn.addEventListener('mouseenter', () => { if (!busyMood()) react('wave', 1200); });
    wrap.querySelector('.ag-show').addEventListener('click', () => { collapsed = false; store.set('collapsed', false); wrap.classList.remove('collapsed'); react('happy', 1400); });
    wrap.querySelector('.ag-ph').addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'close') togglePanel(false);
      if (b.dataset.a === 'mute') { muted = !muted; store.set('muted', muted); paintMute(); if (muted) hideBubble(); }
      if (b.dataset.a === 'tour') { togglePanel(false); Tour.start(); }
    });
    wrap.querySelector('.ag-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) panelTab(b.dataset.t); });
    ui.form.addEventListener('submit', (e) => { e.preventDefault(); ask(ui.input.value); });
    ui.chips.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) ask(b.textContent); });
    ui.feed.addEventListener('click', (e) => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      const ev = feed[+b.dataset.i]; if (!ev) return;
      if (b.dataset.do === 'jny') openJourney(ev.p);
      if (b.dataset.do === 'ask') ask('اشرحلي: ' + ev.short, ev);
      if (b.dataset.do === 'open') b.closest('.ag-fi').classList.toggle('open');
    });
    ui.bubble.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    ui.bubble.addEventListener('mouseleave', () => { if (!Tour.on() && !ui.bubble.classList.contains('stay')) armHide(3500); });
    ui.bubble.addEventListener('click', (e) => {
      const b = e.target.closest('[data-do]'); if (!b) return;
      const ev = current;
      if (b.dataset.do === 'x') { hideBubble(); return; }
      if (b.dataset.do === 'why') { ui.bubble.classList.add('expanded', 'stay'); clearTimeout(hideTimer); react('talk', 1600); if (JnyGuide.on()) JnyGuide.pause(); return; }
      if (b.dataset.do === 'jnext') { JnyGuide.next(); return; }
      if (b.dataset.do === 'jread') { JnyGuide.read(); return; }
      if (b.dataset.do === 'ask') { ask('اشرحلي أكتر: ' + (ev ? ev.short : ''), ev); return; }
      if (b.dataset.do === 'jny' && ev) openJourney(ev.p);
      if (b.dataset.do === 'tour') { hideBubble(); Tour.start(); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ui.panel.hidden) { togglePanel(false); ui.btn.focus(); } });
    let raf = 0;
    document.addEventListener('mousemove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; lookAt(e.clientX, e.clientY); });
    });
    window.addEventListener('scroll', () => { if (ui.wrap.classList.contains('away') && !Tour.on()) goHome(); }, { passive: true });
    placeBubble();
    window.addEventListener('resize', () => { placeBubble(); if (!Tour.on()) goHome(); });
    paintMute();
    renderChips();
    renderKeys();
    renderChat();
    idleLoop();
  }
  function lookAt(x, y) {
    const g = ui.btn && ui.btn.querySelector('.ag-eyes'); if (!g) return;
    const r = g.getBoundingClientRect(); if (!r.width) return;
    const dx = Math.max(-1, Math.min(1, (x - (r.left + r.width / 2)) / 260));
    const dy = Math.max(-1, Math.min(1, (y - (r.top + r.height / 2)) / 260));
    g.style.transform = 'translate(' + (dx * 5).toFixed(1) + 'px,' + (dy * 3.5).toFixed(1) + 'px)';
  }
  // a little life when nothing happens: glance around, a small wave now and then
  function idleLoop() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!busyMood() && !document.hidden && !reduce() && ui.bubble.hidden) {
        const r = ui.btn.getBoundingClientRect();
        const pick = Math.random();
        if (pick < 0.45) lookAt(r.left - 300, r.top - 120 + Math.random() * 240);
        else if (pick < 0.7) lookAt(r.left + 40, r.top - 400);
        else if (pick < 0.85) react('wave', 1100);
        else react('think', 1500);
      }
      idleLoop();
    }, 4200 + Math.random() * 3800);
  }
  function paintMute() {
    const b = ui.wrap.querySelector('[data-a=mute]');
    b.textContent = muted ? 'اتكلم' : 'اسكت';
    b.title = muted ? 'رجّع الكلام التلقائي' : 'وقف الكلام التلقائي (هيفضل يتحرك)';
  }
  const MOODS = ['happy', 'proud', 'alert', 'think', 'shock', 'talk', 'wave'];
  let moodNow = '';
  function busyMood() { return !!moodNow && moodNow !== 'wave'; }
  function react(m, ms) {
    const w = ui.wrap; if (!w) return;
    MOODS.forEach((x) => w.classList.remove('r-' + x));
    void w.offsetWidth;
    w.classList.add('r-' + m); moodNow = m;
    clearTimeout(moodTimer);
    moodTimer = setTimeout(() => { w.classList.remove('r-' + m); moodNow = ''; }, ms || 2600);
  }

  // fly next to an element and point at it. Returns false when it stays home.
  function flyTo(el, force) {
    if (!el || reduce() || small() || ui.wrap.classList.contains('collapsed') || !ui.panel.hidden) return false;
    const r = el.getBoundingClientRect();
    if (r.bottom < 80 || r.top > window.innerHeight - 80) return false;
    const a = ui.actor;
    const prev = a.style.transform; a.style.transition = 'none'; a.style.transform = 'none';
    const h = a.getBoundingClientRect();
    a.style.transform = prev; void a.offsetWidth; a.style.transition = '';
    const hx = h.left + h.width / 2, hy = h.top + h.height / 2;
    const tx = Math.max(70, Math.min(window.innerWidth - 70, r.right - 36));
    const ty = Math.max(90, Math.min(window.innerHeight - 90, r.top - 30));
    const dx = tx - hx, dy = ty - hy;
    if (!force && Math.abs(dx) < 120 && Math.abs(dy) < 120) return false;
    ui.wrap.classList.add('away', 'flying');
    ui.wrap.classList.toggle('lean-l', dx < -40);
    ui.wrap.classList.toggle('b-right', tx < 360);
    ui.wrap.classList.toggle('b-below', ty < 240);
    a.style.transform = 'translate(' + Math.round(dx) + 'px,' + Math.round(dy) + 'px)';
    setTimeout(() => lookAt(r.left + r.width / 2, r.top + r.height / 2), 760);
    setTimeout(() => ui.wrap.classList.remove('flying', 'lean-l'), 750);
    return true;
  }
  function goHome() {
    clearTimeout(homeTimer);
    if (!ui.wrap.classList.contains('away')) return;
    ui.wrap.classList.add('flying');
    ui.actor.style.transform = '';
    ui.wrap.classList.remove('away', 'b-right', 'b-below');
    setTimeout(() => ui.wrap.classList.remove('flying'), 750);
  }

  function keyChips(keys, cls) { return (keys || []).map((k, i) => '<kbd class="ag-k ' + (cls || '') + '" style="--i:' + i + '">' + esc(k) + '</kbd>').join(''); }
  // the line appears a few letters at a time while the mouth moves
  function typeLine(el, text) {
    clearInterval(typeTimer);
    if (reduce() || !text) { el.textContent = text || ''; return; }
    let i = 0; el.textContent = '';
    ui.wrap.classList.add('talking');
    typeTimer = setInterval(() => {
      i += 2; el.textContent = text.slice(0, i);
      if (i >= text.length) { clearInterval(typeTimer); el.textContent = text; ui.wrap.classList.remove('talking'); }
    }, 28);
  }
  /* On phones the bubble must sit outside .ag-actor: the actor has will-change:transform,
     which pins any position:fixed child to the robot, so the full-width bubble slid off screen. */
  function placeBubble() {
    if (!ui.bubble) return;
    const host = small() ? ui.wrap : ui.actor;
    if (ui.bubble.parentNode !== host) host.insertBefore(ui.bubble, host.firstChild);
  }
  function armHide(ms) { clearTimeout(hideTimer); hideTimer = setTimeout(hideBubble, ms); }
  function say(ev, opts) {
    opts = opts || {};
    react(ev.mood, ev.mood === 'shock' || ev.mood === 'proud' ? 2800 : 2200);
    if (!ui.panel.hidden) { if (ui.wrap.querySelector('[data-p=feed]').hidden) ui.dot.hidden = false; return; }
    if (collapsed || (muted && !opts.force) || ((Tour.on() || JnyGuide.on()) && !opts.force)) { ui.dot.hidden = false; return; }
    current = ev; placeBubble();
    const hasJny = ev.p && ev.p.method && ev.p.seq != null;
    ui.bubble.className = 'ag-bubble t-' + ev.mood + (opts.sticky ? ' stay' : '');
    ui.bubble.innerHTML =
      (ev.keys && ev.keys.length ? '<div class="ag-kline">' + keyChips(ev.keys, 'sm') + '</div>' : '') +
      '<p class="ag-line" dir="auto"></p>' +
      (ev.text ? '<div class="ag-why"><p dir="auto">' + esc(ev.text) + '</p>' + (ev.extra ? '<p class="ag-extra" dir="auto"><b>معلومة زيادة:</b> ' + esc(ev.extra) + '</p>' : '') + '</div>' : '') +
      '<div class="ag-bact">' +
        (opts.actions != null ? opts.actions : ((ev.text ? '<button type="button" class="ag-why-btn" data-do="why">ليه؟</button>' : '') +
        (hasJny ? '<button type="button" data-do="jny">شوف الرحلة</button>' : '') +
        '<button type="button" data-do="ask">اسأل</button>')) +
      '</div>' +
      '<button type="button" class="ag-bx" data-do="x" aria-label="اقفل">×</button>';
    ui.bubble.hidden = false;
    ui.bubble.classList.remove('in'); void ui.bubble.offsetWidth; ui.bubble.classList.add('in');
    typeLine(ui.bubble.querySelector('.ag-line'), ev.short);
    const flown = ev.big && !opts.stay ? flyTo($('an-flow') || $('aegi-now')) : false;
    if (!flown && !opts.keepPos) goHome();
    if (opts.sticky) { clearTimeout(hideTimer); return; }
    armHide(ev.mood === 'alert' || ev.mood === 'shock' || ev.mood === 'proud' ? 7500 : 5200);
  }
  function hideBubble() {
    clearInterval(typeTimer); ui.wrap.classList.remove('talking');
    if (ui.bubble) ui.bubble.hidden = true;
    if (!Tour.on()) { clearTimeout(homeTimer); homeTimer = setTimeout(goHome, 250); }
  }
  function togglePanel(open) {
    const show = open == null ? ui.panel.hidden : open;
    if (show) { hideBubble(); goHome(); }
    ui.panel.hidden = !show;
    ui.wrap.classList.toggle('open', show);
    if (show) { ui.dot.hidden = true; checkAI(); react('happy', 900); setTimeout(() => { if (!ui.wrap.querySelector('[data-p=chat]').hidden) ui.input.focus(); }, 60); }
  }
  function panelTab(t) {
    ui.wrap.querySelectorAll('.ag-tabs [data-t]').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === t ? 'true' : 'false'));
    ui.wrap.querySelectorAll('[data-p]').forEach((p) => { p.hidden = p.dataset.p !== t; });
    if (t === 'feed') { ui.count.hidden = true; unread = 0; }
    if (t === 'chat') setTimeout(() => ui.input.focus(), 30);
  }
  let unread = 0;
  const hhmm = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function renderFeed() {
    if (!ui.feed) return;
    if (ui.wrap.querySelector('[data-p=feed]').hidden) { unread++; ui.count.textContent = unread; ui.count.hidden = false; }
    ui.feed.innerHTML = feed.length ? feed.map((ev, i) =>
      '<article class="ag-fi t-' + ev.mood + '"><button type="button" class="ag-fh" data-i="' + i + '" data-do="open"><span class="ag-fdot"></span><b dir="auto">' + esc(ev.short) + '</b><time>' + hhmm(ev.at) + '</time></button>' +
      '<div class="ag-fx">' + (ev.keys && ev.keys.length ? '<div class="ag-kline">' + keyChips(ev.keys, 'sm') + '</div>' : '') + '<p dir="auto">' + esc(ev.text) + '</p>' +
      '<div class="ag-fa">' + (ev.p && ev.p.method && ev.p.seq != null ? '<button type="button" data-i="' + i + '" data-do="jny">شوف الرحلة</button>' : '') + '<button type="button" data-i="' + i + '" data-do="ask">اسأل</button></div></div></article>').join('')
      : '<p class="ag-empty">لسه محصلش حاجة. ابعت رسالة من الكيت وهكتبلك هنا كل خطوة.</p>';
  }

  const KEYDOC = {
    '1': 'رقم. بعد # بيبقى #1* يعني CH 115.', '2': 'رقم. بعد # بيبقى #2* يعني CH 06.',
    '3': 'رقم. بعد # بيبقى #3* يعني burst من 20 باكيت.', '4': 'رقم. بعد # بيبقى #4* يعني اختبار replay.',
    '5': 'رقم في الرسالة.', '6': 'رقم في الرسالة.', '7': 'رقم في الرسالة.', '8': 'رقم في الرسالة.',
    '9': 'رقم. بعد # بيبقى #9* يعني بداية جديدة (epoch).', '0': 'رقم. بعد # بيبقى #0* يعني شاشة المعلومات.',
    'A': 'بيمسح الشاشة.', 'B': 'بيغيّر طريقة التشفير للي بعدها.',
    'C': 'بيبعت وهو بيقلب bit في الهوا (اختبار تلاعب).', 'D': 'بيمسح آخر حرف.',
    '*': 'إرسال.', '#': 'بيمسح اللي مكتوب ويبدأ كود، زي #13* أو #4*.'
  };
  const PAD = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '*', '0', '#', 'D'];
  function renderKeys() {
    ui.keys.innerHTML = '<p class="ag-note">دوس على أي زرار وأنا أقولك بيعمل إيه.</p><div class="ag-pad">' +
      PAD.map((k) => '<button type="button" class="ag-pk' + (/[A-D]/.test(k) ? ' fn' : '') + '" data-key="' + esc(k) + '">' + esc(k) + '</button>').join('') +
      '</div><p class="ag-keydoc" id="ag-keydoc" aria-live="polite"></p>' +
      '<div class="ag-combos"><b>أهم الأكواد</b>' + [['#13*', 'AES-CCM'], ['C', 'تلاعب'], ['#4*', 'replay'], ['#2*', 'CH 06'], ['#3*', 'burst'], ['#9*', 'بداية جديدة']].map((r) => '<span><kbd class="ag-k sm">' + r[0] + '</kbd>' + r[1] + '</span>').join('') + '</div>';
    ui.keys.addEventListener('click', (e) => {
      const b = e.target.closest('[data-key]'); if (!b) return;
      ui.keys.querySelectorAll('.ag-pk').forEach((x) => x.classList.toggle('lit', x === b));
      $('ag-keydoc').textContent = KEYDOC[b.dataset.key];
      react('talk', 1000);
    });
  }

  /* =========================================================
     3b. Practice keypad on the site: works like the kit, * is Enter.
         Aegi stays quiet while you type; after 2 s on an unfinished code it says where you stopped.
         It only explains: the site can't send anything to the boards.
     ========================================================= */
  const CODES = {
    '#0': 'الكيت هيعرض شاشة المعلومات 6 ثواني.',
    '#1': 'الكيت هيحوّل على قناة 115.',
    '#2': 'الكيت هيحوّل على قناة 06.',
    '#3': 'الكيت هيبعت burst من 20 باكيت ورا بعض.',
    '#4': 'الكيت هيبعت باكيت قديمة تاني عشان يجرّب الـ replay، وNode B المفروض ترفضها.',
    '#9': 'الكيت هيصفّر العدادات ويبدأ مفتاح جلسة جديد (epoch).',
    '#10': 'طريقة التشفير هتبقى NONE، يعني الرسايل اللي بعدها من غير تشفير.',
    '#11': 'طريقة التشفير هتبقى XTEA للرسايل اللي بعدها.',
    '#12': 'طريقة التشفير هتبقى AES-CTR للرسايل اللي بعدها.',
    '#13': 'طريقة التشفير هتبقى AES-CCM للرسايل اللي بعدها، ودي الأقوى لأنها بتكشف التلاعب.'
  };
  const SUG = {
    '#': [['#1*', 'قناة 115'], ['#2*', 'قناة 06'], ['#3*', 'burst'], ['#4*', 'replay'], ['#9*', 'بداية جديدة'], ['#0*', 'معلومات'], ['#1', 'اختار تشفير #10 لـ #13']],
    '#1': [['#10*', 'NONE'], ['#11*', 'XTEA'], ['#12*', 'AES-CTR'], ['#13*', 'AES-CCM'], ['#1*', 'قناة 115']]
  };
  const Pad = (function () {
    let buf = '', idle = null;
    const MAX = 16;
    function draw() {
      const el = $('an-buf'); if (el) el.textContent = buf;
      const lcd = $('an-lcd'); if (lcd) lcd.classList.toggle('empty', !buf);
    }
    function sug(list) {
      const el = $('an-sug'); if (!el) return;
      el.hidden = !list || !list.length;
      el.innerHTML = (list || []).map((x) => '<button type="button" class="an-sb" data-code="' + esc(x[0]) + '"><kbd>' + esc(x[0]) + '</kbd>' + esc(x[1]) + '</button>').join('');
    }
    function wait() { clearTimeout(idle); idle = buf ? setTimeout(stuck, 2000) : null; }
    // 2 s without a key and nothing entered yet
    function stuck() {
      if (!buf) return;
      if (buf === '#') { Now.say('بدأت أمر بـ # ولسه مكملتوش. كمّل برقم وبعدين *:'); sug(SUG['#']); }
      else if (buf === '#1') { Now.say('شكلك بتختار طريقة تشفير. كمّل رقم من 0 لـ 3، أو * لوحدها تحوّل على قناة 115:'); sug(SUG['#1']); }
      else if (CODES[buf]) { Now.say(buf + ' جاهز، دوس * عشان يتنفذ. ' + CODES[buf]); sug([[buf + '*', 'نفّذ']]); }
      else if (buf[0] === '#') {
        const near = buf.length > 2 && buf.startsWith('#1') ? SUG['#1'] : SUG['#'];
        Now.say(buf + ' مش كود معروف، والكيت هيكتب Invalid Code. امسح بـ D أو ابدأ تاني بـ #. ممكن تقصد:'); sug(near);
      } else { Now.say('كتبت ' + buf + '. دوس * عشان تتبعت متشفرة، أو C عشان تتبعت وفيها bit متقلب.'); sug(null); }
      react('think', 1200);
    }
    function enter() {
      clearTimeout(idle); sug(null);
      const code = buf; buf = ''; draw();
      if (!code) Now.say('مفيش حاجة مكتوبة، والكيت هيكتب Empty.');
      else if (CODES[code]) Now.say(code + '* على الكيت: ' + CODES[code]);
      else if (code[0] === '#') { Now.say(code + ' مش كود معروف، والكيت هيكتب Invalid Code. الأكواد اللي شغالة:'); sug(SUG['#']); }
      else Now.say('الكيت هيشفّر ' + code + ' بطريقة التشفير الحالية ويبعتها لـ Node B.');
      react(code && (CODES[code] || code[0] !== '#') ? 'happy' : 'think', 1000);
    }
    function press(k) {
      if (k === '*') return enter();
      sug(null);
      if (k === '#') buf = '#';
      else if (k === 'D') buf = buf.slice(0, -1);
      else if (k === 'A') { buf = ''; Now.say('الشاشة اتمسحت.'); }
      else if (k === 'B') { Now.say('B بتغيّر طريقة التشفير على الكيت للي بعدها: NONE ثم XTEA ثم AES-CTR ثم AES-CCM.'); }
      else if (k === 'C') { Now.say('C بتبعت اللي مكتوب وهي بتقلب bit في الهوا، عشان تشوف مين يكشف التلاعب.'); buf = ''; }
      else if (buf.length < MAX) buf += k;
      draw(); wait();
    }
    function run(code) { buf = code.replace(/\*$/, ''); draw(); if (/\*$/.test(code)) enter(); else { clearTimeout(idle); stuck(); } }
    return { press: press, run: run };
  })();

  /* =========================================================
     4. "Now" strip on the Live page: pressed keys + packet hopping station by station
     ========================================================= */
  const Now = (function () {
    const ST = [['A', 'Node A'], ['air', 'الهوا'], ['B', 'Node B'], ['fb', 'Firebase'], ['web', 'الموقع']];
    let ev = null, timers = [];
    function build() {
      const live = $('tab-live'); if (!live || $('aegi-now')) return;
      const box = document.createElement('section');
      box.className = 'panel aegi-now noprint'; box.id = 'aegi-now';
      box.innerHTML =
        '<div class="an-kit"><span class="an-cap">جرّب هنا زي الكيت، و* هي Enter</span>' +
          '<div class="an-keys" id="an-keys">' + keyChips(['*'], 'ghost') + '</div>' +
          '<div class="an-lcd" id="an-lcd" dir="ltr" aria-live="polite"><span id="an-buf"></span><i class="an-cur"></i></div>' +
          '<div class="an-pad" id="an-pad">' + PAD.map((k) => '<button type="button" class="an-pk' + (/[A-D]/.test(k) ? ' fn' : '') + '" data-key="' + esc(k) + '" aria-label="زرار ' + esc(k) + '">' + esc(k) + '</button>').join('') + '</div></div>' +
        '<div class="an-flow" id="an-flow" aria-hidden="true"><div class="an-rail"><i class="an-fill"></i></div>' +
          ST.map((s, i) => '<div class="an-st" data-s="' + s[0] + '" style="--n:' + i + '"><span class="an-node"></span><b>' + s[1] + '</b><small></small></div>').join('') +
          '<span class="an-pkt"></span></div>' +
        '<div class="an-say"><p class="an-line" id="an-line" dir="auto">اكتب رقم على الكيت ودوس *، وهتشوف رحلته هنا.</p>' +
          '<div class="an-prog" id="an-prog" hidden><i></i><span></span></div>' +
          '<div class="an-sug" id="an-sug" hidden></div>' +
          '<div class="an-act"><button type="button" class="an-b pri" id="an-jny" disabled>شوف الرحلة</button><button type="button" class="an-b" id="an-ask">اسأل Aegi</button></div></div>';
      const alertbar = $('alert');
      live.insertBefore(box, alertbar ? alertbar.nextSibling : live.firstChild);
      $('an-jny').addEventListener('click', () => { if (ev && ev.p) openJourney(ev.p); });
      $('an-ask').addEventListener('click', () => { if (ev && ev.p) ask('اشرحلي: ' + ev.short, ev); else togglePanel(true); });
      $('an-pad').addEventListener('click', (e) => {
        const b = e.target.closest('[data-key]'); if (!b) return;
        b.classList.remove('tap'); void b.offsetWidth; b.classList.add('tap');
        Pad.press(b.dataset.key);
      });
      $('an-sug').addEventListener('click', (e) => {
        const b = e.target.closest('[data-code]'); if (!b) return;
        Pad.run(b.dataset.code);
      });
    }
    function sayLine(t) {
      const line = $('an-line'); if (!line) return;
      line.textContent = t;
      line.classList.remove('in'); void line.offsetWidth; line.classList.add('in');
    }
    function lightPad(keys) {
      const pad = $('an-pad'); if (!pad) return;
      const btns = [...pad.querySelectorAll('.an-pk')];
      btns.forEach((x) => { x.classList.remove('hit', 'sel'); x.style.removeProperty('--i'); });
      void pad.offsetWidth;
      (keys || []).forEach((k, i) => { const b = btns.find((x) => x.dataset.key === k); if (b) { b.style.setProperty('--i', i); b.classList.add('hit'); } });
    }
    function caps(p, s) {
      const st = p.status, rej = !!REJECT[st];
      if (s === 'A') return p.method || '';
      if (s === 'air') return p.mode === 'tamper' ? 'bit اتقلب' : st === 'TIMEOUT' ? 'ضاعت' : f1(p.air_ms) + ' ms' + ((+p.retries || 0) ? ' · ' + p.retries + ' إعادة' : '');
      if (s === 'B') return st === 'TIMEOUT' ? 'مفيش رد' : rej ? 'رفضت' : 'قبلت';
      if (s === 'fb') return 'اتسجلت';
      return 'اترسمت';
    }
    function show(e) {
      const box = $('aegi-now'); if (!box) return;
      ev = e;
      timers.forEach(clearTimeout); timers = [];
      $('an-keys').innerHTML = e.keys && e.keys.length ? keyChips(e.keys, 'press') : keyChips(['*'], 'ghost');
      lightPad(e.keys);
      const line = $('an-line'); line.textContent = e.short;
      line.classList.remove('in'); void line.offsetWidth; line.classList.add('in');
      $('an-jny').disabled = !(e.p && e.p.method && e.p.seq != null);
      box.className = 'panel aegi-now noprint t-' + e.mood;
      if (e.progress) progress(e.progress); else $('an-prog').hidden = true;
      if (e.p && e.p.method) travel(e.p, e.flow || 'ok'); else reset();
    }
    function reset() {
      const f = $('an-flow');
      f.querySelectorAll('.an-st').forEach((s) => { s.className = 'an-st'; s.querySelector('small').textContent = ''; });
      f.className = 'an-flow snap'; f.style.setProperty('--at', '0');
    }
    function travel(p, flow) {
      const f = $('an-flow'); reset(); void f.offsetWidth; f.classList.remove('snap');
      const sts = [...f.querySelectorAll('.an-st')];
      const stopAt = flow === 'lost' ? 1 : 4;
      const step = reduce() ? 0 : 420;
      f.classList.add('go', 'fl-' + flow);
      sts.forEach((s, i) => {
        timers.push(setTimeout(() => {
          if (i > stopAt) { s.classList.add('off'); return; }
          f.style.setProperty('--at', String(i));
          let c = ['ok'];
          if (i === 1 && (flow === 'flip' || flow === 'altered' || flow === 'replay')) c = ['warn'];
          if (i === 1 && flow === 'lost') c = ['bad'];
          if (i === 2 && flow === 'reject') c = ['bad', 'shield'];
          if (i === 2 && flow === 'altered') c = ['warn'];
          s.classList.add('on', ...c);
          s.querySelector('small').textContent = caps(p, s.dataset.s);
          if (i === 1 && (flow === 'flip' || flow === 'altered')) f.classList.add('flipped');
          if (i === 2 && flow === 'reject') f.classList.add('blocked');
          if (i === stopAt) f.classList.add('done');
        }, i * step));
      });
    }
    function progress(pr) {
      const el = $('an-prog'); if (!el || !pr) return;
      el.hidden = false;
      el.querySelector('i').style.width = Math.round(100 * pr[0] / pr[1]) + '%';
      el.querySelector('span').textContent = pr[0] + ' / ' + pr[1];
    }
    function blip() {
      const f = $('an-flow'); if (!f) return;
      f.classList.remove('blip'); void f.offsetWidth; f.classList.add('blip');
    }
    return { build: build, show: show, progress: progress, blip: blip, say: sayLine };
  })();

  function openJourney(p) {
    if (!window.Journey || !p) return;
    window.Journey.open(p);
    const t = $('t-jny'); if (t) t.click();
    togglePanel(false); hideBubble();
    window.scrollTo({ top: 0, behavior: reduce() ? 'auto' : 'smooth' });
  }

  /* =========================================================
     5. Fewer clicks: keys 1-4 for tabs, alerts that stay
     ========================================================= */
  function wireShortcuts() {
    const tabs = ['t-live', 't-ana', 't-rep', 't-jny'];
    tabs.forEach((id, i) => { const b = $(id); if (b && !b.querySelector('.ag-kbd')) b.insertAdjacentHTML('beforeend', '<kbd class="ag-kbd" aria-hidden="true">' + (i + 1) + '</kbd>'); });
    document.addEventListener('keydown', (e) => {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag) || e.ctrlKey || e.metaKey || e.altKey || Tour.on()) return;
      if (/^[1-4]$/.test(e.key)) { const b = $(tabs[+e.key - 1]); if (b) { b.click(); e.preventDefault(); } }
      if (e.key === '/' || e.key === '?') { togglePanel(true); panelTab('chat'); e.preventDefault(); }
    });
  }
  function wireAlert() {
    const a = $('alert'); if (!a) return;
    let dismissed = false;
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'btn small ag-alertx'; x.textContent = 'فهمت';
    x.addEventListener('click', () => { dismissed = true; a.hidden = true; });
    a.appendChild(x);
    const why = document.createElement('button');
    why.type = 'button'; why.className = 'btn small ag-alertwhy'; why.textContent = 'يعني إيه؟';
    why.addEventListener('click', () => { ask('يعني إيه الإنذار ده: ' + ($('alert-t').textContent || '') + '؟', feed[0]); });
    a.insertBefore(why, x);
    new MutationObserver(() => {
      if (!a.hidden) return;
      const rows = $('logbody') ? $('logbody').children.length : 0;
      if (!dismissed && rows) a.hidden = false;
    }).observe(a, { attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(() => { if (!a.hidden) dismissed = false; }).observe($('alert-t'), { childList: true, characterData: true, subtree: true });
  }
  function watchLog() {
    const tb = $('logbody'); if (!tb) return;
    new MutationObserver((list) => {
      list.forEach((m) => m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1 || n.tagName !== 'TR') return;
        const p = takePending(n);
        if (p) onPacket(p);
      }));
      if (!tb.children.length) { seen.length = 0; last = { method: null, ch: null, epoch: null }; burst = null; pending.length = 0; held.length = 0; }
    }).observe(tb, { childList: true });
  }

  /* =========================================================
     6. Chat: AI when the server has a key, built-in answers otherwise
     ========================================================= */
  // the chat lives only until the page is refreshed
  const chat = [];
  try { sessionStorage.removeItem('aegi-chat'); } catch (e) {}
  const saveChat = () => { if (chat.length > 30) chat.splice(0, chat.length - 30); };
  const CHIPS = ['اشرحلي آخر باكيت', 'يعني إيه AES-CCM؟', 'إيه هو replay؟', 'ليه CH 06 أبطأ؟', 'الفرق بين CTR وCCM'];
  function renderChips() { ui.chips.innerHTML = CHIPS.map((c) => '<button type="button">' + esc(c) + '</button>').join(''); }
  function fmt(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\n/g, '<br>'); }
  function renderChat() {
    if (!chat.length) { ui.msgs.innerHTML = '<div class="ag-m bot"><p>أهلا! اسألني عن أي حاجة في الكيت أو التشفير، وهشرحها بسهولة.</p></div>'; return; }
    ui.msgs.innerHTML = chat.map((m) => '<div class="ag-m ' + (m.role === 'user' ? 'me' : 'bot') + '"><p dir="auto">' + fmt(m.content) + '</p>' + (m.src === 'local' ? '<span class="ag-src">شرح جاهز</span>' : '') + '</div>').join('');
    ui.msgs.scrollTop = ui.msgs.scrollHeight;
  }
  function eventContext(focus) {
    const lines = feed.slice(0, 6).map((ev) => '- ' + ev.short + ': ' + ev.text);
    const p = (focus && focus.p) || (feed[0] && feed[0].p);
    let pk = '';
    if (p && p.method) pk = 'Focused packet: dir ' + p.dir + ', method ' + p.method + ', channel ' + p.channel + ', seq ' + p.seq + ', epoch ' + (p.epoch || 0) + ', msg "' + p.msg + '", hex ' + (p.hex || '') + ', enc_ms ' + p.enc_ms + ', air_ms ' + p.air_ms + ', retries ' + p.retries + ', status ' + p.status + (p.mode ? ', mode ' + p.mode : '') + (p.demo ? ' (demo data, not measured)' : '') + '.';
    return (pk + '\nRecent events on the site (newest first):\n' + lines.join('\n')).slice(0, 1800);
  }
  async function checkAI() {
    if (aiState !== 'unknown') return;
    aiState = 'checking';
    try {
      const r = await fetch(API, { method: 'GET', cache: 'no-store' });
      const j = r.ok ? await r.json() : null;
      aiState = j && j.ai ? 'on' : 'off';
    } catch (e) { aiState = 'off'; }
    paintAI();
  }
  function paintAI() {
    if (!ui.ai) return;
    ui.ai.textContent = aiState === 'on' ? 'متصل بالذكاء الاصطناعي' : 'شرح جاهز';
    ui.wrap.classList.toggle('ai-on', aiState === 'on');
  }
  // Questions about what just happened on the page are answered from the live feed.
  function liveAnswer(qq, focus) {
    if (/(آخر|اخر|الباكيت دي|اللي حصل|اشرحلي:|اشرحلي أكتر:|الإنذار|الانذار)/.test(qq) && (focus || feed[0])) {
      const ev = focus || feed[0];
      const M = (ev.p && K().METHOD[ev.p.method]) || {};
      return '**' + ev.short + '**\n' + ev.text + (M.why ? '\n\n' + M.why : '');
    }
    return null;
  }
  // Used when the AI is off or fails: the closest ready answer, even a loose one.
  function localAnswer(qq, hit) {
    if (hit && hit.score >= BK().LOOSE) return hit.answer;
    const a = K().answer(qq);
    if (a) return a;
    return 'السؤال ده محتاج الذكاء الاصطناعي، وهو مش متوصل دلوقتي. أقدر أشرحلك: الطرق الأربعة، التلاعب بـ C، الـ replay، القنوات، الإعادات، الـ burst.';
  }
  const aiCache = new Map(); // answers from the AI in this visit, so a repeated question is instant
  const cacheKey = (q) => (BK() ? BK().tokens(q).join(' ') : String(q).trim().toLowerCase());
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));

  // Asks the AI and shows its words as they arrive. Returns the full text, or null.
  async function askAI(focus, onText, over) {
    const ctrl = new AbortController();
    let got = '', firstSeen = false;
    const firstTimer = setTimeout(() => { if (!firstSeen) ctrl.abort(); }, 12000);
    const allTimer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
        body: JSON.stringify({ stream: true, messages: over ? over.messages : chat.slice(-6).map((m) => ({ role: m.role, content: m.content })), context: over ? over.context : focus ? eventContext(focus) : eventContext(null).slice(0, 700) }) });
      if (!r.ok) {
        if (r.status === 503) { aiState = 'off'; paintAI(); }
        return null;
      }
      if (/json/.test(r.headers.get('content-type') || '')) {
        const j = await r.json().catch(() => ({}));
        return j.reply || null;
      }
      if (!r.body || !r.body.getReader) { got = await r.text(); return got.trim() || null; }
      const reader = r.body.getReader(), dec = new TextDecoder();
      for (;;) {
        const step = await reader.read();
        if (step.done) break;
        firstSeen = true;
        got += dec.decode(step.value, { stream: true });
        onText(got);
      }
      return got.trim() || null;
    } catch (e) {
      return got.trim() || null; // keep what already arrived
    } finally {
      clearTimeout(firstTimer); clearTimeout(allTimer);
    }
  }

  let busy = false;
  async function ask(text, focus) {
    const qq = String(text || '').trim();
    if (!qq || busy) return;
    if (ui.panel.hidden) togglePanel(true);
    panelTab('chat');
    ui.input.value = '';
    const prev = chat[chat.length - 1];
    chat.push({ role: 'user', content: qq }); renderChat(); saveChat();
    busy = true; ui.wrap.classList.add('busy'); react('think', 8000);
    ui.msgs.insertAdjacentHTML('beforeend', '<div class="ag-m bot typing" id="ag-typing"><p><i></i><i></i><i></i></p></div>');
    ui.msgs.scrollTop = ui.msgs.scrollHeight;
    let reply = liveAnswer(qq, focus), src = 'local';
    // A short "yes" or "no" right after the AI asked something goes back to the AI, not to the bank.
    const followUp = prev && prev.src === 'ai' && /[؟?]\s*$/.test(prev.content) && qq.split(/\s+/).length <= 3;
    const hit = !reply && BK() ? BK().find(qq) : null;
    if (!reply && hit && hit.score >= BK().SURE && !followUp) reply = hit.answer;
    const key = !focus && !followUp ? cacheKey(qq) : '';
    if (!reply && key && aiCache.has(key)) { reply = aiCache.get(key); src = 'ai'; }
    if (reply) {
      await pause(250); // just long enough to see the robot "think"
    } else {
      if (aiState === 'unknown' || aiState === 'checking') await checkAI();
      if (aiState === 'on') {
        let live = null;
        reply = await askAI(focus, (t) => {
          if (!live) {
            const ty = $('ag-typing'); if (ty) ty.remove();
            ui.msgs.insertAdjacentHTML('beforeend', '<div class="ag-m bot" id="ag-live"><p dir="auto"></p></div>');
            live = $('ag-live').firstChild;
            react('talk', 6000);
          }
          live.innerHTML = fmt(t);
          ui.msgs.scrollTop = ui.msgs.scrollHeight;
        });
        const lv = $('ag-live'); if (lv) lv.remove();
        if (reply) { src = 'ai'; if (key) aiCache.set(key, reply); }
      }
      if (!reply) { reply = localAnswer(qq, hit); src = 'local'; }
    }
    const t = $('ag-typing'); if (t) t.remove();
    chat.push({ role: 'assistant', content: reply, src: src }); renderChat(); saveChat();
    busy = false; ui.wrap.classList.remove('busy'); react('happy', 1200);
  }

  /* =========================================================
     7. Tour: the robot flies to each part and talks there
     ========================================================= */
  const Tour = (function () {
    const STEPS = [
      { sel: '#aegi-now', t: 'هنا هتشوف كل زرار تدوسه، والباكيت وهي ماشية لحد الموقع.' },
      { sel: '.tabs', t: 'الصفحات. دوس 1 أو 2 أو 3 أو 4 من الكيبورد بدل الماوس.' },
      { sel: '#c-ch', up: '.card', t: 'القناة. #1* لـ CH 115 و #2* لـ CH 06.' },
      { sel: '#c-mode', up: '.card', t: 'طريقة التشفير. B بيغيّرها، و #13* يختار AES-CCM.' },
      { sel: '#c-sys', up: '.card', t: 'حالة النظام. لو باكيت اترفضت هتقلب Under attack.' },
      { sel: '#stage', up: '.panel', t: 'الصواريخ بتشيل الرسالة. الصاروخ اللي بيتضرب يعني إعادة.' },
      { sel: '#logwrap', up: '.panel', t: 'كل باكيت في سطر. Steps بيفتح رحلتها بالأرقام.' },
      { sel: '.ag-btn', t: 'وأنا هنا في الركن. دوس عليّ في أي وقت تسألني.', home: true }
    ];
    let i = 0, layer = null, active = false, showTimer = 0;
    function el(s) { let e = document.querySelector(s.sel); if (e && s.up) e = e.closest(s.up) || e; return e; }
    function start() {
      const live = $('t-live'); if (live) live.click();
      i = 0; active = true;
      if (!layer) {
        layer = document.createElement('div');
        layer.className = 'ag-tour noprint';
        layer.innerHTML = '<div class="ag-spot"></div>';
        document.body.appendChild(layer);
        layer.addEventListener('click', () => go('next'));
        document.addEventListener('keydown', (e) => { if (!active) return; if (e.key === 'Escape') go('end'); if (e.key === 'ArrowLeft') go('next'); if (e.key === 'ArrowRight') go('back'); });
        window.addEventListener('resize', () => { if (active) place(); });
        window.addEventListener('scroll', () => { if (active) place(); }, { passive: true });
      }
      layer.hidden = false; ui.wrap.classList.add('touring');
      show();
    }
    function go(g) {
      if (!active) return;
      if (g === 'end') { active = false; clearTimeout(showTimer); layer.hidden = true; ui.wrap.classList.remove('touring'); store.set('toured', true); hideBubble(); react('happy', 1400); return; }
      if (g === 'next') { if (i >= STEPS.length - 1) return go('end'); i++; }
      if (g === 'back') i = Math.max(0, i - 1);
      show();
    }
    function show() {
      const s = STEPS[i], e = el(s);
      clearTimeout(showTimer);
      ui.bubble.hidden = true;
      if (e && !s.home) e.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'center' });
      place();
      showTimer = setTimeout(() => {
        place();
        if (s.home) goHome(); else if (!flyTo(e, true)) goHome();
        const lastStep = i === STEPS.length - 1;
        say({ mood: i === 0 ? 'happy' : 'talk', short: s.t, keys: [] }, { force: true, sticky: true, stay: true, keepPos: true,
          actions: '<span class="ag-tn">' + (i + 1) + ' / ' + STEPS.length + '</span>' +
            (i ? '<button type="button" data-tg="back">رجوع</button>' : '<button type="button" data-tg="end">مش دلوقتي</button>') +
            '<button type="button" class="pri" data-tg="next">' + (lastStep ? 'يلا نبدأ' : 'التالي') + '</button>' });
        const x = ui.bubble.querySelector('.ag-bx'); x.removeAttribute('data-do'); x.setAttribute('data-tg', 'end');
        ui.bubble.querySelectorAll('[data-tg]').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); go(b.dataset.tg); }));
        const nx = ui.bubble.querySelector('[data-tg=next]'); if (nx) nx.focus({ preventScroll: true });
      }, reduce() ? 0 : 480);
    }
    function place() {
      const e = el(STEPS[i]), spot = layer.querySelector('.ag-spot');
      if (!e) { spot.style.opacity = 0; return; }
      const r = e.getBoundingClientRect(), pad = 8;
      Object.assign(spot.style, { opacity: 1, left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
    }
    return { start: start, on: () => active };
  })();


  /* =========================================================
     7b. Packet Journey: at each step pick "Aegi explains" or "just read"
     ========================================================= */
  const JnyGuide = (function () {
    let mode = store.get('jnyMode', 'read'), lastKey = '', root = null;
    const vis = () => { const t = $('tab-jny'); return !!(t && !t.hidden); };
    // one short spoken line per step, picked from the step's title and colour
    function line(title, bad, token, en) {
      const t = title.replace(/^[\dab]+\s*·\s*/, '');
      const tok = (token || '').trim();
      if (/keypad/.test(t)) return { s: 'بتكتب الرسالة، والبوردة بتحوّل كل حرف لرقم', m: 'talk' };
      if (/sequence/.test(t)) return { s: 'بنحط رقم تسلسل على الباكيت، زي رقم الفاتورة', m: 'talk' };
      if (/skipped/.test(t)) return { s: 'مفيش تشفير، الرسالة طالعة مكشوفة لأي حد', m: 'alert' };
      if (/XTEA/.test(t)) return { s: 'XTEA بيخلط الرسالة مع المفتاح 32 لفة', m: 'think' };
      if (/Encrypt/.test(t)) return { s: 'كل بايت بيتقفل بـ XOR مع شريط عشوائي', m: 'think' };
      if (/Seal/.test(t)) return /\btag\b/.test(en) ? { s: 'بنختم الباكيت بختم محدش يعرف يزوّره', m: 'proud' } : { s: 'بنضيف CRC عشان نعرف لو الراديو بوّظ حاجة', m: 'talk' };
      if (/Fly over/.test(t)) return { s: 'الباكيت طايرة في الهوا ومستنية ACK', m: 'happy' };
      if (/Lost/.test(t)) return { s: 'ضاعت في الهوا! المرسل بيبعتها تاني', m: 'shock' };
      if (/flips a bit/.test(t)) return { s: 'حد قلب bit واحد في الهوا!', m: 'shock' };
      if (/old packet/.test(t)) return { s: 'حد بيعيد باكيت قديمة اتسجلت قبل كده!', m: 'alert' };
      if (/CRC/.test(t)) return { s: 'Node B بيتأكد إن الراديو مبوّظش حاجة', m: 'talk' };
      if (/Replay guard/.test(t)) return bad ? { s: 'رقمها قديم، يبقى اترفضت!', m: 'proud' } : { s: 'رقمها جديد، يبقى تعدّي', m: 'happy' };
      if (/Decrypt/.test(t)) {
        if (/BAD_TAG/.test(tok)) return { s: 'الختم مش مطابق، فالباكيت اترمت!', m: 'proud' };
        if (bad) return { s: 'اتفكت غلط ومحدش اشتكى!', m: 'shock' };
        return { s: 'Node B فك الرسالة: "' + tok + '"', m: 'happy' };
      }
      if (/Firebase/.test(t)) return { s: 'Node B بيبعت النتيجة لـ Firebase', m: 'talk' };
      if (/website/.test(t)) return bad ? { s: 'وصلت السايت، وفي حاجة غلط', m: 'alert' } : { s: 'وصلت السايت كصف جديد في الجدول', m: 'happy' };
      return { s: t, m: 'talk' };
    }
    function control() {
      const card = root.querySelector('.jcard'); if (!card || card.querySelector('.ag-jmode')) return;
      card.insertAdjacentHTML('afterbegin', '<div class="ag-jmode" role="group" aria-label="طريقة الشرح">' +
        '<button type="button" data-jm="read" aria-pressed="' + (mode === 'read') + '">اقرا المكتوب</button>' +
        '<button type="button" data-jm="aegi" aria-pressed="' + (mode === 'aegi') + '"><span class="ag-jface" aria-hidden="true"></span>Aegi يشرحها</button></div>');
      if (mode === 'aegi') card.insertAdjacentHTML('beforeend', '<button type="button" class="ag-jshow" data-jm="show">اعرض الكلام المكتوب</button>');
    }
    function explain(force) {
      if (mode !== 'aegi' || !vis()) return;
      const card = root.querySelector('.jcard'); if (!card) return;
      const title = (card.querySelector('.jt') || {}).textContent || '';
      const ar = (card.querySelector('.jar') || {}).textContent || '';
      const tokEl = root.querySelector('.jtok .jchip'), token = tokEl ? tokEl.textContent : '';
      const key = title + '|' + token + '|' + ar.length;
      if (!force && key === lastKey) return;
      lastKey = key;
      const en = (card.querySelector('p:not(.jar)') || {}).textContent || '';
      const L = line(title, card.classList.contains('bad'), token, en);
      const n = title.match(/^(\d+)/), last = !root.querySelector('.jnav .jstep.cur ~ .jstep');
      const hasDeep = !!deepPanel();
      const ev = { mood: L.m, short: L.s, text: hasDeep ? '' : ar, keys: [], topic: 'general' };
      const target = root.querySelector('.jtok') || root.querySelector('.jnode.active, .jnode.bad');
      flyTo(target, true);
      say(ev, { force: true, sticky: !hasDeep, keepPos: true,
        actions: (last ? '' : '<button type="button" class="pri" data-do="jnext">الخطوة الجاية</button>') +
          '<button type="button" data-do="jread">هقرا بنفسي</button>' +
          (n ? '<span class="ag-tn">' + n[1] + ' / ' + root.querySelectorAll('.jnav .jstep').length + '</span>' : '') });
    }

    /* Deeper notes and questions for the step on screen. They live in the step's card,
       stay while you ask, and each step keeps its own questions until the page is refreshed. */
    const threads = new Map();
    let qBusy = false, lastMsg = '';
    function state() {
      const card = root.querySelector('.jcard');
      const g = (k) => { const b = root.querySelector('[data-g=' + k + '][aria-pressed=true]'); return b ? b.dataset.k : ''; };
      const tokEl = root.querySelector('.jtok .jchip');
      return { card: card, title: card ? ((card.querySelector('.jt') || {}).textContent || '') : '', ci: g('ci') || 'CCM', sc: g('sc') || 'normal',
        token: tokEl ? tokEl.textContent : '', en: card ? ((card.querySelector('p:not(.jar)') || {}).textContent || '') : '',
        ar: card ? ((card.querySelector('.jar') || {}).textContent || '') : '' };
    }
    const stepKey = (c) => c.ci + '|' + c.sc + '|' + c.title;
    function airOf(en) { const m = en.match(/air_ms (?:grew to )?([\d.]+)/); return m ? m[1] : ''; }
    function deepPanel() {
      if (mode !== 'aegi' || !vis() || !window.AegiJny) return null;
      const c = state(); if (!c.card) return null;
      const have = root.querySelector('.ag-jdeep');
      if (have && have.dataset.key === stepKey(c)) return have;
      if (have) have.remove();
      const mt = /^1 · /.test(c.title) ? c.token : ((c.token.match(/^seq \d+ · (.+)$/) || [])[1] || '');
      if (/^[\x20-\x7E]{1,8}$/.test(mt)) lastMsg = mt;
      const d = window.AegiJny.deep(c.title, { ci: c.ci, sc: c.sc, msgLen: lastMsg.length, air: airOf(c.en) });
      if (!d) return null;
      const box = document.createElement('section');
      box.className = 'ag-jdeep'; box.dataset.key = stepKey(c); box.setAttribute('dir', 'rtl');
      const last = !root.querySelector('.jnav .jstep.cur ~ .jstep');
      box.innerHTML = '<div class="ag-jdh"><span class="ag-jface" aria-hidden="true"></span><b>Aegi بيشرح أعمق</b></div>' +
        '<ol class="ag-jpts">' + d.pts.map((t, i) => '<li style="--i:' + i + '">' + fmt(t) + '</li>').join('') + '</ol>' +
        '<div class="ag-jqa"><b class="ag-jqt">اسأل عن الخطوة دي قبل ما تكمل</b><div class="ag-jthread" aria-live="polite"></div>' +
        '<div class="ag-jsug"></div>' +
        '<form class="ag-jform"><input type="text" maxlength="300" dir="auto" placeholder="مثلا: ليه كده؟" aria-label="اسأل Aegi عن الخطوة دي"><button type="submit">اسأل</button></form>' +
        (last ? '' : '<button type="button" class="ag-jnext" data-jx="next">الخطوة الجاية</button>') + '</div>';
      box._qs = d.qs;
      c.card.insertAdjacentElement('afterend', box);
      paintThread(box);
      return box;
    }
    function paintThread(box) {
      box = box || root.querySelector('.ag-jdeep'); if (!box) return;
      const th = threads.get(box.dataset.key) || [];
      box.querySelector('.ag-jthread').innerHTML = th.map((x) =>
        '<div class="ag-jq" dir="auto">' + esc(x.q) + '</div><div class="ag-ja' + (x.a ? '' : ' wait') + '" dir="auto">' + (x.a ? fmt(x.a) : '<i></i><i></i><i></i>') + '</div>').join('');
      const asked = new Set(th.map((x) => x.q));
      const left = (box._qs || []).map((q, i) => [q, i]).filter((x) => !asked.has(x[0][0]));
      box.querySelector('.ag-jsug').innerHTML = left.map((x) => '<button type="button" data-jq="' + x[1] + '">' + esc(x[0][0]) + '</button>').join('');
    }
    function stepContext(c, box) {
      const pts = box ? [...box.querySelectorAll('.ag-jpts li')].map((li) => li.textContent).join(' ') : '';
      return ('The student is on a Packet Journey step and asks about THIS step only. Answer in Egyptian Arabic, deeper than the notes, 2 to 5 short sentences.\n' +
        'Step: ' + c.title + '. Cipher: ' + c.ci + '. Scenario: ' + c.sc + '. Token: ' + c.token + '.\nSite text: ' + c.en + '\nNotes already shown: ' + pts).slice(0, 1150);
    }
    async function askStep(q, preset) {
      q = String(q || '').trim();
      const box = deepPanel(); if (!q || !box || qBusy) return;
      pause();
      const key = box.dataset.key, c = state();
      const th = threads.get(key) || []; threads.set(key, th);
      const item = { q: q, a: '' }; th.push(item); paintThread(box);
      react('think', 1500);
      if (preset) { await new Promise((ok) => setTimeout(ok, 350)); item.a = preset; }
      else {
        qBusy = true;
        const hit = BK() ? BK().find(q) : null;
        if (hit && hit.score >= BK().SURE) item.a = hit.answer;
        else {
          const prior = th.slice(0, -1).filter((x) => x.a).slice(-2);
          const msgs = [];
          prior.forEach((x) => { msgs.push({ role: 'user', content: x.q }); msgs.push({ role: 'assistant', content: x.a }); });
          msgs.push({ role: 'user', content: q });
          const live = () => { const cur = root.querySelector('.ag-jdeep[data-key="' + CSS.escape(key) + '"]'); if (cur) paintThread(cur); };
          const a = aiState === 'off' ? null : await askAI(null, (t) => { item.a = t; live(); }, { messages: msgs, context: stepContext(c, box) });
          item.a = a || (hit && hit.score >= BK().LOOSE ? hit.answer : (K().answer(q) ||
            'السؤال ده محتاج الذكاء الاصطناعي، وهو مش متوصل دلوقتي. جرّب واحد من الأسئلة الجاهزة تحت، أو اسألني في شات Aegi.'));
        }
        qBusy = false;
      }
      const cur = root.querySelector('.ag-jdeep[data-key="' + CSS.escape(key) + '"]');
      if (cur) { paintThread(cur); const t = cur.querySelector('.ag-jthread'); const lastA = t && t.lastElementChild; if (lastA && lastA.scrollIntoView) lastA.scrollIntoView({ block: 'nearest', behavior: reduce() ? 'auto' : 'smooth' }); }
      react('talk', 1400);
    }
    function setMode(m) {
      mode = m; store.set('jnyMode', m); lastKey = '';
      root.classList.toggle('ag-jaegi', m === 'aegi'); root.classList.remove('ag-jtext');
      root.querySelectorAll('.ag-jmode, .ag-jshow').forEach((x) => x.remove());
      control();
      if (m === 'aegi') { deepPanel(); explain(true); } else { root.querySelectorAll('.ag-jdeep').forEach((x) => x.remove()); hideBubble(); goHome(); }
    }
    function pause() { const b = root && root.querySelector('.jplay [data-g=play]'); if (b && /Pause/.test(b.textContent)) b.click(); }
    function next() { const b = root && root.querySelector('.jplay [data-g=next]'); if (b) b.click(); }
    function init() {
      root = $('jny-root'); if (!root) return;
      root.classList.toggle('ag-jaegi', mode === 'aegi');
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-jm]'); if (!b) return;
        e.stopPropagation();
        if (b.dataset.jm === 'show') { root.classList.toggle('ag-jtext'); b.textContent = root.classList.contains('ag-jtext') ? 'اخفي الكلام المكتوب' : 'اعرض الكلام المكتوب'; return; }
        setMode(b.dataset.jm);
      }, true);
      new MutationObserver(() => { control(); deepPanel(); explain(false); }).observe(root, { childList: true });
      root.addEventListener('click', (e) => {
        const s = e.target.closest('[data-jq]');
        if (s) { const box = root.querySelector('.ag-jdeep'); const x = box && box._qs && box._qs[+s.dataset.jq]; if (x) askStep(x[0], x[1]); return; }
        if (e.target.closest('[data-jx=next]')) next();
      });
      root.addEventListener('submit', (e) => {
        const f = e.target.closest('.ag-jform'); if (!f) return;
        e.preventDefault();
        const inp = f.querySelector('input'); const q = inp.value; inp.value = '';
        askStep(q);
      });
      root.addEventListener('focusin', (e) => { if (e.target.closest('.ag-jform')) pause(); });
      // leaving the tab sends Aegi home
      const tab = $('tab-jny');
      if (tab) new MutationObserver(() => {
        if (tab.hidden) { if (mode === 'aegi' && lastKey) { hideBubble(); goHome(); } lastKey = ''; }
        else setTimeout(() => explain(true), 300);
      }).observe(tab, { attributes: true, attributeFilter: ['hidden'] });
      control();
    }
    return { init: init, pause: pause, next: next, read: () => setMode('read'), on: () => mode === 'aegi' && vis() };
  })();

  /* =========================================================
     8. Start
     ========================================================= */
  function init() {
    hookBackend();
    buildUI();
    Now.build();
    wireShortcuts();
    wireAlert();
    watchLog();
    JnyGuide.init();
    document.documentElement.classList.add('aegi-on');
    ui.wrap.classList.add('arrive');
    setTimeout(() => ui.wrap.classList.remove('arrive'), 1600);
    setTimeout(() => {
      if (collapsed) return;
      const first = !store.get('toured', false);
      say({ mood: 'happy', short: first ? 'أهلا! أنا Aegi، همشي معاك خطوة بخطوة' : 'أهلا تاني! جاهز لما تجهز', keys: [] },
        { force: true, stay: true, sticky: first, actions: first ? '<button type="button" class="pri" data-do="tour">ورّيني السايت</button><button type="button" data-do="x">بعدين</button>' : '' });
      react('wave', 1800);
      if (!first) armHide(4000);
    }, document.getElementById('splash') ? 2600 : 900);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
