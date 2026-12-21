import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { createEvent, getEvent, listCategories, updateEvent } from './eventsApi';
import { currentUserId, toApiValue, toInputValue } from './helpers';

const EVENT_CATEGORY_NAMES = ['Event', 'Party', 'Competition', 'Other'];

const EMPTY = {
  title: '',
  description: '',
  start_time: '',
  end_time: '',
  location: '',
  max_capacity: '',
  category_id: '',
  organizer_id: '',
};

function validate(f, needsOrganizer) {
  const errors = {};
  const title = f.title.trim();
  const description = (f.description || '').trim();
  if (title.length < 3 || title.length > 255) {
    errors.title = 'The title needs 3 to 255 characters.';
  }
  if (description.length < 3 || description.length > 255) {
    errors.description = 'The description needs 3 to 255 characters.';
  }
  if (!f.start_time) errors.start_time = 'Choose the start time.';
  if (!f.end_time) errors.end_time = 'Choose the end time.';
  else if (f.start_time && f.end_time <= f.start_time) {
    errors.end_time = 'The end must be after the start.';
  }
  if (!f.location.trim()) errors.location = 'Enter the location.';
  const capacity = Number(f.max_capacity);
  if (!Number.isInteger(capacity) || capacity <= 0) {
    errors.max_capacity = 'Capacity must be a whole number above 0.';
  }
  if (!f.category_id) errors.category_id = 'Choose a category.';
  if (needsOrganizer && !(Number(f.organizer_id) > 0)) {
    errors.organizer_id = 'Enter your user id.';
  }
  return errors;
}

function Field({ id, label, error, children }) {
  return (
    <div className="ev-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error && (
        <p className="ev-field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

export default function EventForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const uid = currentUserId(user);

  const [form, setForm] = useState(EMPTY);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState(null);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const needsOrganizer = !isEdit && uid == null;
  const eventCategories = EVENT_CATEGORY_NAMES.flatMap((name) => {
    const category = categories.find(
      (item) => String(item.name).trim().toLowerCase() === name.toLowerCase(),
    );
    return category ? [{ ...category, name }] : [];
  });

  useEffect(() => {
    async function load() {
      try {
        const cats = await listCategories();
        setCategories(Array.isArray(cats) ? cats : cats?.items ?? []);
        if (isEdit) {
          const event = await getEvent(id);
          setStatus(event.status);
          setForm({
            title: event.title ?? '',
            description: event.description ?? '',
            start_time: toInputValue(event.start_time),
            end_time: toInputValue(event.end_time),
            location: event.location ?? '',
            max_capacity: String(event.max_capacity ?? ''),
            category_id: String(event.category_id ?? ''),
            organizer_id: String(event.organizer_id ?? ''),
          });
        }
      } catch (err) {
        setServerError(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, isEdit]);

  const role = String(user?.role || '').toUpperCase();
  if (role !== 'ORGANIZER') {
    return (
      <main className="ev-page">
        <h1>{isEdit ? 'Edit event' : 'New event'}</h1>
        <p className="ev-alert ev-alert-info">
          Only organizers can create or edit events. <Link to="/login">Log in</Link> first.
        </p>
      </main>
    );
  }

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');
    const found = validate(form, needsOrganizer);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      start_time: toApiValue(form.start_time),
      end_time: toApiValue(form.end_time),
      location: form.location.trim(),
      max_capacity: Number(form.max_capacity),
      category_id: Number(form.category_id),
      organizer_id: Number(isEdit || uid == null ? form.organizer_id : uid),
    };

    setSaving(true);
    try {
      const saved = isEdit ? await updateEvent(id, payload) : await createEvent(payload);
      navigate(`/events/${saved.id}`);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const invalid = (name) =>
    errors[name] ? { 'aria-invalid': true, 'aria-describedby': `${name}-error` } : {};

  if (loading) {
    return (
      <main className="ev-page">
        <p>Loading…</p>
      </main>
    );
  }

  if (isEdit && status === 'archived') {
    return (
      <main className="ev-page">
        <h1>Edit event</h1>
        <p className="ev-alert ev-alert-info">
          Archived events cannot be edited. <Link to={`/events/${id}`}>Back to the event</Link>
        </p>
      </main>
    );
  }

  return (
    <main className="ev-page">
      <h1>{isEdit ? 'Edit event' : 'New event'}</h1>
      <form className="ev-form" onSubmit={handleSubmit} noValidate>
        <Field id="title" label="Title" error={errors.title}>
          <input
            id="title"
            value={form.title}
            onChange={set('title')}
            maxLength={255}
            {...invalid('title')}
          />
        </Field>

        <Field id="description" label="Description" error={errors.description}>
          <textarea
            id="description"
            rows={3}
            minLength={3}
            maxLength={255}
            value={form.description}
            onChange={set('description')}
            {...invalid('description')}
          />
        </Field>

        <div className="ev-row">
          <Field id="start_time" label="Starts" error={errors.start_time}>
            <input
              id="start_time"
              type="datetime-local"
              value={form.start_time}
              onChange={set('start_time')}
              {...invalid('start_time')}
            />
          </Field>
          <Field id="end_time" label="Ends" error={errors.end_time}>
            <input
              id="end_time"
              type="datetime-local"
              value={form.end_time}
              onChange={set('end_time')}
              {...invalid('end_time')}
            />
          </Field>
        </div>

        <Field id="location" label="Location" error={errors.location}>
          <input
            id="location"
            value={form.location}
            onChange={set('location')}
            maxLength={255}
            {...invalid('location')}
          />
        </Field>

        <div className="ev-row">
          <Field id="max_capacity" label="Seats" error={errors.max_capacity}>
            <input
              id="max_capacity"
              type="number"
              min="1"
              step="1"
              value={form.max_capacity}
              onChange={set('max_capacity')}
              {...invalid('max_capacity')}
            />
          </Field>
          <Field id="category_id" label="Event category" error={errors.category_id}>
            <select
              id="category_id"
              value={form.category_id}
              onChange={set('category_id')}
              {...invalid('category_id')}
            >
              <option value="">Choose a category</option>
              {eventCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {eventCategories.length === 0 && (
              <p className="ev-hint">The event categories need to be configured by an administrator.</p>
            )}
          </Field>
        </div>

        {needsOrganizer && (
          <Field id="organizer_id" label="Your user id (temporary)" error={errors.organizer_id}>
            <input
              id="organizer_id"
              type="number"
              min="1"
              value={form.organizer_id}
              onChange={set('organizer_id')}
              {...invalid('organizer_id')}
            />
            <p className="ev-hint">
              The login does not return a user id yet. Once it does, this field disappears.
            </p>
          </Field>
        )}

        {serverError && (
          <p className="ev-alert ev-alert-error" role="alert">
            {serverError}
          </p>
        )}

        <div className="ev-actions">
          <button className="ev-btn ev-btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create event'}
          </button>
          <Link className="ev-btn" to={isEdit ? `/events/${id}` : '/events'}>
            Cancel
          </Link>
        </div>
        {!isEdit && (
          <p className="ev-hint">New events start as drafts. Publish them from the event page.</p>
        )}
      </form>
    </main>
  );
}