export default function Alert({ kind = 'error', children, onDismiss }) {
  if (!children) return null;

  return (
    <div className={`idn-alert idn-alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <div className="idn-alert-body">{children}</div>
      {onDismiss && (
        <button type="button" className="idn-alert-close" onClick={onDismiss} aria-label="Dismiss message">
          ×
        </button>
      )}
    </div>
  );
}
