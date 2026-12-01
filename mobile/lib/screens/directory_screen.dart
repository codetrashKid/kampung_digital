import 'package:material_ui/material_ui.dart';

import '../models/chat.dart';
import '../services/api_client.dart';
import '../services/auth_controller.dart';
import '../widgets/common.dart';

/// Direktori warga: nama + blok warga yang setuju tampil (nomor HP tidak pernah dikirim server).
class DirectoryScreen extends StatefulWidget {
  const DirectoryScreen({super.key, required this.api, required this.auth});

  final ApiClient api;
  final AuthController auth;

  @override
  State<DirectoryScreen> createState() => _DirectoryScreenState();
}

class _DirectoryScreenState extends State<DirectoryScreen> {
  final _search = TextEditingController();
  late Future<List<DirectoryEntry>> _future = _load('');
  String _query = '';

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  Future<List<DirectoryEntry>> _load(String q) async {
    try {
      return await widget.api.listDirectory(query: q);
    } on ApiException catch (e) {
      if (e.statusCode == 401) {
        await widget.auth.logout(); // sesi tidak berlaku lagi
        if (mounted) Navigator.of(context).popUntil((r) => r.isFirst);
      }
      rethrow;
    }
  }

  void _submit() {
    final q = _search.text.trim();
    setState(() {
      _query = q;
      _future = _load(q);
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Direktori Warga')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: TextField(
              controller: _search,
              maxLength: 60,
              textInputAction: TextInputAction.search,
              onSubmitted: (_) => _submit(),
              decoration: InputDecoration(
                labelText: 'Cari nama atau blok',
                counterText: '',
                border: const OutlineInputBorder(),
                suffixIcon: IconButton(tooltip: 'Cari', icon: const Icon(Icons.search), onPressed: _submit),
              ),
            ),
          ),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16, vertical: 4),
            child: Text(
              'Hanya warga yang bersedia tampil. Yang ditampilkan hanya nama dan blok.',
              style: TextStyle(color: Colors.black54),
            ),
          ),
          Expanded(
            child: FutureBuilder<List<DirectoryEntry>>(
              future: _future,
              builder: (context, snapshot) {
                if (snapshot.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
                if (snapshot.hasError) return ErrorState(error: snapshot.error, onRetry: _submit);
                final entries = snapshot.data!;
                if (entries.isEmpty) {
                  return EmptyState(_query.isEmpty ? 'Belum ada warga yang memilih tampil di direktori.' : 'Tidak ada warga yang cocok.');
                }
                return ListView.separated(
                  itemCount: entries.length,
                  separatorBuilder: (_, __) => const Divider(height: 1),
                  itemBuilder: (context, i) {
                    final e = entries[i];
                    return ListTile(
                      minVerticalPadding: 12,
                      leading: const Icon(Icons.person_outline, size: 28),
                      title: Text(e.fullName, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 17)),
                      subtitle: Text(e.addressBlock ?? 'Blok belum diisi'),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
