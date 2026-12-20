package ph.edu.mmsu.ee.grades.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.launch
import ph.edu.mmsu.ee.grades.ServiceLocator
import ph.edu.mmsu.ee.grades.data.AdminHome
import ph.edu.mmsu.ee.grades.data.AdminSectionData
import ph.edu.mmsu.ee.grades.data.ApiException
import ph.edu.mmsu.ee.grades.data.LoginResult
import ph.edu.mmsu.ee.grades.data.OfflineException
import ph.edu.mmsu.ee.grades.data.PortalInfo
import ph.edu.mmsu.ee.grades.data.RegistrationOptions
import ph.edu.mmsu.ee.grades.data.SessionSignals
import ph.edu.mmsu.ee.grades.data.DownloadedFile
import ph.edu.mmsu.ee.grades.data.Profile
import ph.edu.mmsu.ee.grades.data.StudentClass
import ph.edu.mmsu.ee.grades.data.StudentHome

enum class AuthPhase { Checking, SignedOut, MustChangePassword, MustVerifyEmail, Ready }

/**
 * Owns the question "who is using this app right now", and nothing else.
 * Screens never decide to sign someone out; they report that the server
 * rejected their token and this class does it.
 */
class AppViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var phase by mutableStateOf(AuthPhase.Checking)
        private set
    var profile by mutableStateOf<Profile?>(null)
        private set
    var notice by mutableStateOf<String?>(null)
        private set

    /** The portal wants an e-mail confirmed once the password step is done. */
    private var needEmail = false

    init {
        bootstrap()
        // Any request can come back "confirm your e-mail first" (for example
        // when the instructor turns the step on mid-session).
        viewModelScope.launch {
            SessionSignals.emailNeeded.collect { needed ->
                if (needed && profile?.isAdmin == false) {
                    needEmail = true
                    if (phase == AuthPhase.Ready) phase = AuthPhase.MustVerifyEmail
                }
            }
        }
    }

    private fun nextPhase(mustChange: Boolean, mustEmail: Boolean): AuthPhase {
        needEmail = mustEmail
        return when {
            mustChange -> AuthPhase.MustChangePassword
            mustEmail -> AuthPhase.MustVerifyEmail
            else -> AuthPhase.Ready
        }
    }

    fun bootstrap() {
        viewModelScope.launch {
            phase = AuthPhase.Checking
            notice = null

            if (!repo.hasSession()) {
                phase = AuthPhase.SignedOut
                return@launch
            }

            try {
                val session = repo.session()
                profile = session.profile
                phase = nextPhase(session.mustChangePassword, session.mustVerifyEmail)
            } catch (e: ApiException) {
                if (e.authRequired) {
                    repo.signOut()
                    profile = null
                    phase = AuthPhase.SignedOut
                    notice = e.message
                } else {
                    phase = AuthPhase.SignedOut
                    notice = e.message
                }
            } catch (e: OfflineException) {
                // A stored token plus no signal is not a reason to lock someone
                // out of grades they already downloaded. Go in on the cached
                // profile; individual screens will show their own offline note.
                val remembered = repo.cachedProfile()
                if (remembered != null) {
                    profile = remembered
                    phase = AuthPhase.Ready
                } else {
                    phase = AuthPhase.SignedOut
                    notice = e.message
                }
            }
        }
    }

    fun onSignedIn(result: LoginResult) {
        profile = result.profile
        notice = null
        phase = nextPhase(result.mustChangePassword, result.mustVerifyEmail)
    }

    fun onPasswordChanged() {
        phase = if (needEmail) AuthPhase.MustVerifyEmail else AuthPhase.Ready
    }

    fun onEmailVerified(updated: Profile) {
        profile = updated
        needEmail = false
        phase = AuthPhase.Ready
    }

    fun signOut(message: String? = null) {
        viewModelScope.launch {
            repo.signOut()
            profile = null
            notice = message
            phase = AuthPhase.SignedOut
        }
    }
}

/* ---------------------------------- login --------------------------------- */

class LoginViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    /**
     * Backed privately so the only way to change it is setRole(), which also
     * clears the error. A public `var role` would additionally compile to a
     * JVM setter named setRole(String) and clash with that function.
     */
    private var _role by mutableStateOf("student")
    val role: String get() = _role

    var username by mutableStateOf("")
    var password by mutableStateOf("")
    var showPassword by mutableStateOf(false)

    var busy by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var portal by mutableStateOf<PortalInfo?>(null)
        private set

    /** A green note after a successful password reset. */
    var success by mutableStateOf<String?>(null)
        private set

    /** Called when the forgot-password screen finishes. */
    fun onPasswordReset(forUser: String) {
        username = forUser
        password = ""
        error = null
        success = "Your password has been changed. Sign in with your new password."
    }

    init {
        viewModelScope.launch {
            portal = try {
                repo.portal()
            } catch (e: Exception) {
                null // The banner is decoration; never block sign-in on it.
            }
        }
    }

    fun setRole(next: String) {
        if (_role == next) return
        _role = next
        error = null
    }

    fun submit(onSuccess: (LoginResult) -> Unit) {
        if (busy) return
        if (username.isBlank() || password.isBlank()) {
            error = "Enter both fields to continue."
            return
        }
        viewModelScope.launch {
            busy = true
            error = null
            success = null
            try {
                onSuccess(repo.login(role, username.trim(), password))
            } catch (e: ApiException) {
                error = e.message
            } catch (e: OfflineException) {
                error = e.message
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                busy = false
            }
        }
    }
}

/* ----------------------------- change password ---------------------------- */

/* ------------------------------- registration ------------------------------ */

class RegisterViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var options by mutableStateOf<RegistrationOptions?>(null)
        private set
    var loading by mutableStateOf(true)
        private set

    var studentId by mutableStateOf("")
    var email by mutableStateOf("")
    var lastName by mutableStateOf("")
    var firstName by mutableStateOf("")
    var middleName by mutableStateOf("")
    var program by mutableStateOf("")
    var yearLevel by mutableStateOf("")
    var password by mutableStateOf("")
    var confirm by mutableStateOf("")
    var picked by mutableStateOf(setOf<String>())
    var code by mutableStateOf("")

    /** Masked address the code went to; non-null once step 1 succeeded. */
    var sentTo by mutableStateOf<String?>(null)
        private set
    var busy by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set

    init { load() }

    fun load() {
        viewModelScope.launch {
            loading = true
            error = null
            try {
                options = repo.registrationOptions()
            } catch (e: ApiException) {
                error = e.message
            } catch (e: OfflineException) {
                error = e.message
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                loading = false
            }
        }
    }

    fun toggle(sectionId: String) {
        picked = if (sectionId in picked) picked - sectionId else picked + sectionId
    }

    /** Back from the code step to fix the form. */
    fun editForm() {
        sentTo = null
        code = ""
        error = null
    }

    fun send() {
        if (busy) return
        val min = options?.minPassword ?: 6
        error = when {
            !Regex("^\\d{2}-\\d{4,6}$").matches(studentId.trim()) ->
                "Enter your student number as printed on your ID, e.g. 25-050366."
            lastName.isBlank() || firstName.isBlank() -> "Please enter your last name and first name."
            program.isBlank() -> "Please choose your program."
            yearLevel.isBlank() -> "Please choose your year level."
            email.isBlank() -> "Please enter your e-mail address."
            password.length < min -> "Your password must be at least $min characters."
            password != confirm -> "The two passwords do not match."
            picked.isEmpty() -> "Please tick at least one class you are taking."
            else -> null
        }
        if (error != null) return
        viewModelScope.launch {
            busy = true
            try {
                val r = repo.registrationStart(
                    studentId.trim(), email.trim(), lastName.trim(), firstName.trim(), middleName.trim(),
                    program, yearLevel, password, picked.toList()
                )
                sentTo = r.sentTo
            } catch (e: ApiException) {
                error = e.message
            } catch (e: OfflineException) {
                error = e.message
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                busy = false
            }
        }
    }

    /** Step 2: the code creates the account; then sign in with the new password. */
    fun verify(onSignedIn: (LoginResult) -> Unit) {
        if (busy) return
        val c = code.filter { it.isDigit() }
        if (c.length != 6) {
            error = "Enter the 6-digit code from the e-mail."
            return
        }
        viewModelScope.launch {
            busy = true
            error = null
            try {
                repo.registrationVerify(studentId.trim(), c)
                onSignedIn(repo.login("student", studentId.trim(), password))
            } catch (e: ApiException) {
                error = e.message
            } catch (e: OfflineException) {
                error = e.message
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                busy = false
            }
        }
    }
}

