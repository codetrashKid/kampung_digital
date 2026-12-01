import 'package:material_ui/material_ui.dart';

import '../services/api_client.dart';
import '../services/auth_controller.dart';
import 'account_screen.dart';
import 'business_list_screen.dart';
import 'chat_list_screen.dart';
import 'home_screen.dart';
import 'login_screen.dart';
import 'report_form_screen.dart';
import 'reports_screen.dart';

/// Kerangka utama aplikasi: navigasi bawah (Beranda, Usaha, Laporan, Chat, Akun). Form lapor dibuka dari Beranda/Laporan.
class AppShell extends StatefulWidget {
  const AppShell({super.key, required this.api, required this.auth});

  final ApiClient api;
  final AuthController auth;

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  static const tabHome = 0;
  static const tabBusinesses = 1;
  static const tabReports = 2;
  static const tabAccount = 4;

  int _index = tabHome;

  void _go(int index) => setState(() => _index = index);

  /// Form lapor dibuka sebagai layar tersendiri (tombol kembali di pojok kiri atas).
  void _openReportForm() {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => ReportFormScreen(api: widget.api)));
  }

  /// Tab Chat: hanya untuk warga yang masuk; yang belum masuk diarahkan ke tab Akun.
  Widget _chatTab() {
    return ListenableBuilder(
      listenable: widget.auth,
      builder: (context, _) {
        if (widget.auth.restoring) return const Center(child: CircularProgressIndicator());
        if (!widget.auth.isLoggedIn) {
          return Scaffold(
            appBar: AppBar(title: const Text('Chat Warga')),
            body: Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.forum_outlined, size: 56, color: Colors.black45),
                    const SizedBox(height: 12),
                    const Text('Masuk dulu untuk memakai chat warga.', textAlign: TextAlign.center, style: TextStyle(fontSize: 18)),
                    const SizedBox(height: 16),
                    FilledButton(onPressed: () => _go(tabAccount), child: const Text('Masuk')),
                  ],
                ),
              ),
            ),
          );
        }
        // Key per pengguna: berganti akun memulai daftar percakapan baru.
        return ChatListScreen(key: ValueKey(widget.auth.session!.userId), api: widget.api, auth: widget.auth);
      },
    );
  }

  Widget _accountTab() {
    return ListenableBuilder(
      listenable: widget.auth,
      builder: (context, _) {
        if (widget.auth.restoring) return const Center(child: CircularProgressIndicator());
        if (!widget.auth.isLoggedIn) {
          return LoginScreen(auth: widget.auth, registerUrl: Uri.parse('${widget.api.baseUrl}/daftar'));
        }
        return AccountScreen(api: widget.api, auth: widget.auth);
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(
        index: _index,
        children: [
          HomeScreen(
            api: widget.api,
            onOpenBusinesses: () => _go(tabBusinesses),
            onOpenReports: () => _go(tabReports),
            onCreateReport: _openReportForm,
          ),
          BusinessListScreen(api: widget.api),
          ReportsScreen(api: widget.api, onCreateReport: _openReportForm),
          _chatTab(),
          _accountTab(),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: _go,
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Beranda'),
          NavigationDestination(icon: Icon(Icons.storefront_outlined), selectedIcon: Icon(Icons.storefront), label: 'Usaha'),
          NavigationDestination(icon: Icon(Icons.flag_outlined), selectedIcon: Icon(Icons.flag), label: 'Laporan'),
          NavigationDestination(icon: Icon(Icons.forum_outlined), selectedIcon: Icon(Icons.forum), label: 'Chat'),
          NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Akun'),
        ],
      ),
    );
  }
}
