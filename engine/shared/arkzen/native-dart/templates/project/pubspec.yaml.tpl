name: __PKG__
description: "__DESCRIPTION__"
publish_to: "none"
version: __VERSION__+__BUILD__

environment:
  sdk: "__DART_SDK__"

dependencies:
  flutter:
    sdk: flutter
  http: __HTTP__
  shared_preferences: __SHARED_PREFERENCES__
  window_manager: __WINDOW_MANAGER__

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: __FLUTTER_LINTS__

flutter:
  uses-material-design: true
__FONTS__
