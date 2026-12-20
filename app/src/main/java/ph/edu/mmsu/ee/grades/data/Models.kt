package ph.edu.mmsu.ee.grades.data

import kotlinx.serialization.Serializable

/*
 * These mirror the objects the Apps Script backend already returns.
 * Every field carries a default, and the parser is configured with
 * ignoreUnknownKeys + coerceInputValues, so the app keeps working if the
 * server grows a field, drops one, or sends null where a value was expected.
 */

@Serializable
data class Profile(
    val role: String = "student",
    val id: String = "",
    val name: String = "",
    val lastName: String = "",
    val firstName: String = "",
    val program: String = "",
    val yearLevel: String = "",
    val email: String = "",
    val emailVerified: Boolean = false,
    val adminRole: String = ""
) {
    val isAdmin: Boolean get() = role == "admin"

    /** "AB" from "Ana Bautista" — used for the avatar bubble. */
    val initials: String
        get() {
            val source = if (name.isNotBlank()) name else id
            val parts = source.trim().split(" ").filter { it.isNotBlank() }
            return when {
                parts.isEmpty() -> "?"
                parts.size == 1 -> parts[0].take(2).uppercase()
                else -> (parts.first().take(1) + parts.last().take(1)).uppercase()
            }
        }
}

@Serializable
data class Semester(
    val id: String = "",
    val name: String = "",
    val schoolYear: String = "",
    val term: String = "",
    val active: Boolean = false
)

/** One class. Used for a student's enrolled classes and an admin's section list. */
@Serializable
data class ClassSummary(
    val id: String = "",
    val name: String = "",
    val subjectId: String = "",
    val subjectCode: String = "",
    val subjectTitle: String = "",
    val units: Double? = null,
    val semesterId: String = "",
    val semesterName: String = "",
    val instructor: String = "",
    val schedule: String = "",
    val room: String = "",
    val status: String = "Active",
    val enrolled: Int = 0,
    val lastSynced: String = ""
)

/** The trimmed section object returned inside student.class. */
@Serializable
data class ClassSection(
    val id: String = "",
    val name: String = "",
    val subjectCode: String = "",
    val subjectTitle: String = "",
    val units: Double? = null,
    val semesterName: String = "",
    val instructor: String = "",
    val schedule: String = "",
    val room: String = ""
)

/**
 * Output of computeGrade_. earned/possible/percent/grade are null when the
 * administrator has hidden running grades, or when nothing is recorded yet.
 */
@Serializable
data class Grade(
    val mode: String = "points",
    val earned: Double? = null,
    val possible: Double? = null,
    val percent: Double? = null,
    val grade: Double? = null,
    val remark: String = "",
    val recorded: Int = 0,
    val items: Int = 0,
    val weightCovered: Double? = null,
    val weightTotal: Double? = null
) {
    val hasResult: Boolean get() = percent != null
}

/** One assessment as a student sees it: their score plus optional class stats. */
@Serializable
data class ClassItem(
    val id: String = "",
    val name: String = "",
    val type: String = "Other",
    val max: Double = 100.0,
    val weight: Double = 0.0,
    val date: String = "",
    val score: Double? = null,
    val percent: Double? = null,
    val classAverage: Double? = null,
    val classHigh: Double? = null,
    val recordedCount: Int? = null
) {
    val isRecorded: Boolean get() = score != null
}

@Serializable
data class LoginResult(
    val token: String = "",
    val profile: Profile = Profile(),
    val mustChangePassword: Boolean = false,
    val mustVerifyEmail: Boolean = false
)

@Serializable
data class SessionInfo(
    val profile: Profile = Profile(),
    val mustChangePassword: Boolean = false,
    val mustVerifyEmail: Boolean = false
)

/** `account.email.send` reply: where the code went (masked) and how long it lasts. */
@Serializable
data class EmailCodeSent(
    val sentTo: String = "",
    val minutes: Int = 30
)

/** `account.email.verify` reply. */
@Serializable
data class EmailVerified(
    val done: Boolean = false,
    val profile: Profile = Profile()
)

@Serializable
data class TokenOnly(
    val token: String = ""
)

/* ------------------------------ new scores ------------------------------ */

/** Reply to "student.updates": every published score the student has. */
@Serializable
data class ScoreUpdates(
    val classes: List<UpdateClass> = emptyList(),
    val scores: List<ScoreEntry> = emptyList(),
    /** Messages from the instructor (portal 37+); older portals leave it out. */
    val messages: List<UpdateMessage> = emptyList(),
    val failed: Int = 0
)

