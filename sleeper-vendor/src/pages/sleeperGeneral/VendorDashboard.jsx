import React, { useState, useEffect } from 'react';
import PlantDeclarationDashboard from './plantDeclaration/PlantDeclarationDashboard';
import ProductionDeclarationDashboard from './ProductionDeclarationDashboard';
import InventoryManagementDashboard from './inventoryManagement/InventoryManagementDashboard';
import PoAssignedDashboard from './PoAssignedDashboard';
import CallsRequestedDashboard from './CallsRequestedDashboard';
import CallsCompletedDashboard from './CallsCompletedDashboard';
import FinanceDashboard from './FinanceDashboard';
import PaymentDetailsDashboard from './PaymentDetails/PaymentDetailsDashboard';
import MasterUpdatingDashboard from './MasterUpdatingDashboard';
import SleeperCalibrationRegistration from './calibration/SleeperCalibrationRegistration';
import { getValidityStatus } from './calibration/calibrationValidity';
import VendorIncomingRequests from '../vendor/VendorIncomingRequests';
import VendorFeedback from '../../components/Feedback/VendorFeedback';
import VendorRejectionDisposal from '../../components/rejection-disposal/VendorRejectionDisposal';
import ScadaMonitor from '../../features/scada-monitor/ScadaMonitor';
import { apiService, BASE_URL, getAuthHeaders } from '../../services/api';


import { useLocation } from 'react-router-dom';

