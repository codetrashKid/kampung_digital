# Rencana Tahap 2: Login Warga, Data Warga, dan Chat

Dokumen ini adalah **daftar langkah** agar pekerjaan besar bisa dicicil tanpa lupa. Centang (`[x]`) saat selesai dan perbarui bila ada keputusan baru. Aturan kerja tetap di [AGENTS.md](../AGENTS.md).

Status per 2 Desember 2026 (lihat "Catatan serah terima" tepat di bawah).

## Catatan serah terima (baca ini dulu)

Pendaftaran usaha oleh warga: lihat [RENCANA-PENDAFTARAN-USAHA.md](RENCANA-PENDAFTARAN-USAHA.md) (tahap 1 selesai dikodekan; migrasi `0015` perlu dijalankan sebelum deploy).

### Nomor darurat dan penting (3 Desember 2026)

- [x] Web: `/darurat`, `/admin/darurat`, API `GET /api/v1/emergency-contacts`, migrasi `0014`.
- [ ] `npm run db:migrate` (pengembangan dan produksi) sebelum deploy.
- [ ] Pengurus mengisi nomor asli dan mengetes tiap nomor.
- [x] Layar di aplikasi mobile, tersimpan agar bisa dibuka tanpa internet.
- [x] Nomor darurat tetap bisa dibuka di layar wajib update.
- [ ] Coba di perangkat: telepon, WhatsApp, mode pesawat, dan layar wajib update.

### Dijeda 3 Desember 2026: CCTV sudah tampil di website (lanjutkan dari sini)

Siaran lewat Tailscale Serve (`https`) tampil di pemutar tertanam (dikonfirmasi pemilik). Commit `512af75`. Sisa di PC rumah, ikuti [PANDUAN-CCTV-TAILSCALE.md](PANDUAN-CCTV-TAILSCALE.md):

- [ ] MediaMTX jalan otomatis (bagian F, belum diuji).
- [ ] PC tidak sleep; Tailscale *Run unattended* dan *Disable key expiry*.
- [ ] IP kamera dibuat tetap di router.
- [ ] Pastikan `tailscale serve status` menunjukkan *tailnet only* (Funnel mati).
- [ ] Restart PC, lalu tes dari HP dengan data seluler.
- [ ] Opsional: rekaman dan hapus otomatis (bagian G, belum diuji; cek sisa disk).
- [ ] Opsional: sinkron pengaturan rekam dari website ke PC rumah (belum diputuskan).

### Dijeda 2 Desember 2026: data privat warga dan CCTV (lanjutkan dari sini)

**Keadaan:** kode kedua fitur sudah di-commit. `npm run typecheck`, 218 tes, dan build lolos. Migrasi `0012` dan `0013` sudah diterapkan ke database pengembangan (2 Des 2026); belum dicoba dengan kamera.

- [x] Data privat warga (NIK, No. KK) terenkripsi di web, `/akun/data-privat`.
- [x] Halaman CCTV pengurus, `/admin/cctv` (daftar kamera, rekam ya/tidak, hapus otomatis N hari, contoh konfigurasi MediaMTX).
- [x] `PRIVATE_DATA_KEY` dibuat di `.env.local` (2 Des 2026).
- [x] `PRIVATE_DATA_KEY` diisi di Vercel (dikonfirmasi pemilik, 2 Des 2026).
- [x] Kunci dicadangkan (dikonfirmasi pemilik, 2 Des 2026).
- [x] Foto laporan: bucket dan env Supabase disiapkan dan diuji (dikonfirmasi pemilik, 2 Des 2026).
- [x] Cadangan database, ulasan keamanan menyeluruh, dan tinjauan `/privasi`: selesai (dikonfirmasi pemilik, 2 Des 2026).
- [x] `npm run db:migrate` di database pengembangan (0012, 0013; 2 Des 2026).
- [ ] `npm run db:migrate` di database produksi (bila terpisah) **sebelum deploy** (hapus akun dan atur ulang sandi memakai tabel baru).
- [x] Kedua fitur dicoba di browser (dikonfirmasi pemilik, 2 Des 2026), lalu di-commit.
- [x] (Berhasil, codec H264, dikonfirmasi pemilik 2 Des 2026) Tes RTSP kamera EZVIZ rumah di VLC (aktifkan RTSP di aplikasi EZVIZ; kode verifikasi jangan ditulis di repo atau chat). Tipe kamera: EZVIZ C6N, `CS-C6N`, versi `B0-1G2WF`.
- [ ] Pasang MediaMTX di komputer rumah dan uji siaran (berhasil, 3 Des 2026), rekaman, serta hapus otomatis (belum).
- [ ] Sinkron otomatis pengaturan web ke MediaMTX (belum dibuat; sekarang disalin manual).
- [x] Akses dari luar rumah: **Tailscale** (dipilih pemilik, 3 Des 2026). Langkahnya di [PANDUAN-CCTV-TAILSCALE.md](PANDUAN-CCTV-TAILSCALE.md).
- [x] Di PC rumah: MediaMTX dan Tailscale terpasang, siaran tampil di website (dikonfirmasi pemilik, 3 Des 2026).
- [ ] Putuskan komputer yang menyala 24 jam dan kapasitas disk (1 Mbps, 7 hari: sekitar 76 GB per kamera).
- [ ] Belum ada di mobile: data privat dan CCTV.
- [x] Tujuan pengumpulan NIK/KK (dijawab pemilik, 2 Des 2026): pencatatan saja. Perlu ditinjau lagi untuk UU PDP.

