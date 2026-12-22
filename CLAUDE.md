# EE Grades — maintenance notes

This repository holds the whole EE Grades system for the MMSU Department of
Electrical Engineering:

| Part | Where | What it is |
|---|---|---|
| Web portal + API | `apps-script/` (mirror) — live copy is the Apps Script project **EE Grades Portal** | Students and admins sign in, view and edit grades. Also the HTTPS API the app uses. |
| Data | Google Sheets in the portal owner's Drive | A master database spreadsheet plus one spreadsheet per class section |
| Android app | `app/` | Kotlin + Jetpack Compose client that calls the same API |

Read this file before changing anything. Keep it up to date: add a line to the
change log at the bottom for every change you ship.

---

## Key identifiers

- Apps Script project ID: `1tHbbq3RrMrHO_pfw-Cnw6aZ9fGqOkigEHYDjVxa88ofDgDZ2VtFQkqhh`
  (editor: `https://script.google.com/home/projects/<id>/edit`)
- Web app deployment ID: `AKfycbwFo_Td8UgilzperCrImkplXfR6LQ3fCRavg-HW0BkHxoYbf6erPTWA9B2iHzT_FPc`
  — `/exec` URL is in `gradle.properties` (`EE_API_URL`). **Always update this
  deployment in place** (Manage deployments → edit → New version). Creating a new
  deployment changes the URL and breaks every installed app.
- Root Drive folder: `ROOT_FOLDER` in `apps-script/Config.js`. The master
  spreadsheet ID and the token/pepper secrets live in **Script Properties**, not
  in code. Never put secrets in this repo — it is public.
- Short link for people: **https://kindar29.github.io/ee-grades-android/**
  (`docs/index.html`, GitHub Pages from `main` /docs) — forwards to the clean
  `/exec` URL. Google adds `/u/1/` to links opened from Drive/Gmail, which
  shows "Sorry, unable to open the file" in multi-account browsers; the short
  link never does. Update it if the deployment ID ever changes.
- Android app ID: `ph.edu.mmsu.ee.grades` (test builds: `ph.edu.mmsu.ee.grades.debug`)

---

## How the portal is built (apps-script/)

- `Api.js` — `doGet` serves the page; `api(request)` is the single router for
  every action (`login`, `student.*`, `admin.*`, …). Errors starting `AUTH:` sign
  the client out; `MUST_CHANGE:` sends it to the change-password screen.
- `Mobile.js` — `doPost`, the HTTPS endpoint for the app. Hands the body to
  `api()`. Students get 168-hour tokens on mobile; admins keep 8 hours.
- `Auth.js` — salted+peppered iterated SHA-256 password hashes, HMAC-signed
  tokens, login throttling, password change/reset, **password e-mails**
  (`sendPendingPasswordEmails_`), **forgot password** (`requestPasswordReset_`,
  `completePasswordReset_`, codes in CacheService), `resetSharedPasswords()`.
- `Master.js` — semesters, subjects, sections, student registry, imports,
  enrollment index.
- `Registration.js` — **self-registration**: "Create your account" on the
  sign-in page (Settings `REGISTRATION_OPEN`, blank = on) → form (student
  number `^\d{2}-\d{4,6}$`, names, program from existing Students programs,
  year, e-mail, password, classes of the active semester) → 6-digit code
  e-mailed (`register.start`; pending data + password hash in CacheService,
  30 min) → `register.verify` creates the Students row (active at once, own
  password, `Email Verified` + `Registered` stamped) and enrols via
  `enrollStudents_`. **E-mail gate** for everyone else: students without
  `Email Verified` get `MUST_EMAIL:` from `requireSession_` (Settings
  `REQUIRE_EMAIL_VERIFY`, blank = on) until `account.email.send` /
  `account.email.verify`; login/session return `mustVerifyEmail`. Limits: 5
  codes/hour per number and per address, 150/hour portal-wide, 5 wrong tries.
  The Android app shows its own confirm-e-mail screen from app 1.2.0 (see
  Android app notes).
  Exam save / submit / image skip the gate (`requireSession_` 4th argument
  `skipEmailCheck`) and the page never pops the e-mail screen over a running
  exam, so turning the gate on mid-exam can't lock anyone out of an attempt.
- `Sections.js` — per-section spreadsheets (Info / Grades / Assessments /
  Summary), assessment syncing, grade computation (`computeGrade_`).
- New-score notifications: `student.updates` (`studentUpdates_` in `Api.js`)
  returns every published score a student has; `sectionSnapshot_` in
  `Sections.js` caches each class's scores for 10 min and is cleared whenever
  scores or requirements change through the portal. The server keeps no "seen"
  state — the browser (localStorage `ee.seen.<id>`) and the app (DataStore
  `scores.notified`) compare against what they showed last. First check only
  records a baseline.
