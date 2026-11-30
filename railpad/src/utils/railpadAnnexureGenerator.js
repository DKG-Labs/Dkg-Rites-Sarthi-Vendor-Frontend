import { jsPDF } from 'jspdf';
import autoTableModule from 'jspdf-autotable';
import { API_BASE_URL } from '../services/config.js';

const autoTable = typeof autoTableModule === 'function'
    ? autoTableModule
    : (autoTableModule?.autoTable || autoTableModule?.default || autoTableModule);

/**
 * Shared token lookup across all storage keys used by SARTHI portals.
 */
export const getRailpadAuthToken = () => (
    localStorage.getItem('authToken') ||
    localStorage.getItem('railpad_token') ||
    localStorage.getItem('token') ||
    sessionStorage.getItem('authToken') ||
    sessionStorage.getItem('railpad_token') ||
    sessionStorage.getItem('token') ||
    ''
);

const isLocalhostOrigin = () => {
    if (typeof window === 'undefined') return false;
    const h = window.location.hostname;
    return h === 'localhost' || h === '127.0.0.1';
};

export const getCandidateBaseUrls = () => {
    if (isLocalhostOrigin()) {
        return [API_BASE_URL].filter(Boolean);
    }
    return [
        API_BASE_URL,
        'https://api.ritesqasarthi.com/sarthi-backend/api',
        'https://sarthibackendservice-bfe2eag3byfkbsa6.canadacentral-01.azurewebsites.net/sarthi-backend/api'
    ].filter((v, i, a) => Boolean(v) && a.indexOf(v) === i);
};

const safeFetchJson = async (url, token) => {
    try {
        const res = await fetch(url, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            }
        });
        if (!res.ok) return null;
        const json = await res.json();
        if (json && Object.prototype.hasOwnProperty.call(json, 'responseData')) {
            return json.responseData;
        }
        if (json && Object.prototype.hasOwnProperty.call(json, 'data') && !Array.isArray(json)) {
            return json.data;
        }
        return json;
    } catch {
        return null;
    }
};

const extractList = (res) => {
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res.responseData)) return res.responseData;
    if (res && Array.isArray(res.data)) return res.data;
    if (res && Array.isArray(res.content)) return res.content;
    return [];
};

const fmtDate = (val) => {
    if (!val) return '-';
    const s = String(val).trim();
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(s) || /^\d{2}\/\d{2}\/\d{2}$/.test(s)) return s;
    const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
    try {
        const d = new Date(s);
        if (!isNaN(d.getTime())) {
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const yyyy = d.getFullYear();
            return `${dd}/${mm}/${yyyy}`;
        }
    } catch {
        // ignore parse errors
    }
    return s;
};

const toIsoDate = (val) => {
    if (!val) return null;
    const s = String(val).trim();
    const isoMatch = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoMatch) return isoMatch[1];
    const ddmmyyyy = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
    if (ddmmyyyy) return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
    const ddmmyy = s.match(/^(\d{2})[/-](\d{2})[/-](\d{2})$/);
    if (ddmmyy) return `20${ddmmyy[3]}-${ddmmyy[2]}-${ddmmyy[1]}`;
    return null;
};

const shiftIsoDate = (isoDate, deltaDays) => {
    if (!isoDate) return null;
    const d = new Date(`${isoDate}T00:00:00`);
    if (isNaN(d.getTime())) return null;
    d.setDate(d.getDate() + deltaDays);
    return d.toISOString().slice(0, 10);
};

const uniqueStrings = (arr) => Array.from(new Set(arr.map(v => (v == null ? '' : String(v).trim())).filter(Boolean)));

const buildPlantCandidates = (rawPlantId) => {
    if (!rawPlantId) return [];
    const s = String(rawPlantId).trim();
    const noColon = s.replace(/^:/, '');
    return uniqueStrings([s, noColon, `:${noColon}`]);
};

const buildVendorCandidates = (rawVendorCode) => {
    if (!rawVendorCode) return [];
    const s = String(rawVendorCode).trim();
    const noColon = s.replace(/^:/, '');
    return uniqueStrings([s, noColon, `:${noColon}`]);
};

