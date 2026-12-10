import { PAGE_SIZE } from '../utils/scadaConfig';

// Same SCADA gateway the Railway Board monitor reads; VITE_SCADA_API_URL overrides it per environment.
const SCADA_BASE_URL = import.meta.env.VITE_SCADA_API_URL || 'https://scada.ritesqasarthi.com';

/** One page of SCADA rows for a plant line + stage. */
export const getScadaData = async ({ manufacturer, plantCode, line, stage, page }, signal) => {
    const params = new URLSearchParams({
        type: 'SPLR', plant: manufacturer, plantUnit: plantCode, line, machine: stage, page: String(page), size: String(PAGE_SIZE),
    });
    const token = localStorage.getItem('authToken');
    const res = await fetch(`${SCADA_BASE_URL}/api/scada/scada-data?${params}`, {
        signal,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    });
    if (!res.ok) throw new Error(`SCADA server returned ${res.status}`);
    const body = await res.json();
    return Array.isArray(body) ? body : (body.content || []);
};
