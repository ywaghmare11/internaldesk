import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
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

// Valid transitions — mirrors backend logic exactly
const NEXT_STATUSES = {
  open:        ['assigned'],
  assigned:    ['in_progress', 'open'],
  in_progress: ['resolved', 'assigned'],
  resolved:    ['closed', 'in_progress'],
  closed:      [],
};

export default function TicketDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const commentEndRef = useRef(null);

  const [ticket, setTicket]         = useState(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');

  // IT staff list for assignment dropdown
  const [itStaff, setItStaff]       = useState([]);

  // Status update
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Assignment
  const [assigneeId, setAssigneeId]   = useState('');
  const [assigning, setAssigning]     = useState(false);
  const [assignError, setAssignError] = useState('');

  // Comments
  const [commentBody, setCommentBody]     = useState('');
  const [isInternal, setIsInternal]       = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError]   = useState('');

  const canManage = user?.role === 'admin' ||
    user?.role === 'manager' ||
    user?.role === 'it_staff';

  // ── fetch ticket ─────────────────────────────────────────────────
  const fetchTicket = async () => {
    try {
      const res = await axiosInstance.get(`/tickets/${id}/`);
      setTicket(res.data);
      setAssigneeId(res.data.assigned_to || '');
    } catch (err) {
      if (err.response?.status === 404) {
        setError('Ticket not found.');
      } else if (err.response?.status === 403) {
        setError('You do not have permission to view this ticket.');
      } else {
        setError('Failed to load ticket.');
      }
    } finally {
      setLoading(false);
    }
  };

  // ── fetch IT staff for assignment ────────────────────────────────
  const fetchItStaff = async () => {
    try {
      const res = await axiosInstance.get('/auth/users/', {
        params: { role: 'it_staff', is_active: 'true' }
      });
      setItStaff(res.data.results || res.data);
    } catch { /* silently fail */ }
  };

  useEffect(() => {
    fetchTicket();
    if (canManage) fetchItStaff();
  }, [id]);

  // Scroll to bottom of comments when new one is added
  useEffect(() => {
    if (commentEndRef.current) {
      commentEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [ticket?.comments?.length]);

  // ── update status ─────────────────────────────────────────────────
  const handleStatusChange = async (newStatus) => {
    if (!window.confirm(
      `Change status to "${newStatus.replace('_', ' ')}"?`
    )) return;

    setUpdatingStatus(true);
    try {
      await axiosInstance.patch(`/tickets/${id}/`, { status: newStatus });
      await fetchTicket();
    } catch (err) {
      alert(
        err.response?.data?.status?.[0] ||
        err.response?.data?.detail ||
        'Failed to update status.'
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  // ── assign ticket ─────────────────────────────────────────────────
  const handleAssign = async () => {
    if (!assigneeId) {
      setAssignError('Please select an IT staff member.');
      return;
    }
    setAssigning(true);
    setAssignError('');
    try {
      await axiosInstance.post(`/tickets/${id}/assign/`, {
        assigned_to: assigneeId,
      });
      await fetchTicket();
    } catch (err) {
      setAssignError(
        err.response?.data?.detail || 'Failed to assign ticket.'
      );
    } finally {
      setAssigning(false);
    }
  };

  // ── close ticket ──────────────────────────────────────────────────
  const handleClose = async () => {
    if (!window.confirm('Close this ticket? This marks it as done.')) return;
    try {
      await axiosInstance.post(`/tickets/${id}/close/`);
      await fetchTicket();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to close ticket.');
    }
  };

  // ── add comment ───────────────────────────────────────────────────
  const handleCommentSubmit = async e => {
    e.preventDefault();
    if (!commentBody.trim()) return;

    setSubmittingComment(true);
    setCommentError('');
    try {
      await axiosInstance.post(`/tickets/${id}/comments/`, {
        body: commentBody.trim(),
        is_internal: isInternal,
        ticket: id,
      });
      setCommentBody('');
      setIsInternal(false);
      await fetchTicket();
    } catch (err) {
      setCommentError(
        err.response?.data?.detail ||
        err.response?.data?.body?.[0] ||
        'Failed to post comment.'
      );
    } finally {
      setSubmittingComment(false);
    }
  };

  // ── delete comment ────────────────────────────────────────────────
  const handleDeleteComment = async (commentId) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      await axiosInstance.delete(
        `/tickets/${id}/comments/${commentId}/`
      );
      await fetchTicket();
    } catch {
      alert('Failed to delete comment.');
    }
  };

  // ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <Layout>
        <div className="text-center py-5 text-muted">
          Loading ticket...
        </div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <div className="alert alert-danger">{error}</div>
        <Link to="/tickets" className="btn btn-outline-secondary btn-sm">
          Back to tickets
        </Link>
      </Layout>
    );
  }

  const allowedNextStatuses = NEXT_STATUSES[ticket.status] || [];

  return (
    <Layout>
      {/* Breadcrumb */}
      <div className="mb-3">
        <Link to="/tickets" className="text-muted small text-decoration-none">
          ← Tickets
        </Link>
        <span className="text-muted small mx-2">/</span>
        <span className="small">{ticket.ticket_id}</span>
      </div>

      <div className="row g-3">
        {/* ── LEFT: Ticket info + comments ── */}
        <div className="col-md-8">

          {/* Ticket header */}
          <div className="card mb-3">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-start mb-2">
                <span className="text-muted small">{ticket.ticket_id}</span>
                <div className="d-flex gap-2">
                  <span className={
                    'badge bg-' + (PRIORITY_BADGE[ticket.priority] || 'secondary')
                  }>
                    {ticket.priority}
                  </span>
                  <span className={
                    'badge bg-' + (STATUS_BADGE[ticket.status] || 'secondary')
                  }>
                    {ticket.status.replace('_', ' ')}
                  </span>
                </div>
              </div>

              <h5 className="mb-3">{ticket.title}</h5>

              <p className="text-muted mb-3" style={{ whiteSpace: 'pre-wrap' }}>
                {ticket.description}
              </p>

              <div className="row g-2 text-muted small">
                <div className="col-sm-6">
                  <span className="fw-semibold">Raised by:</span>{' '}
                  {ticket.created_by_name}
                </div>
                <div className="col-sm-6">
                  <span className="fw-semibold">Department:</span>{' '}
                  {ticket.department_name || '—'}
                </div>
                <div className="col-sm-6">
                  <span className="fw-semibold">Category:</span>{' '}
                  <span className="text-capitalize">
                    {ticket.category?.replace('_', ' ')}
                  </span>
                </div>
                <div className="col-sm-6">
                  <span className="fw-semibold">Assigned to:</span>{' '}
                  {ticket.assigned_to_name || '—'}
                </div>
                <div className="col-sm-6">
                  <span className="fw-semibold">Created:</span>{' '}
                  {new Date(ticket.created_at).toLocaleString('en-IN')}
                </div>
                {ticket.resolved_at && (
                  <div className="col-sm-6">
                    <span className="fw-semibold">Resolved:</span>{' '}
                    {new Date(ticket.resolved_at).toLocaleString('en-IN')}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Comment thread */}
          <div className="card mb-3">
            <div className="card-header bg-white py-2">
              <span className="fw-semibold small">
                Comments ({ticket.comments?.length || 0})
              </span>
            </div>
            <div className="card-body">
              {ticket.comments?.length === 0 ? (
                <p className="text-muted small mb-0">
                  No comments yet. Be the first to reply.
                </p>
              ) : (
                ticket.comments.map(comment => (
                  <div
                    key={comment.id}
                    className={
                      'p-3 rounded mb-2 ' +
                      (comment.is_internal
                        ? 'border border-warning bg-warning bg-opacity-10'
                        : 'border')
                    }
                  >
                    <div className="d-flex justify-content-between align-items-start mb-1">
                      <div>
                        <span className="fw-semibold small">
                          {comment.author_detail?.full_name}
                        </span>
                        <span className="text-muted small ms-2">
                          {comment.author_detail?.role?.replace('_', ' ')}
                        </span>
                        {comment.is_internal && (
                          <span className="badge bg-warning text-dark ms-2"
                            style={{ fontSize: '10px' }}>
                            Internal note
                          </span>
                        )}
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="text-muted"
                          style={{ fontSize: '11px' }}>
                          {new Date(comment.created_at).toLocaleString('en-IN')}
                        </span>
                        {/* Delete — author or admin only */}
                        {(comment.author === user?.id ||
                          user?.role === 'admin') && (
                          <button
                            className="btn btn-link btn-sm text-danger p-0"
                            style={{ fontSize: '11px' }}
                            onClick={() => handleDeleteComment(comment.id)}
                            title="Delete comment"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mb-0 small"
                      style={{ whiteSpace: 'pre-wrap' }}>
                      {comment.body}
                    </p>
                  </div>
                ))
              )}
              <div ref={commentEndRef} />
            </div>
          </div>

          {/* Add comment */}
          {ticket.status !== 'closed' && (
            <div className="card">
              <div className="card-header bg-white py-2">
                <span className="fw-semibold small">Add comment</span>
              </div>
              <div className="card-body">
                {commentError && (
                  <div className="alert alert-danger py-2 small mb-2">
                    {commentError}
                  </div>
                )}
                <form onSubmit={handleCommentSubmit}>
                  <textarea
                    className="form-control form-control-sm mb-2"
                    rows={3}
                    placeholder={
                      canManage
                        ? 'Write a reply or internal note...'
                        : 'Write a reply...'
                    }
                    value={commentBody}
                    onChange={e => setCommentBody(e.target.value)}
                    required
                  />
                  <div className="d-flex justify-content-between align-items-center">
                    {/* Internal note toggle — IT staff and above only */}
                    {canManage && (
                      <div className="form-check mb-0">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id="internalCheck"
                          checked={isInternal}
                          onChange={e => setIsInternal(e.target.checked)}
                        />
                        <label
                          className="form-check-label small text-muted"
                          htmlFor="internalCheck">
                          Internal note (not visible to employee)
                        </label>
                      </div>
                    )}
                    <button
                      type="submit"
                      className="btn btn-dark btn-sm ms-auto"
                      disabled={submittingComment || !commentBody.trim()}
                    >
                      {submittingComment ? 'Posting...' : 'Post comment'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* ── RIGHT: Actions panel (IT staff + managers) ── */}
        <div className="col-md-4">

          {/* Status actions */}
          {canManage && allowedNextStatuses.length > 0 && (
            <div className="card mb-3">
              <div className="card-header bg-white py-2">
                <span className="fw-semibold small">Update status</span>
              </div>
              <div className="card-body">
                <p className="text-muted small mb-2">
                  Current:{' '}
                  <span className={
                    'badge bg-' + (STATUS_BADGE[ticket.status] || 'secondary')
                  }>
                    {ticket.status.replace('_', ' ')}
                  </span>
                </p>
                <div className="d-grid gap-1">
                  {allowedNextStatuses.map(s => (
                    <button
                      key={s}
                      className="btn btn-outline-secondary btn-sm text-start"
                      onClick={() => handleStatusChange(s)}
                      disabled={updatingStatus}
                    >
                      → Mark as{' '}
                      <span className="text-capitalize">
                        {s.replace('_', ' ')}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Assign ticket */}
          {canManage && ticket.status !== 'closed' && (
            <div className="card mb-3">
              <div className="card-header bg-white py-2">
                <span className="fw-semibold small">Assign to IT staff</span>
              </div>
              <div className="card-body">
                {assignError && (
                  <div className="alert alert-danger py-1 small mb-2">
                    {assignError}
                  </div>
                )}
                <select
                  className="form-select form-select-sm mb-2"
                  value={assigneeId}
                  onChange={e => setAssigneeId(e.target.value)}
                >
                  <option value="">— Select IT staff —</option>
                  {itStaff.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
                <button
                  className="btn btn-dark btn-sm w-100"
                  onClick={handleAssign}
                  disabled={assigning || !assigneeId}
                >
                  {assigning ? 'Assigning...' : 'Assign ticket'}
                </button>
              </div>
            </div>
          )}

          {/* Close ticket */}
          {canManage && ticket.status !== 'closed' && (
            <div className="card mb-3">
              <div className="card-header bg-white py-2">
                <span className="fw-semibold small">Close ticket</span>
              </div>
              <div className="card-body">
                <p className="text-muted small mb-2">
                  Mark this ticket as fully done.
                </p>
                <button
                  className="btn btn-outline-dark btn-sm w-100"
                  onClick={handleClose}
                >
                  Close ticket
                </button>
              </div>
            </div>
          )}

          {/* Ticket closed notice */}
          {ticket.status === 'closed' && (
            <div className="card border-secondary mb-3">
              <div className="card-body text-center py-4">
                <div className="text-success mb-1">✓</div>
                <div className="fw-semibold small">Ticket closed</div>
                {ticket.resolved_at && (
                  <div className="text-muted" style={{ fontSize: '11px' }}>
                    {new Date(ticket.resolved_at).toLocaleDateString('en-IN')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Ticket timeline */}
          <div className="card">
            <div className="card-header bg-white py-2">
              <span className="fw-semibold small">Timeline</span>
            </div>
            <div className="card-body py-2">
              <div className="d-flex align-items-start mb-2">
                <div
                  className="rounded-circle bg-dark me-2 mt-1 flex-shrink-0"
                  style={{ width: 8, height: 8 }}
                />
                <div>
                  <div className="small fw-semibold">Ticket created</div>
                  <div className="text-muted" style={{ fontSize: '11px' }}>
                    {new Date(ticket.created_at).toLocaleString('en-IN')}
                  </div>
                  <div className="text-muted" style={{ fontSize: '11px' }}>
                    by {ticket.created_by_name}
                  </div>
                </div>
              </div>

              {ticket.assigned_at && (
                <div className="d-flex align-items-start mb-2">
                  <div
                    className="rounded-circle bg-primary me-2 mt-1 flex-shrink-0"
                    style={{ width: 8, height: 8 }}
                  />
                  <div>
                    <div className="small fw-semibold">Assigned</div>
                    <div className="text-muted" style={{ fontSize: '11px' }}>
                      {new Date(ticket.assigned_at).toLocaleString('en-IN')}
                    </div>
                    <div className="text-muted" style={{ fontSize: '11px' }}>
                      to {ticket.assigned_to_name}
                    </div>
                  </div>
                </div>
              )}

              {ticket.resolved_at && (
                <div className="d-flex align-items-start">
                  <div
                    className="rounded-circle bg-success me-2 mt-1 flex-shrink-0"
                    style={{ width: 8, height: 8 }}
                  />
                  <div>
                    <div className="small fw-semibold">Resolved</div>
                    <div className="text-muted" style={{ fontSize: '11px' }}>
                      {new Date(ticket.resolved_at).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}