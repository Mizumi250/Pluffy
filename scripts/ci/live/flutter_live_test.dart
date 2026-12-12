// Live backend check for the generated Flutter runtime. CI copies this into
// the exported flutter-notes project (test/) and runs it with
//   flutter test --dart-define=ARKZEN_LIVE=true test/live_backend_test.dart
// against a running backend that has the flutter-notes tatemono built.
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:__PKG__/arkzen/arkzen.dart';

const bool _live = bool.fromEnvironment('ARKZEN_LIVE');

void main() {
  test('runtime reads and writes through a live backend', () async {
    SharedPreferences.setMockInitialValues(<String, Object>{});
    const slug = 'flutter-notes';
    final auth = AuthStore(slug);
    final api = Api(slug, auth);
    final email = 'ci-${DateTime.now().microsecondsSinceEpoch}@example.com';

    await auth.register('CI', email, 'password123', 'password123');
    expect(auth.isAuthenticated, true);

    final list = await api.get('/api/$slug/notes', params: <String, String>{'per_page': '5'});
    expect((list['data'] as List).length, greaterThanOrEqualTo(2));

    final created = await api.post('/api/$slug/notes', <String, dynamic>{'title': 'from dart'});
    final id = created['id'];
    expect(created['title'], 'from dart');

    final updated = await api.put('/api/$slug/notes/$id', <String, dynamic>{'pinned': true});
    expect(updated['pinned'], true);

    final query = ArkzenQuery(api, '/api/$slug/notes', params: <String, String>{'per_page': '5'}, retry: 0);
    await query.refetch();
    expect(query.isError, false);
    expect(query.data, isNotNull);
    query.dispose();

    await api.delete('/api/$slug/notes/$id');

    await auth.logout();
    expect(auth.isAuthenticated, false);
    await expectLater(api.get('/api/$slug/notes'), throwsA(isA<ApiException>()));

    await auth.login(email, 'password123');
    expect(auth.isAuthenticated, true);
  }, skip: _live ? false : 'pass --dart-define=ARKZEN_LIVE=true and run a backend');
}
