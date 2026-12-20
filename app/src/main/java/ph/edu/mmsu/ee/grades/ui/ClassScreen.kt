package ph.edu.mmsu.ee.grades.ui

import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.TextButton
import java.io.File
import androidx.core.content.FileProvider
import android.widget.Toast
import android.content.Context
import android.content.ActivityNotFoundException
import androidx.compose.ui.platform.LocalContext
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Button
import android.net.Uri
import android.content.Intent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import ph.edu.mmsu.ee.grades.data.ClassItem
import ph.edu.mmsu.ee.grades.data.DownloadedFile
import ph.edu.mmsu.ee.grades.data.Material
import ph.edu.mmsu.ee.grades.data.ProblemSet
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.saveable.rememberSaveable
import ph.edu.mmsu.ee.grades.data.Grade
import ph.edu.mmsu.ee.grades.data.StudentClass
import ph.edu.mmsu.ee.grades.data.Survey

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ClassScreen(
    sectionId: String,
    onBack: () -> Unit,
    onOpenLearn: () -> Unit,
    onOpenPortal: () -> Unit,
    onAuthLost: (String?) -> Unit
) {
    val vm: ClassViewModel = viewModel()
    val context = LocalContext.current
    // A view-only course file (module, syllabus, TOS…) open in the in-app viewer.
    var viewing by remember { mutableStateOf<Pair<File, String>?>(null) }

    // Which problem set the file picker is choosing an answer PDF for.
    var pickingFor by rememberSaveable { mutableStateOf<String?>(null) }
    val pickPdf = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        val target = pickingFor
        pickingFor = null
        if (uri == null || target == null) return@rememberLauncherForActivityResult
        vm.submit(
            assignmentId = target,
            read = { readPicked(context, uri) },
            onDone = { msg -> Toast.makeText(context, msg, Toast.LENGTH_LONG).show() },
            onError = { msg -> Toast.makeText(context, msg, Toast.LENGTH_LONG).show() }
        )
    }
    val showPdf: (DownloadedFile, String) -> Unit = { got, label ->
        if (got.downloadable) openPdf(context, got.file) else viewing = got.file to label
    }
    val toast: (String) -> Unit = { msg -> Toast.makeText(context, msg, Toast.LENGTH_LONG).show() }

    LaunchedEffect(sectionId) { vm.start(sectionId) }
    LaunchedEffect(vm.authLost) { vm.authLost?.let(onAuthLost) }

    viewing?.let { (file, label) ->
        ViewOnlyPdf(file = file, title = label, onClose = { viewing = null })
    }

    vm.answerForm?.let { form ->
        AnswersDialog(
            form = form,
            values = vm.answerValues,
            saving = vm.answerSaving,
            error = vm.answerError,
            savedMessage = vm.answerSavedMessage,
            onChange = { i, j, v -> vm.setAnswer(i, j, v) },
            onSave = { vm.saveAnswers() },
            onClose = { vm.closeAnswers() }
        )
    }

    val data = vm.data
    val title = data?.section?.run { subjectCode.ifBlank { name } }?.ifBlank { "Class" } ?: "Class"

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(text = title, maxLines = 1) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                },
                actions = {
                    IconButton(onClick = { vm.refresh() }) {
                        Icon(Icons.Filled.Refresh, contentDescription = "Refresh")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            if (vm.loading) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
            }
            if (vm.showingCache && vm.savedAt > 0L) {
                StaleNotice(vm.savedAt)
            }

            when {
                data == null && vm.loading -> LoadingBlock()

                data == null -> MessageBlock(
                    title = "Could not open this class",
                    body = vm.error ?: "Try again when you have a connection.",
                    actionLabel = "Try again",
                    onAction = { vm.refresh() }
                )

                else -> LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(
                        start = 16.dp, end = 16.dp, top = 8.dp, bottom = 40.dp
                    ),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    item { ClassHeader(data) }

                    data.survey?.takeIf { it.url.startsWith("https://") }?.let { survey ->
                        item { SurveyCard(survey) }
                    }

                    item { LearnCard(onOpenLearn) }

                    item {
                        PortalCard(
                            title = "🧪 Exams",
                            body = "Unit exams open in the full portal (same as on the website).",
                            onOpen = onOpenPortal
                        )
                    }

                    vm.attendance?.let { att ->
                        item {
                            AttendanceCard(
                                data = att,
                                checkingIn = vm.checkingIn,
                                error = vm.checkInError,
                                onCheckIn = { sid, code -> vm.checkIn(sid, code, toast) }
                            )
                        }
                    }

                    if (data.assignments.isNotEmpty()) {
                        item {
                            ProblemSetsCard(
                                sets = data.assignments,
                                materials = data.materials,
                                opening = vm.openingFile,
                                uploading = vm.uploading,
                                onGetSet = { ps ->
                                    vm.openMySet(ps.id, context.cacheDir, { showPdf(it, ps.title) }, toast)
                                },
                                onOpenMaterial = { id, label ->
                                    vm.openFile(id, context.cacheDir, { showPdf(it, label) }, toast)
                                },
                                onUpload = { ps ->
                                    pickingFor = ps.id
                                    pickPdf.launch(arrayOf("application/pdf"))
                                },
                                onViewMine = { ps ->
                                    vm.openMySubmission(ps.id, context.cacheDir, { showPdf(it, ps.title) }, toast)
                                },
                                answersLoading = vm.answerLoading,
                                onAnswers = { ps -> vm.openAnswers(ps.id, toast) }
                            )
                        }
                    }

                    val materials = data.materials.ifEmpty {
                        data.files.map { Material(id = it.kind, title = it.label, name = it.name, size = it.size) }
                    }
                    if (materials.isNotEmpty()) {
                        item {
                            MaterialsCard(
                                materials = materials,
                                opening = vm.openingFile,
                                onOpen = { m ->
                                    vm.openFile(m.id, context.cacheDir, { showPdf(it, m.title) }, toast)
                                }
                            )
                        }
                    }

                    vm.error?.let { message ->
                        item { ErrorBanner(message = message, onRetry = { vm.refresh() }) }
                    }

                    if (data.showRunningGrade) {
                        item { RunningGradeCard(data.grade) }
                    }

                    item {
                        SectionHeader(
                            "${data.items.size} assessment${if (data.items.size == 1) "" else "s"}"
                        )
                    }

                    if (data.items.isEmpty()) {
                        item {
                            Text(
                                text = "Nothing has been published for this class yet.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.padding(vertical = 24.dp)
                            )
                        }
                    }

                    items(data.items, key = { it.id }) { assessment ->
                        AssessmentRow(
                            item = assessment,
                            showClassAverage = data.showClassAverage
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ClassHeader(data: StudentClass) {
    Column(Modifier.padding(vertical = 6.dp)) {
        if (data.section.subjectTitle.isNotBlank()) {
            Text(
                text = data.section.subjectTitle,
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold
            )
            Spacer(Modifier.height(6.dp))
        }
        InfoRow("Section", data.section.name)
        InfoRow("Instructor", data.section.instructor)
        InfoRow("Schedule", data.section.schedule)
        InfoRow("Room", data.section.room)
        InfoRow("Semester", data.section.semesterName)
        InfoRow("Class size", if (data.classSize > 0) "${data.classSize} students" else "")
    }
}

@Composable
private fun RunningGradeCard(grade: Grade) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surfaceVariant
        )
    ) {
        Row(
            modifier = Modifier.padding(16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(Modifier.weight(1f)) {
                Text(
                    text = "Running grade",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = grade.percent?.let { "${it.tidy()}%" } ?: "Not yet available",
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.SemiBold
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = buildString {
                        append("${grade.recorded} of ${grade.items} recorded")
                        if (grade.mode == "weighted" && grade.weightCovered != null) {
                            append(" · ${grade.weightCovered.tidy()}% of the weight")
                        }
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Spacer(Modifier.width(12.dp))
            GradePill(grade = grade.grade, remark = grade.remark)
        }
    }
}

@Composable
private fun AssessmentRow(item: ClassItem, showClassAverage: Boolean) {
    Column(Modifier.fillMaxWidth().padding(vertical = 10.dp)) {
        Row(verticalAlignment = Alignment.Top) {
            Column(Modifier.weight(1f)) {
                Text(
                    text = item.name.ifBlank { item.type },
                    style = MaterialTheme.typography.bodyLarge,
                    fontWeight = FontWeight.Medium
                )
                Spacer(Modifier.height(2.dp))
                val meta = buildList {
                    add(item.type)
                    if (item.weight > 0.0) add("${item.weight.tidy()}% weight")
                    if (item.date.isNotBlank()) add(item.date)
                }.joinToString(" · ")
                Text(
                    text = meta,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Spacer(Modifier.width(12.dp))

            Column(horizontalAlignment = Alignment.End) {
                if (item.isRecorded) {
                    Text(
                        text = "${item.score.orDash()} / ${item.max.tidy()}",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                    item.percent?.let {
                        Text(
                            text = "${it.tidy()}%",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                } else {
                    Text(
                        text = "Not recorded",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "out of ${item.max.tidy()}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        if (showClassAverage && item.classAverage != null) {
            Spacer(Modifier.height(6.dp))
            Text(
                text = buildString {
                    append("Class average ${item.classAverage.tidy()}")
                    item.classHigh?.let { append(" · high ${it.tidy()}") }
                    item.recordedCount?.let { append(" · $it recorded") }
                },
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        Spacer(Modifier.height(10.dp))
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
    }
}

@Composable
private fun SurveyCard(survey: Survey) {
    val context = LocalContext.current
    val done = survey.submitted == true
    val open = {
        runCatching {
            context.startActivity(
                Intent(Intent.ACTION_VIEW, Uri.parse(survey.url))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
        }
        Unit
    }
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(
            containerColor = if (done) MaterialTheme.colorScheme.surfaceVariant
            else MaterialTheme.colorScheme.secondaryContainer
        )
    ) {
        Column(Modifier.padding(16.dp)) {
            Text(
                text = "Course outcome self-assessment",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold
            )
            Spacer(Modifier.height(4.dp))
            Text(
                text = if (done) "✓ Submitted — thank you."
                else "Rate how well you reached this class's course outcomes. It takes a few minutes.",
                style = MaterialTheme.typography.bodyMedium
            )
            Spacer(Modifier.height(12.dp))
            if (done) {
                OutlinedButton(onClick = open) { Text("Open the survey again") }
            } else {
                Button(onClick = open) { Text("Answer the survey") }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun LearnCard(onOpen: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        onClick = onOpen,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.primaryContainer)
    ) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("📚", style = MaterialTheme.typography.headlineSmall)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text("Learning space", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                Text(
                    "Lectures, exercises, videos and board-exam problems, unit by unit.",
                    style = MaterialTheme.typography.bodySmall
                )
            }
            Text("›", style = MaterialTheme.typography.headlineSmall)
        }
    }
}

@Composable
private fun MaterialsCard(materials: List<Material>, opening: String?, onOpen: (Material) -> Unit) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(vertical = 12.dp)) {
            Text(
                text = "Materials",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(horizontal = 16.dp)
            )
            var lastGroup: String? = null
            materials.forEachIndexed { i, m ->
                if (m.group.isNotBlank() && m.group != lastGroup) {
                    Text(
                        text = m.group,
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.padding(start = 16.dp, top = 12.dp, end = 16.dp)
                    )
                } else if (i > 0) {
                    HorizontalDivider(modifier = Modifier.padding(horizontal = 16.dp))
                }
                lastGroup = m.group
                Row(
                    modifier = Modifier.fillMaxWidth().padding(start = 16.dp, end = 8.dp, top = 6.dp, bottom = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(m.title.ifBlank { m.name }, style = MaterialTheme.typography.bodyLarge)
                        Text(
                            text = listOf(m.typeLabel, if (m.size > 0) fileSizeLabel(m.size) else "")
                                .filter { it.isNotBlank() }.joinToString(" · "),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    if (opening == m.id) {
                        CircularProgressIndicator(modifier = Modifier.padding(12.dp).size(20.dp), strokeWidth = 2.dp)
                    } else {
                        TextButton(onClick = { onOpen(m) }, enabled = opening == null) { Text("View") }
                    }
                }
            }
        }
    }
}

@Composable
private fun ProblemSetsCard(
    sets: List<ProblemSet>,
    materials: List<Material>,
    opening: String?,
    uploading: String?,
    onGetSet: (ProblemSet) -> Unit,
    onOpenMaterial: (String, String) -> Unit,
    onUpload: (ProblemSet) -> Unit,
    onViewMine: (ProblemSet) -> Unit,
    answersLoading: String?,
    onAnswers: (ProblemSet) -> Unit
) {
    Card(modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(vertical = 12.dp)) {
            Text(
                text = "Problem sets",
                style = MaterialTheme.typography.titleMedium,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.padding(horizontal = 16.dp)
            )
            sets.forEachIndexed { i, ps ->
                if (i > 0) HorizontalDivider(modifier = Modifier.padding(horizontal = 16.dp, vertical = 4.dp))
                Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp)) {
                    Text(ps.title, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
                    val due = buildString {
                        if (ps.dueAt.isNotBlank()) append("Due ${ps.dueAt}")
                        if (ps.pastDue) append(if (ps.allowLate) " · past due, late accepted" else " · closed")
                    }
                    if (due.isNotBlank()) {
                        Text(due, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    if (ps.instructions.isNotBlank()) {
                        Spacer(Modifier.height(4.dp))
                        Text(ps.instructions, style = MaterialTheme.typography.bodyMedium)
                    }
                    Spacer(Modifier.height(6.dp))
                    val status = when {
                        ps.score != null -> "Score: ${ps.score.tidy()}" + (ps.max?.let { " / ${it.tidy()}" } ?: "")
                        ps.submission != null -> "✓ Submitted ${ps.submission.submittedAt}" + if (ps.submission.late) " (late)" else ""
                        else -> "Not submitted yet"
                    }
                    Text(
                        status,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = if (ps.submission == null && ps.score == null) MaterialTheme.colorScheme.error
                        else MaterialTheme.colorScheme.primary
                    )
                    if (ps.typed && ps.locked.isBlank()) {
                        val t = ps.answers
                        Text(
                            when {
                                t == null -> "Final answers: not typed yet — press “Type my answers”."
                                t.graded -> "Final answers graded: ${t.correct ?: 0} right"
                                else -> "✓ Final answers saved (${t.filled} typed) on ${t.savedAt}" +
                                    (if (t.late) " · late" else "") + " · you can change them until they are graded"
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    if (ps.locked.isNotBlank()) {
                        Spacer(Modifier.height(8.dp))
                        Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
                            Text("🔒 " + ps.locked, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(10.dp))
                        }
                        return@Column
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        val busy = opening != null || uploading != null
                        if (ps.typed && (ps.canSubmit || ps.answers?.graded == true)) {
                            val gradedA = ps.answers?.graded == true
                            BusyButton(
                                label = if (gradedA) "My graded answers" else "✎ Type my answers",
                                spinning = answersLoading == ps.id, enabled = !busy && answersLoading == null, primary = !gradedA
                            ) { onAnswers(ps) }
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        val busy = opening != null || uploading != null
                        if (ps.sets > 0) {
                            BusyButton(
                                label = ps.mySet?.let { "My problem set (Set $it)" } ?: "Get my problem set",
                                spinning = opening == "set:${ps.id}", enabled = !busy, primary = ps.submission == null
                            ) { onGetSet(ps) }
                        } else if (ps.materialId.isNotBlank()) {
                            val label = materials.firstOrNull { it.id == ps.materialId }?.title ?: ps.title
                            BusyButton("Problem set", opening == ps.materialId, !busy, ps.submission == null) {
                                onOpenMaterial(ps.materialId, label)
                            }
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        val busy = opening != null || uploading != null
                        if (ps.canSubmit) {
                            BusyButton(
                                label = if (ps.submission != null) "Replace my answer (PDF)" else "Upload my answer (PDF)",
                                spinning = uploading == ps.id, enabled = !busy, primary = false
                            ) { onUpload(ps) }
                        }
                        if (ps.submission != null && !ps.submission.fileDeleted) {
                            TextButton(onClick = { onViewMine(ps) }, enabled = !busy) {
                                if (opening == "sub:${ps.id}") CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
                                else Text("View mine")
                            }
                        }
                    }
                    if (uploading == ps.id) {
                        Text(
                            "Uploading… keep the app open.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun BusyButton(label: String, spinning: Boolean, enabled: Boolean, primary: Boolean, onClick: () -> Unit) {
    val content: @Composable () -> Unit = {
        if (spinning) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp) else Text(label)
    }
    if (primary) Button(onClick = onClick, enabled = enabled) { content() }
    else OutlinedButton(onClick = onClick, enabled = enabled) { content() }
}

/** Reads the picked PDF: its display name and bytes (refuses files over 10 MB before reading them all). */
private suspend fun readPicked(context: Context, uri: Uri): Pair<String, ByteArray> =
    kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) {
        var name = "answer.pdf"
        var size = -1L
        context.contentResolver.query(uri, null, null, null, null)?.use { c ->
            if (c.moveToFirst()) {
                val n = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sz = c.getColumnIndex(OpenableColumns.SIZE)
                if (n >= 0) c.getString(n)?.let { name = it }
                if (sz >= 0 && !c.isNull(sz)) size = c.getLong(sz)
            }
        }
        if (size > 10L * 1024 * 1024) throw ph.edu.mmsu.ee.grades.data.ApiException(
            "The file is larger than 10 MB. Scan at a lower resolution and try again."
        )
        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            ?: throw java.io.IOException("unreadable")
        name to bytes
    }

private fun fileSizeLabel(bytes: Long): String =
    if (bytes >= 1_048_576) String.format(java.util.Locale.US, "%.1f MB", bytes / 1_048_576.0)
    else "${maxOf(1, bytes / 1024)} KB"

/** Hand the downloaded PDF to the phone's PDF viewer through our FileProvider. */
private fun openPdf(context: Context, file: File) {
    val uri = FileProvider.getUriForFile(context, context.packageName + ".files", file)
    val intent = Intent(Intent.ACTION_VIEW)
        .setDataAndType(uri, "application/pdf")
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
        context.startActivity(Intent.createChooser(intent, file.name).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: ActivityNotFoundException) {
        Toast.makeText(context, "Install a PDF viewer to open this file.", Toast.LENGTH_LONG).show()
    }
}
