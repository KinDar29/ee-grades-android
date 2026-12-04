/**
 * ============================================================================
 *  Learn.js  ·  Learning space (units → topics) and the admin's student preview
 * ============================================================================
 *  LEARNING SPACE
 *  Each subject has an outline in the master tab "Lessons": one row per topic,
 *  grouped into units (Unit No + Unit Title). The student class page lists the
 *  units as collapsible rows; a unit opens its own page with its topics, and a
 *  topic opens a page with its Lectures, Activities and Exercises.
 *  The outline is per SUBJECT (every section of EE124 shares it).
 *
 *  CONTENT: master tab "LessonItems", one row per lecture / activity /
 *  exercise: Item ID · Lesson ID · Type (LECTURE | ACTIVITY | EXERCISE) ·
 *  Title · Summary · File ID · Order · Visible. File ID is a self-contained
 *  HTML file in Drive (root → "Lectures"); the page shows it inside a
 *  sandboxed frame (scripts run, but it can't reach the portal page or the
 *  student's sign-in), so a lecture can have its own figures, equations and
 *  "try new values" buttons.
 *  Type VIDEO: File ID holds a YouTube video ID (11 characters) instead of a
 *  Drive file; the topic page shows it as a "▶" card that turns into an
 *  embedded player (youtube-nocookie) when clicked.
 *
 *  Lessons columns: Lesson ID · Subject ID · Unit No · Unit Title · Topic No ·
 *  Topic Title · Kind (TOPIC | LAB) · Order · Visible (FALSE hides a row).
 *
 *  STUDENT PREVIEW (admin only)
 *  "👁 View as student" shows the student pages for any class as a student
 *  with no scores would see them. Read-only: the browser maps the student
 *  read calls to admin.preview.* and refuses every student write; the server
 *  side never writes anything for a preview (no enrolment, no attempt, no
 *  audit row, no "seen" state), so it has no bearing on grades.
 * ============================================================================
 */

var LEARN = { TAB: 'Lessons', ITEMS: 'LessonItems', CACHE_SEC: 600 };

SCHEMA[LEARN.TAB] = [
  'Lesson ID', 'Subject ID', 'Unit No', 'Unit Title', 'Topic No', 'Topic Title',
  'Kind', 'Order', 'Visible'
];

SCHEMA[LEARN.ITEMS] = [
  'Item ID', 'Lesson ID', 'Type', 'Title', 'Summary', 'File ID', 'Order', 'Visible'
];

/** A stand-in student for the preview: enrolled nowhere, no scores, never saved. */
var PREVIEW_SESSION_ = {
  role: 'student', preview: true, id: '__PREVIEW__',
  row: { 'Student ID': 'PREVIEW', 'First Name': 'Preview', 'Last Name': 'Student' }
};

var ROMAN_ = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];

/* ------------------------------- outline -------------------------------- */

/** Units with their topics for a subject, in order. */
function learnOutline_(subjectId) {
  var sh = master_().getSheetByName(LEARN.TAB);
  if (!sh) return [];
  var units = {}, order = [], byLesson = {};
  readTable_(sh).rows.forEach(function (r) {
    if (str_(r['Subject ID']) !== str_(subjectId)) return;
    if (str_(r['Visible']) && !bool_(r['Visible'])) return;
    var no = Number(r['Unit No']) || 0;
    if (!units[no]) {
      units[no] = { no: no, roman: ROMAN_[no] || String(no), title: str_(r['Unit Title']), topics: [] };
      order.push(no);
    }
    units[no].topics.push({
      id: str_(r['Lesson ID']), no: str_(r['Topic No']), title: str_(r['Topic Title']),
      kind: str_(r['Kind']).toUpperCase() || 'TOPIC', order: Number(r['Order']) || 0,
      lectures: [], activities: [], exercises: [], videos: []
    });
    byLesson[str_(r['Lesson ID'])] = units[no].topics[units[no].topics.length - 1];
  });
  learnItemRows_().forEach(function (it) {
    var t = byLesson[it.lessonId];
    if (!t) return;
    if (it.type === 'VIDEO') {
      if (/^[\w-]{11}$/.test(it.fileId)) t.videos.push({ id: it.id, title: it.title, summary: it.summary, order: it.order, youtube: it.fileId });
      return;
    }
    var list = { LECTURE: t.lectures, ACTIVITY: t.activities, EXERCISE: t.exercises }[it.type];
    if (list) list.push({ id: it.id, title: it.title, summary: it.summary, order: it.order });
  });
  var byOrder = function (a, b) { return a.order - b.order; };
  Object.keys(byLesson).forEach(function (k) {
    byLesson[k].lectures.sort(byOrder); byLesson[k].activities.sort(byOrder); byLesson[k].exercises.sort(byOrder); byLesson[k].videos.sort(byOrder);
  });
  order.sort(function (a, b) { return a - b; });
  return order.map(function (no) {
    var u = units[no];
    u.topics.sort(function (a, b) { return a.order - b.order; });
    return u;
  });
}

/** Outline for the class's subject, with the class header the pages show. */
function learnFor_(sectionId) {
  var sec = getSectionRecord_(sectionId);
  return {
    section: { id: sec.id, name: sec.name, subjectCode: sec.subjectCode, subjectTitle: sec.subjectTitle },
    units: learnOutline_(sec.subjectId)
  };
}

function studentLearn_(session, sectionId) {
  var me = String(session.id).toLowerCase(), sid = str_(sectionId);
  var enrolled = enrollmentsForStudent_(me).some(function (en) { return en.sectionId === sid; });
  if (!enrolled) throw new Error('You are not enrolled in this class.');
  return learnFor_(sid);
}

