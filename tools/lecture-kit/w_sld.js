if (!window.SLD) {
/* Single-line diagrams for EE124 Unit VI-A (per-unit conversion).
 * window.SLD: sym (IEC / ANSI symbol drawings), gen() a random radial system,
 * solve(p) every base and per-unit value, given(p, q) the problem as a paragraph,
 * svg(p, style, opts) the single-line diagram. No dependencies; Math.random only. */
(function () {
  'use strict';
  var SLD = window.SLD = {};
  var S3 = Math.sqrt(3);
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function sig(x, n) { if (!isFinite(x)) return '∞'; if (x === 0) return '0'; var s = Number(x.toPrecision(n || 4)); return String(s); }
  SLD.sig = sig;
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  /* ---------------- symbols (drawn around a point on a horizontal wire) ---------------- */
  var W = 'stroke="currentColor" stroke-width="2" fill="none"';
  function ln(x1, y1, x2, y2, extra) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" ' + W + (extra || '') + '/>'; }
  function tx(x, y, t, o) { o = o || {}; return '<text x="' + x + '" y="' + y + '" font-size="' + (o.s || 12) + '" text-anchor="' + (o.a || 'middle') + '" fill="currentColor"' + (o.w ? ' font-weight="' + o.w + '"' : '') + (o.i ? ' font-style="italic"' : '') + '>' + t + '</text>'; }
  var sym = SLD.sym = {};
  // each takes the left (x) and right (x + w) wire ends at height y; w = 40 unless noted
  sym.gen = function (x, y, st) { // source at the left end: circle 18 px radius centred at x
    var s = '<circle cx="' + x + '" cy="' + y + '" r="18" ' + W + '/>';
    if (st === 'IEC') s += tx(x, y + 1, 'G', { s: 14, w: 700 }) + '<path d="M' + (x - 7) + ',' + (y + 9) + ' q3.5,-5 7,0 t7,0" ' + W + ' stroke-width="1.6"/>';
    else s += '<path d="M' + (x - 11) + ',' + y + ' q5.5,-11 11,0 t11,0" ' + W + '/>';
    return s;
  };
  sym.motor = function (x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="18" ' + W + '/>' + tx(x, y + 5, 'M', { s: 15, w: 700 }); };
  sym.tx = function (x, y, st) { // occupies x..x+60
    if (st === 'IEC') return '<circle cx="' + (x + 22) + '" cy="' + y + '" r="16" ' + W + '/><circle cx="' + (x + 38) + '" cy="' + y + '" r="16" ' + W + '/>' + ln(x, y, x + 6, y) + ln(x + 54, y, x + 60, y);
    var s = ln(x, y, x + 20, y) + ln(x + 40, y, x + 60, y);
    // primary winding: bumps bulging right; secondary: bumps bulging left; core lines between
    s += '<path d="M' + (x + 20) + ',' + (y - 18) + ' a6,6 0 0 1 0,12 a6,6 0 0 1 0,12 a6,6 0 0 1 0,12" ' + W + '/>';
    s += '<path d="M' + (x + 40) + ',' + (y - 18) + ' a6,6 0 0 0 0,12 a6,6 0 0 0 0,12 a6,6 0 0 0 0,12" ' + W + '/>';
    s += ln(x + 20, y - 18, x + 20, y - 18) + ln(x + 28, y - 20, x + 28, y + 20) + ln(x + 32, y - 20, x + 32, y + 20);
    return s;
  };
  sym.cb = function (x, y, st) { // x..x+40
    if (st === 'IEC') return ln(x, y, x + 12, y) + ln(x + 12, y, x + 30, y - 12) + ln(x + 28, y, x + 40, y) +
      ln(x + 24, y - 4, x + 32, y + 4) + ln(x + 24, y + 4, x + 32, y - 4);
    return ln(x, y, x + 10, y) + '<rect x="' + (x + 10) + '" y="' + (y - 10) + '" width="20" height="20" ' + W + '/>' + ln(x + 30, y, x + 40, y) + tx(x + 20, y - 15, '52', { s: 10 });
  };
  sym.ds = function (x, y, st) { // disconnect / isolator
    if (st === 'IEC') return ln(x, y, x + 12, y) + ln(x + 12, y, x + 30, y - 12) + ln(x + 28, y, x + 40, y) + ln(x + 28, y - 7, x + 28, y + 7);
    return ln(x, y, x + 10, y) + '<circle cx="' + (x + 12) + '" cy="' + y + '" r="2.5" ' + W + '/>' + ln(x + 13, y - 1, x + 29, y - 12) + '<circle cx="' + (x + 28) + '" cy="' + y + '" r="2.5" ' + W + '/>' + ln(x + 30, y, x + 40, y) + tx(x + 20, y - 15, '89', { s: 10 });
  };
  sym.fuse = function (x, y, st) {
    if (st === 'IEC') return ln(x, y, x + 40, y) + '<rect x="' + (x + 10) + '" y="' + (y - 6) + '" width="20" height="12" ' + W + '/>';
    return ln(x, y, x + 8, y) + '<path d="M' + (x + 8) + ',' + y + ' c4,-12 8,-12 12,0 s8,12 12,0" ' + W + '/>' + ln(x + 32, y, x + 40, y);
  };
  sym.ct = function (x, y, st) {
    if (st === 'IEC') return ln(x, y, x + 40, y) + '<circle cx="' + (x + 20) + '" cy="' + y + '" r="8" ' + W + '/>';
    return ln(x, y, x + 40, y) + '<path d="M' + (x + 8) + ',' + (y - 4) + ' a4,4 0 0 1 8,0 a4,4 0 0 1 8,0 a4,4 0 0 1 8,0" ' + W + '/>';
  };
  sym.vt = function (x, y, st) { // from a point on the wire down to ground
    var s = ln(x + 20, y, x + 20, y + 8);
    if (st === 'IEC') s += '<circle cx="' + (x + 20) + '" cy="' + (y + 18) + '" r="10" ' + W + '/><circle cx="' + (x + 20) + '" cy="' + (y + 30) + '" r="10" ' + W + '/>';
    else s += '<path d="M' + (x + 10) + ',' + (y + 20) + ' a5,5 0 0 0 10,0 a5,5 0 0 0 10,0" ' + W + '/><path d="M' + (x + 10) + ',' + (y + 28) + ' a5,5 0 0 1 10,0 a5,5 0 0 1 10,0" ' + W + '/>' + ln(x + 20, y + 8, x + 20, y + 20);
    s += ln(x + 20, y + 40, x + 20, y + 46) + sym.gnd(x + 20, y + 46);
    return ln(x, y, x + 40, y) + s;
  };
  sym.gnd = function (cx, y) { return ln(cx - 10, y, cx + 10, y) + ln(cx - 6, y + 4, cx + 6, y + 4) + ln(cx - 2, y + 8, cx + 2, y + 8); };
  sym.cap = function (x, y, st) { // shunt capacitor from the wire to ground
    var s = ln(x + 20, y, x + 20, y + 14) + ln(x + 10, y + 14, x + 30, y + 14);
    s += st === 'IEC' ? ln(x + 10, y + 20, x + 30, y + 20) : '<path d="M' + (x + 10) + ',' + (y + 23) + ' q10,-6 20,0" ' + W + '/>';
    return ln(x, y, x + 40, y) + s + ln(x + 20, y + 20, x + 20, y + 30) + sym.gnd(x + 20, y + 30);
  };
  sym.load = function (x, y) { return ln(x, y, x, y + 16) + '<path d="M' + (x - 6) + ',' + (y + 14) + ' L' + x + ',' + (y + 26) + ' L' + (x + 6) + ',' + (y + 14) + ' Z" fill="currentColor"/>'; };
  sym.bus = function (x, y, h) { h = h || 50; return '<line x1="' + x + '" y1="' + (y - h / 2) + '" x2="' + x + '" y2="' + (y + h / 2) + '" stroke="currentColor" stroke-width="6"/>'; };
  sym.wye = function (x, y, gnd) { var s = ln(x, y, x, y - 6) + ln(x, y, x - 5, y + 4) + ln(x, y, x + 5, y + 4); if (gnd) s += ln(x, y, x, y + 8) + ln(x - 4, y + 8, x + 4, y + 8); return s.replace(/stroke-width="2"/g, 'stroke-width="1.5"'); };
  sym.delta = function (x, y) { return '<path d="M' + x + ',' + (y - 6) + ' L' + (x + 6) + ',' + (y + 5) + ' L' + (x - 6) + ',' + (y + 5) + ' Z" stroke="currentColor" stroke-width="1.5" fill="none"/>'; };

  /* ---------------- a random radial system ---------------- */
  var LV = { 11: [11, 11, 11.5], 13.2: [13.2, 13.2, 13.8], 13.8: [13.8, 13.8, 13.2], 20: [20, 20, 21], 22: [22, 22, 21] };
  var HV2 = { 66: [66, 63, 66], 69: [69, 66, 69], 110: [110, 110, 105], 115: [115, 110, 115], 132: [132, 132, 125], 138: [138, 132, 138], 230: [230, 220, 230] };
  SLD.gen = function () {
    var Vg = pick([11, 13.2, 13.8, 20, 22]), HV = pick([66, 69, 110, 115, 132, 138, 230]);
    var St2 = pick([20, 25, 30, 40, 50]), pf = pick([0.8, 0.85, 0.9]), LVo = pick([4.16, 6.6, 11, 12.47, 13.2, 13.8]);
    var p = {
      Sb: pick([100, 100, 100, 50]), zone: pick([1, 1, 2]),
      Sg: pick([40, 50, 60, 75, 100]), Vg: Vg, xg: pick([0.12, 0.15, 0.18, 0.2, 0.25]),
      St1: pick([50, 60, 75, 100]), LV1: pick(LV[Vg]), HV1: HV, xt1: pick([0.06, 0.08, 0.1, 0.12]),
      Xl: Math.max(2, Math.round(HV * HV / 100 * pick([0.04, 0.06, 0.08, 0.1, 0.15]))), Rl: 0,
      St2: St2, HV2: pick(HV2[HV]), LV2: LVo, xt2: pick([0.05, 0.06, 0.07, 0.08, 0.1]),
      pf: pf, Vload: Number((LVo * pick([0.95, 0.97, 1])).toFixed(2)), ipu: pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6]), vg: pick([0.95, 1, 1.02, 1.05])
    };
    p.Rl = Math.round(p.Xl * pick([0, 0.1, 0.15, 0.2]));
    p.P = Number((St2 * pick([0.5, 0.6, 0.7, 0.8]) * pf).toFixed(1));
    return p;
  };
  SLD.example = function () { // the lecture's worked example
    return { Sb: 100, zone: 1, Sg: 50, Vg: 13.8, xg: 0.2, St1: 60, LV1: 13.2, HV1: 115, xt1: 0.1, Rl: 4, Xl: 40, St2: 40, HV2: 110, LV2: 13.2, xt2: 0.08, pf: 0.8, P: 24, Vload: 12.5, ipu: 0.3, vg: 1.05 };
  };
  SLD.solve = function (p) {
    var Vb1, Vb2, Vb3;
    if (p.zone === 2) { Vb2 = p.HV1; Vb1 = Vb2 * p.LV1 / p.HV1; } else { Vb1 = p.Vg; Vb2 = Vb1 * p.HV1 / p.LV1; }
    Vb3 = Vb2 * p.LV2 / p.HV2;
    var Zb = [Vb1 * Vb1 / p.Sb, Vb2 * Vb2 / p.Sb, Vb3 * Vb3 / p.Sb], Ib = [Vb1, Vb2, Vb3].map(function (v) { return p.Sb * 1000 / (S3 * v); });
    var xg = p.xg * Math.pow(p.Vg / Vb1, 2) * p.Sb / p.Sg, xt1 = p.xt1 * Math.pow(p.LV1 / Vb1, 2) * p.Sb / p.St1;
    var rl = p.Rl / Zb[1], xl = p.Xl / Zb[1], xt2 = p.xt2 * Math.pow(p.HV2 / Vb2, 2) * p.Sb / p.St2;
    var S = p.P / p.pf, th = Math.acos(p.pf), Zm = p.Vload * p.Vload / S, IL = S * 1000 / (S3 * p.Vload);
    return { Vb1: Vb1, Vb2: Vb2, Vb3: Vb3, Zb1: Zb[0], Zb2: Zb[1], Zb3: Zb[2], Ib1: Ib[0], Ib2: Ib[1], Ib3: Ib[2],
      xg: xg, xt1: xt1, rl: rl, xl: xl, xt2: xt2, S: S, th: th * 180 / Math.PI, Zm: Zm, zl: Zm / Zb[2], zr: Zm / Zb[2] * p.pf, zx: Zm / Zb[2] * Math.sin(th),
      IL: IL, iL: IL / Ib[2], vL: p.Vload / Vb3, Pp: p.P / p.Sb, IlineA: p.ipu * Ib[1], VgkV: p.vg * Vb1 };
  };
  function kv(v) { return sig(v, 4) + '-kV'; }
  SLD.given = function (p, q) {
    var t = 'A ' + p.Sg + '-MVA, ' + kv(p.Vg) + ' generator with a reactance of ' + p.xg + ' pu is connected through a ' + p.St1 + '-MVA, ' + p.LV1 + '/' + p.HV1 + '-kV transformer of ' + p.xt1 +
      ' pu reactance to a ' + kv(p.HV1) + ' transmission line of impedance ' + (p.Rl ? p.Rl + ' + j' + p.Xl : 'j' + p.Xl) + ' Ω. At the receiving end, a ' + p.St2 + '-MVA, ' + p.HV2 + '/' + p.LV2 +
      '-kV transformer of ' + p.xt2 + ' pu reactance supplies a load of ' + p.P + ' MW at ' + p.pf + ' power factor lagging at ' + p.Vload + ' kV. Each machine and transformer reactance is on its own rating. ' +
      'Take a base of ' + p.Sb + ' MVA and ' + (p.zone === 2 ? p.HV1 + ' kV in the transmission line' : p.Vg + ' kV in the generator circuit') + '.';
    return t + (q ? ' ' + q : '');
  };

  /* ---------------- the single-line diagram ---------------- */
  SLD.svg = function (p, st, o) {
    o = o || {}; st = st || 'IEC';
    var y = 110, s = '<svg viewBox="' + (o.zones ? '0 0 800 230' : '0 44 800 186') + '" style="width:100%;max-width:800px" role="img" aria-label="single-line diagram (' + st + ' symbols)" font-family="system-ui,sans-serif">';
    var r = o.sol;
    if (o.zones && r) {
      var z = [[10, 226, 'Zone 1', r.Vb1], [236, 566, 'Zone 2 (line)', r.Vb2], [576, 790, 'Zone 3', r.Vb3]];
      z.forEach(function (q, i) {
        s += '<rect x="' + q[0] + '" y="8" width="' + (q[1] - q[0]) + '" height="22" rx="4" fill="' + ['#e8f3ee', '#eef0f7', '#f7efe6'][i] + '" opacity="0.9"/>' +
          tx((q[0] + q[1]) / 2, 23, q[2] + ': V<tspan dy="3" font-size="9">b</tspan><tspan dy="-3"> = ' + sig(q[3], 4) + ' kV</tspan>', { s: 12 });
      });
      s = s.replace(/fill="currentColor">Zone/g, 'fill="#223">Zone');
    }
    s += sym.gen(40, y, st) + ln(58, y, 70, y) + sym.cb(70, y, st) + ln(110, y, 130, y) + sym.tx(130, y, st) + ln(190, y, 230, y) + sym.bus(230, y);
    s += ln(230, y, 290, y) + ln(290, y, 510, y) + ln(510, y, 570, y) + sym.bus(570, y);
    s += ln(570, y, 590, y) + sym.tx(590, y, st) + ln(650, y, 660, y) + sym.cb(660, y, st) + ln(700, y, 740, y) + sym.load(740, y);
    // winding marks
    s += sym.wye(144, y - 30, true) + sym.delta(176, y - 30) + sym.delta(604, y - 30) + sym.wye(636, y - 30, true);
    // labels
    s += tx(40, y + 38, 'G', { w: 700 }) + tx(160, y + 38, 'T₁', { w: 700 }) + tx(400, y - 10, 'Line', { w: 700 }) + tx(620, y + 38, 'T₂', { w: 700 }) + tx(740, y + 44, 'Load', { w: 700 });
    s += tx(230, y + 40, 'bus 1', { s: 11 }) + tx(570, y + 40, 'bus 2', { s: 11 });
    if (p) {
      var L = [[40, p.Sg + ' MVA', kv(p.Vg).replace('-', ' '), 'X = ' + p.xg + ' pu'], [160, p.St1 + ' MVA', p.LV1 + '/' + p.HV1 + ' kV', 'X = ' + p.xt1 + ' pu'],
        [400, (p.Rl ? p.Rl + ' + j' + p.Xl : 'j' + p.Xl) + ' Ω', p.HV1 + ' kV', ''], [620, p.St2 + ' MVA', p.HV2 + '/' + p.LV2 + ' kV', 'X = ' + p.xt2 + ' pu'],
        [740, p.P + ' MW', 'pf ' + p.pf + ' lag', p.Vload + ' kV']];
      L.forEach(function (q, i) {
        var yy = i === 2 ? y + 18 : y + 56;
        for (var k = 1; k < 4; k++) if (q[k]) s += tx(q[0], yy + (k - 1) * 15, esc(q[k]), { s: 11.5 });
      });
    }
    return s + '</svg>';
  };
})();
}
/* Unit VI-A widgets (need window.SLD from sld_core.js): IEC/ANSI symbol table,
 * single-line diagram reader with voltage zones and the per-unit impedance diagram,
 * and the base-change check (per unit changes, actual values do not). */
