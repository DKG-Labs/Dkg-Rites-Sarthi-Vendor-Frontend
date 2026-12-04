import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { BASE_URL, getAuthHeaders } from '../../../services/api';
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

const REQUIRED_ITEMS = ITEM_LIST.map(([category, name], i) => ({
    id: `sleeperCalib${i + 1}`,
    srNo: i + 1,
    category,
    name,
    defaultUsedFor: FINAL,
}));

const EMPTY_FORM = {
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

            const restored = {};
            REQUIRED_ITEMS.forEach(item => {
                const d = byName[item.name];
                if (!d) return;
                restored[item.id] = {
                    id: item.id,
                    category: item.category,
                    instrumentName: item.name,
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
        const item = REQUIRED_ITEMS.find(i => i.id === activeItemId);
        const yearOk = (d) => { const y = new Date(d).getFullYear(); return !isNaN(y) && y >= 2000 && y <= 2099; };

        if (!formFields.serialNumber.trim()) errors.serialNumber = item.category === 'Document' ? 'Document number is required.' : 'Serial number is required.';
        if (item.category !== 'Document' && !formFields.makeModel.trim()) errors.makeModel = 'Make Model is required.';
        if (!formFields.calibrationCertificateNo.trim()) errors.calibrationCertificateNo = 'Certificate number is required.';
        if (!formFields.calibrationDate) errors.calibrationDate = 'Date is required.';
        else if (!yearOk(formFields.calibrationDate)) errors.calibrationDate = 'Year must be between 2000 and 2099.';
        if (!formFields.calibrationDueDate) errors.calibrationDueDate = 'Due date is required.';
        else if (!yearOk(formFields.calibrationDueDate)) errors.calibrationDueDate = 'Year must be between 2000 and 2099.';
        if (!errors.calibrationDate && !errors.calibrationDueDate &&
            new Date(formFields.calibrationDate) > new Date(formFields.calibrationDueDate)) {
            errors.calibrationDueDate = 'Due date must be after calibration date.';
        }
        if (!formFields.certifyingLabName.trim()) errors.certifyingLabName = item.category === 'Document' ? 'Approving authority is required.' : 'Certifying lab name is required.';

        if (Object.keys(errors).length) { setModalErrors(errors); return; }

        setItemsData(prev => ({
            ...prev,
            [activeItemId]: { ...formFields, usedFor: FINAL, id: activeItemId, category: item.category, instrumentName: item.name, calibrationStatus: 'Valid' },
        }));
        setActiveItemId(null);
        showNotification(`Details for ${item.name} saved. Click "Save Registration" to submit.`, 'success');
    };

    const completedCount = Object.keys(itemsData).length;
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
                    items: REQUIRED_ITEMS.map(i => itemsData[i.id]),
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

    const activeItem = REQUIRED_ITEMS.find(i => i.id === activeItemId);
    const isDocument = activeItem?.category === 'Document';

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

            <div className="initial-calib-progress-section">
                <div className="initial-calib-progress-bar-container">
                    <div className="initial-calib-progress-bar" style={{ width: `${(completedCount / REQUIRED_ITEMS.length) * 100}%` }} />
                </div>
                <div className="initial-calib-progress-text">
                    {loading ? 'Loading…' : `${completedCount} / ${REQUIRED_ITEMS.length} Completed`}
                </div>
            </div>

            <div className="initial-calib-table-wrapper">
                <table className="initial-calib-table">
                    <thead>
                        <tr>
                            <th rowSpan={2} style={{ width: '50px', verticalAlign: 'middle' }}>SR No</th>
                            <th rowSpan={2} style={{ width: '100px', verticalAlign: 'middle' }}>Category</th>
                            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Name of Document / Instrument / Gauge / Equipment</th>
                            <th style={{ textAlign: 'center', verticalAlign: 'middle' }}>Used for</th>
                            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Make Model</th>
                            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Capacity / Range</th>
                            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>Serial No / Id no</th>
                            <th colSpan={4} style={{ textAlign: 'center' }}>Laboratory details</th>
                            <th colSpan={2} style={{ textAlign: 'center' }}>Master Equipment Details</th>
                        </tr>
                        <tr>
                            <th style={{ width: '70px', textAlign: 'center' }}>final Insp</th>
                            <th>Calibrated By Laboratory</th>
                            <th>Calibration Certificate No</th>
                            <th>Calibration Date</th>
                            <th>Calibration Due Date</th>
                            <th>Description, Lab ID No. , Calibration Certificate No, Validity UP to</th>
                            <th>NABL Accreditation Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        {REQUIRED_ITEMS.map((item) => {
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
                                    <td className="item-name font-semibold">{item.name}</td>
                                    <td className="text-center font-semibold text-checkmark">✓</td>
                                    <td>{data.makeModel || '-'}</td>
                                    <td>{data.capacity || '-'}</td>
                                    <td>{data.serialNumber || '-'}</td>
                                    <td>{data.certifyingLabName || '-'}</td>
                                    <td>{data.calibrationCertificateNo || '-'}</td>
                                    <td>{formatDateToDDMMYYYY(data.calibrationDate)}</td>
                                    <td>{formatDateToDDMMYYYY(data.calibrationDueDate)}</td>
                                    <td>{data.masterEquipNoCertValidity || '-'}</td>
                                    <td>{data.masterEquipNablDetails || '-'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="submit-action-container">
                <button className="btn btn-premium btn-lg" disabled={isSubmitDisabled || submitting} onClick={handleFinalSubmit}>
                    {submitting ? 'Saving Registration...' : isRegistered ? 'Update Registration' : 'Save Registration'}
                </button>
            </div>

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
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Make Model' : 'Make Model *'}</label>
                                    <input type="text" name="makeModel" className={`form-control ${modalErrors.makeModel ? 'input-error' : ''}`} placeholder="Enter make/model" value={formFields.makeModel} onChange={handleInputChange} />
                                    {modalErrors.makeModel && <div className="field-error">{modalErrors.makeModel}</div>}
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">Capacity / Range</label>
                                    <input type="text" name="capacity" className="form-control" placeholder="e.g. 0-150mm, 2000KN" value={formFields.capacity} onChange={handleInputChange} />
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Document Number *' : 'Serial No / Id no *'}</label>
                                    <input type="text" name="serialNumber" className={`form-control ${modalErrors.serialNumber ? 'input-error' : ''}`} placeholder={isDocument ? 'Enter document number' : 'Enter serial number / ID no'} value={formFields.serialNumber} onChange={handleInputChange} />
                                    {modalErrors.serialNumber && <div className="field-error">{modalErrors.serialNumber}</div>}
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Approval Certificate No *' : 'Calibration Certificate No *'}</label>
                                    <input type="text" name="calibrationCertificateNo" className={`form-control ${modalErrors.calibrationCertificateNo ? 'input-error' : ''}`} placeholder="Enter certificate number" value={formFields.calibrationCertificateNo} onChange={handleInputChange} />
                                    {modalErrors.calibrationCertificateNo && <div className="field-error">{modalErrors.calibrationCertificateNo}</div>}
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Issue Date *' : 'Calibration Date *'}</label>
                                    <input type="date" name="calibrationDate" className={`form-control ${modalErrors.calibrationDate ? 'input-error' : ''}`} value={formFields.calibrationDate} onChange={handleInputChange} />
                                    {modalErrors.calibrationDate && <div className="field-error">{modalErrors.calibrationDate}</div>}
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Valid Till Date *' : 'Calibration Due Date *'}</label>
                                    <input type="date" name="calibrationDueDate" className={`form-control ${modalErrors.calibrationDueDate ? 'input-error' : ''}`} value={formFields.calibrationDueDate} onChange={handleInputChange} />
                                    {modalErrors.calibrationDueDate && <div className="field-error">{modalErrors.calibrationDueDate}</div>}
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">{isDocument ? 'Approving Authority *' : 'Calibrated By Laboratory *'}</label>
                                    <input type="text" name="certifyingLabName" className={`form-control ${modalErrors.certifyingLabName ? 'input-error' : ''}`} placeholder={isDocument ? 'Enter approving authority' : 'Enter laboratory details'} value={formFields.certifyingLabName} onChange={handleInputChange} />
                                    {modalErrors.certifyingLabName && <div className="field-error">{modalErrors.certifyingLabName}</div>}
                                </div>
                                <div className="form-group">
                                    <label className="form-label font-medium">Master Equipment: NABL Accreditation Details</label>
                                    <input type="text" name="masterEquipNablDetails" className="form-control" placeholder="Enter accreditation details" value={formFields.masterEquipNablDetails} onChange={handleInputChange} />
                                </div>
                                <div className="form-group full-width">
                                    <label className="form-label font-medium">Master Equipment: Description, Lab ID No. , Calibration Certificate No, Validity UP to</label>
                                    <input type="text" name="masterEquipNoCertValidity" className="form-control" placeholder="Enter master equipment details (e.g. Cert No, Validity)" value={formFields.masterEquipNoCertValidity} onChange={handleInputChange} />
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
