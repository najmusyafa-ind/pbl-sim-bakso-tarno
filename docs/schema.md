---
title: Data Schema
status: active
updated: 2026-12-24
tags: [bakso-pak-tarno, pbl-sim, schema]
---

# Skema Data & Validasi (`localStorage`)

Seluruh data disimpan dalam satu objek JSON terstruktur di `localStorage` dengan key `bpt_sim_state_v1`. Struktur ini juga menjadi acuan langsung untuk ERD pada diagram SIM dan laporan.

## 1. Root State
```json
{
  "version": 1,
  "products": [],
  "incomes": [],
  "expenses": []
}
```

## 2. Entitas `products` (Master Produk)
| Field | Tipe | Wajib | Aturan Validasi |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Ya | ID unik (`PRD-...`) |
| `name` | `string` | Ya | Trim non-kosong, maks 80 karakter |
| `category` | `string` | Ya | `Bakso` \| `Mie & Pendamping` \| `Minuman` \| `Lainnya` |
| `price` | `number` | Ya | Bilangan bulat/positif `> 0` (Rupiah) |
| `active` | `boolean` | Ya | `true` (Tersedia) atau `false` (Habis) |
| `createdAt` | `string` | Ya | ISO 8601 timestamp |

## 3. Entitas `incomes` (Transaksi Pemasukkan / Penjualan)
| Field | Tipe | Wajib | Aturan Validasi |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Ya | ID unik (`INC-...`) |
| `date` | `string` | Ya | Format `YYYY-MM-DD` |
| `productId` | `string \| null` | Tidak | Referensi ke `products.id` saat transaksi dicatat |
| `productName` | `string` | Ya | Snapshot nama produk saat transaksi (immutabilitas histori) |
| `quantity` | `number` | Ya | Integer `>= 1` |
| `unitPrice` | `number` | Ya | Snapshot harga satuan `> 0` (Rupiah) |
| `total` | `number` | Ya | Hasil komputasi `quantity * unitPrice` |
| `note` | `string` | Tidak | Maks 140 karakter |
| `createdAt` | `string` | Ya | ISO 8601 timestamp |

## 4. Entitas `expenses` (Transaksi Pengeluaran)
| Field | Tipe | Wajib | Aturan Validasi |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Ya | ID unik (`EXP-...`) |
| `date` | `string` | Ya | Format `YYYY-MM-DD` |
| `category` | `string` | Ya | `Bahan Baku Daging` \| `Tepung & Mie` \| `Bumbu & Sayur` \| `Gas & Listrik` \| `Kemasan & Peralatan` \| `Operasional Lainnya` |
| `description` | `string` | Ya | Trim non-kosong, maks 140 karakter |
| `amount` | `number` | Ya | Positif `> 0` (Rupiah) |
| `createdAt` | `string` | Ya | ISO 8601 timestamp |

## 5. Rumus Pengambilan Keputusan Manajerial
- `totalPemasukkan = sum(incomes.total)`
- `totalPengeluaran = sum(expenses.amount)`
- `keuntunganSelisih = totalPemasukkan - totalPengeluaran`
- `marginPersen = totalPemasukkan > 0 ? (keuntunganSelisih / totalPemasukkan) * 100 : 0`
- `rasioBiayaPersen = totalPemasukkan > 0 ? (totalPengeluaran / totalPemasukkan) * 100 : 0`
