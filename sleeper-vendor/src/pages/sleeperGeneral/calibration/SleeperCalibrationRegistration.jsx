import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { BASE_URL, getAuthHeaders } from '../../../services/api';
import { PDFDocument } from 'pdf-lib';
import { getValidityStatus } from './calibrationValidity';
import './SleeperCalibrationRegistration.css';

/**
 * Sleeper plant – Mandatory Documents / Instrument / Gauge list (calibration setup).
 * Same flow and storage as the ERC "Mandatory Calibration Setup":
 *   POST /vendor/calibration/bulk  → vendor_calibration_header (combined certificate, base64)
 *                                   + vendor_calibration_detail (one row per item)
 * Records are keyed per sleeper plant (vendorCode = plantId, e.g. ":41647/Kargi").
 */
const FINAL = 'Final Inspection';

const ITEM_LIST = [
    // Documents (11)
    ['Document', 'RDSO Approval of the Firm for Sleeper Mfg'],
    ['Document', 'RDSO Approved Source of Manufacturer of Ordinary Portland Cement(53-S) for Sleeper Mfg'],
    ['Document', 'RDSO Approved Source of Manufacturer of Insert for Sleeper Mfg'],
    ['Document', 'RDSO Approved Source of Manufacturer of Dowel for Sleeper Mfg'],
    ['Document', 'RDSO Approved Source of Manufacturer of HTS Wire for Sleeper Mfg'],
    ['Document', 'RDSO Approved Source of Course Aggrigate for Sleeper Mfg'],
    ['Document', 'RDSO Approved Source of Fine Aggrigate for Sleeper Mfg'],
    ['Document', 'RDSO Approved QAP of Firm for Sleeper mfg'],
    ['Document', 'RDSO Approved Mix Design'],
    ['Document', 'ISO certificate'],
    ['Document', 'Internal Quality Audit ( at least once a year).'],
    // Instruments (45)
    ['Instrument', 'Mixer machine'],
    ['Instrument', 'Standard weights of 50 Kg or highest'],
    ['Instrument', 'Water measuring cans or automatic water meter ( 1, 2, 5, 10 & 20 liters)'],
    ['Instrument', 'Laser based continuous profile measurement system for checking critical dimensions of PSC sleeper'],
    ['Instrument', 'Steam Boiler, Coal /oil fired/electrically operated capacity of 1000 kg/hr,'],
    ['Instrument', 'Double Acting Hydraulic Jacks 1000KN Capacity'],
    ['Instrument', 'High Frequency 9000 RPM (+/-4%) Vibrator'],
    ['Instrument', 'Tachometer 10000 RPM capacity'],
    ['Instrument', 'Hydraulically operated Pre-Stress Equipment with motorized unit, for 500KN jacks along with Pressure Gauges / pressure transducer'],
    ['Instrument', 'Steam curing chamber- thermometers'],
    ['Instrument', 'Pneumatic/Hydraulically operated tensioning gun with upto 2 KN load capacity'],
    ['Instrument', 'Compression Testing Machine, 2000KN capacity, motorized with 2 nos. of pressure gauges (2000KN & 500KN)'],
    ['Instrument', 'Flexural Beam (Tension) Testing Machine with loading Jacks, 30 KN capacity.'],
    ['Instrument', 'Motorized pumping unit with 1000KN capacity jacks, pressure gauge, rubber tubes and test frame complete for sleeper testing'],
    ['Instrument', 'Slump Tester/Vee Bee Testing Machine'],
    ['Instrument', 'Compaction Factor test Apparatus'],
    ['Instrument', 'Electronic balance with 1gm least count (10 / 20 Kg. capacity ) including weights.'],
    ['Instrument', "Blain's air permeability apparatus"],
    ['Instrument', 'Vicat apparatus with dash pot and various needles'],
    ['Instrument', 'Stop watch'],
    ['Instrument', 'Le Chatelier mould for soundness test of cement'],
    ['Instrument', 'Cement mortar cube casting machine with motor and time switch complete'],
    ['Instrument', 'Aggregate Impact testing machine'],
    ['Instrument', 'Aggregate crushing testing machine'],
    ['Instrument', 'Aggregate Abrasion testing machine'],
    ['Instrument', 'Electric thermostatic oven with display of temperature'],
    ['Instrument', 'Set of IS Sieves 40 mm and below up to 75 micron'],
    ['Instrument', 'Proving rings of 2000 KN capacity'],
    ['Instrument', 'Proving rings of 1000 KN capacity'],
    ['Instrument', 'Proving rings of 500 KN capacity'],
    ['Instrument', 'Proving rings of 100 KN capacity'],
    ['Instrument', '1.5 Volt Avometer'],
    ['Instrument', 'Glass cylinders and Beakers 50 – 500 cc capacity'],
    ['Instrument', 'Steel Scale'],
    ['Instrument', 'steel tape,'],
    ['Instrument', ', filler gauge'],
    ['Instrument', 'Vernier'],
    ['Instrument', 'External Micrometer'],
    ['Instrument', 'Magnifying glass'],
    ['Instrument', 'Level table steel for checking gauges'],
    ['Instrument', 'pH meter & TDS meter (Digital)'],
    ['Instrument', 'Elongation and Flakiness Index Gauges'],
    ['Instrument', 'Brinell Hardness Tester (BHN / HB) scale equipped with inbuilt camera'],
    ['Instrument', 'Digital Vernier calipers 0 to 2000 mm for checking gauges'],
    ['Instrument', 'Inspection gauges for dimension checking of sleepers with digital display of parameters as approved by RDSO. (Optional)'],
    // Gauges (1)
    ['Gauge', 'RDSO Approval of Master Gauges'],
];

