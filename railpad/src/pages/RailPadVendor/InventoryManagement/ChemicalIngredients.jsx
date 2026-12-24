import React, { useState } from 'react';
import InventoryTable from './InventoryTable';
import { validateDuplicateDocs } from './inventoryUtils';
import { FormDate, FormSelect, FormInput, FormFile } from './VirginMaterial';

const INGREDIENT_TYPES = [
    'Activator', 'Primary Accelerator', 'Secondary Accelerator', 'Tertiary Accelerator',
    'Anti-oxidant / Anti-Ozonant', 'Fillers', 'Plasticizers', 'Curing Agent',
];

const EMPTY = {
    dateOfReceipt: '', ingredientType: '', ingredientSubType: '', sourceOfSupply: '',
    invoiceNumber: '', ewayBillNumber: '', invoiceDate: '',
    ewayBillDate: '', tcNumber: '', tcDate: '',
    quantity: '', document: null,
};

const ChemicalIngredients = ({ entries, setEntries, approvedSuppliers, sourceObjects, allInvoices }) => {
    const [view, setView] = useState('list');
    const [form, setForm] = useState(EMPTY);
    const [errors, setErrors] = useState({});
    const [editId, setEditId] = useState(null);
    const [typeOpen, setTypeOpen] = useState(false);

    const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

    const availableSuppliers = React.useMemo(() => {
        if (sourceObjects && sourceObjects.length > 0) {
            const nonChemical = ['virgin material', 'carbon black', 'silica', 'nylon cord'];
            const filtered = sourceObjects.filter(src => ['VERIFIED', 'APPROVED', 'COMPLETED'].includes(String(src.status || '').toUpperCase()) && 
                src.materialName && !nonChemical.includes(src.materialName.trim().toLowerCase())
            );
            const names = [...new Set(filtered.map(src => src.supplierName).filter(Boolean))];
            return names;
        }
        return [];
    }, [sourceObjects]);

    const validate = () => {
        const errs = {};
        if (!form.dateOfReceipt) errs.dateOfReceipt = 'Required';
        if (!form.ingredientType) errs.ingredientType = 'Required';
        if (!form.sourceOfSupply) errs.sourceOfSupply = 'Required';
        if (!form.invoiceNumber.trim()) errs.invoiceNumber = 'Required';
        if (!form.ewayBillNumber.trim()) errs.ewayBillNumber = 'Required';
        if (!form.invoiceDate) errs.invoiceDate = 'Required';
        if (!form.ewayBillDate) errs.ewayBillDate = 'Required';
        if (!form.tcNumber.trim()) errs.tcNumber = 'Required';
        if (!form.tcDate) errs.tcDate = 'Required';
        if (!form.quantity || isNaN(form.quantity) || Number(form.quantity) <= 0) errs.quantity = 'Enter valid quantity';
        if (!form.document) errs.document = 'Document upload is required';
        const dup = validateDuplicateDocs(form.invoiceNumber, form.ewayBillNumber, allInvoices, editId);
        if (dup.invoice) errs.invoiceNumber = dup.invoice;
        if (dup.eway) errs.ewayBillNumber = dup.eway;
        return errs;
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const errs = validate();
        if (Object.keys(errs).length) { setErrors(errs); return; }
        const displayType = form.ingredientType;
        if (editId !== null) {
            setEntries(entries.map(en => en.id === editId ? { ...en, ...form, displayType, id: editId, status: 'Pending for Verification' } : en));
            setEditId(null);
        } else {
            setEntries([...entries, { ...form, displayType, id: Date.now(), status: 'Pending for Verification', used: 0 }]);
        }
        setForm(EMPTY); setErrors({}); setView('list');
    };

    const handleEdit = (entry) => { setForm({ ...entry }); setEditId(entry.id); setView('form'); };
    const handleDelete = (id) => setEntries(entries.filter(e => e.id !== id));

    return (
        <div className="fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                    <h2 style={{ fontSize: 'var(--fs-xl)', fontWeight: '800', color: 'var(--text-main)', margin: '0 0 4px 0' }}>Other Chemical Ingredients</h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '12px', margin: 0 }}>Log activators, accelerators, antioxidants and plasticizers</p>
                </div>
                {view === 'list' && (
                    <button className="btn-primary" onClick={() => { setForm(EMPTY); setEditId(null); setErrors({}); setView('form'); }}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14" /><path d="M12 5v14" /></svg>
                        Add New Entry
                    </button>
                )}
            </div>

            {view === 'list' ? (
                <InventoryTable
                    entries={entries}
                    columns={[
                        { key: 'dateOfReceipt', label: 'Date of Receipt' },
                        { key: 'ingredientType', label: 'Type' },
                        { key: 'sourceOfSupply', label: 'Source' },
                        { key: 'invoiceNumber', label: 'Invoice No.' },
                        { key: 'quantity', label: 'Qty (Kg)', numeric: true },
                        { key: 'used', label: 'Used (Kg)', numeric: true },
                        { key: 'status', label: 'Status', isStatus: true },
                    ]}
                    onEdit={handleEdit} onDelete={handleDelete}
                />
            ) : (
                <div className="inv-form-container">
                    <div className="inv-form-header">
                        <h3>{editId ? 'Edit Entry' : 'Add Chemical Ingredient Entry'}</h3>
                        <button className="btn-secondary" onClick={() => setView('list')} style={{ padding: '0.4rem 1rem' }}>Cancel</button>
                    </div>
                    <form onSubmit={handleSubmit}>
                        <div className="inv-form-grid">
                            <FormDate label="Date of Receipt" value={form.dateOfReceipt} onChange={v => set('dateOfReceipt', v)} error={errors.dateOfReceipt} />

                            {/* Ingredient Type */}
                            <div className="form-group">
                                <label className="form-label">Chemical Type <span style={{ color: '#dc2626' }}>*</span></label>
                                {/* Custom dropdown: always opens below the field */}
                                <div style={{ position: 'relative' }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setTypeOpen(false); }}>
                                    <button
                                        type="button"
                                        className={`form-select${errors.ingredientType ? ' input-error' : ''}`}
                                        onClick={() => setTypeOpen(o => !o)}
                                        style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
                                    >
                                        {form.ingredientType || 'Select Chemical Type'}
                                    </button>
                                    {typeOpen && (
                                        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50, marginTop: '2px', background: 'white', border: '1px solid #cbd5e1', borderRadius: '6px', boxShadow: '0 6px 16px rgba(15,23,42,0.12)', maxHeight: '260px', overflowY: 'auto' }}>
                                            {INGREDIENT_TYPES.map(t => (
                                                <button
                                                    key={t}
                                                    type="button"
                                                    onClick={() => { set('ingredientType', t); setErrors({}); setTypeOpen(false); }}
                                                    style={{ display: 'block', width: '100%', textAlign: 'left', padding: '8px 12px', border: 'none', cursor: 'pointer', fontSize: '13px', background: form.ingredientType === t ? '#eff6ff' : 'white', color: '#0f172a' }}
                                                >
                                                    {t}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                {errors.ingredientType && <span className="error-msg">{errors.ingredientType}</span>}
                            </div>

                            <FormSelect label="Source of Supply" value={form.sourceOfSupply} options={availableSuppliers} onChange={v => set('sourceOfSupply', v)} error={errors.sourceOfSupply} placeholder="Select approved supplier" />
                            <FormInput label="Invoice Number" value={form.invoiceNumber} onChange={v => set('invoiceNumber', v)} error={errors.invoiceNumber} placeholder="Invoice reference" />
                            <FormInput label="E-way Bill Number" value={form.ewayBillNumber} onChange={v => set('ewayBillNumber', v)} error={errors.ewayBillNumber} placeholder="Numeric" />
                            <FormDate label="Invoice Date" value={form.invoiceDate} onChange={v => set('invoiceDate', v)} error={errors.invoiceDate} />
                            <FormDate label="E-way Bill Date" value={form.ewayBillDate} onChange={v => set('ewayBillDate', v)} error={errors.ewayBillDate} />
                            <FormInput label="Test Certificate Number" value={form.tcNumber} onChange={v => set('tcNumber', v)} error={errors.tcNumber} placeholder="TC Reference" />
                            <FormDate label="Test Certificate Date" value={form.tcDate} onChange={v => set('tcDate', v)} error={errors.tcDate} />
                            <FormInput label="Quantity (Kgs)" value={form.quantity} onChange={v => set('quantity', v)} error={errors.quantity} type="number" min="0" step="0.01" placeholder="0.00" />
                            <FormFile label="Upload Document (PDF)" onChange={f => set('document', f)} current={form.document} error={errors.document} />
                        </div>
                        <div style={{ marginTop: '28px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                            <button type="button" className="btn-secondary" onClick={() => setView('list')}>Cancel</button>
                            <button type="submit" className="btn-primary" style={{ padding: '0.7rem 2.5rem' }}>
                                {editId ? 'Save Changes' : 'Submit Entry'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default ChemicalIngredients;
