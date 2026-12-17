import { google } from "googleapis";
import { getGoogleAuth } from "./googleAuth";

const SHEET_ID = process.env.GOOGLE_SHEET_ID;

// Kolom setiap tab (sheet) di Google Spreadsheet. Baris pertama tiap tab
// harus berisi header persis seperti ini (dibuat otomatis oleh writeSheet
// kalau tab masih kosong).
const SHEET_HEADERS = {
  Members: ["id", "name", "email", "role", "phone", "directLeaderId", "joinedAt", "status", "statusChangedAt", "statusChangedBy"],
  Products: [
    "id",
    "name",
    "category",
    "subCategory",
    "materiTrainingManulife",
    "materiTrainingMPA",
    "tabelPremi",
    "tabelPremiLinkUrl",
    "resume",
    "tabelMedical",
    "fileKetsusUrl",
    "revampDescription",
    "revampLinkUrl",
    "videoUrl",
  ],
  Activities: [
    "id",
    "memberId",
    "memberName",
    "category",
    "method",
    "type",
    "points",
    "contactId",
    "contactName",
    "contactProfession",
    "productSold",
    "premiumNominal",
    "note",
    "photoUrl",
    "date",
    "validated",
    "validatedAt",
    "validatedBy",
    "invalid",
    "invalidAt",
    "invalidBy",
    "createdAt",
  ],
  Contacts: ["id", "memberId", "name", "profession", "category", "createdAt"],
  Promo: ["id", "typePromo", "category", "files", "createdAt"],
  Tutorials: ["id", "title", "driveLink", "createdAt"],
  Recruit: ["id", "description", "files"],
  AnalisaKebutuhan: ["id", "description", "materi", "flier", "videoUrl"],
  KomisiKompensasi: ["id", "description", "files"],
  AfterSalesClaim: ["id", "category", "files", "createdAt"],
  // Tracing Klaim. `history` = JSON riwayat perubahan status; `status` &
  // `statusSince` hanyalah salinan entri terakhirnya supaya Sheet enak dibaca.
  ClaimTracking: [
    "id",
    "memberId",
    "memberName",
    "jenis",
    "namaPasien",
    "noPolis",
    "produk",
    "terbitPolis",
    "noReferensi",
    "tglSubmit",
    "mataUang",
    "jumlahKlaim",
    "status",
    "statusSince",
    "catatan",
    "history",
    // JSON jejak aktivitas (siapa mengubah apa & kapan) — hanya bertambah.
    "log",
    "createdBy",
    "createdAt",
    "updatedAt",
  ],
};

export function isSheetsConfigured() {
  return Boolean(getGoogleAuth() && SHEET_ID);
}

async function getSheetsApi() {
  const auth = getGoogleAuth();
  if (!auth) {
    throw new Error(
      "Kredensial Google Service Account belum diatur (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY)."
    );
  }
  if (!SHEET_ID) {
    throw new Error("GOOGLE_SHEET_ID belum diatur di environment variables.");
  }
  return google.sheets({ version: "v4", auth });
}

// Tab yang sudah dipastikan ada selama proses server ini hidup.
const ensuredTabs = new Set();

/**
 * Memastikan tab `sheetName` ada di Spreadsheet — kalau belum, dibuat
 * otomatis. Dipakai modul baru (mis. ClaimTracking) supaya tidak perlu
 * menambah tab secara manual di Google Sheets.
 */
export async function ensureSheetTab(sheetName) {
  if (ensuredTabs.has(sheetName)) return;
  if (!SHEET_HEADERS[sheetName]) throw new Error(`Sheet tidak dikenal: ${sheetName}`);

  const sheets = await getSheetsApi();
  const meta = await sheets.spreadsheets.get({
    spreadsheetId: SHEET_ID,
    fields: "sheets.properties.title",
  });
  const exists = (meta.data.sheets || []).some((s) => s.properties.title === sheetName);
  if (!exists) {
    try {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: SHEET_ID,
        requestBody: { requests: [{ addSheet: { properties: { title: sheetName } } }] },
      });
    } catch (err) {
      // Dua permintaan bersamaan bisa sama-sama mencoba membuat tab ini.
      if (!/already exists/i.test(String(err.message || err))) throw err;
    }
  }
  ensuredTabs.add(sheetName);
}

