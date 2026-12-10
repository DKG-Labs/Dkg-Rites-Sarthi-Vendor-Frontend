import { useEffect, useState } from 'react';
import { getScadaData } from '../services/scadaService';
import { PAGE_SIZE } from '../utils/scadaConfig';
import { nowIst, withBatchTotals } from '../utils/scadaUtils';

const EMPTY = { key: '', rows: [], error: '', fetchedAt: '' };

/** SCADA rows for the selected plant/line/stage/page; idle until all four are chosen. */
const useScadaFeed = ({ manufacturer, plantCode, line, stage, page }) => {
    const ready = !!(manufacturer && plantCode && line && stage);
    const key = ready ? [manufacturer, plantCode, line, stage, page].join('|') : '';
    const [result, setResult] = useState(EMPTY);

    useEffect(() => {
        if (!key) return undefined;
        const ctrl = new AbortController();
        getScadaData({ manufacturer, plantCode, line, stage, page }, ctrl.signal)
            .then((rows) => setResult({ key, rows: withBatchTotals(stage, rows), error: '', fetchedAt: nowIst() }))
            .catch((err) => {
                if (err.name !== 'AbortError') setResult({ key, rows: [], error: 'Could not reach the SCADA server.', fetchedAt: '' });
            });
        return () => ctrl.abort();
    }, [key, manufacturer, plantCode, line, stage, page]);

    if (!ready) return { ...EMPTY, ready, loading: false, hasMore: false };
    const loading = result.key !== key;
    const current = loading ? EMPTY : result;
    return { ...current, ready, loading, hasMore: current.rows.length === PAGE_SIZE };
};

export default useScadaFeed;
