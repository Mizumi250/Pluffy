import 'dart:async';

import 'package:flutter/widgets.dart';

import 'api.dart';

/// Same behavior as the web `lib/cache.ts`: a TTL per entry, one request in flight per key,
/// invalidation by key prefix. A key is the path plus the sorted parameters.
class ArkzenCache {
  ArkzenCache._();

  static final Map<String, ArkzenCacheEntry> _entries = <String, ArkzenCacheEntry>{};
  static final Map<String, Future<dynamic>> _inflight = <String, Future<dynamic>>{};

  static String key(String path, Map<String, String> params) {
    if (params.isEmpty) return path;
    final keys = params.keys.toList()..sort();
    return '$path?${keys.map((k) => '$k=${params[k]}').join('&')}';
  }

  /// The cached entry when it is younger than `ttlMs`, else null.
  static ArkzenCacheEntry? peek(String key, int ttlMs) {
    final entry = _entries[key];
    if (entry == null) return null;
    return DateTime.now().millisecondsSinceEpoch - entry.at < ttlMs ? entry : null;
  }

  static void put(String key, dynamic value) {
    _entries[key] = ArkzenCacheEntry(value, DateTime.now().millisecondsSinceEpoch);
  }

  static void invalidatePrefix(String prefix) {
    _entries.removeWhere((key, _) => key.startsWith(prefix));
  }

  static void clear() => _entries.clear();

  static Future<dynamic> load(String key, Future<dynamic> Function() loader) {
    return _inflight.putIfAbsent(key, () => _run(key, loader));
  }

  static Future<dynamic> _run(String key, Future<dynamic> Function() loader) async {
    try {
      final value = await loader();
      put(key, value);
      return value;
    } finally {
      _inflight.remove(key);
    }
  }
}

class ArkzenCacheEntry {
  const ArkzenCacheEntry(this.value, this.at);

  final dynamic value;
  final int at;
}

/// `useQuery`: one GET with a cache, a retry and a refetch. Create it in `initState`, listen to it, and
/// `dispose()` it. `ArkzenQueryBuilder` does all three for you.
/// `ttlMs` is how long a cached answer counts as fresh (default 5 minutes), `retry` how often a failed request
/// is repeated (the delay starts at `retryDelayMs` and doubles; a 4xx answer is never repeated).
class ArkzenQuery extends ChangeNotifier {
  ArkzenQuery(
    this.api,
    this.path, {
    this.params = const <String, String>{},
    this.ttlMs = 300000,
    this.enabled = true,
    this.retry = 3,
    this.retryDelayMs = 1000,
  }) : _key = ArkzenCache.key(path, params) {
    final cached = ArkzenCache.peek(_key, ttlMs);
    if (cached != null) data = cached.value;
    if (enabled) unawaited(_load(force: false));
  }

  final Api api;
  final String path;
  final Map<String, String> params;
  final int ttlMs;
  final bool enabled;
  final int retry;
  final int retryDelayMs;
  final String _key;

  dynamic data;
  bool isFetching = false;
  String? error;
  bool _disposed = false;

  bool get isLoading => enabled && data == null && error == null;
  bool get isError => error != null;

