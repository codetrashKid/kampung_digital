# Rencana: Pendaftaran Usaha oleh Warga

Status: **disetujui pemilik proyek, 3 Desember 2026.** Tahap 1 sudah dikodekan.

## Tujuan

Warga yang sudah masuk mendaftarkan dan merawat usahanya sendiri, termasuk jam buka. Pengurus cukup memeriksa dan menyetujui.

## Alur

1. Warga membuka **Akun > Usaha saya > Daftarkan usaha**.
2. Mengisi nama, kategori, deskripsi, alamat, dan nomor WhatsApp (opsional, dengan centang persetujuan tampil untuk umum).
3. Status **Menunggu persetujuan**; belum tampil di direktori.
4. Pengurus melihat antrean di **Panel > Usaha & Jasa**, lalu **Setujui** atau **Tolak dengan alasan**.
5. Warga melihat hasilnya di "Usaha saya". Yang ditolak bisa diperbaiki dan dikirim ulang.

## Aturan (usulan)

| Hal | Usulan |
|---|---|
| Siapa boleh mendaftar | Anggota aktif; paling banyak 3 usaha per warga |
| Anti-spam | Paling banyak 10 pengiriman per jam per warga (`auth_attempts`) |
| Ubah nama, kategori, deskripsi, alamat, WhatsApp pada usaha tayang | Kembali **menunggu persetujuan** dan disembunyikan sampai disetujui |
| Ubah jam buka | Langsung berlaku |
| Pemilik menyembunyikan atau menghapus usahanya | Langsung berlaku (soft delete) |
| Pemilik ditangguhkan | Usahanya tidak tampil |
| Pemilik menghapus akun | Usahanya disembunyikan dan nomor WhatsApp dikosongkan |
| Kepemilikan | Diperiksa di server lewat `owner_id` dan `community_id`; peran anggota tidak diubah |

## Data

Tabel `businesses` dan `business_hours` sudah ada, termasuk status `pending` dan `rejected`. Migrasi `0015` hanya menambah `self_registered`, `owner_hidden`, `rejection_reason`, `reviewed_at`, `reviewed_by`, dan `phone_consent_at`, serta indeks `(community_id, owner_id)`.

## API (untuk aplikasi mobile)

Endpoint baru, respons lama tidak berubah. Semua butuh login.

- `GET`, `POST /api/v1/my/businesses`
- `GET`, `PATCH`, `DELETE /api/v1/my/businesses/{id}`
- `PUT /api/v1/my/businesses/{id}/hours`

Web dan API memakai validasi dan query yang sama.

## Tahapan

- [x] **1. Web: daftar dan persetujuan.** Migrasi, "Usaha saya", antrean pengurus, alasan tolak, audit, aturan akun ditangguhkan/dihapus, `/privasi`.
- [ ] **2. Jam buka.** Isian 7 hari (warga dan pengurus; panel belum punya) dan label "Buka sekarang" (WIB).
- [ ] **3. Mobile.** API, layar "Usaha saya", form, dan jam buka.

Setiap tahap disertai tes dan bisa dirilis sendiri.

## Di luar lingkup

Foto usaha, katalog produk, ulasan, pembayaran, pengalihan kepemilikan usaha yang dulu diinput pengurus, dan notifikasi hasil persetujuan.