const VendorDashboard = () => {
    const location = useLocation();
    const [selectedModule, setSelectedModule] = useState(() => {
        return sessionStorage.getItem('sleeperVendorActiveModule') || location.state?.selectedModule || 'inventory-management';
    });

    useEffect(() => {
        sessionStorage.setItem('sleeperVendorActiveModule', selectedModule);
    }, [selectedModule]);

    // ── Shared State (lifted up) ─────────────────────────────────────────────
    const [inspectionCalls, setInspectionCalls] = useState([]);
    const [poCount, setPoCount] = useState(0);
    const [completedCalls, setCompletedCalls] = useState([]);
    const [completedCallsCount, setCompletedCallsCount] = useState(0);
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

    // Calibration / Document / Gauge validity status for the dashboard tile
    const [calibValidity, setCalibValidity] = useState(null);
    const fetchCalibValidity = async () => {
        try {
            const plantId = getEffectivePlantId();
            if (!plantId) return;
            const res = await fetch(`${BASE_URL}/vendor/calibration/by-vendor?vendorCode=${encodeURIComponent(plantId)}`, { headers: getAuthHeaders() });
            if (!res.ok) return;
            const headers = (await res.json())?.responseData || [];
            const c = { Valid: 0, 'Due Soon': 0, Expired: 0 };
            headers.forEach(h => (h.details || []).forEach(d => {
                const st = getValidityStatus(d.calibrationDueDate);
                if (st) c[st] += 1;
            }));
            setCalibValidity(c);
        } catch {
            // leave tile without status
        }
    };

    const fetchInitialCounts = async () => {
        fetchCalibValidity();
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

            setInspectionCalls(activeRequestedCalls);
            setPoCount(posData?.length || 0);
            setCompletedCalls(filteredCompleted);
            setCompletedCallsCount(filteredCompleted.length);
        } catch (err) {
            console.error("Failed to fetch dashboard counts", err);
        }
    };

    useEffect(() => {
        fetchInitialCounts();
    }, []);

    /** Called by RaiseInspectionCallForm → PoAssignedDashboard → here */
    const handleSubmitInspectionCall = async (newCall) => {
        // Fetch fresh data from server to ensure card count and list are in sync
        await fetchInitialCounts();
        // Switch to Requested Calls tab
        setSelectedModule('calls-requested');
    };

    // Pending = only "Pending for verification" status calls
    const pendingCount = inspectionCalls.filter(c => c.status === 'Pending for verification').length;

    const modules = [
        { id: 'po-assigned', title: 'PO Assigned to Vendor', subtitle: 'PO status & details', icon: '📦' },
        { id: 'calls-requested', title: 'Requested Calls', subtitle: 'Request Inspection Call Status', count: inspectionCalls.length },
        { id: 'calls-completed', title: 'Completed Calls', subtitle: 'Inspection Calls & IC Download', count: completedCallsCount },
        { id: 'inventory-management', title: 'Inventory Management System', subtitle: 'Stock & consumption', icon: '📦', underDevelopment: true },
        { id: 'production-declaration', title: 'Production Declaration', subtitle: 'Daily production logs', icon: '📝' },
        { id: 'calibration-approval', title: 'Calibration & Approval', subtitle: 'Instruments, Approvals & Gauges', icon: '⚖️' },
        { id: 'payment-module', title: 'Payment Details', subtitle: 'Payment Details Updating Module', icon: '💳' },
        { id: 'plant-declaration', title: 'Plant Declaration', subtitle: 'Plant setup & masters', icon: '🏗️' },
        { id: 'rejection-disposal', title: 'Rejection & Disposal', subtitle: 'Rejected sleepers & scrap ledger', icon: '🗑️' },
        { id: 'scada-monitor', title: 'SCADA Monitor', subtitle: 'Live SCADA feed of your plant', icon: '📡' },
        { id: 'finance', title: 'Finance', subtitle: 'Payments & Billings', icon: '💰', underDevelopment: true, hidden: true },
        { id: 'master-updating', title: 'Master Updating', subtitle: 'Resource masters', icon: '🔄', underDevelopment: true, hidden: true },
        { id: 'requested-changes', title: 'Requested Changes', subtitle: 'Modifications from IE', icon: '🔔', hidden: true },
        { id: 'feedback', title: 'Feedback', subtitle: 'Send feedback to Board', icon: '💬', hidden: true }
    ];


    const renderContent = () => {
        const currentPlantId = getEffectivePlantId();
        switch (selectedModule) {
            case 'requested-changes':
                return <VendorIncomingRequests />;
            case 'plant-declaration':
                return <PlantDeclarationDashboard />;
            case 'production-declaration':
                return <ProductionDeclarationDashboard />;
            case 'calibration-approval':
                return <SleeperCalibrationRegistration />;
            case 'rejection-disposal':
                return <VendorRejectionDisposal />;
            case 'scada-monitor':
                return <ScadaMonitor />;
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
            case 'feedback':
                const sleeperUser = {
                    userId: sessionStorage.getItem('userId'),       // numeric DB id (e.g. "183") → used for API calls
                    vendorCode: sessionStorage.getItem('vendorCode'), // e.g. ":41647" → used for display
                    userCode: sessionStorage.getItem('vendorCode'),
                    userName: sessionStorage.getItem('vendorCode'),
                    roleName: 'Sleeper Vendor'
                };

                return <VendorFeedback currentUser={sleeperUser} productContext="Sleeper Vendor" />;
                return (
                    <div style={{ textAlign: 'center', padding: '100px 0', color: '#94a3b8', background: '#fff', borderRadius: '16px', border: '1px dashed #cbd5e1' }}>
                        <div style={{ fontSize: '2rem', marginBottom: '16px' }}>🏗️</div>
                        <h3>{modules.find(m => m.id === selectedModule)?.title}</h3>
                        <p>This module is currently under development.</p>
                    </div>
                );
        }
    };

    return (
        <div className="dashboard-container" style={{ padding: '0px 20px 20px', background: '#f8fafc', minHeight: '100vh' }}>
            <div style={{
                background: 'white',
                borderRadius: '12px',
                padding: '14px',
                marginBottom: '16px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
            }}>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '10px'
                }}>
                    {modules.map(mod => (
                        <div
                            key={mod.id}
                            onClick={() => setSelectedModule(mod.id)}
                            style={{
                                background: selectedModule === mod.id ? '#f0f7ff' : '#ffffff',
                                border: `1px solid ${selectedModule === mod.id ? '#3b82f6' : '#e5e7eb'}`,
                                borderRadius: '10px',
                                padding: '10px 12px',
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                display: mod.hidden ? 'none' : 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                minHeight: '68px',
                                height: 'auto',
                                width: '100%',
                                boxSizing: 'border-box',
                                boxShadow: selectedModule === mod.id ? '0 0 0 1px #3b82f6' : 'none'
                            }}
                        >
                            <div style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '2px',
                                flex: 1,
                                minWidth: 0
                            }}>
                                <span style={{
                                    fontWeight: '700',
                                    fontSize: '13px',
                                    color: selectedModule === mod.id ? '#1e40af' : '#111827',
                                    lineHeight: '1.2',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                }}>
                                    {mod.title}
                                </span>
                                <span style={{
                                    fontSize: '10px',
                                    color: selectedModule === mod.id ? '#3b82f6' : '#6b7280',
                                    fontWeight: '500',
                                    lineHeight: '1.1',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                }}>
                                    {mod.subtitle}
                                </span>
                                {mod.id === 'calibration-approval' && calibValidity && (() => {
                                    const v = calibValidity;
                                    const b = v.Expired > 0 ? { t: `${v.Expired} Expired`, bg: '#fee2e2', fg: '#991b1b', bd: '#fecaca' }
                                        : v['Due Soon'] > 0 ? { t: `${v['Due Soon']} Due soon`, bg: '#ffedd5', fg: '#9a3412', bd: '#fed7aa' }
                                        : v.Valid > 0 ? { t: 'All valid', bg: '#dcfce7', fg: '#166534', bd: '#bbf7d0' }
                                        : { t: 'Not registered', bg: '#f1f5f9', fg: '#475569', bd: '#e2e8f0' };
                                    return (
                                        <span title={`Valid: ${v.Valid} · Due in 30 days: ${v['Due Soon']} · Expired: ${v.Expired}`} style={{
                                            alignSelf: 'flex-start', background: b.bg, color: b.fg, border: `1px solid ${b.bd}`,
                                            borderRadius: '4px', fontSize: '8.5px', fontWeight: '800', padding: '2px 6px', marginTop: '4px',
                                            textTransform: 'uppercase', letterSpacing: '0.03em', lineHeight: '1'
                                        }}>{b.t}</span>
                                    );
                                })()}
                                {mod.underDevelopment && (
                                    <span style={{
                                        alignSelf: 'flex-start',
                                        background: selectedModule === mod.id ? '#fffbeb' : '#fffbeb',
                                        color: '#b45309',
                                        border: '1px solid #fde68a',
                                        borderRadius: '4px',
                                        fontSize: '8.5px',
                                        fontWeight: '800',
                                        padding: '2px 6px',
                                        marginTop: '4px',
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.03em',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        lineHeight: '1'
                                    }}>
                                        <span style={{ display: 'inline-block', width: '4px', height: '4px', borderRadius: '50%', background: '#b45309' }}></span>
                                        Under Development
                                    </span>
                                )}
                            </div>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginLeft: '6px'
                            }}>
                                {mod.count !== undefined ? (
                                    <span style={{
                                        fontSize: '28px',
                                        fontWeight: '800',
                                        color: selectedModule === mod.id ? '#2563eb' : '#000000',
                                        lineHeight: '1'
                                    }}>
                                        {mod.count}
                                    </span>
                                ) : (
                                    <div style={{
                                        fontSize: '18px',
                                        lineHeight: '1.2',
                                        background: mod.id === 'calibration-approval' ? '#3b82f6' : 'transparent',
                                        padding: mod.id === 'calibration-approval' ? '6px' : '0',
                                        borderRadius: '4px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        {mod.icon}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="fade-in" style={{ marginTop: '16px' }}>
                {renderContent()}
            </div>
        </div>
    );
};

export default VendorDashboard;
