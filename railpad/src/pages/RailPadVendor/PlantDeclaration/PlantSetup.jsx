import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus, ArrowLeft, Factory, CheckCircle2, AlertCircle } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import { plantSetupService } from '../../../services/plantSetupService';
import useRailpadDrawings from '../../../hooks/useRailpadDrawings';

const PlantSetup = ({ entries, setEntries, onRefresh, isLoading }) => {
    const cleanUnitName = (name) => {
        if (!name) return "";
        let cleaned = name;
        if (cleaned.startsWith(':')) {
            cleaned = cleaned.substring(1);
        }
        if (cleaned.includes('/')) {
            const parts = cleaned.split('/');
            return parts[1];
        }
        return cleaned;
    };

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
    const [view, setView] = useState('list'); // 'list' or 'form'
    const [statusTab, setStatusTab] = useState('PENDING'); // 'PENDING' or 'COMPLETED'
    const [numUnits, setNumUnits] = useState('');
    const [unitSections, setUnitSections] = useState([]);
    const [editingEntry, setEditingEntry] = useState(null);
    const [selectedEntry, setSelectedEntry] = useState(null);
    const [notification, setNotification] = useState(null);

    const showNotification = (message, type = 'success') => {
        setNotification({ message, type, fading: false });
        setTimeout(() => {
            setNotification(prev => prev ? { ...prev, fading: true } : null);
            setTimeout(() => setNotification(null), 400);
        }, 3000);
    };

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
    const productOptions = drawings?.padTypes?.length ? drawings.padTypes : [
        "6.00mm GRSP", "10.00mm GRSP", "6.20mm CGRSP", "10.00mm CGRSP", "6.00mm NCRGRSP", "10.00mm NCRGRSP"
    ];

    const handleNumUnitsChange = (e) => {
        const val = e.target.value;
        setNumUnits(val);
        const num = parseInt(val) || 0;
        const newSections = Array.from({ length: num }, (_, i) => ({
            id: Date.now() + i,
            unitName: '',
            address: '',
            numLines: '',
            selectedProducts: []
        }));
        setUnitSections(newSections);
    };

    const handleUnitChange = (index, field, value) => {
        const updated = [...unitSections];
        updated[index][field] = value;
        setUnitSections(updated);
    };

    const handleProductSelect = (unitIndex, product) => {
        const updated = [...unitSections];
        const currentProducts = updated[unitIndex].selectedProducts;
        if (currentProducts.find(p => p.name === product)) {
            updated[unitIndex].selectedProducts = currentProducts.filter(p => p.name !== product);
        } else {
            updated[unitIndex].selectedProducts.push({
                name: product,
                approvalNo: '',
                approvalDate: '',
                capacity: ''
            });
        }
        setUnitSections(updated);
    };

    const handleProductDetailChange = (unitIndex, prodIndex, field, value) => {
        const updated = [...unitSections];
        updated[unitIndex].selectedProducts[prodIndex][field] = value;
        setUnitSections(updated);
    };

    const handleEdit = (entry) => {
        setEditingEntry(entry);
        setNumUnits(entry.numberOfUnits);
        setUnitSections((entry.units || []).map(unit => ({
            id: unit.id,
            unitName: unit.unitName || localStorage.getItem('railpad_selectedPlantId') || '',
            address: unit.address,
            numLines: unit.numLines,
            selectedProducts: (unit.products || []).map(p => ({
                name: p.productName,
                approvalNo: p.approvalNo,
                approvalDate: p.approvalDate,
                capacity: p.capacity
            }))
        })));
        setView('form');
    };

    // Delete asks through the styled ConfirmDialog (never window.confirm); the dialog waits for the request
    const [pendingDeleteId, setPendingDeleteId] = useState(null);
    const handleDelete = (id) => setPendingDeleteId(id);
    const confirmDelete = async () => {
        try {
            await plantSetupService.delete(pendingDeleteId);
            onRefresh();
            showNotification('Plant setup deleted');
        } catch (error) {
            showNotification('Could not delete the plant setup: ' + error.message, 'error');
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
                vendorName: user?.vendorName || "",
                vendorCode: user?.vendorCode || "",
                numberOfUnits: parseInt(numUnits) || 0,
                plantId: plantId || "1",
                shift: "General",
                createdBy: user?.userId || 1,
                updatedBy: user?.userId || 1,
                units: unitSections.map(unit => ({
                    unitName: unit.unitName,
                    address: unit.address,
                    numLines: parseInt(unit.numLines) || 0,
                    products: (unit.selectedProducts || []).map(prod => ({
                        productName: prod.name,
                        approvalNo: prod.approvalNo,
                        approvalDate: prod.approvalDate,
                        capacity: parseInt(prod.capacity) || 0
                    }))
                }))
            };

            if (editingEntry) {
                await plantSetupService.update(editingEntry.id, payload);
                showNotification('Plant setup updated successfully');
            } else {
                await plantSetupService.create(payload);
                showNotification('Plant setup created successfully');
            }

            onRefresh();
            setView('list');
            setNumUnits(0);
            setUnitSections([]);
            setEditingEntry(null);
        } catch (error) {
            showNotification('Error saving plant setup: ' + error.message, 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleViewDetails = (entry) => {
        setSelectedEntry(entry);
        setView('details');
    };

    const SkeletonRow = () => (
        <tr style={{ animation: 'pulse 1.5s infinite ease-in-out' }}>
            <td style={{ padding: '20px 12px' }}>
                <div style={{ width: 120, height: 14, background: '#f1f5f9', borderRadius: 4, marginBottom: 6 }}></div>
                <div style={{ width: 80, height: 10, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 60, height: 14, background: '#f1f5f9', borderRadius: 4, marginBottom: 6 }}></div>
                <div style={{ width: 50, height: 10, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 60, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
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
                boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                marginBottom: '16px'
            }}>
                <div className="section-header" style={{ marginBottom: view === 'list' ? '16px' : '0', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ minWidth: 0 }}>
                        <h2 style={{ fontSize: '20px', fontWeight: 600, color: '#1e293b', margin: '0 0 4px 0' }}>Plant Setup</h2>
                        <p style={{ color: '#64748b', fontSize: '13px', margin: 0 }}>Plant units and RDSO approval details</p>
                    </div>
                    {view === 'list' && (
                        <button
                            type="button"
                            className="btn-primary"
                            aria-disabled={(entries || []).length > 0}
                            title={(entries || []).length > 0 ? 'A plant setup already exists (one per plant)' : 'Add new entry'}
                            style={(entries || []).length > 0 ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                            onClick={() => {
                                if ((entries || []).length > 0) {
                                    showNotification("Plant setup already exists. Only one setup is allowed per plant.", "error");
                                    return;
                                }
                                setView('form');
                                setEditingEntry(null);
                                setNumUnits(1);
                                setUnitSections([{
                                    id: Date.now(),
                                    unitName: localStorage.getItem('railpad_selectedPlantId') || '',
                                    address: '',
                                    numLines: '',
                                    selectedProducts: []
                                }]);
                            }}
                        >
                            <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                            Add new entry
                        </button>
                    )}
                </div>

                {view === 'list' && (
                    // Pending / Verified: same segmented control as Inventory — the white pill glides to the selected status
                    <div className="seg" role="tablist" aria-label="Status"
                        style={{ '--seg-count': 2, '--seg-index': statusTab === 'COMPLETED' ? 1 : 0 }}>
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
                )}
            </div>

            {view === 'list' ? (
                <div className="fade-in">

                    <div className="table-container fade-in">
                        <table>
                            <thead>
                                <tr>
                                    <th>Manufacturer & Code</th>
                                    <th>Units & Shift</th>
                                    <th>No. of Lines</th>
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
                                            <td style={{ fontWeight: '600', color: 'var(--primary-color)' }}>
                                                {user?.vendorName} ({user?.vendorCode})
                                            </td>
                                            <td>
                                                <div style={{ fontWeight: 600, color: '#1e293b', fontVariantNumeric: 'tabular-nums' }}>{entry.numberOfUnits} units</div>
                                                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{entry.shift} Shift</div>
                                            </td>
                                            <td>
                                                {entry.units?.reduce((acc, u) => acc + (u.numLines || 0), 0) || 0} Lines
                                            </td>
                                            <td>
                                                <span className={`badge ${verifiedStatuses.includes(entry.status) ? 'badge-verified' : 'badge-pending'} `}>
                                                    {entry.status}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div className="action-buttons-group" style={{ justifyContent: 'center' }}>
                                                    <button onClick={() => handleViewDetails(entry)} className="btn-icon-action view">
                                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                                                        Details
                                                    </button>
                                                    {pendingStatuses.includes(entry.status) && (
                                                        <>
                                                            <button onClick={() => handleEdit(entry)} className="btn-icon-action edit">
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
                                ) : (
                                    <tr>
                                        <td colSpan="5" style={{ padding: 0, border: 0 }}>
                                            <EmptyState
                                                title={statusTab === 'PENDING' ? 'No pending entries' : 'No verified entries yet'}
                                                hint={statusTab === 'PENDING' ? 'Use Add new entry to declare this plant' : 'Entries appear here once the IE verifies them'} />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : view === 'form' ? (
                <div className="form-container fade-in">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '20px', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px' }}>
                        <h3 style={{ margin: 0, color: '#1e293b', fontSize: '16px', fontWeight: 600 }}>
                            {editingEntry ? 'Edit plant setup' : 'New plant setup'}
                        </h3>
                        <button type="button" className="btn-secondary" onClick={() => setView('list')}>Cancel</button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', marginBottom: '32px' }}>
                            <div className="form-group">
                                <label className="form-label">Vendor Name</label>
                                <input className="form-input" value={user?.vendorName} disabled style={{ background: '#f1f5f9' }} />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Vendor Code</label>
                                <input className="form-input" value={user?.vendorCode} disabled style={{ background: '#f1f5f9' }} />
                            </div>
                            {/* 
                            <div className="form-group">
                                <label className="form-label">NO. of Units</label>
                                <input
                                    type="number"
                                    className="form-input"
                                    placeholder="Enter units count"
                                    value={numUnits}
                                    onChange={handleNumUnitsChange}
                                    min="0"
                                    required
                                    disabled={editingEntry !== null}
                                />
                            </div>
                            */}
                        </div>

                        {unitSections.map((unit, unitIdx) => (
                            <div key={unitIdx} className="unit-section fade-in">
                                <h4>Unit {unitIdx + 1} Details</h4>
                                <div className="form-grid">
                                    <div className="form-group">
                                        <label className="form-label">Unit Name</label>
                                        <input
                                            className="form-input"
                                            value={cleanUnitName(unit.unitName)}
                                            required
                                            readOnly
                                            style={{ background: '#f1f5f9', cursor: 'not-allowed' }}
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">No. of Lines</label>
                                        <input
                                            type="number"
                                            className="form-input"
                                            value={unit.numLines}
                                            onChange={(e) => handleUnitChange(unitIdx, 'numLines', e.target.value)}
                                            required
                                        />
                                    </div>
                                </div>
                                <div className="form-group" style={{ marginBottom: '20px' }}>
                                    <label className="form-label">Address of Unit</label>
                                    <textarea
                                        className="form-textarea"
                                        rows="2"
                                        value={unit.address}
                                        onChange={(e) => handleUnitChange(unitIdx, 'address', e.target.value)}
                                        required
                                    ></textarea>
                                </div>

                                {/* 
                                <div className="form-group" style={{ marginBottom: '20px' }}>
                                    <label className="form-label">Production Items Selection <span style={{ fontWeight: 'normal', color: 'var(--text-muted)', fontSize: '11px' }}>(Optional)</span></label>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '10px', marginTop: '4px' }}>
                                        {productOptions.map(prod => (
                                            <div
                                                key={prod}
                                                onClick={() => handleProductSelect(unitIdx, prod)}
                                                style={{
                                                    padding: '10px 14px',
                                                    borderRadius: '12px',
                                                    fontSize: '11px',
                                                    fontWeight: '700',
                                                    cursor: 'pointer',
                                                    border: '1px solid var(--border-color)',
                                                    background: unit.selectedProducts.find(p => p.name === prod) ? 'rgba(66, 129, 140, 0.1)' : 'white',
                                                    color: unit.selectedProducts.find(p => p.name === prod) ? 'var(--primary-color)' : 'var(--text-muted)',
                                                    transition: 'all 0.2s',
                                                    textAlign: 'center',
                                                    borderColor: unit.selectedProducts.find(p => p.name === prod) ? 'var(--primary-color)' : 'var(--border-color)'
                                                }}
                                            >
                                                {prod}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {unit.selectedProducts.map((prod, pIdx) => (
                                    <div key={pIdx} style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', marginTop: '12px', border: '1px solid rgba(66, 129, 140, 0.15)' }}>
                                        <div style={{ fontWeight: '800', marginBottom: '12px', fontSize: '11px', color: 'var(--primary-color)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                            RDSO Approval for {prod.name} <span style={{ fontWeight: 'normal', color: 'var(--text-muted)', fontSize: '10px', textTransform: 'none' }}>(Optional)</span>
                                        </div>
                                        <div className="form-grid">
                                            <div className="form-group">
                                                <label className="form-label">RDSO Appr. No. <span style={{ fontWeight: 'normal', color: 'var(--text-muted)' }}>(Optional)</span></label>
                                                <input
                                                    className="form-input"
                                                    value={prod.approvalNo}
                                                    onChange={(e) => handleProductDetailChange(unitIdx, pIdx, 'approvalNo', e.target.value)}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label className="form-label">date <span style={{ fontWeight: 'normal', color: 'var(--text-muted)' }}>(Optional)</span></label>
                                                <input
                                                    type="date"
                                                    className="form-input"
                                                    value={prod.approvalDate}
                                                    onChange={(e) => handleProductDetailChange(unitIdx, pIdx, 'approvalDate', e.target.value)}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label className="form-label">Approved Capacity <span style={{ fontWeight: 'normal', color: 'var(--text-muted)' }}>(Optional)</span></label>
                                                <input
                                                    type="number"
                                                    className="form-input"
                                                    value={prod.capacity}
                                                    onChange={(e) => handleProductDetailChange(unitIdx, pIdx, 'capacity', e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                                */}
                            </div>
                        ))}

                        <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
                            <button type="submit" className="btn-primary" style={{ minWidth: '180px' }} disabled={isSaving} aria-busy={isSaving}>
                                {isSaving && <span className="ps-spinner" aria-hidden="true" />}
                                {isSaving ? 'Saving…' : (editingEntry ? 'Update entry' : 'Submit declaration')}
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="details-container fade-in" style={{ background: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-sm)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '20px', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px' }}>
                        <div style={{ minWidth: 0 }}>
                            <h3 style={{ margin: 0, color: '#1e293b', fontSize: '16px', fontWeight: 600 }}>Plant setup details</h3>
                            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>Plant and unit verification details</p>
                        </div>
                        <button type="button" className="btn-secondary" onClick={() => setView('list')}>
                            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />Back to list
                        </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px', padding: '16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px' }}>
                        <div>
                            <span style={psLabel}>Manufacturer</span>
                            <div style={psValue}>{user?.vendorName}</div>
                        </div>
                        <div>
                            <span style={psLabel}>Total units</span>
                            <div style={psValue}>{selectedEntry?.numberOfUnits} units</div>
                        </div>
                        <div>
                            <span style={psLabel}>Status</span>
                            <span className={`badge ${verifiedStatuses.includes(selectedEntry?.status) ? 'badge-verified' : 'badge-pending'}`}>
                                {selectedEntry?.status}
                            </span>
                        </div>
                    </div>

                    <div className="unit-details-section">
                        <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>Unit details</h4>
                        {selectedEntry?.units?.map((unit, uIdx) => (
                            <div key={uIdx} style={{
                                marginBottom: '12px',
                                padding: '16px',
                                background: '#fff',
                                borderRadius: '10px',
                                border: '1px solid #e2e8f0',
                                display: 'flex',
                                gap: '16px',
                                alignItems: 'center',
                                flexWrap: 'wrap'
                            }}>
                                <span style={{ width: 36, height: 36, borderRadius: 8, background: '#f1f5f9', color: '#64748b',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <Factory size={18} strokeWidth={1.5} aria-hidden="true" />
                                </span>

                                {/* Unit name · lines · address */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', flexGrow: 1, alignItems: 'start' }}>
                                    <div>
                                        <span style={psLabel}>Unit name</span>
                                        <span style={psValue}>{cleanUnitName(unit.unitName)}</span>
                                    </div>
                                    <div>
                                        <span style={psLabel}>No. of lines</span>
                                        <span style={{ ...psValue, fontVariantNumeric: 'tabular-nums' }}>{unit.numLines} lines</span>
                                    </div>
                                    <div>
                                        <span style={psLabel}>Address of unit</span>
                                        <span style={{ ...psValue, fontWeight: 400 }}>{unit.address}</span>
                                    </div>
                                </div>
                                
                                {/* 
                                <div className="table-container small-table" style={{ margin: 0, borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Product</th>
                                                <th>Approval No.</th>
                                                <th>Approval Date</th>
                                                <th>Capacity</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {unit.products?.map((prod, pIdx) => (
                                                <tr key={pIdx}>
                                                    <td style={{ fontWeight: '700' }}>{prod.productName}</td>
                                                    <td>{prod.approvalNo}</td>
                                                    <td>{prod.approvalDate}</td>
                                                    <td style={{ fontWeight: '600' }}>{prod.capacity} Pcs/M</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                */}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Notification Toast */}
            {notification && createPortal(
                <div className="pv-notification-container" style={{
                    position: 'fixed',
                    top: '24px',
                    right: '24px',
                    zIndex: 99999,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    pointerEvents: 'none'
                }}>
                    <div 
                        className={`pv-notification ${notification.type} ${notification.fading ? 'fade-out' : ''}`}
                        style={{
                            pointerEvents: 'auto',
                            width: 'min(420px, calc(100vw - 48px))',
                            padding: '12px 16px',
                            borderRadius: '12px',
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                            boxShadow: '0 10px 30px rgba(15, 23, 42, 0.10)',
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '12px',
                            boxSizing: 'border-box'
                        }}
                    >
                        {notification.type === 'success'
                            ? <CheckCircle2 size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: '#16a34a', flexShrink: 0, marginTop: 1 }} />
                            : <AlertCircle size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} />}
                        <div role="status" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <span style={{
                                display: 'block',
                                fontWeight: 600,
                                fontSize: '14px', 
                                color: '#1e293b',
                                lineHeight: '1.2',
                                margin: 0
                            }}>
                                {notification.type === 'success' ? 'Done' : 'Attention'}
                            </span>
                            <span style={{
                                display: 'block',
                                fontSize: '13px',
                                color: '#64748b',
                                lineHeight: '1.4',
                                fontWeight: 400,
                                margin: 0
                            }}>
                                {notification.message}
                            </span>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            <ConfirmDialog
                open={pendingDeleteId !== null}
                title="Delete this plant setup?"
                message="The plant setup and its unit details will be removed. This cannot be undone."
                confirmLabel="Delete setup"
                tone="danger"
                onConfirm={confirmDelete}
                onCancel={() => setPendingDeleteId(null)}
            />
            <style>{`
                .ps-spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent;
                  animation: ps-spin 700ms linear infinite; }
                @keyframes ps-spin { to { transform: rotate(360deg); } }
                @media (prefers-reduced-motion: reduce) { .ps-spinner { animation-duration: 1.5s; } }
            `}</style>
        </div>
    );
};

// Detail labels / values: sentence case, quiet labels, one value weight (FRONTEND_DESIGN_RULES §1.3)
const psLabel = { display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' };
const psValue = { display: 'block', fontSize: '14px', fontWeight: 600, color: '#1e293b' };

export default PlantSetup;
