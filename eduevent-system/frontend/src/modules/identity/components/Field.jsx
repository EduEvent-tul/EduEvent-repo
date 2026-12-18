import { useId } from 'react';

export default function Field({ label, hint, error, as: Control = 'input', adornment, children, ...props }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  const controlClass = Control === 'select' ? 'idn-input idn-select' : Control === 'textarea' ? 'idn-input idn-textarea' : 'idn-input';

  return (
    <div className="idn-field">
      <label className="idn-label" htmlFor={id}>
        {label}
      </label>
      <div className="idn-control">
        <Control
          id={id}
          className={controlClass}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          {...props}
        >
          {children}
        </Control>
        {adornment}
      </div>
      {hint && (
        <p className="idn-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="idn-field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
