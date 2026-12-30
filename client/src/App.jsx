import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SettingsProvider } from './context/SettingsContext';
import { ToastProvider } from './components/Common/Toast';
import AppShell from './components/Layout/AppShell';
import LoadingScreen from './components/Common/LoadingScreen';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const VouchersPage = lazy(() => import('./pages/VouchersPage'));
const ExpensesPage = lazy(() => import('./pages/ExpensesPage'));
const PartiesPage = lazy(() => import('./pages/PartiesPage'));
const ItemsPage = lazy(() => import('./pages/ItemsPage'));
const WarehousesPage = lazy(() => import('./pages/WarehousesPage'));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage'));
const EmployeesPage = lazy(() => import('./pages/EmployeesPage'));
const SalaryPage = lazy(() => import('./pages/SalaryPage'));
const InvoiceStudioPage = lazy(() => import('./pages/InvoiceStudioPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const TaxOverviewPage = lazy(() => import('./pages/TaxOverviewPage'));
const SettingsHubPage = lazy(() => import('./pages/SettingsHubPage'));

function Guarded({ moduleKey, children }) {
  const { user, loading, loggingOut, can } = useAuth();
  if (loggingOut) return <LoadingScreen label="Signing out..." sublabel="Closing encrypted session & securing workspace" />;
  if (loading) return <LoadingScreen label="Loading workspace..." sublabel="Verifying permissions & role access" />;
  if (!user) return <Navigate to="/login" replace />;
  if (moduleKey && !can(moduleKey, 'view')) {
    return (
      <div className="p-8 border rounded-lg text-center space-y-2" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}>
        <h2 className="text-base font-bold text-red-500">Access Restricted (403)</h2>
        <p className="text-xs opacity-70">Your role ({user.role?.name}) does not have permission to view this module.</p>
      </div>
    );
  }
  return children;
}

function AppRoutes() {
  const { user, loading, loggingOut } = useAuth();
  if (loggingOut) return <LoadingScreen label="Signing out..." sublabel="Closing encrypted session & securing workspace" />;
  if (loading) return <LoadingScreen label="Initializing ERP..." sublabel="Restoring session & business configuration" />;

  return (
    <Suspense fallback={<LoadingScreen fullScreen={false} label="Opening module..." sublabel="Preparing view & table data" />}>
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route
        path="/"
        element={
          <Guarded>
            <AppShell />
          </Guarded>
        }
      >
        <Route index element={<Guarded moduleKey="dashboard"><DashboardPage /></Guarded>} />
        <Route path="sales" element={<Guarded moduleKey="sales"><VouchersPage key="sales" voucherType="sales" /></Guarded>} />
        <Route path="estimates" element={<Guarded moduleKey="estimates"><VouchersPage key="estimate" voucherType="estimate" /></Guarded>} />
        <Route path="credit-notes" element={<Guarded moduleKey="creditNotes"><VouchersPage key="credit_note" voucherType="credit_note" /></Guarded>} />
        <Route path="purchases" element={<Guarded moduleKey="purchases"><VouchersPage key="purchase" voucherType="purchase" /></Guarded>} />
        <Route path="debit-notes" element={<Guarded moduleKey="debitNotes"><VouchersPage key="debit_note" voucherType="debit_note" /></Guarded>} />
        <Route path="expenses" element={<Guarded moduleKey="expenses"><ExpensesPage /></Guarded>} />
        <Route path="payments" element={<Guarded moduleKey="payments"><PaymentsPage /></Guarded>} />
        <Route path="parties" element={<Guarded moduleKey="parties"><PartiesPage /></Guarded>} />
        <Route path="items" element={<Guarded moduleKey="items"><ItemsPage /></Guarded>} />
        <Route path="warehouses" element={<Guarded moduleKey="warehouses"><WarehousesPage /></Guarded>} />
        <Route path="employees" element={<Guarded moduleKey="employees"><EmployeesPage /></Guarded>} />
        <Route path="salary" element={<Guarded moduleKey="salary"><SalaryPage /></Guarded>} />
        <Route path="invoice-studio" element={<Guarded moduleKey="invoiceDesign"><InvoiceStudioPage /></Guarded>} />
        <Route path="reports" element={<Guarded moduleKey="reports"><ReportsPage /></Guarded>} />
        <Route path="tax" element={<Guarded moduleKey="reports"><TaxOverviewPage /></Guarded>} />
        <Route path="settings" element={<Guarded><SettingsHubPage /></Guarded>} />
        <Route path="settings/business" element={<Guarded moduleKey="businessSettings"><SettingsHubPage initialCategory="business" /></Guarded>} />
        <Route path="settings/site" element={<Guarded moduleKey="siteSettings"><SettingsHubPage initialCategory="site" /></Guarded>} />
        <Route path="settings/rbac" element={<Guarded moduleKey="rbac"><SettingsHubPage initialSection="rbac" /></Guarded>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <SettingsProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </SettingsProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
