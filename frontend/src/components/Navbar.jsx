import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const roleBadge = {
    admin: 'danger',
    manager: 'warning',
    it_staff: 'primary',
    employee: 'secondary',
  };

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark">
      <div className="container-fluid">
        <Link className="navbar-brand fw-bold" to="/">
          InternalDesk
        </Link>

        <button className="navbar-toggler" type="button"
          data-bs-toggle="collapse" data-bs-target="#navbarNav">
          <span className="navbar-toggler-icon" />
        </button>

        <div className="collapse navbar-collapse" id="navbarNav">
          <ul className="navbar-nav me-auto">
            {hasRole('admin', 'manager', 'it_staff') && (
              <li className="nav-item">
                <Link className="nav-link" to="/dashboard">Dashboard</Link>
              </li>
            )}
            <li className="nav-item">
              <Link className="nav-link" to="/tickets">Tickets</Link>
            </li>
            {hasRole('admin', 'manager') && (
              <li className="nav-item">
                <Link className="nav-link" to="/users">Users</Link>
              </li>
            )}
            {hasRole('admin', 'manager') && (
              <li className="nav-item">
                <Link className="nav-link" to="/reports">Reports</Link>
              </li>
            )}
          </ul>

          <div className="d-flex align-items-center gap-2">
            <span className={'badge bg-' + (roleBadge[user?.role] || 'secondary')}>
              {user?.role}
            </span>
            <span className="text-white small">{user?.full_name}</span>
            <button
              className="btn btn-outline-light btn-sm"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}