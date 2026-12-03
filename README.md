# Kampung Digital

> Nama proyek bersifat sementara dan bisa diganti kapan saja.

Portal web (dan nanti aplikasi mobile) yang menghubungkan warga dengan usaha dan jasa di lingkungannya, berikut pengumuman dan agenda kegiatan. Dirancang **multi-lingkungan** sejak awal, sehingga satu sistem bisa dipakai banyak kampung, perumahan, RT/RW, bahkan seluruh Indonesia.

**Status:** 🚧 Awal pengembangan (v0.2.0): portal web dasar sudah berjalan (beranda, direktori usaha, detail usaha, API). Aplikasi Flutter versi awal (daftar dan detail usaha) ada di `mobile/`.

## Yang sudah ada

- Beranda lingkungan: profil, pengumuman, usaha terpopuler
- Direktori usaha: pencarian nama, filter kategori, detail usaha, jam buka, tombol pesan via WhatsApp
- API JSON `/api/v1` (dipakai web dan aplikasi Flutter): `auth/login` + `auth/me` (login warga untuk mobile, token Bearer), `directory` (direktori warga, butuh login), `account` + `account/password` (profil dan ganti sandi, butuh login), `home`, `categories`, `businesses` (+ `businesses/{slug}`), `devices` (daftar/hapus token notifikasi perangkat, butuh login), `reports` (GET daftar publik, POST kirim laporan), `app-version` (cek update wajib), `health`
- **Panel admin (CMS)** di `/admin`: kelola usaha, pengumuman, agenda, dan laporan warga
- **Chat warga** (butuh login): `/chat` berisi saluran "Pengumuman RT" (hanya pengurus menulis) dan "Obrolan Warga"; pesan diperbarui berkala (polling). Jalankan `npm run db:migrate` agar tabel chat (migrasi 0007) ada. Warga bisa membuat grup dan mengundang tetangga lewat kode gabung (jalankan juga migrasi 0008). Admin lingkungan dapat mengunduh data warga sebagai CSV dari menu **Data warga** (dicatat di audit). Warga yang login juga bisa melihat **Direktori warga** (`/direktori`, hanya nama dan blok bagi yang memilih tampil). Pengurus memoderasi lewat menu **Moderasi chat** di CMS (hapus pesan yang dilaporkan, bisukan pengirim; migrasi 0009). Pesan lama dibersihkan manual dengan `npm run chat:purge` (hitung saja) atau `npm run chat:purge -- --apply` (hapus permanen; masa simpan 365 hari).
- **Laporan warga**: warga melapor di `/lapor` tanpa login, pengurus menindaklanjuti di panel, dan laporan yang disetujui tampil di `/laporan`
- **Akun warga dengan kode undangan**, data warga, dan pembatasan percobaan login
- **Data privat warga** (opsional): NIK dan nomor KK di `/akun/data-privat`, terenkripsi, hanya ditampilkan kepada pemiliknya (perlu `PRIVATE_DATA_KEY` dan migrasi 0012; lihat bagian *Data privat warga*)
- **Nomor darurat dan penting** (`/darurat`, migrasi 0014): tombol telepon dan WhatsApp besar, dikelola pengurus di `/admin/darurat`; API `GET /api/v1/emergency-contacts`. Jalankan `npm run db:migrate`. Di aplikasi mobile dibuka dari spanduk merah di Beranda, dan salinannya disimpan di HP agar tetap bisa dibuka tanpa internet
- **Pendaftaran usaha oleh warga** (`/akun/usaha`, migrasi 0015): paling banyak 3 usaha, tampil setelah disetujui pengurus (atau ditolak dengan alasan). Jalankan `npm run db:migrate` **sebelum deploy**, karena direktori usaha memakai kolom baru. Belum ada di aplikasi mobile
- **CCTV untuk pengurus** (`/admin/cctv`, migrasi 0013): daftar kamera, pilihan rekam, dan masa simpan; lihat bagian *CCTV*
- **Sistem rilis aplikasi**: pengecekan versi, update wajib/opsional, dikelola dari panel admin
- Tema visual Jakarta (siluet kota senja dengan Monas)
- Aplikasi mobile Flutter (Android dan iOS) seperti web: Beranda (pengumuman, agenda, laporan, usaha), Usaha (cari, kategori, jam buka, WhatsApp), Laporan warga (form Lapor dibuka dari tombol "Buat laporan"), tab Chat (saluran, grup, info grup, direktori warga, kirim pesan; butuh masuk), dan tab Akun (masuk warga dengan nomor HP + sandi, ubah data diri dan sandi; daftar lewat kode undangan di web). Ikon dan splash dibuat otomatis saat build (`mobile/tool/make_icons.py` bila desain diubah)
- Unit test web (Vitest) dan mobile (flutter test), dijalankan otomatis di GitHub Actions
- Skema database multi-lingkungan (PostgreSQL + PostGIS) beserta migrasi dan data contoh

