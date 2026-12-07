const consentKey = 'nuthrick:meta-measurement';
const pendingKey = 'nuthrick:meta-registration-pending';
const week = 7 * 24 * 60 * 60 * 1000;
const confirmationPath = '/registro-confirmado';
const clickIdPattern = /^[A-Za-z0-9_-]{8,512}$/;
const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;

export const metaPixelId = pixelId && /^\d{10,24}$/.test(pixelId) ? pixelId : null;

type MeasurementPreference =
  | { allowed: true; clickId: string; chosenAt: number }
  | { allowed: false; chosenAt: number };

export function metaClickId(search: string) {
  const clickId = new URLSearchParams(search).get('fbclid');
  return clickId && clickIdPattern.test(clickId) ? clickId : null;
}

export function metaMeasurementPreference(): MeasurementPreference | null {
  try {
    const value: MeasurementPreference | null = JSON.parse(localStorage.getItem(consentKey) ?? 'null');
    if (!value || typeof value.allowed !== 'boolean'
      || (value.allowed && (typeof value.clickId !== 'string' || !clickIdPattern.test(value.clickId)))
      || !Number.isFinite(value.chosenAt) || value.chosenAt > Date.now() || Date.now() - value.chosenAt >= week) return null;
    return value;
  } catch {
    return null;
  }
}

export function rememberMetaMeasurement(clickId: string, allowed: boolean) {
  if (!clickIdPattern.test(clickId)) return;
  try {
    const chosenAt = Date.now();
    localStorage.setItem(consentKey, JSON.stringify(allowed ? { allowed, clickId, chosenAt } : { allowed, chosenAt }));
    if (!allowed) sessionStorage.removeItem(pendingKey);
  } catch { /* The decision must not interrupt registration. */ }
}

export function openMetaRegistrationConfirmation() {
  if (!metaPixelId || window.location.hostname !== 'nuthrick.com' || !metaMeasurementPreference()?.allowed) return false;
  try {
    sessionStorage.setItem(pendingKey, crypto.randomUUID());
    window.location.replace(confirmationPath);
    return true;
  } catch {
    return false;
  }
}

export function takeMetaRegistration() {
  try {
    const eventId = sessionStorage.getItem(pendingKey);
    if (eventId) sessionStorage.removeItem(pendingKey);
    const choice = metaMeasurementPreference();
    if (eventId && /^[a-f0-9-]{36}$/i.test(eventId) && choice?.allowed) {
      return { eventId, clickId: choice.clickId };
    }
  } catch { /* No event can be sent without confirmed state and permission. */ }
  return null;
}