/* ------------------------------- content -------------------------------- */

/** Visible LessonItems rows (lectures, activities, exercises). */
function learnItemRows_() {
  var sh = master_().getSheetByName(LEARN.ITEMS);
  if (!sh) return [];
  var out = [];
  readTable_(sh).rows.forEach(function (r) {
    if (!str_(r['Item ID']) || (str_(r['Visible']) && !bool_(r['Visible']))) return;
    out.push({
      id: str_(r['Item ID']), lessonId: str_(r['Lesson ID']), type: str_(r['Type']).toUpperCase(),
      title: str_(r['Title']), summary: str_(r['Summary']), fileId: str_(r['File ID']), order: Number(r['Order']) || 0
    });
  });
  return out;
}

/** One lecture / activity / exercise of the class's subject, with its HTML. */
function learnItem_(sectionId, itemId) {
  var sec = getSectionRecord_(sectionId);
  var it = learnItemRows_().filter(function (x) { return x.id === str_(itemId); })[0];
  if (!it || it.type === 'VIDEO') throw new Error('This item is not available.');
  var lessonOk = false;
  learnOutline_(sec.subjectId).forEach(function (u) {
    u.topics.forEach(function (t) { if (t.id === it.lessonId) lessonOk = true; });
  });
  if (!lessonOk) throw new Error('This item is not available.');
  if (!it.fileId) throw new Error('This item has no content yet.');
  var html = learnHtmlCached_(it.fileId);
  return { id: it.id, lessonId: it.lessonId, type: it.type, title: it.title, summary: it.summary, html: html };
}

/**
 * A lecture file's HTML, from CacheService when possible. Pages can be ~500 KB
 * and one cache value holds 100 KB, so the text is stored in pieces of 30 000
 * characters (≤ 90 KB even if every character takes 3 bytes) plus a count.
 */
function learnHtmlCached_(fileId) {
  var cache = CacheService.getScriptCache(), base = 'learnhtml:' + fileId;
  try {
    var n = Number(cache.get(base + ':n')) || 0;
    if (n) {
      var keys = [];
      for (var i = 0; i < n; i++) keys.push(base + ':' + i);
      var got = cache.getAll(keys), parts = [];
      for (var j = 0; j < n; j++) { if (got[keys[j]] == null) { parts = null; break; } parts.push(got[keys[j]]); }
      if (parts) return parts.join('');
    }
  } catch (e) { /* fall through to Drive */ }
  var html = DriveApp.getFileById(fileId).getBlob().getDataAsString('UTF-8');
  try {
    var size = 30000, put = {}, count = Math.ceil(html.length / size) || 1;
    for (var k = 0; k < count; k++) put[base + ':' + k] = html.substr(k * size, size);
    if (count <= 40) {
      cache.putAll(put, LEARN.CACHE_SEC);
      cache.put(base + ':n', String(count), LEARN.CACHE_SEC);
    }
  } catch (e) { /* too big for the cache today: read from Drive next time */ }
  return html;
}

function studentLearnItem_(session, sectionId, itemId) {
  var me = String(session.id).toLowerCase(), sid = str_(sectionId);
  var enrolled = enrollmentsForStudent_(me).some(function (en) { return en.sectionId === sid; });
  if (!enrolled) throw new Error('You are not enrolled in this class.');
  return learnItem_(sid, itemId);
}

/* -------------------------------- preview ------------------------------- */

/** The student home page listing every class (not deleted / archived). */
function previewHome_(session) {
  var s = settings_();
  var subjects = indexBy_(listSubjects_(), 'id');
  var semesters = listSemesters_();
  var semById = indexBy_(semesters, 'id');
  var classes = [], used = {};
  readTable_(tab_(TAB.SECTIONS)).rows.forEach(function (r) {
    var status = str_(r['Status']).toLowerCase();
    if (status === 'deleted' || status === 'archived') return;
    var obj = sectionRowToObject_(r, subjects, semById);
    delete obj.spreadsheetId; delete obj.spreadsheetUrl; delete obj.workbookId;
    classes.push(obj);
    used[obj.semesterId] = true;
  });
  classes.sort(function (a, b) { return (a.subjectCode + a.name) > (b.subjectCode + b.name) ? 1 : -1; });
  var mine = semesters.filter(function (sm) { return used[sm.id]; });
  var active = str_(s['ACTIVE_SEMESTER_ID']);
  if (!active || !used[active]) active = mine.length ? mine[0].id : '';
  return {
    preview: true,
    profile: profileOf_('student', PREVIEW_SESSION_.row),
    semesters: mine,
    activeSemesterId: active,
    classes: classes,
    announcement: s['ANNOUNCEMENT'] || '',
    messages: [],
    contactEmail: s['CONTACT_EMAIL'] || '',
    showRunningGrade: bool_(s['SHOW_RUNNING_GRADE']),
    showClassAverage: bool_(s['SHOW_CLASS_AVERAGE']),
    allowPasswordChange: false
  };
}

/** One class page as a student with no scores sees it (read only; nothing written). */
function previewClass_(session, sectionId) {
  var s = settings_();
  var data = readSectionData_(sectionId, true);
  var me = { studentId: PREVIEW_SESSION_.id, lastName: 'Student', firstName: 'Preview', scores: {} };
  var out = studentClassView_(data, me, s, PREVIEW_SESSION_.id);
  out.preview = true;
  return out;
}
