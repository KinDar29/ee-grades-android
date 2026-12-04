package ph.edu.mmsu.ee.grades.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL

/**
 * Is there a newer release than this app? Asks GitHub where
 * /releases/latest redirects to (…/releases/tag/v1.3.1) instead of calling the
 * GitHub API, which allows only 60 calls an hour per network — a whole campus
 * behind one address would run out. Checked once per app start; any failure
 * just means "no banner".
 */
object UpdateCheck {
    const val DOWNLOAD_URL =
        "https://github.com/KinDar29/ee-grades-android/releases/latest/download/ee-grades.apk"
    private const val LATEST = "https://github.com/KinDar29/ee-grades-android/releases/latest"

    @Volatile private var checked = false
    @Volatile private var newer: String? = null

    /** The newer version name (e.g. "1.3.1"), or null when this app is current or we can't tell. */
    suspend fun newerVersion(current: String): String? {
        if (checked) return newer
        newer = withContext(Dispatchers.IO) {
            try {
                val c = URL(LATEST).openConnection() as HttpURLConnection
                c.instanceFollowRedirects = false
                c.requestMethod = "HEAD"
                c.connectTimeout = 8000
                c.readTimeout = 8000
                val location = c.getHeaderField("Location").orEmpty()
                c.disconnect()
                val tag = location.substringAfterLast("/tag/", "").removePrefix("v").trim()
                if (tag.isNotEmpty() && isNewer(tag, current.removeSuffix("-debug"))) tag else null
            } catch (e: Exception) {
                null
            }
        }
        checked = true
        return newer
    }

    fun isNewer(latest: String, current: String): Boolean {
        val a = latest.split('.').map { it.toIntOrNull() ?: 0 }
        val b = current.split('.').map { it.toIntOrNull() ?: 0 }
        for (i in 0 until maxOf(a.size, b.size)) {
            val x = a.getOrElse(i) { 0 }
            val y = b.getOrElse(i) { 0 }
            if (x != y) return x > y
        }
        return false
    }
}
