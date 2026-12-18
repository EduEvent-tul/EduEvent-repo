import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { identityApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

function ErrorMessage({ children }) {
  return children ? <div className="notice error" role="alert">{children}</div> : null;
}

function SuccessMessage({ children }) {
  return children ? <div className="notice success" role="status">{children}</div> : null;
}

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand auth-brand" to="/">EduEvent</Link>
        <p className="eyebrow">YOUR CAMPUS, CONNECTED</p>
        <h1>{title}</h1>
        <p className="muted auth-subtitle">{subtitle}</p>
        {children}
        <div className="auth-footer">{footer}</div>
      </section>
    </main>
  );
}

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/profile" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email, form.password);
      navigate('/profile');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to continue to your EduEvent account." footer={<>New to EduEvent? <Link to="/register">Create an account</Link></>}>
      <ErrorMessage>{error}</ErrorMessage>
      <form className="form-stack" onSubmit={submit}>
        <label>Email address<input type="email" autoComplete="email" maxLength="255" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label>
        <label>Password<input type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Enter your password" /></label>
        <button className="button primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', password: '', confirm_password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/profile" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await register({ first_name: form.first_name.trim(), last_name: form.last_name.trim(), email: form.email.trim().toLowerCase(), password: form.password });
      setSuccess('Your account has been created. You can now sign in.');
      setTimeout(() => navigate('/login'), 900);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Join EduEvent and discover events happening around you." footer={<>Already have an account? <Link to="/login">Sign in</Link></>}>
      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{success}</SuccessMessage>
      <form className="form-stack" onSubmit={submit}>
        <div className="form-grid">
          <label>First name<input autoComplete="given-name" minLength="1" maxLength="100" required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} placeholder="First name" /></label>
          <label>Last name<input autoComplete="family-name" minLength="1" maxLength="100" required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} placeholder="Last name" /></label>
        </div>
        <label>Email address<input type="email" autoComplete="email" maxLength="255" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label>
        <label>Password<input type="password" autoComplete="new-password" minLength="8" maxLength="64" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 8 characters" /></label>
        <p className="field-hint">Use 8–64 characters, including at least one letter and one number.</p>
        <label>Confirm password<input type="password" autoComplete="new-password" minLength="8" maxLength="64" required value={form.confirm_password} onChange={(e) => setForm({ ...form, confirm_password: e.target.value })} placeholder="Repeat your password" /></label>
        <button className="button primary full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
        <p className="field-hint centered">New accounts are assigned the Participant role.</p>
      </form>
    </AuthLayout>
  );
}

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState({ first_name: user?.first_name || '', last_name: user?.last_name || '' });
  const [password, setPassword] = useState({ current_password: '', new_password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => setProfile({ first_name: user?.first_name || '', last_name: user?.last_name || '' }), [user]);

  const saveProfile = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setSuccess('');
    try {
      await identityApi.updateMe({ first_name: profile.first_name, last_name: profile.last_name });
      await refreshUser();
      setSuccess('Your profile has been updated.');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setBusy(true); setError(''); setSuccess('');
    try {
      await identityApi.changePassword(password);
      setPassword({ current_password: '', new_password: '' });
      setSuccess('Your password has been changed.');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <main className="page-shell narrow-shell">
      <div className="page-heading"><div><p className="eyebrow">ACCOUNT</p><h1>My profile</h1><p className="muted">Manage your personal information and security.</p></div><span className="role-pill">{user?.role}</span></div>
      <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{success}</SuccessMessage>
      <div className="panel-grid">
        <section className="panel"><h2>Personal information</h2><form className="form-stack" onSubmit={saveProfile}>
          <label>Email address<input value={user?.email || ''} disabled /></label>
          <label>First name<input required minLength="1" maxLength="100" value={profile.first_name} onChange={(e) => setProfile({ ...profile, first_name: e.target.value })} /></label>
          <label>Last name<input required minLength="1" maxLength="100" value={profile.last_name} onChange={(e) => setProfile({ ...profile, last_name: e.target.value })} /></label>
          <button className="button primary" disabled={busy}>Save changes</button>
        </form></section>
        <section className="panel"><h2>Change password</h2><form className="form-stack" onSubmit={savePassword}>
          <label>Current password<input type="password" required maxLength="64" value={password.current_password} onChange={(e) => setPassword({ ...password, current_password: e.target.value })} /></label>
          <label>New password<input type="password" required minLength="8" maxLength="64" value={password.new_password} onChange={(e) => setPassword({ ...password, new_password: e.target.value })} /></label>
          <p className="field-hint">At least 8 characters, with one letter and one number.</p>
          <button className="button primary" disabled={busy}>Update password</button>
        </form></section>
      </div>
    </main>
  );
}

const ROLES = ['PARTICIPANT', 'ORGANIZER', 'ADMIN'];

export function AdminPage() {
  const [tab, setTab] = useState('users');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [categories, setCategories] = useState([]);
  const [categoryName, setCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);
  const [settings, setSettings] = useState([]);
  const [settingForm, setSettingForm] = useState({ key: '', value: '' });
  const [editingSetting, setEditingSetting] = useState(null);
  const [report, setReport] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [verification, setVerification] = useState(null);
  const [categoryLookupId, setCategoryLookupId] = useState('');
  const [categoryLookup, setCategoryLookup] = useState(null);

  const run = async (action, message) => {
    setBusy(true); setError(''); setSuccess('');
    try { await action(); if (message) setSuccess(message); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  const loadUsers = async () => setUsers(await identityApi.listUsers(search));
  const loadCategories = async () => setCategories(await identityApi.listCategories());
  const loadSettings = async () => setSettings(await identityApi.listSettings());
  const loadReport = async () => setReport(await identityApi.getReportSummary());

  useEffect(() => {
    if (tab === 'users') run(loadUsers);
    if (tab === 'categories') run(loadCategories);
    if (tab === 'settings') run(loadSettings);
    if (tab === 'reports') run(loadReport);
  }, [tab]);

  const selectUser = (id) => run(async () => setSelectedUser(await identityApi.getUser(id)));
  const saveRole = (id, role) => run(async () => { await identityApi.updateUserRole(id, role); await loadUsers(); if (selectedUser?.id === id) setSelectedUser(await identityApi.getUser(id)); }, 'User role updated.');
  const toggleStatus = (item) => run(async () => { await identityApi.updateUserStatus(item.id, !item.is_active); await loadUsers(); if (selectedUser?.id === item.id) setSelectedUser(await identityApi.getUser(item.id)); }, 'Account status updated.');

  const saveCategory = (event) => {
    event.preventDefault();
    run(async () => {
      if (editingCategory) await identityApi.updateCategory(editingCategory.id, categoryName);
      else await identityApi.createCategory(categoryName);
      setCategoryName(''); setEditingCategory(null); await loadCategories();
    }, editingCategory ? 'Category updated.' : 'Category created.');
  };

  const removeCategory = (id) => {
    if (window.confirm('Delete this category?')) run(async () => { await identityApi.deleteCategory(id); await loadCategories(); }, 'Category deleted.');
  };

  const saveSetting = (event) => {
    event.preventDefault();
    run(async () => {
      if (editingSetting) await identityApi.updateSetting(editingSetting, settingForm.value);
      else await identityApi.createSetting(settingForm.key, settingForm.value);
      setSettingForm({ key: '', value: '' }); setEditingSetting(null); await loadSettings();
    }, editingSetting ? 'Setting updated.' : 'Setting created.');
  };

  const removeSetting = (key) => {
    if (window.confirm(`Delete setting “${key}”?`)) run(async () => { await identityApi.deleteSetting(key); await loadSettings(); }, 'Setting deleted.');
  };

  const verify = (event) => { event.preventDefault(); run(async () => setVerification(await identityApi.verifyToken(token)), 'Token verified.'); };
  const lookupCategory = (event) => { event.preventDefault(); run(async () => setCategoryLookup(await identityApi.getCategory(categoryLookupId))); };

  return (
    <main className="page-shell">
      <div className="page-heading"><div><p className="eyebrow">CONTROL CENTER</p><h1>Administration</h1><p className="muted">Manage users, event categories, platform settings and reports.</p></div><span className="role-pill">ADMIN</span></div>
      <div className="admin-tabs" role="tablist">
        {[['users', 'Users'], ['categories', 'Categories'], ['settings', 'Settings'], ['reports', 'Reports'], ['api', 'API tools']].map(([key, label]) => <button key={key} className={`tab-button ${tab === key ? 'active' : ''}`} onClick={() => { setTab(key); setError(''); setSuccess(''); }}>{label}</button>)}
      </div>
      <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{success}</SuccessMessage>
      {busy && <p className="muted small-text">Loading…</p>}

      {tab === 'users' && <section className="panel">
        <div className="section-toolbar"><div><h2>User management</h2><p className="muted">Search accounts, inspect details and manage access.</p></div><form className="search-form" onSubmit={(e) => { e.preventDefault(); run(loadUsers); }}><input aria-label="Search users" placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} /><button className="button secondary">Search</button></form></div>
        <div className="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {users.map((item) => <tr key={item.id}><td><button className="text-button" onClick={() => selectUser(item.id)}>{item.first_name} {item.last_name}</button><span className="table-subtext">{item.email}</span></td><td><select aria-label={`Role for ${item.email}`} value={item.role} onChange={(e) => saveRole(item.id, e.target.value)}>{ROLES.map((role) => <option key={role}>{role}</option>)}</select></td><td><span className={`status ${item.is_active ? 'enabled' : 'disabled'}`}>{item.is_active ? 'Active' : 'Deactivated'}</span></td><td><button className="button small secondary" onClick={() => toggleStatus(item)}>{item.is_active ? 'Deactivate' : 'Activate'}</button></td></tr>)}
          {!users.length && <tr><td colSpan="4" className="empty-cell">No users found.</td></tr>}
        </tbody></table></div>
        {selectedUser && <div className="detail-card"><div><h3>User details</h3><p className="muted">Account #{selectedUser.id}</p></div><button className="icon-button" onClick={() => setSelectedUser(null)} aria-label="Close details">×</button><dl><dt>Name</dt><dd>{selectedUser.first_name} {selectedUser.last_name}</dd><dt>Email</dt><dd>{selectedUser.email}</dd><dt>Role</dt><dd>{selectedUser.role}</dd><dt>Status</dt><dd>{selectedUser.is_active ? 'Active' : 'Deactivated'}</dd></dl></div>}
      </section>}

      {tab === 'categories' && <section className="panel"><div className="section-toolbar"><div><h2>Event categories</h2><p className="muted">The public category dictionary used by the event catalogue.</p></div></div>
        <form className="inline-form" onSubmit={saveCategory}><input required minLength="2" maxLength="100" placeholder="Category name" value={categoryName} onChange={(e) => setCategoryName(e.target.value)} /><button className="button primary">{editingCategory ? 'Save category' : 'Add category'}</button>{editingCategory && <button type="button" className="button secondary" onClick={() => { setEditingCategory(null); setCategoryName(''); }}>Cancel</button>}</form>
        <div className="item-list">{categories.map((category) => <div className="list-row" key={category.id}><div><strong>{category.name}</strong><span className="table-subtext">Category #{category.id}</span></div><div className="row-actions"><button className="button small secondary" onClick={() => { setEditingCategory(category); setCategoryName(category.name); }}>Edit</button><button className="button small danger" onClick={() => removeCategory(category.id)}>Delete</button></div></div>)}{!categories.length && <p className="empty-cell">No categories yet.</p>}</div>
        <div className="lookup-box"><h3>Look up category by ID</h3><form className="inline-form" onSubmit={lookupCategory}><input type="number" min="1" required placeholder="Category ID" value={categoryLookupId} onChange={(e) => setCategoryLookupId(e.target.value)} /><button className="button secondary">Find category</button></form>{categoryLookup && <p className="field-hint">#{categoryLookup.id}: {categoryLookup.name}</p>}</div>
      </section>}

      {tab === 'settings' && <section className="panel"><h2>System settings</h2><p className="muted">Manage key-value configuration entries.</p>
        <form className="settings-form" onSubmit={saveSetting}><label>Key<input required maxLength="100" pattern="[a-zA-Z0-9_.-]+" disabled={Boolean(editingSetting)} placeholder="platform.name" value={editingSetting || settingForm.key} onChange={(e) => setSettingForm({ ...settingForm, key: e.target.value })} /></label><label>Value<textarea maxLength="10000" required rows="2" placeholder="Setting value" value={settingForm.value} onChange={(e) => setSettingForm({ ...settingForm, value: e.target.value })} /></label><div className="row-actions"><button className="button primary">{editingSetting ? 'Save setting' : 'Add setting'}</button>{editingSetting && <button type="button" className="button secondary" onClick={() => { setEditingSetting(null); setSettingForm({ key: '', value: '' }); }}>Cancel</button>}</div></form>
        <div className="item-list">{settings.map((setting) => <div className="list-row" key={setting.key}><div className="setting-value"><strong>{setting.key}</strong><span className="table-subtext">{setting.value}</span></div><div className="row-actions"><button className="button small secondary" onClick={() => { setEditingSetting(setting.key); setSettingForm({ key: setting.key, value: setting.value }); }}>Edit</button><button className="button small danger" onClick={() => removeSetting(setting.key)}>Delete</button></div></div>)}{!settings.length && <p className="empty-cell">No settings configured.</p>}</div>
      </section>}

      {tab === 'reports' && <section className="panel"><div className="section-toolbar"><div><h2>Platform overview</h2><p className="muted">Aggregated metrics provided by Events, Enrollment and Attendance.</p></div><button className="button secondary" onClick={() => run(loadReport)}>Refresh report</button></div>
        {report && <><div className="metric-grid">{[['Events', report.summary?.event_count], ['Registrations', report.summary?.registration_count], ['Attendance', report.summary?.attendance_count], ['Attendance rate', `${report.summary?.attendance_rate ?? 0}%`]].map(([label, value]) => <div className="metric-card" key={label}><span>{label}</span><strong>{value ?? 0}</strong></div>)}</div><div className={`report-status ${report.partial ? 'warning' : 'complete'}`}>{report.partial ? 'Partial report — one or more source modules are unavailable.' : 'All reporting sources responded successfully.'}</div><h3>Source status</h3><div className="source-grid">{Object.entries(report.sources || {}).map(([source, state]) => <div className="source-row" key={source}><span>{source}</span><strong>{state}</strong></div>)}</div><div className="report-columns"><div><h3>Category popularity</h3><pre>{JSON.stringify(report.summary?.category_popularity || [], null, 2)}</pre></div><div><h3>Organizer activity</h3><pre>{JSON.stringify(report.summary?.organizer_activity || [], null, 2)}</pre></div><div><h3>Participant activity</h3><pre>{JSON.stringify(report.summary?.participant_activity || [], null, 2)}</pre></div></div><p className="field-hint">Generated: {report.generated_at}</p></>}
        {!report && <p className="empty-cell">No report loaded.</p>}
      </section>}

      {tab === 'api' && <div className="panel-grid"><section className="panel"><h2>Verify access token</h2><p className="muted">Calls the public token verification endpoint.</p><form className="form-stack" onSubmit={verify}><label>JWT access token<textarea rows="4" value={token} onChange={(e) => setToken(e.target.value)} required /></label><button className="button primary">Verify token</button></form>{verification && <pre className="json-output">{JSON.stringify(verification, null, 2)}</pre>}</section><section className="panel"><h2>Current user context</h2><p className="muted">Calls the authenticated context endpoint.</p><button className="button secondary" onClick={() => run(async () => setVerification(await identityApi.getContext()))}>Get user context</button>{verification && <pre className="json-output">{JSON.stringify(verification, null, 2)}</pre>}</section></div>}
    </main>
  );
}
