import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import calibrationService from '../../../services/calibrationService';
import ProgressButton from '../../../components/common/ProgressButton';
import { REQUIRED_ITEMS, USED_FOR, isApprovalCat, getValidityStatus } from './calibrationItems';
import './RailPadCalibrationRegistration.css';
import SelectMenu from '../../../components/common/SelectMenu';

/**
 * Rail Pad plant – Mandatory Calibration Setup (Documents / Instruments / Gauge), same flow and storage as
 * Sleeper: one combined certificate file + details per item, saved per plant (vendorCode = plantId).
 */
const VALIDITY_COLORS = {
    Valid: { bg: '#dcfce7', fg: '#166534' },
    'Due Soon': { bg: '#ffedd5', fg: '#9a3412' },
    Expired: { bg: '#fee2e2', fg: '#991b1b' }
};
const MAX_FILE = 10 * 1024 * 1024; // combined certificate
const MAX_ITEM_PDF = 2 * 1024 * 1024; // per-item PDF (optional)

const EMPTY_FORM = {
    itemCertificatePath: '', itemCertificateName: '', makeModel: '', serialNumber: '', capacity: '',
    calibrationCertificateNo: '', calibrationDate: '', calibrationDueDate: '', certifyingLabName: '',
    masterEquipNoCertValidity: '', masterEquipNablDetails: '', notificationDays: 30
};

const fmtDate = (d) => {
    const p = String(d || '').split('-');
    return p.length === 3 && p[0].length === 4 ? `${p[2]}-${p[1]}-${p[0]}` : (d || '-');
};

/** API item (rail_calibration_item) → form fields of the row. */
const fromApi = (d, item) => ({
    ...EMPTY_FORM,
    itemCertificatePath: d.itemCertificateFilePath || '',
    itemCertificateName: d.itemCertificateFileName || (d.itemCertificateFilePath ? 'Saved PDF' : ''),
    makeModel: d.makeModel || '',
    serialNumber: d.serialNumber || '',
    capacity: d.capacityRange || '',
    calibrationCertificateNo: d.calibrationCertificateNo || '',
    calibrationDate: d.calibrationDate || '',
    calibrationDueDate: d.calibrationDueDate || '',
    certifyingLabName: d.certifyingLabName || '',
    masterEquipNoCertValidity: d.masterEquipDetails || '',
    masterEquipNablDetails: d.masterEquipNablDetails || '',
    notificationDays: d.notificationDays ?? 30,
    id: item.id, category: item.category, instrumentName: item.name, usedFor: USED_FOR
});

/** Form fields of a row → API item. Every Rail Pad item is used for Process and Final inspection. */
const toApi = (f, item) => ({
    category: item.category,
    itemName: item.name,
    additionalItem: Boolean(item.extra),
    usedForProcess: true,
    usedForFinal: true,
    makeModel: f.makeModel,
    capacityRange: f.capacity,
    serialNumber: f.serialNumber,
    certifyingLabName: f.certifyingLabName,
    calibrationCertificateNo: f.calibrationCertificateNo,
    calibrationDate: f.calibrationDate || null,
    calibrationDueDate: f.calibrationDueDate || null,
    masterEquipDetails: f.masterEquipNoCertValidity,
    masterEquipNablDetails: f.masterEquipNablDetails,
    notificationDays: Number(f.notificationDays) || 30,
    itemCertificateFilePath: f.itemCertificatePath || null,
    itemCertificateFileName: f.itemCertificatePath ? f.itemCertificateName : null
});

const ValidityBadge = ({ due }) => {
    const st = getValidityStatus(due);
    if (!st) return '-';
    const c = VALIDITY_COLORS[st];
    return <span className="rpc-badge" style={{ background: c.bg, color: c.fg }}>{st}</span>;
};