/* ------------------------------ confirm e-mail ----------------------------- */

class ConfirmEmailViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var email by mutableStateOf("")
    var code by mutableStateOf("")

    /** Masked address the last code went to; null until a code was sent. */
    var sentTo by mutableStateOf<String?>(null)
        private set
    var info by mutableStateOf<String?>(null)
        private set
    var busy by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set

    private var prefilled = false

    fun prefill(current: String) {
        if (prefilled) return
        prefilled = true
        email = current
    }

    /** Editing the address after a code went out means a new code is needed. */
    fun onEmailChange(value: String) {
        email = value
        if (sentTo != null) { sentTo = null; code = ""; info = null }
    }

    fun send() {
        if (busy) return
        val e = email.trim()
        if (!Regex("^[^\\s@,;]+@[^\\s@,;]+\\.[A-Za-z]{2,}$").matches(e)) {
            error = "Please enter a valid e-mail address, e.g. juan.delacruz@gmail.com"
            return
        }
        viewModelScope.launch {
            busy = true
            error = null
            try {
                val r = repo.sendEmailCode(e)
                sentTo = r.sentTo
                info = "We sent a 6-digit code to ${r.sentTo}. It expires in ${r.minutes} minutes. " +
                    "Not there? Check your spam or promotions folder."
            } catch (ex: ApiException) {
                error = ex.message
            } catch (ex: OfflineException) {
                error = ex.message
            } catch (ex: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                busy = false
            }
        }
    }

    fun verify(onDone: (Profile) -> Unit) {
        if (busy) return
        val c = code.filter { it.isDigit() }
        if (c.length != 6) {
            error = "Enter the 6-digit code from the e-mail."
            return
        }
        viewModelScope.launch {
            busy = true
            error = null
            try {
                onDone(repo.verifyEmailCode(c))
            } catch (ex: ApiException) {
                error = ex.message
            } catch (ex: OfflineException) {
                error = ex.message
            } catch (ex: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                busy = false
            }
        }
    }
}

class ChangePasswordViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var current by mutableStateOf("")
    var next by mutableStateOf("")
    var confirm by mutableStateOf("")

    var busy by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set

    fun submit(onDone: () -> Unit) {
        if (busy) return
        if (next != confirm) {
            error = "The two new passwords do not match."
            return
        }
        if (next.length < 6) {
            error = "Your new password must be at least 6 characters."
            return
        }
        viewModelScope.launch {
            busy = true
            error = null
            try {
                repo.changePassword(current, next)
                onDone()
            } catch (e: ApiException) {
                error = e.message
            } catch (e: OfflineException) {
                error = e.message
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                busy = false
            }
        }
    }
}

/* ----------------------------- forgot password ---------------------------- */

class ForgotPasswordViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var username by mutableStateOf("")
    var code by mutableStateOf("")
    var next by mutableStateOf("")
    var confirm by mutableStateOf("")

    /** False while asking for the account; true once a code is (or may be) on its way. */
    var codeStep by mutableStateOf(false)
        private set
    var busy by mutableStateOf(false)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var info by mutableStateOf<String?>(null)
        private set

    private var prefilled = false

    fun prefill(user: String) {
        if (prefilled) return
        prefilled = true
        username = user
    }

    /** Clear everything so the next visit starts fresh. */
    fun reset() {
        prefilled = false
        username = ""
        code = ""
        next = ""
        confirm = ""
        codeStep = false
        error = null
        info = null
    }

    fun haveCode() {
        error = null
        info = null
        codeStep = true
    }

    fun sendCode(role: String) {
        if (busy) return
        if (username.isBlank()) {
            error = if (role == "admin") "Enter your e-mail address." else "Enter your student number."
            return
        }
        launchCall {
            info = repo.requestPasswordReset(role, username.trim())
            codeStep = true
        }
    }

    fun submit(role: String, onDone: (String) -> Unit) {
        if (busy) return
        val cleanCode = code.filter { it.isDigit() }
        when {
            username.isBlank() -> { error = "Enter your account first."; return }
            cleanCode.length != 6 -> { error = "Enter the 6-digit code from the e-mail."; return }
            next != confirm -> { error = "The two new passwords do not match."; return }
            next.length < 6 -> { error = "Your new password must be at least 6 characters."; return }
        }
        launchCall {
            repo.resetPassword(role, username.trim(), cleanCode, next)
            onDone(username.trim())
        }
    }

    private fun launchCall(block: suspend () -> Unit) {
        viewModelScope.launch {
            busy = true
            error = null
            try {
                block()
            } catch (e: ApiException) {
                error = e.message
            } catch (e: OfflineException) {
                error = e.message
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                busy = false
            }
        }
    }
}