### Catatan sebelumnya

**Posisi terakhir:** semua commit sudah di-push, `origin/main` = `2d49eea` (notifikasi push Firebase). Web: `npm run typecheck` dan 186 tes lolos (2 Des; build tidak dijalankan ulang). Mobile: terakhir `flutter analyze` bersih dan 71 tes lolos (1 Des, belum dijalankan ulang setelah notifikasi push).

**Sudah selesai sejak 27 Nov:** Fase B (direktori warga `/direktori`, ekspor CSV terbatas), Fase C (moderasi chat `/admin/chat`, retensi `npm run chat:purge`), Fase E tahap 1 (header keamanan, batas laporan chat, dokumen [KEPATUHAN-DAN-KEAMANAN.md](KEPATUHAN-DAN-KEAMANAN.md)), Fase D (login mobile dengan token Bearer, tab Chat, direktori warga, info grup, profil, ikon + splash, notifikasi push; kode selesai, belum diuji di perangkat).

**Langkah berikutnya (urut saran):**
1. Fase D di sisi kode sudah selesai (menu pengurus di mobile sengaja ditunda). Sisanya penyiapan Firebase oleh Anda (lihat di bawah).
2. Pengujian nyata: jalankan di emulator/perangkat dan terhadap server asli; **tes end-to-end di browser** untuk chat, moderasi, direktori, ekspor (belum pernah diklik, semua baru diuji dengan tes unit/server palsu dan query ke database).
3. Fase E sisanya (lihat daftar di bawah): ulasan keamanan menyeluruh (`/security-review` hanya menilai perubahan yang belum di-commit; untuk seluruh kode perlu sub-agent), CSP.

**Menunggu keputusan/tindakan Anda (saya tidak bisa melakukannya):**
- Pantau CI GitHub (sudah di-push) agar APK terbangun, lalu uji APK di perangkat.
- ~~Penyiapan notifikasi push (Firebase, env, migrasi 0010, APK)~~: notifikasi dan ketuk-ke-chat sudah diuji berhasil (dikonfirmasi pemilik, 2 Des 2026).
- Pesan chat milik akun yang dihapus: tetap sampai retensi 365 hari habis; putuskan apakah ikut dihapus saat akun dihapus.
- Cadangan Supabase + uji pemulihan, database produksi terpisah, domain + HTTPS, kunci tanda tangan Android, akun Apple Developer (langkah di KEPATUHAN-DAN-KEAMANAN.md).
- Tinjauan hukum atas `/privasi` dan dokumen kepatuhan; jawaban atas keputusan 2 dan 3 (data warga, siapa melihat) masih memakai usulan awal.
- Menjalankan `npm run chat:purge -- --apply` (belum teruji jalur hapusnya; jalankan tanpa `--apply` dulu).
- `npm run db:migrate` di database produksi nanti (migrasi 0001-0009 sudah diterapkan ke Supabase pengembangan).

