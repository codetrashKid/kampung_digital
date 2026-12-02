# Kepatuhan UU PDP dan Keamanan (Fase E)

Dokumen kerja untuk pemilik proyek. **Ini bukan nasihat hukum**: bagian UU PDP adalah pemetaan teknis dari fitur aplikasi ke kewajiban umum UU No. 27 Tahun 2022, dan **wajib ditinjau pihak yang paham hukum** sebelum aplikasi dipakai warga sungguhan. Status per 30 November 2026.

## 1. Pemetaan UU PDP ke aplikasi

| Kewajiban / hak (ringkas) | Kondisi saat ini | Celah / tindak lanjut |
|---|---|---|
| **Dasar pemrosesan: persetujuan** yang jelas dan terpisah | Pendaftaran meminta persetujuan penggunaan data (centang) dan menyimpan `residents.consented_at`; tautan ke `/privasi`. | Teks `/privasi` masih draf; nama penyelenggara dan kontak belum diisi. Tinjau hukum. |
| **Minimisasi data** | Hanya nama, nomor HP, blok/nomor rumah, RT/RW. NIK/KK opsional, terenkripsi, hanya ditampilkan ke pemiliknya. Chat hanya menampilkan nama pengirim. | Pertahankan; setiap kolom baru harus dibenarkan. |
| **Hak akses dan koreksi** | Warga melihat dan mengubah data di `/akun`. | Belum ada "unduh data saya" bagi warga (ekspor mandiri). Pertimbangkan. |
| **Hak penghapusan / penarikan persetujuan** | Hapus akun di `/akun` = anonimisasi (nama/nomor dikosongkan, profil alamat dihapus, keanggotaan ditangguhkan). | Pesan chat lama milik akun terhapus tetap ada dengan nama "Warga (akun dihapus)" sampai kedaluwarsa lewat retensi (365 hari). Putuskan apakah pesan ikut dihapus saat akun dihapus. |
| **Pembatasan penyimpanan** | Retensi chat: `npm run chat:purge` (365 hari; terhapus 30 hari). Catatan `auth_attempts` belum dibersihkan otomatis. | Jalankan `chat:purge` berkala (manual); tambahkan pembersihan `auth_attempts` (dengan persetujuan). Belum ada retensi untuk `audit_logs` dan laporan warga. |
| **Keamanan data** (teknis dan organisasi) | Sandi di-hash (scrypt), sesi cookie HMAC `httpOnly`, otorisasi di server, pembatasan percobaan login, header keamanan (lihat bagian 3), audit akses data warga dan ekspor. | CSP belum dipasang. Cadangan dan pemulihan belum diuji (bagian 2). |
| **Akuntabilitas akses** | `audit_logs`: `resident.view`, `resident.export`, `member.password_reset`, moderasi chat. | Tinjau log berkala; tentukan siapa yang berhak membaca `audit_logs`. |
| **Pemberitahuan kegagalan pelindungan data** (insiden) | Disebut di `/privasi`, belum ada prosedur. | Tulis prosedur insiden (siapa, berapa lama, kepada siapa memberi tahu; UU PDP menyebut 3 x 24 jam). Lihat bagian 4. |
| **Pengendali dan prosesor** | Pengurus lingkungan = pengendali; Supabase/Vercel = prosesor. | Pastikan ada penunjukan penanggung jawab dan perjanjian pemrosesan dengan penyedia; perhatikan lokasi server database (transfer data lintas negara). |
| **Anak** | Tidak ada pembatasan usia. | Tambahkan ketentuan usia minimum di `/privasi` dan pendaftaran bila perlu. |
| **Penilaian dampak (DPIA)** | Belum. | Tinjau apakah diperlukan (skala besar/data khusus). NIK/KK (opsional; tujuan menurut pemilik proyek, 2 Des 2026: pencatatan saja) berisiko tinggi bila bocor; tinjau kebutuhan DPIA dan tujuan pengumpulannya sebelum dipakai warga sungguhan. |

## 2. Cadangan dan pemulihan database (Supabase)

Tindakan ini ada di akun Anda; saya tidak bisa melakukannya.

1. Periksa paket Supabase: cadangan harian otomatis hanya pada paket berbayar (Pro ke atas); paket gratis **tidak** menjamin cadangan. Bila tetap gratis, buat cadangan manual berkala.
2. Cadangan manual (di komputer Anda, simpan di tempat aman dan terenkripsi; berkas ini berisi data pribadi):
   ```
   pg_dump --no-owner --format=custom "$DATABASE_URL" -f kampung-digital-$(date +%F).dump
   ```
   Gunakan connection string **langsung** (bukan pooler transaksi) untuk `pg_dump`.
3. **Uji pemulihan** minimal sekali: buat proyek Supabase/Postgres kosong, jalankan `pg_restore --no-owner -d <URL-uji> berkas.dump`, lalu `npm run dev` yang menunjuk ke sana dan periksa beranda, login, dan chat. Cadangan yang belum pernah diuji dianggap belum ada.
4. Catat jadwal (mis. mingguan) dan siapa yang bertanggung jawab. Hapus cadangan lama sesuai kebijakan retensi.

## 3. Pengerasan yang sudah dipasang

- Header di semua respons (`next.config.mjs`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (kamera/mikrofon/lokasi/pembayaran dimatikan), `Strict-Transport-Security`; header `X-Powered-By` dimatikan.
- Pembatasan laju: login warga dan admin (per akun dan IP), tebak kode undangan (per IP), tebak kode grup (per warga), kirim pesan chat (10/menit), **laporan pesan chat (20/jam per warga)**, laporan warga publik (per jam per hash IP).
- **Belum dipasang:** Content-Security-Policy (butuh nonce karena Next.js memakai skrip inline; kerjakan terpisah dan uji di browser).

## 4. Draf prosedur insiden data (untuk dilengkapi pengurus)

1. **Deteksi dan tahan**: bila ada dugaan kebocoran (sandi admin bocor, `DATABASE_URL`/`AUTH_SECRET` terekspos, cadangan hilang), segera ganti rahasia (`AUTH_SECRET` mengeluarkan semua sesi; ganti sandi database), dan tangguhkan akun yang terkait.
2. **Nilai**: data apa, berapa warga, sejak kapan (periksa `audit_logs`).
3. **Beri tahu**: warga terdampak dan pihak berwenang sesuai UU PDP (batas waktu menurut aturan; pastikan dengan pihak hukum).
4. **Perbaiki dan catat**: penyebab, perbaikan, dan pelajaran; tambahkan ke CHANGELOG bagian Keamanan.

## 5. Proyek database produksi terpisah

Saat ini hanya ada satu database (dipakai pengembangan). Sebelum membuka ke warga sungguhan:

1. Buat proyek Supabase **baru** untuk produksi (jangan pakai yang berisi data uji).
2. Isi `DATABASE_URL` produksi **hanya** di Environment Variables Vercel (jangan di `.env.local` komputer pengembangan).
3. Jalankan `npm run db:migrate` ke database produksi (dari komputer Anda, dengan `DATABASE_URL` sementara), **jangan** jalankan `db/seed.sql` (data contoh fiktif).
4. Buat akun admin pertama dengan `npm run admin:create`, atur `DEFAULT_COMMUNITY_SLUG` dan buat lingkungan sungguhan.
5. `AUTH_SECRET` produksi harus berbeda dari pengembangan. Begitu juga `PRIVATE_DATA_KEY`; cadangkan terpisah dari cadangan database.
