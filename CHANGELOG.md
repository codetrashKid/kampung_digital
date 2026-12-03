# Changelog

Semua perubahan penting pada proyek ini dicatat di sini.
Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/) dan penomoran versi mengikuti [Semantic Versioning](https://semver.org/lang/id/).

Kategori: `Ditambahkan`, `Diubah`, `Diperbaiki`, `Dihapus`, `Keamanan`.

## [Belum dirilis]

### Ditambahkan
- **Pendaftaran usaha oleh warga** (web, tahap 1): "Usaha saya" di `/akun/usaha` (daftar, ubah, sembunyikan, hapus; maks 3 usaha, 10 kiriman per jam), antrean dan halaman tinjau di panel pengurus (setujui atau tolak dengan alasan, dicatat di audit). Mengubah isi usaha membuatnya diperiksa ulang. Usaha milik warga yang ditangguhkan tidak tampil; hapus akun menyembunyikan usahanya dan mengosongkan WhatsApp. `/privasi` diperbarui. Migrasi `0015`; **jalankan `npm run db:migrate` sebelum deploy**, kalau tidak beranda dan direktori usaha gagal dimuat.
- **Nomor darurat dan penting**: halaman publik `/darurat` (tombol Telepon dan WhatsApp besar, dikelompokkan per kategori), pintasan di beranda dan menu, kelola di `/admin/darurat` (hanya pengurus, dicatat di audit, wajib menyatakan nomor boleh ditampilkan untuk umum), dan API baru `GET /api/v1/emergency-contacts`. Migrasi `0014`; **jalankan `npm run db:migrate` sebelum deploy**.
- **Layar nomor darurat di aplikasi mobile**: dibuka dari spanduk di Beranda (juga saat Beranda gagal dimuat), tombol Telepon dan WhatsApp besar, dan salinan nomor disimpan di perangkat sejak aplikasi dibuka agar tersedia tanpa internet. Tanpa dependensi baru. **Belum dicoba di perangkat.**
- **Nomor darurat tetap bisa dibuka di layar wajib update** (mobile): aplikasi lain tetap terkunci, dan salinan nomor ikut diperbarui. Berlaku mulai build yang memuat perubahan ini.
- **Pemutar CCTV tertanam** di `/admin/cctv/[id]/tonton`: alamat tonton `https://` (mis. dari Tailscale Serve) kini tampil di dalam situs, dengan tombol "Buka di tab baru" sebagai cadangan; alamat `http://` tetap dialihkan. Akses tetap hanya pengurus dan dicatat di audit; video tidak lewat server situs. Siaran sungguhan lewat Tailscale Serve sudah tampil (dikonfirmasi pemilik proyek, 3 Des 2026).
- **Halaman CCTV di panel pengurus** (`/admin/cctv`): daftar kamera (nama, lokasi, kode siaran, alamat tonton), pilihan rekam atau tidak, hapus rekaman otomatis setelah N hari (0 = tidak dihapus), dan contoh konfigurasi MediaMTX untuk disalin ke perangkat perekam. Hanya pengurus; membuka siaran dicatat di audit. Situs tidak menyimpan video maupun sandi kamera, dan pengaturan rekam **belum diterapkan otomatis** ke perangkat. Migrasi `0013`.
- **Data privat warga** (web, `/akun/data-privat`): NIK dan nomor KK, opsional, hanya ditampilkan kepada pemiliknya. Disimpan terenkripsi (AES-256-GCM, env baru `PRIVATE_DATA_KEY`; tanpa itu fitur mati); ditampilkan tersamar, dan melihat lengkap, menyimpan, serta menghapus meminta sandi. Migrasi `0012`. **Jalankan `npm run db:migrate` sebelum deploy**, karena hapus akun dan atur ulang sandi kini memakai tabel baru. Belum ada di aplikasi mobile.
- **Ketuk notifikasi membuka layar yang dimaksud** (mobile). Notifikasi chat membuka ruang obrolan kanal/grup itu langsung; notifikasi pengumuman membawa ke Beranda dan memuat ulang daftar. Berlaku saat aplikasi di latar belakang (`onMessageOpenedApp`) maupun dibuka dari keadaan tertutup (`getInitialMessage`). Warga yang belum masuk diarahkan ke tab Akun; kanal yang tidak ditemukan atau gagal dimuat hanya menampilkan daftar chat. Server tidak berubah (data `type`, `id`/`channel_id` sudah dikirim sejak awal). `PushService` bertambah `onOpened` dan `initialTarget()`. Tes: 8 tes mobile baru. **Belum dicoba di perangkat dengan notifikasi sungguhan.**
- **Foto lampiran laporan warga** (maks 3 foto per laporan, JPEG/PNG/WebP, maks 4 MB per foto). Web: tombol "Ambil foto" (membuka kamera di ponsel) dan "Pilih dari galeri" di `/lapor`, foto dikecilkan lewat canvas sehingga data lokasi (EXIF) terbuang. Mobile: `image_picker` (kamera/galeri, dikecilkan 1600 px mutu 82), pratinjau, hapus, dan foto tampil di daftar laporan. Server: migrasi `0011` (`report_photos`), `POST /api/v1/report-photos` (byte gambar mentah; jenis file dicek dari isinya, batas 15 unggahan per jam per jaringan), `POST /api/v1/reports` menerima `photos: [{path, token}]`, `GET /api/v1/reports` kini memuat `photos` (tautan baca) tanpa mengubah field lama. Penyimpanan di **Supabase Storage bucket privat** lewat REST tanpa SDK (`src/lib/storage.ts`); env opsional `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, tanpa env itu fitur foto mati. Foto hanya terlihat lewat tautan bertanda tangan berumur 1 jam: pengurus selalu, publik hanya bila laporan disetujui. Token HMAC mencegah melampirkan path sembarang. Tes: 18 tes web baru, 15 tes mobile baru. **Belum dicoba dengan Supabase Storage sungguhan dan di perangkat.** Foto yang diunggah tetapi tidak jadi dilampirkan belum dibersihkan otomatis.
- **Notifikasi push lewat Firebase Cloud Messaging** (Fase D; diizinkan pemilik proyek 1 Des 2026). Pengumuman yang diterbitkan dikirim ke semua warga aktif (sekali per pengumuman lewat `announcements.push_sent_at`, jadi edit tidak mengirim ulang); pesan baru di grup (anggota lain) dan saluran "Pengumuman RT" juga memicu notifikasi, "Obrolan Warga" tidak. Isi pesan chat tidak dikirim, hanya nama pengirim dan nama kanal. Server: migrasi `0010` (`device_tokens`, `announcements.push_sent_at`), `POST`/`DELETE /api/v1/devices`, pengirim FCM HTTP v1 tanpa dependensi baru (`src/lib/push.ts`, JWT RS256 lewat `node:crypto`), env opsional `FCM_SERVICE_ACCOUNT_JSON`; tanpa env itu notifikasi mati. Token dibuang saat keluar, saat akun dihapus, dan bila FCM menolaknya. Mobile: dependensi baru `firebase_core` dan `firebase_messaging`, kunci Firebase lewat `--dart-define` (tanpa `google-services.json`), perangkat didaftarkan saat masuk dan dilepas saat keluar, izin `POST_NOTIFICATIONS` ditambahkan di `prepare_platforms.sh`, CI membaca 4 variabel `FIREBASE_*`. Tes: 12 tes server baru, 7 tes mobile baru. **Belum diuji dengan Firebase sungguhan dan di perangkat**; migrasi 0010 belum diterapkan ke database. Belum ada: iOS (butuh kunci APNs) dan notifikasi saat aplikasi di layar depan.

### Diubah
- Rencana baru `docs/RENCANA-PENDAFTARAN-USAHA.md` (usulan, belum ada kode).
- `docs/RENCANA-TAHAP-2.md`: catatan serah terima CCTV 3 Des 2026.
- README, AGENTS.md, dan `docs/RENCANA-TAHAP-2.md`: Tailscale dipilih untuk menonton CCTV dari luar rumah; panduan baru `docs/PANDUAN-CCTV-TAILSCALE.md`.
- `docs/RENCANA-TAHAP-2.md`: tes RTSP kamera uji ditandai berhasil (H264).
- `docs/RENCANA-TAHAP-2.md`: pencadangan kunci, foto laporan, cadangan database, ulasan keamanan, dan tinjauan `/privasi` ditandai selesai (dikonfirmasi pemilik proyek, 2 Des 2026).
- `docs/RENCANA-TAHAP-2.md`: catatan serah terima untuk data privat warga dan CCTV yang dijeda.
- `docs/RENCANA-TAHAP-2.md`: notifikasi push dan ketuk notifikasi ke chat ditandai sudah diuji (dikonfirmasi pemilik proyek, 2 Des 2026); iOS masih menunggu kunci APNs.
- `docs/RENCANA-TAHAP-2.md` dan `docs/KEPATUHAN-DAN-KEAMANAN.md`: migrasi 0012-0013 diterapkan ke database pengembangan, tipe kamera uji, dan tujuan pengumpulan NIK/KK dicatat.
- Pemeriksaan sandi saat ini (ganti sandi/hapus akun) dipindah ke fungsi bersama `checkCurrentPassword` di `src/lib/resident-auth.ts` agar web dan API mobile memakai aturan dan pembatasan yang sama.

### Keamanan
- Atur ulang sandi warga oleh pengurus kini **menghapus data privat** warga itu, agar sandi sementara tidak bisa dipakai pengurus untuk melihat NIK/KK.
- Pelaporan pesan chat dibatasi 20 per jam per warga (HTTP 429) agar antrean moderasi tidak dibanjiri.

### Ditambahkan
- **Profil di aplikasi mobile**: tombol "Data saya dan ganti sandi" di tab Akun (ubah blok, nomor rumah, RT/RW, tampil di direktori; ganti sandi). Server: `GET` dan `PUT /api/v1/account`, `POST /api/v1/account/password` (validasi sama dengan form web lewat `parseProfile`/`parsePasswordChange`; ganti sandi memakai pembatasan laju yang sama seperti login; dicatat di audit; hash sandi tidak pernah dikirim). Hapus akun tetap lewat web. Tes: 9 tes server baru, 3 tes mobile baru.
- **Ikon dan splash screen aplikasi** (siluet kota senja, hijau merek): gambar dibuat `mobile/tool/make_icons.py` ke `mobile/assets/icon/`; diterapkan saat build lewat `tool/prepare_platforms.sh` memakai paket dev `flutter_launcher_icons` dan `flutter_native_splash` (hanya alat build, tidak masuk aplikasi). Sudah dicoba membuat ikon dan splash di proyek sementara; **belum dilihat di perangkat**.
- **Animasi jalan di bagian bawah web**: mobil dan sepeda melintas di atas footer halaman publik (CSS murni, komponen `RoadScene`), dekoratif (tersembunyi dari pembaca layar) dan berhenti bila pengguna memilih "kurangi gerakan".
- **Fase D (mobile), langkah 3: direktori warga dan info grup di aplikasi**. Server: `GET /api/v1/directory?q=` (warga login; hanya `user_id`, nama, dan blok warga yang setuju tampil; maks. 100; lingkungan dan wildcard pencarian ditangani seperti di web). Mobile: tombol **Direktori warga** di tab Chat (cari nama/blok) dan tombol **Info grup** di ruang obrolan grup (daftar anggota; pemilik: lihat kode gabung, buat kode baru, keluarkan anggota; semua anggota: keluar dari grup, dengan konfirmasi). Tanpa dependensi baru dan tanpa perubahan skema. Tes: 3 tes server baru, 5 tes mobile baru.
- **Fase D (mobile), langkah 2: chat warga di aplikasi**. Tab **Chat** (menggantikan tab Lapor; form lapor kini dibuka dari tombol "Buat laporan" di Beranda/Laporan): daftar saluran dan grup dengan jumlah belum dibaca, ruang obrolan (pesan terbaru di bawah, polling 4 detik hanya saat aplikasi di layar depan, "Muat pesan lebih lama"), kirim pesan, tekan lama untuk hapus (milik sendiri; pengurus semua) atau laporkan ke pengurus, keterangan saat dibisukan atau saluran khusus pengurus, buat grup (menampilkan kode gabung), dan gabung grup dengan kode. Sesi yang ditolak server (401) mengembalikan ke form masuk. Memakai API chat yang sudah ada tanpa perubahan di server. 12 tes baru (63 total; `flutter analyze` bersih).
- **Fase D (mobile), langkah 1: login warga di aplikasi**. Server: `POST /api/v1/auth/login` (nomor HP + sandi, membalas token sesi; aturan dan pembatasan percobaan sama dengan web lewat fungsi bersama `authenticateResident`), `GET /api/v1/auth/me`, dan `getMember` kini menerima `Authorization: Bearer <token>` selain cookie (admin tetap hanya cookie). Mobile: tab **Akun** (form masuk, profil, keluar), token disimpan di penyimpanan aman perangkat (`flutter_secure_storage`, dependensi baru untuk menyimpan token di Keystore/Keychain), sesi dipulihkan saat aplikasi dibuka (token ditolak server dibuang; gangguan jaringan tidak membuang token), pendaftaran dengan kode undangan membuka `/daftar` di web. Token stateless, jadi "keluar" hanya membuangnya dari perangkat (berlaku maksimal 7 hari). Tes: 8 tes server baru, 12 tes mobile baru (63 total; `flutter analyze` bersih).
- **Fase E (keamanan dan kepatuhan), tahap pertama**: dokumen `docs/KEPATUHAN-DAN-KEAMANAN.md` (pemetaan UU PDP ke fitur dan celahnya, langkah cadangan dan uji pemulihan, draf prosedur insiden, panduan database produksi terpisah; perlu ditinjau pihak hukum). Header keamanan di semua respons (`nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, HSTS; `X-Powered-By` dimatikan). Tes header dan batas laporan.
- **Ekspor data warga terbatas** (Fase B): tombol "Unduh CSV (sesuai filter)" di `/admin/warga` (POST `/admin/warga/ekspor`). Hanya admin lingkungan dan super admin (pengurus biasa tidak); kolom nama, nomor HP, blok, nomor rumah, RT, RW, peran, status, tanggal bergabung (tanpa NIK/KK); maksimal 5000 baris; setiap unduhan dicatat di `audit_logs` (`resident.export`: jumlah baris dan filter status, tanpa kata kunci). Sel yang diawali `= + - @` diberi tanda petik agar tidak dieksekusi sebagai rumus (karena itu nomor HP berawalan `+` tampil dengan `'` di depannya). Tes `csvCell`, `toCsv`, `canExportResidents`.
- **Direktori warga** (`/direktori`, hanya untuk warga yang login): daftar warga aktif yang memilih tampil (`show_in_directory`), dengan pencarian nama/blok. Hanya nama dan blok yang ditampilkan; nomor HP, nomor rumah, dan RT/RW tidak pernah ikut. Tautan di footer. Tes `parseDirectoryQuery`.
- **Kebijakan retensi chat** (Fase C): `npm run chat:purge` menghapus permanen pesan aktif yang lebih tua dari 365 hari (`--days=N`, minimal 30) dan pesan yang sudah dihapus lebih dari 30 hari; pesan dengan laporan belum ditinjau tidak dihapus. Default hanya menghitung (dry-run); `--apply` untuk menghapus. Dijalankan manual (tanpa proses terjadwal, sesuai aturan persetujuan). Bagian "Chat warga" ditambahkan ke `/privasi` (grup privat tidak dibaca pengurus, masa simpan pesan). Tes `parseArgs`.
- **Moderasi chat** (Fase C): menu CMS **Moderasi chat** (`/admin/chat`) berisi antrean pesan yang dilaporkan warga (hanya teks pesan yang dilaporkan, tanpa konteks percakapan dan tanpa identitas pelapor, sehingga grup privat tetap tidak dibaca pengurus). Pengurus dapat menghapus pesan, menandai "tidak melanggar", membisukan pengirim 1/7/30 hari (sesuai hak `canManageMember`), dan membuka bisu; semuanya dicatat di `audit_logs`. Warga yang dibisukan tidak bisa mengirim pesan (API menjawab 403, ruang obrolan menampilkan keterangan). Migrasi `0009_chat_moderation.sql`; jalankan `npm run db:migrate`. Tes `parseMuteDays` dan `isMuted`.
- **Fase C (langkah 3): grup warga**. Migrasi `0008_chat_group_code.sql` (kode gabung per grup). API: `POST /chat/groups` (maks 5 grup per warga), `POST /chat/groups/join` (kode salah dibatasi 8x/jam), `GET channels/{id}/info`, `POST channels/{id}/leave`, `POST channels/{id}/join-code` (kode baru), `DELETE channels/{id}/members/{userId}`. Web: form buat/gabung di `/chat` dan halaman `/chat/[id]/info` (anggota, kode, keluarkan, keluar). Maks 100 anggota; bila pemilik keluar, kepemilikan pindah ke anggota terlama; grup kosong dihapus. Pengurus tidak membaca atau mengelola grup privat.
- **Fase C (langkah 2): tampilan chat web**: `/chat` (daftar percakapan + jumlah belum dibaca) dan `/chat/[id]` (ruang obrolan dengan polling 4 detik saat tab terlihat, kirim, hapus pesan sendiri/oleh pengurus, laporkan pesan). Menu "Chat" muncul untuk warga yang login (menu atas, navigasi bawah ponsel menggantikan "Laporan", footer).
- **Fase C (langkah 1): fondasi chat** (belum ada tampilan). Migrasi `0007_chat.sql`; API `/api/v1/chat` untuk warga login: `GET channels`, `GET/POST channels/{id}/messages` (polling lewat `after=seq`), `POST channels/{id}/read`, `DELETE messages/{id}`, `POST messages/{id}/report`. Dua saluran otomatis per lingkungan (Pengumuman RT = hanya pengurus menulis; Obrolan Warga), batas 10 pesan/menit, pesan maks 2000 karakter, hapus pesan oleh pengurus dicatat di audit. Pembungkus `withMember` di `src/lib/api.ts`. Tes `chat.test.ts` (136 tes total). **Jalankan `npm run db:migrate` sebelum memakai.**
- **Atur ulang sandi warga oleh pengurus**: tombol di detail warga (`/admin/warga/[id]`) membuat sandi sementara 10 karakter yang tampil sekali; hanya untuk akun yang boleh dikelola (aturan `canManageMember`), dicatat di `audit_logs` (`member.password_reset`). Tes `generateTempPassword`.
- CI mobile: APK Android otomatis diunggah ke **GitHub Release** (tag `android-build-N`) pada push ke `main`/jalan manual (bukan PR), sehingga ada tautan unduhan tetap yang tidak kedaluwarsa. Job `build-android` mendapat izin `contents: write`.
- **Fase B: login warga dan data warga** (lihat `docs/RENCANA-TAHAP-2.md`):
  - Pendaftaran warga dengan **kode undangan** dari pengurus (`/daftar`, tautan `?kode=`), login dengan nomor HP + sandi (`/masuk`), halaman `/akun` (ubah data, ganti sandi, hapus akun dengan anonimisasi), `/privasi` (draf kebijakan privasi).
  - Migrasi `0006_residents.sql`: `invite_codes`, `residents`, `auth_attempts`.
  - CMS: menu **Data warga** (daftar, cari, detail dengan pencatatan akses, tangguhkan/aktifkan, ubah peran sesuai hak) dan **Kode undangan** (buat dengan batas pakai/masa berlaku, salin kode atau tautan, nonaktifkan).
  - Pembatasan percobaan login per akun dan per IP untuk warga dan admin, serta tebak kode undangan per IP (catatan disimpan sebagai hash).
  - Menu publik menampilkan "Masuk" atau "Akun saya"; navigasi bawah ponsel menjadi 5 item.
  - Tes baru untuk kode undangan, validasi pendaftaran/profil/sandi, pembatasan laju, dan hak kelola anggota (total 112).
