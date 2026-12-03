import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kampung_digital/main.dart';
import 'package:kampung_digital/models/emergency.dart';
import 'package:kampung_digital/screens/emergency_screen.dart';
import 'package:kampung_digital/services/api_client.dart';
import 'package:kampung_digital/services/emergency_repository.dart';
import 'package:kampung_digital/services/token_store.dart';
import 'package:material_ui/material_ui.dart';

const _contacts = [
  {'id': '2', 'name': 'Sekretariat RT', 'category': 'pengurus', 'phone': '080000000002', 'has_whatsapp': true, 'note': null},
  {'id': '1', 'name': 'Pos satpam', 'category': 'darurat', 'phone': '112', 'has_whatsapp': false, 'note': 'Jaga 24 jam'},
];

ApiClient _api({required bool online, Object contacts = _contacts}) => ApiClient(
      baseUrl: 'http://test',
      httpClient: MockClient((req) async {
        if (!online) throw http.ClientException('offline');
        if (req.url.path != '/api/v1/emergency-contacts') return http.Response('tidak ada', 404);
        return http.Response.bytes(utf8.encode(jsonEncode({'contacts': contacts})), 200);
      }),
    );

Future<void> _pump(WidgetTester tester, ApiClient api, ContactStore store) async {
  tester.view.physicalSize = const Size(800, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(home: EmergencyScreen(repository: EmergencyRepository(api: api, store: store))));
  await tester.pumpAndSettle();
}

void main() {
  test('WhatsApp hanya untuk nomor ponsel yang ditandai', () {
    EmergencyContact c(String phone, {bool wa = true}) =>
        EmergencyContact(id: 'x', name: 'x', category: 'lainnya', phone: phone, hasWhatsapp: wa);
    expect(c('080000000002').whatsapp.toString(), 'https://wa.me/6280000000002');
    expect(c('112').whatsapp, isNull);
    expect(c('080000000002', wa: false).whatsapp, isNull);
    expect(c('112').dial.toString(), 'tel:112');
  });

  test('kategori diurutkan dan yang tidak dikenal masuk Lainnya', () {
    EmergencyContact c(String category) => EmergencyContact(id: category, name: 'x', category: category, phone: '112');
    final groups = groupContacts([c('baru'), c('pengurus'), c('darurat')]);
    expect(groups.keys, ['darurat', 'pengurus', 'lainnya']);
  });

  testWidgets('daftar dari server tampil dan disimpan', (tester) async {
    final store = MemoryContactStore();
    await _pump(tester, _api(online: true), store);
    expect(find.text('Pos satpam'), findsOneWidget);
    expect(find.text('Telepon'), findsNWidgets(2));
    expect(find.text('WhatsApp'), findsOneWidget);
    expect(store.value, contains('Sekretariat RT'));
  });

  testWidgets('tanpa internet menampilkan salinan tersimpan', (tester) async {
    final store = MemoryContactStore();
    await EmergencyRepository(api: _api(online: true), store: store).refresh();
    await _pump(tester, _api(online: false), store);
    expect(find.text('Pos satpam'), findsOneWidget);
    expect(find.textContaining('Menampilkan nomor yang disimpan'), findsOneWidget);
  });

  testWidgets('tanpa internet dan tanpa salinan menampilkan coba lagi', (tester) async {
    await _pump(tester, _api(online: false), MemoryContactStore('rusak'));
    expect(find.text('Coba lagi'), findsOneWidget);
  });

  testWidgets('daftar kosong dari server menggantikan salinan lama', (tester) async {
    final store = MemoryContactStore();
    await EmergencyRepository(api: _api(online: true), store: store).refresh();
    await _pump(tester, _api(online: true, contacts: const []), store);
    expect(find.text('Pos satpam'), findsNothing);
    expect(store.value, isNot(contains('Pos satpam')));
  });

  testWidgets('bisa dibuka dari Beranda meskipun Beranda gagal dimuat', (tester) async {
    final store = MemoryContactStore();
    await EmergencyRepository(api: _api(online: true), store: store).refresh();
    await tester.pumpWidget(KampungDigitalApp(api: _api(online: false), tokenStore: MemoryTokenStore(), contactStore: store));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Nomor darurat dan penting'));
    await tester.pumpAndSettle();
    expect(find.text('Pos satpam'), findsOneWidget);
  });
}