/** One message the instructor sent from the portal ("✉ Message students"). */
@Serializable
data class UpdateMessage(
    val id: String = "",
    val sectionId: String = "",
    val subject: String = "",
    val body: String = "",
    val sentAt: String = "",
    val read: Boolean = false
)

@Serializable
data class UpdateClass(
    val id: String = "",
    val subjectCode: String = "",
    val subjectTitle: String = "",
    val name: String = ""
) {
    /** "EE 124" if there is a code, else the title, else the section name. */
    val label: String
        get() = subjectCode.ifBlank { subjectTitle.ifBlank { name } }
}

@Serializable
data class ScoreEntry(
    val sectionId: String = "",
    val id: String = "",
    val name: String = "",
    val score: Double = 0.0,
    val max: Double = 100.0
)

/** One score the student has not been told about yet. */
data class NewScore(
    val sectionId: String,
    val classLabel: String,
    val name: String,
    val score: Double,
    val max: Double
)

/** Reply to "forgotPassword": a message that never says whether the account exists. */
@Serializable
data class MessageOnly(
    val message: String = ""
)

@Serializable
data class PortalInfo(
    val ready: Boolean = false,
    val title: String = "Electrical Engineering",
    val subtitle: String = "Student Grades Portal",
    val announcement: String = "",
    val contactEmail: String = "",
    val allowPasswordChange: Boolean = true,
    /** Portal setting REGISTRATION_OPEN: show "Create your account". */
    val registrationOpen: Boolean = false
)

/* ------------------------------ registration ------------------------------ */

/** `register.options`: what the new-student form may offer. */
@Serializable
data class RegistrationOptions(
    val open: Boolean = false,
    val programs: List<String> = emptyList(),
    val years: List<String> = emptyList(),
    val classes: List<RegClass> = emptyList(),
    val minPassword: Int = 6
)

/** One class of the active semester a new student may tick. */
@Serializable
data class RegClass(
    val id: String = "",
    val subject: String = "",
    val title: String = "",
    val section: String = "",
    val schedule: String = "",
    val instructor: String = ""
)

/** `register.verify` reply. */
@Serializable
data class RegistrationDone(
    val done: Boolean = false,
    val studentId: String = "",
    val enrolled: Int = 0,
    val problems: List<String> = emptyList()
)

@Serializable
data class StudentHome(
    val profile: Profile = Profile(),
    val semesters: List<Semester> = emptyList(),
    val activeSemesterId: String = "",
    val classes: List<ClassSummary> = emptyList(),
    val announcement: String = "",
    val contactEmail: String = "",
    val showRunningGrade: Boolean = true,
    val showClassAverage: Boolean = true,
    val allowPasswordChange: Boolean = true
)

@Serializable
data class StudentClass(
    val section: ClassSection = ClassSection(),
    val items: List<ClassItem> = emptyList(),
    val classSize: Int = 0,
    val grade: Grade = Grade(),
    val showRunningGrade: Boolean = true,
    val showClassAverage: Boolean = true,
    /** Course-outcome self-assessment survey, or null when the class has none. */
    val survey: Survey? = null,
    /** Syllabus / TOS PDFs the admin made visible (portal `courseFilesFor_`). */
    val files: List<CourseFile> = emptyList(),
    /** Released materials with type and week/unit group (portal 19+). */
    val materials: List<Material> = emptyList(),
    /** Open problem sets (portal "assignments"). */
    val assignments: List<ProblemSet> = emptyList()
)

/** One released material: module, problem set, syllabus, TOS or other. */
@Serializable
data class Material(
    val id: String = "",
    val type: String = "",
    val typeLabel: String = "",
    val title: String = "",
    val group: String = "",
    val order: Double = 0.0,
    val name: String = "",
    val size: Long = 0,
    val uploaded: String = ""
)

/** A problem set as the student sees it (portal `studentAssignments_`). */
@Serializable
data class ProblemSet(
    val id: String = "",
    val title: String = "",
    val instructions: String = "",
    /** Material ID of the shared problem-set PDF, when there is one. */
    val materialId: String = "",
    /** Number of per-student versions; 0 = everyone gets the same PDF. */
    val sets: Int = 0,
    val mySet: Int? = null,
    val dueAt: String = "",
    val allowLate: Boolean = false,
    val pastDue: Boolean = false,
    val canSubmit: Boolean = true,
    /** Non-blank while the student must finish the unit first (portal 53+): the message to show. */
    val locked: String = "",
    /** True when the final answers are typed in and graded automatically. */
    val typed: Boolean = false,
    val answers: AnswersStatus? = null,
    val submission: Submission? = null,
    val score: Double? = null,
    val max: Double? = null
)