- `SummaryOfGrades.js` — admin-only VPAA-TEMP-004 "Summary of Grades" (.docx):
  ONE file per semester listing every subject taught that semester (one row per
  faculty + subject + course + year; sections combined), rebuilt with every
  class record export. Fills the university's own
  template from `Templates/` in the root Drive folder by editing only
  `word/document.xml` (semester line, data rows, signature names) — never
  change the template's layout. Chair/Dean names: Settings
  `SUMMARY_CHAIR_NAME` / `SUMMARY_DEAN_NAME` (blank keeps the template's).
- `IndirectAssessment.js` — course-outcome self-assessment survey. Each class
  can have a "Survey Link" (Google Form, shown to students as "Answer the
  survey" with a ✓ once their student number appears in the responses) and an
  "Assessment Workbook" (Sections tab columns, editable in Edit class). The
  admin "Indirect assessment" tab READS the workbook (never writes) — tabs
  Indirect Assessment, Survey Responses, Comparison, Survey Items, found by
  their labels — cached 5 min (↻ Refresh clears it). `checkIndirectAssessment()`
  logs the same data from the editor. Workbooks in the **department-template
  layout** (EE121's since Nov 2026: tabs Setup, Course Assessment Plan, Direct
  Assessment, Indirect Assessment, Comparison, Final Grade, …) are read by
  `CourseAssessment.js` instead (`isCourseTemplate_` → `readCourseWorkbook_` →
  `indirectFromCourse_`): per-student rows only, section + student number from
  **Final Grade** (matched by name), counts worked out at Setup's
  "Attainment target per student" (`out.target`, now **50%** = passing; the
  Indirect tab's labels follow it), direct %CO per student so direct
  attainment is per section too, survey responders mapped to sections by
  student number, lab-only CO statements (CO4) dropped.
- `CourseAssessment.js` + `CadsAssets.js` — **Course Assessment Data Sheet**
  (own admin tab "Course Assessment Data Sheet", `renderCadsTab` /
  `cadsPreview` in App.html: pick a section → CO attainment table and the
  comments / analysis / CQI exactly as the PDF will start, ↻ Refresh =
  `fresh`, ⬇ Download PDF): `admin.cads {sectionId}` returns the parsed workbook, the section,
  signatories (instructor from Setup; Chair/Dean = Settings
  `SUMMARY_CHAIR_NAME` / `SUMMARY_DEAN_NAME`, defaults Rigor G. Gabur / Sharona
  Q. Barroga) and the College header/footer images (`CADS_ASSETS`, taken from
  the Program Assessment Data Sheet template; since 2026-11-18 `CADS_ASSETS.page`
  = the COE 50th-anniversary letterhead rendered as one A4 page at 200 dpi,
  drawn behind every page). The browser (`buildCadsPdf` in
  App.html) builds A4 pages (content kept inside 1-in sides, `CADS.TOP` 140 pt
  below the logos and `CADS.BOTTOM` 138 pt above the letterhead artwork; gray
  only — light gray headings, darker gray highlights) in the template's order — I Course
  information, II Direct (plan, class record, attainment, chart + comments),
  III Indirect (form, results, chart + comments), IV Comparison (+ analysis),
  V Actions for CQI, Prepared by / Noted by — pieces captured with
  html-to-image, placed with pdf-lib; comments, analysis and CQI are written
  from the numbers (`cadsTexts`) and are borderless PDF text fields, so the
  owner can change the wording in a PDF reader. Nothing on the page mentions
  editing (owner's request: it must read as a final report).
  Section II: **B. Course Assessment Record** (upper row = CO: task scores,
  %CO, Total %CO and Semestral Grade (%) — no 1.00–5.00 grades or remarks,
  owner's rule; from the Direct Assessment tab), **C. Class Record** (upper
  row = assessment task ME / FE / UE / PS: the workbook's "Class Record" tab
  via `readClassRecordTab_` — each task as its %, component totals, SEM GRADE;
  `course.record`, `student.record` / `semGrade`) followed by the **Final
  Grade** table (lecture average, lab average, final average, final grade, Remarks as
  centred single-line fields), **D. Analysis and Graphs**. Older note: class record (fixed column widths, no note under it) also has Lab
  Grade (%) (workbook Final Grade "Lab final average"; INC / DRP when the cell
  is text), Final Average (Setup's lecture/lab shares, 80/20),
  Final Grade (1.00–5.00) — both from the workbook's **Final Grade** tab, blank
  until the lab instructor's averages are pasted there — and Remarks (single-
  line PDF fields): INCOMPLETE / DROPPED from the class sheet's Final Status
  tab, else PASSED (≤ 3.00), CONDITIONAL (4.00), FAILED (5.00). The class
  record piece is drawn 800 px wide and scaled to the page; field font sizes
  follow the HTML (`px × scale`).
- `DirectAssessment.js` — admin "Direct assessment" tab (`admin.direct`,
  `admin.direct.refresh`): every class's requirements + per-student scores,
  percent, grade and standing for a semester, cached 5 min per class
  (`direct:<sectionId>`, cleared by `clearSectionSnapshot_`, which every portal
  score/requirement/enrolment/final-status change calls). Charts are drawn in
  the browser (`App.html` chart helpers: `donut`, `columns`, `stack`,
  `rangeBar` — plain HTML/SVG, theme colours, no libraries). The section
  dropdown (`S.dashSection`, "All sections · all students" = '') is shared by
  the Direct and Indirect tabs; the indirect one filters by section name
  (`sectionKey_`: letters/digits only) and the workbook's per-section data
  (`statements[].bySection`, `ratingDist`). Direct CO attainment comes only
  class-wide from the workbook's Comparison tab.
  "⬇ Download PDF" on the Indirect tab (`downloadIndirectPdf`, generic
  `buildReportPdf(title, subtitle, pieces)`): builds the PDF in the browser —
  each piece is drawn off-screen in `.pdf-report` (light theme), captured with
  html-to-image 1.11.13 (jsDelivr) and placed on A4 pages with pdf-lib 1.17.1
  (cdnjs). Follows the section dropdown. Download names are forced to ASCII
  (Chrome drops names containing "–").
- `CourseFiles.js` — class **Materials**: any number of PDFs per class
  (types Module / Problem set / Syllabus / TOS / Other), each with a title,
  a week/unit group, a position (▲▼), Shown/Hidden and an optional "show
  from" date. Admin: "📄 Materials" on the class page (`manageMaterials` in
  App.html): upload ≤ 20 MB PDF, optionally to every section of the same
  subject that semester; edit, reorder, replace the file, remove. Master tab
  `Materials` (one row per class + material; rows may share a Drive file,
  trashed when no row uses it). The first version's `CourseFiles` tab
  (Syllabus / TOS ME / TOS FE) was copied in once by `migrateCourseFiles_`
  (Script Property `MATERIALS_MIGRATED`) and is no longer read. Files live in
  the semester's Drive folder → "Course Files", NOT shared — students get the
  bytes through `student.material` (enrolled + released only; `downloadable`
  is true only for Problem sets — every other type opens view-only: no
  Download button, right-click/drag/Ctrl+S/Ctrl+P/print blocked; the app's
  `student.file` is the same call with `kind` = Material ID) and the page
  draws them with pdf.js 4.10.38 from cdnjs. `student.class` returns
  `materials` (released only) and the older `files` list for app 1.2.0.
- `Submissions.js` — **Problem sets** (called "assignments" in the code and
  tabs; the UI says Problem sets — the owner gives problem sets, not other
  assignments): per class (optionally all sibling
  sections), title, instructions, due date/time (`'yyyy-MM-dd HH:mm'`,
  Manila), optional linked material (problem set), allow-late, shown/hidden,
  and a gradebook column (new by default; an existing column only if nobody
  has a score in it — `columnHasScores_`, graded requirements are never
  touched). Students upload one PDF ≤ 10 MB, replaceable until due (late only
  if allowed, marked late). Uploads: Drive file + **appendObject_ without the
  script lock** (deadline rush); latest row per student counts, the replaced
  file is trashed. Files: semester folder → Submissions → "<subject> <section>"
  → "<title>" (folder made at creation). Admin: "📝 Problem sets" on the class
  page (the New form can take the problem-set PDF directly: it is uploaded as
  a Problem-set Material for the same sections and linked) → submissions table, View, type scores (→ `saveScores_`),
  "✎ Grade side by side" (`openGrader` in App.html: student's PDF or the
  problem set on the left, score + class list on the right; Enter = save and
  jump to the next ungraded file, next file prefetched), "🗑 Delete
  graded files" (dry-run count → confirm → trash files of students who have a
  score; row keeps `File Deleted At`, score stays). Tabs `Assignments`,
  `Submissions`.
  **Late penalty** (Assignments `Late Penalty` = points per minute, blank =
  none; only with Allow Late): every started minute after the due time
  counts (`minutesLate_`, `lateDeduction_`). The admin types the score BEFORE
  the deduction (grader / Submissions table); `gradeSubmissions_` saves
  max(0, typed − deduction) to the gradebook and keeps the typed one in the
  latest Submissions row's `Raw Score`, so reopening shows the typed score
  and re-saving never deducts twice. Scores typed straight into the
  gradebook are NOT deducted. Students see the rule and their minutes late.
- `AutoGrade.js` — **typed final answers, graded automatically** (owner's
  choice 2026-12-09: handwriting can't be read reliably, so students type each
  final answer in the portal and upload the solution PDF as proof of work). A
  problem set has an answer key when its set folder holds `answer-key.json`
  (Assignments `Answer Key` = its file ID, picked up when the folder link is
  pasted; Problem Set 1 rows set by hand). Key = per set, items in order, each
  item = fields `{l, u, k: num|ang|cx|pf|ch, v, at?, s?, o?}`; an item counts
  only when every field is right (no partial credit): num within 1% (or `at`),
  ang ±1°, cx magnitude 1% + angle 1° (polar `12.5<-36.87` or `10-j7.5`), pf
  1% + lagging/leading (any sense ≥ 0.995), ch equal. Points = 100 ÷ items.
  Students: "✎ Type my answers" (`openAnswerForm`, draft in localStorage
  `ee.ans.<id>.<asg>`, unreadable entries shown red) → `student.answers` (labels
  only, never values) / `student.answers.save` (appends to master tab
  `Answers`, no lock, latest row counts; refused once graded). Grading
  (`gradeTypedAnswers_`): automatically when the admin opens the problem set's
  submissions after the due time (new rows only), or "✓ Grade typed answers"
  (again = everyone, replaces hand-typed scores of those students); late
  deduction from the later of answers and PDF; students without typed answers
  untouched; after grading the student sees ✓/✗ per item and, under each ✗,
  the correct value(s) (`studentAnswerForm_` `keys`, `answerKeyText_`).
  Late time counts from the FIRST save of the exact answers that are graded
  (`latestAnswers_` `_since`): re-saving identical answers after the due
  time is not late. "Latest" rows are picked by time (`stampMs_`), never by
  the cell text (Sheets stores the stamps as dates). Admin "Answers"
  shows typed vs key. Generators + README ("EE124 problem-set banks …zip",
  root → Problem Sets (per student)) rebuild any unit with `--seed N` for a
  new semester (seed 0 = Dec 2026 sets); question text stays out of this repo.
- `Exams.js` — **Exams**: question bank = one Google Sheet per subject (root →
  "Question Banks", tab "Questions": ID, Unit, CO, Level, Question, A–D,
  Answer, Image; blank IDs filled on check; tab `QuestionBanks` maps subject →
  sheet). Exam = blueprint (count per Unit × Level), duration, open/close
  window, show-score mode (`RELEASED` default / `IMMEDIATE`), own gradebook
  column (max = items). Creation freezes the eligible questions into a pool
  JSON (root → "Exams"; cached in CacheService in 90 KB chunks), so bank
  edits never change a running exam. Each student: random draw, random order,
  shuffled choices; answer key stays on the server; deadline = min(start +
  duration, close) + 2 min grace, checked on the server. Start appends to
  `ExamAttempts`, submit appends to `ExamResults` (no lock); autosave →
  CacheService only (`ans:<attemptId>`, also localStorage in the browser).
  Unsubmitted attempts past the deadline are scored from the autosave
  (`finalizeExpired_`). Scores reach the gradebook only via
  `syncExamScores_` (on Release, on opening Results, and the admin's
  "⇩ Copy scores" / "⇩ Copy all scores to class record" buttons in 🧪 Exams →
  `admin.exam.sync` / `syncExamNow_`; "⇩ Copy for all sections" =
  `allSections` → this class + `siblingSections_`; unreleased RELEASED-mode
  exams are skipped and named), scaled to the column max. **No hourly trigger** (owner's
  choice, to keep the system fast) — don't run `installTriggers()` unless the
  owner asks.
  Admin: "🧪 Exams" → bank status/link, new exam, Results (status, score,
  "Left exam" count — live from the autosave while running, Reset attempt,
  Release scores, item analysis by question and Unit × Level).
  **Exam guard** (App.html `examGuardOn/Off`): full screen on Start (iPhones
  can't — they still get the rest), one "exit" per trip away (tab/app switch,
  leaving full screen, or losing focus > 1.2 s once the page had focus; a
  full-screen exit within 1 s of entering is ignored), questions blurred
  behind a "Back to the exam" cover, copy/cut/paste/right-click/selection and
  print blocked, name + ID watermark (`S.profile`). Exam column `Max Exits`
  (0 = never; added by `ensureColumns_`): the server locks on autosave or
  submit once exits ≥ it — result `How` = `LOCKED` with the answers so far;
  exits only go up. Reset lets the student start over. The cover is shown
  the moment a student leaves (not only when focus comes back — iPhones can
  lose focus without hiding the page and never return it), and any tap on
  the blurred page brings it back (`examTapWhileOut`).
  **Questions shown** (Exams `Navigation`, `navigation_`): ALL (one page,
  default/blank), ONE (one at a time, Previous + numbered buttons), NOBACK
  (one at a time, Next only; skipping a blank asks first). For NOBACK the
  client sends `pos` (first question not yet final) with every save/submit
  and saves at once on Next; the autosave cache keeps `{a, away, pos}` and
  `mergeNoBack_` keeps the cached answers for every question before the
  cached pos, so a tampered or reloaded page can't change them; pos only
  goes up and a reload resumes there.
  **Re-exam** (column choice "Re-exam of a graded column", Exams `Re-exam` =
  HIGHER): scores go into an already-graded column only when higher than
  what's there (never lowers; non-takers untouched; blank → re-exam score).
  The column's scores at creation are kept in `Original Scores` (JSON) so
  Reset attempt puts the student's original score back. **Re-exam credit** (Exams
  `Re-exam Credit`, 1–100, blank = 100; `credit_` / `creditIn_`): the column
  gets max(original from `Original Scores`, re-exam score × credit%),
  recomputed on every sync (Edit's "Use this percentage … in every section",
  `creditAllSections`, sets it on the same-titled re-exam in every sibling
  section), so changing the credit in Edit re-applies (up or
  down, never below the original); manual edits to a re-exam taker's cell
  are overwritten by the next sync. In the app, exams run in the portal
  inside the app (1.5.0+).
- `Messages.js` — **✉ Message students** (class page button → `manageMessages`
  in App.html): one message (subject + body with placeholders `{first}`,
  `{last}`, `{name}`, `{id}`, `{section}`, `{subject}`, `{score}`, `{max}`,
  `{percent}` — of the chosen score column — `{grade}`, `{standing}`) to this
  class or every section of the subject; who gets it = everyone / score in a
  column below · at least · exactly · blank / a standing, then any student can
  be unticked; live preview for the first student. Sends per student: an
  e-mail (MailApp from the owner's account, one recipient each, replyTo
  `CONTACT_EMAIL`, quota checked first) and/or a notification. `admin.message.recipients`
  (class list + columns + quota + history), `admin.message.send` (re-reads
  scores, names and e-mails from the sheets; the browser only sends student
  numbers). Master tab `Messages`: one row per student per send (Batch ID,
  rendered Subject/Body, Email To/Status SENT · NO EMAIL · FAILED, Notify, Read At).
  Students: "✉ Messages from your instructor" card on the home page
  (`student.home` `messages`, opening one calls `student.message.read`);
  `student.updates` carries `messages` so the app (from 1.3.0) posts a phone
  notification for each new unread one. {grade}/{standing} use the
  assessment workbook's final grade when the class has one.
- `Learn.js` — **Learning space** + **student preview**. Master tab `Lessons`
  (one row per topic: Lesson ID, Subject ID, Unit No, Unit Title, Topic No,
  Topic Title, Kind TOPIC/LAB, Order, Visible) = the outline per SUBJECT,
  shared by all its sections. Student class page → "📚 Learning space" card:
  units as collapsible rows (topics inside + "Open Unit …"), unit page
  (topic tiles), topic page (🎓 Lectures · ✏️ Exercises; Activities hidden),
  breadcrumbs, prev/next. **Content**: master tab `LessonItems` (Item ID,
  Lesson ID, Type LECTURE/ACTIVITY/EXERCISE, Title, Summary, File ID, Order,
  Visible); File ID = a self-contained HTML file in root → "Lectures"
  (`learnItem_`, cached 10 min per file; `student.learn.item` enrolled only,
  `admin.preview.learn.item`). The page (`renderLearnItem`) shows it in an
  iframe `srcdoc` with `sandbox="allow-scripts allow-popups"` (no
  same-origin: it can't touch the portal page or the token) plus a height
  script (`LEARN_FRAME_SIZER` → postMessage `eeLearnHeight`; measures a 0-px
  sentinel at the end of <body>, never documentElement.scrollHeight, which is
  never smaller than the frame and made it grow 4 px a second); ⛶ Full screen.
  Type **VIDEO**: File ID = a YouTube video ID; the topic page shows a
  "🎬 Video lectures" card first (thumbnail from i.ytimg.com, the
  youtube-nocookie player only after a click, `learnVideoHtml` /
  `playLearnVideo`, referrerpolicy strict-origin-when-cross-origin);
  `learnItem_` refuses VIDEO rows (nothing to read from Drive).
  Lessons Kind **SUPP** = the unit's last entry "Supplementary Problems
  (Board Exam Problems)" (Order 99, no topic letter): shown with 📝 at the
  end of the unit list / a dashed tile on the unit page, and it opens its
  first item directly (no topic page; crumbs and "Back to Unit" skip it).
  Lecture files may load libraries from cdnjs (KaTeX 0.16.9). To change a
  lecture, replace the Drive file's content (cache clears in 10 min).
  **Exercises keep their numbers** (`learnAddExerciseKeeper_`, added by
  `studentLearnItem_` to every EXERCISE item, first thing in <head>):
  Math.random becomes a seeded generator; the seed and typed answers are
  saved (app WebView: its own localStorage; portal: the frame has no
  storage, so App.html passes the saved state in as `window.__EE_EX__` and
  stores what the frame posts as {eeExKey, eeExState} under
  `ee.ex.<student>.<item>`). A reload or lost connection brings back the same
  problem and answers; only #btnNew starts a new seed. Preview: not added.
  `student.learn` (enrolled only), `learnOutline_`. Each unit in the class
  page outline ends with a "🪞 Unit … self-assessment" row
  (`data-assessunit`) that opens the unit page at its self-assessment card. EE124's outline seeded
  from its syllabus (OVPAA-syllabus-template-2024-REV-1-EE124.pdf, Drive):
  Units I–VII, lecture topics A–E + the 10 lab experiments under their units.
  **Preview** ("👁 View as student" in the admin tab bar and on each class
  page): `S.preview` in App.html routes student READ calls to
  `admin.preview.home/class/learn/material` (`previewHome_` lists every
  class; `previewClass_` = `studentClassView_` for a blank `__PREVIEW__`
  student) and refuses every other student call client-side; nothing is
  written, no "seen" state, no attempts — no bearing on grades.
- `Attendance.js` — **attendance** (tracking only, NO bearing on grades —
  owner's rule). Admin: "🕘 Attendance" on the class page (`manageAttendance`
  in App.html): today's meetings from master tab **AttendanceSchedule**
  (Section ID, Day Mon..Sun, Start, End as text 'HH:mm' — data, edit freely)
  with "▶ Start check-in", "Other time…" for make-up classes, the record
  (students × meetings: ✓ / L n′ / ✗, totals, ⬇ CSV). Starting a meeting
  (`admin.attendance.open`) makes an **AttendanceSessions** row with a
  secret; the code screen (`showAttendanceCode`) shows a 4-digit code =
  HMAC-SHA256(secret, floor(ms / 120 000)) mod 10000, worked out in the
  browser (crypto.subtle) — **each code lasts 15 minutes** (owner's choice,
  2026-12-09; was 2 min), the previous one still works 20 s after it
  changes (`ATT.GRACE_S`); live
  "N of M checked in" every 15 s; Close check-in. Students: "🕘 Attendance"
  card on the class page (`fillAttendanceCard`): when a meeting is open
  (from 30 min before the start until the end, unless closed) they type the
  code → `student.attendance.checkin` appends to **Attendance** (Session ID,
  Section ID, Student ID, Checked In At 'yyyy-MM-dd HH:mm:ss', Minutes After
  Start, Status ON TIME / LATE, Via) without the lock; first row per
  student + meeting counts. **Late** = more than 15 min after the start
  (`ATT.LATE_MIN`) — or after check-in was started (`Opened At`) when the
  instructor started it after the scheduled start (`lateFromMs`). No check-in by the end (or after Close) = ABSENT; days
  with no meeting started are not counted. 5 wrong codes per student per
  meeting (CacheService). The Android app has the student card
  from 1.4.0.
- Standings (`standingOf_` in `Sections.js`), shared by the class record and
  the summary: PASSED, CONDITIONAL (4.00), FAILED, INC, DROPPED, NONE (no
  scores). INC/Dropped are set per student in the admin gradebook and stored in
  each class sheet's "Final Status" tab.
- `Export.js` — printable PDF class record. `Setup.js` — `setUp()`,
  `installTriggers()`. `Triggers.js` — hourly `scheduledRosterSync`.
- **Learning-space editing** (admin, in "👁 View as student" only; Learn.js
  bottom half, App.html `learnAdmin*`, `learnSourceEditor`): lecture pages
  carry the **lecture kit** (`tools/lecture-kit/`: figures + live widgets +
  `edit.js`) and mark editable parts with `<!--E:title|goals|theory-->` …
  `<!--/E:…-->`. Item page: "✎ Edit page" (in-place: toolbar B/I/headings/
  lists/equations (click an equation to change its TeX)/insert a figure;
  `admin.learn.save {itemId, regions}` swaps only the marked parts; no
  `<script>` allowed there) and "</> Source" (whole file + live preview,
  `admin.learn.source` / `admin.learn.save {html}`). Every save keeps the old
  file in root → Lectures → Previous versions (last 5 per page) and clears
  the page cache. Topic page: "⚙ Manage this topic" (▲▼ order, ✎ title /
  summary / YouTube link, hide/show, delete (Drive file → trash), ＋ YouTube
  video, ＋ upload .html page → root → Lectures). Unit page: "⚙ Manage topics"
  (unit title, topic title/number, order, hide/show). Admin preview reads
  include hidden rows (`learnFor_(…, true)`, badge "Hidden"); students never
  get them. Pages without markers (Unit I lectures, exercises, supplementary)
  are edited with Source.
- **Learning progress, unit self-assessment, unit lock** (Learn.js bottom,
  App.html `learnAssessCard` / `learnMark` / `manageLearnProgress`): a unit's
  % = lectures opened + topic exercises passed + SUPP items opened (videos,
  hidden and LAB rows don't count). An exercise counts as passed when its
  frame posts `{eeLearnPass}`: `LEARN_PASS_REPORTER` (App.html) is added to
  every exercise page's srcdoc and watches `#score` for "All N correct" with
  no "Show answers" since the last "New" (the page files are unchanged;
  every exercise and concept check uses `#score/#btnCheck/#btnShow/#btnNew`).
  Master tabs: **UnitOutcomes** (Subject ID, Unit No, No, Statement "I can …",
  CO, Practice = item IDs, Visible — data, edit freely), **LearnProgress**
  (one row per student + item, OPENED/PASSED, appended without the lock),
  **UnitSelfAssess** (Ratings JSON 1–5 as given; the LAST row per student +
  unit counts), **LearnUnlocks**. The self-assessment opens at 100%; ratings
  ≤ 3 (`LEARN.LOW`) show "redo" advice with the statement's practice
  exercises — never a block. Lock (Settings `LEARN_UNIT_LOCK`, blank = on):
  a unit opens once the unit before it is self-assessed (units with no
  statements don't block); refused server-side in `student.learn.item` /
  `.mark` / `.assess`; admin "📈 Learning progress" (class page) shows every
  student × unit and has Unlock per student + unit. `student.learn.mark` does
  not clear the instant-page copies (the page updates its own). **Indirect
  assessment**: when a subject has unit self-assessments, `applyUnitIndirect_`
  replaces the workbook's Indirect tab data (Course Assessment Data Sheet and
  Indirect tab) — per-CO rating = mean of the student's latest statement
  ratings for that CO, %CO = rating/5×100, matched by student number to the
  workbook (owner's choice: replaces the Google Form survey). App 1.4.0+
  reports progress too (lecture opened → OPENED; exercise pass read from the
  page's console, see Android notes); 1.3.x does not.
- **More practice in Units II–VII** (2026-12-10, owner's request): every
  lecture has ONE measurable Bloom's-verb "Desired learning outcome"
  (owner, 2026-12-10: one per topic), a "Think it
  through" section (predict-first questions, widget `quiz`), "More examples —
  the same idea from different angles" (widget `wex`: a worked example solved
  two ways, 🎲 new numbers) and an "🛠 In practice" box; U5A also has "Phase
  and line values — the whole picture" (table + widget `lpAll`: Y voltages /
  Δ currents, R-Y-B / R-B-Y, θ slider, 120°/30°/θ/30°±θ arcs labelled).
  Kit: `tools/lecture-kit/w_more.js` (+ CSS); the generators (`gens.js` = G.WEX,
  G.PX, G.QUIZ) and the lecture text are private: Drive Lectures → "EE124
  learning-space sources … .zip". Each topic has "Exercise N · Practical
  problems" (3–5 kinds of real-world problem, random each New; same
  `#score/#btnCheck/#btnShow/#btnNew` contract, so the keeper and pass
  reporter work) and each unit a topic "★ Key Terms" (Lessons `…-U{n}-KT`,
  Order 90) with "Activity · Key terms" (crossword with definitions as clues,
  word hunt, definition matching; "All N correct" when all three are done).
  They are EXERCISE items because Activities are hidden.
  **Givens are paragraphs** (owner, 2026-12-11: "just like my book"): every
  lecture example and exercise states its data in a `<p class="given">`
  sentence (and folds the "Find …" into it), never a table — keep it that way
  in new pages. Rewritten by `paragraph_givens.py` (sources zip).
  **U6A per unit** is conversion only (no fault calculation, owner): theory
  + "Reading a single-line diagram" (IEC 60617 / ANSI-IEEE 315 symbol table,
  widget `sldSym`), voltage zones and the per-unit impedance diagram
  (`sldRead`, IEC/ANSI toggle), `puBase`; the interactive example and
  Exercise 1 are a random G–T1–line–T2–load system (`window.SLD` in
  `tools/lecture-kit/w_sld.js`: gen / solve / given / svg).
- **Concept checks** (EE124, LessonItems `…-E2/E3` added 2026-12-07): built
  from `tools/concept-checks/` (engine + generators, no question text is
  secret: random numbers, regenerated each set). Rebuild with
  `node tools/concept-checks/build.js` and replace the Drive file.
- **Instant pages** (App.html, top: `fastLoad`, `cacheGet/Put/Clear`,
  `prefetch`, `READ_ACTIONS`): student home, class, learning-space outline,
  admin dashboard and gradebook draw at once from a copy saved in this tab
  (memory + sessionStorage, key = action + payload + end of the token), then
  re-read in the background; redrawn (scroll kept) only if the answer
  differs and no window/exam is open. A thin bar shows while checking and
  inputs on the page are paused. Every call not matching `READ_ACTIONS`
  clears all copies (even on failure); `saveToken` clears them too. After the
  student home loads, each current class + its outline is prefetched; topic
  pages prefetch their first 3 items, item pages the next one (item HTML in
  memory only); admin class rows prefetch the gradebook on hover/touch.
  Preview mode never caches. Server: `learnHtmlCached_` (Learn.js) caches
  lecture HTML in 30 000-character pieces, so big pages (supplementary,
  ~500 KB) skip Drive too; `studentClassView_` reads Materials once.
- `Utils.js` — sheet helpers, `withLock_` (re-entrant script lock), settings,
  grade scale. `Index.html` / `Styles.html` / `App.html` — the web UI.

Rules that matter:
- Writes to the master sheet go through `withLock_`. `rebuildRoster_` always
  takes the lock (the enrollment index is rewritten as a whole).
- Student numbers must be written as text: `appendObject_` / `updateObject_`
  apostrophe-prefix the `TEXT_COLUMNS` ('Student ID', 'Set Password'), and
  bulk `setValues` of IDs go through `asText_()`. Otherwise Sheets turns IDs
  like "06-5160" into dates (June 5160) — `updateObject_` rewrites the whole
  row, so one missed path re-breaks an ID on the next login.
- Students tab columns are found **by header name**. New columns added to
  `SCHEMA` are created automatically by `ensureColumns_` on first use.
- Passwords: never reintroduce a shared default. New accounts get
  `randomPassword_()`; admins never get an automatic password.
- All HTML built in `App.html` must go through `esc()`.
- **Table cache** (`Utils.js`, TCACHE): master tabs come from `tab_()` /
  `sheetIfAny_()` — never `master_().getSheetByName()` — so each tab is one
  object per request. A tab read twice in a request is read once; the tabs in
  `TCACHE.TABS` are also kept in CacheService (10 min) under a version that
  every write bumps. Writes through `appendObject_` / `updateObject_` do this
  themselves; **any other write to a master sheet must call `touched_(sheet)`**.
  Hand edits (or the Sheets API / connector) are not seen for up to 10 min:
  run `clearTableCache()` in the editor after editing master tabs directly.
  A cached copy is dropped when the sheet's row count changed, and `findRow_`
  checks its hit on the sheet before anyone writes to `_row`. Inside
  `withLock_` reads always go to the sheet. `api()` logs `TIMING <action> <ms>`
  (Executions view).

## Deploying a portal change

1. Edit in the Apps Script editor (or here, then push with
   `clasp push` from `apps-script/` — needs `clasp login` as the owner).
2. Save, then Deploy → Manage deployments → edit the existing deployment →
   **New version** → Deploy.
3. Open the `/exec` URL and confirm the sign-in page loads.
4. Mirror the code back into `apps-script/` and commit it. Export without the
   editor: Drive API export of the project with MIME
   `application/vnd.google-apps.script+json` returns every file as JSON
   (`files[].name/type/source`).
5. If a change needs a new Google permission (e.g. MailApp), the owner must run
   a function **that uses it** in the editor and approve, or the web app fails.
   Google's consent screen lets people untick single permissions, and running
   an unrelated function does NOT re-ask. For e-mail run `checkEmailSending()`
   (`MailCheck.js`, sends nothing) — it must log "E-mails left today: N".

## Android app notes

- `notify/ScoreCheckWorker` runs every 2 h (WorkManager, needs network) for a
  signed-in student, calls `Repository.findNewScores()` and posts one
  notification via `notify/ScoreNotifier` (lock screen shows no details).
  Opening a class marks its scores as seen. Students are asked once for the
  Android 13+ notification permission (`NewScoreNotificationsSetup` in AppRoot).
- Class page shows a "Course outcome self-assessment" card when `student.class`
  returns `survey` (opens the Google Form in the browser; ✓ when submitted).
- Admin roster rows show the `standing` label for INC / Dropped / Conditional /
  Failed. The admin area in the app stays read-only (no editing, exports,
  Summary of Grades or indirect dashboard — those are portal-only).
- Class page shows "Course files" (from `student.class` `files`); View downloads
  through `student.file`. Problem sets (`downloadable: true`) go to
  `cacheDir/course-files/` and open in the phone's PDF viewer via the
  FileProvider `${applicationId}.files`. Everything else goes to
  `cacheDir/view-only/` (not shared) and opens in `ui/ViewOnlyPdf.kt`:
  PdfRenderer pages in a full-screen dialog with `SecureFlagPolicy.SecureOn`
  (no screenshots / screen recording), file deleted on close.
- Registration: "Create your account" on the sign-in screen (students, when
  `portal` says `registrationOpen`) → `ui/RegisterScreen.kt` (same form as the
  portal: `register.options` / `register.start` / `register.verify`), then
  signs in with the new password.
- From 1.3.0 the class page shows **Learning space** (→ `ui/LearnScreen.kt`:
  outline → unit → topic → lecture/exercise in a WebView with JS on, no
  file/content access, no JS bridge, links open in the browser; videos open
  the YouTube app; SUPP opens its first item; prev/next follow Order;
  `student.learn` cached in DataStore, item HTML kept in memory for the last
  6), **Problem sets** (`student.class` `assignments`: Get my problem set /
  linked problem-set material, Upload / Replace my answer via the system file
  picker → `student.assignment.submit` base64, ≤ 10 MB and %PDF checked first,
  View mine → `student.submission`, score when published) and **Materials**
  (`materials`, grouped by week/unit; falls back to `files`). Exams stay
  portal-only.
- From 1.4.0 (same rules as the portal, no server change):
  **learning progress** — `ui/LearnScreen.kt` shows each unit's % / 🔒 /
  self-assessed, ✓ on done topics and items; opening a lecture or SUPP item
  calls `student.learn.mark` OPENED; exercise pages get `PASS_REPORTER` (the
  portal's LEARN_PASS_REPORTER rule: "All N correct" in `#score`, no "Show
  answers" since the last "New") which writes `__EE_LEARN_PASS__` to the
  console — `WebChromeClient.onConsoleMessage` picks it up (still no JS
  bridge) → `student.learn.mark` PASSED; unit page ends with the
  self-assessment card (opens at 100%, 1–5 chips per statement →
  `student.learn.assess`; ratings ≤ `lowRating` list their practice
  exercises); a locked unit only shows the lock message.
  **Problem sets** — the `locked` message replaces the buttons; "✎ Type my
  answers" / "My graded answers" (`ui/AnswersAndAttendance.kt`
  `AnswersDialog`: `student.answers` / `student.answers.save`, draft kept in
  DataStore `ans.draft:<section>:<asg>` until saved, unreadable entries red
  as in the portal, ✓/✗ and "Correct: …" from `keys` after grading).
  **Attendance** card (`student.attendance` / `student.attendance.checkin`,
  4-digit code, totals).
- From 1.5.0 the **full portal opens inside the app** (`ui/PortalScreen.kt`,
  owner's choice 2026-12-20: "make them the same, even the admin") — student
  home "Exams, messages and more", class page "🧪 Exams", admin home "Full
  portal", admin class "Edit in portal". A WebView on `API_URL` (JS + DOM
  storage, third-party cookies on; main-frame navigation only to
  script.google.com / *.googleusercontent.com, everything else and every
  new-window link → phone's browser). androidx.webkit: a document-start script
  sets `window.__EE_APP_TOKEN__` (the app's token) in the
  `https://*.googleusercontent.com` frames, and a web message listener
  `EEApp` (same frames) takes `{t:'save', name, mime, data(base64)}` → saved
  to Downloads (Android 10+; older: cache + FileProvider) and opened, and
  `{t:'signout', msg}` → the app signs out. File inputs → system picker
  (`onShowFileChooser`); element full screen (exam guard) →
  `onShowCustomView` over everything with the system bars hidden, Back
  leaves full screen (the portal counts it as an exit, as in a browser).
  Portal side (App.html "INSIDE THE APP"): `inApp()`, the app's token is used
  instead of the saved one, sign-out / expired session go to the app instead
  of reloading, and a capture click handler turns every `a[download]` blob:/
  data: link into an `EEApp` save. Browsers are unaffected (no `EEApp`).
  Without the portal deployment the app still works there, but the person
  signs in once inside it and downloads do nothing.
- From 1.5.0 the app **asks to update by itself** (`ui/UpdatePrompt.kt`, in
  `AppRoot` for every screen and role, owner's request 2026-12-22): at start,
  if `UpdateCheck` sees a newer release → "Update available · Update now /
  Later" → downloads `releases/download/v<ver>/ee-grades.apk` to
  `cache/updates/` (progress, Cancel; refused unless ≥ 1 MB and starts "PK")
  → Android's installer via the FileProvider (`updates/` cache path,
  permission `REQUEST_INSTALL_PACKAGES`). First time: "One more step" →
  Settings "Allow from this source" (`ACTION_MANAGE_UNKNOWN_APP_SOURCES`),
  install continues on return. Android always shows its own confirm for
  sideloaded apps — a silent update is impossible outside the Play Store.
  "Later" lasts until the next app start; the home banner stays.
- From 1.3.1 the student home shows "Update available: version X" with a
  Download button (`data/UpdateCheck.kt`: HEAD on `/releases/latest`, reads the
  redirect's `/tag/vX` — no GitHub API rate limit; once per app start).
- E-mail gate: `ApiClient` reads `mustVerifyEmail` from any error and sets
  `SessionSignals.emailNeeded`; `AppViewModel` then switches to
  `AuthPhase.MustVerifyEmail` → `ConfirmEmailScreen` (`account.email.send` /
  `account.email.verify`), after the password step if both are due.

## Releasing the Android app

- Every push builds a **test** APK (artifact `ee-grades-debug-apk`, app ID
  `.debug`, installs next to the real app). Pushes to branches other than
  `main` also put it on a GitHub **pre-release `test-<branch>`** (never
  "latest", so the update check and the students' link ignore it) — Claude's
  sessions can download release files but not artifacts.
- To release: bump `versionCode` and `versionName` in `app/build.gradle.kts`
  and merge to `main`. The workflow sees there is no Release `v<versionName>`
  yet, builds the APK signed with the permanent key, and publishes the Release
  (creating the tag). Pushing a tag `v<versionName>` also works. Claude's
  sessions can't push tags (the session proxy blocks it) — merging is the way.
- Students always download from
  `https://github.com/KinDar29/ee-grades-android/releases/latest/download/ee-grades.apk`
  and updates install over the old app.
- Signing secrets (repo Settings → Secrets → Actions): `EE_KEYSTORE_BASE64`,
  `EE_KEYSTORE_PASSWORD`, `EE_KEY_ALIAS`. The key backup is kept privately by the
  portal owner — **never commit a keystore**. Losing the key means every student
  must uninstall and reinstall.
- Minification is off for release on purpose: the release is the same code that
  was tested as a debug build.

## Health checks

A weekly scheduled task checks that the portal loads, the latest build passed,
and the AuditLog for errors. If you are that task, see its prompt for the steps.

## Open decisions (ask the owner before changing)

- `computeGrade_` rounds the percentage to a whole number **before**
  transmuting, so 74.5% → 75% → 3.00 Passing.
- New columns typed directly into a Grades sheet are published to students
  immediately with max score 100.
- The `DEFAULT_PASSWORD` setting no longer affects new accounts; it is only used
  to recognise accounts still on the old shared password.
- `ALLOWALL` framing was removed, so the portal can't be embedded in other sites
  (e.g. Google Sites). Restore one line in `doGet` if that is ever needed.
- Students who changed their password before 2026-11-05 have no e-mail on file,
  so forgot-password can't reach them until their e-mails are imported
  (import with E-mail as the 7th column; passwords are not touched).

## Change log

- **2026-11-05** — Portal (deployment version 12): unique random starting
  passwords; admins never get a default; server-side "must change password";
  mobile admin tokens 8 h; locked roster rebuilds; same error for unknown account
  and wrong password; removed `ALLOWALL`; `resetSharedPasswords()`; student
  e-mail column and automatic password e-mails; forgot password (6-digit e-mailed
  code). App: forgot-password screen. Repo: portal code mirrored in
  `apps-script/`; permanent signing + tagged GitHub Releases; this file.
- **2026-11-06** — Fixed Students header (A1 had been renamed, which broke
  every login) and added warning protection on the Students/Admins header rows.
  New-score notifications (portal deployment version 13): `student.updates` + cached class snapshots +
  "New" badges on the student pages; app 1.2.0 checks every 2 h and posts a
  phone notification. First app release will be `v1.2.0` (1.1.0 was never
  released).
- **2026-11-07** — Releases now publish automatically when `main` gets a
  versionName without a Release (tag pushes are blocked from Claude sessions).
  Merged PR #1. v1.2.0 is NOT released yet: the release run stops until the
  three signing secrets are added to the repo (see "Releasing").
- **2026-11-07** — Portal deployment version 14. Summary of Grades (admin):
  one per semester covering every subject (`makeSummaryOfGrades()` builds it
  from the editor too), generated with every class record export, from the VPAA-TEMP-004
  template; INC/Dropped per student
  ("Final Status" tab); 4.00 now shows as CONDITIONAL (was FAILED) in the class
  record, which also gained Conditional/INC/Dropped counts.
- **2026-11-07** — Portal deployment version 15. Indirect assessment: survey link on the student class page
  with submitted status; admin "Indirect assessment" dashboard (response rates by
  section, CO self-ratings, indirect vs direct ≥ 70%, lowest/highest statements,
  who hasn't answered) read from the Course Outcome Assessment Workbook.
- **2026-11-08** — App (still 1.2.0, unreleased): survey card on the class page;
  INC / Dropped / Conditional / Failed labels in the admin roster.
- **2026-11-08** — Portal deployment version 16: new admin "Direct assessment"
  dashboard (standing donut, grade distribution, average by requirement type,
  classes compared, every requirement with score range + spread on click,
  students to watch); charts added to "Indirect assessment"; section dropdown
  with "All sections · all students" on both.
- **2026-11-08** — Portal deployment version 17. Course files: Syllabus and TOS
  for Midterm / Final Exam uploaded per class by the admin, viewed by enrolled
  students in the portal (pdf.js) and in the app (still 1.2.0, unreleased).
- **2026-11-08** — Portal deployment version 18: "⬇ Download PDF" on the
  Indirect assessment tab (all charts and results for the chosen section or
  all sections, every survey statement, who hasn't answered).
- **2026-11-12** — Data only: EE121 Final Exam scores entered from
  `EE121_Final_Exam_Scores.xlsx` (Drive › EE121 Final Exam › 1 Results; /50,
  official rule, doubled to the column's max of 100; no-sheet students left
  blank). Fixed Agbayani's Student ID (25-050550 → 25-050432; 25-050550 is
  Buenavista, BSECE) and added Buenavista's account (unique starting password,
  must change).
- **2026-11-12** — Short link https://kindar29.github.io/ee-grades-android/
  (GitHub Pages) that always opens the portal's clean address.
- **2026-11-14** — Portal deployment version 19. Materials: modules, problem sets,
  syllabus and TOS as any number of PDFs per class, grouped by week/unit, with
  order, show/hide and show-from dates; replaces the fixed three course files
  (migrated automatically).
- **2026-11-14** — (version 19) Assignments with PDF submissions (grading, delete graded
  files) and multiple-choice exams from a per-subject question bank (random
  sets, timer, autosave, release, item analysis). Existing graded columns are
  never written. `tab_` now survives two requests creating a new tab at once.
  Verified on real data before deploying (temporary editor function, since
  removed): Materials migrated (Syllabus + TOS Final in all EE121 sections),
  only score-free columns offered, new tabs created.
- **2026-11-14** — Portal deployment version 20: "Assignments" renamed
  **Problem sets** everywhere people see it; the New form takes the problem
  set PDF directly (added to Materials and linked); new gradebook columns get
  type "Problem Set".
  "✎ Grade side by side" in Submissions: read the student's PDF (or switch to
  the problem set) and type the score in the same window; Enter saves and
  opens the next ungraded student.
- **2026-11-14** — Portal deployment version 21: exam guard — exams open in
  full screen, leaving (tab/app switch or full-screen exit) is counted and
  blurs the questions until the student returns, copy/paste/right-click
  off, student name + ID watermark, optional "lock after N exits" (default 3
  on new exams) that submits the answers so far; "🔒 locked" in Results.
- **2026-11-14** — Portal deployment version 21 is live. Data only: EE121
  question bank ("EE121 — Question Bank", root → Question Banks, private)
  filled with 300 items from `EE121_Unit8_Lesson1_Question_Bank.pdf` — IDs
  `U8L1-E001…E100 / M001…M100 / H001…H100`, Unit "Unit 8", Level Easy /
  Medium / Hard, keys from the PDF's answer key (75 per letter; Hard
  node-voltage items re-computed and matched). Imported by a temporary editor
  function reading a temporary Drive JSON (both removed). Question text is
  never committed here — the repo is public.
- **2026-11-14** — Portal deployment version 22: students can download only
  Problem-set materials; modules, syllabus, TOS and other materials are
  view-only in the portal (admins can still download everything).
  Also: student numbers are always stored as text — "06-5160" had been saved
  as the date June 5160 (owner's test account, deleted; no real student hit).
- **2026-11-14** — (version 22) Student self-registration with e-mail
  verification (owner's choices: active at once, students pick their
  classes) and a one-time "confirm your e-mail" step for every existing
  student before they can use the portal.
- **2026-11-14 09:50** — Incident: the e-mail gate went live but the project
  had never been authorized for `script.send_mail` (MailApp) — every code
  send failed with "You do not have permission to call MailApp…", locking
  students at "Confirm your e-mail" (forgot-password e-mails never worked
  either). Mitigation: Settings `REQUIRE_EMAIL_VERIFY` = FALSE and
  `REGISTRATION_OPEN` = FALSE. Fix: the owner runs any function once in the
  editor and approves; then set both back to TRUE. **Before shipping
  anything that sends mail, check the owner has approved the mail scope.**
- **2026-11-14 10:04** — Fixed: the owner ran `checkEmailSending()` (new
  `MailCheck.js`) and approved "Send email as you" (it had been unticked);
  quota 1500/day. `REGISTRATION_OPEN` back to TRUE.
- **2026-11-14 10:10** — Unit Exam No. 8 is open until 2026-11-16 01:00, so
  `REQUIRE_EMAIL_VERIFY` stays FALSE (registration on) until version 23:
  running exams are exempt from the e-mail gate.
- **2026-11-14 10:54** — Portal deployment version 23: running exams exempt
  from the e-mail gate (exam save/submit/image skip it; the page never shows
  the e-mail screen over an exam); `MailCheck.js`. `REQUIRE_EMAIL_VERIFY`
  turned back to TRUE right after.
- **2026-11-14** — App 1.2.0: confirm-e-mail screen for the portal's e-mail
  gate; view-only course files open in an in-app viewer with screenshots
  blocked (problem sets still open in the phone's PDF viewer); new-student
  registration screen, same steps as the portal.
- **2026-11-14 11:45** — Signing key created on the owner's laptop
  (Documents\EE-Grades-Key, alias `ee-grades`, RSA 4096, PKCS12, ~27 years);
  the owner added the three secrets. Merging this releases **v1.2.0**.
- **2026-11-17** — Data: EE121 workbook Setup "Attainment target per student"
  70% → **50%** (passing), owner's request. Portal deployment version 24:
  Indirect tab reads the department-template workbook again (it had changed
  layout) at the workbook's target, direct attainment per section; new
  per-section **Course Assessment Data Sheet** PDF (`CourseAssessment.js`,
  `CadsAssets.js`). Verified: `checkIndirectAssessment()` on the live workbook
  = workbook Comparison tab (CO1 92.94/13.48, CO2 80/20.69, CO3 71.76/94.25).
- **2026-11-17** — Portal deployment version 25 (live 16:41): Course Assessment Data Sheet
  class record gains Final Average (lecture 80% + lab 20%), Final Grade and
  editable Remarks (PASSED / CONDITIONAL / FAILED / INCOMPLETE / DROPPED).
- **2026-11-17** — Data only: EE121 question bank gained the **midterm bank**
  (`EE121_Midterm_Question_Bank.pdf`, Units I–IV): 300 items, rows 302–601,
  IDs `MID-L001…L100 / MID-M001…M100 / MID-H001…H100`, Unit "Unit 1"–"Unit 4"
  (per the PDF's table), CO1, Level **Low / Middle / High** (owner's names; the
  Unit 8 items keep Easy / Medium / Hard), keys from the PDF (75 per letter;
  8 numeric items re-computed and matched). Written as plain text
  (`setNumberFormat('@')`, so "50%" stays text) by a temporary editor
  function reading a temporary Drive JSON (both removed). Bank: 600 items.
- **2026-11-17** — (version 25, live 16:41)
  Re-exam mode for exams (keeps the higher score in an already-graded column
  such as the Midterm; owner's choice: higher score wins).
- **2026-11-17 17:15** — Portal deployment version 26 (during the Midterm,
  owner's go-ahead): exam guard fix — an iPhone student was left on blurred
  questions with no "Back to the exam" button (Safari took focus without
  hiding the page and never gave it back). The box now always appears when a
  student leaves, and any tap on the blurred page brings it back. Students
  already stuck: reload, open the class, Continue (answers are autosaved).
- **2026-11-17 21:10** — Data only: EE121 question bank gained the **Unit 1
  bank** (`EE121_Unit1_Question_Bank.pdf`): 300 items, rows 602–901, IDs
  `U1-E001…E100 / U1-M001…M100 / U1-H001…H100`, Unit "Unit 1", CO1, Level
  Easy / Medium / Hard (same unit name as the midterm items, whose levels are
  Low / Middle / High, so blueprints keep them apart). Keys from the PDF (75
  per letter); every Medium and Hard key recomputed and matched; "according
  to the module" wording removed (14 items, classification items say "by the
  valence-electron rule"). Written with the Sheets API into rows pre-set to
  plain text, then read back: identical. Bank: 900 items.
- **2026-11-17 21:33** — Portal deployment version 27: exam "Questions
  shown" setting (all on one page / one at a time / one at a time with no
  going back, enforced on the server).
- **2026-11-17 21:59** — Portal deployment version 28: separate "Course
  Assessment Data Sheet" tab with an on-screen preview (button removed from
  the Indirect tab).
- **2026-11-17 23:11** — Portal deployment version 29: re-exam credit %
  (only part of a re-exam score counts; adjustable per exam in Edit); students
  see the percentage as a note on the exam card and in the Start dialog.
  The hourly trigger (`scheduledRosterSync`) is still NOT installed — the
  project has 0 triggers, so exam scores copy only on Results/Release. The
  owner must run `installTriggers()` in the editor once.
- **2026-11-17 23:17** — Portal deployment version 30: "⇩ Copy scores" per exam and
  "⇩ Copy all scores to class record" in 🧪 Exams. Owner decided against the
  hourly trigger; the project has 0 triggers and stays that way.
- **2026-11-17 23:32** — Portal deployment version 31: class record reloads after the
  Exams window closes if scores were copied; "⇩ Copy for all sections"; re-exam
  credit % can be set for the same exam in every section at once.
- **2026-11-17 23:45** — Data only: EE121 workbook **Final Grade** tab, column
  "Final average (%)" (H9:H208) is now `ROUND(80% lecture + 20% lab, 0)`, so
  the final grade and remark come from the whole-number average (owner's rule:
  49.5 → 50 → 3.00 PASSED). Lecture grade (column F) still looks up the
  unrounded lecture average.
- **2026-11-17 23:55** — Data only: lab final averages pasted into the EE121
  workbook's Final Grade lab table (L9:M97, 89 students) from the lab
  instructors' files — BSECE: Direct Assessment %CO4 (15% ME + 15% FE + 70%
  lab); BSEE 2A: AVERAGE column; BSEE 2B: TOTAL AVERAGE. Domingo's lab file
  ID 24-140203 → our 24-140202 (same name); Ulep had no ID in the 2B file
  (matched by name). Avanzado (24-050384, 2B) is not in the 2B lab file —
  still "Waiting for lab average".
- **2026-11-17 23:58** — Data only: EE121 workbook Final Grade rule (owner's):
  if the lecture or the lab average (each rounded to a whole number) is below
  50, the final grade is that failing component's grade (4.00 / 5.00; the
  worse one if both) — the other component can't lift it. Lab "INC" /
  "DROPPED" text gives INC / DROPPED (remark INCOMPLETE / DROPPED). Columns
  I:J (rows 9–208); Final average (H) is still shown as 80/20.
- **2026-11-18 08:55** — Portal deployment version 32: Course
  Assessment Data Sheet on the COE 50th-anniversary letterhead (A4), gray
  tables and charts, Lab Grade column in the class record, aligned tables
  (course info full width, grading system and time stacked, time as one
  row per Unit / CO / Hours), every piece inside the margins. Checked by
  running the real `buildCadsPdf` in Chromium on sample data
  (`/opt/npm-tools` pdf-lib + html-to-image).
- **2026-11-18 09:07** — Portal deployment version 33: Course Assessment Data Sheet:
  the explanatory note under the class record removed (owner's request). The
  Indirect Assessment Form is one table that `cadsSplitPieces` cuts into
  page-sized parts (heading row repeated, a CO row never left alone at the
  bottom), so every part prints at the same full size; any `table.split`
  (form, class record) is handled the same way.
- **2026-11-18 09:35** — Portal deployment version 34: Course Assessment Data Sheet II:
  B. Course Assessment Record (CO on top) and C. Class Record (ME / FE / UE /
  PS on top, from the workbook's "Class Record" tab) as separate sections,
  Final Grade table after the class record, Analysis renumbered D; Remarks
  centred in their cells. Course Assessment Record ends at Total %CO +
  Semestral Grade (%); numerical grades and remarks only in the Class Record
  part (its Final Grade table).
- **2026-11-18 09:56** — Portal deployment version 35: Course Assessment Data
  Sheet fix — inside the portal page its tables picked up the portal's own
  table style (uppercase dark sticky headers, no-wrap), so headers turned dark,
  names wrapped and the Final Grade table ran past the margin with Remarks
  outside. `CADS_CSS` now resets those inside `.cads`; Final Grade names stay
  on one line. The test harness now loads `Styles.html` in dark mode so the
  sample matches what the portal produces.
- **2026-11-18 09:58** — Data only: Avanzado (24-050384) marked **Dropped** in
  BSEE 2B's Final Status tab (owner: dropped in lecture, so dropped in lab too;
  matches the workbook). Tariga (24-050234) was already Dropped there.
- **2026-11-18 10:15** — Data only: EE121 workbook Final Grade, Sugui
  (24-050329, BSEE 2A) lab final average 0 → **60** in the lab table (M69),
  owner's request (final grade must be 3.00): lecture 53.63, final average 55
  → 3.00 PASSED. G70 had been typed over with 70; its lookup formula is back.
- **2026-11-18 10:55** — Portal deployment version 36: Course Assessment Data Sheet:
  Final Grade (1.00–5.00) in the Final Grade table is now a fillable PDF field
  (centred, like Remarks). Sugui's lab average checked from the editor with a
  temporary read-only function (removed): the server reads 60 / 3.00 PASSED —
  the 0 the owner saw was a data sheet loaded before the 10:15 change.
- **2026-11-18 11:00** — Data only: EE121 workbook Final Grade — lab "INC"
  for Calizo, Fernandez (Jeremi Kale, 2A), Gamit, Sugui, Viernes, Villanueva
  (lab table M48, M57, M58, M69, M73, M74). Owner's rule, columns I:J rows
  9–208: lab INC → final grade INC (remark INCOMPLETE) when the lecture
  (rounded) is passing, else the lecture's 4.00 / 5.00 (CONDITIONAL /
  FAILED); lab DROPPED → final grade **DRP** (remark DROPPED). Result:
  Calizo, Sugui INC; Fernandez 4.00; Gamit, Viernes, Villanueva 5.00;
  Avanzado DRP. (version 36) App.html reads "DRP" as dropped.
- **2026-11-18 10:58** — Data only: Gamit (24-050246, 2A) dropped in lecture
  (already Dropped in the portal's Final Status) → lab M58 "DROPPED", final
  grade DRP, remark DROPPED (was 5.00 FAILED).
- **2026-11-18 11:04** — Data only: Sugui (24-050329) is NOT lab INC (owner's
  correction) — lab M69 back to **60**, final average 55 → 3.00 PASSED.
  Lab INC now: Calizo, Fernandez (Jeremi Kale), Viernes, Villanueva.
- **2026-11-18 11:40** — Data only: EE121 workbook — Ulep (25-050463, 2B,
  the 90th student) was missing from the data sheet because the **Direct
  Assessment** and **Indirect Assessment** tabs only had 89 student rows
  (Class Data rows 9–97). Added one row to each (copied formulas → Class
  Data row 98) and widened their summary ranges (Direct 18:107, Indirect
  15:104). Comparison now: direct 47.78 / 21.35 / 96.63 / 51.11, indirect
  93.1 / 80.46 / 72.41 / 88.51. Add rows the same way if more students
  join (Class Record and Final Grade already go further).
- **2026-11-18 11:58** — (live in portal deployment version 37) Summary of
  Grades counts classes that have a department-template assessment workbook
  from its **Final Grade** tab (lecture + laboratory, lab INC / DRP rules) —
  `finalGradesFromWorkbook_`; portal INC / Dropped still win. Rebuilt with
  `makeSummaryOfGrades()` from the editor: EE121 BSECE 33 = 23 passed / 6
  conditional / 4 failed; BSEE (2A + 2B) 57 = 22 passed / 25 conditional /
  6 failed / 1 INC / 3 dropped — checked against the workbook by hand.
- **2026-11-25 08:51** — Portal deployment version 37 (app not released yet) **✉ Message students**:
  one-click e-mail + portal/app notification to a class, all sections, or a
  filtered list (score below/at least/blank, standing), with per-student
  placeholders — replaces asking Claude to send results and removal-exam
  schedules. `Messages.js`, `Api.js` routes, App.html + Styles.html (admin
  dialog, student "Messages" card), app: `UpdateMessage`, `checkUpdates()`,
  "Messages from your instructor" notification channel. Also carries the
  Summary of Grades lecture + lab change (11:58 entry). Tested: admin dialog
  and student card rendered in Chromium with mock data (filter, preview,
  send payload); `adminMessageSend_` run in Node with stubbed Apps Script
  services (placeholders, no-e-mail students, unknown IDs ignored).
  Deployed by fetching the committed files from GitHub (raw, pinned commit)
  into the editor — editor files were first checked to be identical to the
  repo's previous version. `tmpCheckMessages()` (temporary, removed) ran in
  the editor: placeholders OK, Messages tab read OK, mail quota 1500.
- **2026-12-04 20:31** — Portal deployment version 38: Learning space (Units → topics →
  Lectures / Activities / Exercises) on the student class page and "👁 View as
  student" preview for the admin (`Learn.js`, `studentClassView_` split out of
  `studentClass_`, `getMaterialFile_` allows the preview session). Data:
  master tab **Lessons** created with EE124's outline (33 rows: 23 topics +
  10 experiments, Units I–VII). Tested in Chromium with mock data: preview
  home → class → collapsible units → unit page → topic page → exit; student
  write calls refused in preview.
  Owner: no laboratory in the learning space — the 10 experiment rows
  (Kind LAB) are kept but set Visible = FALSE, so only the 23 lecture topics
  show. Set Visible back to TRUE to bring one back.
- **2026-12-04 21:07** — Portal deployment version 39: learning-space content: lectures
  and exercises from master tab **LessonItems** shown inside the portal
  (sandboxed frame); Activities are no longer shown (owner's choice); an
  item page's prev/next follow the Order column across lectures and
  exercises. EE124 Unit I A (Drive root → Lectures), Order 1–4:
  Lecture A "Nodal analysis of a T-network with two sources"
  (`1V5F7NtlxSAvOx4W3DA72PODUWhnYGjhW`), Exercise A
  (`1zJbbIzeAckF1hpgxRnfUtmHFO8LCvO_l`: random T-network, students enter
  Va, I1, I2, I3 in polar form → ✓ Check, within 1% / 1°, hint when 180°
  off, Show answers, New circuit — nothing saved), Lecture B "Mesh
  analysis" (`1RmxIQ6BPhXRkCnRIy23K21jB3sDF4fNW`, ends with Va = I3·Z3 and
  "Nodal or mesh?"), Exercise B (`1x3uGh1mVh5Nk1j2-gBjHT9ZKvhjQRTCG`: IA,
  IB, I1, I2, I3, Va). Lecture example V1 = 100∠0°, V2 = 50∠30°, Z1 =
  4+j3, Z2 = 3−j4, Z3 = 6+j8 Ω; no power yet (owner: power is Unit II).
  The lecture HTML is built from shared parts (CSS, complex-number and
  figure code) — the sources are not in this repo; edit the Drive files.
  Tested in Chromium: no KaTeX errors over 20 random sets per lecture;
  each exercise checked 15 random circuits with the right answers (all ✓)
  and a 180°-off answer (hint shown); frame sandboxed, height follows.
  Verified after deploying with a temporary read-only editor function
  (removed): BSEE 2-B outline → Unit I A has 2 lectures + 2 exercises, and
  all four Drive files are read by `learnItem_`.
- **2026-12-04 21:25** — Data only (live at once, no deployment needed):
  EE124 Unit I learning content renumbered — inside a topic, items are
  numbered **1, 2, 3** (A, B, … are the topic letters). Topic A: Lecture 1
  Nodal (`1L7BvM9KUtt5gTFT4ESBCc9b4O134cDZK`), Exercise 1
  (`12A6xfpYnyqQbXMu9ShFslsQdxWAyBlBX`), Lecture 2 Mesh
  (`11G-036VYQuswwpAioBVT-HsjQ_Px5l4J`), Exercise 2
  (`1SbW1zS99-xjuY0nTCLpMvKxonk_Zl-6T`). Topic B (Superposition, Thévenin,
  Norton) on the same T-network: Lecture 1 Superposition
  (`1g4tUh8se8BscdrD80rYrS571FnCY9rm0`; V2 off → I′, V1 off → I″, sum),
  Exercise 1 (`18dDAsn2OgQFUeZ4OFM7h-vNbIH9rIe1O`: I1′ I2′ I3′ I1″ I2″
  I3″ I1 I2 I3), Lecture 2 Thévenin (`1dkAj2xN-yi4Pi3YKA75Je861wxKvf_cq`;
  Z3 = load, Vth = V1 − I·Z1, Zth = Z1∥Z2), Exercise 2
  (`12yK7t2KPPZpbYzFsu0mT8fvOnK98hw-r`: Vth Zth I3 Va), Lecture 3 Norton
  (`1M0EQBsCF4Ga473abaxS5C0LEsoMGmYuH`; IN = V1/Z1 + V2/Z2, ZN = Zth,
  current divider), Exercise 3 (`1CuggMb2o2ypsmQy4zgzn7sKE70JLsvAk`: IN
  ZN I3 Va). LessonItems rows 2–11, Order 1–4 (A) and 1–6 (B); the old four
  files are in Drive's trash. No power in any of them (owner). Checked: 500
  random circuits — superposition sums, Thévenin and Norton I3 equal the
  nodal/mesh results (max relative difference 4e-15); every page renders
  with no KaTeX errors; each exercise marks the right answers ✓ on 15
  random circuits.
- **2026-12-04 21:44** — Portal deployment version 40: Learning space: YouTube
  videos (LessonItems Type VIDEO). Data: 26 VIDEO rows (LessonItems 12–37)
  from the owner's channel @darrelpasalo2393 (channel
  `UCoWBoX0ggStd2WdnMbJCgtw`, 94 videos, EE124 ones only): U1 A Mesh; U1 B
  Superposition, Thévenin, Norton; U2 A–E (instantaneous/average power +
  examples, reactive/apparent + examples, complex power, PF correction,
  max average power transfer); U3 A parallel resonance (+ non-idealities),
  U3 B series resonance + resonance examples; U4 A magnetic circuits Parts
  1–5 and U5 A polyphase Parts 1–2 (videos cover the whole unit — not split
  by topic yet); U7 A z, y, h/g, ABCD parameters. No nodal video and none
  for Unit VI on the channel. Verified after deploying with a temporary
  read-only editor function (removed): the live outline has all 26 videos
  under the right topics.
- **2026-12-04 23:00** — Portal deployment version 41 (owner: "deploy it directly"):
  Lessons Kind SUPP. Data: EE124 Units I–VI each end with "Supplementary
  Problems (Board Exam Problems)" (Lessons rows 35–40, LessonItems 38–43,
  Drive root → Lectures, "EE124 Unit … - Supplementary Problems (Board
  Exam).html"): multiple choice, answer + short solution hidden behind
  "Show answer" (and "Show all answers"); nothing saved. 194 problems —
  I 35, II 30, III 48, IV 5, V 47, VI 29, VII none found. Sources (owner's
  Drive › REVIEWER): "Past Board Exam Problems in EE (all-in-one).pdf"
  (AC circuits, electromagnetism, transformers, power systems — no answer
  key, so every answer was worked out and checked against the choices;
  items whose given choices don't contain the correct result, or whose text
  was garbled/ambiguous, were left out, and two duplicates dropped),
  "August 2024 EE/REE compilation", "ee-april-2023", "EE-ACTUAL-BOARD-
  EXAMS-2014-2019" (only the part the connector could read) and the
  "EE_April_2019" .quiz files (one key there was wrong — 0.04 pu → 25×, not
  16× — corrected). Not used: pure waveform/rms/harmonics items (EE121
  material), scanned PDFs (EE-SEPT-2021, EE-sept-2022: OCR unreadable),
  files over 10 MB (EE 2019, REE EE 2018), refresher/pre-board quizzes and
  review-centre handouts (not board exams). Problem text stays out of this
  public repo.
- **2026-12-04 23:50** — Data only: Supplementary Problems pages rebuilt with
  book-style worked solutions (prose step + displayed equation, boxed final
  answer; KaTeX pre-rendered at build time, so pages are 80–520 KB and the
  larger ones skip `learnItem_`'s 95 KB cache). Six missing numbers in stems
  restored (II-22, III-24/39/44, VI-4/5). New Drive files (Lectures):
  I `1IMv6ldth-GgCpTDi2K2X8V6jfNKL0mvk`, II `1LfAR-6LusH3VO6KtfDfrprSI-JE0fJVQ`,
  III `1stcEq-Ktd9-1PokJhJP5pQWtfe0ZqkiQ`, IV `1ySBeRzgSmgVMS6nu-VKfVuJM765r6v04`,
  V `1tV4vRHD5YLBmf_RltVWzNvDPYb4XPD9-`, VI `1UolqHMIfb5UW3062oe1fG-DtnL3XIC39`
  (LessonItems 38–43); old files trashed.
- **2026-12-04** — Portal deployment version 42: video lectures shown large
  (up to 880 px wide, 16:9) and centred, one per row, title underneath.
- **2026-12-05 00:20** — Data only: EE124 **Unit II learning content**, built
  from the owner's Unit 2 videos (auto-captions read in the browser):
  A Lecture 1 instantaneous/average power + Exercise 1 (series RLC: |Z|, Im,
  θ, pf, P, p max), B reactive/apparent power + power triangle (+ capacitor
  kvar on another supply), C complex power (three loads in different forms),
  D power-factor correction (Qc, C, current before/after), E maximum power
  transfer (Unit I T-network, ZL = Zth*, resistive-only RL = |Zth|).
  LessonItems 44–53 (Drive root → Lectures, "EE124 U2… .html"). Exercises
  use a scalar checker (1%); each marked the right answers ✓ on 15 random
  problems; no KaTeX errors over 20 random examples per lecture.
- **2026-12-05** — Portal deployment version 43: **per-student problem sets**.
  A problem set can take a Drive folder of set PDFs (Assignments `Set
  Files` = JSON list of file IDs, name order; a .zip in the folder is unpacked
  once by `setFilesFromFolder_`). `student.assignment.set` gives each
  student their own set: first request picks the least-used set number and
  records it in master tab `AssignmentSets` (never changes; 50 sets → the
  first 50 students all differ). Student card: "Get my problem set" / "My
  problem set (Set N)"; Submissions list and side-by-side grader show each
  student's set. `ensureColumns_` now also runs on the Assignments tab.
  Data: root → "Problem Sets (per student)" → "EE124 Unit II - 50 sets …"
  (zip of Set-01…Set-50.pdf, 10 problems each, variants of the Unit II
  supplementary problems with new numbers / a different unknown on
  alternate sets) and "EE124 Unit II - Problem Set ANSWER KEY (instructor
  only).pdf" beside it (answers + key intermediate values for all 50 sets).
  The owner creates the problem set (due date, column) and pastes the folder
  link into "A different set for each student". Problem text stays out of
  this repo.
- **2026-12-05 00:30** — Data only: EE124 **Unit III learning content**
  from the owner's Unit 3 videos: A parallel resonance (ideal RLC by
  duality; real coil ∥ C: fr = (1/2π)√(1/LC − R²/L²), Zr = L/RC, Q, BW;
  video example 25 Ω / 0.5 H / 5 μF), B series resonance (fr, Q, BW,
  half-power frequencies, V_C = QV; video examples 5.1.1–5.1.3), C first-
  order RC filters (no video — standard textbook treatment, noted on the
  page). LessonItems 54–59. Exercises ✓ on 15 random problems each.
  Problem sets: root → "Problem Sets (per student)" → "EE124 Unit III - 50
  sets …" (zip, unpacked on the first problem set that uses the folder —
  takes ~2 min once) + "EE124 Unit III - Problem Set ANSWER KEY (instructor
  only).pdf". The Unit II set folder was already unpacked from the editor.
