# Identity & Administration — frontend integration guide

Target: `EduEvent-tul/EduEvent-repo`, folder `eduevent-system/frontend`
(checked against commit `8c85267`, "feat(frontend): add React skeleton, routing and module folders").

This folder (`frontend/src/modules/identity/`) is the only part owned by the Identity team.
Section 2 lists the changes that have to be made **outside** it; the owner of `App.jsx` /
the integrator applies them. No new npm packages, `.env` or Vite changes are needed.

The backend must be integrated first: see `backend/identity/INTEGRATION.md` (routers mounted
under `/api`, CORS for `http://localhost:5173`, database tables, first admin account).

## 1. What this module provides

**Public API** (`import { ... } from './modules/identity'`, defined in `index.js`):

| Export | Purpose |
|---|---|
| `identityRoutes` | A fragment of `<Route>` elements to drop into `<Routes>` (table below) |
| `IdentityNavLinks` | Navigation links: Categories, My profile (signed in), Administration (admins only) |
| `AuthProvider`, `useAuth` | The single shared authentication context for the whole app |
| `apiRequest` | `fetch` wrapper: base URL from `VITE_API_URL`, adds the Bearer token, throws `Error(message)` with the backend's `detail` |
| `RequireAuth`, `RequireAdmin` | Route guards for other modules (section 4) |

**Routes in `identityRoutes`:**

| Path | Access | Page |
|---|---|---|
| `/login`, `/register` | Guests only (signed-in users are redirected) | Sign in / Create account |
| `/categories`, `/categories/:categoryId` | Public | Category dictionary |
| `/profile` | Signed in | Own profile, edit name, change password, sign out |
| `/admin` → `/admin/users`, `/admin/users/:userId`, `/admin/categories`, `/admin/settings`, `/admin/reports` | Admin | Administration |

**Session behaviour:** the token and user are kept in `localStorage` (`token`, `user`). On startup
`AuthProvider` re-validates the token with `GET /auth/me` and clears the session if it fails;
protected pages re-check it and sign the user out when the token expires or is rejected.

**Roles** are the backend values, upper case: `PARTICIPANT`, `ORGANIZER`, `ADMIN`
(`user.role === 'ORGANIZER'`). Never compare with lower-case strings.

## 2. Required changes outside `identity/`

### 2.1 `src/App.jsx` (required)

Use the Identity provider and routes, add the navigation links, and remove the temporary
"[Test: Udawaj Organizatora]" button — it calls `login('test-token', {...})`, which no longer
matches `login(email, password)` and would send a bogus request to the API.

```diff
-import { AuthProvider, useAuth } from './context/AuthContext';
+import { AuthProvider, useAuth, identityRoutes, IdentityNavLinks } from './modules/identity';
 ...
-  const { user, login, logout } = useAuth();
+  const { user, logout } = useAuth();
 ...
-      {user?.role === 'organizer' && <Link to="/create-event">+ Dodaj wydarzenie (Events)</Link>}
-      {user?.role === 'organizer' && <Link to="/attendance/1">Obecność (Attendance)</Link>}
+      {user?.role === 'ORGANIZER' && <Link to="/create-event">+ Dodaj wydarzenie (Events)</Link>}
+      {user?.role === 'ORGANIZER' && <Link to="/attendance/1">Obecność (Attendance)</Link>}
       {user && <Link to="/my-dashboard">Moje zapisy i powiadomienia</Link>}
+      <IdentityNavLinks />
 ...
           <>
-            <button
-              onClick={() => login('test-token', { email: 'organizator@edu.pl', role: 'organizer' })}
-              style={{ fontSize: '12px' }}
-            >
-              [Test: Udawaj Organizatora]
-            </button>
             <Link to="/login">Zaloguj się</Link>
           </>
 ...
-          <Route path="/login" element={<Placeholder name="Logowanie / Rejestracja (Team 1)" />} />
+          {identityRoutes}
```

### 2.2 `src/context/AuthContext.jsx` and `src/api/client.js` (recommended)

The skeleton's own auth context and API client are now superseded by the Identity ones. If they
stay as they are, the app has two different contexts: any module that imports the old
`useAuth` would get `null` (no provider above it) and crash. Make the old files thin re-exports
so every import path resolves to the same instance:

```js
// src/context/AuthContext.jsx
export { AuthProvider, useAuth } from '../modules/identity';
```

```js
// src/api/client.js
export { apiRequest } from '../modules/identity';
```

(Alternatively delete both files and tell the other teams to import from `modules/identity`.)

