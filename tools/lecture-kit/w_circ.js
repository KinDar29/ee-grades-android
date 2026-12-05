/* Figures and widgets for Units IV (coupled circuits), VI (per unit, symmetrical components), VII (two-ports) */
(function () {
  'use strict';
  var EE = window.EE, W = EE.widgets, C = EE.C, S = EE.S, f = EE.f, h = EE.h;
  function sub(t) { return String(t).replace(/_([A-Za-z0-9′]+)/g, '<tspan dy="4" font-size="10">$1</tspan><tspan dy="-4"></tspan>'); }

  /* ======================= Unit IV ======================= */

  // two coils (vertical bumps) with optional dots; returns svg pieces. x1,x2 = coil x; y = top; n turns
  function coilPair(x1, x2, y, n, dots, core) {
    var s = S.coil(x1, y, n, true, 14) + S.coil(x2, y, n, true, 14);
    // flip the right coil so bumps face left
    s = S.coil(x1, y, n, true, 14) + S.path(coilD(x2, y, n, 14));
    if (core) s += S.line((x1 + x2) / 2 - 5, y - 4, (x1 + x2) / 2 - 5, y + n * 14 + 4, 'k-wire') + S.line((x1 + x2) / 2 + 5, y - 4, (x1 + x2) / 2 + 5, y + n * 14 + 4, 'k-wire');
    if (dots) {
      s += '<circle cx="' + (x1 + 16) + '" cy="' + (dots[0] === 'top' ? y + 2 : y + n * 14 - 2) + '" r="4.5" fill="var(--text)"/>';
      s += '<circle cx="' + (x2 - 16) + '" cy="' + (dots[1] === 'top' ? y + 2 : y + n * 14 - 2) + '" r="4.5" fill="var(--text)"/>';
    }
    return s;
  }
  function coilD(x, y, n, size) { var d = 'M' + x + ',' + y; for (var i = 0; i < n; i++) d += ' a' + size / 2 + ',' + size / 2 + ' 0 0 0 0,' + size; return d; }

  /* Unit IV A: flux linkage and k */
  W.coupledFlux = function (el) {
    var F = EE.frame(el, 'How much of coil 1’s flux reaches coil 2?',
      'Raise k and more of coil 1’s flux lines (red) also pass through coil 2 — that shared flux is what induces a voltage there. k = 1: no leakage. M = k√(L₁L₂) and v₂ = M di₁/dt.');
    var k = 0.8, L1 = 0.6, L2 = 0.16, didt = 600;
    var ro = h('div');
    function draw() {
      var Wd = 520, Hh = 260, s = S.open(Wd, Hh, 'role="img" aria-label="flux of two coupled coils"');
      var x1 = 170, x2 = 350, y = 80, n = 6;
      var nl = 6, link = Math.round(k * nl);
      for (var i = 0; i < nl; i++) {
        var lk = i < link, rx = lk ? 150 + i * 9 : 46 + i * 7, ry = 56 + i * 9;
        var cx = lk ? (x1 + x2) / 2 : x1;
        s += '<ellipse cx="' + cx + '" cy="' + (y + 42) + '" rx="' + rx + '" ry="' + ry + '" fill="none" stroke="var(--' + (lk ? 'red' : 'gold') + ')" stroke-width="1.6" stroke-dasharray="' + (lk ? '0' : '5 4') + '" opacity=".75"/>';
      }
      s += '<g>' + S.coil(x1, y, n, true, 14) + S.path(coilD(x2, y, n, 14)) + '</g>';
      s += S.line(x1, y, x1, y - 22) + S.line(x1, y + n * 14, x1, y + n * 14 + 22) + S.line(x2, y, x2, y - 22) + S.line(x2, y + n * 14, x2, y + n * 14 + 22);
      s += S.text(x1 - 20, 40, 'coil 1 (i₁)', 'k-lbl', 'end') + S.text(x2 + 20, 40, 'coil 2', 'k-lbl');
      s += S.text(Wd / 2, Hh - 8, link + ' of ' + nl + ' flux lines link both coils (Φ₁₂) · ' + (nl - link) + ' leak (Φ₁₁)', 'k-val', 'middle');
      F.fig.innerHTML = s + S.close();
      var M = k * Math.sqrt(L1 * L2);
      ro.innerHTML = EE.readout([['M = k√(L₁L₂)', f(M, 4) + ' H', 'hi'], ['v₂ = M di₁/dt', f(M * didt) + ' V', 'hi'], ['N₂/N₁ = √(L₂/L₁)', f(Math.sqrt(L2 / L1), 4)]]);
    }
    EE.slider(F.ctl, { label: 'k', min: 0, max: 1, step: 0.01, value: k }, function (v) { k = v; draw(); });
    EE.slider(F.ctl, { label: 'L₁', min: 0.05, max: 2, step: 0.01, value: L1, unit: 'H' }, function (v) { L1 = v; draw(); });
    EE.slider(F.ctl, { label: 'L₂', min: 0.05, max: 2, step: 0.01, value: L2, unit: 'H' }, function (v) { L2 = v; draw(); });
    EE.slider(F.ctl, { label: 'di₁/dt', min: 0, max: 2000, step: 10, value: didt, unit: 'A/s' }, function (v) { didt = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  /* Unit IV B: energy with aiding / opposing currents */
  W.coupledEnergy = function (el) {
    var F = EE.frame(el, 'Stored energy: do the fluxes add or oppose?',
      'Both currents into the dots → fluxes add → +M I₁I₂. One in, one out → −M I₁I₂. Try k = 1 with opposing currents: the total never goes below zero — that is why k cannot exceed 1.');
    var L1 = 0.4, L2 = 0.9, k = 0.5, I1 = 5, I2 = 3, aid = true;
    var ro = h('div'), bars = h('div', { class: 'eew-bars' });
    function fig() {
      var s = S.open(420, 210, 'role="img" aria-label="two coupled coils with dots"');
      s += coilPair(150, 270, 50, 6, ['top', 'top']);
      s += S.line(150, 50, 150, 30) + S.line(150, 134, 150, 160) + S.line(270, 50, 270, 30) + S.line(270, 134, 270, 160);
      s += S.arrow(120, 24, 145, 24, 'red', 2) + S.text(112, 28, 'i₁', 'k-cur', 'end');
      if (aid) s += S.arrow(300, 24, 275, 24, 'red', 2) + S.text(306, 28, 'i₂ (into dot)', 'k-cur');
      else s += S.arrow(275, 24, 300, 24, 'red', 2) + S.text(306, 28, 'i₂ (out of dot)', 'k-cur');
      s += S.text(210, 196, aid ? 'fluxes add: W = ½L₁i₁² + ½L₂i₂² + M i₁i₂' : 'fluxes oppose: W = ½L₁i₁² + ½L₂i₂² − M i₁i₂', 'k-val', 'middle');
      return s + S.close();
    }
    function bar(lab, v, m) {
      var w = Math.min(50, Math.abs(v) / m * 50);
      return '<div class="eew-bar"><b>' + lab + '</b><div class="t"><b></b><i class="' + (v < 0 ? 'neg' : '') + '" style="' + (v < 0 ? 'right:50%;' : 'left:50%;') + 'width:' + w + '%"></i></div><span>' + f(v, 3) + ' J</span></div>';
    }
    function draw() {
      var M = k * Math.sqrt(L1 * L2), a = 0.5 * L1 * I1 * I1, b = 0.5 * L2 * I2 * I2, c = (aid ? 1 : -1) * M * I1 * I2, T = a + b + c;
      var m = Math.max(a + b + Math.abs(c), 0.001);
      F.fig.innerHTML = fig();
      bars.innerHTML = bar('½L₁i₁²', a, m) + bar('½L₂i₂²', b, m) + bar('±Mi₁i₂', c, m) + bar('W', T, m);
      ro.innerHTML = EE.readout([['M = k√(L₁L₂)', f(M, 4) + ' H'], ['Total energy W', f(T, 4) + ' J', T < 1e-9 ? 'warn' : 'hi']]);
    }
    EE.buttons(F.ctl, [{ label: 'Both into dots', group: 'a', active: true, on: function () { aid = true; draw(); } }, { label: 'One out of its dot', group: 'a', on: function () { aid = false; draw(); } }]);
    EE.slider(F.ctl, { label: 'k', min: 0, max: 1, step: 0.01, value: k }, function (v) { k = v; draw(); });
    EE.slider(F.ctl, { label: 'i₁', min: 0, max: 10, step: 0.1, value: I1, unit: 'A' }, function (v) { I1 = v; draw(); });
    EE.slider(F.ctl, { label: 'i₂', min: 0, max: 10, step: 0.1, value: I2, unit: 'A' }, function (v) { I2 = v; draw(); });
    F.ctl.appendChild(bars); F.ctl.appendChild(ro); draw();
  };

  /* Unit IV C: series / parallel aiding & opposing */
  W.coupledSeries = function (el) {
    var F = EE.frame(el, 'Coupled coils in series and in parallel',
      'Aiding: current enters both dots, the mutual flux adds, L goes up by 2M. Opposing: one dot is reversed, L goes down by 2M. The same idea, with ∓2M in the denominator, gives the parallel case.');
    var L1 = 0.2, L2 = 0.15, M = 0.125, mode = 'sa';
    var ro = h('div');
    function fig() {
      var s = S.open(460, 200, 'role="img" aria-label="coupled coils connection"');
      if (mode[0] === 's') {
        s += S.line(40, 60, 100, 60) + S.coil(100, 60, 5, false, 14) + S.line(170, 60, 250, 60) + S.coil(250, 60, 5, false, 14) + S.line(320, 60, 420, 60);
        s += '<circle cx="104" cy="44" r="4.5" fill="var(--text)"/>';
        s += '<circle cx="' + (mode === 'sa' ? 254 : 316) + '" cy="44" r="4.5" fill="var(--text)"/>';
        s += S.text(135, 98, 'L₁', 'k-lbl', 'middle') + S.text(285, 98, 'L₂', 'k-lbl', 'middle') + S.path('M135,30 C170,6 250,6 285,30', 'k-thin', 'stroke-dasharray="4 4"') + S.text(210, 16, 'M', 'k-lbl', 'middle');
        s += S.arrow(50, 48, 80, 48, 'red', 2) + S.text(46, 44, 'i', 'k-cur', 'end');
        s += S.text(230, 150, mode === 'sa' ? 'Series aiding: i enters both dots' : 'Series opposing: i enters one dot, leaves the other', 'k-val', 'middle');
      } else {
        s += S.line(60, 40, 400, 40) + S.line(60, 170, 400, 170) + S.dot(160, 40) + S.dot(160, 170) + S.dot(300, 40) + S.dot(300, 170);
        s += S.coil(160, 70, 5, true, 14) + S.line(160, 40, 160, 70) + S.line(160, 140, 160, 170);
        s += S.path(coilD(300, 70, 5, 14)) + S.line(300, 40, 300, 70) + S.line(300, 140, 300, 170);
        s += '<circle cx="176" cy="74" r="4.5" fill="var(--text)"/>';
        s += '<circle cx="284" cy="' + (mode === 'pa' ? 74 : 136) + '" r="4.5" fill="var(--text)"/>';
        s += S.text(140, 110, 'L₁', 'k-lbl', 'end') + S.text(320, 110, 'L₂', 'k-lbl') + S.text(230, 110, 'M', 'k-lbl', 'middle');
        s += S.text(230, 196, mode === 'pa' ? 'Parallel aiding: dots on the same side' : 'Parallel opposing: dots on opposite sides', 'k-val', 'middle');
      }
      return s + S.close();
    }
    function draw() {
      var sg = (mode === 'sa' || mode === 'pa') ? 1 : -1, L;
      if (mode[0] === 's') L = L1 + L2 + 2 * sg * M; else L = (L1 * L2 - M * M) / (L1 + L2 - 2 * sg * M);
      F.fig.innerHTML = fig();
      var k = M / Math.sqrt(L1 * L2);
      ro.innerHTML = EE.readout([[mode[0] === 's' ? 'L<sub>eq</sub> = L₁ + L₂ ' + (sg > 0 ? '+' : '−') + ' 2M' : 'L<sub>eq</sub> = (L₁L₂ − M²)/(L₁ + L₂ ' + (sg > 0 ? '−' : '+') + ' 2M)', f(L, 4) + ' H', 'hi'],
        ['k = M/√(L₁L₂)', f(k, 3), k > 1 ? 'warn' : '']]) + (k > 1 ? '<div class="eew-note warn">k &gt; 1 is impossible: lower M.</div>' : '');
    }
    EE.buttons(F.ctl, [{ label: 'Series aiding', group: 'm', active: true, on: function () { mode = 'sa'; draw(); } }, { label: 'Series opposing', group: 'm', on: function () { mode = 'so'; draw(); } },
      { label: 'Parallel aiding', group: 'm', on: function () { mode = 'pa'; draw(); } }, { label: 'Parallel opposing', group: 'm', on: function () { mode = 'po'; draw(); } }]);
    EE.slider(F.ctl, { label: 'L₁', min: 0.01, max: 6, step: 0.01, value: L1, unit: 'H' }, function (v) { L1 = v; draw(); });
    EE.slider(F.ctl, { label: 'L₂', min: 0.01, max: 6, step: 0.01, value: L2, unit: 'H' }, function (v) { L2 = v; draw(); });
    EE.slider(F.ctl, { label: 'M', min: 0, max: 4, step: 0.005, value: M, unit: 'H' }, function (v) { M = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  function twoMeshCoupled(vals) {
    var s = S.open(560, 220, 'role="img" aria-label="two meshes coupled by mutual inductance"');
    s += S.src(50, 110, 20, 'V', 'left') + S.path('M50,90 V40 H120') + S.imp(120, 40, 220, 40, 'Z₁', vals && vals.z1, 60) + S.path('M220,40 H250 V70');
    s += S.coil(250, 70, 5, true, 14) + S.path('M250,140 V180 H50 V130');
    s += S.path(coilD(330, 70, 5, 14)) + S.path('M330,70 V40 H380') + S.imp(380, 40, 500, 40, '', null, 60) + S.path('M500,40 V180 H330 V140');
    s += S.text(440, 22, 'Z₂ (load)', 'k-lbl', 'middle') + (vals && vals.z2 ? S.text(440, 70, vals.z2, 'k-val', 'middle') : '');
    s += '<circle cx="266" cy="74" r="4.5" fill="var(--text)"/><circle cx="314" cy="74" r="4.5" fill="var(--text)"/>';
    s += S.text(290, 112, 'M', 'k-lbl', 'middle') + S.text(236, 112, 'L₁', 'k-lbl', 'end') + S.text(344, 112, 'L₂', 'k-lbl');
    s += '<path d="M128,150 A28,28 0 1 1 174,152" fill="none" stroke="var(--blue)" stroke-width="2" marker-end="url(#' + S._id + 'blue)"/>' + S.text(150, 130, 'I₁', 'k-vl', 'middle', 'fill="var(--blue)"');
    s += '<path d="M400,150 A28,28 0 1 1 446,152" fill="none" stroke="var(--blue)" stroke-width="2" marker-end="url(#' + S._id + 'blue)"/>' + S.text(422, 130, 'I₂', 'k-vl', 'middle', 'fill="var(--blue)"');
    return s + S.close();
  }
  W.twoMeshCoupled = function (el) { EE.still(el, twoMeshCoupled(), 'Two meshes coupled only through M: KVL in each mesh gets a ±jωM term from the other mesh current.'); };

  /* Unit IV C: reflected impedance */
  W.reflected = function (el) {
    var F = EE.frame(el, 'What the source “sees”: reflected impedance',
      'The secondary loop is not connected by wire, yet it changes the primary current. Its effect is the reflected impedance (ωM)²/Z₂ added in series with Z₁. Open the secondary (Z₂ → large) and the effect disappears.');
    var R1 = 4, X1 = 8, Xm = 3, R2 = 10, X2 = 5, V = 100;
    var ro = h('div');
    function draw() {
      var Z1 = [R1, X1], Z2 = [R2, X2], Zr = C.div([Xm * Xm, 0], Z2), Zin = C.add(Z1, Zr), I1 = C.div([V, 0], Zin);
      F.fig.innerHTML = twoMeshCoupled({ z1: EE.rect(Z1, 'Ω'), z2: EE.rect(Z2, 'Ω') }) +
        (function () {
          var s = S.open(560, 140, 'role="img" aria-label="equivalent circuit seen by the source"');
          s += S.text(280, 16, 'What the source sees:', 'k-val', 'middle');
          s += S.src(50, 84, 18, 'V', 'left') + S.path('M50,66 V44 H110') + S.imp(110, 44, 240, 44, '', null, 70) + S.text(175, 76, 'Z₁', 'k-lbl', 'middle') + S.path('M240,44 H270');
          s += '<g style="--wire:var(--violet)">' + S.imp(270, 44, 430, 44, '', null, 90) + '</g>' + S.text(350, 76, '(ωM)²/Z₂ = ' + EE.rect(Zr, 'Ω'), 'k-lbl', 'middle', 'fill="var(--violet)"');
          s += S.path('M430,44 H470 V124 H50 V102') + S.text(480, 90, 'same I₁', 'k-val');
          return s + S.close();
        })();
      ro.innerHTML = EE.readout([['Reflected (ωM)²/Z₂', EE.rect(Zr, 'Ω'), 'hi'], ['Z<sub>in</sub> = Z₁ + (ωM)²/Z₂', EE.rect(Zin, 'Ω')], ['I₁ = V/Z<sub>in</sub>', EE.pol(I1, 'A'), 'hi']]);
    }
    EE.slider(F.ctl, { label: 'ωM', min: 0, max: 15, step: 0.1, value: Xm, unit: 'Ω' }, function (v) { Xm = v; draw(); });
    EE.slider(F.ctl, { label: 'R₂', min: 0.5, max: 100, step: 0.5, value: R2, unit: 'Ω' }, function (v) { R2 = v; draw(); });
    EE.slider(F.ctl, { label: 'X₂', min: -50, max: 50, step: 0.5, value: X2, unit: 'Ω' }, function (v) { X2 = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  /* Unit IV D: ideal transformer */
  function xfmr(o) {
    o = o || {};
    var s = S.open(600, 230, 'role="img" aria-label="ideal transformer with a load"');
    s += S.src(50, 115, 20, 'V₁', 'left') + S.path('M50,95 V50 H' + (o.rs ? 90 : 220));
    if (o.rs) s += S.imp(90, 50, 200, 50, 'R<tspan dy="4" font-size="10">s</tspan>', o.rs, 56) + S.line(200, 50, 220, 50);
    s += S.path('M220,50 V70') + S.coil(220, 70, 6, true, 14) + S.path('M220,154 V180 H50 V135');
    s += S.line(290, 60, 290, 165) + S.line(300, 60, 300, 165);
    s += S.path(coilD(370, 70, 6, 14)) + S.path('M370,70 V50 H540 V90');
    s += '<rect x="528" y="90" width="24" height="56" rx="3" class="k-box"/>' + S.text(562, 124, 'Z<tspan dy="4" font-size="10">L</tspan>', 'k-lbl') + S.path('M540,146 V180 H370 V154');
    s += '<circle cx="236" cy="74" r="4.5" fill="var(--text)"/><circle cx="354" cy="74" r="4.5" fill="var(--text)"/>';
    s += S.text(205, 118, 'N₁', 'k-lbl', 'end') + S.text(385, 118, 'N₂', 'k-lbl');
    s += S.arrow(120, 38, 150, 38, 'red', 2) + S.text(135, 30, 'I₁', 'k-cur', 'middle') + S.arrow(420, 38, 450, 38, 'red', 2) + S.text(435, 30, 'I₂', 'k-cur', 'middle');
    s += S.text(295, 215, 'ideal core: k = 1, no losses', 'k-val', 'middle');
    if (o.vals) s += S.text(470, 210, o.vals, 'k-val', 'middle');
    return s + S.close();
  }
  W.xfmrCircuit = function (el) { EE.still(el, xfmr(), 'Ideal transformer: the dots mark terminals that are positive at the same time. V₂/V₁ = N₂/N₁ = a, I₁/I₂ = a.'); };
  W.idealXfmr = function (el) {
    var F = EE.frame(el, 'Turns ratio, currents and the reflected load',
      'Change N₂: the load voltage follows a = N₂/N₁, the currents follow 1/a, and from the primary side the load looks like Z<sub>L</sub>/a². Power in = power out.');
    var V1 = 240, N1 = 400, N2 = 100, RL = 3, XL = 4;
    var ro = h('div');
    function draw() {
      var a = N2 / N1, ZL = [RL, XL], V2 = V1 * a, I2 = C.div([V2, 0], ZL), I1 = C.sc(I2, a), Zp = C.sc(ZL, 1 / (a * a)), P = C.abs(I2) * C.abs(I2) * RL;
      F.fig.innerHTML = xfmr();
      ro.innerHTML = EE.readout([['a = N₂/N₁', f(a, 4) + (a > 1 ? ' (step-up)' : a < 1 ? ' (step-down)' : ' (isolation)')], ['V₂ = aV₁', f(V2) + ' V'],
        ['I₂ = V₂/Z<sub>L</sub>', EE.pol(I2, 'A')], ['I₁ = aI₂', EE.pol(I1, 'A'), 'hi'], ['Z<sub>L</sub>′ = Z<sub>L</sub>/a²', EE.rect(Zp, 'Ω'), 'hi'], ['P<sub>L</sub> (= P in)', f(P) + ' W']]);
    }
    EE.slider(F.ctl, { label: 'V₁', min: 50, max: 480, step: 5, value: V1, unit: 'V' }, function (v) { V1 = v; draw(); });
    EE.slider(F.ctl, { label: 'N₁', min: 10, max: 1000, step: 10, value: N1, unit: 'turns' }, function (v) { N1 = v; draw(); });
    EE.slider(F.ctl, { label: 'N₂', min: 10, max: 1000, step: 10, value: N2, unit: 'turns' }, function (v) { N2 = v; draw(); });
    EE.slider(F.ctl, { label: 'R<sub>L</sub>', min: 0.5, max: 50, step: 0.5, value: RL, unit: 'Ω' }, function (v) { RL = v; draw(); });
    EE.slider(F.ctl, { label: 'X<sub>L</sub>', min: -50, max: 50, step: 0.5, value: XL, unit: 'Ω' }, function (v) { XL = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  /* ======================= Unit VI ======================= */
  function oneLine() {
    var s = S.open(640, 200, 'role="img" aria-label="one-line diagram"');
    s += S.src(60, 90, 24) + S.text(60, 136, 'G', 'k-lbl', 'middle') + S.text(16, 154, 'G: 50 MVA, 13.8 kV, X = 0.2 pu', 'k-tiny');
    s += S.line(84, 90, 150, 90) + '<circle cx="172" cy="90" r="22" class="k-box"/><circle cx="200" cy="90" r="22" class="k-box"/>' + S.line(222, 90, 290, 90);
    s += S.text(186, 136, 'T', 'k-lbl', 'middle') + S.text(16, 170, 'T: 60 MVA, 13.8/115 kV, X = 0.1 pu', 'k-tiny');
    s += S.line(290, 70, 290, 110, 'k-wire', 'stroke-width="5"') + S.line(290, 90, 520, 90) + S.text(405, 78, 'line X = 40 Ω', 'k-lbl', 'middle');
    s += S.line(520, 70, 520, 110, 'k-wire', 'stroke-width="5"') + S.path('M540,60 l-14,28 h14 l-14,30', 'k-wire', 'stroke="var(--red)" stroke-width="3"') + S.text(560, 100, 'fault', 'k-cur');
    s += '<rect x="20" y="20" width="160" height="16" rx="3" fill="var(--accent-soft)"/>' + S.text(100, 32, 'Zone 1: V<tspan dy="3" font-size="9">b</tspan><tspan dy="-3"> = 13.8 kV</tspan>', 'k-tiny', 'middle');
    s += '<rect x="230" y="20" width="380" height="16" rx="3" fill="var(--soft)"/>' + S.text(420, 32, 'Zone 2: V<tspan dy="3" font-size="9">b</tspan><tspan dy="-3"> = 115 kV (follows the turns ratio)</tspan>', 'k-tiny', 'middle');
    s += S.text(320, 190, 'S<tspan dy="3" font-size="9">b</tspan><tspan dy="-3"> = 100 MVA everywhere</tspan>', 'k-val', 'middle');
    return s + S.close();
  }
  W.oneLine = function (el) { EE.still(el, oneLine(), 'One-line diagram of the lecture example: each three-phase item is drawn once. The transformer splits the system into two voltage zones.'); };
  W.perUnit = function (el) {
    var F = EE.frame(el, 'Change the base — the answer in amperes does not change',
      'Per-unit values depend on the base you pick, but the actual fault current does not. Move S<sub>b</sub>: every per-unit number changes, the amperes stay put. That is the check that your conversions are right.');
    var Sb = 100, ex = { Sg: 50, Vg: 13.8, xg: 0.2, St: 60, Vt2: 115, xt: 0.1, Xl: 40 };
    var ro = h('div');
    function draw() {
      var xg = ex.xg * Sb / ex.Sg, xt = ex.xt * Sb / ex.St, Zb2 = ex.Vt2 * ex.Vt2 / Sb, xl = ex.Xl / Zb2, xT = xg + xt + xl;
      var Ipu = 1 / xT, Ib2 = Sb * 1000 / (Math.sqrt(3) * ex.Vt2), IA = Ipu * Ib2;
      var s = S.open(660, 130, 'role="img" aria-label="per-unit reactance diagram"') + '<g transform="translate(60,0)">';
      s += S.src(40, 70, 18, 'E = 1∠0°', 'left') + S.path('M40,52 V30 H70');
      var segs = [['X<tspan dy="3" font-size="9">g</tspan>', xg], ['X<tspan dy="3" font-size="9">T</tspan>', xt], ['X<tspan dy="3" font-size="9">line</tspan>', xl]], x = 70;
      segs.forEach(function (sg) { s += S.imp(x, 30, x + 140, 30, sg[0], 'j' + f(sg[1], 4) + ' pu', 70); x += 140; });
      s += S.path('M' + x + ',30 H' + (x + 30) + ' V110 H40 V88', 'k-wire') + S.path('M' + (x + 46) + ',50 l-12,22 h12 l-12,24', 'k-wire', 'stroke="var(--red)" stroke-width="2.6"');
      F.fig.innerHTML = s + '</g>' + S.close();
      ro.innerHTML = EE.readout([['Base S<sub>b</sub>', f(Sb) + ' MVA'], ['Z<sub>base</sub> (115 kV zone)', f(Zb2) + ' Ω'], ['X total', 'j' + f(xT, 4) + ' pu'],
        ['I<sub>f</sub> = 1 / X', f(Ipu, 4) + ' pu'], ['I<sub>base</sub> (115 kV)', f(Ib2) + ' A'], ['I<sub>f</sub> in amperes', f(IA) + ' A', 'hi']]);
    }
    EE.slider(F.ctl, { label: 'S<sub>b</sub>', min: 10, max: 500, step: 10, value: Sb, unit: 'MVA' }, function (v) { Sb = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  /* symmetrical components */
  var A = C.r(1, 120), A2 = C.r(1, 240);
  W.aOperator = function (el) {
    var F = EE.frame(el, 'The operator a turns a phasor by 120°',
      'Each press multiplies by a = 1∠120°. Three presses bring the phasor back: a³ = 1, and 1 + a + a² = 0 (the three arrows close a triangle).');
    var n = 0;
    var ro = h('div');
    function draw() {
      var z = C.r(1, 120 * n);
      F.fig.innerHTML = EE.phasors([
        { z: [1, 0], color: 'muted', faint: true, label: '1' }, { z: A, color: 'muted', faint: true, label: 'a' }, { z: A2, color: 'muted', faint: true, label: 'a²' },
        { z: z, color: 'violet', w: 3.6, label: n % 3 === 0 ? '1' : n % 3 === 1 ? 'a' : 'a²' }], { size: 300, scale: 1.2 });
      ro.innerHTML = EE.readout([['Presses', String(n)], ['a<sup>' + n + '</sup>', EE.pol(z) + ' = ' + EE.rect(z), 'hi']]);
    }
    EE.buttons(F.ctl, [{ label: '× a', on: function () { n++; draw(); } }, { label: 'Reset', on: function () { n = 0; draw(); } }]);
    F.ctl.appendChild(ro); draw();
  };
  W.seqComp = function (el) {
    var F = EE.frame(el, 'Split three unbalanced currents into three balanced sets',
      'Set I<sub>a</sub>, I<sub>b</sub>, I<sub>c</sub>. The zero set is three equal arrows, the positive set turns a-b-c, the negative set a-c-b. Adding the three components of phase a (tip-to-tail, right) gives back I<sub>a</sub>.');
    F.el.querySelector('.eew-body').classList.add('wide');
    var I = [[50, 53.13], [28.28, 45], [44.72, -26.57]];
    var ro = h('div');
    function z(i) { return C.r(I[i][0], I[i][1]); }
    function draw() {
      var a = z(0), b = z(1), c = z(2);
      var I0 = C.sc(C.add(C.add(a, b), c), 1 / 3);
      var I1 = C.sc(C.add(C.add(a, C.mul(A, b)), C.mul(A2, c)), 1 / 3);
      var I2 = C.sc(C.add(C.add(a, C.mul(A2, b)), C.mul(A, c)), 1 / 3);
      var sc = Math.max(C.abs(a), C.abs(b), C.abs(c)) * 1.05;
      function set(x, rot, name) {
        var v = [x, rot ? C.mul(rot[0], x) : x, rot ? C.mul(rot[1], x) : x];
        return '<div><div class="eew-cap" style="padding:0">' + name + '</div>' + EE.phasors([
          { z: v[0], color: 'red', label: 'a' }, { z: v[1], color: 'gold', label: 'b', lo: rot ? [0, 0] : [10, 10] }, { z: v[2], color: 'blue', label: 'c', lo: rot ? [0, 0] : [20, 20] }], { size: 190, scale: C.abs(x) * 1.25 || 1, grid: false }) + '</div>';
      }
      F.fig.innerHTML = '<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;align-items:end">' +
        '<div><div class="eew-cap" style="padding:0">Given (unbalanced)</div>' + EE.phasors([{ z: a, color: 'red', label: 'I<tspan dy="3" font-size="9">a</tspan>' }, { z: b, color: 'gold', label: 'I<tspan dy="3" font-size="9">b</tspan>' }, { z: c, color: 'blue', label: 'I<tspan dy="3" font-size="9">c</tspan>' }], { size: 190, scale: sc, grid: false }) + '</div>' +
        set(I0, null, 'Zero sequence') + set(I1, [A2, A], 'Positive (a-b-c)') + set(I2, [A, A2], 'Negative (a-c-b)') +
        '<div><div class="eew-cap" style="padding:0">I<sub>a</sub> = I<sub>a0</sub> + I<sub>a1</sub> + I<sub>a2</sub></div>' + EE.phasors([
          { z: I0, color: 'muted', label: '0' }, { z: I1, from: I0, color: 'accent', label: '1' }, { z: I2, from: C.add(I0, I1), color: 'violet', label: '2' }, { z: a, color: 'red', w: 1.6, dash: true, label: 'I<tspan dy="3" font-size="9">a</tspan>' }], { size: 190, scale: sc, grid: false }) + '</div></div>';
      ro.innerHTML = EE.readout([['I<sub>a0</sub>', EE.rect(I0, 'A') + ' = ' + EE.pol(I0)], ['I<sub>a1</sub>', EE.rect(I1, 'A') + ' = ' + EE.pol(I1), 'hi'], ['I<sub>a2</sub>', EE.rect(I2, 'A') + ' = ' + EE.pol(I2), 'hi'], ['Neutral 3I<sub>a0</sub>', EE.pol(C.sc(I0, 3), 'A')]]);
    }
    var names = ['I<sub>a</sub>', 'I<sub>b</sub>', 'I<sub>c</sub>'], ctl = [];
    var left = h('div'), right = h('div'); F.ctl.appendChild(left); F.ctl.appendChild(right);
    EE.buttons(left, [{ label: 'Problem-set item 2', on: function () { setI([[50, 53.13], [28.28, 45], [44.72, -26.57]]); } }, { label: 'Balanced', on: function () { setI([[30, 0], [30, -120], [30, 120]]); } },
      { label: 'One line open', on: function () { setI([[20, 0], [20, 180], [0.001, 0]]); } }]);
    names.forEach(function (n, i) {
      left.appendChild(h('div', { class: 'eew-sl-l', style: 'font-weight:650;margin-top:4px' }, n));
      ctl.push([EE.slider(left, { label: 'magnitude', min: 0, max: 80, step: 0.5, value: I[i][0], unit: 'A' }, function (v) { I[i][0] = v; draw(); }),
        EE.slider(left, { label: 'angle', min: -180, max: 180, step: 1, value: I[i][1], unit: '°' }, function (v) { I[i][1] = v; draw(); })]);
    });
    function setI(v) { v.forEach(function (x, i) { I[i] = x.slice(); ctl[i][0].set(x[0]); ctl[i][1].set(x[1]); }); draw(); }
    right.appendChild(ro); draw();
  };

  /* ======================= Unit VII ======================= */
  function box2(x, y, w, hh, label) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + hh + '" rx="8" class="k-box"/>' + S.text(x + w / 2, y + hh / 2 + 5, label || 'two-port', 'k-lbl', 'middle');
  }
  function twoPort() {
    var s = S.open(560, 200, 'role="img" aria-label="two-port network"');
    s += box2(200, 40, 160, 120, 'linear two-port');
    s += S.line(90, 60, 200, 60) + S.line(90, 140, 200, 140) + S.line(360, 60, 470, 60) + S.line(360, 140, 470, 140);
    s += '<circle cx="90" cy="60" r="5" class="k-box"/><circle cx="90" cy="140" r="5" class="k-box"/><circle cx="470" cy="60" r="5" class="k-box"/><circle cx="470" cy="140" r="5" class="k-box"/>';
    s += S.text(78, 66, '+', 'k-lbl', 'end') + S.text(78, 146, '−', 'k-lbl', 'end') + S.text(60, 106, 'V₁', 'k-lbl', 'end');
    s += S.text(482, 66, '+', 'k-lbl') + S.text(482, 146, '−', 'k-lbl') + S.text(500, 106, 'V₂', 'k-lbl');
    s += S.arrow(120, 48, 160, 48, 'red', 2) + S.text(140, 40, 'I₁', 'k-cur', 'middle') + S.arrow(440, 48, 400, 48, 'red', 2) + S.text(420, 40, 'I₂', 'k-cur', 'middle');
    s += S.text(145, 180, 'port 1', 'k-val', 'middle') + S.text(415, 180, 'port 2', 'k-val', 'middle');
    return s + S.close();
  }
  W.twoPort = function (el) { EE.still(el, twoPort(), 'A two-port: both currents are taken as flowing into the network at the + terminal.'); };

  function tNet(o) {
    o = o || {};
    var s = S.open(600, 230, 'role="img" aria-label="T-network two-port"');
    var y1 = 50, y2 = 170;
    s += S.imp(100, y1, 260, y1, 'Z<tspan dy="4" font-size="10">a</tspan>', o.za, 70) + S.imp(300, y1, 460, y1, 'Z<tspan dy="4" font-size="10">c</tspan>', o.zc, 70);
    s += S.line(260, y1, 300, y1) + S.dot(280, y1) + S.imp(280, y1, 280, y2, 'Z<tspan dy="4" font-size="10">b</tspan>', o.zb, 56) + S.line(100, y2, 460, y2) + S.dot(280, y2);
    s += S.line(60, y1, 100, y1) + S.line(60, y2, 100, y2) + S.line(460, y1, 500, y1) + S.line(460, y2, 500, y2);
    // port 1
    if (o.p1 === 'src') s += S.src(40, (y1 + y2) / 2, 18) + S.path('M40,' + ((y1 + y2) / 2 - 18) + ' V' + y1 + ' H60 M40,' + ((y1 + y2) / 2 + 18) + ' V' + y2 + ' H60') + S.text(16, 116, 'V₁', 'k-lbl', 'end');
    else if (o.p1 === 'short') s += S.line(60, y1, 60, y2, 'k-wire', 'stroke="var(--red)" stroke-width="3"') + S.text(48, 116, 'short', 'k-cur', 'end');
    else s += '<circle cx="60" cy="' + y1 + '" r="5" class="k-box"/><circle cx="60" cy="' + y2 + '" r="5" class="k-box"/>' + S.text(48, 116, o.p1 === 'open' ? 'open' : 'V₁', o.p1 === 'open' ? 'k-cur' : 'k-lbl', 'end');
    if (o.p2 === 'src') s += S.src(520, (y1 + y2) / 2, 18) + S.path('M520,' + ((y1 + y2) / 2 - 18) + ' V' + y1 + ' H500 M520,' + ((y1 + y2) / 2 + 18) + ' V' + y2 + ' H500') + S.text(546, 116, 'V₂', 'k-lbl');
    else if (o.p2 === 'short') s += S.line(500, y1, 500, y2, 'k-wire', 'stroke="var(--red)" stroke-width="3"') + S.text(512, 116, 'short', 'k-cur');
    else s += '<circle cx="500" cy="' + y1 + '" r="5" class="k-box"/><circle cx="500" cy="' + y2 + '" r="5" class="k-box"/>' + S.text(512, 116, o.p2 === 'open' ? 'open' : 'V₂', o.p2 === 'open' ? 'k-cur' : 'k-lbl');
    if (o.i1 !== false) s += S.arrow(64, y1 - 14, 92, y1 - 14, 'red', 2) + S.text(78, y1 - 22, 'I₁', 'k-cur', 'middle');
    if (o.i2 !== false) s += S.arrow(496, y1 - 14, 468, y1 - 14, 'red', 2) + S.text(482, y1 - 22, 'I₂', 'k-cur', 'middle');
    return s + S.close();
  }
  W.tNet = function (el, a) { EE.still(el, tNet({ za: a.za, zb: a.zb, zc: a.zc }), a.caption || 'The lecture’s T-network.'); };

  W.paramTests = function (el) {
    var F = EE.frame(el, 'Measure the parameters: open and short the ports',
      'z-parameters: drive one port, leave the other OPEN (current zero). y-parameters: drive one port, SHORT the other (voltage zero). Pick a test and watch which elements carry current.');
    var za = 200, zb = 400, zc = 300, test = 'z1';
    var ro = h('div');
    var tests = {
      z1: { p1: 'src', p2: 'open', i2: false, eq: 'z₁₁ = V₁/I₁ = Z<sub>a</sub> + Z<sub>b</sub>', eq2: 'z₂₁ = V₂/I₁ = Z<sub>b</sub>', v: function () { return [za + zb, zb, 'Ω']; } },
      z2: { p1: 'open', p2: 'src', i1: false, eq: 'z₂₂ = V₂/I₂ = Z<sub>c</sub> + Z<sub>b</sub>', eq2: 'z₁₂ = V₁/I₂ = Z<sub>b</sub>', v: function () { return [zc + zb, zb, 'Ω']; } },
      y1: { p1: 'src', p2: 'short', eq: 'y₁₁ = I₁/V₁ = 1/(Z<sub>a</sub> + Z<sub>b</sub>∥Z<sub>c</sub>)', eq2: 'y₂₁ = I₂/V₁', v: function () { var zp = zb * zc / (zb + zc), Y = 1 / (za + zp); return [Y, -Y * zb / (zb + zc), 'S']; } },
      y2: { p1: 'short', p2: 'src', eq: 'y₂₂ = I₂/V₂ = 1/(Z<sub>c</sub> + Z<sub>a</sub>∥Z<sub>b</sub>)', eq2: 'y₁₂ = I₁/V₂', v: function () { var zp = za * zb / (za + zb), Y = 1 / (zc + zp); return [Y, -Y * zb / (za + zb), 'S']; } }
    };
    function draw() {
      var t = tests[test], v = t.v();
      F.fig.innerHTML = tNet({ p1: t.p1, p2: t.p2, i1: t.i1, i2: t.i2, za: f(za) + ' Ω', zb: f(zb) + ' Ω', zc: f(zc) + ' Ω' });
      ro.innerHTML = EE.readout([[t.eq, f(v[0], 5) + ' ' + v[2], 'hi'], [t.eq2, f(v[1], 5) + ' ' + v[2], 'hi']]);
    }
    EE.buttons(F.ctl, [{ label: 'Port 2 open', group: 't', active: true, on: function () { test = 'z1'; draw(); } }, { label: 'Port 1 open', group: 't', on: function () { test = 'z2'; draw(); } },
      { label: 'Port 2 shorted', group: 't', on: function () { test = 'y1'; draw(); } }, { label: 'Port 1 shorted', group: 't', on: function () { test = 'y2'; draw(); } }]);
    EE.slider(F.ctl, { label: 'Z<sub>a</sub>', min: 10, max: 1000, step: 10, value: za, unit: 'Ω' }, function (v) { za = v; draw(); });
    EE.slider(F.ctl, { label: 'Z<sub>b</sub>', min: 10, max: 1000, step: 10, value: zb, unit: 'Ω' }, function (v) { zb = v; draw(); });
    EE.slider(F.ctl, { label: 'Z<sub>c</sub>', min: 10, max: 1000, step: 10, value: zc, unit: 'Ω' }, function (v) { zc = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  W.terminated = function (el) {
    var F = EE.frame(el, 'Load the two-port and watch the input impedance move',
      'Z<sub>in</sub> = z₁₁ − z₁₂z₂₁/(z₂₂ + Z<sub>L</sub>). Open the output (Z<sub>L</sub> → ∞): Z<sub>in</sub> → z₁₁. Short it (Z<sub>L</sub> → 0): Z<sub>in</sub> → z₁₁ − z₁₂z₂₁/z₂₂. Every load lands in between.');
    var za = 200, zb = 400, zc = 300, ZL = 1000, Zs = 50, Vs = 10;
    var ro = h('div');
    function draw() {
      var z11 = za + zb, z12 = zb, z22 = zb + zc, dz = z11 * z22 - z12 * z12;
      var Zin = z11 - z12 * z12 / (z22 + ZL), Zout = z22 - z12 * z12 / (z11 + Zs);
      var I1 = Vs / (Zs + Zin), V1 = Vs - I1 * Zs, I2 = -z12 * I1 / (z22 + ZL), V2 = -I2 * ZL;
      var s = S.open(660, 230, 'role="img" aria-label="terminated two-port"') + '<g transform="translate(30,16)">';
      s += S.src(40, 100, 18, 'V<tspan dy="4" font-size="10">s</tspan>', 'left') + S.path('M40,82 V50 H60') + S.imp(60, 50, 170, 50, 'Z<tspan dy="4" font-size="10">s</tspan>', null, 54) + S.line(170, 50, 220, 50) + S.path('M40,118 V150 H220');
      s += box2(220, 30, 170, 140, '[z] two-port') + S.line(390, 50, 520, 50) + S.line(390, 150, 520, 150) + S.path('M520,50 V72') + '<rect x="508" y="72" width="24" height="56" rx="3" class="k-box"/>' + S.path('M520,128 V150');
      s += S.text(542, 104, 'Z<tspan dy="4" font-size="10">L</tspan> = ' + f(ZL) + ' Ω', 'k-lbl');
      s += S.arrow(150, 196, 214, 196, 'violet', 2) + S.text(146, 200, 'Z<tspan dy="4" font-size="10">in</tspan> = ' + f(Zin) + ' Ω', 'k-vl', 'end', 'fill="var(--violet)"');
      F.fig.innerHTML = s + '</g>' + S.close();
      ro.innerHTML = EE.readout([['z₁₁, z₁₂ = z₂₁, z₂₂', f(z11) + ', ' + f(z12) + ', ' + f(z22) + ' Ω'], ['Z<sub>in</sub>', f(Zin) + ' Ω', 'hi'], ['Z<sub>out</sub> (Thévenin)', f(Zout) + ' Ω'],
        ['A<sub>v</sub> = V₂/V₁', f(V2 / V1, 4), 'hi'], ['A<sub>i</sub> = I₂/I₁', f(I2 / I1, 4)], ['V₂', f(V2, 4) + ' V']]);
    }
    EE.slider(F.ctl, { label: 'Z<sub>L</sub>', min: 1, max: 10000, step: 1, value: ZL, unit: 'Ω' }, function (v) { ZL = v; draw(); });
    EE.slider(F.ctl, { label: 'Z<sub>s</sub>', min: 0, max: 500, step: 5, value: Zs, unit: 'Ω' }, function (v) { Zs = v; draw(); });
    EE.slider(F.ctl, { label: 'V<sub>s</sub>', min: 1, max: 50, step: 1, value: Vs, unit: 'V' }, function (v) { Vs = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  W.interconnect = function (el) {
    var F = EE.frame(el, 'Three ways to join two two-ports',
      'Series: same currents, voltages add → add [z]. Parallel: same voltages, currents add → add [y]. Cascade: output of N<sub>a</sub> is the input of N<sub>b</sub> → multiply [T] in order.');
    F.el.querySelector('.eew-body').classList.add('wide');
    var mode = 'cascade';
    function draw() {
      var s = S.open(640, 230, 'role="img" aria-label="interconnection of two-ports"');
      if (mode === 'cascade') {
        s += box2(150, 60, 130, 100, 'N<tspan dy="4" font-size="10">a</tspan>') + box2(360, 60, 130, 100, 'N<tspan dy="4" font-size="10">b</tspan>');
        s += S.line(80, 80, 150, 80) + S.line(80, 140, 150, 140) + S.line(280, 80, 360, 80) + S.line(280, 140, 360, 140) + S.line(490, 80, 560, 80) + S.line(490, 140, 560, 140);
        s += S.text(320, 72, 'V₂ₐ = V₁ᵦ', 'k-val', 'middle') + S.text(320, 200, '[T] = [T<tspan dy="3" font-size="9">a</tspan><tspan dy="-3">][T</tspan><tspan dy="3" font-size="9">b</tspan><tspan dy="-3">]</tspan>', 'k-lbl', 'middle');
      } else if (mode === 'series') {
        s += box2(250, 20, 140, 70, 'N<tspan dy="4" font-size="10">a</tspan>') + box2(250, 130, 140, 70, 'N<tspan dy="4" font-size="10">b</tspan>');
        s += S.path('M120,40 H250 M120,180 H250 M250,70 H210 V150 H250') + S.path('M520,40 H390 M520,180 H390 M390,70 H430 V150 H390');
        s += S.text(110, 114, 'V₁ = V₁ₐ + V₁ᵦ', 'k-val', 'end', 'dx="60"') + S.text(320, 224, '[z] = [z<tspan dy="3" font-size="9">a</tspan><tspan dy="-3">] + [z</tspan><tspan dy="3" font-size="9">b</tspan><tspan dy="-3">]</tspan>', 'k-lbl', 'middle');
      } else {
        s += box2(250, 20, 140, 70, 'N<tspan dy="4" font-size="10">a</tspan>') + box2(250, 130, 140, 70, 'N<tspan dy="4" font-size="10">b</tspan>');
        s += S.path('M100,40 H250 M160,40 V150 H250 M100,190 H200 V70 H250 M200,190 V180 H250');
        s += S.path('M540,40 H390 M480,40 V150 H390 M540,190 H440 V70 H390 M440,190 V180 H390');
        s += S.text(320, 224, '[y] = [y<tspan dy="3" font-size="9">a</tspan><tspan dy="-3">] + [y</tspan><tspan dy="3" font-size="9">b</tspan><tspan dy="-3">]</tspan>', 'k-lbl', 'middle');
      }
      F.fig.innerHTML = s + S.close();
    }
    EE.buttons(F.ctl, [{ label: 'Cascade', group: 'm', active: true, on: function () { mode = 'cascade'; draw(); } }, { label: 'Series', group: 'm', on: function () { mode = 'series'; draw(); } }, { label: 'Parallel', group: 'm', on: function () { mode = 'parallel'; draw(); } }]);
    draw();
  };
})();
