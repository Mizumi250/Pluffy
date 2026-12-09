package arkzen

import android.content.Context
import android.content.SharedPreferences
import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable

/** Android side of the runtime: token storage and the system back button. */
object Platform {
    private var prefs: SharedPreferences? = null

    const val name = "android"

    fun init(context: Context) {
        prefs = context.applicationContext.getSharedPreferences("arkzen", Context.MODE_PRIVATE)
    }

    fun getString(key: String): String? = prefs?.getString(key, null)

    fun putString(key: String, value: String?) {
        val editor = prefs?.edit() ?: return
        if (value == null) editor.remove(key) else editor.putString(key, value)
        editor.apply()
    }

    fun backendUrl(): String = ArkzenConfig.BACKEND_URL
}

@Composable
fun PlatformBackHandler(enabled: Boolean, onBack: () -> Unit) {
    BackHandler(enabled = enabled, onBack = onBack)
}
