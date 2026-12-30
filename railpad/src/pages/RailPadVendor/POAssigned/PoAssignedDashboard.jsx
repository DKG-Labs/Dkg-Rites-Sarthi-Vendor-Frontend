import React, { useState, useEffect, useMemo } from 'react';
import RaiseRailPadCallWrapper from './RaiseRailPadCallWrapper';
import poAssignedService from '../../../services/poAssignedService';
import inspectionCallService from '../../../services/inspectionCallService';
import SyncPOButton from '../../../components/common/SyncPOButton';
import { Search, AlertTriangle, FileSearch, ChevronRight, ArrowLeft, ExternalLink, FileText } from 'lucide-react';
import './PoAssignedDashboard.css';
import SelectMenu from '../../../components/common/SelectMenu';

// ─── Date & SR Formatter Helpers ─────────────────────────────────────────────
const parseDateToDateObject = (dateStr) => {
    if (!dateStr) return null;
    const str = String(dateStr).trim();
    if (!str || str.toLowerCase() === 'null' || str.toUpperCase() === 'N/A') return null;

    // Format: YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss or YYYY-MM-DD HH:mm:ss
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
        const [year, month, day] = str.split('T')[0].split(' ')[0].split('-');
        return new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    }

    // Format: DD/MM/YYYY or DD/MM/YYYY HH:mm
    if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(str)) {
        const [datePart] = str.split(' ');
        const [day, month, year] = datePart.split('/');
        return new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    }

    // Format: DD-MM-YYYY
    if (/^\d{1,2}-\d{1,2}-\d{4}/.test(str)) {
        const [datePart] = str.split(' ');
        const [day, month, year] = datePart.split('-');
        return new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
    }

    const d = new Date(str);
    if (!isNaN(d.getTime())) {
        return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
    return null;
};

const formatDateDDMMYYYY = (dateStr) => {
    if (!dateStr) return 'N/A';
    const str = String(dateStr).trim();
    if (!str || str.toLowerCase() === 'null' || str.toUpperCase() === 'N/A') return 'N/A';
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
        const [year, month, day] = str.split('T')[0].split(' ')[0].split('-');
        return `${day}-${month}-${year}`;
    }
    if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(str)) {
        const [datePart] = str.split(' ');
        const [day, month, year] = datePart.split('/');
        return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
    }
    if (/^\d{1,2}-\d{1,2}-\d{4}/.test(str)) {
        const [datePart] = str.split(' ');
        const [day, month, year] = datePart.split('-');
        return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
    }
    try {
        const d = new Date(str);
        if (!isNaN(d.getTime())) {
            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const year = d.getFullYear();
            return `${day}-${month}-${year}`;
        }
    } catch (e) { }
    return str;
};

const getSrDisplay = (item, idx) => {
    const raw = item.itemSrNo || item.srNo || (item.poSerialNo ? String(item.poSerialNo).split('/').pop() : '');
    if (!raw) return String(idx + 1).padStart(3, '0');
    const str = String(raw).trim();
    if (/^\d+$/.test(str)) {
        return str.padStart(3, '0');
    }
    return str;
};

