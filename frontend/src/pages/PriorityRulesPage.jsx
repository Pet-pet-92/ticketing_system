import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const PriorityRulesPage = () => {
    const { user } = useAuth();
    const { colors } = useTheme();
    const isAdmin = user?.is_superuser || user?.groups?.includes('Admin');

    const [rules, setRules] = useState([]);
    const [categories, setCategories] = useState([]);
    const [types, setTypes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingRule, setEditingRule] = useState(null);
    const [formData, setFormData] = useState({
        category: '',
        type: '',
        keyword: '',
        priority: 'medium',
        order: 0,
        is_active: true,
    });

    const fetchData = async () => {
        setLoading(true);
        try {
            const [rulesRes, categoriesRes, typesRes] = await Promise.all([
                api.get('/priority-rules/'),
                api.get('/categories/'),
                api.get('/types/'),
            ]);
            setRules(rulesRes.data || []);
            setCategories(categoriesRes.data || []);
            setTypes(typesRes.data || []);
        } catch (err) {
            setError('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleAdd = () => {
        setEditingRule(null);
        setFormData({
            category: '',
            type: '',
            keyword: '',
            priority: 'medium',
            order: rules.length + 10,
            is_active: true,
        });
        setShowModal(true);
    };

    const handleEdit = (rule) => {
        setEditingRule(rule);
        setFormData({
            category: rule.category || '',
            type: rule.type || '',
            keyword: rule.keyword || '',
            priority: rule.priority,
            order: rule.order,
            is_active: rule.is_active,
        });
        setShowModal(true);
    };

    const handleDelete = async (rule) => {
        if (window.confirm(`Are you sure you want to delete this priority rule?`)) {
            try {
                await api.delete(`/priority-rules/${rule.id}/`);
                fetchData();
            } catch (err) {
                setError('Failed to delete rule');
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                category: formData.category || null,
                type: formData.type || null,
                keyword: formData.keyword || '',
                priority: formData.priority,
                order: parseInt(formData.order),
                is_active: formData.is_active,
            };

            if (editingRule) {
                await api.put(`/priority-rules/${editingRule.id}/`, payload);
            } else {
                await api.post('/priority-rules/', payload);
            }
            setShowModal(false);
            fetchData();
        } catch (err) {
            setError('Failed to save rule');
        }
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
                <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: colors.text }}>Priority Rules</h1>
                
                {isAdmin && (
                    <button
                        onClick={handleAdd}
                        style={{
                            padding: '10px 20px',
                            background: '#2563eb',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '14px',
                            fontWeight: '500',
                        }}
                    >
                        + Add Rule
                    </button>
                )}
            </div>

            {error && (
                <div style={{
                    background: '#fee2e2',
                    border: '1px solid #fecaca',
                    color: '#dc2626',
                    padding: '12px',
                    borderRadius: '4px',
                    marginBottom: '16px',
                }}>
                    {error}
                </div>
            )}

            <div style={{ background: colors.card, borderRadius: '8px', border: `1px solid ${colors.border}`, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead style={{ background: colors.bg }}>
                            <tr>
                                {/* ID column removed */}
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Category</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Type</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Keyword</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Priority</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Order</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Status</th>
                                <th style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rules.length === 0 ? (
                                <tr>
                                    <td colSpan="7" style={{ padding: '24px', textAlign: 'center', color: colors.textMuted }}>
                                        No priority rules found
                                    </td>
                                </tr>
                            ) : (
                                rules.map((rule) => (
                                    <tr key={rule.id} style={{ borderTop: `1px solid ${colors.border}` }}>
                                        {/* FIX: Use category_name and type_name from serializer */}
                                        <td style={{ padding: '12px 16px', fontSize: '14px', color: colors.text }}>
                                            {rule.category_name || 'Any'}
                                        </td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', color: colors.text }}>
                                            {rule.type_name || 'Any'}
                                        </td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', color: colors.text }}>
                                            {rule.keyword || '-'}
                                        </td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', textTransform: 'capitalize', color: colors.text }}>
                                            {rule.priority}
                                        </td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', color: colors.text }}>
                                            {rule.order}
                                        </td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px' }}>
                                            <span style={{
                                                padding: '4px 8px',
                                                borderRadius: '9999px',
                                                fontSize: '12px',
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
                                                        style={{
                                                            background: 'none',
                                                            border: 'none',
                                                            color: '#2563eb',
                                                            cursor: 'pointer',
                                                            marginRight: '12px',
                                                        }}
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(rule)}
                                                        style={{
                                                            background: 'none',
                                                            border: 'none',
                                                            color: '#dc2626',
                                                            cursor: 'pointer',
                                                        }}
                                                    >
                                                        Delete
                                                    </button>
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

            {/* Modal */}
            {showModal && isAdmin && (
                <div
                    style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0,0,0,0.5)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                    }}
                    onClick={() => setShowModal(false)}
                >
                    <div
                        style={{
                            background: colors.card,
                            borderRadius: '8px',
                            padding: '24px',
                            maxWidth: '500px',
                            width: '90%',
                            maxHeight: '90vh',
                            overflow: 'auto',
                            border: `1px solid ${colors.border}`,
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 style={{ fontSize: '20px', fontWeight: 'bold', marginBottom: '16px', color: colors.text }}>
                            {editingRule ? 'Edit Priority Rule' : 'Add Priority Rule'}
                        </h2>
                        <form onSubmit={handleSubmit}>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>
                                    Category <span style={{ color: colors.textMuted, fontSize: '12px' }}>(Optional)</span>
                                </label>
                                <select
                                    value={formData.category}
                                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                                    style={{
                                        width: '100%',
                                        padding: '8px 12px',
                                        border: `1px solid ${colors.border}`,
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        outline: 'none',
                                        background: colors.bg,
                                        color: colors.text,
                                    }}
                                >
                                    <option value="">Any Category</option>
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>
                                    Type <span style={{ color: colors.textMuted, fontSize: '12px' }}>(Optional)</span>
                                </label>
                                <select
                                    value={formData.type}
                                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                    style={{
                                        width: '100%',
                                        padding: '8px 12px',
                                        border: `1px solid ${colors.border}`,
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        outline: 'none',
                                        background: colors.bg,
                                        color: colors.text,
                                    }}
                                >
                                    <option value="">Any Type</option>
                                    {types.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>
                                    Keyword <span style={{ color: colors.textMuted, fontSize: '12px' }}>(Optional)</span>
                                </label>
                                <input
                                    type="text"
                                    value={formData.keyword}
                                    onChange={(e) => setFormData({ ...formData, keyword: e.target.value })}
                                    placeholder="e.g., breach, down, crash"
                                    style={{
                                        width: '100%',
                                        padding: '8px 12px',
                                        border: `1px solid ${colors.border}`,
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        outline: 'none',
                                        background: colors.bg,
                                        color: colors.text,
                                    }}
                                />
                            </div>

                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>
                                    Priority
                                </label>
                                <select
                                    value={formData.priority}
                                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                                    style={{
                                        width: '100%',
                                        padding: '8px 12px',
                                        border: `1px solid ${colors.border}`,
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        outline: 'none',
                                        background: colors.bg,
                                        color: colors.text,
                                    }}
                                >
                                    <option value="low">Low</option>
                                    <option value="medium">Medium</option>
                                    <option value="high">High</option>
                                    <option value="critical">Critical</option>
                                </select>
                            </div>

                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', color: colors.text }}>
                                    Order
                                </label>
                                <input
                                    type="number"
                                    value={formData.order}
                                    onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
                                    style={{
                                        width: '100%',
                                        padding: '8px 12px',
                                        border: `1px solid ${colors.border}`,
                                        borderRadius: '4px',
                                        fontSize: '14px',
                                        outline: 'none',
                                        background: colors.bg,
                                        color: colors.text,
                                    }}
                                />
                                <div style={{ fontSize: '12px', color: colors.textMuted, marginTop: '4px' }}>
                                    Lower numbers are checked first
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
                                        padding: '8px 16px',
                                        background: 'none',
                                        border: `1px solid ${colors.border}`,
                                        borderRadius: '4px',
                                        cursor: 'pointer',
                                        color: colors.text,
                                    }}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    style={{
                                        padding: '8px 16px',
                                        background: '#2563eb',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '4px',
                                        cursor: 'pointer',
                                    }}
                                >
                                    {editingRule ? 'Update' : 'Create'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PriorityRulesPage;