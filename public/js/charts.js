// Small SVG chart builders. No libraries, so the site works with no internet.
(function () {
  'use strict';
  const DARK = { t1: '#F2FAFA', t2: 'rgba(242,250,250,.72)', grid: 'rgba(242,250,250,.12)', air: '#00B4B8', enc: '#F2FAFA', theory: '#F2FAFA', c115: '#F2FAFA', c06: '#00B4B8', r115: '#00B4B8', r06: '#00B4B8', hole: '#171717' };
  const LIGHT = { t1: '#0D0D0D', t2: 'rgba(13,13,13,.75)', grid: 'rgba(13,13,13,.16)', air: '#007C80', enc: '#0D0D0D', theory: '#0D0D0D', c115: '#0D0D0D', c06: '#007C80', r115: '#007C80', r06: '#007C80', hole: '#F2FAFA' };
  const METHODS = ['NONE', 'XTEA', 'AES-CTR', 'AES-CCM'];
  const FONT = "font-family=\"'JetBrains Mono',Consolas,monospace\"";
  const has = (v) => v != null && isFinite(v);

  function niceStep(range, maxTicks) {
    const steps = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
    for (let i = 0; i < steps.length; i++) if (range / steps[i] <= maxTicks) return steps[i];
    return 1000;
  }
  function ticks(min, max, maxTicks) {
    const step = niceStep(max - min, maxTicks || 5);
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const out = [];
    for (let v = lo; v <= hi + 1e-9; v += step) out.push(+v.toFixed(4));
    return { lo: lo, hi: hi, list: out, step: step };
  }
  function ctx(T, fs) {
    fs = fs || 1;
    return {
      T: T,
      txt: function (x, y, s, anchor, size, fill, extra) {
        return '<text x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '" font-size="' + ((size || 11) * fs).toFixed(1) + '" fill="' + (fill || T.t2) + '" ' + FONT + ' ' + (extra || '') + '>' + s + '</text>';
      },
      grid: function (vals, yf, x0, x1, fmt) {
        let o = '';
        const self = this;
        vals.forEach(function (v) {
          const y = yf(v);
          o += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + T.grid + '" stroke-width="1"/>' + self.txt(x0 - 8, y + 4, fmt ? fmt(v) : v, 'end');
        });
        return o;
      }
    };
  }
  const f2 = (v) => Number(v).toFixed(2);

  // Grouped bars: processing time and air time side by side for each method
  function latGroup(enc, air, T, fs) {
    const c = ctx(T, fs);
    const maxV = Math.max.apply(null, air.concat(enc).filter(has).concat([1]));
    const tk = ticks(0, maxV * 1.12, 5), k = 230 / tk.hi;
    const y = (v) => 250 - v * k;
    let o = c.grid(tk.list, y, 56, 540);
    for (let i = 0; i < 4; i++) {
      const cx = 56 + 60.5 + 121 * i, d = (i * 0.12).toFixed(2);
      const anim = 'transform-box:fill-box;transform-origin:50% 100%;animation:grow .9s cubic-bezier(.2,.8,.2,1) both;animation-delay:' + d + 's';
      if (has(enc[i])) {
        const h = Math.max(enc[i] * k, 1.5);
        o += '<rect x="' + (cx - 38) + '" y="' + (250 - h).toFixed(1) + '" width="34" height="' + h.toFixed(1) + '" fill="' + T.enc + '" style="' + anim + '"/>' + c.txt(cx - 21, (250 - h - 6).toFixed(1), f2(enc[i]), 'middle', 11, T.t1, 'font-weight="700"');
      }
      if (has(air[i])) {
        const h = air[i] * k;
        o += '<rect x="' + (cx + 4) + '" y="' + (250 - h).toFixed(1) + '" width="34" height="' + h.toFixed(1) + '" fill="' + T.air + '" style="' + anim + '"/>' + c.txt(cx + 21, (250 - h - 6).toFixed(1), f2(air[i]), 'middle', 11, T.t1, 'font-weight="700"');
      }
      o += c.txt(cx, 272, METHODS[i], 'middle', 12, T.t1);
    }
    return o;
  }

  // Processing time only, magnified
  function encZoom(enc, T, fs) {
    const c = ctx(T, fs);
    const maxV = Math.max.apply(null, enc.filter(has).concat([0.05]));
    const k = 330 / maxV;
    let o = '';
    for (let i = 0; i < 4; i++) {
      const y = 36 + i * 52;
      o += c.txt(100, y + 19, METHODS[i], 'end', 12, T.t1);
      if (has(enc[i])) {
        const w = Math.max(enc[i] * k, 3);
        o += '<rect x="110" y="' + y + '" width="' + w.toFixed(1) + '" height="26" rx="3" fill="' + T.air + '" style="transform-box:fill-box;transform-origin:0 50%;animation:growx .9s cubic-bezier(.2,.8,.2,1) both;animation-delay:' + (i * 0.12).toFixed(2) + 's"/>' + c.txt((110 + w + 10).toFixed(1), y + 18, f2(enc[i]) + ' ms', 'start', 12, T.t1, 'font-weight="700"');
      }
    }
    return o;
  }

  // Two lines over packet number: CH 115 (squares) and CH 06 (dots)
  function lineChart(s115, s06, T, fs, fmt) {
    const c = ctx(T, fs);
    const all = s115.concat(s06).filter(has);
    const tk = ticks(0, Math.max.apply(null, all.concat([1])) * 1.05, 5);
    const n = Math.max(s115.length, s06.length, 2);
    const px = (i) => 56 + i * (484 / (n - 1));
    const py = (v) => 250 - v * (220 / tk.hi);
    let o = c.grid(tk.list, py, 56, 540, fmt);
    const labs = [1, Math.round(n / 4), Math.round(n / 2), Math.round(3 * n / 4), n].filter(function (v, i, a) { return v >= 1 && a.indexOf(v) === i; });
    labs.forEach(function (l) { o += c.txt(px(l - 1), 272, l); });
    o += c.txt(298, 292, 'packet # (latest ' + n + ' per channel)', 'middle', 10);
    function path(data, col, w) {
      const pts = data.map((v, i) => has(v) ? [px(i), py(v)] : null).filter(Boolean);
      if (pts.length < 2) return '';
      const d = pts.map((p, i) => (i ? 'L' : 'M') + ' ' + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      return '<path d="' + d + '" pathLength="1" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linejoin="round" stroke-dasharray="1" style="animation:draw 1.6s ease-out both"/>';
    }
    o += path(s115, T.c115, 2) + path(s06, T.c06, 3);
    s06.forEach(function (v, i) { if (has(v)) o += '<circle cx="' + px(i).toFixed(1) + '" cy="' + py(v).toFixed(1) + '" r="4" fill="' + T.c06 + '" style="animation:fade .4s both;animation-delay:1.4s"/>'; });
    s115.forEach(function (v, i) { if (has(v)) o += '<rect x="' + (px(i) - 3.5).toFixed(1) + '" y="' + (py(v) - 3.5).toFixed(1) + '" width="7" height="7" fill="' + T.c115 + '" style="animation:fade .4s both;animation-delay:1.4s"/>'; });
    return o;
  }

  const CX = (i) => 90 + 84 * i;
  function dots(vals, yf, T) {
    let o = '';
    vals.forEach(function (v, i) { if (has(v)) o += '<circle cx="' + CX(i) + '" cy="' + yf(v).toFixed(1) + '" r="6" fill="' + T.r115 + '" style="animation:pop .5s both;animation-delay:' + (0.6 + i * 0.12).toFixed(2) + 's;transform-box:fill-box;transform-origin:center"/>'; });
    return o;
  }
  function squares(vals, yf, T) {
    let o = '';
    vals.forEach(function (v, i) { if (has(v)) o += '<rect x="' + (CX(i) - 6) + '" y="' + (yf(v) - 6).toFixed(1) + '" width="12" height="12" fill="' + T.hole + '" stroke="' + T.r06 + '" stroke-width="3" style="animation:pop .5s both;animation-delay:' + (1.1 + i * 0.12).toFixed(2) + 's;transform-box:fill-box;transform-origin:center"/>'; });
    return o;
  }
  function dashed(vals, yf, T) {
    const pts = vals.map((v, i) => has(v) ? CX(i) + ',' + yf(v).toFixed(1) : null).filter(Boolean);
    return pts.length > 1 ? '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + T.theory + '" stroke-width="2.5" stroke-dasharray="8 6" style="animation:fade 1s both"/>' : '';
  }

  // MATLAB ideal latency (dashed) with board averages on top
  function overlayLat(theory, r115, r06, T, fs) {
    const c = ctx(T, fs);
    const all = theory.concat(r115, r06).filter(has);
    const mn = Math.min.apply(null, all), mx = Math.max.apply(null, all);
    const tk = ticks(Math.max(0, Math.floor(mn / 5) * 5 - 2), mx * 1.05, 5);
    const yf = (v) => 240 - (v - tk.lo) * 220 / (tk.hi - tk.lo);
    let o = c.grid(tk.list, yf, 48, 384);
    METHODS.forEach(function (m, i) { o += c.txt(CX(i), 262, m, 'middle', 10, T.t1); });
    return o + dashed(theory, yf, T) + dots(r115, yf, T) + squares(r06, yf, T);
  }
  // MATLAB ideal delivery rate with board averages on top
  function overlayPdr(t115, t06, r115, r06, T, fs) {
    const c = ctx(T, fs);
    const real = r115.concat(r06).filter(has);
    const mn = real.length ? Math.min.apply(null, real) : 95;
    const tk = ticks(Math.min(mn, 99) - 1, 100.5, 5);
    const hi = Math.max(tk.hi, 100.5);
    const yf = (v) => 240 - (v - tk.lo) * 220 / (hi - tk.lo);
    let o = c.grid(tk.list.filter((v) => v <= 100), yf, 48, 384, (v) => v + '%');
    METHODS.forEach(function (m, i) { o += c.txt(CX(i), 262, m, 'middle', 10, T.t1); });
    return o + dashed(t115, yf, T) + dashed(t06, yf, T) + dots(r115, yf, T) + squares(r06, yf, T);
  }

  window.Charts = { DARK: DARK, LIGHT: LIGHT, latGroup: latGroup, encZoom: encZoom, lineChart: lineChart, overlayLat: overlayLat, overlayPdr: overlayPdr };
})();
