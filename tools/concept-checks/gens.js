/* Question generators for the concept checks. Each page gets one list.
 * Every generator returns {q, choices, answer, why}; answer is the index
 * of the right choice before shuffling (numQ puts it at 0). */
var PAGES = {};
var sub = function (a, b) { return a + '<sub>' + b + '</sub>'; };
var Ohm = ' Ω';

/* ------------------------------------------------ U1A-E3 writing the equations */
PAGES['U1A-E3'] = {
  file: 'EE124 U1A - Exercise 3 - Writing the Node and Mesh Equations.html',
  kicker: 'Unit I · A. Nodal and Mesh Analysis · Exercise 3',
  title: 'Exercise 3 · Writing the node and mesh equations',
  intro: 'All questions use the same T-network as the lectures: source V<sub>1</sub> on the left (+ on top) feeds Z<sub>1</sub> to node a; Z<sub>3</sub> joins node a to the reference (bottom); Z<sub>2</sub> joins node a to source V<sub>2</sub> on the right (+ on top). Admittances Y = 1/Z. Mesh currents I<sub>1</sub> (left window) and I<sub>2</sub> (right window) are both clockwise.',
  figure: 'tnet',
  gens: [
    function () {
      return { q: 'Which equation is KCL at node a, written with admittances?',
        choices: ['V<sub>a</sub>(Y<sub>1</sub> + Y<sub>2</sub> + Y<sub>3</sub>) = V<sub>1</sub>Y<sub>1</sub> + V<sub>2</sub>Y<sub>2</sub>',
          'V<sub>a</sub>(Y<sub>1</sub> + Y<sub>2</sub> + Y<sub>3</sub>) = V<sub>1</sub>Y<sub>1</sub> − V<sub>2</sub>Y<sub>2</sub>',
          'V<sub>a</sub>(Y<sub>1</sub> + Y<sub>2</sub>) = V<sub>1</sub>Y<sub>1</sub> + V<sub>2</sub>Y<sub>2</sub>',
          'V<sub>a</sub>(Y<sub>1</sub> + Y<sub>2</sub> + Y<sub>3</sub>) = V<sub>1</sub>Y<sub>2</sub> + V<sub>2</sub>Y<sub>1</sub>'],
        answer: 0, why: 'Sum of currents leaving node a: (V<sub>a</sub> − V<sub>1</sub>)Y<sub>1</sub> + (V<sub>a</sub> − V<sub>2</sub>)Y<sub>2</sub> + V<sub>a</sub>Y<sub>3</sub> = 0. Move the source terms to the right side.' };
    },
    function () {
      return { q: 'Which is KVL around mesh 1 (clockwise)?',
        choices: ['(Z<sub>1</sub> + Z<sub>3</sub>)I<sub>1</sub> − Z<sub>3</sub>I<sub>2</sub> = V<sub>1</sub>',
          '(Z<sub>1</sub> + Z<sub>3</sub>)I<sub>1</sub> + Z<sub>3</sub>I<sub>2</sub> = V<sub>1</sub>',
          'Z<sub>1</sub>I<sub>1</sub> − Z<sub>3</sub>I<sub>2</sub> = V<sub>1</sub>',
          '(Z<sub>1</sub> + Z<sub>3</sub>)I<sub>1</sub> − Z<sub>3</sub>I<sub>2</sub> = V<sub>1</sub> − V<sub>2</sub>'],
        answer: 0, why: 'Going clockwise, V<sub>1</sub> is a rise; Z<sub>1</sub> carries I<sub>1</sub> and the shared branch Z<sub>3</sub> carries I<sub>1</sub> − I<sub>2</sub>: V<sub>1</sub> = Z<sub>1</sub>I<sub>1</sub> + Z<sub>3</sub>(I<sub>1</sub> − I<sub>2</sub>).' };
    },
    function () {
      return { q: 'Which is KVL around mesh 2 (clockwise)?',
        choices: ['−Z<sub>3</sub>I<sub>1</sub> + (Z<sub>2</sub> + Z<sub>3</sub>)I<sub>2</sub> = −V<sub>2</sub>',
          '−Z<sub>3</sub>I<sub>1</sub> + (Z<sub>2</sub> + Z<sub>3</sub>)I<sub>2</sub> = V<sub>2</sub>',
          'Z<sub>3</sub>I<sub>1</sub> + (Z<sub>2</sub> + Z<sub>3</sub>)I<sub>2</sub> = −V<sub>2</sub>',
          '(Z<sub>2</sub> + Z<sub>3</sub>)I<sub>2</sub> = −V<sub>2</sub>'],
        answer: 0, why: 'Clockwise in the right window the current goes down through V<sub>2</sub> from + to −, a drop: Z<sub>3</sub>(I<sub>2</sub> − I<sub>1</sub>) + Z<sub>2</sub>I<sub>2</sub> + V<sub>2</sub> = 0.' };
    },
    function () {
      var z1 = C(R(2, 8), R(-6, 6)), z3 = C(R(3, 10), R(-8, 8));
      var s = cadd(z1, z3);
      return numQ('Z<sub>1</sub> = ' + frect(z1) + Ohm + ' and Z<sub>3</sub> = ' + frect(z3) + Ohm + '. What is the self-impedance of mesh 1 (the coefficient of I<sub>1</sub> in its KVL equation)?',
        s, [z1, z3, csub(z1, z3)], function (z) { return frect(z) + Ohm; },
        'The self-impedance is the sum of every impedance around the mesh: Z<sub>1</sub> + Z<sub>3</sub>.');
    },
    function () {
      var z = C(R(2, 12), pick([-1, 1]) * R(2, 12));
      var y = cdiv(C(1), z);
      return numQ('What is the admittance of Z = ' + frect(z) + Ohm + '?', y,
        [C(y.r, -y.i), C(1 / z.r, z.i === 0 ? 0 : -1 / z.i), C(1 / z.r, 1 / z.i)], function (v) { return frect(C(v.r, v.i)).replace(/(\d)/, '$1') + ' S'; },
        'Y = 1/Z = Z*/|Z|²: the real part is R/|Z|², the imaginary part −X/|Z|². An inductive Z gives a negative susceptance.');
    },
    function () {
      return { q: 'After solving for V<sub>a</sub>, which expression gives the current in Z<sub>1</sub> flowing from the V<sub>1</sub> side toward node a?',
        choices: ['(V<sub>1</sub> − V<sub>a</sub>)/Z<sub>1</sub>', '(V<sub>a</sub> − V<sub>1</sub>)/Z<sub>1</sub>', 'V<sub>1</sub>/Z<sub>1</sub>', 'V<sub>a</sub>/Z<sub>1</sub>'],
        answer: 0, why: 'Current flows from the higher to the lower potential through the impedance: (V<sub>1</sub> − V<sub>a</sub>)/Z<sub>1</sub>.' };
    },
    function () {
      return { q: 'How many equations do you need to solve this T-network by nodal analysis, and by mesh analysis?',
        choices: ['Nodal: 1 · Mesh: 2', 'Nodal: 2 · Mesh: 1', 'Nodal: 2 · Mesh: 2', 'Nodal: 3 · Mesh: 2'],
        answer: 0, why: 'One node (a) besides the reference → one node equation; two windows → two mesh equations. That is why nodal is quicker here.' };
    }
  ]
};

/* ------------------------------------------------ U2A-E2 from p(t) to P */
PAGES['U2A-E2'] = {
  file: 'EE124 U2A - Exercise 2 - From Instantaneous to Average Power.html',
  kicker: 'Unit II · A. Average Power · Exercise 2',
  title: 'Exercise 2 · From instantaneous power to average power',
  intro: 'v(t) = V<sub>m</sub> cos(ωt + θ<sub>v</sub>) and i(t) = I<sub>m</sub> cos(ωt + θ<sub>i</sub>) unless a question says otherwise.',
  gens: [
    function () {
      return { q: 'p(t) = v(t)·i(t) = ½V<sub>m</sub>I<sub>m</sub>cos(θ<sub>v</sub> − θ<sub>i</sub>) + ½V<sub>m</sub>I<sub>m</sub>cos(2ωt + θ<sub>v</sub> + θ<sub>i</sub>). Why is the average power only the first term?',
        choices: ['The second term is a sinusoid at 2ω, and its average over a period is zero', 'The second term is always negative', 'The first term is larger than the second', 'The second term only exists in reactive loads'],
        answer: 0, why: 'P = (1/T)∫p dt. A cosine at 2ω completes two whole cycles in T, so it integrates to zero; the constant term is left.' };
    },
    function () {
      var Vm = R(100, 340, 10), Im = R(2, 20), tv = R(-30, 60, 5), ti = tv - R(10, 70, 5), th = (tv - ti) * Math.PI / 180;
      var P = Vm * Im / 2 * Math.cos(th);
      return numQ('v = ' + Vm + ' cos(377t + ' + tv + '°) V and i = ' + Im + ' cos(377t + ' + ti + '°) A. Find the average power.', P,
        [Vm * Im * Math.cos(th), Vm * Im / 2 * Math.sin(th), Vm * Im / 2 * Math.cos((tv + ti) * Math.PI / 180)], function (x) { return sig(x, 4) + ' W'; },
        'P = ½V<sub>m</sub>I<sub>m</sub>cos(θ<sub>v</sub> − θ<sub>i</sub>) = ½(' + Vm + ')(' + Im + ')cos ' + (tv - ti) + '°.');
    },
    function () {
      var f = pick([50, 60, 400]);
      return numQ('The source frequency is ' + f + ' Hz. At what frequency does the instantaneous power p(t) pulsate?', 2 * f, [f, f / 2, 4 * f], function (x) { return sig(x) + ' Hz'; },
        'The varying part of p(t) is cos(2ωt + …): twice the source frequency.');
    },
    function () {
      var load = pick(['a pure inductor', 'a pure capacitor', 'a pure resistor']);
      var Vm = R(100, 300, 10), Im = R(2, 12);
      var P = load === 'a pure resistor' ? Vm * Im / 2 : 0;
      return numQ('V<sub>m</sub> = ' + Vm + ' V and I<sub>m</sub> = ' + Im + ' A in ' + load + '. What is the average power?', P,
        load === 'a pure resistor' ? [Vm * Im, Vm * Im / Math.SQRT2, 0] : [Vm * Im / 2, Vm * Im, -Vm * Im / 2], function (x) { return sig(x, 4) + ' W'; },
        'P = ½V<sub>m</sub>I<sub>m</sub>cos θ: θ = 0° for R (cos = 1), θ = ±90° for L or C (cos = 0) — the energy only flows back and forth.');
    },
    function () {
      var Vm = R(100, 300, 10), Im = R(2, 15), th = R(10, 75, 5), c = Math.cos(th * Math.PI / 180);
      var pmax = Vm * Im / 2 * (c + 1);
      return numQ('V<sub>m</sub> = ' + Vm + ' V, I<sub>m</sub> = ' + Im + ' A and θ<sub>v</sub> − θ<sub>i</sub> = ' + th + '°. Find the maximum instantaneous power.', pmax,
        [Vm * Im, Vm * Im / 2 * c, Vm * Im / 2 * (1 - c)], function (x) { return sig(x, 4) + ' W'; },
        'p<sub>max</sub> = ½V<sub>m</sub>I<sub>m</sub>cos θ + ½V<sub>m</sub>I<sub>m</sub> = ½V<sub>m</sub>I<sub>m</sub>(cos θ + 1).');
    },
    function () {
      var Vr = R(110, 240, 10), Ir = R(2, 15), th = R(10, 70, 5);
      var P = Vr * Ir * Math.cos(th * Math.PI / 180);
      return numQ('A load draws ' + Ir + ' A rms from ' + Vr + ' V rms at a phase angle of ' + th + '°. Find P.', P,
        [Vr * Ir / 2 * Math.cos(th * Math.PI / 180), Vr * Ir, Vr * Ir * Math.sin(th * Math.PI / 180)], function (x) { return sig(x, 4) + ' W'; },
        'With rms values the ½ is already inside: P = V<sub>rms</sub>I<sub>rms</sub>cos θ.');
    }
  ]
};

