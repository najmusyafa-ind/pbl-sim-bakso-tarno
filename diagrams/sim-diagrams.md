---
title: Diagram SIM Bakso Pak Tarno
status: active
updated: 2026-12-24
tags: [bakso-pak-tarno, pbl-sim, diagrams, flowchart, dfd, erd]
---

# Diagram Sistem Informasi Manajemen - Bakso Pak Tarno

Dokumen ini memuat rancangan diagram SIM sesuai format Bab 3 LKM (Flowchart, DFD Level 0, DFD Level 1, dan ERD). Versi gambar resolusi tinggi (PNG) tersedia di folder yang sama untuk langsung dimasukkan ke laporan tertulis dan slide presentasi.

## 1. Flowchart Proses Bisnis & Pengambilan Keputusan
File gambar: `flowchart-proses-bisnis.png`

```mermaid
flowchart TD
    A(["Mulai Operasional Harian"]) --> B["Input / Perbarui Master Menu\n(Halaman Produk)"]
    B --> C{"Ada Transaksi\nBerjalan?"}
    C -- "Penjualan Pelanggan" --> D["Catat Pemasukkan:\nTanggal, Produk, Jumlah Terjual"]
    D --> E["Sistem Hitung Otomatis\nTotal = Jumlah x Harga Satuan"]
    E --> F[("Simpan ke Data\nPemasukkan")]
    C -- "Belanja Bahan / Biaya" --> G["Catat Pengeluaran:\nTanggal, Kategori, Keterangan, Nominal"]
    G --> H[("Simpan ke Data\nPengeluaran")]
    F --> I["Agregasi Dashboard &\nCek Histori Transaksi"]
    H --> I
    I --> J["Tampilkan Total Pemasukkan,\nPengeluaran, Selisih Laba & Grafik"]
    J --> K{"Rasio Biaya > 65%\natau Laba Menurun?"}
    K -- "Ya" --> L["Keputusan Manajemen:\nEvaluasi Belanja Bahan Baku\n& Kontrol Porsi Biaya"]
    K -- "Tidak" --> M["Keputusan Manajemen:\nPrioritaskan Stok Menu Terlaris\n& Pertahankan Margin"]
    L --> N["Export Excel (.xlsx) / Cetak Rekap\nuntuk Arsip Pemilik"]
    M --> N
    N --> O(["Selesai"])
```

## 2. DFD Level 0 (Context Diagram)
File gambar: `dfd-level-0.png`

```mermaid
flowchart LR
    PEL["Pelanggan\n(Pembeli Bakso)"]
    PEM["Pemilik / Kasir\nBakso Pak Tarno"]
    SUP["Pemasok Bahan Baku\n(Pasar / Supplier)"]
    SYS(("0\nSistem Informasi Manajemen\nKeuangan & Penjualan\nBakso Pak Tarno"))

    PEL -- "Pesanan menu & pembayaran" --> SYS
    SYS -- "Total tagihan & ringkasan penjualan" --> PEL

    PEM -- "Data produk, input pemasukkan,\ninput pengeluaran, filter histori" --> SYS
    SYS -- "Dashboard laba/selisih, grafik,\nhistori transaksi, rekap Excel (.xlsx)" --> PEM

    SUP -- "Nota pembelian daging,\nbumbu, gas, operasional" --> SYS
    SYS -- "Rekap histori pengeluaran\nper kategori" --> SUP
```

## 3. DFD Level 1 (Dekomposisi Proses)
File gambar: `dfd-level-1.png`

```mermaid
flowchart TB
    PEM["Pemilik / Kasir\nBakso Pak Tarno"]

    P1(("1.0\nKelola Master\nProduk"))
    P2(("2.0\nCatat Transaksi\nPemasukkan"))
    P3(("3.0\nCatat Transaksi\nPengeluaran"))
    P4(("4.0\nCek Histori &\nExport Rekap"))
    P5(("5.0\nDashboard &\nAnalisis Keputusan"))

    D1[("D1 | Master Produk")]
    D2[("D2 | Data Pemasukkan")]
    D3[("D3 | Data Pengeluaran")]

    PEM -- "Input/edit menu & harga" --> P1
    P1 -- "Simpan data produk" --> D1

    PEM -- "Input tgl, produk, jumlah" --> P2
    D1 -- "Ambil harga satuan" --> P2
    P2 -- "Simpan total pemasukkan" --> D2

    PEM -- "Input tgl, kategori, nominal" --> P3
    P3 -- "Simpan data pengeluaran" --> D3

    D2 -- "Histori pemasukkan" --> P4
    D3 -- "Histori pengeluaran" --> P4
    P4 -- "Tabel filter, cetak & Excel (.xlsx)" --> PEM

    D2 -- "Agregasi omzet & top menu" --> P5
    D3 -- "Agregasi biaya & kategori" --> P5
    P5 -- "Laba/selisih, grafik & indikator" --> PEM
```

## 4. Entity Relationship Diagram (ERD)
File gambar: `erd-sim-bakso-tarno.png`

```mermaid
erDiagram
    PRODUK ||--o{ TRANSAKSI_PEMASUKKAN : "tercatat_dalam"

    PRODUK {
        string id_produk PK
        string nama_produk
        string kategori
        integer harga_satuan
        boolean status_tersedia
        datetime created_at
    }

    TRANSAKSI_PEMASUKKAN {
        string id_pemasukkan PK
        string id_produk FK
        date tanggal_transaksi
        string nama_produk_snapshot
        integer jumlah_terjual
        integer harga_satuan_snapshot
        integer total_pemasukkan
        string catatan
        datetime created_at
    }

    TRANSAKSI_PENGELUARAN {
        string id_pengeluaran PK
        date tanggal_pengeluaran
        string kategori_biaya
        string keterangan
        integer nominal_pengeluaran
        datetime created_at
    }
```

Catatan desain ERD:
- `TRANSAKSI_PEMASUKKAN` menyimpan relasi opsional (`FK id_produk`) ke `PRODUK` sekaligus menyimpan snapshot `nama_produk_snapshot` dan `harga_satuan_snapshot` agar perubahan harga menu di masa depan tidak mengubah nilai historis laporan keuangan.
- `TRANSAKSI_PENGELUARAN` berdiri sebagai entitas transaksi biaya operasional yang diagregasikan bersama `TRANSAKSI_PEMASUKKAN` pada modul Dashboard untuk menghitung keuntungan/selisih (`Total Pemasukkan - Total Pengeluaran`).
