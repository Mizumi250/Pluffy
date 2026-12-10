import 'dart:convert';

import 'package:flutter/foundation.dart';

import 'api.dart';
import 'platform.dart';

const String _tokenMapKey = 'arkzen-auth-tokens';

Map<String, String> _readTokenMap() {
  final raw = ArkzenPlatform.getString(_tokenMapKey);
  if (raw == null) return <String, String>{};
  try {
    final decoded = jsonDecode(raw);
    if (decoded is! Map) return <String, String>{};
    final result = <String, String>{};
    decoded.forEach((key, value) {
      if (value is String) result['$key'] = value;
    });
    return result;
  } catch (_) {
    return <String, String>{};
  }
}

void _writeTokenMap(Map<String, String> map) => ArkzenPlatform.putString(_tokenMapKey, jsonEncode(map));

/// Sign in state of one tatemono. The token is kept per tatemono (the same isolation as the Expo store), so
/// signing in to one tatemono never signs you in to another. Listen to it (`ListenableBuilder`) and the
/// screen updates when the state changes.
class AuthStore extends ChangeNotifier {
  AuthStore(this.slug);

  final String slug;

  Map<String, dynamic>? _user;
  String? _token;
  bool _isLoading = false;
  bool _ready = false;
  Future<void>? _readyFuture;

  Map<String, dynamic>? get user => _user;
  String? get token => _token;
  bool get isLoading => _isLoading;

  /// True once the stored token has been checked against the backend (or there was none).
  bool get ready => _ready;
  bool get isAuthenticated => _token != null && _user != null;

  String _base() => '${ArkzenHttp.baseUrl()}/api/$slug/auth';

  String? currentToken() => _token ?? _readTokenMap()[slug];

  void _store(String? newToken, Map<String, dynamic>? newUser) {
    _token = newToken;
    _user = newUser;
    final map = _readTokenMap();
    if (newToken == null) {
      map.remove(slug);
    } else {
      map[slug] = newToken;
    }
    _writeTokenMap(map);
    notifyListeners();
  }

  Future<Map<String, dynamic>> _call(String method, String endpoint, Object? body, bool withToken) async {
    final result = await ArkzenHttp.send(method, _base() + endpoint, body, withToken ? currentToken() : null);
    final parsed = ArkzenHttp.parse(result.status, result.text);
    return parsed is Map ? Map<String, dynamic>.from(parsed) : <String, dynamic>{};
  }

  void _setLoading(bool value) {
    _isLoading = value;
    notifyListeners();
  }

  void _storeFrom(Map<String, dynamic> data) {
    final token = data['token'];
    final user = data['user'];
    _store(token is String ? token : null, user is Map ? Map<String, dynamic>.from(user) : null);
  }

  Future<void> login(String email, String password) async {
    _setLoading(true);
    try {
      final data = await _call('POST', '/login', <String, dynamic>{'email': email, 'password': password}, false);
      _storeFrom(data);
    } finally {
      _isLoading = false;
      _ready = true;
      notifyListeners();
    }
  }

  Future<void> register(String name, String email, String password, String passwordConfirmation) async {
    _setLoading(true);
    try {
      final data = await _call(
        'POST',
        '/register',
        <String, dynamic>{
          'name': name,
          'email': email,
          'password': password,
          'password_confirmation': passwordConfirmation,
        },
        false,
      );
      _storeFrom(data);
    } finally {
      _isLoading = false;
      _ready = true;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    try {
      await _call('POST', '/logout', null, true);
    } catch (_) {
      // sign out locally even if the request fails
    } finally {
      _store(null, null);
    }
  }

  /// Checks the stored token. Safe to call from every guard: it runs once.
  Future<void> ensureReady() {
    if (_ready) return Future<void>.value();
    return _readyFuture ??= fetchMe().whenComplete(() => _readyFuture = null);
  }

  Future<void> fetchMe() async {
    final saved = _readTokenMap()[slug];
    if (saved == null) {
      _token = null;
      _user = null;
      _ready = true;
      notifyListeners();
      return;
    }
    _token = saved;
    _setLoading(true);
    try {
      final result = await ArkzenHttp.send('GET', '${_base()}/me', null, saved);
      if (result.status < 200 || result.status > 299) {
        _store(null, null);
      } else {
        final parsed = ArkzenHttp.parse(result.status, result.text);
        _user = parsed is Map ? Map<String, dynamic>.from(parsed) : null;
      }
    } catch (_) {
      // unreachable backend: keep the token, drop the user so a guard asks again
      _user = null;
    } finally {
      _isLoading = false;
      _ready = true;
      notifyListeners();
    }
  }

  Future<void> refreshUser() => fetchMe();

  void setToken(String newToken, Map<String, dynamic> newUser) => _store(newToken, newUser);
}
