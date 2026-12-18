import { useState } from 'react';
import { Link } from 'react-router-dom';
import { identityApi } from '../api';
import Alert from '../components/Alert';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import Field from '../components/Field';
import Loader from '../components/Loader';
import LoadError from '../components/LoadError';
import PageHeader from '../components/PageHeader';
import { useLoad, useSession } from '../hooks';
import { getErrorMessage, validateCategoryName } from '../utils';

function CategoryRow({ category, disabled, onRename, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const startEditing = () => {
    setName(category.name);
    setError('');
    setEditing(true);
  };

  const save = async (event) => {
    event.preventDefault();
    const problem = validateCategoryName(name);
    if (problem) {
      setError(problem);
      return;
    }
    if (name.trim() === category.name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const failure = await onRename(category, name.trim());
    setSaving(false);
    if (failure) setError(failure);
    else setEditing(false);
  };

  if (editing) {
    return (
      <li className="idn-list-row">
        <form className="idn-inline-form idn-grow" onSubmit={save} noValidate>
          <Field
            label={`Name for category ${category.id}`}
            value={name}
            onChange={(event) => setName(event.target.value)}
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
      </li>
    );
  }

  return (
    <li className="idn-list-row">
      <Link className="idn-row-title" to={`/categories/${category.id}`}>
        {category.name}
      </Link>
      <div className="idn-actions">
        <button type="button" className="idn-btn idn-btn-sm" onClick={startEditing} disabled={disabled}>
          Rename
        </button>
        <button type="button" className="idn-btn idn-btn-danger idn-btn-sm" onClick={() => onDelete(category)} disabled={disabled}>
          Delete
        </button>
      </div>
    </li>
  );
}

export default function AdminCategoriesPage() {
  const { handleAuthError } = useSession();
  const { data, error, loading, reload, setData } = useLoad(() => identityApi.listCategories(), []);
  const [newName, setNewName] = useState('');
  const [newNameError, setNewNameError] = useState('');
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const sortByName = (items) => [...items].sort((a, b) => a.name.localeCompare(b.name));

  const handleCreate = async (event) => {
    event.preventDefault();
    const problem = validateCategoryName(newName);
    setNewNameError(problem);
    setMessage(null);
    if (problem) return;
    setCreating(true);
    try {
      const created = await identityApi.createCategory(newName.trim());
      setData((previous) => sortByName([...(previous || []), created]));
      setNewName('');
      setMessage({ kind: 'success', text: `Category “${created.name}” added.` });
    } catch (failure) {
      if (!handleAuthError(failure)) setNewNameError(getErrorMessage(failure));
    } finally {
      setCreating(false);
    }
  };

  const handleRename = async (category, name) => {
    setMessage(null);
    try {
      const updated = await identityApi.updateCategory(category.id, name);
      setData((previous) => sortByName(previous.map((item) => (item.id === updated.id ? updated : item))));
      setMessage({ kind: 'success', text: `Category renamed to “${updated.name}”.` });
      return '';
    } catch (failure) {
      if (handleAuthError(failure)) return '';
      return getErrorMessage(failure);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await identityApi.deleteCategory(pendingDelete.id);
      setData((previous) => previous.filter((item) => item.id !== pendingDelete.id));
      setMessage({ kind: 'success', text: `Category “${pendingDelete.name}” deleted.` });
    } catch (failure) {
      if (!handleAuthError(failure)) setMessage({ kind: 'error', text: getErrorMessage(failure) });
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="idn-stack idn-stack-lg">
      <PageHeader title="Categories" description="Manage the dictionary of categories organizers can assign to events." />

      <Alert kind={message?.kind} onDismiss={() => setMessage(null)}>
        {message?.text}
      </Alert>

      <section className="idn-section" aria-labelledby="idn-add-category-title">
        <h2 id="idn-add-category-title">Add a category</h2>
        <form className="idn-inline-form" onSubmit={handleCreate} noValidate>
          <Field
            label="Category name"
            hint="2–100 characters. Names must be unique."
            value={newName}
            onChange={(event) => {
              setNewName(event.target.value);
              setNewNameError('');
            }}
            error={newNameError}
          />
          <button type="submit" className="idn-btn idn-btn-primary" disabled={creating}>
            {creating ? 'Adding…' : 'Add category'}
          </button>
        </form>
      </section>

      {loading && !data && <Loader label="Loading categories…" />}
      {error && <LoadError error={error} onRetry={reload} />}

      {data && data.length === 0 && (
        <EmptyState title="No categories yet">Add the first category using the form above.</EmptyState>
      )}

      {data && data.length > 0 && (
        <ul className="idn-list">
          {data.map((category) => (
            <CategoryRow
              key={category.id}
              category={category}
              disabled={deleting}
              onRename={handleRename}
              onDelete={setPendingDelete}
            />
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this category?"
        confirmLabel="Delete category"
        danger
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setPendingDelete(null)}
      >
        <p>
          “{pendingDelete?.name}” will be removed. Categories already used by events cannot be deleted.
        </p>
      </ConfirmDialog>
    </div>
  );
}
