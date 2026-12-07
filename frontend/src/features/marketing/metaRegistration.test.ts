import { beforeEach, describe, expect, it } from 'vitest';
import { metaClickId, metaMeasurementPreference, rememberMetaMeasurement, takeMetaRegistration } from './metaRegistration';

const pendingKey = 'nuthrick:meta-registration-pending';
const clickId = 'meta-click_17';
const eventId = 'a97293f2-f336-4b0d-815f-cebeb91b482b';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('Meta registration measurement', () => {
  it('accepts only the Meta click parameter in the expected format', () => {
    expect(metaClickId('?utm_source=facebook')).toBeNull();
    expect(metaClickId('?fbclid=person%40example.com')).toBeNull();
    expect(metaClickId(`?fbclid=${clickId}`)).toBe(clickId);
  });

  it('does not produce a registration without an explicit opt-in', () => {
    sessionStorage.setItem(pendingKey, eventId);
    expect(takeMetaRegistration()).toBeNull();
    expect(sessionStorage.getItem(pendingKey)).toBeNull();
  });

  it('allows a confirmed registration to be consumed only once', () => {
    rememberMetaMeasurement(clickId, true);
    expect(takeMetaRegistration()).toBeNull();
    sessionStorage.setItem(pendingKey, eventId);
    expect(takeMetaRegistration()).toEqual({ eventId, clickId });
    expect(takeMetaRegistration()).toBeNull();
  });

  it('removes the click identifier and any pending registration on opt-out', () => {
    rememberMetaMeasurement(clickId, true);
    sessionStorage.setItem(pendingKey, eventId);
    rememberMetaMeasurement(clickId, false);
    expect(metaMeasurementPreference()).toEqual({ allowed: false, chosenAt: expect.any(Number) });
    expect(takeMetaRegistration()).toBeNull();
  });
});
