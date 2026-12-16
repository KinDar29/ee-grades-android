/**
 * ============================================================================
 *  Typed answers for problem sets, graded automatically.
 *
 *  A problem set can have an answer key: a JSON file ("answer-key.json") in
 *  the same Drive folder as its per-student set PDFs (Assignments column
 *  `Answer Key` = its file ID, found when the folder is pasted). The key holds,
 *  for every set, the items in order; each item has one or more fields
 *  { l: label, u: unit, k: num | ang | cx | pf | ch, v: value, ... }.
 *  An item counts only when EVERY field is right (no partial credit):
 *    num  within 1% (or the field's own absolute tolerance `at`)
 *    ang  within 1°
 *    cx   magnitude within 1% and angle within 1° (polar or rectangular input)
 *    pf   value within 1% and the right lagging / leading (any, near unity)
 *    ch   the same choice
 *  Score = items right × points (100 ÷ items), minus the late deduction.
 *
 *  Students type their final answers in the portal (tab `Answers`, one row
 *  per save, the latest counts, no lock). Values never leave the server;
 *  students see ✓ / ✗ per item only after their answers were graded, and
 *  graded answers can't be changed. Grading runs when the admin opens the
 *  submissions of a problem set after the due time (new answers only) or
 *  presses "✓ Grade typed answers"; it writes to the gradebook through
 *  saveScores_. Students with no typed answers are left untouched.
 * ============================================================================
 */

var AUTO = { TAB: 'Answers', TOL: 0.01, ANG_TOL: 1, MAX_LEN: 80 };
SCHEMA[AUTO.TAB] = [
  'Answer ID', 'Assignment ID', 'Section ID', 'Student ID', 'Set No', 'Answers',
  'Saved At', 'Late', 'Correct', 'Score', 'Graded At', 'Marks'
];

/* ------------------------------ parsing --------------------------------- */

/** "1,234.5", "1.2e3", "1.2 × 10^3", "−36.87°", "12.5 kW" → number (or NaN). */
function ansNumber_(s) {
  var t = String(s === null || s === undefined ? '' : s)
    .replace(/[−–—]/g, '-').replace(/\s+/g, '')
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/[x×*]10\^?\(?([+-]?\d+)\)?/i, 'e$1');
  var m = t.match(/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i);
  return m ? Number(m[0]) : NaN;
}

/** Polar (12.5∠−36.87, 12.5<-36.87, 12.5@-36.87) or rectangular (10-j7.5, 10-7.5j, -j4) → [re, im]. */
function ansComplex_(s) {
  var t = String(s === null || s === undefined ? '' : s)
    .replace(/[−–—]/g, '-').replace(/\s+/g, '')
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/[°º]|deg/gi, '')
    .replace(/[x×*]10\^?\(?([+-]?\d+)\)?/gi, 'e$1').replace(/[ΩVAWS]+$/, '');
  if (!t) return null;
  var p = t.split(/∠|<|@|\/_|cis/i);
  if (p.length === 2) {
    var m = ansNumber_(p[0]), a = ansNumber_(p[1]);
    if (isNaN(m) || isNaN(a)) return null;
    return [m * Math.cos(a * Math.PI / 180), m * Math.sin(a * Math.PI / 180)];
  }
  var num = '(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?';
  var re = new RegExp('^([+-]?' + num + ')?(?:([+-])?[ji](' + num + ')?|([+-]' + num + ')?[ji])?$', 'i');
  var r = t.match(re);
  if (!r || !r[0]) return null;
  var real = r[1] !== undefined ? Number(r[1]) : 0, imag = 0;
  if (/[ji]/i.test(t)) {
    if (r[4] !== undefined) imag = Number(r[4]);
    else imag = (r[2] === '-' ? -1 : 1) * (r[3] !== undefined ? Number(r[3]) : 1);
    if (r[1] === undefined && r[2] === undefined && r[3] === undefined && r[4] === undefined) imag = 1;
  }
  return [real, imag];
}