const fetchFirstNonEmptyList = async (urlBuilder, token) => {
    const urls = urlBuilder();
    for (const url of urls) {
        const res = await safeFetchJson(url, token);
        const list = extractList(res);
        if (list.length > 0) return list;
    }
    return [];
};

const addHeaderBand = (doc, title, subtitle) => {
    const pageW = doc.internal.pageSize.getWidth();
    doc.setFillColor(13, 59, 63);
    doc.rect(10, 10, pageW - 20, 20, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.text('RITES LIMITED', pageW / 2, 16.5, { align: 'center' });
    doc.setFontSize(9.5);
    doc.text(title, pageW / 2, 22, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(subtitle, pageW / 2, 27, { align: 'center' });
    doc.setTextColor(15, 23, 42);
    return 34;
};

const addSectionHeading = (doc, y, title) => {
    const pageH = doc.internal.pageSize.getHeight();
    if (y > pageH - 28) {
        doc.addPage();
        y = 14;
    }
    doc.setFillColor(241, 245, 249);
    doc.rect(10, y, doc.internal.pageSize.getWidth() - 20, 6.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(title, 12, y + 4.5);
    return y + 8;
};

const addMetaTable = (doc, startY, rows) => {
    autoTable(doc, {
        startY,
        body: rows,
        theme: 'grid',
        styles: { fontSize: 7.5, cellPadding: 2, textColor: [30, 41, 59], lineColor: [203, 213, 225], lineWidth: 0.2 },
        columnStyles: {
            0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 34 },
            1: { cellWidth: 61 },
            2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: 34 },
            3: { cellWidth: 61 },
        },
        margin: { left: 10, right: 10 },
    });
    return (doc.lastAutoTable?.finalY || startY) + 5;
};

const addDataTableSection = (doc, startY, sectionTitle, head, body, emptyNote) => {
    let y = addSectionHeading(doc, startY, sectionTitle);
    if (!body || body.length === 0) {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        doc.text(emptyNote || 'No records recorded for this activity.', 12, y + 3);
        doc.setTextColor(15, 23, 42);
        return y + 8;
    }
    autoTable(doc, {
        startY: y,
        head: [head],
        body,
        theme: 'grid',
        styles: { fontSize: 7, cellPadding: 1.8, overflow: 'linebreak', lineColor: [203, 213, 225], lineWidth: 0.2 },
        headStyles: { fillColor: [33, 128, 141], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: 10, right: 10 },
    });
    return (doc.lastAutoTable?.finalY || y) + 5;
};

const addPageFooters = (doc, ieName, callNo) => {
    const pageCount = doc.internal.getNumberOfPages();
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const generatedAt = new Date().toLocaleDateString('en-GB');
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(`Call No: ${callNo} | IE: ${ieName || 'Inspecting Engineer'} | Generated: ${generatedAt}`, 10, pageH - 7);
        doc.text(`Page ${i} of ${pageCount}`, pageW - 10, pageH - 7, { align: 'right' });
    }
};

