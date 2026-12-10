import 'dart:async';
import 'dart:io' show Platform;

import 'package:shared_preferences/shared_preferences.dart';

/// Key value storage (shared_preferences: SharedPreferences, NSUserDefaults, a JSON file on desktop)
/// and the platform checks the runtime needs. `init()` runs once in main().
class ArkzenPlatform {
  ArkzenPlatform._();

  static SharedPreferences? _prefs;

  static Future<void> init() async {
    _prefs = await SharedPreferences.getInstance();
  }

  static String? getString(String key) => _prefs?.getString(key);

  static void putString(String key, String value) {
    final prefs = _prefs;
    if (prefs != null) unawaited(prefs.setString(key, value));
  }

  static bool get isDesktop => Platform.isWindows || Platform.isLinux || Platform.isMacOS;
}
