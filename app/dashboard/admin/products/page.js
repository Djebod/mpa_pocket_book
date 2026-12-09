"use client";

import { useEffect, useMemo, useState } from "react";
import * as store from "@/lib/store";
import SingleFileInput from "@/components/SingleFileInput";
import MultiFileInput from "@/components/MultiFileInput";

// Kategori adalah field "kunci" — sengaja dibatasi cuma 2 pilihan supaya
// filter Katalog Produk tetap konsisten (tidak ada variasi penulisan).
const CATEGORY_OPTIONS = ["Unit Link", "Non Unit Link"];

const emptyForm = {
  name: "",
  category: CATEGORY_OPTIONS[0],
  subCategory: "",
  materiTrainingManulife: null,
  materiTrainingMPA: null,
  tabelPremi: null,
  tabelPremiLinkUrl: "",
  resume: [],
  tabelMedical: [],
  fileKetsusUrl: "",
  revampDescription: "",
  revampLinkUrl: "",
  videoUrl: "",
};

/**
 * Mencocokkan Sub Kategori yang baru diketik dengan daftar Sub Kategori
 * yang sudah ada (dibandingkan tanpa peduli spasi di ujung & huruf
 * besar/kecil) — supaya tidak ada entri dobel yang cuma beda spasi/huruf
 * kapital, tapi Sub Kategori yang benar-benar baru tetap bisa ditambahkan
 * bebas.
 */
