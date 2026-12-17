"use client";

import { isSuperAdminEmail } from "./admins";
import { MEMBER_ACTIVE, MEMBER_INACTIVE, isMemberActive } from "@/lib/memberStatus";
import {
  authFetch,
  isFirebaseConfigured,
  signInWithGooglePopup,
  signOutFirebase,
  waitForFirebaseUser,
} from "./firebase";
import { claimActivityLog, currentEntry, diffClaimData, sortHistory, todayISO } from "./claimTracking";

/**
 * LAPISAN DATA SEMENTARA (localStorage)
 * ---------------------------------------------------------------
 * Semua fungsi baca/tulis data website ini melewati file ini.
 * Saat ini data disimpan di localStorage browser sebagai data
 * sementara, supaya semua fitur UI bisa langsung dicoba.
 *
 * Sinkronisasi ke Google Sheets & Google Drive (Tahap 2) sudah mulai
 * disiapkan di lib/google/ dan app/api/ — lihat README.md bagian
 * "Menyambungkan ke Google Sheets & Google Drive".
 * ---------------------------------------------------------------
 */

const KEYS = {
  members: "mp_members",
  products: "mp_products",
  activities: "mp_activities",
  session: "mp_session",
  promo: "mp_promo",
  tutorials: "mp_tutorials",
  recruit: "mp_recruit",
  analisaKebutuhan: "mp_analisa_kebutuhan",
  komisiKompensasi: "mp_komisi_kompensasi",
  afterSalesClaim: "mp_after_sales_claim",
  contacts: "mp_contacts",
  claimTracking: "mp_claim_tracking",
};

// Kategori database Calon Nasabah / Calon Agen (dipakai di form "Tambah
// Kontak Baru" pada halaman Aktivitas).
const CONTACT_CATEGORIES = ["Calon Agen", "Calon Nasabah", "Calon Agen / Nasabah"];

// Konfigurasi aktivitas: 2 jalur (dulu disebut "kategori"), tiap jalur
// punya jenis aktivitas dengan bukti & poin masing-masing. Poin baru
// "aktif" (masuk hitungan Valid Point) setelah divalidasi Admin lewat
// tombol "Valid". `contactCategories` menentukan kontak mana dari
// database yang boleh dipilih untuk jalur ini. `noteLabel`/`photoLabel`
// bisa di-override per jenis aktivitas (mis. Recruit punya label
// berbeda untuk field catatan & foto).
const ACTIVITY_CATEGORIES = [
  {
    key: "nasabah",
    label: "Jalur Penjualan",
    sublabel: "Calon Nasabah",
    contactCategories: ["Calon Nasabah", "Calon Agen / Nasabah"],
    methods: [
      {
        key: "non_tatap_muka",
        label: "Non Tatap Muka",
        sublabel: "Tidak mendapat poin — pencatatan saja",
        earnsPoints: false,
        types: [
          { key: "whatsapp", label: "WhatsApp", points: 0 },
          { key: "sosmed", label: "Sosmed", points: 0 },
          { key: "call", label: "Call", points: 0 },
        ],
      },
      {
        key: "tatap_muka",
        label: "Tatap Muka",
        sublabel: "Zoom / Offline — mendapat poin",
        earnsPoints: true,
        types: [
          { key: "fact_finding", label: "Fact Finding", points: 3 },
          { key: "presentation", label: "Presentation", points: 5 },
          {
            key: "closing",
            label: "Closing",
            points: 10,
            hasSaleFields: true, // field tambahan: Produk yang dijual & Nominal Premi/Tahun
            noteLabel: "Nomor Polis",
            noteInputType: "text", // isian satu baris, bukan textarea paragraf
          },
        ],
      },
    ],
  },
  {
    key: "agen",
    label: "Jalur Rekrutmen",
    sublabel: "Calon Agen",
    contactCategories: ["Calon Agen", "Calon Agen / Nasabah"],
    methods: [
      {
        key: "non_tatap_muka",
        label: "Non Tatap Muka",
        sublabel: "Tidak mendapat poin — pencatatan saja",
        earnsPoints: false,
        types: [
          { key: "whatsapp", label: "WhatsApp", points: 0 },
          { key: "sosmed", label: "Sosmed", points: 0 },
          { key: "call", label: "Call", points: 0 },
        ],
      },
      {
        key: "tatap_muka",
        label: "Tatap Muka",
        sublabel: "Zoom / Offline — mendapat poin",
        earnsPoints: true,
        types: [
          { key: "fact_finding", label: "Fact Finding", points: 3 },
          { key: "presentation", label: "Presentation", points: 5 },
          {
            key: "recruit",
            label: "Recruit",
            points: 10,
            noteLabel: "Level Agen yang Direkrut",
            photoLabel: "Bukti Transfer AAJI",
          },
        ],
      },
    ],
  },
];

/**
 * Label untuk jenis aktivitas LAMA yang sudah tidak ada di konfigurasi di
 * atas — supaya data historis tetap terbaca (tidak tampil sebagai kode
 * mentah) di Riwayat, Ringkasan, dan Laporan Analitik.
 */
const LEGACY_TYPE_LABELS = {
  whatsapp_call: "WhatsApp Chat / Call",
};

const DEFAULT_NOTE_LABEL = "Hasil Pertemuan";
const DEFAULT_PHOTO_LABEL = "Foto Bukti Aktivitas";

function isBrowser() {
  return typeof window !== "undefined";
}

function readJSON(key, fallback) {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.error("Gagal membaca data:", key, err);
    return fallback;
  }
}

function writeJSON(key, value) {
  if (!isBrowser()) return true;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error("Gagal menyimpan data:", key, err);
    return false;
  }
}

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// ---------- Data awal (contoh) ----------

const SEED_MEMBERS = [
  {
    id: "mem_superadmin",
    name: "Syam Rakhmany",
    email: "syam.rakhmany@gmail.com",
    role: "admin",
    phone: "0812-0000-0001",
    joinedAt: "2024-01-10",
  },
  {
    id: "mem_1",
    name: "Siti Rahma",
    email: "siti.rahma@muliaputri.com",
    role: "member",
    phone: "0812-3456-7890",
    joinedAt: "2024-03-02",
  },
  {
    id: "mem_2",
    name: "Budi Santoso",
    email: "budi.santoso@muliaputri.com",
    role: "member",
    phone: "0813-2233-4455",
    joinedAt: "2024-05-18",
  },
];

const SEED_PRODUCTS = [
  {
    id: "prod_1",
    name: "Mulia Sehat Keluarga",
    category: "Non Unit Link",
    subCategory: "",
    materiTrainingManulife: null,
    materiTrainingMPA: null,
    tabelPremi: null,
    resume: [],
    tabelMedical: [],
    fileKetsusUrl: "",
    videoUrl: "",
  },
  {
    id: "prod_2",
    name: "Mulia Proteksi Jiwa",
    category: "Non Unit Link",
    subCategory: "",
    materiTrainingManulife: null,
    materiTrainingMPA: null,
    tabelPremi: null,
    resume: [],
    tabelMedical: [],
    fileKetsusUrl: "",
    videoUrl: "",
  },
  {
    id: "prod_3",
    name: "Mulia Dana Pendidikan",
    category: "Non Unit Link",
    subCategory: "",
    materiTrainingManulife: null,
    materiTrainingMPA: null,
    tabelPremi: null,
    resume: [],
    tabelMedical: [],
    fileKetsusUrl: "",
    videoUrl: "",
  },
  {
    id: "prod_4",
    name: "Mulia Hari Tua",
    category: "Non Unit Link",
    subCategory: "",
    materiTrainingManulife: null,
    materiTrainingMPA: null,
    tabelPremi: null,
    resume: [],
    tabelMedical: [],
    fileKetsusUrl: "",
    videoUrl: "",
  },
];

