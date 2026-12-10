import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import MainLayout from './components/Layout/MainLayout.js';
import VendorDashboard from './pages/sleeperGeneral/VendorDashboard.jsx';
import ScadaMonitor from './features/scada-monitor/ScadaMonitor.jsx';
import VendorLogin from './pages/sleeperGeneral/VendorLogin.jsx';
import VendorIncomingRequests from './pages/vendor/VendorIncomingRequests.jsx';
import VendorEditRequest from './pages/vendor/VendorEditRequest.jsx';
import VersionUpdateBanner from './components/common/VersionUpdateBanner';
import SessionExpiryModal from './components/common/SessionExpiryModal';

/**
 * App Inner - Core application component within Router
 */
const AppInner = ({ onLogout, onLogin, isAuthenticated }) => {
  const navigate = useNavigate();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <>
        <SessionExpiryModal />
        <VendorLogin onLogin={onLogin} />
      </>
    );
  }

  const getActiveItem = () => {
    if (!location || !location.pathname) return 'Vendor';
    const path = location.pathname;
    if (path === '/' || path === '') return 'Vendor';
    if (path.startsWith('/scada')) return 'SCADA Monitor';
    return 'Vendor';
  };

  const handleItemClick = (id) => {
    if (id === 'Vendor') navigate('/');
    if (id === 'SCADA Monitor') navigate('/scada');
  };

  return (
    <MainLayout
      activeItem={getActiveItem()}
      onItemClick={handleItemClick}
      onLogout={onLogout}
    >
      <VersionUpdateBanner />
      <SessionExpiryModal />
      <Routes>
        <Route path="/" element={<VendorDashboard />} />
        <Route path="/scada" element={<ScadaMonitor />} />
        <Route path="/vendor/edit/:moduleId/:requestId/:workflowTransitionId" element={<VendorEditRequest />} />
        <Route path="*" element={<VendorDashboard />} />
      </Routes>
    </MainLayout>
  );
};

const App = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    // Check for bypass flag and URL parameters
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('bypassAuth') === 'true') {
      setIsAuthenticated(true);
      const vendorCode = searchParams.get('vendorCode');
      const userId = searchParams.get('userId');
      const token = searchParams.get('token');
      const selectedPlant = searchParams.get('selectedPlant');
      const plantId = searchParams.get('plantId');
      const vendorName = searchParams.get('vendorName');

      if (vendorCode) {
        sessionStorage.setItem('vendorCode', vendorCode);
        localStorage.setItem('vendorCode', vendorCode);
      }
      if (userId) {
        sessionStorage.setItem('userId', userId);
        localStorage.setItem('userId', userId);
      }
      if (token) {
        sessionStorage.setItem('token', token);
        sessionStorage.setItem('authToken', token);
        localStorage.setItem('token', token);
        localStorage.setItem('authToken', token);
      }
      if (selectedPlant) {
        localStorage.setItem('selectedPlant', selectedPlant);
      }
      if (plantId) {
        sessionStorage.setItem('plantId', plantId);
        localStorage.setItem('plantId', plantId);
      }
      if (vendorName) {
        sessionStorage.setItem('vendorName', vendorName);
        localStorage.setItem('vendorName', vendorName);
      }
    }
  }, []);

  // Sync auth credentials via postMessage from host application
  useEffect(() => {
    const handleAuthMessage = (event) => {
      if (event.data && event.data.type === 'SARTHI_AUTH_SYNC') {
        const { token, userId, vendorCode, selectedPlant, plantId, vendorName } = event.data.payload || {};
        if (token) {
          sessionStorage.setItem('token', token);
          sessionStorage.setItem('authToken', token);
          localStorage.setItem('token', token);
          localStorage.setItem('authToken', token);
        }
        if (userId) {
          sessionStorage.setItem('userId', userId);
          localStorage.setItem('userId', userId);
        }
        if (vendorCode) {
          sessionStorage.setItem('vendorCode', vendorCode);
          localStorage.setItem('vendorCode', vendorCode);
        }
        if (selectedPlant) {
          localStorage.setItem('selectedPlant', selectedPlant);
        }
        if (plantId) {
          sessionStorage.setItem('plantId', plantId);
          localStorage.setItem('plantId', plantId);
        }
        if (vendorName) {
          sessionStorage.setItem('vendorName', vendorName);
          localStorage.setItem('vendorName', vendorName);
        }
      }
    };
    window.addEventListener('message', handleAuthMessage);
    return () => window.removeEventListener('message', handleAuthMessage);
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    setIsAuthenticated(false);
    window.location.href = '/';
    // If it's embedded in an iframe, this will also notify the parent.
    window.top.postMessage('logout', '*');
  };

  const handleLogin = () => {
    // Clear URL params that might trigger silent login (like vendorCode) 
    // to ensure manual login credentials are respected.
    const newUrl = window.location.pathname;
    window.history.replaceState({}, '', newUrl);
    setIsAuthenticated(true);
  };

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppInner
        isAuthenticated={isAuthenticated}
        onLogin={handleLogin}
        onLogout={handleLogout}
      />
    </BrowserRouter>
  );
};

export default App;
