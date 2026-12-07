// Frontend ERC duplicate call guard mirroring backend ErcCallDuplicateValidator rules.
// Allows simultaneous calls for different Units / Places of Inspection, different PO Serial Numbers,
// or different Inspection Stages, while blocking active duplicates sharing all 4 identifying fields.

// Earlier call's inspection has started (any stage: RM, Process, Final): a new call for the same unit + PO serial
// is allowed. Only pending calls (created / verified / registered / scheduled) block. Same list as the backend.
const INSPECTION_STARTED_STATUSES = new Set([
  'INITIATE_INSPECTION',
  'VERIFY_PO_DETAILS',
  'ENTER_SHIFT_DETAILS_AND_START_INSPECTION',
  'PAUSE_INSPECTION_RESUME_NEXT_DAY',
  'INSPECTION_COMPLETE_CONFIRM',
  'GENERATE_IC',
  'DSC_SIGN_IC'
]);

const safeTrim = (value) => (value === undefined || value === null ? '' : String(value).trim());

const safeUpper = (value) => safeTrim(value).toUpperCase();

export const normalizeVendorCode = (vendorId) => {
  return safeUpper(vendorId).replace(/^:+/, '').trim();
};

/** ERC process calls: max pending (not yet under inspection) per unit + PO Sr. – same as backend. */
export const MAX_PENDING_PROCESS_CALLS = 5;

export const normalizeStage = (typeOfCall) => {
  const upper = safeUpper(typeOfCall);
  if (!upper) return '';
  if (upper.includes('RAW') || upper === 'RM') return 'RAW_MATERIAL';
  if (upper.includes('PROCESS')) return 'PROCESS';
  if (upper.includes('FINAL')) return 'FINAL';
  return upper;
};

export const extractNormalizedPoNo = (poNo, poSerialNo) => {
  const rawPo = safeUpper(poNo);
  if (rawPo) {
    const slashIdx = rawPo.indexOf('/');
    return slashIdx >= 0 ? rawPo.slice(0, slashIdx).trim() : rawPo;
  }
  const rawSerial = safeUpper(poSerialNo);
  const slashIdx = rawSerial.indexOf('/');
  if (slashIdx > 0) {
    return rawSerial.slice(0, slashIdx).trim();
  }
  return '';
};

export const extractNormalizedSerial = (poSerialNo) => {
  const raw = safeUpper(poSerialNo);
  if (!raw || raw === 'N/A') return '';
  const lastSlash = raw.lastIndexOf('/');
  const serialPart = lastSlash >= 0 ? raw.slice(lastSlash + 1).trim() : raw;
  if (!serialPart || serialPart === 'N/A') return '';
  return serialPart.replace(/^0+(?!$)/, '');
};

export const isTerminalNonBlockingStatus = (status) => {
  const upper = safeUpper(status);
  if (!upper) return false;
  return (
    upper.includes('WITHDRAW') ||
    upper.includes('CANCEL') ||
    upper.includes('REJECT') ||
    upper.includes('IBS') ||
    upper === 'CLOSED'
  );
};

export const isBlockingDuplicateStatus = (normalizedStage, icNumber, status) => {
  const upper = safeUpper(status);
  if (!upper || upper === 'N/A') {
    return true;
  }
  if (isTerminalNonBlockingStatus(upper)) {
    return false;
  }
  if (INSPECTION_STARTED_STATUSES.has(upper)) {
    return false;
  }
  return true;
};

const getField = (obj, keys) => {
  if (!obj) return '';
  for (const key of keys) {
    const val = obj[key];
    if (val !== undefined && val !== null && safeTrim(val) !== '' && safeUpper(val) !== 'N/A') {
      return val;
    }
  }
  return '';
};

