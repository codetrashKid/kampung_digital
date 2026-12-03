# AGENTS.md: Aturan untuk AI Coding Assistant

File ini adalah sumber kebenaran tentang cara bekerja di repositori ini. **Baca seluruhnya sebelum mengubah apa pun**, dan perbarui bila ada keputusan baru.

## Gambaran proyek

Kampung Digital (nama sementara): portal web + (nanti) aplikasi mobile yang menghubungkan warga dan usaha lokal dalam satu lingkungan, plus pengumuman dan agenda. **Multi-lingkungan sejak awal** agar bisa diskalakan ke seluruh Indonesia.

- Web dan API: Next.js 15 (App Router, TypeScript) di root repositori, kode di `src/`
- Mobile: Flutter, di `mobile/` (versi awal ada; `android/` dan `ios/` dibuat oleh `mobile/tool/prepare_platforms.sh`, tidak di-commit)
- Database: PostgreSQL (+ PostGIS), migrasi di `db/migrations/`
- Target hosting: **Vercel (gratis) untuk web, Neon/Supabase (gratis) untuk database**
- Detail database: `docs/DATABASE.md`. Panduan pemula: `docs/PANDUAN-PEMULA.md`

## Langkah wajib untuk SETIAP perubahan

1. **Pahami konteks**: baca `README.md`, file ini, dan `docs/DATABASE.md` bila menyentuh data.
2. **Kerjakan perubahan kecil dan terfokus**; satu tujuan per perubahan.
3. **Perbarui `CHANGELOG.md`** di bagian `[Belum dirilis]` dengan kategori yang sesuai (Ditambahkan/Diubah/Diperbaiki/Dihapus/Keamanan). Saat rilis, pindahkan ke versi bernomor beserta tanggal dan naikkan `version` di `package.json`.
4. **Perbarui `README.md`** jika fitur, cara menjalankan, struktur folder, atau teknologi berubah.
5. **Perbarui `docs/DATABASE.md`** jika skema berubah, dan tambahkan migrasi baru (lihat aturan database).
6. **Jalankan `npm run typecheck`, `npm test`, dan `npm run build`** (bila `npm run dev` sedang jalan, build dengan `NEXT_DIST_DIR=.next-check` agar folder `.next` tidak rusak) (untuk perubahan di `mobile/`: `flutter analyze` dan `flutter test`) sebelum menyatakan selesai. Jangan klaim berhasil jika belum dijalankan; jika tidak bisa dijalankan, katakan apa adanya.
7. **Pesan commit** memakai Conventional Commits: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.

## Aturan arsitektur

- **Multi-tenant**: setiap data milik lingkungan punya `community_id`. Setiap query ke tabel ber-`community_id` **wajib** memfilternya. Dilarang menaruh nama, slug, atau konfigurasi satu lingkungan secara hardcode di kode. Lingkungan aktif saat ini dibaca dari `getCurrentCommunity()` di `src/lib/queries.ts` (env `DEFAULT_COMMUNITY_SLUG`); nanti diganti berdasarkan subdomain.
- **Satu API untuk dua klien**: web dan Flutter memakai API yang sama, berversi (`/api/v1/...`). Jangan membuat logika bisnis ganda di klien. Jangan mengubah bentuk respons API versi yang sudah ada; buat `/api/v2` bila perlu.
- **Akses database hanya lewat `src/lib/db.ts`** (`getDb()`); query diletakkan di `src/lib/queries.ts` (publik), `src/lib/admin-queries.ts` (panel admin), dan `src/lib/resident-queries.ts` (warga, kode undangan, pembatasan laju). Gunakan tagged template ``sql`...` `` dengan nilai berparameter. **Dilarang** menyusun SQL dengan penggabungan string dari input pengguna.
- **Next.js 15**: `params` dan `searchParams` adalah `Promise` (gunakan `await`). Halaman yang membaca database memakai `export const dynamic = "force-dynamic"` (atau `revalidate` yang disengaja) agar build tidak mengakses database.
- **Validasi input** di sisi server untuk semua endpoint. Jangan percaya data dari klien; batasi `limit` dan panjang input.
- **Otorisasi** dicek di server (`requireAdmin()` di setiap halaman dan server action admin; jangan mengandalkan layout saja) berdasarkan peran di `community_members` (`warga`, `penjual`, `pengurus`, `admin_lingkungan`) dan `users.platform_role`.
- **Ramah hosting gratis/serverless**: jangan menulis file ke disk server (Vercel hanya-baca), jangan mengandalkan proses yang berjalan lama atau state di memori. Foto/file disimpan di object storage; database hanya menyimpan URL.
- Aplikasi harus tetap bisa di-build dan dijalankan **tanpa** `DATABASE_URL` (menampilkan petunjuk, bukan crash).

