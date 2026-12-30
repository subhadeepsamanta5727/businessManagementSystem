import { api } from '../services/api';

function getPageDimensionsMm(paperSize, sheetEl) {
  if (paperSize === 'A5') return [148, 210];
  if (paperSize === 'THERMAL_80') {
    const h = Math.max(120, Math.ceil((sheetEl.offsetHeight * 80) / Math.max(1, sheetEl.offsetWidth)));
    return [80, h];
  }
  return [210, 297];
}

async function waitForImages(el) {
  const imgs = Array.from(el.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete) {
        return typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve();
      }
      return new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      });
    })
  );
}

export async function generatePdfFromSheets(containerEl, { filename = 'document.pdf', paperSize = 'A4' } = {}) {
  if (!containerEl) throw new Error('Preview container not ready');
  const sheets = Array.from(containerEl.querySelectorAll('.print-only-sheet'));
  if (sheets.length === 0) throw new Error('No printable sheet found');

  const [{ jsPDF }, { toJpeg }] = await Promise.all([import('jspdf'), import('html-to-image')]);
  const firstSize = getPageDimensionsMm(paperSize, sheets[0]);
  const doc = new jsPDF({
    orientation: firstSize[0] > firstSize[1] ? 'landscape' : 'portrait',
    unit: 'mm',
    format: firstSize,
    compress: true,
  });

  let isFirstPdfPage = true;

  for (const sheet of sheets) {
    await waitForImages(sheet);
    const [pageW, pageH] = getPageDimensionsMm(paperSize, sheet);
    const width = sheet.offsetWidth || 794;
    const height = sheet.offsetHeight || 1122;

    const dataUrl = await toJpeg(sheet, {
      pixelRatio: 2,
      quality: 0.94,
      backgroundColor: '#ffffff',
      width,
      height,
      cacheBust: true,
      stylesheetFilter: (styleSheet) => {
        if (!styleSheet?.href) return true;
        try {
          return styleSheet.href.startsWith(window.location.origin);
        } catch {
          return false;
        }
      },
      style: {
        margin: '0',
        boxShadow: 'none',
        transform: 'none',
      },
    });

    const imgHeightMm = (height * pageW) / width;
    const sliceCount = imgHeightMm > pageH + 3 && paperSize !== 'THERMAL_80' ? Math.ceil(imgHeightMm / pageH) : 1;

    for (let s = 0; s < sliceCount; s += 1) {
      if (!isFirstPdfPage) {
        doc.addPage(firstSize, firstSize[0] > firstSize[1] ? 'landscape' : 'portrait');
      }
      isFirstPdfPage = false;
      const yOffset = -s * pageH;
      const renderH = sliceCount === 1 && imgHeightMm <= pageH + 3 ? Math.min(pageH, imgHeightMm) : imgHeightMm;
      doc.addImage(dataUrl, 'JPEG', 0, yOffset, pageW, renderH, undefined, 'FAST');
    }
  }

  const safeName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], safeName, { type: 'application/pdf' });
  return { blob, file, filename: safeName };
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function formatWhatsAppPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function canNativeSharePdf(filename = 'invoice.pdf') {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' || typeof File === 'undefined') {
    return false;
  }
  try {
    const probe = new File(['%PDF-1.4'], filename, { type: 'application/pdf' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

async function publishSharedPdf(blob, filename) {
  try {
    const res = await api.postBlob(`/api/share-pdf?filename=${encodeURIComponent(filename)}`, blob);
    if (res?.url) return `${window.location.origin}${res.url}`;
  } catch {
    // fallback cleanly if upload unavailable
  }
  return '';
}

export async function sharePdfDocument({
  containerEl,
  filename,
  paperSize = 'A4',
  channel = 'download',
  recipientPhone = '',
  recipientEmail = '',
  subject = 'Document PDF',
  message = '',
  pushToast,
}) {
  const { blob, file, filename: safeName } = await generatePdfFromSheets(containerEl, { filename, paperSize });

  if (channel === 'native' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      if (message && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(message).catch(() => {});
      }
      await navigator.share({ title: subject, files: [file] });
      pushToast?.(`Shared ${safeName} (summary copied to clipboard)`);
      return { filename: safeName, channel: 'native', downloaded: false, pdfUrl: '' };
    } catch (err) {
      if (err?.name === 'AbortError') return { filename: safeName, channel: 'cancelled', downloaded: false, pdfUrl: '' };
    }
  }

  let pdfUrl = '';
  if (channel === 'whatsapp' || channel === 'email') {
    pdfUrl = await publishSharedPdf(blob, safeName);
  }

  downloadBlob(blob, safeName);

  const finalMessage = pdfUrl ? `${message}\n\nPDF Link: ${pdfUrl}` : message;

  if (channel === 'whatsapp') {
    await new Promise((r) => setTimeout(r, 450));
    const phone = formatWhatsAppPhone(recipientPhone);
    const waUrl = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(finalMessage)}`
      : `https://wa.me/?text=${encodeURIComponent(finalMessage)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    pushToast?.(`PDF ready (${safeName}) — link added to WhatsApp & downloaded!`);
    return { filename: safeName, channel: 'whatsapp', downloaded: true, pdfUrl };
  }

  if (channel === 'email') {
    await new Promise((r) => setTimeout(r, 450));
    const emailTarget = recipientEmail ? encodeURIComponent(recipientEmail.trim()) : '';
    const bodyText = pdfUrl ? finalMessage : `${message}\n\n[Attached PDF downloaded as: ${safeName}]`;
    const mailtoUrl = `mailto:${emailTarget}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;
    const link = document.createElement('a');
    link.href = mailtoUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    pushToast?.(`PDF ready (${safeName}) — link added to Email & downloaded!`);
    return { filename: safeName, channel: 'email', downloaded: true, pdfUrl };
  }

  pushToast?.(`Downloaded ${safeName}`);
  return { filename: safeName, channel: 'download', downloaded: true, pdfUrl: '' };
}
