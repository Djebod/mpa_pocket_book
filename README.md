# Pocket Book — Mulia Putri Agency

Website buku saku digital untuk agen asuransi: katalog produk (deskripsi +
lampiran multi file), pencatatan aktivitas member berbasis poin dengan
validasi Admin, serta dashboard admin untuk mengelola member, produk, dan
laporan aktivitas — lengkap dengan export ke Excel.

## Fitur

- **Login** email & password, password tersimpan ter-enkripsi (hashed).
- **Dokumen (PDF/foto) yang diupload Admin** — semua halaman yang
  menampilkan lampiran (Produk, Promo, Recruit, dst) punya tombol
  **"⬇ Download"** untuk PDF **maupun foto**, plus untuk PDF juga ada
  **"⤴ Buka di Tab Baru"** dan **"⤢ Perbesar"** (foto klik-untuk-
  perbesar langsung); klik kanan dan seleksi teks pada area viewer
  tetap dinonaktifkan. **Semua file, baru maupun lama** (dari sebelum
  proxy `/api/drive-file/[fileId]` dibuat), sekarang otomatis
  dialirkan lewat proxy ini — `components/FileDisplay.js` mengekstrak
  ID file Google Drive dari URL apa pun yang tersimpan (previewUrl,
  url, atau downloadUrl), jadi file lama yang field `previewUrl`-nya
  kosong tidak lagi langsung memuat URL Google Drive asli di dalam
  iframe (yang gagal dirender di banyak browser mobile, terutama
  Android — biasanya cuma muncul kotak generik: ikon PDF + ID file
  mentah sebagai "nama file" + tombol "Open"). Kalau di device
  tertentu previewnya tetap tidak tampil, tombol **"Buka di Tab
  Baru"** adalah solusi cadangannya (PDF akan tampil penuh di tab
  baru, karena di situ dipakai viewer PDF native browser, bukan
  iframe).
- **Katalog Produk** — tampilan default menampilkan **Piramida Asuransi**
  (gambar ringkasan kebutuhan nasabah); klik "Lihat Semua Produk" atau
  isi pencarian untuk menjelajah katalog. Tiap produk berisi
  Nama, **Kategori** (dropdown tetap, cuma "Unit Link" / "Non Unit
  Link"), **Sub Kategori** (bebas isi, ada saran ketik dari sub kategori
  yang sudah ada supaya tidak dobel), lalu field konten: **Materi
  Training** (2 versi terpisah — **MPA** dan **Manulife Pusat**, masing-
  masing upload 1 file PDF/foto), **Tabel Premi** (upload 1 file
  PDF/foto — **atau** isi **Link Google Drive** sebagai alternatif untuk
  file berukuran besar yang gagal/lambat kalau diunggah langsung; kalau
  link-nya diisi, member diarahkan ke link itu, bukan file yang
  diunggah), **Resume** dan **Tabel Medical** (upload **banyak file**
  PDF/foto), **File Ketsus** (link Google Drive), dan **Video** (link
  YouTube, otomatis disesuaikan ke format embed). Halaman katalog
  member cuma punya **pencarian** (filter Kategori & Sub Kategori sudah
  dihilangkan dari sana); search juga tersedia di Kelola Produk.
- **Revamp (per produk)** — tab tambahan di halaman detail produk berisi
  **Deskripsi Revamp** (teks bebas, link http/https di dalamnya otomatis
  bisa diklik) dan **Google Drive Link** (opsional). Diisi Admin lewat
  Kelola Produk. Tab Revamp muncul di antara "File Ketsus" dan "Video".
  Kalau kedua isian kosong, halaman menampilkan "Belum ada materi
  Revamp untuk produk ini."
- **Rekomendasi Produk** — wizard tap-pilih untuk agen: jawab 2-4
  pertanyaan tentang kebutuhan nasabah (proteksi kesehatan, sakit
  kritis, jiwa berjangka, warisan, dana pendidikan, dana pensiun,
  distribusi kekayaan), dapat rekomendasi produk + alasan + jejak
  keputusan + link ke produk serupa di Katalog Produk (kalau ada). Data
  produk & alur pertanyaan ada di `lib/productWizard.js` (terpisah dari
  halaman render).
- **Promo & Kontes** — daftar promo (dikelola Admin): Type Promo +
  **Kategori Promo** (radio button "Agen"/"Nasabah") + banyak lampiran
  PDF/foto per promo. Member bisa filter Semua/Agen/Nasabah.
- **After Sales & Claim** — daftar data (dikelola Admin): tiap entri
  wajib pilih **Kategori** (radio button "After Sales" / "Claim" /
  "Bukti Claim"), lalu tambahkan file lewat skema **Nama File + Upload
  File** (bisa lebih dari satu file per entri, tiap file punya nama
  bebas yang ditentukan Admin sendiri — bukan otomatis dari nama file
  mentah hasil upload). Tampilan member terpisah jadi 3 tab sesuai
  kategori. Ada pencarian (berdasarkan Nama File) di halaman **Kelola
  After Sales & Claim** (Admin) maupun halaman **After Sales & Claim**
  (member).