- **2026-12-05 00:50** — Data only: EE124 **Units IV and V learning content**
  from the owner's book *Electrical Circuits II* (Drive › Electrical
  Circuits II › Electrical_Circuits_II.pdf, owner's choice for these two
  units). IV (Ch. 4.4–4.7): A mutual inductance (examples 4.4.1–4.4.3),
  B energy (k ≤ 1), C dot convention / series-parallel coupled coils / mesh
  with M terms / reflected impedance, D ideal transformer. V (Ch. 3.2–3.6):
  A balanced Y/Δ, B 4-wire unbalanced Y + neutral current, C three/two/one
  wattmeter methods, D unbalanced Δ and 3-wire Y (Millman). LessonItems
  60–75. Exercises ✓ on 15 random problems each. **Book erratum found**:
  Example 4.6.3 prints I2 = 0.06∠90.57° but its own equations give
  6/(1 + j100) = 0.06∠−89.43° (numerator should be +6); the lecture shows
  the corrected value with a note. Problem sets: "EE124 Unit IV - 50 sets …"
  and "EE124 Unit V - 50 sets …" (zips, unpacked on first use) + answer keys
  in root → "Problem Sets (per student)".
- **2026-12-05 06:00** — Data only: EE124 **Units VI and VII learning
  content**. VI (no video and the book's Ch. 6–8 are empty title pages, so
  standard textbook treatment + the owner's per-unit / symmetrical-
  components problem set): A per-unit system (bases, change of base, 3-phase
  fault), B symmetrical components (a operator, analysis/synthesis). VII from
  the owner's Unit 7 videos (T-network 200/400/300 Ω, z = [[600, 400],
  [400, 700]]): A z/y/h/g/ABCD parameters, B terminated two-ports (Zin, Zout,
  gains), C series/parallel/cascade. LessonItems 76–85. Exercises ✓ on 15
  random problems each; no KaTeX errors. **Owner's PS key error**: Unit VI
  item 2 (Ia = 30+j40, Ib = 20+j20, Ic = 40−j20) gives I2 = 11.55 + j19.11
  A, not 25 − j4 (the lecture says so). Problem sets: "EE124 Unit VI - 50
  sets …" and "EE124 Unit VII - 50 sets …" (zips, unpacked on first use) +
  answer keys in root → "Problem Sets (per student)". Unit VII sets are
  based on the owner's two-port problem set (no board-exam supplementary
  problems found for Unit VII).
