package ph.edu.mmsu.ee.grades.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.webkit.WebResourceRequest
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
import androidx.compose.material3.Card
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
import androidx.compose.runtime.mutableStateOf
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
import ph.edu.mmsu.ee.grades.data.LearnItemData
import ph.edu.mmsu.ee.grades.data.LearnTopic
import ph.edu.mmsu.ee.grades.data.LearnUnit
import ph.edu.mmsu.ee.grades.data.LearnVideo

/**
 * The class's learning space, like the portal's: units → topics → lectures,
 * exercises and videos. One screen with its own small back stack
 * (item → topic → unit → outline), so the outline is fetched once.
 * Lecture and exercise pages are the same self-contained HTML files the
 * portal shows; nothing a student does in them is saved anywhere.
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

    val data = vm.data
    val unit = data?.units?.firstOrNull { it.no == unitNo }
    val topic = unit?.topics?.firstOrNull { it.id == topicId }
    val item = vm.item

    val goBack: () -> Unit = {
        when {
            item != null || vm.itemError != null -> vm.closeItem()
            topicId != null -> topicId = null
            unitNo != null -> unitNo = null
            else -> onBack()
        }
    }
    BackHandler(onBack = goBack)

    val title = when {
        item != null -> item.title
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
                    ItemPage(item, owner, onOpen = { vm.openItem(it) })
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
                topic != null -> TopicPage(topic, onOpen = { vm.openItem(it) })
                unit != null -> UnitPage(unit, onTopic = { t ->
                    if (t.isSupp) t.readingOrder.firstOrNull()?.let { vm.openItem(it.id) }
                    else topicId = t.id
                })
                else -> OutlinePage(data.units, vm.error, onUnit = { unitNo = it.no; topicId = null })
            }
        }
    }
}

private fun topicLabel(t: LearnTopic) =
    if (t.isSupp || t.no.isBlank()) t.title else "${t.no}. ${t.title}"

@Composable
private fun OutlinePage(units: List<LearnUnit>, error: String?, onUnit: (LearnUnit) -> Unit) {
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        error?.let { item { ErrorBanner(message = it, onRetry = null) } }
        items(units, key = { it.no }) { u ->
            Card(modifier = Modifier.fillMaxWidth().clickable { onUnit(u) }) {
                Column(Modifier.padding(16.dp)) {
                    Text("Unit ${u.roman}", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
                    Text(u.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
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
private fun UnitPage(unit: LearnUnit, onTopic: (LearnTopic) -> Unit) {
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        item {
            Text(unit.title, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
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
                    Column(Modifier.weight(1f)) {
                        Text(t.title, style = MaterialTheme.typography.titleMedium)
                        Text(
                            count.ifBlank { "Coming soon" },
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text("›", style = MaterialTheme.typography.headlineSmall)
                }
            }
        }
    }
}

@Composable
private fun TopicPage(topic: LearnTopic, onOpen: (String) -> Unit) {
    val context = LocalContext.current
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
            items(topic.lectures, key = { it.id }) { e -> EntryRow(e) { onOpen(e.id) } }
        }
        if (topic.exercises.isNotEmpty()) {
            item { SectionHeader("✏️ Exercises") }
            items(topic.exercises, key = { it.id }) { e -> EntryRow(e) { onOpen(e.id) } }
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
private fun EntryRow(e: LearnEntry, onClick: () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        Column(Modifier.padding(16.dp)) {
            Text(e.title, style = MaterialTheme.typography.titleMedium)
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
private fun ItemPage(item: LearnItemData, topic: LearnTopic?, onOpen: (String) -> Unit) {
    val order = topic?.readingOrder.orEmpty()
    val at = order.indexOfFirst { it.id == item.id }
    val prev = if (at > 0) order[at - 1] else null
    val next = if (at >= 0 && at < order.size - 1) order[at + 1] else null

    Column(Modifier.fillMaxSize()) {
        LessonWebView(html = item.html, key = item.id, modifier = Modifier.weight(1f).fillMaxWidth())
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

/**
 * Shows one lecture page. JavaScript is on (the figures, KaTeX and the
 * exercise checker need it); the page gets no file or content access and no
 * bridge to the app, and links open in the phone's browser.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun LessonWebView(html: String, key: String, modifier: Modifier = Modifier) {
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
