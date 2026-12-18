import { useState } from 'react';
import { identityApi } from '../api';
import { formatDateTime, getErrorMessage, getTokenExpiry } from '../utils';
import Alert from './Alert';
import { RoleBadge } from './Badges';
import Field from './Field';

export default function TokenCheckPanel() {
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  const handleVerify = async (event) => {
    event.preventDefault();
    const value = token.trim();
    if (!value) {
      setResult({ kind: 'error', text: 'Paste a token to check.' });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const context = await identityApi.verifyToken(value);
      setResult({ kind: 'success', context, expiry: getTokenExpiry(value) });
    } catch (error) {
      const text = getErrorMessage(error);
      setResult({
        kind: 'error',
        text: text === 'Invalid or expired token' ? 'This token is invalid or has expired.' : text,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="idn-section" aria-labelledby="idn-token-title">
      <h2 id="idn-token-title">Check an access token</h2>
      <p className="idn-section-note">
        Confirm whether a token is still accepted and which account it belongs to.
      </p>
      <form className="idn-form" onSubmit={handleVerify} noValidate>
        <Field
          as="textarea"
          label="Access token"
          rows={3}
          spellCheck={false}
          value={token}
          onChange={(event) => {
            setToken(event.target.value);
            setResult(null);
          }}
        />
        <div className="idn-actions">
          <button type="submit" className="idn-btn idn-btn-primary" disabled={busy}>
            {busy ? 'Checking…' : 'Check token'}
          </button>
          <button
            type="button"
            className="idn-btn"
            onClick={() => {
              setToken(localStorage.getItem('token') || '');
              setResult(null);
            }}
          >
            Use my current token
          </button>
        </div>
      </form>
      {result?.kind === 'error' && <Alert kind="error">{result.text}</Alert>}
      {result?.kind === 'success' && (
        <Alert kind="success">
          <p>
            This token is valid for user #{result.context.user_id} (<RoleBadge role={result.context.role} />,{' '}
            {result.context.is_active ? 'active' : 'deactivated'}).
          </p>
          {result.expiry && <p>It expires {formatDateTime(result.expiry)}.</p>}
        </Alert>
      )}
    </section>
  );
}
