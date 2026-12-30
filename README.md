# LedgerSheet ERP — Dynamic Business Management System

A full-stack **React + Express + MongoDB** Business Management System featuring **Tally-style double-entry accounting**, **Indian GST (CGST/SGST/IGST & HSN)**, **Google Sheets-style interactive data grids**, **Multi-Warehouse (toggleable)**, **A4 Invoice Studio**, **Dynamic Site Settings**, and **Granular RBAC**.

## Key Features
- **Tally-Style Accounting & GST**: Automatic double-entry postings (`LedgerEntry`) for Sales, Credit Notes, Purchases, Debit Notes, Expenses, Payments In/Out, and Payroll; Trial Balance, Day Book, P&L, Balance Sheet, Party Ledgers, and GSTR-1/3B summaries.
- **Google Sheets-Style Grid (`SheetGrid`)**: Sticky headers, frozen first column, row numbers, column resize, sorting, per-column filters, keyboard navigation, inline cell editing, and 1-click `.xlsx` / `.csv` export.
- **Multi-Warehouse (On/Off)**: Toggleable in Business Settings; supports multiple godowns, warehouse-wise stock splits, and inter-warehouse stock transfer vouchers.
- **Dedicated Invoice Studio (A4)**: Split-screen live designer for A4, A5, and 80mm Thermal templates with customizable columns, colors, watermarks, dynamic UPI QR codes, HSN summaries, bank details, and digital signatures.
- **Dynamic Site Settings**: Live-edit App Name, Theme Colors, Light/Dark/System mode, Font, Density, and reorder/rename/group/toggle Side Navbar items.
- **Role-Based Access Control (RBAC) & Security**: Custom roles with module × action permission matrix enforced on both UI and Express API (`HttpOnly` refresh cookies, `tokenVersion` session revocation, Zod validation, NoSQL sanitization, server-side GST/total recomputation, Financial Period Lock, and Audit Logs).

## Quick Start

### 1. Configure MongoDB
Update `server/.env` with your MongoDB Atlas URI or local MongoDB URI:
```env
MONGODB_URI=mongodb://127.0.0.1:27017/bms_erp
```

### 2. Install & Seed Demo Data
```bash
npm run install:all
npm run seed
```

### 3. Run Development Servers
In two terminals:
```bash
npm run dev:server
npm run dev:client
```
Open `http://localhost:5173`.

### Demo Accounts (created by `npm run seed`)
- **Super Admin**: `admin@ledgersheet.in` / `Admin@123`
- **Accountant**: `accounts@ledgersheet.in` / `Staff@123`
- **Sales Staff**: `sales@ledgersheet.in` / `Staff@123`
