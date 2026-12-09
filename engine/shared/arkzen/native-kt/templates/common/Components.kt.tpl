package arkzen

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay

/** Centered spinner with an optional label. */
@Composable
fun ArkzenLoading(modifier: Modifier = Modifier.fillMaxSize(), label: String? = null) {
    Box(modifier, contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
            CircularProgressIndicator()
            if (label != null) Text(label, color = C.muted)
        }
    }
}

/** Title, a line of text and an optional action, for a list with nothing in it. */
@Composable
fun ArkzenEmptyState(title: String, message: String? = null, modifier: Modifier = Modifier.fillMaxWidth(), action: (@Composable () -> Unit)? = null) {
    Column(
        modifier.padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(title, style = MaterialTheme.typography.titleMedium, color = C.text)
        if (message != null) Text(message, color = C.muted)
        if (action != null) action()
    }
}

/** A dialog with a title, content and a confirm button. `visible` false draws nothing. */
@Composable
fun ArkzenModal(
    visible: Boolean,
    title: String,
    onDismiss: () -> Unit,
    confirmLabel: String = "OK",
    onConfirm: (() -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    if (!visible) return
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(title) },
        text = { content() },
        confirmButton = { TextButton(onClick = { (onConfirm ?: onDismiss)() }) { Text(confirmLabel) } },
        dismissButton = if (onConfirm != null) ({ TextButton(onClick = onDismiss) { Text("Cancel") } }) else null,
    )
}

/** Text field with a label and an optional error line under it. */
@Composable
fun ArkzenField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    modifier: Modifier = Modifier.fillMaxWidth(),
    password: Boolean = false,
    email: Boolean = false,
    error: String? = null,
    singleLine: Boolean = true,
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        label = { Text(label) },
        modifier = modifier,
        singleLine = singleLine,
        isError = error != null,
        supportingText = if (error != null) ({ Text(error) }) else null,
        visualTransformation = if (password) PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = KeyboardOptions(keyboardType = if (password) KeyboardType.Password else if (email) KeyboardType.Email else KeyboardType.Text),
    )
}

/** Vertical stack with the standard spacing for a form. */
@Composable
fun ArkzenForm(modifier: Modifier = Modifier.fillMaxWidth(), content: @Composable () -> Unit) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(12.dp)) { content() }
}

// ─── Toasts ─────────────────────────────────────────────────────────────────

class ToastMessage(val id: Long, val text: String, val error: Boolean)

/** `Toasts.show("Saved")` from any screen. The host is drawn once by the app. */
object Toasts {
    internal val items = mutableStateListOf<ToastMessage>()
    private var next = 0L
    var durationMs: Long = 2500

    fun show(text: String, error: Boolean = false) { items.add(ToastMessage(next++, text, error)) }
    fun error(text: String) = show(text, true)
}

@Composable
fun ArkzenToastHost() {
    Box(Modifier.fillMaxSize().padding(16.dp), contentAlignment = Alignment.BottomCenter) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Toasts.items.toList().forEach { toast ->
                LaunchedEffect(toast.id) {
                    delay(Toasts.durationMs)
                    Toasts.items.remove(toast)
                }
                Box(
                    Modifier
                        .background(if (toast.error) Color(0xFFB3261E) else Color(0xFF1F2937), RoundedCornerShape(12.dp))
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                ) { Text(toast.text, color = Color.White) }
            }
        }
    }
}

// ─── Guards (the `+auth` and `+guest` layouts) ──────────────────────────────

/** Shows the content only for a signed in user. Others are sent to `loginPath`. */
@Composable
fun ArkzenAuthGuard(auth: AuthStore, nav: Nav, loginPath: String, content: @Composable () -> Unit) {
    LaunchedEffect(auth) { auth.ensureReady() }
    LaunchedEffect(auth.ready, auth.isAuthenticated) {
        if (auth.ready && !auth.isAuthenticated) nav.replace(loginPath)
    }
    if (auth.ready && auth.isAuthenticated) content() else ArkzenLoading()
}

/** Shows the content for guests. With `guestOnly` a signed in user is sent to `homePath`. */
@Composable
fun ArkzenGuestGuard(auth: AuthStore, nav: Nav, homePath: String, guestOnly: Boolean, content: @Composable () -> Unit) {
    if (!guestOnly) {
        content()
        return
    }
    LaunchedEffect(auth) { auth.ensureReady() }
    LaunchedEffect(auth.ready, auth.isAuthenticated) {
        if (auth.ready && auth.isAuthenticated) nav.replace(homePath)
    }
    if (auth.ready && !auth.isAuthenticated) content() else ArkzenLoading()
}
