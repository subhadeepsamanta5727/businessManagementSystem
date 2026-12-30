import { formatCurrency, formatDate, numberToIndianWords } from '../../utils/format';

export default function PaymentReceiptRenderer({
  payment,
  party,
  business,
  paperSize = 'A4',
  includeProof = true,
}) {
  if (!payment) return null;

  const b = business || {};
  const sym = b.currencySymbol || '₹';
  const isReceipt = payment.paymentType === 'payment_in';
  const accent = isReceipt ? '#047857' : '#1e3a8a';
  const tintBg = isReceipt ? '#ecfdf5' : '#eff6ff';
  const borderCol = '#cbd5e1';

  const allocations = payment.allocations || [];
  const totalApplied = allocations.reduce((s, a) => s + Number(a.amountApplied || 0), 0);
  const onAccountAmt = Math.max(0, Math.round((Number(payment.amount || 0) - totalApplied) * 100) / 100);

  const width = paperSize === 'A5' ? '148mm' : '210mm';
  const minHeight = paperSize === 'A5' ? '210mm' : '297mm';

  return (
    <div
      className="print-only-sheet relative bg-white text-slate-900 mx-auto shadow-lg overflow-hidden flex flex-col"
      style={{
        width,
        minHeight,
        padding: '10mm',
        fontFamily: `'Inter', sans-serif`,
        fontSize: paperSize === 'A5' ? '9pt' : '10pt',
        lineHeight: 1.4,
      }}
    >
      {payment.status === 'cancelled' && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0 opacity-10"
        >
          <span className="text-6xl font-black uppercase tracking-widest -rotate-30 text-red-600">
            CANCELLED
          </span>
        </div>
      )}

      <div className="relative z-10 flex flex-col justify-between flex-1" style={{ border: `1.5px solid ${borderCol}` }}>
        <div>
          {/* Banner */}
          <div
            className="flex items-center justify-between px-3.5 py-2 text-[10px] font-bold uppercase tracking-wider text-white"
            style={{ backgroundColor: accent }}
          >
            <span className="text-xs tracking-wide">
              {isReceipt ? 'PAYMENT RECEIPT' : 'PAYMENT VOUCHER'}
            </span>
            <span>ORIGINAL FOR PARTY</span>
          </div>

          {/* Company Header */}
          <div className="p-3.5 flex items-center gap-3.5" style={{ borderBottom: `1px solid ${borderCol}` }}>
            {b.logoDataUrl && (
              <img src={b.logoDataUrl} alt="Company Logo" className="h-14 object-contain shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-extrabold uppercase tracking-tight" style={{ color: accent }}>
                {b.companyName || 'Company Name'}
              </h2>
              {b.address && <p className="text-[10.5px] text-slate-600 mt-0.5">{b.address}</p>}
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-700 mt-1">
                {b.gstin && <span><strong>GSTIN:</strong> {b.gstin}</span>}
                {b.pan && <span><strong>PAN:</strong> {b.pan}</span>}
                {b.phone && <span><strong>Ph:</strong> {b.phone}</span>}
                {b.email && <span><strong>Email:</strong> {b.email}</span>}
              </div>
            </div>
          </div>

          {/* Party & Receipt Metadata */}
          <div className="grid grid-cols-12" style={{ borderBottom: `1px solid ${borderCol}` }}>
            <div className="col-span-7 p-3" style={{ borderRight: `1px solid ${borderCol}` }}>
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                {isReceipt ? 'Received With Thanks From' : 'Paid To'}
              </p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">{payment.partyName}</p>
              {party?.billingAddress && <p className="text-[10.5px] text-slate-600 mt-0.5">{party.billingAddress}</p>}
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-700 mt-1">
                {party?.gstin && <span><strong>GSTIN:</strong> {party.gstin}</span>}
                {party?.phone && <span><strong>Ph:</strong> {party.phone}</span>}
              </div>
              {party && (
                <p className="text-[10px] mt-1.5 text-slate-600">
                  <strong>Current Party Balance:</strong>{' '}
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(Math.abs(party.currentBalance || 0), sym)}{' '}
                    {(party.currentBalance || 0) >= 0 ? 'Dr' : 'Cr'}
                  </span>
                </p>
              )}
            </div>

            <div className="col-span-5 p-3 text-[10.5px] space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">{isReceipt ? 'Receipt No:' : 'Voucher No:'}</span>
                <span className="font-mono font-bold text-slate-900">{payment.paymentNo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Date:</span>
                <span className="font-medium">{formatDate(payment.date)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Payment Mode:</span>
                <span
                  className="px-2 py-0.5 rounded text-[9.5px] font-bold uppercase"
                  style={{ backgroundColor: tintBg, color: accent }}
                >
                  {payment.paymentMode}
                </span>
              </div>
              {payment.referenceNo && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Ref / UTR No:</span>
                  <span className="font-mono">{payment.referenceNo}</span>
                </div>
              )}
              {payment.upiId && (
                <div className="flex justify-between">
                  <span className="text-slate-500">UPI ID:</span>
                  <span className="font-mono">{payment.upiId}</span>
                </div>
              )}
            </div>
          </div>

          {/* Highlighted Amount Box */}
          <div className="grid grid-cols-12 items-stretch" style={{ borderBottom: `1px solid ${borderCol}`, backgroundColor: tintBg }}>
            <div className="col-span-8 p-3" style={{ borderRight: `1px solid ${borderCol}` }}>
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                Sum of Amount (In Words)
              </p>
              <p className="font-bold text-slate-900 mt-0.5">{numberToIndianWords(payment.amount)}</p>
              {payment.notes && (
                <p className="text-[10px] text-slate-600 mt-1">
                  <strong>Remarks:</strong> {payment.notes}
                </p>
              )}
            </div>
            <div className="col-span-4 p-3 flex flex-col justify-center items-end text-right">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                Total {isReceipt ? 'Received' : 'Paid'}
              </span>
              <span className="text-xl font-extrabold tabular-nums mt-0.5" style={{ color: accent }}>
                {formatCurrency(payment.amount, sym)}
              </span>
            </div>
          </div>

          {/* Bill-by-Bill Settlement Table */}
          <div className="p-3.5 space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {isReceipt ? 'Sales Invoice-Wise Settlement Details' : 'Purchase Bill Settlement Details'}
            </p>
            <table className="w-full border-collapse text-[10.5px]">
              <thead>
                <tr style={{ backgroundColor: '#f8fafc' }}>
                  <th className="px-2 py-1.5 text-center border" style={{ borderColor: borderCol, width: '34px' }}>#</th>
                  <th className="px-2 py-1.5 text-left border" style={{ borderColor: borderCol }}>Invoice / Bill No</th>
                  <th className="px-2 py-1.5 text-left border" style={{ borderColor: borderCol }}>Bill Date</th>
                  <th className="px-2 py-1.5 text-right border" style={{ borderColor: borderCol }}>Bill Total</th>
                  <th className="px-2 py-1.5 text-right border" style={{ borderColor: borderCol }}>Paid Now</th>
                  <th className="px-2 py-1.5 text-right border" style={{ borderColor: borderCol }}>Balance Due</th>
                </tr>
              </thead>
              <tbody>
                {allocations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-3 text-center border text-slate-600" style={{ borderColor: borderCol }}>
                      Recorded as <strong>On-Account / Advance</strong> ({formatCurrency(payment.amount, sym)})
                    </td>
                  </tr>
                ) : (
                  allocations.map((a, idx) => {
                    const v = a.voucherId && typeof a.voucherId === 'object' ? a.voucherId : null;
                    return (
                      <tr key={idx}>
                        <td className="px-2 py-1.5 text-center border" style={{ borderColor: borderCol }}>{idx + 1}</td>
                        <td className="px-2 py-1.5 border font-mono font-semibold" style={{ borderColor: borderCol }}>{a.voucherNo}</td>
                        <td className="px-2 py-1.5 border" style={{ borderColor: borderCol }}>{v?.date ? formatDate(v.date) : '-'}</td>
                        <td className="px-2 py-1.5 text-right border tabular-nums" style={{ borderColor: borderCol }}>
                          {v?.grandTotal !== undefined ? formatCurrency(v.grandTotal, sym) : '-'}
                        </td>
                        <td className="px-2 py-1.5 text-right border font-bold tabular-nums" style={{ borderColor: borderCol, color: accent }}>
                          {formatCurrency(a.amountApplied, sym)}
                        </td>
                        <td className="px-2 py-1.5 text-right border tabular-nums" style={{ borderColor: borderCol }}>
                          {v?.balanceAmount !== undefined ? formatCurrency(v.balanceAmount, sym) : '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
                {onAccountAmt > 0 && allocations.length > 0 && (
                  <tr>
                    <td colSpan={4} className="px-2 py-1.5 text-right border font-medium text-slate-600" style={{ borderColor: borderCol }}>
                      On-Account / Advance Balance
                    </td>
                    <td className="px-2 py-1.5 text-right border font-semibold tabular-nums" style={{ borderColor: borderCol }}>
                      {formatCurrency(onAccountAmt, sym)}
                    </td>
                    <td className="px-2 py-1.5 text-right border" style={{ borderColor: borderCol }}>-</td>
                  </tr>
                )}
                <tr className="font-bold" style={{ backgroundColor: '#f8fafc' }}>
                  <td colSpan={4} className="px-2 py-1.5 text-right border" style={{ borderColor: borderCol }}>
                    Total {isReceipt ? 'Received' : 'Paid'}
                  </td>
                  <td className="px-2 py-1.5 text-right border tabular-nums" style={{ borderColor: borderCol, color: accent }}>
                    {formatCurrency(payment.amount, sym)}
                  </td>
                  <td className="px-2 py-1.5 border" style={{ borderColor: borderCol }}></td>
                </tr>
              </tbody>
            </table>

            {includeProof && payment.proofImageDataUrl && (
              <div className="pt-3">
                <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Attached Transaction Proof
                </p>
                <img
                  src={payment.proofImageDataUrl}
                  alt="Transaction proof"
                  className="max-h-48 border rounded object-contain p-1 bg-slate-50"
                  style={{ borderColor: borderCol }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Footer Signatory */}
        <div className="print-avoid-break grid grid-cols-12 p-3.5 pt-4" style={{ borderTop: `1px solid ${borderCol}` }}>
          <div className="col-span-7 flex flex-col justify-end text-[9.5px] text-slate-500 space-y-1">
            <p className="font-semibold text-slate-700">Note:</p>
            <p>• Cheques / bank transfers are subject to realization.</p>
            <p>• This is a computer-generated {isReceipt ? 'payment receipt' : 'payment voucher'}.</p>
          </div>
          <div className="col-span-5 flex flex-col items-end text-right">
            <p className="text-[10px] font-bold text-slate-800">For {b.companyName || 'Company'}</p>
            <div className="my-2 flex items-center gap-2 min-h-[44px]">
              {b.stampDataUrl && <img src={b.stampDataUrl} alt="Stamp" className="h-11 object-contain opacity-85" />}
              {b.signatureDataUrl && <img src={b.signatureDataUrl} alt="Signature" className="h-11 object-contain" />}
            </div>
            <p className="text-[10px] font-semibold border-t pt-1 w-40" style={{ borderColor: borderCol }}>
              Authorized Signatory
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
