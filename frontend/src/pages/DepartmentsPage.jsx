import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const DepartmentsPage = () => {
    const { user } = useAuth();
    const { colors } = useTheme();
    const isAdmin = user?.is_superuser || user?.groups?.includes('Admin');

    const [departments, setDepartments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingDept, setEditingDept] = useState(null);
    const [formData, setFormData] = useState({
        name: '', description: '', is_active: true,
    });

    const fetchDepartments = async () => {
        setLoading(true);
        try {
            const response = await api.get('/departments/');
            setDepartments(response.data || []);
        } catch (err) {
            setError('Failed to load departments');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchDepartments(); }, []);

    const handleAdd = () => {
        setEditingDept(null);
        setFormData({ name: '', description: '', is_active: true });
        setShowModal(true);
    };

    const handleEdit = (dept) => {
        setEditingDept(dept);
        setFormData({
            name: dept.name,
            description: dept.description || '',
            is_active: dept.is_active,
        });
        setShowModal(true);
    };

    const handleDelete = async (dept) => {
        if (window.confirm(`Are you sure you want to delete "${dept.name}"?`)) {
            try {
                await api.delete(`/departments/${dept.id}/`);
                fetchDepartments();
            } catch (err) {
                setError('Failed to delete department');
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                name: formData.name,
                description: formData.description,
                is_active: formData.is_active,
            };
            if (editingDept) {
                await api.put(`/departments/${editingDept.id}/`, payload);
            } else {
                await api.post('/departments/', payload);
            }
            setShowModal(false);
            fetchDepartments();
        } catch (err) {
            setError('Failed to save department');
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
                <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: colors.text }}>Departments</h1>
                {isAdmin && (
                    <button
                        onClick={handleAdd}
                        style={{
                            padding: '10px 20px', background: '#2563eb',
                            color: 'white', border: 'none', borderRadius: '4px',
                            cursor: 'pointer', fontSize: '14px', fontWeight: '500',
                        }}
                    >+ Add Department</button>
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
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Description</th>
                                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Status</th>
                                <th style={{ padding: '12px 16px', textAlign: 'right', fontSize: '12px', fontWeight: '500', color: colors.textMuted }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {departments.length === 0 ? (
                                <tr>
                                    {/* colSpan 5 -> 4 */}
                                    <td colSpan="4" style={{ padding: '24px', textAlign: 'center', color: colors.textMuted }}>
                                        No departments found
                                    </td>
                                </tr>
                            ) : (
                                departments.map((dept) => (
                                    <tr key={dept.id} style={{ borderTop: `1px solid ${colors.border}` }}>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', color: colors.text }}>{dept.name}</td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px', color: colors.text }}>{dept.description || '-'}</td>
                                        <td style={{ padding: '12px 16px', fontSize: '14px' }}>
                                            <span style={{
                                                padding: '4px 8px', borderRadius: '9999px', fontSize: '12px',
                                                background: dept.is_active ? '#d1fae5' : '#f3f4f6',
                                                color: dept.is_active ? '#065f46' : '#4b5563',
                                            }}>
                                                {dept.is_active ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td style={{ padding: '12px 16px', textAlign: 'right', fontSize: '14px' }}>
                                            {isAdmin ? (
                                                <>
                                                    <button
                                                        onClick={() => handleEdit(dept)}
                                                        style={{ background: 'none', border: 'none', color: '#2563eb', cursor: 'pointer', marginRight: '12px' }}
                                                    >Edit</button>
                                                    <button
                                                        onClick={() => handleDelete(dept)}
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
                            {editingDept ? 'Edit Department' : 'Add Department'}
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
                                />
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
                                >{editingDept ? 'Update' : 'Create'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DepartmentsPage;