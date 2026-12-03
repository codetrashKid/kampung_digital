import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../models/business.dart';
import '../models/chat.dart';
import '../models/emergency.dart';
import '../models/home.dart';
import '../models/session.dart';
import '../models/update_status.dart';

/// Kesalahan saat memanggil API, dengan pesan yang aman ditampilkan ke warga.
class ApiException implements Exception {
  const ApiException(this.message, {this.detail, this.statusCode});
  final String message;

  /// Kode HTTP dari server bila ada (mis. 401 = token/sandi ditolak).
  final int? statusCode;

  /// Keterangan teknis untuk membantu mencari penyebab (alamat server dan jenis kegagalan). Bukan rahasia.
  final String? detail;

  @override
  String toString() => message;
}

/// Klien API Kampung Digital (`/api/v1`). Logika bisnis ada di server.
class ApiClient {
  /// [baseUrl] boleh berakhiran `/` (mis. dari salinan URL Vercel); garis miring di ujung dibuang.
  ApiClient({required String baseUrl, http.Client? httpClient})
      : baseUrl = baseUrl.trim().replaceAll(RegExp(r'/+$'), ''),
        _http = httpClient ?? http.Client();

  final String baseUrl;
  final http.Client _http;

  /// Token sesi warga; bila terisi, dikirim sebagai `Authorization: Bearer` pada setiap permintaan.
  String? authToken;

  Map<String, String> _headers({bool json = false}) => {
        if (json) 'content-type': 'application/json; charset=utf-8',
        if (authToken != null) 'authorization': 'Bearer $authToken',
      };

  Future<List<Business>> listBusinesses({
    String? query,
    String? categorySlug,
    int limit = 24,
  }) async {
    final params = <String, String>{'limit': '$limit'};
    if (query != null && query.trim().isNotEmpty) params['q'] = query.trim();
    if (categorySlug != null && categorySlug.isNotEmpty) {
      params['kategori'] = categorySlug;
    }
    final uri = Uri.parse('$baseUrl/api/v1/businesses')
        .replace(queryParameters: params);

    final http.Response res;
    try {
      res = await _http.get(uri).timeout(const Duration(seconds: 15));
    } catch (e) {
      throw ApiException(
        'Tidak dapat terhubung ke server. Periksa koneksi internet.',
        detail: _describe(e),
      );
    }

    if (res.statusCode != 200) {
      throw ApiException(_errorMessage(res), detail: '$baseUrl (kode ${res.statusCode})');
    }
    try {
      final body =
          jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
      final data = body['data'] as List<dynamic>;
      return data
          .map((e) => Business.fromJson(e as Map<String, dynamic>))
          .toList();
    } catch (_) {
      throw const ApiException('Respons server tidak dapat dibaca.');
    }
  }

  /// Nomor darurat dan penting yang aktif.
  Future<List<EmergencyContact>> listEmergencyContacts() async {
    final body = await _getJson('/api/v1/emergency-contacts');
    try {
      return (body['contacts'] as List<dynamic>).map((e) => EmergencyContact.fromJson(e as Map<String, dynamic>)).toList();
    } catch (_) {
      throw const ApiException('Respons server tidak dapat dibaca.');
    }
  }

  /// Menanyakan server apakah ada versi aplikasi yang lebih baru untuk [platform] ('android' / 'ios').
  Future<UpdateStatus> checkAppVersion({required String platform, required int build}) async {
    final uri = Uri.parse('$baseUrl/api/v1/app-version')
        .replace(queryParameters: {'platform': platform, 'build': '$build'});

    final http.Response res;
    try {
      res = await _http.get(uri).timeout(const Duration(seconds: 6));
    } catch (e) {
      throw ApiException('Tidak dapat memeriksa pembaruan.', detail: _describe(e));
    }
    if (res.statusCode != 200) throw ApiException(_errorMessage(res));
    try {
      return UpdateStatus.fromJson(
          jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>);
    } catch (_) {
      throw const ApiException('Respons server tidak dapat dibaca.');
    }
  }

