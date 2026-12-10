import { API_BASE_URL } from './config';

const BASE = `${API_BASE_URL}/railpad/raw-material`;

const unwrap = async (res, fallback) => {
    let body = null;
    try { body = await res.json(); } catch { /* empty */ }
    if (!res.ok || (body && body.responseStatus && body.responseStatus.statusCode && body.responseStatus.statusCode !== 0)) {
        const msg = body?.responseStatus?.message || body?.message || body?.errorDetails?.message || fallback;
        throw new Error(msg);
    }
    return body?.responseData ?? body;
};

const qs = (params) => {
    const u = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') u.append(k, v); });
    return u.toString();
};

export const railRmService = {
    list: async (params) => unwrap(await fetch(`${BASE}/entries?${qs(params)}`), 'Failed to load entries'),
    create: async (data, user) => unwrap(await fetch(`${BASE}/entries?${qs({ user })}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    }), 'Failed to save entry'),
    update: async (id, data, user) => unwrap(await fetch(`${BASE}/entries/${id}?${qs({ user })}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    }), 'Failed to update entry'),
    remove: async (id, user) => unwrap(await fetch(`${BASE}/entries/${id}?${qs({ user })}`, { method: 'DELETE' }), 'Failed to delete entry'),
    summary: async (params) => unwrap(await fetch(`${BASE}/summary?${qs(params)}`), 'Failed to load summary'),
    ledger: async (params) => unwrap(await fetch(`${BASE}/ledger?${qs(params)}`), 'Failed to load ledger'),
    uploadDoc: async (file) => {
        const fd = new FormData();
        fd.append('file', file);
        const data = await unwrap(await fetch(`${BASE}/upload-doc`, { method: 'POST', body: fd }), 'Failed to upload document');
        return data?.url;
    },
    docUrl: (id) => `${BASE}/doc/${id}`,
};

export const RM_STATUS_LABEL = {
    PENDING: 'Pending for Verification',
    RETURNED: 'Returned by IE',
    VERIFIED: 'Verified and Locked',
};

/** Sub-type (grade/style/type) field used by each RM form, and optional spec field. */
const FIELD_MAP = {
    virgin: { sub: 'type' },
    carbon: { sub: 'type' },
    silica: { sub: null, spec: 'particleSize' },
    nylon: { sub: 'style', spec: 'denierValue' },
    chemical: { sub: 'ingredientType', spec: 'ingredientSubType' },
};

export const SUB_TYPES = {
    virgin: ['Natural Rubber', 'RSS1', 'RSS2', 'RSS3', 'SBR', 'PBR'],
    carbon: ['N-765', 'N-330', 'N-650', 'N-326', 'N-110'],
    silica: ['Silica'],
    nylon: ['1680/2', '1260/2'],
    chemical: ['Activator', 'Accelerator', 'Antioxidant', 'Plasticizer'],
};

/** Server row -> form-shaped entry used by the existing RM components. */
export const toUiEntry = (category, t) => {
    const f = FIELD_MAP[category];
    const e = {
        id: t.id,
        dateOfReceipt: t.txnDate || '',
        sourceOfSupply: t.sourceOfSupply || '',
        invoiceNumber: t.invoiceNumber || '',
        ewayBillNumber: t.ewayBillNumber || '',
        invoiceDate: t.invoiceDate || '',
        ewayBillDate: t.ewayBillDate || '',
        tcNumber: t.tcNumber || '',
        tcDate: t.tcDate || '',
        quantity: t.quantity,
        used: 0,
        document: t.documentUrl ? { name: 'Uploaded PDF', url: t.documentUrl } : null,
        status: RM_STATUS_LABEL[t.status] || t.status,
        ieRemarks: t.ieRemarks,
        _raw: t,
    };
    if (f.sub) e[f.sub] = t.materialSubType || '';
    if (f.spec) e[f.spec] = t.specValue || '';
    if (category === 'chemical') e.displayType = `${t.materialSubType || ''} – ${t.specValue || ''}`;
    return e;
};

/** Form-shaped entry -> server payload. */
export const toPayload = (category, e, { vendorCode, plantId, documentUrl }) => {
    const f = FIELD_MAP[category];
    return {
        txnType: 'INCOMING',
        vendorCode,
        plantId,
        materialCategory: category,
        materialSubType: f.sub ? e[f.sub] : 'Silica',
        specValue: f.spec ? String(e[f.spec] ?? '') : null,
        sourceOfSupply: e.sourceOfSupply,
        txnDate: e.dateOfReceipt,
        invoiceNumber: e.invoiceNumber,
        invoiceDate: e.invoiceDate || null,
        ewayBillNumber: String(e.ewayBillNumber ?? ''),
        ewayBillDate: e.ewayBillDate || null,
        tcNumber: e.tcNumber,
        tcDate: e.tcDate || null,
        quantity: Number(e.quantity),
        documentUrl,
    };
};
