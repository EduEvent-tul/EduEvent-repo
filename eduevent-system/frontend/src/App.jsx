import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { identityRoutes } from './modules/identity';
import { CreateEventPage, EventsDashboard, EventDetails, EventForm } from './modules/events';
import { EnrollmentPage } from './modules/enrollment/EnrollmentPage';
import { Notifications } from './modules/notifications';
import { AttendancePage } from './modules/attendance';
// Później zespoły zamienią te zaślepki na importy ze swoich folderów w src/modules/...
const Placeholder = ({ name }) => (
  <div style={{ padding: '20px' }}>
    <h2>{name}</h2>
    <p>Miejsce na komponent zespołu.</p>
  </div>
);

function Navbar() {
    const { user, logout } = useAuth();
  return (
    <nav style={{ display: 'flex', gap: '15px', padding: '12px 20px', borderBottom: '1px solid #ccc', alignItems: 'center' }}>
      <strong>EduEvent</strong>
      <Link to="/">Katalog (Discovery)</Link>
      {user?.role === 'ORGANIZER' && <Link to="/events">Moje wydarzenia (Events)</Link>}
      {user?.role === 'ORGANIZER' && <Link to="/create-event">+ Dodaj wydarzenie (Events)</Link>}
      {user?.role === 'ORGANIZER' && <Link to="/attendance/1">Obecność (Attendance)</Link>}
        {user?.role === 'ADMIN' && <Link to="/admin">Panel admina</Link>}
        {user?.role === 'PARTICIPANT' && <Link to="/notifications">Powiadomienia</Link>}
      {user && <Link to="/my-dashboard">Moje zapisy i powiadomienia</Link>}

      <div style={{ marginLeft: 'auto', display: 'flex', gap: '10px', alignItems: 'center' }}>
        {user ? (
          <>
            <span>{user.email} ({user.role})</span>
            <button onClick={logout}>Wyloguj</button>
          </>
        ) : (
          <>
            <Link to="/login">Zaloguj się</Link>
          </>
        )}
      </div>
    </nav>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
        <Routes>
            <Route path="/" element={<Placeholder name="Katalog wydarzeń (Team 3)" />} />
            {identityRoutes}
            <Route path="/create-event" element={<CreateEventPage />} />
            <Route path="/events" element={<EventsDashboard />} />
            <Route path="/events/:id" element={<EventDetails />} />
            <Route path="/events/:id/edit" element={<EventForm />} />
            <Route path="/my-dashboard" element={<EnrollmentPage />} />
            <Route path="/attendance/:eventId" element={<Placeholder name="Lista obecności (Team 5)" />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/attendance/:eventId" element={<AttendancePage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}