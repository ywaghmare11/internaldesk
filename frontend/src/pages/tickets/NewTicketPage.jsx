import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import axiosInstance from '../../api/axiosInstance';

export default function NewTicketPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'medium',
    category: 'other',
    department: '',
  });
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    axiosInstance.get('/auth/departments/')
      .then(res => setDepartments(res.data.results || res.data))
      .catch(() => {});
  }, []);

  const handleChange = e =>
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload = { ...form };
      if (!payload.department) delete payload.department;
      const res = await axiosInstance.post('/tickets/', payload);
      navigate('/tickets/' + res.data.id);
    } catch (err) {
      const data = err.response?.data;
      setError(data?.detail || JSON.stringify(data) || 'Failed to create ticket.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="row justify-content-center">
        <div className="col-md-7">
          <div className="card">
            <div className="card-header">
              <h5 className="mb-0">Raise New Ticket</h5>
            </div>
            <div className="card-body">
              {error && <div className="alert alert-danger small">{error}</div>}
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Title *</label>
                  <input type="text" name="title" className="form-control"
                    value={form.title} onChange={handleChange}
                    placeholder="Brief description of the issue" required />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Description *</label>
                  <textarea name="description" className="form-control" rows={4}
                    value={form.description} onChange={handleChange}
                    placeholder="Explain the issue in detail..." required />
                </div>
                <div className="row g-3 mb-3">
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Category</label>
                    <select name="category" className="form-select"
                      value={form.category} onChange={handleChange}>
                      <option value="hardware">Hardware</option>
                      <option value="software">Software</option>
                      <option value="network">Network</option>
                      <option value="access">Access / Permissions</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Priority</label>
                    <select name="priority" className="form-select"
                      value={form.priority} onChange={handleChange}>
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Department</label>
                    <select name="department" className="form-select"
                      value={form.department} onChange={handleChange}>
                      <option value="">Auto-detect</option>
                      {departments.map(d => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="d-flex gap-2">
                  <button type="submit" className="btn btn-dark" disabled={loading}>
                    {loading ? 'Submitting...' : 'Submit Ticket'}
                  </button>
                  <button type="button" className="btn btn-outline-secondary"
                    onClick={() => navigate('/tickets')}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}