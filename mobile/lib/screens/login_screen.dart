import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../services/api_client.dart';
import '../services/auth_controller.dart';

typedef UrlLauncher = Future<bool> Function(Uri uri);

Future<bool> _launchExternally(Uri uri) => launchUrl(uri, mode: LaunchMode.externalApplication);

/// Masuk dengan nomor HP + sandi (sama dengan `/masuk` di web). Pendaftaran memakai kode undangan dan dilakukan di web.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.auth, required this.registerUrl, this.launcher = _launchExternally});

  final AuthController auth;

  /// Alamat halaman pendaftaran di web (mis. `https://domain/daftar`).
  final Uri registerUrl;
  final UrlLauncher launcher;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _phone = TextEditingController();
  final _password = TextEditingController();
  String? _error;
  bool _busy = false;
  bool _hide = true;

  @override
  void dispose() {
    _phone.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_phone.text.trim().isEmpty || _password.text.isEmpty) {
      setState(() => _error = 'Isi nomor HP dan sandi.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.auth.login(_phone.text.trim(), _password.text);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Masuk Warga')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            'Masuk untuk memakai chat warga dan direktori. Beranda, usaha, dan laporan tetap bisa dibuka tanpa masuk.',
            style: TextStyle(fontSize: 16),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _phone,
            keyboardType: TextInputType.phone,
            autofillHints: const [AutofillHints.username],
            decoration: const InputDecoration(labelText: 'Nomor HP', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _password,
            obscureText: _hide,
            autofillHints: const [AutofillHints.password],
            onSubmitted: (_) => _busy ? null : _submit(),
            decoration: InputDecoration(
              labelText: 'Sandi',
              border: const OutlineInputBorder(),
              suffixIcon: IconButton(
                tooltip: _hide ? 'Tampilkan sandi' : 'Sembunyikan sandi',
                icon: Icon(_hide ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                onPressed: () => setState(() => _hide = !_hide),
              ),
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            Text(_error!, style: const TextStyle(color: Color(0xFFB3261E), fontSize: 16)),
          ],
          const SizedBox(height: 16),
          SizedBox(
            height: 52,
            child: FilledButton(
              onPressed: _busy ? null : _submit,
              child: Text(_busy ? 'Memproses…' : 'Masuk'),
            ),
          ),
          const SizedBox(height: 24),
          const Text('Belum punya akun?', style: TextStyle(fontSize: 16)),
          const SizedBox(height: 8),
          OutlinedButton(
            onPressed: () => widget.launcher(widget.registerUrl),
            child: const Text('Daftar dengan kode undangan (di web)'),
          ),
        ],
      ),
    );
  }
}
