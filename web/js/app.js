(function () {
  "use strict";

  const Store = window.BaksoStore;
  const Excel = window.BaksoExcel;
  const Charts = window.BaksoCharts;

  const APP_PAGES = ["dashboard", "produk", "pemasukkan", "pengeluaran", "transaksi"];
  const LANDING_ANCHORS = ["beranda", "keunggulan", "cara-pakai"];
  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const uiState = {
    data: Store.loadState(),
    surface: "landing",
    activePage: "dashboard",
    activeStep: 0,
    dashboardPeriod: "all",
    productSearch: "",
    txTab: "incomes",
    txSearch: "",
    txDateFrom: "",
    txDateTo: "",
    lastKpi: { income: 0, expense: 0, net: 0 },
    pendingDeleteKey: null,
    pendingDeleteTimer: null,
    pendingClearConfirm: false
  };

  /* ---------- Toast ---------- */
  function showToast(message, isError) {
    const region = document.getElementById("toastRegion");
    if (!region) return;
    const el = document.createElement("div");
    el.className = isError ? "toast toast-error" : "toast";
    el.textContent = message;
    region.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  /* ---------- Smooth Currency Count-up ---------- */
  function animateCurrency(el, fromVal, toVal) {
    if (!el) return;
    if (prefersReducedMotion() || fromVal === toVal) {
      el.textContent = Store.formatRupiah(toVal);
      return;
    }
    const start = performance.now();
    const duration = 360;
    function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(fromVal + (toVal - fromVal) * eased);
      el.textContent = Store.formatRupiah(current);
      if (progress < 1) requestAnimationFrame(tick);
      else el.textContent = Store.formatRupiah(toVal);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Sliding Indicators ---------- */
  function positionSlidingPill(container, activeEl, pillEl) {
    if (!container || !activeEl || !pillEl) return;
    const cRect = container.getBoundingClientRect();
    const aRect = activeEl.getBoundingClientRect();
    if (aRect.width === 0) return;
    pillEl.style.width = `${aRect.width}px`;
    pillEl.style.transform = `translateX(${aRect.left - cRect.left + container.scrollLeft}px)`;
    pillEl.style.opacity = "1";
  }

  /* ---------- Surface & Route Switching ---------- */
  function parseHash() {
    const raw = (window.location.hash || "").replace(/^#/, "").trim().toLowerCase();
    if (APP_PAGES.includes(raw)) return { surface: "app", page: raw, anchor: null };
    if (LANDING_ANCHORS.includes(raw)) return { surface: "landing", page: null, anchor: raw };
    return { surface: "landing", page: null, anchor: "beranda" };
  }

  function applyRoute() {
    const route = parseHash();
    const landingShell = document.getElementById("landingShell");
    const appShell = document.getElementById("appShell");

    if (route.surface === "landing") {
      uiState.surface = "landing";
      landingShell.hidden = false;
      appShell.hidden = true;
      renderLandingStepStage();
      requestAnimationFrame(() => {
        syncLandingNavIndicator();
        if (route.anchor && route.anchor !== "beranda") {
          const target = document.getElementById(route.anchor);
          if (target) target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth" });
        } else {
          window.scrollTo({ top: 0, behavior: "auto" });
        }
      });
      return;
    }

    uiState.surface = "app";
    uiState.activePage = route.page;
    landingShell.hidden = true;
    appShell.hidden = false;

    document.querySelectorAll(".page-view").forEach((section) => {
      const match = section.getAttribute("data-page") === route.page;
      section.hidden = !match;
      section.classList.remove("is-entering");
      if (match) {
        void section.offsetWidth;
        section.classList.add("is-entering");
      }
    });

    document.querySelectorAll("[data-page].nav-link, [data-page].mobile-nav-link").forEach((link) => {
      const active = link.getAttribute("data-page") === route.page;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });

    renderActivePage();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function renderActivePage() {
    if (uiState.activePage === "dashboard") renderDashboard();
    else if (uiState.activePage === "produk") renderProductsPage();
    else if (uiState.activePage === "pemasukkan") renderIncomePage();
    else if (uiState.activePage === "pengeluaran") renderExpensePage();
    else if (uiState.activePage === "transaksi") renderTransactionsPage();
  }

  /* ---------- Landing Page Interactive Walkthrough ---------- */
  function renderLandingStepStage() {
    const inner = document.getElementById("lpStageInner");
    if (!inner) return;

    const prodCount = uiState.data.products.length;
    const incCount = uiState.data.incomes.length;
    const expCount = uiState.data.expenses.length;

    const steps = [
      {
        tag: "Langkah 1 dari 3",
        title: "Susun daftar menu Bakso Pak Tarno",
        body: "Masukkan nama produk seperti Bakso Biasa, Bakso Urat, Mie Ayam, atau minuman beserta harga satuannya. Status menu bisa diubah menjadi Tersedia atau Habis kapan saja.",
        points: [
          "Nama produk dan kategori",
          "Harga satuan dalam Rupiah",
          "Ubah harga tanpa rusak histori",
          "Status menu Tersedia / Habis"
        ],
        status:
          prodCount > 0
            ? `Tercatat ${prodCount} menu aktif di perangkat ini.`
            : "Belum ada menu tersimpan (siap diisi Pak Tarno).",
        ctaLabel: "Buka Halaman Produk",
        ctaHref: "#produk"
      },
      {
        tag: "Langkah 2 dari 3",
        title: "Catat penjualan dan belanja harian",
        body: "Saat pembeli membayar, cukup pilih produk dan jumlah porsi terjual agar total pemasukkan terhitung otomatis. Belanja daging, bumbu, atau gas dicatat terpisah di Halaman Pengeluaran.",
        points: [
          "Tanggal transaksi otomatis hari ini",
          "Hitung cepat jumlah x harga satuan",
          "Kategori belanja bahan & operasional",
          "Ringkasan subtotal hari berjalan"
        ],
        status: `Tercatat ${incCount} pemasukkan dan ${expCount} pengeluaran.`,
        ctaLabel: "Buka Halaman Pemasukkan",
        ctaHref: "#pemasukkan"
      },
      {
        tag: "Langkah 3 dari 3",
        title: "Pantau laba bersih dan cetak histori",
        body: "Buka Dashboard untuk membaca selisih keuntungan, grafik perbandingan harian, serta menu terlaris. Gunakan Cek Transaksi untuk menyaring riwayat dan mengunduh rekap Excel 3 sheet (.xlsx).",
        points: [
          "Total pemasukkan, biaya, dan selisih",
          "Grafik arus kas & menu terlaris",
          "Filter rentang tanggal & pencarian",
          "Ekspor Excel (.xlsx) & backup JSON"
        ],
        status: "Semua hitungan diperbarui seketika setiap transaksi disimpan.",
        ctaLabel: "Buka Dashboard Keuangan",
        ctaHref: "#dashboard"
      }
    ];

    const current = steps[uiState.activeStep] || steps[0];

    document.querySelectorAll("#lpStepTabs .lp-step-tab").forEach((btn) => {
      const active = Number(btn.getAttribute("data-step")) === uiState.activeStep;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    inner.style.animation = "none";
    void inner.offsetWidth;
    inner.style.animation = "";

    inner.innerHTML = `
      <span class="lp-stage-tag">${Store.escapeHtml(current.tag)}</span>
      <h3 class="lp-stage-title">${Store.escapeHtml(current.title)}</h3>
      <p class="lp-stage-body">${Store.escapeHtml(current.body)}</p>
      <ul class="lp-stage-list">
        ${current.points.map((pt) => `<li>${Store.escapeHtml(pt)}</li>`).join("")}
      </ul>
      <div class="lp-stage-foot">
        <span class="lp-stage-status">${Store.escapeHtml(current.status)}</span>
        <a href="${current.ctaHref}" class="btn btn-primary btn-sm">
          <span>${Store.escapeHtml(current.ctaLabel)}</span>
          <svg class="btn-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 12h14"></path>
            <path d="m12 5 7 7-7 7"></path>
          </svg>
        </a>
      </div>
    `;
  }

  function syncLandingNavIndicator(targetLink) {
    const nav = document.getElementById("lpNav");
    const indicator = document.getElementById("lpNavIndicator");
    if (!nav || !indicator) return;
    const link = targetLink || nav.querySelector(".lp-nav-link.is-active") || nav.querySelector(".lp-nav-link");
    if (!link) return;
    const navRect = nav.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    if (linkRect.width === 0) return;
    indicator.style.width = `${linkRect.width}px`;
    indicator.style.transform = `translateX(${linkRect.left - navRect.left}px)`;
    indicator.style.opacity = "1";
  }

  /* ---------- Period Filtering ---------- */
  function matchesDashboardPeriod(isoDate) {
    if (uiState.dashboardPeriod === "all") return true;
    const today = Store.todayIso();
    if (uiState.dashboardPeriod === "today") return isoDate === today;
    if (uiState.dashboardPeriod === "month") return isoDate.slice(0, 7) === today.slice(0, 7);
    if (uiState.dashboardPeriod === "7d") {
      const dt = new Date(today + "T00:00:00");
      dt.setDate(dt.getDate() - 6);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      const d = String(dt.getDate()).padStart(2, "0");
      const minIso = `${y}-${m}-${d}`;
      return isoDate >= minIso && isoDate <= today;
    }
    return true;
  }

  /* ---------- Page 1: Dashboard ---------- */
  function renderDashboard() {
    const incomes = uiState.data.incomes.filter((i) => matchesDashboardPeriod(i.date));
    const expenses = uiState.data.expenses.filter((e) => matchesDashboardPeriod(e.date));

    const totalIncome = incomes.reduce((sum, i) => sum + i.total, 0);
    const totalQty = incomes.reduce((sum, i) => sum + i.quantity, 0);
    const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = totalIncome - totalExpense;
    const marginPct = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

    animateCurrency(document.getElementById("kpiTotalIncome"), uiState.lastKpi.income, totalIncome);
    animateCurrency(document.getElementById("kpiTotalExpense"), uiState.lastKpi.expense, totalExpense);
    animateCurrency(document.getElementById("kpiNetProfit"), uiState.lastKpi.net, netProfit);
    uiState.lastKpi = { income: totalIncome, expense: totalExpense, net: netProfit };

    document.getElementById("kpiIncomeMeta").textContent =
      incomes.length > 0
        ? `${incomes.length} transaksi penjualan (${totalQty} porsi terjual)`
        : "Belum ada transaksi penjualan";

    document.getElementById("kpiExpenseMeta").textContent =
      expenses.length > 0
        ? `${expenses.length} catatan pengeluaran`
        : "Belum ada catatan pengeluaran";

    const profitEl = document.getElementById("kpiNetProfit");
    const badgeEl = document.getElementById("kpiProfitBadge");
    const profitMetaEl = document.getElementById("kpiProfitMeta");

    profitEl.classList.remove("text-income", "text-expense");
    badgeEl.classList.remove("badge-income", "badge-expense", "badge-neutral");

    if (netProfit > 0) {
      profitEl.classList.add("text-income");
      badgeEl.classList.add("badge-income");
      badgeEl.textContent = "Untung";
      profitMetaEl.textContent = `Margin keuntungan ${marginPct.toFixed(1).replace(".", ",")}% dari pemasukkan`;
    } else if (netProfit < 0) {
      profitEl.classList.add("text-expense");
      badgeEl.classList.add("badge-expense");
      badgeEl.textContent = "Rugi";
      profitMetaEl.textContent = "Pengeluaran lebih besar dari pemasukkan pada periode ini";
    } else {
      badgeEl.classList.add("badge-neutral");
      badgeEl.textContent = "Impas";
      profitMetaEl.textContent =
        incomes.length === 0 && expenses.length === 0
          ? "Selisih pemasukkan dikurangi pengeluaran"
          : "Pemasukkan dan pengeluaran seimbang";
    }

    const periodGroup = document.getElementById("dashboardPeriodGroup");
    const activePeriodBtn = periodGroup.querySelector(".period-btn.is-active");
    requestAnimationFrame(() =>
      positionSlidingPill(periodGroup, activePeriodBtn, document.getElementById("periodPill"))
    );

    const dailyMap = new Map();
    incomes.forEach((i) => {
      const slot = dailyMap.get(i.date) || { date: i.date, income: 0, expense: 0 };
      slot.income += i.total;
      dailyMap.set(i.date, slot);
    });
    expenses.forEach((e) => {
      const slot = dailyMap.get(e.date) || { date: e.date, income: 0, expense: 0 };
      slot.expense += e.amount;
      dailyMap.set(e.date, slot);
    });
    const dailySeries = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    Charts.renderCashflowChart(document.getElementById("cashflowChartContainer"), dailySeries);

    const prodMap = new Map();
    incomes.forEach((i) => {
      const key = i.productName.toLowerCase();
      const entry = prodMap.get(key) || { name: i.productName, quantity: 0, revenue: 0 };
      entry.quantity += i.quantity;
      entry.revenue += i.total;
      prodMap.set(key, entry);
    });
    const productSeries = Array.from(prodMap.values()).sort((a, b) => b.revenue - a.revenue);
    Charts.renderProductSalesChart(
      document.getElementById("productChartContainer"),
      productSeries,
      totalIncome
    );

    renderRecentFeed(incomes, expenses);
    renderDecisionInsights(incomes, expenses, productSeries, totalIncome, totalExpense);
  }

  function renderRecentFeed(incomes, expenses) {
    const container = document.getElementById("recentTransactionsContainer");
    const combined = [
      ...incomes.map((i) => ({
        type: "income",
        date: i.date,
        createdAt: i.createdAt,
        title: `${i.productName} (${i.quantity} x ${Store.formatRupiah(i.unitPrice)})`,
        sub: `${Store.formatDateId(i.date)}${i.note ? " · " + i.note : ""}`,
        amount: i.total
      })),
      ...expenses.map((e) => ({
        type: "expense",
        date: e.date,
        createdAt: e.createdAt,
        title: e.description,
        sub: `${Store.formatDateId(e.date)} · ${e.category}`,
        amount: e.amount
      }))
    ]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);

    if (combined.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p class="empty-state-title">Belum ada riwayat transaksi</p>
          <p class="empty-state-desc">Transaksi pemasukkan dan pengeluaran yang dicatat langsung tampil di sini.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="feed-list">
        ${combined
          .map(
            (row) => `
          <div class="feed-item">
            <div>
              <div class="feed-title">${Store.escapeHtml(row.title)}</div>
              <div class="feed-meta">${Store.escapeHtml(row.sub)}</div>
            </div>
            <div class="feed-amount tabular-nums ${row.type === "income" ? "text-income" : "text-expense"}">
              ${row.type === "income" ? "+" : "-"}${Store.escapeHtml(Store.formatRupiah(row.amount))}
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  function renderDecisionInsights(incomes, expenses, productSeries, totalIncome, totalExpense) {
    const container = document.getElementById("decisionInsightsContainer");

    if (incomes.length === 0 && expenses.length === 0) {
      const hasProducts = uiState.data.products.length > 0;
      const hasIncomes = uiState.data.incomes.length > 0;
      const hasExpenses = uiState.data.expenses.length > 0;

      container.innerHTML = `
        <div class="step-list">
          <div class="step-item ${hasProducts ? "is-done" : ""}">
            <div>
              <p class="step-title">1. Isi daftar menu warung</p>
              <p class="step-desc">${
                hasProducts
                  ? `${uiState.data.products.length} produk sudah tersimpan.`
                  : "Masukkan menu bakso, mie, dan minuman beserta harga satuannya."
              }</p>
            </div>
            <a href="#produk" class="btn btn-secondary btn-sm">${hasProducts ? "Kelola" : "Mulai"}</a>
          </div>
          <div class="step-item ${hasIncomes ? "is-done" : ""}">
            <div>
              <p class="step-title">2. Catat pemasukkan penjualan</p>
              <p class="step-desc">Pilih produk dan jumlah porsi terjual; total otomatis dihitung.</p>
            </div>
            <a href="#pemasukkan" class="btn btn-primary btn-sm">Catat</a>
          </div>
          <div class="step-item ${hasExpenses ? "is-done" : ""}">
            <div>
              <p class="step-title">3. Catat pengeluaran bahan baku</p>
              <p class="step-desc">Masukkan belanja daging, bumbu, atau gas untuk melihat laba bersih.</p>
            </div>
            <a href="#pengeluaran" class="btn btn-secondary btn-sm">Catat</a>
          </div>
        </div>
      `;
      return;
    }

    const insights = [];

    if (productSeries.length > 0) {
      const top = productSeries[0];
      const share = totalIncome > 0 ? Math.round((top.revenue / totalIncome) * 100) : 0;
      insights.push({
        title: "Menu Kontributor Tertinggi",
        badge: `${share}% omzet`,
        badgeClass: "badge-income",
        body: `${top.name} terjual ${top.quantity} porsi (${Store.formatRupiah(
          top.revenue
        )}). Prioritaskan ketersediaan bahan baku menu ini agar stok terjaga.`
      });
    }

    if (totalIncome > 0) {
      const costRatio = (totalExpense / totalIncome) * 100;
      let statusLabel = "Efisien";
      let statusClass = "badge-income";
      let advice = "Rasio pengeluaran terkendali di bawah 65% dari pemasukkan.";
      if (costRatio > 85) {
        statusLabel = "Biaya Tinggi";
        statusClass = "badge-red";
        advice = "Pengeluaran mendekati atau melampaui pemasukkan. Evaluasi belanja bahan baku atau harga jual.";
      } else if (costRatio >= 65) {
        statusLabel = "Perlu Pantau";
        statusClass = "badge-expense";
        advice = "Rasio biaya berada di kisaran 65-85%. Periksa bahan baku dengan pemakaian paling tinggi.";
      }

      insights.push({
        title: "Rasio Pengeluaran terhadap Omzet",
        badge: `${costRatio.toFixed(1).replace(".", ",")}% (${statusLabel})`,
        badgeClass: statusClass,
        body: advice
      });
    }

    if (expenses.length > 0) {
      const catMap = new Map();
      expenses.forEach((e) => {
        catMap.set(e.category, (catMap.get(e.category) || 0) + e.amount);
      });
      const topCat = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1])[0];
      const pct = totalExpense > 0 ? Math.round((topCat[1] / totalExpense) * 100) : 0;
      insights.push({
        title: "Pos Biaya Terbesar",
        badge: `${pct}% biaya`,
        badgeClass: "badge-expense",
        body: `Kategori ${topCat[0]} menyerap ${Store.formatRupiah(
          topCat[1]
        )}. Bandingkan harga pemasok secara berkala untuk menjaga margin.`
      });
    }

    if (incomes.length > 0) {
      const avgTx = Math.round(totalIncome / incomes.length);
      insights.push({
        title: "Rata-rata Nilai per Transaksi",
        badge: Store.formatRupiah(avgTx),
        badgeClass: "badge-neutral",
        body: `Dihitung dari ${incomes.length} catatan penjualan pada periode aktif.`
      });
    }

    container.innerHTML = `
      <div class="insight-list">
        ${insights
          .map(
            (ins) => `
          <div class="insight-item">
            <div class="insight-title">
              <span>${Store.escapeHtml(ins.title)}</span>
              <span class="badge ${ins.badgeClass} tabular-nums">${Store.escapeHtml(ins.badge)}</span>
            </div>
            <p class="insight-body">${Store.escapeHtml(ins.body)}</p>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  /* ---------- Page 2: Produk ---------- */
  function renderProductsPage() {
    const countBadge = document.getElementById("productCountBadge");
    const container = document.getElementById("productTableContainer");
    const query = uiState.productSearch.trim().toLowerCase();

    countBadge.textContent = `${uiState.data.products.length} menu`;

    const filtered = uiState.data.products.filter((p) => {
      if (!query) return true;
      return (
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    });

    if (uiState.data.products.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p class="empty-state-title">Belum ada produk terdaftar</p>
          <p class="empty-state-desc">Gunakan formulir di samping untuk memasukkan menu Bakso Pak Tarno beserta harga satuannya.</p>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p class="empty-state-title">Menu tidak ditemukan</p>
          <p class="empty-state-desc">Tidak ada produk yang cocok dengan pencarian “${Store.escapeHtml(
            uiState.productSearch
          )}”.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Nama Produk</th>
              <th>Kategori</th>
              <th class="col-num">Harga Satuan</th>
              <th>Status</th>
              <th class="col-actions">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map((p) => {
                const confirmKey = `prd:${p.id}`;
                const isConfirming = uiState.pendingDeleteKey === confirmKey;
                return `
                  <tr>
                    <td><strong>${Store.escapeHtml(p.name)}</strong></td>
                    <td>${Store.escapeHtml(p.category)}</td>
                    <td class="col-num tabular-nums">${Store.escapeHtml(Store.formatRupiah(p.price))}</td>
                    <td>
                      <button type="button" class="status-toggle ${p.active ? "is-active" : "is-inactive"}"
                        data-action="toggle-product" data-id="${Store.escapeHtml(p.id)}">
                        ${p.active ? "Tersedia" : "Habis"}
                      </button>
                    </td>
                    <td class="col-actions">
                      <button type="button" class="btn btn-secondary btn-inline"
                        data-action="edit-product" data-id="${Store.escapeHtml(p.id)}">Ubah</button>
                      <button type="button" class="btn ${isConfirming ? "btn-primary" : "btn-danger"} btn-inline"
                        data-action="delete-product" data-id="${Store.escapeHtml(p.id)}">
                        ${isConfirming ? "Yakin Hapus?" : "Hapus"}
                      </button>
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function resetProductForm() {
    document.getElementById("productEditId").value = "";
    document.getElementById("productName").value = "";
    document.getElementById("productCategory").value = "Bakso";
    document.getElementById("productPrice").value = "";
    document.getElementById("productActive").value = "true";
    document.getElementById("productPriceHint").textContent = "Masukkan angka tanpa titik atau koma.";
    document.getElementById("productFormTitle").textContent = "Tambah Produk Baru";
    document.getElementById("productFormDesc").textContent =
      "Masukkan nama menu dan harga per porsi agar otomatis muncul di halaman pemasukkan.";
    document.getElementById("productSubmitBtn").textContent = "Simpan Produk";
    document.getElementById("productCancelEditBtn").hidden = true;
    setFormError("productFormError", "");
  }

  function startEditProduct(id) {
    const product = uiState.data.products.find((p) => p.id === id);
    if (!product) return;

    document.getElementById("productEditId").value = product.id;
    document.getElementById("productName").value = product.name;
    document.getElementById("productCategory").value = product.category;
    document.getElementById("productPrice").value = String(product.price);
    document.getElementById("productActive").value = product.active ? "true" : "false";
    document.getElementById("productPriceHint").textContent = `Pratinjau: ${Store.formatRupiah(
      product.price
    )}`;
    document.getElementById("productFormTitle").textContent = "Ubah Data Produk";
    document.getElementById("productFormDesc").textContent = `Mengubah menu “${product.name}”.`;
    document.getElementById("productSubmitBtn").textContent = "Simpan Perubahan";
    document.getElementById("productCancelEditBtn").hidden = false;
    setFormError("productFormError", "");
    document.getElementById("productName").focus();
  }

  /* ---------- Page 3: Pemasukkan ---------- */
  function syncIncomeProductControls() {
    const select = document.getElementById("incomeProductSelect");
    const selectField = document.getElementById("incomeProductSelectField");
    const manualField = document.getElementById("incomeManualNameField");
    const banner = document.getElementById("noProductBanner");
    const unitPriceInput = document.getElementById("incomeUnitPrice");

    const activeProducts = uiState.data.products.filter((p) => p.active);
    const prevValue = select.value;

    if (activeProducts.length === 0) {
      banner.hidden = false;
      selectField.hidden = true;
      manualField.hidden = false;
      select.innerHTML = "";
    } else {
      banner.hidden = true;
      selectField.hidden = false;

      const optionsHtml = [
        ...activeProducts.map(
          (p) =>
            `<option value="${Store.escapeHtml(p.id)}" data-price="${p.price}">${Store.escapeHtml(
              p.name
            )} (${Store.escapeHtml(Store.formatRupiah(p.price))})</option>`
        ),
        `<option value="__manual__">+ Ketik nama produk secara manual</option>`
      ].join("");

      select.innerHTML = optionsHtml;

      const hasPrev = Array.from(select.options).some((opt) => opt.value === prevValue);
      select.value = hasPrev ? prevValue : activeProducts[0].id;

      const isManual = select.value === "__manual__";
      manualField.hidden = !isManual;

      if (!isManual) {
        const selectedProd = activeProducts.find((p) => p.id === select.value);
        if (selectedProd) {
          unitPriceInput.value = String(selectedProd.price);
        }
      }
    }

    updateIncomePreview();
  }

  function updateIncomePreview() {
    const price = Math.max(0, Number(document.getElementById("incomeUnitPrice").value) || 0);
    const qty = Math.max(0, Math.round(Number(document.getElementById("incomeQty").value) || 0));
    document.getElementById("incomeTotalPreview").textContent = Store.formatRupiah(price * qty);
  }

  function renderIncomePage() {
    const dateInput = document.getElementById("incomeDate");
    if (!dateInput.value) dateInput.value = Store.todayIso();

    syncIncomeProductControls();

    const today = Store.todayIso();
    const todaySum = uiState.data.incomes
      .filter((i) => i.date === today)
      .reduce((sum, i) => sum + i.total, 0);
    document.getElementById("todayIncomeTotal").textContent = Store.formatRupiah(todaySum);

    const container = document.getElementById("recentIncomeTableContainer");
    const recent = [...uiState.data.incomes]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 10);

    if (recent.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p class="empty-state-title">Belum ada pemasukkan tercatat</p>
          <p class="empty-state-desc">Catat penjualan pertama lewat formulir di samping; data otomatis masuk ke histori dan dashboard.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Nama Produk</th>
              <th class="col-num">Jumlah</th>
              <th class="col-num">Harga Satuan</th>
              <th class="col-num">Total Pemasukkan</th>
              <th class="col-actions">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${recent
              .map((row) => {
                const confirmKey = `inc:${row.id}`;
                const isConfirming = uiState.pendingDeleteKey === confirmKey;
                return `
                  <tr>
                    <td class="tabular-nums">${Store.escapeHtml(Store.formatDateId(row.date))}</td>
                    <td>
                      <strong>${Store.escapeHtml(row.productName)}</strong>
                      ${row.note ? `<span class="cell-sub">${Store.escapeHtml(row.note)}</span>` : ""}
                    </td>
                    <td class="col-num tabular-nums">${row.quantity}</td>
                    <td class="col-num tabular-nums">${Store.escapeHtml(Store.formatRupiah(row.unitPrice))}</td>
                    <td class="col-num tabular-nums text-income"><strong>${Store.escapeHtml(
                      Store.formatRupiah(row.total)
                    )}</strong></td>
                    <td class="col-actions">
                      <button type="button" class="btn ${isConfirming ? "btn-primary" : "btn-danger"} btn-inline"
                        data-action="delete-income" data-id="${Store.escapeHtml(row.id)}">
                        ${isConfirming ? "Yakin?" : "Hapus"}
                      </button>
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  /* ---------- Page 4: Pengeluaran ---------- */
  function renderExpensePage() {
    const dateInput = document.getElementById("expenseDate");
    if (!dateInput.value) dateInput.value = Store.todayIso();

    const today = Store.todayIso();
    const todaySum = uiState.data.expenses
      .filter((e) => e.date === today)
      .reduce((sum, e) => sum + e.amount, 0);
    document.getElementById("todayExpenseTotal").textContent = Store.formatRupiah(todaySum);

    const container = document.getElementById("recentExpenseTableContainer");
    const recent = [...uiState.data.expenses]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 10);

    if (recent.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p class="empty-state-title">Belum ada pengeluaran tercatat</p>
          <p class="empty-state-desc">Catat belanja bahan baku atau biaya operasional warung melalui formulir di samping.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Kategori</th>
              <th>Keterangan</th>
              <th class="col-num">Nominal</th>
              <th class="col-actions">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${recent
              .map((row) => {
                const confirmKey = `exp:${row.id}`;
                const isConfirming = uiState.pendingDeleteKey === confirmKey;
                return `
                  <tr>
                    <td class="tabular-nums">${Store.escapeHtml(Store.formatDateId(row.date))}</td>
                    <td><span class="badge badge-neutral">${Store.escapeHtml(row.category)}</span></td>
                    <td>${Store.escapeHtml(row.description)}</td>
                    <td class="col-num tabular-nums text-expense"><strong>${Store.escapeHtml(
                      Store.formatRupiah(row.amount)
                    )}</strong></td>
                    <td class="col-actions">
                      <button type="button" class="btn ${isConfirming ? "btn-primary" : "btn-danger"} btn-inline"
                        data-action="delete-expense" data-id="${Store.escapeHtml(row.id)}">
                        ${isConfirming ? "Yakin?" : "Hapus"}
                      </button>
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  /* ---------- Page 5: Cek Transaksi ---------- */
  function getFilteredTransactions() {
    const query = uiState.txSearch.trim().toLowerCase();
    const from = uiState.txDateFrom;
    const to = uiState.txDateTo;

    const matchDate = (d) => {
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    };

    const incomes = uiState.data.incomes
      .filter((i) => {
        if (!matchDate(i.date)) return false;
        if (!query) return true;
        return (
          i.productName.toLowerCase().includes(query) ||
          (i.note && i.note.toLowerCase().includes(query))
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

    const expenses = uiState.data.expenses
      .filter((e) => {
        if (!matchDate(e.date)) return false;
        if (!query) return true;
        return (
          e.description.toLowerCase().includes(query) ||
          e.category.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

    return { incomes, expenses };
  }

  function renderTransactionsPage() {
    const { incomes, expenses } = getFilteredTransactions();

    const incTotal = incomes.reduce((sum, i) => sum + i.total, 0);
    const incQty = incomes.reduce((sum, i) => sum + i.quantity, 0);
    const expTotal = expenses.reduce((sum, e) => sum + e.amount, 0);
    const net = incTotal - expTotal;

    document.getElementById("filteredIncomeSum").textContent = Store.formatRupiah(incTotal);
    document.getElementById("filteredExpenseSum").textContent = Store.formatRupiah(expTotal);
    const netEl = document.getElementById("filteredNetSum");
    netEl.textContent = Store.formatRupiah(net);
    netEl.classList.remove("text-income", "text-expense");
    if (net > 0) netEl.classList.add("text-income");
    else if (net < 0) netEl.classList.add("text-expense");

    document.getElementById("tabIncomeCount").textContent = String(incomes.length);
    document.getElementById("tabExpenseCount").textContent = String(expenses.length);
    document.getElementById("tabAllCount").textContent = String(incomes.length + expenses.length);

    const tabsBar = document.getElementById("txTabsBar");
    let activeTabBtn = null;
    tabsBar.querySelectorAll(".tab-btn").forEach((btn) => {
      const active = btn.getAttribute("data-tab") === uiState.txTab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
      if (active) activeTabBtn = btn;
    });

    requestAnimationFrame(() =>
      positionSlidingPill(tabsBar, activeTabBtn, document.getElementById("txTabUnderline"))
    );

    const container = document.getElementById("txTableContainer");

    if (uiState.txTab === "incomes") {
      if (incomes.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <p class="empty-state-title">Tidak ada data pemasukkan</p>
            <p class="empty-state-desc">Catat transaksi penjualan atau ubah rentang filter tanggal di atas.</p>
            <div class="empty-state-actions">
              <a href="#pemasukkan" class="btn btn-primary btn-sm">Catat Pemasukkan</a>
            </div>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tanggal Transaksi</th>
                <th>Nama Produk</th>
                <th class="col-num">Jumlah Produk Terjual</th>
                <th class="col-num">Harga Satuan</th>
                <th class="col-num">Total Pemasukkan</th>
                <th class="col-actions">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${incomes
                .map((row) => {
                  const confirmKey = `inc:${row.id}`;
                  const isConfirming = uiState.pendingDeleteKey === confirmKey;
                  return `
                    <tr>
                      <td class="tabular-nums">${Store.escapeHtml(Store.formatDateId(row.date))}</td>
                      <td>
                        <strong>${Store.escapeHtml(row.productName)}</strong>
                        ${row.note ? `<span class="cell-sub">${Store.escapeHtml(row.note)}</span>` : ""}
                      </td>
                      <td class="col-num tabular-nums">${row.quantity}</td>
                      <td class="col-num tabular-nums">${Store.escapeHtml(Store.formatRupiah(row.unitPrice))}</td>
                      <td class="col-num tabular-nums text-income"><strong>${Store.escapeHtml(
                        Store.formatRupiah(row.total)
                      )}</strong></td>
                      <td class="col-actions">
                        <button type="button" class="btn ${isConfirming ? "btn-primary" : "btn-danger"} btn-inline"
                          data-action="delete-income" data-id="${Store.escapeHtml(row.id)}">
                          ${isConfirming ? "Yakin?" : "Hapus"}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="2">Total (${incomes.length} transaksi)</td>
                <td class="col-num tabular-nums">${incQty}</td>
                <td></td>
                <td class="col-num tabular-nums text-income">${Store.escapeHtml(Store.formatRupiah(incTotal))}</td>
                <td class="col-actions"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else if (uiState.txTab === "expenses") {
      if (expenses.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <p class="empty-state-title">Tidak ada data pengeluaran</p>
            <p class="empty-state-desc">Catat pengeluaran bahan baku atau ubah filter tanggal untuk menampilkan data.</p>
            <div class="empty-state-actions">
              <a href="#pengeluaran" class="btn btn-primary btn-sm">Catat Pengeluaran</a>
            </div>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Kategori</th>
                <th>Keterangan Pengeluaran</th>
                <th class="col-num">Nominal Pengeluaran</th>
                <th class="col-actions">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${expenses
                .map((row) => {
                  const confirmKey = `exp:${row.id}`;
                  const isConfirming = uiState.pendingDeleteKey === confirmKey;
                  return `
                    <tr>
                      <td class="tabular-nums">${Store.escapeHtml(Store.formatDateId(row.date))}</td>
                      <td><span class="badge badge-neutral">${Store.escapeHtml(row.category)}</span></td>
                      <td>${Store.escapeHtml(row.description)}</td>
                      <td class="col-num tabular-nums text-expense"><strong>${Store.escapeHtml(
                        Store.formatRupiah(row.amount)
                      )}</strong></td>
                      <td class="col-actions">
                        <button type="button" class="btn ${isConfirming ? "btn-primary" : "btn-danger"} btn-inline"
                          data-action="delete-expense" data-id="${Store.escapeHtml(row.id)}">
                          ${isConfirming ? "Yakin?" : "Hapus"}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3">Total Pengeluaran (${expenses.length} catatan)</td>
                <td class="col-num tabular-nums text-expense">${Store.escapeHtml(Store.formatRupiah(expTotal))}</td>
                <td class="col-actions"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else {
      const merged = [
        ...incomes.map((i) => ({
          id: i.id,
          type: "income",
          date: i.date,
          createdAt: i.createdAt,
          label: `${i.productName} (${i.quantity} x ${Store.formatRupiah(i.unitPrice)})`,
          sub: i.note || "Penjualan",
          inAmount: i.total,
          outAmount: 0
        })),
        ...expenses.map((e) => ({
          id: e.id,
          type: "expense",
          date: e.date,
          createdAt: e.createdAt,
          label: e.description,
          sub: e.category,
          inAmount: 0,
          outAmount: e.amount
        }))
      ].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

      if (merged.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <p class="empty-state-title">Belum ada arus kas pada filter ini</p>
            <p class="empty-state-desc">Tambahkan transaksi pemasukkan atau pengeluaran untuk melihat arus kas gabungan.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Jenis</th>
                <th>Rincian Transaksi</th>
                <th class="col-num">Pemasukkan</th>
                <th class="col-num">Pengeluaran</th>
                <th class="col-actions">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${merged
                .map((row) => {
                  const prefix = row.type === "income" ? "inc" : "exp";
                  const action = row.type === "income" ? "delete-income" : "delete-expense";
                  const isConfirming = uiState.pendingDeleteKey === `${prefix}:${row.id}`;
                  return `
                    <tr>
                      <td class="tabular-nums">${Store.escapeHtml(Store.formatDateId(row.date))}</td>
                      <td>
                        <span class="badge ${row.type === "income" ? "badge-income" : "badge-expense"}">
                          ${row.type === "income" ? "Pemasukkan" : "Pengeluaran"}
                        </span>
                      </td>
                      <td>
                        <strong>${Store.escapeHtml(row.label)}</strong>
                        <span class="cell-sub">${Store.escapeHtml(row.sub)}</span>
                      </td>
                      <td class="col-num tabular-nums text-income">${
                        row.inAmount > 0 ? Store.escapeHtml(Store.formatRupiah(row.inAmount)) : "-"
                      }</td>
                      <td class="col-num tabular-nums text-expense">${
                        row.outAmount > 0 ? Store.escapeHtml(Store.formatRupiah(row.outAmount)) : "-"
                      }</td>
                      <td class="col-actions">
                        <button type="button" class="btn ${isConfirming ? "btn-primary" : "btn-danger"} btn-inline"
                          data-action="${action}" data-id="${Store.escapeHtml(row.id)}">
                          ${isConfirming ? "Yakin?" : "Hapus"}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3">Selisih Bersih: ${Store.escapeHtml(Store.formatRupiah(net))}</td>
                <td class="col-num tabular-nums text-income">${Store.escapeHtml(Store.formatRupiah(incTotal))}</td>
                <td class="col-num tabular-nums text-expense">${Store.escapeHtml(Store.formatRupiah(expTotal))}</td>
                <td class="col-actions"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    }
  }

  /* ---------- Inline Delete Confirmation ---------- */
  function armOrConfirmDelete(key, onConfirmed) {
    if (uiState.pendingDeleteKey === key) {
      clearTimeout(uiState.pendingDeleteTimer);
      uiState.pendingDeleteKey = null;
      onConfirmed();
      return;
    }
    clearTimeout(uiState.pendingDeleteTimer);
    uiState.pendingDeleteKey = key;
    renderActivePage();
    uiState.pendingDeleteTimer = setTimeout(() => {
      uiState.pendingDeleteKey = null;
      renderActivePage();
    }, 4000);
  }

  function setFormError(elId, msg) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (!msg) {
      el.hidden = true;
      el.textContent = "";
    } else {
      el.hidden = false;
      el.textContent = msg;
    }
  }

  /* ---------- Landing Interactions (Scroll Reveal, Parallax, Nav Indicator) ---------- */
  function initLandingMotion() {
    document.documentElement.classList.add("js-motion-ready");

    const revealEls = document.querySelectorAll(".reveal-scroll");
    if ("IntersectionObserver" in window && !prefersReducedMotion()) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 }
      );
      revealEls.forEach((el) => observer.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add("is-visible"));
    }

    const lpHeader = document.getElementById("lpHeader");
    window.addEventListener(
      "scroll",
      () => {
        if (uiState.surface !== "landing") return;
        lpHeader.classList.toggle("is-scrolled", window.scrollY > 16);
      },
      { passive: true }
    );

    // Subtle pointer depth on hero illustration (desktop pointer:fine only)
    const artWrap = document.getElementById("heroArtWrap");
    const artImg = document.getElementById("heroArtImg");
    if (artWrap && artImg && window.matchMedia("(pointer: fine)").matches && !prefersReducedMotion()) {
      artWrap.addEventListener("mousemove", (e) => {
        const rect = artWrap.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width - 0.5;
        const relY = (e.clientY - rect.top) / rect.height - 0.5;
        artImg.style.transform = `translate3d(${(relX * -10).toFixed(1)}px, ${(relY * -8).toFixed(1)}px, 0)`;
      });
      artWrap.addEventListener("mouseleave", () => {
        artImg.style.transform = "translate3d(0, 0, 0)";
      });
    }

    // Sliding indicator on Landing Top Nav
    const lpNav = document.getElementById("lpNav");
    if (lpNav) {
      lpNav.querySelectorAll(".lp-nav-link").forEach((link) => {
        link.addEventListener("mouseenter", () => syncLandingNavIndicator(link));
        link.addEventListener("focus", () => syncLandingNavIndicator(link));
      });
      lpNav.addEventListener("mouseleave", () => syncLandingNavIndicator());
    }

    // Mobile drawer toggle
    const menuBtn = document.getElementById("lpMenuToggle");
    const drawer = document.getElementById("lpMobileDrawer");
    if (menuBtn && drawer) {
      menuBtn.addEventListener("click", () => {
        const nextOpen = drawer.hidden;
        drawer.hidden = !nextOpen;
        menuBtn.setAttribute("aria-expanded", String(nextOpen));
      });
      drawer.addEventListener("click", (e) => {
        if (e.target.closest("a")) {
          drawer.hidden = true;
          menuBtn.setAttribute("aria-expanded", "false");
        }
      });
    }

    // Interactive 3-step tabs
    document.getElementById("lpStepTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".lp-step-tab");
      if (!btn) return;
      uiState.activeStep = Number(btn.getAttribute("data-step")) || 0;
      renderLandingStepStage();
    });

    // Landing CTA "Coba dengan Data Simulasi"
    document.getElementById("landingTryDemoBtn").addEventListener("click", () => {
      const demo = Store.buildDemoState();
      const saved = Store.saveState(demo);
      if (!saved.ok) {
        showToast(saved.error, true);
        return;
      }
      uiState.data = demo;
      window.location.hash = "#dashboard";
      showToast("Data simulasi dimuat. Anda dapat mengosongkannya lewat Kelola Data.");
    });

    window.addEventListener("resize", () => {
      if (uiState.surface === "landing") {
        syncLandingNavIndicator();
      } else if (uiState.activePage === "dashboard") {
        const g = document.getElementById("dashboardPeriodGroup");
        positionSlidingPill(g, g.querySelector(".period-btn.is-active"), document.getElementById("periodPill"));
      } else if (uiState.activePage === "transaksi") {
        const t = document.getElementById("txTabsBar");
        positionSlidingPill(t, t.querySelector(".tab-btn.is-active"), document.getElementById("txTabUnderline"));
      }
    });
  }

  /* ---------- App Event Wiring ---------- */
  function bindAppEvents() {
    window.addEventListener("hashchange", applyRoute);

    document.getElementById("dashboardPeriodGroup").addEventListener("click", (e) => {
      const btn = e.target.closest(".period-btn");
      if (!btn) return;
      uiState.dashboardPeriod = btn.getAttribute("data-period") || "all";
      document.querySelectorAll("#dashboardPeriodGroup .period-btn").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
      });
      renderDashboard();
    });

    // Product Form
    document.getElementById("productPrice").addEventListener("input", (e) => {
      const val = Number(e.target.value);
      document.getElementById("productPriceHint").textContent =
        val > 0 ? `Pratinjau: ${Store.formatRupiah(val)}` : "Masukkan angka tanpa titik atau koma.";
    });

    document.getElementById("productCancelEditBtn").addEventListener("click", resetProductForm);

    document.getElementById("productForm").addEventListener("submit", (e) => {
      e.preventDefault();
      setFormError("productFormError", "");

      const editId = document.getElementById("productEditId").value.trim();
      const payload = {
        name: document.getElementById("productName").value,
        category: document.getElementById("productCategory").value,
        price: document.getElementById("productPrice").value,
        active: document.getElementById("productActive").value === "true"
      };

      const res = editId
        ? Store.updateProduct(uiState.data, editId, payload)
        : Store.addProduct(uiState.data, payload);

      if (!res.ok) {
        setFormError("productFormError", res.error);
        if (!payload.name.trim()) document.getElementById("productName").focus();
        else document.getElementById("productPrice").focus();
        return;
      }

      resetProductForm();
      renderProductsPage();
      showToast(
        editId
          ? `Produk “${res.item.name}” diperbarui.`
          : `Produk “${res.item.name}” ditambahkan.`
      );
    });

    document.getElementById("productSearchInput").addEventListener("input", (e) => {
      uiState.productSearch = e.target.value;
      renderProductsPage();
    });

    // Income Form
    document.getElementById("incomeProductSelect").addEventListener("change", (e) => {
      const val = e.target.value;
      const manualField = document.getElementById("incomeManualNameField");
      const unitPriceInput = document.getElementById("incomeUnitPrice");

      if (val === "__manual__") {
        manualField.hidden = false;
        unitPriceInput.value = "";
        document.getElementById("incomeManualName").focus();
      } else {
        manualField.hidden = true;
        const prod = uiState.data.products.find((p) => p.id === val);
        if (prod) unitPriceInput.value = String(prod.price);
      }
      updateIncomePreview();
    });

    document.getElementById("incomeUnitPrice").addEventListener("input", updateIncomePreview);
    document.getElementById("incomeQty").addEventListener("input", updateIncomePreview);

    document.getElementById("qtyMinusBtn").addEventListener("click", () => {
      const input = document.getElementById("incomeQty");
      const next = Math.max(1, (parseInt(input.value, 10) || 1) - 1);
      input.value = String(next);
      updateIncomePreview();
    });

    document.getElementById("qtyPlusBtn").addEventListener("click", () => {
      const input = document.getElementById("incomeQty");
      const next = Math.max(1, (parseInt(input.value, 10) || 0) + 1);
      input.value = String(next);
      updateIncomePreview();
    });

    document.getElementById("incomeForm").addEventListener("submit", (e) => {
      e.preventDefault();
      setFormError("incomeFormError", "");

      const select = document.getElementById("incomeProductSelect");
      const manualField = document.getElementById("incomeManualNameField");
      const isManualMode = !manualField.hidden;

      let productId = null;
      let productName = "";

      if (isManualMode) {
        productName = document.getElementById("incomeManualName").value.trim();
        const priceVal = Number(document.getElementById("incomeUnitPrice").value);
        const shouldSaveProd = document.getElementById("saveManualProductCheck").checked;

        if (shouldSaveProd && productName && priceVal > 0) {
          const existing = uiState.data.products.find(
            (p) => p.name.toLowerCase() === productName.toLowerCase()
          );
          if (existing) {
            productId = existing.id;
          } else {
            const added = Store.addProduct(uiState.data, {
              name: productName,
              category: "Bakso",
              price: priceVal,
              active: true
            });
            if (added.ok) productId = added.item.id;
          }
        }
      } else {
        const prod = uiState.data.products.find((p) => p.id === select.value);
        if (prod) {
          productId = prod.id;
          productName = prod.name;
        }
      }

      const res = Store.addIncome(uiState.data, {
        date: document.getElementById("incomeDate").value,
        productId: productId,
        productName: productName,
        quantity: document.getElementById("incomeQty").value,
        unitPrice: document.getElementById("incomeUnitPrice").value,
        note: document.getElementById("incomeNote").value
      });

      if (!res.ok) {
        setFormError("incomeFormError", res.error);
        return;
      }

      document.getElementById("incomeQty").value = "1";
      document.getElementById("incomeNote").value = "";
      document.getElementById("incomeManualName").value = "";
      renderIncomePage();
      showToast(
        `Pemasukkan disimpan: ${res.item.productName} x${res.item.quantity} (${Store.formatRupiah(
          res.item.total
        )})`
      );
    });

    // Expense Form
    document.getElementById("expenseAmount").addEventListener("input", (e) => {
      const val = Number(e.target.value);
      document.getElementById("expenseAmountHint").textContent =
        val > 0 ? `Pratinjau: ${Store.formatRupiah(val)}` : "Masukkan angka tanpa titik atau koma.";
    });

    document.getElementById("expenseForm").addEventListener("submit", (e) => {
      e.preventDefault();
      setFormError("expenseFormError", "");

      const res = Store.addExpense(uiState.data, {
        date: document.getElementById("expenseDate").value,
        category: document.getElementById("expenseCategory").value,
        description: document.getElementById("expenseDesc").value,
        amount: document.getElementById("expenseAmount").value
      });

      if (!res.ok) {
        setFormError("expenseFormError", res.error);
        if (!document.getElementById("expenseDesc").value.trim()) {
          document.getElementById("expenseDesc").focus();
        } else {
          document.getElementById("expenseAmount").focus();
        }
        return;
      }

      document.getElementById("expenseDesc").value = "";
      document.getElementById("expenseAmount").value = "";
      document.getElementById("expenseAmountHint").textContent =
        "Masukkan angka tanpa titik atau koma.";
      renderExpensePage();
      showToast(`Pengeluaran dicatat: ${Store.formatRupiah(res.item.amount)}`);
    });

    // Transactions Page Controls
    document.getElementById("txSearch").addEventListener("input", (e) => {
      uiState.txSearch = e.target.value;
      renderTransactionsPage();
    });
    document.getElementById("txDateFrom").addEventListener("change", (e) => {
      uiState.txDateFrom = e.target.value;
      renderTransactionsPage();
    });
    document.getElementById("txDateTo").addEventListener("change", (e) => {
      uiState.txDateTo = e.target.value;
      renderTransactionsPage();
    });
    document.getElementById("resetTxFilterBtn").addEventListener("click", () => {
      uiState.txSearch = "";
      uiState.txDateFrom = "";
      uiState.txDateTo = "";
      document.getElementById("txSearch").value = "";
      document.getElementById("txDateFrom").value = "";
      document.getElementById("txDateTo").value = "";
      renderTransactionsPage();
    });

    document.getElementById("txTabsBar").addEventListener("click", (e) => {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      uiState.txTab = btn.getAttribute("data-tab") || "incomes";
      renderTransactionsPage();
    });

    document.getElementById("exportExcelBtn").addEventListener("click", () => {
      const { incomes, expenses } = getFilteredTransactions();
      let periodLabel = "Semua Tanggal";
      if (uiState.txDateFrom && uiState.txDateTo) {
        periodLabel = `${Store.formatDateId(uiState.txDateFrom)} s.d. ${Store.formatDateId(uiState.txDateTo)}`;
      } else if (uiState.txDateFrom) {
        periodLabel = `Mulai ${Store.formatDateId(uiState.txDateFrom)}`;
      } else if (uiState.txDateTo) {
        periodLabel = `Sampai ${Store.formatDateId(uiState.txDateTo)}`;
      }
      if (uiState.txSearch.trim()) {
        periodLabel += ` (Filter: ${uiState.txSearch.trim()})`;
      }

      Excel.downloadExcelReport({
        incomes: incomes,
        expenses: expenses,
        productsCount: uiState.data.products.length,
        periodLabel: periodLabel,
        filename: `laporan-bakso-pak-tarno-${Store.todayIso()}.xlsx`
      });
      showToast("File Excel (.xlsx) 3 sheet berhasil diunduh.");
    });

    document.getElementById("printReportBtn").addEventListener("click", () => {
      window.print();
    });

    // Delegated Table Actions
    document.getElementById("mainContent").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;

      const action = btn.getAttribute("data-action");
      const id = btn.getAttribute("data-id");

      if (action === "toggle-product") {
        const res = Store.toggleProductStatus(uiState.data, id);
        if (res.ok) {
          renderProductsPage();
          showToast(
            `${res.item.name} ditandai ${res.item.active ? "Tersedia" : "Habis"}.`
          );
        }
      } else if (action === "edit-product") {
        startEditProduct(id);
      } else if (action === "delete-product") {
        armOrConfirmDelete(`prd:${id}`, () => {
          const res = Store.deleteProduct(uiState.data, id);
          if (res.ok) {
            if (document.getElementById("productEditId").value === id) resetProductForm();
            renderProductsPage();
            showToast(`Produk “${res.item.name}” dihapus.`);
          }
        });
      } else if (action === "delete-income") {
        armOrConfirmDelete(`inc:${id}`, () => {
          const res = Store.deleteIncome(uiState.data, id);
          if (res.ok) {
            renderActivePage();
            showToast("Catatan pemasukkan dihapus.");
          }
        });
      } else if (action === "delete-expense") {
        armOrConfirmDelete(`exp:${id}`, () => {
          const res = Store.deleteExpense(uiState.data, id);
          if (res.ok) {
            renderActivePage();
            showToast("Catatan pengeluaran dihapus.");
          }
        });
      }
    });

    // Data Modal
    const modal = document.getElementById("dataModal");
    const clearBtn = document.getElementById("modalClearAllBtn");

    function resetClearBtn() {
      uiState.pendingClearConfirm = false;
      clearBtn.textContent = "Kosongkan Data";
    }

    function openDataModal() {
      resetClearBtn();
      if (typeof modal.showModal === "function") modal.showModal();
      else modal.setAttribute("open", "true");
    }

    function closeDataModal() {
      resetClearBtn();
      if (typeof modal.close === "function") modal.close();
      else modal.removeAttribute("open");
    }

    document.getElementById("openDataModalBtn").addEventListener("click", openDataModal);
    document.getElementById("mobileDataModalBtn").addEventListener("click", openDataModal);
    document.getElementById("closeDataModalBtn").addEventListener("click", closeDataModal);

    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeDataModal();
    });

    document.getElementById("modalExportExcelBtn").addEventListener("click", () => {
      const allIncomes = [...uiState.data.incomes].sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      );
      const allExpenses = [...uiState.data.expenses].sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      );
      Excel.downloadExcelReport({
        incomes: allIncomes,
        expenses: allExpenses,
        productsCount: uiState.data.products.length,
        periodLabel: "Seluruh Data Tercatat",
        filename: `laporan-lengkap-bakso-pak-tarno-${Store.todayIso()}.xlsx`
      });
      showToast("File Excel (.xlsx) lengkap berhasil diunduh.");
    });

    document.getElementById("modalBackupJsonBtn").addEventListener("click", () => {
      const payload = JSON.stringify(uiState.data, null, 2);
      Store.triggerDownload(
        `backup-bakso-pak-tarno-${Store.todayIso()}.json`,
        payload,
        "application/json"
      );
      showToast("File backup JSON berhasil diunduh.");
    });

    document.getElementById("modalExportCsvBtn").addEventListener("click", () => {
      const csv = Store.buildCsvContent(uiState.data.incomes, uiState.data.expenses);
      Store.triggerDownload(
        `rekap-bakso-pak-tarno-${Store.todayIso()}.csv`,
        csv,
        "text/csv;charset=utf-8;"
      );
      showToast("File CSV seluruh transaksi berhasil diunduh.");
    });

    const restoreInput = document.getElementById("restoreJsonInput");
    document.getElementById("modalRestoreJsonBtn").addEventListener("click", () => {
      restoreInput.value = "";
      restoreInput.click();
    });

    restoreInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          const sanitized = Store.sanitizeState(parsed);
          const saved = Store.saveState(sanitized);
          if (!saved.ok) {
            showToast(saved.error, true);
            return;
          }
          uiState.data = sanitized;
          closeDataModal();
          renderActivePage();
          showToast(
            `Data dipulihkan: ${sanitized.products.length} produk, ${sanitized.incomes.length} pemasukkan, ${sanitized.expenses.length} pengeluaran.`
          );
        } catch (err) {
          showToast("Format file JSON tidak valid. Pilih file backup dari aplikasi ini.", true);
        }
      };
      reader.readAsText(file);
    });

    document.getElementById("modalLoadDemoBtn").addEventListener("click", () => {
      const demo = Store.buildDemoState();
      const saved = Store.saveState(demo);
      if (!saved.ok) {
        showToast(saved.error, true);
        return;
      }
      uiState.data = demo;
      closeDataModal();
      renderActivePage();
      showToast("Data simulasi demo dimuat. Anda bisa mengosongkannya kapan saja.");
    });

    clearBtn.addEventListener("click", () => {
      if (!uiState.pendingClearConfirm) {
        uiState.pendingClearConfirm = true;
        clearBtn.textContent = "Klik Sekali Lagi untuk Hapus Semua";
        return;
      }
      const empty = Store.createEmptyState();
      const saved = Store.saveState(empty);
      if (!saved.ok) {
        showToast(saved.error, true);
        return;
      }
      uiState.data = empty;
      resetProductForm();
      closeDataModal();
      renderActivePage();
      showToast("Seluruh data dikosongkan. Sistem kembali bersih ke Rp 0.");
    });
  }

  function init() {
    document.getElementById("incomeDate").value = Store.todayIso();
    document.getElementById("expenseDate").value = Store.todayIso();
    initLandingMotion();
    bindAppEvents();
    applyRoute();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
