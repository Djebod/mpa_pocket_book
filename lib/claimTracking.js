/**
 * TRACING KLAIM — konfigurasi tahapan + perhitungan hari kerja & statistik.
 * ---------------------------------------------------------------
 * Tiap klaim menyimpan `history`: daftar perubahan status berurutan
 * [{ status, date: "YYYY-MM-DD", note, by, at }]. Entri pertama selalu
 * tanggal submit. Dari riwayat inilah dihitung berapa hari kerja klaim
 * "singgah" di tiap tahap — itu yang menjawab "macetnya di mana dan
 * lamanya di mana".
 *
 * File ini murni perhitungan (tanpa akses data / tanpa React), dipakai
 * oleh lib/store.js dan halaman Tracing Klaim.
 * ---------------------------------------------------------------
 */

export const CLAIM_TYPES = [
  "Reimbursement",
  "Cashless / Guarantee Letter",
  "Banding Penjaminan",
  "Premi & Tagihan",
  "Lainnya",
];

// "Bola ada di siapa" selama klaim berada di suatu tahap.
export const CLAIM_PARTIES = {
  manulife: "Manulife",
  nasabah: "Nasabah / Agen",
};

// `final: true` = klaim sudah ada keputusan, hitungan hari berhenti.
// `tone` dipetakan ke warna di components/ClaimCard.js.
export const CLAIM_STATUSES = [
  { key: "diajukan", label: "Diajukan ke Manulife", party: "manulife", tone: "blue" },
  { key: "kurang_dokumen", label: "Kekurangan Dokumen Diminta", party: "nasabah", tone: "amber" },
  { key: "menunggu_manulife", label: "Dokumen Lengkap, Menunggu Manulife", party: "manulife", tone: "blue" },
  { key: "investigasi", label: "Investigasi", party: "manulife", tone: "amber" },
  { key: "banding", label: "Banding", party: "manulife", tone: "amber" },
  { key: "disetujui", label: "Disetujui, Menunggu Pembayaran", party: "manulife", tone: "green" },
  { key: "selesai", label: "Selesai / Dibayar", final: true, tone: "green" },
  { key: "ditolak", label: "Ditolak", final: true, tone: "red" },
  { key: "dibatalkan", label: "Dibatalkan", final: true, tone: "gray" },
];

export const CLAIM_CURRENCIES = [
  { key: "IDR", symbol: "Rp" },
  { key: "MYR", symbol: "RM " },
  { key: "SGD", symbol: "S$" },
  { key: "USD", symbol: "US$" },
  { key: "NZD", symbol: "NZ$" },
  { key: "AUD", symbol: "A$" },
];

// Ambang hari kerja (Senin–Jumat) sejak tanggal submit.
export const CLAIM_WARN_DAYS = 20; // angka merah
export const CLAIM_LIMIT_DAYS = 45; // "lewat batas"

const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DAY_MS = 24 * 60 * 60 * 1000;

export function getStatusConfig(key) {
  return (
    CLAIM_STATUSES.find((s) => s.key === key) || {
      key,
      label: key || "(tanpa status)",
      party: "manulife",
      tone: "gray",
    }
  );
}

/** Tanggal hari ini (zona waktu perangkat) dalam format YYYY-MM-DD. */
export function todayISO() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function toUTC(iso) {
  const [y, m, d] = String(iso || "")
    .slice(0, 10)
    .split("-")
    .map(Number);
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d);
}

