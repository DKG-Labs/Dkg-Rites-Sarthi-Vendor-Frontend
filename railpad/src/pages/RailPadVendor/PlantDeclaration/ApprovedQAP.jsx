import React, { useState, useEffect, useRef } from 'react';
import { approvedQAPService } from '../../../services/approvedQAPService';
import { ChevronDown, Plus, Pencil, ArrowLeft, Info, CheckCircle2, AlertCircle } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import useRailpadDrawings from '../../../hooks/useRailpadDrawings';
import SelectMenu from '../../../components/common/SelectMenu';

const PAD_TYPES = ["6.00mm GRSP", "10.00mm GRSP", "6.20mm CGRSP", "10.00mm CGRSP", "6.00mm NCRGRSP", "10.00mm NCRGRSP"];
const APPROVING_AUTHORITIES = ["RDSO", "Zonal Railway", "Ministry of Railways", "Other"];

const emptyForm = () => ({
    qapNo: '',
    approvalDate: '',
    effectiveDate: '',
    approvingAuthority: '',
    validityDate: '',
    selectedPadTypes: [],
    minMixingTime: '', maxMixingTime: '',
    minMixingTemp: '', maxMixingTemp: '',
    mixingWeight: '',
    minCuringTime: '', maxCuringTime: '',
    minCuringTemp: '', maxCuringTemp: '',
    minCuringPressure: '', maxCuringPressure: ''
});

const getBadgeClass = (status) => {
    if (status === 'COMPLETED' || status === 'VERIFIED' || status === 'APPROVED') return 'badge-verified';
    if (status === 'REJECTED') return 'badge-rejected';
    return 'badge-pending';
};

const summarizeMixing = (params) => {
    if (!params) return '—';
    const parts = [];
    if (params.minMixingTime || params.maxMixingTime) parts.push(`Time: ${params.minMixingTime}-${params.maxMixingTime}m`);
    if (params.minMixingTemp || params.maxMixingTemp) parts.push(`Temp: ${params.minMixingTemp}-${params.maxMixingTemp}°C`);
    return parts.join(' | ') || '—';
};

const summarizeMoulding = (params) => {
    if (!params) return '—';
    const parts = [];
    if (params.minCuringTime || params.maxCuringTime) parts.push(`Time: ${params.minCuringTime}-${params.maxCuringTime}m`);
    if (params.minCuringTemp || params.maxCuringTemp) parts.push(`Temp: ${params.minCuringTemp}-${params.maxCuringTemp}°C`);
    if (params.minCuringPressure || params.maxCuringPressure) parts.push(`Press: ${params.minCuringPressure}-${params.maxCuringPressure} Kg/cm²`);
    return parts.join(' | ') || '—';
};

/* ── Section title: step marker + sentence-case heading (quiet, outlined — FRONTEND_DESIGN_RULES §1.3) ── */
const SectionTitle = ({ step, children }) => (
    <div className="qap-section-title">
        <span className="qap-step" aria-hidden="true">{step}</span>
        <h3>{children}</h3>
    </div>
);

/* Validity date in the past (IST date strings yyyy-mm-dd) */
const isExpired = (date) => {
    if (!date) return false;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return new Date(`${date}T00:00:00`) < today;
};

const QAP_CSS = `
    .qap-title { font-size: 20px; font-weight: 600; color: #1e293b; margin: 0 0 4px; }
    .qap-sub { font-size: 13px; color: #64748b; margin: 0; }
    .qap-section-title { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
    .qap-section-title h3 { margin: 0; font-size: 14px; font-weight: 600; color: #1e293b; }
    .qap-step { width: 22px; height: 22px; border-radius: 50%; border: 1px solid #cbd5e1; color: #64748b; font-size: 11px; font-weight: 600;
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .qap-subhead { margin: 0 0 10px; font-size: 13px; font-weight: 600; color: #334155; }
    /* Fields fit the width: 5 across on wide screens, fewer on tablets, 1 on phones */
    .qap-grid { display: grid !important; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)) !important; gap: 12px 16px !important; }
    .qap-empty { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 20px; border: 1px dashed #cbd5e1;
      border-radius: 10px; background: #fff; color: #64748b; font-size: 13px; text-align: center; }
    .qap-toast { position: fixed; top: 20px; right: 20px; z-index: 100001; display: flex; align-items: flex-start; gap: 8px;
      max-width: min(420px, calc(100vw - 40px)); padding: 12px 16px; border-radius: 10px; font-size: 13px; font-weight: 500;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.10); animation: qap-fade 200ms cubic-bezier(0.2, 0, 0, 1); }
    .qap-toast.is-success { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; }
    .qap-toast.is-error { background: #fef2f2; color: #991b1b; border: 1px solid #fecaca; }
    .qap-toast svg { flex-shrink: 0; margin-top: 1px; }
    .qap-spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent;
      animation: qap-spin 700ms linear infinite; }
    @keyframes qap-fade { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
    @keyframes qap-spin { to { transform: rotate(360deg); } }
    @media (max-width: 640px) { .qap-grid { grid-template-columns: 1fr !important; } }
    @media (prefers-reduced-motion: reduce) { .qap-toast { animation: none; } .qap-spinner { animation-duration: 1.5s; } }
`;

