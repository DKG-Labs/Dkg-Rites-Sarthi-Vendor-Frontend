import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';
import PlantSelectionModal from '../common/PlantSelectionModal';
import { BASE_URL } from '../../services/api';
import VendorAccountMenu from '../common/VendorAccountMenu';
import logo from '../../assets/sarthi-logo.png';
import '../../styles/vendorShell.css';

const MainLayout = ({ children, sections = [], activeItem, onItemClick, onLogout }) => {
    const location = useLocation();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(() => {
        try {
            return localStorage.getItem('sleeper_sidebar_collapsed') === 'true';
        } catch {
            return false;
        }
    });

    const [vendorCode, setVendorCode] = useState(() => sessionStorage.getItem('vendorCode'));
    const [, setUserId] = useState(() => sessionStorage.getItem('userId'));
    const [vendorName, setVendorName] = useState(() => localStorage.getItem('vendorName') || 'Sleeper Vendor');
    const [selectedPlant, setSelectedPlant] = useState(() => {
        const saved = localStorage.getItem('selectedPlant');
        return saved ? JSON.parse(saved) : null;
    });

    const toggleCollapse = () => {
        setIsCollapsed((prev) => {
            const next = !prev;
            try {
                localStorage.setItem('sleeper_sidebar_collapsed', String(next));
            } catch {
                // ignore storage errors
            }
            return next;
        });
    };

    useEffect(() => {
        const params = new URLSearchParams(location.search || window.location.search);
        const code = params.get('vendorCode');

        // Only trigger silent login if:
        // 1. There's a code in the URL
        // 2. AND it's different from the already logged-in vendorCode
        if (code && code !== sessionStorage.getItem('vendorCode')) {
            setVendorCode(code);
            sessionStorage.setItem('vendorCode', code);

            fetch(`${BASE_URL}/auth/loginBasedOnType`, {
                method: 'POST',
                headers: {
                    'accept': '*/*',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    loginType: 'vendor',
                    loginId: code,
                    password: 'password'
                })
            })
            .then(res => res.json())
            .then(data => {
                if (data && data.responseData) {
                    if (data.responseData.userId) {
                        setUserId(data.responseData.userId);
                        sessionStorage.setItem('userId', data.responseData.userId);
                    }
                    // Only use userName as vendorCode if it's not JUST the numeric userId
                    // This protects the alphanumeric vendor code (e.g. :41647) from being overwritten
                    // by the numeric database ID (e.g. 135).
                    if (data.responseData.userName && data.responseData.userName !== String(data.responseData.userId)) {
                        setVendorCode(data.responseData.userName);
                        sessionStorage.setItem('vendorCode', data.responseData.userName);
                    }
                    if (data.responseData.vendorName) {
                        setVendorName(data.responseData.vendorName);
                        localStorage.setItem('vendorName', data.responseData.vendorName);
                    }

                    // Clean up URL parameters after successful silent login to prevent re-triggering
                    const newSearchParams = new URLSearchParams(window.location.search);
                    newSearchParams.delete('vendorCode');
                    const newPath = window.location.pathname + (newSearchParams.toString() ? '?' + newSearchParams.toString() : '');
                    window.history.replaceState({}, '', newPath);
                }
            })
            .catch(err => console.error('API error fetching user:', err));
        }
    }, [location]);

    const handlePlantSelect = (plant) => {
        setSelectedPlant(plant);
        localStorage.setItem('selectedPlant', JSON.stringify(plant));
        // Force refresh to re-init all components with new plantId
        window.location.reload();
    };

    useEffect(() => {
        const handleProfileUpdated = (event) => {
            const details = event?.detail?.details;
            const liveName = details?.companyName || event?.detail?.profile?.fullName;
            if (liveName && !String(liveName).startsWith(':')) {
                setVendorName(liveName);
            }
            try {
                const updatedPlantRaw = localStorage.getItem('selectedPlant');
                if (updatedPlantRaw) {
                    setSelectedPlant(JSON.parse(updatedPlantRaw));
                }
            } catch {
                // ignore parse issues
            }
        };
        window.addEventListener('sarthi:vendor-profile-updated', handleProfileUpdated);
        return () => window.removeEventListener('sarthi:vendor-profile-updated', handleProfileUpdated);
    }, []);

    const plantLabel = selectedPlant ? selectedPlant.plantName || selectedPlant.plantId : '';
    const footerSubtitle = selectedPlant?.plantId
        ? `Plant ID: ${selectedPlant.plantId}`
        : vendorCode
        ? `Vendor ID: ${vendorCode}`
        : 'SARTHI Sleeper Portal';

    return (
        <div className="vshell-root">
            {/* Plant Selection Modal */}
            {vendorCode && !selectedPlant && (
                <PlantSelectionModal
                    vendorCode={vendorCode}
                    onSelect={handlePlantSelect}
                    onLogout={onLogout}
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
                portalBadge="SL"
                portalName="Sleeper Vendor"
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
                                src={logo}
                                alt="Sarthi Logo"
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
                            apiBaseUrl={BASE_URL}
                            vendorType="sleeper"
                            vendorName={vendorName}
                            vendorCode={vendorCode}
                            roleLabel="Sleeper Vendor"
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