/* ------------------------------------------------ U3B-E2 resonance conditions */
PAGES['U3B-E2'] = {
  file: 'EE124 U3B - Exercise 2 - Resonance Conditions.html',
  kicker: 'Unit III · B. Series Resonance · Exercise 2',
  title: 'Exercise 2 · Resonance conditions',
  intro: 'Series and parallel RLC circuits: where resonance comes from and what changes at resonance.',
  gens: [
    function () {
      var L = R(10, 200, 10) * 1e-3, Cc = R(1, 50) * 1e-6, f0 = 1 / (2 * Math.PI * Math.sqrt(L * Cc));
      return numQ('A series RLC has L = ' + eng(L, 'H') + ' and C = ' + eng(Cc, 'F') + '. Find the resonant frequency.', f0,
        [1 / Math.sqrt(L * Cc), 1 / (2 * Math.PI * L * Cc), 2 * Math.PI * Math.sqrt(L * Cc) * 1e4], function (x) { return eng(x, 'Hz'); },
        'Resonance: X<sub>L</sub> = X<sub>C</sub> → ωL = 1/(ωC) → f<sub>0</sub> = 1/(2π√(LC)). (1/√(LC) is ω<sub>0</sub> in rad/s, not Hz.)');
    },
    function () {
      return { q: 'At series resonance, which statement is true?',
        choices: ['Z = R (minimum), the current is maximum and in phase with the voltage', 'Z is maximum and the current is minimum', 'The current leads the voltage by 90°', 'V<sub>L</sub> and V<sub>C</sub> are both zero'],
        answer: 0, why: 'X<sub>L</sub> − X<sub>C</sub> = 0, so Z = R: the smallest |Z|, so the largest current, at unity power factor. V<sub>L</sub> and V<sub>C</sub> are equal and opposite (and can be much larger than V).' };
    },
    function () {
      return { q: 'At the resonance of an ideal parallel RLC circuit, which statement is true?',
        choices: ['The admittance is G only (minimum), so the line current is minimum', 'The impedance is zero, so the line current is maximum', 'The inductor and capacitor currents are both zero', 'The power factor is zero'],
        answer: 0, why: 'B<sub>C</sub> = B<sub>L</sub> cancels, Y = G: the smallest admittance, the largest impedance (R), the smallest line current, unity power factor. Current circulates between L and C.' };
    },
    function () {
      var below = Math.random() < 0.5;
      return { q: 'A series RLC is driven ' + (below ? 'below' : 'above') + ' its resonant frequency. How does the circuit behave?',
        choices: below ? ['Capacitive: X<sub>C</sub> > X<sub>L</sub>, current leads the voltage', 'Inductive: X<sub>L</sub> > X<sub>C</sub>, current lags the voltage', 'Purely resistive', 'Open circuit']
          : ['Inductive: X<sub>L</sub> > X<sub>C</sub>, current lags the voltage', 'Capacitive: X<sub>C</sub> > X<sub>L</sub>, current leads the voltage', 'Purely resistive', 'Short circuit'],
        answer: 0, why: 'X<sub>L</sub> = ωL grows with frequency and X<sub>C</sub> = 1/(ωC) falls. Below f<sub>0</sub> X<sub>C</sub> wins (capacitive); above f<sub>0</sub> X<sub>L</sub> wins (inductive).' };
    },
    function () {
      var Rc = R(5, 40), L = R(50, 500, 10) * 1e-3, Cc = R(1, 20) * 1e-6;
      var x = 1 / (L * Cc) - (Rc * Rc) / (L * L);
      if (x <= 0) { Rc = 5; x = 1 / (L * Cc) - 25 / (L * L); }
      var fr = Math.sqrt(x) / (2 * Math.PI), fi = 1 / (2 * Math.PI * Math.sqrt(L * Cc));
      return numQ('A coil (R = ' + Rc + ' Ω, L = ' + eng(L, 'H') + ') is in parallel with C = ' + eng(Cc, 'F') + '. Find the resonant frequency (unity power factor).', fr,
        [fi, Math.sqrt(1 / (L * Cc) + Rc * Rc / (L * L)) / (2 * Math.PI), Math.sqrt(x)], function (v) { return sig(v, 4) + ' Hz'; },
        'With a real coil, f<sub>r</sub> = (1/2π)√(1/(LC) − R²/L²), a little below the ideal 1/(2π√(LC)).');
    },
    function () {
      var Rr = R(2, 20), L = R(10, 200, 10) * 1e-3, Cc = R(1, 20) * 1e-6, w0 = 1 / Math.sqrt(L * Cc), Q = w0 * L / Rr;
      return numQ('Series RLC: R = ' + Rr + ' Ω, L = ' + eng(L, 'H') + ', C = ' + eng(Cc, 'F') + '. Find the quality factor Q.', Q,
        [Rr / (w0 * L), w0 * Rr * Cc, Q / (2 * Math.PI)], function (v) { return sig(v, 3); },
        'Q = ω<sub>0</sub>L/R = 1/(ω<sub>0</sub>CR) = (1/R)√(L/C).');
    }
  ]
};

