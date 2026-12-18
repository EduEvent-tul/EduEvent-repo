import { NavLink, Outlet } from 'react-router-dom';

const TABS = [
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/settings', label: 'Settings' },
  { to: '/admin/reports', label: 'Reports' },
];

export default function AdminLayout() {
  return (
    <main className="idn idn-page">
      <nav className="idn-tabs" aria-label="Administration">
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to} className="idn-tab">
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </main>
  );
}
