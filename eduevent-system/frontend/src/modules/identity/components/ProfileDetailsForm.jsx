import { useState } from 'react';
import { identityApi } from '../api';
import { useSession } from '../hooks';
import { getErrorMessage, hasErrors, validateName } from '../utils';
import Alert from './Alert';
import Field from './Field';

export default function ProfileDetailsForm({ user }) {
  const { refreshUser, handleAuthError } = useSession();
  const [values, setValues] = useState({ first_name: user.first_name, last_name: user.last_name });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const changes = {};
  if (values.first_name.trim() !== user.first_name) changes.first_name = values.first_name.trim();
  if (values.last_name.trim() !== user.last_name) changes.last_name = values.last_name.trim();
  const dirty = Object.keys(changes).length > 0;

  const update = (field) => (event) => {
    setValues((previous) => ({ ...previous, [field]: event.target.value }));
    setMessage(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {
      first_name: validateName(values.first_name, 'first name'),
      last_name: validateName(values.last_name, 'last name'),
    };
    setErrors(nextErrors);
    setMessage(null);
    if (hasErrors(nextErrors) || !dirty) return;

    setBusy(true);
    try {
      const updated = await identityApi.updateMe(changes);
      refreshUser(updated);
      setValues({ first_name: updated.first_name, last_name: updated.last_name });
      setMessage({ kind: 'success', text: 'Your details have been saved.' });
    } catch (error) {
      if (!handleAuthError(error)) setMessage({ kind: 'error', text: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="idn-section" aria-labelledby="idn-details-title">
      <h2 id="idn-details-title">Personal details</h2>
      <p className="idn-section-note">Your name appears on event registrations and attendance lists.</p>
      <Alert kind={message?.kind} onDismiss={() => setMessage(null)}>
        {message?.text}
      </Alert>
      <form className="idn-form" onSubmit={handleSubmit} noValidate>
        <div className="idn-row">
          <Field
            label="First name"
            autoComplete="given-name"
            value={values.first_name}
            onChange={update('first_name')}
            error={errors.first_name}
          />
          <Field
            label="Last name"
            autoComplete="family-name"
            value={values.last_name}
            onChange={update('last_name')}
            error={errors.last_name}
          />
        </div>
        <Field label="Email" type="email" value={user.email} readOnly hint="Your email is used to sign in and cannot be changed here." />
        <div>
          <button type="submit" className="idn-btn idn-btn-primary" disabled={busy || !dirty}>
            {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </section>
  );
}
