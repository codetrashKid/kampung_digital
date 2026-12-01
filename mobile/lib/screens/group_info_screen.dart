import 'package:material_ui/material_ui.dart';

import '../models/chat.dart';
import '../services/api_client.dart';
import '../services/auth_controller.dart';
import '../widgets/common.dart';

/// Info grup: anggota, kode gabung (pemilik), keluarkan anggota (pemilik), dan keluar dari grup.
/// Mengembalikan `true` lewat `Navigator.pop` bila pengguna keluar dari grup (layar obrolan ikut ditutup).
class GroupInfoScreen extends StatefulWidget {
  const GroupInfoScreen({super.key, required this.api, required this.auth, required this.channelId, required this.channelName});

  final ApiClient api;
  final AuthController auth;
  final String channelId;
  final String channelName;

  @override
  State<GroupInfoScreen> createState() => _GroupInfoScreenState();
}

class _GroupInfoScreenState extends State<GroupInfoScreen> {
  late Future<GroupInfo> _future = _load();
  bool _busy = false;

  String get _me => widget.auth.session!.userId;

  Future<GroupInfo> _load() async {
    try {
      return await widget.api.getGroupInfo(widget.channelId);
    } on ApiException catch (e) {
      if (e.statusCode == 401) await _sessionEnded();
      rethrow;
    }
  }

  Future<void> _sessionEnded() async {
    await widget.auth.logout();
    if (mounted) Navigator.of(context).popUntil((r) => r.isFirst);
  }

  void _reload() {
    final next = _load();
    setState(() {
      _future = next;
    });
  }

  void _snack(String text) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  Future<bool> _confirm(String title, String message, String action) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Batal')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(action)),
        ],
      ),
    );
    return ok == true;
  }

  /// Menjalankan aksi; 401 mengakhiri sesi, kegagalan lain ditampilkan sebagai pesan.
  Future<bool> _run(Future<void> Function() action) async {
    if (_busy) return false;
    setState(() => _busy = true);
    try {
      await action();
      return true;
    } on ApiException catch (e) {
      if (e.statusCode == 401) {
        await _sessionEnded();
      } else if (mounted) {
        _snack(e.message);
      }
      return false;
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _leave() async {
    if (!await _confirm('Keluar dari grup?', 'Anda tidak akan menerima pesan grup "${widget.channelName}" lagi.', 'Keluar')) return;
    if (await _run(() => widget.api.leaveGroup(widget.channelId)) && mounted) Navigator.of(context).pop(true);
  }

  Future<void> _remove(GroupMember m) async {
    if (!await _confirm('Keluarkan anggota?', '${m.name} akan dikeluarkan dari grup.', 'Keluarkan')) return;
    if (await _run(() => widget.api.removeGroupMember(widget.channelId, m.userId)) && mounted) {
      _snack('${m.name} dikeluarkan.');
      _reload();
    }
  }

  Future<void> _newCode() async {
    if (!await _confirm('Buat kode baru?', 'Kode lama tidak akan berlaku lagi. Anggota yang sudah bergabung tidak terpengaruh.', 'Buat kode')) return;
    if (await _run(() => widget.api.regenerateJoinCode(widget.channelId)) && mounted) {
      _snack('Kode baru dibuat.');
      _reload();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(widget.channelName)),
      body: FutureBuilder<GroupInfo>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
          if (snapshot.hasError) return ErrorState(error: snapshot.error, onRetry: _reload);
          final info = snapshot.data!;
          return ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (info.isOwner && info.joinCode != null) ...[
                const Text('Kode gabung', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                const SizedBox(height: 4),
                const Text('Bagikan kode ini kepada tetangga agar bisa bergabung.', style: TextStyle(color: Colors.black54)),
                const SizedBox(height: 8),
                SelectableText(info.joinCode!, style: const TextStyle(fontSize: 28, fontWeight: FontWeight.bold, letterSpacing: 2)),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: _busy ? null : _newCode,
                  icon: const Icon(Icons.refresh),
                  label: const Text('Buat kode baru'),
                ),
                const SizedBox(height: 24),
              ],
              Text('Anggota (${info.members.length})', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
              const SizedBox(height: 4),
              for (final m in info.members)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.person_outline),
                  title: Text(m.userId == _me ? '${m.name} (Anda)' : m.name, style: const TextStyle(fontSize: 17)),
                  subtitle: m.isOwner ? const Text('Pemilik grup') : null,
                  trailing: info.isOwner && m.userId != _me
                      ? IconButton(
                          tooltip: 'Keluarkan ${m.name}',
                          icon: const Icon(Icons.person_remove_outlined),
                          onPressed: _busy ? null : () => _remove(m),
                        )
                      : null,
                ),
              const SizedBox(height: 24),
              SizedBox(
                height: 52,
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(foregroundColor: Colors.red.shade800),
                  onPressed: _busy ? null : _leave,
                  icon: const Icon(Icons.logout),
                  label: const Text('Keluar dari grup'),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
