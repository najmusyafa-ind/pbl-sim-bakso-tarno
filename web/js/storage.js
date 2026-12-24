(function () {
  "use strict";

  const STORAGE_KEY = "bpt_sim_state_v1";

  const PRODUCT_CATEGORIES = [
    "Bakso",
    "Mie & Pendamping",
    "Minuman",
    "Lainnya"
  ];

  const EXPENSE_CATEGORIES = [
    "Bahan Baku Daging",
    "Tepung & Mie",
    "Bumbu & Sayur",
    "Gas & Listrik",
    "Kemasan & Peralatan",
    "Operasional Lainnya"
  ];

  function createEmptyState() {
    return {
      version: 1,
      products: [],
      incomes: [],
      expenses: []
    };
  }

  function todayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function offsetDateIso(daysAgo) {
    const dt = new Date();
    dt.setDate(dt.getDate() - daysAgo);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function isValidIsoDate(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  }

  function generateId(prefix) {
    const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  const rupiahFormatter = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0
  });

  const fullDateFormatter = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });

  const shortDateFormatter = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short"
  });

  function formatRupiah(amount) {
    const num = Number(amount) || 0;
    const abs = Math.abs(Math.round(num));
    const formatted = rupiahFormatter.format(abs);
    return num < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
  }

  function formatShortRupiah(amount) {
    const num = Number(amount) || 0;
    const abs = Math.abs(num);
    const sign = num < 0 ? "-" : "";
    if (abs >= 1000000) {
      const val = (abs / 1000000).toFixed(abs % 1000000 === 0 ? 0 : 1).replace(".", ",");
      return `${sign}${val} jt`;
    }
    if (abs >= 1000) {
      const val = Math.round(abs / 1000);
      return `${sign}${val} rb`;
    }
    return `${sign}${Math.round(abs)}`;
  }

  function formatDateId(iso) {
    if (!isValidIsoDate(iso)) return "-";
    const parts = iso.split("-");
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return fullDateFormatter.format(dt);
  }

  function formatShortDateId(iso) {
    if (!isValidIsoDate(iso)) return "-";
    const parts = iso.split("-");
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return shortDateFormatter.format(dt);
  }

  function sanitizeState(raw) {
    const base = createEmptyState();
    if (!raw || typeof raw !== "object") return base;

    if (Array.isArray(raw.products)) {
      base.products = raw.products
        .filter((p) => p && typeof p.name === "string" && p.name.trim() && Number(p.price) > 0)
        .map((p) => ({
          id: typeof p.id === "string" && p.id ? p.id : generateId("PRD"),
          name: p.name.trim().slice(0, 80),
          category: PRODUCT_CATEGORIES.includes(p.category) ? p.category : "Bakso",
          price: Math.round(Number(p.price)),
          active: p.active !== false,
          createdAt: typeof p.createdAt === "string" ? p.createdAt : new Date().toISOString()
        }));
    }

    if (Array.isArray(raw.incomes)) {
      base.incomes = raw.incomes
        .filter(
          (i) =>
            i &&
            isValidIsoDate(i.date) &&
            typeof i.productName === "string" &&
            i.productName.trim() &&
            Number(i.quantity) >= 1 &&
            Number(i.unitPrice) > 0
        )
        .map((i) => {
          const qty = Math.max(1, Math.round(Number(i.quantity)));
          const unitPrice = Math.round(Number(i.unitPrice));
          return {
            id: typeof i.id === "string" && i.id ? i.id : generateId("INC"),
            date: i.date,
            productId: typeof i.productId === "string" ? i.productId : null,
            productName: i.productName.trim().slice(0, 80),
            quantity: qty,
            unitPrice: unitPrice,
            total: qty * unitPrice,
            note: typeof i.note === "string" ? i.note.trim().slice(0, 140) : "",
            createdAt: typeof i.createdAt === "string" ? i.createdAt : new Date().toISOString()
          };
        });
    }

    if (Array.isArray(raw.expenses)) {
      base.expenses = raw.expenses
        .filter(
          (e) =>
            e &&
            isValidIsoDate(e.date) &&
            typeof e.description === "string" &&
            e.description.trim() &&
            Number(e.amount) > 0
        )
        .map((e) => ({
          id: typeof e.id === "string" && e.id ? e.id : generateId("EXP"),
          date: e.date,
          category: EXPENSE_CATEGORIES.includes(e.category) ? e.category : "Operasional Lainnya",
          description: e.description.trim().slice(0, 140),
          amount: Math.round(Number(e.amount)),
          createdAt: typeof e.createdAt === "string" ? e.createdAt : new Date().toISOString()
        }));
    }

    return base;
  }

  function loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createEmptyState();
      return sanitizeState(JSON.parse(raw));
    } catch (err) {
      return createEmptyState();
    }
  }

  function saveState(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: "Gagal menyimpan data ke browser. Periksa izin penyimpanan perangkat."
      };
    }
  }

  function addProduct(state, input) {
    const name = String(input.name || "").trim();
    const price = Math.round(Number(input.price));
    const category = PRODUCT_CATEGORIES.includes(input.category) ? input.category : "Bakso";
    const active = input.active !== false;

    if (!name) return { ok: false, error: "Nama produk wajib diisi." };
    if (name.length > 80) return { ok: false, error: "Nama produk maksimal 80 karakter." };
    if (!Number.isFinite(price) || price <= 0) {
      return { ok: false, error: "Harga satuan harus lebih besar dari Rp 0." };
    }

    const duplicate = state.products.find(
      (p) => p.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `Produk "${name}" sudah terdaftar. Gunakan tombol Ubah untuk mengedit.` };
    }

    const item = {
      id: generateId("PRD"),
      name: name,
      category: category,
      price: price,
      active: active,
      createdAt: new Date().toISOString()
    };

    state.products.unshift(item);
    const saved = saveState(state);
    if (!saved.ok) {
      state.products.shift();
      return saved;
    }
    return { ok: true, item: item };
  }

  function updateProduct(state, id, input) {
    const target = state.products.find((p) => p.id === id);
    if (!target) return { ok: false, error: "Produk tidak ditemukan." };

    const name = String(input.name || "").trim();
    const price = Math.round(Number(input.price));
    const category = PRODUCT_CATEGORIES.includes(input.category) ? input.category : target.category;
    const active = input.active !== false;

    if (!name) return { ok: false, error: "Nama produk wajib diisi." };
    if (!Number.isFinite(price) || price <= 0) {
      return { ok: false, error: "Harga satuan harus lebih besar dari Rp 0." };
    }

    const duplicate = state.products.find(
      (p) => p.id !== id && p.name.toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `Nama produk "${name}" sudah dipakai menu lain.` };
    }

    target.name = name.slice(0, 80);
    target.category = category;
    target.price = price;
    target.active = active;

    const saved = saveState(state);
    return saved.ok ? { ok: true, item: target } : saved;
  }

  function toggleProductStatus(state, id) {
    const target = state.products.find((p) => p.id === id);
    if (!target) return { ok: false, error: "Produk tidak ditemukan." };
    target.active = !target.active;
    const saved = saveState(state);
    return saved.ok ? { ok: true, item: target } : saved;
  }

  function deleteProduct(state, id) {
    const idx = state.products.findIndex((p) => p.id === id);
    if (idx === -1) return { ok: false, error: "Produk tidak ditemukan." };
    const removed = state.products.splice(idx, 1)[0];
    const saved = saveState(state);
    if (!saved.ok) {
      state.products.splice(idx, 0, removed);
      return saved;
    }
    return { ok: true, item: removed };
  }

  function addIncome(state, input) {
    const date = String(input.date || "").trim();
    const productName = String(input.productName || "").trim();
    const quantity = Math.round(Number(input.quantity));
    const unitPrice = Math.round(Number(input.unitPrice));
    const note = String(input.note || "").trim().slice(0, 140);

    if (!isValidIsoDate(date)) return { ok: false, error: "Tanggal transaksi tidak valid." };
    if (!productName) return { ok: false, error: "Pilih atau isi nama produk terlebih dahulu." };
    if (!Number.isFinite(quantity) || quantity < 1) {
      return { ok: false, error: "Jumlah produk terjual minimal 1." };
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      return { ok: false, error: "Harga satuan harus lebih besar dari Rp 0." };
    }

    const item = {
      id: generateId("INC"),
      date: date,
      productId: input.productId || null,
      productName: productName.slice(0, 80),
      quantity: quantity,
      unitPrice: unitPrice,
      total: quantity * unitPrice,
      note: note,
      createdAt: new Date().toISOString()
    };

    state.incomes.unshift(item);
    const saved = saveState(state);
    if (!saved.ok) {
      state.incomes.shift();
      return saved;
    }
    return { ok: true, item: item };
  }

  function deleteIncome(state, id) {
    const idx = state.incomes.findIndex((i) => i.id === id);
    if (idx === -1) return { ok: false, error: "Data pemasukkan tidak ditemukan." };
    const removed = state.incomes.splice(idx, 1)[0];
    const saved = saveState(state);
    if (!saved.ok) {
      state.incomes.splice(idx, 0, removed);
      return saved;
    }
    return { ok: true, item: removed };
  }

  function addExpense(state, input) {
    const date = String(input.date || "").trim();
    const category = EXPENSE_CATEGORIES.includes(input.category)
      ? input.category
      : "Operasional Lainnya";
    const description = String(input.description || "").trim();
    const amount = Math.round(Number(input.amount));

    if (!isValidIsoDate(date)) return { ok: false, error: "Tanggal pengeluaran tidak valid." };
    if (!description) return { ok: false, error: "Keterangan pengeluaran wajib diisi." };
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, error: "Nominal pengeluaran harus lebih besar dari Rp 0." };
    }

    const item = {
      id: generateId("EXP"),
      date: date,
      category: category,
      description: description.slice(0, 140),
      amount: amount,
      createdAt: new Date().toISOString()
    };

    state.expenses.unshift(item);
    const saved = saveState(state);
    if (!saved.ok) {
      state.expenses.shift();
      return saved;
    }
    return { ok: true, item: item };
  }

  function deleteExpense(state, id) {
    const idx = state.expenses.findIndex((e) => e.id === id);
    if (idx === -1) return { ok: false, error: "Data pengeluaran tidak ditemukan." };
    const removed = state.expenses.splice(idx, 1)[0];
    const saved = saveState(state);
    if (!saved.ok) {
      state.expenses.splice(idx, 0, removed);
      return saved;
    }
    return { ok: true, item: removed };
  }

  function buildDemoState() {
    const products = [
      { id: "PRD-DEMO-1", name: "Bakso Biasa", category: "Bakso", price: 13000, active: true, createdAt: new Date().toISOString() },
      { id: "PRD-DEMO-2", name: "Bakso Urat", category: "Bakso", price: 16000, active: true, createdAt: new Date().toISOString() },
      { id: "PRD-DEMO-3", name: "Bakso Telur", category: "Bakso", price: 16000, active: true, createdAt: new Date().toISOString() },
      { id: "PRD-DEMO-4", name: "Mie Ayam Bakso", category: "Mie & Pendamping", price: 15000, active: true, createdAt: new Date().toISOString() },
      { id: "PRD-DEMO-5", name: "Es Teh Manis", category: "Minuman", price: 4000, active: true, createdAt: new Date().toISOString() },
      { id: "PRD-DEMO-6", name: "Es Jeruk", category: "Minuman", price: 5000, active: true, createdAt: new Date().toISOString() }
    ];

    const incomes = [
      { id: "INC-D1", date: offsetDateIso(4), productId: "PRD-DEMO-1", productName: "Bakso Biasa", quantity: 18, unitPrice: 13000, total: 234000, note: "Penjualan siang", createdAt: new Date().toISOString() },
      { id: "INC-D2", date: offsetDateIso(4), productId: "PRD-DEMO-2", productName: "Bakso Urat", quantity: 14, unitPrice: 16000, total: 224000, note: "Penjualan sore", createdAt: new Date().toISOString() },
      { id: "INC-D3", date: offsetDateIso(3), productId: "PRD-DEMO-2", productName: "Bakso Urat", quantity: 20, unitPrice: 16000, total: 320000, note: "Ramai akhir pekan", createdAt: new Date().toISOString() },
      { id: "INC-D4", date: offsetDateIso(3), productId: "PRD-DEMO-5", productName: "Es Teh Manis", quantity: 26, unitPrice: 4000, total: 104000, note: "", createdAt: new Date().toISOString() },
      { id: "INC-D5", date: offsetDateIso(2), productId: "PRD-DEMO-4", productName: "Mie Ayam Bakso", quantity: 15, unitPrice: 15000, total: 225000, note: "", createdAt: new Date().toISOString() },
      { id: "INC-D6", date: offsetDateIso(2), productId: "PRD-DEMO-3", productName: "Bakso Telur", quantity: 12, unitPrice: 16000, total: 192000, note: "", createdAt: new Date().toISOString() },
      { id: "INC-D7", date: offsetDateIso(1), productId: "PRD-DEMO-2", productName: "Bakso Urat", quantity: 22, unitPrice: 16000, total: 352000, note: "Pesanan warga Babakan", createdAt: new Date().toISOString() },
      { id: "INC-D8", date: offsetDateIso(1), productId: "PRD-DEMO-1", productName: "Bakso Biasa", quantity: 16, unitPrice: 13000, total: 208000, note: "", createdAt: new Date().toISOString() },
      { id: "INC-D9", date: offsetDateIso(0), productId: "PRD-DEMO-2", productName: "Bakso Urat", quantity: 15, unitPrice: 16000, total: 240000, note: "Shift pagi-siang", createdAt: new Date().toISOString() },
      { id: "INC-D10", date: offsetDateIso(0), productId: "PRD-DEMO-6", productName: "Es Jeruk", quantity: 14, unitPrice: 5000, total: 70000, note: "", createdAt: new Date().toISOString() }
    ];

    const expenses = [
      { id: "EXP-D1", date: offsetDateIso(4), category: "Bahan Baku Daging", description: "Daging sapi giling 2 kg", amount: 260000, createdAt: new Date().toISOString() },
      { id: "EXP-D2", date: offsetDateIso(3), category: "Bumbu & Sayur", description: "Sawi, bawang putih, seledri, cabai", amount: 85000, createdAt: new Date().toISOString() },
      { id: "EXP-D3", date: offsetDateIso(2), category: "Tepung & Mie", description: "Tepung tapioka dan mie kuning", amount: 115000, createdAt: new Date().toISOString() },
      { id: "EXP-D4", date: offsetDateIso(1), category: "Bahan Baku Daging", description: "Daging sapi dan tetelan 2,5 kg", amount: 310000, createdAt: new Date().toISOString() },
      { id: "EXP-D5", date: offsetDateIso(0), category: "Gas & Listrik", description: "Isi ulang gas LPG 3 kg (2 tabung)", amount: 44000, createdAt: new Date().toISOString() }
    ];

    return {
      version: 1,
      products: products,
      incomes: incomes,
      expenses: expenses
    };
  }

  function csvCell(val) {
    const str = String(val == null ? "" : val).replace(/"/g, '""');
    return `"${str}"`;
  }

  function buildCsvContent(incomes, expenses) {
    const SEP = ";";
    const lines = ["sep=;"];
    lines.push("REKAP PEMASUKKAN - BAKSO PAK TARNO");
    lines.push(
      [
        "Tanggal Transaksi",
        "Nama Produk",
        "Jumlah Produk Terjual",
        "Harga Satuan (Rp)",
        "Total Pemasukkan (Rp)",
        "Catatan"
      ]
        .map(csvCell)
        .join(SEP)
    );

    let totalInc = 0;
    incomes.forEach((row) => {
      totalInc += row.total;
      lines.push(
        [row.date, row.productName, row.quantity, row.unitPrice, row.total, row.note || ""]
          .map(csvCell)
          .join(SEP)
      );
    });
    lines.push(["TOTAL PEMASUKKAN", "", "", "", totalInc, ""].map(csvCell).join(SEP));

    lines.push("");
    lines.push("DATA PENGELUARAN - BAKSO PAK TARNO");
    lines.push(
      ["Tanggal", "Kategori", "Keterangan", "Nominal Pengeluaran (Rp)"].map(csvCell).join(SEP)
    );

    let totalExp = 0;
    expenses.forEach((row) => {
      totalExp += row.amount;
      lines.push([row.date, row.category, row.description, row.amount].map(csvCell).join(SEP));
    });
    lines.push(["TOTAL PENGELUARAN", "", "", totalExp].map(csvCell).join(SEP));

    lines.push("");
    lines.push(["KEUNTUNGAN / SELISIH (Rp)", totalInc - totalExp].map(csvCell).join(SEP));

    return "\uFEFF" + lines.join("\r\n");
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  window.BaksoStore = {
    PRODUCT_CATEGORIES,
    EXPENSE_CATEGORIES,
    createEmptyState,
    todayIso,
    isValidIsoDate,
    escapeHtml,
    formatRupiah,
    formatShortRupiah,
    formatDateId,
    formatShortDateId,
    sanitizeState,
    loadState,
    saveState,
    addProduct,
    updateProduct,
    toggleProductStatus,
    deleteProduct,
    addIncome,
    deleteIncome,
    addExpense,
    deleteExpense,
    buildDemoState,
    buildCsvContent,
    triggerDownload
  };
})();
