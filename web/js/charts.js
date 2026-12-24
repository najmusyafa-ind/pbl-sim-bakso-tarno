(function () {
  "use strict";

  const { escapeHtml, formatRupiah, formatShortRupiah, formatShortDateId, formatDateId } =
    window.BaksoStore;

  function niceMaxValue(rawMax) {
    if (rawMax <= 0) return 100000;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const normalized = rawMax / magnitude;
    let step;
    if (normalized <= 1.2) step = 1.2;
    else if (normalized <= 2) step = 2;
    else if (normalized <= 3) step = 3;
    else if (normalized <= 5) step = 5;
    else if (normalized <= 8) step = 8;
    else step = 10;
    return step * magnitude;
  }

  function renderCashflowChart(container, dailySeries) {
    if (!container) return;

    if (!dailySeries || dailySeries.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p class="empty-state-title">Grafik arus kas belum terisi</p>
          <p class="empty-state-desc">Catat pemasukkan atau pengeluaran pertama agar perbandingan harian muncul di sini.</p>
          <div class="empty-state-actions">
            <a href="#pemasukkan" class="btn btn-primary btn-sm">Catat Pemasukkan</a>
            <a href="#pengeluaran" class="btn btn-secondary btn-sm">Catat Pengeluaran</a>
          </div>
        </div>
      `;
      return;
    }

    const visible = dailySeries.slice(-10);
    const width = 620;
    const height = 248;
    const pad = { top: 18, right: 16, bottom: 38, left: 62 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const maxRaw = visible.reduce(
      (acc, d) => Math.max(acc, d.income || 0, d.expense || 0),
      0
    );
    const maxVal = niceMaxValue(maxRaw);
    const ticks = 4;

    let gridSvg = "";
    for (let i = 0; i <= ticks; i++) {
      const val = (maxVal / ticks) * i;
      const y = pad.top + plotH - (val / maxVal) * plotH;
      gridSvg += `
        <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}"
          class="svg-gridline" />
        <text x="${pad.left - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end"
          class="svg-axis-label">${escapeHtml(formatShortRupiah(val))}</text>
      `;
    }

    const slotW = plotW / visible.length;
    const barGap = 5;
    const barW = Math.min(24, Math.max(8, (slotW * 0.6 - barGap) / 2));

    let barsSvg = "";
    visible.forEach((d, idx) => {
      const cx = pad.left + idx * slotW + slotW / 2;
      const incH = d.income > 0 ? Math.max(4, (d.income / maxVal) * plotH) : 0;
      const expH = d.expense > 0 ? Math.max(4, (d.expense / maxVal) * plotH) : 0;
      const incY = pad.top + plotH - incH;
      const expY = pad.top + plotH - expH;
      const incX = cx - barW - barGap / 2;
      const expX = cx + barGap / 2;
      const delayMs = Math.min(idx * 45, 360);

      barsSvg += `
        <g class="chart-slot" data-index="${idx}" tabindex="0" role="img"
          aria-label="${escapeHtml(formatDateId(d.date))}: Pemasukkan ${escapeHtml(
        formatRupiah(d.income)
      )}, Pengeluaran ${escapeHtml(formatRupiah(d.expense))}">
          <rect x="${(pad.left + idx * slotW + 2).toFixed(1)}" y="${pad.top}"
            width="${Math.max(0, slotW - 4).toFixed(1)}" height="${plotH}" rx="6"
            class="chart-slot-bg" />
          ${
            incH > 0
              ? `<g class="svg-bar-wrap" style="animation-delay:${delayMs}ms">
                  <rect x="${incX.toFixed(1)}" y="${incY.toFixed(1)}" width="${barW.toFixed(1)}"
                    height="${incH.toFixed(1)}" rx="4" class="svg-bar-income" />
                </g>`
              : ""
          }
          ${
            expH > 0
              ? `<g class="svg-bar-wrap" style="animation-delay:${delayMs + 40}ms">
                  <rect x="${expX.toFixed(1)}" y="${expY.toFixed(1)}" width="${barW.toFixed(1)}"
                    height="${expH.toFixed(1)}" rx="4" class="svg-bar-expense" />
                </g>`
              : ""
          }
          <text x="${cx.toFixed(1)}" y="${height - 12}" text-anchor="middle"
            class="svg-axis-label">${escapeHtml(formatShortDateId(d.date))}</text>
        </g>
      `;
    });

    container.innerHTML = `
      <svg class="svg-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Grafik pemasukkan dan pengeluaran harian">
        ${gridSvg}
        ${barsSvg}
      </svg>
      <div class="chart-tooltip" id="cashflowTooltip" aria-hidden="true"></div>
    `;

    const tooltip = container.querySelector("#cashflowTooltip");
    const slots = container.querySelectorAll(".chart-slot");

    function showTooltip(slot, event) {
      const idx = Number(slot.getAttribute("data-index"));
      const item = visible[idx];
      if (!item || !tooltip) return;

      const diff = item.income - item.expense;
      tooltip.innerHTML = `
        <div class="tooltip-date">${escapeHtml(formatDateId(item.date))}</div>
        <div class="tooltip-line"><span>Pemasukkan</span><strong>${escapeHtml(formatRupiah(item.income))}</strong></div>
        <div class="tooltip-line"><span>Pengeluaran</span><strong>${escapeHtml(formatRupiah(item.expense))}</strong></div>
        <div class="tooltip-line tooltip-net"><span>Selisih</span><strong>${escapeHtml(formatRupiah(diff))}</strong></div>
      `;

      const rect = container.getBoundingClientRect();
      let x = rect.width / 2;
      let y = 12;

      if (event && typeof event.clientX === "number") {
        x = event.clientX - rect.left + 14;
        y = event.clientY - rect.top - 16;
      } else {
        const slotRect = slot.getBoundingClientRect();
        x = slotRect.left - rect.left + slotRect.width / 2;
        y = 12;
      }

      const maxLeft = Math.max(8, rect.width - 196);
      tooltip.style.left = `${Math.max(8, Math.min(x, maxLeft))}px`;
      tooltip.style.top = `${Math.max(4, Math.min(y, rect.height - 96))}px`;
      tooltip.classList.add("is-visible");
    }

    function hideTooltip() {
      if (tooltip) tooltip.classList.remove("is-visible");
    }

    slots.forEach((slot) => {
      slot.addEventListener("mousemove", (e) => showTooltip(slot, e));
      slot.addEventListener("mouseenter", (e) => showTooltip(slot, e));
      slot.addEventListener("focus", () => showTooltip(slot, null));
      slot.addEventListener("mouseleave", hideTooltip);
      slot.addEventListener("blur", hideTooltip);
    });
  }

  function renderProductSalesChart(container, productSeries, totalRevenue) {
    if (!container) return;

    if (!productSeries || productSeries.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p class="empty-state-title">Belum ada penjualan produk</p>
          <p class="empty-state-desc">Urutan menu terlaris akan terisi otomatis setelah transaksi pemasukkan dicatat.</p>
          <div class="empty-state-actions">
            <a href="#produk" class="btn btn-secondary btn-sm">Tambah Produk</a>
          </div>
        </div>
      `;
      return;
    }

    const topItems = productSeries.slice(0, 6);
    const maxRevenue = topItems[0].revenue || 1;

    const rowsHtml = topItems
      .map((item, idx) => {
        const scale = Math.max(0.05, item.revenue / maxRevenue);
        const sharePct = totalRevenue > 0 ? Math.round((item.revenue / totalRevenue) * 100) : 0;
        const delayMs = idx * 55;
        return `
          <div class="hbar-item">
            <div class="hbar-row">
              <div class="hbar-label-group">
                <span class="hbar-name">${escapeHtml(item.name)}</span>
                <span class="hbar-sub tabular-nums">${item.quantity} porsi (${sharePct}%)</span>
              </div>
              <span class="hbar-amount tabular-nums">${escapeHtml(formatRupiah(item.revenue))}</span>
            </div>
            <div class="hbar-track" role="progressbar" aria-valuenow="${sharePct}" aria-valuemin="0" aria-valuemax="100">
              <div class="hbar-fill" style="--bar-scale:${scale.toFixed(4)}; animation-delay:${delayMs}ms"></div>
            </div>
          </div>
        `;
      })
      .join("");

    container.innerHTML = `<div class="hbar-list">${rowsHtml}</div>`;
  }

  window.BaksoCharts = {
    renderCashflowChart,
    renderProductSalesChart
  };
})();
