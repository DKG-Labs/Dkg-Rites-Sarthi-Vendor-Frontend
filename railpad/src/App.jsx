import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Send,
  CheckCircle2,
  Factory,
  Boxes,
  Scale,
  CreditCard,
  Repeat,
  Building2,
  Trash2
} from 'lucide-react';
import MainLayout from './components/Layout/MainLayout';
import RailPadVendorDashboard from './pages/RailPadVendor/RailPadVendorDashboard';
import { logoutUser } from './services/authService.js';
import VersionUpdateBanner from './components/common/VersionUpdateBanner';
import SessionExpiryModal from './components/common/SessionExpiryModal';

/**
 * App Component - Standalone Railpad Vendor Application
 */
const App = () => {
  const [selectedPlant, setSelectedPlant] = useState(() => {
    const id = localStorage.getItem('railpad_selectedPlantId');
    const name = localStorage.getItem('railpad_selectedPlantName');
    // Treat "1" as invalid/placeholder to force modal
    return id && id !== '1' ? { plantId: id, plantName: name } : null;
  });

  const [vendorCode, setVendorCode] = useState(() => localStorage.getItem('railpad_vendorCode'));
  const [vendorName, setVendorName] = useState(() => localStorage.getItem('railpad_vendorName') || 'RailPad Vendor');

  const [selectedModule, setSelectedModule] = useState(() => {
    return localStorage.getItem('railpad_selectedModule') || 'po-assigned';
  });
  const [moduleCounts, setModuleCounts] = useState({ requested: 0, completed: 0 });

  useEffect(() => {
    localStorage.setItem('railpad_selectedModule', selectedModule);
  }, [selectedModule]);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);

    // Capture URL params
    const urlVendorCode = searchParams.get('vendorCode');
    const urlVendorName = searchParams.get('vendorName');
    const urlUserId = searchParams.get('userId');
    const urlToken = searchParams.get('token');
    const urlPlant = searchParams.get('selectedRailPlant');

    if (urlVendorCode) {
      localStorage.setItem('railpad_vendorCode', urlVendorCode);
      setVendorCode(urlVendorCode);
    }
    if (urlVendorName) {
      localStorage.setItem('railpad_vendorName', urlVendorName);
      setVendorName(urlVendorName);
    }
    if (urlUserId) localStorage.setItem('railpad_userId', urlUserId);
    if (urlToken) {
      localStorage.setItem('railpad_token', urlToken);
    }

    if (urlPlant) {
      localStorage.setItem('selectedRailPlant', urlPlant);
      try {
        const p = JSON.parse(urlPlant);
        localStorage.setItem('railpad_selectedPlantId', p.plantId || urlPlant);
        localStorage.setItem('railpad_selectedPlantName', p.plantName || 'Selected Plant');
        setSelectedPlant({ plantId: p.plantId || urlPlant, plantName: p.plantName || 'Selected Plant' });
      } catch (e) {
        localStorage.setItem('railpad_selectedPlantId', urlPlant);
        setSelectedPlant({ plantId: urlPlant, plantName: 'Selected Plant' });
      }
    }

    // Sync with main portal if needed
    const authToken = localStorage.getItem('authToken');
    if (authToken) {
      localStorage.setItem('railpad_token', authToken);
    }

    const handleProfileUpdated = (event) => {
      const details = event?.detail?.details;
      const liveName = details?.companyName || event?.detail?.profile?.fullName;
      if (liveName && !String(liveName).startsWith(':')) {
        setVendorName(liveName);
      }
      const savedPlantId = localStorage.getItem('railpad_selectedPlantId');
      const savedPlantName = localStorage.getItem('railpad_selectedPlantName');
      if (savedPlantId && savedPlantId !== '1' && savedPlantName) {
        setSelectedPlant((prev) => (prev ? { ...prev, plantId: savedPlantId, plantName: savedPlantName } : prev));
      }
    };
    window.addEventListener('sarthi:vendor-profile-updated', handleProfileUpdated);
    return () => window.removeEventListener('sarthi:vendor-profile-updated', handleProfileUpdated);
  }, []);

  const handleLogout = () => {
    logoutUser();
    window.top.postMessage('logout', '*');
  };

  const handlePlantSelect = (plant) => {
    localStorage.setItem('railpad_selectedPlantId', plant.plantId);
    localStorage.setItem('railpad_selectedPlantName', plant.plantName);
    setSelectedPlant(plant);
    // Refresh vendorName from localStorage in case PlantSelectionModal saved a companyName
    const savedVendorName = localStorage.getItem('railpad_vendorName');
    if (savedVendorName) {
      setVendorName(savedVendorName);
    }
  };

  const menuSections = useMemo(() => [
    {
      label: 'Orders & Calls',
      items: [
        { id: 'po-assigned', label: 'PO Assigned', subtitle: 'PO status & details', icon: Package },
        {
          id: 'requested-calls',
          label: 'Requested Calls',
          subtitle: 'Request Inspection Call Status',
          icon: Send,
          count: moduleCounts.requested
        },
        {
          id: 'verified-locked',
          label: 'Completed Calls',
          subtitle: 'Inspection Calls & IC Download',
          icon: CheckCircle2,
          count: moduleCounts.completed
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
        {
          id: 'material-diversion',
          label: 'Material Diversion',
          subtitle: 'Divert passed material to another PO',
          icon: Repeat
        },
        { id: 'plant-declaration', label: 'Plant Declaration', subtitle: 'Plant setup & masters', icon: Building2 },
        { id: 'rejection-basket', label: 'Rejection Basket', subtitle: 'Rejected pads & scrap ledger', icon: Trash2 }
      ]
    }
  ], [moduleCounts]);

  return (
    <>
      <VersionUpdateBanner />
      <SessionExpiryModal />
      <MainLayout
        sections={menuSections}
        activeItem={selectedModule}
        onItemClick={setSelectedModule}
        onLogout={handleLogout}
        selectedPlant={selectedPlant}
        onPlantSelect={handlePlantSelect}
        vendorCode={vendorCode}
        vendorName={vendorName}
      >
        <RailPadVendorDashboard
          selectedPlant={selectedPlant}
          plantId={selectedPlant?.plantId}
          selectedModule={selectedModule}
          onSelectModule={setSelectedModule}
          onCountsChange={setModuleCounts}
        />
      </MainLayout>
    </>
  );
};

export default App;
