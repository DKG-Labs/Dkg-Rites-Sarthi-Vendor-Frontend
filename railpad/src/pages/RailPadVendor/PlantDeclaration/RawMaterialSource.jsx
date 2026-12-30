import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, ArrowLeft, Eye, Pencil, Trash2, FileText, Route, CheckCircle2, AlertCircle } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import { rawMaterialService } from '../../../services/rawMaterialService';
import SelectMenu from '../../../components/common/SelectMenu';

const SectionTitle = ({ n, children }) => (
    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ background: '#eff6ff', color: '#2563eb', width: '20px', height: '20px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 500 }}>{n}</span>
        {children}
    </div>
);

const RawMaterialSource = ({ entries, setEntries, onRefresh, isLoading }) => {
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
    const [formData, setFormData] = useState({
        materialName: '',
        materialType: '',
        supplierName: '',
        docRefNo: '',
        docDate: ''
    });
    const [selectedEntry, setSelectedEntry] = useState(null);
    const [editingEntry, setEditingEntry] = useState(null);
    const [activeCard, setActiveCard] = useState('');
    const [notification, setNotification] = useState(null);
    const [pendingDeleteId, setPendingDeleteId] = useState(null);

    const notify = (message, type = 'success') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 3500);
    };

    const getActiveCardFromMaterial = (mat) => {
        if (['Virgin Material', 'Carbon Black', 'Silica', 'Nylon Cord'].includes(mat)) return mat;
        if (['Activator', 'Accelerator', 'Antioxidant', 'Plasticizer'].includes(mat)) return 'chemical';
        return '';
    };

    const MATERIAL_TABS = [
        { id: 'Virgin Material', title: 'Virgin Material – Rubber', subtitle: 'Natural & synthetic rubber' },
        { id: 'Carbon Black', title: 'Carbon Black', subtitle: 'Reinforcing filler grades' },
        { id: 'Silica', title: 'Silica', subtitle: 'Particle-size validated' },
        { id: 'Nylon Cord', title: 'Nylon Cord', subtitle: 'Denier-validated cord' },
        { id: 'chemical', title: 'Other Chemical Ingredients', subtitle: 'Activators, accelerators & more' },
    ];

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

    const materialOptions = [
        "Virgin Material", "Carbon Black", "Silica", "Nylon Cord", "Activator",
        "Accelerator", "Antioxidant", "Plasticizer"
    ];

    const dependentOptions = {
        "Virgin Material": ["Natural Rubber", "RSS1", "RSS2", "RSS3", "SBR", "PBR"],
        "Carbon Black": ["N-765", "N-330", "N-650", "N-326", "N-110"],
        "Silica": [], // Disabled
        "Nylon Cord": ["1680/2", "1260/2"],
        "Activator": ["Zinc Oxide", "Stearic Acid"],
        "Accelerator": ["CBS", "TMTD", "MBTS"],
        "Antioxidant": ["HS/TDQ", "Vul.4020", "Pil-13"],
        "Plasticizer": ["Paraffin Wax"]
    };

    const handleMaterialChange = (e) => {
        const val = e.target.value;
        setFormData({
            ...formData,
            materialName: val,
            materialType: '' // Reset dependent dropdown
        });
    };

    const handleCardClick = (tabId) => {
        setActiveCard(tabId);
        setFormData({
            ...formData,
            materialName: tabId === 'chemical' ? '' : tabId,
            materialType: ''
        });
    };

    const handleEdit = (entry) => {
        setEditingEntry(entry);
        setActiveCard(getActiveCardFromMaterial(entry.materialName));
        setFormData({
            materialName: entry.materialName,
            materialType: entry.materialType,
            supplierName: entry.supplierName,
            docRefNo: entry.docRefNo,
            docDate: entry.docDate || ''
        });
        setView('form');
    };

    // Delete asks through the styled ConfirmDialog (never window.confirm)
    const handleDelete = (id) => setPendingDeleteId(id);
    const confirmDelete = async () => {
        try {
            await rawMaterialService.delete(pendingDeleteId);
            onRefresh();
            notify('Raw material source deleted');
        } catch (error) {
            notify('Could not delete the entry: ' + error.message, 'error');
        } finally {
            setPendingDeleteId(null);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);

        try {
            const plantId = localStorage.getItem('railpad_selectedPlantId');
            const payload = {
                ...formData,
                vendorName: user?.vendorName || "",
                vendorCode: user?.vendorCode || "",
                plantId: plantId || "1",
                shift: "General",
                status: "PENDING",
                createdBy: user?.userId || 1,
                updatedBy: user?.userId || 1
            };

            if (editingEntry) {
                await rawMaterialService.update(editingEntry.id, payload);
            } else {
                await rawMaterialService.create(payload);
            }

            onRefresh();
            notify(editingEntry ? 'Raw material source updated' : 'Raw material source saved');
            setView('list');
            setFormData({
                materialName: '',
                materialType: '',
                supplierName: '',
                docRefNo: '',
                docDate: ''
            });
            setActiveCard('');
            setEditingEntry(null);
        } catch (error) {
            notify('Could not save the entry: ' + error.message, 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleViewDetails = (entry) => {
        setSelectedEntry(entry);
        setView('details');
    };

    const SkeletonRow = () => (
        <tr aria-hidden="true">
            <td style={{ padding: '20px 12px' }}>
                <div style={{ width: 120, height: 14, background: '#f1f5f9', borderRadius: 4, marginBottom: 6 }}></div>
                <div style={{ width: 80, height: 10, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 100, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 140, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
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
                        <h2 style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 4px 0' }}>Raw Material Source</h2>
                        <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: 0 }}>Supplier and document traceability for rubber, fillers, cord and chemicals</p>
                    </div>
                    {view === 'list' && (
                        <button className="btn-primary" onClick={() => { setView('form'); setEditingEntry(null); setActiveCard(''); setFormData({ materialName: '', materialType: '', supplierName: '', docRefNo: '', docDate: '' }); }}>
                            <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                            Add new entry
                        </button>
                    )}
                </div>

                {view === 'list' && (
                    <div className="seg" role="tablist" aria-label="Status"
                        style={{ '--seg-count': 2, '--seg-index': statusTab === 'COMPLETED' ? 1 : 0 }}>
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
                                    <th>Raw Material Name</th>
                                    <th>Supplier / Source</th>
                                    <th>Doc No.</th>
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
                                            <td style={{ fontWeight: 500, color: 'var(--text-main)' }}>
                                                {entry.materialName} {entry.materialType ? `(${entry.materialType})` : ''}
                                            </td>
                                            <td>{entry.supplierName}</td>
                                            <td>{entry.docRefNo}</td>
                                            <td>
                                                <span className={`badge ${verifiedStatuses.includes(entry.status) ? 'badge-verified' : 'badge-pending'}`}>
                                                    {entry.status}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div className="action-buttons-group" style={{ justifyContent: 'center' }}>
                                                    <button onClick={() => handleViewDetails(entry)} className="btn-icon-action view">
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
                                        <td colSpan="5" style={{ padding: 0, border: 0 }}>
                                            <EmptyState
                                                title={statusTab === 'PENDING' ? 'No pending sources' : 'No verified sources yet'}
                                                hint={statusTab === 'PENDING' ? 'Use Add new entry to record a supplier and its document' : 'Entries appear here once the IE verifies them'} />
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
                            {editingEntry ? 'Edit raw material source' : 'Add raw material source'}
                        </h3>
                        <button type="button" className="btn-secondary" onClick={() => setView('list')}>Cancel</button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div style={{ gridColumn: '1 / -1', marginBottom: '16px' }}>
                            <label className="form-label" style={{ marginBottom: '12px' }}>Select Material Category <span style={{ color: '#dc2626' }}>*</span></label>
                            <div className="ie-tab-grid" role="radiogroup" aria-label="Material category">
                                {MATERIAL_TABS.map(tab => (
                                    <button
                                        type="button"
                                        key={tab.id}
                                        role="radio"
                                        aria-checked={activeCard === tab.id}
                                        className={`ie-tab-card ${activeCard === tab.id ? 'active' : ''}`}
                                        onClick={() => handleCardClick(tab.id)}
                                        style={{ height: 'auto', padding: '12px 16px' }}
                                    >
                                        <h3 style={{ fontSize: '13px', marginBottom: '4px' }}>{tab.title}</h3>
                                        <p style={{ fontSize: '12px' }}>{tab.subtitle}</p>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
                            {activeCard === 'chemical' && (
                                <div className="form-group">
                                    <label className="form-label">Ingredient Category <span style={{ color: '#dc2626' }}>*</span></label>
                                    <SelectMenu
                                        className="form-select"
                                        value={formData.materialName}
                                        onChange={handleMaterialChange}
                                        required
                                    >
                                        <option value="">Select Category</option>
                                        {["Activator", "Accelerator", "Antioxidant", "Plasticizer"].map(m => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </SelectMenu>
                                </div>
                            )}

                            {activeCard && activeCard !== 'chemical' && (
                                <div className="form-group" style={{ display: 'none' }}>
                                    <input type="hidden" value={formData.materialName} />
                                </div>
                            )}

                            <div className="form-group">
                                <label className="form-label">Type of Raw Material</label>
                                {formData.materialName === 'Silica' ? (
                                <input
                                    type="text"
                                    className="form-input"
                                    value={formData.materialType}
                                    onChange={(e) => setFormData({ ...formData, materialType: e.target.value })}
                                    placeholder="Enter type of raw material"
                                />
                                ) : (
                                <SelectMenu
                                    className="form-select"
                                    value={formData.materialType}
                                    onChange={(e) => setFormData({ ...formData, materialType: e.target.value })}
                                    required
                                    disabled={!formData.materialName}
                                    style={{ background: !formData.materialName ? '#f1f5f9' : 'white' }}
                                >
                                    <option value="">Select Type</option>
                                    {formData.materialName && dependentOptions[formData.materialName].map(t => (
                                        <option key={t} value={t}>{t}</option>
                                    ))}
                                </SelectMenu>
                                )}
                                {formData.materialName === 'Silica' && (
                                    <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px' }}>
                                        Verification not applicable (as per RB)
                                    </div>
                                )}
                            </div>

                            <div className="form-group">
                                <label className="form-label">Supplier / Source</label>
                                <input
                                    className="form-input"
                                    placeholder="Enter source name"
                                    value={formData.supplierName}
                                    onChange={(e) => setFormData({ ...formData, supplierName: e.target.value })}
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Doc No.</label>
                                <input
                                    className="form-input"
                                    value={formData.docRefNo}
                                    onChange={(e) => setFormData({ ...formData, docRefNo: e.target.value })}
                                />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Document Date</label>
                                <input
                                    type="date"
                                    className="form-input"
                                    value={formData.docDate}
                                    onChange={(e) => setFormData({ ...formData, docDate: e.target.value })}
                                />
                            </div>
                        </div>

                        <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
                            <button type="submit" className="btn-primary" style={{ minWidth: '160px', justifyContent: 'center' }} disabled={isSaving}>
                                {isSaving && <span className="rms-spinner" aria-hidden="true" />}
                                {isSaving ? 'Saving…' : (editingEntry ? 'Update entry' : 'Submit entry')}
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="details-card fade-in">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <SectionTitle n={1}>Material identification</SectionTitle>
                        <button type="button" className="btn-secondary" onClick={() => setView('list')}>
                            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Back
                        </button>
                    </div>
                    <div className="info-grid">
                        <div className="info-item">
                            <div className="info-label">Material Name</div>
                            <div className="info-value">{selectedEntry?.materialName}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Material Type</div>
                            <div className="info-value">{selectedEntry?.materialType || 'N/A'}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Supplier / Source</div>
                            <div className="info-value">{selectedEntry?.supplierName}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Current Status</div>
                            <div className="info-value">
                                <span className={`badge ${verifiedStatuses.includes(selectedEntry?.status) ? 'badge-verified' : 'badge-pending'}`}>
                                    {selectedEntry?.status}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="section-divider"></div>

                    <SectionTitle n={2}>Document traceability</SectionTitle>

                    <div className="params-grid">
                        <div className="param-box">
                            <div className="param-box-header">
                                <FileText size={16} strokeWidth={1.5} aria-hidden="true" style={{ color: '#64748b' }} />
                                <h4>Reference Details</h4>
                            </div>
                            <div className="param-row">
                                <span className="param-label">Doc No.</span>
                                <span className="param-value">{selectedEntry?.docRefNo}</span>
                            </div>
                            <div className="param-row">
                                <span className="param-label">Document Date</span>
                                <span className="param-value">{selectedEntry?.docDate || 'N/A'}</span>
                            </div>
                        </div>

                        <div className="param-box">
                            <div className="param-box-header">
                                <Route size={16} strokeWidth={1.5} aria-hidden="true" style={{ color: '#64748b' }} />
                                <h4>Traceability Timeline</h4>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '4px 0' }}>
                                <div style={{ marginTop: '4px', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--primary-color)', flexShrink: 0 }}></div>
                                <div>
                                    <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-main)' }}>Stock verified</div>
                                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>Verified against physical inventory and test certificates</div>
                                </div>
                            </div>
                        </div>
                    </div>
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
                title="Delete this raw material source?"
                message="The supplier and document details will be removed. This cannot be undone."
                confirmLabel="Delete source"
                tone="danger"
                onConfirm={confirmDelete}
                onCancel={() => setPendingDeleteId(null)}
            />
            <style>{`
                .rms-spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent;
                  animation: rms-spin 700ms linear infinite; }
                @keyframes rms-spin { to { transform: rotate(360deg); } }
                @media (prefers-reduced-motion: reduce) { .rms-spinner { animation-duration: 1.5s; } }
            `}</style>
        </div>
    );
};

export default RawMaterialSource;
