/* @arkzen:meta
name: compose-desktop-notes
version: 1.0.0
description: "Compose Desktop stack fixture: same notes app as android-notes, with desktop:config and a desktop:frame:compose hook."
auth: true
*/

/* @arkzen:meta:native
label: Compose Desktop Notes
description: Notes app on the Pluffy Compose Desktop stack
*/

/* @arkzen:desktop:config
window:
  width: 1000
  height: 720
  min_width: 640
  min_height: 480
  resizable: true
  title: Compose Desktop Notes
*/

/* @arkzen:native:config
theme:
  primary: "#2563eb"
  background: "#f8fafc"
  surface: "#ffffff"
  text: "#0f172a"
  muted: "#64748b"
*/

/* @arkzen:database:notes
table: notes
timestamps: true
columns:
  id:
    type: integer
    primary: true
    autoIncrement: true
  title:
    type: string
    length: 160
    nullable: false
  body:
    type: text
    nullable: true
  pinned:
    type: boolean
    nullable: false
    default: false
seeder:
  data:
    - id: 1
      title: Compose stack ready
      body: This note comes from the notes table, drawn by a Jetpack Compose screen.
      pinned: true
    - id: 2
      title: Second note
      body: Pin or delete me from the dashboard.
      pinned: false
*/

/* @arkzen:api:notes
model: Note
controller: NoteController
prefix: /api/compose-desktop-notes/notes
middleware: [auth:sanctum]
endpoints:
  index:
    method: GET
    route: /
    query:
      per_page: default:10
    response:
      type: paginated
  store:
    method: POST
    route: /
    validation:
      title: required|string|max:160
      body: sometimes|nullable|string
      pinned: sometimes|boolean
  show:
    method: GET
    route: /{id}
  update:
    method: PUT
    route: /{id}
    validation:
      title: sometimes|string|max:160
      body: sometimes|nullable|string
      pinned: sometimes|boolean
  destroy:
    method: DELETE
    route: /{id}
*/

/* @arkzen:native:components:kt:shared */
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.width

@Composable
fun SectionTitle(text: String) {
    Text(text, style = MaterialTheme.typography.headlineSmall, color = C.text)
}

@Composable
fun Gap(width: Int = 8) {
    Spacer(Modifier.width(width.dp))
}
/* @arkzen:native:components:kt:shared:end */

/* @arkzen:native:style:kt:card */
object CardStyle {
    val shape = RoundedCornerShape(14.dp)
    val padding = 16.dp
}
/* @arkzen:native:style:kt:card:end */

/* @arkzen:native:layout:kt:shell */
@Composable
fun ShellLayout(content: @Composable () -> Unit) {
    Column(Modifier.fillMaxSize().background(C.bg)) {
        Box(Modifier.weight(1f)) { content() }
        Text("Compose Desktop Notes", color = C.muted, style = MaterialTheme.typography.labelSmall, modifier = Modifier.fillMaxWidth().padding(8.dp))
    }
}
/* @arkzen:native:layout:kt:shell:end */

/* @arkzen:native:layout:kt:app
parent: shell
*/
@Composable
fun AppLayout(nav: Nav, auth: AuthStore, content: @Composable () -> Unit) {
    val scope = rememberCoroutineScope()
    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().background(C.surface).padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Compose Desktop Notes", style = MaterialTheme.typography.titleMedium, color = C.text, modifier = Modifier.weight(1f))
            TextButton(onClick = { scope.launch { auth.logout(); nav.replace("/compose-desktop-notes/login") } }) { Text("Sign out") }
        }
        Box(Modifier.weight(1f).padding(16.dp)) { content() }
    }
}
/* @arkzen:native:layout:kt:app:end */

/* @arkzen:native:page:kt:index */
@Composable
fun IndexScreen(nav: Nav, auth: AuthStore) {
    LaunchedEffect(auth.ready, auth.isAuthenticated) {
        if (!auth.ready) return@LaunchedEffect
        nav.replace(if (auth.isAuthenticated) "/compose-desktop-notes/dashboard" else "/compose-desktop-notes/login")
    }
    ArkzenLoading()
}
/* @arkzen:native:page:kt:index:end */

/* @arkzen:native:page:kt:login */
/* @arkzen:native:page:layout:+guest:shell */
@Composable
fun LoginScreen(nav: Nav, auth: AuthStore) {
    val scope = rememberCoroutineScope()
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center) {
        SectionTitle("Sign in")
        Spacer(Modifier.height(16.dp))
        ArkzenForm {
            ArkzenField(email, { email = it }, "Email", email = true)
            ArkzenField(password, { password = it }, "Password", password = true, error = error)
            Button(
                onClick = {
                    scope.launch {
                        try { auth.login(email, password); nav.replace("/compose-desktop-notes/dashboard") }
                        catch (e: Exception) { error = e.message }
                    }
                },
                enabled = !auth.isLoading,
                modifier = Modifier.fillMaxWidth(),
            ) { Text(if (auth.isLoading) "Signing in..." else "Sign in") }
            TextButton(onClick = { nav.push("/compose-desktop-notes/register") }) { Text("Create an account") }
        }
    }
}
/* @arkzen:native:page:kt:login:end */

