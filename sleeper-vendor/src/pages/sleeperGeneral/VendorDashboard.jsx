import React, { useState, useEffect, useCallback } from 'react';
import { ChevronRight } from 'lucide-react';
import PlantDeclarationDashboard from './plantDeclaration/PlantDeclarationDashboard';
import ProductionDeclarationDashboard from './ProductionDeclarationDashboard';
import InventoryManagementDashboard from './inventoryManagement/InventoryManagementDashboard';
import PoAssignedDashboard from './PoAssignedDashboard';
import CallsRequestedDashboard from './CallsRequestedDashboard';
import CallsCompletedDashboard from './CallsCompletedDashboard';
import FinanceDashboard from './FinanceDashboard';
import PaymentDetailsDashboard from './PaymentDetails/PaymentDetailsDashboard';
import VendorIncomingRequests from '../vendor/VendorIncomingRequests';
import VendorFeedback from '../../components/Feedback/VendorFeedback';
import VendorRejectionDisposal from '../../components/rejection-disposal/VendorRejectionDisposal';
import { apiService } from '../../services/api';
import { useLocation } from 'react-router-dom';

const MODULES = [
    { id: 'po-assigned', title: 'PO Assigned to Vendor', subtitle: 'PO status & details' },
    { id: 'calls-requested', title: 'Requested Calls', subtitle: 'Request Inspection Call Status' },
    { id: 'calls-completed', title: 'Completed Calls', subtitle: 'Inspection Calls & IC Download' },
    { id: 'inventory-management', title: 'Inventory Management System', subtitle: 'Stock & consumption', underDevelopment: true },
    { id: 'production-declaration', title: 'Production Declaration', subtitle: 'Daily production logs' },
    { id: 'calibration-approval', title: 'Calibration & Approval', subtitle: 'Equipment validation', underDevelopment: true },
    { id: 'payment-module', title: 'Payment Details', subtitle: 'Payment Details Updating Module' },
    { id: 'plant-declaration', title: 'Plant Declaration', subtitle: 'Plant setup & masters' },
    { id: 'rejection-disposal', title: 'Rejection & Disposal', subtitle: 'Rejected sleepers & scrap ledger' },
    { id: 'finance', title: 'Finance', subtitle: 'Payments & Billings', underDevelopment: true, hidden: true },
    { id: 'master-updating', title: 'Master Updating', subtitle: 'Resource masters', underDevelopment: true, hidden: true },
    { id: 'requested-changes', title: 'Requested Changes', subtitle: 'Modifications from IE', hidden: true },
    { id: 'feedback', title: 'Feedback', subtitle: 'Send feedback to Board', hidden: true }
];