## Teknologi

| Bagian | Teknologi |
|---|---|
| Web dan API | Next.js 15 (App Router) + TypeScript |
| Database | PostgreSQL (+ PostGIS), diakses dengan library `postgres` |
| Hosting web | Vercel (gratis) |
| Hosting database | Neon atau Supabase (gratis), terpisah dari web |
| Mobile | Flutter, di folder `mobile/` |
| Tes dan CI | Vitest, flutter test, GitHub Actions |

## Mulai cepat

Butuh Node.js 20.6 atau lebih baru dan sebuah database PostgreSQL. **Panduan langkah demi langkah untuk pemula ada di [docs/PANDUAN-PEMULA.md](docs/PANDUAN-PEMULA.md).**

```bash
npm install
cp .env.example .env.local      # lalu isi DATABASE_URL
npm run db:migrate              # membuat tabel
npm run db:seed                 # mengisi data contoh
npm run admin:create -- --email anda@contoh.com   # membuat admin (sandi ditanya)
npm run dev                     # buka http://localhost:3000, panel di /admin
```

Isi juga `AUTH_SECRET` di `.env.local` (minimal 32 karakter acak, perintah pembuatnya ada di `.env.example`); tanpa itu login admin dinonaktifkan.

Tanpa `DATABASE_URL`, aplikasi tetap berjalan dan menampilkan petunjuk pengaturan.

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan mode pengembangan |
| `npm run build` | Build produksi (dipakai Vercel) |
| `npm run typecheck` | Memeriksa tipe TypeScript |
| `NEXT_DIST_DIR=.next-check npm run build` | Build tanpa bentrok dengan `npm run dev` yang sedang jalan (Windows PowerShell: `$env:NEXT_DIST_DIR='.next-check'; npm run build`) |
| `npm test` | Menjalankan unit test web (Vitest) |
| `npm run admin:create -- --email ...` | Membuat/mengatur sandi admin lingkungan |
| `npm run db:migrate` | Menerapkan migrasi di `db/migrations/` |
| `npm run db:seed` | Mengisi data contoh dari `db/seed.sql` |

## Struktur repositori

```
.
├── src/
│   ├── app/            # Halaman dan API (routing berbasis folder)
│   │   ├── (public)/           # Beranda, direktori dan detail usaha
│   │   ├── admin/              # Panel admin (login + CMS)
│   │   └── api/v1/             # API JSON
│   ├── components/     # Komponen UI bersama
│   └── lib/            # db.ts, queries.ts, admin-queries.ts, auth/session/password, validation, format
├── db/
│   ├── migrations/     # Migrasi SQL berurutan (0001_init.sql, ...)
│   └── seed.sql        # Data contoh
├── public/             # Aset statis (jakarta-skyline.svg)
├── scripts/            # migrate.mjs, seed.mjs, create-admin.mjs
├── docs/               # DATABASE.md, PANDUAN-PEMULA.md
├── mobile/             # Aplikasi Flutter (lib/, test/, tool/)
├── tests/              # Unit test web (Vitest)
├── .github/workflows/  # CI: web.yml dan mobile.yml
├── AGENTS.md           # Aturan kerja untuk AI coding assistant
├── CLAUDE.md           # Penunjuk ke AGENTS.md untuk Claude Code
├── CHANGELOG.md        # Catatan setiap perubahan
└── LICENSE
```

## Rilis aplikasi dan update wajib

