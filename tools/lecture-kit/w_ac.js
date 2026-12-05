/* Units II (AC power) and III (frequency response) figures and widgets */
(function () {
  'use strict';
  var EE = window.EE, W = EE.widgets, C = EE.C, S = EE.S, f = EE.f, h = EE.h;
  var D = Math.PI / 180;

  /** simple x-y plot. series: [{pts:[[x,y]], color, w, dash, fill}], o: {w,h,logx,xlab,ylab,ymin,ymax,xmin,xmax,marks:[{x,label,color}],hlines:[{y,label,color}],zero}} */
  EE.plot = function (series, o) {
    o = o || {};
    var Wd = o.w || 520, Hh = o.h || 240, L = 52, R = 14, T = 14, B = 34;
    var xs = [], ys = [];
    series.forEach(function (s) { s.pts.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    var x0 = o.xmin != null ? o.xmin : Math.min.apply(null, xs), x1 = o.xmax != null ? o.xmax : Math.max.apply(null, xs);
    var y0 = o.ymin != null ? o.ymin : Math.min.apply(null, ys), y1 = o.ymax != null ? o.ymax : Math.max.apply(null, ys);
    if (y1 === y0) { y1 += 1; y0 -= 1; }
    var lg = function (x) { return o.logx ? Math.log10(x) : x; };
    var X = function (x) { return L + (lg(x) - lg(x0)) / (lg(x1) - lg(x0)) * (Wd - L - R); };
    var Y = function (y) { return T + (y1 - y) / (y1 - y0) * (Hh - T - B); };
    var s = S.open(Wd, Hh, 'role="img" aria-label="' + (o.aria || 'graph') + '"');
    s += '<rect x="' + L + '" y="' + T + '" width="' + (Wd - L - R) + '" height="' + (Hh - T - B) + '" fill="none" stroke="var(--line)"/>';
    // ticks
    var yt = niceTicks(y0, y1, 5);
    yt.forEach(function (t) { s += S.line(L, Y(t), Wd - R, Y(t), 'k-grid') + S.text(L - 6, Y(t) + 4, f(t, 2), 'k-tiny', 'end'); });
    if (o.logx) {
      for (var e = Math.floor(Math.log10(x0)); e <= Math.ceil(Math.log10(x1)); e++) {
        var xv = Math.pow(10, e); if (xv < x0 || xv > x1) continue;
        s += S.line(X(xv), T, X(xv), Hh - B, 'k-grid') + S.text(X(xv), Hh - B + 14, fmtSI(xv), 'k-tiny', 'middle');
      }
    } else niceTicks(x0, x1, 6).forEach(function (t) { s += S.line(X(t), T, X(t), Hh - B, 'k-grid') + S.text(X(t), Hh - B + 14, f(t, 2), 'k-tiny', 'middle'); });
    if (o.zero && y0 < 0 && y1 > 0) s += S.line(L, Y(0), Wd - R, Y(0), 'k-thin');
    (o.hlines || []).forEach(function (hl) { s += '<line x1="' + L + '" y1="' + Y(hl.y) + '" x2="' + (Wd - R) + '" y2="' + Y(hl.y) + '" stroke="var(--' + (hl.color || 'gold') + ')" stroke-dasharray="5 4" stroke-width="1.5"/>' + (hl.label ? S.text(Wd - R - 4, Y(hl.y) - 5, hl.label, 'k-tiny', 'end', 'fill="var(--' + (hl.color || 'gold') + ')"') : ''); });
    series.forEach(function (sr) {
      var d = sr.pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(Math.max(y0, Math.min(y1, p[1]))).toFixed(1); }).join('');
      if (sr.fill) s += '<path d="' + d + 'L' + X(sr.pts[sr.pts.length - 1][0]) + ',' + Y(0) + 'L' + X(sr.pts[0][0]) + ',' + Y(0) + 'Z" fill="var(--' + sr.color + ')" opacity=".12"/>';
      s += '<path d="' + d + '" fill="none" stroke="var(--' + sr.color + ')" stroke-width="' + (sr.w || 2.2) + '"' + (sr.dash ? ' stroke-dasharray="6 5"' : '') + '/>';
      if (sr.label) { var p = sr.pts[Math.floor(sr.pts.length * (sr.lpos || 0.85))]; s += S.text(X(p[0]), Y(p[1]) - 7, sr.label, 'k-vl', 'middle', 'fill="var(--' + sr.color + ')"'); }
    });
    (o.marks || []).forEach(function (m) { s += '<line x1="' + X(m.x) + '" y1="' + T + '" x2="' + X(m.x) + '" y2="' + (Hh - B) + '" stroke="var(--' + (m.color || 'violet') + ')" stroke-width="1.6" stroke-dasharray="' + (m.dash ? '4 4' : '0') + '"/>' + (m.label ? S.text(X(m.x) + 4, T + 12 + (m.dy || 0), sb(m.label), 'k-tiny', 'start', 'fill="var(--' + (m.color || 'violet') + ')"') : ''); });
    (o.points || []).forEach(function (p) { s += '<circle cx="' + X(p.x) + '" cy="' + Y(p.y) + '" r="5" fill="var(--' + (p.color || 'violet') + ')"/>'; });
    if (o.xlab) s += S.text((L + Wd - R) / 2, Hh - 4, sb(o.xlab), 'k-val', 'middle');
    if (o.ylab) s += S.text(12, T + (Hh - T - B) / 2, o.ylab, 'k-val', 'middle', 'transform="rotate(-90 12 ' + (T + (Hh - T - B) / 2) + ')"');
    return s + S.close();
  };
  function sb(t) { return String(t).replace(/_([A-Za-z0-9]+)/g, '<tspan dy="3" font-size="9">$1</tspan><tspan dy="-3"></tspan>'); }
  function niceTicks(a, b, n) {
    var span = b - a, step = Math.pow(10, Math.floor(Math.log10(span / n))), err = n / span * step;
    if (err <= 0.15) step *= 10; else if (err <= 0.35) step *= 5; else if (err <= 0.75) step *= 2;
    var out = [], t = Math.ceil(a / step) * step;
    for (; t <= b + 1e-9; t += step) out.push(+t.toFixed(10));
    return out;
  }
  function fmtSI(x) { return x >= 1e6 ? x / 1e6 + 'M' : x >= 1e3 ? x / 1e3 + 'k' : String(x); }

  /* ---- circuit pictures ---- */
  function lab(t) { return String(t).replace(/_([A-Za-z0-9]+)/g, '<tspan dy="4" font-size="10">$1</tspan><tspan dy="-4"></tspan>'); }
  function seriesCircuit(parts, o) { // parts: [{kind:'R'|'L'|'C'|'Z', label}], source on the left
    o = o || {};
    var n = parts.length, Wd = 140 + n * 120, s = S.open(Wd, 170, 'role="img" aria-label="series circuit"');
    s += S.src(50, 85, 20, o.v || 'V', 'left') + S.path('M50,65 V30 H90') + S.path('M50,105 V140 H' + (Wd - 30) + ' V30');
    var x = 90;
    parts.forEach(function (p) {
      if (p.kind === 'L') s += S.line(x, 30, x + 25, 30) + S.coil(x + 25, 30, 5, false, 14) + S.line(x + 95, 30, x + 120, 30) + S.text(x + 60, 60, lab(p.label), 'k-lbl', 'middle');
      else if (p.kind === 'C') s += S.line(x, 30, x + 54, 30) + S.line(x + 54, 14, x + 54, 46) + S.line(x + 66, 14, x + 66, 46) + S.line(x + 66, 30, x + 120, 30) + S.text(x + 60, 64, lab(p.label), 'k-lbl', 'middle');
      else s += S.imp(x, 30, x + 120, 30, '', null, 60) + S.text(x + 60, 62, lab(p.label), 'k-lbl', 'middle');
      x += 120;
    });
    s += S.line(x, 30, Wd - 30, 30);
    if (o.i) s += S.arrow(60, 22, 84, 22, 'red', 2) + S.text(72, 14, 'I', 'k-cur', 'middle');
    return s + S.close();
  }
  EE.seriesCircuit = seriesCircuit;
  W.seriesCircuit = function (el, a) {
    var parts = (a.parts || 'R,L').split(',').map(function (k) { return { kind: k.trim()[0], label: k.trim() }; });
    EE.still(el, seriesCircuit(parts, { i: true, v: a.v }), a.caption || '');
  };

  /* ===== U2A: v, i and p over a cycle ===== */
  W.powerWave = function (el) {
    var F = EE.frame(el, 'Power over one cycle: move the angle between v and i',
      'p = v·i. Where v and i have the same sign, p is positive (the load takes energy); where they differ, p is negative (energy goes back). The average — the dashed line — is P = VI cos θ.');
    var th = 36.87, Vm = 100, Im = 10;
    var ro = h('div');
    function draw() {
      var pv = [], pi = [], pp = [];
      for (var a = 0; a <= 720; a += 4) {
        var v = Vm * Math.sin(a * D), i = Im * Math.sin((a - th) * D);
        pv.push([a, v]); pi.push([a, i * Vm / Im * 0.8]); pp.push([a, v * i / (Vm * Im) * Vm]);
      }
      var P = Vm * Im / 2 * Math.cos(th * D);
      F.fig.innerHTML = EE.plot([{ pts: pp, color: 'accent', fill: true, w: 2.8, label: 'p', lpos: 0.12 }, { pts: pv, color: 'blue', label: 'v', lpos: 0.38 }, { pts: pi, color: 'red', label: 'i', lpos: 0.6 }],
        { w: 560, h: 260, ymin: -Vm * 1.05, ymax: Vm * 1.6, xlab: 'ωt (degrees)', zero: true, hlines: [{ y: P / (Vm * Im) * Vm, label: 'average = P', color: 'violet' }] }) +
        '<div class="eew-cap">i drawn to a different scale; p scaled so that V<sub>m</sub>I<sub>m</sub> = ' + Vm + '</div>';
      ro.innerHTML = EE.readout([['θ (i lags v by)', f(th) + '°'], ['pf = cos θ', f(Math.cos(th * D), 3) + (th > 0 ? ' lagging' : th < 0 ? ' leading' : '')],
        ['P = ½V<sub>m</sub>I<sub>m</sub> cos θ', f(P) + ' W', 'hi'], ['p max = ½V<sub>m</sub>I<sub>m</sub>(1 + cos θ)', f(Vm * Im / 2 * (1 + Math.cos(th * D))) + ' W'], ['p min', f(Vm * Im / 2 * (Math.cos(th * D) - 1)) + ' W']]);
    }
    EE.buttons(F.ctl, [{ label: 'Resistor (θ = 0)', on: function () { set(0); } }, { label: 'Inductor (90°)', on: function () { set(90); } }, { label: 'Capacitor (−90°)', on: function () { set(-90); } }]);
    var sl = EE.slider(F.ctl, { label: 'θ', min: -90, max: 90, step: 0.5, value: th, unit: '°' }, function (v) { th = v; draw(); });
    function set(v) { th = v; sl.set(v); draw(); }
    F.ctl.appendChild(ro); draw();
  };

  /* ===== U2B: impedance triangle ↔ power triangle ===== */
  W.triangles = function (el) {
    var F = EE.frame(el, 'Impedance triangle → power triangle',
      'Multiply every side of the impedance triangle by I²: R → P, X → Q, Z → S. Same shape, same angle θ. Make X negative (capacitive) and both triangles flip downward.');
    var R = 8, X = 6, V = 200;
    var ro = h('div');
    function tri(a, b, labs, title, unitScale) {
      var m = Math.max(Math.abs(a), Math.abs(b), 1e-9), k = 150 / m, x0 = 40, y0 = b >= 0 ? 190 : 50;
      var s = S.open(260, 240, 'role="img" aria-label="' + title + '"');
      var px = x0 + a * k, qy = y0 - b * k;
      s += S.arrow(x0, y0, px, y0, 'accent', 3) + S.arrow(px, y0, px, qy, 'red', 3) + S.arrow(x0, y0, px, qy, 'violet', 3);
      s += S.text((x0 + px) / 2, y0 + (b >= 0 ? 20 : -10), labs[0], 'k-vl', 'middle', 'fill="var(--accent)"') + S.text(px + 6, (y0 + qy) / 2, labs[1], 'k-vl', 'start', 'fill="var(--red)"');
      s += S.text((x0 + px) / 2 - 10, (y0 + qy) / 2 - 6, labs[2], 'k-vl', 'end', 'fill="var(--violet)"') + S.text(130, 18, title, 'k-val', 'middle');
      return s + S.close();
    }
    function draw() {
      var Z = Math.hypot(R, X), I = V / Z, P = I * I * R, Q = I * I * X, Sx = V * I;
      F.fig.innerHTML = '<div class="two">' + tri(R, X, ['R', 'X', '|Z|'], 'Impedance triangle (Ω)') + tri(P, Q, ['P', 'Q', 'S'], 'Power triangle (×I²)') + '</div>' +
        seriesCircuit([{ kind: 'R', label: 'R' }, { kind: X >= 0 ? 'L' : 'C', label: X >= 0 ? 'X_L' : 'X_C' }], { i: true });
      ro.innerHTML = EE.readout([['I = V/|Z|', f(I) + ' A'], ['P = I²R', f(P) + ' W', 'hi'], ['Q = I²X', f(Q) + ' var', 'hi'], ['S = VI', f(Sx) + ' VA', 'hi'],
        ['pf = P/S', f(P / Sx, 3) + (X > 0 ? ' lagging' : X < 0 ? ' leading' : '')], ['rf = Q/S', f(Q / Sx, 3)]]);
    }
    EE.slider(F.ctl, { label: 'V', min: 50, max: 480, step: 5, value: V, unit: 'V' }, function (v) { V = v; draw(); });
    EE.slider(F.ctl, { label: 'R', min: 0.5, max: 40, step: 0.5, value: R, unit: 'Ω' }, function (v) { R = v; draw(); });
    EE.slider(F.ctl, { label: 'X', min: -40, max: 40, step: 0.5, value: X, unit: 'Ω' }, function (v) { X = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  /* ===== U2C: add the triangles of several loads ===== */
  function parallelLoads(n, labels) {
    var Wd = 120 + n * 120, s = S.open(Wd, 170, 'role="img" aria-label="loads in parallel"');
    s += S.src(50, 90, 20, 'V', 'left') + S.path('M50,70 V30 H' + (Wd - 40) + ' M50,110 V150 H' + (Wd - 40));
    for (var i = 0; i < n; i++) { var x = 140 + i * 120; s += S.dot(x, 30) + S.dot(x, 150) + '<rect x="' + (x - 14) + '" y="58" width="28" height="64" rx="3" class="k-box"/>' + S.line(x, 30, x, 58) + S.line(x, 122, x, 150) + S.text(x + 20, 95, labels[i], 'k-lbl'); }
    return s + S.close();
  }
  W.sumLoads = function (el) {
    var F = EE.frame(el, 'Three loads: add the P’s and the Q’s, not the |S|’s',
      'Each coloured triangle is one load. Placed tip-to-tail they build the total triangle (purple). A leading load (negative Q) points down and cancels part of the others’ Q.');
    var L = [[4, 3], [2, 0], [3, -2]];
    var ro = h('div');
    function draw() {
      var Wd = 520, Hh = 260, P = 0, Q = 0;
      L.forEach(function (l) { P += l[0]; Q += l[1]; });
      var maxX = Math.max(P, 1), qs = [0], cq = 0; L.forEach(function (l) { cq += l[1]; qs.push(cq); });
      var qmin = Math.min.apply(null, qs), qmax = Math.max.apply(null, qs), span = Math.max(qmax - qmin, maxX * 0.3);
      var k = Math.min(420 / maxX, 190 / span), x = 40, y = 30 + qmax * k, s = S.open(Wd, Hh, 'role="img" aria-label="adding power triangles"');
      var cols = ['red', 'gold', 'blue'], x0 = x, y0 = y;
      L.forEach(function (l, i) {
        var nx = x + l[0] * k, ny = y - l[1] * k;
        s += S.arrow(x, y, nx, y, cols[i], 2.4) + S.arrow(nx, y, nx, ny, cols[i], 2.4) + S.arrow(x, y, nx, ny, cols[i], 1.4, true);
        s += S.text((x + nx) / 2, y + 16, 'S' + (i + 1), 'k-vl', 'middle', 'fill="var(--' + cols[i] + ')"');
        x = nx; y = ny;
      });
      s += S.arrow(x0, y0, x, y, 'violet', 3.4) + S.text((x0 + x) / 2 - 10, (y0 + y) / 2 - 10, 'S total', 'k-vl', 'end', 'fill="var(--violet)"');
      F.fig.innerHTML = s + S.close() + parallelLoads(3, ['1', '2', '3']);
      var St = Math.hypot(P, Q), sumAbs = L.reduce(function (a, l) { return a + Math.hypot(l[0], l[1]); }, 0);
      ro.innerHTML = EE.readout([['P total', f(P) + ' kW', 'hi'], ['Q total', f(Q) + ' kvar', 'hi'], ['|S| total', f(St) + ' kVA', 'hi'], ['pf', f(P / St, 3) + (Q > 0 ? ' lagging' : Q < 0 ? ' leading' : '')],
        ['|S₁| + |S₂| + |S₃| (wrong!)', f(sumAbs) + ' kVA', 'warn']]);
    }
    ['Load 1', 'Load 2', 'Load 3'].forEach(function (n, i) {
      F.ctl.appendChild(h('div', { class: 'eew-sl-l', style: 'font-weight:650;margin-top:4px' }, n));
      EE.slider(F.ctl, { label: 'P', min: 0, max: 10, step: 0.1, value: L[i][0], unit: 'kW' }, function (v) { L[i][0] = v; draw(); });
      EE.slider(F.ctl, { label: 'Q', min: -8, max: 8, step: 0.1, value: L[i][1], unit: 'kvar' }, function (v) { L[i][1] = v; draw(); });
    });
    F.ctl.appendChild(ro); draw();
  };

  /* ===== U2D: power-factor correction ===== */
  W.pfCorrect = function (el) {
    var F = EE.frame(el, 'Add a capacitor: Q shrinks, P stays, the current drops',
      'The capacitor supplies −Q<sub>C</sub> locally, so the line no longer carries that reactive current. P (what the motor actually uses) does not change. Push the target to 1.0 and see how much more capacitor the last few points cost.');
    var P = 10, pf1 = 0.7, pf2 = 0.95, V = 230, fz = 60;
    var ro = h('div');
    function draw() {
      var t1 = Math.acos(pf1), t2 = Math.acos(pf2), Q1 = P * Math.tan(t1), Q2 = P * Math.tan(t2), Qc = Q1 - Q2;
      var Cf = Qc * 1000 / (2 * Math.PI * fz * V * V), I1 = P * 1000 / (V * pf1), I2 = P * 1000 / (V * pf2);
      var Wd = 440, Hh = 260, k = Math.min(300 / P, 200 / Math.max(Q1, 1e-9)), x0 = 50, y0 = 230;
      var s = S.open(Wd, Hh, 'role="img" aria-label="power triangle before and after correction"');
      s += S.arrow(x0, y0, x0 + P * k, y0, 'accent', 3) + S.text(x0 + P * k / 2, y0 + 20, 'P = ' + f(P) + ' kW', 'k-vl', 'middle', 'fill="var(--accent)"');
      s += S.arrow(x0 + P * k, y0, x0 + P * k, y0 - Q1 * k, 'red', 2, true) + S.arrow(x0, y0, x0 + P * k, y0 - Q1 * k, 'red', 2, true) + S.text(x0 + P * k + 6, y0 - Q1 * k + 4, 'before: Q₁', 'k-vl', 'start', 'fill="var(--red)"');
      s += S.arrow(x0 + P * k + 18, y0 - Q1 * k, x0 + P * k + 18, y0 - Q2 * k, 'blue', 3) + S.text(x0 + P * k + 24, y0 - (Q1 + Q2) / 2 * k, '−Q<tspan dy="3" font-size="10">C</tspan>', 'k-vl', 'start', 'fill="var(--blue)"');
      s += S.arrow(x0, y0, x0 + P * k, y0 - Q2 * k, 'violet', 3.2) + S.text(x0 + P * k / 2 - 6, y0 - Q2 * k / 2 + 22, 'after', 'k-vl', 'middle', 'fill="var(--violet)"');
      F.fig.innerHTML = s + S.close() + (function () {
        var c = S.open(440, 150, 'role="img" aria-label="capacitor in parallel with the load"');
        c += S.src(40, 75, 18, 'V', 'left') + S.path('M40,57 V25 H360 M40,93 V125 H360') + S.text(70, 18, 'line current I', 'k-val');
        c += S.dot(200, 25) + S.dot(200, 125) + S.line(200, 25, 200, 66) + S.line(184, 66, 216, 66) + S.line(184, 78, 216, 78) + S.line(200, 78, 200, 125) + S.text(222, 76, 'C (added)', 'k-lbl', 'start', 'fill="var(--blue)"');
        c += S.line(360, 25, 360, 45) + '<rect x="330" y="45" width="60" height="60" rx="30" class="k-box"/>' + S.text(360, 80, 'M', 'k-lbl', 'middle') + S.line(360, 105, 360, 125) + S.text(400, 80, 'motor load', 'k-val');
        return c + S.close();
      })();
      ro.innerHTML = EE.readout([['Q<sub>C</sub> = P(tan θ₁ − tan θ₂)', f(Qc, 3) + ' kvar', 'hi'], ['C = Q<sub>C</sub>/(2πfV²)', f(Cf * 1e6) + ' μF', 'hi'],
        ['Line current before', f(I1) + ' A'], ['Line current after', f(I2) + ' A', 'hi'], ['Current saved', f((1 - I2 / I1) * 100, 1) + ' %']]);
    }
    EE.slider(F.ctl, { label: 'P', min: 1, max: 100, step: 1, value: P, unit: 'kW' }, function (v) { P = v; draw(); });
    EE.slider(F.ctl, { label: 'pf before', min: 0.3, max: 0.99, step: 0.01, value: pf1 }, function (v) { pf1 = v; if (pf2 < pf1) pf2 = pf1; draw(); });
    EE.slider(F.ctl, { label: 'pf target', min: 0.5, max: 1, step: 0.01, value: pf2 }, function (v) { pf2 = Math.max(v, pf1); draw(); });
    EE.slider(F.ctl, { label: 'V', min: 110, max: 480, step: 5, value: V, unit: 'V' }, function (v) { V = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  /* ===== U2E: maximum power transfer ===== */
  W.maxPower = function (el) {
    var F = EE.frame(el, 'Find the load that takes the most power',
      'Thévenin source from the Unit I T-network. Drag R<sub>L</sub> and X<sub>L</sub> and watch P. The peak is at Z<sub>L</sub> = Z<sub>th</sub>* (R<sub>L</sub> = R<sub>th</sub>, X<sub>L</sub> = −X<sub>th</sub>).');
    var V1 = C.r(100, 0), V2 = C.r(50, 30), Z1 = [4, 3], Z2 = [3, -4];
    var Vth = C.sub(V1, C.mul(C.div(C.sub(V1, V2), C.add(Z1, Z2)), Z1)), Zth = C.div(C.mul(Z1, Z2), C.add(Z1, Z2));
    var RL = 1, XL = 0;
    var ro = h('div');
    function Pof(r, x) { var I = C.div(Vth, C.add(Zth, [r, x])), m = C.abs(I); return m * m * r; }
    function draw() {
      var pts = [], best = Zth[0];
      for (var r = 0.05; r <= 10; r += 0.05) pts.push([r, Pof(r, XL)]);
      var Pmax = C.abs(Vth) * C.abs(Vth) / (4 * Zth[0]);
      var s = S.open(480, 150, 'role="img" aria-label="Thevenin equivalent with load"') + '<g transform="translate(40,0)">' + S.src(40, 75, 18, 'V<tspan dy="4" font-size="10">th</tspan>', 'left') + S.path('M40,57 V25 H80') +
        S.imp(80, 25, 210, 25, 'Z<tspan dy="4" font-size="10">th</tspan>', EE.rect(Zth, 'Ω'), 64) + S.path('M210,25 H330 V45') + '<rect x="318" y="45" width="24" height="60" rx="3" class="k-box" style="stroke:var(--violet)"/>' +
        S.text(352, 70, 'Z<tspan dy="4" font-size="10">L</tspan>', 'k-lbl', 'start', 'fill="var(--violet)"') + S.text(352, 92, EE.rect([RL, XL], 'Ω'), 'k-val') + S.path('M330,105 V125 H40 V93') + '</g>' + S.close();
      F.fig.innerHTML = s + EE.plot([{ pts: pts, color: 'accent', w: 2.6 }], { w: 440, h: 220, xmin: 0, xmax: 10, ymin: 0, ymax: Pmax * 1.1, xlab: 'R_L (Ω) at the chosen X_L', ylab: 'P (W)',
        hlines: [{ y: Pmax, label: 'P max', color: 'violet' }], marks: [{ x: Zth[0], label: 'R_th', color: 'gold', dash: true }], points: [{ x: RL, y: Pof(RL, XL), color: 'red' }] });
      var P = Pof(RL, XL);
      ro.innerHTML = EE.readout([['V<sub>th</sub>', EE.pol(Vth, 'V')], ['Z<sub>th</sub>', EE.rect(Zth, 'Ω')], ['P in the load', f(P) + ' W', 'hi'], ['P max (Z<sub>L</sub> = Z<sub>th</sub>*)', f(Pmax) + ' W'], ['Efficiency of transfer', f(P / Pmax * 100, 1) + ' % of max']]);
    }
    EE.buttons(F.ctl, [{ label: 'Set Z<sub>L</sub> = Z<sub>th</sub>*', on: function () { RL = Zth[0]; XL = -Zth[1]; a.set(RL); b.set(XL); draw(); } }]);
    var a = EE.slider(F.ctl, { label: 'R<sub>L</sub>', min: 0.05, max: 10, step: 0.01, value: RL, unit: 'Ω' }, function (v) { RL = v; draw(); });
    var b = EE.slider(F.ctl, { label: 'X<sub>L</sub>', min: -6, max: 6, step: 0.01, value: XL, unit: 'Ω' }, function (v) { XL = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  /* ===== U3A: parallel resonance (coil ∥ C) ===== */
  W.parallelRes = function (el) {
    var F = EE.frame(el, 'Tune the frequency: watch the line current dip',
      'The coil current lags, the capacitor current leads. At f<sub>r</sub> the capacitor current cancels the vertical part of the coil current, the line current is in phase with V and at its smallest. Video example: 25 Ω, 0.5 H, 5 μF.');
    var R = 25, L = 0.5, Cc = 5e-6, V = 100, fr = 0;
    var ro = h('div');
    function Zat(fq) { var w = 2 * Math.PI * fq, Yl = C.inv([R, w * L]), Yc = [0, w * Cc]; return C.inv(C.add(Yl, Yc)); }
    var fq;
    function draw() {
      fr = Math.sqrt(1 / (L * Cc) - (R * R) / (L * L)) / (2 * Math.PI);
      var w = 2 * Math.PI * fq, IL = C.div([V, 0], [R, w * L]), IC = [0, V * w * Cc], I = C.add(IL, IC);
      var pts = [], lo = fr / 4, hi = fr * 4;
      for (var g = Math.log10(lo); g <= Math.log10(hi); g += 0.01) { var x = Math.pow(10, g); pts.push([x, C.abs(Zat(x))]); }
      var sc = Math.max(C.abs(IL), C.abs(IC), C.abs(I)) * 1.1;
      var circ = (function () {
        var s = S.open(360, 170, 'role="img" aria-label="coil in parallel with a capacitor"');
        s += S.src(40, 85, 18, 'V', 'left') + S.path('M40,67 V25 H260 M40,103 V145 H260') + S.dot(150, 25) + S.dot(150, 145) + S.dot(260, 25) + S.dot(260, 145);
        s += S.imp(150, 25, 150, 82, '', null, 30) + S.text(162, 58, 'R', 'k-lbl') + S.coil(150, 82, 4, true, 14) + S.line(150, 138, 150, 145) + S.text(162, 118, 'L', 'k-lbl');
        s += S.line(260, 25, 260, 78) + S.line(244, 78, 276, 78) + S.line(244, 90, 276, 90) + S.line(260, 90, 260, 145) + S.text(284, 88, 'C', 'k-lbl');
        s += S.arrow(70, 17, 100, 17, 'violet', 2) + S.text(85, 12, 'I', 'k-cur', 'middle', 'fill="var(--violet)"');
        return s + S.close();
      })();
      F.fig.innerHTML = '<div class="two">' + circ + EE.phasors([{ z: [sc / 1.15, 0], color: 'muted', faint: true, label: 'V' }, { z: IL, color: 'red', label: 'I<tspan dy="3" font-size="9">coil</tspan>' },
        { z: IC, from: IL, color: 'blue', dash: true }, { z: IC, color: 'blue', label: 'I<tspan dy="3" font-size="9">C</tspan>' }, { z: I, color: 'violet', w: 3.4, label: 'I' }], { size: 240, scale: sc }) + '</div>' +
        EE.plot([{ pts: pts, color: 'accent', w: 2.6 }], { w: 520, h: 200, logx: true, ymin: 0, xlab: 'frequency (Hz)', ylab: '|Z| (Ω)', marks: [{ x: fr, label: 'f_r', color: 'gold', dash: true }], points: [{ x: fq, y: C.abs(Zat(fq)), color: 'red' }] });
      ro.innerHTML = EE.readout([['f<sub>r</sub> = (1/2π)√(1/LC − R²/L²)', f(fr) + ' Hz', 'hi'], ['Z<sub>r</sub> = L/RC', f(L / (R * Cc)) + ' Ω'], ['At ' + f(fq) + ' Hz: |Z|', f(C.abs(Zat(fq))) + ' Ω'],
        ['Line current I', EE.pol(I, 'A'), 'hi']]);
    }
    fr = Math.sqrt(1 / (L * Cc) - (R * R) / (L * L)) / (2 * Math.PI); fq = fr * 0.7;
    var fs = EE.slider(F.ctl, { label: 'f', min: Math.log10(fr / 4), max: Math.log10(fr * 4), step: 0.001, value: Math.log10(fq), fmt: function (v) { return f(Math.pow(10, v)); }, unit: 'Hz' }, function (v) { fq = Math.pow(10, v); draw(); });
    EE.buttons(F.ctl, [{ label: 'Go to f<sub>r</sub>', on: function () { fq = fr; fs.set(Math.log10(fr)); draw(); } }]);
    F.ctl.appendChild(ro); draw();
  };

  /* ===== U3B: series resonance ===== */
  W.seriesRes = function (el) {
    var F = EE.frame(el, 'Series RLC: the current peak, Q and bandwidth',
      'Lower R and the peak gets taller and narrower (higher Q, smaller bandwidth). At f<sub>r</sub>, V<sub>L</sub> and V<sub>C</sub> cancel exactly — and each can be Q times the supply voltage.');
    var R = 20, L = 0.1, Cc = 1e-6, V = 10, fq;
    var ro = h('div');
    function Iat(x) { var w = 2 * Math.PI * x; return V / Math.hypot(R, w * L - 1 / (w * Cc)); }
    function draw() {
      var fr = 1 / (2 * Math.PI * Math.sqrt(L * Cc)), Q = 2 * Math.PI * fr * L / R, BW = fr / Q;
      var f1 = fr * (Math.sqrt(1 + 1 / (4 * Q * Q)) - 1 / (2 * Q)), f2 = f1 + BW;
      var pts = []; for (var g = Math.log10(fr / 5); g <= Math.log10(fr * 5); g += 0.004) { var x = Math.pow(10, g); pts.push([x, Iat(x)]); }
      var w = 2 * Math.PI * fq, Z = [R, w * L - 1 / (w * Cc)], I = C.div([V, 0], Z);
      var VR = C.sc(I, R), VL = C.mul(I, [0, w * L]), VC = C.mul(I, [0, -1 / (w * Cc)]);
      var sc = Math.max(C.abs(VL), C.abs(VC), V) * 1.1;
      F.fig.innerHTML = EE.plot([{ pts: pts, color: 'accent', w: 2.6 }], { w: 520, h: 220, logx: true, ymin: 0, ymax: V / R * 1.1, xlab: 'frequency (Hz)', ylab: 'I (A)',
        hlines: [{ y: V / R / Math.SQRT2, label: '0.707 I max', color: 'gold' }], marks: [{ x: f1, label: 'f₁', color: 'gold', dash: true }, { x: f2, label: 'f₂', color: 'gold', dash: true }, { x: fr, label: 'f_r', color: 'violet', dy: 14 }],
        points: [{ x: fq, y: Iat(fq), color: 'red' }] }) +
        '<div class="two">' + seriesCircuit([{ kind: 'R', label: 'R' }, { kind: 'L', label: 'L' }, { kind: 'C', label: 'C' }], { i: true }) +
        EE.phasors([{ z: VR, color: 'accent', label: 'V<tspan dy="3" font-size="9">R</tspan>' }, { z: VL, from: VR, color: 'red', label: 'V<tspan dy="3" font-size="9">L</tspan>' }, { z: VC, from: C.add(VR, VL), color: 'blue', label: 'V<tspan dy="3" font-size="9">C</tspan>' }, { z: [V, 0], color: 'violet', w: 1.6, dash: true, label: 'V' }], { size: 230, scale: sc }) + '</div>';
      ro.innerHTML = EE.readout([['f<sub>r</sub> = 1/(2π√LC)', f(fr) + ' Hz', 'hi'], ['Q = ω<sub>r</sub>L/R', f(Q)], ['BW = f<sub>r</sub>/Q', f(BW) + ' Hz'], ['f₁, f₂', f(f1) + ', ' + f(f2) + ' Hz'],
        ['At ' + f(fq) + ' Hz: I', f(C.abs(I), 4) + ' A', 'hi'], ['|V<sub>L</sub>|, |V<sub>C</sub>|', f(C.abs(VL)) + ', ' + f(C.abs(VC)) + ' V']]);
    }
    var fr0 = 1 / (2 * Math.PI * Math.sqrt(L * Cc)); fq = fr0 * 0.8;
    var fs = EE.slider(F.ctl, { label: 'f', min: Math.log10(fr0 / 5), max: Math.log10(fr0 * 5), step: 0.001, value: Math.log10(fq), fmt: function (v) { return f(Math.pow(10, v)); }, unit: 'Hz' }, function (v) { fq = Math.pow(10, v); draw(); });
    EE.slider(F.ctl, { label: 'R', min: 1, max: 200, step: 1, value: R, unit: 'Ω' }, function (v) { R = v; draw(); });
    EE.buttons(F.ctl, [{ label: 'Go to f<sub>r</sub>', on: function () { fq = fr0; fs.set(Math.log10(fr0)); draw(); } }]);
    F.ctl.appendChild(ro); draw();
  };

  /* ===== U3C: RC filter with live waves ===== */
  W.rcFilter = function (el) {
    var F = EE.frame(el, 'Send a sine wave through the filter',
      'Pick a frequency. Below f<sub>c</sub> the low-pass output follows the input; above it the output shrinks and lags. The high-pass does the opposite. At exactly f<sub>c</sub> both outputs are 0.707 of the input (−3 dB), 45° apart from it.');
    var R = 1000, Cc = 0.1e-6, kind = 'lp', fq;
    var ro = h('div');
    function H(x) { var w = 2 * Math.PI * x, d = [1, w * R * Cc]; return kind === 'lp' ? C.inv(d) : C.div([0, w * R * Cc], d); }
    function draw() {
      var fc = 1 / (2 * Math.PI * R * Cc);
      var pts = []; for (var g = Math.log10(fc / 100); g <= Math.log10(fc * 100); g += 0.02) { var x = Math.pow(10, g); pts.push([x, 20 * Math.log10(C.abs(H(x)))]); }
      var Hq = H(fq), gdb = 20 * Math.log10(C.abs(Hq)), ph = C.ang(Hq);
      var vin = [], vout = [];
      for (var a = 0; a <= 720; a += 5) { vin.push([a, Math.sin(a * D)]); vout.push([a, C.abs(Hq) * Math.sin((a + ph) * D)]); }
      var circ = (function () {
        var s = S.open(400, 150, 'role="img" aria-label="RC filter"');
        s += S.text(20, 64, 'v<tspan dy="4" font-size="10">in</tspan>', 'k-lbl') + '<circle cx="50" cy="30" r="4" class="k-box"/><circle cx="50" cy="120" r="4" class="k-box"/>';
        if (kind === 'lp') {
          s += S.imp(54, 30, 220, 30, 'R', null, 64) + S.line(220, 30, 320, 30) + S.dot(250, 30) + S.line(250, 30, 250, 66) + S.line(234, 66, 266, 66) + S.line(234, 78, 266, 78) + S.line(250, 78, 250, 120) + S.text(274, 76, 'C', 'k-lbl');
        } else {
          s += S.line(54, 30, 120, 30) + S.line(120, 14, 120, 46) + S.line(132, 14, 132, 46) + S.line(132, 30, 320, 30) + S.text(126, 64, 'C', 'k-lbl', 'middle') + S.dot(250, 30) + S.imp(250, 30, 250, 120, '', null, 46) + S.text(264, 80, 'R', 'k-lbl');
        }
        s += S.line(54, 120, 320, 120) + S.dot(250, 120) + '<circle cx="320" cy="30" r="4" class="k-box"/><circle cx="320" cy="120" r="4" class="k-box"/>' + S.text(334, 80, 'v<tspan dy="4" font-size="10">out</tspan>', 'k-lbl');
        return s + S.close();
      })();
      F.fig.innerHTML = '<div class="two">' + circ + EE.plot([{ pts: vin, color: 'blue', label: 'in', lpos: 0.1 }, { pts: vout, color: 'red', w: 2.8, label: 'out', lpos: 0.36 }], { w: 400, h: 190, ymin: -1.1, ymax: 1.1, zero: true, xlab: 'ωt (degrees)' }) + '</div>' +
        EE.plot([{ pts: pts, color: 'accent', w: 2.6 }], { w: 520, h: 200, logx: true, ymin: -42, ymax: 3, xlab: 'frequency (Hz)', ylab: 'gain (dB)', hlines: [{ y: -3, label: '−3 dB', color: 'gold' }],
          marks: [{ x: fc, label: 'f_c', color: 'gold', dash: true }], points: [{ x: fq, y: Math.max(-42, gdb), color: 'red' }] });
      ro.innerHTML = EE.readout([['f<sub>c</sub> = 1/(2πRC)', f(fc) + ' Hz', 'hi'], ['|H| at ' + f(fq) + ' Hz', f(C.abs(Hq), 4)], ['Gain', f(gdb, 2) + ' dB', 'hi'], ['Phase', f(ph, 1) + '°']]);
    }
    var fc0 = 1 / (2 * Math.PI * R * Cc); fq = fc0;
    EE.buttons(F.ctl, [{ label: 'Low-pass', group: 'k', active: true, on: function () { kind = 'lp'; draw(); } }, { label: 'High-pass', group: 'k', on: function () { kind = 'hp'; draw(); } }]);
    EE.slider(F.ctl, { label: 'f', min: Math.log10(fc0 / 100), max: Math.log10(fc0 * 100), step: 0.001, value: Math.log10(fq), fmt: function (v) { return f(Math.pow(10, v)); }, unit: 'Hz' }, function (v) { fq = Math.pow(10, v); draw(); });
    F.ctl.appendChild(ro); draw();
  };
})();
