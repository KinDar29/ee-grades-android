/* Polyphase (Unit V) figures and widgets */
(function () {
  'use strict';
  var EE = window.EE, W = EE.widgets, C = EE.C, S = EE.S, f = EE.f, h = EE.h;
  var COL = { R: 'red', Y: 'gold', B: 'blue' };
  var SEQ = { RYB: { R: 0, Y: -120, B: 120 }, RBY: { R: 0, Y: 120, B: -120 } };

  /* ---------- 1. rotating phasors + waveforms (animated) ---------- */
  W.rot3 = function (el) {
    var F = EE.frame(el, 'Three rotating phasors make three sine waves',
      'Each phasor turns counter-clockwise; its height (projection on the vertical axis) is the instantaneous voltage. ' +
      'Pause at any moment: the three heights always add to zero, which is why a balanced 3-phase load needs no return wire.');
    F.el.querySelector('.eew-body').classList.add('wide');
    var seq = 'RYB', t = 30, playing = true, speed = 60;
    var Wd = 760, Hh = 250, cx = 125, cy = 125, R = 92, x0 = 270, x1 = 740, yA = 92;
    function wx(deg) { return x0 + (x1 - x0) * deg / 720; }
    var svg = S.open(Wd, Hh, 'role="img" aria-label="rotating phasors and waveforms"');
    svg += '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" class="k-grid"/>' + S.line(cx - R - 8, cy, cx + R + 8, cy, 'k-grid') + S.line(cx, cy - R - 8, cx, cy + R + 8, 'k-grid');
    svg += S.line(x0, cy, x1 + 6, cy, 'k-thin') + S.line(x0, cy - yA - 8, x0, cy + yA + 8, 'k-thin');
    for (var d = 90; d <= 720; d += 90) svg += S.line(wx(d), cy - 4, wx(d), cy + 4, 'k-thin') + S.text(wx(d), cy + 18, d + '°', 'k-tiny', 'middle');
    svg += S.text(x1 + 4, cy - 8, 'ωt', 'k-val', 'end');
    ['R', 'Y', 'B'].forEach(function (k) {
      svg += '<path data-id="w' + k + '" class="k-wave" stroke="var(--' + COL[k] + ')"/>' +
        '<line data-id="p' + k + '" stroke="var(--' + COL[k] + ')" stroke-width="3" marker-end="url(#' + S._id + COL[k] + ')"/>' +
        '<line data-id="h' + k + '" stroke="var(--' + COL[k] + ')" stroke-width="1" stroke-dasharray="3 4"/>' +
        '<circle data-id="d' + k + '" r="5" fill="var(--' + COL[k] + ')"/>' +
        '<text data-id="t' + k + '" class="k-vl" fill="var(--' + COL[k] + ')">v' + k + '</text>';
    });
    svg += '<line data-id="cur" class="k-thin" stroke-dasharray="2 3"/>' + S.close();
    F.fig.innerHTML = svg;
    var $ = function (id) { return F.fig.querySelector('[data-id="' + id + '"]'); };
    var ro = h('div'); F.ctl.appendChild(ro);
    function waves() {
      ['R', 'Y', 'B'].forEach(function (k) {
        var th = SEQ[seq][k], dd = '';
        for (var a = 0; a <= 720; a += 6) dd += (a ? 'L' : 'M') + wx(a).toFixed(1) + ',' + (cy - yA * Math.sin((a + th) * Math.PI / 180)).toFixed(1);
        $('w' + k).setAttribute('d', dd);
      });
    }
    function draw() {
      var sum = 0, rows = [];
      var tt = t % 720;
      $('cur').setAttribute('x1', wx(tt)); $('cur').setAttribute('x2', wx(tt));
      $('cur').setAttribute('y1', cy - yA - 8); $('cur').setAttribute('y2', cy + yA + 8);
      ['R', 'Y', 'B'].forEach(function (k) {
        var a = (t + SEQ[seq][k]) * Math.PI / 180, px = cx + R * Math.cos(a), py = cy - R * Math.sin(a);
        var v = Math.sin(a); sum += v;
        var p = $('p' + k); p.setAttribute('x1', cx); p.setAttribute('y1', cy); p.setAttribute('x2', px); p.setAttribute('y2', py);
        var yy = cy - yA * v;
        var hl = $('h' + k); hl.setAttribute('x1', px); hl.setAttribute('y1', py); hl.setAttribute('x2', wx(tt)); hl.setAttribute('y2', yy);
        var dt = $('d' + k); dt.setAttribute('cx', wx(tt)); dt.setAttribute('cy', yy);
        var tx = $('t' + k); tx.setAttribute('x', cx + (R + 16) * Math.cos(a) - 8); tx.setAttribute('y', cy - (R + 16) * Math.sin(a) + 5);
        rows.push(['v<sub>' + k + '</sub> / V<sub>m</sub>', f(v, 3)]);
      });
      rows.push(['Sum', f(Math.abs(sum) < 5e-4 ? 0 : sum, 3), 'hi']);
      ro.innerHTML = EE.readout(rows);
    }
    var last = 0, visible = true;
    function tick(ts) {
      if (playing && visible) { if (last) t += (ts - last) / 1000 * speed; draw(); }
      last = ts; requestAnimationFrame(tick);
    }
    var btns = EE.buttons(F.ctl, [
      { label: '⏸ Pause', on: function (b) { playing = !playing; b.textContent = playing ? '⏸ Pause' : '▶ Play'; } },
      { label: 'R-Y-B', group: 's', active: true, on: function () { seq = 'RYB'; waves(); draw(); } },
      { label: 'R-B-Y', group: 's', on: function () { seq = 'RBY'; waves(); draw(); } }
    ]);
    EE.slider(F.ctl, { label: 'ωt (drag)', min: 0, max: 720, step: 1, value: t, unit: '°' }, function (v) { t = v; playing = false; btns[0].textContent = '▶ Play'; draw(); });
    EE.slider(F.ctl, { label: 'Speed', min: 10, max: 180, step: 5, value: speed, unit: '°/s' }, function (v) { speed = v; });
    F.ctl.appendChild(ro);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(el);
    waves(); draw(); requestAnimationFrame(tick);
  };

  /* ---------- circuit drawings ---------- */
  // Y source + Y load, 3 or 4 wires. o: {neutral, loadLabels:[..], unbal, title}
  function sub(t) { return String(t).replace(/_([A-Za-z0-9′]+)/, '<tspan dy="4" font-size="10">$1</tspan>'); }
  function yCircuit(o) {
    o = o || {};
    var labels = (o.loadLabels || ['Z', 'Z', 'Z']).map(sub);
    var H2 = o.neutral ? 300 : 280;
    var s = S.open(640, H2, 'role="img" aria-label="star-connected source and load"');
    var top = { R: 40, Y: 100, B: 160 }, srcX = { R: 70, Y: 130, B: 190 }, ldX = { R: 560, Y: 500, B: 440 }, busS = 250, busL = 240;
    ['R', 'Y', 'B'].forEach(function (k) {
      var x = srcX[k], y = top[k], my = (y + busS) / 2;
      s += S.line(x, busS, x, my + 16) + S.src(x, my, 16) + S.line(x, my - 16, x, y);
      s += S.text(x - 22, my + 5, 'V<tspan dy="3" font-size="9">' + k + 'N</tspan>', 'k-val', 'end');
      s += S.line(x, y, ldX[k], y) + S.text(300, y - 8, k, 'k-lbl', 'middle', 'fill="var(--' + COL[k] + ')"');
      s += S.arrow(330, y, 362, y, 'red', 1.8) + S.text(346, y + 17, 'I<tspan dy="3" font-size="10">' + k + '</tspan>', 'k-cur', 'middle');
      s += S.imp(ldX[k], y, ldX[k], busL, labels[k === 'R' ? 0 : k === 'Y' ? 1 : 2], null, Math.min(48, busL - y - 22));
      s += S.dot(x, y, 3) + S.dot(ldX[k], y, 3);
    });
    s += S.line(srcX.R, busS, srcX.B, busS) + S.dot(srcX.Y, busS) + S.text(srcX.Y, busS + 20, 'N', 'k-lbl', 'middle');
    s += S.line(ldX.B, busL, ldX.R, busL) + S.dot(ldX.Y, busL) + S.text(ldX.Y, busL + 20, o.neutral ? 'N' : 'N′', 'k-lbl', 'middle');
    if (o.neutral) {
      s += S.path('M' + srcX.B + ',' + busS + ' H260 V' + (H2 - 14) + ' H400 V' + busL + ' H' + ldX.B);
      s += S.text(330, H2 - 20, 'neutral', 'k-val', 'middle') + S.arrow(372, H2 - 14, 342, H2 - 14, 'red', 1.8) + S.text(357, H2 - 22, 'I<tspan dy="3" font-size="10">N</tspan>', 'k-cur', 'middle');
    }
    s += S.text(130, 18, 'source (Y)', 'k-val', 'middle') + S.text(500, 18, 'load (Y)', 'k-val', 'middle');
    return s + S.close();
  }
  function deltaCircuit(o) {
    o = o || {};
    var s = S.open(620, 260, 'role="img" aria-label="delta-connected load"');
    var ys = { R: 50, Y: 130, B: 210 };
    ['R', 'Y', 'B'].forEach(function (k) {
      s += '<circle cx="40" cy="' + ys[k] + '" r="5" class="k-box"/>' + S.line(45, ys[k], 250, ys[k]) + S.text(28, ys[k] + 5, k, 'k-lbl', 'end', 'fill="var(--' + COL[k] + ')"') +
        S.arrow(120, ys[k], 150, ys[k], 'red', 1.8) + S.text(135, ys[k] - 8, 'I<tspan dy="3" font-size="10">' + k + '</tspan>', 'k-cur', 'middle');
    });
    s += S.text(40, 245, 'from the 3-phase supply', 'k-val', 'middle', 'dx="40"');
    // triangle corners
    var A = [470, 40], Bc = [380, 210], Cc = [560, 210];
    s += S.path('M250,' + ys.R + ' H' + A[0] + ' V' + A[1]);
    s += S.path('M250,' + ys.Y + ' H330 V' + Bc[1] + ' H' + Bc[0]);
    s += S.path('M250,' + ys.B + ' H300 V245 H600 V' + Cc[1] + ' H' + Cc[0]);
    var lab = o.labels || ['Z', 'Z', 'Z'];
    s += S.imp(A[0], A[1], Bc[0], Bc[1], '', null, 50) + S.text(395, 120, lab[0] + ' (R–Y)', 'k-lbl', 'end');
    s += S.imp(Bc[0], Bc[1], Cc[0], Cc[1], '', null, 50) + S.text(470, 238, lab[1] + ' (Y–B)', 'k-lbl', 'middle');
    s += S.imp(Cc[0], Cc[1], A[0], A[1], '', null, 50) + S.text(545, 120, lab[2] + ' (B–R)', 'k-lbl', 'start');
    s += S.dot(A[0], A[1]) + S.dot(Bc[0], Bc[1]) + S.dot(Cc[0], Cc[1]);
    s += S.text(A[0] + 10, A[1] - 6, 'R', 'k-lbl') + S.text(Bc[0] - 14, Bc[1] + 4, 'Y', 'k-lbl', 'end') + S.text(Cc[0] + 10, Cc[1] + 4, 'B', 'k-lbl');
    if (o.phaseCurrents) {
      s += S.arrow(440, 70, 415, 115, 'blue', 1.8) + S.text(410, 88, 'I<tspan dy="3" font-size="10">RY</tspan>', 'k-vl', 'end', 'fill="var(--blue)"');
      s += S.arrow(440, 196, 500, 196, 'blue', 1.8) + S.text(470, 190, 'I<tspan dy="3" font-size="10">YB</tspan>', 'k-vl', 'middle', 'fill="var(--blue)"');
      s += S.arrow(530, 160, 505, 110, 'blue', 1.8) + S.text(528, 128, 'I<tspan dy="3" font-size="10">BR</tspan>', 'k-vl', 'start', 'fill="var(--blue)"');
    }
    return s + S.close();
  }
  W.yCircuit = function (el, a) { EE.still(el, yCircuit(a), a.caption || 'Star (Y) connection: each phase is connected between a line and the star point N.'); };
  W.deltaCircuit = function (el, a) { EE.still(el, deltaCircuit(a), a.caption || 'Mesh (Δ) connection: each phase impedance sits between two lines.'); };

  /* ---------- 2. Y connection: V_L = √3 V_p, leading 30° ---------- */
  W.yPhasor = function (el) {
    var F = EE.frame(el, 'Line voltage from two phase voltages (Y connection)',
      'V<sub>RY</sub> = V<sub>RN</sub> − V<sub>YN</sub>: draw V<sub>RN</sub>, then add −V<sub>YN</sub> tip-to-tail. The result is √3 times longer and 30° ahead of V<sub>RN</sub> — for any V<sub>p</sub>.');
    var Vp = 230, which = 'RY';
    var ro = h('div');
    function draw() {
      var V = { R: C.r(Vp, 0), Y: C.r(Vp, -120), B: C.r(Vp, 120) };
      var pair = { RY: ['R', 'Y'], YB: ['Y', 'B'], BR: ['B', 'R'] }[which];
      var a = V[pair[0]], b = V[pair[1]], L = C.sub(a, b);
      var vec = [
        { z: V.R, color: 'red', label: 'V<tspan dy="3" font-size="10">RN</tspan>' },
        { z: V.Y, color: 'gold', label: 'V<tspan dy="3" font-size="10">YN</tspan>' },
        { z: V.B, color: 'blue', label: 'V<tspan dy="3" font-size="10">BN</tspan>' },
        { z: C.sc(b, -1), from: a, color: COL[pair[1]], dash: true, label: '−V<tspan dy="3" font-size="10">' + pair[1] + 'N</tspan>', mid: true },
        { z: L, color: 'violet', w: 3.4, label: 'V<tspan dy="3" font-size="10">' + which + '</tspan>' }
      ];
      var a1 = C.ang(a), a2 = C.ang(L);
      F.fig.innerHTML = EE.phasors(vec, { size: 360, scale: Vp * 1.85, arcs: [{ from: a1, to: a2, label: '30°', r: 46 }] });
      ro.innerHTML = EE.readout([['Phase voltage V<sub>p</sub>', f(Vp) + ' V'], ['Line voltage V<sub>' + which + '</sub>', EE.pol(L, 'V'), 'hi'],
        ['V<sub>L</sub> / V<sub>p</sub>', f(C.abs(L) / Vp, 4) + ' = √3'], ['V<sub>L</sub> leads V<sub>' + pair[0] + 'N</sub> by', f(((a2 - a1 + 540) % 360) - 180, 1) + '°']]);
    }
    EE.buttons(F.ctl, ['RY', 'YB', 'BR'].map(function (k, i) { return { label: 'V<sub>' + k + '</sub>', group: 'v', active: !i, on: function () { which = k; draw(); } }; }));
    EE.slider(F.ctl, { label: 'V<sub>p</sub>', min: 100, max: 400, step: 5, value: Vp, unit: 'V' }, function (v) { Vp = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  /* ---------- 3. Δ connection: I_L = √3 I_p, lagging 30° ---------- */
  W.deltaPhasor = function (el) {
    var F = EE.frame(el, 'Line current from two phase currents (Δ connection)',
      'KCL at corner R: I<sub>R</sub> = I<sub>RY</sub> − I<sub>BR</sub>. The line current is √3 times the phase current and lags it by 30°. Move θ: the whole current set swings, the √3 stays.');
    var Ip = 10, th = 30;
    var ro = h('div');
    function draw() {
      var VL = 1; // drawn faint, unit
      var Vs = { RY: C.r(1, 30), YB: C.r(1, -90), BR: C.r(1, 150) };
      var I = { RY: C.r(Ip, 30 - th), YB: C.r(Ip, -90 - th), BR: C.r(Ip, 150 - th) };
      var IR = C.sub(I.RY, I.BR);
      var vec = [
        { z: C.sc(Vs.RY, Ip * 1.9), color: 'muted', faint: true, label: 'V<tspan dy="3" font-size="10">RY</tspan>' },
        { z: I.RY, color: 'red', label: 'I<tspan dy="3" font-size="10">RY</tspan>' },
        { z: I.YB, color: 'gold', label: 'I<tspan dy="3" font-size="10">YB</tspan>' },
        { z: I.BR, color: 'blue', label: 'I<tspan dy="3" font-size="10">BR</tspan>' },
        { z: C.sc(I.BR, -1), from: I.RY, color: 'blue', dash: true, mid: true, label: '−I<tspan dy="3" font-size="10">BR</tspan>' },
        { z: IR, color: 'violet', w: 3.4, label: 'I<tspan dy="3" font-size="10">R</tspan>' }
      ];
      F.fig.innerHTML = EE.phasors(vec, { size: 360, scale: Ip * 1.9, arcs: [{ from: C.ang(IR), to: C.ang(I.RY), label: '30°', r: 46 }, { from: 30 - th, to: 30, label: 'θ', r: 78, color: 'accent' }] });
      ro.innerHTML = EE.readout([['Phase current I<sub>p</sub>', f(Ip) + ' A'], ['Line current I<sub>R</sub>', EE.pol(IR, 'A'), 'hi'],
        ['I<sub>L</sub> / I<sub>p</sub>', f(C.abs(IR) / Ip, 4) + ' = √3'], ['Load angle θ', f(th) + '° ' + (th > 0 ? '(lagging)' : th < 0 ? '(leading)' : '(unity pf)')]]);
    }
    EE.slider(F.ctl, { label: 'I<sub>p</sub>', min: 1, max: 30, step: 0.5, value: Ip, unit: 'A' }, function (v) { Ip = v; draw(); });
    EE.slider(F.ctl, { label: 'θ (load)', min: -90, max: 90, step: 1, value: th, unit: '°' }, function (v) { th = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };

  /* ---------- 4. balanced load calculator (Y or Δ) ---------- */
  W.balanced = function (el) {
    var F = EE.frame(el, 'Balanced load: change the connection and the impedance',
      'Same line voltage, same impedance per phase: a Δ load takes three times the power of a Y load, because each Δ phase gets the full line voltage.');
    var conn = 'Y', VL = 220, R = 8, X = 6;
    F.el.querySelector('.eew-body').classList.add('wide');
    var ro = h('div');
    function draw() {
      var Z = [R, X], th = C.ang(Z), Zm = C.abs(Z);
      var Vp = conn === 'Y' ? VL / Math.sqrt(3) : VL, Ip = Vp / Zm, IL = conn === 'Y' ? Ip : Ip * Math.sqrt(3);
      var P = 3 * Ip * Ip * R, Q = 3 * Ip * Ip * X, Sx = Math.hypot(P, Q);
      var vec = [];
      [['R', 0], ['Y', -120], ['B', 120]].forEach(function (p) {
        vec.push({ z: C.r(1, p[1]), color: COL[p[0]], faint: true, label: 'V<tspan dy="3" font-size="9">' + p[0] + '</tspan>' });
        vec.push({ z: C.r(0.62, p[1] - th), color: COL[p[0]], w: 3, label: 'I<tspan dy="3" font-size="9">' + p[0] + '</tspan>' });
      });
      F.fig.innerHTML = '<div class="two">' + EE.phasors(vec, { size: 300, scale: 1.05, arcs: [{ from: -th, to: 0, label: 'θ', r: 40 }] }) +
        powerTriangle(P, Q) + '</div>';
      ro.innerHTML = EE.readout([
        ['Z per phase', EE.rect(Z, 'Ω') + ' = ' + EE.pol(Z, 'Ω')],
        ['V<sub>p</sub>', f(Vp) + ' V'], ['I<sub>p</sub>', f(Ip) + ' A'], ['I<sub>L</sub>', f(IL) + ' A', 'hi'],
        ['P = √3 V<sub>L</sub>I<sub>L</sub> cos θ', f(P / 1000, 3) + ' kW', 'hi'], ['Q', f(Q / 1000, 3) + ' kvar'], ['S', f(Sx / 1000, 3) + ' kVA'],
        ['pf', f(Math.cos(th * Math.PI / 180), 3) + (X > 0 ? ' lagging' : X < 0 ? ' leading' : '')]]);
    }
    EE.buttons(F.ctl, [{ label: 'Y load', group: 'c', active: true, on: function () { conn = 'Y'; draw(); } }, { label: 'Δ load', group: 'c', on: function () { conn = 'D'; draw(); } }]);
    EE.slider(F.ctl, { label: 'V<sub>L</sub>', min: 110, max: 480, step: 5, value: VL, unit: 'V' }, function (v) { VL = v; draw(); });
    EE.slider(F.ctl, { label: 'R', min: 0, max: 30, step: 0.5, value: R, unit: 'Ω' }, function (v) { R = v; draw(); });
    EE.slider(F.ctl, { label: 'X (+L, −C)', min: -30, max: 30, step: 0.5, value: X, unit: 'Ω' }, function (v) { X = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };
  function powerTriangle(P, Q) {
    var w = 300, hh = 300, m = Math.max(P, Math.abs(Q), 1), k = 200 / m, x0 = 50, y0 = Q >= 0 ? 240 : 60;
    var s = S.open(w, hh, 'role="img" aria-label="power triangle"');
    var px = x0 + P * k, qy = y0 - Q * k;
    s += S.arrow(x0, y0, px, y0, 'accent', 3) + S.arrow(px, y0, px, qy, 'red', 3) + S.arrow(x0, y0, px, qy, 'violet', 3);
    s += S.text((x0 + px) / 2, y0 + (Q >= 0 ? 20 : -10), 'P', 'k-vl', 'middle', 'fill="var(--accent)"');
    s += S.text(px + 8, (y0 + qy) / 2, 'Q', 'k-vl', 'start', 'fill="var(--red)"');
    s += S.text((x0 + px) / 2 - 12, (y0 + qy) / 2 - 6, 'S', 'k-vl', 'end', 'fill="var(--violet)"');
    s += S.text(w / 2, 22, 'Power triangle (3 phases)', 'k-val', 'middle');
    return s + S.close();
  }
  EE.powerTriangle = powerTriangle;

  /* ---------- shared: three impedance controls ---------- */
  function zControls(parent, Z, names, onChange, max) {
    names.forEach(function (n, i) {
      parent.appendChild(h('div', { class: 'eew-sl-l', style: 'margin-top:6px;font-weight:650' }, n));
      var m = EE.slider(parent, { label: '|Z|', min: 1, max: max || 40, step: 0.5, value: Z[i][0], unit: 'Ω' }, function (v) { Z[i][0] = v; onChange(); });
      var a = EE.slider(parent, { label: 'angle', min: -90, max: 90, step: 1, value: Z[i][1], unit: '°' }, function (v) { Z[i][1] = v; onChange(); });
      Z[i].ctl = [m, a];
    });
    return function set(vals) { vals.forEach(function (v, i) { Z[i][0] = v[0]; Z[i][1] = v[1]; Z[i].ctl[0].set(v[0]); Z[i].ctl[1].set(v[1]); }); onChange(); };
  }

  /* ---------- 5. 4-wire unbalanced Y: neutral current ---------- */
  W.fourWire = function (el, a) {
    var F = EE.frame(el, 'Neutral current of a 4-wire load',
      'Each phase current is its own phase voltage ÷ its own impedance. Add the three currents tip-to-tail: whatever is left over flows back in the neutral. Press “Balanced” and the triangle closes — I<sub>N</sub> = 0.');
    var Vp = a.Vp || 240;
    var ex = [[10, 0], [5, 53.13], [10, -36.87]];
    var Z = ex.map(function (v) { return v.slice(); });
    var ro = h('div');
    function draw() {
      var V = [C.r(Vp, 0), C.r(Vp, -120), C.r(Vp, 120)];
      var I = V.map(function (v, i) { return C.div(v, C.r(Z[i][0], Z[i][1])); });
      var IN = C.add(C.add(I[0], I[1]), I[2]);
      var k = ['R', 'Y', 'B'];
      var vec = I.map(function (z, i) { return { z: z, color: COL[k[i]], label: 'I<tspan dy="3" font-size="10">' + k[i] + '</tspan>' }; });
      vec.push({ z: I[1], from: I[0], color: 'gold', dash: true, faint: true });
      vec.push({ z: I[2], from: C.add(I[0], I[1]), color: 'blue', dash: true, faint: true });
      vec.push({ z: IN, color: 'violet', w: 3.6, label: 'I<tspan dy="3" font-size="10">N</tspan>' });
      F.fig.innerHTML = EE.phasors(vec, { size: 360 });
      var P = I.reduce(function (s, z, i) { var m = C.abs(z); return s + m * m * Z[i][0] * Math.cos(Z[i][1] * Math.PI / 180); }, 0);
      ro.innerHTML = EE.readout([['I<sub>R</sub>', EE.pol(I[0], 'A')], ['I<sub>Y</sub>', EE.pol(I[1], 'A')], ['I<sub>B</sub>', EE.pol(I[2], 'A')],
        ['Neutral I<sub>N</sub>', EE.pol(IN, 'A'), 'hi'], ['Total P', f(P / 1000, 3) + ' kW']]);
    }
    EE.buttons(F.ctl, [{ label: 'Lecture example', on: function () { set(ex); } }, { label: 'Balanced', on: function () { set([[10, 30], [10, 30], [10, 30]]); } }]);
    var set = zControls(F.ctl, Z, ['Z<sub>R</sub>', 'Z<sub>Y</sub>', 'Z<sub>B</sub>'], draw);
    F.ctl.appendChild(ro); draw();
  };

  /* ---------- 6. two-wattmeter method ---------- */
  function twoWattCircuit() {
    var s = S.open(620, 230, 'role="img" aria-label="two-wattmeter connection"');
    var ys = { R: 60, Y: 130, B: 200 };
    ['R', 'Y', 'B'].forEach(function (k) { s += S.text(20, ys[k] + 5, k, 'k-lbl', 'middle', 'fill="var(--' + COL[k] + ')"') + S.line(34, ys[k], 470, ys[k]); });
    s += S.wattmeter(200, ys.R, 'W₁') + S.wattmeter(200, ys.B, 'W₂');
    // potential coils to Y
    s += S.path('M200,' + (ys.R - 51) + ' V20 H300 V' + ys.Y, 'k-thin', 'stroke-dasharray="5 4"') + S.dot(300, ys.Y, 3.5);
    s += S.path('M200,' + (ys.B - 51) + ' V150 H300 V' + ys.Y, 'k-thin', 'stroke-dasharray="5 4"');
    s += S.text(310, 34, 'voltage coils to line Y', 'k-val');
    s += '<rect x="470" y="35" width="120" height="190" rx="8" class="k-box"/>' + S.text(530, 125, '3-phase', 'k-lbl', 'middle') + S.text(530, 145, 'load (Y or Δ)', 'k-val', 'middle');
    s += S.text(200, ys.R + 26, 'current coil in R', 'k-val', 'middle') + S.text(200, ys.B + 26, 'current coil in B', 'k-val', 'middle');
    return s + S.close();
  }
  W.twoWattCircuit = function (el) { EE.still(el, twoWattCircuit(), 'Two-wattmeter method: current coils in two lines, voltage coils from those lines to the third line. P = W₁ + W₂ for any 3-wire load.'); };
  W.twoWatt = function (el) {
    var F = EE.frame(el, 'What the two wattmeters read as the power factor changes',
      'W₁ = V<sub>L</sub>I<sub>L</sub> cos(30° + θ), W₂ = V<sub>L</sub>I<sub>L</sub> cos(30° − θ). Slide θ past 60° (pf below 0.5): W₁ goes negative.');
    var VL = 240, IL = 8.74, th = 12.38;
    var ro = h('div'), bars = h('div', { class: 'eew-bars' });
    function bar(lab, v, m) {
      var w = Math.min(50, Math.abs(v) / m * 50);
      return '<div class="eew-bar"><b>' + lab + '</b><div class="t"><b></b><i class="' + (v < 0 ? 'neg' : '') + '" style="' + (v < 0 ? 'right:50%;' : 'left:50%;') + 'width:' + w + '%"></i></div><span>' + f(v) + ' W</span></div>';
    }
    function draw() {
      var W1 = VL * IL * Math.cos((30 + th) * Math.PI / 180), W2 = VL * IL * Math.cos((30 - th) * Math.PI / 180);
      var P = W1 + W2, Q = Math.sqrt(3) * (W2 - W1), m = VL * IL * 1.75;
      var VRN = C.r(1, 0), IR = C.r(0.6, -th), VRY = C.r(1, 30), VBY = C.r(1, 90), IB = C.r(0.6, 120 - th);
      F.fig.innerHTML = EE.phasors([
        { z: VRN, color: 'muted', faint: true, label: 'V<tspan dy="3" font-size="9">RN</tspan>' },
        { z: VRY, color: 'red', w: 3, label: 'V<tspan dy="3" font-size="9">RY</tspan>' },
        { z: IR, color: 'red', dash: true, label: 'I<tspan dy="3" font-size="9">R</tspan>' },
        { z: VBY, color: 'blue', w: 3, label: 'V<tspan dy="3" font-size="9">BY</tspan>' },
        { z: IB, color: 'blue', dash: true, label: 'I<tspan dy="3" font-size="9">B</tspan>' }
      ], { size: 330, scale: 1.1, arcs: [{ from: -th, to: 30, label: '30°+θ', r: 70, color: 'red' }, { from: 90, to: 120 - th, label: '30°−θ', r: 52, color: 'blue' }] });
      bars.innerHTML = bar('W₁', W1, m) + bar('W₂', W2, m) + bar('P', P, m);
      var note = Math.abs(th) > 60 ? '<div class="eew-note warn">pf = ' + f(Math.cos(th * Math.PI / 180), 3) + ' &lt; 0.5: one meter reads negative — reverse its voltage coil and subtract its reading.</div>'
        : Math.abs(Math.abs(th) - 60) < 0.6 ? '<div class="eew-note">pf = 0.5: one meter reads zero.</div>' : th === 0 ? '<div class="eew-note">Unity pf: the meters read the same.</div>' : '';
      ro.innerHTML = EE.readout([['P = W₁ + W₂', f(P) + ' W', 'hi'], ['Q = √3 (W₂ − W₁)', f(Q) + ' var'],
        ['pf = cos θ', f(Math.cos(th * Math.PI / 180), 3) + (th > 0 ? ' lagging' : th < 0 ? ' leading' : '')]]) + note;
    }
    EE.slider(F.ctl, { label: 'θ (load)', min: -90, max: 90, step: 0.1, value: th, unit: '°' }, function (v) { th = v; draw(); });
    EE.slider(F.ctl, { label: 'V<sub>L</sub>', min: 100, max: 480, step: 5, value: VL, unit: 'V' }, function (v) { VL = v; draw(); });
    EE.slider(F.ctl, { label: "I<sub>L</sub>", min: 1, max: 30, step: 0.01, value: 8.74, unit: 'A' }, function (v) { IL = v; draw(); });
    F.ctl.appendChild(bars); F.ctl.appendChild(ro); draw();
  };

  /* ---------- 7. unbalanced Δ ---------- */
  W.deltaUnbal = function (el) {
    var F = EE.frame(el, 'Unbalanced Δ load: phase currents → line currents',
      'Each phase current is its line voltage ÷ its impedance. Each line current is the difference of the two phase currents meeting at that corner — the three line currents always add to zero (no neutral).');
    var ex = [[10, 0], [15, 90], [5, 30]];
    var Z = ex.map(function (v) { return v.slice(); }), VL = 240, show = 'both';
    var ro = h('div');
    function draw() {
      var V = { RY: C.r(VL, 0), YB: C.r(VL, -120), BR: C.r(VL, 120) };
      var I = { RY: C.div(V.RY, C.r(Z[0][0], Z[0][1])), YB: C.div(V.YB, C.r(Z[1][0], Z[1][1])), BR: C.div(V.BR, C.r(Z[2][0], Z[2][1])) };
      var L = { R: C.sub(I.RY, I.BR), Y: C.sub(I.YB, I.RY), B: C.sub(I.BR, I.YB) };
      var vec = [];
      if (show !== 'line') [['RY', 'red'], ['YB', 'gold'], ['BR', 'blue']].forEach(function (p) { vec.push({ z: I[p[0]], color: p[1], dash: show === 'both', label: 'I<tspan dy="3" font-size="9">' + p[0] + '</tspan>' }); });
      if (show !== 'phase') [['R', 'red'], ['Y', 'gold'], ['B', 'blue']].forEach(function (p) { vec.push({ z: L[p[0]], color: p[1], w: 3.4, label: 'I<tspan dy="3" font-size="9">' + p[0] + '</tspan>' }); });
      F.fig.innerHTML = EE.phasors(vec, { size: 360 });
      var P = ['RY', 'YB', 'BR'].reduce(function (s, k, i) { var m = C.abs(I[k]); return s + m * m * Z[i][0] * Math.cos(Z[i][1] * Math.PI / 180); }, 0);
      ro.innerHTML = EE.readout([['I<sub>RY</sub>, I<sub>YB</sub>, I<sub>BR</sub>', EE.pol(I.RY) + ', ' + EE.pol(I.YB) + ', ' + EE.pol(I.BR) + ' A'],
        ['I<sub>R</sub>', EE.pol(L.R, 'A'), 'hi'], ['I<sub>Y</sub>', EE.pol(L.Y, 'A'), 'hi'], ['I<sub>B</sub>', EE.pol(L.B, 'A'), 'hi'], ['Total P', f(P) + ' W']]);
    }
    EE.buttons(F.ctl, [{ label: 'Both', group: 'v', active: true, on: function () { show = 'both'; draw(); } }, { label: 'Phase currents', group: 'v', on: function () { show = 'phase'; draw(); } },
      { label: 'Line currents', group: 'v', on: function () { show = 'line'; draw(); } }, { label: 'Example 3.6.1', on: function () { set(ex); } }]);
    var set = zControls(F.ctl, Z, ['Z₁ (R–Y)', 'Z₂ (Y–B)', 'Z₃ (B–R)'], draw);
    F.ctl.appendChild(ro); draw();
  };

  /* ---------- 8. 3-wire unbalanced Y: neutral shift (Millman) ---------- */
  W.millman = function (el) {
    var F = EE.frame(el, 'Neutral shift: where the load star point ends up',
      'With no neutral wire the load star point N′ moves to the Millman point. Each load now sees the voltage from N′ to its line (coloured arrows), not the 240 V it was built for. Make the load balanced: N′ returns to N.');
    var ex = [[24, 0], [5, 30], [10, -50]];
    var Z = ex.map(function (v) { return v.slice(); }), Vp = 240;
    var ro = h('div');
    function draw() {
      var V = [C.r(Vp, 0), C.r(Vp, -120), C.r(Vp, 120)];
      var Y = Z.map(function (z) { return C.inv(C.r(z[0], z[1])); });
      var num = [0, 0], den = [0, 0];
      V.forEach(function (v, i) { num = C.add(num, C.mul(v, Y[i])); den = C.add(den, Y[i]); });
      var N2 = C.div(num, den);
      var k = ['R', 'Y', 'B'];
      var vec = V.map(function (v, i) { return { z: v, color: 'muted', faint: true, label: k[i] }; });
      V.forEach(function (v, i) { vec.push({ z: C.sub(v, N2), from: N2, color: COL[k[i]], w: 3, mid: true, label: 'V<tspan dy="3" font-size="9">' + k[i] + 'N′</tspan>' }); });
      F.fig.innerHTML = EE.phasors(vec, { size: 360, scale: Vp * 1.15, points: [{ z: [0, 0], label: 'N', color: 'text' }, { z: N2, label: 'N′', color: 'violet' }] });
      var rows = [['Neutral shift V<sub>N′N</sub>', EE.pol(N2, 'V'), 'hi']];
      V.forEach(function (v, i) {
        var Vl = C.sub(v, N2), m = C.abs(Vl);
        rows.push(['Load ' + k[i] + ' sees', f(m) + ' V' + (m > Vp * 1.05 ? ' ⚠ over' : m < Vp * 0.95 ? ' (under)' : ''), m > Vp * 1.05 ? 'warn' : '']);
      });
      rows.push(['I<sub>R</sub>, I<sub>Y</sub>, I<sub>B</sub>', V.map(function (v, i) { return f(C.abs(C.mul(C.sub(v, N2), Y[i]))); }).join(', ') + ' A']);
      ro.innerHTML = EE.readout(rows);
    }
    EE.buttons(F.ctl, [{ label: 'Example 3.6.3', on: function () { set(ex); } }, { label: 'Balanced', on: function () { set([[10, 20], [10, 20], [10, 20]]); } },
      { label: 'One light load', on: function () { set([[40, 0], [10, 0], [10, 0]]); } }]);
    var set = zControls(F.ctl, Z, ['Z<sub>R</sub>', 'Z<sub>Y</sub>', 'Z<sub>B</sub>'], draw);
    F.ctl.appendChild(ro); draw();
  };
})();
