import { useState } from 'react';
import { identityApi } from '../api';
import { useSession } from '../hooks';
import { getErrorMessage, hasErrors, validateCurrentPassword, validateNewPassword } from '../utils';
import Alert from './Alert';
import PasswordField from './PasswordField';

const EMPTY = { current: '', next: '', confirm: '' };

export default function ChangePasswordForm() {
  const { handleAuthError } = useSession();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) => {
    setValues((previous) => ({ ...previous, [field]: event.target.value }));
    setMessage(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {
      current: validateCurrentPassword(values.current),
      next: validateNewPassword(values.next),
      confirm: values.confirm === values.next ? '' : 'Passwords do not match.',
    };
    setErrors(nextErrors);
    setMessage(null);
    if (hasErrors(nextErrors)) return;

    setBusy(true);
    try {
      await identityApi.changePassword({ current_password: values.current, new_password: values.next });
      setValues(EMPTY);
      setMessage({ kind: 'success', text: 'Your password has been changed.' });
    } catch (error) {
      if (handleAuthError(error)) return;
      const text = getErrorMessage(error);
      if (text.toLowerCase().includes('current password')) {
        setErrors({ current: text });
      } else {
        setMessage({ kind: 'error', text });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="idn-section" aria-labelledby="idn-password-title">
      <h2 id="idn-password-title">Change password</h2>
      <p className="idn-section-note">Choose a password you do not use anywhere else.</p>
      <Alert kind={message?.kind} onDismiss={() => setMessage(null)}>
        {message?.text}
      </Alert>
      <form className="idn-form" onSubmit={handleSubmit} noValidate>
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          value={values.current}
          onChange={update('current')}
          error={errors.current}
        />
        <PasswordField
          label="New password"
          autoComplete="new-password"
          hint="8–64 characters with at least one letter and one digit."
          value={values.next}
          onChange={update('next')}
          error={errors.next}
        />
        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          value={values.confirm}
          onChange={update('confirm')}
          error={errors.confirm}
        />
        <div>
          <button type="submit" className="idn-btn idn-btn-primary" disabled={busy}>
            {busy ? 'Updating…' : 'Update password'}
          </button>
        </div>
      </form>
    </section>
  );
}
