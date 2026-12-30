import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHARE_DIR = path.resolve(__dirname, '../../uploads/shared-pdfs');
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

function sanitizePdfFilename(raw = 'document.pdf') {
  const base = String(raw)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const trimmed = base.slice(0, 90) || 'document';
  return trimmed.toLowerCase().endsWith('.pdf') ? trimmed : `${trimmed}.pdf`;
}

async function pruneOldShares() {
  try {
    const entries = await fs.readdir(SHARE_DIR);
    const cutoff = Date.now() - MAX_AGE_MS;
    await Promise.all(
      entries.map(async (name) => {
        const full = path.join(SHARE_DIR, name);
        const st = await fs.stat(full).catch(() => null);
        if (st && st.mtimeMs < cutoff) {
          await fs.unlink(full).catch(() => {});
        }
      })
    );
  } catch {
    // ignore cleanup failures
  }
}

router.post(
  '/',
  authenticate,
  express.raw({ type: 'application/pdf', limit: '15mb' }),
  async (req, res, next) => {
    try {
      const buf = req.body;
      if (!Buffer.isBuffer(buf) || buf.length < 8) {
        return res.status(400).json({ message: 'Valid PDF binary payload required' });
      }
      if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
        return res.status(400).json({ message: 'Invalid PDF header' });
      }

      await fs.mkdir(SHARE_DIR, { recursive: true });
      const token = crypto.randomBytes(24).toString('hex');
      const safeName = sanitizePdfFilename(req.query.filename || 'document.pdf');

      await Promise.all([
        fs.writeFile(path.join(SHARE_DIR, `${token}.pdf`), buf),
        fs.writeFile(
          path.join(SHARE_DIR, `${token}.json`),
          JSON.stringify({ filename: safeName, createdAt: new Date().toISOString(), size: buf.length })
        ),
      ]);

      pruneOldShares();

      res.status(201).json({
        token,
        filename: safeName,
        url: `/api/share-pdf/${token}/${encodeURIComponent(safeName)}`,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:token/:filename?', async (req, res, next) => {
  try {
    const { token } = req.params;
    if (!/^[a-f0-9]{48}$/.test(token || '')) {
      return res.status(404).json({ message: 'Shared PDF not found' });
    }

    const pdfPath = path.join(SHARE_DIR, `${token}.pdf`);
    const metaPath = path.join(SHARE_DIR, `${token}.json`);
    const [pdfBuf, metaRaw] = await Promise.all([
      fs.readFile(pdfPath).catch(() => null),
      fs.readFile(metaPath, 'utf8').catch(() => null),
    ]);

    if (!pdfBuf) {
      return res.status(404).json({ message: 'Shared PDF link expired or not found' });
    }

    let safeName = 'document.pdf';
    if (metaRaw) {
      try {
        safeName = sanitizePdfFilename(JSON.parse(metaRaw).filename || 'document.pdf');
      } catch {
        // use default
      }
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=604800');
    res.send(pdfBuf);
  } catch (err) {
    next(err);
  }
});

export default router;
