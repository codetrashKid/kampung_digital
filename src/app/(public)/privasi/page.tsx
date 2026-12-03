import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Kebijakan Privasi" };

export default function PrivacyPage() {
  return (
    <div className="narrow prose">
      <h1>Kebijakan Privasi</h1>
      <p className="muted small">
        Draf awal untuk pengurus lingkungan. Sesuaikan nama penyelenggara dan kontak, dan sebaiknya ditinjau oleh pihak yang
        paham hukum sebelum dipakai warga sungguhan. Dasar acuan: UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.
      </p>

      <h2>Data yang kami kumpulkan</h2>
      <ul>
        <li><strong>Saat mendaftar:</strong> nama lengkap, nomor HP, sandi (disimpan dalam bentuk acak/hash, bukan teks asli), serta alamat (blok/jalan, nomor rumah, RT, RW).</li>
        <li><strong>Saat melapor tanpa akun:</strong> uraian laporan dan, bila Anda mau, foto (maksimal 3; lokasi GPS pada foto dibuang). Nama dan nomor HP bersifat opsional. Foto hanya terlihat pengurus, dan tampil publik hanya bila pengurus menyetujui laporan. Hindari memotret wajah atau plat nomor.</li>
        <li><strong>Teknis:</strong> catatan aktivitas pengurus di panel, dan penanda keamanan (hash, bukan IP asli) untuk membatasi percobaan masuk dan spam.</li>
      </ul>
      <p>
        NIK dan nomor KK <strong>tidak wajib</strong> dan tidak diminta saat mendaftar. Bila Anda memilih mengisinya di menu Akun,
        keduanya disimpan terenkripsi dan tidak ditampilkan kepada pengurus maupun warga lain. Pengelola teknis sistem yang
        memegang database dan kunci enkripsi secara teknis tetap dapat membukanya. Data ini dihapus bila Anda menghapusnya,
        menghapus akun, atau pengurus mengatur ulang sandi Anda. Kami tidak meminta foto dokumen identitas.
      </p>

      <h2>Untuk apa data dipakai</h2>
      <ul>
        <li>Mengelola keanggotaan warga dan layanan lingkungan (laporan, pengumuman, agenda, dan fitur komunikasi warga).</li>
        <li>Menghubungi Anda terkait laporan atau layanan bila Anda mengisi nomor HP.</li>
        <li>Menjaga keamanan layanan.</li>
      </ul>

      <h2>Siapa yang dapat melihat data Anda</h2>
      <ul>
        <li><strong>Pengurus lingkungan</strong> yang berwenang dapat melihat data pendaftaran Anda. Pembukaan data per warga oleh pengurus dicatat.</li>
        <li><strong>Warga lain</strong> hanya melihat nama dan blok Anda bila Anda memilih tampil di direktori warga. Pilihan ini bisa diubah kapan saja.</li>
        <li>Nomor HP dan sandi Anda tidak ditampilkan ke warga lain. Data tidak dijual atau dibagikan ke pihak ketiga untuk iklan.</li>
      </ul>

      <h2>Usaha yang Anda daftarkan</h2>
      <p>
        Nama usaha, kategori, deskripsi, alamat, dan nomor WhatsApp (hanya bila Anda mengisi dan menyetujuinya) tampil untuk umum
        setelah disetujui pengurus. Anda dapat menyembunyikan atau menghapusnya kapan saja. Bila Anda menghapus akun, usaha itu
        disembunyikan dan nomor WhatsApp-nya dikosongkan.
      </p>

      <h2>CCTV lingkungan</h2>
      <p>
        Bila lingkungan memakai CCTV, siaran dikelola dari panel dan hanya untuk pengurus. Rekaman, bila diaktifkan, disimpan pada
        perangkat di lokasi dan dihapus otomatis sesuai masa simpan yang diatur pengurus pada perangkat tersebut.
      </p>

      <h2>Chat warga</h2>
      <ul>
        <li>Saluran lingkungan dapat dibaca semua warga aktif. <strong>Grup privat hanya dapat dibaca anggotanya</strong>; pengurus tidak membaca atau mengelola grup privat.</li>
        <li>Bila seorang warga melaporkan sebuah pesan, hanya pesan itu yang ditinjau pengurus (tanpa percakapan di sekitarnya dan tanpa identitas pelapor).</li>
        <li>Pesan disimpan paling lama <strong>1 tahun</strong>, lalu dihapus permanen. Pesan yang Anda hapus dihapus permanen setelah 30 hari. Pesan yang sedang dilaporkan dan belum ditinjau ditahan sampai selesai ditinjau.</li>
      </ul>

      <h2>Hak Anda</h2>
      <ul>
        <li><strong>Melihat dan memperbaiki</strong> data alamat Anda di halaman <Link href="/akun">Akun saya</Link>.</li>
        <li><strong>Menghapus akun</strong> kapan saja di halaman Akun saya. Nama dan nomor HP dikosongkan dan data alamat dihapus.</li>
        <li><strong>Menarik persetujuan</strong> dengan menghapus akun, atau meminta bantuan pengurus.</li>
      </ul>

      <h2>Penyimpanan dan keamanan</h2>
      <p>
        Data disimpan pada basis data terkelola. Sandi di-hash, sesi masuk memakai cookie aman, dan akses pengurus dibatasi menurut peran.
        Tidak ada sistem yang sepenuhnya kebal; bila terjadi insiden yang berdampak pada data Anda, pengurus akan memberi tahu warga.
      </p>

      <h2>Kontak</h2>
      <p>Pertanyaan atau permintaan terkait data pribadi: hubungi pengurus lingkungan Anda.</p>

      <p><Link href="/daftar">Kembali ke pendaftaran</Link></p>
    </div>
  );
}
