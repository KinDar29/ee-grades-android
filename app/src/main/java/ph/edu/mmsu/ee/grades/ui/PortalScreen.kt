package ph.edu.mmsu.ee.grades.ui

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Message
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLifecycleOwner
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import ph.edu.mmsu.ee.grades.BuildConfig
import ph.edu.mmsu.ee.grades.ServiceLocator
import java.io.File

/**
 * The live web portal inside the app (from 1.5.0): exams, messages and the
 * whole admin area are exactly the portal's, so they never fall behind it.
 *
 * - Sign-in: the app's token is put in `window.__EE_APP_TOKEN__` before the
 *   portal's scripts run (document-start script, Apps Script's
 *   googleusercontent frames only), so nobody signs in twice.
 * - `EEApp.postMessage` (web message listener, same frames only) carries the
 *   two things a web view can't do: saving downloads, and signing out.
 * - File inputs open the system picker; full screen (exams) shows the page
 *   over the whole screen; other sites open in the phone's browser.
 */
@OptIn(ExperimentalMaterial3Api::class)
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun PortalScreen(onClose: () -> Unit, onSignedOut: (String?) -> Unit) {
    val context = LocalContext.current
    val activity = context as? Activity
    var token by remember { mutableStateOf<String?>(null) }
    var tokenRead by remember { mutableStateOf(false) }
    LaunchedEffect(Unit) {
        token = ServiceLocator.repo.currentToken()
        tokenRead = true
    }

    var progress by remember { mutableStateOf(0) }
    var loadError by remember { mutableStateOf<String?>(null) }
    var askLeave by remember { mutableStateOf(false) }
    var fullView by remember { mutableStateOf<View?>(null) }
    var fullCallback by remember { mutableStateOf<WebChromeClient.CustomViewCallback?>(null) }
    var fileCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }
    var pendingSave by remember { mutableStateOf<JSONObject?>(null) }
    val signedOut by rememberUpdatedState(onSignedOut)

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
        fileCallback = null
    }

    // Saving runs off the main thread; the page only hands over the bytes.
    LaunchedEffect(pendingSave) {
        val msg = pendingSave ?: return@LaunchedEffect
        pendingSave = null
        val name = msg.optString("name").ifBlank { "download" }
        val mime = msg.optString("mime").ifBlank { "application/octet-stream" }
        val result = withContext(Dispatchers.IO) {
            runCatching { saveDownload(context, name, mime, Base64.decode(msg.optString("data"), Base64.DEFAULT)) }
        }
        result.onSuccess { (uri, where) ->
            Toast.makeText(context, "Saved to $where: $name", Toast.LENGTH_LONG).show()
            try {
                context.startActivity(
                    Intent(Intent.ACTION_VIEW).setDataAndType(uri, mime)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            } catch (e: ActivityNotFoundException) {
                // Saved; no app opens this type. The toast says where it is.
            }
        }.onFailure {
            Toast.makeText(context, "Could not save $name.", Toast.LENGTH_LONG).show()
        }
    }

    fun showSystemBars(show: Boolean) {
        val window = activity?.window ?: return
        val c = WindowCompat.getInsetsController(window, window.decorView)
        if (show) {
            c.show(WindowInsetsCompat.Type.systemBars())
        } else {
            c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            c.hide(WindowInsetsCompat.Type.systemBars())
        }
    }

    fun exitFullScreen() {
        fullCallback?.onCustomViewHidden()
        fullCallback = null
        (fullView?.parent as? ViewGroup)?.removeView(fullView)
        fullView = null
        showSystemBars(true)
    }

    val webView = remember(tokenRead) {
        if (!tokenRead) return@remember null
        WebView(context).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.setSupportMultipleWindows(true)
            settings.javaScriptCanOpenWindowsAutomatically = true
            settings.mediaPlaybackRequiresUserGesture = true
            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

            val frames = setOf("https://*.googleusercontent.com")
            val t = token
            if (t != null && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                WebViewCompat.addDocumentStartJavaScript(this, "window.__EE_APP_TOKEN__=" + JSONObject.quote(t) + ";", frames)
            }
            if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
                WebViewCompat.addWebMessageListener(this, "EEApp", frames) { _, message, _, _, _ ->
                    val o = runCatching { JSONObject(message.data ?: "") }.getOrNull() ?: return@addWebMessageListener
                    when (o.optString("t")) {
                        "save" -> pendingSave = o
                        "signout" -> post { signedOut(o.optString("msg").ifBlank { null }) }
                    }
                }
            }

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (!request.isForMainFrame || portalHost(request.url)) return false
                    openOutside(view.context, request.url)
                    return true
                }

                override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                    if (request.isForMainFrame) loadError = "Could not reach the portal. Check your connection."
                }
            }

            webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView, newProgress: Int) { progress = newProgress }

                override fun onShowFileChooser(
                    view: WebView,
                    callback: ValueCallback<Array<Uri>>,
                    params: FileChooserParams
                ): Boolean {
                    fileCallback?.onReceiveValue(null)
                    fileCallback = callback
                    return try {
                        picker.launch(params.createIntent())
                        true
                    } catch (e: ActivityNotFoundException) {
                        fileCallback = null
                        false
                    }
                }

                override fun onShowCustomView(view: View, callback: CustomViewCallback) {
                    fullView?.let { exitFullScreen() }
                    fullView = view
                    fullCallback = callback
                    showSystemBars(false)
                }

                override fun onHideCustomView() {
                    (fullView?.parent as? ViewGroup)?.removeView(fullView)
                    fullView = null
                    fullCallback = null
                    showSystemBars(true)
                }

                // Links that open a new tab (Drive files, forms, …) go to the phone's browser.
                override fun onCreateWindow(view: WebView, isDialog: Boolean, isUserGesture: Boolean, resultMsg: Message): Boolean {
                    val catcher = WebView(view.context)
                    catcher.webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                            openOutside(view.context, r.url)
                            v.post { v.destroy() }
                            return true
                        }
                    }
                    (resultMsg.obj as WebView.WebViewTransport).webView = catcher
                    resultMsg.sendToTarget()
                    return true
                }
            }
            // Fill the space we're given, and load only once the view has a real
            // size: Apps Script sizes the portal's frame from the window height
            // when the page loads, and a web view loaded before layout reports
            // 0, which left the portal stuck in a 150-px strip.
            layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            addOnLayoutChangeListener(object : View.OnLayoutChangeListener {
                override fun onLayoutChange(v: View, l: Int, t: Int, r: Int, b: Int, l0: Int, t0: Int, r0: Int, b0: Int) {
                    if (r - l > 0 && b - t > 0) {
                        v.removeOnLayoutChangeListener(this)
                        if (url == null) v.post { loadUrl(BuildConfig.API_URL) }
                    }
                }
            })
        }
    }

    val lifecycle = LocalLifecycleOwner.current.lifecycle
    DisposableEffect(webView) {
        val obs = LifecycleEventObserver { _, e ->
            when (e) {
                Lifecycle.Event.ON_PAUSE -> webView?.onPause()
                Lifecycle.Event.ON_RESUME -> webView?.onResume()
                else -> {}
            }
        }
        lifecycle.addObserver(obs)
        onDispose {
            lifecycle.removeObserver(obs)
            fileCallback?.onReceiveValue(null)
            showSystemBars(true)
            webView?.apply {
                stopLoading()
                (parent as? ViewGroup)?.removeView(this)
                destroy()
            }
        }
    }

    BackHandler {
        if (fullView != null) exitFullScreen() else askLeave = true
    }

    if (askLeave) {
        AlertDialog(
            onDismissRequest = { askLeave = false },
            title = { Text("Leave the portal?") },
            text = { Text("Anything not saved yet on this page will be lost. Running exams keep their autosaved answers.") },
            confirmButton = { TextButton(onClick = { askLeave = false; onClose() }) { Text("Leave") } },
            dismissButton = { TextButton(onClick = { askLeave = false }) { Text("Stay") } }
        )
    }

    Box(Modifier.fillMaxSize()) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("EE Grades Portal") },
                navigationIcon = {
                    IconButton(onClick = { askLeave = true }) { Icon(Icons.Filled.Close, contentDescription = "Close the portal") }
                },
                actions = {
                    IconButton(onClick = { loadError = null; webView?.reload() }) {
                        Icon(Icons.Filled.Refresh, contentDescription = "Reload")
                    }
                }
            )
        }
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding)) {
            if (progress in 1..99 || webView == null) LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
            loadError?.let { msg ->
                ErrorBanner(message = msg, onRetry = { loadError = null; webView?.loadUrl(BuildConfig.API_URL) })
            }
            Box(Modifier.weight(1f).fillMaxWidth()) {
                webView?.let { wv ->
                    AndroidView(factory = { (wv.parent as? ViewGroup)?.removeView(wv); wv }, modifier = Modifier.fillMaxSize())
                }
            }
        }
    }
    // Full screen (an exam): the page's own full-screen view, over everything.
    fullView?.let { fv ->
        key(fv) {
            AndroidView(
                factory = { (fv.parent as? ViewGroup)?.removeView(fv); fv },
                modifier = Modifier.fillMaxSize().background(Color.Black)
            )
        }
    }
    }
}