/**
 * Membaca semua baris pada satu tab sheet sebagai array of object.
 *
 * PENTING: pemetaan kolom memakai **baris header asli di Sheet** (baris 1),
 * bukan urutan di SHEET_HEADERS. Ini disengaja — dulu pemetaannya
 * posisional, sehingga begitu ada kolom baru disisipkan di tengah daftar
 * SHEET_HEADERS, seluruh data lama di Sheet ikut bergeser satu kolom
 * (mis. kolom Tanggal jadi menampilkan nilai `validated`). Dengan
 * memetakan berdasarkan nama kolom, urutan kolom di Sheet boleh berbeda
 * dari SHEET_HEADERS dan data lama tetap terbaca benar.
 *
 * Kolom yang ada di SHEET_HEADERS tapi belum ada di Sheet (mis. kolom
 * baru yang belum pernah ditulis) otomatis diisi string kosong.
 */
export async function readSheet(sheetName) {
  const headers = SHEET_HEADERS[sheetName];
  if (!headers) throw new Error(`Sheet tidak dikenal: ${sheetName}`);

  const sheets = await getSheetsApi();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: sheetName, // seluruh data terpakai, termasuk baris header
  });

  const rows = res.data.values || [];
  if (rows.length === 0) return [];

  // Baris pertama = header asli di Sheet. Kalau kosong/tidak terbaca,
  // jatuh kembali ke urutan kanonik supaya tidak error.
  const sheetHeaders = (rows[0] || []).map((h) => String(h || "").trim());
  const usable = sheetHeaders.some(Boolean) ? sheetHeaders : headers;

  return rows
    .slice(1)
    .filter((row) => row.some((cell) => cell !== undefined && cell !== ""))
    .map((row) => {
      const obj = {};
      // Isi dulu semua kolom kanonik sebagai string kosong, supaya kolom
      // baru yang belum ada di Sheet tetap terdefinisi.
      headers.forEach((h) => {
        obj[h] = "";
      });
      usable.forEach((h, i) => {
        if (!h) return;
        obj[h] = row[i] ?? "";
      });
      return obj;
    });
}

/**
 * Menimpa seluruh isi satu tab sheet dengan daftar record baru (mirip pola
 * saveMembers/saveProducts/saveActivities di lib/store.js — ambil semua,
 * ubah di memori, simpan kembali seluruhnya).
 */
export async function writeSheet(sheetName, records) {
  const headers = SHEET_HEADERS[sheetName];
  if (!headers) throw new Error(`Sheet tidak dikenal: ${sheetName}`);

  const sheets = await getSheetsApi();
  const values = [headers, ...records.map((r) => headers.map((h) => r[h] ?? ""))];

  // Bersihkan SELURUH tab, bukan cuma sampai kolom terakhir yang kita
  // kenal — supaya kolom sisa dari struktur lama (mis. `phone`,
  // `contactPhone` sebelum diganti `profession`) tidak tertinggal dan
  // ikut terbaca sebagai kolom hantu oleh readSheet.
  await sheets.spreadsheets.values.clear({
    spreadsheetId: SHEET_ID,
    range: sheetName,
  });
  await sheets.spreadsheets.values.update({
    spreadsheetId: SHEET_ID,
    range: `${sheetName}!A1`,
    valueInputOption: "RAW",
    requestBody: { values },
  });
}

// ---------- Operasi per-baris ----------
//
// writeSheet() di atas menimpa SELURUH tab dengan salinan data milik satu
// browser. Untuk tab yang diubah banyak orang sekaligus (Activities), pola
// itu berbahaya: browser yang datanya sudah basi (mis. member yang membuka
// aplikasi sebelum Admin memvalidasi) akan menimpa balik perubahan orang
// lain begitu ia menyimpan apa pun — status "Valid" kembali jadi "Menunggu
// Validasi". Fungsi-fungsi di bawah hanya menyentuh baris/sel yang memang
// berubah, jadi perubahan dari browser lain tidak ikut tertimpa.