- **Tracing Klaim** — pelacakan klaim / komplain yang disubmit ke Manulife.
  **Admin yang menginput** (Menu Administratif → Kelola Tracing Klaim) dan
  men-tag klaim ke member (agen) asalnya. Tiap ada perkembangan, Admin
  mengisi **Update Status** + tanggalnya, sehingga terbentuk riwayat
  tahapan per klaim. Halaman **Tracing Klaim** (semua member) menampilkan
  statistiknya: klaim aktif, berapa yang menunggu Manulife, berapa yang
  sudah ≥ 20 hari kerja, klaim tertahan di tahap mana, rata-rata & terlama
  hari kerja per tahap, pembagian waktu tunggu Manulife vs Nasabah/Agen,
  dan rekap per agen. Member hanya melihat klaim yang di-tag atas
  namanya (disaring di server); Admin melihat semua. Hari kerja = Senin–Jumat (libur nasional tidak
  dihitung). Daftar tahapan, jenis, dan ambang hari ada di
  `lib/claimTracking.js`. Data disimpan di tab Sheet `ClaimTracking`
  (dibuat otomatis saat pertama dipakai).
- **Tutorial Digital** — daftar tutorial (dikelola Admin): judul + link
  Google Drive, klik untuk membuka. Ada pencarian + urut A-Z.
- **Recruit** — halaman tunggal (dikelola Admin): panduan proses recruit
  + lampiran materi (PDF/foto, bisa langsung dilihat & diunduh). Link di
  dalam teks deskripsi otomatis bisa diklik.
- **Menu Aktivitas** (dulu "Monitoring") — di posisi #1 sidebar,
  mengelompokkan **Catat Aktivitas**, **Ringkasan Aktivitas**, **Tim
  Saya**, dan (khusus Admin) **Ringkasan Aktivitas Tim** sebagai kartu
  yang bisa diklik. **Ringkasan Aktivitas** (member) menampilkan tabel
  detail lengkap (Tanggal, Jalur, Aktivitas, Kontak, Poin, Bukti,
  Status) — mirip tabel Ringkasan Aktivitas Tim milik Admin, cuma tanpa
  kolom Member.
- **Database Calon Prospek** — member kelola database Calon Nasabah /
  Calon Agen / Calon Agen & Nasabah milik sendiri: tambah & ubah
  (member **tidak bisa menghapus** data). Isian: **Nama**, **Profesi**
  (bukan lagi Nomor Telepon), **Kategori**, tanggal tercatat otomatis.
  Daftar dikelompokkan per kategori dan terurut abjad, ada pencarian.
  **Admin** punya halaman terpisah (di Menu Administratif) untuk
  melihat database ini dari **semua member sekaligus** (read-only),
  juga dikelompokkan per kategori + abjad, plus kolom nama member
  pemiliknya — otomatis tarik data terbaru dari Sheets tiap dibuka.
  Menu "Database Calon Prospek" versi member (yang cuma menampilkan
  data sendiri) **disembunyikan dari sidebar utama saat login sebagai
  Admin**, supaya tidak dobel dengan versi Menu Administratif.
- **Riwayat Calon Prospek** — tabel riwayat aktivitas (mirip Ringkasan
  Aktivitas Tim tapi tanpa kolom Poin). Member cuma lihat aktivitas
  miliknya sendiri; **Admin melihat aktivitas dari semua member
  sekaligus** (ada kolom Member tambahan khusus untuk Admin). Klik nama
  kontak untuk lihat detail: total kunjungan/aktivitas dan aktivitas
  terbaru untuk prospek itu. Ada pencarian dan tombol **"Unduh PDF"**.
- **Analisa Kebutuhan Asuransi** — halaman tunggal (dikelola Admin):
  deskripsi (teks panjang, link otomatis bisa diklik), lampiran Materi
  & Flier (masing-masing upload 1 file PDF/foto), dan Video (link
  YouTube).
- **Kalkulator Aktivitas** — hitung mundur dari target premi (APE)
  tahunan/bulanan ke jumlah aktivitas harian (Prospek → Janji Temu →
  Presentasi → Closing) berbasis rasio sales cycle LIMRA (bisa
  disesuaikan). Menampilkan funnel visual + tabel target aktivitas per
  bulan/minggu/hari — ada kontrol **"Mulai Menghitung Dari"** (tanggal)
  di atas tabel ini: target /bulan, /minggu, /hari otomatis diskalakan
  ke **sisa waktu** dari tanggal itu sampai akhir tahun (bukan lagi
  selalu dibagi rata ke satu tahun penuh) — jadi kalau perhitungan baru
  dimulai di tengah tahun (mis. Juli), target hariannya otomatis lebih
  tinggi untuk mengejar sisa waktu yang lebih sedikit. Kesimpulan di
  bawah tabel ikut menyebutkan tanggal mulai yang dipakai. Field
  tanggal ini sama dengan **Tanggal Mulai** di section **Perbandingan
  Target vs Aktivitas Valid** (bagian bawah halaman) — ubah di satu
  tempat, otomatis ikut berubah di keduanya. Section perbandingan itu
  sendiri: sistem membandingkan target yang diprorata sampai hari ini
  dengan data aktual (Prospek = jumlah database Calon Nasabah/Agen
  yang diinput pada rentang itu; Janji Temu/Presentasi/Closing =
  jumlah aktivitas **valid** Jalur Penjualan sesuai jenisnya), lengkap
  dengan grafik milestone dan kesimpulan otomatis. Ada tombol **"Unduh
  PDF"**.
