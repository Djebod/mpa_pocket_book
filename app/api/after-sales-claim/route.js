import { NextResponse } from "next/server";
import { readSheet, writeSheet, isSheetsConfigured } from "@/lib/google/sheetsClient";
import { requireUser } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, afterSalesClaim: [] });
  }
  const { response: authResponse } = await requireUser(request);
  if (authResponse) return authResponse;
  try {
    const afterSalesClaim = await readSheet("AfterSalesClaim");
    return NextResponse.json({ configured: true, afterSalesClaim });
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
    const { afterSalesClaim } = await request.json();
    await writeSheet("AfterSalesClaim", afterSalesClaim || []);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}