/* ------------------------------- student home ----------------------------- */

class HomeViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var data by mutableStateOf<StudentHome?>(null)
        private set
    var savedAt by mutableStateOf(0L)
        private set
    var showingCache by mutableStateOf(false)
        private set
    var loading by mutableStateOf(true)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var authLost by mutableStateOf<String?>(null)
        private set

    var semesterFilter by mutableStateOf("")

    private var started = false

    fun start() {
        if (started) return
        started = true
        viewModelScope.launch {
            repo.cachedStudentHome()?.let { cached ->
                data = cached.value
                savedAt = cached.savedAt
                showingCache = true
                if (semesterFilter.isBlank()) semesterFilter = cached.value.activeSemesterId
            }
            refresh()
        }
    }

    fun refresh() {
        viewModelScope.launch {
            loading = true
            error = null
            try {
                val fresh = repo.studentHome()
                data = fresh.value
                savedAt = fresh.savedAt
                showingCache = false
                if (semesterFilter.isBlank()) semesterFilter = fresh.value.activeSemesterId
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else error = e.message
            } catch (e: OfflineException) {
                if (data == null) error = e.message else showingCache = true
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                loading = false
            }
        }
    }
}

/* ------------------------------- class detail ----------------------------- */

class ClassViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var data by mutableStateOf<StudentClass?>(null)
        private set
    var savedAt by mutableStateOf(0L)
        private set
    var showingCache by mutableStateOf(false)
        private set
    var loading by mutableStateOf(true)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var authLost by mutableStateOf<String?>(null)
        private set

    /** Kind of the course file being downloaded, for the button's spinner. */
    var openingFile by mutableStateOf<String?>(null)
        private set

    private var sectionId: String = ""
    private var started = false

    fun openFile(kind: String, cacheDir: java.io.File, onReady: (DownloadedFile) -> Unit, onError: (String) -> Unit) =
        download(kind, onReady, onError) { repo.downloadCourseFile(sectionId, kind, cacheDir) }

    /** The student's own set of a per-student problem set. */
    fun openMySet(assignmentId: String, cacheDir: java.io.File, onReady: (DownloadedFile) -> Unit, onError: (String) -> Unit) =
        download("set:$assignmentId", onReady, onError) {
            repo.downloadMySet(sectionId, assignmentId, cacheDir).also { refreshQuietly() }
        }

    fun openMySubmission(assignmentId: String, cacheDir: java.io.File, onReady: (DownloadedFile) -> Unit, onError: (String) -> Unit) =
        download("sub:$assignmentId", onReady, onError) { repo.downloadMySubmission(sectionId, assignmentId, cacheDir) }

    private fun download(
        key: String,
        onReady: (DownloadedFile) -> Unit,
        onError: (String) -> Unit,
        load: suspend () -> DownloadedFile
    ) {
        if (openingFile != null) return
        viewModelScope.launch {
            openingFile = key
            try {
                onReady(load())
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else onError(e.message ?: "Could not open the file.")
            } catch (e: OfflineException) {
                onError(e.message ?: "Could not reach the portal.")
            } catch (e: Exception) {
                onError("Could not open the file.")
            } finally {
                openingFile = null
            }
        }
    }

    /** Problem set whose answer PDF is being uploaded, for the button's spinner. */
    var uploading by mutableStateOf<String?>(null)
        private set

    fun submit(
        assignmentId: String,
        read: suspend () -> Pair<String, ByteArray>,
        onDone: (String) -> Unit,
        onError: (String) -> Unit
    ) {
        if (uploading != null) return
        viewModelScope.launch {
            uploading = assignmentId
            try {
                val (name, bytes) = read()
                val r = repo.submitProblemSet(sectionId, assignmentId, name, bytes)
                onDone(
                    (if (r.replaced) "Replaced your earlier file. " else "Submitted. ") +
                        (if (r.late) "Marked late." else "Received ${r.submittedAt}.")
                )
                refreshQuietly()
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else onError(e.message ?: "Upload failed.")
            } catch (e: OfflineException) {
                onError(e.message ?: "Could not reach the portal. Nothing was submitted.")
            } catch (e: Exception) {
                onError("Could not read that file. Nothing was submitted.")
            } finally {
                uploading = null
            }
        }
    }

    /* ---------------- typed final answers (portal AutoGrade.js) ---------------- */

    /** The answer form being shown, with the student's current values. */
    var answerForm by mutableStateOf<ph.edu.mmsu.ee.grades.data.AnswerForm?>(null)
        private set
    var answerValues by mutableStateOf<List<List<String>>>(emptyList())
        private set
    var answerLoading by mutableStateOf<String?>(null)
        private set
    var answerSaving by mutableStateOf(false)
        private set
    var answerError by mutableStateOf<String?>(null)
        private set
    /** Set after a successful save: what to tell the student. */
    var answerSavedMessage by mutableStateOf<String?>(null)
        private set

    fun openAnswers(assignmentId: String, onError: (String) -> Unit) {
        if (answerLoading != null) return
        viewModelScope.launch {
            answerLoading = assignmentId
            answerError = null
            answerSavedMessage = null
            try {
                val f = repo.answerForm(sectionId, assignmentId)
                val graded = f.saved?.graded == true
                val draft = if (!graded && f.canSave) repo.answerDraft(sectionId, assignmentId) else null
                val base = draft ?: f.answers.orEmpty()
                answerValues = f.items.mapIndexed { i, fields -> fields.indices.map { j -> base.getOrNull(i)?.getOrNull(j).orEmpty() } }
                answerForm = f
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else onError(e.message ?: "Could not open the answers.")
            } catch (e: OfflineException) {
                onError(e.message ?: "Could not reach the portal.")
            } catch (e: Exception) {
                onError("Could not open the answers.")
            } finally {
                answerLoading = null
            }
        }
    }

    fun setAnswer(i: Int, j: Int, v: String) {
        val f = answerForm ?: return
        answerValues = answerValues.mapIndexed { a, row -> if (a != i) row else row.mapIndexed { b, x -> if (b == j) v else x } }
        viewModelScope.launch { repo.putAnswerDraft(sectionId, f.assignmentId, answerValues) }
    }

    fun closeAnswers() {
        answerForm = null
        answerError = null
        answerSavedMessage = null
    }

    fun saveAnswers() {
        val f = answerForm ?: return
        if (answerSaving) return
        viewModelScope.launch {
            answerSaving = true
            answerError = null
            try {
                val r = repo.saveAnswers(sectionId, f.assignmentId, answerValues.map { row -> row.map { it.trim() } })
                repo.putAnswerDraft(sectionId, f.assignmentId, null)
                answerSavedMessage = "${r.filled} of ${r.items} items saved on ${r.savedAt}." +
                    (if (r.late) " This is after the due time, so it is marked late" +
                        (if (r.deduction > 0) " (${r.minutesLate} min: −${r.deduction.tidy()} points)" else "") + "." else "") +
                    " You can change them until they are graded."
                refreshQuietly()
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else answerError = e.message
            } catch (e: OfflineException) {
                answerError = (e.message ?: "Could not reach the portal.") + " Your answers are kept on this phone."
            } catch (e: Exception) {
                answerError = "Could not save. Your answers are kept on this phone — try again."
            } finally {
                answerSaving = false
            }
        }
    }

    /* -------------------------------- attendance -------------------------------- */

    var attendance by mutableStateOf<ph.edu.mmsu.ee.grades.data.AttendanceData?>(null)
        private set
    var checkingIn by mutableStateOf(false)
        private set
    var checkInError by mutableStateOf<String?>(null)
        private set

    fun loadAttendance() {
        if (sectionId.isBlank()) return
        viewModelScope.launch {
            try {
                attendance = repo.attendance(sectionId)
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message
            } catch (e: Exception) {
                // The card stays hidden until the next refresh.
            }
        }
    }

    fun checkIn(sessionId: String, code: String, onDone: (String) -> Unit) {
        if (checkingIn) return
        viewModelScope.launch {
            checkingIn = true
            checkInError = null
            try {
                val r = repo.checkIn(sectionId, sessionId, code)
                val c = r.checkIn
                onDone(
                    when {
                        r.already -> "You were already checked in" + (c?.at?.let { " at $it" } ?: "") + "."
                        c?.late == true -> "Checked in at ${c.at} — late (${c.minutes} min after the start)."
                        else -> "Checked in" + (c?.at?.let { " at $it" } ?: "") + " — on time."
                    }
                )
                attendance = repo.attendance(sectionId)
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else checkInError = e.message
            } catch (e: OfflineException) {
                checkInError = e.message
            } catch (e: Exception) {
                checkInError = "Could not check in. Please try again."
            } finally {
                checkingIn = false
            }
        }
    }

    /** Reload after a change (set assigned, file uploaded) without clearing the screen. */
    private suspend fun refreshQuietly() {
        try {
            val fresh = repo.studentClass(sectionId)
            data = fresh.value
            savedAt = fresh.savedAt
            showingCache = false
        } catch (e: Exception) {
            // The next manual refresh will catch up.
        }
    }

    fun start(id: String) {
        if (started) return
        started = true
        sectionId = id
        viewModelScope.launch {
            repo.cachedStudentClass(id)?.let { cached ->
                data = cached.value
                savedAt = cached.savedAt
                showingCache = true
            }
            refresh()
        }
    }

    fun refresh() {
        if (sectionId.isBlank()) return
        viewModelScope.launch {
            loading = true
            error = null
            try {
                val fresh = repo.studentClass(sectionId)
                data = fresh.value
                savedAt = fresh.savedAt
                showingCache = false
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else error = e.message
            } catch (e: OfflineException) {
                if (data == null) error = e.message else showingCache = true
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                loading = false
            }
            loadAttendance()
        }
    }
}

