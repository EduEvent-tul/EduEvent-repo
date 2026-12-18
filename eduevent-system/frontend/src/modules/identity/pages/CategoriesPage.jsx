import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { identityApi } from '../api';
import EmptyState from '../components/EmptyState';
import Field from '../components/Field';
import Loader from '../components/Loader';
import LoadError from '../components/LoadError';
import PageHeader from '../components/PageHeader';
import { useLoad, useSession } from '../hooks';
import { isAdmin } from '../utils';

export default function CategoriesPage() {
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => identityApi.listCategories(), []);
  const [filter, setFilter] = useState('');

  const visible = useMemo(() => {
    const term = filter.trim().toLowerCase();
    return (data || []).filter((category) => category.name.toLowerCase().includes(term));
  }, [data, filter]);

  return (
    <main className="idn idn-page idn-narrow">
      <PageHeader
        title="Event categories"
        description="Browse the subjects and formats used to organize EduEvent events."
        actions={
          isAdmin(user) && (
            <Link className="idn-btn" to="/admin/categories">
              Manage categories
            </Link>
          )
        }
      />

      {loading && <Loader label="Loading categories…" />}
      {error && <LoadError error={error} onRetry={reload} />}

      {data && data.length === 0 && (
        <EmptyState title="No categories yet">Categories will appear here once an administrator adds them.</EmptyState>
      )}

      {data && data.length > 0 && (
        <div className="idn-stack">
          <Field
            label="Filter categories"
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
          {visible.length === 0 ? (
            <EmptyState title="No matching categories">Try a different search term.</EmptyState>
          ) : (
            <ul className="idn-chip-list">
              {visible.map((category) => (
                <li key={category.id}>
                  <Link className="idn-chip" to={`/categories/${category.id}`}>
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </main>
  );
}
