/* @arkzen:meta
name: macos-notes
version: 1.0.0
description: "macOS Notes stack fixture: auth, notes CRUD over database:notes / api:notes, layouts with parent, both error screens, shared components and a named style, in SwiftUI."
auth: true
*/

/* @arkzen:meta:native
label: macOS Notes
description: Notes app on the Pluffy macos stack
macos:
  bundle_id: com.arkzen.macosnotes
  version: 1.0.0
  build: 1
  deployment_target: "13.0"
*/

/* @arkzen:desktop:config
window:
  width: 1000
  height: 720
  min_width: 640
  min_height: 480
  resizable: true
  title: macOS Notes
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
      title: macOS Notes stack ready
      body: This note comes from the notes table, drawn by a SwiftUI view.
      pinned: true
    - id: 2
      title: Second note
      body: Pin or delete me from the dashboard.
      pinned: false
*/

/* @arkzen:api:notes
model: Note
controller: NoteController
prefix: /api/macos-notes/notes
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


/* @arkzen:native:components:swift:shared */
struct SectionTitle: View {
    let text: String

    init(_ text: String) {
        self.text = text
    }

    var body: some View {
        Text(text).font(.title2).foregroundColor(C.text)
    }
}
/* @arkzen:native:components:swift:shared:end */

/* @arkzen:native:style:swift:card */
enum CardStyle {
    static let radius: CGFloat = 14
    static let padding: CGFloat = 16
}
/* @arkzen:native:style:swift:card:end */

/* @arkzen:native:layout:swift:shell
targets: [macos]
*/
struct ShellLayout<Content: View>: View {
    let content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        VStack(spacing: 0) {
            content.frame(maxWidth: .infinity, maxHeight: .infinity)
            Text("macOS Notes").font(.caption2).foregroundColor(C.muted).padding(8)
        }
    }
}
/* @arkzen:native:layout:swift:shell:end */

/* @arkzen:native:layout:swift:app
parent: shell
targets: [macos]
*/
struct AppLayout<Content: View>: View {
    let nav: Nav
    @ObservedObject var auth: AuthStore
    let content: Content

    init(nav: Nav, auth: AuthStore, @ViewBuilder content: () -> Content) {
        self.nav = nav
        self.auth = auth
        self.content = content()
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text("macOS Notes").font(.headline)
                Spacer()
                Button("Sign out") {
                    Task {
                        await auth.logout()
                        nav.replace("/macos-notes/login")
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
            .background(C.surface)
            content.padding(16)
        }
    }
}
/* @arkzen:native:layout:swift:app:end */

/* @arkzen:native:page:swift:index
targets: [macos]
*/
struct IndexScreen: View {
    let nav: Nav
    @ObservedObject var auth: AuthStore

    @MainActor private func open() async {
        await auth.ensureReady()
        nav.replace(auth.isAuthenticated ? "/macos-notes/dashboard" : "/macos-notes/login")
    }

    var body: some View {
        ArkzenLoading().task { await open() }
    }
}
/* @arkzen:native:page:swift:index:end */

/* @arkzen:native:page:swift:login
targets: [macos]
*/
/* @arkzen:native:page:layout:+guest:shell */
struct LoginScreen: View {
    let nav: Nav
    @ObservedObject var auth: AuthStore
    @State private var email = ""
    @State private var password = ""
    @State private var error: String?

    init(nav: Nav, auth: AuthStore) {
        self.nav = nav
        self.auth = auth
    }

    private func submit() {
        Task {
            do {
                try await auth.login(email.trimmingCharacters(in: .whitespaces), password)
                nav.replace("/macos-notes/dashboard")
            } catch {
                self.error = error.localizedDescription
            }
        }
    }