const SEED_RECRUIT = {
  description:
    "1. Daftar melalui Google Form. Instruksikan agen Anda untuk screenshot bahwa data telah terkirim. Link form pendaftaran: https://bit.ly/DATAMIRECRUIT\n\n" +
    "2. Calon agen melakukan pembayaran AAJI sebesar Rp 227.000 ke rekening virtual account Danamon yang telah dikirimkan Manulife melalui email no-reply-license kepada perekrut dan calon agen.\n\n" +
    "3. Bukti bayar dikirimkan juga ke Admin MPA: Annisa.\n\n" +
    "4. Calon Agen WAJIB mengikuti Sales Essential training 1 hari yang diadakan oleh Manulife Indonesia melalui Zoom. Jadwal yang tersedia: Selasa / Kamis / Sabtu. Camera selalu on, berpakaian rapi, dan nama sesuai KTP.\n\n" +
    "5. Setelah mengikuti training, calon agen mengikuti Ujian AAJI. Tutorial ujian AAJI ada pada bot ini di halaman paling depan, Menu AAJI & AASI.\n\n" +
    "6. Setelah ujian, agen resmi menjadi bagian dari MPA dan mengikuti semua aktivitas MPA.\n\n" +
    "7. Langkah terakhir: komunikasikan dengan Admin MPA (Annisa) melalui link berikut: https://wa.me/6285324444953",
  files: [
    {
      url: "/materi-bos-2025.pdf",
      downloadUrl: "/materi-bos-2025.pdf",
      previewUrl: null,
      mimeType: "application/pdf",
      name: "Materi_BOS_2025.pdf",
      hostedOnDrive: false,
    },
  ],
};

function seedIfEmpty() {
  if (!isBrowser()) return;
  if (window.localStorage.getItem(KEYS.members) === null) {
    writeJSON(KEYS.members, SEED_MEMBERS);
  }
  if (window.localStorage.getItem(KEYS.products) === null) {
    writeJSON(KEYS.products, SEED_PRODUCTS);
  }
  if (window.localStorage.getItem(KEYS.activities) === null) {
    writeJSON(KEYS.activities, []);
  }
  if (window.localStorage.getItem(KEYS.promo) === null) {
    writeJSON(KEYS.promo, []);
  }
  if (window.localStorage.getItem(KEYS.tutorials) === null) {
    writeJSON(KEYS.tutorials, []);
  }
  if (window.localStorage.getItem(KEYS.recruit) === null) {
    writeJSON(KEYS.recruit, SEED_RECRUIT);
  }
  if (window.localStorage.getItem(KEYS.analisaKebutuhan) === null) {
    writeJSON(KEYS.analisaKebutuhan, null);
  }
  if (window.localStorage.getItem(KEYS.komisiKompensasi) === null) {
    writeJSON(KEYS.komisiKompensasi, null);
  }
  if (window.localStorage.getItem(KEYS.afterSalesClaim) === null) {
    writeJSON(KEYS.afterSalesClaim, []);
  }
  if (window.localStorage.getItem(KEYS.contacts) === null) {
    writeJSON(KEYS.contacts, []);
  }
  if (window.localStorage.getItem(KEYS.claimTracking) === null) {
    writeJSON(KEYS.claimTracking, []);
  }
}

// ---------- Role & permission helpers ----------

/** Role efektif seorang member: Super Admin selalu dianggap admin. */
export function getEffectiveRole(member) {
  if (!member) return "member";
  if (isSuperAdminEmail(member.email)) return "admin";
  return member.role === "admin" ? "admin" : "member";
}

/**
 * Daftar member yang boleh dilihat oleh sesi tertentu.
 * Super Admin disembunyikan dari daftar member/admin lain.
 */
export function getVisibleMembers(sessionEmail) {
  const members = getMembers();
  if (isSuperAdminEmail(sessionEmail)) return members;
  return members.filter((m) => !isSuperAdminEmail(m.email));
}

/** Apakah sesi tertentu boleh mengaktifkan / menonaktifkan member target. */
export function canChangeMemberStatus(sessionEmail, targetMember) {
  if (!targetMember) return false;
  if (isSuperAdminEmail(targetMember.email)) return false; // Super Admin tidak bisa dinonaktifkan siapa pun
  const targetRole = getEffectiveRole(targetMember);
  if (targetRole === "admin") return isSuperAdminEmail(sessionEmail);
  return true;
}

/** Apakah member masih punya data terkait (aktivitas, prospek, klaim, bawahan). */
function memberHasRelatedData(id) {
  return [KEYS.activities, KEYS.contacts, KEYS.claimTracking].some((key) =>
    (readJSON(key, []) || []).some((row) => row.memberId === id)
  ) || getDirectReports(id).length > 0;
}

/**
 * Hapus permanen hanya untuk Super Admin, dan hanya member nonaktif yang
 * belum punya data apa pun (mis. salah input). Server memeriksa ulang.
 */
export function canDeleteMember(sessionEmail, targetMember) {
  if (!targetMember || !isSuperAdminEmail(sessionEmail)) return false;
  if (isSuperAdminEmail(targetMember.email) || isMemberActive(targetMember)) return false;
  return !memberHasRelatedData(targetMember.id);
}

/** Daftar member yang menjadikan `leaderId` sebagai Direct Leader mereka (1 level saja). */
export function getDirectReports(leaderId) {
  if (!leaderId) return [];
  return getMembers().filter((m) => m.directLeaderId === leaderId);
}

/**
 * Daftar SELURUH bawahan `leaderId` secara berjenjang: direct report,
 * bawahan dari direct report, dan seterusnya ke bawah. Dipakai supaya
 * leader bisa melihat aktivitas bawahan dari bawahannya juga, tidak
 * cuma 1 level. Aman terhadap siklus data (directLeaderId muter-muter).
 */
export function getAllReports(leaderId) {
  if (!leaderId) return [];
  const members = getMembers();
  const result = [];
  const seen = new Set();
  let frontier = [leaderId];
  while (frontier.length > 0) {
    const nextFrontier = [];
    for (const id of frontier) {
      for (const m of members) {
        if (m.directLeaderId === id && !seen.has(m.id)) {
          seen.add(m.id);
          result.push(m);
          nextFrontier.push(m.id);
        }
      }
    }
    frontier = nextFrontier;
  }
  return result;
}

/** Apakah `memberId` termasuk bawahan `leaderId`, langsung atau berjenjang. */
function isInReportChain(leaderId, memberId) {
  if (!leaderId || !memberId) return false;
  const members = getMembers();
  let current = members.find((m) => m.id === memberId);
  const visited = new Set();
  while (current && current.directLeaderId) {
    if (visited.has(current.id)) return false; // proteksi siklus data
    visited.add(current.id);
    if (current.directLeaderId === leaderId) return true;
    current = members.find((m) => m.id === current.directLeaderId);
  }
  return false;
}

/**
 * Apakah `session` (member yang sedang login) boleh melihat aktivitas
 * milik `targetMemberId`. Aturan:
 *  - Admin (level Admin, siapa pun) selalu boleh — sudah dijamin lewat
 *    halaman /dashboard/admin/* yang memang admin-only.
 *  - Member itu sendiri selalu boleh melihat aktivitasnya sendiri.
 *  - Leader (Direct Leader maupun leader dari leader-nya, berjenjang ke
 *    atas tanpa batas level) boleh melihat.
 *  - Member lain (bukan diri sendiri, bukan leader di chain tersebut)
 *    tidak boleh.
 */
export function canViewActivitiesOf(session, targetMemberId) {
  if (!session) return false;
  if (session.role === "admin") return true;
  if (session.memberId === targetMemberId) return true;
  return isInReportChain(session.memberId, targetMemberId);
}

// ---------- Members ----------

export function getMembers() {
  seedIfEmpty();
  return readJSON(KEYS.members, []);
}

export async function saveMembers(members) {
  const ok = writeJSON(KEYS.members, members);
  if (!ok) return ok;
  await pushMembersToSheets(members);
  return ok;
}

export async function addMember(member) {
  const members = getMembers();
  const next = [
    ...members,
    {
      id: uid("mem"),
      joinedAt: new Date().toISOString().slice(0, 10),
      role: "member",
      ...member,
    },
  ];
  const ok = await saveMembers(next);
  if (!ok) {
    throw new Error("Member gagal disimpan: penyimpanan browser penuh.");
  }
  return next;
}

export async function updateMember(id, updates) {
  // Login sudah lewat Google — tidak ada password yang disimpan.
  const { password: _password, ...patched } = updates;
  const members = getMembers().map((m) => (m.id === id ? { ...m, ...patched } : m));
  const ok = await saveMembers(members);
  if (!ok) {
    throw new Error("Perubahan gagal disimpan: penyimpanan browser penuh.");
  }
  return members;
}

/**
 * Mengirim perubahan satu member ke server. Berbeda dengan saveMembers,
 * di sini server harus setuju dulu sebelum data di browser diubah.
 * Mengembalikan null kalau Google Sheets belum tersambung (mode lokal).
 */
