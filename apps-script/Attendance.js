/**
 * ============================================================================
 *  Attendance.js  ·  Class attendance by a code shown in the room
 * ============================================================================
 *  Tracking only: attendance has NO bearing on grades (owner's rule).
 *
 *  The instructor starts check-in for a class meeting (a slot from the class
 *  schedule or any other time). The portal then shows a 4-digit code that
 *  changes every 15 minutes; a code works for its own 15 minutes plus a short
 *  grace for the request in flight. Students type it on their class page.
 *  Each check-in records the date and time; it is LATE when it is more than
 *  15 minutes after the meeting's start — or, when check-in was started after
 *  the start, more than 15 minutes after check-in was started. A student with no check-in for a
 *  meeting that has ended (or was closed) is ABSENT.
 *
 *  Codes: HMAC-SHA256(session secret, window number), first 4 bytes mod 10000.
 *  The admin page works the code out itself from the secret (only admins ever
 *  get it); the server checks it the same way.
 *
 *  Tabs (master): AttendanceSchedule (Section ID, Day Mon..Sun, Start, End —
 *  data, edit freely), AttendanceSessions (one row per meeting opened),
 *  Attendance (one row per check-in, appended without the lock; the first
 *  row per student + session counts).
 * ============================================================================
 */
var ATT = {
  SCHED: 'AttendanceSchedule',
  SESS: 'AttendanceSessions',
  LOG: 'Attendance',
  LATE_MIN: 15,          // late = more than this many minutes after the start
  WINDOW_S: 900,         // each code lasts 15 minutes (owner's choice, 2026-12-09)
  GRACE_S: 20,           // the previous code still works this long after it changes
  EARLY_MIN: 30,         // check-in can open this long before the start
  MAX_WRONG: 5           // wrong codes per student per meeting
};
SCHEMA[ATT.SCHED] = ['Section ID', 'Day', 'Start', 'End'];
SCHEMA[ATT.SESS] = ['Session ID', 'Section ID', 'Date', 'Start', 'End', 'Secret', 'Opened At', 'Opened By', 'Closed At'];
SCHEMA[ATT.LOG] = ['Session ID', 'Section ID', 'Student ID', 'Checked In At', 'Minutes After Start', 'Status', 'Via'];

var ATT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/* ------------------------------- helpers -------------------------------- */

function attDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, APP.TIMEZONE, 'yyyy-MM-dd');
  var m = str_(v).replace(/^'/, '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
}
function attTime_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, APP.TIMEZONE, 'HH:mm');
  var m = str_(v).replace(/^'/, '').match(/^(\d{1,2}):(\d{2})/);
  return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '';
}
function attMs_(date, time) {
  return Utilities.parseDate(date + ' ' + time, APP.TIMEZONE, 'yyyy-MM-dd HH:mm').getTime();
}
function attNow_() { return new Date().getTime(); }
function attToday_() { return Utilities.formatDate(new Date(attNow_()), APP.TIMEZONE, 'yyyy-MM-dd'); }
function attDayOf_(date) { return ATT_DAYS[new Date(attMs_(date, '12:00')).getUTCDay()]; }

/** 4-digit code of `secret` for window number `w`. */
function attCode_(secret, w) {
  var sig = Utilities.computeHmacSha256Signature(String(w), String(secret));
  var n = (((sig[0] & 255) << 24) | ((sig[1] & 255) << 16) | ((sig[2] & 255) << 8) | (sig[3] & 255)) >>> 0;
  return ('000' + (n % 10000)).slice(-4);
}
/** True when `code` is the code now, or the one before it within the grace. */
function attCodeOk_(secret, code, nowMs) {
  var w = Math.floor(nowMs / (ATT.WINDOW_S * 1000));
  if (attCode_(secret, w) === code) return true;
  return nowMs - w * ATT.WINDOW_S * 1000 < ATT.GRACE_S * 1000 && attCode_(secret, w - 1) === code;
}

