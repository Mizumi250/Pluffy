package arkzen

import androidx.compose.runtime.Composable

/** Default host chrome: none. A tatemono replaces it with @arkzen:native:frame:android. */
@Composable
fun Frame(content: @Composable () -> Unit) {
    content()
}