const cleanPlantStr = (s) => String(s || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();

const isPlantMatching = (callPlantId, allowedPlantList) => {
    if (!allowedPlantList || allowedPlantList.length === 0 || !allowedPlantList[0]) return true;
    const cleanCall = cleanPlantStr(callPlantId);
    if (!cleanCall) return false;

    return allowedPlantList.some(target => {
        const cleanTarget = cleanPlantStr(target);
        if (!cleanTarget) return false;

        if (cleanCall === cleanTarget) return true;

        if (cleanCall.includes(cleanTarget) || cleanTarget.includes(cleanCall)) {
            const callParts = String(callPlantId).split(/[/:]/).filter(Boolean);
            const targetParts = String(target).split(/[/:]/).filter(Boolean);
            if (callParts.length > 1 && targetParts.length > 1) {
                const callUnit = cleanPlantStr(callParts[callParts.length - 1]);
                const targetUnit = cleanPlantStr(targetParts[targetParts.length - 1]);
                return callUnit === targetUnit || callUnit.includes(targetUnit) || targetUnit.includes(callUnit);
            }
            return true;
        }
        return false;
    });
};

const VendorDashboard = ({
    selectedModule: controlledModule,
    onSelectModule,
    onCountsChange
}) => {
    const location = useLocation();
    const [internalModule, setInternalModule] = useState(() => {
        return sessionStorage.getItem('sleeperVendorActiveModule') || location.state?.selectedModule || 'po-assigned';
    });
    const selectedModule = controlledModule !== undefined ? controlledModule : internalModule;
    const setSelectedModule = useCallback((next) => {
        if (onSelectModule) {
            onSelectModule(next);
        } else {
            setInternalModule(next);
        }
    }, [onSelectModule]);

    useEffect(() => {
        sessionStorage.setItem('sleeperVendorActiveModule', selectedModule);
    }, [selectedModule]);

    // ── Shared State (lifted up) ─────────────────────────────────────────────
    const [inspectionCalls, setInspectionCalls] = useState([]);
    const [poCount, setPoCount] = useState(0);
    const [completedCalls, setCompletedCalls] = useState([]);
    const [completedCallsCount, setCompletedCallsCount] = useState(0);

    const getEffectivePlantId = () => {
        const sessionPlant = sessionStorage.getItem('plantId');
        if (sessionPlant) return sessionPlant;
        const localPlant = localStorage.getItem('plantId');
        if (localPlant) return localPlant;
        try {
            const savedPlant = localStorage.getItem('selectedPlant');
            if (savedPlant) {
                const parsed = JSON.parse(savedPlant);
                if (parsed?.plantId) return parsed.plantId;
            }
        } catch (e) { }
        return '';
    };

    const fetchInitialCounts = useCallback(async () => {
        try {
            const userId = sessionStorage.getItem('userId') || 118;
            const plantId = getEffectivePlantId();

            const [calls, pos, completed] = await Promise.allSettled([
                apiService.getVendorInspectionCalls(userId),
                apiService.getVendorPOs(undefined, plantId),
                apiService.getCompletedFinalCalls(plantId)
            ]);

            const callsData = calls.status === 'fulfilled' ? calls.value : [];
            const posData = pos.status === 'fulfilled' ? pos.value : [];
            const completedData = completed.status === 'fulfilled' ? completed.value : [];

            const isCompletedSectionCall = (c) => {
                if (!c) return false;
                if (c.isClosed) return true;
                const combined = [
                    c?.status,
                    c?.workflowStatus,
                    c?.latestAction,
                    c?.action,
                    c?.rawStatus,
                    c?.jobStatus,
                    c?.job_status
                ].map(v => String(v || '').trim().toUpperCase()).join(' ');
                return (
                    combined.includes('WITHDRAW') ||
                    combined.includes('CANCEL') ||
                    combined.includes('REJECT') ||
                    combined.includes('SEND_CALL_TO_IBS') ||
                    combined.includes('SENT_CALL_TO_IBS') ||
                    combined.includes('SENT_TO_IBS') ||
                    combined.includes('SEND_TO_IBS') ||
                    combined.includes('SEND CALL TO IBS') ||
                    combined.includes('CLOSED') ||
                    combined.includes('IBS')
                );
            };

            const activeRequestedCalls = (callsData || []).filter(c => !isCompletedSectionCall(c));
            const completedFromInspectionCalls = (callsData || []).filter(c => isCompletedSectionCall(c));

            const combinedCompleted = Array.isArray(completedData) ? completedData.filter(isCompletedSectionCall) : [];
            completedFromInspectionCalls.forEach(c => {
                const callKey = (c.callNo || c.requestId || c.id || '').toString();
                if (!combinedCompleted.some(item => (item.callNo || item.requestId || item.id || '').toString() === callKey)) {
                    combinedCompleted.push(c);
                }
            });

            if (Array.isArray(completedData)) {
                completedData.forEach(c => {
                    if (!isCompletedSectionCall(c)) {
                        const callKey = (c.callNo || c.requestId || c.id || '').toString();
                        if (!activeRequestedCalls.some(item => (item.callNo || item.requestId || item.id || '').toString() === callKey)) {
                            activeRequestedCalls.push(c);
                        }
                    }
                });
            }

            const filteredCompleted = plantId && Array.isArray(combinedCompleted)
                ? combinedCompleted.filter(item => isPlantMatching(item.plantId, [plantId]))
                : combinedCompleted;

            const nextPoCount = posData?.length || 0;
            const nextRequestedCount = activeRequestedCalls.length;
            const nextCompletedCount = filteredCompleted.length;

            setInspectionCalls(activeRequestedCalls);
            setPoCount(nextPoCount);
            setCompletedCalls(filteredCompleted);
            setCompletedCallsCount(nextCompletedCount);

            if (onCountsChange) {
                onCountsChange({
                    poCount: nextPoCount,
                    requestedCount: nextRequestedCount,
                    completedCount: nextCompletedCount
                });
            }
        } catch (err) {
            console.error('Failed to fetch dashboard counts', err);
        }
    }, [onCountsChange]);

    useEffect(() => {
        fetchInitialCounts();
    }, [fetchInitialCounts]);

    /** Called by RaiseInspectionCallForm → PoAssignedDashboard → here */
    const handleSubmitInspectionCall = async () => {
        // Fetch fresh data from server to ensure card count and list are in sync
        await fetchInitialCounts();
        // Switch to Requested Calls tab
        setSelectedModule('calls-requested');
    };

    const activeModuleMeta = MODULES.find((m) => m.id === selectedModule) || MODULES[0];

    const renderContent = () => {
        const currentPlantId = getEffectivePlantId();
        switch (selectedModule) {
            case 'requested-changes':
                return <VendorIncomingRequests />;
            case 'plant-declaration':
                return <PlantDeclarationDashboard />;
            case 'production-declaration':
                return <ProductionDeclarationDashboard />;
            case 'rejection-disposal':
                return <VendorRejectionDisposal />;
            case 'inventory-management':
                return <InventoryManagementDashboard />;
            case 'po-assigned':
                return <PoAssignedDashboard onSubmitInspectionCall={handleSubmitInspectionCall} />;
            case 'calls-requested':
                return <CallsRequestedDashboard inspectionCalls={inspectionCalls} onRefresh={fetchInitialCounts} />;
            case 'calls-completed':
                return <CallsCompletedDashboard plantId={currentPlantId} initialCalls={completedCalls} onRefresh={fetchInitialCounts} />;
            case 'payment-module':
                return <PaymentDetailsDashboard plantId={currentPlantId} vendorCode={sessionStorage.getItem('vendorCode')} />;
            case 'finance':
                return <FinanceDashboard inspectionCalls={inspectionCalls} />;
            case 'feedback': {
                const sleeperUser = {
                    userId: sessionStorage.getItem('userId'),       // numeric DB id (e.g. "183") → used for API calls
                    vendorCode: sessionStorage.getItem('vendorCode'), // e.g. ":41647" → used for display
                    userCode: sessionStorage.getItem('vendorCode'),
                    userName: sessionStorage.getItem('vendorCode'),
                    roleName: 'Sleeper Vendor'
                };
                return <VendorFeedback currentUser={sleeperUser} productContext="Sleeper Vendor" />;
            }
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
        <div className="dashboard-container" style={{ padding: 0, background: 'transparent', minHeight: 'auto' }}>
            <div className="vshell-context-bar">
                <div className="vshell-breadcrumb">
                    <span className="vshell-breadcrumb-root">Sleeper Vendor</span>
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
                        <span className="vshell-quick-pill-count">{poCount}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setSelectedModule('calls-requested')}
                        className={`vshell-quick-pill ${selectedModule === 'calls-requested' ? 'active' : ''}`}
                    >
                        <span>Requested Calls</span>
                        <span className="vshell-quick-pill-count">{inspectionCalls.length}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setSelectedModule('calls-completed')}
                        className={`vshell-quick-pill ${selectedModule === 'calls-completed' ? 'active' : ''}`}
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

export default VendorDashboard;
