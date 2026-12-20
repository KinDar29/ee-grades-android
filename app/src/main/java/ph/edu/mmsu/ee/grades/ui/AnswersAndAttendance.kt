package ph.edu.mmsu.ee.grades.ui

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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.BaselineShift
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import ph.edu.mmsu.ee.grades.data.AnswerField
import ph.edu.mmsu.ee.grades.data.AnswerForm
import ph.edu.mmsu.ee.grades.data.AttendanceData

/* ------------------------------ typed answers ------------------------------ */

/** Labels may hold <sub>/<sup> (e.g. "I<sub>1</sub>"); everything else is plain text. */
fun answerLabel(raw: String): AnnotatedString = buildAnnotatedString {
    val re = Regex("<(sub|sup)>(.*?)</\\1>", RegexOption.IGNORE_CASE)
    var at = 0
    re.findAll(raw).forEach { m ->
        append(raw.substring(at, m.range.first))
        val shift = if (m.groupValues[1].equals("sub", true)) BaselineShift.Subscript else BaselineShift.Superscript
        pushStyle(SpanStyle(baselineShift = shift, fontSize = 11.sp))
        append(m.groupValues[2])
        pop()
        at = m.range.last + 1
    }
    append(raw.substring(at))
}

/** Same reading as the portal (`ansReadable` in App.html): does the text look like a number / phasor? */
fun answerReadable(kind: String, v: String): Boolean {
    var t = v.replace(Regex("[\u2212\u2013\u2014]"), "-").replace(Regex("\\s+"), "")
        .replace(Regex("(\\d),(?=\\d{3}(?!\\d))"), "$1")
        .replace(Regex("[°º]|deg", RegexOption.IGNORE_CASE), "")
        .replace(Regex("[x×*]10\\^?\\(?([+-]?\\d+)\\)?", RegexOption.IGNORE_CASE), "e$1")
    if (t.isEmpty()) return true
    val n = "(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?"
    val num = Regex("^[+-]?$n", RegexOption.IGNORE_CASE)
    return when (kind) {
        "cx" -> {
            t = t.replace(Regex("[ΩVAWS]+$"), "")
            val p = t.split(Regex("∠|<|@|/_|cis", RegexOption.IGNORE_CASE))
            if (p.size == 2) num.containsMatchIn(p[0]) && num.containsMatchIn(p[1])
            else Regex("^([+-]?$n)?(?:([+-])?[ji]($n)?|([+-]$n)?[ji])?$", RegexOption.IGNORE_CASE).matches(t)
        }
        "ch" -> true
        else -> num.containsMatchIn(t)
    }
}