- **2026-12-05 06:40** — App **1.3.0** (versionCode 4): learning space,
  problem sets (own per-student set, upload/replace answer PDF, status and
  score) and the grouped Materials list; also ships the instructor-message
  notifications written for portal version 37. No portal change needed (uses
  existing `student.learn`, `student.learn.item`, `student.assignment.set`,
  `student.assignment.submit`, `student.submission`). Debug build passed CI;
  not run on a device before release.
- **2026-12-05 07:10** — Portal deployment version 44: **instant pages** —
  saved copies + background refresh + prefetch (see "Instant pages"), lecture
  HTML cached in pieces, one Materials read per class page. Tested in
  Chromium with a 400 ms mock server: class/home/topic/item open with no
  spinner after the first load, a changed score redraws after the check,
  writes and token changes clear the copies; `learnHtmlCached_` in Node with
  a 100 KB-per-value cache stub: 640 000-char page → 22 pieces, second read
  without Drive.
- **2026-12-05 07:40** — App **1.3.1** (versionCode 5): "Update available"
  banner on the student home, so later releases reach students without a
  message. Debug build passed CI.
- **2026-12-05 17:30** — Portal deployment version 45: **learning-space
  editing** for the admin (edit page text in place or as HTML source; topics
  and items: rename, reorder, hide/show, delete, add YouTube video, upload a
  page) — no redeploy needed for content any more. Data: every Unit II–VII
  lecture (21 files, LessonItems F44–F84, old files trashed) now carries the
  lecture kit: circuit pictures and interactive figures — Unit V phasor
  diagrams (rotating phasors + waves, V_L = √3 V_p, I_L = √3 I_p, balanced Y/Δ
  calculator, 4-wire neutral current, two-wattmeter readings vs pf, unbalanced
  Δ, Millman neutral shift), Unit IV (flux and k, energy, series/parallel
  coupled coils, reflected impedance, ideal transformer), Unit VI (one-line
  diagram, change of base, operator a, symmetrical components), Unit VII
  (two-port, open/short tests, terminated two-port, interconnections), Units
  II–III (p(t) vs θ, impedance→power triangle, adding loads, pf correction,
  max power transfer, parallel/series resonance, RC filter with live waves).
  Checked: every widget renders with no script errors (Chromium); Example
  3.6.1 P = 15 737 W and 3.5.2 W₁/W₂ reproduce the book; edit round trip
  (frame → regions → server swap → reopen) keeps every widget and equation;
  `learnAdminSave_` in Node with stubs (markers, `<script>` refused,
  unchanged = no write, backup kept).