function attSchedule_(sectionId) {
  var sid = str_(sectionId);
  var order = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return readTable_(tab_(ATT.SCHED)).rows.filter(function (r) { return str_(r['Section ID']) === sid; })
    .map(function (r) {
      var d = str_(r['Day']).slice(0, 3);
      d = d.charAt(0).toUpperCase() + d.slice(1).toLowerCase();
      return { day: d, start: attTime_(r['Start']), end: attTime_(r['End']) };
    })
    .filter(function (s) { return order[s.day] && s.start && s.end; })
    .sort(function (a, b) { return order[a.day] - order[b.day] || (a.start < b.start ? -1 : 1); });
}

function attSessionRows_(sectionId) {
  var sid = str_(sectionId);
  return readTable_(tab_(ATT.SESS)).rows.filter(function (r) { return !sectionId || str_(r['Section ID']) === sid; });
}
function attSessionOut_(r, nowMs) {
  var date = attDate_(r['Date']), start = attTime_(r['Start']), end = attTime_(r['End']);
  var startMs = attMs_(date, start), endMs = attMs_(date, end);
  var opened = stampMs_(r['Opened At']);
  var lateFrom = Math.max(startMs, opened || startMs);
  var closed = !!str_(r['Closed At']) || nowMs > endMs;
  return {
    id: str_(r['Session ID']), sectionId: str_(r['Section ID']), date: date, day: attDayOf_(date),
    start: start, end: end, startMs: startMs, endMs: endMs, lateFromMs: lateFrom,
    open: !closed && nowMs >= startMs - ATT.EARLY_MIN * 60000,
    closed: closed, closedEarly: !!str_(r['Closed At'])
  };
}
function attLogRows_(sectionId) {
  var sid = str_(sectionId);
  return readTable_(tab_(ATT.LOG)).rows.filter(function (r) { return str_(r['Section ID']) === sid; });
}
/** First check-in per session + student: { sessionId: { studentIdLower: row } }. */
function attFirst_(rows) {
  var m = {};
  rows.forEach(function (r) {
    var s = str_(r['Session ID']), k = str_(r['Student ID']).toLowerCase();
    m[s] = m[s] || {};
    if (!m[s][k]) m[s][k] = r;
  });
  return m;
}
function attCheckOut_(r) {
  if (!r) return null;
  var at = r['Checked In At'];
  at = at instanceof Date ? Utilities.formatDate(at, APP.TIMEZONE, 'yyyy-MM-dd HH:mm:ss') : str_(at).replace(/^'/, '');
  return { at: at, minutes: num_(r['Minutes After Start']) || 0, late: str_(r['Status']) === 'LATE' };
}
function attStatus_(s, row) {
  if (row) return str_(row['Status']) === 'LATE' ? 'LATE' : 'PRESENT';
  return s.closed ? 'ABSENT' : 'PENDING';
}

/* -------------------------------- admin --------------------------------- */

function adminAttendance_(session, sectionId) {
  var sec = getSectionRecord_(sectionId), now = attNow_(), today = attToday_();
  var sched = attSchedule_(sectionId);
  var sessions = attSessionRows_(sectionId).map(function (r) { return attSessionOut_(r, now); })
    .sort(function (a, b) { return a.startMs - b.startMs; });
  var first = attFirst_(attLogRows_(sectionId));
  var names = {};
  readTable_(tab_(TAB.STUDENTS)).rows.forEach(function (r) {
    names[str_(r['Student ID']).toLowerCase()] = { id: str_(r['Student ID']), last: str_(r['Last Name']), first: str_(r['First Name']) };
  });
  var ids = readTable_(tab_(TAB.ENROLLMENTS)).rows.filter(function (r) { return str_(r['Section ID']) === str_(sectionId); })
    .map(function (r) { return str_(r['Student ID']).toLowerCase(); });
  var students = ids.map(function (k) {
    var n = names[k] || { id: k, last: k, first: '' };
    var t = { present: 0, late: 0, absent: 0 }, marks = {};
    sessions.forEach(function (s) {
      var row = (first[s.id] || {})[k], st = attStatus_(s, row);
      if (st === 'PRESENT') t.present++; else if (st === 'LATE') t.late++; else if (st === 'ABSENT') t.absent++;
      var c = attCheckOut_(row);
      marks[s.id] = { status: st, at: c ? c.at : '', minutes: c ? c.minutes : 0 };
    });
    return { id: n.id, lastName: n.last, firstName: n.first, totals: t, marks: marks };
  }).sort(function (a, b) { return (a.lastName + a.firstName).toLowerCase() < (b.lastName + b.firstName).toLowerCase() ? -1 : 1; });
  var todayDay = attDayOf_(today);
  var todaySlots = sched.filter(function (s) { return s.day === todayDay; }).map(function (s) {
    var hit = sessions.filter(function (x) { return x.date === today && x.start === s.start; })[0];
    return { start: s.start, end: s.end, sessionId: hit ? hit.id : '', open: hit ? hit.open : false,
      closed: hit ? hit.closed : now > attMs_(today, s.end), ended: now > attMs_(today, s.end) };
  });
  var openNow = sessions.filter(function (s) { return s.open; }).map(function (s) { return s.id; });
  return {
    section: { id: sec.id, name: sec.name, subjectCode: sec.subjectCode },
    schedule: sched, today: today, todayDay: todayDay, todaySlots: todaySlots,
    sessions: sessions, students: students, openIds: openNow,
    lateMinutes: ATT.LATE_MIN, windowSeconds: ATT.WINDOW_S, serverNow: now
  };
}

/** Starts check-in (or shows it again) for one meeting; returns the secret. */
function adminAttendanceOpen_(session, p) {
  var sid = str_(p.sectionId);
  getSectionRecord_(sid);
  var date = attDate_(p.date || attToday_()), start = attTime_(p.start), end = attTime_(p.end);
  if (!date || !start || !end) throw new Error('Choose the date, start and end time.');
  if (attMs_(date, end) <= attMs_(date, start)) throw new Error('The end time must be after the start time.');
  var now = attNow_();
  if (now > attMs_(date, end)) throw new Error('That meeting has already ended (' + end + ').');
  return withLock_(function () {
    var sh = tab_(ATT.SESS);
    var hit = readTable_(sh).rows.filter(function (r) {
      return str_(r['Section ID']) === sid && attDate_(r['Date']) === date && attTime_(r['Start']) === start;
    })[0];
    if (hit) {
      if (str_(hit['Closed At'])) updateObject_(sh, hit._row, { 'Closed At': '' });
      hit['Closed At'] = '';
    } else {
      hit = {
        'Session ID': uid_('ATT'), 'Section ID': sid, 'Date': "'" + date, 'Start': "'" + start, 'End': "'" + end,
        'Secret': Utilities.getUuid().replace(/-/g, ''), 'Opened At': "'" + nowStamp_(), 'Opened By': session.id, 'Closed At': ''
      };
      appendObject_(sh, hit);
      hit['Date'] = date; hit['Start'] = start; hit['End'] = end;
      logAction_(session.id, 'admin', 'ATTENDANCE_OPEN', sid, date + ' ' + start + '-' + end);
    }
    return { session: attSessionOut_(hit, now), secret: str_(hit['Secret']), windowSeconds: ATT.WINDOW_S, lateMinutes: ATT.LATE_MIN, serverNow: attNow_() };
  });
}

function adminAttendanceClose_(session, p) {
  return withLock_(function () {
    var sh = tab_(ATT.SESS);
    var hit = readTable_(sh).rows.filter(function (r) { return str_(r['Session ID']) === str_(p.sessionId); })[0];
    if (!hit) throw new Error('That meeting could not be found.');
    if (!str_(hit['Closed At'])) updateObject_(sh, hit._row, { 'Closed At': nowStamp_() });
    logAction_(session.id, 'admin', 'ATTENDANCE_CLOSE', str_(hit['Section ID']), str_(p.sessionId));
    return { closed: true };
  });
}

/** Who has checked in so far (for the code screen). */
function adminAttendanceLive_(session, p) {
  var hit = attSessionRows_('').filter(function (r) { return str_(r['Session ID']) === str_(p.sessionId); })[0];
  if (!hit) throw new Error('That meeting could not be found.');
  var s = attSessionOut_(hit, attNow_());
  var first = attFirst_(attLogRows_(s.sectionId))[s.id] || {};
  var enrolled = readTable_(tab_(TAB.ENROLLMENTS)).rows.filter(function (r) { return str_(r['Section ID']) === s.sectionId; }).length;
  var names = {};
  readTable_(tab_(TAB.STUDENTS)).rows.forEach(function (r) { names[str_(r['Student ID']).toLowerCase()] = str_(r['Last Name']) + ', ' + str_(r['First Name']); });
  var list = Object.keys(first).map(function (k) {
    var c = attCheckOut_(first[k]);
    return { name: names[k] || k, at: c.at, late: c.late, minutes: c.minutes };
  }).sort(function (a, b) { return a.at < b.at ? -1 : 1; });
  return { session: s, enrolled: enrolled, checkedIn: list, serverNow: attNow_() };
}

/* ------------------------------- student -------------------------------- */

function attEnrolled_(session, sectionId) {
  var me = String(session.id).toLowerCase(), sid = str_(sectionId);
  if (!enrollmentsForStudent_(me).some(function (en) { return en.sectionId === sid; })) throw new Error('You are not enrolled in this class.');
  return me;
}

function studentAttendance_(session, sectionId) {
  var me = attEnrolled_(session, sectionId), now = attNow_();
  var sessions = attSessionRows_(sectionId).map(function (r) { return attSessionOut_(r, now); })
    .sort(function (a, b) { return a.startMs - b.startMs; });
  var first = attFirst_(attLogRows_(sectionId).filter(function (r) { return str_(r['Student ID']).toLowerCase() === me; }));
  var t = { present: 0, late: 0, absent: 0 };
  var history = sessions.map(function (s) {
    var row = (first[s.id] || {})[me], st = attStatus_(s, row), c = attCheckOut_(row);
    if (st === 'PRESENT') t.present++; else if (st === 'LATE') t.late++; else if (st === 'ABSENT') t.absent++;
    return { sessionId: s.id, date: s.date, day: s.day, start: s.start, end: s.end, status: st, at: c ? c.at : '', minutes: c ? c.minutes : 0, open: s.open };
  });
  var open = history.filter(function (h) { return h.open; }).pop() || null;
  return { open: open, history: history.reverse(), totals: t, lateMinutes: ATT.LATE_MIN, schedule: attSchedule_(sectionId) };
}

function studentAttendanceCheckIn_(session, p) {
  var me = attEnrolled_(session, p.sectionId), now = attNow_();
  var code = str_(p.code).replace(/\D/g, '');
  if (code.length !== 4) throw new Error('Type the 4-digit code shown in class.');
  var hit = attSessionRows_(p.sectionId).filter(function (r) { return str_(r['Session ID']) === str_(p.sessionId); })[0];
  if (!hit) throw new Error('That class meeting could not be found.');
  var s = attSessionOut_(hit, now);
  if (!s.open) throw new Error(s.closed ? 'Check-in for this meeting is closed.' : 'Check-in has not started yet.');
  var mine = attLogRows_(p.sectionId).filter(function (r) { return str_(r['Session ID']) === s.id && str_(r['Student ID']).toLowerCase() === me; })[0];
  if (mine) return { already: true, checkIn: attCheckOut_(mine) };
  var cache = CacheService.getScriptCache(), key = 'attw:' + s.id + ':' + me;
  var wrong = Number(cache.get(key) || 0);
  if (wrong >= ATT.MAX_WRONG) throw new Error('Too many wrong codes for this meeting. Ask your instructor.');
  if (!attCodeOk_(str_(hit['Secret']), code, now)) {
    cache.put(key, String(wrong + 1), 6 * 3600);
    throw new Error('That code is not right (or it has changed). Type the code on the screen now. ' +
      (ATT.MAX_WRONG - wrong - 1) + ' tr' + (ATT.MAX_WRONG - wrong - 1 === 1 ? 'y' : 'ies') + ' left.');
  }
  var minutes = Math.max(0, Math.floor((now - s.startMs) / 60000));
  var late = now - s.lateFromMs > ATT.LATE_MIN * 60000;
  var stamp = Utilities.formatDate(new Date(now), APP.TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  appendObject_(tab_(ATT.LOG), {
    'Session ID': s.id, 'Section ID': s.sectionId, 'Student ID': me, 'Checked In At': "'" + stamp,
    'Minutes After Start': minutes, 'Status': late ? 'LATE' : 'ON TIME', 'Via': 'CODE'
  });
  return { already: false, checkIn: { at: stamp, minutes: minutes, late: late } };
}
