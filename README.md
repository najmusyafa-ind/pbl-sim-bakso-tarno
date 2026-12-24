# Bakso Pak Tarno - Sistem Informasi Manajemen UMKM

Aplikasi web ringan pencatatan kasir, produk, pemasukkan, pengeluaran, dan ringkasan keuntungan untuk **UMKM Bakso Pak Tarno** (Babakan, Purbalingga).

Disusun sebagai proyek **Project Based Learning (PBL)** Mata Kuliah Sistem Informasi Manajemen (A01303), Prodi S1 Manajemen, Fakultas Ekonomi dan Bisnis, Universitas Perwira Purbalingga.

## Fitur Utama (Landing Page + 5 Halaman SIM)
0. **Beranda (`#beranda`):** Landing page pembuka berlatar putih bersih dalam palet Royal Burgundy, Soft Rose Pink, dan Pure White dengan ilustrasi editorial khusus dan panduan 3 langkah interaktif untuk Pak Tarno.
1. **Dashboard (`#dashboard`):** Total pemasukkan, total pengeluaran, keuntungan/selisih, margin laba, grafik pemasukkan vs pengeluaran, grafik produk terlaris, ringkasan transaksi terbaru, dan indikator keputusan manajemen.
2. **Produk:** Kelola daftar menu Bakso Pak Tarno (nama produk, kategori, harga satuan, status tersedia/habis).
3. **Pemasukkan:** Input penjualan harian dengan kalkulasi total otomatis (`jumlah terjual x harga satuan`).
4. **Pengeluaran:** Input pengeluaran bahan baku dan operasional warung.
5. **Cek Transaksi:** Histori transaksi pemasukkan (`Tanggal Transaksi`, `Nama Produk`, `Jumlah Produk Terjual`, `Harga Satuan`, `Total Pemasukkan`), data pengeluaran, arus kas gabungan, filter tanggal/pencarian, cetak rekap, dan export Excel 3 sheet (`.xlsx`) dengan rumus aktif.

## Penyimpanan Data & Demo Mandiri
Saat pertama kali dibuka, seluruh data berada pada kondisi kosong (`Rp 0`) agar Pak Tarno dapat langsung menginput menu dan transaksi secara mandiri. Data tersimpan otomatis di `localStorage` perangkat yang dipakai (tetap ada saat browser ditutup). Untuk memindahkan data dari HP Pak Tarno ke laptop presentasi, gunakan **Kelola Data -> Unduh Backup JSON**, lalu muat file tersebut melalui **Pulihkan dari Backup JSON** di perangkat tujuan. Tersedia juga **Export Excel (.xlsx)**, **Unduh CSV**, dan tombol **Muat Data Contoh** opsional.

## Cara Menjalankan
- **Langsung dari ZIP (tanpa install apa pun):** Ekstrak folder, lalu klik ganda `web/index.html` di browser (Chrome, Edge, Safari, atau Firefox).
- **Deploy ke Vercel (via GitHub):** Push repository ini ke GitHub lalu impor di [vercel.com](https://vercel.com). File `vercel.json` di root otomatis mengarahkan deployment ke folder `web/`.
- **Deploy ke Vercel (drag & drop / CLI):** Unggah langsung isi folder `web/`.

## Struktur Folder
- `web/` - Aplikasi web siap jalan (HTML, CSS, Vanilla JS murni, offline-ready)
- `docs/` - Dokumentasi arsitektur, aturan, skema data, dan design system (kompatibel dibuka di Obsidian)
- `diagrams/` - Diagram SIM (Flowchart, DFD Level 0, DFD Level 1, ERD)
- `laporan/` - Makalah laporan PBL SIM
- `presentasi/` - Media presentasi PPT
