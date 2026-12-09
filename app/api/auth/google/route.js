import { NextResponse } from "next/server";
import { isSheetsConfigured } from "@/lib/google/sheetsClient";
import { requireUser } from "@/lib/apiAuth";

export const dynamic = "force-dynamic";

/**
 * Menetapkan sesi: browser mengirim ID token Firebase (lewat header
 * Authorization), server memverifikasi lalu mengembalikan data member
 * pemilik email itu. Dipanggil saat login dan setiap aplikasi dibuka,
 * supaya nama & role di browser selalu mengikuti data terbaru di Sheet.
 *
 * Kalau Google Sheets belum dikonfigurasi (mode lokal), hanya email
 * terverifikasi yang dikembalikan; pencocokan member dilakukan browser.
 */
export async function POST(request) {
  const { user, response } = await requireUser(request);
  if (response) return response;

  if (user.local) {
    return NextResponse.json({ ok: true, sheetsConfigured: false, email: user.email, name: user.name });
  }
  return NextResponse.json({
    ok: true,
    sheetsConfigured: isSheetsConfigured(),
    email: user.email,
    member: user.member,
  });
}
