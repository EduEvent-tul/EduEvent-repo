import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { identityApi } from '../api';
import Alert from '../components/Alert';
import { RoleBadge, StatusBadge } from '../components/Badges';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Field from '../components/Field';
import Loader from '../components/Loader';
import LoadError from '../components/LoadError';
import PageHeader from '../components/PageHeader';
import { useLoad, useSession } from '../hooks';
import { fullName, getErrorMessage, roleLabel, ROLES } from '../utils';

function UserManager({ user, isSelf, onUpdated }) {
  const { handleAuthError } = useSession();
  const [role, setRole] = useState(user.role);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState('');
  const [confirmingDeactivation, setConfirmingDeactivation] = useState(false);

  const run = async (kind, action, successText) => {
    setBusy(kind);
    setMessage(null);
    try {
      const updated = await action();
      onUpdated(updated);
      setRole(updated.role);
      setMessage({ kind: 'success', text: successText(updated) });
    } catch (error) {
      if (!handleAuthError(error)) setMessage({ kind: 'error', text: getErrorMessage(error) });
    } finally {
      setBusy('');
      setConfirmingDeactivation(false);
    }
  };

  const saveRole = () =>
    run('role', () => identityApi.changeUserRole(user.id, role), (updated) => `Role changed to ${roleLabel(updated.role)}.`);

  const setActive = (isActive) =>
    run(
      'status',
      () => identityApi.changeUserStatus(user.id, isActive),
      (updated) => (updated.is_active ? 'Account reactivated.' : 'Account deactivated.'),
    );

  return (
    <div className="idn-stack idn-stack-lg">
      <Alert kind={message?.kind} onDismiss={() => setMessage(null)}>
        {message?.text}
      </Alert>

      <section className="idn-section" aria-labelledby="idn-user-profile-title">
        <h2 id="idn-user-profile-title">Account</h2>
        <dl className="idn-facts">
          <div>
            <dt>User ID</dt>
            <dd>{user.id}</dd>
          </div>
          <div>
            <dt>Name</dt>
            <dd>{fullName(user)}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Role</dt>
            <dd>
              <RoleBadge role={user.role} />
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <StatusBadge active={user.is_active} />
            </dd>
          </div>
        </dl>
      </section>

      <section className="idn-section" aria-labelledby="idn-user-role-title">
        <h2 id="idn-user-role-title">Role</h2>
        <p className="idn-section-note">
          {isSelf
            ? 'You cannot change your own role.'
            : 'Role changes take effect on the user’s next request.'}
        </p>
        <div className="idn-inline-form">
          <Field as="select" label="Role" value={role} onChange={(event) => setRole(event.target.value)} disabled={isSelf}>
            {ROLES.map((value) => (
              <option key={value} value={value}>
                {roleLabel(value)}
              </option>
            ))}
          </Field>
          <button
            type="button"
            className="idn-btn idn-btn-primary"
            onClick={saveRole}
            disabled={isSelf || role === user.role || busy !== ''}
          >
            {busy === 'role' ? 'Saving…' : 'Save role'}
          </button>
        </div>
      </section>

      <section className="idn-section" aria-labelledby="idn-user-status-title">
        <h2 id="idn-user-status-title">Access</h2>
        <p className="idn-section-note">
          {isSelf
            ? 'You cannot deactivate your own account.'
            : user.is_active
              ? 'Deactivated users are signed out and cannot sign in again until reactivated.'
              : 'This account is deactivated and cannot sign in.'}
        </p>
        {user.is_active ? (
          <div>
            <button
              type="button"
              className="idn-btn idn-btn-danger"
              onClick={() => setConfirmingDeactivation(true)}
              disabled={isSelf || busy !== ''}
            >
              Deactivate account
            </button>
          </div>
        ) : (
          <div>
            <button type="button" className="idn-btn idn-btn-primary" onClick={() => setActive(true)} disabled={busy !== ''}>
              {busy === 'status' ? 'Reactivating…' : 'Reactivate account'}
            </button>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmingDeactivation}
        title="Deactivate this account?"
        confirmLabel="Deactivate account"
        danger
        busy={busy === 'status'}
        onConfirm={() => setActive(false)}
        onCancel={() => setConfirmingDeactivation(false)}
      >
        <p>
          {fullName(user)} will lose access immediately. You can reactivate the account at any time.
        </p>
      </ConfirmDialog>
    </div>
  );
}

export default function AdminUserDetailPage() {
  const { userId } = useParams();
  const { user: sessionUser } = useSession();
  const { data, error, loading, reload, setData } = useLoad(() => identityApi.getUser(userId), [userId]);

  const backLink = (
    <Link className="idn-btn" to="/admin/users">
      All users
    </Link>
  );

  return (
    <div className="idn-stack idn-stack-lg">
      {loading && !data && <Loader label="Loading user…" />}

      {error && error.message === 'User not found' && (
        <EmptyState title="User not found" action={backLink}>
          No account exists with ID {userId}.
        </EmptyState>
      )}
      {error && error.message !== 'User not found' && <LoadError error={error} onRetry={reload} />}

      {data && (
        <>
          <PageHeader title={fullName(data)} description={data.email} actions={backLink} />
          <UserManager user={data} isSelf={String(sessionUser?.id) === String(data.id)} onUpdated={setData} />
        </>
      )}
    </div>
  );
}
