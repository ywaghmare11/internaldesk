import { useState, useEffect, useCallback } from 'react';
import Layout from '../../components/Layout';
import axiosInstance from '../../api/axiosInstance';

const ACTION_BADGE = {
  login: 'success',
  logout: 'secondary',
  create: 'primary',
  update: 'info',
  delete: 'danger',
  export: 'warning',
  view: 'light',
};

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [filters, setFilters] = useState({
    action: '',
    object_type: '',
    from_date: '',
    to_date: '',
  });

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page };
      if (filters.action) params.action = filters.action;
      if (filters.object_type) params.object_type = filters.object_type;
      if (filters.from_date) params.from_date = filters.from_date;
      if (filters.to_date) params.to_date = filters.to_date;

      const res = await axiosInstance.get('/audit/logs/', { params });
      setLogs(res.data.results || []);
      setTotalCount(res.data.count || 0);
      setTotalPages(Math.ceil((res.data.count || 0) / 20));
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleFilterChange = e => {
    setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setPage(1);
  };

  const handleClear = () => {
    setFilters({ action: '', object_type: '', from_date: '', to_date: '' });
    setPage(1);
  };

  return (
    <Layout>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-0">Audit logs</h4>
          <small className="text-muted">{totalCount} log entries</small>
        </div>
      </div>

      {/* Filters */}
      <div className="card mb-3">
        <div className="card-body py-2">
          <div className="row g-2 align-items-end">
            <div className="col-md-2">
              <label className="form-label small mb-1">Action</label>
              <select name="action" className="form-select form-select-sm"
                value={filters.action} onChange={handleFilterChange}>
                <option value="">All actions</option>
                <option value="login">Login</option>
                <option value="logout">Logout</option>
                <option value="create">Create</option>
                <option value="update">Update</option>
                <option value="delete">Delete</option>
                <option value="export">Export</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">Object type</label>
              <select name="object_type" className="form-select form-select-sm"
                value={filters.object_type} onChange={handleFilterChange}>
                <option value="">All types</option>
                <option value="Ticket">Ticket</option>
                <option value="User">User</option>
                <option value="TicketReport">Report</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">From date</label>
              <input type="date" name="from_date" className="form-control form-control-sm"
                value={filters.from_date} onChange={handleFilterChange} />
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">To date</label>
              <input type="date" name="to_date" className="form-control form-control-sm"
                value={filters.to_date} onChange={handleFilterChange} />
            </div>
            <div className="col-md-2">
              <button className="btn btn-outline-secondary btn-sm w-100"
                onClick={handleClear}>
                Clear
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-responsive">
          <table className="table table-sm table-hover mb-0">
            <thead className="table-light">
              <tr>
                <th className="small">Timestamp</th>
                <th className="small">User</th>
                <th className="small">Role</th>
                <th className="small">Action</th>
                <th className="small">Object</th>
                <th className="small">Description</th>
                <th className="small">IP Address</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="text-center text-muted py-4 small">
                    Loading...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center text-muted py-4 small">
                    No audit log entries found.
                  </td>
                </tr>
              ) : (
                logs.map(log => (
                  <tr key={log.id}>
                    <td className="small text-muted" style={{ whiteSpace: 'nowrap' }}>
                      {new Date(log.timestamp).toLocaleString('en-IN')}
                    </td>
                    <td className="small">
                      <div>{log.user_name}</div>
                      <div className="text-muted" style={{ fontSize: '11px' }}>
                        {log.user_email}
                      </div>
                    </td>
                    <td>
                      <span className="badge bg-secondary small">
                        {log.user_role || 'system'}
                      </span>
                    </td>
                    <td>
                      <span className={'badge bg-' + (ACTION_BADGE[log.action] || 'secondary')
                        + (log.action === 'view' ? ' text-dark' : '')}>
                        {log.action}
                      </span>
                    </td>
                    <td className="small">
                      {log.object_type}
                      {log.object_id && (
                        <span className="text-muted"> #{log.object_id}</span>
                      )}
                    </td>
                    <td className="small text-muted">{log.description}</td>
                    <td className="small text-muted" style={{ fontFamily: 'monospace' }}>
                      {log.ip_address || '—'}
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
          <small className="text-muted">
            Page {page} of {totalPages} — {totalCount} entries
          </small>
          <div className="btn-group">
            <button className="btn btn-outline-secondary btn-sm"
              disabled={page === 1}
              onClick={() => setPage(p => p - 1)}>
              Previous
            </button>
            <button className="btn btn-outline-secondary btn-sm"
              disabled={page === totalPages}
              onClick={() => setPage(p => p + 1)}>
              Next
            </button>
          </div>
        </div>
      )}
    </Layout>
  );
}