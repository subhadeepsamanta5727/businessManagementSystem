import { useCallback, useEffect, useState } from 'react';
import { ArrowUpDown, Edit3, History, Plus } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../components/Common/Toast';
import SheetGrid from '../components/SheetGrid/SheetGrid';
import Modal from '../components/Common/Modal';
import SubmitButton from '../components/Common/SubmitButton';
import { useAsyncSubmit } from '../hooks/useAsyncSubmit';
import { formatCurrency, formatDate } from '../utils/format';
import { SECONDARY_UNIT_OPTIONS, UNIT_CODES, UNIT_GROUPS, UNIT_OPTIONS } from '../utils/units';

const initialForm = {
  name: '',
  sku: '',
  itemType: 'product',
  category: 'General',
  hsnSac: '',
  primaryUnit: 'PCS',
  secondaryUnit: '',
  conversionRate: 1,
  salePrice: 0,
  purchasePrice: 0,
  mrp: 0,
  gstRate: 18,
  taxInclusive: false,
  openingStock: 0,
  lowStockThreshold: 5,
  description: '',
};

export default function ItemsPage() {
  const { can } = useAuth();
  const { publicBusiness } = useSettings();
  const { pushToast } = useToast();
  const sym = publicBusiness?.currencySymbol || '₹';

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [customPrimaryUnit, setCustomPrimaryUnit] = useState(false);
  const [customSecondaryUnit, setCustomSecondaryUnit] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ type: 'adjustment_in', quantity: 1, warehouseId: '', notes: '' });
  const [savingItem, runSaveItem] = useAsyncSubmit();
  const [savingCategory, runSaveCategory] = useAsyncSubmit();
  const [adjusting, runAdjust] = useAsyncSubmit();
  const [movementsModal, setMovementsModal] = useState(null);

  const loadItems = useCallback(async () => {
    try {
      const [iRes, cRes, wRes] = await Promise.all([
        api.get('/api/items'),
        api.get('/api/items/categories'),
        api.get('/api/warehouses'),
      ]);
      setItems(iRes.items || []);
      setCategories(cRes.categories || []);
      setWarehouses(wRes.warehouses || []);
    } catch (err) {
      pushToast(err.message, 'error');
    }
  }, [pushToast]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleSave = async (e) => {
    e.preventDefault();
    await runSaveItem(async () => {
      try {
        const payload = {
          ...form,
          primaryUnit: (form.primaryUnit || 'PCS').trim().toUpperCase(),
          secondaryUnit: (form.secondaryUnit || '').trim().toUpperCase(),
          conversionRate: Math.max(1, Number(form.conversionRate || 1)),
          salePrice: Number(form.salePrice || 0),
          purchasePrice: Number(form.purchasePrice || 0),
          mrp: Number(form.mrp || 0),
          gstRate: Number(form.gstRate || 0),
          taxInclusive: Boolean(form.taxInclusive),
          openingStock: Number(form.openingStock || 0),
          lowStockThreshold: Number(form.lowStockThreshold || 0),
        };
        if (editingId) {
          await api.put(`/api/items/${editingId}`, payload);
          pushToast('Item updated');
        } else {
          await api.post('/api/items', payload);
          pushToast('Item created');
        }
        setModalOpen(false);
        setEditingId(null);
        loadItems();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleInlineEdit = async (row, key, value) => {
    try {
      await api.patch(`/api/items/${row._id}/inline`, { [key]: value });
      pushToast('Item updated inline');
      loadItems();
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (!clean) return;
    await runSaveCategory(async () => {
      try {
        const res = await api.post('/api/items/categories', { name: clean });
        const createdName = res.category?.name || clean;
        pushToast(`Category "${createdName}" ready`);
        setNewCategoryName('');
        setCatModalOpen(false);
        await loadItems();
        if (modalOpen) {
          setForm((p) => ({ ...p, category: createdName }));
        }
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    await runAdjust(async () => {
      try {
        await api.post(`/api/items/${adjustTarget._id}/adjust-stock`, {
          ...adjustForm,
          quantity: Number(adjustForm.quantity),
        });
        pushToast('Stock adjusted');
        setAdjustTarget(null);
        loadItems();
      } catch (err) {
        pushToast(err.message, 'error');
      }
    });
  };

  const openMovements = async (item) => {
    try {
      const res = await api.get(`/api/items/${item._id}/movements`);
      setMovementsModal({ item, movements: res.movements || [] });
    } catch (err) {
      pushToast(err.message, 'error');
    }
  };

  const columns = [
    { key: 'name', label: 'Item Name', width: 220 },
    { key: 'sku', label: 'SKU', width: 115 },
    { key: 'category', label: 'Category', width: 110, editable: true },
    { key: 'hsnSac', label: 'HSN/SAC', width: 95, editable: true },
    {
      key: 'primaryUnit',
      label: 'Base Unit',
      width: 110,
      editable: true,
      editType: 'select',
      editOptions: UNIT_OPTIONS,
    },
    {
      key: 'secondaryUnit',
      label: 'Secondary Unit',
      width: 130,
      editable: true,
      editType: 'select',
      editOptions: SECONDARY_UNIT_OPTIONS,
      accessor: (r) => r.secondaryUnit || '',
      render: (r) => r.secondaryUnit || '-',
    },
    {
      key: 'conversionRate',
      label: 'Conv.',
      width: 140,
      editable: true,
      editType: 'number',
      accessor: (r) => Number(r.conversionRate || 1),
      render: (r) =>
        r.secondaryUnit
          ? `1 ${r.secondaryUnit} = ${r.conversionRate || 1} ${r.primaryUnit}`
          : '-',
    },
    { key: 'salePrice', label: 'Sale Price', align: 'right', width: 115, editable: true, editType: 'number', render: (r) => formatCurrency(r.salePrice, sym) },
    { key: 'purchasePrice', label: 'Purchase', align: 'right', width: 115, editable: true, editType: 'number', render: (r) => formatCurrency(r.purchasePrice, sym) },
    { key: 'gstRate', label: 'GST %', align: 'right', width: 80, editable: true, editType: 'number', render: (r) => `${r.gstRate}%` },
    {
      key: 'taxInclusive',
      label: 'Tax Mode',
      width: 100,
      accessor: (r) => (r.taxInclusive ? 'Included' : 'Excluded'),
      render: (r) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
            r.taxInclusive ? 'bg-blue-500/15 text-blue-600' : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
          }`}
        >
          {r.taxInclusive ? 'Tax Incl.' : 'Tax Excl.'}
        </span>
      ),
    },
    {
      key: 'currentStock',
      label: 'Stock',
      align: 'right',
      width: 100,
      render: (r) =>
        r.itemType === 'service' ? (
          <span className="text-[11px] opacity-60">Service</span>
        ) : (
          <span className={`font-bold ${r.isLowStock ? 'text-red-500' : 'text-emerald-600'}`}>
            {r.currentStock} {r.primaryUnit}
          </span>
        ),
    },
    ...(publicBusiness?.enableMultiWarehouse
      ? [
          {
            key: 'warehouseBreakdown',
            label: 'Godown Split',
            width: 180,
            accessor: (r) => (r.warehouseStocks || []).map((w) => `${w.warehouseCode}:${w.quantity}`).join(' | '),
          },
        ]
      : []),
    {
      key: 'actions',
      label: 'Actions',
      width: 120,
      sortable: false,
      filterable: false,
      exportable: false,
      render: (r) => (
        <div className="flex items-center gap-1">
          {r.itemType === 'product' && (
            <>
              <button type="button" onClick={() => openMovements(r)} title="Stock History" className="p-1 text-blue-600 hover:bg-blue-500/10 rounded cursor-pointer">
                <History className="w-3.5 h-3.5" />
              </button>
              {can('items', 'edit') && (
                <button
                  type="button"
                  onClick={() => {
                    setAdjustTarget(r);
                    setAdjustForm({ type: 'adjustment_in', quantity: 1, warehouseId: warehouses[0]?._id || '', notes: '' });
                  }}
                  title="Adjust Stock"
                  className="p-1 text-amber-600 hover:bg-amber-500/10 rounded cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          )}
          {can('items', 'edit') && (
            <button
              type="button"
              onClick={() => {
                setEditingId(r._id);
                setForm({ ...initialForm, ...r });
                setCustomPrimaryUnit(Boolean(r.primaryUnit && !UNIT_CODES.has(r.primaryUnit.toUpperCase())));
                setCustomSecondaryUnit(Boolean(r.secondaryUnit && !UNIT_CODES.has(r.secondaryUnit.toUpperCase())));
                setModalOpen(true);
              }}
              title="Edit Item"
              className="p-1 hover:bg-slate-500/15 rounded cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Items & Inventory</h1>
          <p className="text-xs" style={{ color: 'var(--color-text-muted)' }}>
            Double-click Base Unit, Secondary Unit, Conversion, Sale Price, Purchase, GST%, or HSN in the sheet to edit inline
          </p>
        </div>
        {can('items', 'create') && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCatModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border rounded-md cursor-pointer hover:bg-slate-500/10"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Create Category
            </button>
            <button
              type="button"
              data-shortcut-new="true"
              onClick={() => {
                setEditingId(null);
                setForm(initialForm);
                setCustomPrimaryUnit(false);
                setCustomSecondaryUnit(false);
                setModalOpen(true);
              }}
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Item
            </button>
          </div>
        )}
      </div>

      <SheetGrid
        title="Items & Stock"
        data={items}
        columns={columns}
        exportFilename="items-stock"
        canEdit={can('items', 'edit')}
        canExport={can('items', 'export')}
        onCellEdit={handleInlineEdit}
      />

      {/* Item Form Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Item' : 'Add Product / Service'} size="lg">
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Item Name *</label>
            <input required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Type</label>
            <select value={form.itemType} onChange={(e) => setForm((p) => ({ ...p, itemType: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
              <option value="product">Product (Tracked Stock)</option>
              <option value="service">Service (Non-Stock)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">SKU / Code</label>
            <input value={form.sku} onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">HSN / SAC</label>
            <input value={form.hsnSac} onChange={(e) => setForm((p) => ({ ...p, hsnSac: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Category</label>
            <div className="flex gap-1.5">
              <select
                value={form.category}
                onChange={(e) => {
                  if (e.target.value === '__NEW_CAT__') {
                    setCatModalOpen(true);
                    return;
                  }
                  setForm((p) => ({ ...p, category: e.target.value }));
                }}
                className="flex-1 px-2.5 py-1.5 border rounded bg-transparent"
                style={{ borderColor: 'var(--color-border)' }}
              >
                {categories.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
                {!categories.some((c) => c.name === form.category) && form.category && (
                  <option value={form.category}>{form.category}</option>
                )}
                <option value="__NEW_CAT__">+ Create New Category...</option>
              </select>
              <button
                type="button"
                onClick={() => setCatModalOpen(true)}
                className="px-2.5 py-1.5 text-xs font-semibold border rounded hover:bg-slate-500/10 cursor-pointer shrink-0"
                style={{ borderColor: 'var(--color-border)' }}
              >
                + New
              </button>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Base Unit *</label>
            {customPrimaryUnit ? (
              <div className="flex gap-1.5">
                <input
                  required
                  placeholder="Enter custom unit (e.g. COIL)"
                  value={form.primaryUnit}
                  onChange={(e) => setForm((p) => ({ ...p, primaryUnit: e.target.value.toUpperCase() }))}
                  className="flex-1 px-2.5 py-1.5 border rounded bg-transparent"
                  style={{ borderColor: 'var(--color-border)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setCustomPrimaryUnit(false);
                    if (!UNIT_CODES.has((form.primaryUnit || '').toUpperCase())) {
                      setForm((p) => ({ ...p, primaryUnit: 'PCS' }));
                    }
                  }}
                  className="px-2 py-1 text-xs border rounded cursor-pointer hover:bg-slate-500/10"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  List
                </button>
              </div>
            ) : (
              <select
                required
                value={form.primaryUnit || 'PCS'}
                onChange={(e) => {
                  if (e.target.value === '__CUSTOM__') {
                    setCustomPrimaryUnit(true);
                    return;
                  }
                  setForm((p) => ({ ...p, primaryUnit: e.target.value }));
                }}
                className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
              >
                {UNIT_GROUPS.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.units.map((u) => (
                      <option key={u.value} value={u.value}>{u.label}</option>
                    ))}
                  </optgroup>
                ))}
                <option value="__CUSTOM__">+ Custom Unit...</option>
              </select>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Secondary Unit (Optional)</label>
            {customSecondaryUnit ? (
              <div className="flex gap-1.5">
                <input
                  placeholder="Enter custom unit (e.g. STRIP)"
                  value={form.secondaryUnit || ''}
                  onChange={(e) => setForm((p) => ({ ...p, secondaryUnit: e.target.value.toUpperCase() }))}
                  className="flex-1 px-2.5 py-1.5 border rounded bg-transparent"
                  style={{ borderColor: 'var(--color-border)' }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setCustomSecondaryUnit(false);
                    if (!UNIT_CODES.has((form.secondaryUnit || '').toUpperCase())) {
                      setForm((p) => ({ ...p, secondaryUnit: '', conversionRate: 1 }));
                    }
                  }}
                  className="px-2 py-1 text-xs border rounded cursor-pointer hover:bg-slate-500/10"
                  style={{ borderColor: 'var(--color-border)' }}
                >
                  List
                </button>
              </div>
            ) : (
              <select
                value={form.secondaryUnit || ''}
                onChange={(e) => {
                  if (e.target.value === '__CUSTOM__') {
                    setCustomSecondaryUnit(true);
                    return;
                  }
                  const val = e.target.value;
                  setForm((p) => ({
                    ...p,
                    secondaryUnit: val,
                    conversionRate: val ? p.conversionRate || 1 : 1,
                  }));
                }}
                className="w-full px-2.5 py-1.5 border rounded bg-transparent"
                style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
              >
                <option value="">None (No secondary unit)</option>
                {UNIT_GROUPS.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.units.map((u) => (
                      <option key={u.value} value={u.value}>{u.label}</option>
                    ))}
                  </optgroup>
                ))}
                <option value="__CUSTOM__">+ Custom Unit...</option>
              </select>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              {form.secondaryUnit
                ? `Conversion (1 ${form.secondaryUnit} = ? ${form.primaryUnit || 'BASE'})`
                : 'Conversion (1 Sec = ? Base)'}
            </label>
            <input
              type="number"
              step="any"
              min="1"
              value={form.conversionRate ?? 1}
              onChange={(e) => setForm((p) => ({ ...p, conversionRate: e.target.value }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
            {form.secondaryUnit && Number(form.salePrice || 0) > 0 && Number(form.conversionRate || 1) > 1 && (
              <p className="text-[11px] opacity-75 mt-1">
                1 {form.primaryUnit || 'BASE'} = {formatCurrency(Number(form.salePrice), sym)} • 1 {form.secondaryUnit} ={' '}
                {formatCurrency(Number(form.salePrice) * Number(form.conversionRate), sym)}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Sale Price</label>
            <input type="number" step="any" min="0" value={form.salePrice} onChange={(e) => setForm((p) => ({ ...p, salePrice: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Purchase Price</label>
            <input type="number" step="any" min="0" value={form.purchasePrice} onChange={(e) => setForm((p) => ({ ...p, purchasePrice: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GST %</label>
            <select value={form.gstRate} onChange={(e) => setForm((p) => ({ ...p, gstRate: Number(e.target.value) }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
              {[0, 5, 12, 18, 28].map((r) => (
                <option key={r} value={r}>{r}% GST</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Tax Include / Exclude</label>
            <select
              value={form.taxInclusive ? 'inclusive' : 'exclusive'}
              onChange={(e) => setForm((p) => ({ ...p, taxInclusive: e.target.value === 'inclusive' }))}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <option value="exclusive">Tax Excluded (+GST extra)</option>
              <option value="inclusive">Tax Included (GST in price)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Low Stock Alert</label>
            <input type="number" min="0" value={form.lowStockThreshold} onChange={(e) => setForm((p) => ({ ...p, lowStockThreshold: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          {!editingId && form.itemType === 'product' && (
            <div>
              <label className="block text-xs font-semibold mb-1">Opening Stock</label>
              <input type="number" min="0" value={form.openingStock} onChange={(e) => setForm((p) => ({ ...p, openingStock: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
            </div>
          )}
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" disabled={savingItem} onClick={() => setModalOpen(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={savingItem}>Save Item</SubmitButton>
          </div>
        </form>
      </Modal>

      {/* Create Category Modal */}
      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="Create Item Category" size="sm">
        <form onSubmit={handleCreateCategory} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Category Name *</label>
            <input
              required
              autoFocus
              placeholder="e.g. Cables, Laptops, Hardware"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="w-full px-2.5 py-1.5 border rounded bg-transparent"
              style={{ borderColor: 'var(--color-border)' }}
            />
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {categories.map((c) => (
              <span key={c.name} className="text-[11px] px-2 py-0.5 rounded bg-slate-500/10">
                {c.name}
              </span>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={savingCategory} onClick={() => setCatModalOpen(false)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>
              Cancel
            </button>
            <SubmitButton loading={savingCategory} className="px-4 py-1.5 text-xs">
              Save Category
            </SubmitButton>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal open={Boolean(adjustTarget)} onClose={() => setAdjustTarget(null)} title={`Adjust Stock — ${adjustTarget?.name || ''}`} size="sm">
        <form onSubmit={handleAdjust} className="space-y-3 text-sm">
          <div>
            <label className="block text-xs font-semibold mb-1">Adjustment Type</label>
            <select value={adjustForm.type} onChange={(e) => setAdjustForm((p) => ({ ...p, type: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
              <option value="adjustment_in">Add Stock (+)</option>
              <option value="adjustment_out">Reduce Stock (-)</option>
            </select>
          </div>
          {publicBusiness?.enableMultiWarehouse && (
            <div>
              <label className="block text-xs font-semibold mb-1">Warehouse</label>
              <select value={adjustForm.warehouseId} onChange={(e) => setAdjustForm((p) => ({ ...p, warehouseId: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }}>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold mb-1">Quantity</label>
            <input type="number" step="any" min="0.01" required value={adjustForm.quantity} onChange={(e) => setAdjustForm((p) => ({ ...p, quantity: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Reason / Notes</label>
            <input value={adjustForm.notes} onChange={(e) => setAdjustForm((p) => ({ ...p, notes: e.target.value }))} className="w-full px-2.5 py-1.5 border rounded bg-transparent" style={{ borderColor: 'var(--color-border)' }} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" disabled={adjusting} onClick={() => setAdjustTarget(null)} className="px-4 py-1.5 text-xs border rounded cursor-pointer hover:bg-slate-500/10 disabled:opacity-50" style={{ borderColor: 'var(--color-border)' }}>Cancel</button>
            <SubmitButton loading={adjusting} loadingText="Applying..." className="px-4 py-1.5 text-xs">Apply Adjustment</SubmitButton>
          </div>
        </form>
      </Modal>

      {/* Stock Movement History Modal */}
      <Modal open={Boolean(movementsModal)} onClose={() => setMovementsModal(null)} title={`Stock Ledger — ${movementsModal?.item?.name || ''}`} size="lg">
        {movementsModal && (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b bg-slate-500/5 text-left" style={{ borderColor: 'var(--color-border)' }}>
                <th className="p-2">Date</th>
                <th className="p-2">Type</th>
                <th className="p-2">Warehouse</th>
                <th className="p-2">Voucher</th>
                <th className="p-2 text-right">Qty Change</th>
                <th className="p-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {movementsModal.movements.map((m) => (
                <tr key={m._id} className="border-b" style={{ borderColor: 'var(--color-border)' }}>
                  <td className="p-2">{formatDate(m.date)}</td>
                  <td className="p-2 uppercase text-[11px]">{m.movementType}</td>
                  <td className="p-2">{m.warehouseId?.name || 'Main'}</td>
                  <td className="p-2 font-mono">{m.voucherNo || '-'}</td>
                  <td className={`p-2 text-right font-bold ${m.quantityChange >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                    {m.quantityChange >= 0 ? '+' : ''}{m.quantityChange}
                  </td>
                  <td className="p-2 text-right font-semibold">{m.balanceAfter}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Modal>
    </div>
  );
}
