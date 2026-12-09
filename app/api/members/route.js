import { NextResponse } from "next/server";
import { readSheet, writeSheet, isSheetsConfigured } from "@/lib/google/sheetsClient";
import { requireUser, clearMembersCache } from "@/lib/apiAuth";
import { isSuperAdminEmail } from "@/lib/admins";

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
    const next = Array.isArray(members) ? members : [];

    // Email kosong/dobel akan membuat login tidak menentu — tolak.
    const emails = next.map(normEmail);
    if (emails.some((e) => !e) || new Set(emails).size !== emails.length) {
      return NextResponse.json(
        { ok: false, error: "Setiap member wajib punya email, dan tidak boleh ada email yang sama." },
        { status: 400 }
      );
    }

    // Aturan yang dulu hanya dijaga di tampilan, sekarang dijaga server:
    // selain Super Admin, tidak boleh menghapus akun Admin maupun
    // mengubah email akun Super Admin.
    if (!user.superAdmin) {
      const current = await readSheet("Members");
      for (const old of current.filter(isAdminRow)) {
        const kept = next.find((m) => String(m.id) === String(old.id));
        const intact = kept && (!isSuperAdminEmail(old.email) || normEmail(kept) === normEmail(old));
        if (!intact) {
          return NextResponse.json(
            { ok: false, error: "Hanya Super Admin yang boleh menghapus akun Admin." },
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
