"use client";

import * as XLSX from "xlsx";
import * as store from "@/lib/store";
import {
  CLAIM_PARTIES,
  claimAgeDays,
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
      Agen: agentOf(c),
      Jenis: c.jenis || "",
      "Nama Pasien / Nasabah": c.namaPasien || "",
      "No. Polis": c.noPolis || "",
      Produk: c.produk || "",
      "Terbit Polis": dateOrEmpty(c.terbitPolis),
      "No. Referensi Klaim": c.noReferensi || "",
      "Tanggal Submit": dateOrEmpty(c.tglSubmit),
      "Mata Uang": amountOf(c) === "" ? "" : c.mataUang || "IDR",
      "Jumlah Klaim": amountOf(c),
      "Status Saat Ini": config?.label || "",
      "Sejak Tanggal": dateOrEmpty(last?.date),
      "Menunggu Pihak": config && !config.final ? CLAIM_PARTIES[config.party] || "" : "",
      "Umur (Hari Kerja)": claimAgeDays(c, today),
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

  const claimSheet = XLSX.utils.json_to_sheet(claimRows);
  claimSheet["!cols"] = [
    { wch: 5 }, // No
    { wch: 22 }, // Agen
    { wch: 24 }, // Jenis
    { wch: 26 }, // Nama Pasien
    { wch: 16 }, // No. Polis
    { wch: 12 }, // Produk
    { wch: 13 }, // Terbit Polis
    { wch: 24 }, // No. Referensi
    { wch: 14 }, // Tanggal Submit
    { wch: 10 }, // Mata Uang
    { wch: 16 }, // Jumlah Klaim
    { wch: 34 }, // Status Saat Ini
    { wch: 13 }, // Sejak Tanggal
    { wch: 16 }, // Menunggu Pihak
    { wch: 16 }, // Umur
    { wch: 18 }, // Sudah Ada Keputusan
    { wch: 45 }, // Keterangan Status Terakhir
    { wch: 45 }, // Catatan
  ];

  const stageSheet = XLSX.utils.json_to_sheet(stageRows);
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
    "Direct Leader": nameById[m.directLeaderId] || "",
    "Bergabung Sejak": m.joinedAt || "",
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = [{ wch: 22 }, { wch: 28 }, { wch: 16 }, { wch: 10 }, { wch: 22 }, { wch: 16 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Member");

  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filename}-${dateStamp}.xlsx`);
}
