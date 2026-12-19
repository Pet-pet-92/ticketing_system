import React from 'react';

const SlaBadge = ({ status }) => {
    if (!status || status === 'N/A') return <span style={{ color: '#9ca3af' }}>N/A</span>;

    let bgColor, textColor, label;
    
    if (status === 'Met') {
        bgColor = '#dcfce7'; // Light Green
        textColor = '#166534'; // Dark Green
        label = 'Met';
    } else if (status === 'Breached') {
        bgColor = '#fee2e2'; // Light Red
        textColor = '#991b1b'; // Dark Red
        label = 'Breached';
    } else {
        bgColor = '#fef3c7'; // Light Yellow
        textColor = '#92400e'; // Dark Yellow
        label = 'Active';
    }

    return (
        <span style={{
            padding: '4px 10px',
            borderRadius: '9999px',
            fontSize: '12px',
            fontWeight: '600',
            backgroundColor: bgColor,
            color: textColor,
            display: 'inline-block',
            textAlign: 'center'
        }}>
            {label}
        </span>
    );
};

export default SlaBadge;