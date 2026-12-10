import 'package:flutter/material.dart';

import 'api.dart';
import 'auth.dart';

/// Back stack of paths such as `/notes/dashboard`. Listen to it and the router redraws when it changes.
class Nav extends ChangeNotifier {
  Nav(String start) : _stack = <String>[start];

  final List<String> _stack;

  String get current => _stack.last;
  bool get canGoBack => _stack.length > 1;

  void push(String path) {
    _stack.add(path);
    notifyListeners();
  }

  void replace(String path) {
    _stack[_stack.length - 1] = path;
    notifyListeners();
  }

  bool back() {
    if (_stack.length <= 1) return false;
    _stack.removeLast();
    notifyListeners();
    return true;
  }
}

typedef ArkzenRouteBuilder = Widget Function(BuildContext context, Nav nav);
typedef ArkzenErrorBuilder = Widget Function(BuildContext context, Nav nav, VoidCallback reset);

/// A screen with its layouts and guards already wrapped around it.
class ArkzenRoute {
  const ArkzenRoute(this.path, this.builder);

  final String path;
  final ArkzenRouteBuilder builder;
}

/// Everything one tatemono contributes. The generator writes one of these per tatemono as `tatemono`.
class ArkzenTatemono {
  const ArkzenTatemono({
    required this.slug,
    required this.routes,
    this.redirects = const <String, String>{},
    this.notFound,
    this.error,
  });

  final String slug;
  final List<ArkzenRoute> routes;

  /// Path to path. `/notes` to `/notes/login` when there is no index page.
  final Map<String, String> redirects;
  final ArkzenRouteBuilder? notFound;
  final ArkzenErrorBuilder? error;
}

/// Shared helpers every screen can use.
class Arkzen {
  Arkzen._();

  static final Map<String, AuthStore> _auths = <String, AuthStore>{};
  static final Map<String, Api> _apis = <String, Api>{};

  static AuthStore auth(String slug) => _auths.putIfAbsent(slug, () => AuthStore(slug));
  static Api api(String slug) => _apis.putIfAbsent(slug, () => Api(slug, auth(slug)));
}

/// A screen that wants the tatemono's `ErrorScreen` calls `ArkzenErrors.crash(e)` (for example from a failed
/// request); `reset()` clears it. Exceptions thrown while a widget builds are not caught by the router.
class ArkzenErrors extends ChangeNotifier {
  ArkzenErrors._();

  static final ArkzenErrors instance = ArkzenErrors._();

  Object? _current;

  static Object? get current => instance._current;

  static void crash(Object error) {
    instance._current = error;
    instance.notifyListeners();
  }

  static void reset() {
    instance._current = null;
    instance.notifyListeners();
  }
}

String _slugOf(String path) {
  final trimmed = path.replaceAll(RegExp(r'^/+|/+$'), '');
  return trimmed.split('/').first;
}

/// Draws the screen for `nav.current`: redirects, the tatemono's 404 and error screens, a short fade between screens.
class ArkzenRouter extends StatelessWidget {
  const ArkzenRouter({super.key, required this.nav, required this.tatemonos});

  final Nav nav;
  final List<ArkzenTatemono> tatemonos;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge(<Listenable>[nav, ArkzenErrors.instance]),
      builder: (context, _) {
        final path = nav.current;
        final slug = _slugOf(path);
        ArkzenTatemono? tatemono;
        for (final t in tatemonos) {
          if (t.slug == slug) tatemono = t;
        }

        final redirect = tatemono?.redirects[path];
        if (redirect != null) {
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (nav.current == path) nav.replace(redirect);
          });
          return const SizedBox.shrink();
        }

        Widget content;
        final crash = ArkzenErrors.current;
        if (tatemono != null && crash != null) {
          final builder = tatemono.error;
          content = builder != null
              ? builder(context, nav, ArkzenErrors.reset)
              : _Fallback(title: 'Something went wrong', detail: '$crash', retry: ArkzenErrors.reset);
        } else {
          ArkzenRoute? route;
          if (tatemono != null) {
            for (final r in tatemono.routes) {
              if (r.path == path) route = r;
            }
          }
          if (route != null) {
            content = route.builder(context, nav);
          } else if (tatemono?.notFound != null) {
            content = tatemono!.notFound!(context, nav);
          } else {
            content = _Fallback(title: 'Page not found', detail: path);
          }
        }
        return AnimatedSwitcher(
          duration: const Duration(milliseconds: 180),
          child: KeyedSubtree(key: ValueKey<String>('$path|${crash != null}'), child: content),
        );
      },
    );
  }
}

class _Fallback extends StatelessWidget {
  const _Fallback({required this.title, required this.detail, this.retry});

  final String title;
  final String detail;
  final VoidCallback? retry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text(title, style: Theme.of(context).textTheme.titleMedium),
          const SizedBox(height: 8),
          Text(detail),
          if (retry != null) TextButton(onPressed: retry, child: const Text('Try again')),
        ],
      ),
    );
  }
}