## Aturan database

- Perubahan skema **hanya lewat migrasi baru** bernomor berurutan (`0002_...`, `0003_...`). **Jangan mengedit migrasi yang sudah ada.** Migrasi dijalankan manual lewat `npm run db:migrate`, **bukan** saat build di Vercel.
- Primary key memakai UUID. Tabel data pengguna memakai soft delete (`deleted_at`) dan kolom `created_at`/`updated_at`.
- Tambahkan indeks untuk kolom yang sering difilter atau diurutkan.
- Data contoh (`db/seed.sql`) harus fiktif dan idempoten.
- Jangan menjalankan perintah destruktif (DROP, TRUNCATE, DELETE massal) tanpa persetujuan eksplisit pemilik proyek.

## Aturan kode dan konvensi

- Bahasa antarmuka pengguna: **Bahasa Indonesia**. Nama variabel, fungsi, tabel, dan kolom: **bahasa Inggris**. Komentar dan dokumentasi: Bahasa Indonesia.
- TypeScript mode ketat; hindari `any`. Alias impor `@/` menunjuk ke `src/`.
- Utamakan solusi sederhana. Jangan menambah dependensi besar tanpa alasan yang dicatat di pesan commit.
- Aksesibilitas: pengguna mencakup lansia; teks mudah dibaca, tombol besar, alur singkat.

## Keamanan dan privasi

- **Jangan pernah** meng-commit rahasia (`.env.local`, kunci API, token, connection string). Perbarui `.env.example` (tanpa nilai asli) saat menambah variabel baru, dan dokumentasikan di README.
- Data pribadi (nama, nomor HP) dikumpulkan seminimal mungkin. Nomor WhatsApp usaha hanya ditampilkan atas persetujuan pemilik usaha.
- Hormati UU Pelindungan Data Pribadi (UU No. 27 Tahun 2022).
- Jangan menulis data pribadi asli ke log atau ke data contoh (seed).

## Yang TIDAK boleh dilakukan tanpa izin pemilik proyek

- Mengubah lisensi atau menghapus `LICENSE`.
- Mengganti stack utama (Next.js, Flutter, PostgreSQL).
- Menghapus atau menulis ulang riwayat migrasi.
- Menambah layanan berbayar atau mengirim data pengguna ke layanan pihak ketiga baru.

## Ruang lingkup saat ini

Sudah ada: login warga dengan kode undangan + data warga (Fase B), sistem rilis aplikasi dan update wajib, laporan warga (form publik + penanganan di admin), panel admin (usaha, pengumuman, agenda), beranda, direktori usaha (pencarian, kategori, detail, tombol WhatsApp), API baca, migrasi dan seed, aplikasi Flutter awal, unit test, CI GitHub Actions.
Berikutnya (Tahap 2, rencana rinci di `docs/RENCANA-TAHAP-2.md`; perbarui centangnya saat mengerjakan): chat saluran dan grup (Fase C), pendaftaran usaha oleh warga, edit jam buka, pembatasan percobaan login, notifikasi, pengembangan lanjut aplikasi Flutter.
Ditunda: pembayaran online, chat dalam aplikasi, iuran, surat pengantar, bank sampah.

## Catatan keputusan

Tambahkan keputusan penting di bawah ini (tanggal, keputusan, alasan singkat).

