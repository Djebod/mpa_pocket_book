import { NextResponse } from "next/server";
import { readSheet, updateRecordsById, isSheetsConfigured } from "@/lib/google/sheetsClient";
import { requireUser } from "@/lib/apiAuth";
import { extractDriveFileId, deleteDriveFile, isDriveConfigured } from "@/lib/google/driveClient";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Foto aktivitas dianggap "lama" kalau aktivitasnya dicatat lebih dari 2 bulan lalu.
const MAX_AGE_MONTHS = 2;
// Satu permintaan berhenti memproses setelah sekian milidetik (supaya tidak
// kena batas waktu server) — sisanya dilanjutkan permintaan berikutnya.
const TIME_BUDGET_MS = 35000;
const CONCURRENCY = 8;

function cutoffDate() {
  const d = new Date();
  d.setMonth(d.getMonth() - MAX_AGE_MONTHS);
  return d;
}

/** Aktivitas berumur > 2 bulan yang masih punya foto (di Drive atau base64 di Sheet). */
async function findOldPhotos() {
  const cutoff = cutoffDate();
  const activities = await readSheet("Activities");
  const photos = activities
    .map((a) => {
      const photoUrl = String(a.photoUrl || "");
      const fileId = extractDriveFileId(photoUrl);
      if (!fileId && !photoUrl.startsWith("data:")) return null;
      const recordedAt = new Date(a.createdAt || a.date);
      if (Number.isNaN(recordedAt.getTime()) || recordedAt >= cutoff) return null;
      return { id: a.id, fileId };
    })
    .filter(Boolean);
  return { photos, cutoff };
}

/** Menghitung berapa foto yang akan dihapus (dipakai untuk dialog konfirmasi). */
export async function GET(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, count: 0 });
  }
  const { response: authResponse } = await requireUser(request, { admin: true });
  if (authResponse) return authResponse;
  try {
    const { photos, cutoff } = await findOldPhotos();
    return NextResponse.json({ configured: true, count: photos.length, cutoff: cutoff.toISOString() });
  } catch (err) {
    return NextResponse.json({ configured: true, error: String(err.message || err) }, { status: 500 });
  }
}

/**
 * Menghapus foto aktivitas berumur > 2 bulan: file di Google Drive
 * dihapus PERMANEN (tidak lewat Sampah), lalu kolom photoUrl di Sheet
 * dikosongkan. Data aktivitasnya sendiri (poin, status validasi,
 * catatan) TIDAK dihapus.
 *
 * Daftar foto ditentukan server dari isi Sheet — klien tidak mengirim ID
 * file apa pun. Kalau fotonya banyak, satu permintaan mungkin belum
 * menghabiskan semuanya: `remaining` > 0 berarti klien perlu memanggil lagi.
 */
export async function POST(request) {
  if (!isSheetsConfigured()) {
    return NextResponse.json({ configured: false, error: "Google Sheets belum dikonfigurasi." }, { status: 503 });
  }
  const { response: authResponse } = await requireUser(request, { admin: true });
  if (authResponse) return authResponse;
  try {
    const startedAt = Date.now();
    const { photos } = await findOldPhotos();
    const driveReady = isDriveConfigured();

    const cleared = [];
    let failed = 0;
    let skipped = 0;
    let attempted = 0;

    while (attempted < photos.length && Date.now() - startedAt < TIME_BUDGET_MS) {
      const chunk = photos.slice(attempted, attempted + CONCURRENCY);
      attempted += chunk.length;
      await Promise.all(
        chunk.map(async (photo) => {
          // Foto base64 yang tersimpan langsung di Sheet: cukup kosongkan selnya.
          if (!photo.fileId) {
            cleared.push(photo.id);
            return;
          }
          if (!driveReady) {
            failed += 1;
            return;
          }
          try {
            const result = await deleteDriveFile(photo.fileId);
            if (result === "outside") skipped += 1;
            else cleared.push(photo.id);
          } catch (err) {
            console.error(`Gagal menghapus foto ${photo.fileId}:`, err?.message || err);
            failed += 1;
          }
        })
      );
    }

    if (cleared.length > 0) {
      await updateRecordsById("Activities", Object.fromEntries(cleared.map((id) => [id, { photoUrl: "" }])));
    }

    return NextResponse.json({
      ok: true,
      deleted: cleared.length,
      failed,
      skipped,
      remaining: photos.length - attempted,
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err.message || err) }, { status: 500 });
  }
}