### 2.3 Not needed

`package.json`, `package-lock.json`, `vite.config.js`, `.env` (`VITE_API_URL=http://localhost:8000/api`
is already correct), `index.html`, `main.jsx` stay as they are on GitHub.

## 3. Styling is out of scope for now

The architects asked not to do CSS yet. The module therefore ships **no active styles**:
`index.js` has the stylesheet import commented out (`// import './identity.css';`) and it must
stay that way until the styling decision is made. The `idn-*` class names in the markup are inert
without it, and `src/index.css` / `src/App.css` are untouched. The pages are fully functional but
unstyled (browser defaults).

`identity.css` is present in this folder only so the work is not lost; it is not loaded by anything.

## 4. How other modules use Identity

```jsx
import { useAuth, apiRequest, RequireAuth, RequireAdmin } from '../identity';  // from src/modules/<other>/

// Current user: { id, email, first_name, last_name, role: 'PARTICIPANT' | 'ORGANIZER' | 'ADMIN', is_active }
const { user, loading, login, register, logout, refreshUser } = useAuth();

// Authenticated API call (token added automatically; failures throw Error(detail))
const event = await apiRequest('/events/1');
const created = await apiRequest('/events/', { method: 'POST', body: JSON.stringify(payload) });
```

`apiRequest` sets `Content-Type: application/json` automatically whenever a `body` is passed.

Protecting routes in `App.jsx` (guests are sent to `/login` and returned afterwards):

```jsx
<Route element={<RequireAuth />}>
  <Route path="/my-dashboard" element={<MyDashboard />} />
</Route>
<Route element={<RequireAuth />}>
  <Route element={<RequireAdmin />}>
    <Route path="/some-admin-page" element={<SomePage />} />
  </Route>
</Route>
```

Role checks inside components: `user?.role === 'ORGANIZER'`. `RequireAuth` shows a short "Checking
your session…" state while it validates the token with `GET /auth/me`. The backend remains the
source of truth for permissions; UI checks only hide controls.

## 5. Verify the integration

```bash
cd eduevent-system/frontend
npm ci
npm run build   # must succeed
npm run lint    # 0 errors; 13 warnings from the module (see section 6)
npm run dev     # http://localhost:5173, backend on http://localhost:8000
```

Manual check: `/register` (creates a participant and signs in) → navbar shows the email and role →
`/profile` (edit name, change password, sign out) → `/categories` → sign in as the admin created in the
backend guide → `/admin/users`, `/admin/categories`, `/admin/settings`, `/admin/reports`.

Automated check performed on a copy of the GitHub frontend with sections 2.1–2.2 applied, against the
integrated backend (Vitest + jsdom + Testing Library, Node 22; the test harness is not part of the
repository): register with automatic sign-in; no stray requests on protected pages; profile edit updates
the session; sign out; guest redirected from `/profile`; participant blocked from `/admin`; admin reports
page (sources shown as not configured), category creation visible on the public list; promoting a user to
`ORGANIZER` shows the organizer links; an invalid token clears the session and redirects to `/login`;
the re-exports from 2.2 share the module's context. All passed. This is not a real-browser test.

## 6. Notes and open items

- **Fixed in this folder:** `hooks.js` (`useSession`) still called the old `login(token, user)` of the
  skeleton's context. Against the module's `login(email, password)` this sent `POST /auth/login` with
  garbage (HTTP 422) on every protected page, and a saved profile never refreshed the session. It now
  stores the freshly loaded user directly and signs out through the context's `logout()`. `index.js`
  gained the public exports from section 1.
- **Dead code, safe to delete later:** `IdentityPages.jsx` (an older all-in-one version; not routed, imports
  `../../api/client` and `../../context/AuthContext`), `components/SessionPanel.jsx` and
  `components/TokenCheckPanel.jsx` (not used by any page), and `api.js` + `api/client.js` both define an
  `identityApi` (the pages use `api.js`).
- **Missing backend endpoints:** `api.js` has `getContext()` / `verifyToken()` calling `GET /auth/context` and
  `POST /auth/verify`. The backend does not implement them and no routed page calls them (only the dead
  components above).
- `utils.js` still exports `toSessionUser` (lower-cases the role); it is unused now — the session keeps the
  API's upper-case role.
- `npm run lint` reports 0 errors and 13 warnings in this folder: `react-hooks/exhaustive-deps` (6),
  `react/set-state-in-effect` (4), one unused import (`identityApi`) and one `only-export-components`.
