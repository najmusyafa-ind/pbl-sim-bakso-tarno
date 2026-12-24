(function () {
  "use strict";

  const encoder = new TextEncoder();

  /* ---------- CRC32 Table (IEEE 802.3) ---------- */
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  /* ---------- Minimal Uncompressed ZIP Builder (STORE method 0) ---------- */
  function buildZip(entries) {
    const now = new Date();
    const dosTime =
      ((now.getHours() & 0x1f) << 11) |
      ((now.getMinutes() & 0x3f) << 5) |
      ((now.getSeconds() >> 1) & 0x1f);
    const dosDate =
      (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
      (((now.getMonth() + 1) & 0x0f) << 5) |
      (now.getDate() & 0x1f);

    const fileParts = [];
    const centralParts = [];
    let offset = 0;

    entries.forEach((entry) => {
      const nameBytes = encoder.encode(entry.name);
      const dataBytes =
        typeof entry.data === "string" ? encoder.encode(entry.data) : entry.data;
      const checksum = crc32(dataBytes);
      const size = dataBytes.length;

      // Local File Header (30 bytes + name)
      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true); // STORE
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, checksum, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      fileParts.push(localHeader, dataBytes);

      // Central Directory Header (46 bytes + name)
      const cdHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(cdHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, checksum, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cdHeader.set(nameBytes, 46);

      centralParts.push(cdHeader);
      offset += localHeader.length + dataBytes.length;
    });

    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);

    // End of Central Directory (22 bytes)
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    fileParts.forEach((p) => {
      out.set(p, pos);
      pos += p.length;
    });
    centralParts.forEach((p) => {
      out.set(p, pos);
      pos += p.length;
    });
    out.set(eocd, pos);
    return out;
  }

  /* ---------- XML & Cell Builders ---------- */
  function escapeXml(value) {
    return String(value == null ? "" : value)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  // Neutralize Excel formula injection on untrusted user text
  function safeUserText(value) {
    const text = String(value == null ? "" : value).trim();
    if (/^[=+\-@]/.test(text)) return `'${text}`;
    return text;
  }

  function colLetter(colIdx1Based) {
    let n = colIdx1Based;
    let s = "";
    while (n > 0) {
      const rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function cellText(ref, text, styleId) {
    return `<c r="${ref}" t="inlineStr" s="${styleId}"><is><t xml:space="preserve">${escapeXml(
      text
    )}</t></is></c>`;
  }

  function cellNumber(ref, num, styleId) {
    const val = Number.isFinite(Number(num)) ? Number(num) : 0;
    return `<c r="${ref}" s="${styleId}"><v>${val}</v></c>`;
  }

  function cellFormula(ref, formula, cachedNum, styleId) {
    const val = Number.isFinite(Number(cachedNum)) ? Number(cachedNum) : 0;
    return `<c r="${ref}" s="${styleId}"><f>${escapeXml(formula)}</f><v>${val}</v></c>`;
  }

  function buildColsXml(widths) {
    return `<cols>${widths
      .map(
        (w, i) =>
          `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`
      )
      .join("")}</cols>`;
  }

  function wrapWorksheet(colsXml, rowsXml, mergeRefs) {
    const mergesXml =
      mergeRefs && mergeRefs.length > 0
        ? `<mergeCells count="${mergeRefs.length}">${mergeRefs
            .map((ref) => `<mergeCell ref="${ref}"/>`)
            .join("")}</mergeCells>`
        : "";

    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>` +
      `<sheetViews><sheetView workbookViewId="0"/></sheetViews>` +
      `<sheetFormatPr defaultRowHeight="20"/>` +
      colsXml +
      `<sheetData>${rowsXml}</sheetData>` +
      mergesXml +
      `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>` +
      `<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>` +
      `</worksheet>`
    );
  }

  /* ---------- Clean Black-and-White Accounting Stylesheet (Zero AI Slop) ---------- */
  function buildStylesXml() {
    return (
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<numFmts count="3">` +
      `<numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0;-&quot;Rp &quot;#,##0;&quot;Rp &quot;0"/>` +
      `<numFmt numFmtId="165" formatCode="#,##0"/>` +
      `<numFmt numFmtId="166" formatCode="0.0%"/>` +
      `</numFmts>` +
      `<fonts count="4">` +
      `<font><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/></font>` +
      `<font><b/><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/></font>` +
      `<font><b/><sz val="14"/><color rgb="FF000000"/><name val="Calibri"/></font>` +
      `<font><sz val="10"/><color rgb="FF444444"/><name val="Calibri"/></font>` +
      `</fonts>` +
      `<fills count="3">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/><bgColor indexed="64"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="4">` +
      `<border><left/><right/><top/><bottom/><diagonal/></border>` +
      `<border>` +
      `<left style="thin"><color rgb="FFBFBFBF"/></left>` +
      `<right style="thin"><color rgb="FFBFBFBF"/></right>` +
      `<top style="thin"><color rgb="FFBFBFBF"/></top>` +
      `<bottom style="thin"><color rgb="FFBFBFBF"/></bottom>` +
      `</border>` +
      `<border>` +
      `<left style="thin"><color rgb="FFBFBFBF"/></left>` +
      `<right style="thin"><color rgb="FFBFBFBF"/></right>` +
      `<top style="thin"><color rgb="FF222222"/></top>` +
      `<bottom style="medium"><color rgb="FF222222"/></bottom>` +
      `</border>` +
      `<border>` +
      `<left style="thin"><color rgb="FFBFBFBF"/></left>` +
      `<right style="thin"><color rgb="FFBFBFBF"/></right>` +
      `<top style="thin"><color rgb="FF222222"/></top>` +
      `<bottom style="double"><color rgb="FF222222"/></bottom>` +
      `</border>` +
      `</borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="14">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` + // 0: normal
      `<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0"><alignment horizontal="left" vertical="center"/></xf>` + // 1: title
      `<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0"><alignment horizontal="left" vertical="center"/></xf>` + // 2: meta
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>` + // 3: header left
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" wrapText="1"/></xf>` + // 4: header right
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>` + // 5: data text left
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` + // 6: data center
      `<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` + // 7: data int right
      `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` + // 8: data rupiah right
      `<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` + // 9: data percent right
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>` + // 10: total label
      `<xf numFmtId="165" fontId="1" fillId="2" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` + // 11: total int right
      `<xf numFmtId="164" fontId="1" fillId="2" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>` + // 12: total rupiah right
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>` + // 13: header center
      `</cellXfs>` +
      `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
      `</styleSheet>`
    );
  }

  /* ---------- Build 3 Clean Accounting Sheets ---------- */
  function buildWorkbookBytes(options) {
    const Store = window.BaksoStore;
    const incomes = Array.isArray(options.incomes) ? options.incomes : [];
    const expenses = Array.isArray(options.expenses) ? options.expenses : [];
    const productsCount = Number(options.productsCount) || 0;
    const periodLabel = options.periodLabel || "Semua Tanggal";
    const printedAt = Store ? Store.formatDateId(Store.todayIso()) : new Date().toISOString().slice(0, 10);

    const totalIncome = incomes.reduce((sum, r) => sum + (Number(r.total) || 0), 0);
    const totalQty = incomes.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
    const totalExpense = expenses.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    const netProfit = totalIncome - totalExpense;
    const marginRatio = totalIncome > 0 ? netProfit / totalIncome : 0;
    const costRatio = totalIncome > 0 ? totalExpense / totalIncome : 0;

    /* --- Sheet 2: Histori Pemasukkan --- */
    const incRows = [];
    incRows.push(
      `<row r="1" ht="26" customHeight="1">${cellText("A1", "HISTORI TRANSAKSI PEMASUKKAN - BAKSO PAK TARNO", 1)}</row>`
    );
    incRows.push(
      `<row r="2" ht="19" customHeight="1">${cellText("A2", `Babakan, Purbalingga | Periode: ${periodLabel} | Dicetak: ${printedAt}`, 2)}</row>`
    );
    incRows.push(
      `<row r="4" ht="24" customHeight="1">` +
        cellText("A4", "No", 13) +
        cellText("B4", "Tanggal Transaksi", 13) +
        cellText("C4", "Nama Produk", 3) +
        cellText("D4", "Jumlah Produk Terjual", 4) +
        cellText("E4", "Harga Satuan", 4) +
        cellText("F4", "Total Pemasukkan", 4) +
        cellText("G4", "Catatan", 3) +
      `</row>`
    );

    const incStartRow = 5;
    let incEndRow = 5;
    const incMerges = ["A1:G1", "A2:G2"];

    if (incomes.length === 0) {
      incRows.push(
        `<row r="5" ht="22" customHeight="1">` +
          cellText("A5", "Belum ada data pemasukkan pada periode ini.", 5) +
          cellText("B5", "", 5) +
          cellText("C5", "", 5) +
          cellText("D5", "", 5) +
          cellText("E5", "", 5) +
          cellText("F5", "", 5) +
          cellText("G5", "", 5) +
        `</row>`
      );
      incMerges.push("A5:G5");
    } else {
      incomes.forEach((row, idx) => {
        const r = incStartRow + idx;
        incEndRow = r;
        const qty = Number(row.quantity) || 0;
        const unitPrice = Number(row.unitPrice) || 0;
        const total = qty * unitPrice;
        incRows.push(
          `<row r="${r}" ht="20" customHeight="1">` +
            cellNumber(`A${r}`, idx + 1, 6) +
            cellText(`B${r}`, row.date || "", 6) +
            cellText(`C${r}`, safeUserText(row.productName), 5) +
            cellNumber(`D${r}`, qty, 7) +
            cellNumber(`E${r}`, unitPrice, 8) +
            cellFormula(`F${r}`, `D${r}*E${r}`, total, 8) +
            cellText(`G${r}`, safeUserText(row.note || ""), 5) +
          `</row>`
        );
      });

      const totR = incEndRow + 1;
      incRows.push(
        `<row r="${totR}" ht="23" customHeight="1">` +
          cellText(`A${totR}`, "TOTAL PEMASUKKAN", 10) +
          cellText(`B${totR}`, "", 10) +
          cellText(`C${totR}`, "", 10) +
          cellFormula(`D${totR}`, `SUM(D${incStartRow}:D${incEndRow})`, totalQty, 11) +
          cellText(`E${totR}`, "", 10) +
          cellFormula(`F${totR}`, `SUM(F${incStartRow}:F${incEndRow})`, totalIncome, 12) +
          cellText(`G${totR}`, "", 10) +
        `</row>`
      );
      incMerges.push(`A${totR}:C${totR}`);
    }

    const sheet2Xml = wrapWorksheet(
      buildColsXml([6, 18, 28, 22, 18, 20, 28]),
      incRows.join(""),
      incMerges
    );

    /* --- Sheet 3: Data Pengeluaran --- */
    const expRows = [];
    expRows.push(
      `<row r="1" ht="26" customHeight="1">${cellText("A1", "DATA PENGELUARAN OPERASIONAL - BAKSO PAK TARNO", 1)}</row>`
    );
    expRows.push(
      `<row r="2" ht="19" customHeight="1">${cellText("A2", `Babakan, Purbalingga | Periode: ${periodLabel} | Dicetak: ${printedAt}`, 2)}</row>`
    );
    expRows.push(
      `<row r="4" ht="24" customHeight="1">` +
        cellText("A4", "No", 13) +
        cellText("B4", "Tanggal", 13) +
        cellText("C4", "Kategori Biaya", 3) +
        cellText("D4", "Keterangan Pengeluaran", 3) +
        cellText("E4", "Nominal Pengeluaran", 4) +
      `</row>`
    );

    const expStartRow = 5;
    let expEndRow = 5;
    const expMerges = ["A1:E1", "A2:E2"];

    if (expenses.length === 0) {
      expRows.push(
        `<row r="5" ht="22" customHeight="1">` +
          cellText("A5", "Belum ada data pengeluaran pada periode ini.", 5) +
          cellText("B5", "", 5) +
          cellText("C5", "", 5) +
          cellText("D5", "", 5) +
          cellText("E5", "", 5) +
        `</row>`
      );
      expMerges.push("A5:E5");
    } else {
      expenses.forEach((row, idx) => {
        const r = expStartRow + idx;
        expEndRow = r;
        const amount = Number(row.amount) || 0;
        expRows.push(
          `<row r="${r}" ht="20" customHeight="1">` +
            cellNumber(`A${r}`, idx + 1, 6) +
            cellText(`B${r}`, row.date || "", 6) +
            cellText(`C${r}`, safeUserText(row.category), 5) +
            cellText(`D${r}`, safeUserText(row.description), 5) +
            cellNumber(`E${r}`, amount, 8) +
          `</row>`
        );
      });

      const totR = expEndRow + 1;
      expRows.push(
        `<row r="${totR}" ht="23" customHeight="1">` +
          cellText(`A${totR}`, "TOTAL PENGELUARAN", 10) +
          cellText(`B${totR}`, "", 10) +
          cellText(`C${totR}`, "", 10) +
          cellText(`D${totR}`, "", 10) +
          cellFormula(`E${totR}`, `SUM(E${expStartRow}:E${expEndRow})`, totalExpense, 12) +
        `</row>`
      );
      expMerges.push(`A${totR}:D${totR}`);
    }

    const sheet3Xml = wrapWorksheet(
      buildColsXml([6, 16, 24, 38, 22]),
      expRows.join(""),
      expMerges
    );

    /* --- Sheet 1: Ringkasan Keuangan --- */
    const sumRows = [];
    sumRows.push(
      `<row r="1" ht="26" customHeight="1">${cellText("A1", "LAPORAN KEUANGAN UMKM BAKSO PAK TARNO", 1)}</row>`
    );
    sumRows.push(
      `<row r="2" ht="19" customHeight="1">${cellText("A2", "Lokasi: Babakan, Purbalingga | Sistem Informasi Manajemen Keuangan UMKM", 2)}</row>`
    );
    sumRows.push(
      `<row r="3" ht="19" customHeight="1">${cellText("A3", `Periode: ${periodLabel} | Tanggal Cetak: ${printedAt}`, 2)}</row>`
    );
    sumRows.push(
      `<row r="5" ht="24" customHeight="1">` +
        cellText("A5", "Komponen Keuangan", 3) +
        cellText("B5", "Nilai", 4) +
        cellText("C5", "Keterangan", 3) +
      `</row>`
    );

    const incRefCell =
      incomes.length > 0
        ? cellFormula("B6", `SUM('Histori Pemasukkan'!F${incStartRow}:F${incEndRow})`, totalIncome, 8)
        : cellNumber("B6", 0, 8);

    const expRefCell =
      expenses.length > 0
        ? cellFormula("B7", `SUM('Data Pengeluaran'!E${expStartRow}:E${expEndRow})`, totalExpense, 8)
        : cellNumber("B7", 0, 8);

    sumRows.push(
      `<row r="6" ht="21" customHeight="1">` +
        cellText("A6", "Total Pemasukkan", 5) +
        incRefCell +
        cellText("C6", `${incomes.length} transaksi penjualan (${totalQty} porsi terjual)`, 5) +
      `</row>`
    );
    sumRows.push(
      `<row r="7" ht="21" customHeight="1">` +
        cellText("A7", "Total Pengeluaran", 5) +
        expRefCell +
        cellText("C7", `${expenses.length} catatan belanja dan biaya operasional`, 5) +
      `</row>`
    );
    sumRows.push(
      `<row r="8" ht="23" customHeight="1">` +
        cellText("A8", "Keuntungan / Selisih", 10) +
        cellFormula("B8", "B6-B7", netProfit, 12) +
        cellText("C8", netProfit > 0 ? "Status: Untung" : netProfit < 0 ? "Status: Rugi" : "Status: Impas", 10) +
      `</row>`
    );
    sumRows.push(
      `<row r="9" ht="21" customHeight="1">` +
        cellText("A9", "Margin Keuntungan", 5) +
        cellFormula("B9", "IF(B6>0,B8/B6,0)", marginRatio, 9) +
        cellText("C9", "Persentase laba bersih terhadap total pemasukkan", 5) +
      `</row>`
    );
    sumRows.push(
      `<row r="10" ht="21" customHeight="1">` +
        cellText("A10", "Rasio Pengeluaran terhadap Omzet", 5) +
        cellFormula("B10", "IF(B6>0,B7/B6,0)", costRatio, 9) +
        cellText(
          "C10",
          totalIncome === 0
            ? "Belum ada pemasukkan untuk dihitung"
            : costRatio > 0.85
            ? "Biaya tinggi (> 85% omzet), evaluasi belanja bahan baku"
            : costRatio >= 0.65
            ? "Perlu pantau (65% - 85% omzet)"
            : "Terkendali (< 65% omzet)",
          5
        ) +
      `</row>`
    );

    sumRows.push(
      `<row r="12" ht="24" customHeight="1">` +
        cellText("A12", "Statistik Operasional", 3) +
        cellText("B12", "Jumlah", 4) +
        cellText("C12", "Catatan", 3) +
      `</row>`
    );
    sumRows.push(
      `<row r="13" ht="20" customHeight="1">` +
        cellText("A13", "Produk Terdaftar", 5) +
        cellNumber("B13", productsCount, 7) +
        cellText("C13", "Master menu pada Halaman Produk", 5) +
      `</row>`
    );
    sumRows.push(
      `<row r="14" ht="20" customHeight="1">` +
        cellText("A14", "Total Porsi Terjual", 5) +
        (incomes.length > 0
          ? cellFormula("B14", `SUM('Histori Pemasukkan'!D${incStartRow}:D${incEndRow})`, totalQty, 7)
          : cellNumber("B14", 0, 7)) +
        cellText("C14", "Akumulasi unit terjual pada periode laporan", 5) +
      `</row>`
    );

    const sheet1Xml = wrapWorksheet(
      buildColsXml([34, 22, 46]),
      sumRows.join(""),
      ["A1:C1", "A2:C2", "A3:C3"]
    );

    const contentTypesXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `<Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
      `</Types>`;

    const rootRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`;

    const workbookXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>` +
      `<sheet name="Ringkasan" sheetId="1" r:id="rId1"/>` +
      `<sheet name="Histori Pemasukkan" sheetId="2" r:id="rId2"/>` +
      `<sheet name="Data Pengeluaran" sheetId="3" r:id="rId3"/>` +
      `</sheets>` +
      `</workbook>`;

    const workbookRelsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>` +
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>` +
      `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>` +
      `<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`;

    return buildZip([
      { name: "[Content_Types].xml", data: contentTypesXml },
      { name: "_rels/.rels", data: rootRelsXml },
      { name: "xl/workbook.xml", data: workbookXml },
      { name: "xl/_rels/workbook.xml.rels", data: workbookRelsXml },
      { name: "xl/styles.xml", data: buildStylesXml() },
      { name: "xl/worksheets/sheet1.xml", data: sheet1Xml },
      { name: "xl/worksheets/sheet2.xml", data: sheet2Xml },
      { name: "xl/worksheets/sheet3.xml", data: sheet3Xml }
    ]);
  }

  function downloadExcelReport(options) {
    const Store = window.BaksoStore;
    const bytes = buildWorkbookBytes(options);
    const filename =
      options.filename ||
      `laporan-bakso-pak-tarno-${Store ? Store.todayIso() : "rekap"}.xlsx`;
    const blob = new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 600);
  }

  window.BaksoExcel = {
    buildWorkbookBytes,
    downloadExcelReport
  };
})();
