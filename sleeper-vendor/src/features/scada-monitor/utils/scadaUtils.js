import {
    SCADA_MANUFACTURERS, SCADA_UNITS, DEFAULT_LINES, STAGE_CONFIGS, COMMON_LABELS, EXCLUDED_COLUMNS, BATCH_ACTUAL_KEYS,
} from './scadaConfig';

const norm = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]/g, '');
// Equal, or one contains the other when both are long enough (stops "i" matching "kargi")
const loose = (a, b) => !!a && !!b && (a === b || (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a))));

// Company core name: drops the city suffix ("-HYDERABAD") and legal words, so
// "PATIL RAIL INFRASTRUCTURE PRIVATE LIMITED-HYDERABAD" and "Patil Rail Infrastructure Pvt. Ltd." agree
const LEGAL_WORDS = /\b(the|pvt|private|ltd|limited|india|i|co|company|engg|engineering)\b/g;
const companyCore = (s) => norm(String(s || '').split(/\s-|-\s|-(?=[A-Za-z ]+$)/)[0].toLowerCase().replace(/[().]/g, ' ').replace(LEGAL_WORDS, ' '));

/** SCADA manufacturer code for a mapped company (matched on vendor code or company core name). */
const findManufacturer = (companyName, vendorCode) => {
    const core = companyCore(companyName);
    const code = norm(vendorCode);
    const hit = SCADA_MANUFACTURERS.find((m) => norm(m.value) === code || loose(companyCore(m.label), core));
    return hit ? hit.value : '';
};

// Consonant skeleton, so spelling variants match (waidiyaram / wadiyaram → wdyrm)
const skeleton = (s) => norm(s).replace(/[0-9]/g, '').replace(/[aeiouy]/g, '');
const unitNames = (u) => [u.label, ...(u.aliases || [])].map((n) => n.replace(/\bunit\b/i, ''));

/** SCADA unit of that manufacturer for a mapped plant id like ":41647/waidiyaram" (matched on code, name, alias or spelling skeleton). */
// Unknown company name → any manufacturer's unit may match on the plant name alone
const findUnit = (manufacturer, plantId) => {
    const tokens = String(plantId || '').split(/[^A-Za-z0-9]+/).filter(Boolean);
    const words = tokens.filter((t) => /[A-Za-z]/.test(t));
    return SCADA_UNITS.find((u) => (!manufacturer || u.manufacturer === manufacturer) && (
        tokens.some((t) => t.toUpperCase() === u.code)
        || unitNames(u).some((n) => words.some((w) => loose(norm(n), norm(w)) || (skeleton(w).length >= 3 && skeleton(n) === skeleton(w))))
    )) || null;
};

/**
 * Groups the IE's mapped plants (useMappedPlants) by company and tags each plant with its SCADA gateway codes;
 * scada is null when that plant has no SCADA feed yet.
 */
export const buildScadaCompanies = (plants) => {
    const byCompany = new Map();
    plants.forEach((p) => {
        const key = p.companyName || p.vendorCode || '—';
        if (!byCompany.has(key)) {
            byCompany.set(key, { value: key, label: key, manufacturer: findManufacturer(p.companyName, p.vendorCode), plants: [] });
        }
        const company = byCompany.get(key);
        const unit = findUnit(company.manufacturer, p.value);
        company.plants.push({
            value: p.value,
            label: p.label,
            scada: unit ? { manufacturer: unit.manufacturer, code: unit.code, lines: unit.lines || DEFAULT_LINES } : null,
        });
    });
    return Array.from(byCompany.values());
};

export const lineOptions = (lines) => lines.map((l) => ({ value: l, label: `Line ${l.replace(/^U/, '')}` }));

/** Adds the batching total (kg) like the Railway Board monitor. */
export const withBatchTotals = (stage, rows) => (stage !== 'BATCHING' ? rows : rows.map((row) => {
    const sum = BATCH_ACTUAL_KEYS.reduce((acc, k) => acc + (Number.isNaN(Number(row[k])) ? 0 : Number(row[k] || 0)), 0);
    return { ...row, Total: sum > 0 ? parseFloat(sum.toFixed(3)) : '' };
}));

const keyNorm = (k) => String(k).replace(/[\s_]/g, '').toLowerCase();
const hasValue = (v) => v !== null && v !== undefined && String(v).trim() !== '';

/** Visible columns: stage order first, then any extra keys, dropping empty and technical ones. */
export const buildColumns = (stage, rows) => {
    const config = STAGE_CONFIGS[stage] || { order: ['time'] };
    const excluded = [...EXCLUDED_COLUMNS, ...(config.exclude || [])];
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r || {})))].filter((k) => !excluded.includes(k));
    const ordered = config.order.flatMap((o) => keys.filter((k) => k === o || keyNorm(k) === keyNorm(o)));
    const all = [...new Set([...ordered, ...keys])];
    return all.filter((c) => rows.some((r) => hasValue(r[c])));
};

export const columnLabel = (stage, col) => {
    const labels = { ...COMMON_LABELS, ...(STAGE_CONFIGS[stage]?.labels || {}) };
    return labels[col] || labels[col.toLowerCase()] || col.replace(/_/g, ' ');
};

const IST = { timeZone: 'Asia/Kolkata' };

export const formatTime = (v) => (v ? new Date(v).toLocaleString('en-IN', {
    ...IST, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
}) : '—');

export const nowIst = () => new Date().toLocaleString('en-IN', IST);

export const cellValue = (col, v) => {
    if (col.toLowerCase() === 'time') return formatTime(v);
    if (!hasValue(v)) return '—';
    return typeof v === 'object' ? JSON.stringify(v) : String(v);
};
