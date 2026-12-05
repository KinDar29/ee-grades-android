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
function learnOutline_(subjectId, includeHidden) {
  var sh = master_().getSheetByName(LEARN.TAB);
  if (!sh) return [];
  var units = {}, order = [], byLesson = {};
  readTable_(sh).rows.forEach(function (r) {
    if (str_(r['Subject ID']) !== str_(subjectId)) return;
    var hidden = !!(str_(r['Visible']) && !bool_(r['Visible']));
    if (hidden && !includeHidden) return;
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
    if (hidden) units[no].topics[units[no].topics.length - 1].hidden = true;
    byLesson[str_(r['Lesson ID'])] = units[no].topics[units[no].topics.length - 1];
  });
  learnItemRows_(includeHidden).forEach(function (it) {
    var t = byLesson[it.lessonId];
    if (!t) return;
    var extra = it.hidden ? { hidden: true } : {};
    if (it.type === 'VIDEO') {
      if (/^[\w-]{11}$/.test(it.fileId)) t.videos.push(Object.assign({ id: it.id, title: it.title, summary: it.summary, order: it.order, youtube: it.fileId }, extra));
      return;
    }
    var list = { LECTURE: t.lectures, ACTIVITY: t.activities, EXERCISE: t.exercises }[it.type];
    if (list) list.push(Object.assign({ id: it.id, title: it.title, summary: it.summary, order: it.order }, extra));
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
function learnFor_(sectionId, includeHidden) {
  var sec = getSectionRecord_(sectionId);
  return {
    section: { id: sec.id, name: sec.name, subjectCode: sec.subjectCode, subjectTitle: sec.subjectTitle, subjectId: sec.subjectId },
    units: learnOutline_(sec.subjectId, includeHidden),
    canEdit: !!includeHidden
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
function learnItemRows_(includeHidden) {
  var sh = master_().getSheetByName(LEARN.ITEMS);
  if (!sh) return [];
  var out = [];
  readTable_(sh).rows.forEach(function (r) {
    if (!str_(r['Item ID'])) return;
    var hidden = !!(str_(r['Visible']) && !bool_(r['Visible']));
    if (hidden && !includeHidden) return;
    out.push({
      id: str_(r['Item ID']), lessonId: str_(r['Lesson ID']), type: str_(r['Type']).toUpperCase(),
      title: str_(r['Title']), summary: str_(r['Summary']), fileId: str_(r['File ID']), order: Number(r['Order']) || 0,
      hidden: hidden, _row: r._row
    });
  });
  return out;
}

/** One lecture / activity / exercise of the class's subject, with its HTML. */
function learnItem_(sectionId, itemId, includeHidden) {
  var sec = getSectionRecord_(sectionId);
  var it = learnItemRows_(includeHidden).filter(function (x) { return x.id === str_(itemId); })[0];
  if (!it || it.type === 'VIDEO') throw new Error('This item is not available.');
  var lessonOk = false;
  learnOutline_(sec.subjectId, includeHidden).forEach(function (u) {
    u.topics.forEach(function (t) { if (t.id === it.lessonId) lessonOk = true; });
  });
  if (!lessonOk) throw new Error('This item is not available.');
  if (!it.fileId) throw new Error('This item has no content yet.');
  var html = learnHtmlCached_(it.fileId);
  return { id: it.id, lessonId: it.lessonId, type: it.type, title: it.title, summary: it.summary, html: html,
    editable: !!includeHidden, regions: includeHidden ? /<!--E:[a-z0-9_-]+-->/.test(html) : undefined, hidden: it.hidden || undefined };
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
/**
 * ============================================================================
 *  LearnAdmin.js  ·  Editing the learning space from the portal (admin only)
 * ============================================================================
 *  Everything here is data: no redeploy is needed for any of it.
 *  - Page text: lecture files mark their editable parts with
 *    <!--E:name--> … <!--/E:name--> (title, goals, theory). "✎ Edit page" in
 *    the admin preview edits those parts in place and sends them back here;
 *    learnAdminSave_ swaps each marked part in the Drive file.
 *  - Page source: "</> Source" loads and saves the whole HTML file.
 *  - Items (LessonItems): rename, summary, order (▲▼), show/hide, delete,
 *    add a YouTube video, upload a new HTML page (lecture or exercise).
 *  - Topics (Lessons): rename, order, show/hide.
 *  Each save clears the page's cached copy (learnHtmlCached_), so students get
 *  the new version on their next open.
 * ============================================================================
 */

function learnItemRowById_(itemId) {
  var sh = tab_(LEARN.ITEMS);
  var r = readTable_(sh).rows.filter(function (x) { return str_(x['Item ID']) === str_(itemId); })[0];
  if (!r) throw new Error('That item no longer exists.');
  return { sheet: sh, row: r };
}

function learnClearCache_(fileId) {
  var cache = CacheService.getScriptCache(), base = 'learnhtml:' + fileId;
  try {
    var n = Number(cache.get(base + ':n')) || 0, keys = [base + ':n'];
    for (var i = 0; i < Math.max(n, 40); i++) keys.push(base + ':' + i);
    cache.removeAll(keys);
  } catch (e) { /* nothing cached */ }
}

/** Full HTML of a page (straight from Drive, not the cache). */
function learnAdminSource_(session, p) {
  var it = learnItemRowById_(p.itemId).row;
  var fileId = str_(it['File ID']);
  if (str_(it['Type']).toUpperCase() === 'VIDEO' || !fileId) throw new Error('This item has no page to edit.');
  var file = DriveApp.getFileById(fileId);
  return { itemId: str_(it['Item ID']), title: str_(it['Title']), name: file.getName(), html: file.getBlob().getDataAsString('UTF-8'), updated: file.getLastUpdated().toISOString() };
}

/**
 * Save a page. p.regions = {name: html} replaces each marked part;
 * p.html replaces the whole file. A copy of the old file is kept in
 * root → "Lectures" → "Previous versions" (last 5 per page).
 */
function learnAdminSave_(session, p) {
  var it = learnItemRowById_(p.itemId).row;
  var fileId = str_(it['File ID']);
  if (str_(it['Type']).toUpperCase() === 'VIDEO' || !fileId) throw new Error('This item has no page to edit.');
  var file = DriveApp.getFileById(fileId);
  var old = file.getBlob().getDataAsString('UTF-8'), html;
  if (p.html != null) {
    html = String(p.html);
    if (html.length < 50 || !/<html|<body|<div/i.test(html)) throw new Error('That does not look like an HTML page.');
  } else if (p.regions && typeof p.regions === 'object') {
    html = old;
    Object.keys(p.regions).forEach(function (name) {
      if (!/^[a-z0-9_-]+$/.test(name)) throw new Error('Bad part name.');
      var open = '<!--E:' + name + '-->', close = '<!--/E:' + name + '-->';
      var a = html.indexOf(open), b = html.indexOf(close);
      if (a < 0 || b < a) throw new Error('The page has no editable part “' + name + '”. Use “Source” instead.');
      var part = String(p.regions[name]);
      if (part.indexOf('<!--E:') >= 0 || part.indexOf('<!--/E:') >= 0 || /<\/?script\b/i.test(part)) throw new Error('The edited text contains markup that is not allowed here. Use “Source” for that.');
      html = html.slice(0, a + open.length) + part + html.slice(b);
    });
  } else throw new Error('Nothing to save.');
  if (html.length > 9.5 * 1024 * 1024) throw new Error('The page is too large (over 9.5 MB).');
  if (html === old) return { saved: false, unchanged: true };
  // keep the previous version
  try {
    var bak = folderByName_(folderByName_(rootFolder_(), 'Lectures'), 'Previous versions');
    bak.createFile(Utilities.newBlob(old, 'text/html', file.getName().replace(/\.html?$/i, '') + ' · ' +
      Utilities.formatDate(new Date(), APP.TIMEZONE, 'yyyy-MM-dd HHmm') + '.html'));
    var mine = [], files = bak.getFiles(), stem = file.getName().replace(/\.html?$/i, '') + ' · ';
    while (files.hasNext()) { var fx = files.next(); if (fx.getName().indexOf(stem) === 0) mine.push(fx); }
    mine.sort(function (x, y) { return y.getDateCreated() - x.getDateCreated(); });
    mine.slice(5).forEach(function (fx) { fx.setTrashed(true); });
  } catch (e) { /* a missing backup must not block the save */ }
  file.setContent(html);
  learnClearCache_(fileId);
  return { saved: true, size: html.length };
}

function learnAdminItemUpdate_(session, p) {
  return withLock_(function () {
    var f = learnItemRowById_(p.itemId), patch = {};
    if (p.title != null) { if (!str_(p.title)) throw new Error('A title is needed.'); patch['Title'] = str_(p.title); }
    if (p.summary != null) patch['Summary'] = str_(p.summary);
    if (p.order != null && p.order !== '') patch['Order'] = Number(p.order) || 0;
    if (p.visible != null) patch['Visible'] = (p.visible === true || p.visible === 'true') ? 'TRUE' : 'FALSE';
    if (p.youtube != null) {
      var id = youtubeId_(p.youtube);
      if (!id) throw new Error('That is not a YouTube link.');
      patch['File ID'] = id;
    }
    updateObject_(f.sheet, f.row._row, patch);
    return { ok: true };
  });
}

/** Swap an item's Order with its neighbour in the same topic (dir −1 = up, +1 = down). */
function learnAdminItemMove_(session, p) {
  return withLock_(function () {
    var sh = tab_(LEARN.ITEMS), rows = readTable_(sh).rows;
    var me = rows.filter(function (x) { return str_(x['Item ID']) === str_(p.itemId); })[0];
    if (!me) throw new Error('That item no longer exists.');
    var isVid = str_(me['Type']).toUpperCase() === 'VIDEO';
    var group = rows.filter(function (x) {
      return str_(x['Lesson ID']) === str_(me['Lesson ID']) && ((str_(x['Type']).toUpperCase() === 'VIDEO') === isVid);
    }).sort(function (a, b) { return (Number(a['Order']) || 0) - (Number(b['Order']) || 0) || a._row - b._row; });
    var i = group.indexOf(me), j = i + (Number(p.dir) < 0 ? -1 : 1);
    if (j < 0 || j >= group.length) return { ok: true, moved: false };
    // renumber 1..n so equal orders can't stall a move
    var a = group[i]; group[i] = group[j]; group[j] = a;
    group.forEach(function (x, k) { if ((Number(x['Order']) || 0) !== k + 1) updateObject_(sh, x._row, { 'Order': k + 1 }); });
    return { ok: true, moved: true };
  });
}

/** Delete an item row; an uploaded page's Drive file goes to the trash if nothing else uses it. */
function learnAdminItemRemove_(session, p) {
  return withLock_(function () {
    var f = learnItemRowById_(p.itemId), fileId = str_(f.row['File ID']), type = str_(f.row['Type']).toUpperCase();
    f.sheet.deleteRow(f.row._row);
    if (type !== 'VIDEO' && fileId) {
      var still = readTable_(f.sheet).rows.some(function (x) { return str_(x['File ID']) === fileId; });
      if (!still) { try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) { /* already gone */ } }
      learnClearCache_(fileId);
    }
    return { ok: true };
  });
}

function youtubeId_(s) {
  s = str_(s);
  var m = s.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(s) ? s : '';
}

/**
 * Add an item to a topic. p.type = VIDEO (p.url) or LECTURE / EXERCISE (p.data =
 * base64 of an .html file, p.name). New items go to the end of the topic.
 */
function learnAdminItemAdd_(session, p) {
  var type = str_(p.type).toUpperCase();
  if (['VIDEO', 'LECTURE', 'EXERCISE'].indexOf(type) < 0) throw new Error('Choose a video, lecture or exercise.');
  var lessons = readTable_(tab_(LEARN.TAB)).rows;
  var lesson = lessons.filter(function (x) { return str_(x['Lesson ID']) === str_(p.lessonId); })[0];
  if (!lesson) throw new Error('That topic no longer exists.');
  var title = str_(p.title);
  if (!title) throw new Error('A title is needed.');
  var fileId;
  if (type === 'VIDEO') {
    fileId = youtubeId_(p.url);
    if (!fileId) throw new Error('That is not a YouTube link.');
  } else {
    if (!p.data) throw new Error('Choose an .html file.');
    var bytes = Utilities.base64Decode(String(p.data));
    if (bytes.length > 9.5 * 1024 * 1024) throw new Error('The file is too large (over 9.5 MB).');
    var text = Utilities.newBlob(bytes).getDataAsString('UTF-8');
    if (!/<html|<body|<div|<p\b/i.test(text)) throw new Error('That file is not an HTML page.');
    var name = str_(p.name) || (title + '.html');
    if (!/\.html?$/i.test(name)) name += '.html';
    var folder = folderByName_(rootFolder_(), 'Lectures');
    fileId = folder.createFile(Utilities.newBlob(text, 'text/html', name)).getId();
  }
  return withLock_(function () {
    var sh = tab_(LEARN.ITEMS), rows = readTable_(sh).rows;
    var isVid = type === 'VIDEO', max = 0;
    rows.forEach(function (x) {
      if (str_(x['Lesson ID']) === str_(p.lessonId) && ((str_(x['Type']).toUpperCase() === 'VIDEO') === isVid)) max = Math.max(max, Number(x['Order']) || 0);
    });
    var id = 'LI-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10).toUpperCase();
    appendObject_(sh, { 'Item ID': id, 'Lesson ID': str_(p.lessonId), 'Type': type, 'Title': title, 'Summary': str_(p.summary),
      'File ID': fileId, 'Order': max + 1, 'Visible': p.visible === false || p.visible === 'false' ? 'FALSE' : 'TRUE' });
    return { ok: true, itemId: id, fileId: fileId };
  });
}

function learnAdminLessonUpdate_(session, p) {
  return withLock_(function () {
    var sh = tab_(LEARN.TAB);
    var r = readTable_(sh).rows.filter(function (x) { return str_(x['Lesson ID']) === str_(p.lessonId); })[0];
    if (!r) throw new Error('That topic no longer exists.');
    var patch = {};
    if (p.title != null) { if (!str_(p.title)) throw new Error('A title is needed.'); patch['Topic Title'] = str_(p.title); }
    if (p.topicNo != null) patch['Topic No'] = str_(p.topicNo);
    if (p.unitTitle != null && str_(p.unitTitle)) patch['Unit Title'] = str_(p.unitTitle);
    if (p.order != null && p.order !== '') patch['Order'] = Number(p.order) || 0;
    if (p.visible != null) patch['Visible'] = (p.visible === true || p.visible === 'true') ? 'TRUE' : 'FALSE';
    updateObject_(sh, r._row, patch);
    // a new unit title applies to every topic of that unit
    if (patch['Unit Title']) readTable_(sh).rows.forEach(function (x) {
      if (str_(x['Subject ID']) === str_(r['Subject ID']) && Number(x['Unit No']) === Number(r['Unit No']) && x._row !== r._row) updateObject_(sh, x._row, { 'Unit Title': patch['Unit Title'] });
    });
    return { ok: true };
  });
}
