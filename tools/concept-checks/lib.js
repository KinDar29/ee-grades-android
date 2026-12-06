/* helpers shared by the concept checks */
function R(a, b, step) { step = step || 1; var n = Math.round((b - a) / step); return a + step * Math.floor(Math.random() * (n + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function sig(x, n) {
  n = n || 3;
  if (!isFinite(x)) return String(x);
  if (x === 0) return '0';
  var d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x))));
  var s = Number(x).toFixed(Math.min(d, 6));
  if (s.indexOf('.') > -1) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s.replace('-', '−');
}
function eng(x, unit, n) {   // engineering prefix
  var p = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  var a = Math.abs(x);
  for (var i = 0; i < p.length; i++) if (a >= p[i][0] * 0.9995 || i === p.length - 1) return sig(x / p[i][0], n || 3) + ' ' + p[i][1] + unit;
}
/** numeric MC: correct value + wrong values, formatted with fmt; makes sure all differ */
function numQ(q, right, wrongs, fmt, why) {
  var vals = [right].concat(wrongs), txt = [], seen = {};
  for (var i = 0; i < vals.length; i++) {
    var t = fmt(vals[i]);
    if (typeof vals[i] !== 'number') { txt.push(t); seen[t] = 1; continue; }   // engine retries on duplicates
    var k = 1.13;
    while (seen[t]) { vals[i] = vals[i] * k; t = fmt(vals[i]); k += 0.07; }
    seen[t] = 1; txt.push(t);
  }
  return { q: q, choices: txt, answer: 0, why: why };
}
/* complex */
function C(r, i) { return { r: r, i: i || 0 }; }
function cadd(a, b) { return C(a.r + b.r, a.i + b.i); }
function csub(a, b) { return C(a.r - b.r, a.i - b.i); }
function cmul(a, b) { return C(a.r * b.r - a.i * b.i, a.r * b.i + a.i * b.r); }
function cdiv(a, b) { var d = b.r * b.r + b.i * b.i; return C((a.r * b.r + a.i * b.i) / d, (a.i * b.r - a.r * b.i) / d); }
function cabs(a) { return Math.hypot(a.r, a.i); }
function cang(a) { return Math.atan2(a.i, a.r) * 180 / Math.PI; }
function pol(m, deg) { var t = deg * Math.PI / 180; return C(m * Math.cos(t), m * Math.sin(t)); }
function fpol(z, n) { var a = cang(z); if (Math.abs(a) < 0.05) a = 0; return sig(cabs(z), n || 3) + '∠' + sig(a, 3) + '°'; }
function frect(z) { var s = z.i < 0 ? ' − j' : ' + j'; return sig(z.r) + s + sig(Math.abs(z.i)); }
var SQ3 = Math.sqrt(3);
