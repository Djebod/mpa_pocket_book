"use client";

// xlsx-js-style = SheetJS + dukungan gaya sel (warna, tebal, garis).
import { isMemberActive } from "@/lib/memberStatus";
import * as XLSX from "xlsx-js-style";
import * as store from "@/lib/store";
import {
  CLAIM_PARTIES,
  CLAIM_WARN_DAYS,
  claimAgeDays,
  claimPill,
  claimReportSummary,
  claimSegments,
  currentEntry,
  formatDateID,
  getStatusConfig,
  isClaimOpen,
  todayISO,
} from "@/lib/claimTracking";

const CATEGORY_LABELS = { nasabah: "Jalur Penjualan", agen: "Jalur Rekrutmen" };

/**
 * Mengekspor daftar aktivitas ke file .xlsx dan otomatis mengunduhnya
 * di browser pengguna (tidak butuh server).
 */
export function exportActivitiesToExcel(activities, filename = "aktivitas-mulia-putri") {
  const rows = activities.map((a) => {
    const config = store.getActivityTypeConfig(a.category, a.type);
    return {
      Tanggal: a.date || "",
      Member: a.memberName || "",
      Jalur: CATEGORY_LABELS[a.category] || a.category || "",
      "Jenis Aktivitas": config?.label || a.type || "",
      Poin: a.points || 0,
      Status: a.validated ? "Valid" : a.invalid ? "Tidak Valid" : "Menunggu Validasi",
      "Nama Kontak": a.contactName || "",
      "Profesi Kontak": a.contactProfession || "",
      "Produk yang Dijual": a.productSold || "",
      "Nominal Premi/Tahun": a.premiumNominal || "",
      [config?.noteLabel || "Catatan"]: a.note || "",
      "Ada Foto": a.photo ? "Ya" : "Tidak",
      "Divalidasi Oleh": a.validatedBy || a.invalidBy || "",
      "Dicatat Pada": a.createdAt ? new Date(a.createdAt).toLocaleString("id-ID") : "",
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = [
    { wch: 12 }, // Tanggal
    { wch: 20 }, // Member
    { wch: 16 }, // Jalur
    { wch: 16 }, // Jenis Aktivitas
    { wch: 8 }, // Poin
    { wch: 16 }, // Status
    { wch: 22 }, // Nama Kontak
    { wch: 18 }, // Profesi Kontak
    { wch: 22 }, // Produk yang Dijual
    { wch: 18 }, // Nominal Premi/Tahun
    { wch: 40 }, // Catatan / Hasil Pertemuan / Level Agen
    { wch: 10 }, // Ada Foto
    { wch: 18 }, // Divalidasi Oleh
    { wch: 20 }, // Dicatat Pada
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Aktivitas");

  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filename}-${dateStamp}.xlsx`);
}


// ---------- Gaya sel untuk ekspor klaim ----------
const XL = {
  ink: "111827",
  gray: "5B6472",
  green: "00A758",
  line: "E2E5EA",
  headFill: "F1F3F5",
  zebra: "F8F9FB",
};
const XL_TONES = {
  blue: { font: "1D4F91", fill: "E3ECF8" },
  amber: { font: "8A5300", fill: "FDEFC8" },
  red: { font: "B42318", fill: "FBE0E0" },
  green: { font: "0B6B3A", fill: "DFF5E8" },
  gray: { font: "4B5563", fill: "ECEEF1" },
};
const xlFill = (rgb) => ({ patternType: "solid", fgColor: { rgb } });
const xlLine = (rgb, style = "thin") => ({ style, color: { rgb } });

/** Ambil sel (dibuat kosong kalau belum ada) supaya bisa diberi gaya. */
function xlCell(sheet, r, c) {
  const ref = XLSX.utils.encode_cell({ r, c });
  if (!sheet[ref]) sheet[ref] = { t: "s", v: "" };
  return sheet[ref];
}

/**
 * Gaya tabel: baris judul kolom abu-abu tebal, baris data selang-seling,
 * teks panjang otomatis turun baris. `extra(rowIndex, colIndex)` boleh
 * mengembalikan gaya tambahan untuk sel tertentu.
 */
function xlStyleTable(sheet, headerRow, rowCount, colCount, extra) {
  for (let c = 0; c < colCount; c++) {
    xlCell(sheet, headerRow, c).s = {
      font: { bold: true, sz: 10, color: { rgb: XL.ink } },
      fill: xlFill(XL.headFill),
      alignment: { vertical: "center", wrapText: true },
      border: { top: xlLine(XL.green, "medium"), bottom: xlLine("C9CED6", "medium") },
    };
  }
  for (let i = 0; i < rowCount; i++) {
    for (let c = 0; c < colCount; c++) {
      const base = {
        font: { sz: 10, color: { rgb: "1F2937" } },
        alignment: { vertical: "top", wrapText: true },
        border: { bottom: xlLine(XL.line) },
      };
      if (i % 2 === 1) base.fill = xlFill(XL.zebra);
      const more = extra ? extra(i, c) : null;
      xlCell(sheet, headerRow + 1 + i, c).s = more
        ? { ...base, ...more, font: { ...base.font, ...more.font }, alignment: { ...base.alignment, ...more.alignment } }
        : base;
    }
  }
  const rows = sheet["!rows"] || [];
  rows[headerRow] = { hpt: 24 };
  sheet["!rows"] = rows;
}

/**
 * Mengekspor klaim (Tracing Klaim) ke file .xlsx berisi 2 sheet:
 *  - "Klaim": satu baris per klaim, dengan status & umur terkini
 *  - "Riwayat Tahapan": satu baris per tahap, dengan lamanya (hari kerja)
 * `agentNameOf(claim)` = nama agen terbaru (nama member bisa berubah).
 */
export function exportClaimsToExcel(claims, { agentNameOf, today = todayISO(), filename = "tracing-klaim" } = {}) {
  const agentOf = (c) => (agentNameOf ? agentNameOf(c) : c.memberName) || "";
  const dateOrEmpty = (iso) => (iso ? formatDateID(iso) : "");
  const amountOf = (c) =>
    c.jumlahKlaim === "" || c.jumlahKlaim === null || c.jumlahKlaim === undefined ? "" : Number(c.jumlahKlaim);

  const claimRows = claims.map((c, i) => {
    const last = currentEntry(c);
    const config = last ? getStatusConfig(last.status) : null;
    return {
      No: i + 1,
      "No. Polis": c.noPolis || "",
      "Nama Pasien / Nasabah": c.namaPasien || "",
      Jenis: c.jenis || "",
      Produk: c.produk || "",
      "Terbit Polis": dateOrEmpty(c.terbitPolis),
      "No. Referensi Klaim": c.noReferensi || "",
      "Tanggal Submit": dateOrEmpty(c.tglSubmit),
      "Mata Uang": amountOf(c) === "" ? "" : c.mataUang || "IDR",
      "Jumlah Klaim": amountOf(c),
      "Hari Kerja": claimAgeDays(c, today),
      Agen: agentOf(c),
      Status: claimPill(c, today).label,
      "Tahap Saat Ini": config?.label || "",
      "Sejak Tanggal": dateOrEmpty(last?.date),
      "Menunggu Pihak": config && !config.final ? CLAIM_PARTIES[config.party] || "" : "",
      "Sudah Ada Keputusan": isClaimOpen(c) ? "Belum" : "Sudah",
      "Keterangan Status Terakhir": last?.note || "",
      Catatan: c.catatan || "",
    };
  });

  const stageRows = claims.flatMap((c) =>
    claimSegments(c, today).map((seg) => ({
      Agen: agentOf(c),
      "Nama Pasien / Nasabah": c.namaPasien || "",
      "No. Polis": c.noPolis || "",
      "No. Referensi Klaim": c.noReferensi || "",
      "Tahap Ke": seg.index + 1,
      Status: seg.config.label,
      "Tanggal Mulai": dateOrEmpty(seg.date),
      "Tanggal Selesai": seg.config.final ? "" : seg.ongoing ? "(masih berjalan)" : dateOrEmpty(seg.endDate),
      "Lama (Hari Kerja)": seg.config.final ? "" : seg.days,
      "Menunggu Pihak": seg.config.final ? "" : CLAIM_PARTIES[seg.config.party] || "",
      Keterangan: seg.note || "",
      "Dicatat Oleh": seg.by || "",
    }))
  );

  // Blok judul + ringkasan di atas tabel, sama seperti versi PDF.
  const summary = claimReportSummary(claims, today);
  const HEADER_ROW = 5; // baris ke-6 (indeks 0) = judul kolom
  const claimSheet = XLSX.utils.aoa_to_sheet([
    ["Laporan Tracing Klaim"],
    [`Status per ${formatDateID(today)} · Manulife Mulia Putri Agency · ${claims.length} klaim`],
    [],
    [
      `Reimbursement belum ada keputusan: ${summary.open}`,
      "",
      "",
      `Bola di Manulife: ${summary.waitingManulife}`,
      "",
      "",
      `Sudah ${CLAIM_WARN_DAYS} hari kerja atau lebih: ${summary.overWarn}`,
      "",
      "",
      `Isu lain (premi, banding, GL): ${summary.others.length}`,
    ],
    [],
  ]);
  XLSX.utils.sheet_add_json(claimSheet, claimRows, { origin: { r: HEADER_ROW, c: 0 } });
  const lastCol = Object.keys(claimRows[0] || { No: 1 }).length - 1;
  claimSheet["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 2 } },
    { s: { r: 3, c: 3 }, e: { r: 3, c: 5 } },
    { s: { r: 3, c: 6 }, e: { r: 3, c: 8 } },
    { s: { r: 3, c: 9 }, e: { r: 3, c: 12 } },
  ];
  // Tombol filter/urut di baris judul kolom.
  claimSheet["!autofilter"] = {
    ref: XLSX.utils.encode_range({ s: { r: HEADER_ROW, c: 0 }, e: { r: HEADER_ROW + claimRows.length, c: lastCol } }),
  };
  claimSheet["!cols"] = [
    { wch: 5 }, // No
    { wch: 14 }, // No. Polis
    { wch: 26 }, // Nama Pasien
    { wch: 24 }, // Jenis
    { wch: 10 }, // Produk
    { wch: 13 }, // Terbit Polis
    { wch: 22 }, // No. Referensi
    { wch: 14 }, // Tanggal Submit
    { wch: 10 }, // Mata Uang
    { wch: 15 }, // Jumlah Klaim
    { wch: 11 }, // Hari Kerja
    { wch: 22 }, // Agen
    { wch: 22 }, // Status
    { wch: 34 }, // Tahap Saat Ini
    { wch: 13 }, // Sejak Tanggal
    { wch: 16 }, // Menunggu Pihak
    { wch: 18 }, // Sudah Ada Keputusan
    { wch: 45 }, // Keterangan Status Terakhir
    { wch: 45 }, // Catatan
  ];

  // --- Gaya: judul, ringkasan, tabel ---
  claimSheet.A1.s = { font: { bold: true, sz: 16, color: { rgb: XL.ink } }, alignment: { vertical: "center" } };
  claimSheet.A2.s = { font: { sz: 10, color: { rgb: XL.gray } }, border: { bottom: xlLine(XL.green, "medium") } };
  for (let c = 1; c <= lastCol; c++) xlCell(claimSheet, 1, c).s = { border: { bottom: xlLine(XL.green, "medium") } };
  [
    [0, 2, XL.ink, XL.headFill],
    [3, 5, XL_TONES.blue.font, XL_TONES.blue.fill],
    [6, 8, XL_TONES.red.font, XL_TONES.red.fill],
    [9, 12, XL_TONES.amber.font, XL_TONES.amber.fill],
  ].forEach(([from, to, font, fill]) => {
    for (let c = from; c <= to; c++) {
      xlCell(claimSheet, 3, c).s = {
        font: { bold: true, sz: 11, color: { rgb: font } },
        fill: xlFill(fill),
        alignment: { vertical: "center", horizontal: "center", wrapText: true },
      };
    }
  });
  const COL = Object.fromEntries(Object.keys(claimRows[0] || {}).map((key, index) => [key, index]));
  xlStyleTable(claimSheet, HEADER_ROW, claimRows.length, lastCol + 1, (i, c) => {
    const claim = claims[i];
    if (c === COL["Nama Pasien / Nasabah"]) return { font: { bold: true, color: { rgb: XL.ink } } };
    if (c === COL["Jumlah Klaim"]) return { font: { bold: true, color: { rgb: XL.ink } }, alignment: { horizontal: "right" }, numFmt: Number.isInteger(Number(claim.jumlahKlaim)) ? "#,##0" : "#,##0.00" };
    if (c === COL.No) return { alignment: { horizontal: "center" } };
    if (c === COL["Hari Kerja"]) {
      const late = isClaimOpen(claim) && claimAgeDays(claim, today) >= CLAIM_WARN_DAYS;
      return { alignment: { horizontal: "center" }, font: late ? { bold: true, color: { rgb: XL_TONES.red.font } } : {} };
    }
    if (c === COL.Status) {
      const tone = XL_TONES[claimPill(claim, today).tone] || XL_TONES.gray;
      return { font: { bold: true, color: { rgb: tone.font } }, fill: xlFill(tone.fill), alignment: { horizontal: "center" } };
    }
    return null;
  });
  claimSheet["!rows"][0] = { hpt: 26 };
  claimSheet["!rows"][3] = { hpt: 22 };

  const stageSheet = XLSX.utils.json_to_sheet(stageRows);
  if (stageRows.length) stageSheet["!autofilter"] = { ref: stageSheet["!ref"] };
  stageSheet["!cols"] = [
    { wch: 22 }, // Agen
    { wch: 26 }, // Nama Pasien
    { wch: 16 }, // No. Polis
    { wch: 24 }, // No. Referensi
    { wch: 9 }, // Tahap Ke
    { wch: 34 }, // Status
    { wch: 14 }, // Tanggal Mulai
    { wch: 16 }, // Tanggal Selesai
    { wch: 16 }, // Lama
    { wch: 16 }, // Menunggu Pihak
    { wch: 45 }, // Keterangan
    { wch: 18 }, // Dicatat Oleh
  ];
  xlStyleTable(stageSheet, 0, stageRows.length, 12, (i, c) =>
    c === 4 || c === 8 ? { alignment: { horizontal: "center" } } : c === 1 ? { font: { bold: true, color: { rgb: XL.ink } } } : null
  );

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, claimSheet, "Klaim");
  XLSX.utils.book_append_sheet(workbook, stageSheet, "Riwayat Tahapan");
  XLSX.writeFile(workbook, `${filename}-${today}.xlsx`);
}

/** Mengekspor daftar member ke file .xlsx. */
export function exportMembersToExcel(members, filename = "member-mulia-putri") {
  const nameById = Object.fromEntries(members.map((m) => [m.id, m.name]));
  const rows = members.map((m) => ({
    Nama: m.name || "",
    Email: m.email || "",
    "No. HP": m.phone || "",
    Role: m.role === "admin" ? "Admin" : "Member",
    Status: isMemberActive(m) ? "Aktif" : "Nonaktif",
    "Direct Leader": nameById[m.directLeaderId] || "",
    "Bergabung Sejak": m.joinedAt || "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = [{ wch: 22 }, { wch: 28 }, { wch: 16 }, { wch: 10 }, { wch: 10 }, { wch: 22 }, { wch: 16 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Member");

  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filename}-${dateStamp}.xlsx`);
}
