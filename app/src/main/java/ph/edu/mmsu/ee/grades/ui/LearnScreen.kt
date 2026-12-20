package ph.edu.mmsu.ee.grades.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.widget.Toast
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.clickable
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
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.FilterChip
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.viewmodel.compose.viewModel
import ph.edu.mmsu.ee.grades.data.LearnEntry
import ph.edu.mmsu.ee.grades.data.LearnData
import ph.edu.mmsu.ee.grades.data.LearnItemData
import ph.edu.mmsu.ee.grades.data.LearnUnitState
import ph.edu.mmsu.ee.grades.data.LearnTopic
import ph.edu.mmsu.ee.grades.data.LearnUnit
import ph.edu.mmsu.ee.grades.data.LearnVideo

/**
 * The class's learning space, like the portal's: units → topics → lectures,
 * exercises and videos. One screen with its own small back stack
 * (item → topic → unit → outline), so the outline is fetched once.
 * Lecture and exercise pages are the same self-contained HTML files the
 * portal shows. Like the portal (from app 1.4.0): opening a lecture and
 * passing an exercise count toward the unit's %, the unit self-assessment
 * opens at 100%, and the next unit opens once it is answered.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LearnScreen(
    sectionId: String,
    onBack: () -> Unit,
    onAuthLost: (String?) -> Unit
) {
    val vm: LearnViewModel = viewModel()
    LaunchedEffect(sectionId) { vm.start(sectionId) }
    LaunchedEffect(vm.authLost) { vm.authLost?.let(onAuthLost) }

    var unitNo by rememberSaveable { mutableStateOf<Int?>(null) }
    var topicId by rememberSaveable { mutableStateOf<String?>(null) }
    var assessUnit by rememberSaveable { mutableStateOf<Int?>(null) }
    val context = LocalContext.current
    LaunchedEffect(vm.notice) {
        vm.notice?.let { Toast.makeText(context, it, Toast.LENGTH_LONG).show(); vm.clearNotice() }
    }

    val data = vm.data
    val unit = data?.units?.firstOrNull { it.no == unitNo }
    val topic = unit?.topics?.firstOrNull { it.id == topicId }
    val item = vm.item

    val goBack: () -> Unit = {
        when {
            item != null || vm.itemError != null -> vm.closeItem()
            assessUnit != null -> assessUnit = null
            topicId != null -> topicId = null
            unitNo != null -> unitNo = null
            else -> onBack()
        }
    }
    BackHandler(onBack = goBack)

    val title = when {
        item != null -> item.title
        assessUnit != null && unit != null -> "Unit ${unit.roman} self-assessment"
        topic != null -> topicLabel(topic)
        unit != null -> "Unit ${unit.roman}"
        else -> "Learning space"
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                navigationIcon = {
                    IconButton(onClick = goBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
                },
                actions = {
                    if (item == null) {
                        IconButton(onClick = { vm.refresh() }) { Icon(Icons.Filled.Refresh, contentDescription = "Refresh") }
                    }
                }
            )
        }
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            if (vm.loading || vm.itemLoading != null) LinearProgressIndicator(Modifier.fillMaxWidth())
            if (item == null && vm.showingCache && vm.savedAt > 0L) StaleNotice(vm.savedAt)

            when {
                item != null -> {
                    // A SUPP entry opens its item directly, so prev/next follow its own topic.
                    val owner = data?.units?.flatMap { it.topics }?.firstOrNull { it.id == item.lessonId }
                    val state = data?.progress?.items?.get(item.id)
                    ItemPage(
                        item, owner,
                        done = state?.done == true,
                        watchPass = state != null && state.need == "PASSED" && !state.done,
                        onPassed = { vm.exercisePassed(it) },
                        onOpen = { vm.openItem(it) }
                    )
                }
                vm.itemError != null -> MessageBlock(
                    title = "Could not open this page",
                    body = vm.itemError ?: "",
                    actionLabel = "Back",
                    onAction = { vm.closeItem() }
                )
                data == null && vm.loading -> LoadingBlock()
                data == null -> MessageBlock(
                    title = "Could not open the learning space",
                    body = vm.error ?: "Try again when you have a connection.",
                    actionLabel = "Try again",
                    onAction = { vm.refresh() }
                )
                data.units.isEmpty() -> MessageBlock(
                    title = "Nothing here yet",
                    body = "Your instructor hasn't added lessons for this subject.",
                    actionLabel = "Back",
                    onAction = onBack
                )
                assessUnit != null && unit != null -> AssessPage(
                    unit = unit,
                    state = data.progress?.units?.get(unit.no.toString()),
                    sending = vm.assessing,
                    error = vm.assessError,
                    onSend = { ratings -> vm.assess(unit.no, ratings) { assessUnit = null } }
                )
                topic != null -> TopicPage(topic, data, onOpen = { vm.openItem(it) })
                unit != null -> UnitPage(
                    unit, data,
                    onTopic = { t ->
                        if (t.isSupp) t.readingOrder.firstOrNull()?.let { vm.openItem(it.id) }
                        else topicId = t.id
                    },
                    onAssess = { assessUnit = unit.no },
                    onOpen = { vm.openItem(it) }
                )
                else -> OutlinePage(data, vm.error, onUnit = { u ->
                    val st = data.progress?.units?.get(u.no.toString())
                    if (st?.locked == true) {
                        val prev = data.units.getOrNull(data.units.indexOf(u) - 1)
                        Toast.makeText(
                            context,
                            "Unit ${u.roman} opens after you answer the" + (prev?.let { " Unit ${it.roman}" } ?: "") +
                                " self-assessment (at the end of the unit, once every lecture and exercise is done).",
                            Toast.LENGTH_LONG
                        ).show()
                    } else {
                        unitNo = u.no; topicId = null; assessUnit = null
                    }
                })
            }
        }
    }
}

private fun topicLabel(t: LearnTopic) =
    if (t.isSupp || t.no.isBlank()) t.title else "${t.no}. ${t.title}"

@Composable
private fun OutlinePage(data: LearnData, error: String?, onUnit: (LearnUnit) -> Unit) {
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        error?.let { item { ErrorBanner(message = it, onRetry = null) } }
        items(data.units, key = { it.no }) { u ->
            val st = data.progress?.units?.get(u.no.toString())
            Card(modifier = Modifier.fillMaxWidth().clickable { onUnit(u) }) {
                Column(Modifier.padding(16.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            (if (st?.locked == true) "🔒 " else "") + "Unit ${u.roman}",
                            style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.weight(1f)
                        )
                        st?.let { UnitStateLabel(it) }
                    }
                    Text(u.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    st?.takeIf { it.total > 0 }?.let { s ->
                        Spacer(Modifier.height(6.dp))
                        LinearProgressIndicator(progress = { s.pct / 100f }, modifier = Modifier.fillMaxWidth())
                    }
                    Spacer(Modifier.height(6.dp))
                    u.topics.forEach { t ->
                        Text(
                            (if (t.isSupp) "📝 " else "• ") + topicLabel(t),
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
private fun UnitStateLabel(st: LearnUnitState) {
    val text = when {
        st.locked -> "Locked"
        st.assessed -> "✓ ${st.pct}% · self-assessed"
        st.total > 0 -> "${st.pct}%"
        else -> ""
    }
    if (text.isNotBlank()) {
        Text(text, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** Lectures opened / exercises passed in a topic, as the portal counts them. */