/* ------------------------------------------------ U3C-E2 filter types */
PAGES['U3C-E2'] = {
  file: 'EE124 U3C - Exercise 2 - Classifying Filters.html',
  kicker: 'Unit III · C. Basic Filter Design · Exercise 2',
  title: 'Exercise 2 · Classifying filters',
  intro: 'Tell low-pass, high-pass, band-pass and band-stop filters apart from the circuit or from the gain.',
  gens: [
    function () {
      var across = pick(['C', 'R']);
      return { q: 'A series RC circuit is driven by v<sub>in</sub>; the output is taken across the ' + (across === 'C' ? 'capacitor' : 'resistor') + '. What type of filter is it?',
        choices: across === 'C' ? ['Low-pass', 'High-pass', 'Band-pass', 'Band-stop'] : ['High-pass', 'Low-pass', 'Band-pass', 'Band-stop'],
        answer: 0, why: 'At low f the capacitor is nearly open (all of v<sub>in</sub> across C, none across R); at high f it is nearly a short (all across R).' };
    },
    function () {
      var t = pick([['1', '1/√2', '≈ 0', 'Low-pass'], ['≈ 0', '1/√2', '1', 'High-pass'], ['≈ 0', '1 (peak)', '≈ 0', 'Band-pass'], ['1', '≈ 0 (notch)', '1', 'Band-stop']]);
      var all = ['Low-pass', 'High-pass', 'Band-pass', 'Band-stop'];
      return { q: 'A filter’s gain |H| is ' + t[0] + ' at very low frequency, ' + t[1] + ' at its characteristic frequency, and ' + t[2] + ' at very high frequency. What type is it?',
        choices: [t[3]].concat(all.filter(function (x) { return x !== t[3]; })), answer: 0,
        why: 'Read where the gain stays high: only low f → low-pass; only high f → high-pass; a band around f<sub>0</sub> → band-pass; everything except a band → band-stop.' };
    },
    function () {
      var out = pick(['R', 'LC']);
      return { q: 'A series RLC circuit is driven by v<sub>in</sub>. The output is taken across ' + (out === 'R' ? 'the resistor' : 'the L and C together') + '. What type of filter is it?',
        choices: out === 'R' ? ['Band-pass', 'Band-stop', 'Low-pass', 'High-pass'] : ['Band-stop', 'Band-pass', 'Low-pass', 'High-pass'],
        answer: 0, why: 'At resonance L + C together is a short: all of v<sub>in</sub> is across R (band-pass at R) and none across L + C (band-stop there). Far from resonance the reverse is true.' };
    },
    function () {
      return { q: 'At the cutoff frequency of a first-order RC low-pass filter, what are the gain and the phase of v<sub>out</sub>/v<sub>in</sub>?',
        choices: ['0.707 (−3 dB), −45°', '0.5 (−6 dB), −45°', '0.707 (−3 dB), −90°', '1 (0 dB), 0°'],
        answer: 0, why: 'H = 1/(1 + jf/f<sub>c</sub>); at f = f<sub>c</sub>: |H| = 1/√2 = −3 dB and ∠H = −tan⁻¹1 = −45°.' };
    },
    function () {
      return { q: 'Far above the cutoff, how fast does the gain of a first-order low-pass filter fall?',
        choices: ['−20 dB per decade (−6 dB per octave)', '−40 dB per decade', '−3 dB per decade', '−10 dB per decade'],
        answer: 0, why: 'For f ≫ f<sub>c</sub>, |H| ≈ f<sub>c</sub>/f: ten times the frequency, one-tenth the gain = −20 dB.' };
    },
    function () {
      var kind = pick(['bass (low tones) to a woofer', 'treble (high tones) to a tweeter', 'one radio station out of many', '60 Hz hum out of an audio signal']);
      var map = { 'bass (low tones) to a woofer': 'Low-pass', 'treble (high tones) to a tweeter': 'High-pass', 'one radio station out of many': 'Band-pass', '60 Hz hum out of an audio signal': 'Band-stop' };
      var all = ['Low-pass', 'High-pass', 'Band-pass', 'Band-stop'];
      return { q: 'Which filter would you use to pass ' + kind.replace('60 Hz hum out of', 'everything but the 60 Hz hum in') + '?',
        choices: [map[kind]].concat(all.filter(function (x) { return x !== map[kind]; })), answer: 0,
        why: 'Pass only low → low-pass; only high → high-pass; one band → band-pass; remove one band → band-stop (notch).' };
    }
  ]
};

/* ------------------------------------------------ U3C-E3 design an RC filter */
PAGES['U3C-E3'] = {
  file: 'EE124 U3C - Exercise 3 - Designing a First-Order RC Filter.html',
  kicker: 'Unit III · C. Basic Filter Design · Exercise 3',
  title: 'Exercise 3 · Designing a first-order RC filter',
  intro: 'Choose R or C for a required cutoff, then check what the filter does at another frequency. f<sub>c</sub> = 1/(2πRC).',
  gens: [
    function () {
      var fc = pick([100, 250, 500, 1000, 2000, 3400, 5000]), Cc = pick([10e-9, 22e-9, 47e-9, 100e-9, 220e-9, 1e-6]);
      var Rr = 1 / (2 * Math.PI * fc * Cc);
      return numQ('Design a low-pass RC filter with f<sub>c</sub> = ' + eng(fc, 'Hz') + ' using C = ' + eng(Cc, 'F') + '. What R do you need?', Rr,
        [1 / (fc * Cc), 2 * Math.PI * fc * Cc * 1e9, Rr * 2 * Math.PI], function (x) { return eng(x, 'Ω'); },
        'R = 1/(2πf<sub>c</sub>C).');
    },
    function () {
      var fc = pick([50, 120, 300, 800, 1500, 4000]), Rr = pick([1e3, 2.2e3, 4.7e3, 10e3, 22e3]);
      var Cc = 1 / (2 * Math.PI * fc * Rr);
      return numQ('Design a high-pass RC filter with f<sub>c</sub> = ' + eng(fc, 'Hz') + ' using R = ' + eng(Rr, 'Ω') + '. What C do you need?', Cc,
        [1 / (fc * Rr), Cc * 2 * Math.PI, Cc / (2 * Math.PI)], function (x) { return eng(x, 'F'); },
        'C = 1/(2πf<sub>c</sub>R) — the same formula for low-pass and high-pass; only where you take the output changes.');
    },
    function () {
      var k = pick([0.5, 2, 3, 5, 10]), g = -10 * Math.log10(1 + k * k);
      return numQ('An RC low-pass filter has f<sub>c</sub> = 1 kHz. What is its gain at ' + eng(k * 1000, 'Hz') + '?', g,
        [-20 * Math.log10(k), -10 * Math.log10(k), 20 * Math.log10(1 / Math.sqrt(1 + 1 / (k * k)))], function (x) { return sig(x, 3) + ' dB'; },
        '|H| = 1/√(1 + (f/f<sub>c</sub>)²); in dB: −10 log(1 + (f/f<sub>c</sub>)²).');
    },
    function () {
      var k = pick([0.25, 0.5, 2, 4, 10]), ph = -Math.atan(k) * 180 / Math.PI;
      return numQ('Same low-pass filter (f<sub>c</sub> = 1 kHz). What is the phase of v<sub>out</sub> relative to v<sub>in</sub> at ' + eng(k * 1000, 'Hz') + '?', ph,
        [-ph, ph - 45, -90 * k / (1 + k)], function (x) { return sig(x, 3) + '°'; },
        '∠H = −tan⁻¹(f/f<sub>c</sub>): the output lags, from 0° at low f to −90° at high f.');
    },
    function () {
      var k = pick([0.1, 0.25, 0.5, 2]), g = k / Math.sqrt(1 + k * k);
      return numQ('An RC high-pass filter has f<sub>c</sub> = 2 kHz. What fraction of the input amplitude reaches the output at ' + eng(2000 * k, 'Hz') + '?', g,
        [1 / Math.sqrt(1 + k * k), k, 1 - g], function (x) { return sig(x, 3); },
        'High-pass: |H| = (f/f<sub>c</sub>)/√(1 + (f/f<sub>c</sub>)²).');
    },
    function () {
      var fc = pick([1000, 2000, 5000]), Rr = pick([1e3, 4.7e3, 10e3]), Cc = 1 / (2 * Math.PI * fc * Rr);
      return { q: 'You built an RC low-pass with R = ' + eng(Rr, 'Ω') + ' and C = ' + eng(Cc, 'F') + ' (f<sub>c</sub> = ' + eng(fc, 'Hz') + '). How do you double the cutoff frequency?',
        choices: ['Halve R (or halve C)', 'Double R', 'Double C', 'Double both R and C'], answer: 0,
        why: 'f<sub>c</sub> = 1/(2πRC) is inversely proportional to the RC product: halve RC to double f<sub>c</sub>.' };
    }
  ]
};

