import Account from '../models/Account.js';
import LedgerEntry from '../models/LedgerEntry.js';
import Party from '../models/Party.js';
import { DEFAULT_ACCOUNTS } from '../config/constants.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

let accountsEnsured = false;

export async function ensureChartOfAccounts() {
  if (accountsEnsured) return;
  const count = await Account.countDocuments();
  if (count >= DEFAULT_ACCOUNTS.length) {
    accountsEnsured = true;
    return;
  }
  await Account.bulkWrite(
    DEFAULT_ACCOUNTS.map((acc) => ({
      updateOne: {
        filter: { code: acc.code },
        update: { $setOnInsert: acc },
        upsert: true,
      },
    })),
    { ordered: false }
  );
  accountsEnsured = true;
}

async function getAccountMap() {
  await ensureChartOfAccounts();
  const accounts = await Account.find().lean();
  const map = new Map();
  for (const a of accounts) map.set(a.code, a);
  return map;
}

function buildRow({ date, voucherType, voucherId, voucherNo, accountMap, code, partyId = null, debit = 0, credit = 0, narration = '', createdBy = null }) {
  const acc = accountMap.get(code);
  return {
    date,
    voucherType,
    voucherId,
    voucherNo,
    accountCode: code,
    accountName: acc?.name || code,
    partyId,
    debit: round2(debit),
    credit: round2(credit),
    narration,
    createdBy,
  };
}

export async function reverseVoucherLedger(voucherId) {
  await LedgerEntry.updateMany({ voucherId, isReversed: false }, { $set: { isReversed: true } });
}

