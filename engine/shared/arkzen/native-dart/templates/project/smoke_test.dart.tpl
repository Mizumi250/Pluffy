import 'package:flutter_test/flutter_test.dart';
import 'package:__PKG__/arkzen/arkzen.dart';

void main() {
  test('Nav keeps a back stack', () {
    final nav = Nav('/a');
    expect(nav.current, '/a');
    expect(nav.canGoBack, false);
    nav.push('/b');
    expect(nav.current, '/b');
    nav.replace('/c');
    expect(nav.current, '/c');
    expect(nav.back(), true);
    expect(nav.current, '/a');
    expect(nav.back(), false);
  });

  test('ArkzenCache keys are stable and invalidate by prefix', () {
    expect(ArkzenCache.key('/api/x/notes', <String, String>{'b': '2', 'a': '1'}), '/api/x/notes?a=1&b=2');
    ArkzenCache.put('/api/x/notes?a=1', 1);
    ArkzenCache.put('/api/x/other', 2);
    ArkzenCache.invalidatePrefix('/api/x/notes');
    expect(ArkzenCache.peek('/api/x/notes?a=1', 1000), isNull);
    expect(ArkzenCache.peek('/api/x/other', 1000), isNotNull);
  });

  test('ArkzenHttp resolves paths against the backend address', () {
    expect(ArkzenHttp.resolve('/api/x/notes', <String, String>{'per_page': '5'}), endsWith('/api/x/notes?per_page=5'));
    expect(ArkzenHttp.resolve('https://example.com/a'), 'https://example.com/a');
  });
}