private fun topicDone(t: LearnTopic, data: LearnData): Pair<Int, Int> {
    val items = data.progress?.items ?: return 0 to 0
    val mine = t.readingOrder.mapNotNull { items[it.id] }
    return mine.count { it.done } to mine.size
}

@Composable
private fun UnitPage(
    unit: LearnUnit,
    data: LearnData,
    onTopic: (LearnTopic) -> Unit,
    onAssess: () -> Unit,
    onOpen: (String) -> Unit
) {
    val st = data.progress?.units?.get(unit.no.toString())
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Text(unit.title, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
            st?.takeIf { it.total > 0 }?.let { s ->
                Spacer(Modifier.height(6.dp))
                LinearProgressIndicator(progress = { s.pct / 100f }, modifier = Modifier.fillMaxWidth())
                Text(
                    "${s.pct}% done · ${s.done} of ${s.total} lectures and exercises",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        items(unit.topics, key = { it.id }) { t ->
            val count = listOf(
                t.videos.size to "video", t.lectures.size to "lecture", t.exercises.size to "exercise"
            ).filter { it.first > 0 }.joinToString(" · ") { (n, w) -> "$n $w${if (n == 1) "" else "s"}" }
            Card(
                modifier = Modifier.fillMaxWidth().clickable { onTopic(t) },
                colors = if (t.isSupp) CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)
                else CardDefaults.cardColors()
            ) {
                Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(if (t.isSupp) "📝" else t.no.ifBlank { "•" }, style = MaterialTheme.typography.titleLarge,
                        color = MaterialTheme.colorScheme.primary, modifier = Modifier.width(36.dp))
                    val (dn, tot) = topicDone(t, data)
                    Column(Modifier.weight(1f)) {
                        Text(t.title, style = MaterialTheme.typography.titleMedium)
                        Text(
                            count.ifBlank { "Coming soon" } + (if (tot > 0) " · $dn of $tot done" + (if (dn == tot) " ✓" else "") else ""),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text("›", style = MaterialTheme.typography.headlineSmall)
                }
            }
        }
        if (unit.outcomes.isNotEmpty() && st != null) {
            item { AssessCard(unit, st, data, onAssess, onOpen) }
        }
    }
}

@Composable
private fun AssessCard(unit: LearnUnit, st: LearnUnitState, data: LearnData, onAssess: () -> Unit, onOpen: (String) -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.tertiaryContainer)
    ) {
        Column(Modifier.padding(16.dp)) {
            Text("🪞 Unit ${unit.roman} self-assessment", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(4.dp))
            when {
                st.assessed -> {
                    Text(
                        "Answered ${st.assessedAt}. The next unit is open.",
                        style = MaterialTheme.typography.bodyMedium
                    )
                    val low = unit.outcomes.filter { o -> (st.ratings?.get(o.no.toString()) ?: 5) <= data.lowRating }
                    if (low.isNotEmpty()) {
                        Spacer(Modifier.height(6.dp))
                        Text(
                            "You rated these 3 or lower — redo their practice, then answer again:",
                            style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.SemiBold
                        )
                        low.forEach { o ->
                            Text("• " + o.text, style = MaterialTheme.typography.bodySmall)
                            o.practice.forEach { id ->
                                entryTitle(data, id)?.let { t ->
                                    Text(
                                        "   ✏️ $t",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.primary,
                                        modifier = Modifier.clickable { onOpen(id) }.padding(vertical = 2.dp)
                                    )
                                }
                            }
                        }
                    }
                    if (st.canAssess) {
                        Spacer(Modifier.height(8.dp))
                        OutlinedButton(onClick = onAssess) { Text("Answer again") }
                    }
                }
                st.canAssess -> {
                    Text("Every lecture and exercise is done. Rate how well you can do each statement.", style = MaterialTheme.typography.bodyMedium)
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = onAssess) { Text("Answer the self-assessment") }
                }
                else -> Text(
                    "Opens when every lecture and exercise of this unit is done (${st.done} of ${st.total}).",
                    style = MaterialTheme.typography.bodyMedium
                )
            }
        }
    }
}

