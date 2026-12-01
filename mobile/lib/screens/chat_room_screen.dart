import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../models/chat.dart';
import '../services/api_client.dart';
import '../services/auth_controller.dart';
import '../utils/format.dart';
import '../widgets/common.dart';
import 'group_info_screen.dart';

/// Selang polling pesan baru (tanpa koneksi terbuka terus-menerus; cocok dengan hosting serverless).
const chatPollInterval = Duration(seconds: 4);
const _pageSize = 50;

/// Ruang obrolan satu kanal: pesan terbaru di bawah, kirim, hapus (milik sendiri; pengurus bisa semua), dan laporkan.
class ChatRoomScreen extends StatefulWidget {
  const ChatRoomScreen({
    super.key,
    required this.api,
    required this.auth,
    required this.channel,
    this.pollInterval = chatPollInterval,
  });

  final ApiClient api;
  final AuthController auth;
  final ChatChannel channel;
  final Duration pollInterval;

  @override
  State<ChatRoomScreen> createState() => _ChatRoomScreenState();
}

class _ChatRoomScreenState extends State<ChatRoomScreen> with WidgetsBindingObserver {
  final _input = TextEditingController();
  final _messages = <ChatMessage>[];

  Timer? _timer;
  bool _loading = true;
  Object? _error;
  bool _canWrite = true;
  bool _muted = false;
  bool _hasOlder = false;
  bool _sending = false;
  bool _polling = false;

