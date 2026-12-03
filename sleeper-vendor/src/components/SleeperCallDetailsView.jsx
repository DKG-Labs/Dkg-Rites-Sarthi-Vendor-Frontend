import React from 'react';

const DetailField = ({ label, value, color = '#0f172a' }) => (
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
 * Shared read-only Call Details sub-view displayed inside the Sleeper Completed Calls modal
 * when clicking "Call Details".
 */
const SleeperCallDetailsView = ({ call, details, loading, onBack, formatPoSrNo, formatDate }) => {
    const merged = { ...(call || {}), ...(details || {}) };
    const batches = Array.isArray(merged.batchesSelected) && merged.batchesSelected.length > 0
        ? merged.batchesSelected
        : (Array.isArray(merged.heatDetails) ? merged.heatDetails : []);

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
                    background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe'
                }}>
                    Sleeper Inspection Call
                </span>
            </div>

            {loading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '14px', fontWeight: 600 }}>
                    Loading call details...
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                        <DetailField label="Call Number" value={merged.requestId || merged.callNo || merged.callNumber} />
                        <DetailField label="PO Reference" value={formatPoSrNo ? formatPoSrNo(merged) : merged.poNo} />
                        <DetailField label="Sleeper Type" value={merged.sleeperType || merged.productType || 'Sleeper'} />
                        <DetailField label="Drawing No." value={merged.drawingNo || '-'} />
                        <DetailField label="Case Number" value={merged.caseNo || merged.case_no || '-'} />
                        <DetailField label="Consignee" value={merged.consigneeDetail || merged.consignee || '-'} />
                        <DetailField label="Assigned IE" value={merged.assignedToUserName || merged.ieName || '-'} color="#059669" />
                        <DetailField label="IC Number" value={merged.icNo || merged.icNumber || merged.certificateNo || '-'} />
                        <DetailField label="Completion / IC Date" value={formatDate ? formatDate(merged.icDate || merged.updatedDate || merged.callDate) : (merged.icDate || '-')} />
                        <DetailField label="Qty Offered / Accepted" value={`${Number(merged.offeredQty || merged.qtyOffered || 0).toLocaleString()} / ${Number(merged.acceptedQty ?? merged.totalOffered ?? merged.offeredQty ?? 0).toLocaleString()} Nos.`} />
                    </div>

                    {batches.length > 0 && (
                        <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', background: '#fff' }}>
                            <div style={{ fontSize: '12px', fontWeight: 800, color: '#334155', textTransform: 'uppercase', marginBottom: '10px' }}>
                                Offered Batches ({batches.length})
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '10px' }}>
                                {batches.map((b, i) => (
                                    <div key={i} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 12px' }}>
                                        <div style={{ fontWeight: 800, fontSize: '13px', color: '#0f172a' }}>
                                            Batch: {b.batchNo || b.heatNo || `#${i + 1}`}
                                        </div>
                                        <div style={{ fontSize: '11.5px', color: '#475569', marginTop: '4px' }}>
                                            Cast Date: {formatDate ? formatDate(b.castDate || b.castingDate) : (b.castDate || '-')}
                                        </div>
                                        <div style={{ fontSize: '11.5px', color: '#059669', marginTop: '2px', fontWeight: 700 }}>
                                            Qty Offered: {b.goodSleepers ?? b.qtyOffered ?? b.totalCasted ?? '-'}
                                        </div>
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

export default SleeperCallDetailsView;

