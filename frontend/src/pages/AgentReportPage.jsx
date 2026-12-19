import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Link } from 'react-router-dom';

const AgentReportPage = () => {
    const { user } = useAuth();
    const [tickets, setTickets] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchMyTickets = async () => {
            try {
                // Fetching tickets assigned to this agent that are resolved or closed
                const response = await api.get('/tickets/?status=resolved&limit=100');
                // If your backend doesn't auto-filter for agents, you can filter client-side:
                const myResolved = response.data.filter(t => t.assigned_to === user.username);
                setTickets(myResolved);
            } catch (err) {
                console.error("Failed to fetch tickets");
            } finally {
                setLoading(false);
            }
        };
        fetchMyTickets();
    }, [user]);

    if (loading) return <p>Loading report...</p>;

    return (
        <div>
            <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '20px' }}>My Work Report</h1>
            <p style={{ marginBottom: '20px', color: '#6b7280' }}>Here are the tickets you have successfully resolved.</p>

            <div style={{ background: 'white', borderRadius: '8px', overflow: 'hidden', border: '1px solid #e5e7eb' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                        <tr>
                            <th style={{ padding: '12px 16px' }}>Ticket #</th>
                            <th style={{ padding: '12px 16px' }}>Title</th>
                            <th style={{ padding: '12px 16px' }}>Priority</th>
                            <th style={{ padding: '12px 16px' }}>Resolved Date</th>
                        </tr>
                    </thead>
                    <tbody>
                        {tickets.length === 0 ? (
                            <tr><td colSpan="4" style={{ padding: '16px', textAlign: 'center' }}>No resolved tickets found.</td></tr>
                        ) : (
                            tickets.map(ticket => (
                                <tr key={ticket.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                                    <td style={{ padding: '12px 16px' }}>
                                        <Link to={`/tickets/${ticket.id}`} style={{ color: '#2563eb', textDecoration: 'none' }}>
                                            {ticket.ticket_number}
                                        </Link>
                                    </td>
                                    <td style={{ padding: '12px 16px' }}>{ticket.title}</td>
                                    <td style={{ padding: '12px 16px', textTransform: 'capitalize' }}>{ticket.priority}</td>
                                    <td style={{ padding: '12px 16px' }}>{new Date(ticket.resolved_at || ticket.updated_at).toLocaleDateString()}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default AgentReportPage;