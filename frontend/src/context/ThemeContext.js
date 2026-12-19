import React, { createContext, useState, useEffect, useContext } from 'react';

const ThemeContext = createContext();

export const ThemeProvider = ({ children }) => {
    // Check local storage for saved theme, default to 'light'
    const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');

    useEffect(() => {
        localStorage.setItem('theme', theme);
        // Apply a class to the body for global CSS overrides if needed
        document.body.className = theme === 'dark' ? 'dark-mode' : 'light-mode';
    }, [theme]);

    const toggleTheme = () => {
        setTheme(prev => prev === 'light' ? 'dark' : 'light');
    };

    // Define the color palettes
    const colors = {
        light: {
            bg: '#f3f4f6',         // Main background
            card: '#ffffff',       // Card/Panel background
            text: '#1f2937',       // Main text
            textMuted: '#6b7280',  // Secondary text
            border: '#e5e7eb',     // Borders
            headerBg: '#ffffff',   // Header background
            sidebarBg: '#ffffff',  // Sidebar background
        },
        dark: {
            bg: '#111827',         // Main background (Dark Gray)
            card: '#1f2937',       // Card/Panel background (Lighter Gray)
            text: '#f9fafb',       // Main text (Off-white)
            textMuted: '#9ca3af',  // Secondary text
            border: '#374151',     // Borders
            headerBg: '#1f2937',   // Header background
            sidebarBg: '#1f2937',  // Sidebar background
        }
    };

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme, colors: colors[theme] }}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => useContext(ThemeContext);