/**
 * The typed-answers window, like the portal's: one row per item, a box per
 * answer field, saved to the phone as you type, "Save my answers" sends them.
 * After grading: ✓ / ✗ per item and the correct value(s) under each ✗.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AnswersDialog(
    form: AnswerForm,
    values: List<List<String>>,
    saving: Boolean,
    error: String?,
    savedMessage: String?,
    onChange: (Int, Int, String) -> Unit,
    onSave: () -> Unit,
    onClose: () -> Unit
) {
    val graded = form.saved?.graded == true
    val readOnly = !form.canSave
    val marks = if (graded) form.saved?.marks else null
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Surface(Modifier.fillMaxSize()) {
            Scaffold(
                topBar = {
                    TopAppBar(
                        title = { Text("Final answers · Set ${form.setNo}") },
                        navigationIcon = {
                            IconButton(onClick = onClose) { Icon(Icons.Filled.Close, contentDescription = "Close") }
                        }
                    )
                },
                bottomBar = {
                    Column(Modifier.fillMaxWidth()) {
                        HorizontalDivider()
                        val answered = values.count { row -> row.any { it.isNotBlank() } }
                        val bad = form.items.withIndex().sumOf { (i, fields) ->
                            fields.withIndex().count { (j, f) -> !answerReadable(f.k, values.getOrNull(i)?.getOrNull(j).orEmpty().stripSense(f)) }
                        }
                        Row(
                            Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                "$answered of ${form.items.size} answered" + if (bad > 0) " · $bad can't be read" else "",
                                style = MaterialTheme.typography.bodySmall,
                                color = if (bad > 0) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.weight(1f)
                            )
                            if (!readOnly) {
                                Button(onClick = onSave, enabled = !saving) { Text(if (saving) "Saving…" else "Save my answers") }
                            } else {
                                TextButton(onClick = onClose) { Text("Close") }
                            }
                        }
                    }
                }
            ) { padding ->
                LazyColumn(
                    modifier = Modifier.fillMaxSize().padding(padding),
                    contentPadding = PaddingValues(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    item {
                        Text(form.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                        Text(
                            "Due ${form.dueAt} · ${form.items.size} items × ${form.points.tidy()} points",
                            style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            "Type the final answer of every item exactly as on your paper. An item counts only when it is within 1% " +
                                "of the correct value (angles within 1°). Phasors: magnitude<angle, e.g. 12.5<-36.87, or rectangular, " +
                                "e.g. 10 - j7.5. Type numbers in the unit shown. You can change your answers until they are graded.",
                            style = MaterialTheme.typography.bodySmall
                        )
                        savedMessage?.let { Notice("✓ $it", ok = true) }
                        error?.let { Notice(it, ok = false) }
                        when {
                            graded -> Notice(
                                "Graded: ${form.saved?.correct ?: 0} of ${form.items.size} right" +
                                    (form.saved?.score?.let { " · ${it.tidy()} points recorded" } ?: "") + "." +
                                    (if ((form.saved?.correct ?: 0) < form.items.size)
                                        " The correct answer is shown in red under each ✗ item, so you can find where your solution went wrong." else ""),
                                ok = true
                            )
                            readOnly -> Notice("The due time has passed, so answers can no longer be changed.", ok = false)
                        }
                    }
                    itemsIndexed(form.items) { i, fields ->
                        AnswerItem(
                            no = i + 1,
                            fields = fields,
                            values = values.getOrNull(i).orEmpty(),
                            mark = marks?.getOrNull(i),
                            key = form.keys?.getOrNull(i),
                            readOnly = readOnly,
                            onChange = { j, v -> onChange(i, j, v) }
                        )
                    }
                }
            }
        }
    }
}

private fun String.stripSense(f: AnswerField): String =
    if (f.k == "pf") replace(Regex("\\s*(lagging|leading|unity)\\s*$", RegexOption.IGNORE_CASE), "") else this

@Composable
private fun Notice(text: String, ok: Boolean) {
    Spacer(Modifier.height(8.dp))
    Card(
        colors = CardDefaults.cardColors(
            containerColor = if (ok) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.errorContainer
        )
    ) {
        Text(text, style = MaterialTheme.typography.bodyMedium, modifier = Modifier.padding(12.dp))
    }
}

@Composable
private fun AnswerItem(
    no: Int,
    fields: List<AnswerField>,
    values: List<String>,
    mark: Int?,
    key: List<String>?,
    readOnly: Boolean,
    onChange: (Int, String) -> Unit
) {
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("$no.", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                if (mark != null) {
                    Spacer(Modifier.width(8.dp))
                    Text(
                        if (mark == 1) "✓" else "✗",
                        style = MaterialTheme.typography.titleMedium,
                        color = if (mark == 1) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.error
                    )
                }
            }
            fields.forEachIndexed { j, f ->
                Spacer(Modifier.height(6.dp))
                AnswerFieldBox(f, values.getOrNull(j).orEmpty(), readOnly) { onChange(j, it) }
            }
            if (key != null) {
                Spacer(Modifier.height(6.dp))
                Text(
                    buildAnnotatedString {
                        append("Correct: ")
                        fields.forEachIndexed { j, f ->
                            if (j > 0) append(" · ")
                            append(answerLabel(f.l))
                            append(" = ")
                            pushStyle(SpanStyle(fontWeight = FontWeight.Bold))
                            append(key.getOrNull(j).orEmpty())
                            pop()
                            if (f.u.isNotBlank() && f.k != "pf" && f.k != "ch") append(" " + f.u)
                        }
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }
        }
    }
}

@Composable
private fun AnswerFieldBox(f: AnswerField, value: String, readOnly: Boolean, onChange: (String) -> Unit) {
    when (f.k) {
        "ch" -> {
            Text(answerLabel(f.l), style = MaterialTheme.typography.bodyMedium)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                f.o.forEach { o ->
                    FilterChip(selected = value == o, onClick = { onChange(if (value == o) "" else o) },
                        label = { Text(o) }, enabled = !readOnly)
                }
            }
        }
        "pf" -> {
            val sense = Regex("(lagging|leading|unity)\\s*$", RegexOption.IGNORE_CASE).find(value)?.groupValues?.get(1)?.lowercase().orEmpty()
            val num = value.stripSense(f)
            fun join(n: String, s: String) = if (n.isNotBlank() && s.isNotBlank()) "${n.trim()} $s" else n.trim().ifBlank { if (s.isNotBlank()) " $s" else "" }
            OutlinedTextField(
                value = num, onValueChange = { onChange(join(it, sense)) },
                label = { Text(answerLabel(f.l)) }, singleLine = true, enabled = !readOnly,
                isError = !answerReadable("num", num),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                modifier = Modifier.fillMaxWidth()
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("lagging", "leading", "unity").forEach { s ->
                    FilterChip(selected = sense == s, onClick = { onChange(join(num, if (sense == s) "" else s)) },
                        label = { Text(s) }, enabled = !readOnly)
                }
            }
        }
        else -> {
            val cx = f.k == "cx"
            val ok = answerReadable(f.k, value)
            val hint: (@Composable () -> Unit)? = if (cx) { { Text("12.5<-36.87 or 10 - j7.5") } } else null
            val unit: (@Composable () -> Unit)? = if (f.u.isNotBlank()) { { Text(f.u) } } else null
            val help: (@Composable () -> Unit)? = if (!ok) { { Text("Can't be read as a number" + if (cx) " or phasor" else "") } } else null
            OutlinedTextField(
                value = value, onValueChange = onChange,
                label = { Text(answerLabel(f.l)) },
                placeholder = hint,
                suffix = unit,
                singleLine = true, enabled = !readOnly,
                isError = !ok,
                supportingText = help,
                keyboardOptions = KeyboardOptions(keyboardType = if (cx) KeyboardType.Text else KeyboardType.Decimal),
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

/* -------------------------------- attendance -------------------------------- */

