import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Alert from '../components/Alert';
import Field from '../components/Field';
import PasswordField from '../components/PasswordField';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, hasErrors, validateEmail, validateName, validateNewPassword } from '../utils';

export default function RegisterPage() {
  const { register, login } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) => setValues((previous) => ({ ...previous, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {
      first_name: validateName(values.first_name, 'first name'),
      last_name: validateName(values.last_name, 'last name'),
      email: validateEmail(values.email),
      password: validateNewPassword(values.password),
      confirm: values.confirm === values.password ? '' : 'Passwords do not match.',
    };
    setErrors(nextErrors);
    setFormError('');
    if (hasErrors(nextErrors)) return;

    const email = values.email.trim();
    setBusy(true);

    try {
      await register({
        first_name: values.first_name.trim(),
        last_name: values.last_name.trim(),
        email,
        password: values.password,
      });
    } catch (error) {
      setFormError(getErrorMessage(error));
      setBusy(false);
      return;
    }

    try {
      await login(email, values.password);
      navigate('/', { replace: true });
    } catch {
      navigate('/login', { replace: true, state: { registered: true } });
    }
  };

  return (
    <main className="idn idn-page idn-auth">
      <div className="idn-auth-card">
        <h1>Create your account</h1>
        <p className="idn-lead">Registered participants can sign up for events and track their attendance.</p>

        <Alert kind="error">{formError}</Alert>

        <form className="idn-form" onSubmit={handleSubmit} noValidate>
          <div className="idn-row">
            <Field
              label="First name"
              autoComplete="given-name"
              value={values.first_name}
              onChange={update('first_name')}
              error={errors.first_name}
              autoFocus
            />
            <Field
              label="Last name"
              autoComplete="family-name"
              value={values.last_name}
              onChange={update('last_name')}
              error={errors.last_name}
            />
          </div>
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={update('email')}
            error={errors.email}
          />
          <PasswordField
            label="Password"
            autoComplete="new-password"
            hint="8–64 characters with at least one letter and one digit."
            value={values.password}
            onChange={update('password')}
            error={errors.password}
          />
          <PasswordField
            label="Confirm password"
            autoComplete="new-password"
            value={values.confirm}
            onChange={update('confirm')}
            error={errors.confirm}
          />
          <button type="submit" className="idn-btn idn-btn-primary idn-btn-block" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="idn-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </main>
  );
}