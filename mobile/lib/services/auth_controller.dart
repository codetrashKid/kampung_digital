import 'dart:async';

import 'package:flutter/foundation.dart';

import '../models/session.dart';
import 'api_client.dart';
import 'push_service.dart';
import 'token_store.dart';

/// Status masuk/keluar warga. Token disimpan di [TokenStore]; server tetap pemegang keputusan akses.
class AuthController extends ChangeNotifier {
  AuthController({required this.api, required this.store, this.push = const NoPushService()}) {
    _tokenRefresh = push.onTokenRefresh.listen((t) {
      _pushToken = t;
      if (_session != null) unawaited(_registerPush());
    });
  }

  final ApiClient api;
  final TokenStore store;
  final PushService push;

  StreamSubscription<String>? _tokenRefresh;
  String? _pushToken;
  Session? _session;
  bool _restoring = true;

  Session? get session => _session;

  /// True selama aplikasi masih memeriksa token tersimpan saat dibuka.
  bool get restoring => _restoring;
  bool get isLoggedIn => _session != null;

  /// Dipanggil sekali saat aplikasi dibuka: memulihkan sesi dari token tersimpan bila masih berlaku.
  Future<void> restore() async {
    final token = await store.read();
    if (token != null && token.isNotEmpty) {
      api.authToken = token;
      try {
        _session = await api.me(token);
      } on ApiException catch (e) {
        api.authToken = null;
        // Token ditolak server (kedaluwarsa/akun ditangguhkan): buang. Gangguan jaringan: simpan, coba lagi nanti.
        if (e.statusCode == 401) await store.clear();
      }
    }
    _restoring = false;
    notifyListeners();
    if (_session != null) unawaited(_registerPush());
  }

  /// Mendaftarkan perangkat untuk notifikasi. Gagal diam-diam: notifikasi tidak boleh mengganggu masuk/pakai aplikasi.
  Future<void> _registerPush() async {
    try {
      final token = _pushToken ??= await push.obtainToken();
      if (token == null) return;
      await api.registerDevice(token, defaultTargetPlatform == TargetPlatform.iOS ? 'ios' : 'android');
    } catch (_) {}
  }

  /// Masuk dengan nomor HP + sandi. Melempar [ApiException] (pesan siap ditampilkan) bila gagal.
  Future<void> login(String phone, String password) async {
    final s = await api.login(phone: phone, password: password);
    await store.write(s.token);
    api.authToken = s.token;
    _session = s;
    notifyListeners();
    unawaited(_registerPush());
  }

  /// Keluar: token dibuang dari perangkat (token stateless, berlaku maksimal 7 hari di server).
  Future<void> logout() async {
    // Hentikan notifikasi ke perangkat ini selagi token sesi masih ada (gagal pun tidak menghalangi keluar).
    final pushToken = _pushToken;
    if (pushToken != null && api.authToken != null) {
      try {
        await api.unregisterDevice(pushToken);
      } catch (_) {}
    }
    api.authToken = null;
    _session = null;
    await store.clear();
    notifyListeners();
  }

  @override
  void dispose() {
    _tokenRefresh?.cancel();
    super.dispose();
  }
}
