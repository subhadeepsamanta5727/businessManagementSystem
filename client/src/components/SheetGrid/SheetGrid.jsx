import { useEffect, useMemo, useRef, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { exportRowsToSheet } from '../../utils/exportSheet';

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push('...');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push('...');
  pages.push(totalPages);
  return pages;
}

const DENSITY_PAD = {
  compact: 'px-2.5 py-1.5 text-xs',
  normal: 'px-3 py-2 text-[13px]',
  comfortable: 'px-4 py-2.5 text-sm',
};

function colIndexToLetters(index) {
  let num = index + 1;
  let letters = '';
  while (num > 0) {
    const rem = (num - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    num = Math.floor((num - 1) / 26);
  }
  return letters;
}

export default function SheetGrid({
  title,
  data = [],
  columns = [],
  exportFilename = 'report',
  onCellEdit,
  canExport = true,
  canEdit = false,
  actionsSlot,
  emptyText = 'No records found.',
  rowKey = '_id',
  initialDensity = 'compact',
  initialPageSize = 25,
}) {
  const [sorting, setSorting] = useState([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnFilters, setColumnFilters] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [showColMenu, setShowColMenu] = useState(false);
  const [columnVisibility, setColumnVisibility] = useState({});
  const [density, setDensity] = useState(initialDensity);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: initialPageSize });
  const [activeCell, setActiveCell] = useState({ row: 0, col: 0 });
  const [editingCell, setEditingCell] = useState(null);
  const gridWrapperRef = useRef(null);
  const theadRef = useRef(null);
  const activeCellRef = useRef(null);
  const navByKeyRef = useRef(false);

  const tableColumns = useMemo(() => {
    return columns.map((col, idx) => ({
      id: col.key,
      accessorFn: (row) => (typeof col.accessor === 'function' ? col.accessor(row) : row[col.key]),
      header: col.label,
      size: col.width || 140,
      enableSorting: col.sortable !== false,
      enableColumnFilter: col.filterable !== false,
      meta: { col, isFirst: idx === 0 },
      cell: (info) => {
        const row = info.row.original;
        const val = info.getValue();
        const isEditing =
          editingCell && editingCell.rowId === (row[rowKey] || info.row.id) && editingCell.colKey === col.key;

        if (isEditing) {
          if (col.editType === 'select' && Array.isArray(col.editOptions)) {
            return (
              <select
                autoFocus
                value={editingCell.value ?? ''}
                onChange={async (e) => {
                  const nextVal = e.target.value;
                  setEditingCell(null);
                  if (onCellEdit && nextVal !== (val ?? '')) {
                    await onCellEdit(row, col.key, nextVal);
                  }
                }}
                onBlur={() => setEditingCell(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setEditingCell(null);
                }}
                className="w-full px-1 py-0.5 border rounded bg-white text-slate-900 text-xs outline-none"
                style={{ borderColor: 'var(--color-primary)' }}
              >
                {col.editOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            );
          }

          return (
            <input
              autoFocus
              type={col.editType || 'text'}
              value={editingCell.value}
              onChange={(e) => setEditingCell((prev) => ({ ...prev, value: e.target.value }))}
              onBlur={async () => {
                const nextVal = col.editType === 'number' ? Number(editingCell.value) : editingCell.value;
                setEditingCell(null);
                if (onCellEdit && nextVal !== val) {
                  await onCellEdit(row, col.key, nextVal);
                }
              }}
              onKeyDown={async (e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
                else if (e.key === 'Escape') setEditingCell(null);
              }}
              className="w-full px-1.5 py-0.5 border rounded bg-white text-slate-900 text-xs outline-none"
              style={{ borderColor: 'var(--color-primary)' }}
            />
          );
        }

        if (typeof col.render === 'function') {
          return col.render(row, val);
        }
        return val ?? '-';
      },
    }));
  }, [columns, editingCell, onCellEdit, rowKey]);

  const table = useReactTable({
    data,
    columns: tableColumns,
    state: {
      sorting,
      globalFilter,
      columnFilters,
      columnVisibility,
      pagination,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: (val) => {
      setGlobalFilter(val);
      setPagination((p) => ({ ...p, pageIndex: 0 }));
    },
    onColumnFiltersChange: (updater) => {
      setColumnFilters(updater);
      setPagination((p) => ({ ...p, pageIndex: 0 }));
    },
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    columnResizeMode: 'onChange',
  });

  const rows = table.getRowModel().rows;
  const filteredTotal = table.getFilteredRowModel().rows.length;
  const pageCount = Math.max(1, table.getPageCount());
  const currentPageIndex = Math.min(pagination.pageIndex, pageCount - 1);
  const pageSize = pagination.pageSize;
  const startRowNum = filteredTotal === 0 ? 0 : currentPageIndex * pageSize + 1;
  const endRowNum = Math.min(filteredTotal, currentPageIndex * pageSize + rows.length);

  useEffect(() => {
    if (pagination.pageIndex > 0 && pagination.pageIndex >= pageCount) {
      setPagination((p) => ({ ...p, pageIndex: Math.max(0, pageCount - 1) }));
    }
  }, [pageCount, pagination.pageIndex]);

  const visibleLeafCols = table.getVisibleLeafColumns();
  const cellPad = DENSITY_PAD[density] || DENSITY_PAD.compact;

  const activeRow = rows[activeCell.row];
  const activeCol = visibleLeafCols[activeCell.col];
  const activeCoord = `${colIndexToLetters(activeCell.col)}${startRowNum + activeCell.row}`;
  const activeRawValue = activeRow && activeCol ? activeRow.getValue(activeCol.id) : '';
  const activeColEditable = Boolean(activeCol?.columnDef?.meta?.col?.editable && canEdit);

  const hasActiveFilters = Boolean(globalFilter) || columnFilters.length > 0 || sorting.length > 0;

  useEffect(() => {
    if (!navByKeyRef.current) return;
    navByKeyRef.current = false;

    const wrapper = gridWrapperRef.current;
    const cellEl = activeCellRef.current;
    if (!wrapper || !cellEl) return;

    const wrapRect = wrapper.getBoundingClientRect();
    const cellRect = cellEl.getBoundingClientRect();
    const headerHeight = theadRef.current ? theadRef.current.getBoundingClientRect().height : 0;

    // Keep cell clear of sticky thead and bottom edge
    const visibleTop = wrapRect.top + headerHeight;
    const visibleBottom = wrapRect.top + wrapper.clientHeight;
    if (cellRect.top < visibleTop) {
      wrapper.scrollTop -= visibleTop - cellRect.top;
    } else if (cellRect.bottom > visibleBottom) {
      wrapper.scrollTop += cellRect.bottom - visibleBottom;
    }

    // Keep non-frozen cell clear of sticky left columns (# + col 0) and right edge
    if (cellEl.classList.contains('sheet-frozen')) {
      wrapper.scrollLeft = 0;
    } else {
      const frozenHeaders = theadRef.current?.querySelectorAll('tr:first-child th.sheet-frozen') || [];
      let frozenWidth = 0;
      frozenHeaders.forEach((th) => {
        frozenWidth += th.getBoundingClientRect().width;
      });
      const visibleLeft = wrapRect.left + frozenWidth;
      const visibleRight = wrapRect.left + wrapper.clientWidth;
      if (cellRect.left < visibleLeft) {
        wrapper.scrollLeft -= visibleLeft - cellRect.left;
      } else if (cellRect.right > visibleRight) {
        wrapper.scrollLeft += cellRect.right - visibleRight;
      }
    }
  }, [activeCell]);

  const handleGridKeyDown = (e) => {
    if (editingCell) return;
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Tab', 'Enter', 'F2'];
    if (!keys.includes(e.key)) return;
    if (rows.length === 0 || visibleLeafCols.length === 0) return;

    const maxRow = rows.length - 1;
    const maxCol = visibleLeafCols.length - 1;

    if (e.altKey && (e.key === 'PageDown' || e.key === 'PageUp')) {
      e.preventDefault();
      if (e.key === 'PageDown' && table.getCanNextPage()) {
        table.nextPage();
        setActiveCell((p) => ({ ...p, row: 0 }));
      } else if (e.key === 'PageUp' && table.getCanPreviousPage()) {
        table.previousPage();
        setActiveCell((p) => ({ ...p, row: 0 }));
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      navByKeyRef.current = true;
      setActiveCell((p) => ({ ...p, row: Math.min(maxRow, p.row + 1) }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      navByKeyRef.current = true;
      setActiveCell((p) => ({ ...p, row: Math.max(0, p.row - 1) }));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      navByKeyRef.current = true;
      setActiveCell((p) => ({ ...p, col: Math.min(maxCol, p.col + 1) }));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      navByKeyRef.current = true;
      setActiveCell((p) => ({ ...p, col: Math.max(0, p.col - 1) }));
    } else if (e.key === 'Home') {
      e.preventDefault();
      navByKeyRef.current = true;
      setActiveCell((p) => (e.ctrlKey ? { row: 0, col: 0 } : { ...p, col: 0 }));
    } else if (e.key === 'End') {
      e.preventDefault();
      navByKeyRef.current = true;
      setActiveCell((p) => (e.ctrlKey ? { row: maxRow, col: maxCol } : { ...p, col: maxCol }));
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault();
      navByKeyRef.current = true;
      const step = Math.max(1, Math.floor((gridWrapperRef.current?.clientHeight || 360) / 34) - 2);
      setActiveCell((p) => ({
        ...p,
        row: e.key === 'PageDown' ? Math.min(maxRow, p.row + step) : Math.max(0, p.row - step),
      }));
    } else if (e.key === 'Tab') {
      e.preventDefault();
      navByKeyRef.current = true;
      setActiveCell((p) => {
        if (e.shiftKey) {
          if (p.col > 0) return { ...p, col: p.col - 1 };
          if (p.row > 0) return { row: p.row - 1, col: maxCol };
          return p;
        }
        if (p.col < maxCol) return { ...p, col: p.col + 1 };
        if (p.row < maxRow) return { row: p.row + 1, col: 0 };
        return p;
      });
    } else if (e.key === 'Enter' || e.key === 'F2') {
      const colCfg = activeCol?.columnDef?.meta?.col;
      if (activeRow && colCfg?.editable && canEdit && onCellEdit) {
        e.preventDefault();
        const rawVal = typeof colCfg.accessor === 'function' ? colCfg.accessor(activeRow.original) : activeRow.original[colCfg.key];
        setEditingCell({
          rowId: activeRow.original[rowKey] || activeRow.id,
          colKey: colCfg.key,
          value: rawVal ?? '',
        });
      }
    }
  };

  const handleExport = (fmt) => {
    const filteredData = table.getFilteredRowModel().rows.map((r) => r.original);
    const visibleColKeys = new Set(visibleLeafCols.map((c) => c.id));
    const exportCols = columns.filter((c) => visibleColKeys.has(c.key) && c.exportable !== false);
    exportRowsToSheet(filteredData, exportCols, exportFilename, fmt);
  };

  return (
    <div className="sheet-shell">
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-b"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="flex items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              data-sheet-search="true"
              value={globalFilter ?? ''}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={`Search ${title || 'sheet'}... (Alt+F)`}
              aria-label="Search table"
              className="w-full pl-8 pr-2.5 py-1.5 text-xs border rounded-lg bg-transparent outline-none focus:ring-2"
              style={{ borderColor: 'var(--color-border)', '--tw-ring-color': 'var(--color-primary)' }}
            />
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setGlobalFilter('');
                setColumnFilters([]);
                setSorting([]);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md bg-amber-500/15 text-amber-600 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 relative">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-lg cursor-pointer ${
              showFilters ? 'bg-blue-600/10 border-blue-500/40 text-blue-600' : ''
            }`}
            style={{ borderColor: 'var(--color-border)' }}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Columns Filter</span>
          </button>

          <select
            value={density}
            onChange={(e) => setDensity(e.target.value)}
            aria-label="Row density"
            className="px-2 py-1.5 text-xs border rounded-lg bg-transparent cursor-pointer"
            style={{ borderColor: 'var(--color-border)' }}
          >
            <option value="compact">Compact</option>
            <option value="normal">Normal</option>
            <option value="comfortable">Relaxed</option>
          </select>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowColMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-lg cursor-pointer"
              style={{ borderColor: 'var(--color-border)' }}
            >
              <Columns3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Columns</span>
            </button>
            {showColMenu && (
              <div
                className="absolute right-0 mt-1 w-48 p-2 border rounded-lg shadow-xl z-50 max-h-64 overflow-y-auto"
                style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
              >
                {table.getAllLeafColumns().map((col) => (
                  <label key={col.id} className="flex items-center gap-2 py-1 px-1.5 text-xs cursor-pointer hover:bg-slate-500/10 rounded">
                    <input
                      type="checkbox"
                      checked={col.getIsVisible()}
                      onChange={col.getToggleVisibilityHandler()}
                    />
                    <span className="truncate">{col.columnDef.header}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {canExport && (
            <>
              <button
                type="button"
                onClick={() => handleExport('xlsx')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 border-emerald-600/25 hover:bg-emerald-600/20"
                title="Export Excel (.xlsx)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Excel</span>
              </button>
              <button
                type="button"
                onClick={() => handleExport('csv')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border rounded-lg cursor-pointer hover:bg-slate-500/10"
                style={{ borderColor: 'var(--color-border)' }}
                title="Export CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">CSV</span>
              </button>
            </>
          )}

          {actionsSlot}
        </div>
      </div>

      {/* Google Sheets Formula / Cell Inspector Bar */}
      <div
        className="flex items-center gap-2 px-3 py-1.5 border-b text-xs bg-slate-500/[0.03]"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-500/10 min-w-[44px] text-center">
          {rows.length > 0 ? activeCoord : '—'}
        </span>
        <span className="font-serif italic font-semibold opacity-55 px-1">fx</span>
        <span className="truncate flex-1 font-mono text-[11.5px]" style={{ color: 'var(--color-text-muted)' }}>
          {activeCol ? `${activeCol.columnDef.header}: ${activeRawValue ?? ''}` : 'Select any cell to inspect'}
        </span>
        {activeColEditable && (
          <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-600 shrink-0">
            Double-click / Enter to edit
          </span>
        )}
      </div>

      {/* Spreadsheet Grid */}
      <div
        ref={gridWrapperRef}
        tabIndex={0}
        role="region"
        aria-label={title || 'Data spreadsheet'}
        onKeyDown={handleGridKeyDown}
        className="sheet-wrapper outline-none focus-visible:ring-2 border-0 rounded-none"
        style={{ '--tw-ring-color': 'var(--color-primary)' }}
      >
        <table className="sheet-table" style={{ width: table.getTotalSize() }}>
          <thead ref={theadRef}>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                <th scope="col" className="w-10 text-center text-[11px] font-mono sheet-frozen" style={{ color: 'var(--color-text-muted)' }}>
                  #
                </th>
                {hg.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const isSortable = header.column.getCanSort();
                  const isFirst = header.column.columnDef.meta?.isFirst;
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                      style={{ width: header.getSize(), left: isFirst ? '40px' : undefined }}
                      className={`relative text-left ${isFirst ? 'sheet-frozen' : ''} ${isSortable ? '' : cellPad}`}
                    >
                      {isSortable ? (
                        <button
                          type="button"
                          aria-description="Sortable"
                          onClick={header.column.getToggleSortingHandler()}
                          className={`w-full flex items-center justify-between gap-1 text-left font-semibold cursor-pointer ${cellPad}`}
                        >
                          <span className="truncate">
                            {flexRender(header.column.columnDef.header, header.getContext())}
                          </span>
                          <span aria-hidden="true" className="opacity-60 shrink-0">
                            {sorted === 'asc' ? (
                              <ArrowUp className="w-3 h-3 text-blue-500" />
                            ) : sorted === 'desc' ? (
                              <ArrowDown className="w-3 h-3 text-blue-500" />
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-35" />
                            )}
                          </span>
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                      <div
                        onMouseDown={header.getResizeHandler()}
                        onTouchStart={header.getResizeHandler()}
                        className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-blue-500/60"
                      />
                    </th>
                  );
                })}
              </tr>
            ))}
            {showFilters && (
              <tr>
                <th className="sheet-frozen" />
                {visibleLeafCols.map((col, idx) => (
                  <th
                    key={col.id}
                    className={`p-1 ${idx === 0 ? 'sheet-frozen' : ''}`}
                    style={{ left: idx === 0 ? '40px' : undefined }}
                  >
                    {col.getCanFilter() ? (
                      <input
                        type="text"
                        value={col.getFilterValue() ?? ''}
                        onChange={(e) => col.setFilterValue(e.target.value)}
                        placeholder="Filter..."
                        className="w-full px-1.5 py-1 text-[11px] font-normal border rounded bg-transparent outline-none"
                        style={{ borderColor: 'var(--color-border)' }}
                      />
                    ) : null}
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={visibleLeafCols.length + 1} className="p-10 text-center text-sm" style={{ color: 'var(--color-text-muted)' }}>
                  {emptyText}
                </td>
              </tr>
            ) : (
              rows.map((row, rIdx) => (
                <tr key={row.id}>
                  <td
                    className="w-10 text-center text-[11px] font-mono sheet-frozen"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {currentPageIndex * pageSize + rIdx + 1}
                  </td>
                  {row.getVisibleCells().map((cell, cIdx) => {
                    const colCfg = cell.column.columnDef.meta?.col;
                    const isFirst = cell.column.columnDef.meta?.isFirst;
                    const isActive = activeCell.row === rIdx && activeCell.col === cIdx;
                    const isEditableCell = Boolean(colCfg?.editable && canEdit);
                    const alignClass =
                      colCfg?.align === 'right'
                        ? 'text-right tabular-nums'
                        : colCfg?.align === 'center'
                        ? 'text-center'
                        : 'text-left';

                    return (
                      <td
                        key={cell.id}
                        ref={isActive ? activeCellRef : undefined}
                        style={{ width: cell.column.getSize(), left: isFirst ? '40px' : undefined }}
                        onClick={() => setActiveCell({ row: rIdx, col: cIdx })}
                        onDoubleClick={() => {
                          if (isEditableCell && onCellEdit) {
                            const rawVal =
                              typeof colCfg.accessor === 'function'
                                ? colCfg.accessor(row.original)
                                : row.original[colCfg.key];
                            setEditingCell({
                              rowId: row.original[rowKey] || row.id,
                              colKey: colCfg.key,
                              value: rawVal ?? '',
                            });
                          }
                        }}
                        className={`${cellPad} ${alignClass} ${isFirst ? 'sheet-frozen font-medium' : ''} ${
                          isActive ? 'sheet-cell-active' : ''
                        } ${isEditableCell ? 'cursor-cell sheet-cell-editable' : ''}`}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Sheet Status & Pagination Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t text-[11px]"
        style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Showing <strong>{startRowNum}</strong>–<strong>{endRowNum}</strong> of <strong>{filteredTotal}</strong>
            {filteredTotal !== data.length ? ` (filtered from ${data.length})` : ''} rows • {visibleLeafCols.length} columns
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5">
            <span>Rows:</span>
            <select
              aria-label="Rows per page"
              value={pageSize >= Math.max(data.length, 10000) ? 'all' : pageSize}
              onChange={(e) => {
                const val = e.target.value;
                const nextSize = val === 'all' ? Math.max(data.length, 10000) : Number(val);
                setPagination({ pageIndex: 0, pageSize: nextSize });
                setActiveCell((p) => ({ ...p, row: 0 }));
              }}
              className="px-1.5 py-0.5 border rounded cursor-pointer font-medium"
              style={{ backgroundColor: 'var(--color-card-bg)', borderColor: 'var(--color-border)' }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value="all">All</option>
            </select>
          </label>

          {pageCount > 1 && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  table.setPageIndex(0);
                  setActiveCell((p) => ({ ...p, row: 0 }));
                }}
                disabled={!table.getCanPreviousPage()}
                title="First Page"
                aria-label="First Page"
                className="p-1 rounded border disabled:opacity-35 cursor-pointer hover:bg-slate-500/10"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  table.previousPage();
                  setActiveCell((p) => ({ ...p, row: 0 }));
                }}
                disabled={!table.getCanPreviousPage()}
                title="Previous Page"
                aria-label="Previous Page"
                className="p-1 rounded border disabled:opacity-35 cursor-pointer hover:bg-slate-500/10"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {getPageNumbers(currentPageIndex + 1, pageCount).map((pNum, idx) =>
                pNum === '...' ? (
                  <span key={`e-${idx}`} className="px-1">…</span>
                ) : (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => {
                      table.setPageIndex(pNum - 1);
                      setActiveCell((p) => ({ ...p, row: 0 }));
                    }}
                    className={`min-w-[24px] h-6 px-1.5 rounded border text-[11px] font-semibold cursor-pointer ${
                      pNum === currentPageIndex + 1 ? 'text-white' : 'hover:bg-slate-500/10'
                    }`}
                    style={
                      pNum === currentPageIndex + 1
                        ? { backgroundColor: 'var(--color-primary)', borderColor: 'var(--color-primary)' }
                        : { borderColor: 'var(--color-border)' }
                    }
                  >
                    {pNum}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => {
                  table.nextPage();
                  setActiveCell((p) => ({ ...p, row: 0 }));
                }}
                disabled={!table.getCanNextPage()}
                title="Next Page"
                aria-label="Next Page"
                className="p-1 rounded border disabled:opacity-35 cursor-pointer hover:bg-slate-500/10"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  table.setPageIndex(pageCount - 1);
                  setActiveCell((p) => ({ ...p, row: 0 }));
                }}
                disabled={!table.getCanNextPage()}
                title="Last Page"
                aria-label="Last Page"
                className="p-1 rounded border disabled:opacity-35 cursor-pointer hover:bg-slate-500/10"
                style={{ borderColor: 'var(--color-border)' }}
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
