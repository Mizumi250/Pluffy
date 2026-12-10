import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'auth.dart';
import 'config.dart';

/// Thrown for every non 2xx answer and for an answer that is not JSON. `status` is 0 when the server was not reached.
class ApiException implements Exception {
  ApiException(this.status, this.message, [this.body]);

  final int status;
  final String message;
  final dynamic body;

  @override
  String toString() => message;
}

class HttpResult {
  const HttpResult(this.status, this.text);

  final int status;
  final String text;
}

class ArkzenHttp {
  ArkzenHttp._();

  static String baseUrl() => ArkzenConfig.backendUrl.replaceAll(RegExp(r'/+$'), '');

  static String resolve(String path, [Map<String, String> params = const <String, String>{}]) {
    final base = path.startsWith('http://') || path.startsWith('https://') ? path : baseUrl() + path;
    if (params.isEmpty) return base;
    final keys = params.keys.toList()..sort();
    final query = keys.map((k) => '${Uri.encodeQueryComponent(k)}=${Uri.encodeQueryComponent(params[k]!)}').join('&');
    return base + (base.contains('?') ? '&' : '?') + query;
  }

  /// Returns the status code and the raw body. PATCH goes out as a real PATCH (package:http supports it).
  static Future<HttpResult> send(String method, String url, Object? body, String? token) async {
    final request = http.Request(method, Uri.parse(url));
    request.headers['Accept'] = 'application/json';
    if (token != null) request.headers['Authorization'] = 'Bearer $token';
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    try {
      final streamed = await request.send().timeout(const Duration(seconds: 30));
      final response = await http.Response.fromStream(streamed);
      return HttpResult(response.statusCode, utf8.decode(response.bodyBytes, allowMalformed: true));
    } catch (_) {
      throw ApiException(0, 'Cannot reach the server. Is the backend running?');
    }
  }

  /// Same messages as the web and Expo auth stores.
  static dynamic parse(int status, String text) {
    dynamic element;
    var isJson = true;
    if (text.trim().isNotEmpty) {
      try {
        element = jsonDecode(text);
      } catch (_) {
        isJson = false;
      }
    }
    if (!isJson) {
      if (status >= 500) {
        throw ApiException(status, 'Backend request failed ($status). Confirm the selected backend is running and check its logs.');
      }
      if (status == 404) {
        throw ApiException(status, 'API route not found ($status). Check your backend routes.');
      }
      throw ApiException(status, 'Unexpected server response ($status). Expected JSON but got HTML.');
    }
    if (status < 200 || status > 299) {
      String? message;
      if (element is Map && element['message'] is String) message = element['message'] as String;
      throw ApiException(status, message ?? 'Request failed ($status).', element);
    }
    return element;
  }
}

/// HTTP client for one tatemono. Paths start with `/api/<tatemono>/...`; the backend address is the
/// `ARKZEN_BACKEND_URL` define (`flutter run --dart-define=ARKZEN_BACKEND_URL=http://...`).
/// Every call sends `Authorization: Bearer <token>` while the user is signed in.
/// Answers are decoded JSON: `Map<String, dynamic>`, `List<dynamic>`, a scalar or null.
class Api {
  Api(this.slug, this._auth);

  final String slug;
  final AuthStore _auth;

  Future<dynamic> request(String method, String path, {Object? body, Map<String, String> params = const <String, String>{}}) async {
    final result = await ArkzenHttp.send(method, ArkzenHttp.resolve(path, params), body, _auth.currentToken());
    return ArkzenHttp.parse(result.status, result.text);
  }

  Future<dynamic> get(String path, {Map<String, String> params = const <String, String>{}}) => request('GET', path, params: params);
  Future<dynamic> post(String path, [Object? body]) => request('POST', path, body: body);
  Future<dynamic> put(String path, [Object? body]) => request('PUT', path, body: body);
  Future<dynamic> patch(String path, [Object? body]) => request('PATCH', path, body: body);
  Future<dynamic> delete(String path) => request('DELETE', path);
}
