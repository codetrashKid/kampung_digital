import 'package:material_ui/material_ui.dart';

import '../models/session.dart';
import '../services/api_client.dart';
import '../services/auth_controller.dart';
import '../widgets/common.dart';

/// Data diri warga (blok, nomor rumah, RT/RW, tampil di direktori) dan ganti sandi.
/// Aturan validasi ada di server (sama dengan situs web); layar ini menampilkan pesan dari server.
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key, required this.api, required this.auth});

  final ApiClient api;
  final AuthController auth;

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _block = TextEditingController();
  final _house = TextEditingController();
  final _rt = TextEditingController();
  final _rw = TextEditingController();
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();

  AccountProfile? _profile;
  Object? _loadError;
  bool _loading = true;
  bool _showInDirectory = false;
  bool _savingProfile = false;
  bool _savingPassword = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in [_block, _house, _rt, _rw, _current, _next, _confirm]) {
      c.dispose();
    }
    super.dispose();
  }

  void _fill(AccountProfile p) {
    _profile = p;
    _block.text = p.addressBlock;
    _house.text = p.houseNumber;
    _rt.text = p.rt;
    _rw.text = p.rw;
    _showInDirectory = p.showInDirectory;
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
    });
    try {
      final p = await widget.api.getAccount();
      if (!mounted) return;
      setState(() {
        _fill(p);
        _loading = false;
      });
    } catch (e) {
      await _handle(e);
      if (mounted) {
        setState(() {
          _loadError = e;
          _loading = false;
        });
      }
    }
  }

  /// 401 = sesi tidak berlaku lagi: keluar dan kembali ke layar awal.
  Future<void> _handle(Object e) async {
    if (e is ApiException && e.statusCode == 401) {
      await widget.auth.logout();
      if (mounted) Navigator.of(context).popUntil((r) => r.isFirst);
    }
  }

  void _snack(String text) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _saveProfile() async {
    if (_savingProfile) return;
    setState(() => _savingProfile = true);
    try {
      final p = await widget.api.updateAccount(
        addressBlock: _block.text.trim(),
        houseNumber: _house.text.trim(),
        rt: _rt.text.trim(),
        rw: _rw.text.trim(),
        showInDirectory: _showInDirectory,
      );
      if (!mounted) return;
      setState(() => _fill(p));
      _snack('Data Anda disimpan.');
    } on ApiException catch (e) {
      await _handle(e);
      if (mounted) _snack(e.message);
    } finally {
      if (mounted) setState(() => _savingProfile = false);
    }
  }

  Future<void> _savePassword() async {
    if (_savingPassword) return;
    setState(() => _savingPassword = true);
    try {
      await widget.api.changePassword(current: _current.text, next: _next.text, confirm: _confirm.text);
      if (!mounted) return;
      _current.clear();
      _next.clear();
      _confirm.clear();
      _snack('Sandi berhasil diganti.');
    } on ApiException catch (e) {
      await _handle(e);
      if (mounted) _snack(e.message); // isian tetap ada agar bisa diperbaiki
    } finally {
      if (mounted) setState(() => _savingPassword = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Data Saya')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _loadError != null
              ? ErrorState(error: _loadError, onRetry: _load)
              : _form(),
    );
  }

  Widget _form() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          'Nomor HP: ${_profile!.phone} (dipakai untuk masuk, hanya terlihat oleh pengurus).',
          style: const TextStyle(color: Colors.black54, fontSize: 15),
        ),
        const SizedBox(height: 16),
        _field(_block, 'Blok / nama jalan', maxLength: 100),
        _field(_house, 'Nomor rumah', maxLength: 20),
        Row(
          children: [
            Expanded(child: _field(_rt, 'RT', maxLength: 3, numeric: true)),
            const SizedBox(width: 12),
            Expanded(child: _field(_rw, 'RW', maxLength: 3, numeric: true)),
          ],
        ),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Tampilkan nama dan blok saya di direktori warga'),
          value: _showInDirectory,
          onChanged: (v) => setState(() => _showInDirectory = v),
        ),
        const SizedBox(height: 8),
        SizedBox(
          height: 52,
          child: FilledButton(
            onPressed: _savingProfile ? null : _saveProfile,
            child: Text(_savingProfile ? 'Menyimpan…' : 'Simpan data'),
          ),
        ),
        const SizedBox(height: 32),
        const Text('Ganti sandi', style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold)),
        const SizedBox(height: 12),
        _field(_current, 'Sandi saat ini', password: true, maxLength: 200),
        _field(_next, 'Sandi baru (minimal 8 karakter)', password: true, maxLength: 200),
        _field(_confirm, 'Ulangi sandi baru', password: true, maxLength: 200),
        const SizedBox(height: 8),
        SizedBox(
          height: 52,
          child: OutlinedButton(
            onPressed: _savingPassword ? null : _savePassword,
            child: Text(_savingPassword ? 'Menyimpan…' : 'Ganti sandi'),
          ),
        ),
        const SizedBox(height: 24),
        const Text(
          'Menghapus akun dilakukan di situs web (menu Akun saya).',
          style: TextStyle(color: Colors.black54),
        ),
      ],
    );
  }

  Widget _field(TextEditingController c, String label, {int? maxLength, bool numeric = false, bool password = false}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextField(
        controller: c,
        maxLength: maxLength,
        obscureText: password,
        keyboardType: numeric ? TextInputType.number : null,
        decoration: InputDecoration(labelText: label, border: const OutlineInputBorder(), counterText: ''),
      ),
    );
  }
}