/** The portal itself: script.google.com and Apps Script's googleusercontent frames. */
private fun portalHost(uri: Uri): Boolean {
    val host = uri.host?.lowercase() ?: return false
    return uri.scheme == "https" && (host == "script.google.com" || host.endsWith(".googleusercontent.com"))
}

private fun openOutside(context: Context, uri: Uri) {
    if (uri.scheme != "https" && uri.scheme != "http" && uri.scheme != "mailto") return
    try {
        context.startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (e: ActivityNotFoundException) {
        Toast.makeText(context, "No app can open this link.", Toast.LENGTH_SHORT).show()
    }
}

/**
 * Android 10+: the phone's Downloads folder. Older phones: the app's own
 * folder (shared through the FileProvider), opened at once.
 */
private fun saveDownload(context: Context, rawName: String, mime: String, bytes: ByteArray): Pair<Uri, String> {
    val name = rawName.replace(Regex("[\\\\/:*?\"<>|]"), " ").trim().ifBlank { "download" }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        val values = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, name)
            put(MediaStore.MediaColumns.MIME_TYPE, mime)
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val resolver = context.contentResolver
        val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: error("no Downloads")
        resolver.openOutputStream(uri)?.use { it.write(bytes) } ?: error("cannot write")
        values.clear()
        values.put(MediaStore.MediaColumns.IS_PENDING, 0)
        resolver.update(uri, values, null, null)
        return uri to "Downloads"
    }
    val dir = File(context.cacheDir, "course-files").apply { mkdirs() }
    val file = File(dir, name)
    file.writeBytes(bytes)
    return FileProvider.getUriForFile(context, context.packageName + ".files", file) to "the app's files"
}

/** A card that opens the full portal inside the app. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PortalCard(title: String, body: String, onOpen: () -> Unit) {
    androidx.compose.material3.Card(
        modifier = Modifier.fillMaxWidth(),
        onClick = onOpen,
        colors = androidx.compose.material3.CardDefaults.cardColors(
            containerColor = androidx.compose.material3.MaterialTheme.colorScheme.secondaryContainer
        )
    ) {
        androidx.compose.foundation.layout.Row(
            Modifier.padding(16.dp),
            verticalAlignment = androidx.compose.ui.Alignment.CenterVertically
        ) {
            Text("🌐", style = androidx.compose.material3.MaterialTheme.typography.headlineSmall)
            androidx.compose.foundation.layout.Spacer(Modifier.padding(start = 12.dp))
            Column(Modifier.weight(1f)) {
                Text(
                    title,
                    style = androidx.compose.material3.MaterialTheme.typography.titleMedium,
                    fontWeight = androidx.compose.ui.text.font.FontWeight.SemiBold
                )
                Text(body, style = androidx.compose.material3.MaterialTheme.typography.bodySmall)
            }
            Text("›", style = androidx.compose.material3.MaterialTheme.typography.headlineSmall)
        }
    }
}