/* ------------------------------------------------ U4C-E2 dot convention */
PAGES['U4C-E2'] = {
  file: 'EE124 U4C - Exercise 2 - Dot Convention and Coupled Coils.html',
  kicker: 'Unit IV · C. Analysis of Circuits with Magnetically-Coupled Coils · Exercise 2',
  title: 'Exercise 2 · Dot convention and coupled coils',
  intro: 'Signs of the mutual terms, and coupled coils in series and in parallel.',
  gens: [
    function () {
      var L1 = R(50, 300, 10) / 1000, L2 = R(50, 300, 10) / 1000, k = R(2, 9) / 10, M = k * Math.sqrt(L1 * L2), Lt = L1 + L2 + 2 * M;
      return numQ('Coils L<sub>1</sub> = ' + eng(L1, 'H') + ' and L<sub>2</sub> = ' + eng(L2, 'H') + ' with M = ' + eng(M, 'H') + ' are in series, current entering both dotted ends (aiding). Find the total inductance.', Lt,
        [L1 + L2, L1 + L2 - 2 * M, L1 + L2 + M], function (x) { return eng(x, 'H'); },
        'Series aiding: L = L<sub>1</sub> + L<sub>2</sub> + 2M.');
    },
    function () {
      var L1 = R(100, 400, 10) / 1000, L2 = R(100, 400, 10) / 1000, k = R(2, 8) / 10, M = k * Math.sqrt(L1 * L2), Lt = L1 + L2 - 2 * M;
      return numQ('L<sub>1</sub> = ' + eng(L1, 'H') + ', L<sub>2</sub> = ' + eng(L2, 'H') + ', M = ' + eng(M, 'H') + ' in series opposing (current enters one dot and leaves the other). Find the total inductance.', Lt,
        [L1 + L2 + 2 * M, L1 + L2 - M, L1 + L2], function (x) { return eng(x, 'H'); },
        'Series opposing: L = L<sub>1</sub> + L<sub>2</sub> − 2M.');
    },
    function () {
      return { q: 'Current i<sub>1</sub> enters the dotted terminal of coil 1. What is the polarity of the voltage it induces in coil 2?',
        choices: ['+ at the dotted terminal of coil 2', '+ at the undotted terminal of coil 2', 'It depends only on the turns ratio', 'No voltage is induced while i<sub>1</sub> is constant AC'],
        answer: 0, why: 'Dot rule: a current entering a dot induces a voltage that is positive at the dot of the other coil (M di<sub>1</sub>/dt).' };
    },
    function () {
      var same = Math.random() < 0.5;
      return { q: 'Mesh 1 contains coil 1 and mesh 2 contains coil 2. I<sub>1</sub> ' + (same ? 'enters' : 'enters') + ' the dot of coil 1 and I<sub>2</sub> ' + (same ? 'enters' : 'leaves') + ' the dot of coil 2. In the KVL of mesh 1, the mutual term is:',
        choices: same ? ['+jωM I<sub>2</sub>', '−jωM I<sub>2</sub>', '+jωM I<sub>1</sub>', 'There is no mutual term'] : ['−jωM I<sub>2</sub>', '+jωM I<sub>2</sub>', '−jωM I<sub>1</sub>', 'There is no mutual term'],
        answer: 0, why: 'Both currents entering (or both leaving) the dots → the mutual voltage adds (+jωM); one entering and one leaving → it subtracts (−jωM).' };
    },
    function () {
      var L1 = R(100, 300, 10) / 1000, L2 = R(100, 300, 10) / 1000, k = R(2, 8) / 10, M = k * Math.sqrt(L1 * L2);
      var Lp = (L1 * L2 - M * M) / (L1 + L2 - 2 * M);
      return numQ('L<sub>1</sub> = ' + eng(L1, 'H') + ' and L<sub>2</sub> = ' + eng(L2, 'H') + ' with M = ' + eng(M, 'H') + ' are in parallel, aiding. Find the equivalent inductance.', Lp,
        [L1 * L2 / (L1 + L2), (L1 * L2 - M * M) / (L1 + L2 + 2 * M), (L1 * L2 + M * M) / (L1 + L2 - 2 * M)], function (x) { return eng(x, 'H'); },
        'Parallel aiding: L = (L<sub>1</sub>L<sub>2</sub> − M²)/(L<sub>1</sub> + L<sub>2</sub> − 2M); opposing has + 2M below.');
    },
    function () {
      var L1 = R(50, 400, 10) / 1000, L2 = R(50, 400, 10) / 1000, M = R(10, 90) / 100 * Math.sqrt(L1 * L2), k = M / Math.sqrt(L1 * L2);
      return numQ('L<sub>1</sub> = ' + eng(L1, 'H') + ', L<sub>2</sub> = ' + eng(L2, 'H') + ', M = ' + eng(M, 'H') + '. Find the coefficient of coupling.', k,
        [M / (L1 + L2), M * M / (L1 * L2), Math.sqrt(M / Math.sqrt(L1 * L2))], function (x) { return sig(x, 3); },
        'k = M/√(L<sub>1</sub>L<sub>2</sub>); 0 ≤ k ≤ 1.');
    }
  ]
};