- **Kalkulator Finansial** — halaman React native (bukan iframe) dengan
  4 modul (Asuransi Jiwa, Sakit Kritis, Dana Pensiun, Dana Pendidikan),
  hitung otomatis real-time saat mengetik, dengan **Data Nasabah**
  (pilih dari Database Calon Prospek atau tambah baru — otomatis ikut
  tersimpan ke database) yang tercantum saat hasilnya diunduh, dan
  tombol **"Unduh
  PDF"** per modul (pakai fitur cetak bawaan browser — saat cetak,
  sidebar/header aplikasi ikut disembunyikan otomatis supaya hasil PDF
  cuma berisi kartu kalkulatornya).
- **Komisi & Kompensasi** — halaman tunggal (dikelola Admin): deskripsi
  + banyak lampiran PDF/foto.
- **Urutan menu sidebar (member)**, dari atas ke bawah: Aktivitas →
  Kalkulator Aktivitas → Analisa Kebutuhan Asuransi → Database Calon
  Prospek (disembunyikan khusus untuk Admin, lihat poin di bawah) →
  Riwayat Calon Prospek → Kalkulator Finansial → Rekomendasi Produk →
  Produk → Komisi & Kompensasi → Promo & Kontes → Recruit → After Sales
  & Claim → Tutorial Digital → (khusus Admin) Menu Administratif →
  **Kelola Profil** (paling bawah, untuk member maupun Admin). Ini
  urutan manual, bukan alfabetis murni.
- **Kelola Profil** — halaman untuk semua akun (member maupun Admin)
  melihat info akun sendiri (Nama, Email, No. Telepon, Peran) dan
  **mengganti password sendiri** — wajib masukkan password lama yang
  benar dulu, password baru minimal 6 karakter + konfirmasi. Untuk
  ubah Nama/Email/No. Telepon, tetap lewat Admin (Kelola Member).
- **Menu Administratif** — sidebar admin diringkas jadi satu link
  ("Menu Administratif") yang membuka halaman index berisi **Database
  Calon Prospek** (lihat semua member) dan daftar semua menu Kelola
  (After Sales & Claim, Analisa Kebutuhan Asuransi, Komisi &
  Kompensasi, Member, Produk, Promo & Kontes, Recruit, Tutorial) sebagai
  kartu yang bisa diklik. **Database Calon Prospek** dan **Riwayat
  Calon Prospek** (khusus tampilan Admin) otomatis menarik ulang data
  langsung dari Google Sheets setiap kali halamannya dibuka — supaya
  Admin selalu melihat data terbaru dari semua member, bukan cuma
  cache lama dari awal sesi browsernya.
