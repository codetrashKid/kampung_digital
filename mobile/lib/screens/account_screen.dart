import 'package:material_ui/material_ui.dart';

import '../models/session.dart';
import '../services/api_client.dart';
import '../services/auth_controller.dart';
import 'profile_screen.dart';

/// Tab Akun: profil singkat warga yang masuk, menuju data diri/ganti sandi, dan tombol keluar.
class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key, required this.api, required this.auth});

  final ApiClient api;
  final AuthController auth;

  @override
  Widget build(BuildContext context) {
    final s = auth.session!;
    return Scaffold(
      appBar: AppBar(title: const Text('Akun Saya')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Halo, ${s.fullName}', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
          const SizedBox(height: 4),
          Text(
            [memberRoleLabels[s.role] ?? s.role, if (s.communityName != null) s.communityName!].join(' · '),
            style: const TextStyle(fontSize: 16, color: Colors.black54),
          ),
          const SizedBox(height: 24),
          SizedBox(
            height: 52,
            child: FilledButton.icon(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(builder: (_) => ProfileScreen(api: api, auth: auth)),
              ),
              icon: const Icon(Icons.badge_outlined),
              label: const Text('Data saya dan ganti sandi'),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            height: 52,
            child: OutlinedButton(
              onPressed: auth.logout,
              child: const Text('Keluar'),
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            'Menghapus akun dilakukan di situs web (menu Akun saya).',
            style: TextStyle(color: Colors.black54),
          ),
        ],
      ),
    );
  }
}
