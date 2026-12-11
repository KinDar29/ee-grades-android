/* More widgets: worked examples solved two ways (wex), predict-then-reveal questions (quiz),
 * and the complete phase/line phasor diagram for three-phase systems (lpAll). Needs G (gens.js). */
(function () {
  'use strict';
  var EE = window.EE, W = EE.widgets, h = EE.h, C = EE.C, f = EE.f;
  function T(s) { return window.G ? G.T(s) : s; }

  W.wex = function (el, a) {
    var list = (G.WEX[a.u] || []), fn = list[a.i || 0];
    if (!fn) { el.innerHTML = ''; return; }
    el.innerHTML = ''; el.classList.add('eew-on', 'wex');
    var head = h('div', { class: 'eew-head' }), body = h('div', { class: 'wex-body' });
    el.appendChild(head); el.appendChild(body);
    var cur = 0, ex;
    function draw() {
      head.innerHTML = '<span class="eew-badge">Worked example</span> ' + ex.t;
      var tabs = ex.m.map(function (m, i) { return '<button type="button" class="wex-tab' + (i === cur ? ' on' : '') + '" data-i="' + i + '">' + (i ? 'Method ' : 'Method ') + String.fromCharCode(65 + i) + ': ' + m[0] + '</button>'; }).join('');
      body.innerHTML = '<div class="wex-given">' + T(ex.g) + '</div><div class="wex-tabs">' + tabs + '</div>' +
        '<ol class="wex-steps">' + ex.m[cur][1].map(function (s) { return '<li>' + T(s) + '</li>'; }).join('') + '</ol>' +
        '<div class="wex-ans"><b>Answer:</b> ' + T(ex.a) + '</div>' +
        '<div class="wex-foot"><button type="button" class="wex-new">🎲 New numbers</button><span class="muted">Try it yourself first, then compare both methods.</span></div>';
      body.querySelectorAll('.wex-tab').forEach(function (b) { b.addEventListener('click', function () { cur = +b.getAttribute('data-i'); draw(); }); });
      body.querySelector('.wex-new').addEventListener('click', function () { ex = fn(); draw(); });
    }
    ex = fn(); draw();
  };

  W.quiz = function (el, a) {
    var q = (G.QUIZ[a.u] || [])[a.i || 0];
    if (!q) { el.innerHTML = ''; return; }
    el.innerHTML = ''; el.classList.add('eew-on', 'qz');
    el.appendChild(h('div', { class: 'eew-head' }, '<span class="eew-badge">Predict first</span> ' + q.q));
    var opts = h('div', { class: 'qz-opts' }), why = h('div', { class: 'qz-why' });
    q.o.forEach(function (t, i) {
      var b = h('button', { type: 'button', class: 'qz-o' }, String.fromCharCode(65 + i) + '. ' + t);
      b.addEventListener('click', function () {
        opts.querySelectorAll('.qz-o').forEach(function (x, j) { x.classList.remove('ok', 'no'); if (j === q.a) x.classList.add('ok'); });
        if (i !== q.a) b.classList.add('no');
        why.innerHTML = (i === q.a ? '<b class="qz-good">✓ Right.</b> ' : '<b class="qz-bad">Not quite.</b> ') + q.w;
      });
      opts.appendChild(b);
    });
    el.appendChild(opts); el.appendChild(why);
  };

  /* complete phase/line diagram: Y (voltages) or Δ (currents), either sequence, any θ */
  W.lpAll = function (el) {
    var F = EE.frame(el, 'Phase and line values on one diagram',
      'Switch the connection and the sequence, and move θ. The 120° between phases never changes; the line quantity is always √3 times the phase quantity and 30° away from it; the angle a wattmeter on line R sees is 30° ± θ.');
    var conn = 'Y', seq = 1, th = 30, ro = h('div');
    function sub(t) { return '<tspan dy="3" font-size="10">' + t + '</tspan>'; }
    function draw() {
      var s = seq, vec = [], arcs = [], rows;
      var nm = s > 0 ? ['R', 'Y', 'B'] : ['R', 'B', 'Y'];
      if (conn === 'Y') {
        var V = { R: C.r(1, 0), Y: C.r(1, -120 * s), B: C.r(1, 120 * s) };
        var L = { RY: C.sub(V.R, V.Y), YB: C.sub(V.Y, V.B), BR: C.sub(V.B, V.R) }, IR = C.r(0.62, -th);
        vec.push({ z: V.R, color: 'red', label: 'V' + sub('RN') }, { z: V.Y, color: 'gold', label: 'V' + sub('YN') }, { z: V.B, color: 'blue', label: 'V' + sub('BN') });
        vec.push({ z: C.sc(V.Y, -1), from: V.R, color: 'gold', dash: true, w: 1.8, mid: true, label: '−V' + sub('YN') });
        vec.push({ z: L.RY, color: 'violet', w: 3.2, label: 'V' + sub('RY') }, { z: L.YB, color: 'violet', w: 2, faint: true, label: 'V' + sub('YB') }, { z: L.BR, color: 'violet', w: 2, faint: true, label: 'V' + sub('BR') });
        vec.push({ z: IR, color: 'accent', w: 2.6, label: 'I' + sub('R') });
        arcs.push({ from: Math.min(0, -120 * s), to: Math.max(0, -120 * s), label: '120°', r: 30, color: 'muted' });
        arcs.push({ from: 0, to: 30 * s, label: '30°', r: 62, color: 'gold' });
        if (th) arcs.push({ from: -th, to: 0, label: 'θ', r: 94, color: 'accent' });
        arcs.push({ from: -th, to: 30 * s, label: (s > 0 ? '30°+θ' : 'θ−30°'), r: 128, color: 'violet' });
        rows = [['|V<sub>RY</sub>| / |V<sub>RN</sub>|', f(C.abs(L.RY), 4) + ' = √3', 'hi'], ['V<sub>RY</sub> vs V<sub>RN</sub>', (s > 0 ? 'leads by 30°' : 'lags by 30°')],
          ['I<sub>L</sub> = I<sub>p</sub>', 'same wire in Y'], ['I<sub>R</sub> vs V<sub>RN</sub>', 'lags by θ = ' + th + '°'], ['V<sub>RY</sub> vs I<sub>R</sub>', f(30 * s + th, 3) + '° (' + (s > 0 ? '30° + θ' : 'θ − 30°') + ')', 'hi']];
      } else {
        var Iph = { RY: C.r(1, 30 * s - th), YB: C.r(1, 30 * s - th - 120 * s), BR: C.r(1, 30 * s - th + 120 * s) };
        var IL = C.sub(Iph.RY, Iph.BR), IY = C.sub(Iph.YB, Iph.RY), IB = C.sub(Iph.BR, Iph.YB);
        vec.push({ z: C.r(1.9, 30 * s), color: 'muted', faint: true, label: 'V' + sub('RY') });
        vec.push({ z: Iph.RY, color: 'red', label: 'I' + sub('RY') }, { z: Iph.YB, color: 'gold', label: 'I' + sub('YB') }, { z: Iph.BR, color: 'blue', label: 'I' + sub('BR') });
        vec.push({ z: C.sc(Iph.BR, -1), from: Iph.RY, color: 'blue', dash: true, w: 1.8, mid: true, label: '−I' + sub('BR') });
        vec.push({ z: IL, color: 'violet', w: 3.2, label: 'I' + sub('R') }, { z: IY, color: 'violet', w: 2, faint: true, label: 'I' + sub('Y') }, { z: IB, color: 'violet', w: 2, faint: true, label: 'I' + sub('B') });
        var aRY = 30 * s - th, aYB = aRY - 120 * s;
        arcs.push({ from: Math.min(aRY, aYB), to: Math.max(aRY, aYB), label: '120°', r: 30, color: 'muted' });
        arcs.push({ from: Math.min(aRY, C.ang(IL)), to: Math.max(aRY, C.ang(IL)), label: '30°', r: 62, color: 'blue' });
        if (th) arcs.push({ from: Math.min(aRY, 30 * s), to: Math.max(aRY, 30 * s), label: 'θ', r: 94, color: 'accent' });
        rows = [['|I<sub>R</sub>| / |I<sub>RY</sub>|', f(C.abs(IL), 4) + ' = √3', 'hi'], ['I<sub>R</sub> vs I<sub>RY</sub>', (s > 0 ? 'lags by 30°' : 'leads by 30°')],
          ['V<sub>L</sub> = V<sub>p</sub>', 'each phase is across two lines'], ['I<sub>RY</sub> vs V<sub>RY</sub>', 'lags by θ = ' + th + '°'], ['V<sub>RY</sub> vs I<sub>R</sub>', f(C.ang(C.r(1, 30 * s)) - C.ang(IL), 3) + '°', 'hi']];
      }
      F.fig.innerHTML = EE.phasors(vec, { size: 380, scale: conn === 'Y' ? 1.85 : 1.95, arcs: arcs });
      ro.innerHTML = '<div class="muted" style="font-size:13px;margin:4px 0">Sequence ' + nm.join('-') + ', ' + (conn === 'Y' ? 'Y (voltages)' : 'Δ (currents)') + '</div>' + EE.readout(rows);
    }
    EE.buttons(F.ctl, [{ label: 'Y: voltages', group: 'c', active: true, on: function () { conn = 'Y'; draw(); } }, { label: 'Δ: currents', group: 'c', on: function () { conn = 'D'; draw(); } }]);
    EE.buttons(F.ctl, [{ label: 'R-Y-B', group: 's', active: true, on: function () { seq = 1; draw(); } }, { label: 'R-B-Y', group: 's', on: function () { seq = -1; draw(); } }]);
    EE.slider(F.ctl, { label: 'θ (load)', min: -60, max: 75, step: 1, value: th, unit: '°' }, function (v) { th = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };
})();
