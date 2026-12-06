/* Concept-check engine: N random questions per set, shuffled choices,
 * ✓ Check / Show answers / 🎲 New set. The score line says
 * "🎉 All N correct!" when every answer is right (the portal's pass reporter
 * looks for that). Questions come from GENS (each returns
 * {q, choices:[html…], answer: index, why}). */
(function () {
  var PER_SET = window.PER_SET || 5;
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var set = [];
  function build() {
    var gens = shuffle(GENS.slice()).slice(0, Math.min(PER_SET, GENS.length));
    set = gens.map(function (g) {
      for (var tries = 0; tries < 20; tries++) {
        var q = g();
        var seen = {}, ok = true;
        q.choices.forEach(function (c) { var k = String(c).replace(/\s+/g, ' '); if (seen[k]) ok = false; seen[k] = 1; });
        if (!ok) continue;
        var order = shuffle(q.choices.map(function (_, i) { return i; }));
        return { q: q.q, why: q.why || '', choices: order.map(function (i) { return q.choices[i]; }), answer: order.indexOf(q.answer) };
      }
      throw new Error('could not build a question');
    });
    window.__eeSet = set;
    render();
  }
  function render() {
    var box = document.getElementById('questions');
    box.innerHTML = set.map(function (s, n) {
      return '<div class="cq" data-n="' + n + '"><div class="cq-q"><span class="cq-no">' + (n + 1) + '</span><div>' + s.q + '</div></div>' +
        '<div class="cq-ch">' + s.choices.map(function (c, i) {
          return '<label class="cq-opt"><input type="radio" name="q' + n + '" value="' + i + '"><span class="cq-l">' + 'ABCDE'.charAt(i) + '</span><span>' + c + '</span></label>';
        }).join('') + '</div><div class="st"></div><div class="why"></div></div>';
    }).join('');
    document.getElementById('score').innerHTML = '';
    document.body.classList.remove('show-ans');
    document.getElementById('btnShow').textContent = 'Show answers';
  }
  function check() {
    var right = 0;
    set.forEach(function (s, n) {
      var el = document.querySelector('.cq[data-n="' + n + '"]'), st = el.querySelector('.st');
      var c = el.querySelector('input:checked');
      el.classList.remove('good-q', 'bad-q');
      if (!c) { st.innerHTML = '<span class="muted">Choose an answer.</span>'; return; }
      if (Number(c.value) === s.answer) { st.innerHTML = '<span class="good">✓ Correct</span>'; right++; el.classList.add('good-q'); }
      else { st.innerHTML = '<span class="bad">✗ Not yet</span> — read the question again, or go back to the lecture.'; el.classList.add('bad-q'); }
    });
    document.getElementById('score').innerHTML = right === set.length
      ? '<span class="good">🎉 All ' + right + ' correct!</span>' : right + ' of ' + set.length + ' correct.';
  }
  function showAnswers() {
    var on = !document.body.classList.contains('show-ans');
    if (on) set.forEach(function (s, n) {
      var el = document.querySelector('.cq[data-n="' + n + '"]');
      el.querySelectorAll('.cq-opt').forEach(function (o, i) { o.classList.toggle('is-key', i === s.answer); });
      el.querySelector('.why').innerHTML = '<b>Answer: ' + 'ABCDE'.charAt(s.answer) + '.</b> ' + s.why;
    });
    document.body.classList.toggle('show-ans', on);
    document.getElementById('btnShow').textContent = on ? 'Hide answers' : 'Show answers';
  }
  document.getElementById('btnCheck').addEventListener('click', check);
  document.getElementById('btnShow').addEventListener('click', showAnswers);
  document.getElementById('btnNew').addEventListener('click', build);
  build();
})();
