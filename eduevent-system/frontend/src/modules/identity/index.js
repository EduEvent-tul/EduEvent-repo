// import './identity.css';

export { identityRoutes } from './routes';
export { default as IdentityNavLinks } from './components/NavLinks';

// Public API for other modules and for App.jsx
export { AuthProvider, useAuth } from './context/AuthContext';
export { apiRequest } from './api/client';
export { default as RequireAuth } from './components/RequireAuth';
export { default as RequireAdmin } from './components/RequireAdmin';
