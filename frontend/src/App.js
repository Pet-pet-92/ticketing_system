import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext'; // <-- Import useTheme
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import Sidebar from './components/common/Sidebar';
import SidebarToggle from './components/common/SidebarToggle';
import CreateTicketPage from './pages/CreateTicketPage';
import AnalyticsPage from './pages/AnalyticsPage';
import TicketDetailPage from './pages/TicketDetailPage';
import ReportsPage from './pages/ReportsPage';
import AgentReportPage from './pages/AgentReportPage';

// Management Pages
import CategoriesPage from './pages/CategoriesPage';
import TypesPage from './pages/TypesPage';
import DepartmentsPage from './pages/DepartmentsPage';
import PriorityRulesPage from './pages/PriorityRulesPage';
import SLARulesPage from './pages/SLARulesPage';
import UsersPage from './pages/UsersPage';

// Helper to check roles
const checkRoles = (user) => {
    if (!user) return { isAdmin: false, isAgent: false, isEmployee: true };
    const isAdmin = user.is_superuser || user.groups?.includes('Admin');
    const isAgent = user.is_staff || user.groups?.includes('Support_Agent');
    const isEmployee = !isAdmin && !isAgent;
    return { isAdmin, isAgent, isEmployee };
};

// Protected Route component
const ProtectedRoute = ({ children, adminOnly = false, employeeOnly = false, staffOnly = false }) => {
    const { user, loading } = useAuth();
    
    if (loading) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>Loading...</div>;
    if (!user) return <Navigate to="/login" />;
    
    const { isAdmin, isEmployee } = checkRoles(user);

    if (staffOnly && isEmployee) return <Navigate to="/dashboard" replace />;
    if (adminOnly && !isAdmin) return <Navigate to="/dashboard" replace />;
    if (employeeOnly && !isEmployee) return <Navigate to="/dashboard" replace />;
    
    return children;
};

// Layout with Conditional Sidebar and Top Header
const Layout = ({ children }) => {
    const { user, logout } = useAuth(); 
    const { theme, toggleTheme, colors } = useTheme(); // <-- Get theme variables
    const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 768);
    const { isEmployee } = checkRoles(user);

    const toggleSidebar = () => setSidebarOpen(!sidebarOpen);

    const handleLogout = () => {
        if (logout) logout();
        else {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            window.location.href = '/login';
        }
    };

    return (
        <div>
            {!isEmployee && (
                <>
                    <Sidebar isOpen={sidebarOpen} toggleSidebar={toggleSidebar} />
                    <SidebarToggle toggleSidebar={toggleSidebar} />
                </>
            )}
            
            <div style={{
                marginLeft: (!isEmployee && sidebarOpen) ? '280px' : '0',
                transition: 'margin-left 0.3s ease',
                minHeight: '100vh',
                backgroundColor: colors.bg, // <-- Dynamic Background
                color: colors.text,         // <-- Dynamic Text Color
                display: 'flex',
                flexDirection: 'column'
            }}>
                <header style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '16px 24px',
                    backgroundColor: colors.headerBg, // <-- Dynamic Header
                    borderBottom: `1px solid ${colors.border}`, // <-- Dynamic Border
                    boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                    transition: 'background-color 0.3s ease'
                }}>
                    <h2 style={{ margin: 0, fontSize: '18px', fontWeight: '600', color: colors.text }}>
                        {isEmployee ? 'Employee Portal' : 'Support Dashboard'}
                    </h2>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                        
                        {/* DARK MODE TOGGLE BUTTON */}
                        <button
                            onClick={toggleTheme}
                            style={{
                                background: 'none',
                                border: 'none',
                                fontSize: '18px',
                                cursor: 'pointer',
                                padding: '8px',
                                borderRadius: '50%',
                                backgroundColor: theme === 'dark' ? '#374151' : '#f3f4f6',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'background-color 0.3s ease'
                            }}
                            title="Toggle Dark Mode"
                        >
                            {theme === 'light' ? '🌙' : '☀️'}
                        </button>

                        <span style={{ fontSize: '14px', color: colors.textMuted }}>
                            Welcome, <strong style={{ color: colors.text }}>{user?.username || user?.first_name}</strong>
                        </span>
                        <button
                            onClick={handleLogout}
                            style={{
                                padding: '8px 16px',
                                backgroundColor: '#ef4444',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontWeight: '500',
                                fontSize: '14px',
                            }}
                        >
                            Log Out
                        </button>
                    </div>
                </header>

                <div style={{ padding: '24px', flex: 1 }}>
                    {children}
                </div>
            </div>
        </div>
    );
};

function App() {
    return (
        <AuthProvider>
            <Router>
                <Routes>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />

                    {/* 1. SHARED ROUTES */}
                    <Route path="/dashboard" element={<ProtectedRoute><Layout><DashboardPage /></Layout></ProtectedRoute>} />
                    <Route path="/tickets/:id" element={<ProtectedRoute><Layout><TicketDetailPage /></Layout></ProtectedRoute>} />

                    {/* 2. EMPLOYEE ONLY */}
                    <Route path="/create-ticket" element={<ProtectedRoute employeeOnly={true}><Layout><CreateTicketPage /></Layout></ProtectedRoute>} />

                    {/* 3. STAFF (AGENT & ADMIN) ROUTES */}
                    <Route path="/agent-report" element={<ProtectedRoute staffOnly={true}><Layout><AgentReportPage /></Layout></ProtectedRoute>} />
                    <Route path="/categories" element={<ProtectedRoute staffOnly={true}><Layout><CategoriesPage /></Layout></ProtectedRoute>} />
                    <Route path="/types" element={<ProtectedRoute staffOnly={true}><Layout><TypesPage /></Layout></ProtectedRoute>} />
                    <Route path="/departments" element={<ProtectedRoute staffOnly={true}><Layout><DepartmentsPage /></Layout></ProtectedRoute>} />
                    <Route path="/priority-rules" element={<ProtectedRoute staffOnly={true}><Layout><PriorityRulesPage /></Layout></ProtectedRoute>} />
                    <Route path="/sla-rules" element={<ProtectedRoute staffOnly={true}><Layout><SLARulesPage /></Layout></ProtectedRoute>} />

                    {/* 4. ADMIN ONLY ROUTES */}
                    <Route path="/analytics" element={<ProtectedRoute adminOnly={true}><Layout><AnalyticsPage /></Layout></ProtectedRoute>} />
                    <Route path="/users" element={<ProtectedRoute adminOnly={true}><Layout><UsersPage /></Layout></ProtectedRoute>} />
                    <Route path="/reports" element={<ProtectedRoute adminOnly={true}><Layout><ReportsPage /></Layout></ProtectedRoute>} />

                    {/* Defaults */}
                    <Route path="/" element={<Navigate to="/dashboard" />} />
                    <Route path="*" element={<Navigate to="/dashboard" />} />
                </Routes>
            </Router>
        </AuthProvider>
    );
}

export default App;