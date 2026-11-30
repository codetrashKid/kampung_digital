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