    var body: some View {
        ArkzenForm {
            SectionTitle("Sign in")
            ArkzenField(label: "Email", text: $email, email: true)
            ArkzenField(label: "Password", text: $password, password: true, errorText: error, onSubmit: submit)
            Button(auth.isLoading ? "Signing in..." : "Sign in") { submit() }
                .buttonStyle(.borderedProminent)
                .disabled(auth.isLoading)
            Button("Create an account") { nav.push("/macos-notes/register") }
        }
        .padding(24)
        .frame(maxWidth: 420)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
/* @arkzen:native:page:swift:login:end */

/* @arkzen:native:page:swift:register
targets: [macos]
*/
/* @arkzen:native:page:layout:+guest:shell */
struct RegisterScreen: View {
    let nav: Nav
    @ObservedObject var auth: AuthStore
    @State private var name = ""
    @State private var email = ""
    @State private var password = ""
    @State private var error: String?

    init(nav: Nav, auth: AuthStore) {
        self.nav = nav
        self.auth = auth
    }

    private func submit() {
        Task {
            do {
                try await auth.register(name.trimmingCharacters(in: .whitespaces), email.trimmingCharacters(in: .whitespaces), password, password)
                nav.replace("/macos-notes/dashboard")
            } catch {
                self.error = error.localizedDescription
            }
        }
    }

    var body: some View {
        ArkzenForm {
            SectionTitle("Create account")
            ArkzenField(label: "Name", text: $name)
            ArkzenField(label: "Email", text: $email, email: true)
            ArkzenField(label: "Password", text: $password, password: true, errorText: error)
            Button("Register") { submit() }.buttonStyle(.borderedProminent)
            Button("Back to sign in") { nav.back() }
        }
        .padding(24)
        .frame(maxWidth: 420)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
/* @arkzen:native:page:swift:register:end */

/* @arkzen:native:page:swift:dashboard
targets: [macos]
*/
/* @arkzen:native:page:layout:+auth:app */
struct DashboardScreen: View {
    static let notesPath = "/api/macos-notes/notes"

    let api: Api
    let nav: Nav
    @StateObject private var notes: ArkzenQuery
    @StateObject private var create: ArkzenMutation
    @StateObject private var remove: ArkzenMutation
    @StateObject private var pin: ArkzenMutation
    @State private var adding = false
    @State private var newTitle = ""

    init(api: Api, nav: Nav) {
        self.api = api
        self.nav = nav
        let path = DashboardScreen.notesPath
        let query = ArkzenQuery(api, path, params: ["per_page": "50"])
        _notes = StateObject(wrappedValue: query)
        _create = StateObject(wrappedValue: ArkzenMutation(api, invalidates: [path],
            onSuccess: { _ in Toasts.show("Note added"); query.reload() },
            onError: { Toasts.error($0) }))
        _remove = StateObject(wrappedValue: ArkzenMutation(api, method: "DELETE", invalidates: [path],
            onSuccess: { _ in Toasts.show("Note deleted"); query.reload() },
            onError: { Toasts.error($0) }))
        _pin = StateObject(wrappedValue: ArkzenMutation(api, method: "PUT", invalidates: [path],
            onSuccess: { _ in query.reload() },
            onError: { Toasts.error($0) }))
    }

    private var rows: [JSONValue] {
        notes.data?["data"].array ?? notes.data?.array ?? []
    }

    private func addNote() {
        let title = newTitle.trimmingCharacters(in: .whitespaces)
        if title.isEmpty { return }
        create.send(Self.notesPath, ["title": .string(title)])
    }

    private func card(_ note: JSONValue) -> some View {
        let id = note["id"].text
        let pinned = note["pinned"].bool ?? (note["pinned"].int == 1)
        return VStack(alignment: .leading, spacing: 6) {
            Text(note["title"].text).font(.headline)
            if !note["body"].isNull { Text(note["body"].text).foregroundColor(C.muted) }
            HStack {
                Button(pinned ? "Unpin" : "Pin") { pin.send("\(Self.notesPath)/\(id)", ["pinned": .bool(!pinned)]) }
                Button("Delete", role: .destructive) { remove.send("\(Self.notesPath)/\(id)") }
            }
        }
        .padding(CardStyle.padding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(C.surface)
        .cornerRadius(CardStyle.radius)
    }

    @ViewBuilder private var content: some View {
        if notes.isLoading {
            ArkzenLoading()
        } else if notes.isError {
            ArkzenEmptyState(title: "Could not load notes", message: notes.error) {
                Button("Retry") { notes.reload() }.buttonStyle(.borderedProminent)
            }
        } else if rows.isEmpty {
            ArkzenEmptyState(title: "No notes yet", message: "Add the first one.")
        } else {
            ScrollView {
                VStack(spacing: 10) {
                    ForEach(rows.indices, id: \.self) { index in card(rows[index]) }
                }
            }
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                SectionTitle("Notes")
                Spacer()
                Button("New note") {
                    newTitle = ""
                    adding = true
                }
                .buttonStyle(.borderedProminent)
            }
            content
        }
        .arkzenModal(isPresented: $adding, title: "New note", confirmLabel: "Add", onConfirm: addNote) {
            ArkzenField(label: "Title", text: $newTitle)
        }
    }
}
/* @arkzen:native:page:swift:dashboard:end */

/* @arkzen:native:error:404:swift */
struct NotFoundScreen: View {
    let nav: Nav

    var body: some View {
        ArkzenEmptyState(title: "Page not found", message: "That screen does not exist.") {
            Button("Home") { nav.replace("/macos-notes") }.buttonStyle(.borderedProminent)
        }
    }
}
/* @arkzen:native:error:404:swift:end */

/* @arkzen:native:error:500:swift */
struct ErrorScreen: View {
    let reset: () -> Void

    var body: some View {
        ArkzenEmptyState(title: "Something went wrong", message: "The screen failed to draw.") {
            Button("Try again", action: reset).buttonStyle(.borderedProminent)
        }
    }
}
/* @arkzen:native:error:500:swift:end */

/* @arkzen:desktop:frame:macos */
struct NotesCommands: Commands {
    var body: some Commands {
        CommandGroup(replacing: .help) {
            Link("Pluffy on GitHub", destination: URL(string: "https://github.com/Mizumi250/Pluffy")!)
        }
    }
}
/* @arkzen:desktop:frame:macos:end */
