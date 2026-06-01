import { useState, useEffect, useCallback } from 'react';
import Layout from '../../components/Layout';
import axiosInstance from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';

const ROLE_BADGE = {
  admin: 'danger',
  manager: 'warning',
  it_staff: 'primary',
  employee: 'secondary',
};

const EMPTY_FORM = {
  email: '',
  full_name: '',
  role: 'employee',
  department: '',
  phone: '',
  password: '',
};

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();

  // List state
  const [users, setUsers]           = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage]             = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Filter state
  const [search, setSearch]     = useState('');
  const [roleFilter, setRoleFilter]   = useState('');
  const [deptFilter, setDeptFilter]   = useState('');
  const [activeFilter, setActiveFilter] = useState('');

  // Modal state
  const [showModal, setShowModal]   = useState(false);
  const [editingUser, setEditingUser] = useState(null); // null = create mode
  const [form, setForm]             = useState(EMPTY_FORM);
  const [formError, setFormError]   = useState('');
  const [saving, setSaving]         = useState(false);

  // Deactivate confirm
  const [deactivatingId, setDeactivatingId] = useState(null);

  // ── fetch departments once ──────────────────────────────────────
  useEffect(() => {
    axiosInstance.get('/auth/departments/')
      .then(res => setDepartments(res.data.results || res.data))
      .catch(() => {});
  }, []);

  // ── fetch users ─────────────────────────────────────────────────
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page };
      if (search)       params.search     = search;
      if (roleFilter)   params.role       = roleFilter;
      if (deptFilter)   params.department = deptFilter;
      if (activeFilter !== '') params.is_active = activeFilter;

      const res = await axiosInstance.get('/auth/users/', { params });
      setUsers(res.data.results || res.data);
      setTotalCount(res.data.count || 0);
      setTotalPages(Math.ceil((res.data.count || 0) / 20));
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, deptFilter, activeFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // ── modal helpers ────────────────────────────────────────────────
  const openCreate = () => {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (u) => {
    setEditingUser(u);
    setForm({
      full_name:  u.full_name,
      role:       u.role,
      department: u.department || '',
      phone:      u.phone || '',
      password:   '',           // never pre-fill password
      email:      u.email,      // display only in edit mode
    });
    setFormError('');
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setFormError('');
  };

  // ── form change ──────────────────────────────────────────────────
  const handleChange = e => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  // ── save (create or update) ──────────────────────────────────────
  const handleSave = async e => {
    e.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      if (editingUser) {
        // Update — only send allowed fields
        const payload = {
          full_name:  form.full_name,
          role:       form.role,
          department: form.department || null,
          phone:      form.phone,
        };
        await axiosInstance.patch(
          `/auth/users/${editingUser.id}/`,
          payload
        );
      } else {
        // Create — send all fields including password
        const payload = { ...form };
        if (!payload.department) delete payload.department;
        await axiosInstance.post('/auth/users/', payload);
      }
      closeModal();
      fetchUsers();
    } catch (err) {
      const data = err.response?.data;
      if (typeof data === 'object') {
        // Show first validation error from Django
        const firstKey = Object.keys(data)[0];
        const msg = Array.isArray(data[firstKey])
          ? data[firstKey][0]
          : data[firstKey];
        setFormError(`${firstKey}: ${msg}`);
      } else {
        setFormError('Failed to save. Please check the form.');
      }
    } finally {
      setSaving(false);
    }
  };

  // ── deactivate ───────────────────────────────────────────────────
  const handleDeactivate = async (userId) => {
    if (!window.confirm('Deactivate this user? They will lose access immediately.')) return;
    setDeactivatingId(userId);
    try {
      await axiosInstance.delete(`/auth/users/${userId}/`);
      fetchUsers();
    } catch {
      alert('Failed to deactivate user.');
    } finally {
      setDeactivatingId(null);
    }
  };

  // ── reactivate ───────────────────────────────────────────────────
  const handleReactivate = async (userId) => {
    try {
      await axiosInstance.patch(`/auth/users/${userId}/`, { is_active: true });
      fetchUsers();
    } catch {
      alert('Failed to reactivate user.');
    }
  };

  // ── search submit ────────────────────────────────────────────────
  const handleSearchSubmit = e => {
    e.preventDefault();
    setPage(1);
    fetchUsers();
  };

  const handleClear = () => {
    setSearch('');
    setRoleFilter('');
    setDeptFilter('');
    setActiveFilter('');
    setPage(1);
  };

  return (
    <Layout>
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-0">User management</h4>
          <small className="text-muted">{totalCount} total users</small>
        </div>
        {currentUser?.role === 'admin' && (
          <button className="btn btn-dark btn-sm" onClick={openCreate}>
            + Add user
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card mb-3">
        <div className="card-body py-2">
          <form onSubmit={handleSearchSubmit}>
            <div className="row g-2 align-items-end">
              <div className="col-md-3">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Search name or email..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
              <div className="col-md-2">
                <select className="form-select form-select-sm"
                  value={roleFilter}
                  onChange={e => { setRoleFilter(e.target.value); setPage(1); }}>
                  <option value="">All roles</option>
                  <option value="admin">Admin</option>
                  <option value="manager">Manager</option>
                  <option value="it_staff">IT Staff</option>
                  <option value="employee">Employee</option>
                </select>
              </div>
              <div className="col-md-2">
                <select className="form-select form-select-sm"
                  value={deptFilter}
                  onChange={e => { setDeptFilter(e.target.value); setPage(1); }}>
                  <option value="">All departments</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-2">
                <select className="form-select form-select-sm"
                  value={activeFilter}
                  onChange={e => { setActiveFilter(e.target.value); setPage(1); }}>
                  <option value="">All status</option>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>
              <div className="col-md-1">
                <button type="submit" className="btn btn-outline-secondary btn-sm w-100">
                  Search
                </button>
              </div>
              <div className="col-md-1">
                <button type="button"
                  className="btn btn-outline-danger btn-sm w-100"
                  onClick={handleClear}>
                  Clear
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* User table */}
      <div className="card">
        <div className="table-responsive">
          <table className="table table-hover table-sm mb-0">
            <thead className="table-light">
              <tr>
                <th className="small">Name</th>
                <th className="small">Email</th>
                <th className="small">Role</th>
                <th className="small">Department</th>
                <th className="small">Phone</th>
                <th className="small">Status</th>
                <th className="small">Joined</th>
                <th className="small">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" className="text-center text-muted py-4 small">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="8" className="text-center text-muted py-4 small">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map(u => (
                  <tr key={u.id}
                    className={!u.is_active ? 'table-secondary opacity-75' : ''}>
                    <td className="small fw-semibold">{u.full_name}</td>
                    <td className="small text-muted">{u.email}</td>
                    <td>
                      <span className={
                        'badge bg-' + (ROLE_BADGE[u.role] || 'secondary')
                      }>
                        {u.role.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="small text-muted">
                      {u.department_name || '—'}
                    </td>
                    <td className="small text-muted">
                      {u.phone || '—'}
                    </td>
                    <td>
                      {u.is_active
                        ? <span className="badge bg-success">Active</span>
                        : <span className="badge bg-secondary">Inactive</span>
                      }
                    </td>
                    <td className="small text-muted">
                      {new Date(u.date_joined).toLocaleDateString('en-IN')}
                    </td>
                    <td>
                      <div className="d-flex gap-1">
                        <button
                          className="btn btn-outline-secondary btn-sm"
                          onClick={() => openEdit(u)}
                          title="Edit user"
                        >
                          Edit
                        </button>
                        {/* Don't let admin deactivate themselves */}
                        {u.id !== currentUser?.id && (
                          u.is_active ? (
                            <button
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => handleDeactivate(u.id)}
                              disabled={deactivatingId === u.id}
                              title="Deactivate user"
                            >
                              {deactivatingId === u.id ? '...' : 'Deactivate'}
                            </button>
                          ) : (
                            <button
                              className="btn btn-outline-success btn-sm"
                              onClick={() => handleReactivate(u.id)}
                              title="Reactivate user"
                            >
                              Reactivate
                            </button>
                          )
                        )}
                      </div>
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
            Page {page} of {totalPages}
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

      {/* ── Create / Edit Modal ─────────────────────────────────── */}
      {showModal && (
        <div
          className="modal show d-block"
          style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
          onClick={e => { if (e.target === e.currentTarget) closeModal(); }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  {editingUser ? 'Edit user' : 'Add new user'}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={closeModal}
                />
              </div>

              <form onSubmit={handleSave}>
                <div className="modal-body">
                  {formError && (
                    <div className="alert alert-danger py-2 small">
                      {formError}
                    </div>
                  )}

                  {/* Email — only for create */}
                  {!editingUser ? (
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">
                        Email *
                      </label>
                      <input
                        type="email"
                        name="email"
                        className="form-control form-control-sm"
                        value={form.email}
                        onChange={handleChange}
                        required
                        autoFocus
                      />
                    </div>
                  ) : (
                    <div className="mb-3">
                      <label className="form-label small fw-semibold">
                        Email
                      </label>
                      <input
                        type="email"
                        className="form-control form-control-sm"
                        value={form.email}
                        disabled
                      />
                      <div className="form-text">
                        Email cannot be changed.
                      </div>
                    </div>
                  )}

                  {/* Full name */}
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">
                      Full name *
                    </label>
                    <input
                      type="text"
                      name="full_name"
                      className="form-control form-control-sm"
                      value={form.full_name}
                      onChange={handleChange}
                      required
                    />
                  </div>

                  {/* Role + Department side by side */}
                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">
                        Role *
                      </label>
                      <select
                        name="role"
                        className="form-select form-select-sm"
                        value={form.role}
                        onChange={handleChange}
                        required
                      >
                        <option value="employee">Employee</option>
                        <option value="it_staff">IT Staff</option>
                        <option value="manager">Manager</option>
                        {currentUser?.role === 'admin' && (
                          <option value="admin">Admin</option>
                        )}
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">
                        Department
                      </label>
                      <select
                        name="department"
                        className="form-select form-select-sm"
                        value={form.department}
                        onChange={handleChange}
                      >
                        <option value="">— None —</option>
                        {departments.map(d => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Phone */}
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">
                      Phone
                    </label>
                    <input
                      type="text"
                      name="phone"
                      className="form-control form-control-sm"
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                    />
                  </div>

                  {/* Password — only for create */}
                  {!editingUser && (
                    <div className="mb-1">
                      <label className="form-label small fw-semibold">
                        Password *
                      </label>
                      <input
                        type="password"
                        name="password"
                        className="form-control form-control-sm"
                        value={form.password}
                        onChange={handleChange}
                        required
                        minLength={8}
                        placeholder="Minimum 8 characters"
                      />
                    </div>
                  )}
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={closeModal}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-dark btn-sm"
                    disabled={saving}
                  >
                    {saving
                      ? 'Saving...'
                      : editingUser ? 'Save changes' : 'Create user'
                    }
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}