**Catatan teknis:**
- Flutter SDK sementara ada di `D:\claude-tmplutter` (dipasang lewat `git clone -b stable`; di luar repositori, boleh dihapus). Pemakaian: `export PATH="/d/claude-tmp/flutter/bin:$PATH"` lalu `flutter analyze` dan `flutter test` dari folder `mobile/`. Folder `mobile/android` dan `mobile/ios` tidak ada (dibuat CI).
- Tes terhadap database asli dilakukan dengan skrip sementara yang dihapus setelah dipakai; belum ada tes integrasi permanen. Penghapusan data di database asli (termasuk uji `--apply`) ditolak oleh pemeriksa izin dan perlu persetujuan Anda.
- Login mobile memakai token HMAC stateless 7 hari: tidak bisa dicabut dari server sebelum kedaluwarsa (akun ditangguhkan tetap langsung ditolak). Lihat AGENTS.md, catatan keputusan 2026-11-30.
- Peringatan Git "LF will be replaced by CRLF" saat commit tidak berbahaya.

## Gambaran

Tiga fitur baru yang saling bergantung:

```
Fase B  Login warga + data warga   (fondasi: tanpa ini tidak ada identitas)
   |
Fase C  Chat: saluran lingkungan + grup warga
   |
Fase D  Aplikasi mobile (login, chat, profil, notifikasi)
```

**Warga wajib login** untuk chat dan data warga. Portal publik (beranda, usaha, laporan, agenda) tetap terbuka tanpa login.

## Fase A: Redesain tampilan  (SELESAI 27 Nov 2026)

- [x] Rencana ini ditulis.
- [x] Sistem desain baru (font Plus Jakarta Sans, warna, bayangan, ikon SVG) untuk portal publik dan CMS.
- [x] Portal publik: header aktif-menu, navigasi bawah di ponsel, tombol aksi cepat, kartu lebih rapi.
- [x] CMS: sidebar berikon + laci menu ponsel, ringkasan dengan kartu statistik, "perlu perhatian", aksi cepat, dan linimasa; tabel dan form lebih nyaman.
- [x] Diuji di desktop dan ponsel (tangkapan layar), tes (87) dan build lolos.
- [ ] (Opsional, belum) mode gelap, halaman detail laporan publik, ilustrasi untuk keadaan kosong.

## Keputusan (dicatat)

Isi jawaban di sini (atau katakan di chat):

1. **Cara warga login** (paling menentukan).
   - **A. Email + sandi, disetujui pengurus** (direkomendasikan, tanpa layanan baru): warga mendaftar, status "menunggu", pengurus menyetujui.
   - **B. Kode undangan dari pengurus + nomor HP + sandi**: pengurus membagikan kode (via grup WhatsApp RT), warga mendaftar sendiri; otomatis terhubung ke lingkungan. Lebih mudah untuk lansia, tanpa layanan baru.
   - **C. OTP WhatsApp/SMS**: paling praktis bagi warga, tetapi butuh penyedia pihak ketiga berbayar per pesan. AGENTS.md melarang menambah layanan berbayar tanpa izin Anda.
   - **Jawaban: B (kode undangan + nomor HP + sandi), diputuskan 27 Nov 2026.**
2. **Data warga apa yang disimpan** (usul minimal, sesuai UU PDP): nama lengkap, nomor HP, alamat/blok dan nomor rumah, RT/RW. Opsional: jumlah anggota keluarga. **Tidak** menyimpan NIK/KK kecuali ada kebutuhan hukum yang jelas.
   - Jawaban: _belum dijawab; dipakai usulan awal (nama, nomor HP, alamat/blok, RT/RW; tanpa NIK/KK)._
3. **Siapa boleh melihat data warga**: usul hanya pengurus dan admin; warga lain hanya melihat nama + blok bila warga setuju ("tampil di direktori warga").
   - Jawaban: _belum dijawab; dipakai usulan awal (hanya pengurus; warga lain lihat nama + blok bila setuju)._
4. **Chat**: siapa boleh membuat grup (semua warga atau hanya pengurus)? Apakah ada saluran pengumuman satu arah (hanya pengurus yang menulis)?
   - **Jawaban: semua warga aktif boleh membuat grup; ada saluran pengumuman satu arah (diputuskan 30 Nov 2026).**
5. **Cara pesan chat tampil real-time di Vercel** (Vercel tidak mendukung koneksi WebSocket yang terus terbuka):
   - **Polling** (aplikasi bertanya tiap beberapa detik): paling sederhana, tanpa layanan baru, cukup untuk skala RT/RW.
   - **Supabase Realtime**: pesan langsung muncul; masih satu penyedia dengan database, tetapi menambah kunci dan konfigurasi baru.
   - Usul: mulai dengan polling, pindah bila perlu.
   - **Jawaban: polling dulu (diputuskan 30 Nov 2026).**

## Fase B: Login warga dan data warga  (INTI SELESAI 27 Nov 2026)