/** The student's typed answers for one problem set (portal `answersOut_`). */
@Serializable
data class AnswersStatus(
    val savedAt: String = "",
    val late: Boolean = false,
    val minutesLate: Int = 0,
    val graded: Boolean = false,
    val correct: Int? = null,
    val score: Double? = null,
    /** 1 = right, 0 = wrong, per item, once graded. */
    val marks: List<Int>? = null,
    val filled: Int = 0
)

/** One answer box: label (may hold <sub>), unit, kind num|ang|cx|pf|ch, choices for ch. */
@Serializable
data class AnswerField(
    val l: String = "",
    val u: String = "",
    val k: String = "num",
    val o: List<String> = emptyList()
)

/** `student.answers`: the answer form of the student's own set. */
@Serializable
data class AnswerForm(
    val assignmentId: String = "",
    val title: String = "",
    val setNo: Int = 1,
    val dueAt: String = "",
    val pastDue: Boolean = false,
    val allowLate: Boolean = false,
    val latePenalty: Double = 0.0,
    val points: Double = 0.0,
    val items: List<List<AnswerField>> = emptyList(),
    val answers: List<List<String>>? = null,
    val saved: AnswersStatus? = null,
    val canSave: Boolean = false,
    /** After grading: the correct values of each wrong item (null for right items). */
    val keys: List<List<String>?>? = null
)

@Serializable
data class AnswersSaved(
    val savedAt: String = "",
    val late: Boolean = false,
    val minutesLate: Int = 0,
    val deduction: Double = 0.0,
    val filled: Int = 0,
    val items: Int = 0
)

@Serializable
data class Submission(
    val id: String = "",
    val fileName: String = "",
    val size: Long = 0,
    val submittedAt: String = "",
    val late: Boolean = false,
    val fileDeleted: Boolean = false
)

/** `student.assignment.submit` reply. */
@Serializable
data class SubmitResult(
    val submittedAt: String = "",
    val late: Boolean = false,
    val fileName: String = "",
    val size: Long = 0,
    val replaced: Boolean = false
)

/* ---------------------------- learning space ---------------------------- */

/** `student.learn`: the subject's outline (units → topics → items). */
@Serializable
data class LearnData(
    val section: ClassSection = ClassSection(),
    val units: List<LearnUnit> = emptyList(),
    /** The student's progress, unit lock and self-assessments (portal 46+). */
    val progress: LearnProgress? = null,
    /** Ratings at or below this get "redo" advice. */
    val lowRating: Int = 3
)

@Serializable
data class LearnProgress(
    val items: Map<String, LearnItemState> = emptyMap(),
    /** Keyed by unit number as text ("1", "2", …). */
    val units: Map<String, LearnUnitState> = emptyMap()
)

@Serializable
data class LearnItemState(
    /** OPENED (lectures, supplementary) or PASSED (exercises). */
    val need: String = "",
    val done: Boolean = false
)

@Serializable
data class LearnUnitState(
    val total: Int = 0,
    val done: Int = 0,
    val pct: Int = 0,
    val hasAssessment: Boolean = false,
    val assessed: Boolean = false,
    val ratings: Map<String, Int>? = null,
    val assessedAt: String = "",
    val locked: Boolean = false,
    val canAssess: Boolean = false
)

/** One "I can …" statement of a unit's self-assessment. */
@Serializable
data class LearnOutcome(
    val no: Int = 0,
    val text: String = "",
    val co: String = "",
    val practice: List<String> = emptyList()
)

@Serializable
data class LearnMarkResult(
    val progress: LearnProgress = LearnProgress(),
    val recorded: Boolean = false,
    val itemId: String = "",
    val unitNo: Int = 0
)

@Serializable
data class LearnUnit(
    val no: Int = 0,
    val roman: String = "",
    val title: String = "",
    val topics: List<LearnTopic> = emptyList(),
    val outcomes: List<LearnOutcome> = emptyList()
)

@Serializable
data class LearnTopic(
    val id: String = "",
    val no: String = "",
    val title: String = "",
    /** TOPIC, LAB or SUPP (supplementary problems, opens its first item). */
    val kind: String = "TOPIC",
    val order: Double = 0.0,
    val lectures: List<LearnEntry> = emptyList(),
    val exercises: List<LearnEntry> = emptyList(),
    val videos: List<LearnVideo> = emptyList()
) {
    val isSupp: Boolean get() = kind.equals("SUPP", true)
    /** Lectures and exercises in the owner's Order, as the portal's prev/next. */
    val readingOrder: List<LearnEntry> get() = (lectures + exercises).sortedBy { it.order }
}

