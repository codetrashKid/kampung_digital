import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "@/lib/csv";
import { canExportResidents } from "@/lib/resident";

describe("csvCell", () => {
  it("kosong untuk null/undefined, apa adanya untuk teks biasa dan angka", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell("Budi")).toBe("Budi");
    expect(csvCell(12)).toBe("12");
  });
  it("memberi tanda kutip bila ada koma, kutip, atau baris baru", () => {
    expect(csvCell("Jl. A, No. 1")).toBe('"Jl. A, No. 1"');
    expect(csvCell('Si "Budi"')).toBe('"Si ""Budi"""');
    expect(csvCell("a\nb")).toBe('"a\nb"');
  });
  it("menetralkan rumus spreadsheet (= + - @)", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("+62812")).toBe("'+62812");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("@cmd")).toBe("'@cmd");
  });
});

describe("toCsv", () => {
  it("diawali BOM, header dulu, baris dipisah CRLF", () => {
    expect(toCsv(["A", "B"], [["x", null], ["y", 2]])).toBe("﻿A,B\r\nx,\r\ny,2\r\n");
  });
});

describe("canExportResidents", () => {
  it("hanya admin lingkungan dan super admin", () => {
    expect(canExportResidents("super_admin")).toBe(true);
    expect(canExportResidents("admin_lingkungan")).toBe(true);
    expect(canExportResidents("pengurus")).toBe(false);
  });
});