- **2026-12-07 00:22** — Data only: new **EE124 syllabus** on the June 2026
  VPAA template (Rev 2): 5 COs rewritten with Bloom's verbs (CO1 Units I–II,
  CO2 III, CO3 IV + VII, CO4 V + VI, CO5 lab; the old CO1/CO2 merged, the
  two-port overlap of old CO3/CO5 removed), DLOs in base-form verbs, Chair
  Rigor G. Gabur. Drive (EE124 folder): `1tAtsWkFYRdSMgXUWlJxKDptsBE-JxHv7`
  (.docx), `1bcSylv5O9X_r1YH5EFq9S4gncIC2DJ77` (.pdf). Added as a **hidden**
  Syllabus material to BSEE 2-A and 2-B (Materials rows 29–30) until the
  owner shows it. Built by keeping the template's header/footer/styles and
  writing a new body (the header's typed "of 9" is now a NUMPAGES field).
- **2026-12-07 00:39** — Portal deployment version 46 (live; /exec sign-in page checked): **learning progress**
  (% per unit for students and admin), **unit self-assessment** (opens at
  100%, 1–5 per "I can …" statement, ≤ 3 → redo advice with the linked
  exercises), **unit lock** (next unit opens after the self-assessment;
  admin Unlock), unit self-assessments feed the indirect part of the Course
  Assessment Data Sheet. Data: master tab UnitOutcomes (28 statements for
  EE124 Units I–VII, from the new syllabus DLOs, CO1–CO4); 10 new concept
  checks (LessonItems 86–95: U1A-E3, U2A-E2, U3B-E2, U3C-E2, U3C-E3, U4C-E2,
  U5A-E2, U6A-E2, U6B-E2, U7A-E2) so every statement has practice. Tested:
  Learn.js in Node with stubs (counting, lock chain, unlock, setting off,
  latest answer counts, indirect per CO, workbook replacement); the UI in
  Chromium with mocks (card, unit, exercise pass → mark, dialog → assess,
  advice, admin table, Unlock); every concept check 40 random sets (all
  answers right → "All 5 correct", distinct choices, no NaN) and the pass
  reporter (fires once; not after Show answers) on concept checks and on two
  existing exercises.
- **2026-12-07 01:05** — Data only: **EE124 Course Outcome Assessment
  Workbooks** (department-template layout), made from the EE121 BSEE 2A
  section workbook by a temporary editor function (removed; the portal code
  is back to the committed version): all-sections
  `14pYlkk-7eeYU16_gARFPAtManekNGz26mt7kxkmxZXc` (linked on both EE124
  classes, Sections column O), BSEE 2-A `1n0EK5Jtm08gwjRlGIQs678o6WOYEBZ5gGd9gXGSOgqA`,
  BSEE 2-B `1WfarOWz0c_VUN4j0QyGF8ngDC1taMUT2Ml5jAPVNT3s`. Setup: CO1–CO4 of
  the new syllabus; items ME (CO1 37.5 / CO2 25 / CO3 37.5 by unit hours),
  FE (CO3 25 / CO4 75), UE1–UE7 (one per unit: CO1 CO1 CO2 CO3 CO4 CO4 CO3),
  PS (18.75 / 12.5 / 31.25 / 37.5); portal column names "Midterm Exam",
  "Final Exam", "Unit Exam No. 1"–"No. 7", "Problem Set" (Setup column I).
  Restructured for 4 COs: Class Record (ME1–3, FE1–2, UE1–7, PS1–4), Plan
  (CO4 block + unit table Units 1–7, 64 h), Direct (CO4 block R:V), Indirect
  (CO4 columns), Comparison, all four charts. IMPORTRANGE access allowed for
  both class sheets (21 students). Survey Import cleared and the copied tab
  of EE121 survey responses deleted; Survey Items = the 28 unit statements;
  no Google Form (indirect comes from the portal's unit self-assessments).
- **2026-12-07 01:02** — Data only: the EE124 syllabus material (Materials
  rows 29–30) set to Shown for BSEE 2-A and 2-B (owner's request).
- **2026-12-07 02:30** — Data only: EE124 enrolment of everyone who passed
  EE121 (workbook Final Grade PASSED, or a CONDITIONAL who scored ≥ 25/50 on
  Removal Exam or Removal Exam 2). Written straight to the class sheets'
  Grades tabs (IDs as text) + master Enrollments rows (same result as
  `enrollStudents_`). BSEE 2-A +13 (Amigo, Bartolome, Magno, Manzano, Sugui,
  Tañeca; removal passers Agcaoili, Ladia, Pascua, Putulan; and from 2B, owner's
  request, Turingan, Dalo, Gatdula) → 27. BSEE 2-B +10 removal passers
  (Agbayani, Andrada, Padayao, Prenicolas, Regacho, Ruiz, Sanchez J., Tadena,
  Tubera, Ulep) → 17. Not enrolled: failed / INC / dropped, and Fernandez
  (Jeremi Kale) — removal passed but lab INC.
- **2026-12-07 09:50** — Data only: EE124 rosters matched to the university's
  official class lists (MMSU Roster, as of 2026-12-07). BSEE 2-A → 20:
  removed Darisan, Benzon, Sugui, Agcaoili, Pascua, Putulan, Turingan,
  Gatdula; Tubera moved in from 2-B. BSEE 2-B → 15: removed Tadena (and
  Tubera, moved). Grades tabs and master Enrollments rewritten. On the
  official 2-A list but with no portal account: **Villacentino, Angelie
  Acoba (24-050265)** — not enrolled until an account exists.
- **2026-12-08 11:29** — Portal deployment versions 47 + 48: problem-set
  **late penalty** (points per minute late, typed score kept, gradebook gets
  the score after the deduction) and a self-assessment row under every unit
  in the learning-space outline. Tested: late-penalty logic in Node with
  stubs (on time, 1 s / 60 s / 61 s late, 0 floor, no double deduction);
  student card, grader and outline in Chromium with mock data; after
  deploying, a temporary read-only editor function (removed) read Problem
  Set 1 for a real 2-A student and the 2-B submissions list.
  Data: **EE124 Problem Set 1** (Unit I) in BSEE 2-A and 2-B, due
  2026-12-14 12:00, late accepted at −0.5 point per minute, new column
  "Problem Set 1" (max 100, weight 0), 50 per-student sets — created by a
  temporary editor function calling `createAssignment_` (removed). Sets:
  root → "Problem Sets (per student)" → "EE124 Unit I - 50 sets (give this
  folder to the problem set)" (`1aAVwn1eD1_xMNVpwjO-gj4QHdATEX2ge`, zip
  unpacked) + "EE124 Unit I - Problem Set ANSWER KEY (instructor only).pdf"
  (`1qwR059RmKbELqrO6ECn5jmTYvaN3y-qO`). 10 problems × 10 points, each
  tagged with the Unit I outcome it serves (1: KCL/KVL equations in matrix
  form; 2: node/mesh solutions, current-source nodal, time-domain RLC; 3:
  Thévenin/Norton at node 2; 4: superposition on a T-network, load current
  from the Thévenin equivalent). Every answer re-checked by an independent
  MNA solver (21 checks × 50 sets, all match; no duplicate sets). Generator
  is not in this repo (problem text stays private).
  Not done yet: the GitHub Pages short link
  (kindar29.github.io/ee-grades-android) returns 404 — Pages appears to be
  switched off; the owner must re-enable it (Settings → Pages → main /docs).
- **2026-12-09 07:16** — Portal deployment version 49: **attendance**
  (`Attendance.js`, routes in `Api.js`, App.html + Styles.html). Owner's
  choices: check-in by a code shown in class, each code valid 2 minutes,
  late after 15 minutes, no bearing on grades. Data: master tab
  AttendanceSchedule — BSEE 2-B Mon/Tue/Wed 07:00–08:00 + Mon 17:00–18:00;
  BSEE 2-A Tue 12:00–14:00, Tue 17:00–18:00, Wed 13:00–14:00 (AM/PM read by
  Claude, confirmed by the owner); Sections Schedule text updated to
  "7-8/5-6 MTW/M" (2-B) and "12-2/5-6/1-2 T/T/W" (2-A). Tested: Node with
  stubs (slots per weekday, on time / exactly 15:00 / 16 min late, current
  and previous code within 20 s, older codes refused, 5 wrong tries, close /
  reopen, absent counts, enrolment check); Chromium with mocks (student
  card, admin record, code screen); browser HMAC = Node HMAC = Apps Script
  (`attCode_('abc', 123)` = 4430). A temporary read-only editor function
  (removed) read both real classes: 15 and 21 students, today's slots right.
- **2026-12-09 08:38** — Portal deployment version 50: attendance codes last
  **15 minutes**; late is counted from when check-in was started if it was
  started after the scheduled time; **exercises keep their numbers and the
  typed answers** through reloads (portal and app 1.3.x, no app update).
  Data: today's BSEE 2-B meeting (opened 07:28) — all 15 check-ins set to ON
  TIME (Attendance F2:F16), owner: they were on time, check-in was started
  late. Tested: attendance in Node (25 checks incl. opened-late rule);
  every exercise page (31 files) in Chromium — reload gives the same problem
  and answers, "New" gives a new one that also survives a reload — in the
  portal's sandboxed frame and the app's way (own localStorage); after
  deploying, a temporary read-only editor function (removed) confirmed a
  real student's exercise carries the keeper and a lecture does not.
- **2026-12-09 08:50** — Data only: **EE124 problem sets for Units II–VII
  rebuilt** (owner: they must include problems like his board-exam
  supplementary problems and items for the learning outcomes). 50 sets per
  unit, 10 problems × 10 points, every problem tagged with its unit outcome;
  board-exam-type problems (new numbers, same kind as the unit's
  supplementary problems) marked: II 8, III 6, IV 6, V 9, VI 8, VII 0 (the
  owner's reviewer has no two-port board problems). Each answer is checked
  inside its generator by a second method (e.g. S = VI* vs ΣI²R, full-circuit
  solve vs Thévenin, wattmeter phasors vs √3VLIL cos(30°±θ), sequence
  analysis vs synthesis, nodal T-network vs z formulas); 0 failures in
  300 sets. New Drive folders in root → "Problem Sets (per student)":
  "EE124 Unit II - Problem Set 2 - 50 sets, outcomes + board-exam type (use
  this folder)" … Unit VII (zips, unpacked on first use) + "… ANSWER KEY
  (instructor only, 2026-12-09).pdf" beside them. The Dec 4–5 set folders
  are superseded (not deleted). Not posted yet: due dates not given.
  Generators kept out of this repo (problem text stays private).
- **2026-12-09 10:30** — Portal deployment version 51: **typed final answers
  + automatic grading** for problem sets (`AutoGrade.js`, see its note; owner:
  type answers + PDF, 50 items × 2 points for Units II–VII, no partial credit,
  within 1%, Unit I stays 10 × 10). Data: Units II–VII rebuilt as **50 items
  per set** with a boxed solution space per problem and an answer line per
  item (8–9 pages a set), 0 failed second-method checks over 300 sets and 3
  extra seeds; every one of 10 062 item values matched the earlier checked
  answers. New Drive folders (root → Problem Sets (per student)), each with the
  set zip + `answer-key.json`; keys (PDF) beside them: II
  `150iqcsP4GguxwT7YTjl7rLOTfZgpv0hV`, III `1Gbl6S-6CYRgB1adKyd6Pwy_50jYzMg1h`,
  IV `1TFWE7rFRUrY1yLCJGuoCRGnKsX-PJNA1`, V `1v2mw_7cnVUU6fw7lW0kezryWK6NJCktA`,
  VI `1mSo9SgU5mdiMgSCMYeeHMgGCrfIsHAEV`, VII `1C5xa-umdjb5-_0fmqn1Cbg0s9oqjPsT4`.
  The 08:50 10-item folders were trashed (never posted). Unit I: key
  `1PL8XO-2OJnY0h0LqNug7jJcdlQiLV8ex` in its set folder, Assignments column
  `Answer Key` added and set for both Problem Set 1 rows, instructions mention
  typed answers. Bank zip `1xlBkLW1ESSsP_zGdR2SFRHZ4sEOnK7jd`. Tested: grader
  in Node on all 15 500 items of the 7 keys (right answers typed polar and
  rectangular all ✓, 3%/3° off all ✗ except dB answers, which have a ±0.1 dB
  band), save/late/lock/grade flow with stubs, UI in Chromium with mocks.

- **2026-12-10 16:40** — Data only: EE124 BSEE 2-A matched to the owner's new
  official roster (30): enrolled Agcaoili Z. (25-050366), Benzon, Calizo,
  Darisan, Fernandez (Jeremi Kale), Gatdula, Pascua, Putulan, Turingan
  (Grades rows 23–31 + master Enrollments; Sections Enrolled = 30). The other
  21 (incl. Villacentino, 24-050265) were already enrolled; nobody removed.
- **2026-12-10 16:45** — Data only: EE124 BSEE 2-B matched to the owner's new
  official roster (16): enrolled Tadena (25-050459; removed 2026-12-07);
  the other 15 already enrolled; Sections Enrolled = 16.
- **2026-12-10 23:05** — Data only (live at once): **Units II–VII learning
  space expanded** (see "More practice in Units II–VII"). 21 lecture pages
  rebuilt as new Drive files (LessonItems F44–F84 now point to them; the Dec 5
  files are kept for rollback), 21 "Practical problems" exercises and 6 "Key
  terms" activities (LessonItems rows 96–122), 6 Lessons rows (★ Key Terms,
  rows 41–46), UnitOutcomes D6:F29 rephrased with Bloom's verbs and linked to
  the new exercises. Tested in Chromium with a local KaTeX: all 21 pages, every
  worked example regenerated 15× per method — no script or KaTeX errors, no
  NaN; every practical exercise 25 random problems × right answers → "All N
  correct" (pass message fires) and 5%/5° off → rejected; keeper reload keeps
  the problem and typed answer; every Key-terms page solved 5×. Unit progress
  % drops for students who had finished a unit (more items count).
