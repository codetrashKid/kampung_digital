import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kampung_digital/services/api_client.dart';
import 'package:kampung_digital/services/auth_controller.dart';
import 'package:kampung_digital/services/push_service.dart';
import 'package:kampung_digital/services/token_store.dart';

http.Response _json(Object body, int status) => http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      status,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

class _FakePush implements PushService {
  _FakePush(this.token);
  String? token;
  int asked = 0;
  final refresh = StreamController<String>.broadcast();

  @override
  Future<String?> obtainToken() async {
    asked++;
    return token;
  }

  @override
  Stream<String> get onTokenRefresh => refresh.stream;

  @override
  Stream<PushTarget> get onOpened => const Stream.empty();

  @override
  Future<PushTarget?> initialTarget() async => null;
}

class _Server {
  _Server({this.devicesStatus = 201});
  int devicesStatus;
  final requests = <http.Request>[];

  List<http.Request> devices(String method) =>
      requests.where((r) => r.url.path == '/api/v1/devices' && r.method == method).toList();

  Future<http.Response> handle(http.Request req) async {
    requests.add(req);
    switch (req.url.path) {
      case '/api/v1/auth/login':
        return _json({
          'token': 'payload.sig',
          'expires_at': '2026-12-07T00:00:00.000Z',
          'user': {'id': 'u1', 'full_name': 'Budi', 'role': 'warga'},
        }, 200);
      case '/api/v1/auth/me':
        return _json({'user': {'id': 'u1', 'full_name': 'Budi', 'role': 'warga'}, 'community': {'name': 'C'}}, 200);
      case '/api/v1/devices':
        return devicesStatus < 400 ? _json({'data': {}}, devicesStatus) : _json({'error': 'gagal'}, devicesStatus);
    }
    return http.Response('tidak ada', 404);
  }
}

ApiClient _api(_Server s) => ApiClient(baseUrl: 'http://test/', httpClient: MockClient(s.handle));

Future<void> _settle() => Future<void>.delayed(Duration.zero);

void main() {
  test('masuk mendaftarkan token perangkat ke server', () async {
    final server = _Server();
    final push = _FakePush('fcm-token-12345678901234567890');
    final auth = AuthController(api: _api(server), store: MemoryTokenStore(), push: push);
    await auth.login('0812', 'rahasia');
    await _settle();
    final req = server.devices('POST').single;
    expect(jsonDecode(req.body), {'token': 'fcm-token-12345678901234567890', 'platform': 'android'});
    expect(req.headers['authorization'], 'Bearer payload.sig');
  });

  test('pulihkan sesi juga mendaftarkan perangkat', () async {
    final server = _Server();
    final auth = AuthController(api: _api(server), store: MemoryTokenStore('payload.sig'), push: _FakePush('t' * 30));
    await auth.restore();
    await _settle();
    expect(server.devices('POST'), hasLength(1));
  });

  test('keluar menghapus token perangkat di server sebelum token sesi dibuang', () async {
    final server = _Server();
    final auth = AuthController(api: _api(server), store: MemoryTokenStore(), push: _FakePush('t' * 30));
    await auth.login('0812', 'rahasia');
    await _settle();
    await auth.logout();
    final del = server.devices('DELETE').single;
    expect(jsonDecode(del.body), {'token': 't' * 30});
    expect(del.headers['authorization'], 'Bearer payload.sig');
    expect(auth.isLoggedIn, isFalse);
  });

  test('token diperbarui Firebase didaftarkan ulang saat sedang masuk', () async {
    final server = _Server();
    final push = _FakePush('a' * 30);
    final auth = AuthController(api: _api(server), store: MemoryTokenStore(), push: push);
    await auth.login('0812', 'rahasia');
    await _settle();
    push.refresh.add('b' * 30);
    await _settle();
    final bodies = server.devices('POST').map((r) => (jsonDecode(r.body) as Map)['token']).toList();
    expect(bodies, ['a' * 30, 'b' * 30]);
  });

  test('tanpa token (izin ditolak/Firebase mati) tidak memanggil server', () async {
    final server = _Server();
    final auth = AuthController(api: _api(server), store: MemoryTokenStore(), push: _FakePush(null));
    await auth.login('0812', 'rahasia');
    await _settle();
    await auth.logout();
    expect(server.devices('POST'), isEmpty);
    expect(server.devices('DELETE'), isEmpty);
  });

  test('server menolak pendaftaran perangkat: masuk dan keluar tetap berhasil', () async {
    final server = _Server(devicesStatus: 500);
    final auth = AuthController(api: _api(server), store: MemoryTokenStore(), push: _FakePush('t' * 30));
    await auth.login('0812', 'rahasia');
    await _settle();
    expect(auth.isLoggedIn, isTrue);
    await auth.logout();
    expect(auth.isLoggedIn, isFalse);
  });

  test('NoPushService tidak menghasilkan token', () async {
    expect(await const NoPushService().obtainToken(), isNull);
  });
}
