import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../models/emergency.dart';
import 'api_client.dart';

/// Tempat menyimpan salinan nomor darurat di perangkat.
abstract class ContactStore {
  Future<String?> read();
  Future<void> write(String value);
}

/// Memakai penyimpanan yang sudah ada di aplikasi (tanpa dependensi baru), walau datanya publik.
class DeviceContactStore implements ContactStore {
  DeviceContactStore([FlutterSecureStorage? storage]) : _storage = storage ?? const FlutterSecureStorage();

  static const _key = 'kd_emergency_contacts';
  final FlutterSecureStorage _storage;

  @override
  Future<String?> read() => _storage.read(key: _key);

  @override
  Future<void> write(String value) => _storage.write(key: _key, value: value);
}

/// Penyimpanan di memori (untuk tes).
class MemoryContactStore implements ContactStore {
  MemoryContactStore([this.value]);
  String? value;

  @override
  Future<String?> read() async => value;

  @override
  Future<void> write(String v) async => value = v;
}

class SavedContacts {
  const SavedContacts(this.contacts, this.savedAt);
  final List<EmergencyContact> contacts;
  final DateTime savedAt;
}

/// Mengambil nomor dari server dan menyimpan salinannya agar tetap bisa dibuka tanpa internet.
class EmergencyRepository {
  EmergencyRepository({required this.api, required this.store});

  final ApiClient api;
  final ContactStore store;

  /// Salinan tersimpan; null bila belum ada atau rusak.
  Future<SavedContacts?> saved() async {
    try {
      final raw = await store.read();
      if (raw == null) return null;
      final j = jsonDecode(raw) as Map<String, dynamic>;
      final list = (j['contacts'] as List<dynamic>).map((e) => EmergencyContact.fromJson(e as Map<String, dynamic>)).toList();
      return SavedContacts(list, DateTime.parse(j['saved_at'] as String));
    } catch (_) {
      return null;
    }
  }

  /// Daftar terbaru dari server (melempar [ApiException] bila gagal). Daftar kosong ikut disimpan,
  /// agar nomor yang sudah dihapus pengurus tidak tertinggal di perangkat.
  Future<SavedContacts> refresh() async {
    final contacts = await api.listEmergencyContacts();
    final result = SavedContacts(contacts, DateTime.now());
    try {
      await store.write(jsonEncode({
        'saved_at': result.savedAt.toUtc().toIso8601String(),
        'contacts': [for (final c in contacts) c.toJson()],
      }));
    } catch (_) {
      // Gagal menyimpan tidak boleh menghalangi warga melihat nomor yang baru diambil.
    }
    return result;
  }

  /// Mengisi salinan diam-diam saat aplikasi dibuka.
  Future<void> prefetch() async {
    try {
      await refresh();
    } catch (_) {}
  }
}