export async function postVoucherLedger(voucher, userId = null) {
  if (voucher.voucherType === 'estimate' || voucher.voucherType === 'transfer' || voucher.status !== 'posted') {
    return;
  }

  const accountMap = await getAccountMap();
  const rows = [];
  const base = {
    date: voucher.date,
    voucherType: voucher.voucherType,
    voucherId: voucher._id,
    voucherNo: voucher.voucherNo,
    accountMap,
    narration: `${voucher.voucherType.toUpperCase()} - ${voucher.partyName || ''}`.trim(),
    createdBy: userId,
  };

  const addRoundOff = (isCreditPositive) => {
    if (!voucher.roundOff || voucher.roundOff === 0) return;
    const absRound = Math.abs(voucher.roundOff);
    const creditSide = isCreditPositive ? voucher.roundOff > 0 : voucher.roundOff < 0;
    rows.push(
      buildRow({
        ...base,
        code: '5300',
        debit: creditSide ? 0 : absRound,
        credit: creditSide ? absRound : 0,
      })
    );
  };

  if (voucher.voucherType === 'sales') {
    rows.push(buildRow({ ...base, code: '1100', partyId: voucher.partyId, debit: voucher.grandTotal }));
    if (voucher.taxableTotal > 0) rows.push(buildRow({ ...base, code: '4001', credit: voucher.taxableTotal }));
    if (voucher.additionalCharges > 0) rows.push(buildRow({ ...base, code: '4003', credit: voucher.additionalCharges }));
    if (voucher.cgstTotal > 0) rows.push(buildRow({ ...base, code: '2201', credit: voucher.cgstTotal }));
    if (voucher.sgstTotal > 0) rows.push(buildRow({ ...base, code: '2202', credit: voucher.sgstTotal }));
    if (voucher.igstTotal > 0) rows.push(buildRow({ ...base, code: '2203', credit: voucher.igstTotal }));
    addRoundOff(true);
    if (voucher.partyId) await Party.findByIdAndUpdate(voucher.partyId, { $inc: { currentBalance: voucher.grandTotal } });
  } else if (voucher.voucherType === 'credit_note') {
    rows.push(buildRow({ ...base, code: '1100', partyId: voucher.partyId, credit: voucher.grandTotal }));
    if (voucher.taxableTotal > 0) rows.push(buildRow({ ...base, code: '4002', debit: voucher.taxableTotal }));
    if (voucher.additionalCharges > 0) rows.push(buildRow({ ...base, code: '4003', debit: voucher.additionalCharges }));
    if (voucher.cgstTotal > 0) rows.push(buildRow({ ...base, code: '2201', debit: voucher.cgstTotal }));
    if (voucher.sgstTotal > 0) rows.push(buildRow({ ...base, code: '2202', debit: voucher.sgstTotal }));
    if (voucher.igstTotal > 0) rows.push(buildRow({ ...base, code: '2203', debit: voucher.igstTotal }));
    addRoundOff(false);
    if (voucher.partyId) await Party.findByIdAndUpdate(voucher.partyId, { $inc: { currentBalance: -voucher.grandTotal } });
  } else if (voucher.voucherType === 'purchase') {
    rows.push(buildRow({ ...base, code: '2100', partyId: voucher.partyId, credit: voucher.grandTotal }));
    if (voucher.taxableTotal > 0) rows.push(buildRow({ ...base, code: '5001', debit: voucher.taxableTotal }));
    if (voucher.additionalCharges > 0) rows.push(buildRow({ ...base, code: '5100', debit: voucher.additionalCharges }));
    if (voucher.cgstTotal > 0) rows.push(buildRow({ ...base, code: '1301', debit: voucher.cgstTotal }));
    if (voucher.sgstTotal > 0) rows.push(buildRow({ ...base, code: '1302', debit: voucher.sgstTotal }));
    if (voucher.igstTotal > 0) rows.push(buildRow({ ...base, code: '1303', debit: voucher.igstTotal }));
    addRoundOff(false);
    if (voucher.partyId) await Party.findByIdAndUpdate(voucher.partyId, { $inc: { currentBalance: -voucher.grandTotal } });
  } else if (voucher.voucherType === 'debit_note') {
    rows.push(buildRow({ ...base, code: '2100', partyId: voucher.partyId, debit: voucher.grandTotal }));
    if (voucher.taxableTotal > 0) rows.push(buildRow({ ...base, code: '5002', credit: voucher.taxableTotal }));
    if (voucher.additionalCharges > 0) rows.push(buildRow({ ...base, code: '5100', credit: voucher.additionalCharges }));
    if (voucher.cgstTotal > 0) rows.push(buildRow({ ...base, code: '1301', credit: voucher.cgstTotal }));
    if (voucher.sgstTotal > 0) rows.push(buildRow({ ...base, code: '1302', credit: voucher.sgstTotal }));
    if (voucher.igstTotal > 0) rows.push(buildRow({ ...base, code: '1303', credit: voucher.igstTotal }));
    addRoundOff(true);
    if (voucher.partyId) await Party.findByIdAndUpdate(voucher.partyId, { $inc: { currentBalance: voucher.grandTotal } });
  }

  if (rows.length > 0) {
    await LedgerEntry.insertMany(rows);
  }
}

export async function postPaymentLedger(payment, userId = null) {
  const accountMap = await getAccountMap();
  const cashOrBankCode = payment.paymentMode === 'cash' ? '1001' : '1002';
  const base = {
    date: payment.date,
    voucherType: payment.paymentType,
    voucherId: payment._id,
    voucherNo: payment.paymentNo,
    accountMap,
    narration: `${payment.paymentType === 'payment_in' ? 'Receipt from' : 'Paid to'} ${payment.partyName} (${payment.paymentMode})`,
    createdBy: userId,
  };

  if (payment.paymentType === 'payment_in') {
    await LedgerEntry.insertMany([
      buildRow({ ...base, code: cashOrBankCode, debit: payment.amount }),
      buildRow({ ...base, code: '1100', partyId: payment.partyId, credit: payment.amount }),
    ]);
    await Party.findByIdAndUpdate(payment.partyId, { $inc: { currentBalance: -payment.amount } });
  } else {
    await LedgerEntry.insertMany([
      buildRow({ ...base, code: '2100', partyId: payment.partyId, debit: payment.amount }),
      buildRow({ ...base, code: cashOrBankCode, credit: payment.amount }),
    ]);
    await Party.findByIdAndUpdate(payment.partyId, { $inc: { currentBalance: payment.amount } });
  }
}