const VALIDITY_COLORS = {
    Valid: { bg: '#dcfce7', fg: '#166534' },
    'Due Soon': { bg: '#ffedd5', fg: '#9a3412' },
    Expired: { bg: '#fee2e2', fg: '#991b1b' },
};

/** Documents and the Gauge approval share the 4-field approval form/table. */
const isApprovalCat = (cat) => cat === 'Document' || cat === 'Gauge';

const REQUIRED_ITEMS = ITEM_LIST.map(([category, name], i) => ({
    id: `sleeperCalib${i + 1}`,
    srNo: i + 1,
    category,
    name,
    defaultUsedFor: FINAL,
}));

const MAX_ITEM_PDF = 2 * 1024 * 1024; // 2 MB per item PDF

/** Merge the individual item PDFs (in table order) into one PDF data URL. */
const mergeItemPdfs = async (orderedFiles) => {
    const merged = await PDFDocument.create();
    for (const dataUrl of orderedFiles) {
        const bytes = await (await fetch(dataUrl)).arrayBuffer();
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const pages = await merged.copyPages(src, src.getPageIndices());
        pages.forEach(p => merged.addPage(p));
    }
    const dataUri = await merged.saveAsBase64({ dataUri: true });
    return { dataUri, size: Math.round((dataUri.length - 28) * 0.75) };
};

const EMPTY_FORM = {
    itemCertificateFile: '',
    itemCertificateName: '',
    makeModel: '',
    serialNumber: '',
    capacity: '',
    usedFor: '',
    calibrationCertificateNo: '',
    calibrationDate: '',
    calibrationDueDate: '',
    certifyingLabName: '',
    masterEquipNoCertValidity: '',
    masterEquipNablDetails: '',
    notificationDays: 30,
};

const formatDateToDDMMYYYY = (dateStr) => {
    if (!dateStr) return '-';
    const parts = String(dateStr).split('-');
    if (parts.length === 3 && parts[0].length === 4) return `${parts[2]}-${parts[1]}-${parts[0]}`;
    return dateStr;
};

const getPlantId = () =>
    sessionStorage.getItem('plantId') ||
    localStorage.getItem('plantId') ||
    (() => {
        const saved = localStorage.getItem('selectedPlant');
        return saved ? JSON.parse(saved)?.plantId || '' : '';
    })();