/** Indeks kolom (0 = A) -> huruf kolom A1 (A, B, ..., Z, AA, ...). */
function columnLetter(index) {
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

/**
 * Membaca isi mentah satu tab dan memastikan baris header memuat semua
 * kolom kanonik (kolom yang belum ada ditambahkan di ujung kanan, kolom
 * lama tidak digeser). Mengembalikan header asli + seluruh baris mentah
 * (indeks array = nomor baris di Sheet dikurangi 1).
 */
async function readRawSheet(sheets, sheetName) {
  const canonical = SHEET_HEADERS[sheetName];
  if (!canonical) throw new Error(`Sheet tidak dikenal: ${sheetName}`);

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: sheetName,
  });
  const rows = res.data.values || [];
  let header = (rows[0] || []).map((h) => String(h || "").trim());

  const missing = canonical.filter((h) => !header.includes(h));
  if (missing.length > 0) {
    header = header.some(Boolean) ? [...header, ...missing] : [...canonical];
    await sheets.spreadsheets.values.update({
      spreadsheetId: SHEET_ID,
      range: `${sheetName}!A1`,
      valueInputOption: "RAW",
      requestBody: { values: [header] },
    });
  }

  return { header, rows };
}

function findRowIndexById(header, rows, id) {
  const idCol = header.indexOf("id");
  return rows.findIndex((row, i) => i > 0 && String(row[idCol] ?? "") === String(id));
}

/**
 * Mengubah kolom-kolom tertentu pada beberapa record sekaligus.
 * `updatesById`: { [id]: { namaKolom: nilaiBaru, ... } }. Hanya sel yang
 * disebut yang ditulis — kolom lain di baris itu tidak disentuh.
 * Mengembalikan daftar id yang tidak ditemukan di Sheet.
 */
export async function updateRecordsById(sheetName, updatesById) {
  const sheets = await getSheetsApi();
  const { header, rows } = await readRawSheet(sheets, sheetName);

  const data = [];
  const notFound = [];
  Object.entries(updatesById).forEach(([id, updates]) => {
    const rowIndex = findRowIndexById(header, rows, id);
    if (rowIndex === -1) {
      notFound.push(id);
      return;
    }
    Object.entries(updates || {}).forEach(([key, value]) => {
      const col = header.indexOf(key);
      if (col === -1 || key === "id") return;
      data.push({
        range: `${sheetName}!${columnLetter(col)}${rowIndex + 1}`,
        values: [[value ?? ""]],
      });
    });
  });

  if (data.length > 0) {
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId: SHEET_ID,
      requestBody: { valueInputOption: "RAW", data },
    });
  }
  return { notFound };
}

/** Mengubah satu record berdasarkan id. Mengembalikan false kalau id tidak ada. */
export async function updateRecordById(sheetName, id, updates) {
  const { notFound } = await updateRecordsById(sheetName, { [id]: updates });
  return notFound.length === 0;
}

/**
 * Menambahkan satu record sebagai baris baru di bawah data yang ada.
 * Kalau id-nya ternyata sudah ada (mis. permintaan yang sama terkirim dua
 * kali karena dicoba ulang), barisnya diperbarui — tidak jadi dobel.
 */
export async function appendRecord(sheetName, record) {
  const sheets = await getSheetsApi();
  const { header, rows } = await readRawSheet(sheets, sheetName);

  if (record.id && findRowIndexById(header, rows, record.id) !== -1) {
    const { id, ...rest } = record;
    await updateRecordsById(sheetName, { [id]: rest });
    return;
  }

  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: `${sheetName}!A1`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: [header.map((h) => (h ? record[h] ?? "" : ""))] },
  });
}

/** Menghapus satu baris berdasarkan id. Mengembalikan false kalau id tidak ada. */
export async function deleteRecordById(sheetName, id) {
  const sheets = await getSheetsApi();
  const { header, rows } = await readRawSheet(sheets, sheetName);
  const rowIndex = findRowIndexById(header, rows, id);
  if (rowIndex === -1) return false;

  const meta = await sheets.spreadsheets.get({
    spreadsheetId: SHEET_ID,
    fields: "sheets.properties(sheetId,title)",
  });
  const tab = (meta.data.sheets || []).find((s) => s.properties.title === sheetName);
  if (!tab) throw new Error(`Tab "${sheetName}" tidak ditemukan di Spreadsheet.`);

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SHEET_ID,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId: tab.properties.sheetId,
              dimension: "ROWS",
              startIndex: rowIndex,
              endIndex: rowIndex + 1,
            },
          },
        },
      ],
    },
  });
  return true;
}
