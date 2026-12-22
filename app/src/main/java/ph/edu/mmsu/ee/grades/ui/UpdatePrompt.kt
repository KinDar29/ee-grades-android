package ph.edu.mmsu.ee.grades.ui

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import ph.edu.mmsu.ee.grades.BuildConfig
import ph.edu.mmsu.ee.grades.data.UpdateCheck
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/** "Later" holds for this app run only, so the next start asks again. */
private var dismissedThisRun: String? = null

private sealed interface UpdateState {
    object Hidden : UpdateState
    data class Ask(val version: String) : UpdateState
    data class Downloading(val version: String, val percent: Int?) : UpdateState
    data class NeedPermission(val version: String, val file: File) : UpdateState
    data class Failed(val version: String, val message: String) : UpdateState
}

/**
 * From 1.5.0: when GitHub has a newer release, the app asks at start-up
 * "Update now?", downloads that release's APK itself and hands it to
 * Android's installer. Android always shows its own "Update this app?"
 * confirmation for apps not from the Play Store — no app can update itself
 * silently — and the first time it asks the person to allow installs from
 * EE Grades. "Later" asks again at the next start; the home-page banner
 * stays as well.
 */
@Composable
fun UpdatePrompt() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var state by remember { mutableStateOf<UpdateState>(UpdateState.Hidden) }
    var job by remember { mutableStateOf<Job?>(null) }

    LaunchedEffect(Unit) {
        val v = UpdateCheck.newerVersion(BuildConfig.VERSION_NAME) ?: return@LaunchedEffect
        if (v != dismissedThisRun) state = UpdateState.Ask(v)
    }

    // Back from "Allow from this source": carry on with the install.
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    DisposableEffect(lifecycle) {
        val obs = LifecycleEventObserver { _, e ->
            val s = state
            if (e == Lifecycle.Event.ON_RESUME && s is UpdateState.NeedPermission && canInstall(context)) {
                state = UpdateState.Hidden
                openInstaller(context, s.file)
            }
        }
        lifecycle.addObserver(obs)
        onDispose { lifecycle.removeObserver(obs) }
    }

    fun later(v: String) {
        job?.cancel()
        dismissedThisRun = v
        state = UpdateState.Hidden
    }

    fun start(v: String) {
        job = scope.launch {
            state = UpdateState.Downloading(v, null)
            val file = try {
                download(context, v) { p -> state = UpdateState.Downloading(v, p) }
            } catch (e: Exception) {
                if (isActive) state = UpdateState.Failed(v, "Could not download the update. Check your connection and try again.")
                return@launch
            }
            if (!canInstall(context)) {
                state = UpdateState.NeedPermission(v, file)
            } else {
                state = UpdateState.Hidden
                openInstaller(context, file)
            }
        }
    }

    when (val s = state) {
        UpdateState.Hidden -> {}
        is UpdateState.Ask -> AlertDialog(
            onDismissRequest = { later(s.version) },
            title = { Text("Update available") },
            text = {
                Text(
                    "EE Grades ${s.version} is ready (you have ${BuildConfig.VERSION_NAME.removeSuffix("-debug")}). " +
                        "Update now? It installs over this app — your sign-in and saved work stay."
                )
            },
            confirmButton = { TextButton(onClick = { start(s.version) }) { Text("Update now") } },
            dismissButton = { TextButton(onClick = { later(s.version) }) { Text("Later") } }
        )
        is UpdateState.Downloading -> AlertDialog(
            onDismissRequest = {},
            title = { Text("Downloading ${s.version}…") },
            text = {
                val p = s.percent
                Column {
                    if (p == null) LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
                    else LinearProgressIndicator(progress = { p / 100f }, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(8.dp))
                    Text(
                        if (p == null) "Starting…" else "$p%",
                        style = MaterialTheme.typography.bodySmall
                    )
                }
            },
            confirmButton = {},
            dismissButton = { TextButton(onClick = { later(s.version) }) { Text("Cancel") } }
        )
        is UpdateState.NeedPermission -> AlertDialog(
            onDismissRequest = { later(s.version) },
            title = { Text("One more step") },
            text = {
                Text(
                    "Android needs your OK to let EE Grades install its own updates. On the next screen, turn on " +
                        "\"Allow from this source\", then come back — the update starts by itself."
                )
            },
            confirmButton = {
                TextButton(onClick = { openUnknownSourcesSettings(context) }) { Text("Open settings") }
            },
            dismissButton = { TextButton(onClick = { later(s.version) }) { Text("Later") } }
        )
        is UpdateState.Failed -> AlertDialog(
            onDismissRequest = { later(s.version) },
            title = { Text("Update not downloaded") },
            text = { Text(s.message) },
            confirmButton = { TextButton(onClick = { start(s.version) }) { Text("Try again") } },
            dismissButton = { TextButton(onClick = { later(s.version) }) { Text("Later") } }
        )
    }
}

private fun canInstall(context: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context.packageManager.canRequestPackageInstalls()

private fun openUnknownSourcesSettings(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    try {
        context.startActivity(
            Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + context.packageName))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
    } catch (e: ActivityNotFoundException) {
        context.startActivity(Intent(Settings.ACTION_SECURITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}

private fun openInstaller(context: Context, file: File) {
    val uri = FileProvider.getUriForFile(context, context.packageName + ".files", file)
    try {
        context.startActivity(
            Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        )
    } catch (e: ActivityNotFoundException) {
        // No installer reachable: the home-page banner still offers the browser download.
    }
}

/** Downloads release v[version]'s APK into cache/updates (only the newest is kept). */
private suspend fun download(context: Context, version: String, onProgress: (Int?) -> Unit): File =
    withContext(Dispatchers.IO) {
        val dir = File(context.cacheDir, "updates").apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() }
        val target = File(dir, "ee-grades-$version.apk")
        val part = File(dir, "ee-grades-$version.part")
        val url = "https://github.com/KinDar29/ee-grades-android/releases/download/v$version/ee-grades.apk"
        val c = URL(url).openConnection() as HttpURLConnection
        c.instanceFollowRedirects = true
        c.connectTimeout = 15000
        c.readTimeout = 30000
        try {
            if (c.responseCode !in 200..299) error("HTTP ${c.responseCode}")
            val total = c.contentLengthLong.takeIf { it > 0 }
            var done = 0L
            var shown = -1
            c.inputStream.use { input ->
                part.outputStream().use { out ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        if (!isActive) error("cancelled")
                        val n = input.read(buf)
                        if (n < 0) break
                        out.write(buf, 0, n)
                        done += n
                        val pct = total?.let { (done * 100 / it).toInt() }
                        if (pct != shown) {
                            shown = pct ?: shown
                            withContext(Dispatchers.Main) { onProgress(pct) }
                        }
                    }
                }
            }
            // An APK is a zip ("PK"); anything else (an error page) is refused.
            val head = part.inputStream().use { val b = ByteArray(2); it.read(b); b }
            if (done < 1_000_000 || head[0] != 'P'.code.toByte() || head[1] != 'K'.code.toByte()) error("not an APK")
            if (!part.renameTo(target)) error("cannot save")
            target
        } finally {
            c.disconnect()
            part.delete()
        }
    }
