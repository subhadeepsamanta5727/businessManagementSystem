import { useEffect, useRef, useState } from 'react';
import { Copy, Download, FileText, Mail, MessageCircle, Printer, Share2 } from 'lucide-react';
import Modal from '../Common/Modal';
import A4InvoiceRenderer from './A4InvoiceRenderer';
import PreviewViewport from './PreviewViewport';
import { api } from '../../services/api';
import { useToast } from '../Common/Toast';
import { formatCurrency, formatDate } from '../../utils/format';
import { canNativeSharePdf, sharePdfDocument } from '../../utils/pdfShare';

export default function PrintModal({ open, onClose, voucher, party = null }) {
  const { pushToast } = useToast();
  const sheetsContainerRef = useRef(null);

  const [templates, setTemplates] = useState([]);
  const [business, setBusiness] = useState(null);
  const [partyInfo, setPartyInfo] = useState(party);
  const [selectedId, setSelectedId] = useState('');
  const [paperOverride, setPaperOverride] = useState('');
  const [twoCopies, setTwoCopies] = useState(true);
  const [copyLabel, setCopyLabel] = useState('ORIGINAL FOR RECIPIENT');
  const [zoom, setZoom] = useState(0.9);
  const [exporting, setExporting] = useState('');
  const [pdfNotice, setPdfNotice] = useState(null);
  const supportsFileShare = canNativeSharePdf();

  useEffect(() => {
    setPartyInfo(party);
    setPdfNotice(null);
  }, [party, open]);

  useEffect(() => {
    if (!open || !voucher) return;
    Promise.all([
      api.get('/api/invoice-templates'),
      api.get('/api/settings/business'),
      !party && voucher.partyId ? api.get('/api/parties').catch(() => null) : Promise.resolve(null),
    ])
      .then(([tRes, bRes, pRes]) => {
        const list = tRes.templates || [];
        setTemplates(list);
        setBusiness(bRes.businessSettings);
        setTwoCopies(bRes.businessSettings?.enableDuplicateCopy !== false);
        if (!party && pRes?.parties) {
          const found = pRes.parties.find((x) => String(x._id) === String(voucher.partyId));
          if (found) setPartyInfo(found);
        }
        const match =
          list.find((t) => String(t._id) === String(voucher.templateId)) ||
          list.find((t) => (t.isDefaultFor || []).includes(voucher.voucherType)) ||
          list[0];
        if (match) {
          setSelectedId(match._id);
          setPaperOverride(match.paperSize);
        }
      })
      .catch(() => {});
  }, [open, voucher, party]);

  const activeTemplate = templates.find((t) => t._id === selectedId);
  const copiesToRender = twoCopies
    ? ['ORIGINAL FOR RECIPIENT', 'DUPLICATE FOR TRANSPORTER']
    : [copyLabel];

  const itemsCount = voucher?.items?.length || 0;
  const perPage = paperOverride !== 'THERMAL_80' ? Number(activeTemplate?.itemsPerPage || 0) : 0;
  const pagesPerCopy = perPage > 0 && itemsCount > perPage ? Math.ceil(itemsCount / perPage) : 1;
  const totalPages = copiesToRender.length * pagesPerCopy;

  const handlePdfAction = async (channel) => {
    if (!voucher || !sheetsContainerRef.current) return;
    setExporting(channel);
    try {
      const sym = business?.currencySymbol || '₹';
      const company = (business?.companyName || 'Our Company').replace(/\.+$/, '');
      const docTypeLabel =
        voucher.voucherType === 'estimate'
          ? 'Estimate / Quotation'
          : voucher.voucherType === 'credit_note'
          ? 'Credit Note'
          : voucher.voucherType === 'purchase'
          ? 'Purchase Bill'
          : voucher.voucherType === 'debit_note'
          ? 'Debit Note'
          : 'Tax Invoice';

      const summaryLines = [
        `Hello ${voucher.partyName || 'Customer'},`,
        ``,
        `Sharing ${docTypeLabel} *${voucher.voucherNo}* from *${company}*.`,
        `Date: ${formatDate(voucher.date)}`,
        `Total Amount: ${formatCurrency(voucher.grandTotal, sym)}`,
        voucher.balanceAmount > 0 ? `Balance Due: ${formatCurrency(voucher.balanceAmount, sym)}` : null,
        ``,
        `Thank you for your business!`,
      ]
        .filter((l) => l !== null)
        .join('\n');

      const result = await sharePdfDocument({
        containerEl: sheetsContainerRef.current,
        filename: `${voucher.voucherNo || 'invoice'}.pdf`,
        paperSize: paperOverride || activeTemplate?.paperSize || 'A4',
        channel,
        recipientPhone: partyInfo?.phone || voucher.partyPhone || '',
        recipientEmail: partyInfo?.email || '',
        subject: `${docTypeLabel} ${voucher.voucherNo} — ${company}`,
        message: summaryLines,
        pushToast,
      });
      if (result?.downloaded) {
        setPdfNotice({ filename: result.filename, channel: result.channel, pdfUrl: result.pdfUrl || '' });
      }
    } catch (err) {
      pushToast(err.message || 'Failed to generate PDF', 'error');
    } finally {
      setExporting('');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Print Preview — ${voucher?.voucherNo || ''}`}
      size="full"
      bodyClassName="p-4 sm:p-5 overflow-hidden flex flex-col flex-1 min-h-0"
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 mb-3 border rounded-xl no-print shrink-0"
        style={{ backgroundColor: 'var(--color-surface-bg)', borderColor: 'var(--color-border)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded-lg text-xs" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}>
            <FileText className="w-3.5 h-3.5 opacity-65" />
            <select
              aria-label="Invoice Template"
              value={selectedId}
              onChange={(e) => {
                const t = templates.find((x) => x._id === e.target.value);
                setSelectedId(e.target.value);
                if (t) setPaperOverride(t.paperSize);
              }}
              className="bg-transparent font-medium outline-none"
            >
              {templates.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <select
            aria-label="Paper Size"
            value={paperOverride}
            onChange={(e) => setPaperOverride(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-medium border rounded-lg"
            style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
          >
            <option value="A4">A4 (210 × 297 mm)</option>
            <option value="A5">A5 (Half Page)</option>
            <option value="THERMAL_80">80mm Thermal POS</option>
          </select>

          <div className="inline-flex rounded-lg border overflow-hidden text-xs" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}>
            <button
              type="button"
              onClick={() => setTwoCopies(false)}
              className={`px-2.5 py-1.5 font-medium cursor-pointer ${!twoCopies ? 'text-white' : 'hover:bg-slate-500/10'}`}
              style={!twoCopies ? { backgroundColor: 'var(--color-primary)' } : undefined}
            >
              1 Copy
            </button>
            <button
              type="button"
              onClick={() => setTwoCopies(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-medium cursor-pointer ${twoCopies ? 'text-white' : 'hover:bg-slate-500/10'}`}
              style={twoCopies ? { backgroundColor: 'var(--color-primary)' } : undefined}
            >
              <Copy className="w-3 h-3" /> 2 Copies
            </button>
          </div>

          {!twoCopies && (
            <select
              aria-label="Copy Label"
              value={copyLabel}
              onChange={(e) => setCopyLabel(e.target.value)}
              className="px-2.5 py-1.5 text-xs border rounded-lg"
              style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
            >
              <option value="ORIGINAL FOR RECIPIENT">ORIGINAL FOR RECIPIENT</option>
              <option value="DUPLICATE FOR TRANSPORTER">DUPLICATE FOR TRANSPORTER</option>
              <option value="TRIPLICATE FOR SUPPLIER">TRIPLICATE FOR SUPPLIER</option>
              <option value="OFFICE COPY">OFFICE COPY</option>
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 px-1.5 py-1 border rounded-lg text-[11px]" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}>
            {[0.7, 0.85, 1].map((z) => (
              <button
                key={z}
                type="button"
                onClick={() => setZoom(z)}
                className={`px-2 py-0.5 rounded cursor-pointer ${
                  Math.abs(zoom - z) < 0.02 ? 'text-white font-semibold' : 'opacity-75 hover:opacity-100'
                }`}
                style={Math.abs(zoom - z) < 0.02 ? { backgroundColor: 'var(--color-primary)' } : undefined}
              >
                {Math.round(z * 100)}%
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handlePdfAction('download')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer hover:bg-slate-500/10 disabled:opacity-50"
            style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting === 'download' ? 'PDF...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handlePdfAction('whatsapp')}
            title="Download PDF & share on WhatsApp"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>{exporting === 'whatsapp' ? 'Preparing...' : 'WhatsApp (PDF)'}</span>
          </button>

          <button
            type="button"
            disabled={Boolean(exporting)}
            onClick={() => handlePdfAction('email')}
            title="Download PDF & share via Email"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer hover:bg-blue-500/10 text-blue-600 dark:text-blue-400 disabled:opacity-50"
            style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>{exporting === 'email' ? 'Preparing...' : 'Email (PDF)'}</span>
          </button>

          {supportsFileShare && (
            <button
              type="button"
              disabled={Boolean(exporting)}
              onClick={() => handlePdfAction('native')}
              title="Share PDF file directly via system share sheet"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer hover:bg-slate-500/10 disabled:opacity-50"
              style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{exporting === 'native' ? 'Preparing...' : 'Share PDF'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print ({totalPages} {totalPages > 1 ? 'Pages' : 'Page'})
          </button>
        </div>
      </div>

      {pdfNotice && (
        <div className="no-print shrink-0 mb-3 px-3 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>{pdfNotice.filename}</strong> downloaded &amp; ready.
            {pdfNotice.pdfUrl ? ' Direct PDF link included in message.' : ' Attach it from Downloads.'}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {pdfNotice.pdfUrl && (
              <>
                <a
                  href={pdfNotice.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2 py-0.5 border border-emerald-600/40 rounded font-semibold hover:bg-emerald-500/15"
                >
                  Open PDF
                </a>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(pdfNotice.pdfUrl);
                    pushToast('PDF link copied');
                  }}
                  className="px-2 py-0.5 border border-emerald-600/40 rounded font-semibold cursor-pointer hover:bg-emerald-500/15"
                >
                  Copy Link
                </button>
              </>
            )}
            {supportsFileShare && (
              <button
                type="button"
                onClick={() => handlePdfAction('native')}
                className="px-2 py-0.5 border border-emerald-600/40 rounded font-semibold cursor-pointer hover:bg-emerald-500/15"
              >
                Share PDF File
              </button>
            )}
            <button type="button" onClick={() => setPdfNotice(null)} className="px-1.5 py-0.5 opacity-70 hover:opacity-100 cursor-pointer">✕</button>
          </div>
        </div>
      )}

      <PreviewViewport
        zoom={zoom}
        contentRef={sheetsContainerRef}
        className="modal-print-body bg-slate-200/75 dark:bg-slate-950/70 rounded-xl border border-slate-300/60 dark:border-slate-800"
      >
        {activeTemplate &&
          copiesToRender.map((lbl, idx) => (
            <div key={lbl} className={idx > 0 ? 'print-page-break' : ''}>
              <A4InvoiceRenderer
                voucher={voucher}
                template={{
                  ...activeTemplate,
                  paperSize: paperOverride || activeTemplate.paperSize,
                  copyLabels: [lbl],
                }}
                business={business}
              />
            </div>
          ))}
      </PreviewViewport>
    </Modal>
  );
}