  Future<void> refetch() {
    ArkzenCache.invalidatePrefix(_key);
    return _load(force: true);
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  Future<void> _load({required bool force}) async {
    if (!force && ArkzenCache.peek(_key, ttlMs) != null) return;
    isFetching = true;
    _notify();
    var attempt = 0;
    var wait = retryDelayMs;
    while (true) {
      try {
        data = await ArkzenCache.load(_key, () => api.get(path, params: params));
        error = null;
        break;
      } on ApiException catch (e) {
        // a 4xx answer will not change by asking again
        if ((e.status >= 400 && e.status < 500) || attempt >= retry) {
          error = e.message;
          break;
        }
      } catch (e) {
        if (attempt >= retry) {
          error = '$e';
          break;
        }
      }
      attempt += 1;
      await Future<void>.delayed(Duration(milliseconds: wait));
      wait *= 2;
      if (_disposed) return;
    }
    isFetching = false;
    _notify();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}

typedef ArkzenQueryWidgetBuilder = Widget Function(BuildContext context, ArkzenQuery query);

/// Owns an `ArkzenQuery` for the lifetime of the widget and rebuilds when it changes.
/// A new path or new params start a new query.
class ArkzenQueryBuilder extends StatefulWidget {
  const ArkzenQueryBuilder({
    super.key,
    required this.api,
    required this.path,
    required this.builder,
    this.params = const <String, String>{},
    this.ttlMs = 300000,
    this.enabled = true,
    this.retry = 3,
    this.retryDelayMs = 1000,
  });

  final Api api;
  final String path;
  final Map<String, String> params;
  final int ttlMs;
  final bool enabled;
  final int retry;
  final int retryDelayMs;
  final ArkzenQueryWidgetBuilder builder;

  @override
  State<ArkzenQueryBuilder> createState() => _ArkzenQueryBuilderState();
}

class _ArkzenQueryBuilderState extends State<ArkzenQueryBuilder> {
  late ArkzenQuery _query;

  ArkzenQuery _create() => ArkzenQuery(
        widget.api,
        widget.path,
        params: widget.params,
        ttlMs: widget.ttlMs,
        enabled: widget.enabled,
        retry: widget.retry,
        retryDelayMs: widget.retryDelayMs,
      );

  @override
  void initState() {
    super.initState();
    _query = _create();
  }

  @override
  void didUpdateWidget(ArkzenQueryBuilder oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (ArkzenCache.key(oldWidget.path, oldWidget.params) != ArkzenCache.key(widget.path, widget.params) ||
        oldWidget.enabled != widget.enabled) {
      _query.dispose();
      _query = _create();
    }
  }

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _query,
      builder: (context, _) => widget.builder(context, _query),
    );
  }
}

/// `useMutation`: one write request with a state. `invalidates` lists cache key prefixes (paths) that are
/// dropped after a success, so a query on the same path loads again the next time it is created or refetched.
/// `mutate(path, body)` sends the request with the mutation's method.
class ArkzenMutation extends ChangeNotifier {
  ArkzenMutation(
    this.api, {
    this.method = 'POST',
    this.invalidates = const <String>[],
    this.onSuccess,
    this.onError,
    this.onSettled,
  });

  final Api api;
  final String method;
  final List<String> invalidates;
  final void Function(dynamic data)? onSuccess;
  final void Function(String error)? onError;
  final VoidCallback? onSettled;

  bool isLoading = false;
  bool isSuccess = false;
  String? error;
  dynamic data;
  bool _disposed = false;

  bool get isError => error != null;

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  Future<void> mutate(String path, [Object? body]) async {
    isLoading = true;
    error = null;
    isSuccess = false;
    _notify();
    try {
      final answer = await api.request(method, path, body: body);
      data = answer;
      isSuccess = true;
      for (final prefix in invalidates) {
        ArkzenCache.invalidatePrefix(prefix);
      }
      onSuccess?.call(answer);
    } catch (e) {
      error = e is ApiException ? e.message : '$e';
      onError?.call(error!);
    } finally {
      isLoading = false;
      _notify();
      onSettled?.call();
    }
  }

  void reset() {
    isLoading = false;
    isSuccess = false;
    error = null;
    data = null;
    _notify();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}

typedef ArkzenMutationWidgetBuilder = Widget Function(BuildContext context, ArkzenMutation mutation);

/// Owns an `ArkzenMutation` for the lifetime of the widget and rebuilds when it changes.
class ArkzenMutationBuilder extends StatefulWidget {
  const ArkzenMutationBuilder({
    super.key,
    required this.api,
    required this.builder,
    this.method = 'POST',
    this.invalidates = const <String>[],
    this.onSuccess,
    this.onError,
    this.onSettled,
  });

  final Api api;
  final String method;
  final List<String> invalidates;
  final void Function(dynamic data)? onSuccess;
  final void Function(String error)? onError;
  final VoidCallback? onSettled;
  final ArkzenMutationWidgetBuilder builder;

  @override
  State<ArkzenMutationBuilder> createState() => _ArkzenMutationBuilderState();
}

class _ArkzenMutationBuilderState extends State<ArkzenMutationBuilder> {
  late final ArkzenMutation _mutation = ArkzenMutation(
    widget.api,
    method: widget.method,
    invalidates: widget.invalidates,
    onSuccess: (data) => widget.onSuccess?.call(data),
    onError: (error) => widget.onError?.call(error),
    onSettled: () => widget.onSettled?.call(),
  );

  @override
  void dispose() {
    _mutation.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _mutation,
      builder: (context, _) => widget.builder(context, _mutation),
    );
  }
}
