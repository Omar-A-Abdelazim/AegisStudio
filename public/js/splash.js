(function () {
  var el = document.getElementById('splash');
  if (!el) return;
  var done = false;
  function hide() {
    if (done) return; done = true;
    el.classList.add('out');
    setTimeout(function () { el.remove(); }, 400);
  }
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seen = false; try { seen = sessionStorage.getItem('aegis-splash') === '1'; sessionStorage.setItem('aegis-splash', '1'); } catch (e) {}
  if (seen) { el.remove(); return; }
  setTimeout(hide, reduce ? 700 : 4000);
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('sp-skip'); if (b) b.addEventListener('click', hide);
    document.addEventListener('keydown', hide, { once: true });
  });
})();
