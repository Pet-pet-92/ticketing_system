import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const SLARulesPage = () => {
    const { user } = useAuth();
    const { colors } = useTheme();
    const isAdmin = user?.is_superuser || user?.groups?.includes('Admin');

    const [rules, setRules] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingRule, setEditingRule] = useState(null);
    const [formData, setFormData] = useState({
        name: '', description: '', priority: 'medium',
        response_time_minutes: 240, resolution_time_minutes: 1440,
        is_active: true,
    });

    const fetchRules = async () => {
        setLoading(true);
        try {
            const response = await api.get('/sla-rules/');
            setRules(response.data || []);
        } catch (err) {
            setError('Failed to load SLA rules');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchRules(); }, []);

    const handleAdd = () => {
        setEditingRule(null);
        setFormData({
            name: '', description: '', priority: 'medium',
            response_time_minutes: 240, resolution_time_minutes: 1440,
            is_active: true,
        });
        setShowModal(true);
    };

    const handleEdit = (rule) => {
        setEditingRule(rule);
        setFormData({
            name: rule.name,
            description: rule.description || '',
            priority: rule.priority,
            response_time_minutes: rule.response_time_minutes,
            resolution_time_minutes: rule.resolution_time_minutes,
            is_active: rule.is_active,
        });
        setShowModal(true);
    };

    const handleDelete = async (rule) => {
        if (window.confirm(`Are you sure you want to delete "${rule.name}"?`)) {
            try {
                await api.delete(`/sla-rules/${rule.id}/`);
                fetchRules();
            } catch (err) {
                setError('Failed to delete SLA rule');
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                name: formData.name,
                description: formData.description,
                priority: formData.priority,
                response_time_minutes: parseInt(formData.response_time_minutes),
                resolution_time_minutes: parseInt(formData.resolution_time_minutes),
                is_active: formData.is_active,
            };
            if (editingRule) {
                await api.put(`/sla-rules/${editingRule.id}/`, payload);
            } else {
                await api.post('/sla-rules/', payload);
            }
            setShowModal(false);
            fetchRules();
        } catch (err) {
            setError('Failed to save SLA rule');
        }
    };

    const formatMinutes = (minutes) => {
        if (minutes < 60) return `${minutes} min`;
        if (minutes < 1440) {
            const hours = Math.floor(minutes / 60);
            const mins = minutes % 60;
            return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
        }
        const days = Math.floor(minutes / 1440);
        const hours = Math.floor((minutes % 1440) / 60);
        return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', color: colors.text }}>
                <p>Loading...</p>
            </div>
        );
    }

    return (
        <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: colors.text }}>SLA Rules</h1>
                {isAdmin && (
                    <button
                        onClick={handleAdd}
                        style={{
                            padding: '10px 20px', background: '#2563eb',
                            color: 'white', border: 'none', borderRadius: '4px',
                            cursor: 'pointer', fontSize: '14px', fontWeight: '500',
                        }}
                    >+ Add SLA Rule</button>
                )}
            </div>

            {error && (
                <div style={{
                    background: '#fee2e2', border: '1px solid #fecaca',
                    color: '#dc2626', padding: '12px',
                    borderRadius: '4px', marginBottom: '16px',
                }}>{error}</div>
            )}

            <div style={{ background: colors.card, borderRadius: '8px', border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead style={{ background: colors.bg }}>
                            <tr>
                                {/* ✅ ID column removed */}
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Name</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Priority</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Response</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Resolution</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Status</th>
                                <th style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rules.length === 0 ? (
                                <tr>
                                    {/* colSpan 7 -> 6 */}
                                    <td colSpan="6" style={{ padding: '24px', textAlign: 'center', color: colors.textMuted }}>
                                        No SLA rules found
                                    </td>
                                </tr>
                            ) : (
                                rules.map((rule) => (
                                    <tr key={rule.id} style={{ borderTop: `1px solid ${colors.border}` }}>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', color: colors.text }}>{rule.name}</td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', textTransform: 'capitalize', color: colors.text }}>{rule.priority}</td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', color: colors.text }}>{formatMinutes(rule.response_time_minutes)}</td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', color: colors.text }}>{formatMinutes(rule.resolution_time_minutes)}</td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px' }}>
                                            <span style={{
                                                padding: '4px 8px', borderRadius: '9999px', fontSize: '12px',
                                                background: rule.is_active ? '#d1fae5' : '#f3f4f6',
                                                color: rule.is_active ? '#065f46' : '#4b5563',
                                            }}>
                                                {rule.is_active ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '14px' }}>
                                            {isAdmin ? (
                                                <>
                                                    <button
                                                        onClick={() => handleEdit(rule)}
                                                        style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', marginRight: '12px' }}
                                                    >Edit</button>
                                                    <button
                                                        onClick={() => handleDelete(rule)}
                                                        style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer' }}
                                                    >Delete</button>
                                                </>
                                            ) : (
                                                <span style={{ color: colors.textMuted, fontStyle: 'italic' }}>View Only</span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {showModal && isAdmin && (
                <div
                    style={{
                        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        zIndex: 1000,
                    }}
                    onClick={() => setShowModal(false)}
                >
                    <div
                        style={{
                            background: colors.card, borderRadius: '8px', padding: '24px',
                            maxWidth: '500px', width: '90%', maxHeight: '90vh', overflow: 'auto',
                            border: `1px solid ${colors.border}`,
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '16px', color: colors.text }}>
                            {editingRule ? 'Edit SLA Rule' : 'Add SLA Rule'}
                        </h2>
                        <form onSubmit={handleSubmit}>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>Name</label>
                                <input
                                    type="text"
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    required
                                    style={{
                                        width: '100%', padding: '8px 12px',
                                        border: `1px solid ${colors.border}`, borderRadius: '4px',
                                        fontSize: '14px', outline: 'none',
                                        background: colors.bg, color: colors.text,
                                    }}
                                    placeholder="e.g., Emergency SLA"
                                />
                            </div>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>Description</label>
                                <textarea
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    style={{
                                        width: '100%', padding: '8px 12px',
                                        border: `1px solid ${colors.border}`, borderRadius: '4px',
                                        fontSize: '14px', outline: 'none',
                                        resize: 'vertical', minHeight: '60px',
                                        background: colors.bg, color: colors.text,
                                    }}
                                    placeholder="Brief description of this SLA"
                                />
                            </div>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>Priority</label>
                                <select
                                    value={formData.priority}
                                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                                    style={{
                                        width: '100%', padding: '8px 12px',
                                        border: `1px solid ${colors.border}`, borderRadius: '4px',
                                        fontSize: '14px', outline: 'none',
                                        background: colors.bg, color: colors.text,
                                    }}
                                >
                                    <option value="critical">Critical</option>
                                    <option value="high">High</option>
                                    <option value="medium">Medium</option>
                                    <option value="low">Low</option>
                                </select>
                            </div>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>Response Time (minutes)</label>
                                <input
                                    type="number"
                                    value={formData.response_time_minutes}
                                    onChange={(e) => setFormData({ ...formData, response_time_minutes: parseInt(e.target.value) || 0 })}
                                    required
                                    min="1"
                                    style={{
                                        width: '100%', padding: '8px 12px',
                                        border: `1px solid ${colors.border}`, borderRadius: '4px',
                                        fontSize: '14px', outline: 'none',
                                        background: colors.bg, color: colors.text,
                                    }}
                                />
                                <div style={{ fontSize: '12px', color: colors.textMuted, marginTop: '4px' }}>
                                    Maximum minutes to first respond
                                </div>
                            </div>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>Resolution Time (minutes)</label>
                                <input
                                    type="number"
                                    value={formData.resolution_time_minutes}
                                    onChange={(e) => setFormData({ ...formData, resolution_time_minutes: parseInt(e.target.value) || 0 })}
                                    required
                                    min="1"
                                    style={{
                                        width: '100%', padding: '8px 12px',
                                        border: `1px solid ${colors.border}`, borderRadius: '4px',
                                        fontSize: '14px', outline: 'none',
                                        background: colors.bg, color: colors.text,
                                    }}
                                />
                                <div style={{ fontSize: '12px', color: colors.textMuted, marginTop: '4px' }}>
                                    Maximum minutes to resolve
                                </div>
                            </div>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: colors.text }}>
                                    <input
                                        type="checkbox"
                                        checked={formData.is_active}
                                        onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                                    />
                                    Active
                                </label>
                            </div>
                            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    style={{
                                        padding: '8px 16px', background: 'none',
                                        border: `1px solid ${colors.border}`, borderRadius: '4px',
                                        cursor: 'pointer', color: colors.text,
                                    }}
                                >Cancel</button>
                                <button
                                    type="submit"
                                    style={{
                                        padding: '8px 16px', background: '#2563eb',
                                        color: 'white', border: 'none',
                                        borderRadius: '4px', cursor: 'pointer',
                                    }}
                                >{editingRule ? 'Update' : 'Create'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SLARulesPage;