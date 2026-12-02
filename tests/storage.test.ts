import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  newPhotoPath,
  photoToken,
  signedUrls,
  sniffImage,
  storageConfig,
  uploadObject,
  verifyPhotoRef,
} from "@/lib/storage";

const C1 = "11111111-1111-4111-8111-111111111111";
const C2 = "22222222-2222-4222-8222-222222222222";

describe("sniffImage", () => {
  it("mengenali JPEG, PNG, dan WebP dari byte awal", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe("jpg");
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.ext).toBe("png");
    const webp = new Uint8Array([...Buffer.from("RIFF"), 1, 2, 3, 4, ...Buffer.from("WEBP")]);
    expect(sniffImage(webp)?.mime).toBe("image/webp");
  });
  it("menolak file lain (HTML, SVG, kosong) walau diberi nama gambar", () => {
    expect(sniffImage(new Uint8Array(Buffer.from("<html><script>")))).toBeNull();
    expect(sniffImage(new Uint8Array(Buffer.from("<svg xmlns=")))).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
  });
});

describe("token foto", () => {
  beforeEach(() => vi.stubEnv("AUTH_SECRET", "rahasia-uji-yang-cukup-panjang-1234567890"));
  afterEach(() => vi.unstubAllEnvs());

  it("path baru mengikuti pola reports/<lingkungan>/<uuid>.<ext> dan token sahnya lolos", () => {
    const path = newPhotoPath(C1, "jpg");
    expect(path).toMatch(new RegExp(`^reports/${C1}/[0-9a-f-]{36}\\.jpg$`));
    expect(verifyPhotoRef(C1, path, photoToken(C1, path))).toBe(true);
  });
  it("menolak token salah, path milik lingkungan lain, dan path di luar pola", () => {
    const path = newPhotoPath(C1, "png");
    expect(verifyPhotoRef(C1, path, "salah")).toBe(false);
    expect(verifyPhotoRef(C2, path, photoToken(C2, path))).toBe(false); // path bukan milik C2
    const bad = `reports/${C1}/../../x.jpg`;
    expect(verifyPhotoRef(C1, bad, photoToken(C1, bad))).toBe(false);
    expect(verifyPhotoRef(C1, "", "")).toBe(false);
  });
});

describe("klien Supabase Storage", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://abc.supabase.co/");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "kunci-uji");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("mati tanpa env", () => {
    vi.stubEnv("SUPABASE_URL", "");
    expect(storageConfig()).toBeNull();
  });
  it("mengunggah dengan kunci di header dan bucket bawaan", async () => {
    const f = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", f);
    await uploadObject("reports/x/y.jpg", new ArrayBuffer(3), "image/jpeg");
    const [url, init] = f.mock.calls[0];
    expect(url).toBe("https://abc.supabase.co/storage/v1/object/report-photos/reports/x/y.jpg");
    expect(init.headers.Authorization).toBe("Bearer kunci-uji");
    expect(init.headers["x-upsert"]).toBe("false");
  });
  it("melempar galat bila Storage menolak", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 400 }));
    await expect(uploadObject("p", new ArrayBuffer(1), "image/jpeg")).rejects.toThrow();
  });
  it("membuat tautan baca bertanda tangan dan melewati path yang gagal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { path: "a.jpg", signedURL: "/object/sign/report-photos/a.jpg?token=T", error: null },
          { path: "b.jpg", signedURL: null, error: "Not found" },
        ],
      }),
    );
    const m = await signedUrls(["a.jpg", "b.jpg"]);
    expect(m.get("a.jpg")).toBe("https://abc.supabase.co/storage/v1/object/sign/report-photos/a.jpg?token=T");
    expect(m.has("b.jpg")).toBe(false);
  });
  it("galat jaringan tidak membuat halaman gagal", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect((await signedUrls(["a.jpg"])).size).toBe(0);
  });
});