/* -------------------------------- admin home ------------------------------ */

class AdminHomeViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var data by mutableStateOf<AdminHome?>(null)
        private set
    var savedAt by mutableStateOf(0L)
        private set
    var showingCache by mutableStateOf(false)
        private set
    var loading by mutableStateOf(true)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var authLost by mutableStateOf<String?>(null)
        private set

    private var semesterId = ""
    private var started = false

    fun start() {
        if (started) return
        started = true
        viewModelScope.launch {
            repo.cachedAdminHome(semesterId)?.let { cached ->
                data = cached.value
                savedAt = cached.savedAt
                showingCache = true
            }
            refresh()
        }
    }

    fun selectSemester(id: String) {
        if (semesterId == id) return
        semesterId = id
        viewModelScope.launch {
            repo.cachedAdminHome(id)?.let { cached ->
                data = cached.value
                savedAt = cached.savedAt
                showingCache = true
            }
            refresh()
        }
    }

    fun refresh() {
        viewModelScope.launch {
            loading = true
            error = null
            try {
                val fresh = repo.adminHome(semesterId)
                data = fresh.value
                savedAt = fresh.savedAt
                showingCache = false
                if (semesterId.isBlank()) semesterId = fresh.value.semesterId
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else error = e.message
            } catch (e: OfflineException) {
                if (data == null) error = e.message else showingCache = true
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                loading = false
            }
        }
    }
}