const buildProcessAnnexureDoc = async ({ call, cleanCallNo, token, baseUrl }) => {
    const [summaryRes, icDetailsRes, callRecordRes, processInspectRes, processCallRes] = await Promise.all([
        safeFetchJson(`${baseUrl}/rail-inspection-call/summary/${encodeURIComponent(cleanCallNo)}`, token),
        safeFetchJson(`${baseUrl}/rail-inspection-call/ic-details?callNo=${encodeURIComponent(cleanCallNo)}`, token),
        safeFetchJson(`${baseUrl}/rail-inspection-call/callNo/${encodeURIComponent(cleanCallNo)}`, token),
        safeFetchJson(`${baseUrl}/rail-inspection-call/process/inspect/${encodeURIComponent(cleanCallNo)}`, token),
        safeFetchJson(`${baseUrl}/rail-inspection-call/process/${encodeURIComponent(cleanCallNo)}`, token),
    ]);

    const callRecord = callRecordRes || call || {};
    const processInspect = processInspectRes || {};
    const processDetails = processCallRes || {};
    const summary = summaryRes || {};
    const icDetails = icDetailsRes || {};
    const batches = Array.isArray(processInspect.batches) ? processInspect.batches : [];

    const rawPlantId = callRecord.plantId || call.plantId || processDetails.plantId || summary.placeOfInspection || '';
    const rawVendorCode = callRecord.vendorCode || call.vendorCode || processDetails.vendorCode || summary.vendorCode || '';
    const plantCandidates = buildPlantCandidates(rawPlantId);
    const vendorCandidates = buildVendorCandidates(rawVendorCode);

    const candidateDates = [
        ...batches.map(b => toIsoDate(b.productionDate || b.dateOfManufacturing || b.castingDate)),
        toIsoDate(processInspect.inspectionStartDate),
        toIsoDate(processInspect.inspectionEndDate),
        toIsoDate(processInspect.inspectionDate),
        toIsoDate(processDetails.productionInitiationDate),
        toIsoDate(callRecord.inspectionDate || call.inspectionDate),
        toIsoDate(callRecord.completionDate || call.completionDate),
    ].filter(Boolean).sort();

    const fromDate = candidateDates.length > 0 ? shiftIsoDate(candidateDates[0], -2) : null;
    const toDate = candidateDates.length > 0 ? shiftIsoDate(candidateDates[candidateDates.length - 1], 2) : null;

    const buildPlantDateUrls = (path, needsVendor = false) => {
        const urls = [];
        const dateQs = (fromDate && toDate) ? `&fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}` : '';
        for (const pid of plantCandidates) {
            if (needsVendor && vendorCandidates.length > 0) {
                for (const vc of vendorCandidates) {
                    urls.push(`${baseUrl}${path}?plantId=${encodeURIComponent(pid)}&vendorCode=${encodeURIComponent(vc)}${dateQs}`);
                }
            } else {
                urls.push(`${baseUrl}${path}?plantId=${encodeURIComponent(pid)}${dateQs}`);
            }
        }
        return urls;
    };

    const [weighment, mixing, sheeting, rheometer, mould, press, visual] = plantCandidates.length > 0
        ? await Promise.all([
            fetchFirstNonEmptyList(() => buildPlantDateUrls('/raw-material-weighment/list', false), token),
            fetchFirstNonEmptyList(() => buildPlantDateUrls('/mixing-kneader-mill/list', false), token),
            fetchFirstNonEmptyList(() => buildPlantDateUrls('/railpad-workflow/sheeting/list', true), token),
            fetchFirstNonEmptyList(() => buildPlantDateUrls('/railpad-workflow/rheometer/list', true), token),
            fetchFirstNonEmptyList(() => buildPlantDateUrls('/railpad-workflow/mould-verification/list', true), token),
            fetchFirstNonEmptyList(() => buildPlantDateUrls('/hydraulic-press/list', false), token),
            fetchFirstNonEmptyList(() => buildPlantDateUrls('/rail-visual-inspection/list', true), token),
        ])
        : [[], [], [], [], [], [], []];

    const uom = summary.unit || processDetails.uom || callRecord.uom || call.uom || 'Nos.';
    const offeredQty = processInspect.callQty ?? processInspect.offeredSets ?? callRecord.totalQty ?? call.totalQty ?? '-';
    const acceptedQty = processInspect.totalAcceptedQty ?? processInspect.acceptedSets ?? icDetails.qtyNowPassed ?? callRecord.acceptedQty ?? call.acceptedQty ?? '-';
    const rejectedQty = processInspect.totalRejectedQty ?? processInspect.rejectedSets ?? icDetails.qtyNowRejected ?? callRecord.rejectedQty ?? call.rejectedQty ?? 0;

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    let y = addHeaderBand(
        doc,
        'PROCESS INSPECTION ORDER FOR RAIL PADS - ACTIVITY REPORT (ANNEXURE-A)',
        'Reference: Railway Board Letter No. 2024/RS(G)/779/12 Dated 16.10.2025 & Approved QAP'
    );

    const callCategoryNote = String(callRecord.callCategory || call.callCategory || '').toUpperCase() === 'DIVERTED_PASSED'
        ? 'Diverted Passed Material (Quantity carried forward from verified lot)'
        : (callRecord.status || call.status || 'Send Call to IBS');

    y = addMetaTable(doc, y, [
        ['Call Number', cleanCallNo, 'IC Number & Date', `${icDetails.icNo || callRecord.icNo || call.icNo || '-'} (${fmtDate(icDetails.icDate || callRecord.icDate || call.icDate)})`],
        ['PO No. & Sr.', summary.rlyPoNoSerial || `${callRecord.poNo || call.poNo || '-'}/${callRecord.poSr || call.poSr || ''}`, 'Railway / Zone', summary.rlyShortName || callRecord.rlyShortName || '-'],
        ['Rail Pad Type', summary.ercType || callRecord.railPadType || call.railPadType || '-', 'Drawing No.', summary.drawingNo || processDetails.drawingNo || callRecord.drawingNo || '-'],
        ['Vendor / Firm', `${summary.vendorName || call.vendorName || '-'} (${rawVendorCode || '-'})`, 'Place of Inspection', summary.placeOfInspection || icDetails.placeOfInspection || rawPlantId || '-'],
        ['Inspection Dates', `${fmtDate(processInspect.inspectionStartDate || fromDate)} to ${fmtDate(processInspect.inspectionEndDate || toDate || callRecord.inspectionDate)}`, 'Call Category / Status', callCategoryNote],
        ['Qty Offered', `${offeredQty} ${uom}`, 'Qty Accepted / Rej.', `${acceptedQty} / ${rejectedQty} ${uom}`],
    ]);

    const batchRows = batches.map((b, idx) => [
        String(idx + 1),
        b.batchNo || '-',
        fmtDate(b.productionDate || b.dateOfManufacturing),
        b.drawingNo || processDetails.drawingNo || '-',
        String(b.qtyManufactured ?? '-'),
        String(b.previouslyOfferedQty ?? 0),
        String(b.qtyAccepted ?? '-'),
        String(b.qtyRejected ?? 0),
        b.reasonForRejection || '-',
    ]);

    y = addDataTableSection(
        doc, y,
        'Section A: Process Batch Inspection Summary',
        ['S.No', 'Batch No.', 'Mfg. Date', 'Drawing No.', 'Mfd. Qty', 'Prev. Off.', 'Accepted', 'Rejected', 'Remarks'],
        batchRows,
        'No separate batch break-up recorded (lot/diverted call summary shown above).'
    );

    y = addDataTableSection(
        doc, y,
        'Section 1: Raw Material Weighment & Verification',
        ['Date', 'Shift', 'Batch No.', 'Pad Type', 'Materials & Weights (kg)', 'Total Wt', 'Rubber %', 'Status'],
        weighment.map(r => [
            fmtDate(r.castingDate),
            r.shift || '-',
            r.batchNo || '-',
            r.railPadType || '-',
            Array.isArray(r.materials) && r.materials.length > 0 ? r.materials.map(m => `${m.name}: ${m.weight}`).join(', ') : (r.acceptedMaterials || '-'),
            r.totalWeight != null ? String(r.totalWeight) : '-',
            r.rubberPercentage != null ? String(r.rubberPercentage) : '-',
            r.status || '-',
        ]),
        'No raw material weighment entries recorded for this batch date range.'
    );

    y = addDataTableSection(
        doc, y,
        'Section 2: Mixing at Kneader / Mixing Mill',
        ['Date', 'Shift', 'Batch No.', 'Mixing Time', 'Mixing Temp', 'Water Circ.', 'Dust Coll.', 'Status'],
        mixing.map(r => [
            fmtDate(r.castingDate),
            r.shift || '-',
            r.batchNo || '-',
            r.mixingTime != null ? `${r.mixingTime} min` : '-',
            r.mixingTemp != null ? `${r.mixingTemp} °C` : '-',
            r.waterCirculation || '-',
            r.dustCollector || '-',
            r.status || '-',
        ]),
        'No kneader/mixing mill entries recorded for this batch date range.'
    );

    y = addDataTableSection(
        doc, y,
        'Section 3: Sheeting & Sizing',
        ['Date', 'Shift', 'Batch No.', 'Sheeting / Sizing Check', 'Remarks', 'Status'],
        sheeting.map(r => [
            fmtDate(r.castingDate),
            r.shift || '-',
            r.batchNo || '-',
            r.sheeting || '-',
            r.remarks || '-',
            r.status || '-',
        ]),
        'No sheeting & sizing entries recorded for this batch date range.'
    );

    y = addDataTableSection(
        doc, y,
        'Section 4: Rheometer Test',
        ['Date', 'Shift', 'Batch No.', 'Vulcan Time', 'Vulcan Temp', 'Compliance Ensured', 'Status'],
        rheometer.map(r => [
            fmtDate(r.castingDate),
            r.shift || '-',
            r.batchNo || '-',
            r.vulcanTime != null ? `${r.vulcanTime} min` : '-',
            r.vulcanTemp != null ? `${r.vulcanTemp} °C` : '-',
            r.ensured || '-',
            r.status || '-',
        ]),
        'No rheometer test entries recorded for this batch date range.'
    );

    y = addDataTableSection(
        doc, y,
        'Section 5: Verification of Mould Dimensions & Surface',
        ['Date', 'Shift', 'Time', 'Mould No.', 'Dimensional Accuracy', 'Freedom from Defects', 'Remarks', 'Status'],
        mould.map(r => [
            fmtDate(r.castingDate),
            r.shift || '-',
            r.timeOfCheck || '-',
            r.mouldNumber || '-',
            r.dimensionalAccuracy || '-',
            r.freedomFromDefects || '-',
            r.visualRemarks || r.dimensionalRemarks || r.defectsRemarks || '-',
            r.status || '-',
        ]),
        'No mould verification entries recorded for this batch date range.'
    );

    y = addDataTableSection(
        doc, y,
        'Section 6: Moulding at Hydraulic Press',
        ['Date', 'Shift', 'Time', 'Batch No.', 'Curing Time', 'Curing Temp', 'Pressure', 'Status'],
        press.map(r => [
            fmtDate(r.castingDate),
            r.shift || '-',
            r.timeOfCheck || '-',
            r.batchNo || '-',
            r.curingTime != null ? `${r.curingTime} min` : '-',
            r.curingTemp != null ? `${r.curingTemp} °C` : '-',
            r.curingPressure != null ? String(r.curingPressure) : '-',
            r.status || '-',
        ]),
        'No hydraulic press entries recorded for this batch date range.'
    );

    addDataTableSection(
        doc, y,
        'Section 7: Visual Inspection (Process)',
        ['Date', 'Shift', 'Time', 'Sample Qty', 'Clear Cut Sides', 'Smooth Surface', 'Freedom from Defects', 'Status'],
        visual.map(r => [
            fmtDate(r.castingDate),
            r.shift || '-',
            r.timeOfCheck || '-',
            r.sampleQuantity != null ? String(r.sampleQuantity) : '-',
            r.clearCutSides || '-',
            r.smoothSurface || '-',
            r.freedomFromDefects || '-',
            r.status || '-',
        ]),
        'No process visual inspection entries recorded for this batch date range.'
    );

    addPageFooters(doc, icDetails.ieName || callRecord.ieName || call.ieName, cleanCallNo);
    const fileName = `Process_Annexure_A_${cleanCallNo.replace(/[/\\?%*:|"<>]/g, '_')}.pdf`;
    return { doc, fileName };
};

