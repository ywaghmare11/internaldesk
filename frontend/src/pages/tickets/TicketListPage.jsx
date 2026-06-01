import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import axiosInstance from '../../api/axiosInstance';

const STATUS_BADGE = {
  open: 'warning',
  assigned: 'info',
  in_progress: 'primary',
  resolved: 'success',
  closed: 'secondary',
};

const PRIORITY_BADGE = {
  low: 'success',
  medium: 'info',
  high: 'warning',
  critical: 'danger',
};

export default function TicketListPage() {
  const { user, hasRole } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    search: '',
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page };
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.search) params.search = filters.search;

      // Employees always see only their tickets
      const url = user.role === 'employee'
        ? '/tickets/my-tickets/'
        : '/tickets/';

      const res = await axiosInstance.get(url, { params });
      setTickets(res.data.results || res.data);
      if (res.data.count !== undefined) {
        setTotalCount(res.data.count);
        setTotalPages(Math.ceil(res.data.count / 20));
      }
    } catch {
      setError('Failed to load tickets. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [filters, page, user.role]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleFilterChange = e => {
    setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setPage(1);
  };

  const handleSearch = e => {
    e.preventDefault();
    setPage(1);
    fetchTickets();
  };

  return (
    <Layout>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-0">Tickets</h4>
          <small className="text-muted">{totalCount} total tickets</small>
        </div>
        <Link to="/tickets/new" className="btn btn-dark btn-sm">
          + Raise Ticket
        </Link>
      </div>

      {/* Filters */}
      <div className="card mb-3">
        <div className="card-body py-2">
          <form onSubmit={handleSearch} className="row g-2 align-items-end">
            <div className="col-md-4">
              <input
                type="text"
                name="search"
                className="form-control form-control-sm"
                placeholder="Search title..."
                value={filters.search}
                onChange={handleFilterChange}
              />
            </div>
            <div className="col-md-2">
              <select name="status" className="form-select form-select-sm"
                value={filters.status} onChange={handleFilterChange}>
                <option value="">All Status</option>
                <option value="open">Open</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            <div className="col-md-2">
              <select name="priority" className="form-select form-select-sm"
                value={filters.priority} onChange={handleFilterChange}>
                <option value="">All Priority</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div className="col-md-2">
              <button type="submit" className="btn btn-outline-secondary btn-sm w-100">
                Apply
              </button>
            </div>
            <div className="col-md-2">
              <button type="button" className="btn btn-outline-danger btn-sm w-100"
                onClick={() => { setFilters({ status: '', priority: '', search: '' }); setPage(1); }}>
                Clear
              </button>
            </div>
          </form>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="text-center py-5">Loading tickets...</div>
      ) : (
        <>
          <div className="card">
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Priority</th>
                    <th>Raised By</th>
                    <th>Assigned To</th>
                    <th>Created</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="text-center text-muted py-4">
                        No tickets found.
                      </td>
                    </tr>
                  ) : (
                    tickets.map(ticket => (
                      <tr key={ticket.id}>
                        <td>
                          <span className="text-muted small">{ticket.ticket_id}</span>
                        </td>
                        <td>
                          <Link to={`/tickets/${ticket.id}`} className="text-decoration-none fw-semibold">
                            {ticket.title}
                          </Link>
                          <br />
                          <small className="text-muted">{ticket.category}</small>
                        </td>
                        <td>
                          <span className={'badge bg-' + (STATUS_BADGE[ticket.status] || 'secondary')}>
                            {ticket.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td>
                          <span className={'badge bg-' + (PRIORITY_BADGE[ticket.priority] || 'secondary')}>
                            {ticket.priority}
                          </span>
                        </td>
                        <td className="small">{ticket.created_by_name}</td>
                        <td className="small text-muted">
                          {ticket.assigned_to_name || '—'}
                        </td>
                        <td className="small text-muted">
                          {new Date(ticket.created_at).toLocaleDateString('en-IN')}
                        </td>
                        <td>
                          <Link to={`/tickets/${ticket.id}`}
                            className="btn btn-outline-secondary btn-sm">
                            View
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="d-flex justify-content-between align-items-center mt-3">
              <small className="text-muted">Page {page} of {totalPages}</small>
              <div className="btn-group">
                <button className="btn btn-outline-secondary btn-sm"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}>
                  Previous
                </button>
                <button className="btn btn-outline-secondary btn-sm"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}>
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </Layout>
  );
}