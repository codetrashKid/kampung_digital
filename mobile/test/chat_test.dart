import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kampung_digital/main.dart';
import 'package:kampung_digital/models/chat.dart';
import 'package:kampung_digital/services/api_client.dart';
import 'package:kampung_digital/screens/login_screen.dart';
import 'package:kampung_digital/services/push_service.dart';
import 'package:kampung_digital/services/token_store.dart';
import 'package:kampung_digital/utils/format.dart';
import 'package:material_ui/material_ui.dart';

http.Response _json(Object body, int status) => http.Response.bytes(
      utf8.encode(jsonEncode(body)),
      status,
      headers: {'content-type': 'application/json; charset=utf-8'},
    );

Map<String, Object?> _msg(int seq, String name, String body, {String sender = 'u2'}) => {
      'id': 'm$seq',
      'seq': seq,
      'channel_id': 'ch1',
      'sender_id': sender,
      'sender_name': name,
      'body': body,
      'created_at': '2026-11-30T03:00:00.000Z',
    };

/// Server palsu chat. Mengatur jawaban dan mencatat semua permintaan.
class _ChatServer {
  _ChatServer({this.role = 'warga', this.groupOwner = true});

  final String role;

  /// Apakah pengguna pemilik grup "Ronda Malam" (ch3).
  final bool groupOwner;
  String joinCode = 'ABCD2345';
  int channelsStatus = 200;
  bool canWrite = true;
  bool muted = false;
  List<Map<String, Object?>> messages = [_msg(1, 'Sari', 'Selamat pagi semua'), _msg(2, 'Budi', 'Halo juga', sender: 'u1')];
  final requests = <http.Request>[];