async function patchMember(body) {
  // Tunggu simpanan sebelumnya supaya tidak saling mendahului di Sheet.
  if (pendingSheetPushes.size > 0) await Promise.allSettled([...pendingSheetPushes]);
  let res;
  try {
    res = await authFetch("/api/members", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.");
  }
  const data = await res.json().catch(() => ({}));
  if (data.configured === false) return null;
  if (!res.ok || !data.ok) throw new Error(data.error || `Gagal menyimpan (status ${res.status}).`);
  return data;
}

/** Mengaktifkan / menonaktifkan member. Semua datanya tetap tersimpan. */
export async function setMemberActive(id, active, session) {
  const target = getMembers().find((m) => m.id === id);
  if (!canChangeMemberStatus(session?.email, target)) {
    throw new Error("Hanya Super Admin yang boleh mengubah status akun Admin.");
  }
  const data = await patchMember({ action: "status", id, active });
  const updates = data?.updates || {
    status: active ? MEMBER_ACTIVE : MEMBER_INACTIVE,
    statusChangedAt: new Date().toISOString(),
    statusChangedBy: session?.name || "",
  };
  writeJSON(KEYS.members, getMembers().map((m) => (m.id === id ? { ...m, ...updates } : m)));
}

/** Hapus permanen — lihat syaratnya di canDeleteMember. */
export async function deleteMember(id, requesterEmail) {
  const target = getMembers().find((m) => m.id === id);
  if (!canDeleteMember(requesterEmail, target)) {
    throw new Error("Member ini tidak bisa dihapus permanen.");
  }
  await patchMember({ action: "delete", id });
  writeJSON(KEYS.members, getMembers().filter((m) => m.id !== id));
}

export function findMemberByEmail(email) {
  if (!email) return null;
  const target = email.trim().toLowerCase();
  return getMembers().find((m) => m.email.trim().toLowerCase() === target) || null;
}

// ---------- Products ----------

export function getProducts() {
  seedIfEmpty();
  return readJSON(KEYS.products, []);
}

export function saveProducts(products) {
  const ok = writeJSON(KEYS.products, products);
  pushProductsToSheets(products);
  return ok;
}

export function addProduct(product) {
  const products = getProducts();
  const next = [...products, { id: uid("prod"), ...product }];
  saveProducts(next);
  return next;
}

export function updateProduct(id, updates) {
  const products = getProducts().map((p) => (p.id === id ? { ...p, ...updates } : p));
  saveProducts(products);
  return products;
}

export function deleteProduct(id) {
  const products = getProducts().filter((p) => p.id !== id);
  saveProducts(products);
  return products;
}

export function getProductById(id) {
  return getProducts().find((p) => p.id === id) || null;
}

// ---------- Activities ----------

export function getActivityCategories() {
  return ACTIVITY_CATEGORIES;
}

/** Daftar metode (Non Tatap Muka / Tatap Muka) untuk satu jalur. */
export function getActivityMethods(categoryKey) {
  const cat = ACTIVITY_CATEGORIES.find((c) => c.key === categoryKey);
  return cat ? cat.methods : [];
}

/**
 * Mencari konfigurasi (label, poin, dst) untuk satu jenis aktivitas —
 * dicari lintas metode, jadi pemanggil tidak perlu tahu jenis ini ada di
 * metode Non Tatap Muka atau Tatap Muka.
 *
 * `noteLabel`/`photoLabel` selalu terisi (pakai default kalau jenis
 * aktivitas ini tidak meng-override-nya) supaya komponen halaman tidak
 * perlu tahu soal fallback-nya sendiri.
 *
 * Kalau jenisnya sudah tidak ada di konfigurasi (data lama), tetap
 * dikembalikan label historisnya supaya riwayat tidak tampil sebagai
 * kode mentah.
 */
export function getActivityTypeConfig(categoryKey, typeKey) {
  const cat = ACTIVITY_CATEGORIES.find((c) => c.key === categoryKey);
  if (cat) {
    for (const method of cat.methods) {
      const type = method.types.find((t) => t.key === typeKey);
      if (type) {
        return {
          ...type,
          methodKey: method.key,
          methodLabel: method.label,
          earnsPoints: method.earnsPoints,
          noteLabel: type.noteLabel || DEFAULT_NOTE_LABEL,
          photoLabel: type.photoLabel || DEFAULT_PHOTO_LABEL,
        };
      }
    }
  }
  if (LEGACY_TYPE_LABELS[typeKey]) {
    return {
      key: typeKey,
      label: LEGACY_TYPE_LABELS[typeKey],
      points: 0,
      legacy: true,
      noteLabel: DEFAULT_NOTE_LABEL,
      photoLabel: DEFAULT_PHOTO_LABEL,
    };
  }
  return null;
}

export function getContactCategories() {
  return CONTACT_CATEGORIES;
}

// ---------- Database Calon Nasabah / Calon Agen ----------

function getAllContacts() {
  seedIfEmpty();
  return readJSON(KEYS.contacts, []);
}

async function saveContacts(list) {
  const ok = writeJSON(KEYS.contacts, list);
  if (!ok) return ok;
  await pushContactsToSheets(list);
  return ok;
}

export function getContactsByMember(memberId) {
  return getAllContacts().filter((c) => c.memberId === memberId);
}

/** Khusus Admin: melihat seluruh database Calon Nasabah/Calon Agen dari semua member sekaligus. */
export function getAllContactsForAdmin() {
  return getAllContacts();
}

export function getContactById(id) {
  return getAllContacts().find((c) => c.id === id) || null;
}

/**
 * Menambahkan kontak baru ke database Calon Nasabah/Calon Agen milik
 * member yang bersangkutan. Mengembalikan kontak yang baru dibuat
 * (dipakai untuk langsung memilihnya di form Catat Aktivitas).
 */
export async function addContact(contact) {
  const list = getAllContacts();
  const newContact = { id: uid("contact"), createdAt: new Date().toISOString(), ...contact };
  const next = [newContact, ...list];
  const ok = await saveContacts(next);
  if (!ok) throw new Error("Kontak gagal disimpan: penyimpanan browser penuh.");
  return newContact;
}

/** Mengubah data kontak yang sudah ada (Nama, Profesi, Kategori). */
export async function updateContact(id, updates) {
  const next = getAllContacts().map((c) => (c.id === id ? { ...c, ...updates } : c));
  const ok = await saveContacts(next);
  if (!ok) throw new Error("Kontak gagal disimpan: penyimpanan browser penuh.");
  return next.find((c) => c.id === id);
}

export async function deleteContact(id) {
  const next = getAllContacts().filter((c) => c.id !== id);
  await saveContacts(next);
  return next;
}

export function getActivities() {
  seedIfEmpty();
  return readJSON(KEYS.activities, []);
}

/**
 * Menimpa SELURUH daftar aktivitas (localStorage + Google Sheets). Hanya
 * untuk operasi massal seperti clearAllActivities() — perubahan satu
 * aktivitas (tambah/ubah/validasi/hapus) TIDAK boleh lewat sini, karena
 * salinan lokal yang sudah basi akan menimpa perubahan dari browser lain.
 */
export function saveActivities(activities) {
  const ok = writeJSON(KEYS.activities, activities);
  pushActivitiesToSheets(activities);
  return ok;
}

/**
 * activity: { memberId, memberName, category, type, points, photo,
 *             contactId, contactName, contactProfession, productSold,
 *             premiumNominal, note, date }
 * `validated` selalu dimulai dari false — poin baru terhitung sebagai
 * Valid Point setelah Admin menekan tombol "Valid".
 */
export function addActivity(activity) {
  const activities = getActivities();
  const created = {
    id: uid("act"),
    createdAt: new Date().toISOString(),
    contactId: "",
    contactName: "",
    contactProfession: "",
    method: "",
    productSold: "",
    premiumNominal: "",
    note: "",
    photo: "",
    validated: false,
    validatedAt: null,
    validatedBy: null,
    invalid: false,
    invalidAt: null,
    invalidBy: null,
    ...activity,
  };
  const next = [created, ...activities];
  const ok = writeJSON(KEYS.activities, next);
  if (!ok) {
    throw new Error(
      "Aktivitas gagal disimpan: penyimpanan browser penuh. Ini biasanya terjadi kalau foto belum berhasil diunggah ke Google Drive (masih tersimpan sebagai data lokal berukuran besar). Coba hapus beberapa aktivitas lama dengan foto, atau pastikan Google Drive sudah tersambung dengan benar."
    );
  }
  pushActivityChange({ action: "add", activity: activityToSheetRow(created) });
  return next;
}

export function deleteActivity(id) {
  const activities = getActivities().filter((a) => a.id !== id);
  writeJSON(KEYS.activities, activities);
  pushActivityChange({ action: "delete", id });
  return activities;
}

/** Mengubah aktivitas yang sudah ada (dipakai fitur Edit Aktivitas & validasi Admin). */
export function updateActivity(id, updates) {
  const activities = getActivities().map((a) => (a.id === id ? { ...a, ...updates } : a));
  const ok = writeJSON(KEYS.activities, activities);
  if (!ok) {
    throw new Error("Perubahan gagal disimpan: penyimpanan browser penuh.");
  }
  // Hanya kolom yang berubah yang dikirim — bukan seluruh daftar aktivitas.
  pushActivityChange({ action: "update", id, updates: activityUpdatesToSheetRow(updates) });
  return activities;
}

/** Admin menekan tombol "Valid" — poin aktivitas ini mulai terhitung. */
export function validateActivity(id, adminName) {
  return updateActivity(id, {
    validated: true,
    validatedAt: new Date().toISOString(),
    validatedBy: adminName || "Admin",
    invalid: false,
    invalidAt: null,
    invalidBy: null,
  });
}

/** Admin menandai aktivitas sebagai Tidak Valid (mis. data tidak sesuai/mencurigakan). */
export function markActivityInvalid(id, adminName) {
  return updateActivity(id, {
    validated: false,
    validatedAt: null,
    validatedBy: null,
    invalid: true,
    invalidAt: new Date().toISOString(),
    invalidBy: adminName || "Admin",
  });
}

/** Admin mengembalikan status ke "Menunggu Validasi" (batal Valid atau batal Tidak Valid). */
export function unvalidateActivity(id) {
  return updateActivity(id, {
    validated: false,
    validatedAt: null,
    validatedBy: null,
    invalid: false,
    invalidAt: null,
    invalidBy: null,
  });
}

/** Aktivitas hanya boleh diedit pada hari yang sama saat ia dicatat. */
export function isActivityEditableToday(activity) {
  if (!activity?.createdAt) return false;
  const created = new Date(activity.createdAt);
  const now = new Date();
  return (
    created.getFullYear() === now.getFullYear() &&
    created.getMonth() === now.getMonth() &&
    created.getDate() === now.getDate()
  );
}

export function getActivitiesByMember(memberId) {
  return getActivities().filter((a) => a.memberId === memberId);
}

/**
 * Ringkasan poin satu member: Valid Point (sudah divalidasi Admin) dan
 * Unconfirmed Point (belum divalidasi), plus jumlah aktivitas per jenis.
 */
export function getMemberPointsSummary(memberId) {
  const activities = getActivitiesByMember(memberId);
  let validPoints = 0;
  let unconfirmedPoints = 0;
  let invalidPoints = 0;
  const counts = {};
  activities.forEach((a) => {
    const pts = Number(a.points) || 0;
    if (a.validated) validPoints += pts;
    else if (a.invalid) invalidPoints += pts;
    else unconfirmedPoints += pts;
    const key = `${a.category}:${a.type}`;
    counts[key] = (counts[key] || 0) + 1;
  });
  return { validPoints, unconfirmedPoints, invalidPoints, counts };
}

/** Sama seperti getMemberPointsSummary, tapi dihitung dari daftar aktivitas manapun (dipakai untuk ringkasan admin dengan filter). */
export function summarizePoints(activities) {
  let validPoints = 0;
  let unconfirmedPoints = 0;
  let invalidPoints = 0;
  activities.forEach((a) => {
    const pts = Number(a.points) || 0;
    if (a.validated) validPoints += pts;
    else if (a.invalid) invalidPoints += pts;
    else unconfirmedPoints += pts;
  });
  return { validPoints, unconfirmedPoints, invalidPoints };
}

// ---------- Promo ----------

export function getPromoList() {
  seedIfEmpty();
  return readJSON(KEYS.promo, []);
}

export function savePromoList(promo) {
  const ok = writeJSON(KEYS.promo, promo);
  pushPromoToSheets(promo);
  return ok;
}

export function addPromo(promo) {
  const list = getPromoList();
  const next = [{ id: uid("promo"), createdAt: new Date().toISOString(), files: [], ...promo }, ...list];
  const ok = savePromoList(next);
  if (!ok) throw new Error("Promo gagal disimpan: penyimpanan browser penuh.");
  return next;
}

export function updatePromo(id, updates) {
  const next = getPromoList().map((p) => (p.id === id ? { ...p, ...updates } : p));
  const ok = savePromoList(next);
  if (!ok) throw new Error("Promo gagal disimpan: penyimpanan browser penuh.");
  return next;
}

export function deletePromo(id) {
  const next = getPromoList().filter((p) => p.id !== id);
  savePromoList(next);
  return next;
}

// ---------- Tutorial Digital ----------

export function getTutorials() {
  seedIfEmpty();
  return readJSON(KEYS.tutorials, []);
}

export function saveTutorials(tutorials) {
  const ok = writeJSON(KEYS.tutorials, tutorials);
  pushTutorialsToSheets(tutorials);
  return ok;
}

export function addTutorial(tutorial) {
  const list = getTutorials();
  const next = [{ id: uid("tut"), createdAt: new Date().toISOString(), ...tutorial }, ...list];
  const ok = saveTutorials(next);
  if (!ok) throw new Error("Tutorial gagal disimpan: penyimpanan browser penuh.");
  return next;
}

export function updateTutorial(id, updates) {
  const next = getTutorials().map((t) => (t.id === id ? { ...t, ...updates } : t));
  const ok = saveTutorials(next);
  if (!ok) throw new Error("Tutorial gagal disimpan: penyimpanan browser penuh.");
  return next;
}

export function deleteTutorial(id) {
  const next = getTutorials().filter((t) => t.id !== id);
  saveTutorials(next);
  return next;
}

// ---------- Recruit (halaman tunggal) ----------

export function getRecruitInfo() {
  seedIfEmpty();
  return readJSON(KEYS.recruit, null);
}

export function saveRecruitInfo(data) {
  const ok = writeJSON(KEYS.recruit, data);
  pushRecruitToSheets(data);
  if (!ok) throw new Error("Data Recruit gagal disimpan: penyimpanan browser penuh.");
  return data;
}

// ---------- Analisa Kebutuhan Asuransi (halaman tunggal) ----------

export function getAnalisaKebutuhanInfo() {
  seedIfEmpty();
  return readJSON(KEYS.analisaKebutuhan, null);
}

export function saveAnalisaKebutuhanInfo(data) {
  const ok = writeJSON(KEYS.analisaKebutuhan, data);
  pushAnalisaKebutuhanToSheets(data);
  if (!ok) throw new Error("Data Analisa Kebutuhan Asuransi gagal disimpan: penyimpanan browser penuh.");
  return data;
}

// ---------- Komisi & Kompensasi (halaman tunggal, multi-file) ----------

export function getKomisiKompensasiInfo() {
  seedIfEmpty();
  return readJSON(KEYS.komisiKompensasi, null);
}

export async function saveKomisiKompensasiInfo(data) {
  const ok = writeJSON(KEYS.komisiKompensasi, data);
  if (!ok) throw new Error("Data Komisi & Kompensasi gagal disimpan: penyimpanan browser penuh.");
  await pushKomisiKompensasiToSheets(data);
  return data;
}

// ---------- After Sales & Claim ----------
// Daftar entri — tiap entri WAJIB punya kategori ("After Sales" atau
// "Claim", dipilih lewat radio button di form) + lampiran (banyak file
// PDF/foto). Tampilan (admin maupun member) mengelompokkan entri-entri
// ini berdasarkan kategorinya jadi 2 bagian terpisah.

export function getAfterSalesClaimList() {
  seedIfEmpty();
  return readJSON(KEYS.afterSalesClaim, []);
}

export async function saveAfterSalesClaimList(list) {
  const ok = writeJSON(KEYS.afterSalesClaim, list);
  await pushAfterSalesClaimToSheets(list);
  return ok;
}

export async function addAfterSalesClaimEntry(entry) {
  const list = getAfterSalesClaimList();
  const next = [{ id: uid("asc"), createdAt: new Date().toISOString(), files: [], ...entry }, ...list];
  const ok = await saveAfterSalesClaimList(next);
  if (!ok) throw new Error("Data After Sales & Claim gagal disimpan: penyimpanan browser penuh.");
  return next;
}

export async function updateAfterSalesClaimEntry(id, updates) {
  const next = getAfterSalesClaimList().map((e) => (e.id === id ? { ...e, ...updates } : e));
  const ok = await saveAfterSalesClaimList(next);
  if (!ok) throw new Error("Data After Sales & Claim gagal disimpan: penyimpanan browser penuh.");
  return next;
}

export async function deleteAfterSalesClaimEntry(id) {
  const next = getAfterSalesClaimList().filter((e) => e.id !== id);
  await saveAfterSalesClaimList(next);
  return next;
}

// ---------- Tracing Klaim ----------
// Admin yang menginput klaim dan men-tag member (agen) asal klaim itu.
// Tiap klaim punya `history` (riwayat perubahan status + tanggalnya) —
// dari situ dihitung lamanya klaim di tiap tahap (lihat lib/claimTracking.js).
//
// Berbeda dengan modul lain yang menimpa seluruh tab Sheet, perubahan
// klaim dikirim per-baris DAN ditunggu sampai berhasil dulu sebelum
// disimpan lokal — kalau gagal terkirim, Admin langsung dapat pesan
// error (bukan baru sadar datanya hilang setelah login ulang).

/** Merapikan satu klaim: riwayat terurut + kolom turunan `status` & `statusSince`. */
function normalizeClaim(claim) {
  const history = sortHistory(claim.history);
  const last = history[history.length - 1];
  return {
    ...claim,
    history,
    log: Array.isArray(claim.log) ? claim.log : [],
    tglSubmit: history[0]?.date || claim.tglSubmit || "",
    status: last?.status || "",
    statusSince: last?.date || "",
  };
}

function claimToSheetRow(claim) {
  return {
    ...claim,
    history: JSON.stringify(claim.history || []),
    log: JSON.stringify(claim.log || []),
  };
}

function sheetRowToClaim(row) {
  let log = [];
  try {
    const parsedLog = JSON.parse(row.log || "[]");
    if (Array.isArray(parsedLog)) log = parsedLog;
  } catch {
    log = [];
  }
  row = { ...row, log };
  let history = [];
  try {
    const parsed = JSON.parse(row.history || "[]");
    if (Array.isArray(parsed)) history = parsed;
  } catch {
    history = [];
  }
  // Baris yang diisi manual di Sheet tanpa riwayat: bangun riwayat
  // minimal dari kolom status & tanggal submit supaya tetap terhitung.
  if (history.length === 0 && row.tglSubmit) {
    history = [{ status: row.status || "diajukan", date: row.tglSubmit, note: "", by: "", at: "" }];
  }
  return normalizeClaim({ ...row, history });
}

async function sendClaimChange(change) {
  if (!isBrowser()) return;
  const task = (async () => {
    let res;
    try {
      res = await authFetch("/api/claim-tracking", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(change),
      });
    } catch (err) {
      throw new Error("Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi.");
    }
    if (res.ok) return;
    const data = await res.json().catch(() => ({}));
    // Google Sheets belum dikonfigurasi -> aplikasi memang berjalan pakai
    // localStorage saja, bukan kegagalan.
    if (res.status === 503 && data.configured === false) return;
    throw new Error(`Gagal menyimpan ke Google Sheets: ${data.error || `status ${res.status}`}`);
  })();
  pendingSheetPushes.add(task);
  try {
    await task;
  } finally {
    pendingSheetPushes.delete(task);
  }
}

