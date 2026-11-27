(function () {
  var el = document.getElementById('splash');
  if (!el) return;
  var done = false, timers = [];
  function later(f, ms) { timers.push(setTimeout(f, ms)); }
  function hide() {
    if (done) return; done = true;
    timers.forEach(clearTimeout);
    el.classList.add('out');
    setTimeout(function () { el.remove(); }, 400);
  }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seen = false; try { seen = sessionStorage.getItem('aegis-splash') === '1'; sessionStorage.setItem('aegis-splash', '1'); } catch (e) {}
  if (seen) { el.remove(); return; }
  if (reduce || !el.animate) { later(hide, 800); }
  else { later(function () { el.classList.add('fin'); }, 4900); later(hide, 6800); }
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('sp-skip'); if (b) b.addEventListener('click', hide);
    document.addEventListener('keydown', hide, { once: true });
    if (!reduce && el.animate) scene();
  });

  function scene() {
    var S = document.getElementById('sp-scene');
    var cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    S.appendChild(cv);
    var ctx = cv.getContext('2d'), W, H, dpr = Math.min(2, devicePixelRatio || 1);
    function size() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); addEventListener('resize', size);
    var TEAL = '0,180,184', RED = '255,107,107', MONO = '"JetBrains Mono",Consolas,monospace';
    var t0 = performance.now(), parts = [], lasers = [], floaters = [], shake = 0, flash = 0, nodePulse = 0, wave = null, atkDead = 0;
    var rain = []; for (var c = 0; c < 26; c++) rain.push({ x: Math.random(), y: Math.random(), v: .05 + Math.random() * .12, ch: [] });
    function hex() { return ('0' + ((Math.random() * 256) | 0).toString(16)).slice(-2).toUpperCase(); }
    function ease(u) { return u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }
    function qb(a, c, b, f) { var g = 1 - f; return { x: g * g * a.x + 2 * g * f * c.x + f * f * b.x, y: g * g * a.y + 2 * g * f * c.y + f * f * b.y }; }
    function plane(t) {
      var u = Math.min(1, Math.max(0, t / 4800)), f = ease(u) * .9 + u * .1;
      var a = { x: -160, y: H * .74 }, c = { x: W * .46, y: -H * .02 }, b = { x: W + 180, y: H * .2 };
      var p = qb(a, c, b, f), q = qb(a, c, b, Math.min(1, f + .01)); p.ang = Math.atan2(q.y - p.y, q.x - p.x); return p;
    }
    var tg = function () { return { x: W - Math.min(110, W * .14), y: H * .64 }; };
    var at = function () { return { x: W * .36, y: H * .8 }; };
    var pk = [], doomed = { 1: 'CRC FAIL', 3: 'BAD TAG', 5: 'CRC FAIL' }, FLY = 1600;
    for (var i = 0; i < 7; i++) pk.push({ i: i, spawn: 500 + i * 430, done: false, hit: false, sx: 0, sy: 0, trail: [], rot: (Math.random() - .5) * .3, bytes: hex() + ' ' + hex() + ' ' + hex() });
    function burst(x, y, col, n, sp) { for (var k = 0; k < n; k++) { var a = Math.random() * 6.283, v = (.4 + Math.random()) * sp; parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 500 + Math.random() * 600, col: col, s: 1.5 + Math.random() * 3 }); } }
    function say(x, y, txt, col) { floaters.push({ x: x, y: y, txt: txt, col: col, life: 0 }); }
    function drawPlane(x, y, ang, s) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(s, s);
      var g = ctx.createRadialGradient(-38, 0, 0, -38, 0, 46); g.addColorStop(0, 'rgba(' + TEAL + ',.9)'); g.addColorStop(1, 'rgba(' + TEAL + ',0)');
      ctx.fillStyle = g; ctx.fillRect(-90, -50, 100, 100);
      ctx.shadowColor = 'rgba(' + TEAL + ',.8)'; ctx.shadowBlur = 24;
      ctx.beginPath(); ctx.moveTo(66, 0); ctx.lineTo(-28, -46); ctx.lineTo(-12, -9); ctx.lineTo(-38, 0); ctx.lineTo(-12, 9); ctx.lineTo(-28, 46); ctx.closePath();
      var f = ctx.createLinearGradient(-38, 0, 66, 0); f.addColorStop(0, '#007C80'); f.addColorStop(1, '#00B4B8'); ctx.fillStyle = f; ctx.fill();
      ctx.shadowBlur = 0; ctx.strokeStyle = '#F2FAFA'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(66, 0); ctx.lineTo(-12, -9); ctx.lineTo(-12, 9); ctx.closePath(); ctx.fillStyle = 'rgba(242,250,250,.22)'; ctx.fill();
      ctx.restore();
    }
    function drawPacket(x, y, rot, bytes, mode, a) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = a;
      var col = mode === 'bad' ? RED : TEAL;
      ctx.shadowColor = 'rgba(' + col + ',.9)'; ctx.shadowBlur = 16;
      ctx.fillStyle = 'rgba(13,13,13,.92)'; ctx.strokeStyle = 'rgba(' + col + ',1)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(-46, -24, 92, 48, 8); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(' + col + ',1)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-30, -7, 4.5, Math.PI, 0); ctx.stroke(); ctx.fillStyle = 'rgba(' + col + ',1)'; ctx.fillRect(-36, -7, 12, 9);
      ctx.font = '700 10px ' + MONO; ctx.fillStyle = mode === 'bad' ? 'rgb(' + RED + ')' : '#F2FAFA'; ctx.textAlign = 'left';
      ctx.fillText(mode === 'bad' ? 'CORRUPT' : 'AES-CCM', -18, -3);
      ctx.fillStyle = 'rgba(242,250,250,.7)'; ctx.font = '600 10px ' + MONO; ctx.fillText(bytes, -38, 14);
      ctx.restore();
    }
    function frame(now) {
      if (done) return;
      var t = now - t0, tgp = tg(), atp = at();
      ctx.save(); ctx.clearRect(0, 0, W, H);
      if (shake > 0.2) { ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= .9; }
      // grid floor
      var ga = Math.min(1, t / 700) * .5;
      ctx.strokeStyle = 'rgba(' + TEAL + ',' + (.12 * ga) + ')'; ctx.lineWidth = 1;
      var hy = H * .46; ctx.beginPath();
      for (var k = 1; k < 12; k++) { var yy = hy + (H - hy) * Math.pow(k / 12, 2); ctx.moveTo(0, yy); ctx.lineTo(W, yy); }
      for (var k = -12; k <= 12; k++) { ctx.moveTo(W / 2 + k * 18, hy); ctx.lineTo(W / 2 + k * W * .11, H); }
      ctx.stroke();
      // hex rain
      ctx.font = '12px ' + MONO; ctx.textAlign = 'center';
      rain.forEach(function (r) { r.y += r.v * .016; if (r.y > 1) { r.y = -.05; r.ch = []; } for (var n = 0; n < 8; n++) { if (!r.ch[n]) r.ch[n] = hex(); ctx.fillStyle = 'rgba(' + TEAL + ',' + (.05 + .12 * (1 - n / 8)) * ga + ')'; ctx.fillText(r.ch[n], r.x * W, (r.y - n * .03) * H); } });
      // Node B
      var np = 1 + nodePulse * .18; nodePulse *= .9;
      ctx.save(); ctx.translate(tgp.x, tgp.y); ctx.globalAlpha = Math.min(1, t / 500);
      ctx.strokeStyle = 'rgb(' + TEAL + ')'; ctx.shadowColor = 'rgba(' + TEAL + ',.8)'; ctx.shadowBlur = 14; ctx.lineWidth = 2.5;
      [34, 22, 10].forEach(function (r, n) { ctx.globalAlpha = Math.min(1, t / 500) * (1 - n * .25); ctx.beginPath(); ctx.arc(0, 0, r * np, 0, 6.283); ctx.stroke(); });
      var ph = (t / 900) % 1; ctx.globalAlpha = (1 - ph) * .5; ctx.beginPath(); ctx.arc(0, 0, 34 + ph * 34, 0, 6.283); ctx.stroke();
      ctx.shadowBlur = 0; ctx.globalAlpha = Math.min(1, t / 500); ctx.fillStyle = 'rgba(242,250,250,.75)'; ctx.font = '700 11px ' + MONO; ctx.fillText('NODE B', 0, 62); ctx.restore();
      // attacker
      var aa = Math.min(1, Math.max(0, (t - 700) / 500)) * (1 - atkDead);
      if (aa > 0) {
        ctx.save(); ctx.translate(atp.x + (atkDead ? 0 : 0), atp.y); ctx.globalAlpha = aa;
        if (atkDead > 0) ctx.translate((Math.random() - .5) * 8 * atkDead, 0);
        ctx.shadowColor = 'rgba(' + RED + ',.9)'; ctx.shadowBlur = 22; ctx.strokeStyle = 'rgb(' + RED + ')'; ctx.lineWidth = 2.5;
        ctx.beginPath(); for (var q = 0; q < 6; q++) { var an = q * 1.0472 - 1.5708; ctx.lineTo(Math.cos(an) * 44, Math.sin(an) * 44); } ctx.closePath(); ctx.fillStyle = 'rgba(' + RED + ',.1)'; ctx.fill(); ctx.stroke();
        ctx.save(); ctx.rotate(t / 900); ctx.setLineDash([8, 10]); ctx.beginPath(); ctx.arc(0, 0, 62, 0, 6.283); ctx.stroke(); ctx.restore();
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, 6.283); ctx.moveTo(0, -26); ctx.lineTo(0, -8); ctx.moveTo(0, 26); ctx.lineTo(0, 8); ctx.moveTo(-26, 0); ctx.lineTo(-8, 0); ctx.moveTo(26, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.shadowBlur = 0; ctx.fillStyle = 'rgb(' + RED + ')'; ctx.font = '700 11px ' + MONO; ctx.fillText('ATTACKER', 0, 82); ctx.restore();
      }
      // plane + packets
      var pp = plane(t);
      if (t < 5200) { ctx.globalAlpha = 1; drawPlane(pp.x, pp.y, pp.ang, Math.min(1.25, W / 760 + .5)); ctx.fillStyle = 'rgba(242,250,250,.8)'; ctx.font = '700 11px ' + MONO; ctx.fillText('NODE A', pp.x, pp.y + 66); }
      pk.forEach(function (p) {
        var lt = t - p.spawn; if (lt < 0 || p.done) return;
        if (!p.sx) { var e = plane(p.spawn); p.sx = e.x - Math.cos(e.ang) * 50; p.sy = e.y - Math.sin(e.ang) * 50 + 18; }
        var a = { x: p.sx, y: p.sy }, b = tgp, c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 110 };
        var f = Math.min(1, lt / FLY), pos = qb(a, c, b, f);
        if (doomed[p.i] && !p.hit && f >= .52) {
          p.hit = true; p.done = true;
          lasers.push({ x1: atp.x, y1: atp.y - 20, x2: pos.x, y2: pos.y, life: 0 });
          burst(pos.x, pos.y, RED, 26, .45); burst(pos.x, pos.y, TEAL, 10, .35); shake = 14; flash = 1; say(pos.x, pos.y - 34, doomed[p.i], RED);
          return;
        }
        if (f >= 1) { p.done = true; nodePulse = 1; burst(tgp.x, tgp.y, TEAL, 18, .3); say(tgp.x, tgp.y - 66, 'ACK ✓', TEAL); return; }
        p.trail.push(pos); if (p.trail.length > 14) p.trail.shift();
        for (var k = 0; k < p.trail.length; k++) { ctx.fillStyle = 'rgba(' + TEAL + ',' + (k / p.trail.length * .35) + ')'; ctx.beginPath(); ctx.arc(p.trail[k].x, p.trail[k].y, 2 + k * .25, 0, 6.283); ctx.fill(); }
        drawPacket(pos.x, pos.y, p.rot, p.bytes, 'ok', Math.min(1, lt / 200));
      });
      // lasers
      lasers.forEach(function (l) { l.life += 16; var a = Math.max(0, 1 - l.life / 260); if (a <= 0) return;
        ctx.save(); ctx.lineCap = 'round'; ctx.shadowColor = 'rgb(' + RED + ')'; ctx.shadowBlur = 24; ctx.strokeStyle = 'rgba(' + RED + ',' + a + ')'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(l.x1, l.y1); ctx.lineTo(l.x2, l.y2); ctx.stroke();
        ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,' + a + ')'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); });
      // particles
      parts = parts.filter(function (p) { p.life += 16; if (p.life > p.max) return false; p.x += p.vx * 16; p.y += p.vy * 16; p.vy += .0006 * 16;
        ctx.fillStyle = 'rgba(' + p.col + ',' + (1 - p.life / p.max) + ')'; ctx.fillRect(p.x, p.y, p.s, p.s); return true; });
      // floaters
      floaters = floaters.filter(function (f) { f.life += 16; if (f.life > 1100) return false; var a = 1 - f.life / 1100;
        ctx.font = '700 15px ' + MONO; ctx.fillStyle = 'rgba(' + f.col + ',' + a + ')'; ctx.textAlign = 'center'; ctx.fillText(f.txt, f.x, f.y - f.life * .03); return true; });
      // red flash
      if (flash > .02) { ctx.fillStyle = 'rgba(' + RED + ',' + flash * .12 + ')'; ctx.fillRect(0, 0, W, H); flash *= .86; }
      // shield awakening: teal shockwave kills the attacker
      if (t > 3700 && !wave) { wave = { t: t }; burst(atp.x, atp.y, RED, 40, .5); say(atp.x, atp.y - 90, 'BLOCKED', TEAL); shake = 10; }
      if (wave) { var wu = Math.min(1, (t - wave.t) / 1100), r = ease(wu) * Math.hypot(W, H) * .75; atkDead = Math.min(1, wu * 3);
        ctx.save(); ctx.strokeStyle = 'rgba(' + TEAL + ',' + (1 - wu) + ')'; ctx.shadowColor = 'rgb(' + TEAL + ')'; ctx.shadowBlur = 30; ctx.lineWidth = 5 * (1 - wu) + 1; ctx.beginPath(); ctx.arc(W / 2, H / 2, r, 0, 6.283); ctx.stroke(); ctx.restore(); }
      ctx.restore();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
})();
