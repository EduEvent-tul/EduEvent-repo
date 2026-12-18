import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ChangePasswordForm from '../components/ChangePasswordForm';
import { RoleBadge } from '../components/Badges';
import ProfileDetailsForm from '../components/ProfileDetailsForm';
import { useSession } from '../hooks';
import { fullName, getInitials } from '../utils';

export default function ProfilePage() {
  const { user, endSession } = useSession();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await endSession();
    navigate('/login', { replace: true });
  };

  return (
    <main className="idn idn-page idn-narrow">
      <header className="idn-profile-head">
        <span className="idn-avatar" aria-hidden="true">
          {getInitials(user)}
        </span>
        <div className="idn-profile-id">
          <h1>{fullName(user)}</h1>
          <p className="idn-lead">{user.email}</p>
        </div>
        <RoleBadge role={user.role} />
        <button type="button" className="idn-btn" onClick={handleSignOut} disabled={signingOut}>
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </header>

      <div className="idn-stack idn-stack-lg">
        <ProfileDetailsForm user={user} />
        <ChangePasswordForm />
      </div>
    </main>
  );
}