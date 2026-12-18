import { Link, useParams } from 'react-router-dom';
import { identityApi } from '../api';
import EmptyState from '../components/EmptyState';
import Loader from '../components/Loader';
import LoadError from '../components/LoadError';
import PageHeader from '../components/PageHeader';
import { useLoad, useSession } from '../hooks';
import { isAdmin } from '../utils';

export default function CategoryDetailPage() {
  const { categoryId } = useParams();
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => identityApi.getCategory(categoryId), [categoryId]);

  const backLink = (
    <Link className="idn-btn" to="/categories">
      All categories
    </Link>
  );

  return (
    <main className="idn idn-page idn-narrow">
      {loading && <Loader label="Loading category…" />}

      {error && error.message === 'Category not found' && (
        <EmptyState title="Category not found" action={backLink}>
          It may have been renamed or removed.
        </EmptyState>
      )}
      {error && error.message !== 'Category not found' && <LoadError error={error} onRetry={reload} />}

      {data && (
        <>
          <PageHeader
            title={data.name}
            description={`Category #${data.id}`}
            actions={
              <>
                {backLink}
                {isAdmin(user) && (
                  <Link className="idn-btn idn-btn-primary" to="/admin/categories">
                    Edit in administration
                  </Link>
                )}
              </>
            }
          />
          <section className="idn-section">
            <dl className="idn-facts">
              <div>
                <dt>Name</dt>
                <dd>{data.name}</dd>
              </div>
              <div>
                <dt>Category ID</dt>
                <dd>{data.id}</dd>
              </div>
            </dl>
          </section>
        </>
      )}
    </main>
  );
}