const FINAL_TEST_ENDPOINTS = [
    { key: 'visualDim', label: 'Visual & Dimensional Inspection', path: '/final-visual-dimensional-inspection/call/' },
    { key: 'hardness', label: "Hardness Shore 'A'", path: '/final-hardness-test/call/' },
    { key: 'tensile', label: 'Tensile Strength', path: '/final-tensile-strength/call/' },
    { key: 'elongation', label: 'Elongation at Break', path: '/final-elongation/call/' },
    { key: 'modulus', label: 'Relaxed Modulus (100%)', path: '/final-modulus/call/' },
    { key: 'compression', label: 'Compression Set (50%)', path: '/final-compression-set/call/' },
    { key: 'tension', label: 'Tension Set (50%)', path: '/final-tension-set/call/' },
    { key: 'load', label: 'Load Compression Test', path: '/final-load-test/call/' },
    { key: 'resistance', label: 'Electrical Resistance Test', path: '/final-electrical-resistance/call/' },
    { key: 'sg', label: 'Specific Gravity', path: '/final-specific-gravity/call/' },
    { key: 'ash', label: 'Ash Content', path: '/final-ash-content/call/' },
    { key: 'adhesion', label: 'Dynamic & Durability - Adhesion', path: '/final-adhesion-test/call/' },
    { key: 'secant', label: 'Dynamic & Durability - Secant Stiffness', path: '/final-secant-test/call/' },
    { key: 'ncrAdhesion', label: 'NCRGRSP Adhesion Test', path: '/final-ncr-adhesion-test/call/' },
    { key: 'ncrBreaking', label: 'NCRGRSP Breaking Load Test', path: '/final-ncr-breaking-test/call/' },
    { key: 'ncrCord', label: 'NCRGRSP Nylon Cord Test', path: '/final-ncr-cord-test/call/' },
    { key: 'resilience', label: 'Resilience Test', path: '/final-resilience-test/call/' },
    { key: 'ozone', label: 'Ozone Test', path: '/final-ozone-test/call/' },
    { key: 'tga', label: 'Periodic - TGA', path: '/final-periodic-tga/call/' },
    { key: 'durability', label: 'Periodic - Durability', path: '/final-periodic-durability/call/' },
    { key: 'abrasion', label: 'Periodic - Abrasion', path: '/final-periodic-abrasion/call/' },
];