export function getClaims() {
  seedIfEmpty();
  return readJSON(KEYS.claimTracking, []);
}

/** Klaim yang boleh dilihat sesi ini: Admin semua; member miliknya sendiri + seluruh bawahannya. */
export function getClaimsForSession(session) {
  if (!session) return [];
  const claims = getClaims();
  if (session.role === "admin") return claims;
  const allowed = new Set([session.memberId, ...getAllReports(session.memberId).map((m) => m.id)]);
  return claims.filter((c) => allowed.has(c.memberId));
}

/**
 * claim: { memberId, memberName, jenis, namaPasien, noPolis, produk,
 *          terbitPolis, noReferensi, tglSubmit, mataUang, jumlahKlaim,
 *          catatan }
 * `initialStatus` = status saat disubmit (default "diajukan").
 */
export async function addClaim(claim, { initialStatus = "diajukan", by = "" } = {}) {
  const now = new Date().toISOString();
  const created = normalizeClaim({
    id: uid("clm"),
    createdAt: now,
    updatedAt: now,
    createdBy: by,
    ...claim,
    history: [{ status: initialStatus, date: claim.tglSubmit, note: "", by, at: now }],
    log: [{ at: now, by, action: "dibuat", status: initialStatus, date: claim.tglSubmit }],
  });
  await sendClaimChange({ action: "add", claim: claimToSheetRow(created) });
  const ok = writeJSON(KEYS.claimTracking, [created, ...getClaims()]);
  if (!ok) throw new Error("Klaim tersimpan di server, tapi penyimpanan browser penuh. Muat ulang halaman.");
  return created;
}