/**
 * "🕘 Attendance", like the portal card: while a meeting is open the student
 * types the 4-digit code shown in class; below, the totals. Attendance has
 * no bearing on grades (owner's rule).
 */
@Composable
fun AttendanceCard(
    data: AttendanceData,
    checkingIn: Boolean,
    error: String?,
    onCheckIn: (sessionId: String, code: String) -> Unit
) {
    val open = data.open
    if (open == null && data.history.isEmpty()) return
    var code by rememberSaveable(open?.sessionId) { mutableStateOf("") }
    Card(Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp)) {
            Text("🕘 Attendance", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(4.dp))
            if (open != null) {
                val done = open.status == "PRESENT" || open.status == "LATE"
                Text(
                    "Class now: ${open.day} ${open.start}–${open.end}",
                    style = MaterialTheme.typography.bodyMedium
                )
                if (done) {
                    Text(
                        "✓ Checked in at ${open.at}" + if (open.status == "LATE") " (late)" else "",
                        style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.primary,
                        fontWeight = FontWeight.SemiBold
                    )
                } else {
                    Spacer(Modifier.height(6.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = code,
                            onValueChange = { code = it.filter(Char::isDigit).take(4) },
                            label = { Text("Code on the screen") },
                            singleLine = true,
                            enabled = !checkingIn,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
                            modifier = Modifier.weight(1f)
                        )
                        Spacer(Modifier.width(8.dp))
                        Button(onClick = { onCheckIn(open.sessionId, code) }, enabled = code.length == 4 && !checkingIn) {
                            Text(if (checkingIn) "…" else "Check in")
                        }
                    }
                    Text(
                        "Late after ${data.lateMinutes} minutes.",
                        style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    error?.let {
                        Text(it, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                    }
                }
                Spacer(Modifier.height(8.dp))
            }
            val t = data.totals
            Text(
                "Present ${t.present} · Late ${t.late} · Absent ${t.absent}",
                style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}
