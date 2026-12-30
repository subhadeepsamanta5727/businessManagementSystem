import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Sparkles } from 'lucide-react';
import Modal from '../Common/Modal';

export default function CommandPalette({ open, onClose, navItems = [], quickShortcuts = [], onOpenHelp }) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIdx(0);
    }
  }, [open]);

  const allEntries = useMemo(() => {
    const actions = quickShortcuts.map((q) => ({
      id: `act-${q.path}`,
      label: q.label,
      group: 'Quick Create',
      shortcut: q.shortcut,
      kind: 'action',
      run: () => navigate(q.path),
    }));

    const helpEntry = onOpenHelp
      ? [
          {
            id: 'act-shortcuts-help',
            label: 'View All Keyboard Shortcuts',
            group: 'Help',
            shortcut: '? / F1',
            kind: 'help',
            run: () => onOpenHelp(),
          },
        ]
      : [];

    const navEntries = navItems.map((item) => ({
      id: `nav-${item.id}`,
      label: item.label,
      group: item.group,
      shortcut: item.shortcut || '',
      kind: 'nav',
      run: () => navigate(item.path),
    }));

    return [...actions, ...navEntries, ...helpEntry];
  }, [navItems, quickShortcuts, navigate, onOpenHelp]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allEntries;
    return allEntries.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.shortcut || '').toLowerCase().includes(q)
    );
  }, [allEntries, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, open]);

  const executeEntry = (entry) => {
    if (!entry) return;
    onClose();
    entry.run();
  };

  const handleKeyDown = (e) => {
    if (filtered.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeEntry(filtered[activeIdx] || filtered[0]);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Quick Command Palette" subtitle="Jump to any module or create vouchers (Arrow keys + Enter)" size="md">
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type module, action, or shortcut (e.g. Sales, Alt+P, GSTR, Roles)..."
            className="w-full pl-9 pr-3 py-2 text-sm border rounded-md bg-transparent outline-none focus:ring-2"
            style={{ borderColor: 'var(--color-border)', '--tw-ring-color': 'var(--color-primary)' }}
          />
        </div>
        <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'var(--color-border)' }}>
          {filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => executeEntry(item)}
              className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded cursor-pointer text-left transition-colors ${
                idx === activeIdx ? 'bg-blue-500/15' : 'hover:bg-slate-500/10'
              }`}
            >
              <span className="flex items-center gap-2 font-medium min-w-0">
                {item.kind === 'action' ? (
                  <Plus className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : item.kind === 'help' ? (
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                ) : null}
                <span className="truncate">{item.label}</span>
              </span>
              <span className="flex items-center gap-2 shrink-0">
                {item.shortcut && (
                  <kbd
                    className="px-1.5 py-0.5 text-[10px] font-mono border rounded"
                    style={{ borderColor: 'var(--color-border)', color: 'var(--color-text-muted)' }}
                  >
                    {item.shortcut}
                  </kbd>
                )}
                <span className="text-[11px] px-2 py-0.5 rounded bg-slate-500/10" style={{ color: 'var(--color-text-muted)' }}>
                  {item.group}
                </span>
              </span>
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="py-6 text-center text-sm" style={{ color: 'var(--color-text-muted)' }}>
              No matching modules or actions found.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
