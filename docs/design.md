---
title: Design System
status: active
updated: 2026-12-24
tags: [bakso-pak-tarno, pbl-sim, design]
---

# Design System - Bakso Pak Tarno (Editorial Burgundy & Porcelain)

## 1. Arah Visual & Prinsip Anti-Slop
- **Referensi Kebersihan:** Komposisi lapang berlatar putih bersih ala `suasanadeveloper.com`, memisahkan permukaan **Persuade** (`#beranda` landing page pembuka untuk Pak Tarno) dan **Operate** (5 halaman aplikasi SIM keuangan) dalam satu bahasa visual yang menyatu.
- **Aturan Anti-Slop Wajib:**
  - Nol badge pil/kicker bertitik berkedip di atas heading.
  - Nol kartu metrik palsu/sparkline dekoratif di area hero; area hero menampilkan ilustrasi editorial berlatar putih murni tanpa kotak pembatas.
  - Nol gradien latar keruh atau bayangan drop-shadow tebal pada setiap kartu; hierarki dibangun oleh ruang kosong (whitespace), tipografi serif/sans kontras, dan garis tipis struktural (`1px`).
  - Nol raw hex tersebar di stylesheet; seluruh warna, spasi (grid 4/8px), radius, dan kurva gerak berasal dari CSS Custom Properties pada `:root`.

## 2. Color Tokens (Royal Burgundy, Soft Rose Pink & Pure White)
| Token | Nilai | Kontras / Peran |
| :--- | :--- | :--- |
| `--color-bg` | `#FFFFFF` | Latar putih bersih utama (75%+ kanvas) |
| `--color-bg-subtle` | `#FCF7F9` | Pita seksi sekunder dan latar navigasi samping |
| `--color-surface` | `#FFFFFF` | Permukaan panel kerja, formulir, dan tabel |
| `--color-surface-tint` | `#F8EFF2` | Permukaan hover halus dan latar tabel header |
| `--color-ink` | `#171214` | Teks utama dan nominal rupiah (kontras > 18:1 di putih) |
| `--color-muted` | `#5E5055` | Teks sekunder dan caption tabel (kontras > 7.4:1 di putih) |
| `--color-border` | `#EDE0E4` | Garis pemisah tipis struktural |
| `--color-border-strong` | `#D7C2C9` | Border input dan tombol sekunder |
| `--color-primary` | `#6D1229` | Royal Burgundy untuk CTA primer, fokus, dan aksen aktif (kontras 11.4:1) |
| `--color-primary-hover` | `#530C1E` | State hover tombol primer |
| `--color-primary-active` | `#3D0715` | State active/tekan tombol primer |
| `--color-rose-soft` | `#F6DFE6` | Sorotan lembut pink untuk aksen editorial dan pilihan aktif |
| `--color-rose-accent` | `#D1567B` | Aksen pink halus untuk garis dekoratif terukur dan grafik sekunder |
| `--color-income` | `#157A4B` | Indikator pemasukkan dan laba bersih positif |
| `--color-income-soft` | `#EDF9F2` | Latar status pemasukkan/untung |
| `--color-expense` | `#B83B24` | Indikator pengeluaran dan peringatan biaya tinggi |
| `--color-expense-soft` | `#FDF2EF` | Latar status pengeluaran |

## 3. Tipografi
- **Display Editorial (Heading Landing Page):** `'Source Serif 4', Georgia, serif` (tegas, tajam, tracking `-0.025em`, `text-wrap: balance`).
- **UI & Data Operasional:** `'Manrope', 'Segoe UI', system-ui, -apple-system, sans-serif` dengan `font-variant-numeric: tabular-nums` wajib pada seluruh nominal Rupiah, tabel, dan angka grafik.

## 4. Motion Grammar & Aksesibilitas
- `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)` untuk transisi masuk hero, perpindahan halaman, dan pertumbuhan batang grafik SVG.
- `--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1)` untuk umpan balik tombol, kapsul tab geser, dan respons tekan.
- Hanya menganimasikan properti compositor (`transform`, `opacity`) dan warna/border eksplisit; `transition: all` dilarang.
- Seluruh animasi menghormati `@media (prefers-reduced-motion: reduce)` dan setiap elemen interaktif wajib memiliki state `:hover`, `:active`, `:focus-visible`, dan `:disabled`.