/* ------------------------------------------------ U5A-E2 three-phase basics */
PAGES['U5A-E2'] = {
  file: 'EE124 U5A - Exercise 2 - Three-Phase Basics and Connections.html',
  kicker: 'Unit V · A. 3-Phase, 3-Wire Systems · Exercise 2',
  title: 'Exercise 2 · Three-phase basics: sequence, wye and delta',
  intro: 'How a balanced three-phase set is made, the phase sequence, and the line–phase relations of wye and delta.',
  gens: [
    function () {
      return { q: 'A three-phase generator has three identical windings. How are they placed, and what does that give?',
        choices: ['120° apart on the stator: three equal voltages 120° apart in time', '90° apart: two voltages in quadrature', '60° apart: six equal voltages', 'All at the same place: three voltages in phase'],
        answer: 0, why: 'The rotor field sweeps each winding in turn; windings 120° (electrical) apart give voltages of equal magnitude displaced 120° in time.' };
    },
    function () {
      var V = R(110, 277, 1);
      return { q: 'Positive (ABC) sequence, V<sub>AN</sub> = ' + V + '∠0° V. What are V<sub>BN</sub> and V<sub>CN</sub>?',
        choices: [V + '∠−120° V and ' + V + '∠+120° V', V + '∠+120° V and ' + V + '∠−120° V', V + '∠−90° V and ' + V + '∠+90° V', V + '∠−60° V and ' + V + '∠−120° V'],
        answer: 0, why: 'In ABC sequence each phase lags the one before it by 120°: B at −120°, C at −240° = +120°.' };
    },
    function () {
      var Vp = R(110, 277, 1), VL = SQ3 * Vp;
      return numQ('A balanced wye source has phase voltage ' + Vp + ' V. Find the line voltage.', VL, [Vp, Vp * 3, Vp / SQ3], function (x) { return sig(x, 4) + ' V'; },
        'Wye: V<sub>L</sub> = √3 V<sub>p</sub> (and I<sub>L</sub> = I<sub>p</sub>); in ABC sequence V<sub>AB</sub> leads V<sub>AN</sub> by 30°.');
    },
    function () {
      var Ip = R(5, 40), IL = SQ3 * Ip;
      return numQ('Each phase of a balanced delta load carries ' + Ip + ' A. Find the line current.', IL, [Ip, 3 * Ip, Ip / SQ3], function (x) { return sig(x, 4) + ' A'; },
        'Delta: I<sub>L</sub> = √3 I<sub>p</sub> (and V<sub>L</sub> = V<sub>p</sub>).');
    },
    function () {
      var conn = pick(['wye', 'delta']);
      return { q: 'In a balanced ' + conn + ' connection, which pair is equal?',
        choices: conn === 'wye' ? ['Line current and phase current', 'Line voltage and phase voltage', 'Line voltage and √3 × line current', 'Nothing is equal'] : ['Line voltage and phase voltage', 'Line current and phase current', 'Line current and √3 × phase voltage', 'Nothing is equal'],
        answer: 0, why: 'Wye: each line feeds one phase in series (I<sub>L</sub> = I<sub>p</sub>, V<sub>L</sub> = √3V<sub>p</sub>). Delta: each phase sits across two lines (V<sub>L</sub> = V<sub>p</sub>, I<sub>L</sub> = √3I<sub>p</sub>).' };
    },
    function () {
      var VL = pick([208, 230, 380, 400, 440, 480]), IL = R(5, 60), pf = R(70, 95) / 100, P = SQ3 * VL * IL * pf;
      return numQ('A balanced load draws ' + IL + ' A per line at ' + VL + ' V line-to-line and power factor ' + pf + '. Find the total power.', P,
        [3 * VL * IL * pf, VL * IL * pf, SQ3 * VL * IL], function (x) { return sig(x / 1000, 4) + ' kW'; },
        'P = √3 V<sub>L</sub>I<sub>L</sub> cos θ for either wye or delta (= 3V<sub>p</sub>I<sub>p</sub> cos θ).');
    },
    function () {
      return { q: 'In a balanced four-wire wye system, what is the neutral current?',
        choices: ['Zero', '√3 times the line current', 'Equal to the line current', '3 times the line current'],
        answer: 0, why: 'Three equal currents 120° apart add to zero: I<sub>N</sub> = I<sub>a</sub> + I<sub>b</sub> + I<sub>c</sub> = 0. The neutral only carries current when the load is unbalanced.' };
    },
    function () {
      return { q: 'Two supply lines feeding a three-phase induction motor are swapped. What happens?',
        choices: ['The phase sequence reverses, so the motor runs the other way', 'Nothing changes', 'The motor runs at half speed', 'The line voltage drops by √3'],
        answer: 0, why: 'Swapping any two lines changes ABC to ACB; the rotating field and the motor reverse.' };
    }
  ]
};

/* ------------------------------------------------ U6A-E2 per-unit change of base */
PAGES['U6A-E2'] = {
  file: 'EE124 U6A - Exercise 2 - Per-Unit Bases and Change of Base.html',
  kicker: 'Unit VI · A. The Per Unit System · Exercise 2',
  title: 'Exercise 2 · Per-unit bases and change of base',
  intro: 'Three-phase bases: S<sub>b</sub> is the three-phase MVA, V<sub>b</sub> the line-to-line kV.',
  gens: [
    function () {
      var V = pick([4.16, 13.8, 34.5, 69, 115, 138]), S = pick([10, 25, 50, 100]), Z = V * V / S;
      return numQ('Find the base impedance for V<sub>b</sub> = ' + V + ' kV and S<sub>b</sub> = ' + S + ' MVA.', Z, [V * V / (3 * S), V / S, S / (V * V)], function (x) { return sig(x, 4) + ' Ω'; },
        'Z<sub>b</sub> = V<sub>b</sub>²/S<sub>b</sub> = (kV)²/MVA.');
    },
    function () {
      var V = pick([4.16, 13.8, 34.5, 69, 115]), S = pick([10, 25, 50, 100]), I = S * 1e6 / (SQ3 * V * 1e3);
      return numQ('Find the base current for V<sub>b</sub> = ' + V + ' kV and S<sub>b</sub> = ' + S + ' MVA.', I, [S * 1e6 / (V * 1e3), S * 1e6 / (3 * V * 1e3), I * SQ3 * 3], function (x) { return sig(x, 4) + ' A'; },
        'I<sub>b</sub> = S<sub>b</sub>/(√3 V<sub>b</sub>).');
    },
    function () {
      var zo = R(5, 25) / 100, So = pick([20, 30, 50, 60]), Sn = pick([100, 50, 25]), Vo = 13.8, Vn = pick([13.8, 13.2, 14.4]);
      var zn = zo * (Sn / So) * Math.pow(Vo / Vn, 2);
      return numQ('A generator is rated ' + So + ' MVA, ' + Vo + ' kV, X = ' + zo + ' pu. Express X on a ' + Sn + ' MVA, ' + Vn + ' kV base.', zn,
        [zo * (So / Sn) * Math.pow(Vo / Vn, 2), zo * (Sn / So) * Math.pow(Vn / Vo, 2), zo * (Sn / So)], function (x) { return sig(x, 4) + ' pu'; },
        'Z<sub>pu,new</sub> = Z<sub>pu,old</sub> (S<sub>new</sub>/S<sub>old</sub>)(V<sub>old</sub>/V<sub>new</sub>)².');
    },
    function () {
      var V = pick([69, 115, 138]), S = 100, Zl = R(10, 80), zpu = Zl / (V * V / S);
      return numQ('A ' + V + ' kV line has an impedance of ' + Zl + ' Ω. With S<sub>b</sub> = 100 MVA and V<sub>b</sub> = ' + V + ' kV, what is it in per unit?', zpu,
        [Zl * (V * V / S), Zl / V, Zl / (V * V / (3 * S))], function (x) { return sig(x, 4) + ' pu'; },
        'Z<sub>pu</sub> = Z/Z<sub>b</sub> with Z<sub>b</sub> = (kV)²/MVA.');
    },
    function () {
      return { q: 'A transformer’s impedance is 0.08 pu on its own rating. What is it in per unit when referred to the other winding (bases chosen by the turns ratio)?',
        choices: ['0.08 pu — the same on both sides', '0.08 × (turns ratio)² pu', '0.08 ÷ (turns ratio)² pu', 'It cannot be expressed in per unit'],
        answer: 0, why: 'With voltage bases in the ratio of the turns, the ohms scale by a² and so does Z<sub>b</sub>: the per-unit value is the same on both sides. That is why per unit removes the ideal transformers.' };
    },
    function () {
      var Vb = pick([13.8, 115]), Va = Vb * R(95, 105) / 100;
      return numQ('A bus with V<sub>b</sub> = ' + Vb + ' kV runs at ' + sig(Va, 4) + ' kV. What is its voltage in per unit?', Va / Vb, [Vb / Va, Va / Vb / SQ3, Va * Vb / 100], function (x) { return sig(x, 4) + ' pu'; },
        'V<sub>pu</sub> = actual/base.');
    }
  ]
};

