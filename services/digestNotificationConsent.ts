/**
 * Consent-gated arming of daily/weekly digest local notifications.
 * Opt-in only — schedules never run until DIGEST_NOTIFICATIONS is granted.
 */

import { DEMO_CAREGIVER_ID } from '../data/caregiverHousehold';
import {
  grantConsent,
  listConsents,
  requireConsent,
  revokeConsent,
} from '../db/consentRegistry';
import {
  cancelDigestNotifications,
  scheduleDigestNotifications,
} from './notificationScheduler';

export function hasDigestNotificationConsent(): boolean {
  return listConsents().some(
    (r) => r.kind === 'DIGEST_NOTIFICATIONS' && r.granted,
  );
}

/**
 * Grant DIGEST_NOTIFICATIONS and schedule 07:00 daily + Sunday 16:00.
 * Native only in practice — scheduler no-ops / throws on web without permissions.
 */
export async function enableDigestNotifications(
  caregiverId: string = DEMO_CAREGIVER_ID,
): Promise<{ dailyId: string; weeklyId: string }> {
  grantConsent('DIGEST_NOTIFICATIONS');
  return scheduleDigestNotifications(caregiverId);
}

/** Revoke consent and cancel any scheduled digest notifications. */
export async function disableDigestNotifications(): Promise<void> {
  revokeConsent('DIGEST_NOTIFICATIONS');
  await cancelDigestNotifications();
}

/**
 * If the caregiver already opted in, re-arm schedules (e.g. after app relaunch).
 * Returns null when consent is missing or scheduling is unavailable.
 */
export async function armDigestNotificationsIfConsented(
  caregiverId: string = DEMO_CAREGIVER_ID,
): Promise<{ dailyId: string; weeklyId: string } | null> {
  try {
    requireConsent('DIGEST_NOTIFICATIONS');
  } catch {
    return null;
  }
  try {
    return await scheduleDigestNotifications(caregiverId);
  } catch {
    return null;
  }
}