  /// GET JSON dengan penanganan error yang sama untuk semua endpoint.
  Future<Map<String, dynamic>> _getJson(
    String path, {
    Map<String, String>? query,
    Duration timeout = const Duration(seconds: 15),
  }) async {
    var uri = Uri.parse('$baseUrl$path');
    if (query != null && query.isNotEmpty) uri = uri.replace(queryParameters: query);

    final http.Response res;
    try {
      res = await _http.get(uri, headers: _headers()).timeout(timeout);
    } catch (e) {
      throw ApiException(
        'Tidak dapat terhubung ke server. Periksa koneksi internet.',
        detail: _describe(e),
      );
    }
    if (res.statusCode != 200) {
      throw ApiException(_errorMessage(res), detail: '$baseUrl (kode ${res.statusCode})', statusCode: res.statusCode);
    }
    try {
      return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    } catch (_) {
      throw const ApiException('Respons server tidak dapat dibaca.');
    }
  }

  T _parse<T>(Map<String, dynamic> json, T Function(Map<String, dynamic>) convert) {
    try {
      return convert(json);
    } catch (_) {
      throw const ApiException('Respons server tidak dapat dibaca.');
    }
  }

  /// Semua yang dibutuhkan beranda (pengumuman, agenda, laporan terbaru, kategori, usaha) dalam satu panggilan.
  Future<HomeData> getHome() async => _parse(await _getJson('/api/v1/home'), HomeData.fromJson);

  Future<List<Category>> listCategories() async => _parse(
        await _getJson('/api/v1/categories'),
        (j) => (j['data'] as List<dynamic>).map((e) => Category.fromJson(e as Map<String, dynamic>)).toList(),
      );

  /// Detail usaha beserta jam buka.
  Future<BusinessDetail> getBusiness(String slug) async => _parse(
        await _getJson('/api/v1/businesses/${Uri.encodeComponent(slug)}'),
        BusinessDetail.fromJson,
      );

  /// Laporan warga yang sudah disetujui pengurus (tanpa data pelapor).
  Future<ReportsResult> listReports({String? status, String? category}) async {
    final query = <String, String>{};
    if (status != null && status.isNotEmpty) query['status'] = status;
    if (category != null && category.isNotEmpty) query['jenis'] = category;
    return _parse(await _getJson('/api/v1/reports', query: query), ReportsResult.fromJson);
  }

  /// Mengunggah satu foto laporan (JPEG/PNG/WebP, maks 4 MB; sebaiknya sudah dikecilkan). Tanpa login.
  Future<PhotoRef> uploadReportPhoto(Uint8List bytes) async {
    final uri = Uri.parse('$baseUrl/api/v1/report-photos');
    final http.Response res;
    try {
      res = await _http
          .post(uri, headers: {'content-type': 'image/jpeg'}, body: bytes)
          .timeout(const Duration(seconds: 60));
    } catch (e) {
      throw ApiException(
        'Tidak dapat terhubung ke server. Periksa koneksi internet.',
        detail: _describe(e),
      );
    }
    if (res.statusCode != 201) {
      throw ApiException(_errorMessage(res), detail: '$baseUrl (kode ${res.statusCode})', statusCode: res.statusCode);
    }
    final data = (jsonDecode(res.body) as Map<String, dynamic>)['data'] as Map<String, dynamic>;
    return PhotoRef(path: data['path'] as String, token: data['token'] as String);
  }

  /// Mengirim laporan warga (tanpa login). Melempar [ApiException] bila ditolak server.
  Future<void> submitReport(ReportDraft draft) async {
    final uri = Uri.parse('$baseUrl/api/v1/reports');
    final http.Response res;
    try {
      res = await _http
          .post(
            uri,
            headers: {'content-type': 'application/json; charset=utf-8'},
            body: jsonEncode(draft.toJson()),
          )
          .timeout(const Duration(seconds: 15));
    } catch (e) {
      throw ApiException(
        'Tidak dapat terhubung ke server. Periksa koneksi internet.',
        detail: _describe(e),
      );
    }
    if (res.statusCode != 201 && res.statusCode != 200) {
      throw ApiException(_errorMessage(res), detail: '$baseUrl (kode ${res.statusCode})');
    }
  }