/* ------------------------------ admin section ----------------------------- */

class AdminSectionViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var data by mutableStateOf<AdminSectionData?>(null)
        private set
    var savedAt by mutableStateOf(0L)
        private set
    var showingCache by mutableStateOf(false)
        private set
    var loading by mutableStateOf(true)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var authLost by mutableStateOf<String?>(null)
        private set

    var query by mutableStateOf("")

    private var sectionId = ""
    private var started = false

    fun start(id: String) {
        if (started) return
        started = true
        sectionId = id
        viewModelScope.launch {
            repo.cachedAdminSection(id)?.let { cached ->
                data = cached.value
                savedAt = cached.savedAt
                showingCache = true
            }
            refresh()
        }
    }

    fun refresh() {
        if (sectionId.isBlank()) return
        viewModelScope.launch {
            loading = true
            error = null
            try {
                val fresh = repo.adminSection(sectionId)
                data = fresh.value
                savedAt = fresh.savedAt
                showingCache = false
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else error = e.message
            } catch (e: OfflineException) {
                if (data == null) error = e.message else showingCache = true
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                loading = false
            }
        }
    }
}


/* ------------------------------ learning space ---------------------------- */

class LearnViewModel : ViewModel() {

    private val repo = ServiceLocator.repo

    var data by mutableStateOf<ph.edu.mmsu.ee.grades.data.LearnData?>(null)
        private set
    var savedAt by mutableStateOf(0L)
        private set
    var showingCache by mutableStateOf(false)
        private set
    var loading by mutableStateOf(true)
        private set
    var error by mutableStateOf<String?>(null)
        private set
    var authLost by mutableStateOf<String?>(null)
        private set