- **Sistem versi dan update wajib aplikasi mobile**: endpoint `GET /api/v1/app-version?platform=&build=`; tabel `app_releases` (migrasi `0005_app_releases.sql`, tingkat platform tanpa `community_id`); menu admin **Rilis aplikasi** (khusus `super_admin`: tambah, ubah, aktif/nonaktif, hapus, uji tautan); di aplikasi, `UpdateGate` mengunci layar bila ada rilis wajib dan menampilkan dialog bila opsional; gagal memeriksa tidak mengunci pengguna.
- CI mobile: nomor build = `github.run_number` (diteruskan ke `--build-number` dan `--dart-define=BUILD_NUMBER`), nama artefak memuat nomor build, ringkasan job berisi langkah rilis; dukungan kunci tanda tangan Android tetap lewat GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, dst.) di `prepare_platforms.sh`.
- Tes: web (endpoint versi, validasi rilis; total 77) dan Flutter (klien API, `UpdateGate` wajib/opsional/gagal/build 0).
- **Halaman publik daftar laporan** `/laporan`: kartu laporan dengan filter status dan jenis; beranda menampilkan 3 laporan terbaru. Hanya laporan yang **disetujui pengurus** (tombol "Tampilkan ke publik" di detail laporan) dan tidak ditolak yang tampil; nama dan nomor pelapor tidak pernah dimuat ke halaman publik.
- Migrasi `0004_reports_public.sql`: kolom `reports.is_public` (bawaan tidak publik).
- **Tema Jakarta**: langit senja dengan siluet kota (Monas, Wisma 46, gedung-gedung) di hero beranda dan halaman login, serta garis siluet tipis di atas footer (`public/jakarta-skyline.svg`).
- **Laporan warga**: halaman publik `/lapor` (tanpa login; nama dan nomor HP opsional) dan menu "Laporan warga" di panel admin (daftar dengan filter status, detail, ubah status Baru/Diproses/Selesai/Ditolak, tombol hubungi pelapor via WhatsApp, tile "Laporan baru" di ringkasan).
- Migrasi `0003_reports.sql`: tabel `reports` dan tipe `report_status`.
- Anti-spam laporan: kolom jebakan bot dan batas 5 laporan per jam per jaringan (disimpan sebagai hash IP + rahasia server, bukan IP asli).
- `NEXT_DIST_DIR` (opsional) agar `next build` tidak bentrok dengan `next dev`: `NEXT_DIST_DIR=.next-check npm run build`.
- **Panel admin (CMS)** di `/admin`: login email + sandi, ringkasan, kelola usaha (tambah, ubah, tayangkan/sembunyikan, hapus), pengumuman, dan agenda. Semua aksi dicatat di `audit_logs`.
- Migrasi `0002_admin_auth.sql`: kolom `users.password_hash` (scrypt dari `node:crypto`, tanpa dependensi baru).
- Skrip `npm run admin:create` untuk membuat admin pertama (sandi diketik tersembunyi di terminal).
- Sesi login stateless (cookie HttpOnly bertanda tangan HMAC, 7 hari) dengan variabel baru `AUTH_SECRET`; otorisasi dicek ulang ke database di setiap halaman dan aksi.
- Agenda tampil di beranda; kategori dengan jumlah usaha; favicon.
- Unit test baru: sandi, sesi, validasi, otorisasi, format (total 62 tes web).

