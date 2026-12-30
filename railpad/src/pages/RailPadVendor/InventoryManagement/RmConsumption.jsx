import React, { useEffect, useState, useCallback } from 'react';
import { Plus } from 'lucide-react';
import EmptyState from '../../../components/common/EmptyState';
import { FormDate, FormSelect, FormInput } from './VirginMaterial';
import { railRmService, RM_STATUS_LABEL, SUB_TYPES } from '../../../services/railRmService';

const USED_FOR = ['Manufacturing of Rail Pads', 'Wastage'];
const EMPTY = { txnDate: '', materialSubType: '', usedFor: '', quantity: '', batchRef: '', remarks: '' };

const statusStyle = (s) => s === 'VERIFIED' ? { background: '#dcfce7', color: '#166534' }
    : s === 'RETURNED' ? { background: '#fee2e2', color: '#991b1b' } : { background: '#fef9c3', color: '#854d0e' };

/** Vendor: log RM consumption for one category; IE verifies. */
// Survives tab switches so a re-opened Consumption tab shows instantly.
const consumptionCache = {};

const RmConsumption = ({ category, title, vendorCode, plantId, onChanged }) => {
    const cacheKey = `${vendorCode}|${plantId}|${category}`;
    const [rows, setRows] = useState(() => consumptionCache[cacheKey]);
    const [view, setView] = useState('list');
    const [form, setForm] = useState(EMPTY);
    const [editId, setEditId] = useState(null);
    const [errors, setErrors] = useState({});
    const [balance, setBalance] = useState(null);
    const [busy, setBusy] = useState(false);
    const subTypes = SUB_TYPES[category] || [];

    const load = useCallback(async () => {
        try {
            const data = await railRmService.list({ txnType: 'CONSUMPTION', category, vendorCode, plantId });
            consumptionCache[cacheKey] = Array.isArray(data) ? data : [];
            setRows(consumptionCache[cacheKey]);
        } catch (e) { console.error(e); setRows(r => r || []); }
    }, [cacheKey, category, vendorCode, plantId]);

    useEffect(() => { setRows(consumptionCache[cacheKey]); load(); }, [load, cacheKey]);

    // available verified balance for chosen sub-type
    useEffect(() => {
        if (!form.materialSubType) { setBalance(null); return; }
        railRmService.ledger({ category, vendorCode, subType: form.materialSubType })
            .then(l => setBalance(Array.isArray(l) && l.length ? Number(l[l.length - 1].balance) : 0))
            .catch(() => setBalance(null));
    }, [form.materialSubType, category, vendorCode]);

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const submit = async (e) => {
        e.preventDefault();
        const errs = {};
        if (!form.txnDate) errs.txnDate = 'Required';
        if (!form.materialSubType) errs.materialSubType = 'Required';
        if (!form.usedFor) errs.usedFor = 'Required';
        if (!form.quantity || Number(form.quantity) <= 0) errs.quantity = 'Enter valid quantity';
        else if (balance !== null && Number(form.quantity) > balance) errs.quantity = `Exceeds available balance (${balance.toFixed(2)} Kg)`;
        if (Object.keys(errs).length) { setErrors(errs); return; }
        const payload = { ...form, txnType: 'CONSUMPTION', materialCategory: category, vendorCode, plantId, quantity: Number(form.quantity) };
        setBusy(true);
        try {
            if (editId) await railRmService.update(editId, payload, vendorCode);
            else await railRmService.create(payload, vendorCode);
            setForm(EMPTY); setEditId(null); setErrors({}); setView('list');
            await load(); onChanged && onChanged();
        } catch (err) { alert(err.message); } finally { setBusy(false); }
    };

    const del = async (id) => {
        if (!window.confirm('Delete this entry?')) return;
        try { await railRmService.remove(id, vendorCode); await load(); onChanged && onChanged(); } catch (err) { alert(err.message); }
    };

    const edit = (r) => {
        setForm({ txnDate: r.txnDate || '', materialSubType: r.materialSubType || '', usedFor: r.usedFor || '', quantity: r.quantity, batchRef: r.batchRef || '', remarks: r.remarks || '' });
        setEditId(r.id); setErrors({}); setView('form');
    };

    return (
        <div className="fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                <div style={{ minWidth: 0 }}>
                    <h2 style={{ fontSize: '20px', fontWeight: 600, color: '#1e293b', margin: '0 0 4px 0' }}>{title} – Consumption</h2>
                    <p style={{ color: '#64748b', fontSize: '13px', margin: 0 }}>Log material consumed. The IE verifies each entry before stock is deducted</p>
                </div>
                {view === 'list' && (
                    <button type="button" className="btn-primary" onClick={() => { setForm(EMPTY); setEditId(null); setErrors({}); setView('form'); }}>
                        <Plus size={16} strokeWidth={1.5} aria-hidden="true" />Add consumption
                    </button>
                )}
            </div>

            {view === 'list' ? (
                !rows || rows.length === 0 ? (
                    <EmptyState loading={!rows} title="No consumption entries yet"
                        hint="Use Add consumption to log material used in production" />
                ) : (
                    <div className="table-container">
                        <table style={{ minWidth: '700px' }}>
                            <thead><tr>
                                <th>#</th><th>Date</th><th>Grade / Type</th><th>Used For</th><th>Batch / Shift Ref</th><th>Qty (Kg)</th><th>Status</th><th>IE Remarks</th><th style={{ textAlign: 'right' }}>Actions</th>
                            </tr></thead>
                            <tbody>
                                {rows.map((r, i) => (
                                    <tr key={r.id}>
                                        <td>{i + 1}</td><td>{r.txnDate}</td><td>{r.materialSubType}</td><td>{r.usedFor}</td><td>{r.batchRef || '—'}</td>
                                        <td style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{Number(r.quantity).toFixed(2)}</td>
                                        <td><span style={{ ...statusStyle(r.status), padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 600 }}>{RM_STATUS_LABEL[r.status] || r.status}</span></td>
                                        <td>{r.ieRemarks || '—'}</td>
                                        <td style={{ textAlign: 'right' }}>
                                            {r.status !== 'VERIFIED' ? (
                                                <span style={{ display: 'inline-flex', gap: 8 }}>
                                                    <button onClick={() => edit(r)} style={{ background: '#eff6ff', color: '#1d4ed8', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>{r.status === 'RETURNED' ? 'Edit & Resubmit' : 'Edit'}</button>
                                                    <button onClick={() => del(r.id)} style={{ background: '#fef2f2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>Delete</button>
                                                </span>
                                            ) : <span style={{ fontSize: 11, color: '#166534', fontWeight: 600 }}>🔒 Locked</span>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )
            ) : (
                <div className="inv-form-container">
                    <div className="inv-form-header">
                        <h3>{editId ? 'Edit Consumption' : `Add ${title} Consumption`}</h3>
                        <button className="btn-secondary" onClick={() => setView('list')} style={{ padding: '0.4rem 1rem' }}>Cancel</button>
                    </div>
                    <form onSubmit={submit}>
                        <div className="inv-form-grid">
                            <FormDate label="Consumption Date" value={form.txnDate} onChange={v => set('txnDate', v)} error={errors.txnDate} />
                            <FormSelect label="Grade / Type" value={form.materialSubType} options={subTypes} onChange={v => set('materialSubType', v)} error={errors.materialSubType} />
                            <FormSelect label="Used For" value={form.usedFor} options={USED_FOR} onChange={v => set('usedFor', v)} error={errors.usedFor} />
                            <FormInput label={`Quantity (Kgs)${balance !== null ? ` – Available ${balance.toFixed(2)}` : ''}`} value={form.quantity} onChange={v => set('quantity', v)} error={errors.quantity} type="number" min="0" step="0.01" />
                            <FormInput label="Batch / Shift Ref" value={form.batchRef} onChange={v => set('batchRef', v)} placeholder="Optional" />
                            <FormInput label="Remarks" value={form.remarks} onChange={v => set('remarks', v)} placeholder="Optional" />
                        </div>
                        <div style={{ marginTop: '28px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                            <button type="button" className="btn-secondary" onClick={() => setView('list')}>Cancel</button>
                            <button type="submit" className="btn-primary" disabled={busy} style={{ padding: '0.7rem 2.5rem' }}>{editId ? 'Save & Resubmit' : 'Submit Entry'}</button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default RmConsumption;
