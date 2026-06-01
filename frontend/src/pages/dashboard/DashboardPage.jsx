import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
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

function KPICard({ label, value, color, sub }) {
  return (
    <div className="col-md-3 col-sm-6 mb-3">
      <div className={'card border-0 border-start border-4 border-' + color}>
        <div className="card-body py-3">
          <div className="text-muted small mb-1">{label}</div>
          <div className="fs-3 fw-bold">{value ?? '—'}</div>
          {sub && <div className="text-muted small mt-1">{sub}</div>}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    axiosInstance.get('/reports/dashboard/')
      .then(res => setData(res.data))
      .catch(() => setError('Failed to load dashboard data.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Layout>
        <div className="text-center py-5 text-muted">Loading dashboard...</div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <div className="alert alert-danger">{error}</div>
      </Layout>
    );
  }

  const stats = data?.ticket_stats || {};
  const byCategory = data?.by_category || [];
  const recentTickets = data?.recent_tickets || [];
  const totalUsers = data?.total_users || 0;

  return (
    <Layout>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h4 className="mb-0">Dashboard</h4>
          <small className="text-muted">Overview — all departments</small>
        </div>
      </div>

      {/* KPI Cards Row 1 — ticket counts */}
      <div className="row">
        <KPICard label="Total tickets" value={stats.total} color="dark" />
        <KPICard label="Open" value={stats.open} color="warning"
          sub="Waiting for assignment" />
        <KPICard label="In progress" value={(stats.assigned || 0) + (stats.in_progress || 0)}
          color="primary" sub="Being worked on" />
        <KPICard label="Resolved" value={stats.resolved} color="success"
          sub="Completed" />
      </div>

      {/* KPI Cards Row 2 — priority + users */}
      <div className="row">
        <KPICard label="Critical priority" value={stats.critical} color="danger"
          sub="Needs immediate attention" />
        <KPICard label="High priority" value={stats.high} color="warning" />
        <KPICard label="Closed" value={stats.closed} color="secondary" />
        <KPICard label="Active users" value={totalUsers} color="info" />
      </div>

      <div className="row mt-2">
        {/* By Category breakdown */}
        <div className="col-md-4">
          <div className="card h-100">
            <div className="card-header bg-white py-2">
              <span className="fw-semibold small">Tickets by category</span>
            </div>
            <div className="card-body p-0">
              <table className="table table-sm mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="small">Category</th>
                    <th className="small text-end">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {byCategory.length === 0 ? (
                    <tr>
                      <td colSpan="2" className="text-muted text-center small py-3">
                        No data
                      </td>
                    </tr>
                  ) : (
                    byCategory.map(row => (
                      <tr key={row.category}>
                        <td className="small text-capitalize">
                          {row.category.replace('_', ' ')}
                        </td>
                        <td className="small text-end fw-semibold">
                          {row.count}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Recent Tickets */}
        <div className="col-md-8">
          <div className="card h-100">
            <div className="card-header bg-white py-2 d-flex justify-content-between">
              <span className="fw-semibold small">Recent tickets</span>
              <Link to="/tickets" className="small text-muted">View all</Link>
            </div>
            <div className="card-body p-0">
              <table className="table table-sm table-hover mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="small">ID</th>
                    <th className="small">Title</th>
                    <th className="small">Status</th>
                    <th className="small">Priority</th>
                    <th className="small">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTickets.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-muted text-center small py-3">
                        No tickets yet
                      </td>
                    </tr>
                  ) : (
                    recentTickets.map(t => (
                      <tr key={t.id}>
                        <td className="small text-muted">{t.ticket_id}</td>
                        <td className="small">
                          <Link to={'/tickets/' + t.id}
                            className="text-decoration-none">
                            {t.title.length > 35
                              ? t.title.slice(0, 35) + '...'
                              : t.title}
                          </Link>
                        </td>
                        <td>
                          <span className={'badge bg-' + (STATUS_BADGE[t.status] || 'secondary')
                            + ' small'}>
                            {t.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td>
                          <span className={'badge bg-' + (PRIORITY_BADGE[t.priority] || 'secondary')
                            + ' small'}>
                            {t.priority}
                          </span>
                        </td>
                        <td className="small text-muted">
                          {new Date(t.created_at).toLocaleDateString('en-IN')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Status breakdown bar */}
      <div className="card mt-3">
        <div className="card-header bg-white py-2">
          <span className="fw-semibold small">Ticket status breakdown</span>
        </div>
        <div className="card-body py-3">
          {stats.total > 0 ? (
            <div>
              <div className="progress" style={{ height: '24px' }}>
                {stats.open > 0 && (
                  <div
                    className="progress-bar bg-warning text-dark small"
                    style={{ width: ((stats.open / stats.total) * 100).toFixed(1) + '%' }}
                    title={'Open: ' + stats.open}
                  >
                    Open
                  </div>
                )}
                {(stats.assigned > 0) && (
                  <div
                    className="progress-bar bg-info small"
                    style={{ width: ((stats.assigned / stats.total) * 100).toFixed(1) + '%' }}
                    title={'Assigned: ' + stats.assigned}
                  >
                    Assigned
                  </div>
                )}
                {stats.in_progress > 0 && (
                  <div
                    className="progress-bar bg-primary small"
                    style={{ width: ((stats.in_progress / stats.total) * 100).toFixed(1) + '%' }}
                    title={'In Progress: ' + stats.in_progress}
                  >
                    In progress
                  </div>
                )}
                {stats.resolved > 0 && (
                  <div
                    className="progress-bar bg-success small"
                    style={{ width: ((stats.resolved / stats.total) * 100).toFixed(1) + '%' }}
                    title={'Resolved: ' + stats.resolved}
                  >
                    Resolved
                  </div>
                )}
                {stats.closed > 0 && (
                  <div
                    className="progress-bar bg-secondary small"
                    style={{ width: ((stats.closed / stats.total) * 100).toFixed(1) + '%' }}
                    title={'Closed: ' + stats.closed}
                  >
                    Closed
                  </div>
                )}
              </div>
              <div className="d-flex gap-3 mt-2 flex-wrap">
                <small className="text-muted">
                  <span className="badge bg-warning text-dark me-1">Open</span>
                  {stats.open}
                </small>
                <small className="text-muted">
                  <span className="badge bg-info me-1">Assigned</span>
                  {stats.assigned}
                </small>
                <small className="text-muted">
                  <span className="badge bg-primary me-1">In progress</span>
                  {stats.in_progress}
                </small>
                <small className="text-muted">
                  <span className="badge bg-success me-1">Resolved</span>
                  {stats.resolved}
                </small>
                <small className="text-muted">
                  <span className="badge bg-secondary me-1">Closed</span>
                  {stats.closed}
                </small>
              </div>
            </div>
          ) : (
            <p className="text-muted small mb-0">No ticket data to display yet.</p>
          )}
        </div>
      </div>
    </Layout>
  );
}