private fun entryTitle(data: LearnData, id: String): String? =
    data.units.asSequence().flatMap { it.topics.asSequence() }
        .flatMap { (it.lectures + it.exercises).asSequence() }
        .firstOrNull { it.id == id }?.title

/** 1–5 for each "I can …" statement; all must be rated before sending. */
@Composable
private fun AssessPage(
    unit: LearnUnit,
    state: LearnUnitState?,
    sending: Boolean,
    error: String?,
    onSend: (Map<Int, Int>) -> Unit
) {
    val ratings = remember(unit.no) {
        mutableStateMapOf<Int, Int>().apply {
            state?.ratings?.forEach { (k, v) -> k.toIntOrNull()?.let { put(it, v) } }
        }
    }
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text(
                "1 = I can't yet · 3 = with help · 5 = confidently, on my own. Be honest — this is not graded.",
                style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        items(unit.outcomes, key = { it.no }) { o ->
            Card(Modifier.fillMaxWidth()) {
                Column(Modifier.padding(16.dp)) {
                    Text(o.text, style = MaterialTheme.typography.bodyLarge)
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        (1..5).forEach { v ->
                            FilterChip(
                                selected = ratings[o.no] == v,
                                onClick = { ratings[o.no] = v },
                                label = { Text(v.toString()) },
                                enabled = !sending
                            )
                        }
                    }
                }
            }
        }
        item {
            error?.let {
                Text(it, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
                Spacer(Modifier.height(6.dp))
            }
            val all = unit.outcomes.all { ratings[it.no] != null }
            Button(onClick = { onSend(ratings.toMap()) }, enabled = all && !sending, modifier = Modifier.fillMaxWidth()) {
                Text(if (sending) "Sending…" else if (all) "Send" else "Rate every statement")
            }
        }
    }
}