  String get _me => widget.auth.session!.userId;
  bool get _isStaff => const {'pengurus', 'admin_lingkungan'}.contains(widget.auth.session!.role);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _loadInitial();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    _input.dispose();
    super.dispose();
  }

  /// Polling hanya saat aplikasi di layar depan (hemat baterai dan kuota).
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _startPolling();
      _poll();
    } else {
      _timer?.cancel();
    }
  }

  void _startPolling() {
    _timer?.cancel();
    _timer = Timer.periodic(widget.pollInterval, (_) => _poll());
  }

  Future<void> _handle(Object e) async {
    if (e is ApiException && e.statusCode == 401) {
      await widget.auth.logout();
      if (mounted) Navigator.of(context).popUntil((r) => r.isFirst);
    }
  }

  Future<void> _loadInitial() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final page = await widget.api.listMessages(widget.channel.id, limit: _pageSize);
      if (!mounted) return;
      setState(() {
        _messages
          ..clear()
          ..addAll(page.messages);
        _canWrite = page.canWrite;
        _muted = page.muted;
        _hasOlder = page.messages.length >= _pageSize;
        _loading = false;
      });
      _startPolling();
      _markRead();
    } catch (e) {
      await _handle(e);
      if (mounted) {
        setState(() {
          _error = e;
          _loading = false;
        });
      }
    }
  }

  Future<void> _poll() async {
    if (_polling || _loading || _error != null) return;
    _polling = true;
    try {
      final after = _messages.isEmpty ? null : _messages.last.seq;
      final page = await widget.api.listMessages(widget.channel.id, after: after, limit: _pageSize);
      if (!mounted) return;
      final fresh = page.messages.where((m) => !_messages.any((x) => x.id == m.id)).toList();
      setState(() {
        _canWrite = page.canWrite;
        _muted = page.muted;
        _messages.addAll(fresh);
      });
      if (fresh.isNotEmpty) _markRead();
    } catch (e) {
      await _handle(e); // gangguan jaringan sesaat diabaikan; polling berikutnya mencoba lagi
    } finally {
      _polling = false;
    }
  }

  Future<void> _markRead() async {
    try {
      await widget.api.markChannelRead(widget.channel.id);
    } catch (_) {}
  }

  Future<void> _loadOlder() async {
    if (_messages.isEmpty) return;
    try {
      final page = await widget.api.listMessages(widget.channel.id, before: _messages.first.seq, limit: _pageSize);
      if (!mounted) return;
      setState(() {
        _messages.insertAll(0, page.messages);
        _hasOlder = page.messages.length >= _pageSize;
      });
    } catch (e) {
      await _handle(e);
      if (mounted) _snack(e is ApiException ? e.message : 'Gagal memuat pesan lama.');
    }
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      final m = await widget.api.sendMessage(widget.channel.id, text);
      if (!mounted) return;
      setState(() {
        if (!_messages.any((x) => x.id == m.id)) _messages.add(m);
        _input.clear();
      });
    } on ApiException catch (e) {
      await _handle(e);
      if (mounted) _snack(e.message); // teks tetap ada agar bisa dicoba lagi
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  void _snack(String text) {
    // Ganti pesan yang sedang tampil agar pesan baru tidak antre di belakangnya.
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(text)));
  }

  Future<void> _actions(ChatMessage m) async {
    final mine = m.senderId == _me;
    final choice = await showModalBottomSheet<String>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (mine || _isStaff)
              ListTile(leading: const Icon(Icons.delete_outline), title: const Text('Hapus pesan'), onTap: () => Navigator.pop(ctx, 'hapus')),
            if (!mine)
              ListTile(leading: const Icon(Icons.flag_outlined), title: const Text('Laporkan ke pengurus'), onTap: () => Navigator.pop(ctx, 'lapor')),
          ],
        ),
      ),
    );
    if (choice == null || !mounted) return;
    try {
      if (choice == 'hapus') {
        await widget.api.deleteMessage(m.id);
        if (mounted) setState(() => _messages.removeWhere((x) => x.id == m.id));
      } else {
        await widget.api.reportMessage(m.id);
        if (mounted) _snack('Laporan terkirim ke pengurus. Terima kasih.');
      }
    } on ApiException catch (e) {
      await _handle(e);
      if (mounted) _snack(e.message);
    }
  }

  /// Info grup; bila pengguna keluar dari grup, layar obrolan ikut ditutup.
  Future<void> _openInfo() async {
    final left = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(
        builder: (_) => GroupInfoScreen(api: widget.api, auth: widget.auth, channelId: widget.channel.id, channelName: widget.channel.name),
      ),
    );
    if (left == true && mounted) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.channel.name),
        actions: [
          if (widget.channel.isGroup) IconButton(tooltip: 'Info grup', icon: const Icon(Icons.info_outline), onPressed: _openInfo),
        ],
      ),
      body: Column(
        children: [
          Expanded(child: _body()),
          _composer(),
        ],
      ),
    );
  }

  Widget _body() {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return ErrorState(error: _error, onRetry: _loadInitial);
    if (_messages.isEmpty) return const EmptyState('Belum ada pesan. Mulai percakapan!');
    // reverse: pesan terbaru menempel di bawah dan daftar tidak melompat saat pesan baru masuk.
    final items = _messages.reversed.toList();
    return ListView.builder(
      reverse: true,
      padding: const EdgeInsets.all(12),
      itemCount: items.length + (_hasOlder ? 1 : 0),
      itemBuilder: (context, i) {
        if (i == items.length) {
          return Center(child: TextButton(onPressed: _loadOlder, child: const Text('Muat pesan lebih lama')));
        }
        return _bubble(items[i]);
      },
    );
  }

  Widget _bubble(ChatMessage m) {
    final mine = m.senderId == _me;
    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: GestureDetector(
        onLongPress: () => _actions(m),
        child: Container(
          constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * 0.8),
          margin: const EdgeInsets.symmetric(vertical: 4),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            color: mine ? const Color(0xFFDCF5E5) : const Color(0xFFF1F3F2),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (!mine) Text(m.senderName, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: brandColor)),
              Text(m.body, style: const TextStyle(fontSize: 17)),
              Align(
                alignment: Alignment.centerRight,
                child: Text(formatChatTime(m.createdAt), style: const TextStyle(fontSize: 11, color: Colors.black45)),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _composer() {
    if (_loading || _error != null) return const SizedBox.shrink();
    if (!_canWrite) {
      return SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Text(
            _muted
                ? 'Anda sedang dibisukan oleh pengurus dan belum bisa mengirim pesan.'
                : 'Saluran ini hanya dapat ditulis oleh pengurus.',
            textAlign: TextAlign.center,
            style: const TextStyle(color: Colors.black54),
          ),
        ),
      );
    }
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 4, 12, 8),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              child: TextField(
                controller: _input,
                minLines: 1,
                maxLines: 4,
                maxLength: 2000,
                textCapitalization: TextCapitalization.sentences,
                decoration: const InputDecoration(hintText: 'Tulis pesan…', border: OutlineInputBorder(), counterText: ''),
              ),
            ),
            const SizedBox(width: 8),
            IconButton.filled(
              tooltip: 'Kirim',
              onPressed: _sending ? null : _send,
              icon: const Icon(Icons.send),
            ),
          ],
        ),
      ),
    );
  }
}