### Ditambahkan
- **Aplikasi mobile dibuat seperti web**: navigasi bawah (Beranda, Usaha, Laporan, Lapor); Beranda memuat profil lingkungan, kategori, pengumuman, agenda, laporan terbaru, dan usaha terpopuler; Usaha dengan filter kategori dan jam buka di detail; daftar laporan warga dengan filter status/jenis; form lapor (nama dan nomor HP opsional) dengan validasi di aplikasi dan server. Login warga di aplikasi menyusul (Fase D).
- API publik baru (tanpa mengubah yang lama): `GET /api/v1/home`, `GET /api/v1/categories`, `GET /api/v1/businesses/{slug}`, `GET` dan `POST /api/v1/reports`. Logika kirim laporan dipakai bersama oleh form web dan API (`src/lib/reports.ts`). Tes baru (total web 126).
- `mobile/tool/create-keystore.ps1` untuk membuat kunci tanda tangan Android tetap (sandi diketik, tidak lewat chat).
- Flutter SDK 3.50.1 dipasang di folder sementara untuk menjalankan `flutter analyze` dan `flutter test` secara lokal: **tanpa masalah, 39 tes lolos** (sebelumnya Flutter hanya diuji di CI).

### Diperbaiki
- **Build APK gagal setelah `image_picker` ditambahkan**: tugas `lintVitalAnalyzeRelease` crash di `image_picker_android` ("Unexpected failure during lint analysis of ExifDataCopier.java", bug lint). `mobile/tool/prepare_platforms.sh` kini menambah blok di `android/build.gradle.kts` yang menonaktifkan tugas `lintVital*` di semua subproyek. `flutter analyze` dan `flutter test` tetap berjalan. **Belum dicoba membangun APK sungguhan** (tidak ada Android SDK di komputer ini); skrip hanya diperiksa sintaksnya.
- **Migrasi `0010` gagal diterapkan** sehingga notifikasi push tidak pernah bisa jalan: `0001_init` sudah membuat tabel `device_tokens` (kerangka), jadi `CREATE TABLE` di `0010` error "sudah ada", dan `npm run db:migrate` berhenti di sana (0011 ikut tidak terpasang). `0010` kini mengubah tabel yang ada (menambah `community_id`, `updated_at`, `announcements.push_sent_at`). Migrasi ini tidak pernah tercatat berhasil di database mana pun, sehingga mengubahnya tidak mengganggu riwayat. Diuji di database pengembangan dalam transaksi yang di-rollback (termasuk simpan token ulang lewat `ON CONFLICT`).
- **Update APK tidak bisa menimpa versi terpasang** (harus hapus lalu pasang ulang): build CI memakai kunci debug acak yang berbeda tiap build. Kini build Android **gagal** bila 4 GitHub Secret kunci belum diatur, APK diverifikasi dengan `apksigner` (gagal bila masih kunci debug), dan sidik jari SHA-256 dicetak di ringkasan job.
- Bug aplikasi mobile: `setState(() => _future = ...)` mengembalikan Future dan memicu assertion di mode debug (ditemukan oleh tes yang baru bisa dijalankan); diganti blok.
- Aplikasi Android "tidak terhubung": build CI memakai alamat palsu `https://example.invalid` bila variabel `API_BASE_URL` kosong, dan pesan error tidak menyebut penyebabnya. Kini build Android/iOS **gagal dengan pesan jelas** bila `API_BASE_URL` kosong atau bukan https, dan layar error aplikasi menampilkan alamat server serta penyebab (waktu habis, host tidak ditemukan, kode HTTP). Tes ditambahkan.
- Workflow `mobile.yml` tidak valid YAML (baris pembaca versi memuat `version: ` di teks biasa) sehingga GitHub menolak menjalankannya; diganti blok skrip `run: |`. Kedua workflow kini divalidasi dengan parser YAML sebelum di-commit.
- Pesan "Database belum siap" kini menampilkan **penyebab asli dan petunjuk perbaikan** saat mode pengembangan (mis. pool sesi Supabase penuh, sandi salah, tabel belum ada), dan `/api/v1/health` menyertakan `detail` di mode pengembangan; di produksi tetap pesan umum (detail ada di log). Tes ditambahkan (total 83).
- Koneksi database gagal (`EMAXCONNSESSION`) bila memakai Supabase Session pooler port 5432: dokumentasi kini menyarankan Transaction pooler port 6543; skrip `db:migrate`, `db:seed`, dan `admin:create` memakai `prepare: false` agar kompatibel dengan pooler tersebut.