Skema (migrasi baru, jangan ubah migrasi lama):

- [x] `0006_residents.sql`: tabel `residents` (blok/alamat, RT/RW, persetujuan tampil di direktori, `consented_at`); status keanggotaan memakai `community_members` yang sudah ada.
- [x] Tabel `invite_codes` (kode 8 karakter, batas pakai, kedaluwarsa, aktif/nonaktif) dan `auth_attempts` (pembatasan laju).
- [x] `docs/DATABASE.md` diperbarui.

Backend dan web:

- [x] Halaman `/daftar` dengan kode undangan dan persetujuan penggunaan data (tautan kebijakan privasi).
- [x] Halaman `/masuk`, keluar, dan ganti sandi di `/akun`. Satu cookie sesi; peran dicek di server pada setiap halaman.
- [x] **Lupa sandi** (27 Nov 2026): pengurus mengatur ulang sandi lewat detail warga di CMS (sandi sementara tampil sekali, dicatat di audit `member.password_reset`). Belum ada paksa-ganti-sandi saat login pertama (butuh migrasi).
- [x] Pembatasan percobaan login per akun dan per IP (warga dan admin) serta tebak kode undangan per IP.
- [x] Halaman `/akun`: ubah data sendiri, ganti sandi, hapus akun (anonimisasi, konfirmasi sandi).
- [x] CMS "Data warga" (daftar, cari, filter, detail, tangguhkan/aktifkan, ubah peran sesuai hak) dan "Kode undangan" (buat, salin kode/tautan, nonaktifkan); pembukaan detail warga dicatat (`resident.view`).
- [x] Ekspor data warga terbatas (30 Nov 2026): CSV dari `/admin/warga`, hanya admin lingkungan/super admin, dicatat di audit. Query diuji terhadap database asli; belum diklik di browser.
- [x] Halaman **direktori warga** `/direktori` (30 Nov 2026; hanya untuk warga login; nama + blok bagi yang setuju, dengan pencarian). Query diuji terhadap database asli; belum diklik di browser.
- [x] Halaman `/privasi` (draf; perlu ditinjau pihak yang paham hukum sebelum dipakai warga sungguhan).
- [x] Tes unit (validasi, kode undangan, hak kelola, pembatasan laju; total 112) dan uji end-to-end di Chrome terhadap Supabase.

## Fase C: Chat

Skema:

- [x] `0007_chat.sql` (30 Nov 2026): `chat_channels`, `chat_members` (terakhir dibaca per `seq`), `chat_messages`, `chat_message_reports`.
- [x] Indeks per kanal/urutan; semua query memfilter `community_id`.

Fitur:

- [x] API `/api/v1/chat/...`: daftar kanal saya, pesan (paginasi + polling `after`), kirim, tandai dibaca, hapus, laporkan. Semua cek akses di server.
- [x] Saluran lingkungan otomatis ("Pengumuman RT" satu arah, "Obrolan Warga"); semua warga aktif otomatis bisa mengakses.
- [x] Grup (30 Nov 2026): buat, gabung dengan kode, keluarkan anggota, keluar grup, kode baru. Anggota masuk lewat **kode gabung** (bukan dicari dari data warga) agar tidak membuka data pribadi. Teruji terhadap database asli; belum diklik di browser.
- [x] Antarmuka web (30 Nov 2026): `/chat` dan `/chat/[id]` dengan polling. Migrasi 0007 sudah diterapkan ke Supabase (30 Nov 2026) dan query diuji terhadap database asli (kirim, polling, belum dibaca, akses grup, laporan, hapus). Belum diuji: isolasi lintas lingkungan (hanya ada 1 lingkungan) dan klik-klik di browser.
- [x] Moderasi (30 Nov 2026): hapus pesan oleh pengurus, laporkan pesan, antrean laporan di CMS `/admin/chat` (hapus, tidak melanggar, bisukan 1/7/30 hari, buka bisu), migrasi `0009`. Belum diuji terhadap database dan browser; migrasi 0009 belum diterapkan ke Supabase.
- [x] Anti-spam: batas 10 pesan per menit, panjang maks 2000, bersihkan karakter kontrol (sudah ada sejak fondasi chat).
- [x] Kebijakan retensi (30 Nov 2026): `npm run chat:purge` (dry-run default; pesan aktif 365 hari, pesan terhapus 30 hari, laporan belum ditinjau ditahan) dan penegasan di `/privasi` bahwa pengurus tidak membaca grup privat. Dijalankan manual; belum ada penjadwalan otomatis.
- [ ] Tes unit dan uji end-to-end.
- [x] Foto lampiran **laporan warga** (2 Des 2026): web dan mobile, Supabase Storage privat, lihat README bagian Foto laporan. Belum dicoba dengan Storage sungguhan; migrasi 0011 sudah diterapkan ke database pengembangan; bucket dan env belum dipastikan.
- [ ] Ditunda: lampiran foto di chat, pesan suara, panggilan.

