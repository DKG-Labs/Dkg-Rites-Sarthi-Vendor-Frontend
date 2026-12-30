import React, { useState, useEffect } from 'react';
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
import RailPadCalibrationRegistration from './Calibration/RailPadCalibrationRegistration';
import { FileText, Boxes, ClipboardList, Gauge, CreditCard, ArrowLeftRight, Factory, Trash2, Construction } from 'lucide-react';
import './RailPadVendorDashboard.css';

const RailPadVendorDashboard = ({ selectedPlant, plantId: propPlantId }) => {
    const [selectedModule, setSelectedModule] = useState(() => {
        return localStorage.getItem('railpad_selectedModule') || 'po-assigned';
    });
    const [requestedCallsCount, setRequestedCallsCount] = useState(0);
    const [completedCallsCount, setCompletedCallsCount] = useState(0);

    const vendorName = localStorage.getItem('railpad_vendorName') || 'RailPad Vendor';
    const plantName = selectedPlant?.plantName || localStorage.getItem('railpad_selectedPlantName');
    let plantId = propPlantId || selectedPlant?.plantId || localStorage.getItem('railpad_selectedPlantId');
    if (plantId === "1") plantId = null;

    useEffect(() => {
        localStorage.setItem('railpad_selectedModule', selectedModule);
    }, [selectedModule]);

    useEffect(() => {
        if (plantId) {
            fetchCounts();
        }
    }, [plantId, selectedModule]);
    const fetchCounts = async () => {
        try {
            if (plantId) {
                // Use paginated API with size=1 to efficiently get the total count without fetching all data
                // Run in parallel for maximum speed
                const [pendingData, completedData] = await Promise.all([
                    inspectionCallService.getPaginatedByPlant(plantId, 0, 1, 'pending'),
                    inspectionCallService.getCompletedPaginatedByPlant(plantId, 0, 1)
                ]);

                setRequestedCallsCount(pendingData?.totalElements || 0);
                setCompletedCallsCount(completedData?.totalElements || 0);
            }
        } catch (err) {
            console.error("Error fetching module counts:", err);
        }
    };

    // Modules in their existing order; counts are the live figures, the rest get one line icon each
    const modules = [
        { id: 'po-assigned', title: 'PO Assigned to Vendor', subtitle: 'PO status & details', Icon: FileText },
        { id: 'requested-calls', title: 'Requested Calls', subtitle: 'Inspection call status', count: requestedCallsCount },
        { id: 'verified-locked', title: 'Completed Calls', subtitle: 'Inspection calls & IC download', count: completedCallsCount },
        { id: 'inventory-management', title: 'Inventory Management', subtitle: 'Stock & consumption', Icon: Boxes },
        { id: 'production-declaration', title: 'Production Declaration', subtitle: 'Daily production logs', Icon: ClipboardList },
        { id: 'calibration-approval', title: 'Calibration & Approval', subtitle: 'Instruments, approvals & gauges', Icon: Gauge },
        { id: 'payment-module', title: 'Payment Details', subtitle: 'Payment details', Icon: CreditCard },
        { id: 'material-diversion', title: 'Material Diversion', subtitle: 'Divert passed material to another PO serial', Icon: ArrowLeftRight },
        { id: 'plant-declaration', title: 'Plant Declaration', subtitle: 'Plant setup & masters', Icon: Factory },
        { id: 'rejection-basket', title: 'Rejection Basket', subtitle: 'Rejected pads & scrap ledger', Icon: Trash2 }
    ];


    const renderContent = () => {
        const contextProps = {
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
            case 'calibration-approval':
                return <RailPadCalibrationRegistration plantId={plantId} />;
            case 'rejection-basket':
                // Read-only: the backend shows only this vendor's own plants
                return <RejectionBasket readOnly />;
            default:
                return (
                    <div className="rpm-placeholder">
                        <Construction size={24} strokeWidth={1.5} aria-hidden="true" />
                        <h3>{modules.find(m => m.id === selectedModule)?.title}</h3>
                        <p>This module is under development</p>
                    </div>
                );
        }
    };

    return (
        <div className="railpad-container rpm-page">
            <nav className="rpm-panel" aria-label="Vendor modules">
                <div className="rpm-grid">
                    {modules.map(({ id, title, subtitle, count, Icon, underDevelopment }) => {
                        const active = selectedModule === id;
                        return (
                            <button key={id} type="button" className={`rpm-tile${active ? ' is-active' : ''}`}
                                aria-current={active ? 'page' : undefined} onClick={() => setSelectedModule(id)}>
                                <span className="rpm-text">
                                    <span className="rpm-title" title={title}>{title}</span>
                                    <span className="rpm-sub" title={subtitle}>{subtitle}</span>
                                    {underDevelopment && <span className="rpm-dev">Under development</span>}
                                </span>
                                {count !== undefined
                                    ? <span className="rpm-count">{count}</span>
                                    : Icon && <Icon className="rpm-icon" size={18} strokeWidth={1.5} aria-hidden="true" />}
                            </button>
                        );
                    })}
                </div>
            </nav>

            <div className="fade-in rpm-content">
                {renderContent()}
            </div>
        </div>
    );
};

export default RailPadVendorDashboard;