/**
 * Mengubah data klaim (termasuk `history`). Mengembalikan klaim hasil perubahan.
 * Setiap perubahan ikut dicatat di jejak aktivitas (`log`): kalau `log`
 * tidak diisi pemanggil, dicatat otomatis kolom data mana yang berubah.
 */
export async function updateClaim(id, updates, { by = "", log } = {}) {
  const claims = getClaims();
  const existing = claims.find((c) => c.id === id);
  if (!existing) throw new Error("Klaim tidak ditemukan. Muat ulang halaman.");
  const now = new Date().toISOString();
  let entry = log;
  if (entry === undefined) {
    const changes = diffClaimData(normalizeClaim(existing), normalizeClaim({ ...existing, ...updates }));
    entry = changes.length > 0 ? { action: "ubah_data", changes } : null;
  }
  // claimActivityLog: untuk klaim lama tanpa log, jejaknya dibangun dulu
  // dari riwayat tahapan supaya tidak hilang begitu entri baru ditambahkan.
  const nextLog = entry ? [...claimActivityLog(existing), { at: now, by, ...entry }] : existing.log || [];
  const updated = normalizeClaim({ ...existing, ...updates, log: nextLog, updatedAt: now });
  const { id: _id, ...row } = claimToSheetRow(updated);
  await sendClaimChange({ action: "update", id, updates: row });
  writeJSON(
    KEYS.claimTracking,
    getClaims().map((c) => (c.id === id ? updated : c))
  );
  return updated;
}

/** Mencatat perpindahan status klaim pada tanggal tertentu. */
export async function addClaimStatus(id, { status, date, note = "", by = "" }) {
  const existing = getClaims().find((c) => c.id === id);
  if (!existing) throw new Error("Klaim tidak ditemukan. Muat ulang halaman.");
  const entry = { status, date: date || todayISO(), note, by, at: new Date().toISOString() };
  return updateClaim(
    id,
    { history: [...(existing.history || []), entry] },
    {
      by,
      log: { action: "status", from: currentEntry(existing)?.status || "", status, date: entry.date, note },
    }
  );
}

/** Menghapus satu entri riwayat (koreksi salah input). Entri pertama (submit) tidak bisa dihapus. */
export async function removeClaimStatus(id, index, { by = "" } = {}) {
  const existing = getClaims().find((c) => c.id === id);
  if (!existing) throw new Error("Klaim tidak ditemukan. Muat ulang halaman.");
  const history = sortHistory(existing.history);
  if (index <= 0 || index >= history.length) return existing;
  const removed = history[index];
  return updateClaim(
    id,
    { history: history.filter((_, i) => i !== index) },
    {
      by,
      log: { action: "hapus_tahap", status: removed.status, date: removed.date, note: removed.note || "" },
    }
  );
}

export async function deleteClaim(id) {
  await sendClaimChange({ action: "delete", id });
  const next = getClaims().filter((c) => c.id !== id);
  writeJSON(KEYS.claimTracking, next);
  return next;
}

/**
 * Menarik ulang HANYA data klaim dari Google Sheets (lebih ringan dari
 * syncAllFromSheets) — dipanggil tiap halaman Tracing Klaim dibuka supaya
 * selalu menampilkan status terbaru yang diinput Admin mana pun.
 */