export const matchesUnitOrPoi = (candidate, existing) => {
  const candPoi = safeUpper(getField(candidate, ['placeOfInspection', 'place_of_inspection', 'poiCode', 'poi_code', 'location']));
  const exPoi = safeUpper(getField(existing, ['placeOfInspection', 'place_of_inspection', 'poiCode', 'poi_code', 'location']));
  if (candPoi && exPoi) {
    return candPoi === exPoi;
  }

  const candUnit = safeUpper(getField(candidate, ['unitName', 'unit_name']));
  const exUnit = safeUpper(getField(existing, ['unitName', 'unit_name']));
  if (candUnit && exUnit) {
    if (candUnit !== exUnit) {
      return false;
    }
    const candCompany = safeUpper(getField(candidate, ['companyName', 'company_name']));
    const exCompany = safeUpper(getField(existing, ['companyName', 'company_name']));
    if (candCompany && exCompany && candCompany !== exCompany) {
      return false;
    }
    return true;
  }

  if (candPoi && exUnit && candPoi === exUnit) {
    return true;
  }
  if (candUnit && exPoi && candUnit === exPoi) {
    return true;
  }
  return false;
};

/**
 * Returns the conflicting active existing call if one matches
 * (Vendor, Unit / Place of Inspection, PO Serial Number [+ PO Number], Inspection Stage),
 * or null otherwise.
 */
export const findDuplicateActiveCall = (existingCalls, candidate) => {
  if (!Array.isArray(existingCalls) || existingCalls.length === 0 || !candidate) {
    return null;
  }

  const candStage = normalizeStage(getField(candidate, ['typeOfCall', 'type_of_call', 'call_type', 'stage']));
  const candSerial = extractNormalizedSerial(getField(candidate, ['poSerialNo', 'po_serial_no', 'poSerial', 'po_serial']));
  const candPoi = safeUpper(getField(candidate, ['placeOfInspection', 'place_of_inspection', 'poiCode', 'poi_code', 'location']));
  const candUnit = safeUpper(getField(candidate, ['unitName', 'unit_name']));

  if (!candStage || !candSerial || (!candPoi && !candUnit)) {
    return null;
  }

  const candVendor = normalizeVendorCode(getField(candidate, ['vendorId', 'vendor_id', 'vendorCode', 'vendor_code']));
  const candPoNo = extractNormalizedPoNo(
    getField(candidate, ['poNo', 'po_no']),
    getField(candidate, ['poSerialNo', 'po_serial_no'])
  );

  // Pending (not yet under inspection) calls for the same key: Process allows up to 5, other stages 1
  const limit = candStage === 'PROCESS' ? MAX_PENDING_PROCESS_CALLS : 1;
  const pending = [];

  for (const call of existingCalls) {
    if (!call) continue;

    const exVendor = normalizeVendorCode(getField(call, ['vendorId', 'vendor_id', 'vendorCode', 'vendor_code']));
    if (candVendor && exVendor && candVendor !== exVendor) {
      continue;
    }

    const exStage = normalizeStage(getField(call, ['typeOfCall', 'type_of_call', 'call_type', 'stage']));
    if (exStage !== candStage) {
      continue;
    }

    const exSerial = extractNormalizedSerial(getField(call, ['poSerialNo', 'po_serial_no', 'poSerial', 'po_serial']));
    if (exSerial !== candSerial) {
      continue;
    }

    const exPoNo = extractNormalizedPoNo(
      getField(call, ['poNo', 'po_no']),
      getField(call, ['poSerialNo', 'po_serial_no'])
    );
    if (candPoNo && exPoNo && candPoNo !== exPoNo) {
      continue;
    }

    if (!matchesUnitOrPoi(candidate, call)) {
      continue;
    }

    const icNumber = getField(call, ['icNumber', 'ic_number', 'call_no']);
    const effectiveStatus =
      getField(call, ['workflowStatus', 'rawWorkflowStatus', 'status', 'jobStatus']) || 'PENDING';

    if (isBlockingDuplicateStatus(candStage, icNumber, effectiveStatus)) {
      pending.push({
        icNumber: icNumber || 'Existing Call',
        status: effectiveStatus,
        unitName: getField(call, ['unitName', 'unit_name']) || getField(call, ['placeOfInspection', 'location']),
        placeOfInspection: getField(call, ['placeOfInspection', 'location']),
        poSerialNo: getField(call, ['poSerialNo', 'po_serial_no']),
        typeOfCall: getField(call, ['typeOfCall', 'type_of_call', 'stage'])
      });
    }
  }

  if (pending.length < limit) return null;
  // first pending call + the limit details (limit > 1 → "call limit reached" message)
  return { ...pending[0], limit, pendingCalls: pending.map(p => p.icNumber) };
};
