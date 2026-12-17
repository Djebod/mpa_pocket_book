import { NextResponse } from "next/server";
import {
  readSheet,
  appendRecord,
  updateRecordById,
  deleteRecordById,
  ensureSheetTab,
  isSheetsConfigured,
} from "@/lib/google/sheetsClient";
import { requireUser } from "@/lib/apiAuth";

// Selalu dijalankan saat diminta (jangan di-cache saat build) — data klaim
// harus selalu yang terbaru dari Sheets.
export const dynamic = "force-dynamic";

const SHEET = "ClaimTracking";

export async function GET(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, claims: [] });
  }
  const { user, response: authResponse } = await requireUser(request);
  if (authResponse) return authResponse;
  try {
    await ensureSheetTab(SHEET);
    const all = await readSheet(SHEET);
    // Member hanya menerima klaim yang di-tag atas namanya. Disaring di
    // server supaya klaim orang lain tidak pernah sampai ke browsernya.
    const claims =
      user.role === "admin" ? all : all.filter((c) => user.id && String(c.memberId) === String(user.id));
    return NextResponse.json({ configured: true, claims });
  } catch (err) {
    return NextResponse.json({ configured: true, error: String(err.message || err) }, { status: 500 });
  }
}

/**
 * Perubahan satu klaim saja (tambah / ubah / hapus) — hanya baris yang
 * bersangkutan yang disentuh di Sheet, supaya dua Admin yang bekerja
 * bersamaan tidak saling menimpa data klaim lain.
 */
export async function PATCH(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, error: "Google Sheets belum dikonfigurasi." }, { status: 503 });
  }
  const { response: authResponse } = await requireUser(request, { admin: true });
  if (authResponse) return authResponse;
  try {
    const { action, id, claim, updates } = await request.json();
    await ensureSheetTab(SHEET);

    if (action === "add") {
      if (!claim?.id) {
        return NextResponse.json({ ok: false, error: "Data klaim tidak lengkap." }, { status: 400 });
      }
      await appendRecord(SHEET, claim);
      return NextResponse.json({ ok: true });
    }

    if (action === "update") {
      if (!id) return NextResponse.json({ ok: false, error: "id klaim wajib dikirim." }, { status: 400 });
      const found = await updateRecordById(SHEET, id, updates || {});
      if (!found) {
        return NextResponse.json({ ok: false, error: "Klaim tidak ditemukan di Google Sheets." }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "delete") {
      if (!id) return NextResponse.json({ ok: false, error: "id klaim wajib dikirim." }, { status: 400 });
      // Kalau barisnya sudah tidak ada, anggap berhasil (hasil akhirnya sama).
      await deleteRecordById(SHEET, id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: `Aksi tidak dikenal: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}
