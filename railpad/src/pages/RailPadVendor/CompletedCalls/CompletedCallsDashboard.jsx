import React, { useState, useEffect, useMemo } from 'react';
import inspectionCallService from '../../../services/inspectionCallService';
import {
    Search, FileText, Calendar, Eye,
    Loader2, AlertCircle, CheckCircle2,
    Clock, ClipboardList, Info, X,
    Download, FileCheck, Files, Award
} from 'lucide-react';
import { formatDateDDMMYY } from '../../../utils/dateUtils';
import { generateRailpadCallLetterPDF } from '../../../utils/generateCallLetterPDF';
import {
    generateRailpadPoPDF,
    generateRailpadIcPdf,
    downloadAllCallDocuments
} from '../../../utils/generateDocumentPDFs';
import { generateRailpadAnnexurePDF } from '../../../utils/generateAnnexurePDF';
import { getRailpadAuthToken } from '../../../utils/railpadAnnexureGenerator';
import { API_BASE_URL } from '../../../services/config';
import { downloadMergedIcAndCorrectionSlip } from '../../../services/correctionSlipService';
import RailpadCompletedCallDetailsView from '../../../components/RailpadCompletedCallDetailsView';
import SelectMenu from '../../../components/common/SelectMenu';
import EmptyState from '../../../components/common/EmptyState';

const getCallStatusInfo = (statusStr, actionStr) => {
    const rawStatus = String(statusStr || '').toUpperCase().trim();
    const act = String(actionStr || '').toUpperCase().trim();

    if (rawStatus.includes('CANCEL') || act.includes('CANCEL')) {
        return {
            label: 'CANCELLED',
            bg: '#fee2e2',
            color: '#dc2626',
            border: '#fca5a5',
            icon: <AlertCircle size={12} />
        };
    }
    if (rawStatus.includes('WITHDRAW') || act.includes('WITHDRAW')) {
        return {
            label: 'WITHDRAWN',
            bg: '#fee2e2',
            color: '#991b1b',
            border: '#fca5a5',
            icon: <AlertCircle size={12} />
        };
    }
    if (rawStatus.includes('REJECT') || act.includes('REJECT')) {
        return {
            label: 'REJECTED',
            bg: '#fee2e2',
            color: '#b91c1c',
            border: '#fca5a5',
            icon: <AlertCircle size={12} />
        };
    }

    // SEND CALL TO IBS
    if (
        act.includes('SEND_CALL_TO_IBS') ||
        act.includes('SENT_CALL_TO_IBS') ||
        act.includes('SEND TO IBS') ||
        act.includes('SENT TO IBS') ||
        act.includes('SEND_TO_IBS') ||
        act.includes('SENT_TO_IBS') ||
        act.includes('IBS') ||
        rawStatus.includes('SEND_CALL_TO_IBS') ||
        rawStatus.includes('SENT_CALL_TO_IBS') ||
        rawStatus.includes('SEND TO IBS') ||
        rawStatus.includes('SENT TO IBS') ||
        rawStatus.includes('SEND_TO_IBS') ||
        rawStatus.includes('SENT_TO_IBS') ||
        rawStatus.includes('IBS')
    ) {
        return {
            label: 'Send Call to IBS',
            bg: '#ecfdf5',
            color: '#047857',
            border: '#a7f3d0',
            icon: <CheckCircle2 size={12} />
        };
    }

    // 1. If action is GENERATE_IC / DSC_SIGN_IC / E-SIGN -> Completed - E-Signed
    if (
        act.includes('GENERATE_IC') ||
        act.includes('IC_GENERATION') ||
        act.includes('DSC_SIGN') ||
        act.includes('E_SIGN') ||
        act.includes('ESIGN') ||
        rawStatus === 'GENERATE_IC' ||
        rawStatus === 'IC_GENERATION'
    ) {
        return {
            label: 'Completed - E-Signed',
            bg: '#dcfce7',
            color: '#15803d',
            border: '#86efac',
            icon: <CheckCircle2 size={12} />
        };
    }

    // 2. If action is IC_ISSUE / ISSUE_IC / IC_ISSUED -> Completed - IC Issued
    if (
        act.includes('IC_ISSUE') ||
        act.includes('ISSUE_IC') ||
        act.includes('IC_ISSUED') ||
        rawStatus === 'IC_ISSUE' ||
        rawStatus === 'IC_ISSUED'
    ) {
        return {
            label: 'Completed - IC Issued',
            bg: '#dcfce7',
            color: '#15803d',
            border: '#86efac',
            icon: <CheckCircle2 size={12} />
        };
    }

    // 3. If action is FINISH / COMPLETE / CONFIRM -> Completed
    if (
        act.includes('FINISH') ||
        act.includes('COMPLETE') ||
        act.includes('CONFIRM') ||
        rawStatus === 'COMPLETED' ||
        rawStatus.includes('COMPLETE') ||
        rawStatus.includes('CONFIRM') ||
        rawStatus.includes('APPROVED')
    ) {
        return {
            label: 'Completed',
            bg: '#dcfce7',
            color: '#15803d',
            border: '#86efac',
            icon: <CheckCircle2 size={12} />
        };
    }

    if (rawStatus.includes('PENDING') || rawStatus.includes('PROGRESS') || rawStatus.includes('VERIFY')) {
        return {
            label: (act || rawStatus).replace(/_/g, ' '),
            bg: '#fef9c3',
            color: '#854d0e',
            border: '#fef08a',
            icon: <Clock size={12} />
        };
    }

    return {
        label: (act || rawStatus || 'Completed').replace(/_/g, ' '),
        bg: '#eff6ff',
        color: '#1d4ed8',
        border: '#bfdbfe',
        icon: <CheckCircle2 size={12} />
    };
};

