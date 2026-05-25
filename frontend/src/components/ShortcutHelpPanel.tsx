import React from 'react';

interface ShortcutEntry {
  key: string;
  action: string;
  color: string;
}

const SHORTCUTS: ShortcutEntry[] = [
  { key: 'F1',           action: 'Focus barcode / product search field',       color: '#2563EB' },
  { key: 'F2',           action: 'Process payment — open payment screen',       color: '#059669' },
  { key: 'F3',           action: 'Hold current sale',                           color: '#D97706' },
  { key: 'F4',           action: 'New sale (clears cart with confirmation)',     color: '#7C3AED' },
  { key: 'F8',           action: 'Remove last item added to cart',              color: '#DC2626' },
  { key: 'F9',           action: 'Reprint last receipt',                        color: '#0891B2' },
  { key: 'F12',          action: 'Show or hide this shortcuts panel',           color: '#6B7280' },
  { key: 'Escape',       action: 'Close payment screen or cancel',              color: '#374151' },
  { key: 'Ctrl+Delete',  action: 'Clear all items from cart (with confirmation)',color: '#DC2626' },
  { key: '↑  Up',        action: 'Increase quantity of selected cart item',     color: '#059669' },
  { key: '↓  Down',      action: 'Decrease quantity (removes item if reaches 0)',color: '#DC2626' },
  { key: '←  Left',      action: 'Select previous item in cart',               color: '#6B7280' },
  { key: '→  Right',     action: 'Select next item in cart',                   color: '#6B7280' },
];

interface ShortcutHelpPanelProps {
  visible: boolean;
  onClose: () => void;
}

const ShortcutHelpPanel: React.FC<ShortcutHelpPanelProps> = ({ visible, onClose }) => {
  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.55)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#FFFFFF',
          borderRadius: '14px',
          padding: '24px',
          width: '500px',
          maxWidth: '95vw',
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#111827', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '20px' }}>⌨</span> Keyboard Shortcuts
          </h2>
          <button
            onClick={onClose}
            aria-label="Close shortcuts panel"
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              fontSize: '18px', color: '#9CA3AF', padding: '4px 8px',
              borderRadius: '6px', lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>

        <p style={{ margin: '0 0 16px', fontSize: '12px', color: '#9CA3AF' }}>
          Shortcuts are active on the billing screen only. Disabled while typing in any input field.
        </p>

        {/* Shortcut rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {SHORTCUTS.map((s) => (
            <div
              key={s.key}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '9px 12px',
                background: '#F9FAFB',
                borderRadius: '8px',
                border: '1px solid #F3F4F6',
              }}
            >
              <kbd style={{
                background: s.color,
                color: '#FFFFFF',
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 700,
                fontFamily: 'monospace',
                minWidth: '92px',
                textAlign: 'center',
                flexShrink: 0,
                boxShadow: '0 2px 0 rgba(0,0,0,0.2)',
                letterSpacing: '0.02em',
              }}>
                {s.key}
              </kbd>
              <span style={{ fontSize: '13px', color: '#374151', lineHeight: 1.4 }}>
                {s.action}
              </span>
            </div>
          ))}
        </div>

        {/* Tips */}
        <div style={{ marginTop: '14px', padding: '10px 13px', background: '#EFF6FF', borderRadius: '8px', fontSize: '12px', color: '#1D4ED8' }}>
          💡 Press <strong>F12</strong> anytime to show or hide this panel
        </div>
        <div style={{ marginTop: '8px', padding: '10px 13px', background: '#F0FDF4', borderRadius: '8px', fontSize: '12px', color: '#166534' }}>
          🖱 Click any cart row to select it, then use <strong>↑ ↓</strong> to adjust its quantity
        </div>
      </div>
    </div>
  );
};

export default ShortcutHelpPanel;
