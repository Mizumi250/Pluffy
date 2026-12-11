/* @arkzen:meta
name: flutter-notes
version: 1.0.0
description: "Flutter stack fixture: auth, notes CRUD over database:notes / api:notes, layouts with parent, both error screens, shared components and a named style, in Flutter."
auth: true
*/

/* @arkzen:meta:native
label: Flutter Notes
description: Notes app on the Pluffy Flutter stack
flutter:
  application_id: com.arkzen.flutternotes
  version: 1.0.0
  version_code: 1
  min_sdk: 24
  orientation: portrait
  permissions:
    - android.permission.INTERNET
*/

/* @arkzen:desktop:config
window:
  width: 1000
  height: 720
  min_width: 640
  min_height: 480
  resizable: true
  title: Flutter Notes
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
      title: Flutter stack ready
      body: This note comes from the notes table, drawn by a Flutter screen.
      pinned: true
    - id: 2
      title: Second note
      body: Pin or delete me from the dashboard.
      pinned: false
*/

/* @arkzen:api:notes
model: Note
controller: NoteController
prefix: /api/flutter-notes/notes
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

/* @arkzen:native:components:dart:shared */
import 'package:flutter/material.dart';

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) =>
      Text(text, style: Theme.of(context).textTheme.headlineSmall?.copyWith(color: C.text));
}
/* @arkzen:native:components:dart:shared:end */

/* @arkzen:native:style:dart:card */
import 'package:flutter/material.dart';

class CardStyle {
  static final BorderRadius radius = BorderRadius.circular(14);
  static const EdgeInsets padding = EdgeInsets.all(16);
}
/* @arkzen:native:style:dart:card:end */

/* @arkzen:native:layout:dart:shell */
class ShellLayout extends StatelessWidget {
  const ShellLayout({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Expanded(child: child),
        const Padding(
          padding: EdgeInsets.all(8),
          child: Text('Flutter Notes', style: TextStyle(color: C.muted, fontSize: 11)),
        ),
      ],
    );
  }
}
/* @arkzen:native:layout:dart:shell:end */

/* @arkzen:native:layout:dart:app
parent: shell
*/
class AppLayout extends StatelessWidget {
  const AppLayout({super.key, required this.nav, required this.auth, required this.child});

  final Nav nav;
  final AuthStore auth;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          color: C.surface,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
          child: Row(
            children: [
              Expanded(child: Text('Flutter Notes', style: Theme.of(context).textTheme.titleMedium)),
              TextButton(
                onPressed: () async {
                  await auth.logout();
                  nav.replace('/flutter-notes/login');
                },
                child: const Text('Sign out'),
              ),
            ],
          ),
        ),
        Expanded(child: Padding(padding: const EdgeInsets.all(16), child: child)),
      ],
    );
  }
}
/* @arkzen:native:layout:dart:app:end */

/* @arkzen:native:page:dart:index */
class IndexScreen extends StatefulWidget {
  const IndexScreen({super.key, required this.nav, required this.auth});

  final Nav nav;
  final AuthStore auth;

  @override
  State<IndexScreen> createState() => _IndexScreenState();
}

class _IndexScreenState extends State<IndexScreen> {
  @override
  void initState() {
    super.initState();
    widget.auth.ensureReady().then((_) {
      if (!mounted) return;
      widget.nav.replace(widget.auth.isAuthenticated ? '/flutter-notes/dashboard' : '/flutter-notes/login');
    });
  }

  @override
  Widget build(BuildContext context) => const ArkzenLoading();
}
/* @arkzen:native:page:dart:index:end */

/* @arkzen:native:page:dart:login */
/* @arkzen:native:page:layout:+guest:shell */
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.nav, required this.auth});

  final Nav nav;
  final AuthStore auth;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final email = TextEditingController();
  final password = TextEditingController();
  String? error;

  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    try {
      await widget.auth.login(email.text.trim(), password.text);
      widget.nav.replace('/flutter-notes/dashboard');
    } catch (e) {
      setState(() => error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: ListenableBuilder(
            listenable: widget.auth,
            builder: (context, _) => ArkzenForm(
              children: [
                const SectionTitle('Sign in'),
                ArkzenField(controller: email, label: 'Email', email: true),
                ArkzenField(controller: password, label: 'Password', password: true, errorText: error, onSubmitted: (_) => submit()),
                FilledButton(
                  onPressed: widget.auth.isLoading ? null : submit,
                  child: Text(widget.auth.isLoading ? 'Signing in...' : 'Sign in'),
                ),
                TextButton(onPressed: () => widget.nav.push('/flutter-notes/register'), child: const Text('Create an account')),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
/* @arkzen:native:page:dart:login:end */

/* @arkzen:native:page:dart:register */
/* @arkzen:native:page:layout:+guest:shell */
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key, required this.nav, required this.auth});

  final Nav nav;
  final AuthStore auth;

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final name = TextEditingController();
  final email = TextEditingController();
  final password = TextEditingController();
  String? error;

  @override
  void dispose() {
    name.dispose();
    email.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    try {
      await widget.auth.register(name.text.trim(), email.text.trim(), password.text, password.text);
      widget.nav.replace('/flutter-notes/dashboard');
    } catch (e) {
      setState(() => error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 420),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: ArkzenForm(
            children: [
              const SectionTitle('Create account'),
              ArkzenField(controller: name, label: 'Name'),
              ArkzenField(controller: email, label: 'Email', email: true),
              ArkzenField(controller: password, label: 'Password', password: true, errorText: error),
              FilledButton(onPressed: submit, child: const Text('Register')),
              TextButton(onPressed: () => widget.nav.back(), child: const Text('Back to sign in')),
            ],
          ),
        ),
      ),
    );
  }
}
/* @arkzen:native:page:dart:register:end */