  /// Masuk dengan nomor HP + sandi (`POST /api/v1/auth/login`). Pesan galat dari server aman ditampilkan ke warga.
  Future<Session> login({required String phone, required String password}) async {
    final uri = Uri.parse('$baseUrl/api/v1/auth/login');
    final http.Response res;
    try {
      res = await _http
          .post(uri, headers: _headers(json: true), body: jsonEncode({'phone': phone, 'password': password}))
          .timeout(const Duration(seconds: 15));
    } catch (e) {
      throw ApiException(
        'Tidak dapat terhubung ke server. Periksa koneksi internet.',
        detail: _describe(e),
      );
    }
    if (res.statusCode != 200) {
      throw ApiException(_errorMessage(res), detail: '$baseUrl (kode ${res.statusCode})', statusCode: res.statusCode);
    }
    try {
      return Session.fromLogin(jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>);
    } catch (_) {
      throw const ApiException('Respons server tidak dapat dibaca.');
    }
  }

  /// Profil warga untuk [token] (`GET /api/v1/auth/me`); 401 berarti token tidak berlaku lagi.
  Future<Session> me(String token) async {
    final json = await _getJson('/api/v1/auth/me');
    return _parse(json, (j) => Session.fromMe(token, j));
  }

  /// Permintaan JSON selain GET (POST/DELETE) dengan penanganan error yang sama. Mengembalikan isi JSON (objek).
  Future<Map<String, dynamic>> _sendJson(
    String method,
    String path, {
    Object? body,
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final req = http.Request(method, Uri.parse('$baseUrl$path'))..headers.addAll(_headers(json: body != null));
    if (body != null) req.body = jsonEncode(body);

    final http.Response res;
    try {
      res = await http.Response.fromStream(await _http.send(req).timeout(timeout));
    } catch (e) {
      throw ApiException(
        'Tidak dapat terhubung ke server. Periksa koneksi internet.',
        detail: _describe(e),
      );
    }
    if (res.statusCode != 200 && res.statusCode != 201) {
      throw ApiException(_errorMessage(res), detail: '$baseUrl (kode ${res.statusCode})', statusCode: res.statusCode);
    }
    try {
      return jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    } catch (_) {
      throw const ApiException('Respons server tidak dapat dibaca.');
    }
  }

  // ---------- Notifikasi push (butuh login) ----------

  /// Daftarkan token perangkat agar menerima notifikasi (`platform`: android/ios).
  Future<void> registerDevice(String token, String platform) async {
    await _sendJson('POST', '/api/v1/devices', body: {'token': token, 'platform': platform});
  }

  /// Hentikan notifikasi ke perangkat ini (dipanggil saat keluar).
  Future<void> unregisterDevice(String token) async {
    await _sendJson('DELETE', '/api/v1/devices', body: {'token': token});
  }

  // ---------- Chat (butuh login) ----------

  Future<List<ChatChannel>> listChannels() async => _parse(
        await _getJson('/api/v1/chat/channels'),
        (j) => (j['data'] as List<dynamic>).map((e) => ChatChannel.fromJson(e as Map<String, dynamic>)).toList(),
      );

  /// Pesan satu kanal. Tanpa [after]/[before] = pesan terbaru; [after] untuk polling; [before] memuat yang lebih lama.
  Future<MessagesPage> listMessages(String channelId, {int? after, int? before, int limit = 50}) async {
    final query = <String, String>{'limit': '$limit'};
    if (after != null) query['after'] = '$after';
    if (before != null) query['before'] = '$before';
    return _parse(
      await _getJson('/api/v1/chat/channels/${Uri.encodeComponent(channelId)}/messages', query: query),
      MessagesPage.fromJson,
    );
  }

  Future<ChatMessage> sendMessage(String channelId, String body) async => _parse(
        await _sendJson('POST', '/api/v1/chat/channels/${Uri.encodeComponent(channelId)}/messages', body: {'body': body}),
        (j) => ChatMessage.fromJson(j['data'] as Map<String, dynamic>),
      );

  Future<void> markChannelRead(String channelId) async {
    await _sendJson('POST', '/api/v1/chat/channels/${Uri.encodeComponent(channelId)}/read');
  }

  Future<void> deleteMessage(String messageId) async {
    await _sendJson('DELETE', '/api/v1/chat/messages/${Uri.encodeComponent(messageId)}');
  }

  Future<void> reportMessage(String messageId) async {
    await _sendJson('POST', '/api/v1/chat/messages/${Uri.encodeComponent(messageId)}/report');
  }

  /// Membuat grup; mengembalikan id dan kode gabung (dibagikan pemilik ke tetangga).
  Future<({String id, String name, String joinCode})> createGroup(String name) async => _parse(
        await _sendJson('POST', '/api/v1/chat/groups', body: {'name': name}),
        (j) {
          final g = j['data'] as Map<String, dynamic>;
          return (id: g['id'] as String, name: g['name'] as String, joinCode: g['join_code'] as String);
        },
      );

  /// Bergabung ke grup lewat kode; mengembalikan id dan nama grup.
  Future<({String id, String name})> joinGroup(String code) async => _parse(
        await _sendJson('POST', '/api/v1/chat/groups/join', body: {'code': code}),
        (j) {
          final g = j['data'] as Map<String, dynamic>;
          return (id: g['id'] as String, name: g['name'] as String);
        },
      );

  /// Info grup: anggota, apakah pemanggil pemilik, dan kode gabung (hanya untuk pemilik).
  Future<GroupInfo> getGroupInfo(String channelId) async => _parse(
        await _getJson('/api/v1/chat/channels/${Uri.encodeComponent(channelId)}/info'),
        (j) => GroupInfo.fromJson(j['data'] as Map<String, dynamic>),
      );

  /// Pemilik membuat kode gabung baru (kode lama tidak berlaku lagi); mengembalikan kode baru.
  Future<String> regenerateJoinCode(String channelId) async => _parse(
        await _sendJson('POST', '/api/v1/chat/channels/${Uri.encodeComponent(channelId)}/join-code'),
        (j) => (j['data'] as Map<String, dynamic>)['join_code'] as String,
      );

  Future<void> leaveGroup(String channelId) async {
    await _sendJson('POST', '/api/v1/chat/channels/${Uri.encodeComponent(channelId)}/leave');
  }

  /// Pemilik mengeluarkan anggota lain.
  Future<void> removeGroupMember(String channelId, String userId) async {
    await _sendJson('DELETE', '/api/v1/chat/channels/${Uri.encodeComponent(channelId)}/members/${Uri.encodeComponent(userId)}');
  }

  /// Direktori warga (butuh login): hanya nama + blok warga yang setuju tampil. [query] kosong = semua (maks. 100).
  Future<List<DirectoryEntry>> listDirectory({String query = ''}) async => _parse(
        await _getJson('/api/v1/directory', query: query.isEmpty ? null : {'q': query}),
        (j) => (j['data'] as List<dynamic>).map((e) => DirectoryEntry.fromJson(e as Map<String, dynamic>)).toList(),
      );

  // ---------- Akun saya (butuh login) ----------

  Future<AccountProfile> getAccount() async => _parse(
        await _getJson('/api/v1/account'),
        (j) => AccountProfile.fromJson(j['data'] as Map<String, dynamic>),
      );

  /// Menyimpan data diri; mengembalikan profil terbaru dari server. Pesan galat validasi datang dari server.
  Future<AccountProfile> updateAccount({
    required String addressBlock,
    required String houseNumber,
    required String rt,
    required String rw,
    required bool showInDirectory,
  }) async =>
      _parse(
        await _sendJson('PUT', '/api/v1/account', body: {
          'address_block': addressBlock,
          'house_number': houseNumber,
          'rt': rt,
          'rw': rw,
          'show_in_directory': showInDirectory,
        }),
        (j) => AccountProfile.fromJson(j['data'] as Map<String, dynamic>),
      );

  Future<void> changePassword({required String current, required String next, required String confirm}) async {
    await _sendJson('POST', '/api/v1/account/password', body: {
      'current_password': current,
      'new_password': next,
      'new_password_confirm': confirm,
    });
  }

  /// Alamat server + jenis kegagalan, mis. "https://x.vercel.app: waktu habis".
  String _describe(Object e) {
    final what = e is TimeoutException
        ? 'waktu habis'
        : e.toString().replaceFirst('ClientException: ', '').replaceFirst('Exception: ', '');
    final text = what.length > 140 ? '${what.substring(0, 140)}…' : what;
    return '$baseUrl: $text';
  }

  String _errorMessage(http.Response res) {
    try {
      final body =
          jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
      final msg = body['error'];
      if (msg is String && msg.isNotEmpty) return msg;
    } catch (_) {}
    return 'Server bermasalah (kode ${res.statusCode}).';
  }

  void close() => _http.close();
}