### Diubah
- **Redesain tampilan (portal publik dan CMS)**: font Plus Jakarta Sans (`next/font`), sistem desain baru (warna, bayangan, ikon SVG `Icon`), menu aktif (`NavLink`), navigasi bawah di ponsel (`BottomNav`), tile aksi cepat di beranda; CMS: sidebar berikon dengan grup menu dan laci menu di ponsel (`AdminShell`), ringkasan baru (sapaan, kartu statistik berikon, "Perlu perhatian", aksi cepat, linimasa aktivitas), tabel, form, dan halaman login yang lebih rapi. Tes `isActivePath` ditambahkan (total 87).
- Rencana kerja Tahap 2 (login dan data warga, chat saluran/grup, mobile, keamanan) ditulis di `docs/RENCANA-TAHAP-2.md` beserta keputusan yang dibutuhkan.
- Deploy: `vercel.json` (region fungsi `hnd1`/Tokyo, dekat database Supabase), panduan environment variable Vercel (`DATABASE_URL`, `DEFAULT_COMMUNITY_SLUG`, `AUTH_SECRET`) di README dan panduan pemula.
- Mobile: `ApiClient` membuang garis miring di akhir `API_BASE_URL` (mencegah alamat `//api/v1`), disertai tes.
- Mobile: impor `package:flutter/material.dart` diganti `package:material_ui/material_ui.dart` (paket `material_ui ^1.11.1` ditambahkan) karena `material.dart` dinyatakan deprecated di Flutter 3.50 dan membuat `flutter analyze` gagal di CI. SDK minimum mobile naik ke Dart 3.13 (Flutter 3.47+). Belum diverifikasi: Flutter tidak terpasang di mesin ini, jadi hasilnya baru terlihat di CI.
- Tampilan portal didesain ulang: header, hero dengan pencarian, kategori, kartu usaha dengan avatar, kotak tanggal agenda, halaman detail dua kolom, jam buka menandai hari ini, ukuran teks dan tombol lebih besar.
- Halaman publik dipindah ke route group `src/app/(public)/` agar panel admin punya kerangka tampilan sendiri (URL tidak berubah).
- Pesan validasi membedakan "wajib diisi" dan "minimal N karakter".
- Seed: menambah 3 agenda contoh (relatif terhadap hari ini).
- Form admin memulihkan isian (kecuali sandi) setelah error validasi.