## Fase D: Aplikasi mobile
- [x] Bagian publik (27 Nov 2026): Beranda, Usaha (kategori, jam buka), Laporan warga, form Lapor, update wajib. Diuji dengan `flutter analyze` dan `flutter test` (39 tes).

- [x] Layar masuk + penyimpanan token aman (30 Nov 2026): tab Akun, `/api/v1/auth/login` + `/auth/me`, token Bearer. Pendaftaran dengan kode undangan masih lewat web (`/daftar`). Diuji dengan `flutter analyze` dan `flutter test`; **belum dicoba di perangkat/emulator** dan belum terhadap server asli.
- [x] Daftar percakapan dan layar chat (30 Nov 2026): tab Chat, polling, kirim/hapus/laporkan, buat dan gabung grup. Belum ada layar info grup (anggota, keluarkan anggota, keluar grup, kode baru) di mobile; itu masih lewat web. Diuji dengan server palsu; belum di perangkat/emulator.
- [x] Direktori warga dan info grup di mobile (1 Des 2026): `GET /api/v1/directory`, tombol Direktori di tab Chat, layar info grup (anggota, kode baru, keluarkan, keluar). Diuji dengan server palsu; belum di perangkat/emulator.
- [x] Profil (ubah data diri dan sandi) di mobile (1 Des 2026): `/api/v1/account`. Hapus akun masih lewat web. Ikon + splash ditambahkan (belum dilihat di perangkat). **Menu pengurus di mobile: belum, diputuskan ditunda (1 Des 2026)**; pengurus memakai panel web `/admin`.
- [x] Notifikasi push (1 Des 2026, izin Firebase diberikan pemilik): pengumuman ke semua warga, grup, dan saluran Pengumuman RT. Ketuk notifikasi membuka ruang chat atau Beranda (2 Des 2026). Langkah penyiapan: README, bagian Notifikasi push.
  - [x] **Sudah diuji** (dikonfirmasi pemilik proyek, 2 Des 2026): notifikasi push masuk, dan ketuk notifikasi di aplikasi langsung membuka chat.
  - [ ] iOS: menunggu kunci APNs.
- [ ] API versi `/api/v1` tetap kompatibel; fitur baru memakai endpoint baru. Rilis lewat sistem update wajib yang sudah ada.

## Fase E: Keamanan dan kepatuhan (sebelum dibuka ke warga sungguhan)

- [~] Ulas UU PDP: pemetaan teknis dan daftar celah ada di [KEPATUHAN-DAN-KEAMANAN.md](KEPATUHAN-DAN-KEAMANAN.md) (30 Nov 2026). **Belum ditinjau pihak hukum**; prosedur insiden masih draf.
- [x] Pembatasan laju (30 Nov 2026): login, kode undangan/grup, kirim pesan, laporan pesan chat (baru, 20/jam), laporan publik. Endpoint tulis chat lain (baca, keluar, hapus) hanya untuk warga login dan tidak dibatasi. Header keamanan dasar dipasang; CSP belum.
- [ ] Cadangan database terjadwal (Supabase) dan uji pemulihan. Langkahnya di bagian 2 dokumen kepatuhan; **dikerjakan pemilik proyek di akun Supabase**.
- [ ] Proyek database produksi terpisah dari pengembangan. Langkahnya di bagian 5 dokumen kepatuhan; dikerjakan pemilik proyek.
- [ ] Domain sendiri + HTTPS, kunci tanda tangan Android tetap (lihat README), akun Apple Developer bila iOS.
- [ ] Ulasan keamanan menyeluruh (`/security-review`).

## Urutan pengerjaan yang disarankan

1. Fase A (tampilan) → bisa dimulai sekarang.
2. Jawab 5 keputusan di atas.
3. Fase B (selesai) → Fase C (selesai di sisi kode; tes end-to-end browser tertunda) → Fase D (sebagian: login dan chat jadi; sisa direktori, info grup, notifikasi) → Fase E (tahap 1 jadi; sisanya butuh tindakan Anda).
