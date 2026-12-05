/* EE Grades lecture kit — figures, live widgets and the in-page editor.
 * Injected into every lecture page between <!--eekit--> markers.
 * Widgets: <div class="eew" data-w="name" data-a='{"json":"args"}'></div>
 * Editable regions: elements with data-edit="name", wrapped in E-marker comments in the file. */
(function () {
  'use strict';
  var EE = window.EE = window.EE || {};
  var W = EE.widgets = EE.widgets || {};

  /* ---------------- complex numbers ---------------- */
  var C = EE.C = {
    r: function (m, deg) { var t = deg * Math.PI / 180; return [m * Math.cos(t), m * Math.sin(t)]; },
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1]]; },
    sub: function (a, b) { return [a[0] - b[0], a[1] - b[1]]; },
    mul: function (a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; },
    div: function (a, b) { var d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
    sc: function (a, k) { return [a[0] * k, a[1] * k]; },
    abs: function (a) { return Math.hypot(a[0], a[1]); },
    ang: function (a) { return Math.atan2(a[1], a[0]) * 180 / Math.PI; },
    conj: function (a) { return [a[0], -a[1]]; },
    inv: function (a) { return C.div([1, 0], a); }
  };
  function f(x, d) { // tidy number
    if (!isFinite(x)) return '∞';
    d = d == null ? 3 : d;
    var a = Math.abs(x);
    var s = a >= 1000 ? x.toFixed(0) : a >= 100 ? x.toFixed(1) : a >= 10 ? x.toFixed(2) : x.toFixed(d);
    s = s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    return s === '-0' ? '0' : s.replace('-', '−');
  }
  EE.f = f;
  EE.pol = function (z, u) { return f(C.abs(z)) + '∠' + f(C.ang(z), 1) + '°' + (u ? ' ' + u : ''); };
  EE.rect = function (z, u) { return f(z[0]) + (z[1] < 0 ? ' − j' : ' + j') + f(Math.abs(z[1])) + (u ? ' ' + u : ''); };

  /* ---------------- tiny DOM helpers ---------------- */
  function h(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) { if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (html != null) e.innerHTML = html;
    return e;
  }
  EE.h = h;
  EE.tex = function (el, t, display) {
    if (window.katex) window.katex.render(t, el, { displayMode: !!display, throwOnError: false }); else el.textContent = t;
  };
  EE.texStr = function (t) {
    try { return window.katex ? window.katex.renderToString(t, { throwOnError: false }) : t; } catch (e) { return t; }
  };

  /** A labelled range slider. o = {label, min, max, step, value, unit, fmt} */
  EE.slider = function (parent, o, onInput) {
    var row = h('label', { class: 'eew-sl' });
    var lab = h('span', { class: 'eew-sl-l' }, o.label);
    var inp = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: o.value });
    var out = h('span', { class: 'eew-sl-v' });
    function show() { out.textContent = (o.fmt ? o.fmt(+inp.value) : f(+inp.value)) + (o.unit ? ' ' + o.unit : ''); }
    inp.addEventListener('input', function () { show(); onInput(+inp.value); });
    row.appendChild(lab); row.appendChild(inp); row.appendChild(out);
    parent.appendChild(row); show();
    return { el: inp, set: function (v) { inp.value = v; show(); }, get: function () { return +inp.value; } };
  };
  EE.buttons = function (parent, list) { // list: [{label, on, active}]
    var bar = h('div', { class: 'eew-btns' });
    var btns = list.map(function (b) {
      var e = h('button', { type: 'button' }, b.label);
      e.addEventListener('click', function () {
        if (b.group) btns.forEach(function (x, i) { if (list[i].group === b.group) x.classList.toggle('on', x === e); });
        b.on(e);
      });
      if (b.active) e.classList.add('on');
      bar.appendChild(e); return e;
    });
    parent.appendChild(bar);
    return btns;
  };

  /* ---------------- SVG builders ---------------- */
  var uid = 0;
  var S = EE.S = {
    open: function (w, h2, extra) {
      var id = 'k' + (++uid);
      S._id = id;
      return '<svg viewBox="0 0 ' + w + ' ' + h2 + '" style="max-width:' + Math.round(w * 1.25) + 'px;margin:0 auto" ' + (extra || '') + ' xmlns="http://www.w3.org/2000/svg">' +
        '<defs>' + ['wire', 'red', 'blue', 'gold', 'accent', 'muted', 'violet'].map(function (c) {
          return '<marker id="' + id + c + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">' +
            '<path d="M0,0 L10,5 L0,10 z" fill="var(--' + (c === 'violet' ? 'violet,#7b4fc9' : c) + ')"/></marker>';
        }).join('') + '</defs>';
    },
    close: function () { return '</svg>'; },
    line: function (x1, y1, x2, y2, cls, extra) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="' + (cls || 'k-wire') + '" ' + (extra || '') + '/>'; },
    path: function (d, cls, extra) { return '<path d="' + d + '" class="' + (cls || 'k-wire') + '" ' + (extra || '') + '/>'; },
    text: function (x, y, s, cls, anchor, extra) {
      return '<text x="' + x + '" y="' + y + '" class="' + (cls || 'k-lbl') + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + ' ' + (extra || '') + '>' + s + '</text>';
    },
    dot: function (x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 4) + '" class="k-node"/>'; },
    arrow: function (x1, y1, x2, y2, color, w, dash) {
      return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="var(--' + (color === 'violet' ? 'violet,#7b4fc9' : color) + ')" stroke-width="' + (w || 2.4) + '"' +
        (dash ? ' stroke-dasharray="6 5"' : '') + ' marker-end="url(#' + S._id + color + ')"/>';
    },
    /** impedance box between two points (horizontal or vertical), label beside it */
    imp: function (x1, y1, x2, y2, lab, val, len) {
      len = len || 64;
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2, horiz = Math.abs(y2 - y1) < Math.abs(x2 - x1);
      var dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      var a1 = [mx - ux * len / 2, my - uy * len / 2], a2 = [mx + ux * len / 2, my + uy * len / 2];
      var ang = Math.atan2(dy, dx) * 180 / Math.PI;
      var o = S.line(x1, y1, a1[0], a1[1]) + S.line(a2[0], a2[1], x2, y2) +
        '<rect x="' + (mx - len / 2) + '" y="' + (my - 11) + '" width="' + len + '" height="22" rx="3" class="k-box" transform="rotate(' + ang + ' ' + mx + ' ' + my + ')"/>';
      if (lab) {
        if (horiz) { o += S.text(mx, my - 18, lab, 'k-lbl', 'middle'); if (val) o += S.text(mx, my + 28, val, 'k-val', 'middle'); }
        else { o += S.text(mx + 18, my + 5, lab, 'k-lbl', 'start'); if (val) o += S.text(mx + 18, my + 22, val, 'k-val', 'start'); }
      }
      return o;
    },
    /** AC source circle at (x,y) */
    src: function (x, y, r, lab, side) {
      r = r || 18;
      var o = '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="k-box"/>' +
        S.path('M' + (x - r * 0.55) + ',' + y + ' q' + (r * 0.275) + ',' + (-r * 0.5) + ' ' + (r * 0.55) + ',0 t' + (r * 0.55) + ',0', 'k-thin');
      if (lab) o += S.text(side === 'left' ? x - r - 6 : x + r + 6, y + 5, lab, 'k-lbl', side === 'left' ? 'end' : 'start');
      return o;
    },
    /** coil drawn as bumps along a vertical or horizontal segment */
    coil: function (x, y, n, vertical, size) {
      size = size || 12; n = n || 4;
      var d = 'M' + x + ',' + y;
      for (var i = 0; i < n; i++) d += vertical ? ' a' + size / 2 + ',' + size / 2 + ' 0 0 1 0,' + size : ' a' + size / 2 + ',' + size / 2 + ' 0 0 1 ' + size + ',0';
      return S.path(d);
    },
    /** wattmeter: current coil box in series, circle W, potential lead */
    wattmeter: function (x, y, lab) {
      return '<circle cx="' + x + '" cy="' + (y - 34) + '" r="17" class="k-meter"/>' + S.text(x, y - 29, lab || 'W', 'k-lbl', 'middle') +
        '<rect x="' + (x - 18) + '" y="' + (y - 7) + '" width="36" height="14" rx="2" class="k-cc"/>' +
        S.line(x, y - 17, x, y - 7, 'k-thin');
    },
    ground: function (x, y) { return S.path('M' + x + ',' + y + ' v8 M' + (x - 12) + ',' + (y + 8) + ' h24 M' + (x - 7) + ',' + (y + 13) + ' h14 M' + (x - 3) + ',' + (y + 18) + ' h6'); },
    arc: function (cx, cy, r, a1, a2, color) { // angles in degrees, math orientation (y up)
      var p1 = [cx + r * Math.cos(a1 * Math.PI / 180), cy - r * Math.sin(a1 * Math.PI / 180)];
      var p2 = [cx + r * Math.cos(a2 * Math.PI / 180), cy - r * Math.sin(a2 * Math.PI / 180)];
      var large = Math.abs(a2 - a1) > 180 ? 1 : 0, sweep = a2 > a1 ? 0 : 1;
      return '<path d="M' + p1[0] + ',' + p1[1] + ' A' + r + ',' + r + ' 0 ' + large + ' ' + sweep + ' ' + p2[0] + ',' + p2[1] + '" fill="none" stroke="var(--' + (color || 'gold') + ')" stroke-width="1.6"/>';
    }
  };

  /**
   * Phasor diagram. vecs: [{z:[re,im], from:[re,im]?, color, label, dash, w, faint}]
   * opts: {size, scale (units per radius), axes:true, grid:true, arcs:[{from,to,r,color,label}], points:[{z,label,color}]}
   */
  EE.phasors = function (vecs, opts) {
    opts = opts || {};
    var size = opts.size || 340, R = size / 2 - 34, cx = size / 2, cy = size / 2;
    var maxv = opts.scale || 0;
    if (!maxv) vecs.forEach(function (v) {
      var a = v.from || [0, 0], b = C.add(a, v.z);
      maxv = Math.max(maxv, C.abs(a), C.abs(b));
    });
    (opts.points || []).forEach(function (p) { maxv = Math.max(maxv, C.abs(p.z)); });
    maxv = maxv || 1;
    var k = R / maxv;
    function P(z) { return [cx + z[0] * k, cy - z[1] * k]; }
    var o = S.open(size, size, 'class="k-phasor" role="img" aria-label="' + (opts.aria || 'phasor diagram') + '"');
    if (opts.grid !== false) {
      o += '<circle cx="' + cx + '" cy="' + cy + '" r="' + R + '" class="k-grid"/><circle cx="' + cx + '" cy="' + cy + '" r="' + R / 2 + '" class="k-grid"/>';
      for (var a = 0; a < 360; a += 30) o += S.line(cx, cy, cx + R * Math.cos(a * Math.PI / 180), cy - R * Math.sin(a * Math.PI / 180), 'k-grid');
      o += S.text(cx + R + 4, cy - 4, '0°', 'k-tiny') + S.text(cx + 4, cy - R - 4, '90°', 'k-tiny');
    }
    (opts.arcs || []).forEach(function (ar) {
      var r = ar.r || R * 0.28;
      o += S.arc(cx, cy, r, ar.from, ar.to, ar.color);
      if (ar.label) { var m = (ar.from + ar.to) / 2; o += S.text(cx + (r + 14) * Math.cos(m * Math.PI / 180), cy - (r + 14) * Math.sin(m * Math.PI / 180) + 4, ar.label, 'k-ang', 'middle'); }
    });
    vecs.forEach(function (v) {
      var a = P(v.from || [0, 0]), b = P(C.add(v.from || [0, 0], v.z));
      if (C.abs(v.z) * k < 2) return;
      o += '<g' + (v.faint ? ' opacity=".35"' : '') + '>' + S.arrow(a[0], a[1], b[0], b[1], v.color || 'wire', v.w || 2.6, v.dash) + '</g>';
      if (v.label) {
        var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
        var lx = b[0] + dx / L * 14 + (v.lo ? v.lo[0] : 0), ly = b[1] + dy / L * 14 + 5 + (v.lo ? v.lo[1] : 0);
        if (v.mid) { lx = (a[0] + b[0]) / 2 - dy / L * 14; ly = (a[1] + b[1]) / 2 + dx / L * 14 + 5; }
        o += S.text(lx, ly, v.label, 'k-vl', 'middle', 'fill="var(--' + (v.color || 'text') + ')"');
      }
    });
    (opts.points || []).forEach(function (p) {
      var q = P(p.z);
      o += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="5" fill="var(--' + (p.color || 'text') + ')"/>' + S.text(q[0] + 8, q[1] - 7, p.label || '', 'k-vl', 'start', 'fill="var(--' + (p.color || 'text') + ')"');
    });
    return o + S.close();
  };

  /** Readout table: rows [[label, value]] */
  EE.readout = function (rows) {
    return '<table class="eew-ro">' + rows.map(function (r) {
      return '<tr' + (r[2] ? ' class="' + r[2] + '"' : '') + '><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>';
    }).join('') + '</table>';
  };

  /** Standard widget frame: title, controls, figure, caption */
  EE.frame = function (el, title, hint) {
    el.innerHTML = '';
    el.classList.add('eew-on');
    var head = h('div', { class: 'eew-head' }, '<span class="eew-badge">Try it</span> ' + title);
    var body = h('div', { class: 'eew-body' });
    var ctl = h('div', { class: 'eew-ctl' });
    var fig = h('div', { class: 'eew-fig' });
    body.appendChild(fig); body.appendChild(ctl);
    el.appendChild(head); el.appendChild(body);
    if (hint) el.appendChild(h('div', { class: 'eew-hint' }, hint));
    return { ctl: ctl, fig: fig, el: el };
  };
  /** Static figure frame (no controls) */
  EE.still = function (el, svg, caption) {
    el.innerHTML = '';
    el.classList.add('eew-on', 'eew-still');
    el.appendChild(h('div', { class: 'eew-fig1' }, svg));
    if (caption) el.appendChild(h('div', { class: 'eew-cap' }, caption));
  };

  /* ---------------- boot ---------------- */
  EE.boot = function (root) {
    (root || document).querySelectorAll('.eew[data-w]').forEach(function (el) {
      var name = el.getAttribute('data-w'), fn = W[name];
      if (!fn) { el.innerHTML = '<div class="eew-miss">Figure “' + name + '” is not available.</div>'; return; }
      var args = {};
      try { args = JSON.parse(el.getAttribute('data-a') || '{}'); } catch (e) { /* bad args: defaults */ }
      try { fn(el, args); } catch (e) { el.innerHTML = '<div class="eew-miss">Figure error: ' + String(e.message || e) + '</div>'; }
    });
  };
  function start() { EE.boot(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
})();