    /** The lecture / exercise being shown, or null on the outline / topic pages. */
    var item by mutableStateOf<ph.edu.mmsu.ee.grades.data.LearnItemData?>(null)
        private set
    var itemLoading by mutableStateOf<String?>(null)
        private set
    var itemError by mutableStateOf<String?>(null)
        private set

    private var sectionId = ""
    private var started = false

    fun start(id: String) {
        if (started) return
        started = true
        sectionId = id
        viewModelScope.launch {
            repo.cachedLearn(id)?.let { cached ->
                data = cached.value
                savedAt = cached.savedAt
                showingCache = true
            }
            refresh()
        }
    }

    fun refresh() {
        if (sectionId.isBlank()) return
        viewModelScope.launch {
            loading = true
            error = null
            try {
                val fresh = repo.learn(sectionId)
                data = fresh.value
                savedAt = fresh.savedAt
                showingCache = false
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else error = e.message
            } catch (e: OfflineException) {
                if (data == null) error = e.message else showingCache = true
            } catch (e: Exception) {
                error = "Something went wrong. Please try again."
            } finally {
                loading = false
            }
        }
    }

    fun openItem(itemId: String) {
        itemError = null
        viewModelScope.launch {
            itemLoading = itemId
            try {
                item = repo.learnItem(sectionId, itemId)
                val st = data?.progress?.items?.get(itemId)
                if (st != null && st.need == "OPENED" && !st.done) mark(itemId, "OPENED")
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else itemError = e.message
            } catch (e: OfflineException) {
                itemError = e.message
            } catch (e: Exception) {
                itemError = "Could not open this page."
            } finally {
                itemLoading = null
            }
        }
    }

    fun closeItem() {
        item = null
        itemError = null
    }

    /** Short message after an exercise counted as done ("✓ Done · Unit II 80%"). */
    var notice by mutableStateOf<String?>(null)
        private set

    fun clearNotice() { notice = null }

    /** The exercise page reported "All N correct" without "Show answers". */
    fun exercisePassed(itemId: String) {
        val st = data?.progress?.items?.get(itemId) ?: return
        if (st.need != "PASSED" || st.done) return
        mark(itemId, "PASSED")
    }

    private fun mark(itemId: String, kind: String) {
        viewModelScope.launch {
            try {
                val r = repo.learnMark(sectionId, itemId, kind)
                data = data?.copy(progress = r.progress)
                if (r.recorded && kind == "PASSED") {
                    val u = r.progress.units[r.unitNo.toString()]
                    val roman = data?.units?.firstOrNull { it.no == r.unitNo }?.roman ?: r.unitNo.toString()
                    notice = "✓ Exercise done" + (u?.let { " · Unit $roman ${it.pct}%" } ?: "") +
                        (if (u?.canAssess == true && !u.assessed) " · the unit self-assessment is open" else "")
                }
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message
            } catch (e: Exception) {
                // Progress is caught up the next time the item is opened or passed.
            }
        }
    }

    var assessing by mutableStateOf(false)
        private set
    var assessError by mutableStateOf<String?>(null)
        private set

    fun assess(unitNo: Int, ratings: Map<Int, Int>, onDone: () -> Unit) {
        if (assessing) return
        viewModelScope.launch {
            assessing = true
            assessError = null
            try {
                data = repo.learnAssess(sectionId, unitNo, ratings)
                onDone()
            } catch (e: ApiException) {
                if (e.authRequired) authLost = e.message else assessError = e.message
            } catch (e: OfflineException) {
                assessError = e.message
            } catch (e: Exception) {
                assessError = "Could not send your ratings. Please try again."
            } finally {
                assessing = false
            }
        }
    }
}