- **2026-12-10 23:40** — Data only (live at once): Units II–VII lecture pages
  now show **one desired learning outcome per topic** (owner: the 3–4 per
  topic were too many). Only the goals block changed (checked: every page is
  otherwise byte-identical). New Drive files "… (Dec 2026, v2).html" in
  LessonItems F44–F84 (lecture rows); the 23:05 files are in Drive's trash,
  the Dec 5 files are still kept. Unit self-assessment statements
  (UnitOutcomes) unchanged.
- **2026-12-10 23:45** — Data only: the same 21 topic DLOs everywhere (owner:
  "these are DLOs, not COs"; the 5 COs are unchanged). **Syllabus** (Rev 2
  template, Units II–VII DLO cells only; rebuilt with the Dec 7 builder, 12
  pages): new Drive files in the EE124 folder — .pdf
  `1FJ1f6-3_aGLPfVAP-qBPzifdK1rZhOYd` (Materials rows 29–30 now point to it),
  .docx `11dED6p9n6SehH_qgsd6FSXaqQVh6bl__`; the Dec 7 files are kept.
  **Unit self-assessment**: UnitOutcomes rows 6–26 = one "I can …" statement
  per topic (Units II–VII: 5/3/4/4/2/3), each with its topic's exercises as
  Practice; rows 27–29 cleared. No student had rated Units II–VII yet, so no
  ratings changed meaning. The three EE124 assessment workbooks' Survey
  Items (rows 24–44) match. Unit I unchanged.