export async function refreshClaimsFromSheets() {
  if (!isBrowser()) return { configured: false };
  try {
    if (pendingSheetPushes.size > 0) {
      await Promise.allSettled([...pendingSheetPushes]);
    }
    const res = await authFetch("/api/claim-tracking", { cache: "no-store" }).then((r) => r.json());
    if (res.configured && !res.error && Array.isArray(res.claims)) {
      writeJSON(KEYS.claimTracking, sortClaimsNewestFirst(res.claims.map(sheetRowToClaim)));
      return { configured: true };
    }
    return { configured: Boolean(res.configured), error: res.error };
  } catch (err) {
    console.warn("Gagal menarik data klaim dari Google Sheets:", err);
    return { configured: false };
  }
}

function sortClaimsNewestFirst(claims) {
  return [...claims].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

// ---------- Session / Auth ----------

function clearSession() {
  if (!isBrowser()) return;
  window.localStorage.removeItem(KEYS.session);
}

/**
 * Meminta server memverifikasi akun Google yang sedang aktif dan
 * mengembalikan data member-nya. Nama & role di sesi selalu berasal dari
 * server (tab Members), bukan dari isian browser.
 */
async function establishSession() {
  let res;
  let data;
  try {
    res = await authFetch("/api/auth/google", { method: "POST" });
    data = await res.json().catch(() => ({}));
  } catch (err) {
    return { ok: false, network: true, error: "Tidak bisa terhubung ke server. Periksa koneksi internet lalu coba lagi." };
  }
  if (!res.ok || !data.ok) {
    return { ok: false, status: res.status, error: data.error || `Login gagal (status ${res.status}).` };
  }

  // Sheets tersambung -> pakai data member dari server (paling baru).
  // Belum tersambung (mode lokal) -> cocokkan dengan data di browser ini.
  const member = data.sheetsConfigured ? data.member : findMemberByEmail(data.email);
  if (!member) {
    return {
      ok: false,
      status: 403,
      error: `Email ${data.email} belum terdaftar sebagai member. Hubungi Admin untuk didaftarkan.`,
    };
  }

  if (!isMemberActive(member) && !isSuperAdminEmail(member.email)) {
    return {
      ok: false,
      status: 403,
      error: "Akun Anda sedang dinonaktifkan. Hubungi Admin untuk mengaktifkannya lagi.",
    };
  }

  const role = getEffectiveRole(member);
  const session = { memberId: member.id, email: member.email, name: member.name, role };
  writeJSON(KEYS.session, session);
  return { ok: true, session };
}

/**
 * Dipanggil sekali saat aplikasi dibuka (lihat app/providers.js):
 * memulihkan login Google yang masih aktif, memastikan member-nya masih
 * terdaftar, lalu menarik data terbaru. Mengembalikan sesi atau null.
 */
export async function restoreSession() {
  if (!isBrowser()) return null;
  const user = isFirebaseConfigured() ? await waitForFirebaseUser() : null;
  if (!user) {
    clearSession();
    return null;
  }
  const result = await establishSession();
  if (result.ok) {
    await syncAllFromSheets();
    return result.session;
  }
  // Gangguan jaringan/server sesaat: jangan paksa login ulang, pakai
  // sesi terakhir (server tetap menolak permintaan yang tidak sah).
  if (result.network || result.status >= 500) return getSession();
  await signOutFirebase();
  clearSession();
  return null;
}

/**
 * Login Google (Firebase Authentication). Satu-satunya cara masuk —
 * tidak ada password yang disimpan aplikasi ini.
 */
export async function loginWithGoogle() {
  if (!isFirebaseConfigured()) {
    return { ok: false, error: "Login Google belum dikonfigurasi. Hubungi Admin." };
  }
  try {
    await signInWithGooglePopup();
  } catch (err) {
    const code = err?.code || "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      return { ok: false, cancelled: true };
    }
    if (code === "auth/popup-blocked") {
      return {
        ok: false,
        error: "Jendela login Google diblokir browser. Izinkan pop-up untuk situs ini, atau buka lewat Chrome/Safari.",
      };
    }
    if (code === "auth/unauthorized-domain") {
      return { ok: false, error: "Domain ini belum diizinkan di Firebase (Authorized domains). Hubungi Admin." };
    }
    if (code === "auth/network-request-failed") {
      return { ok: false, error: "Tidak bisa terhubung ke Google. Periksa koneksi internet lalu coba lagi." };
    }
    console.warn("Login Google gagal:", err);
    return { ok: false, error: "Login Google gagal. Coba lagi." };
  }

  const result = await establishSession();
  if (!result.ok) {
    await signOutFirebase();
    clearSession();
    return { ok: false, error: result.error };
  }
  // Data baru bisa ditarik setelah login (route API menolak yang belum login).
  await syncAllFromSheets();
  return result;
}

export function logout() {
  signOutFirebase();
  clearSession();
}

export function getSession() {
  return readJSON(KEYS.session, null);
}

// ---------- Google Sheets & Drive sync (Tahap 2) ----------
//
// Pola yang dipakai: localStorage tetap jadi sumber data yang dibaca
// halaman-halaman (cepat, sinkron, tetap jalan walau offline / belum
// dikonfigurasi). Di atas itu:
//  - setiap kali saveMembers/saveProducts/saveActivities dipanggil, data
//    juga didorong ke Google Sheets di background (fire-and-forget).
//  - saat aplikasi pertama dibuka, syncAllFromSheets() dipanggil sekali
//    (lihat app/providers.js) untuk menarik data terbaru dari Sheets ke
//    localStorage sebelum halaman mana pun membacanya.
// Kalau Google Sheets belum dikonfigurasi, semua ini gagal secara diam-diam
// dan aplikasi tetap berjalan normal pakai localStorage saja.

// Google Sheets menolak isi sel yang lebih dari ~50.000 karakter. Foto yang
// belum berhasil diunggah ke Drive masih berupa data URL base64 yang bisa
// jauh lebih besar dari itu — kalau dipaksa dikirim, seluruh baris (bahkan
// seluruh request) bisa gagal tersimpan tanpa pesan error yang jelas.
const MAX_SHEET_CELL_LENGTH = 45000;

function photoToSheetValue(photo) {
  const photoUrl = photo || "";
  if (photoUrl.length > MAX_SHEET_CELL_LENGTH) {
    // Foto belum ter-upload ke Google Drive (masih data lokal base64) —
    // jangan dikirim ke Sheets, cukup tandai supaya tidak memutus sinkronisasi.
    return "(foto belum ter-upload ke Google Drive)";
  }
  return photoUrl;
}

function activityToSheetRow(a) {
  const { photo, ...rest } = a;
  return {
    ...rest,
    photoUrl: photoToSheetValue(photo),
    validated: a.validated ? "TRUE" : "FALSE",
    invalid: a.invalid ? "TRUE" : "FALSE",
  };
}

/**
 * Sama seperti activityToSheetRow, tapi untuk SEBAGIAN field saja (hanya
 * yang berubah) — dipakai saat mengubah satu aktivitas supaya kolom lain
 * di barisnya tidak ikut ditulis ulang.
 */
function activityUpdatesToSheetRow(updates) {
  const row = {};
  Object.entries(updates).forEach(([key, value]) => {
    if (key === "photo") row.photoUrl = photoToSheetValue(value);
    else if (key === "validated" || key === "invalid") row[key] = value ? "TRUE" : "FALSE";
    else row[key] = value ?? "";
  });
  return row;
}

function sheetRowToActivity(row) {
  const { photoUrl, ...rest } = row;
  return {
    ...rest,
    photo: photoUrl || "",
    points: Number(row.points) || 0,
    validated: row.validated === true || row.validated === "TRUE" || row.validated === "true",
    invalid: row.invalid === true || row.invalid === "TRUE" || row.invalid === "true",
  };
}

// Produk sekarang punya 3 field lampiran satu-file terpisah (Materi
// Training Versi Manulife Pusat, Materi Training Versi MPA, Tabel
// Premi) — masing-masing disimpan sebagai teks JSON di kolomnya sendiri
// di Sheets, dengan guard ukuran yang sama seperti field lampiran lain
// (kalau belum ter-upload ke Drive, masih base64 raksasa, jangan
// dikirim supaya tidak memutus sinkronisasi). Field `resume` dan
// `tabelMedical` beda sendiri — bisa lebih dari satu file, jadi
// disimpan sebagai array (sama seperti Promo/Recruit).
const PRODUCT_FILE_FIELDS = ["materiTrainingManulife", "materiTrainingMPA", "tabelPremi"];
const PRODUCT_MULTI_FILE_FIELDS = ["resume", "tabelMedical"];