### Keamanan
- Kode undangan 8 karakter dari 32 huruf/angka (sekitar 10^12 kemungkinan), dipakai dalam transaksi dengan penguncian baris sehingga batas pemakaian tidak bisa dilewati oleh pendaftaran serentak; percobaan kode salah dibatasi per IP.
- Login memverifikasi hash walau akun tidak ada (menyamarkan waktu respons) dan menunda 0,5 detik saat gagal. Belum ada pembatasan percobaan per IP; tambahkan sebelum dipakai publik.
- Daftar laporan publik diuji di Chrome: laporan belum disetujui/ditolak tidak tampil, data pelapor tidak bocor di HTML, filter dan parameter ngawur aman, setujui/sembunyikan di admin berefek ke halaman publik.
- Laporan warga: data pelapor minimal dan opsional, hanya terlihat pengurus; alur lapor dan ubah status diuji end-to-end di Chrome terhadap Supabase, termasuk kolom jebakan dan batas kiriman.
- Nomor WhatsApp divalidasi dan dinormalkan; semua input admin divalidasi di server.
- Aplikasi mobile Flutter di `mobile/`: daftar usaha, pencarian, detail usaha, tombol WhatsApp; memakai API `/api/v1/businesses`. Alamat API diatur lewat `--dart-define=API_BASE_URL`.
- Unit test Flutter (`mobile/test/`): model, format, klien API (HTTP palsu), dan widget layar daftar/detail.
- Unit test web dengan Vitest (`tests/`): helper format, `GET /api/v1/businesses`, `GET /api/v1/health`; skrip `npm test`. Dependensi dev baru: `vitest` (runner tes ringan, tanpa konfigurasi rumit).
- GitHub Actions: `.github/workflows/mobile.yml` (analyze, test, build APK Android, build iOS tanpa signing) dan `web.yml` (typecheck, test, build).
- `mobile/tool/prepare_platforms.sh`: membuat folder `android/` dan `ios/` lewat `flutter create` serta menambah izin INTERNET.