- **2026-12-10 23:50** — Data only: U6A DLO is per-unit conversion only
  (owner: no three-phase fault): "Convert voltages, currents, impedances and
  power between actual and per-unit values, given the base values or a
  single-line diagram." Lecture page (LessonItems F76
  `1LB02vI6-V6OluWnIcSrJy2s0TOBwbGkP`), syllabus, UnitOutcomes row 22 and the
  workbooks' Survey Items row 40. The U6A lecture, its exercises and the
  Unit VI problem set still include fault calculations.
- **2026-12-11 00:25** — Data only (live at once): **givens as paragraphs**
  in every lecture example and exercise question, Units I–VII (owner: no
  tables of loads/supply, "just like my book"); 21 Unit II–VII lectures,
  5 Unit I lectures and 26 exercises re-uploaded (LessonItems F2:F11,
  F44:F85). **U6A reworked**: three-phase fault removed (title "1. The
  per-unit system"), new sections on actual ↔ per unit, reading a single-line
  diagram with IEC and ANSI symbols, voltage zones, the per-unit impedance
  diagram; 5 worked examples (actual→pu, pu→actual, zone bases, whole SLD,
  change of base); Exercise 1 is now "Per-unit values from a single-line
  diagram" (11 unknowns, IEC/ANSI toggle); Practical problems and the Unit VI
  Key-terms activity updated (FAULT → ZONE). **Unit VI problem set** rebuilt
  without fault items (50 sets × 50 items, 0 failed checks; zip,
  answer-key.json and KEY.pdf replaced; not posted yet). Kit: `w_sld.js`,
  `p.given` style. Checked in Chromium: all 21 lectures no script/KaTeX
  errors or NaN; every page shows a paragraph and no given table over 12 new
  problems; U6A exercise right answers → "All 11 correct" 25/25, keeper +
  pass reporter on the new Practical problems. Unit VI supplementary (board)
  problems still include ~7 fault items — not changed, owner to decide.
  Portal fix still waiting for deployment: lesson frame growing 4 px/s
  (commit "stop the lesson frame from growing forever").
- **2026-12-11 11:45** — Portal deployment **version 51 is live** (the
  2026-12-09 10:30 entry's typed answers + automatic grading, plus the lesson
  frame fix: learning-space pages no longer grow 4 px a second). Deployed in
  the editor from the pinned psauto commit (raw GitHub → Monaco models; new
  file AutoGrade); the editor had matched main before; afterwards a Drive
  export of the project matched the repo in all 28 files; /exec sign-in page
  checked.

- **2026-12-11 12:20** — Data only: **no fault content left in Unit VI**
  (owner: "remove all fault"). Supplementary VI: the 9 fault / short-circuit
  / open-conductor problems removed, 20 left (LessonItems E43:F43, new file
  `1ZDtqjZQVgedfLd3xdFHBcQq8D4aLlkEv`); U6A/U6B lectures and exercises
  re-uploaded without the unused fault code, U6B quiz option and U6B
  "In practice" box reworded, SLD motor note reworded (LessonItems F76:F79 →
  `1uk55jhePxHYySseYWZrs0DEXEEnkx7Z_`, `1D35IAcBlC7s3TT7sLQnp1VDxRcoRmvaU`,
  `1zVuBDVTsbgc4jOnM4nrZo0cYpZoS-Vzx`, `1lCeS6RRgoGPqkPWjEe0bA8qfDdMY7KjI`;
  old files trashed). Checked in Chromium: no script/KaTeX errors, U6A
  Exercise 1 right answers → all correct 25/25. **EE124 Problem Sets 2–7
  posted** in BSEE 2-A and 2-B (Assignments rows 5–16; temporary editor
  function calling `createAssignment_`, removed; a Drive export afterwards
  matched the repo in all 28 files). Due one week after each unit ends on
  the syllabus calendar (week 1 = Mon 2026-12-07; holidays not considered,
  owner calls them tentative): PS2 (Unit II) 2027-01-03 23:59, PS3 (III)
  01-17, PS4 (IV) 02-07, PS5 (V) 03-14, PS6 (VI) 03-28, PS7 (VII) 04-11, all
  23:59. Each: 50 per-student sets (zips unpacked), `answer-key.json` as
  Answer Key, 50 typed items × 2 points, late accepted at −0.5 point per
  minute, new gradebook column "Problem Set N" (max 100, weight 0), shown.
  Problem Set 1 left at 2026-12-14 12:00.
- **2026-12-13 21:16** — Portal deployment **version 52** (speed):
  per-request table reuse + versioned CacheService copies of the rarely
  changed master tabs (see "Table cache" under Rules); `TIMING` log line per
  action. Owner's timings before: login 5 s, dashboard 4 s, class 10 s (also
  on a repeat visit), direct assessment 14 s, learning-space topic/item 6 s.
  Tested in Node with stubbed Sheets/Cache (23 checks: one read per request,
  cross-request hit, read-after-write, append/update seen by the next
  request, hand edit shown after `clearTableCache()`, hand row delete and
  hand re-sort detected, lock reads the sheet, write/read race never serves
  the old copy, Dates kept, 100 KB pieces).
  Deployed from the pinned commit 41bd8f5 (editor matched main first; a Drive
  export afterwards matched the repo in all 28 files). Checked live: /exec
  loads; `ping` 2.2 s and `portal` 2.0–2.9 s — ~2 s is Apps Script's fixed
  cost per call (ping reads no sheet), so no request can go below that.
