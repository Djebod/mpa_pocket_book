import { NextResponse } from "next/server";
import { readSheet, isSheetsConfigured } from "@/lib/google/sheetsClient";
import { isFirebaseVerifyConfigured, verifyFirebaseIdToken } from "@/lib/firebaseVerify";

/**
 * Login Google: browser mengirim ID token Firebase, server memverifikasi
 * lalu mencocokkan email-nya dengan tab Members. Hanya email yang sudah
 * didaftarkan Admin di Kelola Member yang boleh masuk.
 *
 * Kalau Google Sheets belum dikonfigurasi (mode lokal), server hanya
 * mengembalikan email terverifikasi dan pencocokan member dilakukan
 * browser terhadap data lokalnya.
 */
export async function POST(request) {
  if (!isFirebaseVerifyConfigured()) {
    return NextResponse.json({ ok: false, error: "Login Google belum dikonfigurasi di server." }, { status: 503 });
  }

  let identity;
  try {
    const { idToken } = await request.json();
    identity = await verifyFirebaseIdToken(idToken);
  } catch (err) {
    console.warn("Verifikasi token Google gagal:", err.message || err);
    return NextResponse.json(
      { ok: false, error: "Login Google tidak dapat diverifikasi. Coba lagi." },
      { status: 401 }
    );
  }

  if (!isSheetsConfigured()) {
    return NextResponse.json({ ok: true, sheetsConfigured: false, email: identity.email, name: identity.name });
  }

  try {
    const members = await readSheet("Members");
    const found = members.find((m) => String(m.email || "").trim().toLowerCase() === identity.email);
    if (!found) {
      return NextResponse.json(
        {
          ok: false,
          error: `Email ${identity.email} belum terdaftar sebagai member. Hubungi Admin untuk didaftarkan.`,
        },
        { status: 403 }
      );
    }
    const { password: _password, ...member } = found;
    return NextResponse.json({ ok: true, sheetsConfigured: true, email: identity.email, member });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}