const SleeperCalibrationRegistration = () => {
    const plantId = getPlantId();

    const [itemsData, setItemsData] = useState({});
    const [extraItems, setExtraItems] = useState([]); // additional entries added by the vendor
    const ALL_ITEMS = [...REQUIRED_ITEMS, ...extraItems].map((it, i) => ({ ...it, srNo: i + 1 }));
    const [addDialog, setAddDialog] = useState(null); // { category, name, error }
    const [activeItemId, setActiveItemId] = useState(null);
    const [modalErrors, setModalErrors] = useState({});
    const [notification, setNotification] = useState({ message: '', type: 'error' });
    const [fileName, setFileName] = useState('');
    const [fileBase64, setFileBase64] = useState('');
    const [formFields, setFormFields] = useState(EMPTY_FORM);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [isRegistered, setIsRegistered] = useState(false);

    const showNotification = (message, type = 'error') => {
        setNotification({ message, type });
        setTimeout(() => setNotification({ message: '', type: 'error' }), 4000);
    };

    // Load what this plant has already registered (same tables as ERC).
    const loadSaved = useCallback(async () => {
        if (!plantId) return;
        setLoading(true);
        try {
            const res = await fetch(`${BASE_URL}/vendor/calibration/by-vendor?vendorCode=${encodeURIComponent(plantId)}`, {
                headers: getAuthHeaders(),
            });
            if (!res.ok) throw new Error(`Failed to load calibration records (HTTP ${res.status})`);
            const headers = (await res.json())?.responseData || [];

            const byName = {};
            let savedFile = '';
            headers.forEach(h => {
                if (h.certificateFilePath) savedFile = h.certificateFilePath;
                (h.details || []).forEach(d => { byName[d.instrumentName] = { ...d, category: h.category }; });
            });

            const fixedNames = new Set(REQUIRED_ITEMS.map(i => i.name));
            const extras = Object.values(byName)
                .filter(d => d.instrumentName && !fixedNames.has(d.instrumentName))
                .map((d, idx) => ({ id: `sleeperExtra${idx + 1}`, category: d.category || 'Instrument', name: d.instrumentName, defaultUsedFor: FINAL, extra: true }));
            setExtraItems(extras);
            const restored = {};
            [...REQUIRED_ITEMS, ...extras].forEach(item => {
                const d = byName[item.name];
                if (!d) return;
                restored[item.id] = {
                    id: item.id,
                    category: item.category,
                    instrumentName: item.name,
                    itemCertificateFile: d.itemCertificateFile || '',
                    itemCertificateName: d.itemCertificateFile ? 'Saved PDF' : '',
                    makeModel: d.makeModel || '',
                    serialNumber: d.serialNumber || '',
                    capacity: d.capacity || '',
                    usedFor: FINAL,
                    calibrationCertificateNo: d.calibrationCertificateNo || '',
                    calibrationDate: d.calibrationDate || '',
                    calibrationDueDate: d.calibrationDueDate || '',
                    certifyingLabName: d.certifyingLabName || '',
                    masterEquipNoCertValidity: d.masterEquipNoCertValidity || '',
                    masterEquipNablDetails: d.masterEquipNablDetails || '',
                    notificationDays: d.notificationDays ?? 30,
                    calibrationStatus: d.calibrationStatus || 'Valid',
                };
            });
            setItemsData(restored);
            setIsRegistered(Object.keys(restored).length > 0);
            if (savedFile) {
                setFileBase64(savedFile);
                setFileName('Previously uploaded certificate');
            }
        } catch (err) {
            showNotification(err.message || 'Failed to load calibration records.', 'error');
        } finally {
            setLoading(false);
        }
    }, [plantId]);

    useEffect(() => { loadSaved(); }, [loadSaved]);

    const [dragOver, setDragOver] = useState(false);
    const [fileSize, setFileSize] = useState(null);

    const acceptFile = (file) => {
        if (!file) return;
        if (!/\.(pdf|zip)$/i.test(file.name)) {
            showNotification('Only PDF or ZIP files are allowed.', 'error');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showNotification('File size exceeds 10MB limit.', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setFileName(file.name);
            setFileSize(file.size);
            setFileBase64(reader.result);
            setShowPreview(true);
            showNotification('Certificate file attached. It will be saved with the registration.', 'success');
        };
        reader.onerror = () => showNotification('Failed to read the file.', 'error');
        reader.readAsDataURL(file);
    };

    const handleFileUpload = (e) => {
        acceptFile(e.target.files[0]);
        e.target.value = '';
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        acceptFile(e.dataTransfer.files[0]);
    };

    const removeFile = () => {
        setFileName('');
        setFileSize(null);
        setFileBase64('');
    };

    const formatSize = (bytes) => {
        if (bytes == null) return '';
        return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(2)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
    };

    // Preview of the certificate that will be saved (freshly chosen file or the one already stored).
    const preview = useMemo(() => {
        if (!fileBase64) return null;
        const [meta, b64] = fileBase64.split(',');
        const mime = (meta.match(/data:([^;]+)/) || [])[1] || 'application/pdf';
        const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        return { url: URL.createObjectURL(new Blob([bytes], { type: mime })), mime };
    }, [fileBase64]);
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);
    const [showPreview, setShowPreview] = useState(true);

    const handleRowClick = (item) => {
        const existing = itemsData[item.id] || {};
        setActiveItemId(item.id);
        setFormFields({
            ...EMPTY_FORM,
            ...existing,
            usedFor: existing.usedFor || item.defaultUsedFor,
            notificationDays: existing.notificationDays ?? 30,
        });
        setModalErrors({});
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormFields(prev => ({ ...prev, [name]: value }));
        if (modalErrors[name]) setModalErrors(prev => ({ ...prev, [name]: '' }));
    };

    const handleSaveModal = () => {
        const errors = {};
        const item = ALL_ITEMS.find(i => i.id === activeItemId);
        const yearOk = (d) => { const y = new Date(d).getFullYear(); return !isNaN(y) && y >= 2000 && y <= 2099; };

        if (!formFields.serialNumber.trim()) errors.serialNumber = isApprovalCat(item.category) ? 'Document number is required.' : 'Serial number is required.';
        if (!isApprovalCat(item.category) && !formFields.makeModel.trim()) errors.makeModel = 'Make Model is required.';
        if (!isApprovalCat(item.category)) {
            if (!String(formFields.capacity || '').trim()) errors.capacity = 'Capacity / Range is required.';
            if (!String(formFields.masterEquipNablDetails || '').trim()) errors.masterEquipNablDetails = 'NABL accreditation details are required.';
            if (!String(formFields.masterEquipNoCertValidity || '').trim()) errors.masterEquipNoCertValidity = 'Master equipment details are required.';
        }
        if (!isApprovalCat(item.category) && !formFields.calibrationCertificateNo.trim()) errors.calibrationCertificateNo = 'Certificate number is required.';
        if (!formFields.calibrationDate) errors.calibrationDate = 'Date is required.';
        else if (!yearOk(formFields.calibrationDate)) errors.calibrationDate = 'Year must be between 2000 and 2099.';
        if (!formFields.calibrationDueDate) errors.calibrationDueDate = 'Due date is required.';
        else if (!yearOk(formFields.calibrationDueDate)) errors.calibrationDueDate = 'Year must be between 2000 and 2099.';
        if (!errors.calibrationDate && !errors.calibrationDueDate &&
            new Date(formFields.calibrationDate) > new Date(formFields.calibrationDueDate)) {
            errors.calibrationDueDate = isApprovalCat(item.category) ? 'Validity till date must be after issue date.' : 'Due date must be after calibration date.';
        }
        if (!formFields.certifyingLabName.trim()) errors.certifyingLabName = isApprovalCat(item.category) ? 'Approving authority is required.' : 'Certifying lab name is required.';

        if (!formFields.itemCertificateFile) errors.itemCertificateFile = 'Supporting PDF is required.';

        if (Object.keys(errors).length) { setModalErrors(errors); return; }

        const nextItems = {
            ...itemsData,
            [activeItemId]: {
                ...formFields,
                // Documents keep only Document No., Issue Date, Validity Till Date, Approving Authority
                ...(isApprovalCat(item.category) ? {
                    makeModel: '', capacity: '', masterEquipNablDetails: '', masterEquipNoCertValidity: '',
                    calibrationCertificateNo: formFields.serialNumber,
                } : {}),
                usedFor: FINAL, id: activeItemId, category: item.category, instrumentName: item.name, calibrationStatus: 'Valid' },
        };
        setItemsData(nextItems);
        setActiveItemId(null);
        rebuildConsolidated(nextItems);
        showNotification(`Details for ${item.name} saved. Click "Save Registration" to submit.`, 'success');
    };

    // Order: Document & Gauge table first, then Instrument table (same as on screen)
    const ORDERED_ITEMS = [...ALL_ITEMS.filter(i => isApprovalCat(i.category)), ...ALL_ITEMS.filter(i => !isApprovalCat(i.category))];

    const [merging, setMerging] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const rebuildConsolidated = async (items) => {
        const files = ORDERED_ITEMS.map(i => items[i.id]?.itemCertificateFile).filter(Boolean);
        if (!files.length) return;
        setMerging(true);
        try {
            const { dataUri, size } = await mergeItemPdfs(files);
            setFileBase64(dataUri);
            setFileName(`Consolidated certificate (${files.length} PDF${files.length > 1 ? 's' : ''}).pdf`);
            setFileSize(size);
            setShowPreview(true);
        } catch (err) {
            showNotification('Could not merge PDFs: ' + (err.message || 'invalid PDF'), 'error');
        } finally {
            setMerging(false);
        }
    };

    const handleItemPdf = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
            setModalErrors(prev => ({ ...prev, itemCertificateFile: 'Only PDF files are allowed.' })); return;
        }
        if (file.size > MAX_ITEM_PDF) {
            setModalErrors(prev => ({ ...prev, itemCertificateFile: 'PDF must be 2 MB or smaller.' })); return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            setFormFields(prev => ({ ...prev, itemCertificateFile: reader.result, itemCertificateName: file.name }));
            setModalErrors(prev => ({ ...prev, itemCertificateFile: undefined }));
        };
        reader.readAsDataURL(file);
    };

    const completedCount = REQUIRED_ITEMS.filter(i => itemsData[i.id]).length;
    const missingPdfItems = ALL_ITEMS.filter(i => itemsData[i.id] && !itemsData[i.id].itemCertificateFile);
    const isSubmitDisabled = completedCount < REQUIRED_ITEMS.length || !fileBase64;

    const handleFinalSubmit = async () => {
        if (!fileBase64) { showNotification('Please upload the combined calibration certificates file.', 'error'); return; }
        if (completedCount < REQUIRED_ITEMS.length) { showNotification(`Please fill in details for all ${REQUIRED_ITEMS.length} items.`, 'error'); return; }

        setSubmitting(true);
        try {
            const res = await fetch(`${BASE_URL}/vendor/calibration/bulk`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify({
                    isBulkInitialRegistration: true,
                    vendorCode: plantId,
                    fileData: fileBase64,
                    fileName,
                    items: ALL_ITEMS.filter(i => itemsData[i.id]).map(i => {
                        const { itemCertificateName: _unusedName, ...rest } = itemsData[i.id];
                        return rest;
                    }),
                }),
            });
            if (!res.ok) throw new Error(`Registration failed (HTTP ${res.status})`);
            showNotification('Calibration registration saved successfully.', 'success');
            await loadSaved();
        } catch (err) {
            showNotification(err.message || 'Registration failed.', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    if (!plantId) {
        return <div style={{ padding: '3rem', textAlign: 'center', color: '#dc2626' }}>⚠️ Plant not selected. Please select a plant to set up calibration.</div>;
    }

    const activeItem = ALL_ITEMS.find(i => i.id === activeItemId);

    const openAddDialog = (category) => setAddDialog({ category, name: '', error: '' });
    const confirmAddEntry = () => {
        const name = addDialog.name.trim();
        if (!name) { setAddDialog(d => ({ ...d, error: 'Name is required.' })); return; }
        if (ALL_ITEMS.some(i => i.name.trim().toLowerCase() === name.toLowerCase())) {
            setAddDialog(d => ({ ...d, error: 'An entry with this name already exists.' })); return;
        }
        const item = { id: `sleeperExtra_${name.toLowerCase()}`, category: addDialog.category, name, defaultUsedFor: FINAL, extra: true };
        setExtraItems(prev => [...prev, item]);
        setAddDialog(null);
        handleRowClick(item); // open the same mandatory form
    };
    const removeExtraItem = (item, e) => {
        e.stopPropagation();
        if (!window.confirm(`Remove additional entry "${item.name}"?`)) return;
        setExtraItems(prev => prev.filter(i => i.id !== item.id));
        const next = { ...itemsData };
        delete next[item.id];
        setItemsData(next);
        rebuildConsolidated(next);
    };
    const nameCell = (item, data) => (
        <td className="item-name font-semibold">
            {item.name}
            {item.extra && (
                <>
                    <span style={{ marginLeft: '6px', background: '#e0e7ff', color: '#3730a3', borderRadius: '8px', padding: '1px 7px', fontSize: '10px', fontWeight: 700 }}>Additional</span>
                    <button type="button" title="Remove additional entry" onClick={(e) => removeExtraItem(item, e)} style={{ marginLeft: '6px', border: 'none', background: 'transparent', cursor: 'pointer' }}>🗑</button>
                </>
            )}
        </td>
    );
    const addBtnStyle = { border: '1px dashed #47848d', background: '#f0fdfa', color: '#0f766e', borderRadius: '8px', padding: '6px 12px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' };
    const isDocument = isApprovalCat(activeItem?.category);

    return (
        <div className="slp-calib initial-calib-container">
            {notification.message && (
                <div className={`initial-calib-toast toast-${notification.type}`}>
                    <div className="toast-icon">{notification.type === 'success' ? '✓' : '⚠'}</div>
                    <div className="toast-content">{notification.message}</div>
                </div>
            )}

            <div className="initial-calib-header">
                <h2 className="initial-calib-title">Mandatory Calibration Setup</h2>
                <p className="initial-calib-subtitle">
                    Mandatory Documents / Instrument / Gauge List for Sleeper plant. Register all {REQUIRED_ITEMS.length} items for
                    plant <strong>{plantId}</strong>. Upload a single document containing all certificates, then click on a row below to fill in its details.
                </p>
            </div>

            <input type="file" id="sleeperCombinedCertUpload" accept=".pdf,.zip" onChange={handleFileUpload} style={{ display: 'none' }} />
            {!fileBase64 ? (
                <label
                    htmlFor="sleeperCombinedCertUpload"
                    className={`slp-dropzone ${dragOver ? 'is-dragover' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                >
                    <span className="slp-dropzone-icon">
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
                    </span>
                    <span className="slp-dropzone-title">Upload Combined Calibration Certificates</span>
                    <span className="slp-dropzone-sub">
                        Drag &amp; drop the file here, or <span className="slp-dropzone-link">browse</span>
                    </span>
                    <span className="slp-dropzone-hint">One PDF or ZIP containing the certificates for all {REQUIRED_ITEMS.length} items · max 10 MB</span>
                </label>
            ) : (
                <div className="slp-filecard">
                    <span className={`slp-filecard-icon ${preview?.mime.includes('zip') ? 'is-zip' : ''}`}>
                        {preview?.mime.includes('zip') ? 'ZIP' : 'PDF'}
                    </span>
                    <div className="slp-filecard-info">
                        <div className="slp-filecard-name" title={fileName}>{fileName}</div>
                        <div className="slp-filecard-meta">
                            <span className="slp-filecard-ok">✓ Attached</span>
                            {fileSize != null && <span>{formatSize(fileSize)}</span>}
                            <span>{isRegistered && fileSize == null ? 'Saved with registration' : 'Will be saved with the registration'}</span>
                        </div>
                    </div>
                    <div className="slp-filecard-actions">
                        {preview?.mime.includes('pdf') && (
                            <button type="button" className="slp-chip-btn" onClick={() => setShowPreview(v => !v)}>
                                {showPreview ? 'Hide Preview' : 'Preview'}
                            </button>
                        )}
                        <label htmlFor="sleeperCombinedCertUpload" className="slp-chip-btn">Replace</label>
                        <button type="button" className="slp-chip-btn is-danger" onClick={removeFile}>Remove</button>
                    </div>
                </div>
            )}

            {preview && showPreview && (
                preview.mime.includes('pdf') ? (
                    <iframe title="Certificate preview" src={preview.url}
                        style={{ width: '100%', height: '65vh', border: '1px solid #e2e8f0', borderRadius: '12px', margin: '0 0 20px' }} />
                ) : (
                    <div style={{ padding: '14px 16px', margin: '0 0 20px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', fontSize: '13px', color: '#475569' }}>
                        ZIP file selected — it can't be previewed here.{' '}
                        <a href={preview.url} download={fileName.endsWith('.zip') ? fileName : 'calibration-certificates.zip'}>Download to check its contents</a>.
                    </div>
                )
            )}

            {/* Validity summary per group */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', margin: '0 0 20px' }}>
                {[['Document', 'Documents'], ['Instrument', 'Instruments'], ['Gauge', 'Gauge Approval']].map(([cat, label]) => {
                    const items = ALL_ITEMS.filter(i => i.category === cat);
                    const c = { Valid: 0, 'Due Soon': 0, Expired: 0, '': 0 };
                    items.forEach(i => { c[getValidityStatus(itemsData[i.id]?.calibrationDueDate)] += 1; });
                    return (
                        <div key={cat} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px 14px', background: '#fff' }}>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>{label} <span style={{ color: '#94a3b8', fontWeight: 500 }}>({items.length})</span></div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', fontSize: '12px', fontWeight: 600 }}>
                                <span style={{ color: '#166534' }}>🟢 Valid: {c.Valid}</span>
                                <span style={{ color: '#9a3412' }}>🟠 Due in 30 days: {c['Due Soon']}</span>
                                <span style={{ color: '#991b1b' }}>🔴 Expired: {c.Expired}</span>
                                <span style={{ color: '#64748b' }}>⚪ Not registered: {c['']}</span>
                            </div>
                        </div>
                    );
                })}
            </div>

            <div className="initial-calib-progress-section">
                <div className="initial-calib-progress-bar-container">
                    <div className="initial-calib-progress-bar" style={{ width: `${(completedCount / REQUIRED_ITEMS.length) * 100}%` }} />
                </div>
                <div className="initial-calib-progress-text">
                    {loading ? 'Loading…' : `${completedCount} / ${REQUIRED_ITEMS.length} Completed`}
                </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '0 0 10px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: 0 }}>Document &amp; Gauge Approval</h3>
                <button type="button" style={addBtnStyle} onClick={() => openAddDialog('Document')}>+ Add Additional Entry</button>
            </div>
            <div className="initial-calib-table-wrapper" style={{ marginBottom: '24px' }}>
                <table className="initial-calib-table">
                    <thead>
                        <tr>
                            <th style={{ width: '50px' }}>SR No</th>
                            <th style={{ width: '100px' }}>Category</th>
                            <th>Name of Document / Gauge Approval</th>
                            <th>Document No.</th>
                            <th>Approval Issue Date</th>
                            <th>Approval Validity Till Date</th>
                            <th>Approving Authority</th>
                            <th>Validity Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {ALL_ITEMS.filter(i => isApprovalCat(i.category)).map((item) => {
                            const data = itemsData[item.id] || {};
                            const isCompleted = !!data.serialNumber;
                            return (
                                <tr key={item.id} className={`calib-row ${isCompleted ? 'row-completed' : 'row-pending'}`} onClick={() => handleRowClick(item)}>
                                    <td className="text-center">{item.srNo}</td>
                                    <td>
                                        <div className="category-cell">
                                            <span className={`category-dot ${isCompleted ? 'dot-completed' : `dot-${item.category.toLowerCase()}`}`} />
                                            <span className="category-text">{item.category}</span>
                                        </div>
                                    </td>
                                    {nameCell(item, data)}
                                    <td>{data.serialNumber || '-'}</td>
                                    <td>{formatDateToDDMMYYYY(data.calibrationDate)}</td>
                                    <td>{formatDateToDDMMYYYY(data.calibrationDueDate)}</td>
                                    <td>{data.certifyingLabName || '-'}</td>
                                    <td>{(() => {
                                        const st = getValidityStatus(data.calibrationDueDate);
                                        if (!st) return '-';
                                        const col = VALIDITY_COLORS[st];
                                        return <span style={{ background: col.bg, color: col.fg, padding: '2px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: 700, whiteSpace: 'nowrap' }}>{st}</span>;
                                    })()}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '0 0 10px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: 0 }}>Instrument Data</h3>
                <button type="button" style={addBtnStyle} onClick={() => openAddDialog('Instrument')}>+ Add Additional Entry</button>
            </div>
            <div className="initial-calib-table-wrapper">
                <table className="initial-calib-table">
                    <thead>
                        <tr>
                            <th rowSpan={2} style={{ width: '50px', verticalAlign: 'middle' }}>SR No</th>
                            <th rowSpan={2} style={{ width: '100px', verticalAlign: 'middle' }}>Category</th>
                            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Name of Instrument / Equipment</th>
                            <th style={{ textAlign: 'center', verticalAlign: 'middle' }}>Used for</th>
                            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Make Model</th>
                            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Capacity / Range</th>
                            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Serial No / Id no</th>
                            <th colSpan={5} style={{ textAlign: 'center' }}>Laboratory details</th>
                            <th colSpan={2} style={{ textAlign: 'center' }}>Master Equipment Details</th>
                        </tr>
                        <tr>
                            <th style={{ width: '70px', textAlign: 'center' }}>final Insp</th>
                            <th>Calibrated By Laboratory</th>
                            <th>Calibration Certificate No</th>
                            <th>Calibration Date</th>
                            <th>Calibration Due Date</th>
                            <th>Validity Status</th>
                            <th>Description, Lab ID No. , Calibration Certificate No, Validity UP to</th>
                            <th>NABL Accreditation Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        {ALL_ITEMS.filter(i => !isApprovalCat(i.category)).map((item) => {
                            const data = itemsData[item.id] || {};
                            const isCompleted = !!data.serialNumber;
                            return (
                                <tr key={item.id} className={`calib-row ${isCompleted ? 'row-completed' : 'row-pending'}`} onClick={() => handleRowClick(item)}>
                                    <td className="text-center">{item.srNo}</td>
                                    <td>
                                        <div className="category-cell">
                                            <span className={`category-dot ${isCompleted ? 'dot-completed' : `dot-${item.category.toLowerCase()}`}`} />
                                            <span className="category-text">{item.category}</span>
                                        </div>
                                    </td>
                                    {nameCell(item, data)}
                                    <td className="text-center font-semibold text-checkmark">✓</td>
                                    <td>{data.makeModel || '-'}</td>
                                    <td>{data.capacity || '-'}</td>
                                    <td>{data.serialNumber || '-'}</td>
                                    <td>{data.certifyingLabName || '-'}</td>
                                    <td>{data.calibrationCertificateNo || '-'}</td>
                                    <td>{formatDateToDDMMYYYY(data.calibrationDate)}</td>
                                    <td>{formatDateToDDMMYYYY(data.calibrationDueDate)}</td>
                                    <td>{(() => {
                                        const st = getValidityStatus(data.calibrationDueDate);
                                        if (!st) return '-';
                                        const col = VALIDITY_COLORS[st];
                                        return <span style={{ background: col.bg, color: col.fg, padding: '2px 8px', borderRadius: '10px', fontSize: '11px', fontWeight: 700, whiteSpace: 'nowrap' }}>{st}</span>;
                                    })()}</td>
                                    <td>{data.masterEquipNoCertValidity || '-'}</td>
                                    <td>{data.masterEquipNablDetails || '-'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="submit-action-container">
                <button className="btn btn-premium btn-lg" disabled={isSubmitDisabled || submitting || merging} onClick={() => setShowConfirm(true)}>
                    {merging ? 'Merging PDFs...' : submitting ? 'Saving Registration...' : isRegistered ? 'Update Registration' : 'Save Registration'}
                </button>
            </div>

            {addDialog && createPortal(
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
                    <div style={{ background: '#fff', borderRadius: '14px', padding: '22px 24px', width: 'min(460px, 92vw)', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
                        <h3 style={{ margin: '0 0 14px', fontSize: '17px', color: '#0f172a' }}>Add Additional Entry</h3>
                        {addDialog.category !== 'Instrument' && (
                            <div style={{ marginBottom: '12px' }}>
                                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>Category *</label>
                                <select value={addDialog.category} onChange={e => setAddDialog(d => ({ ...d, category: e.target.value }))} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
                                    <option value="Document">Document</option>
                                    <option value="Gauge">Gauge Approval</option>
                                </select>
                            </div>
                        )}
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
                            {addDialog.category === 'Instrument' ? 'Name of Instrument / Equipment *' : 'Name of Document / Gauge Approval *'}
                        </label>
                        <input autoFocus value={addDialog.name} onChange={e => setAddDialog(d => ({ ...d, name: e.target.value, error: '' }))} style={{ width: '100%', padding: '9px', borderRadius: '8px', border: `1px solid ${addDialog.error ? '#dc2626' : '#cbd5e1'}`, boxSizing: 'border-box' }} />
                        {addDialog.error && <div style={{ color: '#dc2626', fontSize: '12px', marginTop: '4px' }}>{addDialog.error}</div>}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
                            <button className="btn btn-outline" onClick={() => setAddDialog(null)}>Cancel</button>
                            <button className="btn btn-primary" onClick={confirmAddEntry}>Add &amp; Fill Details</button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {showConfirm && createPortal(
                <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000 }}>
                    <div style={{ background: '#fff', borderRadius: '14px', padding: '22px 24px', width: 'min(480px, 92vw)', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
                        <h3 style={{ margin: '0 0 10px', fontSize: '17px', color: '#0f172a' }}>Upload supporting PDFs</h3>
                        {missingPdfItems.length > 0 ? (
                            <>
                                <p style={{ margin: '0 0 8px', fontSize: '14px', color: '#991b1b' }}>
                                    Please upload the supporting PDF document for every approval / document entry before final submission.
                                    {' '}{missingPdfItems.length} item(s) have no PDF:
                                </p>
                                <ul style={{ margin: '0 0 14px', paddingLeft: '18px', maxHeight: '140px', overflowY: 'auto', fontSize: '13px', color: '#475569' }}>
                                    {missingPdfItems.map(i => <li key={i.id}>{i.srNo}. {i.name}</li>)}
                                </ul>
                            </>
                        ) : (
                            <p style={{ margin: '0 0 14px', fontSize: '14px', color: '#475569' }}>
                                All supporting PDFs are uploaded and merged into one consolidated PDF ({fileName}). Submit the registration now?
                            </p>
                        )}
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button className="btn btn-outline" onClick={() => setShowConfirm(false)}>Upload now</button>
                            {missingPdfItems.length === 0 && (
                                <button className="btn btn-primary" onClick={() => { setShowConfirm(false); handleFinalSubmit(); }}>Confirm &amp; Submit</button>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {activeItem && createPortal(
                <div className="slp-calib">
                <div className="modal-backdrop">
                    <div className="modal-content-wrapper">
                        <div className="modal-header">
                            <div className="modal-header-title-container">
                                <span className={`modal-category-badge badge-${activeItem.category.toLowerCase()}`}>{activeItem.category}</span>
                                <h3 className="modal-title">Enter Details for: <span className="highlight-text">{activeItem.name}</span></h3>
                            </div>
                            <button className="close-button" onClick={() => setActiveItemId(null)}>×</button>
                        </div>
                        <div className="modal-body">
                            <div className="form-grid">
                                {!isDocument && (<>
                                <div className="form-group">
                                    <label className="form-label font-medium">Make Model *</label>
                                    <input type="text" name="makeModel" className={`form-control ${modalErrors.makeModel ? 'input-error' : ''}`} placeholder="Enter make/model" value={formFields.makeModel} onChange={handleInputChange} />
                                    {modalErrors.makeModel && <div className="field-error">{modalErrors.makeModel}</div>}
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">Capacity / Range *</label>
                                    <input type="text" name="capacity" className={`form-control ${modalErrors.capacity ? 'input-error' : ''}`} placeholder="e.g. 0-150mm, 2000KN" value={formFields.capacity} onChange={handleInputChange} />
                                    {modalErrors.capacity && <div className="field-error">{modalErrors.capacity}</div>}
                                </div>
                                </>)}
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Document No. *' : 'Serial No / Id no *'}</label>
                                    <input type="text" name="serialNumber" className={`form-control ${modalErrors.serialNumber ? 'input-error' : ''}`} placeholder={isDocument ? 'Enter document number' : 'Enter serial number / ID no'} value={formFields.serialNumber} onChange={handleInputChange} />
                                    {modalErrors.serialNumber && <div className="field-error">{modalErrors.serialNumber}</div>}
                                </div>
                                {!isDocument && (
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Approving Authority *' : 'Calibrated By Laboratory *'}</label>
                                    <input type="text" name="certifyingLabName" className={`form-control ${modalErrors.certifyingLabName ? 'input-error' : ''}`} placeholder={isDocument ? 'Enter approving authority' : 'Enter laboratory details'} value={formFields.certifyingLabName} onChange={handleInputChange} />
                                    {modalErrors.certifyingLabName && <div className="field-error">{modalErrors.certifyingLabName}</div>}
                                </div>
                                )}
                                {!isDocument && (
                                <div className="form-group">
                                    <label className="form-label font-medium">Calibration Certificate No *</label>
                                    <input type="text" name="calibrationCertificateNo" className={`form-control ${modalErrors.calibrationCertificateNo ? 'input-error' : ''}`} placeholder="Enter certificate number" value={formFields.calibrationCertificateNo} onChange={handleInputChange} />
                                    {modalErrors.calibrationCertificateNo && <div className="field-error">{modalErrors.calibrationCertificateNo}</div>}
                                </div>
                                )}
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Approval Issue Date *' : 'Calibration Date *'}</label>
                                    <input type="date" name="calibrationDate" className={`form-control ${modalErrors.calibrationDate ? 'input-error' : ''}`} value={formFields.calibrationDate} onChange={handleInputChange} />
                                    {modalErrors.calibrationDate && <div className="field-error">{modalErrors.calibrationDate}</div>}
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Approval Validity Till Date *' : 'Calibration Due Date *'}</label>
                                    <input type="date" name="calibrationDueDate" className={`form-control ${modalErrors.calibrationDueDate ? 'input-error' : ''}`} value={formFields.calibrationDueDate} onChange={handleInputChange} />
                                    {modalErrors.calibrationDueDate && <div className="field-error">{modalErrors.calibrationDueDate}</div>}
                                </div>
                                {isDocument && (
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Approving Authority *' : 'Calibrated By Laboratory *'}</label>
                                    <input type="text" name="certifyingLabName" className={`form-control ${modalErrors.certifyingLabName ? 'input-error' : ''}`} placeholder={isDocument ? 'Enter approving authority' : 'Enter laboratory details'} value={formFields.certifyingLabName} onChange={handleInputChange} />
                                    {modalErrors.certifyingLabName && <div className="field-error">{modalErrors.certifyingLabName}</div>}
                                </div>
                                )}
                                {!isDocument && (<>
                                <div className="form-group full-width">
                                    <label className="form-label font-medium">Master Equipment: Description, Lab ID No. , Calibration Certificate No, Validity UP to *</label>
                                    <input type="text" name="masterEquipNoCertValidity" className={`form-control ${modalErrors.masterEquipNoCertValidity ? 'input-error' : ''}`} placeholder="Enter master equipment details (e.g. Cert No, Validity)" value={formFields.masterEquipNoCertValidity} onChange={handleInputChange} />
                                    {modalErrors.masterEquipNoCertValidity && <div className="field-error">{modalErrors.masterEquipNoCertValidity}</div>}
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">Master Equipment: NABL Accreditation Details *</label>
                                    <input type="text" name="masterEquipNablDetails" className={`form-control ${modalErrors.masterEquipNablDetails ? 'input-error' : ''}`} placeholder="Enter accreditation details" value={formFields.masterEquipNablDetails} onChange={handleInputChange} />
                                    {modalErrors.masterEquipNablDetails && <div className="field-error">{modalErrors.masterEquipNablDetails}</div>}
                                </div>
                                </>)}
                                <div className="form-group full-width">
                                    <label className="form-label font-medium">Upload PDF * <span style={{ fontWeight: 400, color: '#94a3b8' }}>(PDF only, max 2 MB)</span></label>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                                        <label className="slp-chip-btn" style={{ cursor: 'pointer' }}>
                                            {formFields.itemCertificateFile ? 'Replace PDF' : 'Choose PDF'}
                                            <input type="file" accept="application/pdf,.pdf" onChange={handleItemPdf} style={{ display: 'none' }} />
                                        </label>
                                        {formFields.itemCertificateFile && (
                                            <>
                                                <span style={{ fontSize: '13px', color: '#166534' }}>📎 {formFields.itemCertificateName || 'PDF attached'}</span>
                                                <a href={formFields.itemCertificateFile} target="_blank" rel="noreferrer" download={formFields.itemCertificateName || 'document.pdf'} style={{ fontSize: '13px' }}>View</a>
                                            </>
                                        )}
                                    </div>
                                    {modalErrors.itemCertificateFile && <div className="field-error">{modalErrors.itemCertificateFile}</div>}
                                </div>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-outline" onClick={() => setActiveItemId(null)}>Cancel</button>
                            <button className="btn btn-primary" onClick={handleSaveModal}>Save Details</button>
                        </div>
                    </div>
                </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default SleeperCalibrationRegistration;
