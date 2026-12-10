import React, { useState } from 'react';
import VirginMaterial from './VirginMaterial';
import CarbonBlack from './CarbonBlack';
import Silica from './Silica';
import NylonCord from './NylonCord';
import ChemicalIngredients from './ChemicalIngredients';
import RmConsumption from './RmConsumption';
import RmLedger from './RmLedger';
import { APPROVED_SUPPLIERS } from './inventoryUtils';
import { rawMaterialService } from '../../../services/rawMaterialService';
import { railRmService, toUiEntry, toPayload } from '../../../services/railRmService';



const MATERIAL_TABS = [
    { id: 'virgin', title: 'Virgin Material – Rubber', subtitle: 'Natural & synthetic rubber' },
    { id: 'carbon', title: 'Carbon Black', subtitle: 'Reinforcing filler grades' },
    { id: 'silica', title: 'Silica', subtitle: 'Particle-size validated' },
    { id: 'nylon', title: 'Nylon Cord', subtitle: 'Denier-validated cord' },
    { id: 'chemical', title: 'Other Chemical Ingredients', subtitle: 'Activators, accelerators & more' },
];

const SUB_TABS = [
    { id: 'incoming', label: 'Incoming' },
    { id: 'consumption', label: 'Consumption' },
    { id: 'ledger', label: 'Ledger' },
];

const EMPTY_MAP = { virgin: [], carbon: [], silica: [], nylon: [], chemical: [] };

