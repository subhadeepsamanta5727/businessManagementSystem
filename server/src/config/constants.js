export const UNIT_CONVERSION_MODE = 'sec_to_base'; // Backend unit config: 1 Secondary Unit = conversionRate * Base Unit

export const PERMISSION_MODULES = [
  { key: 'dashboard', label: 'Dashboard', actions: ['view'] },
  { key: 'sales', label: 'Sales Invoices', actions: ['view', 'create', 'edit', 'delete', 'export', 'approve'] },
  { key: 'estimates', label: 'Estimates / Quotes', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { key: 'creditNotes', label: 'Credit Notes', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { key: 'purchases', label: 'Purchases', actions: ['view', 'create', 'edit', 'delete', 'export', 'approve'] },
  { key: 'debitNotes', label: 'Debit Notes', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { key: 'expenses', label: 'Expenses', actions: ['view', 'create', 'edit', 'delete', 'export', 'approve'] },
  { key: 'parties', label: 'Parties (Customer/Supplier)', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { key: 'items', label: 'Items & Stock', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { key: 'warehouses', label: 'Multi-Warehouse', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { key: 'payments', label: 'Payment In / Out', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { key: 'employees', label: 'Employees', actions: ['view', 'create', 'edit', 'delete', 'export'] },
  { key: 'salary', label: 'Salary & Payroll', actions: ['view', 'create', 'edit', 'delete', 'export', 'approve'] },
  { key: 'reports', label: 'Reports & Ledgers', actions: ['view', 'export'] },
  { key: 'invoiceDesign', label: 'Invoice Studio (A4)', actions: ['view', 'create', 'edit', 'delete'] },
  { key: 'businessSettings', label: 'Business Settings', actions: ['view', 'edit'] },
  { key: 'siteSettings', label: 'Site Settings', actions: ['view', 'edit'] },
  { key: 'rbac', label: 'Roles & Users (RBAC)', actions: ['view', 'create', 'edit', 'delete'] },
  { key: 'auditLogs', label: 'Audit Logs', actions: ['view', 'export'] },
];

export const INDIAN_STATES = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
];

export const DEFAULT_ACCOUNTS = [
  { code: '1001', name: 'Cash-in-Hand', group: 'Cash & Bank', nature: 'Asset', isSystem: true },
  { code: '1002', name: 'Bank Account', group: 'Cash & Bank', nature: 'Asset', isSystem: true },
  { code: '1100', name: 'Sundry Debtors', group: 'Current Assets', nature: 'Asset', isSystem: true },
  { code: '1150', name: 'Employee Advances', group: 'Current Assets', nature: 'Asset', isSystem: true },
  { code: '1200', name: 'Inventory / Stock-in-Hand', group: 'Current Assets', nature: 'Asset', isSystem: true },
  { code: '1301', name: 'Input CGST', group: 'Duties & Taxes', nature: 'Asset', isSystem: true },
  { code: '1302', name: 'Input SGST', group: 'Duties & Taxes', nature: 'Asset', isSystem: true },
  { code: '1303', name: 'Input IGST', group: 'Duties & Taxes', nature: 'Asset', isSystem: true },
  { code: '2100', name: 'Sundry Creditors', group: 'Current Liabilities', nature: 'Liability', isSystem: true },
  { code: '2201', name: 'Output CGST', group: 'Duties & Taxes', nature: 'Liability', isSystem: true },
  { code: '2202', name: 'Output SGST', group: 'Duties & Taxes', nature: 'Liability', isSystem: true },
  { code: '2203', name: 'Output IGST', group: 'Duties & Taxes', nature: 'Liability', isSystem: true },
  { code: '2300', name: 'Salary Payable', group: 'Current Liabilities', nature: 'Liability', isSystem: true },
  { code: '2301', name: 'PF Payable', group: 'Duties & Taxes', nature: 'Liability', isSystem: true },
  { code: '2302', name: 'ESI Payable', group: 'Duties & Taxes', nature: 'Liability', isSystem: true },
  { code: '2303', name: 'PT & TDS Payable', group: 'Duties & Taxes', nature: 'Liability', isSystem: true },
  { code: '3001', name: 'Owner Capital / Opening Equity', group: 'Capital Account', nature: 'Equity', isSystem: true },
  { code: '4001', name: 'Sales Account', group: 'Sales Accounts', nature: 'Income', isSystem: true },
  { code: '4002', name: 'Sales Return (Credit Note)', group: 'Sales Accounts', nature: 'Income', isSystem: true },
  { code: '4003', name: 'Other Income / Freight', group: 'Direct Incomes', nature: 'Income', isSystem: true },
  { code: '5001', name: 'Purchase Account', group: 'Purchase Accounts', nature: 'Expense', isSystem: true },
  { code: '5002', name: 'Purchase Return (Debit Note)', group: 'Purchase Accounts', nature: 'Expense', isSystem: true },
  { code: '5100', name: 'Direct & Indirect Expenses', group: 'Indirect Expenses', nature: 'Expense', isSystem: true },
  { code: '5200', name: 'Salary & Wages', group: 'Indirect Expenses', nature: 'Expense', isSystem: true },
  { code: '5300', name: 'Round Off Account', group: 'Indirect Expenses', nature: 'Expense', isSystem: true },
];

export const DEFAULT_SIDEBAR_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', path: '/', icon: 'LayoutDashboard', group: 'Overview', permissionModule: 'dashboard', visible: true, order: 1 },
  { id: 'sales', label: 'Sales Invoices', path: '/sales', icon: 'Receipt', group: 'Sales & Billing', permissionModule: 'sales', visible: true, order: 2 },
  { id: 'estimates', label: 'Estimates / Quotes', path: '/estimates', icon: 'FileSpreadsheet', group: 'Sales & Billing', permissionModule: 'estimates', visible: true, order: 3 },
  { id: 'credit-notes', label: 'Credit Notes', path: '/credit-notes', icon: 'FileMinus2', group: 'Sales & Billing', permissionModule: 'creditNotes', visible: true, order: 4 },
  { id: 'purchases', label: 'Purchase Bills', path: '/purchases', icon: 'ShoppingCart', group: 'Purchases & Costs', permissionModule: 'purchases', visible: true, order: 5 },
  { id: 'debit-notes', label: 'Debit Notes', path: '/debit-notes', icon: 'FilePlus2', group: 'Purchases & Costs', permissionModule: 'debitNotes', visible: true, order: 6 },
  { id: 'expenses', label: 'Expenses', path: '/expenses', icon: 'Wallet', group: 'Purchases & Costs', permissionModule: 'expenses', visible: true, order: 7 },
  { id: 'payments', label: 'Payment In / Out', path: '/payments', icon: 'ArrowLeftRight', group: 'Accounting', permissionModule: 'payments', visible: true, order: 8 },
  { id: 'parties', label: 'Parties', path: '/parties', icon: 'Users', group: 'Masters', permissionModule: 'parties', visible: true, order: 9 },
  { id: 'items', label: 'Items & Stock', path: '/items', icon: 'Package', group: 'Masters', permissionModule: 'items', visible: true, order: 10 },
  { id: 'warehouses', label: 'Warehouses', path: '/warehouses', icon: 'Warehouse', group: 'Masters', permissionModule: 'warehouses', visible: true, order: 11, requiresMultiWarehouse: true },
  { id: 'employees', label: 'Employees', path: '/employees', icon: 'UserCheck', group: 'HR & Payroll', permissionModule: 'employees', visible: true, order: 12 },
  { id: 'salary', label: 'Salary & Payroll', path: '/salary', icon: 'Banknote', group: 'HR & Payroll', permissionModule: 'salary', visible: true, order: 13 },
  { id: 'invoice-studio', label: 'Invoice Studio (A4)', path: '/invoice-studio', icon: 'Printer', group: 'Invoice', permissionModule: 'invoiceDesign', visible: true, order: 14 },
  { id: 'reports', label: 'Reports & Ledgers', path: '/reports', icon: 'BarChart3', group: 'Reports', permissionModule: 'reports', visible: true, order: 15 },
  { id: 'tax', label: 'Tax Overview', path: '/tax', icon: 'Landmark', group: 'Reports', permissionModule: 'reports', visible: true, order: 16, requiresTaxCenter: true },
  { id: 'settings', label: 'Settings', path: '/settings', icon: 'Settings', group: 'Administration', permissionModule: 'settings', visible: true, order: 17 },
];

export const buildFullPermissions = () => {
  const map = {};
  for (const mod of PERMISSION_MODULES) {
    map[mod.key] = {};
    for (const act of mod.actions) {
      map[mod.key][act] = true;
    }
  }
  return map;
};
