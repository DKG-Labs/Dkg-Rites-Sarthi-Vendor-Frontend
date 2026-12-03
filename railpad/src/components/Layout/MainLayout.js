import React, { useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import PlantSelectionModal from '../Modals/PlantSelectionModal.jsx';
import VendorAccountMenu from '../common/VendorAccountMenu';
import { API_BASE_URL } from '../../services/config';

const MainLayout = ({ children, activeItem, onItemClick, onLogout, selectedPlant, onPlantSelect, vendorCode: propVendorCode, vendorName: propVendorName }) => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSidebarPinned, setIsSidebarPinned] = useState(false);
    const [isSidebarHovered, setIsSidebarHovered] = useState(false);

    const vendorCode = propVendorCode || localStorage.getItem('railpad_vendorCode');
    const vendorName = propVendorName || localStorage.getItem('railpad_vendorName') || 'RailPad Vendor';

    const handlePlantSelect = (plant) => {
        onPlantSelect(plant);
    };

    return (
        <div className="main-layout-root">
            {/* Plant Selection Modal */}
            {vendorCode && !selectedPlant && (
                <PlantSelectionModal
                    vendorCode={vendorCode}
                    initialVendorName={vendorName}
                    onSelect={handlePlantSelect}
                />
            )}

            {isMobileMenuOpen && (
                <div
                    className="sidebar-overlay"
                    onClick={() => setIsMobileMenuOpen(false)}
                />
            )}

            <Sidebar
                activeItem={activeItem}
                onItemClick={(item) => {
                    onItemClick(item);
                    setIsMobileMenuOpen(false);
                }}
                isOpen={isMobileMenuOpen}
                expanded={isSidebarPinned || isSidebarHovered}
                onMouseEnter={() => setIsSidebarHovered(true)}
                onMouseLeave={() => setIsSidebarHovered(false)}
                onClick={() => setIsSidebarPinned(!isSidebarPinned)}
            />

            <div className="main-content-wrapper">
                <header className="main-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                        <div className="brand-block" style={{ display: 'flex', alignItems: 'center', gap: '24px', marginLeft: '8px' }}>
                            <img
                                src="/railpad/sarthi-logo.png"
                                alt="SARTHI Logo"
                                className="brand-logo"
                                style={{ height: '64px', width: 'auto' }}
                            />
                            <div className="brand-text" style={{ display: 'flex', flexDirection: 'column' }}>
                                <div className="brand-title" style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a', letterSpacing: '0.5px', lineHeight: '1.2' }}>SARTHI</div>
                                <div className="brand-subtitle" style={{ fontSize: '12px', color: '#64748b', fontWeight: '500' }}>
                                    System for Automated Review, Tracking & Holistic Inspection
                                </div>
                            </div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                        <VendorAccountMenu
                            apiBaseUrl={API_BASE_URL}
                            vendorType="railpad"
                            vendorName={vendorName}
                            vendorCode={vendorCode}
                            roleLabel="Railpad Vendor"
                            idLabel={selectedPlant ? 'Plant ID' : 'ID'}
                            plantLabel={selectedPlant ? selectedPlant.plantName || selectedPlant.plantId : ''}
                            onLogout={onLogout}
                        />
                    </div>
                </header>

                <main className="main-content">
                    {children}
                </main>
            </div>
        </div >
    );
};

export default MainLayout;