  Future<http.Response> handle(http.Request req) async {
    requests.add(req);
    final path = req.url.path;
    if (path == '/api/v1/auth/me') {
      return _json({
        'user': {'id': 'u1', 'full_name': 'Budi', 'role': role},
        'community': {'name': 'Contoh Kampung'},
      }, 200);
    }
    if (path == '/api/v1/home') {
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
    if (path == '/api/v1/chat/channels') {
      if (channelsStatus != 200) return _json({'error': 'Silakan masuk terlebih dahulu'}, channelsStatus);
      return _json({
        'data': [
          {
            'id': 'ch1', 'kind': 'saluran', 'slug': 'obrolan', 'name': 'Obrolan Warga', 'staff_only_write': false,
            'unread': 3, 'last_message_at': '2026-11-30T03:00:00.000Z', 'last_message_preview': 'Halo juga',
          },
          {
            'id': 'ch2', 'kind': 'saluran', 'slug': 'pengumuman', 'name': 'Pengumuman RT', 'staff_only_write': true,
            'unread': 0, 'last_message_at': null, 'last_message_preview': null,
          },
          {
            'id': 'ch3', 'kind': 'grup', 'slug': null, 'name': 'Ronda Malam', 'staff_only_write': false,
            'unread': 0, 'last_message_at': null, 'last_message_preview': null,
          },
        ],
      }, 200);
    }
    if (path == '/api/v1/chat/channels/ch1/messages') {
      if (req.method == 'POST') {
        final body = jsonDecode(req.body) as Map<String, dynamic>;
        final m = _msg(messages.length + 1, 'Budi', body['body'] as String, sender: 'u1');
        messages = [...messages, m];
        return _json({'data': m}, 201);
      }
      final after = int.tryParse(req.url.queryParameters['after'] ?? '');
      final data = after == null ? messages : messages.where((m) => (m['seq'] as int) > after).toList();
      return _json({'data': data, 'can_write': canWrite && !muted, 'muted': muted}, 200);
    }
    if (path == '/api/v1/chat/channels/ch2/messages') {
      return _json({'data': [], 'can_write': false, 'muted': false}, 200);
    }
    if (path == '/api/v1/chat/channels/ch1/read') return _json({'ok': true}, 200);
    if (path.startsWith('/api/v1/chat/messages/')) return _json({'ok': true}, path.endsWith('/report') ? 201 : 200);
    if (path == '/api/v1/chat/groups/join') {
      final code = (jsonDecode(req.body) as Map<String, dynamic>)['code'];
      return code == 'ABCD2345'
          ? _json({'data': {'id': 'ch3', 'name': 'Ronda Malam'}}, 200)
          : _json({'error': 'Kode grup tidak valid atau grup sudah tidak ada.'}, 404);
    }
    if (path == '/api/v1/chat/groups') {
      return _json({'data': {'id': 'ch9', 'name': 'Arisan', 'join_code': 'KODE9876'}}, 201);
    }
    if (path == '/api/v1/chat/channels/ch3/messages') {
      return _json({'data': [], 'can_write': true, 'muted': false}, 200);
    }
    if (path == '/api/v1/chat/channels/ch3/read') return _json({'ok': true}, 200);
    if (path == '/api/v1/chat/channels/ch3/info') {
      return _json({
        'data': {
          'id': 'ch3',
          'name': 'Ronda Malam',
          'is_owner': groupOwner,
          'join_code': groupOwner ? joinCode : null,
          'members': [
            {'user_id': 'u1', 'name': 'Budi', 'is_owner': groupOwner},
            {'user_id': 'u2', 'name': 'Sari', 'is_owner': !groupOwner},
          ],
        },
      }, 200);
    }
    if (path == '/api/v1/chat/channels/ch3/join-code') {
      joinCode = 'BARU5678';
      return _json({'data': {'join_code': joinCode}}, 200);
    }
    if (path == '/api/v1/chat/channels/ch3/leave') return _json({'ok': true}, 200);
    if (path == '/api/v1/chat/channels/ch3/members/u2') {
      return groupOwner ? _json({'ok': true}, 200) : _json({'error': 'Anda tidak berhak mengeluarkan anggota ini.'}, 403);
    }
    if (path == '/api/v1/directory') {
      final q = (req.url.queryParameters['q'] ?? '').toLowerCase();
      final all = [
        {'user_id': 'u2', 'full_name': 'Sari', 'address_block': 'Blok A'},
        {'user_id': 'u3', 'full_name': 'Joko', 'address_block': null},
      ];
      return _json({'data': all.where((e) => q.isEmpty || (e['full_name'] as String).toLowerCase().contains(q)).toList(), 'limit': 100}, 200);
    }
    return http.Response('tidak ada', 404);
  }

  List<http.Request> where(String path, {String? method}) =>
      requests.where((r) => r.url.path == path && (method == null || r.method == method)).toList();
}

Finder _tab(String label) => find.descendant(of: find.byType(NavigationBar), matching: find.text(label));

Future<void> _openChatTab(WidgetTester tester, _ChatServer server, {String? token = 'payload.sig'}) async {
  tester.view.physicalSize = const Size(800, 3200);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(KampungDigitalApp(
    api: ApiClient(baseUrl: 'http://test', httpClient: MockClient(server.handle)),
    tokenStore: MemoryTokenStore(token),
  ));
  await tester.pumpAndSettle();
  await tester.tap(_tab('Chat'));
  await tester.pumpAndSettle();
}

/// Layanan push palsu: tes memicu ketukan notifikasi lewat [tap] atau mengisi [initial] (buka dari keadaan tertutup).
class _TapPush implements PushService {
  _TapPush({this.initial});
  PushTarget? initial;
  final _taps = StreamController<PushTarget>.broadcast();

  void tap(PushTarget t) => _taps.add(t);

  @override
  Future<String?> obtainToken() async => null;

  @override
  Stream<String> get onTokenRefresh => const Stream.empty();

  @override
  Stream<PushTarget> get onOpened => _taps.stream;

