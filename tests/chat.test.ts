import { describe, expect, it } from "vitest";
import {
  MAX_MESSAGES_PER_MINUTE,
  MAX_MESSAGE_LENGTH,
  MAX_PAGE,
  DEFAULT_PAGE,
  canDeleteMessage,
  canWriteChannel,
  clampPageSize,
  isChatStaff,
  isMuted,
  isRateLimited,
  parseMessageBody,
  parseMuteDays,
  parseSeq,
} from "@/lib/chat";

describe("moderasi: bisu", () => {
  it("parseMuteDays hanya menerima pilihan yang tersedia", () => {
    expect(parseMuteDays("1")).toBe(1);
    expect(parseMuteDays("7")).toBe(7);
    expect(parseMuteDays("30")).toBe(30);
    expect(parseMuteDays("2")).toBeNull();
    expect(parseMuteDays("abc")).toBeNull();
    expect(parseMuteDays("")).toBeNull();
    expect(parseMuteDays(7)).toBeNull();
    expect(parseMuteDays(null)).toBeNull();
  });
  it("isMuted: aktif hanya bila batas waktu belum lewat", () => {
    const now = new Date("2026-11-30T10:00:00Z");
    expect(isMuted(null, now)).toBe(false);
    expect(isMuted(new Date("2026-11-30T09:59:59Z"), now)).toBe(false);
    expect(isMuted(new Date("2026-11-30T10:00:00Z"), now)).toBe(false);
    expect(isMuted(new Date("2026-12-01T10:00:00Z"), now)).toBe(true);
  });
});

describe("parseMessageBody", () => {
  it("memangkas spasi dan menerima pesan biasa", () => {
    expect(parseMessageBody("  Halo warga  ")).toEqual({ ok: true, value: "Halo warga" });
  });
  it("menolak kosong, bukan teks, dan terlalu panjang", () => {
    expect(parseMessageBody("   ").ok).toBe(false);
    expect(parseMessageBody(null).ok).toBe(false);
    expect(parseMessageBody(123).ok).toBe(false);
    expect(parseMessageBody("a".repeat(MAX_MESSAGE_LENGTH + 1)).ok).toBe(false);
    expect(parseMessageBody("a".repeat(MAX_MESSAGE_LENGTH)).ok).toBe(true);
  });
  it("membuang karakter kontrol tetapi menjaga baris baru", () => {
    expect(parseMessageBody("a\u0000b\u0007c\r\nd")).toEqual({ ok: true, value: "abc\nd" });
  });
});

describe("kursor dan halaman", () => {
  it("parseSeq hanya menerima bilangan bulat positif", () => {
    expect(parseSeq("12")).toBe(12);
    expect(parseSeq("0")).toBeNull();
    expect(parseSeq("-1")).toBeNull();
    expect(parseSeq("1.5")).toBeNull();
    expect(parseSeq("abc")).toBeNull();
    expect(parseSeq(null)).toBeNull();
  });
  it("clampPageSize membatasi ukuran halaman", () => {
    expect(clampPageSize(null)).toBe(DEFAULT_PAGE);
    expect(clampPageSize("abc")).toBe(DEFAULT_PAGE);
    expect(clampPageSize("0")).toBe(DEFAULT_PAGE);
    expect(clampPageSize("20")).toBe(20);
    expect(clampPageSize("9999")).toBe(MAX_PAGE);
  });
});

describe("hak akses chat", () => {
  it("staf = pengurus, admin lingkungan, super admin platform", () => {
    expect(isChatStaff("pengurus", "user")).toBe(true);
    expect(isChatStaff("admin_lingkungan", "user")).toBe(true);
    expect(isChatStaff("warga", "super_admin")).toBe(true);
    expect(isChatStaff("warga", "user")).toBe(false);
    expect(isChatStaff("penjual", "user")).toBe(false);
  });
  it("saluran satu arah hanya bisa ditulis staf", () => {
    expect(canWriteChannel({ staff_only_write: true }, false)).toBe(false);
    expect(canWriteChannel({ staff_only_write: true }, true)).toBe(true);
    expect(canWriteChannel({ staff_only_write: false }, false)).toBe(true);
  });
  it("hapus pesan: penulis sendiri atau staf", () => {
    expect(canDeleteMessage("a", false, "a")).toBe(true);
    expect(canDeleteMessage("a", false, "b")).toBe(false);
    expect(canDeleteMessage("a", true, "b")).toBe(true);
    expect(canDeleteMessage("a", false, null)).toBe(false);
  });
  it("pembatasan pesan per menit", () => {
    expect(isRateLimited(MAX_MESSAGES_PER_MINUTE - 1)).toBe(false);
    expect(isRateLimited(MAX_MESSAGES_PER_MINUTE)).toBe(true);
  });
});

import { canManageGroup, parseGroupCode, parseGroupName } from "@/lib/chat";

describe("grup", () => {
  it("parseGroupName merapikan spasi dan membatasi panjang", () => {
    expect(parseGroupName("  Arisan   Blok C ")).toEqual({ ok: true, value: "Arisan Blok C" });
    expect(parseGroupName("ab").ok).toBe(false);
    expect(parseGroupName("x".repeat(61)).ok).toBe(false);
    expect(parseGroupName(null).ok).toBe(false);
    expect(parseGroupName("Ronda\u0000Malam")).toEqual({ ok: true, value: "Ronda Malam" });
  });
  it("parseGroupCode menerima format berstrip/huruf kecil, menolak yang tidak sah", () => {
    expect(parseGroupCode("abcd-efgh")).toBe("ABCDEFGH");
    expect(parseGroupCode("ABCDEFG0")).toBeNull();
    expect(parseGroupCode(12345678)).toBeNull();
  });
  it("hanya pemilik yang mengelola grup", () => {
    expect(canManageGroup("a", "a")).toBe(true);
    expect(canManageGroup("a", "b")).toBe(false);
    expect(canManageGroup("a", null)).toBe(false);
  });
});
