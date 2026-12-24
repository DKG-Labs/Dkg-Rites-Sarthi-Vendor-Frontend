// SCADA gateway plants, kept identical to the Railway Board monitor (src/components/railway-board/sleeper-board/SleeperScadaMonitor.jsx).
// Topic: SPLR/<manufacturer>/<unit code>/<line>/<stage>. Add a plant here when its gateway goes live.

export const SCADA_MANUFACTURERS = [
    { label: 'Patil Rail Infrastructure Pvt. Ltd.', value: 'PRIL' },
    { label: 'The Concrete Products & Construction Company', value: 'TCPCC' },
    { label: 'BEMCO SLEEPERS LTD', value: 'BSL' },
    { label: 'TRACK INNOVATIONS(I) PVT LTD', value: 'TIPL' },
    { label: 'Skyrail Buildcon Private Limited', value: 'SKY' },
    { label: 'Daya Engineering Works Private Limited', value: 'DAYA' },
    { label: 'SWARNAA TECHNO CONSTRUCTION PRIVATE LIMITED', value: 'STCPL' },
    { label: 'S N JYOTI ASSOCIATES PVT.LTD.', value: 'SNJA' },
    { label: 'COROMANDEL CONCRETE PRODUCTION PRIVATE LIMITED', value: 'CCPL' },
    { label: 'Manibhai & Brothers', value: 'MBSL' },
    { label: 'SRI MARUTHI BUILDERS', value: 'SMB' },
    { label: 'GPT Infraprojects Limited', value: 'GPTIL' },
    { label: 'Supertech Rail Infra Projects Pvt. Ltd.', value: 'SRIPPL' },
    { label: 'Lakshmi Rail Infra Pvt. Ltd.', value: 'LRIPL' },
    { label: 'CALSTAR STEEL LTD', value: 'CSSL' },
    { label: 'Tirumala Balaji Sleepers Pvt.Ltd.', value: 'TBS' },
    { label: 'Rayalseema Concrete Sleepers Pvt. Ltd.', value: 'RCS' },
    { label: 'Vee Kay Prestressed Pvt. Ltd.', value: 'VKPPL' },
    { label: 'Buildworth Pvt. Ltd.', value: 'BWPL' },
    { label: 'Orissa Concrete & Allied Ind. Ltd.', value: 'OCB' },
    { label: 'Rampurhat PSC Sleepers Ltd.', value: 'RPSL' },
    { label: 'Orissa Concrete & Allied Industries Ltd. (Kapa)', value: 'OCAK' },
    { label: 'Raghavendra Rail Infrastructure Pvt. Ltd.', value: 'RRIPL' },
    { label: 'Ashi Private Limited', value: 'ASHL' },
    { label: 'Tayal & Co.', value: 'TYL' },
    { label: 'Jay Prestressed Products Ltd.', value: 'JPPL' },
];

