# Bakso Pak Tarno - SIM Keuangan & Penjualan UMKM

Aplikasi web ringan Sistem Informasi Manajemen (SIM) untuk **UMKM Bakso Pak Tarno** (Babakan, Purbalingga) sebagai luaran tugas Project Based Learning (PBL) Mata Kuliah Sistem Informasi Manajemen (A01303) Prodi S1 Manajemen, Universitas Perwira Purbalingga (Kelompok Indi Yuanita dkk.).

## Commands
- Jalankan lokal tanpa server: buka langsung `web/index.html` di browser modern.
- Jalankan lokal via server statis (untuk testing): `python -m http.server 8080 --directory web`
- Deploy Vercel: hubungkan repo GitHub ke Vercel (root `vercel.json` sudah mengarahkan `outputDirectory` ke `web`) atau upload langsung isi folder `web/`.

## Project Foundation (WAJIB DIBACA SEBELUM CODING)
Baca dokumen berikut sebelum mengubah arsitektur, struktur data, atau antarmuka:
- [docs/architecture.md](./docs/architecture.md) - Tech stack, struktur folder, alur data, keputusan arsitektur
- [docs/rules.md](./docs/rules.md) - Konvensi kode, aturan domain UMKM, standar keamanan & laporan akademik
- [docs/schema.md](./docs/schema.md) - Struktur skema data `localStorage`, snapshot transaksi, validasi
- [docs/design.md](./docs/design.md) - Design tokens Editorial Burgundy, Soft Rose Pink & Pure White, tipografi, motion, dan UX

## Deliverables di Repo
- `web/` - Aplikasi web statis Landing Page (`#beranda`) + 5 halaman SIM + Export Excel `.xlsx` 3 sheet (HTML/CSS/JS murni, zero build step)
- `diagrams/` - Diagram SIM (Flowchart, DFD Level 0, DFD Level 1, ERD) dalam Mermaid & PNG
- `laporan/` - Makalah laporan tertulis 6 bab LKM (`SIM_kelompok X`)
- `presentasi/` - Media presentasi PPT (`SIM_kelompok X`)

## Maintenance Rule
Setiap perubahan fitur, struktur data `localStorage`, atau desain antarmuka wajib memperbarui file terkait di `docs/`.
