import express from 'express';
import { z } from 'zod';
import Account from '../models/Account.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { ensureChartOfAccounts } from '../services/accountingService.js';

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('reports', 'view'), async (_req, res, next) => {
  try {
    await ensureChartOfAccounts();
    const accounts = await Account.find().sort({ code: 1 }).lean();
    res.json({ accounts });
  } catch (err) {
    next(err);
  }
});

const accountSchema = z.object({
  code: z.string().min(2).max(20),
  name: z.string().min(2).max(120),
  group: z.string().min(2).max(80),
  nature: z.enum(['Asset', 'Liability', 'Equity', 'Income', 'Expense']),
});

router.post('/', requirePermission('businessSettings', 'edit'), validateBody(accountSchema), async (req, res, next) => {
  try {
    const account = await Account.create(req.validatedBody);
    res.status(201).json({ account });
  } catch (err) {
    next(err);
  }
});

export default router;