function angDiff_(a, b) {
  var d = Math.abs(((a - b) % 360 + 540) % 360 - 180);
  return d;
}

/** Is the typed text right for one key field? */
function fieldRight_(f, typed) {
  var s = str_(typed);
  if (!s) return false;
  var k = f.k || 'num';
  if (k === 'ch') return s.toLowerCase() === str_(f.v).toLowerCase();
  if (k === 'ang') {
    var a = ansNumber_(s.replace(/[°º]|deg/gi, ''));
    return !isNaN(a) && angDiff_(a, f.v) <= AUTO.ANG_TOL;
  }
  if (k === 'pf') {
    var v = ansNumber_(s);
    if (isNaN(v) || Math.abs(v - f.v) > AUTO.TOL * Math.abs(f.v)) return false;
    if (f.v >= 0.995 || f.s === 'unity') return true;
    var lag = /lag/i.test(s), lead = /lead/i.test(s);
    return f.s === 'lagging' ? lag && !lead : lead && !lag;
  }
  if (k === 'cx') {
    var z = ansComplex_(s);
    if (!z) return false;
    var kr = f.v[0], ki = f.v[1], km = Math.sqrt(kr * kr + ki * ki), zm = Math.sqrt(z[0] * z[0] + z[1] * z[1]);
    if (km < 1e-12) return zm < 1e-9;
    if (Math.abs(zm - km) > AUTO.TOL * km) return false;
    return angDiff_(Math.atan2(z[1], z[0]) * 180 / Math.PI, Math.atan2(ki, kr) * 180 / Math.PI) <= AUTO.ANG_TOL;
  }
  var x = ansNumber_(s);
  if (isNaN(x)) return false;
  var tol = Math.max(AUTO.TOL * Math.abs(f.v), f.at || 0, 1e-12);
  return Math.abs(x - f.v) <= tol;
}

/** marks (true/false per item) for typed answers [[field texts…]…] against a set's items. */
function markAnswers_(items, typed) {
  return items.map(function (it, i) {
    var row = (typed || [])[i] || [];
    return it.f.every(function (f, j) { return fieldRight_(f, row[j]); });
  });
}

/* ------------------------------- the key -------------------------------- */

/** The key file in a set folder (answer-key.json), or ''. */
function answerKeyInFolder_(ref) {
  var m = str_(ref).match(/[-\w]{25,}/);
  if (!m) return '';
  var it = DriveApp.getFolderById(m[0]).getFilesByName('answer-key.json');
  while (it.hasNext()) { var f = it.next(); if (!f.isTrashed()) return f.getId(); }
  return '';
}

/** { items, points, title, sets } of a key file (whole file; admin grading). */
function answerKeyFile_(fileId) {
  var k = JSON.parse(DriveApp.getFileById(fileId).getBlob().getDataAsString('UTF-8'));
  if (!k || !k.sets || !k.sets.length) throw new Error('The answer key file is empty.');
  return k;
}

/** One set's items (cached 6 h per file + set; small). */
function answerKeySet_(fileId, setNo) {
  var cache = CacheService.getScriptCache(), ck = 'akey:' + fileId + ':' + setNo;
  var hit = cache.get(ck);
  if (hit) return JSON.parse(hit);
  var k = answerKeyFile_(fileId);
  var items = k.sets[setNo - 1];
  if (!items) throw new Error('The answer key has no Set ' + setNo + '.');
  var out = { items: items, points: Number(k.points) || 100 / items.length, title: k.title || '' };
  try { cache.put(ck, JSON.stringify(out), 21600); } catch (e) { /* too big: read again next time */ }
  return out;
}

/** What a student may see of an item: labels, units, kinds, choices — never values. */
function answerFormItems_(items) {
  return items.map(function (it) {
    return it.f.map(function (f) {
      var o = { l: f.l, u: f.u || '', k: f.k || 'num' };
      if (f.k === 'ch') o.o = f.o || [];
      return o;
    });
  });
}

