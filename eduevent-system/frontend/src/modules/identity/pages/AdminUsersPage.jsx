import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { identityApi } from '../api';
import { RoleBadge, StatusBadge } from '../components/Badges';
import EmptyState from '../components/EmptyState';
import Field from '../components/Field';
import Loader from '../components/Loader';
import LoadError from '../components/LoadError';
import PageHeader from '../components/PageHeader';
import { useDebouncedValue, useLoad } from '../hooks';
import { fullName } from '../utils';

const PAGE_SIZE = 20;

export default function AdminUsersPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [searchText, setSearchText] = useState(query);
  const debounced = useDebouncedValue(searchText, 350);

  useEffect(() => {
    const term = debounced.trim();
    if (term === query) return;
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (term) next.set('q', term);
        else next.delete('q');
        next.delete('page');
        return next;
      },
      { replace: true },
    );
  }, [debounced]);

  const { data, error, loading, reload } = useLoad(
    () => identityApi.listUsers({ search: query, offset: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE + 1 }),
    [query, page],
  );

  const rows = data ? data.slice(0, PAGE_SIZE) : [];
  const hasNext = data ? data.length > PAGE_SIZE : false;

  const goToPage = (target) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (target > 1) next.set('page', String(target));
      else next.delete('page');
      return next;
    });

  return (
    <div className="idn-stack idn-stack-lg">
      <PageHeader title="Users" description="Search accounts, change roles and deactivate access." />

      <Field
        label="Search users"
        type="search"
        hint="Search by name, email or role."
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
      />

      {loading && !data && <Loader label="Loading users…" />}
      {error && <LoadError error={error} onRetry={reload} />}

      {data && rows.length === 0 && (
        <EmptyState
          title={query ? 'No users match your search' : 'No users on this page'}
          action={
            page > 1 && (
              <button type="button" className="idn-btn" onClick={() => goToPage(1)}>
                Back to first page
              </button>
            )
          }
        >
          {query ? 'Check the spelling or try a different term.' : 'There are no accounts to show here.'}
        </EmptyState>
      )}

      {rows.length > 0 && (
        <>
          <div className="idn-table-wrap">
            <table className="idn-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="idn-visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((user) => (
                  <tr key={user.id}>
                    <td>{user.id}</td>
                    <td>{fullName(user)}</td>
                    <td>{user.email}</td>
                    <td>
                      <RoleBadge role={user.role} />
                    </td>
                    <td>
                      <StatusBadge active={user.is_active} />
                    </td>
                    <td className="idn-cell-end">
                      <Link className="idn-btn idn-btn-sm" to={`/admin/users/${user.id}`}>
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="idn-pager" aria-label="Users pagination">
            <button type="button" className="idn-btn idn-btn-sm" onClick={() => goToPage(page - 1)} disabled={page === 1 || loading}>
              Previous
            </button>
            <span>Page {page}</span>
            <button type="button" className="idn-btn idn-btn-sm" onClick={() => goToPage(page + 1)} disabled={!hasNext || loading}>
              Next
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