const formatPoSrNo = (call, includeRly = true) => {
    if (!call) return '-';
    const rly = call.scrCode || call.rlyCode || call.rlyShortName;
    let po = String(call.poNo || call.po_no || '').trim();
    let sr = String(call.poSr || call.po_sr || call.poSerialNo || '').trim();
    if (sr && sr.includes('/')) {
        sr = sr.split('/').pop().trim();
    }

    let fullPoSr = po;
    if (sr && sr !== 'null' && sr !== 'undefined' && sr !== '') {
        if (!po.includes('/')) {
            fullPoSr = `${po}/${sr}`;
        } else {
            const parts = po.split('/');
            if (parts.length === 1 || !parts[1] || parts[1] !== sr) {
                fullPoSr = `${parts[0]}/${sr}`;
            }
        }
    }

    if (includeRly && rly) {
        return `${rly} / ${fullPoSr}`;
    }
    return fullPoSr;
};

const isHiddenRailpadCall = (call) => {
    if (!call) return false;
    const combined = [
        call.status,
        call.workflowStatus,
        call.latestAction,
        call.action,
        call.workflowAction,
        call.jobStatus
    ].map(v => String(v || '').trim().toUpperCase()).join(' ');
    return (
        combined.includes('CANCEL') ||
        combined.includes('WITHDRAW') ||
        combined.includes('REJECT')
    );
};

const checkIsSendToIbs = (call) => {
    if (!call || isHiddenRailpadCall(call)) return false;
    if (call.isClosed) return true;
    const combined = [
        call.status,
        call.workflowStatus,
        call.workflow_status,
        call.latestAction,
        call.action,
        call.workflowAction,
        call.jobStatus,
        call.job_status,
        call.callStatus,
        call.call_status,
        call.inspectionStatus,
        call.ibsStatus,
        call.ibs_status
    ].map(v => String(v || '').trim().toUpperCase()).join(' ');
    return (
        combined.includes('SEND_CALL_TO_IBS') ||
        combined.includes('SENT_CALL_TO_IBS') ||
        combined.includes('SENT_TO_IBS') ||
        combined.includes('SEND_TO_IBS') ||
        combined.includes('SEND CALL TO IBS') ||
        combined.includes('CLOSED') ||
        combined.includes('IBS')
    );
};

const getCallUom = (call) => {
    if (!call) return 'Nos.';
    const railPadType = (
        call.railPadType ||
        call.itemDescription ||
        call.poDes ||
        call.itemName ||
        call.item_name ||
        call.drawingNo ||
        call.ncrgrspType ||
        ''
    ).toUpperCase();
    const callNo = (call.callNo || call.call_no || '').toUpperCase();
    const callType = (call.callType || call.inspectionCallType || '').toUpperCase();

    const isNcrgrsp = railPadType.includes('NCRGRSP') || railPadType.includes('NCR');
    const isRppOrRpf = callNo.startsWith('RPP') || callNo.startsWith('RPF') || callType === 'PROCESS' || callType === 'FINAL';

    if (isNcrgrsp && isRppOrRpf) {
        return 'Set';
    }

    return call.uom || 'Nos.';
};

