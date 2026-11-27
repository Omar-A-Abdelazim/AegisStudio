// Packet Journey: the step-by-step story of one message, from keypad to website.
(function () {
  'use strict';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const X = (a, b) => ('0' + (parseInt(a, 16) ^ parseInt(b, 16)).toString(16)).slice(-2).toUpperCase();
  const hx = (n) => ('0' + n.toString(16)).slice(-2).toUpperCase();
  const B = (a, k) => a.map((v) => ({ v: v, k: k }));
  const NAMES = { NONE: 'NONE', XTEA: 'XTEA', CTR: 'AES-CTR', CCM: 'AES-CCM' };
  const KEYS = { NONE: 'A', XTEA: 'B', CTR: 'C', CCM: 'D' };
  const SAMPLE = { NONE: { enc: '0.01', air: '14.10', an: '31.20' }, XTEA: { enc: '0.21', air: '14.30', an: '36.90' }, CTR: { enc: '0.18', air: '14.50', an: '38.50' }, CCM: { enc: '0.42', air: '14.80', an: '48.20' } };
  const KS_POOL = ['9B', 'C7', '25', '7B', 'E2', '4D', '18', 'A6'];
  const CRC = { NONE: ['7A', '1C'], XTEA: ['3E', 'D0'], CTR: ['C2', '55'], CCM: ['91', '0E'] };
  const TAG = ['88', 'C1'];

  // R = null (teaching sample) or numbers taken from a real packet in the log
  function buildSteps(ci, sc, R) {
    const m = { n: NAMES[ci], k: KEYS[ci] }, S0 = SAMPLE[ci];
    const noisy = sc === 'noisy', tam = sc === 'tamper', rep = sc === 'replay', tag = ci === 'CCM';
    const chNo = R && R.ch ? R.ch : (noisy ? 6 : 115);
    const ch = 'CH ' + String(chNo).padStart(2, '0');
    const seq = R && R.seq != null ? R.seq : 101, prevSeq = Math.max(seq - 1, 0);
    const enc = R && R.enc != null ? Number(R.enc).toFixed(2) : S0.enc;
    const air = R && R.air != null ? Number(R.air).toFixed(2) : (noisy ? S0.an : S0.air);
    const retries = R && R.retries != null ? R.retries : (noisy ? 2 : 0);
    // message bytes
    const okMsg = R && R.msg && R.msg.length >= 1 && R.msg.length <= 8 && /^[\x20-\x7E]+$/.test(R.msg);
    const msg = okMsg ? R.msg : '2450';
    const PL = msg.split('').map((c) => hx(c.charCodeAt(0)));
    const L = PL.length;
    const lastIdx = L - 1;
    let CTv, KS;
    const realHex = R && R.hex && /^[0-9A-F]+$/.test(R.hex) ? R.hex.match(/../g) : null;
    if (ci === 'NONE') { CTv = PL.slice(); KS = []; }
    else if (ci === 'XTEA') { CTv = realHex && realHex.length === 8 ? realHex.slice(0, 8) : ['5D', '9E', '02', 'C4', 'B7', '61', 'E8', '1A']; KS = []; }
    else if (realHex && realHex.length >= L) { CTv = realHex.slice(0, L); KS = CTv.map((c, i) => X(c, PL[i])); }
    else { KS = PL.map((_, i) => KS_POOL[i % KS_POOL.length]); CTv = PL.map((p, i) => X(p, KS[i])); }
    const crc = CRC[ci];
    const flipIdx = ci === 'XTEA' ? 7 : lastIdx;
    const ctBad = CTv.slice(); ctBad[flipIdx] = X(CTv[flipIdx], '01');
    const flipChar = String.fromCharCode(msg.charCodeAt(lastIdx) ^ 1);
    const msgBad = msg.slice(0, lastIdx) + flipChar;
    const wire = (arr, bad) => arr.map((v, x) => ({ v: v, k: (bad && x === flipIdx) ? 'bad' : 'ciph' })).concat(tag ? B(TAG, 'tag') : []).concat(B(crc, 'crc'));
    const hex = CTv.join('') + (tag ? TAG.join('') : '');
    const hexBad = ctBad.join('') + (tag ? TAG.join('') : '');
    const showHex = (x) => (x.length > 28 ? x.slice(0, 28) + '..' : x);
    const S = [];
    S.push({ title: '1 · You type on the keypad', loc: 'A', token: msg, tone: 'ok',
      en: 'Press ' + m.k + ' to pick ' + m.n + ', then ' + msg + ' and *. The board turns every character into a number (ASCII): ' + msg.split('').slice(0, 4).map((c, i) => c + ' is ' + PL[i]).join(', ') + (L > 4 ? ', ...' : '') + '.',
      ar: 'بتدوس ' + m.k + ' عشان تختار ' + m.n + '، وبعدين ' + msg + ' و *. البوردة بتحوّل كل حرف لكود (ASCII) لأن الراديو بيتعامل مع أرقام بس.',
      rows: [{ label: 'message "' + msg + '" as bytes', bytes: B(PL, 'plain') }] });
    S.push({ title: '2 · Stamp a sequence number', loc: 'A', token: 'seq ' + seq + ' · ' + msg, tone: 'ok',
      en: 'The board puts a counter on the packet: seq ' + seq + ' (hex ' + seq.toString(16).toUpperCase() + '). Node B uses it to spot copies of old packets.',
      ar: 'البوردة بتحط رقم تسلسلي على الباكيت (' + seq + '). زي رقم الفاتورة: المستقبل بيستخدمه عشان يكشف أي باكيت قديمة اتبعتت تاني.',
      rows: [{ label: 'sequence number + message', bytes: [{ v: hx(seq & 255), k: 'hdr' }].concat(B(PL, 'plain')) }] });
    if (ci === 'NONE') S.push({ title: '3 · Encrypt (skipped)', loc: 'A', token: msg, tone: 'ok',
      en: 'NONE means nothing is locked. The bytes go out exactly as typed, so anyone listening reads ' + msg + '. This is the baseline for timing: enc_ms is almost zero.',
      ar: 'من غير تشفير: الأرقام بتطلع زي ما هي، وأي حد بيسمع يقرأها. ده الأساس اللي بنقارن بيه الوقت.',
      rows: [{ label: 'plaintext, sent as is', bytes: B(PL, 'plain') }] });
    if (ci === 'XTEA') S.push({ title: '3 · Encrypt with XTEA', loc: 'A', token: CTv.slice(0, 4).join(' ') + ' ..', tone: 'ok',
      en: 'XTEA scrambles an 8-byte block with a 128-bit secret key, in 32 rounds of mixing. Short messages are padded with zeros to fill the block. The result looks random.' + (R && realHex && realHex.length === 8 ? ' These are the bytes your board really sent.' : ' (Bytes here are an example.)'),
      ar: 'XTEA بيخلط 8 بايت مع المفتاح السري على 32 لفة. الرسالة القصيرة بنكمّلها أصفار لحد 8. الناتج شكله عشوائي.',
      rows: [{ label: 'plaintext padded to 8 bytes', bytes: B(PL, 'plain').concat(B(new Array(8 - L).fill('00'), 'hdr')) }, { label: 'after 32 rounds with the key', bytes: B(CTv, 'ciph') }] });
    if (ci === 'CTR' || ci === 'CCM') S.push({ title: '3 · Encrypt with ' + m.n, loc: 'A', token: CTv.join(' '), tone: 'ok',
      en: 'The key and a counter produce a stream of random-looking bytes (the keystream). Each message byte is XORed with one keystream byte: ' + PL[0] + ' XOR ' + KS[0] + ' = ' + CTv[0] + '. Doing the same XOR again later gives the message back.' + (tag ? ' CCM encrypts exactly like this, and adds a seal in the next step.' : ''),
      ar: 'المفتاح والعدّاد بيطلّعوا شريط بايتات عشوائية (keystream). كل بايت من الرسالة بيتعمله XOR مع بايت من الشريط. نفس الـ XOR تاني بيرجّع الرسالة.' + (tag ? ' وAES-CCM بيشفّر بنفس الطريقة وبيضيف ختم في الخطوة الجاية.' : ''),
      rows: [{ label: 'plaintext', bytes: B(PL, 'plain') }, { label: 'keystream (from key + counter)', bytes: B(KS, 'key') }, { label: 'XOR gives the locked bytes', bytes: B(CTv, 'ciph') }] });
    S.push({ title: '4 · Seal the packet', loc: 'A', token: showHex(hex + crc.join('')), tone: 'ok',
      en: tag ? 'AES-CCM also computes a tag (the seal) from the whole packet and the key. Without the key nobody can make a matching tag. The tag and CRC bytes shown here are examples; the real length is set by the firmware. Timer: enc_ms = ' + enc + ' ms.' : 'A CRC is a short checksum added at the end. It catches radio noise by accident, but it is not a lock: anyone can recompute it. The CRC bytes here are an example. Timer: enc_ms = ' + enc + ' ms.',
      ar: tag ? 'AES-CCM بيحسب كمان ختم (tag) من الباكيت كلها والمفتاح. من غير المفتاح محدش يعرف يعمل ختم مظبوط. وبعده بيتضاف CRC.' : 'بنضيف CRC في الآخر. بيكشف الأخطاء العادية من الضوضاء، لكنه مش حماية: أي حد يقدر يحسبه من جديد.',
      rows: [{ label: tag ? 'locked bytes + tag + CRC (tag and CRC are examples)' : 'locked bytes + CRC (CRC is an example value)', bytes: wire(CTv, false) }] });
    S.push({ title: '5 · Fly over the air', loc: 'AIR', token: showHex(hex + crc.join('')), tone: 'ok',
      en: 'The nRF24L01 sends it on ' + ch + '. ' + (chNo === 6 ? 'CH 06 shares the 2.4 GHz band with Wi-Fi, so it is crowded.' : 'CH 115 sits above Wi-Fi, so it is clean.') + ' The sender now waits for an ACK from Node B.',
      ar: 'الراديو بيبعت الباكيت على ' + ch + '. ' + (chNo === 6 ? 'القناة 6 جنب الواي فاي فمزدحمة.' : 'القناة 115 فوق نطاق الواي فاي فنضيفة.') + ' المرسل دلوقتي مستني ACK من Node B.' });
    if (noisy) S.push({ title: '5b · Lost, so resend', loc: 'AIR', token: 'no ACK', tone: 'bad',
      en: 'No ACK came back, so the sender resends (this is ARQ). It happened ' + retries + (retries === 1 ? ' time' : ' times') + '. The next try got through, which is why air_ms grew to ' + air + ' ms.',
      ar: 'ACK ما رجعش، فالمرسل بيعيد الإرسال (ده الـ ARQ). حصل ' + retries + ' مرة، والمحاولة اللي بعدها وصلت. عشان كده air_ms بقى ' + air + '.' });
    if (tam) S.push({ title: '5b · Someone flips a bit', loc: 'AIR', token: showHex(hexBad + crc.join('')), tone: 'bad',
      en: 'One bit of the locked bytes changes in the air and the CRC is recomputed, so the packet still looks healthy. Note on the real boards: key C on Node A flips the bit without fixing the CRC, so NONE, XTEA and AES-CTR packets stop at the CRC check (status CRC_FAIL). This story shows the harder attack where the CRC is fixed too.',
      ar: 'بت واحد من البايتات المقفولة بيتغيّر في الهواء والـ CRC بيتحسب من جديد فالباكيت لسه شكلها سليم. ملحوظة على البوردات الحقيقية: زرار C بيقلب البت من غير ما يصلّح الـ CRC، فباكيتات NONE وXTEA وAES-CTR بتقف عند فحص الـ CRC (CRC_FAIL). هنا بنوري الهجوم الأصعب اللي فيه الـ CRC مصلّح.',
      rows: [{ label: 'what arrives at Node B', bytes: wire(ctBad, true) }] });
    if (rep) S.push({ title: '5b · An old packet comes back', loc: 'AIR', token: 'seq ' + seq + ' again', tone: 'bad',
      en: 'Earlier an attacker recorded packet seq ' + seq + '. Now they transmit the exact same bytes again. Every byte is valid, even the CRC and the tag.',
      ar: 'فيه حد سجّل الباكيت رقم ' + seq + ' قبل كده، وبيبعتها دلوقتي تاني بنفس البايتات بالظبط. كلها سليمة حتى الـ CRC والختم.' });
    S.push({ title: '6 · Node B checks the CRC', loc: 'B', token: 'CRC ok', tone: 'ok',
      en: 'B recomputes the CRC over what arrived and compares. They match, so there is no radio damage.' + (tam ? ' (Here the attacker made it match.)' : '') + (rep ? ' (A copy always matches.)' : ''),
      ar: 'Node B بيحسب الـ CRC على اللي وصل وبيقارنه. مطابق، يعني مفيش تلف من الراديو.' });
    S.push({ title: '7 · Replay guard', loc: 'B', token: rep ? 'seq ' + seq + ' old' : 'seq ' + seq + ' new', tone: rep ? 'bad' : 'ok',
      en: rep ? 'B already accepted seq ' + seq + '. A packet with seq ' + seq + ' again is not newer than the last one, so it is dropped as REPLAY_BLOCKED. Nothing is decrypted.' : 'B remembers the last seq it accepted (' + prevSeq + '). This packet is ' + seq + ', which is newer, so it passes.',
      ar: rep ? 'Node B قبل ' + seq + ' قبل كده. باكيت رقمها ' + seq + ' تاني مش أحدث من آخر واحدة، فبتترفض (REPLAY_BLOCKED) ومبتتفكش.' : 'Node B فاكر آخر رقم قبله (' + prevSeq + '). الباكيت دي ' + seq + '، يعني أحدث، فبتعدّي.' });
    const status = rep ? 'REPLAY_BLOCKED' : ((tam && tag) ? 'BAD_TAG' : 'ACK');
    let shownMsg = msg;
    if (!rep) {
      let en, ar, rows, tone = 'ok', tok = msg;
      if (!tam) {
        if (ci === 'NONE') { en = 'Nothing to unlock. The message is ' + msg + '.'; ar = 'مفيش حاجة تتفك. الرسالة ' + msg + '.'; rows = [{ label: 'message', bytes: B(PL, 'plain') }]; }
        if (ci === 'XTEA') { en = 'B runs the 32 rounds backwards with the same key and drops the zero padding. The message is ' + msg + '.'; ar = 'Node B بيعكس الـ 32 لفة بنفس المفتاح وبيشيل الأصفار. الرسالة ' + msg + '.'; rows = [{ label: 'message', bytes: B(PL, 'plain') }]; }
        if (ci === 'CTR') { en = 'B makes the same keystream and XORs again: ' + CTv[0] + ' XOR ' + KS[0] + ' = ' + PL[0] + ', and so on. The message is ' + msg + '. CTR has no way to check that nothing was changed.'; ar = 'Node B بيعمل نفس الـ keystream وبيعمل XOR تاني، فبترجع ' + msg + '. بس CTR مفيهوش أي طريقة يتأكد إن حاجة ما اتغيّرتش.'; rows = [{ label: 'locked bytes', bytes: B(CTv, 'ciph') }, { label: 'XOR keystream gives', bytes: B(PL, 'plain') }]; }
        if (ci === 'CCM') { en = 'B decrypts like CTR, then recomputes the tag from the packet and compares it with the tag that arrived. They match, so the packet is authentic. The message is ' + msg + '.'; ar = 'Node B بيفك زي CTR، وبعدين بيحسب الختم من جديد ويقارنه بالختم اللي وصل. مطابق، يعني الباكيت أصلية. الرسالة ' + msg + '.'; rows = [{ label: 'decrypted', bytes: B(PL, 'plain') }, { label: 'tag recomputed = tag received', bytes: B(TAG, 'tag') }]; }
      } else {
        tone = 'bad';
        if (ci === 'NONE' || ci === 'CTR') { shownMsg = msgBad; tok = msgBad + ' !'; en = 'The flipped bit flows straight through: the last byte becomes ' + hx(msg.charCodeAt(lastIdx) ^ 1) + ', so the message reads ' + msgBad + '. Nothing complains. B accepts a WRONG message.' + (ci === 'CTR' ? ' CTR is encryption without a seal.' : ''); ar = 'البت اللي اتقلب عدّى زي ما هو: آخر بايت اتغيّر، فالرسالة بقت ' + msgBad + '. ومحدش اشتكى. Node B قبل رسالة غلط.'; rows = [{ label: 'message after decrypt', bytes: B(PL.slice(0, lastIdx), 'plain').concat([{ v: hx(msg.charCodeAt(lastIdx) ^ 1), k: 'bad' }]) }]; }
        if (ci === 'XTEA') { shownMsg = '????'; tok = 'garbage !'; en = 'XTEA mixes the whole 8-byte block, so one flipped bit scrambles every byte after decrypting. B accepts garbage. Nothing checks it.'; ar = 'XTEA بيخلط الـ 8 بايت كلهم، فبت واحد اتقلب بوّظ الكل. Node B قبل رسالة فاضية المعنى ومحدش اتأكد.'; rows = [{ label: 'message after decrypt (example)', bytes: B(['E1', '07', '9C', '3A', '5F', 'D2', '44', 'B8'], 'bad') }]; }
        if (ci === 'CCM') { shownMsg = ''; tok = 'BAD_TAG'; en = 'B decrypts, recomputes the tag and compares. They do NOT match, so the packet is thrown away. Only AES-CCM catches this.'; ar = 'Node B بيفك ويحسب الختم من جديد ويقارنه، ومش مطابق، فالباكيت بتتشال. AES-CCM بس هو اللي بيكشف ده.'; rows = [{ label: 'tag recomputed (example)', bytes: B(['F0', '3B'], 'bad') }, { label: 'tag received (example)', bytes: B(TAG, 'tag') }]; }
      }
      S.push({ title: '8 · Decrypt and verify', loc: 'B', token: tok, tone: tone, en: en, ar: ar, rows: rows });
    } else shownMsg = '';
    const json = ['{', '  "node": 2,', '  "dir": "RX",', '  "channel": ' + chNo + ',', '  "method": "' + m.n + '",', '  "seq": ' + seq + ',', '  "msg": "' + shownMsg + '",', '  "hex": "' + (tam ? hexBad : hex) + '",', '  "enc_ms": ' + enc + ',', '  "air_ms": ' + air + ',', '  "retries": ' + retries + ',', '  "status": "' + status + '"', '}'];
    S.push({ title: '9 · Node B reports to Firebase', loc: 'SRV', token: 'JSON', tone: 'ok', json: json,
      en: 'Node B packs the result as JSON and sends it over the Hotspot Wi-Fi to Firebase (an HTTPS PATCH). Firebase stamps the time and stores it.',
      ar: 'Node B بيحط النتيجة في JSON وبيبعتها على الـ Wi-Fi لـ Firebase (HTTPS). Firebase بيكتب عليها الوقت وبيحتفظ بيها.' });
    const wrong = tam && ci !== 'CCM';
    S.push({ title: '10 · The website shows it', loc: 'WEB', token: 'new row', tone: (status !== 'ACK' || wrong) ? 'bad' : 'ok', web: { status: status, msg: shownMsg === '' ? '(none)' : shownMsg, air: air, enc: enc, retries: retries, seq: seq, method: m.n, ch: ch },
      en: 'The page asks Firebase once a second, gets the new packet and adds a row to the log.' + (status !== 'ACK' ? ' The status is ' + status + ', so the red alert fires.' : '') + (wrong ? ' Look closely: the status says ACK and there is no alert, yet the message is wrong. The dashboard cannot know. Only a sealed cipher (AES-CCM) would have flagged it.' : ''),
      ar: 'الصفحة بتسأل Firebase كل ثانية، بتجيب الباكيت الجديدة وبتضيف صف في الجدول.' + (status !== 'ACK' ? ' الحالة ' + status + '، فالإنذار الأحمر بيشتغل.' : '') + (wrong ? ' ركّز: الحالة ACK ومفيش إنذار، لكن الرسالة غلط. الموقع مش بيعرف. بس AES-CCM كان هيكشفها.' : '') });
    return S;
  }

  /* ---------- UI ---------- */
  const POS = { A: 9, AIR: 28, B: 47, SRV: 71, WEB: 91 };
  const st = { ci: 'CCM', sc: 'normal', i: 0, playing: false, R: null, from: '' };
  let root, timer = 0;

  function scenarioFor(p) {
    if (p.status === 'REPLAY_BLOCKED' || p.mode === 'replay') return 'replay';
    if (p.mode === 'tamper' || p.status === 'BAD_TAG' || p.status === 'CRC_FAIL') return 'tamper';
    if ((p.retries || 0) > 0) return 'noisy';
    return 'normal';
  }
  const CIK = { 'NONE': 'NONE', 'XTEA': 'XTEA', 'AES-CTR': 'CTR', 'AES-CCM': 'CCM' };

  function btn(group, key, label, on) {
    return '<button class="jb" data-g="' + group + '" data-k="' + key + '" aria-pressed="' + on + '">' + label + '</button>';
  }
  function chips(bytes) { return bytes.map((b) => '<span class="by ' + b.k + '">' + esc(b.v) + '</span>').join(''); }

  function render() {
    const steps = buildSteps(st.ci, st.sc, st.R);
    const i = Math.min(st.i, steps.length - 1), cur = steps[i], bad = cur.tone === 'bad';
    const last = steps[steps.length - 1];
    const cls = (k) => (cur.loc === k ? (bad ? ' bad' : ' active') : '');
    const seg = (k) => (cur.loc === k ? (bad ? ' bad' : ' on') : '');
    const rows = (cur.rows || []).map((r) => '<div><div class="rl">' + esc(r.label) + '</div><div class="bys">' + chips(r.bytes) + '</div></div>').join('');
    let extra = '';
    if (cur.json) extra = '<div class="jjson"><div class="lab">WRITE TO FIREBASE · THE REPORT (JSON)</div>' + cur.json.map((l) => '<div>' + esc(l) + '</div>').join('') + '</div>';
    if (cur.web) {
      const w = cur.web, badRow = w.status !== 'ACK';
      extra = (badRow ? '<div class="alertbar" role="alert"><div><b>' + (w.status === 'BAD_TAG' ? 'BAD_TAG · packet rejected' : 'REPLAY_BLOCKED · old packet dropped') + '</b></div></div>' : '') +
        '<div class="jjson"><div class="lab">NEW ROW IN THE PACKET LOG</div><div class="jrow"><span>seq ' + esc(w.seq) + '</span><span>' + esc(w.method) + '</span><span>' + esc(w.ch) + '</span><span>msg ' + esc(w.msg) + '</span><span>enc ' + esc(w.enc) + ' ms</span><span>air ' + esc(w.air) + ' ms</span><span>retries ' + esc(w.retries) + '</span><span class="chip' + (badRow ? ' bad' : '') + '">' + esc(w.status) + '</span></div></div>';
    }
    const banner = st.R ? '<div class="note jnote">Showing the real packet <b>seq ' + esc(st.R.seq) + '</b> from the log (' + esc(NAMES[st.ci]) + '). Numbers are yours; bytes marked "example" are illustrations. <button class="btn small" data-g="sample">Back to the sample</button></div>' : '';
    const prog = Math.round(((i + 1) / steps.length) * 100);
    root.innerHTML =
      '<div class="jctl"><div class="jgrp"><span class="lab">CIPHER</span>' + ['NONE', 'XTEA', 'CTR', 'CCM'].map((k) => btn('ci', k, NAMES[k], st.ci === k)).join('') + '</div>' +
      '<div class="jgrp"><span class="lab">SCENARIO</span>' + [['normal', 'Normal'], ['noisy', 'Noisy channel'], ['tamper', 'Tampered'], ['replay', 'Replay']].map((a) => btn('sc', a[0], a[1], st.sc === a[0])).join('') + '</div></div>' + banner +
      '<div class="panel jtl"><div class="jstage"><div class="jtok' + (bad ? ' bad' : '') + '" style="left:' + POS[cur.loc] + '%"><span class="jchip">' + esc(cur.token) + '</span><svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true"><path d="M0 0h14L7 10z" fill="' + (bad ? '#FF6B6B' : '#00B4B8') + '"/></svg></div>' +
      '<div class="jline" style="left:calc(9% + 60px);width:calc(38% - 120px)"><i class="' + seg('AIR').trim() + '"></i><em>radio · ' + esc(last.web ? last.web.ch : 'CH') + '</em></div>' +
      '<div class="jline" style="left:calc(47% + 60px);width:calc(24% - 120px)"><i class="' + (cur.loc === 'SRV' ? 'on' : '') + '"></i><em>Wi-Fi · HTTPS</em></div>' +
      '<div class="jline" style="left:calc(71% + 60px);width:calc(20% - 120px)"><i class="' + (cur.loc === 'WEB' ? 'on' : '') + '"></i><em>page polls 1 s</em></div>' +
      [['A', 'Node A', 'keypad + radio', 9], ['B', 'Node B', 'checks + decrypts', 47], ['SRV', 'Firebase', 'cloud database', 71], ['WEB', 'Website', 'this page', 91]].map((n) => '<div class="jnode' + cls(n[0]) + '" style="left:' + n[3] + '%"><b>' + n[1] + '</b><span>' + n[2] + '</span></div>').join('') + '</div></div>' +
      '<div class="jplay"><button class="btn" data-g="back">Back</button><button class="btn primary" data-g="play">' + (st.playing ? 'Pause' : (i >= steps.length - 1 ? 'Replay' : 'Play')) + '</button><button class="btn" data-g="next">Next</button><button class="btn" data-g="restart">Restart</button><div class="jbar"><div><i style="width:' + prog + '%"></i></div><span>step ' + (i + 1) + ' of ' + steps.length + '</span></div></div>' +
      '<div class="jbody"><nav class="jnav" aria-label="Steps">' + steps.map((s, idx) => '<button class="jstep' + (idx === i ? ' cur' : (idx < i ? ' done' : '')) + '" data-g="go" data-k="' + idx + '"><span class="jn">' + (idx + 1) + '</span>' + esc(s.title.replace(/^[0-9]+[a-z]? · /, '')) + '</button>').join('') + '</nav>' +
      '<section class="jdet" aria-label="What is happening"><div class="jcard' + (bad ? ' bad' : '') + '"><div class="jt">' + esc(cur.title) + '</div><p>' + esc(cur.en) + '</p><p dir="rtl" lang="ar" class="jar">' + esc(cur.ar) + '</p></div>' +
      (rows ? '<div class="jcard2"><div class="lab">THE BYTES RIGHT NOW (HEX)</div>' + rows + '<div class="jleg"><span><i class="by plain"></i>message</span><span><i class="by key"></i>keystream</span><span><i class="by ciph"></i>locked bytes</span><span><i class="by tag"></i>tag (the seal)</span><span><i class="by crc"></i>CRC / counter</span><span><i class="by bad"></i>changed or wrong</span></div></div>' : '') + extra + '</section></div>';
    size();
    const key = st.ci + '|' + st.sc + '|' + i;
    if (render.k !== key) {
      render.k = key;
      const d = root.querySelector('.jdet'); if (d) d.scrollTop = 0;
      const nv = root.querySelector('.jnav'), a = nv && nv.children[i];
      if (a && nv.scrollTo) nv.scrollTo({ top: Math.max(0, a.offsetTop - nv.offsetTop - (nv.clientHeight - a.offsetHeight) / 2), behavior: 'smooth' });
    }
  }
  function size() {
    const top = document.querySelector('.top');
    root.style.height = Math.max(640, window.innerHeight - (top ? top.offsetHeight : 90) - 100) + 'px';
  }
  function tick() {
    if (!st.playing || !root.offsetParent) return;
    const n = buildSteps(st.ci, st.sc, st.R).length;
    if (st.i < n - 1) st.i++; else st.playing = false;
    render();
  }
  function click(e) {
    const b = e.target.closest('[data-g]'); if (!b) return;
    const g = b.dataset.g, k = b.dataset.k, n = buildSteps(st.ci, st.sc, st.R).length;
    if (g === 'ci') { st.ci = k; st.i = 0; st.playing = true; st.R = null; }
    else if (g === 'sc') { st.sc = k; st.i = 0; st.playing = true; st.R = null; }
    else if (g === 'go') { st.i = +k; st.playing = false; }
    else if (g === 'back') { st.i = Math.max(0, st.i - 1); st.playing = false; }
    else if (g === 'next') { st.i = Math.min(n - 1, st.i + 1); st.playing = false; }
    else if (g === 'restart') { st.i = 0; st.playing = true; }
    else if (g === 'play') { if (st.playing) st.playing = false; else if (st.i >= n - 1) { st.i = 0; st.playing = true; } else st.playing = true; }
    else if (g === 'sample') { st.R = null; st.i = 0; st.playing = false; }
    render();
  }

  function open(p) {
    st.ci = CIK[p.method] || 'CCM'; st.sc = scenarioFor(p); st.i = 0; st.playing = false;
    st.R = { seq: p.seq == null ? 101 : p.seq, msg: p.msg, hex: p.hex, enc: p.enc_ms, air: p.air_ms, retries: p.retries || 0, ch: p.channel };
    render();
  }
  function show() { if (!show.done) { show.done = 1; st.playing = true; } size(); render(); }
  function init() {
    if (root) return;
    root = document.getElementById('jny-root');
    root.addEventListener('click', click);
    window.addEventListener('resize', size);
    timer = setInterval(tick, 3600);
    render();
  }
  window.Journey = { open: open, show: show };
  document.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();
})();