Aplikasi mobile menanyakan server setiap dibuka (`GET /api/v1/app-version?platform=android&build=12`).
- Ada rilis **wajib** yang lebih baru: layar aplikasi terkunci sampai pengguna menekan "Perbarui sekarang" (membuka tautan unduhan). Nomor darurat tetap bisa dibuka dari layar itu.
- Ada rilis **opsional**: muncul dialog "Pembaruan tersedia" yang bisa ditutup.
- Server tidak terjangkau atau error: aplikasi **tetap jalan** (supaya server mati tidak mengunci semua orang). Build pengembangan (`flutter run` biasa, build 0) tidak diperiksa.

**Cara menerbitkan versi baru (hanya `super_admin`):**
1. Ubah `version:` di `mobile/pubspec.yaml` bila perlu (mis. `0.2.0+1`), lalu `git push`. CI membangun aplikasi dengan **nomor build = nomor run GitHub Actions** (selalu naik). Nomor itu ada di nama artefak (`kampung-digital-apk-build-N`) dan di ringkasan job.
2. CI otomatis membuat **GitHub Release** `android-build-N` berisi APK. Salin tautan unduhan dari ringkasan job (atau klik kanan file APK di halaman Release > Salin alamat tautan). Catatan: bila repositori **privat**, tautan Release hanya bisa dibuka orang yang login dan punya akses; untuk dipakai pengguna umum, repositori/Release harus publik atau APK dihosting di tempat lain.
3. Buka **Panel Admin > Rilis aplikasi > Rilis baru**: pilih platform, isi versi, nomor build (sama dengan N di atas), tautan unduhan, dan catatan rilis. Centang **Update wajib** bila versi lama harus dikunci. Klik **Uji tautan** di daftar untuk memastikan unduhan berjalan **sebelum** mewajibkan.
4. Salah mewajibkan? Klik **Nonaktifkan** pada rilis itu; kunci langsung dicabut (hingga 1 menit karena cache).

**iOS:** file `.zip` hasil CI belum ditandatangani sehingga tidak bisa dipasang di iPhone. Untuk pengguna, build harus ditandatangani dan didistribusikan lewat TestFlight atau App Store (perlu akun Apple Developer berbayar, belum disiapkan). Tautan TestFlight/App Store itulah yang diisikan sebagai tautan unduhan rilis iOS.

### Kunci tanda tangan Android (wajib agar update bisa menimpa)
Android hanya mau memperbarui aplikasi bila APK baru ditandatangani **kunci yang sama** dengan yang terpasang. Tanpa kunci tetap, setiap build CI memakai kunci debug acak yang berbeda, sehingga update gagal ("aplikasi tidak terpasang") dan pengguna harus mencopot lalu memasang ulang. Karena itu **build Android di CI sengaja gagal** bila kunci belum diatur.

Satu kali saja, di komputer Anda (PowerShell, dari folder `mobile/`):
```
powershell -ExecutionPolicy Bypass -File tool\create-keystore.ps1
```
Skrip menanyakan sandi (tidak tampil), membuat `tool\keystore-out\release.jks` dan `keystore-base64.txt` (juga disalin ke papan klip), lalu menampilkan 4 GitHub Secret yang harus dibuat: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`kampung`), `ANDROID_KEY_PASSWORD` (sama dengan sandi keystore). Buat di GitHub: Settings > Secrets and variables > Actions > **Secrets**.

- **Simpan cadangan `release.jks` dan sandinya** di tempat aman (di luar repo). Bila hilang, update tidak bisa lagi menimpa versi lama.
- Folder keluaran dan berkas `*.jks` sudah di-ignore git; jangan pernah commit atau mengirimnya lewat chat.
- CI memverifikasi APK dengan `apksigner` dan mencetak **sidik jari SHA-256** di ringkasan job. Nilainya harus sama di setiap build.
- **Aplikasi yang sudah terpasang dari build lama (kunci acak) sekali lagi harus dicopot dan dipasang ulang.** Setelah itu, semua update berikutnya bisa menimpa.
- Memasang APK dari luar Play Store mengharuskan pengguna mengizinkan "pasang aplikasi dari sumber tidak dikenal".

## Panel admin (CMS)