const CompletedCallsDashboard = ({ vendorCode, plantId }) => {
    const [calls, setCalls] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [selectedCall, setSelectedCall] = useState(null);
    const [transitionHistory, setTransitionHistory] = useState([]);
    const [isActionsModalOpen, setIsActionsModalOpen] = useState(false);
    const [showCallDetails, setShowCallDetails] = useState(false);
    const [callDetailsData, setCallDetailsData] = useState(null);
    const [loadingCallDetails, setLoadingCallDetails] = useState(false);
    const [downloadingDoc, setDownloadingDoc] = useState(null);
    const [toast, setToast] = useState(null);
    const [annexureNotification, setAnnexureNotification] = useState(null);

    const [page, setPage] = useState(0);
    const [size, setSize] = useState(5);

    useEffect(() => {
        if (plantId) fetchCalls();
    }, [plantId]);

    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 4500);
    };

    const fetchCalls = async () => {
        try {
            setLoading(true);
            const data = await inspectionCallService.getByPlant(plantId);
            const callList = Array.isArray(data) ? data : (data?.content || []);
            setCalls(callList);
            setError(null);
        } catch (err) {
            console.error("Error fetching completed calls:", err);
            setError("Failed to load completed inspection calls.");
        } finally {
            setLoading(false);
        }
    };

    const isCompletedCall = (call) => {
        const rawStatus = String(call?.status || call?.workflowStatus || '').toUpperCase().trim();
        const act = String(call?.action || call?.latestAction || '').toUpperCase().trim();
        const jb = String(call?.jobStatus || call?.job_status || '').toUpperCase().trim();
        const combined = `${rawStatus} ${act} ${jb}`;

        return (
            combined.includes('WITHDRAW') ||
            combined.includes('CANCEL') ||
            combined.includes('REJECT') ||
            combined.includes('IBS') ||
            combined.includes('CLOSED')
        );
    };

    const filteredCalls = useMemo(() => {
        return calls.filter(call => {
            if (!isCompletedCall(call)) return false;
            if (!search.trim()) return true;
            const q = search.trim().toLowerCase();
            const poSrFormatted = formatPoSrNo(call, true).toLowerCase();
            const callNo = String(call.callNo || call.call_no || '').toLowerCase();
            const poNo = String(call.poNo || call.po_no || '').toLowerCase();
            const itemDesc = String(call.railPadType || call.itemDescription || call.itemName || '').toLowerCase();
            const drawingNo = String(call.drawingNo || '').toLowerCase();
            const caseNo = String(call.caseNo || call.case_no || '').toLowerCase();
            const ieName = String(call.ieAssignedName || call.ieName || call.assigned_to_user || '').toLowerCase();
            const iePhone = String(call.ieContactNo || call.ieMobile || call.mobileNo || call.iePhone || '').toLowerCase();
            const rly = String(call.scrCode || call.rlyCode || call.rlyShortName || '').toLowerCase();
            const icNum = String(call.icNo || call.certificateNo || '').toLowerCase();
            const icDt = String(call.icDate || call.certificateDate || '').toLowerCase();
            const rawStatus = String(call.status || call.workflowStatus || '').toLowerCase();

            return callNo.includes(q) ||
                poNo.includes(q) ||
                poSrFormatted.includes(q) ||
                itemDesc.includes(q) ||
                drawingNo.includes(q) ||
                caseNo.includes(q) ||
                ieName.includes(q) ||
                iePhone.includes(q) ||
                rly.includes(q) ||
                icNum.includes(q) ||
                icDt.includes(q) ||
                rawStatus.includes(q);
        });
    }, [calls, search]);

    const totalPages = Math.ceil(filteredCalls.length / size) || 1;
    const totalElements = filteredCalls.length;

    useEffect(() => {
        if (page >= totalPages && totalPages > 0) {
            setPage(0);
        }
    }, [page, totalPages]);

    const paginatedCalls = useMemo(() => {
        const start = page * size;
        return filteredCalls.slice(start, start + size);
    }, [filteredCalls, page, size]);

    const handleOpenActions = async (call) => {
        setSelectedCall(call);
        setTransitionHistory([]);
        setAnnexureNotification(null);
        setShowCallDetails(false);
        setCallDetailsData(null);
        setIsActionsModalOpen(true);

        try {
            if (call.id) {
                const fullCall = await inspectionCallService.getById(call.id);
                if (fullCall) {
                    setSelectedCall(prev => ({ ...prev, ...fullCall }));
                }
            }
            if (call.callNo) {
                const historyRes = await inspectionCallService.getWorkflowHistory(call.callNo);
                if (historyRes && Array.isArray(historyRes.responseData)) {
                    setTransitionHistory(historyRes.responseData);
                }
            }
        } catch (err) {
            console.warn("Could not fetch full call/workflow details:", err);
        }
    };

    const handleOpenCallDetails = async (call) => {
        const callNo = call?.callNo || call?.call_no || call?.requestId || '';
        setShowCallDetails(true);
        if (!callNo) return;
        setLoadingCallDetails(true);
        try {
            const token = getRailpadAuthToken();
            const headers = { 'Accept': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) };
            const fetchSafe = async (url) => {
                try {
                    const r = await fetch(url, { headers });
                    if (!r.ok) return null;
                    const j = await r.json();
                    return j?.responseData ?? j?.data ?? j;
                } catch {
                    return null;
                }
            };
            const encoded = encodeURIComponent(callNo);
            const isProcess = callNo.toUpperCase().startsWith('RPP-') || String(call?.callType || '').toUpperCase() === 'PROCESS';
            const [callRecord, processCallDetails, processInspect] = await Promise.all([
                fetchSafe(`${API_BASE_URL}/rail-inspection-call/callNo/${encoded}`),
                isProcess ? fetchSafe(`${API_BASE_URL}/rail-inspection-call/process/${encoded}`) : Promise.resolve(null),
                isProcess ? fetchSafe(`${API_BASE_URL}/rail-inspection-call/process/inspect/${encoded}`) : Promise.resolve(null),
            ]);
            setCallDetailsData({ callRecord, processCallDetails, processInspect });
        } finally {
            setLoadingCallDetails(false);
        }
    };

    // ── Document Handlers ──
    const handleDownloadPo = async (call) => {
        try {
            setDownloadingDoc('po');
            setAnnexureNotification(null);
            showToast('info', `Preparing PO document for PO No: ${call.poNo}...`);
            await generateRailpadPoPDF(call, true);
            showToast('success', `Purchase Order PDF downloaded successfully!`);
        } catch (err) {
            console.error("Error downloading PO PDF:", err);
            setAnnexureNotification({ type: 'warning', message: "Failed to download PO document." });
        } finally {
            setDownloadingDoc(null);
        }
    };

    const handleDownloadCallLetter = async (call) => {
        try {
            setDownloadingDoc('call_letter');
            setAnnexureNotification(null);
            showToast('info', `Generating official Call Letter PDF for ${call.callNo}...`);
            await generateRailpadCallLetterPDF(call, true);
            showToast('success', `Call Letter PDF downloaded successfully!`);
        } catch (err) {
            console.error("Error downloading Call Letter PDF:", err);
            setAnnexureNotification({ type: 'warning', message: "Failed to generate Call Letter PDF." });
        } finally {
            setDownloadingDoc(null);
        }
    };

    const handleDownloadAnnexures = async (call) => {
        if (!checkIsSendToIbs(call)) {
            setAnnexureNotification({ type: 'warning', message: 'Annexures are only available for calls with status Send Call to IBS.' });
            return;
        }
        try {
            setDownloadingDoc('annexures');
            const callNo = call?.callNo || call?.call_no || call?.requestId || '';
            setAnnexureNotification(null);
            showToast('info', `Preparing Annexures PDF for Call No: ${callNo}...`);
            await generateRailpadAnnexurePDF(call, true);
            showToast('success', `Annexures PDF downloaded successfully!`);
        } catch (err) {
            console.error("Error downloading Annexures PDF:", err);
            const fallbackCallNo = call?.callNo || call?.call_no || call?.requestId || '';
            const msg = err.message || `Annexure could not find for call no : ${fallbackCallNo}`;
            setAnnexureNotification({ type: 'warning', message: msg });
        } finally {
            setDownloadingDoc(null);
        }
    };

    const handleDownloadIC = async (call) => {
        if (!call || !checkIsSendToIbs(call)) {
            setAnnexureNotification({ type: 'warning', message: 'Inspection Certificate (IC) is only available for calls with status Send Call to IBS.' });
            return;
        }

        try {
            setDownloadingDoc('ic');
            setAnnexureNotification(null);
            showToast('info', `Fetching e-signed Inspection Certificate for ${call.callNo}...`);
            await generateRailpadIcPdf(call, true);
            showToast('success', `Inspection Certificate (IC) PDF downloaded successfully!`);
        } catch (err) {
            console.error("Error downloading IC PDF:", err);
            setAnnexureNotification({ type: 'warning', message: "Failed to download Inspection Certificate PDF." });
        } finally {
            setDownloadingDoc(null);
        }
    };

    const handleDownloadMerged = async (call) => {
        if (!call) return;
        const callNo = call?.callNo || call?.call_no || call?.requestId || '';
        if (!callNo) {
            setAnnexureNotification({ type: 'warning', message: 'Call number not found.' });
            return;
        }
        try {
            setDownloadingDoc('merged_ic');
            setAnnexureNotification(null);
            showToast('info', `Checking Correction Slips for ${callNo}...`);
            const success = await downloadMergedIcAndCorrectionSlip(callNo, {
                onNotFound: (msg) => {
                    const displayMsg = msg || 'No correction slip has been found this call';
                    setAnnexureNotification({ type: 'warning', message: displayMsg });
                }
            });
            if (success) {
                showToast('success', 'IC & Correction Slips PDF downloaded successfully!');
                setAnnexureNotification(null);
            }
        } catch (err) {
            console.error('Error downloading merged IC & correction slips:', err);
            const msg = err.message || 'No correction slip has been found this call';
            if (msg.includes('No correction slip') || msg.includes('404')) {
                setAnnexureNotification({ type: 'warning', message: 'No correction slip has been found this call' });
            } else {
                setAnnexureNotification({ type: 'warning', message: msg });
            }
        } finally {
            setDownloadingDoc(null);
        }
    };

    const handleDownloadAll = async (call) => {
        const isSendToIbs = checkIsSendToIbs(call);
        try {
            setDownloadingDoc('all');
            if (isSendToIbs) {
                showToast('info', `Downloading all available documents (Call Letter, PO, Annexures, IC)...`);
                await downloadAllCallDocuments(call);
                showToast('success', `All documents downloaded successfully!`);
            } else {
                showToast('info', `Downloading available documents (Call Letter & PO). IC and Annexures are available only for Send Call to IBS calls.`);
                await generateRailpadCallLetterPDF(call, true);
                await new Promise(r => setTimeout(r, 600));
                await generateRailpadPoPDF(call, true);
                showToast('success', `Call Letter & Purchase Order downloaded successfully!`);
            }
        } catch (err) {
            console.error("Error downloading documents:", err);
            showToast('error', "Failed to download documents.");
        } finally {
            setDownloadingDoc(null);
        }
    };

    const isCurrentSendToIbs = checkIsSendToIbs(selectedCall);

    const SkeletonRow = () => (
        <div style={{
            display: 'flex', gap: '16px', padding: '16px', background: '#fff',
            borderRadius: '12px', border: '1px solid #f1f5f9', marginBottom: '12px',
            animation: 'pulse 1.5s infinite ease-in-out'
        }}>
            <div style={{ width: '48px', height: '48px', background: '#f1f5f9', borderRadius: '8px' }}></div>
            <div style={{ flex: 1 }}>
                <div style={{ width: '120px', height: '14px', background: '#f1f5f9', borderRadius: '4px', marginBottom: '8px' }}></div>
                <div style={{ width: '200px', height: '10px', background: '#f1f5f9', borderRadius: '4px' }}></div>
            </div>
            <div style={{ width: '80px', height: '32px', background: '#f1f5f9', borderRadius: '20px' }}></div>
        </div>
    );

    if (loading) {
        return (
            <div className="fade-in">
                <style>{`
                    @keyframes pulse {
                        0% { opacity: 0.6; }
                        50% { opacity: 1; }
                        100% { opacity: 0.6; }
                    }
                `}</style>
                <div style={{ marginBottom: '24px' }}>
                    <div style={{ width: '200px', height: '24px', background: '#f1f5f9', borderRadius: '6px', marginBottom: '8px', animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                    <div style={{ width: '300px', height: '14px', background: '#f1f5f9', borderRadius: '6px', animation: 'pulse 1.5s infinite ease-in-out' }}></div>
                </div>
                {[1, 2, 3, 4, 5].map(i => <SkeletonRow key={i} />)}
            </div>
        );
    }

    return (
        <div className="fade-in">
            <style>{`
                .cc-table tbody tr { transition: background-color 150ms cubic-bezier(0.2,0,0,1); }
                .cc-table tbody tr:hover { background: #f8fafc; }
                .cc-view-btn { min-height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid #e2e8f0; background: #fff; color: #0f172a;
                  font-size: 13px; font-weight: 500; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;
                  transition: background-color 150ms cubic-bezier(0.2,0,0,1), border-color 150ms cubic-bezier(0.2,0,0,1), transform 150ms cubic-bezier(0.2,0,0,1); }
                .cc-view-btn:hover { background: #f8fafc; border-color: #cbd5e1; }
                .cc-action-card { border: 1px solid #e2e8f0; transition: border-color 150ms cubic-bezier(0.2,0,0,1), background-color 150ms cubic-bezier(0.2,0,0,1), transform 150ms cubic-bezier(0.2,0,0,1); }
                .cc-action-card:hover { border-color: #cbd5e1; background: #f8fafc !important; }
                .cc-view-btn:active, .cc-action-card:active { transform: scale(.98); }
                .cc-view-btn:focus-visible, .cc-action-card:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
                .cc-search input:focus-visible { outline: none; border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, .15); }
                @media (max-width: 640px) { .cc-search, .cc-search input { width: 100% !important; } }
                @media (prefers-reduced-motion: reduce) { .cc-table tbody tr, .cc-view-btn, .cc-action-card { transition: none; } }
            `}</style>
            {/* Toast Notification */}
            {toast && (
                <div style={{
                    position: 'fixed', top: 20, right: 24, zIndex: 11000,
                    padding: '12px 16px', borderRadius: 12, width: 'min(420px, calc(100vw - 48px))', boxSizing: 'border-box',
                    background: '#fff', border: '1px solid #e2e8f0', color: '#1e293b', fontSize: 14,
                    display: 'flex', alignItems: 'flex-start', gap: 12,
                    boxShadow: '0 10px 30px rgba(15, 23, 42, 0.10)'
                }} role="status">
                    {toast.type === 'success' && <CheckCircle2 size={18} strokeWidth={1.5} style={{ color: '#16a34a', flexShrink: 0, marginTop: 1 }} aria-hidden="true" />}
                    {toast.type === 'error' && <AlertCircle size={18} strokeWidth={1.5} style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} aria-hidden="true" />}
                    {toast.type === 'warning' && <AlertCircle size={18} strokeWidth={1.5} style={{ color: '#d97706', flexShrink: 0, marginTop: 1 }} aria-hidden="true" />}
                    {toast.type === 'info' && <Info size={18} strokeWidth={1.5} style={{ color: '#2563eb', flexShrink: 0, marginTop: 1 }} aria-hidden="true" />}
                    <span>{toast.message}</span>
                </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap', marginBottom: '16px' }}>
                <div>
                    <h2 style={{ fontSize: '20px', fontWeight: 600, color: '#0f172a', margin: 0 }}>Completed Calls</h2>
                    <p style={{ color: '#64748b', fontSize: '13px', margin: '4px 0 0' }}>Finished inspections, with their certificates and documents to download</p>
                </div>

                <div className="cc-search" style={{ position: 'relative' }}>
                    <Search style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} size={16} strokeWidth={1.5} aria-hidden="true" />
                    <input
                        type="search"
                        aria-label="Search calls"
                        placeholder="Call no., PO no., IC or drawing"
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(0);
                        }}
                        style={{
                            height: '40px', padding: '0 12px 0 36px', boxSizing: 'border-box',
                            borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff',
                            width: '320px', maxWidth: '100%', fontSize: '14px'
                        }}
                    />
                </div>
            </div>

            {error ? (
                <div role="alert" style={{ padding: '32px 16px', textAlign: 'center', background: '#fff', borderRadius: '12px', border: '1px solid #fecaca', color: '#475569' }}>
                    <AlertCircle style={{ marginBottom: '8px', color: '#dc2626' }} size={24} strokeWidth={1.5} aria-hidden="true" />
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: '#0f172a' }}>Could not load your calls</h3>
                    <p style={{ margin: '4px 0 0', fontSize: '13px' }}>{error}</p>
                    <button type="button" className="btn-secondary" onClick={fetchCalls} style={{ marginTop: '16px' }}>Try again</button>
                </div>
            ) : filteredCalls.length === 0 ? (
                <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                    <EmptyState icon={ClipboardList}
                        title={search ? 'No calls match your search' : 'No completed calls yet'}
                        hint={search ? 'Try another call, PO, IC or drawing number' : 'Calls appear here once their inspection is finished'} />
                </div>
            ) : (
                <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                    <div style={{ overflowX: 'auto' }}>
                    <table className="cc-table" style={{ width: '100%', minWidth: '980px', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead>
                            <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                                <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: 500, color: '#64748b' }}>Call</th>
                                <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: 500, color: '#64748b' }}>PO Reference</th>
                                <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: 500, color: '#64748b' }}>Item</th>
                                <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: 500, color: '#64748b' }}>Accepted qty</th>
                                <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: 500, color: '#64748b' }}>IC no. and date</th>
                                <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: 500, color: '#64748b' }}>Status</th>
                                <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: 500, color: '#64748b', textAlign: 'right' }}>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedCalls.map((call, idx) => {
                                const statusInfo = getCallStatusInfo(call.status || call.workflowStatus, call.latestAction || call.action || call.workflowAction);
                                const isWithdrawnOrRejected = call.status?.toUpperCase()?.includes('WITHDRAW') || call.status?.toUpperCase()?.includes('REJECT') || call.status?.toUpperCase()?.includes('CANCEL');
                                const isIbsOrComplete = !isWithdrawnOrRejected && (call.status?.toUpperCase()?.includes('IBS') || call.status?.toUpperCase()?.includes('COMPLET') || call.workflowStatus?.toUpperCase()?.includes('IBS') || call.workflowStatus?.toUpperCase()?.includes('COMPLET'));
                                const acceptedVal = isWithdrawnOrRejected ? 0 : (call.acceptedQty ?? (isIbsOrComplete ? (call.offeredQty ?? call.totalQty ?? 0) : 0));
                                const icNum = (!isWithdrawnOrRejected && (isIbsOrComplete || call.icNo || call.certificateNo)) ? (call.icNo || call.certificateNo || (call.callNo ? `N/${call.callNo}/ARV` : null)) : null;
                                const icDt = !isWithdrawnOrRejected ? (call.icDate || call.certificateDate || (icNum ? (call.updatedAt || call.inspectionDate || call.callDate || call.createdAt) : null)) : null;

                                return (
                                    <tr key={call.id || idx} style={{ borderBottom: idx === paginatedCalls.length - 1 ? 'none' : '1px solid #f1f5f9' }}>
                                        <td style={{ padding: '16px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#f1f5f9', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                    <FileText size={16} strokeWidth={1.5} aria-hidden="true" />
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: 500, color: '#0f172a', fontSize: '14px', whiteSpace: 'nowrap' }}>{call.callNo || 'N/A'}</div>
                                                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                                        {formatDateDDMMYY(call.inspectionDate || call.callDate || call.createdAt)}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td style={{ padding: '16px' }}>
                                            <div style={{ color: '#334155', fontSize: '13px', fontVariantNumeric: 'tabular-nums' }}>
                                                {formatPoSrNo(call, true)}
                                            </div>
                                        </td>
                                        <td style={{ padding: '16px' }}>
                                            <div style={{ fontWeight: 500, color: '#0f172a', fontSize: '13px', whiteSpace: 'nowrap' }}>{call.railPadType || call.itemDescription || 'Rail Pad'}</div>
                                        </td>
                                        <td style={{ padding: '16px' }}>
                                            <div style={{ fontWeight: 500, color: '#0f172a', fontSize: '13px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                                                {Number(acceptedVal).toLocaleString()} <span style={{ color: '#64748b', fontWeight: 400 }}>{getCallUom(call)}</span>
                                            </div>
                                        </td>
                                        <td style={{ padding: '16px' }}>
                                            {icNum ? (
                                                <div>
                                                    <div style={{ fontWeight: 500, color: '#0f172a', fontSize: '13px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{icNum}</div>
                                                    {icDt && (
                                                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                                            {formatDateDDMMYY(icDt)}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <span style={{ color: '#94a3b8', fontSize: '13px' }}>—</span>
                                            )}
                                        </td>
                                        <td style={{ padding: '16px' }}>
                                            <div style={{
                                                display: 'inline-flex', alignItems: 'center', gap: '6px',
                                                padding: '2px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 500, whiteSpace: 'nowrap',
                                                background: statusInfo.bg, color: statusInfo.color
                                            }}>
                                                {statusInfo.icon} {statusInfo.label}
                                            </div>
                                        </td>
                                        <td style={{ padding: '16px', textAlign: 'right' }}>
                                            <button
                                                onClick={() => handleOpenActions(call)}
                                                type="button"
                                                className="cc-view-btn"
                                            >
                                                <Eye size={16} strokeWidth={1.5} aria-hidden="true" /> View
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    </div>

                    {/* Pagination Controls */}
                    {totalElements > 0 && (
                        <div style={{
                            padding: '16px 24px', background: '#f8fafc',
                            borderTop: '1px solid #e2e8f0',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            fontSize: '13px', color: '#64748b', flexWrap: 'wrap', gap: '12px'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                                <div>
                                    Showing page <strong style={{ color: '#0f172a' }}>{page + 1}</strong> of <strong style={{ color: '#0f172a' }}>{totalPages || 1}</strong>
                                    <span style={{ marginLeft: 8 }}>({totalElements} total calls)</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <label htmlFor="pageSize" style={{ fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: 600 }}>Rows per page:</label>
                                    <SelectMenu
                                        width="96px"
                                        id="pageSize"
                                        value={size}
                                        onChange={(e) => {
                                            setSize(Number(e.target.value));
                                            setPage(0);
                                        }}
                                        style={{
                                            padding: '6px 10px', borderRadius: '8px',
                                            border: '1px solid #cbd5e1', background: '#fff',
                                            color: '#0f172a', fontSize: '13px', fontWeight: 600,
                                            outline: 'none', cursor: 'pointer', minWidth: '60px'
                                        }}
                                    >
                                        {[5, 10, 15, 20, 25].map(opt => (
                                            <option key={opt} value={opt}>{opt}</option>
                                        ))}
                                    </SelectMenu>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                    onClick={() => setPage(p => Math.max(0, p - 1))}
                                    disabled={page === 0}
                                    style={{
                                        padding: '6px 12px', borderRadius: '6px',
                                        border: '1px solid #e2e8f0', background: '#fff',
                                        color: page === 0 ? '#cbd5e1' : '#475569',
                                        cursor: page === 0 ? 'not-allowed' : 'pointer', fontWeight: 600,
                                        transition: 'all 0.2s'
                                    }}
                                >Previous</button>
                                <button
                                    onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                                    disabled={page >= totalPages - 1 || totalPages <= 1}
                                    style={{
                                        padding: '6px 12px', borderRadius: '6px',
                                        border: '1px solid #e2e8f0', background: '#fff',
                                        color: (page >= totalPages - 1 || totalPages <= 1) ? '#cbd5e1' : '#475569',
                                        cursor: (page >= totalPages - 1 || totalPages <= 1) ? 'not-allowed' : 'pointer', fontWeight: 600,
                                        transition: 'all 0.2s'
                                    }}
                                >Next</button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ============ ACTIONS & DOCUMENTS POPUP MODAL ============ */}
            {isActionsModalOpen && selectedCall && (() => {
                const isWithdrawnCall = `${selectedCall.status || ''} ${selectedCall.workflowStatus || ''} ${selectedCall.latestAction || selectedCall.action || ''}`.toUpperCase().includes('WITHDRAW');
                const modalStatus = getCallStatusInfo(selectedCall.status || selectedCall.workflowStatus, selectedCall.latestAction || selectedCall.action || selectedCall.workflowAction);
                const icNumberVal = !isWithdrawnCall
                    ? (selectedCall.icNo || selectedCall.icNumber || selectedCall.certificateNo || (isCurrentSendToIbs && selectedCall.callNo ? `N/${selectedCall.callNo}/ARV` : '-'))
                    : '-';

                const ActionCard = ({ title, loading: cardLoading, icon, onClick, colors, tooltip }) => (
                    <button
                        type="button"
                        onClick={onClick}
                        title={tooltip}
                        style={{
                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px',
                            padding: '16px 12px', background: '#fff',
                            borderRadius: '12px', cursor: cardLoading ? 'wait' : 'pointer',
                            width: '100%', minHeight: '104px'
                        }}
                        className="cc-action-card"
                    >
                        <div style={{
                            background: colors.bg1, padding: '10px', borderRadius: '50%', color: colors.iconColor,
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            {cardLoading ? <Loader2 size={20} className="animate-spin" /> : icon}
                        </div>
                        <span style={{ fontWeight: 500, color: '#0f172a', fontSize: '13px', textAlign: 'center', lineHeight: 1.3 }}>
                            {title}
                        </span>
                    </button>
                );

                return (
                    <div style={{
                        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)',
                        zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        padding: '20px'
                    }} onClick={() => { setIsActionsModalOpen(false); setShowCallDetails(false); }}>
                        <div style={{
                            background: '#ffffff', borderRadius: '16px', maxWidth: '1020px', width: '95%',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                            position: 'relative', border: '1px solid #e2e8f0', overflow: 'hidden',
                            maxHeight: '90vh', display: 'flex', flexDirection: 'column'
                        }} onClick={(e) => e.stopPropagation()}>
                            {/* Modal Header */}
                            <div style={{
                                padding: '18px 24px',
                                background: '#fff',
                                borderBottom: '1px solid #e2e8f0',
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0
                            }}>
                                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                    <ClipboardList size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: '#64748b', flexShrink: 0 }} /> Call {selectedCall.callNo}
                                </h3>
                                <button type="button" aria-label="Close" onClick={() => { setIsActionsModalOpen(false); setShowCallDetails(false); }} style={{
                                    background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px',
                                    width: '32px', height: '32px', display: 'flex', alignItems: 'center',
                                    justifyContent: 'center', cursor: 'pointer', color: '#64748b', transition: 'all 0.2s'
                                }}>
                                    <X size={18} />
                                </button>
                            </div>

                            <div style={{ padding: '24px', overflowY: 'auto' }}>
                                {showCallDetails ? (
                                    <RailpadCompletedCallDetailsView
                                        call={selectedCall}
                                        details={callDetailsData}
                                        loading={loadingCallDetails}
                                        transitionHistory={transitionHistory}
                                        onBack={() => setShowCallDetails(false)}
                                        formatDate={formatDateDDMMYY}
                                    />
                                ) : (
                                    <>
                                        {/* Top 6-field Symmetrical Summary Box */}
                                        <div style={{
                                            background: '#f8fafc',
                                            border: '1px solid #e2e8f0',
                                            borderRadius: '12px',
                                            padding: '20px',
                                            marginBottom: '20px',
                                            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
                                        }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px' }}>
                                                <div>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', marginBottom: '4px' }}>CALL NUMBER</div>
                                                    <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{selectedCall.callNo || '-'}</div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', marginBottom: '4px' }}>PO NUMBER</div>
                                                    <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{formatPoSrNo(selectedCall, false)}</div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', marginBottom: '4px' }}>IC NUMBER</div>
                                                    <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{icNumberVal}</div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', marginBottom: '4px' }}>COMPLETION DATE</div>
                                                    <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{formatDateDDMMYY(selectedCall.icDate || selectedCall.updatedAt || selectedCall.inspectionDate)}</div>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', marginBottom: '4px' }}>STATUS</div>
                                                    <span style={{
                                                        display: 'inline-flex', alignItems: 'center', gap: '6px',
                                                        background: modalStatus.bg, color: modalStatus.color, border: `1px solid ${modalStatus.border}`,
                                                        padding: '4px 12px', borderRadius: '20px', fontSize: '12.5px', fontWeight: 700
                                                    }}>
                                                        {modalStatus.icon} {modalStatus.label}
                                                    </span>
                                                </div>
                                                <div>
                                                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', marginBottom: '4px' }}>QTY OFFERED / ACCEPTED</div>
                                                    <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                                                        {Number(selectedCall.offeredQty ?? selectedCall.totalQty ?? selectedCall.orderedQty ?? 0).toLocaleString()} / {Number(selectedCall.acceptedQty ?? selectedCall.qtyAcceptedTillNow ?? selectedCall.totalQty ?? 0).toLocaleString()} <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#64748b' }}>({getCallUom(selectedCall)})</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Single Notification Banner (no duplicate!) */}
                                        {annexureNotification && (
                                            <div style={{
                                                background: annexureNotification.type === 'warning' ? '#fffbeb' : '#f0fdf4',
                                                border: `1.5px solid ${annexureNotification.type === 'warning' ? '#fde68a' : '#bbf7d0'}`,
                                                color: annexureNotification.type === 'warning' ? '#92400e' : '#166534',
                                                borderRadius: '12px', padding: '12px 16px', marginBottom: '18px',
                                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                                gap: '12px', fontSize: '13.5px', fontWeight: 600
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <AlertCircle size={18} color={annexureNotification.type === 'warning' ? '#d97706' : '#16a34a'} />
                                                    <span>{annexureNotification.message}</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setAnnexureNotification(null)}
                                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: '2px', display: 'flex' }}
                                                    title="Dismiss"
                                                >
                                                    <X size={16} />
                                                </button>
                                            </div>
                                        )}

                                        {/* Actions & Documents Header */}
                                        <h4 style={{ margin: '0 0 16px', fontSize: '17px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span style={{ color: '#3b82f6' }}>⚡</span> Actions & Documents
                                        </h4>

                                        {/* Unified Single-Row Action Cards Grid */}
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))', gap: '12px' }}>
                                            <ActionCard
                                                title="PO & MA"
                                                loading={downloadingDoc === 'po'}
                                                icon={<FileText size={20} />}
                                                colors={{ bg1: '#faf5ff', bg2: '#f3e8ff', border: '#e9d5ff', iconColor: '#a855f7', textColor: '#9333ea', shadow1: 'rgba(168, 85, 247, 0.2)', shadow2: 'rgba(168, 85, 247, 0.1)' }}
                                                onClick={() => handleDownloadPo(selectedCall)}
                                            />
                                            <ActionCard
                                                title="Call Details"
                                                icon={<Eye size={20} />}
                                                colors={{ bg1: '#eff6ff', bg2: '#dbeafe', border: '#bfdbfe', iconColor: '#3b82f6', textColor: '#1d4ed8', shadow1: 'rgba(59, 130, 246, 0.2)', shadow2: 'rgba(59, 130, 246, 0.1)' }}
                                                onClick={() => handleOpenCallDetails(selectedCall)}
                                            />
                                            {!isWithdrawnCall && (
                                                <ActionCard
                                                    title="Call Letter"
                                                    loading={downloadingDoc === 'call_letter'}
                                                    icon={<Download size={20} />}
                                                    colors={{ bg1: '#ecfeff', bg2: '#cffafe', border: '#a5f3fc', iconColor: '#06b6d4', textColor: '#0891b2', shadow1: 'rgba(6, 182, 212, 0.2)', shadow2: 'rgba(6, 182, 212, 0.1)' }}
                                                    onClick={() => handleDownloadCallLetter(selectedCall)}
                                                />
                                            )}
                                            {!isWithdrawnCall && isCurrentSendToIbs && (
                                                <>
                                                    <ActionCard
                                                        title="IC"
                                                        loading={downloadingDoc === 'ic'}
                                                        icon={<FileCheck size={20} />}
                                                        colors={{ bg1: '#ecfdf5', bg2: '#d1fae5', border: '#a7f3d0', iconColor: '#10b981', textColor: '#059669', shadow1: 'rgba(16, 185, 129, 0.2)', shadow2: 'rgba(16, 185, 129, 0.1)' }}
                                                        onClick={() => handleDownloadIC(selectedCall)}
                                                        tooltip="Download e-signed Inspection Certificate"
                                                    />
                                                    <ActionCard
                                                        title="Annexures"
                                                        loading={downloadingDoc === 'annexures'}
                                                        icon={<FileText size={20} />}
                                                        colors={{ bg1: '#eef2ff', bg2: '#e0e7ff', border: '#c7d2fe', iconColor: '#6366f1', textColor: '#4f46e5', shadow1: 'rgba(99, 102, 241, 0.2)', shadow2: 'rgba(99, 102, 241, 0.1)' }}
                                                        onClick={() => handleDownloadAnnexures(selectedCall)}
                                                        tooltip="Download Inspection Activity Report & Test Annexures"
                                                    />
                                                    <ActionCard
                                                        title="IC & Correction Slips"
                                                        loading={downloadingDoc === 'merged_ic'}
                                                        icon={<Files size={20} />}
                                                        colors={{ bg1: '#f0fdfa', bg2: '#ccfbf1', border: '#99f6e4', iconColor: '#0d9488', textColor: '#0f766e', shadow1: 'rgba(13, 148, 136, 0.2)', shadow2: 'rgba(13, 148, 136, 0.1)' }}
                                                        onClick={() => handleDownloadMerged(selectedCall)}
                                                        tooltip="Download Merged IC and Correction Slips"
                                                    />
                                                </>
                                            )}
                                            <ActionCard
                                                title="Download All"
                                                loading={downloadingDoc === 'all'}
                                                icon={<Download size={20} />}
                                                colors={{ bg1: '#f0fdf4', bg2: '#dcfce7', border: '#bbf7d0', iconColor: '#22c55e', textColor: '#16a34a', shadow1: 'rgba(34, 197, 94, 0.2)', shadow2: 'rgba(34, 197, 94, 0.1)' }}
                                                onClick={() => handleDownloadAll(selectedCall)}
                                            />
                                        </div>

                                        {!isCurrentSendToIbs && (
                                            <div style={{
                                                marginTop: '16px', padding: '12px 16px', background: '#f8fafc',
                                                border: '1px solid #e2e8f0', borderRadius: '10px', color: '#475569',
                                                fontSize: '13px', fontWeight: 600
                                            }}>
                                                {isWithdrawnCall
                                                    ? 'Since this call has been withdrawn, Call Letter, IC, and Annexures are not generated.'
                                                    : <>IC and Annexures are only available when status is <strong>Send Call to IBS</strong>.</>}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
};

export default CompletedCallsDashboard;
