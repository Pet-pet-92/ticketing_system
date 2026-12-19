import React, { useState, useEffect } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    PointElement,
    LineElement,
} from 'chart.js';
import { Bar, Pie, Line, Doughnut } from 'react-chartjs-2';
import api from '../api/axios';

// Register ChartJS components
ChartJS.register(
    CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement, PointElement, LineElement
);

const AnalyticsPage = () => {
    const [activeTab, setActiveTab] = useState('overview');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    
    // State for each report type
    const [timeRange, setTimeRange] = useState('7');
    const [analytics, setAnalytics] = useState(null);
    
    const [dailyDate, setDailyDate] = useState(new Date().toISOString().split('T')[0]);
    const [dailyData, setDailyData] = useState(null);
    
    const [weeklyData, setWeeklyData] = useState(null);
    const [slaData, setSlaData] = useState(null);
    const [workloadData, setWorkloadData] = useState(null);

    const fetchData = async () => {
        setLoading(true);
        setError('');
        try {
            if (activeTab === 'overview') {
                const res = await api.get(`/analytics/?days=${timeRange}`);
                setAnalytics(res.data);
            } else if (activeTab === 'daily') {
                const res = await api.get(`/reports/daily/?date=${dailyDate}`);
                setDailyData(res.data);
            } else if (activeTab === 'weekly') {
                const res = await api.get('/reports/weekly/');
                setWeeklyData(res.data);
            } else if (activeTab === 'sla') {
                const res = await api.get('/reports/sla/');
                setSlaData(res.data);
            } else if (activeTab === 'workload') {
                const res = await api.get('/reports/workload/');
                setWorkloadData(res.data);
            }
        } catch (err) {
            setError('Failed to load report data');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab, timeRange, dailyDate]);

    // ============================================
    // SHARED STYLES
    // ============================================
    const tabStyle = (tabName) => ({
        padding: '10px 20px',
        background: activeTab === tabName ? '#2563eb' : 'transparent',
        color: activeTab === tabName ? 'white' : '#4b5563',
        border: 'none',
        borderRadius: '6px',
        cursor: 'pointer',
        fontWeight: '500',
        transition: 'all 0.2s',
    });

    const cardStyle = {
        background: 'white',
        padding: '20px',
        borderRadius: '8px',
        boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
        marginBottom: '24px'
    };

    // ============================================
    // CHART CONFIGURATIONS (OVERVIEW TAB)
    // ============================================
    const priorityData = {
        labels: ['Critical', 'High', 'Medium', 'Low'],
        datasets: [{
            label: 'Tickets by Priority',
            data: analytics?.priority_data || [0, 0, 0, 0],
            backgroundColor: ['#dc2626', '#f59e0b', '#3b82f6', '#10b981'],
            borderRadius: 4,
        }],
    };

    const statusData = {
        labels: ['Open', 'In Progress', 'Resolved', 'Closed'],
        datasets: [{
            label: 'Tickets by Status',
            data: analytics?.status_data || [0, 0, 0, 0],
            backgroundColor: ['#3b82f6', '#f59e0b', '#10b981', '#6b7280'],
            borderWidth: 2,
            borderColor: '#fff',
        }],
    };

    const categoryData = {
        labels: analytics?.category_labels || [],
        datasets: [{
            label: 'Tickets by Category',
            data: analytics?.category_data || [],
            backgroundColor: ['#dc2626', '#f59e0b', '#3b82f6', '#10b981', '#8b5cf6', '#ec4899'],
            borderRadius: 4,
        }],
    };

    const trendData = {
        labels: analytics?.trend_labels || [],
        datasets: [
            {
                label: 'Created',
                data: analytics?.trend_data || [],
                borderColor: '#3b82f6',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                fill: true,
                tension: 0.3,
            },
            {
                label: 'Resolved',
                data: analytics?.trend_resolved || [],
                borderColor: '#10b981',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                fill: true,
                tension: 0.3,
            },
        ],
    };

    const slaDoughnutData = {
        labels: ['SLA Met', 'SLA Breached'],
        datasets: [{
            data: [analytics?.sla_met || 0, analytics?.sla_breached || 0],
            backgroundColor: ['#10b981', '#dc2626'],
            borderWidth: 2,
            borderColor: '#fff',
        }],
    };

    // ============================================
    // CHART CONFIGURATIONS (DAILY TAB)
    // ============================================
    const dailyPriorityData = {
        labels: dailyData?.open_by_priority?.map(p => p.priority.toUpperCase()) || [],
        datasets: [{
            label: 'Open Tickets',
            data: dailyData?.open_by_priority?.map(p => p.count) || [],
            backgroundColor: ['#dc2626', '#f59e0b', '#3b82f6', '#10b981'],
            borderRadius: 4,
        }],
    };

    // ============================================
    // RENDER HELPERS
    // ============================================
    const renderTable = (headers, rows) => (
        <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '16px' }}>
                <thead style={{ background: '#f9fafb' }}>
                    <tr>
                        {headers.map((h, i) => (
                            <th key={i} style={{ padding: '12px', textAlign: 'left', fontSize: '12px', fontWeight: '600', color: '#6b7280', textTransform: 'uppercase', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #e5e7eb' }}>
                            {row.map((cell, j) => (
                                <td key={j} style={{ padding: '12px', fontSize: '14px' }}>{cell}</td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    return (
        <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
            
            {/* HEADER & TABS */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h1 style={{ fontSize: '24px', fontWeight: 'bold' }}>Analytics Dashboard</h1>
                <div style={{ display: 'flex', gap: '8px', background: 'white', padding: '4px', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                    <button onClick={() => setActiveTab('overview')} style={tabStyle('overview')}>Overview</button>
                    <button onClick={() => setActiveTab('daily')} style={tabStyle('daily')}>Daily</button>
                    <button onClick={() => setActiveTab('weekly')} style={tabStyle('weekly')}>Weekly</button>
                    <button onClick={() => setActiveTab('sla')} style={tabStyle('sla')}>SLA</button>
                    <button onClick={() => setActiveTab('workload')} style={tabStyle('workload')}>Workload</button>
                </div>
            </div>

            {error && (
                <div style={{ background: '#fee2e2', border: '1px solid #fecaca', color: '#dc2626', padding: '12px', borderRadius: '4px', marginBottom: '16px' }}>
                    {error}
                </div>
            )}

            {/* ============================================ */}
            {/* TAB 1: OVERVIEW */}
            {/* ============================================ */}
            {activeTab === 'overview' && (
                <>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
                        <select value={timeRange} onChange={(e) => setTimeRange(e.target.value)} style={{ padding: '8px 12px', borderRadius: '4px', border: '1px solid #d1d5db' }}>
                            <option value="7">Last 7 days</option>
                            <option value="14">Last 14 days</option>
                            <option value="30">Last 30 days</option>
                            <option value="90">Last 90 days</option>
                        </select>
                    </div>

                    {loading || !analytics ? <p>Loading...</p> : (
                        <>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px' }}>
                                <div style={cardStyle}><h3 style={{ color: '#6b7280', fontSize: '14px' }}>Total Tickets</h3><p style={{ fontSize: '28px', fontWeight: 'bold' }}>{analytics.total_tickets}</p></div>
                                <div style={{ ...cardStyle, background: '#eff6ff' }}><h3 style={{ color: '#2563eb', fontSize: '14px' }}>Open</h3><p style={{ fontSize: '28px', fontWeight: 'bold', color: '#2563eb' }}>{analytics.open_tickets}</p></div>
                                <div style={{ ...cardStyle, background: '#f0fdf4' }}><h3 style={{ color: '#16a34a', fontSize: '14px' }}>Resolved</h3><p style={{ fontSize: '28px', fontWeight: 'bold', color: '#16a34a' }}>{analytics.resolved_tickets}</p></div>
                                <div style={{ ...cardStyle, background: '#fefce8' }}><h3 style={{ color: '#ca8a04', fontSize: '14px' }}>SLA Compliance</h3><p style={{ fontSize: '28px', fontWeight: 'bold', color: '#ca8a04' }}>{analytics.sla_compliance}%</p></div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '24px' }}>
                                <div style={cardStyle}><Bar data={priorityData} options={{ plugins: { title: { display: true, text: 'Tickets by Priority', font: {size: 16} } } }} /></div>
                                <div style={cardStyle}><Pie data={statusData} options={{ plugins: { title: { display: true, text: 'Tickets by Status', font: {size: 16} } }, legend: { position: 'bottom' } }} /></div>
                                <div style={cardStyle}><Bar data={categoryData} options={{ plugins: { title: { display: true, text: 'Tickets by Category', font: {size: 16} } } }} /></div>
                                <div style={cardStyle}><Doughnut data={slaDoughnutData} options={{ plugins: { title: { display: true, text: `SLA Compliance: ${analytics.sla_compliance}%`, font: {size: 16} } }, legend: { position: 'bottom' } }} /></div>
                            </div>
                            
                            <div style={{ ...cardStyle, marginTop: '24px' }}>
                                <Line data={trendData} options={{ plugins: { title: { display: true, text: 'Ticket Trend (Created vs Resolved)', font: {size: 16} } } }} />
                            </div>
                        </>
                    )}
                </>
            )}

            {/* ============================================ */}
            {/* TAB 2: DAILY REPORT */}
            {/* ============================================ */}
            {activeTab === 'daily' && (
                <>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '16px' }}>
                        <input type="date" value={dailyDate} onChange={(e) => setDailyDate(e.target.value)} style={{ padding: '8px 12px', borderRadius: '4px', border: '1px solid #d1d5db' }} />
                    </div>
                    {loading || !dailyData ? <p>Loading...</p> : (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                            <div style={cardStyle}>
                                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Daily Summary for {dailyData.date}</h3>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px', background: '#f9fafb', borderRadius: '8px', marginBottom: '12px' }}>
                                    <span>New Tickets Created</span>
                                    <strong>{dailyData.new_tickets}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px', background: '#f0fdf4', borderRadius: '8px', marginBottom: '12px' }}>
                                    <span>Tickets Resolved</span>
                                    <strong style={{ color: '#16a34a' }}>{dailyData.resolved_tickets}</strong>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '16px', background: '#fefce8', borderRadius: '8px' }}>
                                    <span>SLA Compliance</span>
                                    <strong style={{ color: '#ca8a04' }}>{dailyData.sla_compliance}%</strong>
                                </div>
                            </div>
                            <div style={cardStyle}>
                                <Bar data={dailyPriorityData} options={{ plugins: { title: { display: true, text: 'Currently Open Tickets by Priority', font: {size: 16} } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }} />
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* ============================================ */}
            {/* TAB 3: WEEKLY PERFORMANCE */}
            {/* ============================================ */}
            {activeTab === 'weekly' && (
                <>
                    {loading || !weeklyData ? <p>Loading...</p> : (
                        <div style={cardStyle}>
                            <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Weekly Agent Performance</h3>
                            <p style={{ color: '#6b7280', marginBottom: '16px' }}>Report generated for {weeklyData.week_start} to {weeklyData.week_end}</p>
                            {renderTable(
                                ['Agent', 'Resolved', 'Assigned', 'Avg Resolution Time', 'SLA Compliance'],
                                weeklyData.agent_performance.map(agent => [
                                    <strong key={agent.agent}>{agent.agent}</strong>,
                                    agent.resolved,
                                    agent.assigned,
                                    agent.avg_resolution_time || 'N/A',
                                    <span key={agent.sla_compliance} style={{ color: agent.sla_compliance >= 80 ? '#16a34a' : '#dc2626', fontWeight: 'bold' }}>
                                        {agent.sla_compliance}%
                                    </span>
                                ])
                            )}
                        </div>
                    )}
                </>
            )}

            {/* ============================================ */}
            {/* TAB 4: SLA DEEP DIVE */}
            {/* ============================================ */}
            {activeTab === 'sla' && (
                <>
                    {loading || !slaData ? <p>Loading...</p> : (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
                            <div style={cardStyle}>
                                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Overall SLA</h3>
                                <div style={{ textAlign: 'center', padding: '32px 0' }}>
                                    <div style={{ fontSize: '48px', fontWeight: 'bold', color: slaData.compliance >= 80 ? '#16a34a' : '#dc2626' }}>
                                        {slaData.compliance}%
                                    </div>
                                    <p style={{ color: '#6b7280', marginTop: '8px' }}>Total Compliance</p>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e5e7eb', paddingTop: '16px' }}>
                                    <div><span style={{ color: '#16a34a', fontWeight: 'bold' }}>{slaData.met}</span> Met</div>
                                    <div><span style={{ color: '#dc2626', fontWeight: 'bold' }}>{slaData.breached}</span> Breached</div>
                                </div>
                            </div>
                            <div style={cardStyle}>
                                <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>SLA Compliance by Priority</h3>
                                {renderTable(
                                    ['Priority', 'Total Tickets', 'Met', 'Breached', 'Compliance %'],
                                    slaData.by_priority.map(p => [
                                        <span key={p.priority} style={{ textTransform: 'capitalize', fontWeight: '600' }}>{p.priority}</span>,
                                        p.total,
                                        <span key="met" style={{ color: '#16a34a' }}>{p.met}</span>,
                                        <span key="breached" style={{ color: '#dc2626' }}>{p.breached}</span>,
                                        <strong key="comp">{p.compliance}%</strong>
                                    ])
                                )}
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* ============================================ */}
            {/* TAB 5: AGENT WORKLOAD */}
            {/* ============================================ */}
            {activeTab === 'workload' && (
                <>
                    {loading || !workloadData ? <p>Loading...</p> : (
                        <div style={cardStyle}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                                <h3 style={{ fontSize: '18px', fontWeight: '600' }}>Active Agent Workload</h3>
                                <span style={{ fontSize: '14px', color: '#6b7280' }}>Total Open Tickets: <strong>{workloadData.total_open_tickets}</strong></span>
                            </div>
                            {renderTable(
                                ['Agent', 'Open Tickets', 'In Progress', 'Resolved Today', 'SLA Breaches', 'Status'],
                                workloadData.workload_summary.map(w => [
                                    <strong key={w.agent}>{w.agent}</strong>,
                                    w.open_tickets,
                                    w.in_progress,
                                    <span key="res" style={{ color: '#16a34a' }}>{w.resolved_today}</span>,
                                    <span key="sla" style={{ color: w.sla_breaches > 0 ? '#dc2626' : '#4b5563', fontWeight: w.sla_breaches > 0 ? 'bold' : 'normal' }}>{w.sla_breaches}</span>,
                                    <span key="status" style={{ padding: '4px 8px', borderRadius: '12px', fontSize: '12px', background: w.status === 'available' ? '#d1fae5' : '#f3f4f6', color: w.status === 'available' ? '#065f46' : '#4b5563', textTransform: 'capitalize' }}>{w.status}</span>
                                ])
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default AnalyticsPage;