import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../api/axios';
import TicketComments from '../components/tickets/TicketComments';
import TicketReassign from '../components/tickets/TicketReassign';

const TicketDetailPage = () => {
    const { id } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [ticket, setTicket] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [updatingPriority, setUpdatingPriority] = useState(false);

    const isAdmin = user?.is_superuser || user?.groups?.includes('Admin');
    const isAgent = user?.groups?.includes('Support_Agent') || user?.is_staff;

    const fetchTicket = async () => {
        setLoading(true);
        try {
            const response = await api.get(`/tickets/${id}/`);
            setTicket(response.data);
        } catch (err) {
            setError('Failed to load ticket');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchTicket();
    }, [id]);

    const handleStatusChange = async (newStatus) => {
        try {
            await api.post(`/tickets/${id}/update_status/`, { status: newStatus });
            fetchTicket();
        } catch (err) {
            setError('Failed to update status');
        }
    };

    const handlePriorityChange = async (newPriority) => {
        setUpdatingPriority(true);
        try {
            await api.post(`/tickets/${id}/update_priority/`, { priority: newPriority });
            fetchTicket(); // Refresh the ticket data (SLA deadlines will update too)
        } catch (err) {
            setError('Failed to update priority');
        } finally {
            setUpdatingPriority(false);
        }
    };

    // Helper function to render SLA Badges
    const renderSlaBadge = (status) => {
        if (!status || status === 'N/A') return <span style={{ color: '#9ca3af' }}>N/A</span>;

        let bgColor, textColor;
        if (status === 'Met') {
            bgColor = '#dcfce7'; // Light green
            textColor = '#166534'; // Dark green
        } else if (status === 'Breached') {
            bgColor = '#fee2e2'; // Light red
            textColor = '#991b1b'; // Dark red
        } else {
            bgColor = '#fef3c7'; // Light yellow (Active)
            textColor = '#92400e'; // Dark yellow
        }

        return (
            <span style={{
                padding: '4px 10px',
                borderRadius: '9999px',
                fontSize: '11px',
                fontWeight: '600',
                backgroundColor: bgColor,
                color: textColor,
                display: 'inline-block',
                textAlign: 'center',
                minWidth: '60px'
            }}>
                {status}
            </span>
        );
    };

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <p>Loading ticket...</p>
            </div>
        );
    }

    if (error || !ticket) {
        return (
            <div style={{ padding: '24px', textAlign: 'center' }}>
                <p style={{ color: '#dc2626' }}>{error || 'Ticket not found'}</p>
                <button
                    onClick={() => navigate('/dashboard')}
                    style={{
                        padding: '8px 16px',
                        background: '#2563eb',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        marginTop: '16px',
                    }}
                >
                    Back to Dashboard
                </button>
            </div>
        );
    }

    return (
        <div style={{ padding: '24px', maxWidth: '900px', margin: '0 auto' }}>
            {/* Back button */}
            <button
                onClick={() => navigate('/dashboard')}
                style={{
                    background: 'none',
                    border: 'none',
                    color: '#2563eb',
                    cursor: 'pointer',
                    fontSize: '14px',
                    marginBottom: '16px',
                }}
            >
                ← Back to Dashboard
            </button>

            {/* Ticket Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '16px' }}>
                <div>
                    <h1 style={{ fontSize: '24px', fontWeight: 'bold' }}>
                        {ticket.ticket_number || `#${ticket.id}`}: {ticket.title}
                    </h1>
                    <p style={{ color: '#6b7280', fontSize: '14px' }}>
                        Created {new Date(ticket.created_at).toLocaleString()}
                        {ticket.created_by && ` by ${ticket.created_by}`}
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <span style={{
                        padding: '4px 12px',
                        borderRadius: '9999px',
                        fontSize: '14px',
                        background: ticket.status === 'open' ? '#dbeafe' :
                                  ticket.status === 'in_progress' ? '#fef3c7' :
                                  ticket.status === 'resolved' ? '#d1fae5' : '#f3f4f6',
                        color: ticket.status === 'open' ? '#1d4ed8' :
                               ticket.status === 'in_progress' ? '#b45309' :
                               ticket.status === 'resolved' ? '#065f46' : '#4b5563',
                    }}>
                        {ticket.status?.replace('_', ' ')}
                    </span>
                    {isAdmin && (
                        <TicketReassign
                            ticketId={ticket.id}
                            currentAssignee={ticket.assigned_to}
                            onReassigned={fetchTicket}
                        />
                    )}
                </div>
            </div>

            {/* Ticket Details */}
            <div style={{ background: 'white', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', padding: '20px', marginBottom: '24px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                    <div style={{ gridColumn: '1 / -1' }}>
                        <h4 style={{ fontSize: '12px', color: '#6b7280', textTransform: 'uppercase' }}>Description</h4>
                        <p style={{ marginTop: '4px' }}>{ticket.description}</p>
                    </div>
                    
                    {/* UPDATED PRIORITY SECTION */}
                    <div>
                        <h4 style={{ fontSize: '12px', color: '#6b7280', textTransform: 'uppercase' }}>Priority</h4>
                        {(isAgent || isAdmin) ? (
                            <select
                                value={ticket.priority}
                                onChange={(e) => handlePriorityChange(e.target.value)}
                                disabled={updatingPriority}
                                style={{
                                    marginTop: '6px',
                                    padding: '6px 12px',
                                    borderRadius: '4px',
                                    border: '1px solid #d1d5db',
                                    fontSize: '14px',
                                    fontWeight: '500',
                                    textTransform: 'capitalize',
                                    backgroundColor: updatingPriority ? '#f3f4f6' : 'white',
                                    cursor: updatingPriority ? 'not-allowed' : 'pointer'
                                }}
                            >
                                <option value="low">Low</option>
                                <option value="medium">Medium</option>
                                <option value="high">High</option>
                                <option value="critical">Critical</option>
                            </select>
                        ) : (
                            <p style={{ marginTop: '4px', textTransform: 'capitalize', fontWeight: '500' }}>{ticket.priority}</p>
                        )}
                    </div>

                    <div>
                        <h4 style={{ fontSize: '12px', color: '#6b7280', textTransform: 'uppercase' }}>Category</h4>
                        <p style={{ marginTop: '4px' }}>{ticket.category_name || 'N/A'}</p>
                    </div>
                    <div>
                        <h4 style={{ fontSize: '12px', color: '#6b7280', textTransform: 'uppercase' }}>Type</h4>
                        <p style={{ marginTop: '4px' }}>{ticket.type_name || 'N/A'}</p>
                    </div>
                    <div>
                        <h4 style={{ fontSize: '12px', color: '#6b7280', textTransform: 'uppercase' }}>Assigned To</h4>
                        <p style={{ marginTop: '4px' }}>{ticket.assigned_to || 'Unassigned'}</p>
                    </div>
                    
                    {/* SLA SECTION */}
                    <div style={{ gridColumn: '1 / -1', background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <h4 style={{ fontSize: '12px', color: '#475569', textTransform: 'uppercase', marginBottom: '12px', fontWeight: 'bold' }}>
                            Service Level Agreement (SLA)
                        </h4>
                        <div style={{ display: 'flex', gap: '32px' }}>
                            <div>
                                <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '6px' }}>First Response</span>
                                {renderSlaBadge(ticket.sla_info?.response_status)}
                            </div>
                            <div>
                                <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '6px' }}>Resolution</span>
                                {renderSlaBadge(ticket.sla_info?.resolution_status)}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Status Update (Agents only) */}
                {(isAgent || isAdmin) && (
                    <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #e5e7eb' }}>
                        <h4 style={{ fontSize: '12px', color: '#6b7280', textTransform: 'uppercase', marginBottom: '8px' }}>
                            Update Status
                        </h4>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {['open', 'in_progress', 'resolved', 'closed'].map((status) => (
                                <button
                                    key={status}
                                    onClick={() => handleStatusChange(status)}
                                    disabled={status === ticket.status}
                                    style={{
                                        padding: '6px 12px',
                                        borderRadius: '4px',
                                        border: status === ticket.status ? '2px solid #2563eb' : '1px solid #d1d5db',
                                        background: status === ticket.status ? '#eff6ff' : 'white',
                                        color: status === ticket.status ? '#2563eb' : '#4b5563',
                                        cursor: status === ticket.status ? 'default' : 'pointer',
                                        fontSize: '12px',
                                        textTransform: 'capitalize',
                                    }}
                                >
                                    {status.replace('_', ' ')}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Comments Section */}
            <TicketComments ticketId={ticket.id} />
        </div>
    );
};

export default TicketDetailPage;