const summarizeFinalTestRow = (key, row) => {
    if (key === 'visualDim') {
        return `Visual: ${row.visualResult || '-'} (Samples: ${row.visualSamples ?? '-'}, Not OK: ${row.visualNotOk ?? 0}); Dim: ${row.dimensionalResult || '-'} (Samples: ${row.dimensionalSamples ?? '-'}, Not OK: ${row.dimensionalNotOk ?? 0})`;
    }
    const statusKey = Object.keys(row).find(k => k.toLowerCase().endsWith('status'));
    const statusVal = statusKey ? row[statusKey] : '-';
    const notOk = row.notOkCount != null ? `, Not OK: ${row.notOkCount}` : '';
    const remarks = row.remarks ? ` — ${row.remarks}` : '';
    return `Result: ${statusVal || '-'}${notOk}${remarks}`;
};

const buildFinalAnnexureDoc = async ({ call, cleanCallNo, token, baseUrl }) => {
    const encodedCall = encodeURIComponent(cleanCallNo);
    const [summaryRes, icDetailsRes, callRecordRes, lotResultsRes, ...testResponses] = await Promise.all([
        safeFetchJson(`${baseUrl}/rail-inspection-call/summary/${encodedCall}`, token),
        safeFetchJson(`${baseUrl}/rail-inspection-call/ic-details?callNo=${encodedCall}`, token),
        safeFetchJson(`${baseUrl}/rail-inspection-call/callNo/${encodedCall}`, token),
        safeFetchJson(`${baseUrl}/final-inspection-lot-results/call/${encodedCall}`, token),
        ...FINAL_TEST_ENDPOINTS.map(ep => safeFetchJson(`${baseUrl}${ep.path}${encodedCall}`, token)),
    ]);

    const callRecord = callRecordRes || call || {};
    const summary = summaryRes || {};
    const icDetails = icDetailsRes || {};
    const lotResults = extractList(lotResultsRes);

    const uom = summary.unit || callRecord.uom || call.uom || 'Nos.';
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    let y = addHeaderBand(
        doc,
        'FINAL INSPECTION TEST REPORT & LOT ANNEXURE',
        'Inspection Engineering Certificate Supporting Test Annexure (IRS T-55-2023)'
    );

    y = addMetaTable(doc, y, [
        ['Call Number', cleanCallNo, 'IC Number & Date', `${icDetails.icNo || callRecord.icNo || call.icNo || '-'} (${fmtDate(icDetails.icDate || callRecord.icDate || call.icDate)})`],
        ['PO No. & Sr.', summary.rlyPoNoSerial || `${callRecord.poNo || call.poNo || '-'}/${callRecord.poSr || call.poSr || ''}`, 'Railway / Zone', summary.rlyShortName || callRecord.rlyShortName || '-'],
        ['Rail Pad Type', summary.ercType || callRecord.railPadType || call.railPadType || '-', 'Drawing No.', summary.drawingNo || callRecord.drawingNo || '-'],
        ['Vendor / Firm', `${summary.vendorName || call.vendorName || '-'} (${callRecord.vendorCode || call.vendorCode || '-'})`, 'Place of Inspection', summary.placeOfInspection || icDetails.placeOfInspection || callRecord.plantId || '-'],
        ['Qty Offered', `${icDetails.qtyNowOffered ?? callRecord.totalQty ?? call.totalQty ?? '-'} ${uom}`, 'Qty Accepted / Rej.', `${icDetails.qtyNowPassed ?? callRecord.acceptedQty ?? call.acceptedQty ?? '-'} / ${icDetails.qtyNowRejected ?? callRecord.rejectedQty ?? call.rejectedQty ?? 0} ${uom}`],
    ]);

    const lotRows = lotResults.map((lot, idx) => [
        String(idx + 1),
        lot.lotNo || '-',
        fmtDate(lot.dateOfInspection),
        lot.shift || '-',
        String(lot.offeredQty ?? '-'),
        String(lot.acceptedQty ?? '-'),
        String(lot.rejectedQty ?? 0),
        lot.hologram || '-',
        lot.overallStatus || '-',
        lot.remarks || '-',
    ]);

    y = addDataTableSection(
        doc, y,
        'Section 1: Lot-Wise Final Inspection Summary',
        ['S.No', 'Lot No.', 'Date', 'Shift', 'Offered', 'Accepted', 'Rejected', 'Hologram', 'Status', 'Remarks'],
        lotRows,
        'No lot result records recorded for this call.'
    );

    const sectionResultRows = [];
    lotResults.forEach(lot => {
        (lot.sectionResults || []).forEach(sec => {
            sectionResultRows.push([
                lot.lotNo || '-',
                sec.sectionName || sec.sectionKey || '-',
                String(sec.sampleSize || '-'),
                sec.status || '-',
            ]);
        });
    });

    if (sectionResultRows.length > 0) {
        y = addDataTableSection(
            doc, y,
            'Section 2: Test Section Outcomes',
            ['Lot No.', 'Test / Parameter', 'Sample Size', 'Status'],
            sectionResultRows
        );
    }

    const detailedTestRows = [];
    FINAL_TEST_ENDPOINTS.forEach((ep, idx) => {
        const list = extractList(testResponses[idx]);
        list.forEach(row => {
            detailedTestRows.push([
                row.lotNo || '-',
                ep.label,
                fmtDate(row.dateOfShift),
                row.shift || '-',
                summarizeFinalTestRow(ep.key, row),
            ]);
        });
    });

    addDataTableSection(
        doc, y,
        'Section 3: Detailed Lab & Performance Test Records',
        ['Lot No.', 'Test Parameter', 'Date', 'Shift', 'Observations & Result'],
        detailedTestRows,
        'No detailed lab test rows recorded for this call.'
    );

    addPageFooters(doc, icDetails.ieName || callRecord.ieName || call.ieName, cleanCallNo);
    const fileName = `Final_Annexure_${cleanCallNo.replace(/[/\\?%*:|"<>]/g, '_')}.pdf`;
    return { doc, fileName };
};

export const generateSystemRailpadAnnexurePDF = async (call, cleanCallNo, shouldDownload = true) => {
    const token = getRailpadAuthToken();
    const baseUrl = API_BASE_URL;
    const isProcess =
        cleanCallNo.toUpperCase().startsWith('RPP-') ||
        String(call?.callType || call?.callStage || '').toUpperCase().includes('PROCESS');

    const { doc, fileName } = isProcess
        ? await buildProcessAnnexureDoc({ call, cleanCallNo, token, baseUrl })
        : await buildFinalAnnexureDoc({ call, cleanCallNo, token, baseUrl });

    const blob = doc.output('blob');
    const url = window.URL.createObjectURL(blob);

    if (shouldDownload) {
        doc.save(fileName);
        try {
            window.open(url, '_blank');
        } catch {
            // ignore popup blocker when direct download already succeeded
        }
    }

    return { success: true, blob, fileName, url, source: 'system-generated' };
};
