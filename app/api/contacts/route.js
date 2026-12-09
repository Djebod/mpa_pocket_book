import { NextResponse } from "next/server";
import { readSheet, writeSheet, isSheetsConfigured } from "@/lib/google/sheetsClient";
import { requireUser } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, contacts: [] });
  }
  const { response: authResponse } = await requireUser(request);
  if (authResponse) return authResponse;
  try {
    const contacts = await readSheet("Contacts");
    return NextResponse.json({ configured: true, contacts });
  } catch (err) {
    return NextResponse.json({ configured: true, error: String(err.message || err) }, { status: 500 });
  }
}

export async function POST(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, error: "Google Sheets belum dikonfigurasi." }, { status: 503 });
  }
  const { user, response: authResponse } = await requireUser(request);
  if (authResponse) return authResponse;
  try {
    const { contacts } = await request.json();
    const incoming = Array.isArray(contacts) ? contacts : [];

    // Admin boleh menimpa seluruh daftar. Member biasa hanya boleh
    // mengubah kontak MILIKNYA: kontak member lain selalu diambil dari
    // Sheet (bukan dari kiriman browser), jadi tidak bisa diubah/terhapus
    // — termasuk gara-gara data di browser yang sudah basi.
    if (user.role === "admin") {
      await writeSheet("Contacts", incoming);
      return NextResponse.json({ ok: true });
    }

    const current = await readSheet("Contacts");
    const othersById = new Map(current.filter((c) => c.memberId !== user.id).map((c) => [String(c.id), c]));
    const merged = [];
    const used = new Set();
    for (const c of incoming) {
      const key = String(c?.id ?? "");
      if (!key || used.has(key)) continue;
      if (c.memberId === user.id) {
        if (othersById.has(key)) continue; // id itu milik member lain
        merged.push(c);
        used.add(key);
      } else if (othersById.has(key)) {
        merged.push(othersById.get(key));
        used.add(key);
      }
    }
    for (const [key, c] of othersById) {
      if (!used.has(key)) merged.push(c);
    }
    await writeSheet("Contacts", merged);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}
