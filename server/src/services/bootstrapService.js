import { buildFullPermissions, DEFAULT_SIDEBAR_ITEMS } from '../config/constants.js';
import { STARTER_INVOICE_TEMPLATES } from '../config/invoicePresets.js';
import Role from '../models/Role.js';
import User from '../models/User.js';
import BusinessSettings from '../models/BusinessSettings.js';
import SiteSettings from '../models/SiteSettings.js';
import InvoiceTemplate from '../models/InvoiceTemplate.js';
import { ensureChartOfAccounts } from './accountingService.js';
import { ensureDefaultWarehouse } from './stockService.js';

/**
 * Idempotently ensures essential system collections exist on an empty database:
 * Chart of Accounts, Default Warehouse, RBAC Roles, initial Admin account,
 * Business/Site Settings, and starter Invoice Templates.
 * Does NOT insert demo parties, items, employees, or transactions.
 */
export async function ensureSystemBootstrap() {
  await Promise.all([ensureChartOfAccounts(), ensureDefaultWarehouse()]);

  const [superAdminExisting, accountantExisting, salesExisting, userCount, bizCount, siteCount, tplCount] =
    await Promise.all([
      Role.findOne({ isSuperAdmin: true }),
      Role.findOne({ name: 'Accountant' }),
      Role.findOne({ name: 'Sales Staff' }),
      User.countDocuments(),
      BusinessSettings.countDocuments(),
      SiteSettings.countDocuments(),
      InvoiceTemplate.countDocuments(),
    ]);

  let superAdminRole = superAdminExisting;
  if (!superAdminRole) {
    superAdminRole = await Role.create({
      name: 'Super Admin',
      description: 'Full unrestricted system access including RBAC, Site Settings & Business Settings',
      isSuperAdmin: true,
      isSystem: true,
      permissions: buildFullPermissions(),
    });
  }

  const tasks = [];

  if (!accountantExisting) {
    tasks.push(
      Role.create({
        name: 'Accountant',
        description: 'Sales, Purchases, Expenses, Payments, Payroll & Full Financial/GST Reports',
        permissions: {
          dashboard: { view: true },
          sales: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
          estimates: { view: true, create: true, edit: true, delete: false, export: true },
          creditNotes: { view: true, create: true, edit: true, delete: false, export: true },
          purchases: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
          debitNotes: { view: true, create: true, edit: true, delete: false, export: true },
          expenses: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
          parties: { view: true, create: true, edit: true, delete: false, export: true },
          items: { view: true, create: false, edit: false, delete: false, export: true },
          warehouses: { view: true, create: false, edit: false, delete: false, export: true },
          payments: { view: true, create: true, edit: true, delete: false, export: true },
          employees: { view: true, create: false, edit: false, delete: false, export: true },
          salary: { view: true, create: true, edit: true, delete: false, export: true, approve: true },
          reports: { view: true, export: true },
          invoiceDesign: { view: true, create: false, edit: false, delete: false },
        },
      })
    );
  }

  if (!salesExisting) {
    tasks.push(
      Role.create({
        name: 'Sales Staff',
        description: 'Create Sales Invoices, Estimates, Customers & Payment Receipts',
        permissions: {
          dashboard: { view: true },
          sales: { view: true, create: true, edit: false, delete: false, export: true, approve: false },
          estimates: { view: true, create: true, edit: true, delete: false, export: true },
          creditNotes: { view: true, create: false, edit: false, delete: false, export: true },
          parties: { view: true, create: true, edit: true, delete: false, export: true },
          items: { view: true, create: false, edit: false, delete: false, export: false },
          payments: { view: true, create: true, edit: false, delete: false, export: true },
          invoiceDesign: { view: true, create: false, edit: false, delete: false },
        },
      })
    );
  }

  if (userCount === 0) {
    const email = (process.env.ADMIN_EMAIL || 'admin@ledgersheet.in').toLowerCase().trim();
    const pass = process.env.ADMIN_PASSWORD || 'Admin@123';
    tasks.push(
      User.hashPassword(pass).then((passwordHash) =>
        User.create({
          name: 'Admin',
          email,
          passwordHash,
          role: superAdminRole._id,
        })
      )
    );
  }

  if (bizCount === 0) {
    tasks.push(
      BusinessSettings.create({
        singletonKey: 'default',
        companyName: 'My Business',
        stateCode: '27',
        stateName: 'Maharashtra',
        enableGst: true,
        enableMultiWarehouse: true,
      })
    );
  }

  if (siteCount === 0) {
    tasks.push(
      SiteSettings.create({
        singletonKey: 'default',
        appName: 'LedgerSheet ERP',
        appSubtitle: 'Tally Accounting • GST • Stock',
        sidebarItems: DEFAULT_SIDEBAR_ITEMS,
      })
    );
  }

  if (tplCount === 0) {
    tasks.push(InvoiceTemplate.insertMany(STARTER_INVOICE_TEMPLATES));
  }

  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}