/* ------------------------------------------------ U6B-E2 synthesis and the a operator */
PAGES['U6B-E2'] = {
  file: 'EE124 U6B - Exercise 2 - The a Operator and Rebuilding Phase Quantities.html',
  kicker: 'Unit VI · B. Symmetrical Components · Exercise 2',
  title: 'Exercise 2 · The a operator and rebuilding the phase quantities',
  intro: 'a = 1∠120°. Phase A components: zero (V<sub>0</sub>), positive (V<sub>1</sub>), negative (V<sub>2</sub>) sequence.',
  gens: [
    function () {
      var e = pick([['a²', '1∠240° (= 1∠−120°)', ['1∠120°', '1∠−240°', '−1']], ['1 + a + a²', '0', ['1', '3', '1∠120°']], ['a³', '1', ['3', '−1', '0']], ['a − a²', 'j√3', ['−j√3', '√3', '0']]]);
      return { q: 'With a = 1∠120°, what is ' + e[0] + '?', choices: [e[1]].concat(e[2]), answer: 0,
        why: 'a² = 1∠240°; a³ = 1∠360° = 1; 1 + a + a² = 0 (three equal phasors 120° apart); a − a² = (−0.5 + j0.866) − (−0.5 − j0.866) = j√3.' };
    },
    function () {
      return { q: 'Which equation rebuilds phase B from the phase-A sequence components?',
        choices: ['V<sub>b</sub> = V<sub>0</sub> + a²V<sub>1</sub> + aV<sub>2</sub>', 'V<sub>b</sub> = V<sub>0</sub> + aV<sub>1</sub> + a²V<sub>2</sub>', 'V<sub>b</sub> = V<sub>0</sub> + V<sub>1</sub> + V<sub>2</sub>', 'V<sub>b</sub> = a(V<sub>0</sub> + V<sub>1</sub> + V<sub>2</sub>)'],
        answer: 0, why: 'Positive sequence: B lags A by 120° → a²V<sub>1</sub>. Negative sequence: B leads A by 120° → aV<sub>2</sub>. Zero sequence is the same in every phase.' };
    },
    function () {
      var V1 = R(80, 120), V2 = R(5, 30), V0 = R(0, 15);
      var a = pol(1, 120), a2 = pol(1, 240);
      var vb = cadd(cadd(C(V0), cmul(a2, C(V1))), cmul(a, C(V2)));
      var wrong = cadd(cadd(C(V0), cmul(a, C(V1))), cmul(a2, C(V2)));
      return numQ('V<sub>0</sub> = ' + V0 + '∠0°, V<sub>1</sub> = ' + V1 + '∠0°, V<sub>2</sub> = ' + V2 + '∠0° V. Find V<sub>b</sub>.', vb,
        [wrong, C(V0 + V1 + V2), cmul(a2, C(V0 + V1 + V2))], function (z) { return fpol(z, 4) + ' V'; },
        'V<sub>b</sub> = V<sub>0</sub> + a²V<sub>1</sub> + aV<sub>2</sub>.');
    },
    function () {
      var V = R(100, 240);
      return { q: 'A balanced positive-sequence (ABC) set has V<sub>a</sub> = ' + V + '∠0° V. What are its sequence components?',
        choices: ['V<sub>1</sub> = ' + V + '∠0°, V<sub>0</sub> = V<sub>2</sub> = 0', 'V<sub>0</sub> = ' + V + '∠0°, V<sub>1</sub> = V<sub>2</sub> = 0', 'V<sub>0</sub> = V<sub>1</sub> = V<sub>2</sub> = ' + sig(V / 3) + '∠0°', 'V<sub>2</sub> = ' + V + '∠0°, V<sub>0</sub> = V<sub>1</sub> = 0'],
        answer: 0, why: 'A balanced ABC set is pure positive sequence. Zero and negative sequence measure the unbalance.' };
    },
    function () {
      var I0 = R(2, 20);
      return numQ('In a grounded-wye system the zero-sequence current of phase A is ' + I0 + ' A. What current flows in the neutral?', 3 * I0, [I0, SQ3 * I0, 0], function (x) { return sig(x, 3) + ' A'; },
        'I<sub>n</sub> = I<sub>a</sub> + I<sub>b</sub> + I<sub>c</sub> = 3I<sub>0</sub>: the positive- and negative-sequence parts cancel in the neutral.');
    },
    function () {
      return { q: 'Which line currents can have a zero-sequence component?',
        choices: ['Those of a four-wire (grounded) system', 'Those of a three-wire system with no neutral', 'Only balanced currents', 'Any three-phase currents'],
        answer: 0, why: 'I<sub>0</sub> = (I<sub>a</sub> + I<sub>b</sub> + I<sub>c</sub>)/3. With no neutral or ground return, the three currents must add to zero, so I<sub>0</sub> = 0.' };
    }
  ]
};