/* ── Multi-select Dropdown ─────────────────────────────────────────────── */
const MultiSelect = ({ options, selected, onChange }) => {
    const [open, setOpen] = useState(false);
    const containerRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
        };
        if (open) document.addEventListener('mousedown', handleClickOutside);
        else document.removeEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [open]);

    const toggle = (val) => {
        const next = selected.includes(val) ? selected.filter(v => v !== val) : [...selected, val];
        onChange(next);
    };

    return (
        <div style={{ position: 'relative' }} ref={containerRef}>
            <div 
                onClick={() => setOpen(o => !o)}
                style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 12px',
                    border: open ? '1px solid #3b82f6' : '1px solid #cbd5e1',
                    borderRadius: '8px',
                    background: '#fff',
                    cursor: 'pointer',
                    minHeight: '40px',
                    boxSizing: 'border-box',
                    boxShadow: open ? '0 0 0 3px rgba(59,130,246,0.12)' : 'none',
                    transition: 'border-color 150ms cubic-bezier(0.2, 0, 0, 1), box-shadow 150ms cubic-bezier(0.2, 0, 0, 1)'
                }}
            >
                {selected.length === 0 && <span style={{ color: '#94a3b8', fontSize: '13px' }}>Select pad types</span>}
                {selected.map(s => (
                    <span key={s} style={{
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        padding: '4px 10px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        fontWeight: '600',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                    }}>
                        {s}
                        <span 
                            onClick={e => { e.stopPropagation(); toggle(s); }}
                            style={{ cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', lineHeight: 1 }}
                        >×</span>
                    </span>
                ))}
                <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" style={{ marginLeft: 'auto', color: '#94a3b8', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 150ms cubic-bezier(0.2, 0, 0, 1)' }} />
            </div>
            {open && (
                <div style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    left: 0,
                    right: 0,
                    background: '#fff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05)',
                    zIndex: 50,
                    maxHeight: '220px',
                    overflowY: 'auto',
                    padding: '8px'
                }}>
                    {options.map(opt => (
                        <div 
                            key={opt} 
                            onClick={() => toggle(opt)} 
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                padding: '10px 12px',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                background: selected.includes(opt) ? '#eff6ff' : 'transparent',
                                transition: 'background-color 150ms cubic-bezier(0.2, 0, 0, 1)'
                            }}
                            onMouseEnter={e => !selected.includes(opt) && (e.currentTarget.style.background = '#f8fafc')}
                            onMouseLeave={e => !selected.includes(opt) && (e.currentTarget.style.background = 'transparent')}
                        >
                            <span style={{
                                width: '18px',
                                height: '18px',
                                border: selected.includes(opt) ? 'none' : '2px solid #cbd5e1',
                                background: selected.includes(opt) ? '#2563eb' : '#fff',
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                {selected.includes(opt) && <svg width="10" height="10" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                            </span>
                            <span style={{ fontSize: '14px', color: '#1e293b', fontWeight: selected.includes(opt) ? '600' : '400' }}>{opt}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

/* ── Product Params Block ────────────────────────────────── */
const ProductParamsBlock = ({ form, onChange }) => {
    const field = (key) => (
        <input
            type="number"
            step="0.01"
            className="form-input"
            value={form[key] || ''}
            onChange={e => onChange(key, e.target.value)}
            placeholder="—"
        />
    );

    return (
        <div style={{
            border: '1px solid #e2e8f0',
            borderRadius: '12px',
            overflow: 'hidden',
            marginBottom: '16px',
            background: '#fff'
        }}>
            {/* Header: a quiet surface step, no gradient */}
            <div style={{ background: '#f8fafc', padding: '10px 16px', borderBottom: '1px solid #e2e8f0' }}>
                <span style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>Process limits for the selected pad types</span>
            </div>

            <div style={{ padding: '16px' }}>
                <div className="qap-subhead">Mixing</div>
                <div className="form-grid qap-grid" style={{ marginBottom: '20px' }}>
                    <div className="form-group">
                        <label className="form-label">Min Mixing Time (min)</label>
                        {field('minMixingTime')}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Max Mixing Time (min)</label>
                        {field('maxMixingTime')}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Min Mixing Temp (°C)</label>
                        {field('minMixingTemp')}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Max Mixing Temp (°C)</label>
                        {field('maxMixingTemp')}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Mixing Weight (Kg)</label>
                        {field('mixingWeight')}
                    </div>
                </div>

                <div className="qap-subhead">Moulding</div>
                <div className="form-grid qap-grid">
                    <div className="form-group">
                        <label className="form-label">Min Curing Time (min)</label>
                        {field('minCuringTime')}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Max Curing Time (min)</label>
                        {field('maxCuringTime')}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Min Curing Temp (°C)</label>
                        {field('minCuringTemp')}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Max Curing Temp (°C)</label>
                        {field('maxCuringTemp')}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Min Curing Pressure (Kg/cm²)</label>
                        {field('minCuringPressure')}
                    </div>
                    <div className="form-group">
                        <label className="form-label">Max Curing Pressure (Kg/cm²)</label>
                        {field('maxCuringPressure')}
                    </div>
                </div>
            </div>
        </div>
    );
};

const ApprovedQAP = ({ entries, setEntries, onRefresh, isLoading }) => {
    // Pad types from the Admin masters (backend); bundled list until loaded / if unavailable
    const drawings = useRailpadDrawings();
    const padTypeOptions = drawings?.padTypes?.length ? drawings.padTypes : PAD_TYPES;
    const user = (() => {
        const vName = localStorage.getItem('railpad_vendorName');
        const vCode = localStorage.getItem('railpad_vendorCode');
        const uId = localStorage.getItem('railpad_userId');

        return {
            vendorName: vName || "",
            vendorCode: vCode || "",
            userId: uId || "1"
        };
    })();

    const [view, setView] = useState('list');
    const [statusTab, setStatusTab] = useState('PENDING');
    const [isSaving, setIsSaving] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(emptyForm());

    const pendingStatuses = ['CREATED', 'PENDING', 'NOT_STARTED', 'IN_PROGRESS', 'CREATE', 'RETURNED', 'RESUBMITTED'];
    const verifiedStatuses = ['COMPLETED', 'VERIFIED', 'APPROVED'];

    const filteredEntries = (entries || []).filter(entry => {
        if (statusTab === 'PENDING') return pendingStatuses.includes(entry.status);
        return verifiedStatuses.includes(entry.status);
    });

    const pendingCount = (entries || []).filter(e => pendingStatuses.includes(e.status)).length;
    const verifiedCount = (entries || []).filter(e => verifiedStatuses.includes(e.status)).length;

    const setField = (key, val) => setForm(f => ({ ...f, [key]: val }));

    const handlePadTypeChange = (selected) => {
        setForm(f => ({ ...f, selectedPadTypes: selected }));
    };

    const handleParamChange = (key, val) => {
        setForm(f => ({ ...f, [key]: val }));
    };

    const openAdd = () => {
        setForm(emptyForm());
        setEditingId(null);
        setView('form');
    };

    const openView = (entry) => {
        const firstProduct = entry.productDetails?.[0] || {};
        setForm({
            qapNo: entry.qapNo,
            approvalDate: entry.approvalDate,
            effectiveDate: entry.effectiveDate,
            approvingAuthority: entry.approvingAuthority,
            validityDate: entry.validityDate,
            selectedPadTypes: entry.productDetails.map(d => d.padType),
            minMixingTime: firstProduct.minMixingTime !== null && firstProduct.minMixingTime !== undefined ? firstProduct.minMixingTime : '',
            maxMixingTime: firstProduct.maxMixingTime !== null && firstProduct.maxMixingTime !== undefined ? firstProduct.maxMixingTime : '',
            minMixingTemp: firstProduct.minMixingTemp !== null && firstProduct.minMixingTemp !== undefined ? firstProduct.minMixingTemp : '',
            maxMixingTemp: firstProduct.maxMixingTemp !== null && firstProduct.maxMixingTemp !== undefined ? firstProduct.maxMixingTemp : '',
            mixingWeight: firstProduct.mixingWeight !== null && firstProduct.mixingWeight !== undefined ? firstProduct.mixingWeight : '',
            minCuringTime: firstProduct.minCuringTime !== null && firstProduct.minCuringTime !== undefined ? firstProduct.minCuringTime : '',
            maxCuringTime: firstProduct.maxCuringTime !== null && firstProduct.maxCuringTime !== undefined ? firstProduct.maxCuringTime : '',
            minCuringTemp: firstProduct.minCuringTemp !== null && firstProduct.minCuringTemp !== undefined ? firstProduct.minCuringTemp : '',
            maxCuringTemp: firstProduct.maxCuringTemp !== null && firstProduct.maxCuringTemp !== undefined ? firstProduct.maxCuringTemp : '',
            minCuringPressure: firstProduct.minCuringPressure !== null && firstProduct.minCuringPressure !== undefined ? firstProduct.minCuringPressure : '',
            maxCuringPressure: firstProduct.maxCuringPressure !== null && firstProduct.maxCuringPressure !== undefined ? firstProduct.maxCuringPressure : ''
        });
        setEditingId(entry.id);
        setView('view');
    };

    const openEdit = (entry) => {
        openView(entry);
        setView('form');
    };

    // Results as toasts and delete through the styled ConfirmDialog — never alert / confirm (FRONTEND_DESIGN_RULES §1.4)
    const [toast, setToast] = useState(null);
    const notify = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3500);
    };
    const [pendingDelete, setPendingDelete] = useState(null);
    const handleDelete = (id) => setPendingDelete(entries.find(e => e.id === id) || { id });
    const confirmDelete = async () => {
        try {
            await approvedQAPService.delete(pendingDelete.id);
            onRefresh();
            notify('QAP entry deleted');
        } catch (error) {
            notify('Could not delete the QAP entry: ' + error.message, 'error');
        } finally {
            setPendingDelete(null);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (form.selectedPadTypes.length === 0) {
            notify('Select at least one rail pad type', 'error');
            return;
        }

        setIsSaving(true);
        try {
            const plantId = localStorage.getItem('railpad_selectedPlantId');
            const productDetails = form.selectedPadTypes.map(pt => ({
                padType: pt,
                minMixingTime: form.minMixingTime !== '' ? parseFloat(form.minMixingTime) : null,
                maxMixingTime: form.maxMixingTime !== '' ? parseFloat(form.maxMixingTime) : null,
                minMixingTemp: form.minMixingTemp !== '' ? parseFloat(form.minMixingTemp) : null,
                maxMixingTemp: form.maxMixingTemp !== '' ? parseFloat(form.maxMixingTemp) : null,
                mixingWeight: form.mixingWeight !== '' ? parseFloat(form.mixingWeight) : null,
                minCuringTime: form.minCuringTime !== '' ? parseFloat(form.minCuringTime) : null,
                maxCuringTime: form.maxCuringTime !== '' ? parseFloat(form.maxCuringTime) : null,
                minCuringTemp: form.minCuringTemp !== '' ? parseFloat(form.minCuringTemp) : null,
                maxCuringTemp: form.maxCuringTemp !== '' ? parseFloat(form.maxCuringTemp) : null,
                minCuringPressure: form.minCuringPressure !== '' ? parseFloat(form.minCuringPressure) : null,
                maxCuringPressure: form.maxCuringPressure !== '' ? parseFloat(form.maxCuringPressure) : null
            }));

            const payload = {
                vendorName: user?.vendorName || "",
                vendorCode: user?.vendorCode || "",
                plantId: plantId || "1",
                shift: "General",
                qapNo: form.qapNo,
                approvingAuthority: form.approvingAuthority,
                approvalDate: form.approvalDate,
                effectiveDate: form.effectiveDate,
                validityDate: form.validityDate,
                status: "PENDING",
                createdBy: user?.userId || 1,
                updatedBy: user?.userId || 1,
                productDetails: productDetails
            };

            if (editingId) {
                await approvedQAPService.update(editingId, payload);
            } else {
                await approvedQAPService.create(payload);
            }

            onRefresh();
            setView('list');
            notify(editingId ? 'QAP entry updated' : 'QAP entry submitted');
            setEditingId(null);
        } catch (error) {
            notify('Could not save the QAP entry: ' + error.message, 'error');
        } finally {
            setIsSaving(false);
        }
    };

    // Toast + delete confirmation, rendered by every view below
    const overlays = (
        <>
            {toast && (
                <div role="status" className={`qap-toast is-${toast.type}`}>
                    {toast.type === 'error'
                        ? <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                        : <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />}
                    <span>{toast.message}</span>
                </div>
            )}
            <ConfirmDialog
                open={pendingDelete !== null}
                title="Delete this QAP entry?"
                message="The QAP entry and its process limits will be removed. This cannot be undone."
                detail={pendingDelete?.qapNo ? `QAP no. ${pendingDelete.qapNo}` : undefined}
                confirmLabel="Delete entry"
                tone="danger"
                onConfirm={confirmDelete}
                onCancel={() => setPendingDelete(null)}
            />
            <style>{QAP_CSS}</style>
        </>
    );

    if (view === 'view') {
        const entry = entries.find(e => e.id === editingId);
        return (
            <div className="fade-in">
                {overlays}
                <div className="section-header" style={{ marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ minWidth: 0 }}>
                        <h2 className="qap-title">QAP details</h2>
                        <p className="qap-sub">QAP no. <strong style={{ color: '#1e293b', fontWeight: 600 }}>{entry?.qapNo}</strong></p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {entry && pendingStatuses.includes(entry.status) && (
                            <button type="button" className="btn-primary" onClick={() => openEdit(entry)}>
                                <Pencil size={16} strokeWidth={1.5} aria-hidden="true" />Edit
                            </button>
                        )}
                        <button type="button" className="btn-secondary" onClick={() => setView('list')}>
                            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />Back to list
                        </button>
                    </div>
                </div>

                <div className="details-card fade-in">
                    <SectionTitle step="A">QAP document details</SectionTitle>
                    <div className="info-grid">
                        <div className="info-item">
                            <div className="info-label">QAP No.</div>
                            <div className="info-value">{entry?.qapNo}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Approving Authority</div>
                            <div className="info-value">{entry?.approvingAuthority}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Approval Date</div>
                            <div className="info-value">{entry?.approvalDate}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Effective Date</div>
                            <div className="info-value">{entry?.effectiveDate}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Validity Date</div>
                            {/* Red only once the QAP has expired */}
                            <div className="info-value" style={{ color: isExpired(entry?.validityDate) ? '#dc2626' : undefined }}>
                                {entry?.validityDate}{isExpired(entry?.validityDate) ? ' · expired' : ''}
                            </div>
                        </div>
                    </div>

                    <div className="section-divider"></div>

                    <SectionTitle step="B">Process parameters</SectionTitle>

                    <div style={{ marginBottom: '16px' }}>
                        <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px' }}>Applied rail pad types</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {entry?.productDetails?.map(d => (
                                <span key={d.padType} style={{
                                    background: '#eff6ff',
                                    color: '#1d4ed8',
                                    padding: '4px 10px',
                                    borderRadius: '6px',
                                    fontSize: '12px',
                                    fontWeight: 500
                                }}>
                                    {d.padType}
                                </span>
                            ))}
                        </div>
                    </div>

                    <div className="params-grid fade-in">
                        {(() => {
                            const params = entry?.productDetails?.[0] || {};
                            return (
                                <>
                                    <div className="param-box">
                                        <div className="param-box-header">
                                            <h4>Mixing</h4>
                                        </div>
                                        {[
                                            ['Min Time', params.minMixingTime !== null && params.minMixingTime !== undefined ? `${params.minMixingTime} min` : '—'],
                                            ['Max Time', params.maxMixingTime !== null && params.maxMixingTime !== undefined ? `${params.maxMixingTime} min` : '—'],
                                            ['Min Temp', params.minMixingTemp !== null && params.minMixingTemp !== undefined ? `${params.minMixingTemp} °C` : '—'],
                                            ['Max Temp', params.maxMixingTemp !== null && params.maxMixingTemp !== undefined ? `${params.maxMixingTemp} °C` : '—'],
                                            ['Batch Weight', params.mixingWeight !== null && params.mixingWeight !== undefined ? `${params.mixingWeight} Kg` : '—'],
                                        ].map(([l, v]) => (
                                            <div key={l} className="param-row">
                                                <span className="param-label">{l}</span>
                                                <span className="param-value">{v}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="param-box">
                                        <div className="param-box-header">
                                            <h4>Moulding</h4>
                                        </div>
                                        {[
                                            ['Min Cure Time', params.minCuringTime !== null && params.minCuringTime !== undefined ? `${params.minCuringTime} min` : '—'],
                                            ['Max Cure Time', params.maxCuringTime !== null && params.maxCuringTime !== undefined ? `${params.maxCuringTime} min` : '—'],
                                            ['Min Temp', params.minCuringTemp !== null && params.minCuringTemp !== undefined ? `${params.minCuringTemp} °C` : '—'],
                                            ['Max Temp', params.maxCuringTemp !== null && params.maxCuringTemp !== undefined ? `${params.maxCuringTemp} °C` : '—'],
                                            ['Min Pressure', params.minCuringPressure !== null && params.minCuringPressure !== undefined ? `${params.minCuringPressure} Kg/cm²` : '—'],
                                            ['Max Pressure', params.maxCuringPressure !== null && params.maxCuringPressure !== undefined ? `${params.maxCuringPressure} Kg/cm²` : '—'],
                                        ].map(([l, v]) => (
                                            <div key={l} className="param-row">
                                                <span className="param-label">{l}</span>
                                                <span className="param-value">{v}</span>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            );
                        })()}
                    </div>
                </div>
            </div>
        );
    }

    if (view === 'form') {
        return (
            <div className="fade-in">
                {overlays}
                <div className="section-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ minWidth: 0 }}>
                        <h2 className="qap-title">{editingId ? 'Edit QAP entry' : 'New QAP entry'}</h2>
                        <p className="qap-sub">Approved QAP limits for rail pad mixing and moulding</p>
                    </div>
                    <button type="button" className="btn-secondary" onClick={() => setView('list')}>Cancel</button>
                </div>

                <form onSubmit={handleSubmit}>
                    {/* Section A */}
                    <div className="form-container fade-in" style={{ marginBottom: '16px' }}>
                        <SectionTitle step="A">QAP document details</SectionTitle>
                        <div className="form-grid qap-grid">
                            <div className="form-group"><label className="form-label">QAP No. *</label><input className="form-input" value={form.qapNo} onChange={e => setField('qapNo', e.target.value)} required /></div>
                            <div className="form-group"><label className="form-label">Approving Authority *</label>
                                <SelectMenu className="form-select" value={form.approvingAuthority} onChange={e => setField('approvingAuthority', e.target.value)} required>
                                    <option value="">Select Authority</option>
                                    {APPROVING_AUTHORITIES.map(a => <option key={a} value={a}>{a}</option>)}
                                </SelectMenu>
                            </div>
                            <div className="form-group"><label className="form-label">Approval Date *</label><input type="date" className="form-input" value={form.approvalDate} onChange={e => setField('approvalDate', e.target.value)} required /></div>
                            <div className="form-group"><label className="form-label">Effective Date *</label><input type="date" className="form-input" value={form.effectiveDate} onChange={e => setField('effectiveDate', e.target.value)} required /></div>
                            <div className="form-group"><label className="form-label">Validity Date *</label><input type="date" className="form-input" value={form.validityDate} onChange={e => setField('validityDate', e.target.value)} required /></div>
                        </div>
                    </div>

                    <div className="form-container fade-in" style={{ marginTop: '16px' }}>
                        <SectionTitle step="B">Pad types and process limits</SectionTitle>
                        <div className="form-group" style={{ maxWidth: '600px', marginBottom: '20px' }}>
                            <label className="form-label">Rail pad type(s) *</label>
                            <MultiSelect options={padTypeOptions} selected={form.selectedPadTypes} onChange={handlePadTypeChange} />
                        </div>

                        {form.selectedPadTypes.length > 0 ? (
                            <ProductParamsBlock form={form} onChange={handleParamChange} />
                        ) : (
                            <div className="qap-empty">
                                <Info size={18} strokeWidth={1.5} aria-hidden="true" />
                                Select at least one rail pad type to enter its process limits
                            </div>
                        )}
                    </div>

                    <div className="form-actions">
                        <button type="submit" className="btn-primary" disabled={isSaving} aria-busy={isSaving} style={{ minWidth: '180px' }}>
                            {isSaving && <span className="qap-spinner" aria-hidden="true" />}
                            {isSaving ? 'Saving…' : 'Submit QAP entry'}
                        </button>
                    </div>
                </form>
            </div>
        );
    }

    const SkeletonRow = () => (
        <tr style={{ animation: 'pulse 1.5s infinite ease-in-out' }}>
            <td style={{ padding: '20px 12px' }}>
                <div style={{ width: 100, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 140, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 120, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 120, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 70, height: 24, background: '#f1f5f9', borderRadius: 12 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                    <div style={{ width: 60, height: 28, background: '#f1f5f9', borderRadius: 8 }}></div>
                    <div style={{ width: 60, height: 28, background: '#f1f5f9', borderRadius: 8 }}></div>
                </div>
            </td>
        </tr>
    );

    return (
        <div className="fade-in">
            {overlays}
            <div style={{
                background: '#fff',
                padding: '20px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                marginBottom: '16px'
            }}>
                <div className="section-header" style={{ marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ minWidth: 0 }}>
                        <h2 className="qap-title">Approved QAP values</h2>
                        <p className="qap-sub">Reference limits the IE checks process records against</p>
                    </div>
                    <button type="button" className="btn-primary" onClick={openAdd}>
                        <Plus size={16} strokeWidth={1.5} aria-hidden="true" />Add new entry
                    </button>
                </div>

                {/* Pending / Verified: shared segmented control, pill glides to the selected status */}
                <div className="seg" role="tablist" aria-label="Status" style={{ '--seg-count': 2, '--seg-index': statusTab === 'COMPLETED' ? 1 : 0, marginBottom: 0 }}>
                    <span className="seg-pill" aria-hidden="true" />
                    {[['PENDING', 'Pending', '#d97706', pendingCount], ['COMPLETED', 'Verified', '#16a34a', verifiedCount]].map(([id, label, dot, count]) => (
                        <button key={id} type="button" role="tab" aria-selected={statusTab === id}
                            className={`seg-btn${statusTab === id ? ' is-active' : ''}`} onClick={() => setStatusTab(id)}>
                            <span className="seg-dot" style={{ background: dot }} aria-hidden="true" />
                            {label}
                            <span className="seg-count">{count}</span>
                        </button>
                    ))}
                </div>
            </div>

                <div className="table-container fade-in">
                    <table>
                        <thead>
                            <tr><th>QAP No.</th><th>Pad Types</th><th>Mixing</th><th>Moulding</th><th>Status</th><th style={{ textAlign: 'center' }}>Action</th></tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <>
                                    <SkeletonRow />
                                    <SkeletonRow />
                                    <SkeletonRow />
                                    <SkeletonRow />
                                    <SkeletonRow />
                                </>
                            ) : filteredEntries.length === 0 ? (
                                    <tr><td colSpan={6} style={{ padding: 0, border: 0 }}>
                                        <EmptyState
                                            title={statusTab === 'COMPLETED' ? 'No verified QAP entries yet' : 'No pending QAP entries'}
                                            hint={statusTab === 'COMPLETED' ? 'Entries appear here once the IE verifies them' : 'Use Add new entry to declare the approved QAP limits'} />
                                    </td></tr>
                                ) : (
                                    filteredEntries.map(entry => (
                                        <tr key={entry.id}>
                                            <td style={{ fontWeight: 600, color: '#1e293b' }}>{entry.qapNo}</td>
                                            <td>{entry.productDetails?.map(d => d.padType).join(', ')}</td>
                                            <td style={{ fontSize: '11px' }}>{summarizeMixing(entry.productDetails?.[0])}</td>
                                            <td style={{ fontSize: '11px' }}>{summarizeMoulding(entry.productDetails?.[0])}</td>
                                            <td><span className={`badge ${getBadgeClass(entry.status)}`}>{entry.status}</span></td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div className="action-buttons-group" style={{ justifyContent: 'center' }}>
                                                    <button onClick={() => openView(entry)} className="btn-icon-action view">
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                                                        View
                                                    </button>
                                                    {pendingStatuses.includes(entry.status) && (
                                                        <>
                                                            <button onClick={() => openEdit(entry)} className="btn-icon-action edit">
                                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                                                Edit
                                                            </button>
                                                            <button onClick={() => handleDelete(entry.id)} className="btn-icon-action delete">
                                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
                                                                Delete
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

        </div>
    );
};

export default ApprovedQAP;
