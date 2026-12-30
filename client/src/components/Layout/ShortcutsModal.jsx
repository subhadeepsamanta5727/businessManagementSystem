import Modal from '../Common/Modal';

const SHORTCUT_GROUPS = [
  {
    title: 'Global & Quick Create',
    items: [
      { keys: 'Ctrl + K / /', desc: 'Open Quick Command Palette' },
      { keys: '? or F1', desc: 'Show Keyboard Shortcuts Help' },
      { keys: 'Alt + S', desc: 'New Sales Invoice' },
      { keys: 'Alt + P', desc: 'New Purchase Bill' },
      { keys: 'Alt + E', desc: 'New Estimate / Quote' },
      { keys: 'Alt + R', desc: 'New Payment In / Out' },
      { keys: 'Alt + X', desc: 'Record New Expense' },
      { keys: 'Alt + C / D', desc: 'New Credit Note / Debit Note' },
      { keys: 'Alt + N', desc: 'Add / Create New on Current Page' },
      { keys: 'Alt + F', desc: 'Focus Table Search Box' },
      { keys: 'Alt + M', desc: 'Toggle Light / Dark Mode' },
      { keys: 'Alt + B', desc: 'Collapse / Expand Sidebar' },
    ],
  },
  {
    title: 'Module Navigation',
    items: [
      { keys: 'Alt + 1', desc: 'Dashboard' },
      { keys: 'Alt + 2', desc: 'Sales Invoices' },
      { keys: 'Alt + 3', desc: 'Estimates / Quotes' },
      { keys: 'Alt + 4', desc: 'Purchase Bills' },
      { keys: 'Alt + 5', desc: 'Payment In / Out' },
      { keys: 'Alt + 6', desc: 'Expenses' },
      { keys: 'Alt + 7', desc: 'Parties' },
      { keys: 'Alt + 8', desc: 'Items & Stock' },
      { keys: 'Alt + 9', desc: 'Reports & Ledgers' },
    ],
  },
  {
    title: 'Forms & Modals',
    items: [
      { keys: 'Ctrl + S / Ctrl + Enter', desc: 'Save / Submit Open Form' },
      { keys: 'Esc', desc: 'Close Modal or Cancel Inline Edit' },
    ],
  },
  {
    title: 'Spreadsheet Table (SheetGrid)',
    items: [
      { keys: 'Arrow Keys', desc: 'Move Cell Cursor & Auto-Scroll' },
      { keys: 'Tab / Shift + Tab', desc: 'Next / Previous Cell' },
      { keys: 'Home / End', desc: 'First / Last Column in Row' },
      { keys: 'Ctrl + Home / End', desc: 'First / Last Cell on Page' },
      { keys: 'PageUp / PageDown', desc: 'Scroll Page Up / Down in Grid' },
      { keys: 'Enter or F2', desc: 'Edit Inline Cell (when editable)' },
      { keys: 'Alt + PageUp / PageDown', desc: 'Previous / Next Table Page' },
    ],
  },
];

export default function ShortcutsModal({ open, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard Shortcuts" subtitle="Tally-style fast navigation & spreadsheet controls" size="lg">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {SHORTCUT_GROUPS.map((group) => (
          <div key={group.title} className="p-3 border rounded-lg space-y-2" style={{ borderColor: 'var(--color-border)' }}>
            <h3 className="font-bold uppercase tracking-wider text-[11px]" style={{ color: 'var(--color-primary)' }}>
              {group.title}
            </h3>
            <div className="divide-y" style={{ borderColor: 'var(--color-border)' }}>
              {group.items.map((item) => (
                <div key={item.keys} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="opacity-85">{item.desc}</span>
                  <kbd
                    className="px-2 py-0.5 rounded border font-mono text-[10.5px] font-semibold shrink-0"
                    style={{ backgroundColor: 'var(--color-surface-bg)', borderColor: 'var(--color-border)' }}
                  >
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