- **Database Calon Nasabah / Calon Agen**: tiap member punya database
  kontak sendiri (Nama, **Profesi**, Kategori — Calon Agen / Calon
  Nasabah / Calon Agen & Nasabah — tanggal tercatat otomatis). Kontak
  ditambahkan langsung dari form Catat Aktivitas (opsi "➕ Tambah Kontak
  Baru"), dari halaman **Database Calon Prospek**, atau dari **Data
  Nasabah** di Kalkulator Finansial. Ketiga halaman ini (plus Database
  Calon Prospek) otomatis **tarik ulang data terbaru dari Google
  Sheets setiap kali dibuka** — supaya kontak yang baru ditambahkan
  (dari sesi/device lain, atau baru tersimpan sesaat sebelum browser
  ditutup) selalu ikut muncul, bukan cuma mengandalkan sinkronisasi
  satu kali di awal sesi.
- **Aktivitas Member (sistem poin, alur terpadu)**: form Catat Aktivitas
  sekarang satu alur — pilih **Jalur Penjualan** atau **Jalur
  Rekrutmen** dulu, baru form menyesuaikan:
  - Setelah memilih jalur, pilih **Metode Aktivitas** — ini menentukan
    jenis aktivitas yang tersedia dan apakah dapat poin:
    - **Non Tatap Muka** (WhatsApp, Sosmed, Call) — **semuanya 0 poin**,
      murni pencatatan jejak komunikasi.
    - **Tatap Muka** (Zoom / Offline) — **mendapat poin**: Fact Finding
      (3 poin), Presentation (5 poin), lalu Closing (10 poin) untuk
      Jalur Penjualan atau Recruit (10 poin) untuk Jalur Rekrutmen.
  - **Jalur Penjualan**: nama dipilih dari database (kategori Calon
    Nasabah / Calon Agen & Nasabah). Khusus **Closing** ada field
    tambahan **Produk yang Dijual** + **Nominal Premi/Tahun** (angka
    saja), dan field catatannya berubah jadi **"Nomor Polis"** (isian
    satu baris, wajib) menggantikan "Hasil Pertemuan".
  - **Jalur Rekrutmen**: nama dipilih dari database (kategori Calon Agen
    / Calon Agen & Nasabah). Khusus **Recruit**, field catatan berubah
    jadi **"Level Agen yang Direkrut"** dan foto wajib berlabel **"Bukti
    Transfer AAJI"**.
  - Jenis aktivitas lama (`whatsapp_call` dari sebelum pemisahan metode)
    tetap terbaca di Riwayat/Ringkasan/Laporan sebagai "WhatsApp Chat /
    Call" — data historis tidak rusak.
  - Status validasi ada **3**: **Menunggu Validasi** (default), **Valid**
    (Admin menekan tombol "Valid" — poinnya terhitung sebagai **Valid
    Point**), atau **Tidak Valid** (Admin menekan tombol "Tidak Valid" —
    dipakai untuk aktivitas yang datanya tidak sesuai/mencurigakan;
    poinnya **tidak** ikut terhitung ke Valid Point maupun Unconfirmed
    Point). Admin bisa menekan **"Batalkan"** untuk mengembalikan status
    Valid/Tidak Valid ke Menunggu Validasi lagi. Ketiga angka (Valid,
    Unconfirmed, Tidak Valid) tampil di sisi member (Ringkasan
    Aktivitas) maupun Admin (Ringkasan Aktivitas & detail per member).
    **Tidak ada tombol Hapus** untuk aktivitas di halaman Ringkasan
    Aktivitas Admin (sengaja dihilangkan untuk meminimalisir kesalahan
    penghapusan data) — Admin dan member sama-sama tidak bisa menghapus
    aktivitas lewat UI, tinggal ubah statusnya jadi Tidak Valid kalau
    memang datanya keliru. Aktivitas bisa **diedit di hari yang sama**
    oleh member yang bersangkutan (edit otomatis mengembalikan status
    ke Menunggu Validasi, perlu divalidasi ulang).
- **Direct Leader**: tiap member bisa diberi satu Direct Leader (member
  lain). Direct Leader bisa melihat riwayat aktivitas anak buahnya lewat
  halaman **Tim Saya** — member lain (bukan diri sendiri, bukan Direct
  Leader) tidak bisa melihatnya, kecuali Admin (Admin selalu bisa melihat
  semua).
- **Dashboard Member**: lihat jumlah aktivitas per jenis + riwayat.
- **Dashboard Admin**:
  - Kelola Member — tambah/ubah/nonaktifkan, termasuk **mengubah level
    member menjadi Admin**. Member nonaktif tidak bisa masuk, tetapi semua
    datanya tetap tersimpan dan bisa diaktifkan lagi. **Hapus permanen**
    hanya untuk Super Admin, dan hanya member nonaktif yang belum punya
    aktivitas, prospek, klaim, atau bawahan.
  - Ringkasan Aktivitas — data lengkap seluruh member, filter, total per
    member, **detail aktivitas per member**, dan **download Excel**.
- **Super Admin** (`syam.rakhmany@gmail.com`) adalah satu-satunya akun yang
  bisa menonaktifkan akun ber-role Admin lain, dan satu-satunya yang datanya
  tidak bisa dilihat/dihapus oleh Admin lain.

## Status Penyimpanan Data

- **Tahap 1 (aktif sekarang):** member, produk, dan aktivitas disimpan di
  `localStorage` browser sebagai data sementara, supaya semua fitur UI bisa
  langsung dicoba tanpa setup tambahan.
- **Tahap 2 (mulai disiapkan):** koneksi ke **Google Sheets** (data) dan
  **Google Drive** (foto aktivitas) sudah dibangun di `lib/google/` dan
  `app/api/`. Foto aktivitas akan otomatis mencoba upload ke Google Drive
  begitu kredensial diisi (lihat bagian di bawah) — kalau belum
  dikonfigurasi, foto tetap tersimpan lokal seperti biasa (tidak ada fitur
  yang rusak). Menyambungkan data Member/Produk/Aktivitas sepenuhnya ke
  Google Sheets adalah langkah lanjutan — API-nya sudah siap
  (`/api/members`, `/api/products`, `/api/activities`), tinggal disambungkan
  ke `lib/store.js`.

## Menjalankan di komputer sendiri

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

**Akun contoh (data sementara):**
- Super Admin: `syam.rakhmany@gmail.com` / `##########`
- Member: `siti.rahma@muliaputri.com` / `agen123`
- Member: `budi.santoso@muliaputri.com` / `agen123`

Untuk mengubah data super admin default, edit `SUPER_ADMIN_EMAIL` di
`lib/admins.js` dan seed password di `lib/store.js` (`SEED_MEMBERS`).

## Keamanan Password

Password member **tidak** disimpan sebagai teks polos. Saat member
ditambahkan/login, password di-hash dengan SHA-256 + salt acak + 1000x
iterasi (lihat `lib/crypto.js`) sebelum disimpan. Saat login, password yang
diketik dicocokkan dengan hash tersimpan, bukan dibandingkan langsung.

Catatan jujur: karena Tahap 1 ini berjalan sepenuhnya di browser tanpa
server otentikasi sungguhan, ini mencegah password terbaca sebagai teks
polos di localStorage/Google Sheet, tapi bukan pengganti keamanan tingkat
server. Setelah aplikasi punya backend penuh, sebaiknya proses verifikasi
login dipindah ke server (atau pakai Google Sign-In) agar tidak lagi
berjalan di sisi pengguna.

## Struktur proyek

```
app/
  page.js                             -> halaman login
  dashboard/
    page.js                           -> ringkasan member
    activities/page.js                -> catat aktivitas + riwayat
    products/page.js                  -> katalog produk
    products/[id]/page.js             -> detail produk (4 tab)
    admin/
      members/page.js                 -> kelola member + ubah role
      activities/page.js              -> ringkasan semua aktivitas + export Excel
      activities/[memberId]/page.js   -> detail aktivitas per member
      products/page.js                -> kelola produk
  api/
    members/route.js                  -> baca/tulis Members ke Google Sheets
    products/route.js                 -> baca/tulis Products ke Google Sheets
    activities/route.js               -> baca/tulis Activities ke Google Sheets
    upload-photo/route.js             -> upload foto ke Google Drive
lib/
  store.js                            -> lapisan data (localStorage, Tahap 1)
  admins.js                           -> Super Admin & aturan permission
  crypto.js                           -> hashing password
  exportExcel.js                      -> export data ke .xlsx
  google/
    googleAuth.js                     -> autentikasi Service Account
    sheetsClient.js                   -> baca/tulis Google Sheets
    driveClient.js                    -> upload foto ke Google Drive
components/                           -> komponen UI yang dipakai berulang
```

## Deploy ke GitHub + Vercel

1. `git add . && git commit -m "pesan" && git push`
2. Import repo di [vercel.com](https://vercel.com) → **Deploy**.
3. Kalau memakai Google Sheets/Drive, tambahkan environment variables di
   Vercel (Project Settings → Environment Variables) — lihat daftar di
   bagian bawah.

## Menyambungkan ke Google Sheets & Google Drive

Aplikasi ini memakai **Service Account** (akun robot Google, bukan login
Google pribadi Anda) supaya server bisa membaca/menulis ke satu Google
Sheet dan satu folder Drive milik agency tanpa perlu login manual tiap
request.

### 1. Buat Service Account

1. Buka [Google Cloud Console](https://console.cloud.google.com/) → buat
   project baru (atau pakai yang sudah ada).
2. Di menu **APIs & Services → Library**, aktifkan dua API ini:
   - **Google Sheets API**
   - **Google Drive API**
3. Buka **APIs & Services → Credentials** → **Create Credentials** →
   **Service Account**. Isi nama bebas (mis. "pocketbook-service"), lalu
   **Create and Continue** → **Done**.
4. Klik Service Account yang baru dibuat → tab **Keys** → **Add Key** →
   **Create new key** → pilih **JSON** → unduh filenya. File ini berisi
   `client_email` dan `private_key` yang dibutuhkan di `.env.local`.

### 2. Siapkan Google Sheet

1. Buat spreadsheet baru di [Google Sheets](https://sheets.google.com).
2. Buat 10 tab (sheet) dengan nama **persis**: `Members`, `Products`,
   `Activities`, `Promo`, `Tutorials`, `Recruit`, `AnalisaKebutuhan`,
   `KomisiKompensasi`, `AfterSalesClaim`, `Contacts`.
3. Baris pertama tiap tab tidak perlu diisi manual — akan terisi otomatis
   header-nya saat pertama kali data disimpan lewat aplikasi (lihat
   `SHEET_HEADERS` di `lib/google/sheetsClient.js` untuk daftar kolomnya).
4. Klik **Share** pada spreadsheet, tambahkan email `client_email` dari
   file JSON tadi (bentuknya seperti
   `nama@nama-project.iam.gserviceaccount.com`), beri akses **Editor**.
5. Salin ID spreadsheet dari URL-nya:
   `https://docs.google.com/spreadsheets/d/`**`ID_INI`**`/edit`

### 3. Siapkan folder Google Drive untuk foto

1. Buat folder baru di [Google Drive](https://drive.google.com), misalnya
   "Foto Aktivitas MPA".
2. Klik **Share** pada folder tersebut, tambahkan email `client_email` yang
   sama, beri akses **Editor**.
3. Salin ID folder dari URL-nya:
   `https://drive.google.com/drive/folders/`**`ID_INI`**

### 4. Isi Environment Variables

Salin `.env.example` menjadi `.env.local` (untuk lokal) dan isi:

```
GOOGLE_SERVICE_ACCOUNT_EMAIL=... (dari client_email di file JSON)
GOOGLE_PRIVATE_KEY="..."          (dari private_key di file JSON, biarkan \n apa adanya)
GOOGLE_SHEET_ID=...               (dari langkah 2)
GOOGLE_DRIVE_FOLDER_ID=...        (dari langkah 3)
```

Untuk di Vercel, tambahkan 4 variabel yang sama di **Project Settings →
Environment Variables**, lalu redeploy.

### 5. Foto ke Google Drive: kenapa perlu langkah tambahan

Kalau Anda memakai akun Google **personal** (Gmail biasa, bukan Google
Workspace berbayar), upload foto lewat Service Account akan gagal dengan
pesan **"Service Accounts do not have storage quota"**. Ini bukan bug —
ini batasan resmi Google: Service Account tidak punya kuota penyimpanan
sendiri di Drive biasa, jadi tidak bisa membuat file baru di sana (beda
dengan Sheets, yang cuma mengedit isi file yang sudah ada, tidak butuh
kuota).

Solusinya: pakai token OAuth dari akun Google **asli** Anda (yang punya
kuota sungguhan), khusus untuk upload foto. Ikuti langkah ini sekali saja:

#### a. Buat OAuth Client ID (beda dari Service Account)

1. Di [Google Cloud Console](https://console.cloud.google.com/) → **APIs &
   Services** → **Credentials** → **+ Create Credentials** → **OAuth
   client ID**.
2. Kalau diminta konfigurasi **OAuth consent screen** dulu, isi seadanya
   (App name bebas, User support email isi email Anda, Developer contact
   isi email Anda) → **Save and Continue** terus sampai selesai. Pilih
   **User Type: External**, dan tambahkan email Anda sendiri di bagian
   **Test users**.
3. Kembali ke **Create OAuth client ID** → **Application type**: pilih
   **Web application**.
4. Di **Authorized redirect URIs**, tambahkan:
   ```
   https://developers.google.com/oauthplayground
   ```
5. Klik **Create**. Salin **Client ID** dan **Client Secret** yang muncul.

#### b. Ambil Refresh Token lewat OAuth Playground

1. Buka [developers.google.com/oauthplayground](https://developers.google.com/oauthplayground/).
2. Klik ikon ⚙️ (gear) di pojok kanan atas → centang **"Use your own OAuth
   credentials"** → isi **Client ID** & **Client Secret** dari langkah (a).
3. Di panel kiri (**Step 1**), cari **Drive API v3**, centang scope
   `https://www.googleapis.com/auth/drive.file`.
4. Klik **Authorize APIs** → login dengan akun Google Anda (yang punya
   folder Drive tujuan) → **Allow**.
5. Di **Step 2**, klik **Exchange authorization code for tokens**.
6. Salin nilai **Refresh token** yang muncul.

#### c. Isi environment variables

Tambahkan 3 variabel ini (di `.env.local` untuk lokal, atau Vercel
Environment Variables untuk live):
```
GOOGLE_OAUTH_CLIENT_ID=...       (dari langkah a)
GOOGLE_OAUTH_CLIENT_SECRET=...   (dari langkah a)
GOOGLE_OAUTH_REFRESH_TOKEN=...   (dari langkah b)
```

Dengan ini, `GOOGLE_DRIVE_FOLDER_ID` cukup folder biasa di akun Google
Anda sendiri (tidak perlu di-Share ke Service Account lagi) — aplikasi
akan upload foto atas nama akun Anda sendiri, yang punya kuota
penyimpanan normal.



### 7. Status saat ini: apa yang sudah otomatis jalan

- ✅ **Data Member / Produk / Aktivitas**: `lib/store.js` otomatis menarik
  data dari Google Sheets saat aplikasi dibuka, dan mendorong setiap
  perubahan (tambah/ubah/hapus) ke Sheets di latar belakang. Endpoint
  `/api/members`, `/api/products`, `/api/activities` bisa dites langsung
  di browser untuk melihat data mentahnya.
- ✅ **Foto aktivitas**: begitu env variable OAuth2 (bagian 5 di atas)
  terisi, form "Catat Aktivitas" otomatis mengunggah foto ke Google Drive
  lewat `/api/upload-photo`, dan menyimpan URL Drive-nya (bukan lagi teks
  base64 raksasa) ke kolom `photoUrl`. Kalau belum dikonfigurasi / gagal,
  otomatis fallback ke penyimpanan lokal browser sementara — tidak ada
  fitur yang rusak, cuma foto belum ikut ter-backup ke Drive.

## Catatan Penting: Batas Kemampuan Proteksi Dokumen

Halaman dengan lampiran PDF/foto (Produk, Promo, Recruit, Analisa
Kebutuhan Asuransi, Komisi & Kompensasi, dst) **tidak punya tombol
download**, klik kanan/seleksi teks pada area viewer dinonaktifkan, dan
**file baru** dilayani lewat proxy sendiri (`/api/drive-file/[fileId]`)
alih-alih lewat halaman viewer Google — jadi tombol "Pop-out" yang
mengarah ke sumber asli file di Drive juga tidak muncul lagi.

Ini menaikkan friksi secara signifikan untuk pengguna biasa yang iseng
mau menyimpan/copy — **tapi tetap bukan proteksi keamanan yang
benar-benar kedap**, karena satu batasan mendasar yang tersisa:

**Aplikasi ini belum punya sistem login/session sisi server** — login
yang ada sekarang murni dicek di browser (client-side). Karena itu,
proxy `/api/drive-file/[fileId]` kita sendiri saat ini masih bisa
diakses langsung oleh siapa pun yang tahu URL-nya (misalnya dengan
membuka **Network tab** di DevTools browser lalu menyalin URL-nya),
**tanpa perlu login ke Pocket Book sama sekali** — karena route API
ini belum memeriksa siapa yang memintanya.

**Supaya dokumen benar-benar "exclusive hanya bisa dilihat sebagai
member"** (proxy-nya sendiri menolak permintaan dari siapa pun yang
belum login), dibutuhkan perubahan arsitektur yang lebih besar: sistem
login berbasis session/cookie di server (bukan cuma di browser seperti
sekarang), ditambah pengecekan session itu di dalam
`app/api/drive-file/[fileId]/route.js` sebelum mengalirkan isi filenya.
Ini proyek tersendiri yang cukup besar — beri tahu saya kalau Anda
ingin saya bangunkan itu di sesi berikutnya.

### ⚠️ Migrasi: File Lama Perlu Diupload Ulang

Perbaikan "tanpa tombol Pop-out" ini **hanya berlaku untuk file yang
diupload setelah update ini**. File yang sudah ada sebelumnya masih
memakai link viewer Google yang lama, dan masih akan menampilkan
tombol Pop-out sampai file itu diunggah ulang. Untuk memperbaikinya:
buka halaman Kelola yang sesuai (mis. Kelola Produk) → **Ubah** produk
itu → **Ganti File** pada field yang bersangkutan → upload ulang file
yang sama → **Simpan**.

## Catatan Migrasi: Kolom "Nomor Telepon" Jadi "Profesi"

Field kontak di database Calon Nasabah/Calon Agen berubah dari **Nomor
Telepon** menjadi **Profesi**. Kalau tab `Contacts` atau `Activities`
di Sheet Anda sudah ada data dari sebelum perubahan ini, kolom lama
(`phone` / `contactPhone`) tidak otomatis terisi ke kolom baru
(`profession` / `contactProfession`) — data lama tetap ada tapi di
kolom lama yang sudah tidak dipakai lagi. Tidak wajib dibersihkan,
tapi kalau ingin rapi, kolom lama itu boleh dihapus manual dari Sheet.

## Catatan Perbaikan: Data "Hilang" Setelah Simpan (Race Condition)

Sempat ada bug: kalau halaman di-refresh **tepat setelah** menekan
Simpan (di halaman mana pun yang menyimpan ke Google Sheets — Komisi &
Kompensasi, After Sales & Claim, Promo, dst), data yang baru saja
disimpan bisa "hilang" lagi. Ada **dua penyebab berlapis**:

1. Pengiriman data ke Google Sheets berjalan di latar belakang (tidak
   instan), dan kalau halaman di-refresh sebelum pengiriman itu selesai,
   sinkronisasi awal (`syncAllFromSheets` di `app/providers.js`) menarik
   data **lama** dari Sheets dan menimpa data baru di penyimpanan lokal.
   → **Diperbaiki**: semua pengiriman ke Sheets yang sedang berjalan
   sekarang dilacak (`pendingSheetPushes` di `lib/store.js`), dan
   `syncAllFromSheets()` menunggu semuanya selesai dulu sebelum menarik
   data.
2. **Hard refresh** (Ctrl/Cmd+Shift+R) membatalkan **semua** request
   jaringan yang sedang berjalan dari halaman sebelumnya, termasuk
   pengiriman ke Sheets yang belum selesai — jadi walaupun penyebab #1
   sudah diperbaiki, kalau refresh terjadi **di tengah-tengah**
   pengiriman (bukan cuma setelahnya), datanya memang belum sempat
   "sampai" ke Sheets sama sekali. → **Diperbaiki** di: **Kelola
   Komisi & Kompensasi**, **Kelola After Sales & Claim**, **Database
   Calon Prospek** (member), form "Tambah Kontak Baru" di **Catat
   Aktivitas**, dan form "Data Nasabah" di **Kalkulator Finansial** —
   semua penyimpanan kontak/data ini sekarang menunggu (`await`) sampai
   pengiriman ke Sheets benar-benar selesai sebelum dianggap tersimpan
   (tombol nonaktif + teks "Menyimpan…" selama proses), dan muncul
   peringatan browser kalau Anda coba tutup/refresh halaman **persis
   saat** masih dalam proses menyimpan. Perbaikan khusus untuk **fungsi
   Contacts** (`addContact`/`updateContact`/`deleteContact` di
   `lib/store.js`) ini penting karena sebelumnya kontak yang ditambah
   member lewat alur "cepat" (quick-add) berisiko tidak pernah benar-
   benar sampai ke tab `Contacts` di Sheets — itulah sebabnya Admin
   sempat tidak melihat sebagian data Nasabah di halaman **Database
   Calon Prospek**.

Halaman lain (Promo, Recruit, Analisa Kebutuhan Asuransi, dst) sudah
ikut terlindungi dari penyebab #1, tapi belum punya perlindungan
tambahan seperti penyebab #2 di atas — kabari kalau Anda mengalami
gejala serupa di halaman lain supaya bisa diperkuat juga dengan pola
yang sama.

## Update Selanjutnya

```bash
git add .
git commit -m "Deskripsikan perubahan Anda di sini"
git push
```

Vercel otomatis deploy ulang setelah push ke `main`.

## Laporan Analitik Pipeline & Email Harian Otomatis

### Halaman "Laporan Analitik" (di aplikasi)

Membaca **seluruh aktivitas dari awal sampai terakhir**, lalu
mengelompokkannya **per calon prospek** (bukan per aktivitas) — mirip
lembar review one-on-one:

- **KPI**: jumlah nama di pipeline, closing, total premi, prospek urgent.
- **Highlight & Saran Tindakan**: sorotan otomatis — prospek terlantar
  >30 hari, closing yang belum dikawal, prospek mentok di Fact Finding,
  presentasi yang belum ada keputusan, prospek yang baru sebatas
  WhatsApp.
- **Tabel per jalur** (Penjualan & Rekrutmen): nama & profesi, posisi
  terakhir + jejak perjalanan (Fact Finding → Presentation → dst),
  catatan terakhir apa adanya, dan **Next Action**.
- Baris ditandai warna: merah = urgent (>30 hari diam), kuning = perlu
  perhatian (>14 hari). Urutan otomatis: yang paling lama diam di atas.
- Admin bisa memilih laporan per member atau seluruh tim; member biasa
  hanya melihat pipeline-nya sendiri. Ada tombol **"Unduh PDF"**.

### Batas Kemampuan Laporan Analitik (penting)

Kolom **"Next Action"** dan **"Highlight"** dihasilkan secara
**rule-based** — berdasarkan jenis aktivitas terakhir, berapa lama
prospek didiamkan, dan nilai closing. Ini **bukan** hasil analisa
bahasa alami atas isi catatan.

Artinya: sistem bisa bilang *"Kebutuhan sudah digali — susun ilustrasi,
lalu jadwalkan presentasi. Sudah 45 hari sejak kontak terakhir"*, tapi
**tidak bisa** menulis saran sespesifik *"buatkan ilustrasi plan
kesehatan untuk Mikaela dan follow up peluang keagenan untuk Verawati"*
— saran sedetail itu butuh AI yang membaca & memahami isi catatan.

Karena itu, kolom **"Catatan Terakhir"** sengaja ditampilkan apa adanya
di sebelah Next Action: detail spesifiknya tetap ada di situ, agen
tinggal membacanya sendiri. Kalau suatu saat ingin saran senarasi
contoh PDF review, itu perlu integrasi API AI (berbayar per pemakaian).

### Email Analitik Harian Otomatis (Google Apps Script)

File `LaporanHarian.gs` (dikirim terpisah, bukan bagian dari repo ini)
dipasang di Google Sheet yang sama yang dipakai aplikasi. Script ini
membaca tab `Activities`, `Contacts`, dan `Members`, menyusun laporan
yang sama seperti di aplikasi, lalu mengirimkannya sebagai email HTML
**otomatis tiap hari pukul 21:00**.

Konfigurasi ada di bagian atas file: email penerima, opsi kirim ke tiap
member, dan ambang hari urgent/warn. Jadwal dipasang sekali dengan
menjalankan fungsi `pasangJadwalHarian()`.

## Catatan Perbaikan: Kolom Sheet Tergeser (Sept 2026)

Pernah terjadi tampilan aneh di aplikasi — kolom Tanggal menampilkan
`TRUE`, kolom Aktivitas menampilkan angka poin, dan Kontak menampilkan
profesi. Penyebabnya: `readSheet()` di `lib/google/sheetsClient.js` dulu
memetakan kolom **berdasarkan posisi** (`A2:<kolom terakhir>`, lalu
`headers.forEach((h,i) => obj[h] = row[i])`). Begitu ada kolom baru
(`method`) disisipkan di **tengah** daftar `SHEET_HEADERS`, seluruh data
lama di Sheet ikut bergeser satu kolom.

**Sudah diperbaiki**: `readSheet()` sekarang membaca **baris header asli
di Sheet (baris 1)** dan memetakan berdasarkan **nama kolom**, bukan
posisi. Konsekuensinya:

- Urutan kolom di Sheet boleh berbeda dari `SHEET_HEADERS` — data tetap
  terbaca benar.
- Kolom baru yang belum pernah ditulis ke Sheet otomatis terisi string
  kosong, tidak menggeser apa pun.
- `writeSheet()` juga sekarang membersihkan **seluruh tab** (bukan cuma
  sampai kolom terakhir yang dikenal), supaya kolom sisa dari struktur
  lama (mis. `phone`/`contactPhone` sebelum diganti `profession`) tidak
  tertinggal sebagai kolom hantu.

**Aturan untuk ke depannya**: menambah kolom baru di `SHEET_HEADERS`
sekarang aman di posisi mana pun, tapi **jangan mengganti nama kolom**
yang sudah ada tanpa memikirkan data lama — pemetaan sekarang
bergantung pada nama, bukan posisi.
