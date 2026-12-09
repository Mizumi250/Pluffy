package arkzen

import androidx.compose.runtime.Composable
import java.util.prefs.Preferences

/** Desktop side of the runtime: token storage in the user's preferences, no system back button. */
object Platform {
    private val prefs: Preferences = Preferences.userRoot().node("arkzen/__PREFS_NODE__")

    const val name = "compose-desktop"

    fun getString(key: String): String? = prefs.get(key, null)

    fun putString(key: String, value: String?) {
        if (value == null) prefs.remove(key) else prefs.put(key, value)
        prefs.flush()
    }

    /** ARKZEN_BACKEND_URL overrides the address that was set when the project was generated. */
    fun backendUrl(): String = System.getenv("ARKZEN_BACKEND_URL")?.takeIf { it.isNotBlank() } ?: ArkzenConfig.BACKEND_URL
}

@Composable
fun PlatformBackHandler(enabled: Boolean, onBack: () -> Unit) {
    // no system back button on the desktop
}
