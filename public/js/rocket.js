// Message relay stage: a rocket picks the message up at one station, throws it to the next,
// a new rocket takes it from there, and so on until it reaches the website.
(function () {
  'use strict';
  const CANCEL = { cancelled: true };
  const STATIONS = [
    { k: 'A', title: 'Node A', sub: 'keypad, encrypt, radio', left: 10 },
    { k: 'B', title: 'Node B', sub: 'checks, decrypt, report', left: 37 },
    { k: 'S', title: 'Firebase', sub: 'cloud database, stores it', left: 64 },
    { k: 'W', title: 'Website', sub: 'this page, draws it', left: 90 }
  ];
  const IDLE = {
    A: ['waiting for a key press'], B: ['listening on the radio'], S: ['waiting for a write'], W: ['polling every 1 s']
  };
  const ROCKET = '<svg class="rk" width="84" height="38" viewBox="-14 -6 84 38" aria-hidden="true">' +
    '<g class="flame"><path d="M3 10 L-12 16 L3 22 Z" fill="#F2FAFA"/><path d="M3 12.5 L-5 16 L3 19.5 Z" fill="#00B4B8"/></g>' +
    '<path d="M6 -3 L-3 -5 L14 6 Z" fill="#00B4B8"/><path d="M6 35 L-3 37 L14 26 Z" fill="#00B4B8" transform="translate(0,-6)"/>' +
    '<path d="M6 6 H36 C50 6 60 11 68 16 C60 21 50 26 36 26 H6 Q2 26 2 22 V10 Q2 6 6 6 Z" fill="#F2FAFA"/>' +
    '<path d="M50 8.5 C56 10.5 62 13 68 16 C62 19 56 21.5 50 23.5 Z" fill="#00B4B8"/>' +
    '<circle cx="28" cy="16" r="5" fill="#0D0D0D" stroke="#00B4B8" stroke-width="2"/></svg>';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const short = (h) => (h && h.length > 12 ? h.slice(0, 12) + '..' : h || '');
  const BAD = { BAD_TAG: 1, REPLAY_BLOCKED: 1 };

  function RocketStage(root, opts) {
    this.root = root; this.opts = opts || {};
    this.queue = []; this.busy = false; this.run = 0; this.sp = 1;
    this.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.build();
    this.idle();
  }
  const P = RocketStage.prototype;

  P.build = function () {
    const r = this.root;
    r.innerHTML = '<div class="stage-grid"></div><div class="air-label" aria-live="polite"></div>';
    this.stage = r;
    this.airEl = r.querySelector('.air-label');
    this.st = {}; this.read = {}; this.pad = {};
    STATIONS.forEach((s) => {
      const el = document.createElement('div');
      el.className = 'station'; el.style.left = s.left + '%';
      el.innerHTML = '<div class="st-title">' + s.title + '</div><div class="st-sub">' + s.sub + '</div><div class="st-read"></div>';
      r.appendChild(el);
      const pad = document.createElement('div');
      pad.className = 'pad-cap'; pad.style.left = s.left + '%'; pad.hidden = true;
      r.appendChild(pad);
      this.st[s.k] = el; this.read[s.k] = el.querySelector('.st-read'); this.pad[s.k] = pad;
    });
  };
  P.idle = function () {
    Object.keys(IDLE).forEach((k) => { this.say(k, IDLE[k]); this.pad[k].hidden = true; this.st[k].classList.remove('active', 'bad'); });
    this.airEl.textContent = '';
  };
  P.say = function (k, lines) {
    this.read[k].innerHTML = lines.map((l) => {
      const o = typeof l === 'string' ? { t: l } : l;
      return '<div class="' + (o.c || '') + '">' + esc(o.t) + '</div>';
    }).join('');
  };
  P.active = function (k, bad) {
    Object.keys(this.st).forEach((x) => this.st[x].classList.remove('active', 'bad'));
    if (k) this.st[k].classList.add(bad ? 'bad' : 'active');
  };
  P.cap = function (k, text, cls) {
    const el = this.pad[k];
    el.hidden = !text; el.className = 'pad-cap ' + (cls || ''); el.textContent = text || '';
    if (text) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
  };
  P.pos = function (k) {
    const r = this.st[k].getBoundingClientRect(), s = this.stage.getBoundingClientRect();
    return { x: r.left - s.left + r.width / 2, y: 150 };
  };
  P.wait = function (ms) {
    const id = this.run, self = this;
    return new Promise((res, rej) => setTimeout(() => (id !== self.run ? rej(CANCEL) : res()), ms / self.sp));
  };
  P.fx = function (cls, x, y, ms, text) {
    const e = document.createElement('div');
    e.className = cls; e.style.left = x + 'px'; e.style.top = y + 'px';
    if (text) e.textContent = text;
    this.stage.appendChild(e);
    setTimeout(() => e.remove(), ms);
    return e;
  };
  P.puffs = function (x, y) { for (let i = 0; i < 5; i++) { const e = this.fx('puff', x - 20 - i * 6, y + (Math.random() - 0.5) * 16, 900); e.style.animationDelay = (i * 60) + 'ms'; } };

  // One rocket flight from station a to station b. opts: label, cls, height, duration, fail
  P.fly = function (a, b, o) {
    const self = this, id = this.run;
    return new Promise((resolve, reject) => {
      const A = self.pos(a), B = self.pos(b);
      const el = document.createElement('div');
      el.className = 'rocket';
      el.innerHTML = ROCKET + '<div class="cap ' + (o.cls || '') + '">' + esc(o.label) + '</div>';
      self.stage.appendChild(el);
      const svg = el.querySelector('svg');
      svg.style.transformOrigin = '42px 19px';
      self.puffs(A.x, A.y + 4);
      const H = o.height || 95, endT = o.fail ? 0.55 : 1, N = 40, dur = (o.duration || 1300) / self.sp;
      const kf = [], kr = [];
      const at = (t) => { const e = ease(t); return { x: A.x + (B.x - A.x) * e, y: A.y + (B.y - A.y) * e - H * 4 * e * (1 - e) }; };
      let last = 0;
      for (let i = 0; i <= N; i++) {
        const t = endT * i / N, p = at(t), q = at(Math.min(1, t + 0.012));
        let ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
        if (i === N && i > 0) ang = last;
        last = ang;
        kf.push({ transform: 'translate(' + (p.x - 42) + 'px,' + (p.y - 19) + 'px)', offset: i / N });
        kr.push({ transform: 'rotate(' + ang + 'deg)', offset: i / N });
      }
      const opt = { duration: Math.max(60, dur * endT), fill: 'forwards', easing: 'linear' };
      const an = el.animate(kf, opt);
      svg.animate(kr, opt);
      an.onfinish = () => {
        if (id !== self.run) { el.remove(); return reject(CANCEL); }
        const e = at(endT);
        if (o.fail) {
          self.fx('boom', e.x, e.y, 900);
          el.animate([{ transform: 'translate(' + (e.x - 42) + 'px,' + (e.y - 19) + 'px)', opacity: 1 }, { transform: 'translate(' + (e.x - 30) + 'px,' + (e.y + 70) + 'px)', opacity: 0 }], { duration: 500 / self.sp, fill: 'forwards' });
          svg.animate([{ transform: 'rotate(' + last + 'deg)' }, { transform: 'rotate(110deg)' }], { duration: 500 / self.sp, fill: 'forwards' });
          setTimeout(() => { el.remove(); resolve(); }, 520 / self.sp);
        } else {
          self.fx('ring', B.x, B.y + 28, 900);
          el.animate([{ transform: 'translate(' + (B.x - 42) + 'px,' + (B.y - 19) + 'px)', opacity: 1 }, { transform: 'translate(' + (B.x + 26) + 'px,' + (B.y - 8) + 'px)', opacity: 0 }], { duration: 340 / self.sp, fill: 'forwards' });
          setTimeout(() => { el.remove(); resolve(); }, 360 / self.sp);
        }
      };
    });
  };

  P.play = async function (p, sp) {
    const id = ++this.run, self = this;
    this.sp = sp || 1;
    const instant = this.reduced || this.sp >= 6;
    const bad = !!BAD[p.status] || p.status !== 'ACK';
    const ccm = p.method === 'AES-CCM';
    if (this.opts.onStart) this.opts.onStart(p);
    try {
      this.idle();
      const ch = p.channel == null ? '?' : p.channel;
      const retries = p.retries || 0, timeout = p.status === 'TIMEOUT';
      const airTxt = 'CH ' + String(ch).padStart(2, '0') + ' · ' + (p.air_ms == null ? '?' : Number(p.air_ms).toFixed(2)) + ' ms on air · ' + retries + (retries === 1 ? ' retry' : ' retries');
      if (instant) {
        this.say('A', [p.method, 'encrypt ' + fmt(p.enc_ms) + ' ms']);
        this.say('B', checks(p, ccm).map((c) => ({ t: c.t, c: c.c })));
        this.say('S', ['saved #' + p.id]); this.say('W', ['row added', { t: p.status, c: bad ? 'bad' : '' }]);
        this.airEl.textContent = airTxt; this.active('W', bad);
        await sleep(30);
        return;
      }
      // 1. Node A: type, encrypt
      this.active('A');
      this.say('A', [p.method, 'message ' + (p.msg || '...')]);
      this.cap('A', p.msg || '....', 'plain');
      await this.wait(560);
      this.say('A', [p.method, { t: 'encrypt ' + fmt(p.enc_ms) + ' ms', c: 'ok' }]);
      this.cap('A', short(p.hex) || 'locked', 'cipher');
      await this.wait(560);
      // 2. Rocket 1: A -> B over the air. Lost rockets first, then the one that arrives.
      this.airEl.textContent = airTxt;
      const fails = Math.min(retries, 4);
      for (let i = 0; i < fails + (timeout ? 1 : 0); i++) {
        this.cap('A', '', '');
        await this.fly('A', 'B', { label: short(p.hex) || 'locked', cls: 'cipher', fail: true, duration: 1100 });
        this.cap('A', 'no ACK, resend ' + (i + 1), 'warn');
        this.airEl.textContent = 'lost in the air · resend ' + (i + 1) + (retries > 4 && i === 3 ? ' ...' : '');
        await this.wait(520);
      }
      this.airEl.textContent = airTxt;
      if (timeout) {
        this.active('A', true); this.say('A', [p.method, { t: 'gave up after ' + retries + ' retries', c: 'bad' }]);
        this.cap('A', 'TIMEOUT', 'bad');
        await this.wait(700);
        this.cap('A', '', '');
        await this.fly('A', 'S', { label: 'JSON', cls: 'bad', height: 150, duration: 1500 });
        this.active('S', true); this.say('S', ['saved #' + p.id, { t: 'from node ' + p.node, c: '' }]);
        await this.wait(450);
      } else {
        this.cap('A', '', '');
        await this.fly('A', 'B', { label: short(p.hex) || 'locked', cls: 'cipher', duration: 1500 });
        // 3. Node B: checks
        this.active('B', bad);
        this.cap('B', short(p.hex), 'cipher');
        const cs = checks(p, ccm), shown = [];
        for (let i = 0; i < cs.length; i++) { shown.push(cs[i]); this.say('B', shown.slice()); await this.wait(340); }
        this.cap('B', bad ? 'x ' + p.status : (p.msg || 'ok'), bad ? 'bad' : 'plain');
        await this.wait(bad ? 800 : 450);
        // 4. Rocket 2: B -> Server
        this.cap('B', '', '');
        await this.fly('B', 'S', { label: 'JSON', cls: bad ? 'bad' : '', duration: 1200 });
        this.active('S', bad); this.say('S', ['saved #' + p.id, 'from node ' + p.node]);
        await this.wait(420);
      }
      // 5. Rocket 3: Server -> Website
      await this.fly('S', 'W', { label: 'new row', cls: bad ? 'bad' : '', duration: 1200 });
      this.active('W', bad);
      this.say('W', ['row added', { t: p.status, c: bad ? 'bad' : 'ok' }]);
      await this.wait(500);
    } catch (e) {
      if (e !== CANCEL) throw e;
    }
  };

  function fmt(v) { return v == null ? '?' : Number(v).toFixed(2); }
  function checks(p, ccm) {
    const out = [];
    out.push({ t: 'CRC-16 ok', c: 'ok' });
    if (p.status === 'REPLAY_BLOCKED') out.push({ t: 'seq ' + p.seq + ' is old', c: 'bad' });
    else out.push({ t: 'seq ' + p.seq + ' · epoch ' + (p.epoch || 0) + ' new', c: 'ok' });
    if (p.status !== 'REPLAY_BLOCKED') {
      if (ccm) out.push(p.status === 'BAD_TAG' ? { t: 'tag does not match', c: 'bad' } : { t: 'tag matches', c: 'ok' });
      else out.push({ t: 'no tag to check', c: '' });
    }
    return out;
  }
  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  P.enqueue = function (p, commit) {
    this.queue.push({ p: p, commit: commit });
    this.notify();
    if (!this.busy) this.pump();
  };
  P.notify = function () { if (this.opts.onQueue) this.opts.onQueue(this.queue.length + (this.busy ? 1 : 0)); };
  P.pump = async function () {
    this.busy = true;
    while (this.queue.length) {
      // far behind (a burst of 20): speed up, and flush the oldest without animation
      while (this.queue.length > 16) { const d = this.queue.shift(); if (d.commit) d.commit(d.p); }
      const n = this.queue.length;
      const sp = n > 10 ? 6 : n > 6 ? 3 : n > 3 ? 1.8 : 1;
      const it = this.queue.shift();
      this.notify();
      await this.play(it.p, sp);
      if (it.commit) it.commit(it.p);
    }
    this.busy = false; this.notify();
    if (this.opts.onIdle) this.opts.onIdle();
  };
  P.replay = function (p) { this.enqueue(p, null); };
  // flush everything without animation (used when the Live tab is hidden or on reset)
  P.clear = function () {
    this.run++;
    const rest = this.queue.splice(0);
    rest.forEach((d) => { if (d.commit) d.commit(d.p); });
    Array.prototype.forEach.call(this.stage.querySelectorAll('.rocket,.boom,.ring,.puff'), (e) => e.remove());
    this.idle(); this.notify();
  };

  window.RocketStage = RocketStage;
})();