function productToSheetRow(p) {
  const row = { ...p };
  PRODUCT_FILE_FIELDS.forEach((field) => {
    const file = row[field];
    if (!file) {
      row[field] = "";
      return;
    }
    const json = JSON.stringify(file);
    row[field] = json.length > MAX_SHEET_CELL_LENGTH ? "" : json;
  });
  PRODUCT_MULTI_FILE_FIELDS.forEach((field) => {
    row[field] = filesFieldToSheetValue(row[field]);
  });
  return row;
}

function sheetRowToProduct(row) {
  const product = { ...row };
  PRODUCT_FILE_FIELDS.forEach((field) => {
    const raw = product[field];
    if (!raw) {
      product[field] = null;
      return;
    }
    try {
      product[field] = JSON.parse(raw);
    } catch {
      product[field] = null;
    }
  });
  PRODUCT_MULTI_FILE_FIELDS.forEach((field) => {
    product[field] = sheetValueToFilesField(row[field]);
  });
  return product;
}

// Dipakai untuk field `files` (array lampiran) pada Promo dan
// Recruit. Kalau ada file yang belum ter-upload ke Drive (masih base64
// lokal, bisa sangat besar), file itu di-drop dari versi yang dikirim ke
// Sheets supaya tidak memutus sinkronisasi — file itu tetap ada di
// localStorage, cuma tidak ikut ke Sheets sampai berhasil ter-upload ke
// Drive.
function filesFieldToSheetValue(files) {
  const safe = (files || []).filter((f) => f && f.url && f.url.length < 2000);
  const json = JSON.stringify(safe);
  return json.length > MAX_SHEET_CELL_LENGTH ? "[]" : json;
}

function sheetValueToFilesField(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function promoToSheetRow(p) {
  return { ...p, files: filesFieldToSheetValue(p.files) };
}

function sheetRowToPromo(row) {
  return { ...row, files: sheetValueToFilesField(row.files) };
}

function recruitToSheetRow(c) {
  if (!c) return { id: "main", description: "", files: "[]" };
  return { ...c, id: "main", files: filesFieldToSheetValue(c.files) };
}

function sheetRowToRecruit(row) {
  if (!row) return null;
  return { ...row, files: sheetValueToFilesField(row.files) };
}

// Analisa Kebutuhan Asuransi punya 2 field lampiran satu-file (Materi,
// Flier) — dipetakan sama seperti field lampiran produk (JSON per
// kolom, dengan guard ukuran).
function singleFileToSheetValue(file) {
  if (!file) return "";
  const json = JSON.stringify(file);
  return json.length > MAX_SHEET_CELL_LENGTH ? "" : json;
}

function sheetValueToSingleFile(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function analisaKebutuhanToSheetRow(c) {
  if (!c) return { id: "main", description: "", materi: "", flier: "", videoUrl: "" };
  return {
    ...c,
    id: "main",
    materi: singleFileToSheetValue(c.materi),
    flier: singleFileToSheetValue(c.flier),
  };
}

function sheetRowToAnalisaKebutuhan(row) {
  if (!row) return null;
  return { ...row, materi: sheetValueToSingleFile(row.materi), flier: sheetValueToSingleFile(row.flier) };
}

function komisiKompensasiToSheetRow(c) {
  if (!c) return { id: "main", description: "", files: "[]" };
  return { ...c, id: "main", files: filesFieldToSheetValue(c.files) };
}

function sheetRowToKomisiKompensasi(row) {
  if (!row) return null;
  return { ...row, files: sheetValueToFilesField(row.files) };
}

function afterSalesClaimEntryToSheetRow(e) {
  return { ...e, files: filesFieldToSheetValue(e.files) };
}

function sheetRowToAfterSalesClaimEntry(row) {
  return { ...row, files: sheetValueToFilesField(row.files) };
}

// Menyimpan promise dari setiap pengiriman data ke Google Sheets yang
// sedang berjalan ("in-flight"). Ini dipakai supaya syncAllFromSheets()
// (yang menarik data DARI Sheets) menunggu dulu semua pengiriman yang
// sedang berjalan selesai — kalau tidak, ada race condition: halaman
// di-refresh tepat setelah Simpan, sinkronisasi menarik data LAMA dari
// Sheets (karena data barunya belum sempat "landing" di sana) dan
// menimpa data yang baru saja disimpan di penyimpanan lokal, sehingga
// terlihat seperti data "hilang".
const pendingSheetPushes = new Set();

async function pushToSheets(endpoint, body, label) {
  if (!isBrowser()) return;
  const task = (async () => {
    try {
      const res = await authFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        console.warn(`Gagal sinkron ${label} ke Google Sheets (${res.status}):`, data.error || data);
      }
    } catch (err) {
      console.warn(`Gagal sinkron ${label} ke Google Sheets:`, err);
    }
  })();
  pendingSheetPushes.add(task);
  try {
    await task;
  } finally {
    pendingSheetPushes.delete(task);
  }
}

function pushMembersToSheets(members) {
  return pushToSheets("/api/members", { members }, "Members");
}

function pushProductsToSheets(products) {
  return pushToSheets("/api/products", { products: products.map(productToSheetRow) }, "Products");
}

function pushActivitiesToSheets(activities) {
  return pushToSheets("/api/activities", { activities: activities.map(activityToSheetRow) }, "Activities");
}

// Perubahan satu aktivitas (tambah/ubah/validasi/hapus) dikirim ke server
// sebagai operasi per-baris, SATU per SATU sesuai urutan terjadinya.
// Dulu setiap perubahan mengirim seluruh daftar aktivitas dan menimpa
// seluruh tab Sheet — akibatnya (a) browser lain yang datanya basi menimpa
// balik validasi Admin, dan (b) beberapa klik "Valid" beruntun bisa tiba
// di server dengan urutan terbalik sehingga kiriman lama menang.
let activityChangeQueue = Promise.resolve();
let pendingActivityChanges = 0;
let activityChangeSeq = 0; // bertambah tiap ada perubahan aktivitas (lihat syncAllFromSheets)
let lastSyncFailureAlertAt = 0;

if (isBrowser()) {
  // Cegah tab ditutup / di-refresh selagi masih ada perubahan aktivitas
  // yang belum selesai terkirim (browser akan menampilkan konfirmasi).
  window.addEventListener("beforeunload", (e) => {
    if (pendingActivityChanges === 0) return;
    e.preventDefault();
    e.returnValue = "";
  });
}

function pushActivityChange(change) {
  if (!isBrowser()) return;
  pendingActivityChanges += 1;
  activityChangeSeq += 1;
  const task = activityChangeQueue.then(() => sendActivityChange(change));
  activityChangeQueue = task;
  pendingSheetPushes.add(task);
  task.finally(() => {
    pendingActivityChanges -= 1;
    pendingSheetPushes.delete(task);
  });
}

/** Tidak pernah melempar error — supaya antrean tetap jalan untuk perubahan berikutnya. */
async function sendActivityChange(change) {
  const body = JSON.stringify(change);
  let lastError = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    try {
      const res = await authFetch("/api/activities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body,
        // Biar permintaan tetap sampai walau tab keburu ditutup (browser
        // membatasi keepalive untuk body kecil saja).
        keepalive: body.length < 60000,
      });
      if (res.ok) return true;
      const data = await res.json().catch(() => ({}));
      // Google Sheets belum dikonfigurasi -> aplikasi memang berjalan
      // pakai localStorage saja, bukan kegagalan.
      if (res.status === 503 && data.configured === false) return false;
      lastError = data.error || `status ${res.status}`;
      // Kesalahan 4xx tidak akan berubah kalau diulang.
      if (res.status >= 400 && res.status < 500) break;
    } catch (err) {
      lastError = err.message || String(err);
    }
  }
  console.warn("Gagal sinkron perubahan aktivitas ke Google Sheets:", lastError, change);
  // Jangan diam-diam: kalau perubahan tidak sampai ke server, pengguna
  // harus tahu sekarang — bukan baru sadar setelah login ulang.
  if (Date.now() - lastSyncFailureAlertAt > 10000) {
    lastSyncFailureAlertAt = Date.now();
    window.alert(
      `Perubahan aktivitas BELUM tersimpan ke server (${lastError}).\n\nPeriksa koneksi internet, muat ulang halaman, lalu ulangi perubahan terakhir Anda.`
    );
  }
  return false;
}

function pushPromoToSheets(promo) {
  return pushToSheets("/api/promo", { promo: promo.map(promoToSheetRow) }, "Promo");
}

