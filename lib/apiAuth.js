import { NextResponse } from "next/server";
import { readSheet, isSheetsConfigured } from "@/lib/google/sheetsClient";
import { isFirebaseVerifyConfigured, verifyFirebaseIdToken } from "@/lib/firebaseVerify";
import { isSuperAdminEmail } from "@/lib/admins";
import { isMemberActive } from "@/lib/memberStatus";

/**
 * Penjaga route API. Setiap permintaan wajib membawa ID token Firebase
 * (header `Authorization: Bearer <token>`, dipasang otomatis oleh
 * authFetch di lib/firebase.js). Token diverifikasi, lalu email-nya
 * dicocokkan dengan tab Members untuk menentukan siapa & apa role-nya.
 *
 * Role TIDAK pernah dipercaya dari browser — selalu dibaca dari Sheet.
 */

// Daftar member di-cache sebentar supaya satu kali buka aplikasi (belasan
// permintaan sekaligus) tidak membaca tab Members belasan kali.
const MEMBERS_CACHE_MS = 30000;
let membersCache = { promise: null, expiresAt: 0 };

function loadMembers() {
  if (membersCache.promise && Date.now() < membersCache.expiresAt) return membersCache.promise;
  const promise = readSheet("Members");
  membersCache = { promise, expiresAt: Date.now() + MEMBERS_CACHE_MS };
  promise.catch(() => {
    if (membersCache.promise === promise) membersCache = { promise: null, expiresAt: 0 };
  });
  return promise;
}

/** Dipanggil setelah tab Members diubah, supaya role terbaru langsung berlaku. */
export function clearMembersCache() {
  membersCache = { promise: null, expiresAt: 0 };
}

function deny(status, error) {
  return { response: NextResponse.json({ ok: false, error }, { status }) };
}

function toUser(member) {
  const { password: _password, ...safe } = member;
  const superAdmin = isSuperAdminEmail(safe.email);
  return {
    id: safe.id,
    email: String(safe.email || "").trim().toLowerCase(),
    name: safe.name,
    role: superAdmin || safe.role === "admin" ? "admin" : "member",
    superAdmin,
    member: safe,
  };
}

/**
 * Mengembalikan `{ user }` kalau permintaan sah, atau `{ response }`
 * (balasan 401/403 siap kirim) kalau tidak.
 *
 *   const { user, response } = await requireUser(request, { admin: true });
 *   if (response) return response;
 */
export async function requireUser(request, { admin = false } = {}) {
  if (!isFirebaseVerifyConfigured()) {
    return deny(503, "Login Google belum dikonfigurasi di server.");
  }

  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return deny(401, "Anda belum login.");

  let identity;
  try {
    identity = await verifyFirebaseIdToken(token);
  } catch (err) {
    console.warn("Verifikasi token gagal:", err.message || err);
    return deny(401, "Sesi login tidak valid atau sudah berakhir. Silakan login ulang.");
  }

  let found = null;
  if (isSheetsConfigured()) {
    try {
      const members = await loadMembers();
      found = members.find((m) => String(m.email || "").trim().toLowerCase() === identity.email) || null;
    } catch (err) {
      return deny(500, `Gagal membaca daftar member: ${err.message || err}`);
    }
  }

  // Super Admin selalu boleh masuk walau barisnya tidak ada di Sheet
  // (mis. Sheet masih kosong) — supaya tidak pernah terkunci dari luar.
  if (!found && isSuperAdminEmail(identity.email)) {
    found = { id: "mem_superadmin", name: identity.name || "Super Admin", email: identity.email, role: "admin" };
  }

  if (!found) {
    if (isSheetsConfigured()) {
      return deny(403, `Email ${identity.email} belum terdaftar sebagai member. Hubungi Admin untuk didaftarkan.`);
    }
    // Mode lokal (Sheets belum tersambung): daftar member hanya ada di
    // browser, jadi server cukup menjamin email-nya asli.
    return {
      user: { id: "", email: identity.email, name: identity.name, role: "member", superAdmin: false, member: null, local: true },
    };
  }

  // Member nonaktif ditolak di semua route (termasuk login). Super Admin
  // dikecualikan supaya tidak pernah terkunci dari luar.
  if (!isMemberActive(found) && !isSuperAdminEmail(identity.email)) {
    return deny(403, "Akun Anda sedang dinonaktifkan. Hubungi Admin untuk mengaktifkannya lagi.");
  }

  const user = toUser(found);
  if (admin && user.role !== "admin") return deny(403, "Hanya Admin yang boleh melakukan ini.");
  return { user };
}
