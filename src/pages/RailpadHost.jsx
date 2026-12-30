import React, { useEffect } from 'react';
import { logoutUser } from '../services/authService';

const RailpadHost = () => {
    // Listen for logout messages from the iframe
    useEffect(() => {
        const handleMessage = (event) => {
            if (event.data === 'logout' || event.data?.type === 'LOGOUT' || event.data?.type === 'sarthi:logout') {
                logoutUser();
                localStorage.clear();
                sessionStorage.clear();
                window.location.href = '/';
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, []);

    // Determine the URL based on the environment
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    // Capture existing session data from main app to pass to sub-app
    const vendorCode = localStorage.getItem('vendorCode') || '';
    const vendorName = localStorage.getItem('vendorName') || '';
    const userId = localStorage.getItem('userId') || '';
    const token = localStorage.getItem('authToken') || '';

    const buildParams = () => {
        const p = new URLSearchParams();
        p.set('bypassAuth', 'true');
        if (vendorCode) p.set('vendorCode', vendorCode);
        if (vendorName) p.set('vendorName', vendorName);
        if (userId)     p.set('userId', userId);
        if (token)      p.set('token', token);

        const plantStr = localStorage.getItem('selectedRailPlant');
        if (plantStr) p.set('selectedRailPlant', plantStr);

        return p.toString();
    };

    const railpadUrl = isDevelopment
        ? `http://${window.location.hostname}:5175/railpad/?${buildParams()}`
        : `/railpad/index.html?${buildParams()}`;

    // The Rail Pad app is shown on its own (no main-app header above it), so the frame fills the whole window.
    // Fixed + inset 0 also tracks the mobile browser bar, where 100vh would leave a gap or cut the bottom off.
    return (
        <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: '#f8fafc' }}>
            <iframe
                src={railpadUrl}
                title="Railpad Dashboard"
                style={{ display: 'block', width: '100%', height: '100%', border: 'none' }}
                allow="fullscreen"
            />
        </div>
    );
};

export default RailpadHost;
