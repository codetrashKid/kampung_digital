# Panduan CCTV dari Luar Rumah (MediaMTX + Tailscale)

Untuk menonton kamera di rumah dari tempat lain lewat website.

```
Kamera --RTSP--> PC rumah (MediaMTX) --Tailscale--> Laptop kantor
```

MediaMTX adalah program gratis yang mengubah video kamera (RTSP) menjadi halaman yang bisa dibuka browser. Tailscale menyambungkan PC rumah dan laptop kantor secara terenkripsi.

**Siapkan:** PC Windows di rumah yang menyala terus dan satu jaringan dengan kamera, IP kamera, kode verifikasi kamera, dan alamat RTSP yang sudah berhasil di VLC. Jangan menulis kode verifikasi atau sandi di repositori, chat, atau website.

## A. PC rumah: MediaMTX

1. Buka <https://github.com/bluenviron/mediamtx/releases>, unduh `mediamtx_vX.Y.Z_windows_amd64.zip` terbaru (panduan ini dicoba dengan v1.22.0).
2. Ekstrak ke `C:\mediamtx`.
3. Salin `mediamtx.yml` menjadi `mediamtx.yml.asli` sebagai cadangan, lalu buka `mediamtx.yml` dengan Notepad.
4. Ganti **seluruh** blok `authInternalUsers:` (sampai sebelum `# HTTP-based authentication.`) dengan:

   ```yaml
   authInternalUsers:
     - user: pengurus
       pass: GANTI_SANDI_PANJANG
       ips: []
       permissions:
         - action: read
           path:
   ```

5. Ubah `rtsp: true`, `rtmp: true`, `srt: true`, `webrtc: true`, dan `moq: true` menjadi `false` (yang dipakai hanya `hls: true`).
6. Di bawah baris `paths:` (dekat akhir file), tambahkan. Spasi di awal baris harus persis:

   ```yaml
   paths:
     rumah:
       source: rtsp://admin:KODE_VERIFIKASI@IP_KAMERA:554/h264/ch1/sub/av_stream
       rtspTransport: tcp
       record: no
   ```

   Bila alamat yang berhasil di VLC berbeda, pakai alamat itu.
7. Di router, buat IP kamera tetap (DHCP reservation).
8. Tes di PowerShell:

   ```powershell
   cd C:\mediamtx
   .\mediamtx.exe
   ```

   Bila Windows menanyakan izin firewall, tutup saja (diatur di bagian C). Buka `http://localhost:8888/rumah`, masuk dengan user `pengurus`. Video harus muncul.

## B. PC rumah: Tailscale

1. Unduh dari <https://tailscale.com/download/windows>, pasang, lalu login.
2. Klik ikon Tailscale di tray: aktifkan **Run unattended**, lalu catat IP `100.x.y.z`.
3. Buka <https://login.tailscale.com/admin/machines>, pilih PC rumah, **Disable key expiry**.
4. **Settings > System > Power**: atur agar PC tidak sleep.

## C. PC rumah: firewall

Buka PowerShell **sebagai Administrator**. Perintah pertama menghapus aturan blokir yang mungkin dibuat Windows (aturan blokir mengalahkan aturan izin); bila tidak ada, pesan error boleh diabaikan.

```powershell
Get-NetFirewallApplicationFilter -Program 'C:\mediamtx\mediamtx.exe' | Get-NetFirewallRule | Where-Object Action -eq 'Block' | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName "MediaMTX Tailscale" -Direction Inbound -Protocol TCP -LocalPort 8888 -RemoteAddress 100.64.0.0/10 -Action Allow
```

**Jangan** membuka port di router (port forwarding) dan jangan menyalakan Tailscale Funnel.

## D. Laptop kantor

1. Pasang Tailscale, login dengan **akun yang sama** (cek dulu kebijakan IT bila laptop milik kantor).
2. Buka `http://100.x.y.z:8888/rumah` (IP PC rumah), masuk dengan user `pengurus`.

## E. Website (Vercel)

1. Bila database produksi terpisah dari database pengembangan, jalankan dulu `npm run db:migrate` ke database produksi.
2. Login admin, **CCTV > Tambah kamera** (atau **Ubah**).
3. **Kode siaran:** `rumah`. **Alamat tonton:** `http://100.x.y.z:8888/rumah`. **Kamera aktif:** centang.
4. Simpan, lalu klik **Tonton** dengan Tailscale aktif.

Tidak ada env baru di Vercel.

### Video tampil di dalam website (HTTPS)

Di PC rumah (PowerShell sebagai Administrator):

```powershell
tailscale serve --bg 8888
tailscale serve status
```

Bila diminta mengaktifkan Serve, buka tautan yang muncul. Pakai `serve`, **jangan `funnel`**. Nama PC dan tailnet tercatat di log sertifikat publik, jadi jangan memuat nama orang atau alamat. Isi **Alamat tonton** dengan `https://nama-pc.nama-tailnet.ts.net/rumah`. Tombol **Tonton** menampilkan video di dalam website; bila browser memblokirnya, pakai **Buka di tab baru**.

## F. Jalan otomatis saat PC menyala (setelah A sampai E berhasil)

Tutup dulu jendela MediaMTX, lalu di PowerShell **sebagai Administrator**:

```powershell
New-Item -ItemType Directory -Force C:\mediamtx\recordings
icacls C:\mediamtx\recordings /grant "*S-1-5-19:(OI)(CI)M"
$aksi = New-ScheduledTaskAction -Execute "C:\mediamtx\mediamtx.exe" -WorkingDirectory "C:\mediamtx"
$pemicu = New-ScheduledTaskTrigger -AtStartup
$opsi = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName "MediaMTX" -Action $aksi -Trigger $pemicu -Settings $opsi -User "NT AUTHORITY\LOCALSERVICE"
Start-ScheduledTask -TaskName "MediaMTX"
```

Restart PC, lalu tes lagi dari laptop kantor. (Bagian ini belum diuji.)

## G. Rekaman (opsional)

Di `mediamtx.yml`, pada `rumah:` ubah dan tambahkan, lalu restart MediaMTX:

```yaml
    record: yes
    recordDeleteAfter: 7d
```

Rekaman tersimpan di `C:\mediamtx\recordings`. Perkiraan pada 1 Mbps selama 7 hari: sekitar 76 GB per kamera. (Rekaman dan hapus otomatis belum diuji.)

## Bila gagal

| Gejala | Periksa |
|---|---|
| Log `dial tcp ... no such host` atau timeout | IP kamera salah atau kamera mati |
| Log `401` dari kamera | Kode verifikasi salah |
| Bisa di PC rumah, tidak dari laptop | Tailscale aktif di keduanya, aturan firewall (bagian C), MediaMTX berjalan |
| Form website menolak alamat | Untuk `http://` pakai angka IP `100.x.y.z`; nama `.ts.net` harus `https://` |
| Menu CCTV error di website | Migrasi produksi belum dijalankan |

Paket Personal Tailscale gratis hanya untuk pemakaian non-komersial.
