import { describe, expect, it } from "vitest";
import { canEmbed, mediamtxSnippet, parseCamera, retentionLabel, viewUrlError } from "@/lib/cctv";

const form = (v: Record<string, string>) => ({ get: (n: string) => v[n] ?? null });
const valid = { name: "Gerbang", stream_key: "gerbang", retention_days: "7" };

describe("viewUrlError", () => {
  it("menerima https, dan http hanya untuk jaringan lokal", () => {
    for (const url of ["https://cctv.contoh.id/gerbang", "http://localhost:8888/a", "http://192.168.1.5:8888/a", "http://100.100.1.2/a"]) {
      expect(viewUrlError(url)).toBeNull();
    }
    expect(viewUrlError("http://cctv.contoh.id/a")).not.toBeNull();
    expect(viewUrlError("http://8.8.8.8/a")).not.toBeNull();
  });

  it("menolak rtsp, javascript, sandi di alamat, dan teks bebas", () => {
    for (const url of ["rtsp://192.168.1.5/a", "javascript:alert(1)", "https://admin:rahasia@contoh.id/a", "bukan alamat"]) {
      expect(viewUrlError(url)).not.toBeNull();
    }
  });
});

describe("canEmbed", () => {
  it("hanya menanam alamat https yang sah", () => {
    expect(canEmbed("https://pc.contoh.ts.net/rumah")).toBe(true);
    for (const url of ["http://100.100.1.2:8888/rumah", "javascript:alert(1)", "https://admin:rahasia@contoh.id/a", "bukan alamat"]) {
      expect(canEmbed(url)).toBe(false);
    }
  });
});

describe("parseCamera", () => {
  it("menerima isian minimal", () => {
    expect(parseCamera(form(valid))).toEqual({
      ok: true,
      value: { name: "Gerbang", location_text: null, stream_key: "gerbang", view_url: null, record_enabled: false, retention_days: 7, is_active: false },
    });
  });

  it("menolak kode siaran dan masa simpan yang salah", () => {
    expect(parseCamera(form({ ...valid, stream_key: "ada spasi" })).ok).toBe(false);
    expect(parseCamera(form({ ...valid, stream_key: "a:\n  b" })).ok).toBe(false);
    for (const d of ["", "-1", "366", "1.5"]) expect(parseCamera(form({ ...valid, retention_days: d })).ok).toBe(false);
  });
});

describe("konfigurasi perekam", () => {
  it("menulis pilihan rekam dan masa simpan", () => {
    const s = mediamtxSnippet({ stream_key: "gerbang", record_enabled: true, retention_days: 14 });
    expect(s).toContain("  gerbang:");
    expect(s).toContain("record: yes");
    expect(s).toContain("recordDeleteAfter: 14d");
    expect(mediamtxSnippet({ stream_key: "a1", record_enabled: false, retention_days: 0 })).toContain("recordDeleteAfter: 0s");
  });

  it("memberi label rekaman", () => {
    expect(retentionLabel(false, 7)).toBe("Tidak direkam");
    expect(retentionLabel(true, 0)).toContain("tidak dihapus");
    expect(retentionLabel(true, 3)).toContain("3 hari");
  });
});