- 2026-11-27: PostgreSQL + PostGIS, satu skema multi-tenant dengan `community_id`, UUID sebagai primary key. Lihat `docs/DATABASE.md`.
- 2026-11-27: Lisensi MIT.
- 2026-11-27: Next.js di root repositori (bukan monorepo `apps/`) agar deploy Vercel sederhana; Flutter nanti di `mobile/`.
- 2026-11-27: Library database `postgres` (postgres.js) tanpa ORM dulu, supaya sederhana untuk pemula dan mudah dipindah.
- 2026-11-27: Unit test web memakai Vitest; mobile memakai `flutter test`. Folder `android/`/`ios/` dibuat CI lewat `flutter create` agar repo tetap kecil. Fitur baru wajib disertai tes.
- 2026-11-27: Login admin memakai email + sandi (scrypt `node:crypto`, sesi cookie HMAC stateless, `AUTH_SECRET`), bukan OTP, karena OTP butuh layanan SMS/WhatsApp pihak ketiga. OTP untuk warga menyusul setelah ada keputusan penyedia.
- 2026-11-27: Waktu pada form agenda dianggap WIB (UTC+7) dan ditampilkan dalam WIB; zona waktu per lingkungan belum didukung.
- 2026-11-27: Laporan warga memakai form publik tanpa login (nama/HP opsional) dengan anti-spam kolom jebakan + batas per jam berbasis hash IP, karena login warga (OTP) belum ada. Setelah OTP tersedia, pertimbangkan mewajibkan login.
- 2026-11-27: Laporan warga baru bersifat privat (`reports.is_public = false`); hanya yang disetujui pengurus tampil di `/laporan`, dan data pelapor tidak pernah ikut ke halaman publik. Alasan: form tanpa login rawan spam dan tuduhan.
- 2026-11-27: Tema visual "Jakarta" (siluet kota senja) pada hero dan login; aset di `public/jakarta-skyline.svg`, warna merek tetap hijau.
- 2026-11-27: Update wajib aplikasi: server menyimpan daftar rilis (`app_releases`, tingkat platform tanpa `community_id`, hanya `super_admin`); klien mengirim `platform` dan nomor build, server menjawab rilis aktif terbaru dan apakah ada rilis wajib di atas build klien. Klien gagal-terbuka (jika pengecekan error, aplikasi tetap jalan) dan melewati pengecekan pada build 0 (pengembangan). Nomor build = nomor run GitHub Actions. File APK tidak disimpan di server: admin mengisi tautan https unduhan.
- 2026-11-27: Update Android hanya bisa terpasang bila APK memakai kunci tanda tangan yang sama; kunci rilis tetap disuntik di CI lewat GitHub Secrets. iOS butuh TestFlight/App Store (akun Apple Developer) untuk distribusi ke pengguna.
- 2026-11-27: Login warga memakai **kode undangan dari pengurus + nomor HP + sandi** (bukan OTP; tanpa layanan pihak ketiga). Warga yang mendaftar dengan kode otomatis menjadi anggota aktif; pengurus bisa menangguhkan. Nomor HP belum diverifikasi (tidak ada OTP), jadi jangan dianggap bukti kepemilikan nomor.
- 2026-11-27: Data warga minimal (nama, nomor HP, blok/jalan, nomor rumah, RT/RW); tanpa NIK/KK. Hanya pengurus yang melihat nomor HP, dan setiap pembukaan detail dicatat di `audit_logs` (`resident.view`). Warga lain hanya (nanti) melihat nama + blok bila `show_in_directory`.
- 2026-11-27: Pembatasan percobaan login memakai tabel `auth_attempts` (hash kunci, tanpa state di server). Catatan lama belum dibersihkan otomatis; tambahkan pembersihan berkala (dengan persetujuan) bila tabel membesar.
- 2026-11-27: Hapus akun warga = anonimisasi (nama/nomor dikosongkan, profil alamat dihapus, keanggotaan ditangguhkan, `users.deleted_at` diisi); baris `users` tetap ada agar relasi lama tidak rusak. Akun `admin_lingkungan`/`super_admin` tidak bisa menghapus diri sendiri.
- 2026-11-27: Aplikasi mobile memakai API `/api/v1` yang sama dengan web (publik: home, categories, businesses, reports, app-version). Endpoint baru ditambahkan tanpa mengubah bentuk respons yang lama. Pengiriman laporan dari web dan mobile lewat satu fungsi (`submitPublicReport`) agar batas spam sama.
- 2026-11-27: Build Android di CI WAJIB memakai kunci tanda tangan tetap dari GitHub Secrets dan diverifikasi (`apksigner`); tanpa itu update tidak bisa menimpa. Kunci (`*.jks`) tidak boleh di-commit; cadangan disimpan pemilik proyek.
- 2026-11-30: Chat: semua warga aktif boleh membuat grup; saluran otomatis "Pengumuman RT" (hanya pengurus menulis) dan "Obrolan Warga"; real-time lewat polling (`after=seq`), tanpa layanan baru. Chat hanya menampilkan nama pengirim (tanpa nomor HP/alamat).
- 2026-11-30: Anggota grup chat bergabung lewat kode gabung dari pemilik grup (bukan pencarian warga). Pengurus tidak membaca/mengelola grup privat; moderasi grup lewat laporan pesan (CMS menyusul).
- 2026-11-30: Retensi chat: pesan aktif disimpan 365 hari, pesan yang dihapus warga/pengurus dihapus permanen setelah 30 hari, pesan dengan laporan belum ditinjau ditahan. Pembersihan lewat `npm run chat:purge` (dry-run default, `--apply` untuk menghapus) dijalankan manual oleh pemilik proyek karena menghapus data massal; penjadwalan otomatis menunggu persetujuan.
- 2026-11-30: Login mobile memakai token sesi yang sama dengan cookie web (HMAC stateless, 7 hari) dikirim lewat `Authorization: Bearer` dan disimpan di `flutter_secure_storage`; logika verifikasi login satu fungsi (`authenticateResident`) untuk web dan mobile. Konsekuensi: token tidak bisa dicabut dari server sebelum kedaluwarsa (penangguhan akun tetap berlaku karena keanggotaan dicek ulang di setiap request).
- 2026-12-01: Notifikasi push memakai Firebase Cloud Messaging (Google) atas izin eksplisit pemilik proyek. Data yang dikirim ke Google hanya token perangkat, judul pengumuman, nama pengirim, dan nama kanal; **isi pesan chat tidak pernah dikirim**. Server mengirim lewat FCM HTTP v1 dengan akun layanan (`FCM_SERVICE_ACCOUNT_JSON`), tanpa SDK admin; tanpa env itu fitur mati. Pengiriman dijalankan lewat `after()` agar jalan di Vercel. Notifikasi pengumuman dikirim sekali (`push_sent_at`).
- 2026-12-02: Foto lampiran laporan (maks 3, JPEG/PNG/WebP, maks 4 MB karena batas isi permintaan Vercel 4,5 MB) disimpan di **Supabase Storage bucket privat** (penyedia sama dengan database, diizinkan pemilik proyek), lewat REST tanpa SDK dan kunci `service_role` hanya di server. Klien mengecilkan foto (membuang EXIF) lalu mengunggah lewat `POST /api/v1/report-photos`; server memeriksa jenis dari isi file, membatasi 15 unggahan per jam per jaringan, dan memberi token HMAC yang dibutuhkan saat melampirkan. Foto tidak punya URL publik: hanya tautan bertanda tangan berumur 1 jam, ke pengurus atau ke publik bila laporan disetujui. Unggahan yang tidak dilampirkan belum dibersihkan otomatis.
- 2026-11-27: Jalankan `flutter analyze` dan `flutter test` sebelum menyatakan perubahan mobile selesai; SDK bisa dipasang di folder sementara (git clone flutter, channel stable) bila belum ada.
- 2026-12-02: Atas keputusan pemilik proyek, NIK dan nomor KK boleh disimpan sebagai data opsional (mengubah keputusan "tanpa NIK/KK" 2026-11-27). Dienkripsi di server (AES-256-GCM, `PRIVATE_DATA_KEY`, terikat ke pemilik) dan hanya ditampilkan ke pemiliknya setelah konfirmasi sandi. Dilarang menampilkannya di panel pengurus, ekspor, API lain, log, atau audit. Atur ulang sandi oleh pengurus dan hapus akun menghapusnya permanen. Pemegang database + kunci secara teknis tetap bisa membuka.
- 2026-12-02: CCTV hanya untuk pengurus. Situs menyimpan daftar kamera dan pengaturan rekam/masa simpan saja; video dan rekaman ditangani perangkat di lokasi (rencana: MediaMTX) karena Vercel dan penyimpanan gratis tidak sanggup. Sandi/kode verifikasi kamera tidak boleh disimpan di database. Layanan pihak ketiga untuk akses jarak jauh (mis. Tailscale, Cloudflare Tunnel) belum disetujui.
- 2026-12-03: Pemilik proyek memilih **Tailscale** untuk menonton CCTV dari luar rumah (mengubah catatan "belum disetujui" 2026-12-02). Video lewat jaringan Tailscale langsung dari perangkat perekam, bukan lewat situs; siaran MediaMTX tetap wajib bersandi, tanpa port forwarding dan tanpa Funnel. Paket Personal hanya untuk pemakaian non-komersial.
- 2026-12-03: Pendaftaran usaha oleh warga disetujui: maks 3 per warga, tampil setelah disetujui pengurus, perubahan isi diperiksa ulang (disembunyikan sementara), WhatsApp opsional dengan persetujuan. Lihat `docs/RENCANA-PENDAFTARAN-USAHA.md`.
- 2026-12-03: Siaran CCTV ditanam di panel pengurus lewat iframe bila alamatnya `https` (Tailscale **Serve**, hanya di dalam tailnet; Funnel tetap dilarang). Video tidak diproksi lewat situs dan sandi siaran tidak disimpan di situs.