export async function postExpenseLedger(expense, userId = null) {
  if (expense.status !== 'posted') return;
  const accountMap = await getAccountMap();
  const cashOrBankCode = expense.paymentMode === 'cash' ? '1001' : '1002';
  const base = {
    date: expense.date,
    voucherType: 'expense',
    voucherId: expense._id,
    voucherNo: expense.expenseNo,
    accountMap,
    narration: `Expense: ${expense.category}${expense.vendorName ? ' - ' + expense.vendorName : ''}`,
    createdBy: userId,
  };

  const rows = [
    buildRow({ ...base, code: '5100', debit: expense.amount }),
    buildRow({ ...base, code: cashOrBankCode, credit: expense.totalAmount }),
  ];

  if (expense.gstApplicable && expense.gstAmount > 0) {
    const half = round2(expense.gstAmount / 2);
    const otherHalf = round2(expense.gstAmount - half);
    rows.push(buildRow({ ...base, code: '1301', debit: half }));
    rows.push(buildRow({ ...base, code: '1302', debit: otherHalf }));
  }

  await LedgerEntry.insertMany(rows);
}

export async function postSalaryLedger(salaryRun, userId = null) {
  if (salaryRun.status !== 'paid') return;
  const accountMap = await getAccountMap();
  const cashOrBankCode = salaryRun.paymentMode === 'cash' ? '1001' : '1002';
  const base = {
    date: salaryRun.payDate,
    voucherType: 'salary',
    voucherId: salaryRun._id,
    voucherNo: salaryRun.salaryNo,
    accountMap,
    narration: `Salary ${salaryRun.month} - ${salaryRun.employeeName}`,
    createdBy: userId,
  };

  const empPf = round2(salaryRun.pfEmployee || 0);
  const erPf = round2(salaryRun.employerPf || 0);
  const empEsi = round2(salaryRun.esiEmployee || 0);
  const erEsi = round2(salaryRun.employerEsi || 0);
  const ptTds = round2((salaryRun.professionalTax || 0) + (salaryRun.tds || 0));
  const otherDed = round2(salaryRun.deductions || 0);
  const advRec = round2(salaryRun.advanceRecovered || 0);
  const totalDebit = round2(salaryRun.grossPay + erPf + erEsi);

  const rows = [
    buildRow({ ...base, code: '5200', debit: totalDebit }),
    buildRow({ ...base, code: cashOrBankCode, credit: salaryRun.netPay }),
  ];

  if (empPf + erPf > 0) rows.push(buildRow({ ...base, code: '2301', credit: round2(empPf + erPf) }));
  if (empEsi + erEsi > 0) rows.push(buildRow({ ...base, code: '2302', credit: round2(empEsi + erEsi) }));
  if (ptTds > 0) rows.push(buildRow({ ...base, code: '2303', credit: ptTds }));
  if (advRec > 0) rows.push(buildRow({ ...base, code: '1150', credit: advRec }));
  if (otherDed > 0) rows.push(buildRow({ ...base, code: '5100', credit: otherDed }));

  await LedgerEntry.insertMany(rows);
}

export async function postSalaryAdvanceLedger({ advanceId, advanceNo, date, employeeName, amount, paymentMode, userId = null }) {
  const accountMap = await getAccountMap();
  const cashOrBankCode = paymentMode === 'cash' ? '1001' : '1002';
  const base = {
    date,
    voucherType: 'salary',
    voucherId: advanceId,
    voucherNo: advanceNo,
    accountMap,
    narration: `Salary Advance to ${employeeName}`,
    createdBy: userId,
  };

  await LedgerEntry.insertMany([
    buildRow({ ...base, code: '1150', debit: amount }),
    buildRow({ ...base, code: cashOrBankCode, credit: amount }),
  ]);
}
