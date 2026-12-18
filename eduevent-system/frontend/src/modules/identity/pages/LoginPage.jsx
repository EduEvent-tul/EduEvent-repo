
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Alert from '../components/Alert';
import Field from '../components/Field';
import PasswordField from '../components/PasswordField';
import { getErrorMessage, hasErrors, validateCurrentPassword, validateEmail } from '../utils';

export default function LoginPage() {
  const { login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {
      email: validateEmail(values.email),
      password: validateCurrentPassword(values.password),
    };

    setErrors(nextErrors);
    setFormError('');

    if (hasErrors(nextErrors)) return;

    setBusy(true);

    try {
      await login(values.email.trim(), values.password);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (error) {
      setFormError(getErrorMessage(error));
      setBusy(false);
    }
  };

  return (
    <main className="idn idn-page idn-auth">
      <div className="idn-auth-card">
        <h1>Sign in</h1>
        <p className="idn-lead">
          Use your EduEvent account to register for events and manage your profile.
        </p>

        {location.state?.from && (
          <Alert kind="info">Sign in to continue.</Alert>
        )}

        {location.state?.registered && (
          <Alert kind="success">
            Your account is ready. Sign in to continue.
          </Alert>
        )}

        <Alert kind="error">{formError}</Alert>

        <form className="idn-form" onSubmit={handleSubmit} noValidate>
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={update('email')}
            error={errors.email}
            autoFocus
          />

          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={values.password}
            onChange={update('password')}
            error={errors.password}
          />

          <button
            type="submit"
            className="idn-btn idn-btn-primary idn-btn-block"
            disabled={busy}
          >
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="idn-switch">
          New to EduEvent? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </main>
  );
}