/** "2026-09-09" -> "09 Sep 2026". */
export function formatDateID(iso) {
  const t = toUTC(iso);
  if (t === null) return "—";
  const d = new Date(t);
  return `${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS_ID[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/**
 * Jumlah hari kerja (Senin–Jumat) dari `startISO` sampai `endISO`:
 * hari awal tidak dihitung, hari akhir dihitung. Contoh: submit Jumat
 * 6 Nov, dicek Senin 9 Nov = 1 hari kerja. Libur nasional tidak
 * diperhitungkan.
 */
export function workingDaysBetween(startISO, endISO) {
  const start = toUTC(startISO);
  const end = toUTC(endISO);
  if (start === null || end === null || end <= start) return 0;
  const totalDays = Math.round((end - start) / DAY_MS);
  const fullWeeks = Math.floor(totalDays / 7);
  let count = fullWeeks * 5;
  // Sisa hari (kurang dari seminggu) dihitung satu per satu.
  for (let i = fullWeeks * 7 + 1; i <= totalDays; i++) {
    const dow = new Date(start + i * DAY_MS).getUTCDay();
    if (dow !== 0 && dow !== 6) count += 1;
  }
  return count;
}

/** Riwayat diurutkan dari yang paling lama; entri bertanggal sama mengikuti urutan dicatat. */
export function sortHistory(history) {
  return [...(Array.isArray(history) ? history : [])]
    .filter((h) => h && h.status && h.date)
    .map((h, i) => ({ h, i }))
    .sort((a, b) => {
      const byDate = String(a.h.date).localeCompare(String(b.h.date));
      if (byDate !== 0) return byDate;
      const byAt = String(a.h.at || "").localeCompare(String(b.h.at || ""));
      return byAt !== 0 ? byAt : a.i - b.i;
    })
    .map(({ h }) => h);
}

/** Entri riwayat terakhir = status klaim saat ini. */
export function currentEntry(claim) {
  const history = sortHistory(claim?.history);
  return history[history.length - 1] || null;
}

export function isClaimOpen(claim) {
  const last = currentEntry(claim);
  if (!last) return true;
  return !getStatusConfig(last.status).final;
}

/**
 * Memecah riwayat klaim jadi "singgahan" per tahap, lengkap dengan
 * lamanya (hari kerja). Tahap terakhir yang belum final dihitung sampai
 * `today` (masih berjalan).
 */
export function claimSegments(claim, today = todayISO()) {
  const history = sortHistory(claim?.history);
  return history.map((entry, index) => {
    const config = getStatusConfig(entry.status);
    const next = history[index + 1];
    const isLast = index === history.length - 1;
    const ongoing = isLast && !config.final;
    const endDate = next ? next.date : ongoing ? today : entry.date;
    return {
      ...entry,
      index,
      config,
      ongoing,
      endDate,
      // Tahap final tidak punya "lama menunggu".
      days: config.final ? 0 : workingDaysBetween(entry.date, endDate),
    };
  });
}

/** Umur klaim: hari kerja dari tanggal submit sampai hari ini (atau sampai tanggal keputusan). */
export function claimAgeDays(claim, today = todayISO()) {
  const history = sortHistory(claim?.history);
  const start = claim?.tglSubmit || history[0]?.date;
  if (!start) return 0;
  const last = history[history.length - 1];
  const end = last && getStatusConfig(last.status).final ? last.date : today;
  return workingDaysBetween(start, end);
}

/**
 * Statistik untuk sekumpulan klaim:
 *  - ringkasan (aktif, menunggu siapa, lewat ambang, rata-rata selesai)
 *  - per tahap: berapa klaim sedang di situ (macet di mana) dan rata-rata
 *    / terlama hari kerja per singgah (lama di mana)
 *  - per pihak: total hari kerja bola berada di Manulife vs Nasabah/Agen
 *  - per agen: klaim aktif & umurnya
 */
export function computeClaimStats(claims, today = todayISO()) {
  const stageMap = {};
  CLAIM_STATUSES.filter((s) => !s.final).forEach((s) => {
    stageMap[s.key] = { ...s, openNow: 0, visits: 0, totalDays: 0, maxDays: 0 };
  });
  const parties = { manulife: 0, nasabah: 0 };
  const agentMap = {};

  let open = 0;
  let waitingManulife = 0;
  let waitingNasabah = 0;
  let overWarn = 0;
  let overLimit = 0;
  let closedCount = 0;
  let closedDays = 0;

  (claims || []).forEach((claim) => {
    const segments = claimSegments(claim, today);
    const age = claimAgeDays(claim, today);
    const last = segments[segments.length - 1];
    const claimOpen = !last || !last.config.final;

    const agentKey = claim.memberId || claim.memberName || "-";
    if (!agentMap[agentKey]) {
      agentMap[agentKey] = {
        memberId: claim.memberId || "",
        fallbackName: claim.memberName || "",
        total: 0,
        open: 0,
        overWarn: 0,
        openAgeTotal: 0,
      };
    }
    const agent = agentMap[agentKey];
    agent.total += 1;

    if (claimOpen) {
      open += 1;
      agent.open += 1;
      agent.openAgeTotal += age;
      if (age >= CLAIM_WARN_DAYS) {
        overWarn += 1;
        agent.overWarn += 1;
      }
      if (age > CLAIM_LIMIT_DAYS) overLimit += 1;
      if (last) {
        if (last.config.party === "nasabah") waitingNasabah += 1;
        else waitingManulife += 1;
      }
    } else {
      closedCount += 1;
      closedDays += age;
    }

    segments.forEach((seg) => {
      if (seg.config.final) return;
      if (!stageMap[seg.status]) {
        stageMap[seg.status] = { ...seg.config, openNow: 0, visits: 0, totalDays: 0, maxDays: 0 };
      }
      const stage = stageMap[seg.status];
      stage.visits += 1;
      stage.totalDays += seg.days;
      if (seg.days > stage.maxDays) stage.maxDays = seg.days;
      if (seg.ongoing) stage.openNow += 1;
      const partyKey = seg.config.party === "nasabah" ? "nasabah" : "manulife";
      parties[partyKey] += seg.days;
    });
  });

  const stages = Object.values(stageMap)
    .filter((s) => s.visits > 0)
    .map((s) => ({ ...s, avgDays: s.visits ? s.totalDays / s.visits : 0 }));

  const agents = Object.values(agentMap)
    .map((a) => ({ ...a, avgOpenAge: a.open ? a.openAgeTotal / a.open : 0 }))
    .sort((a, b) => b.open - a.open || b.avgOpenAge - a.avgOpenAge);

  return {
    total: (claims || []).length,
    open,
    closedCount,
    waitingManulife,
    waitingNasabah,
    overWarn,
    overLimit,
    avgResolveDays: closedCount ? closedDays / closedCount : null,
    stages,
    parties,
    agents,
  };
}

/** "23.662.820" / "670,25" / "670.25" -> angka. Mengembalikan null kalau kosong / tidak valid. */
export function parseClaimAmount(input, currency = "IDR") {
  let s = String(input ?? "").replace(/[^\d.,]/g, "");
  if (!s) return null;
  if (s.includes(",")) {
    // Format Indonesia: titik = pemisah ribuan, koma = desimal.
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (currency === "IDR" || (s.match(/\./g) || []).length > 1) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** IDR -> "Rp23.662.820", MYR -> "RM 670,25". */
export function formatClaimAmount(currency, amount) {
  if (amount === "" || amount === null || amount === undefined) return "—";
  const n = Number(amount);
  if (!Number.isFinite(n)) return String(amount);
  const cur = CLAIM_CURRENCIES.find((c) => c.key === currency);
  const symbol = cur ? cur.symbol : `${currency || ""} `;
  return `${symbol}${n.toLocaleString("id-ID", { maximumFractionDigits: 2 })}`;
}

/** Angka rata-rata hari: 1 desimal, tanpa ",0" yang tidak perlu. */
export function formatDays(n) {
  if (n === null || n === undefined) return "—";
  return (Math.round(n * 10) / 10).toLocaleString("id-ID");
}