// ─── Status Badge ─────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
    const map = {
        'Active': { bg: '#f0fdf4', color: '#166534', border: '#bbf7d0' },
        'Closed': { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
        'Partially Supplied': { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
    };
    const s = map[status] || map['Active'];
    return (
        <span style={{
            background: s.bg, color: s.color,
            padding: '2px 10px', borderRadius: 999,
            fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap'
        }}>
            {status}
        </span>
    );
};

// ─── DP Date Status Helper ───────────────────────────────────────────────────
const checkDpDateStatus = (item) => {
    const dpStr = item.deliveryDate || item.delivery_date || item.deliveryPeriod;
    const extDpStr = item.extendedDeliveryDate || item.extended_delivery_date;

    const hasExtDp = Boolean(
        extDpStr &&
        String(extDpStr).trim() !== '' &&
        String(extDpStr).trim().toUpperCase() !== 'N/A' &&
        String(extDpStr).trim().toLowerCase() !== 'null'
    );
    const hasDp = Boolean(
        dpStr &&
        String(dpStr).trim() !== '' &&
        String(dpStr).trim().toUpperCase() !== 'N/A' &&
        String(dpStr).trim().toLowerCase() !== 'null'
    );

    const targetStr = hasExtDp ? extDpStr : (hasDp ? dpStr : null);

    if (!targetStr) {
        return {
            isDisabled: false,
            dpDisplay: '—',
            reason: '',
            targetStr: null,
            hasExtDp: false,
            hasDp: false
        };
    }

    let isDisabled = false;
    let reason = '';

    try {
        const targetDay = parseDateToDateObject(targetStr);
        if (targetDay) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            targetDay.setHours(0, 0, 0, 0);

            // Rule: Vendors can only raise calls up to DP Date - 5 days (including today)
            const cutoffDate = new Date(targetDay);
            cutoffDate.setDate(cutoffDate.getDate() - 4);
            cutoffDate.setHours(0, 0, 0, 0);

            if (today > cutoffDate) {
                isDisabled = true;
                const dpLabel = hasExtDp ? 'Ext. DP' : 'DP';
                const formattedTarget = formatDateDDMMYYYY(targetStr);
                const formattedCutoff = formatDateDDMMYYYY(cutoffDate);
                reason = `Call raising cutoff expired (Must be raised at least 5 days before ${dpLabel} Date: ${formattedTarget}. Cutoff was ${formattedCutoff})`;
            }
        }
    } catch (e) { }

    const formattedDp = formatDateDDMMYYYY(dpStr);
    const formattedExtDp = hasExtDp ? formatDateDDMMYYYY(extDpStr) : null;

    let dpDisplay = '—';
    if (hasDp && hasExtDp) {
        dpDisplay = (
            <div style={{ fontSize: 12, lineHeight: 1.4, fontVariantNumeric: 'tabular-nums' }}>
                <span style={{ color: '#475569', display: 'block' }}>DP: {formattedDp}</span>
                <span style={{ color: '#0f172a', fontWeight: 500, display: 'block' }}>Ext: {formattedExtDp}</span>
            </div>
        );
    } else if (hasExtDp) {
        dpDisplay = (
            <span style={{ color: '#0f172a', fontWeight: 500, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>Ext: {formattedExtDp}</span>
        );
    } else if (hasDp) {
        dpDisplay = (
            <span style={{ color: '#334155', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>{formattedDp}</span>
        );
    }

    return {
        isDisabled,
        reason,
        dpDisplay,
        hasExtDp,
        hasDp,
        formattedDp,
        formattedExtDp
    };
};

// ─── SR. No. Sub-Table Row ────────────────────────────────────────────────────
const SrItemRow = ({ item, poNo, isLast, onSubmitInspectionCall, idx = 0, plantId, vendorCode, isCaseNoMissing = false, onRefreshData, isPlantBlocked = false, activeProcessSrNos = new Set(), activeFinalSrNos = new Set(), onNotify }) => {
    const [showForm, setShowForm] = useState(false);
    const dueColor = item.due === 0 ? '#16a34a' : '#0f172a';
    const dpInfo = checkDpDateStatus(item);

    const isAllDispatched = item.due === 0;
    const itemCaseNo = item.caseNo || item.case_no || '';
    const itemCaseNoMissing = itemCaseNo
        ? (!itemCaseNo || String(itemCaseNo).trim() === '' || String(itemCaseNo).trim().toUpperCase() === 'N/A' || String(itemCaseNo).trim().toUpperCase() === 'NA' || String(itemCaseNo).trim() === '-' || String(itemCaseNo).trim().toUpperCase() === 'NULL')
        : false;
    const effectiveCaseNoMissing = isCaseNoMissing || itemCaseNoMissing;

    const isDpDisabled = dpInfo.isDisabled;
    const srKey = String(item.itemSrNo || item.srNo || '').trim();
    const poSrKey = poNo && srKey ? `${poNo}_${srKey}` : '';
    const hasActiveProcessCall = poSrKey ? activeProcessSrNos.has(poSrKey) : false;
    const hasActiveFinalCall   = poSrKey ? activeFinalSrNos.has(poSrKey)   : false;
    // Pending charges block only Final calls: the row is fully blocked only when Process is also unavailable
    const isPaymentFullyBlocked = isPlantBlocked && hasActiveProcessCall;
    const isDisabled = isPaymentFullyBlocked || (hasActiveProcessCall && hasActiveFinalCall) || effectiveCaseNoMissing || isAllDispatched || isDpDisabled;

    let hoverMessage = '';
    if (isPaymentFullyBlocked) {
        hoverMessage = '5 Process calls are already pending and Final calls are blocked due to pending cancellation / rejection charges. Please clear payment in the Payment Details Updating Module.';
    } else if (hasActiveProcessCall && hasActiveFinalCall) {
        hoverMessage = `5 Process calls and a Final call are already pending for PO SR No. (${srKey}). Please wait for the current calls to proceed.`;
    } else if (hasActiveProcessCall) {
        hoverMessage = `5 Process calls (RPP) are already pending for PO SR No. (${srKey}). You may still raise a Final call (RPF).`;
    } else if (hasActiveFinalCall) {
        hoverMessage = `A Final call (RPF) is already active for PO SR No. (${srKey}). You may still raise a Process call (RPP).`;
    } else if (effectiveCaseNoMissing) {
        hoverMessage = 'Case Number is not present or N/A for this Purchase Order. Inspection call cannot be raised without a valid Case Number. Please contact RITES Administrator to update the Case No.';
    } else if (isAllDispatched) {
        hoverMessage = 'All ordered items under this PO Serial Number have already been dispatched / accepted.';
    } else if (isDpDisabled) {
        hoverMessage = `${dpInfo.reason || 'DP Date Cutoff Expired. Inspection calls can only be raised up to 5 days before DP Date.'}`;
    } else if (isPlantBlocked) {
        hoverMessage = 'Final calls (RPF) are blocked due to pending cancellation / rejection charges. You may still raise a Process call (RPP).';
    }

    return (
        <>
            <tr style={{
                borderBottom: isLast ? 'none' : '1px solid #f1f5f9',
                background: '#fff'
            }} className="poa-sr-row">
                {/* SR No. */}
                <td style={{ padding: '10px 12px', width: 65 }}>
                    <div style={{
                        minWidth: 28, height: 24, borderRadius: 6,
                        background: '#f1f5f9',
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        fontWeight: 500, fontSize: 12, color: '#475569', padding: '0 6px', fontVariantNumeric: 'tabular-nums'
                    }}>{getSrDisplay(item, idx)}</div>
                </td>
                <td style={{ padding: '10px 12px', maxWidth: 260 }}>
                    <div style={{ fontSize: 12, color: '#0f172a', fontWeight: 500, lineHeight: 1.4 }}>
                        {item.poDes || item.description || 'N/A'}
                    </div>
                </td>
                {/* Consignee */}
                <td style={{ padding: '10px 12px' }}>
                    <div style={{ fontSize: 12, color: '#475569' }}>
                        {item.conigness || item.consignee || '—'}
                    </div>
                </td>
                {/* Ordered */}
                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <span style={{ fontWeight: 500, fontSize: 13, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                        {(item.orderedQty || item.ordered || 0).toLocaleString()}
                    </span>
                </td>
                {/* Offered */}
                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <span style={{ fontSize: 13, color: '#334155', fontVariantNumeric: 'tabular-nums' }}>
                        {(item.offeredTillNow || 0).toLocaleString()}
                    </span>
                </td>
                {/* Accepted */}
                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <span style={{ fontWeight: 500, fontSize: 13, color: '#15803d', fontVariantNumeric: 'tabular-nums' }}>
                        {(item.acceptedTillNow || 0).toLocaleString()}
                    </span>
                </td>
                {/* Due */}
                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <span style={{
                        fontWeight: 500, fontSize: 13, fontVariantNumeric: 'tabular-nums',
                        color: dueColor
                    }}>
                        {(item.due || 0).toLocaleString()}
                    </span>
                </td>
                {/* DP Date / Ext DP Date */}
                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    {dpInfo.dpDisplay}
                </td>
                {/* Action */}
                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                    <div
                        title={hoverMessage}
                        style={{
                            display: 'inline-block',
                            position: 'relative',
                            cursor: isDisabled ? 'not-allowed' : 'default'
                        }}
                        onClick={() => {
                            if (isPaymentFullyBlocked) {
                                onNotify?.(hoverMessage, 'error');
                            } else if (effectiveCaseNoMissing) {
                                onNotify?.(`Case Number is not available or N/A for PO No. ${poNo || ''}. Please contact RITES Administrator to update the Case Number.`, 'error');
                            } else if (isDpDisabled) {
                                onNotify?.(`${dpInfo.reason || 'Cutoff date expired. Inspection calls must be raised at least 5 days before DP Date.'}`, 'error');
                            }
                        }}
                    >
                        <button
                            onClick={(e) => {
                                if (isDisabled) {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    return;
                                }
                                setShowForm(true);
                            }}
                            disabled={isDisabled}
                            title={hoverMessage}
                            className="poa-raise-btn"
                            style={{
                                minHeight: 32, padding: '0 12px', borderRadius: 8, fontSize: 13,
                                fontWeight: 500, border: isDisabled ? '1px solid #e2e8f0' : 'none',
                                cursor: isDisabled ? 'not-allowed' : 'pointer',
                                background: isDisabled ? '#f1f5f9' : '#2563eb',
                                color: isDisabled ? '#94a3b8' : '#fff',
                                pointerEvents: isDisabled ? 'none' : 'auto',
                                whiteSpace: 'nowrap'
                            }}
                        >
                            {isAllDispatched ? 'All dispatched' : isPaymentFullyBlocked ? 'Raise call (blocked)' : (hasActiveProcessCall && hasActiveFinalCall) ? 'Calls in progress' : effectiveCaseNoMissing ? 'Raise call (disabled)' : isDpDisabled ? 'Cutoff expired' : 'Raise call'}
                        </button>
                    </div>
                    {isPlantBlocked && !isPaymentFullyBlocked && !isDisabled && (
                        <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 4 }}>
                            Final blocked, payment pending
                        </div>
                    )}
                    {(hasActiveProcessCall || hasActiveFinalCall) && !isAllDispatched && !isPaymentFullyBlocked && (
                        <div style={{ fontSize: 12, color: '#b45309', marginTop: 4 }}>
                            {hasActiveProcessCall && hasActiveFinalCall ? 'Both calls in progress' : hasActiveProcessCall ? 'Process call in progress' : 'Final call in progress'}
                        </div>
                    )}
                    {effectiveCaseNoMissing && !isAllDispatched && !(hasActiveProcessCall || hasActiveFinalCall) && !isPaymentFullyBlocked && (
                        <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 4 }}>
                            Case no. missing
                        </div>
                    )}
                    {isDpDisabled && !isAllDispatched && !effectiveCaseNoMissing && !(hasActiveProcessCall || hasActiveFinalCall) && !isPaymentFullyBlocked && (
                        <div style={{ fontSize: 12, color: '#b91c1c', marginTop: 4 }}>
                            DP cutoff expired
                        </div>
                    )}
                </td>
            </tr>
            {showForm && !isDisabled && (
                <RaiseRailPadCallWrapper
                    srItem={item}
                    poNo={poNo}
                    plantId={plantId}
                    vendorCode={vendorCode}
                    onClose={() => {
                        setShowForm(false);
                        if (onRefreshData) onRefreshData();
                    }}
                    onSubmitInspectionCall={onSubmitInspectionCall}
                    isPlantBlocked={isPlantBlocked}
                    activeProcessSrNos={activeProcessSrNos}
                    activeFinalSrNos={activeFinalSrNos}
                />
            )}
        </>
    );
};

// ─── PO Row (with Expandable accordion) ──────────────────────────────────────
const PoRow = ({ po, index, isLast, onSubmitInspectionCall, plantId, vendorCode, setViewingPdfUrl, onRefreshData, isPlantBlocked = false, activeProcessSrNos = new Set(), activeFinalSrNos = new Set(), onNotify }) => {
    const [expanded, setExpanded] = useState(false);

    // Sort items numerically by SR No / poSerialNo
    const items = [...(po.poItem || po.srItems || [])].sort((a, b) => {
        const getNum = (obj) => {
            const val = obj.itemSrNo || obj.srNo || obj.poSerialNo;
            if (!val) return 0;
            const str = String(val).trim();
            const parts = str.split('/');
            const lastPart = parts[parts.length - 1];
            return parseInt(lastPart, 10) || 0;
        };
        return getNum(a) - getNum(b);
    });
    const activeSrCount = items.filter(s => s.due > 0).length;
    const totalPoQty = po.qty || items.reduce((acc, s) => acc + (s.orderedQty || s.ordered || 0), 0);
    const acceptedQty = po.finalQtyAcceptedTillNow != null
        ? Number(po.finalQtyAcceptedTillNow)
        : items.reduce((acc, s) => acc + Number(s.acceptedTillNow || s.accepted || 0), 0);
    const remainingQty = po.quantityRemaining != null
        ? Number(po.quantityRemaining)
        : items.reduce((acc, s) => acc + Number(s.due != null ? s.due : Math.max(0, Number(s.orderedQty || s.ordered || 0) - Number(s.acceptedTillNow || s.accepted || 0))), 0);
    const caseNoValue = po.caseNo || po.case_no || '';
    const isCaseNoMissing = !caseNoValue ||
        String(caseNoValue).trim() === '' ||
        String(caseNoValue).trim().toUpperCase() === 'N/A' ||
        String(caseNoValue).trim().toUpperCase() === 'NA' ||
        String(caseNoValue).trim() === '-' ||
        String(caseNoValue).trim().toUpperCase() === 'NULL' ||
        String(caseNoValue).trim().toUpperCase() === 'UNDEFINED';

    return (
        <>
            {/* Main PO Row */}
            <tr
                onClick={() => setExpanded(p => !p)}
                style={{
                    borderBottom: (!expanded && !isLast) ? '1px solid #f1f5f9' : 'none',
                    cursor: 'pointer',
                    background: expanded ? '#f8fafc' : '#fff'
                }}
                className="poa-po-row"
                aria-expanded={expanded}
            >
                {/* Expand toggle */}
                <td style={{ padding: '16px 14px', width: 44, verticalAlign: 'top' }}>
                    <div style={{
                        width: 28, height: 28, borderRadius: 8,
                        background: expanded ? '#eff6ff' : 'transparent',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: expanded ? '#2563eb' : '#64748b', flexShrink: 0
                    }} aria-hidden="true">
                        <ChevronRight size={16} strokeWidth={1.5} className={`poa-chev${expanded ? ' is-open' : ''}`} />
                    </div>
                </td>
                {/* PO No. & Date */}
                <td style={{ padding: '16px 8px', verticalAlign: 'top' }}>
                    <div
                        onClick={(e) => {
                            if (po.pdfPath) {
                                e.stopPropagation();
                                setViewingPdfUrl(po.pdfPath);
                            }
                        }}
                        style={{
                            fontWeight: 600,
                            color: po.pdfPath ? '#2563eb' : '#1e293b',
                            fontSize: 14,
                            textDecoration: po.pdfPath ? 'underline' : 'none',
                            textUnderlineOffset: 3,
                            cursor: po.pdfPath ? 'pointer' : 'default'
                        }}
                    >
                        {po.poNoWithPrefix || po.poNo}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                        Dated {formatDateDDMMYYYY(po.poDate)}
                    </div>
                </td>
                {/* Case No. */}
                <td style={{ padding: '16px 8px', verticalAlign: 'top' }}>
                    <div style={{ fontSize: 13, color: isCaseNoMissing ? '#dc2626' : '#334155', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>
                        {caseNoValue || 'N/A'}
                    </div>
                </td>
                {/* PO Quantity */}
                <td style={{ padding: '16px 8px', textAlign: 'center', verticalAlign: 'top' }}>
                    <div style={qtyStyle('#1e293b')}>{(totalPoQty || 0).toLocaleString()}</div>
                    <div style={unitStyle}>{po.unit || po.uom || 'Nos.'}</div>
                </td>
                {/* Final Quantity Accepted Till Now — the one figure in colour (progress) */}
                <td style={{ padding: '16px 8px', textAlign: 'center', verticalAlign: 'top' }}>
                    <div style={qtyStyle('#15803d')}>{(acceptedQty || 0).toLocaleString()}</div>
                    <div style={unitStyle}>{po.unit || po.uom || 'Nos.'}</div>
                </td>
                {/* Quantity Remaining — normal work still to do, not an error */}
                <td style={{ padding: '16px 8px', textAlign: 'center', verticalAlign: 'top' }}>
                    <div style={qtyStyle('#1e293b')}>{(remainingQty || 0).toLocaleString()}</div>
                    <div style={unitStyle}>{po.unit || po.uom || 'Nos.'}</div>
                </td>
                {/* Total Value */}
                <td style={{ padding: '16px 12px', textAlign: 'right', verticalAlign: 'top' }}>
                    <div style={qtyStyle('#1e293b')}>
                        ₹{((po.totalValue || 0) / 100000).toFixed(2)}L
                    </div>
                    <div style={unitStyle}>
                        {items.length} SR Item{items.length > 1 ? 's' : ''}
                    </div>
                </td>

            </tr>

            {/* Expanded Sub-Table */}
            {expanded && (
                <tr style={{ borderBottom: isLast ? 'none' : '1px solid #e2e8f0' }}>
                    <td colSpan={7} style={{ padding: 0 }}>
                        <div style={{
                            margin: '0 12px 12px 44px',
                            border: '1px solid #e2e8f0',
                            borderRadius: 8,
                            overflow: 'hidden',
                            background: '#fff'
                        }}>
                            {/* Sub-table header */}
                            <div style={{
                                background: '#f8fafc', borderBottom: '1px solid #e2e8f0',
                                padding: '10px 12px',
                                display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap'
                            }}>
                                <span style={{ color: '#0f172a', fontWeight: 600, fontSize: 13 }}>
                                    Sr. items of {po.poNoWithPrefix || po.poNo}
                                </span>
                                <span style={{ color: '#64748b', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                                    {items.length} item{items.length === 1 ? '' : 's'}
                                </span>
                            </div>

                            {/* Inner scrollable table */}
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 850 }}>
                                    <thead>
                                        <tr style={{ background: '#fff' }}>
                                            <th style={thStyle}>Sr.</th>
                                            <th style={thStyle}>Description of stores</th>
                                            <th style={thStyle}>Consignee</th>
                                            <th style={{ ...thStyle, textAlign: 'center' }}>Qty on order</th>
                                            <th style={{ ...thStyle, textAlign: 'center' }}>Offered till now</th>
                                            <th style={{ ...thStyle, textAlign: 'center' }}>Accepted till now</th>
                                            <th style={{ ...thStyle, textAlign: 'center' }}>Remaining</th>
                                            <th style={{ ...thStyle, textAlign: 'center' }}>DP / ext. DP date</th>
                                            <th style={{ ...thStyle, textAlign: 'center' }}>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {items.map((item, idx) => (
                                            <SrItemRow
                                                key={item.itemSrNo || item.srNo || idx}
                                                item={item}
                                                poNo={po.poNo}
                                                isLast={idx === items.length - 1}
                                                onSubmitInspectionCall={onSubmitInspectionCall}
                                                idx={idx}
                                                plantId={plantId}
                                                vendorCode={vendorCode}
                                                isCaseNoMissing={isCaseNoMissing}
                                                onRefreshData={onRefreshData}
                                                isPlantBlocked={isPlantBlocked}
                                                activeProcessSrNos={activeProcessSrNos}
                                                activeFinalSrNos={activeFinalSrNos}
                                                onNotify={onNotify}
                                            />
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </td>
                </tr>
            )}
        </>
    );
};

// Quantities: one size and weight, tabular digits so columns line up; units muted beneath
const qtyStyle = (color) => ({ fontWeight: 600, color, fontSize: 14, fontVariantNumeric: 'tabular-nums' });
const unitStyle = { fontSize: 12, color: '#94a3b8', marginTop: 2 };

// Sentence-case header labels on a quiet surface (FRONTEND_DESIGN_RULES §1.3)
const thStyle = {
    padding: '10px 12px',
    fontSize: 12, fontWeight: 500,
    color: '#64748b',
    borderBottom: '1px solid #e2e8f0',
    whiteSpace: 'nowrap'
};

// ─── Main Dashboard ───────────────────────────────────────────────────────────
const PoAssignedDashboard = ({ vendorCode, plantId }) => {
    const [search, setSearch] = useState('');
    const [perPage, setPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [viewingPdfUrl, setViewingPdfUrl] = useState(null);
    const [loading, setLoading] = useState(true);
    const [poDataList, setPoDataList] = useState([]);
    const [notification, setNotification] = useState(null);
    const [isPlantBlocked, setIsPlantBlocked] = useState(false);
    const [activeProcessSrNos, setActiveProcessSrNos] = useState(new Set());
    const [activeFinalSrNos, setActiveFinalSrNos] = useState(new Set());

    const fetchPoData = async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const data = await poAssignedService.getPoAssigned(vendorCode);
            setPoDataList(Array.isArray(data) ? data : (data.responseData || []));
        } catch (error) {
            console.error('Error fetching PO data:', error);
        } finally {
            if (!silent) setLoading(false);
        }
    };

    const checkPlantBlock = async () => {
        if (plantId) {
            try {
                const res = await inspectionCallService.checkPlantPaymentBlock(plantId, vendorCode);
                setIsPlantBlocked(Boolean(res?.isBlocked));
            } catch (err) {
                console.error("Error checking plant payment block:", err);
            }
        }
    };

    useEffect(() => {
        if (vendorCode) {
            fetchPoData();
            checkPlantBlock();
            const fetchActiveCalls = async () => {
                try {
                    const cleanVendorCode = (vendorCode || '').replace(/^:/, '');
                    const calls = await inspectionCallService.getByVendor(cleanVendorCode);
                    const BLOCK_ACTIONS = new Set(['CREATED', 'VERIFY', 'MAIN_IE_SCHEDULE_CALL', 'INITIATE_CALL']);
                    // Process (RPP): up to MAX_PENDING_PROCESS_CALLS pending per plant + PO Sr (backend RailProcessCallLimitValidator); Final: one at a time
                    const MAX_PENDING_PROCESS_CALLS = 5;
                    const normPlant = (v) => String(v || '').replace(/^:/, '').trim().toUpperCase();
                    const currentPlant = normPlant(plantId);
                    const processCounts = new Map();
                    const activeProcess = new Set();
                    const activeFinal = new Set();
                    (Array.isArray(calls) ? calls : (calls?.responseData || []))
                        .filter(c => {
                            const action = (c.latestAction || c.workflowStatus || c.status || '').toUpperCase().trim();
                            return BLOCK_ACTIONS.has(action);
                        })
                        .forEach(c => {
                            const po = String(c.poNo || c.po_no || '').trim();
                            const sr = String(c.poSr || c.po_sr || '').trim();
                            if (!po || !sr) return;
                            const key = `${po}_${sr}`;
                            const type = (c.callType || '').toUpperCase();
                            const prefix = (c.callNo || c.call_no || '').toUpperCase().slice(0, 3);
                            if (type === 'PROCESS' || prefix === 'RPP') {
                                // count only this plant's calls (a call without a plant still counts, to stay safe)
                                const callPlant = normPlant(c.plantId || c.plant_id);
                                if (currentPlant && callPlant && callPlant !== currentPlant) return;
                                const n = (processCounts.get(key) || 0) + 1;
                                processCounts.set(key, n);
                                if (n >= MAX_PENDING_PROCESS_CALLS) activeProcess.add(key);
                            } else activeFinal.add(key);
                        });
                    setActiveProcessSrNos(activeProcess);
                    setActiveFinalSrNos(activeFinal);
                } catch (err) {
                    console.error('Error fetching active calls:', err);
                }
            };
            fetchActiveCalls();
        }
    }, [vendorCode, plantId]);

    const activePOs = poDataList.filter(p => (p.status || 'Active') === 'Active').length;
    const pendingCalls = poDataList.reduce((acc, po) =>
        acc + (po.poItem || po.srItems || []).filter(s => (s.due || 0) > 0).length, 0);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return poDataList;
        return poDataList.filter(po => {
            const poNo = String(po.poNo || '').toLowerCase();
            const rly = String(po.rlyShortName || '').toLowerCase();
            const auth = String(po.purchasingAuthority || '').toLowerCase();
            const cat = String(po.itemCategory || po.poDes || '').toLowerCase();
            const caseNo = String(po.caseNo || po.case_no || '').toLowerCase();
            const items = po.poItem || po.srItems || [];
            const itemMatches = items.some(item => {
                const desc = String(item.description || item.itemDesc || item.itemDescription || '').toLowerCase();
                const sr = String(item.itemSrNo || item.srNo || item.poSerialNo || '').toLowerCase();
                const drg = String(item.drawingNo || item.drgNo || '').toLowerCase();
                return desc.includes(q) || sr.includes(q) || drg.includes(q);
            });
            return poNo.includes(q) || rly.includes(q) || auth.includes(q) || cat.includes(q) || caseNo.includes(q) || itemMatches;
        });
    }, [search, poDataList]);

    const totalPages = Math.ceil(filtered.length / perPage) || 1;

    useEffect(() => {
        if (page > totalPages && totalPages > 0) {
            setPage(1);
        }
    }, [page, totalPages]);

    const paginated = filtered.slice((page - 1) * perPage, page * perPage);

    const showNotification = (message, type = 'success') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 5000);
    };

    const onSubmitInspectionCall = async (payload) => {
        try {
            const res = await inspectionCallService.create(payload);
            const callNo = (typeof res === 'string' && res)
                || res?.callNo
                || res?.responseData?.callNo
                || res?.data?.callNo
                || res?.responseData
                || (payload?.callType === 'PROCESS' ? 'RPP-SUCCESS' : 'RPF-SUCCESS');

            const isProcess = payload?.callType === 'PROCESS' || String(callNo).startsWith('RPP');
            const callTypeLabel = isProcess ? 'Process' : 'Final';
            showNotification(`${callTypeLabel} inspection call raised · Call no. ${callNo}`, 'success');

            // Silent re-fetches after submit so backend DB update reflects without blanking the table
            fetchPoData(true);
            setTimeout(() => fetchPoData(true), 1500);

            return res;
        } catch (err) {
            console.error("Error creating inspection call:", err);
            showNotification(err?.response?.data?.message || err?.message || 'Failed to raise inspection call', 'error');
            throw err;
        }
    };

    if (viewingPdfUrl) {
        return (
            <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', height: '80vh', gap: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <button
                        onClick={() => setViewingPdfUrl(null)}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            minHeight: 40,
                            padding: '0 16px',
                            backgroundColor: '#fff',
                            color: '#0f172a',
                            border: '1px solid #e2e8f0',
                            borderRadius: 8,
                            cursor: 'pointer',
                            fontWeight: 500
                        }}
                        type="button"
                        className="poa-back-btn"
                    >
                        <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Back
                    </button>
                    <span style={{ fontWeight: 600, color: '#0f172a', fontSize: 16 }}>PO document</span>
                </div>
                {viewingPdfUrl.includes('ireps.gov.in') ? (
                    <div style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '40px 24px',
                        background: '#fff',
                        border: '1px solid #e2e8f0',
                        borderRadius: 12,
                        textAlign: 'center',
                        margin: '20px auto',
                        maxWidth: '650px',
                        width: '100%'
                    }}>
                        <div style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '50%',
                            backgroundColor: '#f1f5f9',
                            color: '#64748b',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginBottom: '16px'
                        }}>
                            <FileText size={24} strokeWidth={1.5} aria-hidden="true" />
                        </div>
                        <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#0f172a', margin: '0 0 8px' }}>
                            This PO is on IREPS
                        </h3>
                        <p style={{ fontSize: '14px', color: '#475569', maxWidth: '480px', lineHeight: 1.6, margin: '0 0 20px' }}>
                            The Indian Railways portal (ireps.gov.in) does not allow its documents to be shown inside other sites. Open it in a new tab to view the PO
                        </p>
                        <a
                            href={viewingPdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                minHeight: '40px',
                                padding: '0 20px',
                                background: '#2563eb',
                                color: '#ffffff',
                                fontSize: '14px',
                                fontWeight: 500,
                                textDecoration: 'none',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                border: 'none'
                            }}
                            className="poa-open-btn"
                        >
                            <span>Open PO document</span>
                            <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
                        </a>
                    </div>
                ) : (
                    <iframe
                        src={viewingPdfUrl}
                        title="PO PDF"
                        style={{
                            width: '100%',
                            height: '100%',
                            border: '1px solid #cbd5e1',
                            borderRadius: 12,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
                        }}
                    />
                )}
            </div>
        );
    }

    return (
        <div className="fade-in">
            <style>{`
                @keyframes pulse {
                    0% { opacity: 0.6; }
                    50% { opacity: 1; }
                    100% { opacity: 0.6; }
                }
            `}</style>

            {/* ── Toast Notification ── */}
            {notification && (
                <div role="status" className="poa-toast" style={{
                    position: 'fixed', top: 20, right: 20, zIndex: 9999, maxWidth: 'min(420px, calc(100vw - 40px))',
                    background: notification.type === 'success' ? '#f0fdf4' : '#fef2f2',
                    color: notification.type === 'success' ? '#166534' : '#991b1b',
                    border: `1px solid ${notification.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
                    padding: '12px 16px', borderRadius: '10px',
                    boxShadow: '0 10px 30px rgba(15,23,42,0.10)', fontWeight: 500, fontSize: '13px',
                    display: 'flex', alignItems: 'center', gap: '8px'
                }}>
                    {notification.message}
                </div>
            )}

            {/* ── Page Header & Filter Bar Container ── */}
            <div className="poa-head-card" style={{
                background: '#fff',
                padding: '20px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                marginBottom: '16px'
            }}>
                {/* ── Page Header ── */}
                <div style={{ marginBottom: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
                        <div style={{ minWidth: 0, flex: '1 1 320px' }}>
                            <h2 style={{ margin: '0 0 4px', color: '#1e293b', fontSize: 20, fontWeight: 600 }}>
                                PO Assigned to Vendor
                            </h2>
                            <p style={{ margin: 0, color: '#64748b', fontSize: 13 }}>
                                Active Rail Pad purchase orders. Expand a PO to see its items and raise inspection calls.
                            </p>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', marginLeft: 'auto' }}>
                            <SyncPOButton
                                vendorCode={vendorCode}
                                plantId={plantId}
                                onSuccess={() => fetchPoData()}
                                onError={(err) => showNotification('Sync failed: ' + err.message, 'error')}
                            />
                        </div>

                    </div>
                </div>

                {/* ── Filter Bar ── */}
                <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    gap: 12, flexWrap: 'wrap'
                }}>
                    <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 360 }}>
                        <Search size={16} strokeWidth={1.5} aria-hidden="true" style={{
                            position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8'
                        }} />
                        <input
                            type="search"
                            className="poa-input"
                            aria-label="Search POs"
                            placeholder="Search PO no. or authority"
                            value={search}
                            onChange={e => { setSearch(e.target.value); setPage(1); }}
                            style={{
                                width: '100%', height: 40, padding: '0 12px 0 36px', boxSizing: 'border-box',
                                border: '1px solid #e2e8f0', borderRadius: 8,
                                fontSize: 13, color: '#1e293b', background: '#fff'
                            }}
                        />
                    </div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#64748b' }}>
                        <span>Show</span>
                        <SelectMenu
                            width="112px"
                            className="poa-input"
                            value={perPage}
                            onChange={e => { setPerPage(Number(e.target.value)); setPage(1); }}
                            style={{
                                height: 40, padding: '0 8px', border: '1px solid #e2e8f0',
                                borderRadius: 8, fontSize: 13, color: '#1e293b', background: '#fff', cursor: 'pointer'
                            }}
                        >
                            {[5, 10, 20, 50].map(n => <option key={n} value={n}>{n} / page</option>)}
                        </SelectMenu>
                    </label>
                </div>
            </div>

            {/* ── Plant Payment Block Alert Banner ── */}
            {isPlantBlocked && (
                <div role="alert" style={{
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    borderRadius: '12px',
                    padding: '12px 16px',
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '12px'
                }}>
                    <AlertTriangle size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} />
                    <div>
                        <div style={{ fontWeight: 600, color: '#991b1b', fontSize: '14px' }}>
                            Final Call Raising is Blocked for this Plant
                        </div>
                        <div style={{ color: '#b91c1c', fontSize: '13px', marginTop: '2px', lineHeight: 1.4 }}>
                            This plant has pending cancellation / rejection charges. Final (RPF) calls are blocked until payment details are submitted and approved. Process (RPP) calls can still be raised.
                        </div>
                    </div>
                </div>
            )}

            {/* ── Main Table ── */}
            <div style={{
                background: '#fff', borderRadius: 12,
                border: '1px solid #e2e8f0', overflow: 'hidden',
                boxShadow: '0 1px 2px rgba(15,23,42,0.04)'
            }}>
                <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
                        <thead>
                            <tr style={{ background: '#f8fafc' }}>
                                <th style={thStyle}></th>
                                <th style={thStyle}>PO No. &amp; Date</th>
                                <th style={thStyle}>IBS Case No.</th>
                                <th style={{ ...thStyle, textAlign: 'center' }}>PO Quantity</th>
                                <th style={{ ...thStyle, textAlign: 'center' }}>Accepted till now</th>
                                <th style={{ ...thStyle, textAlign: 'center' }}>Remaining</th>
                                <th style={{ ...thStyle, textAlign: 'right' }}>Total PO Value</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                Array.from({ length: 5 }).map((_, i) => (
                                    <tr key={i} style={{ animation: 'pulse 1.5s infinite ease-in-out' }}>
                                        <td style={{ padding: '20px 12px' }}><div style={{ width: 28, height: 28, background: '#f1f5f9', borderRadius: 8 }}></div></td>
                                        <td style={{ padding: '20px 8px' }}>
                                            <div style={{ width: 120, height: 14, background: '#f1f5f9', borderRadius: 4, marginBottom: 4 }}></div>
                                            <div style={{ width: 80, height: 10, background: '#f1f5f9', borderRadius: 4 }}></div>
                                        </td>
                                        <td style={{ padding: '20px 8px' }}><div style={{ width: 110, height: 12, background: '#f1f5f9', borderRadius: 4 }}></div></td>
                                        <td style={{ padding: '20px 8px' }}><div style={{ width: 60, height: 14, background: '#f1f5f9', borderRadius: 4, margin: '0 auto' }}></div></td>
                                        <td style={{ padding: '20px 8px' }}><div style={{ width: 70, height: 14, background: '#f1f5f9', borderRadius: 4, margin: '0 auto' }}></div></td>
                                        <td style={{ padding: '20px 8px' }}><div style={{ width: 70, height: 14, background: '#f1f5f9', borderRadius: 4, margin: '0 auto' }}></div></td>
                                        <td style={{ padding: '20px 8px' }}><div style={{ width: 80, height: 14, background: '#f1f5f9', borderRadius: 4, marginLeft: 'auto' }}></div></td>
                                    </tr>
                                ))
                            ) : paginated.length === 0 ? (
                                <tr>
                                    <td colSpan={7} style={{ textAlign: 'center', padding: '48px 16px', color: '#64748b', fontSize: 13 }}>
                                        <FileSearch size={24} strokeWidth={1.5} aria-hidden="true" style={{ color: '#94a3b8', marginBottom: 8 }} />
                                        <div style={{ fontWeight: 600, color: '#1e293b', fontSize: 14 }}>
                                            {search ? 'No POs match your search' : 'No purchase orders assigned yet'}
                                        </div>
                                        <div style={{ marginTop: 4 }}>
                                            {search ? 'Try another PO number or authority' : 'Use Sync PO to fetch the latest POs from IREPS'}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                paginated.map((po, idx) => (
                                    <PoRow
                                        key={po.poNo || idx}
                                        po={po}
                                        index={idx}
                                        isLast={idx === paginated.length - 1}
                                        onSubmitInspectionCall={onSubmitInspectionCall}
                                        plantId={plantId}
                                        vendorCode={vendorCode}
                                        setViewingPdfUrl={setViewingPdfUrl}
                                        onRefreshData={fetchPoData}
                                        isPlantBlocked={isPlantBlocked}
                                        activeProcessSrNos={activeProcessSrNos}
                                        activeFinalSrNos={activeFinalSrNos}
                                        onNotify={showNotification}
                                    />
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* ── Pagination ── */}
                <div style={{
                    padding: '12px 20px', background: '#f8fafc',
                    borderTop: '1px solid #e2e8f0',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    fontSize: 12, color: '#64748b', flexWrap: 'wrap', gap: 8
                }}>
                    <span>
                        Showing {filtered.length === 0 ? 0 : (page - 1) * perPage + 1} to{' '}
                        {Math.min(page * perPage, filtered.length)} of {filtered.length} PO{filtered.length !== 1 ? 's' : ''}
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                        <button
                            onClick={() => setPage(p => Math.max(1, p - 1))}
                            disabled={page === 1}
                            style={{
                                padding: '4px 12px', borderRadius: 6,
                                border: '1px solid #e2e8f0', background: '#fff',
                                color: page === 1 ? '#cbd5e1' : '#475569',
                                cursor: page === 1 ? 'not-allowed' : 'pointer', fontSize: 12, fontWeight: 600
                            }}
                        >← Previous</button>
                        <span style={{
                            padding: '4px 12px', borderRadius: 6,
                            border: '1px solid #e2e8f0', background: '#fff',
                            color: '#1e293b', fontWeight: 500, fontSize: 12, fontVariantNumeric: 'tabular-nums'
                        }}>
                            Page {page} of {totalPages || 1}
                        </span>
                        <button
                            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                            disabled={page >= totalPages}
                            style={{
                                padding: '4px 12px', borderRadius: 6,
                                border: '1px solid #e2e8f0', background: '#fff',
                                color: page >= totalPages ? '#cbd5e1' : '#475569',
                                cursor: page >= totalPages ? 'not-allowed' : 'pointer', fontSize: 12, fontWeight: 600
                            }}
                        >Next →</button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PoAssignedDashboard;
