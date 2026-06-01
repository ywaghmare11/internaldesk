import { useState, useEffect, useCallback } from 'react';
import Layout from '../../components/Layout';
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

export default function ReportsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [filters, setFilters] = useState({
    status: '',
    priority: '',
    category: '',
    created_from: '',
    created_to: '',
  });

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page };
      if (filters.status) params.status = filters.status;
      if (filters.priority) params.priority = filters.priority;
      if (filters.category) params.category = filters.category;
      if (filters.created_from) params.created_from = filters.created_from;
      if (filters.created_to) params.created_to = filters.created_to;

      const res = await axiosInstance.get('/reports/tickets/', { params });
      setTickets(res.data.results || []);
      setTotalCount(res.data.count || 0);
      setTotalPages(Math.ceil((res.data.count || 0) / 20));
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleFilterChange = e => {
    setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setPage(1);
  };

  const handleClear = () => {
    setFilters({ status: '', priority: '', category: '', created_from: '', created_to: '' });
    setPage(1);
  };

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      // Build query string from current filters
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.priority) params.append('priority', filters.priority);
      if (filters.category) params.append('category', filters.category);
      if (filters.created_from) params.append('created_from', filters.created_from);
      if (filters.created_to) params.append('created_to', filters.created_to);

      const token = localStorage.getItem('access_token');
      const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
      const url = `${base}/api/v1/reports/tickets/export/?${params.toString()}`;

      // Fetch with auth header and trigger download
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error('Export failed');

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `tickets_report_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch {
      alert('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Layout>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-0">Reports</h4>
          <small className="text-muted">{totalCount} tickets matching filters</small>
        </div>
        <button
          className="btn btn-success btn-sm"
          onClick={handleExportCSV}
          disabled={exporting || totalCount === 0}
        >
          {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      </div>

      {/* Filters */}
      <div className="card mb-3">
        <div className="card-body py-2">
          <div className="row g-2 align-items-end">
            <div className="col-md-2">
              <label className="form-label small mb-1">Status</label>
              <select name="status" className="form-select form-select-sm"
                value={filters.status} onChange={handleFilterChange}>
                <option value="">All</option>
                <option value="open">Open</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">Priority</label>
              <select name="priority" className="form-select form-select-sm"
                value={filters.priority} onChange={handleFilterChange}>
                <option value="">All</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">Category</label>
              <select name="category" className="form-select form-select-sm"
                value={filters.category} onChange={handleFilterChange}>
                <option value="">All</option>
                <option value="hardware">Hardware</option>
                <option value="software">Software</option>
                <option value="network">Network</option>
                <option value="access">Access</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">From date</label>
              <input type="date" name="created_from" className="form-control form-control-sm"
                value={filters.created_from} onChange={handleFilterChange} />
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">To date</label>
              <input type="date" name="created_to" className="form-control form-control-sm"
                value={filters.created_to} onChange={handleFilterChange} />
            </div>
            <div className="col-md-2">
              <button className="btn btn-outline-secondary btn-sm w-100"
                onClick={handleClear}>
                Clear filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-responsive">
          <table className="table table-hover table-sm mb-0">
            <thead className="table-light">
              <tr>
                <th className="small">Ticket ID</th>
                <th className="small">Title</th>
                <th className="small">Status</th>
                <th className="small">Priority</th>
                <th className="small">Category</th>
                <th className="small">Raised by</th>
                <th className="small">Assigned to</th>
                <th className="small">Department</th>
                <th className="small">Created</th>
                <th className="small">Resolved</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="10" className="text-center text-muted py-4 small">
                    Loading...
                  </td>
                </tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan="10" className="text-center text-muted py-4 small">
                    No tickets found for selected filters.
                  </td>
                </tr>
              ) : (
                tickets.map(t => (
                  <tr key={t.ticket_id}>
                    <td className="small text-muted">{t.ticket_id}</td>
                    <td className="small">{t.title}</td>
                    <td>
                      <span className={'badge bg-' + (STATUS_BADGE[t.status] || 'secondary')}>
                        {t.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td>
                      <span className={'badge bg-' + (PRIORITY_BADGE[t.priority] || 'secondary')}>
                        {t.priority}
                      </span>
                    </td>
                    <td className="small text-capitalize">
                      {t.category.replace('_', ' ')}
                    </td>
                    <td className="small">{t.created_by_name}</td>
                    <td className="small text-muted">{t.assigned_to_name || '—'}</td>
                    <td className="small text-muted">{t.department_name || '—'}</td>
                    <td className="small text-muted">{t.created_at_display}</td>
                    <td className="small text-muted">{t.resolved_at_display || '—'}</td>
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
            Page {page} of {totalPages} — {totalCount} total records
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