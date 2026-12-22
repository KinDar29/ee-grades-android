(function () {
  var host = document.getElementById('sr3d');
  if (!host) return;
  // Built here (not saved in the page), so the page editor's clean-up of widgets can't break it.
  host.innerHTML = "<div class=\"sr3d-view\"><div class=\"sr3d-msg\">Loading the 3-D simulator…</div></div> <p class=\"cap\" style=\"margin-top:2px\">Drag to turn · pinch or scroll to zoom · zoom in to see the switch names, and tap a breaker lamp, the disconnect blades or the fuses to operate them (or use the buttons below). Lamps: red = closed, green = open. Wire colours (R, Y, B) only mark the three phases.</p> <div class=\"sr3d-panel\" hidden> <div class=\"sr3d-ctl\"> <label>Generator voltage <span data-v=\"vg\"></span><input type=\"range\" data-k=\"vg\" min=\"12\" max=\"15\" step=\"0.1\" value=\"13.8\"></label> <label>Motor load <span data-v=\"p\"></span><input type=\"range\" data-k=\"pmw\" min=\"0\" max=\"40\" step=\"0.5\" value=\"15\"></label> <label>Motor power factor <span data-v=\"pf\"></span><input type=\"range\" data-k=\"pf\" min=\"0.6\" max=\"1\" step=\"0.01\" value=\"0.85\"></label> <label>T1 step-up, 13.8 → 230 kV, 50 MVA, X = 10%<select data-k=\"c1\"><option value=\"DY\">Δ–Y</option><option value=\"YD\">Y–Δ</option><option value=\"YY\">Y–Y</option><option value=\"DD\">Δ–Δ</option></select></label> <label>T2 step-down, 230 → 4.16 kV, 30 MVA, X = 8%<select data-k=\"c2\"><option value=\"DY\">Δ–Y</option><option value=\"YD\">Y–Δ</option><option value=\"YY\">Y–Y</option><option value=\"DD\">Δ–Δ</option></select></label> </div> <div class=\"sr3d-sw\"><button type=\"button\" data-t=\"cbg\" data-n=\"Generator breaker\"></button><button type=\"button\" data-t=\"cbl\" data-n=\"HV breaker\"></button><button type=\"button\" data-t=\"ds\" data-n=\"Disconnect switch\"></button><button type=\"button\" data-t=\"fuse\" data-n=\"Fuses\"></button></div> <div class=\"sr3d-out\"></div> </div>";
  var box = host.querySelector('.sr3d-view'), panel = host.querySelector('.sr3d-panel');
  var msg = box.querySelector('.sr3d-msg');
  function fail(t) { if (msg) msg.textContent = t; host.classList.add('sr3d-off'); }
  var s = document.createElement('script');
  s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  s.onload = function () { try { build(); } catch (e) { fail('The 3-D simulator could not start on this device — use the flat picture below.'); if (window.console) console.error(e); } };
  s.onerror = function () { fail('The 3-D simulator needs an internet connection — the flat picture below shows the same system.'); };
  document.head.appendChild(s);

  /* ------------------------------------------------------------------ */
  /* The system being simulated (per unit on 100 MVA, zone bases below) */
  /* ------------------------------------------------------------------ */
  var SYS = {
    sb: 100,                                   // MVA base
    kv: [13.8, 230, 4.16],                     // zone base kV (= transformer ratings)
    t1: { mva: 50, x: 0.10 }, t2: { mva: 30, x: 0.08 },
    line: { km: 100, r: 0.05, x: 0.40 }        // ohm per km
  };
  var ST = { vg: 13.8, pmw: 15, pf: 0.85, c1: 'DY', c2: 'DY', cbg: true, cbl: true, ds: true, fuse: true };
  var CONN = { DY: ['Δ', 'Y'], YD: ['Y', 'Δ'], YY: ['Y', 'Y'], DD: ['Δ', 'Δ'] };

  function C(re, im) { return { re: re, im: im || 0 }; }
  function add(a, b) { return C(a.re + b.re, a.im + b.im); }
  function sub(a, b) { return C(a.re - b.re, a.im - b.im); }
  function mul(a, b) { return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re); }
  function div(a, b) { var d = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); }
  function conj(a) { return C(a.re, -a.im); }
  function abs(a) { return Math.hypot(a.re, a.im); }
  function ang(a) { return Math.atan2(a.im, a.re) * 180 / Math.PI; }

  function calc() {
    var sb = SYS.sb, kv = SYS.kv;
    var zb230 = kv[1] * kv[1] / sb;
    var X1 = SYS.t1.x * sb / SYS.t1.mva, X2 = SYS.t2.x * sb / SYS.t2.mva;
    var ZL = C(SYS.line.r * SYS.line.km / zb230, SYS.line.x * SYS.line.km / zb230);
    var on1 = ST.cbg, on2 = on1 && ST.cbl && ST.ds, on3 = on2 && ST.fuse;
    var r = { energized: [on1, on1, on2, on2, on3], X1: X1, X2: X2, ZL: ZL, flow: false, collapse: false };
    var Vg = C(ST.vg / kv[0], 0);
    var P = ST.pmw / sb, Q = P * Math.tan(Math.acos(ST.pf));
    var S = C(P, Q), I = C(0, 0), VL = Vg;
    if (on3 && ST.pmw > 0) {
      for (var it = 0; it < 60; it++) {
        I = conj(div(S, VL));
        var nv = sub(sub(sub(Vg, mul(I, C(0, X1))), mul(I, ZL)), mul(I, C(0, X2)));
        if (!isFinite(nv.re) || abs(nv) < 0.45) { r.collapse = true; break; }
        VL = nv;
      }
      if (!r.collapse) r.flow = true;
    }
    if (!r.flow) I = C(0, 0);
    var lineOn = on1 && ST.cbl;
    var Va = Vg, Vb, Vc, Vd;
    if (r.flow) {
      Vb = sub(Vg, mul(I, C(0, X1))); Vc = sub(Vb, mul(I, ZL)); Vd = sub(Vc, mul(I, C(0, X2)));
    } else {                                   // no current: energized parts sit at the generator voltage
      Vb = on1 ? Vg : C(0, 0);
      Vc = (lineOn && ST.ds) ? Vg : (lineOn ? C(0, 0) : C(0, 0));
      Vd = C(0, 0);
    }
    r.lineOn = lineOn;
    // transformer phase shifts (ANSI: the high-voltage side leads by 30° in Δ–Y / Y–Δ)
    var sh1 = (ST.c1 === 'DY' || ST.c1 === 'YD') ? 30 : 0, sh2 = (ST.c2 === 'DY' || ST.c2 === 'YD') ? -30 : 0;
    var Ipu = abs(I);
    r.V = [
      { pu: abs(Va), deg: ang(Va), kv: abs(Va) * kv[0], z: 0 },             // generator terminals
      { pu: abs(Vb), deg: ang(Vb) + sh1, kv: abs(Vb) * kv[1], z: 1 },       // T1 high-voltage side (sending end)
      { pu: abs(Vc), deg: ang(Vc) + sh1, kv: abs(Vc) * kv[1], z: 1 },       // T2 high-voltage side (receiving end)
      { pu: abs(Vd), deg: ang(Vd) + sh1 + sh2, kv: abs(Vd) * kv[2], z: 2 }  // motor terminals
    ];
    r.Ipu = Ipu;
    r.Ia = kv.map(function (k) { return Ipu * sb * 1000 / (Math.sqrt(3) * k); });   // amperes in each zone
    r.Ibase = kv.map(function (k) { return sb * 1000 / (Math.sqrt(3) * k); });
    var Sg = mul(Vg, conj(I));
    r.Pg = Sg.re * sb; r.Qg = Sg.im * sb;
    r.loss = Ipu * Ipu * ZL.re * sb;                      // MW lost in the line
    r.load1 = Ipu * sb / SYS.t1.mva; r.load2 = Ipu * sb / SYS.t2.mva;
    r.sh1 = sh1; r.sh2 = sh2;
    return r;
  }

  function f(x, d) { return (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d); }
  function fA(a) { return a >= 1000 ? f(a / 1000, 2) + ' kA' : f(a, 0) + ' A'; }
  function deg(x) { var d = ((x + 540) % 360) - 180; return f(d, 1) + '°'; }

  function build() {
    var T = window.THREE;
    var test = document.createElement('canvas');
    if (!(test.getContext('webgl') || test.getContext('experimental-webgl'))) { fail('This device has no 3-D graphics — the flat picture below shows the same system.'); return; }
    var renderer = new T.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    box.insertBefore(renderer.domElement, box.firstChild);
    if (msg) msg.remove();

    var scene = new T.Scene();
    scene.background = new T.Color(0xcfe6f7);
    scene.fog = new T.Fog(0xcfe6f7, 130, 240);
    var cam = new T.PerspectiveCamera(38, 1, 0.5, 600);
    scene.add(new T.HemisphereLight(0xffffff, 0x8aa27a, 0.85));
    var sun = new T.DirectionalLight(0xffffff, 0.75); sun.position.set(-30, 60, 40); scene.add(sun);

    function mat(c, o) { o = o || {}; o.color = c; if (o.roughness == null) o.roughness = 0.7; return new T.MeshStandardMaterial(o); }
    var M = {
      ground: mat(0x9cbf8c), wall: mat(0xd6cfc1), wall2: mat(0xc2baa9), steel: mat(0x7c877f, { metalness: 0.3 }),
      tank: mat(0x86928a, { metalness: 0.25 }), fin: mat(0x6e7a72), gen: mat(0x3d6f99, { metalness: 0.3 }),
      gen2: mat(0x2c5678), turb: mat(0x9aa39d, { metalness: 0.3 }), porc: mat(0xb8693a), porc2: mat(0xcf7f4c),
      ins: mat(0xc9a227), floor: mat(0x8a948e), motor: mat(0x2f6f9e, { metalness: 0.3 }), pump: mat(0x9aa39d, { metalness: 0.4 }),
      cab: mat(0xb9c2bc, { metalness: 0.2 }), blade: mat(0xd0d6d2, { metalness: 0.8, roughness: 0.3 }), fuse: mat(0xe6dccb),
      R: mat(0xd94a3a, { roughness: 0.4 }), Y: mat(0xe0a21a, { roughness: 0.4 }), B: mat(0x2f6fd0, { roughness: 0.4 }),
      on: new T.MeshBasicMaterial({ color: 0xe0321e }), off: new T.MeshBasicMaterial({ color: 0x1fae4b })
    };
    var PH = [M.R, M.Y, M.B];
    var DOT = [new T.MeshBasicMaterial({ color: 0xffe9a8 }), new T.MeshBasicMaterial({ color: 0xffffff }), new T.MeshBasicMaterial({ color: 0xcfe8ff })];
    function put(m) { scene.add(m); return m; }
    function bx(w, h, d, m, x, y, z) { var o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return put(o); }
    function cyl(r1, r2, h, m, x, y, z, seg) { var o = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg || 20), m); o.position.set(x, y, z); return put(o); }
    function V3(p) { return new T.Vector3(p[0], p[1], p[2]); }
    function rod(a, b, r, m) {
      var A = V3(a), B = V3(b), d = new T.Vector3().subVectors(B, A), L = d.length();
      var o = new T.Mesh(new T.CylinderGeometry(r, r, L, 8), m);
      o.position.copy(A).add(B).multiplyScalar(0.5);
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
      return put(o);
    }
    var paths = [];   // every conductor: curve, zone (0 gen, 1 HV, 2 LV), phase
    function wire(pts, r, k, zone, sag) {
      var p = pts;
      if (sag != null) {
        p = []; var a = pts[0], b = pts[1];
        for (var i = 0; i <= 16; i++) { var t = i / 16; p.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
      }
      var curve = new T.CatmullRomCurve3(p.map(V3));
      put(new T.Mesh(new T.TubeGeometry(curve, Math.max(20, p.length * 8), r, 8, false), PH[k]));
      paths.push({ curve: curve, zone: zone, k: k, len: curve.getLength() });
    }

    // ground and voltage-zone strips
    bx(140, 0.2, 46, M.ground, 0, -0.1, 0);
    function strip(x1, x2, c) { bx(x2 - x1, 0.05, 4, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.45 }), (x1 + x2) / 2, 0.03, 15); }
    strip(-50, -30.5, 0xf6d98a); strip(-30.5, 30.5, 0xf1a99d); strip(30.5, 50, 0x9cc7ee);

    var devices = {};   // clickable switching devices
    function lamp(x, y, z, key) { var l = new T.Mesh(new T.SphereGeometry(0.28, 12, 10), M.on); l.position.set(x, y, z); put(l); l.userData.dev = key; return l; }

    // 1 — power plant, cut away
    var PX = -42, LZ = [-0.8, 0, 0.8];
    bx(13, 0.4, 10, M.floor, PX, 0.2, 0);
    bx(13, 9, 0.5, M.wall, PX, 4.5, -5);
    bx(0.5, 9, 10, M.wall2, PX - 6.5, 4.5, 0);
    bx(0.5, 9, 10, M.wall2, PX + 6.5, 4.5, 0);
    bx(13.6, 0.5, 4, M.wall2, PX, 9.2, -3.2);
    cyl(0.9, 1.1, 10, M.wall2, PX - 3, 14, -3.6);
    var turb = cyl(0.8, 1.6, 3.2, M.turb, PX - 3.2, 2.2, 0); turb.rotation.z = Math.PI / 2;
    var shaft = rod([PX - 1.6, 2.2, 0], [PX - 0.6, 2.2, 0], 0.25, M.steel);
    var rotor = new T.Group(); rotor.position.set(PX + 1.3, 2.2, 0); put(rotor);
    var gen = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, 3.6, 28), M.gen); gen.rotation.z = Math.PI / 2; put(gen); gen.position.copy(rotor.position);
    for (var i = 0; i < 5; i++) { var rg = new T.Mesh(new T.TorusGeometry(1.72, 0.09, 6, 28), M.gen2); rg.position.set(PX - 0.2 + i * 0.75, 2.2, 0); rg.rotation.y = Math.PI / 2; put(rg); }
    var spokes = new T.Mesh(new T.BoxGeometry(0.2, 2.6, 0.3), M.steel); spokes.position.set(PX - 0.55, 2.2, 0); put(spokes);
    bx(5.6, 0.5, 2.6, M.floor, PX - 1, 0.6, 0);
    // generator breaker (metal-clad cabinet) on the generator leads
    bx(2.2, 4, 3, M.cab, -35, 2, 0);
    devices.cbg = { lamp: lamp(-35, 3.4, 1.55, 'cbg') };
    for (var k = 0; k < 3; k++) {
      wire([[PX + 3.1, 3.0, LZ[k]], [PX + 6, 3.0, LZ[k]], [-36.1, 3.0, LZ[k]]], 0.16, k, 0);
      wire([[-33.9, 3.0, LZ[k]], [-31, 3.0, LZ[k]]], 0.16, k, 0);
    }

    // transformers
    function transformer(x, hvH) {
      bx(4.2, 0.5, 3.6, M.floor, x, 0.25, 0);
      bx(4, 3.6, 3.2, M.tank, x, 2.3, 0);
      for (var i = 0; i < 6; i++) { bx(0.12, 2.8, 1.2, M.fin, x - 1.5 + i * 0.6, 2.2, 2.2); bx(0.12, 2.8, 1.2, M.fin, x - 1.5 + i * 0.6, 2.2, -2.2); }
      bx(3.2, 0.4, 2.4, M.fin, x, 4.3, 0);
      return [-1.1, 0, 1.1].map(function (z) {
        cyl(0.22, 0.28, hvH, M.porc, x, 4.1 + hvH / 2, z);
        for (var j = 0; j < Math.round(hvH / 0.45); j++) cyl(0.42, 0.42, 0.08, M.porc2, x, 4.4 + j * 0.45, z, 14);
        return [x, 4.1 + hvH + 0.1, z];
      });
    }
    var T1 = transformer(-28, 3.2), T2 = transformer(28, 2.6);

    // high-voltage circuit breaker (three live-tank poles) in the plant switchyard
    var CB = [-1.8, 0, 1.8].map(function (z) {
      cyl(0.5, 0.6, 0.8, M.steel, -24.5, 0.4, z);
      cyl(0.25, 0.25, 4.8, M.porc, -24.5, 3.2, z);
      for (var j = 0; j < 9; j++) cyl(0.45, 0.45, 0.08, M.porc2, -24.5, 1.4 + j * 0.45, z, 14);
      bx(1.4, 0.7, 0.7, M.cab, -24.5, 6.1, z);
      return z;
    });
    bx(1.2, 1.8, 1.2, M.cab, -24.5, 0.9, 3.6);
    devices.cbl = { lamp: lamp(-24.5, 1.4, 4.25, 'cbl') };
    function gantry(x) {
      cyl(0.25, 0.3, 10, M.steel, x, 5, -4); cyl(0.25, 0.3, 10, M.steel, x, 5, 4);
      bx(0.6, 0.6, 9, M.steel, x, 10, 0);
      return [-2.2, 0, 2.2].map(function (z) { cyl(0.12, 0.12, 1.4, M.ins, x, 9.1, z, 10); return [x, 8.4, z]; });
    }
    function tower(x) {
      var top = 17, b = 2.4, t = 0.7, legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      legs.forEach(function (l) { rod([x + l[0] * b, 0, l[1] * b], [x + l[0] * t, top, l[1] * t], 0.13, M.steel); });
      for (var lv = 0; lv < 6; lv++) {
        var y1 = lv * top / 6, y2 = (lv + 1) * top / 6, w1 = b + (t - b) * y1 / top, w2 = b + (t - b) * y2 / top;
        for (var s = 0; s < 4; s++) {
          var p = legs[s], q = legs[(s + 1) % 4];
          rod([x + p[0] * w1, y1, p[1] * w1], [x + q[0] * w2, y2, q[1] * w2], 0.05, M.steel);
          rod([x + q[0] * w1, y1, q[1] * w1], [x + p[0] * w2, y2, p[1] * w2], 0.05, M.steel);
        }
      }
      bx(0.5, 0.5, 9.6, M.steel, x, 15, 0);
      bx(0.4, 0.4, 3, M.steel, x, top + 0.2, 0);
      return [-4, 0, 4].map(function (z) { cyl(0.13, 0.13, 1.6, M.ins, x, 14, z, 10); return [x, 13.2, z]; });
    }
    var G1 = gantry(-20), TW1 = tower(-7), TW2 = tower(7), G2 = gantry(20);

    // substation disconnect switch (blades swing up when open) before T2
    var DSX = 24, blades = [];
    [-1.8, 0, 1.8].forEach(function (z) {
      bx(2.4, 0.3, 0.5, M.steel, DSX, 4.8, z);
      cyl(0.18, 0.2, 1.6, M.porc, DSX - 1, 5.8, z); cyl(0.18, 0.2, 1.6, M.porc, DSX + 1, 5.8, z);
      var g = new T.Group(); g.position.set(DSX - 1, 6.7, z); put(g);
      var bl = new T.Mesh(new T.BoxGeometry(2.1, 0.12, 0.18), M.blade); bl.position.set(1.05, 0, 0); g.add(bl);
      bl.userData.dev = 'ds'; blades.push(g);
    });
    cyl(0.22, 0.25, 4.8, M.steel, DSX, 2.4, -3.4);
    devices.ds = { lamp: lamp(DSX, 4.2, -3.0, 'ds') };

    // low-voltage fuse cutouts on the motor feeder
    var FU = 33.5, fuses = [];
    bx(0.3, 6, 0.3, M.steel, FU, 3, -2.2); bx(0.3, 6, 0.3, M.steel, FU, 3, 2.2); bx(0.4, 0.3, 5, M.steel, FU, 5.4, 0);
    LZ.forEach(function (z) {
      var g = new T.Group(); g.position.set(FU, 5.0, z); put(g);
      var tb = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 1.4, 12), M.fuse); tb.position.set(0, -0.7, 0); g.add(tb);
      tb.userData.dev = 'fuse'; fuses.push(g);
    });

    for (var k = 0; k < 3; k++) {
      wire([T1[k], [-24.5, 6.45, CB[k]]], 0.09, k, 1, 0.25);
      wire([[-24.5, 6.45, CB[k]], G1[k]], 0.09, k, 1, 0.35);
      wire([G1[k], TW1[k]], 0.09, k, 1, 1.0);
      wire([TW1[k], TW2[k]], 0.09, k, 1, 1.6);
      wire([TW2[k], G2[k]], 0.09, k, 1, 1.0);
      wire([G2[k], [DSX - 1, 6.75, [-1.8, 0, 1.8][k]]], 0.09, k, 1, 0.4);
      wire([[DSX + 1, 6.75, [-1.8, 0, 1.8][k]], T2[k]], 0.09, k, 1, 0.3);
      wire([[30.2, 3.0, LZ[k]], [32.5, 4.4, LZ[k]], [FU, 5.0, LZ[k]]], 0.13, k, 2);
      wire([[FU, 3.6, LZ[k]], [35, 3.0, LZ[k]], [40.2, 3.0, LZ[k]], [40.8 + k * 0.2, 3.3, LZ[k] * 0.3]], 0.13, k, 2);
    }

    // 5 — factory with the motor and the pump it drives
    var FX = 42;
    bx(12, 0.4, 10, M.floor, FX, 0.2, 0);
    bx(12, 7, 0.5, M.wall, FX, 3.5, -5);
    bx(0.5, 7, 10, M.wall2, FX + 6, 3.5, 0);
    bx(0.5, 7, 10, M.wall2, FX - 6, 3.5, 0);
    var mot = cyl(1.1, 1.1, 2.6, M.motor, FX - 1, 1.6, 0, 24); mot.rotation.z = Math.PI / 2;
    for (var i = 0; i < 6; i++) { var fn = new T.Mesh(new T.TorusGeometry(1.12, 0.06, 6, 24), M.motor); fn.position.set(FX - 2.1 + i * 0.44, 1.6, 0); fn.rotation.y = Math.PI / 2; put(fn); }
    var cap = cyl(1.0, 1.0, 0.6, M.gen2, FX - 2.6, 1.6, 0, 24); cap.rotation.z = Math.PI / 2;
    bx(0.9, 0.6, 0.9, M.gen2, FX - 1, 2.9, 0);
    var mshaft = new T.Mesh(new T.BoxGeometry(1.1, 0.3, 0.3), M.steel); mshaft.position.set(FX + 0.85, 1.6, 0); put(mshaft);
    var pm = new T.Mesh(new T.SphereGeometry(0.9, 18, 14), M.pump); pm.position.set(FX + 2.2, 1.6, 0); put(pm);
    rod([FX + 2.2, 1.6, 0], [FX + 2.2, 1.6, -3.5], 0.3, M.pump);
    rod([FX + 2.2, 2.4, 0], [FX + 2.2, 5.5, 0], 0.3, M.pump);
    bx(6.5, 0.4, 2.4, M.floor, FX, 0.5, 0);

    // moving dots = current flowing along each conductor
    var dotGeo = new T.SphereGeometry(0.2, 8, 6), dots = [];
    paths.forEach(function (p) {
      var n = Math.max(2, Math.round(p.len / 3));
      for (var i = 0; i < n; i++) { var d = new T.Mesh(dotGeo, DOT[p.zone]); d.userData = { p: p, u: i / n }; d.position.copy(p.curve.getPointAt(i / n)); put(d); dots.push(d); }
    });

    // labels over the canvas
    var tags = [
      { p: [PX + 1.3, 6.2, 0], t: '1 Generator', c: 'main' },
      { p: [-28, 11, 0], t: '2 Step-up transformer', c: 'main' },
      { p: [0, 15.6, 0], t: '3 Transmission line', c: 'main' },
      { p: [28, 10.5, 0], t: '4 Step-down transformer', c: 'main' },
      { p: [FX - 1, 4.8, 0], t: '5 Motor', c: 'main' },
      { p: [-35, 4.6, 0], t: 'generator breaker', c: 'dev', d: 'cbg' },
      { p: [-24.5, 7.2, 0], t: 'HV breaker', c: 'dev', d: 'cbl' },
      { p: [DSX, 8.3, 0], t: 'disconnect switch', c: 'dev', d: 'ds' },
      { p: [FU, 6.6, 0], t: 'fuses', c: 'dev', d: 'fuse' },
      { p: [-40, 0.3, 15], t: '', c: 'zone', z: 0 },
      { p: [0, 0.3, 15], t: '', c: 'zone', z: 1 },
      { p: [40, 0.3, 15], t: '', c: 'zone', z: 2 }
    ];
    var layer = document.createElement('div'); layer.className = 'sr3d-tags'; box.appendChild(layer);
    tags.forEach(function (g) { var e = document.createElement('div'); e.className = 'sr3d-tag ' + g.c; e.textContent = g.t; layer.appendChild(e); g.e = e; g.v = V3(g.p); });

    // camera that orbits the system
    var target = new T.Vector3(0, 4, 0), yaw = 0.42, pitch = 0.36, dist = 84, spin = false, dirty = true;
    var home = [yaw, pitch, dist], touched = false;
    function place() {
      cam.position.set(target.x + dist * Math.cos(pitch) * Math.sin(yaw), target.y + dist * Math.sin(pitch), target.z + dist * Math.cos(pitch) * Math.cos(yaw));
      cam.lookAt(target);
    }
    function size() {
      var w = box.clientWidth, h = box.clientHeight;
      renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
      cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true;
      home[2] = 84 * Math.max(1, 1.9 / cam.aspect);   // narrow screens: step back so both ends fit
      if (!touched) dist = home[2];
    }

    /* ------------------------------ simulator ------------------------------ */
    var R = calc(), speed = [0, 0, 0], last = performance.now(), visible = true;
    function refresh() {
      R = calc();
      speed = R.Ia.map(function (a) { return R.flow ? Math.min(3.2, Math.sqrt(a / 1000)) * 6 : 0; });
      // devices: red lamp = closed, green = open (power-plant convention)
      ['cbg', 'cbl', 'ds'].forEach(function (k) { devices[k].lamp.material = ST[k] ? M.on : M.off; });
      blades.forEach(function (g) { g.rotation.z = ST.ds ? 0 : 1.1; });
      fuses.forEach(function (g) { g.rotation.x = ST.fuse ? 0 : 0.9; });
      dots.forEach(function (d) { d.visible = R.flow && R.energized[d.userData.p.zone === 0 ? 0 : d.userData.p.zone === 1 ? 2 : 4]; });
      var zt = [
        '13.8 kV zone: ' + f(R.V[0].kv, 2) + ' kV · ' + fA(R.Ia[0]),
        '230 kV zone: ' + f(R.V[2].kv, 1) + ' kV · ' + fA(R.Ia[1]),
        '4.16 kV zone: ' + f(R.V[3].kv, 2) + ' kV · ' + fA(R.Ia[2])
      ];
      tags.forEach(function (g) { if (g.c === 'zone') g.e.textContent = zt[g.z]; if (g.d) g.e.classList.toggle('open', !ST[g.d]); });
      if (panel) fillPanel();
      dirty = true;
    }
    var note = '';
    function toggle(key) {
      if (key === 'ds' && ST.cbl && R.flow) {
        note = '⚠ A disconnect switch cannot break load current — it would draw a dangerous arc. Open the HV breaker first, then the disconnect.';
      } else if (key === 'fuse') {
        note = ST.fuse ? 'A fuse has blown (as it would for a short circuit on the motor feeder): the motor stops. Replace it to restart.' : 'Fuses replaced.';
        ST.fuse = !ST.fuse;
      } else {
        ST[key] = !ST[key];
        note = key === 'ds' ? (ST.ds ? 'Disconnect closed.' : 'Disconnect opened — the line is now visibly isolated from the substation, safe to work on downstream.') : '';
      }
      refresh();
    }

    function row(name, kvb, v, i) { return '<tr><td>' + name + '</td><td>' + kvb + '</td><td>' + v + '</td><td>' + i + '</td></tr>'; }
    function vtxt(v) { return v.pu > 0 ? '<b>' + f(v.kv, v.z === 1 ? 1 : 3) + ' kV</b> ∠' + deg(v.deg) + '<br><span class="muted">' + f(v.pu, 3) + ' pu</span>' : '<b>0</b> (de-energized)'; }
    function wind(conn, side, vkv, ia) {
      var y = CONN[conn][side] === 'Y';
      return CONN[conn][side] + ': winding ' + f(y ? vkv / Math.sqrt(3) : vkv, 2) + ' kV, ' + fA(y ? ia : ia / Math.sqrt(3));
    }
    function fillPanel() {
      var out = panel.querySelector('.sr3d-out');
      var ia = R.Ia, V = R.V, ib = R.Ibase;
      var h = '<table><tr><th>Where</th><th>Base</th><th>Line voltage (actual / pu)</th><th>Line current</th></tr>';
      h += row('Generator terminals', '13.8 kV · ' + fA(ib[0]), vtxt(V[0]), fA(ia[0]) + '<br><span class="muted">' + f(R.Ipu, 3) + ' pu</span>');
      h += row('Line, sending end (after T1)', '230 kV · ' + fA(ib[1]), vtxt(V[1]), fA(ia[1]) + '<br><span class="muted">' + f(R.Ipu, 3) + ' pu</span>');
      h += row('Line, receiving end (before T2)', '230 kV', vtxt(V[2]), fA(ia[1]));
      h += row('Motor terminals', '4.16 kV · ' + fA(ib[2]), vtxt(V[3]), fA(ia[2]) + '<br><span class="muted">' + f(R.Ipu, 3) + ' pu</span>');
      h += '</table>';
      h += '<p class="sr3d-sum">Generator output <b>' + f(R.Pg, 2) + ' MW</b>, ' + f(R.Qg, 2) + ' Mvar · line loss <b>' + f(R.loss * 1000, 0) + ' kW</b> · T1 loaded <b class="' + (R.load1 > 1 ? 'bad' : '') + '">' + f(R.load1 * 100, 0) + '%</b>, T2 loaded <b class="' + (R.load2 > 1 ? 'bad' : '') + '">' + f(R.load2 * 100, 0) + '%</b>' +
        (R.load2 > 1 ? ' — T2 is overloaded.' : '') + '</p>';
      h += '<p class="sr3d-sum">T1 (' + ST.c1.split('').map(function (c) { return c === 'D' ? 'Δ' : 'Y'; }).join('–') + '): ' + wind(ST.c1, 0, V[0].kv, ia[0]) + ' · ' + wind(ST.c1, 1, V[1].kv, ia[1]) + (R.sh1 ? ' · HV side leads by 30°' : ' · no phase shift') + '<br>' +
        'T2 (' + ST.c2.split('').map(function (c) { return c === 'D' ? 'Δ' : 'Y'; }).join('–') + '): ' + wind(ST.c2, 0, V[2].kv, ia[1]) + ' · ' + wind(ST.c2, 1, V[3].kv, ia[2]) + (R.sh2 ? ' · LV side lags by 30°' : ' · no phase shift') + '</p>';
      h += '<p class="sr3d-sum muted">Impedances on 100 MVA: T1 j' + f(R.X1, 3) + ' pu, line ' + f(R.ZL.re, 4) + ' + j' + f(R.ZL.im, 4) + ' pu (' + SYS.line.km + ' km), T2 j' + f(R.X2, 3) + ' pu. Motor modelled as constant power.</p>';
      if (!R.collapse && R.flow && R.V[3].pu < 0.9) h = '<p class="sr3d-note bad">⚠ The motor gets only ' + f(R.V[3].pu * 100, 0) + '% of its rated voltage — below the usual 90% limit, it would overheat or stall. Raise the generator voltage or reduce the load.</p>' + h;
      if (R.collapse) h = '<p class="sr3d-note bad">⚠ Voltage collapse: the motor asks for more power than this system can deliver through its impedances. Reduce the load or raise the generator voltage.</p>' + h;
      if (note) h = '<p class="sr3d-note">' + note + '</p>' + h;
      out.innerHTML = h;
      ['vg','pmw','pf','c1','c2'].forEach(function (k) { var el = panel.querySelector('[data-k=' + k + ']'); if (el && document.activeElement !== el) el.value = ST[k]; });
      panel.querySelector('[data-v=vg]').textContent = f(ST.vg, 1) + ' kV';
      panel.querySelector('[data-v=p]').textContent = f(ST.pmw, 1) + ' MW (≈ ' + f(ST.pmw * 1000 / 0.746 / 0.95, 0) + ' hp, ' + f(ST.pmw / ST.pf, 1) + ' MVA)';
      panel.querySelector('[data-v=pf]').textContent = f(ST.pf, 2) + ' lagging';
      panel.querySelectorAll('[data-t]').forEach(function (b) { var k = b.getAttribute('data-t'); b.classList.toggle('open', !ST[k]); b.textContent = b.getAttribute('data-n') + (k === 'fuse' ? (ST.fuse ? ': in place' : ': BLOWN') : (ST[k] ? ': closed' : ': open')); });
    }
    if (panel) {
      panel.hidden = false;
      panel.addEventListener('input', function (e) {
        var k = e.target.getAttribute('data-k'); if (!k) return;
        ST[k] = (k === 'c1' || k === 'c2') ? e.target.value : parseFloat(e.target.value);
        note = ''; refresh();
      });
      panel.addEventListener('click', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-t'); if (k) toggle(k); });
    }

    function frame(now) {
      var dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      if (spin) { yaw += 0.25 * dt; dirty = true; }
      if (R.flow && visible) {
        var w = 4 * R.Ipu;
        rotor.rotation.x += 0; spokes.rotation.x += 6 * dt; mshaft.rotation.x += 9 * dt;
        dots.forEach(function (d) {
          var p = d.userData.p; if (!d.visible) return;
          var u = (d.userData.u + speed[p.zone] * dt / p.len) % 1; d.userData.u = u < 0 ? u + 1 : u;
          d.position.copy(p.curve.getPointAt(d.userData.u));
        });
        dirty = true;
      }
      if (dirty) {
        dirty = false; place(); renderer.render(scene, cam);
        var bw = box.clientWidth, bh = box.clientHeight, v = new T.Vector3();
        tags.forEach(function (g) {
          v.copy(g.v).project(cam);
          var on = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
          if (g.c === 'dev' && dist > 72 * Math.max(1, 1.9 / cam.aspect) * 0.86) on = false;
          g.e.style.display = on ? '' : 'none';
          if (on) g.e.style.transform = 'translate(' + ((v.x + 1) / 2 * bw).toFixed(1) + 'px,' + ((1 - v.y) / 2 * bh).toFixed(1) + 'px) translate(-50%,-100%)';
        });
      }
      requestAnimationFrame(frame);
    }

    // pointer: drag = turn, pinch / wheel = zoom, tap a switch = operate it
    var cvs = renderer.domElement, pts = {}, moved = 0, ray = new T.Raycaster();
    cvs.addEventListener('pointerdown', function (e) { touched = true; cvs.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; moved = 0; if (spin) { spin = false; setSpin(); } });
    cvs.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      var ids = Object.keys(pts), p = pts[e.pointerId];
      moved += Math.abs(e.clientX - p[0]) + Math.abs(e.clientY - p[1]);
      if (ids.length === 1) {
        yaw -= (e.clientX - p[0]) * 0.008; pitch += (e.clientY - p[1]) * 0.006;
        pitch = Math.max(0.05, Math.min(1.35, pitch));
      } else if (ids.length === 2) {
        var a = pts[ids[0]], b = pts[ids[1]], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
        pts[e.pointerId] = [e.clientX, e.clientY]; a = pts[ids[0]]; b = pts[ids[1]];
        var d1 = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d1 > 0) dist = Math.max(30, Math.min(220, dist * d0 / d1));
      }
      pts[e.pointerId] = [e.clientX, e.clientY]; dirty = true;
    });
    function up(e) {
      var single = Object.keys(pts).length === 1;
      delete pts[e.pointerId];
      if (single && moved < 6 && e.type === 'pointerup') {
        var r = cvs.getBoundingClientRect();
        ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam);
        var hit = ray.intersectObjects(scene.children, true).filter(function (h) { return h.object.userData && h.object.userData.dev; })[0];
        if (hit) toggle(hit.object.userData.dev);
      }
    }
    cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
    cvs.addEventListener('wheel', function (e) { e.preventDefault(); dist = Math.max(30, Math.min(220, dist * (e.deltaY > 0 ? 1.1 : 0.9))); dirty = true; }, { passive: false });

    var bar = document.createElement('div'); bar.className = 'sr3d-bar';
    bar.innerHTML = '<button type="button" data-a="spin">▶ Turn</button><button type="button" data-a="home">⟲ Start</button><button type="button" data-a="side">Side</button><button type="button" data-a="top">Above</button>';
    box.appendChild(bar);
    function setSpin() { bar.querySelector('[data-a=spin]').textContent = spin ? '❚❚ Stop' : '▶ Turn'; }
    bar.addEventListener('click', function (e) {
      var a = e.target && e.target.getAttribute('data-a'); if (!a) return;
      if (a === 'spin') spin = !spin;
      if (a === 'home') { yaw = home[0]; pitch = home[1]; dist = home[2]; spin = false; }
      if (a === 'side') { yaw = 0; pitch = 0.12; dist = 100; spin = false; }
      if (a === 'top') { yaw = 0; pitch = 1.3; dist = 110; spin = false; }
      setSpin(); dirty = true;
    });
    if (window.IntersectionObserver) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(box);
    if (window.ResizeObserver) new ResizeObserver(size).observe(box); else window.addEventListener('resize', size);
    size(); refresh(); requestAnimationFrame(frame);
    window.__srSim = { ST: ST, calc: calc, refresh: refresh, toggle: toggle };
  }
})();
