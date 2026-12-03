/// Nomor darurat dan penting dari `GET /api/v1/emergency-contacts`.
class EmergencyContact {
  const EmergencyContact({
    required this.id,
    required this.name,
    required this.category,
    required this.phone,
    this.hasWhatsapp = false,
    this.note,
  });

  final String id;
  final String name;
  final String category;
  final String phone;
  final bool hasWhatsapp;
  final String? note;

  factory EmergencyContact.fromJson(Map<String, dynamic> j) => EmergencyContact(
        id: j['id'] as String,
        name: j['name'] as String,
        category: j['category'] as String,
        phone: j['phone'] as String,
        hasWhatsapp: j['has_whatsapp'] as bool? ?? false,
        note: j['note'] as String?,
      );

  Map<String, Object?> toJson() =>
      {'id': id, 'name': name, 'category': category, 'phone': phone, 'has_whatsapp': hasWhatsapp, 'note': note};

  /// Tautan WhatsApp hanya untuk nomor ponsel (08...) atau berkode negara, sama seperti web.
  Uri? get whatsapp {
    if (!hasWhatsapp) return null;
    final digits = phone.startsWith('08')
        ? '62${phone.substring(1)}'
        : phone.startsWith('+')
            ? phone.substring(1)
            : phone.startsWith('628')
                ? phone
                : '';
    return digits.length >= 10 ? Uri.https('wa.me', '/$digits') : null;
  }

  Uri get dial => Uri(scheme: 'tel', path: phone);
}

/// Kategori sesuai urutan tampil (sama dengan web).
const contactCategories = {
  'darurat': 'Darurat',
  'keamanan': 'Keamanan',
  'kesehatan': 'Kesehatan',
  'pengurus': 'Pengurus lingkungan',
  'layanan': 'Layanan umum',
  'lainnya': 'Lainnya',
};

/// Mengelompokkan per kategori; kategori yang belum dikenal aplikasi masuk "Lainnya" agar nomornya tidak hilang.
Map<String, List<EmergencyContact>> groupContacts(List<EmergencyContact> items) {
  String keyOf(EmergencyContact c) => contactCategories.containsKey(c.category) ? c.category : 'lainnya';
  return {
    for (final key in contactCategories.keys)
      if (items.any((c) => keyOf(c) == key)) key: items.where((c) => keyOf(c) == key).toList(),
  };
}
