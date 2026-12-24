# Bakso Pak Tarno - Product Truth

## Product
Aplikasi web Sistem Informasi Manajemen (SIM) pencatatan penjualan, master menu, pengeluaran, dan analisis keuntungan bersih untuk **UMKM Bakso Pak Tarno** di Babakan, Purbalingga.

## Audience & Real Scene
- **Pengguna Utama:** Pak Tarno (pemilik warung bakso, non-teknis, mengoperasikan dari HP atau laptop di ruang warung terang saat operasional dan tutup warung).
- **Pengguna Sekunder:** Kelompok PBL S1 Manajemen UNPERBA (Indi Yuanita dkk.) dan dosen pengampu saat presentasi kelas di proyektor terang.

## Core Mechanism
1. **Landing Page Pembuka (`#beranda`):** Menyambut Pak Tarno dan audiens dengan penjelasan bersih, alur kerja 3 langkah interaktif, dan tombol langsung masuk ke aplikasi kasir.
2. **Aplikasi SIM 5 Halaman:**
   - **Dashboard (`#dashboard`):** Total pemasukkan, total pengeluaran, keuntungan/selisih, grafik arus kas harian, grafik penjualan per produk, ringkasan transaksi terbaru, dan catatan keputusan manajerial.
   - **Produk (`#produk`):** Kelola master menu dan harga satuan.
   - **Pemasukkan (`#pemasukkan`):** Input penjualan harian dengan hitung otomatis (`jumlah x harga satuan`).
   - **Pengeluaran (`#pengeluaran`):** Input belanja bahan baku dan biaya operasional.
   - **Cek Transaksi (`#transaksi`):** Histori pemasukkan (`Tanggal Transaksi`, `Nama Produk`, `Jumlah Produk Terjual`, `Harga Satuan`, `Total Pemasukkan`), data pengeluaran, arus kas gabungan, filter tanggal/pencarian, cetak rekap, dan export Excel 3 sheet (`.xlsx`) serta CSV.

## Non-Negotiable Constraints
- Kondisi awal selalu bersih (`Rp 0`, 0 produk, 0 transaksi) agar Pak Tarno dapat langsung mengisi data mandiri saat demo; mode data contoh hanya aktif bila diminta lewat tombol khusus.
- Tanpa modul e-commerce; fokus murni pada pencatatan internal kasir dan keuangan.
- HTML, CSS, dan Vanilla JavaScript murni tanpa build step (langsung jalan saat klik ganda `index.html` dari file ZIP sekaligus siap deploy ke Vercel).
- Logo resmi menggunakan aset Mangkok Ayam Jago (`web/assets/logo-mangkok-ayam.png`).
- Referensi rasa kebersihan dan kelegaan visual: `suasanadeveloper.com` dengan palet terarah Royal Burgundy, Soft Rose Pink, dan Pure White.
