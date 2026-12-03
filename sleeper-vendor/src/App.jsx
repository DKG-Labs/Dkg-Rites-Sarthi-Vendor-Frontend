import React, { useState, useEffect, useMemo } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import {
  Package,
  Send,
  CheckCircle2,
  Factory,
  Boxes,
  Scale,
  CreditCard,
  Building2,
  Trash2
} from 'lucide-react';
import MainLayout from './components/Layout/MainLayout.js';
import VendorDashboard from './pages/sleeperGeneral/VendorDashboard.jsx';
import VendorLogin from './pages/sleeperGeneral/VendorLogin.jsx';
import VendorEditRequest from './pages/vendor/VendorEditRequest.jsx';
import VersionUpdateBanner from './components/common/VersionUpdateBanner';
import SessionExpiryModal from './components/common/SessionExpiryModal';

/**
 * App Inner - Core application component within Router
 */
const AppInner = ({ onLogout, onLogin, isAuthenticated }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const [selectedModule, setSelectedModule] = useState(() => {
    return location.state?.selectedModule || sessionStorage.getItem('sleeperVendorActiveModule') || 'po-assigned';
  });
  const [moduleCounts, setModuleCounts] = useState({ poCount: 0, requestedCount: 0, completedCount: 0 });

  useEffect(() => {
    sessionStorage.setItem('sleeperVendorActiveModule', selectedModule);
  }, [selectedModule]);

  const menuSections = useMemo(() => [
    {
      label: 'Orders & Calls',
      items: [
        {
          id: 'po-assigned',
          label: 'PO Assigned',
          subtitle: 'PO status & details',
          icon: Package,
          count: moduleCounts.poCount
        },
        {
          id: 'calls-requested',
          label: 'Requested Calls',
          subtitle: 'Request Inspection Call Status',
          icon: Send,
          count: moduleCounts.requestedCount
        },
        {
          id: 'calls-completed',
          label: 'Completed Calls',
          subtitle: 'Inspection Calls & IC Download',
          icon: CheckCircle2,
          count: moduleCounts.completedCount
        }
      ]
    },
    {
      label: 'Production & Quality',
      items: [
        { id: 'production-declaration', label: 'Production Declaration', subtitle: 'Daily production logs', icon: Factory },
        {
          id: 'inventory-management',
          label: 'Inventory Management',
          subtitle: 'Stock & consumption',
          icon: Boxes,
          underDevelopment: true
        },
        {
          id: 'calibration-approval',
          label: 'Calibration & Approval',
          subtitle: 'Equipment validation',
          icon: Scale,
          underDevelopment: true
        }
      ]
    },
    {
      label: 'Finance, Plant & Scrap',
      items: [
        { id: 'payment-module', label: 'Payment Details', subtitle: 'Payment Details Updating Module', icon: CreditCard },
        { id: 'plant-declaration', label: 'Plant Declaration', subtitle: 'Plant setup & masters', icon: Building2 },
        { id: 'rejection-disposal', label: 'Rejection & Disposal', subtitle: 'Rejected sleepers & scrap ledger', icon: Trash2 }
      ]
    }
  ], [moduleCounts]);

  if (!isAuthenticated) {
    return (
      <>
        <SessionExpiryModal />
        <VendorLogin onLogin={onLogin} />
      </>
    );
  }

  const handleItemClick = (id) => {
    setSelectedModule(id);
    if (location.pathname !== '/') {
      navigate('/');
    }
  };

  return (
    <MainLayout
      sections={menuSections}
      activeItem={selectedModule}
      onItemClick={handleItemClick}
      onLogout={onLogout}
    >
      <VersionUpdateBanner />
      <SessionExpiryModal />
      <Routes>
        <Route
          path="/"
          element={
            <VendorDashboard
              selectedModule={selectedModule}
              onSelectModule={setSelectedModule}
              onCountsChange={setModuleCounts}
            />
          }
        />
        <Route path="/vendor/edit/:moduleId/:requestId/:workflowTransitionId" element={<VendorEditRequest />} />
        <Route
          path="*"
          element={
            <VendorDashboard
              selectedModule={selectedModule}
              onSelectModule={setSelectedModule}
              onCountsChange={setModuleCounts}
            />
          }
        />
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
