import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../services/api_client.dart';
import '../services/auth_controller.dart';
import '../services/emergency_repository.dart';
import '../services/push_service.dart';
import 'account_screen.dart';
import 'business_list_screen.dart';
import 'chat_list_screen.dart';
import 'chat_room_screen.dart';
import 'emergency_screen.dart';
import 'home_screen.dart';
import 'login_screen.dart';
import 'report_form_screen.dart';
import 'reports_screen.dart';

/// Kerangka utama aplikasi: navigasi bawah (Beranda, Usaha, Laporan, Chat, Akun). Form lapor dibuka dari Beranda/Laporan.
class AppShell extends StatefulWidget {
  const AppShell({super.key, required this.api, required this.auth, required this.contacts, this.push = const NoPushService()});

  final ApiClient api;
  final AuthController auth;

  /// Salinan nomor darurat di perangkat.
  final ContactStore contacts;

  /// Sumber ketukan notifikasi; tiap ketukan membuka layar yang dimaksud.
  final PushService push;

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  static const tabHome = 0;
  static const tabBusinesses = 1;
  static const tabReports = 2;
  static const tabChat = 3;
  static const tabAccount = 4;

  int _index = tabHome;

  /// Diganti saat notifikasi pengumuman diketuk agar Beranda memuat ulang dan pengumuman baru langsung tampil.
  int _homeVersion = 0;
  StreamSubscription<PushTarget>? _pushTaps;
  late final EmergencyRepository _emergency = EmergencyRepository(api: widget.api, store: widget.contacts);

  @override
  void initState() {
    super.initState();
    // Disalin sejak aplikasi dibuka, agar sudah tersedia saat internet mati.
    unawaited(_emergency.prefetch());
    _pushTaps = widget.push.onOpened.listen(_openTarget);
    // Aplikasi dibuka dari keadaan tertutup lewat ketukan notifikasi.
    widget.push.initialTarget().then((t) {
      if (t != null && mounted) _openTarget(t);
    });
  }

  @override
  void dispose() {
    _pushTaps?.cancel();
    super.dispose();
  }

  /// Menunggu pemulihan sesi (token tersimpan) selesai agar warga yang sudah masuk tidak dikira belum masuk.
  Future<void> _whenAuthReady() async {
    if (!widget.auth.restoring) return;
    final done = Completer<void>();
    void listener() {
      if (!widget.auth.restoring && !done.isCompleted) done.complete();
    }

    widget.auth.addListener(listener);
    try {
      await done.future.timeout(const Duration(seconds: 15), onTimeout: () {});
    } finally {
      widget.auth.removeListener(listener);
    }
  }

  /// Membuka layar tujuan notifikasi: pengumuman -> Beranda; chat -> ruang obrolan (atau tab Akun bila belum masuk).
  Future<void> _openTarget(PushTarget target) async {
    if (!mounted) return;
    Navigator.of(context).popUntil((r) => r.isFirst);
    if (target.type == PushTargetType.announcement) {
      setState(() {
        _homeVersion++;
        _index = tabHome;
      });
      return;
    }
    await _whenAuthReady();
    if (!mounted) return;
    if (!widget.auth.isLoggedIn) {
      _go(tabAccount);
      return;
    }
    _go(tabChat);
    try {
      final channels = await widget.api.listChannels();
      if (!mounted) return;
      final channel = channels.where((c) => c.id == target.id).firstOrNull;
      if (channel == null) return; // kanal sudah tidak ada atau bukan milik warga ini: cukup tampilkan daftar chat
      await Navigator.of(context).push(
        MaterialPageRoute<void>(builder: (_) => ChatRoomScreen(api: widget.api, auth: widget.auth, channel: channel)),
      );
    } on ApiException {
      // Gagal memuat: warga tetap di tab Chat dan bisa membuka percakapan sendiri.
    }
  }

  void _go(int index) => setState(() => _index = index);

  /// Form lapor dibuka sebagai layar tersendiri (tombol kembali di pojok kiri atas).
  void _openReportForm() {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => ReportFormScreen(api: widget.api)));
  }

  void _openEmergency() {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => EmergencyScreen(repository: _emergency)));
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
            key: ValueKey(_homeVersion),
            api: widget.api,
            onOpenBusinesses: () => _go(tabBusinesses),
            onOpenReports: () => _go(tabReports),
            onCreateReport: _openReportForm,
            onOpenEmergency: _openEmergency,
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
