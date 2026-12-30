import { UNIT_CONVERSION_MODE } from '../config/constants.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const round4 = (n) => Math.round((Number(n) + Number.EPSILON) * 10000) / 10000;

export function calculateVoucherTotals({
  rawItems = [],
  itemDocsMap = new Map(),
  warehouseDocsMap = new Map(),
  defaultWarehouse = null,
  businessSettings,
  placeOfSupplyCode,
  taxMode,
  additionalCharges = 0,
  additionalChargesGstRate = 0,
}) {
  const enableGst = businessSettings?.enableGst !== false;
  const businessState = businessSettings?.stateCode || '27';
  const posCode = placeOfSupplyCode || businessState;
  const isInterState = enableGst && posCode !== businessState;
  const effectiveTaxMode = taxMode || businessSettings?.defaultTaxMode || 'exclusive';

  let subTotal = 0;
  let totalDiscount = 0;
  let taxableTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  const computedItems = rawItems.map((line) => {
    const dbItem = itemDocsMap.get(String(line.itemId));
    if (!dbItem) {
      const err = new Error(`Referenced item not found: ${line.itemId}`);
      err.statusCode = 400;
      throw err;
    }

    const qty = Number(line.qty);
    const convRate = Number(dbItem.conversionRate || 1);
    const isSecondaryUnit = Boolean(
      dbItem.secondaryUnit &&
      line.unit &&
      String(line.unit).trim().toUpperCase() === dbItem.secondaryUnit.trim().toUpperCase() &&
      convRate > 1
    );
    const unit = isSecondaryUnit ? dbItem.secondaryUnit : (dbItem.primaryUnit || line.unit || 'PCS');
    const isSecToBase = UNIT_CONVERSION_MODE === 'sec_to_base';
    const stockQty = isSecondaryUnit
      ? isSecToBase
        ? round4(qty * convRate)
        : round4(qty / convRate)
      : qty;
    const rate = line.rate !== undefined ? Number(line.rate) : Number(dbItem.salePrice || 0);
    const discountPercent = Number(line.discountPercent || 0);
    const gstRate = enableGst ? Number(line.gstRate !== undefined ? line.gstRate : dbItem.gstRate || 0) : 0;

    const grossLine = round2(qty * rate);
    const discountAmount = line.discountAmount !== undefined && discountPercent === 0
      ? round2(Math.min(Number(line.discountAmount), grossLine))
      : round2((grossLine * discountPercent) / 100);

    const netAfterDisc = round2(Math.max(0, grossLine - discountAmount));

    let taxableAmount = netAfterDisc;
    let taxAmount = 0;
    const lineInclFlag = line.taxInclusive !== undefined ? Boolean(line.taxInclusive) : dbItem.taxInclusive === true;
    const isLineInclusive = lineInclFlag || effectiveTaxMode === 'inclusive';
    if (enableGst && gstRate > 0) {
      if (isLineInclusive) {
        taxableAmount = round2(netAfterDisc / (1 + gstRate / 100));
        taxAmount = round2(netAfterDisc - taxableAmount);
      } else {
        taxableAmount = netAfterDisc;
        taxAmount = round2((taxableAmount * gstRate) / 100);
      }
    }

    let cgstRate = 0;
    let sgstRate = 0;
    let igstRate = 0;
    let cgstAmount = 0;
    let sgstAmount = 0;
    let igstAmount = 0;

    if (taxAmount > 0) {
      if (isInterState) {
        igstRate = gstRate;
        igstAmount = taxAmount;
      } else {
        cgstRate = round2(gstRate / 2);
        sgstRate = round2(gstRate / 2);
        cgstAmount = round2(taxAmount / 2);
        sgstAmount = round2(taxAmount - cgstAmount);
      }
    }

    const lineTotal = round2(taxableAmount + taxAmount);

    subTotal = round2(subTotal + grossLine);
    totalDiscount = round2(totalDiscount + discountAmount);
    taxableTotal = round2(taxableTotal + taxableAmount);
    cgstTotal = round2(cgstTotal + cgstAmount);
    sgstTotal = round2(sgstTotal + sgstAmount);
    igstTotal = round2(igstTotal + igstAmount);

    const whId = line.warehouseId || defaultWarehouse?._id;
    const whDoc = whId ? warehouseDocsMap.get(String(whId)) || defaultWarehouse : defaultWarehouse;

    return {
      itemId: dbItem._id,
      itemName: line.itemName || dbItem.name,
      description: line.description ?? dbItem.description ?? '',
      serialNo: String(line.serialNo || '').trim(),
      hsnSac: line.hsnSac ?? dbItem.hsnSac ?? '',
      unit,
      warehouseId: whDoc?._id || null,
      warehouseName: whDoc?.name || '',
      qty,
      stockQty,
      rate,
      taxInclusive: isLineInclusive,
      mrp: Number(line.mrp ?? dbItem.mrp ?? 0),
      discountPercent,
      discountAmount,
      taxableAmount,
      gstRate,
      cgstRate,
      sgstRate,
      igstRate,
      cgstAmount,
      sgstAmount,
      igstAmount,
      taxAmount,
      lineTotal,
    };
  });

  const charges = round2(Number(additionalCharges || 0));
  const chargeGstRate = enableGst ? Number(additionalChargesGstRate || 0) : 0;
  const chargeTax = charges > 0 && chargeGstRate > 0 ? round2((charges * chargeGstRate) / 100) : 0;
  if (chargeTax > 0) {
    if (isInterState) {
      igstTotal = round2(igstTotal + chargeTax);
    } else {
      const half = round2(chargeTax / 2);
      cgstTotal = round2(cgstTotal + half);
      sgstTotal = round2(sgstTotal + (chargeTax - half));
    }
  }

  const taxTotal = round2(cgstTotal + sgstTotal + igstTotal);
  const preRoundTotal = round2(taxableTotal + taxTotal + charges);
  const roundedTotal = businessSettings?.enableAutoRoundOff !== false ? Math.round(preRoundTotal) : preRoundTotal;
  const roundOff = round2(roundedTotal - preRoundTotal);

  return {
    isInterState,
    taxMode: effectiveTaxMode,
    items: computedItems,
    subTotal,
    totalDiscount,
    additionalCharges: charges,
    additionalChargesGstRate: chargeGstRate,
    additionalChargesTax: chargeTax,
    taxableTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    taxTotal,
    roundOff,
    grandTotal: roundedTotal,
  };
}
