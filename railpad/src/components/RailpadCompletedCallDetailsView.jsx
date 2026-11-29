import React from 'react';

const FieldBox = ({ label, value, color = '#0f172a' }) => (
    <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
        <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>
            {label}
        </div>
        <div style={{ fontSize: '13.5px', fontWeight: 700, color, wordBreak: 'break-word' }}>
            {value || '-'}
        </div>
    </div>
);

/**
 * Shared read-only Call Details sub-view displayed inside the Completed Calls modal
 * when clicking "Call Details" on RailPad completed calls.
 */
const RailpadCompletedCallDetailsView = ({ call, details, loading, transitionHistory = [], onBack, formatDate }) => {
    const isProcess = String(call?.callNo || call?.callNumber || '').toUpperCase().startsWith('RPP-')
        || String(call?.callType || '').toUpperCase() === 'PROCESS';
    const rawCall = details?.callRecord || call || {};
    const processInfo = details?.processCallDetails || {};
    const processInspect = details?.processInspect || {};
    const batches = Array.isArray(processInspect?.batches) ? processInspect.batches : [];
    const lots = Array.isArray(rawCall?.lots) ? rawCall.lots : [];
    const uom = processInfo.uom || rawCall.uom || call?.uom || 'Nos.';

    return (
        <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <button
                    onClick={onBack}
                    style={{
                        padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1',
                        background: '#f8fafc', color: '#334155', fontSize: '13px', fontWeight: 700,
                        cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px'
                    }}
                >
                    ← Back to Actions & Documents
                </button>
                <span style={{
                    padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: 700,
                    background: isProcess ? '#eff6ff' : '#f5f3ff',
                    color: isProcess ? '#1d4ed8' : '#6d28d9',
                    border: `1px solid ${isProcess ? '#bfdbfe' : '#ddd6fe'}`
                }}>
                    {isProcess ? 'Process Inspection Call' : 'Final Inspection Call'}
                </span>
            </div>

            {loading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '14px', fontWeight: 600 }}>
                    Loading call details...
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                        <FieldBox label="Call Number" value={rawCall.callNo || call.callNo || call.requestId} />
                        <FieldBox label="PO Number & Sr." value={rawCall.poNo ? `${rawCall.poNo}${rawCall.poSr ? `/${rawCall.poSr}` : ''}` : call.poNo} />
                        <FieldBox label="Rail Pad Type" value={rawCall.railPadType || processInfo.railPadType || call.railPadType || 'Rail Pad'} />
                        <FieldBox label="Drawing No." value={rawCall.drawingNo || processInfo.drawingNo || call.drawingNo || '-'} />
                        <FieldBox label="Unit / Place of Inspection" value={rawCall.plantName || rawCall.plantId || processInfo.plantId || call.plantId || '-'} />
                        <FieldBox label="Assigned IE" value={rawCall.ieName || call.ieAssignedName || call.ieName || '-'} color="#059669" />
                        <FieldBox label="Qty Offered" value={`${Number(rawCall.totalQty ?? call.totalQty ?? call.qtyOffered ?? 0).toLocaleString()} ${uom}`} />
                        <FieldBox label="Qty Accepted" value={`${Number(processInspect.totalAcceptedQty ?? rawCall.acceptedQty ?? call.acceptedQty ?? call.totalQty ?? 0).toLocaleString()} ${uom}`} color="#059669" />
                        <FieldBox label="Inspection / Production Date" value={formatDate ? formatDate(processInfo.productionInitiationDate || rawCall.inspectionDate || call.completionDate) : (rawCall.inspectionDate || '-')} />
                    </div>

                    {isProcess && batches.length > 0 && (
                        <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', background: '#fff' }}>
                            <div style={{ fontSize: '12px', fontWeight: 800, color: '#334155', textTransform: 'uppercase', marginBottom: '12px' }}>
                                Process Batch Break-up ({batches.length})
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
                                {batches.map((b, i) => (
                                    <div key={b.declarationBatchId || i} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                                        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '13px' }}>{b.batchNo || `Batch ${i + 1}`}</div>
                                        <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '4px' }}>
                                            Mfd: <strong>{b.qtyManufactured ?? '-'}</strong> • Acc: <strong style={{ color: '#059669' }}>{b.qtyAccepted ?? '-'}</strong> • Rej: <strong>{b.qtyRejected ?? 0}</strong>
                                        </div>
                                        {b.productionDate && (
                                            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                                                Date: {formatDate ? formatDate(b.productionDate) : b.productionDate}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {!isProcess && lots.length > 0 && (
                        <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', background: '#fff' }}>
                            <div style={{ fontSize: '12px', fontWeight: 800, color: '#334155', textTransform: 'uppercase', marginBottom: '12px' }}>
                                Offered Lots & Batches ({lots.length})
                            </div>
                            {lots.map((lot, lIdx) => (
                                <div key={lot.id || lIdx} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px', marginBottom: lIdx === lots.length - 1 ? 0 : '10px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontWeight: 700, fontSize: '13px' }}>
                                        <span>{lot.lotNo || `Lot ${lIdx + 1}`}</span>
                                        <span style={{ color: '#059669' }}>Lot Size: {lot.lotSize ?? '-'} {uom}</span>
                                    </div>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                        {(lot.batches || []).map((b, bIdx) => (
                                            <span key={b.id || bIdx} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 10px', fontSize: '12px', fontWeight: 600 }}>
                                                {b.batchNo} ({b.quantity || b.qtyToUse || 0})
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {transitionHistory.length > 0 && (
                        <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', background: '#fff' }}>
                            <div style={{ fontSize: '12px', fontWeight: 800, color: '#334155', textTransform: 'uppercase', marginBottom: '10px' }}>
                                Workflow Activity
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {transitionHistory.map((tx, idx) => (
                                    <div key={tx.workflowTransitionId || idx} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '12.5px', padding: '8px 10px', background: '#f8fafc', borderRadius: '8px' }}>
                                        <div>
                                            <strong style={{ color: '#0f172a' }}>{tx.action || tx.status || 'Update'}</strong>
                                            {tx.remarks ? <span style={{ color: '#475569' }}> — {tx.remarks}</span> : null}
                                        </div>
                                        <span style={{ color: '#64748b', whiteSpace: 'nowrap', fontSize: '11.5px' }}>
                                            {formatDate ? formatDate(tx.createdDate) : (tx.createdDate || '')}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default RailpadCompletedCallDetailsView;

