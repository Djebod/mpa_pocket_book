"use client";

import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";

/**
 * Firebase dipakai HANYA untuk login Google (Firebase Authentication).
 * Data aplikasi tetap di Google Sheets — lihat lib/store.js.
 *
 * Nilai-nilai di bawah memang boleh terbaca browser (awalan NEXT_PUBLIC_);
 * keamanannya ada di verifikasi token di server (lib/firebaseVerify.js)
 * dan pencocokan email dengan daftar member.
 */
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FB_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FB_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FB_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FB_APP_ID,
};

/** false kalau env Firebase belum diisi — tombol Google disembunyikan. */
export function isFirebaseConfigured() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId);
}

function getFirebaseAuth() {
  if (!isFirebaseConfigured()) return null;
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  return getAuth(app);
}

/** Membuka popup pilih akun Google. Mengembalikan ID token untuk diverifikasi server. */
export async function signInWithGooglePopup() {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Login Google belum dikonfigurasi.");
  const provider = new GoogleAuthProvider();
  // Selalu tampilkan pilihan akun, supaya member bisa ganti akun Google.
  provider.setCustomParameters({ prompt: "select_account" });
  const result = await signInWithPopup(auth, provider);
  return result.user.getIdToken();
}

/** Menunggu Firebase selesai memulihkan login sebelumnya. null = belum login. */
export async function waitForFirebaseUser() {
  const auth = getFirebaseAuth();
  if (!auth) return null;
  await auth.authStateReady();
  return auth.currentUser;
}

/**
 * Pengganti fetch() untuk semua panggilan ke /api/*: otomatis menyertakan
 * ID token Firebase milik pengguna yang sedang login (diperbarui sendiri
 * oleh Firebase kalau hampir kedaluwarsa). Server menolak permintaan
 * tanpa token yang sah — lihat lib/apiAuth.js.
 */
export async function authFetch(input, init = {}) {
  const headers = new Headers(init.headers || {});
  try {
    const user = await waitForFirebaseUser();
    if (user) headers.set("Authorization", `Bearer ${await user.getIdToken()}`);
  } catch (err) {
    console.warn("Gagal mengambil token login:", err);
  }
  return fetch(input, { ...init, headers });
}

export async function signOutFirebase() {
  const auth = getFirebaseAuth();
  if (!auth) return;
  try {
    await signOut(auth);
  } catch (err) {
    console.warn("Gagal keluar dari Firebase:", err);
  }
}
