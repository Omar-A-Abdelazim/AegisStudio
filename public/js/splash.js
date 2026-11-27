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
  else { later(function () { el.classList.add('fin'); }, 4600); later(hide, 6200); }
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('sp-skip'); if (b) b.addEventListener('click', hide);
    document.addEventListener('keydown', hide, { once: true });
    if (!reduce && el.animate) scene();
  });

  function scene() {
    var S = document.getElementById('sp-scene');
    var W = innerWidth, H = innerHeight, ns = 'http://www.w3.org/2000/svg';
    function mk(cls, html, x, y) {
      var d = document.createElement('div'); d.className = cls; if (html) d.innerHTML = html;
      d.style.transform = 'translate(' + x + 'px,' + y + 'px)'; S.appendChild(d); return d;
    }
    // Node B target on the right, attacker bottom centre, Node A plane flies across the top
    var tx = W - Math.min(90, W * 0.14), ty = H * 0.55;
    var ax = W * 0.5, ay = H - Math.min(110, H * 0.2);
    var tgt = mk('sp-a', '<svg width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="22" fill="none" stroke="#00B4B8" stroke-width="2.5"/><circle cx="28" cy="28" r="12" fill="none" stroke="#00B4B8" stroke-width="2.5" opacity=".6"/><circle cx="28" cy="28" r="4" fill="#00B4B8"/></svg><div class="sp-lbl">Node B</div>', tx - 28, ty - 28);
    var atk = mk('sp-a', '<svg width="60" height="60" viewBox="0 0 60 60"><polygon points="30,4 54,17 54,43 30,56 6,43 6,17" fill="rgba(255,107,107,.12)" stroke="#FF6B6B" stroke-width="2.5"/><circle cx="30" cy="30" r="11" fill="none" stroke="#FF6B6B" stroke-width="2.5"/><path d="M30 14v9M30 37v9M14 30h9M37 30h9" stroke="#FF6B6B" stroke-width="2.5" stroke-linecap="round"/></svg><div class="sp-lbl" style="color:#FF6B6B">Attacker</div>', ax - 30, ay - 30);
    atk.style.opacity = 0; tgt.style.opacity = 0;
    atk.animate([{ opacity: 0, transform: 'translate(' + (ax - 30) + 'px,' + (ay - 10) + 'px)' }, { opacity: 1, transform: 'translate(' + (ax - 30) + 'px,' + (ay - 30) + 'px)' }], { duration: 500, delay: 700, fill: 'forwards', easing: 'cubic-bezier(.16,1,.3,1)' });
    tgt.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 300, fill: 'forwards' });
    var py = H * 0.26, px0 = -80, px1 = W + 80, T = 3600, t0 = 400;
    var plane = mk('sp-a', '<svg width="64" height="40" viewBox="0 0 64 40"><path d="M2 20L62 4 44 36 33 24z" fill="#00B4B8"/><path d="M33 24L62 4 26 27z" fill="#007C80"/></svg><div class="sp-lbl">Node A</div>', px0, py);
    plane.animate([{ transform: 'translate(' + px0 + 'px,' + py + 'px)' }, { transform: 'translate(' + px1 + 'px,' + py + 'px)' }], { duration: T, delay: t0, fill: 'forwards', easing: 'linear' });
    var svg = document.createElementNS(ns, 'svg'); svg.id = 'sp-beam';
    var ln = document.createElementNS(ns, 'line'); svg.appendChild(ln); S.appendChild(svg);
    function hex() { var s = []; for (var i = 0; i < 4; i++) s.push(('0' + ((Math.random() * 256) | 0).toString(16)).slice(-2).toUpperCase()); return s.join(' '); }
    var N = 9, doomed = { 2: 'CRC FAIL', 4: 'BAD TAG', 6: 'CRC FAIL', 7: 'BAD TAG' }, FLY = 1300;
    for (var i = 0; i < N; i++) (function (i) {
      var spawn = t0 + 300 + i * 360;
      var fr = (spawn - t0) / T, sx = px0 + (px1 - px0) * fr + 20, sy = py + 34;
      later(function () {
        var p = mk('sp-pk', hex(), sx, sy);
        var dx = tx - sx, dy = ty - sy;
        function at(f) { return 'translate(' + (sx + dx * f) + 'px,' + (sy + dy * f) + 'px)'; }
        var fly = p.animate([{ transform: at(0), opacity: 0 }, { transform: at(.08), opacity: 1 }, { transform: at(1), opacity: 1 }], { duration: FLY, fill: 'forwards', easing: 'linear' });
        if (doomed[i]) {
          later(function () {
            var f = 0.55, hx = sx + dx * f, hy = sy + dy * f;
            ln.setAttribute('x1', ax); ln.setAttribute('y1', ay - 10); ln.setAttribute('x2', hx + 30); ln.setAttribute('y2', hy + 10);
            ln.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
            fly.cancel(); p.style.transform = at(f); p.classList.add('bad'); p.textContent = doomed[i];
            var b = mk('sp-boom', '', hx + 30, hy + 10);
            b.animate([{ opacity: .9, transform: 'translate(' + (hx + 30) + 'px,' + (hy + 10) + 'px) scale(.4)' }, { opacity: 0, transform: 'translate(' + (hx + 30) + 'px,' + (hy + 10) + 'px) scale(2.6)' }], { duration: 500, fill: 'forwards', easing: 'cubic-bezier(.16,1,.3,1)' });
            p.animate([{ transform: at(f) + ' rotate(0deg)', opacity: 1 }, { transform: 'translate(' + (hx + 14) + 'px,' + (hy + 20) + 'px) rotate(-8deg)', opacity: 1, offset: .2 }, { transform: 'translate(' + (hx + 30) + 'px,' + (hy + 150) + 'px) rotate(24deg)', opacity: 0 }], { duration: 900, fill: 'forwards', easing: 'cubic-bezier(.7,0,.84,0)' });
          }, FLY * 0.55);
        } else {
          later(function () {
            p.classList.add('ok'); p.textContent = 'ACK';
            tgt.animate([{ transform: 'translate(' + (tx - 28) + 'px,' + (ty - 28) + 'px) scale(1)' }, { transform: 'translate(' + (tx - 28) + 'px,' + (ty - 28) + 'px) scale(1.12)' }, { transform: 'translate(' + (tx - 28) + 'px,' + (ty - 28) + 'px) scale(1)' }], { duration: 260 });
            p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' });
          }, FLY);
        }
      }, spawn);
    })(i);
  }
})();
