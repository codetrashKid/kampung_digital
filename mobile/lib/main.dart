import 'package:material_ui/material_ui.dart';

import 'config.dart';
import 'screens/app_shell.dart';
import 'services/api_client.dart';
import 'services/auth_controller.dart';
import 'services/push_service.dart';
import 'services/token_store.dart';
import 'widgets/update_gate.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final push = await FirebasePushService.create();
  runApp(KampungDigitalApp(api: ApiClient(baseUrl: apiBaseUrl), tokenStore: SecureTokenStore(), push: push));
}

class KampungDigitalApp extends StatefulWidget {
  const KampungDigitalApp({
    super.key,
    required this.api,
    required this.tokenStore,
    this.push = const NoPushService(),
    this.currentBuild = appBuildNumber,
    this.platform,
  });

  final ApiClient api;
  final TokenStore tokenStore;
  final PushService push;

  /// Nomor build aplikasi untuk pengecekan update (0 = lewati pengecekan).
  final int currentBuild;
  final String? platform;

  @override
  State<KampungDigitalApp> createState() => _KampungDigitalAppState();
}

class _KampungDigitalAppState extends State<KampungDigitalApp> {
  late final AuthController _auth = AuthController(api: widget.api, store: widget.tokenStore, push: widget.push);

  @override
  void initState() {
    super.initState();
    _auth.restore();
  }

  @override
  void dispose() {
    _auth.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Kampung Digital',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF0F6B4A)),
        useMaterial3: true,
      ),
      home: UpdateGate(
        api: widget.api,
        currentBuild: widget.currentBuild,
        platform: widget.platform,
        child: AppShell(api: widget.api, auth: _auth, push: widget.push),
      ),
    );
  }
}
