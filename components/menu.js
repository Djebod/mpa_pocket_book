/**
 * Satu sumber daftar menu — dipakai sidebar (components/AppShell.js) dan
 * kartu menu di Beranda (app/dashboard/page.js), supaya keduanya selalu
 * sama. Menambah halaman baru cukup di sini.
 *
 * `tint` = warna ubin ikon pada kartu Beranda (latar terang).
 */
export const HOME_ITEM = { href: "/dashboard", label: "Beranda", icon: "home" };

const TINTS = {
  emerald: "bg-emerald-50 text-emerald-700",
  teal: "bg-teal-50 text-teal-700",
  amber: "bg-amber-50 text-amber-700",
  sky: "bg-sky-50 text-sky-700",
  rose: "bg-rose-50 text-rose-700",
  violet: "bg-violet-50 text-violet-700",
  lime: "bg-lime-50 text-lime-700",
  slate: "bg-slate-100 text-slate-600",
};

const GROUPS = [
  {
    key: "aktivitas",
    label: "Aktivitas & Prospek",
    items: [
      { href: "/dashboard/monitoring", label: "Aktivitas", desc: "Catat & pantau aktivitas harian", icon: "activity", tint: "emerald" },
      { href: "/dashboard/kalkulator-aktivitas", label: "Kalkulator Aktivitas", desc: "Hitung target aktivitas Anda", icon: "calculator", tint: "teal" },
      { href: "/dashboard/database-prospek", label: "Database Calon Prospek", desc: "Daftar calon nasabah & agen", icon: "users", tint: "sky", memberOnly: true },
      { href: "/dashboard/riwayat-prospek", label: "Riwayat Calon Prospek", desc: "Jejak follow-up tiap prospek", icon: "history", tint: "amber" },
      { href: "/dashboard/laporan-analitik", label: "Laporan Analitik", desc: "Ringkasan & tren kinerja", icon: "chart", tint: "violet" },
    ],
  },
  {
    key: "penjualan",
    label: "Alat Penjualan",
    items: [
      { href: "/dashboard/analisa-kebutuhan", label: "Analisa Kebutuhan Asuransi", desc: "Materi analisa kebutuhan nasabah", icon: "shield", tint: "emerald" },
      { href: "/dashboard/kalkulator-finansial", label: "Kalkulator Finansial", desc: "Simulasi dana & proteksi", icon: "coins", tint: "amber" },
      { href: "/dashboard/rekomendasi", label: "Rekomendasi Produk", desc: "Produk yang cocok untuk nasabah", icon: "sparkles", tint: "violet" },
      { href: "/dashboard/products", label: "Produk", desc: "Katalog & materi produk", icon: "box", tint: "teal" },
    ],
  },
  {
    key: "agency",
    label: "Info Agency",
    items: [
      { href: "/dashboard/komisi-kompensasi", label: "Komisi & Kompensasi", desc: "Skema komisi dan bonus", icon: "wallet", tint: "lime" },
      { href: "/dashboard/promo", label: "Promo & Kontes", desc: "Promo dan kontes berjalan", icon: "gift", tint: "rose" },
      { href: "/dashboard/recruit", label: "Recruit", desc: "Langkah merekrut agen baru", icon: "userplus", tint: "sky" },
      { href: "/dashboard/tutorials", label: "Tutorial Digital", desc: "Panduan & video belajar", icon: "play", tint: "amber" },
    ],
  },
  {
    key: "layanan",
    label: "Layanan Nasabah",
    items: [
      { href: "/dashboard/after-sales-claim", label: "After Sales & Claim", desc: "Formulir & panduan layanan", icon: "headset", tint: "teal" },
      { href: "/dashboard/tracing-klaim", label: "Tracing Klaim", desc: "Pantau status klaim nasabah", icon: "trace", tint: "emerald" },
    ],
  },
  {
    key: "admin",
    label: "Administrasi",
    adminOnly: true,
    items: [
      { href: "/dashboard/admin", label: "Menu Administratif", desc: "Kelola member, produk & data", icon: "sliders", tint: "slate" },
    ],
  },
  {
    key: "akun",
    label: "Akun",
    items: [{ href: "/dashboard/profile", label: "Kelola Profil", desc: "Informasi akun Anda", icon: "user", tint: "slate" }],
  },
];

/** Kelompok menu yang boleh dilihat role tertentu (kelompok kosong dibuang). */
export function getMenuGroups(role) {
  const isAdmin = role === "admin";
  return GROUPS.filter((g) => isAdmin || !g.adminOnly)
    .map((g) => ({
      ...g,
      items: g.items
        .filter((item) => !(isAdmin && item.memberOnly))
        .map((item) => ({ ...item, tintClass: TINTS[item.tint] || TINTS.emerald })),
    }))
    .filter((g) => g.items.length > 0);
}

/** Apakah `href` menu sedang aktif untuk alamat `pathname` (termasuk sub-halamannya). */
export function isMenuActive(pathname, href) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}
