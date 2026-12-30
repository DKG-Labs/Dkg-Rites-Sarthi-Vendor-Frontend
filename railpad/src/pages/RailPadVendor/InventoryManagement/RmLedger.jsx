import React, { useEffect, useState } from 'react';
import { railRmService, SUB_TYPES } from '../../../services/railRmService';
import EmptyState from '../../../components/common/EmptyState';
import SelectMenu from '../../../components/common/SelectMenu';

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
    // Filter controls keep their own width on one row (a global rule otherwise stretches inputs to 100%)
    const inp = { height: 40, padding: '0 10px', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 13, color: '#1e293b', background: '#fff', boxSizing: 'border-box' };

    return (
        <div className="fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
                <div>
                    <h2 style={{ fontSize: 20, fontWeight: 600, color: '#1e293b', margin: '0 0 4px 0' }}>{title} – Ledger</h2>
                    <p style={{ color: '#64748b', fontSize: 13, margin: 0 }}>Verified stock movements with running balance</p>
                </div>
                <div className="ledger-filters">
                    <SelectMenu value={subType} onChange={e => setSubType(e.target.value)} style={inp} aria-label="Grade / type">
                        <option value="">All grades / types</option>
                        {(SUB_TYPES[category] || []).map(s => <option key={s} value={s}>{s}</option>)}
                    </SelectMenu>
                    <label className="ledger-date"><span>From</span>
                        <input type="date" value={from} max={to || undefined} onChange={e => setFrom(e.target.value)} style={inp} />
                    </label>
                    <label className="ledger-date"><span>To</span>
                        <input type="date" value={to} min={from || undefined} onChange={e => setTo(e.target.value)} style={inp} />
                    </label>
                </div>
                <style>{`
                    .ledger-filters { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
                    .ledger-filters .sm-root { width: 200px; flex: 0 0 auto; }
                    .ledger-date { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #64748b; }
                    .ledger-date input { width: 150px !important; flex: 0 0 auto; }
                    @media (max-width: 640px) {
                        .ledger-filters { width: 100%; }
                        .ledger-filters .sm-root { width: 100%; flex: 1 1 100%; }
                        .ledger-date { flex: 1 1 calc(50% - 4px); }
                        .ledger-date input { width: 100% !important; min-width: 0; }
                    }
                `}</style>
            </div>
            {shown.length === 0 ? (
                <EmptyState loading={loading} title="No verified movements yet"
                    hint="Entries appear here once the IE verifies incoming and consumption" />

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
                                    <td style={{ color: '#15803d', fontVariantNumeric: 'tabular-nums' }}>{Number(r.incoming) ? Number(r.incoming).toFixed(2) : '—'}</td>
                                    <td style={{ color: '#334155', fontVariantNumeric: 'tabular-nums' }}>{Number(r.consumed) ? Number(r.consumed).toFixed(2) : '—'}</td>
                                    <td style={{ color: Number(r.balance) < 0 ? '#dc2626' : '#1e293b', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{Number(r.balance).toFixed(2)}</td>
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
