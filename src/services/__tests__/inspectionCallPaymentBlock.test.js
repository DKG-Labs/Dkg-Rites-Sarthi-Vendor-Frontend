import httpClient from '../httpClient';
import inspectionCallService from '../inspectionCallService';

describe('inspectionCallService.checkPlantPaymentBlock', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('sends the selected POI and vendor code as encoded query parameters', async () => {
    const getSpy = jest.spyOn(httpClient, 'get')
      .mockResolvedValue({ data: { blocked: true } });

    await expect(
      inspectionCallService.checkPlantPaymentBlock('POI Unit/1', 'VENDOR/123')
    ).resolves.toEqual({ blocked: true });

    expect(getSpy).toHaveBeenCalledWith(
      '/checkPlantPaymentBlock?plantId=POI+Unit%2F1&vendorCode=VENDOR%2F123'
    );
  });

  test('checks the newly selected unit instead of retaining the previous unit block', async () => {
    jest.spyOn(httpClient, 'get')
      .mockResolvedValueOnce({ data: { blocked: true } })
      .mockResolvedValueOnce({ data: { blocked: false } });

    await expect(
      inspectionCallService.checkPlantPaymentBlock('POI-UNIT-1', 'VENDOR-1')
    ).resolves.toEqual({ blocked: true });
    await expect(
      inspectionCallService.checkPlantPaymentBlock('POI-UNIT-2', 'VENDOR-1')
    ).resolves.toEqual({ blocked: false });

    expect(httpClient.get.mock.calls).toEqual([
      ['/checkPlantPaymentBlock?plantId=POI-UNIT-1&vendorCode=VENDOR-1'],
      ['/checkPlantPaymentBlock?plantId=POI-UNIT-2&vendorCode=VENDOR-1']
    ]);
  });

  test('does not convert a failed lookup into an unblocked response', async () => {
    const error = new Error('Payment status unavailable');
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(httpClient, 'get').mockRejectedValue(error);

    await expect(
      inspectionCallService.checkPlantPaymentBlock('POI-UNIT-1', 'VENDOR-1')
    ).rejects.toBe(error);

    expect(consoleError).toHaveBeenCalledWith('Error checking plant payment block:', error);
  });
});