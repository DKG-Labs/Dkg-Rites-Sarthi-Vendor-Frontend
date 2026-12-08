/*
 * Turns the backend Rail Pad drawing masters (GET /api/railpad/drawings) into the shapes the screens used as
 * hard-coded constants, so a screen only swaps its constant for these values (no logic change).
 * Only active rows are offered. Pure functions – no React, no API. Same file in vendor railpad and Railpad-IE.
 */

/** Spelling-insensitive drawing key (same rule as backend RailPadDrawingNo): "RDSO/T-6154" = "RT-6154" = "6154". */
export const drawingKey = (drawingNo) => String(drawingNo || '')
  .toUpperCase()
  .replace(/1 IN (12|8.5)/g, '')
  .replace(/RDSO|[^A-Z0-9]/g, '')
  .replace(/^R?T(?=[0-9])/, '');

const active = (rows) => (rows || []).filter((r) => r && r.active !== false);

export const toDrawingData = (api) => {
  if (!api) return null;
  const padTypeRows = active(api.padTypes);
  const ncrgrsp = active(api.ncrgrsp);

  /** ['6.00mm GRSP', …] – RAIL_PAD_TYPES / PAD_TYPES */
  const padTypes = padTypeRows.map((t) => t.name);

  /** [{ code, label, category, is6mm, is10mm }] – CURATED_NCRGRSP_DRAWINGS */
  const ncrgrspDrawings = ncrgrsp.map((d) => ({
    code: d.code,
    label: d.label || d.code,
    category: d.is6mm && d.is10mm ? '6mm & 10mm' : (d.is10mm ? '10mm' : '6mm'),
    is6mm: !!d.is6mm,
    is10mm: !!d.is10mm
  }));

  /** { 'RT-6154': [{ drawingNo, qtyPerSet, description }] } – NCRGRSP_CATALOG */
  const ncrgrspCatalog = {};
  ncrgrsp.forEach((d) => {
    const parts = active(d.parts).map((p) => ({ drawingNo: p.drawingNo, qtyPerSet: p.qtyPerSet, description: p.description }));
    if (parts.length > 0) ncrgrspCatalog[d.code] = parts;
  });

  /** { '6.00mm GRSP': ['RDSO/T-3703', …], '6.00mm NCRGRSP': ['RT-6154', …] } – DRAWING_MAPPING (codes) */
  const drawingMapping = {};
  padTypeRows.forEach((t) => { drawingMapping[t.name] = []; });
  [...active(api.grsp), ...active(api.cgrsp)].forEach((d) => {
    (drawingMapping[d.padType] = drawingMapping[d.padType] || []).push(d.drawingNo);
  });
  padTypeRows.filter((t) => t.family === 'NCRGRSP').forEach((t) => {
    const tenMm = Number(t.thicknessMm) >= 10;
    drawingMapping[t.name] = ncrgrspDrawings.filter((d) => (tenMm ? d.is10mm : d.is6mm)).map((d) => d.code);
  });

  /** ['T-6154', …] – production declaration NCRGRSP_DRAWINGS */
  const productionDrawings = active(api.productionList).map((p) => p.drawingNo);

  /** { '3703': { maxWeightG, weightTest } } by drawingKey – IE final inspection WEIGHT_TOLERANCE */
  const weightByKey = {};
  [...active(api.grsp), ...active(api.cgrsp)].forEach((d) => {
    weightByKey[drawingKey(d.drawingNo)] = { maxWeightG: d.maxWeightG == null ? null : Number(d.maxWeightG), weightTest: !!d.weightTest };
  });

  return { padTypes, drawingMapping, ncrgrspDrawings, ncrgrspCatalog, productionDrawings, weightByKey };
};