const RailPadCalibrationRegistration = ({ plantId, onSaved }) => {
    const [itemsData, setItemsData] = useState({});
    const [extraItems, setExtraItems] = useState([]);
    const [fileName, setFileName] = useState('');
    const [filePath, setFilePath] = useState(''); // blob name of the combined certificates
    const [uploading, setUploading] = useState(''); // '' | 'combined' | 'item'
    const [activeId, setActiveId] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [errors, setErrors] = useState({});
    const [addDialog, setAddDialog] = useState(null); // { category, name, error }
    const [removeItem, setRemoveItem] = useState(null);
    const [toast, setToast] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [shake, setShake] = useState(0); // bumps to replay the Error Shake on a failed "Save Details"
    const [isRegistered, setIsRegistered] = useState(false);

    const allItems = useMemo(() => [...REQUIRED_ITEMS, ...extraItems].map((it, i) => ({ ...it, srNo: i + 1 })), [extraItems]);
    const notify = (message, type = 'error') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    };

    const loadSaved = useCallback(async () => {
        if (!plantId) return;
        setLoading(true);
        setLoadError('');
        try {
            const register = await calibrationService.getByPlant(plantId);
            const byName = Object.fromEntries((register?.items || []).map(d => [d.itemName, d]));
            const fixed = new Set(REQUIRED_ITEMS.map(i => i.name));
            const extras = (register?.items || []).filter(d => !fixed.has(d.itemName))
                .map((d, i) => ({ id: `railpadExtra${i + 1}`, category: d.category || 'Instrument', name: d.itemName, extra: true }));
            const restored = {};
            [...REQUIRED_ITEMS, ...extras].forEach(item => {
                const d = byName[item.name];
                if (d) restored[item.id] = fromApi(d, item);
            });
            setExtraItems(extras);
            setItemsData(restored);
            setIsRegistered(Boolean(register));
            if (register?.certificateFilePath) {
                setFilePath(register.certificateFilePath);
                setFileName(register.certificateFileName || 'Previously uploaded certificate');
            }
        } catch (err) {
            setLoadError(err.message || 'Failed to load calibration records.');
        } finally {
            setLoading(false);
        }
    }, [plantId]);

    useEffect(() => { loadSaved(); }, [loadSaved]);

    /** Checks the file, uploads it to Azure Blob (backend) and hands back { path, fileName }. */
    const uploadFile = async (file, kind, onDone) => {
        if (!file) return;
        const allowZip = kind === 'combined';
        const maxBytes = allowZip ? MAX_FILE : MAX_ITEM_PDF;
        const okType = allowZip ? /\.(pdf|zip)$/i.test(file.name) : /\.pdf$/i.test(file.name);
        if (!okType) return notify(allowZip ? 'Only PDF or ZIP files are allowed.' : 'Only PDF files are allowed.');
        if (file.size > maxBytes) return notify(`File must be ${maxBytes / (1024 * 1024)} MB or smaller.`);
        setUploading(kind);
        try {
            onDone(await calibrationService.uploadFile(plantId, file, kind));
        } catch (err) {
            notify(err.message || 'Upload failed.');
        } finally {
            setUploading('');
        }
    };

    const onCombinedFile = (e) => {
        uploadFile(e.target.files?.[0], 'combined', ({ path, fileName: name }) => {
            setFilePath(path); setFileName(name);
            notify('Certificate file uploaded. It will be linked when you save the registration.', 'success');
        });
        e.target.value = '';
    };

    /** Opens a saved / uploaded file of this plant in a new tab. */
    const openFile = async (path) => {
        try {
            const url = URL.createObjectURL(await calibrationService.getFile(plantId, path));
            window.open(url, '_blank', 'noopener');
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (err) {
            notify(err.message || 'Could not open the file. Save the registration first.');
        }
    };

    const openItem = (item) => {
        setActiveId(item.id);
        setForm({ ...EMPTY_FORM, ...(itemsData[item.id] || {}) });
        setErrors({});
        setShake(0);
    };
    const activeItem = allItems.find(i => i.id === activeId);
    const isDoc = isApprovalCat(activeItem?.category);
    const onField = (e) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
        if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
    };

    const saveItem = () => {
        const err = {};
        const req = (k, msg) => { if (!String(form[k] || '').trim()) err[k] = msg; };
        const yearOk = (d) => { const y = new Date(d).getFullYear(); return y >= 2000 && y <= 2099; };
        req('serialNumber', isDoc ? 'Document number is required.' : 'Serial number is required.');
        req('certifyingLabName', isDoc ? 'Approving authority is required.' : 'Calibrating laboratory is required.');
        if (!isDoc) {
            req('makeModel', 'Make Model is required.');
            req('capacity', 'Capacity / Range is required.');
            req('calibrationCertificateNo', 'Certificate number is required.');
            req('masterEquipNoCertValidity', 'Master equipment details are required.');
            req('masterEquipNablDetails', 'NABL accreditation details are required.');
        }
        if (!form.calibrationDate) err.calibrationDate = 'Date is required.';
        else if (!yearOk(form.calibrationDate)) err.calibrationDate = 'Year must be between 2000 and 2099.';
        else if (new Date(form.calibrationDate) > new Date()) err.calibrationDate = 'Date cannot be in the future.';
        if (!form.calibrationDueDate) err.calibrationDueDate = 'Due date is required.';
        else if (!yearOk(form.calibrationDueDate)) err.calibrationDueDate = 'Year must be between 2000 and 2099.';
        if (!err.calibrationDate && !err.calibrationDueDate && new Date(form.calibrationDate) > new Date(form.calibrationDueDate)) {
            err.calibrationDueDate = isDoc ? 'Validity date must be after issue date.' : 'Due date must be after calibration date.';
        }
        if (Object.keys(err).length) { setErrors(err); setShake(n => n + 1); return; }

        setItemsData(prev => ({
            ...prev,
            [activeId]: {
                ...form,
                ...(isDoc ? { makeModel: '', capacity: '', masterEquipNoCertValidity: '', masterEquipNablDetails: '', calibrationCertificateNo: form.serialNumber } : {}),
                id: activeId, category: activeItem.category, instrumentName: activeItem.name, usedFor: USED_FOR, calibrationStatus: 'Valid'
            }
        }));
        setActiveId(null);
        notify(`Details for ${activeItem.name} saved. Click "Save Registration" to submit.`, 'success');
    };

    const completed = REQUIRED_ITEMS.filter(i => itemsData[i.id]).length;
    const canSubmit = completed === REQUIRED_ITEMS.length && !!filePath && !uploading;

    /** Used by the ProgressButton: false = nothing was sent; a thrown error ends the progress without the tick. */
    const submit = async () => {
        if (!filePath) { notify('Please upload the combined calibration certificates file.'); return false; }
        if (completed < REQUIRED_ITEMS.length) { notify(`Please fill in details for all ${REQUIRED_ITEMS.length} items.`); return false; }
        try {
            await calibrationService.saveRegistration({
                plantId,
                certificateFilePath: filePath,
                certificateFileName: fileName,
                items: allItems.filter(i => itemsData[i.id]).map(i => toApi(itemsData[i.id], i))
            });
        } catch (err) {
            notify(err.message || 'Registration failed.');
            throw err;
        }
        notify('Calibration registration saved successfully.', 'success');
        loadSaved();
        onSaved?.();
        return true;
    };

    const confirmAdd = () => {
        const name = addDialog.name.trim();
        if (!name) return setAddDialog(d => ({ ...d, error: 'Name is required.' }));
        if (allItems.some(i => i.name.trim().toLowerCase() === name.toLowerCase())) {
            return setAddDialog(d => ({ ...d, error: 'An entry with this name already exists.' }));
        }
        const item = { id: `railpadExtra_${name.toLowerCase()}`, category: addDialog.category, name, extra: true };
        setExtraItems(prev => [...prev, item]);
        setAddDialog(null);
        openItem(item);
    };
    const confirmRemove = () => {
        setExtraItems(prev => prev.filter(i => i.id !== removeItem.id));
        setItemsData(prev => { const next = { ...prev }; delete next[removeItem.id]; return next; });
        setRemoveItem(null);
    };

    if (!plantId) return <div className="rpc-empty">Plant not selected. Please select a plant to set up calibration.</div>;

    // Skeleton Handoff: placeholder rows with the table's own columns, cross-faded into the data
    const skeletonRows = (count, cols) => Array.from({ length: count }, (_, r) => (
        <tr key={`sk-${r}`} className="rpc-skel" aria-hidden="true">
            {Array.from({ length: cols }, (__, c) => <td key={c}><span /></td>)}
        </tr>
    ));
    // Rows open the details form by click, Enter or Space (keyboard reachable)
    const rowProps = (item) => ({
        className: 'rpc-row', tabIndex: 0, title: 'Click to enter details',
        onClick: () => openItem(item),
        onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openItem(item); } }
    });

    const nameCell = (item) => (
        <td className="rpc-name">
            {item.name}
            {item.extra && (
                <>
                    <span className="rpc-extra-tag">Additional</span>
                    <button type="button" className="rpc-icon-btn" title="Remove additional entry"
                        onClick={(e) => { e.stopPropagation(); setRemoveItem(item); }}>🗑</button>
                </>
            )}
        </td>
    );
    const catCell = (item, done) => (
        <td className="rpc-cat-cell"><span className={`rpc-dot ${done ? 'is-done' : `is-${item.category.toLowerCase()}`}`} />{item.category}</td>
    );
    const approvals = allItems.filter(i => isApprovalCat(i.category));
    const instruments = allItems.filter(i => !isApprovalCat(i.category));

    return (
        <div className="rpc">
            {toast && <div className={`rpc-toast is-${toast.type}`}>{toast.type === 'success' ? '✓' : '⚠'} {toast.message}</div>}

            <div className="rpc-head">
                <div className="rpc-head-text">
                    <h2>Mandatory Calibration Setup</h2>
                    <p>
                        Plant <strong>{plantId}</strong> · register all {REQUIRED_ITEMS.length} documents, instruments and gauges, then click a row to fill its details.
                    </p>
                </div>
                <div className="rpc-progress" aria-label="Registration progress">
                    <span>{loading ? 'Loading…' : `${completed} / ${REQUIRED_ITEMS.length} completed`}</span>
                    <div className="rpc-progress-bar"><div style={{ width: `${(completed / REQUIRED_ITEMS.length) * 100}%` }} /></div>
                </div>
            </div>

            <input type="file" id="rpcCombinedFile" accept=".pdf,.zip" onChange={onCombinedFile} hidden />
            {uploading === 'combined' ? (
                <div className="rpc-dropzone is-busy">
                    <span className="rpc-spinner" aria-hidden="true" />
                    <div className="rpc-drop-text"><strong>Uploading certificates…</strong><span>Please wait</span></div>
                </div>
            ) : !filePath ? (
                <label htmlFor="rpcCombinedFile" className="rpc-dropzone">
                    <span className="rpc-drop-icon" aria-hidden="true">⇪</span>
                    <div className="rpc-drop-text">
                        <strong>Upload combined calibration certificates</strong>
                        <span>One PDF or ZIP with the certificates for all {REQUIRED_ITEMS.length} items · max 10 MB</span>
                    </div>
                    <span className="rpc-btn is-primary rpc-drop-btn">Choose file</span>
                </label>
            ) : (
                <div className="rpc-filecard">
                    <span className="rpc-file-icon">{/\.zip$/i.test(filePath) ? 'ZIP' : 'PDF'}</span>
                    <div className="rpc-file-info">
                        <div className="rpc-file-name" title={fileName}>{fileName}</div>
                        <div className="rpc-file-meta">✓ Uploaded · {isRegistered ? 'Saved with registration' : 'Linked when you save the registration'}</div>
                    </div>
                    <div className="rpc-file-actions">
                        {isRegistered && <button type="button" className="rpc-chip" onClick={() => openFile(filePath)}>View</button>}
                        <label htmlFor="rpcCombinedFile" className="rpc-chip">Replace</label>
                        <button type="button" className="rpc-chip is-danger" onClick={() => { setFilePath(''); setFileName(''); }}>Remove</button>
                    </div>
                </div>
            )}

            <div className="rpc-kpis">
                {[['Document', 'Documents'], ['Instrument', 'Instruments'], ['Gauge', 'Gauge']].map(([cat, label]) => {
                    const items = allItems.filter(i => i.category === cat);
                    const c = { Valid: 0, 'Due Soon': 0, Expired: 0, '': 0 };
                    items.forEach(i => { c[getValidityStatus(itemsData[i.id]?.calibrationDueDate)] += 1; });
                    return (
                        <div key={cat} className="rpc-kpi">
                            <div className="rpc-kpi-title">{label} <span>({items.length})</span></div>
                            <div className="rpc-kpi-row">
                                <span className="is-valid" title="Valid">Valid {c.Valid}</span>
                                <span className="is-due" title="Due within 30 days">Due {c['Due Soon']}</span>
                                <span className="is-expired" title="Expired">Expired {c.Expired}</span>
                                <span className="is-none" title="Not registered yet">Pending {c['']}</span>
                            </div>
                        </div>
                    );
                })}
            </div>

            {loadError && (
                <div className="rpc-error" role="alert">
                    <span>{loadError}</span>
                    <button type="button" className="rpc-chip" onClick={loadSaved}>Retry</button>
                </div>
            )}

            <div className="rpc-section-head">
                <h3>Document &amp; Gauge Approval</h3>
                <button type="button" className="rpc-add-btn" onClick={() => setAddDialog({ category: 'Document', name: '', error: '' })}>+ Add Additional Entry</button>
            </div>
            <div className="rpc-table-wrap">
                <table className="rpc-table">
                    <thead>
                        <tr>
                            <th>SR No</th><th>Category</th><th>Name of Document / Gauge</th><th>Document No.</th>
                            <th>Issue Date</th><th>Validity Till Date</th><th>Approving Authority</th><th>Validity Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? skeletonRows(approvals.length, 8) : approvals.map(item => {
                            const d = itemsData[item.id] || {};
                            return (
                                <tr key={item.id} {...rowProps(item)}>
                                    <td className="rpc-c">{item.srNo}</td>
                                    {catCell(item, !!d.serialNumber)}
                                    {nameCell(item)}
                                    <td>{d.serialNumber || '-'}</td>
                                    <td>{fmtDate(d.calibrationDate)}</td>
                                    <td>{fmtDate(d.calibrationDueDate)}</td>
                                    <td>{d.certifyingLabName || '-'}</td>
                                    <td><ValidityBadge due={d.calibrationDueDate} /></td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="rpc-section-head">
                <h3>Instrument Data</h3>
                <button type="button" className="rpc-add-btn" onClick={() => setAddDialog({ category: 'Instrument', name: '', error: '' })}>+ Add Additional Entry</button>
            </div>
            <div className="rpc-table-wrap">
                <table className="rpc-table">
                    <thead>
                        <tr>
                            <th rowSpan={2}>SR No</th><th rowSpan={2}>Category</th><th rowSpan={2}>Name of Instrument / Equipment</th>
                            <th colSpan={2}>Used for</th>
                            <th rowSpan={2}>Make Model</th><th rowSpan={2}>Capacity / Range</th><th rowSpan={2}>Serial No / Id no</th>
                            <th colSpan={5}>Laboratory details</th><th colSpan={2}>Master Equipment Details</th>
                        </tr>
                        <tr>
                            <th>Process Insp</th><th>Final Insp</th>
                            <th>Calibrated By Laboratory</th><th>Calibration Certificate No</th><th>Calibration Date</th>
                            <th>Calibration Due Date</th><th>Validity Status</th>
                            <th>Description, Lab ID No., Calibration Certificate No, Validity Up to</th><th>NABL Accreditation Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? skeletonRows(8, 15) : instruments.map(item => {
                            const d = itemsData[item.id] || {};
                            return (
                                <tr key={item.id} {...rowProps(item)}>
                                    <td className="rpc-c">{item.srNo}</td>
                                    {catCell(item, !!d.serialNumber)}
                                    {nameCell(item)}
                                    <td className="rpc-c rpc-tick">✓</td>
                                    <td className="rpc-c rpc-tick">✓</td>
                                    <td>{d.makeModel || '-'}</td>
                                    <td>{d.capacity || '-'}</td>
                                    <td>{d.serialNumber || '-'}</td>
                                    <td>{d.certifyingLabName || '-'}</td>
                                    <td>{d.calibrationCertificateNo || '-'}</td>
                                    <td>{fmtDate(d.calibrationDate)}</td>
                                    <td>{fmtDate(d.calibrationDueDate)}</td>
                                    <td><ValidityBadge due={d.calibrationDueDate} /></td>
                                    <td>{d.masterEquipNoCertValidity || '-'}</td>
                                    <td>{d.masterEquipNablDetails || '-'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            <div className="rpc-submit">
                <ProgressButton className="rpc-btn is-primary is-lg" disabled={!canSubmit || loading} onClick={submit}
                    busyLabel="Saving registration…" doneLabel="Saved">
                    {isRegistered ? 'Update Registration' : 'Save Registration'}
                </ProgressButton>
            </div>

            {addDialog && createPortal(
                <div className="rpc rpc-backdrop">
                    <div className="rpc-dialog is-small">
                        <h3>Add Additional Entry</h3>
                        {addDialog.category !== 'Instrument' && (
                            <label className="rpc-field">
                                <span>Category *</span>
                                <SelectMenu value={addDialog.category} onChange={e => setAddDialog(d => ({ ...d, category: e.target.value }))}>
                                    <option value="Document">Document</option>
                                    <option value="Gauge">Gauge</option>
                                </SelectMenu>
                            </label>
                        )}
                        <label className="rpc-field">
                            <span>{addDialog.category === 'Instrument' ? 'Name of Instrument / Equipment *' : 'Name of Document / Gauge *'}</span>
                            <input autoFocus value={addDialog.name} className={addDialog.error ? 'is-error' : ''}
                                onChange={e => setAddDialog(d => ({ ...d, name: e.target.value, error: '' }))} />
                            {addDialog.error && <em>{addDialog.error}</em>}
                        </label>
                        <div className="rpc-dialog-foot">
                            <button type="button" className="rpc-btn" onClick={() => setAddDialog(null)}>Cancel</button>
                            <button type="button" className="rpc-btn is-primary" onClick={confirmAdd}>Add &amp; Fill Details</button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {removeItem && createPortal(
                <div className="rpc rpc-backdrop">
                    <div className="rpc-dialog is-small">
                        <h3>Remove additional entry?</h3>
                        <p>"{removeItem.name}" and its details will be removed when you save the registration.</p>
                        <div className="rpc-dialog-foot">
                            <button type="button" className="rpc-btn" onClick={() => setRemoveItem(null)}>Cancel</button>
                            <button type="button" className="rpc-btn is-danger" onClick={confirmRemove}>Remove</button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {activeItem && createPortal(
                <div className="rpc rpc-backdrop">
                    <div key={`dlg-${shake}`} className={`rpc-dialog ${shake ? 'is-shake' : ''}`} role="dialog" aria-modal="true">
                        <div className="rpc-dialog-head">
                            <div className="rpc-dialog-title">
                                <h3>Enter details</h3>
                                <div className="rpc-dialog-sub">
                                    <span className={`rpc-cat-badge is-${activeItem.category.toLowerCase()}`}>{activeItem.category}</span>
                                    <span className="rpc-dialog-item" title={activeItem.name}>{activeItem.name}</span>
                                </div>
                            </div>
                            <button type="button" className="rpc-close" onClick={() => setActiveId(null)} aria-label="Close">×</button>
                        </div>
                        <div className="rpc-dialog-body">
                            {isDoc ? (
                                <fieldset className="rpc-group">
                                    <legend>Approval</legend>
                                    <div className="rpc-grid">
                                        {field('serialNumber', 'Document no.', 'Enter document number')}
                                        {field('certifyingLabName', 'Approving authority', 'e.g. RDSO')}
                                        {field('calibrationDate', 'Issue date', '', 'date')}
                                        {dueDateField('Valid till')}
                                    </div>
                                </fieldset>
                            ) : (
                                <>
                                    <fieldset className="rpc-group">
                                        <legend>Equipment</legend>
                                        <div className="rpc-grid is-3">
                                            {field('makeModel', 'Make / model', 'Enter make / model')}
                                            {field('capacity', 'Capacity / range', 'e.g. 0–150 mm, 50 T')}
                                            {field('serialNumber', 'Serial / ID no.', 'Enter serial / ID no.')}
                                        </div>
                                    </fieldset>
                                    <fieldset className="rpc-group">
                                        <legend>Calibration</legend>
                                        <div className="rpc-grid">
                                            {field('certifyingLabName', 'Calibrated by laboratory', 'Enter laboratory name')}
                                            {field('calibrationCertificateNo', 'Certificate no.', 'Enter certificate number')}
                                            {field('calibrationDate', 'Calibration date', '', 'date')}
                                            {dueDateField('Due date')}
                                        </div>
                                    </fieldset>
                                    <fieldset className="rpc-group">
                                        <legend>Master equipment</legend>
                                        <div className="rpc-grid">
                                            {field('masterEquipNoCertValidity', 'Description, lab ID, certificate no., valid up to', 'e.g. Lab ID, cert no., valid up to')}
                                            {field('masterEquipNablDetails', 'NABL accreditation details', 'Enter accreditation details')}
                                        </div>
                                    </fieldset>
                                </>
                            )}
                            <div className="rpc-grid">
                                <div className="rpc-field is-full">
                                    <span>Item PDF <i>(optional, PDF only, max 2 MB)</i></span>
                                    <div className="rpc-inline">
                                        <label className="rpc-chip">
                                            {uploading === 'item' && <span className="rpc-spinner" aria-hidden="true" />}
                                            {uploading === 'item' ? 'Uploading…' : form.itemCertificatePath ? 'Replace PDF' : 'Choose PDF'}
                                            <input type="file" accept="application/pdf,.pdf" hidden disabled={uploading === 'item'} onChange={(e) => {
                                                uploadFile(e.target.files?.[0], 'item', ({ path, fileName: name }) =>
                                                    setForm(prev => ({ ...prev, itemCertificatePath: path, itemCertificateName: name })));
                                                e.target.value = '';
                                            }} />
                                        </label>
                                        {form.itemCertificatePath && (
                                            <>
                                                <span>📎 {form.itemCertificateName || 'PDF uploaded'}</span>
                                                {isRegistered && (
                                                    <button type="button" className="rpc-chip" onClick={() => openFile(form.itemCertificatePath)}>View</button>
                                                )}
                                                <button type="button" className="rpc-chip is-danger"
                                                    onClick={() => setForm(prev => ({ ...prev, itemCertificatePath: '', itemCertificateName: '' }))}>Remove</button>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="rpc-dialog-foot">
                            <button type="button" className="rpc-btn" onClick={() => setActiveId(null)}>Cancel</button>
                            <button type="button" className="rpc-btn is-primary" onClick={saveItem} disabled={uploading === 'item'}>Save Details</button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );

    // Required input with a sentence-case label and a light required mark
    function field(name, label, placeholder, type = 'text') {
        return (
            <label key={name} className="rpc-field">
                <span>{label}<b className="rpc-req" aria-hidden="true">*</b></span>
                <input type={type} name={name} value={form[name] || ''} placeholder={placeholder} onChange={onField}
                    required aria-invalid={Boolean(errors[name])} className={errors[name] ? 'is-error' : ''} />
                {errors[name] && <em>{errors[name]}</em>}
            </label>
        );
    }

    // Due / validity date with quick fills from the calibration / issue date (+6 months, +1 year)
    function dueDateField(label) {
        const fillFrom = (months) => {
            if (!form.calibrationDate) return;
            const d = new Date(`${form.calibrationDate}T00:00:00`);
            d.setMonth(d.getMonth() + months);
            const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            setForm(prev => ({ ...prev, calibrationDueDate: iso }));
            if (errors.calibrationDueDate) setErrors(prev => ({ ...prev, calibrationDueDate: '' }));
        };
        return (
            <div key="calibrationDueDate" className="rpc-field">
                <span className="rpc-label-row">
                    <label htmlFor="rpcDueDate">{label}<b className="rpc-req" aria-hidden="true">*</b></label>
                    <span className="rpc-quick" role="group" aria-label="Fill from date">
                        <button type="button" onClick={() => fillFrom(6)} disabled={!form.calibrationDate}>+6 mo</button>
                        <button type="button" onClick={() => fillFrom(12)} disabled={!form.calibrationDate}>+1 yr</button>
                    </span>
                </span>
                <input id="rpcDueDate" type="date" name="calibrationDueDate" value={form.calibrationDueDate || ''} onChange={onField}
                    required aria-invalid={Boolean(errors.calibrationDueDate)} className={errors.calibrationDueDate ? 'is-error' : ''} />
                {errors.calibrationDueDate && <em>{errors.calibrationDueDate}</em>}
            </div>
        );
    }
};

export default RailPadCalibrationRegistration;