@Composable
private fun TopicPage(topic: LearnTopic, data: LearnData, onOpen: (String) -> Unit) {
    val context = LocalContext.current
    val states = data.progress?.items.orEmpty()
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        if (topic.videos.isNotEmpty()) {
            item { SectionHeader("🎬 Video lectures") }
            items(topic.videos, key = { it.id }) { v -> VideoRow(v) { openVideo(context, v) } }
        }
        if (topic.lectures.isNotEmpty()) {
            item { SectionHeader("🎓 Lectures") }
            items(topic.lectures, key = { it.id }) { e -> EntryRow(e, states[e.id]?.done == true) { onOpen(e.id) } }
        }
        if (topic.exercises.isNotEmpty()) {
            item { SectionHeader("✏️ Exercises") }
            items(topic.exercises, key = { it.id }) { e -> EntryRow(e, states[e.id]?.done == true) { onOpen(e.id) } }
        }
        if (topic.videos.isEmpty() && topic.lectures.isEmpty() && topic.exercises.isEmpty()) {
            item {
                Text(
                    "Nothing has been added to this topic yet.",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}

@Composable
private fun EntryRow(e: LearnEntry, done: Boolean, onClick: () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        Column(Modifier.padding(16.dp)) {
            Text((if (done) "✓ " else "") + e.title, style = MaterialTheme.typography.titleMedium)
            if (e.summary.isNotBlank()) {
                Spacer(Modifier.height(2.dp))
                Text(e.summary, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
private fun VideoRow(v: LearnVideo, onClick: () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("▶", style = MaterialTheme.typography.headlineSmall, color = MaterialTheme.colorScheme.error)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(v.title, style = MaterialTheme.typography.titleMedium)
                if (v.summary.isNotBlank()) {
                    Text(v.summary, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

private fun openVideo(context: android.content.Context, v: LearnVideo) {
    runCatching {
        context.startActivity(
            Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/watch?v=" + Uri.encode(v.youtube)))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
    }
}

/** A lecture or exercise page, with previous / next inside its topic. */
@Composable
private fun ItemPage(
    item: LearnItemData,
    topic: LearnTopic?,
    done: Boolean,
    watchPass: Boolean,
    onPassed: (String) -> Unit,
    onOpen: (String) -> Unit
) {
    val order = topic?.readingOrder.orEmpty()
    val at = order.indexOfFirst { it.id == item.id }
    val prev = if (at > 0) order[at - 1] else null
    val next = if (at >= 0 && at < order.size - 1) order[at + 1] else null

    Column(Modifier.fillMaxSize()) {
        if (done && item.type.equals("EXERCISE", true)) {
            Text(
                "✓ Done — counted in your progress",
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)
            )
        }
        val html = if (watchPass) item.html + PASS_REPORTER else item.html
        LessonWebView(
            html = html, key = item.id + if (watchPass) "|watch" else "",
            onPassed = { onPassed(item.id) },
            modifier = Modifier.weight(1f).fillMaxWidth()
        )
        if (prev != null || next != null) {
            HorizontalDivider()
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (prev != null) OutlinedButton(onClick = { onOpen(prev.id) }, modifier = Modifier.weight(1f)) {
                    Text("‹ " + prev.title, maxLines = 1, overflow = TextOverflow.Ellipsis)
                } else Spacer(Modifier.weight(1f))
                if (next != null) OutlinedButton(onClick = { onOpen(next.id) }, modifier = Modifier.weight(1f)) {
                    Text(next.title + " ›", maxLines = 1, overflow = TextOverflow.Ellipsis)
                } else Spacer(Modifier.weight(1f))
            }
        }
    }
}

/** Console line the pass reporter writes; the app listens for it (no JS bridge). */
private const val PASS_TOKEN = "__EE_LEARN_PASS__"

/**
 * Same rule as the portal's LEARN_PASS_REPORTER (App.html): every answer
 * right ("All N correct" in #score) with no "Show answers" since the last
 * "New". Reports once by writing [PASS_TOKEN] to the console.
 */
private const val PASS_REPORTER = "<script>(function(){var shown=false,sent=false;" +
    "document.addEventListener('click',function(e){var b=e.target&&e.target.closest?e.target.closest('button'):null;if(!b)return;" +
    "if(b.id==='btnShow')shown=true;if(b.id==='btnNew'){shown=false;}},true);" +
    "function note(){var ps=document.querySelectorAll('p');for(var i=0;i<ps.length;i++){if(/not saved or graded|not saved/i.test(ps[i].textContent)&&ps[i].textContent.length<400){" +
    "ps[i].textContent='Get every answer right once \u2014 without \u201cShow answers\u201d \u2014 and this exercise counts as done in your progress. Nothing here is graded.';}}}" +
    "function watch(){var sc=document.getElementById('score');if(!sc)return;new MutationObserver(function(){" +
    "if(!shown&&!sent&&/All \\d+ correct/.test(sc.textContent)){sent=true;console.log('" + PASS_TOKEN + "');}}).observe(sc,{childList:true,subtree:true,characterData:true});}" +
    "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){note();watch();});else{note();watch();}})();</script>"

/**
 * Shows one lecture page. JavaScript is on (the figures, KaTeX and the
 * exercise checker need it); the page gets no file or content access and no
 * bridge to the app, and links open in the phone's browser. An exercise
 * pass is read from the page's console (see [PASS_REPORTER]).
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun LessonWebView(html: String, key: String, onPassed: () -> Unit, modifier: Modifier = Modifier) {
    val passed by rememberUpdatedState(onPassed)
    AndroidView(
        modifier = modifier,
        factory = { ctx ->
            WebView(ctx).apply {
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                settings.setSupportZoom(true)
                settings.builtInZoomControls = true
                settings.displayZoomControls = false
                settings.useWideViewPort = true
                settings.loadWithOverviewMode = false
                webChromeClient = object : WebChromeClient() {
                    override fun onConsoleMessage(m: ConsoleMessage): Boolean {
                        if (m.message() == PASS_TOKEN) {
                            post { passed() }
                            return true
                        }
                        return super.onConsoleMessage(m)
                    }
                }
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                        val url = request.url
                        if (url.scheme == "http" || url.scheme == "https") {
                            runCatching {
                                view.context.startActivity(Intent(Intent.ACTION_VIEW, url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                            }
                        }
                        return true
                    }
                }
            }
        },
        update = { web ->
            if (web.tag != key) {
                web.tag = key
                web.loadDataWithBaseURL("https://ee-grades.local/", html, "text/html", "UTF-8", null)
            }
        }
    )
}
