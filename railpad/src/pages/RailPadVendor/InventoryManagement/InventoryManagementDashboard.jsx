import './InventoryManagementDashboard.css';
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
// Last loaded Incoming entries + KPIs per vendor/plant; shown instantly on return, refreshed in background.
const incomingCache = {};

const InventoryManagementDashboard = ({ vendorCode, plantId }) => {
    const [selectedTab, setSelectedTab] = useState(() => {
        return localStorage.getItem('railpad_inventory_selectedTab') || 'virgin';
    });
    const [subTab, setSubTab] = useState('incoming');
    const [dynamicSuppliers, setDynamicSuppliers] = useState([]);
    const vCode = vendorCode || localStorage.getItem('railpad_vendorCode');
    const incomingCacheKey = `${vCode}|${plantId}`;
    const [entriesMap, setEntriesMapState] = useState(() => incomingCache[incomingCacheKey]?.map || EMPTY_MAP);
    const [summary, setSummary] = useState(() => incomingCache[incomingCacheKey]?.summary || []);
    const [loaded, setLoaded] = useState(() => !!incomingCache[incomingCacheKey]);
    const [refreshKey, setRefreshKey] = useState(0);
    // Keep cache in sync so returning to this page shows data instantly.
    const setEntriesMap = React.useCallback((upd) => setEntriesMapState(m => {
        const n = typeof upd === 'function' ? upd(m) : upd;
        incomingCache[incomingCacheKey] = { ...(incomingCache[incomingCacheKey] || {}), map: n };
        return n;
    }), [incomingCacheKey]);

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
            incomingCache[incomingCacheKey] = { map, summary: Array.isArray(sum) ? sum : [] };
            setRefreshKey(k => k + 1);
        } catch (err) {
            console.error('Error loading raw material entries:', err);
        }
        setLoaded(true);
    }, [vCode, plantId, incomingCacheKey, setEntriesMap]);

    React.useEffect(() => { loadAll(); }, [loadAll]);

    /**
     * RM components update their entries as a whole array (add / edit / delete).
     * Translate that change into the matching API call, then reload from server.
     */
    const makeSetter = (category) => async (next) => {
        const prev = entriesMap[category];
        let rows = [...prev];
        // Show the change on screen immediately; server save continues in background.
        setEntriesMap(m => ({ ...m, [category]: next.map(n => (prev.includes(n) ? n : { ...n, status: 'Saving…' })) }));
        try {
            const prevById = new Map(prev.map(e => [e.id, e]));
            const nextIds = new Set(next.map(e => e.id));
            for (const e of prev.filter(p => !nextIds.has(p.id))) {
                await railRmService.remove(e.id, vCode);
                rows = rows.filter(r => r.id !== e.id);
            }
            for (const e of next.filter(n => prevById.get(n.id) !== n)) {
                let documentUrl = e.document?.url || null;
                if (e.document instanceof File) documentUrl = await railRmService.uploadDoc(e.document);
                const payload = toPayload(category, e, { vendorCode: vCode, plantId, documentUrl });
                if (prevById.has(e.id)) {
                    const saved = await railRmService.update(e.id, payload, vCode);
                    rows = rows.map(r => (r.id === e.id ? toUiEntry(category, saved) : r));
                } else {
                    const saved = await railRmService.create(payload, vCode);
                    rows = [toUiEntry(category, saved), ...rows];
                }
            }
        } catch (err) {
            alert(err.message || 'Failed to save entry');
            loadAll();
            return;
        }
        // Show saved row immediately; refresh only the light KPI summary instead of full reload.
        setEntriesMap(m => ({ ...m, [category]: rows }));
        try {
            const sum = await railRmService.summary({ vendorCode: vCode, plantId });
            setSummary(Array.isArray(sum) ? sum : []);
            setRefreshKey(k => k + 1);
        } catch (err) {
            console.error('Error loading raw material summary:', err);
        }
    };

    const s = summary.find(x => x.category === selectedTab) || {};
    const kpis = { procured: Number(s.procured) || 0, used: Number(s.used) || 0, balance: Number(s.balance) || 0 };
    const tabTitle = MATERIAL_TABS.find(t => t.id === selectedTab)?.title || '';

    const renderIncoming = () => {
        if (!loaded) {
            return (
                <div style={{ textAlign: 'center', padding: '40px 24px', background: '#fafafa', borderRadius: 12, border: '1px dashed var(--border-color)', color: 'var(--text-muted)' }}>
                    Loading incoming entries…
                </div>
            );
        }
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
            <div className="ie-tab-grid" role="tablist" aria-label="Raw material">
                {MATERIAL_TABS.map(tab => (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={selectedTab === tab.id}
                        className={`ie-tab-card ${selectedTab === tab.id ? 'active' : ''}`}
                        onClick={() => setSelectedTab(tab.id)}
                    >
                        <h3>{tab.title}</h3>
                        <p>{tab.subtitle}</p>
                    </button>
                ))}
            </div>

            {/* ── KPI strip for the selected material (verified quantities, Kgs) ── */}
            <div className="inv-kpis">
                {[
                    { label: 'Material procured', value: kpis.procured },
                    { label: 'Material used', value: kpis.used },
                    { label: 'Material balance', value: kpis.balance, isBalance: true },
                ].map(kpi => (
                    <div key={kpi.label} className="inv-kpi">
                        <span className="inv-kpi-label">{kpi.label}</span>
                        <span className={`inv-kpi-value${kpi.isBalance && kpi.value < 0 ? ' is-negative' : ''}`}>
                            {kpi.value.toFixed(2)}<span className="inv-kpi-unit">Kgs</span>
                        </span>
                    </div>
                ))}
            </div>

            {/* ── Incoming / Consumption / Ledger — segmented control; the pill glides to the selected tab ── */}
            <div className="seg" role="tablist" aria-label="Register"
                style={{ '--seg-count': SUB_TABS.length, '--seg-index': Math.max(0, SUB_TABS.findIndex(t => t.id === subTab)) }}>
                <span className="seg-pill" aria-hidden="true" />
                {SUB_TABS.map(t => (
                    <button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={subTab === t.id}
                        className={`seg-btn${subTab === t.id ? ' is-active' : ''}`}
                        onClick={() => setSubTab(t.id)}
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
