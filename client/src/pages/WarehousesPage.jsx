import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightLeft, Plus, Power, Warehouse as WarehouseIcon } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import Modal from '../components/Common/Modal';
import SubmitButton from '../components/Common/SubmitButton';
import { useAsyncSubmit } from '../hooks/useAsyncSubmit';
import { formatDate, toInputDate } from '../utils/format';

export default function WarehousesPage() {
  const { can } = useAuth();
  const { publicBusiness, refreshPublicSettings } = useSettings();
  const { pushToast } = useToast();
  const multiWarehouseEnabled = Boolean(publicBusiness?.enableMultiWarehouse);
  const canToggleWarehouse = can('businessSettings', 'edit');

  const [warehouses, setWarehouses] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [items, setItems] = useState([]);
  const [whModal, setWhModal] = useState(false);
  const [trModal, setTrModal] = useState(false);
  const [savingWh, runSaveWh] = useAsyncSubmit();
  const [transferring, runTransfer] = useAsyncSubmit();

  const [whForm, setWhForm] = useState({ name: '', code: '', address: '', managerName: '', phone: '', isDefault: false });
  const [trForm, setTrForm] = useState({
    date: toInputDate(),
    fromWarehouseId: '',
    toWarehouseId: '',
    notes: '',
    items: [{ itemId: '', qty: 1 }],
  });

  const loadData = useCallback(async () => {
    if (!multiWarehouseEnabled) return;
    try {
      const [wRes, tRes, iRes] = await Promise.all([
        api.get('/api/warehouses'),
        api.get('/api/warehouses/transfers'),
        api.get('/api/items'),
      ]);
      setWarehouses(wRes.warehouses || []);
      setTransfers(tRes.transfers || []);
      setItems((iRes.items || []).filter((i) => i.itemType === 'product'));
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [multiWarehouseEnabled, pushToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleWarehouse = async (enabled) => {
    try {
      await api.patch('/api/settings/business/multi-warehouse', { enabled });
      await refreshPublicSettings();
      pushToast(`Multi-Warehouse turned ${enabled ? 'ON' : 'OFF'}`);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleSaveWh = async (e) => {
    e.preventDefault();
    await runSaveWh(async () => {
      try {
        await api.post('/api/warehouses', whForm);
        pushToast('Warehouse created');
        setWhModal(false);
        loadData();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    await runTransfer(async () => {
      try {
        await api.post('/api/warehouses/transfers', {
          ...trForm,
          items: trForm.items.filter((l) => l.itemId && Number(l.qty) > 0).map((l) => ({ itemId: l.itemId, qty: Number(l.qty) })),
        });
        pushToast('Stock transferred between warehouses');
        setTrModal(false);
        loadData();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  if (!multiWarehouseEnabled) {
    return (
      <div className="p-8 border rounded-lg text-center space-y-3 max-w-lg mx-auto mt-6" style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}>
        <WarehouseIcon className="w-9 h-9 mx-auto opacity-50" />
        <h2 className="text-base font-bold">Multi-Warehouse Mode is OFF</h2>
        <p className="text-xs opacity-70">
          Turn on Multi-Warehouse in Business Settings to manage multiple godowns, warehouse-wise stock splits, and transfers.
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          {canToggleWarehouse && (
            <button
              type="button"
              onClick={() => handleToggleWarehouse(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-md cursor-pointer"
              style={{ backgroundColor: 'var(--color-primary)' }}
            >
              <Power className="w-3.5 h-3.5" /> Turn On Multi-Warehouse
            </button>
          )}
          <Link
            to="/settings?category=business"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border rounded-md hover:bg-slate-500/10"
            style={{ borderColor: 'var(--color-border)' }}
          >
            Open Business Settings
          </Link>
        </div>
      </div>
    );
  }

  const whColumns = [
    { key: 'code', label: 'Code', width: 100 },
    { key: 'name', label: 'Warehouse / Godown', width: 200 },
    { key: 'managerName', label: 'Manager', width: 140 },
    { key: 'phone', label: 'Phone', width: 130 },
    { key: 'address', label: 'Address', width: 220 },
    { key: 'skuCount', label: 'SKUs', align: 'right', width: 90 },
    { key: 'totalUnits', label: 'Total Units', align: 'right', width: 110 },
    { key: 'isDefault', label: 'Default', width: 90, render: (r) => (r.isDefault ? 'Yes' : 'No') },
  ];

  const trColumns = [
    { key: 'voucherNo', label: 'Transfer No', width: 130 },
    { key: 'date', label: 'Date', width: 115, accessor: (r) => formatDate(r.date) },
    { key: 'from', label: 'From Warehouse', width: 170, accessor: (r) => r.fromWarehouseId?.name || '-' },
    { key: 'to', label: 'To Warehouse', width: 170, accessor: (r) => r.toWarehouseId?.name || '-' },
    { key: 'itemSummary', label: 'Items Moved', width: 260, accessor: (r) => (r.items || []).map((i) => `${i.itemName} (${i.qty})`).join(', ') },
    { key: 'notes', label: 'Notes', width: 180 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Multi-Warehouse & Transfers</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Manage godowns and move inventory across locations
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canToggleWarehouse && (
            <button
              type="button"
              onClick={() => handleToggleWarehouse(false)}
              title="Turn off Multi-Warehouse mode in Business Settings"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-md hover:bg-slate-500/10 cursor-pointer"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Power className="w-3.5 h-3.5 text-emerald-600" /> Warehouse: ON
            </button>
          )}
          {can('warehouses', 'create') && (
            <>
              <button
                type="button"
                onClick={() => {
                  setTrForm({
                    date: toInputDate(),
                    fromWarehouseId: warehouses[0]?._id || '',
                    toWarehouseId: warehouses[1]?._id || warehouses[0]?._id || '',
                    notes: '',
                    items: [{ itemId: items[0]?._id || '', qty: 1 }],
                  });
                  setTrModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border rounded-md cursor-pointer"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer Stock
              </button>
              <button
                type="button"
                data-shortcut-new="true"
                onClick={() => setWhModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md cursor-pointer"
                style={{ backgroundColor: 'var(--color-primary)' }}
              >
                <Plus className="w-4 h-4" /> Add Warehouse
              </button>
            </>
          )}
        </div>
      </div>

      <SheetGrid title="Warehouses" data={warehouses} columns={whColumns} exportFilename="warehouses" canExport={can('warehouses', 'export')} />

      <div>
        <h2 className="text-sm font-bold mb-2">Stock Transfer History</h2>
        <SheetGrid title="Stock Transfers" data={transfers} columns={trColumns} exportFilename="stock-transfers" canExport={can('warehouses', 'export')} />
      </div>

      <Modal open={whModal} onClose={() => setWhModal(false)} title="Add Warehouse / Godown" size="md">
        <form onSubmit={handleSaveWh} className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Warehouse Name *</label>
              <input required value={whForm.name} onChange={(e) => setWhForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Short Code *</label>
              <input required value={whForm.code} onChange={(e) => setWhForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Manager</label>
              <input value={whForm.managerName} onChange={(e) => setWhForm((p) => ({ ...p, managerName: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phone</label>
              <input value={whForm.phone} onChange={(e) => setWhForm((p) => ({ ...p, phone: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Address</label>
            <input value={whForm.address} onChange={(e) => setWhForm((p) => ({ ...p, address: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={whForm.isDefault} onChange={(e) => setWhForm((p) => ({ ...p, isDefault: e.target.checked }))} />
            Set as Default Warehouse
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={savingWh} onClick={() => setWhModal(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={savingWh}>Save Warehouse</SubmitButton>
          </div>
        </form>
      </Modal>

      <Modal open={trModal} onClose={() => setTrModal(false)} title="Inter-Warehouse Stock Transfer" size="lg">
        <form onSubmit={handleTransfer} className="space-y-3 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Date</label>
              <input type="date" required value={trForm.date} onChange={(e) => setTrForm((p) => ({ ...p, date: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">From Warehouse</label>
              <select required value={trForm.fromWarehouseId} onChange={(e) => setTrForm((p) => ({ ...p, fromWarehouseId: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">To Warehouse</label>
              <select required value={trForm.toWarehouseId} onChange={(e) => setTrForm((p) => ({ ...p, toWarehouseId: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
              </select>
            </div>
          </div>
          {trForm.items.map((line, i) => (
            <div key={i} className="grid grid-cols-3 gap-2">
              <select
                required
                value={line.itemId}
                onChange={(e) => {
                  const v = e.target.value;
                  setTrForm((p) => {
                    const next = [...p.items];
                    next[i] = { ...next[i], itemId: v };
                    return { ...p, items: next };
                  });
                }}
                className="col-span-2 px-2.5 py-1.5 border rounded bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <option value="">Select Product...</option>
                {items.map((it) => <option key={it._id} value={it._id}>{it.name} (Total: {it.currentStock})</option>)}
              </select>
              <input
                type="number"
                min="0.01"
                step="any"
                required
                value={line.qty}
                onChange={(e) => {
                  const v = e.target.value;
                  setTrForm((p) => {
                    const next = [...p.items];
                    next[i] = { ...next[i], qty: v };
                    return { ...p, items: next };
                  });
                }}
                className="px-2.5 py-1.5 border rounded text-right bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => setTrForm((p) => ({ ...p, items: [...p.items, { itemId: '', qty: 1 }] }))}
            className="text-xs font-semibold px-2.5 py-1 border rounded cursor-pointer"
            style={{ borderColor: 'var(--color-border)' }}
          >
            + Add Item
          </button>
          <div>
            <label className="block text-xs font-semibold mb-1">Notes</label>
            <input value={trForm.notes} onChange={(e) => setTrForm((p) => ({ ...p, notes: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={transferring} onClick={() => setTrModal(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={transferring} loadingText="Posting...">Post Transfer</SubmitButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
