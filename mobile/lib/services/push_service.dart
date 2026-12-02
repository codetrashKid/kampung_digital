import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

import '../config.dart';

/// Tujuan yang dibuka saat warga mengetuk notifikasi. Dibentuk dari `data` pesan FCM yang dikirim server
/// (`type` = `announcement` atau `chat`; lihat src/lib/push-queries.ts).
class PushTarget {
  const PushTarget.announcement(this.id) : type = PushTargetType.announcement;
  const PushTarget.chat(this.id) : type = PushTargetType.chat;

  final PushTargetType type;

  /// Id pengumuman atau id kanal chat.
  final String id;

  /// Null bila data tidak dikenal atau tidak lengkap (notifikasi dari versi server lain): aplikasi hanya terbuka biasa.
  static PushTarget? fromData(Map<String, dynamic> data) {
    switch (data['type']) {
      case 'announcement':
        final id = data['id'];
        return id is String && id.isNotEmpty ? PushTarget.announcement(id) : null;
      case 'chat':
        final id = data['channel_id'];
        return id is String && id.isNotEmpty ? PushTarget.chat(id) : null;
    }
    return null;
  }
}

enum PushTargetType { announcement, chat }

/// Penghubung ke layanan notifikasi push perangkat. Dibuat sebagai antarmuka agar tes tidak butuh Firebase.
abstract class PushService {
  /// Meminta izin notifikasi (bila perlu) lalu mengembalikan token perangkat; null bila tidak tersedia/ditolak.
  Future<String?> obtainToken();

  /// Token baru saat Firebase memperbaruinya.
  Stream<String> get onTokenRefresh;

  /// Warga mengetuk notifikasi saat aplikasi berjalan di latar belakang.
  Stream<PushTarget> get onOpened;

  /// Warga mengetuk notifikasi yang membuka aplikasi dari keadaan tertutup; null bila aplikasi dibuka biasa.
  Future<PushTarget?> initialTarget();
}

/// Dipakai bila Firebase belum dikonfigurasi (build tanpa kunci Firebase): aplikasi tetap jalan tanpa notifikasi.
class NoPushService implements PushService {
  const NoPushService();

  @override
  Future<String?> obtainToken() async => null;

  @override
  Stream<String> get onTokenRefresh => const Stream.empty();

  @override
  Stream<PushTarget> get onOpened => const Stream.empty();

  @override
  Future<PushTarget?> initialTarget() async => null;
}

/// Firebase Cloud Messaging. Konfigurasi dari `--dart-define` (lihat config.dart), tanpa google-services.json.
class FirebasePushService implements PushService {
  FirebasePushService._();

  /// Mengembalikan layanan Firebase bila konfigurasi lengkap dan inisialisasi berhasil, selain itu [NoPushService].
  static Future<PushService> create() async {
    if (!firebaseConfigured) return const NoPushService();
    try {
      await Firebase.initializeApp(
        options: const FirebaseOptions(
          apiKey: firebaseApiKey,
          appId: firebaseAppId,
          messagingSenderId: firebaseSenderId,
          projectId: firebaseProjectId,
        ),
      );
      return FirebasePushService._();
    } catch (_) {
      return const NoPushService();
    }
  }

  @override
  Future<String?> obtainToken() async {
    try {
      final messaging = FirebaseMessaging.instance;
      final settings = await messaging.requestPermission();
      if (settings.authorizationStatus == AuthorizationStatus.denied) return null;
      return await messaging.getToken();
    } catch (_) {
      return null;
    }
  }

  @override
  Stream<String> get onTokenRefresh => FirebaseMessaging.instance.onTokenRefresh;

  @override
  Stream<PushTarget> get onOpened => FirebaseMessaging.onMessageOpenedApp
      .map((m) => PushTarget.fromData(m.data))
      .where((t) => t != null)
      .cast<PushTarget>();

  @override
  Future<PushTarget?> initialTarget() async {
    try {
      final m = await FirebaseMessaging.instance.getInitialMessage();
      return m == null ? null : PushTarget.fromData(m.data);
    } catch (_) {
      return null;
    }
  }
}