export const SCADA_UNITS = [
    // aliases: spellings used in SARTHI plant ids (vendor_plant.plant_id, e.g. ":41647/waidiyaram")
    { label: 'Wadiyaram Unit', code: 'WDM', manufacturer: 'PRIL', aliases: ['Waidiyaram'] },
    { label: 'Thirumangalam', code: 'TMQ', manufacturer: 'PRIL' },
    { label: 'Pahtri', code: 'PAT', manufacturer: 'PRIL', aliases: ['Pathri'] },
    { label: 'Sholaka', code: 'SHO', manufacturer: 'PRIL' },
    { label: 'Anara', code: 'ANR', manufacturer: 'PRIL' },
    { label: 'Kaipadar', code: 'KPR', manufacturer: 'PRIL' },
    { label: 'Kargi', code: 'KAR', manufacturer: 'PRIL' },
    { label: 'ACPL', code: 'BUW', manufacturer: 'PRIL', aliases: ['Burhwal'] },
    { label: 'Kondapalli', code: 'KND', manufacturer: 'TCPCC' },
    { label: 'Khandwa', code: 'KNW', manufacturer: 'BSL' },
    { label: 'Nandgaon', code: 'NGN', manufacturer: 'BSL' },
    { label: 'Shree Amirgadh', code: 'SIM', manufacturer: 'SKY' },
    { label: 'Gaya', code: 'GYA', manufacturer: 'DAYA' },
    { label: 'Mirza', code: 'MIR', manufacturer: 'DAYA' },
    { label: 'Hubli', code: 'HUB', manufacturer: 'STCPL' },
    { label: 'Chandikhole', code: 'CKL', manufacturer: 'SNJA' },
    { label: 'Kovvur', code: 'KVR', manufacturer: 'CCPL' },
    { label: 'Chandigarh', code: 'CDG', manufacturer: 'TIPL' },
    { label: 'Kharsaliya', code: 'MBKRSA', manufacturer: 'MBSL' },
    { label: 'Mallasandra', code: 'MLSA', manufacturer: 'SMB', aliases: ['Tumakuru'] },
    { label: 'Panagarh', code: 'PAN', manufacturer: 'GPTIL' },
    { label: 'Kasthi', code: 'KST', manufacturer: 'SRIPPL' },
    { label: 'Yellakaru', code: 'YLK', manufacturer: 'LRIPL' },
    { label: 'Kanpur', code: 'CPA', manufacturer: 'CSSL' },
    { label: 'Garudabilli', code: 'GRBL', manufacturer: 'TBS' },
    { label: 'Saidapur', code: 'SADP', manufacturer: 'RCS' },
    { label: 'Virbhadra', code: 'VRH', manufacturer: 'VKPPL' },
    { label: 'Buildworth', code: 'BWL', manufacturer: 'BWPL', aliases: ['New Bongaigaon', 'Bongaigaon'] },
    { label: 'Bhanpuri', code: 'BNP', manufacturer: 'OCB' },
    { label: 'Rampurhat', code: 'RPH', manufacturer: 'RPSL' },
    { label: 'Kapa', code: 'KAPA', manufacturer: 'OCAK' },
    { label: 'Harihar', code: 'HRR', manufacturer: 'RRIPL' },
    { label: 'Rewari', code: 'ASL', manufacturer: 'ASHL' },
    { label: 'Rukhi Gohana', code: 'TYL', manufacturer: 'TYL', aliases: ['Rukhi'] },
    { label: 'Kosikalan', code: 'KSK', manufacturer: 'JPPL', aliases: ['Kosi Kalan'] },
];

export const DEFAULT_LINES = ['U1', 'U2'];

export const SCADA_STAGES = [
    { label: 'Batching', value: 'BATCHING' },
    { label: 'Chambers', value: 'CHAMBERS' },
    { label: 'Flexural Beam', value: 'FLEXURALBEAM' },
    { label: 'Mortar Cube', value: 'MORTARCUBE' },
    { label: 'SBT', value: 'SBT' },
    { label: 'Steam Cube', value: 'STEAMCUBE' },
    { label: 'Tensioning', value: 'TENSIONING' },
    { label: 'Vibrator', value: 'VIBRATOR' },
    { label: 'Water Cube', value: 'WATERCUBE' },
];

export const PAGE_SIZE = 30;

const vibratorCols = Array.from({ length: 8 }, (_, i) => [`Vibrator${i + 1}_RPM`, `Vibrator${i + 1}_Time`]).flat();
const vibratorLabels = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [
    [`Vibrator${i + 1}_RPM`, `Vibrator ${i + 1} RPM`],
    [`Vibrator${i + 1}_Time`, `Vibrator ${i + 1} Time (minutes)`],
]).flat());

const cubeLabels = {
    Date_Of_Casting: 'Date of Casting', LBC_Time: 'LBC Time', Cube_No: 'Cube No', Type_of_Sleeper: 'Type of Sleeper',
    Chamber_No: 'Chamber No', Age: 'Age (Hrs.)', Weight: 'Weight (Kg)', 'Load(KN)': 'Load (KN)', Strength: 'Strength (N/mm2)',
};

