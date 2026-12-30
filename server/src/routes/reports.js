import express from 'express';
import Voucher from '../models/Voucher.js';
import Expense from '../models/Expense.js';
import Party from '../models/Party.js';
import Item from '../models/Item.js';
import ItemStock from '../models/ItemStock.js';
import LedgerEntry from '../models/LedgerEntry.js';
import Account from '../models/Account.js';
import AuditLog from '../models/AuditLog.js';
import BusinessSettings from '../models/BusinessSettings.js';
import SalaryRun from '../models/SalaryRun.js';
import { authenticate, hasPermission, requirePermission } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate);

function parseBoundaryDate(value, isEnd = false) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return isEnd
      ? new Date(y, m - 1, d, 23, 59, 59, 999)
      : new Date(y, m - 1, d, 0, 0, 0, 0);
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  if (isEnd) parsed.setHours(23, 59, 59, 999);
  else parsed.setHours(0, 0, 0, 0);
  return parsed;
}

function dateRangeMatch(from, to, field = 'date') {
  const start = parseBoundaryDate(from, false);
  const end = parseBoundaryDate(to, true);
  if (!start && !end) return {};
  const range = {};
  if (start) range.$gte = start;
  if (end) range.$lte = end;
  return { [field]: range };
}

router.get('/dashboard', requirePermission('dashboard', 'view'), async (req, res, next) => {
  try {
    const role = req.user.role;
    const canSales = hasPermission(role, 'sales', 'view');
    const canPurchases = hasPermission(role, 'purchases', 'view');
    const canExpenses = hasPermission(role, 'expenses', 'view');
    const canItems = hasPermission(role, 'items', 'view');
    const canParties = hasPermission(role, 'parties', 'view');

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      salesTotals,
      purchaseTotals,
      creditNoteTotals,
      debitNoteTotals,
      expenseTotals,
      expenseGstTotals,
      parties,
      items,
      pendingEstimates,
      overdueSales,
      monthlyVouchers,
      monthlyExpenses,
      cashBankEntries,
    ] = await Promise.all([
      canSales
        ? Voucher.aggregate([
            { $match: { voucherType: 'sales', status: 'posted' } },
            {
              $group: {
                _id: null,
                allTime: { $sum: '$grandTotal' },
                thisMonth: { $sum: { $cond: [{ $gte: ['$date', startOfMonth] }, '$grandTotal', 0] } },
                outputGst: { $sum: '$taxTotal' },
                count: { $sum: 1 },
              },
            },
          ])
        : [],
      canPurchases
        ? Voucher.aggregate([
            { $match: { voucherType: 'purchase', status: 'posted' } },
            {
              $group: {
                _id: null,
                allTime: { $sum: '$grandTotal' },
                thisMonth: { $sum: { $cond: [{ $gte: ['$date', startOfMonth] }, '$grandTotal', 0] } },
                inputGst: { $sum: '$taxTotal' },
                count: { $sum: 1 },
              },
            },
          ])
        : [],
      canSales
        ? Voucher.aggregate([
            { $match: { voucherType: 'credit_note', status: 'posted' } },
            { $group: { _id: null, taxTotal: { $sum: '$taxTotal' } } },
          ])
        : [],
      canPurchases
        ? Voucher.aggregate([
            { $match: { voucherType: 'debit_note', status: 'posted' } },
            { $group: { _id: null, taxTotal: { $sum: '$taxTotal' } } },
          ])
        : [],
      canExpenses
        ? Expense.aggregate([
            { $match: { status: 'posted' } },
            {
              $group: {
                _id: '$category',
                total: { $sum: '$totalAmount' },
                thisMonth: { $sum: { $cond: [{ $gte: ['$date', startOfMonth] }, '$totalAmount', 0] } },
              },
            },
          ])
        : [],
      canExpenses
        ? Expense.aggregate([
            { $match: { status: 'posted', gstApplicable: true } },
            { $group: { _id: null, gst: { $sum: '$gstAmount' } } },
          ])
        : [],
      canParties ? Party.find({ isActive: true }).select('name currentBalance').lean() : [],
      canItems ? Item.find({ isActive: true, itemType: 'product' }).select('name currentStock lowStockThreshold purchasePrice salePrice').lean() : [],
      canSales ? Voucher.countDocuments({ voucherType: 'estimate', status: 'posted' }) : 0,
      canSales
        ? Voucher.find({ voucherType: 'sales', status: 'posted', balanceAmount: { $gt: 0 } })
            .sort({ dueDate: 1, date: 1 })
            .limit(8)
            .select('voucherNo partyName date dueDate grandTotal balanceAmount')
            .lean()
        : [],
      Voucher.aggregate([
        { $match: { voucherType: { $in: ['sales', 'purchase'] }, status: 'posted', date: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { month: { $dateToString: { format: '%Y-%m', date: '$date' } }, type: '$voucherType' },
            total: { $sum: '$grandTotal' },
          },
        },
      ]),
      Expense.aggregate([
        { $match: { status: 'posted', date: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
            total: { $sum: '$totalAmount' },
          },
        },
      ]),
      LedgerEntry.aggregate([
        { $match: { isReversed: false, accountCode: { $in: ['1001', '1002'] } } },
        { $group: { _id: '$accountCode', balance: { $sum: { $subtract: ['$debit', '$credit'] } } } },
      ]),
    ]);

    const toReceive = parties.filter((p) => p.currentBalance > 0).reduce((s, p) => s + p.currentBalance, 0);
    const toPay = parties.filter((p) => p.currentBalance < 0).reduce((s, p) => s + Math.abs(p.currentBalance), 0);
    const lowStockItems = items.filter((i) => i.currentStock <= i.lowStockThreshold);
    const stockValue = items.reduce((s, i) => s + Math.max(0, i.currentStock) * (i.purchasePrice || 0), 0);

    const cashBalance = cashBankEntries.find((c) => c._id === '1001')?.balance || 0;
    const bankBalance = cashBankEntries.find((c) => c._id === '1002')?.balance || 0;

    const totalExpenses = expenseTotals.reduce((s, e) => s + e.total, 0);
    const monthExpenses = expenseTotals.reduce((s, e) => s + e.thisMonth, 0);

    const trendMap = new Map();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      trendMap.set(key, { month: key, sales: 0, purchase: 0, expense: 0 });
    }
    for (const row of monthlyVouchers) {
      const entry = trendMap.get(row._id.month);
      if (entry) entry[row._id.type] = Math.round(row.total);
    }
    for (const row of monthlyExpenses) {
      const entry = trendMap.get(row._id);
      if (entry) entry.expense = Math.round(row.total);
    }

    const salesAgg = salesTotals[0] || { allTime: 0, thisMonth: 0, outputGst: 0, count: 0 };
    const purAgg = purchaseTotals[0] || { allTime: 0, thisMonth: 0, inputGst: 0, count: 0 };
    const cnTax = creditNoteTotals[0]?.taxTotal || 0;
    const dnTax = debitNoteTotals[0]?.taxTotal || 0;
    const expGst = expenseGstTotals[0]?.gst || 0;
    const netOutputGst = salesAgg.outputGst - cnTax;
    const netInputItc = purAgg.inputGst - dnTax + expGst;

    res.json({
      kpis: {
        salesAllTime: canSales ? salesAgg.allTime : null,
        salesMonth: canSales ? salesAgg.thisMonth : null,
        purchasesAllTime: canPurchases ? purAgg.allTime : null,
        purchasesMonth: canPurchases ? purAgg.thisMonth : null,
        expensesAllTime: canExpenses ? totalExpenses : null,
        expensesMonth: canExpenses ? monthExpenses : null,
        toReceive: canParties ? Math.round(toReceive * 100) / 100 : null,
        toPay: canParties ? Math.round(toPay * 100) / 100 : null,
        cashBalance: hasPermission(role, 'reports', 'view') || canSales ? Math.round(cashBalance * 100) / 100 : null,
        bankBalance: hasPermission(role, 'reports', 'view') || canSales ? Math.round(bankBalance * 100) / 100 : null,
        netGstPayable:
          canSales && canPurchases
            ? Math.round(((netOutputGst - netInputItc) + Number.EPSILON) * 100) / 100
            : null,
        lowStockCount: canItems ? lowStockItems.length : null,
        stockValue: canItems ? Math.round(stockValue * 100) / 100 : null,
        pendingEstimates,
      },
      trend: Array.from(trendMap.values()),
      expenseBreakdown: expenseTotals.map((e) => ({ name: e._id, value: Math.round(e.total) })),
      lowStockItems: lowStockItems.slice(0, 8),
      overdueSales,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/daybook', requirePermission('reports', 'view'), async (req, res, next) => {
  try {
    const match = { isReversed: false, ...dateRangeMatch(req.query.from, req.query.to) };
    const entries = await LedgerEntry.find(match).sort({ date: -1, createdAt: -1 }).limit(500).lean();
    res.json({ entries });
  } catch (err) {
    next(err);
  }
});

router.get('/trial-balance', requirePermission('reports', 'view'), async (req, res, next) => {
  try {
    const match = { isReversed: false, ...dateRangeMatch(req.query.from, req.query.to) };
    const [accounts, sums] = await Promise.all([
      Account.find().sort({ code: 1 }).lean(),
      LedgerEntry.aggregate([
        { $match: match },
        { $group: { _id: '$accountCode', debit: { $sum: '$debit' }, credit: { $sum: '$credit' } } },
      ]),
    ]);
    const sumMap = new Map(sums.map((s) => [s._id, s]));
    const rows = accounts
      .map((a) => {
        const s = sumMap.get(a.code) || { debit: 0, credit: 0 };
        const net = Math.round((s.debit - s.credit) * 100) / 100;
        return {
          code: a.code,
          name: a.name,
          group: a.group,
          nature: a.nature,
          totalDebit: Math.round(s.debit * 100) / 100,
          totalCredit: Math.round(s.credit * 100) / 100,
          closingDebit: net > 0 ? net : 0,
          closingCredit: net < 0 ? Math.abs(net) : 0,
        };
      })
      .filter((r) => r.totalDebit !== 0 || r.totalCredit !== 0);

    res.json({ rows });
  } catch (err) {
    next(err);
  }
});

router.get('/financial-statements', requirePermission('reports', 'view'), async (req, res, next) => {
  try {
    const match = { isReversed: false, ...dateRangeMatch(req.query.from, req.query.to) };
    const [accounts, sums, items] = await Promise.all([
      Account.find().lean(),
      LedgerEntry.aggregate([
        { $match: match },
        { $group: { _id: '$accountCode', debit: { $sum: '$debit' }, credit: { $sum: '$credit' } } },
      ]),
      Item.find({ itemType: 'product', isActive: true }).select('currentStock purchasePrice').lean(),
    ]);
    const sumMap = new Map(sums.map((s) => [s._id, s]));
    const closingStockValue = Math.round(
      items.reduce((s, i) => s + Math.max(0, i.currentStock) * (i.purchasePrice || 0), 0) * 100
    ) / 100;

    const pnlRows = [];
    const bsRows = [];
    let totalIncome = 0;
    let totalExpense = 0;

    for (const acc of accounts) {
      const s = sumMap.get(acc.code) || { debit: 0, credit: 0 };
      const net = Math.round((s.debit - s.credit) * 100) / 100;
      if (net === 0) continue;

      if (acc.nature === 'Income') {
        const amt = Math.round((s.credit - s.debit) * 100) / 100;
        totalIncome += amt;
        pnlRows.push({ code: acc.code, name: acc.name, group: acc.group, type: 'Income', amount: amt });
      } else if (acc.nature === 'Expense') {
        const amt = net;
        totalExpense += amt;
        pnlRows.push({ code: acc.code, name: acc.name, group: acc.group, type: 'Expense', amount: amt });
      } else {
        bsRows.push({
          code: acc.code,
          name: acc.name,
          group: acc.group,
          nature: acc.nature,
          amount: acc.nature === 'Asset' ? net : -net,
        });
      }
    }

    const netProfit = Math.round((totalIncome - totalExpense) * 100) / 100;

    res.json({
      profitAndLoss: {
        rows: pnlRows,
        totalIncome: Math.round(totalIncome * 100) / 100,
        totalExpense: Math.round(totalExpense * 100) / 100,
        netProfit,
        closingStockValue,
      },
      balanceSheet: {
        rows: bsRows,
        netProfit,
        closingStockValue,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/gst-summary', requirePermission('reports', 'view'), async (req, res, next) => {
  try {
    const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
    const dateMatch = dateRangeMatch(req.query.from, req.query.to);
    const [vouchers, gstExpenses] = await Promise.all([
      Voucher.find({
        status: 'posted',
        voucherType: { $in: ['sales', 'credit_note', 'purchase', 'debit_note'] },
        ...dateMatch,
      }).lean(),
      Expense.find({ status: 'posted', gstApplicable: true, ...dateMatch }).lean(),
    ]);

    const gstr1 = [];
    const hsnMap = new Map();
    let outCgst = 0, outSgst = 0, outIgst = 0;
    let inCgst = 0, inSgst = 0, inIgst = 0;

    for (const v of vouchers) {
      if (v.voucherType === 'sales' || v.voucherType === 'credit_note') {
        const sign = v.voucherType === 'credit_note' ? -1 : 1;
        outCgst = r2(outCgst + sign * (v.cgstTotal || 0));
        outSgst = r2(outSgst + sign * (v.sgstTotal || 0));
        outIgst = r2(outIgst + sign * (v.igstTotal || 0));
        gstr1.push({
          voucherNo: v.voucherNo,
          voucherType: v.voucherType,
          date: v.date,
          partyName: v.partyName,
          partyGstin: v.partyGstin || 'Unregistered',
          supplyType: v.partyGstin ? 'B2B' : 'B2C',
          placeOfSupply: `${v.placeOfSupplyCode}-${v.placeOfSupplyName}`,
          taxableTotal: r2(sign * (v.taxableTotal || 0)),
          cgst: r2(sign * (v.cgstTotal || 0)),
          sgst: r2(sign * (v.sgstTotal || 0)),
          igst: r2(sign * (v.igstTotal || 0)),
          grandTotal: r2(sign * (v.grandTotal || 0)),
        });

        for (const item of v.items) {
          const hsn = item.hsnSac || 'NA';
          const prev = hsnMap.get(hsn) || { hsnSac: hsn, qty: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
          prev.qty = r2(prev.qty + sign * (item.qty || 0));
          prev.taxable = r2(prev.taxable + sign * (item.taxableAmount || 0));
          prev.cgst = r2(prev.cgst + sign * (item.cgstAmount || 0));
          prev.sgst = r2(prev.sgst + sign * (item.sgstAmount || 0));
          prev.igst = r2(prev.igst + sign * (item.igstAmount || 0));
          prev.total = r2(prev.total + sign * (item.lineTotal || 0));
          hsnMap.set(hsn, prev);
        }
      } else {
        const sign = v.voucherType === 'debit_note' ? -1 : 1;
        inCgst = r2(inCgst + sign * (v.cgstTotal || 0));
        inSgst = r2(inSgst + sign * (v.sgstTotal || 0));
        inIgst = r2(inIgst + sign * (v.igstTotal || 0));
      }
    }

    for (const exp of gstExpenses) {
      const gstAmt = r2(exp.gstAmount || 0);
      if (gstAmt <= 0) continue;
      const half = r2(gstAmt / 2);
      inCgst = r2(inCgst + half);
      inSgst = r2(inSgst + r2(gstAmt - half));
    }

    res.json({
      gstr1,
      hsnSummary: Array.from(hsnMap.values()),
      gstr3b: {
        output: { cgst: r2(outCgst), sgst: r2(outSgst), igst: r2(outIgst) },
        inputItc: { cgst: r2(inCgst), sgst: r2(inSgst), igst: r2(inIgst) },
        netPayable: {
          cgst: r2(outCgst - inCgst),
          sgst: r2(outSgst - inSgst),
          igst: r2(outIgst - inIgst),
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/stock-summary', requirePermission('reports', 'view'), async (_req, res, next) => {
  try {
    const [items, stocks] = await Promise.all([
      Item.find({ itemType: 'product' }).sort({ name: 1 }).lean(),
      ItemStock.find().populate('warehouseId', 'name code').lean(),
    ]);
    const rows = items.map((i) => ({
      _id: i._id,
      name: i.name,
      sku: i.sku,
      hsnSac: i.hsnSac,
      category: i.category,
      unit: i.primaryUnit,
      currentStock: i.currentStock,
      lowStockThreshold: i.lowStockThreshold,
      purchasePrice: i.purchasePrice,
      salePrice: i.salePrice,
      stockValue: Math.round(Math.max(0, i.currentStock) * i.purchasePrice * 100) / 100,
      warehouses: stocks
        .filter((s) => String(s.itemId) === String(i._id))
        .map((s) => `${s.warehouseId?.name || 'Main'}: ${s.quantity}`)
        .join(' | '),
    }));
    res.json({ rows });
  } catch (err) {
    next(err);
  }
});

router.get('/party-aging', requirePermission('reports', 'view'), async (_req, res, next) => {
  try {
    const unpaid = await Voucher.find({
      voucherType: { $in: ['sales', 'purchase'] },
      status: 'posted',
      balanceAmount: { $gt: 0 },
    }).lean();

    const now = Date.now();
    const map = new Map();
    for (const v of unpaid) {
      const key = `${v.partyId}-${v.voucherType}`;
      const row = map.get(key) || {
        partyName: v.partyName,
        type: v.voucherType === 'sales' ? 'Receivable' : 'Payable',
        d0_30: 0,
        d31_60: 0,
        d61_90: 0,
        d90Plus: 0,
        total: 0,
      };
      const days = Math.floor((now - new Date(v.date).getTime()) / (1000 * 60 * 60 * 24));
      if (days <= 30) row.d0_30 += v.balanceAmount;
      else if (days <= 60) row.d31_60 += v.balanceAmount;
      else if (days <= 90) row.d61_90 += v.balanceAmount;
      else row.d90Plus += v.balanceAmount;
      row.total += v.balanceAmount;
      map.set(key, row);
    }

    res.json({ rows: Array.from(map.values()) });
  } catch (err) {
    next(err);
  }
});

router.get('/cash-bank', requirePermission('reports', 'view'), async (req, res, next) => {
  try {
    const accountFilter =
      req.query.account === 'cash'
        ? ['1001']
        : req.query.account === 'bank'
        ? ['1002']
        : ['1001', '1002'];

    const match = {
      isReversed: false,
      accountCode: { $in: accountFilter },
      ...dateRangeMatch(req.query.from, req.query.to),
    };

    const [entries, totalsAgg] = await Promise.all([
      LedgerEntry.find(match).sort({ date: 1, createdAt: 1 }).limit(1000).lean(),
      LedgerEntry.aggregate([
        { $match: { isReversed: false, accountCode: { $in: ['1001', '1002'] }, ...dateRangeMatch(req.query.from, req.query.to) } },
        { $group: { _id: '$accountCode', debit: { $sum: '$debit' }, credit: { $sum: '$credit' } } },
      ]),
    ]);

    let running = 0;
    const rows = entries.map((e) => {
      running = Math.round((running + e.debit - e.credit) * 100) / 100;
      return { ...e, runningBalance: running };
    }).reverse();

    const cashDoc = totalsAgg.find((t) => t._id === '1001') || { debit: 0, credit: 0 };
    const bankDoc = totalsAgg.find((t) => t._id === '1002') || { debit: 0, credit: 0 };

    res.json({
      summary: {
        cashBalance: Math.round((cashDoc.debit - cashDoc.credit) * 100) / 100,
        bankBalance: Math.round((bankDoc.debit - bankDoc.credit) * 100) / 100,
      },
      rows,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/bill-profit', requirePermission('reports', 'view'), async (req, res, next) => {
  try {
    const match = {
      voucherType: 'sales',
      status: 'posted',
      ...dateRangeMatch(req.query.from, req.query.to),
    };
    const [sales, items] = await Promise.all([
      Voucher.find(match).sort({ date: -1, createdAt: -1 }).limit(1000).lean(),
      Item.find().select('purchasePrice gstRate taxInclusive').lean(),
    ]);

    const itemMap = new Map(items.map((i) => [String(i._id), i]));
    const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

    let totalSales = 0;
    let totalCost = 0;
    const rows = sales.map((v) => {
      let billCost = 0;
      for (const line of v.items || []) {
        const dbItem = itemMap.get(String(line.itemId));
        let unitCost = Number(dbItem?.purchasePrice || 0);
        const gstRate = Number(dbItem?.gstRate ?? line.gstRate ?? 0);
        if (dbItem?.taxInclusive && gstRate > 0) {
          unitCost = unitCost / (1 + gstRate / 100);
        }
        const qtyBase = Number(line.stockQty ?? line.qty ?? 0);
        billCost = r2(billCost + qtyBase * unitCost);
      }
      const taxableSale = r2(v.taxableTotal || 0);
      const profit = r2(taxableSale - billCost);
      const marginPct = taxableSale > 0 ? r2((profit / taxableSale) * 100) : 0;

      totalSales = r2(totalSales + taxableSale);
      totalCost = r2(totalCost + billCost);

      return {
        _id: v._id,
        voucherNo: v.voucherNo,
        date: v.date,
        partyName: v.partyName,
        itemCount: (v.items || []).length,
        purchaseCost: billCost,
        taxableSale,
        profit,
        marginPct,
        taxTotal: r2(v.taxTotal || 0),
        grandTotal: r2(v.grandTotal || 0),
      };
    });

    const totalProfit = r2(totalSales - totalCost);
    const avgMarginPct = totalSales > 0 ? r2((totalProfit / totalSales) * 100) : 0;

    res.json({
      summary: { totalSales, totalCost, totalProfit, avgMarginPct },
      rows,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', requirePermission('auditLogs', 'view'), async (req, res, next) => {
  try {
    const match = dateRangeMatch(req.query.from, req.query.to, 'createdAt');
    const logs = await AuditLog.find(match).sort({ createdAt: -1 }).limit(300).lean();
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

function computeIncomeTaxEstimate(businessType, netProfit, taxableTurnover) {
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const profit = Math.max(0, r2(netProfit));
  let regimeLabel = 'Company Sec 115BAA (22% + 10% Surcharge + 4% Cess)';
  let baseTax = 0;
  let surcharge = 0;
  let note = '';

  if (businessType === 'partnership' || businessType === 'llp') {
    regimeLabel = 'Partnership / LLP Flat 30% + 4% Cess';
    baseTax = r2(profit * 0.3);
    surcharge = profit > 10_000_000 ? r2(baseTax * 0.12) : 0;
    note = 'Flat 30% income tax under Indian Income Tax Act (+ 12% surcharge if taxable income exceeds ₹1 Cr).';
  } else if (businessType === 'proprietorship' || businessType === 'other') {
    regimeLabel = 'Sole Proprietor / Individual (New Regime FY Slabs)';
    if (profit <= 1_200_000) {
      baseTax = 0;
      note = 'Taxable profit is up to ₹12,00,000 (eligible for Section 87A rebate under New Tax Regime).';
    } else {
      const slabs = [
        [400_000, 0],
        [400_000, 0.05],
        [400_000, 0.1],
        [400_000, 0.15],
        [400_000, 0.2],
        [400_000, 0.25],
        [Infinity, 0.3],
      ];
      let rem = profit;
      for (const [cap, rate] of slabs) {
        if (rem <= 0) break;
        const slice = Math.min(rem, cap);
        baseTax = r2(baseTax + slice * rate);
        rem -= slice;
      }
      note = `Progressive New Regime slabs applied. Sec 44AD presumptive reference (6% of turnover ₹${Math.round(taxableTurnover)} = ₹${Math.round(taxableTurnover * 0.06)}) may apply if eligible.`;
    }
  } else {
    regimeLabel = 'Domestic Company u/s 115BAA (22% + 10% Surcharge + 4% Cess)';
    baseTax = r2(profit * 0.22);
    surcharge = r2(baseTax * 0.1);
    note = 'Effective tax rate ~25.17% under Section 115BAA for domestic Pvt. Ltd. / OPC / Public companies.';
  }

  const cess = r2((baseTax + surcharge) * 0.04);
  const totalEstimatedTax = r2(baseTax + surcharge + cess);
  const effectiveRatePct = profit > 0 ? r2((totalEstimatedTax / profit) * 100) : 0;

  return {
    businessType,
    regimeLabel,
    taxableProfit: profit,
    baseTax,
    surcharge,
    cess,
    totalEstimatedTax,
    effectiveRatePct,
    note,
    advanceTaxSchedule: [
      { installment: 'By 15 June (15%)', cumulativePct: 15, amount: r2(totalEstimatedTax * 0.15) },
      { installment: 'By 15 September (45%)', cumulativePct: 45, amount: r2(totalEstimatedTax * 0.45) },
      { installment: 'By 15 December (75%)', cumulativePct: 75, amount: r2(totalEstimatedTax * 0.75) },
      { installment: 'By 15 March (100%)', cumulativePct: 100, amount: totalEstimatedTax },
    ],
  };
}

router.get('/tax-overview', requirePermission('reports', 'view'), async (req, res, next) => {
  try {
    const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
    const voucherDateMatch = dateRangeMatch(req.query.from, req.query.to, 'date');
    const salaryDateMatch = dateRangeMatch(req.query.from, req.query.to, 'payDate');

    const [biz, vouchers, expenses, accounts, ledgerSums, salaries] = await Promise.all([
      BusinessSettings.findOne({ singletonKey: 'default' }).lean(),
      Voucher.find({
        status: 'posted',
        voucherType: { $in: ['sales', 'credit_note', 'purchase', 'debit_note'] },
        ...voucherDateMatch,
      }).lean(),
      Expense.find({ status: 'posted', gstApplicable: true, ...voucherDateMatch }).lean(),
      Account.find({ nature: { $in: ['Income', 'Expense'] } }).lean(),
      LedgerEntry.aggregate([
        { $match: { isReversed: false, ...voucherDateMatch } },
        { $group: { _id: '$accountCode', debit: { $sum: '$debit' }, credit: { $sum: '$credit' } } },
      ]),
      SalaryRun.find({ status: 'paid', ...salaryDateMatch }).sort({ payDate: -1 }).lean(),
    ]);

    // 1. GST Overview (Sales, Credit Notes, Purchases, Debit Notes, GST Expenses)
    let outTaxable = 0, outCgst = 0, outSgst = 0, outIgst = 0, rcmTax = 0;
    let purTaxable = 0, purCgst = 0, purSgst = 0, purIgst = 0;
    let expTaxable = 0, expCgst = 0, expSgst = 0;

    for (const v of vouchers) {
      if (v.voucherType === 'sales' || v.voucherType === 'credit_note') {
        const s = v.voucherType === 'credit_note' ? -1 : 1;
        outTaxable += s * (v.taxableTotal || 0);
        outCgst += s * (v.cgstTotal || 0);
        outSgst += s * (v.sgstTotal || 0);
        outIgst += s * (v.igstTotal || 0);
        if (v.isReverseCharge) rcmTax += s * (v.taxTotal || 0);
      } else {
        const s = v.voucherType === 'debit_note' ? -1 : 1;
        purTaxable += s * (v.taxableTotal || 0);
        purCgst += s * (v.cgstTotal || 0);
        purSgst += s * (v.sgstTotal || 0);
        purIgst += s * (v.igstTotal || 0);
        if (v.isReverseCharge) rcmTax += s * (v.taxTotal || 0);
      }
    }

    for (const exp of expenses) {
      const gstAmt = Number(exp.gstAmount || 0);
      if (gstAmt <= 0) continue;
      expTaxable += Number(exp.amount || 0);
      const half = r2(gstAmt / 2);
      expCgst += half;
      expSgst += r2(gstAmt - half);
    }

    const totalInCgst = r2(purCgst + expCgst);
    const totalInSgst = r2(purSgst + expSgst);
    const totalInIgst = r2(purIgst);
    const netCgst = r2(outCgst - totalInCgst);
    const netSgst = r2(outSgst - totalInSgst);
    const netIgst = r2(outIgst - totalInIgst);

    // 2. P&L for Income Tax Estimation
    const ledgerMap = new Map(ledgerSums.map((x) => [x._id, x]));
    let totalIncome = 0;
    let totalExpense = 0;
    for (const acc of accounts) {
      const s = ledgerMap.get(acc.code) || { debit: 0, credit: 0 };
      if (acc.nature === 'Income') totalIncome += r2(s.credit - s.debit);
      else if (acc.nature === 'Expense') totalExpense += r2(s.debit - s.credit);
    }
    totalIncome = r2(totalIncome);
    totalExpense = r2(totalExpense);
    const netProfit = r2(totalIncome - totalExpense);
    const businessType = biz?.businessType || 'pvt_ltd';
    const incomeTax = {
      totalIncome,
      totalExpense,
      netProfit,
      ...computeIncomeTaxEstimate(businessType, netProfit, r2(outTaxable)),
    };

    // 3. Payroll Statutory Summary
    let pfEmp = 0, pfEr = 0, esiEmp = 0, esiEr = 0, ptTotal = 0, tdsTotal = 0;
    const payrollRows = salaries.map((s) => {
      pfEmp += Number(s.pfEmployee || 0);
      pfEr += Number(s.employerPf || 0);
      esiEmp += Number(s.esiEmployee || 0);
      esiEr += Number(s.employerEsi || 0);
      ptTotal += Number(s.professionalTax || 0);
      tdsTotal += Number(s.tds || 0);
      return {
        _id: s._id,
        salaryNo: s.salaryNo,
        month: s.month,
        payDate: s.payDate,
        employeeName: s.employeeName,
        empCode: s.empCode,
        grossPay: r2(s.grossPay),
        pfTotal: r2((s.pfEmployee || 0) + (s.employerPf || 0)),
        esiTotal: r2((s.esiEmployee || 0) + (s.employerEsi || 0)),
        professionalTax: r2(s.professionalTax || 0),
        tds: r2(s.tds || 0),
        totalStatutory: r2((s.pfEmployee || 0) + (s.employerPf || 0) + (s.esiEmployee || 0) + (s.employerEsi || 0) + (s.professionalTax || 0) + (s.tds || 0)),
      };
    });

    res.json({
      business: {
        companyName: biz?.companyName || '',
        businessType,
        gstin: biz?.gstin || '',
        pan: biz?.pan || '',
        cin: biz?.cin || '',
        enableGst: biz?.enableGst !== false,
      },
      gst: {
        output: { taxable: r2(outTaxable), cgst: r2(outCgst), sgst: r2(outSgst), igst: r2(outIgst), total: r2(outCgst + outSgst + outIgst) },
        inputPurchases: { taxable: r2(purTaxable), cgst: r2(purCgst), sgst: r2(purSgst), igst: r2(purIgst), total: r2(purCgst + purSgst + purIgst) },
        inputExpenses: { taxable: r2(expTaxable), cgst: r2(expCgst), sgst: r2(expSgst), igst: 0, total: r2(expCgst + expSgst) },
        inputTotal: { cgst: totalInCgst, sgst: totalInSgst, igst: totalInIgst, total: r2(totalInCgst + totalInSgst + totalInIgst) },
        netPayable: { cgst: netCgst, sgst: netSgst, igst: netIgst, total: r2(netCgst + netSgst + netIgst) },
        rcmTax: r2(rcmTax),
      },
      incomeTax,
      payrollStatutory: {
        pfEmployee: r2(pfEmp),
        employerPf: r2(pfEr),
        pfTotal: r2(pfEmp + pfEr),
        esiEmployee: r2(esiEmp),
        employerEsi: r2(esiEr),
        esiTotal: r2(esiEmp + esiEr),
        professionalTax: r2(ptTotal),
        tds: r2(tdsTotal),
        grandTotal: r2(pfEmp + pfEr + esiEmp + esiEr + ptTotal + tdsTotal),
        rows: payrollRows,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
