import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kampung_digital/main.dart';
import 'package:kampung_digital/screens/login_screen.dart';
import 'package:kampung_digital/services/api_client.dart';
import 'package:kampung_digital/services/auth_controller.dart';
import 'package:kampung_digital/services/token_store.dart';
import 'package:material_ui/material_ui.dart';

http.Response _json(Object body, int status) => http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      status,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

const _loginOk = {
  'token': 'payload.sig',
  'expires_at': '2026-12-07T00:00:00.000Z',
  'user': {'id': 'u1', 'full_name': 'Budi Santoso', 'role': 'warga'},
};

const _me = {
  'user': {'id': 'u1', 'full_name': 'Budi Santoso', 'role': 'warga'},
  'community': {'name': 'Contoh Kampung'},
};

/// Server palsu untuk alur masuk. `meStatus` mengatur jawaban /auth/me; `loginStatus` jawaban /auth/login.
class _AuthServer {
  _AuthServer({this.loginStatus = 200, this.meStatus = 200});
  int loginStatus;
  int meStatus;
  final requests = <http.Request>[];
  int passwordStatus = 200;
  int saveStatus = 200;
  Map<String, Object?> account = {
    'full_name': 'Budi Santoso', 'phone': '+62812', 'role': 'warga',
    'address_block': 'Blok A', 'house_number': '12', 'rt': '01', 'rw': '02', 'show_in_directory': false,
  };

  List<http.Request> where(String path, {String? method}) =>
      requests.where((r) => r.url.path == path && (method == null || r.method == method)).toList();

  Future<http.Response> handle(http.Request req) async {
    requests.add(req);
    switch (req.url.path) {
      case '/api/v1/account':
        if (req.method == 'PUT') {
          if (saveStatus != 200) return _json({'error': 'RT harus berupa angka (maksimal 3 digit).'}, saveStatus);
          account = {...account, ...jsonDecode(req.body) as Map<String, Object?>};
        }
        return _json({'data': account}, 200);
      case '/api/v1/account/password':
        return passwordStatus == 200 ? _json({'ok': true}, 200) : _json({'error': 'Sandi saat ini salah.'}, passwordStatus);
      case '/api/v1/auth/login':
        return loginStatus == 200
            ? _json(_loginOk, 200)
            : _json({'error': loginStatus == 429 ? 'Terlalu banyak percobaan.' : 'Nomor HP atau sandi salah.'}, loginStatus);
      case '/api/v1/auth/me':
        if (meStatus == -1) throw http.ClientException('offline');
        return meStatus == 200 ? _json(_me, 200) : _json({'error': 'Silakan masuk terlebih dahulu'}, meStatus);
      case '/api/v1/home':
        return _json({
          'community': {'name': 'Contoh Kampung', 'slug': 'c', 'description': 'd'},
          'stats': {'businesses': 0, 'events': 0},
          'announcements': [],
          'events': [],
          'reports': [],
          'categories': [],
          'businesses': [],
        }, 200);
    }
    return http.Response('tidak ada', 404);
  }

}

ApiClient _api(_AuthServer s) => ApiClient(baseUrl: 'http://test/', httpClient: MockClient(s.handle));

Finder _tab(String label) => find.descendant(of: find.byType(NavigationBar), matching: find.text(label));

