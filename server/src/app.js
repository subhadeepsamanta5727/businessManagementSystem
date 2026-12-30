import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';

import { sanitizeMiddleware } from './middleware/validate.js';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.js';
import rbacRoutes from './routes/rbac.js';
import settingsRoutes from './routes/settings.js';
import invoiceTemplateRoutes from './routes/invoiceTemplates.js';
import partyRoutes from './routes/parties.js';
import warehouseRoutes from './routes/warehouses.js';
import itemRoutes from './routes/items.js';
import voucherRoutes from './routes/vouchers.js';
import expenseRoutes from './routes/expenses.js';
import paymentRoutes from './routes/payments.js';
import employeeRoutes from './routes/employees.js';
import salaryRoutes from './routes/salary.js';
import reportRoutes from './routes/reports.js';
import accountRoutes from './routes/accounts.js';
import sharePdfRoutes from './routes/sharePdf.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, '../../client/dist');

const app = express();
app.set('trust proxy', 1);
app.use(compression());

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'", 'data:', 'blob:', 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'],
        frameSrc: ["'self'", 'blob:'],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

const allowedOrigins = new Set(
  [
    ...(process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://localhost:5174').split(','),
    process.env.RENDER_EXTERNAL_URL || '',
  ]
    .map((s) => s.trim())
    .filter(Boolean)
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 1000,
    standardHeaders: true,
    legacyHeaders: false,
  })
);
app.use(express.json({ limit: '3mb' }));
app.use(cookieParser());
app.use(sanitizeMiddleware);
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'bms-server', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/rbac', rbacRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/invoice-templates', invoiceTemplateRoutes);
app.use('/api/parties', partyRoutes);
app.use('/api/warehouses', warehouseRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/vouchers', voucherRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/salary', salaryRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/share-pdf', sharePdfRoutes);

app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

if (fs.existsSync(clientDistDir)) {
  app.use('/assets', express.static(path.join(clientDistDir, 'assets'), { maxAge: '1y', immutable: true }));
  app.use(
    express.static(clientDistDir, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
} else {
  app.use((_req, res) => {
    res.status(404).json({ message: 'API route not found' });
  });
}

app.use(errorHandler);

export default app;
