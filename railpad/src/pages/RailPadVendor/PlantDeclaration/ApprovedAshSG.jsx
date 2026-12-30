import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, ArrowLeft, Eye, Pencil, Trash2, Percent, Scale, Info, CheckCircle2, AlertCircle } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import { approvedAshSGService } from '../../../services/approvedAshSGService';
import useRailpadDrawings from '../../../hooks/useRailpadDrawings';
import SelectMenu from '../../../components/common/SelectMenu';

const SectionTitle = ({ n, children }) => (
    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ background: '#eff6ff', color: '#2563eb', width: '20px', height: '20px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 500 }}>{n}</span>
        {children}
    </div>
);

const ApprovedAshSG = ({ entries, setEntries, onRefresh, isLoading }) => {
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

    const [isSaving, setIsSaving] = useState(false);
    const [view, setView] = useState('list');
    const [statusTab, setStatusTab] = useState('PENDING');
    const [padType, setPadType] = useState('');
    const [formData, setFormData] = useState({
        ashA: '', ashB: '', sgA: '', sgB: '', refNo: '', date: ''
    });
    const [errors, setErrors] = useState({});
    const [editingEntry, setEditingEntry] = useState(null);
    const [selectedEntry, setSelectedEntry] = useState(null);

    const pendingStatuses = ['CREATED', 'PENDING', 'NOT_STARTED', 'IN_PROGRESS', 'CREATE', 'RETURNED', 'RESUBMITTED'];
    const verifiedStatuses = ['COMPLETED', 'VERIFIED', 'APPROVED'];

    const filteredEntries = (entries || []).filter(entry => {
        if (statusTab === 'PENDING') {
            return pendingStatuses.includes(entry.status);
        } else {
            return verifiedStatuses.includes(entry.status);
        }
    });

    const pendingCount = (entries || []).filter(e => pendingStatuses.includes(e.status)).length;
    const verifiedCount = (entries || []).filter(e => verifiedStatuses.includes(e.status)).length;

    // Pad types from the Admin masters (backend); bundled list until loaded / if unavailable
    const drawings = useRailpadDrawings();
    const padTypes = drawings?.padTypes?.length ? drawings.padTypes : ["6.00mm GRSP", "10.00mm GRSP", "6.20mm CGRSP", "10.00mm CGRSP", "6.00mm NCRGRSP", "10.00mm NCRGRSP"];

    const isCGRSP = (pt) => pt && pt.includes('CGRSP');

    const handleFieldChange = (field, value) => {
        setFormData({ ...formData, [field]: value });
        validateField(field, value);
    };

    const validateField = (field, value) => {
        const val = parseFloat(value);
        let newErrors = { ...errors };

        if (field === 'ashA') {
            if (val > 27.0) newErrors.ashA = 'Max limit is 27.0%';
            else delete newErrors.ashA;
        } else if (field === 'ashB') {
            if (val > 20.0) newErrors.ashB = 'Max limit is 20.0%';
            else delete newErrors.ashB;
        } else if (field === 'sgA') {
            if (val > 1.27) newErrors.sgA = 'Max limit is 1.27';
            else delete newErrors.sgA;
        } else if (field === 'sgB') {
            if (val > 1.17) newErrors.sgB = 'Max limit is 1.17';
            else delete newErrors.sgB;
        }
        setErrors(newErrors);
    };

    const handleEdit = (entry) => {
        setEditingEntry(entry);
        setPadType(entry.padType);
        setFormData({
            ashA: entry.ashContentA || '',
            ashB: entry.ashContentB || '',
            sgA: entry.specificGravityA || '',
            sgB: entry.specificGravityB || '',
            refNo: entry.approvalRefNo || '',
            date: entry.approvalDate || ''
        });
        setView('form');
    };

    const [notification, setNotification] = useState(null);
    const [pendingDeleteId, setPendingDeleteId] = useState(null);
    const notify = (message, type = 'success') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 3500);
    };

    // Delete asks through the styled ConfirmDialog (never window.confirm)
    const handleDelete = (id) => setPendingDeleteId(id);
    const confirmDelete = async () => {
        try {
            await approvedAshSGService.delete(pendingDeleteId);
            onRefresh();
            notify('Baseline deleted');
        } catch (error) {
            notify('Could not delete the baseline: ' + error.message, 'error');
        } finally {
            setPendingDeleteId(null);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (Object.keys(errors).length === 0) {
            setIsSaving(true);
            try {
                const plantId = localStorage.getItem('railpad_selectedPlantId');
                const payload = {
                    vendorName: user?.vendorName || "",
                    vendorCode: user?.vendorCode || "",
                    plantId: plantId || "1",
                    shift: "General",
                    padType: padType,
                    ashContentA: parseFloat(formData.ashA),
                    specificGravityA: parseFloat(formData.sgA),
                    ashContentB: formData.ashB ? parseFloat(formData.ashB) : null,
                    specificGravityB: formData.sgB ? parseFloat(formData.sgB) : null,
                    approvalRefNo: formData.refNo,
                    approvalDate: formData.date,
                    status: "PENDING",
                    createdBy: user?.userId || 1,
                    updatedBy: user?.userId || 1
                };

                if (editingEntry) {
                    await approvedAshSGService.update(editingEntry.id, payload);
                } else {
                    await approvedAshSGService.create(payload);
                }

                onRefresh();
                notify(editingEntry ? 'Baseline updated' : 'Baseline saved');
                setView('list');
                setPadType('');
                setFormData({ ashA: '', ashB: '', sgA: '', sgB: '', refNo: '', date: '' });
                setEditingEntry(null);
            } catch (error) {
                notify('Could not save the baseline: ' + error.message, 'error');
            } finally {
                setIsSaving(false);
            }
        }
    };

    const SkeletonRow = () => (
        <tr aria-hidden="true">
            <td style={{ padding: '20px 12px' }}>
                <div style={{ width: 100, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 60, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 60, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 100, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 80, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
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
            <div style={{
                background: '#fff',
                padding: '20px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                marginBottom: '16px'
            }}>
                <div className="section-header" style={{ marginBottom: view === 'list' ? '16px' : '0' }}>
                    <div>
                        <h2 style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 4px 0' }}>Approved Ash & S.G.</h2>
                        <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: 0 }}>Approved ash content and specific gravity per pad type, used to check every lot</p>
                    </div>
                    {view === 'list' && (
                        <button className="btn-primary" onClick={() => { setView('form'); setEditingEntry(null); setPadType(''); setFormData({ ashA: '', ashB: '', sgA: '', sgB: '', refNo: '', date: '' }); }}>
                            <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                            Add baseline
                        </button>
                    )}
                </div>

                {view === 'list' && (
                    <div className="seg" role="tablist" aria-label="Status"
                        style={{ '--seg-count': 2, '--seg-index': statusTab === 'COMPLETED' ? 1 : 0, marginBottom: 0 }}>
                        <span className="seg-pill" aria-hidden="true" />
                        {[['PENDING', 'Pending', pendingCount, '#f59e0b'], ['COMPLETED', 'Verified', verifiedCount, '#16a34a']].map(([id, label, count, dot]) => (
                            <button key={id} type="button" role="tab" aria-selected={statusTab === id}
                                className={`seg-btn${statusTab === id ? ' is-active' : ''}`} onClick={() => setStatusTab(id)}>
                                <span className="seg-dot" style={{ background: dot }} aria-hidden="true" />
                                {label}
                                <span className="seg-count">{count}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {view === 'list' ? (
                <div className="fade-in">

                    <div className="table-container fade-in">
                        <table>
                            <thead>
                                <tr>
                                    <th>Rail pad type</th>
                                    <th style={{ textAlign: 'right' }}>Approved ash (%)</th>
                                    <th style={{ textAlign: 'right' }}>Approved S.G.</th>
                                    <th>Reference no.</th>
                                    <th>Date</th>
                                    <th>Status</th>
                                    <th style={{ textAlign: 'center' }}>Action</th>
                                </tr>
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
                                ) : filteredEntries.length > 0 ? (
                                    filteredEntries.map(entry => (
                                        <tr key={entry.id}>
                                            <td style={{ fontWeight: 500, color: 'var(--text-main)' }}>{entry.padType}</td>
                                            <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                                {entry.ashContentA}%
                                                {isCGRSP(entry.padType) && entry.ashContentB && ` / ${entry.ashContentB}%`}
                                            </td>
                                            <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                                {entry.specificGravityA}
                                                {isCGRSP(entry.padType) && entry.specificGravityB && ` / ${entry.specificGravityB}`}
                                            </td>
                                            <td>{entry.approvalRefNo}</td>
                                            <td>{entry.approvalDate}</td>
                                            <td>
                                                <span className={`badge ${verifiedStatuses.includes(entry.status) ? 'badge-verified' : 'badge-pending'}`}>
                                                    {entry.status}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div className="action-buttons-group" style={{ justifyContent: 'center' }}>
                                                    <button onClick={() => { setSelectedEntry(entry); setView('details'); }} className="btn-icon-action view">
                                                        <Eye size={16} strokeWidth={1.5} aria-hidden="true" />
                                                        Details
                                                    </button>
                                                    {pendingStatuses.includes(entry.status) && (
                                                        <>
                                                            <button onClick={() => handleEdit(entry)} className="btn-icon-action edit">
                                                                <Pencil size={16} strokeWidth={1.5} aria-hidden="true" />
                                                                Edit
                                                            </button>
                                                            <button onClick={() => handleDelete(entry.id)} className="btn-icon-action delete">
                                                                <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                                                                Delete
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="7" style={{ padding: 0, border: 0 }}>
                                            <EmptyState
                                                title={statusTab === 'PENDING' ? 'No pending baselines' : 'No verified baselines yet'}
                                                hint={statusTab === 'PENDING' ? 'Use Add baseline to record the approved values for a pad type' : 'Baselines appear here once the IE verifies them'} />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : view === 'form' ? (
                <div className="form-container fade-in">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
                        <h3 style={{ margin: 0, color: 'var(--text-main)', fontSize: '16px', fontWeight: 600 }}>
                            {editingEntry ? 'Edit baseline' : 'Add baseline'}
                        </h3>
                        <button type="button" className="btn-secondary" onClick={() => setView('list')}>Cancel</button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                            <div className="form-group">
                                <label className="form-label">Rail pad type</label>
                                <SelectMenu className="form-select" value={padType} onChange={(e) => setPadType(e.target.value)} required >
                                    <option value="">Select pad type</option>
                                    {padTypes.map(t => <option key={t} value={t}>{t}</option>)}
                                </SelectMenu>
                            </div>
                        </div>

                        {padType && (
                            <div style={{ marginTop: '24px' }}>
                                <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                                    <div className="form-group">
                                        <label className="form-label">Approved ash content {isCGRSP(padType) ? '(A, hard side) (%)' : '(%)'}</label>
                                        <input type="number" step="0.01" className="form-input" value={formData.ashA} onChange={(e) => handleFieldChange('ashA', e.target.value)} required />
                                        {errors.ashA && <div className="error-msg-sm">{errors.ashA}</div>}
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Approved specific gravity {isCGRSP(padType) ? '(A)' : ''}</label>
                                        <input type="number" step="0.01" className="form-input" value={formData.sgA} onChange={(e) => handleFieldChange('sgA', e.target.value)} required />
                                        {errors.sgA && <div className="error-msg-sm">{errors.sgA}</div>}
                                    </div>
                                    {isCGRSP(padType) && (
                                        <>
                                            <div className="form-group">
                                                <label className="form-label">Approved ash content (B, soft side) (%)</label>
                                                <input type="number" step="0.01" className="form-input" value={formData.ashB} onChange={(e) => handleFieldChange('ashB', e.target.value)} required />
                                                {errors.ashB && <div className="error-msg-sm">{errors.ashB}</div>}
                                            </div>
                                            <div className="form-group">
                                                <label className="form-label">Approved specific gravity (B)</label>
                                                <input type="number" step="0.01" className="form-input" value={formData.sgB} onChange={(e) => handleFieldChange('sgB', e.target.value)} required />
                                                {errors.sgB && <div className="error-msg-sm">{errors.sgB}</div>}
                                            </div>
                                        </>
                                    )}
                                    <div className="form-group">
                                        <label className="form-label">Approval letter no.</label>
                                        <input className="form-input" value={formData.refNo} onChange={(e) => setFormData({ ...formData, refNo: e.target.value })} required />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Approval date</label>
                                        <input type="date" className="form-input" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} required />
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="form-actions">
                            <button type="submit" className="btn-primary" style={{ minWidth: '160px', justifyContent: 'center' }} disabled={Object.keys(errors).length > 0 || !padType || isSaving}>
                                {isSaving && <span className="ash-spinner" aria-hidden="true" />}
                                {isSaving ? 'Saving…' : (editingEntry ? 'Update baseline' : 'Submit baseline')}
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="details-container fade-in" style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
                        <div>
                            <h3 style={{ margin: 0, color: 'var(--text-main)', fontSize: '16px', fontWeight: 600 }}>Baseline details</h3>
                            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-muted)' }}>Approved values for this pad type</p>
                        </div>
                        <button type="button" className="btn-secondary" onClick={() => setView('list')}>
                            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Back
                        </button>
                    </div>

                <div className="details-card fade-in">
                    <SectionTitle n={1}>Identification and status</SectionTitle>
                    <div className="info-grid">
                        <div className="info-item">
                            <div className="info-label">Rail Pad Type</div>
                            <div className="info-value">{selectedEntry?.padType}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Current Status</div>
                            <div className="info-value">
                                <span className={`badge ${verifiedStatuses.includes(selectedEntry?.status) ? 'badge-verified' : 'badge-pending'}`}>
                                    {selectedEntry?.status}
                                </span>
                            </div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Approval Reference</div>
                            <div className="info-value">{selectedEntry?.approvalRefNo}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Approval date</div>
                            <div className="info-value">{selectedEntry?.approvalDate}</div>
                        </div>
                    </div>

                    <div className="section-divider"></div>

                    <SectionTitle n={2}>Approved values</SectionTitle>

                    <div className="params-grid">
                        <div className="param-box">
                            <div className="param-box-header">
                                <Percent size={16} strokeWidth={1.5} aria-hidden="true" style={{ color: '#64748b' }} />
                                <h4>Approved ash content</h4>
                            </div>
                            <div style={{ padding: '16px 0' }}>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
                                    {selectedEntry?.ashContentA}%
                                    {isCGRSP(selectedEntry?.padType) && selectedEntry?.ashContentB && (
                                        <span style={{ color: '#64748b', marginLeft: '8px' }}>/ {selectedEntry?.ashContentB}%</span>
                                    )}
                                </div>
                                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                                    {isCGRSP(selectedEntry?.padType) ? 'A side / B side' : 'Approved ash content'}
                                </div>
                            </div>
                        </div>

                        <div className="param-box">
                            <div className="param-box-header">
                                <Scale size={16} strokeWidth={1.5} aria-hidden="true" style={{ color: '#64748b' }} />
                                <h4>Specific gravity</h4>
                            </div>
                            <div style={{ padding: '16px 0' }}>
                                <div style={{ fontSize: '24px', fontWeight: 600, color: 'var(--text-main)', fontVariantNumeric: 'tabular-nums' }}>
                                    {selectedEntry?.specificGravityA}
                                    {isCGRSP(selectedEntry?.padType) && selectedEntry?.specificGravityB && (
                                        <span style={{ color: '#64748b', marginLeft: '8px' }}>/ {selectedEntry?.specificGravityB}</span>
                                    )}
                                </div>
                                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                                    {isCGRSP(selectedEntry?.padType) ? 'A side / B side' : 'Approved specific gravity'}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                    {isCGRSP(selectedEntry?.padType) && (
                        <div style={{ marginTop: '20px', padding: '12px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '13px', color: '#475569', lineHeight: 1.5, display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                            <Info size={16} strokeWidth={1.5} aria-hidden="true" style={{ color: '#64748b', flexShrink: 0, marginTop: 2 }} />
                            <span>Values are shown as layer A (hard) / layer B (soft). Each layer is checked against its own baseline.</span>
                        </div>
                    )}
                </div>
            )}

            {notification && createPortal(
                <div role="status" style={{ position: 'fixed', top: '24px', right: '24px', zIndex: 99999, width: 'min(420px, calc(100vw - 48px))',
                    padding: '12px 16px', borderRadius: '12px', background: '#fff', border: '1px solid #e2e8f0',
                    boxShadow: '0 10px 30px rgba(15, 23, 42, 0.10)', display: 'flex', alignItems: 'flex-start', gap: '12px', boxSizing: 'border-box' }}>
                    {notification.type === 'success'
                        ? <CheckCircle2 size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: '#16a34a', flexShrink: 0, marginTop: 1 }} />
                        : <AlertCircle size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} />}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>{notification.type === 'success' ? 'Done' : 'Attention'}</span>
                        <span style={{ fontSize: '13px', color: '#64748b', lineHeight: 1.4 }}>{notification.message}</span>
                    </div>
                </div>,
                document.body
            )}

            <ConfirmDialog
                open={pendingDeleteId !== null}
                title="Delete this baseline?"
                message="The approved ash and S.G. values for this pad type will be removed. This cannot be undone."
                confirmLabel="Delete baseline"
                tone="danger"
                onConfirm={confirmDelete}
                onCancel={() => setPendingDeleteId(null)}
            />
            <style>{`
                .ash-spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent;
                  animation: ash-spin 700ms linear infinite; }
                @keyframes ash-spin { to { transform: rotate(360deg); } }
                @media (prefers-reduced-motion: reduce) { .ash-spinner { animation-duration: 1.5s; } }
            `}</style>
        </div>
    );
};

export default ApprovedAshSG;
