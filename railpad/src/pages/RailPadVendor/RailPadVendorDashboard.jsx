import React, { useState, useEffect, useCallback } from 'react';
import { ChevronRight } from 'lucide-react';
import '../../styles/RailPadVendor.css';
import PlantDeclarationDashboard from './PlantDeclaration/PlantDeclarationDashboard';
import InventoryManagementDashboard from './InventoryManagement/InventoryManagementDashboard';
import ProductionDeclarationDashboard from './ProductionDeclaration/ProductionDeclarationDashboard';
import PoAssignedDashboard from './POAssigned/PoAssignedDashboard';
import RequestedCallsDashboard from './RequestedCalls/RequestedCallsDashboard';
import CompletedCallsDashboard from './CompletedCalls/CompletedCallsDashboard';
import PaymentDetailsDashboard from './PaymentDetails/PaymentDetailsDashboard';
import MaterialDiversionPage from './MaterialDiversion/MaterialDiversionPage';
import RejectionBasket from '../../components/RejectionBasket/RejectionBasket';
import inspectionCallService from '../../services/inspectionCallService';

const MODULES = [
    { id: 'po-assigned', title: 'PO Assigned to Vendor', subtitle: 'PO status & details' },
    { id: 'requested-calls', title: 'Requested Calls', subtitle: 'Request Inspection Call Status' },
    { id: 'verified-locked', title: 'Completed Calls', subtitle: 'Inspection Calls & IC Download' },
    { id: 'inventory-management', title: 'Inventory Management System', subtitle: 'Stock & consumption', underDevelopment: true },
    { id: 'production-declaration', title: 'Production Declaration', subtitle: 'Daily production logs' },
    { id: 'calibration-approval', title: 'Calibration & Approval', subtitle: 'Equipment validation', underDevelopment: true },
    { id: 'payment-module', title: 'Payment Details', subtitle: 'Payment Details Updating Module' },
    { id: 'material-diversion', title: 'Material Diversion', subtitle: 'Divert passed material to another PO serial' },
    { id: 'plant-declaration', title: 'Plant Declaration', subtitle: 'Plant setup & masters' },
    { id: 'rejection-basket', title: 'Rejection Basket', subtitle: 'Rejected pads & scrap ledger' }
];

const RailPadVendorDashboard = ({
    selectedPlant,
    plantId: propPlantId,
    selectedModule: controlledModule,
    onSelectModule,
    onCountsChange
}) => {
    const [internalModule, setInternalModule] = useState(() => {
        return localStorage.getItem('railpad_selectedModule') || 'po-assigned';
    });
    const selectedModule = controlledModule !== undefined ? controlledModule : internalModule;
    const setSelectedModule = useCallback((next) => {
        if (onSelectModule) {
            onSelectModule(next);
        } else {
            setInternalModule(next);
        }
    }, [onSelectModule]);

    const [requestedCallsCount, setRequestedCallsCount] = useState(0);
    const [completedCallsCount, setCompletedCallsCount] = useState(0);

    const vendorName = localStorage.getItem('railpad_vendorName') || 'RailPad Vendor';
    let plantId = propPlantId || selectedPlant?.plantId || localStorage.getItem('railpad_selectedPlantId');
    if (plantId === '1') plantId = null;

    useEffect(() => {
        localStorage.setItem('railpad_selectedModule', selectedModule);
    }, [selectedModule]);

    const fetchCounts = useCallback(async () => {
        try {
            if (plantId) {
                // Use paginated API with size=1 to efficiently get the total count without fetching all data
                // Run in parallel for maximum speed
                const [pendingData, completedData] = await Promise.all([
                    inspectionCallService.getPaginatedByPlant(plantId, 0, 1, 'pending'),
                    inspectionCallService.getCompletedPaginatedByPlant(plantId, 0, 1)
                ]);

                const reqCount = pendingData?.totalElements || 0;
                const compCount = completedData?.totalElements || 0;
                setRequestedCallsCount(reqCount);
                setCompletedCallsCount(compCount);
                if (onCountsChange) {
                    onCountsChange({ requested: reqCount, completed: compCount });
                }
            }
        } catch (err) {
            console.error('Error fetching module counts:', err);
        }
    }, [plantId, onCountsChange]);

    useEffect(() => {
        if (plantId) {
            fetchCounts();
        }
    }, [plantId, selectedModule, fetchCounts]);

    const activeModuleMeta = MODULES.find((m) => m.id === selectedModule) || MODULES[0];

    const renderContent = () => {
        const contextProps = {
            selectedPlant,
            plantId,
            vendorCode: localStorage.getItem('railpad_vendorCode'),
            vendorName,
            selectedModule
        };

        switch (selectedModule) {
            case 'plant-declaration':
                return <PlantDeclarationDashboard {...contextProps} />;
            case 'inventory-management':
                return <InventoryManagementDashboard {...contextProps} />;
            case 'production-declaration':
                return <ProductionDeclarationDashboard {...contextProps} />;
            case 'po-assigned':
                return <PoAssignedDashboard {...contextProps} />;
            case 'requested-calls':
                return <RequestedCallsDashboard {...contextProps} />;
            case 'verified-locked':
                return <CompletedCallsDashboard {...contextProps} />;
            case 'payment-module':
                return <PaymentDetailsDashboard {...contextProps} />;
            case 'material-diversion':
                return <MaterialDiversionPage {...contextProps} />;
            case 'rejection-basket':
                // Read-only: the backend shows only this vendor's own plants
                return <RejectionBasket readOnly />;
            default:
                return (
                    <div style={{ textAlign: 'center', padding: '80px 24px', color: '#64748b', background: '#fff', borderRadius: '14px', border: '1px dashed #cbd5e1' }}>
                        <div style={{ fontSize: '2rem', marginBottom: '12px' }}>🏗️</div>
                        <h3 style={{ marginBottom: '6px', color: '#0f172a' }}>{activeModuleMeta?.title}</h3>
                        <p style={{ fontSize: '13.5px' }}>This module is currently under development.</p>
                    </div>
                );
        }
    };

    return (
        <div className="railpad-container" style={{ padding: 0, background: 'transparent', minHeight: 'auto' }}>
            <div className="vshell-context-bar">
                <div className="vshell-breadcrumb">
                    <span className="vshell-breadcrumb-root">Railpad Vendor</span>
                    <span className="vshell-breadcrumb-sep">
                        <ChevronRight size={14} />
                    </span>
                    <span className="vshell-breadcrumb-current">{activeModuleMeta.title}</span>
                    {activeModuleMeta.subtitle && (
                        <span className="vshell-breadcrumb-desc">{activeModuleMeta.subtitle}</span>
                    )}
                </div>

                <div className="vshell-quick-pills">
                    <button
                        type="button"
                        onClick={() => setSelectedModule('po-assigned')}
                        className={`vshell-quick-pill ${selectedModule === 'po-assigned' ? 'active' : ''}`}
                    >
                        <span>PO Assigned</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setSelectedModule('requested-calls')}
                        className={`vshell-quick-pill ${selectedModule === 'requested-calls' ? 'active' : ''}`}
                    >
                        <span>Requested Calls</span>
                        <span className="vshell-quick-pill-count">{requestedCallsCount}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setSelectedModule('verified-locked')}
                        className={`vshell-quick-pill ${selectedModule === 'verified-locked' ? 'active' : ''}`}
                    >
                        <span>Completed Calls</span>
                        <span className="vshell-quick-pill-count">{completedCallsCount}</span>
                    </button>
                </div>
            </div>

            <div className="fade-in">
                {renderContent()}
            </div>
        </div>
    );
};

export default RailPadVendorDashboard;