(function () {
  'use strict';
  var EE = window.EE, W = EE.widgets, h = EE.h;
  function sig(x) { return window.SLD ? SLD.sig(x, 4) : String(x); }

  W.sldSym = function (el) {
    if (!window.SLD) { el.innerHTML = ''; return; }
    el.innerHTML = ''; el.classList.add('eew-on');
    var y = 30, rows = [
      ['Generator', function (s) { return SLD.sym.gen(40, y, s); }, 'IEC writes G (and ~) in the circle; ANSI one-lines usually show only the sine wave, sometimes with G.'],
      ['Motor', function () { return SLD.sym.motor(40, y); }, 'Same in both: a circle with M. Large motors are sources during faults, so they stay in the diagram.'],
      ['Two-winding transformer', function (s) { return SLD.sym.tx(10, y, s); }, 'IEC: two overlapping circles. ANSI: two coils with the core lines between them. The kV ratio and MVA are written beside it.'],
      ['Circuit breaker', function (s) { return SLD.sym.cb(20, y, s); }, 'IEC: a switch with a cross on the fixed contact. ANSI: a square, often with device number 52 (IEEE C37.2).'],
      ['Disconnect switch (isolator)', function (s) { return SLD.sym.ds(20, y, s); }, 'Opened only with no current. IEC: switch with a bar; ANSI: knife blade, device number 89.'],
      ['Fuse', function (s) { return SLD.sym.fuse(20, y, s); }, 'IEC: a rectangle with the wire through it. ANSI: an S-shaped curve (a rectangle is also used).'],
      ['Current transformer (CT)', function (s) { return SLD.sym.ct(20, y, s); }, 'Feeds meters and relays, not loads. IEC: a ring on the conductor; ANSI: a small coil beside it.'],
      ['Shunt capacitor bank', function (s) { return SLD.sym.cap(20, y - 12, s); }, 'IEC: two straight plates; ANSI: one plate curved. Used for power-factor correction (Unit II).'],
      ['Bus', function () { return SLD.sym.bus(40, y, 44); }, 'Same in both: a thick bar. Everything connected to it is at the same voltage.'],
      ['Load', function () { return SLD.sym.load(40, y - 14); }, 'Same in both: an arrow leaving the bus, labelled with MW (or MVA) and power factor.'],
      ['Wye / grounded wye / delta winding', function () { return SLD.sym.wye(22, y + 2) + SLD.sym.wye(42, y, true) + SLD.sym.delta(62, y + 1); }, 'Drawn beside each transformer or generator winding. They do not change per-unit impedances, but they matter for zero sequence (topic B).']
    ];
    var t = '<div class="eew-head"><span class="eew-badge">Reference</span> Single-line diagram symbols — IEC 60617 and ANSI/IEEE Std 315</div>' +
      '<table class="sld-sym"><tr><th>Element</th><th>IEC</th><th>ANSI</th><th>How to read it</th></tr>';
    rows.forEach(function (r) {
      function svg(st) { return '<svg viewBox="0 0 80 64" width="80" height="64" style="color:inherit">' + r[1](st) + '</svg>'; }
      t += '<tr><td><b>' + r[0] + '</b></td><td>' + svg('IEC') + '</td><td>' + svg('ANSI') + '</td><td>' + r[2] + '</td></tr>';
    });
    el.innerHTML = t + '</table><div class="eew-hint">Drawings are simplified; companies often mix the two styles. The labels beside each symbol (MVA, kV, % or per-unit impedance) are what the calculations use.</div>';
  };

  W.sldRead = function (el) {
    if (!window.SLD) { el.innerHTML = ''; return; }
    var F = EE.frame(el, 'Read a single-line diagram: symbols, voltage zones and the per-unit impedance diagram',
      'Switch between IEC and ANSI symbols — the system is the same. “Zones” shades the parts separated by transformers and shows the base voltage of each; “Impedance diagram” replaces every element by its per-unit impedance on the common base.');
    F.el.querySelector('.eew-body').classList.add('wide');
    var st = 'IEC', view = 'sld', p = SLD.example(), r = SLD.solve(p);
    function zbox(x, label, val) {
      return '<rect x="' + (x - 8) + '" y="40" width="112" height="26" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><text x="' + (x + 48) + '" y="32" font-size="12" text-anchor="middle" fill="currentColor">' + label + '</text>' +
        '<text x="' + (x + 48) + '" y="58" font-size="12" text-anchor="middle" fill="currentColor">' + val + '</text>';
    }
    function imp() {
      var s = '<svg viewBox="0 0 800 170" style="width:100%;max-width:800px" role="img" aria-label="per-unit impedance diagram" font-family="system-ui,sans-serif"><g stroke="currentColor" stroke-width="2" fill="none">' +
        '<circle cx="40" cy="110" r="16"/><path d="M40,94 V53 H70 M166,53 H210 M306,53 H350 M446,53 H490 M586,53 H640 V95 M640,135 V150 H40 V126"/><rect x="630" y="95" width="20" height="40"/></g>';
      s += '<text x="40" y="115" font-size="13" text-anchor="middle" fill="currentColor">~</text>';
      s += zbox(70, 'X_G (gen.)', 'j' + sig(r.xg)) + zbox(210, 'X_T1', 'j' + sig(r.xt1)) + zbox(350, 'Z_line', r.rl.toFixed(3) + ' + j' + r.xl.toFixed(3)) + zbox(490, 'X_T2', 'j' + sig(r.xt2));
      s += '<text x="660" y="112" font-size="12" fill="currentColor">Z_load = ' + sig(r.zr) + ' + j' + sig(r.zx) + '</text><text x="660" y="128" font-size="12" fill="currentColor">(all in pu on ' + p.Sb + ' MVA)</text>';
      return s.replace(/X_G/g, 'X<tspan dy="3" font-size="9">G</tspan><tspan dy="-3"></tspan>').replace(/X_T1/g, 'X<tspan dy="3" font-size="9">T1</tspan><tspan dy="-3"></tspan>')
        .replace(/X_T2/g, 'X<tspan dy="3" font-size="9">T2</tspan><tspan dy="-3"></tspan>').replace(/Z_line/g, 'Z<tspan dy="3" font-size="9">line</tspan><tspan dy="-3"></tspan>').replace(/Z_load/g, 'Z<tspan dy="3" font-size="9">load</tspan><tspan dy="-3"></tspan>') + '</svg>';
    }
    var ro = h('div');
    function draw() {
      F.fig.innerHTML = view === 'imp' ? imp() : SLD.svg(p, st, { zones: view === 'zones', sol: r });
      ro.innerHTML = view === 'sld' ? EE.readout([['Symbols', st === 'IEC' ? 'IEC 60617' : 'ANSI / IEEE Std 315'], ['One line', 'stands for all three phases']]) :
        view === 'zones' ? EE.readout([['Zone 1 (generator)', sig(r.Vb1) + ' kV (chosen)'], ['Zone 2 = 13.8 × 115/13.2', sig(r.Vb2) + ' kV', 'hi'], ['Zone 3 = ' + sig(r.Vb2) + ' × 13.2/110', sig(r.Vb3) + ' kV', 'hi']]) :
          EE.readout([['X<sub>G</sub> = 0.2(13.8/13.8)²(100/50)', sig(r.xg) + ' pu'], ['X<sub>T1</sub> = 0.1(13.2/13.8)²(100/60)', sig(r.xt1) + ' pu'], ['Z<sub>line</sub> = (4 + j40)/' + sig(r.Zb2) + ' Ω', sig(r.rl) + ' + j' + sig(r.xl) + ' pu'],
            ['X<sub>T2</sub> = 0.08(110/' + sig(r.Vb2) + ')²(100/40)', sig(r.xt2) + ' pu'], ['Z<sub>load</sub> = (12.5²/30 MVA)/' + sig(r.Zb3) + ' Ω', sig(r.zl) + '∠36.87° pu', 'hi']]);
    }
    EE.buttons(F.ctl, [{ label: 'IEC', group: 's', active: true, on: function () { st = 'IEC'; if (view === 'imp') view = 'sld'; draw(); } },
      { label: 'ANSI', group: 's', on: function () { st = 'ANSI'; if (view === 'imp') view = 'sld'; draw(); } }]);
    EE.buttons(F.ctl, [{ label: 'Diagram', group: 'v', active: true, on: function () { view = 'sld'; draw(); } }, { label: 'Zones', group: 'v', on: function () { view = 'zones'; draw(); } },
      { label: 'Impedance diagram', group: 'v', on: function () { view = 'imp'; draw(); } }]);
    F.ctl.appendChild(ro); draw();
  };

  W.puBase = function (el) {
    var F = EE.frame(el, 'Per unit changes with the base — the actual value does not',
      'A 69-kV feeder carries 210 A to a load of 20 + j15 Ω per phase. Move the bases: every per-unit number changes, but multiplying back by the base always gives the same amperes, kilovolts and ohms. That is the check that a conversion is right.');
    var Sb = 100, Vb = 69, V = 66, I = 210, Z = [20, 15], ro = h('div');
    function draw() {
      var Ib = Sb * 1000 / (Math.sqrt(3) * Vb), Zb = Vb * Vb / Sb, S = Math.sqrt(3) * V * I / 1000, zp = [Z[0] / Zb, Z[1] / Zb];
      F.fig.innerHTML = EE.readout([['Base current I<sub>b</sub> = S<sub>b</sub>/√3V<sub>b</sub>', sig(Ib) + ' A'], ['Base impedance Z<sub>b</sub> = V<sub>b</sub>²/S<sub>b</sub>', sig(Zb) + ' Ω'],
        ['V = 66 kV', sig(V / Vb) + ' pu'], ['I = 210 A', sig(I / Ib) + ' pu'], ['Z = 20 + j15 Ω', sig(zp[0]) + ' + j' + sig(zp[1]) + ' pu'], ['S = √3VI = ' + sig(S) + ' MVA', sig(S / Sb) + ' pu'],
        ['Back: (I pu)(I<sub>b</sub>)', sig(I / Ib * Ib) + ' A', 'hi'], ['Back: (Z pu)(Z<sub>b</sub>)', sig(zp[0] * Zb) + ' + j' + sig(zp[1] * Zb) + ' Ω', 'hi'], ['Check: S pu = V pu × I pu', sig(V / Vb * I / Ib) + ' pu']]);
    }
    EE.slider(F.ctl, { label: 'S<sub>b</sub>', min: 10, max: 200, step: 10, value: Sb, unit: 'MVA' }, function (v) { Sb = v; draw(); });
    EE.slider(F.ctl, { label: 'V<sub>b</sub>', min: 60, max: 75, step: 1, value: Vb, unit: 'kV' }, function (v) { Vb = v; draw(); });
    F.ctl.appendChild(ro); draw();
  };
})();
