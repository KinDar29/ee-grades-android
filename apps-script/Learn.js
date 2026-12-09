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
  return learnWithProgress_(learnFor_(sid), me);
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
  var d = learnFor_(sid);
  var hit = learnFindItem_(d.units, itemId);
  if (hit && learnLockOn_()) {
    var st = learnStatus_(d.units, learnOutcomes_(d.section.subjectId), me, d.section.subjectId, null, true);
    if (st.units[hit.unit.no] && st.units[hit.unit.no].locked) throw new Error(learnLockedMessage_(d.units, hit.unit.no));
  }
  var out = learnItem_(sid, itemId);
  if (out.type === 'EXERCISE') {
    out.exKey = 'ee.ex.' + me + '.' + out.id;
    out.html = learnAddExerciseKeeper_(out.html, out.exKey);
  }
  return out;
}

/**
 * Keeps an exercise's numbers and the student's typed answers through a
 * reload or a lost connection (owner's request, 2026-12-09): Math.random is
 * replaced by a seeded generator whose seed is saved, so the page draws the
 * same problem again; typed answers are saved as they change and put back.
 * Only "New" (#btnNew) starts a new seed. Saved where the page can: in the
 * app's WebView its own localStorage; in the portal's sandboxed frame
 * (no storage) the parent page keeps it — it passes the saved state in as
 * window.__EE_EX__ and stores what the frame posts ({eeExKey, eeExState}).
 * Put first in <head>, before the page's own scripts.
 */
