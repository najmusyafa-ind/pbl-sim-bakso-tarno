---
title: Rules & Conventions
status: active
updated: 2026-12-24
tags: [bakso-pak-tarno, pbl-sim, rules]
---

# Aturan Domain, Kode, dan Luaran Akademik

## 1. Aturan Domain UMKM Bakso Pak Tarno
- Nama resmi aplikasi: **Bakso Pak Tarno** (Babakan, Purbalingga).
- Identitas visual: **Logo Mangkok Ayam Jago**.
- Ruang lingkup murni **pencatatan internal kasir dan keuangan** (tanpa modul e-commerce).
- Kondisi awal saat pertama dibuka wajib **kosong** agar Pak Tarno dapat langsung menginput menu, pemasukkan, dan pengeluaran secara mandiri saat demo.
- Perubahan harga atau penghapusan produk di Halaman Produk **dilarang** mengubah nominal atau nama produk pada histori transaksi pemasukkan yang sudah tercatat sebelumnya.

## 2. Aturan Kode & Keamanan Frontend
- Gunakan Vanilla JS modular (`storage.js`, `excel.js`, `charts.js`, `app.js`) tanpa framework build.
- Wajib cegah XSS dan CSV/Excel formula injection: seluruh input pengguna yang dirender ke DOM melalui `escapeHtml()` atau `textContent`, dan teks pengguna di ekspor `.xlsx` yang diawali `=`, `+`, `-`, atau `@` dinetralkan.
- Wajib validasi numerik di sisi klien: harga satuan > 0, jumlah terjual bilangan bulat >= 1, nominal pengeluaran > 0, tanggal format ISO `YYYY-MM-DD`.
- Semua operasi `localStorage` wajib dibungkus `try/catch` agar aman saat mode private atau kuota penyimpanan penuh.
- Semua penghapusan data masal (`Kosongkan Semua Data`) wajib melewati konfirmasi eksplisit.
- Hindari penggunaan emoji sebagai ikon UI; gunakan ikon SVG stroke konsisten.

## 3. Referensi Wajib LKM SIM (UNPERBA)
Semua materi di `laporan/` dan `presentasi/` merujuk pada 5 referensi resmi LKM:
1. Jogiyanto. (2018). *Sistem Informasi Manajemen*. Jakarta: Penerbit Universitas Terbuka.
2. Nafiudin. (2019). *Sistem Informasi Manajemen*. Surabaya: Penerbit Qiara Media.
3. Munawir. (2018). *Sistem Informasi Manajemen: Buku Referensi*. Jakarta: Kita Publisher.
4. Sudiro, A., Rahadian, P., & Prima, N. (2011). *Sistem Informasi Manajemen*. Malang: UB Press.
5. Djahir, Y., & Pratita, D. (2015). *Bahan Ajar Sistem Informasi Manajemen*. Yogyakarta: Deepublish Publisher.

## 4. Konvensi Penamaan File Luaran (sinerba.unperba.ac.id)
- Laporan tertulis: `SIM_kelompok X.docx` / `SIM_kelompok X.pdf` (ganti `X` dengan nomor kelompok).
- Media presentasi: `SIM_kelompok X.pptx`.
- Struktur wajib 6 bab laporan:
  1. Pendahuluan & profil objek studi kasus
  2. Analisis kebutuhan informasi
  3. Desain sistem informasi (flowchart, DFD, ERD)
  4. Komponen TI dan software pendukung
  5. Simulasi penerapan & dampaknya bagi manajemen
  6. Kesimpulan & rekomendasi pengembangan