/* @arkzen:native:page:kt:register */
/* @arkzen:native:page:layout:+guest:shell */
@Composable
fun RegisterScreen(nav: Nav, auth: AuthStore) {
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    Column(Modifier.fillMaxSize().padding(24.dp), verticalArrangement = Arrangement.Center) {
        SectionTitle("Create account")
        Spacer(Modifier.height(16.dp))
        ArkzenForm {
            ArkzenField(name, { name = it }, "Name")
            ArkzenField(email, { email = it }, "Email", email = true)
            ArkzenField(password, { password = it }, "Password", password = true, error = error)
            Button(
                onClick = {
                    scope.launch {
                        try { auth.register(name, email, password, password); nav.replace("/compose-desktop-notes/dashboard") }
                        catch (e: Exception) { error = e.message }
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            ) { Text("Register") }
            TextButton(onClick = { nav.back() }) { Text("Back to sign in") }
        }
    }
}
/* @arkzen:native:page:kt:register:end */

/* @arkzen:native:page:kt:dashboard */
/* @arkzen:native:page:layout:+auth:app */
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

@Composable
fun DashboardScreen(api: Api, nav: Nav) {
    val notes = rememberQuery(api, "/api/compose-desktop-notes/notes", mapOf("per_page" to "50"))
    var title by remember { mutableStateOf("") }
    var showCreate by remember { mutableStateOf(false) }
    val create = rememberMutation(api, "POST", invalidates = listOf("/api/compose-desktop-notes/notes"),
        onSuccess = { Toasts.show("Note added"); title = ""; showCreate = false; notes.refetch() },
        onError = { Toasts.error(it) })
    val remove = rememberMutation(api, "DELETE", invalidates = listOf("/api/compose-desktop-notes/notes"),
        onSuccess = { Toasts.show("Note deleted"); notes.refetch() },
        onError = { Toasts.error(it) })
    val pin = rememberMutation(api, "PUT", invalidates = listOf("/api/compose-desktop-notes/notes"),
        onSuccess = { notes.refetch() }, onError = { Toasts.error(it) })

    val rows: List<JsonObject> = (notes.data as? JsonObject)?.get("data")?.let { (it as? JsonArray)?.map { n -> n.jsonObject } }
        ?: (notes.data as? JsonArray)?.map { it.jsonObject } ?: emptyList()

    Column(Modifier.fillMaxSize()) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.weight(1f)) { SectionTitle("Notes") }
            Button(onClick = { showCreate = true }) { Text("New note") }
        }
        Spacer(Modifier.height(12.dp))
        when {
            notes.isLoading -> ArkzenLoading()
            notes.isError -> ArkzenEmptyState("Could not load notes", notes.error, action = { Button(onClick = notes.refetch) { Text("Retry") } })
            rows.isEmpty() -> ArkzenEmptyState("No notes yet", "Add the first one.")
            else -> LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(rows) { n ->
                    val id = n["id"]?.jsonPrimitive?.contentOrNull ?: return@items
                    val pinned = n["pinned"]?.jsonPrimitive?.booleanOrNull ?: false
                    Card(Modifier.fillMaxWidth(), shape = CardStyle.shape, colors = CardDefaults.cardColors(containerColor = C.surface)) {
                        Column(Modifier.padding(CardStyle.padding)) {
                            Text(n["title"]?.jsonPrimitive?.contentOrNull ?: "", style = MaterialTheme.typography.titleMedium, color = C.text)
                            n["body"]?.jsonPrimitive?.contentOrNull?.let { Text(it, color = C.muted) }
                            Row {
                                TextButton(onClick = { pin.mutate("/api/compose-desktop-notes/notes/$id", buildJsonObject { put("pinned", !pinned) }) }) {
                                    Text(if (pinned) "Unpin" else "Pin")
                                }
                                TextButton(onClick = { remove.mutate("/api/compose-desktop-notes/notes/$id", null) }) { Text("Delete") }
                            }
                        }
                    }
                }
            }
        }
    }

    ArkzenModal(showCreate, "New note", onDismiss = { showCreate = false }, confirmLabel = "Add",
        onConfirm = { if (title.isNotBlank()) create.mutate("/api/compose-desktop-notes/notes", buildJsonObject { put("title", title) }) }) {
        ArkzenField(title, { title = it }, "Title")
    }
}
/* @arkzen:native:page:kt:dashboard:end */

/* @arkzen:native:error:404:kt */
@Composable
fun NotFoundScreen(nav: Nav) {
    ArkzenEmptyState("Page not found", "That screen does not exist.", Modifier.fillMaxSize(),
        action = { Button(onClick = { nav.replace("/compose-desktop-notes") }) { Text("Home") } })
}
/* @arkzen:native:error:404:kt:end */

/* @arkzen:native:error:500:kt */
@Composable
fun ErrorScreen(reset: () -> Unit) {
    ArkzenEmptyState("Something went wrong", "The screen failed to draw.", Modifier.fillMaxSize(),
        action = { Button(onClick = reset) { Text("Try again") } })
}
/* @arkzen:native:error:500:kt:end */

/* @arkzen:desktop:frame:compose */
import androidx.compose.ui.window.ApplicationScope
import androidx.compose.ui.window.FrameWindowScope

fun frame(window: FrameWindowScope, app: ApplicationScope) {
    window.window.minimumSize = java.awt.Dimension(640, 480)
}
/* @arkzen:desktop:frame:compose:end */