@Serializable
data class LearnEntry(
    val id: String = "",
    val title: String = "",
    val summary: String = "",
    val order: Double = 0.0
)

@Serializable
data class LearnVideo(
    val id: String = "",
    val title: String = "",
    val summary: String = "",
    val order: Double = 0.0,
    val youtube: String = ""
)

/** `student.learn.item`: one lecture or exercise as a self-contained HTML page. */
@Serializable
data class LearnItemData(
    val id: String = "",
    val lessonId: String = "",
    val type: String = "",
    val title: String = "",
    val summary: String = "",
    val html: String = ""
)

@Serializable
data class CourseFile(
    val kind: String = "",
    val label: String = "",
    val name: String = "",
    val size: Long = 0,
    val uploaded: String = ""
)

/** `student.file` reply: the PDF as base64. */
@Serializable
data class CourseFileData(
    val kind: String = "",
    val label: String = "",
    val name: String = "",
    val mimeType: String = "application/pdf",
    /** False for modules, syllabus, TOS…: shown inside the app only. Problem sets are true. */
    val downloadable: Boolean = true,
    val data: String = ""
)

/** A course file on the phone, and whether the student may keep / share it. */
data class DownloadedFile(val file: java.io.File, val downloadable: Boolean)

/** `submitted` is null when the portal can't tell (no workbook linked). */
@Serializable
data class Survey(
    val url: String = "",
    val submitted: Boolean? = null
)

@Serializable
data class Counts(
    val students: Int = 0,
    val sections: Int = 0,
    val subjects: Int = 0,
    val semesters: Int = 0
)

@Serializable
data class AdminHome(
    val profile: Profile = Profile(),
    val semesters: List<Semester> = emptyList(),
    val semesterId: String = "",
    val sections: List<ClassSummary> = emptyList(),
    val counts: Counts = Counts(),
    val version: String = ""
)

@Serializable
data class Assessment(
    val id: String = "",
    val name: String = "",
    val type: String = "Other",
    val max: Double = 100.0,
    val weight: Double = 0.0,
    val date: String = "",
    val published: Boolean = true
)

/**
 * A roster line in the admin view. Deliberately does NOT model the per-item
 * `scores` map: the read-only mobile view shows the computed grade only.
 */
@Serializable
data class RosterEntry(
    val studentId: String = "",
    val lastName: String = "",
    val firstName: String = "",
    val grade: Grade = Grade(),
    /** PASSED, CONDITIONAL, FAILED, INC, DROPPED or NONE (portal `standingOf_`). */
    val standing: String = ""
) {
    val displayName: String
        get() = listOf(lastName, firstName)
            .filter { it.isNotBlank() }
            .joinToString(", ")
            .ifBlank { studentId }
}

@Serializable
data class AdminSectionData(
    val section: ClassSummary = ClassSummary(),
    val assessments: List<Assessment> = emptyList(),
    val students: List<RosterEntry> = emptyList(),
    val totalWeight: Double = 0.0
)

/** A value read back from disk, with the moment it was stored. */
data class Cached<T>(
    val value: T,
    val savedAt: Long,
    val fromCache: Boolean
)

/* ------------------------------ attendance ------------------------------ */

/** `student.attendance`: the open meeting (if any), totals and history. */
@Serializable
data class AttendanceData(
    val open: AttendanceMeeting? = null,
    val history: List<AttendanceMeeting> = emptyList(),
    val totals: AttendanceTotals = AttendanceTotals(),
    val lateMinutes: Int = 15
)

@Serializable
data class AttendanceMeeting(
    val sessionId: String = "",
    val date: String = "",
    val day: String = "",
    val start: String = "",
    val end: String = "",
    /** PRESENT, LATE, ABSENT, or blank/other while the meeting is still open. */
    val status: String = "",
    val at: String = "",
    val minutes: Int = 0,
    val open: Boolean = false
)

@Serializable
data class AttendanceTotals(val present: Int = 0, val late: Int = 0, val absent: Int = 0)

@Serializable
data class CheckInResult(val already: Boolean = false, val checkIn: CheckInInfo? = null)

@Serializable
data class CheckInInfo(val at: String = "", val minutes: Int = 0, val late: Boolean = false)
