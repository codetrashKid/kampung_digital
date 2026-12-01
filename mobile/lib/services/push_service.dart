import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

import '../config.dart';

/// Penghubung ke layanan notifikasi push perangkat. Dibuat sebagai antarmuka agar tes tidak butuh Firebase.
abstract class PushService {
  /// Meminta izin notifikasi (bila perlu) lalu mengembalikan token perangkat; null bila tidak tersedia/ditolak.
  Future<String?> obtainToken();

  /// Token baru saat Firebase memperbaruinya.
  Stream<String> get onTokenRefresh;
}

/// Dipakai bila Firebase belum dikonfigurasi (build tanpa kunci Firebase): aplikasi tetap jalan tanpa notifikasi.
class NoPushService implements PushService {
  const NoPushService();

  @override
  Future<String?> obtainToken() async => null;

  @override
  Stream<String> get onTokenRefresh => const Stream.empty();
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
}