  @override
  Future<PushTarget?> initialTarget() async => initial;
}

Future<void> _pumpWithPush(WidgetTester tester, _ChatServer server, _TapPush push, {String? token = 'payload.sig'}) async {
  tester.view.physicalSize = const Size(800, 3200);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(KampungDigitalApp(
    api: ApiClient(baseUrl: 'http://test', httpClient: MockClient(server.handle)),
    tokenStore: MemoryTokenStore(token),
    push: push,
  ));
  await tester.pumpAndSettle();
}

/// Mengosongkan layar agar timer polling berhenti sebelum tes berakhir.
Future<void> _teardown(WidgetTester tester) async {
  await tester.pumpWidget(const SizedBox());
}

void main() {
  group('model dan format', () {
    test('ChatChannel dan ChatMessage membaca JSON server', () {
      final c = ChatChannel.fromJson({
        'id': 'a', 'kind': 'grup', 'name': 'G', 'staff_only_write': false, 'unread': 2,
        'last_message_at': '2026-11-30T03:00:00.000Z', 'last_message_preview': 'hai',
      });
      expect(c.isGroup, isTrue);
      expect(c.unread, 2);
      final m = ChatMessage.fromJson({
        'id': 'x', 'seq': 7, 'sender_id': null, 'sender_name': null, 'body': 'isi', 'created_at': '2026-11-30T03:00:00.000Z',
      });
      expect(m.seq, 7);
      expect(m.senderName, 'Warga');
    });

    test('formatChatTime: jam bila hari ini (WIB), tanggal bila bukan', () {
      final now = DateTime.utc(2026, 11, 30, 5, 0); // 12.00 WIB
      expect(formatChatTime(DateTime.utc(2026, 11, 30, 0, 5), now: now), '07.05');
      expect(formatChatTime(DateTime.utc(2026, 11, 29, 10, 0), now: now), '29 Nov');
      // 30 Nov 23.30 UTC = 1 Des 06.30 WIB
      expect(formatChatTime(DateTime.utc(2026, 11, 30, 23, 30), now: DateTime.utc(2026, 12, 1, 1, 0)), '06.30');
    });
  });

  testWidgets('tab Chat tanpa login: ajakan masuk yang membuka tab Akun', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server, token: null);
    expect(find.text('Masuk dulu untuk memakai chat warga.'), findsOneWidget);
    expect(server.where('/api/v1/chat/channels'), isEmpty);

    await tester.tap(find.text('Masuk'));
    await tester.pumpAndSettle();
    expect(find.text('Masuk Warga'), findsOneWidget);
    await _teardown(tester);
  });

  testWidgets('daftar percakapan: saluran, grup, dan jumlah belum dibaca; permintaan membawa token', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);
    expect(find.text('Obrolan Warga'), findsOneWidget);
    expect(find.text('Pengumuman RT'), findsOneWidget);
    expect(find.text('Ronda Malam'), findsOneWidget);
    expect(find.text('3'), findsOneWidget);
    expect(find.text('Pengumuman dari pengurus'), findsOneWidget);
    expect(server.where('/api/v1/chat/channels').single.headers['authorization'], 'Bearer payload.sig');
    await _teardown(tester);
  });

  testWidgets('sesi ditolak server (401) saat memuat daftar: kembali ke form masuk', (tester) async {
    final server = _ChatServer()..channelsStatus = 401;
    await _openChatTab(tester, server);
    expect(find.text('Masuk dulu untuk memakai chat warga.'), findsOneWidget);
    await _teardown(tester);
  });

  testWidgets('ruang obrolan: tampil pesan, kirim pesan, dan polling menambah pesan baru', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);
    await tester.tap(find.text('Obrolan Warga'));
    await tester.pumpAndSettle();

    expect(find.text('Selamat pagi semua'), findsOneWidget);
    expect(find.text('Halo juga'), findsOneWidget);
    expect(find.text('Sari'), findsOneWidget); // nama pengirim lain tampil; pesan sendiri tanpa nama
    expect(server.where('/api/v1/chat/channels/ch1/read', method: 'POST'), isNotEmpty);

    await tester.enterText(find.byType(TextField), '  Siap, terima kasih  ');
    await tester.tap(find.byTooltip('Kirim'));
    await tester.pumpAndSettle();
    final post = server.where('/api/v1/chat/channels/ch1/messages', method: 'POST').single;
    expect(jsonDecode(post.body), {'body': 'Siap, terima kasih'});
    expect(find.text('Siap, terima kasih'), findsOneWidget);

    // Pesan baru dari warga lain muncul lewat polling (after = seq terakhir).
    server.messages = [...server.messages, _msg(4, 'Rina', 'Ada yang lihat kucing?')];
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
    expect(find.text('Ada yang lihat kucing?'), findsOneWidget);
    final polls = server.where('/api/v1/chat/channels/ch1/messages', method: 'GET').where((r) => r.url.queryParameters.containsKey('after'));
    expect(polls, isNotEmpty);
    expect(polls.first.url.queryParameters['after'], '3');
    await _teardown(tester);
  });

  testWidgets('saluran khusus pengurus: warga tidak melihat kotak tulis', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);
    await tester.tap(find.text('Pengumuman RT'));
    await tester.pumpAndSettle();
    expect(find.byType(TextField), findsNothing);
    expect(find.text('Saluran ini hanya dapat ditulis oleh pengurus.'), findsOneWidget);
    await _teardown(tester);
  });

  testWidgets('warga yang dibisukan: kotak tulis diganti keterangan', (tester) async {
    final server = _ChatServer()..muted = true;
    await _openChatTab(tester, server);
    await tester.tap(find.text('Obrolan Warga'));
    await tester.pumpAndSettle();
    expect(find.byType(TextField), findsNothing);
    expect(find.text('Anda sedang dibisukan oleh pengurus dan belum bisa mengirim pesan.'), findsOneWidget);
    await _teardown(tester);
  });

  testWidgets('tekan lama: pesan sendiri bisa dihapus, pesan orang lain hanya bisa dilaporkan', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);
    await tester.tap(find.text('Obrolan Warga'));
    await tester.pumpAndSettle();

    // Pesan orang lain (Sari): hanya Laporkan.
    await tester.longPress(find.text('Selamat pagi semua'));
    await tester.pumpAndSettle();
    expect(find.text('Hapus pesan'), findsNothing);
    await tester.tap(find.text('Laporkan ke pengurus'));
    await tester.pumpAndSettle();
    expect(server.where('/api/v1/chat/messages/m1/report', method: 'POST'), hasLength(1));
    expect(find.text('Laporan terkirim ke pengurus. Terima kasih.'), findsOneWidget);

    // Pesan sendiri: Hapus saja.
    await tester.longPress(find.text('Halo juga'));
    await tester.pumpAndSettle();
    expect(find.text('Laporkan ke pengurus'), findsNothing);
    await tester.tap(find.text('Hapus pesan'));
    await tester.pumpAndSettle();
    expect(server.where('/api/v1/chat/messages/m2', method: 'DELETE'), hasLength(1));
    expect(find.text('Halo juga'), findsNothing);
    await _teardown(tester);
  });

  testWidgets('pengurus bisa menghapus pesan siapa pun', (tester) async {
    final server = _ChatServer(role: 'pengurus');
    await _openChatTab(tester, server);
    await tester.tap(find.text('Obrolan Warga'));
    await tester.pumpAndSettle();
    await tester.longPress(find.text('Selamat pagi semua'));
    await tester.pumpAndSettle();
    expect(find.text('Hapus pesan'), findsOneWidget);
    await _teardown(tester);
  });

  testWidgets('gabung grup: kode salah menampilkan pesan server, kode benar berhasil', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);

    await tester.tap(find.byTooltip('Gabung grup'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'SALAH123');
    await tester.tap(find.text('Gabung'));
    await tester.pumpAndSettle();
    expect(find.text('Kode grup tidak valid atau grup sudah tidak ada.'), findsOneWidget);

    await tester.tap(find.byTooltip('Gabung grup'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'ABCD2345');
    await tester.tap(find.text('Gabung'));
    await tester.pumpAndSettle();
    expect(find.text('Bergabung ke grup Ronda Malam.'), findsOneWidget);
    await _teardown(tester);
  });

  testWidgets('buat grup: menampilkan kode gabung untuk dibagikan', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);
    await tester.tap(find.byTooltip('Buat grup'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Arisan');
    await tester.tap(find.text('Buat'));
    await tester.pumpAndSettle();
    expect(jsonDecode(server.where('/api/v1/chat/groups', method: 'POST').single.body), {'name': 'Arisan'});
    expect(find.text('KODE9876'), findsOneWidget);
    await _teardown(tester);
  });

  testWidgets('direktori warga: tampil nama + blok, cari, dan tidak ada nomor HP', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);
    await tester.tap(find.byTooltip('Direktori warga'));
    await tester.pumpAndSettle();
    expect(find.text('Sari'), findsOneWidget);
    expect(find.text('Blok A'), findsOneWidget);
    expect(find.text('Blok belum diisi'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'jok');
    await tester.tap(find.byTooltip('Cari'));
    await tester.pumpAndSettle();
    expect(server.where('/api/v1/directory').last.url.queryParameters['q'], 'jok');
    expect(find.text('Sari'), findsNothing);
    expect(find.text('Joko'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'zzz');
    await tester.tap(find.byTooltip('Cari'));
    await tester.pumpAndSettle();
    expect(find.text('Tidak ada warga yang cocok.'), findsOneWidget);
    await _teardown(tester);
  });

  Future<void> openGroupInfo(WidgetTester tester) async {
    await tester.tap(find.text('Ronda Malam'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Info grup'));
    await tester.pumpAndSettle();
  }

  testWidgets('saluran lingkungan tidak punya tombol info grup', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);
    await tester.tap(find.text('Obrolan Warga'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Info grup'), findsNothing);
    await _teardown(tester);
  });

  testWidgets('info grup (pemilik): kode, anggota, kode baru, dan keluarkan anggota', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);
    await openGroupInfo(tester);
    expect(find.text('ABCD2345'), findsOneWidget);
    expect(find.text('Budi (Anda)'), findsOneWidget);
    expect(find.text('Anggota (2)'), findsOneWidget);

    await tester.tap(find.text('Buat kode baru'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Buat kode'));
    await tester.pumpAndSettle();
    expect(server.where('/api/v1/chat/channels/ch3/join-code', method: 'POST'), hasLength(1));
    expect(find.text('BARU5678'), findsOneWidget);

    await tester.tap(find.byTooltip('Keluarkan Sari'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Keluarkan'));
    await tester.pumpAndSettle();
    expect(server.where('/api/v1/chat/channels/ch3/members/u2', method: 'DELETE'), hasLength(1));
    await _teardown(tester);
  });

  testWidgets('info grup (bukan pemilik): tanpa kode dan tanpa tombol keluarkan', (tester) async {
    final server = _ChatServer(groupOwner: false);
    await _openChatTab(tester, server);
    await openGroupInfo(tester);
    expect(find.text('Kode gabung'), findsNothing);
    expect(find.text('Buat kode baru'), findsNothing);
    expect(find.byTooltip('Keluarkan Sari'), findsNothing);
    expect(find.text('Pemilik grup'), findsOneWidget);
    await _teardown(tester);
  });

  testWidgets('keluar dari grup: setelah konfirmasi kembali ke daftar percakapan', (tester) async {
    final server = _ChatServer();
    await _openChatTab(tester, server);
    await openGroupInfo(tester);
    await tester.tap(find.text('Keluar dari grup'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Keluar'));
    await tester.pumpAndSettle();
    expect(server.where('/api/v1/chat/channels/ch3/leave', method: 'POST'), hasLength(1));
    expect(find.text('Chat Warga'), findsOneWidget); // kembali ke daftar
    await _teardown(tester);
  });
  group('ketuk notifikasi', () {
    test('PushTarget.fromData: membaca data dari server, menolak yang tidak lengkap atau tidak dikenal', () {
      final chat = PushTarget.fromData({'type': 'chat', 'channel_id': 'ch3'});
      expect(chat?.type, PushTargetType.chat);
      expect(chat?.id, 'ch3');
      final ann = PushTarget.fromData({'type': 'announcement', 'id': 'a1'});
      expect(ann?.type, PushTargetType.announcement);
      expect(ann?.id, 'a1');
      expect(PushTarget.fromData({'type': 'chat'}), isNull);
      expect(PushTarget.fromData({'type': 'chat', 'channel_id': ''}), isNull);
      expect(PushTarget.fromData({'type': 'announcement', 'id': 5}), isNull);
      expect(PushTarget.fromData({'type': 'lain', 'id': 'x'}), isNull);
      expect(PushTarget.fromData({}), isNull);
    });

    testWidgets('notifikasi chat diketuk (aplikasi di latar): langsung membuka ruang obrolan grup itu', (tester) async {
      final push = _TapPush();
      await _pumpWithPush(tester, _ChatServer(), push);
      expect(find.text('Ronda Malam'), findsNothing); // masih di Beranda
      push.tap(const PushTarget.chat('ch3'));
      await tester.pumpAndSettle();
      expect(find.descendant(of: find.byType(AppBar), matching: find.text('Ronda Malam')), findsOneWidget);
      await _teardown(tester);
    });

    testWidgets('aplikasi dibuka dari keadaan tertutup lewat notifikasi chat: ruang obrolan terbuka', (tester) async {
      final push = _TapPush(initial: const PushTarget.chat('ch3'));
      await _pumpWithPush(tester, _ChatServer(), push);
      expect(find.descendant(of: find.byType(AppBar), matching: find.text('Ronda Malam')), findsOneWidget);
      await _teardown(tester);
    });

    testWidgets('ketukan saat ruang obrolan lain terbuka: berpindah ke ruang yang dimaksud', (tester) async {
      final push = _TapPush();
      final server = _ChatServer();
      await _pumpWithPush(tester, server, push);
      push.tap(const PushTarget.chat('ch1'));
      await tester.pumpAndSettle();
      expect(find.descendant(of: find.byType(AppBar), matching: find.text('Obrolan Warga')), findsOneWidget);
      push.tap(const PushTarget.chat('ch3'));
      await tester.pumpAndSettle();
      expect(find.descendant(of: find.byType(AppBar), matching: find.text('Ronda Malam')), findsOneWidget);
      expect(find.descendant(of: find.byType(AppBar), matching: find.text('Obrolan Warga')), findsNothing);
      await _teardown(tester);
    });

    testWidgets('belum masuk: notifikasi chat membawa ke tab Akun (layar masuk), tanpa memanggil API chat', (tester) async {
      final push = _TapPush();
      final server = _ChatServer();
      await _pumpWithPush(tester, server, push, token: null);
      push.tap(const PushTarget.chat('ch3'));
      await tester.pumpAndSettle();
      expect(find.byType(LoginScreen), findsOneWidget);
      expect(server.where('/api/v1/chat/channels'), isEmpty);
      await _teardown(tester);
    });

    testWidgets('kanal tidak ditemukan: tetap di daftar chat tanpa galat', (tester) async {
      final push = _TapPush();
      await _pumpWithPush(tester, _ChatServer(), push);
      push.tap(const PushTarget.chat('tidak-ada'));
      await tester.pumpAndSettle();
      expect(find.text('Chat Warga'), findsOneWidget);
      await _teardown(tester);
    });

    testWidgets('gagal memuat daftar kanal: tetap di tab Chat tanpa galat', (tester) async {
      final push = _TapPush();
      final server = _ChatServer();
      await _pumpWithPush(tester, server, push);
      server.channelsStatus = 500;
      push.tap(const PushTarget.chat('ch3'));
      await tester.pumpAndSettle();
      expect(find.text('Chat Warga'), findsOneWidget);
      expect(tester.takeException(), isNull);
      await _teardown(tester);
    });

    testWidgets('notifikasi pengumuman diketuk: kembali ke Beranda dan memuat ulang', (tester) async {
      final push = _TapPush();
      final server = _ChatServer();
      await _pumpWithPush(tester, server, push);
      await tester.tap(_tab('Chat'));
      await tester.pumpAndSettle();
      final before = server.where('/api/v1/home').length;
      push.tap(const PushTarget.announcement('a1'));
      await tester.pumpAndSettle();
      expect(server.where('/api/v1/home').length, before + 1);
      expect(find.text('Chat Warga'), findsNothing);
      await _teardown(tester);
    });
  });
}