/* ------------------------------------------------ U7A-E2 two-port parameters */
PAGES['U7A-E2'] = {
  file: 'EE124 U7A - Exercise 2 - Parameter Definitions and Conversions.html',
  kicker: 'Unit VII · A. Network Parameters · Exercise 2',
  title: 'Exercise 2 · Parameter definitions and conversions',
  intro: 'Port 1 (V<sub>1</sub>, I<sub>1</sub>) on the left, port 2 (V<sub>2</sub>, I<sub>2</sub>) on the right, both currents entering the network.',
  gens: [
    function () {
      var p = pick([['z<sub>11</sub>', 'V<sub>1</sub>/I<sub>1</sub> with port 2 open (I<sub>2</sub> = 0)', ['V<sub>1</sub>/I<sub>1</sub> with port 2 shorted (V<sub>2</sub> = 0)', 'I<sub>1</sub>/V<sub>1</sub> with port 2 open', 'V<sub>2</sub>/I<sub>1</sub> with port 2 open']],
        ['y<sub>11</sub>', 'I<sub>1</sub>/V<sub>1</sub> with port 2 shorted (V<sub>2</sub> = 0)', ['I<sub>1</sub>/V<sub>1</sub> with port 2 open (I<sub>2</sub> = 0)', 'V<sub>1</sub>/I<sub>1</sub> with port 2 shorted', 'I<sub>2</sub>/V<sub>1</sub> with port 2 open']],
        ['z<sub>21</sub>', 'V<sub>2</sub>/I<sub>1</sub> with port 2 open (I<sub>2</sub> = 0)', ['V<sub>1</sub>/I<sub>2</sub> with port 1 open', 'V<sub>2</sub>/I<sub>1</sub> with port 2 shorted', 'I<sub>2</sub>/V<sub>1</sub> with port 2 shorted']],
        ['h<sub>21</sub>', 'I<sub>2</sub>/I<sub>1</sub> with port 2 shorted (V<sub>2</sub> = 0)', ['I<sub>2</sub>/I<sub>1</sub> with port 2 open', 'V<sub>2</sub>/V<sub>1</sub> with port 2 open', 'V<sub>1</sub>/I<sub>1</sub> with port 2 shorted']]]);
      return { q: 'How is ' + p[0] + ' defined?', choices: [p[1]].concat(p[2]), answer: 0,
        why: 'z-parameters: open-circuit tests (a current is zero). y-parameters: short-circuit tests (a voltage is zero). h<sub>21</sub> is the short-circuit current gain.' };
    },
    function () {
      return { q: 'A network made only of R, L and C (no dependent sources) is reciprocal. Which condition holds?',
        choices: ['z<sub>12</sub> = z<sub>21</sub> (and AD − BC = 1)', 'z<sub>11</sub> = z<sub>22</sub>', 'z<sub>12</sub> = −z<sub>21</sub>', 'AD − BC = 0'],
        answer: 0, why: 'Reciprocity: z<sub>12</sub> = z<sub>21</sub>, y<sub>12</sub> = y<sub>21</sub>, h<sub>12</sub> = −h<sub>21</sub>, AD − BC = 1. z<sub>11</sub> = z<sub>22</sub> is symmetry, a different property.' };
    },
    function () {
      var za = R(1, 6) * 50, zb = R(1, 8) * 50, zc = R(1, 8) * 50;
      var which = pick(['z11', 'z12', 'z22']);
      var val = { z11: za + zc, z12: zc, z22: zb + zc }[which];
      var lab = { z11: 'z<sub>11</sub>', z12: 'z<sub>12</sub>', z22: 'z<sub>22</sub>' }[which];
      return numQ('A T-network has Z<sub>a</sub> = ' + za + ' Ω in series with port 1, Z<sub>b</sub> = ' + zb + ' Ω in series with port 2, and Z<sub>c</sub> = ' + zc + ' Ω in the shunt arm. Find ' + lab + '.', val,
        [za + zb + zc, za, zb].filter(function (x) { return x !== val; }).slice(0, 3).concat([za + zb]).slice(0, 3), function (x) { return sig(x, 4) + ' Ω'; },
        'Open port 2: z<sub>11</sub> = Z<sub>a</sub> + Z<sub>c</sub>, z<sub>21</sub> = z<sub>12</sub> = Z<sub>c</sub>; open port 1: z<sub>22</sub> = Z<sub>b</sub> + Z<sub>c</sub>.');
    },
    function () {
      var z11 = R(3, 9) * 100, z22 = R(3, 9) * 100, z12 = R(1, 2) * 100, dz = z11 * z22 - z12 * z12;
      var y11 = z22 / dz;
      return numQ('z<sub>11</sub> = ' + z11 + ' Ω, z<sub>12</sub> = z<sub>21</sub> = ' + z12 + ' Ω, z<sub>22</sub> = ' + z22 + ' Ω. Find y<sub>11</sub>.', y11,
        [1 / z11, z11 / dz, 1 / z22], function (x) { return eng(x, 'S'); },
        '[y] = [z]⁻¹: y<sub>11</sub> = z<sub>22</sub>/Δz with Δz = z<sub>11</sub>z<sub>22</sub> − z<sub>12</sub>z<sub>21</sub>. (1/z<sub>11</sub> is wrong: the two tests are different.)');
    },
    function () {
      var z11 = R(3, 9) * 100, z22 = R(3, 9) * 100, z21 = R(1, 2) * 100, A = z11 / z21;
      return numQ('z<sub>11</sub> = ' + z11 + ' Ω, z<sub>21</sub> = ' + z21 + ' Ω, z<sub>22</sub> = ' + z22 + ' Ω. Find the transmission parameter A.', A,
        [z22 / z21, z21 / z11, z11 / z22], function (x) { return sig(x, 4); },
        'A = V<sub>1</sub>/V<sub>2</sub> with I<sub>2</sub> = 0 = z<sub>11</sub>/z<sub>21</sub>.');
    },
    function () {
      var use = pick([['cascading two networks (one feeding the next)', 'ABCD (transmission)'], ['describing a transistor at low frequency', 'h (hybrid)'], ['connecting two networks in parallel', 'y (admittance)'], ['connecting two networks in series', 'z (impedance)']]);
      var all = ['ABCD (transmission)', 'h (hybrid)', 'y (admittance)', 'z (impedance)'];
      return { q: 'Which parameter set is the natural choice for ' + use[0] + '?', choices: [use[1]].concat(all.filter(function (x) { return x !== use[1]; })), answer: 0,
        why: 'Cascade: ABCD matrices multiply. Parallel: y matrices add. Series: z matrices add. Transistors: h-parameters (measured at the terminals).' };
    }
  ]
};
if (typeof module !== 'undefined') module.exports = PAGES;
