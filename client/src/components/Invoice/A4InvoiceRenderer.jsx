import { QRCodeSVG } from 'qrcode.react';
import { formatCurrency, formatDate, numberToIndianWords } from '../../utils/format';

function resolveFontFamily(font) {
  if (!font || font === 'Inter') return "'Inter', sans-serif";
  if (font.includes('Georgia') || font.toLowerCase().includes('serif')) return "'Georgia', 'Times New Roman', serif";
  if (font.includes('Courier')) return "'Courier New', monospace";
  return `'${font}', sans-serif`;
}

export default function A4InvoiceRenderer({ voucher, template, business }) {
  if (!voucher || !template) return null;

  const t = template;
  const b = business || {};
  const colors = t.colors || {};
  const header = t.headerFields || {};
  const partyCfg = t.partyFields || {};
  const footer = t.footerFields || {};
  const branding = t.branding || {};
  const margins = t.marginsMm || { top: 10, right: 10, bottom: 10, left: 10 };
  const sym = b.currencySymbol || '₹';

  const primaryCol = colors.primary || '#1e3a8a';
  const accentCol = colors.accent || primaryCol;
  const borderCol = colors.borderColor || '#cbd5e1';

  const styleKey = t.presetStyle || 'tally_boxed';
  const isBoxed = styleKey === 'tally_boxed' || styleKey === 'compact_gst';
  const isMinimal = styleKey === 'modern_minimal';
  const isExecutive = styleKey === 'executive_dark';
  const isSerif = styleKey === 'elegant_serif';
  const isStripe = styleKey === 'retail_stripe';
  const showVerticalGrid = isBoxed || isStripe;

  const isInterStateVoucher = Boolean(voucher.isInterState || voucher.igstTotal > 0);
  const visibleColumns = [...(t.columns || [])]
    .filter((c) => c.visible)
    .sort((a, z) => (a.order ?? 0) - (z.order ?? 0))
    .flatMap((c) => {
      if (c.key !== 'gst') return [c];
      if (isInterStateVoucher) return [{ ...c, key: 'igst', label: 'IGST', width: '74px' }];
      return [
        { ...c, key: 'cgst', label: 'CGST', width: '68px' },
        { ...c, key: 'sgst', label: 'SGST', width: '68px' },
      ];
    });

  const defaultBank = (b.bankAccounts || []).find((x) => x.isDefault) || (b.bankAccounts || [])[0];
  const qrAmount = voucher.balanceAmount > 0 ? voucher.balanceAmount : voucher.grandTotal;
  const upiUri = defaultBank?.upiId
    ? `upi://pay?pa=${encodeURIComponent(defaultBank.upiId)}&pn=${encodeURIComponent(b.companyName || 'Business')}&am=${Number(qrAmount || 0).toFixed(2)}&cu=INR&tn=${encodeURIComponent(voucher.voucherNo)}`
    : '';

  const hsnSummaryMap = new Map();
  for (const line of voucher.items || []) {
    const key = `${line.hsnSac || 'NA'}-${line.gstRate || 0}`;
    const prev = hsnSummaryMap.get(key) || {
      hsn: line.hsnSac || 'NA',
      gstRate: line.gstRate || 0,
      taxable: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      totalTax: 0,
    };
    prev.taxable += line.taxableAmount || 0;
    prev.cgst += line.cgstAmount || 0;
    prev.sgst += line.sgstAmount || 0;
    prev.igst += line.igstAmount || 0;
    prev.totalTax += line.taxAmount || 0;
    hsnSummaryMap.set(key, prev);
  }
  const hsnRows = Array.from(hsnSummaryMap.values());

  const isThermal = t.paperSize === 'THERMAL_80';
  const paperWidth = isThermal ? '80mm' : t.paperSize === 'A5' ? '148mm' : '210mm';
  const paperMinHeight = isThermal ? 'auto' : t.paperSize === 'A5' ? '210mm' : '297mm';

  const headerExtra = (t.extraFields || []).filter((f) => f.position === 'header');
  const footerExtra = (t.extraFields || []).filter((f) => f.position === 'footer');

  const rawDocTitle = (header.documentTitle || 'TAX INVOICE').trim();
  const docTitle =
    rawDocTitle.toUpperCase() === 'TAX INVOICE'
      ? voucher.voucherType === 'purchase'
        ? 'PURCHASE BILL'
        : voucher.voucherType === 'estimate'
        ? 'ESTIMATE / QUOTATION'
        : voucher.voucherType === 'credit_note'
        ? 'CREDIT NOTE'
        : voucher.voucherType === 'debit_note'
        ? 'DEBIT NOTE'
        : b.enableGst === false
        ? 'BILL OF SUPPLY'
        : 'TAX INVOICE'
      : rawDocTitle;
  const copyText = (t.copyLabels && t.copyLabels[0]) || 'ORIGINAL FOR RECIPIENT';

  const renderMetaRows = (mutedClass = 'text-slate-600') => (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`${mutedClass} whitespace-nowrap`}>Voucher No:</span>
        <span className="font-bold whitespace-nowrap">{voucher.voucherNo}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className={`${mutedClass} whitespace-nowrap`}>Date:</span>
        <span className="font-medium whitespace-nowrap">{formatDate(voucher.date)}</span>
      </div>
      {header.showDueDate && voucher.dueDate && (
        <div className="flex justify-between gap-2">
          <span className={mutedClass}>Due Date:</span>
          <span>{formatDate(voucher.dueDate)}</span>
        </div>
      )}
      {header.showPlaceOfSupply && (
        <div className="flex justify-between gap-2">
          <span className={mutedClass}>Place of Supply:</span>
          <span>{voucher.placeOfSupplyCode} - {voucher.placeOfSupplyName}</span>
        </div>
      )}
      {header.showPoNumber && voucher.poNumber && (
        <div className="flex justify-between gap-2">
          <span className={mutedClass}>PO / Ref No:</span>
          <span>{voucher.poNumber}</span>
        </div>
      )}
      {header.showEwayBill && voucher.ewayBillNo && (
        <div className="flex justify-between gap-2">
          <span className={mutedClass}>E-Way Bill:</span>
          <span>{voucher.ewayBillNo}</span>
        </div>
      )}
      {voucher.isReverseCharge && (
        <div className="flex justify-between gap-2">
          <span className={mutedClass}>Reverse Charge:</span>
          <span className="font-semibold">Yes (RCM)</span>
        </div>
      )}
      {header.showVehicleNo && (voucher.transportType || voucher.transportName || voucher.transportNumber || voucher.vehicleNo) && (
        <>
          {voucher.transportType && (
            <div className="flex justify-between gap-2">
              <span className={mutedClass}>Transport Mode:</span>
              <span>{voucher.transportType}</span>
            </div>
          )}
          {voucher.transportName && (
            <div className="flex justify-between gap-2">
              <span className={mutedClass}>Transporter:</span>
              <span>{voucher.transportName}</span>
            </div>
          )}
          {(voucher.transportNumber || voucher.vehicleNo) && (
            <div className="flex justify-between gap-2">
              <span className={mutedClass}>Vehicle / LR No:</span>
              <span>{voucher.transportNumber || voucher.vehicleNo}</span>
            </div>
          )}
        </>
      )}
      {headerExtra.map((f, idx) => (
        <div key={idx} className="flex justify-between gap-2">
          <span className={mutedClass}>{f.label}:</span>
          <span>{f.value}</span>
        </div>
      ))}
    </>
  );

  const renderCompanyContact = (textColorClass = 'text-slate-700') => (
    <div className={`flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px] mt-1 justify-inherit ${textColorClass}`}>
      {header.showGstin && b.gstin && <span><strong>GSTIN:</strong> {b.gstin}</span>}
      {header.showPan && b.pan && <span><strong>PAN:</strong> {b.pan}</span>}
      {header.showPhone && b.phone && <span><strong>Ph:</strong> {b.phone}</span>}
      {header.showEmail && b.email && <span><strong>Email:</strong> {b.email}</span>}
      {header.showWebsite && b.website && <span><strong>Web:</strong> {b.website}</span>}
    </div>
  );

  const allItems = voucher.items || [];
  const perPage = !isThermal && Number(t.itemsPerPage) > 0 ? Math.max(1, Number(t.itemsPerPage)) : 0;
  const pages = [];
  if (perPage > 0 && allItems.length > perPage) {
    for (let start = 0; start < allItems.length; start += perPage) {
      pages.push({ items: allItems.slice(start, start + perPage), startIndex: start });
    }
  } else {
    pages.push({ items: allItems, startIndex: 0 });
  }
  const isMultiPage = pages.length > 1;

  return (
    <div className={isMultiPage ? 'space-y-6' : ''}>
      {pages.map((page, pageIdx) => {
        const isFirstPage = pageIdx === 0;
        const isLastPage = pageIdx === pages.length - 1;
        const pageTaxableSum = page.items.reduce((acc, row) => acc + (row.taxableAmount || 0), 0);
        const pageTotalSum = page.items.reduce((acc, row) => acc + (row.lineTotal || 0), 0);

        return (
    <div
      key={pageIdx}
      className={`${pageIdx > 0 ? 'print-page-break ' : ''}print-only-sheet relative bg-white text-slate-900 mx-auto shadow-lg overflow-hidden flex flex-col`}
      style={{
        width: paperWidth,
        minHeight: paperMinHeight,
        padding: isThermal ? '4mm' : `${margins.top}mm ${margins.right}mm ${margins.bottom}mm ${margins.left}mm`,
        fontFamily: resolveFontFamily(t.typography?.fontFamily),
        fontSize: `${isThermal ? 8.5 : t.typography?.fontSizePt || 10}pt`,
        lineHeight: 1.38,
        borderLeft: isStripe && !isThermal ? `7px solid ${primaryCol}` : undefined,
      }}
    >
      {/* Optional Diagonal Watermark */}
      {branding.watermarkText && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
          style={{ opacity: branding.watermarkOpacity ?? 0.08 }}
        >
          <span
            className="text-6xl font-black uppercase tracking-widest -rotate-30"
            style={{ color: primaryCol }}
          >
            {branding.watermarkText}
          </span>
        </div>
      )}

      <div
        className="relative z-10 flex flex-col justify-between flex-1"
        style={isBoxed ? { border: `1.5px solid ${borderCol}` } : undefined}
      >
        <div>
          {!isFirstPage ? (
            <div
              className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px]"
              style={{
                borderBottom: `1.5px solid ${primaryCol}`,
                backgroundColor: isExecutive ? primaryCol : colors.tableHeaderBg || '#f8fafc',
                color: isExecutive ? '#ffffff' : '#0f172a',
              }}
            >
              <div className="min-w-0">
                <p className="font-extrabold uppercase truncate">{b.companyName || 'Company Name'}</p>
                <p className={isExecutive ? 'text-white/80' : 'text-slate-600'}>
                  Bill To: <strong>{voucher.partyName}</strong>
                  {header.showGstin && b.gstin ? ` • GSTIN: ${b.gstin}` : ''}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-bold uppercase">
                  {docTitle} <span className="font-normal opacity-80">({copyText})</span>
                </p>
                <p>
                  <strong>#{voucher.voucherNo}</strong> • {formatDate(voucher.date)} •{' '}
                  <span className="font-bold">Page {pageIdx + 1} of {pages.length}</span>
                </p>
              </div>
            </div>
          ) : (
          <>
          {/* HEADER VARIANT 1: Executive Dark Full-Bleed Header */}
          {isExecutive && (
            <div
              className="p-4 rounded-md mb-3 text-white flex flex-wrap items-start justify-between gap-4"
              style={{ backgroundColor: primaryCol }}
            >
              <div
                className={`flex items-center gap-3 flex-1 min-w-[220px] ${
                  branding.logoPosition === 'right'
                    ? 'flex-row-reverse text-right'
                    : branding.logoPosition === 'center'
                    ? 'flex-col text-center'
                    : 'flex-row text-left'
                }`}
              >
                {branding.showLogo && b.logoDataUrl && (
                  <img
                    src={b.logoDataUrl}
                    alt="Company Logo"
                    style={{ height: `${branding.logoSizePx || 60}px` }}
                    className="object-contain shrink-0 bg-white/95 rounded p-1"
                  />
                )}
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold uppercase tracking-tight text-white">
                    {b.companyName || 'Company Name'}
                  </h2>
                  {header.showTradeName && b.tradeName && b.tradeName !== b.companyName && (
                    <p className="text-[11px] text-white/80">{b.tradeName}</p>
                  )}
                  {header.showAddress && b.address && <p className="text-[10.5px] text-white/85 mt-0.5">{b.address}</p>}
                  {renderCompanyContact('text-white/90')}
                </div>
              </div>
              <div className="text-right shrink-0 space-y-1">
                <p className="text-xl font-black uppercase tracking-wide text-white">{docTitle}</p>
                <span className="inline-block px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-white/15 text-white">
                  {copyText}
                </span>
                <p className="text-xs font-bold pt-1 text-white/95">#{voucher.voucherNo}</p>
                <p className="text-[10.5px] text-white/80">{formatDate(voucher.date)}</p>
              </div>
            </div>
          )}

          {/* HEADER VARIANT 2: Modern Minimal Split Header */}
          {isMinimal && (
            <div className="pb-3 mb-3 flex flex-wrap items-start justify-between gap-4" style={{ borderBottom: `2px solid ${primaryCol}` }}>
              <div
                className={`flex items-center gap-3 flex-1 min-w-[220px] ${
                  branding.logoPosition === 'right'
                    ? 'flex-row-reverse text-right'
                    : branding.logoPosition === 'center'
                    ? 'flex-col text-center'
                    : 'flex-row text-left'
                }`}
              >
                {branding.showLogo && b.logoDataUrl && (
                  <img
                    src={b.logoDataUrl}
                    alt="Company Logo"
                    style={{ height: `${branding.logoSizePx || 56}px` }}
                    className="object-contain shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <h2 className="text-lg font-black tracking-tight" style={{ color: primaryCol }}>
                    {b.companyName || 'Company Name'}
                  </h2>
                  {header.showTradeName && b.tradeName && b.tradeName !== b.companyName && (
                    <p className="text-[11px] font-medium text-slate-500">{b.tradeName}</p>
                  )}
                  {header.showAddress && b.address && <p className="text-[10.5px] text-slate-600 mt-0.5">{b.address}</p>}
                  {renderCompanyContact('text-slate-600')}
                </div>
              </div>
              <div className="text-right shrink-0 space-y-1">
                <p className="text-2xl font-black uppercase tracking-tight" style={{ color: accentCol }}>
                  {docTitle}
                </p>
                <span
                  className="inline-block px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider"
                  style={{ backgroundColor: colors.tableHeaderBg || '#f1f5f9', color: primaryCol }}
                >
                  {copyText}
                </span>
              </div>
            </div>
          )}

          {/* HEADER VARIANT 3: Classic Boutique Serif Letterhead */}
          {isSerif && (
            <div className="mb-3 pb-3 text-center" style={{ borderTop: `3px double ${primaryCol}`, borderBottom: `3px double ${primaryCol}` }}>
              <div className="pt-3 flex flex-col items-center">
                {branding.showLogo && b.logoDataUrl && (
                  <img
                    src={b.logoDataUrl}
                    alt="Company Logo"
                    style={{ height: `${branding.logoSizePx || 64}px` }}
                    className="object-contain mb-1.5"
                  />
                )}
                <h2 className="text-xl font-bold uppercase tracking-widest" style={{ color: primaryCol }}>
                  {b.companyName || 'Company Name'}
                </h2>
                {header.showTradeName && b.tradeName && b.tradeName !== b.companyName && (
                  <p className="text-[11px] italic text-slate-600">{b.tradeName}</p>
                )}
                {header.showAddress && b.address && <p className="text-[10.5px] text-slate-700 mt-0.5">{b.address}</p>}
                <div className="flex flex-wrap justify-center gap-x-3 gap-y-0.5 text-[10px] text-slate-700 mt-1">
                  {header.showGstin && b.gstin && <span><strong>GSTIN:</strong> {b.gstin}</span>}
                  {header.showPan && b.pan && <span><strong>PAN:</strong> {b.pan}</span>}
                  {header.showPhone && b.phone && <span><strong>Ph:</strong> {b.phone}</span>}
                  {header.showEmail && b.email && <span><strong>Email:</strong> {b.email}</span>}
                </div>
                <div className="mt-2.5 flex items-center justify-center gap-3">
                  <span className="text-xs font-bold uppercase tracking-[0.2em] px-3 py-0.5 border" style={{ borderColor: primaryCol, color: primaryCol }}>
                    {docTitle}
                  </span>
                  <span className="text-[9.5px] uppercase tracking-wider text-slate-500">{copyText}</span>
                </div>
              </div>
            </div>
          )}

          {/* HEADER VARIANT 4: Tally Boxed / Corporate Accent / Retail Stripe */}
          {!isExecutive && !isMinimal && !isSerif && (
            <>
              <div
                className="flex items-center justify-between px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider"
                style={{
                  backgroundColor:
                    branding.headerBgStyle === 'solid'
                      ? primaryCol
                      : branding.headerBgStyle === 'tint'
                      ? colors.tableHeaderBg
                      : 'transparent',
                  color: branding.headerBgStyle === 'solid' ? '#ffffff' : primaryCol,
                  borderBottom: `1px solid ${borderCol}`,
                }}
              >
                <span className="text-xs font-bold tracking-wide whitespace-nowrap shrink-0">{docTitle}</span>
                <span className="whitespace-nowrap shrink-0">{copyText}</span>
              </div>

              <div
                className={`p-3 flex gap-3 items-center ${
                  branding.logoPosition === 'right'
                    ? 'flex-row-reverse text-right'
                    : branding.logoPosition === 'center'
                    ? 'flex-col text-center'
                    : 'flex-row text-left'
                }`}
                style={{ borderBottom: `1px solid ${borderCol}` }}
              >
                {branding.showLogo && b.logoDataUrl && (
                  <img
                    src={b.logoDataUrl}
                    alt="Company Logo"
                    style={{ height: `${branding.logoSizePx || 64}px` }}
                    className="object-contain shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h2 className="text-base font-extrabold uppercase tracking-tight" style={{ color: primaryCol }}>
                    {b.companyName || 'Company Name'}
                  </h2>
                  {header.showTradeName && b.tradeName && b.tradeName !== b.companyName && (
                    <p className="text-[11px] font-medium text-slate-600">{b.tradeName}</p>
                  )}
                  {header.showAddress && b.address && <p className="text-[11px] text-slate-700 mt-0.5">{b.address}</p>}
                  {renderCompanyContact('text-slate-700')}
                </div>
              </div>
            </>
          )}

          {/* PARTY & VOUCHER METADATA SECTION */}
          {isMinimal || isExecutive ? (
            <div className={`grid ${isThermal ? 'grid-cols-1' : 'grid-cols-12'} gap-2.5 mb-3`}>
              {partyCfg.showBillTo && (
                <div
                  className={`${partyCfg.showShipTo && !isThermal ? 'col-span-4' : isThermal ? 'col-span-1' : 'col-span-7'} p-2.5 rounded-md bg-slate-50`}
                  style={isExecutive ? { borderLeft: `3px solid ${accentCol}` } : { border: `1px solid ${borderCol}` }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Bill To</p>
                  <p className="font-bold text-slate-900 mt-0.5">{voucher.partyName}</p>
                  {voucher.partyAddress && <p className="text-[10px] text-slate-600">{voucher.partyAddress}</p>}
                  {partyCfg.showPartyGstin && voucher.partyGstin && (
                    <p className="text-[10px] mt-0.5"><strong>GSTIN:</strong> {voucher.partyGstin}</p>
                  )}
                  {partyCfg.showPartyPhone && voucher.partyPhone && (
                    <p className="text-[10px]"><strong>Phone:</strong> {voucher.partyPhone}</p>
                  )}
                </div>
              )}
              {partyCfg.showShipTo && !isThermal && (
                <div
                  className="col-span-3 p-2.5 rounded-md bg-slate-50"
                  style={isExecutive ? { borderLeft: `3px solid ${accentCol}` } : { border: `1px solid ${borderCol}` }}
                >
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Ship To</p>
                  <p className="text-[10px] text-slate-600 mt-0.5">
                    {voucher.shippingAddress || voucher.partyAddress || 'Same as Billing Address'}
                  </p>
                </div>
              )}
              <div
                className={`${isThermal ? 'col-span-1' : 'col-span-5'} p-2.5 rounded-md bg-slate-50 text-[10px] space-y-0.5`}
                style={isExecutive ? { borderLeft: `3px solid ${primaryCol}` } : { border: `1px solid ${borderCol}` }}
              >
                {renderMetaRows('text-slate-500')}
              </div>
            </div>
          ) : (
            <div
              className={`grid ${isThermal ? 'grid-cols-1' : 'grid-cols-12'}`}
              style={{ borderBottom: `1px solid ${borderCol}` }}
            >
              {partyCfg.showBillTo && (
                <div
                  className={`${partyCfg.showShipTo && !isThermal ? 'col-span-4' : isThermal ? 'col-span-1' : 'col-span-7'} p-2.5`}
                  style={{ borderRight: isThermal || isSerif ? 'none' : `1px solid ${borderCol}` }}
                >
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">Bill To</p>
                  <p className="font-bold text-slate-900 mt-0.5">{voucher.partyName}</p>
                  {voucher.partyAddress && <p className="text-[10.5px] text-slate-700">{voucher.partyAddress}</p>}
                  {partyCfg.showPartyGstin && voucher.partyGstin && (
                    <p className="text-[10.5px] mt-0.5"><strong>GSTIN:</strong> {voucher.partyGstin}</p>
                  )}
                  {partyCfg.showPartyPhone && voucher.partyPhone && (
                    <p className="text-[10.5px]"><strong>Phone:</strong> {voucher.partyPhone}</p>
                  )}
                </div>
              )}

              {partyCfg.showShipTo && !isThermal && (
                <div className="col-span-3 p-2.5" style={{ borderRight: isSerif ? 'none' : `1px solid ${borderCol}` }}>
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">Ship To</p>
                  <p className="text-[10.5px] text-slate-700 mt-0.5">
                    {voucher.shippingAddress || voucher.partyAddress || 'Same as Billing Address'}
                  </p>
                </div>
              )}

              <div className={`${isThermal ? 'col-span-1' : 'col-span-5'} p-2.5 text-[10.5px] space-y-0.5`}>
                {renderMetaRows()}
              </div>
            </div>
          )}
          </>
          )}

          {/* LINE ITEMS TABLE (Dedicated 80mm Thermal POS stack vs A4/A5 grid) */}
          {isThermal ? (
            <div className="py-1 text-[9.5px] border-t border-b border-dashed" style={{ borderColor: borderCol }}>
              <div className="flex justify-between font-bold uppercase text-[8.5px] pb-1 border-b border-dashed text-slate-600" style={{ borderColor: borderCol }}>
                <span>Item / Qty × Rate</span>
                <span>Amount</span>
              </div>
              <div className="divide-y divide-dashed" style={{ borderColor: borderCol }}>
                {page.items.map((line, i) => (
                  <div key={i} className="py-1.5 space-y-0.5 print-avoid-break">
                    <div className="flex justify-between gap-2 font-semibold text-slate-900">
                      <span>{page.startIndex + i + 1}. {line.itemName}</span>
                      <span className="shrink-0">{formatCurrency(line.lineTotal, sym)}</span>
                    </div>
                    {line.serialNo && (
                      <div className="text-[8.5px] text-slate-600 font-mono">S/N: {line.serialNo}</div>
                    )}
                    <div className="flex justify-between text-[8.5px] text-slate-600">
                      <span>
                        {line.qty} {line.unit || 'PCS'}
                        {line.stockQty && Number(line.stockQty) !== Number(line.qty) ? ` (${line.stockQty} Base)` : ''}
                        {' × '}
                        {formatCurrency(line.rate, sym)}
                        {line.discountAmount > 0 ? ` (-${formatCurrency(line.discountAmount, sym)})` : ''}
                      </span>
                      <span>
                        {b.enableGst !== false ? `GST ${line.gstRate || 0}%` : ''}
                        {line.hsnSac ? ` • ${line.hsnSac}` : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
          <table className="w-full border-collapse text-[10.5px]">
            <thead>
              <tr style={{ backgroundColor: colors.tableHeaderBg || '#eff6ff', color: colors.tableHeaderText || '#1e293b' }}>
                {visibleColumns.map((col) => (
                  <th
                    key={col.key}
                    style={{
                      width: col.width !== 'auto' ? col.width : undefined,
                      minWidth: col.key === 'item' ? '155px' : undefined,
                      textAlign: col.align || 'left',
                      borderBottom: `1px solid ${borderCol}`,
                      borderRight: showVerticalGrid ? `1px solid ${borderCol}` : 'none',
                    }}
                    className={`px-1.5 ${isMinimal || isExecutive || isSerif ? 'py-2' : 'py-1.5'} font-bold whitespace-nowrap`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {page.items.map((line, i) => (
                <tr
                  key={i}
                  style={{
                    backgroundColor: colors.zebraStriping && i % 2 === 1 ? '#f8fafc' : 'transparent',
                  }}
                >
                  {visibleColumns.map((col) => {
                    let content = '';
                    if (col.key === 'sr') content = page.startIndex + i + 1;
                    else if (col.key === 'item') {
                      content = (
                        <div>
                          <div className="font-semibold text-slate-900">{line.itemName}</div>
                          {line.serialNo && (
                            <div className="text-[9.5px] text-slate-700 font-mono">S/N: {line.serialNo}</div>
                          )}
                          {line.description && <div className="text-[9.5px] text-slate-500">{line.description}</div>}
                        </div>
                      );
                    } else if (col.key === 'hsn') content = line.hsnSac || '-';
                    else if (col.key === 'qty') content = line.qty;
                    else if (col.key === 'unit') {
                      content = (
                        <div>
                          <div>{line.unit || 'PCS'}</div>
                          {line.stockQty && Number(line.stockQty) !== Number(line.qty) && (
                            <div className="text-[8.5px] text-slate-500">({line.stockQty} Base)</div>
                          )}
                        </div>
                      );
                    } else if (col.key === 'rate') {
                      content = (
                        <div>
                          <div>{formatCurrency(line.rate, sym)}</div>
                          {line.taxInclusive && <div className="text-[8px] text-slate-500">Incl. Tax</div>}
                        </div>
                      );
                    } else if (col.key === 'discount') content = line.discountAmount > 0 ? formatCurrency(line.discountAmount, sym) : '-';
                    else if (col.key === 'taxable') content = formatCurrency(line.taxableAmount, sym);
                    else if (col.key === 'cgst') {
                      const pct = line.cgstRate ?? (line.gstRate || 0) / 2;
                      content = `${pct}% (${formatCurrency(line.cgstAmount ?? (line.taxAmount || 0) / 2, sym)})`;
                    } else if (col.key === 'sgst') {
                      const pct = line.sgstRate ?? (line.gstRate || 0) / 2;
                      content = `${pct}% (${formatCurrency(line.sgstAmount ?? (line.taxAmount || 0) / 2, sym)})`;
                    } else if (col.key === 'igst') {
                      const pct = line.igstRate ?? line.gstRate ?? 0;
                      content = `${pct}% (${formatCurrency(line.igstAmount ?? line.taxAmount ?? 0, sym)})`;
                    } else if (col.key === 'gst') {
                      content = `${line.gstRate || 0}% (${formatCurrency(line.taxAmount, sym)})`;
                    } else if (col.key === 'total') content = formatCurrency(line.lineTotal, sym);

                    return (
                      <td
                        key={col.key}
                        style={{
                          textAlign: col.align || 'left',
                          borderBottom: `1px solid ${borderCol}`,
                          borderRight: showVerticalGrid ? `1px solid ${borderCol}` : 'none',
                        }}
                        className={`px-1.5 ${isMinimal || isExecutive || isSerif ? 'py-2' : 'py-1.5'} align-top`}
                      >
                        {content}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          )}

          {/* TOTALS & AMOUNT IN WORDS (only on last page when paginated) */}
          {isLastPage && (
          <>
          <div className={`print-avoid-break grid ${isThermal ? 'grid-cols-1' : 'grid-cols-12'}`} style={{ borderBottom: `1px solid ${borderCol}` }}>
            <div
              className={`${isThermal ? 'col-span-1' : 'col-span-7'} p-2.5 flex flex-col justify-between`}
              style={{ borderRight: isThermal || !showVerticalGrid ? 'none' : `1px solid ${borderCol}` }}
            >
              {footer.showAmountInWords && (
                <div>
                  <p className="text-[9.5px] uppercase font-bold text-slate-500">Amount Chargeable (in words)</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{numberToIndianWords(voucher.grandTotal)}</p>
                </div>
              )}
              {voucher.notes && (
                <p className="text-[10px] text-slate-600 mt-2">
                  <strong>Notes:</strong> {voucher.notes}
                </p>
              )}
            </div>

            <div className={`${isThermal ? 'col-span-1' : 'col-span-5'} p-2.5 text-[10.5px] space-y-1.5`}>
              <div className="flex items-center justify-between gap-3">
                <span className="whitespace-nowrap">Taxable Value:</span>
                <span className="whitespace-nowrap tabular-nums">{formatCurrency(voucher.taxableTotal, sym)}</span>
              </div>
              {voucher.cgstTotal > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <span className="whitespace-nowrap">CGST:</span>
                  <span className="whitespace-nowrap tabular-nums">{formatCurrency(voucher.cgstTotal, sym)}</span>
                </div>
              )}
              {voucher.sgstTotal > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <span className="whitespace-nowrap">SGST:</span>
                  <span className="whitespace-nowrap tabular-nums">{formatCurrency(voucher.sgstTotal, sym)}</span>
                </div>
              )}
              {voucher.igstTotal > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <span className="whitespace-nowrap">IGST:</span>
                  <span className="whitespace-nowrap tabular-nums">{formatCurrency(voucher.igstTotal, sym)}</span>
                </div>
              )}
              {voucher.additionalCharges > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <span className="whitespace-nowrap">{voucher.additionalChargesLabel || 'Delivery Charges'}:</span>
                  <span className="whitespace-nowrap tabular-nums">{formatCurrency(voucher.additionalCharges, sym)}</span>
                </div>
              )}
              {footer.showRoundOff && voucher.roundOff !== 0 && (
                <div className="flex items-center justify-between gap-3">
                  <span className="whitespace-nowrap">Round Off:</span>
                  <span className="whitespace-nowrap tabular-nums">{voucher.roundOff > 0 ? '+' : ''}{voucher.roundOff.toFixed(2)}</span>
                </div>
              )}
              <div
                className={`flex items-center justify-between gap-3 pt-1.5 pb-1 mt-1 font-extrabold text-[13px] leading-normal ${
                  isStripe || isExecutive ? 'px-2 py-1.5 rounded' : ''
                }`}
                style={{
                  borderTop: isStripe || isExecutive ? 'none' : `1.5px solid ${primaryCol}`,
                  backgroundColor: isStripe || isExecutive ? colors.tableHeaderBg : 'transparent',
                  color: isExecutive ? colors.tableHeaderText : primaryCol,
                }}
              >
                <span className="whitespace-nowrap">Grand Total:</span>
                <span className="whitespace-nowrap tabular-nums">{formatCurrency(voucher.grandTotal, sym)}</span>
              </div>
              {footer.showReceivedBalance && voucher.voucherType === 'purchase' && Number(voucher.paidAmount || 0) > 0 && (
                <div className="pt-1 border-t space-y-1" style={{ borderColor: borderCol }}>
                  <div className="flex items-center justify-between gap-3 text-[10px] text-slate-600">
                    <span className="whitespace-nowrap">Paid:</span>
                    <span className="whitespace-nowrap tabular-nums">{formatCurrency(voucher.paidAmount, sym)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 text-[10px] font-bold">
                    <span className="whitespace-nowrap">Balance Due:</span>
                    <span className="whitespace-nowrap tabular-nums">{formatCurrency(voucher.balanceAmount, sym)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* HSN / SAC Tax Breakdown */}
          {footer.showHsnSummary && hsnRows.length > 0 && b.enableGst !== false && !isThermal && (
            <div style={{ borderBottom: `1px solid ${borderCol}` }}>
              <table className="w-full border-collapse text-[9.5px]">
                <thead>
                  <tr style={{ backgroundColor: '#f8fafc' }}>
                    <th className={`px-2 py-1 text-left border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>HSN/SAC</th>
                    <th className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>Taxable</th>
                    <th className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>Rate</th>
                    <th className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>CGST</th>
                    <th className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>SGST</th>
                    <th className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>IGST</th>
                    <th className="px-2 py-1 text-right border-b" style={{ borderColor: borderCol }}>Total Tax</th>
                  </tr>
                </thead>
                <tbody>
                  {hsnRows.map((r, i) => (
                    <tr key={i}>
                      <td className={`px-2 py-1 border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>{r.hsn}</td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>{formatCurrency(r.taxable, sym)}</td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>{r.gstRate}%</td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>{formatCurrency(r.cgst, sym)}</td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>{formatCurrency(r.sgst, sym)}</td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>{formatCurrency(r.igst, sym)}</td>
                      <td className="px-2 py-1 text-right border-b font-semibold" style={{ borderColor: borderCol }}>{formatCurrency(r.totalTax, sym)}</td>
                    </tr>
                  ))}
                </tbody>
                {hsnRows.length > 1 && (
                  <tfoot>
                    <tr className="font-bold" style={{ backgroundColor: '#f8fafc' }}>
                      <td className={`px-2 py-1 border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>Total</td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>
                        {formatCurrency(hsnRows.reduce((s, r) => s + r.taxable, 0), sym)}
                      </td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>-</td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>
                        {formatCurrency(hsnRows.reduce((s, r) => s + r.cgst, 0), sym)}
                      </td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>
                        {formatCurrency(hsnRows.reduce((s, r) => s + r.sgst, 0), sym)}
                      </td>
                      <td className={`px-2 py-1 text-right border-b ${showVerticalGrid ? 'border-r' : ''}`} style={{ borderColor: borderCol }}>
                        {formatCurrency(hsnRows.reduce((s, r) => s + r.igst, 0), sym)}
                      </td>
                      <td className="px-2 py-1 text-right border-b" style={{ borderColor: borderCol }}>
                        {formatCurrency(hsnRows.reduce((s, r) => s + r.totalTax, 0), sym)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
          </>
          )}
        </div>

        {/* Footer: Continuation bar on intermediate pages, full Bank/QR/Signatory on last page */}
        {!isLastPage ? (
          <div
            className="p-2.5 flex items-center justify-between text-[10px] border-t"
            style={{ borderColor: borderCol, backgroundColor: '#f8fafc' }}
          >
            <div className="text-slate-600">
              <span className="font-semibold">Page Subtotal:</span> Taxable {formatCurrency(pageTaxableSum, sym)} • Gross {formatCurrency(pageTotalSum, sym)}
            </div>
            <div className="font-bold uppercase tracking-wide" style={{ color: primaryCol }}>
              Continued on Page {pageIdx + 2} of {pages.length} →
            </div>
          </div>
        ) : (
        <div className="print-avoid-break">
          <div className={`grid ${isThermal ? 'grid-cols-1' : 'grid-cols-12'}`}>
            <div
              className={`${isThermal ? 'col-span-1' : 'col-span-7'} p-2.5 space-y-2`}
              style={{ borderRight: isThermal || !showVerticalGrid ? 'none' : `1px solid ${borderCol}` }}
            >
              {footer.showBankDetails && defaultBank && (
                <div className="flex items-start justify-between gap-3">
                  <div className="text-[10px] space-y-0.5">
                    <p className="font-bold uppercase text-slate-500">Bank Details</p>
                    <p><strong>Bank:</strong> {defaultBank.bankName}</p>
                    <p><strong>A/c No:</strong> {defaultBank.accountNumber}</p>
                    {defaultBank.ifsc && <p><strong>IFSC:</strong> {defaultBank.ifsc}</p>}
                    {defaultBank.upiId && <p><strong>UPI:</strong> {defaultBank.upiId}</p>}
                  </div>
                  {footer.showUpiQr && upiUri && (
                    <div className="text-center shrink-0">
                      <QRCodeSVG value={upiUri} size={64} />
                      <p className="text-[8.5px] text-slate-500 mt-0.5">Scan to Pay</p>
                    </div>
                  )}
                </div>
              )}

              {footer.showTerms && (footer.customTerms || voucher.terms || b.defaultTerms) && (
                <div className="text-[9.5px] text-slate-600">
                  <p className="font-bold uppercase text-slate-500">Terms & Conditions</p>
                  <p className="whitespace-pre-line">{footer.customTerms || voucher.terms || b.defaultTerms}</p>
                </div>
              )}

              {footer.showDeclaration && footer.declarationText && (
                <p className="text-[9px] text-slate-500 italic">{footer.declarationText}</p>
              )}

              {footerExtra.map((f, idx) => (
                <p key={idx} className="text-[9.5px]"><strong>{f.label}:</strong> {f.value}</p>
              ))}
            </div>

            <div
              className={`${isThermal ? 'col-span-1' : 'col-span-5'} p-3 flex flex-col justify-between ${
                isThermal || footer.signatoryPosition === 'center'
                  ? 'items-center text-center'
                  : footer.signatoryPosition === 'left'
                  ? 'items-start text-left'
                  : 'items-end text-right'
              }`}
            >
              <p className="text-[10px] font-bold">For {b.companyName}</p>
              <div
                className={`my-2 flex items-center min-h-[44px] ${
                  footer.stampLayout === 'sig_left'
                    ? 'flex-row-reverse gap-2'
                    : footer.stampLayout === 'overlap'
                    ? 'relative justify-center'
                    : 'flex-row gap-2'
                }`}
              >
                {footer.showStamp && b.stampDataUrl && (
                  <img
                    src={b.stampDataUrl}
                    alt="Stamp"
                    className={`object-contain opacity-85 ${footer.stampLayout === 'overlap' ? 'z-0' : ''}`}
                    style={{
                      height: `${footer.stampSizePx || 48}px`,
                      transform: `translate(${footer.stampOffsetX || 0}px, ${footer.stampOffsetY || 0}px)`,
                    }}
                  />
                )}
                {footer.showSignature && b.signatureDataUrl && (
                  <img
                    src={b.signatureDataUrl}
                    alt="Signature"
                    className={`object-contain ${footer.stampLayout === 'overlap' && footer.showStamp && b.stampDataUrl ? '-ml-8 z-10' : ''}`}
                    style={{
                      height: `${footer.signatureSizePx || 44}px`,
                      transform: `translate(${footer.signatureOffsetX || 0}px, ${footer.signatureOffsetY || 0}px)`,
                    }}
                  />
                )}
              </div>
              <p className="text-[10px] font-semibold border-t pt-1 w-40" style={{ borderColor: borderCol }}>
                {footer.signatoryLabel || 'Authorized Signatory'}
              </p>
              {isMultiPage && (
                <p className="text-[9px] text-slate-500 mt-1">
                  Page {pageIdx + 1} of {pages.length}
                </p>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
        );
      })}
    </div>
  );
}
