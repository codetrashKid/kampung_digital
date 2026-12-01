/// Sesi warga yang sedang masuk di aplikasi.
class Session {
  const Session({
    required this.token,
    required this.userId,
    required this.fullName,
    required this.role,
    this.communityName,
  });

  /// Token sesi dari server (dikirim sebagai `Authorization: Bearer`). Jangan ditampilkan atau dicatat di log.
  final String token;
  final String userId;
  final String fullName;
  final String role;
  final String? communityName;

  /// Dari respons `POST /api/v1/auth/login`.
  factory Session.fromLogin(Map<String, dynamic> json) {
    final user = json['user'] as Map<String, dynamic>;
    return Session(
      token: json['token'] as String,
      userId: user['id'] as String,
      fullName: user['full_name'] as String,
      role: user['role'] as String,
    );
  }

  /// Menggabungkan token yang sudah ada dengan respons `GET /api/v1/auth/me`.
  factory Session.fromMe(String token, Map<String, dynamic> json) {
    final user = json['user'] as Map<String, dynamic>;
    final community = json['community'] as Map<String, dynamic>?;
    return Session(
      token: token,
      userId: user['id'] as String,
      fullName: user['full_name'] as String,
      role: user['role'] as String,
      communityName: community?['name'] as String?,
    );
  }
}

const memberRoleLabels = {
  'warga': 'Warga',
  'penjual': 'Penjual',
  'pengurus': 'Pengurus',
  'admin_lingkungan': 'Admin lingkungan',
};

/// Data diri warga sendiri (`GET /api/v1/account`). Nomor HP hanya milik pengguna itu sendiri.
class AccountProfile {
  const AccountProfile({
    required this.fullName,
    required this.phone,
    required this.addressBlock,
    required this.houseNumber,
    required this.rt,
    required this.rw,
    required this.showInDirectory,
  });

  final String fullName;
  final String phone;
  final String addressBlock;
  final String houseNumber;
  final String rt;
  final String rw;
  final bool showInDirectory;

  factory AccountProfile.fromJson(Map<String, dynamic> j) => AccountProfile(
        fullName: j['full_name'] as String,
        phone: j['phone'] as String? ?? '',
        addressBlock: j['address_block'] as String? ?? '',
        houseNumber: j['house_number'] as String? ?? '',
        rt: j['rt'] as String? ?? '',
        rw: j['rw'] as String? ?? '',
        showInDirectory: j['show_in_directory'] as bool? ?? false,
      );
}
