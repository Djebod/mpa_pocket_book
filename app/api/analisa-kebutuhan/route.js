import { NextResponse } from "next/server";
import { readSheet, writeSheet, isSheetsConfigured } from "@/lib/google/sheetsClient";
import { requireUser } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, analisaKebutuhan: null });
  }
  const { response: authResponse } = await requireUser(request);
  if (authResponse) return authResponse;
  try {
    const rows = await readSheet("AnalisaKebutuhan");
    return NextResponse.json({ configured: true, analisaKebutuhan: rows[0] || null });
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
    const { analisaKebutuhan } = await request.json();
    await writeSheet("AnalisaKebutuhan", analisaKebutuhan ? [analisaKebutuhan] : []);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}
