import { NextResponse } from "next/server";
import {
  readSheet,
  writeSheet,
  appendRecord,
  updateRecordById,
  deleteRecordById,
  isSheetsConfigured,
} from "@/lib/google/sheetsClient";

export async function GET() {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, activities: [] });
  }
  try {
    const activities = await readSheet("Activities");
    return NextResponse.json({ configured: true, activities });
  } catch (err) {
    return NextResponse.json({ configured: true, error: String(err.message || err) }, { status: 500 });
  }
}

export async function POST(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, error: "Google Sheets belum dikonfigurasi." }, { status: 503 });
  }
  try {
    const { activities } = await request.json();
    await writeSheet("Activities", activities || []);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}

/**
 * Perubahan satu aktivitas saja (tambah / ubah / hapus) — hanya baris
 * yang bersangkutan yang disentuh di Sheet, tidak menimpa seluruh tab
 * seperti POST. Dipakai untuk semua perubahan aktivitas sehari-hari
 * (catat aktivitas, edit, validasi Admin, hapus).
 */
export async function PATCH(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, error: "Google Sheets belum dikonfigurasi." }, { status: 503 });
  }
  try {
    const { action, id, activity, updates } = await request.json();

    if (action === "add") {
      if (!activity?.id) {
        return NextResponse.json({ ok: false, error: "Data aktivitas tidak lengkap." }, { status: 400 });
      }
      await appendRecord("Activities", activity);
      return NextResponse.json({ ok: true });
    }

    if (action === "update") {
      if (!id) return NextResponse.json({ ok: false, error: "id aktivitas wajib dikirim." }, { status: 400 });
      const found = await updateRecordById("Activities", id, updates || {});
      if (!found) {
        return NextResponse.json({ ok: false, error: "Aktivitas tidak ditemukan di Google Sheets." }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "delete") {
      if (!id) return NextResponse.json({ ok: false, error: "id aktivitas wajib dikirim." }, { status: 400 });
      // Kalau barisnya sudah tidak ada, anggap berhasil (hasil akhirnya sama).
      await deleteRecordById("Activities", id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: `Aksi tidak dikenal: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}
