import React, { useState, useEffect, useMemo } from 'react';
import { apiService, BASE_URL, getAuthHeaders } from '../../services/api';
import { generateSleeperAnnexuresPDF } from '../../utils/generateSleeperAnnexures';
import { generateCallLetterPDF } from '../../utils/generateCallLetterPDF';
import { downloadMergedIcAndCorrectionSlip } from '../../services/correctionSlipService';
import SleeperCallDetailsView from '../../components/SleeperCallDetailsView';
import { isAzureBlobUrl, fetchStoredFile } from '../../services/storedFileService';

// Native SVG Icons to ensure 100% React 19 compatibility
const SearchIcon = ({ size = 18, color = '#94a3b8' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
);

const FileTextIcon = ({ size = 20, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <line x1="10" y1="9" x2="8" y2="9" />
    </svg>
);

const CalendarIcon = ({ size = 12, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
);

const EyeIcon = ({ size = 16, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
        <circle cx="12" cy="12" r="3" />
    </svg>
);

const AlertCircleIcon = ({ size = 12, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
);

const CheckCircleIcon = ({ size = 12, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
);

const ClockIcon = ({ size = 12, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
    </svg>
);

const AwardIcon = ({ size = 16, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="7" />
        <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
    </svg>
);

const ClipboardListIcon = ({ size = 64, color = '#94a3b8' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
        <path d="M12 11h4" />
        <path d="M12 16h4" />
        <path d="M8 11h.01" />
        <path d="M8 16h.01" />
    </svg>
);

const DownloadIcon = ({ size = 16, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
);

const ExternalLinkIcon = ({ size = 16, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        <polyline points="15 3 21 3 21 9" />
        <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
);

const XCloseIcon = ({ size = 18, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
);

const LoaderIcon = ({ size = 18, color = 'currentColor', className = '' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} style={{ animation: 'spin 1s linear infinite' }}>
        <line x1="12" y1="2" x2="12" y2="6" />
        <line x1="12" y1="18" x2="12" y2="22" />
        <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" />
        <line x1="16.24" y1="16.24" x2="19.07" y2="19.07" />
        <line x1="2" y1="12" x2="6" y2="12" />
        <line x1="18" y1="12" x2="22" y2="12" />
        <line x1="4.93" y1="19.07" x2="7.76" y2="16.24" />
        <line x1="16.24" y1="7.76" x2="19.07" y2="4.93" />
    </svg>
);

const InfoIcon = ({ size = 18, color = '#fff' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="16" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
);

const isHiddenSleeperCall = (c) => {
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
        combined.includes('REJECT')
    );
};

const getCallUom = (call) => {
    if (call?.uom && String(call.uom).trim() !== '') {
        const u = String(call.uom).trim();
        return u.toUpperCase().includes('SET') ? 'Set' : u;
    }
    if (call?.unit && String(call.unit).trim() !== '') {
        const u = String(call.unit).trim();
        return u.toUpperCase().includes('SET') ? 'Set' : u;
    }
    const st = (call?.sleeperType || call?.productType || '').toUpperCase();
    if (st.includes('SET') || st.includes('PNC') || st.includes('TURNOUT') || st.includes('4218') || st.includes('4865') || st.includes('9790') || st.includes('4732') || st.includes('DERAIL')) {
        return 'Set';
    }
    return 'Nos.';
};

const isTerminalCompletedCall = (c) => {
    if (!c) return false;
    if (isHiddenSleeperCall(c)) return true;
    if (c.isClosed) return true;
    const combined = [
        c?.status,
        c?.workflowStatus,
        c?.workflow_status,
        c?.latestAction,
        c?.action,
        c?.rawStatus,
        c?.jobStatus,
        c?.job_status,
        c?.ibsStatus,
        c?.ibs_status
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

const isSendCallToIbsCall = (c) => {
    if (!c || isHiddenSleeperCall(c)) return false;
    if (c.isClosed) return true;
    const combined = [
        c?.status,
        c?.workflowStatus,
        c?.workflow_status,
        c?.latestAction,
        c?.action,
        c?.rawStatus,
        c?.jobStatus,
        c?.job_status,
        c?.ibsStatus,
        c?.ibs_status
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

const getCallStatusInfo = (statusStr, actionStr, jobStatusStr) => {
    const raw = String(actionStr || jobStatusStr || statusStr || '').trim();
    const combined = [actionStr, jobStatusStr, statusStr]
        .map(v => String(v || '').toUpperCase().trim())
        .join(' ');
    if (combined.includes('CANCEL')) {
        return {
            label: 'Cancelled',
            bg: '#fef2f2',
            color: '#b91c1c',
            border: '#fca5a5',
            dot: '#ef4444',
            type: 'cancel'
        };
    }
    if (combined.includes('WITHDRAW')) {
        return {
            label: 'Withdrawn',
            bg: '#fef2f2',
            color: '#991b1b',
            border: '#fecaca',
            dot: '#dc2626',
            type: 'withdraw'
        };
    }
    if (combined.includes('REJECT')) {
        return {
            label: 'Rejected',
            bg: '#fef2f2',
            color: '#b91c1c',
            border: '#fca5a5',
            dot: '#ef4444',
            type: 'reject'
        };
    }
    if (combined.includes('IBS')) {
        return {
            label: 'Send Call to IBS',
            bg: '#eff6ff',
            color: '#1d4ed8',
            border: '#bfdbfe',
            dot: '#3b82f6',
            type: 'ibs'
        };
    }
    if (combined.includes('DSC_SIGN') || combined.includes('E_SIGN') || combined.includes('ESIGN')) {
        return {
            label: 'Completed - E-Signed',
            bg: '#ecfdf5',
            color: '#047857',
            border: '#a7f3d0',
            dot: '#10b981',
            type: 'completed'
        };
    }
    if (combined.includes('IC_ISSUE') || combined.includes('GENERATE_IC') || combined.includes('IC ISSUE')) {
        return {
            label: 'Completed - IC Issued',
            bg: '#f0fdf4',
            color: '#15803d',
            border: '#bbf7d0',
            dot: '#22c55e',
            type: 'completed'
        };
    }
    return {
        label: raw || 'Completed',
        bg: '#f1f5f9',
        color: '#334155',
        border: '#cbd5e1',
        dot: '#64748b',
        type: 'completed'
    };
};

const formatDateDDMMYY = (val) => {
    if (!val) return 'N/A';
    try {
        if (typeof val === 'string') {
            const s = val.trim();
            // Already dd/mm/yyyy (vendor-calls API) - normalise padding only
            const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
            if (dmy) return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`;
            // ISO yyyy-mm-dd[Thh:mm...]
            const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
        }
        const d = new Date(val);
        if (!isNaN(d.getTime())) {
            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            return `${day}/${month}/${d.getFullYear()}`;
        }
    } catch (e) { }
    return String(val);
};

const formatPoSrNo = (call) => {
    if (!call) return '-';
    const rly = call.rlyShortName || call.scrCode || call.rlyCode;
    let po = String(call.poNo || '').trim();
    let sr = String(call.poSr || call.srNo || '').trim();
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

    if (rly) {
        return `${rly} / ${fullPoSr}`;
    }
    return fullPoSr || 'N/A';
};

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

const getEffectivePlantId = (propPlantId) => {
    if (propPlantId) return propPlantId;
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

const CallsCompletedDashboard = ({ plantId: propPlantId, initialCalls, onRefresh }) => {
    const [calls, setCalls] = useState(initialCalls || []);
    const [loading, setLoading] = useState(initialCalls === undefined || initialCalls === null);
    const [error, setError] = useState(null);
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(0);
    const [size, setSize] = useState(5);
    const [toast, setToast] = useState(null);

    const plantId = getEffectivePlantId(propPlantId);

    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => setToast(null), 4000);
    };

    const fetchCompletedCalls = async () => {
        try {
            setLoading(true);
            setError(null);
            const userId = sessionStorage.getItem('userId') || localStorage.getItem('userId') || 118;
            const [completedRes, vendorCallsRes] = await Promise.allSettled([
                apiService.getCompletedFinalCalls(plantId),
                apiService.getVendorInspectionCalls(userId)
            ]);

            const list1 = (completedRes.status === 'fulfilled' && Array.isArray(completedRes.value))
                ? completedRes.value.filter(isTerminalCompletedCall)
                : [];
            const list2 = (vendorCallsRes.status === 'fulfilled' && Array.isArray(vendorCallsRes.value))
                ? vendorCallsRes.value.filter(isTerminalCompletedCall)
                : [];

            const combined = [...list1];
            list2.forEach(c => {
                const callKey = (c.callNo || c.requestId || c.id || '').toString();
                if (!combined.some(item => (item.callNo || item.requestId || item.id || '').toString() === callKey)) {
                    combined.push(c);
                }
            });

            const plantFiltered = plantId ? combined.filter(item => isPlantMatching(item.plantId, [plantId])) : combined;
            setCalls(plantFiltered);
        } catch (err) {
            console.error('Error fetching completed calls:', err);
            setError('Failed to load completed inspection calls.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (initialCalls !== undefined && initialCalls !== null && initialCalls.length > 0) {
            setCalls(initialCalls);
            setLoading(false);
        } else {
            fetchCompletedCalls();
        }
    }, [initialCalls, plantId]);

    const filteredCalls = useMemo(() => {
        const visibleCalls = calls.filter(isTerminalCompletedCall);
        if (!search.trim()) return visibleCalls;
        const q = search.trim().toLowerCase();
        return visibleCalls.filter(call => {
            const callNo = (call.requestId || call.callNo || '').toLowerCase();
            const icNo = (call.icNo || call.icNumber || call.certificateNo || '').toLowerCase();
            const icDate = (call.icDate ? formatDateDDMMYY(call.icDate) : '').toLowerCase();
            const poNo = (call.poNo || '').toLowerCase();
            const srNo = String(call.srNo || call.poSr || '').toLowerCase();
            const sleeperType = (call.sleeperType || call.productType || call.itemDesc || '').toLowerCase();
            const drawingNo = String(call.drawingNo || '').toLowerCase();
            const caseNo = String(call.caseNo || call.case_no || '').toLowerCase();
            const ieName = (call.assignedToUserName || call.ieName || '').toLowerCase();
            const iePhone = String(call.ieContactNo || call.ieMobile || call.mobileNo || call.iePhone || '').toLowerCase();
            const rly = String(call.rlyCode || call.scrCode || call.rlyShortName || '').toLowerCase();
            const status = String(call.status || call.workflowStatus || '').toLowerCase();

            return callNo.includes(q) ||
                icNo.includes(q) ||
                icDate.includes(q) ||
                poNo.includes(q) ||
                srNo.includes(q) ||
                sleeperType.includes(q) ||
                drawingNo.includes(q) ||
                caseNo.includes(q) ||
                ieName.includes(q) ||
                iePhone.includes(q) ||
                rly.includes(q) ||
                status.includes(q);
        });
    }, [calls, search]);

    const totalPages = Math.ceil(filteredCalls.length / size) || 1;

    useEffect(() => {
        if (page >= totalPages && totalPages > 0) {
            setPage(0);
        }
    }, [page, totalPages]);

    const paginatedCalls = useMemo(() => {
        const start = page * size;
        return filteredCalls.slice(start, start + size);
    }, [filteredCalls, page, size]);

    const [actionCall, setActionCall] = useState(null);
    const [icLoading, setIcLoading] = useState(false);
    const [icDownloading, setIcDownloading] = useState(false);
    const [annexuresDownloading, setAnnexuresDownloading] = useState(false);
    const [mergedDownloading, setMergedDownloading] = useState(false);
    const [poDownloading, setPoDownloading] = useState(false);
    const [callLetterDownloading, setCallLetterDownloading] = useState(false);
    const [allDownloading, setAllDownloading] = useState(false);
    const [showCallDetails, setShowCallDetails] = useState(false);
    const [callDetailsData, setCallDetailsData] = useState(null);
    const [callDetailsLoading, setCallDetailsLoading] = useState(false);
    const [vendorPOs, setVendorPOs] = useState(null);
    const [icError, setIcError] = useState(null);
    const [icData, setIcData] = useState(null);
    const [showIcPreview, setShowIcPreview] = useState(false);

    const handleCloseActionsModal = () => {
        if (icData?.blobUrl && icData.isLocalBlob) {
            try {
                window.URL.revokeObjectURL(icData.blobUrl);
            } catch (e) { }
        }
        setActionCall(null);
        setIcData(null);
        setIcError(null);
        setIcLoading(false);
        setIcDownloading(false);
        setAnnexuresDownloading(false);
        setMergedDownloading(false);
        setPoDownloading(false);
        setCallLetterDownloading(false);
        setAllDownloading(false);
        setShowCallDetails(false);
        setCallDetailsData(null);
        setCallDetailsLoading(false);
        setShowIcPreview(false);
    };

    const handleViewActions = (call) => {
        if (icData?.blobUrl && icData.isLocalBlob) {
            try {
                window.URL.revokeObjectURL(icData.blobUrl);
            } catch (e) { }
        }
        setActionCall(call);
        setIcData(null);
        setIcError(null);
        setIcLoading(false);
        setIcDownloading(false);
        setAnnexuresDownloading(false);
        setMergedDownloading(false);
        setPoDownloading(false);
        setCallLetterDownloading(false);
        setAllDownloading(false);
        setShowCallDetails(false);
        setCallDetailsData(null);
        setCallDetailsLoading(false);
        setShowIcPreview(false);
    };

    const fetchCertificateData = async (call) => {
        if (icData && icData.blobUrl) {
            return icData;
        }

        const callNo = (call.requestId || call.callNo || '').trim();
        const rawIc = (call.icNo || call.icNumber || call.certificateNo || call.certificate_no || '').trim();
        const searchTarget = rawIc || callNo;

        if (!searchTarget) {
            throw new Error("No IC Number or Call Number found for this call.");
        }

        let response = null;
        let lastError = null;
        const hasCertPayload = (res) => Boolean(res && (res.signedData || res.url || res.blobUrl));

        // 1. Try with IC Number
        if (rawIc) {
            try {
                const res = await apiService.getSignedCertificate(rawIc);
                if (hasCertPayload(res)) response = res;
            } catch (e) {
                lastError = e;
            }
        }

        // 2. Try with Call Number
        if (!hasCertPayload(response) && callNo) {
            try {
                const res = await apiService.getSignedCertificate(callNo);
                if (hasCertPayload(res)) response = res;
            } catch (e) {
                lastError = e;
            }
        }

        // 3. Try parts / tokens if slash exists
        if (!hasCertPayload(response) && rawIc.includes('/')) {
            const parts = rawIc.split('/').filter(p => p.length >= 6 && /\d/.test(p));
            for (const part of parts) {
                try {
                    const res = await apiService.getSignedCertificate(part);
                    if (hasCertPayload(res)) {
                        response = res;
                        break;
                    }
                } catch (e) {
                    lastError = e;
                }
            }
        }

        if (!hasCertPayload(response)) {
            throw new Error(lastError?.message || "No signed Inspection Certificate (IC) found in storage for this call.");
        }

        let blobUrl = null;
        let isLocalBlob = false;
        let fileName = response.fileName || `Inspection_Certificate_${(rawIc || callNo).replace(/[/\\?%*:|"<>]/g, '_')}.pdf`;

        if (response.signedData) {
            const byteCharacters = atob(response.signedData);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
                byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: 'application/pdf' });
            blobUrl = window.URL.createObjectURL(blob);
            isLocalBlob = true;
        } else if (response.url || response.blobUrl) {
            const rawUrl = response.url || response.blobUrl;
            if (isAzureBlobUrl(rawUrl)) {
                // Azure links are private now: read through the backend and use a local copy
                const blob = await fetchStoredFile(rawUrl);
                blobUrl = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
                isLocalBlob = true;
            } else {
                blobUrl = rawUrl;
                isLocalBlob = false;
            }
        } else {
            throw new Error("Signed certificate data is empty.");
        }

        const result = {
            blobUrl,
            isLocalBlob,
            fileName,
            icNumber: response.icNumber || rawIc || callNo,
            url: response.url
        };
        setIcData(result);
        return result;
    };

    const handlePreviewIC = async (call) => {
        if (!isSendCallToIbsCall(call)) {
            showToast('warning', 'Inspection Certificate (IC) is only available for calls with status Send Call to IBS.');
            return;
        }
        setIcLoading(true);
        setIcError(null);
        try {
            await fetchCertificateData(call);
            setShowIcPreview(true);
        } catch (err) {
            console.error("Preview IC error:", err);
            const msg = err.message || "Failed to load Inspection Certificate.";
            setIcError(msg);
            showToast('error', msg);
        } finally {
            setIcLoading(false);
        }
    };

    const handleDownloadIC = async (call) => {
        if (!isSendCallToIbsCall(call)) {
            showToast('warning', 'Inspection Certificate (IC) is only available for calls with status Send Call to IBS.');
            return;
        }
        setIcDownloading(true);
        setIcError(null);
        try {
            showToast('info', 'Fetching Inspection Certificate for download...');
            const cert = await fetchCertificateData(call);
            const a = document.createElement('a');
            a.href = cert.blobUrl;
            a.download = cert.fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showToast('success', `Inspection Certificate (${cert.icNumber}) downloaded successfully!`);
        } catch (err) {
            console.error("Download IC error:", err);
            const msg = err.message || "Failed to download Inspection Certificate.";
            setIcError(msg);
            showToast('error', msg);
        } finally {
            setIcDownloading(false);
        }
    };

    const handleDownloadAnnexures = async (call) => {
        if (!isSendCallToIbsCall(call)) {
            showToast('warning', 'Annexures are only available for calls with status Send Call to IBS.');
            return;
        }
        const callNo = call?.requestId || call?.callNo || call?.call_no || 'Call';
        setAnnexuresDownloading(true);
        try {
            showToast('info', `Preparing Annexures (Inspection Statement Annexure-1) for ${callNo}...`);
            await generateSleeperAnnexuresPDF(call, true);
            showToast('success', `Annexures PDF for ${callNo} downloaded successfully!`);
        } catch (err) {
            console.error("Download Annexures error:", err);
            const msg = err?.message || `Annexure could not find for call no : ${callNo}`;
            showToast('warning', msg);
        } finally {
            setAnnexuresDownloading(false);
        }
    };

    const handleDownloadMerged = async (call) => {
        if (!call) return;
        const callNo = call?.requestId || call?.callNo || call?.call_no || '';
        if (!callNo) {
            showToast('error', 'Call Number not found.');
            return;
        }
        setMergedDownloading(true);
        try {
            showToast('info', `Checking Correction Slips for ${callNo}...`);
            const success = await downloadMergedIcAndCorrectionSlip(callNo, {
                onNotFound: (msg) => {
                    setIcError(msg || 'No correction slip has been found this call');
                }
            });
            if (success) {
                setIcError(null);
                showToast('success', `IC & Correction Slips PDF for ${callNo} downloaded successfully!`);
            }
        } catch (err) {
            console.error('Download Merged IC error:', err);
            const msg = err?.message || 'No correction slip has been found this call';
            if (msg.includes('No correction slip') || msg.includes('404')) {
                setIcError('No correction slip has been found this call');
            } else {
                setIcError(msg);
            }
        } finally {
            setMergedDownloading(false);
        }
    };

    const enrichCallForLetter = async (call) => {
        const callId = call?.callNo || call?.callNumber || call?.requestId || call?.id;
        let details = null;
        try {
            if (callId) details = await apiService.getCallLetterDetails(callId);
        } catch {
            details = null;
        }
        let activePlant = null;
        try {
            const sp = localStorage.getItem('selectedPlant');
            if (sp) activePlant = JSON.parse(sp);
        } catch {
            activePlant = null;
        }
        return {
            ...call,
            ...(details || {}),
            callNumber: call.callNo || call.callNumber || call.requestId || callId,
            poNumber: call.poNo || call.poNumber || details?.poNo,
            totalOffered: call.totalOffered || call.offeredQty || details?.totalOffered || 0,
            totalRejected: call.totalRejected || details?.totalRejected || 0,
            vendorName: (activePlant?.plantName && (!details?.vendorName || details?.vendorName === '-' || call.plantId === activePlant.plantId))
                ? activePlant.plantName
                : (details?.vendorName || call.vendorName || activePlant?.plantName),
            manufacturerName: (activePlant?.plantName && (!details?.manufacturerName || details?.manufacturerName === '-' || call.plantId === activePlant.plantId))
                ? activePlant.plantName
                : (details?.manufacturerName || call.manufacturerName || activePlant?.plantName),
            placeOfInspection: (activePlant?.plantName && (!details?.placeOfInspection || details?.placeOfInspection === '-' || call.plantId === activePlant.plantId))
                ? activePlant.plantName
                : (details?.placeOfInspection || call.placeOfInspection || activePlant?.plantName)
        };
    };

    const resolvePoPdfPath = async (call) => {
        if (call?.pdfPath || call?.poPdfPath) return call.pdfPath || call.poPdfPath;
        const rawPoNo = String(call?.poNo || call?.poNumber || '').trim();
        const basePoNo = rawPoNo.includes('/') ? rawPoNo.split('/')[0].trim() : rawPoNo;
        let pos = vendorPOs;
        if (!Array.isArray(pos)) {
            try {
                const fetched = await apiService.getVendorPOs(undefined, plantId);
                pos = Array.isArray(fetched) ? fetched : [];
                setVendorPOs(pos);
            } catch {
                pos = [];
            }
        }
        const matched = pos.find(p => {
            const pNo = String(p.poNo || '').trim();
            return pNo === rawPoNo || pNo === basePoNo || (basePoNo && pNo.includes(basePoNo));
        });
        if (matched?.pdfPath) return matched.pdfPath;

        if (basePoNo) {
            try {
                const res = await fetch(`${BASE_URL}/vendor/po-pdf-path?rawPoNo=${encodeURIComponent(basePoNo)}`, {
                    headers: getAuthHeaders()
                });
                if (res.ok) {
                    const json = await res.json();
                    const path = json?.responseData ?? json?.data;
                    if (path && typeof path === 'string') return path;
                }
            } catch (e) {
                console.warn('PO path lookup failed:', e);
            }
        }
        return null;
    };

    const handleDownloadPO = async (call) => {
        setPoDownloading(true);
        setIcError(null);
        try {
            const pdfPath = await resolvePoPdfPath(call);
            if (!pdfPath) {
                setIcError('PO document is not available for this call.');
                return;
            }
            const poNo = String(call?.poNo || 'PO').replace(/[/\\?%*:|"<>]/g, '_');
            const a = document.createElement('a');
            a.href = pdfPath;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.download = `PO_${poNo}.pdf`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showToast('success', `Opened PO document for ${call?.poNo || 'PO'}`);
        } catch (err) {
            setIcError(err?.message || 'Failed to download PO document.');
        } finally {
            setPoDownloading(false);
        }
    };

    const handleViewCallDetails = async (call) => {
        const callId = call?.callNo || call?.callNumber || call?.requestId || call?.id;
        setShowCallDetails(true);
        if (!callId) return;
        setCallDetailsLoading(true);
        try {
            const details = await apiService.getCallLetterDetails(callId);
            setCallDetailsData(details);
        } catch {
            setCallDetailsData(null);
        } finally {
            setCallDetailsLoading(false);
        }
    };

    const handleDownloadCallLetter = async (call) => {
        const callId = call?.callNo || call?.callNumber || call?.requestId || call?.id;
        if (!callId) {
            setIcError('Call Number not found.');
            return;
        }
        setCallLetterDownloading(true);
        setIcError(null);
        try {
            showToast('info', `Generating Call Letter for ${callId}...`);
            const enrichedCall = await enrichCallForLetter(call);
            generateCallLetterPDF(enrichedCall, true);
            showToast('success', `Call letter for ${callId} downloaded successfully!`);
        } catch (err) {
            console.error('Error generating Call Letter PDF:', err);
            try {
                generateCallLetterPDF(call, true);
                showToast('success', `Call letter for ${callId} downloaded!`);
            } catch {
                setIcError('Failed to generate Call Letter PDF.');
            }
        } finally {
            setCallLetterDownloading(false);
        }
    };

    const handleDownloadAllDocs = async (call) => {
        if (!call) return;
        const callNo = call?.requestId || call?.callNo || call?.call_no || 'Call';
        const isSendToIbs = isSendCallToIbsCall(call);
        const isWithdrawn = getCallStatusInfo(call.status, call.action, call.jobStatus).type === 'withdraw';
        setAllDownloading(true);
        setIcError(null);
        try {
            showToast('info', `Preparing available documents for ${callNo}...`);
            let downloadedCount = 0;

            const poPath = await resolvePoPdfPath(call);
            if (poPath) {
                const poNo = String(call?.poNo || 'PO').replace(/[/\\?%*:|"<>]/g, '_');
                const a = document.createElement('a');
                a.href = poPath;
                a.target = '_blank';
                a.rel = 'noopener noreferrer';
                a.download = `PO_${poNo}.pdf`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                downloadedCount += 1;
                await new Promise(r => setTimeout(r, 500));
            }

            if (!isWithdrawn) {
                try {
                    const enrichedCall = await enrichCallForLetter(call);
                    generateCallLetterPDF(enrichedCall, true);
                    downloadedCount += 1;
                    await new Promise(r => setTimeout(r, 500));
                } catch (e) {
                    console.warn('Call Letter skipped in Download All:', e);
                }
            }

            if (!isWithdrawn && isSendToIbs) {
                try {
                    await generateSleeperAnnexuresPDF(call, true);
                    downloadedCount += 1;
                    await new Promise(r => setTimeout(r, 500));
                } catch (e) {
                    console.warn('Annexures skipped in Download All:', e);
                }
                try {
                    const cert = await fetchCertificateData(call);
                    const a = document.createElement('a');
                    a.href = cert.blobUrl;
                    a.download = cert.fileName;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    downloadedCount += 1;
                } catch (e) {
                    console.warn('IC skipped in Download All:', e);
                }
            }

            if (downloadedCount > 0) {
                showToast('success', `Downloaded ${downloadedCount} document(s) for ${callNo}!`);
            } else {
                setIcError(`No downloadable documents found for call no : ${callNo}`);
            }
        } finally {
            setAllDownloading(false);
        }
    };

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
        <div style={{ padding: '16px', maxWidth: '1400px', margin: '0 auto', fontFamily: '"Inter", -apple-system, sans-serif' }}>
            <style>{`
                @keyframes pulse {
                    0% { opacity: 1; }
                    50% { opacity: 0.4; }
                    100% { opacity: 1; }
                }
                @keyframes slideUp {
                    from { transform: translateY(20px); opacity: 0; }
                    to { transform: translateY(0); opacity: 1; }
                }
            `}</style>

            {/* Toast Notification */}
            {toast && (
                <div style={{
                    position: 'fixed', bottom: '24px', right: '24px', zIndex: 9999,
                    background: toast.type === 'error' ? '#ef4444' : (toast.type === 'success' ? '#059669' : '#0f172a'),
                    color: '#fff', padding: '12px 24px', borderRadius: '12px',
                    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', display: 'flex', alignItems: 'center', gap: '8px',
                    fontWeight: 600, fontSize: '14px', animation: 'slideUp 0.3s ease-out'
                }}>
                    {toast.type === 'error' && <AlertCircleIcon size={18} color="#fff" />}
                    {toast.type === 'success' && <CheckCircleIcon size={18} color="#fff" />}
                    {toast.type === 'info' && <InfoIcon size={18} color="#fff" />}
                    <span>{toast.message}</span>
                </div>
            )}

            {/* Header with Title & Search */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                    <h1 style={{ fontSize: '24px', fontWeight: 900, color: '#0f172a', margin: '0 0 6px 0', letterSpacing: '-0.02em' }}>Completed Calls</h1>
                    <p style={{ margin: 0, fontSize: '14px', color: '#64748b' }}>View and manage your completed inspection requests and download certificates</p>
                </div>

                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <div style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center', pointerEvents: 'none' }}>
                        <SearchIcon size={18} color="#94a3b8" />
                    </div>
                    <input
                        type="text"
                        placeholder="Search Call No / PO No / IC No..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(0);
                        }}
                        style={{
                            padding: '12px 12px 12px 40px',
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                            width: '320px',
                            fontSize: '14px',
                            outline: 'none',
                            transition: 'all 0.2s',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                            background: '#fff'
                        }}
                        onFocus={(e) => e.target.style.borderColor = '#3b82f6'}
                        onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
                    />
                </div>
            </div>

            {error ? (
                <div style={{ padding: '24px', textAlign: 'center', background: '#fef2f2', borderRadius: '12px', border: '1px solid #fee2e2', color: '#991b1b' }}>
                    <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'center' }}>
                        <AlertCircleIcon size={48} color="#dc2626" />
                    </div>
                    <h3 style={{ margin: 0, fontWeight: 800 }}>Error</h3>
                    <p>{error}</p>
                    <button onClick={fetchCompletedCalls} style={{ marginTop: '16px', padding: '8px 24px', borderRadius: '8px', background: '#991b1b', color: '#fff', border: 'none', fontWeight: 700, cursor: 'pointer' }}>Retry</button>
                </div>
            ) : filteredCalls.length === 0 ? (
                <div style={{ padding: '48px 0', textAlign: 'center', background: '#fff', borderRadius: '12px', border: '1px dashed #e2e8f0', color: '#94a3b8' }}>
                    <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
                        <ClipboardListIcon size={64} color="#94a3b8" />
                    </div>
                    <h3 style={{ margin: 0, color: '#1e293b' }}>No completed inspection calls found</h3>
                    <p style={{ marginTop: '4px' }}>{search ? "No calls match your search criteria." : "Completed inspection calls and certificates will appear here."}</p>
                </div>
            ) : (
                <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 20px -4px rgba(0,0,0,0.05)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead>
                            <tr style={{ background: '#fcf8ee', borderBottom: '1px solid #f2e9d8' }}>
<th style={{ padding: '10px 16px', fontSize: '11.5px', fontWeight: 800, color: '#78716c', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>Call Details</th>
                                <th style={{ padding: '10px 16px', fontSize: '11.5px', fontWeight: 800, color: '#78716c', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>PO Reference</th>
                                <th style={{ padding: '10px 16px', fontSize: '11.5px', fontWeight: 800, color: '#78716c', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>Item Details</th>
                                <th style={{ padding: '10px 16px', fontSize: '11.5px', fontWeight: 800, color: '#78716c', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>Quantity Accepted</th>
                                <th style={{ padding: '10px 16px', fontSize: '11.5px', fontWeight: 800, color: '#78716c', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>IC Number & IC Date</th>
                                <th style={{ padding: '10px 16px', fontSize: '11.5px', fontWeight: 800, color: '#78716c', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}>Status</th>
                                <th style={{ padding: '10px 16px', fontSize: '11.5px', fontWeight: 800, color: '#78716c', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right', whiteSpace: 'nowrap' }}>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedCalls.map((call, idx) => {
                                const callNo = call.requestId || call.callNo || (call.workflowTransitionId ? `CALL-${call.workflowTransitionId}` : 'N/A');
                                const inspectionDate = call.callDate || call.desiredInspectionDate || call.createdDate;
                                const sleeperItem = call.sleeperType || call.productType || 'Sleeper';
                                const offeredQuantity = Number(call.offeredQty || call.qtyOffered || call.totalCastedSleepers || 0);
                                const isWithdrawnOrRejected = String(call.status || '').toUpperCase().includes('WITHDRAW') || String(call.status || '').toUpperCase().includes('REJECT') || String(call.status || '').toUpperCase().includes('CANCEL');
                                const acceptedQuantity = Number(isWithdrawnOrRejected ? 0 : (call.acceptedQty != null ? call.acceptedQty : (call.totalOffered != null ? call.totalOffered : (call.qtyAccepted != null ? call.qtyAccepted : offeredQuantity))));
                                const statusInfo = getCallStatusInfo(call.status, call.action, call.jobStatus);
                                const isIbsOrComplete = !isWithdrawnOrRejected && (isSendCallToIbsCall(call) || String(call.status || '').toUpperCase().includes('IBS') || String(call.status || '').toUpperCase().includes('COMPLET') || String(call.jobStatus || '').toUpperCase().includes('COMPLET') || String(call.workflowStatus || '').toUpperCase().includes('COMPLET'));
                                const icNumber = !isWithdrawnOrRejected ? (call.icNo || call.icNumber || call.certificateNo || call.certificate_no || (isIbsOrComplete && callNo && callNo !== 'N/A' ? `N/${callNo}/ARV` : null)) : null;
                                const icDate = !isWithdrawnOrRejected ? (call.icDate || call.certificateDate || (isIbsOrComplete ? (call.updatedDate || call.createdDate || call.callDate) : null)) : null;

                                return (
                                    <tr
                                        key={call.workflowTransitionId || call.id || idx}
                                        style={{ borderBottom: idx === paginatedCalls.length - 1 ? 'none' : '1px solid #f1f5f9', transition: 'background 0.15s ease' }}
                                        onMouseEnter={(e) => e.currentTarget.style.background = '#f8fafc'}
                                        onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                                    >
                                        {/* 1. Call Details */}
                                        <td style={{ padding: '10px 16px', verticalAlign: 'middle' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, border: '1px solid #dbeafe' }}>
                                                    <FileTextIcon size={17} color="#2563eb" />
                                                </div>
                                                <div>
                                                    <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '13.5px' }}>{callNo}</div>
                                                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                                        {formatDateDDMMYY(inspectionDate)}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>

                                        {/* 2. PO Reference */}
                                        <td style={{ padding: '10px 16px', verticalAlign: 'middle' }}>
                                            <div style={{ fontWeight: 700, color: '#334155', fontSize: '13px' }}>
                                                {formatPoSrNo(call)}
                                            </div>
                                        </td>

                                        {/* 3. Item Details */}
                                        <td style={{ padding: '10px 16px', verticalAlign: 'middle' }}>
                                            <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '13px' }}>{sleeperItem}</div>
                                        </td>

                                        {/* 4. Quantity Accepted */}
                                        <td style={{ padding: '10px 16px', verticalAlign: 'middle' }}>
                                            <div style={{ fontWeight: 800, color: '#15803d', fontSize: '13px' }}>
                                                {Number(call.status?.toUpperCase()?.includes('WITHDRAW') ? 0 : acceptedQuantity).toLocaleString()} {getCallUom(call)}
                                            </div>
                                        </td>

                                        {/* 5. IC Number & IC Date */}
                                        <td style={{ padding: '10px 16px', verticalAlign: 'middle' }}>
                                            {icNumber ? (
                                                <div>
                                                    <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '13px', letterSpacing: '-0.01em' }}>
                                                        {icNumber}
                                                    </div>
                                                    {icDate ? (
                                                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                                                            {formatDateDDMMYY(icDate)}
                                                        </div>
                                                    ) : null}
                                                </div>
                                            ) : (
                                                <span style={{ color: '#94a3b8', fontSize: '13px', fontWeight: 600 }}>-</span>
                                            )}
                                        </td>

                                        {/* 5. Status */}
                                        <td style={{ padding: '10px 16px', verticalAlign: 'middle' }}>
                                            <div style={{
                                                display: 'inline-flex', alignItems: 'center', gap: '6px',
                                                padding: '5px 12px', borderRadius: '20px', fontSize: '11.5px', fontWeight: 700,
                                                whiteSpace: 'nowrap',
                                                background: statusInfo.bg, color: statusInfo.color, border: `1px solid ${statusInfo.border}`
                                            }}>
                                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: statusInfo.dot || statusInfo.color, flexShrink: 0 }} />
                                                {statusInfo.label}
                                            </div>
                                        </td>

                                        {/* 6. Action */}
                                        <td style={{ padding: '10px 16px', textAlign: 'right', verticalAlign: 'middle' }}>
                                            <button
                                                onClick={() => handleViewActions(call)}
                                                style={{
                                                    padding: '7px 14px', borderRadius: '8px', border: '1px solid #e2e8f0',
                                                    background: '#fff', color: '#1e293b', fontSize: '12.5px', fontWeight: 700,
                                                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px',
                                                    whiteSpace: 'nowrap',
                                                    transition: 'all 0.15s ease', boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                                                }}
                                                onMouseEnter={(e) => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.borderColor = '#94a3b8'; }}
                                                onMouseLeave={(e) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#e2e8f0'; }}
                                            >
                                                <EyeIcon size={14} color="#475569" /> View Actions
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    {/* Pagination Controls */}
                    {filteredCalls.length > 0 && (
                        <div style={{
                            padding: '10px 16px', background: '#f8fafc',
                            borderTop: '1px solid #e2e8f0',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            fontSize: '13px', color: '#64748b', flexWrap: 'wrap', gap: '12px'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
                                <div>
                                    Showing page <strong style={{ color: '#0f172a' }}>{page + 1}</strong> of <strong style={{ color: '#0f172a' }}>{totalPages}</strong>
                                    <span style={{ marginLeft: 8 }}>({filteredCalls.length} total calls)</span>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <label htmlFor="pageSize" style={{ fontSize: '13px', color: '#64748b', whiteSpace: 'nowrap', fontWeight: 600 }}>Rows per page:</label>
                                    <select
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
                                    </select>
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
                                    disabled={page >= totalPages - 1}
                                    style={{
                                        padding: '6px 12px', borderRadius: '6px',
                                        border: '1px solid #e2e8f0', background: '#fff',
                                        color: page >= totalPages - 1 ? '#cbd5e1' : '#475569',
                                        cursor: page >= totalPages - 1 ? 'not-allowed' : 'pointer', fontWeight: 600,
                                        transition: 'all 0.2s'
                                    }}
                                >Next</button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Actions Modal & IC Viewer */}
            {actionCall && (() => {
                const callNoDisplay = actionCall.requestId || actionCall.callNo || actionCall.call_no || 'N/A';
                const statusInfo = getCallStatusInfo(actionCall.status, actionCall.action, actionCall.jobStatus);
                const isWithdrawnCall = statusInfo.type === 'withdraw';
                const isSendToIbs = !isWithdrawnCall && isSendCallToIbsCall(actionCall);
                const icNumberVal = isSendToIbs
                    ? (actionCall.icNo || actionCall.icNumber || actionCall.certificateNo || (callNoDisplay !== 'N/A' ? `N/${callNoDisplay}/ARV` : '-'))
                    : '-';

                const ActionCard = ({ title, loading: cardLoading, icon, onClick, colors, tooltip }) => (
                    <button
                        type="button"
                        onClick={onClick}
                        title={tooltip}
                        style={{
                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px',
                            padding: '20px 10px', background: `linear-gradient(135deg, ${colors.bg1} 0%, ${colors.bg2} 100%)`,
                            border: `1px solid ${colors.border}`, borderRadius: '16px',
                            cursor: cardLoading ? 'wait' : 'pointer', transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                            width: '100%', minHeight: '116px'
                        }}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'translateY(-3px)';
                            e.currentTarget.style.boxShadow = `0 10px 25px -5px ${colors.shadow1}, 0 8px 10px -6px ${colors.shadow2}`;
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = 'none';
                        }}
                    >
                        <div style={{
                            background: 'white', padding: '10px', borderRadius: '50%',
                            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.08)', color: colors.iconColor,
                            display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                            {cardLoading ? <LoaderIcon size={20} color={colors.iconColor} /> : icon}
                        </div>
                        <span style={{ fontWeight: '700', color: colors.textColor, fontSize: '13px', textAlign: 'center', lineHeight: 1.25 }}>
                            {title}
                        </span>
                    </button>
                );

                return (
                    <div
                        style={{
                            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                            background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(4px)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            zIndex: 99999, padding: '20px'
                        }}
                        onClick={handleCloseActionsModal}
                    >
                        <div
                            style={{
                                background: '#fff',
                                borderRadius: '16px',
                                width: showIcPreview ? '96vw' : '95%',
                                maxWidth: showIcPreview ? '1280px' : '1020px',
                                height: showIcPreview ? '92vh' : 'auto',
                                maxHeight: '92vh',
                                display: 'flex',
                                flexDirection: 'column',
                                overflow: 'hidden',
                                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                                border: '1px solid #e2e8f0',
                                animation: 'slideUp 0.25s ease-out'
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            {showIcPreview ? (
                                /* Mode A: In-App Interactive IC PDF Viewer */
                                <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%' }}>
                                    <div style={{
                                        padding: '14px 20px', background: '#0f172a', color: '#fff',
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                        borderBottom: '1px solid #334155', flexShrink: 0, flexWrap: 'wrap', gap: '10px'
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <button
                                                onClick={() => setShowIcPreview(false)}
                                                style={{
                                                    padding: '6px 12px', borderRadius: '8px', border: '1px solid #475569',
                                                    background: '#1e293b', color: '#f1f5f9', fontSize: '12.5px', fontWeight: 700,
                                                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px'
                                                }}
                                            >
                                                ← Back to Actions & Documents
                                            </button>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <AwardIcon size={18} color="#10b981" />
                                                <span style={{ fontWeight: 800, fontSize: '14px', color: '#f8fafc' }}>
                                                    {icData?.icNumber || 'Inspection Certificate'}
                                                </span>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                            <button
                                                onClick={() => handleDownloadIC(actionCall)}
                                                disabled={icDownloading}
                                                style={{
                                                    padding: '7px 16px', borderRadius: '8px', border: 'none',
                                                    background: '#059669', color: '#fff', fontSize: '12.5px', fontWeight: 800,
                                                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px'
                                                }}
                                            >
                                                {icDownloading ? <LoaderIcon size={15} color="#fff" /> : <DownloadIcon size={15} color="#fff" />}
                                                Download PDF
                                            </button>
                                            <button
                                                onClick={() => icData?.blobUrl && window.open(icData.blobUrl, '_blank')}
                                                style={{
                                                    padding: '7px 14px', borderRadius: '8px', border: '1px solid #475569',
                                                    background: '#1e293b', color: '#f1f5f9', fontSize: '12.5px', fontWeight: 700,
                                                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px'
                                                }}
                                            >
                                                <ExternalLinkIcon size={14} color="#94a3b8" /> Open in New Tab
                                            </button>
                                            <button
                                                onClick={handleCloseActionsModal}
                                                style={{
                                                    padding: '7px', borderRadius: '8px', border: 'none',
                                                    background: 'transparent', color: '#94a3b8', cursor: 'pointer',
                                                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                                                }}
                                            >
                                                <XCloseIcon size={20} />
                                            </button>
                                        </div>
                                    </div>
                                    <div style={{ flex: 1, position: 'relative', background: '#525659', overflow: 'hidden' }}>
                                        <iframe
                                            src={icData?.blobUrl}
                                            title={icData?.fileName || 'Inspection Certificate'}
                                            style={{ width: '100%', height: '100%', border: 'none' }}
                                        />
                                    </div>
                                </div>
                            ) : (
                                /* Mode B / C: Unified Inspection Call Details Modal (matches ERC & RailPad) */
                                <>
                                    <div style={{
                                        padding: '18px 24px',
                                        background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                                        borderBottom: '1px solid #e2e8f0',
                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0
                                    }}>
                                        <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <span style={{ color: '#0ea5e9' }}>📋</span> Inspection Call Details - <span style={{ color: '#334155' }}>{callNoDisplay}</span>
                                        </h3>
                                        <button
                                            onClick={handleCloseActionsModal}
                                            style={{
                                                background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '50%',
                                                width: '32px', height: '32px', display: 'flex', alignItems: 'center',
                                                justifyContent: 'center', cursor: 'pointer', color: '#64748b'
                                            }}
                                        >
                                            <XCloseIcon size={18} />
                                        </button>
                                    </div>

                                    <div style={{ padding: '24px', overflowY: 'auto' }}>
                                        {showCallDetails ? (
                                            <SleeperCallDetailsView
                                                call={actionCall}
                                                details={callDetailsData}
                                                loading={callDetailsLoading}
                                                onBack={() => setShowCallDetails(false)}
                                                formatPoSrNo={formatPoSrNo}
                                                formatDate={formatDateDDMMYY}
                                            />
                                        ) : (
                                            <>
                                                {/* Top 6-Field Symmetrical Summary Card */}
                                                <div style={{
                                                    background: 'linear-gradient(to right, #ffffff, #f8fafc)',
                                                    border: '1px solid #e2e8f0',
                                                    borderLeft: '4px solid #0ea5e9',
                                                    borderRadius: '12px',
                                                    padding: '20px',
                                                    marginBottom: '20px',
                                                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
                                                }}>
                                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px' }}>
                                                        <div>
                                                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>CALL NUMBER</div>
                                                            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{callNoDisplay}</div>
                                                        </div>
                                                        <div>
                                                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>PO NUMBER</div>
                                                            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{formatPoSrNo(actionCall)}</div>
                                                        </div>
                                                        <div>
                                                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>IC NUMBER</div>
                                                            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                                <span>{icNumberVal}</span>
                                                                {isSendToIbs && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => !icLoading && handlePreviewIC(actionCall)}
                                                                        style={{
                                                                            padding: '2px 8px', borderRadius: '12px', border: '1px solid #bfdbfe',
                                                                            background: '#eff6ff', color: '#1d4ed8', fontSize: '11px', fontWeight: 700,
                                                                            cursor: icLoading ? 'wait' : 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px'
                                                                        }}
                                                                    >
                                                                        <EyeIcon size={12} color="#1d4ed8" /> Preview
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>COMPLETION DATE</div>
                                                            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{formatDateDDMMYY(actionCall.icDate || actionCall.updatedDate || actionCall.callDate)}</div>
                                                        </div>
                                                        <div>
                                                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>STATUS</div>
                                                            <div style={{
                                                                display: 'inline-flex', alignItems: 'center', gap: '6px',
                                                                background: statusInfo.bg, color: statusInfo.color, border: `1px solid ${statusInfo.border}`,
                                                                padding: '4px 12px', borderRadius: '20px', fontSize: '12.5px', fontWeight: 700
                                                            }}>
                                                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: statusInfo.dot || statusInfo.color }} />
                                                                {statusInfo.label}
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>QTY OFFERED / ACCEPTED</div>
                                                            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                                                                {Number(actionCall.offeredQty || actionCall.qtyOffered || 0).toLocaleString()} / {Number(isWithdrawnCall ? 0 : (actionCall.acceptedQty != null ? actionCall.acceptedQty : (actionCall.totalOffered != null ? actionCall.totalOffered : (actionCall.offeredQty || 0)))).toLocaleString()} <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#64748b' }}>({getCallUom(actionCall)})</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Single Notification Banner */}
                                                {icError && (
                                                    <div style={{
                                                        padding: '12px 16px', background: '#fffbeb', border: '1.5px solid #fde68a',
                                                        borderRadius: '12px', color: '#92400e', fontSize: '13.5px', fontWeight: 600,
                                                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                                        gap: '10px', marginBottom: '18px'
                                                    }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                            <AlertCircleIcon size={18} color="#d97706" />
                                                            <span>{icError}</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => setIcError(null)}
                                                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#92400e', display: 'flex' }}
                                                            title="Dismiss"
                                                        >
                                                            <XCloseIcon size={16} />
                                                        </button>
                                                    </div>
                                                )}

                                                {/* Unified Actions & Documents Grid */}
                                                <h4 style={{ margin: '0 0 16px', fontSize: '17px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <span style={{ color: '#3b82f6' }}>⚡</span> Actions & Documents
                                                </h4>

                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(112px, 1fr))', gap: '12px' }}>
                                                    <ActionCard
                                                        title="PO & MA"
                                                        loading={poDownloading}
                                                        icon={<FileTextIcon size={20} />}
                                                        colors={{ bg1: '#faf5ff', bg2: '#f3e8ff', border: '#e9d5ff', iconColor: '#a855f7', textColor: '#9333ea', shadow1: 'rgba(168, 85, 247, 0.2)', shadow2: 'rgba(168, 85, 247, 0.1)' }}
                                                        onClick={() => !poDownloading && handleDownloadPO(actionCall)}
                                                    />
                                                    <ActionCard
                                                        title="Call Details"
                                                        icon={<EyeIcon size={20} />}
                                                        colors={{ bg1: '#eff6ff', bg2: '#dbeafe', border: '#bfdbfe', iconColor: '#3b82f6', textColor: '#1d4ed8', shadow1: 'rgba(59, 130, 246, 0.2)', shadow2: 'rgba(59, 130, 246, 0.1)' }}
                                                        onClick={() => handleViewCallDetails(actionCall)}
                                                    />
                                                    {!isWithdrawnCall && (
                                                        <ActionCard
                                                            title="Call Letter"
                                                            loading={callLetterDownloading}
                                                            icon={<DownloadIcon size={20} />}
                                                            colors={{ bg1: '#ecfeff', bg2: '#cffafe', border: '#a5f3fc', iconColor: '#06b6d4', textColor: '#0891b2', shadow1: 'rgba(6, 182, 212, 0.2)', shadow2: 'rgba(6, 182, 212, 0.1)' }}
                                                            onClick={() => !callLetterDownloading && handleDownloadCallLetter(actionCall)}
                                                        />
                                                    )}
                                                    {isSendToIbs && (
                                                        <>
                                                            <ActionCard
                                                                title="IC"
                                                                loading={icDownloading}
                                                                icon={<AwardIcon size={20} />}
                                                                colors={{ bg1: '#ecfdf5', bg2: '#d1fae5', border: '#a7f3d0', iconColor: '#10b981', textColor: '#059669', shadow1: 'rgba(16, 185, 129, 0.2)', shadow2: 'rgba(16, 185, 129, 0.1)' }}
                                                                onClick={() => !icDownloading && handleDownloadIC(actionCall)}
                                                                tooltip="Download e-signed Inspection Certificate PDF"
                                                            />
                                                            <ActionCard
                                                                title="Annexures"
                                                                loading={annexuresDownloading}
                                                                icon={<FileTextIcon size={20} />}
                                                                colors={{ bg1: '#eef2ff', bg2: '#e0e7ff', border: '#c7d2fe', iconColor: '#6366f1', textColor: '#4f46e5', shadow1: 'rgba(99, 102, 241, 0.2)', shadow2: 'rgba(99, 102, 241, 0.1)' }}
                                                                onClick={() => !annexuresDownloading && handleDownloadAnnexures(actionCall)}
                                                                tooltip="Download Inspection Statement (Annexure-1) PDF"
                                                            />
                                                            <ActionCard
                                                                title="IC & Correction Slips"
                                                                loading={mergedDownloading}
                                                                icon={<FileTextIcon size={20} />}
                                                                colors={{ bg1: '#f0fdfa', bg2: '#ccfbf1', border: '#99f6e4', iconColor: '#0d9488', textColor: '#0f766e', shadow1: 'rgba(13, 148, 136, 0.2)', shadow2: 'rgba(13, 148, 136, 0.1)' }}
                                                                onClick={() => !mergedDownloading && handleDownloadMerged(actionCall)}
                                                                tooltip="Download Merged IC and Correction Slips"
                                                            />
                                                        </>
                                                    )}
                                                    <ActionCard
                                                        title="Download All"
                                                        loading={allDownloading}
                                                        icon={<DownloadIcon size={20} />}
                                                        colors={{ bg1: '#f0fdf4', bg2: '#dcfce7', border: '#bbf7d0', iconColor: '#22c55e', textColor: '#16a34a', shadow1: 'rgba(34, 197, 94, 0.2)', shadow2: 'rgba(34, 197, 94, 0.1)' }}
                                                        onClick={() => !allDownloading && handleDownloadAllDocs(actionCall)}
                                                    />
                                                </div>

                                                {!isSendToIbs && (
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
                                </>
                            )}
                        </div>
                    </div>
                );
            })()}
        </div>
    );
};

export default CallsCompletedDashboard;
