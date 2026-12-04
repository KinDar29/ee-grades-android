/**
 * ============================================================================
 *  Learn.js  ·  Learning space (units → topics) and the admin's student preview
 * ============================================================================
 *  LEARNING SPACE
 *  Each subject has an outline in the master tab "Lessons": one row per topic,
 *  grouped into units (Unit No + Unit Title). The student class page lists the
 *  units as collapsible rows; a unit opens its own page with its topics, and a
 *  topic opens a page with its Lectures, Activities and Exercises.
 *  The outline is per SUBJECT (every section of EE124 shares it). Content per
 *  topic comes in a later step; for now each topic's three groups are empty.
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

var LEARN = { TAB: 'Lessons' };

SCHEMA[LEARN.TAB] = [
  'Lesson ID', 'Subject ID', 'Unit No', 'Unit Title', 'Topic No', 'Topic Title',
  'Kind', 'Order', 'Visible'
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
  var units = {}, order = [];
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
      // filled in a later step: lectures, activities, exercises posted per topic
      lectures: [], activities: [], exercises: []
    });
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