Buka `/admin` (tautan "Masuk pengurus" ada di footer). Yang bisa dikelola: **usaha** (tambah, ubah, tayangkan atau sembunyikan, hapus), **pengumuman**, **agenda**, dan **laporan warga** (lihat dan ubah status). Hanya `super_admin` platform, atau `admin_lingkungan`/`pengurus` aktif di lingkungan ini, yang bisa masuk. Penghapusan bersifat lembut (data tidak hilang dari database).

- Sandi disimpan sebagai hash scrypt; sesi memakai cookie HttpOnly bertanda tangan. Di Vercel, isi `AUTH_SECRET` di Environment Variables.
- Laporan warga masuk lewat `/lapor` tanpa login. Nama dan nomor HP pelapor opsional dan hanya terlihat pengurus; ada kolom jebakan bot dan batas 5 laporan per jam per jaringan.
- Laporan baru **tidak otomatis tampil publik**: pengurus menyetujuinya lewat tombol "Tampilkan ke publik" (mencegah spam dan tuduhan). Nama dan nomor pelapor tidak pernah ditampilkan.
- Menu **Rilis aplikasi** (khusus `super_admin`) mengelola versi aplikasi mobile dan update wajib (lihat bagian di atas).
- **Foto laporan** (opsional, maks 3 per laporan): diunggah dari web (kamera/galeri) atau aplikasi mobile ke Supabase Storage bucket **privat**; hanya terlihat pengurus, dan publik bila laporan disetujui. Butuh penyiapan di bagian *Foto laporan* di bawah.
- Belum ada: tanggapan pengurus, edit jam buka, pembatasan percobaan login per IP, dan login OTP untuk warga (tahap berikutnya).

## Foto laporan

Fitur ini mati sampai Supabase Storage disiapkan (aplikasi tetap jalan; form laporan menyembunyikan tombol foto).

1. Supabase > **Storage** > *New bucket*: nama `report-photos`, **Public bucket: mati (privat)**, *File size limit* 4 MB, *Allowed MIME types* `image/jpeg, image/png, image/webp`.
2. Supabase > **Project Settings > API**: salin *Project URL* dan kunci `service_role` (rahasia).
3. Isi `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY` di `.env.local` dan di Vercel (Environment Variables), lalu jalankan `npm run db:migrate` (migrasi `0011`).
4. Kunci `service_role` hanya dipakai server; **jangan** menaruhnya di aplikasi mobile, kode, atau chat.

Alur: klien mengecilkan foto lalu mengunggahnya satu per satu ke `POST /api/v1/report-photos`, lalu mengirim laporan beserta `photos` (path + token) ke `POST /api/v1/reports`. Foto yang tidak pernah dilampirkan ke laporan tinggal di bucket; bersihkan manual dari dashboard Supabase bila perlu (pembersihan otomatis belum ada).

## Data privat warga

Fitur ini mati sampai kunci enkripsi diisi.

1. Buat kunci: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
2. Isi sebagai `PRIVATE_DATA_KEY` di `.env.local` dan di Vercel (Environment Variables).
3. **Cadangkan kunci itu** di tempat aman, terpisah dari cadangan database. Bila hilang atau diganti, data tersimpan tidak bisa dibuka.
4. Jalankan `npm run db:migrate` (migrasi `0012`).

Pengurus tidak punya halaman, ekspor, atau API untuk data ini, dan atur ulang sandi oleh pengurus menghapusnya. Batasnya: siapa pun yang memegang database **dan** kunci (pengelola teknis, termasuk pemilik akun Vercel) tetap bisa membukanya.

## CCTV

