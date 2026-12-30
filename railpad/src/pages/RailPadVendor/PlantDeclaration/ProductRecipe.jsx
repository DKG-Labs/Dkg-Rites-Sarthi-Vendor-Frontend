import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Plus, ArrowLeft, Eye, Pencil, Trash2, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import { productRecipeService } from '../../../services/productRecipeService';
import useRailpadDrawings from '../../../hooks/useRailpadDrawings';
import SelectMenu from '../../../components/common/SelectMenu';

const SectionTitle = ({ n, children }) => (
    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ background: '#eff6ff', color: '#2563eb', width: '20px', height: '20px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 500 }}>{n}</span>
        {children}
    </div>
);

const ProductRecipe = ({ entries, setEntries, onRefresh, isLoading }) => {
    const user = (() => {
        const vName = localStorage.getItem('railpad_vendorName');
        const vCode = localStorage.getItem('railpad_vendorCode');
        const uId = localStorage.getItem('railpad_userId');

        return {
            vendorName: vName || "",
            vendorCode: vCode || "",
            userId: uId || "1"
        };
    })();

    const [isSaving, setIsSaving] = useState(false);
    const [view, setView] = useState('list');
    const [statusTab, setStatusTab] = useState('PENDING');
    const [recipeId, setRecipeId] = useState('');
    const [padType, setPadType] = useState('');
    const [ingredients, setIngredients] = useState([
        { rawMaterial: '', percentage: 0 }
    ]);
    const [totalPercentage, setTotalPercentage] = useState(0);
    const [virginTotal, setVirginTotal] = useState(0);
    const [error, setError] = useState('');
    const [editingEntry, setEditingEntry] = useState(null);
    const [selectedEntry, setSelectedEntry] = useState(null);
    const [notification, setNotification] = useState(null);
    const [pendingDeleteId, setPendingDeleteId] = useState(null);

    const notify = (message, type = 'success') => {
        setNotification({ message, type });
        setTimeout(() => setNotification(null), 3500);
    };

    const pendingStatuses = ['CREATED', 'PENDING', 'NOT_STARTED', 'IN_PROGRESS', 'CREATE', 'RETURNED', 'RESUBMITTED'];
    const verifiedStatuses = ['COMPLETED', 'VERIFIED', 'APPROVED'];

    const filteredEntries = (entries || []).filter(entry => {
        if (statusTab === 'PENDING') {
            return pendingStatuses.includes(entry.status);
        } else {
            return verifiedStatuses.includes(entry.status);
        }
    });

    const pendingCount = (entries || []).filter(e => pendingStatuses.includes(e.status)).length;
    const verifiedCount = (entries || []).filter(e => verifiedStatuses.includes(e.status)).length;

    // Pad types from the Admin masters (backend); bundled list until loaded / if unavailable
    const drawings = useRailpadDrawings();
    const padTypes = drawings?.padTypes?.length ? drawings.padTypes : ["6.00mm GRSP", "10.00mm GRSP", "6.20mm CGRSP", "10.00mm CGRSP", "6.00mm NCRGRSP", "10.00mm NCRGRSP"];
    const materials = ["Natural Rubber", "RSS1", "RSS2", "RSS3", "SBR", "PBR", "Carbon Black", "Silica"];
    const virginMaterials = ["Natural Rubber", "RSS1", "RSS2", "RSS3", "SBR", "PBR"];

    useEffect(() => {
        const total = ingredients.reduce((sum, item) => sum + parseFloat(item.percentage || 0), 0);
        const virginSum = ingredients
            .filter(item => virginMaterials.includes(item.rawMaterial))
            .reduce((sum, item) => sum + parseFloat(item.percentage || 0), 0);

        setTotalPercentage(total);
        setVirginTotal(virginSum);

        if (total > 100) {
            setError('Total composition exceeds 100%');
        } else if (view === 'form' && total > 0 && virginSum < 50) {
            setError('Virgin material must be at least 50%');
        } else {
            setError('');
        }
    }, [ingredients, view]);

    const handleAddIngredient = () => {
        setIngredients([...ingredients, { rawMaterial: '', percentage: 0 }]);
    };

    const handleIngredientChange = (index, field, value) => {
        const updated = [...ingredients];
        updated[index][field] = value;
        setIngredients(updated);
    };

    const handleRemoveIngredient = (index) => {
        setIngredients(ingredients.filter((_, i) => i !== index));
    };

    const handleEdit = (entry) => {
        setEditingEntry(entry);
        setRecipeId(entry.recipeIdentification);
        setPadType(entry.padType);
        setIngredients((entry.ingredients || []).map(ing => ({
            rawMaterial: ing.rawMaterial,
            percentage: ing.percentage
        })));
        setView('form');
    };

    // Delete asks through the styled ConfirmDialog (never window.confirm)
    const handleDelete = (id) => setPendingDeleteId(id);
    const confirmDelete = async () => {
        try {
            await productRecipeService.delete(pendingDeleteId);
            onRefresh();
            notify('Recipe deleted');
        } catch (error) {
            notify('Could not delete the recipe: ' + error.message, 'error');
        } finally {
            setPendingDeleteId(null);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (totalPercentage <= 100 && virginTotal >= 50) {
            setIsSaving(true);
            try {
                const plantId = localStorage.getItem('railpad_selectedPlantId');
                const payload = {
                    vendorName: user?.vendorName || "",
                    vendorCode: user?.vendorCode || "",
                    plantId: plantId || "1",
                    shift: "General",
                    recipeIdentification: recipeId,
                    padType: padType,
                    totalPercentage: totalPercentage,
                    virginTotalPercentage: virginTotal,
                    status: "PENDING",
                    createdBy: user?.userId || 1,
                    updatedBy: user?.userId || 1,
                    ingredients: ingredients.map(ing => ({
                        rawMaterial: ing.rawMaterial,
                        percentage: parseFloat(ing.percentage)
                    }))
                };

                if (editingEntry) {
                    await productRecipeService.update(editingEntry.id, payload);
                } else {
                    await productRecipeService.create(payload);
                }

                onRefresh();
                notify(editingEntry ? 'Recipe updated' : 'Recipe saved');
                setView('list');
                setRecipeId('');
                setPadType('');
                setIngredients([{ rawMaterial: '', percentage: 0 }]);
                setEditingEntry(null);
            } catch (error) {
                notify('Could not save the recipe: ' + error.message, 'error');
            } finally {
                setIsSaving(false);
            }
        }
    };

    const SkeletonRow = () => (
        <tr aria-hidden="true">
            <td style={{ padding: '20px 12px' }}>
                <div style={{ width: 100, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 120, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 60, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 60, height: 14, background: '#f1f5f9', borderRadius: 4 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ width: 70, height: 24, background: '#f1f5f9', borderRadius: 12 }}></div>
            </td>
            <td style={{ padding: '20px 8px' }}>
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                    <div style={{ width: 60, height: 28, background: '#f1f5f9', borderRadius: 8 }}></div>
                    <div style={{ width: 60, height: 28, background: '#f1f5f9', borderRadius: 8 }}></div>
                </div>
            </td>
        </tr>
    );

    return (
        <div className="fade-in">
            <div style={{
                background: '#fff',
                padding: '20px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                marginBottom: '16px'
            }}>
                <div className="section-header" style={{ marginBottom: view === 'list' ? '16px' : '0' }}>
                    <div>
                        <h2 style={{ fontSize: '20px', fontWeight: 600, color: 'var(--text-main)', margin: '0 0 4px 0' }}>Product Recipe</h2>
                        <p style={{ color: 'var(--text-muted)', fontSize: '13px', margin: 0 }}>Chemical composition as per IRS T-55-2023</p>
                    </div>
                    {view === 'list' && (
                        <button className="btn-primary" onClick={() => { setView('form'); setEditingEntry(null); setRecipeId(''); setPadType(''); setIngredients([{ rawMaterial: '', percentage: 0 }]); }}>
                            <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                            Add recipe
                        </button>
                    )}
                </div>

                {view === 'list' && (
                    <div className="seg" role="tablist" aria-label="Status"
                        style={{ '--seg-count': 2, '--seg-index': statusTab === 'COMPLETED' ? 1 : 0 }}>
                        <span className="seg-pill" aria-hidden="true" />
                        {[['PENDING', 'Pending', pendingCount, '#f59e0b'], ['COMPLETED', 'Verified', verifiedCount, '#16a34a']].map(([id, label, count, dot]) => (
                            <button key={id} type="button" role="tab" aria-selected={statusTab === id}
                                className={`seg-btn${statusTab === id ? ' is-active' : ''}`} onClick={() => setStatusTab(id)}>
                                <span className="seg-dot" style={{ background: dot }} aria-hidden="true" />
                                {label}
                                <span className="seg-count">{count}</span>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {view === 'list' ? (
                <div className="fade-in">

                    <div className="table-container fade-in">
                        <table>
                            <thead>
                                <tr>
                                    <th>Recipe Identification</th>
                                    <th>Rail Pad Type</th>
                                    <th>Total %</th>
                                    <th>Virgin %</th>
                                    <th>Status</th>
                                    <th style={{ textAlign: 'center' }}>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {isLoading ? (
                                    <>
                                        <SkeletonRow />
                                        <SkeletonRow />
                                        <SkeletonRow />
                                        <SkeletonRow />
                                        <SkeletonRow />
                                    </>
                                ) : filteredEntries.length > 0 ? (
                                    filteredEntries.map(entry => (
                                        <tr key={entry.id}>
                                            <td style={{ fontWeight: 500, color: 'var(--text-main)' }}>{entry.recipeIdentification}</td>
                                            <td>{entry.padType}</td>
                                            <td style={{ fontVariantNumeric: 'tabular-nums' }}>{entry.totalPercentage}%</td>
                                            <td style={{ fontVariantNumeric: 'tabular-nums' }}>{entry.virginTotalPercentage}%</td>
                                            <td>
                                                <span className={`badge ${verifiedStatuses.includes(entry.status) ? 'badge-verified' : 'badge-pending'}`}>
                                                    {entry.status}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>
                                                <div className="action-buttons-group" style={{ justifyContent: 'center' }}>
                                                    <button onClick={() => { setSelectedEntry(entry); setView('details'); }} className="btn-icon-action view">
                                                        <Eye size={16} strokeWidth={1.5} aria-hidden="true" />
                                                        Details
                                                    </button>
                                                    {pendingStatuses.includes(entry.status) && (
                                                        <>
                                                            <button onClick={() => handleEdit(entry)} className="btn-icon-action edit">
                                                                <Pencil size={16} strokeWidth={1.5} aria-hidden="true" />
                                                                Edit
                                                            </button>
                                                            <button onClick={() => handleDelete(entry.id)} className="btn-icon-action delete">
                                                                <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" />
                                                                Delete
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" style={{ padding: 0, border: 0 }}>
                                            <EmptyState
                                                title={statusTab === 'PENDING' ? 'No pending recipes' : 'No verified recipes yet'}
                                                hint={statusTab === 'PENDING' ? 'Use Add recipe to declare a pad composition' : 'Recipes appear here once the IE verifies them'} />
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            ) : view === 'form' ? (
                <div className="form-container fade-in">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '16px' }}>
                        <h3 style={{ margin: 0, color: 'var(--text-main)', fontSize: '16px', fontWeight: 600 }}>
                            {editingEntry ? 'Edit recipe' : 'Add recipe'}
                        </h3>
                        <button type="button" className="btn-secondary" onClick={() => setView('list')}>
                            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Back
                        </button>
                    </div>

                    <form onSubmit={handleSubmit}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
                            <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Recipe identification <span style={{ color: '#dc2626' }}>*</span></label>
                                <input
                                    className="form-input"
                                    placeholder="e.g. Batch-A-01"
                                    value={recipeId}
                                    onChange={(e) => setRecipeId(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="form-group" style={{ marginBottom: 0 }}>
                                <label className="form-label">Type of rail pad <span style={{ color: '#dc2626' }}>*</span></label>
                                <SelectMenu
                                    className="form-select"
                                    value={padType}
                                    onChange={(e) => setPadType(e.target.value)}
                                    required
                                >
                                    <option value="">Select pad type</option>
                                    {padTypes.map(t => <option key={t} value={t}>{t}</option>)}
                                </SelectMenu>
                            </div>
                        </div>

                        <div style={{ marginTop: '24px', background: '#f8fafc', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
                                <div>
                                    <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>Composition</h4>
                                    <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#64748b' }}>Ingredients and their share of the mix</p>
                                </div>
                                <button type="button" className="btn-secondary" onClick={handleAddIngredient}>
                                    <Plus size={16} strokeWidth={1.5} aria-hidden="true" />
                                    Add ingredient
                                </button>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {ingredients.map((ing, idx) => (
                                    <div key={idx} className="pr-ing-row">
                                        <span className="pr-ing-no">{idx + 1}</span>
                                        <div className="form-group pr-ing-mat" style={{ marginBottom: 0 }}>
                                            <label className="form-label">Raw material</label>
                                            <SelectMenu
                                                className="form-select"
                                                value={ing.rawMaterial}
                                                onChange={(e) => handleIngredientChange(idx, 'rawMaterial', e.target.value)}
                                                required
                                            >
                                                <option value="">Select material</option>
                                                {materials
                                                    .filter(m => !ingredients.some((otherIng, otherIdx) => otherIdx !== idx && otherIng.rawMaterial === m))
                                                    .map(m => <option key={m} value={m}>{m}</option>)}
                                            </SelectMenu>
                                        </div>
                                        <div className="form-group pr-ing-pct" style={{ marginBottom: 0 }}>
                                            <label className="form-label">Percentage</label>
                                            <div style={{ position: 'relative' }}>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    className="form-input"
                                                    value={ing.percentage}
                                                    onChange={(e) => handleIngredientChange(idx, 'percentage', e.target.value)}
                                                    required
                                                    style={{ paddingRight: '32px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
                                                />
                                                <span style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '13px', pointerEvents: 'none' }}>%</span>
                                            </div>
                                        </div>
                                        {ingredients.length > 1 && (
                                            <button type="button" className="pr-ing-remove" onClick={() => handleRemoveIngredient(idx)}
                                                title="Remove ingredient" aria-label={`Remove ingredient ${idx + 1}`}>
                                                <X size={16} strokeWidth={1.5} aria-hidden="true" />
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div style={{
                            marginTop: '16px',
                            background: '#fff',
                            border: `1px solid ${error ? '#fca5a5' : '#e2e8f0'}`,
                            borderRadius: '12px', padding: '16px 20px',
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', flexWrap: 'wrap'
                        }}>
                            <div>
                                <div style={{ fontSize: '13px', color: '#64748b' }}>Total composition</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: totalPercentage > 100 ? '#dc2626' : 'var(--text-main)' }}>
                                    {totalPercentage.toFixed(2)}%
                                </div>
                            </div>

                            <div style={{ textAlign: 'right' }}>
                                <div style={{ fontSize: '13px', color: '#64748b' }}>Virgin material (min 50%)</div>
                                <div style={{ fontSize: '24px', fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: (totalPercentage > 0 && virginTotal < 50) ? '#dc2626' : 'var(--text-main)' }}>
                                    {virginTotal.toFixed(2)}%
                                </div>
                            </div>
                        </div>
                        {error && (
                            <div role="alert" style={{ marginTop: '8px', padding: '8px 12px', background: '#fef2f2', color: '#b91c1c', borderRadius: '8px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                                {error}
                            </div>
                        )}

                        <div style={{ display: 'flex', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: '24px', gap: '12px', borderTop: '1px solid #e2e8f0', paddingTop: '20px' }}>
                            <button type="button" className="btn-secondary" onClick={() => setView('list')}>Cancel</button>
                            <button type="submit" className="btn-primary" disabled={!!error || isSaving} style={{ minWidth: '160px', justifyContent: 'center' }}>
                                {isSaving && <span className="pr-spinner" aria-hidden="true" />}
                                {isSaving ? 'Saving…' : (editingEntry ? 'Update recipe' : 'Submit recipe')}
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                <div className="details-card fade-in">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <SectionTitle n={1}>Recipe identification</SectionTitle>
                        <button type="button" className="btn-secondary" onClick={() => setView('list')}>
                            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Back
                        </button>
                    </div>
                    <div className="info-grid">
                        <div className="info-item">
                            <div className="info-label">Recipe ID</div>
                            <div className="info-value">{selectedEntry?.recipeIdentification}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Rail Pad Type</div>
                            <div className="info-value">{selectedEntry?.padType}</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Current Status</div>
                            <div className="info-value">
                                <span className={`badge ${verifiedStatuses.includes(selectedEntry?.status) ? 'badge-verified' : 'badge-pending'}`}>
                                    {selectedEntry?.status}
                                </span>
                            </div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Total %</div>
                            <div className="info-value">{selectedEntry?.totalPercentage}%</div>
                        </div>
                        <div className="info-item">
                            <div className="info-label">Virgin %</div>
                            <div className="info-value">{selectedEntry?.virginTotalPercentage}%</div>
                        </div>
                    </div>

                    <div className="section-divider"></div>

                    <SectionTitle n={2}>Composition breakdown</SectionTitle>

                    <div className="table-container fade-in" style={{ border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
                        <table style={{ margin: 0 }}>
                            <thead>
                                <tr>
                                    <th style={{ padding: '12px 20px' }}>Ingredient / raw material</th>
                                    <th style={{ padding: '12px 20px', textAlign: 'right' }}>Percentage</th>
                                </tr>
                            </thead>
                            <tbody>
                                {selectedEntry?.ingredients?.map((ing, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                        <td style={{ padding: '12px 20px', color: 'var(--text-main)' }}>{ing.rawMaterial}</td>
                                        <td style={{ padding: '12px 20px', textAlign: 'right', fontWeight: 500, fontVariantNumeric: 'tabular-nums', color: 'var(--text-main)' }}>{parseFloat(ing.percentage).toFixed(2)}%</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {notification && createPortal(
                <div role="status" style={{ position: 'fixed', top: '24px', right: '24px', zIndex: 99999, width: 'min(420px, calc(100vw - 48px))',
                    padding: '12px 16px', borderRadius: '12px', background: '#fff', border: '1px solid #e2e8f0',
                    boxShadow: '0 10px 30px rgba(15, 23, 42, 0.10)', display: 'flex', alignItems: 'flex-start', gap: '12px', boxSizing: 'border-box' }}>
                    {notification.type === 'success'
                        ? <CheckCircle2 size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: '#16a34a', flexShrink: 0, marginTop: 1 }} />
                        : <AlertCircle size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: '#dc2626', flexShrink: 0, marginTop: 1 }} />}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <span style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>{notification.type === 'success' ? 'Done' : 'Attention'}</span>
                        <span style={{ fontSize: '13px', color: '#64748b', lineHeight: 1.4 }}>{notification.message}</span>
                    </div>
                </div>,
                document.body
            )}

            <ConfirmDialog
                open={pendingDeleteId !== null}
                title="Delete this recipe?"
                message="The recipe and its ingredient breakdown will be removed. This cannot be undone."
                confirmLabel="Delete recipe"
                tone="danger"
                onConfirm={confirmDelete}
                onCancel={() => setPendingDeleteId(null)}
            />
            <style>{`
                .pr-ing-row { display: grid; grid-template-columns: 28px minmax(0, 2fr) minmax(0, 1fr) 36px; gap: 12px; align-items: end;
                  background: #fff; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; }
                .pr-ing-no { width: 28px; height: 28px; margin-bottom: 6px; border-radius: 50%; background: #f1f5f9; color: #64748b;
                  display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-variant-numeric: tabular-nums; }
                .pr-ing-remove { width: 36px; height: 40px; border: 0; border-radius: 8px; background: transparent; color: #94a3b8; cursor: pointer;
                  display: inline-flex; align-items: center; justify-content: center;
                  transition: background-color 150ms cubic-bezier(0.2,0,0,1), color 150ms cubic-bezier(0.2,0,0,1); }
                .pr-ing-remove:hover { background: #fef2f2; color: #dc2626; }
                .pr-ing-remove:active { transform: scale(.98); }
                .pr-ing-remove:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
                @media (max-width: 560px) {
                  .pr-ing-row { grid-template-columns: 28px minmax(0, 1fr) 36px; }
                  .pr-ing-mat { grid-column: 2 / 4; }
                  .pr-ing-pct { grid-column: 2 / 3; }
                }
                .pr-spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent;
                  animation: pr-spin 700ms linear infinite; }
                @keyframes pr-spin { to { transform: rotate(360deg); } }
                @media (prefers-reduced-motion: reduce) { .pr-spinner { animation-duration: 1.5s; } .pr-ing-remove { transition: none; } }
            `}</style>
        </div>
    );
};

export default ProductRecipe;
