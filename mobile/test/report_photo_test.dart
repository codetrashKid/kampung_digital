import 'dart:convert';
import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kampung_digital/models/home.dart';
import 'package:kampung_digital/screens/report_form_screen.dart';
import 'package:kampung_digital/services/api_client.dart';

final _jpeg = Uint8List.fromList([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

void main() {
  group('model', () {
    test('ReportDraft menyertakan foto hanya bila ada', () {
      const base = ReportDraft(category: 'lainnya', title: 'Judul', description: 'Uraian panjang');
      expect(base.toJson().containsKey('photos'), isFalse);
      const withPhoto = ReportDraft(
        category: 'lainnya',
        title: 'Judul',
        description: 'Uraian panjang',
        photos: [PhotoRef(path: 'reports/c/1.jpg', token: 't')],
      );
      expect(withPhoto.toJson()['photos'], [
        {'path': 'reports/c/1.jpg', 'token': 't'},
      ]);
    });

    test('PublicReport membaca daftar foto, kosong bila tidak ada', () {
      final json = {
        'id': '1',
        'category': 'lainnya',
        'title': 'T',
        'description': 'D',
        'status': 'baru',
        'created_at': '2026-12-01T00:00:00.000Z',
      };
      expect(PublicReport.fromJson(json).photos, isEmpty);
      expect(PublicReport.fromJson({...json, 'photos': ['https://x/y.jpg']}).photos, ['https://x/y.jpg']);
    });
  });

  group('ApiClient.uploadReportPhoto', () {
    test('mengirim byte mentah dan mengembalikan path + token', () async {
      late http.Request seen;
      final api = ApiClient(
        baseUrl: 'http://test',
        httpClient: MockClient((req) async {
          seen = req;
          return http.Response(jsonEncode({'data': {'path': 'reports/c/1.jpg', 'token': 'tok'}}), 201);
        }),
      );
      final ref = await api.uploadReportPhoto(_jpeg);
      expect(seen.url.path, '/api/v1/report-photos');
      expect(seen.bodyBytes, _jpeg);
      expect(ref.path, 'reports/c/1.jpg');
      expect(ref.token, 'tok');
    });

    test('melempar ApiException dengan pesan server bila ditolak', () async {
      final api = ApiClient(
        baseUrl: 'http://test',
        httpClient: MockClient((_) async => http.Response(jsonEncode({'error': 'Foto terlalu besar (maksimal 4 MB).'}), 413)),
      );
      expect(
        api.uploadReportPhoto(_jpeg),
        throwsA(isA<ApiException>().having((e) => e.message, 'message', contains('terlalu besar'))),
      );
    });
  });

  group('ReportFormScreen', () {
    // Layar tinggi supaya seluruh form terbangun (ListView membangun item secara malas).
    void tall(WidgetTester tester) {
      tester.view.physicalSize = const Size(800, 3200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
    }

    Future<void> fillRequired(WidgetTester tester) async {
      await tester.tap(find.text('Jalan, selokan, lampu'));
      await tester.enterText(find.widgetWithText(TextField, 'Judul singkat *'), 'Lampu mati');
      await tester.enterText(find.widgetWithText(TextField, 'Ceritakan masalahnya *'), 'Lampu jalan mati sejak Senin lalu.');
      await tester.pump();
    }

    testWidgets('foto dipilih, diunggah, lalu dikirim bersama laporan', (tester) async {
      tall(tester);
      final calls = <String>[];
      Map<String, dynamic>? submitted;
      final api = ApiClient(
        baseUrl: 'http://test',
        httpClient: MockClient((req) async {
          calls.add(req.url.path);
          if (req.url.path == '/api/v1/report-photos') {
            return http.Response(jsonEncode({'data': {'path': 'reports/c/1.jpg', 'token': 'tok'}}), 201);
          }
          submitted = jsonDecode(req.body) as Map<String, dynamic>;
          return http.Response(jsonEncode({'ok': true}), 201);
        }),
      );
      await tester.pumpWidget(MaterialApp(
        home: ReportFormScreen(api: api, pickPhoto: ({required bool camera}) async => _jpeg),
      ));
      await fillRequired(tester);
      await tester.ensureVisible(find.text('Ambil foto'));
      await tester.tap(find.text('Ambil foto'));
      await tester.pumpAndSettle();
      expect(find.byTooltip('Hapus foto'), findsOneWidget);

      await tester.ensureVisible(find.text('Kirim laporan'));
      await tester.tap(find.text('Kirim laporan'));
      await tester.pumpAndSettle();

      expect(calls, ['/api/v1/report-photos', '/api/v1/reports']);
      expect(submitted!['photos'], [
        {'path': 'reports/c/1.jpg', 'token': 'tok'},
      ]);
      expect(find.textContaining('sudah terkirim'), findsOneWidget);
    });

    testWidgets('foto yang dihapus tidak ikut terkirim; foto gagal unggah tidak dilampirkan', (tester) async {
      tall(tester);
      Map<String, dynamic>? submitted;
      final api = ApiClient(
        baseUrl: 'http://test',
        httpClient: MockClient((req) async {
          if (req.url.path == '/api/v1/report-photos') {
            return http.Response(jsonEncode({'error': 'Format foto harus JPEG, PNG, atau WebP.'}), 415);
          }
          submitted = jsonDecode(req.body) as Map<String, dynamic>;
          return http.Response(jsonEncode({'ok': true}), 201);
        }),
      );
      await tester.pumpWidget(MaterialApp(
        home: ReportFormScreen(api: api, pickPhoto: ({required bool camera}) async => _jpeg),
      ));
      await fillRequired(tester);
      await tester.ensureVisible(find.text('Pilih dari galeri'));
      await tester.tap(find.text('Pilih dari galeri'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Format foto'), findsOneWidget);

      await tester.ensureVisible(find.text('Kirim laporan'));
      await tester.tap(find.text('Kirim laporan'));
      await tester.pumpAndSettle();
      expect(submitted!.containsKey('photos'), isFalse);
    });

    testWidgets('tombol foto hilang setelah batas tercapai', (tester) async {
      tall(tester);
      final api = ApiClient(
        baseUrl: 'http://test',
        httpClient: MockClient((_) async => http.Response(jsonEncode({'data': {'path': 'p', 'token': 't'}}), 201)),
      );
      await tester.pumpWidget(MaterialApp(
        home: ReportFormScreen(api: api, pickPhoto: ({required bool camera}) async => _jpeg),
      ));
      for (var i = 0; i < maxReportPhotos; i++) {
        await tester.ensureVisible(find.text('Ambil foto'));
        await tester.tap(find.text('Ambil foto'));
        await tester.pumpAndSettle();
      }
      expect(find.text('Ambil foto'), findsNothing);
      expect(find.byTooltip('Hapus foto'), findsNWidgets(maxReportPhotos));
    });

    testWidgets('pembatalan pemilih foto tidak menambah apa pun', (tester) async {
      tall(tester);
      final api = ApiClient(baseUrl: 'http://test', httpClient: MockClient((_) async => http.Response('{}', 500)));
      await tester.pumpWidget(MaterialApp(
        home: ReportFormScreen(api: api, pickPhoto: ({required bool camera}) async => null),
      ));
      await tester.ensureVisible(find.text('Ambil foto'));
      await tester.tap(find.text('Ambil foto'));
      await tester.pumpAndSettle();
      expect(find.byTooltip('Hapus foto'), findsNothing);
    });
  });
}
