import { describe, expect, it } from "vitest";
// @ts-expect-error konfigurasi .mjs tanpa tipe
import nextConfig from "../next.config.mjs";
import { REPORT_THROTTLE } from "@/lib/chat";

describe("header keamanan (next.config)", () => {
  it("dipasang untuk semua rute dan memuat header dasar", async () => {
    const rules = await nextConfig.headers();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    const keys = rules[0].headers.map((h: { key: string }) => h.key);
    for (const k of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security"]) {
      expect(keys).toContain(k);
    }
    expect(nextConfig.poweredByHeader).toBe(false);
  });
  it("batas laporan pesan chat wajar", () => {
    expect(REPORT_THROTTLE.max).toBeGreaterThan(0);
    expect(REPORT_THROTTLE.windowMinutes).toBe(60);
  });
});
