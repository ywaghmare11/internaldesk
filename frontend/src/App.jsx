import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage          from './pages/auth/LoginPage';
import DashboardPage      from './pages/dashboard/DashboardPage';
import TicketListPage     from './pages/tickets/TicketListPage';
import NewTicketPage      from './pages/tickets/NewTicketPage';
import TicketDetailPage   from './pages/tickets/TicketDetailPage';
import UserManagementPage from './pages/users/UserManagementPage';
import ReportsPage        from './pages/reports/ReportsPage';
import AuditLogPage       from './pages/audit/AuditLogPage';
import 'bootstrap/dist/css/bootstrap.min.css';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          <Route path="/dashboard" element={
            <ProtectedRoute allowedRoles={['admin', 'manager', 'it_staff']}>
              <DashboardPage />
            </ProtectedRoute>
          } />

          {/* EXACT ORDER MATTERS — /tickets/new must be ABOVE /tickets/:id */}
          <Route path="/tickets" element={
            <ProtectedRoute>
              <TicketListPage />
            </ProtectedRoute>
          } />

          <Route path="/tickets/new" element={
            <ProtectedRoute>
              <NewTicketPage />
            </ProtectedRoute>
          } />

          <Route path="/tickets/:id" element={
            <ProtectedRoute>
              <TicketDetailPage />
            </ProtectedRoute>
          } />

          <Route path="/users" element={
            <ProtectedRoute allowedRoles={['admin', 'manager']}>
              <UserManagementPage />
            </ProtectedRoute>
          } />

          <Route path="/reports" element={
            <ProtectedRoute allowedRoles={['admin', 'manager']}>
              <ReportsPage />
            </ProtectedRoute>
          } />

          <Route path="/audit" element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AuditLogPage />
            </ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}