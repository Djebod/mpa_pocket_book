import { NextResponse } from "next/server";
import {
  readSheet,
  writeSheet,
  appendRecord,
  updateRecordById,
  deleteRecordById,
  isSheetsConfigured,
} from "@/lib/google/sheetsClient";
import { requireUser } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

// Kolom status validasi hanya boleh diisi Admin.
const VALIDATION_RESET = { validated: "FALSE", validatedAt: "", validatedBy: "" };
const ADMIN_ONLY_FIELDS = ["invalid", "invalidAt", "invalidBy", "memberId", "memberName"];

function forbidden(error) {
  return NextResponse.json({ ok: false, error }, { status: 403 });
}

async function findActivity(id) {
  const rows = await readSheet("Activities");
  return rows.find((a) => String(a.id) === String(id)) || null;
}

export async function GET(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, activities: [] });
  }
  const { response: authResponse } = await requireUser(request);
  if (authResponse) return authResponse;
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
  const { response: authResponse } = await requireUser(request, { admin: true });
  if (authResponse) return authResponse;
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
  const { user, response: authResponse } = await requireUser(request);
  if (authResponse) return authResponse;
  const isAdmin = user.role === "admin";
  try {
    const { action, id, activity, updates } = await request.json();

    if (action === "add") {
      if (!activity?.id) {
        return NextResponse.json({ ok: false, error: "Data aktivitas tidak lengkap." }, { status: 400 });
      }
      if (!isAdmin) {
        if (activity.memberId !== user.id) return forbidden("Aktivitas hanya boleh dicatat atas nama Anda sendiri.");
        // id yang sudah dipakai aktivitas orang lain tidak boleh ditimpa.
        const existing = await findActivity(activity.id);
        if (existing && existing.memberId !== user.id) return forbidden("Aktivitas ini bukan milik Anda.");
        Object.assign(activity, VALIDATION_RESET, { invalid: "FALSE", invalidAt: "", invalidBy: "" });
      }
      await appendRecord("Activities", activity);
      return NextResponse.json({ ok: true });
    }

    if (action === "update") {
      if (!id) return NextResponse.json({ ok: false, error: "id aktivitas wajib dikirim." }, { status: 400 });
      const changes = { ...(updates || {}) };
      if (!isAdmin) {
        const existing = await findActivity(id);
        if (existing && existing.memberId !== user.id) return forbidden("Aktivitas ini bukan milik Anda.");
        // Member boleh mengedit isi aktivitasnya, tapi tidak boleh
        // menandainya Valid / mengubah tanda Tidak Valid dari Admin.
        ADMIN_ONLY_FIELDS.forEach((key) => delete changes[key]);
        if ("validated" in changes || "validatedAt" in changes || "validatedBy" in changes) {
          Object.assign(changes, VALIDATION_RESET);
        }
      }
      const found = await updateRecordById("Activities", id, changes);
      if (!found) {
        return NextResponse.json({ ok: false, error: "Aktivitas tidak ditemukan di Google Sheets." }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "delete") {
      if (!id) return NextResponse.json({ ok: false, error: "id aktivitas wajib dikirim." }, { status: 400 });
      // Kalau barisnya sudah tidak ada, anggap berhasil (hasil akhirnya sama).
      if (!isAdmin) {
        const existing = await findActivity(id);
        if (existing && existing.memberId !== user.id) return forbidden("Aktivitas ini bukan milik Anda.");
      }
      await deleteRecordById("Activities", id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: `Aksi tidak dikenal: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}
