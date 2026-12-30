/**
 * Rail Pad plant – Mandatory Documents / Instrument / Gauge list (per RITES "Rail Pad - Mandatory Documents
 * Equipment Instrument list"). Every item is used for both Process and Final inspection.
 */
export const USED_FOR = 'Process Inspection, Final Inspection';

const ITEM_LIST = [
    // Documents (3)
    ['Document', 'RDSO Approval of the Firm for Rail Pad Mfg'],
    ['Document', 'RDSO Approved QAP of Firm for Rail Pad mfg'],
    ['Document', 'RDSO Approved Source of Rubber for Rail pad Mfg'],
    // Instruments (33)
    ['Instrument', 'Automatic weighing/batching with digital display'],
    ['Instrument', 'Thermometer for measurement of ambient temperature'],
    ['Instrument', 'Hygrometer for measurement of ambient humidity'],
    ['Instrument', 'Rheometer'],
    ['Instrument', 'Oven-1'],
    ['Instrument', 'Oven-2'],
    ['Instrument', 'Muffle furnace (up to minimum 1000°C temperature)'],
    ['Instrument', 'Shore ‘A’ hardness testing machine with standard test pieces'],
    ['Instrument', 'Digital balance with least count 0.001gm and crucibles for measuring Ash Content'],
    ['Instrument', 'Compression set equipment with suitable steel separators'],
    ['Instrument', 'Dial gauges: Two Dial gauges with least count 0.01 mm'],
    ['Instrument', 'Air oven with automatic continuous recorder including stamping/printing on rolls/charts'],
    ['Instrument', 'Motorized Load compression testing equipment, capacity 50 T with two dial gauges capable of reading 1/100mm'],
    ['Instrument', 'Computer controlled Universal Testing Machine (UTM) of capacity 50t having different load cells of capacity 500 kg, 1t, 20t & 50t'],
    ['Instrument', 'Million Mega ohm meter with facilities for calibration of standard box of electrical resistance'],
    ['Instrument', 'Vernier Calipers with digital display (No-1)'],
    ['Instrument', 'Dumbbell and test specimen cutter'],
    ['Instrument', 'Steel Scale (Linear) (No-1)'],
    ['Instrument', 'Thickness gauge with least count 0.01mm'],
    ['Instrument', 'Twist Counter (For Nylon Cord Reinforced GRSP only)'],
    ['Instrument', 'Ends per inch counter (For Nylon Cord Reinforced GRSP only)'],
    ['Instrument', 'Impact Attenuation Test equipment'],
    ['Instrument', 'Secant Stiffness Test equipment'],
    ['Instrument', 'Adhesion Strength Test equipment'],
    ['Instrument', 'Yerzely Oscillograph machine'],
    ['Instrument', 'Thermogravimetry Analysis (TGA) Test'],
    ['Instrument', 'Ozone test'],
    ['Instrument', 'Inclined Repeated Load Test (Durability Test)'],
    ['Instrument', 'Resilience by Vertical Rebound Test'],
    ['Instrument', 'Abrasion test'],
    ['Instrument', 'Vernier Calipers with digital display (No-2)'],
    ['Instrument', 'Steel Scale (Linear) (No-2)'],
    ['Instrument', 'Steel Tape'],
    // Gauge (1)
    ['Gauge', 'Two set Go and No Go gauges']
];

export const REQUIRED_ITEMS = ITEM_LIST.map(([category, name], i) => ({ id: `railpadCalib${i + 1}`, category, name }));

/** Documents and the Gauge share the approval form/table (document no., issue / validity dates, authority). */
export const isApprovalCat = (cat) => cat === 'Document' || cat === 'Gauge';

/** Validity of one item from its due date (YYYY-MM-DD): '' | Valid | Due Soon (≤30 days) | Expired. */
export const getValidityStatus = (dueDate, notifyDays = 30) => {
    if (!dueDate) return '';
    const due = new Date(dueDate);
    if (Number.isNaN(due.getTime())) return '';
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const days = Math.floor((due - today) / 86400000);
    if (days < 0) return 'Expired';
    return days <= notifyDays ? 'Due Soon' : 'Valid';
};
