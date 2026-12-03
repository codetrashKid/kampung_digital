import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../models/emergency.dart';
import '../services/emergency_repository.dart';
import '../utils/format.dart';
import '../widgets/common.dart';

const _danger = Color(0xFFB3261E);

/// Nomor darurat dan penting: salinan tersimpan tampil dulu, lalu diperbarui dari server.
class EmergencyScreen extends StatefulWidget {
  const EmergencyScreen({super.key, required this.repository});

  final EmergencyRepository repository;

  @override
  State<EmergencyScreen> createState() => _EmergencyScreenState();
}

class _EmergencyScreenState extends State<EmergencyScreen> {
  SavedContacts? _data;
  Object? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    final saved = await widget.repository.saved();
    if (!mounted) return;
    if (saved != null) setState(() => _data = saved);
    await _refresh();
  }

  Future<void> _refresh() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final fresh = await widget.repository.refresh();
      if (mounted) setState(() => _data = fresh);
    } catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _open(Uri uri, String failure) async {
    var ok = false;
    try {
      ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {}
    if (!ok && mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(failure)));
  }

  @override
  Widget build(BuildContext context) {
    final data = _data;
    return Scaffold(
      appBar: AppBar(title: const Text('Nomor Darurat')),
      body: data == null
          ? (_loading ? const Center(child: CircularProgressIndicator()) : ErrorState(error: _error, onRetry: _refresh))
          : RefreshIndicator(
              onRefresh: _refresh,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.only(bottom: 24),
                children: [
                  if (_error != null)
                    Container(
                      color: const Color(0xFFFFF1CF),
                      padding: const EdgeInsets.all(16),
                      child: Text(
                        'Tidak dapat memperbarui. Menampilkan nomor yang disimpan pada ${formatDateId(data.savedAt)}.',
                        style: const TextStyle(fontSize: 16),
                      ),
                    ),
                  if (data.contacts.isEmpty) const EmptyState('Belum ada nomor yang dicantumkan pengurus.'),
                  for (final group in groupContacts(data.contacts).entries) ...[
                    SectionHeader(contactCategories[group.key]!),
                    for (final c in group.value) _card(c, urgent: group.key == 'darurat'),
                  ],
                ],
              ),
            ),
    );
  }

  Widget _card(EmergencyContact c, {required bool urgent}) {
    final wa = c.whatsapp;
    return Card(
      margin: const EdgeInsets.fromLTRB(16, 4, 16, 8),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: urgent ? const BorderSide(color: _danger, width: 2) : BorderSide.none,
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(c.name, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.bold)),
            SelectableText(c.phone, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
            if (c.note != null) Text(c.note!, style: const TextStyle(fontSize: 16, color: Colors.black54)),
            const SizedBox(height: 12),
            FilledButton.icon(
              style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56), backgroundColor: urgent ? _danger : brandColor),
              onPressed: () => _open(c.dial, 'Tidak bisa membuka telepon. Hubungi ${c.phone}.'),
              icon: const Icon(Icons.call),
              label: const Text('Telepon', style: TextStyle(fontSize: 18)),
            ),
            if (wa != null) ...[
              const SizedBox(height: 8),
              OutlinedButton.icon(
                style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(52)),
                onPressed: () => _open(wa, 'WhatsApp tidak dapat dibuka.'),
                icon: const Icon(Icons.chat),
                label: const Text('WhatsApp', style: TextStyle(fontSize: 18)),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Spanduk merah pembuka layar nomor darurat.
class EmergencyBanner extends StatelessWidget {
  const EmergencyBanner({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
      child: Material(
        color: const Color(0xFFFDECEA),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: _danger)),
        child: ListTile(
          minVerticalPadding: 14,
          onTap: onTap,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          leading: const Icon(Icons.call, color: _danger, size: 30),
          title: const Text('Nomor darurat dan penting', style: TextStyle(color: _danger, fontSize: 18, fontWeight: FontWeight.w800)),
          subtitle: const Text('Satpam, kesehatan, pengurus'),
          trailing: const Icon(Icons.chevron_right, color: _danger),
        ),
      ),
    );
  }
}