const InventoryManagementDashboard = ({ vendorCode, plantId }) => {
    const [selectedTab, setSelectedTab] = useState(() => {
        return localStorage.getItem('railpad_inventory_selectedTab') || 'virgin';
    });
    const [subTab, setSubTab] = useState('incoming');
    const [dynamicSuppliers, setDynamicSuppliers] = useState([]);
    const [entriesMap, setEntriesMap] = useState(EMPTY_MAP);
    const [summary, setSummary] = useState([]);
    const [refreshKey, setRefreshKey] = useState(0);
    const vCode = vendorCode || localStorage.getItem('railpad_vendorCode');

    React.useEffect(() => {
        localStorage.setItem('railpad_inventory_selectedTab', selectedTab);
    }, [selectedTab]);

    React.useEffect(() => {
        const fetchSuppliers = async () => {
            try {
                if (vCode) {
                    const response = await rawMaterialService.getByVendor(vCode);
                    if (Array.isArray(response)) {
                        setDynamicSuppliers(response);
                    }
                }
            } catch (err) {
                console.error("Error fetching suppliers from raw material source:", err);
            }
        };
        fetchSuppliers();
    }, [vCode]);

    // ── Incoming entries + KPIs from server ──────────────────────────────────
    const loadAll = React.useCallback(async () => {
        try {
            const [rows, sum] = await Promise.all([
                railRmService.list({ txnType: 'INCOMING', vendorCode: vCode, plantId }),
                railRmService.summary({ vendorCode: vCode, plantId }),
            ]);
            const map = { virgin: [], carbon: [], silica: [], nylon: [], chemical: [] };
            (Array.isArray(rows) ? rows : []).forEach(t => {
                if (map[t.materialCategory]) map[t.materialCategory].push(toUiEntry(t.materialCategory, t));
            });
            setEntriesMap(map);
            setSummary(Array.isArray(sum) ? sum : []);
            setRefreshKey(k => k + 1);
        } catch (err) {
            console.error('Error loading raw material entries:', err);
        }
    }, [vCode, plantId]);

    React.useEffect(() => { loadAll(); }, [loadAll]);

    /**
     * RM components update their entries as a whole array (add / edit / delete).
     * Translate that change into the matching API call, then reload from server.
     */
    const makeSetter = (category) => async (next) => {
        const prev = entriesMap[category];
        try {
            const prevById = new Map(prev.map(e => [e.id, e]));
            const nextIds = new Set(next.map(e => e.id));
            for (const e of prev.filter(p => !nextIds.has(p.id))) {
                await railRmService.remove(e.id, vCode);
            }
            for (const e of next.filter(n => prevById.get(n.id) !== n)) {
                let documentUrl = e.document?.url || null;
                if (e.document instanceof File) documentUrl = await railRmService.uploadDoc(e.document);
                const payload = toPayload(category, e, { vendorCode: vCode, plantId, documentUrl });
                if (prevById.has(e.id)) await railRmService.update(e.id, payload, vCode);
                else await railRmService.create(payload, vCode);
            }
        } catch (err) {
            alert(err.message || 'Failed to save entry');
        }
        loadAll();
    };

    const s = summary.find(x => x.category === selectedTab) || {};
    const kpis = { procured: Number(s.procured) || 0, used: Number(s.used) || 0, balance: Number(s.balance) || 0 };
    const tabTitle = MATERIAL_TABS.find(t => t.id === selectedTab)?.title || '';

    const renderIncoming = () => {
        const commonProps = {
            entries: entriesMap[selectedTab],
            setEntries: makeSetter(selectedTab),
            approvedSuppliers: APPROVED_SUPPLIERS,
            sourceObjects: dynamicSuppliers,
            allInvoices: Object.values(entriesMap).flat(),
        };
        switch (selectedTab) {
            case 'virgin': return <VirginMaterial      {...commonProps} />;
            case 'carbon': return <CarbonBlack         {...commonProps} />;
            case 'silica': return <Silica              {...commonProps} />;
            case 'nylon': return <NylonCord           {...commonProps} />;
            case 'chemical': return <ChemicalIngredients {...commonProps} />;
            default: return null;
        }
    };

    const renderContent = () => {
        if (subTab === 'consumption') {
            return <RmConsumption key={selectedTab} category={selectedTab} title={tabTitle} vendorCode={vCode} plantId={plantId} onChanged={loadAll} />;
        }
        if (subTab === 'ledger') {
            return <RmLedger key={selectedTab} category={selectedTab} title={tabTitle} vendorCode={vCode} plantId={plantId} refreshKey={refreshKey} />;
        }
        return renderIncoming();
    };

    return (
        <div className="fade-in">
            {/* ── Tab Cards — identical pattern to Plant Declaration ── */}
            <div className="ie-tab-row" style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(5, 1fr)',
                gap: '10px',
                marginBottom: '24px'
            }}>
                {MATERIAL_TABS.map(tab => (
                    <div
                        key={tab.id}
                        className={`ie-tab-card ${selectedTab === tab.id ? 'active' : ''}`}
                        onClick={() => setSelectedTab(tab.id)}
                    >
                        <h3>{tab.title}</h3>
                        <p>{tab.subtitle}</p>
                    </div>
                ))}
            </div>

            {/* ── KPI Strip for selected material (verified quantities) ── */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '16px',
                marginBottom: '28px',
            }}>
                {[
                    { label: 'Material Procured', value: kpis.procured, color: '#059669', bg: '#f0fdf4', border: '#d1fae5' },
                    { label: 'Material Used', value: kpis.used, color: '#d97706', bg: '#fffbeb', border: '#fef3c7' },
                    { label: 'Material Balance', value: kpis.balance, color: kpis.balance < 0 ? '#dc2626' : '#2563eb', bg: kpis.balance < 0 ? '#fef2f2' : '#f0f7ff', border: kpis.balance < 0 ? '#fee2e2' : '#dbeafe' },
                ].map(kpi => (
                    <div key={kpi.label} style={{
                        background: kpi.bg,
                        border: `1px solid ${kpi.border}`,
                        borderRadius: '12px',
                        padding: '16px 20px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                    }}>
                        <span style={{ fontSize: '10px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            {kpi.label}
                        </span>
                        <span style={{ fontSize: '1.5rem', fontWeight: '800', color: kpi.color, fontFamily: 'var(--font-secondary)', lineHeight: 1 }}>
                            {kpi.value.toFixed(2)}
                            <span style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', marginLeft: '6px', textTransform: 'none' }}>Kgs</span>
                        </span>
                    </div>
                ))}
            </div>

            {/* ── Incoming / Consumption / Ledger ── */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
                {SUB_TABS.map(t => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => setSubTab(t.id)}
                        className={subTab === t.id ? 'btn-primary' : 'btn-secondary'}
                        style={{ padding: '0.5rem 1.4rem' }}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ── Content Area — same wrapper as Plant Declaration ── */}
            <div className="ie-content-area fade-in">
                {renderContent()}
            </div>

        </div>
    );
};

export default InventoryManagementDashboard;