void main() {
  group('ApiClient', () {
    test('login mengirim JSON dan mengembalikan sesi', () async {
      final server = _AuthServer();
      final s = await _api(server).login(phone: '0812', password: 'rahasia');
      expect(s.token, 'payload.sig');
      expect(s.fullName, 'Budi Santoso');
      expect(s.role, 'warga');
      final req = server.where('/api/v1/auth/login').single;
      expect(req.method, 'POST');
      expect(jsonDecode(req.body), {'phone': '0812', 'password': 'rahasia'});
      expect(req.headers.containsKey('authorization'), isFalse);
    });

    test('login gagal: pesan server dan kode status diteruskan', () async {
      final api = _api(_AuthServer(loginStatus: 401));
      await expectLater(
        api.login(phone: '0812', password: 'salah'),
        throwsA(isA<ApiException>()
            .having((e) => e.message, 'message', 'Nomor HP atau sandi salah.')
            .having((e) => e.statusCode, 'statusCode', 401)),
      );
    });

    test('permintaan membawa Authorization: Bearer setelah token diisi', () async {
      final server = _AuthServer();
      final api = _api(server)..authToken = 'abc.def';
      await api.me('abc.def');
      expect(server.where('/api/v1/auth/me').single.headers['authorization'], 'Bearer abc.def');
    });
  });

  group('AuthController', () {
    test('restore: tanpa token tersimpan = belum masuk', () async {
      final auth = AuthController(api: _api(_AuthServer()), store: MemoryTokenStore());
      await auth.restore();
      expect(auth.restoring, isFalse);
      expect(auth.isLoggedIn, isFalse);
    });

    test('restore: token berlaku memulihkan sesi dengan nama lingkungan', () async {
      final auth = AuthController(api: _api(_AuthServer()), store: MemoryTokenStore('payload.sig'));
      await auth.restore();
      expect(auth.isLoggedIn, isTrue);
      expect(auth.session!.communityName, 'Contoh Kampung');
    });

    test('restore: token ditolak (401) dibuang dari penyimpanan', () async {
      final store = MemoryTokenStore('payload.sig');
      final api = _api(_AuthServer(meStatus: 401));
      final auth = AuthController(api: api, store: store);
      await auth.restore();
      expect(auth.isLoggedIn, isFalse);
      expect(await store.read(), isNull);
      expect(api.authToken, isNull);
    });

    test('restore: gangguan jaringan tidak membuang token', () async {
      final store = MemoryTokenStore('payload.sig');
      final auth = AuthController(api: _api(_AuthServer(meStatus: -1)), store: store);
      await auth.restore();
      expect(auth.isLoggedIn, isFalse);
      expect(await store.read(), 'payload.sig');
    });

    test('login menyimpan token; logout membuangnya', () async {
      final store = MemoryTokenStore();
      final api = _api(_AuthServer());
      final auth = AuthController(api: api, store: store);
      await auth.login('0812', 'rahasia');
      expect(auth.isLoggedIn, isTrue);
      expect(await store.read(), 'payload.sig');
      expect(api.authToken, 'payload.sig');

      await auth.logout();
      expect(auth.isLoggedIn, isFalse);
      expect(await store.read(), isNull);
      expect(api.authToken, isNull);
    });
  });

  group('Tab Akun', () {
    Future<void> openAccountTab(WidgetTester tester, _AuthServer server, TokenStore store) async {
      tester.view.physicalSize = const Size(800, 3200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(KampungDigitalApp(api: _api(server), tokenStore: store));
      await tester.pumpAndSettle();
      await tester.tap(_tab('Akun'));
      await tester.pumpAndSettle();
    }

    testWidgets('belum masuk: form login; salah sandi menampilkan pesan server', (tester) async {
      final server = _AuthServer(loginStatus: 401);
      await openAccountTab(tester, server, MemoryTokenStore());
      expect(find.text('Masuk Warga'), findsOneWidget);

      await tester.tap(find.text('Masuk').last);
      await tester.pumpAndSettle();
      expect(find.text('Isi nomor HP dan sandi.'), findsOneWidget);
      expect(server.where('/api/v1/auth/login'), isEmpty);

      await tester.enterText(find.widgetWithText(TextField, 'Nomor HP'), '0812');
      await tester.enterText(find.widgetWithText(TextField, 'Sandi'), 'salah');
      await tester.tap(find.text('Masuk').last);
      await tester.pumpAndSettle();
      expect(find.text('Nomor HP atau sandi salah.'), findsOneWidget);
      expect(find.text('Akun Saya'), findsNothing);
    });

    testWidgets('masuk berhasil menampilkan profil; keluar kembali ke form', (tester) async {
      final store = MemoryTokenStore();
      await openAccountTab(tester, _AuthServer(), store);

      await tester.enterText(find.widgetWithText(TextField, 'Nomor HP'), '0812');
      await tester.enterText(find.widgetWithText(TextField, 'Sandi'), 'benar');
      await tester.tap(find.text('Masuk').last);
      await tester.pumpAndSettle();

      expect(find.text('Halo, Budi Santoso'), findsOneWidget);
      expect(find.text('Warga'), findsOneWidget);
      expect(await store.read(), 'payload.sig');

      await tester.tap(find.text('Keluar'));
      await tester.pumpAndSettle();
      expect(find.text('Masuk Warga'), findsOneWidget);
      expect(await store.read(), isNull);
    });

    testWidgets('token tersimpan: langsung tampil profil saat aplikasi dibuka', (tester) async {
      await openAccountTab(tester, _AuthServer(), MemoryTokenStore('payload.sig'));
      expect(find.text('Halo, Budi Santoso'), findsOneWidget);
      expect(find.textContaining('Contoh Kampung'), findsWidgets);
    });

    testWidgets('tombol daftar membuka halaman /daftar di web (tanpa garis miring ganda)', (tester) async {
      final opened = <Uri>[];
      tester.view.physicalSize = const Size(800, 3200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final api = _api(_AuthServer());
      final auth = AuthController(api: api, store: MemoryTokenStore());
      await tester.pumpWidget(MaterialApp(
        home: LoginScreen(
          auth: auth,
          registerUrl: Uri.parse('${api.baseUrl}/daftar'),
          launcher: (u) async {
            opened.add(u);
            return true;
          },
        ),
      ));
      await tester.tap(find.text('Daftar dengan kode undangan (di web)'));
      await tester.pump();
      expect(opened.map((u) => u.toString()), ['http://test/daftar']);
    });
  });

  group('Data saya', () {
    Future<_AuthServer> openProfile(WidgetTester tester, {_AuthServer? server}) async {
      final srv = server ?? _AuthServer();
      tester.view.physicalSize = const Size(800, 3200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(KampungDigitalApp(api: _api(srv), tokenStore: MemoryTokenStore('payload.sig')));
      await tester.pumpAndSettle();
      await tester.tap(_tab('Akun'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Data saya dan ganti sandi'));
      await tester.pumpAndSettle();
      return srv;
    }

    testWidgets('menampilkan data dari server dan menyimpan perubahan', (tester) async {
      final server = await openProfile(tester);
      expect(find.text('Blok A'), findsOneWidget);
      expect(find.textContaining('+62812'), findsOneWidget);

      await tester.enterText(find.widgetWithText(TextField, 'Blok / nama jalan'), 'Blok B');
      await tester.tap(find.byType(Switch));
      await tester.pump();
      await tester.tap(find.text('Simpan data'));
      await tester.pumpAndSettle();

      final body = jsonDecode(server.where('/api/v1/account', method: 'PUT').single.body) as Map<String, dynamic>;
      expect(body, {'address_block': 'Blok B', 'house_number': '12', 'rt': '01', 'rw': '02', 'show_in_directory': true});
      expect(find.text('Data Anda disimpan.'), findsOneWidget);
    });

    testWidgets('galat validasi dari server ditampilkan dan isian tetap', (tester) async {
      final server = await openProfile(tester, server: _AuthServer()..saveStatus = 400);
      await tester.enterText(find.widgetWithText(TextField, 'RT'), 'abc');
      await tester.tap(find.text('Simpan data'));
      await tester.pumpAndSettle();
      expect(find.text('RT harus berupa angka (maksimal 3 digit).'), findsOneWidget);
      expect(find.text('abc'), findsOneWidget);
      expect(server.where('/api/v1/account', method: 'PUT'), hasLength(1));
    });

    testWidgets('ganti sandi: terkirim ke server, isian dikosongkan; salah sandi lama menampilkan pesan', (tester) async {
      final server = await openProfile(tester, server: _AuthServer()..passwordStatus = 403);
      Future<void> fill() async {
        await tester.enterText(find.widgetWithText(TextField, 'Sandi saat ini'), 'lama-lama');
        await tester.enterText(find.widgetWithText(TextField, 'Sandi baru (minimal 8 karakter)'), 'baru-baru-1');
        await tester.enterText(find.widgetWithText(TextField, 'Ulangi sandi baru'), 'baru-baru-1');
        await tester.ensureVisible(find.widgetWithText(OutlinedButton, 'Ganti sandi'));
        await tester.tap(find.widgetWithText(OutlinedButton, 'Ganti sandi'));
        await tester.pumpAndSettle();
      }

      await fill();
      expect(find.text('Sandi saat ini salah.'), findsOneWidget);
      expect(find.text('lama-lama'), findsOneWidget); // isian tetap

      server.passwordStatus = 200;
      await tester.tap(find.widgetWithText(OutlinedButton, 'Ganti sandi'));
      await tester.pumpAndSettle();
      final body = jsonDecode(server.where('/api/v1/account/password', method: 'POST').last.body) as Map<String, dynamic>;
      expect(body, {'current_password': 'lama-lama', 'new_password': 'baru-baru-1', 'new_password_confirm': 'baru-baru-1'});
      expect(find.text('Sandi berhasil diganti.'), findsOneWidget);
      expect(find.text('lama-lama'), findsNothing); // dikosongkan setelah berhasil
    });
  });
}
