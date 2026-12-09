package arkzen

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier

/** Back stack of paths such as `/notes/dashboard`. Reading `current` inside a composable recomposes when it changes. */
class Nav(start: String) {
    private val stack = mutableStateListOf(start)
    val current: String get() = stack.last()
    val canGoBack: Boolean get() = stack.size > 1

    fun push(path: String) { stack.add(path) }
    fun replace(path: String) { stack[stack.lastIndex] = path }
    fun back(): Boolean {
        if (stack.size <= 1) return false
        stack.removeAt(stack.lastIndex)
        return true
    }
}

/** A screen with its layouts and guards already wrapped around it. */
class ArkzenRoute(val path: String, val content: @Composable (Nav) -> Unit)

/** Everything one tatemono contributes. The generator writes one of these per tatemono as `Tatemono`. */
class ArkzenTatemono(
    val slug: String,
    val routes: List<ArkzenRoute>,
    /** Path to path. `/notes` to `/notes/login` when there is no index page. */
    val redirects: Map<String, String> = emptyMap(),
    val notFound: (@Composable (Nav) -> Unit)? = null,
    val error: (@Composable (Nav, () -> Unit) -> Unit)? = null,
)

/** Shared helpers every screen can use. */
object Arkzen {
    private val auths = HashMap<String, AuthStore>()
    private val apis = HashMap<String, Api>()

    fun auth(slug: String): AuthStore = auths.getOrPut(slug) { AuthStore(slug) }
    fun api(slug: String): Api = apis.getOrPut(slug) { Api(slug, auth(slug)) }
}

/**
 * Compose cannot catch an exception thrown while a screen is being composed. A screen that wants the tatemono's
 * `ErrorScreen` calls `ArkzenErrors.crash(e)` (for example from a failed request); `reset()` clears it.
 */
object ArkzenErrors {
    var current by mutableStateOf<Throwable?>(null)
        private set

    fun crash(error: Throwable) { current = error }
    fun reset() { current = null }
}

@Composable
fun ArkzenRouter(nav: Nav, tatemonos: List<ArkzenTatemono>) {
    val path = nav.current
    val slug = path.trim('/').substringBefore('/')
    val tatemono = tatemonos.firstOrNull { it.slug == slug }
    val redirect = tatemono?.redirects?.get(path)

    LaunchedEffect(path) {
        if (redirect != null) nav.replace(redirect)
    }
    if (redirect != null) return

    val crash = ArkzenErrors.current
    if (tatemono != null && crash != null) {
        val screen = tatemono.error
        if (screen != null) {
            screen(nav) { ArkzenErrors.reset() }
        } else {
            ArkzenFallback("Something went wrong", crash.message ?: crash.toString()) { ArkzenErrors.reset() }
        }
        return
    }

    val route = tatemono?.routes?.firstOrNull { it.path == path }
    val notFound = tatemono?.notFound
    if (route != null) {
        route.content(nav)
    } else if (notFound != null) {
        notFound(nav)
    } else {
        ArkzenFallback("Page not found", path, null)
    }
}

@Composable
private fun ArkzenFallback(title: String, detail: String, retry: (() -> Unit)?) {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        androidx.compose.foundation.layout.Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(title)
            Text(detail)
            if (retry != null) androidx.compose.material3.TextButton(onClick = retry) { Text("Try again") }
        }
    }
}
