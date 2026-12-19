import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext'; // <-- Import useTheme

const Sidebar = ({ isOpen, toggleSidebar }) => {
    const { user } = useAuth();
    const { colors } = useTheme(); // <-- Get theme colors
    
    const isAdmin = user?.is_superuser || user?.groups?.includes('Admin');
    const isAgent = user?.is_staff || user?.groups?.includes('Support_Agent');

    // Helper for active link styling with dynamic colors
    const linkStyle = ({ isActive }) => ({
        display: 'block',
        padding: '10px 20px',
        // Use a brighter blue for active text in dark mode, standard blue in light mode
        color: isActive ? '#3b82f6' : colors.textMuted,
        // Use a dark blue for active background in dark mode, light blue in light mode
        backgroundColor: isActive ? (colors.bg === '#111827' ? '#1e3a8a' : '#eff6ff') : 'transparent',
        textDecoration: 'none',
        fontWeight: isActive ? '600' : '400',
        borderRadius: '6px',
        marginBottom: '4px',
        transition: 'all 0.2s'
    });

    if (!isOpen) return null;

    return (
        <aside style={{
            width: '280px',
            height: '100vh',
            position: 'fixed',
            top: 0,
            left: 0,
            backgroundColor: colors.sidebarBg, // <-- Dynamic Background
            borderRight: `1px solid ${colors.border}`, // <-- Dynamic Border
            padding: '20px 12px',
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
            transition: 'background-color 0.3s ease'
        }}>
            <div style={{ padding: '0 12px 20px 12px', borderBottom: `1px solid ${colors.border}`, marginBottom: '20px' }}>
                <h2 style={{ margin: 0, fontSize: '20px', color: colors.text }}>HelpDesk</h2>
                <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: colors.textMuted, textTransform: 'capitalize' }}>
                    {isAdmin ? 'Admin' : isAgent ? 'Support Agent' : 'User'}
                </p>
            </div>

            <nav style={{ flex: 1 }}>
                <NavLink to="/dashboard" style={linkStyle}>
                    Dashboard
                </NavLink>

                {/* STAFF (AGENT & ADMIN) LINKS */}
                {(isAgent || isAdmin) && (
                    <>
                        <NavLink to="/agent-report" style={linkStyle}>
                            My Work Report
                        </NavLink>
                        
                        <div style={{ marginTop: '20px', marginBottom: '8px', padding: '0 20px', fontSize: '11px', fontWeight: 'bold', color: colors.textMuted, textTransform: 'uppercase' }}>
                            Settings
                        </div>
                        <NavLink to="/categories" style={linkStyle}>Categories</NavLink>
                        <NavLink to="/types" style={linkStyle}>Types</NavLink>
                        <NavLink to="/departments" style={linkStyle}>Departments</NavLink>
                        <NavLink to="/priority-rules" style={linkStyle}>Priority Rules</NavLink>
                        <NavLink to="/sla-rules" style={linkStyle}>SLA Rules</NavLink>
                    </>
                )}

                {/* ADMIN ONLY LINKS */}
                {isAdmin && (
                    <>
                        <div style={{ marginTop: '20px', marginBottom: '8px', padding: '0 20px', fontSize: '11px', fontWeight: 'bold', color: colors.textMuted, textTransform: 'uppercase' }}>
                            Admin Control
                        </div>
                        <NavLink to="/analytics" style={linkStyle}>Analytics</NavLink>
                        <NavLink to="/reports" style={linkStyle}>Global Reports</NavLink>
                        <NavLink to="/users" style={linkStyle}>User Management</NavLink>
                    </>
                )}
            </nav>
        </aside>
    );
};

export default Sidebar;