function normalizeSubCategory(value, existingList) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const match = existingList.find((sc) => sc.toLowerCase() === trimmed.toLowerCase());
  return match || trimmed;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  function refresh() {
    setProducts(store.getProducts());
  }

  useEffect(refresh, []);

  const existingSubCategories = useMemo(() => {
    const seen = new Map();
    products.forEach((p) => {
      const raw = (p.subCategory || "").trim();
      if (!raw) return;
      const key = raw.toLowerCase();
      if (!seen.has(key)) seen.set(key, raw);
    });
    return Array.from(seen.values()).sort();
  }, [products]);

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.category} ${p.subCategory || ""}`.toLowerCase().includes(q)
    );
  }, [products, search]);

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
  }

  function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!form.name.trim() || !form.category.trim()) {
      setError("Nama dan kategori produk wajib diisi.");
      return;
    }
    const payload = {
      ...form,
      subCategory: normalizeSubCategory(form.subCategory, existingSubCategories),
    };
    if (editingId) {
      store.updateProduct(editingId, payload);
    } else {
      store.addProduct(payload);
    }
    refresh();
    resetForm();
  }

  function handleEdit(product) {
    setForm({
      name: product.name,
      category: CATEGORY_OPTIONS.includes(product.category) ? product.category : CATEGORY_OPTIONS[0],
      subCategory: product.subCategory || "",
      materiTrainingManulife: product.materiTrainingManulife || null,
      materiTrainingMPA: product.materiTrainingMPA || null,
      tabelPremi: product.tabelPremi || null,
      tabelPremiLinkUrl: product.tabelPremiLinkUrl || "",
      resume: product.resume || [],
      tabelMedical: product.tabelMedical || [],
      fileKetsusUrl: product.fileKetsusUrl || "",
      revampDescription: product.revampDescription || "",
      revampLinkUrl: product.revampLinkUrl || "",
      videoUrl: product.videoUrl || "",
    });
    setEditingId(product.id);
    setError("");
    setTimeout(() => {
      document.getElementById("product-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  function handleDelete(id) {
    if (!confirm("Hapus produk ini dari katalog?")) return;
    store.deleteProduct(id);
    refresh();
    if (editingId === id) resetForm();
  }

  const editingProductHasUnknownCategory =
    editingId && !CATEGORY_OPTIONS.includes(products.find((p) => p.id === editingId)?.category);

  function countAttachments(p) {
    return [
      p.materiTrainingManulife,
      p.materiTrainingMPA,
      p.tabelPremi,
      p.tabelPremiLinkUrl,
      ...(p.resume || []),
      ...(p.tabelMedical || []),
    ].filter(Boolean).length;
  }

  return (
    <div>
      <h1 className="font-display font-semibold text-2xl sm:text-3xl text-ink mb-1">Kelola Produk</h1>
      <p className="text-sm text-ink/60 mb-8">
        Isi nama, kategori, sub kategori, lalu lengkapi Materi Training (Manulife Pusat & MPA), Tabel Premi,
        Resume (bisa lebih dari satu file), Tabel Medical, File Ketsus (link Google Drive), dan Video (link
        YouTube).
      </p>

      <form
        id="product-form"
        onSubmit={handleSubmit}
        className="bg-card border border-ink/10 rounded-lg shadow-stamp px-4 sm:px-6 py-5 sm:py-6 mb-10 perforated"
      >
        <h2 className="font-display text-lg text-ink mb-4">{editingId ? "Ubah Produk" : "Tambah Produk Baru"}</h2>

        {editingProductHasUnknownCategory && (
          <p className="text-xs text-brass bg-brass/10 rounded-md px-3 py-2 mb-5">
            Produk ini masih memakai kategori lama yang sudah tidak berlaku. Pilih salah satu dari 2 kategori di
            bawah, lalu simpan.
          </p>
        )}

        <div className="grid sm:grid-cols-2 gap-5 mb-6">
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Nama Produk</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">Kategori</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-md border border-ink/20 bg-paper px-3 py-2.5 text-sm focus:border-brass focus:outline-none"
            >
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">
              Sub Kategori <span className="font-normal text-ink/45">(opsional)</span>
            </label>
            <input
              value={form.subCategory}
              onChange={(e) => setForm({ ...form, subCategory: e.target.value })}
              placeholder="Contoh: Individu / Keluarga"
              list="sub-kategori-options"
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
            <datalist id="sub-kategori-options">
              {existingSubCategories.map((sc) => (
                <option key={sc} value={sc} />
              ))}
            </datalist>
            <p className="text-xs text-ink/45 mt-1">
              Ketik nama baru untuk sub kategori baru, atau pilih dari saran supaya tidak dobel.
            </p>
          </div>
        </div>

        <p className="text-xs font-semibold text-ink/50 uppercase tracking-wide mb-2">Materi Training</p>
        <div className="grid sm:grid-cols-2 gap-6 mb-6">
          <SingleFileInput
            label="Versi MPA"
            value={form.materiTrainingMPA}
            onChange={(v) => setForm({ ...form, materiTrainingMPA: v })}
          />
          <SingleFileInput
            label="Versi Manulife Pusat"
            value={form.materiTrainingManulife}
            onChange={(v) => setForm({ ...form, materiTrainingManulife: v })}
          />
        </div>

        <div className="mb-6">
          <SingleFileInput
            label="Tabel Premi"
            value={form.tabelPremi}
            onChange={(v) => setForm({ ...form, tabelPremi: v })}
          />
          <div className="mt-3">
            <label className="block text-xs font-semibold text-ink/60 mb-1.5">
              Atau Link Google Drive <span className="font-normal text-ink/45">(opsional, untuk file berukuran besar)</span>
            </label>
            <input
              value={form.tabelPremiLinkUrl}
              onChange={(e) => setForm({ ...form, tabelPremiLinkUrl: e.target.value })}
              placeholder="https://drive.google.com/..."
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
            <p className="text-xs text-ink/45 mt-1">
              Untuk file yang terlalu besar diunggah lewat tombol di atas — upload manual ke Google Drive Anda,
              atur akses "Siapa saja yang punya link" jadi bisa melihat, lalu tempel link-nya di sini. Kalau
              diisi, member akan diarahkan ke link ini alih-alih file yang diunggah lewat tombol di atas.
            </p>
          </div>
        </div>

        <div className="mb-6">
          <MultiFileInput
            label="Resume — bisa lebih dari satu file"
            value={form.resume}
            onChange={(v) => setForm({ ...form, resume: v })}
          />
        </div>

        <div className="mb-6">
          <MultiFileInput
            label="Tabel Medical — bisa lebih dari satu file"
            value={form.tabelMedical}
            onChange={(v) => setForm({ ...form, tabelMedical: v })}
          />
        </div>

        <p className="text-xs font-semibold text-ink/50 uppercase tracking-wide mb-2">Revamp</p>
        <div className="mb-6 border border-ink/15 rounded-md px-4 py-4 bg-paper-dark/20">
          <div className="mb-4">
            <label className="block text-sm font-semibold text-ink mb-1.5">Deskripsi Revamp</label>
            <textarea
              value={form.revampDescription}
              onChange={(e) => setForm({ ...form, revampDescription: e.target.value })}
              rows={4}
              placeholder="Jelaskan perubahan/pembaruan produk ini..."
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
            <p className="text-xs text-ink/45 mt-1">
              Link (http/https) di dalam teks ini otomatis jadi bisa diklik di halaman member.
            </p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">
              Google Drive Link <span className="font-normal text-ink/45">(opsional)</span>
            </label>
            <input
              value={form.revampLinkUrl}
              onChange={(e) => setForm({ ...form, revampLinkUrl: e.target.value })}
              placeholder="https://drive.google.com/..."
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-5 mb-6">
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">
              File Ketsus <span className="font-normal text-ink/45">(link Google Drive)</span>
            </label>
            <input
              value={form.fileKetsusUrl}
              onChange={(e) => setForm({ ...form, fileKetsusUrl: e.target.value })}
              placeholder="https://drive.google.com/..."
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
            <p className="text-xs text-ink/45 mt-1">
              Copy-paste link Google Drive — saat diklik member akan diarahkan ke link ini.
            </p>
          </div>
          <div>
            <label className="block text-sm font-semibold text-ink mb-1.5">
              Video <span className="font-normal text-ink/45">(link YouTube)</span>
            </label>
            <input
              value={form.videoUrl}
              onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=xxxxxxxx"
              className="w-full rounded-md border border-ink/20 bg-paper px-3.5 py-2.5 text-sm focus:border-brass focus:outline-none"
            />
            <p className="text-xs text-ink/45 mt-1">
              Boleh paste link YouTube apa saja (watch, youtu.be, shorts) — otomatis disesuaikan.
            </p>
          </div>
        </div>

        {error && <p className="text-sm text-rust mb-4">{error}</p>}

        <div className="flex gap-3">
          <button
            type="submit"
            className="bg-brass text-ink font-semibold text-sm px-5 py-2.5 rounded-md hover:bg-brass-light transition-colors"
          >
            {editingId ? "Simpan Perubahan" : "Tambah Produk"}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-sm font-semibold text-ink/60 hover:text-ink px-3">
              Batal
            </button>
          )}
        </div>
      </form>

      <div className="flex items-center justify-between gap-4 flex-wrap mb-3">
        <h2 className="font-display text-lg text-ink">Daftar Produk ({visibleProducts.length})</h2>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama produk, kategori, atau sub kategori..."
          className="w-full sm:w-72 rounded-md border border-ink/20 bg-paper px-3.5 py-2 text-sm focus:border-brass focus:outline-none"
        />
      </div>
      <div className="space-y-3">
        {visibleProducts.map((p) => (
          <div key={p.id} className="flex items-start justify-between gap-4 bg-card border border-ink/10 rounded-lg px-5 py-4 shadow-stamp">
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-wide text-brass mb-1">
                {p.category}
                {p.subCategory ? ` · ${p.subCategory}` : ""}
              </p>
              <p className="font-display text-lg text-ink mb-1">{p.name}</p>
              <p className="text-xs text-ink/45">
                {countAttachments(p)} dokumen terlampir
                {p.tabelPremiLinkUrl ? " · Tabel Premi (Link) ✓" : ""}
                {p.fileKetsusUrl ? " · File Ketsus ✓" : ""}
                {p.revampDescription || p.revampLinkUrl ? " · Revamp ✓" : ""}
                {p.videoUrl ? " · Video ✓" : ""}
              </p>
            </div>
            <div className="flex gap-3 shrink-0 pt-1">
              <button onClick={() => handleEdit(p)} className="text-xs font-semibold text-ink/60 hover:text-brass">
                Ubah
              </button>
              <button onClick={() => handleDelete(p.id)} className="text-xs font-semibold text-rust/70 hover:text-rust">
                Hapus
              </button>
            </div>
          </div>
        ))}
        {visibleProducts.length === 0 && (
          <div className="bg-card border border-dashed border-ink/20 rounded-lg px-5 py-8 text-center text-sm text-ink/50">
            {products.length === 0 ? "Belum ada produk." : "Tidak ada produk yang cocok dengan pencarian."}
          </div>
        )}
      </div>
    </div>
  );
}