- **2026-12-13 21:45** — Portal deployment version 53: problem-set **unit
  gate** (see Submissions note; owner's choice: 100% progress + unit
  self-assessment, PS1 included). Data: Assignments column P `Unit No`
  (PS1–PS7 → 1–7, both sections); PS2–PS7 set Open = FALSE (owner: "don't
  post all yet") — PS1 stays shown, now locked until Unit I is finished.
  Tested: gate logic with stubs (partial, 100% without / with
  self-assessment, unit without statements, no Unit No, preview), locked
  card has no buttons; table-cache tests still 23/23.
- **2026-12-16 10:20** — Data: the three EE124 assessment workbooks count
  **Problem Sets 1–7 separately** (Setup items PS1–PS7 → portal columns
  "Problem Set 1"…"7", CO by unit: PS1/PS2 CO1, PS3 CO2, PS4/PS7 CO3,
  PS5/PS6 CO4; equal shares of the 10% PS component). The old single item
  "Problem Set" matched no portal column, so no PS score ever reached the
  workbooks. Class Record tab: 6 columns inserted (PS block AD:AQ, %PS AR,
  SEM GRADE AS). Checked: PS1 scores show in Class Record and Direct
  Assessment (CO1) in all three. Portal deployment version 54: correct
  answers under each ✗ after grading; identical late re-save not late;
  latest answer/submission rows picked by time (the text compare put a
  Sunday save after a Monday one); the unit gate never blocks a student who
  already has work in. Tested in Node with stubs (6 checks) + cache 23/23.
- **2026-12-20** — App **1.4.0** (versionCode 6): learning progress (lectures
  opened / exercises passed are recorded, unit %, lock, unit
  self-assessment), problem-set unit gate message, typed final answers with
  graded ✓/✗ and correct values, attendance check-in. No portal change.
  Pass reporter checked in Chrome (fires once; not after Show answers; again
  allowed after New). Debug build: see CI.
- **2026-12-20 18:40** — App **1.5.0** (versionCode 7) on branch `app15`,
  NOT merged/released yet: the full portal inside the app (see Android notes)
  for exams, messages and the whole admin area. Portal App.html "INSIDE THE
  APP" block (in-app sign-in, downloads, sign-out) committed but **not
  deployed** — no browser on the owner's computer was reachable. Debug build
  passed CI. Checked in Chrome with a mock `EEApp`: a blob download becomes a
  save message, sign-out goes to the app; `node --check` on App.html's script.
  Release order: deploy the portal (version 55), then merge `app15`.
- **2026-12-20 19:41** — CI: branch test builds also published as
  pre-release `test-<branch>`; `test-app15` (1.5.0 debug) sent to the owner.
  `releases/latest` still v1.4.0.
- **2026-12-22 08:52** — 1.5.0 test (branch `app15`): owner's tablet showed
  the portal stuck in a ~150-px strip under Google's banner (the iframe's
  default height). Fix: the portal WebView gets MATCH_PARENT layout params and
  loads only after its first real layout. New `test-app15` build sent; still
  not released, portal still not deployed.
- **2026-12-22 09:40** — 1.5.0 (branch `app15`, unreleased): in-app update
  prompt (see Android notes). Only users on 1.5.0+ get it; 1.4.x still has
  the home-page banner.
- **2026-12-22 13:40** — Data only (live within ~10 min, no deployment):
  U6A lecture "Reading a single-line diagram" gained **"From the drawing to
  the real thing"** (owner's request): five cards G → step-up T → line →
  step-down T → motor, each a photo of the real equipment with its IEC symbol
  and what to read from it, then the same system as an SLD numbered 1–5.
  Photos hotlinked from Wikimedia Commons (`Special:FilePath/…?width=480`:
  Tourgroup1940.jpg PD, Electrical_Substation.JPG PD,
  Electric_power_transmission.jpg, Pylon_transformer_in_Syria.jpg CC BY 3.0
  DE, Silniki_by_Zureks.jpg) with credits; each card has a drawn fallback
  under the photo (`onerror` removes a photo that doesn't load), so nothing
  shows broken offline. Commons was unreachable from Claude's session, so
  the photos themselves were not seen before publishing. New Drive file
  `16W3lmpNZapcgF7BgrhAjaGynMsn25Thq` (v5) in LessonItems F76 (E76 summary
  updated); v4 `1uk55jhePxHYySseYWZrs0DEXEEnkx7Z_` kept for rollback.
- **2026-12-22 14:20** — Data only: U6A "From the drawing to the real thing"
  redone as **one connected picture** (owner: "actual interconnection … a
  picture, not just images"): an inline SVG scene — power plant (cut away:
  turbine + generator) → step-up transformer → gantry → transmission towers →
  substation step-down transformer → factory (cut away: motor + pump), all
  wired with three colour-coded phases, zone bands (13.8 / 230 / 4.16 kV),
  "3 wires = 1 line" callout — with the IEC single-line diagram drawn
  underneath and dashed arrows from each item to its symbol, plus a numbered
  list of what to read from each. No external images any more (the v5
  Wikimedia photo cards were removed). Scrolls sideways on phones (hint
  shown under 780 px). Checked in Chrome, light and dark, 860 and 390 px.
  New Drive file `1pkoviNLnQBKHalUk6gKke61fXyqI8cQ3` (v6) in LessonItems F76;
  v5 `16W3lmpNZapcgF7BgrhAjaGynMsn25Thq` and v4 kept for rollback.
- **2026-12-22 14:30** — Data only: U6A gained a **3-D simulator** "from
  generation to utilization" (owner: 3-D, animated current flow, real
  switches, change source voltage / Δ–Y connections / motor size). three.js
  r128 from cdnjs, built by `tools/lecture-kit/w_sr3d.js` (copy of the
  script at the end of the page, outside the `E:` markers): power plant
  (turbine + generator) → metal-clad **generator breaker** → T1 → live-tank
  **HV breaker** → gantry → towers → gantry → **disconnect switch** (blades
  swing up) → T2 → **fuse cutouts** → factory motor + pump; dots run along
  each conductor, speed ∝ √(amperes) (fastest in the 4.16 kV zone).
  Controls: generator kV 12–15, load 0–40 MW, pf 0.6–1, T1/T2 Δ–Y · Y–Δ ·
  Y–Y · Δ–Δ, device buttons (or tap the lamps/blades/fuses; red = closed,
  green = open). Model: 100 MVA base, zone bases 13.8/230/4.16 kV, T1 50 MVA
  X 10 %, line 100 km 0.05+j0.40 Ω/km, T2 30 MVA X 8 %, constant-power load
  iterated (collapse below 0.45 pu); table of actual/pu voltage and angle
  (HV leads 30° in Δ–Y/Y–Δ, ANSI) and current per zone, generator P/Q, line
  loss, T1/T2 loading, winding V/I for Y vs Δ; warnings for < 90 % motor
  voltage, overload, collapse; the disconnect refuses to open under load.
  The simulator lives in an empty `<div class="eew" id="sr3d">` that the
  script fills, so "✎ Edit page" (which empties `.eew`) can't break it. The
  flat picture + SLD (v6) stays below as a fallback. Checked in headless
  Chrome (SwiftShader WebGL, local three r128): no errors; 15 MW → 13.8 kV
  784 A / 225.0 kV ∠28.2° 47 A / 3.916 kV 0.941 pu 2.60 kA, 33 kW loss,
  T2 62 %; DS interlock; 28 MW Y–Y → no shift, 87 % warning, T2 126 %.
  New Drive file `1HTd8o4DfG9wFjGHJurFdy0ewAfMLTAcF` (v7) in LessonItems
  F76 (E76 updated); v6 `1pkoviNLnQBKHalUk6gKke61fXyqI8cQ3` kept.

