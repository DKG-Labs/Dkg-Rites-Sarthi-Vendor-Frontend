import React, { useMemo, useState } from 'react';
import ModernSearchableSelect from '../../components/common/ModernSearchableSelect';
import useScadaFeed from './hooks/useScadaFeed';
import { SCADA_STAGES, PAGE_SIZE, isOutOfTolerance } from './utils/scadaConfig';
import { buildScadaCompanies, buildColumns, cellValue, columnLabel, lineOptions } from './utils/scadaUtils';
import { exportScadaExcel, exportScadaPdf } from './utils/scadaExport';
import './ScadaMonitor.css';

/**
 * Vendor SCADA Live Monitor – same feed / columns / tolerance marks as the Sleeper IE & Process IE monitor
 * (Sleeper-Dashboard/src/features/scada-monitor), but company and plant are the ones chosen at vendor login.
 * Changing plant reloads the app, so the login plant is read once.
 */
const readLoginPlant = () => {
    try {
        const plant = JSON.parse(localStorage.getItem('selectedPlant') || 'null');
        if (!plant?.plantId) return null;
        return {
            value: plant.plantId,
            label: plant.plantName || plant.plantId,
            companyName: localStorage.getItem('vendorName') || sessionStorage.getItem('vendorName') || '',
            vendorCode: sessionStorage.getItem('vendorCode') || localStorage.getItem('vendorCode') || '',
        };
    } catch {
        return null;
    }
};

const ReadOnlyField = ({ label, value }) => (
    <div className="scada-field">
        <label className="scada-field__label">{label}</label>
        <div className="scada-field__readonly" title={value}>{value || '—'}</div>
    </div>
);

const StateCard = ({ icon, title, text, tone = 'neutral' }) => (
    <div className={`scada-card scada-state scada-state--${tone}`}>
        <div className="scada-state__icon">{icon}</div>
        <div className="scada-state__title">{title}</div>
        {text && <p className="scada-state__text">{text}</p>}
    </div>
);

const Skeleton = () => (
    <div className="scada-card scada-skeleton">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="scada-skeleton__row" />)}
    </div>
);

const ScadaMonitor = () => {
    const [loginPlant] = useState(readLoginPlant);
    const company = useMemo(() => (loginPlant ? buildScadaCompanies([loginPlant])[0] : null), [loginPlant]);
    const plant = company?.plants[0] || null;
    const scada = plant?.scada || null;

    const [line, setLine] = useState('');
    const [stage, setStage] = useState('');
    const [page, setPage] = useState(0);

    const lines = scada ? lineOptions(scada.lines) : [];
    const activeLine = lines.length === 1 ? lines[0].value : line;

    const feed = useScadaFeed({ manufacturer: scada?.manufacturer, plantCode: scada?.code, line: activeLine, stage, page });
    const columns = useMemo(() => buildColumns(stage, feed.rows), [stage, feed.rows]);

    const exportArgs = () => {
        const stageLabel = SCADA_STAGES.find((s) => s.value === stage)?.label || stage;
        return {
            title: `SCADA ${stageLabel} — ${company.label} / ${plant.label} / ${activeLine} (Page ${page + 1})`,
            stage, columns, rows: feed.rows,
            fileName: `SCADA_${scada.manufacturer}_${scada.code}_${activeLine}_${stage}_Page_${page + 1}`,
        };
    };

    const renderBody = () => {
        if (!plant) return <StateCard icon="🏭" title="No plant selected" text="Select your plant from the account menu to view its SCADA feed." />;
        if (!scada) {
            return (
                <StateCard
                    icon="🛠️" tone="dev" title="Under development"
                    text={`SCADA integration for ${plant.label} is under development.`}
                />
            );
        }
        if (!activeLine || !stage) return <StateCard icon="📡" title="Select line and stage" text="Choose a line and acquisition stage to load the live feed." />;
        if (feed.loading) return <Skeleton />;
        if (feed.error) return <StateCard icon="⚠️" tone="error" title={feed.error} text="Please check the network and try again." />;
        if (!feed.rows.length) return <StateCard icon="📭" title="No data" text="No SCADA records found for this selection." />;

        const start = page * PAGE_SIZE;
        return (
            <div className="scada-card scada-table-card">
                <div className="scada-table-wrap">
                    <table className="scada-table">
                        <thead>
                            <tr>{columns.map((c) => <th key={c}>{columnLabel(stage, c)}</th>)}</tr>
                        </thead>
                        <tbody>
                            {feed.rows.map((row, i) => (
                                <tr key={start + i}>
                                    {columns.map((c) => (
                                        <td key={c} className={isOutOfTolerance(stage, c, row[c], row) ? 'scada-cell--bad' : ''}>
                                            {cellValue(c, row[c])}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="scada-pager">
                    <span>Showing {start + 1}–{start + feed.rows.length}</span>
                    <div className="scada-pager__btns">
                        <button type="button" className="scada-btn scada-btn--ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Prev</button>
                        <span className="scada-pager__page">{page + 1}</span>
                        <button type="button" className="scada-btn scada-btn--ghost" disabled={!feed.hasMore} onClick={() => setPage(page + 1)}>Next</button>
                    </div>
                </div>
            </div>
        );
    };

    const live = feed.rows.length > 0;

    return (
        <div className="scada-monitor fade-in">
            <div className="scada-card">
                <div className="scada-header">
                    <h2 className="scada-title">SCADA Live Monitor</h2>
                    <span className={`scada-status${live ? ' scada-status--live' : ''}`}>
                        <span className="scada-status__dot" />{live ? 'Live' : 'No Data'}
                    </span>
                </div>

                <div className="scada-filters">
                    <ReadOnlyField label="Company" value={company?.label} />
                    <ReadOnlyField label="Plant" value={plant?.label} />
                    <div className="scada-field">
                        <label className="scada-field__label">Line</label>
                        {lines.length === 1 ? (
                            <div className="scada-field__readonly">{lines[0].label}</div>
                        ) : (
                            <ModernSearchableSelect
                                value={activeLine} options={lines} placeholder="Select line" disabled={!scada}
                                onChange={(v) => { setLine(v); setStage(''); setPage(0); }}
                            />
                        )}
                    </div>
                    <div className="scada-field">
                        <label className="scada-field__label">Acquisition Stage</label>
                        <ModernSearchableSelect
                            value={stage} options={SCADA_STAGES} placeholder="Select stage" disabled={!scada || !activeLine}
                            onChange={(v) => { setStage(v); setPage(0); }}
                        />
                    </div>
                </div>

                {live && (
                    <div className="scada-toolbar">
                        <span className="scada-toolbar__time">Last feed: {feed.fetchedAt} (IST)</span>
                        <div className="scada-toolbar__btns">
                            <button type="button" className="scada-btn scada-btn--excel" onClick={() => exportScadaExcel(exportArgs())}>Excel</button>
                            <button type="button" className="scada-btn scada-btn--pdf" onClick={() => exportScadaPdf(exportArgs())}>PDF</button>
                        </div>
                    </div>
                )}
            </div>

            {renderBody()}
        </div>
    );
};

export default ScadaMonitor;