Situs hanya menyimpan daftar dan pengaturan kamera. Video disiarkan dan direkam oleh perangkat di lokasi, misalnya komputer yang menjalankan [MediaMTX](https://github.com/bluenviron/mediamtx) dan mengambil RTSP dari kamera.

1. Jalankan `npm run db:migrate` (migrasi `0013`).
2. Pastikan kamera mendukung RTSP (uji dengan VLC).
3. Di **Panel Pengurus > CCTV**, tambah kamera, atur rekam dan masa simpan.
4. Buka **Ubah**, salin konfigurasi ke bagian `paths:` pada `mediamtx.yml`, ganti kode verifikasi dan IP kamera di perangkat. Ulangi bila pengaturan diubah.
5. Isi **Alamat tonton** (mis. `http://localhost:8888/gerbang`). `http://` hanya diterima untuk jaringan lokal.

**Menonton dari luar rumah (Tailscale):** pasang Tailscale di komputer perekam dan di perangkat penonton dengan akun yang sama, lalu isi alamat tonton dengan IP Tailscale komputer perekam, mis. `http://100.x.y.z:8888/gerbang` (harus angka IP bila memakai `http://`). Wajibkan sandi baca lewat `authInternalUsers` di `mediamtx.yml`, izinkan port 8888 hanya dari `100.64.0.0/10`, dan jangan memakai port forwarding atau Tailscale Funnel. Agar video tampil di dalam situs, buat alamat `https` dengan `tailscale serve --bg 8888` lalu isi alamat tonton `https://nama-pc.nama-tailnet.ts.net/gerbang`; alamat `http://` hanya dibuka sebagai halaman terpisah. Paket gratis Tailscale hanya untuk pemakaian non-komersial. Langkah lengkap: [docs/PANDUAN-CCTV-TAILSCALE.md](docs/PANDUAN-CCTV-TAILSCALE.md).

Batas saat ini: pengaturan belum disinkronkan otomatis ke perangkat. Pembatasan "khusus pengurus" berlaku pada halaman situs; alamat siarannya sendiri harus diamankan di perangkat, jadi **jangan membukanya ke internet tanpa perlindungan login**.

## Aplikasi mobile (Flutter)

Butuh [Flutter SDK](https://docs.flutter.dev/get-started/install) (channel stable, minimal 3.47 karena memakai paket `material_ui`). Folder `android/` dan `ios/` tidak disimpan di git; dibuat oleh skrip:

```bash
cd mobile
bash tool/prepare_platforms.sh   # sekali saja: membuat android/ dan ios/
flutter pub get
flutter test                     # unit test
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:3000   # emulator Android -> web lokal
```

- Alamat API diatur lewat `API_BASE_URL` (bawaan `http://10.0.2.2:3000`). Untuk build rilis, isi variabel repositori GitHub `API_BASE_URL` (Settings > Secrets and variables > Actions > Variables) dengan alamat Vercel Anda.
- **Aplikasi "tidak dapat terhubung ke server"?** Layar error menampilkan alamat yang dipakai dan penyebabnya. Pastikan variabel GitHub `API_BASE_URL` berisi alamat Vercel (https, tanpa `/api/v1`) *sebelum* build, lalu buka `<alamat>/api/v1/health` di browser HP: harus berisi `"database":"terhubung"`. APK lama tidak ikut berubah, jadi bangun ulang setelah mengisi variabel.
- **GitHub Actions** (`.github/workflows/mobile.yml`): setiap perubahan di `mobile/` menjalankan analyze + test, lalu membangun APK Android (di Linux) dan iOS (di macOS). Hasilnya diunduh dari tab *Actions > Artifacts*.
- APK rilis masih ditandatangani kunci debug dan build iOS memakai `--no-codesign`. Untuk Play Store / App Store perlu keystore dan sertifikat Apple Developer (belum disiapkan).

### Notifikasi push (Firebase)

Aplikasi mobile bisa menerima notifikasi untuk **pengumuman baru** (semua warga aktif), pesan baru di **grup** yang diikuti, dan pesan di saluran **Pengumuman RT**. Isi pesan chat tidak ikut dikirim ke Firebase atau layar kunci; hanya nama pengirim dan nama kanal. Opsional: tanpa konfigurasi di bawah, notifikasi mati dan semuanya tetap berjalan.

1. Buat proyek di [Firebase Console](https://console.firebase.google.com), tambahkan aplikasi **Android** dengan package `id.kampungdigital.kampung_digital`.
2. **Server**: Project settings > Service accounts > *Generate new private key*, lalu isi `FCM_SERVICE_ACCOUNT_JSON` di Vercel (isi file JSON-nya, atau base64-nya).
3. **Aplikasi**: dari Project settings > Your apps, isi 4 variabel repositori GitHub (Settings > Secrets and variables > Actions > Variables): `FIREBASE_API_KEY`, `FIREBASE_APP_ID`, `FIREBASE_SENDER_ID`, `FIREBASE_PROJECT_ID`. Untuk `flutter run` lokal, beri `--dart-define` dengan nama yang sama.
4. Jalankan `npm run db:migrate` (migrasi 0010), lalu bangun ulang APK. Warga diminta izin notifikasi saat masuk.

iOS butuh kunci APNs dari akun Apple Developer yang dihubungkan di Firebase; belum disiapkan, jadi notifikasi baru untuk Android.

## Deploy gratis

1. Buat database gratis (Neon atau Supabase), jalankan `npm run db:migrate` (dan `npm run admin:create`) dari komputer Anda dengan `DATABASE_URL` database tersebut.
2. Push repositori ke GitHub, lalu impor di Vercel (Framework otomatis terdeteksi Next.js, Root Directory dibiarkan `./`).
3. Isi **Environment Variables** di Vercel (Settings > Environment Variables, centang Production dan Preview):

| Variabel | Nilai |
|---|---|
| `DATABASE_URL` | Connection string database. Supabase: **Transaction pooler** (port **6543**, bukan 5432 yang cepat penuh), sandi di-URL-encode |
| `DEFAULT_COMMUNITY_SLUG` | Slug lingkungan, mis. `contoh-kampung` |
| `AUTH_SECRET` | Kunci acak minimal 32 karakter, **buat yang baru untuk produksi** (jangan pakai milik lokal) |
| `PRIVATE_DATA_KEY` | (Opsional) Kunci enkripsi NIK/KK; lihat bagian Data privat warga |
| `FCM_SERVICE_ACCOUNT_JSON` | (Opsional) Kunci akun layanan Firebase untuk notifikasi push; lihat bagian Notifikasi push |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | (Opsional) Foto lampiran laporan; lihat bagian Foto laporan. `SUPABASE_SERVICE_ROLE_KEY` rahasia, hanya di server |

4. Klik Deploy. `vercel.json` sudah mengatur region fungsi ke Tokyo (`hnd1`) agar dekat dengan database Supabase di `ap-northeast-1`; ubah bila database Anda di region lain.
5. Setelah dapat alamat `https://nama-proyek.vercel.app`, isi variabel repositori GitHub **`API_BASE_URL`** dengan alamat itu (tanpa `/api/v1`) agar build aplikasi mobile menunjuk ke sana. Cek dulu `https://nama-proyek.vercel.app/api/v1/health`.

Rinciannya ada di [docs/PANDUAN-PEMULA.md](docs/PANDUAN-PEMULA.md). Cek ketentuan terbaru masing-masing layanan, karena paket gratis punya batas dan syarat penggunaan.

## Database

Keputusan, ERD, dan aturan ada di [docs/DATABASE.md](docs/DATABASE.md).

## Roadmap

Rencana rinci Tahap 2 (login dan data warga, chat saluran dan grup, mobile) ada di [docs/RENCANA-TAHAP-2.md](docs/RENCANA-TAHAP-2.md).


1. **Tahap 1**: satu lingkungan, portal profil dan direktori usaha (sedang berjalan).
2. **Tahap 2**: login OTP, pendaftaran usaha oleh warga, panel admin, pengumuman dan agenda, notifikasi, aplikasi Flutter.
3. **Tahap 3**: iuran digital, surat pengantar online, bank sampah.
4. **Tahap 4**: replikasi ke banyak lingkungan (subdomain per kampung).

## Kontribusi

Kontribusi sangat disambut. Sebelum membuat perubahan:

1. Baca [AGENTS.md](AGENTS.md); aturannya berlaku untuk manusia maupun AI.
2. Gunakan pesan commit gaya [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, dst.).
3. Catat perubahan di [CHANGELOG.md](CHANGELOG.md) dan perbarui README jika perlu.

## Privasi

Aplikasi ini menyimpan data pribadi (nama, nomor HP). Kumpulkan seminimal mungkin, minta persetujuan sebelum menampilkan nomor ke publik, dan patuhi UU Pelindungan Data Pribadi (UU No. 27 Tahun 2022).

## Lisensi

[MIT](LICENSE)