function learnAddExerciseKeeper_(html, key) {
  var js = '<script>(function(){var K=' + JSON.stringify(key) + ',P=("__EE_EX__" in window),st=P?window.__EE_EX__:null,ls=null;' +
    'try{ls=window.localStorage;ls.getItem(K);}catch(e){ls=null;}' +
    'if(!P&&ls){try{st=JSON.parse(ls.getItem(K)||"null");}catch(e){st=null;}}' +
    'function r32(){try{var a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]||7;}catch(e){return ((Date.now()*1103515245)>>>0)||7;}}' +
    'if(!st||!st.seed)st={seed:r32(),inputs:{}};if(!st.inputs)st.inputs={};var s=st.seed>>>0;' +
    'Math.random=function(){s=(s+0x6D2B79F5)>>>0;var t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};' +
    'function save(){var j=JSON.stringify(st);if(ls){try{ls.setItem(K,j);}catch(e){}}try{parent.postMessage({eeExKey:K,eeExState:st},"*");}catch(e){}}' +
    'function key(el,i){if(el.type==="radio"||el.type==="checkbox")return "c:"+(el.name||el.id||i)+":"+el.value;return el.id?"#"+el.id:(el.name?"n:"+el.name:"i:"+i);}' +
    'function fields(){return Array.prototype.slice.call(document.querySelectorAll("input,select,textarea"));}' +
    'function rec(e){var el=e.target;if(!el||!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))return;var f=fields(),i=f.indexOf(el);' +
    'if(el.type==="radio"){f.forEach(function(o,j){if(o.type==="radio"&&o.name===el.name)delete st.inputs[key(o,j)];});}' +
    'st.inputs[key(el,i)]=(el.type==="radio"||el.type==="checkbox")?(el.checked?1:0):el.value;save();}' +
    'document.addEventListener("input",rec,true);document.addEventListener("change",rec,true);' +
    'document.addEventListener("click",function(e){var b=e.target&&e.target.closest?e.target.closest("button"):null;' +
    'if(b&&b.id==="btnNew"){st={seed:r32(),inputs:{}};s=st.seed>>>0;save();}},true);' +
    'function put(){fields().forEach(function(el,i){var k=key(el,i);if(!(k in st.inputs))return;var v=st.inputs[k];' +
    'if(el.type==="radio"||el.type==="checkbox")el.checked=!!v;else if(el.value!==v)el.value=v;});}' +
    'function start(){put();setTimeout(put,300);setTimeout(put,1200);}' +
    'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else setTimeout(start,0);' +
    'save();})();<\/script>';
  if (/<head(\s[^>]*)?>/i.test(html)) return html.replace(/<head(\s[^>]*)?>/i, function (m) { return m + js; });
  return js + html;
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

/* ==========================================================================
 *  PROGRESS · UNIT SELF-ASSESSMENT · UNIT LOCK
 * ==========================================================================
 *  Completion of a unit = its countable items done:
 *    LECTURE (topic)            counts when opened
 *    EXERCISE (topic)           counts when passed: every answer right once,
 *                               without "Show answers" (reported by the frame)
 *    SUPP item (board problems) counts when opened
 *  Videos and hidden items don't count.
 *
 *  Master tabs
 *    UnitOutcomes   per subject + unit: the self-assessment statements
 *                   ("I can …"), their CO and the practice item IDs. Data:
 *                   edit the sheet to change them, no redeploy.
 *    LearnProgress  one row per student + item (Kind OPENED | PASSED)
 *    UnitSelfAssess one row per answer (Ratings JSON {no: 1-5}); the latest
 *                   row per student + unit counts. Ratings are stored as
 *                   given; a rating of 3 or below gets "redo the exercises"
 *                   advice on the page, never a block.
 *    LearnUnlocks   admin overrides of the unit lock, per student + unit
 *  Lock (Settings LEARN_UNIT_LOCK, blank = on): a unit opens when the unit
 *  before it has its self-assessment answered (or it has no statements), or
 *  the admin unlocked it for that student.
 * ========================================================================== */

LEARN.OUTCOMES = 'UnitOutcomes';
LEARN.PROGRESS = 'LearnProgress';
LEARN.ASSESS = 'UnitSelfAssess';
LEARN.UNLOCKS = 'LearnUnlocks';
LEARN.LOW = 3;

SCHEMA[LEARN.OUTCOMES] = ['Subject ID', 'Unit No', 'No', 'Statement', 'CO', 'Practice', 'Visible'];
SCHEMA[LEARN.PROGRESS] = ['Student ID', 'Section ID', 'Subject ID', 'Unit No', 'Item ID', 'Kind', 'At'];
SCHEMA[LEARN.ASSESS] = ['Student ID', 'Section ID', 'Subject ID', 'Unit No', 'Ratings', 'Average', 'Low', 'Submitted At'];
SCHEMA[LEARN.UNLOCKS] = ['Student ID', 'Subject ID', 'Unit No', 'By', 'At'];

function learnLockOn_() {
  var v = str_(settings_()['LEARN_UNIT_LOCK']);
  return v === '' || bool_(v);
}

/** Self-assessment statements per unit no for a subject. */
function learnOutcomes_(subjectId) {
  var sh = master_().getSheetByName(LEARN.OUTCOMES);
  var out = {};
  if (!sh) return out;
  readTable_(sh).rows.forEach(function (r) {
    if (str_(r['Subject ID']) !== str_(subjectId)) return;
    if (str_(r['Visible']) && !bool_(r['Visible'])) return;
    var u = Number(r['Unit No']) || 0;
    (out[u] = out[u] || []).push({
      no: Number(r['No']) || 0, text: str_(r['Statement']), co: str_(r['CO']).toUpperCase(),
      practice: str_(r['Practice']).split(/[,\s]+/).filter(String)
    });
  });
  Object.keys(out).forEach(function (u) { out[u].sort(function (a, b) { return a.no - b.no; }); });
  return out;
}

/** Countable items per unit: [{id, unit, need: 'OPENED'|'PASSED'}]. */
function learnCountable_(units) {
  var list = [];
  units.forEach(function (u) {
    u.topics.forEach(function (t) {
      if (t.kind === 'LAB' || t.hidden) return;
      var supp = t.kind === 'SUPP';
      (t.lectures || []).forEach(function (it) { if (!it.hidden) list.push({ id: it.id, unit: u.no, need: 'OPENED' }); });
      (t.exercises || []).forEach(function (it) { if (!it.hidden) list.push({ id: it.id, unit: u.no, need: supp ? 'OPENED' : 'PASSED' }); });
    });
  });
  return list;
}

/** Rows of a master tab for one student (+ subject), read once per request. */
function learnRowsFor_(tabName, studentId, subjectId) {
  var sh = master_().getSheetByName(tabName);
  if (!sh) return [];
  var me = String(studentId).toLowerCase();
  return readTable_(sh).rows.filter(function (r) {
    return str_(r['Student ID']).toLowerCase() === me && (!subjectId || str_(r['Subject ID']) === str_(subjectId));
  });
}

/**
 * Everything the pages need about one student's progress in a subject.
 * rows: optional pre-read {progress, assess, unlocks} (admin view reads once for all).
 */
function learnStatus_(units, outcomes, studentId, subjectId, rows, lockOn) {
  rows = rows || {
    progress: learnRowsFor_(LEARN.PROGRESS, studentId, subjectId),
    assess: learnRowsFor_(LEARN.ASSESS, studentId, subjectId),
    unlocks: learnRowsFor_(LEARN.UNLOCKS, studentId, subjectId)
  };
  var done = {};
  rows.progress.forEach(function (r) {
    var id = str_(r['Item ID']), k = str_(r['Kind']).toUpperCase();
    if (k === 'PASSED' || !done[id]) done[id] = k;
  });
  var latest = {};
  rows.assess.forEach(function (r) {
    var u = Number(r['Unit No']) || 0;
    var at = r['Submitted At'] instanceof Date ? Utilities.formatDate(r['Submitted At'], APP.TIMEZONE, 'yyyy-MM-dd HH:mm') : str_(r['Submitted At']);
    {   // rows are in the order they were answered: the last one counts
      var ratings = {};
      try { ratings = JSON.parse(str_(r['Ratings'])) || {}; } catch (e) { ratings = {}; }
      latest[u] = { at: at, ratings: ratings, average: Number(r['Average']) || null };
    }
  });
  var unlocked = {};
  rows.unlocks.forEach(function (r) { unlocked[Number(r['Unit No']) || 0] = true; });

  var countable = learnCountable_(units);
  var items = {};
  countable.forEach(function (c) {
    var st = done[c.id];
    items[c.id] = { need: c.need, done: c.need === 'OPENED' ? !!st : st === 'PASSED', state: st || '' };
  });
  var out = { items: items, units: {} }, prevLocked = false, prevBlocks = false;
  units.forEach(function (u) {
    var mine = countable.filter(function (c) { return c.unit === u.no; });
    var n = mine.filter(function (c) { return items[c.id].done; }).length;
    var oc = outcomes[u.no] || [];
    var a = latest[u.no] || null;
    var locked = lockOn && !unlocked[u.no] && (prevLocked || prevBlocks);
    out.units[u.no] = {
      total: mine.length, done: n, pct: mine.length ? Math.round(n / mine.length * 100) : 0,
      hasAssessment: oc.length > 0, assessed: !!a, ratings: a ? a.ratings : null, average: a ? a.average : null,
      assessedAt: a ? a.at : '', locked: locked, unlocked: !!unlocked[u.no],
      canAssess: oc.length > 0 && !locked && mine.length > 0 && n === mine.length
    };
    prevLocked = locked;
    prevBlocks = oc.length > 0 && !a;
  });
  var tot = countable.length, dn = countable.filter(function (c) { return items[c.id].done; }).length;
  out.overall = { total: tot, done: dn, pct: tot ? Math.round(dn / tot * 100) : 0 };
  return out;
}

/** Adds outcomes + the student's progress to a learnFor_ result. */
function learnWithProgress_(d, studentId) {
  var outcomes = learnOutcomes_(d.section.subjectId);
  d.units.forEach(function (u) { u.outcomes = outcomes[u.no] || []; });
  d.lowRating = LEARN.LOW;
  d.progress = studentId ? learnStatus_(d.units, outcomes, studentId, d.section.subjectId, null, learnLockOn_()) : null;
  return d;
}

function learnFindItem_(units, itemId) {
  var hit = null;
  units.forEach(function (u) {
    u.topics.forEach(function (t) {
      [].concat(t.lectures || [], t.exercises || []).forEach(function (it) {
        if (it.id === str_(itemId)) hit = { unit: u, topic: t, item: it, type: (t.lectures || []).indexOf(it) > -1 ? 'LECTURE' : 'EXERCISE' };
      });
    });
  });
  return hit;
}

function learnEnrolled_(session, sectionId) {
  var me = String(session.id).toLowerCase(), sid = str_(sectionId);
  if (!enrollmentsForStudent_(me).some(function (en) { return en.sectionId === sid; })) throw new Error('You are not enrolled in this class.');
  return me;
}

function learnLockedMessage_(units, unitNo) {
  var prev = null;
  units.forEach(function (u, i) { if (u.no === unitNo && i > 0) prev = units[i - 1]; });
  return 'Unit ' + (ROMAN_[unitNo] || unitNo) + ' opens after you answer the' +
    (prev ? ' Unit ' + prev.roman : '') + ' self-assessment (at the end of the unit, once every lecture and exercise is done).';
}

/** student.learn.mark {sectionId, itemId, kind: OPENED|PASSED} */
function studentLearnMark_(session, p) {
  var me = learnEnrolled_(session, p.sectionId);
  var d = learnFor_(p.sectionId);
  var hit = learnFindItem_(d.units, p.itemId);
  if (!hit || hit.topic.kind === 'LAB') throw new Error('This item is not available.');
  var kind = str_(p.kind).toUpperCase();
  var need = hit.type === 'EXERCISE' && hit.topic.kind !== 'SUPP' ? 'PASSED' : 'OPENED';
  if (kind !== 'OPENED' && kind !== 'PASSED') throw new Error('Unknown progress kind.');
  if (kind === 'PASSED' && need !== 'PASSED') kind = 'OPENED';
  var outcomes = learnOutcomes_(d.section.subjectId);
  var lockOn = learnLockOn_();
  var rows = {
    progress: learnRowsFor_(LEARN.PROGRESS, me, d.section.subjectId),
    assess: learnRowsFor_(LEARN.ASSESS, me, d.section.subjectId),
    unlocks: learnRowsFor_(LEARN.UNLOCKS, me, d.section.subjectId)
  };
  var st = learnStatus_(d.units, outcomes, me, d.section.subjectId, rows, lockOn);
  if (st.units[hit.unit.no] && st.units[hit.unit.no].locked) throw new Error(learnLockedMessage_(d.units, hit.unit.no));
  var already = rows.progress.some(function (r) {
    return str_(r['Item ID']) === hit.item.id && (str_(r['Kind']).toUpperCase() === kind || str_(r['Kind']).toUpperCase() === 'PASSED');
  });
  if (!already) {
    var row = { 'Student ID': me, 'Section ID': str_(p.sectionId), 'Subject ID': d.section.subjectId,
      'Unit No': hit.unit.no, 'Item ID': hit.item.id, 'Kind': kind, 'At': nowStamp_() };
    appendObject_(tab_(LEARN.PROGRESS), row);    // no script lock: one row, many students at once
    row._row = 0;
    rows.progress.push(row);
    st = learnStatus_(d.units, outcomes, me, d.section.subjectId, rows, lockOn);
  }
  return { progress: st, recorded: !already, itemId: hit.item.id, unitNo: hit.unit.no };
}

/** student.learn.assess {sectionId, unitNo, ratings: {no: 1-5}} */
function studentLearnAssess_(session, p) {
  var me = learnEnrolled_(session, p.sectionId);
  var d = learnWithProgress_(learnFor_(p.sectionId), me);
  var unitNo = Number(p.unitNo) || 0;
  var u = d.units.filter(function (x) { return x.no === unitNo; })[0];
  if (!u || !u.outcomes.length) throw new Error('This unit has no self-assessment.');
  var st = d.progress.units[unitNo];
  if (st.locked) throw new Error(learnLockedMessage_(d.units, unitNo));
  if (!st.canAssess) throw new Error('Finish every lecture and exercise of Unit ' + u.roman + ' first (' + st.done + ' of ' + st.total + ' done).');
  var given = p.ratings || {}, ratings = {}, low = [], sum = 0;
  u.outcomes.forEach(function (o) {
    var v = Number(given[o.no]);
    if (!(v >= 1 && v <= 5 && Math.round(v) === v)) throw new Error('Rate every statement from 1 to 5.');
    ratings[o.no] = v; sum += v;
    if (v <= LEARN.LOW) low.push(o.no);
  });
  var avg = round_(sum / u.outcomes.length, 2);
  appendObject_(tab_(LEARN.ASSESS), {
    'Student ID': me, 'Section ID': str_(p.sectionId), 'Subject ID': d.section.subjectId, 'Unit No': unitNo,
    'Ratings': JSON.stringify(ratings), 'Average': avg, 'Low': low.join(','), 'Submitted At': nowStamp_()
  });
  logAction_(session.id, session.role, 'UNIT_SELF_ASSESS', str_(p.sectionId), { unit: unitNo, average: avg, low: low.join(',') });
  return learnWithProgress_(learnFor_(p.sectionId), me);
}

/* ------------------------------ admin view ------------------------------- */

/** admin.learn.progress {sectionId}: every enrolled student × unit. */
function adminLearnProgress_(session, sectionId) {
  var d = learnFor_(sectionId);
  var outcomes = learnOutcomes_(d.section.subjectId);
  d.units.forEach(function (u) { u.outcomes = outcomes[u.no] || []; });
  var subject = d.section.subjectId, lockOn = learnLockOn_();
  var byStudent = function (tabName) {
    var sh = master_().getSheetByName(tabName), m = {};
    if (!sh) return m;
    readTable_(sh).rows.forEach(function (r) {
      if (str_(r['Subject ID']) !== subject) return;
      var k = str_(r['Student ID']).toLowerCase();
      (m[k] = m[k] || []).push(r);
    });
    return m;
  };
  var prog = byStudent(LEARN.PROGRESS), asmt = byStudent(LEARN.ASSESS), unl = byStudent(LEARN.UNLOCKS);
  var names = {};
  readTable_(tab_(TAB.STUDENTS)).rows.forEach(function (r) {
    names[str_(r['Student ID']).toLowerCase()] = { last: str_(r['Last Name']), first: str_(r['First Name']), id: str_(r['Student ID']) };
  });
  var ids = readTable_(tab_(TAB.ENROLLMENTS)).rows.filter(function (r) { return str_(r['Section ID']) === str_(sectionId); })
    .map(function (r) { return str_(r['Student ID']).toLowerCase(); });
  var students = ids.map(function (k) {
    var st = learnStatus_(d.units, outcomes, k, subject, { progress: prog[k] || [], assess: asmt[k] || [], unlocks: unl[k] || [] }, lockOn);
    var n = names[k] || { last: k, first: '', id: k };
    var units = {};
    Object.keys(st.units).forEach(function (no) {
      var x = st.units[no];
      var low = [];
      if (x.ratings) Object.keys(x.ratings).forEach(function (o) { if (Number(x.ratings[o]) <= LEARN.LOW) low.push(Number(o)); });
      units[no] = { pct: x.pct, done: x.done, total: x.total, assessed: x.assessed, average: x.average, ratings: x.ratings,
        low: low, locked: x.locked, unlocked: x.unlocked, assessedAt: x.assessedAt };
    });
    return { id: n.id, lastName: n.last, firstName: n.first, overall: st.overall, units: units };
  });
  students.sort(function (a, b) { return (a.lastName + a.firstName).toLowerCase() < (b.lastName + b.firstName).toLowerCase() ? -1 : 1; });
  return {
    section: d.section, lockOn: lockOn, lowRating: LEARN.LOW,
    units: d.units.map(function (u) { return { no: u.no, roman: u.roman, title: u.title, outcomes: u.outcomes }; }),
    students: students
  };
}

/** admin.learn.unlock {sectionId, studentId, unitNo} */
function adminLearnUnlock_(session, p) {
  var sec = getSectionRecord_(p.sectionId);
  var sid = str_(p.studentId).toLowerCase(), unitNo = Number(p.unitNo) || 0;
  if (!sid || !unitNo) throw new Error('Choose a student and a unit.');
  return withLock_(function () {
    appendObject_(tab_(LEARN.UNLOCKS), { 'Student ID': sid, 'Subject ID': sec.subjectId, 'Unit No': unitNo, 'By': session.id, 'At': nowStamp_() });
    logAction_(session.id, session.role, 'LEARN_UNLOCK', sec.id, { student: sid, unit: unitNo });
    return adminLearnProgress_(session, p.sectionId);
  });
}

/**
 * Per-student CO ratings from the unit self-assessments, in the shape of the
 * workbook's Indirect tab (readCourseWorkbook_ → indirect.students): ratings
 * per CO = mean of the student's latest ratings of that CO's statements,
 * %CO = rating / 5 × 100. Returns null when nobody has answered yet.
 */
function unitIndirectFor_(subjectId) {
  var outcomes = learnOutcomes_(subjectId);
  var coOf = {}, statements = [];
  Object.keys(outcomes).forEach(function (u) {
    outcomes[u].forEach(function (o) {
      coOf[u + ':' + o.no] = o.co;
      statements.push({ co: o.co, text: 'Unit ' + (ROMAN_[Number(u)] || u) + ' · ' + o.text });
    });
  });
  var sh = master_().getSheetByName(LEARN.ASSESS);
  if (!sh) return null;
  var latest = {};
  readTable_(sh).rows.forEach(function (r) {
    if (str_(r['Subject ID']) !== str_(subjectId)) return;
    var k = str_(r['Student ID']).toLowerCase() + '|' + (Number(r['Unit No']) || 0);
    latest[k] = { row: r };   // rows are in answer order: the last one counts
  });
  var per = {};
  Object.keys(latest).forEach(function (k) {
    var sid = k.split('|')[0], unit = k.split('|')[1], ratings = {};
    try { ratings = JSON.parse(str_(latest[k].row['Ratings'])) || {}; } catch (e) { ratings = {}; }
    var s = per[sid] = per[sid] || { id: sid, sums: {}, counts: {} };
    Object.keys(ratings).forEach(function (no) {
      var co = coOf[unit + ':' + no];
      if (!co) return;
      s.sums[co] = (s.sums[co] || 0) + Number(ratings[no]);
      s.counts[co] = (s.counts[co] || 0) + 1;
    });
  });
  var ids = Object.keys(per);
  if (!ids.length) return null;
  return {
    statements: statements,
    students: ids.map(function (sid) {
      var s = per[sid], ratings = {}, pct = {}, all = [];
      Object.keys(s.sums).forEach(function (co) {
        ratings[co] = round_(s.sums[co] / s.counts[co], 2);
        pct[co] = round_(ratings[co] / 5 * 100, 2);
        all.push(pct[co]);
      });
      return { id: sid, ratings: ratings, pct: pct, total: all.length ? round_(all.reduce(function (a, b) { return a + b; }, 0) / all.length, 2) : null };
    })
  };
}

/**
 * Puts the unit self-assessments in place of the workbook's Indirect tab
 * (owner's choice: they replace the Google Form survey) when the class's
 * subject has any. Students are matched to the workbook by student number.
 */
function applyUnitIndirect_(course, subjectId) {
  var ui = unitIndirectFor_(subjectId);
  if (!ui) return course;
  var byId = {};
  course.direct.students.forEach(function (s) { if (s.id) byId[str_(s.id).toLowerCase()] = s; });
  course.indirect = { students: ui.students.filter(function (s) { return byId[s.id]; }).map(function (s) {
    return { name: byId[s.id].name, ratings: s.ratings, pct: s.pct, total: s.total };
  }) };
  var known = {};
  course.cos.forEach(function (c) { known[c.co] = true; });
  course.statements = ui.statements.filter(function (x) { return known[x.co]; });
  course.indirectSource = 'UNIT_SELF_ASSESSMENT';
  return course;
}
