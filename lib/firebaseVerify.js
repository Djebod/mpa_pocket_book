import { google } from "googleapis";

/**
 * Verifikasi ID token Firebase di SERVER, tanpa firebase-admin: tanda
 * tangan token dicek dengan kunci publik resmi Google, lalu dipastikan
 * token itu memang diterbitkan untuk project Firebase kita.
 *
 * Dengan begini email yang dipakai login benar-benar dijamin Google —
 * bukan sekadar klaim dari browser.
 */
const CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts = { certs: null, expiresAt: 0 };

async function getFirebaseCerts() {
  if (cachedCerts.certs && Date.now() < cachedCerts.expiresAt) return cachedCerts.certs;
  const res = await fetch(CERTS_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`Gagal mengambil kunci publik Google (status ${res.status}).`);
  const certs = await res.json();
  const maxAge = /max-age=(\d+)/.exec(res.headers.get("cache-control") || "");
  cachedCerts = { certs, expiresAt: Date.now() + (maxAge ? Number(maxAge[1]) : 3600) * 1000 };
  return certs;
}

export function isFirebaseVerifyConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_FB_PROJECT_ID);
}

/**
 * Mengembalikan { email, name, uid } kalau token sah. Melempar error
 * kalau token palsu, kedaluwarsa, milik project lain, atau email-nya
 * belum terverifikasi.
 */
export async function verifyFirebaseIdToken(idToken) {
  const projectId = process.env.NEXT_PUBLIC_FB_PROJECT_ID;
  if (!projectId) throw new Error("NEXT_PUBLIC_FB_PROJECT_ID belum diatur.");
  if (!idToken || typeof idToken !== "string") throw new Error("Token tidak ada.");

  const certs = await getFirebaseCerts();
  const client = new google.auth.OAuth2();
  const ticket = await client.verifySignedJwtWithCertsAsync(idToken, certs, projectId, [
    `https://securetoken.google.com/${projectId}`,
  ]);
  const payload = ticket.getPayload();

  if (!payload?.sub || !payload.email) throw new Error("Token tidak memuat email.");
  if (payload.email_verified !== true) throw new Error("Email akun Google belum terverifikasi.");

  return {
    uid: payload.sub,
    email: String(payload.email).trim().toLowerCase(),
    name: payload.name || "",
  };
}
