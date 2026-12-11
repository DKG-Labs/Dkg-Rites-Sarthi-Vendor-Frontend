import React, { useEffect, useState } from 'react';
import { railRmService, SUB_TYPES } from '../../../services/railRmService';

/** Read-only stock passbook built from verified Incoming (+) and Consumption (−). */
// Survives tab switches (component remounts), so a re-opened Ledger shows instantly.
const ledgerCache = {};

const RmLedger = ({ category, title, vendorCode, plantId, refreshKey }) => {
    const [subType, setSubType] = useState('');
    const key = `${vendorCode}|${plantId}|${category}|${subType}`;
    const [, setTick] = useState(0);
    const rows = ledgerCache[key];
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');

    useEffect(() => {
        let alive = true;
        railRmService.ledger({ category, vendorCode, plantId, subType })
            .then(d => { ledgerCache[key] = Array.isArray(d) ? d : []; })
            .catch(e => { console.error(e); if (ledgerCache[key] === undefined) ledgerCache[key] = []; })
            .finally(() => { if (alive) setTick(t => t + 1); });
        return () => { alive = false; };
    }, [key, category, vendorCode, plantId, subType, refreshKey]);

    const loading = rows === undefined;

    const shown = (rows || []).filter(r => (!from || r.date >= from) && (!to || r.date <= to));
    const inp = { padding: '6px 10px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 12 };

    return (
        <div className="fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
                <div>
                    <h2 style={{ fontSize: 'var(--fs-xl)', fontWeight: 800, color: 'var(--text-main)', margin: '0 0 4px 0' }}>{title} – Ledger</h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: 12, margin: 0 }}>Verified stock movements with running balance</p>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <select value={subType} onChange={e => setSubType(e.target.value)} style={inp}>
                        <option value="">All Grades / Types</option>
                        {(SUB_TYPES[category] || []).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input type="date" value={from} onChange={e => setFrom(e.target.value)} style={inp} />
                    <input type="date" value={to} onChange={e => setTo(e.target.value)} style={inp} />
                </div>
            </div>
            {shown.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 24px', background: '#fafafa', borderRadius: 12, border: '1px dashed var(--border-color)', color: 'var(--text-muted)' }}>
                    {loading ? 'Loading ledger…' : 'No verified movements yet'}
                </div>
            ) : (
                <div className="table-container">
                    <table style={{ minWidth: 700 }}>
                        <thead><tr>
                            <th>Date</th><th>Grade / Type</th><th>Type</th><th>Reference No.</th><th>Incoming (+)</th><th>Consumed (−)</th><th>Running Balance</th>
                        </tr></thead>
                        <tbody>
                            {shown.map(r => (
                                <tr key={r.id}>
                                    <td>{r.date}</td><td>{r.subType || '—'}</td><td>{r.type}</td><td>{r.reference || '—'}</td>
                                    <td style={{ color: '#059669', fontWeight: 700 }}>{Number(r.incoming) ? Number(r.incoming).toFixed(2) : '—'}</td>
                                    <td style={{ color: '#d97706', fontWeight: 700 }}>{Number(r.consumed) ? Number(r.consumed).toFixed(2) : '—'}</td>
                                    <td style={{ color: '#2563eb', fontWeight: 800 }}>{Number(r.balance).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

export default RmLedger;
