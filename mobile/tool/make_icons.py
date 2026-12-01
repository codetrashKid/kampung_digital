"""Membuat gambar ikon dan splash aplikasi (siluet kota senja, hijau merek).

Jalankan dari folder mobile/ bila desain diubah:  python tool/make_icons.py
Hasil di assets/icon/ (di-commit agar CI tidak butuh Python/Pillow).
Dipakai oleh flutter_launcher_icons dan flutter_native_splash (lihat pubspec.yaml).
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "assets" / "icon"
OUT.mkdir(parents=True, exist_ok=True)

GREEN = (15, 107, 74)
GREEN_DARK = (8, 70, 49)
WHITE = (255, 255, 255)
WARM = (255, 214, 102)
S = 1024  # ukuran kanvas


def skyline(draw: ImageDraw.ImageDraw, scale: float, ox: float, oy: float, body, windows) -> None:
    """Gambar deretan gedung + rumah kecil; koordinat dasar 1024 dikalikan scale lalu digeser (ox, oy)."""

    def r(x0, y0, x1, y1, fill):
        draw.rectangle([ox + x0 * scale, oy + y0 * scale, ox + x1 * scale, oy + y1 * scale], fill=fill)

    base = 760
    # (x0, lebar, tinggi)
    towers = [(205, 60, 250), (270, 130, 400), (410, 100, 300), (520, 140, 470), (670, 110, 330), (790, 90, 220)]
    for x0, w, h in towers:
        r(x0, base - h, x0 + w, base, body)
        # jendela
        for wy in range(base - h + 30, base - 40, 52):
            for wx in range(x0 + 18, x0 + w - 24, 34):
                r(wx, wy, wx + 16, wy + 24, windows)
    # rumah kecil di depan (atap segitiga)
    hx, hw, hh = 60, 130, 110
    r(hx, base - hh, hx + hw, base, body)
    draw.polygon(
        [(ox + (hx - 14) * scale, oy + (base - hh) * scale), (ox + (hx + hw / 2) * scale, oy + (base - hh - 80) * scale), (ox + (hx + hw + 14) * scale, oy + (base - hh) * scale)],
        fill=body,
    )
    r(hx + 50, base - 70, hx + 80, base, windows)
    # tanah
    r(40, base, 984, base + 36, body)


def icon_full() -> Image.Image:
    """Ikon biasa (iOS dan Android lama): latar hijau bergradasi, matahari senja, siluet putih."""
    img = Image.new("RGB", (S, S), GREEN)
    d = ImageDraw.Draw(img)
    for y in range(S):  # gradasi vertikal hijau -> hijau tua
        t = y / S
        d.line([(0, y), (S, y)], fill=tuple(int(GREEN[i] * (1 - t) + GREEN_DARK[i] * t) for i in range(3)))
    d.ellipse([610, 150, 830, 370], fill=WARM)
    skyline(d, 1.0, 0, 0, WHITE, GREEN)
    return img


def foreground(scale: float) -> Image.Image:
    """Lapisan depan transparan; di dalam zona aman adaptive icon (sekitar 66% bagian tengah)."""
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    off = S * (1 - scale) / 2
    d.ellipse([off + 610 * scale, off + 150 * scale, off + 830 * scale, off + 370 * scale], fill=WARM)
    skyline(d, scale, off, off, WHITE, GREEN)
    return img


if __name__ == "__main__":
    icon_full().save(OUT / "icon.png")
    foreground(0.62).save(OUT / "icon_foreground.png")  # adaptive Android (latar hijau dari pubspec)
    foreground(0.70).save(OUT / "splash_logo.png")  # splash: logo di atas latar hijau
    print("Selesai:", ", ".join(sorted(p.name for p in OUT.iterdir())))