export const STAGE_CONFIGS = {
    VIBRATOR: {
        order: ['time', 'Batch_No', 'Bench_No', 'Running_Bench', ...vibratorCols],
        labels: { Running_Bench: 'Running Bench', ...vibratorLabels },
    },
    STEAMCUBE: {
        order: ['time', 'Batch_No', 'Date_Of_Casting', 'LBC_Time', 'Cube_No', 'Type_of_Sleeper', 'Chamber_No', 'Age', 'Weight', 'Load(KN)', 'Strength'],
        labels: cubeLabels,
    },
    WATERCUBE: {
        order: ['time', 'Batch_No', 'Date_Of_Casting', 'LBC_Time', 'Cube_No', 'Type_of_Sleeper', 'Age', 'Weight', 'Load(KN)', 'Strength'],
        labels: cubeLabels,
    },
    CHAMBERS: {
        order: ['time', 'Batch_No', 'Chamber_No', 'Set_Temp', 'Act_Temp', 'Start_Time', 'Cycle_Status'],
        labels: { Chamber_No: 'Chamber No', Set_Temp: 'Set Temp (°C)', Act_Temp: 'Act Temp (°C)', Start_Time: 'Start Time', Cycle_Status: 'Cycle Status' },
    },
    TENSIONING: {
        order: ['time', 'Batch_No', 'Bench_No', 'Wire_Length', 'Total_Cross_Section', 'Young_Modulus', '10%_LU', '10%_LL', '10%_RU', '10%_RL',
            '100%_LU', '100%_LL', '100%_RU', '100%_RL', 'Measured_Elongation', 'Pressed_Load', 'Total_Pressed_Load', 'Final_Load'],
        labels: {
            Wire_Length: 'Wire Length (mm)', Total_Cross_Section: 'Total Cross Section (mm2)', Young_Modulus: "Young's Modulus (KN/mm2)",
            '10%_LU': '10% LU (mm)', '10%_LL': '10% LL (mm)', '10%_RU': '10% RU (mm)', '10%_RL': '10% RL (mm)',
            '100%_LU': '100% LU (mm)', '100%_LL': '100% LL (mm)', '100%_RU': '100% RU (mm)', '100%_RL': '100% RL (mm)',
            Measured_Elongation: 'Total Elongation (mm)', Pressed_Load: 'Pre stress (KN)', Total_Pressed_Load: 'Total Pre stress (KN)', Final_Load: 'Final Load (KN)',
        },
    },
    BATCHING: {
        order: ['time', 'Batch_No', 'Batch_Time', 'Running_Batch_No', 'Set_20mm', 'Act_20mm', 'Set_10mm', 'Act_10mm', 'Set_Sand', 'Act_Sand',
            'Set_sand', 'Act_sand', 'Set_Cement', 'Act_Cement', 'Set_Water', 'Act_Water', 'Set_Admix', 'Act_Admix', 'Total'],
        labels: {
            Batch_Time: 'Batch Time', Running_Batch_No: 'Running Batch No', Set_20mm: 'Set 20mm (kg)', Act_20mm: 'Act 20mm (kg)',
            Set_10mm: 'Set 10mm (kg)', Act_10mm: 'Act 10mm (kg)', Set_Sand: 'Set Sand (kg)', Act_Sand: 'Act Sand (kg)',
            Set_sand: 'Set Sand (kg)', Act_sand: 'Act Sand (kg)', Set_Cement: 'Set Cement (kg)', Act_Cement: 'Act Cement (kg)',
            Set_Water: 'Set Water (kg)', Act_Water: 'Act Water (kg)', Set_Admix: 'Set Admix (kg)', Act_Admix: 'Act Admix (kg)', Total: 'Total (kg)',
        },
    },
    SBT: {
        order: ['Batch_No', 'Type_of_Sleeper', 'Sleeper_No', 'Date_Of_Casting', 'time', 'Center_Top', 'Center_Bottom', 'MR_I', 'MR_II', 'MF_I', 'MF_II', 'MF_Bottom'],
        labels: {
            Date_Of_Casting: 'Date of Casting', Sleeper_No: 'Sleeper No', Type_of_Sleeper: 'Type of Sleeper', MF_I: 'MF I', MF_II: 'MF II',
            MF_Bottom: 'MF Bottom', MR_I: 'MR I', MR_II: 'MR II', Center_Top: 'Center Top', Center_Bottom: 'Center Bottom',
        },
        exclude: ['Age', 'age'],
    },
};

export const COMMON_LABELS = { time: 'Time', Batch_No: 'Batch No', Bench_No: 'Bench No' };
export const EXCLUDED_COLUMNS = ['line', 'module', 'plant', 'topic', 'machine', 'host', 'table', 'result'];
export const BATCH_ACTUAL_KEYS = ['Act_20mm', 'Act_10mm', 'Act_Sand', 'Act_sand', 'Act_Cement', 'Act_Water', 'Act_Admix'];

// Out-of-tolerance limits, same as the Railway Board monitor
export const isOutOfTolerance = (stage, col, value, row) => {
    const v = parseFloat(value);
    if (Number.isNaN(v)) return false;
    const c = col.toLowerCase();
    if (stage === 'VIBRATOR' && c.includes('rpm')) return v < 8640 || v > 9360;
    if (stage === 'VIBRATOR' && c.includes('vibrator') && c.includes('time')) return v < 2 || v > 8;
    if (stage === 'CHAMBERS' && c === 'act_temp') {
        return String(row.Cycle_Status || row.cycle_status || '').toLowerCase() === 'constant' && (v < 55 || v > 60);
    }
    if (stage === 'STEAMCUBE' && c === 'strength') return v <= 50;
    if (stage === 'WATERCUBE' && c === 'strength') return v <= 60;
    return false;
};
