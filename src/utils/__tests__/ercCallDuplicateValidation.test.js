import {
  findDuplicateActiveCall,
  normalizeStage,
  normalizeVendorCode,
  extractNormalizedSerial,
  isBlockingDuplicateStatus
} from '../ercCallDuplicateValidation';

describe('ercCallDuplicateValidation', () => {
  const existingCalls = [
    {
      call_no: 'ER-1129260001',
      po_no: '60260074102063',
      poSerialNo: '60260074102063/001',
      stage: 'Raw Material',
      location: 'POI-UNIT-A',
      unitName: 'Unit A',
      companyName: 'Acme Pvt Ltd',
      vendorId: ':1084223',
      workflowStatus: 'CREATED'
    },
    {
      call_no: 'ER-1129260002',
      po_no: '60260074102063',
      poSerialNo: '002',
      stage: 'Raw Material',
      location: 'POI-UNIT-A',
      unitName: 'Unit A',
      companyName: 'Acme Pvt Ltd',
      vendorId: ':1084223',
      workflowStatus: 'SEND_CALL_TO_IBS'
    },
    {
      call_no: 'EP-1129260003',
      po_no: '60260074102063',
      poSerialNo: '003',
      stage: 'Process',
      location: 'POI-UNIT-A',
      unitName: 'Unit A',
      companyName: 'Acme Pvt Ltd',
      vendorId: ':1084223',
      workflowStatus: 'INITIATE_INSPECTION'
    },
    {
      call_no: 'EF-1129260004',
      po_no: '60260074102063',
      poSerialNo: '004',
      stage: 'Final',
      location: 'POI-UNIT-B',
      unitName: 'Unit B',
      companyName: 'Acme Pvt Ltd',
      vendorId: ':1084223',
      workflowStatus: 'IE_SCHEDULED'
    }
  ];

  test('blocks duplicate call matching same Vendor, Unit/POI, PO Serial No, and Stage', () => {
    const dup = findDuplicateActiveCall(existingCalls, {
      vendorId: '1084223',
      placeOfInspection: 'POI-UNIT-A',
      unitName: 'Unit A',
      companyName: 'Acme Pvt Ltd',
      poNo: '60260074102063',
      poSerialNo: '001',
      typeOfCall: 'Raw Material'
    });
    expect(dup).not.toBeNull();
    expect(dup.icNumber).toBe('ER-1129260001');
  });

  test('allows simultaneous call for different Unit / Place of Inspection', () => {
    const dup = findDuplicateActiveCall(existingCalls, {
      vendorId: '1084223',
      placeOfInspection: 'POI-UNIT-B',
      unitName: 'Unit B',
      companyName: 'Acme Pvt Ltd',
      poNo: '60260074102063',
      poSerialNo: '001',
      typeOfCall: 'Raw Material'
    });
    expect(dup).toBeNull();
  });

  test('allows simultaneous call for different PO Serial Number', () => {
    const dup = findDuplicateActiveCall(existingCalls, {
      vendorId: '1084223',
      placeOfInspection: 'POI-UNIT-A',
      unitName: 'Unit A',
      companyName: 'Acme Pvt Ltd',
      poNo: '60260074102063',
      poSerialNo: '005',
      typeOfCall: 'Raw Material'
    });
    expect(dup).toBeNull();
  });

  test('allows simultaneous call for different Inspection Stage', () => {
    const dup = findDuplicateActiveCall(existingCalls, {
      vendorId: '1084223',
      placeOfInspection: 'POI-UNIT-A',
      unitName: 'Unit A',
      companyName: 'Acme Pvt Ltd',
      poNo: '60260074102063',
      poSerialNo: '001',
      typeOfCall: 'Process'
    });
    expect(dup).toBeNull();
  });

  test('allows new call when prior call reached terminal or started process state', () => {
    expect(
      findDuplicateActiveCall(existingCalls, {
        vendorId: '1084223',
        placeOfInspection: 'POI-UNIT-A',
        unitName: 'Unit A',
        poNo: '60260074102063',
        poSerialNo: '002',
        typeOfCall: 'Raw Material'
      })
    ).toBeNull();

    expect(
      findDuplicateActiveCall(existingCalls, {
        vendorId: '1084223',
        placeOfInspection: 'POI-UNIT-A',
        unitName: 'Unit A',
        poNo: '60260074102063',
        poSerialNo: '003',
        typeOfCall: 'Process'
      })
    ).toBeNull();
  });

  test('normalization helpers behave consistently', () => {
    expect(normalizeVendorCode(':1084223')).toBe('1084223');
    expect(normalizeStage('Raw Material')).toBe('RAW_MATERIAL');
    expect(extractNormalizedSerial('60260074102063/001')).toBe('1');
    expect(isBlockingDuplicateStatus('FINAL', 'EF-1', 'IE_SCHEDULED')).toBe(true);
    expect(isBlockingDuplicateStatus('FINAL', 'EF-1', 'WITHDRAWN')).toBe(false);
  });
});
