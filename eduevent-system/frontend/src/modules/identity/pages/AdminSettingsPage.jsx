import { useState } from 'react';
import { identityApi } from '../api';
import Alert from '../components/Alert';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Field from '../components/Field';
import Loader from '../components/Loader';
import LoadError from '../components/LoadError';
import PageHeader from '../components/PageHeader';
import { useLoad, useSession } from '../hooks';
import { getErrorMessage, hasErrors, validateSettingKey, validateSettingValue } from '../utils';

function SettingRow({ setting, disabled, onSave, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(setting.value);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const startEditing = () => {
    setValue(setting.value);
    setError('');
    setEditing(true);
  };

  const save = async (event) => {
    event.preventDefault();
    const problem = validateSettingValue(value);
    if (problem) {
      setError(problem);
      return;
    }
    if (value === setting.value) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const failure = await onSave(setting, value);
    setSaving(false);
    if (failure) setError(failure);
    else setEditing(false);
  };

  return (
    <li className="idn-list-row idn-list-row-top">
      <div className="idn-grow">
        <code className="idn-key">{setting.key}</code>
        {editing ? (
          <form className="idn-form" onSubmit={save} noValidate>
            <Field
              as="textarea"
              label={`Value for ${setting.key}`}
              rows={3}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              error={error}
              autoFocus
            />
            <div className="idn-actions">
              <button type="submit" className="idn-btn idn-btn-primary idn-btn-sm" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
              <button type="button" className="idn-btn idn-btn-sm" onClick={() => setEditing(false)} disabled={saving}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <p className="idn-setting-value">{setting.value === '' ? <em>Empty value</em> : setting.value}</p>
        )}
      </div>
      {!editing && (
        <div className="idn-actions">
          <button type="button" className="idn-btn idn-btn-sm" onClick={startEditing} disabled={disabled}>
            Edit
          </button>
          <button type="button" className="idn-btn idn-btn-danger idn-btn-sm" onClick={() => onDelete(setting)} disabled={disabled}>
            Delete
          </button>
        </div>
      )}
    </li>
  );
}

export default function AdminSettingsPage() {
  const { handleAuthError } = useSession();
  const { data, error, loading, reload, setData } = useLoad(() => identityApi.listSettings(), []);
  const [draft, setDraft] = useState({ key: '', value: '' });
  const [draftErrors, setDraftErrors] = useState({});
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const sortByKey = (items) => [...items].sort((a, b) => a.key.localeCompare(b.key));

  const updateDraft = (field) => (event) => {
    setDraft((previous) => ({ ...previous, [field]: event.target.value }));
    setDraftErrors((previous) => ({ ...previous, [field]: '' }));
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    const nextErrors = {
      key: validateSettingKey(draft.key),
      value: validateSettingValue(draft.value),
    };
    setDraftErrors(nextErrors);
    setMessage(null);
    if (hasErrors(nextErrors)) return;
    setCreating(true);
    try {
      const created = await identityApi.createSetting(draft.key.trim(), draft.value);
      setData((previous) => sortByKey([...(previous || []), created]));
      setDraft({ key: '', value: '' });
      setMessage({ kind: 'success', text: `Setting ${created.key} added.` });
    } catch (failure) {
      if (!handleAuthError(failure)) setDraftErrors({ key: getErrorMessage(failure) });
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async (setting, value) => {
    setMessage(null);
    try {
      const updated = await identityApi.updateSetting(setting.key, value);
      setData((previous) => previous.map((item) => (item.key === updated.key ? updated : item)));
      setMessage({ kind: 'success', text: `Setting ${updated.key} updated.` });
      return '';
    } catch (failure) {
      if (handleAuthError(failure)) return '';
      return getErrorMessage(failure);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await identityApi.deleteSetting(pendingDelete.key);
      setData((previous) => previous.filter((item) => item.key !== pendingDelete.key));
      setMessage({ kind: 'success', text: `Setting ${pendingDelete.key} deleted.` });
    } catch (failure) {
      if (!handleAuthError(failure)) setMessage({ kind: 'error', text: getErrorMessage(failure) });
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="idn-stack idn-stack-lg">
      <PageHeader title="System settings" description="Key–value settings shared across EduEvent." />

      <Alert kind={message?.kind} onDismiss={() => setMessage(null)}>
        {message?.text}
      </Alert>

      <section className="idn-section" aria-labelledby="idn-add-setting-title">
        <h2 id="idn-add-setting-title">Add a setting</h2>
        <form className="idn-form" onSubmit={handleCreate} noValidate>
          <Field
            label="Key"
            hint="Letters, digits, dots, hyphens and underscores. Keys must be unique."
            value={draft.key}
            onChange={updateDraft('key')}
            error={draftErrors.key}
            spellCheck={false}
          />
          <Field
            as="textarea"
            label="Value"
            rows={3}
            value={draft.value}
            onChange={updateDraft('value')}
            error={draftErrors.value}
          />
          <div>
            <button type="submit" className="idn-btn idn-btn-primary" disabled={creating}>
              {creating ? 'Adding…' : 'Add setting'}
            </button>
          </div>
        </form>
      </section>

      {loading && !data && <Loader label="Loading settings…" />}
      {error && <LoadError error={error} onRetry={reload} />}

      {data && data.length === 0 && (
        <EmptyState title="No settings yet">Add the first setting using the form above.</EmptyState>
      )}

      {data && data.length > 0 && (
        <ul className="idn-list">
          {data.map((setting) => (
            <SettingRow key={setting.key} setting={setting} disabled={deleting} onSave={handleSave} onDelete={setPendingDelete} />
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this setting?"
        confirmLabel="Delete setting"
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      >
        <p>
          Setting <code>{pendingDelete?.key}</code> will be permanently removed.
        </p>
      </ConfirmDialog>
    </div>
  );
}
