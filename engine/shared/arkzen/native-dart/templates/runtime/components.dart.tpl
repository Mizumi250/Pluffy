import 'dart:async';

import 'package:flutter/material.dart';

import 'auth.dart';
import 'nav.dart';
import 'theme.dart';

/// Centered spinner with an optional label.
class ArkzenLoading extends StatelessWidget {
  const ArkzenLoading({super.key, this.label});

  final String? label;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          const CircularProgressIndicator(),
          if (label != null) ...<Widget>[
            const SizedBox(height: 12),
            Text(label!, style: const TextStyle(color: C.muted)),
          ],
        ],
      ),
    );
  }
}

/// Title, a line of text and an optional action, for a list with nothing in it.
class ArkzenEmptyState extends StatelessWidget {
  const ArkzenEmptyState({super.key, required this.title, this.message, this.action});

  final String title;
  final String? message;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Text(title, style: Theme.of(context).textTheme.titleMedium?.copyWith(color: C.text)),
            if (message != null) ...<Widget>[
              const SizedBox(height: 8),
              Text(message!, textAlign: TextAlign.center, style: const TextStyle(color: C.muted)),
            ],
            if (action != null) ...<Widget>[
              const SizedBox(height: 12),
              action!,
            ],
          ],
        ),
      ),
    );
  }
}

/// A dialog with a title, content and a confirm button. Resolves to true when confirmed, else false.
/// `cancellable` adds a Cancel button next to the confirm button.
Future<bool> showArkzenModal(
  BuildContext context, {
  required String title,
  required Widget content,
  String confirmLabel = 'OK',
  bool cancellable = true,
}) async {
  final result = await showDialog<bool>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      title: Text(title),
      content: content,
      actions: <Widget>[
        if (cancellable) TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: const Text('Cancel')),
        TextButton(onPressed: () => Navigator.of(dialogContext).pop(true), child: Text(confirmLabel)),
      ],
    ),
  );
  return result ?? false;
}

/// Text field with a label and an optional error line under it.
class ArkzenField extends StatelessWidget {
  const ArkzenField({
    super.key,
    required this.controller,
    required this.label,
    this.password = false,
    this.email = false,
    this.errorText,
    this.maxLines = 1,
    this.onChanged,
    this.onSubmitted,
  });

  final TextEditingController controller;
  final String label;
  final bool password;
  final bool email;
  final String? errorText;
  final int maxLines;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      obscureText: password,
      maxLines: password ? 1 : maxLines,
      keyboardType: password ? TextInputType.visiblePassword : (email ? TextInputType.emailAddress : TextInputType.text),
      onChanged: onChanged,
      onSubmitted: onSubmitted,
      decoration: InputDecoration(labelText: label, errorText: errorText, border: const OutlineInputBorder()),
    );
  }
}

/// Vertical stack with the standard spacing for a form.
class ArkzenForm extends StatelessWidget {
  const ArkzenForm({super.key, required this.children, this.spacing = 12});

  final List<Widget> children;
  final double spacing;

  @override
  Widget build(BuildContext context) {
    final spaced = <Widget>[];
    for (var i = 0; i < children.length; i++) {
      if (i > 0) spaced.add(SizedBox(height: spacing));
      spaced.add(children[i]);
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: spaced);
  }
}

// ─── Toasts ─────────────────────────────────────────────────────────────────

class ToastMessage {
  const ToastMessage(this.id, this.text, this.error);

  final int id;
  final String text;
  final bool error;
}

/// `Toasts.show('Saved')` from any screen. The host is drawn once by the app.
class Toasts extends ChangeNotifier {
  Toasts._();

  static final Toasts instance = Toasts._();
  static int durationMs = 2500;

  final List<ToastMessage> items = <ToastMessage>[];
  int _next = 0;

  static void show(String text, {bool error = false}) {
    final message = ToastMessage(instance._next++, text, error);
    instance.items.add(message);
    instance.notifyListeners();
    Timer(Duration(milliseconds: durationMs), () {
      instance.items.remove(message);
      instance.notifyListeners();
    });
  }

  static void error(String text) => show(text, error: true);
}

class ArkzenToastHost extends StatelessWidget {
  const ArkzenToastHost({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Toasts.instance,
      builder: (context, _) {
        return Positioned.fill(
          child: IgnorePointer(
            child: Material(
              type: MaterialType.transparency,
              child: Align(
                alignment: Alignment.bottomCenter,
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: <Widget>[
                      for (final toast in Toasts.instance.items)
                        Container(
                          margin: const EdgeInsets.only(top: 8),
                          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                          decoration: BoxDecoration(
                            color: toast.error ? const Color(0xFFB3261E) : const Color(0xFF1F2937),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(toast.text, style: const TextStyle(color: Colors.white)),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

// ─── Guards (the `+auth` and `+guest` layouts) ──────────────────────────────

/// Shows the child only for a signed in user. Others are sent to `loginPath`.
class ArkzenAuthGuard extends StatefulWidget {
  const ArkzenAuthGuard({super.key, required this.auth, required this.nav, required this.loginPath, required this.child});

  final AuthStore auth;
  final Nav nav;
  final String loginPath;
  final Widget child;

  @override
  State<ArkzenAuthGuard> createState() => _ArkzenAuthGuardState();
}

class _ArkzenAuthGuardState extends State<ArkzenAuthGuard> {
  bool _redirected = false;

  @override
  void initState() {
    super.initState();
    unawaited(widget.auth.ensureReady());
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.auth,
      builder: (context, _) {
        final auth = widget.auth;
        if (auth.ready && !auth.isAuthenticated && !_redirected) {
          _redirected = true;
          WidgetsBinding.instance.addPostFrameCallback((_) => widget.nav.replace(widget.loginPath));
        }
        return auth.ready && auth.isAuthenticated ? widget.child : const ArkzenLoading();
      },
    );
  }
}

/// Shows the child for guests. With `guestOnly` a signed in user is sent to `homePath`.
class ArkzenGuestGuard extends StatefulWidget {
  const ArkzenGuestGuard({
    super.key,
    required this.auth,
    required this.nav,
    required this.homePath,
    required this.guestOnly,
    required this.child,
  });

  final AuthStore auth;
  final Nav nav;
  final String homePath;
  final bool guestOnly;
  final Widget child;

  @override
  State<ArkzenGuestGuard> createState() => _ArkzenGuestGuardState();
}

class _ArkzenGuestGuardState extends State<ArkzenGuestGuard> {
  bool _redirected = false;

  @override
  void initState() {
    super.initState();
    if (widget.guestOnly) unawaited(widget.auth.ensureReady());
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.guestOnly) return widget.child;
    return ListenableBuilder(
      listenable: widget.auth,
      builder: (context, _) {
        final auth = widget.auth;
        if (auth.ready && auth.isAuthenticated && !_redirected) {
          _redirected = true;
          WidgetsBinding.instance.addPostFrameCallback((_) => widget.nav.replace(widget.homePath));
        }
        return auth.ready && !auth.isAuthenticated ? widget.child : const ArkzenLoading();
      },
    );
  }
}
