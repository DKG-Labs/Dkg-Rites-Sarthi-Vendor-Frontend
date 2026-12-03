import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import PlantSelectionModal from '../Modals/PlantSelectionModal.jsx';
import VendorAccountMenu from '../common/VendorAccountMenu';
import { API_BASE_URL } from '../../services/config';
import '../../styles/vendorShell.css';

const MainLayout = ({
    children,
    sections = [],
    activeItem,
    onItemClick,
    onLogout,
    selectedPlant,
    onPlantSelect,
    vendorCode: propVendorCode,
    vendorName: propVendorName
}) => {
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(() => {
        try {
            return localStorage.getItem('railpad_sidebar_collapsed') === 'true';
        } catch {
            return false;
        }
    });

    const vendorCode = propVendorCode || localStorage.getItem('railpad_vendorCode');
    const vendorName = propVendorName || localStorage.getItem('railpad_vendorName') || 'RailPad Vendor';

    const toggleCollapse = () => {
        setIsCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('railpad_sidebar_collapsed', String(next));
            } catch {
                // ignore storage errors
            }
            return next;
        });
    };

    const handlePlantSelect = (plant) => {
        onPlantSelect(plant);
    };

    const plantLabel = selectedPlant ? selectedPlant.plantName || selectedPlant.plantId : '';
    const footerSubtitle = selectedPlant?.plantId
        ? `Plant ID: ${selectedPlant.plantId}`
        : vendorCode
        ? `Vendor ID: ${vendorCode}`
        : 'SARTHI Railpad Portal';

    return (
        <div className="vshell-root">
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
                    className="vshell-overlay"
                    onClick={() => setIsMobileMenuOpen(false)}
                    aria-hidden="true"
                />
            )}

            <Sidebar
                sections={sections}
                activeItem={activeItem}
                onItemClick={(item) => {
                    onItemClick(item);
                    setIsMobileMenuOpen(false);
                }}
                isOpen={isMobileMenuOpen}
                isCollapsed={isCollapsed}
                onToggleCollapse={toggleCollapse}
                onCloseMobile={() => setIsMobileMenuOpen(false)}
                portalBadge="RP"
                portalName="Railpad Vendor"
                footerTitle={vendorName}
                footerSubtitle={footerSubtitle}
            />

            <div className="vshell-main">
                <header className="vshell-header">
                    <div className="vshell-header-left">
                        <button
                            type="button"
                            className="vshell-mobile-menu-btn"
                            onClick={() => setIsMobileMenuOpen(true)}
                            aria-label="Open menu"
                        >
                            <Menu size={19} />
                        </button>

                        <div className="vshell-brand">
                            <img
                                src="/railpad/sarthi-logo.png"
                                alt="SARTHI Logo"
                                className="vshell-brand-logo"
                            />
                            <div className="vshell-brand-text">
                                <div className="vshell-brand-title-row">
                                    <span className="vshell-brand-title">SARTHI</span>
                                </div>
                                <span className="vshell-brand-subtitle">
                                    System for Automated Review, Tracking &amp; Holistic Inspection
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="vshell-header-right">
                        <VendorAccountMenu
                            apiBaseUrl={API_BASE_URL}
                            vendorType="railpad"
                            vendorName={vendorName}
                            vendorCode={vendorCode}
                            roleLabel="Railpad Vendor"
                            idLabel={selectedPlant ? 'Plant ID' : 'ID'}
                            plantLabel={plantLabel}
                            onLogout={onLogout}
                        />
                    </div>
                </header>

                <main className="vshell-content">
                    {children}
                </main>
            </div>
        </div>
    );
};

export default MainLayout;