### Diuji
- Web: `npm test` (62 tes), `npm run typecheck`, dan `npm run build` lolos.
- Alur panel admin diuji end-to-end di Chrome (Playwright, skrip di luar repo) terhadap database Supabase: akses tanpa login dialihkan, login salah/benar, tambah/ubah validasi/sembunyikan/hapus usaha, pengumuman, agenda, tampil di portal publik, dan keluar.
- Flutter **belum dijalankan secara lokal** (SDK Flutter tidak terpasang di mesin ini); analyze, test, dan build mobile baru akan diverifikasi saat workflow GitHub Actions pertama berjalan.

## [0.2.0] - 2026-11-27

### Ditambahkan
- Proyek Next.js 15 (App Router, TypeScript) siap deploy ke Vercel.
- Halaman: beranda, direktori usaha (pencarian + filter kategori), detail usaha (jam buka, tombol WhatsApp), halaman 404.
- API: `GET /api/v1/businesses` dan `GET /api/v1/health`.
- Lapisan database `src/lib/db.ts` dan `src/lib/queries.ts` (query berparameter).
- Skrip `npm run db:migrate` (pelacak migrasi lewat tabel `schema_migrations`) dan `npm run db:seed`.
- Data contoh `db/seed.sql` (semua fiktif, aman dijalankan berulang).
- Panduan pemula `docs/PANDUAN-PEMULA.md`.

### Diubah
- Struktur repositori: aplikasi web dipindah ke root (bukan `apps/web/`) agar mudah dideploy ke Vercel; Flutter direncanakan di `mobile/`.
- `README.md`, `AGENTS.md`, dan `docs/DATABASE.md` diperbarui sesuai struktur dan hosting baru.

### Diuji
- Migrasi dan seed pada PostgreSQL 16 + PostGIS (dijalankan dua kali, idempoten); `npm run typecheck` dan `npm run build` lolos; halaman, pencarian, filter, API, 404, dan mode tanpa database sudah dicoba.

## [0.1.0] - 2026-11-27

### Ditambahkan
- Dokumentasi awal: `README.md`, `AGENTS.md`, `CLAUDE.md`, `CHANGELOG.md`, `LICENSE` (MIT).
- Skema database awal `db/migrations/0001_init.sql`: wilayah, lingkungan, pengguna, keanggotaan, kategori, usaha, jam buka, foto, ulasan, pengumuman, agenda, favorit, token perangkat, dan audit log.
- Dokumen rancangan database `docs/DATABASE.md` beserta ERD.
