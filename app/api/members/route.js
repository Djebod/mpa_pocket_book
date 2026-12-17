import { NextResponse } from "next/server";
import {
  readSheet,
  writeSheet,
  updateRecordById,
  deleteRecordById,
  ensureSheetTab,
  isSheetsConfigured,
} from "@/lib/google/sheetsClient";
import { requireUser, clearMembersCache } from "@/lib/apiAuth";
import { isSuperAdminEmail } from "@/lib/admins";
import { MEMBER_ACTIVE, MEMBER_INACTIVE, isMemberActive } from "@/lib/memberStatus";

export const dynamic = "force-dynamic";

const normEmail = (m) => String(m?.email || "").trim().toLowerCase();
const isAdminRow = (m) => isSuperAdminEmail(m?.email) || m?.role === "admin";

export async function GET(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, members: [] });
  }
  const { response } = await requireUser(request);
  if (response) return response;
  try {
    const rows = await readSheet("Members");
    // Kolom password peninggalan login lama tidak pernah dikirim ke browser.
    const members = rows.map(({ password: _password, ...m }) => m);
    return NextResponse.json({ configured: true, members });
  } catch (err) {
    return NextResponse.json({ configured: true, error: String(err.message || err) }, { status: 500 });
  }
}

export async function POST(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, error: "Google Sheets belum dikonfigurasi." }, { status: 503 });
  }
  const { user, response } = await requireUser(request, { admin: true });
  if (response) return response;
  try {
    const { members } = await request.json();
    const incoming = Array.isArray(members) ? members : [];

    // Jalur ini hanya untuk tambah & ubah data. Status aktif/nonaktif dan
    // hapus permanen lewat PATCH — jadi data browser yang sudah basi tidak
    // bisa mengaktifkan lagi atau menghilangkan member tanpa sengaja.
    const current = await readSheet("Members");
    const currentById = new Map(current.map((m) => [String(m.id), m]));
    const incomingIds = new Set(incoming.map((m) => String(m.id)));
    const next = [
      ...incoming.map((m) => {
        const old = currentById.get(String(m.id));
        if (!old) return m;
        return { ...m, status: old.status, statusChangedAt: old.statusChangedAt, statusChangedBy: old.statusChangedBy };
      }),
      ...current.filter((m) => !incomingIds.has(String(m.id))),
    ];

    // Email kosong/dobel akan membuat login tidak menentu — tolak.
    const emails = next.map(normEmail);
    if (emails.some((e) => !e) || new Set(emails).size !== emails.length) {
      return NextResponse.json(
        { ok: false, error: "Setiap member wajib punya email, dan tidak boleh ada email yang sama." },
        { status: 400 }
      );
    }

    // Selain Super Admin, tidak boleh mengubah email akun Super Admin.
    if (!user.superAdmin) {
      for (const old of current.filter((m) => isSuperAdminEmail(m.email))) {
        const kept = next.find((m) => String(m.id) === String(old.id));
        if (normEmail(kept) !== normEmail(old)) {
          return NextResponse.json(
            { ok: false, error: "Email akun Super Admin tidak boleh diubah." },
            { status: 403 }
          );
        }
      }
    }

    await writeSheet("Members", next);
    clearMembersCache();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}

/**
 * Perubahan satu member saja:
 *   { action: "status", id, active }  -> aktifkan / nonaktifkan
 *   { action: "delete", id }          -> hapus permanen (Super Admin saja,
 *                                        member nonaktif tanpa data terkait)
 */
export async function PATCH(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, error: "Google Sheets belum dikonfigurasi." }, { status: 503 });
  }
  const { user, response } = await requireUser(request, { admin: true });
  if (response) return response;

  const fail = (status, error) => NextResponse.json({ ok: false, error }, { status });
  try {
    const { action, id, active } = await request.json();
    const members = await readSheet("Members");
    const target = members.find((m) => id && String(m.id) === String(id));
    if (!target) return fail(404, "Member tidak ditemukan. Muat ulang halaman lalu coba lagi.");
    if (isSuperAdminEmail(target.email)) return fail(403, "Akun Super Admin tidak bisa dinonaktifkan atau dihapus.");

    if (action === "status") {
      if (typeof active !== "boolean") return fail(400, "Status baru wajib dikirim.");
      if (isAdminRow(target) && !user.superAdmin) {
        return fail(403, "Hanya Super Admin yang boleh mengubah status akun Admin.");
      }
      const updates = {
        status: active ? MEMBER_ACTIVE : MEMBER_INACTIVE,
        statusChangedAt: new Date().toISOString(),
        statusChangedBy: user.name || user.email,
      };
      const found = await updateRecordById("Members", target.id, updates);
      clearMembersCache();
      if (!found) return fail(404, "Member tidak ditemukan di Google Sheets.");
      return NextResponse.json({ ok: true, updates });
    }

    if (action === "delete") {
      if (!user.superAdmin) return fail(403, "Hanya Super Admin yang boleh menghapus member permanen.");
      if (isMemberActive(target)) return fail(409, "Nonaktifkan member ini dulu sebelum menghapusnya permanen.");

      await ensureSheetTab("ClaimTracking");
      const [activities, contacts, claims] = await Promise.all([
        readSheet("Activities"),
        readSheet("Contacts"),
        readSheet("ClaimTracking"),
      ]);
      const owned = (rows) => rows.filter((r) => String(r.memberId) === String(target.id)).length;
      const related = [
        [owned(activities), "aktivitas"],
        [owned(contacts), "prospek"],
        [owned(claims), "klaim"],
        [members.filter((m) => String(m.directLeaderId) === String(target.id)).length, "bawahan"],
      ].filter(([count]) => count > 0);
      if (related.length > 0) {
        const detail = related.map(([count, label]) => `${count} ${label}`).join(", ");
        return fail(409, `Tidak bisa dihapus permanen karena masih punya ${detail}. Biarkan nonaktif saja.`);
      }

      await deleteRecordById("Members", target.id);
      clearMembersCache();
      return NextResponse.json({ ok: true });
    }

    return fail(400, `Aksi tidak dikenal: ${action}`);
  } catch (err) {
    return fail(500, String(err.message || err));
  }
}
