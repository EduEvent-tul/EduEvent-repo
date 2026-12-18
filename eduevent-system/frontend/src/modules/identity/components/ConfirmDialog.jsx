import { useEffect, useRef } from 'react';

export default function ConfirmDialog({ open, title, children, confirmLabel, danger, busy, onConfirm, onCancel }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="idn-dialog"
      aria-labelledby="idn-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2 id="idn-dialog-title">{title}</h2>
      <div className="idn-dialog-body">{children}</div>
      <div className="idn-actions">
        <button type="button" className="idn-btn" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button
          type="button"
          className={`idn-btn ${danger ? 'idn-btn-danger' : 'idn-btn-primary'}`}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
