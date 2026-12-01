import 'package:material_ui/material_ui.dart';

import '../models/chat.dart';
import '../services/api_client.dart';
import '../services/auth_controller.dart';
import '../utils/format.dart';
import '../widgets/common.dart';
import 'chat_room_screen.dart';
import 'directory_screen.dart';

/// Daftar percakapan: saluran lingkungan dan grup yang diikuti, dengan jumlah pesan belum dibaca.
class ChatListScreen extends StatefulWidget {
  const ChatListScreen({super.key, required this.api, required this.auth});

  final ApiClient api;
  final AuthController auth;

  @override
  State<ChatListScreen> createState() => _ChatListScreenState();
}

class _ChatListScreenState extends State<ChatListScreen> {
  late Future<List<ChatChannel>> _future = _load();

  Future<List<ChatChannel>> _load() async {
    try {
      return await widget.api.listChannels();
    } on ApiException catch (e) {
      if (e.statusCode == 401) await widget.auth.logout(); // sesi tidak berlaku lagi: kembali ke form masuk
      rethrow;
    }
  }

  Future<void> _reload() async {
    final next = _load();
    setState(() {
      _future = next;
    });
    try {
      await next;
    } catch (_) {
      // Error ditampilkan oleh FutureBuilder.
    }
  }

  Future<void> _open(ChatChannel c) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => ChatRoomScreen(api: widget.api, auth: widget.auth, channel: c)),
    );
    if (mounted) _reload(); // jumlah belum dibaca berubah setelah membaca
  }

  Future<void> _joinGroup() async {
    final code = await _askText(context, title: 'Gabung grup', label: 'Kode grup', action: 'Gabung');
    if (code == null || !mounted) return;
    try {
      final g = await widget.api.joinGroup(code);
      if (!mounted) return;
      _snack('Bergabung ke grup ${g.name}.');
      await _reload();
    } on ApiException catch (e) {
      if (mounted) _snack(e.message);
    }
  }

  Future<void> _createGroup() async {
    final name = await _askText(context, title: 'Buat grup', label: 'Nama grup (3-60 huruf)', action: 'Buat');
    if (name == null || !mounted) return;
    try {
      final g = await widget.api.createGroup(name);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Grup "${g.name}" dibuat'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('Bagikan kode ini kepada tetangga agar bisa bergabung:'),
              const SizedBox(height: 12),
              SelectableText(g.joinCode, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.bold, letterSpacing: 2)),
            ],
          ),
          actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Tutup'))],
        ),
      );
      if (mounted) await _reload();
    } on ApiException catch (e) {
      if (mounted) _snack(e.message);
    }
  }

  void _snack(String text) {
    // Ganti pesan yang sedang tampil agar pesan baru tidak antre di belakangnya.
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Chat Warga'),
        actions: [
          IconButton(
            tooltip: 'Direktori warga',
            icon: const Icon(Icons.contacts_outlined),
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(builder: (_) => DirectoryScreen(api: widget.api, auth: widget.auth)),
            ),
          ),
          IconButton(tooltip: 'Gabung grup', icon: const Icon(Icons.login), onPressed: _joinGroup),
          IconButton(tooltip: 'Buat grup', icon: const Icon(Icons.group_add_outlined), onPressed: _createGroup),
        ],
      ),
      body: FutureBuilder<List<ChatChannel>>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
          if (snapshot.hasError) return ErrorState(error: snapshot.error, onRetry: _reload);
          final channels = snapshot.data!;
          if (channels.isEmpty) return const EmptyState('Belum ada percakapan.');
          return RefreshIndicator(
            onRefresh: _reload,
            child: ListView.separated(
              itemCount: channels.length,
              separatorBuilder: (_, __) => const Divider(height: 1),
              itemBuilder: (context, i) => _tile(channels[i]),
            ),
          );
        },
      ),
    );
  }

  Widget _tile(ChatChannel c) {
    final preview = c.lastMessagePreview ?? (c.staffOnlyWrite ? 'Pengumuman dari pengurus' : 'Belum ada pesan');
    return ListTile(
      minVerticalPadding: 14,
      leading: Icon(c.staffOnlyWrite ? Icons.campaign_outlined : (c.isGroup ? Icons.groups_outlined : Icons.forum_outlined), size: 28),
      title: Text(c.name, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17)),
      subtitle: Text(preview, maxLines: 1, overflow: TextOverflow.ellipsis),
      trailing: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          if (c.lastMessageAt != null) Text(formatChatTime(c.lastMessageAt!), style: const TextStyle(fontSize: 12, color: Colors.black54)),
          if (c.unread > 0)
            Container(
              margin: const EdgeInsets.only(top: 4),
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(color: brandColor, borderRadius: BorderRadius.circular(999)),
              child: Semantics(
                label: '${c.unread} pesan belum dibaca',
                child: Text(c.unread >= 100 ? '99+' : '${c.unread}', style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.bold)),
              ),
            ),
        ],
      ),
      onTap: () => _open(c),
    );
  }
}

/// Dialog satu kolom isian; mengembalikan teks (dipangkas) atau null bila dibatalkan/kosong.
Future<String?> _askText(BuildContext context, {required String title, required String label, required String action}) {
  final controller = TextEditingController();
  return showDialog<String>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text(title),
      content: TextField(controller: controller, autofocus: true, decoration: InputDecoration(labelText: label)),
      actions: [
        TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Batal')),
        FilledButton(
          onPressed: () {
            final v = controller.text.trim();
            Navigator.pop(ctx, v.isEmpty ? null : v);
          },
          child: Text(action),
        ),
      ],
    ),
  );
}