function pushContactsToSheets(contacts) {
  return pushToSheets("/api/contacts", { contacts }, "Contacts");
}

function pushTutorialsToSheets(tutorials) {
  return pushToSheets("/api/tutorials", { tutorials }, "Tutorials");
}

function pushRecruitToSheets(data) {
  return pushToSheets("/api/recruit", { recruit: recruitToSheetRow(data) }, "Recruit");
}

function pushAnalisaKebutuhanToSheets(data) {
  return pushToSheets(
    "/api/analisa-kebutuhan",
    { analisaKebutuhan: analisaKebutuhanToSheetRow(data) },
    "AnalisaKebutuhan"
  );
}

function pushKomisiKompensasiToSheets(data) {
  return pushToSheets(
    "/api/komisi-kompensasi",
    { komisiKompensasi: komisiKompensasiToSheetRow(data) },
    "KomisiKompensasi"
  );
}

function pushAfterSalesClaimToSheets(list) {
  return pushToSheets(
    "/api/after-sales-claim",
    { afterSalesClaim: list.map(afterSalesClaimEntryToSheetRow) },
    "AfterSalesClaim"
  );
}

/**
 * Dipanggil sekali saat aplikasi dibuka (lihat app/providers.js).
 * Kalau Google Sheets sudah dikonfigurasi, Sheets SELALU jadi sumber
 * kebenaran — localStorage ditimpa dengan apa pun isinya di Sheets,
 * termasuk kalau kosong (misalnya setelah admin sengaja menghapus semua
 * data). Ini penting supaya data yang sudah dihapus tidak "muncul lagi"
 * gara-gara localStorage lama di suatu browser mendorong balik data
 * basi ke Sheets.
 * Kalau belum dikonfigurasi / gagal -> diam-diam lanjut pakai localStorage.
 */
export async function syncAllFromSheets() {
  if (!isBrowser()) return { configured: false };
  try {
    // Kalau ada penyimpanan yang baru saja dipicu (mis. Admin klik
    // Simpan lalu langsung refresh halaman) dan belum selesai terkirim
    // ke Sheets, tunggu dulu semuanya selesai sebelum menarik data dari
    // Sheets — supaya tidak menimpa data baru dengan data lama.
    if (pendingSheetPushes.size > 0) {
      await Promise.allSettled([...pendingSheetPushes]);
    }
    const activityChangeSeqAtStart = activityChangeSeq;

    const [mRes, pRes, aRes, promoRes, tutRes, recRes, akRes, kkRes, ascRes, ctRes, clmRes] = await Promise.all([
      authFetch("/api/members").then((r) => r.json()),
      authFetch("/api/products").then((r) => r.json()),
      authFetch("/api/activities").then((r) => r.json()),
      authFetch("/api/promo").then((r) => r.json()),
      authFetch("/api/tutorials").then((r) => r.json()),
      authFetch("/api/recruit").then((r) => r.json()),
      authFetch("/api/analisa-kebutuhan").then((r) => r.json()),
      authFetch("/api/komisi-kompensasi").then((r) => r.json()),
      authFetch("/api/after-sales-claim").then((r) => r.json()),
      authFetch("/api/contacts").then((r) => r.json()),
      // Modul baru: kalau endpoint-nya bermasalah, jangan sampai
      // menggagalkan sinkronisasi modul lain.
      authFetch("/api/claim-tracking")
        .then((r) => r.json())
        .catch(() => ({ configured: false })),
    ]);

    let configured = false;

    if (mRes.configured) {
      configured = true;
      writeJSON(KEYS.members, Array.isArray(mRes.members) ? mRes.members : []);
    }

    if (pRes.configured) {
      configured = true;
      const products = Array.isArray(pRes.products) ? pRes.products : [];
      writeJSON(KEYS.products, products.map(sheetRowToProduct));
    }

    if (aRes.configured) {
      configured = true;
    }
    // Kalau ada perubahan aktivitas yang dibuat SELAGI data sedang ditarik
    // (mis. Admin klik "Valid" sesaat setelah halaman dibuka), hasil
    // tarikan ini bisa jadi belum memuatnya — jangan timpa data lokal yang
    // lebih baru; penarikan berikutnya akan menyamakan lagi.
    if (aRes.configured && activityChangeSeq === activityChangeSeqAtStart) {
      const activities = Array.isArray(aRes.activities) ? aRes.activities : [];
      // Aktivitas baru ditambahkan di baris paling bawah Sheet, sedangkan
      // halaman-halaman menampilkan urutan terbaru di atas — urutkan di sini.
      const newestFirst = activities
        .map(sheetRowToActivity)
        .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      writeJSON(KEYS.activities, newestFirst);
    }

    if (promoRes.configured) {
      configured = true;
      const promo = Array.isArray(promoRes.promo) ? promoRes.promo : [];
      writeJSON(KEYS.promo, promo.map(sheetRowToPromo));
    }

    if (tutRes.configured) {
      configured = true;
      writeJSON(KEYS.tutorials, Array.isArray(tutRes.tutorials) ? tutRes.tutorials : []);
    }

    if (recRes.configured) {
      configured = true;
      writeJSON(KEYS.recruit, recRes.recruit ? sheetRowToRecruit(recRes.recruit) : null);
    }

    if (akRes.configured) {
      configured = true;
      writeJSON(
        KEYS.analisaKebutuhan,
        akRes.analisaKebutuhan ? sheetRowToAnalisaKebutuhan(akRes.analisaKebutuhan) : null
      );
    }

    if (kkRes.configured) {
      configured = true;
      writeJSON(
        KEYS.komisiKompensasi,
        kkRes.komisiKompensasi ? sheetRowToKomisiKompensasi(kkRes.komisiKompensasi) : null
      );
    }

    if (ascRes.configured) {
      configured = true;
      const afterSalesClaim = Array.isArray(ascRes.afterSalesClaim) ? ascRes.afterSalesClaim : [];
      writeJSON(KEYS.afterSalesClaim, afterSalesClaim.map(sheetRowToAfterSalesClaimEntry));
    }

    if (ctRes.configured) {
      configured = true;
      writeJSON(KEYS.contacts, Array.isArray(ctRes.contacts) ? ctRes.contacts : []);
    }

    // Hanya ditimpa kalau Sheets benar-benar terbaca (tanpa error) —
    // supaya data klaim lokal tidak terhapus gara-gara gangguan sesaat.
    if (clmRes.configured && !clmRes.error && Array.isArray(clmRes.claims)) {
      configured = true;
      writeJSON(KEYS.claimTracking, sortClaimsNewestFirst(clmRes.claims.map(sheetRowToClaim)));
    }

    return { configured };
  } catch (err) {
    console.warn("Sinkronisasi dari Google Sheets gagal / belum dikonfigurasi:", err);
    return { configured: false };
  }
}

/** Menghitung foto aktivitas berumur > 2 bulan yang masih tersimpan (untuk dialog konfirmasi). */
export async function countOldActivityPhotos() {
  const res = await authFetch("/api/activities/old-photos");
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(data.error || `status ${res.status}`);
  return { configured: Boolean(data.configured), count: data.count || 0 };
}

/**
 * Menghapus foto aktivitas berumur > 2 bulan (file di Google Drive
 * dihapus permanen, kolom foto di Sheet dikosongkan). Data
 * aktivitasnya sendiri tidak dihapus. Server memproses bertahap, jadi
 * dipanggil berulang sampai habis.
 */
export async function deleteOldActivityPhotos() {
  const total = { deleted: 0, failed: 0, skipped: 0 };
  try {
    for (;;) {
      const res = await authFetch("/api/activities/old-photos", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || `status ${res.status}`);
      total.deleted += data.deleted;
      // Foto yang gagal/dilewati dicoba lagi di tiap putaran, jadi pakai
      // angka putaran terakhir (bukan dijumlahkan).
      total.failed = data.failed;
      total.skipped = data.skipped;
      if (data.remaining <= 0 || data.deleted === 0) break;
    }
  } finally {
    // Tarik ulang supaya foto yang sudah terhapus tidak lagi tampil
    // (termasuk kalau prosesnya berhenti di tengah jalan).
    await syncAllFromSheets();
  }
  return total;
}

/**
 * Menghapus SEMUA data aktivitas sekaligus (localStorage + Google Sheets).
 * Dipakai oleh tombol "Hapus Semua Aktivitas" di halaman admin.
 */
export function clearAllActivities() {
  return saveActivities([]);
}
