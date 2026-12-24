---
title: Architecture
status: active
updated: 2026-12-24
tags: [bakso-pak-tarno, pbl-sim, architecture]
---

# Arsitektur Sistem Informasi Manajemen Bakso Pak Tarno

## 1. Tujuan & Konteks Proyek
Proyek ini merupakan implementasi PBL Mata Kuliah Sistem Informasi Manajemen (Kode A01303, Prodi S1 Manajemen, Universitas Perwira Purbalingga) dengan objek studi kasus nyata **UMKM Bakso Pak Tarno** di Babakan, Purbalingga.

Fokus sistem: **pencatatan kasir dan keuangan internal UMKM** secara mandiri oleh pemilik usaha tanpa integrasi e-commerce eksternal, sehingga data pemasukkan, pengeluaran, dan selisih keuntungan dapat langsung digunakan untuk pengambilan keputusan manajerial.

## 2. Tech Stack (Pinned)
- **Frontend:** HTML5, CSS3 (Custom Properties), Vanilla JavaScript (ES6+, zero build step, zero runtime npm dependencies)
- **Visualisasi Grafik:** Pure SVG chart engine lokal (`web/js/charts.js`) agar tetap berjalan 100% offline saat dibuka dari file ZIP tanpa koneksi internet
- **Penyimpanan Data & Laporan:** Browser `localStorage` (key: `bpt_sim_state_v1`) dengan backup/restore file JSON, cetak rekap, generator Excel asli `.xlsx` 3 sheet murni (`web/js/excel.js` tanpa CDN), serta ekspor CSV (`sep=;`)
- **Hosting & Distribusi:** Static deployment ke **Vercel** (`vercel.json` -> `outputDirectory: "web"`), **GitHub**, dan paket **ZIP** mandiri

## 3. Struktur Folder
```text
pbl-sim-bakso-tarno/
├── AGENTS.md
├── README.md
├── vercel.json
├── docs/
│   ├── architecture.md
│   ├── rules.md
│   ├── schema.md
│   └── design.md
├── web/
│   ├── index.html
│   ├── css/
│   │   └── styles.css
│   ├── js/
│   │   ├── storage.js
│   │   ├── excel.js
│   │   ├── charts.js
│   │   └── app.js
│   └── assets/
│       ├── logo-mangkok-ayam.png
│       └── hero-bakso-tarno.png
├── diagrams/
│   ├── sim-diagrams.md
│   ├── flowchart-proses-bisnis.png
│   ├── dfd-level-0.png
│   ├── dfd-level-1.png
│   └── erd-sim-bakso-tarno.png
├── laporan/
└── presentasi/
```

## 4. Alur Data (Landing Page + 5 Halaman SPA Hash Routing)
0. **Beranda / Landing Page (`#beranda`):** Halaman pembuka berlatar putih bersih dalam palet Royal Burgundy, Soft Rose Pink, dan Pure White dengan ilustrasi editorial khusus, alur 3 langkah interaktif yang membaca status data aktual perangkat, dan pintu masuk langsung ke sistem kasir.
1. **Dashboard (`#dashboard`):** Membaca agregasi `incomes` dan `expenses` sesuai filter periode, menghitung total pemasukkan, total pengeluaran, selisih/keuntungan, margin laba, merender 2 grafik SVG, menampilkan 5 transaksi terbaru, dan menghasilkan indikator keputusan manajerial otomatis.
2. **Produk (`#produk`):** CRUD master menu Bakso Pak Tarno (`products`).
3. **Pemasukkan (`#pemasukkan`):** Input transaksi penjualan berbasis master produk, menghitung total otomatis (`quantity * unitPrice`), menyimpan snapshot nama produk dan harga satuan ke `incomes`.
4. **Pengeluaran (`#pengeluaran`):** Input biaya bahan baku dan operasional harian ke `expenses`.
5. **Cek Transaksi (`#transaksi`):** Filter pencarian dan rentang tanggal untuk histori pemasukkan (`tanggal`, `nama produk`, `jumlah terjual`, `harga satuan`, `total pemasukkan`), data pengeluaran, dan arus kas gabungan, dilengkapi cetak rekap dan ekspor Excel 3 sheet (`.xlsx`) dengan rumus aktif.

## 5. Keputusan Arsitektur (ADR)
- **ADR-001 (Zero Build Step Vanilla JS):** Dipilih agar aplikasi langsung dapat di-deploy ke Vercel sekaligus dibuka langsung dari file ZIP oleh dosen maupun anggota S1 Manajemen tanpa instalasi Node.js.
- **ADR-002 (Default State Kosong / Mandiri):** Kondisi awal aplikasi sengaja bersih (Rp 0, 0 produk, 0 transaksi) agar Pak Tarno dapat langsung mengisi data usahanya sendiri saat demo lapangan. Tombol opsional muat data contoh tetap disediakan secara terpisah untuk keperluan uji coba cepat.
- **ADR-003 (Offline-First SVG Charts):** Tidak bergantung pada CDN grafik eksternal agar presentasi di kelas maupun pembukaan file lokal tetap stabil tanpa kendala internet.
- **ADR-004 (Native OOXML `.xlsx` Tanpa CDN):** Menggunakan generator ZIP/OOXML murni (`web/js/excel.js`) agar laporan Excel tetap bekerja offline dari file ZIP, bebas masalah pemisah koma vs titik koma di Excel Windows Indonesia, dan memuat rumus `=SUM` serta selisih laba aktif dalam 3 sheet terpisah.