/* @arkzen:native:page:dart:dashboard */
/* @arkzen:native:page:layout:+auth:app */
class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key, required this.api, required this.nav});

  final Api api;
  final Nav nav;

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  static const notesPath = '/api/flutter-notes/notes';
  late final ArkzenQuery notes = ArkzenQuery(widget.api, notesPath, params: const {'per_page': '50'});
  late final ArkzenMutation create = ArkzenMutation(
    widget.api,
    invalidates: const [notesPath],
    onSuccess: (_) {
      Toasts.show('Note added');
      notes.refetch();
    },
    onError: Toasts.error,
  );
  late final ArkzenMutation remove = ArkzenMutation(
    widget.api,
    method: 'DELETE',
    invalidates: const [notesPath],
    onSuccess: (_) {
      Toasts.show('Note deleted');
      notes.refetch();
    },
    onError: Toasts.error,
  );
  late final ArkzenMutation pin = ArkzenMutation(
    widget.api,
    method: 'PUT',
    invalidates: const [notesPath],
    onSuccess: (_) => notes.refetch(),
    onError: Toasts.error,
  );

  @override
  void dispose() {
    notes.dispose();
    create.dispose();
    remove.dispose();
    pin.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> rows() {
    final data = notes.data;
    final list = data is Map ? data['data'] : data;
    if (list is! List) return const [];
    return [for (final n in list) if (n is Map) Map<String, dynamic>.from(n)];
  }

  Future<void> addNote() async {
    final title = TextEditingController();
    final ok = await showArkzenModal(
      context,
      title: 'New note',
      confirmLabel: 'Add',
      content: ArkzenField(controller: title, label: 'Title'),
    );
    if (ok && title.text.trim().isNotEmpty) {
      await create.mutate(notesPath, {'title': title.text.trim()});
    }
    title.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: notes,
      builder: (context, _) {
        final items = rows();
        Widget content;
        if (notes.isLoading) {
          content = const ArkzenLoading();
        } else if (notes.isError) {
          content = ArkzenEmptyState(
            title: 'Could not load notes',
            message: notes.error,
            action: FilledButton(onPressed: notes.refetch, child: const Text('Retry')),
          );
        } else if (items.isEmpty) {
          content = const ArkzenEmptyState(title: 'No notes yet', message: 'Add the first one.');
        } else {
          content = ListView.separated(
            itemCount: items.length,
            separatorBuilder: (context, index) => const SizedBox(height: 10),
            itemBuilder: (context, i) {
              final n = items[i];
              final id = '${n['id']}';
              final pinned = n['pinned'] == true || n['pinned'] == 1;
              return Card(
                color: C.surface,
                shape: RoundedRectangleBorder(borderRadius: CardStyle.radius),
                child: Padding(
                  padding: CardStyle.padding,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${n['title'] ?? ''}', style: Theme.of(context).textTheme.titleMedium),
                      if (n['body'] != null) Text('${n['body']}', style: const TextStyle(color: C.muted)),
                      Row(
                        children: [
                          TextButton(
                            onPressed: () => pin.mutate('$notesPath/$id', {'pinned': !pinned}),
                            child: Text(pinned ? 'Unpin' : 'Pin'),
                          ),
                          TextButton(onPressed: () => remove.mutate('$notesPath/$id'), child: const Text('Delete')),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            },
          );
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Expanded(child: SectionTitle('Notes')),
                FilledButton(onPressed: addNote, child: const Text('New note')),
              ],
            ),
            const SizedBox(height: 12),
            Expanded(child: content),
          ],
        );
      },
    );
  }
}
/* @arkzen:native:page:dart:dashboard:end */

/* @arkzen:native:error:404:dart */
class NotFoundScreen extends StatelessWidget {
  const NotFoundScreen({super.key, required this.nav});

  final Nav nav;

  @override
  Widget build(BuildContext context) {
    return ArkzenEmptyState(
      title: 'Page not found',
      message: 'That screen does not exist.',
      action: FilledButton(onPressed: () => nav.replace('/flutter-notes'), child: const Text('Home')),
    );
  }
}
/* @arkzen:native:error:404:dart:end */

/* @arkzen:native:error:500:dart */
class ErrorScreen extends StatelessWidget {
  const ErrorScreen({super.key, required this.reset});

  final VoidCallback reset;

  @override
  Widget build(BuildContext context) {
    return ArkzenEmptyState(
      title: 'Something went wrong',
      message: 'The screen failed to draw.',
      action: FilledButton(onPressed: reset, child: const Text('Try again')),
    );
  }
}
/* @arkzen:native:error:500:dart:end */

/* @arkzen:desktop:frame:flutter */
Future<void> setup() async {
  // runs before the window opens: menus, tray and window_manager calls go here
}
/* @arkzen:desktop:frame:flutter:end */
