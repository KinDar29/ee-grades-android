package ph.edu.mmsu.ee.grades.data

import kotlinx.serialization.KSerializer
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * The one place the rest of the app talks to.
 *
 * Reads follow the same shape everywhere: the screen asks for the cached copy
 * first so it can paint immediately, then asks for a fresh copy. If the fresh
 * copy fails because the phone is offline, the cached one stays on screen with
 * a note saying how old it is.
 */
class Repository(
    val api: ApiClient,
    private val store: Store
) {

    /* ------------------------------- session -------------------------------- */

    suspend fun currentToken(): String? = store.token()

    suspend fun hasSession(): Boolean = store.token() != null

    private suspend fun requireToken(): String =
        store.token() ?: throw ApiException("Please sign in.", authRequired = true)

    suspend fun login(role: String, username: String, password: String): LoginResult {
        val data = api.call(
            action = "login",
            payload = buildJsonObject {
                put("role", role)
                put("username", username)
                put("password", password)
            }
        )
        val result = api.json.decodeFromJsonElement(LoginResult.serializer(), data)
        // Clear first: a shared phone must never show the previous person's grades.
        store.clearCache()
        store.setToken(result.token)
        saveProfile(result.profile)
        return result
    }

    suspend fun session(): SessionInfo {
        val data = api.call("session", token = requireToken())
        val info = api.json.decodeFromJsonElement(SessionInfo.serializer(), data)
        saveProfile(info.profile)
        return info
    }

    /**
     * The last profile we saw, so the app can open straight into the right
     * screens when it starts with no signal.
     */
    suspend fun cachedProfile(): Profile? = readCache(KEY_PROFILE, Profile.serializer())?.value

    private suspend fun saveProfile(profile: Profile) {
        store.putCache(KEY_PROFILE, api.json.encodeToString(Profile.serializer(), profile))
    }

    suspend fun portal(): PortalInfo {
        val data = api.call("portal")
        return api.json.decodeFromJsonElement(PortalInfo.serializer(), data)
    }

    suspend fun changePassword(currentPassword: String, newPassword: String) {
        val data = api.call(
            action = "changePassword",
            payload = buildJsonObject {
                put("currentPassword", currentPassword)
                put("newPassword", newPassword)
            },
            token = requireToken()
        )
        val issued = api.json.decodeFromJsonElement(TokenOnly.serializer(), data)
        // The server invalidates the old token the moment the hash changes, so
        // adopting the replacement immediately is what keeps the session alive.
        if (issued.token.isNotBlank()) store.setToken(issued.token)
    }

    /**
     * Step 1 of "forgot password": the server e-mails a 6-digit code to the
     * address on file. The reply is deliberately the same whether or not the
     * account exists, so it is shown to the person as-is.
     */
    suspend fun requestPasswordReset(role: String, username: String): String {
        val data = api.call(
            action = "forgotPassword",
            payload = buildJsonObject {
                put("role", role)
                put("username", username)
            }
        )
        return api.json.decodeFromJsonElement(MessageOnly.serializer(), data).message
    }

    /** Step 2: trade the code for a new password. The person then signs in normally. */
    suspend fun resetPassword(role: String, username: String, code: String, newPassword: String) {
        api.call(
            action = "resetPassword",
            payload = buildJsonObject {
                put("role", role)
                put("username", username)
                put("code", code)
                put("newPassword", newPassword)
            }
        )
    }

    /* ----------------------------- registration ----------------------------- */

    suspend fun registrationOptions(): RegistrationOptions {
        val data = api.call("register.options")
        return api.json.decodeFromJsonElement(RegistrationOptions.serializer(), data)
    }

    /** Registration step 1: checks the form and e-mails a code. Nothing is saved yet. */
    suspend fun registrationStart(
        studentId: String, email: String, lastName: String, firstName: String, middleName: String,
        program: String, yearLevel: String, password: String, sectionIds: List<String>
    ): EmailCodeSent {
        val data = api.call(
            action = "register.start",
            payload = buildJsonObject {
                put("studentId", studentId)
                put("email", email)
                put("lastName", lastName)
                put("firstName", firstName)
                put("middleName", middleName)
                put("program", program)
                put("yearLevel", yearLevel)
                put("password", password)
                put("sectionIds", kotlinx.serialization.json.JsonArray(sectionIds.map { kotlinx.serialization.json.JsonPrimitive(it) }))
            }
        )
        return api.json.decodeFromJsonElement(EmailCodeSent.serializer(), data)
    }

    /** Registration step 2: the code creates the account and enrols the student. */
    suspend fun registrationVerify(studentId: String, code: String): RegistrationDone {
        val data = api.call(
            action = "register.verify",
            payload = buildJsonObject {
                put("studentId", studentId)
                put("code", code)
            }
        )
        return api.json.decodeFromJsonElement(RegistrationDone.serializer(), data)
    }

    /** Confirm-e-mail step 1: e-mail a 6-digit code to [email]. */
    suspend fun sendEmailCode(email: String): EmailCodeSent {
        val data = api.call(
            action = "account.email.send",
            payload = buildJsonObject { put("email", email) },
            token = requireToken()
        )
        return api.json.decodeFromJsonElement(EmailCodeSent.serializer(), data)
    }

    /** Confirm-e-mail step 2: the code from the e-mail. Returns the updated profile. */
    suspend fun verifyEmailCode(code: String): Profile {
        val data = api.call(
            action = "account.email.verify",
            payload = buildJsonObject { put("code", code) },
            token = requireToken()
        )
        val result = api.json.decodeFromJsonElement(EmailVerified.serializer(), data)
        SessionSignals.emailNeeded.value = false
        saveProfile(result.profile)
        return result.profile
    }

    suspend fun signOut() {
        SessionSignals.emailNeeded.value = false
        synchronized(itemCache) { itemCache.clear() }
        store.clearAll()
    }

    /* -------------------------------- student ------------------------------- */

    suspend fun cachedStudentHome(): Cached<StudentHome>? =
        readCache(KEY_STUDENT_HOME, StudentHome.serializer())

    suspend fun studentHome(): Cached<StudentHome> =
        fetch("student.home", JsonObject(emptyMap()), KEY_STUDENT_HOME, StudentHome.serializer())

    suspend fun cachedStudentClass(sectionId: String): Cached<StudentClass>? =
        readCache(keyStudentClass(sectionId), StudentClass.serializer())

    suspend fun studentClass(sectionId: String): Cached<StudentClass> {
        val result = fetch(
            action = "student.class",
            payload = buildJsonObject { put("sectionId", sectionId) },
            cacheKey = keyStudentClass(sectionId),
            serializer = StudentClass.serializer()
        )
        // The student is looking at these scores now, so don't notify about them later.
        loadBaseline()?.let { base ->
            result.value.items.forEach { item ->
                item.score?.let { base[scoreKey(sectionId, item.id)] = it }
            }
            saveBaseline(base)
        }
        return result
    }

    /**
     * Downloads a course file into [cacheDir] and returns it. Problem sets
     * (downloadable) go to course-files/, which the FileProvider shares with
     * the phone's PDF viewer. Everything else goes to view-only/, which no
     * other app can reach, and is shown by the in-app viewer.
     * Files are not cached between visits: the admin may replace them.
     */
    suspend fun downloadCourseFile(sectionId: String, kind: String, cacheDir: java.io.File): DownloadedFile =
        downloadPdf("student.file", buildJsonObject {
            put("sectionId", sectionId)
            put("kind", kind)
        }, cacheDir)

    /** The student's own version of a per-student problem set (assigned on first ask). */
    suspend fun downloadMySet(sectionId: String, assignmentId: String, cacheDir: java.io.File): DownloadedFile =
        downloadPdf("student.assignment.set", buildJsonObject {
            put("sectionId", sectionId)
            put("assignmentId", assignmentId)
        }, cacheDir)

    /** The PDF the student last uploaded for a problem set. */
    suspend fun downloadMySubmission(sectionId: String, assignmentId: String, cacheDir: java.io.File): DownloadedFile =
        downloadPdf("student.submission", buildJsonObject {
            put("sectionId", sectionId)
            put("assignmentId", assignmentId)
        }, cacheDir)

    private suspend fun downloadPdf(action: String, payload: JsonObject, cacheDir: java.io.File): DownloadedFile {
        val data = api.call(action = action, payload = payload, token = requireToken())
        val file = api.json.decodeFromJsonElement(CourseFileData.serializer(), data)
        val bytes = java.util.Base64.getDecoder().decode(file.data)
        return kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
            val dir = java.io.File(cacheDir, if (file.downloadable) "course-files" else "view-only")
            dir.mkdirs()
            dir.listFiles()?.forEach { it.delete() }   // keep only the latest one
            val safe = file.name.replace(Regex("[^A-Za-z0-9._ -]"), "_").ifBlank { "${file.kind}.pdf" }
            val out = java.io.File(dir, if (safe.endsWith(".pdf", true)) safe else "$safe.pdf").apply { writeBytes(bytes) }
            DownloadedFile(out, file.downloadable)
        }
    }

    /**
     * Uploads the student's answer PDF. The portal checks the size (10 MB),
     * the %PDF header and the due time again, so these checks here only save
     * a slow upload that would be refused anyway.
     */
    suspend fun submitProblemSet(sectionId: String, assignmentId: String, fileName: String, bytes: ByteArray): SubmitResult {
        if (bytes.size > 10 * 1024 * 1024) throw ApiException("The file is larger than 10 MB. Scan at a lower resolution and try again.")
        if (bytes.size < 4 || String(bytes, 0, 4, Charsets.ISO_8859_1) != "%PDF") throw ApiException("That file is not a PDF. Scan your work to PDF first.")
        val name = if (fileName.endsWith(".pdf", true)) fileName else "$fileName.pdf"
        val data = api.call(
            action = "student.assignment.submit",
            payload = buildJsonObject {
                put("sectionId", sectionId)
                put("assignmentId", assignmentId)
                put("name", name)
                put("mimeType", "application/pdf")
                put("data", java.util.Base64.getEncoder().encodeToString(bytes))
            },
            token = requireToken()
        )
        return api.json.decodeFromJsonElement(SubmitResult.serializer(), data)
    }

    /* ---------------------------- learning space ---------------------------- */

    suspend fun cachedLearn(sectionId: String): Cached<LearnData>? =
        readCache(keyLearn(sectionId), LearnData.serializer())

    suspend fun learn(sectionId: String): Cached<LearnData> =
        fetch("student.learn", buildJsonObject { put("sectionId", sectionId) }, keyLearn(sectionId), LearnData.serializer())

    /** Lecture pages are up to ~500 KB, so only the last few stay in memory. */
    private val itemCache = object : LinkedHashMap<String, LearnItemData>(8, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, LearnItemData>?) = size > 6
    }

    suspend fun learnItem(sectionId: String, itemId: String): LearnItemData {
        synchronized(itemCache) { itemCache["$sectionId|$itemId"] }?.let { return it }
        val data = api.call(
            action = "student.learn.item",
            payload = buildJsonObject {
                put("sectionId", sectionId)
                put("itemId", itemId)
            },
            token = requireToken()
        )
        val item = api.json.decodeFromJsonElement(LearnItemData.serializer(), data)
        synchronized(itemCache) { itemCache["$sectionId|$itemId"] = item }
        return item
    }

    /**
     * Records that a lecture was opened or an exercise passed (portal
     * `student.learn.mark`). Saves the new progress into the cached outline.
     */
    suspend fun learnMark(sectionId: String, itemId: String, kind: String): LearnMarkResult {
        val data = api.call(
            action = "student.learn.mark",
            payload = buildJsonObject {
                put("sectionId", sectionId)
                put("itemId", itemId)
                put("kind", kind)
            },
            token = requireToken()
        )
        val r = api.json.decodeFromJsonElement(LearnMarkResult.serializer(), data)
        cachedLearn(sectionId)?.value?.let { old ->
            store.putCache(keyLearn(sectionId), api.json.encodeToString(LearnData.serializer(), old.copy(progress = r.progress)))
        }
        return r
    }

    /** Sends a unit self-assessment (ratings 1–5 by statement number); returns the new outline. */
    suspend fun learnAssess(sectionId: String, unitNo: Int, ratings: Map<Int, Int>): LearnData {
        val data = api.call(
            action = "student.learn.assess",
            payload = buildJsonObject {
                put("sectionId", sectionId)
                put("unitNo", unitNo)
                put("ratings", buildJsonObject { ratings.forEach { (k, v) -> put(k.toString(), v) } })
            },
            token = requireToken()
        )
        store.putCache(keyLearn(sectionId), data.toString())
        return api.json.decodeFromJsonElement(LearnData.serializer(), data)
    }

    /* ---------------------------- typed answers ----------------------------- */

    suspend fun answerForm(sectionId: String, assignmentId: String): AnswerForm {
        val data = api.call(
            action = "student.answers",
            payload = buildJsonObject {
                put("sectionId", sectionId)
                put("assignmentId", assignmentId)
            },
            token = requireToken()
        )
        return api.json.decodeFromJsonElement(AnswerForm.serializer(), data)
    }

    suspend fun saveAnswers(sectionId: String, assignmentId: String, answers: List<List<String>>): AnswersSaved {
        val data = api.call(
            action = "student.answers.save",
            payload = buildJsonObject {
                put("sectionId", sectionId)
                put("assignmentId", assignmentId)
                put("answers", kotlinx.serialization.json.buildJsonArray {
                    answers.forEach { row ->
                        add(kotlinx.serialization.json.buildJsonArray { row.forEach { add(kotlinx.serialization.json.JsonPrimitive(it)) } })
                    }
                })
            },
            token = requireToken()
        )
        return api.json.decodeFromJsonElement(AnswersSaved.serializer(), data)
    }

    /** Typed answers not saved yet, kept on the phone so a closed window loses nothing. */
    suspend fun answerDraft(sectionId: String, assignmentId: String): List<List<String>>? {
        val (_, text) = store.getCache("ans.draft:$sectionId:$assignmentId") ?: return null
        return runCatching {
            api.json.decodeFromString(
                kotlinx.serialization.builtins.ListSerializer(kotlinx.serialization.builtins.ListSerializer(String.serializer())), text
            )
        }.getOrNull()
    }

    suspend fun putAnswerDraft(sectionId: String, assignmentId: String, answers: List<List<String>>?) {
        val text = if (answers == null) "null" else api.json.encodeToString(
            kotlinx.serialization.builtins.ListSerializer(kotlinx.serialization.builtins.ListSerializer(String.serializer())), answers
        )
        store.putCache("ans.draft:$sectionId:$assignmentId", text)
    }

    /* ------------------------------ attendance ------------------------------ */

    suspend fun attendance(sectionId: String): AttendanceData {
        val data = api.call("student.attendance", buildJsonObject { put("sectionId", sectionId) }, requireToken())
        return api.json.decodeFromJsonElement(AttendanceData.serializer(), data)
    }

    suspend fun checkIn(sectionId: String, sessionId: String, code: String): CheckInResult {
        val data = api.call(
            action = "student.attendance.checkin",
            payload = buildJsonObject {
                put("sectionId", sectionId)
                put("sessionId", sessionId)
                put("code", code)
            },
            token = requireToken()
        )
        return api.json.decodeFromJsonElement(CheckInResult.serializer(), data)
    }

    /* ------------------------------ new scores ------------------------------ */
    /*  The phone remembers every score it has already told the student about
        ("<sectionId>|<assessmentId>" -> score). The first check after sign-in
        only records that baseline, so nobody gets a notification for scores
        they already had.                                                      */

    private val baselineSerializer = MapSerializer(String.serializer(), Double.serializer())

    private suspend fun loadBaseline(): MutableMap<String, Double>? {
        val (_, text) = store.getCache(KEY_SCORE_BASELINE) ?: return null
        return try {
            api.json.decodeFromString(baselineSerializer, text).toMutableMap()
        } catch (e: Exception) {
            null
        }
    }

    private suspend fun saveBaseline(map: Map<String, Double>) {
        store.putCache(KEY_SCORE_BASELINE, api.json.encodeToString(baselineSerializer, map))
    }

    /**
     * Asks the portal for the student's scores and returns the ones that are
     * new or changed since the last check. Updates the baseline either way.
     */
    suspend fun findNewScores(): List<NewScore> = checkUpdates().scores

    /** New scores and new instructor messages since the last check. */
    data class Updates(val scores: List<NewScore>, val messages: List<UpdateMessage>)

    suspend fun checkUpdates(): Updates {
        val data = api.call("student.updates", token = requireToken())
        val updates = api.json.decodeFromJsonElement(ScoreUpdates.serializer(), data)
        val messages = newMessages(updates.messages)
        return Updates(newScores(updates), messages)
    }

    /**
     * Unread messages whose id this phone has not seen before. The first check
     * only records what is there, like the score baseline.
     */
    private suspend fun newMessages(all: List<UpdateMessage>): List<UpdateMessage> {
        val seenText = store.getCache(KEY_MESSAGES_SEEN)?.let { (_, text) -> text }
        val seen = seenText?.split('\n')?.filter { it.isNotBlank() }?.toSet()
        store.putCache(KEY_MESSAGES_SEEN, all.joinToString("\n") { it.id })
        if (seen == null) return emptyList()
        return all.filter { !it.read && it.id !in seen }
    }

    private suspend fun newScores(updates: ScoreUpdates): List<NewScore> {
        val before = loadBaseline()

        // Keep what we knew about classes the server could not read this time,
        // so they don't all look "new" once it can again.
        val reported = updates.classes.map { it.id }.toSet()
        val next = mutableMapOf<String, Double>()
        before?.forEach { (key, value) ->
            if (key.substringBefore('|') !in reported) next[key] = value
        }
        updates.scores.forEach { next[scoreKey(it.sectionId, it.id)] = it.score }
        saveBaseline(next)

        if (before == null) return emptyList()
        val labels = updates.classes.associate { it.id to it.label }
        return updates.scores
            .filter { before[scoreKey(it.sectionId, it.id)] != it.score }
            .map { NewScore(it.sectionId, labels[it.sectionId].orEmpty(), it.name, it.score, it.max) }
    }

    /** Records the starting point right after sign-in. Never throws. */
    suspend fun ensureScoreBaseline() {
        if (loadBaseline() != null) return
        try {
            findNewScores()
        } catch (e: kotlinx.coroutines.CancellationException) {
            throw e
        } catch (e: Exception) {
            // The background check will set it up later.
        }
    }

    suspend fun askedForNotifications(): Boolean = store.getCache(KEY_ASKED_NOTIFICATIONS) != null

    suspend fun markAskedForNotifications() = store.putCache(KEY_ASKED_NOTIFICATIONS, "1")

    private fun scoreKey(sectionId: String, itemId: String) = "$sectionId|$itemId"

    /* --------------------------------- admin -------------------------------- */

    suspend fun cachedAdminHome(semesterId: String): Cached<AdminHome>? =
        readCache(keyAdminHome(semesterId), AdminHome.serializer())

    suspend fun adminHome(semesterId: String): Cached<AdminHome> =
        fetch(
            action = "admin.home",
            payload = buildJsonObject { if (semesterId.isNotBlank()) put("semesterId", semesterId) },
            cacheKey = keyAdminHome(semesterId),
            serializer = AdminHome.serializer()
        )

    suspend fun cachedAdminSection(sectionId: String): Cached<AdminSectionData>? =
        readCache(keyAdminSection(sectionId), AdminSectionData.serializer())

    suspend fun adminSection(sectionId: String): Cached<AdminSectionData> =
        fetch(
            action = "admin.section.data",
            payload = buildJsonObject { put("sectionId", sectionId) },
            cacheKey = keyAdminSection(sectionId),
            serializer = AdminSectionData.serializer()
        )

    /* ------------------------------- internals ------------------------------ */

    private suspend fun <T> fetch(
        action: String,
        payload: JsonObject,
        cacheKey: String,
        serializer: KSerializer<T>
    ): Cached<T> {
        val data = api.call(action, payload, requireToken())
        val value = api.json.decodeFromJsonElement(serializer, data)
        store.putCache(cacheKey, data.toString())
        return Cached(value, System.currentTimeMillis(), fromCache = false)
    }

    private suspend fun <T> readCache(key: String, serializer: KSerializer<T>): Cached<T>? {
        val (savedAt, text) = store.getCache(key) ?: return null
        return try {
            Cached(api.json.decodeFromString(serializer, text), savedAt, fromCache = true)
        } catch (e: Exception) {
            null // A cache we can no longer read is simply not a cache.
        }
    }

    private companion object {
        const val KEY_PROFILE = "profile"
        const val KEY_STUDENT_HOME = "student.home"
        const val KEY_SCORE_BASELINE = "scores.notified"
        const val KEY_ASKED_NOTIFICATIONS = "notifications.asked"
        const val KEY_MESSAGES_SEEN = "messages.notified"
        fun keyStudentClass(id: String) = "student.class:$id"
        fun keyLearn(id: String) = "student.learn:$id"
        fun keyAdminHome(id: String) = "admin.home:$id"
        fun keyAdminSection(id: String) = "admin.section:$id"
    }
}
