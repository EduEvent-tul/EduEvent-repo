import { Link } from 'react-router-dom';
import { useSession } from '../hooks';
import { isAdmin } from '../utils';

export default function NavLinks() {
  const { user } = useSession();

  return (
    <>
      <Link to="/categories">Categories</Link>
      {user && <Link to="/profile">My profile</Link>}
      {isAdmin(user) && <Link to="/admin">Administration</Link>}
    </>
  );
}