/* ------------------------------ answers tab ------------------------------ */

/** Latest Answers row per student (lower-cased ID) for one assignment. */
function latestAnswers_(assignmentId) {
  var out = {}, all = {};
  readTable_(tab_(AUTO.TAB)).rows.forEach(function (r) {
    if (str_(r['Assignment ID']) !== str_(assignmentId)) return;
    var k = str_(r['Student ID']).toLowerCase(), prev = out[k];
    r._ms = stampMs_(r['Saved At']) || 0;
    (all[k] = all[k] || []).push(r);
    if (!prev || r._ms >= prev._ms) out[k] = r;
  });
  // owner, 2026-12-16: saving the SAME answers again later doesn't make them
  // late — the time that counts is the first save of these exact answers.
  Object.keys(out).forEach(function (k) {
    var r = out[k], same = str_(r['Answers']);
    r._since = r._ms;
    all[k].forEach(function (x) { if (str_(x['Answers']) === same && x._ms < r._since) r._since = x._ms; });
  });
  return out;
}

function answersJson_(r) {
  try { var v = JSON.parse(str_(r['Answers']) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}

function answersOut_(r, a) {
  if (!r) return null;
  var graded = !!str_(r['Graded At']);
  var marks = null;
  if (graded) { try { marks = JSON.parse(str_(r['Marks']) || 'null'); } catch (e) { marks = null; } }
  var stamp = r['Saved At'] instanceof Date
    ? Utilities.formatDate(r['Saved At'], APP.TIMEZONE, 'yyyy-MM-dd HH:mm:ss') : str_(r['Saved At']);
  var since = r._since || stampMs_(r['Saved At']);
  var minutes = a ? minutesLate_(dateTimeMs_(a.dueAt), since) : 0;
  return {
    savedAt: stamp, late: a ? minutes > 0 : bool_(r['Late']),
    minutesLate: minutes,
    graded: graded, correct: graded ? Number(r['Correct']) || 0 : null,
    score: graded && str_(r['Score']) !== '' ? Number(r['Score']) : null, marks: marks,
    filled: answersJson_(r).filter(function (x) { return (x || []).some(function (v) { return str_(v); }); }).length
  };
}

/** The set number the student was given (assigns one, like "Get my problem set"). */
function ensureSetNo_(a, sectionId, studentId) {
  var me = str_(studentId).toLowerCase();
  var setNo = setNumbers_(a.id)[me];
  if (setNo) return setNo;
  return withLock_(function () {
    var have = setNumbers_(a.id);
    if (have[me]) return have[me];
    var used = {};
    for (var k in have) used[have[k]] = (used[have[k]] || 0) + 1;
    var best = 1;
    for (var n = 1; n <= a.sets.length; n++) if ((used[n] || 0) < (used[best] || 0)) best = n;
    appendObject_(tab_(SUBMIT.SETS_TAB), {
      'Assignment ID': a.id, 'Section ID': str_(sectionId), 'Student ID': studentId,
      'Set No': best, 'Assigned At': nowStamp_()
    });
    return best;
  });
}

/* ------------------------------- students -------------------------------- */

/** p: { sectionId, assignmentId } → the answer form (labels only) + what was saved. */
function studentAnswerForm_(session, p) {
  var sid = str_(p.sectionId);
  if (!studentEnrolled_(sid, session.id)) throw new Error('You are not enrolled in this class.');
  var a = assignmentById_(sid, p.assignmentId);
  if (!a.open) throw new Error('This problem set is not available.');
  if (!a.answerKey) throw new Error('This problem set does not take typed answers.');
  var r = latestAnswers_(a.id)[str_(session.id).toLowerCase()];
  if (!r) requireAssignmentGate_(a, sid, session.id);
  var setNo = a.sets.length ? ensureSetNo_(a, sid, session.id) : 1;
  var key = answerKeySet_(a.answerKey, setNo);
  var dueMs = dateTimeMs_(a.dueAt), now = new Date().getTime();
  var pastDue = dueMs !== null && now > dueMs;
  var mine = answersOut_(r, a);
  // after grading: the correct values of the items the student got wrong (owner, 2026-12-16)
  var keys = null;
  if (mine && mine.graded && mine.marks) {
    keys = key.items.map(function (it, i) { return mine.marks[i] ? null : it.f.map(answerKeyText_); });
  }
  return {
    assignmentId: a.id, title: a.title, setNo: setNo, dueAt: a.dueAt, pastDue: pastDue, keys: keys,
    allowLate: a.allowLate, latePenalty: a.allowLate ? a.latePenalty : 0,
    points: key.points, items: answerFormItems_(key.items),
    answers: r ? answersJson_(r) : null, saved: mine,
    canSave: !(mine && mine.graded) && (!pastDue || a.allowLate)
  };
}

/** p: { sectionId, assignmentId, answers: [[text…]…] }. Appends a row (no lock). */
function studentAnswerSave_(session, p) {
  var sid = str_(p.sectionId);
  if (!studentEnrolled_(sid, session.id)) throw new Error('You are not enrolled in this class.');
  var a = assignmentById_(sid, p.assignmentId);
  if (!a.open) throw new Error('This problem set is closed.');
  requireAssignmentGate_(a, sid, session.id);
  if (!a.answerKey) throw new Error('This problem set does not take typed answers.');
  var now = new Date().getTime(), dueMs = dateTimeMs_(a.dueAt);
  var late = dueMs !== null && now > dueMs;
  if (late && !a.allowLate) throw new Error('The due time has passed. Late answers are not accepted for this problem set.');
  var prev = latestAnswers_(a.id)[str_(session.id).toLowerCase()];
  if (prev && str_(prev['Graded At'])) throw new Error('Your answers were already graded, so they can no longer be changed.');
  var setNo = a.sets.length ? ensureSetNo_(a, sid, session.id) : 1;
  var key = answerKeySet_(a.answerKey, setNo);
  var clean = key.items.map(function (it, i) {
    var row = (p.answers || [])[i] || [];
    return it.f.map(function (f, j) { return str_(row[j]).slice(0, AUTO.MAX_LEN); });
  });
  var stamp = nowStamp_();
  appendObject_(tab_(AUTO.TAB), {
    'Answer ID': uid_('ANS'), 'Assignment ID': a.id, 'Section ID': sid, 'Student ID': session.id,
    'Set No': setNo, 'Answers': JSON.stringify(clean), 'Saved At': stamp, 'Late': late ? 'TRUE' : 'FALSE',
    'Correct': '', 'Score': '', 'Graded At': '', 'Marks': ''
  });
  var minutes = late ? minutesLate_(dueMs, stampMs_(stamp)) : 0;
  var filled = clean.filter(function (x) { return x.some(function (v) { return v; }); }).length;
  return { savedAt: stamp, late: late, minutesLate: minutes, deduction: round_(a.latePenalty * minutes, 2),
    filled: filled, items: clean.length };
}

/* -------------------------------- grading -------------------------------- */

/** How many latest answer rows are not graded yet (0 when no key). */
function ungradedAnswers_(a) {
  if (!a.answerKey) return 0;
  var latest = latestAnswers_(a.id), n = 0;
  for (var k in latest) if (!str_(latest[k]['Graded At'])) n++;
  return n;
}

/**
 * Grade every student's latest typed answers. `onlyNew` skips rows already
 * graded. The late deduction counts from the later of the answers and the PDF.
 */
function gradeTypedAnswers_(session, sectionId, assignmentId, onlyNew) {
  var a = assignmentById_(sectionId, assignmentId);
  if (!a.answerKey) throw new Error('This problem set has no answer key.');
  if (!a.assessmentId) throw new Error('This problem set has no gradebook column.');
  var key = answerKeyFile_(a.answerKey);
  var points = Number(key.points) || 100 / key.sets[0].length;
  var latest = latestAnswers_(a.id), pdfs = latestSubmissions_(a.id), sets = setNumbers_(a.id);
  var dueMs = dateTimeMs_(a.dueAt);
  var changes = [], rows = [], stamp = nowStamp_();
  Object.keys(latest).forEach(function (k) {
    var r = latest[k];
    if (onlyNew && str_(r['Graded At'])) return;
    var setNo = Number(r['Set No']) || sets[k] || 1;
    var items = key.sets[setNo - 1];
    if (!items) return;
    var marks = markAnswers_(items, answersJson_(r));
    var correct = marks.filter(function (x) { return x; }).length;
    var raw = round_(correct * points, 2);
    var when = r._since || stampMs_(r['Saved At']), pdf = pdfs[k];
    if (pdf && stampMs_(pdf['Submitted At']) > when) when = stampMs_(pdf['Submitted At']);
    var off = a.latePenalty ? round_(a.latePenalty * minutesLate_(dueMs, when), 2) : 0;
    var score = Math.max(0, round_(raw - off, 2));
    changes.push({ studentId: str_(r['Student ID']), assessmentId: a.assessmentId, value: String(score) });
    rows.push({ row: r._row, correct: correct, score: score, marks: marks });
  });
  if (!changes.length) return { graded: 0, saved: 0, problems: [] };
  var res = saveScores_(session, sectionId, changes);
  withLock_(function () {
    var sh = tab_(AUTO.TAB);
    rows.forEach(function (x) {
      updateObject_(sh, x.row, { 'Correct': x.correct, 'Score': x.score, 'Graded At': stamp,
        'Marks': JSON.stringify(x.marks.map(function (m) { return m ? 1 : 0; })) });
    });
  });
  logAction_(session.id, session.role, 'ANSWERS_GRADE', sectionId, { id: a.id, students: rows.length });
  return { graded: rows.length, saved: res.saved, problems: res.problems || [] };
}

/** Admin: one student's typed answers next to the key (for checking a PDF). */
function adminAnswerDetail_(session, sectionId, assignmentId, studentId) {
  var a = assignmentById_(sectionId, assignmentId);
  if (!a.answerKey) throw new Error('This problem set has no answer key.');
  var r = latestAnswers_(a.id)[str_(studentId).toLowerCase()];
  if (!r) throw new Error('No typed answers from this student.');
  var setNo = Number(r['Set No']) || setNumbers_(a.id)[str_(studentId).toLowerCase()] || 1;
  var key = answerKeySet_(a.answerKey, setNo);
  var typed = answersJson_(r), marks = markAnswers_(key.items, typed);
  return {
    setNo: setNo, saved: answersOut_(r, a), points: key.points,
    items: key.items.map(function (it, i) {
      return { right: marks[i], fields: it.f.map(function (f, j) {
        return { l: f.l, u: f.u || '', k: f.k, typed: str_((typed[i] || [])[j]), key: answerKeyText_(f) };
      }) };
    })
  };
}

/** The key value as text (admin; students see it for their wrong items after grading). */
function answerKeyText_(f) {
  function g4(x) { return Number(x).toPrecision(4).replace(/(\.\d*?)0+(e|$)/, '$1$2').replace(/\.(e|$)/, '$1'); }
  if (f.k === 'cx') {
    var m = Math.sqrt(f.v[0] * f.v[0] + f.v[1] * f.v[1]), d = Math.atan2(f.v[1], f.v[0]) * 180 / Math.PI;
    return g4(m) + '∠' + d.toFixed(2) + '°';
  }
  if (f.k === 'ang') return Number(f.v).toFixed(2) + '°';
  if (f.k === 'pf') return g4(f.v) + (f.s && f.s !== 'unity' ? ' ' + f.s : '');
  if (f.k === 'ch') return str_(f.v);
  return g4(f.v);
}
